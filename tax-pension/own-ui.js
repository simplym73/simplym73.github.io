/* 세금·연금 미리 준비 앱 — 시트가 없는 사람의 화면: 저장 안내, 여섯 질문, 어림한 칸, 내 정보(옮기기·지우기) (26.12.24, 판 1.0)
 * 누르기만 한다. 답은 이 폰(localStorage tp_own)에만 두고 밖으로 보내지 않는다. index.html·easy-ui.js의 함수를 함께 쓴다.
 */
'use strict';
let own = null, ownB = null;                 // own: {a: 답, at: 넣은 날}, ownB: OwnProfile.build 결과
let ownView = '';                            // 지금 열린 화면: notice(저장 안내), q(질문), mine(숫자 고치기)
const whoName = () => ({ mom: '어머니', dad: '아버지' }[own && own.a.who] || '');
const OWN_KEY = 'tp_own', OWN_KEYS = ['tp_own', 'tp_pick_own', 'tp_pick_own_seen', 'tp_try_own'];
const loadOwn = () => { try { const o = JSON.parse(localStorage.getItem(OWN_KEY) || 'null'), a = o && OwnProfile.clean(o.a); return a && OwnProfile.dateOk(o.at) ? { a, at: o.at } : null; } catch (e) { return null; } };
const saveOwn = () => { try { localStorage.setItem(OWN_KEY, JSON.stringify(own)); return true; } catch (e) { return false; } };
const useOwn = () => { ownB = OwnProfile.build(own.a, E, own.at, HP); profile = ownB.profile; assumed = ownB.assumed; why = ownB.why; isSample = false; isOwn = true; srcText = own.a.who === 'try' ? `연습으로 넣은 숫자 · ${dot(own.at)}에 넣음 · 이 폰에만 있어요` : `내가 눌러서 넣은 숫자 · ${dot(own.at)}에 넣음 · 이 폰에만 있어요`; };
// 답을 바꾼 뒤 처음부터 다시 셈함
function ownChanged() { saveOwn(); useOwn(); selectedYear = undefined; taxY = null; calYear = null; planSel = null; baseProfile = profile; baseWhy = why; recompute(); renderAll(); }

// ---------- 넣기 전: 어디에 저장되는지 ----------
const full = (html) => { const el = document.getElementById('own'); el.innerHTML = html; el.classList.remove('hidden'); document.body.style.overflow = 'hidden'; const b = el.querySelector('.pk-body'); if (b) b.scrollTop = 0; return el; };
const closeFull = () => { ownView = ''; document.getElementById('own').classList.add('hidden'); document.body.style.overflow = ''; };
const li4 = (e, a, b) => `<div class="ow-li"><span aria-hidden="true">${e}</span><div><b>${a}</b><small>${b}</small></div></div>`;
function openNotice() {
  ownView = 'notice';
  full(`<div class="pk-head"><button class="pk-x" id="owX" aria-label="닫기">✕</button><b></b><span></span></div><div class="pk-body ow-n"><h2>넣은 숫자는<br><em>이 폰에만</em> 있어요</h2>
    ${li4('🔒', '밖으로 안 보내요', '앱을 만든 사람도 못 봐요.')}${li4('📱', '이 폰을 같이 쓰면 보여요', '폰을 열 수 있는 사람은 앱도 열 수 있어요.')}${li4('📦', '폰을 바꾸면 사라져요', '인터넷 기록을 지워도 사라져요. 「숫자 고치기」에서 파일로 옮길 수 있어요.')}${li4('🗑️', '언제든 모두 지워요', '「숫자 고치기」에서 「모두 지우기」를 누르면 돼요.')}
    <p class="note ok">이름, 전화번호, 주민등록번호, 계좌번호는 묻지 않아요.</p></div>
    <div class="pk-foot"><button class="primary ow-c" id="owOk">알겠어요, 넣을게요</button><button class="ow-t" id="owImp">다른 폰에서 저장한 파일이 있어요</button></div>`);
  on('owX', closeFull); on('owOk', () => openQ()); on('owImp', () => pickFile());
}

