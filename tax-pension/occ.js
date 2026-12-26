/* 세금·연금 미리 준비 앱 — 공무원·사학·군인연금 (26.12.26, 판 2.0)
 * - 국민연금과 다른 점만 여기서 셈한다: 받기 시작하는 해, 일찍 받기, 모를 때 어림, 남은 배우자 몫, 세금 매기는 몫.
 * - 공무원과 교사(국공립·사립)는 받는 나이 규칙이 같다(사립학교교직원 연금법 부칙 6330호 제8조·13561호 제7조·제8조) → kind 'gov'. 군인은 'mil'.
 * - 해마다 셈은 projection.js의 row.occ(나)와 row.occSp(배우자). 답은 own.js의 occ·gov, spOcc·spGov.
 * - 일하면 깎이는 기준 금액은 원문을 못 봐서 셈에 안 넣고 글로만 알려 준다(tips.js).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./numbers-read.js'), require('./rough.js'));
  else root.Occ = factory(root.TaxPensionNumbers, root.Rough);
})(typeof self !== 'undefined' ? self : this, function (N, Rough) {
  'use strict';
  const AGE = N.list('GV_AGE'), OLD = N.row('GV_OLD'), EARLY = N.row('GV_EARLY'), CAP = N.list('GV_CAP'), RATE = N.list('GV_RATE').map(r => [r.lo, r.rate]), MIL = N.row('MIL_RATE');
  const OLDMIN = N.row('GV_MIN'), MIN = { gov: N.n('GV_MIN'), mil: N.row('MIL_MIN').lo }, JOIN = { gov: N.n('AS_OCC_JOIN', 1), mil: N.n('AS_OCC_JOIN', 2) }, AVG = N.n('AS_OCC_AVG'), TAX = N.n('NP_TAX_BEGIN');
  const HALF = 0.5;   // 들어간 해만 알아서 그해 한가운데 들어간 것으로 봄. 그만두는 때는 그해 끝
  const NAME = { gov: '공무원·교사', mil: '군인' }, PEN = { gov: '공무원연금', mil: '군인연금' };
  const LAW = {
    gov: '공무원연금법 제43조(10년 넘게 다니면 연금) · 부칙 제15523호 제11조(그만둔 해에 따라 60~65세부터) · 부칙 제6328호 제10조(95년까지 들어간 사람) · 제35조(해마다 물가만큼 오름)\n사립학교 교직원도 같아요: 사립학교교직원 연금법 제42조 · 부칙 제13561호 제7조·제8조 · 부칙 제6330호 제8조',
    mil: '군인연금법 제21조(20년 넘게 복무하면 전역한 때부터) · 제5조⑥(19년 6개월부터 20년으로 봄) · 제14조(해마다 물가만큼 오름)',
    left: '공무원연금법 제55조 · 군인연금법 제30조(남은 배우자는 60%) · 공무원연금법 제40조·제41조 · 군인연금법 제19조·제20조(남은 사람도 이런 연금을 받으면 그 절반) · 소득세법 제12조4호가목(유족연금은 세금 없음)',
  };
  const years = (join, R) => Math.max(0, R + 1 - join - HALF);
  const capOf = (kind, join) => kind === 'mil' ? MIL.base : (CAP.find(r => 2016 - join - HALF >= r.lo) || CAP[CAP.length - 1]).rate;   // 셈에 넣는 햇수의 끝(2016년 앞에 다닌 햇수로 정해짐)
  // 받기 시작하는 해. year가 null이면 다달이 받는 연금이 없음
  function start(kind, by, join, R) {
    const y = years(join, R), min = kind === 'gov' && R < OLDMIN.hi ? OLDMIN.base : MIN[kind]; if (y < min) return { year: null, why: 'short', need: kind === 'mil' ? N.n('MIL_MIN') : min };
    if (kind === 'mil') return { year: R + 1, why: 'mil' };
    if (join <= OLD.hi) {   // 95년까지 들어간 사람: 2001년에 20년에서 모자라던 만큼 20년 뒤에 더 다녔으면 바로, 아니면 60세
      const lack = Math.max(0, OLD.base - (OLD.lo - join - HALF)); if (y >= OLD.base + lack) return { year: R + 1, why: 'old' };
      return { year: Math.max(R + 1, by + OLD.rate), why: 'age', age: OLD.rate };
    }
    const age = (AGE.find(r => R < (r.hi ?? 9999)) || AGE[AGE.length - 1]).rate; return { year: Math.max(R + 1, by + age), why: 'age', age };
  }
  // 몇 년까지 일찍 받을 수 있는지(군인은 없음)
  const earlyMax = (o) => o && o.kind === 'gov' && o.st !== 'now' && o.from ? Math.max(0, Math.min(EARLY.hi, o.from - Math.max(o.R + 1, o.Y + 1))) : 0;
  const cutOf = (n) => 1 - EARLY.rate * n;
  const rateAt = (y) => { if (y >= RATE[RATE.length - 1][0]) return RATE[RATE.length - 1][1]; for (let i = 1; i < RATE.length; i++) if (y < RATE[i][0]) { const [a, b] = RATE[i - 1], [c, d] = RATE[i]; return b + (d - b) * Math.max(0, (y - a) / (c - a)); } return 0; };
  // 다닌 햇수로 받는 몫(평생 평균 소득에 곱함). 햇수의 끝을 넘으면 먼저 다닌 해부터 셈
  function share(kind, join, R) {
    const cap = capOf(kind, join), all = years(join, R); if (kind === 'mil') return Math.min(MIL.hi, MIL.rate * Math.min(cap, all));
    let left = Math.min(cap, all), s = 0; for (let y = join; y <= R && left > 0; y++) { const n = Math.min(left, y === join ? HALF : 1); s += n * rateAt(y); left -= n; } return s;
  }
  // 금액을 모를 때: 세금 떼기 전 월급 × 평생 평균은 지금의 몇 배 × 햇수로 받는 몫
  const guess = ({ kind, pay, join, R }) => years(join, R) < MIN[kind] ? 0 : Math.round(Rough.gross(pay) * AVG * share(kind, join, R) / 1e4) * 1e4;
  // 02년 뒤에 다닌 몫에만 세금(소득세법 시행령 제40조)
  function taxShare(join, R) { const a = years(join, R); return a > 0 ? Math.round(Math.max(0, Math.min(1, (R + 1 - Math.max(TAX, join + HALF)) / a)) * 100) / 100 : 1; }
  // 답 → 셈에 넣을 꼴. st: 'now' 받는 중, 'job' 다니는 중, 'left' 그만두고 기다림
  function make({ kind, st, by, join, R, monthly, pay, Y }) {
    const q = st === 'now' ? Math.min(Y - 1, R ?? (kind === 'mil' ? Y - 1 : by + OLD.rate)) : R, s = st === 'now' ? { year: Y, why: 'now' } : start(kind, by, join, R), ok = s.year !== null, won = ok ? monthly ?? guess({ kind, pay, join, R }) : 0;
    return { kind, st, by, join, R: q, Y, monthly: won, base: Y, from: ok ? Math.max(Y, s.year) : null, why: s.why, age: s.age || null, need: s.need || null, early: 0, share: taxShare(join, q), ...(monthly === null || monthly === undefined ? { guess: true } : {}) };
  }
  // 그만두는 해를 바꿔 볼 때(「내 상황」): 받는 해를 다시 정하고, 금액은 다닌 몫의 비율로 줄이거나 늘림
  function move(o, R) { if (o.st !== 'job' || R === o.R) return o; const a = share(o.kind, o.join, o.R), b = share(o.kind, o.join, R), n = make({ ...o, R, monthly: a > 0 && o.monthly ? Math.round(o.monthly * b / a) : 0 }); return { ...n, ...(o.guess ? { guess: true } : {}) }; }
  const beginOf = (o) => o.from === null ? null : o.from - (o.early || 0);
  // 그해 한 달 금액. up: 받기 전에 물가보다 더 오르는 몫(공무원 보수를 따라 다시 셈, 제3조①5호), full: 일찍 받아 깎이기 전
  const at = (o, y, infl, up, full) => Math.round(o.monthly * (full ? 1 : cutOf(o.early || 0)) * Math.pow(1 + infl, y - o.base) * Math.pow(1 + (up || 0), Math.max(0, beginOf(o) - o.base)));
  // 먼저 떠난 사람의 연금에서 남은 배우자가 받는 한 달 몫. other: 남은 사람도 이런 연금을 받는지
  function left(o, y, infl, up, other) {
    if (o.from === null || !o.monthly) return { won: 0, rate: 0 }; const b = beginOf(o), wait = y < b && o.kind === 'gov' ? cutOf(Math.min(EARLY.hi, o.from - y)) / cutOf(o.early || 0) : 1;   // 받기 전에 떠나면 그때 일찍 받을 금액으로 봄(제55조① 단서)
    const r = (o.kind === 'mil' ? o.join < 2013 ? N.n('MIL_SURV_OLD') : N.n('MIL_SURV') : N.n('GV_SURV')) * (other ? N.n('GV_SURV_HALF') : 1); return { won: Math.round(at(o, y, infl, up) * wait * r), rate: r };
  }
  return { NAME, PEN, LAW, JOIN, EARLY, MIN, start, years, earlyMax, cutOf, share, guess, taxShare, make, move, beginOf, at, left };
});
