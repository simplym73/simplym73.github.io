/* 세금·연금 미리 준비 앱 — 몰라도 읽히는 화면: 첫 화면과 탭 다섯 개의 맨 위 (26.12.24, 판 0.9)
 * 틀은 어디나 같다: 묻기 → 결론 하나 → 파란 상자 「지금 할 일 하나」. 법 이름·셈 방법은 동그란 i(시트)로 뺀다.
 * 셈은 first-lines.js 와 원래 엔진. index.html 안의 함수(man·showWhy·switchTab 등)를 함께 쓴다.
 */
'use strict';
let F = null, wv = null, yOpen = false, introOn = false, introAgain = false;       // F: 탭마다 결론, wv: 꺼내기에서 연 칸
const seenKey = () => pickKey() + '_seen';
const ls = { get: (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} } };
const iBtn = (id, label) => `<button class="ez-i" id="${id}" aria-label="${label}"><svg aria-hidden="true" width="22" height="22" viewBox="0 0 22 22" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="11" cy="11" r="9.5"/><path d="M11 10v6"/><circle cx="11" cy="6.6" r=".6" fill="currentColor"/></svg></button>`;
const hero = (q, ...lines) => `<div class="ez-hero"><p>${q}</p><h2>${lines.join('<br>')}</h2>${asmPill()}</div>`;
// main: 요약에 하나뿐인 파란 카드. 나머지는 하얀 「눌러 보기」
const todoCard = (o) => `<button class="ez-todo${o.main ? '' : ' soft'}" id="${o.id}"><span><span class="ez-lab">${o.lab || (o.main ? '지금 할 일 하나' : '눌러 보기')}${o.real ? ` <em class="real">${o.real}</em>` : ''}</span><b>${o.title}</b>${o.sub ? `<small>${o.sub}</small>` : ''}${o.warn ? `<strong>${o.warn}</strong>` : ''}</span><i aria-hidden="true"></i></button>`;
const foot = (t) => `<div class="ez-foot"><span>가정을 넣어 셈한 값이에요. ${t}</span>${iBtn('', '이 셈에 쓴 가정 보기').replace('id=""', 'onclick="assumeSheet()"')}</div>`;
const tileBtn = (k, e, a, b) => `<button class="ez-tile" data-ez="${k}"><span aria-hidden="true">${e}</span><b>${a}</b><small>${b}</small></button>`;
const two = (n, v, p, c, vc) => `<div class="ez-two"><span>${n}</span><b class="num"${vc ? ` style="color:${vc}"` : ''}>${v}</b><div><i style="width:${Math.max(2, Math.min(100, p * 100)).toFixed(1)}%;background:${c}"></i></div></div>`;
const chunk = (v) => v >= 1e8 ? eokMan(Math.round(v / 1e6) * 1e6) : man(Math.round(v / 1e6) * 1e6);   // 큰돈은 100만원 단위로 둥글게
const manC = (v) => { const m = Math.floor(v / 1e4), c = Math.floor(v % 1e4 / 1e3); return `${m.toLocaleString('ko-KR')}만${c ? ' ' + c + '천' : ''}원`; };   // 148만 5천원
// 누구 건강보험에 오르는지. 5월에 세금을 직접 신고하는 까닭(소득세법 제70조·제73조)
const whoHi = () => profile.kidHealth ? profile.spouse === 'none' ? '자녀' : '배우자나 자녀' : '배우자';
const FILE = { work: ['국민연금과 월급을 같은 해에 받아요', '회사와 공단이 따로따로 세금을 셈해서, 둘을 합쳐 다시 셈해요. 이 앱은 합친 세금으로 셈했어요.'], biz: ['일해서 번 돈이 있어요', '가게나 프리랜서처럼 회사 밖에서 번 돈은 스스로 신고해요.'], rent: ['월세를 받아요', '받은 월세가 적어도 신고해요.'], priv: ['연금통장에서 많이 꺼내요', `한 해 ${NUM.T.sep}원을 넘으면 다른 소득과 합칠지 따로 낼지 골라서 신고해요.`], fin: ['이자와 배당이 많아요', `한 해 ${Math.round(NUM.row('FIN_COMP_LINE').base / 1e4).toLocaleString('ko-KR')}만원을 넘으면 다른 소득과 합쳐 신고해요.`] };
const fileWhy = (l) => l.map(k => FILE[k][0]).join(', ') + '.';
const stay = (f) => { const y = window.scrollY; f(); window.scrollTo(0, y); };
const on = (id, f) => { const e = document.getElementById(id); if (e) e.onclick = f; };

function sheet(title, html, bind) {
  const d = document.getElementById('whyDlg');
  document.getElementById('whyBody').innerHTML = `<h2>${title}</h2>${html}`;
  if (bind) bind(d);
  if (d.open) return; if (d.showModal) d.showModal(); else d.setAttribute('open', '');
}
const closeSheet = () => { const d = document.getElementById('whyDlg'); if (d.close) d.close(); else d.removeAttribute('open'); };
const word = (law, easy) => `<div class="ez-word"><b>${easy}</b><small>법에서는 「${law}」</small></div>`;
const more = (t, html, open) => `<details class="ez-more"${open ? ' open' : ''}><summary>${t}</summary><div>${html}</div></details>`;

// 엔진이 만든 짧은 이름을 화면 말로(법 이름은 그대로)
const easy = (t) => String(t || '').replace(/사적연금/g, '연금통장').replace(/세액공제 돌려받음/g, '돌려받은 세금').replace(/연말 계좌 밖 현금/g, '연말에 남은 바로 쓸 돈').replace(/계좌 밖 현금/g, '바로 쓸 돈').replace(/연금 ?계좌/g, '연금통장').replace(/건보료/g, '건강보험료').replace(/건보(?!공단)/g, '건강보험').replace(/임금피크 기간 근로소득/g, '월급이 줄어드는 동안의 월급').replace(/근로소득/g, '월급').replace(/금융자산/g, '모아 둔 돈').replace(/\(피부양자\)/g, '(배우자 건강보험)').replace(/퇴직소득세/g, '퇴직금 세금');

function computeFirst() { F = FirstLines.build({ E, P, N: TaxPensionScenario, HP, base: baseProfile, picks, tries, res, today: new Date() }); }

// ---------- 처음 여는 화면: 왜 필요한지·무엇을 알게 되는지·얼마나 걸리는지. 맨 위 「안내」에서 언제든 다시 봄 ----------
const askB = (q) => `<div class="pt-ask"><span>${q}</span></div>`;   // 고객이 묻는 말
const lawTo = () => { const d = NUM.check(localDay()).asOf; return `${d.slice(2, 4)}년 ${Number(d.slice(5, 7))}월까지 나온 법으로 셈해요`; };
function openIntro(first) {
  const el = document.getElementById('intro'), who = isOwn && whoName() || '내'; introOn = true; introAgain = !first;
  el.innerHTML = `<div class="in-top"><img src="icon-192.png" alt="" width="36" height="36"><span><b>세금·연금 미리 준비</b><small>일을 그만둔 뒤 내 돈, 미리 보기</small></span></div>
    <div><h1>일을 그만둔 뒤,<br><em>${who} 돈은 몇 살까지 갈까요?</em></h1><p>궁금한 순서대로 하나씩 답해 드려요.</p></div>
    <div class="in-talk">${askB('내 돈, 괜찮을까요?')}<div class="in-a"><small><em class="ez-k">예시</em> 가짜 숫자</small><b>내 돈은 83세까지 쓸 수 있어요</b></div>
      ${askB('83세 뒤에는 왜 모자라요?')}<div class="in-a"><b>연금이 생활비보다 적어서예요</b></div>
      ${askB('그럼 뭘 하면 좋아요?')}<div class="in-a wide"><b>아홉 곳에서 할 일을 찾아 드려요</b><small style="display:block;margin-top:4px;font-size:14px;line-height:1.55">${Object.values(PART).map(([, n]) => n).join(', ')}</small></div></div>
    <div class="in-go"><p class="in-sub">${hasSrc ? '🔒 내 시트에서 숫자를 읽어서 따로 넣을 것이 없어요.' : '🔒 숫자는 이 폰에만 있어요. 눌러도 진짜 돈은 안 움직여요.'}</p>${first ? '<p class="in-sub">나이, 월급, 모은 돈처럼 아는 것만 눌러요. 모르면 앱이 비슷한 값을 넣어 드려요. ' + lawTo() + '</p></div><div class="in-cta"><button class="primary" id="introGo">내 숫자 넣기</button><button class="ow-t" id="introSee">가짜 숫자로 먼저 구경하기</button>' : '<button class="primary" id="introGo">닫기</button>'}</div>`;
  el.classList.remove('hidden'); document.body.style.overflow = 'hidden'; el.scrollTop = 0;
  const shut = () => { introOn = introAgain = false; ls.set('tp_intro', '1'); el.classList.add('hidden'); document.body.style.overflow = ''; };
  on('introGo', () => { shut(); if (first) openNotice(); }); on('introSee', shut);
}

// ---------- 맨 위 줄 ----------
function renderTop() {
  document.getElementById('brSub').textContent = isOwn && own.a.job === 'done' ? `앞으로 ${whoPre('내 ')}돈, 미리 보기` : '일을 그만둔 뒤 내 돈, 미리 보기';
  const t = document.getElementById('srcTag'), n = picked.changed.length, go = isOwn || !isSample && !!toolRows, c = go ? AllUI.tally() : { n: 0, est: 0 }, e = c.est;
  // 내 숫자가 있으면 맨 위 단추는 「내 숫자 N칸」 하나. 누르면 모든 숫자가 펴진 채로 바로 나옴(27.01.02)
  t.innerHTML = go ? `✏️ ${isOwn && own.a.who === 'try' ? '다른 사람' : isOwn && whoName() || '내'} 숫자 ${c.n}칸${e ? ` <small>어림 ${e}</small>` : ''} <span aria-hidden="true">›</span>` : `${isSample ? '가짜 숫자예요' : '내 숫자예요'} <span aria-hidden="true">ⓘ</span>`; t.className = 'ez-tag' + (isSample ? '' : ' mine') + (go ? ' go' : '');
  const me = document.getElementById('meBtn'); me.classList.toggle('hidden', go); me.textContent = isSample && !hasSrc ? '내 숫자 넣기' : '숫자 바꿔 보기';
  const fail = document.getElementById('failNote'); fail.classList.toggle('hidden', !readFailed); if (readFailed) { fail.innerHTML = '<b>내 숫자를 못 불러왔어요.</b> 적어 둔 숫자는 시트에 그대로 있어요. 지금 보이는 것은 가짜 숫자예요. 인터넷을 확인하고 「다시 읽기」를 눌러 주세요.<button class="chip" id="failRe">다시 읽기</button>'; on('failRe', () => location.reload()); }
}
function srcSheet() {
  if (isOwn || !isSample && toolRows) return AllUI.open();
  sheet(isSample ? '지금은 가짜 숫자예요' : '내 시트에서 읽은 숫자예요', `<p>${isSample ? '지어낸 사람의 숫자라 실제와 달라요.' + (hasSrc ? '' : ' 「내 숫자 넣기」를 누르면 빈칸 몇 개만 채우면 내 숫자를 볼 수 있어요.') : '내 시트에서 읽어 이 폰에만 보여요. ' + (sheetAll ? '「내 숫자」에서 「시트에 저장」을 누른 것만 시트가 바뀌고, 「해 보기」로 바꿔 본 것은 시트가 그대로예요.' : '「모아 둔 돈」을 고치면 시트에 저장되고, 다른 것은 바꿔 봐도 시트는 그대로예요.')}</p>
    ${more('숫자를 어디서 읽었나요', esc(srcText), true)}${more('법과 세율은 언제 것인가요', `${numSay()} 줄마다 공포일과 확인한 날은 설정의 「숫자와 법은 언제 것인가요」에 있어요.`, true)}${isSample && !hasSrc ? '<button class="primary ow-c" id="ezOwn">내 숫자 넣기</button>' : ''}<button class="chip" id="ezToSet">가짜 숫자 모두 보기</button>`, () => { on('ezToSet', () => { closeSheet(); AllUI.open(); }); on('ezOwn', () => { closeSheet(); openNotice(); }); });
}

