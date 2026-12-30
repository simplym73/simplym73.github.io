/* 세금·연금 미리 준비 앱 — 한 해 세금을 다른 소득까지 합쳐 보기 (26.12.26, 판 1.8)
 * - 월급에 매기는 세금(연금통장에 넣고 돌려받을 수 있는 금액의 끝), 가족·70세 공제, 일하면 깎이는 국민연금, 이자·배당이 많을 때 더 내는 세금, 5월 신고가 필요한 해.
 * - 숫자는 모두 숫자 표(numbers.js)에서 읽고, 세율은 셈틀(engine)의 incomeTax를 쓴다. 여기서는 아무것도 저장하지 않는다.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./numbers-read.js'), require('./rough.js'));
  else root.TaxYear = factory(root.TaxPensionNumbers, root.Rough);
})(typeof self !== 'undefined' ? self : this, function (N, Rough) {
  'use strict';
  const ONE = N.n('TX_PERSON'), OLD = N.row('TX_OLD'), kin = (d) => N.n('TX_KIN', null, d), STD = { work: N.n('TX_STD', 1), etc: N.n('TX_STD', 2) }, yearOf = (d) => Number(String(d).slice(0, 4));
  const at = (l, x) => l.find(r => x > r.lo && (r.hi === null || x <= r.hi)) || l[0], WD = N.list('WD_RATE'), WC = N.list('WC_RATE'), CAP = N.list('WC_CAP'), LOW = N.all('WC_FLOOR');
  const LAW = { room: '소득세법 제61조③(낸 세금보다 많이 깎아 줄 수는 없고, 못 깎은 몫은 공제를 안 받은 것으로 봄) · 제47조 · 제59조 · 제59조의4⑨', kin: '소득세법 제50조①(가족 공제) · 제51조①1호(70세부터 더 빼 줌)', cut: '국민연금법 제63조의2(일하면 깎임)', fin: '소득세법 제14조③6호 · 제62조(이자·배당이 많으면 다른 소득과 합치되, 따로 뗀 세금보다 적지는 않게)', file: '소득세법 제70조·제73조(신고해야 하는 사람과 안 해도 되는 사람)' };

  // 세금 떼기 전 한 해 월급 → 월급에서 먼저 빼 주는 금액, 남는 소득
  function wageIncome(g) { if (!(g > 0)) return 0; const r = at(WD, g); return g - Math.min(N.n('WD_CAP'), Math.floor(r.base + (g - r.lo) * r.rate)); }
  // 월급 세금에서 깎아 주는 몫
  function wageCredit(tax, g) { if (!(tax > 0)) return 0; const r = at(WC, tax), i = CAP.indexOf(at(CAP, g)), c = CAP[i]; return Math.min(Math.floor(r.base + (tax - r.lo) * r.rate), Math.max(LOW[i], Math.floor(c.base - (g - c.lo) * c.rate))); }
  // 통장에 들어오는 한 해 돈 → 세금 떼기 전 한 해 월급(어림)
  const grossYear = (net) => net > 0 ? Rough.gross(net / 12) * 12 : 0;

  // 연금통장 공제를 받기 전에 남아 있는 소득세(국세). 카드·병원비 같은 다른 공제는 모르니 안 넣음
  // o: {gross: 세금 떼기 전 월급, biz: 가게에서 남은 돈, ded: 나와 가족 몫으로 빼는 금액, date}
  function owed(E, { gross = 0, biz = 0, ded = ONE, date }) {
    const top = E.pick('NP_INCOME_CAP', date).rows[0].hi * 12, np = E.pick('NP_CONTRIB', date).rows[0].rate, inc = wageIncome(gross);
    const own = Math.min(gross, top) * np / 2 + Math.min(biz, top) * np;                                             // 국민연금 보험료는 모두 빼 줌(소득세법 제51조의3)
    const ins = Math.min(gross * E.pick('HI_RATE', date).rows[0].rate, N.n('HI_TOP', 1) * 12) / 2 * (1 + E.pick('LTC_RATIO', date).rows[0].rate) + gross * N.n('UI_FEE');   // 월급에서 뗀 건강·고용보험료(제52조①)
    const tax = (cut) => { const t = E.incomeTax(Math.max(0, inc + biz - ded - own - cut), date); return Math.max(0, t - (inc > 0 ? wageCredit(Math.round(t * inc / (inc + biz)), gross) : 0)); };
    return Math.floor(gross > 0 ? Math.min(tax(ins), Math.max(0, tax(0) - STD.work)) : Math.max(0, tax(0) - STD.etc));
  }

  /* 그해 연금통장에 넣고 돌려받을 수 있는 금액의 끝(소득세). p: 셈에 넣는 입력, y: 해. 월급을 모르는 해는 끝이 없는 것으로 봄 */
  // yearTax: 그해 몇 달만 벌었거나(m) 그해 내는 소득세를 아는 사람(won)
  function room(E, p, y) {
    const w0 = p.wageNet && p.wageNet[y], t = p.yearTax && p.yearTax.y === y ? p.yearTax : null; if (w0 === undefined || w0 === null) return { won: Infinity, gross: null };
    const w = t && t.m !== null && t.won === null ? w0 * t.m / 12 : w0;
    const self = !!(p.future && p.future.job === 'self'), gross = self ? 0 : grossYear(w), biz = self ? w : 0, d = deduct(E, p, y, 0);
    return { won: t && t.won !== null ? t.won : owed(E, { gross, biz, ded: d.won, date: `${y}-12-31` }), gross, biz, ded: d.won };
  }
  // 더 많이 돌려받는(15%) 월급인지: 넣은 답이 먼저, 임금피크처럼 월급이 크게 준 해는 그해 월급으로(어림이라 기준보다 10% 넘게 적을 때만)
  const low = (p, r) => { if (p.lowIncome || !(r.gross > 0) || r.gross > N.n('PEN_LOW_PAY') * .9) return !!p.lowIncome; const w = p.wageRaw || p.wageNet, first = w[Object.keys(w).sort()[0]]; return r.gross < grossYear(first) * .9; };
  /* 그해 연금통장에 넣고 실제로 돌려받을 수 있는 끝. can: 세금을 돌려받는 넣은 돈(최대), full: 법의 한도를 다 쓸 수 있나, back(넣은 돈): 돌려받는 돈(지방소득세까지) */
  function most(E, p, y) {
    const d = `${y}-12-31`, r = room(E, p, y), isLow = low(p, r), cap = E.pick('PEN_CREDIT_CAP', d).rows.find(x => x.name.includes('합산')).rate;
    const rate = E.pick('PEN_CREDIT_RATE', d).rows.find(x => x.seq === (isLow ? 1 : 2)).rate, loc = E.pick('LOCAL_TAX', d).rows[0].rate, can = usable(r, cap, rate);
    return { ...r, low: isLow, cap, rate, loc, can, full: can >= cap, put: can >= cap ? cap : can < 5e5 ? 0 : Math.floor(can / 1e5) * 1e5,   // 50만원도 안 되면 권하지 않음(앱 가정)
      back: (x) => Math.floor(Math.min(x, can) * rate * (1 + loc)) };
  }
  // 넣은 돈 가운데 세금을 돌려받는 몫. want: 한도 안의 금액, rate: 돌려받는 비율(국세)
  const usable = (r, want, rate) => r.won === Infinity ? want : Math.min(want, Math.floor(r.won / rate));

  /* 나와 배우자 몫으로 빼 주는 금액. spPub: 배우자가 그해 받는 국민연금 가운데 세금을 매기는 몫 */
  function deduct(E, p, y, spPub, spOth = 0) {
    const age = y - yearOf(p.birth), l = [['나', ONE]]; if (age >= OLD.lo) l.push([`나 ${OLD.lo}세부터`, OLD.rate]);
    // 배우자: 그해 월급이 없고 연금소득이 정한 금액(27년부터 300만원) 이하일 때만. 건강보험료를 따로 내는 배우자는 다른 소득이 있을 수 있어 안 뺌
    const working = p.spouse === 'work' && (p.spouseInsuredUntil ? y <= p.spouseInsuredUntil : true);
    if ((p.spouse === 'dep' || p.spouse === 'work') && !working && !p.kidTakes && pensionIncome(E, spPub || 0, `${y}-12-31`) + spOth <= kin(`${y}-12-31`)) {   // spOth: 배우자의 합쳐 매기는 월세 소득, kidTakes: 자녀가 이미 배우자를 빼고 있음
      l.push(['배우자', ONE]); if (y - (p.spouseBirth ? yearOf(p.spouseBirth) : yearOf(p.birth)) >= OLD.lo) l.push([`배우자 ${OLD.lo}세부터`, OLD.rate]); }
    return { won: l.reduce((t, x) => t + x[1], 0), list: l };
  }
  const pensionIncome = (E, amt, date) => amt > 0 ? E.comprehensiveTax({ pensionTotal: amt, date }).pensionIncome : 0;

  /* 국민연금 세금: 같은 해 다른 소득이 있으면 합쳐서 늘어나는 몫만(다른 소득의 세금은 이미 떼고 받음) */
  function pensionTax(E, { annualPension, taxableShare, ded, other = 0, wage = false, date }) {
    const r = E.publicPensionTax({ annualPension, taxableShare, otherIncome: other, personalDeduction: ded, date }), std = wage ? 0 : STD.etc, z = other > 0 ? E.comprehensiveTax({ otherIncome: other, personalDeduction: ded, date }).tax : 0;
    const tax = Math.max(0, Math.max(0, r.tax - std) - Math.max(0, z - std)), local = Math.floor(tax * E.pick('LOCAL_TAX', date).rows[0].rate);
    return { ...r, whole: r.tax, alone: z, std, tax, localTax: local, total: tax + local };
  }

  /* 이자·배당이 기준을 넘는 해: 넘는 몫을 다른 소득과 합친 세금과 따로 뗀 세금 가운데 많은 쪽(제62조). 더 내는 몫만 돌려줌 */
  function finMore(E, { fin, base, ded, date }) {
    const line = N.row('FIN_COMP_LINE').base, wh = E.pick('FIN_WH_RATE', date).rows[0].rate; if (fin <= line) return { more: 0, tax: 0, local: 0 };
    const T = (x) => E.incomeTax(Math.max(0, x - ded), date), alone = T(base), tax = Math.max(0, Math.floor(T(base + fin - line) + line * wh - (alone + fin * wh))), local = Math.floor(tax * E.pick('LOCAL_TAX', date).rows[0].rate);
    return { tax, local, more: tax + local, over: fin - line, line, base };
  }

  /* 일해서 깎이는 국민연금(한 달). inc: 한 달 소득금액, a: 그해 가입자 평균 월급, pay: 받는 연금 */
  function workCut(inc, a, pay) {
    const over = inc - a, l = N.list('NP_CUT'); if (over < l[0].lo) return { cut: 0, over };
    const r = l.find(x => over >= x.lo && (x.hi === null || over < x.hi)), raw = r.base + (over - r.lo) * r.rate, max = pay * N.n('NP_CUT_MAX');
    return { cut: Math.round(Math.min(raw, max)), over, base: r.base, lo: r.lo, rate: r.rate, half: raw > max };
  }
  return { ONE, OLD, kin, STD, LAW, wageIncome, wageCredit, grossYear, owed, room, low, usable, most, deduct, pensionIncome, pensionTax, finMore, workCut };
});
