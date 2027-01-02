/* 세금·연금 미리 준비 앱 — 내 상황 넣기: 문장의 빈칸을 하나씩 눌러 채운다 (26.12.26, 판 2.0)
 * - 모르기 쉬운 세 칸(생활비·퇴직금·국민연금)은 금액 단추 밑에 「몰라요」를 두고, 누르면 쉬운 질문 하나로 어림한다(셈은 rough.js).
 * - 판 1.7: 「앞으로 크게 나갈 돈」(big)과 「이 중에 있는 것만」(etc) 두 칸. 있는 것만 누르면 그 금액만 묻는다.
 * - 판 1.9: 배우자가 있으면 태어난 해, 맞벌이면 퇴직금까지 한 번씩만 더 누른다. 세 준 집·땅·상가·주식은 있는 사람만 카드로 하나씩 넣는다(estate-ui.js).
 * - 시트가 이어진 폰은 시트 값을 같은 문장으로 보여 준다(openSheetSay). 시트 프로그램이 v4면 누른 칸을 「모든 숫자」에서 고쳐 시트에 저장하고, 옛것이면 모아 둔 돈만 저장된다.
 * - 처음 넣을 때(q)와 다시 와서 고칠 때(mine)가 같은 화면이다. 답은 이 폰에만 둔다. own-ui.js·index.html의 함수를 함께 쓴다.
 */
'use strict';
const YOUNG = 19;
// 다른 화면에서 부르는 이름 → 문장의 칸
const SAY_OF = { pay2: 'pay2', who: 'who', by: 'by', job: 'job', high: 'high', spouse: 'fam', pay: 'pay', living: 'living', aft: 'aft', assets: 'assets', quit: 'quit', sev: 'sev', sevTen: 'sev', loan: 'etc', homeCost: 'etc', buyLoan: 'big', np: 'np', gov: 'np', spGov: 'etc', endPay: 'endPay', big: 'big', home: 'etc', spNp: 'spNp', spBy: 'spB', spSev: 'spS', spPs: 'etc', depOut: 'etc' };
Object.assign(chipsOf, { exAmt: [10, 20, 30, 50, 100, 150, 200, 300], pay2: [100, 150, 200, 250, 300, 400, 500, 600, 700, 1000, 1500], endPay: [10, 20, 30, 50, 100, 150, 200, 300, 500], left: [0, 30, 50, 100, 200, 300, 500], sev: [3000, 5000, 10000, 15000, 20000, 30000, 50000], np: [30, 50, 70, 100, 130, 160, 200, 250],
  bigHome: [10000, 20000, 30000, 40000, 50000, 70000, 100000], bigAmt: [1000, 3000, 5000, 10000, 20000, 30000, 50000], home: [20000, 30000, 40000, 50000, 70000, 100000, 150000, 200000, 300000, 400000, 500000], pv: [10, 20, 30, 50, 70, 100, 150, 200], gov: [150, 200, 250, 300, 350, 400, 450], spGov: [150, 200, 250, 300, 350, 400, 450], spNp: [20, 30, 50, 70, 100, 130, 160], spPs: [1000, 2000, 3000, 5000, 7000, 10000, 20000] });
// 위쪽 끝은 두지 않음(LIMO와 같은 뜻)
const LIMS = { exAmt: [10 * W, Num.MON], survAmt: [5 * W, Num.MON], bigAmt: [100 * W, Num.BAL], bigLn: [0, Num.BAL], bigLp: [0, Num.MON], home: [1000 * W, Num.BAL], homeCost: [0, Num.BAL], pv: [5 * W, Num.MON], gov: [10 * W, Num.MON], spGov: [10 * W, Num.MON], spNp: [0, Num.MON], spPs: [100 * W, Num.BAL], ...LIMO, pay2: [10 * W, Num.MON], left: [-500 * W, Num.MON], sev: [0, Num.BAL], np: [0, Num.MON], assets: [0, Num.BAL] };
const wonL = (v) => v < 0 ? `${man(-v)} 모자라요` : v ? man(v) : '없어요';
const total = (a) => a.assets + a.ps;                                  // 모은 돈 칸은 연금통장까지 더한 금액
const incOf = (a) => a.pay + (a.spouse === 'work' ? a.spousePay || 0 : 0);
const famOf = (a) => a.spouse === 'work' ? 'two' : a.spouse && a.spouse !== 'none' ? 'one' : 'solo';
const FAMW = (a) => a.job === 'done' ? { solo: '혼자', one: '부부', two: '배우자만 직장인' } : { solo: '혼자', one: '외벌이', two: '맞벌이' };
// 연봉이 기준을 넘는지는 월급만으로 갈리지 않는 사람(기준의 10% 안팎)에게만 따로 물음. 나머지는 월급으로 앱이 앎
const highNear = (a) => a.job !== 'done' && (a.high !== null || Math.abs(a.pay * OwnProfile.RULE.gross * 12 / OwnProfile.RULE.highLine[a.job === 'self' ? 'self' : 'work'] - 1) <= .1);
const cellsOf = (a) => ['who', 'by', 'job', 'fam', ...(famOf(a) !== 'solo' ? ['spB'] : []), ...(a.job === 'done' ? [] : ['pay']), ...(a.spouse === 'work' ? ['pay2'] : []), 'living', ...(a.job === 'done' ? [] : ['aft']), 'endPay', 'assets', 'big', ...(a.job === 'done' ? [] : ['quit']), ...(a.job === 'work' ? ['sev'] : []), ...(highNear(a) ? ['high'] : []), 'np', ...(famOf(a) !== 'solo' && !a.spOcc ? ['spNp'] : []), ...(a.spouse === 'work' ? ['sLeft', 'spS'] : []), 'etc'];
const knowOf = (k, a) => k === 'living' ? (a.left !== null ? 'no' : a.soft.includes('living') ? '' : 'yes')
  : k === 'sev' ? (a.ten !== null ? 'no' : a.sev === 0 ? 'zero' : a.sev !== null || a.sevNow !== null ? 'yes' : '') : a.worked !== null ? 'no' : a.np === 0 ? 'zero' : a.np !== null ? 'yes' : '';
const roughOf = (k, a) => k === 'living' ? a.left !== null || a.soft.includes('living') : k === 'sev' ? a.sev === null : k === 'np' ? a.occ ? !a.gov : a.np === null : k === 'quit' ? a.quit === null : k === 'fam' ? a.spouse === null : k === 'pay' || k === 'assets' ? a.soft.includes(k) && a.job !== 'done' : k === 'pay2' ? !a.spousePay || !!a.p2g : k === 'sLeft' ? a.spouseUntil === null : k === 'spB' ? a.spBy === null : k === 'high' ? a.high === null : k === 'spNp' ? a.spNp === null : k === 'spS' ? a.spQ !== 'won' && a.spQ !== 'none' : k === 'big' ? a.big === null : k === 'etc' ? a.plus === null && !etcOf(a).length : false;
// 이미 넣은 숫자를 그대로 보는 동안은 넣은 날로 셈함. 해가 바뀌면 오늘로 셈한 어림(국민연금, 퇴직금, 나이)이 첫 화면과 달라지던 것(27.01.02)
const dayOf = (a) => own && Q && Q.mode === 'mine' && JSON.stringify(OwnProfile.clean(a)) === JSON.stringify(OwnProfile.clean(own.a)) ? own.at : localDay();
const gOf = (a) => { const day = dayOf(a), c = OwnProfile.clean({ ...a, by: a.by || 1975, assets: a.assets || 0 }), g = OwnProfile.guess(c, E, day);
  if (c.np === null && !c.occ && g.easyNp && !g.np) { const p = OwnProfile.build(c, E, day, HP).profile, x = p.np.short ? NpMore.plan(E, p, { who: 'me', nowYear: nowYear() }) : null; if (x && x.ok) g.fill = x; }   // 10년을 못 채우면 몇 년 더 내면 되는지
  return g; };
// 그만둔 뒤 생활비: 지금 돈으로 얼마인지와 지금의 몇 %인지
const aftWon = (a) => a.aftW || Math.round(livOf(a) * (a.aftP || 100) / 100), aftPc = (a) => Math.round(aftWon(a) / Math.max(1, livOf(a)) * 100), aftTx = (a) => aftPc(a) === 100 ? `지금처럼 ${man(aftWon(a))}` : `${man(aftWon(a))}(지금의 ${aftPc(a)}%)`;
// 「이 중에 있는 것만」: 답의 칸과 화면의 이름
const ETC = { home: ['내 집', '지금 살고 있어요'], rent: ['전세·월세', '돌려받을 보증금'], rentH: ['세 준 집·빈 집', '내가 안 사는 집'], land: ['땅·상가', '논밭, 산, 가게'], stock: ['주식·빌려준 돈', '상장 안 된 회사 주식'], ot: ['다른 집·땅', '무엇인지 골라요'], pv: ['연금보험', '2000년까지 든 개인연금도 여기예요'], spGov: ['배우자 공무원연금', '교사·군인연금도'], spPs: ['배우자 연금통장', '연금저축, IRP'], peak: ['임금피크', '그만두기 전 월급이 줄어요'] };
// 고르는 단추의 묶음: 사는 곳, 가진 재산, 받을 연금과 월급
const ETCG = [['지금 사는 곳', ['home', 'rent']], ['따로 가진 재산', ['rentH', 'land', 'stock', 'ot']], ['받을 연금과 월급', ['pv', 'spGov', 'spPs', 'peak']]];
const etcKeys = (a) => Object.keys(ETC).filter(k => k === 'ot' ? !!a.ot : k === 'peak' ? a.job === 'work' : k === 'spPs' || k === 'spGov' ? !!a.spouse && a.spouse !== 'none' : true);
const etcOn = (a, k) => EstateUI.GRP[k] ? EstateUI.of(a, k).length > 0 : k === 'spGov' ? !!a.spOcc : k === 'rent' ? !a.home && EstateUI.renting(a) : !!a[k];
const etcOf = (a) => etcKeys(a).filter(k => etcOn(a, k));   // 문장에 적을 이름
const etcAmt = (a, k) => k === 'home' && a.home ? `(${eokMan(a.home)})` : k === 'rent' && a.depOut ? `(${eokMan(a.depOut)})` : k === 'pv' && a.pv ? `(월 ${man(a.pv)})` : k === 'spPs' && a.spPs ? `(${eokMan(a.spPs)})` : '';
const etcNm = (a, k) => { if (k === 'rent') return OwnProfile.depName(a); if (k === 'spGov') return '배우자 ' + OccUI.name(a, 'sp'); const l = EstateUI.GRP[k] ? EstateUI.of(a, k) : []; return l.length === 1 ? OwnProfile.nameOf(l[0]) : l.length ? `${ETC[k][0]} ${l.length}${k === 'rentH' ? '채' : '가지'}` : ETC[k][0]; };
const bigNow = (a) => (a.big || []).filter(b => b.y >= nowYear());
const a0done = (a) => a.job === 'done', livOf = (a) => a.left !== null ? Math.max(1e5, Rough.living(a)) : a.living;

// ---------- 넣던 답은 다 넣을 때까지 이 폰에 남김(판 2.2: 창을 닫거나 전화를 받고 와도 이어서) ----------
const DRAFT = 'tp_draft', putDraft = (t) => { try { localStorage.setItem(DRAFT, t); } catch (e) {} }, dropDraft = () => { try { localStorage.removeItem(DRAFT); } catch (e) {} };
function loadDraft() {
  try { const d = JSON.parse(localStorage.getItem(DRAFT) || 'null'); if (!d || !d.a || !Array.isArray(d.done) || !d.a.by && d.done.length < 2) return null;
    const a = OwnProfile.clean({ ...d.a, by: d.a.by || 1970 }); return a ? { a: { ...a, by: d.a.by ? a.by : null }, done: d.done.filter(k => typeof k === 'string' && k.length < 9), now: d.now && typeof d.now === 'object' ? d.now : null } : null; } catch (e) { return null; }
}
// 맞벌이의 배우자 국민연금은 배우자 월급으로 어림해 두고 묻지 않음(문장에서 누르면 고침)
const asked = (a) => cellsOf(a).filter(k => !(k === 'spNp' && a.spouse === 'work')), atCell = (c, k) => k === 'spNp' && !c.includes(k) ? c.indexOf('np') + 1 : c.indexOf(k);
const nextCell = () => asked(Q.a).find(k => !Q.done.includes(k)) || null;
function openQ() {
  const d = own ? null : loadDraft(), a = d ? d.a : { ...OwnProfile.START, soft: [...OwnProfile.SOFT], ...(own ? own.a : {}) };
  Q = { mode: 'first', a, done: d ? d.done : ['who'], know: {}, one: false, eg: {}, last: null, cont: !!d }; Q.open = nextCell(); const p = d && d.now, ob = (x) => x && typeof x === 'object' ? x : null; if (p && p.k === Q.open) Object.assign(Q, { know: ob(p.know) || {}, ex: ob(p.ex), at: typeof p.at === 'string' ? p.at : null, eg: ob(p.eg) || {} }); drawSay();
}
function openSay(mode, k, one) { const a = { ...own.a, soft: [...own.a.soft], big: own.a.big && bigNow(own.a) }; Q = { mode, a, done: cellsOf(a), open: k || null, know: {}, one: !!one, eg: {}, last: null }; drawSay(); }
const openMine = () => openSay('mine', null, false);
function ownDepth() { if (ownView !== 'q' && ownView !== 'mine') return 1; const c = asked(Q.a), i = Q.open ? atCell(c, Q.open) : c.length; return Q.mode === 'first' ? (own ? 1 : 2) + Math.max(0, i - 1) : 1 + (Q.open && !Q.one ? 1 : 0); }
function ownBack() {
  if (ownView !== 'q' && ownView !== 'mine') return closeFull();
  if (Q.mode === 'mine') { if (Q.ret) return AllUI.again(); if (!Q.open || Q.one) return closeFull(); return openSay('mine'); }
  const c = asked(Q.a), i = Q.open ? atCell(c, Q.open) : c.length;
  if (i <= 1) return own ? closeFull() : openNotice();
  Q.open = c[i - 1]; drawSay();
}

