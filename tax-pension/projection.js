/* 세금·연금 미리 준비 앱 — 해마다 표·두 안 비교 v0.3 (26.12.24: 국민연금을 해마다 물가만큼 올림, 숫자마다 「가정」을 따로 적음)
 * 입력(profile)은 사람 숫자, 세율·요율은 engine(숫자 표)에서만 읽는다.
 * 「앱 가정」은 profile.assume 에 모아 두고 화면에 그대로 표시한다.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./numbers-read.js'));
  else root.TaxPensionProjection = factory(root.TaxPensionNumbers);
})(typeof self !== 'undefined' ? self : this, function (NUM) {
  'use strict';
  const PA = NUM.n('PEN_OPEN_AGE'), OLD_END = NUM.ymd('PEN_OLD_DATE'), IRP_Y = NUM.n('RG_IRP_YEARS'), IRP_STEP = NUM.row('PEN_DEFER_RT', 1).hi || 10, HALF = NUM.n('AS_IRP_LATE'), LATE = NUM.row('AS_LESS', 2).lo, FMV = NUM.n('PT_FMV');   // 연금통장을 꺼낼 수 있는 나이, 옛 규칙을 쓰는 가입일 끝, 퇴직금을 나눠 꺼내는 햇수, 더 덜 쓰기 시작하는 나이, 공시가격에 곱하는 비율
  const manw = (w) => (w / 10000).toLocaleString('ko-KR') + '만원';

  const houseLib = () => typeof module === 'object' && module.exports ? require('./house-plan.js') : self.TaxPensionHouse;   // 집 세금 셈
  const addLib = () => typeof module === 'object' && module.exports ? require('./add-income.js') : self.AddIncome;   // 주택연금·실업급여 셈
  const occLib = () => typeof module === 'object' && module.exports ? require('./occ.js') : self.Occ;   // 공무원·사학·군인연금
  const moreLib = () => typeof module === 'object' && module.exports ? require('./np-more.js') : self.NpMore;   // 국민연금 더 내기, 한 사람이 먼저 떠난 뒤
  const taxLib = () => typeof module === 'object' && module.exports ? require('./tax-year.js') : self.TaxYear;   // 다른 소득까지 합친 한 해 세금
  const basicLib = () => typeof module === 'object' && module.exports ? require('./basic.js') : self.TaxPensionBasic;   // 기초연금
  const allLib = () => typeof module === 'object' && module.exports ? require('./all-numbers.js') : self.AllNumbers;   // 「내 숫자」에서 더한 돈
  const estLib = () => typeof module === 'object' && module.exports ? require('./estate.js') : self.Estate;   // 집을 한 채씩, 땅·상가·주식을 하나씩
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const yearOf = (d) => Number(String(d).slice(0, 4));
  // 해마다 표 「숫자 근거」 팝업용 글(그해 숫자로 만든다. 사람 숫자는 코드에 적지 않음)
  let quiet = false;                      // 꺼내는 계획을 수백 번 셈할 때는 근거 글을 만들지 않음(숫자는 같음)
  const won = (n) => quiet ? '' : Number.isFinite(n) ? Math.round(n).toLocaleString('ko-KR') + '원' : '없음';
  const pct = (r) => (Math.round(r * 10000) / 100) + '%';
  const lawsOf = (...ls) => quiet ? '' : [...new Set(ls.flat(Infinity).filter(Boolean).map(u => u.law).filter(Boolean))].join(' · ');
  const idsOf = (...ls) => quiet ? '' : [...new Set(ls.flat(Infinity).filter(Boolean).map(u => u.id))].join(', ');
  const SHEET = '정본 시트 「우리집 재무 기본값」';
  const basisSrc = (...ls) => { const ids = idsOf(...ls); return ids ? '앱 기준표(축 사전 「2-1 계산값」) ' + ids : SHEET; };

  // ---------- 가정: 법이나 넣은 숫자가 아니라 앱이 앞날을 이렇게 본다고 정한 것 ----------
  // 숫자 근거 팝업의 「가정」 칸(why.assume)과 설정의 가정 목록이 모두 이 함수 하나를 읽어 서로 어긋나지 않게 한다.
  const futLib = () => typeof module === 'object' && module.exports ? require('./future.js') : self.TaxPensionFuture;
  function assumptions(p) {
    const A = p.assume, i = pct(A.inflation || 0), ret = pct(A.returnRate), own = p.src === 'own';
    const f1 = A.dropAfterRetireFactor ?? (1 - A.dropAfterRetire), f2 = A.dropAfter75Factor ?? (1 - A.dropAfter75), less = (f) => Math.round((1 - f) * 100) + '%';
    const o = {
      infl: `물가는 해마다 ${i}씩 올라요`,
      ret: `모아 둔 돈과 연금통장은 해마다 ${ret}씩 불어나요${A.returnNet ? '(세금 뗀 뒤)' : ''}`,
      law: '세율과 기준 금액은 이미 정해진 법까지만 넣고, 그 뒤로는 그대로 간다고 봐요',
      living: `생활비는 물가만큼 오르고, ${f1 === 1 && f2 === 1 ? '그만둔 뒤에도 지금만큼 써요' : f1 === f2 ? `그만둔 뒤에는 지금의 ${Math.round(f1 * 100)}%를 써요` : `퇴직한 뒤에는 지금의 ${Math.round(f1 * 100)}%, ${LATE}세부터는 ${Math.round(f2 * 100)}%를 써요`}`,
      wage: (p.wageIndexed ? futLib().wageSay(p) : '월급은 적어 둔 금액 그대로예요. 해마다 오르는 몫은 안 넣었어요') + (p.wageSet ? '. 바뀐다고 넣은 해부터는 넣은 월급으로 셈하고, 퇴직금은 그대로 뒀어요' : ''),
      wageNet: '월급은 세금과 보험료를 뗀 뒤 금액이라 세금을 다시 안 빼요',
      occ: p.occ ? occSay(p) : '',
      np: p.np && p.np.baseYear ? `${p.npName || '국민연금'} 월액은 ${p.np.baseYear}년 돈으로 본 값이라, ` + (p.np.realGrow ? `제때 받는 나이까지는 해마다 물가보다 ${pct(p.np.realGrow)}p 더 올리고(사람들의 평균 월급을 따라가요), 그 뒤로는 늦게 받아도 물가만큼 올려요` : '그해부터 해마다 물가만큼 올려요') : '국민연금 월액은 처음 받는 해의 금액으로 보고, 다음 해부터 해마다 물가만큼 올려요. 적힌 금액이 지금 돈 기준이면 실제로는 더 많아요',
      npNet: '국민연금 월액은 세금을 뗀 뒤 금액이라 세금을 다시 안 빼요',
      npShare: `받는 국민연금 가운데 세금을 매기는 몫은 ${pct((p.np && p.np.taxableShare) ?? 1)}예요`,
      person: `세금을 셈할 때 나 한 사람 몫 ${manw(NUM.n('TX_PERSON'))}, ${NUM.row('TX_OLD').lo}세부터 ${manw(NUM.n('TX_OLD'))}을 더 빼요. ${hasSpouse(p) ? p.spouse === 'dep' || p.spouse === 'work' ? '배우자는 월급이 없고 연금이 적은 해에만 같은 금액을 빼요. ' : '배우자 몫은 다른 소득이 있을 수 있어 안 뺐어요. ' : ''}자녀나 부모님 몫은 안 넣었어요`,
      fin: `모아 둔 돈이 불어난 몫은 모두 이자·배당이고 내 이름으로 받아요. 한 해 ${NUM.row('FIN_COMP_LINE').base / 1e7}천만원을 넘으면 연금이나 버는 돈과 합쳐 더 내는 세금까지 넣어요${hasSpouse(p) ? '. 부부가 나눠 두면 덜 낼 수 있어요' : ''}`,
      npCut: `일하면서 국민연금을 받으면, 버는 돈이 가입자 평균보다 월 ${NUM.T.npCut}원 넘게 많은 해에 연금이 깎여요. 가입자 평균은 ${p.np && p.np.realGrow ? `물가보다 해마다 ${pct(p.np.realGrow)}p 더` : '물가만큼'} 올라요`,
      merge: `같은 해에 버는 돈은 ${p.future && p.future.job === 'self' ? '가게에서 남은 돈을 그대로 소득으로' : '손에 쥐는 월급으로 세금 떼기 전 금액을 어림해서'} 연금과 합쳤어요`,
      alone: p.alone ? `${p.alone.who === 'me' ? '내' : '배우자'}가 ${p.alone.year}년에 먼저 떠난 것으로 보고, 그해부터 생활비를 ${pct(p.alone.living)}만 써요. 떠난 사람의 연금통장과 모아 둔 돈은 남은 사람이 그대로 이어받고, 상속세와 장례비는 안 넣었어요. 유족연금은 떠난 사람의 국민연금으로 셈했어요` : '',
      kid: '자녀가 직장에 다니고, 나와 배우자가 모두 소득과 재산 기준 안에 있는 해에만 자녀 건강보험에 올라요. 배우자의 다른 소득은 없는 것으로 봐요',
      spread: '연금통장은 해마다 비슷하게 나눠 꺼내요',
      credit: '낸 세금보다 많이 돌려받을 수는 없어요. 낸 세금은 월급으로 어림했고, 카드나 병원비 같은 다른 공제는 안 넣었어요',
      contrib: '연금통장에는 계획대로 해마다 넣어요',
      sev: '퇴직금은 적힌 금액이나 지금 월급으로 어림한 값이고, 실제로는 그만둘 때 월급으로 정해져요',
      spSev: p.retire && p.retire.sp ? `배우자 퇴직금은 ${p.retire.sp.years ? `지금 월급으로 어림했고, ${yearOf(p.retire.sp.date)}년까지 다닌 햇수를 곱했어요` : '넣은 금액 그대로 받아요'}` : '',
      estate: p.estate ? estLib().saysOf(p).join('. ') : '',
      big: '큰돈은 적어 둔 해에 적어 둔 금액 그대로 나가요. 물가만큼 올리지 않아요',
      housing: p.housing && (p.housing.made || p.housing.moved) ? `주택연금은 한국주택금융공사가 ${NUM.row('HB_PAY').from.slice(2, 4)}년에 정한 표로 셈했고, 집값은 받기 시작할 때까지 물가만큼 올라요. 처음 정한 월 금액이 평생 그대로이고 세금은 없어요${hasSpouse(p) && !p.spouseBirth ? '. 배우자는 나와 같은 나이로 봤어요' : ''}` : '주택연금은 처음 정한 월 금액이 평생 그대로예요. 세금은 없어요',
      legacy: own ? '연금보험은 넣은 금액 그대로 받아요. 물가가 올라도 안 바뀌고, 10년 넘게 유지해서 세금이 없는 것으로 봐요' : '옛 개인연금은 계약대로 받고 세금이 없어요',
      other: p.other ? otherSay(p) : '',
      spouseNp: p.spouseNp ? spouseNpSay(p) : '',
      extra: (p.extraIncome || []).some(x => x.calc) ? '실업급여는 정해진 날수를 모두 받고, 하루 금액의 상한과 하한은 물가만큼 올라요. 세금은 없어요' : '실업급여 같은 돈은 세금이 없어요',
      prop: `집에 매기는 세금의 기준값은 해마다 ${(p.propertyBaseByYear || []).some(x => x.growth > 0) ? '물가만큼 올라요' : '그대로예요'}`,
      house: `집은 한 채이고 직접 살아요. 집 한 채의 낮은 재산세율은 ${houseLib().H.pt.lowTo}년까지고, 그 뒤는 안 정해져서 보통 세율로 봤어요`,
      spouse: p.spouseInsuredUntil ? `배우자가 ${p.spouseInsuredUntil}년까지 직장 건강보험에 들어 있어요` : p.spouseInsured ? '배우자가 계속 직장 건강보험에 들어 있어요' : '배우자 직장 건강보험에 함께 못 올라요',
      work: '일하는 동안 건강보험료는 월급에서 이미 빠졌어요',
      spouseWage: p.spouseWage ? `배우자 월급은 ${p.spouseWage.until}년까지 받고 해마다 물가만큼 올라요${p.future && p.future.job === 'work' ? '(나이에 따라 달라지는 몫은 안 넣었어요)' : ''}. 세금과 보험료를 뗀 돈이에요${p.retire && p.retire.sp ? '' : '. 배우자의 퇴직금은 안 넣었어요'}` : '',
      dep: p.src === 'own' && p.deposit ? `내가 낸 ${p.rentPay ? '월세 ' : ''}보증금은 묶인 돈이라 생활비로 안 써요. ${(p.depositByYear || []).some(s => s.back) ? '줄이거나 돌려받는 해에만 모아 둔 돈에 더해요. ' : ''}금액은 지금 그대로이고, 기초연금과 지역 건강보험료를 셈할 때는 재산으로 봐요` : '',
      ending: p.ending ? `생활비 말고 다달이 나가는 돈으로 넣은 월 ${Math.round(p.ending.monthly / 1e4)}만원은 ${p.ending.until}년까지 같은 금액이 나가요` : '',
      horizon: `${A.horizonAge || 100}세까지 산다고 보고 셈해요`,
      basic: p.basic === false ? '' : basicSay(p),
      flowIn: (p.flows || []).some(f => f.in) ? `「내 숫자」에서 더한 받는 돈(${[...new Set(p.flows.filter(f => f.in).map(f => f.name))].join(', ')})에는 세금과 건강보험료가 없는 것으로 봤어요` : '',
      flowOut: (p.flows || []).some(f => !f.in) ? `「내 숫자」에서 더한 나갈 돈(${[...new Set(p.flows.filter(f => !f.in).map(f => f.name))].join(', ')})은 적은 해에 적은 금액이 나가요.${p.flows.some(f => !f.in && f.base) ? ' 물가만큼 올린다고 고른 것만 해마다 올려요.' : ''}${p.flows.some(f => f.k === 'care') ? ' 간병비로 돌려받는 세금은 안 넣었어요' : ''}` : '',
    };
    return o;
  }

  // 기초연금: 배우자가 있는지, 화면에 적는 가정
  const hasSpouse = (p) => p.spouse ? p.spouse !== 'none' : !!(p.spouseNp || p.spouseInsuredUntil || p.spouseInsured || p.spouseWage);
  const AREA = { big: '큰 도시', mid: '중간 크기 도시', small: '군' };
  function basicSay(p) {
    if (p.basicOut) return '공무원연금 같은 연금을 받는 집이라 기초연금은 안 넣었어요';
    const g = p.basicGrow ?? basicLib().GROW.line;
    return `기초연금은 ${basicLib().LAW.age}세부터 해마다 소득과 재산을 다시 보고, 받을 수 있는 해에만 넣어요. 금액은 물가만큼, 받을 수 있는 기준은 ${g ? `물가보다 해마다 ${pct(g)}p 더` : '물가만큼'} 올라요. ` + (hasSpouse(p) ? p.spouseBirth ? `배우자는 ${yearOf(p.spouseBirth)}년생이라 ${yearOf(p.spouseBirth) + basicLib().LAW.age}년부터 따로 봐요. ` : '배우자는 나와 같은 나이로 봐요. ' : '') + `사는 곳은 ${AREA[p.basicArea || 'mid']}로, 남은 대출과 비싼 차는 없는 것으로 봐요`;
  }

  // 살지 않는 집·땅·상가(직접 넣은 사람만): 값은 물가만큼 오르고, 세금 기준값은 공시가격에 FMV를 곱한 값으로 봄
  const SELL_CUT = NUM.n('AS_OT_SELL'), RENT_CUT = NUM.n('AS_OT_RENT');   // 앱 가정: 팔 때 세금과 비용, 월세에서 빠지는 세금과 고치는 돈
  function otherSay(p) {
    const o = p.other;
    return `살지 않는 집·땅·상가의 값은 해마다 물가만큼 올라요. ${o.sell ? `${o.sell}년에 팔고, 세금과 비용으로 판 값의 ${pct(SELL_CUT)}를 빼요. 실제 세금은 산 값과 가진 집 수에 따라 크게 달라요` : '팔지 않고 계속 가져요'}${o.rent ? `. 월세는 물가만큼 오르고, 세금과 고치는 돈으로 ${pct(RENT_CUT)}를 빼요` : ''}`;
  }
  // 월세 줄과 월세 세금 근거 글
  function rentLines(p, y, g) { const up = Math.pow(1 + g, y - (p.startYear || y)); return [...p.estate.houses.filter(h => h.rent && h.use === 'wolse' && !(h.move && y >= h.move)), ...p.estate.others.filter(x => x.rent)].filter(x => !x.sell || y <= x.sell).map(x => `${x.name}: 월 ${won(x.rent * up)} × 12개월`).join('\n'); }
  function rentTaxLine(r, who) { const w = who ? who + ': ' : ''; return [r.rt ? `${w}집 월세 ${won(r.rt)} → ${r.sep !== null ? `따로 내면 ${won(r.sep)}, ` : ''}다른 소득과 합치면 ${won(r.all)} → ${r.pick === 'sep' ? '따로 내기' : '합쳐 내기'}` : '', r.shop ? `${w}상가 월세 ${won(r.shop)} → 다른 소득과 합쳐 ${won(r.shopTax)}` : ''].filter(Boolean).join('\n'); }
  // 공무원·사학·군인연금: 가정 한 줄
  function occSay(p) { const l = [p.occ.me, p.occ.sp].filter(o => o && o.monthly); if (!l.length) return '';
    return `공무원·사학·군인연금은 ${l.some(o => o.guess) ? '지금 월급과 다닌 햇수로 어림했고, ' : '넣은 금액을 지금 돈으로 보고, '}받기 시작한 뒤에는 해마다 물가만큼 올려요. ${p.np && p.np.realGrow ? `받기 전에는 물가보다 해마다 ${pct(p.np.realGrow)}p 더 올려요. ` : ''}들어간 해의 한가운데 들어가고 그만두는 해의 끝까지 다닌 것으로 봐요. 다른 일로 돈을 벌면 깎일 수 있는데, 기준 금액을 아직 확인하지 못해서 안 넣었어요`; }
  const spLate = (p) => p.spouseBirth ? '배우자가 받을 나이가 되면 받기 시작해요' : '나와 같은 나이에 받기 시작해요';
  const spouseNpSay = (p) => p.spouseNp.guess ? `배우자 국민연금은 지금 월급으로 ${NUM.n('RG_SP_YEARS')}년 동안 보험료를 낸 것으로 어림했고, ${spLate(p)}` : p.spouseNp.baseYear ? `배우자 국민연금은 지금 돈으로 본 값이라 내 국민연금과 같은 비율로 올리고, ${spLate(p)}` : '배우자 국민연금도 처음 받는 해의 금액에서 해마다 물가만큼 올려요';

  // 잔액 기준일이 든 첫해는 기준일 다음 날부터 12월 31일까지만 셈한다(그 앞의 소득·지출은 잔액에 이미 들어 있음).
  // 기준일이 12월 31일이면 다음 해 1월 1일부터 한 해를 다 셈한다.
  function partOf(p) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(p.asOf || '');
    if (!m) return null;
    const y = Number(m[1]), days = Math.round((Date.UTC(y, 11, 31) - Date.UTC(y, Number(m[2]) - 1, Number(m[3]))) / 864e5), total = Math.round((Date.UTC(y + 1, 0, 1) - Date.UTC(y, 0, 1)) / 864e5);
    if (days <= 0) return { startYear: y + 1, part: null };
    const n = new Date(Date.UTC(y, Number(m[2]) - 1, Number(m[3]) + 1));
    return { startYear: y, part: { days, total, f: days / total, month: n.getUTCMonth() + 1, day: n.getUTCDate() } };
  }

  function run(E, profileIn, opt) {
    quiet = !!(opt && opt.quiet);
    try { return runAll(E, profileIn); } finally { quiet = false; }
  }
  function runAll(E, profileIn) {
    const p = clone(profileIn);
    const A = p.assume;                       // 앱 가정
    const infl = A.inflation || 0, AS = quiet ? {} : assumptions(p), asm = (...ks) => quiet ? [] : [...new Set(ks.filter(Boolean))].map(k => AS[k]);
    const birthYear = yearOf(p.birth);
    const base = partOf(p), startYear = base ? base.startYear : p.startYear || 2026;
    const livingBase = p.livingBaseYear || startYear;   // 생활비 금액이 어느 해 물가인지(시작 해가 바뀌어도 그대로)
    const endYear = birthYear + (A.horizonAge || 100);
    const retireYear = yearOf(p.retire.final.date);
    const notes = [];

    // 국민연금 시작 해와 금액 (제61조·제62조·제63조)
    const npAge = E.npStartAge(birthYear, `${Math.max(birthYear + 60, 2008)}-01-01`).age;
    const early = p.np.earlyMonths || 0, defer = p.np.deferMonths || 0;
    const npBaseYear = birthYear + npAge;
    const npStartYear = p.np.forceStart || npBaseYear + Math.round((defer - early) / 12);
    const npShift = (defer - early) % 12 === 0, npFirstMonths = npShift ? 12 - ((p.np.startMonth || 1) - 1) : 12;     // 시작 해에 받는 달 수(몇 해 일찍·늦게 받아도 받기 시작하는 달은 같음)
    const npRatio = E.npTimingRatio({ monthsEarly: early, monthsDeferred: defer, date: `${npStartYear}-01-01` }).ratio;
    // 해마다 1월에 전년도 물가만큼 조정(제51조②③, 공포·시행 2019.1.15). 받기를 미룬 동안에도 물가만큼 조정(제62조②)
    // 월액이 어느 해 돈인지: 적혀 있으면 그해(np.baseYear), 없으면 제때 받기 시작하는 해의 금액으로 봄(앱 가정)
    const npRef = p.np.baseYear || p.np.forceStart || npBaseYear;
    // 받을 나이가 될 때까지는 가입자 평균 월급을 따라 다시 셈함(제51조①) → 물가보다 더 오르는 몫. 직접 넣은 사람만(future.js), 미룬 동안에는 물가만큼
    const npUp = p.np.baseYear && p.np.realGrow ? Math.max(0, Math.min(npBaseYear, npStartYear) - npRef) : 0, npReal = Math.pow(1 + (p.np.realGrow || 0), npUp);
    // 받을 나이가 된 사람이 몇 해 미루는 것(제62조): 미루는 해에는 0원, 끝난 다음 해부터 미룬 달만큼 더함. np.hold: {from: 미루기 시작하는 해, years}
    const hold = p.np.hold && p.np.hold.years > 0 && p.np.monthlyAtStart > 0 ? p.np.hold : null, holdTo = hold ? hold.from + hold.years : 0, npHeld = (y) => !!hold && y >= hold.from && y < holdTo;
    const holdUp = hold ? E.npTimingRatio({ monthsDeferred: hold.years * 12, date: `${holdTo}-01-01` }) : { ratio: 1, used: [] }, npMore = (y) => hold && y >= holdTo ? holdUp.ratio : 1;
    const npMonthAt = (y) => Math.round(p.np.monthlyAtStart * npRatio * Math.pow(1 + infl, y - npRef) * npReal * npMore(y));
    const npMonthly = npMonthAt(npStartYear), npAnnual = npMonthly * 12;
    const spUp = p.spouseNp && p.spouseNp.baseYear && p.np.realGrow ? Math.max(0, p.spouseNp.startYear - p.spouseNp.baseYear) : 0, spRef = p.spouseNp ? p.spouseNp.baseYear || p.spouseNp.startYear : 0;
    const spouseNpAt = (y) => Math.round(p.spouseNp.monthly * Math.pow(1 + infl, y - spRef) * Math.pow(1 + (p.np.realGrow || 0), spUp));
    const TX = taxLib(), CUT_Y = NUM.n('NP_CUT_YEARS'), aRow = E.pick('NP_A_VALUE', `${startYear}-12-31`).rows[0], aAt = (y) => aRow.rate * Math.pow((1 + infl) * (1 + (p.np.realGrow || 0)), Math.max(0, y - yearOf(aRow.from)));   // 가입자 평균 월급(A값)의 앞날
    const NP_CPI = '국민연금법 제51조②③(해마다 1월에 전년도 전국소비자물가변동률만큼 조정, 공포·시행 19.01.15)' + (defer ? ' · 제62조②(미룬 동안에도 조정)' : '');
    const npUsed = [E.npStartAge(birthYear, `${Math.max(birthYear + 60, 2008)}-01-01`).used,
      E.npTimingRatio({ monthsEarly: early, monthsDeferred: defer, date: `${npStartYear}-01-01` }).used, ...(hold ? [holdUp.used] : [])];

    // 한도 셈 햇수(연금수령연차): 처음 꺼낼 수 있게 된 해가 1년차, 2013.3.1 전 가입 계좌는 6년차(시행령 제40조의2④)
    const y55 = birthYear + PA;
    const limitYearOf = (a, year) => {
      if (a.old2013 || (a.openDate && a.openDate <= OLD_END)) return E.pick('PEN_LIMIT_Y1', `${year}-01-01`).rows[0].rate + (year - y55);
      const first = a.eligibleYear || (a.openDate ? Math.max(y55, yearOf(a.openDate) + 5) : null);
      return first ? year - first + 1 : (a.limitYear0 || 1) + (year - a.startYear);
    };

    // 연금계좌: 세 덩어리(세액공제 안 받은 원금 → 퇴직금에서 온 돈 → 세액공제 받은 돈과 수익)
    const accounts = (p.accounts || []).map(a => ({ ...a, nonCredited: a.nonCredited || 0, deferred: 0,
      credited: a.balance - (a.nonCredited || 0), deferredRetTax: 0, deferredRetIncome: 1, paidYears: 0 }));

    let assets = p.assets;
    // 기초연금: 국민연금 가운데 모두에게 고르게 나눠 주는 몫(A급여)은 가입자 평균 월급 ÷ (평균 월급 + 내 월급)으로 어림. 주택연금으로 받은 돈은 빚으로 쌓임
    const BP = p.basic === false || p.basicOut ? null : basicLib(), two = hasSpouse(p), aShare = !BP ? 0 : (() => { const x = E.npShortfall({ months: 1, fullPay: (p.retire && p.retire.avgMonthly) || 0, date: `${startYear}-12-31` }); return (p.future && p.future.job === 'done') || !(p.retire && p.retire.avgMonthly) ? 0.5 : x.aValue / (x.aValue + x.full); })();
    let hpDebt = 0;
    const rows = [];
    const retireEvents = {};
    for (const key of ['mid', 'final', 'sp']) {
      const ev = p.retire[key];
      if (!ev || !ev.amount || (key === 'sp' && p.alone && p.alone.who === 'sp' && p.alone.year <= yearOf(ev.date))) continue;
      const t = E.retirementTax({ income: ev.amount, startDate: ev.start, endDate: ev.date });
      const y = ev.payYear || yearOf(ev.date);
      (retireEvents[y] = retireEvents[y] || []).push({ key, ev, t });
    }
    // 그해 넣은 돈으로 다음 해 2월에 돌려받는 세금(한 해에 넣은 돈 전체 기준)
    const contribOf = (c, y) => !c || y < c.from || y > c.to ? 0 : (c.byYear && c.byYear[y] != null) ? c.byYear[y] : c.annual;
    const paidOf = (c, y) => c && c.paid && c.paid.year === y ? c.paid.amount : 0;   // 잔액 기준일까지 이미 넣은 돈
    const refundOf = (y) => {
      const d = `${y}-12-31`, parts = [], ok = {}, rm = TX.room(E, p, y); let refund = 0, creditedUsed = 0, used = [], left = rm.won;   // left: 그해 아직 남은 소득세(이보다 많이는 못 돌려받음)
      for (const a of [...accounts].sort((x, z) => (x.id === 'irp') - (z.id === 'irp'))) {
        const amt = Math.max(contribOf(a.contrib, y), paidOf(a.contrib, y));
        if (!amt) continue;
        const caps = E.pick('PEN_CREDIT_CAP', d).rows, capAll = caps.find(r => r.name.includes('합산')).rate;
        const cap = a.id === 'irp' ? capAll - creditedUsed : Math.min(caps.find(r => r.name.includes('연금저축')).rate, capAll - creditedUsed);
        const want = Math.min(amt, cap); creditedUsed += want;
        const rate = E.pick('PEN_CREDIT_RATE', d).rows.find(r => r.seq === (TX.low(p, rm) ? 1 : 2)).rate, loc = E.pick('LOCAL_TAX', d).rows[0].rate;
        const can = ok[a.id] = TX.usable({ won: left }, want, rate); if (left !== Infinity) left = Math.max(0, left - Math.floor(can * rate));
        refund += Math.floor(can * rate * (1 + loc));
        parts.push(`${y}년 넣은 ${won(amt)} 중 공제 한도 ${won(cap)}까지` + (can < want ? `지만, 그해 낸 소득세가 ${won(rm.won)}쯤이라 ${won(can)}만` : '') + ` × ${pct(rate)} × (1 + 지방소득세 ${pct(loc)})`);
        used = used.concat(E.pick('PEN_CREDIT_CAP', d).rows, E.pick('PEN_CREDIT_RATE', d).rows);
      }
      return { refund, creditedUsed, parts, used, ok, left, room: rm };
    };
    const refundWhy = (r) => ({ title: '세액공제 돌려받음', rule: lawsOf(r.used), assume: asm('contrib', 'credit', 'law'), formula: r.parts.join('\n') + `\n다음 해에 ${won(r.refund)} 돌려받아요`, source: basisSrc(r.used) + ' · 숫자 표 월급 세금 줄' });
    let refundNext = 0, refundWhyNext = null;
    // 잔액이 2월 전 값이면 지난해 넣은 돈의 환급은 아직 안 들어온 것으로 봄
    if (p.asOf && p.asOf < `${startYear}-03-01`) { const r = refundOf(startYear - 1); if (r.refund) { refundNext = r.refund; refundWhyNext = refundWhy(r); } }

    for (let year = startYear; year <= endYear; year++) {
      const age = year - birthYear;
      const date = `${year}-12-31`;
      // 첫해: 남은 날만큼만. share(m) = m월부터 받는 돈이 그해 남은 기간에 드는 몫
      const part = base && base.part && year === startYear ? base.part : null, f0 = part ? part.f : 1;
      const share = (m) => Math.min((13 - (m || 1)) / 12, f0);
      const cut = (v) => part ? Math.round(v * f0) : v, whole = (v) => part ? Math.round(v / f0) : v;   // 한 해 금액 ↔ 남은 날 몫
      const pt = part ? ` × 남은 ${part.days}일 ÷ ${part.total}일` : '';
      const row = { year, age, part, start: assets, wage: 0, lump: 0, privatePension: 0, legacy: 0, np: 0, spouseNp: 0, occ: 0, occSp: 0, spouseWage: 0, housing: 0, basic: 0,
        rent: 0, extra: 0, refund: refundNext, contrib: 0, taxRetire: 0, taxRent: 0, taxPrivate: 0, taxPublic: 0, health: 0, healthEstimated: false,
        living: 0, big: 0, houseSale: 0, taxHouse: 0, notes: [], why: {} };
      const why = row.why, acWait = BP ? accounts.reduce((t, a) => t + (year < a.startYear ? Math.max(0, a.balance) : 0), 0) : 0;   // 아직 안 꺼내는 연금통장
      if (refundNext > 0 && refundWhyNext) why.refund = refundWhyNext;
      refundNext = 0; refundWhyNext = null;

      // 근로소득(정본 값이 세후라 세금 다시 안 셈) — 앱 가정
      if (year <= retireYear) row.wage = (p.wageNet[year] ?? 0);
      const pw = p.postWork && year > retireYear && year >= p.postWork.from && year <= p.postWork.to ? p.postWork : null;
      if (pw) row.wage = pw.monthly * 12;
      const working = row.wage > 0, wageYear = row.wage;
      // 그해 버는 돈의 세금 매기는 소득: 월급은 떼기 전 금액에서 근로소득공제를 뺀 값, 가게는 남은 돈 그대로
      const selfNow = !!(p.future && p.future.job === 'self') && !pw, grossY = working && !selfNow ? TX.grossYear(wageYear) : 0, earned = selfNow ? wageYear : TX.wageIncome(grossY);
      row.wage = cut(row.wage);
      if (row.wage) why.wage = { title: p.src === 'own' && p.future && p.future.job === 'self' && !pw ? '버는 돈(세금 뗀 뒤)' : '근로소득(세후)', rule: '법으로 셈하지 않고 적어 둔 금액을 그대로 써요.', assume: pw ? ['퇴직한 뒤에도 직장에 다니며 세금과 보험료를 뗀 월급을 받아요'] : asm('wageNet', 'wage', p.wageIndexed && 'infl'),
        formula: pw ? `은퇴 뒤 일해서 월 ${won(pw.monthly)}(세후) × 12개월${pt} = ${won(row.wage)}` : part ? (p.wageWhy && p.wageWhy[year] ? p.wageWhy[year] + '\n' : '') + `한 해 근로소득(세후) ${won(wageYear)}${pt} = ${won(row.wage)}\n${part.month}월 ${part.day}일 전에 받은 월급은 금융자산 잔액에 이미 들어 있어요.` : (p.wageWhy && p.wageWhy[year]) || `${year}년 근로소득(세후) = ${won(row.wage)}`, source: pw ? '「내 상황」에서 고른 값' : SHEET + ' 근로소득 줄' };

      // 퇴직금: 일시금 또는 IRP(60일 안에 옮기면 세금을 미룸, 제146조②2호)
      for (const re of retireEvents[year] || []) {
        if (re.ev.toIRP) {
          const irp = accounts.find(a => a.id === 'irp');
          const st = Math.max(year + 1, p.retire.irpStartYear || year + 1);
          if (irp) { irp.balance += re.ev.amount; irp.deferred += re.ev.amount;
            irp.deferredRetTax += re.t.tax; irp.deferredRetIncome = (irp.deferredRetIncome > 1 ? irp.deferredRetIncome : 0) + re.ev.amount; }
          else accounts.push({ id: 'irp', name: '퇴직금 IRP', balance: re.ev.amount, nonCredited: 0, deferred: re.ev.amount, credited: 0,
            deferredRetTax: re.t.tax, deferredRetIncome: re.ev.amount, startYear: st, years: p.retire.irpYears || IRP_Y, paidYears: 0, eligibleYear: Math.max(year, y55) });
          row.notes.push((re.key === 'mid' ? '중간정산금' : '퇴직금') + `을 ${NUM.T.irpDays}일 안에 IRP로 옮겨 세금을 미뤄요`);
        } else { row.lump += re.ev.amount; row.taxRetire += re.t.total; }
        const t = re.t, nm = re.key === 'mid' ? '중간정산금' : re.key === 'sp' ? '배우자 퇴직금' : '퇴직금', AK = re.key === 'sp' ? 'spSev' : 'sev';
        const tx = { title: nm + ' 퇴직소득세', rule: lawsOf(t.used), assume: asm(AK, 'law'),
          formula: `근속 ${t.years}년 → 근속연수공제 ${won(t.svcDed)}\n(${nm} ${won(re.ev.amount)} − 근속연수공제) ÷ ${t.years}년 × ${E.pick('RT_CONV_MULT', date).rows[0].rate} = 환산급여 ${won(t.conv)}\n환산급여 − 환산급여공제 ${won(t.convDed)} = 과세표준 ${won(t.base)}\n과세표준 × 기본세율 ÷ 12 × ${t.years}년 = 소득세 ${won(t.tax)}\n지방소득세 ${won(t.localTax)} → 합계 ${won(t.total)}` +
            (re.ev.toIRP ? '\nIRP로 옮겨 이 세금은 지금 안 내고, 연금으로 꺼낼 때 깎아서 내요.' : ''),
          source: basisSrc(t.used) + (re.key === 'sp' ? ' · 내가 넣은 숫자' : ' · 금액은 ' + SHEET + ' 퇴직금 줄') };
        // 중간정산과 퇴직이 같은 해면 두 근거를 이어 붙임
        const join = (k, w) => { why[k] = why[k] ? { ...w, title: why[k].title + ' · ' + w.title, formula: why[k].formula + '\n\n' + w.formula } : w; };
        if (re.ev.toIRP) join('taxRetireDeferred', tx);
        else { join('taxRetire', tx); join('lump', { title: nm + ' 일시금', rule: '근로자퇴직급여 보장법 제8조(퇴직금 = 30일분 평균임금 × 근속연수)', assume: asm(AK),
          formula: `${nm} ${won(re.ev.amount)}을 한꺼번에 받아요`, source: SHEET + ' 퇴직금 줄' }); }
      }

      // 연금계좌 넣기(세액공제는 다음 해 돌려받음, 제59조의3)
      const contribParts = [], rf = refundOf(year), refundParts = rf.parts; let refundUsed = rf.used;
      const creditedUsed = rf.creditedUsed;
      refundNext += rf.refund;
      for (const a of [...accounts].sort((x, y) => (x.id === 'irp') - (y.id === 'irp'))) {
        const plan = contribOf(a.contrib, year), paid = part ? Math.min(plan, paidOf(a.contrib, year)) : 0, amt = plan - paid;
        if (!amt) continue;
        const non = Math.min(amt, Math.max(0, Math.max(plan, paidOf(a.contrib, year)) - (rf.ok[a.id] || 0)));   // 세금을 못 돌려받은 몫은 나중에 꺼낼 때도 세금이 없음(제61조③)
        a.balance += amt; a.credited += amt - non; a.nonCredited += non; row.contrib += amt;
        contribParts.push(`${a.name || a.id} ` + (paid ? `${year}년 계획 ${won(plan)} − 이미 넣은 ${won(paid)} = ` : '') + won(amt));
      }
      // ISA 만기 돈 옮기기(꺼내기 탭 비교에서만 켜짐): 공제받는 몫은 세액공제 받은 돈, 나머지는 세액공제 안 받은 원금으로 쌓임
      if (p.transfer && p.transfer.year === year) {
        const a = accounts.find(x => x.id === p.transfer.id) || accounts[0], tr = E.transferCredit({ used: creditedUsed, amount: p.transfer.amount, prior: p.transfer.prior || 0, date, lowIncome: TX.low(p, rf.room), room: rf.left });
        if (a) { a.balance += p.transfer.amount; a.credited += tr.more; a.nonCredited += tr.non; row.contrib += p.transfer.amount; refundNext += tr.refund; row.transfer = tr;
          contribParts.push(`ISA에서 ${a.name || a.id}로 옮김 ${won(p.transfer.amount)}`);
          refundParts.push(`ISA에서 옮긴 ${won(p.transfer.amount)} 중 ${won(tr.more)} × ${pct(tr.rate)} × (1 + 지방소득세 ${pct(tr.loc)})`); refundUsed = refundUsed.concat(tr.used); }
      }
      if (contribParts.length) {
        why.contrib = { title: '연금계좌에 넣음', rule: '소득세법 제59조의3(연금계좌 세액공제)', assume: asm('contrib'), formula: contribParts.join('\n') + `\n합계 ${won(row.contrib)}`, source: SHEET + ' 연금계좌 넣기 줄' };
      }
      // 집 줄이고 남은 돈을 새 연금저축에(house-plan.js가 자격을 봄): 세금을 안 돌려받은 원금이라 꺼낼 때 세금 없음, 불어난 돈만 연금 세금(시행령 제40조의2②)
      if (p.moveIn && p.moveIn.year === year) { const m = p.moveIn;
        accounts.push({ id: 'down', name: '집 줄인 돈 연금저축', openDate: `${year}-12-31`, balance: m.amount, nonCredited: m.amount, deferred: 0, credited: 0, deferredRetTax: 0, deferredRetIncome: 1, paidYears: 0, startYear: Math.max(y55, year + NUM.n('PEN_OPEN_YEARS')), years: m.years });
        row.contrib += m.amount; contribParts.push(`집 줄이고 남은 돈을 새 연금저축에 ${won(m.amount)}`); }
      if (refundNext > 0) refundWhyNext = refundWhy({ refund: refundNext, parts: refundParts, used: refundUsed });

      // 연금계좌 꺼내기
      let creditedSum = 0, credSp = 0, lifeSum = 0, deferredTax = 0; const spOwn = (a) => a.owner === 'sp' && !(!part && p.alone && year >= p.alone.year);   // credSp: 배우자 통장에서 꺼낸 몫(세금은 배우자 앞으로)
        // lifeSum: 평생 받는 계약에서 나온 몫
      const pays = [], payParts = [], defParts = []; let payUsed = [], defUsed = [];
      for (const a of accounts) {
        if (year < a.startYear || a.balance <= 0) continue;
        const remaining = Math.max(1, a.startYear + a.years - year);
        let pay = Math.round(E.annuityPayment(a.balance, A.returnRate, remaining) * (a.id === 'irp' && p.irpLate && a.paidYears < IRP_STEP && remaining > 1 && a.years > IRP_STEP ? HALF : 1));
        // 목돈으로 한꺼번에(꺼내기 탭 비교에서만 켜짐): 받기 시작하는 해에 남은 돈을 모두 꺼냄
        const lumpOn = p.lump && p.lump.id === a.id && year === a.startYear;
        const annuity = pay, bal0 = a.balance;
        const limitYear = limitYearOf(a, year);
        const limR = E.pensionLimit(a.balance, limitYear, `${year}-01-01`), lim = limR.limit;
        pay = lumpOn ? a.balance : cut(Math.min(pay, lim, a.balance));
        const inLimit = Math.min(pay, lim);                    // 한도 안은 연금, 넘는 몫은 연금외수령(연금 몫이 먼저 나간 것으로 봄, 시행령 제40조의3③)
        payUsed = payUsed.concat(limR.used);
        payParts.push(lumpOn ? `${a.name || a.id}: 남은 돈 ${won(bal0)}을 한꺼번에 꺼냄. 연금수령한도(${limitYear}년차) ${won(lim)} 안은 연금, 넘는 ${won(pay - inLimit)}은 연금이 아닌 것으로 세금을 매겨요`
          : `${a.name || a.id}: 남은 돈 ${won(bal0)}을 ${remaining}년에 나눠 받는 금액(수익률 ${pct(A.returnRate)}) ${won(annuity)}, 연금수령한도(${limitYear}년차) ${won(lim)} → 둘 중 적은 ${part ? '금액' + pt + ' = ' : ''}${won(pay)}`);
        const split = (amt, src) => { const non = Math.min(amt, src.non), def = Math.min(amt - non, src.def); return { non, def, cred: Math.min(amt - non - def, src.cred) }; };
        const { non: fromNon, def: fromDef, cred: fromCred } = split(inLimit, { non: a.nonCredited, def: a.deferred, cred: a.credited });
        const over = split(pay - inLimit, { non: a.nonCredited - fromNon, def: a.deferred - fromDef, cred: a.credited - fromCred });
        a.paidYears += 1;
        if (fromDef > 0) {
          const r = E.privatePensionTax({ age, date, deferred: fromDef, deferredRetTax: a.deferredRetTax,
            deferredRetIncome: a.deferredRetIncome, actualYear: a.paidYears });
          deferredTax += r.total; defUsed = defUsed.concat(r.used);
          defParts.push(`${a.name || a.id}: 퇴직금에서 온 몫 ${won(fromDef)} × 그 퇴직금의 퇴직소득세율 ${pct(a.deferredRetTax / a.deferredRetIncome)} × ${pct(r.deferredRatio)}(${a.paidYears}년째) = ${won(r.deferredTax)} + 지방소득세 ${won(r.localTax)}`);
        }
        if (pay > inLimit) {
          const r = E.lumpTax({ deferred: over.def, deferredRetTax: a.deferredRetTax, deferredRetIncome: a.deferredRetIncome, credited: over.cred, date });
          row.taxLump = (row.taxLump || 0) + r.total; defUsed = defUsed.concat(r.used);
          defParts.push(`${a.name || a.id} 한도를 넘긴 몫 ${won(pay - inLimit)}:` + (over.non ? `\n  세액공제 안 받은 원금 ${won(over.non)} → 세금 없음` : '')
            + (over.def ? `\n  퇴직금에서 온 몫 ${won(over.def)} × 퇴직소득세율 ${pct(a.deferredRetTax / a.deferredRetIncome)}(깎이지 않음) = ${won(r.deferredTax)}` : '')
            + (over.cred ? `\n  세액공제 받은 돈·수익 ${won(over.cred)} × 기타소득세 ${pct(r.otherRate)} = ${won(r.otherTax)}` : '') + `\n  지방소득세 ${won(r.localTax)}`);
        }
        if (spOwn(a)) credSp += fromCred; else { creditedSum += fromCred; if (a.life) lifeSum += fromCred; }
        a.nonCredited -= fromNon + over.non; a.deferred -= fromDef + over.def; a.credited -= fromCred + over.cred;
        a.balance -= pay;
        a.atPay = { balance: a.balance, credited: a.credited, limitLeft: Math.max(0, lim - pay) };   // 불어나기 전 남은 상태
        const gain = Math.round(a.balance * A.returnRate * f0);
        if (a.balance > 0) { a.credited += gain; a.balance += gain; } // 불어난 돈은 세액공제 받은 돈과 수익 쪽
        pays.push({ id: a.id, name: a.name, pay, fromNon, fromDef, fromCred, balance: a.balance, limitYear, limit: lim === Infinity ? null : lim, nth: a.paidYears });
        row.privatePension += pay;
      }
      row.accounts = pays;
      // 계획대로 꺼낸 뒤 계좌마다 남은 상태(정해진 사정으로 목돈 꺼내기 비교에 씀)
      row.left = {};
      for (const a of accounts) {
        const paid = pays.some(x => x.id === a.id), open = year >= (a.id === 'irp' || !a.openDate ? y55 : Math.max(y55, yearOf(a.openDate) + 5)), ly = Math.max(1, limitYearOf(a, year));
        row.left[a.id] = { id: a.id, name: a.name || a.id, balance: paid ? a.atPay.balance : a.balance, nonCredited: a.nonCredited, deferred: a.deferred, credited: paid ? a.atPay.credited : a.credited,
          deferredRetTax: a.deferredRetTax, deferredRetIncome: a.deferredRetIncome, nth: a.paidYears + (paid ? 0 : 1), open, limitYear: ly,
          limitLeft: !open ? 0 : paid ? a.atPay.limitLeft : E.pensionLimit(a.balance, ly, `${year}-01-01`).limit };
      }
      if (row.privatePension) why.privatePension = { title: '연금계좌에서 꺼냄', rule: lawsOf(payUsed) + ' (연금수령한도)', assume: asm('spread', 'ret', 'law'),
        formula: payParts.join('\n') + `\n합계 ${won(row.privatePension)}`, source: basisSrc(payUsed) + ' · 잔액은 ' + SHEET + ' 연금계좌 줄' };
      // 아직 꺼내기 전인 계좌도 해마다 불어남
      for (const a of accounts) if (!pays.some(x => x.id === a.id) && a.balance > 0) {
        const gain = Math.round(a.balance * A.returnRate * f0); a.credited += gain; a.balance += gain;
      }

      // 옛 개인연금(비과세): 구간별 금액 + 축하금
      if (p.legacy) {
        for (const s of p.legacy.segments || []) if (year >= s.from && year <= s.to)
          row.legacy += part ? Math.round(s.annual * share(year === s.from ? s.fromMonth : 1)) : year === s.from && s.fromMonth > 1 ? Math.round(s.annual * (13 - s.fromMonth) / 12) : s.annual;
        for (const x of p.legacy.extras || []) if (x.year === year) row.legacy += x.amount;
        if (row.legacy) why.legacy = { title: p.legacy.name || '옛 개인연금', rule: p.src === 'own' ? '소득세법 제16조①9호·시행령 제25조(10년 넘게 유지한 보험의 차익은 세금이 없음). 실제로 그런지는 보험회사에 확인해요.' : '옛 조세특례제한법 제86조②(연금으로 받으면 소득세 없음)', assume: asm('legacy'),
          formula: `${year}년 받을 금액 ${won(row.legacy)}` + ((p.legacy.segments || []).some(s => s.from === year && s.fromMonth > 1) ? ' (첫해는 받는 달 수만큼만)' : '') + (part ? ` (남은 ${part.days}일치만)` : ''), source: SHEET + ' 개인연금 줄' };
      }
      // 국민연금(본인), 배우자 국민연금
      const npCutOn = !p.npName && p.np.monthlyAtStart > 0 && year >= npStartYear && age >= npAge && age < npAge + CUT_Y && earned > 0, wc = npCutOn ? TX.workCut(earned / 12, aAt(year), npMonthAt(year)) : { cut: 0 }, npMon = npMonthAt(year) - wc.cut;   // 일하면 깎인 뒤 한 달 금액
      if (year === npStartYear) row.np = npMon * npFirstMonths;
      else if (year > npStartYear) row.np = npMon * 12;
      if (npHeld(year)) row.np = 0;
      row.npCut = row.np ? wc.cut : 0;
      let npYear = row.np;                                   // 건강보험·세금 문턱은 한 해 금액으로 봄
      if (part && row.np) row.np = Math.round(npMon * 12 * share(year === npStartYear ? 13 - npFirstMonths : 1));
      if (row.np) why.np = { title: p.npName || '국민연금', rule: p.npName ? '공무원·사학·군인연금은 법이 따로 있어요. 앱은 넣은 금액을 국민연금과 같은 나이부터 받고, 국민연금과 같은 방식으로 오르는 것으로 어림해요.' : (lawsOf(npUsed, p.np.cut ? p.np.cut.used : []) || '국민연금법 제61조(노령연금)') + '\n' + NP_CPI + (row.npCut ? '\n' + TX.LAW.cut : ''), assume: asm('np', 'infl', (npRatio !== 1 || npMore(year) !== 1) && 'law', row.npCut && 'npCut'),
        formula: (p.np.cut ? p.np.cut.formula + '\n' : '') + (npRatio !== 1 || year !== npRef || npMore(year) !== 1 ? `${npRef}년 월액 ${won(p.np.monthlyAtStart)}` + (npRatio !== 1 ? ` × ${npRatio}(${early ? '일찍' : '늦게'} 받기)` : '') + (year !== npRef ? ` × (1 + 물가 ${pct(infl)})^${year - npRef}년` : '') + (npUp ? ` × (1 + ${pct(p.np.realGrow)})^받기 전 ${npUp}년` : '') + (npMore(year) !== 1 ? ` × ${npMore(year)}(${hold.years}년 미뤄 받기)` : '') + ` = 월 ${won(npMonthAt(year))}\n` : '')
          + (row.npCut ? `일해서 깎임: 한 달 소득 ${won(earned / 12)} − 가입자 평균 ${won(aAt(year))} = ${won(wc.over)}\n${wc.half ? `받는 연금의 절반까지만 깎아요 → 월 ${won(wc.cut)}` : `${won(wc.base)} + ${won(wc.over - wc.lo)} × ${pct(wc.rate)} = 월 ${won(wc.cut)}`}\n${won(npMonthAt(year))} − ${won(wc.cut)} = 월 ${won(npMon)}\n` : '')
          + (part ? `연 ${won(npYear)} 가운데 남은 ${part.days}일치 = ${won(row.np)}` : `월 ${won(npMon)} × ${Math.round(row.np / npMon)}개월 = ${won(row.np)}`),
        source: basisSrc(npUsed, p.np.cut ? p.np.cut.used : []) + ' · 월액은 ' + SHEET + ' 국민연금 줄' };
      if (p.spouseNp && year >= p.spouseNp.startYear)
        row.spouseNp = part ? Math.round(spouseNpAt(year) * 12 * share(year === p.spouseNp.startYear ? p.spouseNp.startMonth : 1)) : spouseNpAt(year) * (year === p.spouseNp.startYear ? 12 - ((p.spouseNp.startMonth || 1) - 1) : 12);
      // 한 사람이 먼저 떠난 뒤: 남은 사람은 「내 연금 + 유족연금의 30%」와 「유족연금만」 가운데 많은 쪽. 떠난 해는 1월부터 혼자로 봄
      const gone = !part && p.alone && year >= p.alone.year ? p.alone : null, solo = gone && gone.who === 'me'; let lost = null;
      if (gone) { const mine = year >= npStartYear && p.np.monthlyAtStart > 0 ? Math.round(npMonthAt(year) / npRatio / npMore(year)) * 12 : 0, sp = row.spouseNp;
        lost = solo ? moreLib().left(sp, mine, p.np.years) : moreLib().left(npYear, sp, p.spouseNp && p.spouseNp.years);
        if (solo) { row.np = npYear = 0; delete why.np; row.spouseNp = lost.own; } else { row.np = npYear = lost.own; if (!lost.own) delete why.np; row.spouseNp = 0; }
        row.npCut = 0; row.survivor = lost.surv; row.alone = gone.who; }
      // 공무원·사학·군인연금(occ.js). 받는 해의 1월부터 받는 것으로 봄. 한 사람이 떠나면 남은 배우자가 유족연금을 받음
      const OC = p.occ ? occLib() : null, occYear = (o) => OC && o && o.monthly && o.from !== null && year >= OC.beginOf(o) ? OC.at(o, year, infl, p.np.realGrow) * 12 : 0;
      let ocMe = occYear(p.occ && p.occ.me), ocSp = occYear(p.occ && p.occ.sp), ocLeft = null;
      if (OC && gone) { const dead = solo ? p.occ.me : p.occ.sp, alive = solo ? p.occ.sp : p.occ.me; if (dead) { ocLeft = OC.left(dead, year, infl, p.np.realGrow, !!(alive && alive.monthly)); row.survivor += ocLeft.won * 12; } if (solo) ocMe = 0; else ocSp = 0; }
      row.occ = part ? cut(ocMe) : ocMe; row.occSp = part ? cut(ocSp) : ocSp; const pubMe = npYear + ocMe, pubSp = () => whole(row.spouseNp) + ocSp;   // 세금과 건강보험은 두 연금을 합친 한 해 금액으로 봄
      for (const [k, o, v] of [['occ', p.occ && p.occ.me, ocMe], ['occSp', p.occ && p.occ.sp, ocSp]]) if (v && !quiet) why[k] = { title: (k === 'occSp' ? '배우자 ' : '') + OC.PEN[o.kind], rule: OC.LAW[o.kind], assume: asm('occ', 'infl'),
        formula: `${o.base}년 돈으로 월 ${won(o.monthly)}${o.early ? ` × ${pct(OC.cutOf(o.early))}(${o.early}년 일찍 받기)` : ''} × (1 + 물가 ${pct(infl)})^${year - o.base}년${p.np.realGrow && OC.beginOf(o) > o.base ? ` × (1 + ${pct(p.np.realGrow)})^받기 전 ${OC.beginOf(o) - o.base}년` : ''} = 월 ${won(v / 12)}\n월 ${won(v / 12)} × 12개월${pt} = ${won(row[k])}`, source: o.guess ? '월급과 다닌 햇수로 어림 · 숫자 표 공무원·군인연금 줄' : '내가 넣은 숫자 · 받는 해는 숫자 표 공무원·군인연금 줄' };
      // 주택연금(앱 가정: 정본 계획값)
      const hpN = p.housing && year === p.housing.from ? 13 - (p.housing.startMonth || 1) : 12;   // 받기 시작한 해의 달 수
      if (p.housing && year >= p.housing.from) row.housing = cut(p.housing.monthly * hpN);
      if (row.spouseNp) why.spouseNp = { title: '배우자 국민연금', rule: '국민연금법 제61조(노령연금)\n국민연금법 제51조②③(해마다 1월에 물가만큼 조정, 공포·시행 19.01.15)', assume: quiet ? [] : p.spouseNp.baseYear ? asm('spouseNp', 'infl') : ['배우자 국민연금 월액은 처음 받는 해의 금액으로 보고, 다음 해부터 해마다 물가만큼 올려요', AS.infl],
        formula: (year > spRef ? `${p.spouseNp.baseYear ? `${spRef}년 월액` : '처음 월액'} ${won(p.spouseNp.monthly)} × (1 + 물가 ${pct(infl)})^${year - spRef}년${spUp ? ` × (1 + ${pct(p.np.realGrow)})^받기 전 ${spUp}년` : ''} = 월 ${won(spouseNpAt(year))}\n` : '') + `월 ${won(spouseNpAt(year))} × ${part ? '받는 기간(남은 ' + part.days + '일 안)' : Math.round(row.spouseNp / spouseNpAt(year)) + '개월'} = ${won(row.spouseNp)}`, source: SHEET + ' 배우자 국민연금 줄' };
      if (row.survivor) why.survivor = ocLeft && ocLeft.won ? { title: '유족연금', rule: (row.survivor > ocLeft.won * 12 ? moreLib().LAW.alone + '\n' : '') + OC.LAW.left, assume: asm('alone', 'occ', 'infl'), source: '숫자 표 유족연금 줄 · 「내 상황」에서 고른 값',
        formula: `떠난 사람의 공무원·군인연금 × ${pct(ocLeft.rate)} = 월 ${won(ocLeft.won)} × 12개월 = ${won(ocLeft.won * 12)}${row.survivor > ocLeft.won * 12 ? `\n국민연금 쪽 유족연금 ${won(row.survivor - ocLeft.won * 12)}을 더해 ${won(row.survivor)}` : ''}` } : { title: '유족연금', rule: moreLib().LAW.alone, assume: asm('alone', 'infl'), source: '숫자 표 유족연금 줄 · 「내 상황」에서 고른 값',
        formula: `떠난 사람의 연금으로 셈한 유족연금 ${won(lost.all)}\n${lost.pick === 'own' ? `남은 사람의 연금 ${won(lost.own)} + 유족연금 × ${pct(moreLib().ADD)} = ${won(lost.own + lost.surv)}이 유족연금만 받는 것보다 많아요` : '유족연금만 받는 쪽이 남은 사람의 연금에 30%를 더한 것보다 많아요'}\n유족연금으로 받는 몫 ${won(row.survivor)}` };
      if (row.housing) why.housing = { title: '주택연금', rule: p.housing.made ? addLib().LAW.home : p.housing.moved ? '적어 둔 계획 금액을, 시작하는 나이가 바뀐 만큼 한국주택금융공사 표로 늘리거나 줄였어요.' : '법으로 셈하지 않고 적어 둔 계획 금액을 그대로 써요.', assume: asm('housing'),
        formula: (p.housing.calc ? addLib().homeSay(p.housing.calc) + '\n' : p.housing.moved ? `${p.housing.moved.age}세에 시작할 때 월 ${won(p.housing.moved.before)} → ${p.housing.moved.now}세에 시작하면 × ${Math.round(p.housing.moved.k * 1000) / 1000}\n` : '') + `월 ${won(p.housing.monthly)} × ${hpN}개월${pt} = ${won(row.housing)}`, source: p.housing.made ? '숫자 표 주택연금 줄 · 한국주택금융공사 누리집에서 26.12.26에 확인' : SHEET + ' 주택연금 줄' };
      // 살지 않는 집·땅·상가의 월세(세금과 고치는 돈을 뺀 금액)
      const OT = p.other || null, rentYear = OT && OT.rent && (!OT.sell || year <= OT.sell) ? Math.round(OT.rent * 12 * Math.pow(1 + infl, year - OT.from)) : 0;
      const propHome = propertyBaseAt(p, year), ES = p.estate ? estLib() : null, spAgeY = p.spouseBirth ? year - yearOf(p.spouseBirth) : age, OWN = p.src === 'own', LT = (x) => E.incomeTax(Math.max(0, x), date);
      const hl = p.house && p.house.loan && year >= p.house.year && !(p.houseMoved && year > p.houseMoved.year) ? estLib().loanAt(p.house, year, p.house.year) : null;   // 집을 살 때 빌린 돈: 그해 내는 돈과 남은 빚
      const es = ES ? ES.year(p, { year, age: solo ? spAgeY : age, spAge: spAgeY, infl, two: hasSpouse(p), single: !!gone, month: part ? part.month : 1, since: p.homeNow ? p.homeNow.since : p.house ? p.house.year : undefined, home: propHome > 0 ? (p.baseRule === '60' ? propHome / FMV : houseLib().officialFrom(propHome)) : 0 }) : null;
      if (es && es.cash) { row.rent = cut(Math.round(es.cash)); why.rent = quiet ? null : { title: '받는 월세', rule: ES.LAW.rent, assume: asm('estate', 'infl'), formula: rentLines(p, year, infl) + `\n고치는 돈을 빼고 한 해 ${won(es.cash)}${pt}${part ? ` = ${won(row.rent)}` : ''}`, source: '내가 넣은 숫자' }; }
      if (rentYear) { row.rent = cut(Math.round(rentYear * (1 - RENT_CUT))); why.rent = { title: '받는 월세', rule: '법으로 셈하지 않고 적어 둔 금액을 그대로 써요.', assume: asm('other', 'infl'), formula: `월 ${won(OT.rent)} × 12개월 × (1 + 물가 ${pct(infl)})^${year - OT.from}년 × (1 − ${pct(RENT_CUT)})${pt} = ${won(row.rent)}`, source: '내가 넣은 숫자' }; }
      // 세금 없는 소득(실업급여 등)
      row.extra = (p.extraIncome || []).filter(x => x.year === year).reduce((s, x) => s + x.amount, 0);
      const flows = (p.flows || []).map(f => ({ f, v: allLib().flowAt(f, year, infl, f0) })).filter(x => x.v), fIn = flows.filter(x => x.f.in), fOut = flows.filter(x => !x.f.in), fSum = (l) => l.reduce((s, x) => s + x.v, 0), fSay = (l) => l.map(x => `${x.f.name} ${won(x.v)}`).join('\n');
      // 배우자 월급(내 숫자를 눌러 넣은 사람만). 세금·보험료를 뗀 돈이라 그대로 더함
      if (p.spouseWage && year <= p.spouseWage.until && !(gone && !solo)) { row.spouseWage = cut(Math.round(p.spouseWage.monthly * 12 * Math.pow(1 + infl, year - p.spouseWage.baseYear)));
        why.spouseWage = { title: '배우자 월급', rule: '법으로 셈하지 않고 적어 둔 금액을 그대로 써요.', assume: asm('spouseWage', 'infl'), formula: `월 ${won(p.spouseWage.monthly)} × 12개월 × (1 + 물가 ${pct(infl)})^${year - p.spouseWage.baseYear}년${pt} = ${won(row.spouseWage)}`, source: '내가 넣은 숫자' }; }
      const xc = row.extra ? (p.extraIncome || []).find(x => x.year === year && x.calc) : null;
      if (row.extra) why.extra = xc ? { title: '실업급여', rule: addLib().LAW.job, assume: asm('extra'), formula: addLib().joblessSay(xc.calc), source: '숫자 표 실업급여 줄 · 「내 상황」에서 고른 값' } : { title: '실업급여 등', rule: '법으로 셈하지 않고 적어 둔 금액을 그대로 써요.', assume: asm('extra'), formula: `${year}년 ${won(row.extra)}`, source: SHEET + ' 그 밖의 소득 줄' };
      if (fIn.length) { const w0 = why.extra, was = row.extra; row.extra += fSum(fIn); row.moreIn = fSum(fIn); why.extra = { title: was ? '실업급여와 그 밖에 받는 돈' : '그 밖에 받는 돈', rule: [w0 && w0.rule, '법으로 셈하지 않고 적은 금액을 그대로 써요.'].filter(Boolean).join('\n'), assume: [...new Set([...((w0 && w0.assume) || []), ...asm('flowIn', 'infl')])], formula: [w0 && w0.formula, fSay(fIn), `합계 ${won(row.extra)}`].filter(Boolean).join('\n'), source: [w0 && w0.source, '「내 숫자」에서 더한 돈'].filter(Boolean).join(' · ') }; }

      // 세금: 국민연금 → 사적연금(1,500만원 판정, 분리·종합 비교)
      const npGross = (p.np.isNet ? 0 : npYear) + ocMe, shMe = ocMe ? ((p.np.isNet ? 0 : npYear) * (p.np.taxableShare ?? 1) + ocMe * p.occ.me.share) / npGross : p.np.taxableShare ?? 1;           // 정본 값이 세후면 국민연금 세금은 다시 안 셈(앱 가정)
      const publicTaxable = row.publicTaxable = Math.floor(npGross * shMe);
      const spPub0 = p.spouseNp && year >= p.spouseNp.startYear ? Math.floor(spouseNpAt(year) * (year === p.spouseNp.startYear ? 13 - (p.spouseNp.startMonth || 1) : 12) * (p.np.taxableShare ?? 1)) : 0, spPub = spPub0 + (ocSp ? Math.floor(ocSp * p.occ.sp.share) : 0), spQ = es && es.who[1] && (es.who[1].rt || es.who[1].shop) && !gone ? ES.rentTax({ rt: es.who[1].rt, shop: es.who[1].shop, other: TX.pensionIncome(E, spPub, date), ded: TX.ONE }, LT) : null, dd = TX.deduct(E, gone ? { ...p, spouse: 'none' } : p, year, spPub, spQ ? spQ.shopNet + (spQ.pick === 'all' ? spQ.net : 0) : 0); row.deduct = dd.won; row.deductSp = dd.list.some(x => x[0] === '배우자');
      if (npGross > 0) { const pt = TX.pensionTax(E, { annualPension: npGross, taxableShare: shMe, ded: dd.won, other: earned, wage: grossY > 0, date }); row.taxPublic = cut(pt.total);
        why.taxPublic = quiet ? null : { title: ocMe || ocSp ? '연금 세금' : '국민연금 세금', rule: lawsOf(pt.used) + '\n' + TX.LAW.kin, assume: asm(npYear && 'npShare', ocMe && 'occ', 'person', earned && 'merge', 'np', 'infl', 'law'), formula: `과세 대상 연금 ${won(pt.taxable)} − 연금소득공제 ${won(pt.pensionDeduction)}${earned ? ` + 버는 돈의 소득 ${won(earned)}` : ''} − 빼 주는 금액 ${won(dd.won)}(${dd.list.map(x => `${x[0]} ${manw(x[1])}`).join(' + ')}) = 과세표준 ${won(pt.base)}\n× 기본세율 = ${won(pt.whole)}${earned ? `\n버는 돈만 있을 때 세금 ${won(pt.alone)}은 이미 뗐으니 늘어난 몫만 내요` : pt.whole ? ` − 표준세액공제 ${won(Math.min(pt.std, pt.whole))}` : ''}\n소득세 ${won(pt.tax)} + 지방소득세 ${won(pt.localTax)} = ${won(pt.total)}` + (part ? ` × 남은 ${part.days}일 ÷ ${part.total}일 = ${won(row.taxPublic)}` : ''), source: basisSrc(pt.used) + ' · 숫자 표 소득세 줄' }; }
      // 배우자 국민연금 세금(직접 넣은 사람만. 시트 값은 세후라 다시 안 셈). 배우자 월급이 있으면 합쳐서 늘어난 몫만
      const spGross = row.spouseWage ? TX.grossYear(whole(row.spouseWage)) : 0, spEarn = TX.wageIncome(spGross), spDed = TX.ONE + (spAgeY >= TX.OLD.lo ? TX.OLD.rate : 0);
      if (OWN && (!gone || solo && ocSp > 0) && spPub > 0) { const t = TX.pensionTax(E, { annualPension: spPub, taxableShare: 1, ded: spDed, other: spEarn, wage: spGross > 0, date }), v = cut(t.total);
        if (v > 0) { row.taxPublic += v; const w0 = why.taxPublic, f1 = quiet ? '' : `배우자: 과세 대상 연금 ${won(t.taxable)} − 연금소득공제 ${won(t.pensionDeduction)}${spEarn ? ` + 월급의 소득 ${won(spEarn)}` : ''} − 빼 주는 금액 ${won(spDed)}에 세금을 매겨 ${won(v)}`;
          why.taxPublic = quiet ? null : w0 ? { ...w0, formula: `나: ${w0.formula}\n\n${f1}\n모두 ${won(row.taxPublic)}` } : { title: ocSp ? '연금 세금' : '국민연금 세금', rule: lawsOf(t.used), assume: asm('npShare', 'spouseNp', ocSp && 'occ', 'infl', 'law'), formula: f1, source: basisSrc(t.used) }; } }
      // 이자·배당(연초 돈 × 수익률). 기준을 넘는 몫은 다른 소득과 합치므로, 연금통장에서 꺼낸 돈을 합칠지 고를 때도 함께 봄
      const wh = E.pick('FIN_WH_RATE', date).rows[0].rate * (1 + E.pick('LOCAL_TAX', date).rows[0].rate), rateG = A.returnNet && assets > 0 ? A.returnRate / (1 - wh) : A.returnRate;
      const gainYear = Math.round(assets * rateG); row.gain = cut(gainYear);
      const fs = two && !gone && p.finShare > 0 && p.finShare < 1 ? p.finShare : 1, gainMe = Math.round(gainYear * fs), gainSp = gainYear - gainMe;   // 이자·배당 가운데 내 몫(처음에는 모두 내 이름)
      const finOver = Math.max(0, gainMe - NUM.row('FIN_COMP_LINE').base);
      // 월세 세금: 한 사람씩, 다른 소득에 얹어 늘어나는 몫만. 집 월세는 따로 내기와 합쳐 내기 가운데 적은 쪽
      const spInc = spEarn + (gone ? 0 : TX.pensionIncome(E, spPub, date)), RT = es ? es.who.map((q, i) => q.rt || q.shop ? ES.rentTax({ rt: q.rt, shop: q.shop, other: i ? spInc : earned + TX.pensionIncome(E, solo ? 0 : publicTaxable, date), ded: i ? spDed : dd.won }, LT) : { won: 0, net: 0, shopNet: 0 }) : [];
      const y1 = (v) => part ? Math.round(v / f0) : v, spOver = Math.max(0, gainSp - NUM.row('FIN_COMP_LINE').base), addOf = (r) => r ? r.shopNet + (r.pick === 'all' ? r.net : 0) : 0, privOf = (i, r) => E.privatePensionTax(i ? { age: spAgeY, date, credited: y1(credSp), publicTaxable: spPub, otherIncome: spEarn + spOver + addOf(r), personalDeduction: spDed } : { age, date, credited: y1(creditedSum), life: y1(lifeSum), publicTaxable, otherIncome: earned + finOver + addOf(r), personalDeduction: dd.won });
      // 연금통장에서 한 해 기준보다 많이 꺼내는 해에는 월세를 따로 낼지와 연금을 합칠지를 함께 골라, 둘을 더한 세금이 적은 쪽으로(소득세법 제64조의2 · 제64조의4)
      RT.forEach((r, i) => { const c = i ? credSp : creditedSum; if (!(c > 0) || !r.pick || r.sep === null) return; const q = es.who[i], r2 = ES.rentTax({ rt: q.rt, shop: q.shop, other: i ? spInc : earned + TX.pensionIncome(E, solo ? 0 : publicTaxable, date), ded: i ? spDed : dd.won, way: r.pick === 'sep' ? 'all' : 'sep' }, LT); if (r2.won + privOf(i, r2).total < r.won + privOf(i, r).total) RT[i] = r2; });
      const more0 = RT[0] ? RT[0].shopNet + (RT[0].pick === 'all' ? RT[0].net : 0) : 0, rentOth = RT.map(r => r.net + r.shopNet);   // 합쳐서 매기는 내 월세 소득, 사람마다 건강보험이 보는 월세 소득
      if (RT.some(r => r.won > 0)) { row.taxRent = cut(RT.reduce((t, r) => t + r.won, 0)); why.taxRent = quiet ? null : { title: '월세 세금', rule: ES.LAW.rent, assume: asm('estate', 'infl', 'law'), formula: RT.map((r, i) => r.won > 0 ? rentTaxLine(r, RT.length > 1 ? i ? '배우자' : '나' : '') : '').filter(Boolean).join('\n\n') + `\n합계 ${won(RT.reduce((t, r) => t + r.won, 0))}${pt}(지방소득세까지)`, source: '숫자 표 월세 세금 줄 · 내가 넣은 숫자' }; }
      if (es) row.estate = { who: es.who.map((q, i) => ({ ...q, tax: RT[i] })), count: es.count, taxed: es.taxed, off: es.off };
      if (creditedSum > 0) {
        // 첫해는 남은 날만큼 꺼내므로 한 해 금액으로 늘려 문턱·세율을 보고, 세금은 다시 남은 날만큼만
        const r = E.privatePensionTax({ age, date, credited: part ? Math.round(creditedSum / f0) : creditedSum, life: part ? Math.round(lifeSum / f0) : lifeSum, publicTaxable, otherIncome: earned + finOver + more0, personalDeduction: dd.won });
        row.mergeSave = r.mergeSave && !(p.np.isNet && npYear > 0) ? Math.round(r.mergeSave * (part ? f0 : 1)) : 0;
        if (part) { for (const k of ['total', 'creditedTax', 'localTax']) r[k] = Math.round(r[k] * f0); }
        row.taxPrivate = r.total; row.privateChoice = r.choice; row.creditedSum = creditedSum; row.sepLimit = r.sepLimit;
        defParts.unshift(`세액공제 받은 돈·수익에서 꺼낸 ${won(creditedSum)}: ` + (r.compare
          ? `연 ${won(r.sepLimit)}을 넘어 ${NUM.T.sep15}% 분리과세 ${won(r.compare.sep15)}와 종합과세 ${won(r.compare.comprehensive)} 중 적은 쪽(${r.choice}) ${won(r.creditedTax)}`
          : `× ${age}세 원천징수 ${pct(r.withholdingRate)}${lifeSum ? `(평생 받는 계약은 ${pct(Math.min(r.withholdingRate, NUM.n('PEN_WHT_LIFE')))})` : ''} = ${won(r.creditedTax)} (연 ${won(r.sepLimit)} 이하라 분리과세)`) + ` + 지방소득세 ${won(r.localTax)}`);
        if (part) defParts[0] += `\n(한 해 금액으로 늘려 문턱과 세율을 본 뒤 남은 ${part.days}일만큼만 셈했어요)`;
        defUsed = defUsed.concat(r.used);
      }
      if (credSp > 0) { const r = privOf(1, RT[1]), v = part ? Math.round(r.total * f0) : r.total; row.taxPrivate += v; row.credSp = credSp; row.sepLimit = r.sepLimit; row.privSp = r.choice; defUsed = defUsed.concat(r.used);
        defParts.push(`배우자 통장에서 꺼낸 ${won(credSp)}: ` + (r.compare ? `한 사람 기준 연 ${won(r.sepLimit)}을 넘어 ${r.choice} ${won(r.creditedTax)}` : `× 배우자 ${spAgeY}세 원천징수 ${pct(r.withholdingRate)} = ${won(r.creditedTax)}`) + ` + 지방소득세 ${won(r.localTax)}`); }
      row.taxPrivate += deferredTax + (row.taxLump || 0);
      if (row.taxPrivate) why.taxPrivate = { title: '사적연금 세금', assume: asm('spread', 'ret', 'law', 'person'), rule: lawsOf(defUsed) + (row.taxLump ? ' · 소득세법 시행령 제40조의2③⑤(한도를 넘기면 연금이 아님) · 제202조의2②(그때 퇴직소득세는 깎이지 않음)' : ''), formula: defParts.join('\n') + `\n합계 ${won(row.taxPrivate)}`, source: basisSrc(defUsed) };

      // 건강보험료: 일하는 동안은 직장(세후 월급에 들어 있음, 앱 가정), 그 뒤 배우자 피부양자 → 못 남으면 지역
      const otOff = OT && (!OT.sell || year <= OT.sell) ? Math.round(OT.official * Math.pow(1 + infl, year - OT.from)) : 0, otBase = Math.round(otOff * FMV), propFull = propHome + otBase;   // otOff: 살지 않는 집·땅의 공시가격
      // 부부 공동명의: 배우자가 직장가입자인 동안은 내 몫만 지역 건강보험 재산(국민건강보험법 제69조⑤·제72조①). 둘 다 지역이면 세대 합산이라 집 전체
      const spouseWork = !(es && gone) && (p.spouseInsuredUntil ? year <= p.spouseInsuredUntil : !!p.spouseInsured), shareOf = p.houseShare && p.houseShare < 1 ? p.houseShare : 1;
      const myBase = es ? Math.round(es.who[0].base) : Math.round(propFull * shareOf), propBase = es ? Math.round(spouseWork ? es.who[0].base : es.who.reduce((t, q) => t + q.base, 0)) : spouseWork ? myBase : propFull;
      row.propBase = propBase; row.propFull = propFull; row.propShared = shareOf < 1 && spouseWork;
      // 집 세금(재산세·종부세): 6월 1일에 가진 사람이 냄
      if (es) {
        const h = es.house; row.taxHouse = h.sum; row.house = h;
        if (h.sum) why.taxHouse = quiet ? null : { title: '집·땅 세금', assume: asm('estate', 'infl', 'law'), rule: ES.LAW.hold, formula: es.items.map(x => `${x.name}: 공시가격 ${won(x.off)} → 세금 매기는 값 ${won(x.base)} → 재산세 ${won(x.tax)}`).join('\n') + `\n재산세를 모두 더하면 한 해 ${won(h.year)}이고, 7월과 9월에 절반씩 내는 것으로 봤어요` + (part ? `. 올해는 ${part.month}월부터 셈해서 ${won(h.july + h.sept)}만 넣었어요` : '') + `\n종부세 ${won(h.jong)}` + (h.jong ? '(농어촌특별세 포함, 한 사람씩 셈한 값을 더함)' : '(기준보다 적어서 안 내요)'), source: '내가 넣은 숫자 · 숫자 표 재산세·종부세 줄' };
      } else if (A.houseTax && propHome > 0) {
        const H = houseLib(), since = p.house ? p.house.year : p.homeNow ? p.homeNow.since : startYear;
        const h = H.yearTax({ base: propHome, year, age, hold: year - since, normal: p.baseRule === '60', startMonth: part ? part.month : 1 });
        row.taxHouse = h.sum; row.house = h;
        why.taxHouse = quiet ? null : { title: '집 세금(재산세)', assume: asm('prop', 'infl', 'house', 'law'), rule: H.lawText('day', 'base', 'rate', 'city', 'jong') + (year > H.H.pt.oneTo && p.baseRule !== '60' ? `\n${H.H.pt.oneTo % 100 + 1}년부터 공시가격에 몇 %를 곱할지는 아직 안 정해져서 ${H.H.pt.oneTo % 100}년과 같다고 봤어요.` : '') + (year > H.H.pt.lowTo ? `\n1주택 낮은 세율은 ${H.H.pt.lowTo % 100}년까지라서 그 뒤는 보통 세율로 셈했어요.` : ''),
          formula: `${OWN && p.baseRule !== '60' ? `공시가격 ${won(h.official)}(넣은 집값으로 어림, 물가만큼 올림) × ${pct(h.base / h.official)}${h.base / h.official < FMV - 0.001 ? '(집이 한 채일 때의 비율)' : ''} = ` : ''}재산세 과세표준 ${won(h.base)}${p.baseRule === '60' ? ` (공시가격의 ${pct(FMV)}로 다시 본 값)` : ''}\n재산세 ${won(h.tax)}${h.low ? ` (1주택 낮은 세율)` : ''} + 지방교육세 ${pct(H.H.pt.edu)} ${won(h.edu)} + 도시지역분 ${pct(H.H.pt.city)} ${won(h.city)} = 한 해 ${won(h.year)}\n7월과 9월에 절반씩 내요` + (part ? `. 올해는 ${part.month}월부터 셈해서 ${won(h.july + h.sept)}만 넣었어요` : '') +
            `\n종부세 ${won(h.jong)}` + (h.jong ? ' (농어촌특별세 포함)' : ` (공시가격이 ${won(h.jongLine)} 이하면 안 내요. 과세표준으로 거꾸로 셈한 공시가격은 약 ${won(h.official)}${year === 2026 ? '. 26년 것은 이 앱이 셈하지 않았어요' : ''})`) + (shareOf < 1 ? '\n공동명의여도 집 전체 재산세는 같아서 부부 몫을 합쳐 넣었어요.' : ''),
          source: SHEET + ' 재산 과세표준 줄(해마다 물가만큼 올림) · 세율은 앱 안 「집 세금」 표' };
      }
      if (A.houseTax && otBase > 0) {
        const H = houseLib(), h = H.yearTax({ base: otBase, year, age, hold: 0, normal: true, many: true, startMonth: part ? part.month : 1 }), w0 = why.taxHouse, t = h.july + h.sept;
        row.taxHouse += t;
        why.taxHouse = quiet ? null : { title: '집 세금(재산세)', assume: [...new Set([...(w0 ? w0.assume : []), ...asm('other', 'infl', 'law')])], rule: w0 ? w0.rule : H.lawText('day', 'base', 'rate', 'city'),
          formula: (w0 ? w0.formula + '\n\n' : '') + `살지 않는 집·땅·상가: 공시가격 약 ${won(otOff)}의 ${pct(FMV)}에 집 재산세율을 매겨 ${won(t)}\n종부세와 땅·상가의 다른 세율은 안 넣었어요`, source: '내가 넣은 숫자 · 세율은 앱 안 「집 세금」 표' };
      }
      // 금융자산 수익: 앱 가정으로 모두 이자·배당으로 보고 원천징수 세금을 뺌
      // 시트 수익률이 세금 뗀 값(returnNet)이면 세금 떼기 전 값으로 되돌려 세금을 한 번만 뺌. 문턱(1천만·2천만원)도 떼기 전 금액으로 봄(소득세법 제16조②·제17조③)
      const finS = gainSp > 0 ? E.financialIncomeTax({ income: gainSp, date: `${year}-12-31` }) : null, fin = E.financialIncomeTax({ income: Math.max(0, gainMe), date: `${year}-12-31` });   // 문턱은 한 해 수익으로 봄
      const pubIn = p.np.isNet ? Math.floor(npYear * (p.np.taxableShare ?? 1)) + publicTaxable : publicTaxable, fm = fin.overComp ? TX.finMore(E, { fin: gainMe, base: TX.pensionIncome(E, pubIn, date) + earned + more0, ded: dd.won, date }) : { more: 0 };   // 기준을 넘는 해에 더 내는 세금
      if (finS) { fin.tax += finS.tax; fin.local += finS.local; fin.total += finS.total; if (finS.overComp) fm.more += TX.finMore(E, { fin: gainSp, base: spInc, ded: spDed, date }).more; }
      if (part) { fin.tax = cut(fin.tax); fin.total = cut(fin.total); fin.local = fin.total - fin.tax; }
      row.finMore = cut(fm.more); row.taxFin = fin.total + row.finMore; row.finOverComp = fin.overComp; row.finHealth = fin.healthCounted; const finHS = finS ? finS.healthCounted : 0;
      if (row.taxFin) why.taxFin = { title: '이자·배당 세금', rule: lawsOf(fin.used) + (fin.overComp ? '\n' + TX.LAW.fin : ''), assume: asm('ret', 'fin', 'law'),
        formula: (A.returnNet ? `시트 수익률 ${pct(A.returnRate)}는 세금 뗀 뒤 값이에요. 세금 떼기 전으로 바꾸면 ${pct(rateG)}예요. 이렇게 세금을 한 번만 빼서, 손에 남는 수익은 ${pct(A.returnRate)} 그대로예요.\n` : '') + `${part ? '기준일' : '연초'} 계좌 밖 금융자산 ${won(assets)} × 수익률 ${pct(rateG)}${pt} = 수익 ${won(row.gain)}\n× ${pct(E.pick('FIN_WH_RATE', date).rows[0].rate)} = 소득세 ${won(fin.tax)} + 지방소득세 ${won(fin.local)} = ${won(fin.total)}` +
          (fin.overComp ? `\n연 ${NUM.row('FIN_COMP_LINE').base / 1e7}천만원을 넘어서 넘는 몫 ${won(fm.over)}을 다른 소득 ${won(fm.base)}과 합쳐요\n합친 세금이 이미 뗀 세금보다 많은 만큼 더 내요: ${won(fm.more)}${pt}(지방소득세까지). 다음 해 5월에 신고해요\n모두 ${won(row.taxFin)}` : ''), source: basisSrc(fin.used) + ' · 수익률은 ' + SHEET + ' 수익률 줄' };
      // 일하는 해에도 더 내는 건강보험료(직접 넣은 사람만): 월급 밖 소득이 기준을 넘는 몫, 월세나 땅 때문에 가족 건강보험에서 빠진 배우자의 몫
      const addH = [], jd = `${year}-01-01`, spN = gone ? 0 : pubSp(), empMe = working && !selfNow, empSp = !gone && row.spouseWage > 0 && spouseWork;
      const putExtra = (who, pub, oth) => { if (!(pub + oth > 0)) return; const x = estLib().extraPremium(E, { pub, oth, date: jd }); if (x.month > 0) addH.push([x.month, `${who}: 월급 밖 소득 ${won(pub + oth)}이 한 해 ${won(x.line)}을 넘은 몫 ${won(x.over)} → 월 ${won(x.month)}`]); };
      if (OWN && empMe) putExtra('나', pubMe, row.finHealth + (rentOth[0] || 0));
      if (OWN && empSp) putExtra('배우자', spN, finHS + (rentOth[1] || 0));
      if (OWN && es && working && selfNow) { const all = E.regionalPremium({ otherIncome: wageYear + (rentOth[0] || 0) + (spouseWork ? 0 : rentOth[1] || 0), propertyBase: propBase, date: jd }).total, paid = E.regionalPremium({ otherIncome: wageYear, propertyBase: propHome, date: jd }).total; if (all > paid) addH.push([all - paid, `월세와 다른 집·땅 때문에 늘어난 지역 건강보험료 월 ${won(all - paid)}`]); }
      if (OWN && es && empMe && es.who[1] && !spouseWork) { const q = es.who[1], oth = rentOth[1] || 0, ok = p.spouse !== 'regional' && !oth && E.dependentCheck({ income: spN, propertyBase: Math.round(q.base), date: jd }).ok;
        if (!ok) { const r = E.regionalPremium({ publicPension: spN, otherIncome: oth, propertyBase: Math.round(q.base), date: jd }).total, r0 = p.spouse === 'regional' ? E.regionalPremium({ publicPension: spN, propertyBase: Math.round(propHome * ((p.estate.homeShare || [1, 0])[1] || 0)), date: jd }).total : 0; if (r > r0) addH.push([r - r0, p.spouse === 'regional' ? `배우자: 월세와 집·땅 때문에 늘어난 건강보험료 월 ${won(r - r0)}` : `배우자: ${oth ? '세금 매기는 월세가 있어서' : '연금이나 재산이 기준을 넘어서'} 내 건강보험에서 빠지고 따로 월 ${won(r)}`]); row.spouseOut = true; } }
      const addMonth = addH.reduce((t, x) => t + x[0], 0);
      if (working) why.health = { title: OWN && p.future && p.future.job === 'self' && !pw ? '건강보험료(버는 돈에서 이미 뺌)' : '건강보험료 0원(직장)', rule: OWN && p.future && p.future.job === 'self' && !pw ? '일하는 동안 내는 건강보험료는, 넣은 돈에서 이미 뺀 것으로 봤어요.' : '국민건강보험법 제69조④(직장가입자는 월급으로 보험료를 매김)', assume: asm('work'), formula: `세후 근로소득 ${won(row.wage)}에 들어 있어 따로 셈하지 않아요 → 0원`, source: SHEET + ' 근로소득 줄' };
      if (!working) {
        // 배우자 직장 건강보험이 먼저, 안 되면 고른 해부터 자녀 직장 건강보험. 자녀 쪽은 부부가 모두 소득 기준 안이어야 함(시행규칙 별표 1의2 제1호라목)
        const byMate = gone ? false : p.spouseInsuredUntil ? year <= p.spouseInsuredUntil : !!p.spouseInsured, kid = !byMate && !!p.kidHealth && year >= p.kidHealth.from, spouseOk = byMate || kid;
        const dep0 = E.dependentCheck({ income: pubMe + row.finHealth + rentYear, propertyBase: myBase, date: `${year}-01-01` }), dep = (rentOth[0] || 0) > 0 ? { ...dep0, ok: false, light: 'red', reason: '세금을 매기는 월세가 있어서 가족 건강보험에 못 올라요' } : dep0;
        const spShop = OWN && p.spouse === 'regional' && !!p.future && p.future.job === 'work' && spAgeY < NUM.n('AS_SP_SHOP');   // 나는 직장인인데 건강보험료를 따로 내는 배우자: 가게 하는 것으로 봄(사업자등록을 하고 버는 돈이 있으면 가족 건강보험에 못 오름)
        const mate = kid && hasSpouse(p) && !gone ? (rentOth[1] || 0) > 0 || (spShop) ? { ok: false } : E.dependentCheck({ income: pubSp(), propertyBase: es ? Math.round(es.who[1].base) : 0, date: `${year}-01-01` }) : null;
        row.dependent = dep.ok && spouseOk && (!mate || mate.ok); row.by = kid ? 'kid' : 'mate';
        row.dependentLight = spouseOk ? mate && !mate.ok ? 'red' : dep.light : 'red';
        row.dependentReason = spouseOk ? dep.ok && mate && !mate.ok ? spShop ? '배우자가 버는 돈이 있어서 부부가 함께 빠져요' : '배우자 소득이 기준을 넘어서 부부가 함께 빠져요' : dep.reason : gone ? '배우자가 먼저 떠난 뒤라 혼자 내요' : p.spouseReason || (p.spouse === 'none' ? '배우자가 없어서 함께 오를 수 없어요' : '배우자가 직장 건강보험이 아니에요');
        if (row.dependent) why.health = { title: '건강보험료 0원(피부양자)', rule: `${kid ? '자녀' : '배우자'} 직장 건강보험의 피부양자로 남아 따로 내지 않아요.\n` + lawsOf(dep.used) + (mate ? '\n국민건강보험법 시행규칙 별표 1의2 제1호라목(부부가 모두 소득 기준 안이어야 함)' : ''), assume: asm(kid ? 'kid' : 'spouse', 'np', 'infl', 'ret', 'law'),
          formula: `피부양자 판정 소득: 공적연금 ${won(pubMe)} + 금융소득(${NUM.T.finHi}원 넘을 때만) ${won(row.finHealth)}${rentYear ? ` + 월세 ${won(rentYear)}` : ''} = ${won(pubMe + row.finHealth + rentYear)}\n소득 기준까지 남은 여유 ${won(dep.incomeRoom)}\n재산 과세표준 ${won(myBase)}${shareOf < 1 ? ' (공동명의 내 몫)' : ''}${mate ? `\n배우자 공적연금 ${won(pubSp())}도 기준 안` : ''}\n→ 피부양자 기준 안이라 0원`,
          source: basisSrc(dep.used) + (kid ? ' · 「내 상황」에서 고른 값' : ' · 배우자 직장 기간은 ' + SHEET + ' 배우자 건보 줄') };
        if (!row.dependent) {
          const spYear = pubSp(), ppYear = whole(row.privatePension), rentHi = Math.round((rentOth[0] || 0) + (spouseWork ? 0 : (rentOth[1] || 0) + finHS));   // rentHi: 쓴 돈을 뺀 월세 소득(배우자 이름 이자까지)
          const prem = E.regionalPremium({ publicPension: pubMe + spYear, privatePension: ppYear, otherIncome: row.finHealth + rentYear + rentHi,
            propertyBase: propBase, rentDeposit: es && es.count ? 0 : rentDepositAt(p, year), date: `${year}-01-01` });
          if (prem.estimated) { row.healthEstimated = true; row.health = (prem.incomePremium + prem.ltc) * 12; } // 재산분은 추정이라 빼고 「추정」 표시
          else row.health = prem.total * 12;
          why.health = { title: '건강보험료(지역가입자)', rule: '피부양자가 못 되는 까닭: ' + row.dependentReason + '\n' + lawsOf(dep.used, prem.used), assume: asm('spouse', 'np', 'infl', 'ret', propBase > 0 && 'prop', 'law'),
            formula: `소득: 공적연금 ${won(pubMe + spYear)} × ${pct(prem.r50)} + 금융소득 ${won(row.finHealth)}${rentYear + rentHi ? ` + 월세 ${won(rentYear + rentHi)}` : ''} + 사적연금 ${won(ppYear)} × ${pct(prem.priv)} = ${won(prem.yearIncome)}\n소득분: ÷ 12 × ${pct(prem.rate)} = 월 ${won(prem.incomePremium)}\n` +
              (prem.propNet > 0 ? `재산분: ${prem.rentBase ? rentTxt(p, prem, year) : `재산 과세표준 ${won(propBase)}${row.propShared ? ' (공동명의 내 몫만)' : ''}`} − 공제 ${won(prem.propDed)} = ${won(prem.propNet)} → ${prem.propGrade}등급 ${prem.propPoints}점 × ${prem.ptWon}원 = 월 ${won(prem.propertyPremium)}\n` : `재산분: ${prem.rentBase ? rentTxt(p, prem, year) + `, 공제 ${won(prem.propDed)} 뒤 ` : '공제 뒤 '}0원\n`) +
              `장기요양: (소득분 + 재산분) × ${pct(prem.ltcRate)} = 월 ${won(prem.ltc)}\n월 합계 × 12 = ${won(row.health)}`,
            source: basisSrc(dep.used, prem.used) + (prem.rentBase ? ' · 전세보증금은 ' + SHEET + ' 전세보증금 줄 또는 「내 상황」에서 고른 값' : OWN ? ' · 재산 과세표준은 넣은 집값으로 어림한 공시가격에 법으로 정한 비율을 곱한 값' : ' · 재산 과세표준은 ' + SHEET + ' 재산 줄') };
          // 임의계속가입: 그만둔 다음 날부터 36개월 동안은 다니던 때 보험료로(고른 안에서만 켜짐)
          const km = p.keepHealth ? keepMonthsIn(E, p.retire.final.date, year) : 0;
          const k = km > 0 ? E.keepPremium({ monthlyPay: p.keepHealth.monthlyPay, publicPension: pubMe, otherIncome: row.finHealth + rentYear + (rentOth[0] || 0), date: `${year}-01-01` }) : null;
          if (k && !(p.keepHealth.auto && k.total >= row.health / 12)) {   // auto: 싼 해에만 씀(언제든 그만둘 수 있음)
            row.keepMonths = km; row.health = k.total * km + Math.round(row.health / 12 * (12 - km));
            why.health = { title: '건강보험료(임의계속가입)', rule: lawsOf(k.used), assume: ['장기요양은 깎기 전 보험료로 셈했어요', '그만두기 전 월급은 퇴직금 셈에 쓴 월평균임금으로 봤어요', ...asm('law')],
              formula: `그만두기 전 월급 ${won(p.keepHealth.monthlyPay)} × ${pct(k.rate)} = ${won(k.full)} → ${pct(k.cut)} 깎아 월 ${won(k.pay)}` + (k.extra ? `\n다른 소득이 연 ${won(k.line)}을 넘은 몫 ${won(k.over)} → 월 ${won(k.extra)}` : '') +
                `\n장기요양 월 ${won(k.ltc)}\n합계 월 ${won(k.total)} × ${km}개월` + (km < 12 ? ' + 나머지 달은 지역 건강보험료' : '') + ` = ${won(row.health)}`, source: basisSrc(k.used) + ' · 월급은 퇴직금 셈의 월평균임금 × 마지막 해 지급률' };
          }
        }
      }

      // 다음 해 5월에 종합소득세 신고가 필요한 까닭(제70조·제73조). 국민연금만 받거나 월급만 받는 해는 저절로 끝남
      row.file = [npYear > 0 && grossY > 0 && 'work', earned > 0 && !grossY && 'biz', (rentYear > 0 || RT.some(r => r.rt || r.shop)) && 'rent', (row.creditedSum > row.sepLimit || row.credSp > row.sepLimit) && 'priv', fin.overComp && 'fin'].filter(Boolean);

      // 생활비(앱 가정: 물가 반영, 은퇴 뒤·75세부터 줄임)와 큰돈
      if (addMonth > 0) { const w0 = why.health; row.health += addMonth * 12; row.healthMore = addMonth * 12;
        why.health = quiet ? null : { title: w0 && !/0원/.test(w0.title) ? w0.title : '건강보험료(더 내는 몫)', rule: [w0 && !working ? w0.rule : '', estLib().LAW.health].filter(Boolean).join('\n'), assume: [...new Set([...((w0 && w0.assume) || []), ...asm(es && 'estate', 'infl', 'law')])], formula: [!working && w0 ? w0.formula : '', ...addH.map(x => x[1]), `한 해 ${won(row.health)}`].filter(Boolean).join('\n'), source: (w0 && w0.source) || '내가 넣은 숫자' }; }
      if (part && row.health) { row.health = cut(row.health); if (why.health) why.health.formula += `\n한 해 금액${pt} = ${won(row.health)}`; }
      const f = age >= LATE ? A.dropAfter75Factor ?? (1 - A.dropAfter75) : year > retireYear ? A.dropAfterRetireFactor ?? (1 - A.dropAfterRetire) : 1, fA = gone ? gone.living : 1;
      row.living = Math.round(p.livingAnnual * Math.pow(1 + (A.inflation || 0), year - livingBase) * f * fA * f0);
      row.big = (p.big || []).filter(b => b.year === year).reduce((s, b) => s + b.amount, 0);
      const fTxt = age >= LATE ? `${NUM.T.late}세부터 줄인 비율` : year > retireYear ? '은퇴 뒤 줄인 비율' : '줄이지 않음';
      why.living = { title: '생활비', rule: '법이 정한 값이 아니에요. 넣은 생활비에 가정을 곱해서 셈해요.', assume: asm('living', gone && 'alone', 'infl'),
        formula: `${livingBase}년 물가 생활비 ${won(p.livingAnnual)} × (1 + 물가 ${pct(A.inflation || 0)})^${year - livingBase}년 × ${Math.round(f * 100) / 100}(${fTxt})${gone ? ` × ${gone.living}(혼자 남은 뒤)` : ''}${pt} = ${won(row.living)}`, source: SHEET + ' 생활비 줄' };
      // 언젠가 끝나는 돈(대출 갚는 돈·학원비): 적은 해까지만, 물가로 올리지도 퇴직 뒤에 줄이지도 않음
      if (p.ending && year <= p.ending.until) { const e = cut(p.ending.monthly * 12); why.living.formula += `\n언젠가 끝나는 돈 월 ${won(p.ending.monthly)} × 12개월${pt} = ${won(e)}\n합계 ${won(row.living + e)}`; why.living.assume = [...why.living.assume, ...asm('ending')]; row.living += e; row.endPay = e; }
      if (es && es.loanPay > 0) { const e = cut(Math.round(es.loanPay)); why.living.formula += `\n세 준 집·땅의 대출로 내는 돈 ${won(es.loanPay)}${pt} = ${won(e)}\n합계 ${won(row.living + e)}`; why.living.assume = [...why.living.assume, ...asm('estate')]; row.living += e; row.debtPay = (row.debtPay || 0) + e; }
      // 다달이 내는 월세: 생활비에 안 넣었으면 더하고, 내 집에 들어가면 그해부터 뺌. 물가만큼 오르고 퇴직해도 안 줄어듦
      if (hl && hl.pay > 0) { const e = cut(Math.round(hl.pay)); why.living.formula += `\n집을 살 때 빌린 돈으로 내는 돈 ${won(hl.pay)}${pt} = ${won(e)}\n합계 ${won(row.living + e)}`; row.living += e; row.debtPay = (row.debtPay || 0) + e; }
      if (p.rentPay) { const q = p.rentPay, in_ = q.until && year > q.until, sg = q.add ? (in_ ? 0 : 1) : in_ ? -1 : 0, e = sg * Math.min(cut(q.monthly * 12 * Math.pow(1 + (A.inflation || 0), year - livingBase)), sg < 0 ? row.living : Infinity); if (e) { why.living.formula += `\n${e > 0 ? '내는 월세를 더해요' : '내 집에 들어가서 월세를 빼요'}: 월 ${won(q.monthly)} × 12개월 × (1 + 물가 ${pct(A.inflation || 0)})^${year - livingBase}년${pt} = ${won(Math.abs(e))}\n합계 ${won(row.living + e)}`; row.living += e; row.rentPaid = e; } }
      if (row.big) why.big = { title: '큰돈', rule: '법으로 셈하지 않고 적어 둔 금액을 그대로 써요.', assume: asm('big'), formula: (p.big || []).filter(b => b.year === year).map(b => `${b.label || b.name || '큰돈'} ${won(b.amount)}`).join('\n') + `\n합계 ${won(row.big)}`, source: SHEET + ' 큰돈 줄' };
      if (fOut.length) { const w0 = why.big; row.big += fSum(fOut); row.moreOut = fSum(fOut); row.moreMon = fSum(fOut.filter(x => x.f.mon)); why.big = { title: w0 ? '큰돈과 더한 돈' : '더한 돈', rule: '법으로 셈하지 않고 적은 금액을 그대로 써요.', assume: [...new Set([...(w0 ? w0.assume : []), ...asm('flowOut', 'infl')])], formula: [w0 && w0.formula.replace(/\n합계 .*$/, ''), fSay(fOut), `합계 ${won(row.big)}`].filter(Boolean).join('\n'), source: [w0 && w0.source, '「내 숫자」에서 더한 돈'].filter(Boolean).join(' · ') }; }

      // 기초연금: 그해 소득과 연초 재산으로 해마다 다시 봄. 세금과 건강보험료에는 안 들어감
      const spAge0 = BP && two && p.spouseBirth ? year - yearOf(p.spouseBirth) : null, ageB = solo && spAge0 !== null ? spAge0 : age, spAge = gone ? null : spAge0;   // 배우자 태어난 해를 알 때만. 모르면 나와 같은 나이
      if (BP && Math.max(ageB, spAge ?? 0) >= BP.LAW.age) {
        const G = (v) => roughLib().gross(v), self = p.future && p.future.job === 'self', H = houseLib(), home = (propHome > 0 ? (p.baseRule === '60' ? propHome / FMV : H.officialFrom(propHome)) : 0) * (es ? 0 : 1) + (es ? es.off : otOff);
        const lumpId = p.lump && accounts.some(a => a.id === p.lump.id && a.startYear === year) ? p.lump.id : null, priv = pays.reduce((t, x) => t + (x.id === lumpId ? 0 : x.pay), 0);
        const b = BP.month({ year, age: ageB, infl, grow: p.basicGrow, couple: two && !gone, np: solo ? row.spouseNp / 12 : npYear ? npMon : 0, npRaw: solo ? row.spouseNp / 12 : npYear ? npMonthAt(year) / npRatio / npMore(year) : 0, npShare: aShare, spNp: row.spouseNp && !gone ? spouseNpAt(year) : 0,
          priv: (whole(priv) + (row.survivor || 0) + whole(row.legacy - (p.legacy ? (p.legacy.extras || []).filter(x => x.year === year).reduce((t, x) => t + x.amount, 0) : 0))) / 12,
          wages: [wageYear && !(self && !pw) ? G(wageYear / 12) : 0, row.spouseWage ? G(whole(row.spouseWage) / 12) : 0].filter(Boolean), biz: (self && !pw ? wageYear / 12 : 0) + rentYear / 12 + (es ? es.who.reduce((t, q) => t + q.rent + q.shop, 0) / 12 : 0), spouseAge: spAge ?? undefined,
          interest: Math.max(0, gainYear) / 12, home, deposit: es ? es.deposit : rentDepositAt(p, year), fin: Math.max(0, row.start) + acWait, debt: hpDebt + (es ? es.debt : 0) + (hl ? hl.left : 0), area: p.basicArea });
        const m0 = ageB === BP.LAW.age ? Number(p.birth.slice(5, 7)) || 1 : 1, m1 = spAge === null ? m0 : spAge === BP.LAW.age ? Number(p.spouseBirth.slice(5, 7)) || 1 : 1, mon = 13 - m0;
        row.basicInfo = b; row.basicMonth = b.me + b.sp; row.basicFrom = !b.sp ? m0 : !b.me ? m1 : Math.min(m0, m1); row.basic = m0 === m1 ? Math.round((b.me + b.sp) * 12 * share(m0)) : Math.round(b.me * 12 * share(m0) + b.sp * 12 * share(m1));
        if (row.basic) why.basic = quiet ? null : basicWhy(BP, b, row, { mon, mon1: 13 - m1, part, asm, area: p.basicArea });
      }
      hpDebt += row.housing;

      // 집 팔거나 줄여 남은 돈(세금·비용·새 집값을 뺀 한 줄, 「집·상속」에서 넣어 본 때만)
      for (const x of p.houseSale || []) if (x.year === year) { row.houseSale += x.amount; why.houseSale = x.why; }
      if (es) for (const x of es.sale) { const w0 = why.houseSale; row.houseSale += Math.round(x.get); why.houseSale = quiet ? null : { title: '집·땅·주식 판 돈', rule: ES.LAW.sell, assume: [...new Set([...(w0 ? w0.assume : []), ...asm('estate', 'infl', 'law')])], formula: (w0 ? w0.formula + '\n\n' : '') + `${x.name}: ${won(x.v)}에 팔아요\n− 세금 ${won(x.tax)} (${x.why})\n− 비용 ${won(x.fee)}${x.dep ? `\n− 돌려줄 보증금 ${won(x.dep)}` : ''}${x.loan ? `\n− 갚을 대출 ${won(x.loan)}` : ''}\n= ${won(x.get)}`, source: '내가 넣은 숫자' }; }
      const back = estLib().depGet(p, year), mv = es ? es.move : back;
      if (mv) { const w0 = why.houseSale; row.houseSale += mv; why.houseSale = quiet ? null : { title: w0 ? w0.title : '보증금 주고받기', rule: w0 ? w0.rule : '법으로 셈하지 않고 적어 둔 금액을 그대로 써요.', assume: [...new Set([...(w0 ? w0.assume : []), ...asm(es && 'estate', back && 'dep')])], formula: (w0 ? w0.formula + '\n\n' : '') + (mv === back ? `내가 낸 보증금 ${won(estLib().depAt(p, year - 1))} → ${won(estLib().depAt(p, year))}\n돌려받아 쓸 수 있는 돈 ${won(back)}` : `세 준 집에 들어가요: 세입자 보증금을 돌려주고 내가 낸 보증금을 돌려받아서 ${won(mv)}`), source: '내가 넣은 숫자' }; }
      if (OT && OT.sell === year) { const v = Math.round(OT.price * Math.pow(1 + infl, year - OT.from)), get = Math.round(v * (1 - SELL_CUT)), w0 = why.houseSale; row.houseSale += get;
        why.houseSale = quiet ? null : { title: w0 ? '집·땅 판 돈' : '살지 않는 집·땅·상가 판 돈', rule: '실제 세금은 산 값, 가진 햇수, 집 수에 따라 달라서 어림으로 뺐어요. 팔기 전에 세무사에게 확인해요.', assume: [...(w0 ? w0.assume : []), ...asm('other', 'infl')], formula: (w0 ? w0.formula + '\n\n' : '') + `${won(OT.price)} × (1 + 물가 ${pct(infl)})^${year - OT.from}년 = ${won(v)}\n− 세금과 비용 ${pct(SELL_CUT)} ${won(v - get)}\n= ${won(get)}`, source: '내가 넣은 숫자' }; }
      // 바로 쓸 돈이 모자라는 해: 연금통장을 깨서 메움. 그해 남은 한도 안은 연금 세금, 넘는 몫이나 아직 연금으로 못 꺼내는 나이는 기타소득세(연금외수령, 소득세법 제129조①6호나목, 시행령 제40조의2⑤)
      const sumOut = () => row.taxRetire + row.taxRent + row.taxPrivate + row.taxPublic + row.taxFin + row.taxHouse + row.health + row.living + row.big + row.contrib, sumIn = () => row.wage + row.spouseWage + row.lump + row.privatePension + row.legacy + row.np + row.spouseNp + row.occ + row.occSp + (row.survivor || 0) + row.housing + row.basic + row.rent + row.extra + row.refund + row.houseSale;
      let need = -(assets + row.gain + sumIn() - sumOut());
      if (need > 0 && accounts.some(a => a.balance > 0)) {
        const said = []; let got = 0, tx = 0;
        for (const a of [...accounts].sort((x, z) => (x.id === 'irp') - (z.id === 'irp'))) {
          if (need <= 0) break; if (!(a.balance > 0)) continue; const sp = spOwn(a), L = row.left[a.id], st = { nonCredited: a.nonCredited, deferred: a.deferred, credited: Math.max(0, a.balance - a.nonCredited - a.deferred), deferredRetTax: a.deferredRetTax, deferredRetIncome: a.deferredRetIncome, nth: L.nth, open: L.open, limitLeft: L.limitLeft };
          const take = (amount) => E.takeTax({ acc: st, amount, cap: 0, age: sp ? spAgeY : age, date, credited: sp ? credSp : creditedSum, publicTaxable: sp ? spPub : publicTaxable, otherIncome: sp ? spEarn + spOver : earned + finOver + more0, personalDeduction: sp ? spDed : dd.won });
          let x = Math.min(a.balance, need), r = take(x); for (let i = 0; i < 12 && x < a.balance && x - r.total < need - 1; i++) { x = Math.min(a.balance, Math.ceil(need + r.total)); r = take(x); }
          const net = x - r.total, o = r.overSplit || { non: 0, def: 0, cred: 0 }, n1 = r.inSplit || { non: 0, def: 0, cred: 0 };
          a.nonCredited -= n1.non + o.non; a.deferred -= n1.def + o.def; a.balance = Math.max(0, a.balance - x); a.credited = Math.max(0, a.balance - a.nonCredited - a.deferred); if (sp) credSp += n1.cred; else creditedSum += n1.cred;
          { const w = pays.find(z => z.id === a.id), f = { fromNon: n1.non + o.non, fromDef: n1.def + o.def, fromCred: n1.cred + o.cred }; if (w) { w.pay += x; for (const k in f) w[k] += f[k]; w.balance = a.balance; w.broke = x; } else pays.push({ id: a.id, name: a.name, pay: x, ...f, balance: a.balance, limitYear: L.limitYear, limit: L.limitLeft === Infinity ? null : L.limitLeft, nth: L.nth, broke: x }); }
          need -= net; got += x; tx += r.total;
          if (!quiet) said.push(`${a.name || a.id}에서 ${won(x)}을 더 꺼내요: ` + [r.inAmt ? `한도 안 ${won(r.inAmt)}은 연금 세금 ${won(r.inDef + r.inCred)}` : '', r.overAmt ? `${L.open ? '한도를 넘는' : '아직 연금으로 못 꺼내는 나이라서'} ${won(r.overAmt)}은 세금 ${won(r.over.total)}(지방소득세까지)` : ''].filter(Boolean).join(', '));
        }
        row.broke = { won: got, tax: tx }; row.privatePension += got; row.taxPrivate += tx;
        if (!quiet) { const a0 = why.privatePension, b0 = why.taxPrivate, law = '소득세법 제129조①6호나목(연금이 아닌 것으로 꺼내면 기타소득세) · 시행령 제40조의2⑤(한도를 넘은 몫)', head = '바로 쓸 돈이 모자라서 연금통장을 깨요';
          why.privatePension = { title: '연금통장에서 꺼냄', rule: [a0 && a0.rule, law].filter(Boolean).join('\n'), assume: (a0 && a0.assume) || asm('spread', 'ret', 'law'), formula: [a0 && a0.formula, head, ...said, `합계 ${won(row.privatePension)}`].filter(Boolean).join('\n'), source: (a0 && a0.source) || SHEET + ' 연금계좌 줄' };
          if (row.taxPrivate) why.taxPrivate = { title: '사적연금 세금', rule: [b0 && b0.rule, law].filter(Boolean).join('\n'), assume: (b0 && b0.assume) || asm('spread', 'ret', 'law'), formula: [b0 && b0.formula, `${head}: 세금 ${won(tx)}`, `합계 ${won(row.taxPrivate)}`].filter(Boolean).join('\n'), source: (b0 && b0.source) || '앱 기준표' }; }
      }
      row.inflow = row.wage + row.spouseWage + row.lump + row.privatePension + row.legacy + row.np + row.spouseNp + row.occ + row.occSp + (row.survivor || 0) + row.housing + row.basic + row.rent + row.extra + row.refund + row.houseSale;
      row.tax = row.taxRetire + row.taxRent + row.taxPrivate + row.taxPublic + row.taxFin + row.taxHouse;
      row.outflow = row.tax + row.health + row.living + row.big + row.contrib;
      assets = assets + row.gain + row.inflow - row.outflow;
      row.end = assets;
      row.accountBal = accounts.reduce((t, a) => t + Math.max(0, a.balance), 0);   // 연금계좌에 남은 돈
      row.endTotal = assets + row.accountBal;
      const nm = { wage: '근로소득', spouseWage: '배우자 월급', lump: '퇴직금', privatePension: '연금계좌', legacy: (p.legacy && p.legacy.name) || '옛 개인연금', np: p.npName || '국민연금', spouseNp: '배우자 국민연금', occ: p.occ && p.occ.me ? OC.PEN[p.occ.me.kind] : '', occSp: p.occ && p.occ.sp ? '배우자 ' + OC.PEN[p.occ.sp.kind] : '', survivor: '유족연금', housing: '주택연금', basic: '기초연금', rent: '월세', extra: '실업급여', refund: '세액공제', houseSale: why.houseSale && why.houseSale.title === '보증금 주고받기' ? '돌려받은 보증금' : '집 판 돈', taxHouse: '집 세금',
        taxRetire: '퇴직소득세', taxRent: '월세 세금', taxPrivate: '사적연금 세금', taxPublic: p.occ ? '연금 세금' : '국민연금 세금', taxFin: '이자·배당 세금', health: '건강보험료', living: '생활비', big: '큰돈', contrib: '연금저축' };
      // 더한 줄의 가정은 그 줄들의 가정을 모은 것
      const from = (ks) => quiet ? [] : [...new Set(ks.filter(k => row[k] && why[k]).flatMap(k => why[k].assume || []))], INS = ['wage','spouseWage','lump','privatePension','legacy','np','spouseNp','occ','occSp','survivor','housing','basic','rent','extra','refund','houseSale'], OUTS = ['taxRetire','taxRent','taxPrivate','taxPublic','taxFin','taxHouse','health','living','big','contrib'];
      const parts = (ks) => ks.filter(k => row[k]).map(k => `${nm[k]} ${won(row[k])}`).join(' + ');
      why.inflow = { title: '들어옴', rule: '앱 계산: 그해 들어오는 돈을 모두 더해요.', assume: from(INS), formula: parts(INS) + ` = ${won(row.inflow)}`, source: '위 줄들' };
      why.outflow = { title: '나감', rule: '앱 계산: 세금·건강보험료·생활비·큰돈·연금저축 넣기를 더해요.', assume: from(OUTS), formula: parts(OUTS) + ` = ${won(row.outflow)}`, source: '위 줄들' };
      why.end = { title: '연말 계좌 밖 현금', rule: '앱 계산: 연초 돈에 수익과 들어온 돈을 더하고 나간 돈을 빼요.', assume: quiet ? [] : [...new Set([AS.ret, AS.infl, ...from(INS), ...from(OUTS)])],
        formula: (part ? `${p.asOf} 잔액에서 시작해 ${part.month}월 ${part.day}일부터 남은 ${part.days}일만 셈해요.\n` : '') + `${part ? '기준일 잔액' : '연초'} ${won(row.start)} + 금융자산 수익 ${won(row.gain)}(수익률 ${pct(rateG)}${pt}${A.returnNet ? ', 세금 떼기 전' : ''}) + 들어옴 ${won(row.inflow)} − 나감 ${won(row.outflow)} = ${won(row.end)}`, source: SHEET + ' 금융자산·수익률 줄' };
      why.accountBal = { title: '연금계좌에 남은 돈', rule: '앱 계산: 꺼내고 남은 돈이 수익률만큼 불어나요.', assume: asm('ret', 'spread', 'contrib', 'law'),
        formula: accounts.filter(a => a.balance > 0).map(a => `${a.name || a.id} ${won(a.balance)}`).join('\n') + `\n합계 ${won(row.accountBal)}`, source: SHEET + ' 연금계좌 줄' };
      row.gap = !working && row.np === 0 && row.occ === 0 && year > retireYear; // 소득 빈 기간
      // 화면에서 월로 볼 때 나누는 달 수와 한 번만 받는 돈(계산에는 쓰지 않음)
      const legStart = p.legacy && (p.legacy.segments || []).find(s => s.from === year && s.fromMonth > 1);
      row.months = { np: year === npStartYear ? npFirstMonths : 12,
        spouseNp: p.spouseNp && year === p.spouseNp.startYear ? 13 - (p.spouseNp.startMonth || 1) : 12, legacy: legStart ? 13 - legStart.fromMonth : 12, housing: hpN, basic: row.basic ? row.basicInfo.me && row.basicInfo.sp && p.spouseBirth ? Math.max(1, row.basic / row.basicMonth) : 13 - row.basicFrom : 12 };
      if (part) { row.months.all = 12 * f0; for (const k of ['np', 'spouseNp', 'legacy', 'housing', 'basic']) row.months[k] = 12 * share(13 - row.months[k]); }
      row.legacyOnce = p.legacy ? (p.legacy.extras || []).filter(x => x.year === year).reduce((s, x) => s + x.amount, 0) : 0;
      rows.push(row);
    }

    // 요약
    const dep = rows.find(r => r.endTotal < 0);   // 연금계좌 잔액까지 합쳐 바닥나는 해
    const sum = (k) => rows.reduce((s, r) => s + (r[k] || 0), 0);
    const income = { wage: sum('wage') + sum('spouseWage'), lump: sum('lump'), privatePension: sum('privatePension'), legacy: sum('legacy'),
      np: sum('np') + sum('spouseNp') + sum('survivor'), housing: sum('housing') };
    if (sum('occ') + sum('occSp')) income.occ = sum('occ') + sum('occSp');
    if (sum('basic')) income.basic = sum('basic');
    if (sum('rent')) income.rent = sum('rent');
    const bf = rows.find(r => r.basic > 0);
    if (sum('houseSale')) income.houseSale = sum('houseSale');
    const totalIn = Object.values(income).reduce((a, b) => a + b, 0);
    const gapYears = rows.filter(r => r.gap).map(r => r.year);
    const depletionAge = dep ? dep.age : null;
    const signal = depletionAge === null ? 'green' : depletionAge >= (A.warnAge || 90) ? 'yellow' : 'red';
    return {
      rows, startYear, npStartYear, npAnnual, notes,
      summary: { depletionYear: dep ? dep.year : null, depletionAge, signal, income, totalIn,
        tax: sum('tax'), health: sum('health'), refund: sum('refund'), living: sum('living'),
        gapFrom: gapYears[0] || null, gapTo: gapYears.length ? gapYears[gapYears.length - 1] : null,
        healthEstimatedYears: rows.filter(r => r.healthEstimated).length, endAssets: assets,
        basicFrom: bf ? bf.age : null, basicMonth: bf ? Math.round(bf.basicMonth / Math.pow(1 + infl, bf.year - (p.livingBaseYear || startYear))) : 0,
        cashShortYear: (rows.find(r => r.broke || r.end < 0) || {}).year || null, brokeTax: rows.reduce((t, r) => t + (r.broke ? r.broke.tax : 0), 0) },
    };
  }

  const roughLib = () => typeof module === 'object' && module.exports ? require('./rough.js') : self.Rough;
  // 기초연금 숫자 근거
  function basicWhy(BP, b, row, o) {
    const p = b.parts, L = BP.LAW, w = (v) => won(Math.round(v)), who = b.couple ? '부부' : '혼자', use = [['국민연금', p.np], ['연금통장과 개인연금', p.priv], ['월급(깎아 준 뒤)', p.work], ['버는 돈과 월세', p.biz], [`이자(월 ${NUM.T.intFree}원 뺀 뒤)`, p.interest], ['집과 모은 돈을 소득으로 바꾼 값', p.asset]].filter(x => Math.round(x[1]) > 0);
    const cuts = [b.me0 < b.full ? `국민연금이 많아서 내 몫은 ${w(b.me0)}` : '', b.both ? `부부가 함께 받아서 각자 ${Math.round((1 - b.k) * 100)}% 덜 받아요` : '', b.edge ? '받을 수 있는 기준과 가까워서 더 줄었어요' : ''].filter(Boolean);
    return { title: '기초연금', rule: BP.TEXT, assume: o.asm('basic', 'infl', 'ret'),
      formula: `소득으로 보는 금액: ${use.length ? use.map(([n, v]) => `${n} ${w(v)}`).join(' + ') : '없음'} = 월 ${w(b.sum)}\n재산은 집에서 ${won(L.area[o.area || 'mid'])}(${AREA[o.area || 'mid']}), 모은 돈에서 ${won(L.finFree)}을 빼고 한 해 ${pct(L.rate)}를 소득으로 봐요\n${row.year}년 기준(${who}): 월 ${w(b.line)}보다 적어서 받아요\n다 받으면 한 사람 월 ${w(b.full)}` + (cuts.length ? '\n' + cuts.join('\n') : '') + `\n${b.me && b.sp && o.mon !== o.mon1 ? `내 몫 월 ${w(b.me)} × ${o.mon}개월 + 배우자 몫 월 ${w(b.sp)} × ${o.mon1}개월` : `${b.both ? `내 몫 ${w(b.me)} + 배우자 몫 ${w(b.sp)} = ` : b.couple && !b.me && b.sp ? '배우자 몫 ' : ''}월 ${w(b.me + b.sp)} × ${o.part ? `남은 ${o.part.days}일치` : (b.me ? o.mon : o.mon1) + '개월'}`} = ${won(row.basic)}`,
      source: '보건복지부 고시 금액(26년)을 물가만큼 올린 값 · 소득과 재산은 이 표의 그해 값' };
  }

  // 임의계속가입 기간(그만둔 다음 날부터 N개월) 가운데 그 해에 드는 달 수
  function keepMonthsIn(E, retireDate, year) {
    const n = E.pick('HI_KEEP_MONTHS', retireDate).rows[0].base, m0 = Number(retireDate.slice(0, 4)) * 12 + Number(retireDate.slice(5, 7));   // 그만둔 다음 달이 0번째
    return Math.max(0, Math.min(m0 + n, (year + 1) * 12) - Math.max(m0, year * 12));
  }

  function propertyBaseAt(p, year) {
    if (Array.isArray(p.propertyBaseByYear)) {
      let v = 0;
      for (const s of p.propertyBaseByYear) if (year >= s.from) v = Math.round(s.value * Math.pow(1 + (s.growth || 0), year - s.from));
      return v;
    }
    return p.propertyBase || 0;
  }

  // 그해 전세보증금: 내 집(재산 과세표준)이 없는 해에만 건강보험 재산으로 봄(시행령 제42조①2호 「주택을 소유하지 않은 지역가입자」)
  function rentDepositAt(p, year) {
    const d = estLib().depAt(p, year);   // 집을 팔고 전세로 옮긴 뒤, 보증금을 줄인 뒤
    return d > 0 && propertyBaseAt(p, year) === 0 ? d : 0;
  }
  const rentTxt = (p, prem, year) => `전세보증금 ${won(rentDepositAt(p, year))} × ${pct(prem.rentRate)} = ${won(prem.rentBase)}`;

  // 두 안 비교: 같은 사람, 손잡이만 바꿔 한 번 더
  function compare(E, profile, patchA, patchB) {
    const apply = (patch) => { const p = clone(profile); patch(p); return p; };
    const x = run(E, apply(patchA)), z = run(E, apply(patchB)), a = x.summary, b = z.summary;
    return { a, b, rowsA: x.rows, rowsB: z.rows, diff: { tax: b.tax - a.tax, health: b.health - a.health, endAssets: b.endAssets - a.endAssets, refund: b.refund - a.refund } };
  }

  return { SELL_CUT, RENT_CUT, run, compare, assumptions, basicSay, hasSpouse, partOf, propertyBaseAt, rentDepositAt, keepMonthsIn };
});
