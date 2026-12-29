/* 세금·연금 미리 준비 앱 — 「집·상속」 탭과 넣어 본 일 화면 (26.12.24, 판 0.8)
 * 계산은 house-plan.js, 넣어 본 일은 이 폰(localStorage)에만 둔다. index.html 안의 함수(run·man·showWhy 등)를 함께 쓴다.
 */
'use strict';
const noHome = () => profile.estate && profile.estate.houses.length ? '세 준 집만 있고, 지금 사는 내 집은 없어요.' : '지금 계획에는 집이 없어요.';
const HP = TaxPensionHouse;
let tries = [], tryItems = [], picked0 = null, resNoTry = null, hv = null, draft = null, houseTool = null, toolShown = null;
const tryKey = () => isSample ? 'tp_try_sample' : isOwn ? 'tp_try_own' : 'tp_try';
const TRY = { down: ['📦', '집 줄이기'], sell: ['📦', '집 팔고 전세'], gift: ['🎁', '자녀에게 주기'] };
const TRY_NAME = { down: '집 줄이기', sell: '집 팔고 전세 살기', gift: '자녀에게 돈 주기' };   // 맨 위 줄에 적는 이름
const ageWord = (r) => r.summary.depletionAge === null ? `${profile.assume.horizonAge}세까지` : `${r.summary.depletionAge}세까지`;
const ageNum = (r) => r.summary.depletionAge === null ? profile.assume.horizonAge : r.summary.depletionAge;
const signed = (v) => (v > 0 ? '+' : v < 0 ? '−' : '') + eokMan(Math.abs(v));

function loadTries() {   // 저장된 값은 꼴이 맞는 것만 받음
  try { const v = JSON.parse(localStorage.getItem(tryKey()) || '[]'); tries = Array.isArray(v) ? v.filter(t => t && TRY[t.id] && t.a && Number.isFinite(t.a.year)) : []; } catch (e) { tries = []; }
}
function saveTries() { try { if (tries.length) localStorage.setItem(tryKey(), JSON.stringify(tries)); else localStorage.removeItem(tryKey()); } catch (e) {} }
const withTries = (p, list = tries) => HP.apply(p, list, nowYear());
function setTry(t) { tries = tries.filter(x => x.id !== t.id); if (t.on && t.id !== 'gift') tries.forEach(x => { if (x.id !== 'gift') x.on = false; }); tries.push(t); saveTries(); recompute(); renderAll(); }
const flip = (id, on) => { const t = tries.find(x => x.id === id); if (t) setTry({ ...t, on }); };
function dropTry(id) { tries = tries.filter(x => x.id !== id); saveTries(); recompute(); renderAll(); }

