/* 세금·연금 미리 준비 앱 — 모르는 금액을 쉬운 답으로 어림하기 (26.12.26, 판 1.3)
 * 퇴직금 ← 다닌 햇수(또는 지금까지 쌓인 돈), 국민연금 ← 일한 햇수, 생활비 ← 한 달에 남는 돈. 월급은 이미 넣은 값을 같이 쓴다.
 * 앞날과 어림에 쓰는 가정은 모두 A에 모아 둔다. A.wageGrow는 물가만큼 오르는 몫이고, 나이에 따라 물가와 다르게 움직이는 몫은 future.js에서 받아 온다(sev의 o.real).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Rough = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const A = {
    wageGrow: 0.02,                                  // 월급이 한 해에 물가만큼 오르는 비율(앱의 물가 가정과 같음)
    // 세금과 보험료를 떼고 손에 쥐는 비율: [세금 떼기 전 한 해 월급(만원), 비율]
    net: [[0, 0.91], [3000, 0.90], [5000, 0.855], [8000, 0.80], [12000, 0.745], [20000, 0.66], [40000, 0.6]],
    paid: { work: 0.92, self: 0.75 },                // 일한 햇수 가운데 국민연금을 낸 몫
    ahead: { work: 0.9, self: 0.6 },                 // 앞으로 일할 햇수 가운데 낼 몫
    told: { work: 0.8, self: 0.6 },                  // 지금 버는 돈에 견준 국민연금 신고 금액(평생 평균)
    spouse: { years: 18, told: 0.8 },                // 배우자 국민연금 어림: 낸 햇수와 지금 월급에 견준 신고 금액(평생 평균)
    // 공무원 퇴직수당이 회사 퇴직금의 몇 배인지: [다닌 햇수, 비율](인사혁신처 누리집 퇴직수당 지급비율, 26.12.26 확인)
    govSev: [[5, 0.065], [10, 0.2275], [15, 0.2925], [20, 0.325], [999, 0.39]],
    minYears: 10,                                    // 10년을 못 채우면 다달이 받는 연금이 없음
    // 결론을 폭으로 보일 때 흔드는 크기: [적을 때, 많을 때]
    wide: { living: [-0.065, 0.065], left: { won: 130000, rate: 0.25 }, sevTen: [-0.3, 0.2], sevNow: [-0.12, 0.12], sevNone: [-0.5, 0.1], npWorked: [-0.18, 0.18], npNone: [-0.3, 0.3] },
  };
  const lerp = (x, p) => { for (let i = 1; i < p.length; i++) if (x <= p[i][0]) { const [a, b] = p[i - 1], [c, e] = p[i]; return b + (e - b) * Math.max(0, (x - a) / (c - a)); } return p[p.length - 1][1]; };
  // 통장에 들어오는 월급 → 세금 떼기 전 월급
  function gross(net) { const y = net * 12 / 1e4; let lo = y, hi = y * 2; for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2; if (m * lerp(m, A.net) < y) lo = m; else hi = m; } return Math.round(lo / 12 * 1e4); }
  // 넣은 날부터 그만두는 해 끝까지 몇 년
  const restYears = (at, R) => Math.max(0, (Date.UTC(R, 11, 31) - Date.UTC(+at.slice(0, 4), +at.slice(5, 7) - 1, +at.slice(8, 10))) / 864e5 / 365.25);
  // 그만둘 때 받을 퇴직금(그때 돈). 마지막 월급 × 다닌 햇수. o: {pay, ten 또는 now(지금까지 쌓인 돈), at, R, real(물가를 뺀 월급이 그때 몇 배인지, 없으면 1)}
  function sev(o) {
    const g = gross(o.pay), rest = restYears(o.at, o.R), years = o.now !== null && o.now !== undefined && g > 0 ? o.now / g : o.ten;
    return Math.round(g * Math.pow(1 + A.wageGrow, Math.max(0, o.R - +o.at.slice(0, 4))) * (o.real ?? 1) * (years + rest) / 1e6) * 1e6;
  }
  // 65세 무렵부터 받을 국민연금 한 달 금액(지금 돈 기준)
  function np(o, E) {
    const j = o.job === 'self' ? 'self' : 'work', ahead = Math.max(0, Math.min(60, Math.max(o.quit, o.age)) - Math.min(o.age, 60)), y = Math.min(o.worked, Math.max(0, Math.min(o.age, 60) - 18)) * A.paid[j] + ahead * A.ahead[j];
    if (y < A.minYears) return { won: 0, years: y };
    return { won: Math.round(E.npShortfall({ months: Math.round(y * 12), fullPay: gross(o.pay) * A.told[j], date: `${o.Y}-12-31` }).loss / 1e4) * 1e4, years: y };
  }
  // 배우자가 받을 국민연금 한 달 금액(지금 돈). 월급만 알고 햇수를 모를 때
  const spNp = (pay, E, Y) => pay > 0 ? Math.round(E.npShortfall({ months: A.spouse.years * 12, fullPay: gross(pay) * A.spouse.told, date: `${Y}-12-31` }).loss / 1e4) * 1e4 : 0;
  const govSev = (won, years) => Math.round(won * A.govSev.find(([to]) => years < to)[1] / 1e6) * 1e6;
  // 한 달에 쓰는 돈 = 버는 돈 − 남는 돈 − 다달이 갚는 돈
  const living = (a) => Math.round((a.pay + (a.spouse === 'work' ? a.spousePay || 0 : 0) - a.left - (a.endPay || 0)) / 1e4) * 1e4;

  // 결론의 폭: 정확하지 않을 수 있는 칸을 하나씩 흔들어 다시 셈하고, 움직인 나이를 합침(제곱해서 더한 뒤 제곱근)
  // v: 지금 셈에 쓴 {living, sev, np}, run: 답 → 돈이 떨어지는 나이(100세까지 남으면 101). 최대 7번 셈함
  function range(a, v, run) {
    const c = run(a), W = A.wide, L = [], shift = (x, [p, q]) => [x * (1 + p), x * (1 + q)];
    if (a.left !== null) { const d = W.left.won + W.left.rate * Math.abs(a.left); L.push(['living', [v.living - d, v.living + d]]); } else L.push(['living', shift(v.living, W.living)]);
    if (a.job === 'work' && a.sev === null) L.push(['sev', shift(v.sev, a.sevNow !== null ? W.sevNow : a.ten !== null ? W.sevTen : W.sevNone)]);
    if (a.np === null && v.np > 0) L.push(['np', shift(v.np, a.worked !== null ? W.npWorked : W.npNone)]);
    let up = 0, dn = 0;
    for (const [k, two] of L) { const d = two.map(x => run({ ...a, left: null, living: v.living, [k]: Math.round(Math.max(k === 'living' ? 1e5 : 0, x) / 1e4) * 1e4 }) - c); up += Math.max(0, ...d) ** 2; dn += Math.min(0, ...d) ** 2; }
    return { mid: c, lo: Math.round(c - Math.sqrt(dn)), hi: Math.min(101, Math.round(c + Math.sqrt(up))) };
  }
  const say = (r) => r.lo > 100 ? '100세까지 남아요' : r.hi > 100 ? `${r.lo}세 넘게 써요` : r.lo === r.hi ? `${r.lo}세쯤` : `${r.lo}~${r.hi}세쯤`;
  return { A, gross, restYears, sev, np, spNp, govSev, living, range, say };
});
