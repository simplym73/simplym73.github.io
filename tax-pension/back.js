/* 세금·연금 미리 준비 앱 — 휴대폰 뒤로 가기 (26.12.24, 판 1.1)
 * 뒤로 가기를 누르면 앱이 닫히지 않고 한 겹씩 닫힌다: 작은 창 → 질문·내 숫자 → 탭 안의 화면 → 첫 화면.
 * 지금 몇 겹이 열려 있는지(depth)만 세고, 브라우저 기록의 칸 수를 거기에 맞춘다. 첫 화면에서 한 번 더 누르면 앱에서 나간다.
 */
'use strict';
const Back = (() => {
  let idx = 0, busy = false, timer = 0;
  const seen = (id) => { const e = document.getElementById(id); return !!e && !e.classList.contains('hidden'); };
  const dlg = () => { const d = document.getElementById('whyDlg'); return !!d && (d.open || d.hasAttribute('open')); };
  const pad = () => typeof Num === 'object' && Num.isOpen();   // 금액 숫자판
  const depth = () => (pad() ? 1 : 0) + (dlg() ? 1 : 0) + (seen('intro') && introAgain ? 1 : 0) + (seen('own') ? ownDepth() : 0) + (seen('pick') ? PickUI.depth() : 0)
    + ((currentTab === '2' && wv) || (currentTab === '4' && hv && hv !== 'price') ? 1 : 0) + (currentTab === '4' && hv === 'price' ? PriceUI.depth() : 0) + (currentTab !== '0' ? 1 : pv ? 1 : 0);
  function one() {
    if (pad()) return Num.close();
    if (dlg()) return closeSheet();
    if (seen('intro') && introAgain) return document.getElementById('introGo').click();
    if (seen('own')) return ownBack();
    if (seen('pick')) return PickUI.back();
    if (currentTab === '2' && wv) return openTake(null);
    if (currentTab === '4' && hv === 'price') return PriceUI.back();
    if (currentTab === '4' && hv) return openHouse(null);
    if (currentTab !== '0') return switchTab('0');
    if (pv) return document.getElementById('ptBack').click();
  }
  const free = () => { busy = false; clearTimeout(timer); };
  function sync() {
    if (busy) return; const d = depth();
    if (d > idx) { while (idx < d) { idx++; try { history.pushState({ tpb: idx }, ''); } catch (e) {} } }
    else if (d < idx) { const n = d - idx; idx = d; busy = true; timer = setTimeout(free, 600); history.go(n); }
  }
  function onPop(e) {
    if (busy) { free(); return sync(); }
    const to = (e.state && e.state.tpb) || 0; idx = to;
    for (let i = 0; i < 12 && depth() > to; i++) { const b = depth(); one(); if (depth() >= b) break; }
    sync();
  }
  function start() {
    idx = (history.state && history.state.tpb) || 0;
    try { history.scrollRestoration = 'manual'; } catch (e) {}   // 뒤로 갈 때 볼 자리는 앱이 정함(브라우저가 맨 위로 되돌리지 않게)
    window.addEventListener('popstate', onPop);
    for (const t of ['click', 'change']) document.addEventListener(t, () => setTimeout(sync, 0), true);   // 안쪽에서 누름을 멈추는 단추(낱말 뜻)도 놓치지 않게
    for (const d of ['whyDlg', 'numDlg']) document.getElementById(d).addEventListener('close', () => setTimeout(sync, 0));
    sync();
  }
  return { start, sync, depth };
})();
