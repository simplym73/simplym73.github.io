/* 세금·연금 미리 준비 앱 — 첫 화면: 고객이 묻는 순서대로 결론 → 까닭 → 할 일 하나, 그 아래 부문 카드 아홉 개 (26.12.24, 판 1.2)
 * 무엇을 권할지는 parts.js가 정하고 여기서는 글과 모양만 만든다. index.html·easy-ui.js·own-ui.js의 함수를 함께 쓴다.
 */
'use strict';
let PV = null, pv = null, pvKey = '';        // PV: Parts.build 결과, pv: 눌러서 연 부문
const PART = { living: ['🍚', '생활비'], home: ['🏠', '집'], work: ['🛠️', '일'], sev: ['💼', '퇴직금'], acct: ['🏦', '연금통장'], health: ['🏥', '건강보험료'], np: ['🪙', '국민연금'], basic: ['👵', '기초연금'], gift: ['🎁', '물려주기'] };
const PT_ST = { long: '돈이 더 오래 가요', save: '돈을 아껴요', keep: '지금 그대로', more: '더 알려 주세요', on: '해 보는 중' }, PT_LG = { long: '돈이 더 오래 가는 일', save: '돈을 아끼는 일', more: '더 알려 주면 좋은 것', get: '신청해야 받는 돈', on: '해 보는 중' }, PT_TG = { long: '더 오래', save: '아껴요', more: '알려 주기', get: '챙길 일' };
const NPM = { sp: ['배우자도 국민연금 내기', '배우자도 내면'], me: ['60세 뒤에도 국민연금 내기', '60세 뒤에도 내면'] };   // 국민연금 더 내기의 이름
const npNm = (x) => x.fill ? [`국민연금 ${x.years}년 더 내서 10년 채우기`, `${x.years}년 더 내면 월 ${man(x.add)}`] : NPM[x.who];
const npFill = (c) => [c.more, ...(c.ing || []), ...(c.moreOpt || [])].find(x => x && x.fill);
const npFillWhy = (x) => `${NUM.T.npMin}년을 채워야 다달이 받아요. ${x.from}세부터 월 ${man(x.month)}씩 ${x.years}년 더 내면 ${x.get}세부터 평생 월 ${man(x.add)}을 받아요. 가장 적은 기준으로 낸 셈이고, 요즘 물건값에 맞춘 금액이에요.`;
const npFillBut = (x) => `${x.lump ? `안 채우면 60세에 그동안 낸 돈을 이자와 함께 한 번에 돌려받아요. 약 ${man(x.lump.won)}인데 지금 계획에는 안 넣었어요. ` : ''}한 번에 돌려받고 나면 더 낼 수 없어요. 그만둔 뒤에는 국민연금공단에 더 내겠다고 신청해야 하고, 늦어도 65세 생일 전날까지예요.`;
const yrW = (v) => `${Math.floor(v + 1e-9)}년${Math.round((v % 1) * 12) ? ` ${Math.round((v % 1) * 12)}달` : ''}`;
const PT_CTA = { living: () => ({ living: 1 }), work: () => ({ work: 1, workYears: 1 }), sev: () => ({ sevWay: 1, leave: 1 }), acct: () => ({ contrib: 1 }), np: () => ({ npShift: 1, occE: 1, npKeep: 1, npSp: 1, npBack: 1 }), home: () => ({ hpOn: 1, hpAge: 1 }), basic: () => ({ bpOut: 1 }), health: () => ({ keepHi: 1, kidHi: 1, kidAge: 1 }) };
function computeParts() {
  const key = JSON.stringify([isOwn ? own : isSample, picks, tries, localDay(), homeStay(), AllUI.get()]); if (PV && key === pvKey) return; pvKey = key;
  const homeAsk = isOwn && picks.home === undefined && ownB.est.some(e => e.k === 'home');
  PV = Parts.build({ E, P, N: TaxPensionScenario, HP, base: baseProfile, picks, tries, res, today: new Date(), F, est: isOwn ? ownB.est.map(e => e.k) : [], homeAsk, stay: homeStay() }); PV.homeAsk = homeAsk;
}
const upTo = (a) => a > PV.hz ? `${PV.hz}세까지 남아요` : `${a}세까지 써요`, ageB = (a) => a > PV.hz ? `${PV.hz}세까지` : `${a}세`;
const gainW = (c) => c.to > PV.hz && c.from <= PV.hz ? `${PV.hz}세까지 남아요` : c.gain ? `돈이 ${Math.abs(c.gain)}년 ${c.gain > 0 ? '더' : '덜'} 가요` : '나이는 같아요', gainS = (c) => c.to > PV.hz ? `${PV.hz}세까지` : `${c.gain}년 더`;
// 신청해야 받는 돈(기초연금)은 「그대로」가 아니라 챙길 일로 꺼냄
const toGet = (c) => c.k === 'basic' && c.st === 'keep' && !!c.month && c.why !== 'out' && c.why !== 'over';
const backWon = (c) => { const M = TaxYear.most(E, profile, nowYear()); return M.back(c.act) - M.back(c.act - c.add); };   // 올해 낸 세금 안에서만
// 자녀 건강보험을 골라도 금액이 그대로인 까닭
const kidNo = () => { const K = profile.kidHealth, r = K && res.rows.find(x => x.year >= K.from && !x.wage && x.dependent === false); return r ? ` ${r.age}세에도 ${REASON(r.dependentReason)}.` : ' 바꿔도 내는 금액이 같아요.'; };
const BM = () => TaxYear.most(E, profile, nowYear());
const whoPre = (w) => (isOwn && whoName() ? `${whoName()} ` : w);

const psMixed = () => isOwn && !!own.a.mixed && !own.a.ps;   // 연금통장을 따로 안 적고 모은 돈에 넣은 사람
// 카드 한 장에 적는 말: [큰 말, 작은 말]
function tileText(c) {
  const on = c.st === 'on', act = c.act;
  switch (c.k) {
    case 'living': return on ? [gainW(c), `월 ${man(act)}으로`] : c.st === 'long' ? [gainW(c), `월 ${man(c.now - act)} 줄이면`] : [c.why === 'fine' ? '그대로 좋아요' : '그대로 둬요', c.why === 'fine' ? `월 ${man(c.now)} 써도 돼요` : c.why === 'low' ? '이미 아껴 쓰고 있어요' : '10% 줄여도 같아요'];
    case 'home': return c.both ? [gainW(c), '작은 집이나 주택연금'] : c.why === 'stay' ? ['그대로 살아요', '이사는 안 권해요'] : c.hp ? [on && !c.gain ? '나이는 같아요' : gainW(c), `${c.at}세부터 주택연금`] : on ? [gainW(c), c.move === 'sell' ? '팔고 전세로' : '작은 집으로'] : c.st === 'long' ? [gainW(c), `${c.at}세에 작은 집으로`] : c.why === 'ask' ? ['집이 있나요?', '있으면 집값을 넣어요'] : c.why === 'nohome' ? ['집이 없어요', '있으면 집값을 넣어요'] : c.why === 'fine' ? ['그대로 좋아요', '안 옮겨도 돼요'] : ['그대로 둬요', '줄여도 나이는 같아요'];
    case 'work': return on ? [gainW(c), `${c.years}년, 월 ${man(act)}`] : c.st === 'long' ? [gainW(c), `${c.years}년만 월 ${man(act)}`] : c.why === 'fine' ? ['그대로 좋아요', quitNow() ? '더 안 벌어도 돼요' : '그만둔 뒤 더 안 벌어도 돼요'] : c.why === 'old' ? ['쉬어도 돼요', '일하라고 안 권해요'] : ['그대로 둬요', '3년 벌어도 같아요'];
    case 'sev': return c.only ? [on && !c.gain ? '나이는 같아요' : gainW(c), on ? `실업급여 ${man(c.ui.amount)}` : '실업급여를 받으면'] : on ? ['나눠 받는 중', c.won > 0 ? `${man(c.won)} 덜 내요` : '연금통장으로 받기'] : c.st === 'save' ? [`${man(c.won)} 아껴요`, `${c.years}년에 나눠 받기`] : c.why === 'got' ? ['이미 받았어요', `${NUM.T.irpDays}일 안이면 눌러 봐요`] : c.why === 'none' ? ['퇴직금이 없어요', '있으면 넣어 주세요'] : ['그대로 좋아요', c.why === 'irp' ? '나눠 받는 계획이에요' : '한 번에 받아도 돼요'];
    case 'acct': return on ? ['넣어 보는 중', `한 해 ${man(act)}`] : c.st === 'save' ? [`${man(backWon(c))} 돌려받아요`, `${c.days <= 60 ? '12/31까지' : '올해 안에'} ${man(c.add)}${c.act > c.add ? ' 더' : ''} 넣으면`] : c.why === 'take' ? ['꺼내는 때 고르기', '언제부터 꺼낼까요?'] : c.why === 'full' ? ['그대로 좋아요', '돌려받을 만큼 넣고 있어요'] : c.why === 'notax' ? ['그대로 둬요', '올해 낼 세금이 적어요'] : ['그대로 둬요', c.why === 'cash' ? '바로 쓸 돈이 먼저예요' : '새로 안 넣어도 돼요'];
    case 'health': return on ? [c.less > 0 ? `${man(c.less)} 덜 내요` : '금액은 같아요', c.kid ? '자녀 건강보험에 오르기' : '다니던 때 보험료로'] : c.st === 'save' ? c.via === 'irp' ? ['같이 줄어요', '퇴직금 나눠 받으면'] : c.via === 'keep' ? [`${man(c.won)} 아껴요`, '다니던 때 보험료로'] : [`${man(c.won)} 아껴요`, '집을 부부 반반으로'] : c.why === 'zero' ? ['0원이에요', '배우자 보험에 올라요'] : [`월 ${man(c.month)}`, `${c.age}세부터 내요`];
    case 'np': if (c.occ) return on ? [c.gain ? gainW(c) : '나이는 같아요', `${c.start}세부터 받기`] : c.st === 'long' ? [gainW(c), `${c.act}세부터 받으면`] : c.start === null ? ['햇수가 모자라요', `${c.need}년을 채워야 해요`] : ['그대로 둬요', `월 ${man(c.month)}`]; return on ? [c.gain ? gainW(c) : '나이는 같아요', c.ing ? npNm(c.ing[0])[0] : `${c.start}세부터 받기`] : c.more ? [gainW(c), npNm(c.more)[1]] : c.st === 'long' ? [gainW(c), `${c.act}세부터 받으면`] : c.why === 'now' ? ['받고 있어요', '바꿀 것이 없어요'] : c.why === 'none' ? ['금액 넣기', '얼마 받는지 넣어요'] : c.why === 'short' ? ['10년을 못 채워요', npNm(npFill(c))[1]] : c.why === 'lack' ? ['10년을 못 채워요', '예상 금액을 넣어 봐요'] : ['그대로 좋아요', `${c.start}세부터 받기`];
    case 'basic': return on || c.why === 'out' ? ['안 넣었어요', '공무원연금을 받는 집'] : c.why === 'yes' ? [`월 ${man(c.month)}`, `${c.nowGet ? '지금' : `${c.age}세부터`}${c.both ? ' 부부 합쳐' : ''}, ${c.nowGet ? '이미 받고 있으면 그대로' : '신청하면 받아요'}`] : c.why === 'later' ? [`${c.age}세부터`, `처음 월 ${man(c.month)}${c.top >= c.month + 3e4 ? `, 나중에 ${man(c.top)}까지` : ''}${c.both ? '(부부 합쳐)' : ''}. 신청하면 받아요`] : ['못 받아요', '소득과 재산이 많아요'];
    default: return on ? [`${eokMan(act)} 주기`, c.gain ? `${gainW(c)}` : '나이는 같아요'] : ['자녀에게 주기', c.why === 'left' ? '남는 돈을 물려줄 때' : '누구에게 줄지 고르기'];
  }
}
const ptTile = (c, first) => { const [a, b] = tileText(c), g = toGet(c) ? 'get' : c.st; return `<button class="pt-tile ${g}${c.why === 'pay' || c.why === 'over' || c.why === 'out' ? ' pay' : ''}${first ? ' first' : ''}" data-part="${c.k}"><u class="pt-go" aria-hidden="true">›</u><span class="pt-n"><i aria-hidden="true">${PART[c.k][0]}</i>${PART[c.k][1]}${first ? '<em class="pt-f">먼저</em>' : c.st === 'on' ? '<em class="pt-on">해 보는 중</em>' : c.est ? '<em class="ow-b est">어림</em>' : PT_TG[g] ? `<em class="pt-tg">${PT_TG[g]}</em>` : ''}</span><b class="num">${a}</b><small>${b}</small></button>`; };
let ptAt = null;   // 카드를 누른 자리: [무엇을 눌렀나, 그것이 화면 위에서 떨어진 거리]. 뒤로 가면 그 자리로 돌아온다
function openPart(k, sel) {
  if (!pv) { const e = sel && currentTab === '0' ? document.querySelector(sel) : null; ptAt = e ? [sel, e.getBoundingClientRect().top] : null; }
  dropUndone(); pv = k; if (currentTab !== '0') switchTab('0'); renderSummary(); window.scrollTo(0, 0);
}
function closePart() {
  dropUndone(); pv = null; renderSummary(); const at = ptAt, e = at && document.querySelector(at[0]); ptAt = null;
  window.scrollTo(0, e ? Math.max(0, e.getBoundingClientRect().top + window.scrollY - at[1]) : 0);
}

