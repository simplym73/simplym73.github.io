/* 세금·연금 미리 준비 앱 — 시트가 없는 사람의 화면: 저장 안내, 어림한 칸, 내 정보(옮기기·지우기) (26.12.26, 판 1.3)
 * 숫자를 넣고 고치는 화면은 say-ui.js(문장 빈칸)에 있다.
 * 누르기만 한다. 답은 이 폰(localStorage tp_own)에만 두고 밖으로 보내지 않는다. index.html·easy-ui.js의 함수를 함께 쓴다.
 */
'use strict';
let own = null, ownB = null;                 // own: {a: 답, at: 넣은 날}, ownB: OwnProfile.build 결과
let ownView = '';                            // 지금 열린 화면: notice(저장 안내), q(빈칸 채우기), mine(숫자 고치기)
const whoName = () => HelpUI.kin(own && own.a.who);
const OWN_KEY = 'tp_own', OWN_KEYS = ['tp_own', 'tp_pick_own', 'tp_pick_own_seen', 'tp_try_own', 'tp_more_own', 'tp_keep_own', 'tp_log_own', 'tp_draft'];
const loadOwn = () => { try { const o = JSON.parse(localStorage.getItem(OWN_KEY) || 'null'), a = o && OwnProfile.clean(o.a); return a && OwnProfile.dateOk(o.at) ? { a, at: o.at } : null; } catch (e) { return null; } };
const saveOwn = () => { try { localStorage.setItem(OWN_KEY, JSON.stringify(own)); return true; } catch (e) { return false; } };
const useOwn = () => { ownB = ownB0 = OwnProfile.build(own.a, E, own.at, HP); NAME.legacy = '연금보험'; NAME.np = '국민연금'; PART.np[1] = ownB.profile.occ && ownB.profile.occ.me && !(ownB.profile.np.monthlyAtStart > 0) ? Occ.PEN[ownB.profile.occ.me.kind] : '국민연금'; profile = AllUI.kept(ownB.profile); assumed = ownB.assumed; why = ownB.why; isSample = false; isOwn = true; srcText = own.a.who === 'try' ? `연습으로 넣은 숫자 · ${dot(own.at)}에 넣음 · 이 폰에만 있어요` : `내가 눌러서 넣은 숫자 · ${dot(own.at)}에 넣음 · 이 폰에만 있어요`; if (!ownWas) { ownWas = own.a; AllUI.track('quiet'); } };
// 답을 바꾼 뒤 처음부터 다시 셈함
let ownWas = null;   // 앞에 셈한 답(진짜 숫자를 고친 칸을 알아내려고)
let ownPrev = null;   // 방금 고치기 전의 답(「방금 고친 것 되돌리기」)
function ownUndo() { if (!ownPrev || !own) return; const a0 = res.summary.depletionAge, mine = !document.getElementById('own').classList.contains('hidden'), p = ownPrev; if (survOf()) survSync(p); own.a = p; const ok = ownChanged(); ownPrev = null; HelpUI.say(ok ? `<b>✓ 고치기 전으로 돌아왔어요</b><span>${HelpUI.diff(a0, res.summary.depletionAge)}</span>` : '<b>이 폰에 저장하지 못했어요</b>', !ok); if (mine) openMine(); }
function ownChanged() { ownPrev = ownWas && JSON.stringify(ownWas) !== JSON.stringify(own.a) ? ownWas : null; if (ownWas) { AllUI.realChanged(ownWas, own.a); AllUI.track(); } else AllUI.track('new'); ownWas = own.a; const ok = saveOwn(); useOwn(); selectedYear = undefined; taxY = null; calYear = null; planSel = null; base0 = baseProfile = profile; base0Why = baseWhy = why; recompute(); renderAll(); return ok; }

