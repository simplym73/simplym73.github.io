/* 세금·연금 미리 준비 앱 — 「한 달에 얼마 쓰면 100세까지」 거꾸로 셈 (26.12.29)
 * 생활비 하나만 바꿔 가며 지금 엔진을 여러 번 돌려, 돈이 끝까지 안 떨어지는 가장 큰 금액을 찾는다. 다른 숫자는 그대로.
 * 금액은 지금 물가로 본 한 달 생활비(지금부터 바꾸는 것으로 봄). 앞으로 물가만큼 오르고, 나이가 들면 덜 쓰는 가정은 엔진과 같다.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Enough = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const W = 10000, TOP = 1e6;                       // 만원 단위로 찾음, 끝은 월 100억원
  const LOW = 1500000, CUT = 0.8, HALF = 0.5;       // 권해도 되는 만큼: parts.js 생활비 카드처럼 월 150만원 아래로는 권하지 않음(지금도 적게 쓰면 20%까지), 절반 넘게 줄이라고도 안 함
  // ok(원): 그만큼 쓰면 끝까지 남는지. now: 지금 한 달 생활비(원)
  function most(ok, now) {
    const f = (m) => ok(m * W), n = Math.max(1, Math.floor(now / W)); let lo, hi;
    if (f(n)) { lo = n; hi = n * 2; while (f(hi)) { lo = hi; hi *= 2; if (hi > TOP) return Infinity; } }
    else { lo = 0; hi = n; }
    while (hi - lo > 1) { const m = Math.floor((lo + hi) / 2); if (f(m)) lo = m; else hi = m; }
    return lo * W;                                   // 0이면 한 푼도 안 써도 모자람
  }
  // st: spare(지금보다 더 써도 됨) · cut(줄이면 됨) · hard(생활비만 줄여서는 어려움) · free(끝이 없음)
  function judge(to, now, none) {
    if (to === Infinity) return { st: 'free', to: null, now };
    if (none) return { st: 'spare', to: Math.max(to, Math.floor(now / W) * W), now };
    return { st: to >= Math.min(LOW, now * CUT) && to >= now * HALF ? 'cut' : 'hard', to, now };
  }
  return { most, judge, W, LOW };
});
