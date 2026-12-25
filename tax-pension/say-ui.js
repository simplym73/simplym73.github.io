/* 세금·연금 미리 준비 앱 — 내 상황 넣기: 문장의 빈칸을 하나씩 눌러 채운다 (26.12.26, 판 1.3)
 * - 모르기 쉬운 세 칸(생활비·퇴직금·국민연금)은 「알아요」와 「몰라요」를 같이 보여 주고, 몰라요면 쉬운 질문 하나로 어림한다(셈은 rough.js).
 * - 처음 넣을 때(q)와 다시 와서 고칠 때(mine)가 같은 화면이다. 답은 이 폰에만 둔다. own-ui.js·index.html의 함수를 함께 쓴다.
 */
'use strict';
const YOUNG = 19;
// 다른 화면에서 부르는 이름 → 문장의 칸
const SAY_OF = { who: 'who', by: 'by', spouse: 'fam', pay: 'pay', living: 'living', assets: 'assets', quit: 'quit', sev: 'sev', np: 'np' };
Object.assign(chipsOf, { pay2: [100, 150, 200, 250, 300, 400], endPay: [30, 50, 100, 150, 200, 300], left: [0, 30, 50, 100, 150, 200, 300, 500], sev: [3000, 5000, 10000, 15000, 20000, 30000], np: [50, 70, 100, 130, 160, 200], assets: [0, 1000, 3000, 5000, 10000, 20000, 30000, 50000, 100000] });
const LIMS = { ...LIMO, pay2: [10 * W, 5000 * W], left: [-500 * W, 3000 * W], sev: [0, 200000 * W], np: [0, 400 * W], assets: [0, 1000000 * W] };
const wonL = (v) => v < 0 ? `${man(-v)} 모자라요` : v ? man(v) : '없어요';
const total = (a) => a.assets + a.ps;                                  // 모은 돈 칸은 연금통장까지 더한 금액
const incOf = (a) => a.pay + (a.spouse === 'work' ? a.spousePay || 0 : 0);
const famOf = (a) => a.spouse === 'work' ? 'two' : a.spouse && a.spouse !== 'none' ? 'one' : 'solo';
const FAMW = (a) => a.job === 'done' ? { solo: '혼자', one: '부부', two: '배우자만 직장인' } : { solo: '혼자', one: '외벌이', two: '맞벌이' };
const cellsOf = (a) => ['who', 'by', 'fam', 'pay', ...(a.spouse === 'work' ? ['pay2'] : []), 'living', 'endPay', 'assets', ...(a.job === 'done' ? [] : ['quit']), ...(a.job === 'work' ? ['sev'] : []), 'np', ...(a.spouse === 'work' ? ['sLeft'] : [])];
const knowOf = (k, a) => k === 'living' ? (a.left !== null ? 'no' : a.soft.includes('living') ? '' : 'yes')
  : k === 'sev' ? (a.ten !== null ? 'no' : a.sev === 0 ? 'zero' : a.sev !== null || a.sevNow !== null ? 'yes' : '') : a.worked !== null ? 'no' : a.np === 0 ? 'zero' : a.np !== null ? 'yes' : '';
const roughOf = (k, a) => k === 'living' ? a.left !== null || a.soft.includes('living') : k === 'sev' ? a.sev === null : k === 'np' ? a.np === null : k === 'quit' ? a.quit === null : k === 'fam' ? a.spouse === null : k === 'pay' || k === 'assets' ? a.soft.includes(k) && a.job !== 'done' : k === 'pay2' ? !a.spousePay : k === 'sLeft' ? a.spouseUntil === null : false;
const gOf = (a) => OwnProfile.guess(OwnProfile.clean({ ...a, by: a.by || 1975, assets: a.assets || 0 }), E, localDay());
const livOf = (a) => a.left !== null ? Math.max(1e5, Rough.living(a)) : a.living;

