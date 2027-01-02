/* 세금·연금 미리 준비 앱 — 「이 앱이 이렇게 셈했어요」 화면 (26.12.30)
 * 위에는 내 답을 많이 바꾸는 셈(하나씩 바꿔 다시 셈한 나이), 아래에는 나머지 셈을 갈래마다 접어서 모두. 목록의 글은 how.js, 셈은 projection.js가 한다.
 * index.html·easy-ui.js의 함수(sheet·more·picks·recompute)를 함께 쓴다.
 */
'use strict';
const HowUI = (() => {
  const N = TaxPensionScenario, Z = () => profile.assume.horizonAge || 100, D = () => N.defaults(baseProfile, E, nowYear());
  const css = document.createElement('style');
  css.textContent = '.hw-n{display:flex;align-items:baseline;gap:6px;white-space:nowrap}.hw-n s{text-decoration:none;color:var(--mute);font-weight:600}.hw-b{border:0;background:none;color:var(--blueInk);font-size:14px;font-weight:700;min-height:44px;padding:0;text-align:left;margin:-8px 0}.hw-l{display:block;width:100%;min-height:44px;margin:-4px 0 -8px;border:0;background:none;color:var(--blueInk);font-size:14px;font-weight:700;text-align:left;padding:0}#whyBody .ez-more summary em{font-style:normal;color:var(--mute);font-weight:600;font-size:13px;margin-left:auto;padding-right:8px}';
  document.head.appendChild(css);
  // 이 사람에게 해당하는 것을 고르는 재료
  function ctx() {
    const p = profile, a = isOwn ? own.a : null, A = picked.answers, es = p.estate, props = a ? a.props || [] : [], y0 = nowYear();
    return { a, p, buy: a && p.house && p.house.own ? OwnProfile.buyCash(a, y0) : null, buyOnly: !!a && !p.house && (a.big || []).some(b => b.k === 'buy' && b.y >= y0), done: quitNow(), own: !!(p.house || p.homeNow || (a && a.home)), props: props.length > 0, shop: props.some(x => x.k === 'shop'), peak: !!(a && a.peak) || A.wage === 'peak', alone: !!p.alone, hp: !!p.housing, psFree: A.psFree > 0, np: !!((p.np || {}).monthlyAtStart), con: (p.accounts || []).some(x => x.contrib), quit: a && !('quit' in picks) ? ownB.guess.quit : null, self: !!a && a.job === 'self', two: A.spouse !== 'none' && A.spouse !== undefined, work2: !!p.spouseWage, home: !!(p.house || p.homeNow || res.rows.some(r => r.taxHouse > 0)), est: !!es && props.length > 0 || !!p.other, rent2: props.some(x => x.rent && x.k !== 'farm'), loan: props.some(x => x.loan),
      acc: (p.accounts || []).length > 0 || res.rows.some(r => r.privatePension > 0), R: N.quitYear(A, F), age: y0 - F.by, wage: FutureUI.canWage(baseProfile), care: !!A.care || (p.flows || []).some(f => f.k === 'care' || /간병/.test(f.name || '')), big: (p.big || []).length > 0 || !!p.ending, rent: !!(a && a.rentPay), rentAdd: !!(a && a.rentAdd), short: !!a && !a.occ && a.np === null && !ownB.guess.np, noBasic: p.basic === false || !!p.basicOut, got: res.rows.some(r => r.year === y0 && r.np > 0),
      sheet: !isOwn && !isSample, careFlat: !A.care && (p.flows || []).some(f => (f.k === 'care' || /간병/.test(f.name || '')) && !f.base), depIn: props.some(x => x.k === 'house' && x.dep), peakS: !!(p.peak || A.stage === 'peak' || (N.facts && N.facts(baseProfile, E, y0).peakStart)), dep: tries.some(t => t.on && t.id === 'sell') || !!(a && a.depOut) || picks.home === 'rent' || !a && A.home === 'rent', other: !!p.other, spGuess: !!(p.spouseNp && p.spouseNp.guess), file: !isSample };
  }
  // 갈래마다 모은 목록: 있던 가정 글 + how.js. 같은 말은 한 번만
  function groups() {
    const c = ctx(), G = Object.fromEntries(How.GROUP.map(g => [g[0], []])), put = (g, t) => { if (!t) return; const s = /[.!?)]$/.test(t) ? t : t + '.'; if (!G[g].includes(s)) G[g].push(s); };
    assumeKeys().forEach(([k, t]) => put(How.OLD[k] || 'flow', t)); How.list(c).forEach(x => put(x.g, x.t));
    assumed.map(easy).filter(t => !/^(연금저축은 그만둔|세금을 매기는 집값은|사는 집은|집을 사는 해에는|\d{4}년에 .*집을 사고)/.test(t)).forEach(t => put('fill', t));
    return How.GROUP.map(([k, i, t]) => ({ k, i, t, l: G[k] })).filter(g => g.l.length);
  }
  const count = () => groups().reduce((n, g) => n + g.l.length, 0);

  // ---------- 하나만 바꿔 다시 셈하기 ----------
  // 다시 셈한 [떨어지는 나이, 100세에 남는 돈(지금 물건값)]
  const ev = (p) => { const x = P.run(E, p, { quiet: true }).summary; return [x.depletionAge, x.endAssets / Math.pow(1 + (p.assume.inflation || 0), Math.max(0, F.by + Z() - nowYear()))]; }, copy = (p) => JSON.parse(JSON.stringify(p));
  const wrap = (b, pk) => ev(withTries(N.apply(b, pk, E, nowYear()).profile).profile), safe = (f) => { try { return f(); } catch (e) { return [undefined, 0]; } };
  const age = (f) => safe(() => { const p = copy(withTries(N.apply(baseProfile, picks, E, nowYear()).profile).profile); f(p); return ev(p); }), mine = (ch) => safe(() => wrap(AllUI.fromOwn({ ...own.a, ...ch }), picks)), pick = (ch) => safe(() => wrap(baseProfile, { ...picks, ...ch })), n1 = (d) => d === null ? Z() + 1 : d;
  // {id, t 이름, now 지금 셈, alts: [[바꾼 말, 나이]…], go 바꾸는 곳, b 단추 글}
  let memo = { key: '', v: null };
  function levers() {
    const key = JSON.stringify([isOwn ? own : isSample, picks, tries, localDay(), AllUI.get()]); if (memo.key === key && memo.p === baseProfile) return memo.v;
    const c = ctx(), s = res.summary, A = profile.assume, i = Math.round((A.inflation || 0) * 1000), r = A.returnRate, L = [], less = HelpUI.less(), flat = !less.some(x => x), P2 = TaxPensionFuture.PICK, y0 = nowYear(), closeGo = (f) => () => { closeSheet(); f(); };
    const LQ = c.done ? '' : `그만둔 뒤 ${Math.round(P2.less * 100)}%, `;
    L.push({ id: 'spend', t: c.done ? '앞으로 쓰는 생활비' : '그만둔 뒤 생활비', now: aftSay(), alts: [flat ? [`${LQ}${NUM.T.late}세부터 ${Math.round(P2.less75 * 100)}% 덜 쓰면`, ...pick({ spend: 'some' })] : ['지금만큼 계속 쓰면', ...pick({ spend: 'none' })]], go: isOwn && !c.done ? closeGo(() => fixNum('aft')) : () => FutureUI.ask('spend'), b: '바꾸기', pin: true });
    L.push({ id: 'infl', t: '물가', now: `해마다 ${p10(i / 1000)} 오르는 것으로 봤어요`, note: '물가 하나만 바꾼 나이예요. 첫 화면의 「물가가 많이 오르면」은 이자, 월급, 연금까지 함께 바꿔서 나이가 달라요.', alts: [[`${p10(Math.max(0, i - 10) / 1000)}면`, ...pick({ infl: Math.max(0, i - 10) })], [`${p10((i + 10) / 1000)}면`, ...pick({ infl: i + 10 })]], go: inflSheet, b: '바꿔 보고 근거 보기' });
    L.push({ id: 'ret', t: '모은 돈이 불어나는 비율', now: `해마다 ${p10(r)} 불어나는 것으로 봤어요`, alts: [[`${p10(Math.max(0, r - .01))}면`, ...age(p => { p.assume.returnRate = Math.max(0, r - .01); })], [`${p10(r + .01)}면`, ...age(p => { p.assume.returnRate = r + .01; })]], go: () => FutureUI.ask('ret'), b: '바꾸기' });
    if (s.income.basic > 0) { L.push({ id: 'basic', t: '기초연금', now: `${s.basicFrom ? `${s.basicFrom}세부터 ` : ''}받는 것으로 봤어요`, alts: [['안 받으면', ...age(p => { p.basic = false; })]], go: closeGo(() => openPart('basic')), b: '기초연금 보기' });
      L.push({ id: 'bpline', t: '기초연금을 받을 수 있는 기준', now: `해마다 물가보다 ${p10(profile.basicGrow ?? NUM.n('AS_BP_GROW'))}p 더 오르는 것으로 봤어요`, alts: [['물가만큼만 오르면', ...age(p => { p.basicGrow = 0; })]] }); }
    if (profile.np && profile.np.realGrow && !c.got) L.push({ id: 'npgrow', t: '받기 전까지 국민연금', now: `해마다 물가보다 ${p10(profile.np.realGrow)}p 더 느는 것으로 봤어요`, alts: [['물가만큼만 늘면', ...age(p => { p.np.realGrow = 0; })]] });
    if (c.wage && !c.done) { const w = picked.answers.wage; L.push(w === 'flat' ? { id: 'wage', t: '앞으로 월급', now: '물가만큼 오르는 것으로 봤어요', alts: [], go: () => FutureUI.ask('wage'), b: '바꾸기' } : { id: 'wage', t: c.self ? '앞으로 버는 돈' : '앞으로 월급', now: c.self ? '물가만큼 오르는 것으로 봤어요' : '나이에 따라 더 오르다가 덜 오르는 것으로 봤어요', alts: c.self ? [['물가보다 1%p 덜 오르면', ...pick({ wage: 'down' })]] : [['물가만큼만 오르면', ...pick({ wage: 'flat' })]], go: () => FutureUI.ask('wage'), b: '바꾸기' }); }
    if (!c.done && Object.keys(profile.wageNet || {}).length) L.push({ id: 'month', t: '그만두는 해의 월급', now: `${c.R}년 12월까지 다 받는 것으로 봤어요`, alts: [['6월까지만 받으면', ...age(p => { const y = Math.max(...Object.keys(p.wageNet).map(Number).filter(y => p.wageNet[y] > 0)); p.wageNet[y] = Math.round(p.wageNet[y] / 2); })]] });
    if (isOwn && c.work2) { const sb = own.a.spBy || own.a.by, u = own.a.spouseUntil ?? Math.max(y0, sb + NUM.n('AS_SP_UNTIL')), e = Math.max(y0, u - 5); if (e < u) L.push({ id: 'sp', t: '배우자가 일하는 때', now: `${u}년(${u - sb}세)까지 버는 것으로 봤어요`, alts: [[`${e}년(${e - sb}세)까지만 벌면`, ...mine({ spouseUntil: e })]], go: closeGo(() => openSay('mine', 'sLeft', true)), b: '바꾸기' }); }
    if (isOwn && own.a.np === null && own.a.worked === null && !own.a.occ && ownB.guess.np) { const v = Math.round(ownB.guess.np * .7 / 5e4) * 5e4; L.push({ id: 'np', t: '국민연금 금액', now: `몰라서 쉰 해를 빼고 어림해 월 ${man(ownB.guess.np)}`, alts: [[`더 적게 내서 월 ${man(v)}이면`, ...mine({ np: v })]], go: closeGo(() => fixNum('np')), b: '금액 넣기' }); }
    if (!c.care) { const at = Math.max(NUM.n('AS_CARE', 1), c.age + 1), yrs = NUM.n('AS_CARE', 2), cost = NUM.n('AS_CARE', 3); L.push({ id: 'care', t: '병원비와 돌보는 비용', now: '0원으로 봤어요', alts: [[`${at}세부터 ${yrs}년 동안 한 해 ${man(cost)}이 들면`, ...pick({ care: true, careAge: at, careYears: yrs, careCost: cost })]], go: closeGo(() => isSample ? openPick('one', 'living') : AllUI.add('care')), b: '넣기' }); }
    const now = s.depletionAge, left = ev(profile)[1]; L.forEach(x => { x.alts = x.alts.filter(z => z[1] !== undefined); x.d = Math.max(0, ...x.alts.map(z => Math.abs(n1(z[1]) - n1(now)))); x.w = Math.max(0, ...x.alts.map(z => Math.abs(z[2] - left))); x.left = left; });
    const v = L.sort((a, b) => (b.pin ? 1 : 0) - (a.pin ? 1 : 0) || b.d - a.d || b.w - a.w); memo = { key, p: baseProfile, v }; return v;
  }
  const m2 = (v) => v < 1e6 ? '거의 없음' : eokMan(v >= 1e8 ? Math.round(v / 1e7) * 1e7 : Math.round(v / 1e6) * 1e6);
  const altSay = (x, now) => x.alts.map(([t, v, l]) => v === null && now === null ? `${t} ${Z()}세에 남는 돈이 <b class="num">${m2(l)}</b>이에요` : `${t} <b class="num">${v === null ? Z() : v}세</b>${v === now ? ' 그대로예요' : v === null ? '까지 남아요' : '까지 써요'}`).join('. ') + (x.alts.length ? '.' : '');
  const row = (x, now) => `<div class="ez-as" data-hw="${x.id}"><div><b>${x.t}</b></div><small>${x.now}. ${altSay(x, now)}${x.note ? `<br>${x.note}` : ''}</small>${x.go ? `<button class="hw-b" data-hwgo="${x.id}">${x.b} ›</button>` : ''}</div>`;
  function open(at) {
    const L = levers(), now = res.summary.depletionAge, top = L.filter(x => x.pin || x.d >= 1 || now === null && x.w >= 1e7).slice(0, 5), rest = L.filter(x => !top.includes(x)), G = groups(), n = G.reduce((s, g) => s + g.l.length, 0), est = isOwn ? ownB.est : [];
    sheet('어떻게 셈했나요', `<p>앞날은 아무도 몰라서 앱이 정해 둔 것이 있어요. 그래서 결과는 실제와 달라요. 신고하거나 큰돈을 옮기기 전에는 세무사에게 확인해요.</p><button class="chip" id="hwAllNum">셈에 쓴 숫자를 한자리에서 보기</button>
      <h3>내 답을 많이 바꾸는 셈</h3><p class="small">지금 답은 <b class="num">${now === null ? `${Z()}세까지 남아요` : `${now}세까지 써요`}</b>${now === null ? `(그때 남는 돈 ${m2(L[0].left)}, 요즘 물건값)` : ''}. 하나만 바꾸면 이렇게 돼요.</p>
      ${top.map(x => row(x, now)).join('')}${rest.length ? more(`더 바꿔 본 셈<em>${rest.length}가지</em>`, rest.map(x => row(x, now)).join('')) : ''}
      ${est.length ? `<h3>안 넣어서 어림한 칸</h3><p>진짜 값을 넣으면 없어져요. 지금은 ${est.map(e => e.name).join(', ')}이에요.</p>` : ''}
      <h3>셈한 방법 모두 보기</h3><p class="small">화면에 잘 안 보이던 것까지 ${n}가지를 적었어요. 궁금한 것만 눌러요.</p>
      <div>${G.map(g => more(`${g.i} ${g.t}<em>${g.l.length}가지</em>`, `<ul>${g.l.map(t => `<li>${esc(t)}</li>`).join('')}</ul>`, at === g.k)).join('')}</div>
      ${why.length ? `<h3>숫자마다 쓴 식과 법</h3><p class="small">누르면 어떻게 셈했는지와 어느 법인지 나와요.</p><div class="chips" id="hwWhy">${whyChips()}</div>` : ''}<button class="chip" id="ezFut">앞날을 내 생각대로 바꾸기</button>`, (d) => {
      d.querySelectorAll('[data-hwgo]').forEach(b => b.onclick = () => L.find(x => x.id === b.dataset.hwgo).go());
      on('ezFut', FutureUI.open); on('hwAllNum', () => { closeSheet(); AllUI.open(); }); bindWhy(); });
    const d = document.getElementById('whyDlg'); d.scrollTop = 0; if (at) { const o = d.querySelector('details[open]'); if (o) o.scrollIntoView({ block: 'start' }); }
  }
  const line = () => `<button class="hw-l" id="hwAll">어떻게 셈했나요 ›</button>`, bind = () => { on('hwAll', () => open()); on('hwPick', () => open('pick')); };
  return { open, line, bind, count, groups, levers, ctx };
})();
