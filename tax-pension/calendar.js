/* 세금·연금 미리 준비 앱 — 연금계좌 달력 (26.12.24)
 * 계좌마다 꺼낼 수 있는 날, 한도 셈 햇수(연금수령연차) 11년차, 실제로 받은 햇수 10년·20년, 나이별 세율이 바뀌는 해를 뽑는다.
 * 계산은 새로 하지 않고 해마다 표(projection)의 결과를 읽는다. 세율은 engine(숫자 표)에서만.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./numbers-read.js'));
  else root.TaxPensionCalendar = factory(root.TaxPensionNumbers);
})(typeof self !== 'undefined' ? self : this, function (NUM) {
  'use strict';
  const PA = NUM.n('PEN_OPEN_AGE'), PY = NUM.n('PEN_OPEN_YEARS'), LAST = NUM.n('PEN_LIMIT_LAST'), OLD_END = NUM.ymd('PEN_OLD_DATE');
  const yearOf = (d) => Number(String(d).slice(0, 4));
  const plusYears = (d, n) => {            // 2월 29일은 없는 해면 3월 1일
    const [y, m, day] = d.split('-').map(Number), x = new Date(Date.UTC(y + n, m - 1, day));
    return x.toISOString().slice(0, 10);
  };
  const [d10, d20] = NUM.list('PEN_DEFER_RT', '2026-12-31').map(r => r.hi).filter(Boolean);   // 퇴직금 세금이 더 깎이는 햇수(10년, 20년)
  const later = (a, b) => (a > b ? a : b);

  function build(E, p, res, nowYear) {
    const by = yearOf(p.birth), b55 = plusYears(p.birth, PA), list = [];
    const ev = ['mid', 'final'].map(k => p.retire && p.retire[k]).filter(r => r && r.amount && r.toIRP).map(r => (r.payYear && r.payYear > yearOf(r.date) ? `${r.payYear}-01-01` : r.date)).sort();
    const lateSev = ['mid', 'final'].map(k => p.retire && p.retire[k]).some(r => r && r.toIRP && ev.length && `${r.payYear}-01-01` === ev[0]);   // 들어오는 해만 아는 경우
    const accs = (p.accounts || []).map(a => ({ id: a.id, name: a.name || a.id, openDate: a.openDate || null, old2013: !!a.old2013 || !!(a.openDate && a.openDate <= OLD_END), startYear: a.startYear, years: a.years, base: a.balance > 0 || !!a.contrib }));
    if (ev.length && !accs.some(a => a.id === 'irp')) accs.push({ id: 'irp', name: '퇴직금 IRP', openDate: null, old2013: false, base: false, fromSev: true });
    for (const a of accs) {
      const paid = res.rows.map(r => ({ year: r.year, age: r.age, x: (r.accounts || []).find(v => v.id === a.id && v.pay > 0) })).filter(v => v.x);
      const hasDef = a.id === 'irp' && ev.length > 0;
      if (!paid.length && !a.base) continue;
      // 꺼낼 수 있는 날(시행령 제40조의2③1·2호): 55세 생일, 가입 5년(퇴직금이 든 계좌는 5년 조건 없음)
      let openDay = null, openWhy;
      if (a.fromSev) { openDay = later(b55, ev[0]); openWhy = openDay === b55 ? `만 ${PA}세 생일` : '퇴직금이 들어오는 날'; }
      else if (a.openDate) { const d5 = plusYears(a.openDate, PY); openDay = later(b55, d5); openWhy = openDay === b55 ? `만 ${PA}세 생일` : `가입하고 ${PY}년 되는 날`;
        if (hasDef && openDay > later(b55, ev[0])) { openDay = later(b55, ev[0]); openWhy = openDay === b55 ? `만 ${PA}세 생일` : '퇴직금이 들어오는 날'; } }
      else if (a.old2013) { openDay = b55; openWhy = `만 ${PA}세 생일`; }
      else openWhy = '가입한 날을 몰라 계획한 해로 봤어요';
      const dayKnown = !(openWhy === '퇴직금이 들어오는 날' && lateSev); if (!dayKnown) openWhy = '퇴직금이 들어오는 해';
      const f = paid[0], y1 = f ? f.year - f.x.limitYear + 1 : openDay ? yearOf(openDay) - (a.old2013 ? 5 : 0) : a.startYear;
      const openYear = openDay ? yearOf(openDay) : (f ? f.year : a.startYear);
      const payStart = f ? f.year : null, payEnd = paid.length ? paid[paid.length - 1].year : null;
      list.push({ id: a.id, name: a.name, openDay: dayKnown ? openDay : null, openWhy, openYear, y1, freeYear: Math.max(openYear, y1 + LAST), old2013: a.old2013, hasDef, hasCred: paid.some(v => v.x.fromCred > 0) || a.base,
        payStart, payEnd, tenYear: hasDef && payStart ? payStart + d10 : null, twentyYear: hasDef && payStart ? payStart + d20 : null,
        reachTen: hasDef && payStart ? payEnd >= payStart + d10 : null, paid: Object.fromEntries(paid.map(v => [v.year, v.x])) });
    }
    const wht = E.pick('PEN_WHT_AGE', `${nowYear}-12-31`).rows, loc = E.pick('LOCAL_TAX', `${nowYear}-12-31`).rows[0].rate;
    const ages = wht.filter(r => r.lo > 0).map(r => ({ year: by + r.lo, age: r.lo, rate: r.rate * (1 + loc) }));
    return { by, from: nowYear, to: by + 95, list, ages, marks: marksOf(E, list, ages, nowYear) };
  }

  // 눌러서 그 해로 가는 표지
  function marksOf(E, list, ages, nowYear) {
    const m = [], pct = (r) => Math.round((1 - r) * 100) + '%', one = list.length === 1, n = (a) => (one ? '' : a.name + ' ');
    for (const a of list) {
      if (a.openYear >= nowYear) m.push({ year: a.openYear, id: a.id, kind: 'open', names: [a.name], tail: '꺼낼 수 있어요', text: n(a) + '꺼낼 수 있어요' });
      if (a.freeYear >= nowYear) m.push({ year: a.freeYear, id: a.id, kind: 'free', names: [a.name], tail: '한도가 없어져요', text: n(a) + '한도가 없어져요' });
      if (a.tenYear && a.reachTen) m.push({ year: a.tenYear, id: a.id, kind: 'ten', text: `퇴직금 세금 ${pct(E.deferredRatio(d10 + 1, `${a.tenYear}-12-31`))} 깎여요` });
      if (a.twentyYear && a.payEnd >= a.twentyYear) m.push({ year: a.twentyYear, id: a.id, kind: 'twenty', text: `퇴직금 세금 ${pct(E.deferredRatio(d20 + 1, `${a.twentyYear}-12-31`))} 깎여요` });
    }
    const last = Math.max(0, ...list.map(a => a.payEnd || 0));
    if (list.some(a => a.hasCred)) for (const g of ages) if (g.year >= nowYear && g.year <= last) m.push({ year: g.year, kind: 'age', text: `연금 세금이 ${Math.round(g.rate * 1000) / 10}%로 줄어요` });
    // 같은 해에 여러 계좌가 똑같이 바뀌면 하나로
    const out = [];
    for (const x of m.sort((p, q) => p.year - q.year)) { const o = x.id && out.find(v => v.year === x.year && v.kind === x.kind); if (o) { o.names.push(...x.names); o.text = o.names.join('·') + ' ' + x.tail; } else out.push(x); }
    return out;
  }

  // 고른 해에 그 계좌는 어떤 상태인가
  function stateAt(E, cal, a, year) {
    const age = year - cal.by, date = `${year}-12-31`, limitYear = year - a.y1 + 1, x = a.paid[year] || null;
    const loc = E.pick('LOCAL_TAX', date).rows[0].rate, nth = a.payStart && year >= a.payStart ? year - a.payStart + 1 : null;
    return { age, phase: year < a.openYear ? 'lock' : limitYear > LAST ? 'free' : 'limit', limitYear, nth, x, done: a.payEnd !== null && year > a.payEnd,
      limit: x && limitYear <= LAST ? x.limit : null,
      whtRate: a.hasCred && year >= a.openYear ? E.pensionWithholdingRate(age, date) * (1 + loc) : null,
      deferCut: a.hasDef && nth ? 1 - E.deferredRatio(nth, date) : a.hasDef && year >= a.openYear ? 1 - E.deferredRatio(1, date) : null };
  }
  return { build, stateAt, plusYears };
});
