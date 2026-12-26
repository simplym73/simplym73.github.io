/* 세금·연금 미리 준비 앱 — 「내 상황 고르기」 화면 (26.12.24)
 * 한 화면에 질문 하나, 누르기만. 계산은 scenario.js, 고른 답은 이 폰(localStorage)에만 둔다.
 */
'use strict';
const PickUI = (() => {
  const mw = (w) => Math.abs(w) >= 1e8 ? (Math.round(w / 1e6) / 100).toLocaleString('ko-KR') + '억' : Math.round(w / 1e4).toLocaleString('ko-KR') + '만';
  const h = (s) => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  let S = null;      // {base, E, P, nowYear, picks, D, f, baseRes, cur, mode, step, onChange, onClose}
  let root = null;

  const ORDER = ['stage', 'quit', 'sev', 'acct', 'np', 'basic', 'spouse', 'home', 'work', 'living', 'wage', 'spend', 'ret', 'infl', 'plan'];
  const ICON = { stage: '🧭', quit: '🗓️', sev: '💼', acct: '🏦', np: '🪙', basic: '👵', spouse: '💑', home: '🏠', work: '🧑‍🏭', living: '🍚', infl: '📈', plan: '📤', wage: '💵', spend: '🧓', ret: '🌱' };
  const TILE = { stage: '지금', quit: '그만두는 때', sev: '퇴직금', acct: '연금통장', np: '국민연금', basic: '기초연금', spouse: '배우자', home: '집', work: '퇴직 뒤 일', living: '생활비', infl: '물가(가정)', wage: '앞으로 월급(가정)', spend: '나이 들면(가정)', ret: '굴리기(가정)', plan: '연금통장 꺼내기' };
  const legName = () => (S.base.legacy && S.base.legacy.name) || '옛 개인연금';
  const retired = (a) => a.stage === 'retired' || a.stage === 'pension';
  const visible = (a) => ORDER.filter(q => q === 'quit' ? !retired(a) : q === 'wage' ? S.mode !== 'wizard' && !retired(a) && FutureUI.canWage(S.base) : q === 'np' && S.base.npName ? false : ['basic', 'spend', 'ret', 'infl'].includes(q) ? S.mode !== 'wizard' : q !== 'plan' || !!a.plan);

  // ----- 조각들 -----
  const opt = (key, val, label, a, { sub = '', off = '' } = {}) =>
    off && S.base.src !== 'sheet' ? '' : `<button class="pk-opt" ${off ? 'disabled' : ''} aria-pressed="${a[key] === val}" data-set="${key}" data-val='${JSON.stringify(val)}'><span><b>${h(label)}</b>${off || sub ? `<small>${h(off || sub)}</small>` : ''}</span><i aria-hidden="true"></i></button>`;
  const tog = (key, label, a, { sub = '', off = '' } = {}) =>
    off && S.base.src !== 'sheet' ? '' : `<button class="pk-opt" ${off ? 'disabled' : ''} role="checkbox" aria-checked="${!!a[key]}" aria-pressed="${!!a[key]}" data-set="${key}" data-val="${!a[key]}"><span><b>${h(label)}</b>${off || sub ? `<small>${h(off || sub)}</small>` : ''}</span><i class="sq" aria-hidden="true"></i></button>`;
  const step = (key, label, text, val, min, max, d = 1) =>
    `<div class="pk-step"><span>${h(label)}</span><div><button aria-label="${h(label)} 줄이기" ${val <= min ? 'disabled' : ''} data-set="${key}" data-val="${val - d}">−</button><b class="num">${h(text)}</b><button aria-label="${h(label)} 늘리기" ${val >= max ? 'disabled' : ''} data-set="${key}" data-val="${val + d}">＋</button></div></div>`;
  const slide = (key, label, val, min, max, d, fmt) =>
    `<div class="pk-slide"><div><span>${h(label)}</span><b class="num" data-out="${key}">${h(fmt(val))}</b></div><div class="pk-range"><button aria-label="${h(label)} 줄이기" data-nudge="${key}" data-d="${-d}">−</button><input type="range" aria-label="${h(label)}" data-slide="${key}" min="${min}" max="${max}" step="${d}" value="${Math.min(max, Math.max(min, val))}"><button aria-label="${h(label)} 늘리기" data-nudge="${key}" data-d="${d}">＋</button></div></div>`;
  const FMT = { living: v => '월 ' + mw(v) + '원', price: v => mw(v) + '원', deposit: v => mw(v) + '원', psBal: v => mw(v) + '원', irpBal: v => mw(v) + '원', work: v => '월 ' + mw(v) + '원', careCost: v => '한 해 ' + mw(v) + '원', infl: v => '해마다 ' + v / 10 + '%' };
  const LIM = { living: [1500000, 10000000], price: [100000000, 1500000000], deposit: [0, 1500000000], psBal: [0, 500000000], irpBal: [0, 500000000], work: [500000, 5000000], careCost: [5000000, 60000000], infl: [0, 50] };
  const seg = (key, a, items) => `<div class="pk-seg" role="group">${items.map(([v, l]) => `<button aria-pressed="${a[key] === v}" data-set="${key}" data-val='${JSON.stringify(v)}'>${h(l)}</button>`).join('')}</div>`;

  const planText = (p) => `${p.start}년부터 ${p.years}년` + (p.first === 'both' ? '' : p.first === 'irp' ? ' · 퇴직금 먼저' : ' · 연금저축 먼저');

  // ----- 질문 9장(질문 8개 + 생활비) -----
  const QS = {
    stage: (a, f, D) => ({ t: '지금 어디쯤인가요?', short: { work: '일하는 중', peak: '월급이 줄어든 때', retired: '퇴직함', pension: '연금 받는 중' }[a.stage],
      b: opt('stage', 'work', '일하는 중', a, { off: D.stage === 'work' || D.stage === 'peak' ? '' : '정년이 지났어요' })
        + opt('stage', 'peak', '월급이 줄어든 때(임금피크)', a, { off: D.stage === 'peak' ? '' : f.peakStart ? (f.nowYear < f.peakStart ? `${f.peakStart}년부터예요` : '기간이 지났어요') : '시트에 임금피크가 없어요' })
        + opt('stage', 'retired', '퇴직함', a, { sub: retired(D) ? '' : '올해 말에 그만둔 것으로 셈해요' })
        + opt('stage', 'pension', '연금 받는 중', a, { off: f.age >= 55 ? '' : `연금은 55세(${f.by + 55}년)부터예요` }) }),
    quit: (a, f, D) => ({ t: '언제 그만둘 예정인가요?', short: a.quit === D.quit ? `${a.quit}년 ${S.base.src === 'own' ? `(${a.quit - f.by}세)` : '정년'}` : `${a.quit}년 (${a.quit - f.by}세)`,
      b: `<div class="pk-big num">${a.quit}년 말 <small>${a.quit - f.by}세</small></div>`
        + step('quit', '그만두는 해', a.quit === D.quit ? (S.base.src === 'own' ? '그대로' : '정년') : `${D.quit - a.quit}년 일찍`, a.quit, f.nowYear, D.quit)
        + opt('quit', D.quit, S.base.src === 'own' ? `${D.quit - f.by}세까지 다녀요` : '정년까지 다녀요', a, { sub: S.base.src === 'own' ? '더 늦게 그만두면 「지금 숫자」에서 바꿔요' : '아직 모르면 이걸로 두세요' }),
      i: { title: '일찍 그만두면 바뀌는 것', rule: '근로자퇴직급여 보장법 제8조①(퇴직금 = 1년에 30일분 평균임금) · 국민연금법 제51조①·제63조①(가입 기간에 따라 연금이 달라짐) · 제6조·제10조', formula: '월급이 그해 말에 끝나고, 퇴직금은 그날까지의 근속과 월급으로 다시 셈해요.\n연금계좌는 그만둔 다음 해부터 꺼내요(55세·가입 5년 전이면 그 해까지 기다려요).\n국민연금은 만 60세까지 덜 내는 달만큼 줄여요. 시트 예상액은 만 60세까지 지금 월급으로 계속 낸다고 본 값이에요. 줄어든 계산은 「해마다」 탭 국민연금 줄에서 볼 수 있어요.\n그만둔 뒤에도 신청해서 보험료를 계속 내면(임의가입) 덜 줄어요. 앱은 그만둔 뒤 보험료를 안 내는 것으로 봤어요(앱 가정). 덜 내서 줄어드는 몫은 지금 돈으로 셈했어요(앱 가정).', source: '정년 뒤로 늦추는 안(정년연장)은 법이 정해지면 넣어요' } }),
    sev: (a, f, D) => ({ t: retired(a) ? '퇴직금은 어떻게 받나요?' : '퇴직금은 어떻게 받을까요?', short: a.sevType === 'none' ? '없음' : ({ irp: 'IRP로 나눠', lump: '한 번에', mix: '일부만 한 번에' }[a.sevWay]) + (a.sevType === 'dc' ? ' · DC' : ''),
      b: (a.sevType === 'none' ? '' : opt('sevWay', 'irp', '나눠 받기', a, { sub: '연금통장(IRP)으로 옮겨요. 세금을 미루고 덜 내요' }) + opt('sevWay', 'lump', '한 번에 받기', a, { sub: '받을 때 세금을 다 내요' }) + (D.sevWay === 'mix' ? opt('sevWay', 'mix', '미리 받는 몫만 한 번에, 나머지는 나눠 받기', a) : ''))
        + `<h3>회사 제도</h3>` + seg('sevType', a, [['db', '퇴직금·DB형'], ['dc', 'DC형'], ['none', '없음']]) + '<p class="small">모르면 그대로 두세요. 회사 인사 담당자가 알려 줘요.</p>'
        + (a.sevType === 'db' && f.mid && S.N.quitYear(a, f) >= f.midYear ? `<h3>${f.midYear}년에 중간정산</h3>` + seg('mid', a, [[true, '받아요'], [false, '안 받아요']]) : ''),
      i: { title: '퇴직금 받는 법', rule: '소득세법 제146조②2호(60일 안에 연금계좌로 옮기면 세금을 미룸) · 제129조①5의3(연금으로 받으면 퇴직소득세의 70·60·50%만) · 근로자퇴직급여 보장법 제8조②(중간정산)', formula: '퇴직금·DB형: 월평균임금 × 마지막 해 지급률 × 근속\nDC형: 해마다 쌓인 돈의 합(수익은 0으로 봄, 앱 가정)', source: '시트 「기본값」 퇴직금 줄' } }),
    acct: (a, f, D) => { const n = [a.acPs && '연금저축', a.acIrp && 'IRP', a.acLegacy && legName()].filter(Boolean);
      return { t: '가진 연금통장을 모두 골라요', short: (n.length ? n.join('·') : '없음') + (a.contrib !== D.contrib ? ` · 해마다 ${mw(a.contrib)}` : ''),
        b: tog('acPs', '연금저축', a) + (a.acPs ? `<div class="pk-in">${slide('psBal', '지금 잔액', a.psBal, ...LIM.psBal, 1000000, FMT.psBal)}<h3>가입한 때</h3>${seg('psOld', a, [[true, '2013년 2월까지'], [false, '그 뒤']])}</div>` : '')
          + tog('acIrp', 'IRP', a, { sub: '퇴직금을 옮길 계좌는 따로 안 골라도 돼요' }) + (a.acIrp ? `<div class="pk-in">${slide('irpBal', '지금 잔액', a.irpBal, ...LIM.irpBal, 1000000, FMT.irpBal)}</div>` : '')
          + tog('acLegacy', legName(), a, { off: D.acLegacy ? '' : '시트에 없어요', sub: S.base.src === 'own' ? '빼고 셈해 볼 수 있어요' : '2000년까지 가입, 연금으로 받으면 세금이 없어요' })
          + `<h3>일하는 동안 해마다 넣는 돈</h3>` + seg('contrib', a, [[0, '0'], [3000000, '300만'], [6000000, '600만'], [9000000, '900만']]) + '<p class="small">600만원까지는 연금저축, 넘는 300만원은 IRP에 넣어요.</p>',
        i: { title: '연금 계좌', rule: '소득세법 제59조의3①(세액공제 한도: 연금저축 600만원, IRP와 합쳐 900만원) · 시행령 제40조의2④(2013.3.1 전 가입 계좌는 한도 셈 햇수 6년차부터) · 옛 조세특례제한법 제86조②(옛 개인연금은 연금으로 받으면 소득세 없음)', formula: '꺼낼 때는 세액공제 안 받은 원금 → 퇴직금에서 온 돈 → 세액공제 받은 돈과 수익 순서로 빠져요.', source: '시트 「기본값」 연금 계좌 줄 · 연금보험은 아직 다루지 않아요' } }; },
    np: (a, f, D) => { const s = a.npShift, y = f.npBase + s, B = S.base;
      const min = (() => { let k = 0; while (k > -5 && !S.N.earlyBlock(B, f, a, k - 1)) k--; return k; })();
      const why = min > -5 ? S.N.earlyBlock(B, f, a, min - 1) : '';
      return { t: '국민연금은 언제부터 받을까요?', short: a.npState === 'none' ? '없음' : a.npState === 'now' ? '받는 중' : s === 0 ? `${y - f.by}세부터` : `${y - f.by}세부터 (${Math.abs(s)}년 ${s < 0 ? '일찍' : '늦게'})`,
        b: (a.npState === 'will' ? `<div class="pk-big num">${y}년 <small>${y - f.by}세부터</small></div>` + step('npShift', '받기 시작', s === 0 ? '제때' : `${Math.abs(s)}년 ${s < 0 ? '일찍' : '늦게'}`, s, min, 5)
            + `<p class="small">${s < 0 ? `다달이 ${-s * 6}% 줄어요.` : s > 0 ? `다달이 ${(s * 7.2).toFixed(1)}% 늘어요.` : '1년 일찍마다 6% 줄고, 1년 늦게마다 7.2% 늘어요.'}</p>` + (why ? `<p class="note warn">${-min + 1}년 일찍은 ${h(why)}</p>` : '') : '')
          + (a.npState !== 'none' && B.src === 'sheet' ? `<h3>적어 둔 금액은 어느 때 돈인가요?</h3>` + seg('npMoney', a, [['start', '처음 받는 해 금액'], ['now', '지금 돈']]) + '<p class="small">공단 앱에서 그 금액 옆에 「현재가치」라고 적혀 있으면 지금 돈이에요. 아직 확인 전이라 적게 받는 쪽으로 봤어요.</p>' : '')
          + `<h3>가입</h3>` + seg('npState', a, [['will', '받을 예정'], ...(f.age >= 60 ? [['now', '받는 중']] : []), ['none', '가입 안 함']]),
        i: { title: '국민연금 시작 시점', rule: '국민연금법 제61조②(소득이 있는 업무에 종사하면 일찍 받을 수 없음) · 제62조②(늦게) · 제63조②(일찍)', formula: `일찍 받으려면 월 소득이 가입자 평균(A값 ${mw(f.aValue)}원) 이하여야 해요. 앱은 세후 월급으로 어림해요(앱 가정).`, source: '앱 기준표 NP_EARLY · NP_DEFER · NP_A_VALUE' } }; },
    spouse: (a) => ({ t: '배우자가 있나요?', short: { work: '직장 다님', dep: '내 건강보험에 있음', regional: '건강보험료 따로 냄', none: '없음' }[a.spouse],
      b: opt('spouse', 'work', '있어요 · 직장에 다녀요', a, { sub: '은퇴 뒤 배우자 건강보험에 함께 오를 수 있어요' }) + opt('spouse', 'dep', '있어요 · 내 건강보험에 올라 있어요', a) + opt('spouse', 'regional', '있어요 · 건강보험료를 따로 내요', a) + opt('spouse', 'none', '없어요', a),
      i: { title: '배우자 건강보험에 함께 오르기(피부양자)', rule: '국민건강보험법 제5조② · 시행규칙 별표 1의2', formula: '소득이 연 2,000만원 이하이고 재산세 과세표준이 5.4억원 이하면 보험료를 따로 안 내요(5.4억~9억원이면 소득 1,000만원 이하).', source: '앱 기준표 HI_DEP_INC · HI_DEP_PROP' } }),
    home: (a, f, D) => { const H = S.base.house;
      const none = S.base.src === 'own' && D.home === 'rent' && a.home === 'rent', blank = none && S.est.includes('home') && !a.deposit;
      return { t: '집은 어떻게 되나요?', short: blank ? '안 넣음' : { own: '내 집' + (a.own === 'half' ? ' · 부부 반반' : ''), rent: a.deposit ? `전세 ${mw(a.deposit)}` : '전세·월세', plan: `살 계획 ${mw(a.price)}` + (a.own === 'half' ? ' · 부부 반반' : '') }[a.home],
        b: opt('home', 'plan', H ? `${H.year}년에 살 계획이에요` : '살 계획이에요', a, { off: H && D.home !== 'own' ? '' : '시트에 살 계획이 없어요' }) + (a.home === 'plan' && H ? `<div class="pk-in">${slide('price', '집값', a.price, ...LIM.price, 10000000, FMT.price)}</div>` : '')
          + (blank ? '<p class="note">집 이야기를 아직 안 넣어서, 집이 없는 것으로 셈하고 있어요.</p>' : '') + opt('home', 'rent', '전세·월세로 살아요', a) + (a.home === 'rent' ? `<div class="pk-in">${slide('deposit', '전세보증금', a.deposit, ...LIM.deposit, 10000000, FMT.deposit)}</div>` : '') + (none ? '<button class="pk-opt" data-act="home"><span><b>내 집이 있어요</b><small>누르면 집값을 넣는 창이 열려요</small></span><i class="go" aria-hidden="true"></i></button>' : opt('home', 'own', '이미 내 집이에요', a, { off: D.home === 'own' ? '' : '시트에는 전세로 적혀 있어요' }))
          + (a.home !== 'rent' && D.hpOn ? `<h3>주택연금</h3>` + seg('hpOn', a, [[true, '받아요'], [false, '안 받아요']]) : '')
          + (a.home !== 'rent' ? (a.spouse !== 'none' ? `<h3>집은 누구 이름인가요?</h3>` + seg('own', a, [['me', '내 이름'], ['half', '부부 반반']]) + '<p class="small">반반이면 배우자가 직장에 다니는 동안 건강보험료에 집의 절반만 들어가요.</p>' : '')
            + `<h3>세금을 매길 때 쓰는 집값은</h3>` + seg('baseRule', a, [['sheet', '처음 값'], ['60', '공시가격의 60%']]) + '<p class="small">모르면 그대로 두세요. 집 한 채는 2026년까지 집값의 43~45%로만 셈했어요. 2027년부터도 그런지는 아직 확인 전이에요. 60%를 고르면 재산세와 건강보험료가 같이 늘어요.</p>' : ''),
        i: { title: '집과 건강보험료·주택연금', rule: '국민건강보험법 시행령 제42조·별표 4(재산 점수, 1억원을 빼고 셈) · 시행규칙 제45조·별표 8(전세보증금은 30%만 재산으로 봄)', formula: '집을 가지면: 재산세 과세표준으로 셈해요. 집값을 바꾸면 이 값과 주택연금 월 금액도 같은 비율로 바꿔요(앱 가정).\n전세로 살면: 보증금 × 30% − 1억원으로 셈해요. 보증금은 그대로 두는 것으로 봤어요(앱 가정).\n월세와 전세대출은 아직 안 셈해요. 배우자 건강보험에 오를 수 있는지는 보증금과 상관없어요.', source: '시트 「기본값」 집 구입·주택연금·전세보증금 줄 · 앱 기준표 HI_RENT_EVAL · HI_PROP_DED' } }; },
    work: (a, f) => { const R = S.N.quitYear(a, f);
      return { t: '은퇴 뒤에 일할 생각이 있나요?', short: a.work ? `월 ${mw(a.work)} · ${a.workYears}년` : '안 해요',
        b: opt('work', 0, '일 안 해요', a) + `<button class="pk-opt" aria-pressed="${a.work > 0}" data-set="work" data-val="${a.work || 2000000}"><span><b>조금 일해요</b><small>직장에 다니며 세금 뗀 월급을 받아요</small></span><i aria-hidden="true"></i></button>`
          + (a.work ? `<div class="pk-in">${slide('work', '손에 쥐는 월급', a.work, ...LIM.work, 100000, FMT.work)}${step('workYears', '기간', `${a.workYears}년 (${R + a.workYears}년까지)`, a.workYears, 1, 10)}</div>
            <p class="note ok">국민연금을 받으면서 일해도 월 ${mw(f.workCut)}원까지는 연금이 안 깎여요.</p>` : ''),
        i: { title: '일하면서 연금 받기', rule: '국민연금법 제63조의2(소득이 A값보다 200만원 이상 많을 때부터 줄어듦) · 제61조②(일찍 받기는 A값 넘게 벌면 안 됨)', formula: `줄기 시작하는 선: A값 ${mw(f.aValue)}원 + 200만원 = 월 ${mw(f.workCut)}원\n일하는 동안 건강보험료는 월급에서 이미 뺀 것으로 봐요(앱 가정).`, source: '앱 기준표 NP_A_VALUE(2026년 값) · NP_WORK_CUT' } }; },
    // 꺼내기 탭에서 고른 계획(고른 때만 보임)
    plan: (a) => ({ t: '연금을 어떻게 꺼낼까요?', short: a.plan ? planText(a.plan) : '처음 계획대로',
      b: (a.plan ? `<button class="pk-opt" aria-pressed="true" disabled style="opacity:1"><span><b>${h(planText(a.plan))}</b><small>「연금」 탭에서 고른 계획이에요</small></span></button>` : '') + opt('plan', null, '처음 계획대로', a) + '<p class="small">시작하는 해, 기간, 순서는 「연금」 탭의 「꺼내는 때」에서 바꿔요.</p>' }),
    living: (a, f) => ({ t: '마지막으로, 한 달 생활비는요?', short: '월 ' + mw(a.living) + (a.care ? ' + 간병' : ''),
      b: `<div class="pk-in">${slide('living', '지금 돈으로', a.living, ...LIM.living, 100000, FMT.living)}</div>` + `<h3>부모님 부양이나 간병비</h3>` + seg('care', a, [[false, '안 넣어요'], [true, '넣어요']])
        + (a.care ? `<div class="pk-in">${step('careAge', '내 나이', `${a.careAge}세부터`, a.careAge, Math.max(f.age, 50), 95)}${step('careYears', '기간', `${a.careYears}년`, a.careYears, 1, 15)}${slide('careCost', '지금 돈으로', a.careCost, ...LIM.careCost, 1000000, FMT.careCost)}</div>` : ''),
      i: { title: '생활비', rule: '법이 정한 값이 아니에요.', assume: ['해마다 물가만큼 올라요. 부양·간병비도 같아요', '퇴직한 뒤와 75세부터는 덜 써요'], formula: '넣은 생활비 × 물가가 오른 만큼 × 줄인 비율', source: '시트 「기본값」 생활비 줄' } }),
    // 흔치 않은 사람만: 처음 묻는 차례에는 안 나옴
    basic: (a) => ({ t: '나나 배우자가 이런 연금을 받나요?', short: a.bpOut ? '안 받아요' : S.res && S.res.summary && S.res.summary.basicFrom ? `${S.res.summary.basicFrom}세부터` : '자동으로 셈함',
      b: opt('bpOut', false, '아니요', a, { sub: '기초연금을 받을 수 있는지 앱이 해마다 셈해요' }) + opt('bpOut', true, '네, 받거나 받을 거예요', a, { sub: '공무원, 군인, 사학, 별정우체국 연금이에요' }) + '<p class="small">이런 연금을 받는 사람과 그 배우자는 기초연금을 못 받아요. 한 번에 몰아서 받은 사람도 같아요.</p>',
      i: { title: '기초연금', rule: TaxPensionBasic.TEXT + ' · 법 제3조③(공무원연금 등을 받는 사람과 배우자는 제외)', formula: `${TaxPensionBasic.LAW.year}년 기준: 소득과 재산을 합쳐 혼자 월 ${mw(TaxPensionBasic.LAW.line)}원, 부부 월 ${mw(TaxPensionBasic.LAW.line * TaxPensionBasic.LAW.two)}원 이하면 받아요. 다 받으면 한 사람 월 ${TaxPensionBasic.LAW.full.toLocaleString('ko-KR')}원이에요.`, assume: [TaxPensionProjection.basicSay(S.cur ? S.cur.profile : S.base)], source: '법제처에서 26.12.26에 확인' } }),
    // 앞날 가정(future-ui.js). 처음 묻는 차례에는 안 나옴
    wage: (a) => FutureUI.step('wage', a, S), spend: (a) => FutureUI.step('spend', a, S), ret: (a) => FutureUI.step('ret', a, S),
    infl: (a, f, D) => ({ t: '물가는 해마다 얼마나 오를까요?', short: `해마다 ${a.infl / 10}%`,
      b: `<div class="pk-in">${slide('infl', '물가 오르는 비율', a.infl, ...LIM.infl, 1, FMT.infl)}</div><p class="small">아무도 모르는 값이라 가정이에요. 생활비와 국민연금이 함께 움직여요. 돈이 불어나는 비율은 그대로 둬요.</p>`,
      i: { sheet: 'infl' } }),
  };

  // ----- 결과 띠 -----
  function calc() { S.cur = S.N.apply(S.base, S.picks, S.E, S.nowYear); S.res = S.P.run(S.E, S.cur.profile); }
  function lifeBar() {
    const hz = S.base.assume.horizonAge || 100, a0 = S.f.age, b = S.baseRes.summary.depletionAge ?? hz, c = S.res.summary.depletionAge ?? hz;
    const pos = (x) => Math.max(0, Math.min(100, (x - a0) / (hz - a0) * 100)), diff = c - b;
    const col = !S.cur.changed.length || !diff ? 'var(--blueInk)' : diff > 0 ? '#0E8A6B' : '#D92D20';
    const word = S.res.summary.depletionAge === null ? `${hz}세까지 남아요` : `${c}세까지 써요`;
    const rel = !S.cur.changed.length ? '아직 바꾼 것이 없어요' : diff > 0 ? `처음보다 ${diff}년 더 써요` : diff < 0 ? `처음보다 ${-diff}년 빨리 떨어져요` : '처음과 같은 나이예요';
    return `<div class="pk-life" aria-live="polite"><div><span>모은 돈은</span><b class="num" style="color:${col}">${word}</b><small>${rel}</small></div>
      <div class="pk-bar" role="img" aria-label="${a0}세부터 ${hz}세까지 가운데 ${word}"><i style="width:${pos(c)}%;background:${col}"></i>${S.cur.changed.length ? `<u style="left:${pos(b)}%"></u>` : ''}</div>
      <div class="pk-ax"><span>지금 ${a0}세</span>${S.cur.changed.length ? `<span class="mk">▲ 처음 ${S.baseRes.summary.depletionAge === null ? hz + '세까지 남음' : b + '세'}</span>` : ''}<span>${hz}세</span></div></div>`;
  }

  // ----- 그리기 -----
  function draw(keepScroll) {
    const a = S.cur.answers, sc = root.querySelector('.pk-body'), top = sc ? sc.scrollTop : 0, list = visible(a);
    if (S.mode === 'hub') {
      root.innerHTML = `<div class="pk-head"><button class="pk-x" data-act="close" aria-label="닫기">✕</button><b>${S.base.src === 'own' || S.sheet ? '숫자 고치기' : '내 상황'}</b><span></span></div>
        <div class="pk-body">${S.base.src === 'own' || S.sheet ? mineSeg(false) + `<p class="small">「만약에」를 눌러 보는 곳이에요. ${S.sheet ? '시트' : '넣은 숫자'}는 그대로 있어요.</p>` : ''}${lifeBar()}<div class="pk-grid">${list.map(q => { const s = QS[q](a, S.f, S.D), on = S.cur.changed.includes(q);
          return `<button class="pk-tile${on ? ' on' : ''}" data-go="${q}"><span aria-hidden="true">${ICON[q]}</span><small>${TILE[q]}${on ? ' · 바꿈' : S.est.includes(q === 'acct' ? 'ps' : q) ? ' · 어림' : ''}</small><b>${h(s.short)}</b></button>`; }).join('')}</div>
        <p class="small">바꾼 값은 이 폰에서만 보여요. 시트는 그대로예요. 나이는 가정(물가 해마다 ${a.infl / 10}%, 돈이 불어나는 비율 ${Math.round(S.cur.profile.assume.returnRate * 1000) / 10}%)을 넣어 셈했어요.</p>
        ${S.cur.changed.length ? `<button class="chip" data-act="reset">처음 값으로 되돌리기</button>` : ''}</div>
        <div class="pk-foot"><button class="primary" data-act="close"><span>결과 보기</span><span aria-hidden="true">›</span></button></div>`;
    } else {
      const q = S.step, i = list.indexOf(q), s = QS[q](a, S.f, S.D), wiz = S.mode === 'wizard', on = S.cur.changed.includes(q);
      const notes = S.cur.notes.filter(n => n.q === q || (q === 'stage' && n.q === 'quit'));
      root.innerHTML = `<div class="pk-head"><button class="pk-x" data-act="back" aria-label="${wiz && i === 0 ? '닫기' : '뒤로'}">${wiz && i === 0 ? '✕' : '‹'}</button><b>${wiz ? `${i + 1} / ${list.length}` : TILE[q]}</b><button class="pk-x" data-act="info" aria-label="규정과 계산 보기" ${s.i ? '' : 'hidden'}>ⓘ</button></div>
        ${wiz ? `<div class="pk-prog"><i style="width:${(i + 1) / list.length * 100}%"></i></div>` : ''}
        <div class="pk-body"><h2 tabindex="-1">${h(s.t)}</h2><p class="small pk-src">${on ? '내가 바꾼 답이에요.' : S.srcWord === '시트' ? '내 시트에 적힌 답이에요. 맞으면 아래 단추를 눌러요.' : S.srcWord === '내가 넣은 숫자' ? '내가 넣은 숫자와 어림한 값이에요. 바꿔 보면 결과가 달라져요.' : '가짜 답이 골라져 있어요. 내 상황으로 바꿔요.'}${on ? ` <button data-act="undo">처음 값으로</button>` : ''}</p>
          ${s.b}${notes.map(n => `<p class="note warn">${h(n.text)}</p>`).join('')}</div>
        <div class="pk-foot">${lifeBar()}<button class="primary" data-act="next"><span>${!wiz ? '다 골랐어요' : i === list.length - 1 ? '결과 보기' : on ? '다음' : '맞아요'}</span><span aria-hidden="true">›</span></button></div>`;
    }
    const sc2 = root.querySelector('.pk-body'); if (keepScroll && sc2) sc2.scrollTop = top;
  }
  function set(key, val) {
    const D = S.D;
    if (val === D[key]) delete S.picks[key]; else S.picks[key] = val;
    if (key === 'psOld' && val === D.psOld) delete S.picks.psOld;
    calc(); S.onChange(S.picks, S.cur, S.res);
  }
  function undo(q) { for (const k of Object.keys(S.picks)) if (S.N.GROUP[k] === q) delete S.picks[k]; calc(); S.onChange(S.picks, S.cur, S.res); }

  function click(e) {
    const b = e.target.closest('button'); if (!b || b.disabled) return;
    const d = b.dataset;
    if (d.set) { set(d.set, JSON.parse(d.val)); draw(true); return; }
    if (d.nudge) { const k = d.nudge, [lo, hi] = LIM[k], v = Math.max(lo, Math.min(hi, Math.round((S.cur.answers[k] + Number(d.d)) / Math.abs(d.d)) * Math.abs(d.d))); set(k, v); draw(true); return; }
    if (d.go) { S.mode = 'one'; S.step = d.go; draw(); return; }
    const list = visible(S.cur.answers), i = list.indexOf(S.step);
    if (d.act === 'next') { if (S.mode === 'one' && S.direct) close(); else if (S.mode === 'one') { S.mode = 'hub'; draw(); } else if (i === list.length - 1) close(); else { S.step = list[i + 1]; draw(); } }
    else if (d.act === 'mine' || d.act === 'home') { const f = d.act === 'mine' ? S.onMine : S.onHome; hide(); f(); }
    else if (d.act === 'back') { if (S.mode === 'one' && S.direct) close(); else if (S.mode === 'one') { S.mode = 'hub'; draw(); } else if (i === 0) close(); else { S.step = list[i - 1]; draw(); } }
    else if (d.act === 'undo') { undo(S.step); draw(true); }
    else if (d.act === 'reset') { S.picks = {}; calc(); S.onChange(S.picks, S.cur, S.res); draw(); }
    else if (d.act === 'info') { const s = QS[S.step](S.cur.answers, S.f, S.D); if (s.i) S.onInfo(s.i); }
    else if (d.act === 'close') close();
  }
  function input(e) {
    const k = e.target.dataset && e.target.dataset.slide; if (!k) return;
    set(k, Number(e.target.value));
    const out = root.querySelector(`[data-out="${k}"]`); if (out) out.textContent = FMT[k](S.cur.answers[k]);
    const foot = root.querySelector('.pk-foot .pk-life'); if (foot) foot.outerHTML = lifeBar();
  }
  function hide() { S.open = false; root.classList.add('hidden'); document.body.style.overflow = ''; S.onClose(S.cur, S.res); }
  const close = () => hide();
  // 뒤로 가기(back.js)가 세는 겹 수와 한 겹 닫기
  const depth = () => S.mode === 'hub' ? 1 : S.mode === 'one' ? (S.direct ? 1 : 2) : visible(S.cur.answers).indexOf(S.step) + 1;
  const back = () => { const b = root.querySelector('[data-act=back],[data-act=close]'); if (b) b.click(); };

  // base: 시트에서 온 입력, picks: 저장된 답, mode: 'hub'(모두 보기) | 'wizard'(처음 한 번)
  function open(o) {
    root = document.getElementById('pick');
    S = { est: [], step: 'stage', ...o, picks: { ...o.picks }, open: true };
    S.D = S.N.defaults(S.base, S.E, S.nowYear); S.f = S.N.facts(S.base, S.E, S.nowYear); S.baseRes = S.P.run(S.E, S.N.apply(S.base, {}, S.E, S.nowYear).profile);
    calc(); draw();
    root.onclick = click; root.oninput = input; root.onchange = (e) => { if (e.target.dataset.slide) draw(true); };
    root.classList.remove('hidden'); document.body.style.overflow = 'hidden';
  }
  const label = (q, base, E, N, nowYear, cur) => { S = S || {}; const keep = { ...S }; S = { est: [], ...S, base, N }; const t = QS[q](cur.answers, N.facts(base, E, nowYear), N.defaults(base, E, nowYear)).short; S = keep; return `${TILE[q]} ${t}`; };
  return { open, label, planText, ORDER, depth, back };
})();