// ---------- 문장 ----------
const PH = { who: '누구', by: '몇 년생', job: '지금 하는 일', fam: '있나요', spB: '몇 년생', aft: '고르기', endPay: '고르기', big: '고르기', quit: '몇 살', high: '고르기', sLeft: '몇 년', etc: '고르기' };   // 아직 안 채운 빈칸에 적는 말
function blank(k, txt) {
  const a = Q.a, has = Q.done.includes(k) || k === 'spNp' && a.spouse === 'work' && Q.done.includes('np'), now = Q.open === k, r = has && roughOf(k, a);
  const pill = r && !now && ['living', 'sev', 'np', 'spNp', 'pay', 'pay2', 'assets', 'quit', 'sLeft', 'spS'].includes(k) && !(k === 'spS' && !a.spQ) && !(k === 'pay2' && !a.spousePay) && !(k === 'spNp' && !gOf(a).spNp) ? '<em class="ow-b est">어림</em>' : '';
  return `<span class="sy-w"><button class="sy-b${now ? ' now' : !has ? ' no' : r ? ' est' : ''}" data-say="${k}"${now ? ' aria-current="true"' : ''}>${has ? txt : PH[k] || '얼마'}</button>${pill}</span>`;
}
const highLine = (a) => a.job === 'self' ? NUM.T.incLow : NUM.T.payLow;
// 「빠진 돈 넣기」로 저장한 돈도 문장에 보임(27.01.02: 저장했는데 「더 나가는 돈은 없어요」라고 나오던 것). 누르면 그 돈을 고침
const keptMore = () => (Q && Q.mode === 'first' ? [] : AllUI.kept1().filter(z => z.x.name !== SV && z.x.name !== SV2));
const keptSay = (z) => { const x = z.x, inn = ['in', 'in1'].includes(x.t), t = { save: '모은 돈에 더했어요', wage: '받는 것으로 봐요' }[x.t] || (inn ? '들어와요' : '나가요'); return `${esc(AllUI.label(x))} <span class="sy-w"><button class="sy-b" data-kf="${esc(String(z.sid))}">${AllUI.money(x)}</button></span>${tail(AllUI.money(x)) ? '이' : '가'} ${x.t === 'save' ? '' : esc(AllUI.when(x)) + ' '}${t}.`; };
function sentence() {
  const a = Q.a, who = { me: '나', try: '다른 사람' }[a.who] || HelpUI.kin(a.who), g = gOf(a), fam = { solo: '없어요', one: '있고 일은 안 해요', two: '있고 직장에 다녀요' }[famOf(a)], Y = nowYear(), yrs = (y) => `${Math.max(0, y - Y)}년`, big = OwnProfile.bigSum(a, Y), etc = etcOf(a), etcName = etc.length > 2 ? `${etcNm(a, etc[0])}${etcAmt(a, etc[0])} 말고도 ${etc.length - 1}가지` : etc.map(k => etcNm(a, k) + etcAmt(a, k)).join(', '), sS = a.spouse === 'work' ? EstateUI.spSev(a) : 0;
  const L = [a.who === 'try' ? `${blank('who', who)}의 돈을 볼게요.` : `${blank('who', who)}의 돈을 볼게요.`,
    `${blank('by', `${a.by}년생`)}${Q.done.includes('by') && a.by ? `<small class="sy-age">(${Y - a.by}세)</small>` : ''}이고 ${blank('job', { work: '회사에 다녀요', self: '가게나 프리랜서예요', done: '지금은 일 안 해요' }[a.job])}.`, `배우자는 ${blank('fam', fam)}.`,
    famOf(a) === 'solo' ? '' : `배우자는 ${blank('spB', a.spBy ? `${a.spBy}년생` : '안 넣음')}${a.spBy && Q.done.includes('spB') ? `<small class="sy-age">(${Y - a.spBy}세)</small>` : ''}이에요.`,
    a.job === 'done' ? '' : a.job === 'self' ? `한 달에 ${blank('pay', man(a.pay))} 벌고` : `월급은 ${blank('pay', man(a.pay))} 받고`,
    a.spouse === 'work' ? `배우자는 ${blank('pay2', a.spousePay ? man(a.spousePay) : '안 넣음')} 받고` : '',
    `한 달에 ${blank('living', man(livOf(a)))} 써요.`, a.job === 'done' ? '' : `일을 그만둔 뒤에는 한 달에 ${blank('aft', aftTx(a))} 쓸래요.`, ...keptMore().map(keptSay),
    a.endPay && Q.done.includes('endPay') ? `생활비 말고 ${blank('endPay', `월 ${man(a.endPay)}, ${yrs(a.endUntil)} 더`)} 내요.` : `${keptMore().length ? '그것 말고 더 나가는 돈은' : '생활비 말고 다달이 더 나가는 돈은'} ${blank('endPay', '없어요')}.`,
    `모은 돈은 모두 ${blank('assets', total(a) ? eokMan(total(a)) : '0원')}${Q.done.includes('assets') ? '이에요' : '예요'}.`,
    `결혼, 이사처럼 한 번에 크게 쓸 돈은 ${blank('big', a.big === null ? '안 넣음' : big ? eokMan(big) : '없어요')}.`,
    a.job === 'done' ? '' : `일은 ${blank('quit', `${g.quit}세`)}까지 할래요.`,
    a.job !== 'work' ? '' : a.sev === 0 || !Q.done.includes('sev') ? `퇴직금은 ${blank('sev', '없어요')}.` : `퇴직할 때 ${blank('sev', eokMan(a.sev ?? g.sev))} 받고`,
    highNear(a) ? `세금 떼기 전 ${a.job === 'self' ? '소득' : '연봉'}은 ${blank('high', a.high === null ? '몰라요' : `${highLine(a)}원${a.high ? '이 넘어요' : ' 아래예요'}`)}.` : '',
    a.occ && Q.done.includes('np') ? `${OccUI.name(a, 'me')}은 ${blank('np', OccUI.val(a, 'me'))}${a.np ? `, 국민연금은 월 ${man(a.np)}` : ''}이에요.` : `국민연금은 ${blank('np', a.np === 0 ? '없어요' : (a.np ?? g.np) ? `월 ${man(a.np ?? g.np)}` : g.fill ? `${g.fill.years}년 더 내면 월 ${man(g.fill.add)}` : '못 받아요')}.`,
    famOf(a) !== 'solo' && !a.spOcc ? `배우자 국민연금은 ${blank('spNp', a.spNp === 0 ? '없어요' : (a.spNp ?? g.spNp) ? `월 ${man(a.spNp ?? g.spNp)}` : '안 넣음')}.` : '',
    a.spouse === 'work' ? `배우자는 ${blank('sLeft', yrs(a.spouseUntil ?? Math.max(nowYear(), (a.spBy || a.by) + NUM.n('AS_SP_UNTIL'))))} 더(${(a.spouseUntil ?? Math.max(nowYear(), (a.spBy || a.by) + NUM.n('AS_SP_UNTIL'))) - (a.spBy || a.by)}세까지) 벌어요.` : '',
    a.spouse === 'work' ? `배우자 ${a.spOcc ? '퇴직수당' : '퇴직금'}은 ${blank('spS', a.spQ === 'none' ? '없어요' : a.spQ && sS ? eokMan(sS) : '안 넣음')}.` : '',
    `집, 땅, 다른 연금은 ${blank('etc', etc.length ? etcName : a.plus ? '없어요' : '안 넣음')}${etc.length && Q.done.includes('etc') ? `${tail(etcName.replace(/\([^)]*\)$/, '')) ? '이' : '가'} 있어요` : ''}.`, survSay(), ...(Q.mode === 'first' ? keptNow().filter(x => x.name === XP).map(x => `다달이 월 ${man(x.amt)}도 ${x.to}년까지 나가요.`) : [])];
  return `<div class="card sy-s">${L.filter(Boolean).map(x => `<p>${x}</p>`).join('')}</div>`;
}

// 햇수도 몰라서 나이로 어림한 퇴직금: 몇 년으로 쳤는지 말하고 바로 고치게
function sevAsk() {
  const a = Q.a; if (Q.mode !== 'first' || a.job !== 'work' || !Q.done.includes('sev') || Q.open === 'sev' || a.sev !== null || a.sevNow !== null) return ''; const g = gOf(a), n = a.ten ?? Math.max(0, nowYear() - g.join);
  return a.ten !== null && !Q.askSev ? '' : (Q.askSev = true, `<div class="note warn ow-soft"><span>지금 회사에 <b>${n}년</b> 다닌 것으로 쳐서 퇴직금이 <b>${eokMan(g.sev)}</b>이에요. 다르면 골라 주세요.</span><div class="ow-g" style="--n:5">${[1, 3, 5, 10, 20].map(y => `<button data-gten="${y}" aria-pressed="${a.ten === y}">${y}년</button>`).join('')}</div></div>`);
}

// ---------- 결론의 폭 ----------
const sayRun = (pk, tr, day) => (x) => { const c = TaxPensionScenario.apply(AllUI.kept(OwnProfile.build(x, E, day, HP).profile), pk, E, nowYear()).profile; return P.run(E, tr && tr.length ? withTries(c).profile : c, { quiet: true }).summary.depletionAge ?? 101; };
function rangeOf(aIn, pk = {}, tr = []) { const a = OwnProfile.clean(aIn); if (!a) return null; const day = own && JSON.stringify(a) === JSON.stringify(OwnProfile.clean(own.a)) ? own.at : localDay(), g = OwnProfile.guess(a, E, day); return Rough.range(a, { living: a.living, sev: a.sev ?? g.sev, np: a.np ?? g.np, gov: g.occ ? g.occ.monthly : 0 }, sayRun(pk, tr, day)); }
let rgT = 0, rgKey = '', rgVal = null;
const rangeNow = (a) => { const m = Q && Q.mode === 'mine', k = JSON.stringify(m ? [a, picks, tries] : a); if (k !== rgKey) { rgKey = k; rgVal = m ? rangeOf(a, picks, tries) : rangeOf(a); } return rgVal; };
// 첫 화면에 적는 폭(바꿔 본 값까지 넣어 셈함)
let mrKey = '', mrVal = null;
const mainRange = () => { if (!isOwn) return null; const k = JSON.stringify([own, picks, tries]); if (k !== mrKey) { mrKey = k; mrVal = rangeOf(own.a, picks, tries); } return mrVal; };
function rangeCard() {
  const c = asked(Q.a), left = c.filter(k => !Q.done.includes(k)).length;
  if (left) return `<div class="card sy-r"><b>빈칸을 다 채우면 여기에 답이 나와요</b><div class="ez-life"><i style="width:${Math.round((c.length - left) / c.length * 100)}%"></i></div><p class="small">${c.length}칸 가운데 ${left}칸 남았어요. 모르면 비슷한 값을 넣어 드려요.</p></div>`;
  return `<div class="card sy-r" data-noasm="1"><div class="sy-rt"><b class="num" id="syAge" aria-live="polite">셈하는 중</b><span id="syWide"></span></div><div class="sy-bar"><i id="syBar"></i></div><div class="ez-ax"><span>60세</span><span>70세</span><span>80세</span><span>90세</span><span>100세</span></div><p class="small"><em class="ez-k">가정</em> ${a0done(Q.a) ? '생활비는 계속 지금만큼 쓰고' : `그만둔 뒤 생활비는 월 ${man(aftWon(Q.a))}`}, 물가 한 해 ${OwnProfile.RULE.infl * 100}%, 이자 같은 수익 한 해 ${OwnProfile.RULE.ret * 100}%.</p></div>`;
}
function fillRange() {
  clearTimeout(rgT); rgT = setTimeout(() => {
    const e = document.getElementById('syAge'); if (!e || !Q) return; const r = rangeNow(Q.a), b = document.getElementById('syBar'), x = (v) => Math.max(0, Math.min(100, (v - 60) / 40 * 100)); if (!r) return;
    e.textContent = r.mid > 100 ? '100세까지 남아요' : `약 ${r.mid}세까지 써요`; const sw = document.getElementById('syWide'); if (sw) sw.textContent = Q.mode === 'first' || r.lo === r.hi ? '' : `넣은 숫자가 조금 틀리면 ${FutureUI.range(r.lo, r.hi)}`; const l = Math.min(97, x(r.lo)); b.style.left = l + '%'; b.style.width = Math.max(3, x(r.hi) - l) + '%';
  }, 60);
}

