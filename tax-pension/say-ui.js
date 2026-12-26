/* 세금·연금 미리 준비 앱 — 내 상황 넣기: 문장의 빈칸을 하나씩 눌러 채운다 (26.12.26, 판 1.7)
 * - 모르기 쉬운 세 칸(생활비·퇴직금·국민연금)은 「알아요」와 「몰라요」를 같이 보여 주고, 몰라요면 쉬운 질문 하나로 어림한다(셈은 rough.js).
 * - 판 1.7: 「앞으로 크게 나갈 돈」(big)과 「이 중에 있는 것만」(etc) 두 칸. 있는 것만 누르면 그 금액만 묻는다.
 * - 시트가 이어진 폰은 시트 값을 같은 문장으로 보여 준다(openSheetSay). 여기서 시트에 저장되는 것은 모아 둔 돈뿐이다.
 * - 처음 넣을 때(q)와 다시 와서 고칠 때(mine)가 같은 화면이다. 답은 이 폰에만 둔다. own-ui.js·index.html의 함수를 함께 쓴다.
 */
'use strict';
const YOUNG = 19;
// 다른 화면에서 부르는 이름 → 문장의 칸
const SAY_OF = { who: 'who', by: 'by', spouse: 'fam', pay: 'pay', living: 'living', assets: 'assets', quit: 'quit', sev: 'sev', np: 'np', endPay: 'endPay', big: 'big', home: 'etc', spNp: 'etc' };
Object.assign(chipsOf, { pay2: [100, 150, 200, 250, 300, 400], endPay: [30, 50, 100, 150, 200, 300], left: [0, 30, 50, 100, 150, 200, 300, 500], sev: [3000, 5000, 10000, 15000, 20000, 30000], np: [50, 70, 100, 130, 160, 200], assets: [0, 1000, 3000, 5000, 10000, 20000, 30000, 50000, 100000],
  bigAmt: [1000, 3000, 5000, 10000], home: [20000, 30000, 40000, 50000, 70000, 100000], ot: [5000, 10000, 20000, 30000, 50000, 100000], otRent: [30, 50, 70, 100, 150, 200], pv: [20, 30, 50, 70, 100, 150], gov: [150, 200, 250, 300], spNp: [20, 30, 50, 70, 100, 130] });
const LIMS = { bigAmt: [100 * W, 500000 * W], home: [1000 * W, 1000000 * W], ot: [500 * W, 1000000 * W], otRent: [5 * W, 5000 * W], pv: [5 * W, 1000 * W], gov: [10 * W, 800 * W], spNp: [0, 400 * W], ...LIMO, pay2: [10 * W, 5000 * W], left: [-500 * W, 3000 * W], sev: [0, 200000 * W], np: [0, 400 * W], assets: [0, 1000000 * W] };
const wonL = (v) => v < 0 ? `${man(-v)} 모자라요` : v ? man(v) : '없어요';
const total = (a) => a.assets + a.ps;                                  // 모은 돈 칸은 연금통장까지 더한 금액
const incOf = (a) => a.pay + (a.spouse === 'work' ? a.spousePay || 0 : 0);
const famOf = (a) => a.spouse === 'work' ? 'two' : a.spouse && a.spouse !== 'none' ? 'one' : 'solo';
const FAMW = (a) => a.job === 'done' ? { solo: '혼자', one: '부부', two: '배우자만 직장인' } : { solo: '혼자', one: '외벌이', two: '맞벌이' };
const cellsOf = (a) => ['who', 'by', 'fam', 'pay', ...(a.spouse === 'work' ? ['pay2'] : []), 'living', 'endPay', 'assets', 'big', ...(a.job === 'done' ? [] : ['quit']), ...(a.job === 'work' ? ['sev'] : []), 'np', ...(a.spouse === 'work' ? ['sLeft'] : []), 'etc'];
const knowOf = (k, a) => k === 'living' ? (a.left !== null ? 'no' : a.soft.includes('living') ? '' : 'yes')
  : k === 'sev' ? (a.ten !== null ? 'no' : a.sev === 0 ? 'zero' : a.sev !== null || a.sevNow !== null ? 'yes' : '') : a.worked !== null ? 'no' : a.np === 0 ? 'zero' : a.np !== null ? 'yes' : '';