// ---------- 여섯 질문 ----------
let Q = null;   // {step, a, dec, one, from}
const W = 10000, chipsOf = { pay: [200, 300, 400, 500, 600, 700], assets: [0, 1000, 3000, 5000, 10000, 20000, 30000, 50000, 100000], living: [150, 200, 250, 300, 350, 400, 450, 500, 600], ps: [0, 1000, 3000, 5000, 10000, 20000] };
const short = (m) => m === 0 ? '없어요' : m >= 10000 ? m / 10000 + '억' : m >= 1000 && m % 1000 === 0 ? m / 1000 + '천만' : m + '만';
const stepOf = (k, v, up) => k === 'endUntil' ? 1 : k === 'pay' || k === 'living' || k === 'endPay' || k === 'pay2' ? 10 * W : k === 'np' ? 5 * W : k === 'price' ? 1000 * W : (up ? v < 5000 * W : v <= 5000 * W) ? 100 * W : 1000 * W;
const isSoft = (k) => !!Q && Q.a.soft.includes(k);
const bigStep = (k, txt, v, lo, hi) => `<div class="ow-big${isSoft(k) ? ' soft' : ''}"><button data-ow="${k}" data-d="-1" aria-label="줄이기" ${v <= lo ? 'disabled' : ''}>−</button><b class="num" aria-live="polite">${txt}</b><button data-ow="${k}" data-d="1" aria-label="늘리기" ${v >= hi ? 'disabled' : ''}>＋</button></div>`;
const grid = (k, v, n = 3) => `<div class="ow-g" style="--n:${n}">${chipsOf[k].map(m => `<button data-owset="${k}" data-v="${m * W}" aria-pressed="${!isSoft(k) && v === m * W}">${short(m)}</button>`).join('')}</div>`;
const segO = (k, v, items) => `<div class="pk-seg" role="group">${items.map(([x, l]) => `<button data-owset="${k}" data-v='${JSON.stringify(x)}' aria-pressed="${v === x}">${l}</button>`).join('')}</div>`;
const optO = (k, x, on, a, b) => `<button class="pk-opt" data-owset="${k}" data-v='${JSON.stringify(x)}' aria-pressed="${on}"><span><b>${a}</b>${b ? `<small>${b}</small>` : ''}</span><i aria-hidden="true"></i></button>`;
const LIMO = { pay: [0, 5000 * W], assets: [0, 1000000 * W], living: [50 * W, 3000 * W], ps: [0, 200000 * W], np: [0, 400 * W], endPay: [10 * W, 1000 * W] };
// 손대지 않은 칸: 앱이 먼저 골라 둔 금액이라고 밝히고, 맞으면 눌러서 내 숫자로
const softBox = (k, txt) => isSoft(k) ? `<div class="note warn ow-soft"><span>앱이 먼저 골라 둔 금액이에요. 그냥 넘어가면 <b>어림</b>으로 셈해요.</span><button class="chip" data-owok="${k}">${txt} 맞아요</button></div>` : '';
const YOUNG = 19;
const QO = [
  (a, w) => ({ t: '누구 숫자를 넣나요?', s: '누르면 바로 다음으로 가요. 한 사람을 골라요.', ok: !!a.who, pick: true, b: [['me', '🙋', '나', ''], ['mom', '👩', '어머니', ''], ['dad', '👨', '아버지', ''], ['try', '✏️', '연습', '지어낸 숫자로 해 봐요']].map(([x, e, l, s]) => `<button class="pk-opt" data-who="${x}" aria-pressed="${!Q.fresh && a.who === x}"><span><b>${e} ${l}</b>${s ? `<small>${s}</small>` : ''}</span><i aria-hidden="true"></i></button>`).join('') }),
  (a, w) => { const Y = nowYear(), dec = Q.dec, age = a.by ? Y - a.by : null, np = a.by ? E.npStartAge(a.by, `${Math.max(a.by + 60, 2026)}-01-01`).age : 0, young = dec !== null && Y - (dec + 9) < YOUNG;
    return { t: w ? `${w}는 몇 년에 태어나셨나요?` : '몇 년에 태어났나요?', s: '두 번만 누르면 돼요.', ok: !!a.by, b: `<h3>몇십 년대</h3><div class="ow-g" style="--n:4">${[1940, 1950, 1960, 1970, 1980, 1990, 2000, 2010].map(d => `<button data-dec="${d}" aria-pressed="${dec === d}">${String(d).slice(2)}년대</button>`).join('')}</div>
      ${dec === null || Y - dec < YOUNG ? '' : `<h3>끝자리</h3><div class="ow-g" style="--n:5">${[...Array(10)].map((_, i) => { const y = dec + i, no = Y - y < YOUNG || Y - y > 85; return `<button data-by="${y}" ${no ? 'disabled' : ''} aria-pressed="${a.by === y}">${i}</button>`; }).join('')}</div>`}
      ${a.by ? `<div class="ow-say"><b class="num">${a.by}년생, ${age}세</b><span>국민연금은 ${np}세부터 받아요.</span></div>` : ''}
      ${young && !a.by ? `<div class="note warn ow-soft"><span><b>${Y - YOUNG}년생까지만 넣을 수 있어요.</b> 월급을 받기 시작한 뒤의 돈을 셈하는 앱이라서예요. 더 어리면 부모님 숫자로 해 보거나 구경해 봐요.</span><button class="chip" id="owPar">부모님 숫자 넣기</button><button class="chip" id="owSee">가짜 숫자로 구경하기</button></div>` : ''}
      ${dec === 1940 && !a.by ? `<p class="small">${Y - 85}년생부터 넣을 수 있어요.</p>` : ''}` }; },
  (a, w) => ({ t: a.job === 'done' ? (w ? `${w}는 일을 그만두셨나요?` : '일을 그만뒀나요?') : w ? `${w}는 한 달에 얼마 버시나요?` : '한 달에 얼마 벌어요?', s: a.job === 'done' ? '월급 없이 모아 둔 돈과 연금으로 셈해요.' : (a.job === 'self' ? '세금과 보험료까지 내고 남는 돈이에요. 달마다 다르면 한 해 평균을 골라요.' : '세금과 보험료를 떼고 통장에 들어오는 돈이에요.') + ' <b>한 사람 것만</b> 넣어요.', ok: a.job === 'done' || a.pay > 0,
    b: segO('job', a.job, [['work', '직장인'], ['self', '가게·프리랜서'], ['done', '퇴직했어요']]) + (a.job === 'done' ? '<p class="note">퇴직금을 이미 받았으면 다음 질문의 모아 둔 돈에 넣어 주세요.</p>' : bigStep('pay', eokMan(a.pay), a.pay, ...LIMO.pay) + softBox('pay', eokMan(a.pay) + '이') + (a.pay > 0 ? '' : '<p class="note warn">0원이면 셈할 수 없어요. 일을 그만뒀으면 위에서 「퇴직했어요」를 눌러요.</p>') + grid('pay', a.pay)
      + '<p class="small">부부가 함께 벌면 배우자 월급은 결과를 본 뒤 「배우자」 칸에 넣어요.</p>'
      + `<h3>세금 떼기 전 ${a.job === 'self' ? '한 해 소득' : '연봉'}은 5,500만원보다 많나요?</h3>` + segO('high', a.high, [[true, '많아요'], [false, '아니요'], [null, '몰라요']]) + '<p class="small">위의 월급과 다른 금액이에요. 회사와 약속한 한 해 금액을 봐요. 모르면 「몰라요」로 두면 돼요.</p>') }),
  (a, w) => ({ t: w ? `${w} 댁이 모아 둔 돈은 얼마예요?` : '모아 둔 돈은 얼마예요?', s: '예금, 주식, 펀드를 더해요. 부부가 함께 쓰면 두 사람 것을 더해요.', ok: true, b: bigStep('assets', eokMan(a.assets), a.assets, ...LIMO.assets) + softBox('assets', eokMan(a.assets) + '이') + grid('assets', a.assets)
    + '<div class="pk-in"><b>이건 이렇게 해요</b><ul class="ez-ul"><li><b>집, 연금통장:</b> 여기서는 빼요. 따로 물어봐요.</li><li><b>전세보증금:</b> 이사해서 돌려받아 쓸 돈일 때만 넣어요.</li><li><b>다달이 갚는 빚:</b> 빼지 말고 그대로 둬요. 다음 질문에서 물어봐요.</li><li><b>한 번에 갚을 빚:</b> 그만큼 빼고 골라요.</li></ul></div>' }),
  (a, w) => { const Y = nowYear(), on = a.endPay !== null;
    return { t: w ? `${w} 댁은 한 달에 얼마 쓰나요?` : '한 달에 얼마 써요?', s: '집 전체가 쓰는 돈이에요. 월세, 관리비, 보험료도 넣어요.', ok: true, b: bigStep('living', eokMan(a.living), a.living, ...LIMO.living) + softBox('living', eokMan(a.living) + '이') + grid('living', a.living)
      + (a.job !== 'done' && !isSoft('living') && a.living + (a.endPay || 0) > a.pay ? '<p class="note warn">한 사람 월급보다 많이 써요. 맞으면 그대로 두세요. 모자란 만큼 모아 둔 돈에서 빠져요.</p>' : '')
      + `<h3>몇 년 뒤에 끝나는 돈도 있나요?</h3><p class="small">다달이 갚는 대출, 아이 학원비예요. 위의 생활비에는 넣지 말고 여기에 넣어요.</p>` + segO('endPay', on, [[false, '없어요'], [true, '있어요']])
      + (on ? `<h3>한 달에</h3>${bigStep('endPay', eokMan(a.endPay), a.endPay, ...LIMO.endPay)}<h3>언제까지</h3>${bigStep('endUntil', `${a.endUntil}년까지`, a.endUntil, Y, Y + 40)}` : '')
      + `<p class="small">퇴직한 뒤에는 생활비를 ${OwnProfile.RULE.less * 100}% 덜 쓴다고 가정해요.</p>` }; },
  (a, w) => { const g = OwnProfile.guess({ ...a, ps: a.ps || 0 }, E, localDay()), getting = g.age >= 60;
    return { t: w ? `${w}는 연금을 얼마나 받으세요?` : '연금은 얼마나 받아요?', s: '몰라도 괜찮아요. 어림해 드려요.', ok: true, b: `<h3>국민연금</h3>${optO('np', null, a.np === null, '몰라요, 어림해 주세요', `${a.job === 'done' ? '나이로' : '월급과 나이로'} 셈하면 한 달 ${man(g.np)}쯤`)}${optO('np', a.np || g.np || 1000000, !!a.np, getting ? '받고 있거나 금액을 알아요' : '알아요, 직접 고를게요', '국민연금공단 「예상연금」에서 지금 돈 기준 금액을 골라요')}${a.np ? bigStep('np', '월 ' + man(a.np), a.np, ...LIMO.np) : ''}${optO('np', 0, a.np === 0, '없어요', '')}
      <h3>연금통장에 든 돈</h3><p class="small">나이 들어 연금으로 받으려고 따로 모으는 통장이에요. 은행에서는 연금저축이나 IRP라고 해요.</p>${bigStep('ps', a.ps ? eokMan(a.ps) : '없어요', a.ps, ...LIMO.ps)}${softBox('ps', a.ps ? eokMan(a.ps) + '이' : '없는 것이')}${grid('ps', a.ps)}<p class="note warn">공무원연금, 사학연금, 연금보험은 아직 못 넣어요.</p>` }; },
];
const QN = QO.length, STEPKEY = [null, null, 'pay', 'assets', 'living', 'ps'];
// 넣던 답은 이 창을 닫을 때까지 남김(뒤로 가기나 새로 고침으로 사라지지 않게)
const DRAFT = 'tp_draft', dropDraft = () => { try { sessionStorage.removeItem(DRAFT); } catch (e) {} };
function loadDraft() { try { const d = JSON.parse(sessionStorage.getItem(DRAFT) || 'null'); if (!d || !d.a || !Number.isInteger(d.step) || d.step < 0 || d.step >= QN) return null;
  const a = OwnProfile.clean({ ...d.a, by: d.a.by || 1970 }); return a ? { a: { ...a, by: d.a.by ? a.by : null }, step: d.a.by ? d.step : Math.min(d.step, 1), fresh: d.fresh === true } : null; } catch (e) { return null; } }