// ---------- 가정: 아무도 모르는 앞날을 앱이 이렇게 본다고 정한 것 ----------
const p10 = (r) => Math.round(r * 1000) / 10 + '%', ageOf = (d) => d === null ? `${profile.assume.horizonAge || 100}세` : `${d}세`, ageSay = (d) => d === null ? ageOf(d) + '까지 남아요' : ageOf(d) + '까지 써요';
// 결론 바로 밑에 늘 보이는 표시. 누르면 가정 목록
// 그만둔 뒤 생활비를 어떻게 봤는지: 늘 말함(26.12.30). 0이면 적은 그대로
const lessTxt = () => { const [a, b] = HelpUI.less(), q = quitNow(), w = q ? '나이가 들수록' : '일을 그만두면'; return !a && !b ? `${q ? '생활비를 계속 지금만큼 쓰고' : '그만둔 뒤에도 생활비를 지금만큼 쓰고'}, ` : a < 0 && b <= 0 ? `${w} 생활비를 ${-Math.min(a, b)}% 더 쓰고, ` : `${w} 생활비를 ${a === b ? a : `${Math.max(0, Math.min(a, b))}~${Math.max(a, b)}`}% 덜 쓰고, `; };
const aftSay = () => { const [a, b] = HelpUI.less(); return !a && !b ? quitNow() ? '앞으로도 지금만큼 쓰는 것으로 봤어요' : '그만둔 뒤에도 지금만큼 쓰는 것으로 봤어요' : a < 0 && b <= 0 ? `그만둔 뒤에는 ${-Math.min(a, b)}% 더 쓰는 것으로 봤어요` : `그만둔 뒤에는 ${a === b ? a : `${Math.max(0, Math.min(a, b))}~${Math.max(a, b)}`}% 덜 쓰는 것으로 봤어요`; };
// 집을 살 계획이 셈에 들었으면 맨 앞에 적음(27.01.02)
const buyTxt = () => { const h = profile.house || (profile.big || []).find(b => b.house), y = h && h.year; return y && y >= nowYear() ? `${y}년에 집을 사고, ` : ''; };
const asmTxt = () => `${buyTxt()}${lessTxt()}물가가 한 해 ${p10(profile.assume.inflation || 0)} 오르고, 돈이 한 해 ${p10(profile.assume.returnRate)} 불어난다고 치고 셈했어요`;
const asmPill = () => `<button class="ez-asm" onclick="assumeSheet()"><em>가정</em><span class="asm-t">${asmTxt()}</span><span aria-hidden="true">›</span></button>`;
// 숫자마다 뜨는 「가정」 칸과 같은 말(projection.js의 assumptions)에서, 지금 이 사람에게 해당하는 것만
function assumeKeys() {
  const p = profile, A = P.assumptions(p), acc = (p.accounts || []).length > 0 || res.rows.some(r => r.privatePension > 0), work = Object.values(p.wageNet || {}).some(v => v > 0), home = !!(p.house || p.homeNow || res.rows.some(r => r.taxHouse > 0)), con = (p.accounts || []).some(a => a.contrib);
  const ks = ['infl', 'ret', 'living', work && 'wage', work && 'wageNet', work && 'work', p.np.monthlyAtStart && 'np', p.occ && 'occ', p.np.monthlyAtStart && (p.np.isNet ? 'npNet' : 'npShare'), A.basic && 'basic', A.flowIn && 'flowIn', A.flowOut && 'flowOut', A.estate && 'estate', A.dep && 'dep', A.spSev && 'spSev', 'person', 'fin', acc && 'spread', con && 'contrib', con && 'credit', p.np.monthlyAtStart && res.rows.some(r => r.np > 0 && (r.wage > 0 || r.file.includes('biz') || r.file.includes('work'))) && 'merge', res.rows.some(r => r.npCut > 0) && 'npCut', p.kidHealth && 'kid', p.retire.final.amount && 'sev', (p.big || []).length && 'big', p.housing && 'housing', p.legacy && 'legacy', p.other && 'other', p.spouseNp && 'spouseNp', (p.extraIncome || []).length && 'extra', home && 'prop', home && !p.estate && 'house', 'spouse', p.alone && 'alone', p.spouseWage && 'spouseWage', p.ending && 'ending', 'law', 'horizon'];
  return ks.filter(k => k && A[k]).map(k => [k, A[k]]);
}
// 가정 하나만 바꿔 다시 셈한 나이
function ageIf(f) { const c = TaxPensionScenario.apply(baseProfile, picks, E, nowYear()), p = JSON.parse(JSON.stringify(withTries(c.profile).profile)); f(p); return P.run(E, p, { quiet: true }).summary.depletionAge; }
const ageInfl = (v, extra = {}) => P.run(E, withTries(TaxPensionScenario.apply(baseProfile, { ...picks, ...extra, infl: v }, E, nowYear()).profile).profile, { quiet: true }).summary.depletionAge;
const assumeSheet = () => HowUI.open();   // 26.12.30: 「이 앱이 이렇게 셈했어요」(how-ui.js)로 넓힘

// ---------- 물가: 근거와 슬라이드. 한 번 움직이면 물가에 묶인 것이 모두 함께 움직임 ----------
// 근거는 숫자 표의 CPI_ 줄. 햇수 글도 그 줄의 이름(괄호 안)에서 가져와서, 새해 통계가 나오면 표만 고치면 됨
const CPI = { lo: 0, hi: 50, marks: [['LOW5', '덜 오른 5년', NUM.T.cpiY.LOW5], ['TARGET', '한국은행 목표', '19년부터'], ['AVG25', '25년 평균', NUM.T.cpiY.AVG25], ['HIGH5', '많이 오른 5년', NUM.T.cpiY.HIGH5]].map(([k, ...r]) => [Math.round(NUM.n('CPI_' + k) * 1000), ...r]) };   // 0.1%가 1
function inflSheet() {
  const D = TaxPensionScenario.defaults(baseProfile, E, nowYear()), base = D.infl, sheetMode = !isSample && !isOwn, won = profile.np.monthlyAtStart > 0 && sheetMode;
  let v = picked.answers.infl, money = picked.answers.npMoney;
  const say = () => { const a = ageInfl(v, { npMoney: money }), b = ageInfl(base, { npMoney: D.npMoney }), hz = profile.assume.horizonAge || 100, d = (a ?? hz + 1) - (b ?? hz + 1); return `<span>물가가 해마다 <b class="num">${v / 10}%</b> 오르면</span><b class="big num">${ageSay(a)}</b><small>${v === base && money === D.npMoney ? '처음 가정이에요' : d === 0 ? `처음 가정(${base / 10}%)과 같은 나이예요` : `처음 가정(${base / 10}%)보다 ${Math.abs(d)}년 ${d > 0 ? '더 써요' : '빨리 떨어져요'}`}</small>`; };
  const keep = () => { const n = { ...picks, infl: v, npMoney: money }; if (v === D.infl) delete n.infl; if (money === D.npMoney) delete n.npMoney; picks = n; savePicks(); recompute(); renderAll(); };
  const draw = () => sheet('물가는 해마다 얼마나 오를까요?', `<p><span class="ez-k">가정</span> 앞으로의 물가는 아무도 몰라요. 지금은 해마다 ${base / 10}%로 봤어요.</p>
    <div class="ez-out" id="ifOut" aria-live="polite">${say()}</div>
    <div class="pk-range"><button id="ifM" aria-label="물가 줄이기" ${v <= CPI.lo ? 'disabled' : ''}>−</button><input type="range" id="ifS" aria-label="물가 오르는 비율" min="${CPI.lo}" max="${CPI.hi}" step="1" value="${v}"><button id="ifP" aria-label="물가 늘리기" ${v >= CPI.hi ? 'disabled' : ''}>＋</button></div>
    <div class="ow-g" style="--n:4">${CPI.marks.map(([m, a, b]) => `<button data-ifv="${m}" aria-pressed="${v === m}">${m / 10}%<small>${a}<br>${b}</small></button>`).join('')}</div>
    ${v !== base || money !== D.npMoney ? `<button class="chip" id="ifR">처음 가정 ${base / 10}%로 되돌리기</button>` : ''}
    <p class="note warn">물가만 바꾸고 돈이 불어나는 비율 ${p10(profile.assume.returnRate)}는 그대로 뒀어요. 물가가 오를 때 이자도 함께 오르면 이보다 덜 나빠져요.</p>
    <h3>물가와 함께 움직여요</h3><p>${[`생활비${picked.answers.care ? ', 간병비' : ''}`, profile.np.monthlyAtStart ? `국민연금${profile.spouseNp ? '(나와 배우자)' : ''}` : '', profile.occ ? '공무원·군인연금' : '', res.summary.income.basic ? '기초연금' : '', profile.wageIndexed && res.rows.some(r => r.wage) ? '월급과 어림한 퇴직금' : '', (profile.propertyBaseByYear || []).some(x => x.growth) ? '집에 매기는 세금과 건강보험료의 기준값, 옮길 때 집값' : ''].filter(Boolean).join(' · ')}</p>
    <h3>물가가 올라도 같은 금액이에요</h3><p>${[profile.housing ? '주택연금(다달이 같은 금액을 받는 정액형)' : '', profile.legacy ? `${NAME.legacy}(계약한 금액)` : '', (profile.accounts || []).length ? '연금통장에서 꺼내는 돈(남은 돈을 나눠 꺼냄)' : '', !profile.wageIndexed && res.rows.some(r => r.wage) ? '월급(적어 둔 금액)' : '', (profile.big || []).length ? '큰돈(적어 둔 금액)' : '', '세율과 기준 금액'].filter(Boolean).join(' · ')}</p>
    ${won ? `<h3>국민연금 월 ${man(baseProfile.np.monthlyAtStart)}은 어느 때 돈인가요?</h3>${modeSeg('ifm', money, [['start', '처음 받는 해 금액'], ['now', '지금 돈']], '국민연금 금액의 기준')}<p class="small">공단 앱에서 그 금액 옆에 「현재가치」라고 적혀 있으면 지금 돈이에요. 지금 돈이면 받기 시작할 때까지도 물가만큼 올라요. 어느 쪽인지는 아직 확인 전이라, 적게 받는 쪽인 「처음 받는 해 금액」으로 봤어요.</p>` : ''}
    <h3>왜 ${base / 10}%인가요</h3><p>${sheetMode ? `시트 생활비 줄에 ${base / 10}%로 적혀 있어요. 왜 그 값인지는 시트에 안 적혀 있어요.` : `한국은행의 물가 목표와 같은 값으로 앱이 정했어요.`}${base === NUM.T.cpi.TARGET * 10 ? ` 최근 10년 평균은 ${NUM.T.cpi.AVG10}%였어요. 더 오를 것 같으면 위에서 바꿔 봐요.` : ''}</p>
    ${lawBox(`한국은행 물가안정목표 ${NUM.T.cpi.TARGET}%`, `한국은행 누리집 「물가안정목표제」. 2019년부터 소비자물가 상승률 ${NUM.T.cpi.TARGET}%`, [['시작', '19년'], ['확인한 날', '26.12.24']])}
    ${lawBox('실제로 오른 물가', `국가데이터처 「소비자물가조사」. ${NUM.T.cpiY.AVG10} 10년 평균 ${NUM.T.cpi.AVG10}%, 가장 덜 오른 해 ${NUM.T.cpi.MIN}%(2019년), 가장 많이 오른 해 ${NUM.T.cpi.MAX}%(2022년)`, [['확인한 날', NUM.T.cpiAt]])}
    ${lawBox(`25년 평균 ${NUM.T.cpi.AVG25}%`, `국가데이터처 「소비자물가조사」. ${NUM.T.cpiY.AVG25}에 해마다 오른 비율의 평균`, [['확인한 날', NUM.T.cpiAt]])}
    ${lawBox('국민연금은 물가만큼 올라요', '국민연금법 제51조②③. 전년도 물가가 오른 만큼 다음 해 1월부터 올려요. 앱은 해마다 같은 비율로 봐서 셈이 같아요', [['공포일', '19.01.15'], ['시행일', '19.01.15'], ['확인한 날', '26.12.24']])}
    <p class="small">슬라이드를 0~5%로 둔 까닭은 2000년부터 한 해 물가가 ${NUM.T.cpi.MIN}~${NUM.T.cpi.MAX}% 사이에서 올랐기 때문이에요. 통계가 0.1% 단위라 눈금도 0.1%예요.${sheetMode ? ' 여기서 바꿔도 시트는 그대로예요.' : ''}</p>`, (d) => {
    const s = document.getElementById('ifS'), set = (n) => { v = Math.max(CPI.lo, Math.min(CPI.hi, n)); keep(); redraw(); };
    s.oninput = () => { v = Number(s.value); document.getElementById('ifOut').innerHTML = say(); }; s.onchange = () => set(Number(s.value));
    on('ifM', () => set(v - 1)); on('ifP', () => set(v + 1)); on('ifR', () => { money = D.npMoney; set(base); });
    d.querySelectorAll('[data-ifv]').forEach(b => b.onclick = () => set(Number(b.dataset.ifv))); d.querySelectorAll('[data-ifm]').forEach(b => b.onclick = () => { money = b.dataset.ifm; keep(); redraw(); });
  });
  const redraw = () => { const d = document.getElementById('whyDlg'), t = d.scrollTop; draw(); d.scrollTop = t; };
  draw();
}