// ---------- 넣기 전: 어디에 저장되는지 ----------
const full = (html) => { const el = document.getElementById('own'); el.innerHTML = html; el.classList.remove('hidden'); document.body.style.overflow = 'hidden'; const b = el.querySelector('.pk-body'); if (b) b.scrollTop = 0; return el; };
const closeFull = () => { ownView = ''; document.getElementById('own').classList.add('hidden'); document.body.style.overflow = ''; if (isSample && !hasSrc && F && loadDraft()) renderSummary(); };   // 넣던 것이 남았으면 「이어서 넣기」가 보이게
const li4 = (e, a, b) => `<div class="ow-li"><span aria-hidden="true">${e}</span><div><b>${a}</b><small>${b}</small></div></div>`;
function openNotice() {
  ownView = 'notice';
  full(`<div class="pk-head"><button class="pk-x" id="owX" aria-label="닫기">✕</button><b></b><span></span></div><div class="pk-body ow-n"><h2>넣은 숫자는<br><em>이 폰에만</em> 있어요</h2>
    ${li4('🔒', '밖으로 안 보내요', '앱을 만든 사람도 못 봐요.')}${li4('📱', '이 폰을 같이 쓰면 보여요', '폰을 열 수 있는 사람은 앱도 열 수 있어요.')}${li4('📦', '폰을 바꾸면 사라져요', '인터넷 기록을 지워도 사라져요. 설정의 「새 폰으로 옮기기」로 옮길 수 있어요.')}${li4('🗑️', '언제든 모두 지워요', '설정에서 「모두 지우기」를 누르면 돼요.')}
    <p class="note ok"><b>안 물어봐요:</b> 이름, 전화번호, 주민등록번호, 계좌번호</p></div>
    <div class="pk-foot"><button class="primary ow-c" id="owOk">알겠어요, 넣을게요</button><button class="ow-t" id="owFill">뱅크샐러드나 홈택스에서 받은 파일로 채우기</button><button class="ow-t" id="owImp">다른 폰에서 저장한 파일이 있어요</button></div>`);
  on('owX', closeFull); on('owOk', () => openQ()); on('owImp', () => pickFile()); on('owFill', FileUI.pick);
}