// ---------- 요약 탭: 넣어 본 일 ----------
const lifeRow = (name, r, c, big) => `<div style="display:flex;justify-content:space-between;align-items:baseline;gap:8px">${big ? '' : `<span class="small">${name}</span><b class="num" style="font-size:13px">${ageWord(r)}</b>`}</div><div class="hs-life"><i style="width:${Math.max(2, Math.min(100, (ageNum(r) - 60) / (profile.assume.horizonAge - 60) * 100))}%;background:${c}"></i></div>`;
function tryCard() {
  if (!tries.length) return '';
  const on = tryItems.filter(i => i.ok), d = ageNum(res) - ageNum(resNoTry);
  const say = (t) => { const i = tryItems.find(x => x.id === t.id); return !t.on ? ['빼 둔 상태예요', ''] : !i ? ['', ''] : !i.ok ? [i.reason, 'var(--red)'] : ['지금 셈에 들어 있어요', 'var(--okInk)']; };
  return `<div class="card hs-top"><div style="display:flex;justify-content:space-between;gap:8px;align-items:center"><span class="small">${on.length ? '넣어 본 일까지 더하면' : '원래 계획이에요'}</span><span class="hs-tag">넣어 본 일 ${on.length}개</span></div>
    ${on.length ? lifeRow('넣어 본 계획', res, 'var(--blue)') : ''}${lifeRow('원래 계획', resNoTry, '#9AA3AF')}<div class="pk-ax"><span>60세</span><span>${profile.assume.horizonAge}세</span></div>
    ${on.length ? `<span class="small">${d ? `원래보다 ${Math.abs(d)}년 ${d > 0 ? '더 써요' : '빨리 떨어져요'}.` : '돈을 쓸 수 있는 나이는 원래와 같아요.'} 바로 쓸 돈이 떨어지는 해: ${yrT(resNoTry.summary.cashShortYear)} → ${yrT(res.summary.cashShortYear)}</span>` : ''}</div>
  <div class="card"><div style="display:flex;justify-content:space-between;align-items:center"><h2>넣어 본 일</h2><span class="small">스위치로 넣고 빼요</span></div>
    ${tries.map(t => { const s = say(t); return `<div class="hs-item"><span aria-hidden="true">${TRY[t.id][0]}</span><button class="hs-open" data-tryopen="${t.id}"><b>${t.a.year}년 ${TRY[t.id][1]}</b><small${s[1] ? ` style="color:${s[1]};font-weight:700"` : ''}>${esc(s[0])}</small></button><button class="hs-sw" role="switch" aria-checked="${t.on}" aria-label="${t.a.year}년 ${TRY[t.id][1]} 넣고 빼기" data-tryflip="${t.id}"><i></i></button></div>`; }).join('')}
    <button class="chip" id="tryAll">모두 지우고 원래대로</button><span class="small">이 폰에서만 바뀌고 ${isSample ? '가짜 숫자' : '내 시트'}는 그대로예요.</span></div>`;
}
function bindTryCard() {
  document.querySelectorAll('[data-tryflip]').forEach(b => b.onclick = () => { const id = b.dataset.tryflip, y = window.scrollY; flip(id, b.getAttribute('aria-checked') !== 'true'); window.scrollTo(0, y); const n = document.querySelector(`[data-tryflip="${id}"]`); if (n) n.focus({ preventScroll: true }); });
  document.querySelectorAll('[data-tryopen]').forEach(b => b.onclick = () => openHouse(b.dataset.tryopen));
  const all = document.getElementById('tryAll'); if (all) all.onclick = () => { tries = []; saveTries(); recompute(); renderAll(); };
}