// ---------- 요약 ----------
function putSheet() {
  const y = nowYear(), d = `${y}-12-31`, p1 = (v) => Math.round(v * 1000) / 10 + '%', loc = E.pick('LOCAL_TAX', d).rows[0].rate, cap = E.pick('PEN_CREDIT_CAP', d).rows, all = cap.find(r => r.name.includes('합산')).rate, ps = cap.find(r => r.name.includes('연금저축')).rate;
  const M = TaxYear.most(E, profile, y), low = M.low, r1 = M.rate * (1 + loc), rate = E.pick('PEN_CREDIT_RATE', d).rows, r2 = rate.find(r => r.seq === (low ? 2 : 1)).rate * (1 + loc), out = E.pick('PEN_OTHER15', d).rows[0].rate * (1 + loc), wh = E.pick('PEN_WHT_AGE', d).rows.map(r => r.rate * (1 + loc)), T = yearTodo(), LL = M.biz ? NUM.T.incLow : NUM.T.payLow;
  sheet('연금통장에 돈 넣기', `<ol><li>은행이나 증권사 앱에서 「연금저축」이나 「IRP」를 찾아요. 없으면 새로 만들어요.</li><li>${y}년 12월 31일까지 넣어요. 연금저축은 ${man(ps)}, 두 통장을 합쳐 ${man(all)}까지예요.</li><li>${isOwn && own.a.job === 'self' ? '내년 5월에 세금을 신고할 때' : '내년 2월 연말정산 때'} 돌려받아요. 낸 세금보다 많이 돌려받을 수는 없어요.</li></ol>
    <div class="note bad"><b>일찍 빼면 세금을 내요</b><br>${NUM.T.age}세가 되기 전이나 가입하고 ${NUM.T.open}년 안에 빼면, 세금을 돌려받은 돈과 불어난 돈에서 ${p1(out)}를 떼요. 한 해에 빼도 되는 몫을 넘겨도 같아요. 급히 쓸 돈은 남겨 두세요.</div>
    ${more('세금을 덜 떼는 때도 있나요', `큰 병이나 파산처럼 법이 정한 사정이면 ${p1(Math.min(...wh))}~${p1(Math.max(...wh))}만 떼요. 세금을 안 돌려받은 원금은 세금 없이 빼요. IRP는 정해진 사정이 아니면 일부만 빼기 어려워서 먼저 금융회사에 물어보세요.`)}
    ${more('얼마나 돌려받나요', `넣은 돈의 ${p1(r1)}예요. ${M.put > 0 ? `${man(M.put)}이면 ${manC(M.back(M.put))}이에요.` : ''}${M.full ? '' : M.put > 0 ? ' 월급으로 어림하면 올해 낼 세금이 여기까지라서, 더 넣어도 더 돌려받지 못해요.' : '그런데 월급으로 어림하면 올해는 낼 세금이 거의 없어서, 넣어도 돌려받을 것이 거의 없어요.'} ${isOwn && own.a.high === null ? `${M.biz ? '버는 돈으로 어림해서 한 해 소득이' : '월급으로 어림해서 연봉이'} ${LL}원${low ? ' 안쪽이라고' : '을 넘는다고'} 봤어요. ` : ''}${M.biz ? '든 돈을 뺀 한 해 소득이' : '세금 떼기 전 연봉이'} ${LL}원${low ? '을 넘으면' : ' 이하면'} ${p1(r2)}예요.`)}
    ${more('어느 법인가요', `돌려받기(세액공제): 소득세법 제59조의3①<br>일찍 뺄 때(연금외수령, 기타소득세): 소득세법 제129조①6호<br>연금으로 치는 조건(${NUM.T.age}세, ${NUM.T.open}년, 한 해 한도): 소득세법 시행령 제40조의2③<br>덜 떼는 사정: 소득세법 시행령 제20조의2①`)}
    <h3>연말에 함께 챙길 것</h3>${T.more.map((m, i) => `<button class="pk-opt" data-todo="${i}"><span><b>${esc(m.title)}</b><small>${esc(m.line)}</small></span><span aria-hidden="true">›</span></button>`).join('')}
    <button class="primary" id="ezPut"><span>얼마를 넣을지 연습하기</span><span aria-hidden="true">›</span></button>`, (d2) => {
    on('ezPut', () => { closeSheet(); openTake('add', 'add', 'year'); });
    d2.querySelectorAll('[data-todo]').forEach(b => b.onclick = () => { closeSheet(); openTake('add', 'add', T.more[Number(b.dataset.todo)].mode); });
  });
}
// 요약(첫 화면)과 부문 카드는 parts-ui.js
let orig = { base: null, r: {} };
// 바꿔 보기 전 결과. 넣은 숫자(baseProfile)가 바뀌면 다시 셈함. list를 []로 주면 집 줄이기 같은 넣어 본 일도 뺀 값
function origRes(list = tries) { if (orig.base !== base0) orig = { base: base0, r: {} }; const key = JSON.stringify(list); return orig.r[key] || (orig.r[key] = P.run(E, withTries(TaxPensionScenario.apply(base0, {}, E, nowYear()).profile, list).profile, { quiet: true })); }
const origLine = () => { const age = origRes([]).summary.depletionAge; return FirstLines.before(age, baseProfile.assume.horizonAge || 100, isOwn && (age === null ? !!estTop() : ownB.est.length > 0)); };
// 아래로 내리면: 평생 모아 보기, 인생 시간축
function lifeCards() {
  const s = res.summary, by = F.by, nowY = nowYear(), inKeys = ['wage', 'lump', 'privatePension', 'legacy', 'np', 'occ', 'basic', 'housing', 'rent', 'houseSale'];
  const th = Math.round((s.tax + s.health) / (s.tax + s.health + s.living) * 100), acc = res.rows.filter(r => r.accounts && r.accounts.length), tot = acc.length, done = acc.filter(r => r.year < nowY).length;
  const y0 = res.rows[0].year, span = (by + 95) - y0, pct = (y) => Math.max(0, Math.min(100, (y - y0) / span * 100)), retY = Number(profile.retire.final.date.slice(0, 4)), peakY = TaxPensionScenario.facts(baseProfile, E, nowY).peakStart;
  const occY = occFrom();
  const marks = [[Math.max(y0, nowY), '지금'], [peakY && peakY <= retY && peakY >= nowY ? peakY : null, '월급이 줄어요'], [retY >= nowY ? retY : null, isOwn || picked.changed.length && retY !== Number(baseProfile.retire.final.date.slice(0, 4)) ? '그만둠' : '정년'], [profile.housing ? profile.housing.from : null, '주택연금'], [res.npAnnual && res.npStartYear >= nowY ? res.npStartYear : null, '국민연금'], [occY, occY ? Occ.PEN[profile.occ.me.kind] : '']].filter(m => m[0]).sort((p, q) => p[0] - q[0]);
  const own2 = ['모아 둔 돈', res.rows.some(r => r.lump > 0) || profile.retire.final.amount ? '퇴직금' : '', tot ? '연금통장' : ''].filter(Boolean), fill = own2.length > 1 ? own2.join(', ') : own2[0];
  return `<div class="card"><h3>평생 모아 보기</h3><div class="donuts">
      <div>${donut(inKeys.map(k => ({ v: s.income[k] || 0, c: C[k] })), eok(s.totalIn), '평생 들어오는 돈 ' + eok(s.totalIn))}들어오는 돈</div>
      <div>${donut([{ v: s.tax, c: C.tax }, { v: s.health, c: C.health }, { v: s.living, c: 'var(--track)' }], th + '%', '평생 나가는 돈 중 세금·건강보험료 ' + th + '퍼센트')}세금·건강보험료</div>
      <div>${tot ? donut([{ v: done, c: C.privatePension }, { v: tot - done, c: 'var(--track)' }], done + '/' + tot + '년', '연금통장에서 꺼내기 ' + tot + '년 중 ' + done + '년') : '<span class="none">연금통장<br>없음</span>'}연금 꺼내기</div></div>
      ${legend([...inKeys.filter(k => s.income[k] > 0), 'tax', 'health'])}</div>
    <div class="card"><h3>내 인생 시간표</h3><div class="band" role="img" aria-label="일하는 기간, 수입이 빈 기간, 국민연금 받는 기간"><div style="left:0;width:${pct(retY + 1)}%;background:#2457D6"></div>
      ${s.gapFrom ? `<div style="left:${pct(s.gapFrom)}%;width:${pct(s.gapTo + 1) - pct(s.gapFrom)}%;background:#F2B233"></div>` : ''}${res.npAnnual ? `<div style="left:${pct(res.npStartYear)}%;width:${100 - pct(res.npStartYear)}%;background:#E07B16"></div>` : ''}${occY ? `<div style="left:${pct(occY)}%;width:${100 - pct(occY)}%;background:${C.occ}"></div>` : ''}</div>
      <div class="marks">${marks.map(m => `<span><b>${m[0]}</b> ${m[1]}</span>`).join('')}</div>${s.gapFrom ? `<span class="note warn">노란 띠 ${s.gapFrom}~${s.gapTo}년은 월급도 ${profile.occ ? '' : '국민'}연금도 없어요. ${fill}에서 꺼내 써요.</span>` : ''}</div>`;
}