// ---------- 넣던 답은 이 창을 닫을 때까지 남김 ----------
const DRAFT = 'tp_draft', dropDraft = () => { try { sessionStorage.removeItem(DRAFT); } catch (e) {} };
function loadDraft() {
  try { const d = JSON.parse(sessionStorage.getItem(DRAFT) || 'null'); if (!d || !d.a || !Array.isArray(d.done)) return null;
    const a = OwnProfile.clean({ ...d.a, by: d.a.by || 1970 }); return a ? { a: { ...a, by: d.a.by ? a.by : null }, done: d.done.filter(k => typeof k === 'string' && k.length < 9) } : null; } catch (e) { return null; }
}
const nextCell = () => cellsOf(Q.a).find(k => !Q.done.includes(k)) || null;
function openQ() {
  const d = own ? null : loadDraft(), a = d ? d.a : { ...OwnProfile.START, soft: [...OwnProfile.SOFT], ...(own ? own.a : {}) };
  Q = { mode: 'first', a, done: d ? d.done : ['who'], dec: a.by ? Math.floor(a.by / 10) * 10 : null, know: {}, one: false }; Q.open = nextCell(); drawSay();
}
function openSay(mode, k, one) { const a = { ...own.a, soft: [...own.a.soft] }; Q = { mode, a, done: cellsOf(a), open: k || null, know: {}, one: !!one, dec: Math.floor(a.by / 10) * 10 }; drawSay(); }
const openMine = () => openSay('mine', null, false);
function ownDepth() { if (ownView !== 'q' && ownView !== 'mine') return 1; const c = cellsOf(Q.a), i = Q.open ? c.indexOf(Q.open) : c.length; return Q.mode === 'first' ? (own ? 1 : 2) + Math.max(0, i - 1) : 1 + (Q.open && !Q.one ? 1 : 0); }
function ownBack() {
  if (ownView !== 'q' && ownView !== 'mine') return closeFull();
  if (Q.mode === 'mine') { if (!Q.open || Q.one) return closeFull(); return openSay('mine'); }
  const c = cellsOf(Q.a), i = Q.open ? c.indexOf(Q.open) : c.length;
  if (i <= 1) return own ? closeFull() : openNotice();
  Q.open = c[i - 1]; drawSay();
}

// ---------- 문장 ----------
function blank(k, txt) {
  const a = Q.a, has = Q.done.includes(k), now = Q.open === k, r = has && roughOf(k, a);
  const pill = r && !now && ['living', 'sev', 'np'].includes(k) ? '<em class="ow-b est">어림</em>' : '';
  return `<span class="sy-w"><button class="sy-b${now ? ' now' : !has ? ' no' : r ? ' est' : ''}" data-say="${k}"${now ? ' aria-current="true"' : ''}>${has ? txt : now && !['who', 'by', 'fam'].includes(k) ? '얼마' : '고르기'}</button>${pill}</span>`;
}
function sentence() {
  const a = Q.a, who = { me: '나', mom: '어머니', dad: '아버지', try: '연습' }[a.who], g = gOf(a), fam = FAMW(a)[famOf(a)], Y = nowYear(), yrs = (y) => `${Math.max(0, y - Y)}년`;
  const L = [`${blank('who', who)}${a.who === 'try' ? '은' : '는'} ${blank('by', `${a.by}년생`)}, ${blank('fam', fam)}${/인$/.test(fam) ? '이에요' : '예요'}.`,
    a.job === 'done' ? `일은 ${blank('pay', '그만뒀어요')}.` : a.job === 'self' ? `한 달에 ${blank('pay', man(a.pay))} 벌고` : `월급은 ${blank('pay', man(a.pay))} 받고`,
    a.spouse === 'work' ? `배우자는 ${blank('pay2', a.spousePay ? man(a.spousePay) : '안 넣음')} 받고` : '',
    `한 달에 ${blank('living', man(livOf(a)))} 써요.`,
    a.endPay && Q.done.includes('endPay') ? `대출·학원비는 ${blank('endPay', `월 ${man(a.endPay)}, ${yrs(a.endUntil)} 더`)}.` : `대출·학원비는 ${blank('endPay', '없어요')}.`,
    `연금통장까지 ${blank('assets', total(a) ? eokMan(total(a)) : '0원')} 모았어요.`,
    a.job === 'done' ? '' : `일은 ${blank('quit', `${g.quit}세`)}까지 할래요.`,
    a.job !== 'work' ? '' : a.sev === 0 || !Q.done.includes('sev') ? `퇴직금은 ${blank('sev', '없어요')}.` : `퇴직할 때 ${blank('sev', eokMan(a.sev ?? g.sev))} 받고`,
    `국민연금은 ${a.np !== 0 && Q.done.includes('np') ? '지금 돈 ' : ''}${blank('np', a.np === 0 ? '없어요' : (a.np ?? g.np) ? `월 ${man(a.np ?? g.np)}` : '못 받아요')}.`,
    a.spouse === 'work' ? `배우자는 ${blank('sLeft', yrs(a.spouseUntil ?? a.by + 65))} 더 벌어요.` : ''];
  return `<div class="card sy-s">${L.filter(Boolean).map(x => `<p>${x}</p>`).join('')}</div>`;
}

