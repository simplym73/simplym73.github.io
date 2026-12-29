/* 세금·연금 미리 준비 앱 — 「모든 숫자」 화면: 보기, 「해 보기」로 바꾸기, 빼 보기, 빠진 돈 넣기 (26.12.27, 판 2.0.4)
 * 들어오는 길은 두 곳: 카드 안의 「이 숫자 자세히」, 설정의 「모든 숫자」. 첫 화면에는 아무것도 안 더한다.
 * 진짜 숫자(시트, tp_own)는 안 고친다. 바꿔 본 것은 이 폰의 tp_more*에만 따로 둔다(옛 판으로 돌아가도 전에 넣은 답이 그대로 열림). 셈은 all-numbers.js.
 */
'use strict';
let base0 = null, base0Why = [], ownB0 = null;   // 아무것도 안 바꾼 입력
const AllUI = (() => {
  const A = AllNumbers, MAN = 1e4; let m = A.clean(null), S = { q: '', open: [], from: null }, D = null, top = { key: '', list: null, job: '' };
  const key = () => isSample ? 'tp_more_sample' : isOwn ? 'tp_more_own' : 'tp_more', Y = () => nowYear(), hz = () => profile.assume.horizonAge || 100;
  function load() { try { m = A.clean(JSON.parse(localStorage.getItem(key()) || 'null')); } catch (e) { m = A.clean(null); } }
  function save() { try { if (A.empty(m)) localStorage.removeItem(key()); else localStorage.setItem(key(), JSON.stringify(m)); } catch (e) {} }
  const isSheet = () => !isSample && !isOwn && !!toolRows;

  // ---------- 바꿔 본 것을 얹은 입력 ----------
  function build(x) {
    if (A.empty(x)) return { profile: base0, why: base0Why, ownB: ownB0 };
    if (isOwn) { const a = A.ownAns(own.a, x), B = a === own.a ? ownB0 : OwnProfile.build(a, E, own.at, HP); return { profile: A.plus(A.ownAsm(B.profile, x), x, Y()), why: B.why, ownB: B }; }
    if (isSheet()) { const r = A.sheetRows(toolRows, x), b = r === toolRows ? null : SheetProfile.build(r, { today: localDay() }); if (b && b.missing.length) throw new Error('빠진 칸'); return { profile: A.plus(b ? b.profile : base0, x, Y()), why: b ? b.why || [] : base0Why, ownB: null }; }
    return { profile: A.plus(base0, x, Y()), why: base0Why, ownB: null };
  }
  // 셈이 안 되는 값이 남아 있으면 더한 돈만 얹고, 그것도 안 되면 처음 입력으로
  function base() { try { return build(m); } catch (e) { try { return build({ ...m, set: {}, off: [] }); } catch (e2) { return build(A.clean(null)); } } }
  // 다른 화면이 답을 바꿔 가며 셈할 때: 거기서 바꾼 칸은 두고 나머지에 얹음
  const fromOwn = (a) => { const s = { ...m, set: Object.fromEntries(Object.entries(m.set).filter(([k]) => !own || !(k in a) || JSON.stringify(a[k]) === JSON.stringify(own.a[k]))) }, B = OwnProfile.build(A.ownAns(a, s), E, own ? own.at : localDay(), HP); return A.plus(A.ownAsm(B.profile, s), s, Y()); };
  const fromRows = (rows) => { const old = Object.fromEntries((toolRows || []).map(r => [r.key, r.value])), s = { ...m, set: Object.fromEntries(Object.entries(m.set).filter(([k]) => { const q = k.split(/[|#]/)[0], r = rows.find(z => z.key === q); return r && r.value === old[q]; })) }, b = SheetProfile.build(A.sheetRows(rows, s), { today: localDay() }); return A.plus(b.profile, s, Y()); };
  const ans = () => isOwn ? A.ownAns(own.a, m) : null;
  // 진짜 숫자를 고친 칸은 바꿔 본 값을 뺌
  function realChanged(before, after) { const gone = Object.keys(m.set).filter(k => isOwn ? !['big', 'props'].includes(k.split('.')[0]) ? k in after && JSON.stringify(before[k]) !== JSON.stringify(after[k]) : JSON.stringify(before[k.split('.')[0]]) !== JSON.stringify(after[k.split('.')[0]]) : (() => { const q = k.split(/[|#]/)[0], f = (l) => (l.find(r => r.key === q) || {}).value; return f(before) !== f(after); })()); if (!gone.length) return; m = { ...m, set: Object.fromEntries(Object.entries(m.set).filter(([k]) => !gone.includes(k))) }; save(); }

  const ageOfM = (x, pk = picks) => P.run(E, withTries(TaxPensionScenario.apply(build(x).profile, pk, E, Y()).profile).profile, { quiet: true }).summary.depletionAge;
  const items = () => isOwn ? A.ownItems(own.a, ownB0, Y()) : isSheet() ? A.sheetItems(toolRows) : A.sampleItems(base0);
  const edited = (it) => it.f.some(f => f.k in m.set), offed = (it) => m.off.includes(it.id), cur = (it) => ({ ...it, f: it.f.map(f => ({ ...f, was: f.v, v: f.k in m.set ? m.set[f.k] : f.v })) }), twin = (it) => it.pick && it.pick in picks;
  const names = () => { if (A.empty(m)) return []; const l = items().items; return [...m.add.filter(x => x.on !== false).map(A.label), ...l.filter(it => edited(it) || offed(it)).map(it => it.name + (offed(it) ? ' 빼기' : ''))]; };

  // ---------- 숫자를 화면 말로 ----------
  const dateT = (v) => { const q = String(v).split('-').map(Number); return `${q[0]}년${q[1] ? ` ${q[1]}월` : ''}${q[2] ? ` ${q[2]}일` : ''}`; };
  const fmt = (f) => f.t === 'won' ? f.v ? eokMan(f.v) : '없음' : f.t === 'mon' ? f.v ? `월 ${man(f.v)}` : '없음' : f.t === 'yr' ? f.v ? `한 해 ${eokMan(f.v)}` : '없음' : f.t === 'year' ? `${f.v}년` : f.t === 'age' ? `${f.v}세` : f.t === 'pct' ? p10(f.v) : f.t === 'date' ? dateT(f.v) : /%/.test(f.l) ? `${f.v}%` : `${f.v}년`;
  const val = (it) => it.f.length > 2 && it.f.every(f => f.t === 'pct') ? it.f.map(f => p10(f.v)).join(' → ') : it.f.slice(0, 2).map((f, i) => i && f.l === '언제까지' ? `${f.v}년까지` : i && f.l === '언제부터' ? `${f.t === 'date' ? String(f.v).slice(0, 4) : f.v}년부터` : i && f.l === '몇 살까지' ? `${f.v}세까지` : fmt(f)).join(' · ');
  let last = null;   // 「모두 처음으로」 바로 앞의 것
  const addAmt = (x) => ['mon', 'in', 'wage'].includes(x.t) ? `월 ${man(x.amt)}` : eokMan(x.amt), addWhen = (x) => addVal(x).split(' · ').slice(1).join(' · ');
  const addVal = (x) => { const w = x.t === 'mon' || x.t === 'in' || x.t === 'wage' ? `월 ${man(x.amt)}` : eokMan(x.amt), t = x.t === 'save' ? A.ACC[x.acc] : x.t === 'once' || x.t === 'in1' ? `${x.from}년에` : x.t === 'wage' ? `${x.from}년부터` : `${x.t === 'every' ? `${x.step}년마다, ` : ''}${x.from}${x.to ? `~${x.to}년` : '년부터'}`; return `${w} · ${t}`; };
  const BADGE = { sheet: ['시트', 'me'], me: ['내가 넣음', 'me'], est: ['어림', 'est'], asm: ['가정', 'asm'], fake: ['가짜 숫자', 'asm'], try: ['해 보는 중', 'try'] }, badge = (k) => `<em class="ow-b ${BADGE[k][1]}">${BADGE[k][0]}</em>`, eul = (w) => tail(String(w).replace(/\([^)]*\)$/, '')) ? '을' : '를';
  const upTo = (a) => a === null ? `${hz()}세까지 남아요` : `${a}세까지 써요`, short = (a) => a === null ? `${hz()}세까지` : `${a}세`;

  // ---------- 화면 ----------
  const rowHtml = (it0, sub) => { const it = cur(it0), k = edited(it0) || twin(it0) ? 'try' : it.src; return `<button class="al-r" data-al="${esc(it.id)}"><span><b>${esc(it.name)}</b><small>${badge(k)}${sub ? ` ${esc(sub)}` : it.say ? ` ${esc(it.say)}` : ''}</small></span><b class="num">${esc(val(it))}</b><i aria-hidden="true"></i></button>`; };
  const addHtml = (x) => `<button class="al-r" data-ad="${x.id}"><span><b>${A.KIND[x.k].e} ${esc(A.label(x))}</b><small>${badge('try')}${x.est ? ' ' + badge('est') : ''} ${esc(addWhen(x))}</small></span><b class="num">${esc(addAmt(x))}</b><i aria-hidden="true"></i></button>`;
  function open(o) { S = { q: '', open: (o && o.groups) || [], from: (o && o.groups) || null }; ownView = 'all'; draw(true); }
  function draw(first) {
    if (ownView !== 'all') return; const { items: L, rest } = items(), live = L.filter(it => !offed(it)), off = L.filter(offed), ch = live.filter(edited), adds = m.add.filter(x => x.on !== false), addOff = m.add.filter(x => x.on === false), a1 = res.summary.depletionAge, a0 = A.empty(m) ? a1 : ageOfM(A.clean(null)), n = live.reduce((s, it) => s + it.f.length, 0);
    const el0 = document.getElementById('own'), bd = el0.querySelector('.pk-body'), y = !first && bd ? bd.scrollTop : 0, G = Object.entries(A.GROUP).map(([k, [nm, e]]) => [k, nm, e, live.filter(it => it.g === k)]).filter(x => x[3].length), ord = S.from ? [...G.filter(x => S.from.includes(x[0])), ...G.filter(x => !S.from.includes(x[0]))] : G;
    const gHtml = ord.map(([k, nm, e, l]) => `<details class="card al-g" data-ag="${k}"${S.open.includes(k) ? ' open' : ''}><summary><span><i aria-hidden="true">${e}</i>${nm}</span><em>${l.length}</em></summary>${l.map(it => rowHtml(it)).join('')}</details>`).join('');
    const el = full(`<div class="pk-head"><button class="pk-x" id="alX" aria-label="닫기">✕</button><b>모든 숫자</b><span></span></div><div class="pk-body al">
      <div class="al-top"><span>${a0 !== a1 ? `지금 숫자로는 ${short(a0)}, 바꿔 보면` : '지금 숫자로'} <em class="ez-k">가정</em></span><b class="num">${upTo(a1)}</b></div>
      <input class="al-q" id="alQ" type="search" autocomplete="off" placeholder="찾기: 생활비, 연금, 간병" aria-label="숫자 찾기" value="${esc(S.q)}"><div id="alF"></div><div id="alAll">
      ${ch.length || adds.length ? `<div class="card al-t"><h3>해 보는 중 ${ch.length + adds.length}</h3>${adds.map(addHtml).join('')}${ch.map(it => rowHtml(it, `처음에는 ${val(it)}`)).join('')}<button class="chip" id="alUndo">모두 처음으로 되돌리기</button></div>` : last ? '<button class="chip" id="alRe">방금 되돌린 것 다시 넣기</button>' : ''}
      <button class="al-add" id="alAdd"${isSample ? ' data-own="1"' : ''}><span aria-hidden="true">＋</span><span><b>${isSample ? '내 숫자 넣기' : '빠진 돈 넣기'}</b><small>${isSample ? '지금은 가짜 숫자라 보기만 돼요' : '간병비, 보험료, 여행, 받는 돈'}</small></span></button>
      ${isSample ? '' : `<div class="card al-t" id="alTop"><h3>결론을 많이 바꾸는 숫자</h3>${topHtml(L)}</div>`}
      <h3 class="ez-h">묶음마다 보기 <small>숫자 ${n}개</small></h3>${gHtml}
      ${off.length || addOff.length ? `<details class="card al-g" data-ag="off"${S.open.includes('off') ? ' open' : ''}><summary><span><i aria-hidden="true">🗂️</i>뺀 것</span><em>${off.length + addOff.length}</em></summary><p class="small">지워진 것이 아니에요. 누르면 다시 들어가요.</p>${off.map(it => `<button class="al-r" data-bk="${esc(it.id)}"><span><b>${esc(it.name)}</b><small>${esc(val(it))}</small></span><b>다시 넣기</b></button>`).join('')}${addOff.map(x => `<button class="al-r" data-abk="${x.id}"><span><b>${esc(A.label(x))}</b><small>${esc(addVal(x))}</small></span><b>다시 넣기</b></button>`).join('')}</details>` : ''}
      ${rest.length ? `<details class="card al-g" data-ag="rest"${S.open.includes('rest') ? ' open' : ''}><summary><span><i aria-hidden="true">📎</i>셈에 안 쓰는 숫자</span><em>${rest.length}</em></summary><p class="small">시트에는 있지만 결론에는 안 들어가요.</p>${rest.map(r => `<div class="al-r"><span><b>${esc(r.name)}</b></span><b class="num">${/^https?:/.test(r.value) ? '주소' : esc(/^\d{4}-\d\d-\d\d$/.test(r.value) ? dateT(r.value) : r.value.split(';').map(x => { const [q, v] = x.split(':'); return v && Number(v) > 0 && Number(v) <= 1 ? `${q} ${p10(Number(v))}` : x; }).join(', '))}</b></div>`).join('')}</details>` : ''}
      <p class="small al-end">여기서는 해 보기만 돼요. ${isSheet() ? '시트에 있는 진짜 숫자는 안 바뀌어요.' : isOwn ? '진짜 숫자는 「숫자 고치기」에서 바꿔요.' : ''}</p></div></div>`);
    const b2 = el.querySelector('.pk-body'); if (y) b2.scrollTop = y; bind(el); if (S.q) find(); if (!isSample) startTop(L);
  }
  const all$ = (el, q, f) => el.querySelectorAll(q).forEach(b => b.onclick = () => f(b.dataset));
  function bindRows(el) {
    all$(el, '[data-al]', d => edit(d.al)); all$(el, '[data-ad]', d => form({ ...m.add.find(x => x.id === Number(d.ad)) })); all$(el, '[data-kd]', d => form(fresh(d.kd)));
    all$(el, '[data-bk]', d => put({ ...m, off: m.off.filter(k => k !== d.bk) })); all$(el, '[data-abk]', d => put({ ...m, add: m.add.map(x => x.id === Number(d.abk) ? { ...x, on: true } : x) }));
  }
  function bind(el) {
    bindRows(el); on('alX', closeFull); on('alUndo', () => { const u = m; put(A.clean(null)); last = u; draw(); }); on('alRe', () => { const u = last; put(u); }); on('alAdd', () => { if (isSample) { closeFull(); return hasSrc ? srcSheet() : openNotice(); } kinds(); });
    el.querySelectorAll('[data-ag]').forEach(x => x.addEventListener('toggle', () => { S.open = [...el.querySelectorAll('[data-ag]')].filter(z => z.open).map(z => z.dataset.ag); }));
    const q = document.getElementById('alQ'); q.oninput = () => { S.q = q.value.slice(0, 20); find(); };
  }
  function find() {
    const q = S.q.replace(/\s/g, ''), f = document.getElementById('alF'), all = document.getElementById('alAll'); all.classList.toggle('hidden', !!q); if (!q) { f.innerHTML = ''; return; } const hit = (t) => t.replace(/\s/g, '').includes(q), g = (it) => A.GROUP[it.g][0];
    const l = items().items.filter(it => !offed(it) && (hit(it.name) || hit(g(it)))), ad = m.add.filter(x => x.on !== false && hit(A.label(x))), ks = isSample ? [] : Object.entries(A.KIND).filter(([, K]) => hit(K.name) || hit(K.say));
    f.innerHTML = `<div class="card al-t">${ad.map(addHtml).join('')}${l.map(it => rowHtml(it)).join('')}${ks.map(([k, K]) => `<button class="al-r" data-kd="${k}"><span><b>${K.e} ${K.name} 넣기</b><small>${K.say}</small></span><b>＋</b></button>`).join('')}${ad.length + l.length + ks.length ? '' : `<p>「${esc(S.q)}」${eul(S.q)} 못 찾았어요. 다른 말로 찾아보세요.</p>`}</div>`; bindRows(f);
  }
  // 바꾼 것을 넣고 처음부터 다시 셈함
  function put(x, drop) { last = null; m = A.clean(x); save(); if (drop && drop.some(k => k in picks)) { const q = { ...picks }; drop.forEach(k => delete q[k]); picks = q; savePicks(); } undone = null; selectedYear = undefined; taxY = null; calYear = null; planSel = null; recompute(); renderAll(); draw(); }

  // ---------- 결론을 많이 바꾸는 숫자: 하나씩 20%나 2년을 움직여 다시 셈함(화면이 멈추지 않게 조금씩) ----------
  function topHtml(L) { if (!top.list) return '<p class="small" id="alWait" role="status">하나씩 바꿔 가며 셈하는 중이에요…</p>'; const by = Object.fromEntries(L.map(it => [it.id, it])), l = top.list.filter(x => by[x.id] && !offed(by[x.id])).slice(0, 5); return l.length ? l.map(x => rowHtml(by[x.id], x.say)).join('') : '<p class="small">어느 숫자를 조금 바꿔도 결론이 한 살 안에서만 움직여요.</p>'; }
  function startTop(L) {
    const k = JSON.stringify([key(), m, picks, tries, isOwn ? own : 0, localDay()]); if (top.key === k && top.list) return; if (top.job === k) return; top = { key: k, list: null, job: k }; const w = document.getElementById('alTop'); if (w) w.innerHTML = `<h3>결론을 많이 바꾸는 숫자</h3>${topHtml(L)}`;
    const now = res.summary.depletionAge ?? hz() + 1, q = L.filter(it => !offed(it) && !twin(it)).flatMap(it => A.probes(cur(it)).map(p => [it, p])), best = {};
    const go = () => { if (top.job !== k) return; if (ownView !== 'all') { top.job = ''; return; } const t = Date.now(); while (q.length && Date.now() - t < 40) { const [it, [f, v, say]] = q.shift(); let d; try { d = ageOfM({ ...m, set: { ...m.set, [f]: v } }); } catch (e) { continue; } const g = Math.abs((d ?? hz() + 1) - now); if (g && (!best[it.id] || g > best[it.id].g)) best[it.id] = { id: it.id, g, say: `${say} ${short(d)}` }; }
      if (q.length) return setTimeout(go, 0); top.list = Object.values(best).sort((a, b) => b.g - a.g); top.job = ''; const w2 = document.getElementById('alTop'); if (w2) { w2.innerHTML = `<h3>결론을 많이 바꾸는 숫자</h3>${topHtml(items().items)}`; bindRows(w2); } }; setTimeout(go, 0);
  }

  // ---------- 숫자 하나 바꿔 보기 ----------
  const GO = { quit: () => openPick('one', 'quit'), np: () => openPick('one', 'np'), infl: inflSheet };
  const stepper = (i, txt, lo, hi, tapOk, sub = '') => `<div class="ow-big"><button data-st="${i}" data-d="-1" data-p="${sub}" aria-label="줄이기" ${lo ? 'disabled' : ''}>−</button>${tapOk ? Num.tap(`data-tp="${i}"`, txt) : `<b class="num" aria-live="polite">${txt}</b>`}<button data-st="${i}" data-d="1" data-p="${sub}" aria-label="늘리기" ${hi ? 'disabled' : ''}>＋</button></div>`;
  const money = (t) => ['won', 'mon', 'yr'].includes(t);
  function ctl(f, i) { if (f.t !== 'date') return stepper(i, fmt(f), f.v <= f.lo, f.v >= f.hi, money(f.t)); const q = String(f.v).split('-').map(Number), W = ['년', '월', '일']; return `<div class="al-d">${q.map((v, j) => `<div><button data-st="${i}" data-d="1" data-p="${j}" aria-label="${W[j]} 늘리기">＋</button><b class="num">${v}${W[j]}</b><button data-st="${i}" data-d="-1" data-p="${j}" aria-label="${W[j]} 줄이기">−</button></div>`).join('')}</div>`; }
  function step(f, up, part, fine) {
    if (money(f.t)) return Num.move(f.t === 'mon' ? f.v < 5e5 ? 1e4 : 5e4 : f.t === 'yr' ? 1e5 : 1e6, f.v, up, f.lo, f.hi); if (f.t === 'pct') { const s = fine ? 0.005 : f.hi <= 0.3 ? 0.005 : 0.05; return Math.max(f.lo, Math.min(f.hi, Math.round((f.v + (up ? s : -s)) * 1e4) / 1e4)); } if (f.t !== 'date') return Math.max(f.lo, Math.min(f.hi, f.v + (up ? 1 : -1)));
    const q = String(f.v).split('-').map(Number), s = up ? 1 : -1; if (part === '0') q[0] = Math.max(1930, Math.min(2100, q[0] + s)); if (part === '1') q[1] = (q[1] - 1 + s + 12) % 12 + 1; const last = new Date(Date.UTC(q[0], q[1] || 1, 0)).getUTCDate(); if (part === '2') q[2] = (q[2] - 1 + s + last) % last + 1; if (q[2]) q[2] = Math.min(q[2], last); return q.map((x, i) => i ? String(x).padStart(2, '0') : x).join('-');
  }
  function outBox(x, drop) { let d; const now = res.summary.depletionAge; try { const q = { ...picks }; (drop || []).forEach(k => delete q[k]); d = ageOfM(x, q); } catch (e) { return '<div class="ez-out"><small>이 값으로는 셈하지 못했어요</small></div>'; } return `<div class="ez-out" aria-live="polite"><span>이렇게 해 보면 <em class="ez-k">가정</em></span><b class="big num">${short(now)} → ${short(d)}</b><small>${d === now ? '돈이 떨어지는 나이는 그대로예요' : (d ?? hz() + 1) > (now ?? hz() + 1) ? '더 오래 써요' : '더 일찍 떨어져요'}</small></div>`; }
  function edit(id) {
    const it0 = items().items.find(x => x.id === id); if (!it0) return; if (it0.view) return sheet(it0.name, `<p>지금은 가짜 숫자라 보기만 돼요. 내 숫자를 넣으면 바꿔 볼 수 있어요.</p>`); const it = cur(it0), v = Object.fromEntries(it.f.map(f => [f.k, f.v])); let sure = false;
    if (it0.go) return sheet(it0.name, `<div class="ow-say"><b class="num">${esc(val(it))}</b><span>${badge(twin(it0) ? 'try' : it.src)}</span></div><p>${it0.go === 'quit' ? '이날이 바뀌면 월급, 퇴직금, 국민연금이 함께 바뀌어요. 그래서 따로 만든 화면에서 바꿔 봐요.' : it0.go === 'np' ? '일찍 받으면 줄고, 늦게 받으면 늘어요. 그 비율까지 셈하는 화면에서 바꿔 봐요.' : '물가가 바뀌면 생활비와 연금이 함께 바뀌어요. 따로 만든 화면에서 바꿔 봐요.'}</p><button class="primary ow-c" id="alGo">바꿔 보러 가기</button>`, () => on('alGo', () => { closeSheet(); closeFull(); GO[it0.go](); }));
    const drop = it0.pick ? { hpAge: ['hpOn', 'hpAge'] }[it0.pick] || [it0.pick] : [], next = () => { const s = { ...m.set }; it0.f.forEach(f => { if (v[f.k] === f.v) delete s[f.k]; else s[f.k] = v[f.k]; }); return { ...m, set: s, off: m.off.filter(k => k !== id) }; };
    const RM = { off: ['빼 보기', '이 돈이 없는 것으로 셈해요'], row: ['빼 보기', '이 돈이 없는 것으로 셈해요'], zero: ['빼 보기', '이 돈이 없는 것으로 셈해요'], est: ['어림으로 돌리기', '앱이 어림한 값으로 셈해요'] };
    const pane = () => {
      const now = { ...it, f: it.f.map(f => ({ ...f, v: v[f.k] })) }, same = it.f.every(f => v[f.k] === f.v), o = A.odd(it0, v), rm = Array.isArray(it.rm) ? ['앱의 가정으로 돌리기', '앱이 정한 값으로 셈해요'] : RM[it.rm], ed = edited(it0);
      sheet(`${esc(it.name)} 바꿔 보기`, `<p class="small">${badge(ed ? 'try' : it.src)} ${ed ? `처음에는 ${esc(val(it0))}` : it.src === 'est' ? esc(it.how || '앱이 어림한 값이에요') : it.asOf ? `${dot(it.asOf)} 기준` : ''}</p>${twin(it0) ? '<p class="note warn">「내 상황 바꾸기」에서 바꿔 본 값이 있어요. 여기서 바꾸면 그 값은 빠져요.</p>' : ''}
        <div class="ow-ed">${now.f.map((f, i) => `${f.l ? `<h3>${esc(f.l)}</h3>` : ''}${ctl(f, i)}`).join('')}</div>${same ? '' : outBox(next(), drop)}${o ? `<p class="note warn" id="alOdd">${o}</p>` : ''}
        <button class="primary ow-c" id="alTry" ${same ? 'disabled' : ''}>${o && sure ? '맞아요, 이대로 해 보기' : '해 보기'}</button><p class="small" style="text-align:center">진짜 숫자는 안 바뀌어요</p>
        <div class="chips">${ed ? '<button class="chip" id="alBack">처음 값으로</button>' : ''}${rm ? `<button class="chip" id="alOff">${rm[0]}</button>` : ''}</div>`, (d) => {
        d.querySelectorAll('[data-st]').forEach(b => b.onclick = () => { const f = now.f[Number(b.dataset.st)]; v[f.k] = step(f, b.dataset.d === '1', b.dataset.p, it.fine); sure = false; pane(); });
        Num.wire(d, '[data-tp]', b => { const f = now.f[Number(b.dataset.tp)]; Num.open({ t: f.l || it.name, v: f.v, lo: f.lo, hi: f.hi, done: (n) => { v[f.k] = n; sure = false; pane(); } }); });
        on('alTry', () => { if (o && !sure) { sure = true; return pane(); } try { build(next()); } catch (e) { return; } closeSheet(); put(next(), drop); }); on('alBack', () => { const s = { ...m.set }; it0.f.forEach(f => delete s[f.k]); closeSheet(); put({ ...m, set: s }); });
        on('alOff', () => sheet(`${rm[0]}: ${esc(it.name)}`, `<p>${rm[1]}. 아래 「뺀 것」에서 언제든 다시 넣어요.</p>${outBox({ ...m, off: [...m.off, id] }, drop)}<button class="primary ow-c" id="alOffGo">${rm[0]}</button>`, () => on('alOffGo', () => { closeSheet(); put({ ...m, off: [...m.off, id] }, drop); })));
      });
    }; pane();
  }

  // ---------- 빠진 돈 넣기 ----------
  function kinds() { sheet('어떤 돈이 빠졌나요?', `<div class="al-k">${Object.entries(A.KIND).filter(([k]) => k !== 'wage' || Object.keys(base0.wageNet || {}).some(y => Number(y) > Y())).map(([k, K]) => `<button data-kd="${k}"><i aria-hidden="true">${K.e}</i><b>${K.name}</b><small>${K.say}</small></button>`).join('')}</div>`, (d) => all$(d, '[data-kd]', x => form(fresh(x.kd)))); }
  const by = () => Number(String(base0.birth).slice(0, 4)), spBy = () => Number(String(base0.spouseBirth || base0.birth).slice(0, 4)), quitY = () => Number(String(base0.retire.final.date).slice(0, 4)), hasTwo = () => base0.src === 'sheet' ? !!(base0.spouseBirth || base0.spouseNp || base0.spouseInsuredUntil) : !!base0.spouse && base0.spouse !== 'none';
  function fresh(k) { const K = A.KIND[k], t = K.t[0], F0 = Math.max(Y() + 1, quitY() + 1), x = { id: 0, k, t, amt: 0, from: null, to: null, idx: ['mon', 'every'].includes(t) || k === 'wage' && !!base0.wageIndexed }; if (K.who) x.who = null; if (K.own) x.name = ''; if (k === 'ins') x.from = F0; if (t === 'every') x.step = null; if (t === 'save') x.acc = 'cash'; return x; }
  const NAMES = { one: ['자녀 결혼', '이사', '빚 갚기', '큰 병원비'], etc: ['부모님 용돈', '병원비', '모임과 취미', '경조사비'], inc: ['자녀가 주는 용돈', '양육비', '보훈 급여', '보험금'] };
  const HINT = { ins: '보험사 앱이나 고지서에 나온 한 달 보험료를 적어요. 나이마다 얼마인지 공식 평균을 못 찾아서, 모르는 금액은 비워 뒀어요.', wage: '세금을 떼고 통장에 들어오는 한 달 월급이에요. 퇴직금은 그대로 두고 셈해요.', inc: '월세, 가게에서 버는 돈, 연금보험은 세금이 달라져요. 그런 돈은 「숫자 고치기」의 칸에 넣어야 세금까지 셈해요.', save: '이미 넣은 돈과 겹치지 않는 통장만 적어요.', trip: '한 번 갈 때 드는 돈을 모두 더해요.', car: '타던 차를 판 돈은 빼고 적어요.', fix: '도배나 보일러처럼 몇 해마다 드는 돈이에요.', kid: '끝나는 해까지만 나가요.' };
  function form(x0) {
    D = { ...x0 }; const K = A.KIND[D.k], isNew = !D.id; let sure = false, dunno = !!D.est, two = !!D.y2;
    const chip = (at, v, on_, l) => `<button class="chip" data-ch="${at}" data-v='${esc(JSON.stringify(v))}' aria-pressed="${on_}">${l}</button>`, segm = (at, list, v) => `<div class="pk-seg" role="group">${list.map(([a, l]) => `<button data-ch="${at}" data-v='${esc(JSON.stringify(a))}' aria-pressed="${v === a}">${l}</button>`).join('')}</div>`;
    const bornOf = () => D.who === 'sp' ? spBy() : by(), self = () => D.who === 'me' || D.who === 'sp', mon = () => ['mon', 'in', 'wage'].includes(D.t);
    const whenT = (y) => y === null ? '골라 주세요' : self() ? `${y - bornOf()}세(${y}년)` : `${y}년(내 나이 ${y - by()}세)`;
    const go = () => {
      const need = !D.amt ? '금액을 적어요' : K.who && !D.who ? '누구를 돌보는지 골라요' : D.t !== 'save' && !D.from ? '언제인지 골라요' : D.t === 'every' && !D.step ? '몇 년마다인지 골라요' : '', ok = !need, y = Y(), P0 = profile, isPar = K.who && !self(), eq = (a, b) => a === b;
      const c = ok ? A.cleanAdd({ ...D, id: D.id || 1 }) : null, next = c ? { ...m, add: isNew ? [...m.add, { ...c, id: Math.max(0, ...m.add.map(z => z.id)) + 1 }] : m.add.map(z => z.id === D.id ? c : z) } : null, dup = c ? A.overlap(m, { ...c, id: D.id || -1 }, { picks, ans: isOwn ? own.a : null, profile: base0 }) : '', est = dunno && D.k === 'care' ? A.estCare(D.est || 'home') : null;
      const starts = K.who ? self() ? [75, 80, 85, 90].map(a => bornOf() + a).filter(z => z > y) : [y, y + 3, y + 5, y + 10] : D.t === 'wage' ? [1, 2, 3, 5].map(a => y + a).filter(z => z <= quitY()) : D.k === 'ins' ? [quitY() + 1] : [y + 1, y + 3, y + 5, y + 10], sl = (z) => self() ? `${z - bornOf()}세` : z === y ? '올해' : D.k === 'ins' ? '퇴직 다음 해' : `${z - y}년 뒤`;
      const span = D.to && D.from ? D.to - D.from + 1 : null, amtW = D.t === 'mon' || D.t === 'in' ? '한 달에 얼마예요?' : D.t === 'wage' ? '그때 한 달 월급은 얼마예요?' : D.t === 'every' ? '한 번에 얼마예요?' : D.t === 'save' ? '얼마 있어요?' : '얼마예요?';
      sheet(`${K.e} ${K.name}`, `${K.own ? `<h3>무슨 돈이에요?</h3><input class="al-q" id="afN" maxlength="14" autocomplete="off" placeholder="이름을 적어요" aria-label="돈의 이름" value="${esc(D.name)}"><div class="chips">${NAMES[D.k].map(z => chip('name', z, D.name === z, z)).join('')}</div>` : ''}
        ${K.t.length > 1 ? segm('t', K.t.map(z => [z, { mon: '다달이', once: '한 번', every: '몇 해마다', in: '다달이', in1: '한 번' }[z]]), D.t) : ''}
        ${K.who ? `<h3>누구를 돌보나요?</h3><div class="ow-g" style="--n:2">${Object.entries(A.WHO).filter(([w]) => hasTwo() || w === 'mine' || w === 'me').map(([w, l]) => `<button data-ch="who" data-v='"${w}"' aria-pressed="${D.who === w}">${l}</button>`).join('')}</div><p class="small">여러 분이면 한 분씩 따로 넣어요.</p>` : ''}
        <h3>${amtW}</h3>${stepper('amt', D.amt ? (mon() ? '월 ' : '') + (mon() ? man(D.amt) : eokMan(D.amt)) : '눌러서 적기', !D.amt, false, true)}
        ${D.k === 'care' ? dunno ? `<div class="al-e">${segm('est', Object.entries(A.CARE), D.est || 'home')}<p><em class="ow-b est">어림</em> 한 달 ${man(est.won)}쯤이에요. ${esc(est.source)}, ${esc(est.year)}. ${D.est === 'priv' ? '27년부터 일부 요양병원의 간병비를 나라가 덜어 주는 계획이 있어요. 아직 정해지지 않아서 안 넣었어요.' : '밥값처럼 보험이 안 되는 돈까지 더한 금액이에요.'}</p><p>기간은 평균 ${est.months}개월이라 ${est.years}년으로 넣었어요. ${esc(est.mSource)}, 16년에 돌아가신 65세 이상을 본 값이에요. 언제 시작할지는 통계로 알 수 없어서 비워 뒀어요.</p></div>` : '<button class="al-no" id="afNo">얼마인지 몰라요</button>' : HINT[D.k] ? `<p class="small">${HINT[D.k]}</p>` : ''}
        ${D.t === 'save' ? `<h3>어떤 통장이에요?</h3>${segm('acc', Object.entries(A.ACC), D.acc)}` : `<h3>${D.t === 'once' || D.t === 'in1' ? '언제예요?' : D.t === 'every' ? '처음은 언제예요?' : '언제부터예요?'}</h3>${D.from ? stepper('from', whenT(D.from), D.from <= y, D.from >= by() + 100) : ''}<div class="chips">${starts.map(z => chip('from', z, D.from === z, sl(z))).join('')}</div>`}
        ${D.t === 'every' ? `<h3>몇 년마다예요?</h3><div class="chips">${(D.k === 'car' ? [5, 7, 10, 15] : D.k === 'fix' ? [5, 10, 15, 20] : [1, 2, 3, 5]).map(z => chip('step', z, D.step === z, z === 1 ? '해마다' : `${z}년`)).join('')}</div>` : ''}
        ${['mon', 'in', 'every'].includes(D.t) && D.from ? `<h3>언제까지예요?</h3>${D.to ? stepper('to', D.t === 'every' ? `${D.to}년까지` : `${span}년(${D.to}년까지)`, D.to <= D.from, D.to >= by() + 100) : ''}<div class="chips">${(D.t === 'every' ? [[by() + 75, '75세까지'], [by() + 80, '80세까지']].filter(z => z[0] > D.from) : [[D.from + 1, '2년'], [D.from + 4, '5년'], [D.from + 9, '10년']]).map(([z, l]) => chip('to', z, D.to === z, l)).join('')}${chip('to', null, !D.to, '평생')}</div>` : ''}
        ${(D.t === 'mon' || D.t === 'in') && D.from && D.k !== 'care' ? two ? `<h3>금액이 바뀌는 해</h3>${stepper('y2', whenT(D.y2), D.y2 <= D.from + 1, D.to ? D.y2 >= D.to : D.y2 >= by() + 100)}<h3>그때부터 한 달에</h3>${stepper('amt2', `월 ${man(D.amt2)}`, !D.amt2, false, true)}<button class="al-no" id="afOne">금액은 안 바뀌어요</button>` : '<button class="al-no" id="afTwo">중간에 금액이 바뀌어요</button>' : ''}
        ${D.t === 'save' || !D.from ? '' : `<h3>물가가 오르면요?</h3>${segm('idx', [[true, '같이 올라요'], [false, '적은 금액 그대로']], !!D.idx)}`}
        ${next ? outBox(next) : `<p class="note">${need}. 그러면 결론이 어떻게 바뀌는지 보여 줘요.</p>`}${dup ? `<p class="note warn">${esc(dup)}</p>` : ''}
        <button class="primary ow-c" id="afOk" ${ok ? '' : 'disabled'}>${dup && sure ? '다른 돈이에요, 넣어 보기' : isNew ? '넣어 보기' : '이렇게 바꾸기'}</button><p class="small" style="text-align:center">해 보는 값이에요. 이 폰에만 있어요</p>${isNew ? '' : '<button class="chip" id="afDel">이 돈 빼기</button>'}`, (d) => {
        const fix = () => { if (D.to && D.to < D.from) D.to = D.from; if (D.y2 && D.y2 <= D.from) D.y2 = D.from + 1; if (D.to && D.y2 > D.to) { two = false; delete D.y2; delete D.amt2; } sure = false; };
        all$(d, '[data-ch]', z => { const v = JSON.parse(z.v), k = z.ch, len = D.to && D.from ? D.to - D.from : null; if (k === 'est') { D.est = v; const e = A.estCare(v); D.amt = e.won; } else if (k === 't') { D = { ...fresh(D.k), name: D.name, amt: D.amt, t: v, idx: ['mon', 'every'].includes(v), step: v === 'every' ? null : undefined, from: D.from }; two = false; } else { D[k] = v; if (k === 'from' && len !== null) D.to = v + len; if (k === 'who' && D.from && self()) D.from = null, D.to = null; if (k === 'from' && dunno && !D.to) D.to = v + A.estCare(D.est || 'home').years - 1; } fix(); go(); });
        d.querySelectorAll('[data-st]').forEach(b => b.onclick = () => { const k = b.dataset.st, up = b.dataset.d === '1'; if (k === 'amt' || k === 'amt2') { D[k] = Num.move(mon() ? D[k] < 5e5 ? 1e4 : 5e4 : 1e6, D[k] || 0, up, 0, mon() ? Num.MON : Num.BAL); if (k === 'amt') delete D.est, dunno = false; } else { D[k] += up ? 1 : -1; if (k === 'from' && D.to) D.to += up ? 1 : -1; } fix(); go(); });
        Num.wire(d, '[data-tp]', b => { const k = b.dataset.tp; Num.open({ t: k === 'amt' ? amtW : '그때부터 한 달에 얼마예요?', v: D[k] || 0, lo: 0, hi: mon() ? Num.MON : Num.BAL, done: (n) => { D[k] = n; if (k === 'amt') { delete D.est; dunno = false; } fix(); go(); } }); });
        const nm = document.getElementById('afN'); if (nm) nm.oninput = () => { D.name = nm.value; };
        on('afNo', () => { dunno = true; D.est = 'home'; const e = A.estCare('home'); D.amt = e.won; if (D.from) D.to = D.from + e.years - 1; go(); }); on('afTwo', () => { two = true; D.y2 = D.from + 5; if (D.to) D.y2 = Math.min(D.y2, D.to); if (D.y2 <= D.from) { two = false; delete D.y2; } else D.amt2 = D.amt; go(); }); on('afOne', () => { two = false; delete D.y2; delete D.amt2; go(); });
        on('afOk', () => { const z = A.cleanAdd({ ...D, id: D.id || 1 }); if (!z) return; if (dup && !sure) { sure = true; return go(); } z.id = isNew ? Math.max(0, ...m.add.map(q => q.id)) + 1 : D.id; closeSheet(); if (ownView !== 'all') { ownView = 'all'; } put({ ...m, add: isNew ? [...m.add, z] : m.add.map(q => q.id === z.id ? z : q) }); });
        on('afDel', () => { closeSheet(); put({ ...m, add: m.add.map(q => q.id === D.id ? { ...q, on: false } : q) }); });
      });
    }; go();
  }
  return { load, save, base, ans, fromOwn, fromRows, realChanged, names, open, count: () => A.empty(m) ? 0 : names().length, get: () => A.empty(m) ? null : m, put: (x) => { m = A.clean(x); save(); }, GROUPS: (k) => A.CARD[k] };
})();