// ---------- 해마다 ----------
const occFrom = () => { const r = profile.occ && profile.occ.me && profile.occ.me.st !== 'now' && res.rows.find(x => x.occ > 0); return r ? r.year : null; };   // 공무원·군인연금이 나오기 시작하는 해
const once = (r) => (r.big || 0) - (r.moreMon || 0) + (r.taxRetire || 0), regIn = (r) => r.inflow - r.lump - r.houseSale;
const broke = (r) => res.summary.depletionYear !== null && r.year >= res.summary.depletionYear && (r.endTotal < 0 || r.year === res.summary.depletionYear);   // 모아 둔 돈까지 다 떨어진 해부터
function yearChart(rows, mk = []) {
  const W = 296, T = 40, H = 132, bw = W / rows.length, mx = Math.max(...rows.map(r => Math.max(regIn(r), r.outflow - once(r)))) || 1, h = (v) => v / mx * (H - 12); let g = '';
  rows.forEach((r, i) => { const x = (i * bw + .75).toFixed(1), w = Math.max(1, bw - 1.5).toFixed(1), a = regIn(r), b = r.outflow - once(r), lo = Math.min(a, b), hi = Math.max(a, b);
    g += `<rect x="${x}" width="${w}" y="${(H - h(lo)).toFixed(1)}" height="${h(lo).toFixed(1)}" fill="#0E8A6B"/><rect x="${x}" width="${w}" y="${(H - h(hi)).toFixed(1)}" height="${(h(hi) - h(lo)).toFixed(1)}" fill="${b > a ? broke(r) ? '#D92D20' : '#F0A27A' : '#A5D8C8'}"/>`;
    if ((r.big || 0) >= 1e7) g += `<circle cx="${(i * bw + bw / 2).toFixed(1)}" cy="4" r="3" fill="#C2410C"/>`;
    if (r.year === selectedYear) g += `<rect x="${(i * bw).toFixed(1)}" y="0" width="${bw.toFixed(1)}" height="${H}" fill="none" stroke="currentColor" stroke-width="1.5" rx="2"/>`;
    g += `<rect x="${(i * bw).toFixed(1)}" y="0" width="${bw.toFixed(1)}" height="${H}" fill="transparent" data-year="${r.year}" style="cursor:pointer"/>`; });
  // 막대 위에 이름을 바로 적음: 이어진 막대가 넉넉히 넓고 높은 곳에만
  const run = (f, tall) => { let best = null, s = -1; for (let i = 0; i <= rows.length; i++) { const ok = i < rows.length && f(rows[i]) >= tall; if (ok && s < 0) s = i; if (!ok && s >= 0) { if (!best || i - s > best[1]) best = [s, i - s]; s = -1; } } return best; };
  const IN = (r) => h(Math.min(regIn(r), r.outflow - once(r))), OUT = (r) => h(Math.max(0, r.outflow - once(r) - regIn(r))), put = (b, t, f, c, bg) => { if (!b || b[1] * bw < t.length * 9.2 + 6) return ''; const k = rows.slice(b[0], b[0] + b[1]), y = f(k); const cx = (b[0] + b[1] / 2) * bw, tw = t.length * 10 + 6; return `<rect x="${(cx - tw / 2).toFixed(1)}" y="${(y - 11.5).toFixed(1)}" width="${tw.toFixed(1)}" height="15" rx="3" fill="${bg}" pointer-events="none"/><text x="${cx.toFixed(1)}" y="${y.toFixed(1)}" text-anchor="middle" font-size="11" font-weight="700" fill="${c}" pointer-events="none">${t}</text>`; };
  const mid = (k) => { const m = k[Math.floor(k.length / 2)]; return H - IN(m) - OUT(m) / 2 + 4; };
  // 금액 눈금 하나
  const nice = [1e6, 2e6, 5e6, 1e7, 2e7, 3e7, 5e7, 1e8, 2e8, 3e8, 5e8, 1e9].filter(v => v <= mx * .8).pop();
  if (nice) g += `<line x1="0" x2="${W}" y1="${(H - h(nice)).toFixed(1)}" y2="${(H - h(nice)).toFixed(1)}" stroke="currentColor" stroke-opacity=".45" stroke-dasharray="2 3" pointer-events="none"/>`;
  // 이름은 점선 위에, 막대와 같은 색 바탕을 깔아 흰 틈과 점선에 안 걸리게
  const lab = put(run(IN, 18), '들어온 돈', () => H - 6, '#fff', '#0E8A6B') + put(run(r => broke(r) ? 0 : OUT(r), 15), '꺼내 쓰는 돈', mid, '#5A2A0C', '#F0A27A') + put(run(r => broke(r) ? OUT(r) : 0, 15), '모자란 돈', mid, '#fff', '#D92D20');
  // 월급이 끊기고 돈이 떨어지는 해에 세로줄과 이름(두 줄로 엇갈려 적음)
  let top = '', names = '', prev = -99, row = 1; mk.filter(m => rows.some(r => r.year === m[0])).forEach(([y, t]) => { const i = rows.findIndex(r => r.year === y), x = i * bw, w = t.length * 9 + 26; row = x - prev < w ? 1 - row : 0; prev = x; const end = x + w > W; top += `<line x1="${x.toFixed(1)}" x2="${x.toFixed(1)}" y1="${-T + 15 + row * 14}" y2="${H}" stroke="currentColor" stroke-width="1" stroke-opacity=".55" pointer-events="none"/>`; const nm = `${rows[i].age}세 ${t}`, nw = nm.length * 9.4; names += `<rect x="${(end ? Math.min(W, x + 2) - nw : x - 1).toFixed(1)}" y="${-T + 1 + row * 14}" width="${(nw + 3).toFixed(1)}" height="13" style="fill:var(--card)" pointer-events="none"/><text x="${(end ? Math.min(W, x + 2) : x).toFixed(1)}" y="${-T + 11 + row * 14}" font-size="10.5" font-weight="700" text-anchor="${end ? 'end' : 'start'}" style="fill:var(--ink)">${nm}</text>`; });
  return `<svg role="img" aria-label="해마다 들어온 돈과 모아 둔 돈에서 꺼내 쓰는 돈" width="100%" viewBox="0 ${-T} ${W} ${H + T}" id="yChart">${g}${top}${lab}${names}</svg>${nice ? `<span class="small">점선은 한 해 ${eokMan(nice)}(한 달 ${man(nice / 12)})이에요.</span>` : ''}`;
}
// 올해는 남은 날만 셈한 해라, 처음에는 꽉 찬 한 해(내년)를 먼저 보임
// 넣은 해가 지나면 그해의 며칠 치 줄이 맨 앞에 남음. 지난해 줄은 화면에 안 보임(27.01.02)
const seenRows = () => { const l = res.rows.filter(r => r.year >= nowYear()); return l.length ? l : res.rows; };
const wholeYear = (y) => { const r = res.rows.find(x => x.year === y); return r && r.part && res.rows.some(x => x.year === y + 1) ? y + 1 : y; };
function renderYearly() {
  const Y = F.year, rows = seenRows().filter(r => r.age <= 95), short = rows.filter(r => !r.part && r.age <= Math.min(95, Math.max(80, FirstLines.dep(res, F.hz) + 1))), a = picked.answers;
  if (!selectedYear || !rows.some(r => r.year === selectedYear)) selectedYear = (HelpUI.bigCause() || {}).year || wholeYear(Y.gap ? Y.gap.year : Y.worst.year);
  const sr = rows.find(r => r.year === selectedYear) || rows[0], retY = Number(profile.retire.final.date.slice(0, 4)), peakY = TaxPensionScenario.facts(baseProfile, E, nowYear()).peakStart;
  const broken = res.summary.depletionYear;
  const mk = [[peakY && peakY <= retY && peakY > nowYear() ? peakY : null, '월급이 줄어요'], [retY + 1 > nowYear() ? retY + 1 : null, '월급이 끊겨요'], [res.npAnnual && res.npStartYear > nowYear() ? res.npStartYear : null, '국민연금 시작'], [broken && broken > nowYear() ? broken : null, '돈이 떨어져요'], [occFrom() > nowYear() ? occFrom() : null, occFrom() ? Occ.PEN[profile.occ.me.kind] + ' 시작' : '']].filter(m => m[0]).sort((p, q) => p[0] - q[0]);
  const dryA = res.summary.depletionAge, bc = HelpUI.bigCause(), dryT = dryA !== null && (Y.state === 'grow' || bc);   // 그림에는 돈이 떨어지는 해가 있는데 제목만 「안 떨어져요」이던 것(27.01.02)
  const h1 = dryT ? [bc ? bc.house ? `${bc.age}세에 집을 사면` : `${bc.age}세에 큰돈을 쓰면` : '모아 둔 돈이', bc ? `${bc.same ? '그해에' : `${dryA}세에`} <em>돈이 모자라요</em>` : `<em>${dryA}세</em>에 떨어져요`] : Y.state === 'grow' ? res.rows.filter(r => !r.part).some((r, i, l) => i && r.endTotal < l[i - 1].endTotal) ? ['모아 둔 돈이 늘었다 줄었다 해도', '<em>안 떨어져요</em>'] : ['모아 둔 돈이', '<em>계속 늘어요</em>'] : Y.state === 'now' ? ['<em>지금부터</em> 모아 둔', '돈이 줄어요'] : [`<em>${Y.age}세</em>부터 모아 둔`, '돈이 줄어요'];
  document.getElementById('tab-1').innerHTML = `<div class="ez-col">
    ${hero(dryT ? '모아 둔 돈은 언제 모자랄까요?' : '모아 둔 돈은 언제부터 줄까요?', ...h1)}
    <div class="card"><div class="legend"><span><i style="background:#0E8A6B"></i>들어온 돈</span><span><i style="background:#F0A27A"></i>모은 돈에서 꺼내 쓰는 돈</span>${short.some(r => broke(r)) ? '<span><i style="background:#D92D20"></i>돈이 다 떨어져 모자란 돈</span>' : ''}<span><i style="background:#A5D8C8"></i>남아서 모으는 돈</span>${short.some(r => (r.big || 0) >= 1e7) ? '<span><i style="background:#C2410C;border-radius:5px"></i>큰돈 쓰는 해</span>' : ''}</div>
      ${yearChart(short, mk)}<div class="ez-ax"><span>${short[0].age}세</span><span>${short.at(-1).age}세</span></div>
      <span class="small">막대를 누르면 그해가 아래에 나와요.</span>
      ${short.some(r => (r.big || 0) >= 1e7) ? '<span class="small">집값처럼 한 번 쓰는 큰돈은 막대에서 빼고 점으로 표시했어요.</span>' : ''}</div>
    ${todoCard(Y.gap ? { id: 'yTodo', title: `${Y.gap.n > 1 ? `${Y.gap.from}~${Y.gap.to}세` : Y.gap.from + '세'}에는 이렇게 써요`, sub: `월급도 ${profile.occ ? '' : '국민'}연금도 없는 ${Y.gap.n}년 동안 모두 ${chunk(Y.gap.need)}(물가가 오른 그때 돈)이 ${broke({ year: Y.gap.year + Y.gap.n - 1 }) ? '필요한데, 모아 둔 돈이 먼저 떨어져요.' : '필요해요. 모아 둔 돈에서 꺼내 써요.'}` } : { id: 'yTodo', title: `${Y.worst.age}세 한 해 보기`, sub: '들어온 돈보다 쓴 돈이 가장 많은 해예요.' })}
    <div class="card" id="yearBox"><div class="ez-yr"><button id="yPrev" aria-label="앞 해">‹</button><select id="ySel" aria-label="해 고르기">${rows.map(r => `<option value="${r.year}"${r.year === sr.year ? ' selected' : ''}>${r.age}세 한 해 (${r.year}년)</option>`).join('')}</select><button id="yNext" aria-label="다음 해">›</button></div>
      <div id="yBoxes">${yearBoxes(sr)}</div>
      <button class="ez-link" id="yMore" aria-expanded="${yOpen}">무엇이 들어오고 나가는지 보기 <i aria-hidden="true"></i></button>
      <div id="yDetail" class="${yOpen ? '' : 'hidden'}">${unitSeg()}<div id="yearCard">${yearDetail(sr)}</div></div></div>
    ${foot(`생활비는 해마다 ${Math.round((profile.assume.inflation || 0) * 1000) / 10}%씩 오른다고 봤어요.`)}
    ${yearMoreCards(rows)}</div>`;
  bindYearWhy(sr); bindUnit(document.getElementById('tab-1'));
  const show = (y) => { if (!rows.some(r => r.year === y)) return; selectedYear = y; stay(renderYearly); seeIt('yearBox'); };
  document.getElementById('ySel').onchange = (e) => show(Number(e.target.value));
  on('yPrev', () => show(selectedYear - 1)); on('yNext', () => show(selectedYear + 1));
  document.getElementById('yChart').addEventListener('click', (e) => { const y = e.target.getAttribute('data-year'); if (y) show(Number(y)); });
  on('yMore', () => { yOpen = !yOpen; stay(renderYearly); });
  on('yTodo', () => { selectedYear = wholeYear(Y.gap ? Y.gap.year : Y.worst.year); yOpen = true; renderYearly(); document.getElementById('yearBox').scrollIntoView({ block: 'start' }); });
}
// 바뀐 카드가 화면 밖에 있으면 그 자리로 옮김(디10)
function seeIt(id) { const e = document.getElementById(id); if (!e || !e.getBoundingClientRect) return; const b = e.getBoundingClientRect(); if (b.top > innerHeight * .55 || b.top < 0) window.scrollTo({ top: Math.max(0, window.scrollY + b.top - 72), behavior: 'smooth' }); }
function yearBoxes(r) {
  const d = r.inflow - r.outflow, dryY = r.year === res.summary.depletionYear && r.end < 0 && -r.end < -d ? -r.end : 0, w = r.part ? '(남은 날)' : '';
  return `${r.part ? `<p class="small">올해는 남은 날만 셈했어요. 한 해 전체는 ${r.year + 1}년부터 보여요.</p>` : ''}<div class="ez-box"><div><span>들어와요${w}</span><b class="num">${man(r.inflow)}</b></div><div><span>나가요${w}</span><b class="num">${man(r.outflow)}</b></div><div><span>${d < 0 ? broke(r) && !dryY ? '모자라요' : '꺼내 써요' : '남아요'}</span><b class="num" style="color:var(${d < 0 ? broke(r) ? '--red' : '--warnInk' : '--okInk'})">${man(Math.abs(d))}</b></div></div>${dryY ? `<p class="small">모은 돈을 다 꺼내 써도 그 가운데 <b>${man(Math.round(dryY / 1e5) * 1e5)}</b>이 모자라요.</p>` : ''}${r.big ? `<p class="small">한 번 쓰는 큰돈 ${man(r.big)}이 들어 있어요.</p>` : ''}`;
}
// 아래로 내리면: 들어오는 돈의 종류, 연말에 남는 돈
function yearMoreCards(rows) {
  const W = 358, H = 200, pad = 4, bw = (W - pad) / rows.length, mx = Math.max(...rows.map(r => Math.max(regIn(r), r.outflow))) || 1, y = (v) => H - 20 - v / mx * (H - 40); let bars = '';
  rows.forEach((r, i) => { let b = 0; for (const k of ['wage', 'privatePension', 'legacy', 'np', 'occ', 'basic', 'housing', 'rent']) { const v = (r[k] || 0) + (k === 'wage' ? r.spouseWage || 0 : k === 'np' ? (r.spouseNp || 0) + (r.survivor || 0) : k === 'occ' ? r.occSp || 0 : 0); if (!v) continue; bars += `<rect x="${(pad + i * bw).toFixed(1)}" y="${y(b + v).toFixed(1)}" width="${Math.max(1, bw - 1).toFixed(1)}" height="${(y(b) - y(b + v)).toFixed(1)}" fill="${C[k]}"/>`; b += v; } });
  const pts = (f) => rows.map((r, i) => `${(pad + i * bw + bw / 2).toFixed(1)},${f(r).toFixed(1)}`).join(' '), mA = Math.max(...rows.map(r => Math.max(Math.abs(r.end), Math.abs(r.endTotal)))) || 1, aH = 120, ay = (v) => aH / 2 - v / mA * (aH / 2 - 20);
  const iM = rows.reduce((b, r, i) => r.endTotal > rows[b].endTotal ? i : b, 0), i0 = rows.findIndex((r, i) => i > iM && r.endTotal <= 0), lab = (i, t, up) => { const x = pad + i * bw + bw / 2; return `<circle cx="${x.toFixed(1)}" cy="${ay(rows[i].endTotal).toFixed(1)}" r="3.5" fill="#2457D6"/><text x="${Math.max(2, Math.min(W - 2, x)).toFixed(1)}" y="${(up ? Math.max(11, ay(rows[i].endTotal) - 7) : aH / 2 + 16).toFixed(1)}" font-size="11.5" font-weight="700" text-anchor="${x < W * .3 ? 'start' : x > W * .7 ? 'end' : 'middle'}" style="fill:var(--ink)">${t}</text>`; };
  const mark = rows[iM].endTotal > 0 ? lab(iM, `${rows[iM].age}세 ${eok(rows[iM].endTotal)}`, true) + (i0 > 0 ? lab(i0, `${rows[i0].age}세에 0원`, false) : '') : '';
  return `<div class="card"><h3>들어오는 돈은 어디서 오나요</h3><svg role="img" aria-label="해마다 들어오는 돈의 종류 막대와 나가는 돈 선" width="100%" viewBox="0 0 ${W} ${H}">${bars}<polyline points="${pts(r => y(r.outflow))}" fill="none" stroke="#C2410C" stroke-width="2"/>
      <text x="0" y="12" font-size="11" style="fill:var(--mute)">${unit === 'm' ? '한 달 ' + eok(mx / 12) : '한 해 ' + eok(mx)}</text><text x="${pad}" y="${H - 4}" font-size="11" style="fill:var(--mute)">${rows[0].age}세</text><text x="${W}" y="${H - 4}" font-size="11" style="fill:var(--mute)" text-anchor="end">${rows.at(-1).age}세</text></svg>
      ${legend(['wage', 'privatePension', 'legacy', 'np', 'occ', 'basic', 'housing', 'rent'].filter(k => rows.some(r => r[k] > 0 || (k === 'wage' && r.spouseWage > 0) || (k === 'occ' && r.occSp > 0))))}<span class="small"><b style="color:#C2410C">빨간 선</b>은 나가는 돈(생활비, 세금, 건강보험료, 큰돈)이에요. 한 번에 받는 퇴직금과 집 판 돈은 막대에서 뺐어요.</span></div>
    <div class="card"><h3>해마다 연말에 남는 돈</h3><svg role="img" aria-label="연말에 남는 돈 선" width="100%" viewBox="0 0 ${W} ${aH}"><line x1="${pad}" x2="${W}" y1="${aH / 2}" y2="${aH / 2}" style="stroke:var(--line)"/><polyline points="${pts(r => ay(r.endTotal))}" fill="none" stroke="#2457D6" stroke-width="2"/><polyline points="${pts(r => ay(r.end))}" fill="none" stroke="#9AA3AF" stroke-width="2" stroke-dasharray="4 3"/>${mark}</svg>
      <div class="legend"><span><i style="background:#2457D6"></i>연금통장까지 합친 돈</span><span><i style="background:#9AA3AF"></i>바로 쓸 돈</span></div><span class="small">가운데 줄 아래로 내려가면 모자란 거예요.${rows[0].part ? ` ${rows[0].year}년은 ${partText(rows[0])}만 셈했어요. 그 앞의 돈은 ${dot(profile.asOf)}에 모아 둔 돈에 이미 들어 있어요.` : ''}</span></div>`;
}

