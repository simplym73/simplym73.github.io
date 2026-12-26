/* 세금·연금 미리 준비 앱 — 「모아 둔 돈」 고치기의 셈 부분 (26.12.26, 판 1.6)
 * 시트 줄(assets_fin·isa·acct_nh)에서 금액을 꺼내고, 고친 금액을 같은 줄에 덧입힌다. 화면은 money-ui.js.
 * 고친 날이 새 기준일이 된다: 그날 잔액에서 시작해 다음 날부터 셈하기 때문(sheetProfile.js·projection.js).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Money = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const MAX = 1e11, KEYS = { fin: 'assets_fin', isa: 'isa', nh: 'acct_nh' };
  const num = (v) => { const n = Number(String(v ?? '').replace(/[,\s원]/g, '')); return Number.isFinite(n) ? n : 0; };
  const BAL = /(^|;)(\s*잔액\s*:)([^;]*)/;
  const ok = (v) => Number.isInteger(v) && v >= 0 && v <= MAX;
  // 시트 줄 → {fin, isa, nh}. 줄이 없으면 null
  function read(rows) {
    const g = (k) => (rows || []).find(r => r.key === k), f = g(KEYS.fin), i = g(KEYS.isa), n = g(KEYS.nh), m = n && BAL.exec(String(n.value));
    return { fin: f ? num(f.value) : null, isa: i ? num(i.value) : null, nh: m ? num(m[3]) : null };
  }
  // 고친 모습 {total, isa, nh} → 시트에 적을 금액. ISA는 모아 둔 돈 안에 든 몫이라 전체보다 클 수 없음
  function toSet(v, was) {
    const isa = was.isa === null ? null : Math.min(v.isa, v.total), s = { fin: v.total - (isa || 0) };
    if (isa !== null) s.isa = isa;
    if (was.nh !== null && v.nh !== was.nh) s.nh = v.nh;   // 연금저축은 고쳤을 때만(그대로면 옛 기준일을 남김)
    return s;
  }
  // 같은 줄에 금액과 기준일을 덧입힌 새 줄(원래 줄은 안 바꿈)
  function apply(rows, set, at) {
    for (const k of Object.keys(set)) if (!(k in KEYS) || !ok(set[k])) throw new Error('금액이 이상해요');
    return rows.map(r => { const k = Object.keys(KEYS).find(x => KEYS[x] === r.key); if (!k || set[k] === undefined) return r;
      return { ...r, asOf: at, value: k === 'nh' ? String(r.value).replace(BAL, (m, a, b) => a + b + set.nh) : String(set[k]) }; });
  }
  // 새 금액이 전과 너무 다르면 한 번 더 보게 함(0을 하나 더 누른 때)
  function odd(now, old) { return !old || now === old ? '' : now === 0 ? '없어요로 넣어요. 맞나요?' : now >= old * 5 ? `전보다 ${Math.round(now / old)}배 많아요. 맞나요?` : now <= old / 5 ? `전보다 많이 줄었어요. 맞나요?` : ''; }
  // 올해 연금저축에 아직 넣을 돈(계획). 이미 넣었으면 연금저축 잔액도 고쳐야 두 번 안 빠짐
  function toPut(p) {
    const a = (p.accounts || []).find(x => x.contrib), c = a && a.contrib, y = p.startYear; if (!c || y < c.from || y > c.to) return 0;
    return Math.max(0, c.annual - (c.paid && c.paid.year === y ? c.paid.amount : 0));
  }
  return { MAX, KEYS, read, toSet, apply, odd, toPut, ok };
});
