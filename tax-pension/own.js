/* 세금·연금 미리 준비 앱 — 시트가 없는 사람이 눌러서 넣은 답 → 계산 입력(profile) (26.12.26, 판 1.9)
 * - 답(ans)은 이 폰(localStorage tp_own)에만 둔다. 이 파일은 아무 데도 보내지 않는다.
 * - 안 넣은 칸은 「어림」으로 채운다. 어림은 진짜 값을 넣으면 없어지고, 「가정」(물가·수익률처럼 아무도 모르는 앞날)은 projection.js의 assumptions에 있다.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./rough.js'), require('./future.js'), require('./numbers-read.js'), require('./estate.js'), require('./occ.js'));
  else root.OwnProfile = factory(root.Rough, root.TaxPensionFuture, root.TaxPensionNumbers, root.Estate, root.Occ);
})(typeof self !== 'undefined' ? self : this, function (Rough, Fut, NUM, EST, OCC) {
  'use strict';
  // 어림 규칙(숫자 표에서 읽음). 화면에도 이 값을 그대로 보인다
  const n = NUM.n, RULE = { infl: n('AS_INFL'), ret: n('AS_RET'), less: n('AS_LESS', 1), less75: n('AS_LESS', 2), quit: n('RG_QUIT'), from: n('RG_FROM'), gross: n('RG_GROSS'), official: n('HP_REAL'), highLine: { work: n('PEN_LOW_PAY'), self: n('PEN_LOW_INC') }, psYears: n('RG_PS_YEARS') };
  const NP_BEGIN = n('NP_BEGIN'), NP_TAX = n('NP_TAX_BEGIN'), NP_END = NUM.row('NP_JOIN_END').base, PA = n('PEN_OPEN_AGE');   // 국민연금이 시작된 해, 세금을 매기기 시작한 해, 보험료를 내는 끝 나이, 연금통장을 꺼낼 수 있는 나이
  const NPM = 8;   // 국민연금을 처음 받는 달: 생일(7월 1일로 봄)이 든 달의 다음 달부터(국민연금법 제54조①)
  // 답의 칸과 받아 주는 범위. 옮긴 파일을 읽을 때도 이 칸만, 이 범위만 받는다
  // 위쪽 끝은 두지 않음. MON(다달이)과 BAL(모은 돈·값)은 셈이 어긋나지 않는 끝이라 사람이 넣는 금액에는 안 걸림
  const MON = 1e11, BAL = 1e14;
  const F = { by: ['n', 1936, 2010], job: ['s', ['work', 'self', 'done']], pay: ['n', 0, MON], high: ['s', [true, false, null]], assets: ['n', 0, BAL], living: ['n', 1e5, MON], np: ['n?', 0, MON], ps: ['n', 0, BAL],
    quit: ['n?', 40, 80], sev: ['n?', 0, BAL], spouse: ['s', ['none', 'work', 'dep', 'regional', null]], spouseUntil: ['n?', 2026, 2100], home: ['n?', 0, BAL],
    who: ['s', ['me', 'mom', 'dad', 'try']], spousePay: ['n?', 0, MON], endPay: ['n?', 0, MON], endUntil: ['n?', 2026, 2100],
    ten: ['n?', 0, 60], sevNow: ['n?', 0, BAL], worked: ['n?', 0, 65], left: ['n?', -1e7, MON], mixed: ['s', [true, null]],
    // 판 1.7: 앞으로 크게 나갈 돈(null이면 아직 안 물어봄, []이면 없음)과 「이 중에 있는 것만」(plus가 true면 물어봄)
    big: ['big'], plus: ['s', [true, null]], ot: ['n?', 0, BAL], otRent: ['n?', 0, MON], otSell: ['n?', 2026, 2100], pv: ['n?', 0, MON], pvFrom: ['n?', 1980, 2100], pvYears: ['n?', 1, 60], gov: ['n?', 0, MON], peak: ['s', [true, null]], spNp: ['n?', 0, MON],
    // 판 1.9: 배우자 태어난 해와 퇴직금(spQ: 햇수로 어림·금액을 앎·없음·모름), 살지 않는 집·땅·상가·주식(props), 사는 집이 누구 것인지, 지금 사는 곳과 낸 보증금
    spBy: ['n?', 1920, 2010], spQ: ['s', ['ten', 'won', 'none', 'dunno', null]], spTen: ['n?', 0, 60], spSev: ['n?', 0, BAL], props: ['props'], homeOwn: ['s', ['me', 'sp', 'both', null]], homeSh: ['n?', 1, 99], stay: ['s', ['jeonse', 'wolse', 'etc', null]], depOut: ['n?', 0, BAL],
    // 다달이 내는 월세, 생활비에 안 넣었는지(true면 더함), 보증금을 줄이는 해와 줄인 뒤 금액
    rentPay: ['n?', 0, MON], rentAdd: ['s', [true, null]], depCutY: ['n?', 2026, 2100], depTo: ['n?', 0, BAL],
    // 배우자 연금통장 잔액, 모은 돈에 이미 들어 있는지, 누구 통장부터 꺼낼지, 자녀가 배우자를 부양가족으로 이미 올렸는지
    spPs: ['n?', 0, BAL], spPsIn: ['s', [true, null]], psWay: ['s', ['me', 'sp', null]], kidTakes: ['s', [true, null]],
    // 판 2.0: 공무원·사학·군인연금. 갈래(gov 공무원·교사, mil 군인), 지금 상태(now 받는 중, job 다니는 중, left 그만두고 기다림), 들어간 해, 그만둔 해. gov(한 달 금액)가 비어 있으면 월급과 햇수로 어림. sp가 붙은 것은 배우자
    occ: ['s', ['gov', 'mil', null]], occSt: ['s', ['now', 'job', 'left', null]], occJoin: ['n?', 1950, 2100], occQuit: ['n?', 1970, 2100], spGov: ['n?', 0, MON], spOcc: ['s', ['gov', 'mil', null]], spOccSt: ['s', ['now', 'job', 'left', null]], spOccJoin: ['n?', 1950, 2100], spOccQuit: ['n?', 1970, 2100],
    // 판 2.3: 연금통장에서 돌려받는 돈을 맞추려고 묻는 것. 어느 해 것인지, 그해 번 달 수, 그해 내는 소득세(아는 사람만)
    sevTen: ['n?', 0, 60],   // 퇴직금 금액을 직접 넣은 사람이 지금까지 다닌 햇수(퇴직금 세금을 셈할 때만 씀)
    homeCost: ['n?', 0, BAL], homeBuy: ['n?', 1950, 2100],   // 사는 집을 산 값과 산 해(12억원이 넘거나 집이 여러 채일 때만 물어봄. 없으면 세 준 집과 같은 비율로 어림)
    p2g: ['s', [true, null]],   // 배우자 월급을 몰라서 앱이 넣은 금액이면 true
    aftP: ['n?', 10, 300], aftW: ['n?', 1e5, MON],   // 그만둔 뒤 생활비: 지금의 몇 %(aftP)나 지금 돈으로 한 달 얼마(aftW). 둘 다 없으면 지금 쓰는 그대로
    tyY: ['n?', 2026, 2100], tyM: ['n?', 0, 12], tyW: ['n?', 0, BAL] };   // 판 1.3: 모르는 금액을 어림할 쉬운 답(다닌 햇수·지금까지 쌓인 퇴직금·일한 햇수·한 달에 남는 돈), mixed: 모은 돈에 연금통장이 들어 있음
  // 크게 나갈 돈의 갈래: [이름, 처음 골라 둘 금액, 몇 살쯤(없으면 몇 년 뒤)]
  const BIG = { me: { name: '내 결혼', amt: 5e7, in: 3 }, wed: { name: '자녀 결혼', amt: 5e7, age: 62 }, move: { name: '이사', amt: 1e7, in: 2 }, edu: { name: '등록금', amt: 3e7, in: 3 }, car: { name: '차 바꾸기', amt: 3e7, in: 3 }, buy: { name: '집 사기', amt: 3e8, in: 3 }, fix: { name: '집수리·큰 여행', amt: 2e7, in: 3 }, debt: { name: '한 번에 갚을 빚', amt: 5e7, in: 5 }, etc: { name: '그 밖의 큰돈', amt: 3e7, in: 5 } };
  // 카드 한 장: 받아 주는 칸과 범위. k 갈래, v 지금 값, use 쓰임, dep 받은 보증금, rent 월세, loan 대출, lp 그 대출로 다달이 내는 돈(없으면 이자만 어림, 0이면 다른 칸에 이미 넣음), move 들어가 사는 해, sell 파는 해, own·sh 누구 것과 내 몫(%), cost 산 값, buy 산 해, off 공시가격, farm8 8년 넘게 직접 농사
  const PK = { house: 1, farm: 2, land: 2, shop: 2, stock: 3, lend: 3, club: 3 }, PN = { v: [0, BAL], dep: [0, BAL], rent: [0, MON], loan: [0, BAL], lp: [0, MON], move: [2026, 2100], sell: [2026, 2100], sh: [1, 99], cost: [0, BAL], buy: [1950, 2100], off: [0, BAL] };
  function cleanProp(x) {
    if (!x || typeof x !== 'object' || !Object.prototype.hasOwnProperty.call(PK, x.k) || typeof x.v !== 'number') return null; const r = { k: x.k };
    for (const [k, [lo, hi]] of Object.entries(PN)) { const v = x[k]; if (v === undefined || v === null) continue; if (typeof v !== 'number' || !Number.isFinite(v) || v < lo || v > hi) return null; r[k] = Math.round(v); }
    if (r.k === 'house') { if (!['jeonse', 'wolse', 'empty'].includes(x.use)) return null; r.use = x.use; if (r.use !== 'wolse') delete r.rent; if (r.use === 'empty') delete r.dep; } else delete r.move;
    if (r.k !== 'house' && r.k !== 'shop') delete r.dep; if (!r.loan) delete r.lp; if (PK[r.k] === 3) { delete r.rent; delete r.off; } if (r.k === 'land') delete r.rent; if (r.move && r.sell) delete r.move;
    if (['me', 'sp', 'both'].includes(x.own)) r.own = x.own; if (x.farm8 === true && r.k === 'farm') r.farm8 = true; if (x.byOff === true && r.off && (r.k === 'farm' || r.k === 'land')) { r.byOff = true; r.v = Math.round(r.off / EST.REAL[r.k] / 1e6) * 1e6; } return r;
  }
  const bigSum = (a, Y) => (a.big || []).filter(b => b.y >= Y).reduce((s, b) => s + b.amt, 0);
  const SOFT = ['pay', 'assets', 'living', 'ps'];   // 앱이 먼저 골라 둔 값. 손대지 않으면 「어림」으로 셈(26.12.24, 판 1.1)
  const NEED = ['by', 'job', 'pay', 'assets', 'living', 'ps'];
  const START = { by: null, job: 'work', pay: 3000000, high: null, assets: 30000000, living: 2000000, np: null, ps: 0, quit: null, sev: null, spouse: null, spouseUntil: null, home: null, who: 'me', spousePay: null, endPay: null, endUntil: null, ten: null, sevNow: null, worked: null, left: null, mixed: null, big: null, plus: null, ot: null, otRent: null, otSell: null, pv: null, pvFrom: null, pvYears: null, gov: null, peak: null, spNp: null, spBy: null, spQ: null, spTen: null, spSev: null, props: null, homeOwn: null, homeSh: null, stay: null, depOut: null, rentPay: null, rentAdd: null, depCutY: null, depTo: null, spPs: null, spPsIn: null, psWay: null, kidTakes: null, aftP: null, aftW: null, occ: null, occSt: null, occJoin: null, occQuit: null, spGov: null, spOcc: null, spOccSt: null, spOccJoin: null, spOccQuit: null, tyY: null, tyM: null, tyW: null };

  function clean(o) {
    if (!o || typeof o !== 'object') return null;
    const r = { ...START };
    for (const k of Object.keys(F)) {
      const [t, a, b] = F[k], v = o[k]; if (v === undefined) continue;
      if (t === 'props') { if (v === null) { r[k] = null; continue; } if (!Array.isArray(v) || v.length > 12) return null; const l = v.map(cleanProp); if (l.some(x => !x)) return null; r[k] = l; }
      else if (t === 'big') { if (v === null) { r[k] = null; continue; } if (!Array.isArray(v) || v.length > 9) return null; const l = [];
        for (const x of v) { if (!x || !Object.prototype.hasOwnProperty.call(BIG, x.k) || l.some(z => z.k === x.k) || !Number.isFinite(x.amt) || x.amt < 0 || x.amt > BAL || !Number.isInteger(x.y) || x.y < 2026 || x.y > 2100) return null; const q = { k: x.k, amt: Math.round(x.amt), y: x.y }; if (x.k === 'buy' && x.p === true) { q.p = true; const ok = (z, hi) => Number.isFinite(z) && z >= 0 && z <= hi; if (ok(x.ln, BAL) && x.ln > 0) { q.ln = Math.min(q.amt, Math.round(x.ln)); if (ok(x.lp, MON)) q.lp = Math.round(x.lp); } } l.push(q); } r[k] = l; }
      else if (t === 's') { if (!a.includes(v)) return null; r[k] = v; }
      else if (v === null) { if (t !== 'n?') return null; r[k] = null; }
      else { if (typeof v !== 'number' || !Number.isFinite(v) || v < a || v > b) return null; r[k] = Math.round(v); }
    }
    r.soft = Array.isArray(o.soft) ? SOFT.filter(k => o.soft.includes(k)) : [];   // 옛 판에서 넣은 답에는 없음 → 모두 내가 넣은 것으로 둠
    if (NEED.some(k => r[k] === null)) return null;
    if (r.job !== 'work') { r.ten = r.sevNow = null; r.peak = null; }
    if (!r.ot) r.ot = r.otRent = r.otSell = null; if (!r.pv) r.pv = r.pvFrom = r.pvYears = null; if (!r.gov) r.gov = null; if (!r.spGov) r.spGov = null;
    if (r.gov && !r.occ) r.occ = 'gov';   // 1.9까지 넣은 답: 금액만 있음
    if (r.spouse === 'none' || !r.spouse) r.spOcc = null; if (!r.occ) r.gov = r.occSt = r.occJoin = r.occQuit = null; if (!r.spOcc) r.spGov = r.spOccSt = r.spOccJoin = r.spOccQuit = null;
    if (r.spouse === 'none' || !r.spouse) { r.spNp = r.spBy = r.homeOwn = r.homeSh = r.spPs = r.kidTakes = null; if (r.props) r.props = r.props.map(({ own, sh, ...x }) => x); }
    if (r.spouse !== 'work') r.spQ = r.spTen = r.spSev = null; if (r.spQ === 'ten' && r.spTen === null || r.spQ === 'won' && r.spSev === null) r.spQ = null; if (r.spQ !== 'ten') r.spTen = null; if (r.spQ !== 'won') r.spSev = null;
    if (!r.spPs) r.spPs = r.spPsIn = null; if (!r.spPs || !r.ps) r.psWay = null;
    if (r.home || !r.stay || r.stay === 'etc') r.depOut = null; if (r.home) r.stay = null;
    if (r.stay !== 'wolse' || !r.rentPay) r.rentPay = r.rentAdd = null; if (r.left !== null) r.rentAdd = null;   // 남는 돈으로 어림한 생활비에는 월세가 이미 들어 있음
    if (!r.depOut || !r.depCutY || (r.depTo || 0) >= r.depOut) r.depCutY = r.depTo = null; else r.depTo = r.depTo || 0;
    if (!r.tyY || r.job === 'done' || r.tyM === null && r.tyW === null) ['tyY', 'tyM', 'tyW'].forEach(k => delete r[k]);   // 안 넣은 사람의 답은 예전과 똑같이 남김
    for (const k of ['homeCost', 'homeBuy']) if (!r.home || r[k] === undefined || r[k] === null) delete r[k];
    if (r.job !== 'work' || !r.sev || r.sevTen === undefined || r.sevTen === null) delete r.sevTen;
    if (r.job === 'done') r.left = null; if (!r.p2g || r.spouse !== 'work' || !r.spousePay) delete r.p2g;
    if (r.job === 'done' || r.aftW !== null) r.aftP = null; if (r.job === 'done') r.aftW = null; if (r.aftP === null) delete r.aftP; if (r.aftW === null) delete r.aftW;
    if (r.left !== null) r.living = Math.max(F.living[1], Math.min(F.living[2], Rough.living(r)));   // 남는 돈으로 어림한 생활비는 월급이 바뀌면 따라 바뀜
    return r;
  }
  // 그만둔 뒤 생활비가 지금의 몇 배인지(26.12.30부터 안 고르면 적은 그대로)
  const aftRate = (a) => a.job === 'done' ? 1 : a.aftW ? a.aftW / a.living : a.aftP ? a.aftP / 100 : 1;
  const dateOk = (d) => typeof d === 'string' && /^20\d\d-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(d);

  const mw = (w) => Math.round(w / 1e4).toLocaleString('ko-KR') + '만원';
  // 국민연금은 시작된 해(NP_BEGIN) 앞은 안 셈
  const spCut = (a, Y, won, years) => occSt(a, 'sp', Y) === 'job' ? Rough.govSev(won, years) : won;   // 공무원·교사·군인 배우자는 퇴직금 대신 퇴직수당
  // 배우자 퇴직금: 햇수를 알거나 모르면 지금 월급 × 다닌 햇수로 어림, 금액을 알면 그대로
  function spSevOf(a, at, until) {
    if (a.spouse !== 'work' || !a.spQ || a.spQ === 'none' || !until) return null; const Y = Number(at.slice(0, 4)), ten = a.spQ === 'ten' ? a.spTen : n('AS_ES_SPSEV'), R = Math.max(Y, until);
    const amount = a.spQ === 'won' ? a.spSev : a.spousePay ? spCut(a, Y, Rough.sev({ pay: a.spousePay, ten, now: null, at, R }), ten + Rough.restYears(at, R)) : 0; if (!amount) return null;
    return { date: `${R}-12-31`, start: `${Y - Math.round(ten)}-01-01`, amount, toIRP: false, ...(a.spQ === 'won' ? {} : { indexed: true, years: Math.round(ten + Rough.restYears(at, R)) }) };
  }
  // 공무원·사학·군인연금의 답을 채움. who: 'me'나 'sp', R: 다니는 사람이 그만두는 해
  function occSt(a, who, Y) { const me = who === 'me', kind = me ? a.occ : a.spOcc, works = me ? a.job !== 'done' : a.spouse === 'work', s = me ? a.occSt : a.spOccSt, by = me ? a.by : a.spBy || a.by, old = kind === 'mil' || Y - by >= 60; if (!kind) return null; return !s ? works ? 'job' : old ? 'now' : 'left' : s === 'job' && !works ? old ? 'now' : 'left' : s === 'left' && kind === 'mil' ? 'now' : s; }
  function occOf(a, who, Y, R) {
    const me = who === 'me', kind = me ? a.occ : a.spOcc; if (!kind) return null; const by = me ? a.by : a.spBy || a.by, st = occSt(a, who, Y), join = Math.min((me ? a.occJoin : a.spOccJoin) ?? by + OCC.JOIN[kind], Y), quit = me ? a.occQuit : a.spOccQuit;
    return OCC.make({ kind, st, by, join, R: st === 'job' ? R : st === 'left' ? Math.min(Y, quit ?? Y - 1) : null, monthly: me ? a.gov : a.spGov, pay: me ? a.pay : a.spousePay || 0, Y });
  }
  // 어림값: 답과 넣은 날(at)만으로 정해짐
  function guess(a, E, at) {
    const Y = Number(at.slice(0, 4)), by = a.by, age = Y - by, done = a.job === 'done';
    const quit = done ? null : Math.max(a.quit ?? RULE.quit, age), R = done ? Y - 1 : by + quit, gross = a.pay * RULE.gross, join = Math.min(by + RULE.from, Y);
    const npFrom = Math.max(join, NP_BEGIN), end = Math.min(by + NP_END, R + 1), months = Math.max(0, (end - npFrom) * 12), kind = a.peak ? 'peak' : 'avg', real = done ? 1 : Fut.real(kind, { by, job: a.job, from: Y }, R), grow = Math.pow(1 + RULE.infl, Math.max(0, R - Y)) * real;   // real: 물가를 뺀 월급이 그만둘 때 지금의 몇 배인지(future.js)
    const s = E.npShortfall({ months, fullPay: done ? E.pick('NP_A_VALUE', `${Y}-12-31`).rows[0].rate : gross, date: `${Y}-12-31` });
    const sevYears = Math.max(1, R - join + 1), old = a.job === 'work' ? Math.round(gross * grow * sevYears / 1e6) * 1e6 : 0;
    // 쉬운 답이 있으면 그것으로 어림(rough.js), 없으면 예전처럼 나이로 어림
    const easy = a.job === 'work' && a.sev === null && (a.ten !== null || a.sevNow !== null), sev0 = easy ? Rough.sev({ pay: a.pay, ten: a.ten, now: a.sevNow, at, R, real }) : old, occ = occOf(a, 'me', Y, R), govCut = !!occ && occ.st === 'job' && a.job === 'work' && a.sevNow === null, sev = govCut ? Rough.govSev(sev0, (easy ? a.ten : Y - join) + Rough.restYears(at, R)) : sev0;
    // 퇴직금 금액을 직접 넣은 사람: 세금은 다닌 햇수로 달라짐. 햇수를 고르면 그대로, 모르면 넣은 금액이 그만둘 때 월급의 몇 배인지로 어림(한 해 다니면 한 달 월급쯤)
    const typed = a.job === 'work' && a.sev > 0, sevFrom = !typed ? null : a.sevTen !== undefined && a.sevTen !== null ? Y - a.sevTen : occ && occ.join && occ.st === 'job' ? Math.min(Y, occ.join) : a.pay > 0 ? Math.min(Y, Math.max(join, R + 1 - Math.max(1, Math.round(a.sev / (Rough.gross(a.pay) * grow))))) : join;
    const easyNp = !done && a.np === null && a.worked !== null ? Rough.np({ pay: a.pay, job: a.job, worked: a.worked, age, quit: R - by, Y }, E) : null;
    // 「몰라요」: 쉰 해가 있는 것으로 보고, 햇수를 고른 사람과 같은 비율로 어림(rough.js의 paid·ahead·told). 그만둔 사람은 가입자 평균 월급으로
    const paidN = done ? months / 12 * Rough.A.paid.work : 0, blind = a.np === null && a.worked === null ? done ? { years: paidN, won: paidN < Rough.A.minYears ? 0 : Math.round(E.npShortfall({ months: Math.round(paidN * 12), fullPay: E.pick('NP_A_VALUE', `${Y}-12-31`).rows[0].rate, date: `${Y}-12-31` }).loss / 1e4) * 1e4 } : Rough.np({ pay: a.pay, job: a.job, worked: Math.max(0, Y - join), age, quit: R - by, Y }, E) : null;
    // 국민연금은 2002년부터 낸 보험료 몫만 세금을 매김 → 가입한 달 가운데 2002년 뒤의 몫
    const share = months > 0 ? Math.max(0, Math.min(1, (end - Math.max(npFrom, NP_TAX)) / Math.max(1, end - npFrom))) : 1;
    return { Y, age, R, quit: R - by, gross, join, npFrom, months, easy, easyNp, avg: easy ? Rough.gross(a.pay) : gross, sevJoin: typed ? Math.max(by + 15, sevFrom) : easy ? Math.min(Y, Math.max(by + 15, Y - Math.round(a.sevNow !== null ? a.sevNow / Math.max(1, Rough.gross(a.pay)) : a.ten))) : join, blind, np: easyNp ? easyNp.won : blind ? blind.won : Math.round(s.loss / 1e4) * 1e4, sev, sev0, sevGuess: typed && (a.sevTen === undefined || a.sevTen === null) && !(occ && occ.join && occ.st === 'job'), govCut, kind, occ, spNp: a.spouse === 'work' && !a.spOcc ? Rough.spNp(a.spousePay || 0, E, Y) : 0, sevYears, grow, real, share: Math.round(share * 100) / 100, high: gross * 12 > (a.job === 'self' ? RULE.highLine.self : RULE.highLine.work) };
  }

  // ---------- 카드로 넣은 집·땅·상가·주식 → 셈에 넣을 꼴(estate.js) ----------
  const nameOf = (x) => x.k === 'house' ? { jeonse: '전세 준 집', wolse: '월세 준 집', empty: '빈 집' }[x.use] : EST.KIND[x.k], shareOf = (own, sh) => own === 'sp' ? [0, 1] : own === 'both' ? [(sh || 50) / 100, 1 - (sh || 50) / 100] : [1, 0];
  function namesOf(l) { const c = {}, all = l.map(nameOf); return all.map(x => all.filter(y => y === x).length > 1 ? `${x} ${c[x] = (c[x] || 0) + 1}` : x); }
  function estateOf(a, Y) {
    const l = a.props || []; if (!l.length) return null; const nm = namesOf(l), out = { houses: [], others: [], homeShare: shareOf(a.homeOwn, a.homeSh) };
    l.forEach((x, i) => { const o = { id: i, name: nm[i], v: x.v, off: x.off ?? Math.round(x.v * (EST.REAL[x.k] || 0)), cost: x.cost ?? Math.round(x.v * (x.k === 'lend' ? 1 : EST.PAID)), buy: Math.min(x.buy ?? Y - EST.SINCE, Y), rent: x.rent || 0, dep: x.dep || 0, loan: x.loan || 0, pay: x.loan ? x.lp ?? null : null, share: shareOf(x.own, x.sh), sell: x.sell && x.sell >= Y ? x.sell : null };
      if (x.k === 'house') out.houses.push({ ...o, use: x.use, move: x.move && !a.home ? Math.max(Y, x.move) : null, lived: 0 }); else out.others.push({ ...o, kind: x.k, farm8: !!x.farm8 }); });
    return out;
  }
  // 내가 낸 보증금이 바뀌는 해: 줄이는 해(고른 때만), 내 집에 들어가는 해(모두 돌려받음)
  const depName = (a) => a.stay === 'wolse' ? a.depOut ? '월세 보증금' : '월세' : '전세보증금';
  /* 집 사기: 집값(p가 붙은 것)을 넣은 사람은 돌려받는 보증금과 대출을 앱이 빼고, 그해부터 내 집으로 셈함.
   * p가 없는 것은 판 2.3까지 넣은 답이라 「내 돈으로 낼 금액」 그대로. 이미 집이 있거나 세 준 집에 들어갈 사람도 그대로(집이 두 채가 되는지 바꾸는지 몰라서) */
  const buyOf = (a, Y) => { const b = (a.big || []).find(x => x.k === 'buy'); return b && b.p && b.amt && b.y >= Y && !a.home && !(a.props || []).some(x => x.k === 'house' && x.move) ? { year: b.y, price: b.amt, loan: b.ln || 0, pay: b.ln ? b.lp ?? null : null } : null; };
  // 집을 살 때 내 돈으로 내는 금액: 집값 + 살 때 드는 비용 − 그해 돌려받는 보증금 − 대출
  function buyCash(a, Y) { const x = buyOf(a, Y); if (!x) return null; const fee = Math.round(x.price * n('AS_BUY_COST')), dep = !a.depOut ? 0 : a.depCutY && Math.max(Y + 1, a.depCutY) < x.year ? a.depTo || 0 : a.depOut; return { ...x, fee, dep, own: x.price + fee - dep - x.loan }; }
  function depPlan(a, est, Y) { const hm = est ? est.houses.find(h => h.move) : null, bu = buyOf(a, Y), m = hm || (bu ? { move: bu.year, buy: true } : null), l = []; if (a.depOut && a.depCutY && !(m && m.move <= a.depCutY)) l.push({ from: Math.max(Y + 1, a.depCutY), value: a.depTo || 0, back: true }); if (a.depOut && m) l.push({ from: m.move, value: 0, back: true, ...(m.buy ? { buy: true } : {}) }); return { l, move: m ? m.move : null }; }

  // 옮긴 답 → 입력. HP: 집 셈(house-plan.js)
  function build(ansIn, E, at, HP) {
    const a = clean(ansIn); if (!a) throw new Error('답이 모자라요');
    const g = guess(a, E, at), { Y, R } = g, by = a.by, done = a.job === 'done', w = {};
    if (!done) for (let y = Y; y <= R; y++) w[y] = Math.round(a.pay * 12 * Math.pow(1 + RULE.infl, y - Y) * Fut.real(g.kind, { by, job: a.job, from: Y }, y));
    const sev = a.sev ?? g.sev, np = a.np ?? (a.occ ? 0 : g.np), spNp = a.spouse && a.spouse !== 'none' ? a.spNp ?? g.spNp : 0, npAge = E.npStartAge(by, `${Math.max(by + NP_END, 2026)}-01-01`).age;
    // 어림한 햇수가 10년이 안 되는 사람: 몇 년 더 내면 되는지 셈할 재료(np-more.js). 「없어요」라고 넣은 사람과 공무원·교사·군인은 안 함
    const lack = a.np === null && !a.occ && g.easyNp && !g.easyNp.won && g.easyNp.years > 0 ? { years: Math.floor(g.easyNp.years * 12) / 12, till: R, ahead: Rough.A.ahead[a.job === 'self' ? 'self' : 'work'], pay: Math.round(Rough.gross(a.pay) * Rough.A.told[a.job === 'self' ? 'self' : 'work']) } : null;
    const official = a.home ? a.home * RULE.official : 0, spB = a.spouse && a.spouse !== 'none' ? a.spBy : null, spNpY0 = spB ? spB + E.npStartAge(spB, `${Math.max(spB + NP_END, 2026)}-01-01`).age : by + npAge, spNpY = Math.max(Y, spNpY0), until = a.spouse === 'work' ? (a.spouseUntil ?? Math.max(Y, (spB || by) + n('AS_SP_UNTIL'))) : null, est2 = estateOf(a, Y), dp = depPlan(a, est2, Y), bu = buyCash(a, Y), spS = spSevOf(a, at, until), occMe = g.occ, occSp = occOf(a, 'sp', Y, until), paid = [occMe, occSp].some(o => o && o.monthly), soft = (k) => a.soft.includes(k);
    // 연금통장: 나와 배우자 것을 따로. 꺼내는 순서를 고르면 다른 사람 것이 끝난 다음 해부터 꺼냄
    const accs = a.ps ? [{ id: 'ps', name: '연금저축', balance: a.ps, nonCredited: 0, startYear: Math.max(R + 1, by + PA, Y), years: RULE.psYears }] : [];
    if (a.spPs) { const m = accs[0], s = { id: 'sps', name: '배우자 연금통장', owner: 'sp', balance: a.spPs, nonCredited: 0, startYear: Math.max(R + 1, (until || 0) + 1, (spB || by) + PA, Y), years: RULE.psYears }; accs.push(s); if (m && a.psWay === 'me') s.startYear = Math.max(s.startYear, m.startYear + m.years); if (m && a.psWay === 'sp') m.startYear = Math.max(m.startYear, s.startYear + s.years); }
    const profile = {
      src: 'own', birth: `${by}-07-01`, startYear: Y, asOf: at, livingBaseYear: Y, wageNet: w, wageIndexed: Y,
      retire: { mid: null, final: { date: `${R}-12-31`, start: `${g.sevJoin}-01-01`, amount: sev, toIRP: false, ...(a.sev === null ? { indexed: true } : {}), ...(g.occ && g.occ.st === 'job' && a.job === 'work' ? { gov: true } : {}) }, irpYears: n('RG_IRP_YEARS'), serviceStart: `${g.sevJoin}-01-01`, avgMonthly: Math.round(g.avg), peakRates: [] },
      accounts: accs, ...(a.kidTakes ? { kidTakes: true } : {}), ...(a.tyY === Y ? { yearTax: { y: Y, m: a.tyM, won: a.tyW } } : {}),
      legacy: a.pv ? { name: '연금보험', segments: [{ from: a.pvFrom ?? by + 65, to: a.pvYears ? (a.pvFrom ?? by + 65) + a.pvYears - 1 : by + 120, annual: a.pv * 12 }], extras: [] } : null,
      ...(occMe || occSp ? { occ: { me: occMe, sp: occSp }, ...(paid ? { basicOut: true } : {}) } : {}), ...(spNp ? { spouseNp: { startYear: spNpY, startMonth: spNpY0 >= Y ? NPM : 1, monthly: spNp, baseYear: Y, ...(a.spNp === null ? { guess: true, years: Rough.A.spouse.years } : {}) } } : {}),
      ...(a.ot ? { other: { price: a.ot, official: Math.round(a.ot * RULE.official), from: Y, rent: a.otRent || 0, sell: a.otSell && a.otSell >= Y ? a.otSell : null } } : {}),
      np: { monthlyAtStart: np, startMonth: NPM, baseYear: Y, quoteYear: Y, ...(g.months ? { years: Math.round((a.np === null && ((g.easyNp || g.blind || {}).years)) || g.months / 12) } : {}), earlyMonths: 0, deferMonths: 0, taxableShare: g.share, ...(lack ? { short: lack } : {}) }, housing: null,
      assets: Math.max(0, a.assets - (a.spPsIn ? a.spPs || 0 : 0)), isa: 0, livingAnnual: a.living * 12, big: (a.big || []).filter(b => b.amt && b.y >= Y).map(b => b.k === 'buy' && bu ? { year: b.y, amount: bu.price + bu.fee - bu.loan, name: `집 사기(살 때 드는 비용 ${Math.round(n('AS_BUY_COST') * 1000) / 10}%까지${bu.loan ? ', 대출은 뺌' : ''})`, house: true } : { year: b.y, amount: b.amt, name: BIG[b.k].name }), lowIncome: !(a.high ?? g.high),
      propertyBaseByYear: a.home ? [{ from: Y, value: Math.round(official * HP.lowRatio(official)), growth: RULE.infl }] : bu ? [{ from: bu.year, value: Math.round(bu.price * RULE.official * HP.lowRatio(bu.price * RULE.official)), growth: RULE.infl }] : [], ...(bu ? { house: { year: bu.year, price: bu.price, extraRate: n('AS_BUY_COST'), jeonse: 0, own: true, ...(bu.loan ? { loan: bu.loan, pay: bu.pay } : {}) } } : {}),
      spouseInsured: a.spouse === 'work', spouseInsuredUntil: until, spouse: a.spouse || 'none', deposit: a.depOut || 0, ...(spB ? { spouseBirth: `${spB}-07-01` } : {}), ...(est2 ? { estate: est2 } : {}), ...(dp.l.length ? { depositByYear: dp.l } : {}), ...(a.rentPay ? { rentPay: { monthly: a.rentPay, add: !!a.rentAdd, until: dp.move ? dp.move - 1 : null } } : {}),
      assume: { returnRate: RULE.ret, returnNet: true, houseTax: true, dropAfterRetire: 0, dropAfter75: 0, ...(aftRate(a) !== 1 ? { dropAfterRetireFactor: aftRate(a), dropAfter75Factor: aftRate(a) } : {}), horizonAge: 100, warnAge: 90, inflation: RULE.infl },
      ...(a.home ? { homeNow: { price: a.home, cost: a.homeCost ?? Math.round(a.home * EST.PAID), since: Math.min(Y, a.homeBuy ?? Y - n('AS_HOME_SINCE')), extraRate: n('AS_BUY_COST') } } : {}),
      ...(until && a.spousePay ? { spouseWage: { monthly: a.spousePay, until, baseYear: Y } } : {}), ...(a.endPay && a.endUntil ? { ending: { monthly: a.endPay, until: a.endUntil } } : {}),
    };
    if (a.sev === null && a.job !== 'work') profile.retire.final.amount = 0;
    if (spS) profile.retire.sp = spS;
    Fut.attach(profile, { by, job: a.job, from: Y, wage: g.kind }, R);
    const realTxt = Math.abs(g.real - 1) > 1e-9 ? ` × 나이에 따라 달라지는 월급 ${Math.round(g.real * 1000) / 1000}배` : '';
    const est = [], guessTxt = '아직 안 골라서 앱이 먼저 골라 둔 금액으로 셈했어요', payName = a.job === 'self' ? '버는 돈' : '월급';   // 안 넣어서 어림한 칸
    if (!done && soft('pay')) est.push({ k: 'pay', icon: '💵', name: payName, val: `월 ${mw(a.pay)}`, how: guessTxt });
    if (soft('assets')) est.push({ k: 'assets', icon: '🐖', name: '모아 둔 돈', val: eokMan(a.assets), how: guessTxt });
    if (a.left !== null) est.push({ k: 'living', icon: '🍚', name: '생활비', val: `월 ${mw(a.living)}`, how: `버는 돈에서 남는 돈 ${mw(a.left)}${a.endPay ? `과 다달이 갚는 돈 ${mw(a.endPay)}` : ''}을 빼서 셈했어요` });
    else if (soft('living')) est.push({ k: 'living', icon: '🍚', name: '생활비', val: `월 ${mw(a.living)}`, how: guessTxt });
    if (a.mixed && !a.ps) est.push({ k: 'ps', icon: '🏦', name: '연금통장', val: '따로 안 적음', how: '연금저축이나 IRP가 있으면 따로 적어 주세요. 세금까지 더 맞게 셈해요. 없으면 그냥 두세요' });
    else if (soft('ps')) est.push({ k: 'ps', icon: '🏦', name: '연금통장', val: a.ps ? eokMan(a.ps) : '없음', how: guessTxt });
    if (a.job === 'work' && a.sev === null) est.push({ k: 'sev', icon: '💼', name: '퇴직금', val: eokMan(g.sev), how: g.easy ? (a.ten !== null ? `지금 회사에 ${a.ten}년 다녔고 ${R}년까지 더 다니는 것으로 셈했어요` : `지금까지 쌓인 ${eokMan(a.sevNow)}에 ${R}년까지 더 쌓일 돈을 보탰어요`) + `. 세금 떼기 전 월급은 ${mw(Rough.gross(a.pay))}쯤으로 봤어요${g.govCut ? '. 공무원·교사·군인은 퇴직금 대신 퇴직수당을 받아서 줄여 셈했어요' : ''}` : `세금 떼기 전 월급을 손에 쥐는 월급의 ${RULE.gross}배로 보고, ${g.join}년부터 ${R}년까지 ${g.sevYears}년을 다닌 것으로 셈했어요` });
    if (bu && bu.loan && bu.pay === null) est.push({ k: 'buyLoan', icon: '🏦', name: '집 살 때 빌린 돈으로 내는 돈', val: `월 ${mw(bu.loan * EST.LOAN / 12)}`, how: `다달이 얼마 낼지 몰라서, 이자만 한 해 ${Math.round(EST.LOAN * 1000) / 10}% 내는 것으로 셈했어요` });
    { const l = est2 ? [...est2.houses, ...est2.others].filter(x => x.loan && x.pay === null) : []; if (l.length) est.push({ k: 'loan', icon: '🏦', name: '세 준 집·땅의 대출로 내는 돈', val: `월 ${mw(l.reduce((s, x) => s + x.loan, 0) * EST.LOAN / 12)}`, how: `다달이 얼마 내는지 몰라서, 이자만 한 해 ${Math.round(EST.LOAN * 1000) / 10}% 내는 것으로 셈했어요` }); }
    if (a.homeCost === undefined && a.home && (a.home > NUM.n('CG_FREE_LINE') || est2 && est2.houses.length)) est.push({ k: 'homeCost', icon: '🏡', name: '사는 집을 산 값', val: eokMan(a.home * EST.PAID), how: `${n('AS_HOME_SINCE')}년 전에 지금 값의 ${Math.round(EST.PAID * 100)}%에 산 것으로 봤어요. 집을 팔거나 줄일 때 내는 세금이 달라져요` });
    if (g.sevGuess) est.push({ k: 'sevTen', icon: '🧾', name: '회사에 다닌 햇수', val: `그만둘 때까지 ${R + 1 - g.sevJoin}년`, how: '퇴직금 세금을 셈하려고, 넣은 금액을 그만둘 때 월급으로 나눠 어림했어요. 오래 다닐수록 세금이 적어요' });
    if (!done && a.quit === null) est.push({ k: 'quit', icon: '🗓️', name: '그만두는 때', val: `${g.quit}세`, how: `회사 정년은 법으로 ${RULE.quit}세부터라서 ${RULE.quit}세로 봤어요` });
    if (occMe && occMe.guess && occMe.monthly) est.push({ k: 'gov', icon: '🎖️', name: OCC.PEN[occMe.kind], val: `월 ${mw(occMe.monthly)}`, how: `${occMe.join}년에 들어가 ${occMe.R}년까지 다니는 것으로 보고, 평생 평균 소득을 지금 월급의 ${n('AS_OCC_AVG')}배로 셈했어요. 지금 돈 기준이에요` });
    if (occSp && occSp.guess && occSp.monthly) est.push({ k: 'spGov', icon: '🎗️', name: '배우자 ' + OCC.PEN[occSp.kind], val: `월 ${mw(occSp.monthly)}`, how: `${occSp.join}년에 들어가 ${occSp.R}년까지 다니는 것으로 보고, 평생 평균 소득을 지금 월급의 ${n('AS_OCC_AVG')}배로 셈했어요. 지금 돈 기준이에요` });
    if (a.np === null && !a.occ) est.push({ k: 'np', icon: '🪙', name: '국민연금', val: lack ? `${Rough.A.minYears}년을 못 채움` : `월 ${mw(g.np)}`, how: g.easyNp ? `지금까지 ${a.worked}년 일했고, 보험료를 모두 ${Math.round(g.easyNp.years)}년 내는 것으로 셈했어요. 지금 돈 기준이에요${g.np ? '' : `. ${Rough.A.minYears}년을 못 채우면 다달이 받는 연금이 없어요`}` : `${RULE.from}세부터 일했고, 쉰 해를 빼고 보험료를 모두 ${Math.round((g.blind || { years: g.months / 12 }).years)}년 낸 것으로 셈했어요${done ? '. 월급은 가입자 평균으로 봤어요' : ''}. 지금 돈 기준이에요` });
    if (a.p2g) est.push({ k: 'pay2', icon: '👛', name: '배우자 월급', val: `월 ${mw(a.spousePay)}`, how: '몰라서 앱이 넣은 금액이에요' });
    if (a.spouse === null) est.push({ k: 'spouse', icon: '💑', name: '배우자', val: '없음', how: '배우자가 직장에 다니면 건강보험료가 줄 수 있어요' });
    if (a.spouse === 'work' && a.spNp === null && g.spNp) est.push({ k: 'spNp', icon: '👫', name: '배우자 국민연금', val: `월 ${mw(g.spNp)}`, how: `지금 월급으로 ${Rough.A.spouse.years}년 동안 보험료를 낸 것으로 셈했어요. 지금 돈 기준이에요` });
    if (a.spouse && a.spouse !== 'none' && a.spBy === null) est.push({ k: 'spBy', icon: '🎂', name: '배우자 나이', val: '나와 같음', how: '배우자가 국민연금과 기초연금을 받는 해가 달라져요' });
    if (a.spouse === 'work' && a.spQ !== 'won' && a.spQ !== 'none') est.push({ k: 'spSev', icon: '👜', name: '배우자 퇴직금', val: spS ? eokMan(spS.amount) : '안 넣음', how: a.spQ === 'ten' ? `지금 회사에 ${a.spTen}년 다녔고 ${until}년까지 더 다니는 것으로 셈했어요` : a.spQ === 'dunno' ? `지금까지 ${n('AS_ES_SPSEV')}년 다닌 것으로 셈했어요` : '다닌 햇수를 고르면 어림해 드려요' });
    if (a.big === null) est.push({ k: 'big', icon: '🎁', name: '크게 나갈 돈', val: '안 넣음', how: '자녀 결혼, 차, 집수리처럼 앞으로 크게 나갈 돈이 있으면 답이 많이 바뀌어요' });
    if (a.home === null) est.push({ k: 'home', icon: '🏠', name: '집', val: '안 넣음', how: '집이 있으면 집 세금과 건강보험료가 더해져요' });
    const mine = [['by', '태어난 해', `${by}년`], ...(done || soft('pay') ? [] : [['pay', payName, `월 ${mw(a.pay)}`]]), ...(soft('assets') ? [] : [['assets', a.mixed ? '모은 돈(연금통장까지)' : '모아 둔 돈', eokMan(a.assets)]]), ...(soft('living') || a.left !== null ? [] : [['living', '생활비', `월 ${mw(a.living)}`]]), ...(a.aftP || a.aftW ? [['aft', '그만둔 뒤 생활비', a.aftW ? `월 ${mw(a.aftW)}` : `월 ${mw(a.living * a.aftP / 100)} · 지금의 ${a.aftP}%`]] : []),
      ...(a.endPay && a.endUntil ? [['endPay', '언젠가 끝나는 돈', `월 ${mw(a.endPay)} · ${a.endUntil}년까지`]] : []), ...(soft('ps') || (a.mixed && !a.ps) ? [] : [['ps', '연금통장', a.ps ? eokMan(a.ps) : '없음']]),
      ...(a.quit !== null && !done ? [['quit', '그만두는 때', `${g.quit}세`]] : []), ...(a.sev !== null && a.job === 'work' ? [['sev', '퇴직금', a.sev ? eokMan(a.sev) : '없음']] : []), ...(a.np !== null ? [['np', '국민연금', a.np ? `월 ${mw(a.np)}` : '없음']] : []),
      ...(a.spouse !== null ? [['spouse', '배우자', { none: '없음', work: a.spousePay ? `직장에 다님 · 월 ${mw(a.spousePay)}` : '직장에 다님', dep: '내 건강보험에 있음', regional: '건강보험료 따로 냄' }[a.spouse]]] : []), ...(a.home !== null ? [['home', '집', a.home ? eokMan(a.home) : '없음']] : []),
      ...(spB ? [['spBy', '배우자 태어난 해', `${spB}년`]] : []), ...(a.spQ === 'won' || a.spQ === 'none' ? [['spSev', '배우자 퇴직금', a.spQ === 'won' ? eokMan(a.spSev) : '없음']] : []), ...((a.props || []).map((x, i) => ['prop' + i, namesOf(a.props)[i], eokMan(x.v)])), ...(a.depOut ? [['depOut', depName(a), eokMan(a.depOut)]] : []),
      ...(a.big !== null ? [['big', '크게 나갈 돈', bigSum(a, Y) ? eokMan(bigSum(a, Y)) : '없음']] : []), ...(a.ot ? [['ot', '살지 않는 집·땅·상가', eokMan(a.ot)]] : []), ...(a.pv ? [['pv', '연금보험', `월 ${mw(a.pv)}`]] : []), ...(a.gov ? [['gov', OCC.PEN[a.occ], `월 ${mw(a.gov)}`]] : []), ...(a.spGov ? [['spGov', '배우자 ' + OCC.PEN[a.spOcc], `월 ${mw(a.spGov)}`]] : []), ...(a.peak ? [['peak', '임금피크', '있음']] : []), ...(a.spNp ? [['spNp', '배우자 국민연금', `월 ${mw(a.spNp)}`]] : []), ...(a.spPs ? [['spPs', '배우자 연금통장', eokMan(a.spPs)]] : [])].map(([k, name, val]) => ({ k, name, val }));
    const occSay = (o, w) => !o ? [] : o.from === null ? [`${w}${OCC.PEN[o.kind]}은 ${o.need}년을 못 채워서 다달이 받는 돈이 없는 것으로 봤어요. 한 번에 받는 돈은 안 넣었어요`] : o.st === 'now' ? [`${w}${OCC.PEN[o.kind]}은 지금부터 계속 받아요`] : [`${w}${OCC.PEN[o.kind]}은 ${o.join}년에 들어가 ${o.R}년에 그만두는 것으로 보고 ${o.from}년(${o.from - o.by}세)부터 받아요`];
    const assumed = [...occSay(occMe, ''), ...occSay(occSp, '배우자 '), ...(a.ps ? [`연금저축은 그만둔 다음 해부터(${PA}세 뒤) ${RULE.psYears}년에 나눠 꺼내요`] : []), ...(a.spPs ? [`배우자 연금통장은 두 사람이 모두 그만둔 다음 해부터 ${RULE.psYears}년에 나눠 꺼내고, 세금은 배우자 앞으로 따로 매겨요`] : []), '퇴직금은 한 번에 받아요. 나눠 받는 방법은 「연금」에서 볼 수 있어요', ...(a.home ? [`세금을 매기는 집값은 시세의 ${Math.round(RULE.official * 100)}%예요`, a.homeCost !== undefined && a.homeCost !== null ? '사는 집은 넣은 값에 산 것으로 봐요' : `사는 집은 ${n('AS_HOME_SINCE')}년 전에 지금 값의 ${Math.round(EST.PAID * 100)}%에 산 것으로 봐요. 더 싸게 샀으면 팔 때 세금이 더 많아요`] : []), ...(a.depOut ? [`${depName(a)} ${eokMan(a.depOut)}은 ${a.depCutY ? `${a.depCutY}년에 ${a.depTo ? eokMan(a.depTo) + '으로 줄이고, 남은 돈만 모아 둔 돈에 더해요' : '모두 돌려받아 모아 둔 돈에 더해요'}` : bu ? `${bu.year}년에 집을 살 때 돌려받아 집값에 보태요` : '묶인 돈으로 봐서 생활비로 안 써요'}. 기초연금과 건강보험료에는 재산으로 넣어요`] : []), ...(a.rentPay ? [`월세 ${mw(a.rentPay)}은 ${a.rentAdd ? '생활비에 더했어요' : '생활비에 들어 있는 것으로 봤어요'}`] : []), ...(bu ? [`${bu.year}년에 ${eokMan(bu.price)}짜리 집을 사고, 살 때 드는 비용은 집값의 ${Math.round(n('AS_BUY_COST') * 1000) / 10}%예요. 그해부터 내 집으로 보고 집 세금과 건강보험료를 셈해요`] : (a.big || []).some(b => b.k === 'buy') ? ['집을 사는 해에는 넣은 금액만 빼요. 산 집의 세금은 안 넣었어요'] : []), ...(a.job === 'self' ? ['가게나 프리랜서의 세금과 건강보험료는 따로 안 셈해요. 다 내고 남는 돈을 넣은 것으로 봐요'] : [])];
    const why = a.job === 'work' ? [{ id: 'retire_final', title: '그만둘 때 퇴직금', value: sev, rule: '근로자퇴직급여 보장법 제8조① 계속근로 1년에 30일분 평균임금',
      assume: g.govCut ? [`공무원·교사·군인이 받는 퇴직수당은 회사 퇴직금의 ${Rough.A.govSev[0][1] * 100}~${Rough.A.govSev[Rough.A.govSev.length - 1][1] * 100}%예요. 다닌 햇수가 길수록 비율이 커요`, Fut.wageSay(profile)] : g.easy ? [Fut.wageSay(profile), '마지막 월급에 다닌 햇수를 곱해요', '중간에 미리 받은 퇴직금은 없어요'] : a.sev === null ? [`세금 떼기 전 월급은 손에 쥐는 월급의 ${RULE.gross}배예요`, Fut.wageSay(profile), `${RULE.from}세부터 한 회사에 계속 다녀요`] : ['넣은 금액 그대로 받아요. 물가가 올라도 안 바꿔요'],
      formula: g.easy ? `세금 떼기 전 월급 ${mw(Rough.gross(a.pay))} × (1 + 물가 ${Rough.A.wageGrow * 100}%)^${Math.max(0, R - Y)}년${realTxt} × (${a.ten !== null ? `지금까지 ${a.ten}년` : `지금까지 쌓인 ${mw(a.sevNow)} ÷ 월급`} + 앞으로 ${Rough.restYears(at, R).toFixed(1)}년) = ${mw(g.sev0)}${g.govCut ? `\n공무원 퇴직수당 비율을 곱하면 ${mw(sev)}` : ''}(100만원 단위로 둥글게)` : a.sev === null ? `지금 월급 ${mw(a.pay)} × ${RULE.gross} × (1 + 물가 ${RULE.infl * 100}%)^${Math.max(0, R - Y)}년${realTxt} × 다닌 햇수 ${g.sevYears}년 = ${mw(g.sev0)}${g.govCut ? `\n공무원 퇴직수당 비율을 곱하면 ${mw(sev)}` : ''}(100만원 단위로 둥글게)` : `내가 넣은 금액 ${mw(sev)}`, source: '내가 넣은 숫자' }] : [];
    return { profile, est, mine, assumed, why, guess: g, npAge };
  }
  const eokMan = (w) => { const m = Math.round(w / 1e4), e = Math.floor(m / 1e4), r = m % 1e4; if (e >= 1e4) { const j = Math.floor(e / 1e4), q = e % 1e4; return `${j.toLocaleString('ko-KR')}조${q ? ' ' + q.toLocaleString('ko-KR') + '억' : ''}원`; } return m < 1e4 ? mw(w) : `${e.toLocaleString('ko-KR')}억${r ? ' ' + r.toLocaleString('ko-KR') + '만' : ''}원`; };

  // ---- 파일로 옮기기 ----
  const KIND = 'tax-pension-own';
  function toFile(s, picks, tries, today, more, keep) { return JSON.stringify({ kind: KIND, v: 1, fut: 1, savedAt: today, own: { a: clean(s.a), at: s.at }, picks: picks || {}, tries: tries || [], ...(more ? { more } : {}), ...(keep ? { keep } : {}) }, null, 1); }   // more: 「모든 숫자」에서 바꿔 본 것(all-numbers.js). 옛 판은 이 칸을 모르고 지나감
  // 바꿔 본 답은 아는 칸의 숫자·참거짓·짧은 낱말만 받음(남이 만든 파일에 다른 것이 들어 있어도 화면에 안 나감)
  const plainOk = (v) => v === null || typeof v === 'boolean' || (typeof v === 'number' && Number.isFinite(v)) || (typeof v === 'string' && /^[\w-]{1,20}$/.test(v));
  function cleanPicks(o, GROUP) { const r = {}; if (!o || typeof o !== 'object') return r;
    for (const k of Object.keys(o)) { if (!Object.prototype.hasOwnProperty.call(GROUP, k)) continue; const v = o[k];
      if (k === 'plan') { if (v && typeof v === 'object' && Number.isInteger(v.start) && Number.isInteger(v.years) && ['both', 'irp', 'ps'].includes(v.first)) r.plan = { start: v.start, years: v.years, first: v.first, ...(v.late === true ? { late: true } : {}) }; }
      else if (plainOk(v)) r[k] = v; } return r; }
  function cleanTries(l, ids) { return !Array.isArray(l) ? [] : l.filter(t => t && ids.includes(t.id) && t.a && Number.isFinite(t.a.year)).slice(0, ids.length).map(t => ({ id: t.id, on: t.on === true, a: Object.fromEntries(Object.entries(t.a).filter(([k, v]) => /^\w{1,20}$/.test(k) && plainOk(v))) })); }
  function fromFile(text, GROUP, ids) {
    let j; try { j = JSON.parse(text); } catch (e) { return { error: '이 앱에서 저장한 파일이 아니에요.' }; }
    if (!j || j.kind !== KIND || !j.own) return { error: '이 앱에서 저장한 파일이 아니에요.' };
    const a = clean(j.own.a); if (!a || !dateOk(j.own.at)) return { error: '파일이 망가졌거나 값이 이상해서 안 가져왔어요.' };
    return { own: { a, at: j.own.at }, picks: cleanPicks(j.picks, GROUP), tries: cleanTries(j.tries, ids), savedAt: dateOk(j.savedAt) ? j.savedAt : null, more: j.more && typeof j.more === 'object' ? j.more : null, keep: j.keep && typeof j.keep === 'object' ? j.keep : null };
  }
  return { aftRate, buyOf, buyCash, BIG, PK, depName, bigSum, nameOf, namesOf, cleanProp, RULE, START, SOFT, NEED, clean, dateOk, guess, occSt, occOf, build, toFile, fromFile, cleanPicks, cleanTries };
});