// ---------- 누르는 칸의 모양(빈칸 채우기 say-ui.js와 작은 창이 함께 씀) ----------
let Q = null;   // 지금 채우는 답: {a: 답, done: 채운 칸, open: 열린 칸, mode: 넣는 중인지 고치는 중인지}
const W = 10000, chipsOf = { pay: [100, 150, 200, 300, 400, 500, 600, 700, 800, 1000, 1500, 2000, 3000], assets: [0, 1000, 3000, 5000, 10000, 20000, 30000, 50000, 100000, 200000, 300000], living: [100, 150, 200, 250, 300, 350, 400, 450, 500, 600, 800, 1000], ps: [0, 1000, 3000, 5000, 10000, 20000] };
const short = (m) => m === 0 ? '없어요' : m >= 10000 ? m / 10000 + '억' : m >= 1000 && m % 1000 === 0 ? m / 1000 + '천만' : m.toLocaleString('ko-KR') + '만';
const stepOf = (k, v, up) => k === 'endUntil' ? 1 : k === 'pay' || k === 'living' || k === 'endPay' || k === 'pay2' ? 10 * W : k === 'np' ? 5 * W : k === 'price' ? 1000 * W : (up ? v < 5000 * W : v <= 5000 * W) ? 100 * W : 1000 * W;
const isSoft = (k) => !!Q && Q.a.soft.includes(k);
const NOPAD = ['homeBuy', 'quit', 'endUntil', 'bigY', 'pvFrom', 'pvYears', 'until', 'vq', 'occJoin', 'occQuit', 'spOccJoin', 'spOccQuit'];   // 돈이 아닌 칸
const bigStep = (k, txt, v, lo, hi) => `<div class="ow-big${isSoft(k) ? ' soft' : ''}"><button data-ow="${k}" data-d="-1" aria-label="줄이기" ${v <= lo ? 'disabled' : ''}>−</button>${NOPAD.includes(k) ? `<b class="num" aria-live="polite">${txt}</b>` : Num.tap(`data-on="${k}"`, txt)}<button data-ow="${k}" data-d="1" aria-label="늘리기" ${v >= hi ? 'disabled' : ''}>＋</button></div>`;
const grid = (c, v, n = 4, k = c) => `<div class="ow-g" style="--n:${n}">${chipsOf[c].map(m => `<button data-owset="${k}" data-v="${m * W}" aria-pressed="${!isSoft(k) && v === m * W}">${short(m)}</button>`).join('')}<button class="ow-dir" data-on="${k}">직접 적기</button></div>`;
const segO = (k, v, items) => `<div class="pk-seg" role="group">${items.map(([x, l]) => `<button data-owset="${k}" data-v='${JSON.stringify(x)}' aria-pressed="${v === x}">${l}</button>`).join('')}</div>`;
const optO = (k, x, on, a, b) => `<button class="pk-opt" data-owset="${k}" data-v='${JSON.stringify(x)}' aria-pressed="${on}"><span><b>${a}</b>${b ? `<small>${b}</small>` : ''}</span><i aria-hidden="true"></i></button>`;
// 위쪽 끝은 두지 않음(Num.MON·Num.BAL은 셈이 되는 끝)
const LIMO = { pay: [0, Num.MON], assets: [0, Num.BAL], living: [50 * W, Num.MON], ps: [0, Num.BAL], np: [0, Num.MON], endPay: [10 * W, Num.MON] };
// 손대지 않은 칸: 앱이 먼저 골라 둔 금액이라고 밝히고, 맞으면 눌러서 내 숫자로
const softBox = (k, txt) => isSoft(k) ? `<div class="note warn ow-soft"><span>앱이 먼저 골라 둔 금액이에요. 그냥 넘어가면 <b>어림</b>으로 셈해요.</span><button class="chip" data-owok="${k}">${txt} 맞아요</button></div>` : '';
// ---------- 결과: 어림한 칸 ----------
// 어림이 틀리면 답이 얼마나 바뀌는지: 칸마다 있을 법한 다른 값으로 다시 셈함
function estEffect(k) {
  const a = own.a, g = ownB.guess, r10 = (v) => Math.round(v / 1e5) * 1e5, w = Rough.A.wide, alt = { pay2: { spousePay: Math.max(1e5, r10((a.spousePay || 0) / 2)), p2g: null }, big: { big: [{ k: 'etc', amt: 5e7, y: nowYear() + 5 }] }, gov: g.occ && g.occ.monthly ? { gov: Math.round(g.occ.monthly * (1 + w.npWorked[0]) / 5e4) * 5e4 } : null, spGov: ownB.profile.occ && ownB.profile.occ.sp && ownB.profile.occ.sp.monthly ? { spGov: Math.round(ownB.profile.occ.sp.monthly * (1 + w.npWorked[0]) / 5e4) * 5e4 } : null, spNp: { spNp: Math.round(g.spNp * (1 + w.npNone[0]) / 5e4) * 5e4 }, sev: { sev: g.easy ? Math.round(g.sev * (1 + (a.ten !== null ? w.sevTen : w.sevNow)[0]) / 1e6) * 1e6 : 0 }, quit: g.age > 80 ? null : { quit: Math.max(g.age, g.quit - 3) }, np: { np: Math.round((a.np ?? g.np) * (g.easyNp ? 1 + w.npWorked[0] : 0.75) / 5e4) * 5e4 }, pay: { pay: Math.max(1e5, r10(a.pay * 0.8)) }, assets: a.assets ? { assets: 0 } : null, living: { left: null, living: a.left !== null ? r10(a.living + w.left.won + w.left.rate * Math.abs(a.left)) : r10(a.living * 1.2) } }[k]; if (!alt) return null;
  const q = AllUI.fromOwn({ ...a, ...alt }), hz = 100, dep = (p) => P.run(E, withTries(TaxPensionScenario.apply(p, picks, E, nowYear()).profile).profile, { quiet: true }).summary.depletionAge;
  const v = dep(q), now = res.summary.depletionAge, t = v === null ? `${hz}세까지 남아요` : `${v}세까지 써요`, even = v === null || v === now;
  const c = { pay2: [`월 ${man(alt.spousePay)}이면`, `월 ${man(alt.spousePay)}이어도`], big: ['5년 뒤 5,000만원을 쓰면', '5년 뒤 5,000만원을 써도'], gov: [`월 ${man(alt.gov)}이면`, `월 ${man(alt.gov)}이어도`], spGov: [`월 ${man(alt.spGov)}이면`, `월 ${man(alt.spGov)}이어도`], spNp: [`월 ${man(alt.spNp)}이면`, `월 ${man(alt.spNp)}이어도`], sev: !alt.sev ? ['한 푼도 없으면', '한 푼도 없어도'] : [`${eokMan(alt.sev)}이면`, `${eokMan(alt.sev)}이어도`], assets: ['하나도 없으면', '하나도 없어도'], quit: [`${alt.quit}세면`, `${alt.quit}세여도`], np: [`월 ${man(alt.np)}이면`, `월 ${man(alt.np)}이어도`], pay: [`월 ${man(alt.pay)}이면`, `월 ${man(alt.pay)}이어도`], living: [`월 ${man(alt.living)}이면`, `월 ${man(alt.living)}이어도`] }[k];
  return { v, diff: Math.abs((v ?? hz + 1) - (now ?? hz + 1)), text: `${c[even ? 1 : 0]} ${t}` };
}
// 모르는 것을 누구에게 물을지 한 장에(프19)
const ASKTO = { pay2: ['배우자', '통장에 들어오는 월급이 한 달에 얼마예요?'], sev: ['회사 인사 담당자', '지금 그만두면 퇴직금이 세금 떼기 전에 얼마인가요?'], np: ['국민연금공단 1355', '제 예상연금은 몇 살부터 한 달에 얼마인가요? 현재가치 금액으로 알려 주세요.'], spNp: ['배우자와 국민연금공단 1355', '배우자의 예상연금은 한 달에 얼마인가요? 본인이 물어봐야 알려 줘요.'], spSev: ['배우자의 회사', '배우자 퇴직금이 얼마쯤인가요?'], ps: ['은행이나 증권사 앱', '연금저축과 IRP에 든 돈이 모두 얼마인가요?'], living: ['은행이나 카드 앱', '지난 석 달 동안 한 달에 얼마씩 썼나요?'], pay: ['월급 통장', '한 달에 들어오는 돈이 얼마인가요?'], assets: ['은행과 증권사 앱', '예금, 주식, 펀드를 모두 더하면 얼마인가요?'], quit: ['회사 규칙이나 인사 담당자', '우리 회사 정년은 몇 살인가요?'], gov: ['공무원연금공단 1588-4321이나 사학연금공단 1588-4110', '예상 연금은 몇 살부터 한 달에 얼마인가요?'], spGov: ['배우자가 공무원연금공단이나 사학연금공단에', '배우자 예상 연금은 한 달에 얼마인가요?'] };
const askList = () => [...ests().map(e => e.k), ...(spNpGone() ? ['spNp'] : [])].filter((k, i, l) => ASKTO[k] && l.indexOf(k) === i);
function askSheet(done) {
  const l = askList(), t = ['[물어볼 것]', ...l.map((k, i) => `${i + 1}. ${ASKTO[k][0]}: ${ASKTO[k][1]}`)].join('\n');
  sheet(`물어볼 것 ${l.length}가지`, `<p class="small" style="margin:0">답이 많이 바뀌는 것부터 적었어요.</p><ol class="hu-3">${l.map(k => `<li><b>${ASKTO[k][0]}</b>${ASKTO[k][1]}</li>`).join('')}</ol><button class="primary ow-c" id="askCp">${done ? '복사했어요' : '글로 복사하기'}</button>`, () => on('askCp', async () => { try { await navigator.clipboard.writeText(t); askSheet(true); } catch (e) { document.getElementById('askCp').textContent = '복사가 안 돼요. 화면을 캡처해 주세요'; } }));
}
let estKey = '', estList = [];
function ests() { const key = JSON.stringify([own, picks, tries, AllUI.get()]); if (key !== estKey) { estKey = key; estList = ownB.est.map(e => ({ ...e, ...(estEffect(e.k) || { diff: 0, text: e.how }) })).sort((x, y) => y.diff - x.diff); } return estList; }
const estTop = () => { if (!isOwn) return null; const l = ests().filter(e => e.diff >= 1); return l[0] || null; };
const ESTDO = { pay2: ['배우자 월급부터 넣기', '배우자에게 통장에 들어오는 월급을 물어봐요.'], gov: ['내 연금부터 확인하기', '공무원연금공단, 사학연금공단, 국군재정관리단에서 예상 연금을 볼 수 있어요.'], spGov: ['배우자 연금부터 확인하기', '공무원연금공단, 사학연금공단, 국군재정관리단에서 예상 연금을 볼 수 있어요.'], spBy: ['배우자 나이부터 넣기', '연금을 받는 해가 달라져요.'], spSev: ['배우자 퇴직금 넣기', '다닌 햇수만 고르면 돼요.'], big: ['한 번에 크게 쓸 돈부터 넣기', '자녀 결혼, 차, 집수리에 쓸 돈이에요.'], spNp: ['배우자 국민연금 확인하기', '배우자가 국민연금공단에서 「예상연금」을 볼 수 있어요.'], sev: ['퇴직금부터 확인하기', '회사 인사 담당자에게 예상 퇴직금을 물어봐요.'], quit: ['그만두는 때부터 정하기', '몇 살까지 일할지에 따라 가장 많이 바뀌어요.'], np: ['국민연금부터 확인하기', '국민연금공단에서 「예상연금」을 볼 수 있어요.'],
  pay: ['월급부터 고르기', '통장에 들어오는 돈을 골라요.'], assets: ['모아 둔 돈부터 고르기', '예금, 주식, 펀드를 더한 돈이에요.'], living: ['생활비부터 고르기', '집 전체가 한 달에 쓰는 돈이에요.'] };