// ---------- 꺼내기 ----------
const TAKE = { plan: ['연금통장 꺼내는 때', ['plan']], lump: ['한 번에 받기', ['irp', 'lump']], add: ['더 넣기', ['add']], np: ['국민연금 언제', ['np', 'npE']], keep: ['퇴직 뒤 보험료', ['keep']], cal: ['연금 달력', []] };
const CHIP = { irp: '퇴직금', lump: '연금통장', np: '늦게 받기', npE: '일찍 받기' };
function openTake(g, key, mode) { wv = g; if (key) cmpKey = key; if (mode) addMode = mode; if (currentTab !== '2') switchTab('2'); else { setTitle(); renderWithdraw(); window.scrollTo(0, 0); } }
function takeNums() {   // 여섯 칸에 적을 세금 차이
  const o = {}, lp = lumpAccs();
  if (lp.length) { const p = JSON.parse(JSON.stringify(profile)); p.lump = { id: lp[0].id }; const B = P.run(E, p, { quiet: true }), sum = (r, k) => r.rows.reduce((t, x) => t + (x[k] || 0), 0); o.lump = sum(B, 'taxPrivate') + sum(B, 'taxFin') - sum(res, 'taxPrivate') - sum(res, 'taxFin'); }
  if (!isRetired()) { const N = TaxPensionScenario, y = nowYear(), f = N.facts(baseProfile, E, y), R = N.quitYear(picked.answers, f), cur = picked.answers.contrib, caps = E.pick('PEN_CREDIT_CAP', `${y}-12-31`).rows, all = caps.find(r => r.name.includes('합산')).rate, ps = caps.find(r => r.name.includes('연금저축')).rate, amt = [ps / 2, ps, all].find(v => v > cur);
    if (amt) { const c = P.compare(E, profile, () => {}, (p) => N.setContrib(p, amt, E, y, R, Math.max(R + 1, f.by + NUM.T.age))); o.add = c.diff.tax + c.diff.health - c.diff.refund; } }
  return o;
}
// 내 연금을 한눈에(프07): 언제부터 한 달에 얼마인지. 이미 셈한 해마다 줄에서 읽기만 함
function penList() {
  const Y = nowYear(), l = res.rows.filter(r => !r.part), inf = 1 + (profile.assume.inflation || 0), L = [];
  const add = (k, n, part, s) => { const i = l.findIndex(r => (r[k] || 0) > 0); if (i < 0) return; const r = l[i], v = l[i + 1] && l[i + 1][k] > 0 ? l[i + 1] : r; L.push({ n, part, age: r.age, now: r.year <= Y + 1 && (l[0].year > Y ? (res.rows[0][k] || 0) > 0 : true), won: v[k] / Math.pow(inf, Math.max(0, v.year - Y)) / 12, s }); };
  const npS = (k) => { const r = l[0]; return r && r[k] > 0 && r.year <= Y + 1 ? '평생' : '신청하면 평생'; }; add('np', '국민연금', 'np', npS('np')); if (profile.occ && profile.occ.me) add('occ', Occ.PEN[profile.occ.me.kind], 'np', '평생'); add('basic', '기초연금', 'basic', NextUI.basicDone() ? '받고 있어요' : '신청하면 받아요'); add('privatePension', '연금통장', 'acct', '정한 햇수 동안'); add('legacy', NAME.legacy, null, ''); add('housing', '주택연금', 'home', '집에 살면서 평생');
  add('spouseNp', '배우자 국민연금', 'np', npS('spouseNp')); if (profile.occ && profile.occ.sp) add('occSp', '배우자 ' + Occ.PEN[profile.occ.sp.kind], null, '평생');
  if (isOwn && survOf()) { const m2 = keptAll().find(x => x.name === SV2); L.push({ n: '유족연금', part: 'surv', age: null, now: true, won: survOf().amt, s: m2 ? `${m2.from}년부터는 월 ${man(m2.amt)}` : '평생' }); }
  const c = PV.by_.sev, row = (t, s, v, part) => `<${part ? 'button' : 'div'} class="pe-r"${part ? ` data-pen="${part}"` : ''}><span><b>${t}</b><small>${s}</small></span><b class="num">${v}</b>${part ? '<i aria-hidden="true"></i>' : ''}</${part ? 'button' : 'div'}>`;
  return `<div class="card pt-tight"><h3>${whoPre('내 ')}연금, 언제부터 얼마</h3><div>${L.map(x => row(x.n, `${x.now ? '지금' : `${x.age}세`}부터${x.s ? `, ${x.s}` : ''}${x.now && x.age ? ` (내 나이 ${x.age}세)`.replace(/ \(.*\)/, '') : ''}`, `월 ${man(x.won)}`, x.part)).join('')}${c && c.amt ? row('퇴직금', `${Number(profile.retire.final.date.slice(0, 4)) - F.by}세에 ${c.st === 'on' || c.why === 'irp' ? '나눠서' : '한 번에'}`, eokMan(c.amt), 'sev') : ''}</div>${L.length ? '<p class="small">나이는 모두 내 나이예요. 다달이 받는 금액은 요즘 돈으로 바꿔 적었어요.</p>' : '<p>지금 넣은 숫자로는 다달이 받는 연금이 없어요.</p>'}${L.some(x => x.part === 'np') ? '' : '<button class="chip" id="peFix">국민연금 금액 적기</button>'}</div>`;
}
const taxWord = (v) => v === undefined ? null : Math.abs(v) < 5000 ? '세금은 비슷해요' : `세금 ${v > 0 ? '+' : '−'}${man(Math.abs(v))}`;
function renderWithdraw() {
  if (!F) return;
  const box = document.getElementById('tab-2'), keys = cmpKeys();
  if (wv && wv !== 'cal' && !TAKE[wv][1].some(k => keys.includes(k))) wv = null;
  if (wv) return renderTakeView(box, keys);
  // 더 넣을지는 첫 화면의 연금통장 카드와 같은 말을 맨 위에 그대로(26.12.27)
  computeParts(); const AC = PV.by_.acct, acT = tileText(AC), acBad = AC.st === 'keep' && AC.why !== 'full', acLine = isRetired() ? '' : `<button class="card ez-why ac-line" id="acLine"><span><small>연금통장에 더 넣을까요?</small><b>${acT[0]}</b>${acT[1]}</span><span aria-hidden="true">›</span></button>`;
  // 결론: 퇴직금 나눠 받기 → 없으면 100여 가지 계획에서 고른 것
  const irp = F.take.irp, hidden = box.classList.contains('hidden'); let top, card = '', todo, best = null, wait = false, bd = 0;
  const p0 = planBase(), has = TaxPensionPlan.accountsOf(profile).length > 0, key = JSON.stringify(p0), ready = has && planCache.key === key;
  if (has && !ready && !hidden) planJob(p0, key);
  if (ready) { best = planCache.s.best; if (best) bd = (Math.round(planCache.s.base.cost / 1e4) - Math.round(best.m.cost / 1e4)) * 1e4; }
  if (irp) {
    top = ['퇴직금은 나눠 받으면', `<em>${man(irp.save)}</em> 아껴요`];
    card = `<div class="card"><span class="small">평생 내는 세금과 건강보험료(해마다 내는 그때 돈을 더함)</span>${two(irp.way === 'mix' ? '지금 계획: 일부만 한 번에 받기' : '지금 계획: 한 번에 받기', eokMan(irp.before), 1, '#C9896B')}${two(`${irp.years}년에 나눠 받기`, eokMan(irp.after), irp.after / irp.before, '#0E8A6B', 'var(--okInk)')}<span class="small">${irp.sameAge ? `돈을 쓸 수 있는 나이는 ${irp.age > F.hz ? F.hz + '세까지로 같고' : irp.age + '세로 같고'}, 낼 돈만 줄어요.` : `돈도 ${irp.age > F.hz ? F.hz + '세까지 남아요' : irp.age + '세까지 쓸 수 있어요'}.`}</span></div>`;
    todo = { id: 'tTodo', title: '나눠 받기로 셈해 보기', sub: '퇴직금을 연금통장(IRP)으로 받는 방법이에요.' };
  } else if (!has) { top = psMixed() ? ['연금통장에 든 돈은', '모은 돈에 섞여 있어요'] : ['연금통장을', '아직 안 넣었어요']; card = psMixed() ? '' : `<div class="card"><p style="margin:0">있으면 넣고, 없으면 그냥 두세요.</p>${isOwn ? '<button class="chip" id="tPs">연금통장에 든 금액 적기</button>' : ''}</div>`; todo = psMixed() ? { id: 'tTodo', title: '연금통장에 든 돈 따로 적기', sub: '언제 꺼내면 세금이 적은지까지 알려 드려요.' } : isRetired() ? keys.includes('np') ? { id: 'tTodo', title: '국민연금 언제 받을지 보기', sub: '일찍 받을 때와 늦게 받을 때를 견줘요.' } : { id: 'tTodo', title: '세금·보험료 보기', sub: '한 해에 얼마를 내는지 봐요.' } : AC.st === 'save' ? { id: 'tTodo', title: '연금통장에 넣으면 셈해 보기', sub: '해마다 얼마를 넣으면 세금이 얼마나 줄까요?' } : { id: 'tTodo', title: '세금·보험료 보기', sub: '한 해에 얼마를 내는지 봐요.' }; }
  else if (picks.plan) { top = ['내가 고른 계획으로', '<em>보고 있어요</em>']; todo = { id: 'tTodo', title: '꺼내는 때 다시 고르기', sub: '언제부터 몇 년에 나눌지 눌러서 바꿔요.' }; }
  else if (!ready) { wait = true; top = ['가장 덜 내는 방법을', '찾고 있어요']; todo = { id: 'tTodo', title: '꺼내는 때 골라 보기', sub: '언제부터 몇 년에 나눌지 눌러서 바꿔요.' }; }
  else if (best && bd > 0) {
    const b = best.plan, base = planCache.s.base, age = b.start - F.by, later = best.m.cash !== base.cash;
    top = [`${age}세부터 ${b.first === 'irp' ? '퇴직금 먼저' : b.late ? '퇴직금을 뒤로 미루면' : b.first === 'both' ? b.years + '년에 나누면' : '연금저축 먼저'}${b.first === 'both' ? '' : ' 꺼내면'}`, `<em>${man(bd)}</em> 아껴요`];
    card = `<div class="card"><span class="small">평생 내는 세금과 건강보험료(해마다 내는 그때 돈을 더함). 기초연금이 줄어드는 것까지 보고 골랐어요</span>${two('지금 계획', eokMan(base.cost), 1, '#C9896B')}${two('가장 덜 내는 계획', eokMan(best.m.cost), best.m.cost / base.cost, '#0E8A6B', 'var(--okInk)')}<span class="small">${later ? `바로 쓸 돈이 떨어지는 해도 ${base.cash - F.by}세에서 ${best.m.cash ? best.m.cash - F.by + '세로 늦춰져요' : '사라져요'}.` : best.m.depAge ? `돈을 쓸 수 있는 나이는 ${best.m.depAge === base.depAge ? best.m.depAge + '세로 같고, 낼 돈만 줄어요' : best.m.depAge + '세로 늘어요'}.` : '낼 돈만 줄어요.'}</span></div>`;
    todo = { id: 'tTodo', title: '이 계획으로 셈해 보기', sub: `${b.start}년부터 ${b.years}년에 나눠 받는 계획이에요.` };
  } else { top = ['꺼내는 계획은', '<em>지금도 좋아요</em>']; todo = { id: 'tTodo', title: '언제 얼마까지 꺼낼지 보기', sub: '해마다 달라지는 것을 달력으로 봐요.' }; }
  const n = hidden ? {} : takeNums(), okey = (g) => g === 'cal' ? has : TAKE[g][1].some(k => keys.includes(k)), sub = { plan: wait ? '찾는 중이에요' : best && bd > 0 ? `세금 −${man(bd)}` : '지금도 좋아요', lump: n.lump === undefined ? '퇴직금' : taxWord(n.lump), add: acBad ? '지금은 안 권해요' : n.add === undefined ? '세금을 견줘요' : `그만둘 때까지 모두 ${taxWord(n.add)}`, np: '일찍, 늦게', keep: '건강보험료 아끼기', cal: '언제부터 되나요' };
  const EM = { plan: '📅', lump: '💰', add: '➕', np: '🪙', keep: '🩺', cal: '🗓️' };
  box.innerHTML = `<div class="ez-col">${penList()}${acLine}${hero('어떻게 꺼내야 세금이 적을까요?', ...top)}${wait ? '<div class="card"><span class="small" role="status">꺼내는 방법 수십 가지를 셈하고 있어요…</span></div>' : card}${todoCard(todo)}
    ${Object.keys(TAKE).some(okey) ? '<h3 class="ez-h">하나씩 눌러서 견줘 봐요</h3>' : ''}<div class="ez-tiles">${Object.keys(TAKE).filter(okey).map(g => tileBtn(g, EM[g], g === 'plan' ? '꺼내는 때' : TAKE[g][0], sub[g])).join('')}</div>${foot('신고하기 전에 세무사에게 확인해요.')}</div>`;
  box.querySelectorAll('[data-ez]').forEach(b => b.onclick = () => { const g = b.dataset.ez, k = g === 'lump' && n.lump !== undefined ? 'lump' : TAKE[g][1].find(x => keys.includes(x)); openTake(g, k); });
 
  box.querySelectorAll('[data-pen]').forEach(b => b.onclick = () => b.dataset.pen === 'surv' ? sheet('유족연금은 이렇게 셈했어요', `<p>${survSay()}</p><p class="small">국민연금에서 나오는 유족연금일 때예요. 공무원연금 같은 다른 유족연금은 다를 수 있어요. 두 연금 가운데 고르는 것은 국민연금공단(1355)에 물어봐요.</p><button class="chip" id="svFix">유족연금 금액 고치기</button>`, () => on('svFix', () => { closeSheet(); openSay('mine', 'etc', true); })) : openPart(b.dataset.pen)); on('peFix', () => isOwn ? openSay('mine', 'np', false) : openPick('hub'));
  on('acLine', () => openPart('acct')); on('tPs', () => editEst('ps'));
  on('tTodo', () => irp ? openTake('lump', 'irp') : !has ? psMixed() ? editEst('ps') : (isRetired() ? keys.includes('np') ? openTake('np', 'np') : switchTab('3') : AC.st === 'save' ? openTake('add', 'add') : switchTab('3')) : ready && !best && !picks.plan ? openTake('cal') : openTake('plan', 'plan'));
}
function renderTakeView(box, keys) {
  const ks = TAKE[wv][1].filter(k => keys.includes(k)), back = `<div class="hs-back"><button class="pk-x" id="tkBack" aria-label="뒤로">‹</button><h2>${TAKE[wv][0]}</h2></div>`;
  if (wv === 'cal') { box.innerHTML = `<div class="ez-col">${back}${asmPill()}<div class="card" id="calCard"></div>${flowCard()}</div>`; renderCal(); on('tkBack', () => openTake(null)); return; }
  if (!ks.includes(cmpKey)) cmpKey = ks[0];
  const c = CMP[cmpKey], out = c.card ? c.card() : cmpBasic(c), use = cmpKey === 'irp' && picked.answers.sevWay !== 'irp' && picked.answers.sevType !== 'none' ? { pick: { sevWay: 'irp' }, pickName: '나눠 받기' } : out.pick ? out : null;
  box.innerHTML = `<div class="ez-col">${back}${asmPill()}<div class="card">${ks.length > 1 ? `<div class="chips" role="group" aria-label="무엇을 견줄까요">${ks.map(k => `<button class="chip" aria-pressed="${k === cmpKey}" data-cmp="${k}">${CHIP[k]}</button>`).join('')}</div>` : ''}${out.html}
    ${use ? `<button class="primary try" id="cmpUse"><span>「${use.pickName}」${ro(use.pickName)} 셈해 보기</span><span aria-hidden="true">›</span></button>` : ''}<span class="small">눌러도 진짜 돈은 안 움직여요. 모아 둔 돈의 수익에서는 이자·배당 세금(${NUM.T.fin}%와 지방소득세)을 뺐어요. 신고하기 전에 세무사에게 확인해요.</span></div></div>`;
  box.querySelectorAll('[data-cmp]').forEach(b => b.onclick = () => { cmpKey = b.dataset.cmp; renderWithdraw(); });
  if (out.bind) out.bind();
  on('tkBack', () => openTake(null));
  on('cmpUse', () => { picks = { ...picks, ...use.pick }; savePicks(); recompute(); wv = null; renderAll(); switchTab('0'); });
}
function flowCard() {
  const accs = {}; res.rows.forEach(r => (r.accounts || []).forEach(a => { (accs[a.id] = accs[a.id] || { name: a.name, years: [] }).years.push({ year: r.year, pay: a.pay, cs: r.creditedSum || 0, lim: r.sepLimit || 0, a }); }));
  const color = (cs, lim) => !lim || cs <= lim * 0.8 ? '#0E8A6B' : cs <= lim ? '#F2B233' : '#D92D20';
  const flows = Object.values(accs).map(acc => { const first = acc.years[0], cells = acc.years.map(v => `<span title="${v.year}" style="flex:1;height:22px;background:${color(v.cs, v.lim)};border-radius:3px"></span>`).join(''), tot = acc.years.reduce((s, v) => s + v.pay, 0);
    return `<div style="display:flex;flex-direction:column;gap:6px"><div style="display:flex;justify-content:space-between;font-size:14px;font-weight:800"><span>${esc(acc.name)}</span><span class="num">${first.year}~${acc.years.at(-1).year} · ${eok(tot)}</span></div><div style="display:flex;gap:2px" role="img" aria-label="${esc(acc.name)} 해마다 꺼내는 흐름">${cells}</div>${stack(first.a)}</div>`; }).join('');
  return `<div class="card"><h3>통장마다 해마다 꺼내는 흐름</h3>${flows || '<span class="small">꺼낼 연금통장이 없어요.</span>'}<div class="legend"><span><i style="background:#0E8A6B"></i>한 해 ${NUM.T.sep}원 안쪽</span><span><i style="background:#F2B233"></i>가까움</span><span><i style="background:#D92D20"></i>넘음</span></div><span class="small">연금통장에서 꺼낸 돈이 한 해 ${NUM.T.sep}원을 넘으면 세금이 늘 수 있어요.</span></div>`;
}

