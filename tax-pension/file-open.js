/* 세금·연금 미리 준비 앱 — 받은 파일을 이 폰 안에서 여는 도구 (26.12.29, 판 2.1)
 * 엑셀(xlsx, 암호 걸린 것, 옛 xls), 표가 든 html·csv, PDF, 그것들을 묶은 zip → 줄과 칸의 글자.
 * 파일도 암호도 어디로도 보내지 않는다. 이 파일에는 인터넷을 쓰는 곳이 없다. PDF를 읽는 도구(pdf.js)만 앱 폴더의 pdf/에서 불러온다.
 * 암호는 여는 동안만 쓰고 남기지 않는다. 주민번호는 읽자마자 태어난 해만 남기고 가린다.
 * 화면은 file-ui.js, 무엇이 어느 칸인지는 file-find.js. 처음 켤 때는 안 읽고, 파일을 고른 뒤에 불러온다.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(root); else root.FileOpen = factory(root);
})(typeof self !== 'undefined' ? self : globalThis, function (root) {
  'use strict';
  class Fail extends Error { constructor(code) { super(code); this.code = code; } }   // lock 암호가 있어야 함, pass 암호가 틀림, kind 모르는 파일, image 글자가 없는 PDF, big 너무 큼, broken 깨짐
  const u16 = (b, i) => b[i] | b[i + 1] << 8, u32 = (b, i) => (b[i] | b[i + 1] << 8 | b[i + 2] << 16 | b[i + 3] << 24) >>> 0, cat = (...l) => { const r = new Uint8Array(l.reduce((s, x) => s + x.length, 0)); let i = 0; for (const x of l) { r.set(x, i); i += x.length; } return r; };
  const dec = (b, enc) => new TextDecoder(enc || 'utf-8').decode(b), le32 = (n) => new Uint8Array([n & 255, n >>> 8 & 255, n >>> 16 & 255, n >>> 24 & 255]), utf16 = (s) => { const r = new Uint8Array(s.length * 2); for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); r[i * 2] = c & 255; r[i * 2 + 1] = c >> 8; } return r; };
  const b64 = (s) => { const t = root.atob ? root.atob(s) : Buffer.from(s, 'base64').toString('binary'), r = new Uint8Array(t.length); for (let i = 0; i < t.length; i++) r[i] = t.charCodeAt(i); return r; };
  const MAX = 30e6, OUT = 120e6;   // 이보다 큰 파일은 폰이 멈출 수 있어 안 엶(바이트)

  // ---------- 압축 풀기(zip 안의 deflate) ----------
  const LB = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258], LE = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0];
  const DB = [1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577], DE = [0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13], CO = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15];
  function tree(len) { const cnt = new Uint16Array(16), off = new Uint16Array(16), sym = new Uint16Array(len.length); for (const l of len) cnt[l]++; cnt[0] = 0; for (let i = 1; i < 16; i++) off[i] = off[i - 1] + cnt[i - 1]; for (let i = 0; i < len.length; i++) if (len[i]) sym[off[len[i]]++] = i; return { cnt, sym }; }
  let FIX = null;
  function inflate(b, size) {
    if (size > OUT) throw new Fail('big'); let o = new Uint8Array(size || b.length * 4 || 1024), n = 0, p = 0, bit = 0, hold = 0;
    const bits = (k) => { while (bit < k) { if (p >= b.length) throw new Fail('broken'); hold |= b[p++] << bit; bit += 8; } const v = hold & (1 << k) - 1; hold >>>= k; bit -= k; return v; };
    const sym = (t) => { let code = 0, first = 0, idx = 0; for (let l = 1; l < 16; l++) { code |= bits(1); const c = t.cnt[l]; if (code - c < first) return t.sym[idx + code - first]; idx += c; first = first + c << 1; code <<= 1; } throw new Fail('broken'); };
    const room = (k) => { if (n + k <= o.length) return; if (n + k > OUT) throw new Fail('big'); const x = new Uint8Array(Math.max(o.length * 2, n + k)); x.set(o); o = x; };
    for (let last = 0; !last;) {
      last = bits(1); const type = bits(2);
      if (type === 0) { hold = 0; bit = 0; const l = u16(b, p); p += 4; if (p + l > b.length) throw new Fail('broken'); room(l); o.set(b.subarray(p, p + l), n); n += l; p += l; continue; }
      if (type === 3) throw new Fail('broken'); let L, D;
      if (type === 1) { if (!FIX) { const l = new Uint8Array(288).fill(8, 0, 144).fill(9, 144, 256).fill(7, 256, 280).fill(8, 280); FIX = [tree(l), tree(new Uint8Array(30).fill(5))]; } [L, D] = FIX; }
      else { const hl = bits(5) + 257, hd = bits(5) + 1, hc = bits(4) + 4, cl = new Uint8Array(19); for (let i = 0; i < hc; i++) cl[CO[i]] = bits(3); const ct = tree(cl), l = new Uint8Array(hl + hd); for (let i = 0; i < hl + hd;) { const s = sym(ct); if (s < 16) { l[i++] = s; continue; } const v = s === 16 ? l[i - 1] : 0; let r = s === 16 ? 3 + bits(2) : s === 17 ? 3 + bits(3) : 11 + bits(7); while (r-- && i < hl + hd) l[i++] = v; } L = tree(l.subarray(0, hl)); D = tree(l.subarray(hl)); }
      for (;;) { const s = sym(L); if (s < 256) { room(1); o[n++] = s; continue; } if (s === 256) break; const k = LB[s - 257] + bits(LE[s - 257]), ds = sym(D), d = DB[ds] + bits(DE[ds]); if (d > n) throw new Fail('broken'); room(k); for (let i = 0; i < k; i++, n++) o[n] = o[n - d]; }
    }
    return o.subarray(0, n);
  }
  function unzip(b) {
    let e = b.length - 22; while (e >= 0 && u32(b, e) !== 0x06054b50) e--; if (e < 0) throw new Fail('broken'); const cnt = u16(b, e + 10), m = new Map(); let p = u32(b, e + 16);
    for (let i = 0; i < cnt && u32(b, p) === 0x02014b50; i++) { const flag = u16(b, p + 8), how = u16(b, p + 10), cs = u32(b, p + 20), us = u32(b, p + 24), nl = u16(b, p + 28), xl = u16(b, p + 30), kl = u16(b, p + 32), at = u32(b, p + 42), nb = b.subarray(p + 46, p + 46 + nl); let name; try { name = new TextDecoder('utf-8', { fatal: true }).decode(nb); } catch (x) { name = dec(nb, 'euc-kr'); }
      m.set(name.replace(/\\/g, '/'), { lock: !!(flag & 1), get: () => { if (flag & 1) throw new Fail('kind'); const s = at + 30 + u16(b, at + 26) + u16(b, at + 28), c = b.subarray(s, s + cs); return how === 0 ? c : how === 8 ? inflate(c, us) : (() => { throw new Fail('kind'); })(); } }); p += 46 + nl + xl + kl; }
    return m;
  }

  // ---------- 암호 걸린 엑셀(ECMA-376 두 가지 방식) ----------
  const K5 = [], K2 = [], H5 = [], H384 = [], H2 = [];
  (() => { const pr = []; for (let i = 2; pr.length < 80; i++) if (pr.every(q => i % q)) pr.push(i);   // 표는 소수의 제곱근·세제곱근 소수점 아래에서 셈함
    const root3 = (x, k) => { let lo = 0n, hi = 1n << 80n; const t = BigInt(x) << BigInt(64 * k); while (lo < hi) { const m = lo + hi + 1n >> 1n; if (m ** BigInt(k) <= t) lo = m; else hi = m - 1n; } return lo & (1n << 64n) - 1n; }, two = (v) => [Number(v >> 32n) | 0, Number(v & 0xffffffffn) | 0];
    pr.forEach((q, i) => { const v = root3(q, 3); K5.push(...two(v)); if (i < 64) K2.push(Number(v >> 32n) | 0); }); pr.slice(0, 8).forEach(q => { const v = root3(q, 2); H5.push(...two(v)); H2.push(Number(v >> 32n) | 0); }); pr.slice(8, 16).forEach(q => H384.push(...two(root3(q, 2)))); })();
  const pad = (m, blk, ln) => { const n = Math.ceil((m.length + 1 + ln) / blk) * blk, r = new Uint8Array(n); r.set(m); r[m.length] = 128; const v = m.length * 8; r[n - 1] = v & 255; r[n - 2] = v >>> 8 & 255; r[n - 3] = v >>> 16 & 255; r[n - 4] = v >>> 24 & 255; r[n - 5] = Math.floor(v / 2 ** 32); return r; };
  const be = (w, n) => { const r = new Uint8Array(w.length * 4); w.forEach((x, i) => { r[i * 4] = x >>> 24; r[i * 4 + 1] = x >>> 16 & 255; r[i * 4 + 2] = x >>> 8 & 255; r[i * 4 + 3] = x & 255; }); return r.subarray(0, n); }, rd = (b, i) => b[i] << 24 | b[i + 1] << 16 | b[i + 2] << 8 | b[i + 3];
  function sha1(m) { const b = pad(m, 64, 8), h = [0x67452301, 0xefcdab89 | 0, 0x98badcfe | 0, 0x10325476, 0xc3d2e1f0 | 0], w = new Int32Array(80); for (let p = 0; p < b.length; p += 64) { for (let i = 0; i < 16; i++) w[i] = rd(b, p + i * 4); for (let i = 16; i < 80; i++) { const x = w[i - 3] ^ w[i - 8] ^ w[i - 14] ^ w[i - 16]; w[i] = x << 1 | x >>> 31; } let [a, c, d, e, f] = h; for (let i = 0; i < 80; i++) { const t = (a << 5 | a >>> 27) + (i < 20 ? (c & d | ~c & e) + 0x5a827999 : i < 40 ? (c ^ d ^ e) + 0x6ed9eba1 : i < 60 ? (c & d | c & e | d & e) + 0x8f1bbcdc : (c ^ d ^ e) + 0xca62c1d6) + f + w[i] | 0; f = e; e = d; d = c << 30 | c >>> 2; c = a; a = t; } h[0] = h[0] + a | 0; h[1] = h[1] + c | 0; h[2] = h[2] + d | 0; h[3] = h[3] + e | 0; h[4] = h[4] + f | 0; } return be(h, 20); }
  function sha256(m) { const b = pad(m, 64, 8), h = H2.slice(), w = new Int32Array(64), r = (x, n) => x >>> n | x << 32 - n; for (let p = 0; p < b.length; p += 64) { for (let i = 0; i < 16; i++) w[i] = rd(b, p + i * 4); for (let i = 16; i < 64; i++) { const x = w[i - 15], y = w[i - 2]; w[i] = w[i - 16] + (r(x, 7) ^ r(x, 18) ^ x >>> 3) + w[i - 7] + (r(y, 17) ^ r(y, 19) ^ y >>> 10) | 0; } const s = h.slice(); for (let i = 0; i < 64; i++) { const t1 = s[7] + (r(s[4], 6) ^ r(s[4], 11) ^ r(s[4], 25)) + (s[4] & s[5] ^ ~s[4] & s[6]) + K2[i] + w[i] | 0, t2 = (r(s[0], 2) ^ r(s[0], 13) ^ r(s[0], 22)) + (s[0] & s[1] ^ s[0] & s[2] ^ s[1] & s[2]) | 0; s.pop(); s.unshift(t1 + t2 | 0); s[4] = s[4] + t1 | 0; } for (let i = 0; i < 8; i++) h[i] = h[i] + s[i] | 0; } return be(h, 32); }
  const W5 = new Int32Array(160);
  function sha512(m, H, n) {
    const b = pad(m, 128, 16), h = Int32Array.from(H || H5), w = W5, s = new Int32Array(16);
    for (let p = 0; p < b.length; p += 128) {
      for (let i = 0; i < 32; i++) w[i] = rd(b, p + i * 4);
      for (let i = 32; i < 160; i += 2) {
        const xh = w[i - 30], xl = w[i - 29], yh = w[i - 4], yl = w[i - 3];
        const ah = (xh >>> 1 | xl << 31) ^ (xh >>> 8 | xl << 24) ^ xh >>> 7, al = (xl >>> 1 | xh << 31) ^ (xl >>> 8 | xh << 24) ^ (xl >>> 7 | xh << 25), ch = (yh >>> 19 | yl << 13) ^ (yl >>> 29 | yh << 3) ^ yh >>> 6, cl = (yl >>> 19 | yh << 13) ^ (yh >>> 29 | yl << 3) ^ (yl >>> 6 | yh << 26);
        const l = (al >>> 0) + (cl >>> 0) + (w[i - 31] >>> 0) + (w[i - 13] >>> 0); w[i + 1] = l | 0; w[i] = ah + ch + w[i - 32] + w[i - 14] + (l / 4294967296 | 0) | 0;
      }
      s.set(h);
      for (let i = 0; i < 160; i += 2) {
        const eh = s[8], el = s[9], ah = s[0], al = s[1];
        const s1h = (eh >>> 14 | el << 18) ^ (eh >>> 18 | el << 14) ^ (el >>> 9 | eh << 23), s1l = (el >>> 14 | eh << 18) ^ (el >>> 18 | eh << 14) ^ (eh >>> 9 | el << 23), chh = eh & s[10] ^ ~eh & s[12], chl = el & s[11] ^ ~el & s[13];
        const l1 = (s[15] >>> 0) + (s1l >>> 0) + (chl >>> 0) + (K5[i + 1] >>> 0) + (w[i + 1] >>> 0), t1l = l1 | 0, t1h = s[14] + s1h + chh + K5[i] + w[i] + (l1 / 4294967296 | 0) | 0;
        const s0h = (ah >>> 28 | al << 4) ^ (al >>> 2 | ah << 30) ^ (al >>> 7 | ah << 25), s0l = (al >>> 28 | ah << 4) ^ (ah >>> 2 | al << 30) ^ (ah >>> 7 | al << 25), mh = ah & s[2] ^ ah & s[4] ^ s[2] & s[4], ml = al & s[3] ^ al & s[5] ^ s[3] & s[5], l2 = (s0l >>> 0) + (ml >>> 0), t2h = s0h + mh + (l2 / 4294967296 | 0) | 0;
        s.copyWithin(2, 0, 14); const l3 = (s[9] >>> 0) + (t1l >>> 0); s[8] = s[8] + t1h + (l3 / 4294967296 | 0) | 0; s[9] = l3 | 0;
        const l2l = l2 % 4294967296, l5 = (t1l >>> 0) + l2l; s[1] = l5 | 0; s[0] = t1h + t2h + (l5 / 4294967296 | 0) | 0;
      }
      for (let i = 0; i < 16; i += 2) { const l = (h[i + 1] >>> 0) + (s[i + 1] >>> 0); h[i + 1] = l | 0; h[i] = h[i] + s[i] + (l / 4294967296 | 0) | 0; }
    }
    return be([...h], n || 64);
  }
  const HASH = { SHA1: sha1, SHA256: sha256, SHA384: (m) => sha512(m, H384, 48), SHA512: (m) => sha512(m) };
  const SB = new Uint8Array(256), IS = new Uint8Array(256); (() => { let p = 1, q = 1; do { p = p ^ p << 1 & 255 ^ (p & 128 ? 27 : 0); q ^= q << 1; q ^= q << 2; q ^= q << 4; q &= 255; if (q & 128) q ^= 9; const x = q ^ (q << 1 | q >> 7) ^ (q << 2 | q >> 6) ^ (q << 3 | q >> 5) ^ (q << 4 | q >> 4); SB[p] = (x ^ 99) & 255; } while (p !== 1); SB[0] = 99; SB.forEach((v, i) => { IS[v] = i; }); })();
  const mul = (a, b) => { let r = 0; while (b) { if (b & 1) r ^= a; a = a << 1 ^ (a & 128 ? 283 : 0); b >>= 1; } return r & 255; }, M = [9, 11, 13, 14].map(k => Uint8Array.from({ length: 256 }, (_, i) => mul(i, k)));
  function aes(key) {   // 푸는 쪽만
    const nk = key.length / 4, R = nk + 6, w = new Uint8Array(16 * (R + 1)); w.set(key); let rc = 1; for (let i = nk; i < 4 * (R + 1); i++) { let t = [...w.subarray(i * 4 - 4, i * 4)]; if (i % nk === 0) { t = [SB[t[1]] ^ rc, SB[t[2]], SB[t[3]], SB[t[0]]]; rc = rc << 1 ^ (rc & 128 ? 283 : 0); } else if (nk > 6 && i % nk === 4) t = t.map(x => SB[x]); for (let j = 0; j < 4; j++) w[i * 4 + j] = w[(i - nk) * 4 + j] ^ t[j]; }
    const [m9, mb, md, me] = M, s = new Uint8Array(16), t = new Uint8Array(16);
    return (b, p, o) => { for (let i = 0; i < 16; i++) s[i] = b[p + i] ^ w[R * 16 + i]; for (let r = R - 1; r >= 0; r--) { for (let c = 0; c < 4; c++) for (let q = 0; q < 4; q++) t[(c + q & 3) * 4 + q] = IS[s[c * 4 + q]]; for (let i = 0; i < 16; i++) t[i] ^= w[r * 16 + i]; if (!r) { s.set(t); break; } for (let c = 0; c < 16; c += 4) { const [a, d, e, f] = [t[c], t[c + 1], t[c + 2], t[c + 3]]; s[c] = me[a] ^ mb[d] ^ md[e] ^ m9[f]; s[c + 1] = m9[a] ^ me[d] ^ mb[e] ^ md[f]; s[c + 2] = md[a] ^ m9[d] ^ me[e] ^ mb[f]; s[c + 3] = mb[a] ^ md[d] ^ m9[e] ^ me[f]; } } o.set(s, p); };
  }
  function cbc(key, iv, b) { const f = aes(key), n = b.length & ~15, o = new Uint8Array(n); for (let p = 0; p < n; p += 16) { f(b, p, o); for (let i = 0; i < 16; i++) o[p + i] ^= p ? b[p - 16 + i] : iv[i]; } return o; }
  const ecb = (key, b) => { const f = aes(key), n = b.length & ~15, o = new Uint8Array(n); for (let p = 0; p < n; p += 16) f(b, p, o); return o; }, same = (a, b, n) => { for (let i = 0; i < n; i++) if (a[i] !== b[i]) return false; return true; }, fit = (b, n) => { const r = new Uint8Array(n).fill(0x36); r.set(b.subarray(0, n)); return r; };
  const tick = () => new Promise(r => setTimeout(r, 0));
  async function spin(H, h, n) { const L = h.length, b = new Uint8Array(L + 4); for (let i = 0; i < n; i++) { b[0] = i & 255; b[1] = i >>> 8 & 255; b[2] = i >>> 16 & 255; b[3] = i >>> 24; b.set(h, 4); h = H(b); if (i % 5000 === 4999) await tick(); } return h; }   // 화면이 멈추지 않게 쉬어 감
  async function unlock(info, pkg, pw) {
    const ver = u16(info, 0), sub = u16(info, 2), size = u32(pkg, 0), body = pkg.subarray(8), P = utf16(pw.normalize('NFC'));
    if (sub === 4 && ver === 4) {   // agile
      const x = dec(info.subarray(8)), tag = (t) => (new RegExp(`<(?:\\w+:)?${t}\\b([^>]*)>`).exec(x) || [])[1] || '', at = (s, k) => (new RegExp(`\\b${k}="([^"]*)"`).exec(s) || [])[1], kd = tag('keyData'), ek = tag('encryptedKey'), hn = (s) => HASH[String(at(s, 'hashAlgorithm')).replace(/-/g, '').toUpperCase()], H = hn(ek), H1 = hn(kd); if (!H || !H1 || at(ek, 'cipherAlgorithm') !== 'AES') throw new Fail('kind');
      const salt = b64(at(ek, 'saltValue')), kb = Number(at(ek, 'keyBits')) / 8, h = await spin(H, H(cat(salt, P)), Math.min(1e7, Number(at(ek, 'spinCount')))), key = (k) => fit(H(cat(h, new Uint8Array(k))), kb), iv = fit(salt, 16);
      const vi = cbc(key([0xfe, 0xa7, 0xd2, 0x76, 0x3b, 0x4b, 0x9e, 0x79]), iv, b64(at(ek, 'encryptedVerifierHashInput'))).subarray(0, salt.length), vh = cbc(key([0xd7, 0xaa, 0x0f, 0x6d, 0x30, 0x61, 0x34, 0x4e]), iv, b64(at(ek, 'encryptedVerifierHashValue'))), hv = H(vi); if (!same(hv, vh, hv.length)) throw new Fail('pass');
      const sk = cbc(key([0x14, 0x6e, 0x0b, 0xe7, 0xab, 0xac, 0xd0, 0xd6]), iv, b64(at(ek, 'encryptedKeyValue'))).subarray(0, kb), ks = b64(at(kd, 'saltValue')), o = new Uint8Array(body.length & ~15); for (let i = 0, p = 0; p < o.length; i++, p += 4096) o.set(cbc(sk, fit(H1(cat(ks, le32(i))), 16), body.subarray(p, p + 4096)), p); return o.subarray(0, size);
    }
    if (sub === 2) {   // standard
      const hl = u32(info, 8), hd = 12, kb = u32(info, hd + 16) / 8, v = hd + hl, ss = u32(info, v), salt = info.subarray(v + 4, v + 4 + ss), ev = info.subarray(v + 4 + ss, v + 20 + ss), hs = u32(info, v + 20 + ss), eh = info.subarray(v + 24 + ss, v + 56 + ss); if (u32(info, hd + 8) < 0x660e || u32(info, hd + 8) > 0x6610) throw new Fail('kind');
      const h = sha1(cat(await spin(sha1, sha1(cat(salt, P)), 50000), le32(0))), x = (c) => { const b = new Uint8Array(64).fill(c); for (let i = 0; i < 20; i++) b[i] ^= h[i]; return sha1(b); }, key = cat(x(0x36), x(0x5c)).slice(0, kb); if (!same(sha1(ecb(key, ev)), ecb(key, eh), hs)) throw new Fail('pass'); return ecb(key, body).subarray(0, size);
    }
    throw new Fail('kind');
  }

  // ---------- 옛 엑셀 묶음(OLE) ----------
  function ole(b) {
    const ss = 1 << u16(b, 30), ms = 1 << u16(b, 32), cut = u32(b, 56), sec = (i) => b.subarray((i + 1) * ss, (i + 2) * ss), ok = (i) => i < 0xfffffff0, fs = []; for (let i = 0; i < 109; i++) { const v = u32(b, 76 + i * 4); if (ok(v)) fs.push(v); }
    for (let d = u32(b, 68), n = 0; ok(d) && n++ < 9999;) { const s = sec(d); for (let i = 0; i < ss / 4 - 1; i++) { const v = u32(s, i * 4); if (ok(v)) fs.push(v); } d = u32(s, ss - 4); }
    const fat = []; for (const f of fs) { const s = sec(f); for (let i = 0; i < ss; i += 4) fat.push(u32(s, i)); }
    const chain = (i, f, get, max) => { const l = []; for (let n = 0; ok(i) && i !== undefined && n++ < max; i = f[i]) l.push(get(i)); return cat(...l); }, big = (i) => chain(i, fat, sec, 1e6), dir = big(u32(b, 48)), mf = ok(u32(b, 60)) ? big(u32(b, 60)) : new Uint8Array(0), mfat = []; for (let i = 0; i + 3 < mf.length; i += 4) mfat.push(u32(mf, i));
    const E = []; for (let p = 0; p + 128 <= dir.length; p += 128) { const nl = u16(dir, p + 64); if (nl > 1) E.push({ name: dec(dir.subarray(p, p + nl - 2), 'utf-16le'), type: dir[p + 66], at: u32(dir, p + 116), size: u32(dir, p + 120) }); }
    const rt = E.find(e => e.type === 5), mini = rt ? big(rt.at) : new Uint8Array(0); return { has: (n) => E.some(e => e.name === n), get: (n) => { const e = E.find(x => x.name === n && x.type === 2); if (!e) return null; return (e.size < cut ? chain(e.at, mfat, i => mini.subarray(i * ms, (i + 1) * ms), 1e6) : big(e.at)).subarray(0, e.size); } };
  }
  // 옛 엑셀(xls)의 칸: 글자와 숫자만
  function biff(b) {
    const recs = []; for (let p = 0; p + 4 <= b.length;) { const t = u16(b, p), n = u16(b, p + 2); recs.push([t, b.subarray(p + 4, p + 4 + n), p]); p += 4 + n; } if (recs.some(r => r[0] === 0x2f)) throw new Fail('kind');
    const sheets = [], sst = [], f64 = (d, i) => new DataView(d.buffer, d.byteOffset + i, 8).getFloat64(0, true), rk = (v) => { let x; if (v & 2) x = v >> 2; else { const a = new DataView(new ArrayBuffer(8)); a.setUint32(4, v & 0xfffffffc, true); x = a.getFloat64(0, true); } return v & 1 ? x / 100 : x; };
    const str = (d, i, n) => { const w = d[i] & 1; return w ? dec(d.subarray(i + 1, i + 1 + n * 2), 'utf-16le') : dec(d.subarray(i + 1, i + 1 + n), 'latin1'); };
    recs.forEach(([t, d, at], k) => {
      if (t === 0x85) sheets.push({ at: u32(d, 0), name: str(d, 7, d[6]), rows: [] });
      if (t === 0xfc) { const L = [d]; for (let j = k + 1; j < recs.length && recs[j][0] === 0x3c; j++) L.push(recs[j][1]); let s = 0, p = 8, N = u32(d, 4); const next = () => { while (p >= L[s].length && s < L.length - 1) { p -= L[s].length; s++; } };
        for (let i = 0; i < N; i++) { next(); let n = u16(L[s], p), f = L[s][p + 2]; p += 3; let run = 0, ext = 0; if (f & 8) { run = u16(L[s], p); p += 2; } if (f & 4) { ext = u32(L[s], p); p += 4; } let out = ''; while (n > 0) { if (p >= L[s].length) { if (s >= L.length - 1) break; s++; p = 0; f = f & ~1 | L[s][p++] & 1; } const w = f & 1 ? 2 : 1, c = Math.min(n, Math.floor((L[s].length - p) / w)); if (!c) { p = L[s].length; continue; } out += dec(L[s].subarray(p, p + c * w), w === 2 ? 'utf-16le' : 'latin1'); p += c * w; n -= c; } sst.push(out); p += run * 4 + ext; } }
    });
    let cur = null, wait = null; const put = (r, c, v) => { if (!cur) return; (cur.rows[r] = cur.rows[r] || [])[c] = v; };
    for (const [t, d, at] of recs) { if (t === 0x809) { cur = sheets.find(s => s.at === at) || null; continue; } if (!cur) continue; const r = d.length > 3 ? u16(d, 0) : 0, c = d.length > 3 ? u16(d, 2) : 0;
      if (t === 0xfd) put(r, c, sst[u32(d, 6)] ?? ''); else if (t === 0x204) put(r, c, str(d, 8, u16(d, 6))); else if (t === 0x203) put(r, c, f64(d, 6)); else if (t === 0x27e) put(r, c, rk(u32(d, 6) | 0)); else if (t === 0xbd) for (let i = 4, k = c; i + 6 <= d.length - 2; i += 6, k++) put(r, k, rk(u32(d, i + 2) | 0)); else if (t === 6) { if (d[12] === 255 && d[13] === 255) { wait = d[6] === 0 ? [r, c] : null; } else put(r, c, f64(d, 6)); } else if (t === 0x207 && wait) { put(...wait, str(d, 2, u16(d, 0))); wait = null; } }
    return sheets.map(s => ({ name: s.name, rows: square(s.rows) }));
  }
  const square = (rows) => { const r = []; for (let i = 0; i < rows.length; i++) { const a = rows[i] || [], l = []; for (let j = 0; j < a.length; j++) l.push(a[j] === undefined ? null : a[j]); r.push(l); } return r; };

  // ---------- 새 엑셀(xlsx) ----------
  const ent = (s) => s.replace(/&(?:lt|gt|amp|quot|apos|nbsp|#(\d+)|#x([\da-f]+));/gi, (m, d, h) => d ? String.fromCodePoint(+d) : h ? String.fromCodePoint(parseInt(h, 16)) : { '&lt;': '<', '&gt;': '>', '&amp;': '&', '&quot;': '"', '&apos;': "'", '&nbsp;': ' ' }[m.toLowerCase()] ?? m), attr = (s, k) => { const m = new RegExp(`(?:^|\\s)${k}="([^"]*)"`).exec(s); return m ? ent(m[1]) : undefined; };
  const texts = (s) => { let o = ''; const q = s.replace(/<(?:\w+:)?rPh\b[\s\S]*?<\/(?:\w+:)?rPh>/g, ''), re = /<(?:\w+:)?t(?:\s[^>]*)?>([\s\S]*?)<\/(?:\w+:)?t>/g; let m; while ((m = re.exec(q))) o += ent(m[1]); return o; };
  function xlsx(b) {
    const z = unzip(b), rd = (n) => { const f = z.get(n.replace(/^\//, '')); return f ? dec(f.get()) : null; }, wb = rd('xl/workbook.xml'); if (!wb) throw new Fail('kind');
    const rel = {}; for (const m of (rd('xl/_rels/workbook.xml.rels') || '').matchAll(/<(?:\w+:)?Relationship\b([^>]*)>/g)) rel[attr(m[1], 'Id')] = attr(m[1], 'Target'); const ss = [], sx = rd('xl/sharedStrings.xml'); if (sx) for (const m of sx.matchAll(/<(?:\w+:)?si\b(?:[^>]*\/>|[^>]*>([\s\S]*?)<\/(?:\w+:)?si>)/g)) ss.push(texts(m[1] || ''));
    const out = []; for (const m of wb.matchAll(/<(?:\w+:)?sheet\b([^>]*)>/g)) {
      const id = (/\w+:id="([^"]*)"/.exec(m[1]) || [])[1], t = rel[id]; if (!t) continue; const x = rd(t[0] === '/' ? t : 'xl/' + t); if (!x) continue; const rows = []; let r = -1, c = -1;
      for (const q of x.matchAll(/<(?:\w+:)?row\b([^>]*?)(\/?)>|<(?:\w+:)?c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/(?:\w+:)?c>)/g)) {
        if (q[3] === undefined) { const n = attr(q[1], 'r'); r = n ? n - 1 : r + 1; c = -1; if (r > 2e5) throw new Fail('big'); continue; }
        const ref = attr(q[3], 'r'), ty = attr(q[3], 't') || 'n'; if (ref) { const k = /^([A-Z]+)(\d+)$/.exec(ref); if (k) { c = 0; for (const ch of k[1]) c = c * 26 + ch.charCodeAt(0) - 64; c--; r = k[2] - 1; } } else c++; if (r < 0 || c > 2000 || q[4] === undefined) continue;
        const v = (/<(?:\w+:)?v(?:\s[^>]*)?>([\s\S]*?)<\/(?:\w+:)?v>/.exec(q[4]) || [])[1]; let val = ty === 'inlineStr' ? texts(q[4]) : v === undefined ? null : ty === 's' ? ss[+v] ?? '' : ty === 'str' || ty === 'd' || ty === 'e' ? ent(v) : ty === 'b' ? v === '1' : Number(v); if (typeof val === 'number' && !Number.isFinite(val)) val = null; (rows[r] = rows[r] || [])[c] = val;
      } out.push({ name: attr(m[1], 'name') || '', rows: square(rows) }); }
    return out;
  }

  // ---------- 표가 든 html, 엑셀 2003 xml, csv ----------
  const strip = (s) => ent(s.replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]*>/g, '')).replace(/\s+/g, ' ').trim();
  function tables(t) {
    const out = [], old = /<(?:\w+:)?Workbook\b/.test(t), tb = old ? /<(?:\w+:)?Worksheet\b([^>]*)>([\s\S]*?)<\/(?:\w+:)?Worksheet>/g : /<table\b([^>]*)>([\s\S]*?)<\/table>/gi, tr = old ? /<(?:\w+:)?Row\b[^>]*>([\s\S]*?)<\/(?:\w+:)?Row>/g : /<tr\b[^>]*>([\s\S]*?)(?=<tr\b|<\/tr>|$)/gi, td = old ? /<(?:\w+:)?Cell\b([^>]*?)(?:\/>|>([\s\S]*?)<\/(?:\w+:)?Cell>)/g : /<t[dh]\b([^>]*)>([\s\S]*?)(?=<t[dh]\b|<\/t[dh]>|$)/gi;
    for (const a of t.matchAll(tb)) { const rows = [], hold = []; for (const r of a[2].matchAll(tr)) { const l = []; let c = 0; const skip = () => { while (hold[c] > 0) { hold[c]--; l[c++] = null; } }; for (const d of r[1].matchAll(td)) { skip(); const num = (k) => Math.min(200, Number((new RegExp(`${k}=["']?(\\d+)`, 'i').exec(d[1]) || [])[1]) || 1); if (old) { const i = num('Index'); if (/Index=/.test(d[1])) while (c < i - 1) l[c++] = null; } const cs = old ? 1 + (/MergeAcross/.test(d[1]) ? num('MergeAcross') : 0) : num('colspan'), rs = old ? 1 : num('rowspan'); l[c] = strip(d[2] || ''); for (let i = 0; i < cs; i++) { if (i) l[c + i] = null; if (rs > 1) hold[c + i] = rs - 1; } c += cs; } skip(); rows.push(l); } out.push({ name: strip(old ? attr(a[1], 'ss:Name') || '' : ''), rows: square(rows) }); }
    const rest = strip(t.replace(/<(style|script)\b[\s\S]*?<\/\1>/gi, '')); return { sheets: out, text: rest };
  }
  function csv(t) { const rows = []; let r = [], v = '', q = false; const tab = (t.slice(0, 2000).match(/\t/g) || []).length > (t.slice(0, 2000).match(/,/g) || []).length ? '\t' : ','; for (let i = 0; i < t.length; i++) { const c = t[i]; if (q) { if (c === '"') { if (t[i + 1] === '"') { v += '"'; i++; } else q = false; } else v += c; } else if (c === '"') q = true; else if (c === tab) { r.push(v.trim()); v = ''; } else if (c === '\n') { r.push(v.trim()); rows.push(r); r = []; v = ''; } else if (c !== '\r') v += c; } if (v || r.length) { r.push(v.trim()); rows.push(r); } return rows; }
  const plain = (b) => { if (b[0] === 0xff && b[1] === 0xfe) return dec(b, 'utf-16le'); try { return new TextDecoder('utf-8', { fatal: true }).decode(b); } catch (e) { return dec(b, 'euc-kr'); } };

  // ---------- PDF ----------
  let PDF = null; const setPdf = (x) => { PDF = x; };   // {lib, cMapUrl, fontUrl}를 돌려주는 함수
  // 글자 조각을 줄로 모으고, 많이 떨어진 곳에서 칸을 나눔
  function toRows(items) {
    const L = items.filter(i => i.s.trim()).sort((a, b) => b.y - a.y || a.x - b.x), rows = []; for (const i of L) { const r = rows.find(z => Math.abs(z.y - i.y) <= Math.max(2, Math.min(z.h, i.h) * 0.45)); if (r) { r.l.push(i); } else rows.push({ y: i.y, h: i.h, l: [i] }); }
    return rows.map(r => { r.l.sort((a, b) => a.x - b.x); const c = [], at = []; let end = null; for (const i of r.l) { const gap = end === null ? 99 : i.x - end; if (end === null || gap > i.h * 0.9 || /\d$/.test(c[c.length - 1]) && /^[\d(]/.test(i.s) && gap > i.h * 0.35) { c.push(i.s); at.push([i.x, 0]); } else c[c.length - 1] += (gap > i.h * 0.18 ? ' ' : '') + i.s; end = i.x + i.w; at[at.length - 1][1] = end; } return Object.assign(c.map(s => s.replace(/\s+/g, ' ').trim()), { px: at }); });   // px: 칸마다 왼쪽·오른쪽 끝 자리
  }
  async function pdf(b, pw) {
    if (!PDF) throw new Fail('kind'); const { lib, cMapUrl, fontUrl } = await PDF(); let d; const job = lib.getDocument({ data: b.slice(), password: pw || undefined, cMapUrl, cMapPacked: true, standardFontDataUrl: fontUrl, isEvalSupported: false, disableFontFace: true, useSystemFonts: false, verbosity: 0 });
    try { d = await job.promise; } catch (e) { if (e && e.name === 'PasswordException') throw new Fail(pw ? 'pass' : 'lock'); throw new Fail('broken'); }
    try { const pages = []; for (let i = 1; i <= Math.min(80, d.numPages); i++) { const p = await d.getPage(i), t = await p.getTextContent(); pages.push(toRows(t.items.filter(x => x.str).map(x => ({ s: x.str, x: x.transform[4], y: x.transform[5], w: x.width, h: Math.abs(x.transform[3]) || Math.abs(x.transform[0]) || x.height || 10 })))); p.cleanup(); } if (pages.flat(2).join('').length < 40) throw new Fail('image'); return pages; } finally { job.destroy(); }
  }

  // ---------- 주민번호: 태어난 해만 남기고 가림 ----------
  const RRN = /(?<!\d)(\d{2})(\d{2})(\d{2})\s*[-–]\s*([\d*●Xx])[\d*●Xx]{6}(?![\d*])/g;
  function yearOf(yy, g, Y) { const c = /[1256]/.test(g) ? 1900 : /[3478]/.test(g) ? 2000 : null, l = c ? [c + +yy] : [1900 + +yy, 2000 + +yy].filter(v => Y - v >= 15 && Y - v <= 100); return l.length === 1 ? l[0] : null; }
  function mask(rows, births, Y) { return rows.map(r => Object.assign(r.map(v => typeof v === 'string' ? v.replace(RRN, (m, yy, mo, da, g) => { if (+mo >= 1 && +mo <= 12 && +da >= 1 && +da <= 31) { const y = yearOf(yy, g, Y); if (y) births.push(y); } return '(가림)'; }) : v), r.px ? { px: r.px } : null)); }

  // 파일 하나 열기. pw: 여는 암호(없으면 안 줌). 돌려주는 것: [{name, sheets: [{name, rows, births}], pdf}]
  async function open(name, bytes, pw, Y, deep) {
    const b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes); if (b.length > MAX) throw new Fail('big'); if (b.length < 8) throw new Fail('broken');
    const done = (sheets, o) => [{ name, ...o, sheets: sheets.map(s => { const births = []; return { name: s.name, rows: mask(s.rows, births, Y), births }; }) }];
    if (b[0] === 0x25 && b[1] === 0x50 || dec(b.subarray(0, 1024), 'latin1').includes('%PDF-')) return done((await pdf(b, pw)).map((rows, i) => ({ name: String(i + 1), rows })), { pdf: true });
    if (u32(b, 0) === 0xe011cfd0) { const o = ole(b); if (o.has('EncryptedPackage')) { if (!pw) throw new Fail('lock'); return done(xlsx(await unlock(o.get('EncryptionInfo'), o.get('EncryptedPackage'), pw))); } const w = o.get('Workbook') || o.get('Book'); if (!w) throw new Fail('kind'); return done(biff(w)); }
    if (u32(b, 0) === 0x04034b50) { const z = unzip(b); if (z.has('xl/workbook.xml')) return done(xlsx(b)); if (deep) throw new Fail('kind'); const l = [...z.keys()].filter(n => /\.(xlsx?|pdf|csv|html?)$/i.test(n) && !/__MACOSX/.test(n)).slice(0, 10); if (!l.length) throw new Fail('kind'); const out = []; for (const n of l) out.push(...await open(n.split('/').pop(), z.get(n).get(), pw, Y, true)); return out; }
    if (b[0] === 0xff && b[1] === 0xd8 || u32(b, 0) === 0x474e5089 || /ftyp(hei|mif|avif)/.test(dec(b.subarray(4, 12), 'latin1'))) throw new Fail('photo');
    const t = plain(b); if (/<table\b|<(?:\w+:)?Workbook\b/i.test(t.slice(0, 2e5))) { const x = tables(t); return done([...x.sheets, { name: '', rows: [[x.text.slice(0, 20000)]] }]); } if (/[\u0000-\u0008]/.test(t.slice(0, 2000)) || !/[,\t]/.test(t.slice(0, 5000))) throw new Fail('kind'); return done([{ name: '', rows: csv(t) }]);
  }
  return { open, setPdf, Fail, toRows, yearOf, _: { inflate, sha1, sha256, sha512, HASH, aes, cbc } };
});