const roughOf = (k, a) => k === 'living' ? a.left !== null || a.soft.includes('living') : k === 'sev' ? a.sev === null : k === 'np' ? a.np === null : k === 'quit' ? a.quit === null : k === 'fam' ? a.spouse === null : k === 'pay' || k === 'assets' ? a.soft.includes(k) && a.job !== 'done' : k === 'pay2' ? !a.spousePay : k === 'sLeft' ? a.spouseUntil === null : k === 'big' ? a.big === null : k === 'etc' ? a.plus === null && !etcOf(a).length : false;
const gOf = (a) => OwnProfile.guess(OwnProfile.clean({ ...a, by: a.by || 1975, assets: a.assets || 0 }), E, localDay());
// 「이 중에 있는 것만」: 답의 칸과 화면의 이름
const ETC = { home: ['내 집', '지금 사는 집'], ot: ['살지 않는 집·땅', '상가도 여기예요'], pv: ['연금보험', '보험회사에서 받아요'], gov: ['공무원연금', '사학·군인연금도'], peak: ['임금피크', '그만두기 전 월급이 줄어요'], spNp: ['배우자 국민연금', ''] };
const etcKeys = (a) => Object.keys(ETC).filter(k => k === 'peak' ? a.job === 'work' : k === 'spNp' ? !!a.spouse && a.spouse !== 'none' : true);
const etcOn = (a, k) => k === 'spNp' ? a.spNp !== null : !!a[k];
const etcOf = (a) => etcKeys(a).filter(k => etcOn(a, k) && !(k === 'spNp' && a.spouse === 'work'));   // 문장에 적을 이름. 맞벌이의 배우자 국민연금은 문장이 따로 있음
const bigNow = (a) => (a.big || []).filter(b => b.y >= nowYear());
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
function openSay(mode, k, one) { const a = { ...own.a, soft: [...own.a.soft], big: own.a.big && bigNow(own.a) }; Q = { mode, a, done: cellsOf(a), open: k || null, know: {}, one: !!one, dec: Math.floor(a.by / 10) * 10 }; drawSay(); }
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
  return `<span class="sy-w"><button class="sy-b${now ? ' now' : !has ? ' no' : r ? ' est' : ''}" data-say="${k}"${now ? ' aria-current="true"' : ''}>${has ? txt : now && !['who', 'by', 'fam', 'big', 'etc'].includes(k) ? '얼마' : '고르기'}</button>${pill}</span>`;
}
function sentence() {
  const a = Q.a, who = { me: '나', mom: '어머니', dad: '아버지', try: '연습' }[a.who], g = gOf(a), fam = FAMW(a)[famOf(a)], Y = nowYear(), yrs = (y) => `${Math.max(0, y - Y)}년`, big = OwnProfile.bigSum(a, Y), etc = etcOf(a), etcName = etc.length > 2 ? `${ETC[etc[0]][0]} 말고도 ${etc.length - 1}가지` : etc.map(k => ETC[k][0]).join(', ');
  const L = [`${blank('who', who)}${a.who === 'try' ? '은' : '는'} ${blank('by', `${a.by}년생`)}, ${blank('fam', fam)}${/인$/.test(fam) ? '이에요' : '예요'}.`,
    a.job === 'done' ? `일은 ${blank('pay', '그만뒀어요')}.` : a.job === 'self' ? `한 달에 ${blank('pay', man(a.pay))} 벌고` : `월급은 ${blank('pay', man(a.pay))} 받고`,
    a.spouse === 'work' ? `배우자는 ${blank('pay2', a.spousePay ? man(a.spousePay) : '안 넣음')} 받고` : '',
    `한 달에 ${blank('living', man(livOf(a)))} 써요.`,
    a.endPay && Q.done.includes('endPay') ? `끝나는 돈은 ${blank('endPay', `월 ${man(a.endPay)}, ${yrs(a.endUntil)} 더`)}.` : `끝나는 돈은 ${blank('endPay', '없어요')}.`,
    `연금통장까지 ${blank('assets', total(a) ? eokMan(total(a)) : '0원')} 모았어요.`,
    `앞으로 크게 나갈 돈은 ${blank('big', a.big === null ? '안 넣음' : big ? eokMan(big) : '없어요')}.`,
    a.job === 'done' ? '' : `일은 ${blank('quit', `${g.quit}세`)}까지 할래요.`,
    a.job !== 'work' ? '' : a.sev === 0 || !Q.done.includes('sev') ? `퇴직금은 ${blank('sev', '없어요')}.` : `퇴직할 때 ${blank('sev', eokMan(a.sev ?? g.sev))} 받고`,
    `국민연금은 ${a.np !== 0 && Q.done.includes('np') ? '지금 돈 ' : ''}${blank('np', a.np === 0 ? '없어요' : (a.np ?? g.np) ? `월 ${man(a.np ?? g.np)}` : '못 받아요')}.`,
    a.spouse === 'work' ? `배우자는 ${blank('sLeft', yrs(a.spouseUntil ?? a.by + 65))} 더 벌어요.` : '',
    `그 밖에 ${blank('etc', etc.length ? etcName : a.plus ? '없어요' : '안 넣음')}${etc.length && Q.done.includes('etc') ? `${tail(etcName) ? '이' : '가'} 있어요` : ''}.`,
    a.spouse === 'work' && Q.done.includes('etc') && (a.spNp ?? g.spNp) ? `배우자 국민연금은 <span class="sy-w"><button class="sy-b${a.spNp === null ? ' est' : ''}" data-say="etc" data-at="spNp">${`월 ${man(a.spNp ?? g.spNp)}`}</button>${a.spNp === null ? '<em class="ow-b est">어림</em>' : ''}</span>${a.spNp === null ? '' : '이에요'}.` : ''];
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
// 고른 것 한 줄: 누르면 그 줄만 펼쳐서 금액을 고침
const line2 = (k, n, v, body) => `<div class="sy-l${body ? ' on' : ''}"><button data-at="${k}" aria-expanded="${!!body}"><span>${n}</span><b class="num">${v}</b></button>${body ? `<div>${body}</div>` : ''}</div>`;
const openFirst = (l, k) => [...l.filter(x => k(x) === Q.at), ...l.filter(x => k(x) !== Q.at)];   // 펼친 것을 맨 위로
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
    const d = m === 'yes' ? '<p class="small">집 전체가 쓰는 돈이에요. 월세, 관리비, 보험료도 넣어요. <b>대출, 학원비, 부모님 용돈은 다음 칸</b>에 넣어요.</p>' + bigStep('living', eokMan(a.living), a.living, ...LIMS.living) + grid('living', a.living) + (a.job !== 'done' && a.living + (a.endPay || 0) > incOf(a) ? '<p class="note warn">버는 돈보다 많이 써요. 맞으면 그대로 두세요. 모자란 만큼 모은 돈에서 빠져요.</p>' : '')
      : m === 'no' ? `<h3>그럼 한 달에 얼마 남아요?</h3><p class="small">저축한 돈과 통장에 그냥 남은 돈을 더해 주세요.</p>${bigStep('left', wonL(a.left ?? 50 * W), a.left ?? 50 * W, ...LIMS.left)}${grid('left', a.left, 4)}${low ? '<p class="note warn">남는 돈이 버는 돈보다 많거나 비슷해요. 다시 골라 주세요.</p>' : kv2([['버는 돈', man(incOf(a))], ['남는 돈', `− ${man(a.left ?? 50 * W)}`.replace('− -', '+ ')], ...(a.endPay ? [['끝나는 돈', `− ${man(a.endPay)}`]] : []), ['어림한 생활비', `약 ${man(Rough.living({ ...a, left: a.left ?? 50 * W }))}`, true]])}${Q.done.includes('endPay') ? '' : '<p class="small">다음 칸에서 대출, 학원비, 부모님 용돈을 넣으면 그만큼 빼고 다시 셈해요.</p>'}` : '';
    return { t: w ? `${w} 댁은 한 달에 얼마 쓰나요?` : '한 달에 얼마 써요?', ok: !!m && !low, b: (a.job === 'done' ? '' : know2('living')) + d }; },
  endPay: (a) => { const Y = nowYear(), on = Q.know.endPay ?? (Q.done.includes('endPay') ? a.endPay !== null : null);
    return { t: '언젠가 끝나는 돈이 있나요?', ok: on !== null, auto: on !== true, b: `<div class="sy-k" role="group"><button data-end="0" aria-pressed="${on === false}">없어요</button><button data-end="1" aria-pressed="${on === true}">있어요</button></div>` + (on ? `<p class="small">대출, 학원비, 부모님 용돈을 더해요. 끝나는 때가 다르면 큰 쪽에 맞춰요.</p><h3>한 달에</h3>${bigStep('endPay', eokMan(a.endPay), a.endPay, ...LIMS.endPay)}${grid('endPay', a.endPay)}<h3>앞으로 몇 년 더 내요?</h3>${bigStep('endUntil', `${a.endUntil - Y}년 (${a.endUntil}년까지)`, a.endUntil, Y + 1, Y + 40)}` : '<p class="small">대출 갚는 돈, 아이 학원비, 부모님 용돈처럼 다달이 나가다가 몇 년 뒤 끝나는 돈이에요.</p>') }; },
  assets: (a, w) => ({ t: w ? `${w} 댁이 모은 돈은 얼마예요?` : '모은 돈은 얼마예요?', b: '<p class="small">예금, 주식, 펀드, 연금통장을 모두 더해요. 부부가 함께 쓰면 두 사람 것을 더해요.</p>' + bigStep('assets', total(a) ? eokMan(total(a)) : '없어요', total(a), ...LIMS.assets) + grid('assets', total(a)) + '<details class="sy-d"><summary>집, 보증금, 빚은요?</summary><ul class="ez-ul"><li><b>집:</b> 빼요. 나중에 따로 넣을 수 있어요.</li><li><b>퇴직금:</b> 빼요. 따로 물어봐요.</li><li><b>전세보증금:</b> 이사해서 돌려받아 쓸 돈일 때만 넣어요.</li><li><b>한 번에 갚을 빚:</b> 빼지 말고 골라요. 다음 칸에서 따로 물어봐요.</li></ul></details>' }),
  big: (a) => { const Y = nowYear(), L = a.big || [], N = OwnProfile.BIG, at = L.find(b => b.k === Q.at);
    return { t: '앞으로 크게 나갈 돈이 있나요?', go: L.length ? '' : '없어요', tall: true, b: `${at ? '' : '<p class="small">1,000만원이 넘는 돈만 골라요. 있는 것을 모두 눌러요.</p>'}<div class="ow-g sy-t${at ? ' sm' : ''}" style="--n:${at ? 3 : 2}">${Object.keys(N).map(k => `<button data-big="${k}" aria-pressed="${L.some(b => b.k === k)}">${N[k].name}</button>`).join('')}</div>`
      + openFirst(L, b => b.k).map(b => line2(b.k, N[b.k].name, `${eokMan(b.amt)} · ${b.y === Y ? '올해' : `${b.y - Y}년 뒤`}`, b === at ? `${bigStep('bigAmt', eokMan(b.amt), b.amt, ...LIMS.bigAmt)}${grid('bigAmt', b.amt, 4)}${bigStep('bigY', b.y === Y ? `올해 (${Y}년)` : `${b.y - Y}년 뒤 (${b.y}년)`, b.y, Y, Y + 50)}${{ buy: '<p class="small">내 돈으로 낼 금액만 넣어요. 보증금과 대출로 내는 몫은 빼요.</p>', debt: '<p class="small">다달이 갚는 대출은 「끝나는 돈」에 넣어요.</p>', wed: '<p class="small">자녀가 여럿이면 모두 더해요.</p>' }[b.k] || ''}` : '')).join('') }; },
  etc: (a) => { const Y = nowYear(), g = gOf(a), npA = a.by ? E.npStartAge(a.by, `${Math.max(a.by + 60, 2026)}-01-01`).age : 65, K = etcKeys(a), on = K.filter(k => etcOn(a, k)), at = on.includes(Q.at), dual = a.spouse === 'work';
    const val = { home: () => eokMan(a.home), ot: () => eokMan(a.ot) + (a.otRent ? ` · 월세 ${man(a.otRent)}` : ''), pv: () => `월 ${man(a.pv)} · ${a.pvFrom - a.by}세부터`, gov: () => `월 ${man(a.gov)}`, peak: () => '3년 동안 줄어요', spNp: () => a.spNp ? `월 ${man(a.spNp)}` : '없어요' };
    const body = { home: () => bigStep('home', eokMan(a.home), a.home, ...LIMS.home) + grid('home', a.home) + '<p class="small">지금 팔면 받을 값이에요. 이 집을 팔아서 쓰지는 않고, 집 세금과 건강보험료를 셈해요.</p>',
      ot: () => bigStep('ot', eokMan(a.ot), a.ot, ...LIMS.ot) + grid('ot', a.ot) + `<p class="small">지금 팔면 받을 값에서 세입자 보증금과 대출을 뺀 돈이에요.</p>${segO('otR', !!a.otRent, [[false, '월세 없어요'], [true, '월세 받아요']])}${a.otRent ? bigStep('otRent', '월 ' + man(a.otRent), a.otRent, ...LIMS.otRent) : ''}${segO('otS', a.otSell !== null, [[true, '언젠가 팔아요'], [false, '계속 가져요']])}${a.otSell !== null ? bigStep('otSell', `${a.otSell - a.by}세 (${a.otSell}년)`, a.otSell, Y + 1, Math.min(2100, a.by + 95)) + `<p class="small"><em class="ez-k">가정</em> 판 값에서 세금과 비용으로 ${Math.round(P.SELL_CUT * 100)}%를 빼요. 실제 세금은 산 값과 집 수에 따라 크게 달라요.</p>` : ''}`,
      pv: () => bigStep('pv', '월 ' + man(a.pv), a.pv, ...LIMS.pv) + grid('pv', a.pv) + bigStep('pvFrom', `${a.pvFrom - a.by}세부터`, a.pvFrom, a.by + 45, a.by + 80) + segO('pvL', a.pvYears === null, [[true, '평생 받아요'], [false, '정해진 햇수만']]) + (a.pvYears !== null ? bigStep('pvYears', `${a.pvYears}년 동안`, a.pvYears, 5, 40) : '') + '<p class="small">연금저축과 IRP는 여기 말고 모은 돈에 넣어요.</p>',
      gov: () => bigStep('gov', '월 ' + man(a.gov), a.gov, ...LIMS.gov) + grid('gov', a.gov, 4) + `<p class="small">지금 돈 기준 예상 금액이에요. ${npA}세부터 받고, 기초연금은 못 받는 것으로 셈해요.${Q.npWas ? ' 위의 국민연금은 「없어요」로 바꿨어요. 따로 있으면 눌러서 고쳐요.' : ''}</p>`,
      peak: () => '<p class="small"><em class="ez-k">가정</em> 그만두기 전 3년 동안 월급이 20%, 30%, 40% 줄어요. 회사마다 달라요.</p>',
      spNp: () => bigStep('spNp', a.spNp ? '월 ' + man(a.spNp) : '없어요', a.spNp, ...LIMS.spNp) + grid('spNp', a.spNp) + `<p class="small">지금 돈 기준이에요. 배우자가 국민연금 앱의 「예상연금」에서 볼 수 있어요.</p>` };
    const sub = (k) => k === 'spNp' ? dual && a.spNp === null && g.spNp ? `어림 월 ${man(g.spNp)}` : '알면 눌러요' : ETC[k][1];
    return { t: '이 중에 있는 것만 눌러요', go: on.length || (dual && a.plus) ? '' : dual ? '더 없어요' : '없어요', tall: true, b: `<div class="ow-g sy-t two${at ? ' sm' : ''}" style="--n:${at ? 3 : 2}">${K.map(k => `<button data-etc="${k}" aria-pressed="${on.includes(k)}">${ETC[k][0]}${at ? '' : `<small>${sub(k)}</small>`}</button>`).join('')}</div>` + openFirst(on, k => k).map(k => line2(k, ETC[k][0], val[k](), k === Q.at ? body[k]() : '')).join('') }; },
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
  return `<div class="card"><h3>더 넣으면 더 맞아요</h3><div>${row('data-ex="ps"', '🏦', '연금통장 따로 적기', a.ps ? eokMan(a.ps) : a.mixed ? '모은 돈에 넣어 셈했어요' : '없음')}${a.spouse && a.spouse !== 'none' ? row('data-ex="spouse"', '🏥', '배우자 건강보험', { work: '직장에서 따로 내요', dep: '내 보험에 올라 있어요', regional: '따로 내요' }[a.spouse]) : ''}</div><button class="chip" id="owAsm">가정 보기</button></div>
    <div class="card"><p class="small">🔒 이 폰에만 있어요. ${dot(own.at)}에 넣은 값이에요.</p><div>${row('id="owExp"', '📦', '파일로 옮기기', '폰을 바꾸기 전에 저장해요')}${row('id="owImp"', '📱', '파일에서 가져오기', '새 폰에서 눌러요')}${row('id="owDel"', '🗑️', '모두 지우기', '이 폰에서 한 번에 지워요', true)}</div></div>`;
}
function drawSay(keep) {
  const first = Q.mode === 'first', a = Q.a, old = document.getElementById('own'), at = (c) => { const e = old.querySelector(c); return keep && e ? e.scrollTop : 0; }, t1 = at('.pk-body'), t2 = at('.sy-p');
  ownView = first ? 'q' : 'mine';
  if (first && !own) try { sessionStorage.setItem(DRAFT, JSON.stringify({ a, done: Q.done })); } catch (e) {}
  const w = { mom: '어머니', dad: '아버지' }[a.who] || '', s = Q.open ? ASK[Q.open](a, w) : null, ok = s && s.ok !== false, all = !nextCell();
  const el = full(`<div class="pk-head"><button class="pk-x" id="owBack" aria-label="뒤로">${first ? '‹' : '✕'}</button><b>${first ? '내 상황 넣기' : '숫자 고치기'}</b><span></span></div>
    <div class="pk-body sy">${first ? '' : mineSeg(true)}${sentence()}${rangeCard()}${!first && !Q.open ? extraRows() : ''}</div>
    ${s ? `<div class="sy-p${s.tall ? ' tall' : ''}" role="region" aria-label="${s.t}"><h2 tabindex="-1">${s.t}</h2>${s.b}${s.auto ? '' : `<button class="primary ow-c" id="syOk" ${ok ? '' : 'disabled'}>${first && Q.done.includes(Q.open) === false && cellsOf(a).filter(k => !Q.done.includes(k)).length > 1 ? s.go || '다음' : s.go || '넣기'}</button>`}</div>`
      : first ? '<div class="pk-foot"><button class="primary ow-c" id="syEnd">결과 보기</button></div>' : ''}`);
  const body = el.querySelector('.pk-body'), pan = el.querySelector('.sy-p'); body.scrollTop = t1; if (pan) pan.scrollTop = t2;
  if (!keep && Q.open) { const b = el.querySelector(`[data-say="${Q.open}"]`); if (b && b.offsetTop) body.scrollTop = Math.max(0, b.offsetTop - body.clientHeight / 2); }
  if (all) fillRange();
  const again = () => drawSay(true), put = (k, v) => { a[k] = v; a.soft = a.soft.filter(x => x !== k); again(); }, all$ = (q, f) => el.querySelectorAll(q).forEach(b => b.onclick = () => f(b));
  all$('[data-say]', b => { const at = b.dataset.at || null; if (Q.open === b.dataset.say && !at) return; if (!first && Q.open) Q.a = { ...own.a, soft: [...own.a.soft], big: own.a.big && bigNow(own.a) }; Q.know = {}; Q.one = false; Q.npWas = null; Q.open = b.dataset.say; if (at && !etcOn(Q.a, at)) etcTurn(Q.a, at, true); Q.at = at; drawSay(); });
  all$('.sy-l [data-at]', b => { Q.at = Q.at === b.dataset.at ? null : b.dataset.at; again(); show(); });
  all$('[data-big]', b => { const k = b.dataset.big, l = a.big || [], Y = nowYear(), N = OwnProfile.BIG[k], has = l.some(x => x.k === k); a.big = has ? l.filter(x => x.k !== k) : [...l, { k, amt: N.amt, y: Math.min(2100, N.age ? Math.max(Y + 1, a.by + N.age) : k === 'debt' && a.job !== 'done' ? Math.max(Y + 1, a.by + gOf(a).quit) : Y + N.in) }]; Q.at = has ? null : k; again(); show(); });
  all$('[data-etc]', b => { const k = b.dataset.etc, on = !etcOn(a, k); etcTurn(a, k, on); Q.at = on ? k : null; again(); show(); });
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
  const show = () => { const p = document.querySelector('.sy-p'); if (p) p.scrollTop = 0; };   // 고르는 단추와 펼친 금액 칸이 함께 보이게
  const num = (k, v) => { if (k === 'bigAmt' || k === 'bigY') { a.big = a.big.map(b => b.k === Q.at ? { ...b, [k === 'bigY' ? 'y' : 'amt']: v } : b); return again(); } if (k === 'assets') { a.ps = Math.min(a.ps, v); a.assets = v - a.ps; a.soft = a.soft.filter(x => x !== 'assets'); return again(); } if (k === 'pay2') return put('spousePay', v); if (k === 'sev') return put(a.sevNow !== null ? 'sevNow' : 'sev', v); put(k, v); };
  all$('[data-owset]', b => { const k = b.dataset.owset, v = JSON.parse(b.dataset.v);
    if (k === 'job') { a.job = v; if (v !== 'work') a.sev = a.sevNow = a.ten = null; if (v === 'done') { a.left = a.quit = a.worked = null; a.soft = a.soft.filter(x => x !== 'pay'); if (Q.done.includes('living') === false) Q.know.living = undefined; } if (a.spouse === 'dep' && v !== 'work') a.spouse = 'regional'; return again(); }
    if (k === 'otR') { a.otRent = v ? a.otRent || Math.max(5e4, Math.round(a.ot * 0.035 / 12 / 5e4) * 5e4) : null; if (v) a.otSell = null; return again(); }
    if (k === 'otS') { a.otSell = v ? a.otSell ?? sellYear(a) : null; return again(); } if (k === 'pvL') { a.pvYears = v ? null : a.pvYears ?? 15; return again(); }
    if (k === 'sevKind') { if (v) { a.sevNow = a.sevNow ?? Math.max(5e6, Math.round((a.sev || 5e7) / 2 / 5e6) * 5e6); a.sev = null; } else { a.sev = Math.max(5e6, Math.round(gOf(a).sev / 5e6) * 5e6); a.sevNow = null; } return again(); }
    num(k, v); });
  all$('[data-ow]', b => { const k = b.dataset.ow, up = b.dataset.d === '1', cur = { assets: total(a), pay2: a.spousePay || 200 * W, left: a.left ?? 50 * W, sev: a.sevNow ?? a.sev, quit: gOf(a).quit, np: a.np, ...(k === 'bigAmt' || k === 'bigY' ? (({ amt, y }) => ({ bigAmt: amt, bigY: y }))(a.big.find(b => b.k === Q.at)) : {}) }[k] ?? a[k], st = ['quit', 'endUntil', 'bigY', 'otSell', 'pvFrom', 'pvYears'].includes(k) ? 1 : ['bigAmt', 'home', 'ot'].includes(k) ? (up ? cur < 1e8 : cur <= 1e8) ? 5e6 : 1e7 : ['otRent', 'pv', 'gov', 'spNp'].includes(k) ? 5e4 : k === 'sev' ? 5e6 : stepOf(k === 'left' || k === 'pay2' ? 'pay' : k, cur, up);
    const lim = k === 'quit' ? [Math.max(40, gOf(a).age), Math.max(80, gOf(a).age)] : k === 'endUntil' ? [nowYear() + 1, nowYear() + 40] : k === 'bigY' ? [nowYear(), nowYear() + 50] : k === 'otSell' ? [nowYear() + 1, Math.min(2100, a.by + 95)] : k === 'pvFrom' ? [a.by + 45, a.by + 80] : k === 'pvYears' ? [5, 40] : LIMS[k]; num(k, Math.max(lim[0], Math.min(lim[1], up ? (Math.floor(cur / st) + 1) * st : (Math.ceil(cur / st) - 1) * st))); });
  on('syOk', () => { if (ok) cellDone(); }); on('syEnd', saySave); on('owBack', () => first || Q.open ? ownBack() : closeFull());
  on('owPar', () => { Q.dec = null; Q.done = []; Q.open = 'who'; drawSay(); }); on('owSee', () => { closeFull(); dropDraft(); switchTab('0'); });
  if (!first) { on('owWhat', () => { closeFull(); openPick('hub'); }); on('owAsm', assumeSheet); on('owExp', exportSheet); on('owImp', () => pickFile()); on('owDel', wipeSheet); all$('[data-ex]', b => editEst(b.dataset.ex)); }
}
const sellYear = (a) => Math.min(2100, Math.max(nowYear() + 5, a.by + 70));
// 「이 중에 있는 것만」을 켜고 끔. 켜면 흔한 금액을 먼저 골라 둠
function etcTurn(a, k, on) {
  if (k === 'home') a.home = on ? 3e8 : 0;
  if (k === 'ot') { a.ot = on ? 2e8 : null; a.otRent = null; a.otSell = on ? sellYear(a) : null; }
  if (k === 'pv') { a.pv = on ? 3e5 : null; a.pvFrom = on ? Math.max(a.by + 65, a.job === 'done' ? nowYear() : 0) : null; a.pvYears = null; }
  if (k === 'peak') a.peak = on ? true : null;
  if (k === 'spNp') a.spNp = on ? Math.round((gOf(a).spNp || 3e5) / 5e4) * 5e4 : null;
  if (k === 'gov') { a.gov = on ? 2e6 : null; if (on && a.np === null) { Q.npWas = { worked: a.worked }; a.np = 0; a.worked = null; } else if (!on && Q.npWas) { a.np = null; a.worked = Q.npWas.worked; Q.npWas = null; } }
}
// 칸 하나를 다 채움: 안 건드리고 넘어가도 보인 금액을 넣은 것으로 침
function cellDone() {
  const a = Q.a, k = Q.open; a.soft = a.soft.filter(x => x !== k && !(k === 'assets' && x === 'ps'));
  if (k === 'assets' && !a.ps) a.mixed = true;
  if (k === 'pay2' && !a.spousePay) a.spousePay = 200 * W; if (k === 'quit' && a.quit === null && gOf(a).quit <= 80) a.quit = gOf(a).quit;   // 여든이 넘은 사람은 비워 두면 지금 나이로 셈함
  if (k === 'living' && Q.know.living === 'no' && a.left === null) a.left = 50 * W; if (k === 'living' && a.job === 'done') a.left = null;
  if (k === 'big') a.big = a.big || []; if (k === 'etc') { a.plus = true; a.home = a.home ?? 0; }
  if (a.left !== null) a.living = livOf(a); Q.at = null; Q.npWas = null;
  if (!Q.done.includes(k)) Q.done.push(k); Q.know = {};
  if (Q.mode === 'first') { Q.open = nextCell(); return drawSay(); }
  const miss = nextCell(); if (miss) { Q.open = miss; return drawSay(); }   // 맞벌이로 바꾸면 배우자 월급과 기간을 이어서 물음
  const one = Q.one; own.a = OwnProfile.clean(a); own.at = localDay(); FutureUI.seen(); ownChanged(); if (one) { closeFull(); switchTab('0'); } else openSay('mine');
}
function saySave() {
  const isNew = !own; own = { a: OwnProfile.clean(Q.a), at: localDay() }; dropDraft(); try { sessionStorage.removeItem('tp_sample'); } catch (e) {}
  if (isNew) { picks = {}; tries = []; FutureUI.seen(); }
  ls.set('tp_intro', '1'); const ok = saveOwn(); if (isNew && isOwn === false) { isOwn = true; isSample = false; loadPicks(); }
  ownChanged(); closeFull(); switchTab('0'); if (!ok) sheet('이 폰에 저장하지 못했어요', '<p>지금은 볼 수 있지만 앱을 닫으면 사라져요. 인터넷 창이 「비공개」인지 봐 주세요.</p>');
}