// 이미 일을 그만둔 사람: 월급 이야기를 하지 않음
const quitNow = () => ['retired', 'pension'].includes(picked.answers.stage);
// 함께 하면 하나씩 더한 것보다 길어지는 까닭(셈은 그대로, 글만)
const comboNote = (K) => { const g = PV.list.filter(c => c.st === 'long' && c.gain > 0).reduce((t, c) => t + c.gain, 0); return K.to <= PV.hz && g && K.to - K.from > g ? '<small class="cb-n">함께 하면 하나씩 더한 것보다 더 늘어요</small>' : ''; };
const MON_AVG = '<em class="ez-k">가정</em> 한 달 평균이에요. 나중에 받을 돈도 요즘 돈으로 얼마인지 바꿔 적었어요.';
const whyMore = (...l) => { const t = l.filter(Boolean); return t.length ? `<p class="hu-w">${t.join('<br>')}</p>` : ''; };
// 들어오는 돈이 무엇을 더한 것인지(설02): 그 나이 동안의 한 달 평균, 요즘 돈
const IN_NM = [['wage', '월급'], ['spouseWage', '배우자 월급'], ['np', '국민연금'], ['spouseNp', '배우자 국민연금'], ['survivor', '유족연금'], ['occ', ''], ['occSp', ''], ['basic', '기초연금'], ['privatePension', '연금통장'], ['legacy', '연금보험'], ['housing', '주택연금'], ['rent', '월세']];
function inWhy(w) {
  const l = res.rows.filter(r => !r.part && r.age >= w.from && r.age <= w.to); if (!l.length || w.in < 1) return ''; const inf = 1 + (profile.assume.inflation || 0), Y = nowYear();
  const L = IN_NM.map(([k, n]) => [k === 'occ' ? profile.occ && profile.occ.me ? Occ.PEN[profile.occ.me.kind] : '' : k === 'occSp' ? profile.occ && profile.occ.sp ? '배우자 ' + Occ.PEN[profile.occ.sp.kind] : '' : n, Math.round(l.reduce((t, r) => t + (r[k] || 0) / Math.pow(inf, Math.max(0, r.year - Y)) / 12e4, 0) / l.length)]).filter(x => x[0] && x[1] >= 1), rest = w.in - L.reduce((t, x) => t + x[1], 0);
  if (!L.length) return ''; if (Math.abs(rest) >= 2) L.push([isOwn && survOf() ? '유족연금' : '그 밖', rest]);
  return `<p class="small">들어오는 돈 = ${L.map(([n, v]) => `${n} ${v.toLocaleString('ko-KR')}만`).join(' + ')}</p>`;
}
// 끝까지 남는 까닭(설01): 그만둘 때 모이는 돈
function piled() {
  const R = Number(profile.retire.final.date.slice(0, 4)), r = res.rows.find(x => x.year === R), now = profile.assets + (profile.accounts || []).reduce((t, x) => t + (x.balance || 0), 0); if (!r || R < nowYear() || quitNow()) return '';
  const v = r.endTotal / Math.pow(1 + (profile.assume.inflation || 0), Math.max(0, R - nowYear())); return v > now * 1.15 && v > 1e7 ? `지금부터 버는 돈${profile.retire.final.amount ? '과 퇴직금' : ''}이 쌓여서 ${r.age}세에는 약 ${chunk(v)}(요즘 돈)이 모여요. 그래서 ${PV.hz}세까지 남아요.` : '';
}
// 한 달에 들어오는 돈과 쓰는 돈
function whyMoney() {
  const w = PV.why; if (!w) return ''; const m = Math.max(w.in, w.out, 1), mm = (v) => v.toLocaleString('ko-KR') + '만원', p = (v) => (v / m * 100).toFixed(1);
  const t = PV.none ? w.gap > 0 ? `모은 돈에서 한 달에 <em>${mm(w.gap)}</em>씩 꺼내 써요` : '들어오는 돈이 쓰는 돈보다 많아요' : w.gap > 0 ? `모은 돈이 있는 동안 한 달에 <em>${mm(w.gap)}</em>씩 꺼내 써요` : w.big ? '한 번에 크게 나가는 돈이 있어서예요' : '모아 둔 돈이 쓰는 돈보다 먼저 떨어져요';
  const D = PV.none ? piled() : HelpUI.afterDry(), dry = D ? `<p class="pt-dry">${D}</p>` : '';
  if (w.two) {   // 연금이 나오기 전의 빈 해가 더 힘든 사람: 두 때를 나눠 보임
    const mx = Math.max(...w.two.flatMap(x => [x.in, x.out]), 1), pen = profile.occ && !(profile.np.monthlyAtStart > 0) ? '연금' : '국민연금', L = w.two.map((x, i) => `<div class="pt-gap"><div><b>${i ? `${x.from}세부터` : x.from === x.to ? `${x.from}세` : `${x.from}~${x.to}세`}</b><span>${x.gap > 0 ? `월 <b class="num">${mm(x.gap)}</b>씩 꺼내 써요` : '안 꺼내 써도 돼요'}</span></div><div class="pt-gb"><i style="width:${(Math.min(x.in, x.out) / mx * 100).toFixed(1)}%"></i>${x.gap > 0 ? `<u style="width:${(x.gap / mx * 100).toFixed(1)}%"></u>` : ''}</div><small>${i ? `${pen}을 받아도 ` : `${pen}이 나오기 전이에요. `}들어오는 돈 ${x.in ? mm(x.in) : '0원'}, 쓰는 돈 ${mm(x.out)}</small></div>`).join('');
    return `<div class="card pt-tight${PV.none ? ' ok' : ''}"><h3>${PV.none ? '모은 돈에서 꺼내 써도 끝까지 남아요' : PV.dep < w.two[0].from ? '일을 그만둔 뒤에는 이만큼 모자라요' : `${pen}이 나오기 전 <em>${w.two[0].to - w.two[0].from + 1}년</em>이 가장 힘들어요`}</h3>${dry}${L}${inWhy(w.two[1])}<p class="small">${MON_AVG}</p>${whyMore(HelpUI.livWhy(w.two[1].from, w.two[1].to, w.two[1].out))}</div>`;
  }
  const row = (n, v, c, gap) => `<div class="pt-bar"><span>${n}</span><div><i style="width:${p(v)}%;background:${c}"></i>${gap > 0 ? `<u style="width:${p(gap)}%"></u>` : ''}</div><b class="num">${mm(v)}</b></div>`;
  return `<div class="card pt-tight${PV.none ? ' ok' : ''}"><h3>${t}</h3>${dry}${row('들어오는 돈', w.in, '#0E8A6B', w.gap)}${inWhy(w)}${row('쓰는 돈', w.out, '#7C8796', 0)}<p class="small">${MON_AVG.replace('한 달 평균', `${w.from === w.to ? `${w.from}세` : `${w.from}~${w.to}세`} 한 달 평균`)}</p>${whyMore(HelpUI.livWhy(w.from, w.to, w.out))}</div>`;
}
// 할 일 하나
function mainCard(o) { return `<button class="pt-main" id="${o.id}"><i aria-hidden="true">${o.e}</i><span><em>${o.lab}</em><b>${o.t}</b>${o.s ? `<small>${o.s}</small>` : ''}</span>${o.g ? `<strong class="num ${o.st || ''}">${o.g}</strong>` : ''}<u aria-hidden="true"></u></button>`; }
// 몇 살에 하는 일인지. 한 해 안쪽이면 지금 할 일(프08)
function whenOf(c) { const R = Number(profile.retire.final.date.slice(0, 4)) - F.by, a = { home: c.at, work: c.retired ? null : c.quitAge, sev: R, np: c.more ? c.more.from : c.act }[c.k]; return a && a - (nowYear() - F.by) >= 2 ? a : null; }
const ageTo = (a) => `${Math.min(a, PV.hz)}세`;
function firstCard(c) {
  const [a, b] = tileText(c), T = { living: [`생활비 월 ${man(c.now - c.act)} 줄이기`, `지금 ${man(c.now)} → ${man(c.act)}`], home: c.both ? ['집으로 쓸 돈 늘리기', `작은 집으로 옮기면 ${ageTo(c.to)}, 집에 살면서 주택연금을 받으면 ${ageTo(c.hpTo)}까지 써요`] : c.hp ? [`${c.at}세부터 주택연금 받기`, `집에 그대로 살면서 월 ${man(c.month)}(요즘 물건값으로)`] : ['작은 집으로 옮기기', `${c.at}세에 지금 집의 ${c.size}%짜리로`], work: [`${c.retired ? '앞으로' : '퇴직 뒤'} ${c.years}년, 월 ${man(c.act)} 벌기`, '세금과 보험료를 떼고 쥐는 돈이에요'], np: c.more ? [npNm(c.more)[0], `월 ${man(c.more.month)}씩 ${c.more.years}년 내고 평생 월 ${man(c.more.add)} ${c.more.fill ? '' : '더 '}받기`] : [`${c.occ ? c.name : '국민연금'} ${c.act}세부터 받기`, `지금 계획은 ${c.start}세부터예요`], sev: c.only ? ['정년 뒤 실업급여 신청하기', `${c.ui.days}일 동안 모두 ${man(c.ui.amount)}`] : [`퇴직금 ${c.years}년에 나눠 받기`, '세금과 건강보험료를 덜 내요'], acct: [`연금통장에 ${man(c.add)} 넣기`, `${c.days <= 60 ? '12월 31일까지' : '올해 안에'} 넣으면 내년에 ${manC(backWon(c))} 돌려받아요`] }[c.k], at = whenOf(c);
  const IF = { living: () => '10%쯤 줄이면', home: (c) => c.hp ? '받으면' : '옮기면', work: () => '벌면', np: (c) => c.more ? '더 내면' : '바꾸면', sev: (c) => c.only ? '받으면' : '나눠 받으면', acct: () => '넣으면' };
  return mainCard({ id: 'todoBtn', e: PART[c.k][0], lab: at ? `${at}세에 할 일` : '먼저 할 일', t: T[0], s: c.st === 'long' ? `지금은 ${c.from}세까지, ${c.both ? T[1].replace('까지 써요', '까지') : `${IF[c.k](c)} ${ageTo(c.to)}까지`} 써요`.replace(/써요$/, PV.list.every(x => x.st !== 'long' || (x.gain || 0) <= (c.gain || 0)) ? '써요. 아홉 곳 가운데 돈이 가장 오래 가는 일이에요' : '써요') : T[1], g: c.st === 'long' ? gainS(c) : man(c.k === 'acct' ? backWon(c) : c.won), st: c.st });
}
function renderSummary() {
  computeParts();
  const box = document.getElementById('tab-0'); if (pv && !PV.by_[pv]) pv = null;
  if (pv === 'home' && HomeUI.can(PV.by_.home)) { HomeUI.show(box, PV.by_.home); return; }
  if (pv) { box.innerHTML = partView(PV.by_[pv]); bindPart(PV.by_[pv]); return; }
  const s = F.sum, hz = F.hz, age0 = nowYear() - F.by, a = s.age === null ? hz : s.age, pc = (x) => Math.max(2, Math.min(100, (x - age0) / (hz - age0) * 100)), T = yearTodo();
  const et = s.tight ? null : estTop(), shaky = isOwn && ownB.est.length > 0, C = PV.first;
  const mark = { good: ['좋음', 'ok'], mid: ['보통', 'mid'], warn: ['주의', 'no'] }[PV.mark];
  const goLast = () => s.age === null ? openPart('gift', '#todoBtn') : openPick('hub');
  const M = s.tight ? [mainCard({ id: 'todoBtn', e: '✏️', lab: '이것부터 봐요', t: '버는 돈과 쓰는 돈 다시 보기', s: '쓰는 돈이 버는 돈보다 많아요. 맞게 넣었는지 봐요.' }), () => isOwn ? openMine() : openPick('hub')]
    : C ? [firstCard(C), () => openPart(C.k, '#todoBtn')]
    : et ? [mainCard({ id: 'todoBtn', e: et.icon, lab: '답이 가장 많이 바뀌어요', t: et.k === 'pay' && own.a.job === 'self' ? '버는 돈부터 고르기' : ESTDO[et.k][0], s: ESTDO[et.k][1] }), () => fixNum(et.k)]
    : s.todo === 'irp60' ? [mainCard({ id: 'todoBtn', e: '💼', lab: `받고 ${NUM.T.irpDays}일 안에`, t: '퇴직금을 연금통장으로 옮기기', s: '세금을 미루고, 이미 뗀 세금도 돌려받아요.' }), () => openPart('sev', '#todoBtn')]
    : [mainCard({ id: 'todoBtn', e: s.age === null ? '🎁' : '✏️', lab: '지금 계획도 좋아요', t: s.age === null ? '집과 돈을 물려줄 때 보기' : '내 상황 다시 보기', s: s.age === null ? '남는 돈이 있어서 물려줄 때 세금이 궁금해져요.' : '바꿀 수 있는 것을 하나씩 눌러 봐요.' }), goLast];
  const K = PV.combo, same = PV.list.filter(c => c.st === 'keep' && !toGet(c)), rest = [...PV.list.filter(c => c.st !== 'keep'), ...PV.list.filter(toGet)], cnt = Object.keys(PT_LG).map(k => [k, rest.filter(c => (toGet(c) ? 'get' : c.st) === k).length]).filter(x => x[1]);
  box.innerHTML = `<div class="ez-col pt-col">
    ${FileUI.note()}${FutureUI.note()}${isSample && !hasSrc ? `<div class="card pt-tight pt-smp" data-noasm="1"><h3>지어낸 ${age0}세 사람의 답이에요. 내 답은 아직이에요</h3>${loadDraft() ? '<p class="small">넣던 숫자가 이 폰에 남아 있어요.</p>' : ''}<button class="primary" id="smpGo">${loadDraft() ? '넣던 데부터 이어서 넣기' : '내 숫자 넣기'}</button></div>` : ''}${askB(`${isSample && !hasSrc ? '이 사람 돈' : `${whoPre('내 ')}돈`}, 괜찮을까요?`)}
    <div class="card pt-tight" data-noasm="1"><div class="pt-res"><em class="pt-mk ${mark[1]}">${mark[0]}</em><span>${s.age === null ? '모아 둔 돈이 안 떨어져요' : s.age + 1 >= hz ? `${hz}세에 쓸 돈이 모자라요` : `${s.age + 1}세부터 ${hz}세까지 쓸 돈이 모자라요`}</span></div>
      <h2 class="pt-h h-${mark[1]}">${s.age === null ? `<em>${hz}세</em>까지 ${et ? '남을 것 같아요' : '남아요'}` : `모은 돈을 <em>${shaky ? '약 ' : ''}${s.age}세</em>까지 써요`}</h2>
      ${triedNow() ? `<p class="note warn" style="margin:0"><b>바꿔 본 답이에요.</b> ${esc(origLine())}.</p>` : ''}
      <div class="ez-life" role="img" aria-label="${age0}세부터 ${hz}세 가운데 ${a}세까지"><i style="width:${pc(a)}%"></i></div>
      <div class="ez-ax"><span>지금 ${age0}세</span>${s.age !== null && pc(a) > 30 && pc(a) < 82 ? `<b style="left:${pc(a)}%">${a}세</b>` : ''}<span>${hz}세</span></div>
      ${FutureUI.line(s.age === null ? '' : `${shaky ? '약 ' : ''}${s.age}세`)}${basicLine()}${NextUI.line()}${EstateUI.line()}${NextUI.actRow()}</div>
    ${askB('그럼 뭘 하면 좋아요?')}${M[0]}${et && !s.tight && C ? `<button class="pt-est" id="estOne"><span><b>${et.name}</b>${tail(et.name) ? '은' : '는'} 어림한 값이에요. 진짜 값을 넣으면 답이 가장 많이 맞아져요</span><i aria-hidden="true"></i></button>` : ''}${NextUI.todoLine()}
    ${PV.why ? askB(PV.none ? '왜 괜찮아요?' : `${s.age}세 뒤에는 왜 모자라요?`) + whyMoney() : ''}
    ${MoneyUI.row()}
    <h3 class="ez-h">${whoPre('내 ')}돈, 아홉 가지로 살펴봐요</h3><div class="pt-lg">${cnt.map(([k, n]) => `<span class="${k}"><i aria-hidden="true"></i>${PT_LG[k]} <b>${n}개</b></span>`).join('')}</div>
    <div class="pt-grid">${rest.map(c => ptTile(c, !s.tight && C === c)).join('')}</div>
    ${same.length ? `<div class="card pt-tight" id="ptSame" data-noasm="1"><h3>지금은 바꿀 것 없는 곳 ${same.length}가지</h3><div class="pt-nm">${same.map(c => `<button data-part="${c.k}">${PART[c.k][0]} ${PART[c.k][1]}<small>${tileText(c)[c.k === 'health' && c.month || c.why === 'over' ? 0 : 0]}</small></button>`).join('')}</div></div>` : ''}
    ${K ? `<button class="ez-todo" id="ptAll"><span><span class="ez-lab">「더 오래」 ${K.steps.length}가지를 함께 하면</span><b>${ageB(K.from)} → ${K.to > hz ? `${hz}세까지 남아요` : `${K.to}세까지 써요`}</b>${comboNote(K)}</span><i aria-hidden="true"></i></button>` : ''}
    ${aloneRow()}
    ${s.cashAge ? `<p class="note warn" style="margin:0">연금통장 밖에 있는 바로 쓸 돈은 ${s.cashAge}세에 먼저 떨어져요. 그때부터 연금통장에서 더 꺼내야 해요.</p>` : ''}
    ${tryCard()}${estCard()}
    <details class="card pt-more"><summary>평생 돈의 흐름 더 보기</summary>${MoneyUI.canEdit() ? '' : `<button class="ez-link" id="moneySee">지금 모아 둔 돈 ${profile.assets ? eokMan(profile.assets) : '없음'} <i class="go" aria-hidden="true"></i></button>`}${lifeCards()}</details>
    ${foot('눌러도 진짜 돈은 안 움직여요. 큰돈을 옮기기 전에 세무사에게 확인해요.')}</div>`;
  NextUI.bind(); on('smpGo', () => loadDraft() ? openQ() : openNotice()); on('ptBasic', () => openPart('basic', '#ptBasic')); on('ptAlone', () => openPick('one', 'alone')); on('todoBtn', M[1]); on('estOne', () => fixNum(et.k));
  box.querySelectorAll('[data-part]').forEach(b => b.onclick = () => openPart(b.dataset.part, `[data-part="${b.dataset.part}"]`));
  box.querySelectorAll('[data-est]').forEach(b => b.onclick = () => fixNum(b.dataset.est)); on('estAll', openMine); on('estAsk', () => askSheet());
  FileUI.bind(); FutureUI.bind(); EstateUI.bindLine(); MoneyUI.bindRow(); on('moneySee', () => sheet('지금 모아 둔 돈', moneyCard())); on('ptAll', comboSheet); bindTryCard();
}
const triedNow = () => picked.changed.length > 0 || tryItems.some(i => i.ok) || AllUI.names().length > 0;
// 기초연금은 신청해야 받는데 결론에는 받는 것으로 들어 있음(데13)
function basicLine() { const c = PV.by_.basic, t = (a) => a > PV.hz ? `${PV.hz}세까지` : `${a}세까지`; return c && c.month > 0 && c.dep0 !== undefined && c.dep0 !== PV.dep ? `<button class="fu-line" id="ptBasic"><span>${nowYear() - F.by >= 65 ? '기초연금은 <b>받는 것으로</b> 셈했어요. 안 받고 있으면' : '기초연금은 <b>신청해서 받는 셈</b>이에요. 안 받으면'} <b class="num">${t(c.dep0)}</b></span><i aria-hidden="true"></i></button>` : ''; }
// 부부 가운데 한 사람이 먼저 세상을 떠난 뒤(설13)
const aloneOf = () => { const c = PV.by_.np; return c && (c.alone || []).some(x => x.month > 0) ? c.alone : []; }, aloneTxt = (x) => `${x.who === 'me' ? '내가' : '배우자가'} 먼저면 ${x.who === 'me' ? '배우자는' : '나는'} 월 ${man(x.month)}`;
const aloneRow = () => { const A = aloneOf(); return A.length ? `<button class="card ez-why" id="ptAlone"><span><b>부부 가운데 한 사람이 먼저 세상을 떠나면</b>남은 사람이 받는 연금은 ${A.map(aloneTxt).join(', ')}이에요.</span><span aria-hidden="true">›</span></button>` : ''; };
const ptSteps = (l) => `<div class="pt-steps">${l.map(([n, a, c]) => two(n, ageB(a), (Math.min(a, PV.hz) - PV.age0) / (PV.hz - PV.age0), c, c === '#7C8796' ? 'var(--sub)' : 'var(--okInk)')).join('')}</div>`;
function comboSheet() {
  const K = PV.combo, N1 = { living: '생활비 줄이면', home: PV.by_.home.hp ? '주택연금을 받으면' : '작은 집으로 옮기면', work: '3년 더 일하면', sev: '실업급여를 받으면', np: PV.by_.np.occ ? '연금을 일찍 받으면' : PV.by_.np.more ? '국민연금을 더 내면' : '국민연금 받는 때를 바꾸면' }, sum1 = K.steps.reduce((t, x) => t + (PV.by_[x.k].gain || 0), 0);
  sheet(`함께 바꾸면 ${upTo(K.to)}`, `${asmPill()}${ptSteps([['지금', K.from, '#7C8796'], ...K.steps.map((x, i) => [(i ? '여기에 ' : '') + N1[x.k], x.dep, '#0E8A6B'])])}${K.to - K.from > sum1 ? `<p class="note ok">따로 하면 ${K.steps.map(x => `${PV.by_[x.k].gain}년`).join(', ')}인데 함께 하면 ${K.to - K.from}년이에요. 모은 돈에서 다달이 꺼내는 돈이 줄어들수록, 남은 돈이 버티는 햇수는 훨씬 빨리 늘기 때문이에요.</p>` : ''}<p>위에서부터 하나씩 더해 가며 처음부터 다시 셈한 나이예요. 해 보고 싶은 것은 카드를 하나씩 눌러 켜요.</p>`);
}

