/* 세금·연금 미리 준비 앱 — 시트가 없는 사람이 눌러서 넣은 답 → 계산 입력(profile) (26.12.26, 판 1.7)
 * - 답(ans)은 이 폰(localStorage tp_own)에만 둔다. 이 파일은 아무 데도 보내지 않는다.
 * - 안 넣은 칸은 「어림」으로 채운다. 어림은 진짜 값을 넣으면 없어지고, 「가정」(물가·수익률처럼 아무도 모르는 앞날)은 projection.js의 assumptions에 있다.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./rough.js'), require('./future.js'));
  else root.OwnProfile = factory(root.Rough, root.TaxPensionFuture);
})(typeof self !== 'undefined' ? self : this, function (Rough, Fut) {
  'use strict';
  // 어림 규칙. 화면에도 이 값을 그대로 보인다
  const RULE = { infl: 0.02, ret: 0.03, less: 0.15, less75: 0.25, quit: 60, from: 28, gross: 1.2, official: 0.69, highLine: 55000000, psYears: 15 };
  // 답의 칸과 받아 주는 범위. 옮긴 파일을 읽을 때도 이 칸만, 이 범위만 받는다
  const F = { by: ['n', 1936, 2010], job: ['s', ['work', 'self', 'done']], pay: ['n', 0, 1e8], high: ['s', [true, false, null]], assets: ['n', 0, 1e11], living: ['n', 1e5, 1e8], np: ['n?', 0, 1e7], ps: ['n', 0, 1e10],
    quit: ['n?', 40, 80], sev: ['n?', 0, 1e10], spouse: ['s', ['none', 'work', 'dep', 'regional', null]], spouseUntil: ['n?', 2026, 2100], home: ['n?', 0, 1e11],
    who: ['s', ['me', 'mom', 'dad', 'try']], spousePay: ['n?', 0, 1e8], endPay: ['n?', 0, 1e8], endUntil: ['n?', 2026, 2100],
    ten: ['n?', 0, 60], sevNow: ['n?', 0, 1e10], worked: ['n?', 0, 65], left: ['n?', -1e7, 1e8], mixed: ['s', [true, null]],
    // 판 1.7: 앞으로 크게 나갈 돈(null이면 아직 안 물어봄, []이면 없음)과 「이 중에 있는 것만」(plus가 true면 물어봄)
    big: ['big'], plus: ['s', [true, null]], ot: ['n?', 0, 1e11], otRent: ['n?', 0, 1e8], otSell: ['n?', 2026, 2100], pv: ['n?', 0, 1e8], pvFrom: ['n?', 1980, 2100], pvYears: ['n?', 1, 60], gov: ['n?', 0, 1e7], peak: ['s', [true, null]], spNp: ['n?', 0, 1e7] };   // 판 1.3: 모르는 금액을 어림할 쉬운 답(다닌 햇수·지금까지 쌓인 퇴직금·일한 햇수·한 달에 남는 돈), mixed: 모은 돈에 연금통장이 들어 있음
  // 크게 나갈 돈의 갈래: [이름, 처음 골라 둘 금액, 몇 살쯤(없으면 몇 년 뒤)]
  const BIG = { wed: { name: '자녀 결혼', amt: 5e7, age: 62 }, car: { name: '차 바꾸기', amt: 3e7, in: 3 }, buy: { name: '집 사기', amt: 1e8, in: 3 }, fix: { name: '집수리·큰 여행', amt: 2e7, in: 3 }, debt: { name: '한 번에 갚을 빚', amt: 5e7, in: 5 }, etc: { name: '그 밖의 큰돈', amt: 3e7, in: 5 } };
  const bigSum = (a, Y) => (a.big || []).filter(b => b.y >= Y).reduce((s, b) => s + b.amt, 0);
  const SOFT = ['pay', 'assets', 'living', 'ps'];   // 앱이 먼저 골라 둔 값. 손대지 않으면 「어림」으로 셈(26.12.24, 판 1.1)
  const NEED = ['by', 'job', 'pay', 'assets', 'living', 'ps'];
  const START = { by: null, job: 'work', pay: 3000000, high: null, assets: 30000000, living: 2000000, np: null, ps: 0, quit: null, sev: null, spouse: null, spouseUntil: null, home: null, who: 'me', spousePay: null, endPay: null, endUntil: null, ten: null, sevNow: null, worked: null, left: null, mixed: null, big: null, plus: null, ot: null, otRent: null, otSell: null, pv: null, pvFrom: null, pvYears: null, gov: null, peak: null, spNp: null };

  function clean(o) {
    if (!o || typeof o !== 'object') return null;
    const r = { ...START };
    for (const k of Object.keys(F)) {
      const [t, a, b] = F[k], v = o[k]; if (v === undefined) continue;
      if (t === 'big') { if (v === null) { r[k] = null; continue; } if (!Array.isArray(v) || v.length > 6) return null; const l = [];
        for (const x of v) { if (!x || !Object.prototype.hasOwnProperty.call(BIG, x.k) || l.some(z => z.k === x.k) || !Number.isFinite(x.amt) || x.amt < 0 || x.amt > 1e10 || !Number.isInteger(x.y) || x.y < 2026 || x.y > 2100) return null; l.push({ k: x.k, amt: Math.round(x.amt), y: x.y }); } r[k] = l; }
      else if (t === 's') { if (!a.includes(v)) return null; r[k] = v; }
      else if (v === null) { if (t !== 'n?') return null; r[k] = null; }
      else { if (typeof v !== 'number' || !Number.isFinite(v) || v < a || v > b) return null; r[k] = Math.round(v); }
    }
    r.soft = Array.isArray(o.soft) ? SOFT.filter(k => o.soft.includes(k)) : [];   // 옛 판에서 넣은 답에는 없음 → 모두 내가 넣은 것으로 둠
    if (NEED.some(k => r[k] === null)) return null;
    if (r.job !== 'work') { r.ten = r.sevNow = null; r.peak = null; }
    if (!r.ot) r.ot = r.otRent = r.otSell = null; if (!r.pv) r.pv = r.pvFrom = r.pvYears = null; if (!r.gov) r.gov = null;
    if (r.spouse === 'none' || !r.spouse) r.spNp = null;
    if (r.job === 'done') r.left = null;
    if (r.left !== null) r.living = Math.max(F.living[1], Math.min(F.living[2], Rough.living(r)));   // 남는 돈으로 어림한 생활비는 월급이 바뀌면 따라 바뀜
    return r;
  }
  const dateOk = (d) => typeof d === 'string' && /^20\d\d-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(d);

  const mw = (w) => Math.round(w / 1e4).toLocaleString('ko-KR') + '만원';
  // 국민연금은 1988년에 시작해서 그 전 해는 안 셈
  // 어림값: 답과 넣은 날(at)만으로 정해짐
  function guess(a, E, at) {
    const Y = Number(at.slice(0, 4)), by = a.by, age = Y - by, done = a.job === 'done';
    const quit = done ? null : Math.max(a.quit ?? RULE.quit, age), R = done ? Y - 1 : by + quit, gross = a.pay * RULE.gross, join = Math.min(by + RULE.from, Y);
    const npFrom = Math.max(join, 1988), end = Math.min(by + 60, R + 1), months = Math.max(0, (end - npFrom) * 12), kind = a.peak ? 'peak' : 'avg', real = done ? 1 : Fut.real(kind, { by, job: a.job, from: Y }, R), grow = Math.pow(1 + RULE.infl, Math.max(0, R - Y)) * real;   // real: 물가를 뺀 월급이 그만둘 때 지금의 몇 배인지(future.js)
    const s = E.npShortfall({ months, fullPay: done ? E.pick('NP_A_VALUE', `${Y}-12-31`).rows[0].rate : gross, date: `${Y}-12-31` });
    const sevYears = Math.max(1, R - join + 1), old = a.job === 'work' ? Math.round(gross * grow * sevYears / 1e6) * 1e6 : 0;
    // 쉬운 답이 있으면 그것으로 어림(rough.js), 없으면 예전처럼 나이로 어림
    const easy = a.job === 'work' && a.sev === null && (a.ten !== null || a.sevNow !== null), sev0 = easy ? Rough.sev({ pay: a.pay, ten: a.ten, now: a.sevNow, at, R, real }) : old, govCut = !!a.gov && a.job === 'work' && a.sevNow === null, sev = govCut ? Rough.govSev(sev0, (easy ? a.ten : Y - join) + Rough.restYears(at, R)) : sev0;
    const easyNp = !done && a.np === null && a.worked !== null ? Rough.np({ pay: a.pay, job: a.job, worked: a.worked, age, quit: R - by, Y }, E) : null;
    // 국민연금은 2002년부터 낸 보험료 몫만 세금을 매김 → 가입한 달 가운데 2002년 뒤의 몫
    const share = months > 0 ? Math.max(0, Math.min(1, (end - Math.max(npFrom, 2002)) / Math.max(1, end - npFrom))) : 1;
    return { Y, age, R, quit: R - by, gross, join, npFrom, months, easy, easyNp, avg: easy ? Rough.gross(a.pay) : gross, sevJoin: easy ? Math.min(Y, Math.max(by + 15, Y - Math.round(a.sevNow !== null ? a.sevNow / Math.max(1, Rough.gross(a.pay)) : a.ten))) : join, np: easyNp ? easyNp.won : Math.round(s.loss / 1e4) * 1e4, sev, sev0, govCut, kind, spNp: a.spouse === 'work' ? Rough.spNp(a.spousePay || 0, E, Y) : 0, sevYears, grow, real, share: Math.round(share * 100) / 100, high: gross * 12 > RULE.highLine };
  }

  // 옮긴 답 → 입력. HP: 집 셈(house-plan.js)
  function build(ansIn, E, at, HP) {
    const a = clean(ansIn); if (!a) throw new Error('답이 모자라요');
    const g = guess(a, E, at), { Y, R } = g, by = a.by, done = a.job === 'done', w = {};
    if (!done) for (let y = Y; y <= R; y++) w[y] = Math.round(a.pay * 12 * Math.pow(1 + RULE.infl, y - Y) * Fut.real(g.kind, { by, job: a.job, from: Y }, y));
    const sev = a.sev ?? g.sev, own = a.np ?? (a.gov ? 0 : g.np), np = own + (a.gov || 0), spNp = a.spouse && a.spouse !== 'none' ? a.spNp ?? g.spNp : 0, npAge = E.npStartAge(by, `${Math.max(by + 60, 2026)}-01-01`).age;
    const official = a.home ? a.home * RULE.official : 0, until = a.spouse === 'work' ? (a.spouseUntil ?? by + 65) : null, soft = (k) => a.soft.includes(k);
    const profile = {
      src: 'own', birth: `${by}-07-01`, startYear: Y, asOf: at, livingBaseYear: Y, wageNet: w, wageIndexed: Y,
      retire: { mid: null, final: { date: `${R}-12-31`, start: `${g.sevJoin}-01-01`, amount: sev, toIRP: false, ...(a.sev === null ? { indexed: true } : {}) }, irpYears: 10, serviceStart: `${g.sevJoin}-01-01`, avgMonthly: Math.round(g.avg), peakRates: [] },
      accounts: a.ps ? [{ id: 'ps', name: '연금저축', balance: a.ps, nonCredited: 0, startYear: Math.max(R + 1, by + 55, Y), years: RULE.psYears }] : [],
      legacy: a.pv ? { name: '연금보험', segments: [{ from: a.pvFrom ?? by + 65, to: a.pvYears ? (a.pvFrom ?? by + 65) + a.pvYears - 1 : by + 120, annual: a.pv * 12 }], extras: [] } : null,
      ...(a.gov ? { npName: '공무원연금 등', basicOut: true } : {}), ...(spNp ? { spouseNp: { startYear: by + npAge, startMonth: 1, monthly: spNp, baseYear: Y, ...(a.spNp === null ? { guess: true } : {}) } } : {}),
      ...(a.ot ? { other: { price: a.ot, official: Math.round(a.ot * RULE.official), from: Y, rent: a.otRent || 0, sell: a.otSell && a.otSell >= Y ? a.otSell : null } } : {}),
      np: { monthlyAtStart: np, baseYear: Y, quoteYear: Y, earlyMonths: 0, deferMonths: 0, taxableShare: g.share }, housing: null,
      assets: a.assets, isa: 0, livingAnnual: a.living * 12, big: (a.big || []).filter(b => b.amt && b.y >= Y).map(b => ({ year: b.y, amount: b.amt, name: BIG[b.k].name })), lowIncome: !(a.high ?? g.high),
      propertyBaseByYear: a.home ? [{ from: Y, value: Math.round(official * HP.lowRatio(official)), growth: RULE.infl }] : [],
      spouseInsured: a.spouse === 'work', spouseInsuredUntil: until, spouse: a.spouse || 'none', deposit: 0,
      assume: { returnRate: RULE.ret, returnNet: true, houseTax: true, dropAfterRetire: RULE.less, dropAfter75: RULE.less75, horizonAge: 100, warnAge: 90, inflation: RULE.infl },
      ...(a.home ? { homeNow: { price: a.home, cost: a.home, since: Y - 10, extraRate: 0.03 } } : {}),
      ...(until && a.spousePay ? { spouseWage: { monthly: a.spousePay, until, baseYear: Y } } : {}), ...(a.endPay && a.endUntil ? { ending: { monthly: a.endPay, until: a.endUntil } } : {}),
    };
    if (a.sev === null && a.job !== 'work') profile.retire.final.amount = 0;
    Fut.attach(profile, { by, job: a.job, from: Y, wage: g.kind }, R);
    const realTxt = Math.abs(g.real - 1) > 1e-9 ? ` × 나이에 따라 달라지는 월급 ${Math.round(g.real * 1000) / 1000}배` : '';
    const est = [], guessTxt = '아직 안 골라서 앱이 먼저 골라 둔 금액으로 셈했어요', payName = a.job === 'self' ? '버는 돈' : '월급';   // 안 넣어서 어림한 칸
    if (!done && soft('pay')) est.push({ k: 'pay', icon: '💵', name: payName, val: `월 ${mw(a.pay)}`, how: guessTxt });
    if (soft('assets')) est.push({ k: 'assets', icon: '🐖', name: '모아 둔 돈', val: eokMan(a.assets), how: guessTxt });
    if (a.left !== null) est.push({ k: 'living', icon: '🍚', name: '생활비', val: `월 ${mw(a.living)}`, how: `버는 돈에서 남는 돈 ${mw(a.left)}${a.endPay ? `과 다달이 갚는 돈 ${mw(a.endPay)}` : ''}을 빼서 셈했어요` });
    else if (soft('living')) est.push({ k: 'living', icon: '🍚', name: '생활비', val: `월 ${mw(a.living)}`, how: guessTxt });
    if (a.mixed && !a.ps) est.push({ k: 'ps', icon: '🏦', name: '연금통장', val: '모은 돈에 넣음', how: '연금통장에 든 돈을 따로 알려 주면 세금까지 더 맞게 셈해요' });
    else if (soft('ps')) est.push({ k: 'ps', icon: '🏦', name: '연금통장', val: a.ps ? eokMan(a.ps) : '없음', how: guessTxt });
    if (a.job === 'work' && a.sev === null) est.push({ k: 'sev', icon: '💼', name: '퇴직금', val: eokMan(g.sev), how: g.easy ? (a.ten !== null ? `지금 회사에 ${a.ten}년 다녔고 ${R}년까지 더 다니는 것으로 셈했어요` : `지금까지 쌓인 ${eokMan(a.sevNow)}에 ${R}년까지 더 쌓일 돈을 보탰어요`) + `. 세금 떼기 전 월급은 ${mw(Rough.gross(a.pay))}쯤으로 봤어요${g.govCut ? '. 공무원은 퇴직금 대신 퇴직수당을 받아서 줄여 셈했어요' : ''}` : `세금 떼기 전 월급을 손에 쥐는 월급의 ${RULE.gross}배로 보고, ${g.join}년부터 ${R}년까지 ${g.sevYears}년을 다닌 것으로 셈했어요` });
    if (!done && a.quit === null) est.push({ k: 'quit', icon: '🗓️', name: '그만두는 때', val: `${g.quit}세`, how: '회사 정년은 법으로 60세부터라서 60세로 봤어요' });
    if (a.np === null && !a.gov) est.push({ k: 'np', icon: '🪙', name: '국민연금', val: `월 ${mw(g.np)}`, how: g.easyNp ? `지금까지 ${a.worked}년 일했고, 보험료를 모두 ${Math.round(g.easyNp.years)}년 내는 것으로 셈했어요. 지금 돈 기준이에요${g.np ? '' : '. 10년을 못 채우면 다달이 받는 연금이 없어요'}` : `${g.npFrom}년부터 ${Math.round(g.months / 12)}년 동안 ${done ? '가입자 평균 월급으로' : '지금 월급으로'} 보험료를 낸 것으로 셈했어요. 지금 돈 기준이에요` });
    if (a.spouse === null) est.push({ k: 'spouse', icon: '💑', name: '배우자', val: '없음', how: '배우자가 직장에 다니면 건강보험료가 줄 수 있어요' });
    if (a.spouse === 'work' && a.spNp === null && g.spNp) est.push({ k: 'spNp', icon: '👫', name: '배우자 국민연금', val: `월 ${mw(g.spNp)}`, how: `지금 월급으로 ${Rough.A.spouse.years}년 동안 보험료를 낸 것으로 셈했어요. 지금 돈 기준이에요` });
    if (a.big === null) est.push({ k: 'big', icon: '🎁', name: '크게 나갈 돈', val: '안 넣음', how: '자녀 결혼, 차, 집수리처럼 앞으로 크게 나갈 돈이 있으면 답이 많이 바뀌어요' });
    if (a.home === null) est.push({ k: 'home', icon: '🏠', name: '집', val: '안 넣음', how: '집이 있으면 집 세금과 건강보험료가 더해져요' });
    const mine = [['by', '태어난 해', `${by}년`], ...(done || soft('pay') ? [] : [['pay', payName, `월 ${mw(a.pay)}`]]), ...(soft('assets') ? [] : [['assets', a.mixed ? '모은 돈(연금통장까지)' : '모아 둔 돈', eokMan(a.assets)]]), ...(soft('living') || a.left !== null ? [] : [['living', '생활비', `월 ${mw(a.living)}`]]),
      ...(a.endPay && a.endUntil ? [['endPay', '언젠가 끝나는 돈', `월 ${mw(a.endPay)} · ${a.endUntil}년까지`]] : []), ...(soft('ps') || (a.mixed && !a.ps) ? [] : [['ps', '연금통장', a.ps ? eokMan(a.ps) : '없음']]),
      ...(a.quit !== null && !done ? [['quit', '그만두는 때', `${g.quit}세`]] : []), ...(a.sev !== null && a.job === 'work' ? [['sev', '퇴직금', a.sev ? eokMan(a.sev) : '없음']] : []), ...(a.np !== null ? [['np', '국민연금', a.np ? `월 ${mw(a.np)}` : '없음']] : []),
      ...(a.spouse !== null ? [['spouse', '배우자', { none: '없음', work: a.spousePay ? `직장에 다님 · 월 ${mw(a.spousePay)}` : '직장에 다님', dep: '내 건강보험에 있음', regional: '건강보험료 따로 냄' }[a.spouse]]] : []), ...(a.home !== null ? [['home', '집', a.home ? eokMan(a.home) : '없음']] : []),
      ...(a.big !== null ? [['big', '크게 나갈 돈', bigSum(a, Y) ? eokMan(bigSum(a, Y)) : '없음']] : []), ...(a.ot ? [['ot', '살지 않는 집·땅·상가', eokMan(a.ot)]] : []), ...(a.pv ? [['pv', '연금보험', `월 ${mw(a.pv)}`]] : []), ...(a.gov ? [['gov', '공무원·사학·군인연금', `월 ${mw(a.gov)}`]] : []), ...(a.peak ? [['peak', '임금피크', '있음']] : []), ...(a.spNp ? [['spNp', '배우자 국민연금', `월 ${mw(a.spNp)}`]] : [])].map(([k, name, val]) => ({ k, name, val }));
    const assumed = [...(a.ps ? ['연금저축은 그만둔 다음 해부터(55세 뒤) 15년에 나눠 꺼내요'] : []), '퇴직금은 한 번에 받아요. 나눠 받는 방법은 「연금」에서 볼 수 있어요', ...(a.home ? [`세금을 매기는 집값은 시세의 ${Math.round(RULE.official * 100)}%예요`, '집은 10년 전에 샀고, 산 값은 지금 값과 같아요'] : []), ...((a.big || []).some(b => b.k === 'buy') ? ['집을 사는 해에는 내 돈으로 내는 금액만 빼요. 산 집의 세금은 안 넣었어요'] : []), ...(a.job === 'self' ? ['가게나 프리랜서의 세금과 건강보험료는 따로 안 셈해요. 다 내고 남는 돈을 넣은 것으로 봐요'] : [])];
    const why = a.job === 'work' ? [{ id: 'retire_final', title: '그만둘 때 퇴직금', value: sev, rule: '근로자퇴직급여 보장법 제8조① 계속근로 1년에 30일분 평균임금',
      assume: g.govCut ? ['공무원이 받는 퇴직수당은 회사 퇴직금의 6.5~39%예요. 다닌 햇수가 길수록 비율이 커요', Fut.wageSay(profile)] : g.easy ? [Fut.wageSay(profile), '마지막 월급에 다닌 햇수를 곱해요', '중간에 미리 받은 퇴직금은 없어요'] : a.sev === null ? ['세금 떼기 전 월급은 손에 쥐는 월급의 1.2배예요', Fut.wageSay(profile), `${RULE.from}세부터 한 회사에 계속 다녀요`] : ['넣은 금액 그대로 받아요. 물가가 올라도 안 바꿔요'],
      formula: g.easy ? `세금 떼기 전 월급 ${mw(Rough.gross(a.pay))} × (1 + 물가 ${Rough.A.wageGrow * 100}%)^${Math.max(0, R - Y)}년${realTxt} × (${a.ten !== null ? `지금까지 ${a.ten}년` : `지금까지 쌓인 ${mw(a.sevNow)} ÷ 월급`} + 앞으로 ${Rough.restYears(at, R).toFixed(1)}년) = ${mw(g.sev0)}${g.govCut ? `\n공무원 퇴직수당 비율을 곱하면 ${mw(sev)}` : ''}(100만원 단위로 둥글게)` : a.sev === null ? `지금 월급 ${mw(a.pay)} × ${RULE.gross} × (1 + 물가 ${RULE.infl * 100}%)^${Math.max(0, R - Y)}년${realTxt} × 다닌 햇수 ${g.sevYears}년 = ${mw(g.sev0)}${g.govCut ? `\n공무원 퇴직수당 비율을 곱하면 ${mw(sev)}` : ''}(100만원 단위로 둥글게)` : `내가 넣은 금액 ${mw(sev)}`, source: '내가 넣은 숫자' }] : [];
    return { profile, est, mine, assumed, why, guess: g, npAge };
  }
  const eokMan = (w) => { const m = Math.round(w / 1e4), e = Math.floor(m / 1e4), r = m % 1e4; return m < 1e4 ? mw(w) : `${e.toLocaleString('ko-KR')}억${r ? ' ' + r.toLocaleString('ko-KR') + '만' : ''}원`; };

  // ---- 파일로 옮기기 ----
  const KIND = 'tax-pension-own';
  function toFile(s, picks, tries, today) { return JSON.stringify({ kind: KIND, v: 1, fut: 1, savedAt: today, own: { a: clean(s.a), at: s.at }, picks: picks || {}, tries: tries || [] }, null, 1); }
  // 바꿔 본 답은 아는 칸의 숫자·참거짓·짧은 낱말만 받음(남이 만든 파일에 다른 것이 들어 있어도 화면에 안 나감)
  const plainOk = (v) => v === null || typeof v === 'boolean' || (typeof v === 'number' && Number.isFinite(v)) || (typeof v === 'string' && /^[\w-]{1,20}$/.test(v));
  function cleanPicks(o, GROUP) { const r = {}; if (!o || typeof o !== 'object') return r;
    for (const k of Object.keys(o)) { if (!Object.prototype.hasOwnProperty.call(GROUP, k)) continue; const v = o[k];
      if (k === 'plan') { if (v && typeof v === 'object' && Number.isInteger(v.start) && Number.isInteger(v.years) && ['both', 'irp', 'ps'].includes(v.first)) r.plan = { start: v.start, years: v.years, first: v.first }; }
      else if (plainOk(v)) r[k] = v; } return r; }
  function cleanTries(l, ids) { return !Array.isArray(l) ? [] : l.filter(t => t && ids.includes(t.id) && t.a && Number.isFinite(t.a.year)).slice(0, ids.length).map(t => ({ id: t.id, on: t.on === true, a: Object.fromEntries(Object.entries(t.a).filter(([k, v]) => /^\w{1,20}$/.test(k) && plainOk(v))) })); }
  function fromFile(text, GROUP, ids) {
    let j; try { j = JSON.parse(text); } catch (e) { return { error: '이 앱에서 저장한 파일이 아니에요.' }; }
    if (!j || j.kind !== KIND || !j.own) return { error: '이 앱에서 저장한 파일이 아니에요.' };
    const a = clean(j.own.a); if (!a || !dateOk(j.own.at)) return { error: '파일이 망가졌거나 값이 이상해서 안 가져왔어요.' };
    return { own: { a, at: j.own.at }, picks: cleanPicks(j.picks, GROUP), tries: cleanTries(j.tries, ids), savedAt: dateOk(j.savedAt) ? j.savedAt : null };
  }
  return { BIG, bigSum, RULE, START, SOFT, clean, dateOk, guess, build, toFile, fromFile, cleanPicks, cleanTries };
});