function openQ(step = 0, one = false, from = '') {
  const d = !own && !one ? loadDraft() : null, a = d ? d.a : { ...OwnProfile.START, soft: [...OwnProfile.SOFT], ...(own ? own.a : {}) };
  Q = { step: d ? d.step : step, one, from, a, dec: a.by ? Math.floor(a.by / 10) * 10 : null, fresh: d ? d.fresh : !own }; drawQ();
}
function ownDepth() { return ownView === 'q' ? (Q.one ? (Q.from === 'mine' ? 2 : 1) : (own ? 1 : 2) + Q.step) : 1; }
function ownBack() {
  if (ownView !== 'q') return closeFull();
  if (Q.one) return Q.from === 'mine' ? openMine() : closeFull();
  if (Q.step === 0) return own ? closeFull() : openNotice();
  Q.step--; drawQ();
}
function drawQ(keep) {
  ownView = 'q';
  const w = { mom: '어머니', dad: '아버지' }[Q.a.who] || '', s = QO[Q.step](Q.a, w), el0 = document.getElementById('own'), top = keep && el0.querySelector('.pk-body') ? el0.querySelector('.pk-body').scrollTop : 0;
  const k0 = STEPKEY[Q.step], soft = k0 && isSoft(k0) && !(k0 === 'pay' && Q.a.job === 'done');
  if (!own && !Q.one) try { sessionStorage.setItem(DRAFT, JSON.stringify({ a: Q.a, step: Q.step, fresh: Q.fresh })); } catch (e) {}
  const el = full(`<div class="pk-head"><button class="pk-x" id="owBack" aria-label="뒤로">‹</button><b>${Q.one ? '고치기' : `${Q.step + 1} / ${QN}`}</b><span></span></div>${Q.one ? '' : `<div class="pk-prog"><i style="width:${(Q.step + 1) / QN * 100}%"></i></div>`}
    <div class="pk-body"><h2 tabindex="-1">${s.t}</h2><p class="small">${s.s}</p>${s.b}</div>${s.pick ? '' : `<div class="pk-foot"><button class="primary ow-c" id="owNext" ${s.ok ? '' : 'disabled'}>${Q.one ? '다 골랐어요' : Q.step === QN - 1 ? '결과 보기' : soft ? '어림으로 두고 다음' : '다음'}</button></div>`}`);
  el.querySelector('.pk-body').scrollTop = top;
  const set = (k, v) => { Q.a[k] = v; Q.a.soft = Q.a.soft.filter(x => x !== k); drawQ(true); };
  el.querySelectorAll('[data-who]').forEach(b => b.onclick = () => { Q.a.who = b.dataset.who; Q.fresh = false; if (Q.one) return finishQ(); Q.step = 1; drawQ(); });
  el.querySelectorAll('[data-dec]').forEach(b => b.onclick = () => { Q.dec = Number(b.dataset.dec); if (Q.a.by && Math.floor(Q.a.by / 10) * 10 !== Q.dec) Q.a.by = null; drawQ(true); });
  el.querySelectorAll('[data-by]').forEach(b => b.onclick = () => set('by', Number(b.dataset.by)));
  el.querySelectorAll('[data-owok]').forEach(b => b.onclick = () => set(b.dataset.owok, Q.a[b.dataset.owok]));
  el.querySelectorAll('[data-owset]').forEach(b => b.onclick = () => { const k = b.dataset.owset, v = JSON.parse(b.dataset.v); if (k !== 'endPay') return set(k, v); Q.a.endPay = v ? Q.a.endPay || 500000 : null; Q.a.endUntil = v ? Q.a.endUntil || nowYear() + 10 : null; drawQ(true); });
  el.querySelectorAll('[data-ow]').forEach(b => b.onclick = () => { const k = b.dataset.ow, up = b.dataset.d === '1', v = Q.a[k], st = stepOf(k, v, up), lim = k === 'endUntil' ? [nowYear(), nowYear() + 40] : LIMO[k]; set(k, Math.max(lim[0], Math.min(lim[1], up ? (Math.floor(v / st) + 1) * st : (Math.ceil(v / st) - 1) * st))); });
  on('owPar', () => { Q.step = 0; Q.dec = null; Q.fresh = true; drawQ(); }); on('owSee', () => { closeFull(); if (own) return; dropDraft(); switchTab('0'); });
  on('owBack', ownBack);
  on('owNext', () => { if (!s.ok) return; if (!Q.one && Q.step < QN - 1) { Q.step++; return drawQ(); } finishQ(); });
}
function finishQ() {
  const first = !own; own = { a: OwnProfile.clean(Q.a), at: localDay() }; dropDraft(); try { sessionStorage.removeItem('tp_sample'); } catch (e) {}
  if (first) { picks = {}; tries = []; }
  ls.set('tp_intro', '1'); const ok = saveOwn(); if (first && isOwn === false) { isOwn = true; isSample = false; loadPicks(); }
  ownChanged(); closeFull(); switchTab('0'); if (!ok) sheet('이 폰에 저장하지 못했어요', '<p>지금은 볼 수 있지만 앱을 닫으면 사라져요. 인터넷 창이 「비공개」인지 봐 주세요.</p>');
}