// ---------- 카드를 누르면: 지금 상태 → 해 볼 일 → 좋아지는 정도 → 까닭 → 달라지는 때 ----------
const HLINE = (c) => c.st === 'long' ? (c.to > PV.hz ? `${PV.hz}세까지 남게 돼요` : `돈이 ${c.gain}년 더 가요`) : c.st === 'save' ? c.k === 'acct' ? `${man(c.add)} 넣고 ${manC(backWon(c))} 돌려받아요` : `${man(c.won)} 덜 내요` : c.st === 'on' ? '지금 해 보는 중이에요' : c.st === 'more' ? (c.why === 'short' || c.why === 'lack' ? tileText(c)[0] : c.k === 'gift' || c.why === 'take' ? '골라 보면 알 수 있어요' : '더 넣으면 알 수 있어요') : c.k === 'basic' && c.month ? `${c.nowGet ? '지금부터' : c.age + '세부터'} 월 ${man(c.month)}${c.both ? '(부부 합쳐)' : ''} 받아요` : c.k === 'health' && c.month ? `한 달에 ${man(c.month)} 내요` : tileText(c)[0].replace('그대로 좋아요', '지금 그대로 좋아요').replace('그대로 둬요', '지금은 그대로 둬요');
const hasSp = () => profile.spouse ? profile.spouse !== 'none' : true;
// 주택연금을 시작하는 나이마다 견주는 그림
function hpCols(c) {
  const O = c.hpOpt; if (!O || !O.length) return ''; const z = PV.hz, mx = Math.max(...O.map(x => Math.min(x.dep, z))) - PV.age0, me = c.hp ? c.at : c.hpAge;
  return `<div class="card"><h3>${c.hpAge && !(c.hp && c.st === 'long') ? '주택연금을 받는 나이마다' : '주택연금을 받으면'}</h3><div class="pt-cols" role="img" aria-label="${O.map(x => `${x.age}세부터 받으면 ${ageB(x.dep)}`).join(', ')}">${O.map(x => `<div class="${x.age === me ? 'me' : ''}"><b>${ageB(x.dep)}</b><i style="height:${Math.max(6, (Math.min(x.dep, z) - PV.age0) / (mx || 1) * 84).toFixed(0)}px"></i><span>${x.age}세부터</span><small>월 ${man(x.month)}</small></div>`).join('')}</div><p class="small">위의 나이는 돈이 떨어지는 나이, 월 금액은 요즘 물건값에 맞춰 바꾼 돈이에요. 집값이 물가만큼 오른다고 가정했어요.</p></div>`;
}
// 그만둘 때 받을 수 있는 실업급여
function uiCard(c) {
  const u = c.ui; if (!u) return '';
  return `<div class="card"><h3>${c.uiOn ? '실업급여를 넣어 셈했어요' : '실업급여도 받을 수 있어요'}</h3><div class="pt-kv" data-noasm="1"><div><span>하루</span><b class="num">${u.day.toLocaleString('ko-KR')}원</b></div><div><span>받는 날수</span><b class="num">${u.days}일</b></div><div><span>모두</span><b class="num">${man(u.amount)}</b></div></div>
    <p class="small">정년이나 회사 사정으로 그만둘 때만 받아요. 내가 먼저 그만두면 보통 못 받아요. 하루 금액은 물가만큼 오른다고 가정했어요.${c.uiWork ? ' 바로 다시 일하는 계획이라 지금은 안 넣었어요.' : ''}</p>${!c.uiOn && !c.only && !c.uiWork ? `<button class="chip" id="ptUi">실업급여를 넣어 셈해 보기${c.uiTo > c.from || c.uiTo > PV.dep ? ` (${ageB(PV.dep)} → ${ageB(c.uiTo)})` : ''}</button>` : ''}${c.uiOn && c.st !== 'on' ? '<button class="chip" id="ptUiOff">실업급여 빼기</button>' : ''}</div>`;
}
// 바꾸기 전과 뒤의 한 달 건강보험료(설09). 바꾸기 전에 내기 시작하던 해끼리 견줌
function hiWas() { const q = { ...picks }; delete q.kidHi; delete q.kidAge; delete q.keepHi; const r0 = P.run(E, withTries(TaxPensionScenario.apply(baseProfile, q, E, nowYear()).profile).profile, { quiet: true }), a = r0.rows.find(r => !r.wage && !r.part && r.health > 0), b = a && res.rows.find(r => r.year === a.year); return b ? `${a.age}세에 한 달 ${man(a.health / 12)} → ${b.health ? man(b.health / 12) : '0원'}. ` : ''; }
// 지역 건강보험료를 소득 몫과 집 몫으로 나눠 말함(설10). 셈한 식에서 두 금액을 읽음
function hiParts(c) { const r = res.rows.find(x => !x.part && x.age === c.age && x.health > 0), f = r && r.why.health ? r.why.health.formula : '', g = (k) => { const m = f.match(new RegExp(k + '[^\\n]*= 월 ([\\d,]+)원')); return m ? Number(m[1].replace(/,/g, '')) : 0; }, a = g('소득분:'), b = g('재산분:'); if (!(a + b > 0)) return ''; const m = c.month, x = Math.round(m * a / (a + b)); return ` 한 달 ${man(m)} 가운데 ${[a && `연금과 이자 같은 소득 때문에 ${man(x)}`, b && `집이나 보증금 때문에 ${man(m - x)}`].filter(Boolean).join(', ')}이에요.`; }
function partInfo(c) {   // {now, act, gain, why, but, go: [글, 함수], link: [글, 함수], body}
  const z = PV.hz, same = (a) => a > z ? `${z}세까지로 같아요` : `${a}세로 같아요`, year = nowYear(), D = `${year}-12-31`;
  const g = c.st === 'long' || c.st === 'on' ? c.from === c.to ? same(c.to) : `${ageB(c.from)} → ${ageB(c.to)}` : c.to !== undefined ? c.from === c.to ? same(c.to) : `${ageB(c.from)} → ${ageB(c.to)}` : '';
  const pickGo = (t) => [t, () => { picks = { ...picks, ...c.pick }; savePicks(); recompute(); renderAll(); window.scrollTo(0, 0); }];
  const none = '없어요';
  switch (c.k) {
    case 'living': return { now: `월 ${man(c.now)}`, act: c.act ? `월 ${man(c.act)}으로 줄이기` : none, gain: g,
      why: c.act ? `한 달에 ${man(c.now - c.act)}을 덜 꺼내 써서 모아 둔 돈이 더 오래 가요. 올해부터 평생 줄이는 셈이에요.` : c.why === 'fine' ? `지금처럼 써도 ${z}세까지 돈이 안 떨어져요.` : c.why === 'low' ? '이미 적게 쓰고 있어서 더 줄이라고 권하지 않아요.' : '10%를 줄여도 돈이 떨어지는 나이는 같아요.', but: c.act ? '병원비처럼 줄이기 어려운 돈이 늘면 이만큼 못 늘어요.' : '', go: pickGo('줄여서 셈해 보기'), link: ['다른 금액으로 셈해 보기', () => openPick('one', 'living')] };
    case 'home': { const cols = hpCols(c), no = c.hpNo === 'high' ? ` 주택연금은 공시가격이 ${NUM.n('HB_LINE') / 1e8}억원 이하인 집만 돼서 못 들어요.` : '', see = ['주택연금 받는 나이 고르기', () => openPick('one', 'home')];
      if (c.hp) return { now: `집값 ${eokMan(c.now)}`, act: `${c.at}세부터 주택연금 받기`, gain: g, body: cols,
        why: `집을 한국주택금융공사에 맡기고, 그 집에 그대로 살면서 평생 다달이 돈을 받아요. 요즘 물건값으로 월 ${man(c.month)}쯤이에요. 나와 배우자가 모두 떠나면 집을 팔아 그동안 받은 돈을 이자와 함께 갚고, 남으면 가족이 받아요.${c.tie ? c.to > z ? ` ${c.at}세부터 받을 때 ${z}세에 돈이 가장 많이 남아요.` : ` 떨어지는 나이가 같아도 ${c.at}세부터 받으면 그 뒤로 덜 모자라요.` : ''}${!c.down ? '' : c.down.dep < c.to ? ` ${c.down.at}세에 작은 집으로 옮기면 ${ageB(c.down.dep)}라서, 주택연금 쪽이 더 오래 가요.` : ` ${c.down.at}세에 작은 집으로 옮겨도 ${ageB(c.down.dep)}로 같지만, 주택연금은 이사를 안 해도 돼서 먼저 권해요.`}`,
        but: `받는 돈이 평생 그대로라, 물가가 오르면 그 돈으로 살 수 있는 것이 줄어요. 집을 물려줄 몫도 줄어요. 중간에 그만두면 그동안 받은 돈에 이자와 보증료를 더해 한꺼번에 갚아야 해요.${hasSp() ? ' 배우자가 나보다 어리면 더 적게 받아요.' : ''}`,
        go: pickGo(`${c.at}세부터로 셈해 보기`), link: c.down ? ['작은 집으로 옮기면 보기', () => openHouse('down')] : see };
      return c.st === 'more' ? { now: c.why === 'ask' ? '집 이야기를 아직 안 넣었어요' : isOwn && (own.a.big || []).some(b => b.k === 'buy') ? '집 살 돈은 넣었고, 산 뒤의 집은 아직 없어요' : '지금 계획에 집이 없어요', act: isOwn ? '집값 넣기' : '집 골라 보기', why: '집이 있으면 작은 집으로 옮길 때 돈이 얼마나 오래 가는지, 집 세금과 건강보험료가 얼마인지 알 수 있어요.', go: [isOwn ? '집값 넣기' : '집 골라 보기', addHome] }
      : { body: cols, link: c.hpOpt && c.st !== 'on' ? see : null, now: `집값 ${eokMan(c.now)}`, act: c.st === 'long' ? `${c.at}세에 지금 집의 ${c.size}%짜리로 옮기기` : c.st === 'on' ? (c.move === 'sell' ? '팔고 전세로' : '작은 집으로 옮기기') : none, gain: g, why: c.st === 'keep' ? c.why === 'fine' ? `집을 안 옮겨도 ${z}세까지 돈이 남아요.` : `작은 집으로 옮겨도 돈이 떨어지는 나이는 같아요.${no}` : '집을 줄이고 남는 돈을 생활비로 써요. 집 파는 세금과 비용, 새 집을 살 때 드는 돈은 뺐어요.',
        but: c.st === 'keep' ? '' : `집값이 물가만큼 안 오르면 덜 늘어요.${baseProfile.housing ? ' 집을 맡기고 받는 주택연금은 안 받는 것으로 셈했어요.' : ''}`, go: [c.st === 'keep' ? '팔고 전세로 가면 보기' : '옮기는 때와 크기 고르기', () => openHouse(c.st === 'keep' ? 'sell' : c.st === 'on' ? c.move : 'down')] }; }
    case 'work': return { now: c.retired ? '일을 그만뒀어요' : `${c.quitAge}세까지 일할 계획`, act: c.act ? `${c.retired ? '앞으로' : '퇴직 뒤'} ${c.years}년, 월 ${man(c.act)} 벌기` : none, gain: g,
      why: c.act ? '그동안 모아 둔 돈을 덜 꺼내 써요. 직장 건강보험에 들어서 건강보험료도 따로 안 내요. 세금과 보험료를 떼고 손에 쥐는 돈이에요.' : c.why === 'fine' ? `${quitNow() ? '' : '지금 계획대로 일하면, 그만둔 뒤에는 '}더 안 벌어도 ${z}세까지 돈이 남아요.` : c.why === 'old' ? '일흔다섯 살부터는 일을 더 하라고 권하지 않아요.' : '3년 동안 월 100만원을 벌어도 돈이 떨어지는 나이는 같아요.', but: c.act ? '가게나 프리랜서처럼 직장 건강보험이 없는 일이면 세금과 건강보험료를 따로 내서 덜 늘어요.' : '', go: pickGo('넣어서 셈해 보기'), link: c.why === 'old' ? null : ['금액과 햇수를 바꿔 셈해 보기', () => openPick('one', 'work')] };
    case 'sev': { const T = yearTodo(), U = uiCard(c);
      if (c.only) return { now: c.amt ? `퇴직금 ${eokMan(c.amt)}` : '퇴직금이 없는 계획', act: '실업급여 받기', gain: g, body: U, why: '정년이 되거나 회사 사정으로 그만두면, 다시 일할 곳을 찾는 동안 고용보험에서 주는 돈이에요. 세금은 없고, 국민연금을 받고 있어도 안 깎여요.',
        but: '저절로 안 나와요. 그만둔 다음 날부터 1년 안에 고용센터에 신청하고, 일할 곳을 찾고 있다고 정해진 날마다 알려야 해요. 늦게 신청하면 날수가 남아도 못 받아요. 바로 다시 일하면 못 받아요.', go: pickGo('넣어서 셈해 보기') };
      if (!c.amt) return { now: c.why === 'got' ? '일을 그만둔 뒤예요' : '퇴직금이 없는 계획', act: c.why === 'got' ? `받은 지 ${NUM.T.irpDays}일 안이면 연금통장으로 옮기기` : none, why: c.why === 'got' ? T.line : '회사에서 퇴직금을 받을 예정이면 금액을 넣어 주세요.', go: c.why === 'got' ? null : isOwn && own.a.job === 'work' ? ['퇴직금 금액 적기', () => fixNum('sev')] : null };
      return { now: `${eokMan(c.amt)}${c.st === 'on' || c.why === 'irp' ? ', 나눠 받기' : c.way === 'mix' ? ', 대부분 한 번에' : ', 한 번에'}`, act: c.st === 'save' ? `${c.years}년에 나눠 받기` : c.st === 'on' ? '나눠 받기' : none, gain: g,
        body: U + (c.st === 'save' && c.tax > 0 && c.health > 0 ? `<div class="card"><h3>평생 덜 내는 돈 ${man(c.won)}</h3><div class="pt-split"><i style="width:${(c.health / (c.health + c.tax) * 100).toFixed(1)}%"></i></div><div class="legend"><span><i style="background:#2457D6"></i>건강보험료 ${man(c.health)}</span><span><i style="background:#8FAAF0"></i>세금 ${man(c.tax)}</span></div></div>` : ''),
        why: c.st === 'keep' ? c.why === 'irp' ? '이미 연금통장으로 나눠 받는 계획이라 세금을 적게 내요.' : '나눠 받아도 아끼는 돈이 적거나, 돈이 더 일찍 떨어질 수 있어서 안 권해요.' : `회사가 퇴직금을 은행이나 증권사의 연금통장(IRP)에 넣어 주면, 거기서 ${profile.retire.irpYears || NUM.n('RG_IRP_YEARS')}년 동안 다달이 꺼내 써요. 그러면 퇴직금 세금을 나중에 조금씩, 더 적게 내요.${c.st === 'save' && c.health > 0 ? ' 통장 안의 이자는 건강보험료를 매길 때 안 쳐서 건강보험료도 줄어요.' : ''}`,
        but: c.st === 'keep' ? '' : `급하다고 한꺼번에 빼면 아낀 세금을 다시 내요. 급할 때 쓸 돈은 따로 남겨 두세요.${c.basic <= -1e5 ? ` 나눠 받는 돈은 기초연금을 볼 때 소득이라, 평생 받는 기초연금은 ${man(-c.basic)} 줄어요. 그래도 덜 내는 돈이 더 커요.` : ''}`, go: pickGo('나눠 받기로 셈해 보기'), link: cmpKeys().includes('irp') ? ['숫자로 자세히 견줘 보기', () => openTake('lump', 'irp')] : null }; }
    case 'acct': return { now: c.bal ? eokMan(c.bal) : psMixed() ? '앞에서 넣은 모은 돈에 들어 있어요' : '아직 없어요', act: c.st === 'save' ? `${c.days <= 60 ? '12월 31일까지' : '올해 안에'} ${man(c.add)}${c.act > c.add ? ' 더' : ''} 넣기` : c.st === 'on' ? `한 해 ${man(c.act)} 넣기` : c.why === 'take' ? '언제부터 꺼낼지 고르기' : none, gain: g,
      why: c.st === 'save' || c.st === 'on' ? `넣은 돈의 ${p10(BM().rate * (1 + BM().loc))}를 ${isOwn && own.a.job === 'self' ? '다음 해 5월에 세금을 신고할 때' : '다음 해 연말정산 때'} 세금에서 돌려줘요. ${BM().full ? '낸 세금보다 많이는 못 돌려받아요.' : BM().put > 0 ? `낸 세금보다 많이는 못 돌려받아서, 올해는 ${man(BM().put)}까지만 넣는 것이 좋아요. 월급으로 어림한 금액이에요.` : '그런데 올해는 낼 세금이 거의 없어서 돌려받을 것도 거의 없어요.'} 은행에서는 연금저축이나 IRP라고 해요.` : c.why === 'full' ? '한 해에 세금을 돌려받을 수 있는 만큼 다 넣고 있어요.' : c.why === 'notax' ? '넣어도 낸 세금 안에서만 돌려받는데, 올해 낼 세금이 거의 없어서 권하지 않아요.' : c.why === 'take' ? '꺼내기 시작하는 해와 나누는 햇수에 따라 세금이 달라져요. 「연금」에서 견줘 볼 수 있어요.' : c.why === 'late' ? '월급이 끊긴 뒤에는 돌려받을 세금이 적어서 새로 넣으라고 권하지 않아요.' : '연금통장에 넣으면 바로 쓸 돈이 더 일찍 떨어져서 지금은 권하지 않아요.',
      but: c.st === 'save' || c.st === 'on' ? `${NUM.T.age}세 전이나 가입하고 ${NUM.T.open}년 안에 빼면 ${p10(E.pick('PEN_OTHER15', D).rows[0].rate * (1 + E.pick('LOCAL_TAX', D).rows[0].rate))}를 세금으로 떼요. 급히 쓸 돈은 남겨 두세요.` : '', go: c.st === 'save' ? ['넣는 방법 보기', putSheet, 1] : c.why === 'take' ? ['「연금」에서 견줘 보기', () => openTake(null)] : null, link: c.st === 'save' ? ['얼마를 넣을지 연습하기', () => openTake('add', 'add', 'year')] : null };
    case 'health': return { now: c.month ? `${c.age}세부터 ${hasSp() ? '부부 합쳐 ' : ''}월 ${man(c.month)}` : '따로 안 내요', act: c.st === 'on' ? [c.kid && '자녀 건강보험에 오르기', c.keep && '다니던 때 보험료로 내기'].filter(Boolean).join(', ') : c.st === 'save' ? c.via === 'irp' ? '퇴직금을 나눠 받기' : c.via === 'keep' ? '3년까지 다니던 때 보험료로 내기' : '집을 부부 공동명의로 사기' : none, gain: c.st === 'on' ? `${hiWas()}${c.less > 0 ? `평생 ${man(c.less)} 줄어요` : '금액은 같아요'}` : c.st === 'save' ? `평생 ${man(c.won)} 줄어요${c.via === 'irp' ? '(퇴직금 카드의 금액에 들어 있어요)' : ''}` : '',
      why: c.month ? `${REASON(c.reason)}.${hiParts(c)}${c.st === 'save' ? c.via === 'irp' ? ' 연금통장 안의 이자는 안 쳐서 건강보험료가 줄어요.' : c.via === 'keep' ? ' 그만둔 뒤 3년까지는 다니던 때 내던 만큼만 낼 수 있어요. 따로 내는 것보다 싼 해에만 쓴 셈이에요.' : ' 내 몫의 집값이 절반이 되면 건강보험료가 줄어요.' : c.st === 'on' ? c.less > 0 ? '' : kidNo() : ' 지금 넣은 숫자로는 더 줄이는 길을 못 찾았어요.'}` : `${whoHi()} 건강보험에 함께 올라 있어서예요.`, but: c.via === 'keep' || c.keep ? '그만두고 처음 받은 건강보험료 고지서의 내는 날에서 2개월 안에 건강보험공단에 신청해야 해요. 그만두기 전 18개월 가운데 1년 넘게 직장 건강보험에 있던 사람만 돼요.' : c.kid ? '자녀가 회사에 알려서 90일 안에 신고해야 그날부터 올라요. 나나 배우자 소득이 기준을 넘으면 둘 다 빠져요.' : c.via === 'half' ? '배우자가 돈을 안 냈는데 이름만 올리면 그만큼을 준 것으로 볼 수 있어요. 사기 전에 세무사에게 확인해요.' : !c.month ? `한 해 소득이 ${NUM.T.depInc}원을 넘거나 배우자가 일을 그만두면 따로 낼 수 있어요.` : '',
      go: c.via === 'irp' ? ['퇴직금 카드 보기', () => openPart('sev')] : c.via === 'keep' ? pickGo('다니던 때 보험료로 셈해 보기') : null, link: c.month && c.st === 'keep' ? ['자녀가 직장에 다녀요', () => openPick('one', 'health')] : ['해마다 얼마인지 보기', () => switchTab('3')] };
    case 'np': { if (c.occ) { const nowT = c.start === null ? `${c.need}년을 못 채워요` : baseProfile.occ.me.st === 'now' ? `지금 월 ${man(c.month)}` : `${c.start}세부터 월 ${man(c.month)}`, st = baseProfile.occ.me.st, go1 = (l) => [l, () => openPick('one', 'occ')];
      if (c.st === 'long' || c.st === 'on') return { now: c.st === 'on' ? `${c.ref}세부터 받을 수 있어요` : nowT, act: `${c.st === 'long' ? c.act : c.start}세부터 받기`, gain: g, why: `먼저 받아서 모아 둔 돈을 덜 꺼내 써요. 대신 1년 일찍 받을 때마다 평생 ${Occ.EARLY.rate * 100}%씩 적게 받아요.`, but: c.flip ? `${c.flip}세보다 오래 살면, ${c.start}세부터 받는 쪽(지금 계획)이 돈이 덜 모자라요.` : '', go: c.st === 'long' ? pickGo(`${c.act}세부터로 셈해 보기`) : go1('다른 나이도 견줘 보기'), link: c.st === 'long' ? ['다른 나이도 견줘 보기', () => openPick('one', 'occ')] : null };
      return { now: nowT, act: none, why: c.start === null ? `다달이 받으려면 ${c.need}년을 채워야 해요. 국민연금과 기간을 이으면 받을 수도 있으니 공단에 물어봐요.` : st === 'now' ? '이미 받고 있어서 받는 때는 못 바꿔요.' : c.kind === 'mil' ? '군인연금은 전역한 다음부터 나오고, 일찍 받거나 늦게 받는 길이 없어요.' : c.could ? `${c.could}년까지 일찍 받을 수 있지만, 평생 적게 받아서 돈이 더 오래가지 않아요. 늦게 받아서 늘리는 길은 없어요.` : '그만두면 바로 나와서 앞당길 것이 없어요.', go: c.could ? [...go1('일찍 받으면 어떤지 보기'), 2] : null }; }
      if (c.why === 'now' || c.why === 'none') return { now: c.why === 'now' ? '지금 받는 것으로 셈했어요' : '받을 금액이 없어요', act: c.why === 'now' ? none : '예상 금액 넣기', why: c.why === 'now' ? '받을 나이가 되어서 지금 받는 것으로 셈했어요. 아직 신청을 안 했으면 늦게 받을수록 다달이 더 받으니, 국민연금공단(1355)에 두 금액을 물어보고 정해요.' : '국민연금공단에서 「예상연금」을 볼 수 있어요.', go: c.why === 'none' && isOwn ? ['예상 금액 넣기', () => fixNum('np')] : null };
      if (c.why === 'lack') return { now: `${yrW(c.have)}만 낸 것으로 봤어요`, act: '예상 금액 넣기', why: `다달이 받으려면 ${NUM.T.npMin}년을 채워야 해요. 65세가 되기 전까지 내도 ${NUM.T.npMin}년이 안 돼요. 예전에 못 낸 기간이 있으면 한꺼번에 내서 채울 수도 있으니 국민연금공단에 물어봐요.`, but: '10년을 못 채우면 그동안 낸 돈을 이자와 함께 한 번에 돌려받아요. 그 돈은 셈에 안 넣었어요.', go: isOwn ? ['예상 금액 넣기', () => fixNum('np')] : null };
      if (npFill(c) && (c.more ? c.more.fill : true) && (c.why === 'short' || c.st === 'on')) { const x = npFill(c), on1 = c.st === 'on', lp = x.lump; return { now: on1 ? `${x.years}년 더 내서 10년을 채워요` : `${yrW(x.have)}만 내서 다달이 못 받아요`, act: on1 ? npNm(x)[0] : `${x.years}년 더 내서 10년 채우기`, gain: on1 || c.more ? g : x.dep === PV.dep ? same(PV.dep) : `${ageB(PV.dep)} → ${ageB(x.dep)}`,
        why: on1 ? `${x.from}세부터 월 ${man(x.month)}씩 ${x.years}년 내고, ${x.get}세부터 평생 월 ${man(x.add)}을 받는 것으로 셈했어요. 내는 돈은 그해 쓰는 돈에 더했어요. 요즘 물건값에 맞춘 금액이에요.` : npFillWhy(x) + (c.more ? '' : x.dep < PV.dep ? ` 다만 내는 돈이 먼저 나가서 돈이 떨어지는 나이는 ${x.dep}세로 빨라져요. 연금은 그 뒤에도 평생 나와요.` : lp && lp.dep > PV.dep && x.dep > PV.dep ? ` 안 채우고 60세에 한 번에 돌려받아 써도 ${Math.min(lp.dep, z)}세까지 가서 나이로는 비슷해요. 대신 연금은 평생 나와요.` : ' 넣어도 돈이 떨어지는 나이는 같아요. 대신 평생 나오는 돈이 생겨요.'), but: npFillBut(x), go: ['셈해 보기', () => { picks = { ...picks, npKeep: true }; savePicks(); recompute(); renderAll(); window.scrollTo(0, 0); }, c.more ? 1 : 2] }; }
      if (c.more || (c.ing && !c.opt)) { const x = c.more || c.ing[0]; return { now: c.start ? `${c.start}세부터 월 ${man(c.month)}` : '', act: npNm(x)[0], gain: g,
        why: x.who === 'sp' ? `배우자가 소득이 없어도 국민연금에 들 수 있어요. 월 ${man(x.month)}씩 ${x.years}년 내면, 배우자가 연금 받는 나이부터 평생 월 ${man(x.add)}을 받아요. 요즘 물건값에 맞춘 금액이에요.` : `60세가 지나도 연금을 받기 전까지 더 낼 수 있어요. 월 ${man(x.month)}씩 ${x.years}년 내면 평생 월 ${man(x.add)}을 더 받아요. 요즘 물건값에 맞춘 금액이에요.`,
        but: '', go: pickGo('셈해 보기'), link: ['받는 때도 견줘 보기', () => openTake('np', 'np')] }; }
      const O = c.opt, mx = Math.max(...O.map(x => Math.min(x.dep, z))) - PV.age0, far = O.find(x => x.n === 5), zero = O.find(x => x.n === 0), txt = far && zero && c.start === c.ref ? FirstLines.whyNp({ a: c.rows.a, b: c.rows.b, A: zero.dep > z ? null : zero.dep, B: far.dep > z ? null : far.dep, base: c.ref, n: 5, hz: z }) : '';
      return { now: `${c.start}세부터 월 ${man(c.month)}`, act: c.st === 'long' ? `${c.act}세부터 받기` : c.st === 'on' ? c.ing ? c.ing.map(x => npNm(x)[0]).join(', ') : `${c.start}세부터 받기` : none, gain: g,
        body: `<div class="card"><h3>${c.st === 'long' ? '받는 때를 바꾸면' : c.st === 'on' ? '받는 때마다 이렇게 돼요' : O.every(x => x.dep === O[0].dep) ? `받는 때를 바꿔도 ${ageB(O[0].dep)} 그대로예요` : '받는 때를 바꿔도 더 오래 못 써요'}</h3><div class="pt-cols" role="img" aria-label="${O.map(x => `${x.age}세부터 받으면 ${ageB(x.dep)}`).join(', ')}">${O.map(x => `<div class="${x.age === c.start ? 'me' : ''}"><b>${ageB(x.dep)}</b><i style="height:${Math.max(6, (Math.min(x.dep, z) - PV.age0) / (mx || 1) * 84).toFixed(0)}px"></i><span>${x.age}세부터</span><small>월 ${man(x.month)}</small></div>`).join('')}</div><p class="small">위의 나이는 돈이 떨어지는 나이, 월 금액은 요즘 물건값에 맞춰 바꾼 돈이에요.</p>${whyMore(far ? `늦게 받으면 다달이 받는 돈은 늘지만, 기다리는 동안 모은 돈을 더 꺼내 써요. ${c.flip ? `${c.flip}세보다 오래 살면 늦게 받는 쪽이 나아요.` : ''}` : '', HelpUI.npWhy(c))}</div>`,
        why: c.st === 'long' ? c.n < 0 ? `${c.act}세부터 먼저 받아서 모아 둔 돈을 덜 꺼내 써요. 대신 평생 더 적게 받아요.` : `${c.act}세까지 기다리는 대신 평생 더 많이 받아서 더 오래 써요.` : (txt && `${far.age}세까지 늦추면, ${txt}`) || '받는 때를 바꾸면 받는 돈과 모아 둔 돈을 쓰는 속도가 함께 바뀌어요.', but: c.flip ? `${c.flip}세보다 오래 살면, ${c.st === 'long' ? `${c.start}세부터 받는 쪽(지금 계획)` : `${far.age}세부터 받는 쪽`}이 돈이 덜 모자라요.` : '', go: c.st === 'long' ? pickGo(`${c.act}세부터로 셈해 보기`) : ['다른 나이도 견줘 보기', () => openTake('np', cmpKeys().includes('np') ? 'np' : undefined), 2], link: c.st === 'long' ? ['다른 나이도 견줘 보기', () => openTake('np', 'np')] : null }; }
    case 'basic': { const link = [c.why === 'out' ? '공무원연금 이야기 바꾸기' : '공무원연금 같은 연금을 받아요', () => openPick('one', 'basic')];
      if (c.why === 'out') return { now: '기초연금을 뺀 계획', act: '', why: '나나 배우자가 공무원연금, 군인연금, 사학연금, 별정우체국연금을 받으면 기초연금을 못 받아요. 그래서 셈에서 뺐어요.', link };
      const get = c.why !== 'over', noHome = get && PV.homeAsk, cut = [c.both ? `부부가 함께 받으면 각자 ${NUM.T.bpBoth}%를 덜 받아요.` : '', c.npCut ? '국민연금을 많이 받아서 그만큼 덜 받아요.' : '', c.edge ? '기준에 가까워서 조금 덜 받아요.' : ''].filter(Boolean).join(' ');
      const N1 = { np: '국민연금', priv: '연금통장', work: '월급(깎아 준 뒤)', biz: '버는 돈', interest: '이자', homePart: '집', finPart: '모은 돈' }, m = Math.max(c.sum, c.line, 1), bar = (n, v, col) => `<div class="pt-bar"><span>${n}</span><div><i style="width:${(v / m * 100).toFixed(1)}%;background:${col}"></i></div><b class="num">${v ? man(v) : '0원'}</b></div>`, top = Math.max(...c.list.map(x => x.month), 1);
      return { now: get ? `${c.nowGet ? '지금부터' : c.age + '세부터'} 월 ${man(c.month)}${c.top >= c.month + 3e4 ? `, 나중에는 ${man(c.top)}까지` : ''}${c.both ? '(부부 합쳐서)' : ''}` : '지금 계획으로는 못 받아요', act: '', gain: c.dep0 === PV.dep ? same(PV.dep) : `${ageB(c.dep0)} → ${ageB(PV.dep)}`,
        body: `<div class="card pt-tight"><h3>${c.age}세에 이렇게 봐요</h3>${bar(`${whoPre('내 ')}소득`, c.sum, c.sum > c.line ? '#E8772E' : '#0E8A6B')}${bar('기준', c.line, '#7C8796')}<p class="small">${Object.keys(N1).filter(k => c.items[k] >= 1e4).map(k => `${N1[k]} ${man(c.items[k])}`).join(' + ') || '소득으로 보는 돈이 없어요'}. 집과 모은 돈은 일부를 뺀 뒤 한 해 ${NUM.T.bpAsset}%를 소득으로 봐요. 한 달 금액이고, 요즘 물건값에 맞췄어요.</p></div>
          ${get ? `<div class="card"><h3>나이마다 받는 돈</h3><div class="pt-cols" role="img" aria-label="${c.list.map(x => `${x.age}세 ${x.month ? '월 ' + man(x.month) : '못 받아요'}`).join(', ')}">${c.list.map(x => `<div class="${x.month ? 'me' : ''}"><b>${x.month ? man(x.month).replace('원', '') : '0'}</b><i style="width:32px;height:${Math.max(4, x.month / top * 70).toFixed(0)}px"></i><span>${x.age}세</span></div>`).join('')}</div><p class="small">해마다 소득과 재산을 다시 보고 셈해요. 한 달 금액이고, 요즘 물건값에 맞췄어요.</p></div>` : ''}`,
        why: (c.why === 'yes' ? '한 달 소득에 재산을 더해 본 금액이 나라가 정한 기준보다 적어서 받아요.' : c.why === 'later' ? `${NUM.T.bpAge}세에는 소득과 재산이 기준보다 많아요. 모은 돈을 쓰면 재산이 줄고 기준은 해마다 올라서, ${c.age}세부터 받을 수 있어요.` : '한 달 소득에 재산을 더해 본 금액이 나라가 정한 기준보다 많아서예요. 해마다 다시 봐도 100세까지 기준보다 많아요.') + (cut && get ? ' ' + cut : ''),
        but: `${noHome ? '집을 안 넣어서 집이 없는 것으로 봤어요. 집이 있으면 덜 받거나 늦게 받을 수 있어요. ' : ''}${get ? '저절로 안 나와요. 신청해야 받아요. ' : ''}지금 법으로 셈했어요. 소득에 따라 금액을 다르게 주도록 법을 고치는 중이라(26년 12월) 바뀔 수 있어요.`, go: noHome ? ['집값 넣기', addHome] : null, link }; }
    default: return { now: c.st === 'on' ? `자녀에게 ${eokMan(c.act)} 주기` : '아직 안 정했어요', act: c.st === 'on' ? '넣어 본 것 고치기' : '누구에게 언제 줄지 고르기', gain: g, why: c.st === 'on' ? '주는 돈과 증여세를 내 돈에서 뺀 셈이에요.' : '누구에게 얼마를 주는지에 따라 세금이 달라서, 고르기 전에는 권하지 않아요. 미리 주면 내가 쓸 돈이 줄어드는 것도 함께 봐요.', go: ['자녀에게 미리 주면 보기', () => openHouse('gift')], link: ['떠난 뒤에 물려주면 보기', () => openHouse('leave')] };
  }
}
// 강의에서 나온 팁(tips.js): 지금 이 사람에게 해당하는 것만, 접어 둔 채로
const tipCtx = () => { const p = profile, f = p.future || {}, M = BM(), a = picked.answers; return { retired: a.stage === 'retired' || a.stage === 'pension', gross: M.gross || M.biz || 0, self: !!M.biz, age: PV.age0, by: Number(String(p.birth).slice(0, 4)), pays: !!(p.ending && p.ending.monthly > 0), bal: (p.accounts || []).reduce((t, x) => t + (x.balance || 0), 0), sev: ['mid', 'final'].some(k => p.retire[k] && p.retire[k].amount > 0), occ: !!(p.occ && (p.occ.me || p.occ.sp)), occNow: !!(p.occ && [p.occ.me, p.occ.sp].filter(Boolean).every(o => o.st === 'now')), occOnly: !!(p.occ && p.occ.me && !(p.np.monthlyAtStart > 0)), job: !(p.occ && p.occ.me) && (!f.job || f.job === 'work'), work: a.work > 0, couple: p.spouse ? p.spouse !== 'none' : true, rentOn: res.rows.some(r => r.spouseOut || (r.estate && r.estate.taxed && r.rent > 0)), home: !!HP.homeOf(p), full: a.contrib >= M.cap, fin: Math.max(0, ...origRes().rows.map(r => r.finHealth || 0)) }; };
const tipOne = (x) => more(x.t, `<p>${esc(x.b)}</p>${x.id === 'fin' && EstateUI.finSave() >= 1e5 ? `<p class="note ok">이자와 배당을 반씩 나누면 평생 세금과 건강보험료가 약 <b>${man(EstateUI.finSave())}</b> 줄어요. <em class="ez-k">가정</em> 지금은 모두 내 이름으로 셈하고 있어요.</p>` : ''}${x.id === 'order' ? EstateUI.orderBox() : ''}<p class="small">${esc(x.law)}</p>`);
// 지금 맞는 팁 하나만 보이고 나머지는 접음(26.12.27)
function tipsBox(k) { const l = Tips.of(k, tipCtx()); return l.length ? `<div class="card pt-tips" data-noasm="1"><h3>더 알아 두면 좋아요</h3>${tipOne(l[0])}${l.length > 1 ? `<details class="pt-tmore"><summary>${l.length - 1}개 더 보기</summary>${l.slice(1).map(tipOne).join('')}</details>` : ''}</div>` : ''; }
// 국민연금 카드 안: 더 내기를 견줘 주고, 한 사람이 먼저 떠난 뒤를 보여 줌
function npMoreBox(c) {
  const z = PV.hz, row = (t, s, id, b) => `<div class="np-more"><div><b>${t}</b><p class="small">${s}</p></div>${id ? `<button class="chip" id="${id}">${b}</button>` : ''}</div>`, M = (c.moreOpt || []).filter(x => !(c.more && c.more.key === x.key) && !x.fill), A = (c.alone || []).some(x => x.month > 0) ? c.alone : [];
  const more = [...(c.ing || []).map(x => row(npNm(x)[0], `월 ${man(x.month)}씩 ${x.years}년 내고 평생 월 ${man(x.add)}을 ${x.fill ? '' : '더 '}받는 것으로 넣었어요.`, 'npOff_' + x.key, '빼기')),
    ...M.map(x => row(npNm(x)[0], `월 ${man(x.month)}씩 ${x.years}년 내면 평생 월 ${man(x.add)}을 더 받아요. 돈은 ${x.dep > z ? `${z}세까지 남아요` : `${x.dep}세까지 가요`}.${x.extra ? ` 10년을 채우려고 60세가 지나 ${x.extra}년 더 내요.` : ''}`, 'npOn_' + x.key, '셈해 보기'))].join('');
  return (more ? `<details class="card pt-more"><summary><span>더 내면 더 받아요<small>${(c.ing || []).length ? '넣어 보는 중이에요' : M.map(x => `${npNm(x)[0]} 월 +${man(x.add)}`).join(', ')}</small></span></summary>${more}<p class="small">내는 돈은 가장 적은 기준으로 셈했어요. 26년에는 월 ${Math.round(NUM.n('NP_VOL_BASE') * E.pick('NP_CONTRIB', '2026-12-31').rows[0].rate / 1e3) / 10}만원이고 해마다 올라요. 금액은 요즘 물건값에 맞춰 바꾼 돈이에요.</p></details>` : '')
    + (A.length ? `<details class="card pt-more"><summary><span>부부 가운데 한 사람이 먼저 세상을 떠나면<small>남은 사람이 받는 연금: ${A.map(aloneTxt).join(', ')}</small></span></summary>${A.map(x => row(x.who === 'me' ? `내가 ${x.age}세에 먼저 떠나면` : `배우자가 먼저 떠나면(내가 ${x.age}세 때)`, `남은 ${x.who === 'me' ? '배우자의' : '나의'} ${profile.occ ? '연금은' : '국민연금은'} 한 달 ${man(x.month)}이에요. 돈은 내 나이로 ${x.dep > z ? `${z}세까지 남아요` : `${x.dep}세까지 가요`}.`)).join('')}<button class="chip" id="npAlone">때와 생활비를 바꿔 셈해 보기</button></details>` : '');
}
function partView(c) {
  const I = partInfo(c), g = toGet(c), [e, n] = PART[c.k], kv = (a, b) => b ? `<div><span>${a}</span><b class="num">${b}</b></div>` : '', bars = (c.st === 'long' || c.st === 'on') && c.k !== 'np' && c.from !== undefined && c.from !== c.to, can = c.st === 'on' && (c.k !== 'home' || c.hp) ? PT_CTA[c.k] : null, est = c.est && isOwn && ownB.est.find(x => x.k === { work: 'quit', acct: 'ps' }[c.k] || x.k === c.k);
  const go = c.st === 'keep' && I.go && ['living', 'work', 'sev'].includes(c.k) && c.amt !== 0 ? null : I.go;
  return `<div class="ez-col"><div class="hs-back"><button class="pk-x" id="ptBack" aria-label="뒤로">‹</button><h2>${n}</h2></div>
    <div class="pt-ban ${g ? 'get' : c.st}"><i aria-hidden="true">${e}</i><span><small>${g ? '챙길 일, 신청해야 받아요' : c.st === 'keep' || c.why === 'lack' ? '살펴본 결과' : c.why === 'short' && c.st === 'more' ? '더 낼 수 있어요' : PT_ST[c.st]}</small><b>${HLINE(c)}</b></span></div>
    <div class="card pt-kv" data-noasm="1">${kv('지금 상태', I.now)}${kv(c.st === 'on' ? '해 보는 일' : '해 볼 일', I.act)}${kv(c.k === 'health' ? '좋아지는 정도' : c.k === 'basic' ? '기초연금을 더하면' : '돈이 떨어지는 나이', I.gain)}</div>
    ${c.k === 'health' && (c.month || c.keep || c.kid) ? '<p class="note warn" style="margin:0"><b>신청에는 날짜가 있어요.</b> 다니던 때 보험료로 내려면 그만두고 처음 받은 고지서의 내는 날에서 2개월 안에, 배우자나 자녀 보험에 오르려면 그만둔 날부터 90일 안에 신고해요.</p>' : ''}
    ${asmPill()}
    ${est ? `<p class="note warn" style="margin:0">${est.name}${tail(est.name) ? '은' : '는'} ${est.k === 'sev' && isOwn && (own.a.sevNow !== null || own.a.ten !== null) ? own.a.sevNow !== null ? '넣은 「지금까지 쌓인 돈」으로' : '넣은 햇수로' : est.k === 'np' && isOwn && own.a.worked !== null ? '넣은 햇수로' : est.k === 'living' && isOwn && own.a.left !== null ? '넣은 「남는 돈」으로' : '안 넣어서'} 앱이 어림한 값(${esc(est.val)})이에요. 진짜 값을 넣으면 이 말이 바뀔 수 있어요.</p><button class="chip" id="ptEst">${{ quit: '그만두는 나이 고르기', ps: '연금통장에 든 금액 적기', home: '집값 적기' }[est.k] || `${est.name} 금액 적기`}</button>` : ''}
    ${bars ? `<div class="card"><h3>${c.st === 'on' ? '넣기 전과 넣은 뒤' : '지금과 바꾼 뒤'}</h3>${ptSteps([[c.st === 'on' ? '넣기 전' : '지금 계획', c.from, '#7C8796'], [c.st === 'on' ? '넣은 뒤' : '바꾸면', c.to, '#0E8A6B']])}</div>` : ''}${I.body || ''}${c.k === 'np' ? npMoreBox(c) : ''}
    ${askB('왜 그래요?')}<div class="card"><p>${esc(I.why)}</p></div>
    ${I.but ? `${askB(c.k === 'np' ? '언제 달라져요?' : '조심할 건 없어요?')}<div class="card pt-but"><p>${esc(I.but)}</p></div>` : ''}
    ${can ? '<button class="primary ow-c try" id="ptOff">원래대로 되돌리기</button>' : go ? `<button class="primary ow-c${go[2] === 2 || c.st === 'keep' ? ' try' : ''}" id="ptGo">${go[0]}</button>${go[0].includes('셈해 보기') ? '<p class="small" style="text-align:center;margin:-4px 0 0">눌러도 진짜 돈은 안 움직여요. 바로 되돌릴 수 있어요</p>' : ''}` : ''}
    ${I.link && !can ? `<button class="chip" id="ptLink">${I.link[0]}</button>` : ''}
    ${HelpUI.steps(c)}${['sev', 'health', 'work'].includes(c.k) && !quitNow() ? '<button class="chip" id="ptQuit">그만두면 할 일 차례 보기</button>' : ''}${c.k === 'work' && !quitNow() ? '<button class="chip" id="ptAges">몇 살까지 일할지 나란히 보기</button>' : ''}${tipsBox(c.k)}
    <button class="chip" id="ptAllNum">이 숫자 자세히</button>
    ${go && !can && go[0].includes('셈해 보기') ? '' : '<p class="small" style="text-align:center;margin:0">눌러도 진짜 돈은 안 움직여요</p>'}</div>`;
}
// 그만두는 나이마다 돈이 떨어지는 나이(프18). 넣은 숫자는 안 바뀜
function agesSheet() {
  const Y = nowYear(), age0 = Y - F.by, now = Number(profile.retire.final.date.slice(0, 4)) - F.by, D = Number(baseProfile.retire.final.date.slice(0, 4)) - F.by, z = PV.hz;
  const most = (a) => a > D && !isOwn ? 0 : isOwn && picks.quit === undefined ? NextUI.mostOf(AllUI.fromOwn({ ...own.a, quit: a }), picks) : NextUI.mostOf(baseProfile, { ...picks, quit: F.by + a });
  const dep = (a) => { const p = isOwn && picks.quit === undefined ? AllUI.fromOwn({ ...own.a, quit: a }) : null; if (!p && a > D) return undefined; return (p ? P.run(E, withTries(TaxPensionScenario.apply(p, picks, E, Y).profile).profile, { quiet: true }) : P.run(E, withTries(TaxPensionScenario.apply(baseProfile, { ...picks, quit: F.by + a }, E, Y).profile).profile, { quiet: true })).summary.depletionAge; };
  const l = [...new Set([age0, 55, 58, 60, 62, 65, now])].filter(a => a >= age0 && a <= 80).sort((a, b) => a - b).map(a => [a, a === now ? res.summary.depletionAge : dep(a)]).filter(x => x[1] !== undefined);
  sheet('몇 살까지 일하면 얼마나 갈까요?', `${asmPill()}<div>${l.map(([a, d]) => `<div class="fu-row${a === now ? ' on' : ''}"><span><b>${a === age0 ? '올해까지만' : `${a}세까지`} 일하면</b><small>${a === now ? '지금 넣은 계획이에요. ' : ''}${((v) => v > 0 ? `한 달 ${man(v)}까지 쓰면 ${z}세까지 가요` : '')(most(a))}</small></span><strong class="num">${d === null ? `${z}세까지 남아요` : `${d}세까지`}</strong></div>`).join('')}</div><p class="small"><em class="ez-k">가정</em> 한 달 금액은 요즘 돈으로 본 생활비예요. 일찍 그만두면 월급이 끊기고 퇴직금과 국민연금도 줄어드는 것까지 셈했어요. 보기만 하는 표라 넣은 숫자는 안 바뀌어요.</p>${isOwn ? '<button class="chip" id="agFix">내 숫자에서 그만두는 나이 고치기</button>' : ''}`, () => on('agFix', () => { closeSheet(); openSay('mine', 'quit', true); }));
}
function bindPart(c) {
  on('ptQuit', HelpUI.quitSheet); on('ptAges', agesSheet);
  const I = partInfo(c);
  on('ptAllNum', () => HelpUI.num(c, I.gain || HLINE(c)));
  on('ptUiOff', () => { const q = { ...picks }; delete q.leave; picks = q; savePicks(); recompute(); renderAll(); window.scrollTo(0, 0); });
  on('ptUi', () => { picks = { ...picks, leave: 'firm' }; savePicks(); recompute(); renderAll(); window.scrollTo(0, 0); });
  on('ptBack', closePart); on('ptGo', I.go && I.go[1]); on('ptLink', I.link && I.link[1]);
  on('ptOff', () => { const q = { ...picks }; for (const k of Object.keys(PT_CTA[c.k]())) delete q[k]; picks = q; savePicks(); recompute(); renderAll(); window.scrollTo(0, 0); });
  if (c.k === 'np') { const set = (k, v) => { const q = { ...picks }; if (v) q[k] = true; else { delete q[k]; if (k === 'npSp') delete q.npBack; } picks = q; savePicks(); recompute(); renderAll(); window.scrollTo(0, 0); };
    for (const k of ['npSp', 'npKeep']) { on('npOn_' + k, () => set(k, true)); on('npOff_' + k, () => set(k, false)); } on('npAlone', () => openPick('one', 'alone')); }
  EstateUI.bindOrder(); if (c.est && isOwn) on('ptEst', () => fixNum({ work: 'quit', acct: 'ps' }[c.k] || c.k));
}