// ---------- 결론의 폭 ----------
const sayRun = (pk, tr) => (x) => { const c = TaxPensionScenario.apply(OwnProfile.build(x, E, localDay(), HP).profile, pk, E, nowYear()).profile; return P.run(E, tr && tr.length ? withTries(c).profile : c, { quiet: true }).summary.depletionAge ?? 101; };
function rangeOf(aIn, pk = {}, tr = []) { const a = OwnProfile.clean(aIn); if (!a) return null; const g = OwnProfile.guess(a, E, localDay()); return Rough.range(a, { living: a.living, sev: a.sev ?? g.sev, np: a.np ?? g.np }, sayRun(pk, tr)); }
let rgT = 0, rgKey = '', rgVal = null;
const rangeNow = (a) => { const k = JSON.stringify(a); if (k !== rgKey) { rgKey = k; rgVal = rangeOf(a); } return rgVal; };
// 첫 화면에 적는 폭(바꿔 본 값까지 넣어 셈함)
let mrKey = '', mrVal = null;
const mainRange = () => { if (!isOwn) return null; const k = JSON.stringify([own, picks, tries]); if (k !== mrKey) { mrKey = k; mrVal = rangeOf(own.a, picks, tries); } return mrVal; };
function rangeCard() {
  const c = cellsOf(Q.a), left = c.filter(k => !Q.done.includes(k)).length;
  if (left) return `<div class="card sy-r"><b>빈칸을 다 채우면 여기에 답이 나와요</b><div class="ez-life"><i style="width:${Math.round((c.length - left) / c.length * 100)}%"></i></div><p class="small">${c.length}칸 가운데 ${left}칸 남았어요. 몰라도 어림해 드려요.</p></div>`;
  return `<div class="card sy-r" data-noasm="1"><div class="sy-rt"><b class="num" id="syAge" aria-live="polite">셈하는 중</b><span id="syWide"></span></div><div class="sy-bar"><i id="syBar"></i></div><div class="ez-ax"><span>60세</span><span>70세</span><span>80세</span><span>90세</span><span>100세</span></div><p class="small"><em class="ez-k">가정</em> 물가 해마다 ${OwnProfile.RULE.infl * 100}%, 돈이 불어나는 비율 ${OwnProfile.RULE.ret * 100}%. 파란 막대는 넣은 숫자가 조금 틀릴 때의 폭이에요. 앞날에 따라 달라지는 폭은 결과에서 보여요.</p></div>`;
}
function fillRange() {
  clearTimeout(rgT); rgT = setTimeout(() => {
    const e = document.getElementById('syAge'); if (!e || !Q) return; const r = rangeNow(Q.a), b = document.getElementById('syBar'), x = (v) => Math.max(0, Math.min(100, (v - 60) / 40 * 100)); if (!r) return;
    e.textContent = r.mid > 100 ? '100세까지 남아요' : `약 ${r.mid}세까지 써요`; const sw = document.getElementById('syWide'); if (sw) sw.textContent = r.lo === r.hi ? '' : `숫자가 조금 틀리면 ${FutureUI.range(r.lo, r.hi)}`; const l = Math.min(97, x(r.lo)); b.style.left = l + '%'; b.style.width = Math.max(3, x(r.hi) - l) + '%';
  }, 60);
}

