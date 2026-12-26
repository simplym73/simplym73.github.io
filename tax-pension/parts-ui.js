/* 세금·연금 미리 준비 앱 — 첫 화면: 고객이 묻는 순서대로 결론 → 까닭 → 할 일 하나, 그 아래 부문 카드 아홉 개 (26.12.24, 판 1.2)
 * 무엇을 권할지는 parts.js가 정하고 여기서는 글과 모양만 만든다. index.html·easy-ui.js·own-ui.js의 함수를 함께 쓴다.
 */
'use strict';
let PV = null, pv = null, pvKey = '';        // PV: Parts.build 결과, pv: 눌러서 연 부문
const PART = { living: ['🍚', '생활비'], home: ['🏠', '집'], work: ['🛠️', '일'], sev: ['💼', '퇴직금'], acct: ['🏦', '연금통장'], health: ['🏥', '건강보험료'], np: ['🪙', '국민연금'], basic: ['👵', '기초연금'], gift: ['🎁', '물려주기'] };
const PT_ST = { long: '더 오래 써요', save: '돈을 아껴요', keep: '지금 그대로', more: '더 넣어 주세요', on: '해 보는 중' }, PT_LG = { long: '오래 써요', save: '아껴요', keep: '그대로', more: '더 넣기', on: '해 보는 중' };
const PT_CTA = { living: () => ({ living: 1 }), work: () => ({ work: 1, workYears: 1 }), sev: () => ({ sevWay: 1 }), acct: () => ({ contrib: 1 }), np: () => ({ npShift: 1 }), basic: () => ({ bpOut: 1 }) };
function computeParts() {
  const key = JSON.stringify([isOwn ? own : isSample, picks, tries, localDay()]); if (PV && key === pvKey) return; pvKey = key;
  const homeAsk = isOwn && picks.home === undefined && ownB.est.some(e => e.k === 'home');
  PV = Parts.build({ E, P, N: TaxPensionScenario, HP, base: baseProfile, picks, tries, res, today: new Date(), F, est: isOwn ? ownB.est.map(e => e.k) : [], homeAsk }); PV.homeAsk = homeAsk;
}
const upTo = (a) => a > PV.hz ? `${PV.hz}세까지 남아요` : `${a}세까지 써요`, ageB = (a) => a > PV.hz ? `${PV.hz}세까지` : `${a}세`;
const gainW = (c) => c.to > PV.hz && c.from <= PV.hz ? `${PV.hz}세까지` : `${c.gain > 0 ? '+' : c.gain < 0 ? '−' : ''}${Math.abs(c.gain)}년`;
const BM = () => Credit.most(E, profile, nowYear());
const backWon = (c) => { const M = BM(); return M.back(c.act) - M.back(c.act - c.add); };   // 올해 낼 세금 안에서만
const whoPre = (w) => (isOwn && whoName() ? `${whoName()} ` : w);