// ---------- 세금·건강보험 ----------
let taxY = null, taxPicked = false, taxHouseOpen = false;
const REASON = (t) => /부부가 함께 빠/.test(t || '') ? '배우자 소득이 기준을 넘어 자녀 건강보험에 함께 못 올라요' : profile.kidHealth && /소득이 연|재산/.test(t || '') ? `${/소득이 연/.test(t) ? '한 해 소득이 많아' : '집값이 높아'} ${whoHi()} 건강보험에 못 올라요` : /배우자가 없/.test(t || '') ? (isOwn && own.a.spouse === null && picked.answers.spouse === 'none' ? '배우자가 없는 것으로 보고 따로 내요. 있으면 「내 숫자」에서 넣어요' : '함께 오를 배우자가 없어서 따로 내요') : /소득/.test(t || '') ? '한 해 소득이 많아 배우자 건강보험에 함께 못 올라요' : /재산/.test(t || '') ? '집값이 높아 배우자 건강보험에 함께 못 올라요' : /직장/.test(t || '') ? isOwn && own.a.spouse && own.a.spouse !== 'work' ? '배우자도 직장 건강보험이 없어서 우리 집이 따로 내요' : '배우자 회사 건강보험에 못 올라서 우리 집이 따로 내요' : (t || '배우자 건강보험에 함께 못 올라요');
const allOf = (y) => { const r = res.rows.find(x => x.year === y); return r ? r.health + r.taxFin + r.taxHouse + (r.taxRent || 0) + r.taxPrivate + r.taxPublic : 0; };
function renderTax() {
  const T = F.tax, nowY = nowYear(), by = F.by, mo = unit === 'm', retY = Number(profile.retire.final.date.slice(0, 4));
  const part = res.rows[0].year >= nowY && res.rows[0].part, ys = [[part ? '올해 남은 날' : '올해', Math.max(nowY, res.rows[0].year)], ...(part ? [['내년', nowY + 1]] : []), [`${retY + 1 - by}세`, retY + 1], ...(T.from ? [[`${T.from.age}세`, T.from.year]] : []), ['70세', by + 70], ['80세', by + 80]].filter(([, y], i, l) => res.rows.some(r => r.year === y) && l.findIndex(z => z[1] === y) === i && y >= nowY).sort((a, b) => a[1] - b[1]);
  if (!seenRows().some(r => r.year === taxY)) taxY = T.from ? T.from.year : ys.find(y => y[1] > Math.max(retY, part ? nowY : 0))?.[1] || ys[0][1];
  if (part && taxY === nowY && !taxPicked) taxY = wholeYear(nowY);
  if (!ys.some(y => y[1] === taxY)) { ys.push([`${taxY - by}세`, taxY]); ys.sort((a, b) => a[1] - b[1]); }
  const tr = res.rows.find(x => x.year === taxY), tm = (tr.months && tr.months.all) || 12, per = (v) => mo ? won1(v / tm) : won1(v), hs = tr.house, hy = res.rows.find(x => x.taxHouse > 0);
  const seg = [['건강보험료', tr.health, '#2457D6', 'health'], ['이자 세금', tr.taxFin, '#8FB1F5', 'taxFin'], ['집 세금', tr.taxHouse, '#16357F', 'taxHouse'], ['월세 세금', tr.taxRent || 0, '#3F8FB5', 'taxRent'], ['연금 세금', tr.taxPrivate + tr.taxPublic, '#7B4FD6', tr.taxPublic ? 'taxPublic' : 'taxPrivate'], ...(mo ? [] : [['퇴직금 세금', tr.taxRetire, '#7C8796', 'taxRetire']])].filter(x => x[1] > 0), sum = seg.reduce((t, x) => t + x[1], 0);
  const m = T.from ? man(T.from.month) : '', top = !T.from ? [isRetired() ? '건강보험료는 0원,' : '그만둔 뒤 건강보험료는 0원,', `세금은 <em>한 해 ${man(T.avg)}</em>쯤`] : T.ends ? [`건강보험료는 ${T.n > 1 ? `${T.from.age}~${T.from.age + T.n - 1}세` : T.from.age + '세'}에만`, `<em>한 달 ${m}</em> 내요`] : [T.gaps ? `${T.from.age}세에 건강보험료를` : `${T.from.age}세부터 건강보험료를`, T.gaps ? `<em>한 달 ${m}</em> 내기 시작해요` : `<em>한 달 ${m}</em> 내요`];
  const fy = fileRows(retY), fx = T.fix, todo = !fx ? { id: 'xTodo', title: `가장 많이 내는 ${T.top.age}세 보기`, sub: '무엇 때문에 많은지 볼 수 있어요.' } : fx.key === 'irp' ? { id: 'xTodo', title: '퇴직금 나눠 받기로 셈해 보기', sub: fx.left < 5000 ? '연금통장 안의 이자는 안 쳐서 건강보험료가 0원이 돼요.' : `연금통장 안의 이자는 안 쳐서 평생 건강보험료가 ${man(res.summary.health - fx.left)} 줄어요.` } : fx.key === 'keep' ? { id: 'xTodo', title: '다니던 때 보험료로 내기', sub: `그만둔 뒤 3년까지 할 수 있어요. 평생 건강보험료가 ${man(fx.less)} 줄어요.` } : { id: 'xTodo', title: '집을 부부 공동명의로 사 보기', sub: `내 몫이 절반이 돼서 평생 건강보험료가 ${man(fx.less)} 줄어요.` };
  document.getElementById('taxMain').innerHTML = `<div class="ez-col">${hero(isRetired() ? '앞으로 세금과 건강보험료는 얼마일까요?' : '일을 그만두면 세금과 건강보험료는 얼마일까요?', ...top)}${T.from && allOf(T.from.year) > 0 ? `<p class="small" style="margin:-6px 4px 0">세금까지 모두 더하면 ${T.from.age}세 한 해에 <b class="num">${man(allOf(T.from.year))}</b>이에요.${res.rows.some(r => r.year === T.from.year && r.taxRetire) ? ' 퇴직금 세금은 한 번만 내서 뺐어요.' : ''}</p>` : ''}
    <button class="card ez-why" id="taxWhy"><span><b>${T.from ? (T.ends ? `왜 이 ${T.n}년만 낼까요?` : `왜 ${T.from.age}세부터 낼까요?`) : '건강보험료가 왜 0원일까요?'}</b>${T.from ? `${REASON(T.from.reason)}.${T.ends ? ' 그 뒤로는 다시 0원이에요.' : ''}` : `${whoHi()} 건강보험에 함께 올라 있어서예요.`}</span><span aria-hidden="true">ⓘ</span></button>
    ${todoCard(todo)}
    <button class="card ez-why" id="taxKind"><span><b>돈마다 세금 매기는 법이 달라요</b>월급, 이자, 연금, 퇴직금이 저마다 어떤 세금인지 봐요.</span><span aria-hidden="true">ⓘ</span></button>
    <div class="chips" id="taxYs" role="group" aria-label="어느 해를 볼까요">${ys.map(([n, y]) => `<button class="chip" aria-pressed="${y === taxY}" data-taxy="${y}">${n}</button>`).join('')}</div>
    <div class="card"><div class="ez-head"><h3>${tr.age}세 한 해에 내는 돈</h3><button class="ez-mini" id="taxUnit">${mo ? '한 해로 보기' : '한 달로 보기'}</button></div>
      ${tr.part ? `<span class="small">${partText(tr)}예요. 그 앞에 낸 세금은 모아 둔 돈에서 이미 빠져 있어요.</span>` : ''}
      ${seg.length ? `<div class="tx-d">${donut(seg.map(x => ({ v: x[1], c: x[2] })), per(sum), `${taxY}년 세금과 건강보험료: ` + seg.map(x => x[0] + ' ' + per(x[1])).join(', '), mo ? '한 달' : '모두')}<div class="tx-l">${seg.map(([n, v, c, k]) => tr.why && tr.why[k] ? `<button class="tx-b" data-txw="${k}"><i style="background:${c}"></i>${n}<b class="num">${per(v)}</b><u aria-hidden="true">›</u></button>` : `<div><i style="background:${c}"></i>${n}<b class="num">${per(v)}</b></div>`).join('')}</div></div><span class="small">줄을 누르면 어떻게 셈했는지 나와요.</span>` : '<span class="small">이 해에는 따로 낼 돈이 없어요.</span>'}
      <span class="small">${tr.wage ? isOwn && own.a.job === 'self' ? '일하는 동안 번 돈의 세금과 건강보험료는 빼고 넣은 것으로 봤어요.' : '일하는 동안 월급의 세금과 건강보험료는 이미 떼고 받아서 뺐어요.' : tr.health ? '' : `건강보험료는 ${tr.by === 'kid' ? '자녀' : '배우자'} 건강보험에 올라 있어 0원이에요.`}${mo && tr.taxRetire ? ' 퇴직금 세금은 한 번만 내서 뺐어요.' : ''}</span>
      <button class="ez-link" id="thMore" aria-expanded="${taxHouseOpen}">집 세금은 몇 월에 내나요 <i aria-hidden="true"></i></button>
      <div class="${taxHouseOpen ? '' : 'hidden'}">${hs ? `<div class="tx-m"><div class="${hs.july ? 'hl' : ''}"><span>7월</span><span>재산세 절반</span><b class="num">${hs.july ? man(hs.july) : '0원'}</b></div><div class="${hs.sept ? 'hl' : ''}"><span>9월</span><span>재산세 절반</span><b class="num">${hs.sept ? man(hs.sept) : '0원'}</b></div><div class="${hs.jong ? 'hl' : ''}"><span>12월</span><span>비싼 집 세금</span><b class="num">${hs.jong ? man(hs.jong) : '0원'}</b></div></div>
        ${tr.part && !hs.sum ? '<p class="small">올해 남은 기간에는 낼 재산세가 없어요. 7월·9월 몫은 이미 지났어요.</p>' : ''}<button class="chip" id="taxHouseWhy">어떻게 셈했나요 ⓘ</button>` : `<span class="small">${hy ? `이 해에는 집이 없어서 안 내요. ${hy.year > taxY ? `${hy.age}세(${hy.year}년)부터 내요.` : ''}` : '지금 계획에는 집이 없어서 안 내요.'}</span>`}</div>
      <button class="ez-link" id="toHouse">집을 팔거나 물려주면 어떻게 되나요 <i class="go" aria-hidden="true"></i></button></div>
    ${fy.length ? `<button class="card ez-why" id="taxFile"><span><b>5월에 세금을 직접 신고하는 해가 있어요</b>${spans(fy)}에 받은 돈이에요. 다음 해 5월에 신고해요.</span><span aria-hidden="true">ⓘ</span></button>` : ''}
    ${foot(res.rows.some(r => r.taxHouse > 0) ? `집 한 채의 낮은 재산세율은 ${NUM.T.lowTo}년까지예요. 그 뒤는 안 정해져서 높게 봤어요.` : '신고하기 전에 세무사에게 확인해요.')}</div>`;
  document.querySelectorAll('[data-taxy]').forEach(b => b.onclick = () => { taxY = Number(b.dataset.taxy); taxPicked = true; stay(renderTax); seeIt('taxYs'); });
  document.querySelectorAll('[data-txw]').forEach(b => b.onclick = () => showWhy(tr.why[b.dataset.txw], `${taxY}년 · ${tr.age}세`));
  on('taxKind', EstateUI.kindSheet); on('taxFile', fileSheet); on('taxWhy', healthSheet); on('taxUnit', () => { unit = mo ? 'mix' : 'm'; ls.set('tp_unit', unit); stay(() => { renderTax(); renderYearly(); }); });
  on('thMore', () => { taxHouseOpen = !taxHouseOpen; stay(renderTax); }); on('taxHouseWhy', () => showWhy(tr.why.taxHouse, `${taxY}년 · ${tr.age}세`)); on('toHouse', () => openHouse(null));
  on('xTodo', () => { if (!fx) { taxY = T.top.year; taxPicked = true; stay(renderTax); seeIt('taxYs'); } else if (fx.key === 'irp') openTake('lump', 'irp'); else if (fx.key === 'keep') openPick('one', 'health'); else sheet('집을 부부 공동명의로 사면', `<p>건강보험료는 내 몫의 집값으로 셈해요. 절반씩 나누면 내 몫이 줄어 평생 건강보험료가 ${man(fx.less)} 줄어요. 재산세는 거의 같아요.</p><p class="note warn">배우자가 돈을 안 냈는데 이름만 함께 올리면, 그만큼을 준 것으로 볼 수 있어요. 사기 전에 세무사에게 확인해요.</p><button class="primary" id="ezHalf"><span>공동명의로 셈해 보기</span><span aria-hidden="true">›</span></button><p class="small">눌러도 진짜 명의는 안 바뀌어요. 위에서 되돌릴 수 있어요.</p>`, () => on('ezHalf', () => { closeSheet(); picks = { ...picks, own: 'half' }; savePicks(); recompute(); renderAll(); window.scrollTo(0, 0); })); });
}
// 5월에 신고하는 해: 지금 가게를 하는 사람의 일하는 해는 이미 알고 있어서 뺌
const fileRows = (retY, k) => res.rows.filter(r => (r.file || []).some(x => (!k || x === k) && (x !== 'biz' || r.year > retY)));
const spans = (l) => { const o = []; for (const r of l) { const e = o[o.length - 1]; if (e && r.age === e[1] + 1) e[1] = r.age; else o.push([r.age, r.age]); } return o.slice(0, 3).map(([a, b]) => a === b ? `${a}세` : `${a}~${b}세`).join(', ') + (o.length > 3 ? ' 같은 해' : ''); };
function fileSheet() {
  const retY = Number(profile.retire.final.date.slice(0, 4));
  sheet('5월에 세금을 직접 신고하는 해', `${asmPill()}${Object.keys(FILE).map(k => [k, fileRows(retY, k)]).filter(([, l]) => l.length).map(([k, l]) => `<h3>${FILE[k][0]}</h3><p>${spans(l)}. ${FILE[k][1]}</p>`).join('')}
    <h3>어떻게 하나요</h3><p>다음 해 5월 1일부터 31일까지 국세청 홈택스나 세무서에서 신고해요(종합소득세). 안 하면 벌금처럼 세금이 더 붙어요. 이 앱이 셈한 세금은 어림이라 신고할 때 다시 봐요.</p>
    ${more('신고 안 해도 되는 해도 있나요', '월급만 있거나 국민연금만 받은 해는 회사와 공단이 대신 끝내 줘요. 그래도 카드나 병원비를 덜 넣었으면 5월에 신고해서 더 돌려받을 수 있어요.')}${more('어느 법인가요', TaxYear.LAW.file)}`);
}
// 건강보험료 까닭: 배우자 건강보험에 함께 오르는 조건, 혼자 낼 때 금액, 셈, 법
function healthSheet() {
  const T = F.tax, r = T.from ? res.rows.find(x => x.year === T.from.year) : res.rows.find(x => x.year === Math.max(nowYear(), res.npStartYear + 1)) || res.rows[0], d = `${r.year}-01-01`;
  const yr = (v) => FirstLines.wholeYear(r, v || 0), rNp = yr(r.np), rOcc = yr(r.occ), fh = r.finHealth || 0, inc = rNp + rOcc + fh, lim = E.pick('HI_DEP_INC', d).rows[0].hi, line = E.pick('HI_FIN_LINE', d).rows[0].base, mine = Math.round(r.propFull * (profile.houseShare || 1)), mx = Math.max(inc, lim) * 1.08, w = (v) => (v / mx * 100).toFixed(1) + '%', sp = profile.spouse !== 'none' || !!profile.kidHealth;
  const reg = E.regionalPremium({ publicPension: rNp + yr(r.spouseNp) + rOcc + yr(r.occSp), privatePension: yr(r.privatePension), otherIncome: fh, propertyBase: r.propBase, rentDeposit: P.rentDepositAt(profile, r.year), date: d }), h = r.why && r.why.health, plain = (v) => Math.round(v / 1e4).toLocaleString('ko-KR') + '만';
  sheet(T.from ? (T.ends ? `왜 이 ${T.n}년만 건강보험료를 낼까요?` : `왜 ${T.from.age}세부터 건강보험료를 낼까요?`) : '건강보험료가 왜 0원일까요?', `${asmPill()}
    ${sp ? `<p>한 해 소득이 ${man(lim)}을 넘으면 ${whoHi()} 건강보험에 함께 못 올라요. ${r.age}세 소득은 ${man(inc)}이라 ${inc > lim ? `${man(inc - lim)} 넘어요` : `${man(lim - inc)} 남아요`}.</p>
    <div class="ez-lim" role="img" aria-label="국민연금 ${man(rNp)}, 이자 ${man(fh)}, 기준 ${man(lim)}"><div>${rNp ? `<i style="width:${w(rNp)};background:#C2660C">${rNp / mx > .3 ? '국민연금 ' + plain(rNp) : ''}</i>` : ''}${rOcc ? `<i style="width:${w(rOcc)};background:${C.occ}">${rOcc / mx > .3 ? Occ.PEN[profile.occ.me.kind] + ' ' + plain(rOcc) : ''}</i>` : ''}${fh ? `<i style="width:${w(fh)};background:#4C7A6D;text-align:right;padding:0 6px 0 0">${fh / mx > .26 ? '이자 ' + plain(fh) : ''}</i>` : ''}</div><u style="left:${w(lim)}"></u><b style="left:${Math.min(80, lim / mx * 100).toFixed(1)}%">기준 ${plain(lim)}</b></div>
    <p>이자는 한 해 ${man(line)}을 넘으면 전부 더하고, 안 넘으면 안 더해요.${T.ends ? ` ${T.from.age + T.n}세부터는 기준 안이라 다시 함께 올라요.` : ''}</p>` : `<p>${REASON(r.dependentReason)}.</p>`}
    ${r.dependentReason && r.dependent === false && !/소득|배우자가 없/.test(r.dependentReason) ? `<p class="note bad">${esc(r.dependentReason)}</p>` : ''}
    ${profile.spouseInsuredUntil ? `<p class="small">배우자가 ${profile.spouseInsuredUntil}년까지 직장 건강보험에 있는 것으로 봤어요.</p>` : ''}
    <h3>${r.dependent && sp ? '함께 못 오르면 따로 내는 돈' : '따로 내는 돈'}</h3><div class="ez-box"><div><span>소득 몫</span><b class="num">${won1(reg.incomePremium)}</b></div><div><span>${reg.rentBase ? '전세금 몫' : '집 몫'}</span><b class="num">${reg.estimated ? '확인 전' : won1(reg.propertyPremium)}</b></div><div><span>장기요양 몫</span><b class="num">${won1(reg.ltc)}</b></div></div><p class="small">합쳐서 한 달 ${won1(reg.total)}, 한 해 ${man(reg.total * 12)}이에요.${reg.rentBase ? ` 전세보증금 ${eok(profile.deposit)}의 ${Math.round(reg.rentRate * 100)}%로 셈했어요.` : ''}</p>
    <h3>어려운 말, 쉬운 말</h3>${word('피부양자', '배우자나 자녀의 직장 건강보험에 함께 오른 사람')}${word('지역가입자', '건강보험료를 회사 없이 따로 내는 사람')}${word('재산세 과세표준', `세금을 매길 때 쓰는 집값${mine ? ` (${eokMan(mine)}${mine < r.propFull ? ', 내 몫' : ''})` : ''}`)}
    ${more('신청은 언제까지 하나요', `배우자나 자녀 건강보험에 오르는 신고는 그만둔 날부터 90일 안에 해야 그만둔 날부터 올라요. 늦으면 그사이 보험료를 내요.<br><br>다니던 때 보험료로 3년까지 내는 신청은 처음 받은 고지서의 내는 날에서 2개월 안이에요. 그만두기 전 18개월 가운데 1년 넘게 직장 건강보험에 있던 사람만 돼요.`)}
    ${more('소득이 줄었는데 많이 나오면', `건강보험료는 앞 해나 그 앞 해 소득으로 매겨요. 그래서 그만둔 바로 뒤에는 많이 나올 수 있어요. 일을 그만둬서 소득이 줄었다는 서류를 내고 공단에 조정해 달라고 물어보세요. 이 앱은 그해 소득으로 셈해서, 처음 1~2년은 진짜 고지서와 다를 수 있어요.`)}
    <button class="chip" id="hiPick">자녀 건강보험이나 다니던 때 보험료로 바꿔 보기</button>
    ${h ? more('이렇게 셈했어요', br(h.formula)) + more('어느 법인가요', br(h.rule) + '<br><br>' + br(h.source)) : ''}
    <p class="note warn">연금저축·IRP에서 받는 돈은 지금 이 소득에 안 넣어요(건강보험공단 정관 제43조의2①). 규정이 바뀌면 달라져요.</p>`, () => on('hiPick', () => { closeSheet(); openPick('one', 'health'); }));
}