// ---------- 집·상속 탭 ----------
const TOOL_VIEW = {
  buy: ['집 사기', 'buy'], rent: ['세주기', 'rent'], recv: ['부모님께 받기', 'inh'], leave: ['물려주기', 'inh'],
};
function openHouse(v) { hv = v; draft = null; if (currentTab !== '4') switchTab('4'); else { renderHouse(); window.scrollTo(0, 0); } }
function renderHouse() {
  const box = document.getElementById('houseMain'), h = HP.homeOf(picked0.profile);
  setTitle();
  document.getElementById('toolBox').classList.toggle('hidden', hv === 'price' || hv === 'down' || hv === 'sell' || hv === 'gift');
  if (!hv) { box.innerHTML = houseHome(h); bindHome(box); return; }
  if (hv === 'price') { PriceUI.view(box); return; }
  if (TOOL_VIEW[hv]) { box.innerHTML = toolView(h); bindBack(box); PriceUI.bind(box, hv); box.querySelectorAll('[data-hs]').forEach(b => b.onclick = () => openHouse(b.dataset.hs)); const pk = box.querySelector('#hsPick'); if (pk) pk.onclick = () => h ? openPick('one', 'home') : addHome(); const w = box.querySelector('#hsWhy'); if (w) w.onclick = () => { const r = firstHouseYear(); showWhy(r.why.taxHouse, `${r.year}년 · ${r.age}세`); };
    if (houseTool && hv !== 'buy' && toolShown !== hv) { toolShown = hv; houseTool.show(TOOL_VIEW[hv][1]); } return; }
  tryView(box, h);
}
const firstHouseYear = () => res.rows.find(r => r.taxHouse > 0 && !r.part) || null;
const backBar = (t) => `<div class="hs-back"><button class="pk-x" id="hsBack" aria-label="뒤로">‹</button><h2>${esc(t)}</h2></div>${asmPill()}`;
function bindBack(box) { box.querySelector('#hsBack').onclick = () => openHouse(null); }
function houseHome(h) {
  const it = tryItems.filter(i => i.ok), mv = it.find(i => i.id !== 'gift'), marks = [];
  if (h) marks.push([h.plan ? `${h.year}년` : '지금', h.plan ? '집 사기' : '내 집', 1]);
  if (mv) marks.push([`${mv.year}년`, TRY[mv.id][1], 2]);
  if (profile.housing) marks.push([`${profile.housing.from}년`, '주택연금', 1]);
  marks.sort((a, b) => (parseInt(a[0]) || 0) - (parseInt(b[0]) || 0)); marks.push(['나중에', '물려주기', 0]);
  const tile = (k, e, a, b, on) => `<button class="ez-tile${on ? ' on' : ''}" data-hs="${k}"><span aria-hidden="true">${e}</span><b>${a}</b><small>${b}</small></button>`, on = (id) => tries.some(t => t.id === id && t.on);
  return `<div class="ez-col">${houseTop()}${PriceUI.card(h)}
    <h3 class="ez-h">무슨 일이 생기나요? 하나만 눌러 보세요</h3><div class="ez-tiles">${tile('buy', '🏠', '집 사기', '해마다 세금')}${h && !h.plan ? '<button class="ez-tile" id="hsHp"><span aria-hidden="true">🏡</span><b>집에 살면서 받기</b><small>주택연금</small></button>' : ''}${tile('sell', '📦', '팔고 전세로', '목돈이 생겨요', on('sell'))}${tile('rent', '🔑', '세주기', '월세 세금')}${tile('gift', '🎁', '자녀에게 주기', '미리 줄 때', on('gift'))}${tile('recv', '👵', '부모님께 받기', '받을 때 세금')}${tile('leave', '🌳', '물려주기', '떠난 뒤 세금')}</div>
    ${foot(profile.assume.inflation ? '집값은 물가만큼 오른다고 봤어요.' : '집값은 그대로라고 봤어요.')}
    <div class="card"><div style="display:flex;justify-content:space-between;align-items:center"><h3>우리 집 앞으로</h3>${it.length ? `<span class="hs-tag">넣어 본 일 ${it.length}개</span>` : h ? '<span class="hs-tag ok">내 계획에 있어요</span>' : ''}</div>
    <div class="hs-line">${marks.map(m => `<span class="k${m[2]}"><i aria-hidden="true"></i><b>${m[0]}</b><small>${m[1]}</small></span>`).join('')}</div>${h ? '' : `<span class="small">${noHome()}</span><button class="chip" id="hsAdd">${isOwn ? '집 넣기' : '집 고르기'}</button>`}</div></div>`;
}
function bindHome(box) { box.querySelectorAll('[data-hs]').forEach(b => b.onclick = () => openHouse(b.dataset.hs)); toolShown = null; PriceUI.bind(box, null); bindHouseTop(); on('hsAdd', addHome); on('hsHp', () => HomeUI.can(PV.by_.home) || (PV.by_.home.hpOpt || []).length ? openPart('home') : openPick('one', 'home')); }
function toolView(h) {
  const k = hv, r = firstHouseYear(); let body = '';
  if (k === 'buy') body = !h ? `<div class="card"><span class="small">${noHome()} 집을 넣으면 해마다 내는 세금이 여기에 나와요.</span><button class="chip" id="hsPick">${isOwn ? '집 넣기' : '집 고르기'}</button></div>` : `<div class="card"><h2>집을 가지면 해마다</h2>${r ? `<div class="big num">재산세 ${man(r.taxHouse)}</div><span class="small">${r.year}년 기준이에요. 해마다 계산과 세금 합계에 들어 있어요.</span><button class="chip" id="hsWhy">어떻게 셈했나요 ⓘ</button>` : ''}
      <span class="note">세금을 매길 때 쓰는 집값 ${eokMan(r ? r.propFull : 0)}으로 셈했어요. 따로 내는 건강보험료도 같은 값을 써요.</span></div>
    <div class="card"><h2>집 살 때 드는 돈</h2><span class="small">${h.plan ? `${h.year}년에 집값 ${eokMan(h.price)}과 부대비용 ${Math.round(h.extraRate * 1000) / 10}%가 나가는 것으로 이미 들어 있어요. 취득세는 이 부대비용 안에 있어서 따로 더하지 않아요.` : '이미 가진 집이라 살 때 드는 돈은 없어요.'}</span><button class="chip" id="hsPick">집값·명의·재산세 기준 바꾸기</button></div>`;
  else body = `<div class="card"><h2>${{ rent: '월세나 전세를 놓으면', recv: '부모님 재산을 받으면', leave: '집과 돈을 물려주면' }[k]}</h2><span class="small">${{
    rent: `월세에 붙는 세금을 아래에서 셈해 봐요. 집이 한 채이고 나라가 매긴 집값(공시가격)이 ${NUM.T.free}원 이하면 월세에는 세금이 없어요.`,
    recv: '부모님이 떠나신 뒤 받을 때 내는 세금을 아래에서 셈해 봐요. 살아 계실 때 받는 세금은 아래에서 「가족에게 주거나 받아요」를 눌러요.',
    leave: '남은 재산에 붙는 세금(상속세)을 아래에서 셈해 봐요. 남은 연금통장도 상속재산이에요.' }[k]}</span><span class="note">아래 셈은 넣은 값과 지금 법으로 해요. 앞으로도 법과 재산 값이 그대로라는 가정이에요. 여기서 셈한 값은 아직 노후 계획에 들어가지 않아요. 받는 금액과 때를 정하는 화면이 다음 판에 들어가요.</span>${k === 'recv' ? PriceUI.btn('inh') : ''}</div>`;
  return `<div style="display:flex;flex-direction:column;gap:14px">${backBar(TOOL_VIEW[k][0])}${body}</div>`;
}

