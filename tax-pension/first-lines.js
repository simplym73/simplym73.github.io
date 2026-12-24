/* 세금·연금 미리 준비 앱 — 탭마다 맨 위에 두는 「결론 하나와 할 일 하나」 고르기 (26.12.24, 판 0.9)
 * 화면 글은 easy-ui.js, 셈은 지금 엔진 그대로. 여기서는 셈을 돌려 비교만 하고 아무 값도 바꾸지 않는다.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.FirstLines = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const WORK = { work: 1000000, workYears: 3 };           // 「퇴직 뒤 3년, 월 100만원 벌기」(세금·4대보험을 뗀 돈)
  const mw = (w) => Math.round(w / 1e4);                   // 만원 단위
  const cost = (r) => r.summary.tax + r.summary.health;
  const save = (a, b) => (mw(cost(a)) - mw(cost(b))) * 1e4; // 막대에 적힌 두 값의 차와 같게
  const late = (v) => (v === null || v === undefined ? Infinity : v);
  const dep = (r, hz) => r.summary.depletionAge ?? hz + 1;

  // o: {E, P, N, HP, base, picks, tries, res(지금 결과), today}
  function build(o) {
    const { E, P, N, HP, base, res } = o, picks = o.picks || {}, tries = o.tries || [], Y = o.today.getFullYear();
    const run = (p, t) => { const c = N.apply(base, { ...picks, ...p }, E, Y), x = HP.apply(c.profile, t || tries, Y); return { r: P.run(E, x.profile, { quiet: true }), profile: x.profile, c, items: x.items }; };
    const cur = N.apply(base, picks, E, Y), a = cur.answers, s = res.summary, by = Number(cur.profile.birth.slice(0, 4)), hz = cur.profile.assume.horizonAge || 100;
    const noWorse = (r) => dep(r, hz) >= dep(res, hz) && late(r.summary.cashShortYear) >= late(s.cashShortYear);
    const retired = a.stage === 'retired' || a.stage === 'pension', full = res.rows.filter(r => !r.part), out = { by, hz };

    // 집 줄이기: 앱이 처음 권하는 해·크기 그대로
    const home = HP.homeOf(cur.profile), moved = tries.some(t => t.on && t.id !== 'gift');
    let down = null;
    if (home && !moved) {
      const bare = P.run(E, { ...HP.apply(cur.profile, tries, Y).profile, housing: null }, { quiet: true }).summary.cashShortYear, d = HP.defaults('down', cur.profile, Y, bare);
      const q = run({}, [...tries.filter(t => t.id !== 'down'), { id: 'down', on: true, a: d }]), it = q.items.find(i => i.id === 'down');
      if (it && it.ok) down = { a: d, r: q.r, age: dep(q.r, hz), year: it.year };
    }

    // 요약: 몇 살까지, 바로 쓸 돈, 더 버티는 법
    const D = N.defaults(base, E, Y), less = Math.round(a.living * 0.9 / 1e5) * 1e5, levers = [];
    if (s.depletionAge !== null) {
      if (a.living >= D.living && less >= 1500000) levers.push({ key: 'living', picks: { living: less }, age: dep(run({ living: less }).r, hz), from: a.living, to: less });
      if (down) levers.push({ key: 'down', age: down.age, year: down.year });
      if (!a.work) levers.push({ key: 'work', picks: WORK, age: dep(run(WORK).r, hz) });
    }
    const days = Math.round((new Date(Y, 11, 31) - new Date(Y, o.today.getMonth(), o.today.getDate())) / 864e5);
    const cap = E.pick('PEN_CREDIT_CAP', `${Y}-12-31`).rows.find(r => r.name.includes('합산')).rate, better = levers.filter(l => l.age > dep(res, hz)).sort((x, y) => y.age - x.age);
    const cashAge = s.cashShortYear && s.cashShortYear !== s.depletionYear ? s.cashShortYear - by : null;
    out.sum = { age: s.depletionAge, gapYears: s.depletionAge === null ? 0 : hz - s.depletionAge, cashAge, levers: better,
      todo: a.stage === 'retired' ? 'irp60' : !retired && days <= 60 && a.contrib < cap ? 'put' : better.length ? 'lever' : 'none', days, cap };

    // 해마다: 연금통장까지 합친 돈이 가장 많은 해, 그다음부터 줄어듦
    const peak = full.reduce((m, r) => (r.endTotal >= m.endTotal ? r : m), full[0]), last = full[full.length - 1], first = res.rows[0];
    const start = peak === full[0] && (first.part ? first.endTotal > full[0].endTotal : false);
    const gap = s.gapFrom ? full.filter(r => r.year >= s.gapFrom && r.year <= s.gapTo) : [], need = gap.reduce((t, r) => t + (r.outflow - r.inflow), 0);
    const alive = full.filter(r => r.age <= Math.min(90, dep(res, hz))), worst = (alive.length ? alive : full).reduce((m, r) => (r.inflow - r.outflow < m.inflow - m.outflow ? r : m));
    out.year = { state: peak === last ? 'grow' : start ? 'now' : 'peak', age: peak.age + 1, gap: need > 0 ? { from: gap[0].age, to: gap[gap.length - 1].age, n: gap.length, need, year: gap[0].year } : null, worst: { year: worst.year, age: worst.age } };

    // 꺼내기: 퇴직금 나눠 받기가 덜 내고 더 빨리 떨어지지 않으면 그것부터. 아니면 화면이 100여 가지 계획에서 고름
    const irp = a.sevType !== 'none' && a.sevWay !== 'irp' ? run({ sevWay: 'irp' }) : null, irpSave = irp ? save(res, irp.r) : 0;
    const goodIrp = irp && irpSave >= 1e5 && noWorse(irp.r) ? { save: irpSave, before: cost(res), after: cost(irp.r), sameAge: dep(irp.r, hz) === dep(res, hz), age: dep(irp.r, hz), years: irp.profile.retire.irpYears || 10, way: a.sevWay } : null;
    out.take = { irp: goodIrp };

    // 세금·건보: 일을 그만둔 뒤 건보료를 따로 내는 해
    const pay = res.rows.filter(r => !r.wage && r.health > 0); let k = 0; while (pay[k + 1] && pay[k + 1].year === pay[k].year + 1) k++;
    const noWage = full.filter(r => !r.wage && r.age <= 90), avg = noWage.length ? noWage.reduce((t, r) => t + r.tax, 0) / noWage.length : 0;
    const hs = (r) => r.summary.health, cut = (r) => hs(res) - hs(r) >= 1e5 && cost(r) <= cost(res) && noWorse(r);
    let fix = null;
    if (pay.length) {
      if (goodIrp && cut(irp.r)) fix = { key: 'irp', left: hs(irp.r) };
      else if (home && home.plan && a.own === 'me' && a.spouse !== 'none') { const h = run({ own: 'half' }).r; if (cut(h)) fix = { key: 'half', less: hs(res) - hs(h), left: hs(h) }; }
    }
    const top = full.reduce((m, r) => (r.tax + r.health > m.tax + m.health ? r : m), full[0]);
    out.tax = { from: pay[0] ? { year: pay[0].year, age: pay[0].age, month: pay[0].health / (pay[0].part ? 1 : 12), reason: pay[0].dependentReason } : null, n: pay.length ? k + 1 : 0,
      gaps: pay.length > k + 1,
      ends: pay.length > 0 && k + 1 === pay.length && pay[k].age < Math.min(hz, last.age), avg, fix, top: { year: top.year, age: top.age } };

    // 집·상속
    out.home = { has: !!home, plan: !!(home && home.plan), moved, down: down ? { age: down.age, more: down.age - dep(res, hz), year: down.year, at: down.year - by, size: down.a.size } : null };
    return out;
  }
  return { build, WORK, save, dep };
});