// 카드 한 장에 적는 말: [큰 말, 작은 말]
function tileText(c) {
  const on = c.st === 'on', act = c.act;
  switch (c.k) {
    case 'living': return on ? [gainW(c), `월 ${man(act)}으로`] : c.st === 'long' ? [gainW(c), `월 ${man(c.now - act)} 줄이면`] : [c.why === 'fine' ? '그대로 좋아요' : '그대로 둬요', c.why === 'fine' ? `월 ${man(c.now)} 써도 돼요` : c.why === 'low' ? '이미 아껴 쓰고 있어요' : '10% 줄여도 같아요'];
    case 'home': return on ? [gainW(c), c.move === 'sell' ? '팔고 전세로' : '작은 집으로'] : c.st === 'long' ? [gainW(c), `${c.at}세에 작은 집으로`] : c.why === 'ask' ? ['집값 넣기', '있으면 눌러서 넣어요'] : c.why === 'nohome' ? ['집이 없어요', '있으면 넣어 주세요'] : c.why === 'fine' ? ['그대로 좋아요', '안 옮겨도 돼요'] : ['그대로 둬요', '줄여도 나이는 같아요'];
    case 'work': return on ? [gainW(c), `${c.years}년, 월 ${man(act)}`] : c.st === 'long' ? [gainW(c), `${c.years}년만 월 ${man(act)}`] : c.why === 'fine' ? ['그대로 좋아요', '더 안 벌어도 돼요'] : c.why === 'old' ? ['쉬어도 돼요', '일하라고 안 권해요'] : ['그대로 둬요', '3년 벌어도 같아요'];
    case 'sev': return on ? ['나눠 받는 중', c.won > 0 ? `${man(c.won)} 덜 내요` : '연금통장으로 받기'] : c.st === 'save' ? [`${man(c.won)} 아껴요`, `${c.years}년에 나눠 받기`] : c.why === 'got' ? ['이미 받았어요', '60일 안이면 눌러 봐요'] : c.why === 'none' ? ['퇴직금이 없어요', '있으면 넣어 주세요'] : ['그대로 좋아요', c.why === 'irp' ? '나눠 받는 계획이에요' : '한 번에 받아도 돼요'];
    case 'acct': return on ? ['넣어 보는 중', `한 해 ${man(act)}`] : c.st === 'save' ? [`${man(backWon(c))} 아껴요`, `${c.days <= 60 ? '12/31까지' : '올해 안에'} ${man(c.add)}${c.act > c.add ? ' 더' : ''}`] : c.why === 'take' ? ['골라 보기', '언제부터 꺼낼까요'] : c.why === 'full' ? ['그대로 좋아요', '돌려받을 만큼 넣고 있어요'] : c.why === 'notax' ? ['그대로 둬요', '올해 낼 세금이 적어요'] : ['그대로 둬요', c.why === 'cash' ? '바로 쓸 돈이 먼저예요' : '새로 안 넣어도 돼요'];
    case 'health': return c.st === 'save' ? c.via === 'irp' ? ['같이 줄어요', '퇴직금 나눠 받으면'] : [`${man(c.won)} 아껴요`, '집을 부부 반반으로'] : c.why === 'zero' ? ['0원이에요', '배우자 보험에 올라요'] : [`월 ${man(c.month)}`, `${c.age}세부터 내요`];
    case 'np': return on ? [c.gain ? gainW(c) : '나이는 같아요', `${c.start}세부터 받기`] : c.st === 'long' ? [gainW(c), `${c.act}세부터 받으면`] : c.why === 'gov' ? ['그대로 둬요', `월 ${man(baseProfile.np.monthlyAtStart)}`]: c.why === 'now' ? ['받고 있어요', '바꿀 것이 없어요'] : c.why === 'none' ? ['금액 넣기', '얼마 받는지 넣어요'] : ['그대로 좋아요', `${c.start}세부터 받기`];
    case 'basic': return on || c.why === 'out' ? ['안 넣었어요', '공무원연금을 받는 집'] : c.why === 'yes' ? [`월 ${man(c.month)}`, c.nowGet ? `지금부터 받을 수 있어요` : `${c.age}세부터${c.both ? ' 부부 합쳐' : ' 받아요'}`] : c.why === 'later' ? [`${c.age}세부터`, `월 ${man(c.top)}까지${c.both ? ', 부부 합쳐' : ''}`] : ['못 받아요', '소득과 재산이 많아요'];
    default: return on ? [`${eokMan(act)} 주기`, c.gain ? `${gainW(c)}` : '나이는 같아요'] : ['골라 보기', c.why === 'left' ? '남는 돈을 물려줄 때' : '누구에게 줄지 골라요'];
  }
}
const ptTile = (c, first) => { const [a, b] = tileText(c); return `<button class="pt-tile ${c.st}${c.why === 'pay' || c.why === 'over' || c.why === 'out' ? ' pay' : ''}${first ? ' first' : ''}" data-part="${c.k}"><span class="pt-n"><i aria-hidden="true">${PART[c.k][0]}</i>${PART[c.k][1]}${first ? '<em class="pt-f">먼저</em>' : c.st === 'on' ? '<em class="pt-on">해 보는 중</em>' : c.est ? '<em class="ow-b est">어림</em>' : `<u aria-label="${PT_ST[c.st]}"></u>`}</span><b class="num">${a}</b><small>${b}</small></button>`; };
let ptAt = null;   // 카드를 누른 자리: [무엇을 눌렀나, 그것이 화면 위에서 떨어진 거리]. 뒤로 가면 그 자리로 돌아온다
function openPart(k, sel) {
  if (!pv) { const e = sel && currentTab === '0' ? document.querySelector(sel) : null; ptAt = e ? [sel, e.getBoundingClientRect().top] : null; }
  pv = k; if (currentTab !== '0') switchTab('0'); renderSummary(); window.scrollTo(0, 0);
}
function closePart() {
  pv = null; renderSummary(); const at = ptAt, e = at && document.querySelector(at[0]); ptAt = null;
  window.scrollTo(0, e ? Math.max(0, e.getBoundingClientRect().top + window.scrollY - at[1]) : 0);
}