const fixNum = (k, from) => k in SAY_OF ? openSay('mine', SAY_OF[k], from !== 'mine') : editEst(k);   // 문장에 있는 칸은 그 빈칸으로, 나머지는 작은 창으로
// 「몰라요, 빼고 셈해 주세요」를 고른 배우자 국민연금: 어림 칸에는 안 들어가서 따로 알려 줌(2.2 다시 점검)
const spNpGone = () => isOwn && !!own.a.spouse && own.a.spouse !== 'none' && own.a.spNp === null && !ownB.guess.spNp && !ownB.est.some(e => e.k === 'spNp') && !(ownB.profile.occ && ownB.profile.occ.sp);
const spNpRow = () => `<button class="ow-e" data-est="spNp"><span aria-hidden="true">👫</span><span><b>배우자 국민연금 <em class="ow-b est">빼고 셈함</em></b><small>받고 있거나 받을 돈이 있으면 넣어 주세요. 돈을 더 오래 쓸 수 있어요</small></span><i aria-hidden="true"></i></button>`;
function estCard() {
  if (!isOwn) return ''; const l = ests().filter(e => !(e.k === 'ps' && own.a.mixed && !own.a.ps)), N = 4, gone = spNpGone();
  return l.length || gone ? `<div class="card"><h3>앱이 비슷한 값으로 넣은 칸</h3><p class="small" style="margin-top:-8px">안 넣었거나 햇수처럼 쉬운 답으로 어림한 칸이에요. 진짜 값을 넣으면 더 맞아요</p>${gone ? spNpRow() : ''}${l.slice(0, N).map(e => `<button class="ow-e" data-est="${e.k}"><span aria-hidden="true">${e.icon}</span><span><b>${e.name} <em class="ow-b est">어림</em> <span class="num">${esc(e.k === 'ps' && own.a.mixed ? '모은 돈 안에 있어요' : e.val)}</span></b><small>${esc(e.text)}</small></span><i aria-hidden="true"></i></button>`).join('')}${l.length > N ? `<button class="chip" id="estAll">어림한 칸 ${AllUI.tally().est}개 모두 보기</button>` : ''}${askList().length > 1 ? `<button class="chip" id="estAsk">누구에게 물어볼지 보기</button>` : ''}${FileUI.btn()}</div>` : '';
}
// 어림한 칸 하나를 눌러서 진짜 값으로
function editEst(k) {
  if (k === 'depOut') return EstateUI.depSheet();
  const a = own.a, g = ownB.guess, Y = nowYear(); let v = a[k] ?? { sev: g.sev, quit: g.quit, np: g.np, spouse: 'none', home: 0, ps: 0 }[k], until = a.spouseUntil ?? Math.max(Y, (a.spBy || a.by) + NUM.n('AS_SP_UNTIL')), pay2 = a.spousePay || 0;
  const T = { sev: '퇴직금은 얼마쯤 받나요?', quit: '몇 살까지 일할 생각인가요?', np: '국민연금은 한 달에 얼마인가요?', spouse: '배우자가 있나요?', home: '내 집이 있나요?', ps: '연금통장에 든 돈은 얼마예요?' }[k];
  const psMax = a.mixed && !a.ps ? a.assets : Num.BAL, lims = { np: [0, Num.MON], home: [5e7, Num.BAL], ps: [0, psMax], sev: [0, Num.BAL] }[k] || [0, Num.BAL];
  const draw = () => {
    const b = { sev: () => bigStep('v', v ? eokMan(v) : '없어요', v, 0, Num.BAL) + '<p class="small">세금 떼기 전 금액이에요. 회사 인사 담당자에게 예상 퇴직금을 물어봐요.</p>',
      quit: () => bigStep('vq', `${v}세 (${a.by + v}년)`, v, Math.max(40, g.age), 80), np: () => bigStep('v', v ? '월 ' + man(v) : '없어요', v, 0, Num.MON) + '<p class="small">국민연금공단 누리집이나 앱의 「예상연금」에서 지금 돈 기준(현재가치) 금액을 골라요.</p>',
      spouse: () => [['none', '없어요', ''], ['work', '있어요 · 직장에 다녀요', '퇴직한 뒤 배우자 건강보험에 함께 오를 수 있어요'], ['dep', '있어요 · 내 건강보험에 올라 있어요', ''], ['regional', '있어요 · 건강보험료를 따로 내요', '']].map(([x, l, s]) => optO('v', x, v === x, l, s)).join('') + (v === 'work' ? `<h3>배우자 월급은요?</h3><p class="small">세금과 보험료를 떼고 통장에 들어오는 돈이에요.</p>${bigStep('pay2', pay2 ? '월 ' + man(pay2) : '안 넣었어요', pay2, 0, Num.MON)}<h3>배우자는 언제까지 다니나요?</h3>${bigStep('until', `${until}년까지`, until, Y, Y + 40)}<p class="small">배우자의 국민연금은 「내 숫자」의 「배우자 국민연금」 칸에 넣어요.</p>` : ''),
      home: () => segO('v', v > 0, [[false, '없어요'], [true, '있어요']]) + (v > 0 ? bigStep('v', eokMan(v), v, 5e7, Num.BAL) + '<p class="small">지금 팔면 받을 값이에요.</p>' : ''),
      ps: () => `<p>나이 들어 연금으로 받으려고 따로 모으는 통장이에요. 은행에서는 연금저축이나 IRP라고 해요.</p>${bigStep('v', v ? eokMan(v) : '없어요', v, 0, psMax)}<p class="small">${a.mixed && !a.ps ? `모은 돈 ${eokMan(a.assets)} 가운데 연금통장에 든 돈만 골라요. 모은 돈을 더한 금액은 그대로예요.` : '모은 돈과 따로 셈해요.'}</p><p class="small">연금보험은 「내 숫자」의 「집, 땅, 다른 연금」 칸에, 공무원·교사·군인연금은 국민연금 칸에 넣어요.</p>` }[k]();
    const e = ownB.est.find(x => x.k === k);
    sheet(T, `${e ? `<p class="note warn"><b>${k === 'home' ? '지금은 집이 없는 것으로 셈했어요.' : k === 'spouse' ? '지금은 배우자가 없는 것으로 셈했어요.' : k === 'ps' && a.mixed ? '지금은 모은 돈에 넣어 셈했어요.' : `지금은 어림값 ${esc(e.val)}이에요.`}</b><br>${esc(e.how)}.</p>` : ''}<div class="ow-ed">${b}</div><button class="primary ow-c" id="owSet">이 값으로 넣기</button>${a[k] !== null && k !== 'ps' ? '<button class="chip" id="owGuess">몰라요, 비슷한 값으로 넣어 주세요</button>' : ''}`, (d) => {
      d.querySelectorAll('[data-owset]').forEach(x => x.onclick = () => { const n = JSON.parse(x.dataset.v); v = k === 'home' ? (n ? (v > 0 ? v : 5e8) : 0) : n; draw(); });
      d.querySelectorAll('[data-ow]').forEach(x => x.onclick = () => { const up = x.dataset.d === '1', s = up ? 1 : -1; if (x.dataset.ow === 'until') until = Math.max(Y, until + s); else if (x.dataset.ow === 'pay2') pay2 = pay2 || !up ? Num.move(1e5, pay2, up, 0, Num.MON) : 2e6; else if (k === 'quit') v += s; else { const st = k === 'np' ? 5e4 : k === 'home' ? 1e7 : k === 'ps' ? 1e6 : 5e6; v = Num.move(st, v, up, ...lims); } draw(); });
      Num.wire(d, '[data-on]', x => { const p2 = x.dataset.on === 'pay2'; Num.open({ t: p2 ? '배우자 월급은 얼마예요?' : T, v: p2 ? pay2 : v, lo: p2 ? 0 : lims[0], hi: p2 ? Num.MON : lims[1], done: (n) => { if (p2) pay2 = n; else v = n; draw(); } }); });
      on('owSet', () => { own.a = { ...a, [k]: v, ...(k === 'ps' ? { soft: a.soft.filter(x => x !== 'ps'), mixed: null, ...(a.mixed && !a.ps ? { assets: a.assets - v } : {}) } : {}), ...(k === 'spouse' ? { spouseUntil: v === 'work' ? until : null, spousePay: v === 'work' && pay2 ? pay2 : null, p2g: a.p2g && pay2 === a.spousePay ? true : null } : {}) }; closeSheet(); after(); }); on('owGuess', () => { own.a = { ...a, [k]: null, ...(k === 'spouse' ? { spousePay: null, spouseUntil: null } : {}) }; closeSheet(); after(); });
    });
  };
  const after = () => { const a0 = res.summary.depletionAge; FutureUI.seen(); HelpUI.saved(a0, ownChanged()); if (k === 'home' && currentTab === '4') renderHouse(); if (!document.getElementById('own').classList.contains('hidden')) ownView === 'all' ? AllUI.again() : openMine(); };
  draw();
}