// ---------- 칸마다 묻는 말 ----------
const know2 = (k, zero) => { const v = Q.know[k] ?? knowOf(k, Q.a); return `<div class="sy-k${zero ? ' three' : ''}" role="group">${[['yes', '알아요'], ['no', '몰라요'], ...(zero ? [['zero', '없어요']] : [])].map(([x, l]) => `<button data-know="${x}" aria-pressed="${v === x}">${l}</button>`).join('')}</div>`; };
const kv2 = (l) => `<div class="sy-kv">${l.map(([a, b, c]) => `<div${c ? ' class="sum"' : ''}><span>${a}</span><b class="num">${b}</b></div>`).join('')}</div>`;
const years = (k, v, l, n = 4) => `<div class="ow-g" style="--n:${n}">${l.map(y => `<button data-yr="${k}" data-v="${y}" aria-pressed="${v === y}">${y}년</button>`).join('')}</div>`;
const near5 = (v, l) => v === null || l.includes(v) ? l : [...l, v].sort((a, b) => a - b);
const TENS = [1, 3, 5, 10, 15, 20, 25, 30], WKS = [5, 10, 15, 20, 25, 30, 35, 40];
const ASK = {
  who: (a) => ({ t: '누구 숫자를 넣나요?', auto: true, b: `<div class="ow-g" style="--n:2">${[['me', '🙋 나'], ['mom', '👩 어머니'], ['dad', '👨 아버지'], ['try', '✏️ 연습']].map(([x, l]) => `<button data-who="${x}" aria-pressed="${a.who === x}">${l}</button>`).join('')}</div>` }),
  by: (a, w) => { const Y = nowYear(), dec = Q.dec, young = dec !== null && Y - (dec + 9) < YOUNG;
    return { t: w ? `${w}는 몇 년에 태어나셨나요?` : '몇 년에 태어났나요?', auto: true, b: `<div class="ow-g" style="--n:4">${[1940, 1950, 1960, 1970, 1980, 1990, 2000, 2010].map(d => `<button data-dec="${d}" aria-pressed="${dec === d}">${String(d).slice(2)}년대</button>`).join('')}</div>
      ${dec === null || Y - dec < YOUNG ? '' : `<h3>끝자리</h3><div class="ow-g" style="--n:5">${[...Array(10)].map((_, i) => { const y = dec + i, no = Y - y < YOUNG || Y - y > 85; return `<button data-by="${y}" ${no ? 'disabled' : ''} aria-pressed="${a.by === y}">${i}</button>`; }).join('')}</div>`}
      ${young ? `<div class="note warn ow-soft"><span><b>${Y - YOUNG}년생까지만 넣을 수 있어요.</b> 월급을 받기 시작한 뒤의 돈을 셈하는 앱이라서예요.</span>${own ? '' : '<button class="chip" id="owPar">부모님 숫자 넣기</button><button class="chip" id="owSee">가짜 숫자로 구경하기</button>'}</div>` : ''}${dec === 1940 ? `<p class="small">${Y - 85}년생부터 넣을 수 있어요.</p>` : ''}` }; },
  fam: (a) => { const f = Q.done.includes('fam') && a.spouse !== null ? famOf(a) : '', d = a.job === 'done', F = FAMW(a), s = { solo: '배우자가 없어요', one: d ? '배우자도 일을 안 해요' : '배우자는 월급을 안 받아요', two: d ? '배우자는 직장에 다녀요' : '배우자도 월급을 받아요' };
    return { t: '배우자가 있나요?', auto: true, b: ['solo', 'one', 'two'].map(x => `<button class="pk-opt" data-fam="${x}" aria-pressed="${f === x}"><span><b>${F[x]}</b><small>${s[x]}</small></span><i aria-hidden="true"></i></button>`).join('') }; },
  pay: (a, w) => ({ t: a.job === 'done' ? '일을 그만뒀나요?' : w ? `${w}는 한 달에 얼마 버시나요?` : '한 달에 얼마 벌어요?', ok: a.job === 'done' || a.pay > 0,
    b: segO('job', a.job, [['work', '직장인'], ['self', '가게·프리랜서'], ['done', '퇴직했어요']]) + (a.job === 'done' ? '<p class="note">퇴직금을 이미 받았으면 모은 돈에 넣어 주세요.</p>' : `<p class="small">${a.job === 'self' ? '세금과 보험료까지 내고 남는 돈이에요. 달마다 다르면 한 해 평균을 골라요.' : '세금과 보험료를 떼고 통장에 들어오는 돈이에요.'} <b>한 사람 것만</b> 골라요.</p>` + bigStep('pay', eokMan(a.pay), a.pay, ...LIMS.pay) + grid('pay', a.pay)
      + `<details class="sy-d"${a.high !== null ? ' open' : ''}><summary>세금 떼기 전 ${a.job === 'self' ? '한 해 소득' : '연봉'}이 5,500만원보다 많나요?</summary>${segO('high', a.high, [[true, '많아요'], [false, '아니요'], [null, '몰라요']])}<p class="small">연금통장에 넣을 때 돌려받는 세금이 달라져요. 몰라도 돼요.</p></details>`) }),
  pay2: (a) => { const v = a.spousePay || 200 * W; return { t: '배우자는 한 달에 얼마 벌어요?', b: '<p class="small">통장에 들어오는 돈이에요.</p>' + bigStep('pay2', eokMan(v), v, ...LIMS.pay2) + grid('pay2', a.spousePay) }; },
  living: (a, w) => { const m = a.job === 'done' ? 'yes' : Q.know.living ?? knowOf('living', a), v = Rough.living({ ...a, left: a.left ?? 0 }), low = a.left !== null && v < LIMS.living[0];
    const d = m === 'yes' ? '<p class="small">집 전체가 쓰는 돈이에요. 월세, 관리비, 보험료도 넣어요. <b>대출과 학원비는 다음 칸</b>에 넣어요.</p>' + bigStep('living', eokMan(a.living), a.living, ...LIMS.living) + grid('living', a.living) + (a.job !== 'done' && a.living + (a.endPay || 0) > incOf(a) ? '<p class="note warn">버는 돈보다 많이 써요. 맞으면 그대로 두세요. 모자란 만큼 모은 돈에서 빠져요.</p>' : '')
      : m === 'no' ? `<h3>그럼 한 달에 얼마 남아요?</h3><p class="small">저축한 돈과 통장에 그냥 남은 돈을 더해 주세요.</p>${bigStep('left', wonL(a.left ?? 50 * W), a.left ?? 50 * W, ...LIMS.left)}${grid('left', a.left, 4)}${low ? '<p class="note warn">남는 돈이 버는 돈보다 많거나 비슷해요. 다시 골라 주세요.</p>' : kv2([['버는 돈', man(incOf(a))], ['남는 돈', `− ${man(a.left ?? 50 * W)}`.replace('− -', '+ ')], ...(a.endPay ? [['대출·학원비', `− ${man(a.endPay)}`]] : []), ['어림한 생활비', `약 ${man(Rough.living({ ...a, left: a.left ?? 50 * W }))}`, true]])}${Q.done.includes('endPay') ? '' : '<p class="small">다음 칸에서 대출이나 학원비를 넣으면 그만큼 빼고 다시 셈해요.</p>'}` : '';
    return { t: w ? `${w} 댁은 한 달에 얼마 쓰나요?` : '한 달에 얼마 써요?', ok: !!m && !low, b: (a.job === 'done' ? '' : know2('living')) + d }; },
  endPay: (a) => { const Y = nowYear(), on = Q.know.endPay ?? (Q.done.includes('endPay') ? a.endPay !== null : null);
    return { t: '대출이나 학원비처럼 언젠가 끝나는 돈이 있나요?', ok: on !== null, auto: on !== true, b: `<div class="sy-k" role="group"><button data-end="0" aria-pressed="${on === false}">없어요</button><button data-end="1" aria-pressed="${on === true}">있어요</button></div>` + (on ? `<h3>한 달에</h3>${bigStep('endPay', eokMan(a.endPay), a.endPay, ...LIMS.endPay)}${grid('endPay', a.endPay)}<h3>앞으로 몇 년 더 내요?</h3>${bigStep('endUntil', `${a.endUntil - Y}년 (${a.endUntil}년까지)`, a.endUntil, Y + 1, Y + 40)}` : '<p class="small">다달이 갚는 대출, 아이 학원비예요.</p>') }; },
  assets: (a, w) => ({ t: w ? `${w} 댁이 모은 돈은 얼마예요?` : '모은 돈은 얼마예요?', b: '<p class="small">예금, 주식, 펀드, 연금통장을 모두 더해요. 부부가 함께 쓰면 두 사람 것을 더해요.</p>' + bigStep('assets', total(a) ? eokMan(total(a)) : '없어요', total(a), ...LIMS.assets) + grid('assets', total(a)) + '<details class="sy-d"><summary>집, 보증금, 빚은요?</summary><ul class="ez-ul"><li><b>집:</b> 빼요. 나중에 따로 넣을 수 있어요.</li><li><b>퇴직금:</b> 빼요. 따로 물어봐요.</li><li><b>전세보증금:</b> 이사해서 돌려받아 쓸 돈일 때만 넣어요.</li><li><b>한 번에 갚을 빚:</b> 그만큼 빼고 골라요.</li></ul></details>' }),
  quit: (a, w) => { const g = gOf(a), v = g.quit, l = [55, 58, 60, 62, 65, 70].filter(x => x >= g.age); return { t: w ? `${w}는 몇 살까지 일하실 생각인가요?` : '몇 살까지 일할 생각이에요?', b: bigStep('quit', `${v}세 (${a.by + v}년)`, v, Math.max(40, g.age), Math.max(80, g.age)) + `<div class="ow-g" style="--n:3">${l.map(x => `<button data-yr="quit" data-v="${x}" aria-pressed="${a.quit === x}">${x}세</button>`).join('')}</div><p class="small">회사 정년은 법으로 60세부터예요.</p>` }; },
  sev: (a, w) => { const g = gOf(a), m = Q.know.sev ?? knowOf('sev', a), now = a.sevNow !== null, v = now ? a.sevNow : a.sev ?? g.sev, Yq = a.by + g.quit;
    const d = m === 'yes' ? `<h3>어떤 금액을 아나요?</h3>${segO('sevKind', now, [[false, '그만둘 때 받을 돈'], [true, '지금까지 쌓인 돈']])}${bigStep('sev', v ? eokMan(v) : '없어요', v, ...LIMS.sev)}${grid('sev', v)}${now ? kv2([[`${g.quit}세까지 더 쌓이면`, `약 ${eokMan(g.sev)}`, true]]) : `<p class="small">${Yq}년에 그만둘 때 받을 돈이에요. 세금 떼기 전 금액을 골라요.</p>`}`
      : m === 'no' ? `<h3>지금 회사는 몇 년 다녔어요?</h3>${years('ten', a.ten, near5(a.ten, TENS))}${a.ten !== null ? kv2([[`${g.quit}세에 받을 퇴직금`, `약 ${eokMan(g.sev)}`, true]]) + '<p class="small">비슷한 햇수를 골라요. 중간에 미리 받은 퇴직금이 있으면 이보다 적어요.</p>' : '<p class="small">비슷한 햇수를 골라요. 월급은 아까 넣은 금액으로 셈해요.</p>'}` : '';
    return { t: `${w ? w + '가 ' : ''}그만둘 때 퇴직금은 얼마 받아요?`, ok: m === 'zero' || (m === 'yes') || (m === 'no' && a.ten !== null), b: know2('sev', true) + d }; },
  np: (a, w) => { const g = gOf(a), m = Q.know.np ?? knowOf('np', a), at = a.by ? E.npStartAge(a.by, `${Math.max(a.by + 60, 2026)}-01-01`).age : 65, got = g.age >= at, v = a.np ?? (g.np || 100 * W);
    const d = m === 'yes' ? `<p class="small"><b>지금 돈 기준</b> 금액을 골라요. 국민연금 앱의 「예상연금」에 「현재가치」라고 나와요.</p>${bigStep('np', '월 ' + man(v), v, 5 * W, LIMS.np[1])}${grid('np', a.np)}`
      : m === 'no' ? (a.job === 'done' ? kv2([['어림한 국민연금', g.np ? `약 월 ${man(g.np)}` : '못 받아요', true]]) + '<p class="small">나이로 셈한 금액이에요. 지금 돈 기준이에요.</p>' : `<h3>지금까지 모두 몇 년 일했어요?</h3>${years('worked', a.worked, near5(a.worked, WKS))}${a.worked !== null ? kv2([['어림한 국민연금', g.np ? `약 월 ${man(g.np)}` : '못 받아요', true]]) + `<p class="small">${g.np ? '지금 돈 기준이에요.' : '보험료를 10년 넘게 내야 다달이 받아요.'}${a.job === 'self' ? ' 가게나 프리랜서는 버는 돈보다 적게 낸 것으로 셈해요.' : ''}</p>` : '<p class="small">다른 회사나 가게에서 일한 해도 더해요. 비슷한 햇수를 골라요.</p>'}`) : '';
    return { t: got ? `${w ? w + '는 ' : ''}국민연금을 얼마 받아요?` : `${w ? w + '는 ' : ''}${at}세부터 국민연금을 얼마 받아요?`, ok: m === 'yes' || m === 'zero' || (m === 'no' && (a.job === 'done' || a.worked !== null)), b: know2('np', true) + d }; },
  sLeft: (a) => { const Y = nowYear(), v = a.spouseUntil === null ? null : a.spouseUntil - Y, l = [3, 5, 10, 15, 20]; return { t: '배우자는 몇 년 더 벌어요?', auto: true, b: `<div class="ow-g" style="--n:3">${near5(v, l).map(y => `<button data-yr="sLeft" data-v="${y}" aria-pressed="${v === y}">${y}년</button>`).join('')}<button data-yr="sLeft" data-v="" aria-pressed="${Q.done.includes('sLeft') && v === null}">몰라요</button></div>` }; },
};