// ---------- 끝나는 때가 다른 돈, 유족연금: 「모든 숫자」와 같은 저장 칸에 더함(셈은 all-numbers.js) ----------
const keptAll = () => { const k = AllUI.keepGet(); return k ? k.add : []; }, SV = '유족연금', XP = '또 나가는 돈';
const keptNow = () => keptAll().filter(x => x.name === SV || x.name === XP);
function keptSet(l) { const k = AllUI.keepGet() || { v: 1, set: {}, add: [] }; AllUI.keepPut({ ...k, add: l }); rgKey = mrKey = ''; if (own && Q && Q.mode === 'mine') ownChanged(); }
function keptAdd(o) { const l = keptAll(); keptSet([...l, { id: Math.max(0, ...l.map(x => x.id)) + 1, from: nowYear(), to: null, idx: false, ...o }]); }
// 유족연금과 내 국민연금은 둘 다 다 받지 못함(국민연금법 제56조): 내 연금에 유족연금의 30%를 더한 것과 유족연금만 받는 것 가운데 많은 쪽. 내 연금이 나오기 전까지는 그대로 받음
const SV2 = '유족연금 더하기', survOf = () => keptAll().find(x => x.name === SV);
function survSync(a) {
  const m = survOf(), rest = keptAll().filter(x => x.name !== SV && x.name !== SV2); if (!m) { if (rest.length !== keptAll().length) keptSet(rest); return; }
  const Y = nowYear(), at = a.by ? a.by + E.npStartAge(a.by, `${Math.max(a.by + 60, 2026)}-01-01`).age : Y, np = a.gov || a.occ ? 0 : a.np ?? gOf(a).np ?? 0, l = [...rest];
  if (!np || at <= Y) l.push({ ...m, to: null }); else { l.push({ ...m, to: at - 1 }); const v = Math.round(Math.max(NUM.n('NP_SURV_ADD') * m.amt, m.amt - np)); if (v > 0) l.push({ id: Math.max(m.id, ...l.map(x => x.id)) + 1, k: 'inc', name: SV2, t: 'in', amt: v, from: at, to: null, idx: true }); }
  if (JSON.stringify(l) !== JSON.stringify(keptAll())) keptSet(l);
}
const survSay = () => { const m = survOf(), n = keptAll().find(x => x.name === SV2); if (!m) return ''; const pc = Math.round(NUM.n('NP_SURV_ADD') * 100), low = n && Math.abs(n.amt - Math.round(NUM.n('NP_SURV_ADD') * m.amt)) < 2;
  return `유족연금은 ${m.to ? `${m.to}년까지 ` : ''}월 ${man(m.amt)}을 다 받아요.${n ? ` ${n.from}년에 내 국민연금이 나오면 법에 따라 두 연금을 다 받지는 못해요. ${low ? `그때부터는 내 국민연금에 유족연금의 ${pc}%인 월 ${man(n.amt)}을 더해 받아요.` : `그때는 유족연금을 그대로 받는 쪽이 더 많아서, 내 국민연금보다 월 ${man(n.amt)} 많은 것으로 셈했어요.`} 끊기지는 않아요.` : ' 평생 받는 것으로 셈했어요.'}`; };
const keptRows = (nm) => keptAll().filter(x => x.name === nm).map(x => `<div class="sy-l"><button data-kdel="${x.id}"><span>${x.name}</span><b class="num">월 ${man(x.amt)}${x.name === SV && x.to ? '' : x.to ? ` · ${x.to}년까지` : ''}</b><u>빼기</u></button></div>`).join('') + (nm === SV && survOf() ? `<p class="small">${survSay()}</p>` : '');
const exForm = (Y) => Q.ex ? `<h3>또 나가는 돈은 한 달에</h3>${bigStep('exAmt', Q.ex.amt ? eokMan(Q.ex.amt) : '얼마', Q.ex.amt || 0, 10 * W, Num.MON)}${grid('exAmt', Q.ex.amt)}<h3>몇 년 더 내요?</h3><div class="ow-g" style="--n:5">${YRS.map(y => `<button data-exy="${y}" aria-pressed="${Q.ex.y === y}">${y}년</button>`).join('')}</div><button class="chip" data-exy="10">언제 끝날지 몰라요, 10년으로 쳐 주세요</button>` : '<button class="chip" data-exnew="1">끝나는 때가 다른 돈 더 넣기</button>';