// ---------- 숫자 고치기: 지금 숫자(보기, 고치기, 옮기기, 지우기)와 「이렇게 해 보면」 ----------
const mineSeg = (now) => `<div class="pk-seg" role="group" aria-label="무엇을 고칠까요"><button aria-pressed="${now}" ${now ? '' : 'data-act="mine"'}>내 숫자(저장돼요)</button><button aria-pressed="${!now}" ${now ? 'id="owWhat"' : ''}>연습(저장 안 돼요)</button></div>`;
function exportSheet() {
  sheet('이 파일에는 내 재산이 들어 있어요', `<p class="note bad"><b>남에게 보내면 그 사람도 다 봐요.</b><br>단톡방이나 다른 사람 메일로 보내지 마세요.</p><h3>파일에 든 것</h3><p>태어난 해, 월급, 모아 둔 돈, 생활비, 크게 나갈 돈, 집과 땅, 연금, 바꿔 본 계획</p><h3>옮기는 법</h3><ol><li>아래 단추로 파일을 저장해요.</li><li>나에게 쓰는 메일이나 케이블로 새 폰에 옮겨요.</li><li>새 폰에서 이 앱을 열고 설정의 「새 폰으로 옮기기」에서 그 파일을 골라요.</li><li>다 옮겼으면 파일을 지워요.</li></ol><button class="primary ow-c" id="owSave">내 폰에 저장하기</button>`, () => on('owSave', () => {
    const u = URL.createObjectURL(new Blob([OwnProfile.toFile(own, picks, tries, localDay(), AllUI.get(), AllUI.keepGet())], { type: 'application/json' })), l = document.createElement('a'); l.href = u; l.download = `세금연금_내정보_${localDay()}.json`; document.body.appendChild(l); l.click(); l.remove(); setTimeout(() => URL.revokeObjectURL(u), 1000);
    sheet('파일을 저장했어요', '<p>폰의 「다운로드」 폴더에서 찾아봐요. 안 보이면 크롬 같은 인터넷 앱에서 이 앱을 열고 다시 눌러 주세요.</p>'); }));
}
// 새 폰으로 옮기기(27.01.02): 두 폰에서 할 일을 차례로. 파일을 보내는 길까지 적음
function moveSheet() {
  if (!isSample && !isOwn) return sheet('새 폰으로 옮기기', '<p>숫자가 내 시트에 있어서 옮길 것이 없어요. 새 폰에서는 시트 연결만 새로 하면 같은 숫자가 나와요.</p><p class="small">이 폰에서 바꿔 본 것은 안 따라가요.</p>');
  sheet('새 폰으로 옮기기', `<ol class="hu-3">${own ? '<li><b>1. 지금 이 폰에서</b>내 숫자를 파일 하나로 저장해요.<button class="chip" id="mvOut">파일로 저장하기</button></li><li><b>2. 새 폰으로 보내기</b>그 파일을 나에게 쓰는 메일이나 케이블로 새 폰에 옮겨요. 다른 사람에게는 보내지 마세요. 내 재산이 다 들어 있어요.</li>' : ''}<li><b>${own ? '3. ' : ''}새 폰에서</b>이 앱을 열고 설정의 「새 폰으로 옮기기」에서 파일을 골라요.<button class="chip" id="mvIn">파일에서 가져오기</button></li></ol>`, () => { on('mvOut', exportSheet); on('mvIn', () => pickFile()); });
}
function pickFile() { const i = document.createElement('input'); i.type = 'file'; i.accept = '.json,application/json'; i.id = 'owFile'; i.style.display = 'none'; document.body.appendChild(i);
  i.onchange = async () => { const f = i.files && i.files[0]; i.remove(); if (!f) return; if (f.size > 100000) return importText(''); importText(await f.text()); }; i.click(); }