// 셈한 숫자가 있는 칸 제목마다 작은 「가정」 딱지. 저장만 해 둔 값(지금 모아 둔 돈)과 할 일, 설정은 뺌
function tagAssume(root) {
  root.querySelectorAll('main .card').forEach(c => { if (c.closest('#tab-set') || c.matches('button,.ez-todo') || c.dataset.noasm || !/\d[^가-힣]{0,3}(원|억|만|세|년)/.test(c.textContent) || c.querySelector('.ez-k,.ez-asm,.ow-b.est')) return;
    const h = c.querySelector('h2,h3'); if (h) h.insertAdjacentHTML('beforeend', ' <em class="ez-k">가정</em>'); });
}

// ---------- 집·상속 첫 화면의 결론 ----------
function houseTop() {
  const H = F.home, d = H.down, hz = F.hz, now = FirstLines.dep(res, hz), onMv = tryItems.find(i => i.ok && i.id !== 'gift');
  if (onMv) { const b = FirstLines.dep(resNoTry, hz), diff = now - b, nm = onMv.id === 'sell' ? '집 팔고 전세' : '집 줄이기';
    return hero('집이 노후에 얼마나 도움 될까요?', `${nm}를 넣어서`, diff > 0 ? `<em>${diff}년 더</em> 써요` : diff < 0 ? `<em>${-diff}년 빨리</em> 떨어져요` : '돈이 떨어지는 나이는 같아요') + todoCard({ id: 'hTodo', title: `넣어 본 ${nm} 다시 보기`, sub: '해와 크기를 바꾸거나 뺄 수 있어요.' }); }
  if (!H.has) return hero('집이 노후에 얼마나 도움 될까요?', '지금 계획에는', '집이 없어요') + todoCard({ id: 'hTodo', title: isOwn ? '집 넣기' : '집 골라 보기', sub: isOwn ? '집이 있으면 눌러서 집값을 넣어요. 없으면 그대로 둬요.' : '집을 사면 돈을 몇 살까지 쓸지 봐요.' });
  if (now > hz) return hero('집이 노후에 얼마나 도움 될까요?', '집을 안 팔아도', `<em>${hz}세</em>까지 남아요`) + todoCard({ id: 'hTodo', title: '물려줄 때 세금 보기', sub: '남은 집과 돈에 붙는 세금이에요.' });
  if (!d || d.more <= 0) return HomeUI.houseHero() || hero('집이 노후에 얼마나 도움 될까요?', '집을 줄여도', '돈이 떨어지는 나이는 같아요') + todoCard({ id: 'hTodo', title: '팔고 전세로 가면 보기', sub: '집을 줄이는 것과 견줘 봐요.' });
  { const h2 = HomeUI.houseHero(); if (h2) return h2; }   // 집 카드와 같은 판단
  const p = (x) => (Math.min(x, hz) - (nowYear() - F.by)) / (hz - (nowYear() - F.by));
  return hero('집이 노후에 얼마나 도움 될까요?', '작은 집으로 옮기면', d.age > hz ? `<em>${hz}세</em>까지 남아요` : `<em>${d.more}년 더</em> 써요`)
    + `<div class="card">${two('그대로 살면', now + '세까지', p(now), '#9AA3AF')}${two(`${d.at}세에 옮기면`, d.age > hz ? `${hz}세까지` : d.age + '세까지', p(d.age), '#2457D6')}<span class="small">그때 집값의 ${d.size}%짜리로 옮기는 셈이에요. 집을 맡기고 받는 주택연금은 뺐어요.</span></div>`
    + todoCard({ id: 'hTodo', title: '내 계획에 넣어 셈해 보기', sub: '마음에 안 들면 바로 뺄 수 있어요.' });
}
const addHome = () => isOwn && picks.home === undefined ? editEst('home') : openPick('one', 'home');   // 집을 바로 넣는 곳으로
function bindHouseTop() {
  const H = F.home, mv = tryItems.find(i => i.ok && i.id !== 'gift');
  on('hTodo', () => mv ? openHouse(mv.id) : !H.has ? addHome() : HomeUI.houseHero() ? openPart('home') : res.summary.depletionAge === null ? openHouse('leave') : !H.down || H.down.more <= 0 ? openHouse('sell') : openHouse('down'));
}
