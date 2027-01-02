/* 세금·연금 미리 준비 앱 — 「내 숫자」 화면(앞 이름 「모든 숫자」): 보기, 고치기, 「해 보기」로 바꾸기, 빼 보기, 빠진 돈 넣기 (26.12.27, 판 2.0.4)
 * 27.01.02: 첫 화면 맨 위 「내 숫자 N칸」을 누르면 바로 열리고, 접지 않고 모두 펴 놓는다. 들어오는 길은 그것과 카드 안의 「이 숫자 자세히」.
 * 「해 보기」는 진짜 숫자(시트, tp_own)를 안 고치고 이 폰의 tp_more*에만 둔다. 「저장」을 눌러야 진짜 숫자가 바뀐다(판 2.0.5): 시트가 이어진 폰은 시트에, 없는 폰은 tp_own과 tp_keep_own에.
 * 저장한 것은 「고친 기록」에서 하나씩, 또는 그때로 모두 되돌린다. 시트의 근거 글과 기록은 누를 때만 불러오고 폰에 안 남긴다. 셈은 all-numbers.js.
 */
'use strict';
let base0 = null, base0Why = [], ownB0 = null;   // 아무것도 안 바꾼 입력
const AllUI = (() => {
  const A = AllNumbers, MAN = 1e4; const KEEP = 'tp_keep_own', LOG = 'tp_log_own'; let m = A.clean(null), S = { q: '', open: [], from: null }, D = null, kp = null, snap = null, info = null, busy = false, msg = null, top = { key: '', list: null, job: '' };
  const key = () => isSample ? 'tp_more_sample' : isOwn ? 'tp_more_own' : 'tp_more', Y = () => nowYear(), hz = () => profile.assume.horizonAge || 100;
  function load() { try { m = A.clean(JSON.parse(localStorage.getItem(key()) || 'null')); } catch (e) { m = A.clean(null); } }
  function save() { try { if (A.empty(m)) localStorage.removeItem(key()); else localStorage.setItem(key(), JSON.stringify(m)); } catch (e) {} }
  const isSheet = () => !isSample && !isOwn && !!toolRows;
  const canSave = () => isOwn || isSheet() && sheetAll && !viewOnly, PL = () => isOwn ? '이 폰' : '시트', svT = () => `${isOwn ? '📱' : '📄'} ${PL()}에 저장`;
  // ---------- 저장해 둔 것(시트가 없는 폰) ----------
  const rd = (k) => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } }, wr = (k, v) => { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } };
  const keep = () => kp || (kp = A.cleanKeep(rd(KEEP))), saveKeep = () => wr(KEEP, A.noKeep(kp) ? null : kp), ownLog = () => A.cleanLog(rd(LOG));
  const kept = (p) => A.putKeep(p, keep(), null, Y()), copy = () => JSON.parse(JSON.stringify({ a: own.a, at: own.at, keep: keep() }));
  // 진짜 숫자가 바뀔 때마다 기록함. how: 'new' 처음부터 다시, 'quiet' 되돌리는 중이라 안 적음
  function track(how) { const now = copy(), d = how || !snap ? null : A.ownDiff(snap, now); if (how === 'new') wr(LOG, null); if (d) { const l = ownLog(); wr(LOG, [{ id: Math.max(0, ...l.map(b => b.id)) + 1, at: stamp(), d, say: ownSay(snap, now, d) }, ...l].slice(0, 40)); } snap = now; }
  const stamp = () => { const t = new Date(), z = (n) => String(n).padStart(2, '0'); return `${localDay()}T${z(t.getHours())}:${z(t.getMinutes())}`; };
  const ownList = (s) => { const B = OwnProfile.build(s.a, E, s.at, HP); return A.ownItems(s.a, { ...B, profile: A.ownAsm(B.profile, { set: s.keep.set }) }, Y()).items; };
  function ownSay(s0, s1, d) { let a, b; try { a = ownList(s0); b = ownList(s1); } catch (e) { return []; } const out = [], seen = new Set(); for (const k of Object.keys(d)) { if (k[0] === '@') continue; if (/^keep\./.test(k)) { const [x, y] = d[k]; out.push(dText({ name: A.label(y || x), x: true, a: x, b: y })); continue; } const f = (l) => l.filter(i => i.id === k || i.id.split('.')[0] === k || i.f.some(q => q.k === k)); for (const i of [...f(b), ...f(a)]) { if (seen.has(i.id)) continue; seen.add(i.id); const p = a.find(z => z.id === i.id), q = b.find(z => z.id === i.id); if (p && q && val(p) === val(q)) continue; out.push(dText({ name: i.name, a: p || null, b: q || null })); } } return out.slice(0, 6); }

  // ---------- 바꿔 본 것을 얹은 입력 ----------
  function build(x) {
    if (A.empty(x)) return { profile: base0, why: base0Why, ownB: ownB0 };
    if (isOwn) { const a = A.ownAns(own.a, x), at = x.at && ['assets', 'ps'].some(k => k in x.set && x.still !== k) ? x.at : own.at, B = a === own.a ? ownB0 : OwnProfile.build(a, E, at, HP); return { profile: A.plus(A.ownAsm(A.putKeep(B.profile, keep(), x, Y()), x), x, Y()), why: B.why, ownB: B }; }
    if (isSheet()) { const r = A.sheetRows(toolRows, x, x.at), b = r === toolRows ? null : SheetProfile.build(r, { today: localDay() }); if (b && b.missing.length) throw new Error('빠진 칸'); return { profile: A.plus(b ? b.profile : base0, x, Y()), why: b ? b.why || [] : base0Why, ownB: null }; }
    return { profile: A.plus(base0, x, Y()), why: base0Why, ownB: null };
  }
  // 셈이 안 되는 값이 남아 있으면 더한 돈만 얹고, 그것도 안 되면 처음 입력으로
  function base() { try { return build(m); } catch (e) { try { return build({ ...m, set: {}, off: [], alt: undefined }); } catch (e2) { return build(A.clean(null)); } } }
  // 다른 화면이 답을 바꿔 가며 셈할 때: 거기서 바꾼 칸은 두고 나머지에 얹음
  const fromOwn = (a) => { const s = { ...m, set: Object.fromEntries(Object.entries(m.set).filter(([k]) => !own || !(k in a) || JSON.stringify(a[k]) === JSON.stringify(own.a[k]))) }, B = OwnProfile.build(A.ownAns(a, s), E, own ? own.at : localDay(), HP); return A.plus(A.ownAsm(A.putKeep(B.profile, keep(), s, Y()), s), s, Y()); };
  const vals = (rows) => Object.fromEntries(A.sheetItems(rows || []).items.flatMap(i => i.f.map(f => [f.k, f.v]))), rowV = (rows, k) => (rows.find(r => r.key === k) || {}).value;
  const fromRows = (rows) => { const a = vals(toolRows), z = vals(rows), s = { ...m, set: Object.fromEntries(Object.entries(m.set).filter(([k]) => k in z && z[k] === a[k])) }, b = SheetProfile.build(A.sheetRows(rows, s, s.at), { today: localDay() }); return A.plus(b.profile, s, Y()); };
  const ans = () => isOwn ? A.ownAns(own.a, m) : null;
  // 진짜 숫자를 고친 칸은 바꿔 본 값을 뺌
  function realChanged(before, after) { const v0 = isOwn ? null : vals(before), v1 = isOwn ? null : vals(after); if (!isOwn && m.alt) { const l = Object.fromEntries(Object.entries(m.alt).filter(([k]) => rowV(before, k) === rowV(after, k))); m = { ...m, alt: Object.keys(l).length ? l : undefined }; if (!m.alt) delete m.alt; save(); }
    const gone = Object.keys(m.set).filter(k => isOwn ? !['big', 'props'].includes(k.split('.')[0]) ? k in after && JSON.stringify(before[k]) !== JSON.stringify(after[k]) : JSON.stringify(before[k.split('.')[0]]) !== JSON.stringify(after[k.split('.')[0]]) : v0[k] !== v1[k]); if (!gone.length) return; m = { ...m, set: Object.fromEntries(Object.entries(m.set).filter(([k]) => !gone.includes(k))) }; save(); }

  const resOfM = (x, pk = picks) => P.run(E, withTries(TaxPensionScenario.apply(build(x).profile, pk, E, Y()).profile).profile, { quiet: true }), ageOfM = (x, pk) => resOfM(x, pk).summary.depletionAge;
  const items = () => isOwn ? A.ownItems(own.a, { ...ownB0, profile: base0 }, Y()) : isSheet() ? A.sheetItems(toolRows) : A.sampleItems(base0);
  // 숫자가 아니거나 비어 있어 줄이 없던 칸(하는 일, 배우자, 크게 쓸 돈…): 누르면 그 물음만 열리고, 답하면 이 화면으로 돌아옴
  function facts(L) {
    if (!isOwn) return []; const a = own.a, has = new Set(L.flatMap(i => i.f.map(f => f.k.split('.')[0]))), out = [], e = new Map(ownB.est.filter(x => !(x.k === 'ps' && a.mixed && !a.ps)).map(x => [x.k, x])), put = (k, g, n, v, src) => { out.push({ id: '@' + k, cell: k, g, name: n, v, src: src || 'me' }); e.delete(k); };
    put('who', 'me', '누구의 돈인지', { me: '나', try: '다른 사람' }[a.who] || HelpUI.kin(a.who)); put('job', 'work', '하는 일', { work: '회사에 다녀요', self: '가게나 프리랜서', done: '일 안 해요' }[a.job]); put('fam', 'me', '배우자', a.spouse === null ? '안 넣음' : { solo: '없음', one: '있고 일은 안 해요', two: '있고 직장에 다녀요' }[famOf(a)], a.spouse === null ? 'est' : 'me'); e.delete('spouse');
    if (!a.endPay && !saved().some(z => z.x && z.x.t === 'mon')) put('endPay', 'living', '몇 해만 더 내는 돈(대출, 학원비)', '없음'); if (!has.has('big')) put('big', 'big', '한 번에 크게 쓸 돈', a.big === null ? '안 넣음' : '없음', a.big === null ? 'est' : 'me');
    if (highNear(a)) put('high', 'work', `세금 떼기 전 ${a.job === 'self' ? '소득' : '연봉'}`, a.high === null ? `${a.job === 'self' ? NUM.T.incLow : NUM.T.payLow}원${ownB.guess.high ? ' 넘는 것으로 봄' : ' 아래로 봄'}` : `${a.job === 'self' ? NUM.T.incLow : NUM.T.payLow}원${a.high ? ' 넘음' : ' 아래'}`, a.high === null ? 'est' : 'me');
    const n = etcOf(a).length; if (n) { out.push({ id: '@etc', cell: 'etc', g: 'home', name: '집, 땅, 다른 연금 더 넣기', plus: true }); e.delete('etc'); } else put('etc', 'home', '집, 땅, 다른 연금', a.plus ? '없음' : '안 넣음', a.plus ? 'me' : 'est'); if (n || a.plus === null) e.delete('home');
    for (const i of L) { if (i.src === 'est') { e.delete(i.id); } } for (const [k, x] of e) if (!has.has(k)) out.push({ id: '@' + k, est: k, g: { home: 'home', depOut: 'home', homeCost: 'home', ps: 'acct', sevTen: 'sev', spSev: 'sev', spNp: 'pen', np: 'pen', gov: 'pen', spGov: 'pen', pay2: 'work', spBy: 'me', buyLoan: 'big', living: 'living', pay: 'work', assets: 'save', quit: 'work', sev: 'sev' }[k] || 'me', name: x.name, v: x.val, src: 'est' });
    return out;
  }
  const factHtml = (x) => x.plus ? `<button class="al-r al-p" data-cell="${x.cell}"><span><b>＋ ${esc(x.name)}</b></span><i aria-hidden="true"></i></button>` : `<button class="al-r" data-${x.cell ? 'cell' : 'estk'}="${x.cell || x.est}"><span><b>${esc(x.name)}</b><small>${badge(x.src)}</small></span><b class="num">${esc(x.v)}</b><i aria-hidden="true"></i></button>`;
  // 이 화면의 줄을 묶음마다. 첫 화면의 「내 숫자 N칸」도 이것으로 셈(세는 방법은 하나)
  function groupsOf() { const L = items().items, live = L.filter(it => !offed(it)), fx = facts(L), on_ = saved().filter(z => z.x); return Object.entries(A.GROUP).map(([k, [nm, e]]) => ({ k, nm, e, l: k === 'more' ? on_.map(z => ({ kp: z, src: z.x.est ? 'est' : isOwn ? 'me' : 'sheet' })) : [...fx.filter(x => x.g === k && ['job', 'who'].includes(x.cell)), ...live.filter(it => it.g === k), ...fx.filter(x => x.g === k && !['job', 'who'].includes(x.cell))] })).filter(x => x.l.length); }
  function tally() { const l = groupsOf().flatMap(g => g.l).filter(x => !x.plus), n = (k) => l.filter(x => x.src === k).length; return { n: l.length, est: n('est'), asm: n('asm') }; }
  // 앱이 셈해서 나온 돈: 기초연금과 건강보험료. 누르면 그 카드로
  function calcRows() {
    try { computeParts(); } catch (e) { return []; } const b = PV.by_.basic, h = PV.by_.health, out = [], row = (k, n, v, s) => out.push({ k, n, v, s });
    if (b) row('basic', '기초연금', b.month ? `월 ${man(b.month)}` : b.why === 'out' ? '안 넣음' : '못 받아요', b.month ? `${b.nowGet ? '지금' : `${b.age}세`}부터${b.both ? ', 부부 합쳐' : ''}` : b.why === 'out' ? '공무원연금을 받는 집' : '소득과 재산이 많아요');
    if (h) row('health', '건강보험료', h.month ? `월 ${man(h.month)}` : '0원', h.month ? `${h.age}세부터 따로 내요` : '가족의 건강보험에 올라요'); return out;
  }
  const calcHtml = (x) => `<button class="al-r" data-cc="${x.k}"><span><b>${x.n}</b><small><em class="ow-b asm">앱이 셈함</em> ${x.s}</small></span><b class="num">${x.v}</b><i aria-hidden="true"></i></button>`;
  const edited = (it) => it.f.some(f => f.k in m.set), offed = (it) => m.off.includes(it.id), cur = (it) => ({ ...it, f: it.f.map(f => ({ ...f, was: f.v, v: f.k in m.set ? m.set[f.k] : f.v })) }), twin = (it) => it.pick && it.pick in picks;
  // 저장된 더한 돈: x는 지금 셈하는 값, was는 저장된 값
  const saved = () => (isOwn ? A.keptOwn(keep()) : isSheet() ? A.kept(toolRows) : []).map(z => ({ ...z, was: z.x, try: !!m.alt && z.sid in m.alt, x: m.alt && z.sid in m.alt ? m.alt[z.sid] : z.x }));
  const names = () => { if (A.empty(m)) return []; const l = items().items; return [...m.add.filter(x => x.on !== false).map(A.label), ...saved().filter(z => z.try).map(z => A.label(z.was) + (z.x ? '' : ' 빼기')), ...l.filter(it => edited(it) || offed(it)).map(it => it.name + (offed(it) ? ' 빼기' : ''))]; };

  // ---------- 숫자를 화면 말로 ----------
  const dateT = (v) => { const q = String(v).split('-').map(Number); return `${q[0]}년${q[1] ? ` ${q[1]}월` : ''}${q[2] ? ` ${q[2]}일` : ''}`; };
  const fmt = (f) => f.t === 'won' ? f.v ? eokMan(f.v) : '없음' : f.t === 'mon' ? f.v ? `월 ${man(f.v)}` : '없음' : f.t === 'yr' ? f.v ? `한 해 ${eokMan(f.v)}` : '없음' : f.t === 'year' ? `${f.v}년` : f.t === 'age' ? `${f.v}세` : f.t === 'pct' ? p10(f.v) : f.t === 'date' ? dateT(f.v) : /%/.test(f.l) ? `${f.v}%` : `${f.v}년`;
  const val = (it) => it.f.length > 2 && it.f.every(f => f.t === 'pct') ? it.f.map(f => p10(f.v)).join(' → ') : it.f.slice(0, 2).map((f, i) => i && f.l === '언제까지' ? `${f.v}년까지` : i && f.l === '언제부터' ? `${f.t === 'date' ? String(f.v).slice(0, 4) : f.v}년부터` : i && f.l === '몇 살까지' ? `${f.v}세까지` : fmt(f)).join(' · ');
  let last = null;   // 「모두 처음으로」 바로 앞의 것
  const addAmt = (x) => ['mon', 'in', 'wage'].includes(x.t) ? `월 ${man(x.amt)}` : eokMan(x.amt), addWhen = (x) => addVal(x).split(' · ').slice(1).join(' · ');
  const addVal = (x) => { const w = x.t === 'mon' || x.t === 'in' || x.t === 'wage' ? `월 ${man(x.amt)}` : eokMan(x.amt), t = x.t === 'save' ? A.ACC[x.acc] : x.t === 'once' || x.t === 'in1' ? `${x.from}년에` : x.t === 'wage' ? `${x.from}년부터` : `${x.t === 'every' ? `${x.step}년마다, ` : ''}${x.from}${x.to ? `~${x.to}년` : '년부터'}`; return `${w} · ${t}`; };
  const xT = (x) => addVal(x), dVal = (d, v) => d.x ? xT(v) : val(v);
  const dText = (d) => d.a && d.b ? `${d.name} ${dVal(d, d.a)} → ${dVal(d, d.b)}` : d.a ? `${d.name} 빼기(${dVal(d, d.a)})` : `${d.name} 넣기(${dVal(d, d.b)})`;
  const BADGE = { sheet: ['시트', 'me'], me: ['내가 넣음', 'me'], est: ['어림', 'est'], asm: ['가정', 'asm'], fake: ['가짜 숫자', 'asm'], try: ['해 보는 중', 'try'] }, badge = (k) => `<em class="ow-b ${BADGE[k][1]}">${BADGE[k][0]}</em>`, eul = (w) => tail(String(w).replace(/\([^)]*\)$/, '')) ? '을' : '를';
  const upTo = (a) => a === null ? `${hz()}세까지 남아요` : `${a}세까지 써요`, short = (a) => a === null ? `${hz()}세까지` : `${a}세`;

  // ---------- 화면 ----------
  const rowHtml = (it0, sub) => { const it = cur(it0), k = edited(it0) || twin(it0) ? 'try' : it.src; return `<button class="al-r" data-al="${esc(it.id)}"><span><b>${esc(it.name)}</b><small>${badge(k)}${sub ? ` ${esc(sub)}` : it.say ? ` ${esc(it.say)}` : ''}</small></span><b class="num">${esc(val(it))}</b><i aria-hidden="true"></i></button>`; };
  const addHtml = (x) => `<button class="al-r" data-ad="${x.id}"><span><b>${A.KIND[x.k].e} ${esc(A.label(x))}</b><small>${badge('try')}${x.est ? ' ' + badge('est') : ''} ${esc(addWhen(x))}</small></span><b class="num">${esc(addAmt(x))}</b><i aria-hidden="true"></i></button>`;
  const keptHtml = (z) => { const x = z.x || z.was; return `<button class="al-r" data-kp="${z.sid}"><span><b>${A.KIND[x.k].e} ${esc(A.label(x))}</b><small>${z.try ? badge('try') : badge(isOwn ? 'me' : 'sheet')}${x.est ? ' ' + badge('est') : ''} ${esc(addWhen(x))}</small></span><b class="num">${esc(addAmt(x))}</b><i aria-hidden="true"></i></button>`; };
  // ---------- 고친 기록 ----------
  const logs = () => isOwn ? ownLog().map(b => ({ id: b.id, at: b.at, undone: b.undone, say: Array.isArray(b.say) ? b.say.map(String) : [] })) : (info && info.log || []).map(b => ({ ...b, say: b.lines.flatMap(l => A.diff(l.key, l.old, l.val).map(dText)) }));
  const when = (t) => `${dot(String(t).slice(0, 10))} ${String(t).slice(11, 16)}`, title = (b) => b.say.length ? b.say[0] + (b.say.length > 1 ? ` 말고도 ${b.say.length - 1}가지` : '') : '숫자를 고침';
  function logHtml() {
    if (!canSave()) return ''; const l = !isOwn && !info ? null : logs(); if (isOwn && !l.length) return '';
    return `<details class="card al-g" data-ag="log"${S.open.includes('log') ? ' open' : ''}><summary><span><i aria-hidden="true">🕘</i>고친 기록</span>${l ? `<em>${l.length}</em>` : '<em></em>'}</summary>${!l ? '<p class="small" role="status">시트에서 불러오는 중이에요…</p>' : l.length ? `<p class="small">누르면 고치기 전으로 되돌려요.</p>${l.map(b => `<button class="al-r" data-lg="${esc(b.id)}"><span><b${b.undone ? ' class="al-un"' : ''}>${esc(title(b))}</b><small>${esc(when(b.at))}${b.undone ? ' · 되돌림' : ''}</small></span><b>${b.undone ? '다시 넣기' : '되돌리기'}</b></button>`).join('')}` : '<p class="small">아직 앱에서 고친 것이 없어요.</p>'}</details>`;
  }
  async function getInfo() { if (info && info.texts) return info; const j = await MoneyUI.send({ act: 'info' }); if (!j || !j.ok) throw new Error(j && j.error); info = { log: j.log || [], texts: j.texts || {} }; return info; }
  function pullLog() { if (isOwn || info || busy) return; getInfo().then(() => draw(), () => { msg = { bad: true, t: '고친 기록을 못 불러왔어요. 인터넷을 보고 다시 열어 주세요.' }; S.open = S.open.filter(k => k !== 'log'); draw(); }); }
  function logSheet(id) {
    const l = logs(), i = l.findIndex(b => String(b.id) === String(id)), b = l[i]; if (!b) return; const src = isOwn ? ownLog() : info.log, rid = b.id, later = l.slice(0, i).filter(z => !z.undone).length;
    const calc = (mode) => isOwn ? A.ownBack(copy(), src, rid, mode) : A.goBack(toolRows, src, rid, mode), one = calc(b.undone ? 'again' : 'one'), okOne = one && !one.stuck.length && (isOwn || Object.keys(one.set).length), all = !b.undone && later ? calc('all') : null, okAll = all && (isOwn || Object.keys(all.set).length);
    const prev = (c) => outBox(() => isOwn ? ageKept(c.s) : ageP(fromRows(A.after(toolRows, c, localDay()))), b.undone ? '다시 넣으면' : '되돌리면');
    sheet(b.undone ? '다시 넣을까요?' : '되돌릴까요?', `<p class="small">${esc(when(b.at))}에 ${b.undone ? '고쳤다가 되돌린' : '고친'} 것</p><ul class="ez-ul">${(b.say.length ? b.say : ['숫자를 고침']).map(t => `<li>${esc(t)}</li>`).join('')}</ul>
      ${okOne ? `${prev(one)}<button class="primary ow-c" id="lgOne">${b.undone ? '다시 넣기' : '이것만 되돌리기'}</button>` : `<p class="note warn">${later ? '그 뒤에 같은 숫자를 또 고쳐서, 이것만은 못 돌려요.' : `${isOwn ? '' : '시트에서 '}따로 고친 숫자라 그대로 둬요.`}</p>`}
      ${okAll ? `<button class="al-sv" id="lgAll">이때로 모두 되돌리기</button><p class="small" style="text-align:center">뒤에 고친 ${later}개도 함께 돌아가요${all.stuck.length ? '. 따로 고친 숫자는 그대로 둬요' : ''}</p>` : ''}`, () => { on('lgOne', () => goBack(one)); on('lgAll', () => goBack(all)); });
  }
  const ageP = (p) => P.run(E, withTries(TaxPensionScenario.apply(p, picks, E, Y()).profile).profile, { quiet: true }).summary.depletionAge;
  const ageKept = (s) => ageP(A.plus(A.ownAsm(A.putKeep(OwnProfile.build(A.ownAns(s.a, m), E, s.at, HP).profile, s.keep, m, Y()), m), m, Y()));
  // 나이가 그대로일 때도 남는 돈이 얼마 달라지는지(27.01.02): 두 셈을 같은 나이에서 견줌. 요즘 돈
  const leftAt = (r) => { const inf = 1 + (profile.assume.inflation || 0); return (a) => { const x = r.rows.find(q => q.age === a); return x ? x.endTotal / Math.pow(inf, Math.max(0, x.year - Y())) : null; }; };
  function sameSay(r0, r1) {
    const d0 = r0.summary.depletionAge, d1 = r1.summary.depletionAge; if (d0 !== d1) return ''; const a = d0 === null ? hz() : d0 - 1, x = leftAt(r0)(a), y = leftAt(r1)(a); if (x === null || y === null) return '';
    const g = Math.round((y - x) / 1e4) * 1e4; return Math.abs(g) < 1e4 ? '남는 돈도 거의 같아요' : `${d0 === null ? `${a}세에` : `${a}세까지 쓰고`} 남는 돈은 ${eokMan(Math.abs(g))} ${g < 0 ? '줄어요' : '늘어요'}(불어날 몫까지, 요즘 돈)`;
  }
  const endT = (r0) => { const d = res.summary.depletionAge, s = r0 ? sameSay(r0, res) : ''; return s ? `나이는 그대로 ${short(d)}${d === null ? '' : '까지'}예요. ${s}.` : `이제 ${upTo(d)}.`; };
  function goBack(c) {
    if (isOwn) { const l = ownLog(), ag = c.ids.some(i => (l.find(b => b.id === i) || {}).undone); own = { a: c.s.a, at: c.s.at }; kp = c.s.keep; const ok = saveKeep(); wr(LOG, l.map(b => c.ids.includes(b.id) ? { ...b, undone: ag ? '' : stamp() } : b)); closeSheet(); track('quiet'); ownChanged(); msg = { t: `<b>${ag ? '다시 넣었어요' : '되돌렸어요'}.</b> ${endT()}`, bad: !ok }; return draw(); }
    const say = Object.fromEntries(Object.keys(c.set).map(k => [k, A.diff(k, c.was[k], c.set[k]).map(dText).join(', ')])); return post({ act: 'back', ids: c.ids, again: c.again, set: c.set, was: c.was, keep: c.keep, say }, () => `<b>${c.again ? '시트에 다시 넣었어요' : '시트를 되돌렸어요'}.</b> ${endT()}`);
  }

  // ---------- 저장 ----------
  const minus = (x) => { const r = { ...m, set: Object.fromEntries(Object.entries(m.set).filter(([k]) => !(k in x.set))), off: m.off.filter(k => !x.off.includes(k)), add: m.add.filter(z => !x.add.some(q => q.id === z.id)) }, al = Object.fromEntries(Object.entries(m.alt || {}).filter(([k]) => !(x.alt && k in x.alt))); delete r.alt; if (Object.keys(al).length) r.alt = al; return A.clean(r); };
  const EW = { changed: '그사이 시트가 바뀌어서 저장하지 않았어요. 새 숫자를 불러왔으니 다시 봐 주세요.', value: '시트가 받을 수 없는 값이라 저장하지 않았어요.', nothing: '되돌릴 기록이 없어요. 앱을 닫았다 다시 열어 주세요.', busy: '시트가 바빠서 저장하지 못했어요. 잠시 뒤 다시 눌러 주세요.', formula: '시트에서 식으로 셈하는 칸이라 저장하지 않았어요. 이 숫자는 시트에서 고쳐 주세요.' };
  async function post(body, say, done) {
    if (busy) return; busy = true; let j = null; sheet('시트에 적는 중이에요', '<p role="status">잠시만 기다려 주세요.</p>');
    try { j = await MoneyUI.send(body); } catch (e) { j = { error: 'net' }; } busy = false; closeSheet();
    if (j && j.log) info = { log: j.log, texts: null }; if (j && j.rows) { sheetUndo = j.undo || null; if (j.ok && done) done(); MoneyUI.useRows(j.rows); }
    msg = j && j.ok ? { t: say(), undo: body.act === 'save' && info && info.log[0] ? info.log[0].id : null } : { bad: true, t: j && j.error === 'net' ? '시트에 닿지 못해서 저장됐는지 몰라요. 앱을 닫았다 다시 열어서 숫자를 봐 주세요.' : EW[j && j.error] || ERR_TEXT[j && j.error] || '저장하지 못했어요. 잠시 뒤 다시 눌러 주세요.' }; draw(); const b = document.querySelector('#own .pk-body'); if (b) b.scrollTop = 0;
  }
  // x: 저장할 것만 담은 묶음(바꿔 본 것과 같은 꼴)
  function commit(x, drop) {
    x = A.clean({ ...x, at: localDay() }); if (busy || !canSave()) return; const cutPicks = () => { m = minus(x); save(); last = null; if (drop && drop.some(k => k in picks)) { const q = { ...picks }; drop.forEach(k => delete q[k]); picks = q; savePicks(); } };
    if (isOwn) { const s0 = copy(), c = A.commitOwn(s0, x, localDay()), d = A.ownDiff(s0, c); if (!d) { msg = { bad: true, t: '이 값은 저장하지 못했어요. 「문장으로 보고 고치기」에서 바꿔 주세요.' }; closeSheet(); return draw(); } cutPicks(); own = { a: c.a, at: c.at }; kp = c.keep; const ok = saveKeep() && saveOwn(), r0 = res; closeSheet(); ownChanged(); const b = ownLog()[0]; msg = ok ? { t: `<b>이 폰에 저장했어요.</b> ${endT(r0)}`, undo: b ? b.id : null } : { bad: true, t: '이 폰에 저장하지 못했어요. 인터넷 창이 「비공개」인지 봐 주세요.' }; draw(); const p = document.querySelector('#own .pk-body'); if (p) p.scrollTop = 0; return; }
    const c = A.commit(toolRows, x, localDay()), ks = Object.keys(c.set); closeSheet(); if (!ks.length) { m = minus(x); save(); return draw(); }
    c.say = Object.fromEntries(ks.map(k => [k, A.diff(k, c.was[k] || '', c.set[k]).map(dText).join(', ')])); const r0 = res; return post({ act: 'save', ...c }, () => `<b>시트에 저장했어요.</b> ${endT(r0)}`, cutPicks);
  }
  const only = (o) => ({ set: {}, off: [], add: [], ...o });

  // ---------- 근거 글: 시트가 이어진 폰에서 누를 때만 ----------
  const whyBtn = (key) => isSheet() && sheetAll && key ? `<button class="al-no" data-wy="${esc(key)}">이 숫자의 근거 보기</button>` : '';
  async function whySheet(key, name, back) {
    sheet(`${esc(name)}의 근거`, '<p role="status">시트에서 불러오는 중이에요…</p>'); let t; try { t = (await getInfo()).texts[key]; } catch (e) { return sheet(`${esc(name)}의 근거`, '<p class="note bad">시트에서 못 불러왔어요. 인터넷을 보고 다시 눌러 주세요.</p>'); }
    if (!document.getElementById('whyDlg').hasAttribute('open')) return; const s = (h, v) => v ? `<h3>${h}</h3><p class="al-w">${esc(v)}</p>` : '';
    sheet(`${esc(name)}의 근거`, `${t ? s('시트의 어느 줄', t.item) + s('적어 둔 값', t.text) + s('근거와 출처', t.why) + s('상태와 기준일', [t.state, t.asOf].filter(Boolean).join(' · ')) : '<p>이 줄에는 적어 둔 근거가 없어요.</p>'}<p class="small">내 시트에서 지금 불러온 글이에요. 이 폰에 남기지 않아요.</p><button class="chip" id="wyBack">숫자로 돌아가기</button>`, () => on('wyBack', back));
  }
  // 받은 파일로 채우기(file-ui.js)가 쓰는 곳: 시트에 한 번에 저장하고 됐는지 돌려줌, 고친 기록의 한 묶음을 되돌림
  async function fill(x) {
    x = A.clean({ ...x, at: localDay() }); if (busy || !isSheet() || !canSave()) return { ok: false, err: '지금은 저장할 수 없어요.' }; const c = A.commit(toolRows, x, localDay()), ks = Object.keys(c.set); if (!ks.length) return { ok: true, id: null };
    c.say = Object.fromEntries(ks.map(k => [k, A.diff(k, c.was[k] || '', c.set[k]).map(dText).join(', ')])); await post({ act: 'save', ...c }, () => ''); const r = { ok: !msg.bad, err: msg.bad ? msg.t : '', id: msg.undo || null }; msg = null; return r;
  }
  const lastId = () => isOwn ? (ownLog()[0] || {}).id : info && info.log[0] ? info.log[0].id : null;
  async function back(id) { const l = isOwn ? ownLog() : info && info.log; if (!l || !l.some(b => String(b.id) === String(id))) return false; const c = isOwn ? A.ownBack(copy(), l, id, 'one') : A.goBack(toolRows, l, id, 'one'); if (!c || c.stuck.length) return false; await goBack(c); const ok = !(msg && msg.bad); msg = null; return ok; }
  function open(o) { msg = null; S = { q: '', open: [], from: (o && o.groups) || null }; ownView = 'all'; draw(true); if (o && o.y) { const b = document.querySelector('#own .pk-body'); if (b) b.scrollTop = o.y; } }
  let retY = 0; const leave = (k) => { const b = document.querySelector('#own .pk-body'); retY = b ? b.scrollTop : 0; openSay('mine', k, true); Q.ret = true; }, again = () => open({ y: retY });
  function draw(first) {
    if (ownView !== 'all') return; const { items: L, rest } = items(), live = L.filter(it => !offed(it)), off = L.filter(offed), ch = live.filter(edited), kpt = saved(), kTry = kpt.filter(z => z.try && z.x), kOff = kpt.filter(z => !z.x), adds = m.add.filter(x => x.on !== false), addOff = m.add.filter(x => x.on === false), a1 = res.summary.depletionAge, a0 = A.empty(m) ? a1 : ageOfM(A.clean(null)), nTry = ch.length + adds.length + kTry.length, nAll = nTry + off.length + kOff.length;
    const el0 = document.getElementById('own'), bd = el0.querySelector('.pk-body'), y = !first && bd ? bd.scrollTop : 0, G = groupsOf(), T = tally(), me = T.n - T.est - T.asm, ord = S.from ? [...G.filter(x => S.from.includes(x.k)), ...G.filter(x => !S.from.includes(x.k))] : G;
    const gHtml = ord.map(({ k, nm, e, l }) => `<section class="card al-g" data-gr="${k}"><h3><i aria-hidden="true">${e}</i>${nm}</h3>${l.map(it => it.kp ? keptHtml(it.kp) : it.f ? rowHtml(it) : factHtml(it)).join('')}</section>`).join(''), cc = calcRows();
    const el = full(`<div class="pk-head"><button class="pk-x" id="alX" aria-label="닫기">✕</button><b>${isSample ? '가짜 숫자' : '내 숫자'}</b><span></span></div><div class="pk-body al">
      <div class="al-two"><button class="al-add" id="alAdd"${isSample ? ' data-own="1"' : ''}><span aria-hidden="true">＋</span><b>${isSample ? '내 숫자 넣기' : '빠진 돈 넣기'}</b></button>${isSample && hasSrc ? '' : '<button class="al-add" data-fuhow="1"><span aria-hidden="true">📂</span><b>파일로 채우기</b></button>'}</div>
      ${msg ? `<div class="note ${msg.bad ? 'bad' : 'ok'} al-m" id="alMsg" role="status"><span>${msg.t}</span>${msg.undo ? '<button class="chip" id="alMsgU">되돌리기</button>' : ''}</div>` : ''}
      <div class="al-top"><span>${a0 !== a1 ? `지금 숫자로는 ${short(a0)}, 바꿔 보면` : '이 숫자로'} <em class="ez-k">가정</em></span><b class="num">${upTo(a1)}</b></div>
      <input class="al-q" id="alQ" type="search" autocomplete="off" placeholder="찾기: 생활비, 연금, 간병" aria-label="숫자 찾기" value="${esc(S.q)}"><div id="alF"></div><div id="alAll">
      ${nTry || canSave() && nAll ? `<div class="card al-t"><h3>해 보는 중 ${canSave() ? nAll : nTry}</h3>${adds.map(addHtml).join('')}${kTry.map(keptHtml).join('')}${ch.map(it => rowHtml(it, `처음에는 ${val(it)}`)).join('')}${canSave() && nAll > nTry ? `<p class="small">뺀 것 ${nAll - nTry}개는 맨 아래 「뺀 것」에 있어요.</p>` : ''}${canSave() ? `<button class="al-sv" id="alSaveAll">${svT()}${nAll > 1 ? `(${nAll}개 모두)` : ''}</button>` : ''}<button class="chip" id="alUndo">모두 처음으로 되돌리기</button></div>` : last ? '<button class="chip" id="alRe">방금 되돌린 것 다시 넣기</button>' : ''}
      <p class="al-h"><b>${isSample ? '지어낸 숫자' : '셈에 쓴 숫자'} ${T.n}칸이에요.</b> ${isSample ? '보기만 돼요.' : `${isOwn ? '내가 넣은 것' : '시트에서 온 것'} ${me}${T.est ? `, 앱이 어림한 것 ${T.est}` : ''}${T.asm ? `, 앱이 정한 가정 ${T.asm}` : ''}. 틀린 줄을 누르면 고쳐요.`}</p>${gHtml}
      ${cc.length ? `<section class="card al-g" data-gr="calc"><h3><i aria-hidden="true">🧮</i>이 숫자로 앱이 셈한 돈</h3>${cc.map(calcHtml).join('')}<p class="small">고치는 숫자가 아니에요. 위의 숫자가 바뀌면 함께 바뀌어요.</p></section>` : ''}
      ${isSample ? '' : `<div class="card al-t" id="alTop"><h3>결론을 많이 바꾸는 숫자</h3>${topHtml(L)}</div>`}
      ${logHtml()}
      ${off.length || addOff.length || kOff.length ? `<details class="card al-g" data-ag="off"${S.open.includes('off') ? ' open' : ''}><summary><span><i aria-hidden="true">🗂️</i>뺀 것</span><em>${off.length + addOff.length + kOff.length}</em></summary><p class="small">지워진 것이 아니에요. 누르면 다시 들어가요.</p>${off.map(it => `<button class="al-r" data-bk="${esc(it.id)}"><span><b>${esc(it.name)}</b><small>${esc(val(it))}</small></span><b>다시 넣기</b></button>`).join('')}${kOff.map(z => `<button class="al-r" data-kbk="${z.sid}"><span><b>${esc(A.label(z.was))}</b><small>${esc(addVal(z.was))}</small></span><b>다시 넣기</b></button>`).join('')}${addOff.map(x => `<button class="al-r" data-abk="${x.id}"><span><b>${esc(A.label(x))}</b><small>${esc(addVal(x))}</small></span><b>다시 넣기</b></button>`).join('')}</details>` : ''}
      ${rest.length ? `<details class="card al-g" data-ag="rest"${S.open.includes('rest') ? ' open' : ''}><summary><span><i aria-hidden="true">📎</i>셈에 안 쓰는 숫자</span><em>${rest.length}</em></summary><p class="small">시트에는 있지만 결론에는 안 들어가요.</p>${rest.map(r => `<div class="al-r"><span><b>${esc(r.name)}</b></span><b class="num">${/^https?:/.test(r.value) ? '주소' : esc(/^\d{4}-\d\d-\d\d$/.test(r.value) ? dateT(r.value) : r.value.split(';').map(x => { const [q, v] = x.split(':'); return v && Number(v) > 0 && Number(v) <= 1 ? `${q} ${p10(Number(v))}` : x; }).join(', '))}</b></div>`).join('')}</details>` : ''}
      ${isSample ? '' : `<div class="card al-t" id="alWay"><h3>다르게 고치기</h3><button class="al-r" id="alSay"><span><b>💬 문장으로 보고 고치기</b><small>「나는 75년생이고…」처럼 한 줄씩 읽으며 고쳐요</small></span><i aria-hidden="true"></i></button><button class="al-r" id="alHub"><span><b>✏️ 연습으로 바꿔 보기</b><small>늦게 그만두기, 작은 집으로 옮기기처럼 골라 봐요. 저장은 안 돼요</small></span><i aria-hidden="true"></i></button></div>`}
      ${isSample ? '' : `<p class="small al-end">${canSave() ? `「해 보기」는 셈만 해 봐요. 「${PL()}에 저장」을 눌러야 진짜 숫자가 바뀌어요.` : `여기서는 해 보기만 돼요. ${isSheet() ? '시트에 저장하려면 컴퓨터에서 시트 프로그램을 새 판으로 바꿔야 해요.' : ''}`}</p>`}</div></div>`);
    const b2 = el.querySelector('.pk-body'); if (y) b2.scrollTop = y; bind(el); FileUI.bind(); if (S.q) find(); if (S.open.includes('log')) pullLog(); if (!isSample) startTop(L);
  }
  const all$ = (el, q, f) => el.querySelectorAll(q).forEach(b => b.onclick = () => f(b.dataset));
  function bindRows(el) {
    all$(el, '[data-al]', d => edit(d.al)); all$(el, '[data-cell]', d => leave(d.cell)); all$(el, '[data-estk]', d => d.estk in SAY_OF ? leave(SAY_OF[d.estk]) : editEst(d.estk)); all$(el, '[data-cc]', d => { closeFull(); openPart(d.cc); }); all$(el, '[data-ad]', d => form({ ...m.add.find(x => x.id === Number(d.ad)) })); all$(el, '[data-kd]', d => form(fresh(d.kd))); all$(el, '[data-kp]', d => { const z = saved().find(q => q.sid === d.kp); if (z) form({ ...(z.x || z.was) }, z); }); all$(el, '[data-lg]', d => logSheet(d.lg));
    all$(el, '[data-kbk]', d => { const al = { ...m.alt }; delete al[d.kbk]; put({ ...m, alt: al }); });
    all$(el, '[data-bk]', d => put({ ...m, off: m.off.filter(k => k !== d.bk) })); all$(el, '[data-abk]', d => put({ ...m, add: m.add.map(x => x.id === Number(d.abk) ? { ...x, on: true } : x) }));
  }
  function bind(el) {
    bindRows(el); on('alX', closeFull); on('alSay', () => isOwn ? openMine() : openSheetSay()); on('alHub', () => { closeFull(); openPick('hub'); }); on('alSaveAll', () => commit({ ...m, add: m.add.filter(x => x.on !== false) })); on('alMsgU', () => logSheet(msg.undo)); on('alUndo', () => { const u = m; put(A.clean(null)); last = u; draw(); }); on('alRe', () => { const u = last; put(u); }); on('alAdd', () => { if (isSample) { closeFull(); return hasSrc ? srcSheet() : openNotice(); } kinds(); });
    el.querySelectorAll('[data-ag]').forEach(x => x.addEventListener('toggle', () => { S.open = [...el.querySelectorAll('[data-ag]')].filter(z => z.open).map(z => z.dataset.ag); if (x.dataset.ag === 'log' && x.open) pullLog(); }));
    const q = document.getElementById('alQ'); q.oninput = () => { S.q = q.value.slice(0, 20); find(); };
  }
  function find() {
    const q = S.q.replace(/\s/g, ''), f = document.getElementById('alF'), all = document.getElementById('alAll'); all.classList.toggle('hidden', !!q); if (!q) { f.innerHTML = ''; return; } const hit = (t) => t.replace(/\s/g, '').includes(q), g = (it) => A.GROUP[it.g][0];
    const l = items().items.filter(it => !offed(it) && (hit(it.name) || hit(g(it)))), ad = m.add.filter(x => x.on !== false && hit(A.label(x))), sv = saved().filter(z => z.x && hit(A.label(z.x))), fx = facts(items().items).filter(x => hit(x.name) || hit(A.GROUP[x.g][0])), cr = calcRows().filter(x => hit(x.n)), ks = isSample ? [] : Object.entries(A.KIND).filter(([, K]) => hit(K.name) || hit(K.say));
    f.innerHTML = `<div class="card al-t">${ad.map(addHtml).join('')}${sv.map(keptHtml).join('')}${l.map(it => rowHtml(it)).join('')}${fx.map(factHtml).join('')}${cr.map(calcHtml).join('')}${ks.map(([k, K]) => `<button class="al-r" data-kd="${k}"><span><b>${K.e} ${K.name} 넣기</b><small>${K.say}</small></span><b>＋</b></button>`).join('')}${ad.length + sv.length + l.length + ks.length + fx.length + cr.length ? '' : `<p>「${esc(S.q)}」${eul(S.q)} 못 찾았어요. 다른 말로 찾아보세요.</p>`}</div>`; bindRows(f);
  }
  // 바꾼 것을 넣고 처음부터 다시 셈함
  function put(x, drop) { last = null; msg = null; m = A.clean({ ...x, at: localDay() }); save(); if (drop && drop.some(k => k in picks)) { const q = { ...picks }; drop.forEach(k => delete q[k]); picks = q; savePicks(); } undone = null; selectedYear = undefined; taxY = null; calYear = null; planSel = null; recompute(); renderAll(); draw(); }

  // ---------- 결론을 많이 바꾸는 숫자: 하나씩 20%나 2년을 움직여 다시 셈함(화면이 멈추지 않게 조금씩) ----------
  function topHtml(L) { if (!top.list) return '<p class="small" id="alWait" role="status">하나씩 바꿔 가며 셈하는 중이에요…</p>'; const by = Object.fromEntries(L.map(it => [it.id, it])), l = top.list.filter(x => by[x.id] && !offed(by[x.id])).slice(0, 5); return l.length ? l.map(x => rowHtml(by[x.id], x.say)).join('') : '<p class="small">어느 숫자를 조금 바꿔도 결론이 한 살 안에서만 움직여요.</p>'; }
  function startTop(L) {
    const k = JSON.stringify([key(), m, picks, tries, isOwn ? [own, keep()] : (toolRows || []).map(r => r.value), localDay()]); if (top.key === k && top.list) return; if (top.job === k) return; top = { key: k, list: null, job: k }; const w = document.getElementById('alTop'); if (w) w.innerHTML = `<h3>결론을 많이 바꾸는 숫자</h3>${topHtml(L)}`;
    const now = res.summary.depletionAge ?? hz() + 1, q = L.filter(it => !offed(it) && !twin(it)).flatMap(it => A.probes(cur(it)).map(p => [it, p])), best = {};
    const go = () => { if (top.job !== k) return; if (ownView !== 'all') { top.job = ''; return; } const t = Date.now(); while (q.length && Date.now() - t < 40) { const [it, [f, v, say]] = q.shift(); let d; try { d = ageOfM({ ...m, set: { ...m.set, [f]: v }, ...(f in m.set ? {} : { still: f }) }); } catch (e) { continue; } const g = Math.abs((d ?? hz() + 1) - now); if (g && (!best[it.id] || g > best[it.id].g)) best[it.id] = { id: it.id, g, say: `${say} ${short(d)}` }; }
      if (q.length) return setTimeout(go, 0); top.list = Object.values(best).sort((a, b) => b.g - a.g); top.job = ''; const w2 = document.getElementById('alTop'); if (w2) { w2.innerHTML = `<h3>결론을 많이 바꾸는 숫자</h3>${topHtml(items().items)}`; bindRows(w2); } }; setTimeout(go, 0);
  }

  // ---------- 숫자 하나 바꿔 보기 ----------
  const GO = { quit: () => openPick('one', 'quit'), np: () => openPick('one', 'np'), infl: inflSheet };
  const bindWhy = (d, name, back) => d.querySelectorAll('[data-wy]').forEach(b => b.onclick = () => whySheet(b.dataset.wy, name, back));
  const stepper = (i, txt, lo, hi, tapOk, sub = '') => `<div class="ow-big"><button data-st="${i}" data-d="-1" data-p="${sub}" aria-label="줄이기" ${lo ? 'disabled' : ''}>−</button>${tapOk ? Num.tap(`data-tp="${i}"`, txt) : `<b class="num" aria-live="polite">${txt}</b>`}<button data-st="${i}" data-d="1" data-p="${sub}" aria-label="늘리기" ${hi ? 'disabled' : ''}>＋</button></div>`;
  const money = (t) => ['won', 'mon', 'yr'].includes(t);
  function ctl(f, i) { if (f.t !== 'date') return stepper(i, fmt(f), f.v <= f.lo, f.v >= f.hi, money(f.t)); const q = String(f.v).split('-').map(Number), W = ['년', '월', '일']; return `<div class="al-d">${q.map((v, j) => `<div><button data-st="${i}" data-d="1" data-p="${j}" aria-label="${W[j]} 늘리기">＋</button><b class="num">${v}${W[j]}</b><button data-st="${i}" data-d="-1" data-p="${j}" aria-label="${W[j]} 줄이기">−</button></div>`).join('')}</div>`; }
  function step(f, up, part, fine) {
    if (money(f.t)) return Num.move(f.t === 'mon' ? f.v < 5e5 ? 1e4 : 5e4 : f.t === 'yr' ? 1e5 : 1e6, f.v, up, f.lo, f.hi); if (f.t === 'pct') { const s = fine ? 0.005 : f.hi <= 0.3 ? 0.005 : 0.05; return Math.max(f.lo, Math.min(f.hi, Math.round((f.v + (up ? s : -s)) * 1e4) / 1e4)); } if (f.t !== 'date') return Math.max(f.lo, Math.min(f.hi, f.v + (up ? 1 : -1)));
    const q = String(f.v).split('-').map(Number), s = up ? 1 : -1; if (part === '0') q[0] = Math.max(1930, Math.min(2100, q[0] + s)); if (part === '1') q[1] = (q[1] - 1 + s + 12) % 12 + 1; const last = new Date(Date.UTC(q[0], q[1] || 1, 0)).getUTCDate(); if (part === '2') q[2] = (q[2] - 1 + s + last) % last + 1; if (q[2]) q[2] = Math.min(q[2], last); return q.map((x, i) => i ? String(x).padStart(2, '0') : x).join('-');
  }
  // 나이가 그대로면 남는 돈을, 일하는 동안 모자라는 해가 있으면 얼마가 모자라는지를 함께 말함(27.01.02)
  function outBox(x, drop) {
    let d, r = null; const now = res.summary.depletionAge; try { if (typeof x === 'function') d = x(); else { const q = { ...picks }; (drop || []).forEach(k => delete q[k]); r = resOfM(x, q); d = r.summary.depletionAge; } } catch (e) { return '<div class="ez-out"><small>이 값으로는 셈하지 못했어요</small></div>'; }
    const s = r && d === now ? sameSay(res, r) : '', dr = r && d !== null ? r.rows.find(x => x.year === r.summary.depletionYear && x.wage > 0 && x.end <= -1e4) : null; return `<div class="ez-out" aria-live="polite"><span>${typeof x === 'function' ? drop : '이렇게 하면'} <em class="ez-k">가정</em></span><b class="big num">${short(now)} → ${short(d)}</b><small>${d === now ? `돈이 떨어지는 나이는 그대로예요${s ? `.<br><b>${s}</b>` : ''}` : (d ?? hz() + 1) > (now ?? hz() + 1) ? '더 오래 써요' : '더 일찍 떨어져요'}${dr ? `.<br><b>${dr.year}년에 ${man(Math.round(-dr.end / 1e5) * 1e5)}이 ${d === now || (d ?? 0) > (now ?? 999) ? '아직 ' : ''}모자라요</b>` : ''}</small></div>`;
  }
  function edit(id, real) {   // real: 해 보기 없이 적어 둔 값만 고침(그만두는 날처럼 해 보는 화면이 따로 있는 칸)
    const it0 = items().items.find(x => x.id === id); if (!it0) return; if (it0.view) return sheet(it0.name, `<p>지금은 가짜 숫자라 보기만 돼요. 내 숫자를 넣으면 바꿔 볼 수 있어요.</p>`); const it = cur(it0), v = Object.fromEntries(it.f.map(f => [f.k, f.v])); let sure = false;
    if (it0.go && !real) return sheet(it0.name, `<div class="ow-say"><b class="num">${esc(val(it))}</b><span>${badge(twin(it0) ? 'try' : it.src)}</span></div><p>${it0.go === 'quit' ? '이날이 바뀌면 월급, 퇴직금, 국민연금이 함께 바뀌어요. 그래서 따로 만든 화면에서 바꿔 봐요.' : it0.go === 'np' ? '일찍 받으면 줄고, 늦게 받으면 늘어요. 그 비율까지 셈하는 화면에서 바꿔 봐요.' : '물가가 바뀌면 생활비와 연금이 함께 바뀌어요. 따로 만든 화면에서 바꿔 봐요.'}</p><button class="primary ow-c" id="alGo">바꿔 보러 가기</button>${isSheet() && canSave() ? '<button class="al-no" id="alReal">시트에 적힌 날이 틀렸어요, 고치기</button>' : ''}${whyBtn(it0.id.split('|')[0])}`, (d) => { bindWhy(d, it0.name, () => edit(id)); on('alReal', () => edit(id, true)); on('alGo', () => { closeSheet(); closeFull(); GO[it0.go](); }); });
    const drop = it0.pick ? { hpAge: ['hpOn', 'hpAge'] }[it0.pick] || [it0.pick] : [], next = () => { const s = { ...m.set }; it0.f.forEach(f => { if (v[f.k] === f.v) delete s[f.k]; else s[f.k] = v[f.k]; }); return { ...m, at: localDay(), set: s, off: m.off.filter(k => k !== id) }; };
    const mine = () => only({ set: Object.fromEntries(it0.f.filter(f => v[f.k] !== f.v).map(f => [f.k, v[f.k]])) });
    const RM = { off: ['빼 보기', '이 돈이 없는 것으로 셈해요'], row: ['빼 보기', '이 돈이 없는 것으로 셈해요'], zero: ['빼 보기', '이 돈이 없는 것으로 셈해요'], est: ['어림으로 돌리기', '앱이 어림한 값으로 셈해요'] };
    const pane = () => {
      const now = { ...it, f: it.f.map(f => ({ ...f, v: v[f.k] })) }, same = it.f.every(f => v[f.k] === f.v), mon = it0.mon, fk = it0.f[0].k, o = A.odd(it0, v), rm = Array.isArray(it.rm) ? ['앱의 가정으로 돌리기', '앱이 정한 값으로 셈해요'] : it0.mon && it.rm ? ['지금만큼 쓰는 것으로 두기', '적은 생활비 그대로 셈해요'] : RM[it.rm], ed = edited(it0);
      sheet(`${esc(it.name)} ${real || isOwn ? '고치기' : '바꿔 보기'}`, `<p class="small">${badge(ed ? 'try' : it.src)} ${ed ? `처음에는 ${esc(val(it0))}` : it.src === 'est' ? esc(it.how || '앱이 어림한 값이에요') : it.asOf ? `${dot(it.asOf)} 기준` : ''}</p>${twin(it0) ? '<p class="note warn">「내 상황 바꾸기」에서 바꿔 본 값이 있어요. 여기서 바꾸면 그 값은 빠져요.</p>' : ''}
        <div class="ow-ed">${now.f.map((f, i) => `${f.l ? `<h3>${esc(f.l)}</h3>` : ''}${ctl(f, i)}`).join('')}${mon ? `<p class="small" style="text-align:center">지금 돈으로 한 달 ${man(mon * v[fk])}이에요. 지금은 한 달 ${man(mon)}을 써요</p><div class="sy-k sy-k2" role="group"><button data-pw="pct">%로 적기</button><button data-pw="won">금액으로 적기</button></div>` : ''}${now.f.some(f => money(f.t)) ? '<p class="small" style="text-align:center">금액을 누르면 숫자를 바로 적을 수 있어요</p>' : ''}</div>${same ? '' : outBox(next(), drop)}${o ? `<p class="note warn" id="alOdd">${o}</p>` : ''}
        ${real ? it0.go === 'quit' ? '<p class="note">월급이 끝나는 해와 퇴직금은 따로 적혀 있어요. 함께 맞는지 봐 주세요.</p>' : '<p class="note">받는 때가 바뀌면 한 달 금액도 달라져요. 「국민연금 한 달 금액」도 함께 봐 주세요.</p>' : isOwn ? `<button class="primary ow-c" id="alSave" ${same ? 'disabled' : ''}>${o && sure ? '맞아요, ' : ''}${svT()}</button><button class="al-sv" id="alTry" ${same ? 'disabled' : ''}>${o && sure ? '맞아요, 저장하지 않고 해 보기' : '저장하지 않고 해 보기'}</button>` : `<button class="primary ow-c" id="alTry" ${same ? 'disabled' : ''}>${o && sure ? '맞아요, 이대로 해 보기' : '해 보기'}</button>`}${canSave() ? `${isOwn ? '' : `<button class="al-sv" id="alSave" ${same ? 'disabled' : ''}>${o && sure ? '맞아요, ' : ''}${svT()}</button>`}<p class="small" style="text-align:center">저장해야 진짜 숫자가 바뀌어요. 저장해도 되돌릴 수 있어요</p>` : '<p class="small" style="text-align:center">진짜 숫자는 안 바뀌어요</p>'}${isSheet() ? whyBtn(it0.id.split('|')[0]) : ''}
        <div class="chips">${ed ? '<button class="chip" id="alBack">처음 값으로</button>' : ''}${rm && !real ? `<button class="chip" id="alOff">${rm[0]}</button>` : ''}</div>`, (d) => {
        bindWhy(d, it0.name, () => edit(id, real)); on('alSave', () => { if (o && !sure) { sure = true; return pane(); } try { build(next()); } catch (e) { return; } commit(mine(), drop); });
        d.querySelectorAll('[data-st]').forEach(b => b.onclick = () => { const f = now.f[Number(b.dataset.st)]; v[f.k] = step(f, b.dataset.d === '1', b.dataset.p, it.fine); sure = false; pane(); });
        d.querySelectorAll('[data-pw]').forEach(b => b.onclick = () => { const pct = b.dataset.pw === 'pct', put1 = (x) => { v[fk] = Math.round(x * 1e4) / 1e4; sure = false; pane(); }; Num.open({ t: it.name.replace(/\(.*$/, ''), sub: `지금은 한 달 ${man(mon)}이에요. 요즘 물건값으로 적어요.`, v: pct ? Math.round(v[fk] * 100) : Math.round(mon * v[fk]), ...(pct ? { pct: true, lo: 10, hi: 300, say: (n) => `한 달 ${man(mon * n / 100)}` } : { lo: Math.round(mon * .1), hi: mon * 3 }), done: (n) => put1(pct ? n / 100 : n / mon) }); });
        Num.wire(d, '[data-tp]', b => { const f = now.f[Number(b.dataset.tp)]; Num.open({ t: f.l || it.name, v: f.v, lo: f.lo, hi: f.hi, done: (n) => { v[f.k] = n; sure = false; pane(); } }); });
        on('alTry', () => { if (o && !sure) { sure = true; return pane(); } try { build(next()); } catch (e) { return; } closeSheet(); put(next(), drop); }); on('alBack', () => { const s = { ...m.set }; it0.f.forEach(f => delete s[f.k]); closeSheet(); put({ ...m, set: s }); });
        on('alOff', () => sheet(`${rm[0]}: ${esc(it.name)}`, `<p>${rm[1]}. 아래 「뺀 것」에서 언제든 다시 넣어요.</p>${outBox({ ...m, off: [...m.off, id] }, drop)}<button class="primary ow-c" id="alOffGo">${rm[0]}</button>${canSave() ? `<button class="al-sv" id="alOffSv">${isOwn ? '📱' : '📄'} ${PL()}에서도 ${/^빼/.test(rm[0]) ? '빼기' : '바꾸기'}</button><p class="small" style="text-align:center">${isOwn ? '' : '시트의 줄과 글은 남아요. '}「고친 기록」에서 되돌려요</p>` : ''}`, () => { on('alOffSv', () => commit(only({ off: [id] }), drop)); on('alOffGo', () => { closeSheet(); put({ ...m, off: [...m.off, id] }, drop); }); }));
      });
    }; pane();
  }

  // ---------- 빠진 돈 넣기 ----------
  function kinds() { sheet('어떤 돈이 빠졌나요?', `<div class="al-k">${Object.entries(A.KIND).filter(([k]) => k !== 'wage' || Object.keys(base0.wageNet || {}).some(y => Number(y) > Y())).map(([k, K]) => `<button data-kd="${k}"><i aria-hidden="true">${K.e}</i><b>${K.name}</b><small>${K.say}</small></button>`).join('')}</div>`, (d) => all$(d, '[data-kd]', x => form(fresh(x.kd)))); }
  const by = () => Number(String(base0.birth).slice(0, 4)), spBy = () => Number(String(base0.spouseBirth || base0.birth).slice(0, 4)), quitY = () => Number(String(base0.retire.final.date).slice(0, 4)), hasTwo = () => base0.src === 'sheet' ? !!(base0.spouseBirth || base0.spouseNp || base0.spouseInsuredUntil) : !!base0.spouse && base0.spouse !== 'none';
  function fresh(k) { const K = A.KIND[k], t = K.t[0], F0 = Math.max(Y() + 1, quitY() + 1), x = { id: 0, k, t, amt: 0, from: null, to: null, idx: ['mon', 'every'].includes(t) || k === 'wage' && !!base0.wageIndexed }; if (K.who) x.who = null; if (K.own) x.name = ''; if (k === 'ins') x.from = F0; if (t === 'every') x.step = null; if (t === 'save') x.acc = 'cash'; return x; }
  const NAMES = { one: ['자녀 결혼', '이사', '빚 갚기', '큰 병원비'], etc: ['부모님 용돈', '병원비', '모임과 취미', '경조사비'], inc: ['자녀가 주는 용돈', '양육비', '보훈 급여', '보험금'] };
  const HINT = { ins: '보험사 앱이나 고지서에 나온 한 달 보험료를 적어요. 나이마다 얼마인지 공식 평균을 못 찾아서, 모르는 금액은 비워 뒀어요.', wage: '세금을 떼고 통장에 들어오는 한 달 월급이에요. 퇴직금은 그대로 두고 셈해요.', inc: '월세, 가게에서 버는 돈, 연금보험은 세금이 달라져요. 그런 돈은 「내 숫자」의 「집, 땅, 다른 연금」에 넣어야 세금까지 셈해요.', save: '이미 넣은 돈과 겹치지 않는 통장만 적어요.', trip: '한 번 갈 때 드는 돈을 모두 더해요.', car: '타던 차를 판 돈은 빼고 적어요.', fix: '도배나 보일러처럼 몇 해마다 드는 돈이에요.', kid: '끝나는 해까지만 나가요.' };
  // z: 이미 저장된 돈이면 {sid, was, x}
  function form(x0, z0) {
    D = { ...x0 }; const K = A.KIND[D.k], isNew = !D.id && !z0, sid = z0 && z0.sid, altOf = (v) => { const al = { ...m.alt }; if (v && JSON.stringify(v) === JSON.stringify(A.cleanAdd({ ...z0.was }))) delete al[sid]; else al[sid] = v; return al; }; let sure = false, dunno = !!D.est, two = !!D.y2;
    const chip = (at, v, on_, l) => `<button class="chip" data-ch="${at}" data-v='${esc(JSON.stringify(v))}' aria-pressed="${on_}">${l}</button>`, segm = (at, list, v) => `<div class="pk-seg" role="group">${list.map(([a, l]) => `<button data-ch="${at}" data-v='${esc(JSON.stringify(a))}' aria-pressed="${v === a}">${l}</button>`).join('')}</div>`;
    const bornOf = () => D.who === 'sp' ? spBy() : by(), self = () => D.who === 'me' || D.who === 'sp', mon = () => ['mon', 'in', 'wage'].includes(D.t);
    const whenT = (y) => y === null ? '골라 주세요' : self() ? `${y - bornOf()}세(${y}년)` : `${y}년(내 나이 ${y - by()}세)`;
    const go = () => {
      const need = !D.amt ? '금액을 적어요' : K.who && !D.who ? '누구를 돌보는지 골라요' : D.t !== 'save' && !D.from ? '언제인지 골라요' : D.t === 'every' && !D.step ? '몇 년마다인지 골라요' : '', ok = !need, y = Y(), P0 = profile, isPar = K.who && !self(), eq = (a, b) => a === b;
      const c = ok ? A.cleanAdd({ ...D, id: D.id || 1, ...(sid && D.amt !== z0.was.amt ? { base: y } : {}) }) : null, next = c ? sid ? { ...m, alt: altOf(c) } : { ...m, add: isNew ? [...m.add, { ...c, id: Math.max(0, ...m.add.map(z => z.id)) + 1 }] : m.add.map(z => z.id === D.id ? c : z) } : null, dup = c ? A.overlap(m, { ...c, id: sid || D.id || -1 }, { picks, ans: isOwn ? own.a : null, profile: base0, kept: saved().filter(q => q.x).map(q => ({ ...q.x, id: q.sid })) }) : '', est = dunno && D.k === 'care' ? A.estCare(D.est || 'home') : null;
      const starts = K.who ? self() ? [75, 80, 85, 90].map(a => bornOf() + a).filter(z => z > y) : [y, y + 3, y + 5, y + 10] : D.t === 'wage' ? [1, 2, 3, 5].map(a => y + a).filter(z => z <= quitY()) : D.k === 'ins' ? [quitY() + 1] : [y + 1, y + 3, y + 5, y + 10], sl = (z) => self() ? `${z - bornOf()}세` : z === y ? '올해' : D.k === 'ins' ? '퇴직 다음 해' : `${z - y}년 뒤`;
      const span = D.to && D.from ? D.to - D.from + 1 : null, amtW = D.t === 'mon' || D.t === 'in' ? '한 달에 얼마예요?' : D.t === 'wage' ? '그때 한 달 월급은 얼마예요?' : D.t === 'every' ? '한 번에 얼마예요?' : D.t === 'save' ? '얼마 있어요?' : '얼마예요?';
      sheet(`${K.e} ${K.name}`, `${K.own ? `<h3>무슨 돈이에요?</h3><input class="al-q" id="afN" maxlength="14" autocomplete="off" placeholder="이름을 적어요" aria-label="돈의 이름" value="${esc(D.name)}"><div class="chips">${NAMES[D.k].map(z => chip('name', z, D.name === z, z)).join('')}</div>` : ''}
        ${K.t.length > 1 ? segm('t', K.t.map(z => [z, { mon: '다달이', once: '한 번', every: '몇 해마다', in: '다달이', in1: '한 번' }[z]]), D.t) : ''}
        ${K.who ? `<h3>누구를 돌보나요?</h3><div class="ow-g" style="--n:2">${Object.entries(A.WHO).filter(([w]) => hasTwo() || w === 'mine' || w === 'me').map(([w, l]) => `<button data-ch="who" data-v='"${w}"' aria-pressed="${D.who === w}">${l}</button>`).join('')}</div><p class="small">나이 들어 드는 병원비도 여기에 넣어요. 여러 분이면 한 분씩 따로 넣어요.</p>` : ''}
        <h3>${amtW}</h3>${stepper('amt', D.amt ? (mon() ? '월 ' : '') + (mon() ? man(D.amt) : eokMan(D.amt)) : '눌러서 적기', !D.amt, false, true)}
        ${D.k === 'care' ? dunno ? `<div class="al-e">${segm('est', Object.entries(A.CARE), D.est || 'home')}<p><em class="ow-b est">어림</em> 한 달 ${man(est.won)}쯤이에요. ${esc(est.source)}, ${esc(est.year)}. ${D.est === 'priv' ? '27년부터 일부 요양병원의 간병비를 나라가 덜어 주는 계획이 있어요. 아직 정해지지 않아서 안 넣었어요.' : '밥값처럼 보험이 안 되는 돈까지 더한 금액이에요.'}</p><p>기간은 평균 ${est.months}개월이라 ${est.years}년으로 넣었어요. ${esc(est.mSource)}, 16년에 돌아가신 65세 이상을 본 값이에요. 언제 시작할지는 통계로 알 수 없어서 비워 뒀어요.</p></div>` : '<button class="al-no" id="afNo">얼마인지 몰라요</button>' : HINT[D.k] ? `<p class="small">${HINT[D.k]}</p>` : ''}
        ${D.t === 'save' ? `<h3>어떤 통장이에요?</h3>${segm('acc', Object.entries(A.ACC), D.acc)}` : `<h3>${D.t === 'once' || D.t === 'in1' ? '언제예요?' : D.t === 'every' ? '처음은 언제예요?' : '언제부터예요?'}</h3>${D.from ? stepper('from', whenT(D.from), D.from <= y, D.from >= by() + 100) : ''}<div class="chips">${starts.map(z => chip('from', z, D.from === z, sl(z))).join('')}</div>`}
        ${D.t === 'every' ? `<h3>몇 년마다예요?</h3><div class="chips">${(D.k === 'car' ? [5, 7, 10, 15] : D.k === 'fix' ? [5, 10, 15, 20] : [1, 2, 3, 5]).map(z => chip('step', z, D.step === z, z === 1 ? '해마다' : `${z}년`)).join('')}</div>` : ''}
        ${['mon', 'in', 'every'].includes(D.t) && D.from ? `<h3>언제까지예요?</h3>${D.to ? stepper('to', D.t === 'every' ? `${D.to}년까지` : `${span}년(${D.to}년까지)`, D.to <= D.from, D.to >= by() + 100) : ''}<div class="chips">${(D.t === 'every' ? [[by() + 75, '75세까지'], [by() + 80, '80세까지']].filter(z => z[0] > D.from) : [[D.from + 1, '2년'], [D.from + 2, '3년'], [D.from + 4, '5년'], [D.from + 9, '10년']]).map(([z, l]) => chip('to', z, D.to === z, l)).join('')}${chip('to', null, !D.to, '평생')}</div>` : ''}
        ${(D.t === 'mon' || D.t === 'in') && D.from && D.k !== 'care' ? two ? `<h3>금액이 바뀌는 해</h3>${stepper('y2', whenT(D.y2), D.y2 <= D.from + 1, D.to ? D.y2 >= D.to : D.y2 >= by() + 100)}<h3>그때부터 한 달에</h3>${stepper('amt2', `월 ${man(D.amt2)}`, !D.amt2, false, true)}<button class="al-no" id="afOne">금액은 안 바뀌어요</button>` : '<button class="al-no" id="afTwo">중간에 금액이 바뀌어요</button>' : ''}
        ${D.t === 'save' || !D.from ? '' : `<h3>물가가 오르면요?</h3>${segm('idx', [[true, '같이 올라요'], [false, '적은 금액 그대로']], !!D.idx)}`}
        ${next ? outBox(next) : `<p class="note">${need}. 그러면 결론이 어떻게 바뀌는지 보여 줘요.</p>`}${dup ? `<p class="note warn">${esc(dup)}</p>` : ''}
        ${isOwn ? `<button class="primary ow-c" id="afSave" ${ok ? '' : 'disabled'}>${dup ? '다른 돈이에요, ' : ''}${svT()}</button><button class="al-sv" id="afOk" ${ok ? '' : 'disabled'}>${dup ? '다른 돈이에요, ' : ''}저장하지 않고 ${isNew ? '넣어' : '해'} 보기</button>` : `<button class="primary ow-c" id="afOk" ${ok ? '' : 'disabled'}>${dup ? '다른 돈이에요, 넣어 보기' : isNew ? '넣어 보기' : sid ? '해 보기' : '이렇게 바꾸기'}</button>`}${canSave() ? `${isOwn ? '' : `<button class="al-sv" id="afSave" ${ok ? '' : 'disabled'}>${dup ? '다른 돈이에요, ' : ''}${svT()}</button>`}<p class="small" style="text-align:center">저장해야 진짜 숫자가 돼요. 저장해도 되돌릴 수 있어요</p>` : '<p class="small" style="text-align:center">해 보는 값이에요. 이 폰에만 있어요</p>'}${isNew ? '' : `<div class="chips"><button class="chip" id="afDel">${sid ? '빼 보기' : '이 돈 빼기'}</button>${sid && canSave() ? `<button class="chip" id="afDelSv">${PL()}에서 빼기</button>` : ''}</div>`}${sid && isSheet() ? whyBtn(sid) : ''}`, (d) => {
        const fix = () => { if (D.to && D.to < D.from) D.to = D.from; if (D.y2 && D.y2 <= D.from) D.y2 = D.from + 1; if (D.to && D.y2 > D.to) { two = false; delete D.y2; delete D.amt2; } sure = false; };
        all$(d, '[data-ch]', z => { const v = JSON.parse(z.v), k = z.ch, len = D.to && D.from ? D.to - D.from : null; if (k === 'est') { D.est = v; const e = A.estCare(v); D.amt = e.won; } else if (k === 't') { D = { ...fresh(D.k), name: D.name, amt: D.amt, t: v, idx: ['mon', 'every'].includes(v), step: v === 'every' ? null : undefined, from: D.from }; two = false; } else { D[k] = v; if (k === 'from' && len !== null) D.to = v + len; if (k === 'who' && D.from && self()) D.from = null, D.to = null; if (k === 'from' && dunno && !D.to) D.to = v + A.estCare(D.est || 'home').years - 1; } fix(); go(); });
        d.querySelectorAll('[data-st]').forEach(b => b.onclick = () => { const k = b.dataset.st, up = b.dataset.d === '1'; if (k === 'amt' || k === 'amt2') { D[k] = Num.move(mon() ? D[k] < 5e5 ? 1e4 : 5e4 : 1e6, D[k] || 0, up, 0, mon() ? Num.MON : Num.BAL); if (k === 'amt') delete D.est, dunno = false; } else { D[k] += up ? 1 : -1; if (k === 'from' && D.to) D.to += up ? 1 : -1; } fix(); go(); });
        Num.wire(d, '[data-tp]', b => { const k = b.dataset.tp; Num.open({ t: k === 'amt' ? amtW : '그때부터 한 달에 얼마예요?', v: D[k] || 0, lo: 0, hi: mon() ? Num.MON : Num.BAL, done: (n) => { D[k] = n; if (k === 'amt') { delete D.est; dunno = false; } fix(); go(); } }); });
        const nm = document.getElementById('afN'); if (nm) nm.oninput = () => { D.name = nm.value; };
        on('afNo', () => { dunno = true; D.est = 'home'; const e = A.estCare('home'); D.amt = e.won; if (D.from) D.to = D.from + e.years - 1; go(); }); on('afTwo', () => { two = true; D.y2 = D.from + 5; if (D.to) D.y2 = Math.min(D.y2, D.to); if (D.y2 <= D.from) { two = false; delete D.y2; } else D.amt2 = D.amt; go(); }); on('afOne', () => { two = false; delete D.y2; delete D.amt2; go(); });
        if (sid) bindWhy(d, A.label(z0.was), () => form(x0, z0)); on('afSave', () => { if (!c) return; if (ownView !== 'all') ownView = 'all'; commit(only(sid ? { alt: { [sid]: c } } : { add: [{ ...c, id: D.id || 999999 }] })); }); on('afDelSv', () => commit(only({ alt: { [sid]: null } })));
        on('afOk', () => { const z = A.cleanAdd({ ...D, id: D.id || 1 }); if (!z) return; if (sid) { closeSheet(); return put(next); } z.id = isNew ? Math.max(0, ...m.add.map(q => q.id)) + 1 : D.id; closeSheet(); if (ownView !== 'all') { ownView = 'all'; } put({ ...m, add: isNew ? [...m.add, z] : m.add.map(q => q.id === z.id ? z : q) }); });
        on('afDel', () => { closeSheet(); if (sid) return put({ ...m, alt: { ...m.alt, [sid]: null } }); put({ ...m, add: m.add.map(q => q.id === D.id ? { ...q, on: false } : q) }); });
      });
    }; go();
  }
  return { add: (k) => { open(); form({ ...fresh(k), ...(k === 'care' ? { who: 'me' } : {}) }); }, fill, back, lastId, canSave, kept, track, tally, again, kept1: () => saved().filter(z => z.x), label: (x) => A.label(x), money: (x) => addAmt(x), when: (x) => addWhen(x), keptForm: (sid) => { const z = saved().find(q => q.sid === sid); if (z) { open(); form({ ...(z.x || z.was) }, z); } }, sameSay, keepGet: () => A.noKeep(keep()) ? null : keep(), keepPut: (x) => { kp = A.cleanKeep(x); saveKeep(); snap = null; }, keepDrop: (ks) => { const k = keep(); if (!ks.some(x => x in k.set)) return; kp = { ...k, set: Object.fromEntries(Object.entries(k.set).filter(([x]) => !ks.includes(x))) }; saveKeep(); snap = null; }, edit, load, save, base, ans, fromOwn, fromRows, realChanged, names, open, count: () => A.empty(m) ? 0 : names().length, get: () => A.empty(m) ? null : m, put: (x) => { m = A.clean(x); save(); }, GROUPS: (k) => A.CARD[k] };
})();
