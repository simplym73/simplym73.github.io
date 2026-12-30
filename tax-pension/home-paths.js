/* 세금·연금 미리 준비 앱 — 집으로 노후를 버티는 네 가지 길 견주기 (26.12.27, 판 2.0.2)
 * 그대로 살기, 그대로 살며 주택연금, 작은 집으로 옮기기, 옮긴 집에서 주택연금까지. 셈은 지금 엔진을 다시 돌릴 뿐이고 아무 값도 바꾸지 않는다.
 * 「물려줄 집 몫」은 집값에서 주택연금으로 받은 돈과 이자, 보증료를 뺀 것(숫자 표의 HB_FEE·AS_HB_RATE).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./add-income.js'), require('./numbers-read.js'));
  else root.HomePaths = factory(root.AddIncome, root.TaxPensionNumbers);
})(typeof self !== 'undefined' ? self : this, function (AI, NUM) {
  'use strict';
  const RATE = NUM.n('AS_HB_RATE') + NUM.n('HB_FEE'), FIRST = NUM.n('HB_FEE_FIRST');
  // 주택연금 빚: 처음 보증료를 넣고 시작해, 해마다 받은 돈과 이자·보증료를 더함(받은 해의 돈은 반 해치 이자)
  function debtAt(hs, price0, y) {
    if (!hs || y < hs.from) return 0; let d = Math.min(price0, AI.PRICE) * FIRST;
    for (let k = hs.from; k <= y; k++) d = d * (1 + RATE) + hs.monthly * (k === hs.from && hs.startMonth ? 13 - hs.startMonth : 12) * (1 + RATE / 2);
    return d;
  }
  // o: {E, P, N, HP, base, picks, tries, Y}
  function build(o) {
    const { E, P, N, HP, base, Y } = o, picks = o.picks || {}, tries = o.tries || [], by = Number(base.birth.slice(0, 4)), age0 = Y - by;
    const strip = (() => { const q = { ...picks }; delete q.hpOn; delete q.hpAge; return q; })(), planHp = !!N.defaults(base, E, Y).hpOn, plain = planHp ? { ...strip, hpOn: false } : strip, gifts = tries.filter(t => t.id === 'gift'), mv = tries.find(t => t.on && t.id !== 'gift') || null;
    const run = (pk, t) => { const c = N.apply(base, pk, E, Y), x = HP.apply(c.profile, t || gifts, Y); return { r: P.run(E, x.profile, { quiet: true }), p: x.profile, pre: c.profile, it: x.items.find(i => i.id !== 'gift') || null }; };
    const a = run(plain), home = HP.homeOf(a.pre); if (!home) return null;
    const g = (a.pre.assume && a.pre.assume.inflation) || 0, hz = a.pre.assume.horizonAge || 100, T = age0 < 85 ? Math.min(90, hz) : hz, yT = by + T, now = (v, y) => v / Math.pow(1 + g, Math.max(0, y - Y)), dep = (q) => q.r.summary.depletionAge ?? hz + 1, near = (v) => Math.round(v / 1e6) * 1e6;
    const pack = (q, more) => {
      const row = q.r.rows.find(x => x.year === yT) || q.r.rows[q.r.rows.length - 1], hs = q.p.housing, it = q.it && q.it.ok ? q.it : null, mt = it && it.id !== 'sell' ? it.next / it.value : 1;
      const price = (y) => it && it.id === 'sell' && y >= it.year ? it.next : HP.valueAt(home, y, it && more.flat ? 0 : g) * (it && y >= it.year ? mt : 1);
      return { dep: dep(q), end: row.endTotal, month: hs ? Math.round(now(hs.monthly, hs.from) / 1e4) * 1e4 : 0, at: hs ? hs.from - by : null, cash: it ? near(now(it.cash, it.year)) : 0, moveAge: it ? it.year - by : null, year: it ? it.year : null,
        short: row.endTotal < 0 ? near(now(-row.endTotal, yT)) : 0, left: near(now(Math.max(0, price(yT) - debtAt(hs, hs ? price(hs.from) : 0, yT)), yT)), ...more };
    };
    const out = { hz, T, age0, price: home.price, planHp, A: pack(a, {}), B: null, C: null, D: null, no: null, noText: '' };
    const better = (l) => l.sort((x, y) => y.dep - x.dep || y.end - x.end)[0] || null;

    // 주택연금: 이미 계획에 있거나 골라 둔 나이가 있으면 그것, 아니면 가장 오래 가는 나이
    const lo = AI.minAge(a.pre, HP, Y), chosen = !mv && picks.hpOn !== undefined ? picks.hpOn : planHp, hpPick = (age) => ({ ...strip, hpOn: true, hpAge: age });
    if (chosen) { const q = run(planHp && picks.hpAge === undefined ? strip : { ...strip, hpOn: true, ...(picks.hpAge !== undefined ? { hpAge: picks.hpAge } : {}) }); if (q.p.housing) out.B = pack(q, { pick: null }); }
    else if (lo !== null) {
      const ages = [...new Set([...(lo > 60 ? [lo] : []), 60, 65, 70, 75, 80, 85])].filter(x => x >= lo && x <= 90).slice(0, 4).filter((x, _, l) => !(o.at && l.includes(o.at)) || x === o.at);   // parts.js와 같은 나이들. 카드가 고른 나이(at)가 있으면 그것
      out.B = better(ages.map(x => { const q = run(hpPick(x)); return q.p.housing ? pack(q, { pick: { hpOn: true, hpAge: x } }) : null; }).filter(Boolean));
      if (!out.B) { const x = AI.homePay(a.pre, lo, HP, Y); if (!x.ok) { out.no = x.why; out.noText = x.text; } }
    }
    // 작은 집: 넣어 본 것이 있으면 그것, 아니면 앱이 처음 권하는 해와 크기
    const C0 = mv || { id: 'down', on: true, a: HP.defaults('down', a.pre, Y, a.r.summary.cashShortYear) }, c = run(plain, [...gifts, { ...C0, a: { ...C0.a, hp: false } }]);
    if (c.it && c.it.ok) out.C = pack(c, { kind: C0.id, size: C0.a.size, flat: C0.a.grow === 'flat', a: C0.a });
    // 하나로 모자라면: 옮긴 집에서 주택연금까지
    if (Math.max(out.A.dep, out.B ? out.B.dep : 0, out.C ? out.C.dep : 0) <= hz && out.C && out.C.kind === 'down' && lo !== null) {
      const L = [], y0 = HP.minYear(a.pre, Y), ys = [...new Set([C0.a.year, by + 60, by + 65, by + 70].map(y => Math.max(y, y0)))];
      for (const y of ys) for (const x of [...new Set([Math.max(lo, y - by + 1), 65, 70, 75])].filter(x => x > y - by && x >= lo && x <= 90)) {
        const t = { id: 'down', on: true, a: { ...C0.a, year: y, hp: true } }, q = run(hpPick(x), [...gifts, t]); if (q.p.housing && q.it && q.it.ok) L.push(pack(q, { kind: 'down', size: C0.a.size, flat: C0.a.grow === 'flat', pick: { hpOn: true, hpAge: x }, a: t.a })); }
      const d = better(L); if (d && d.dep > Math.max(out.B ? out.B.dep : 0, out.C.dep)) out.D = d;
    }
    return out;
  }
  /* 어느 길을 먼저 보일지. stay: 'stay'(계속 살래요), 'move'(옮겨도 괜찮아요), null(아직 안 물어봄 → 고르지 않음) */
  function first(h, stay) {
    if (!h || h.A.dep > h.hz) return null; const up = (x) => x && x.dep > h.A.dep;
    if (stay === 'stay') return up(h.B) ? 'B' : null;
    if (stay === 'move') return up(h.C) && !(h.B && h.B.dep > h.C.dep) ? 'C' : up(h.B) ? 'B' : null;
    return null;
  }
  return { build, first, debtAt, RATE };
});
