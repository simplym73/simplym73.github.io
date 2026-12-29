/* 세금·연금 미리 준비 앱 — 「모아 둔 돈」을 첫 화면에서 한 번 눌러 고치기 (26.12.26, 판 1.6)
 * 시트가 이어진 폰: 시트 세 줄(금융자산·ISA·연금저축 잔액)에 저장. 시트가 없는 폰: 그 폰(tp_own)에만 저장.
 * 숫자판은 앱 안에 있어서 폰 자판이 결론을 가리지 않는다. index.html·easy-ui.js·own-ui.js의 함수를 함께 쓴다.
 */
'use strict';
let sheetAll = false;   // 시트 쪽 프로그램이 v4라서 모든 숫자를 저장하고 되돌릴 수 있는지
let sheetCan = false, sheetUndo = null, viewOnly = false;   // sheetCan: 시트 쪽 프로그램이 저장을 받는지, sheetUndo: 되돌릴 수 있는 앞 금액, viewOnly: 저장 안 하고 보기만 하는 중
const MoneyUI = (() => {
  const MAN = 10000; let S = null;
  const canEdit = () => !isSample && (isOwn || !!toolRows);
  const FLD = () => isOwn ? { total: '모은 돈', ps: '그중 연금통장' } : { total: '모아 둔 돈', ...(S.was.isa !== null ? { isa: '그중 ISA' } : {}), ...(S.was.nh !== null ? { nh: '따로 세는 연금저축' } : {}) };

  // ---------- 첫 화면 한 줄 ----------
  const shown = () => { const a = AllUI.ans(); return a ? a.assets + a.ps : profile.assets; };
  function row() {
    if (!canEdit()) return '';
    return `<button class="mn-row" id="moneyBtn"><i aria-hidden="true">🐖</i><span><small>${isOwn ? `${whoName() ? whoName() + ' ' : ''}모은 돈${own.a.ps || own.a.mixed ? '(연금통장까지)' : ''}` : '지금 모아 둔 돈'}</small><b class="num">${shown() ? eokMan(shown()) : '없어요'}</b>${profile.asOf ? `<small>${dot(profile.asOf)} 기준</small>` : ''}</span><em>고치기</em></button>${viewOnly ? '<p class="note warn mn-only">지금만 이 금액으로 보고 있어요. 시트에는 저장 안 했어요.</p>' : ''}`;
  }

  // ---------- 고치는 창 ----------
  function open(field) {
    const f = isOwn ? { total: own.a.assets + own.a.ps, ps: own.a.ps } : (() => { const w = Money.read(toolRows); return { total: w.fin + (w.isa || 0), isa: w.isa || 0, nh: w.nh || 0, w }; })();
    S = { was: isOwn ? { ...f } : { ...f.w, total: f.total }, v: isOwn ? { ...f } : { total: f.total, isa: f.isa, nh: f.nh }, f: typeof field === 'string' ? field : 'total', fresh: true, more: typeof field === 'string', busy: false, err: '', age0: res.summary.depletionAge };
    draw();
  }
  const same = () => Object.keys(S.v).every(k => S.v[k] === (S.was[k] ?? 0));
  const lim = (k) => k === 'ps' || k === 'isa' ? S.v.total : isOwn ? Num.BAL : Money.MAX;
  const ownAns = () => { const a = own.a, ps = Math.min(S.v.ps, S.v.total); return { ...a, assets: S.v.total - ps, ps, mixed: ps || S.v.ps !== S.was.ps ? null : a.soft.includes('ps') ? true : a.mixed, soft: a.soft.filter(x => x !== 'assets' && x !== 'ps') }; };
  const rowsNew = () => Money.apply(toolRows, Money.toSet(S.v, S.was), localDay());
  // 고친 금액으로 처음부터 다시 셈한 나이(저장 전 미리 보기)
  function ageNew() {
    const p = isOwn ? AllUI.fromOwn(ownAns()) : AllUI.fromRows(rowsNew());
    return { p, age: P.run(E, withTries(TaxPensionScenario.apply(p, picksNew(), E, nowYear()).profile).profile, { quiet: true }).summary.depletionAge };
  }
  // 「내 상황 바꾸기」에서 연금저축 잔액을 연습으로 바꿔 둔 것은 진짜 잔액을 고치면 뺌
  const picksNew = () => { if (!('psBal' in picks) || !['ps', 'nh'].some(k => S.v[k] !== undefined && S.v[k] !== S.was[k])) return picks; const n = { ...picks }; delete n.psBal; return n; };
  const ageT = (a) => a === null ? `${profile.assume.horizonAge || 100}세까지 남아요` : `${a}세까지 써요`;
  function out() {
    let r; try { r = ageNew(); } catch (e) { return '<span>이 금액으로는 셈하지 못했어요</span>'; }
    const hz = profile.assume.horizonAge || 100, n = (x) => x === null ? hz + 1 : x, d = n(r.age) - n(S.age0);
    return `<span>${same() ? '지금 결론' : '이 금액이면'} <em class="ez-k">가정</em></span><b class="big num">${ageT(r.age)}</b><small>${same() ? '금액을 누르면 여기가 바로 바뀌어요' : d ? `고치기 전에는 ${S.age0 === null ? hz + '세까지 남았어요' : S.age0 + '세까지였어요'}` : '고치기 전과 같은 나이예요'}</small>`;
  }
  function hints() {
    const l = []; if (isOwn) return l; let p; try { p = SheetProfile.build(rowsNew(), { today: localDay() }).profile; } catch (e) { return l; }
    const put = Money.toPut(p), big = (p.big || []).filter(b => b.year === p.startYear);
    if (put >= 1e6 && S.v.nh === S.was.nh) l.push(`올해 연금저축에 넣을 ${man(put)}은 아직 안 넣은 것으로 셈해요. 이미 넣었으면 <button class="mn-in" data-mnf="nh">연금저축 금액도 고쳐요</button>`);
    l.push(...((p.money && p.money.notices) || []).map(esc)); if (big.length) l.push(`${p.startYear}년 ${esc(big.map(b => `${b.label || b.name || '큰돈'} ${man(b.amount)}`).join(', '))}은 아직 안 나간 것으로 셈해요. 이미 나갔으면 시트 큰돈 줄에서 그 해를 빼 주세요.`);
    return l;
  }
  const where = () => isOwn ? '🔒 이 폰에만 저장돼요. 앱을 만든 사람도 못 봐요.' : sheetCan ? '📄 내 구글 시트에 저장돼요. 시트의 기준일도 오늘로 바뀌어요.' : '📄 시트를 이어 주는 프로그램을 아직 안 바꿔서 저장은 못 해요. 지금만 이 금액으로 볼 수 있어요.';
  const okText = () => S.busy ? '시트에 저장하는 중' : !isOwn && !sheetCan ? '지금만 이 금액으로 보기' : same() ? profile.asOf === localDay() ? '닫기' : '오늘도 이 금액이에요' : '이 금액으로 저장하기';
  function draw() {
    const L = FLD(), k = S.f, v = S.v[k], o = Money.odd(S.v.total, S.was.total), H = hints(), subs = Object.keys(L).filter(x => x !== 'total'), desc = { total: isOwn ? '예금, 주식, 펀드, 연금통장을 모두 더해요.<br>집과 보증금은 빼요.' : '예금, 주식, 펀드, ISA를 모두 더해요.<br>연금저축, 집, 보증금은 빼요.', isa: '모아 둔 돈 안에 든 ISA 몫이에요. 전체 금액은 그대로예요.', nh: '모아 둔 돈과 따로 세어요. 증권사 앱에 보이는 잔액이에요.', ps: '모은 돈 가운데 연금저축이나 IRP에 든 돈이에요.' }[k];
    sheet(k === 'total' ? '모아 둔 돈이 지금 얼마예요?' : `${L[k].replace('그중 ', '').replace('따로 세는 ', '')}에는 얼마 있어요?`, `<div class="mn">
      <p class="small">${desc}</p>
      <div class="mn-v${S.fresh ? ' fresh' : ''}" id="mnV" aria-live="polite"><b class="num">${v ? eokMan(v) : '0원'}</b><small${S.tip || o && k === 'total' ? ' class="hot"' : ''}>${S.tip || (k === 'total' && o) || (S.fresh ? '숫자를 누르면 새로 적어요' : '만원까지만 적어요')}</small></div>
      <div class="ez-out" id="mnOut" aria-live="polite">${out()}</div>
      ${S.err ? `<p class="note bad">${S.err}</p>` : ''}
      <div class="mn-pad" role="group" aria-label="숫자판">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<button data-mnk="${n}">${n}</button>`).join('')}<button data-mnk="00">00</button><button data-mnk="0">0</button><button data-mnk="x" aria-label="한 글자 지우기">⌫</button></div>
      <button class="primary ow-c" id="mnOk" ${S.busy ? 'disabled' : ''}>${okText()}</button>
      <p class="small mn-w">${where()}</p>
      ${H.map(t => `<p class="note">${t}</p>`).join('')}
      <details class="ez-more" id="mnMore"${S.more ? ' open' : ''}><summary>${isOwn ? '연금통장만 따로 고치기' : 'ISA와 연금저축도 고치기'}</summary><div>${['total', ...subs].map(x => `<button class="ow-kv" data-mnf="${x}" aria-pressed="${x === k}"><span>${L[x]}</span><b class="num">${S.v[x] ? eokMan(S.v[x]) : '없어요'}</b></button>`).join('')}</div></details>
      ${isOwn ? ownPrev() ? `<button class="chip" id="mnUndo">바꾸기 전 ${eokMan(ownPrev().a.assets + ownPrev().a.ps)}으로 되돌리기</button>` : '' : sheetCan && sheetUndo ? `<button class="chip" id="mnUndo" ${S.busy ? 'disabled' : ''}>바꾸기 전 ${eokMan(sheetUndo.total)}으로 되돌리기</button>` : ''}
      ${more('안에 무엇이 들어 있나요', moneyCard(true))}</div>`, bind);
  }
  function bind(d) {
    d.querySelectorAll('[data-mnk]').forEach(b => b.onclick = () => key(b.dataset.mnk));
    d.querySelectorAll('[data-mnf]').forEach(b => b.onclick = () => { S.f = b.dataset.mnf; S.tip = ''; S.fresh = true; S.more = true; d.scrollTop = 0; draw(); });
    const m = document.getElementById('mnMore'); if (m) m.ontoggle = () => { if (S) S.more = m.open; };
    on('mnOk', save); on('mnUndo', undo);
  }
  function key(c) {
    if (S.busy) return; const m = Math.floor(S.v[S.f] / MAN); let n;
    if (c === 'x') n = Math.floor(m / 10); else n = Number((S.fresh ? '' : m || '') + c);
    n *= MAN; if (n > lim(S.f)) { S.tip = S.f === 'isa' || S.f === 'ps' ? `모아 둔 돈 ${eokMan(S.v.total)}보다 많을 수 없어요` : '너무 커요. 4억 2,000만원이면 42000이에요'; return again(c); }
    S.err = S.tip = ''; S.v[S.f] = n; S.fresh = false; again(c);
  }
  const again = (c) => { draw(); const b = document.querySelector(`[data-mnk="${c}"]`); if (b) b.focus({ preventScroll: true }); };   // 다시 그려도 누르던 자리에 남게
  // 컴퓨터 자판으로도 적을 수 있게
  document.addEventListener('keydown', (e) => { if (!S || !document.getElementById('mnV') || !document.getElementById('whyDlg').hasAttribute('open') || e.ctrlKey || e.metaKey || e.altKey) return; if (/^\d$/.test(e.key)) { key(e.key); e.preventDefault(); } else if (e.key === 'Backspace') { key('x'); e.preventDefault(); } });

  // ---------- 저장 ----------
  const PREV = 'tp_money_prev', ownPrev = () => { try { const o = JSON.parse(localStorage.getItem(PREV) || 'null'), a = o && OwnProfile.clean(o.a); return a && OwnProfile.dateOk(o.at) ? { a, at: o.at } : null; } catch (e) { return null; } };
  // 새 시트 줄로 처음부터 다시 셈해 모든 탭을 다시 그림
  function useRows(rows) { const b = SheetProfile.build(rows, { today: localDay() }); if (toolRows) AllUI.realChanged(toolRows, rows); toolRows = rows; profile = b.profile; assumed = b.assumed; why = b.why || []; selectedYear = undefined; taxY = null; calYear = null; planSel = null; base0 = baseProfile = profile; base0Why = baseWhy = why; recompute(); renderAll(); }
  const keepPicks = () => { const n = picksNew(); if (n !== picks) { picks = n; savePicks(); } };
  const done = (t) => { S = null; closeSheet(); if (currentTab !== '0') switchTab('0'); const c = document.querySelector('#tab-0 .ez-col'); if (c && t) { c.insertAdjacentHTML('afterbegin', `<div class="note ok" id="mnDone" role="status">${t}</div>`); window.scrollTo(0, 0); } };
  const EW = { changed: '그사이 시트의 금액이 바뀌었어요. 새 금액을 불러왔으니 다시 봐 주세요.', value: '금액이 이상해서 저장하지 않았어요. 다시 적어 주세요.', nothing: '되돌릴 금액이 없어요.', busy: '시트가 바빠서 저장하지 못했어요. 잠시 뒤 다시 눌러 주세요.' };
  async function send(body) {
    const src = JSON.parse(localStorage.getItem('tp_src') || 'null'); if (!src || !DATA_RE.test(src.d)) throw new Error('key');
    const r = await fetch(src.d, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ tok: src.t, ...body }) }); return r.json();
  }
  async function post(body, say) {
    S.busy = true; S.err = ''; draw(); let j;
    try { j = await send(body); } catch (e) { if (!S) return; S.busy = false; S.err = '시트에 닿지 못해서 저장됐는지 몰라요. 인터넷을 보고 다시 눌러 주세요.'; return draw(); }
    if (j && j.ok && j.rows) { viewOnly = false; sheetUndo = j.undo || null; if (S && body.act === 'money') keepPicks(); useRows(j.rows); return done(say()); }
    const t = j && EW[j.error] || ERR_TEXT[j && j.error] || '저장하지 못했어요. 잠시 뒤 다시 눌러 주세요.';
    if (j && j.rows) { sheetUndo = j.undo || null; useRows(j.rows); open(); } if (!S) return; S.busy = false; S.err = t; draw();
  }
  const mark = (a, b) => { const d = res.summary.depletionAge; return `<b>${a === b ? `${eokMan(b)}, 오늘 기준으로 맞췄어요.` : `${a ? eokMan(a) : '0원'}에서 ${b ? eokMan(b) : '0원'}으로 고쳤어요.`}</b> ${isOwn ? '이 폰에 저장했어요.' : '시트에도 저장했어요.'} 이제 ${d === null ? (profile.assume.horizonAge || 100) + '세까지 남아요' : d + '세까지 쓸 수 있어요'}.`; };
  function save() {
    if (S.busy) return; if (same() && profile.asOf === localDay()) { S = null; return closeSheet(); } const a = S.was.total, b = S.v.total;
    if (isOwn) { keepPicks(); const n = ownAns(); try { localStorage.setItem(PREV, JSON.stringify(own)); } catch (e) {} own = { a: OwnProfile.clean(n), at: localDay() }; const ok = saveOwn(); ownChanged(); done(ok ? mark(a, b) : '<b>이 폰에 저장하지 못했어요.</b> 앱을 닫으면 사라져요. 인터넷 창이 「비공개」인지 봐 주세요.'); return; }
    const set = Money.toSet(S.v, S.was);
    if (!sheetCan) { const r = Money.apply(toolRows, set, localDay()); viewOnly = true; keepPicks(); useRows(r); return done(''); }
    const w = Money.read(toolRows); return post({ act: 'money', set, was: { fin: w.fin, ...(w.isa !== null ? { isa: w.isa } : {}), ...(w.nh !== null ? { nh: w.nh } : {}) } }, () => mark(a, b));
  }
  function undo() {
    if (S.busy) return;
    if (isOwn) { const p = ownPrev(); if (!p) return; own = p; try { localStorage.removeItem(PREV); } catch (e) {} ownChanged(); return done(`<b>${eokMan(p.a.assets + p.a.ps)}으로 되돌렸어요.</b>`); }
    return post({ act: 'undo' }, () => `<b>${eokMan(profile.assets)}으로 되돌렸어요.</b> 시트도 전 금액과 전 기준일로 돌아갔어요.`);
  }
  const bindRow = () => on('moneyBtn', () => open());
  return { row, bindRow, open, canEdit, send, useRows };
})();
