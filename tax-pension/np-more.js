/* 세금·연금 미리 준비 앱 — 국민연금 더 내기와 한 사람이 먼저 떠난 뒤 (26.12.26, 판 1.8)
 * - 둘 다 처음에는 안 넣는다. 「내 상황」에서 고른 때만 들어간다(scenario.js의 npKeep·npSp·npBack, alone·aloneAge·aloneLiv).
 * - 더 내기: 60세 뒤 계속 내기(국민연금법 제13조), 소득 없는 배우자가 들기(제10조), 빈 기간을 한꺼번에 내기(제92조). 보험료는 가장 적은 기준(지역가입자 가운데 값)으로 봄
 * - 떠난 뒤: 남은 사람은 「내 연금 + 유족연금의 30%」와 「유족연금만」 가운데 많은 쪽(제56조②1호·제74조)
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./numbers-read.js'));
  else root.NpMore = factory(root.TaxPensionNumbers);
})(typeof self !== 'undefined' ? self : this, function (N) {
  'use strict';
  const yearOf = (d) => Number(String(d).slice(0, 4)), won = (v) => Math.round(v).toLocaleString('ko-KR') + '원', pct = (r) => Math.round(r * 1000) / 10 + '%';
  const END = N.n('NP_JOIN_END') ?? N.row('NP_JOIN_END').base, LAST = N.n('NP_VOL_TO'), MIN = N.n('NP_MIN_YEARS'), SURV = N.list('NP_SURV'), ADD = N.n('NP_SURV_ADD');
  const LAW = { more: '국민연금법 제10조(소득이 없어도 들 수 있음) · 제13조(60세 뒤에도 65세까지) · 제88조③④(보험료율) · 제92조(빈 기간을 나중에 내기, 10년 미만)', alone: '국민연금법 제72조·제74조(유족연금: 가입 10년 미만 40%, 20년 미만 50%, 20년부터 60%) · 제56조②1호(내 연금을 고르면 유족연금의 30%를 더함) · 소득세법 제12조4호가목(유족연금은 세금 없음)' };

  // 얼마를 몇 년 내면 다달이 얼마가 늘어나는지. who: 'me' 60세 뒤 계속 내기, 'sp' 배우자가 60세까지 내기(back: 한꺼번에 내는 빈 기간, 년)
  function plan(E, p, { who, nowYear, back = 0 }) {
    const infl = (p.assume && p.assume.inflation) || 0, real = (p.np && p.np.realGrow) || 0, date = `${nowYear}-12-31`; let from, to, start, extra = 0;
    if (who === 'me') {
      const by = yearOf(p.birth); if (p.np && p.np.short && !p.npName && !(p.np.monthlyAtStart > 0) && !p.np.forceStart) return fill(E, p, by, nowYear);
      if (p.npName || !p.np || !(p.np.monthlyAtStart > 0) || p.np.forceStart) return { ok: false, why: 'none' };
      const s0 = by + E.npStartAge(by, `${Math.max(by + 60, 2008)}-01-01`).age + Math.round(((p.np.deferMonths || 0) - (p.np.earlyMonths || 0)) / 12);
      start = s0; from = Math.max(by + END, nowYear + 1); to = Math.min(by + LAST, s0); back = 0; if (to <= from) return { ok: false, why: 'late' };
    } else {
      if (!p.spouse || p.spouse === 'none' || p.spouse === 'work') return { ok: false, why: p.spouse === 'work' ? 'work' : 'none' };
      const by = yearOf(p.spouseBirth || p.birth), age = E.npStartAge(by, `${Math.max(by + 60, 2008)}-01-01`).age;
      from = nowYear + 1; to = Math.max(from, by + END); if (p.spouseNp && p.spouseNp.startYear <= nowYear) return { ok: false, why: 'late' };
      const lack = p.spouseNp ? 0 : Math.max(0, MIN - (to - from) - back); extra = Math.min(Math.max(0, by + LAST - to), lack);
      if (lack > extra) return { ok: false, why: 'short', years: to - from + extra + back };
      to += extra; if (to - from + back < 1) return { ok: false, why: 'late' };
      start = p.spouseNp ? p.spouseNp.startYear : Math.max(by + age, to);
    }
    const years = to - from + back, b0 = N.n('NP_VOL_BASE'), grow = (y) => Math.pow((1 + infl) * (1 + real), y - nowYear), rate = (y) => E.pick('NP_CONTRIB', `${y}-12-31`).rows[0].rate;
    const s = E.npShortfall({ months: years * 12, fullPay: b0, date }), pays = [];
    for (let y = from; y < to; y++) pays.push({ year: y, amount: Math.round(b0 * grow(y) * rate(y) * 12) });
    if (back) { const x = Math.round(b0 * grow(from) * rate(from) * 12 * back), f = pays.find(q => q.year === from); if (f) f.amount += x; else pays.push({ year: from, amount: x }); }
    return { ok: true, who, from, to, start, years, back, extra, base: b0, month: Math.round(b0 * rate(from)), add: s.loss, perMonth: s.perMonth, aValue: s.aValue, mult: s.mult, step: s.add, pays, total: pays.reduce((t, x) => t + x.amount, 0),
      now: pays.reduce((t, x) => t + x.amount / Math.pow(1 + infl, x.year - nowYear), 0) };
  }
  // 10년을 못 채우는 사람: 그만둔 다음 해부터(60세가 지나 일하면 60세부터) 모자란 햇수를 채울 때까지, 늦어도 65세가 되기 전까지 냄(제10조·제13조)
  function fill(E, p, by, nowYear) {
    const { years, pay, till, ahead } = p.np.short, infl = (p.assume && p.assume.inflation) || 0, real = p.np.realGrow || 0, date = `${nowYear}-12-31`, R = yearOf(p.retire.final.date), lim = (y) => Math.min(y, by + END - 1), y0 = Math.max(0, years - Math.max(0, lim(till) - lim(R)) * ahead);
    const need = Math.ceil(MIN - y0 - 1e-9), from = Math.max(nowYear + 1, Math.min(R + 1, by + END)), to = from + need, refund = by + END > nowYear ? { year: by + END, amount: Math.round(y0 * 12 * pay * E.pick('NP_CONTRIB', date).rows[0].rate / 1e5) * 1e5 } : null;
    if (to > by + LAST) return { ok: false, why: 'lack', need, room: Math.max(0, by + LAST - from), have: y0 };
    const b0 = N.n('NP_VOL_BASE'), grow = (y) => Math.pow((1 + infl) * (1 + real), y - nowYear), rate = (y) => E.pick('NP_CONTRIB', `${y}-12-31`).rows[0].rate, all = y0 + need, std = by + E.npStartAge(by, `${Math.max(by + 60, 2008)}-01-01`).age, start = Math.max(std, to);
    const s = E.npShortfall({ months: Math.round(all * 12), fullPay: (y0 * pay + need * b0) / all, date }), pays = [];
    for (let y = from; y < to; y++) pays.push({ year: y, amount: Math.round(b0 * grow(y) * rate(y) * 12) });
    return { ok: true, who: 'me', fill: true, from, to, start, late: start > std, years: need, have: y0, all, back: 0, extra: 0, base: b0, month: Math.round(b0 * rate(from)), add: s.loss, perMonth: s.perMonth, aValue: s.aValue, mult: s.mult, step: s.add, pays, total: pays.reduce((t, x) => t + x.amount, 0), refund,
      now: pays.reduce((t, x) => t + x.amount / Math.pow(1 + infl, x.year - nowYear), 0) };
  }
  // 셈에 넣기: 연금을 늘리고, 내는 돈은 그해 큰돈으로 뺌
  function put(p, x, nowYear) {
    const infl = (p.assume && p.assume.inflation) || 0, real = (p.np && p.np.realGrow) || 0, k = (o, ref) => o.baseYear ? Math.pow(1 + infl, o.baseYear - nowYear) : Math.pow((1 + infl) * (1 + real), ref - nowYear);
    if (x.who === 'me') { p.np.monthlyAtStart = Math.round(p.np.monthlyAtStart + x.add * k(p.np, x.start)); if (x.fill) { p.np.years = Math.round(x.all); if (x.late) p.np.forceStart = x.start; } else if (p.np.years) p.np.years += x.years; p.np.more = x; }
    else if (p.spouseNp) p.spouseNp = { ...p.spouseNp, monthly: Math.round(p.spouseNp.monthly + x.add * k(p.spouseNp, x.start)), ...(p.spouseNp.years ? { years: p.spouseNp.years + x.years } : {}), more: x };
    else p.spouseNp = { startYear: x.start, startMonth: 1, monthly: x.add, baseYear: nowYear, years: x.years, more: x };
    p.big = [...(p.big || []), ...x.pays.map(q => ({ year: q.year, amount: q.amount, name: x.who === 'me' ? '국민연금 더 내는 돈' : '배우자 국민연금 내는 돈', auto: true }))];
    return p;
  }
  const say = (x) => `한 달에 내는 기준 ${won(x.base)} × 그해 보험료율 → 처음에는 월 ${won(x.month)}\n늘어나는 연금: (가입자 평균 ${won(x.aValue)} + ${won(x.base)}) × ${x.mult} × ${pct(x.step)} ÷ 12 × ${x.years}년 = 월 ${won(x.add)}(지금 돈)`;

  // 받던 노령연금에 견준 유족연금의 비율. 가입 20년이 안 되면 노령연금도 그만큼 적게 받던 것이라 비율이 커짐. 햇수를 모르면 20년 넘은 것으로
  function share(years) { const n = years || 20, r = SURV.find(x => n >= x.lo && (x.hi === null || n < x.hi)) || SURV[SURV.length - 1]; return Math.min(1, n >= 20 ? r.rate : r.rate / (n / 20)); }
  // 남은 사람이 한 해에 받는 연금. own: 남은 사람의 연금, gone: 떠난 사람의 연금(일찍·늦게 받기 전 금액)
  function left(own, gone, years) { const s = Math.round(gone * share(years)), both = own + Math.round(s * ADD); return both >= s ? { own, surv: both - own, all: s, pick: 'own' } : { own: 0, surv: s, all: s, pick: 'surv' }; }
  return { plan, put, say, share, left, LAW, ADD, LAST };
});