// ---------- 결과: 어림한 칸 ----------
// 어림이 틀리면 답이 얼마나 바뀌는지: 칸마다 있을 법한 다른 값으로 다시 셈함
function estEffect(k) {
  const a = own.a, g = ownB.guess, r10 = (v) => Math.round(v / 1e5) * 1e5, alt = { sev: { sev: 0 }, quit: { quit: Math.max(g.age, g.quit - 3) }, np: { np: Math.round((a.np ?? g.np) * 0.75 / 5e4) * 5e4 }, pay: { pay: Math.max(1e5, r10(a.pay * 0.8)) }, assets: a.assets ? { assets: 0 } : null, living: { living: r10(a.living * 1.2) } }[k]; if (!alt) return null;
  const q = OwnProfile.build({ ...a, ...alt }, E, own.at, HP).profile, hz = 100, dep = (p) => P.run(E, withTries(TaxPensionScenario.apply(p, picks, E, nowYear()).profile).profile, { quiet: true }).summary.depletionAge;
  const v = dep(q), now = res.summary.depletionAge, t = v === null ? `${hz}세까지 남아요` : `${v}세까지`, even = v === null;
  const c = { sev: ['한 푼도 없으면', '한 푼도 없어도'], assets: ['하나도 없으면', '하나도 없어도'], quit: [`${alt.quit}세면`, `${alt.quit}세여도`], np: [`월 ${man(alt.np)}이면`, `월 ${man(alt.np)}이어도`], pay: [`월 ${man(alt.pay)}이면`, `월 ${man(alt.pay)}이어도`], living: [`월 ${man(alt.living)}이면`, `월 ${man(alt.living)}이어도`] }[k];
  return { v, diff: Math.abs((v ?? hz + 1) - (now ?? hz + 1)), text: `${c[even ? 1 : 0]} ${t}` };
}
let estKey = '', estList = [];
function ests() { const key = JSON.stringify([own, picks, tries]); if (key !== estKey) { estKey = key; estList = ownB.est.map(e => ({ ...e, ...(estEffect(e.k) || { diff: 0, text: e.how }) })).sort((x, y) => y.diff - x.diff); } return estList; }
const estTop = () => { if (!isOwn) return null; const l = ests().filter(e => e.diff >= 1); return l[0] || null; };
const ESTDO = { sev: ['퇴직금부터 확인하기', '회사 인사 담당자에게 예상 퇴직금을 물어봐요.'], quit: ['그만두는 때부터 정하기', '몇 살까지 일할지에 따라 가장 많이 바뀌어요.'], np: ['국민연금부터 확인하기', '국민연금공단에서 「예상연금」을 볼 수 있어요.'],
  pay: ['월급부터 고르기', '통장에 들어오는 돈을 골라요.'], assets: ['모아 둔 돈부터 고르기', '예금, 주식, 펀드를 더한 돈이에요.'], living: ['생활비부터 고르기', '집 전체가 한 달에 쓰는 돈이에요.'] };
