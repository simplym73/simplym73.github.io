/* 세금·연금 미리 준비 앱 — 첫 화면의 부문 카드 아홉 개 고르기 (26.12.24, 판 1.2 / 기초연금 26.12.26, 판 1.5 / 주택연금·실업급여, 판 1.8)
 * 부문마다 지금 상태, 해 볼 일 하나, 좋아지는 정도를 정한다. 셈은 지금 엔진 그대로 여러 번 돌려 견주기만 하고 아무 값도 바꾸지 않는다.
 * 규칙: 돈이 더 오래 가면 long(주황), 나이는 안 줄고 낼 돈이 줄면 save(파랑), 바꿔도 나아지지 않으면 keep(초록), 넣을 것이 남았으면 more(회색), 이미 해 보는 중이면 on.
 *       돈이나 바로 쓸 돈이 지금보다 일찍 떨어지는 방법은 절대 권하지 않는다.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./add-income.js'), require('./numbers-read.js'), require('./np-more.js'), require('./occ.js'));
  else root.Parts = factory(root.AddIncome, root.TaxPensionNumbers, root.NpMore, root.Occ);
})(typeof self !== 'undefined' ? self : this, function (AI, NUM, NM, Occ) {
  'use strict';
  const FIRM = NUM.n('RG_QUIT');   // 법으로 정한 가장 이른 정년
  const KEYS = ['living', 'home', 'work', 'sev', 'acct', 'health', 'np', 'basic', 'gift'];
  const late = (v) => (v === null || v === undefined ? Infinity : v);
  const cost = (r) => r.summary.tax + r.summary.health, basicOf = (r) => (r.summary.income && r.summary.income.basic) || 0;
  const flow = (r) => ({ in: r.inflow - (r.lump || 0) - (r.houseSale || 0), out: r.outflow - (r.big || 0) + (r.moreMon || 0) - (r.taxRetire || 0) });   // 한 번뿐인 돈은 뺌

  // 왜 그런지: 월급이 끊긴 뒤(국민연금을 받는 동안) 한 달에 들어오는 돈과 쓰는 돈의 평균(지금 물가로, 만원)
  function whyRow(res, o) {
    const s = res.summary, full = res.rows.filter(r => !r.part), end = Math.min(90, s.depletionAge ?? 90), k = (r) => Math.pow(1 + o.infl, Math.max(0, r.year - o.nowYear)) * 12e4;
    const off = full.filter(r => !r.wage && r.age <= end), np = off.filter(r => r.np > 0 || r.occ > 0), list = np.length ? np : off.length ? off : full.filter(r => r.age <= end);
    if (!list.length) return null;
    const avg = (f) => list.reduce((t, r) => t + f(r) / k(r), 0) / list.length, a = Math.round(avg(r => flow(r).in)), b = Math.round(avg(r => flow(r).out));
    // 월급이 끊긴 뒤 연금이 나오기 전의 빈 해: 그 해들만 따로 평균(돈이 먼저 떨어지는 사람도 볼 수 있게 떨어진 뒤까지 셈함)
    const none = full.filter(r => !r.wage), first = none.find(r => r.np > 0 || r.occ > 0), mean = (l, f) => Math.round(l.reduce((t, r) => t + f(r) / k(r), 0) / l.length), part = (l) => { const x = mean(l, r => flow(r).in), y = mean(l, r => flow(r).out); return { from: l[0].age, to: l[l.length - 1].age, in: x, out: y, gap: y - x }; };
    const dry = first ? none.filter(r => r.age < first.age) : [], after = first ? none.filter(r => r.age >= first.age && r.age <= Math.max(end, first.age)) : [], pre = dry.length && after.length ? part(dry) : null, post = pre ? part(after) : null;
    return { from: list[0].age, to: list[list.length - 1].age, work: !!list[0].wage, in: a, out: b, gap: b - a, big: list.concat(off).some(r => r.big > 0), two: pre && pre.gap >= 10 && pre.gap > post.gap ? [pre, post] : null };
  }

  // o: {E, P, N, HP, base, picks, tries, res, today, F: FirstLines.build 결과, est: 어림한 칸 이름들, homeAsk: 집을 아직 안 물어봄, surv: 유족연금을 받는 사람, stay: 'stay'(집에 계속 살래요)·'move'(옮겨도 괜찮아요)·null(안 물어봄)}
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
    // 주택연금: 시작하는 나이마다 셈해서 견줌. 집을 옮기는 것을 넣어 보는 중이면 안 봄
    const today = (v, y) => Math.round(v / Math.pow(1 + ((prof.assume && prof.assume.inflation) || 0), Math.max(0, y - Y)) / 1e4) * 1e4, lo = home && !mv ? AI.minAge(prof, HP, Y) : null; let hpOpt = null, hpBest = null, hpNo = null;
    if (lo !== null) {
      const ages = [...new Set([...(a.hpOn ? [a.hpAge] : []), ...(lo > 60 ? [lo] : []), 60, 65, 70, 75, 80, 85])].filter(g => g >= lo && g <= 90).sort((x, y) => x - y);
      while (ages.length > 4) ages.splice(ages[ages.length - 1] === a.hpAge && a.hpOn ? 0 : ages.length - 1, 1);
      hpOpt = ages.map(g => { const me = a.hpOn && g === a.hpAge, c = N.apply(base, { ...picks, hpOn: true, hpAge: g }, E, Y).profile, h = c.housing; if (!h) return null;
        const r = me ? res : run({ ...picks, hpOn: true, hpAge: g }); return { age: g, month: today(h.monthly, h.from), dep: dep(r), end: r.rows[r.rows.length - 1].endTotal, ok: noWorse(r), r }; }).filter(Boolean);
      if (!hpOpt.length) { const x = AI.homePay(prof, lo, HP, Y); hpNo = x.ok ? null : x.why; hpOpt = null; }
      else hpBest = hpOpt.filter(x => x.ok && x.dep > A && !(a.hpOn && x.age === a.hpAge)).sort((x, y) => y.dep - x.dep || y.end - x.end)[0] || null;
    }
    if (mv && home) onCard('home', run(picks, tries.filter(t => t.id === 'gift')), { now: home.price, move: mv.id });
    else if (a.hpOn && home && (picks.hpOn !== undefined || picks.hpAge !== undefined)) onCard('home', run(wo('hpOn', 'hpAge')), { now: home.price, hp: true, at: a.hpAge, month: prof.housing ? today(prof.housing.monthly, prof.housing.from) : 0 });
    else if (o.homeAsk) put('home', 'more', { why: 'ask' });
    else if (!home) put('home', 'more', { why: 'nohome' });
    else if (dn && hpBest && !o.stay && hpBest.dep < dn.age) put('home', 'long', { ...long(dn), now: home.price, both: true, hpAt: hpBest.age, hpTo: hpBest.dep, at: dn.year - F.by, year: dn.year, size: F.home.down.size });   // 집에 계속 살고 싶은지 모르면 하나만 권하지 않음
    else if (o.stay === 'stay' && dn && !hpBest) put('home', 'keep', { now: home.price, why: 'stay' });
    else if (hpBest && (!dn || o.stay === 'stay' || (o.stay === 'move' ? hpBest.dep > dn.age : hpBest.dep >= dn.age))) put('home', 'long', { from: A, to: hpBest.dep, gain: cap(hpBest.dep) - cap(A), now: home.price, hp: true, at: hpBest.age, month: hpBest.month, tie: hpOpt.filter(x => x.dep === hpBest.dep).length > 1, down: dn ? { at: dn.year - F.by, dep: dn.age } : null, pick: { hpOn: true, hpAge: hpBest.age } });
    else if (dn) put('home', 'long', { ...long(dn), now: home.price, at: dn.year - F.by, year: dn.year, size: F.home.down.size });
    else put('home', 'keep', { now: home.price, why: none ? 'fine' : 'same' });
    if (hpOpt) { C.home.hpOpt = hpOpt.map(({ r, ok, ...x }) => x); C.home.hpAge = a.hpOn ? a.hpAge : null; }
    C.home.hpNo = hpNo;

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

    // 실업급여: 정년이나 회사 사정으로 그만두면. 아직 안 넣었고 정년까지 다니는 사람에게만 권하고, 나머지는 카드 안에서 알려 줌
    { const j = !retired && a.leave === 'me' ? N.joblessAt(prof, base, a, E, Y) : null, on = prof.extraIncome && prof.extraIncome.find(x => x.calc);
      if (on && a.leave === 'firm') { const r0 = run(wo('leave')), v = { ui: on.calc, uiOn: true };
        if (C.sev.st === 'on') Object.assign(C.sev, v); else if (C.sev.st === 'save') Object.assign(C.sev, v); else onCard('sev', r0, { amt, ...v, only: true }); }
      else if (j && j.ok) { const r = run({ ...picks, leave: 'firm' }), v = { ui: j, uiTo: dep(r), uiWork: a.work > 0 };
        if (C.sev.st === 'keep' && !v.uiWork && quitAge >= FIRM && dep(r) > A && noWorse(r)) put('sev', 'long', { amt, ...v, only: true, from: A, to: dep(r), gain: cap(dep(r)) - cap(A), pick: { leave: 'firm' } });
        else Object.assign(C.sev, v); } }

    // 연금통장: 한도까지 넣어도 돈이 일찍 떨어지지 않을 때만 권함
    const bal = (prof.accounts || []).reduce((t, x) => t + (x.balance || 0), 0), days = F.sum.days, lim = F.sum.cap;
    if (retired) put('acct', bal ? 'more' : 'keep', { bal, why: bal ? 'take' : 'late' });
    else if (picks.contrib > D.contrib) onCard('acct', run(wo('contrib')), { bal, act: picks.contrib });
    else if (lim <= 0) put('acct', 'keep', { bal, why: 'notax' });   // 낸 세금이 거의 없어 돌려받을 것이 없음
    else if (a.contrib >= lim) put('acct', 'keep', { bal, why: 'full' });
    else { const r = tight ? null : run({ ...picks, contrib: lim }); r && noWorse(r) && cost(res) - cost(r) + r.summary.refund - s.refund + basicOf(r) - basicOf(res) > 0 ? put('acct', 'save', { bal, act: lim, add: lim - a.contrib, days, from: A, to: dep(r), gain: cap(dep(r)) - cap(A) }) : put('acct', 'keep', { bal, why: 'cash' }); }

    // 건강보험료
    const T = F.tax, fx = T.fix;
    if (picks.kidHi || picks.keepHi) { const r0 = run(wo('kidHi', 'kidAge', 'keepHi')), x = T.from; onCard('health', r0, { less: Math.round((r0.summary.health - s.health) / 1e4) * 1e4, month: x ? x.month : 0, age: x ? x.age : null, reason: x ? x.reason : '', kid: !!picks.kidHi, keep: !!picks.keepHi }); }
    else if (!T.from) put('health', 'keep', { why: 'zero' });
    else if (fx && fx.key === 'irp' && C.sev.st === 'save') put('health', 'save', { via: 'irp', month: T.from.month, age: T.from.age, won: C.sev.health, reason: T.from.reason });
    else if (fx && fx.key === 'half') put('health', 'save', { via: 'half', month: T.from.month, age: T.from.age, won: Math.round(fx.less / 1e4) * 1e4, reason: T.from.reason });
    else if (fx && fx.key === 'keep') put('health', 'save', { via: 'keep', month: T.from.month, age: T.from.age, won: Math.round(fx.less / 1e4) * 1e4, reason: T.from.reason, pick: { keepHi: true } });
    else put('health', 'keep', { why: 'pay', month: T.from.month, age: T.from.age, reason: T.from.reason });

    // 국민연금: 받는 때를 바꿔 더 오래 쓸 때만 권함
    const f = N.facts(base, E, Y), will = a.npState === 'will' && prof.np.monthlyAtStart > 0, ref = f.npBase - F.by, on = picks.npShift !== undefined && picks.npShift !== D.npShift;
    const oc = prof.occ && prof.occ.me, ob = base.occ && base.occ.me;
    if (ob && !(prof.np.monthlyAtStart > 0)) {   // 공무원·교사·군인연금만 있는 사람: 공무원·교사는 일찍 받기를 견줌
      const mx = Occ.earlyMax(ob), v = { occ: true, name: Occ.PEN[ob.kind], kind: ob.kind, ref: ob.from === null ? null : ob.from - ob.by, start: ob.from === null ? null : ob.from - a.occE - ob.by, month: Math.round(ob.monthly * Occ.cutOf(a.occE)), need: ob.need };
      const onO = picks.occE !== undefined && picks.occE !== D.occE;
      if (onO) onCard('np', run(wo('occE')), v);
      else if (ob.st === 'now' || ob.from === null || !mx) put('np', 'keep', { ...v, why: 'gov' });
      else {
        const opt = [...new Set([Math.min(1, mx), Math.min(3, mx), mx])].map(n => { const r = run({ ...picks, occE: n }); return { n, age: v.ref - n, dep: dep(r), ok: noWorse(r), month: Math.round(ob.monthly * Occ.cutOf(n)), r }; });
        const best = opt.filter(x => x.ok && x.dep > A).sort((x, y) => y.dep - x.dep || x.n - y.n)[0];
        if (best) put('np', 'long', { ...v, from: A, to: best.dep, gain: cap(best.dep) - cap(A), act: best.age, n: best.n, actMonth: best.month, flip: (res.rows.find((q, i) => best.r.rows[i] && q.age > A && q.endTotal > best.r.rows[i].endTotal) || { age: null }).age, pick: { occE: best.n } });
        else put('np', 'keep', { ...v, why: 'gov', could: mx });
      }
    }
    else if (!will && a.npState === 'none' && (prof.np.short || picks.npKeep && prof.np.more && prof.np.more.fill)) {   // 10년을 못 채운 사람: 몇 년 더 내면 되는지
      const x = prof.np.more ? null : NM.plan(E, prof, { who: 'me', nowYear: Y }); put('np', 'more', { why: x && !x.ok ? 'lack' : 'short', have: x ? x.have : prof.np.more.have, need: x ? x.need : prof.np.more.years });
    }
    else if (!will && a.npState === 'now' && prof.np.monthlyAtStart > 0 && !o.surv && N.holdMax(f, E) > 0) {   // 받을 나이가 된 사람: 지금 받기와 몇 해 미루기를 견줌
      const mx = N.holdMax(f, E), infl = (prof.assume && prof.assume.inflation) || 0, now = (v, y) => v / Math.pow(1 + infl, y - Y), full = f.npBase + mx + 1;   // full: 일해서 깎이는 5년이 지난 해
      const opt = Array.from({ length: mx + 1 }, (_, n) => { const r = n === a.npHold ? res : run({ ...picks, npHold: n }), z = r.rows.find(q => q.year === Math.max(full, Y + 1 + n)) || r.rows[r.rows.length - 1];
        return { n, age: Y + 1 + n - F.by, dep: dep(r), month: Math.round(now(z.np / 12, z.year) / 1e4) * 1e4, ok: noWorse(r), r }; });
      const base0 = opt[0].r.rows; for (const x of opt) if (x.n) { let s0 = 0, s1 = 0; x.even = null; x.r.rows.forEach((q, i) => { s0 += now(base0[i].np, q.year); s1 += now(q.np, q.year); if (x.even === null && q.year > Y + x.n && s1 >= s0) x.even = q.age; }); }   // 받은 돈을 모두 더해 앞서는 나이
      const best = opt.filter(x => x.ok && x.dep > A && x.n !== a.npHold).sort((x, y) => y.dep - x.dep || x.n - y.n)[0], v = { hold: true, holdN: a.npHold, start: age0, end: f.npBase + 5 - F.by, month: opt[0].month, opt: opt.map(({ r, ok, ...x }) => x) };
      if (a.npHold > 0) onCard('np', run(wo('npHold')), v);
      else if (best) put('np', 'long', { ...v, from: A, to: best.dep, gain: cap(best.dep) - cap(A), act: best.age, n: best.n, pick: { npHold: best.n } });
      else put('np', 'keep', { ...v, why: 'now' });
    }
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

    // 국민연금 더 내기: 소득 없는 배우자가 들기, 60세 뒤에도 내기. 돈이 더 오래 갈 때만 권하고, 나머지는 카드 안에서 견줘 줌
    { const M = [], ing = [], infl = (prof.assume && prof.assume.inflation) || 0;
      for (const [who, key] of [['sp', 'npSp'], ['me', 'npKeep']]) {
        if (picks[key]) { const x = who === 'me' ? prof.np.more : prof.spouseNp && prof.spouseNp.more; if (x) ing.push({ who, key, month: x.month, add: x.add, years: x.years, total: x.now, start: x.start, fill: !!x.fill, from: x.from - F.by, get: x.start - F.by }); continue; }
        if (who === 'me' && a.npState !== 'will' && !(prof.np.short && a.npState === 'none')) continue;
        const x = NM.plan(E, prof, { who, nowYear: Y }); if (!x.ok) continue;
        const r = run({ ...picks, [key]: true }); let lump = null;
        if (x.fill && x.refund) {   // 안 내면 60세에 돌려받을 돈(반환일시금)까지 더한 계획보다도 오래 갈 때만 권함
          const c = N.apply(base, picks, E, Y), h0 = HP.apply(c.profile, tries, Y).profile, h = { ...h0, big: [...(h0.big || []), { year: x.refund.year, amount: -x.refund.amount, name: '한 번에 돌려받는 돈', auto: true }] }; lump = { won: x.refund.amount, dep: dep(P.run(E, h, { quiet: true })) };
        }
        M.push({ who, key, month: x.month, add: x.add, years: x.years, total: x.now, start: x.start, extra: x.extra, dep: dep(r), ok: noWorse(r) && !(lump && dep(r) <= lump.dep), ...(x.fill ? { fill: true, have: x.have, from: x.from - F.by, get: x.start - F.by, lump } : {}) });
      }
      const top = M.filter(x => x.ok && x.dep > A && !(x.who === 'sp' && a.spouse !== 'dep')).sort((x, y) => y.dep - x.dep)[0];
      if (ing.length && C.np.st !== 'on') onCard('np', run(wo('npSp', 'npKeep', 'npBack')), (({ start, ref, month, opt, flip, rows, why }) => ({ start, ref, month, opt, flip, rows, why, ing }))(C.np));
      else if (top && C.np.why !== 'gov' && (C.np.st === 'keep' || C.np.why === 'short' || C.np.st === 'long' && top.dep > C.np.to)) put('np', 'long', { ...C.np, st: 'long', act: undefined, n: undefined, more: top, from: A, to: top.dep, gain: cap(top.dep) - cap(A), pick: { [top.key]: true } });
      if (M.length) C.np.moreOpt = M; if (ing.length) C.np.ing = ing;
      // 한 사람이 먼저 떠난 뒤: 내가, 배우자가 먼저인 두 경우
      if (a.spouse !== 'none' && a.alone === 'no' && Y - F.by < a.aloneAge) C.np.alone = ['me', 'sp'].map(who => { const r = run({ ...picks, alone: who }), z = r.rows.find(q => q.age === a.aloneAge + 1), k = z ? Math.pow(1 + infl, z.year - Y) * 12e4 : 1;
        return { who, age: a.aloneAge, dep: dep(r), month: z ? Math.round((z.np + z.spouseNp + (z.occ || 0) + (z.occSp || 0) + (z.survivor || 0)) / k) * 1e4 : 0 }; });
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
    const longs = list.filter(c => c.st === 'long' && !(c.only && C.work.st === 'long')); let combo = null;   // 바로 다시 일하면 실업급여는 못 받아서 함께 셈하지 않음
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
