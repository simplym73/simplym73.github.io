/* 세금·연금 미리 준비 앱 — 연금통장에 넣고 돌려받는 세금의 끝 (26.12.26, 판 1.7.1)
 * 그해 낼 소득세보다 많이 돌려받을 수는 없다(소득세법 제61조③). 낼 세금은 월급으로 어림하고, 카드나 병원비 같은 다른 공제는 모르니 안 넣는다.
 * 여기 적은 숫자는 법 조문의 금액이고, 해마다 바뀌는 요율·한도·세율은 셈틀(engine)이 읽는 기준표에서 가져온다. 아무것도 저장하지 않는다.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./rough.js'));
  else root.Credit = factory(root.Rough);
})(typeof self !== 'undefined' ? self : this, function (Rough) {
  'use strict';
  const LAW = '소득세법 제61조③(낸 세금보다 많이 깎아 줄 수는 없고, 못 깎은 몫은 공제를 안 받은 것으로 봄) · 제47조 · 제59조 · 제59조의4⑨';
  const ONE = 1500000, OLD = { age: 70, won: 1000000 };                       // 한 사람 몫(제50조①), 70세부터 더 빼 주는 몫(제51조①1호)
  const STD = { work: 130000, etc: 70000 };                                    // 표준세액공제(제59조의4⑨)
  const UI = 0.009;                                                            // 월급에서 떼는 고용보험료(보험료징수법 시행령 제12조)
  // 월급에서 먼저 빼 주는 금액(제47조①): [넘는 금액, 기본, 비율], 모두 합쳐 2,000만원까지
  const WD = [[100000000, 14750000, .02], [45000000, 12000000, .05], [15000000, 7500000, .15], [5000000, 3500000, .4], [0, 0, .7]], WD_CAP = 20000000;
  // 월급 세금에서 깎아 주는 몫(제59조①②): [넘는 월급, 가장 많이, 줄어드는 비율, 가장 적게]
  const WC_LINE = 1300000, WC = [[120000000, 500000, .5, 200000], [70000000, 660000, .5, 500000], [33000000, 740000, .008, 660000], [0, 740000, 0, 740000]];
  const yearOf = (d) => Number(String(d).slice(0, 4));

  // 세금 떼기 전 한 해 월급 → 월급에서 빼 주는 금액을 뺀 소득
  function wageIncome(g) { if (!(g > 0)) return 0; const [lo, base, rate] = WD.find(r => g > r[0]); return g - Math.min(WD_CAP, Math.floor(base + (g - lo) * rate)); }
  function wageCredit(tax, g) { if (!(tax > 0)) return 0; const [lo, base, cut, least] = WC.find(r => g > r[0]) || WC[3];
    return Math.min(Math.floor(tax <= WC_LINE ? tax * .55 : WC_LINE * .55 + (tax - WC_LINE) * .3), Math.max(least, Math.floor(base - (g - lo) * cut))); }
  // 통장에 들어오는 한 해 돈 → 세금 떼기 전 한 해 월급(어림)
  const grossYear = (net) => net > 0 ? Rough.gross(net / 12) * 12 : 0;

  // 연금통장 공제를 받기 전에 남아 있는 소득세(지방소득세 빼고). gross: 세금 떼기 전 월급, biz: 가게에서 남은 돈, ded: 나와 배우자 몫으로 빼는 금액
  function owed(E, { gross = 0, biz = 0, ded = ONE, date }) {
    const top = E.pick('NP_INCOME_CAP', date).rows[0].hi * 12, np = E.pick('NP_CONTRIB', date).rows[0].rate, inc = wageIncome(gross);
    const own = Math.min(gross, top) * np / 2 + Math.min(biz, top) * np;                                       // 국민연금 보험료는 모두 빼 줌(제51조의3)
    const ins = gross * (E.pick('HI_RATE', date).rows[0].rate / 2 * (1 + E.pick('LTC_RATIO', date).rows[0].rate) + UI);   // 월급에서 뗀 건강·고용보험료(제52조①)
    const tax = (cut) => { const t = E.incomeTax(Math.max(0, inc + biz - ded - own - cut), date); return Math.max(0, t - (inc > 0 ? wageCredit(Math.round(t * inc / (inc + biz)), gross) : 0)); };
    return Math.floor(gross > 0 ? Math.min(tax(ins), Math.max(0, tax(0) - STD.work)) : Math.max(0, tax(0) - STD.etc));
  }

  // 나와 배우자 몫으로 빼 주는 금액. 배우자는 그해 월급이 없을 때만(제50조①2호)
  function deduct(p, y) {
    const old = (b) => y - yearOf(b) >= OLD.age ? OLD.won : 0, working = p.spouse === 'work' && (p.spouseInsuredUntil ? y <= p.spouseInsuredUntil : true);
    return ONE + old(p.birth) + ((p.spouse === 'dep' || p.spouse === 'work') && !working ? ONE + old(p.spouseBirth || p.birth) : 0);
  }

  // 그해 돌려받을 수 있는 소득세의 끝(won). 월급을 모르는 해는 끝이 없는 것으로 봄
  function room(E, p, y) {
    const w = p.wageNet && p.wageNet[y]; if (w === undefined || w === null) return Infinity;
    const self = !!(p.future && p.future.job === 'self');
    return owed(E, { gross: self ? 0 : grossYear(w), biz: self ? w : 0, ded: deduct(p, y), date: `${y}-12-31` });
  }
  // 넣은 돈 가운데 세금을 돌려받는 몫. won: 남은 소득세, want: 한도 안의 금액, rate: 돌려받는 비율(소득세)
  const usable = (won, want, rate) => won === Infinity ? want : Math.min(want, Math.floor(won / rate));

  /* 그해 연금통장에 넣고 실제로 돌려받을 수 있는 끝. can: 세금을 돌려받는 넣은 돈의 끝, full: 법의 한도를 다 쓸 수 있나,
     put: 앱이 권하는 금액(10만원 단위, 50만원도 안 되면 0원, 앱 가정), back(넣은 돈): 돌려받는 돈(지방소득세까지) */
  function most(E, p, y) {
    const d = `${y}-12-31`, won = room(E, p, y), cap = E.pick('PEN_CREDIT_CAP', d).rows.find(x => x.name.includes('합산')).rate;
    const rate = E.pick('PEN_CREDIT_RATE', d).rows.find(x => x.seq === (p.lowIncome ? 1 : 2)).rate, loc = E.pick('LOCAL_TAX', d).rows[0].rate, can = usable(won, cap, rate);
    return { won, cap, rate, loc, can, full: can >= cap, put: can >= cap ? cap : can < 5e5 ? 0 : Math.floor(can / 1e5) * 1e5, back: (x) => Math.floor(Math.min(x, can) * rate * (1 + loc)) };
  }
  // 이미 넣기로 한 돈(used)을 돌려받고 나서 남는 소득세
  const rest = (M, used) => M.won === Infinity ? Infinity : Math.max(0, M.won - Math.floor(Math.min(used, M.can) * M.rate));

  return { LAW, wageIncome, wageCredit, grossYear, owed, deduct, room, usable, most, rest };
});