function importText(text) {
  const r = OwnProfile.fromFile(text, TaxPensionScenario.GROUP, Object.keys(TRY)); if (r.error) return sheet('가져오지 못했어요', `<p>${r.error}</p>`);
  const put = () => { own = r.own; isOwn = true; isSample = false; picks = r.picks; tries = r.tries; AllUI.put(r.more); AllUI.keepPut(r.keep); ownWas = null; ls.set('tp_intro', '1'); try { sessionStorage.removeItem('tp_sample'); } catch (e) {} savePicks(); saveTries(); if (/"fut": ?1/.test(text)) FutureUI.seen(); ownChanged(); closeSheet(); closeFull(); switchTab('0'); };
  sheet('이 파일을 가져올까요?', `<p>${r.savedAt ? dot(r.savedAt) + '에 저장한 파일이에요. ' : ''}${r.own.a.by}년생의 숫자가 들어 있어요.</p>${own ? '<p class="note warn">지금 이 폰에 있는 내 숫자는 이 파일의 숫자로 바뀌어요.</p>' : ''}<button class="primary ow-c" id="owPut">가져오기</button>`, () => on('owPut', put));
}
function wipeSheet() {
  sheet('모두 지울까요?', '<p>넣은 숫자와 바꿔 본 계획이 이 폰에서 사라져요. 되돌릴 수 없어요.</p><p class="note warn">따로 저장한 파일은 안 지워져요. 그 파일은 직접 지워 주세요.</p><button class="primary ow-c" id="owWipe" style="background:#B42318">모두 지우기</button><button class="chip" id="owFirst">먼저 파일로 저장하기</button>', () => { on('owFirst', exportSheet); on('owWipe', () => { wipeAll(); location.reload(); }); });
}
// 이 앱이 이 폰에 남긴 것을 모두 지움. 시트 연결(tp_src)이 있는 폰에서는 연결을 남김
function wipeAll() { try { for (const k of Object.keys(localStorage)) if (/^tp_/.test(k) && k !== 'tp_src') localStorage.removeItem(k); sessionStorage.removeItem('tp_sample'); dropDraft(); sessionStorage.setItem('tp_wiped', '1'); } catch (e) {} }
