// 집·증여·상속 세금 도구(house-tax.html)를 새 창 없이 「집·상속」 탭 안에 펼친다.
// 남이 열면 견본(가짜 숫자)만 보인다. 연결된 폰에서는 앱이 방금 읽은 시트 줄을 폰 안에서 끼워 넣는다.
// 도구는 격리된 칸(iframe sandbox + 네트워크를 모두 막는 규칙)에서 돌아, 넣은 숫자를 밖으로 보내거나 저장할 수 없다.
(function (root) {
  const NUMS = () => typeof module !== 'undefined' && module.exports ? require('./numbers-read.js') : root.TaxPensionNumbers;
  const NOTE = 'tp-tool';
  const REASON = { offline: '인터넷이 끊겨 있어요. 연결되면 다시 눌러 주세요.', slow: '20초 넘게 답이 없어요. 잠시 뒤 다시 눌러 주세요.', other: '계산 화면을 받아 오지 못했어요. 잠시 뒤 다시 눌러 주세요.' };
  const CSP = "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; form-action 'none'; base-uri 'none'";
  // 탭 안에 맞게: 앱에 이미 있는 제목·밝기 단추·위쪽 고정 띠·인쇄는 숨기고 여백을 앱에 맞춤
  const CSS = 'html,body{background:transparent!important;overflow:hidden!important}' +
    '.topbar,.bar,.hero .hbar,.hero h1,.hero>p{display:none!important}' +
    '.sits{grid-template-columns:repeat(2,minmax(0,1fr))!important}.hero,.warn,.wrap,.full,footer{padding-left:0!important;padding-right:0!important}.hero{padding-top:0!important}.nav{margin-top:0!important}' +
    '.res{position:static!important;max-height:none!important;overflow:visible!important}';
  // 격리된 칸 안에서 도는 짧은 글: 높이 알리기, 안쪽 이동(#)을 바깥 화면 이동으로 바꾸기, 묻는 상자를 누른 자리 옆에 띄우기
  function inside(NOTE) {
    const say = (o) => parent.postMessage(Object.assign({ note: NOTE }, o), '*');
    const bar = document.getElementById('bartx'), res = document.getElementById('res');
    const top = (el) => Math.round(el.getBoundingClientRect().top + window.scrollY);
    let last = '', tapY = 0;
    const tell = () => {
      const o = { h: Math.ceil(document.body.getBoundingClientRect().height), bar: bar ? bar.textContent : '', res: res ? top(res) : 0, resH: res ? Math.round(res.getBoundingClientRect().height) : 0 };
      const s = JSON.stringify(o); if (s !== last) { last = s; say(o); }
    };
    new ResizeObserver(tell).observe(document.body);
    if (bar) new MutationObserver(tell).observe(bar, { childList: true, characterData: true, subtree: true });
    // 바깥에서 고른 일(예: 세주기)을 도구에서 눌러 둠
    window.addEventListener('message', (e) => { const d = e.data; if (e.source !== parent || !d || d.note !== NOTE || !/^[a-z]{2,6}$/.test(d.sit || '')) return;
      for (let i = 0; i < 12; i++) { const b = [...document.querySelectorAll('.sit[data-s]')].find(x => (x.dataset.s === d.sit) !== (x.getAttribute('aria-pressed') === 'true')); if (!b) break; b.click(); } });   // 누를 때마다 단추를 새로 그려서 하나씩 다시 찾음
    window.addEventListener('pointerdown', (e) => { tapY = e.pageY; }, true);
    window.addEventListener('click', (e) => {
      const a = e.target.closest && e.target.closest('a[href]'); if (!a) return;
      const h = a.getAttribute('href');
      if (h[0] !== '#') { a.target = '_blank'; a.rel = 'noopener noreferrer'; return; }
      e.preventDefault();
      const t = document.getElementById(h.slice(1)); if (t) { if (t.tagName === 'DETAILS') t.open = true; requestAnimationFrame(() => { tell(); say({ go: top(t) }); }); }
    });
    const D = window.HTMLDialogElement && HTMLDialogElement.prototype;
    if (D && D.showModal) { const open = D.showModal; D.showModal = function () { open.call(this);
      this.style.cssText += ';position:absolute;bottom:auto;margin:0 auto;top:' + Math.max(8, Math.min(tapY - 90, document.body.clientHeight - this.offsetHeight - 8)) + 'px'; }; }
    tell();
  }
  // 시트 「앱 키」 줄 → 도구에 끼울 묶음. 뜻이 딱 맞는 줄만 쓰고 나머지 칸은 비워 둔다(짐작하지 않음).
  //  tax_case_* 줄: 「이름:…;누구:…;상황:sell;s_price:…」 / house_buy 줄: 집 살 값 / 연금 줄: 올해 사적연금을 받는지
  function casesFrom(rows, year) {
    const val = (k) => (rows.find(x => x.key === k) || {}), out = [], pairs = (v) => Object.fromEntries(String(v || '').split(';').map(x => [x.slice(0, x.indexOf(':')).trim(), x.slice(x.indexOf(':') + 1).trim()]).filter(x => x[0]));
    const hb = val('house_buy'), m = /^(\d{4}):(\d+)/.exec(hb.value || '');
    if (m) out.push({ name: `${m[1]}년 집 사기`, on: ['buy'], a: { b_type: 'buy', b_price: Number(m[2]) }, note: `시트 「집 구입 계획」 줄 · ${hb.asOf || ''} 기준` });
    for (const r of rows.filter(x => /^tax_case_/.test(x.key))) {
      const { 이름: name, 누구: who, 상황: on, ...a } = pairs(r.value); if (!name || !on) continue;
      out.push({ name, who: who || '', on: on.split(',').map(x => x.trim()), a, note: r.asOf ? `${r.asOf} 기준` : '' });
    }
    const starts = rows.filter(x => /^acct_/.test(x.key)).map(x => Number((/개시:(\d{4})/.exec(x.value) || [])[1]));
    if (starts.length && starts.every(y => y > year)) out.push({ name: `${year}년 이자·연금`, on: ['fin'], a: { f_pen: 'none' }, note: `시트의 연금계좌는 가장 빠른 것도 ${Math.min(...starts)}년에 시작해서, 올해 받는 개인연금은 없어요` });
    return out;
  }
  // cases 가 없으면 견본
  function buildDoc(html, cases) {
    const put = (s, tag, add) => { const i = s.lastIndexOf(tag); return i < 0 ? s + add : s.slice(0, i) + add + s.slice(i); };
    const num = `<script>globalThis.TP_NUM=${JSON.stringify(NUMS().house())}</` + 'script>';   // 격리된 칸은 다른 파일을 못 읽어서 숫자 표를 함께 넣어 줌
    const real = cases ? `<script>globalThis.TP_REAL=${JSON.stringify(cases).replace(/</g, '\\u003c')}</` + 'script>' : '';
    const headIn = `<meta http-equiv="Content-Security-Policy" content="${CSP}">${num}${real}`, style = `<style>${CSS}</style>`, script = `<script>(${inside.toString()})(${JSON.stringify(NOTE)})</` + 'script>';
    const s = html.replace(/<script src="numbers[^"]*"><\/script>\s*/g, '').replace(/<head>/i, () => '<head>' + headIn);
    return put(put(s, '</head>', style), '</body>', script);
  }
  async function load(url) {
    const ac = new AbortController(), t = setTimeout(() => ac.abort(), 20000);
    try { const r = await fetch(url, { signal: ac.signal }), h = r.ok ? await r.text() : ''; return /<\/html>\s*$/i.test(h) && /<head>/i.test(h) ? { html: h } : { why: REASON.other }; }
    catch (e) { return { why: ac.signal.aborted ? REASON.slow : typeof navigator !== 'undefined' && navigator.onLine === false ? REASON.offline : REASON.other }; }
    finally { clearTimeout(t); }
  }
  // 안쪽 칸이 보낸 말만, 숫자는 상식 범위만 받는다
  function readNote(d) {
    if (!d || d.note !== NOTE) return null;
    const n = (v) => Number.isFinite(v) && v >= 0 && v < 200000 ? v : null;
    return { h: n(d.h) >= 100 ? d.h : null, go: n(d.go), res: n(d.res), resH: n(d.resH), bar: typeof d.bar === 'string' ? d.bar.slice(0, 60) : null };
  }

  function mount(box, { url, cases, failed }) {
    let done = false, busy = false, frame = null, res = 0, resH = 0, sit = null, ready = false;
    const tellSit = () => { if (sit && ready && frame) frame.contentWindow.postMessage({ note: NOTE, sit }, '*'); };
    box.innerHTML = `<button type="button" class="card tool-h" aria-expanded="false" aria-controls="toolBody"><span><b>세금만 자세히 셈해 보기</b> <em class="tool-k${cases ? ' real' : ''}">${cases ? '내 숫자' : '연습용'}</em><span class="small">${cases ? '누르면 바로 아래에 펼쳐져요' : '누르면 펼쳐져요. 처음 숫자는 지어낸 것이라 눌러서 바꿔요'}</span></span><i aria-hidden="true"></i></button>
      <div id="toolBody" class="hidden">${failed ? '<div class="note bad tool-x">시트를 못 읽었어요. 여기 보이는 숫자는 내 숫자가 아니라 가짜예요.</div>' : ''}<div class="card tool-msg" role="status"></div><div class="tool-f"></div><button type="button" class="tool-b hidden"><span></span><b>결과 보기</b></button><button type="button" class="chip tool-c hidden">접기</button></div>`;
    const $ = (s) => box.querySelector(s), head = $('.tool-h'), body = $('#toolBody'), msg = $('.tool-msg'), bar = $('.tool-b'), end = $('.tool-c');
    const jump = (y) => window.scrollTo({ top: frame.getBoundingClientRect().top + window.scrollY + y - 12, behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' });
    const seeBar = () => { if (!frame || body.classList.contains('hidden')) return; const t = frame.getBoundingClientRect().top + res; bar.classList.toggle('hidden', !bar.firstChild.textContent || (t < innerHeight - 140 && t + resH > 80)); };
    window.addEventListener('scroll', seeBar, { passive: true });
    window.addEventListener('message', (e) => {
      if (!frame || e.source !== frame.contentWindow) return;
      const n = readNote(e.data); if (!n) return;
      if (n.h) { if (!ready) { ready = true; tellSit(); } const first = !frame.style.height; frame.style.height = n.h + 'px'; if (first) requestAnimationFrame(() => jump(head.getBoundingClientRect().top - frame.getBoundingClientRect().top));   // 처음 열리면 도구가 바로 보이게 카드를 위로 올림
        msg.classList.add('hidden'); end.classList.remove('hidden'); }
      if (n.res !== null) res = n.res; if (n.resH !== null) resH = n.resH;
      if (n.bar !== null) bar.firstChild.textContent = n.bar;
      if (n.go !== null) jump(n.go);
      seeBar();
    });
    async function fill() {
      if (done || busy) return; busy = true;
      msg.classList.remove('hidden'); msg.textContent = '계산 화면을 불러오는 중이에요…';
      const r = await load(url); busy = false;
      if (r.why) {
        msg.innerHTML = '<b>지금은 여기서 못 보여 줘요</b><span class="small"></span><div class="chips"><button type="button" class="chip">다시 불러오기</button></div>';
        msg.querySelector('.small').textContent = r.why; msg.querySelector('button').onclick = fill;
        return;
      }
      done = true;
      frame = document.createElement('iframe'); frame.title = '집·증여·상속 세금 미리보기';
      frame.setAttribute('sandbox', 'allow-scripts allow-popups allow-popups-to-escape-sandbox'); frame.setAttribute('allow', 'clipboard-write *'); frame.setAttribute('scrolling', 'no'); frame.referrerPolicy = 'no-referrer';
      frame.srcdoc = buildDoc(r.html, cases); $('.tool-f').append(frame);
    }
    function toggle(open) { body.classList.toggle('hidden', !open); head.setAttribute('aria-expanded', String(open)); head.querySelector('.small').textContent = open ? '한 번 더 누르면 접혀요' : '누르면 바로 아래에 펼쳐져요'; if (open) { fill(); seeBar(); } }
    head.onclick = () => toggle(head.getAttribute('aria-expanded') !== 'true');
    end.onclick = () => { toggle(false); head.scrollIntoView({ block: 'center' }); head.focus({ preventScroll: true }); };
    bar.onclick = () => jump(res);
    // show('rent'): 펼치고 그 일을 골라 둠 / show(null): 그대로 둠
    return { show(s) { sit = s; if (!s) return; if (head.getAttribute('aria-expanded') !== 'true') toggle(true); tellSit(); } };
  }
  const api = { mount, buildDoc, casesFrom, readNote, load, REASON };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.ToolEmbed = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
