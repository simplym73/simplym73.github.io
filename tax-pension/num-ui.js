/* 세금·연금 미리 준비 앱 — 금액을 바로 적는 숫자판과 태어난 해 읽기 (26.12.26, 판 1.9)
 * 금액 칸의 큰 숫자나 「직접 적기」를 누르면 열린다. 폰 자판은 화면 절반을 가려서 앱 안의 숫자판을 쓴다. 위쪽 끝은 두지 않는다(셈이 되는 끝까지).
 */
'use strict';
const Num = (() => {
  const MON = 1e11, BAL = 1e14, MAN = 1e4;   // 다달이 받거나 쓰는 돈, 모은 돈이나 값: 셈이 어긋나지 않는 끝(사람이 넣을 금액보다 훨씬 큼)
  // 큰 금액에서는 한 번에 바뀌는 폭도 커짐: 금액의 50분의 1을 넘지 않는 1·2·5 꼴
  const nice = (x) => { if (!(x > 0)) return 0; const p = Math.pow(10, Math.floor(Math.log10(x) + 1e-9)), m = x / p; return (m >= 5 ? 5 : m >= 2 ? 2 : 1) * p; };
  const step = (base, v, up) => Math.max(base, Math.round(nice((Math.abs(v) - (up ? 0 : 1)) / 50)));
  const move = (base, v, up, lo = 0, hi = BAL) => { const st = step(base, v, up); return Math.max(lo, Math.min(hi, up ? (Math.floor(v / st) + 1) * st : (Math.ceil(v / st) - 1) * st)); };

  // ---------- 금액 숫자판 ----------
  let S = null; const dlg = () => document.getElementById('numDlg'), isOpen = () => { const d = dlg(); return !!S && !!d && (d.open || d.hasAttribute('open')); };
  function open(o) { S = { s: '', tip: '', lo: 0, hi: BAL, ...o }; const d = dlg(); draw(); if (d.showModal) { if (!d.open) d.showModal(); } else d.setAttribute('open', ''); }
  function close() { const d = dlg(); S = null; if (d.close) d.close(); else d.removeAttribute('open'); }
  const U = () => S.pct ? 1 : MAN, txt = (v) => S.pct ? v + '%' : v ? eokMan(v) : '0원';   // pct: 몇 %인지 적는 칸
  const val = () => S.s === '' ? S.v || 0 : Number(S.s) * U();
  function draw() {
    const v = val(), low = v < S.lo;
    dlg().innerHTML = `<div class="mn"><h2>${S.t || '얼마예요?'}</h2>${S.sub ? `<p class="small" style="margin:0 0 4px">${S.sub}</p>` : ''}<div class="mn-v${S.s === '' ? ' fresh' : ''}" aria-live="polite"><b class="num" id="nmV">${txt(v)}</b><small${S.tip || low ? ' class="hot"' : ''}>${S.tip || (low ? `${txt(S.lo)}부터 넣을 수 있어요` : S.pct ? (S.say ? S.say(v) : '지금의 몇 %인지 적어요') : S.s === '' ? '만원 단위예요. 9천만원은 9000, 1억원은 10000' : '만원 단위예요')}</small></div>
      <div class="mn-pad" role="group" aria-label="숫자판">${[1, 2, 3, 4, 5, 6, 7, 8, 9, '00', 0].map(n => `<button data-nk="${n}">${n}</button>`).join('')}<button data-nk="x" aria-label="한 글자 지우기">⌫</button></div>
      <div class="nm-f"><button class="chip" id="nmNo">취소</button><button class="primary ow-c" id="nmOk" ${low ? 'disabled' : ''}>넣기</button></div></div>`;
    dlg().querySelectorAll('[data-nk]').forEach(b => b.onclick = () => key(b.dataset.nk)); on('nmNo', close); on('nmOk', ok); dlg().onclick = (e) => { if (e.target === dlg()) close(); };
  }
  function key(c) {
    let s = c === 'x' ? (S.s === '' ? String(Math.floor(Math.max(0, S.v || 0) / U())) : S.s).slice(0, -1) || '0' : (S.s + c).replace(/^0+(?=\d)/, '');
    if (Number(s) * U() > S.hi) S.tip = S.pct ? `${S.hi}%까지 넣을 수 있어요` : '너무 커서 셈할 수 없어요'; else { S.s = s; S.tip = ''; } draw(); const b = dlg().querySelector(`[data-nk="${c}"]`); if (b) b.focus({ preventScroll: true });
  }
  function ok() { const v = val(), f = S.done; if (v < S.lo) return; close(); f(v); }
  // 컴퓨터 자판으로도 적을 수 있게
  document.addEventListener('keydown', (e) => { if (!isOpen() || e.ctrlKey || e.metaKey || e.altKey) return; const f = /^\d$/.test(e.key) ? () => key(e.key) : e.key === 'Backspace' ? () => key('x') : e.key === 'Enter' ? ok : null; if (f) { e.preventDefault(); e.stopImmediatePropagation(); f(); } });
  // 큰 숫자 칸: 눌러서 바로 적기. k는 어느 칸인지, 눌렀을 때 할 일은 부른 쪽이 이음
  const tap = (at, txt) => `<b class="num" role="button" tabindex="0" ${at} aria-label="${txt}, 눌러서 바로 적기">${txt}</b>`;
  const wire = (el, q, f) => el.querySelectorAll(q).forEach(b => { b.onclick = () => f(b); b.onkeydown = (e) => { if (b.tagName === 'B' && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); f(b); } }; });

  // ---------- 태어난 해: 네 자리나 뒤 두 자리 ----------
  // 돌려주는 값: {y} 다 적음, {wait} 덜 적음, {young} 너무 젊음, {bad} 받을 수 없는 해. lo~hi: 넣을 수 있는 해
  function year(s, lo, hi) {
    if (!/^\d{1,4}$/.test(s)) return { wait: true }; const n = Number(s), fit = (y) => y > hi ? { young: true, at: y } : y < lo ? { bad: true, at: y } : { y };
    if (s.length === 4) return fit(n); if (s.length !== 2 || s === '19' || s === '20') return { wait: true };
    const a = fit(1900 + n); return a.y ? a : fit(2000 + n).y ? { y: 2000 + n } : n <= 26 ? fit(2000 + n) : a;
  }
  // 다 적은 뒤에 또 누르면 새로 적음
  const typed = (s, c) => c === 'x' ? s.slice(0, -1) : (s.length === 4 || (s.length === 2 && s !== '19' && s !== '20') ? '' : s) + c;
  return { MON, BAL, step, move, open, close, isOpen, tap, wire, year, typed };
})();