const QI = { who: 0, by: 1, pay: 2, assets: 3, living: 4, ps: 5 };
const fixNum = (k, from) => k in QI ? openQ(QI[k], true, from) : editEst(k);   // 질문에 있던 칸은 그 질문으로, 나머지는 작은 창으로
function estCard() {
  if (!isOwn) return ''; const l = ests(), N = 4;
  return l.length ? `<div class="card"><h3>안 넣어서 앱이 어림한 칸</h3><p class="small" style="margin-top:-8px">진짜 값을 넣으면 답이 더 맞아요</p>${l.slice(0, N).map(e => `<button class="ow-e" data-est="${e.k}"><span aria-hidden="true">${e.icon}</span><span><b>${e.name} <em class="ow-b est">어림</em></b><small>${esc(e.text)}</small></span><b class="num">${esc(e.val)}</b><i aria-hidden="true"></i></button>`).join('')}${l.length > N ? `<button class="chip" id="estAll">어림한 칸 ${l.length}개 모두 보기</button>` : ''}</div>` : '';
}
// 어림한 칸 하나를 눌러서 진짜 값으로
function editEst(k) {
  const a = own.a, g = ownB.guess, Y = nowYear(); let v = a[k] ?? { sev: g.sev, quit: g.quit, np: g.np, spouse: 'none', home: 0 }[k], until = a.spouseUntil ?? a.by + 65, pay2 = a.spousePay || 0;
  const T = { sev: '퇴직금은 얼마쯤 받나요?', quit: '몇 살까지 일할 생각인가요?', np: '국민연금은 한 달에 얼마인가요?', spouse: '배우자가 있나요?', home: '내 집이 있나요?' }[k];
  const draw = () => {
    const b = { sev: () => bigStep('v', v ? eokMan(v) : '없어요', v, 0, 1e10) + '<p class="small">세금 떼기 전 금액이에요. 회사 인사 담당자에게 예상 퇴직금을 물어봐요.</p>',
      quit: () => bigStep('v', `${v}세 (${a.by + v}년)`, v, Math.max(40, g.age), 80), np: () => bigStep('v', v ? '월 ' + man(v) : '없어요', v, 0, 4e6) + '<p class="small">국민연금공단 누리집이나 앱의 「예상연금」에서 지금 돈 기준(현재가치) 금액을 골라요.</p>',
      spouse: () => [['none', '없어요', ''], ['work', '있어요 · 직장에 다녀요', '퇴직한 뒤 배우자 건강보험에 함께 오를 수 있어요'], ['dep', '있어요 · 내 건강보험에 올라 있어요', ''], ['regional', '있어요 · 건강보험료를 따로 내요', '']].map(([x, l, s]) => optO('v', x, v === x, l, s)).join('') + (v === 'work' ? `<h3>배우자 월급은요?</h3><p class="small">세금과 보험료를 떼고 통장에 들어오는 돈이에요.</p>${bigStep('pay2', pay2 ? '월 ' + man(pay2) : '안 넣었어요', pay2, 0, 5e7)}<h3>배우자는 언제까지 다니나요?</h3>${bigStep('until', `${until}년까지`, until, Y, Y + 40)}<p class="small">배우자의 퇴직금과 국민연금은 아직 못 넣어요.</p>` : ''),
      home: () => segO('v', v > 0, [[false, '없어요'], [true, '있어요']]) + (v > 0 ? bigStep('v', eokMan(v), v, 5e7, 1e10) + '<p class="small">지금 팔면 받을 값이에요. 갚을 집 대출은 아직 못 셈해요.</p>' : '') }[k]();
    const e = ownB.est.find(x => x.k === k);
    sheet(T, `${e ? `<p class="note warn"><b>${k === 'home' ? '지금은 집이 없는 것으로 셈했어요.' : k === 'spouse' ? '지금은 배우자가 없는 것으로 셈했어요.' : `지금은 어림값 ${esc(e.val)}이에요.`}</b><br>${esc(e.how)}.</p>` : ''}<div class="ow-ed">${b}</div><button class="primary ow-c" id="owSet">이 값으로 넣기</button>${a[k] !== null ? '<button class="chip" id="owGuess">모르겠어요, 다시 어림해 주세요</button>' : ''}`, (d) => {
      d.querySelectorAll('[data-owset]').forEach(x => x.onclick = () => { const n = JSON.parse(x.dataset.v); v = k === 'home' ? (n ? (v > 0 ? v : 5e8) : 0) : n; draw(); });
      d.querySelectorAll('[data-ow]').forEach(x => x.onclick = () => { const up = x.dataset.d === '1', s = up ? 1 : -1; if (x.dataset.ow === 'until') until = Math.max(Y, until + s); else if (x.dataset.ow === 'pay2') pay2 = Math.max(0, pay2 || !up ? pay2 + s * 1e5 : 2e6); else if (k === 'quit') v += s; else { const st = k === 'np' ? 5e4 : k === 'home' ? 1e7 : 5e6; v = Math.max(k === 'home' ? 5e7 : 0, up ? (Math.floor(v / st) + 1) * st : (Math.ceil(v / st) - 1) * st); } draw(); });
      on('owSet', () => { own.a = { ...a, [k]: v, ...(k === 'spouse' ? { spouseUntil: v === 'work' ? until : null, spousePay: v === 'work' && pay2 ? pay2 : null } : {}) }; closeSheet(); after(); }); on('owGuess', () => { own.a = { ...a, [k]: null, ...(k === 'spouse' ? { spousePay: null, spouseUntil: null } : {}) }; closeSheet(); after(); });
    });
  };
  const after = () => { ownChanged(); if (k === 'home' && currentTab === '4') renderHouse(); if (!document.getElementById('own').classList.contains('hidden')) openMine(); };
  draw();
}

