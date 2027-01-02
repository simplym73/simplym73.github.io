/* 세금·연금 미리 준비 앱 — 탭마다 맨 위에 두는 「결론 하나와 할 일 하나」 고르기 (26.12.24, 판 0.9)
 * 화면 글은 easy-ui.js, 셈은 지금 엔진 그대로. 여기서는 셈을 돌려 비교만 하고 아무 값도 바꾸지 않는다.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./numbers-read.js'), require('./tax-year.js'));
  else root.FirstLines = factory(root.TaxPensionNumbers, root.TaxYear);
})(typeof self !== 'undefined' ? self : this, function (NUM, TY) {
  'use strict';
  const WORK = { work: 1000000, workYears: 3 };           // 「퇴직 뒤 3년, 월 100만원 벌기」(세금·보험료를 뗀 돈)
  const mw = (w) => Math.round(w / 1e4);                   // 만원 단위
  const cost = (r) => r.summary.tax + r.summary.health;
  const save = (a, b) => (mw(cost(a)) - mw(cost(b))) * 1e4; // 막대에 적힌 두 값의 차와 같게
  const basicOf = (r) => (r.summary.income && r.summary.income.basic) || 0;   // 평생 받는 기초연금
  // 한 해 줄의 금액 → 한 달 금액. 첫해 줄은 남은 날만큼만 들어 있어서, 12가 아니라 남은 날수에 맞는 달수로 나눔(26.12.27: 12월 27일에 넣으면 4만원, 1월 2일에 넣으면 327만원으로 나오던 것)
  const months = (r) => 12 * (r && r.part ? r.part.f : 1), perMonth = (r, v) => v / months(r), wholeYear = (r, v) => r && r.part ? Math.round(v / r.part.f) : v;
  const late = (v) => (v === null || v === undefined ? Infinity : v);
  const dep = (r, hz) => r.summary.depletionAge ?? hz + 1;
  // 맨 위 「넣어 본 결과」 줄. age: 아무것도 안 바꿨을 때 돈이 떨어지는 나이(null이면 끝까지 남음), rough: 어림한 칸이 있음
  const before = (age, hz, rough) => `원래는 ${rough && age !== null ? '약 ' : ''}${age ?? hz}세까지` + (age !== null ? ' 쓸 수 있어요' : rough ? ' 남을 것 같아요' : ' 남아요');
  // picks: 바꿔 본 답의 이름, acts: 집 줄이기처럼 넣어 본 일의 이름. 제목에 눌러 본 것의 이름을 그대로 적음
  const trying = (picks, acts) => { const all = [...acts, ...picks], n = all.length;
    if (!n) return null;
    if (!picks.length) return { title: `${acts.join('와 ')}를 넣어 본 결과예요`, more: '' };
    return { title: '바꿔 본 값으로 보는 중', more: all.slice(0, 2).join(', ') + (n > 2 ? ` 외 ${n - 2}개` : '') }; };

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
    const cap = TY.most(E, cur.profile, Y).put, better = levers.filter(l => l.age > dep(res, hz)).sort((x, y) => y.age - x.age);
    const cashAge = s.cashShortYear && s.cashShortYear !== s.depletionYear ? s.cashShortYear - by : null;
    const dr = s.depletionYear && res.rows.find(r => r.year === s.depletionYear), tight = !retired && !!dr && dr.wage > 0;   // 월급을 받는 동안에 돈이 떨어짐: 통장에 넣으라고 권하지 않음(판 1.1)
    out.sum = { tight, age: s.depletionAge, gapYears: s.depletionAge === null ? 0 : hz - s.depletionAge, cashAge, levers: better,
      todo: tight ? 'tight' : a.stage === 'retired' ? 'irp60' : !retired && days <= 60 && a.contrib < cap ? 'put' : better.length ? 'lever' : 'none', days, cap };

    // 해마다: 연금통장까지 합친 돈이 가장 많은 해, 그다음부터 줄어듦
    const peak = full.reduce((m, r) => (r.endTotal >= m.endTotal ? r : m), full[0]), last = full[full.length - 1], first = res.rows[0];
    const start = peak === full[0] && (first.part ? first.endTotal > full[0].endTotal : false);
    const gap = s.gapFrom ? full.filter(r => r.year >= s.gapFrom && r.year <= s.gapTo) : [], need = gap.reduce((t, r) => t + (r.outflow - r.inflow), 0);
    const alive = full.filter(r => r.age <= Math.min(90, dep(res, hz))), worst = (alive.length ? alive : full).reduce((m, r) => (r.inflow - r.outflow < m.inflow - m.outflow ? r : m));
    out.year = { state: peak === last ? 'grow' : start ? 'now' : 'peak', age: peak.age + 1, gap: need > 0 ? { from: gap[0].age, to: gap[gap.length - 1].age, n: gap.length, need, year: gap[0].year } : null, worst: { year: worst.year, age: worst.age } };

    // 꺼내기: 퇴직금 나눠 받기가 덜 내고 더 빨리 떨어지지 않으면 그것부터. 아니면 화면이 100여 가지 계획에서 고름
    const irp = a.sevType !== 'none' && a.sevWay !== 'irp' ? run({ sevWay: 'irp' }) : null, irpSave = irp ? save(res, irp.r) : 0;
    const goodIrp = irp && irpSave >= 1e5 && irpSave + basicOf(irp.r) - basicOf(res) >= 1e5 && noWorse(irp.r) ? { save: irpSave, before: cost(res), after: cost(irp.r), sameAge: dep(irp.r, hz) === dep(res, hz), age: dep(irp.r, hz), years: irp.profile.retire.irpYears || NUM.n('RG_IRP_YEARS'), basic: Math.round((basicOf(irp.r) - basicOf(res)) / 1e4) * 1e4, way: a.sevWay } : null;
    out.take = { irp: goodIrp };

    // 세금·건강보험: 일을 그만둔 뒤 건강보험료를 따로 내는 해
    const pay = res.rows.filter(r => !r.wage && r.health > 0 && r.year >= Y); let k = 0; while (pay[k + 1] && pay[k + 1].year === pay[k].year + 1) k++;
    const noWage = full.filter(r => !r.wage && r.age <= 90), avg = noWage.length ? noWage.reduce((t, r) => t + r.tax, 0) / noWage.length : 0;
    const hs = (r) => r.summary.health, cut = (r) => hs(res) - hs(r) >= 1e5 && cost(r) <= cost(res) && noWorse(r);
    let fix = null;
    if (pay.length) {
      if (goodIrp && cut(irp.r)) fix = { key: 'irp', left: hs(irp.r) };
      else if (home && home.plan && a.own === 'me' && a.spouse !== 'none') { const h = run({ own: 'half' }).r; if (cut(h)) fix = { key: 'half', less: hs(res) - hs(h), left: hs(h) }; }
      if (!fix && !a.keepHi && !retired) { const h = run({ keepHi: true }).r; if (cut(h)) fix = { key: 'keep', less: hs(res) - hs(h), left: hs(h) }; }   // 다니던 때 보험료 그대로 3년
    }
    const top = full.reduce((m, r) => (r.tax + r.health > m.tax + m.health ? r : m), full[0]);
    out.tax = { from: pay[0] ? { year: pay[0].year, age: pay[0].age, month: perMonth(pay[0], pay[0].health), reason: pay[0].dependentReason } : null, n: pay.length ? k + 1 : 0,
      gaps: pay.length > k + 1,
      ends: pay.length > 0 && k + 1 === pay.length && pay[k].age < Math.min(hz, last.age), avg, fix, top: { year: top.year, age: top.age } };

    // 집·상속
    out.home = { has: !!home, plan: !!(home && home.plan), moved, down: down ? { age: down.age, more: down.age - dep(res, hz), year: down.year, at: down.year - by, size: down.a.size } : null };
    return out;
  }

  // 국민연금을 늦게·일찍 받을 때 「돈이 떨어지는 나이」가 왜 그렇게 되는지 한두 문장(26.12.24, 판 1.1)
  // o: {a, b: 두 안의 해마다 줄, A, B: 떨어지는 나이(null이면 안 떨어짐), base: 제때 나이, n: 몇 년 늦게(+)·일찍(-), hz}
  function whyNp(o) {
    const { a, b, A, B, base, n, hz } = o, s = base + n, late = n > 0, lo = Math.min(base, s), hi = Math.max(base, s) - 1, span = lo === hi ? `${lo}세` : `${lo}~${hi}세`;
    const at = (rows, age) => rows.find(r => r.age === age), y = hi + 2, p = at(a, y), q = at(b, y), pc = p && q && p.np > 0 ? Math.round(Math.abs(q.np / p.np - 1) * 100) : null;
    const more = !late ? '더 적게' : pc ? `해마다 ${pc}% 더` : '더 많이';
    if (A === null && B === null) return late ? `${span}에는 국민연금이 없고 ${s}세부터 ${more} 받아요. 어느 쪽이든 ${hz}세까지 돈이 안 떨어져요.` : `${span}에 먼저 받는 대신 평생 ${more} 받아요. 어느 쪽이든 ${hz}세까지 돈이 안 떨어져요.`;
    if (A === B) {
      if (A <= hi) return late ? `${s}세부터 ${more} 받지만, 그 전에 돈이 다 떨어져서 나이는 안 바뀌어요.` : A < s ? `국민연금을 받기 전에 돈이 다 떨어져서 나이는 안 바뀌어요.` : `${s}세부터 받아도 쓰는 돈이 더 많아서 나이는 안 바뀌어요. 대신 평생 ${more} 받아요.`;
      return late ? `${span}에 못 받은 돈을 ${s}세부터 ${more} 받아서 ${A}세 무렵까지 거의 채워요. 그래서 나이가 같아요.` : `${span}에 먼저 받은 돈과 그 뒤에 덜 받는 돈이 ${A}세 무렵까지 거의 같아요. 그래서 나이가 같아요.`;
    }
    const early = (B ?? 999) < (A ?? 999);   // 바꾼 쪽이 먼저 떨어짐
    if (late) {
      const draw = b.some(r => r.age >= lo && r.age <= hi && r.outflow > r.inflow), first = draw ? `${span}에는 국민연금이 없어서 모아 둔 돈을 더 꺼내 써요.` : `${span}에는 국민연금이 없어서 돈이 덜 모여요.`;
      return early ? `${first} ${s}세부터 ${more} 받지만, ${B <= s ? '그 전에 돈이 먼저 떨어져요.' : '돈이 떨어지기 전에 그만큼을 다 못 채워요.'}` : `${first} 하지만 ${s}세부터 ${more} 받아서, 그만큼을 채우고 더 오래 써요.`;
    }
    return early ? `${span}에 먼저 받지만, 그 뒤로 평생 ${more} 받아서 모아 둔 돈을 더 빨리 써요.` : `${span}에 먼저 받아서 모아 둔 돈을 덜 꺼내 써요. 대신 평생 ${more} 받아요.`;
  }
  // 퇴직금을 한 번에 받을 때와 나눠 받을 때. save: 나눠 받아서 덜 내는 돈(더 내면 -)
  function whyIrp(A, B, save, hz) {
    if (A === null && B === null) return '';
    if (A === B) return `${save >= 0 ? '덜 내는' : '더 내는'} 돈이 떨어지는 나이를 바꿀 만큼 크지는 않아요.`;
    if ((B ?? 999) > (A ?? 999)) return '퇴직금 세금을 나중에 조금씩 내서, 그동안 돈이 더 오래 가요.';
    return save >= 0 ? '세금은 덜 내지만, 나눠 꺼내는 동안 불어나는 돈을 조금 적게 셈해서 그래요. 1년쯤은 거의 같다고 봐도 돼요.' : '나눠 받으면 세금과 건강보험료를 더 내서 먼저 떨어져요.';
  }
  return { build, months, perMonth, wholeYear, WORK, save, dep, before, trying, basicOf, whyNp, whyIrp };
});
