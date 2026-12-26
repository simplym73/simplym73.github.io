/* 세금·연금 미리 준비 앱 — 기초연금 (26.12.26, 판 1.5)
 * 그해에 받을 수 있는지와 얼마인지를 해마다 다시 본다. 모은 돈을 써서 줄면 나중에 받게 되기도 한다.
 * - 법에 적힌 숫자는 모두 숫자 표(numbers.js)의 BP_ 줄에서 읽는다. 새해 고시가 나오면 표에 새 줄을 더한다.
 * - 아직 국회를 다 통과하지 않은 법(BILL, 표의 BB_ 줄)은 BB_ON이 0이라서 셈에 안 들어간다. 시행되면 숫자를 원문과 맞추고 1로.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./numbers-read.js'));
  else root.TaxPensionBasic = factory(root.TaxPensionNumbers);
})(typeof self !== 'undefined' ? self : this, function (N) {
  'use strict';
  const LAW = {
    year: +N.row('BP_FULL').from.slice(0, 4), age: N.n('BP_AGE'),
    full: N.n('BP_FULL'),                 // 기준연금액(고시 제3조)
    line: N.n('BP_LINE'), two: N.n('BP_TWO'),      // 선정기준액: 혼자, 부부는 몇 배(고시 제2조, 시행령 제4조②)
    both: N.n('BP_BOTH'),         // 부부가 함께 받으면 각자 덜 받는 비율(법 제8조①)
    floor: N.n('BP_FLOOR'),       // 기준 바로 아래에서도 주는 최저 비율(시행령 제11조①②⑤)
    npAll: N.n('BP_NP', 1), npMid: N.n('BP_NP', 2), npTop: N.n('BP_NP', 3), plus: N.n('BP_PLUS'), aCut: [N.row('BP_A_CUT').base, N.n('BP_A_CUT')],   // 국민연금이 기준연금액의 npAll배 이하면 다 줌, npMid배까지는 npTop배에서 뺀 금액 보장(법 제6조, 시행령 제10조), 부가연금액(법 제5조⑤)
    workFree: N.n('BP_WORK_FREE'), workCut: N.n('BP_WORK_CUT'), intFree: N.n('BP_INT_FREE'),   // 월급에서 먼저 빼는 금액과 남은 것에서 더 빼는 비율, 안 세는 이자(고시 제6조·제6조의2)
    area: { big: N.n('BP_AREA', 1), mid: N.n('BP_AREA', 2), small: N.n('BP_AREA', 3) },    // 집에서 빼 주는 금액(고시 제8조)
    finFree: N.n('BP_FIN_FREE'), rate: N.n('BP_ASSET_RATE'),    // 금융재산에서 빼 주는 금액(고시 제9조), 재산을 한 해 소득으로 바꾸는 비율(시행규칙 제4조②)
  };
  const TEXT = '기초연금법 제3조(65세, 소득 기준)·제5조·제6조(국민연금이 많으면 줄어듦)·제8조(부부 감액, 기준 근처 감액) · 시행령 제4조·제10조·제11조 · 시행규칙 제2조~제4조 · 보건복지부고시 제2026-156호(26.7.30 시행)';
  // 26.12.21 국회 법제사법위원회까지 통과한 고칠 법. 구간 기준은 보도로 어림
  const BILL = { on: N.n('BB_ON') === 1, from: N.n('BB_FROM'), months: N.n('BB_MONTHS'), lines: N.all('BB_LINE').map(x => x * N.n('BB_MEDIAN')), full: N.all('BB_FULL'), frozen: 2, both: N.all('BB_BOTH') };
  const GROW = { line: N.n('AS_BP_GROW') };    // 가정: 받을 수 있는 소득 기준이 해마다 물가보다 더 오르는 비율(평균 월급을 따라감)

  const clampN = (x) => Math.max(0, x);
  // 국민연금에 맞춰 줄어든 뒤 한 사람 몫. m: 달마다 받는 국민연금, raw: 일찍·늦게 받기 전 금액, share: 그 가운데 모두에게 고르게 나눠 주는 몫(A급여)의 비율
  function byNp(full, m, raw, share) {
    if (m <= full * LAW.npAll) return full;
    const f5 = Math.min(full, clampN(full - raw * share * LAW.aCut[0] / LAW.aCut[1]) + full * LAW.plus);
    return m <= full * LAW.npMid ? Math.min(full, Math.max(f5, full * LAW.npTop - m)) : f5;
  }
  /* o: {year, infl, grow, couple, spouseAge(없으면 나와 같음), age, np, npRaw, npShare, spNp, spShare, priv, wages[세금 떼기 전 월급], biz, interest, home(공시가격), deposit, fin, debt, area}
   * 모두 한 달·그해 돈 기준. 돌려주는 값: me·sp(한 달), sum(소득으로 본 금액), line, parts, state: ok|cut|over|young */
  function month(o) {
    const n = Math.max(0, o.year - LAW.year), up = Math.pow(1 + o.infl, n), upLine = up * Math.pow(1 + (o.grow ?? GROW.line), n);
    const line = LAW.line * upLine * (o.couple ? LAW.two : 1), free = LAW.workFree * up;
    const p = { np: o.np + (o.spNp || 0), priv: o.priv || 0, biz: o.biz || 0, interest: clampN((o.interest || 0) - LAW.intFree) };
    p.work = (o.wages || []).reduce((s, w) => s + clampN(w - free) * (1 - LAW.workCut), 0);
    const real = clampN((o.home || 0) + (o.deposit || 0) - LAW.area[o.area || 'mid']), fin = clampN((o.fin || 0) - LAW.finFree);
    p.asset = clampN(real + fin - (o.debt || 0)) * LAW.rate / 12; p.homePart = real * LAW.rate / 12; p.finPart = fin * LAW.rate / 12;
    const sum = p.np + p.priv + p.biz + p.interest + p.work + p.asset, meOk = o.age >= LAW.age, spOk = !!o.couple && (o.spouseAge ?? o.age) >= LAW.age;
    const base = { sum, line, parts: p, couple: !!o.couple, both: meOk && spOk };
    if (!meOk && !spOk) return { ...base, me: 0, sp: 0, full: 0, state: 'young' };
    if (sum > line) return { ...base, me: 0, sp: 0, full: LAW.full * up, state: 'over' };
    let full = LAW.full * up, cutBoth = LAW.both;
    if (BILL.on && o.year >= BILL.from) { const k = (o.couple ? LAW.two : 1) * up / Math.pow(1 + o.infl, BILL.from - LAW.year) * Math.pow(1 + (o.grow ?? GROW.line), o.year - BILL.from), t = sum <= BILL.lines[0] * k ? 0 : sum <= BILL.lines[1] * k ? 1 : 2;
      full = BILL.full[t] * (t === BILL.frozen ? 1 : Math.pow(1 + o.infl, o.year - BILL.from)); cutBoth = BILL.both[t]; }
    const two = meOk && spOk, k = two ? 1 - cutBoth : 1;
    const me0 = meOk ? byNp(full, o.np, o.npRaw ?? o.np, o.npShare ?? 0.5) : 0, sp0 = spOk ? byNp(full, o.spNp || 0, o.spNp || 0, o.spShare ?? 0.5) : 0;
    const want = (me0 + sp0) * k, room = Math.max(line - sum, full * LAW.floor * (two ? 2 : 1)), give = Math.min(want, room), r = want ? give / want : 0;
    let me = me0 * k * r, sp = sp0 * k * r;
    if (two) { if (r < 1) { me = Math.max(me, full * LAW.floor); sp = Math.max(sp, full * LAW.floor); } }
    return { ...base, me: Math.round(me), sp: Math.round(sp), full, k, me0, sp0, edge: r < 1, npCut: me0 < full || (spOk && sp0 < full), state: 'ok' };
  }
  return { LAW, BILL, GROW, TEXT, month, byNp };
});