// ---------- 그리기 ----------
function extraRows() {   // 문장에 없는 칸
  const a = own.a, row = (id, e, t, b, red) => `<button class="ow-e" ${id}><span aria-hidden="true">${e}</span><span><b${red ? ' style="color:var(--red)"' : ''}>${t}</b><small>${b}</small></span><i aria-hidden="true"></i></button>`;
  return `<div class="card"><h3>더 넣으면 더 맞아요</h3><div>${row('data-ex="home"', '🏠', '집', a.home === null ? '안 넣음 · 집 세금과 건강보험료가 달라져요' : a.home ? eokMan(a.home) : '없음')}${row('data-ex="ps"', '🏦', '연금통장 따로 적기', a.ps ? eokMan(a.ps) : a.mixed ? '모은 돈에 넣어 셈했어요' : '없음')}${a.spouse && a.spouse !== 'none' ? row('data-ex="spouse"', '🏥', '배우자 건강보험', { work: '직장에서 따로 내요', dep: '내 보험에 올라 있어요', regional: '따로 내요' }[a.spouse]) : ''}</div><button class="chip" id="owAsm">가정 보기</button></div>
    <div class="card"><p class="small">🔒 이 폰에만 있어요. ${dot(own.at)}에 넣은 값이에요.</p><div>${row('id="owExp"', '📦', '파일로 옮기기', '폰을 바꾸기 전에 저장해요')}${row('id="owImp"', '📱', '파일에서 가져오기', '새 폰에서 눌러요')}${row('id="owDel"', '🗑️', '모두 지우기', '이 폰에서 한 번에 지워요', true)}</div></div>`;
}
function drawSay(keep) {
  const first = Q.mode === 'first', a = Q.a, old = document.getElementById('own'), at = (c) => { const e = old.querySelector(c); return keep && e ? e.scrollTop : 0; }, t1 = at('.pk-body'), t2 = at('.sy-p');
  ownView = first ? 'q' : 'mine';
  if (first && !own) try { sessionStorage.setItem(DRAFT, JSON.stringify({ a, done: Q.done })); } catch (e) {}
  const w = { mom: '어머니', dad: '아버지' }[a.who] || '', s = Q.open ? ASK[Q.open](a, w) : null, ok = s && s.ok !== false, all = !nextCell();
  const el = full(`<div class="pk-head"><button class="pk-x" id="owBack" aria-label="뒤로">${first ? '‹' : '✕'}</button><b>${first ? '내 상황 넣기' : '숫자 고치기'}</b><span></span></div>
    <div class="pk-body sy">${first ? '' : mineSeg(true)}${sentence()}${rangeCard()}${!first && !Q.open ? extraRows() : ''}</div>
    ${s ? `<div class="sy-p" role="region" aria-label="${s.t}"><h2 tabindex="-1">${s.t}</h2>${s.b}${s.auto ? '' : `<button class="primary ow-c" id="syOk" ${ok ? '' : 'disabled'}>${first && Q.done.includes(Q.open) === false && cellsOf(a).filter(k => !Q.done.includes(k)).length > 1 ? '다음' : '넣기'}</button>`}</div>`
      : first ? '<div class="pk-foot"><button class="primary ow-c" id="syEnd">결과 보기</button></div>' : ''}`);
  const body = el.querySelector('.pk-body'), pan = el.querySelector('.sy-p'); body.scrollTop = t1; if (pan) pan.scrollTop = t2;
  if (!keep && Q.open) { const b = el.querySelector(`[data-say="${Q.open}"]`); if (b && b.offsetTop) body.scrollTop = Math.max(0, b.offsetTop - body.clientHeight / 2); }
  if (all) fillRange();
  const again = () => drawSay(true), put = (k, v) => { a[k] = v; a.soft = a.soft.filter(x => x !== k); again(); }, all$ = (q, f) => el.querySelectorAll(q).forEach(b => b.onclick = () => f(b));
  all$('[data-say]', b => { if (Q.open === b.dataset.say) return; if (!first && Q.open) Q.a = { ...own.a, soft: [...own.a.soft] }; Q.know = {}; Q.one = false; Q.open = b.dataset.say; drawSay(); });
  all$('[data-who]', b => { a.who = b.dataset.who; cellDone(); });
  all$('[data-dec]', b => { Q.dec = Number(b.dataset.dec); again(); });
  all$('[data-by]', b => { a.by = Number(b.dataset.by); if (a.quit !== null && a.quit < nowYear() - a.by) a.quit = null; cellDone(); });
  all$('[data-fam]', b => { const f = b.dataset.fam; a.spouse = f === 'solo' ? 'none' : f === 'two' ? 'work' : a.spouse === 'dep' || a.spouse === 'regional' ? a.spouse : a.job === 'work' ? 'dep' : 'regional';
    if (f !== 'two') { a.spousePay = null; a.spouseUntil = null; Q.done = Q.done.filter(k => k !== 'pay2' && k !== 'sLeft'); } cellDone(); });
  all$('[data-know]', b => { const k = Q.open, x = b.dataset.know, g = gOf(a); Q.know[k] = x;
    if (k === 'living') { if (x === 'yes') { a.living = Math.max(LIMS.living[0], Math.round(livOf(a) / 1e5) * 1e5); a.left = null; } else a.soft = a.soft.filter(y => y !== 'living'); }
    if (k === 'sev') { if (x === 'yes') { a.sev = a.sevNow !== null ? null : a.sev || Math.max(5e6, Math.round(g.sev / 5e6) * 5e6); a.ten = null; } else { a.sev = x === 'zero' ? 0 : null; a.sevNow = null; if (x === 'zero') a.ten = null; } }
    if (k === 'np') { if (x === 'yes') { a.np = a.np || Math.max(5e4, Math.round((g.np || 1e6) / 5e4) * 5e4); a.worked = null; } else { a.np = x === 'zero' ? 0 : null; if (x === 'zero') a.worked = null; } }
    if (x === 'zero') return cellDone(); again(); });
  all$('[data-end]', b => { const on = b.dataset.end === '1'; Q.know.endPay = on; a.endPay = on ? a.endPay || 500000 : null; a.endUntil = on ? a.endUntil || nowYear() + 10 : null; on ? again() : cellDone(); });
  all$('[data-yr]', b => { const k = b.dataset.yr, v = b.dataset.v === '' ? null : Number(b.dataset.v); if (k === 'sLeft') { a.spouseUntil = v === null ? null : nowYear() + v; return cellDone(); } a[k] = v; again(); });
  const num = (k, v) => { if (k === 'assets') { a.ps = Math.min(a.ps, v); a.assets = v - a.ps; a.soft = a.soft.filter(x => x !== 'assets'); return again(); } if (k === 'pay2') return put('spousePay', v); if (k === 'sev') return put(a.sevNow !== null ? 'sevNow' : 'sev', v); put(k, v); };
  all$('[data-owset]', b => { const k = b.dataset.owset, v = JSON.parse(b.dataset.v);
    if (k === 'job') { a.job = v; if (v !== 'work') a.sev = a.sevNow = a.ten = null; if (v === 'done') { a.left = a.quit = a.worked = null; a.soft = a.soft.filter(x => x !== 'pay'); if (Q.done.includes('living') === false) Q.know.living = undefined; } if (a.spouse === 'dep' && v !== 'work') a.spouse = 'regional'; return again(); }
    if (k === 'sevKind') { if (v) { a.sevNow = a.sevNow ?? Math.max(5e6, Math.round((a.sev || 5e7) / 2 / 5e6) * 5e6); a.sev = null; } else { a.sev = Math.max(5e6, Math.round(gOf(a).sev / 5e6) * 5e6); a.sevNow = null; } return again(); }
    num(k, v); });
  all$('[data-ow]', b => { const k = b.dataset.ow, up = b.dataset.d === '1', cur = { assets: total(a), pay2: a.spousePay || 200 * W, left: a.left ?? 50 * W, sev: a.sevNow ?? a.sev, quit: gOf(a).quit, np: a.np }[k] ?? a[k], st = k === 'quit' || k === 'endUntil' ? 1 : k === 'sev' ? 5e6 : stepOf(k === 'left' || k === 'pay2' ? 'pay' : k, cur, up);
    const lim = k === 'quit' ? [Math.max(40, gOf(a).age), Math.max(80, gOf(a).age)] : k === 'endUntil' ? [nowYear() + 1, nowYear() + 40] : LIMS[k]; num(k, Math.max(lim[0], Math.min(lim[1], up ? (Math.floor(cur / st) + 1) * st : (Math.ceil(cur / st) - 1) * st))); });
  on('syOk', () => { if (ok) cellDone(); }); on('syEnd', saySave); on('owBack', () => first || Q.open ? ownBack() : closeFull());
  on('owPar', () => { Q.dec = null; Q.done = []; Q.open = 'who'; drawSay(); }); on('owSee', () => { closeFull(); dropDraft(); switchTab('0'); });
  if (!first) { on('owWhat', () => { closeFull(); openPick('hub'); }); on('owAsm', assumeSheet); on('owExp', exportSheet); on('owImp', () => pickFile()); on('owDel', wipeSheet); all$('[data-ex]', b => editEst(b.dataset.ex)); }
}
// 칸 하나를 다 채움: 안 건드리고 넘어가도 보인 금액을 넣은 것으로 침
function cellDone() {
  const a = Q.a, k = Q.open; a.soft = a.soft.filter(x => x !== k && !(k === 'assets' && x === 'ps'));
  if (k === 'assets' && !a.ps) a.mixed = true;
  if (k === 'pay2' && !a.spousePay) a.spousePay = 200 * W; if (k === 'quit' && a.quit === null && gOf(a).quit <= 80) a.quit = gOf(a).quit;   // 여든이 넘은 사람은 비워 두면 지금 나이로 셈함
  if (k === 'living' && Q.know.living === 'no' && a.left === null) a.left = 50 * W; if (k === 'living' && a.job === 'done') a.left = null;
  if (a.left !== null) a.living = livOf(a);
  if (!Q.done.includes(k)) Q.done.push(k); Q.know = {};
  if (Q.mode === 'first') { Q.open = nextCell(); return drawSay(); }
  const miss = nextCell(); if (miss) { Q.open = miss; return drawSay(); }   // 맞벌이로 바꾸면 배우자 월급과 기간을 이어서 물음
  const one = Q.one; own.a = OwnProfile.clean(a); own.at = localDay(); ownChanged(); if (one) { closeFull(); switchTab('0'); } else openSay('mine');
}
function saySave() {
  const isNew = !own; own = { a: OwnProfile.clean(Q.a), at: localDay() }; dropDraft(); try { sessionStorage.removeItem('tp_sample'); } catch (e) {}
  if (isNew) { picks = {}; tries = []; FutureUI.seen(); }
  ls.set('tp_intro', '1'); const ok = saveOwn(); if (isNew && isOwn === false) { isOwn = true; isSample = false; loadPicks(); }
  ownChanged(); closeFull(); switchTab('0'); if (!ok) sheet('이 폰에 저장하지 못했어요', '<p>지금은 볼 수 있지만 앱을 닫으면 사라져요. 인터넷 창이 「비공개」인지 봐 주세요.</p>');
}