// ---------- 시트가 이어진 폰: 시트 값을 같은 문장으로 ----------
// 시트에 저장되는 것은 모아 둔 돈뿐이라, 다른 칸은 누르면 시트의 어느 줄인지와 연습하는 곳을 알려 줌
function openSheetSay() {
  const p = baseProfile, Y = nowYear(), by = Number(p.birth.slice(0, 4)), R = Number(p.retire.final.date.slice(0, 4)), wage = p.wageNet[Y] || 0, dual = !!p.spouseInsuredUntil && p.spouseInsuredUntil >= Y, ps = (p.accounts || []).reduce((s, a) => s + a.balance, 0);
  const big = (p.big || []).filter(b => b.year >= Y).reduce((s, b) => s + b.amount, 0), sev = ['mid', 'final'].reduce((s, k) => s + (p.retire[k] ? p.retire[k].amount : 0), 0), etc = [p.house && (p.house.year > Y ? '집 살 계획' : '내 집'), (p.retire.peakRates || []).length && '임금피크', p.legacy && p.legacy.name, p.housing && '주택연금'].filter(Boolean), etcName = etc.length > 2 ? `${etc[0]} 말고도 ${etc.length - 1}가지` : etc.join(', ');
  const b = (k, t) => `<span class="sy-w"><button class="sy-b" data-sh="${k}">${t}</button></span>`;
  const WHERE = { by: ['birth_self', '태어난 날', 'stage'], fam: ['spouse_insured_until', '배우자 건강보험', 'spouse'], pay: ['wage_net', '월급', null], living: ['living', '생활비', 'living'], big: ['big', '큰돈', null], quit: ['retire_date', '그만두는 날', 'quit'], sev: ['retire_plan', '퇴직금', 'sev'], np: ['np_self', '국민연금', 'np'], etc: ['house_buy', '집, 임금피크, 개인연금', 'home'], spNp: ['np_spouse', '배우자 국민연금', null] };
  const L = [`나는 ${b('by', `${by}년생`)}, ${b('fam', dual ? '맞벌이' : p.spouseNp || p.spouseBirth ? '외벌이' : '혼자')}예요.`,
    wage ? `월급은 ${b('pay', man(wage / 12))} 받고` : `일은 ${b('pay', '그만뒀어요')}.`, `한 달에 ${b('living', man(p.livingAnnual / 12))} 써요.`, `연금통장까지 ${b('money', eokMan(p.assets + ps))} 모았어요.`,
    `앞으로 크게 나갈 돈은 ${b('big', big ? eokMan(big) : '없어요')}.`, R >= Y ? `일은 ${b('quit', `${R - by}세`)}까지 할래요.` : '', sev ? `퇴직할 때 ${b('sev', eokMan(sev))} 받고` : '',
    `국민연금은 ${b('np', p.np.monthlyAtStart ? `월 ${man(p.np.monthlyAtStart)}` : '없어요')}${p.np.monthlyAtStart ? '이에요' : ''}.`, dual ? `배우자는 ${b('fam', `${p.spouseInsuredUntil - Y}년`)} 더 벌어요.` : '',
    `그 밖에 ${b('etc', etc.length ? etcName : '없어요')}${etc.length ? `${tail(etcName) ? '이' : '가'} 있어요` : ''}.`, p.spouseNp ? `배우자 국민연금은 ${b('spNp', `월 ${man(p.spouseNp.monthly)}`)}이에요.` : ''];
  ownView = 'sheet';
  const el = full(`<div class="pk-head"><button class="pk-x" id="owBack" aria-label="닫기">✕</button><b>숫자 고치기</b><span></span></div>
    <div class="pk-body sy">${mineSeg(true)}<p class="note ok">시트 숫자예요. ${sheetCan ? '모아 둔 돈만 여기서 시트에 저장돼요.' : '다른 숫자는 시트에서 고쳐요.'}</p><div class="card sy-s">${L.filter(Boolean).map(x => `<p>${x}</p>`).join('')}</div></div>`);
  const go = (f) => { closeFull(); f(); };
  on('owBack', closeFull); on('owWhat', () => go(() => openPick('hub')));
  el.querySelectorAll('[data-sh]').forEach(x => x.onclick = () => { const k = x.dataset.sh; if (k === 'money') return go(() => MoneyUI.open()); const [key, name, step] = WHERE[k], r = (toolRows || []).find(z => z.key === key);
    sheet(`${name}${tail(name) ? '은' : '는'} 시트에서 고쳐요`, `<p>시트 「기본값」 탭에서 「앱 키」 칸이 <b>${key}</b>인 줄이에요.${r ? '' : ' 지금은 그 줄이 비어 있어요.'} 고친 뒤 앱을 다시 열면 바뀌어요.</p>${step ? '<button class="chip" id="shTry">시트는 두고 연습으로만 바꿔 보기</button>' : ''}`, () => on('shTry', () => { closeSheet(); go(() => openPick('one', step)); })); });
}
