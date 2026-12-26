/* 세금·연금 미리 준비 앱 — 첫 화면의 부문 카드 아홉 개 고르기 (26.12.24, 판 1.2 / 기초연금 26.12.26, 판 1.5)
 * 부문마다 지금 상태, 해 볼 일 하나, 좋아지는 정도를 정한다. 셈은 지금 엔진 그대로 여러 번 돌려 견주기만 하고 아무 값도 바꾸지 않는다.
 * 규칙: 돈이 더 오래 가면 long(주황), 나이는 안 줄고 낼 돈이 줄면 save(파랑), 바꿔도 나아지지 않으면 keep(초록), 넣을 것이 남았으면 more(회색), 이미 해 보는 중이면 on.
 *       돈이나 바로 쓸 돈이 지금보다 일찍 떨어지는 방법은 절대 권하지 않는다.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Parts = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const KEYS = ['living', 'home', 'work', 'sev', 'acct', 'health', 'np', 'basic', 'gift'];
  const late = (v) => (v === null || v === undefined ? Infinity : v);
  const cost = (r) => r.summary.tax + r.summary.health, basicOf = (r) => (r.summary.income && r.summary.income.basic) || 0;
  const flow = (r) => ({ in: r.inflow - (r.lump || 0) - (r.houseSale || 0), out: r.outflow - (r.big || 0) - (r.taxRetire || 0) });   // 한 번뿐인 돈은 뺌

  // 왜 그런지: 월급이 끊긴 뒤(국민연금을 받는 동안) 한 달에 들어오는 돈과 쓰는 돈의 평균(지금 물가로, 만원)
  function whyRow(res, o) {
    const s = res.summary, full = res.rows.filter(r => !r.part), end = Math.min(90, s.depletionAge ?? 90), k = (r) => Math.pow(1 + o.infl, Math.max(0, r.year - o.nowYear)) * 12e4;
    const off = full.filter(r => !r.wage && r.age <= end), np = off.filter(r => r.np > 0), list = np.length ? np : off.length ? off : full.filter(r => r.age <= end);
    if (!list.length) return null;
    const avg = (f) => list.reduce((t, r) => t + f(r) / k(r), 0) / list.length, a = Math.round(avg(r => flow(r).in)), b = Math.round(avg(r => flow(r).out));
    return { from: list[0].age, to: list[list.length - 1].age, work: !!list[0].wage, in: a, out: b, gap: b - a, big: list.concat(off).some(r => r.big > 0) };
  }

  // o: {E, P, N, HP, base, picks, tries, res, today, F: FirstLines.build 결과, est: 어림한 칸 이름들, homeAsk: 집을 아직 안 물어봄}
  function build(o) {
    const { E, P, N, HP, base, res, F } = o, picks = o.picks || {}, tries = o.tries || [], est = o.est || [], Y = o.today.getFullYear(), hz = F.hz;
    const run = (p, t) => { const c = N.apply(base, p, E, Y), x = HP.apply(c.profile, t || tries, Y); return P.run(E, x.profile, { quiet: true }); };
    const wo = (...ks) => { const q = { ...picks }; for (const k of ks) delete q[k]; return q; };
    const cur = N.apply(base, picks, E, Y), a = cur.answers, D = N.defaults(base, E, Y), prof = cur.profile, s = res.summary, age0 = Y - F.by;
    const dep = (r) => r.summary.depletionAge ?? hz + 1, A = dep(res), none = s.depletionAge === null, cap = (x) => Math.min(x, hz);
    const noWorse = (r) => dep(r) >= A && late(r.summary.cashShortYear) >= late(s.cashShortYear);
    const retired = a.stage === 'retired' || a.stage === 'pension', tight = F.sum.tight, C = {};
    const put = (k, st, v) => { C[k] = { k, st, est: false, ...v }; };
    const onCard = (k, r0, v) => put(k, 'on', { from: dep(r0), to: A, gain: cap(A) - cap(dep(r0)), won: Math.round((cost(r0) - cost(res)) / 1e4) * 1e4, ...v });   // 이미 해 보는 중: 뺐을 때와 견줌
    const lever = (k) => F.sum.levers.find(l => l.key === k);
    const long = (l) => ({ from: A, to: l.age, gain: cap(l.age) - cap(A) });

    // 생활비
    const lv = lever('living');
    if (picks.living !== undefined && picks.living < D.living) onCard('living', run(wo('living')), { now: D.living, act: picks.living });
    else if (lv) put('living', 'long', { ...long(lv), now: a.living, act: lv.to, pick: { living: lv.to } });
    else put('living', 'keep', { now: a.living, why: none ? 'fine' : Math.round(a.living * 0.9 / 1e5) * 1e5 < 1500000 ? 'low' : 'same' });

    // 집
    const home = HP.homeOf(prof), dn = lever('down'), mv = tries.find(t => t.on && t.id !== 'gift');
    if (mv && home) onCard('home', run(picks, tries.filter(t => t.id === 'gift')), { now: home.price, move: mv.id });
    else if (o.homeAsk) put('home', 'more', { why: 'ask' });
    else if (!home) put('home', 'more', { why: 'nohome' });
    else if (dn) put('home', 'long', { ...long(dn), now: home.price, at: dn.year - F.by, year: dn.year, size: F.home.down.size });
    else put('home', 'keep', { now: home.price, why: none ? 'fine' : 'same' });

    // 일
    const wk = lever('work'), rY = Number(prof.retire.final.date.slice(0, 4)), quitAge = rY - F.by;
    if (picks.work > 0) onCard('work', run(wo('work', 'workYears')), { quitAge, retired, act: picks.work, years: a.workYears });
    else if (age0 >= 75) put('work', 'keep', { quitAge, retired, why: 'old' });   // 일흔다섯부터는 일하라고 권하지 않음
    else if (wk) put('work', 'long', { ...long(wk), quitAge, retired, act: wk.picks.work, years: wk.picks.workYears, pick: wk.picks });
    else put('work', 'keep', { quitAge, retired, why: none ? 'fine' : 'same' });

    // 퇴직금
    const amt = ['mid', 'final'].reduce((t, k) => t + ((prof.retire[k] && prof.retire[k].amount) || 0), 0), irp = F.take.irp;
    if (!amt || a.sevType === 'none') put('sev', 'keep', { why: retired ? 'got' : 'none', amt: 0 });
    else if (picks.sevWay === 'irp' && D.sevWay !== 'irp') onCard('sev', run(wo('sevWay')), { amt });
    else if (irp) { const r = run({ ...picks, sevWay: 'irp' }); put('sev', 'save', { amt, won: irp.save, tax: Math.round((s.tax - r.summary.tax) / 1e4) * 1e4, health: Math.round((s.health - r.summary.health) / 1e4) * 1e4, years: irp.years, basic: irp.basic, way: a.sevWay, from: A, to: irp.age, gain: cap(irp.age) - cap(A), pick: { sevWay: 'irp' } }); }
    else put('sev', 'keep', { amt, why: a.sevWay === 'irp' ? 'irp' : 'lump' });

    // 연금통장: 한도까지 넣어도 돈이 일찍 떨어지지 않을 때만 권함
    const bal = (prof.accounts || []).reduce((t, x) => t + (x.balance || 0), 0), days = F.sum.days, lim = F.sum.cap;
    if (retired) put('acct', bal ? 'more' : 'keep', { bal, why: bal ? 'take' : 'late' });
    else if (picks.contrib > D.contrib) onCard('acct', run(wo('contrib')), { bal, act: picks.contrib });
    else if (lim <= 0) put('acct', 'keep', { bal, why: 'notax' });   // 올해 낼 세금이 거의 없어 돌려받을 것이 없음(판 1.7.1)
    else if (a.contrib >= lim) put('acct', 'keep', { bal, why: 'full' });
    else { const r = tight ? null : run({ ...picks, contrib: lim }); r && noWorse(r) && cost(res) - cost(r) + r.summary.refund - s.refund + basicOf(r) - basicOf(res) > 0 ? put('acct', 'save', { bal, act: lim, add: lim - a.contrib, days, from: A, to: dep(r), gain: cap(dep(r)) - cap(A) }) : put('acct', 'keep', { bal, why: 'cash' }); }

    // 건강보험료
    const T = F.tax, fx = T.fix;
    if (!T.from) put('health', 'keep', { why: 'zero' });
    else if (fx && fx.key === 'irp' && C.sev.st === 'save') put('health', 'save', { via: 'irp', month: T.from.month, age: T.from.age, won: C.sev.health, reason: T.from.reason });
    else if (fx && fx.key === 'half') put('health', 'save', { via: 'half', month: T.from.month, age: T.from.age, won: Math.round(fx.less / 1e4) * 1e4, reason: T.from.reason });
    else put('health', 'keep', { why: 'pay', month: T.from.month, age: T.from.age, reason: T.from.reason });

    // 국민연금: 받는 때를 바꿔 더 오래 쓸 때만 권함
    const f = N.facts(base, E, Y), will = a.npState === 'will' && prof.np.monthlyAtStart > 0, ref = f.npBase - F.by, on = picks.npShift !== undefined && picks.npShift !== D.npShift;
    if (base.npName) put('np', 'keep', { why: 'gov' });   // 공무원·사학·군인연금: 받는 때를 바꾸는 규칙이 달라서 권하지 않음
    else if (!will) put('np', a.npState === 'now' && prof.np.monthlyAtStart > 0 ? 'keep' : 'more', { why: a.npState === 'now' ? 'now' : 'none' });
    else {
      let e = 0; while (e < 5 && !N.earlyBlock(base, f, a, -(e + 1))) e++;
      const list = [...new Set([-Math.min(3, e), 0, 3, 5, a.npShift])].filter(n => n > 0 || n === 0 || e > 0).sort((x, y) => x - y), infl = (prof.assume && prof.assume.inflation) || 0;
      const opt = list.map(n => { const r = n === a.npShift ? res : run({ ...picks, npShift: n }), z = r.rows.find(q => q.np > 0 && !q.part && q.age > ref + n) || r.rows.find(q => q.np > 0);
        return { n, age: ref + n, dep: dep(r), month: z ? Math.round(z.np / 12 / Math.pow(1 + infl, z.year - Y) / 1e4) * 1e4 : 0, ok: noWorse(r), r }; });
      const me = opt.find(x => x.n === a.npShift), best = opt.filter(x => x.ok && x.dep > A).sort((x, y) => y.dep - x.dep || Math.abs(x.n - a.npShift) - Math.abs(y.n - a.npShift))[0];
      const far = opt.find(x => x.n === 5), flip = far && far !== me && far.dep < A ? res.rows.find((q, i) => far.r.rows[i] && q.age > A && far.r.rows[i].endTotal > q.endTotal) : null;   // 늦게 받는 쪽이 덜 모자라기 시작하는 나이
      const v = { start: ref + a.npShift, ref, month: me.month, opt: opt.map(({ r, ok, ...x }) => x), flip: flip ? flip.age : null, rows: { a: res.rows, b: far ? far.r.rows : null } };
      if (on) onCard('np', run(wo('npShift')), v);
      else if (best) put('np', 'long', { ...v, flip: (res.rows.find((q, i) => best.r.rows[i] && q.age > A && q.endTotal > best.r.rows[i].endTotal) || { age: null }).age, from: A, to: best.dep, gain: cap(best.dep) - cap(A), act: best.age, n: best.n, pick: { npShift: best.n } });
      else put('np', 'keep', { ...v, why: 'best' });
    }

    // 기초연금: 언제부터 얼마를 받는지, 못 받으면 왜인지. 앱이 권할 일은 없고 알려 주기만 함
    { const infl = (prof.assume && prof.assume.inflation) || 0, now = (r, v) => Math.round(v / Math.pow(1 + infl, r.year - Y) / 1e4) * 1e4, rows = res.rows.filter(r => r.basicInfo), f = rows.find(r => r.basic > 0), at = f || rows[0];
      if (a.bpOut) put('basic', picks.bpOut !== undefined && !D.bpOut ? 'on' : 'keep', { why: 'out' });
      else if (!at) put('basic', 'keep', { why: 'off' });
      else { const b = at.basicInfo, k = (v) => now(at, v), late0 = f && rows[0].age < f.age;
        put('basic', 'keep', { why: !f ? 'over' : late0 ? 'later' : 'yes', age: at.age, month: f ? now(f, f.basicMonth) : 0, both: b.both, couple: b.couple, npCut: b.npCut, edge: b.edge, nowGet: !!f && f.year <= Y + 1 && rows[0].age > 65,
          sum: k(b.sum), line: k(b.line), items: Object.fromEntries(['np', 'priv', 'work', 'biz', 'interest', 'homePart', 'finPart'].map(x => [x, k(b.parts[x])])),
          top: Math.max(0, ...rows.map(r => now(r, r.basicMonth || 0))), list: [65, 70, 75, 80, 85, 90].map(g => rows.find(r => r.age === g && !r.part)).filter(Boolean).map(r => ({ age: r.age, month: now(r, r.basicMonth || 0) })), dep0: dep(P.run(E, { ...HP.apply(prof, tries, Y).profile, basic: false }, { quiet: true })) }); } }

    // 물려주기
    const g = tries.find(t => t.on && t.id === 'gift');
    if (g) onCard('gift', run(picks, tries.filter(t => t.id !== 'gift')), { act: g.a.amount }); else put('gift', 'more', { why: none ? 'left' : 'ask' });

    // 안 넣어서 앱이 어림한 값에 기댄 카드
    for (const [k, x] of [['living', 'living'], ['work', 'quit'], ['sev', 'sev'], ['acct', 'ps'], ['np', 'np']]) if (est.includes(x) && C[k].st !== 'on') C[k].est = true;

    // 보여 주는 순서: 효과가 큰 것부터. 같은 묶음 안에서도 큰 것부터
    const rank = { on: 0, long: 0, save: 1, keep: 2, more: 3 }, val = (c) => c.st === 'long' || c.st === 'on' ? c.gain || 0 : c.won || 0;
    const list = KEYS.map(k => C[k]).sort((x, y) => rank[x.st] - rank[y.st] || val(y) - val(x) || KEYS.indexOf(x.k) - KEYS.indexOf(y.k));
    const first = tight ? null : list.find(c => c.st === 'long') || list.find(c => c.st === 'save' && c.k !== 'health') || null;

    // 주황 카드를 하나씩 더해 가며
    const longs = list.filter(c => c.st === 'long'); let combo = null;
    if (longs.length > 1) {
      let p = { ...picks }, t = tries; const steps = [];
      for (const c of longs) {
        const p1 = c.pick ? { ...p, ...c.pick } : p, t1 = c.pick ? t : [...tries.filter(x => x.id !== 'down'), { id: 'down', on: true, a: { year: c.year, size: c.size, grow: 'cpi', hp: false } }], d = dep(run(p1, t1));
        if (d < (steps.length ? steps[steps.length - 1].dep : A)) continue;   // 앞엣것과 같이 하면 오히려 나빠지는 것은 뺌
        p = p1; t = t1; steps.push({ k: c.k, dep: d });
      }
      if (steps.length > 1 && steps[steps.length - 1].dep > longs[0].to) combo = { from: A, to: steps[steps.length - 1].dep, steps };
    }
    return { hz, by: F.by, age0, dep: A, none, mark: none ? 'good' : A >= (prof.assume.warnAge || 90) ? 'mid' : 'warn', list, by_: C, first, combo, tight,
      why: whyRow(res, { nowYear: Y, infl: (prof.assume && prof.assume.inflation) || 0 }), count: ['long', 'save', 'keep', 'more', 'on'].map(x => [x, list.filter(c => c.st === x).length]) };
  }
  return { build, whyRow, KEYS };
});
