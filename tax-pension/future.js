/* 세금·연금 미리 준비 앱 — 앞날 가정: 월급·국민연금·생활비·수익률이 물가와 얼마나 다르게 움직이나 (26.12.26, 판 1.4)
 * - 비율은 모두 숫자 표(numbers.js)의 AS_ 줄에서 읽는다. OLD로 바꾸면 판 1.2.1과 같은 셈이 된다.
 * - 직접 넣은 사람(own.js)에게만 월급·국민연금 비율을 쓴다. 시트를 연결한 쪽은 적어 둔 금액 그대로.
 * - 근거: 드라이브 문서 「앞날 가정 다시 정하기」(26.12.26). 모두 가정.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./numbers-read.js'));
  else root.TaxPensionFuture = factory(root.TaxPensionNumbers);
})(typeof self !== 'undefined' ? self : this, function (N) {
  'use strict';
  const NOW = {
    work: N.list('AS_WAGE').map(r => [r.hi ?? 999, r.rate]),   // 직장인 월급: 그 나이 전까지 해마다 물가보다 얼마나 더(+)·덜(−) 오르나
    after60: N.n('AS_WAGE60'),                                 // 직장인이 만 60세를 넘겨 일하면 그때 한 번 줄어드는 비율
    self: N.n('AS_WAGE_SELF'),   // 자영업자가 버는 돈: 물가만큼
    np: N.n('AS_NP_GROW'),       // 국민연금: 받기 전까지 해마다 물가보다 더 오르는 비율(가입자 평균 월급을 따라감)
  };
  const OLD = { work: [[999, 0]], after60: 1, self: 0, np: 0 };
  const RATE = { ...NOW };
  const PICK = { up: N.n('AS_PICK_WAGE', 1), flat: N.n('AS_PICK_WAGE', 2), down: N.n('AS_PICK_WAGE', 3), peak: N.all('AS_PEAK'), ret: { safe: N.n('AS_PICK_RET', 1), grow: N.n('AS_PICK_RET', 2) }, much75: N.n('AS_MUCH75'), less: N.n('AS_LESS', 1), less75: N.n('AS_LESS', 2) };
  // 넉넉할 때·빠듯할 때: 「보통」에서 얼마나 움직이나. 물가가 뛰면 이자는 조금 따라 오르고 월급은 못 따라감
  const scene = (s) => ({ infl: Math.round(N.n('AS_SC_INFL', s) * 1000), ret: N.n('AS_SC_RET', s), wage: N.n('AS_SC_WAGE', s), np: N.n('AS_SC_NP', s) });   // infl은 0.1%p 단위
  const SCENE = { good: scene(1), bad: scene(2) };
  const WAGES = { work: ['up', 'flat', 'avg', 'peak'], self: ['up', 'avg', 'down'] };

  // 물가를 뺀 월급이 넣은 해의 몇 배인지. extra: 앞날에 따라 해마다 더하는 비율
  function real(kind, f, y, extra) {
    let k = 1;
    for (let t = f.from + 1; t <= y; t++) {
      const age = t - f.by, d = kind === 'avg' ? f.job === 'work' ? RATE.work.find(([to]) => age < to)[1] : RATE.self : kind === 'peak' ? 0 : PICK[kind];
      k *= 1 + d + (extra || 0); if (kind === 'avg' && f.job === 'work' && age === 61) k *= RATE.after60;
    }
    return k;
  }
  const realMap = (kind, f, extra) => { const m = {}; for (let y = f.from; y <= f.by + 80; y++) m[y] = real(kind, f, y, extra); return m; };
  const okWage = (f, k) => WAGES[f.job === 'work' ? 'work' : 'self'].includes(k) ? k : 'avg';

  // 직접 넣은 답으로 만든 입력에 붙임: 월급과 어림한 퇴직금은 own.js가 이 배수를 이미 곱해 둔다
  // f.wage가 'peak'이면 임금피크가 있다고 넣은 사람: 줄이기 전 월급을 wageRaw에 남겨 두고 줄임
  function attach(p, f, R) { p.future = f; if (f.job !== 'done') p.wageReal = realMap(okWage(f, f.wage), f, 0); if (f.wage === 'peak') { p.wageRaw = { ...p.wageNet }; cutPeak(p, R); } p.np.realGrow = RATE.np; return p; }

  // 고른 답 덧입히기(scenario.js의 apply가 부름). R: 그만두는 해
  function setWage(p, kind, extra) {
    const f = p.future; if (!f || !p.wageReal) return;
    const old = p.wageReal, now = realMap(okWage(f, kind), f, extra);
    for (const y of Object.keys(p.wageNet)) p.wageNet[y] = Math.round(p.wageNet[y] * now[y] / old[y]);
    const fin = p.retire.final; if (fin && fin.indexed) { const y = fin.date.slice(0, 4); fin.amount = Math.round(fin.amount * now[y] / old[y]); }
    p.wageReal = now; f.wage = okWage(f, kind);
  }
  function cutPeak(p, R) { const n = PICK.peak.length; if (p.future && p.future.wage === 'peak') PICK.peak.forEach((k, i) => { const y = R - n + 1 + i; if (y > p.future.from && p.wageNet[y]) p.wageNet[y] = Math.round(p.wageNet[y] * k); }); }
  const basicLib = () => typeof module === 'object' && module.exports ? require('./basic.js') : self.TaxPensionBasic;
  function setRest(p, a) {
    const s = SCENE[a.scene], A = p.assume = { ...p.assume };
    if (s) p.basicGrow = Math.max(0, Math.round((basicLib().GROW.line + s.np) * 1e4) / 1e4);   // 기초연금을 받을 수 있는 기준도 평균 월급처럼 더·덜 오름
    A.returnRate = Math.max(0, Math.round((A.returnRate + (PICK.ret[a.ret] || 0) + (s ? s.ret : 0)) * 1e4) / 1e4);
    if (a.spend === 'none') A.dropAfterRetireFactor = A.dropAfter75Factor = 1;
    if (a.spend === 'some' || a.spend === 'much') {   // 조금씩·많이 줄어요: 통계를 보고 앱이 정한 비율. 이미 그만둔 사람은 지금 쓰는 돈에서 바로 깎지 않음
      const f1 = A.dropAfterRetireFactor ?? 1 - A.dropAfterRetire, f2 = A.dropAfter75Factor ?? 1 - A.dropAfter75, quit = !!p.future && p.future.job === 'done', g1 = quit ? f1 : Math.min(f1, 1 - PICK.less);
      A.dropAfterRetireFactor = g1; A.dropAfter75Factor = Math.min(f2, g1, 1 - (a.spend === 'much' ? PICK.much75 : PICK.less75)); }
    if (s && p.np && p.np.realGrow !== undefined && RATE.np) p.np.realGrow = Math.max(0, p.np.realGrow + s.np);
  }
  const sceneWage = (a) => (SCENE[a.scene] ? SCENE[a.scene].wage : 0);
  const scenePicks = (picks, D, name) => ({ ...picks, infl: Math.max(0, (picks.infl ?? D.infl) + SCENE[name].infl), scene: name });

  // 화면에 그대로 보이는 가정
  const p1 = (r) => Math.round(Math.abs(r) * 1000) / 10 + '%';
  function wageSay(p) {
    const f = p.future; if (!f) return '월급은 해마다 물가만큼 올라요';
    const n = f.job === 'self' ? '버는 돈은' : '월급은', k = f.wage || 'avg';
    if (k === 'up') return `${n} 해마다 물가보다 ${p1(PICK.up)}p 더 올라요`;
    if (k === 'down') return `${n} 해마다 물가보다 ${p1(PICK.down)}p 덜 올라요`;
    if (k === 'peak') return `${n} 물가만큼 오르다가 그만두기 전 ${PICK.peak.length}년 동안 ${PICK.peak.map(x => Math.round((1 - x) * 100)).join('·')}% 줄어요. 퇴직금은 줄기 전 월급으로 셈해요`;
    if (k === 'flat' || f.job === 'self' || RATE.work.every(([, d]) => !d)) return `${n} 해마다 물가만큼 올라요`;
    const parts = RATE.work.map(([to, d], i) => `${i ? RATE.work[i - 1][0] + '세부터' : to + '세 전에는'} ${d ? `해마다 물가보다 ${p1(d)}p ${d > 0 ? '더' : '덜'} 올라요` : '물가만큼 올라요'}`);
    return `월급은 ${parts.map(x => x.replace(/요$/, '')).join('요. ')}요` + (RATE.after60 < 1 ? `. 60세를 넘겨 일하면 한 번 ${Math.round((1 - RATE.after60) * 100)}% 줄어요` : '');
  }
  return { RATE, NOW, OLD, PICK, SCENE, WAGES, real, attach, setWage, cutPeak, setRest, sceneWage, scenePicks, wageSay, okWage };
});