// 넣기 전·후 나란히
function sideCard(name, r, on, max) {
  const by = Number(profile.birth.slice(0, 4)), ys = [65, 70, 75, 80, 85, 90].map(a => r.rows.find(x => x.year === by + a)).filter(Boolean);
  return `<div class="hs-side${on ? ' on' : ''}"><b>${name}</b><span class="num hs-age">${ageWord(r)}</span><small>${r.summary.depletionAge === null ? '돈이 남아요' : '쓸 수 있어요'}</small>
    <div class="hs-bars" role="img" aria-label="${name}: ${ys.map(x => `${x.age}세 ${x.endTotal > 0 ? eok(x.endTotal) : '없음'}`).join(', ')}">${ys.map(x => `<i class="${x.endTotal > 0 ? '' : 'no'}" style="height:${x.endTotal > 0 ? Math.max(4, x.endTotal / max * 60).toFixed(0) : 3}px"></i>`).join('')}</div><div class="pk-ax"><span>${ys[0] ? ys[0].age : 65}세</span><span>${ys.length ? ys[ys.length - 1].age : 90}세</span></div>
    <small>바로 쓸 돈이 떨어지는 해 <b class="num">${yrT(r.summary.cashShortYear)}</b></small></div>`;
}
function tryView(box, h) {
  const isGift = hv === 'gift', p0 = picked0.profile, saved = tries.find(t => t.id === hv), y0 = nowYear();
  if (!isGift && !h) { box.innerHTML = `<div style="display:flex;flex-direction:column;gap:14px">${backBar('집 팔기·줄이기')}<div class="card"><span class="small">지금 계획에는 집이 없어서 줄이거나 팔 집이 없어요.</span><button class="chip" id="hsAdd">${isOwn ? '집 넣기' : '집 고르기'}</button></div></div>`; bindBack(box); document.getElementById('hsAdd').onclick = addHome; return; }
  const others = tries.filter(t => t.id !== hv && (isGift || t.id === 'gift')), before = P.run(E, withTries(p0, others).profile);
  // 집을 옮기면 주택연금을 빼므로, 주택연금이 없을 때 현금이 모자라기 바로 앞 해를 처음 값으로 권함
  const bare = isGift ? null : P.run(E, { ...withTries(p0, others).profile, housing: null }, { quiet: true }).summary.cashShortYear;
  if (!draft) draft = { ...HP.defaults(hv, p0, y0, bare), ...(saved ? saved.a : {}) };
  const a = draft, on = !!(saved && saved.on), lines = isGift ? HP.bigLines(p0) : [];
  const lo = isGift ? y0 : HP.minYear(p0, y0), hi = Number(p0.birth.slice(0, 4)) + 90; a.year = Math.max(lo, Math.min(hi, a.year));
  const x = withTries(p0, [...others, { id: hv, on: true, a }]), it = x.items.find(i => i.id === hv), after = it.ok ? P.run(E, x.profile) : null;
  const seg = (key, items) => `<div class="pk-seg" role="group">${items.map(([v, l]) => `<button aria-pressed="${a[key] === v}" data-tk="${key}" data-tv='${JSON.stringify(v)}'>${l}</button>`).join('')}</div>`;
  const sug = isGift || !bare ? [] : [...new Set([bare - 5, bare - 1, bare + 3, a.year].filter(y => y && y >= lo && y <= hi))].sort((m, n) => m - n).slice(0, 4);
  const when = `<div class="pk-step"><span>언제</span><div><button aria-label="한 해 앞으로" data-ty="-1" ${a.year <= lo ? 'disabled' : ''}>−</button><b class="num">${a.year}년 · ${a.year - Number(p0.birth.slice(0, 4))}세</b><button aria-label="한 해 뒤로" data-ty="1" ${a.year >= hi ? 'disabled' : ''}>＋</button></div></div>` + (!isGift && sug.length > 1 ? `<div class="chips">${sug.map(y => `<button class="chip" aria-pressed="${y === a.year}" data-tset="${y}">${y}년</button>`).join('')}</div>` : '');
  const ctl = isGift ? `${when}${slider('gAmt', '얼마를', a.amount, 10000000, 500000000, 10000000, eokMan, Num.BAL)}
      <h3>시트 큰돈에 이미 있는 돈인가요?</h3><div class="hs-pick">${lines.map(l => `<button class="pk-opt" aria-pressed="${a.from === l.year}" data-tk="from" data-tv="${l.year}"><span><b>${l.year}년 ${eokMan(l.amount)}</b><small>이 돈 대신 넣어요. 두 번 안 세요</small></span><i aria-hidden="true"></i></button>`).join('')}<button class="pk-opt" aria-pressed="${a.from === 'new'}" data-tk="from" data-tv='"new"'><span><b>${lines.length ? '없어요, 새로 줄 돈이에요' : '새로 줄 돈이에요'}</b><small>나갈 돈에 더해요</small></span><i aria-hidden="true"></i></button></div>
      <h3>결혼이나 출산 앞뒤 2년인가요?</h3>${seg('marry', [[true, `네, ${NUM.T.marry} 더 빼 줘요`], [false, '아니요']])}
      ${slider('gPrior', '그 앞 10년에 이미 준 돈', a.prior, 0, 300000000, 5000000, (v) => v ? eokMan(v) : '없음', Num.BAL)}
      <h3>증여세는 누가 내나요?</h3>${seg('payer', [['child', '자녀가'], ['me', '내가 대신']])}`
    : `${seg0()}${when}${hv === 'sell' ? '<h3>전세금은 집값의</h3>' + seg('dep', [[40, '40%'], [50, '50%'], [60, '60%'], [70, '70%']]) : '<h3>새 집은 지금 집값의</h3>' + seg('size', [[50, '50%'], [60, '60%'], [70, '70%'], [80, '80%']])}
      <h3>그때까지 집값은</h3>${seg('grow', [['cpi', '물가만큼 올라요'], ['flat', '그대로예요']])}${hv === 'down' && p0.housing ? '<h3>작은 집으로 주택연금은</h3>' + seg('hp', [[false, '안 받아요'], [true, '받아요']]) : ''}${hv === 'down' && it.ok && it.pen && it.pen.can ? `<h3>남은 돈 ${eokMan(it.pen.amount)}은 연금저축에</h3>` + seg('pen', [[false, '안 넣어요'], [true, '넣어요']]) + '<p class="small" style="margin:0">그 돈의 이자에는 해마다 세금이 안 붙고, 원금은 꺼낼 때 세금이 없어요. 집을 판 날부터 6개월 안에 넣어야 해요. 부부가 한 채만 있을 때예요. 5년 안에 다시 더 비싼 집으로 옮기면 취소될 수 있어요.</p>' : hv === 'down' && it.ok && it.pen && it.pen.why === 'age' && it.pen.amount ? `<p class="small" style="margin:0">부부 가운데 한 사람이 ${NUM.n('PEN_DOWN_AGE')}세가 된 뒤에 옮기면, 남은 돈을 ${eokMan(NUM.n('PEN_DOWN_MAX'))}까지 연금저축에 넣어 이자 세금을 줄일 수 있어요.</p>` : ''}`;
  function seg0() { return `<div class="pk-seg" role="group" aria-label="어떻게 할까요"><button aria-pressed="${hv === 'down'}" data-kind="down">줄여서 이사</button><button aria-pressed="${hv === 'sell'}" data-kind="sell">팔고 전세로</button></div>`; }
  // 연금저축에 넣을 때와 안 넣을 때: 평생 세금과 건강보험료 차이
  const penGain = () => { const b = P.run(E, withTries(p0, [...others, { id: hv, on: true, a: { ...a, pen: false } }]).profile, { quiet: true }).summary, s = after.summary, d = b.tax + b.health - s.tax - s.health; return d > 5e4 ? `평생 세금과 건강보험료가 ${man(d)} 줄어요` : d < -5e4 ? `평생 세금과 건강보험료가 ${man(-d)} 늘어요` : '세금은 거의 같아요'; };
  let out = '';
  if (it.ok) {
    const chg = (e, t, s, v, c) => `<div class="hs-chg"><span aria-hidden="true">${e}</span><div><b>${t}</b><small>${s}</small></div><b class="num" style="color:${c || 'var(--sub)'}">${v}</b></div>`, good = 'var(--okInk)', bad = 'var(--red)';
    const cy = Math.min(it.year + 2, after.rows[after.rows.length - 1].year), ra = after.rows.find(r => r.year === cy), rb = before.rows.find(r => r.year === cy), dt = (ra.taxHouse + ra.health) - (rb.taxHouse + rb.health);
    const list = isGift ? [chg('🎁', '나가는 돈', it.old ? `${it.old.year}년 큰돈 ${eokMan(it.old.amount)} 대신이에요` : '큰돈에 새로 더했어요', '−' + eokMan(it.amount + it.extra), bad),
        chg('🧾', '증여세', it.tax ? (it.payer === 'me' ? '내가 대신 내서 내 돈에서 나가요' : '자녀가 내서 내 돈은 안 줄어요') : '공제 안쪽이라 없어요', it.tax ? man(it.tax) : '0원')]
      : [chg('📦', it.cash >= 0 ? '한 번 들어오는 돈' : '한 번 더 드는 돈', `세금·비용·${it.id === 'sell' ? '전세금' : '새 집값'}을 뺀 돈. ${it.year}년 돈이에요(요즘 돈으로 ${signed(it.cash / Math.pow(1 + (profile.assume.inflation || 0), Math.max(0, it.year - nowYear())))})`, signed(it.cash), it.cash >= 0 ? good : bad),
        chg('🧾', '집 파는 세금', it.taxWhy, it.tax ? man(it.tax) : '0원', it.tax ? bad : ''),
        chg('🏠', '해마다 재산세·건강보험료', rb.dependent && ra.dependent === false ? `이자가 늘어 ${cy}년엔 배우자 건강보험에서 빠져요` : `${cy}년에 견준 값이에요`, dt ? (dt > 0 ? '+' : '−') + man(Math.abs(dt)) : '같아요', dt < 0 ? good : dt > 0 ? bad : ''),
        ...(it.hp ? [chg('🏦', '주택연금', it.hp.off ? '집 한 채를 두 번 안 써요' : `${it.hp.from}년부터 작은 집만큼`, it.hp.off ? '저절로 뺌' : '월 ' + man(it.hp.monthly))] : []), ...(it.pen && it.pen.on ? [chg('🏦', '연금저축에 넣은 돈', penGain(), '−' + eokMan(it.pen.amount))] : [])];
    const mx = Math.max(1, ...[before, after].flatMap(r => r.rows.filter(z => z.age >= 65 && z.age <= 90).map(z => z.endTotal)));
    out = on ? `<div class="note ok" role="status"><b>노후 계획에 넣어 봤어요.</b> ${isSample ? '가짜 숫자' : '내 시트'}는 안 바뀌어요.</div>
      <div class="card"><h2>넣기 전과 넣은 뒤</h2><div class="hs-two">${sideCard('넣기 전', before, false, mx)}${sideCard('넣은 뒤', after, true, mx)}</div><span class="small">막대는 연금통장까지 합쳐 그 나이에 남는 돈이에요.${others.some(t => t.on) ? ' 다른 넣어 본 일은 양쪽에 다 들어 있어요.' : ''}</span></div>
      <div class="card"><h2>무엇이 달라졌나요</h2><div>${list.join('')}</div><button class="chip" id="tryWhy">어떻게 셈했나요 ⓘ</button></div>
      <div style="display:flex;gap:8px"><button class="btn hs-out" id="tryOut">빼기</button><button class="primary" id="tryKeep" style="justify-content:center">이대로 두기</button></div>`
      : `<div class="card"><div>${list.slice(0, 2).join('')}</div><button class="chip" id="tryWhy">어떻게 셈했나요 ⓘ</button></div>`;
  }
  const keep = window.scrollY;
  box.innerHTML = `<div style="display:flex;flex-direction:column;gap:14px">${backBar(isGift ? '자녀에게 주기' : '집 팔기·줄이기')}${isGift ? PriceUI.btn('gift') : ''}<div class="pk-in hs-ctl">${ctl}</div>${it.ok ? '' : `<p class="note warn" style="margin:0">${esc(it.reason)}</p>`}${on && it.ok ? '' : `<button class="primary try" id="tryGo" ${it.ok ? '' : 'disabled style="opacity:.45"'}><span>내 계획에 넣어 셈해 보기</span><span aria-hidden="true">›</span></button>`}${out}</div>`;
  bindBack(box); PriceUI.bind(box, hv);
  const change = (k, v) => { draft = { ...draft, [k]: v }; if (on) setTry({ id: hv, on: true, a: draft }); else renderHouse(); window.scrollTo(0, window.scrollY || keep); };
  box.querySelectorAll('[data-tk]').forEach(b => b.onclick = () => { const k = b.dataset.tk, v = JSON.parse(b.dataset.tv), l = k === 'from' && lines.find(x => x.year === v); if (l && a.from !== v) draft = { ...draft, amount: l.amount, year: Math.max(lo, l.year) }; change(k, v); });   // 큰돈 줄을 고르면 그 금액·해에서 시작
  box.querySelectorAll('[data-ty]').forEach(b => b.onclick = () => change('year', a.year + Number(b.dataset.ty)));
  box.querySelectorAll('[data-tset]').forEach(b => b.onclick = () => change('year', Number(b.dataset.tset)));
  box.querySelectorAll('[data-kind]').forEach(b => b.onclick = () => { if (b.dataset.kind === hv) return; const y = a.year, g = a.grow; if (on) flip(hv, false); hv = b.dataset.kind; draft = { ...HP.defaults(hv, p0, y0, null), ...((tries.find(t => t.id === hv) || {}).a || {}), year: y, grow: g }; if (on) setTry({ id: hv, on: true, a: draft }); else renderHouse(); });
  if (isGift) { bindSlider('gAmt', eokMan, (v) => change('amount', v), () => {}); bindSlider('gPrior', (v) => v ? eokMan(v) : '없음', (v) => change('prior', v), () => {}); }
  const el = (id, f) => { const e = document.getElementById(id); if (e) e.onclick = f; };
  el('tryGo', () => { setTry({ id: hv, on: true, a: draft }); const c = box.querySelector('[role=status]'); if (c) c.scrollIntoView({ block: 'start' }); });
  el('tryOut', () => { dropTry(hv); openHouse(null); }); el('tryKeep', () => { hv = null; draft = null; switchTab('0'); });
  el('tryWhy', () => showWhy(it.why, `${it.year}년`));
}
