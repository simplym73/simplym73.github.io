/* 세금·연금 미리 준비 앱 — 결과를 글로 (26.12.29)
 * 처음에는 금액을 빼고, 고른 사람만 넣는다. 가족 이름, 넣은 이름, 시트에서 온 글, 앱 주소는 어느 쪽에도 안 넣는다(부르는 쪽도 넘기지 않음).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.ShareText = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const DAY = '일월화수목금토', day = (d) => `${String(d.getFullYear()).slice(2)}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')} ${DAY[d.getDay()]}`;
  // o: {today, sample, tried, about, age(null이면 끝까지), hz, future: '67~69세'|'', first: {t, tWon, gain}|null, enough: 금액이 든 한 줄|'', todos: [{t, when, won}], money}
  function build(o) {
    const L = [`노후 돈 미리 보기 (${day(o.today)})`];
    if (o.sample) L.push('가짜 숫자로 본 예시예요.');
    if (o.tried) L.push(o.changes && o.changes.length ? `바꿔서 본 것: ${o.changes.join(', ')}` : '몇 가지를 바꿔서 본 결과예요.');

    L.push('', o.age === null ? `모아 둔 돈이 ${o.hz}세까지 남아요.` : `모아 둔 돈을 ${o.about ? '약 ' : ''}${o.age}세까지 쓸 수 있어요.`);
    for (const x of [].concat(o.before || [])) L.push(x + '.');
    if (o.future) L.push(`앞날에 따라 ${o.future}예요.`);
    if (o.money && o.enough) L.push(o.enough);
    if (o.first) L.push('', `먼저 해 볼 것: ${o.money ? o.first.tWon || o.first.t : o.first.t}${o.first.gain ? ` (${o.first.gain})` : ''}`);
    if (o.todos.length) L.push('', '챙길 일', ...o.todos.map(x => `- ${x.t}: ${x.when}${o.money && x.won ? `, ${x.won}` : ''}`));
    if (o.money && o.mine && o.mine.length) L.push('', '넣은 숫자', ...o.mine.map(x => `- ${x[0]}: ${x[1]}`));
    if (o.guess && o.guess.length) L.push('', `몰라서 어림한 것: ${o.guess.join(', ')}`);
    L.push('', `${o.asm}로 가정해서 셈한 값이라 실제와 달라요.`);
    return L.join('\n');
  }
  return { build, day };
});