// 한 달에 들어오는 돈과 쓰는 돈
function whyMoney() {
  const w = PV.why; if (!w) return ''; const m = Math.max(w.in, w.out, 1), mm = (v) => v.toLocaleString('ko-KR') + '만원', p = (v) => (v / m * 100).toFixed(1);
  const t = PV.none ? w.gap > 0 ? `한 달에 <em>${mm(w.gap)}</em> 모자라도, 모아 둔 돈으로 채워져요` : '들어오는 돈이 쓰는 돈보다 많아요' : w.gap > 0 ? `${w.work ? '버는 동안에도' : '월급이 끊기면'} 한 달에 <em>${mm(w.gap)}</em>이 모자라요` : w.big ? '한 번에 크게 나가는 돈이 있어서예요' : '모아 둔 돈이 쓰는 돈보다 먼저 떨어져요';
  const row = (n, v, c, gap) => `<div class="pt-bar"><span>${n}</span><div><i style="width:${p(v)}%;background:${c}"></i>${gap > 0 ? `<u style="width:${p(gap)}%"></u>` : ''}</div><b class="num">${mm(v)}</b></div>`;
  return `<div class="card pt-tight"><h3>${t}</h3>${row('들어오는 돈', w.in, '#0E8A6B', w.gap)}${row('쓰는 돈', w.out, '#7C8796', 0)}<p class="small"><em class="ez-k">가정</em> ${w.from === w.to ? `${w.from}세` : `${w.from}~${w.to}세`} 한 달 평균, 지금 물가로 바꾼 돈이에요</p></div>`;
}
// 할 일 하나
function mainCard(o) { return `<button class="pt-main" id="${o.id}"><i aria-hidden="true">${o.e}</i><span><em>${o.lab}</em><b>${o.t}</b>${o.s ? `<small>${o.s}</small>` : ''}</span>${o.g ? `<strong class="num ${o.st || ''}">${o.g}</strong>` : ''}<u aria-hidden="true"></u></button>`; }
function firstCard(c) {
  const [a, b] = tileText(c), T = { living: [`생활비 월 ${man(c.now - c.act)} 줄이기`, `지금 ${man(c.now)} → ${man(c.act)}`], home: ['작은 집으로 옮기기', `${c.at}세에 지금 집의 ${c.size}%짜리로`], work: [`${c.retired ? '앞으로' : '퇴직 뒤'} ${c.years}년, 월 ${man(c.act)} 벌기`, '세금과 보험료를 떼고 쥐는 돈이에요'], np: [`국민연금 ${c.act}세부터 받기`, `지금 계획은 ${c.start}세부터예요`], sev: [`퇴직금 ${c.years}년에 나눠 받기`, '세금과 건강보험료를 덜 내요'], acct: ['연금통장에 돈 넣기', b] }[c.k];
  return mainCard({ id: 'todoBtn', e: PART[c.k][0], lab: '효과가 가장 커요', t: T[0], s: T[1], g: c.st === 'long' ? a : man(c.k === 'acct' ? backWon(c) : c.won), st: c.st });
}
function renderSummary() {
  computeParts();
  const box = document.getElementById('tab-0'); if (pv && !PV.by_[pv]) pv = null;
  if (pv) { box.innerHTML = partView(PV.by_[pv]); bindPart(PV.by_[pv]); return; }
  const s = F.sum, hz = F.hz, age0 = nowYear() - F.by, a = s.age === null ? hz : s.age, pc = (x) => Math.max(2, Math.min(100, (x - age0) / (hz - age0) * 100)), T = yearTodo();
  const sheetAge = picked.changed.length ? origRes().summary.depletionAge : undefined, et = s.tight ? null : estTop(), shaky = isOwn && ownB.est.length > 0, C = PV.first;
  const mark = { good: ['좋음', 'ok'], mid: ['보통', 'mid'], warn: ['주의', 'no'] }[PV.mark];
  const goLast = () => s.age === null ? openPart('gift', '#todoBtn') : openPick('hub');
  const M = s.tight ? [mainCard({ id: 'todoBtn', e: '✏️', lab: '이것부터 봐요', t: '버는 돈과 쓰는 돈 다시 보기', s: '쓰는 돈이 버는 돈보다 많아요. 맞게 넣었는지 봐요.' }), () => isOwn ? openMine() : openPick('hub')]
    : et ? [mainCard({ id: 'todoBtn', e: et.icon, lab: '답이 가장 많이 바뀌어요', t: et.k === 'pay' && own.a.job === 'self' ? '버는 돈부터 고르기' : ESTDO[et.k][0], s: ESTDO[et.k][1] }), () => fixNum(et.k)]
    : C ? [firstCard(C), () => openPart(C.k, '#todoBtn')]
    : s.todo === 'irp60' ? [mainCard({ id: 'todoBtn', e: '💼', lab: '받고 60일 안에', t: '퇴직금을 연금통장으로 옮기기', s: '세금을 미루고, 이미 뗀 세금도 돌려받아요.' }), () => openPart('sev', '#todoBtn')]
    : [mainCard({ id: 'todoBtn', e: s.age === null ? '🎁' : '✏️', lab: '지금 계획도 좋아요', t: s.age === null ? '집과 돈을 물려줄 때 보기' : '내 상황 다시 보기', s: s.age === null ? '남는 돈이 있어서 물려줄 때 세금이 궁금해져요.' : '바꿀 수 있는 것을 하나씩 눌러 봐요.' }), goLast];
  const K = PV.combo, cnt = PV.count.filter(([, n]) => n);
  box.innerHTML = `<div class="ez-col pt-col">
    ${FutureUI.note()}${askB(`${whoPre('내 ')}돈, 괜찮을까요?`)}
    <div class="card pt-tight" data-noasm="1"><div class="pt-res"><em class="pt-mk ${mark[1]}">${mark[0]}</em><span>${s.age === null ? '모아 둔 돈이 안 떨어져요' : `${hz}세까지 ${s.gapYears}년이 모자라요`}</span></div>
      <h2 class="pt-h">${s.age === null ? `<em>${hz}세</em>까지 ${et ? '남을 것 같아요' : '남아요'}` : `<em>${shaky ? '약 ' : ''}${s.age}세</em>까지 쓸 수 있어요`}</h2>
      <div class="ez-life" role="img" aria-label="${age0}세부터 ${hz}세 가운데 ${a}세까지"><i style="width:${pc(a)}%"></i></div>
      <div class="ez-ax"><span>지금 ${age0}세</span>${s.age !== null && pc(a) > 30 && pc(a) < 82 ? `<b style="left:${pc(a)}%">${a}세</b>` : ''}<span>${hz}세</span></div>
      ${sheetAge !== undefined ? `<p class="small">바꿔 보기 전에는 ${sheetAge === null ? hz + '세까지 남았어요' : sheetAge + '세까지였어요'}.</p>` : ''}${FutureUI.line()}${asmPill()}</div>
    ${MoneyUI.row()}
    ${PV.why ? askB(PV.none ? '왜 괜찮아요?' : '왜 모자라요?') + whyMoney() : ''}
    ${askB('그럼 뭘 하면 좋아요?')}${M[0]}
    <h3 class="ez-h">${whoPre('내 ')}돈 아홉 곳</h3><div class="pt-lg">${cnt.map(([k, n]) => `<span class="${k}">${PT_LG[k]} <b>${n}</b></span>`).join('')}</div>
    <div class="pt-grid">${PV.list.map(c => ptTile(c, !et && !s.tight && C === c)).join('')}</div>
    ${K ? `<button class="ez-todo" id="ptAll"><span><span class="ez-lab">「오래 써요」 ${K.steps.length}곳을 함께 바꾸면</span><b>${ageB(K.from)} → ${K.to > hz ? `${hz}세까지 남아요` : `${K.to}세까지 써요`}</b></span><i aria-hidden="true"></i></button>` : ''}
    ${s.cashAge ? `<p class="note warn" style="margin:0">연금통장 밖에 있는 바로 쓸 돈은 ${s.cashAge}세에 먼저 떨어져요. 그때부터 연금통장에서 더 꺼내야 해요.</p>` : ''}
    ${tryCard()}${estCard()}
    <details class="card pt-more"><summary>평생 돈의 흐름 더 보기</summary>${MoneyUI.canEdit() ? '' : `<button class="ez-link" id="moneySee">지금 모아 둔 돈 ${profile.assets ? eokMan(profile.assets) : '없음'} <i class="go" aria-hidden="true"></i></button>`}${lifeCards()}</details>
    ${foot('눌러도 진짜 돈은 안 움직여요. 큰돈을 옮기기 전에 세무사에게 확인해요.')}</div>`;
  on('todoBtn', M[1]);
  box.querySelectorAll('[data-part]').forEach(b => b.onclick = () => openPart(b.dataset.part, `[data-part="${b.dataset.part}"]`));
  box.querySelectorAll('[data-est]').forEach(b => b.onclick = () => fixNum(b.dataset.est)); on('estAll', openMine);
  FutureUI.bind(); MoneyUI.bindRow(); on('moneySee', () => sheet('지금 모아 둔 돈', moneyCard())); on('ptAll', comboSheet); bindTryCard();
}
const ptSteps = (l) => `<div class="pt-steps">${l.map(([n, a, c]) => two(n, ageB(a), (Math.min(a, PV.hz) - PV.age0) / (PV.hz - PV.age0), c, c === '#2457D6' ? 'var(--blueInk)' : 'var(--orInk)')).join('')}</div>`;
function comboSheet() {
  const K = PV.combo, N1 = { living: '생활비 줄이면', home: '작은 집으로 옮기면', work: '3년 더 일하면', np: '국민연금 받는 때를 바꾸면' };
  sheet(`함께 바꾸면 ${upTo(K.to)}`, `${asmPill()}${ptSteps([['지금', K.from, '#2457D6'], ...K.steps.map((x, i) => [(i ? '여기에 ' : '') + N1[x.k], x.dep, '#E8772E'])])}<p>위에서부터 하나씩 더해 가며 처음부터 다시 셈한 나이예요. 넣어 보고 싶은 것은 카드를 하나씩 눌러 켜요.</p>`);
}

