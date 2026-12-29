/* 세금·연금 미리 준비 앱 — 챙길 일: 「하면 얼마, 언제까지」를 붙이고 급한 것부터 (26.12.29)
 * 여기서는 순서와 날짜만 정한다. 금액은 부르는 쪽이 지금 숫자 표로 셈해서 넘긴다(해가 바뀌면 숫자 표의 새해 줄을 저절로 씀).
 * 날짜: 연금통장 넣기 12/31(소득세법 제59조의3), 종합소득세 신고 다음 해 5/31(소득세법 제70조). 기한이 지나면 다음 기한으로 넘어가고, 지난 할 일은 안 남는다.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Todos = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const SOON = 60, day0 = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()), left = (a, b) => Math.round((day0(b) - day0(a)) / 864e5);
  // o: {today, work: 아직 일함, quit: 그만두는(그만둔) 해,
  //     put: {won, add}|null, isa: {won: 이 표에서 더 돌려받는 몫, alone: ISA만 옮길 때, with: 같은 해에 함께 넣는 돈, bal, days}|null, carry: 못 돌려받은 돈이 있을 수 있음,
  //     rows: [{year, file: [까닭], save: 신고하면 돌려받는 세금}], irp: {days}|null, keep: {won}|null, ui: {won}|null, basic: {month, both}|null}
  function list(o) {
    const t = o.today, Y = t.getFullYear(), end = new Date(Y, 11, 31), L = [];
    const add = (id, due, when, x) => { if (due && left(t, due) < 0) return; L.push({ id, due, when: due ? sayDue(t, due) : when, days: due ? left(t, due) : null, won: 0, unit: '', ...x }); };
    if (o.work && o.put && o.put.won > 0) add('put', end, '', { won: o.put.won, add: o.put.add });
    if (o.work && o.carry) add('carry', end, '', {});
    // 5월 신고: 올해 5월이 안 지났으면 지난해 번 돈, 지났으면 올해 번 돈. 지난해 줄이 없으면(해가 바뀐 뒤) 올해와 같았다고 봄
    const may = left(t, new Date(Y, 4, 31)) >= 0 ? Y : Y + 1, src = o.rows.find(r => r.year === may - 1) || (o.rows[0] && o.rows[0].year === may && !o.work ? { ...o.rows[0], guess: true } : null);
    if (src && src.file.length) add('file', new Date(may, 4, 31), '', { why: src.file, guess: !!src.guess, of: may - 1 });
    else if (src && src.save >= 1e4) add('merge', new Date(may, 4, 31), '', { won: src.save, guess: !!src.guess, of: may - 1 });
    // 날짜가 사람마다 다른 것: 그 일이 올해 있을 때만
    const now = o.work && o.quit === Y;   // 이미 퇴직한 사람은 언제 그만뒀는지 몰라서 여기에 안 넣음(퇴직금 카드가 알려 줌)
    if (o.isa && (o.isa.won > 0 || o.isa.alone > 0)) add('isa', null, `만기 뒤 ${o.isa.days}일 안`, { won: o.isa.won, bal: o.isa.bal, alone: o.isa.alone ?? o.isa.won, with: o.isa.with || 0 });
    if (now && o.irp) add('irp', null, `퇴직금 받고 ${o.irp.days}일 안`, {});
    if (now && o.ui && o.ui.won > 0) add('ui', null, '그만두고 1년 안', { won: o.ui.won });
    if (now && o.keep && o.keep.won > 0) add('keep', null, '첫 고지서 내는 날에서 2개월 안', { won: o.keep.won });
    if (o.basic && o.basic.month > 0) add('basic', null, '지금 바로', { won: o.basic.month, unit: '월', both: o.basic.both });
    // 급한 순서: 「지금 바로」 → 60일 안에 끝나는 날짜 → 올해 그만둘 때 할 것 → 나머지 날짜 → 날을 모르는 것. 같은 날이면 금액이 큰 것부터
    const rank = (x) => x.id === 'basic' ? 0 : x.due ? x.days <= SOON ? 1 : 3 : x.id === 'isa' ? 4 : 2;   // ISA는 만기 날을 몰라서 맨 뒤
    return L.sort((a, b) => rank(a) - rank(b) || (a.days ?? 0) - (b.days ?? 0) || (a.due ? b.won - a.won : 0));
  }
  function sayDue(t, d) { const n = left(t, d); return `${d.getFullYear() > t.getFullYear() ? '내년 ' : ''}${d.getMonth() + 1}월 ${d.getDate()}일까지${n === 0 ? ', 오늘이에요' : n <= SOON ? `, ${n}일 남음` : ''}`; }
  return { list, sayDue, SOON };
});
