/* 세금·연금 미리 준비 앱 — 연금 꺼내는 계획 (26.12.24)
 * 언제부터(start) · 몇 년에 나눠(years) · 어느 계좌부터(first: 'both' 또는 먼저 꺼낼 계좌 id) 꺼낼지를 입력(profile)에 덧입히고,
 * 여러 계획을 모두 셈해 유리한 계획을 하나 고른다. 세금·한도·나이 규칙은 engine/projection에 있는 것을 그대로 쓴다.
 * - 한 계좌 안에서 빠지는 순서는 법으로 정해져 있어 고르지 않는다(소득세법 시행령 제40조의3).
 * - 사람 숫자는 이 파일에 적지 않는다.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./numbers-read.js'));
  else root.TaxPensionPlan = factory(root.TaxPensionNumbers);
})(typeof self !== 'undefined' ? self : this, function (NUM) {
  'use strict';
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const yearOf = (d) => Number(String(d).slice(0, 4));
  const YEARS = [5, 10, 15, 20, 25, 30];   // 5년 미만은 고르지 않음: IRP 연금은 5년 이상(근로자퇴직급여 보장법 시행령 제18조①1호)
  const LATE_FROM = 20, MIN_YEARS = NUM.n('PEN_IRP_MIN'), LAST_AGE = NUM.n('AS_START_LATE'), PA = NUM.n('PEN_OPEN_AGE'), PY = NUM.n('PEN_OPEN_YEARS');      // 앱 가정: 늦어도 LAST_AGE에는 받기 시작

  // 꺼낼 돈이 들어 있는 계좌: 시트의 계좌 + 퇴직금을 옮길 IRP
  function accountsOf(p) {
    const list = (p.accounts || []).filter(a => a.owner !== 'sp' && (a.balance > 0 || a.contrib)).map(a => ({ id: a.id, name: a.name || a.id, openDate: a.openDate || null }));
    const sev = ['mid', 'final'].some(k => p.retire && p.retire[k] && p.retire[k].amount > 0 && p.retire[k].toIRP);
    if (sev && !list.some(a => a.id === 'irp')) list.push({ id: 'irp', name: '퇴직금 IRP', openDate: null, sev: true });
    return list;
  }
  // 그 계좌에서 처음 꺼낼 수 있는 해: 55세, 가입 5년(퇴직금이 든 계좌는 5년 조건 없음) — 시행령 제40조의2③1·2호
  function openYear(a, by) { return a.id === 'irp' || !a.openDate ? by + PA : Math.max(by + PA, yearOf(a.openDate) + PY); }

  function options(p, nowYear) {
    const by = yearOf(p.birth), R = yearOf(p.retire.final.date), accs = accountsOf(p);
    const min = Math.max(R + 1, by + PA, nowYear), max = Math.max(min, by + LAST_AGE);
    return { by, min, max, years: YEARS, accs, orders: accs.length === 2 ? ['both', ...accs.map(a => a.id)] : ['both'] };
  }

  function setAcc(p, id, startYear, years) {
    const a = (p.accounts || []).find(x => x.id === id);
    // 가입일을 모르는 계좌는 처음 계획한 해를 한도 셈 1년차로 두고, 늦게 받기 시작해도 연차가 계속 쌓이게 함
    if (a) { if (!a.openDate && !a.old2013 && !a.eligibleYear && !a.limitYear0) a.eligibleYear = a.startYear; a.startYear = startYear; a.years = years; }
    if (id === 'irp') { p.retire.irpStartYear = startYear; p.retire.irpYears = years; }
  }
  const paysOf = (res, id) => res.rows.map(r => ({ year: r.year, x: (r.accounts || []).find(v => v.id === id && v.pay > 0) })).filter(v => v.x);

  // 고른 계획을 덧입힌 입력. 한 계좌를 먼저 꺼내면 다 비운 다음 해부터 다른 계좌를 꺼낸다
  function apply(E, P, p0, plan, nowYear) {
    const o = options(p0, nowYear), p = clone(p0), start = Math.max(o.min, Math.min(o.max, plan.start)), years = Math.max(MIN_YEARS, plan.years);
    const from = (a) => Math.max(start, openYear(a, o.by));
    for (const a of o.accs) setAcc(p, a.id, from(a), Math.max(MIN_YEARS, start + years - from(a)));
    if (plan.late && o.accs.some(a => a.id === 'irp') && years >= LATE_FROM) p.irpLate = true;   // 퇴직금은 11년째부터 세금을 더 깎아 줘서, 첫 10년은 적게 꺼내는 방법(projection.js)
    const one = o.accs.find(a => a.id === plan.first), two = o.accs.find(a => a.id !== plan.first);
    if (!one || o.accs.length !== 2) return p;
    const run = () => P.run(E, p, { quiet: true });
    // 먼저 꺼낼 계좌의 햇수: 두 계좌 돈의 크기만큼 나눔
    const r0 = run(), size = (a) => { const f = paysOf(r0, a.id)[0]; return f ? f.x.pay + f.x.balance : 0; }, s1 = size(one), s2 = size(two);
    setAcc(p, one.id, from(one), Math.max(MIN_YEARS, Math.min(years - MIN_YEARS, Math.round(years * s1 / (s1 + s2 || 1)))));
    const paid = paysOf(run(), one.id), last = paid.length ? paid[paid.length - 1].year : start - 1;
    const s = Math.max(last + 1, openYear(two, o.by));
    setAcc(p, two.id, s, Math.max(MIN_YEARS, start + years - s));
    return p;
  }

  // 비교에 쓰는 숫자
  function measure(res) {
    const s = res.summary, m = {};
    for (const r of res.rows) for (const a of r.accounts || []) if (a.pay > 0) { const x = m[a.id] = m[a.id] || { id: a.id, name: a.name, from: r.year, years: 0, total: 0 }; x.to = r.year; x.years++; x.total += a.pay; }
    const accs = Object.values(m), sum = (k) => res.rows.reduce((t, r) => t + (r[k] || 0), 0);
    return { cost: s.tax + s.health, net: s.tax + s.health - sum('basic'), basic: sum('basic'), tax: s.tax, health: s.health, taxPrivate: sum('taxPrivate'), taxFin: sum('taxFin'), cash: s.cashShortYear, depAge: s.depletionAge, depYear: s.depletionYear,
      endAssets: s.endAssets, accs, from: Math.min(...accs.map(a => a.from)), to: Math.max(...accs.map(a => a.to)),
      overYears: res.rows.filter(r => r.creditedSum > r.sepLimit).length };
  }
  const late = (v) => (v === null ? Infinity : v);
  const noWorse = (a, b) => late(a.cash) >= late(b.cash) && late(a.depAge) >= late(b.depAge);

  // 셈해 볼 계획 목록
  function plansFor(p, nowYear) {
    const o = options(p, nowYear), out = [];
    for (const d of [0, 1, 2, 3, 5, 7, 10]) { const start = o.min + d; if (start > o.max) continue;
      for (const years of YEARS) { if (start + years > o.by + (p.assume.horizonAge || 100)) continue;
        for (const first of o.orders) if (first === 'both' || years >= 2 * MIN_YEARS) { out.push({ start, years, first }); if (first === 'both' && years >= LATE_FROM && o.accs.some(a => a.id === 'irp')) out.push({ start, years, first, late: true }); } } }
    return out;
  }
  const evalPlan = (E, P, p, plan, nowYear) => ({ plan, m: measure(P.run(E, apply(E, P, p, plan, nowYear), { quiet: true })) });

  // 고르기: 현금이 모자라는 해와 바닥나는 나이를 앞당기지 않으면서 평생 세금·건강보험료가 가장 적은 것.
  // 차이가 작으면(tol, 기본 10만원 안) 더 오래 버티는 쪽. taxOnly: 세금만 보면 더 적지만 현금이 먼저 모자라는 계획
  function choose(base, all, tol = 100000) {
    if (!all.length) return { base, best: null, taxOnly: null };
    const net = (m) => m.net ?? m.cost;   // 연금통장에서 꺼내는 돈은 기초연금을 볼 때 소득이라, 줄어드는 기초연금까지 뺀 값으로 고름
    const pickBest = (list) => { const min = Math.min(...list.map(x => net(x.m)));
      return list.filter(x => net(x.m) <= min + tol).sort((a, b) => later(b.m.cash, a.m.cash) || later(b.m.depAge, a.m.depAge) || net(a.m) - net(b.m))[0]; };
    const safe = all.filter(x => noWorse(x.m, base)), found = safe.length ? pickBest(safe) : null, cheap = pickBest(all);
    const best = found && (net(base) - net(found.m) >= tol && found.m.cost <= base.cost || found.m.cost <= base.cost && net(found.m) <= net(base) && late(found.m.cash) > late(base.cash)) ? found : null;
    return { base, best, taxOnly: cheap.m.cost < Math.min(base.cost, best ? best.m.cost : Infinity) - tol && !noWorse(cheap.m, base) ? cheap : null };
  }
  const later = (a, b) => (late(a) === late(b) ? 0 : late(a) > late(b) ? 1 : -1);

  function suggest(E, P, p, nowYear, tol) {
    if (!accountsOf(p).length) return null;
    const all = plansFor(p, nowYear).map(x => evalPlan(E, P, p, x, nowYear));
    return { ...choose(measure(P.run(E, p, { quiet: true })), all, tol), count: all.length, all };
  }
  const same = (a, b) => !!a && !!b && a.start === b.start && a.years === b.years && a.first === b.first && !a.late === !b.late;
  return { YEARS, MIN_YEARS, LATE_FROM, accountsOf, openYear, options, apply, measure, suggest, plansFor, evalPlan, choose, same, noWorse };
});