// ---------- 카드를 누르면: 지금 상태 → 해 볼 일 → 좋아지는 정도 → 까닭 → 달라지는 때 ----------
const HLINE = (c) => c.st === 'long' ? (c.to > PV.hz ? `${PV.hz}세까지 남게 돼요` : `${c.gain}년 더 써요`) : c.st === 'save' ? c.k === 'acct' ? `세금 ${manC(backWon(c))} 돌려받아요` : `${man(c.won)} 덜 내요` : c.st === 'on' ? '지금 해 보는 중이에요' : c.st === 'more' ? (c.k === 'gift' || c.why === 'take' ? '골라 보면 알 수 있어요' : '더 넣으면 알 수 있어요') : c.k === 'basic' && c.month ? `${c.nowGet ? '지금부터' : c.age + '세부터'} 월 ${man(c.why === 'yes' ? c.month : c.top)}${c.why === 'yes' ? '' : '까지'} 받아요` : c.k === 'health' && c.month ? `한 달에 ${man(c.month)} 내요` : tileText(c)[0].replace('그대로 좋아요', '지금 그대로 좋아요').replace('그대로 둬요', '지금은 그대로 둬요');
function partInfo(c) {   // {now, act, gain, why, but, go: [글, 함수], link: [글, 함수], body}
  const z = PV.hz, same = (a) => a > z ? `${z}세까지로 같아요` : `${a}세로 같아요`, year = nowYear(), D = `${year}-12-31`;
  const g = c.st === 'long' || c.st === 'on' ? c.from === c.to ? same(c.to) : `${ageB(c.from)} → ${ageB(c.to)}` : c.to !== undefined ? c.from === c.to ? same(c.to) : `${ageB(c.from)} → ${ageB(c.to)}` : '';
  const pickGo = (t) => [t, () => { picks = { ...picks, ...c.pick }; savePicks(); recompute(); renderAll(); window.scrollTo(0, 0); }];
  const none = '없어요';
  switch (c.k) {
    case 'living': return { now: `월 ${man(c.now)}`, act: c.act ? `월 ${man(c.act)}으로 줄이기` : none, gain: g,
      why: c.act ? `한 달에 ${man(c.now - c.act)}을 덜 꺼내 써서 모아 둔 돈이 더 오래 가요. 올해부터 평생 줄이는 셈이에요.` : c.why === 'fine' ? `지금처럼 써도 ${z}세까지 돈이 안 떨어져요.` : c.why === 'low' ? '이미 적게 쓰고 있어서 더 줄이라고 권하지 않아요.' : '10%를 줄여도 돈이 떨어지는 나이는 같아요.', but: c.act ? '병원비처럼 줄이기 어려운 돈이 늘면 이만큼 못 늘어요.' : '', go: pickGo('줄여서 셈해 보기'), link: ['다른 금액으로 바꿔 보기', () => openPick('one', 'living')] };
    case 'home': return c.st === 'more' ? { now: c.why === 'ask' ? '집 이야기를 아직 안 넣었어요' : '지금 계획에 집이 없어요', act: isOwn ? '집값 넣기' : '집 골라 보기', why: '집이 있으면 작은 집으로 옮길 때 돈이 얼마나 오래 가는지, 집 세금과 건강보험료가 얼마인지 알 수 있어요.', go: [isOwn ? '집값 넣기' : '집 골라 보기', addHome] }
      : { now: `집값 ${eokMan(c.now)}`, act: c.st === 'long' ? `${c.at}세에 지금 집의 ${c.size}%짜리로 옮기기` : c.st === 'on' ? (c.move === 'sell' ? '팔고 전세로' : '작은 집으로 옮기기') : none, gain: g, why: c.st === 'keep' ? c.why === 'fine' ? `집을 안 옮겨도 ${z}세까지 돈이 남아요.` : '작은 집으로 옮겨도 돈이 떨어지는 나이는 같아요.' : '집을 줄이고 남는 돈을 생활비로 써요. 집 파는 세금과 비용, 새 집을 살 때 드는 돈은 뺐어요.',
        but: c.st === 'keep' ? '' : `집값이 물가만큼 안 오르면 덜 늘어요.${baseProfile.housing ? ' 집을 맡기고 받는 주택연금은 안 받는 것으로 셈했어요.' : ''}`, go: [c.st === 'keep' ? '팔고 전세로 가면 보기' : '옮기는 때와 크기 고르기', () => openHouse(c.st === 'keep' ? 'sell' : c.st === 'on' ? c.move : 'down')] };
    case 'work': return { now: c.retired ? '일을 그만뒀어요' : `${c.quitAge}세까지 일할 계획`, act: c.act ? `${c.retired ? '앞으로' : '퇴직 뒤'} ${c.years}년, 월 ${man(c.act)} 벌기` : none, gain: g,
      why: c.act ? '그동안 모아 둔 돈을 덜 꺼내 써요. 직장 건강보험에 들어서 건강보험료도 따로 안 내요. 세금과 보험료를 떼고 손에 쥐는 돈이에요.' : c.why === 'fine' ? `더 안 벌어도 ${z}세까지 돈이 남아요.` : c.why === 'old' ? '일흔다섯 살부터는 일을 더 하라고 권하지 않아요.' : '3년 동안 월 100만원을 벌어도 돈이 떨어지는 나이는 같아요.', but: c.act ? '가게나 프리랜서처럼 직장 건강보험이 없는 일이면 세금과 건강보험료를 따로 내서 덜 늘어요.' : '', go: pickGo('넣어서 셈해 보기'), link: c.why === 'old' ? null : ['금액과 햇수 바꿔 보기', () => openPick('one', 'work')] };
    case 'sev': { const T = yearTodo();
      if (!c.amt) return { now: c.why === 'got' ? '일을 그만둔 뒤예요' : '퇴직금이 없는 계획', act: c.why === 'got' ? '받은 지 60일 안이면 연금통장으로 옮기기' : none, why: c.why === 'got' ? T.line : '회사에서 퇴직금을 받을 예정이면 금액을 넣어 주세요.', go: c.why === 'got' ? null : isOwn && own.a.job === 'work' ? ['퇴직금 넣기', () => fixNum('sev')] : null };
      return { now: `${eokMan(c.amt)}${c.st === 'on' || c.why === 'irp' ? ', 나눠 받기' : c.way === 'mix' ? ', 대부분 한 번에' : ', 한 번에'}`, act: c.st === 'save' ? `${c.years}년에 나눠 받기` : c.st === 'on' ? '나눠 받기' : none, gain: g,
        body: c.st === 'save' && c.tax > 0 && c.health > 0 ? `<div class="card"><h3>평생 덜 내는 돈 ${man(c.won)}</h3><div class="pt-split"><i style="width:${(c.health / (c.health + c.tax) * 100).toFixed(1)}%"></i></div><div class="legend"><span><i style="background:#2457D6"></i>건강보험료 ${man(c.health)}</span><span><i style="background:#8FAAF0"></i>세금 ${man(c.tax)}</span></div></div>` : '',
        why: c.st === 'keep' ? c.why === 'irp' ? '이미 연금통장으로 나눠 받는 계획이라 세금을 적게 내요.' : '나눠 받아도 아끼는 돈이 적거나, 돈이 더 일찍 떨어질 수 있어서 안 권해요.' : `연금통장(IRP)으로 받으면 퇴직금 세금을 나중에 조금씩, 더 적게 내요.${c.st === 'save' && c.health > 0 ? ' 통장 안의 이자는 건강보험료를 매길 때 안 쳐서 건강보험료도 줄어요.' : ''}`,
        but: c.st === 'keep' ? '' : `급하다고 한꺼번에 빼면 아낀 세금을 다시 내요. 급할 때 쓸 돈은 따로 남겨 두세요.${c.basic <= -1e5 ? ` 나눠 받는 돈은 기초연금을 볼 때 소득이라, 평생 받는 기초연금은 ${man(-c.basic)} 줄어요. 그래도 덜 내는 돈이 더 커요.` : ''}`, go: pickGo('나눠 받기로 바꿔 보기'), link: cmpKeys().includes('irp') ? ['숫자로 자세히 견줘 보기', () => openTake('lump', 'irp')] : null }; }
    case 'acct': return { now: c.bal ? eokMan(c.bal) : '아직 없어요', act: c.st === 'save' ? `${c.days <= 60 ? '12월 31일까지' : '올해 안에'} ${man(c.add)}${c.act > c.add ? ' 더' : ''} 넣기` : c.st === 'on' ? `한 해 ${man(c.act)} 넣기` : c.why === 'take' ? '언제부터 꺼낼지 고르기' : none, gain: g,
      why: c.st === 'save' || c.st === 'on' ? `넣은 돈의 ${p10(backRate(D))}를 다음 해 연말정산 때 세금에서 돌려줘요. ${BM().full ? '낸 세금보다 많이는 못 돌려받아요.' : BM().put > 0 ? `낸 세금보다 많이는 못 돌려받아서, 올해는 ${man(BM().put)}까지만 넣는 것이 좋아요. 월급으로 어림한 금액이에요.` : '그런데 올해는 낼 세금이 거의 없어서 돌려받을 것도 거의 없어요.'} 은행에서는 연금저축이나 IRP라고 해요.` : c.why === 'full' ? '한 해에 세금을 돌려받을 수 있는 만큼 다 넣고 있어요.' : c.why === 'notax' ? '낸 세금 안에서만 돌려받는데, 올해는 낼 세금이 거의 없어요. 그래서 지금은 안 넣어도 돼요. 월급으로 어림한 거예요.' : c.why === 'take' ? '꺼내기 시작하는 해와 나누는 햇수에 따라 세금이 달라져요. 「연금」에서 견줘 볼 수 있어요.' : c.why === 'late' ? '월급이 끊긴 뒤에는 돌려받을 세금이 적어서 새로 넣으라고 권하지 않아요.' : '연금통장에 넣으면 바로 쓸 돈이 더 일찍 떨어져서 지금은 권하지 않아요.',
      but: c.st === 'save' || c.st === 'on' ? `55세 전이나 가입하고 5년 안에 빼면 ${p10(E.pick('PEN_OTHER15', D).rows[0].rate * (1 + E.pick('LOCAL_TAX', D).rows[0].rate))}를 세금으로 떼요. 급히 쓸 돈은 남겨 두세요.` : '', go: c.st === 'save' ? ['넣는 방법 보기', putSheet, 1] : c.why === 'take' ? ['「연금」에서 견줘 보기', () => openTake(null)] : null, link: c.st === 'save' ? ['얼마를 넣을지 연습하기', () => openTake('add', 'add', 'year')] : null };
    case 'health': return { now: c.month ? `${c.age}세부터 월 ${man(c.month)}` : '따로 안 내요', act: c.st === 'save' ? c.via === 'irp' ? '퇴직금을 나눠 받기' : '집을 부부 공동명의로 사기' : none, gain: c.st === 'save' ? `평생 ${man(c.won)} 줄어요${c.via === 'irp' ? '(퇴직금 카드의 금액에 들어 있어요)' : ''}` : '',
      why: c.month ? `${REASON(c.reason)}.${c.st === 'save' ? c.via === 'irp' ? ' 연금통장 안의 이자는 안 쳐서 건강보험료가 줄어요.' : ' 내 몫의 집값이 절반이 되면 건강보험료가 줄어요.' : ' 지금 넣은 숫자로는 더 줄이는 길을 못 찾았어요.'}` : '배우자 건강보험에 함께 올라 있어서예요.', but: c.via === 'half' ? '배우자가 돈을 안 냈는데 이름만 올리면 그만큼을 준 것으로 볼 수 있어요. 사기 전에 세무사에게 확인해요.' : !c.month ? '한 해 소득이 2,000만원을 넘거나 배우자가 일을 그만두면 따로 낼 수 있어요.' : '',
      go: c.via === 'irp' ? ['퇴직금 카드 보기', () => openPart('sev')] : null, link: ['해마다 얼마인지 보기', () => switchTab('3')] };
    case 'np': { if (c.why === 'gov') return { now: `월 ${man(baseProfile.np.monthlyAtStart)}을 넣었어요`, act: none, why: '공무원·사학·군인연금은 받는 때를 바꾸는 규칙이 국민연금과 달라요. 그래서 앱이 권하지 않아요. 공무원연금공단이나 사학연금공단에 물어봐요.', go: null };
      if (c.why === 'now' || c.why === 'none') return { now: c.why === 'now' ? '이미 받고 있어요' : '받을 금액이 없어요', act: c.why === 'now' ? none : '예상 금액 넣기', why: c.why === 'now' ? '받기 시작한 뒤라서 받는 때는 못 바꾸는 것으로 셈했어요.' : '국민연금공단에서 「예상연금」을 볼 수 있어요.', go: c.why === 'none' && isOwn ? ['예상 금액 넣기', () => fixNum('np')] : null };
      const O = c.opt, mx = Math.max(...O.map(x => Math.min(x.dep, z))) - PV.age0, far = O.find(x => x.n === 5), zero = O.find(x => x.n === 0), txt = far && zero && c.start === c.ref ? FirstLines.whyNp({ a: c.rows.a, b: c.rows.b, A: zero.dep > z ? null : zero.dep, B: far.dep > z ? null : far.dep, base: c.ref, n: 5, hz: z }) : '';
      return { now: `${c.start}세부터 월 ${man(c.month)}`, act: c.st === 'long' ? `${c.act}세부터 받기` : c.st === 'on' ? `${c.start}세부터 받기` : none, gain: g,
        body: `<div class="card"><h3>${c.st === 'long' ? '받는 때를 바꾸면' : c.st === 'on' ? '받는 때마다 이렇게 돼요' : '받는 때를 바꿔도 더 오래 못 써요'}</h3><div class="pt-cols" role="img" aria-label="${O.map(x => `${x.age}세부터 받으면 ${ageB(x.dep)}`).join(', ')}">${O.map(x => `<div class="${x.age === c.start ? 'me' : ''}"><b>${ageB(x.dep)}</b><i style="height:${Math.max(6, (Math.min(x.dep, z) - PV.age0) / (mx || 1) * 84).toFixed(0)}px"></i><span>${x.age}세부터</span><small>월 ${man(x.month)}</small></div>`).join('')}</div><p class="small">위의 나이는 돈이 떨어지는 나이, 월 금액은 지금 물가로 바꾼 돈이에요.</p></div>`,
        why: c.st === 'long' ? c.n < 0 ? `${c.act}세부터 먼저 받아서 모아 둔 돈을 덜 꺼내 써요. 대신 평생 더 적게 받아요.` : `${c.act}세까지 기다리는 대신 평생 더 많이 받아서 더 오래 써요.` : txt || '받는 때를 바꾸면 받는 돈과 모아 둔 돈을 쓰는 속도가 함께 바뀌어요.', but: c.flip ? `${c.flip}세가 넘도록 살면 ${c.st === 'long' ? `지금 계획(${c.start}세부터)` : `${far.age}세부터 받는 쪽`}이 돈이 덜 모자라요.` : '', go: c.st === 'long' ? pickGo(`${c.act}세부터로 바꿔 보기`) : ['다른 나이도 견줘 보기', () => openTake('np', cmpKeys().includes('np') ? 'np' : undefined), 2], link: c.st === 'long' ? ['다른 나이도 견줘 보기', () => openTake('np', 'np')] : null }; }
    case 'basic': { const link = [c.why === 'out' ? '공무원연금 이야기 바꾸기' : '공무원연금 같은 연금을 받아요', () => openPick('one', 'basic')];
      if (c.why === 'out') return { now: '기초연금을 뺀 계획', act: '', why: '나나 배우자가 공무원연금, 군인연금, 사학연금, 별정우체국연금을 받으면 기초연금을 못 받아요. 그래서 셈에서 뺐어요.', link };
      const get = c.why !== 'over', noHome = get && PV.homeAsk, cut = [c.both ? '부부가 함께 받으면 각자 20%를 덜 받아요.' : '', c.npCut ? '국민연금을 많이 받아서 그만큼 덜 받아요.' : '', c.edge ? '기준에 가까워서 조금 덜 받아요.' : ''].filter(Boolean).join(' ');
      const N1 = { np: '국민연금', priv: '연금통장', work: '월급(깎아 준 뒤)', biz: '버는 돈', interest: '이자', homePart: '집', finPart: '모은 돈' }, m = Math.max(c.sum, c.line, 1), bar = (n, v, col) => `<div class="pt-bar"><span>${n}</span><div><i style="width:${(v / m * 100).toFixed(1)}%;background:${col}"></i></div><b class="num">${v ? man(v) : '0원'}</b></div>`, top = Math.max(...c.list.map(x => x.month), 1);
      return { now: get ? `${c.nowGet ? '지금부터' : c.age + '세부터'} 월 ${man(c.month)}${c.top >= c.month + 3e4 ? `, 나중에는 ${man(c.top)}까지` : ''}${c.both ? '(부부 합쳐서)' : ''}` : '지금 계획으로는 못 받아요', act: '', gain: c.dep0 === PV.dep ? same(PV.dep) : `${ageB(c.dep0)} → ${ageB(PV.dep)}`,
        body: `<div class="card pt-tight"><h3>${c.age}세에 이렇게 봐요</h3>${bar('내 소득', c.sum, c.sum > c.line ? '#E8772E' : '#0E8A6B')}${bar('기준', c.line, '#7C8796')}<p class="small">${Object.keys(N1).filter(k => c.items[k] >= 1e4).map(k => `${N1[k]} ${man(c.items[k])}`).join(' + ') || '소득으로 보는 돈이 없어요'}. 집과 모은 돈은 일부를 뺀 뒤 한 해 4%를 소득으로 봐요. 한 달, 지금 물가예요.</p></div>
          ${get ? `<div class="card"><h3>나이마다 받는 돈</h3><div class="pt-cols" role="img" aria-label="${c.list.map(x => `${x.age}세 ${x.month ? '월 ' + man(x.month) : '못 받아요'}`).join(', ')}">${c.list.map(x => `<div class="${x.month ? 'me' : ''}"><b>${x.month ? man(x.month).replace('원', '') : '0'}</b><i style="width:32px;height:${Math.max(4, x.month / top * 70).toFixed(0)}px"></i><span>${x.age}세</span></div>`).join('')}</div><p class="small">해마다 소득과 재산을 다시 보고 셈해요. 한 달, 지금 물가예요.</p></div>` : ''}`,
        why: (c.why === 'yes' ? '한 달 소득에 재산을 더해 본 금액이 나라가 정한 기준보다 적어서 받아요.' : c.why === 'later' ? `65세에는 소득과 재산이 기준보다 많아요. 모은 돈을 쓰면 재산이 줄고 기준은 해마다 올라서, ${c.age}세부터 받을 수 있어요.` : '한 달 소득에 재산을 더해 본 금액이 나라가 정한 기준보다 많아서예요. 해마다 다시 봐도 100세까지 기준보다 많아요.') + (cut && get ? ' ' + cut : ''),
        but: `${noHome ? '집을 안 넣어서 집이 없는 것으로 봤어요. 집이 있으면 덜 받거나 늦게 받을 수 있어요. ' : ''}${get ? '저절로 안 나와요. 신청해야 받아요. ' : ''}지금 법으로 셈했어요. 소득에 따라 금액을 다르게 주도록 법을 고치는 중이라(26년 12월) 바뀔 수 있어요.`, go: noHome ? ['집값 넣기', addHome] : null, link }; }
    default: return { now: c.st === 'on' ? `자녀에게 ${eokMan(c.act)} 주기` : '아직 안 정했어요', act: c.st === 'on' ? '넣어 본 것 고치기' : '누구에게 언제 줄지 고르기', gain: g, why: c.st === 'on' ? '주는 돈과 증여세를 내 돈에서 뺀 셈이에요.' : '누구에게 얼마를 주는지에 따라 세금이 달라서, 고르기 전에는 권하지 않아요. 미리 주면 내가 쓸 돈이 줄어드는 것도 함께 봐요.', go: ['자녀에게 미리 주면 보기', () => openHouse('gift')], link: ['떠난 뒤에 물려주면 보기', () => openHouse('leave')] };
  }
}
function partView(c) {
  const I = partInfo(c), [e, n] = PART[c.k], kv = (a, b) => b ? `<div><span>${a}</span><b class="num">${b}</b></div>` : '', bars = (c.st === 'long' || c.st === 'on') && c.k !== 'np' && c.from !== undefined && c.from !== c.to, can = c.st === 'on' ? PT_CTA[c.k] : null, est = c.est && isOwn && ownB.est.find(x => x.k === { work: 'quit', acct: 'ps' }[c.k] || x.k === c.k);
  const go = c.st === 'keep' && I.go && ['living', 'work', 'sev'].includes(c.k) && c.amt !== 0 ? null : I.go;
  return `<div class="ez-col"><div class="hs-back"><button class="pk-x" id="ptBack" aria-label="뒤로">‹</button><h2>${n}</h2></div>
    <div class="pt-ban ${c.st}"><i aria-hidden="true">${e}</i><span><small>${c.st === 'keep' ? '살펴본 결과' : PT_ST[c.st]}</small><b>${HLINE(c)}</b></span></div>
    <div class="card pt-kv" data-noasm="1">${kv('지금 상태', I.now)}${kv(c.st === 'on' ? '해 보는 일' : '해 볼 일', I.act)}${kv(c.k === 'health' ? '좋아지는 정도' : c.k === 'basic' ? '기초연금을 더하면' : '돈이 떨어지는 나이', I.gain)}</div>
    ${asmPill()}
    ${est ? `<p class="note warn" style="margin:0">${est.name}${tail(est.name) ? '은' : '는'} 안 넣어서 앱이 어림한 값(${esc(est.val)})이에요. 진짜 값을 넣으면 이 말이 바뀔 수 있어요.</p><button class="chip" id="ptEst">${est.name} 넣기</button>` : ''}
    ${bars ? `<div class="card"><h3>${c.st === 'on' ? '넣기 전과 넣은 뒤' : '지금과 바꾼 뒤'}</h3>${ptSteps([[c.st === 'on' ? '넣기 전' : '지금 계획', c.from, '#2457D6'], [c.st === 'on' ? '넣은 뒤' : '바꾸면', c.to, '#E8772E']])}</div>` : ''}${I.body || ''}
    ${askB('왜 그래요?')}<div class="card"><p>${esc(I.why)}</p></div>
    ${I.but ? `${askB(c.k === 'np' ? '언제 달라져요?' : '조심할 건 없어요?')}<div class="card pt-but"><p>${esc(I.but)}</p></div>` : ''}
    ${can ? '<button class="primary ow-c try" id="ptOff">원래대로 되돌리기</button>' : go ? `<button class="primary ow-c${go[2] === 2 || c.st === 'keep' ? ' try' : ''}" id="ptGo">${go[0]}</button>` : ''}
    ${I.link && !can ? `<button class="chip" id="ptLink">${I.link[0]}</button>` : ''}
    <p class="small" style="text-align:center;margin:0">눌러도 진짜 돈은 안 움직여요</p></div>`;
}
function bindPart(c) {
  const I = partInfo(c);
  on('ptBack', closePart); on('ptGo', I.go && I.go[1]); on('ptLink', I.link && I.link[1]);
  on('ptOff', () => { const q = { ...picks }; for (const k of Object.keys(PT_CTA[c.k]())) delete q[k]; picks = q; savePicks(); recompute(); renderAll(); window.scrollTo(0, 0); });
  if (c.est && isOwn) on('ptEst', () => fixNum({ work: 'quit', acct: 'ps' }[c.k] || c.k));
}