// ---------- 칸마다 묻는 말 ----------
// 금액 단추를 바로 보이고, 모르는 사람만 아래 단추로 쉬운 질문을 엶(26.12.27 검수 7번: 「알아요」를 먼저 누르던 한 번을 덜어 냄)
const modeOf = (k, a) => (Q.know[k] ?? knowOf(k, a)) === 'no' ? 'no' : 'yes';
const know2 = (k, zero) => { const no = modeOf(k, Q.a) === 'no', z = k === 'sev' ? Q.a.sev === 0 : Q.a.np === 0; return `<div class="sy-k sy-k2${zero ? '' : ' solo'}" role="group"><button data-know="${no ? 'yes' : 'no'}">${no ? '금액을 알아요' : '몰라요, 비슷한 값으로 넣어 주세요'}</button>${zero ? `<button data-know="zero" aria-pressed="${z}">없어요</button>` : ''}</div>`; };
// 금액이나 햇수를 하나 고르면 바로 다음 칸으로 가는 칸들
const ADV = ['pay', 'pay2', 'living', 'left', 'assets', 'sev', 'np', 'spNp', 'spSev', 'quit', 'ten', 'worked', 'sevTen'];
// 햇수도 모르는 사람: 나이로 어림한 값을 그대로 씀(own.js guess)
const dunno = '<button class="chip" data-dunno="1">이것도 몰라요, 어림한 값으로 넘어갈게요</button>';
const BIGK = { bigAmt: 'amt', bigY: 'y', bigLn: 'ln', bigLp: 'lp' }, lpGuess = (ln) => Math.round((ln || 0) * Estate.LOAN / 12 / 1e4) * 1e4;
// 집 사기: 집값을 넣으면 보증금과 대출은 앱이 뺌. 판 2.3까지 「내 돈으로 낼 금액」으로 넣은 답(p 없음)은 그대로 두고, 누르면 집값으로 바꿈
const buyIn = (a) => !!a.home || (a.props || []).some(x => x.k === 'house' && x.move);
function buyBody(a, b) {
  if (buyIn(a)) return '<p class="small"><b>이미 내 집이 있어서 넣은 금액이 모두 나가는 것으로 셈해요.</b> 지금 집을 팔고 옮길 거면 판 돈과 대출은 빼고, 더 드는 돈만 넣어요. 산 집의 세금은 안 넣어요.</p>';
  if (!b.p) return '<p class="small">내 돈으로 낼 금액이에요. 보증금과 대출로 내는 몫은 뺀 돈이에요.</p><button class="chip" data-buyp="1">집값으로 넣을래요, 보증금은 앱이 빼 줘요</button>';
  const x = OwnProfile.buyCash(a, nowYear()); if (!x) return '';
  return `<p class="small">살 집의 값을 그대로 넣어요. 보증금은 앱이 빼요.</p><h3>이 가운데 대출로 낼 돈</h3>${bigStep('bigLn', b.ln ? eokMan(b.ln) : '없어요', b.ln || 0, ...LIMS.bigLn)}${b.ln ? `<h3>이 대출로 다달이 내는 돈</h3>${bigStep('bigLp', b.lp === 0 ? '다른 칸에 넣었어요' : `${b.lp ? '' : '어림 '}${man(b.lp ?? lpGuess(b.ln))}`, b.lp ?? lpGuess(b.ln), ...LIMS.bigLp)}<p class="small">모르면 그냥 두세요. 이자만 한 해 ${Math.round(Estate.LOAN * 1000) / 10}% 내는 것으로 셈해요. 「생활비 말고 다달이 나가는 돈」에는 또 넣지 않아요.</p>` : ''}
    ${kv2([['집값', eokMan(x.price)], [`살 때 드는 비용 ${Math.round(NUM.n('AS_BUY_COST') * 1000) / 10}%`, `+ ${eokMan(x.fee)}`], ...(x.dep ? [['돌려받는 보증금', `− ${eokMan(x.dep)}`]] : []), ...(x.loan ? [['대출', `− ${eokMan(x.loan)}`]] : []), x.own >= 0 ? ['모은 돈에서 나가요', `약 ${eokMan(x.own)}`, true] : ['모은 돈에 남아요', `약 ${eokMan(-x.own)}`, true]])}
    <p class="small"><em class="ez-k">가정</em> ${x.year}년부터 내 집으로 보고 집 세금과 건강보험료를 셈해요.${EstateUI.renting(a) ? '' : ' 지금 전세나 월세로 살면, 뒤에서 넣는 보증금을 여기서 저절로 빼요.'}</p>`;
}
const kv2 = (l) => `<div class="sy-kv">${l.map(([a, b, c]) => `<div${c ? ' class="sum"' : ''}><span>${a}</span><b class="num">${b}</b></div>`).join('')}</div>`;
const years = (k, v, l, n = 4) => `<div class="ow-g" style="--n:${n}">${l.map(y => `<button data-yr="${k}" data-v="${y}" aria-pressed="${v === y}">${y}년</button>`).join('')}</div>`;
// 고른 것 한 줄: 누르면 그 줄만 펼쳐서 금액을 고침
const line2 = (k, n, v, body) => { if (Q.fresh === k) { Q.eg[k] = v; Q.fresh = null; } const eg = Q.eg[k] === v; if (Q.eg[k] && !eg) delete Q.eg[k]; return `<div class="sy-l${body ? ' on' : ''}"><button data-at="${k}" aria-expanded="${!!body}"><span>${n}</span><b class="num">${eg ? '보기 ' : ''}${v}</b></button>${body ? `<div>${eg ? '<p class="note warn">보기로 넣은 금액이에요. 내 금액으로 바꿔 주세요.</p>' : ''}${body}</div>` : ''}</div>`; };
const openFirst = (l, k) => [...l.filter(x => k(x) === Q.at), ...l.filter(x => k(x) !== Q.at)];   // 펼친 것을 맨 위로
// 아직 안 고른 금액: 앱이 골라 둔 값을 보이지 않고 「얼마」로 비워 둠(판 2.2)
const isNew = (k) => !!Q && Q.mode === 'first' && !Q.done.includes(k) && (k === 'pay2' ? !Q.a.spousePay : k === 'left' ? Q.a.left === null : Q.a.soft.includes(k)), orAsk = (k, t) => isNew(k) ? '얼마' : t;
const dun = (k, t) => Q.mode === 'first' || isSoft(k) ? `<button class="chip" data-nokn="${k}">${t}</button>` : '';   // 「몰라요」: 어림한 금액을 단추에 그대로 적음
// 터무니없이 큰 금액은 한 번 되물음. 넘어가려면 「넣기」를 한 번 더 누름
const ODD = { pay: 3e7, pay2: 3e7, left: 3e7, living: 3e7, endPay: 2e7, np: 5e6, spNp: 5e6, sev: 3e9, spSev: 3e9, assets: 2e10 }, oddOf = (k, v) => ODD[k] && v >= ODD[k] ? v : 0;
const oddNote = (k, v) => oddOf(k, v) ? `<div class="note warn ow-soft"><span><b>${eokMan(v)}이 맞나요?</b> ${['sev', 'spSev', 'assets'].includes(k) ? '' : '한 달 금액이에요. '}맞으면 「넣기」를 눌러요.</span><button class="chip" data-odd="${v / 10}">${eokMan(Math.round(v / 1e5) * 1e4)}으로 고치기</button></div>` : '';
const near5 = (v, l) => v === null || l.includes(v) ? l : [...l, v].sort((a, b) => a - b);
// 태어난 해: 숫자판에 네 자리나 뒤 두 자리. 나이를 바로 보여 줘서 잘못 적은 것을 알아채게 함
const yearNow = (k) => { const v = k === 'by' ? Q.a.by : Q.a.spBy, Y = nowYear(), s = Q.yr && Q.yr.k === k ? Q.yr.s : ''; return s ? { ...Num.year(s, Y - (k === 'by' ? 85 : 100), Y - YOUNG), s } : v && !(Q.yr && Q.yr.k === k) ? { y: v, s: '', old: true } : { wait: true, s: '' }; };
const yearPad = (k, r, lim) => `<div class="mn yr"><div class="mn-v${r.old ? ' fresh' : ''}" aria-live="polite"><b class="num${r.y ? '' : ' ph'}" id="yrV">${r.y ? `${r.y}년생` : (r.s + '····').slice(0, 4)}</b><small${r.bad || r.young ? ' class="hot"' : ''}>${r.y ? `올해 만 ${nowYear() - r.y}세` : r.bad || r.young ? lim : '1974처럼 네 자리나 74처럼 두 자리로 적어요'}</small></div><div class="mn-pad" role="group" aria-label="숫자판">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<button data-yk="${n}">${n}</button>`).join('')}<i></i><button data-yk="0">0</button><button data-yk="x" aria-label="한 글자 지우기">⌫</button></div></div>`;
function yearKey(c) {
  const k = Q.open, s = Q.yr && Q.yr.k === k ? Q.yr.s : ''; Q.yr = { k, s: Num.typed(s, c) }; const r = yearNow(k); if (k === 'by' && Q.by0 === undefined) Q.by0 = Q.a.by || null; if (r.y && !r.old) Q.a[k === 'by' ? 'by' : 'spBy'] = r.y;
  if (c !== 'x' && r.y && !r.old) return cellDone();   // 네 자리나 뒤 두 자리가 맞으면 바로 다음으로. 나이는 문장에 보임
  drawSay(true); const b = document.querySelector(`[data-yk="${c}"]`); if (b) b.focus({ preventScroll: true });
}
// 컴퓨터 자판으로도 적을 수 있게
document.addEventListener('keydown', (e) => { if (!Q || (Q.open !== 'by' && Q.open !== 'spB') || e.ctrlKey || e.metaKey || e.altKey || Num.isOpen() || !document.getElementById('yrV') || document.getElementById('own').classList.contains('hidden') || document.getElementById('whyDlg').hasAttribute('open')) return; if (/^\d$/.test(e.key)) { yearKey(e.key); e.preventDefault(); } else if (e.key === 'Backspace') { yearKey('x'); e.preventDefault(); } else if (e.key === 'Enter') { const b = document.getElementById('syOk'); if (b && !b.disabled) { e.preventDefault(); b.click(); } } });
// 1년부터 그대로 고르게(판 2.2)
const YRS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 15, 20, 25, 30], LOAN = '<p class="small">다달이 갚는 대출만 여기 넣어요. 전세대출처럼 나중에 한꺼번에 갚는 돈은 뒤의 보증금 칸에서 빼요.</p>';
const TENS = [1, 3, 5, 10, 15, 20, 25, 30], WKS = [5, 10, 15, 20, 25, 30, 35, 40];
const ASK = {
  who: (a) => ({ t: '누구 숫자를 넣나요?', auto: true, b: `<div class="ow-g" style="--n:2">${[['me', '🙋 나'], ['try', '🧑 다른 사람'], ['mom', '👩 어머니'], ['dad', '👨 아버지'], ['gma', '👵 할머니'], ['gpa', '👴 할아버지']].map(([x, l]) => `<button data-who="${x}" aria-pressed="${HelpUI.isKin(a, x)}">${l}</button>`).join('')}</div>` }),
  by: (a, w) => { const r = yearNow('by'), Y = nowYear();
    return { t: w ? `${w}는 몇 년에 태어나셨나요?` : '몇 년에 태어났나요?', ok: !!r.y, tall: true, b: yearPad('by', r, `${Y - 85}년생부터 ${Y - YOUNG}년생까지 넣을 수 있어요`)
      + (r.young ? `<div class="note warn ow-soft"><span><b>부모님 숫자로 해 보세요.</b> 이 앱에는 ${Y - YOUNG}년생까지만 넣을 수 있어요.</span>${own ? '' : '<button class="chip" id="owPar">부모님 숫자 넣기</button><button class="chip" id="owSee">가짜 숫자로 구경하기</button>'}</div>` : '') }; },
  job: (a, w) => ({ t: w ? `${w}는 지금 일하세요?` : '지금 일하세요?', auto: true, b: [['work', '회사에 다녀요', '공무원, 교사, 군인과 휴직 중인 사람도 여기예요. 공무원연금은 뒤에서 따로 물어요'], ['self', '가게를 하거나 프리랜서예요', '농사, 운전, 배달처럼 혼자 하는 일도 여기예요'], ['done', '지금은 일 안 해요', '퇴직했거나 집안일을 하거나 쉬고 있어요']].map(([x, l, s]) => optO('job', x, Q.done.includes('job') && a.job === x, l, s)).join('') }),
  aft: (a, w) => { const L = livOf(a), p = aftPc(a), did = Q.done.includes('aft'), my = did && ![100, 60, 70, 80, 90, 110, 120].includes(p) || did && !!a.aftW;
    return { t: `${w ? w + '가 ' : ''}일을 그만둔 뒤에는 한 달에 얼마 쓸까요?`, auto: true, b: `<button class="pk-opt" data-aft="100" aria-pressed="${did && !my && p === 100}"><span><b>지금과 똑같이</b><small>한 달 ${man(L)}</small></span><i aria-hidden="true"></i></button>
      <div class="ow-g sy-t" style="--n:3">${[90, 80, 70, 60, 110, 120].map(x => `<button data-aft="${x}" aria-pressed="${did && !my && p === x}">지금의 ${x}%<small>월 ${man(L * x / 100)}</small></button>`).join('')}</div>
      ${my ? kv2([['내가 적은 것', `월 ${man(aftWon(a))} · 지금의 ${p}%`, true]]) : ''}<div class="sy-k sy-k2" role="group"><button data-aftin="pct">%로 적기</button><button data-aftin="won">금액으로 적기</button></div>
      <p class="small">요즘 물건값으로 골라요. 앞으로 오를 물가는 앱이 해마다 더해서 셈해요. 몰라도 「지금과 똑같이」를 누르면 돼요.${a.endPay || a.rentPay && a.rentAdd ? ' 대출이나 월세처럼 따로 넣은 돈은 여기서 안 줄어요.' : ''}${a.rentPay && !a.rentAdd ? ' 월세도 이 금액에 들어 있는 것으로 봐요.' : ''}</p>` }; },
  fam: (a) => { const f = Q.done.includes('fam') && a.spouse !== null ? famOf(a) : '', d = a.job === 'done', F = FAMW(a), s = { solo: '아니요, 없어요', one: d ? '네, 배우자도 일을 안 해요' : '네, 배우자는 일을 안 해요', two: d ? '네, 배우자는 직장에 다녀요' : '네, 배우자도 월급을 받아요' }, SUB = { solo: '지금 혼자 사는 사람은 모두 여기예요', one: '가게 일을 월급 없이 돕거나 쉬고 있어도 여기예요', two: '휴직 중이어도 여기예요' };
    return { t: HelpUI.kin(a.who) ? `${HelpUI.kin(a.who)}에게 배우자가 있나요?` : '배우자가 있나요?', auto: true, b: ['solo', 'one', 'two'].map(x => `<button class="pk-opt" data-fam="${x}" aria-pressed="${f === x}"><span><b>${s[x]}</b><small>${F[x]}${SUB[x] ? `. ${SUB[x]}` : ''}</small></span><i aria-hidden="true"></i></button>`).join('') }; },
  spB: (a, w) => { const r = yearNow('spB'), Y = nowYear();
    return { t: '배우자는 몇 년에 태어났나요?', ok: !!r.y, tall: true, b: `<button class="chip" data-spsame="${a.by}">${w || '나'}와 같은 해예요 (${a.by}년)</button>` + yearPad('spB', r, `${Y - YOUNG}년생까지 넣을 수 있어요`) }; },
  spS: (a) => { const won = a.spQ === 'won', v = EstateUI.spSev(a);
    const nm = a.spOcc ? '퇴직수당' : '퇴직금'; return { t: a.spOcc ? '배우자는 지금까지 몇 년 다녔어요?' : '배우자는 지금 회사에 몇 년 다녔어요?', auto: !won, b: `<p class="small">${a.spOcc ? '공무원, 교사, 군인은 그만둘 때 퇴직금 대신 퇴직수당을 받아요. 연금과 따로 한 번 받는 돈이에요. 비슷한 햇수를 골라요.' : '배우자 퇴직금을 어림해요. 비슷한 햇수를 골라요.'}</p><div class="ow-g" style="--n:4">${near5(a.spQ === 'ten' ? a.spTen : null, TENS).map(y => `<button data-sps="ten" data-v="${y}" aria-pressed="${a.spQ === 'ten' && a.spTen === y}">${y}년</button>`).join('')}</div><div class="ow-g" style="--n:3"><button data-sps="none" aria-pressed="${a.spQ === 'none'}">${nm} 없어요</button><button data-sps="dunno" aria-pressed="${a.spQ === 'dunno'}">몰라요</button><button data-sps="won" aria-pressed="${won}">금액을 알아요</button></div>${won ? bigStep('spSev', eokMan(a.spSev), a.spSev, ...LIMS.sev) + '<p class="small">그만둘 때 받을 돈이에요. 세금 떼기 전 금액을 골라요.</p>' : a.spQ && v ? kv2([[`어림한 배우자 ${nm}`, `약 ${eokMan(v)}`, true]]) : ''}` }; },
  pay: (a, w) => ({ t: w ? `${w}는 한 달에 얼마 버시나요?` : '한 달에 얼마 벌어요?', ok: a.pay > 0 && !isNew('pay'),
    b: `<p class="small">${a.job === 'self' ? '찍히는 돈에서 재료비 같은 든 돈과 세금, 보험료를 빼고 남는 돈이에요. 달마다 다르면 한 해 평균을 골라요. 세금과 보험료를 모르면 든 돈만 빼고 골라도 돼요. 그러면 답이 조금 좋게 나와요.' : '세금과 보험료를 떼고 통장에 들어오는 돈이에요. 휴직이나 병가 중이면 돌아간 뒤에 받을 월급을 골라요.'} 올해 쉰 달은 결과의 「연금통장」에서 물어봐요. <b>한 사람 것만</b> 골라요.</p>` + bigStep('pay', orAsk('pay', eokMan(a.pay)), a.pay, ...LIMS.pay) + dun('pay', `몰라요, 월 ${man(OwnProfile.START.pay)}으로 쳐 주세요`) + grid('pay', a.pay) }),
  high: (a) => ({ t: a.job === 'self' ? `한 해 번 돈에서 재료비 같은 든 돈을 빼면 ${NUM.T.incLow}원이 넘나요?` : `세금 떼기 전 연봉이 ${NUM.T.payLow}원보다 많나요?`, auto: true, b: segO('high', Q.done.includes('high') ? a.high : undefined, [[true, '네'], [false, '아니요'], [null, '몰라요']]) + `<p class="small">${a.job === 'self' ? '5월에 신고할 때 「종합소득금액」이라고 나와요. ' : ''}연금통장에 넣을 때 돌려받는 세금이 달라져요. 몰라도 돼요.</p>` + NextUI.go('high') }),
  pay2: (a) => { const v = a.spousePay || 200 * W; return { t: '배우자는 한 달에 얼마 벌어요?', ok: !isNew('pay2'), b: '<p class="small">통장에 들어오는 돈이에요.</p>' + bigStep('pay2', orAsk('pay2', eokMan(v)), v, ...LIMS.pay2) + dun('pay2', `몰라요, 월 ${man(200 * W)}으로 쳐 주세요`) + `<button class="chip" data-spocc="1" aria-pressed="${!!a.spOcc}">${a.spOcc ? '✓ ' : ''}배우자가 공무원, 교사, 군인이에요</button>${a.spOcc ? '<p class="small">연금 금액은 뒤의 「집, 땅, 다른 연금」에서 물어봐요.</p>' : ''}` + grid('pay2', a.spousePay) }; },
  living: (a, w) => { const m = a.job === 'done' ? 'yes' : modeOf('living', a), v = Rough.living({ ...a, left: a.left ?? 0 }), low = a.left !== null && v < LIMS.living[0];
    const d = m === 'yes' ? '<p class="small">집 전체가 쓰는 돈이에요. <b>월세를 내면 꼭 더해서</b> 골라요. 대출, 학원비, 부모님께 드리는 돈은 다음에 따로 물어봐요.</p>' + bigStep('living', orAsk('living', eokMan(a.living)), a.living, ...LIMS.living) + (a.job !== 'done' && a.living + (a.endPay || 0) > incOf(a) ? '<p class="note warn">버는 돈보다 많이 써요. 맞으면 「넣기」를 한 번 더 눌러요. 모자란 만큼 모은 돈에서 빠져요.</p>' : '') + (a.job === 'done' ? '' : know2('living')) + grid('living', a.living)
      : m === 'no' ? `<h3>그럼 한 달에 얼마 남아요?</h3><p class="small">저축한 돈과 통장에 그냥 남은 돈을 더해 주세요.</p>${bigStep('left', orAsk('left', wonL(a.left ?? 50 * W)), a.left ?? 50 * W, ...LIMS.left)}${grid('left', a.left, 4)}${a.left === null ? '' : low ? '<p class="note warn">남는 돈이 버는 돈보다 많거나 비슷해요. 다시 골라 주세요.</p>' : kv2([['버는 돈', man(incOf(a))], ['남는 돈', `− ${man(a.left ?? 50 * W)}`.replace('− -', '+ ')], ...(a.endPay ? [['다달이 더 나가는 돈', `− ${man(a.endPay)}`]] : []), ['어림한 생활비', `약 ${man(Rough.living({ ...a, left: a.left ?? 50 * W }))}`, true]])}${Q.done.includes('endPay') ? '' : '<p class="small">다음 칸에서 대출, 학원비, 부모님께 드리는 돈을 넣으면 그만큼 빼고 다시 셈해요.</p>'}` : '';
    return { t: w ? `${w} 댁은 월세, 관리비까지 한 달에 얼마 쓰나요?` : '월세, 관리비까지 한 달에 얼마 써요?', ok: !!m && !low && !(m === 'no' ? a.left === null : a.job !== 'done' && isNew('living') || a.job === 'done' && isNew('living')), b: d + (m === 'no' ? know2('living') : '') }; },
  endPay: (a) => { const Y = nowYear(), on = Q.know.endPay ?? (Q.done.includes('endPay') ? !!a.endPay : a.endPay || keptAll().some(x => x.name === XP) ? true : null);
    return { t: '생활비 말고 다달이 더 나가는 돈이 있나요?', ok: on === false || on === true && !!a.endPay && !!a.endUntil && !Q.ex, auto: on !== true, b: Q.ex && on ? `<p class="small">첫 번째는 월 ${eokMan(a.endPay)}, ${a.endUntil}년까지예요.</p>${keptRows(XP)}${exForm(Y)}<p class="small">금액과 햇수를 둘 다 고르면 넣어져요.</p><button class="chip" data-exno="1">안 넣을래요</button>` : `<div class="sy-k" role="group"><button data-end="0" aria-pressed="${on === false}">없어요</button><button data-end="1" aria-pressed="${on === true}">있어요</button></div>` + (on ? `<p class="small">대출 갚는 돈, 학원비, 부모님께 드리는 돈, 간병비를 더해요. 끝나는 때가 다른 돈은 밑에서 하나씩 더 넣어요.</p>${LOAN}${a.endPay && a.endUntil && keptAll().some(x => x.name === XP) ? `<p class="note ok">첫 번째 월 ${eokMan(a.endPay)} 말고, ${keptAll().filter(x => x.name === XP).map(x => `월 ${man(x.amt)}(${x.to}년까지)`).join(', ')}도 넣었어요.</p>` : ''}<h3>한 달에</h3>${bigStep('endPay', a.endPay ? eokMan(a.endPay) : '얼마', a.endPay || 50 * W, ...LIMS.endPay)}${grid('endPay', a.endPay)}<h3>앞으로 몇 년 더 내요?</h3><div class="ow-g" style="--n:5">${YRS.map(y => `<button data-yr="endUntil" data-v="${Y + y}" aria-pressed="${a.endUntil === Y + y}">${y}년</button>`).join('')}</div>${bigStep('endUntil', a.endUntil ? `${a.endUntil - Y}년 (${a.endUntil}년까지)` : '몇 년', a.endUntil || Y + 10, Y + 1, Y + 40)}<button class="chip" data-nokn="endUntil">언제 끝날지 몰라요, 10년으로 쳐 주세요</button>${a.endPay && a.endUntil ? keptRows(XP) + exForm(Y) : keptRows(XP) && `<p class="small">앞에 넣은 것도 그대로 있어요.</p>${keptRows(XP)}`}` : `<p class="small">대출 갚는 돈, 학원비, 부모님께 드리는 돈, 간병비처럼 다달이 나가다가 몇 년 뒤에 끝나는 돈이에요.</p>${LOAN}`) }; },
  assets: (a, w) => ({ t: w ? `${w} 댁이 모은 돈은 얼마예요?` : '모은 돈은 얼마예요?', ok: !isNew('assets'), b: `<p class="small">예금, 주식, 펀드, 연금통장을 모두 더해요.${a.job === 'done' ? ' <b>받은 퇴직금도 더해요.</b>' : ''} ${famOf(a) !== 'solo' ? '배우자 것도 더해요. ' : ''}집, 보증금, ${a.job === 'done' ? '' : '퇴직금, '}빚은 뒤에서 따로 물어봐요.</p>` + bigStep('assets', orAsk('assets', total(a) ? eokMan(total(a)) : '없어요'), total(a), ...LIMS.assets) + dun('assets', `몰라요, ${eokMan(OwnProfile.START.assets)}으로 쳐 주세요`) + grid('assets', isNew('assets') ? null : total(a)) }),
  big: (a) => { const Y = nowYear(), L = a.big || [], N = OwnProfile.BIG, at = L.find(b => b.k === Q.at), bigL = openFirst(L, b => b.k).map(b => line2(b.k, N[b.k].name, `${eokMan(b.amt)} · ${b.y === Y ? '올해' : `${b.y - Y}년 뒤`}`, b === at ? `${bigStep('bigAmt', eokMan(b.amt), b.amt, ...LIMS.bigAmt)}${grid(b.p && !buyIn(a) ? 'bigHome' : 'bigAmt', b.amt, 4, 'bigAmt')}${bigStep('bigY', b.y === Y ? `올해 (${Y}년)` : `${b.y - Y}년 뒤 (${b.y}년)`, b.y, Y, Y + 50)}${{ buy: b.k === 'buy' ? buyBody(a, b) : '', debt: '<p class="small">다달이 갚는 대출은 「생활비 말고 다달이 나가는 돈」에, 전세대출은 뒤의 보증금 칸에서 빼요.</p>', wed: '<p class="small">자녀가 여럿이면 모두 더해요.</p>', edu: '<p class="small">앞으로 낼 등록금을 모두 더해요. 다달이 내는 학원비는 앞 칸에 넣어요.</p>', move: '<p class="small">이사 비용과 새로 살 물건값이에요. 보증금은 뒤에서 따로 물어봐요.</p>' }[b.k] || ''}` : '')).join('');
    return { t: '결혼이나 이사처럼 한 번에 크게 쓸 돈이 있나요?', go: L.length ? '' : '없어요', tall: true, b: `${at ? bigL + '<p class="small" style="margin:0">다른 것도 있으면 눌러요</p>' : '<p class="small">1,000만원부터, 있는 것을 모두 눌러요. 한 번에 갚을 빚도 여기에 넣어요. 전세대출은 뒤의 보증금 칸에서 따로 물어봐요.</p>'}<div class="ow-g sy-t${at ? ' sm' : ''}" style="--n:${at ? 3 : 2}">${Object.keys(N).map(k => `<button data-big="${k}" aria-pressed="${L.some(b => b.k === k)}">${N[k].name}</button>`).join('')}</div>`
      + (at ? '' : bigL) }; },
  etc: (a) => { const Y = nowYear(), g = gOf(a), npA = a.by ? E.npStartAge(a.by, `${Math.max(a.by + 60, 2026)}-01-01`).age : 65, K = etcKeys(a), on = K.filter(k => etcOn(a, k)), at = on.includes(Q.at);
    const val = { home: () => eokMan(a.home), rent: () => EstateUI.rentVal(a), rentH: () => EstateUI.sum(a, 'rentH'), land: () => EstateUI.sum(a, 'land'), stock: () => EstateUI.sum(a, 'stock'), ot: () => eokMan(a.ot) + (a.otRent ? ` · 월세 ${man(a.otRent)}` : ''), pv: () => `월 ${man(a.pv)} · ${a.pvFrom - a.by}세부터`, spGov: () => OccUI.val(a, 'sp'), peak: () => '3년 동안 줄어요', spPs: () => eokMan(a.spPs || 0) };
    const body = { home: () => bigStep('home', eokMan(a.home), a.home, ...LIMS.home) + grid('home', a.home) + '<p class="small">지금 팔면 받을 값이에요. 이 집을 팔아서 쓰지는 않고, 집 세금과 건강보험료를 셈해요.</p>' + ((a.big || []).some(b => b.k === 'buy') ? `<p class="note">앞에서 「집 사기」에 넣은 ${eokMan(a.big.find(b => b.k === 'buy').amt)}은 모두 나가는 것으로 셈해요. 지금 집을 팔고 옮길 거면 「한 번에 크게 쓸 돈」에서 더 드는 돈만 넣어요.</p>` : '') + EstateUI.homeOwner(a) + EstateUI.homeCost(a), rent: () => EstateUI.rentBody(a), rentH: () => EstateUI.body(a, 'rentH'), land: () => EstateUI.body(a, 'land'), stock: () => EstateUI.body(a, 'stock'),
      ot: () => EstateUI.oldBody(a),
      pv: () => bigStep('pv', '월 ' + man(a.pv), a.pv, ...LIMS.pv) + grid('pv', a.pv) + bigStep('pvFrom', `${a.pvFrom - a.by}세부터`, a.pvFrom, a.by + 45, a.by + 80) + segO('pvL', a.pvYears === null, [[true, '평생 받아요'], [false, '정해진 햇수만']]) + (a.pvYears !== null ? bigStep('pvYears', `${a.pvYears}년 동안`, a.pvYears, 5, 40) : '') + '<p class="small">연금저축과 IRP는 여기 말고 모은 돈에 넣어요.</p>',
      spGov: () => { Q.spAsk = false; return OccUI.body(a, 'sp'); },
      peak: () => `<p class="small"><em class="ez-k">가정</em> 그만두기 전 ${NUM.T.peakN}년 동안 월급이 ${NUM.T.peak} 줄어요. 회사마다 달라요.</p>`,
      spPs: () => bigStep('spPs', eokMan(a.spPs || 0), a.spPs, ...LIMS.spPs) + grid('spPs', a.spPs) + `<h3>아까 넣은 모은 돈에 들어 있나요?</h3>${segO('spPsIn', !!a.spPsIn, [[true, '들어 있어요'], [false, '따로 있어요']])}<p class="small">연금저축이나 IRP(내가 따로 만든 연금통장)예요. 세금은 한 사람씩 매겨서 나눠 넣으면 더 맞아요.</p>` };
    return { t: '집, 땅, 다른 연금 가운데 있는 것만 눌러요', go: on.length ? '' : '없어요', tall: true, b: (!at && on.length ? `<p class="small" style="margin:0"><b>넣은 것</b> 누르면 고쳐요</p>${keptRows(SV)}${on.map(k => line2(k, `✓ ${etcNm(a, k)}`, val[k](), '')).join('')}` : '') + (at ? openFirst(on, k => k).map(k => line2(k, etcNm(a, k), val[k](), k === Q.at ? body[k]() : '')).join('') + '<p class="small" style="margin:0">다른 것도 있으면 눌러요</p>' : '') + (!at && nowYear() - (a.by || 1980) >= 60 ? '<p class="small" style="margin:0">기초연금은 여기 안 넣어도 돼요. 앱이 셈해서 넣어 드려요.</p>' : '') + (at ? [['', K]] : ETCG.map(([t, l]) => [a.job === 'work' ? t : t.replace('과 월급', ''), l.filter(k => K.includes(k))])).map(([h3, l]) => `${h3 ? `<h3>${h3}</h3>` : ''}<div class="ow-g sy-t two${at ? ' sm' : ''}" style="--n:2">${l.map(k => `<button data-etc="${k}" aria-pressed="${on.includes(k)}">${ETC[k][0]}<small>${ETC[k][1]}</small></button>`).join('')}${!h3 || h3 === '받을 연금과 월급' || h3 === '받을 연금' ? `<button data-surv="1" aria-pressed="${!!survOf()}">유족연금<small>가족이 떠난 뒤 받는 연금</small></button>` : ''}</div>`).join('') + (at || !on.length ? keptRows(SV) : '') + (Q.swap ? `<p class="note ok">${Q.swap}</p>` : '') }; },
  quit: (a, w) => { const g = gOf(a), v = g.quit, l = [55, 58, 60, 62, 65, 70].filter(x => x >= g.age); return { t: w ? `${w}는 몇 살까지 일하실 생각인가요?` : '몇 살까지 일할 생각이에요?', b: bigStep('quit', `${v}세 (${a.by + v}년)`, v, Math.max(40, g.age), Math.max(80, g.age)) + `<div class="ow-g" style="--n:3">${l.map(x => `<button data-yr="quit" data-v="${x}" aria-pressed="${a.quit === x}">${x}세</button>`).join('')}</div><p class="small">${a.job === 'self' ? '가게나 프리랜서는 정년이 없으니 그만두고 싶은 나이를 골라요.' : `회사 정년은 법으로 ${NUM.T.quit}세부터예요.`}</p>${Q.mode === 'mine' && isOwn ? '<button class="chip" data-ages="1">나이마다 어떻게 되는지 나란히 보기</button>' : ''}${g.age < NUM.T.quit ? dun('quit', `몰라요, ${NUM.T.quit}세로 쳐 주세요`) : ''}` }; },
  sev: (a, w) => { const g = gOf(a), m = modeOf('sev', a), now = a.sevNow !== null, v = now ? a.sevNow : a.sev, Yq = a.by + g.quit;
    const d = m === 'yes' ? `<h3>어떤 금액을 아나요?</h3>${segO('sevKind', now, [[false, '그만둘 때 받을 돈'], [true, '지금까지 쌓인 돈']])}${v ? bigStep('sev', eokMan(v), v, ...LIMS.sev) : ''}${know2('sev', true)}${grid('sev', v)}${now ? kv2([[`${g.quit}세까지 더 쌓이면`, `약 ${eokMan(g.sev)}`, true]]) : `<p class="small">${Yq}년에 그만둘 때 받을 돈이에요. 세금 떼기 전 금액을 골라요.</p>`}${!now && v && !(a.occ && g.occ && g.occ.st === 'job') ? `<h3>지금 회사에 몇 년 다녔어요?</h3><p class="small">퇴직금에서 떼는 세금이 달라져요. 안 고르면 넣은 금액으로 어림해요.</p>${years('sevTen', a.sevTen ?? null, near5(a.sevTen ?? null, TENS))}` : ''}`
      : m === 'no' ? `<h3>${Q.mid ? '한 번 받은 뒤로 몇 년 다녔어요?' : '지금 회사는 몇 년 다녔어요?'}</h3>${dunno}${years('ten', a.ten, near5(a.ten, TENS))}${a.ten !== null ? kv2([[`${g.quit}세에 받을 퇴직금`, `약 ${eokMan(g.sev)}`, true]]) + '<p class="small">비슷한 햇수를 골라요. 중간정산으로 퇴직금을 미리 받은 적이 있으면, 그 뒤로 다닌 햇수를 골라요.</p>' : '<p class="small">비슷한 햇수를 골라요. 중간정산으로 퇴직금을 미리 받은 적이 있으면, 그 뒤로 다닌 햇수를 골라요. </p>'}` : '';
    return { t: `${w ? w + '가 ' : ''}그만둘 때 퇴직금은 얼마 받아요?`, ok: m === 'yes' ? v !== null : a.ten !== null, b: d + (m === 'no' ? NextUI.go('sev') + know2('sev', true) : '') + (m === 'yes' ? '<button class="chip" data-midsev="1">중간에 한 번 받았어요</button><p class="small">위로금이나 명예퇴직금을 받기로 했으면 더해서 적어요. 이미 다 받아서 통장에 있으면 「없어요」를 눌러요. 그 돈은 모은 돈에 들어 있어요.</p>' : '') }; },
  np: (a, w) => { if (a.occ) return { t: `${w ? w + '는 ' : ''}공무원·교사·군인연금을 얼마 받아요?`, tall: true, b: OccUI.body(a, 'me') }; const g = gOf(a), m = modeOf('np', a), at = a.by ? E.npStartAge(a.by, `${Math.max(a.by + 60, 2026)}-01-01`).age : 65, got = g.age >= at, v = a.np;
    const d = m === 'yes' ? `<p class="small">${got ? '다달이 통장에 들어오는 국민연금을 골라요. <b>아직 신청을 안 했으면</b> 국민연금 앱의 「예상연금」 금액을 골라요. 지금 받을지 미룰지는 결과에서 견줘 드려요.' : '국민연금 앱의 「예상연금」에서 <b>「현재가치」 옆에 적힌 금액</b>을 골라요. 요즘 물건값에 맞춘 돈이에요.'}</p>${v ? bigStep('np', '월 ' + man(v), v, 5 * W, LIMS.np[1]) : ''}${know2('np', true)}${grid('np', a.np)}`
      : m === 'no' ? (a.job === 'done' ? kv2([['어림한 국민연금', g.np ? `약 월 ${man(g.np)}` : '못 받아요', true]]) + '<p class="small">나이로 셈한 금액이에요. 지금 돈 기준이에요.</p>' : `<h3>지금까지 모두 몇 년 일했어요?</h3>${dunno}${years('worked', a.worked, near5(a.worked, WKS))}${a.worked !== null ? kv2([g.fill ? [`${g.fill.years}년 더 내면`, `약 월 ${man(g.fill.add)}`, true] : ['어림한 국민연금', g.np ? `약 월 ${man(g.np)}` : '못 받아요', true]]) + `<p class="small">${g.np ? '지금 돈 기준이에요.' : g.fill ? `지금 계획으로는 ${NUM.T.npMin}년을 못 채워서 다달이 못 받아요. 더 낼지는 결과에서 골라요. 지금 돈 기준이에요.` : `보험료를 ${NUM.T.npMin}년은 내야 다달이 받아요.`}${a.job === 'self' ? ' 가게나 프리랜서는 버는 돈보다 적게 낸 것으로 셈해요.' : ''}</p>` : '<p class="small">다른 회사나 가게에서 일한 해도 더해요. 비슷한 햇수를 골라요.</p>'}`) : '';
    return { t: got ? `${w ? w + '는 ' : ''}국민연금을 얼마 받아요?` : `${w ? w + '는 ' : ''}${at}세부터 국민연금을 얼마 받아요?`, ok: m === 'yes' ? v !== null : a.job === 'done' || a.worked !== null, b: d + (m === 'no' ? NextUI.go('np') + know2('np', true) : '') + (m === 'yes' ? '<p class="small">이혼한 뒤 나눠 받는 국민연금은 여기에 더해 적어요. 유족연금은 마지막 칸에서 따로 물어봐요.</p>' : '') + OccUI.line }; },
  spNp: (a) => { const g = gOf(a), v = a.spNp; return { t: '배우자는 국민연금을 얼마 받아요?', auto: !v, b: '<p class="small">한 달 금액이에요. 아직 안 받으면 배우자가 국민연금 앱의 「예상연금」에서 볼 수 있어요.</p>' + (v ? bigStep('spNp', '월 ' + man(v), v, ...LIMS.spNp) : '') + grid('spNp', v) + `<div class="sy-k sy-k2" role="group"><button data-spnp="">${g.spNp ? '몰라요, 비슷한 값으로 넣어 주세요' : '몰라요, 빼고 셈해 주세요'}</button><button data-spnp="0" aria-pressed="${v === 0}">없어요</button></div>` }; },
  sLeft: (a) => { const Y = nowYear(), v = a.spouseUntil === null ? null : a.spouseUntil - Y, l = YRS; return { t: '배우자는 몇 년 더 벌어요?', auto: true, b: `<div class="ow-g" style="--n:5">${near5(v, l).map(y => `<button data-yr="sLeft" data-v="${y}" aria-pressed="${v === y}">${y}년</button>`).join('')}<button data-yr="sLeft" data-v="" aria-pressed="${Q.done.includes('sLeft') && v === null}">몰라요</button></div>` }; },
};

const NM_OF = { who: '누구 숫자인지', by: '태어난 해', job: '하는 일', fam: '배우자', spB: '배우자 태어난 해', pay: '버는 돈', pay2: '배우자가 버는 돈', living: '한 달에 쓰는 돈', aft: '그만둔 뒤 생활비', endPay: '생활비 말고 다달이 나가는 돈', assets: '모은 돈', big: '크게 쓸 돈', quit: '그만두는 나이', sev: '퇴직금', high: '연봉', np: '국민연금', spNp: '배우자 국민연금', sLeft: '배우자가 더 벌 햇수', spS: '배우자 퇴직금', etc: '집, 땅, 다른 연금' };
// ---------- 그리기 ----------
function extraRows() {   // 문장에 없는 칸
  const a = own.a, row = (id, e, t, b, red) => `<button class="ow-e" ${id}><span aria-hidden="true">${e}</span><span><b${red ? ' style="color:var(--red)"' : ''}>${t}</b><small>${b}</small></span><i aria-hidden="true"></i></button>`;
  return `<div class="card"><h3>더 넣으면 더 맞아요</h3>${FileUI.btn()}<div>${row('data-ex="ps"', '🏦', '연금통장 따로 적기', a.ps ? eokMan(a.ps) : a.mixed ? '있으면 따로 적어요. 없으면 그냥 두세요' : '없음')}${a.home ? '' : row('data-ex="depOut"', '🔑', '전세·월세 보증금', EstateUI.renting(a) ? EstateUI.rentVal(a) : '전세나 월세로 살면 넣어요')}${a.spouse && a.spouse !== 'none' ? row('data-ex="spouse"', '🏥', '배우자 건강보험', { work: '직장에서 따로 내요', dep: '내 보험에 올라 있어요', regional: '따로 내요' }[a.spouse]) : ''}</div><button class="chip" id="owAsm">가정 보기</button></div>
    <div class="card"><p class="small">🔒 이 폰에만 있어요. ${dot(own.at)}에 넣은 값이에요.</p><div>${row('id="owExp"', '📦', '파일로 옮기기', '폰을 바꾸기 전에 저장해요')}${row('id="owImp"', '📱', '파일에서 가져오기', '새 폰에서 눌러요')}${row('id="owDel"', '🗑️', '모두 지우기', '이 폰에서 한 번에 지워요', true)}</div></div>`;
}
// 모른다고 한 칸을 무엇으로 어림했는지 한마디
function lastHow(k, a) { if (!roughOf(k, a)) return ''; const g = gOf(a), Y = nowYear(), t = k === 'sev' ? a.sevNow !== null ? '' : `지금 회사에 ${a.ten ?? Math.max(0, Y - g.join)}년 다닌 것으로 쳤어요` : k === 'np' ? a.occ || !(g.np > 0) ? '' : a.worked !== null ? `${a.worked}년 일한 것으로 쳤어요` : `쉰 해를 빼고 보험료를 모두 ${Math.round((g.blind || { years: g.months / 12 }).years)}년 낸 것으로 쳤어요` : k === 'spS' && a.spQ ? `지금 월급으로 ${a.spQ === 'ten' ? a.spTen : NUM.n('AS_ES_SPSEV')}년을 다녔고 그만둘 때까지 더 다니는 것으로 쳤어요` : ''; return t ? `<small style="display:block">${t}. 다르면 고쳐요</small>` : ''; }
function drawSay(keep) {
  const first = Q.mode === 'first', a = Q.a, old = document.getElementById('own'), at = (c) => { const e = old.querySelector(c); return keep && e ? e.scrollTop : 0; }, t1 = at('.pk-body'), t2 = at('.sy-p');
  ownView = first ? 'q' : 'mine';
  if (first && !own && (a.by || Q.done.length > 1)) putDraft(JSON.stringify({ a, done: Q.done, now: Q.open ? { k: Q.open, know: Q.know, ex: Q.ex || null, at: Q.at || null, eg: Q.eg } : null }));
  if (Q.yr && Q.yr.k !== Q.open) Q.yr = null;
  const cA = asked(a), nA = cA.length, nD = cA.filter(k => Q.done.includes(k)).length;
  const w = HelpUI.kin(a.who), s = Q.open ? ASK[Q.open](a, w) : null, ok = s && s.ok !== false, all = !nextCell();
  const el = full(`<div class="pk-head"><button class="pk-x" id="owBack" aria-label="뒤로">${first ? '‹' : '✕'}</button><b>${first ? '내 숫자 넣기' : '문장으로 고치기'}</b><span class="sy-n num">${first ? `${nD} / ${nA}` : ''}</span></div>${first ? `<div class="sy-go" role="img" aria-label="${nA}칸 가운데 ${nD}칸 넣음"><i style="width:${nD / nA * 100}%"></i></div>` : ''}
    <div class="pk-body sy">${first ? (FileUI.noteQ() || Q.cont && '<div class="note ok ow-soft"><span><b>넣던 데부터 이어서 해요.</b> 앞에 넣은 것은 그대로 있어요.</span><button class="chip" id="syNew">처음부터 다시</button></div>' || '') : mineSeg(true) + (ownPrev && !Q.open ? '<button class="chip" id="mnUndo">방금 고친 것 되돌리기</button>' : '')}${sentence()}${sevAsk()}${rangeCard()}${!first && !Q.open ? extraRows() : ''}</div>
    ${s ? `<div class="sy-p${s.tall ? ' tall' : ''}" role="region" aria-label="${s.t}"><h2 tabindex="-1">${s.t}</h2>${ADV.includes(Q.open) ? s.b.replace(/<div class="ow-g"(?=[^>]*>(?:(?!<\/div>)[\s\S])*ow-dir)/, '<p class="sy-tip">딱 맞는 금액이 없으면 <b>직접 적기</b>. 금액을 누르면 바로 다음으로 가요</p>$&') : s.b}${oddNote(Q.open === 'living' && a.left !== null ? 'left' : Q.open === 'spS' ? 'spSev' : Q.open, { assets: isNew('assets') ? 0 : total(a), pay: isNew('pay') ? 0 : a.pay, pay2: a.spousePay || 0, living: a.left !== null ? a.left : isNew('living') ? 0 : a.living, endPay: a.endPay || 0, np: a.np || 0, spNp: a.spNp || 0, sev: a.sevNow ?? a.sev ?? 0, spS: a.spSev || 0 }[Q.open] || 0)}${s.auto ? '' : `<button class="primary ow-c" id="syOk" ${ok ? '' : 'disabled'}>${first && Q.done.includes(Q.open) === false && cellsOf(a).filter(k => !Q.done.includes(k)).length > 1 ? s.go || (['big', 'etc'].includes(Q.open) ? '다음' : '넣기') : s.go || '넣기'}</button>`}${first && !Q.at && ['by', 'job', 'fam', 'living', 'assets'].every(k => Q.done.includes(k)) && nA - nD > 1 ? `<button class="ow-t" id="syQuick">나머지 ${nA - nD}칸은 비슷한 값으로 두고 먼저 보기</button>` : ''}</div>`
      : first ? '<div class="pk-foot"><button class="primary ow-c" id="syEnd">결과 보기</button></div>' : ''}`);
  on('mnUndo', ownUndo); FileUI.bind(); FileUI.bindQ(); const body = el.querySelector('.pk-body'), pan = el.querySelector('.sy-p');
  // 방금 넣은 것 한 줄: 저절로 넘어온 뒤에 틀린 값을 바로 고칠 수 있게
  if (first && pan && Q.last && Q.last !== Q.open && Q.done.includes(Q.last)) { const v = el.querySelector(`.sy-s [data-say="${Q.last}"]`); if (v) pan.insertAdjacentHTML('afterbegin', `<button class="sy-last" data-say="${Q.last}"><span>${roughOf(Q.last, a) ? '어림해서 넣은 것' : '방금 넣은 것'}: ${Q.last === 'spS' && a.spOcc ? '배우자 퇴직수당' : NM_OF[Q.last]} <b class="num">${v.textContent}${Q.last === 'endPay' && keptAll().some(x => x.name === XP) ? ` 말고 ${keptAll().filter(x => x.name === XP).length}가지 더` : ''}</b>${lastHow(Q.last, a)}</span><u>고치기</u></button>`); } body.scrollTop = t1; if (pan) pan.scrollTop = t2;
  if (!keep && Q.open) { const b = el.querySelector(`[data-say="${Q.open}"]`); if (b && b.offsetTop) body.scrollTop = Math.max(0, b.offsetTop - body.clientHeight / 2); }
  if (all) fillRange();
  const show = () => { const p = document.querySelector('.sy-p'); if (p) p.scrollTop = 0; };   // 고르는 단추와 펼친 금액 칸이 함께 보이게
  let go = false;   // 금액·햇수를 골라 끝난 칸이면 바로 다음 칸으로. 버는 돈보다 많이 쓰는 것처럼 알릴 말이 있으면 그대로 멈춤
  const oddK = () => Q.open === 'living' && a.left !== null ? 'left' : Q.open === 'spS' ? 'spSev' : Q.open;
  const over = () => Q.open === 'living' && a.job !== 'done' && a.left === null && a.living + (a.endPay || 0) > incOf(a);
  const again = () => { if (!go) return drawSay(true); go = false; return ASK[Q.open](a, w).ok === false || over() || oddOf(oddK(), curOf(oddK())) ? drawSay(true) : cellDone(); }, put = (k, v) => { a[k] = v; a.soft = a.soft.filter(x => x !== k); again(); }, all$ = (q, f) => el.querySelectorAll(q).forEach(b => b.onclick = () => f(b));
  all$('[data-say]', b => { const at = b.dataset.at || null; if (Q.open === b.dataset.say && !at) return; if (!first && Q.open) Q.a = { ...own.a, soft: [...own.a.soft], big: own.a.big && bigNow(own.a) }; Q.know = {}; Q.one = false; Q.npWas = null; Q.open = b.dataset.say; if (at && !etcOn(Q.a, at)) etcTurn(Q.a, at, true); Q.at = at; drawSay(); });
  all$('.sy-l [data-at]', b => { Q.at = Q.at === b.dataset.at ? null : b.dataset.at; again(); show(); });
  all$('[data-big]', b => { const k = b.dataset.big, l = a.big || [], Y = nowYear(), N = OwnProfile.BIG[k], has = l.some(x => x.k === k); a.big = has ? l.filter(x => x.k !== k) : [...l, { k, amt: N.amt, y: Math.min(2100, N.age ? Math.max(Y + 1, a.by + N.age) : k === 'debt' && a.job !== 'done' ? Math.max(Y + 1, a.by + gOf(a).quit) : Y + N.in), ...(k === 'buy' ? { p: true } : {}) }]; Q.at = has ? null : k; Q.fresh = has ? null : k; again(); show(); });
  all$('[data-etc]', b => { const k = b.dataset.etc, on = !etcOn(a, k); Q.back = null; etcTurn(a, k, on); Q.at = on ? k : null; Q.fresh = on && k !== 'peak' && Q.back !== k ? k : null; again(); show(); });
  all$('[data-who]', b => { a.who = HelpUI.setKin(b.dataset.who); cellDone(); });
  // 「몰라요」: 어림한 값으로 두고 다음 칸으로. 결과에 「어림」으로 남음
  all$('[data-nokn]', b => { const k = b.dataset.nokn; if (k === 'endUntil') { a.endUntil = nowYear() + 10; return a.endPay ? cellDone() : again(); } if (k === 'pay2') { a.spousePay = 200 * W; a.p2g = true; } if (k === 'quit') a.quit = null; if (k === 'pay' || k === 'assets') { a[k] = OwnProfile.START[k]; if (k === 'assets') a.ps = 0; a.soft = [...new Set([...a.soft, k])]; } Q.keep = true; cellDone(); });
  all$('[data-ages]', agesSheet); all$('[data-spocc]', () => { OccUI.turn(a, 'sp', !a.spOcc); Q.spAsk = !!a.spOcc; again(); }); all$('[data-exno]', () => { Q.ex = null; again(); }); all$('[data-exnew]', () => { Q.ex = { amt: 0, y: 0 }; again(); }); all$('[data-exy]', b => { Q.ex.y = Number(b.dataset.exy); exPut(); });
  all$('[data-kdel]', b => { keptSet(keptAll().filter(x => x.id !== Number(b.dataset.kdel) && !(x.name === SV2 && (keptAll().find(z => z.id === Number(b.dataset.kdel)) || {}).name === SV))); again(); });
  all$('[data-surv]', () => Num.open({ t: '유족연금은 한 달에 얼마 받아요?', sub: '세상을 떠난 가족의 국민연금을 이어 받는 돈이에요. 내 국민연금이 나오면 법에 따라 줄여서 셈해요.', v: survOf() ? survOf().amt : 0, lo: 5 * W, hi: Num.MON, done: (v) => { keptSet(keptAll().filter(x => x.name !== SV && x.name !== SV2)); keptAdd({ k: 'inc', name: SV, t: 'in', amt: v, idx: true }); survSync(a); Q.at = null; again(); show(); } }));
  all$('[data-odd]', b => { num(Q.open === 'spS' ? 'spSev' : Q.open === 'living' && a.left !== null ? 'left' : Q.open, Number(b.dataset.odd)); });
  // 먼저 보기(프05): 안 넣은 칸은 「몰라요」를 누른 것과 똑같이 두고 결과로. 결과의 「어림」 칸에서 이어서 고침
  on('syQuick', () => { const un = asked(a).filter(k => !Q.done.includes(k)), no = (k) => un.includes(k); if (no('pay') && a.job !== 'done') { a.pay = OwnProfile.START.pay; a.soft = [...new Set([...a.soft, 'pay'])]; } if (no('pay2')) { a.spousePay = 200 * W; a.p2g = true; } if (no('sev')) a.sev = a.sevNow = a.ten = null; if (no('np')) a.np = a.worked = null; if (no('quit')) a.quit = null; if (no('endPay')) a.endPay = 0; if (no('big')) a.big = null; if (a.left !== null) a.living = livOf(a); Q.done = [...new Set([...Q.done, ...un])]; Q.open = null; saySave(); });
  on('syNew', () => { dropDraft(); keptSet([]); openQ(); });
  all$('[data-midsev]', () => { Q.know.sev = 'no'; Q.mid = true; a.sev = a.sevNow = null; again(); });
  all$('[data-gten]', b => { a.ten = Number(b.dataset.gten); a.sev = a.sevNow = null; if (first) return drawSay(true); });
  all$('[data-dunno]', () => { if (Q.open === 'sev') a.ten = a.sev = a.sevNow = null; else a.worked = a.np = null; cellDone(); }); all$('[data-spnp]', b => { a.spNp = b.dataset.spnp === '' ? null : 0; cellDone(); });
  all$('[data-fam]', b => { const f = b.dataset.fam; a.spouse = f === 'solo' ? 'none' : f === 'two' ? 'work' : a.spouse === 'dep' || a.spouse === 'regional' ? a.spouse : a.job === 'work' ? 'dep' : 'regional';
    if (f !== 'two') { a.spousePay = null; a.spouseUntil = null; a.spQ = a.spTen = a.spSev = null; Q.done = Q.done.filter(k => !['pay2', 'sLeft', 'spS'].includes(k)); } if (f === 'solo') { a.spBy = a.spNp = null; Q.done = Q.done.filter(k => k !== 'spB' && k !== 'spNp'); } cellDone(); });
  all$('[data-sps]', b => { const k = b.dataset.sps; a.spQ = k; a.spTen = k === 'ten' ? Number(b.dataset.v) : null; a.spSev = k === 'won' ? a.spSev ?? Math.max(5e6, Math.round(EstateUI.spSev({ ...a, spQ: 'dunno' }) / 5e6) * 5e6) : null; k === 'won' ? again() : cellDone(); });
  // 그만둔 뒤 생활비: 비율을 누르거나, %나 금액으로 적음
  const aftPut = (p, won) => { a.aftP = won ? null : p; a.aftW = won || null; cellDone(); };
  all$('[data-aft]', b => aftPut(Number(b.dataset.aft)));
  all$('[data-aftin]', b => { const pct = b.dataset.aftin === 'pct', L = livOf(a); Num.open({ t: '그만둔 뒤에는 한 달에 얼마 쓸까요?', sub: `지금은 한 달 ${man(L)}이에요. 요즘 물건값으로 적어요.`, v: pct ? aftPc(a) : aftWon(a), ...(pct ? { pct: true, lo: 10, hi: 300, say: (v) => `한 달 ${man(L * v / 100)}` } : { lo: 10 * W, hi: Num.MON }), done: (v) => pct ? aftPut(v) : aftPut(null, v) }); });
  EstateUI.bind(el, a, again, show); OccUI.bind(el, a, again, show);
  all$('[data-know]', b => { const k = Q.open, x = b.dataset.know, g = gOf(a); Q.know[k] = x;
    if (k === 'living') { if (x === 'yes') { a.living = Math.max(LIMS.living[0], Math.round(livOf(a) / 1e5) * 1e5); a.left = null; } else a.soft = a.soft.filter(y => y !== 'living'); }
    if (k === 'sev') { if (x === 'yes') { a.sev = a.sevNow !== null ? null : a.sev || (a.ten !== null ? Math.max(5e6, Math.round(g.sev / 5e6) * 5e6) : null); if (a.ten !== null && a.sev) a.sevTen = a.ten; a.ten = null; } else { a.sev = x === 'zero' ? 0 : null; a.sevNow = null; if (x === 'zero') a.ten = null; } }
    if (k === 'np') { if (x === 'yes') { a.np = a.np || (a.worked !== null ? Math.max(5e4, Math.round((g.np || 1e6) / 5e4) * 5e4) : null); a.worked = null; } else { a.np = x === 'zero' ? 0 : null; if (x === 'zero') a.worked = null; } }
    if (x === 'zero') return cellDone(); again(); });
  all$('[data-end]', b => { const on = b.dataset.end === '1'; Q.know.endPay = on; Q.ex = null; if (!on) keptSet(keptAll().filter(x => x.name !== XP)); if (!on) a.endPay = a.endUntil = null; on ? again() : cellDone(); });
  all$('[data-yr]', b => { const k = b.dataset.yr, v = b.dataset.v === '' ? null : Number(b.dataset.v); if (k === 'sLeft') { a.spouseUntil = v === null ? null : nowYear() + v; return cellDone(); } a[k] = v; go = ADV.includes(k); again(); });
  const exPut = () => { if (Q.ex.amt && Q.ex.y) { keptAdd({ k: 'etc', name: XP, t: 'mon', amt: Q.ex.amt, to: nowYear() + Q.ex.y }); Q.ex = null; } again(); };
  const num = (k, v) => { if (Q.at) delete Q.eg[Q.at]; if (k === 'exAmt') { Q.ex.amt = v; return exPut(); } if (BIGK[k]) { a.big = a.big.map(b => { if (b.k !== Q.at) return b; const q = { ...b, [BIGK[k]]: v }; if (q.ln !== undefined) { q.ln = Math.min(q.ln, q.amt); if (!q.ln) { delete q.ln; delete q.lp; } } return q; }); return again(); } if (k === 'assets') { a.ps = Math.min(a.ps, v); a.assets = v - a.ps; a.soft = a.soft.filter(x => x !== 'assets'); return again(); } if (k === 'pay2') { a.p2g = null; return put('spousePay', v); } if (k === 'sev') return put(a.sevNow !== null ? 'sevNow' : 'sev', v); put(k, v); };
  all$('[data-owset]', b => { const k = b.dataset.owset, v = JSON.parse(b.dataset.v);
    if (k === 'job') { a.job = v; if (v !== 'work') a.sev = a.sevNow = a.ten = null; if (v === 'done') { a.left = a.quit = a.worked = null; a.soft = a.soft.filter(x => x !== 'pay'); if (Q.done.includes('living') === false) Q.know.living = undefined; } if (a.spouse === 'dep' && v !== 'work') a.spouse = 'regional'; if (v === 'done') Q.done = Q.done.filter(x => x !== 'pay'); return cellDone(); }
    if (k === 'high') { a.high = v; return cellDone(); }
    if (k === 'spPsIn') { a.spPsIn = v ? true : null; return again(); }
    if (k === 'pvL') { a.pvYears = v ? null : a.pvYears ?? 15; return again(); }
    if (k === 'sevKind') { if (v) { a.sevNow = a.sevNow ?? Math.max(5e6, Math.round((a.sev || 5e7) / 2 / 5e6) * 5e6); a.sev = null; } else { a.sev = Math.max(5e6, Math.round(gOf(a).sev / 5e6) * 5e6); a.sevNow = null; } return again(); }
    go = ADV.includes(k); num(k, v); });
  const curOf = (k) => ({ exAmt: Q.ex ? Q.ex.amt : 0, endPay: a.endPay || 50 * W, endUntil: a.endUntil || nowYear() + 10, assets: total(a), pay2: a.spousePay || 200 * W, left: a.left ?? 50 * W, sev: a.sevNow ?? a.sev, quit: gOf(a).quit, np: a.np, homeCost: a.homeCost ?? Math.round((a.home || 0) * Estate.PAID / 1e6) * 1e6, homeBuy: a.homeBuy ?? nowYear() - NUM.n('AS_HOME_SINCE'), ...(BIGK[k] ? (({ amt, y, ln, lp }) => ({ bigAmt: amt, bigY: y, bigLn: ln || 0, bigLp: lp ?? lpGuess(ln) }))(a.big.find(b => b.k === Q.at)) : {}), ...(OccUI.YEARS.includes(k) ? { [k]: OccUI.cur(a, k) } : {}) }[k] ?? a[k]);
  all$('[data-ow]', b => { const k = b.dataset.ow, up = b.dataset.d === '1', cur = curOf(k), yr = ['quit', 'homeBuy', 'endUntil', 'bigY', 'pvFrom', 'pvYears', ...OccUI.YEARS].includes(k), st = yr ? 1 : k === 'bigLp' ? 5e4 : ['bigAmt', 'bigLn', 'home', 'homeCost'].includes(k) ? (up ? cur < 1e8 : cur <= 1e8) ? 5e6 : 1e7 : ['pv', 'gov', 'spGov', 'spNp'].includes(k) ? 5e4 : k === 'sev' || k === 'spSev' || k === 'spPs' ? 5e6 : stepOf(k === 'left' || k === 'pay2' ? 'pay' : k, cur, up);
    const lim = k === 'quit' ? [Math.max(40, gOf(a).age), Math.max(80, gOf(a).age)] : k === 'endUntil' ? [nowYear() + 1, nowYear() + 40] : k === 'bigY' ? [nowYear(), nowYear() + 50] : k === 'pvFrom' ? [a.by + 45, a.by + 80] : k === 'homeBuy' ? [1950, nowYear()] : k === 'pvYears' ? [5, 40] : OccUI.YEARS.includes(k) ? OccUI.lim(a, k) : LIMS[k === 'spSev' ? 'sev' : k]; num(k, yr ? Math.max(lim[0], Math.min(lim[1], cur + (up ? 1 : -1))) : Num.move(st, cur, up, ...lim)); });
  // 큰 숫자나 「직접 적기」를 누르면 숫자판
  Num.wire(el, '[data-on]', b => { const k = b.dataset.on, cur = curOf(k), lim = LIMS[k === 'spSev' ? 'sev' : k]; Num.open({ t: s ? k === 'bigAmt' ? Q.at === 'buy' && a.big.find(b => b.k === 'buy').p && !buyIn(a) ? '살 집은 얼마예요?' : `${OwnProfile.BIG[Q.at].name}에 얼마 들어요?` : k === 'bigLn' ? '집을 살 때 얼마를 빌려요?' : k === 'bigLp' ? '이 대출로 한 달에 얼마 내요?' : k === 'endPay' ? '한 달에 얼마 나가요?' : k === 'left' ? '한 달에 얼마 남아요?' : ETC[k] ? `${ETC[k][0]}, 얼마예요?` : k === 'homeCost' ? '사는 집은 얼마에 샀어요?' : k === 'spSev' ? '배우자 퇴직금은 얼마예요?' : s.t : '', sub: { pay: a.job === 'self' ? '번 돈에서 든 돈과 세금, 보험료를 빼고 남는 돈이에요.' : '세금과 보험료를 떼고 통장에 들어오는 돈이에요.', pay2: '세금과 보험료를 떼고 통장에 들어오는 돈이에요.', living: '집 전체가 한 달에 쓰는 돈이에요.', assets: '예금, 주식, 펀드, 연금통장을 더한 돈이에요.', sev: '세금 떼기 전 금액이에요.', spSev: '세금 떼기 전 금액이에요.', np: '한 달에 받는 금액이에요.', spNp: '한 달에 받는 금액이에요.' }[k] || '', v: isNew(k) || k === 'endPay' && !a.endPay ? 0 : Math.max(0, cur || 0), lo: Math.max(0, k === 'np' ? 5 * W : lim[0]), hi: lim[1], done: (v) => { go = ADV.includes(k); num(k, v); } }); });
  all$('[data-buyp]', () => { a.big = a.big.map(b => b.k === 'buy' ? { ...b, p: true, amt: b.amt + (a.depOut || 0) } : b); Q.eg.buy = true; again(); });
  all$('[data-yk]', b => yearKey(b.dataset.yk)); all$('[data-spsame]', b => { a.spBy = Number(b.dataset.spsame); Q.yr = null; cellDone(); });
  on('syOk', () => { if (!ok) return;
    const un = ['big', 'etc'].includes(Q.open) && Object.keys(Q.eg).find(k => Q.eg[k] && !(Q.egOk || {})[k] && (Q.open === 'big' ? (a.big || []).some(b => b.k === k) : etcOn(a, k)) && k !== 'peak') || Q.open === 'etc' && Q.spAsk && a.spOcc && Q.at !== 'spGov' && 'spGov';   // 보기 금액을 안 바꾼 것이 있으면 한 번만 열어 보임
    if (un) { Q.egOk = { ...(Q.egOk || {}), [un]: true }; if (un === 'spGov') Q.spAsk = false; Q.at = un; again(); show(); const p = el.ownerDocument.querySelector('.sy-p h2'); if (p) p.insertAdjacentHTML('afterend', '<p class="note warn" style="margin:0"><b>아직 보기 금액이에요.</b> 내 금액으로 바꾸거나, 맞으면 「넣기」를 한 번 더 눌러요.</p>'); return; } cellDone(); }); on('syEnd', saySave); on('owBack', () => first || Q.open ? ownBack() : closeFull());
  on('owPar', () => { Q.yr = null; Q.done = []; Q.open = 'who'; drawSay(); }); on('owSee', () => { closeFull(); dropDraft(); switchTab('0'); });
  bindKept(el); if (!first) { on('owWhat', () => { closeFull(); openPick('hub'); }); on('owAsm', assumeSheet); on('owExp', exportSheet); on('owImp', () => pickFile()); on('owDel', wipeSheet); all$('[data-ex]', b => editEst(b.dataset.ex)); }
}
// 「이 중에 있는 것만」을 켜고 끔. 켜면 흔한 금액을 먼저 골라 둠
function etcTurn(a, k, on) {
  // 끄거나 바꿔도 앞에 넣은 금액은 이 화면에 있는 동안 기억했다가 되살림(판 2.2)
  const M = Q.mem || (Q.mem = {}), RK = ['stay', 'depOut', 'rentPay', 'rentAdd', 'depCutY', 'depTo']; if (a.home) M.home = { home: a.home, homeOwn: a.homeOwn, homeSh: a.homeSh }; if (EstateUI.renting(a)) M.rent = Object.fromEntries(RK.map(x => [x, a[x]]));
  Q.swap = on && k === 'rent' && a.home ? `「내 집 ${eokMan(a.home)}」은 껐어요. 다시 누르면 그 금액으로 돌아와요.` : on && k === 'home' && EstateUI.renting(a) ? '「전세·월세」는 껐어요. 다시 누르면 넣은 보증금으로 돌아와요.' : '';
  if (k === 'home') a.home = on ? 3e8 : 0;
  if (EstateUI.GRP[k]) EstateUI.turn(a, k, on);
  if (k === 'home' && on) { Object.assign(a, EstateUI.NORENT); if (a.props) a.props = a.props.map(({ move, ...x }) => x); }
  if (k === 'rent') { Object.assign(a, EstateUI.NORENT, on ? { stay: 'jeonse', depOut: 2e8 } : {}); if (on) { a.home = 0; a.homeOwn = a.homeSh = null; } }
  if (k === 'ot') a.ot = a.otRent = a.otSell = null;
  if (k === 'pv') { a.pv = on ? 3e5 : null; a.pvFrom = on ? Math.max(a.by + 65, a.job === 'done' ? nowYear() : 0) : null; a.pvYears = null; }
  if (k === 'peak') a.peak = on ? true : null;
  if (k === 'spPs') { a.spPs = on ? 2e7 : null; a.spPsIn = on && a.mixed && a.assets >= 2e7 ? true : null; }
  if (k === 'spGov') OccUI.turn(a, 'sp', on);
  if (on && M[k]) { Object.assign(a, M[k]); Q.back = k; }
}
// 칸 하나를 다 채움: 안 건드리고 넘어가도 보인 금액을 넣은 것으로 침
// 금액을 눌러 저절로 다음 칸으로 넘어간 바로 뒤에는, 이어서 누른 손이 다음 칸을 잘못 고르지 않게 잠깐 쉼(진짜 손가락만)
let advAt = 0;
document.addEventListener('click', (e) => { if (e.isTrusted && Date.now() - advAt < 350 && e.target.closest && e.target.closest('.sy-p')) { e.stopPropagation(); e.preventDefault(); } }, true);
function cellDone() {
  advAt = Date.now();
  const a = Q.a, k = Q.open; if (!Q.keep) a.soft = a.soft.filter(x => x !== k && !(k === 'assets' && x === 'ps'));
  if (k === 'by') { const b0 = Q.by0 ?? FileUI.fileBy(); if (b0 && a.pvFrom && b0 !== a.by) a.pvFrom += a.by - b0; Q.by0 = undefined; Q.yr = null; if (a.quit !== null && a.quit < nowYear() - a.by) a.quit = null; }
  if (k === 'assets' && !a.ps) a.mixed = true;
  if (k === 'pay2' && !a.spousePay) a.spousePay = 200 * W; if (k === 'quit' && !Q.keep && a.quit === null && gOf(a).quit <= 80) a.quit = gOf(a).quit;   // 여든이 넘은 사람은 비워 두면 지금 나이로 셈함
  if (k === 'living' && Q.know.living === 'no' && a.left === null) a.left = 50 * W; if (k === 'living' && a.job === 'done') a.left = null;
  if (k === 'aft') AllUI.keepDrop(['asm.f1', 'asm.f2']);   // 「모든 숫자」에서 따로 정해 둔 비율보다 여기서 고른 것이 나중
  if (k === 'big') a.big = a.big || []; if (k === 'etc') { a.plus = true; a.home = a.home ?? 0; a.props = a.props || []; }
  if (a.left !== null) a.living = livOf(a); Q.at = null; Q.npWas = null; Q.mid = false;
  if (!Q.done.includes(k)) Q.done.push(k); Q.know = {}; Q.last = k; Q.cont = false; Q.eg = {}; Q.egOk = null; Q.keep = false; Q.swap = ''; Q.ex = null;
  if (Q.mode === 'first') { Q.open = nextCell(); return drawSay(); }
  if (survOf()) survSync(a); const miss = nextCell(); if (miss) { Q.open = miss; return drawSay(); }   // 맞벌이로 바꾸면 배우자 월급과 기간을 이어서 물음
  const one = Q.one, a0 = res.summary.depletionAge; own.a = OwnProfile.clean(a); own.at = localDay(); FutureUI.seen(); HelpUI.saved(a0, ownChanged()); if (Q.ret) AllUI.again(); else if (one) { closeFull(); switchTab('0'); } else openSay('mine');
}
function saySave() {
  if (survOf()) survSync(Q.a); const isNew = !own; own = { a: OwnProfile.clean(Q.a), at: localDay() }; dropDraft(); try { sessionStorage.removeItem('tp_sample'); } catch (e) {}
  if (isNew) { picks = {}; tries = []; FutureUI.seen(); }
  ls.set('tp_intro', '1'); const ok = saveOwn(); if (isNew && isOwn === false) { isOwn = true; isSample = false; loadPicks(); }
  ownChanged(); closeFull(); switchTab('0'); if (!ok) sheet('이 폰에 저장하지 못했어요', '<p>지금은 볼 수 있지만 앱을 닫으면 사라져요. 인터넷 창이 「비공개」인지 봐 주세요.</p>');
}

// ---------- 시트가 이어진 폰: 시트 값을 같은 문장으로 ----------
// 시트에 저장되는 것은 모아 둔 돈뿐이라, 다른 칸은 누르면 시트의 어느 줄인지와 연습하는 곳을 알려 줌
// 시트에 적힌 비율(은퇴후, 75세부터)을 지금 돈으로 바꿔 보임. 누르면 그 줄만 고침
function sheetAft(p, b) { const A = p.assume, m = p.livingAnnual / 12, f1 = A.dropAfterRetireFactor ?? 1, f2 = A.dropAfter75Factor ?? 1, x = (f) => Math.round(f * 100) === 100 ? `지금처럼 ${man(m)}` : `${man(m * f)}(지금의 ${Math.round(f * 100)}%)`; return `일을 그만둔 뒤에는 한 달에 ${b('aft', x(f1))} 쓸래요.${f2 === f1 ? '' : ` ${NUM.T.late}세부터는 ${man(m * f2)}(${Math.round(f2 * 100)}%)이에요.`}`; }
const bindKept = (el) => el.querySelectorAll('[data-kf]').forEach(x => x.onclick = () => { closeFull(); AllUI.keptForm(x.dataset.kf); });
function openSheetSay() {
  const p = base0, Y = nowYear(), by = Number(p.birth.slice(0, 4)), R = Number(p.retire.final.date.slice(0, 4)), wage = p.wageNet[Y] || 0, dual = !!p.spouseInsuredUntil && p.spouseInsuredUntil >= Y, ps = (p.accounts || []).reduce((s, a) => s + a.balance, 0);
  const big = (p.big || []).filter(b => b.year >= Y).reduce((s, b) => s + b.amount, 0), sev = ['mid', 'final'].reduce((s, k) => s + (p.retire[k] ? p.retire[k].amount : 0), 0), etc = [p.house && (p.house.year > Y ? '집 살 계획' : '내 집'), (p.retire.peakRates || []).length && '임금피크', p.legacy && p.legacy.name, p.housing && '주택연금'].filter(Boolean), etcName = etc.length > 2 ? `${etc[0]} 말고도 ${etc.length - 1}가지` : etc.join(', ');
  const b = (k, t) => `<span class="sy-w"><button class="sy-b" data-sh="${k}">${t}</button></span>`;
  const WHERE = { by: ['birth_self', '태어난 날', 'stage'], fam: ['spouse_insured_until', '배우자 건강보험', 'spouse'], pay: ['wage_net', '월급', null], living: ['living', '생활비', 'living'], aft: ['living', '그만둔 뒤 생활비', 'spend'], big: ['big', '큰돈', null], quit: ['retire_date', '그만두는 날', 'quit'], sev: ['retire_plan', '퇴직금', 'sev'], np: ['np_self', '국민연금', 'np'], etc: ['house_buy', '집, 임금피크, 개인연금', 'home'], spNp: ['np_spouse', '배우자 국민연금', null] };
  const L = [`나는 ${b('by', `${by}년생`)}이에요.`, `배우자는 ${b('fam', dual ? '있고 직장에 다녀요' : p.spouseNp || p.spouseBirth ? '있고 일은 안 해요' : '없어요')}.`,
    wage ? `월급은 ${b('pay', man(wage / 12))} 받고` : `일은 ${b('pay', '그만뒀어요')}.`, `한 달에 ${b('living', man(p.livingAnnual / 12))} 써요.`, ...AllUI.kept1().map(keptSay), R >= Y ? sheetAft(p, b) : '', `모은 돈은 모두 ${b('money', eokMan(p.assets + ps))}이에요.`,
    `결혼, 이사처럼 한 번에 크게 쓸 돈은 ${b('big', big ? eokMan(big) : '없어요')}.`, R >= Y ? `일은 ${b('quit', `${R - by}세`)}까지 할래요.` : '', sev ? `퇴직할 때 ${b('sev', eokMan(sev))} 받고` : '',
    `국민연금은 ${b('np', p.np.monthlyAtStart ? `월 ${man(p.np.monthlyAtStart)}` : '없어요')}${p.np.monthlyAtStart ? '이에요' : ''}.`, dual ? `배우자는 ${b('fam', `${p.spouseInsuredUntil - Y}년`)} 더 벌어요.` : '',
    `집, 땅, 다른 연금은 ${b('etc', etc.length ? etcName : '없어요')}${etc.length ? `${tail(etcName) ? '이' : '가'} 있어요` : ''}.`, p.spouseNp ? `배우자 국민연금은 ${b('spNp', `월 ${man(p.spouseNp.monthly)}`)}이에요.` : ''];
  ownView = 'sheet';
  const el = full(`<div class="pk-head"><button class="pk-x" id="owBack" aria-label="닫기">✕</button><b>문장으로 고치기</b><span></span></div>
    <div class="pk-body sy">${mineSeg(true)}<p class="note ok">시트 숫자예요. ${sheetAll ? '누르면 고치고 시트에 저장해요.' : sheetCan ? '모아 둔 돈만 여기서 시트에 저장돼요.' : '다른 숫자는 시트에서 고쳐요.'}</p><div class="card sy-s">${L.filter(Boolean).map(x => `<p>${x}</p>`).join('')}</div>${FileUI.btn()}</div>`); FileUI.bind();
  const go = (f) => { closeFull(); f(); }; bindKept(el);
  on('owBack', closeFull); on('owWhat', () => go(() => openPick('hub')));
  el.querySelectorAll('[data-sh]').forEach(x => x.onclick = () => { const k = x.dataset.sh; if (k === 'money') return go(() => MoneyUI.open()); if (sheetAll) { const l = AllNumbers.sheetItems(toolRows).items, f = { pay: 'wage_net|', living: 'living|월', aft: 'living|은퇴후', by: 'birth_self', fam: 'spouse_insured_until', quit: 'retire_date', sev: 'retire_plan|정년', np: 'np_self|월', spNp: 'np_spouse|월' }[k], it = f && l.find(i => i.id.indexOf(f) === 0), g = it ? it.g : { big: 'big', etc: 'home' }[k] || 'me'; closeFull(); AllUI.open({ groups: [g] }); if (it) AllUI.edit(it.id); return; } const [key, name, step] = WHERE[k], r = (toolRows || []).find(z => z.key === key);
    sheet(`${name}${tail(name) ? '은' : '는'} 시트에서 고쳐요`, `<p>시트 「기본값」 탭에서 「앱 키」 칸이 <b>${key}</b>인 줄이에요.${r ? '' : ' 지금은 그 줄이 비어 있어요.'} 고친 뒤 앱을 다시 열면 바뀌어요.</p>${step ? '<button class="chip" id="shTry">시트는 두고 연습으로만 바꿔 보기</button>' : ''}`, () => on('shTry', () => { closeSheet(); go(() => openPick('one', step)); })); });
}
