/* 세금·연금 미리 준비 앱 — 「받은 파일로 채우기」 화면 (26.12.29, 판 2.1)
 * 단추를 누르면 폰의 파일 고르기가 바로 열린다. 여러 개를 한 번에 골라도 되고, 어느 파일인지는 앱이 알아낸다. 컴퓨터에서는 아무 데나 끌어다 놓는다.
 * 넣기 전에 「지금 값 → 새 값」을 보이고, 처음에는 다 켜 둔다. 넣은 뒤에는 모두, 또는 하나씩 되돌린다. 못 읽은 칸은 까닭과 함께 직접 넣는 곳으로 바로 간다.
 * 파일과 암호는 이 폰 밖으로 안 나가고, 파일과 암호는 어디에도 안 남긴다(남는 것은 넣은 숫자뿐). 여는 일은 file-open.js, 숫자 찾기는 file-find.js(고른 뒤에만 불러옴).
 */
'use strict';
const FileUI = (() => {
  const VQ = (() => { const s = document.currentScript || document.querySelector('script[src^="file-ui.js"]'); return s && s.src && s.src.includes('?') ? s.src.slice(s.src.indexOf('?')) : ''; })();
  let kept = null;   // 알림을 닫은 뒤에도 「숫자 고치기」에서 되돌릴 수 있게 둔 마지막 묶음
  let S = null, last = null, busy = 0;   // S: 고른 파일들과 찾은 것, last: 방금 넣은 것(되돌리기와 못 채운 칸)
  const mode = () => own ? 'own' : !isSample && !isOwn && toolRows ? 'sheet' : 'fresh';
  // 파일 받는 법. 화면 이름은 공개된 안내에서 본 것. 사람마다 다르면 「안내」를 염
  const HOW = {
    bank: { e: '🏦', n: '뱅크샐러드', f: '모아 둔 돈, 연금통장, 생활비', w: ['ps', 'living', 'assets'], s: ['뱅크샐러드 앱에서 <b>가계부</b>를 열어요.', '위쪽 <b>톱니바퀴</b>를 누르고 <b>파일로 받기</b>를 눌러요.', '기간은 가장 길게(1년) 골라요.'], u: 'https://help.banksalad.com/207', l: '뱅크샐러드 안내 보기' },
    pension: { e: '🪙', n: '통합연금포털', f: '국민연금, 연금보험', w: ['np', 'pv'], s: ['로그인하고 <b>내 연금조회·재무설계</b> → <b>내연금조회</b>를 눌러요.', '<b>예시 연금액</b>에서 <b>엑셀 다운로드</b>를 눌러요. 옆의 <b>예시연금액 다운로드(인쇄용)</b>도 돼요.'], t: '처음 쓰면 신청하고 며칠(3영업일쯤) 뒤에 나와요.', u: 'https://www.fss.or.kr/fss/lifeplan/anntyLogin/list.do?menuNo=200945', l: '통합연금포털 열기' },
    wage: { e: '🧾', n: '원천징수영수증', f: '한 달 월급', w: ['pay'], s: ['홈택스에서 <b>My홈택스</b> → <b>연말정산·지급명세서</b> → <b>지급명세서 등 제출내역</b>을 눌러요.', '가장 새 해의 <b>지급명세서 보기</b>를 눌러요.', '<b>인쇄</b>에서 <b>PDF로 저장</b>을 골라요.'], t: '지난해 것은 3월 중순부터 나와요. 회사에서 받은 PDF도 돼요.', u: 'https://www.hometax.go.kr', l: '홈택스 열기' },
    simple: { e: '📑', n: '연말정산 간소화', f: '월세', sf: '연금통장에 해마다 넣는 돈', w: ['rentPay'], s: ['홈택스에서 <b>장려금·연말정산·기부금</b> → <b>연말정산간소화</b>를 눌러요.', '<b>소득·세액공제 자료 조회</b>에서 <b>한 번에 내려받기</b>를 눌러요.'], u: 'https://www.hometax.go.kr', l: '홈택스 열기' } };
  // 아직 안 넣은 칸을 많이 채우는 파일부터
  const order = () => { const a = own && own.a, left = (k) => !a ? 1 : OwnProfile.SOFT.includes(k) ? a.soft.includes(k) ? 1 : 0 : a[k] !== null || k === 'rentPay' && a.home ? 0 : k === 'np' ? 1 : 0.4; return Object.keys(HOW).map((k, i) => [k, HOW[k].w.reduce((s, q) => s + left(q), 0) - i / 100]).sort((x, y) => y[1] - x[1]).map(x => x[0]); };

  // ---------- 파일 고르기 ----------
  function pick() {
    const i = document.createElement('input'); i.type = 'file'; i.multiple = true; i.id = 'fuFile'; i.accept = '.xlsx,.xls,.pdf,.zip,.csv,.html,.htm,.json,application/octet-stream'; i.style.display = 'none'; document.body.appendChild(i);
    i.onchange = () => { const l = [...i.files || []]; i.remove(); if (l.length) take(l); }; i.addEventListener('cancel', () => { i.remove(); if (!S) how(); }); i.click();   // 고를 파일이 없어서 그냥 닫은 사람에게는 받는 법을 보임
  }
  function how() {
    const l = order(), sh = mode() === 'sheet'; sheet('파일은 여기서 받아요', `<p>아래 ${l.length}가지 파일을 읽어서 숫자를 채워요. 다른 파일은 못 읽을 수 있어요. 하나만 있어도 돼요. 빈칸을 많이 채우는 것부터 적었어요.</p>${l.map((k, i) => { const h = HOW[k]; return `<details class="fu-h"${i ? '' : ' open'} name="fuHow"><summary><span aria-hidden="true">${h.e}</span><span><b>${h.n}</b><small>${sh && h.sf || h.f}</small></span></summary><ol>${h.s.map(x => `<li>${x}</li>`).join('')}</ol>${h.t ? `<p class="small">${h.t}</p>` : ''}<a class="chip fu-a" href="${h.u}" target="_blank" rel="noopener">${h.l}</a></details>`; }).join('')}<p class="small">안드로이드 폰에서는 파일 하나를 길게 누르면 여러 개를 함께 고를 수 있어요. 메뉴 이름은 26년 12월에 찾아본 것이라 조금 다를 수 있어요.</p><button class="primary ow-c" id="fuPick">받은 파일 고르기</button>`, () => on('fuPick', () => { closeSheet(); pick(); }));
  }

  // ---------- 읽기 ----------
  const need = (f) => new Promise((ok, no) => { const s = document.createElement('script'); s.src = f + VQ; s.onload = ok; s.onerror = no; document.head.appendChild(s); });
  async function tools() {
    if (!window.FileOpen) await need('file-open.js'); if (!window.FileFind) await need('file-find.js'); const at = new URL('pdf/', location.href).href;
    FileOpen.setPdf(async () => { const lib = await import(at + 'pdf.min.mjs'); lib.GlobalWorkerOptions.workerSrc = at + 'pdf.worker.min.mjs'; return { lib, cMapUrl: at + 'cmaps/' }; });
  }
  const BAD = { kind: '이 앱이 모르는 파일이에요', image: '글자가 아니라 사진으로 된 PDF예요. 홈택스에서 「PDF로 저장」으로 다시 받아 주세요', photo: '사진은 못 읽어요. 엑셀이나 PDF로 받아 주세요', big: '파일이 너무 커요', broken: '파일이 깨져서 못 열었어요. 다시 받아 주세요', none: '이 앱이 채울 숫자가 없는 파일이에요' };
  const shell = (title, body, foot) => { ownView = 'file'; const el = full(`<div class="pk-head"><button class="pk-x" id="fuX" aria-label="닫기">✕</button><b>${title}</b><span></span></div><div class="pk-body fu">${body}</div>${foot ? `<div class="pk-foot">${foot}</div>` : ''}`); on('fuX', stop); return el; };
  const stop = () => { S = null; busy++; closeFull(); };
  const safe = '<p class="small fu-safe">🔒 이 폰 안에서만 읽어요. 파일은 어디로도 안 보내고, 남기지도 않아요.</p>';
  async function take(files) {
    const js = files.find(f => /\.json$/i.test(f.name)); if (js && files.length === 1) { if (js.size > 100000) return importText(''); return importText(await js.text()); }   // 이 앱에서 저장한 파일도 여기서 알아봄
    const my = ++busy; last = null; if (!S) S = { docs: [], bad: [], lock: [], who: {}, mean: {}, pick: {}, off: [], big: false, n: 0 }; shell('파일 읽기', `<div class="card fu-w" role="status"><b>파일 ${files.length}개를 읽는 중이에요</b><p class="small">잠시만 기다려 주세요.</p></div>${safe}`);
    try { await tools(); } catch (e) { S = null; if (my !== busy) return; shell('파일 읽기', '<p class="note bad">읽는 도구를 못 불러왔어요. 인터넷을 보고 다시 눌러 주세요.</p>', '<button class="primary ow-c" id="fuAgain">다시 고르기</button>'); return on('fuAgain', pick); }
    const L = []; for (const f of files.filter(f => !/\.json$/i.test(f.name)).slice(0, 12)) L.push({ name: f.name, size: f.size, b: f.size > 3e7 ? null : new Uint8Array(await f.arrayBuffer()) }); await openAll(L, '', my);
  }
  async function openAll(L, pw, my) {
    for (const x of L) { if (!x.b) { S.bad.push([x.name, BAD.big]); continue; } try { const d = await FileOpen.open(x.name, x.b, pw || undefined, nowYear()); if (my !== busy || !S) return; let any = false; for (const q of d) { const r = FileFind.read(q); if (r.kind) { S.docs.push({ ...r, i: S.n++ }); any = true; } } if (!any) S.bad.push([x.name, BAD.none]); } catch (e) { if (my !== busy || !S) return; if (e.code === 'lock' || e.code === 'pass') { S.lock.push(x); continue; } S.bad.push([x.name, BAD[e.code] || BAD.broken]); } x.b = null; }
    if (S.lock.length) return askPw(!!pw); show();
  }
  // 파일 여는 암호: 잠긴 파일이 있을 때만. 하나를 적으면 잠긴 파일마다 맞춰 보고, 안 맞는 것만 다시 물음
  function askPw(wrong) {
    const L = S.lock, el = shell('파일 읽기', `<h2 tabindex="-1">파일 여는 암호를 적어요</h2><p>${L.map(x => `「${esc(x.name)}」`).join(', ')}${L.length > 1 ? ' 모두에' : '에'} 암호가 걸려 있어요. 파일을 받을 때 정했거나 안내받은 암호예요.</p>
      <input class="al-q fu-pw" id="fuPw" type="text" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" aria-label="파일 여는 암호" placeholder="파일 여는 암호">${wrong ? '<p class="note warn" role="alert">암호가 안 맞아요. 다시 적어 주세요.</p>' : ''}<p class="note ok"><b>로그인 비밀번호가 아니에요.</b><br>은행이나 홈택스 비밀번호는 적지 마세요. 이 암호는 파일을 여는 데 한 번만 쓰고 남기지 않아요.</p>${safe}`, `<button class="primary ow-c" id="fuOpen">파일 열기</button><button class="ow-t" id="fuSkip">${L.length > 1 ? '이 파일들은' : '이 파일은'} 빼기</button>`);
    const i = document.getElementById('fuPw'), go = () => { const v = i.value; if (!v) return i.focus(); i.value = ''; S.lock = []; const my = ++busy; document.getElementById('fuOpen').disabled = true; document.getElementById('fuOpen').textContent = '여는 중이에요'; openAll(L, v, my); };
    i.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); go(); } }; on('fuOpen', go); on('fuSkip', () => { S.lock = []; L.forEach(x => S.bad.push([x.name, '암호가 있어서 안 열었어요'])); show(); }); i.focus();
  }

  // ---------- 넣기 전에 보기 ----------
  const CO = () => { const m = mode(), Y = nowYear(), high = OwnProfile.RULE.highLine.work; if (m === 'sheet') { const v = {}; AllNumbers.sheetItems(toolRows).items.forEach(it => it.f.forEach(f => { v[f.k] = f.v; })); const y = (k) => v[k] ? Number(String(v[k]).slice(0, 4)) : null; return { mode: 'sheet', v, has: (k) => k in v, by: y('birth_self'), spBy: y('birth_spouse'), dual: 'birth_spouse' in v, Y, high }; }
    const d = own ? null : loadDraft(), a = own ? own.a : d ? d.a : { ...OwnProfile.START, soft: [...OwnProfile.SOFT] }, done = d ? d.done : []; return { mode: 'own', fresh: !own, done, a, set: new Set(OwnProfile.SOFT.filter(k => own ? !a.soft.includes(k) : done.includes(k === 'ps' ? 'assets' : k))), by: a.by, spBy: a.spBy, dual: !!a.spouse && a.spouse !== 'none', gone: a.job === 'done', Y, high, npAge: (by) => E.npStartAge(by, `${Math.max(by + 60, 2026)}-01-01`).age }; };
  const fmt = (r, v) => v === null || v === undefined ? '안 넣음' : r.t === 'year' ? `${v}년` : r.t === 'yes' ? v ? '넘어요' : '안 넘어요' : r.t === 'mon' ? v ? `월 ${man(v)}` : '없음' : r.t === 'yr' ? v ? `한 해 ${eokMan(v)}` : '없음' : v ? eokMan(v) : '없음';
  const plan = () => { const c = CO(), p = FileFind.plan(S.docs.map(d => ({ ...d, who: S.who[d.i], mean: S.mean[d.i], pick: S.pick[d.i] })), { ...c, bigIn: S.big }); if (S.fix) p.rows = p.rows.map(r => r.id in S.fix ? { ...r, v: S.fix[r.id], how: '내가 고친 금액', put: Object.fromEntries(Object.entries(r.put).map(([k, v]) => [k, typeof v === 'number' ? S.fix[r.id] : v])) } : r); return p; };
  function show() {
    const p = S.p = plan(), dual = CO().dual, n = p.rows.filter(r => !S.off.includes(r.id)).length, all = p.rows.length, canPut = mode() !== 'sheet' || AllUI.canSave(), files = [...new Set(S.docs.map(d => FileFind.NAME[d.kind]))];
    const row = (r) => { const on_ = !S.off.includes(r.id); return `<div class="fu-r${on_ ? '' : ' off'}"><button data-fu="${r.id}" role="switch" aria-checked="${on_}" aria-label="${esc(r.name)} 넣기"><span class="fu-t"><b>${esc(r.name)}</b><span class="fu-v"><s>${esc(fmt(r, r.was))}</s> <i aria-hidden="true">→</i><span class="fu-hid">에서</span> <b class="num">${esc(fmt(r, r.v))}</b></span><small>${esc(r.file)} · ${esc(r.how)}</small></span><i class="fu-sw" aria-hidden="true"></i></button>${['mon', 'won', 'yr'].includes(r.t || 'won') && Object.values(r.put).filter(v => typeof v === 'number').length === 1 ? `<button class="al-no fu-fx" data-fufix="${r.id}">금액 고치기</button>` : ''}${r.big ? `<p class="small fu-big">한 번에 300만원 넘게 쓴 ${r.big.n}건(${eokMan(r.big.v)})은 ${r.big.on ? '넣어서 셈했어요' : '뺐어요'}. <button class="al-no" data-fubig="1">${r.big.on ? '다시 빼기' : '넣어서 셈하기'}</button></p>` : ''}</div>`; };
    const whoRow = dual ? S.docs.filter(d => p.who[d.i][0] !== 'ask' && p.who[d.i][1]).map(d => { const w = p.who[d.i][0]; return `<div class="fu-who"><span>${FileFind.NAME[d.kind]} 파일은 ${w === 'me' ? '내 것' : '배우자 것'}으로 봤어요</span><button class="chip" data-fuwho="${d.i}" data-v="${w === 'me' ? 'sp' : 'me'}">${w === 'me' ? '배우자 것' : '내 것'}으로</button></div>`; }).join('') : '';
    const bad = S.bad.map(([f, t]) => `<p class="note warn"><b>${esc(f)}</b><br>${esc(t)}.</p>`).join('');
    const ask = p.ask.map((q, i) => `<div class="card fu-ask"><b>${esc(q.t)}</b>${q.why ? `<p class="small">${esc(q.why)}.</p>` : ''}<div class="chips">${q.opts.map((o, j) => `<button class="chip" data-fuq="${i}" data-j="${j}">${esc(o[1])}</button>`).join('')}</div></div>`).join('');
    const same = p.same.length ? `<p class="small">이미 같은 값이라 그대로 두는 칸: ${p.same.map(r => esc(r.name)).join(', ')}</p>` : '', links = !all && !p.ask.length;
    const el = shell('받은 파일로 채우기', `${all ? `<h2 tabindex="-1">${files.length > 1 ? `파일 ${files.length}개` : esc(files[0])}에서 <em>${all}칸</em>을 찾았어요</h2><p class="note warn fu-n">아직 진짜 파일로 시험하기 전이에요. 숫자가 맞는지 한 번 봐 주세요.</p>` : p.ask.length ? '<h2 tabindex="-1">하나만 알려 주세요</h2>' : `<h2 tabindex="-1">${p.same.length ? '바꿀 숫자가 없어요' : '채울 숫자를 못 찾았어요'}</h2>`}${ask}${all ? `<div class="card fu-l">${p.rows.map(row).join('')}</div>` : ''}${whoRow}${same}${links ? missHtml(p.miss) : p.miss.length ? `<p class="small">못 채운 칸 ${p.miss.length}개는 넣은 뒤에 바로 이어서 볼 수 있어요: ${p.miss.map(m => esc(m.name)).join(', ')}</p>` : ''}${bad}${safe}`,
      `${all ? `<button class="primary ow-c" id="fuPut"${n ? '' : ' disabled'}>${canPut ? `${n}칸 넣기` : `${n}칸 「해 보기」에 넣기`}</button>` : ''}<button class="${all || p.ask.length ? 'ow-t' : 'primary ow-c'}" id="fuMore">${all || S.docs.length ? '다른 파일도 고르기' : '파일 다시 고르기'}</button>${all || p.ask.length ? '' : '<button class="ow-t" id="fuHow">파일 받는 법 보기</button>'}`);
    const A = (q, f) => el.querySelectorAll(q).forEach(b => b.onclick = () => f(b)), again = (sel) => { const y = el.querySelector('.pk-body').scrollTop; show(); const b = document.querySelector('#own .pk-body'); b.scrollTop = y; const x = sel && document.querySelector(sel); if (x) x.focus({ preventScroll: true }); };
    A('[data-fu]', b => { const k = b.dataset.fu; S.off = S.off.includes(k) ? S.off.filter(x => x !== k) : [...S.off, k]; again(`[data-fu="${k}"]`); }); A('[data-fufix]', b => { const r = p.rows.find(x => x.id === b.dataset.fufix); Num.open({ t: `${r.name}, 얼마예요?`, sub: r.t === 'yr' ? '한 해 금액이에요.' : r.t === 'mon' ? '한 달 금액이에요.' : '', v: r.v, done: (v) => { S.fix = { ...S.fix, [r.id]: v }; again(); } }); }); A('[data-fubig]', () => { S.big = !S.big; again('[data-fubig]'); }); A('[data-fuwho]', b => { S.who[b.dataset.fuwho] = b.dataset.v; again(); });
    A('[data-fuq]', b => { const q = p.ask[b.dataset.fuq]; S[q.k][q.doc] = q.opts[b.dataset.j][0]; again(); }); bindMiss(el, p.miss); on('fuPut', put); on('fuMore', pick); on('fuHow', how);
  }

  // ---------- 못 채운 칸: 까닭과 직접 넣는 곳 ----------
  const SHEETGO = { living: 'living|월', ps: 'acct_nh|잔액', np: 'np_self|월', spNp: 'np_spouse|월', assets: 'assets_fin' };
  const canGo = (k) => !!k && (mode() === 'own' || mode() === 'sheet' && k in SHEETGO && AllNumbers.sheetItems(toolRows).items.some(i => i.id === SHEETGO[k]));
  const missHtml = (l) => l.length ? `<div class="card fu-m" data-noasm="1"><h3>파일로 못 채운 칸 ${l.length}</h3>${l.map((m, i) => { const t = `<span><b>${esc(m.name)}</b><small>${esc(m.why)}</small></span>`; return canGo(m.go) ? `<button class="al-r" data-fum="${i}">${t}<b>직접 넣기</b><i aria-hidden="true"></i></button>` : `<div class="al-r">${t}</div>`; }).join('')}</div>` : '';
  const bindMiss = (el, l) => el.querySelectorAll('[data-fum]').forEach(b => b.onclick = () => { const k = l[b.dataset.fum].go; stop(); goCell(k); });
  function goCell(k) { if (mode() === 'sheet') { AllUI.open(); return AllUI.edit(SHEETGO[k]); } const c = { pv: 'etc', rentPay: 'etc', spousePay: own.a.spouse === 'work' ? 'pay2' : 'fam', spouse: 'fam' }[k]; return c ? openSay('mine', c, true) : fixNum(k); }

  // ---------- 넣기와 되돌리기 ----------
  const ageT = (a) => a === null ? `${profile.assume.horizonAge || 100}세까지 남아요` : `${a}세까지 써요`;
  async function put() {
    const p = S.p, L = p.rows.filter(r => !S.off.includes(r.id)), m = mode(), a0 = res.summary.depletionAge; if (!L.length) return; const vals = Object.assign({}, ...L.map(r => r.put));
    if (m === 'sheet') {
      if (!AllUI.canSave()) { const q = AllUI.get(); AllUI.put({ ...q, set: { ...q.set, ...vals } }); stop(); recompute(); renderAll(); return AllUI.open(); }
      const r = await AllUI.fill({ set: vals }); if (!r.ok) { const b = document.querySelector('#own .pk-body'); if (b) b.insertAdjacentHTML('afterbegin', `<p class="note bad" role="alert">${r.err}</p>`); return; }
      last = { m, L, miss: p.miss, a0, id: r.id, back: [] };
    } else {
      const fb = (p.rows.find(r => r.put.by) || { put: {} }).put.by, by1 = CO().a.by; if (vals.pvFrom && fb && !vals.by && by1 && fb !== by1) vals.pvFrom += by1 - fb;   // 태어난 해를 뺐으면 「몇 세부터」를 그대로 둠
      const d = CO(), before = { ...d.a, soft: [...d.a.soft] }, a = { ...before, ...vals, soft: before.soft.filter(k => !(k in vals)) };
      if (m === 'own' && vals.by && d.a.by && vals.by !== d.a.by && !S.byOk) { S.byOk = true; return sheet('누구 파일인가요?', `<p>파일은 <b>${vals.by}년생</b>인데 지금 넣은 숫자는 <b>${d.a.by}년생</b>이에요.</p><button class="primary ow-c" id="fuBy1">같은 사람이에요, 넣기</button><button class="chip" id="fuBy2">태어난 해는 빼고 넣기</button><button class="chip" id="fuBy3">다른 사람 파일이에요, 안 넣기</button>`, () => { on('fuBy1', () => { closeSheet(); put(); }); on('fuBy2', () => { S.off = [...S.off, ...S.p.rows.filter(r => r.put.by).map(r => r.id)]; closeSheet(); put(); }); on('fuBy3', () => { closeSheet(); stop(); }); }); }
      if (m === 'fresh') {   // 처음 넣는 사람: 찾은 칸은 채운 것으로 두고 남은 빈칸만 물음
        const done = new Set(d.done.length ? d.done : ['who']), to = { by: ['by'], pay: ['pay', 'job'], high: ['high'], living: ['living'], np: ['np'], spousePay: ['fam', 'pay2'] }; Object.keys(vals).forEach(k => (to[k] || []).forEach(q => done.add(q))); if ('assets' in vals && 'ps' in vals) done.add('assets'); if (vals.spBy) done.add('spB');
        const old = JSON.stringify({ a: before, done: d.done }); putDraft(JSON.stringify({ a, done: [...done] })); last = { m, L, miss: p.miss, old: d.done.length ? old : null, by: (p.rows.find(r => r.put.by) || { put: {} }).put.by || null }; S = null; return openQ();
      }
      const c = OwnProfile.clean(a); if (!c) return; own = { a: c, at: 'assets' in vals || 'ps' in vals ? localDay() : own.at }; try { sessionStorage.removeItem('tp_sample'); } catch (e) {} FutureUI.seen(); ownChanged(); last = { m, L, miss: p.miss, a0, id: AllUI.lastId(), before, now: own.a, back: [] };
    }
    S = null; closeFull(); switchTab('0'); renderAll(); window.scrollTo(0, 0); const n = document.getElementById('fuNote'); if (n) n.focus({ preventScroll: true });
  }
  async function backAll() { const l = last, left = l.L.filter(r => !l.back.includes(r.id)); if (l.back.length || !await AllUI.back(l.id)) if (!await undo(l, left)) return; last = null; renderAll(); }
  async function undo(l, R) {   // 고른 칸만 넣기 전 값으로. 남아 있는 칸과 함께 바뀐 값은 그대로 둠
    const live = l.L.filter(x => !R.includes(x) && !l.back.includes(x.id)), keys = [...new Set(R.flatMap(r => Object.keys(r.put)))].filter(k => !live.some(x => k in x.put));
    if (l.m === 'sheet') { const v = {}; R.forEach(r => Object.keys(r.put).forEach(k => { v[k] = r.was; })); const q = await AllUI.fill({ set: v }); if (!q.ok) sheet('되돌리지 못했어요', `<p>${q.err}</p>`); return q.ok; }
    const a = { ...own.a, soft: [...own.a.soft] }; for (const k of keys) { a[k] = l.before[k]; if (l.before.soft.includes(k) && !a.soft.includes(k)) a.soft.push(k); } const c = OwnProfile.clean(a); if (!c) return false; own = { ...own, a: c }; ownChanged(); return true;
  }
  // 첫 화면 맨 위에 한 번: 몇 칸을 넣었고 답이 어떻게 바뀌었는지, 되돌리기, 못 채운 칸
  function note() {
    if (!last || last.m === 'fresh' || last.m !== mode()) return ''; const l = last, n = l.L.length - l.back.length, a1 = res.summary.depletionAge;
    return `<div class="card fu-d" id="fuNote" tabindex="-1" role="status" data-noasm="1"><div class="fu-dh"><b>✓ 파일에서 ${n}칸을 넣었어요</b><button class="pk-x" id="fuOk" aria-label="닫기">✕</button></div><p class="small">${l.a0 === a1 ? `답은 그대로예요. ${ageT(a1)}.` : `답이 바뀌었어요. ${ageT(l.a0).replace(/ (남아요|써요)$/, '')} → ${ageT(a1)}.`} <em class="ez-k">가정</em></p>
      <details class="sy-d"${l.see ? ' open' : ''} id="fuSee"><summary>넣은 칸 보기와 되돌리기</summary>${l.L.map(r => `<div class="al-r"><span><b${l.back.includes(r.id) ? ' class="al-un"' : ''}>${esc(r.name)}</b><small>${esc(fmt(r, r.was))} → ${esc(fmt(r, r.v))}</small></span>${l.back.includes(r.id) ? '<b>되돌림</b>' : `<button class="chip" data-fub="${r.id}">되돌리기</button>`}</div>`).join('')}<button class="al-sv" id="fuAll">모두 되돌리기</button></details></div>${missHtml(l.miss = l.miss.filter(m => !l.now || !m.go || JSON.stringify([own.a[m.go], own.a.soft.includes(m.go)]) === JSON.stringify([l.now[m.go], l.now.soft.includes(m.go)])))}`;
  }
  function bind() {
    const box = document.getElementById('fuNote'), all = (q, f) => document.querySelectorAll(q).forEach(b => b.onclick = () => f(b)); all('[data-fugo]', pick); all('[data-fukept]', async () => { last = kept; kept = null; await backAll(); if (ownView) openMine(); }); all('[data-fuhow]', how); if (!box) return; const l = last;
    on('fuOk', () => { kept = last; last = null; renderAll(); }); on('fuAll', backAll); const d = document.getElementById('fuSee'); d.ontoggle = () => { l.see = d.open; }; box.querySelectorAll('[data-fub]').forEach(b => b.onclick = async () => { const r = l.L.find(x => x.id === b.dataset.fub); if (await undo(l, [r])) l.back.push(r.id); l.see = true; if (l.back.length === l.L.length) last = null; renderAll(); });
    document.querySelectorAll('[data-fum]').forEach(b => b.onclick = () => goCell(l.miss[b.dataset.fum].go));
  }
  // 빈칸 채우기 화면에서: 파일이 채운 칸 수
  const noteQ = () => { if (!last || last.m !== 'fresh') return ''; const n = last.L.length; return `<p class="note ok fu-q"><span>✓ 파일에서 <b>${n}칸</b>을 채웠어요. 남은 빈칸만 골라요.</span><button class="chip" id="fuQb">되돌리기</button></p>`; };
  const bindQ = () => on('fuQb', () => { const o = last.old; last = null; if (o) putDraft(o); else dropDraft(); openQ(); });

  // ---------- 들어오는 곳 ----------
  // 처음 넣는 사람이 파일의 태어난 해만 뺐을 때, 파일의 나이를 셈한 해
  const fileBy = () => { const r = last && last.m === 'fresh' && !last.L.some(x => x.put.by) ? last.by : null; return r; };
  const btn = (small) => `${kept && kept.m === mode() ? `<button class="chip" data-fukept="1">파일로 넣은 ${kept.L.length - kept.back.length}칸 모두 되돌리기</button>` : ''}<div class="fu-go"><button class="al-add" data-fugo="1"><span aria-hidden="true">📂</span><span><b>받은 파일로 한 번에 채우기</b><small>${small || '엑셀이나 PDF를 고르면 앱이 알아서 넣어요'}</small></span></button><button class="al-no" data-fuhow="1">파일은 어디서 받아요?</button></div>`;
  // 컴퓨터에서는 앱 아무 데나 끌어다 놓기
  function drop() {
    let d = 0; const has = (e) => e.dataTransfer && [...e.dataTransfer.types || []].includes('Files'), veil = (on_) => { let v = document.getElementById('fuDrop'); if (!on_) { if (v) v.remove(); return; } if (!v) { v = document.createElement('div'); v.id = 'fuDrop'; v.innerHTML = '<b>여기에 놓으면 앱이 읽어요</b><span>여러 개를 한 번에 놓아도 돼요</span>'; document.body.appendChild(v); } };
    window.addEventListener('dragenter', e => { if (has(e)) { d++; veil(true); } }); window.addEventListener('dragleave', e => { if (has(e) && --d <= 0) { d = 0; veil(false); } }); window.addEventListener('dragover', e => { if (has(e)) e.preventDefault(); });
    window.addEventListener('drop', e => { if (!has(e)) return; e.preventDefault(); d = 0; veil(false); const l = [...e.dataTransfer.files]; if (l.length && !document.getElementById('whyDlg').hasAttribute('open')) take(l); });
  }
  drop();
  return { fileBy, pick, how, take, note, bind, noteQ, bindQ, btn, _: { state: () => S, last: () => last } };
})();