// ---------- 숫자 고치기: 지금 숫자(보기, 고치기, 옮기기, 지우기)와 「이렇게 해 보면」 ----------
const mineSeg = (now) => `<div class="pk-seg" role="group" aria-label="무엇을 고칠까요"><button aria-pressed="${now}" ${now ? '' : 'data-act="mine"'}>지금 숫자</button><button aria-pressed="${!now}" ${now ? 'id="owWhat"' : ''}>이렇게 해 보면</button></div>`;
function openMine() {
  ownView = 'mine'; Q = null;
  const kv = (k, n, v, me) => `<button class="ow-kv" data-mine="${k}"><span>${n}</span><b class="num">${esc(v)}</b><em class="ow-b ${me ? 'me' : 'est'}">${me ? '내가 넣음' : '어림'}</em></button>`, li = (id, e, a, b, red) => `<button class="ow-e" id="${id}"><span aria-hidden="true">${e}</span><span><b${red ? ' style="color:var(--red)"' : ''}>${a}</b><small>${b}</small></span><i aria-hidden="true"></i></button>`;
  full(`<div class="pk-head"><button class="pk-x" id="owX" aria-label="닫기">✕</button><b>숫자 고치기</b><span></span></div><div class="pk-body">
    ${mineSeg(true)}<p class="note ok">🔒 이 폰에만 있어요. 밖으로 안 보내요.</p>
    <div class="card"><p class="small">누르면 고칠 수 있어요. ${dot(own.at)}에 넣은 값이에요.</p><div>${kv('who', '누구 숫자', { me: '나', mom: '어머니', dad: '아버지', try: '연습' }[own.a.who], true)}${ownB.mine.map(m => kv(m.k, m.name, m.val, true)).join('')}${ownB.est.map(m => kv(m.k, m.name, m.val, false)).join('')}</div>
      <p class="small"><b>어림</b>은 안 넣었거나 그냥 넘어가서 앱이 채운 값이에요. 진짜 값을 넣으면 없어져요. 물가나 수익률처럼 아무도 모르는 앞날은 <b>가정</b>이라고 따로 적어요.</p><button class="chip" id="owAsm">가정 보기</button></div>
    <div class="card"><div>${li('owExp', '📦', '파일로 옮기기', '폰을 바꾸기 전에 저장해요')}${li('owImp', '📱', '파일에서 가져오기', '새 폰에서 눌러요')}${li('owDel', '🗑️', '모두 지우기', '이 폰에서 한 번에 지워요', true)}</div></div></div>`);
  document.querySelectorAll('[data-mine]').forEach(b => b.onclick = () => { fixNum(b.dataset.mine, 'mine'); });
  on('owX', closeFull); on('owWhat', () => { closeFull(); openPick('hub'); }); on('owAsm', assumeSheet); on('owExp', exportSheet); on('owImp', () => pickFile()); on('owDel', wipeSheet);
}
function exportSheet() {
  sheet('이 파일에는 내 재산이 들어 있어요', `<p class="note bad"><b>남에게 보내면 그 사람도 다 봐요.</b><br>단톡방이나 메일에 올리지 마세요.</p><h3>파일에 든 것</h3><p>태어난 해, 월급, 모아 둔 돈, 생활비, 연금, 바꿔 본 계획</p><h3>옮기는 법</h3><ol><li>아래 단추로 파일을 저장해요.</li><li>새 폰에서 이 앱을 열고 「파일에서 가져오기」를 눌러요.</li><li>다 옮겼으면 파일을 지워요.</li></ol><button class="primary ow-c" id="owSave">내 폰에 저장하기</button>`, () => on('owSave', () => {
    const u = URL.createObjectURL(new Blob([OwnProfile.toFile(own, picks, tries, localDay())], { type: 'application/json' })), l = document.createElement('a'); l.href = u; l.download = `세금연금_내정보_${localDay()}.json`; document.body.appendChild(l); l.click(); l.remove(); setTimeout(() => URL.revokeObjectURL(u), 1000);
    sheet('파일을 저장했어요', '<p>폰의 「다운로드」 폴더에서 찾아봐요. 안 보이면 크롬 같은 인터넷 앱에서 이 앱을 열고 다시 눌러 주세요.</p>'); }));
}
function pickFile() { const i = document.createElement('input'); i.type = 'file'; i.accept = '.json,application/json'; i.id = 'owFile'; i.style.display = 'none'; document.body.appendChild(i);
  i.onchange = async () => { const f = i.files && i.files[0]; i.remove(); if (!f) return; if (f.size > 100000) return importText(''); importText(await f.text()); }; i.click(); }
