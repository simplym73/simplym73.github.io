/* 세금·연금 미리 준비 앱 — 주택연금과 실업급여 셈 (26.12.26, 판 1.8)
 * - 둘 다 처음에는 안 넣는다. 화면에서 「받아요」를 고른 때만 들어간다(scenario.js의 hpOn·hpAge·leave).
 * - 숫자는 모두 숫자 표(numbers.js)의 HB_·UB_ 줄에서 읽는다. 시트에 적힌 금액이 있으면 그 금액이 먼저다.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./numbers-read.js'));
  else root.AddIncome = factory(root.TaxPensionNumbers);
})(typeof self !== 'undefined' ? self : this, function (N) {
  'use strict';
  const won = (v) => Math.round(v).toLocaleString('ko-KR') + '원', yearOf = (d) => Number(String(d).slice(0, 4)), monthOf = (d) => Number(String(d).slice(5, 7));
  const infl = (p) => (p.assume && p.assume.inflation) || 0;
  const AGE = N.n('HB_AGE'), LINE = N.n('HB_LINE'), PRICE = N.n('HB_PRICE');
  // 표에 없는 나이는 앞뒤 두 줄 사이를 같은 비율로 늘려 메움(67세로 맞춰 보니 공사 계산기와 0.2% 안)
  function curve(code, age) {
    const l = N.list(code), g = Math.min(age, l[l.length - 1].lo); let i = l.findIndex(r => r.lo >= g); if (i < 1) i = 1;
    const a = l[i - 1], b = l[i]; return { won: a.rate * Math.pow(b.rate / a.rate, (g - a.lo) / (b.lo - a.lo)), base: a.base };
  }
  // 나이(만)와 집값 → 다달이 받는 돈. 집값에 비례하고, 나이마다 한도가 있음
  function payAt(age, price) {
    const v = Math.min(price, PRICE), r = curve('HB_PAY', age), top = curve('HB_TOP', age).won, m = r.won * v / r.base;
    return { monthly: Math.floor(Math.min(m, top) / 10) * 10, top: m > top + 1, cut: price > PRICE };
  }
  const fullAge = (birth, y, m) => y - yearOf(birth) - (m <= monthOf(birth) ? 1 : 0);   // 그달 1일의 만 나이
  // 고를 수 있는 가장 이른 나이: 55세, 내년, 살 집이면 산 다음 해
  function minAge(p, H, nowYear) { const h = H.homeOf(p); return h ? Math.max(AGE, nowYear + 1 - yearOf(p.birth), h.plan ? h.year + 1 - yearOf(p.birth) : 0) : null; }
  // 그 나이 생일 다음 달부터 받는 주택연금
  function homePay(p, age, H, nowYear) {
    const h = H.homeOf(p), lo = minAge(p, H, nowYear); if (!h) return { ok: false, why: 'nohome', text: '계획에 집이 없어서 주택연금을 넣을 수 없어요.' };
    const g = Math.max(lo, age), bm = monthOf(p.birth), from = yearOf(p.birth) + g + (bm === 12 ? 1 : 0), startMonth = bm === 12 ? 1 : bm + 1;
    const price = Math.round(H.valueAt(h, from, infl(p))), base = H.baseAt(p, from), official = Math.round(base ? p.baseRule === '60' ? base / H.NORMAL : H.officialFrom(base) : price * N.n('HP_REAL'));
    const moreH = p.estate ? p.estate.houses.filter(x => !x.sell || from <= x.sell).reduce((t, x) => t + x.off * Math.pow(1 + infl(p), from - (p.startYear || from)), 0) : 0;   // 다른 집까지 더한 공시가격으로 봄
    if (moreH > 0 && official <= LINE && official + moreH > LINE) return { ok: false, why: 'many', age: g, from, price, official, text: `${from}년에 집을 모두 더한 공시가격이 ${LINE / 1e8}억원을 넘을 것 같아요. 그러면 3년 안에 한 채를 팔아야 주택연금을 이어 갈 수 있어서 안 넣었어요.` };
    if (official > LINE) return { ok: false, why: 'high', age: g, from, price, official, text: `${from}년에 집의 공시가격이 ${LINE / 1e8}억원을 넘을 것 같아서 주택연금에 못 들어요.` };
    const sp = p.spouseBirth && p.spouse !== 'none' ? fullAge(p.spouseBirth, from, startMonth) : null, young = sp !== null && sp < g ? sp : null, x = payAt(young ?? g, price);
    return { ok: true, age: g, from, startMonth, price, official, young, ...x };
  }
  const homeSay = (x) => `${x.from}년 집값 ${won(x.price)}${x.cut ? ` → 한도 ${PRICE / 1e8}억원` : ''}, 만 ${x.young ?? x.age}세${x.young !== null && x.young !== undefined ? '(부부 가운데 어린 쪽)' : ''} → 월 ${won(x.monthly)}${x.top ? '(그 나이의 한도)' : ''}`;

  // 실업급여를 셈에 넣을 수 있는지. R: 그만두는 해
  function jobless(p, { R, pay, years, nowYear }) {
    const age = R - yearOf(p.birth);
    if (p.npName || (p.occ && p.occ.me && p.occ.me.st === 'job')) return { ok: false, why: 'gov' };
    if ((p.future && p.future.job && p.future.job !== 'work') || !(pay > 0) || !(p.wageNet && p.wageNet[R] > 0)) return { ok: false, why: 'job' };
    if (R < nowYear) return { ok: false, why: 'past' };
    if (age - years >= N.n('UB_LATE')) return { ok: false, why: 'old', text: `${N.n('UB_LATE')}세가 지나 들어간 회사를 그만두면 실업급여를 못 받아서 안 넣었어요.` };
    const at = `${R}-12-31`, hi = N.row('UB_HIGH', null, at), lo = N.row('UB_LOW', null, at), up = (r) => Math.round(r.rate * Math.pow(1 + infl(p), Math.max(0, R - yearOf(r.from))));
    const high = up(hi), low = Math.min(high, up(lo)), raw = pay * 12 / 365 * N.n('UB_RATE'), day = Math.round(Math.max(low, Math.min(high, raw)));
    const row = N.list('UB_DAYS').filter(r => (r.seq > 5) === (age >= N.n('UB_OLD'))).find(r => years >= r.lo && (r.hi === null || years < r.hi)), days = row.rate;
    return { ok: true, year: R + 1, day, days, amount: day * days, high, low, capped: raw > high ? 'high' : raw < low ? 'low' : '', years: Math.floor(years), age };
  }
  const joblessSay = (x) => `하루 ${won(x.day)}${x.capped === 'high' ? '(상한)' : x.capped === 'low' ? '(하한)' : ''} × ${x.days}일 = ${won(x.amount)}\n(${x.age}세에 그만둠, 고용보험에 ${x.years}년 듦)`;
  const LAW = { home: '한국주택금융공사법 제43조의11 · 시행령 제28조의9\n월 금액은 한국주택금융공사가 26.3.1부터 쓰는 표(종신지급 정액형)', job: '고용보험법 제45조·제46조(하루 금액) · 제10조②(65세가 지나 새로 들어간 회사면 못 받음) · 제50조와 별표 1(날수) · 소득세법 제12조3호마목(소득세 없음)' };
  return { AGE, LINE, PRICE, payAt, minAge, homePay, homeSay, jobless, joblessSay, LAW };
});
