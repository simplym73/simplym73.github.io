"use strict";
// 탐침 단계 1(사용자 결정 2026-11-23 「가」): 가짜 금고를 폰 브라우저에서 푼다. 진짜 자료와 진짜 열쇠는 없다.
// 흐름: 시험 암호로 감싼 가짜 키(probe_key.age)를 푼다 -> 그 키로 가짜 금고(.age)를 푼다 -> 안쪽 ZIP 의 chunks.jsonl 을 센다.
//       지문 열쇠 만들기는 그 키를 지문(WebAuthn PRF)으로 다시 감싸 이 폰의 localStorage 에 둔다. 지문으로 열기는 그것을 푼다.
// 바깥으로 보내는 것은 없다. 같은 사이트의 파일만 받는다(index.html 의 CSP 가 그 밖의 연결을 막는다).
// 키 글은 이 탭의 메모리에만 두고 화면·기록에 쓰지 않는다. 기록(localStorage)에는 시각, 걸린 시간, 개수, 오류 이름만 남긴다.
// 만든 곳: YM비서 저장소 site/probe/. 시험은 tests/test_probe_page.py(정적 검사와 Node 로 ZIP 읽기·요약).

const YmProbe = (() => {
  const MARK = "〔가짜〕";
  const VAULTS = {
    "1mb": { file: "probe_vault_1mb.age", meta: "probe_vault_1mb.meta.json", label: "1MB" },
    "2mb": { file: "probe_vault.age", meta: "probe_vault.meta.json", label: "2.4MB" },
  };
  const KEY_BOX = "probe_key.age";
  const STORE = { cred: "ym-probe-cred", wrapped: "ym-probe-wrapped", log: "ym-probe-log", page: "ym-probe-page" };
  const LOG_MAX = 60;

  // ---------------------------------------------------------------- ZIP 읽기(금고 안쪽은 파이썬 zipfile 이 만든 ZIP)

  function u16(b, o) {
    return b[o] | (b[o + 1] << 8);
  }

  function u32(b, o) {
    return (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) >>> 0;
  }

  // 중앙 목록을 읽어 {이름: {method, csize, usize, offset}} 를 돌려준다. ZIP64 와 암호 ZIP 은 받지 않는다.
  function zipEntries(bytes) {
    const lowest = Math.max(0, bytes.length - 22 - 65535);
    let end = -1;
    for (let i = bytes.length - 22; i >= lowest; i--) {
      if (u32(bytes, i) === 0x06054b50) {
        end = i;
        break;
      }
    }
    if (end < 0) throw new Error("ZIP 끝 표시가 없다");
    const count = u16(bytes, end + 10);
    let p = u32(bytes, end + 16);
    const entries = {};
    for (let n = 0; n < count; n++) {
      if (p + 46 > bytes.length || u32(bytes, p) !== 0x02014b50) throw new Error("ZIP 목록이 깨졌다");
      const flags = u16(bytes, p + 8);
      const method = u16(bytes, p + 10);
      const csize = u32(bytes, p + 20);
      const usize = u32(bytes, p + 24);
      const nameLen = u16(bytes, p + 28);
      const extraLen = u16(bytes, p + 30);
      const commentLen = u16(bytes, p + 32);
      const offset = u32(bytes, p + 42);
      if (csize === 0xffffffff || usize === 0xffffffff || offset === 0xffffffff) throw new Error("ZIP64 는 받지 않는다");
      if (flags & 1) throw new Error("암호 ZIP 은 받지 않는다");
      const name = new TextDecoder().decode(bytes.subarray(p + 46, p + 46 + nameLen));
      entries[name] = { method, csize, usize, offset };
      p += 46 + nameLen + extraLen + commentLen;
    }
    return entries;
  }

  async function inflateRaw(data) {
    const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
    return new Uint8Array(await new Response(stream).arrayBuffer());
  }

  async function zipRead(bytes, entries, name) {
    const e = entries[name];
    if (!e) throw new Error("ZIP 안에 " + name + " 이 없다");
    const h = e.offset;
    if (h + 30 > bytes.length || u32(bytes, h) !== 0x04034b50) throw new Error("ZIP 머리가 깨졌다");
    const start = h + 30 + u16(bytes, h + 26) + u16(bytes, h + 28);
    const data = bytes.subarray(start, start + e.csize);
    if (data.length !== e.csize) throw new Error("ZIP 이 잘렸다");
    let out;
    if (e.method === 0) out = data;
    else if (e.method === 8) out = await inflateRaw(data);
    else throw new Error("모르는 압축 방식 " + e.method);
    if (out.length !== e.usize) throw new Error("풀린 크기가 목록과 다르다");
    return out;
  }

  // 금고 안쪽 ZIP 에서 조각 수, 표지 없는 조각 수, 방 수를 센다. 본문은 어디에도 내지 않는다.
  async function countVault(inner) {
    const entries = zipEntries(inner);
    const strict = new TextDecoder("utf-8", { fatal: true });
    const text = strict.decode(await zipRead(inner, entries, "chunks.jsonl"));
    let chunks = 0;
    let unmarked = 0;
    for (const line of text.split("\n")) {
      if (!line.trim()) continue;
      const c = JSON.parse(line);
      chunks++;
      if (typeof c.body !== "string" || !c.body.startsWith(MARK)) unmarked++;
    }
    const meta = JSON.parse(strict.decode(await zipRead(inner, entries, "meta.json")));
    return { chunks, unmarked, rooms: Object.keys(meta.rooms || {}).length };
  }

  // ---------------------------------------------------------------- 기록 요약(PC 에 알려 줄 한 줄)

  function count(log, test) {
    const hit = log.filter(test);
    return hit.filter((x) => x.ok).length + "/" + hit.length;
  }

  function slowest(log, size) {
    const times = log.filter((x) => x.ok && x.vault === size && typeof x.decryptMs === "number").map((x) => x.decryptMs);
    return times.length ? Math.max(...times).toLocaleString("en-US") + "ms" : "-";
  }

  // 한 번의 열기가 성공인가: 표지 없는 조각이 하나라도 있으면 실패로 남긴다.
  function okOf(result) {
    return result.unmarked === undefined || result.unmarked === 0;
  }

  // 기록(log)에서 사람이 PC 에 알려 줄 한 줄을 만든다. 「다시 연 뒤」는 지문 열쇠를 만든 페이지 열기보다 뒤의 열기에서 한 지문 열기다.
  // 표지 없는 조각은 성공·실패를 가리지 않고 모두 더한다(표지 없는 조각이 있는 열기는 okOf 로 실패가 되므로, 성공만 더하면 늘 0 이 된다).
  function summarize(log, chrome) {
    const made = log.filter((x) => x.kind === "make" && x.ok);
    const madePage = made.length ? made[made.length - 1].page : null;
    const unmarked = log.filter((x) => typeof x.unmarked === "number").reduce((a, x) => a + x.unmarked, 0);
    const errors = Array.from(new Set(log.filter((x) => !x.ok && x.err).map((x) => x.err.split(":")[0])));
    const parts = [
      "Chrome " + (chrome || "?"),
      "암호 " + count(log, (x) => x.kind === "pass"),
      "만들기 " + count(log, (x) => x.kind === "make"),
      "지문 " + count(log, (x) => x.kind === "finger"),
      "다시 연 뒤 지문 " + count(log, (x) => x.kind === "finger" && madePage !== null && x.page > madePage),
      "1MB 최장 " + slowest(log, "1MB"),
      "2.4MB 최장 " + slowest(log, "2.4MB"),
      "표지 없는 조각 " + unmarked,
    ];
    if (errors.length) parts.push("오류 " + errors.join(","));
    return parts.join(" · ");
  }

  // ---------------------------------------------------------------- 폰에서 도는 부분

  function b64(bytes) {
    let s = "";
    for (const x of bytes) s += String.fromCharCode(x);
    return btoa(s);
  }

  function unb64(text) {
    return Uint8Array.from(atob(text), (c) => c.charCodeAt(0));
  }

  async function fetchBytes(name) {
    const r = await fetch(name, { cache: "no-store" });
    if (!r.ok) throw new Error(name + " 받기 실패(" + r.status + ")");
    return new Uint8Array(await r.arrayBuffer());
  }

  async function sha256hex(bytes) {
    const d = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
    return Array.from(d, (x) => x.toString(16).padStart(2, "0")).join("");
  }

  const since = (t) => Math.round(performance.now() - t);

  // 금고를 받아 해시를 곁 기록과 견주고, 키로 풀어 센다. 단계마다 걸린 시간을 돌려준다.
  async function openVault(age, keyText, which) {
    const v = VAULTS[which];
    if (!v) throw new Error("모르는 금고 크기");
    let t = performance.now();
    const [bytes, metaBytes] = await Promise.all([fetchBytes(v.file), fetchBytes(v.meta)]);
    const meta = JSON.parse(new TextDecoder().decode(metaBytes));
    const fetchMs = since(t);
    if ((await sha256hex(bytes)) !== meta.vault_sha256) throw new Error("받은 금고의 해시가 곁 기록과 다르다");
    t = performance.now();
    const d = new age.Decrypter();
    d.addIdentity(keyText);
    const inner = await d.decrypt(bytes);
    const decryptMs = since(t);
    t = performance.now();
    const counted = await countVault(inner);
    const parseMs = since(t);
    if (counted.chunks !== meta.chunks) throw new Error("조각 수가 곁 기록과 다르다(" + counted.chunks + " / " + meta.chunks + ")");
    return { vault: v.label, bytes: bytes.length, fetchMs, decryptMs, parseMs, chunks: counted.chunks, unmarked: counted.unmarked, rooms: counted.rooms };
  }

  async function unlockWithPassphrase(age, pass) {
    const box = await fetchBytes(KEY_BOX);
    const d = new age.Decrypter();
    d.addPassphrase(pass);
    return await d.decrypt(box, "text");
  }

  async function makePasskey(age, keyText) {
    const cred = await age.webauthn.createCredential({ keyName: "ym-probe" });
    const e = new age.Encrypter();
    e.addRecipient(new age.webauthn.WebAuthnRecipient({ identity: cred }));
    return { cred, wrapped: b64(await e.encrypt(keyText)) };
  }

  async function unlockWithPasskey(age, cred, wrapped) {
    const d = new age.Decrypter();
    d.addIdentity(new age.webauthn.WebAuthnIdentity({ identity: cred }));
    return await d.decrypt(unb64(wrapped), "text");
  }

  function store() {
    try {
      return window.localStorage;
    } catch (e) {
      return null;
    }
  }

  function loadLog() {
    try {
      const raw = store() && store().getItem(STORE.log);
      const log = raw ? JSON.parse(raw) : [];
      return Array.isArray(log) ? log : [];
    } catch (e) {
      return [];
    }
  }

  function saveLog(log) {
    try {
      if (store()) store().setItem(STORE.log, JSON.stringify(log.slice(-LOG_MAX)));
    } catch (e) {
      /* 기록을 못 남겨도 시험은 화면으로 본다 */
    }
  }

  function nextPage() {
    try {
      const n = Number((store() && store().getItem(STORE.page)) || "0") + 1;
      if (store()) store().setItem(STORE.page, String(n));
      return n;
    } catch (e) {
      return 0;
    }
  }

  function errText(e) {
    const name = (e && e.name) || "Error";
    const msg = String((e && e.message) || e).slice(0, 160);
    return name + ": " + msg;
  }

  function wire(age) {
    const $ = (id) => document.getElementById(id);
    const chromeMatch = navigator.userAgent.match(/Chrome\/(\d+)/);
    const chrome = chromeMatch ? chromeMatch[1] : null;
    const page = nextPage();
    const log = loadLog();
    let keyText = null; // 이 탭의 메모리에만 둔다
    const buttons = ["btn-pass", "btn-make", "btn-finger", "btn-clear"].map($);

    function render() {
      $("summary").textContent = log.length ? summarize(log, chrome) : "아직 없음";
      const ol = $("log");
      ol.textContent = "";
      for (const x of log.slice(-15)) {
        const li = document.createElement("li");
        const times = typeof x.decryptMs === "number" ? " · 키 " + x.unlockMs + "ms · 받기 " + x.fetchMs + "ms · 풀기 " + x.decryptMs + "ms · 세기 " + x.parseMs + "ms" : "";
        const counts = typeof x.chunks === "number" ? " · 조각 " + x.chunks + " · 표지 없음 " + x.unmarked : "";
        li.textContent = x.at + " " + x.kind + " " + (x.ok ? "성공" : "실패") + (x.vault ? " " + x.vault : "") + times + counts + (x.err ? " · " + x.err : "");
        if (!x.ok) li.className = "bad";
        ol.appendChild(li);
      }
    }

    function push(entry) {
      entry.at = new Date().toTimeString().slice(0, 8);
      entry.page = page;
      log.push(entry);
      saveLog(log);
      render();
    }

    async function run(kind, label, fn) {
      buttons.forEach((b) => (b.disabled = true));
      $("status").textContent = label + " 중입니다. 기다려 주세요.";
      await new Promise((r) => setTimeout(r, 50)); // 글이 먼저 그려지게
      try {
        const result = await fn();
        push(Object.assign({ kind, ok: okOf(result) }, result));
        $("status").textContent = label + " 끝";
      } catch (e) {
        push({ kind, ok: false, err: errText(e) });
        $("status").textContent = label + " 실패: " + errText(e);
      } finally {
        buttons.forEach((b) => (b.disabled = false));
      }
    }

    const which = () => document.querySelector("input[name=vault]:checked").value;

    const prf = typeof PublicKeyCredential === "undefined" ? "없음" : "있음";
    $("env").textContent = "Chrome " + (chrome || "?") + " · 지문 열쇠 기능 " + prf + " · 페이지 열기 " + page + "번째 · 감싼 키 " + (store() && store().getItem(STORE.wrapped) ? "있음" : "없음");
    if (typeof PublicKeyCredential !== "undefined" && PublicKeyCredential.getClientCapabilities) {
      PublicKeyCredential.getClientCapabilities()
        .then((c) => {
          $("env").textContent += " · PRF 보고 " + (c["extension:prf"] === true ? "됨" : c["extension:prf"] === false ? "안 됨" : "모름");
        })
        .catch(() => {});
    }
    render();

    if (!age) {
      $("status").textContent = "age 파일을 읽지 못했습니다(파일 해시가 고정 값과 다르면 브라우저가 막습니다). 시험을 할 수 없습니다.";
      buttons.slice(0, 3).forEach((b) => (b.disabled = true));
    }

    $("btn-pass").addEventListener("click", () =>
      run("pass", "암호로 열기", async () => {
        const t = performance.now();
        const key = await unlockWithPassphrase(age, $("pass").value);
        const unlockMs = since(t);
        keyText = key;
        return Object.assign({ unlockMs }, await openVault(age, key, which()));
      })
    );

    $("btn-make").addEventListener("click", () =>
      run("make", "지문 열쇠 만들기", async () => {
        if (!keyText) throw new Error("먼저 1번(암호로 열기)을 성공시켜 주세요");
        const t = performance.now();
        const made = await makePasskey(age, keyText);
        store().setItem(STORE.cred, made.cred);
        store().setItem(STORE.wrapped, made.wrapped);
        return { unlockMs: since(t) };
      })
    );

    $("btn-finger").addEventListener("click", () =>
      run("finger", "지문으로 열기", async () => {
        const cred = store() && store().getItem(STORE.cred);
        const wrapped = store() && store().getItem(STORE.wrapped);
        if (!cred || !wrapped) throw new Error("감싼 키가 없습니다. 2번을 먼저 해 주세요");
        const t = performance.now();
        const key = await unlockWithPasskey(age, cred, wrapped);
        const unlockMs = since(t);
        return Object.assign({ unlockMs }, await openVault(age, key, which()));
      })
    );

    $("btn-clear").addEventListener("click", () => {
      if (!window.confirm("이 폰의 시험 기록과 감싼 키를 지울까요?")) return;
      keyText = null;
      for (const k of Object.values(STORE)) {
        try {
          if (store()) store().removeItem(k);
        } catch (e) {
          /* 못 지운 것은 다음 열기에서 다시 지운다 */
        }
      }
      log.length = 0;
      render();
      $("status").textContent = "지웠습니다";
    });
  }

  return { MARK, VAULTS, KEY_BOX, zipEntries, zipRead, countVault, okOf, summarize, openVault, unlockWithPassphrase, wire };
})();

if (typeof document !== "undefined") {
  YmProbe.wire(typeof age === "undefined" ? null : age);
}
