/* 세금·연금 미리 준비 앱 — 숫자 표(numbers.js) 읽기 (판 1.8)
 * - 줄마다 「언제부터 언제까지」가 있어서, 새해 줄을 미리 더해 두면 그날부터 저절로 새 값을 쓴다.
 * - 그해 줄이 아직 없으면 마지막으로 정해진 줄을 그대로 쓴다(앱의 가정).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./numbers.js'));
  else root.TaxPensionNumbers = root.NUM = factory(root.TaxPensionNumbersData);
})(typeof self !== 'undefined' ? self : this, function (D) {
  'use strict';
  const BIG = 1e18;   // 「끝없음」. 격리된 세금 도구로 넘길 때 글자로 바뀌어도 살아남는 수
  const p2 = (n) => String(n).padStart(2, '0'), today = () => { const d = new Date(); return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`; };
  const by = new Map(); for (const r of D.rows) { if (!by.has(r.code)) by.set(r.code, []); by.get(r.code).push(r); }
  const live = (r, d) => (!r.from || r.from <= d) && (!r.to || d <= r.to), day = (d) => d === undefined ? today() : typeof d === 'number' ? `${d}-06-01` : d;   // 해만 주면 그해 6월 1일(집 세금 기준일)
  // 그날에 맞는 줄들(순서대로). 없으면 그 앞에서 가장 가까운 줄, 그것도 없으면 가장 이른 줄
  function list(code, at) {
    const all = by.get(code), d = day(at); if (!all) throw new Error('숫자 표에 없는 코드: ' + code);
    let hit = all.filter(r => live(r, d));
    if (!hit.length) { const past = all.filter(r => (r.from || '') <= d), pool = past.length ? past : all, key = pool.map(r => r.from || '').sort()[past.length ? pool.length - 1 : 0]; hit = pool.filter(r => (r.from || '') === key); }
    return hit.slice().sort((a, b) => (a.seq || 0) - (b.seq || 0));
  }
  const has = (code, at) => by.has(code) && by.get(code).some(r => live(r, day(at)));   // 그날 줄이 정말 있는지(마지막 줄로 대신하지 않음)
  function row(code, seq, at) { const l = list(code, at), r = seq === undefined || seq === null ? l[0] : l.find(x => x.seq === seq); if (!r) throw new Error(`숫자 표에 없는 줄: ${code} ${seq}`); return r; }
  const n = (code, seq, at) => row(code, seq, at).rate;
  const ymd = (code) => { const s = String(n(code)); return `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6)}`; };   // 20130228 → 2013-02-28
  const all = (code, at) => list(code, at).map(r => r.rate);
  const up = (r) => r.hi === null ? BIG : r.hi;
  const bands = (code, at) => list(code, at).map(r => [up(r), r.rate, r.lo || 0, r.base || 0]);            // [위 경계, 값, 아래 경계, 기본 금액]
  const minus = (code, at) => list(code, at).map(r => [up(r), r.rate, Math.round((r.lo || 0) * r.rate - (r.base || 0))]);   // 누진공제 꼴: x × 세율 − 뺄 금액

  /* 집·증여·상속 세금 묶음. 앱(house-plan.js)과 세금 도구(house-tax.html)가 같은 것을 쓴다 */
  function house() {
    const jt = (y) => ({ two: bands('JT_RATE2', y), many: bands('JT_RATE3', y), fmv: n('JT_FMV', null, y), one: all('JT_DED_ONE', y), lineOne: n('JT_LINE_ONE', null, y), ded: all('JT_DED_MANY', y), hold: list('JT_HOLD', y).map(r => [r.lo, r.rate]) });
    const pair = (code, y) => list(code, y).map(r => ({ y: r.rate, max: r.hi, b: r.base || 0 })), wonCap = (y) => has('CG_LTR_CAP', y) ? n('CG_LTR_CAP', null, y) : BIG, years = [2026, 2027, 2028, 2029];
    const each = (f) => Object.fromEntries(years.map(y => [y, f(y)])), r = (c, s) => row(c, s);
    const last = (c) => Math.max(...by.get(c).map(x => x.to ? +x.to.slice(0, 4) : 9999)), lowTo = last('PT_RATE_LOW'), oneTo = last('PT_FMV_ONE');   // 1주택 낮은 세율, 공시가격에 곱하는 낮은 비율이 정해진 마지막 해. 그 뒤 해의 비율은 마지막 비율과 같다고 봄(앱의 가정)
    return {
      INC: minus('INC_TAX_RATE'), GIFT: minus('GF_RATE'), local: n('LOCAL_TAX'),
      pt: { rate: bands('PT_RATE'), low: bands('PT_RATE_LOW', lowTo), lowLine: n('PT_LOW_LINE', null, lowTo), lowTo, oneTo, cap: n('PT_CAP'), fmv: n('PT_FMV'), one: bands('PT_FMV_ONE', oneTo), city: n('PT_CITY'), edu: n('PT_EDU') },
      jt: { ...each(y => y < 2027 ? { ...jt(y), dupOne: n('JT_DUP_ONE', null, y) } : { ...jt(y), lineMany: n('JT_LINE_MANY', null, y), live: list('JT_LIVE', y).map(x => [x.lo, x.rate]), cut: n('JT_CUT_WON', null, y) }), age: list('JT_AGE').map(x => [x.lo, x.rate]), max: n('JT_CUT_MAX'), farm: n('JT_FARM') },
      cg: { free: n('CG_FREE_LINE'), hold: n('CG_FREE_HOLD'), live: n('CG_FREE_LIVE'), ltrMin: n('CG_LTR_MIN'), short: all('CG_SHORT'), basic: n('CG_BASIC'), big: { won: n('CG_BASIC_LONG'), y: n('CG_BASIC_LONG_Y'), price: n('CG_BASIC_LONG_P') },
        one: each(y => pair('CG_LTR_ONE', y)), etc: each(y => pair('CG_LTR_ETC', y)), cap: each(wonCap), heavy: each(y => all('CG_HEAVY', y)), heavyNew: all('CG_HEAVY_NEW'), temp: all('CG_TEMP') },
      aq: { low: { p: r('AQ_LOW').hi, r: n('AQ_LOW') }, high: { p: r('AQ_HIGH').lo, r: n('AQ_HIGH') }, heavy: all('AQ_HEAVY'), gift: all('AQ_GIFT'), deem: { won: r('AQ_DEEM').base, r: n('AQ_DEEM') }, lowbuy: { won: r('AQ_LOWBUY').base, r: n('AQ_LOWBUY') }, birth: { won: n('AQ_BIRTH'), price: r('AQ_BIRTH').hi } },
      gf: { ded: all('GF_DED'), marry: n('GF_MARRY'), file: n('GF_FILE'), skip: all('GF_SKIP'), skipLine: r('GF_SKIP', 2).lo },
      ih: { funeral: n('IH_FUNERAL'), all: n('IH_ALL'), base: n('IH_BASE'), kid: n('IH_KID'), sp: [n('IH_SP'), r('IH_SP').hi], share: n('IH_SHARE'), fin: { r: n('IH_FIN'), lo: r('IH_FIN').lo, hi: r('IH_FIN').hi }, house: n('IH_HOUSE'), guess: all('IH_GUESS'), guessFree: { r: n('IH_GUESS_FREE'), max: r('IH_GUESS_FREE').hi } },
      ln: { rate: n('LN_RATE'), free: n('LN_FREE'), tax: n('LN_TAX') },
      rn: { rate: n('RN_RATE'), free: n('RN_DEP_FREE'), part: n('RN_DEP_PART'), two: n('RN_DEP_TWO'), sep: n('RN_SEP'), tax: n('RN_TAX'), cost: all('RN_COST'), ded: all('RN_DED') },
    };
  }

  /* 숫자 기준일과 「확인 전」: 지금 쓰거나 앞으로 쓸 줄 가운데, 근거를 아직 못 본 줄(wait)과 다시 볼 날이 지난 줄(late) */
  function check(at) {
    const d = day(at), bill = n('BB_ON') === 1, use = D.rows.filter(r => (!r.to || r.to >= d) && r.kind !== '앱 가정' && (bill || !r.code.startsWith('BB_'))), wait = use.filter(r => r.status === '확인 전'), late = use.filter(r => r.status !== '확인 전' && r.next && r.next < d);
    const bad = [...late, ...wait], kinds = [...new Set(bad.map(r => r.code))].map(c => { const l = bad.filter(r => r.code === c); return { ...l[0], n: l.length, late: late.includes(l[0]) }; });   // 여러 줄짜리 표(예: 재산 점수표 60줄)는 한 가지로 묶음
    return { asOf: D.head.asOf, count: D.rows.length, use: use.length, wait, late, bad, kinds };
  }
  const isOld = (r, at) => r.status === '확인 전' || !!(r.next && r.next < day(at));
  /* 화면 글에 끼워 넣는 숫자. 글 속에 숫자를 따로 적지 않고 여기서 가져간다 */
  const T = (() => {
    const c = (w) => w.toLocaleString('ko-KR'), man = (w) => c(w / 1e4) + '만', eok = (w) => c(w / 1e8) + '억', p = (r) => Math.round(r * 1e4) / 100, w = (code, seq) => { const r = row(code, seq); return r.base ?? r.rate; };
    const cap = list('PEN_CREDIT_CAP'), ps = cap.find(r => r.name.includes('연금저축')).rate, sum = cap.find(r => r.name.includes('합산')).rate, dep = list('HI_DEP_PROP'), isa = row('ISA_TRANSFER'), def = list('PEN_DEFER_RT').map(r => r.rate), one = list('PT_FMV_ONE', 2026), peak = all('AS_PEAK').map(x => p(1 - x)), age = n('PEN_OPEN_AGE'), loc = n('LOCAL_TAX');
    return { payLow: man(n('PEN_LOW_PAY')), incLow: man(n('PEN_LOW_INC')), sep: man(n('PEN_SEP_LIMIT')), sep15: p(n('PEN_SEP15')), payCap: man(n('PEN_PAY_CAP')), ps: man(ps), sum: man(sum), irpMore: man(sum - ps), depInc: man(row('HI_DEP_INC').hi), depA: eok(dep[0].hi), depB: eok(dep[1].hi), depSmall: man(dep[1].base),
      propDed: eok(n('HI_PROP_DED')), rent: p(n('HI_RENT_EVAL')), isaRate: p(isa.rate), isaMax: man(isa.hi), isaDays: w('ISA_TRANSFER_DAYS'), hardLeave: man(w('PEN_HARD_LEAVE')), hardBase: man(w('PEN_HARD_BASE')), hardDoc: w('PEN_HARD_DOC'), npCut: man(w('NP_WORK_CUT')),
      age, open: n('PEN_OPEN_YEARS'), irpDays: n('RT_IRP_DAYS'), wht: all('PEN_WHT_AGE').map(p).join('·'), defCut: def.map(x => p(1 - x)).join('·'), defLeft: def.map(p).join('·'), defFar: Math.max(...list('PEN_DEFER_RT').map(r => r.hi || 0)), other: p(n('PEN_OTHER15')), otherAll: p(n('PEN_OTHER15') * (1 + loc)), loc: p(loc), limit: p(n('PEN_LIMIT')), limitN: n('PEN_LIMIT_LAST'), fin: p(n('FIN_WH_RATE')), finHi: w('HI_FIN_LINE') / 1e7 + '천만', defTier: def.map(x => p(1 - x) + '%'), intFree: man(n('BP_INT_FREE')),
      npEarly: p(n('NP_EARLY_MONTH') * 12), npDefer: p(n('NP_DEFER') * 12), npEnd: w('NP_JOIN_END'), npMin: n('NP_MIN_YEARS'), quit: n('RG_QUIT'), late: row('AS_LESS', 2).lo, peak: peak.map(x => x + '%').join(', '), peakN: peak.length,
      fmv: p(n('PT_FMV')), oneFmv: `${p(one[0].rate)}~${p(one[one.length - 1].rate)}`, oneTo: +one[0].to.slice(0, 4), lowTo: +row('PT_RATE_LOW', 1, 2026).to.slice(0, 4), free: eok(n('CG_FREE_LINE')), marry: eok(n('GF_MARRY')), sell: p(n('AS_SELL_COST')), bpBoth: p(n('BP_BOTH')), bpAsset: p(n('BP_ASSET_RATE')), bpAge: n('BP_AGE'), bpYear: +row('BP_FULL').from.slice(0, 4), aYear: +row('NP_A_VALUE').from.slice(0, 4),
      cpi: Object.fromEntries(['TARGET', 'AVG10', 'MIN', 'MAX', 'LOW5', 'HIGH5', 'AVG25'].map(k => [k, p(n('CPI_' + k))])), cpiAt: row('CPI_AVG10').checked.slice(2).replace(/-/g, '.'), cpiY: Object.fromEntries(['AVG10', 'LOW5', 'HIGH5', 'AVG25'].map(k => [k, (row('CPI_' + k).name.match(/\((.+?)\)/) || [])[1]])) };
  })();
  // 계산 엔진에 넘길 꼴(축 사전 163줄)
  const basis = () => ({ ...D.head.axis, rows: D.rows.filter(r => r.id.startsWith('CV-')) });
  return { head: D.head, rows: D.rows, BIG, today, list, has, row, n, ymd, all, bands, minus, house, check, isOld, basis, T };
});