function importText(text) {
  const r = OwnProfile.fromFile(text, TaxPensionScenario.GROUP, Object.keys(TRY)); if (r.error) return sheet('가져오지 못했어요', `<p>${r.error}</p>`);
  const put = () => { own = r.own; isOwn = true; isSample = false; picks = r.picks; tries = r.tries; ls.set('tp_intro', '1'); try { sessionStorage.removeItem('tp_sample'); } catch (e) {} savePicks(); saveTries(); ownChanged(); closeSheet(); closeFull(); switchTab('0'); };
  sheet('이 파일을 가져올까요?', `<p>${r.savedAt ? dot(r.savedAt) + '에 저장한 파일이에요. ' : ''}${r.own.a.by}년생의 숫자가 들어 있어요.</p>${own ? '<p class="note warn">지금 이 폰에 있는 내 숫자는 이 파일의 숫자로 바뀌어요.</p>' : ''}<button class="primary ow-c" id="owPut">가져오기</button>`, () => on('owPut', put));
}
function wipeSheet() {
  sheet('모두 지울까요?', '<p>넣은 숫자와 바꿔 본 계획이 이 폰에서 사라져요. 되돌릴 수 없어요.</p><p class="note warn">따로 저장한 파일은 안 지워져요. 그 파일은 직접 지워 주세요.</p><button class="primary ow-c" id="owWipe" style="background:#B42318">모두 지우기</button><button class="chip" id="owFirst">먼저 파일로 저장하기</button>', () => { on('owFirst', exportSheet); on('owWipe', () => { wipeAll(); location.reload(); }); });
}
// 이 앱이 이 폰에 남긴 것을 모두 지움. 시트 연결(tp_src)이 있는 폰에서는 연결을 남김
function wipeAll() { try { for (const k of Object.keys(localStorage)) if (/^tp_/.test(k) && k !== 'tp_src') localStorage.removeItem(k); sessionStorage.removeItem('tp_sample'); dropDraft(); } catch (e) {} }
