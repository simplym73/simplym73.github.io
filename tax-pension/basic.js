/* 세금·연금 미리 준비 앱 — 기초연금 (26.12.26, 판 1.5)
 * 그해에 받을 수 있는지와 얼마인지를 해마다 다시 본다. 모은 돈을 써서 줄면 나중에 받게 되기도 한다.
 * - 법에 적힌 숫자는 모두 아래 LAW 한곳에만 둔다(26.12.26 법제처 원문으로 확인). 해마다 1월에 새 고시로 바꾼다.
 * - 아직 국회를 다 통과하지 않은 법(BILL)은 on이 false라서 셈에 안 들어간다. 시행되면 숫자를 원문과 맞추고 on을 true로.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.TaxPensionBasic = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const LAW = {
    year: 2026, age: 65,
    full: 349700,                 // 기준연금액(고시 제3조)
    line: 2470000, two: 1.6,      // 선정기준액: 혼자 247만원, 부부 1.6배(고시 제2조, 시행령 제4조②)
    both: 0.2,                    // 부부가 함께 받으면 각자 20% 덜 받음(법 제8조①)
    floor: 0.1,                   // 기준 바로 아래에서도 기준연금액의 10%는 줌(시행령 제11조①②⑤)
    npAll: 1.5, npMid: 2, npTop: 2.5, plus: 0.5,   // 국민연금이 기준연금액의 150% 이하면 다 줌, 200%까지는 250%에서 뺀 금액 보장(법 제6조, 시행령 제10조), 부가연금액 1/2(법 제5조⑤)
    workFree: 1160000, workCut: 0.3, intFree: 40000,   // 월급에서 116만원을 빼고 남은 것의 30%를 더 뺌, 이자는 월 4만원까지 안 셈(고시 제6조·제6조의2)
    area: { big: 135e6, mid: 85e6, small: 72.5e6 },    // 집에서 빼 주는 금액(고시 제8조)
    finFree: 20e6, rate: 0.04,    // 금융재산에서 빼 주는 금액(고시 제9조), 재산을 소득으로 바꾸는 비율 연 4%(시행규칙 제4조②)
  };
  const TEXT = '기초연금법 제3조(65세, 소득 기준)·제5조·제6조(국민연금이 많으면 줄어듦)·제8조(부부 감액, 기준 근처 감액) · 시행령 제4조·제10조·제11조 · 시행규칙 제2조~제4조 · 보건복지부고시 제2026-156호(26.7.30 시행)';
  // 26.12.21 국회 법제사법위원회까지 통과한 고칠 법. 구간 기준은 보도(기준중위소득의 20%·40%쯤)라 어림. 27년 1인 기준중위소득 2,736,042원
  const BILL = { on: false, from: 2027, months: 9, lines: [0.2 * 2736042, 0.4 * 2736042], full: [380000, 359000, 349700], frozen: 2, both: [0.1, 0.1, 0.2] };
  const GROW = { line: 0.01 };    // 가정: 받을 수 있는 소득 기준이 해마다 물가보다 더 오르는 비율(평균 월급을 따라감)

  const clampN = (x) => Math.max(0, x);
  // 국민연금에 맞춰 줄어든 뒤 한 사람 몫. m: 달마다 받는 국민연금, raw: 일찍·늦게 받기 전 금액, share: 그 가운데 모두에게 고르게 나눠 주는 몫(A급여)의 비율
  function byNp(full, m, raw, share) {
    if (m <= full * LAW.npAll) return full;
    const f5 = Math.min(full, clampN(full - raw * share * 2 / 3) + full * LAW.plus);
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
