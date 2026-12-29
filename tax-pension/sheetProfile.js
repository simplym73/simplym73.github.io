/* 정본 「우리집 재무 기본값」 기본값 탭의 「앱 키」「앱 값」 줄 → 계산 입력(profile)
 * 앱 값 꼴: 숫자 하나, 날짜 하나(YYYY-MM-DD), 또는 「이름:값;이름:값」 목록.
 * 시트에 없는 값은 「앱 가정」으로 채우고 assumed 목록에 남긴다(화면에 그대로 보임).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./numbers-read.js'));
  else root.SheetProfile = factory(root.TaxPensionNumbers);
})(typeof self !== 'undefined' ? self : this, function (NUM) {
  'use strict';
  const allLib = () => typeof module === 'object' && module.exports ? require('./all-numbers.js') : self.AllNumbers;

  const num = (v) => Number(String(v).replace(/[,\s원]/g, ''));
  function pairs(v) {                       // "a:1;b:2" → {a:'1', b:'2'}
    const o = {};
    String(v || '').split(';').forEach(s => { const i = s.indexOf(':'); if (i > 0) o[s.slice(0, i).trim()] = s.slice(i + 1).trim(); });
    return o;
  }
  const yearMap = (o) => Object.keys(o).filter(k => /^\d{4}$/.test(k)).map(k => ({ year: Number(k), amount: num(o[k]) }));

  // 「기준일」 칸(26.01.31 또는 2026-01-31) → 2026-01-31. 날짜가 아니면 null
  function dateOf(v) {
    const m = /^\s*(\d{2}|\d{4})[.\-/]\s*(\d{1,2})[.\-/]\s*(\d{1,2})/.exec(String(v || ''));
    if (!m || +m[2] < 1 || +m[2] > 12 || +m[3] < 1 || +m[3] > 31) return null;
    return `${m[1].length === 2 ? '20' + m[1] : m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`;
  }
  const short = (d) => d ? d.slice(2).replace(/-/g, '.') : '';

  // opt.today: 금융자산 줄에 기준일이 없을 때 대신 쓰는 오늘 날짜(YYYY-MM-DD)
  function build(rows, opt) {
    const kv = {}; const src = {};
    for (const r of rows) if (r.key) { kv[r.key] = r.value; src[r.key] = r; }
    const assumed = [], missing = [], notices = [];
    const asOfOf = (k) => src[k] ? dateOf(src[k].asOf) : null;
    const need = (k) => { if (kv[k] === undefined || kv[k] === '') { missing.push(k); return null; } return kv[k]; };

    // 잔액 기준일: 이 날 다음 날부터만 소득·지출을 셈한다. 앞의 몫은 잔액에 이미 들어 있다(26.12.24 고침)
    let asOf = asOfOf('assets_fin');
    if (!asOf && opt && opt.today) { asOf = opt.today; notices.push('시트 금융자산 줄에 기준일이 없어서 오늘 잔액으로 봤어요.'); }
    const startYear = !asOf ? 2026 : asOf.slice(5) === '12-31' ? Number(asOf.slice(0, 4)) + 1 : Number(asOf.slice(0, 4));

    const birth = need('birth_self');
    const retireDate = need('retire_date');
    const retireYear = Number(String(retireDate).slice(0, 4));

    // 근로소득(세후): 「연도:금액」은 그 해부터 다음 값까지, 「끝」 해까지
    const w = pairs(need('wage_net')), wageNet = {};
    const steps = yearMap(w).sort((a, b) => a.year - b.year), wEnd = num(w['끝'] || retireYear);
    steps.forEach((s, i) => { const to = i + 1 < steps.length ? steps[i + 1].year - 1 : wEnd; for (let y = s.year; y <= to; y++) wageNet[y] = s.amount; });
    // 임금피크(26.12.23 JK): 임금피크 전 마지막 해 소득 × 연도별 지급률(시트 wagepeak_by_year)
    const wageWhy = {};
    const wpy = yearMap(pairs(kv['wagepeak_by_year'])).sort((a, b) => a.year - b.year);
    if (wpy.length) {
      const peakBase = wageNet[wpy[0].year - 1] || 0;
      wpy.forEach(r => { if (r.year <= wEnd) wageNet[r.year] = Math.round(peakBase * r.amount); });
      wpy.forEach(r => { if (r.year <= wEnd) wageWhy[r.year] = `임금피크 전 마지막 소득 ${Math.round(peakBase).toLocaleString('ko-KR')}원 × ${r.year}년 지급률 ${Math.round(r.amount * 100)}% = ${wageNet[r.year].toLocaleString('ko-KR')}원`; });
    }

    // 퇴직금: 중간정산(임금피크 진입 때)과 정년
    const rp = pairs(need('retire_plan')), svc = need('service_start');
    const midYear = num(rp['중간정산연도']);
    const finalStart = `${midYear || Number(String(svc).slice(0, 4))}-01-01`;
    // 정년 때 잔여(26.12.23 JK 「회사 조회값대로」): 「규정」이면 월평균임금 × 마지막 해 임금피크 지급률 × 중간정산 뒤 근속연수
    let finalAmount = num(rp['정년'] || 0), finalCalc = null;
    if (rp['정년'] === '규정') {
      const avg = num(rp['월평균임금'] || 0);
      const lastRate = wpy.length ? wpy[wpy.length - 1].amount : 1;
      const months = (retireYear - Number(finalStart.slice(0, 4))) * 12 + Number(String(retireDate).slice(5, 7)) - Number(finalStart.slice(5, 7)) + 1;
      finalAmount = Math.round(avg * lastRate * months / 12);
      finalCalc = { avg, lastRate, years: months / 12 };
    }
    const retire = {
      mid: rp['중간정산'] ? { date: `${midYear - 1}-12-31`, payYear: midYear, start: svc, amount: num(rp['중간정산']), toIRP: rp['중간정산IRP'] === '1' } : null,
      final: { date: retireDate, start: finalStart, amount: finalAmount, toIRP: true },
      irpStartYear: retireYear + 1, irpYears: NUM.n('RG_IRP_YEARS'),
      // 「내 상황 고르기」에서 퇴직금을 다시 셈할 때 쓰는 값(그냥 볼 때는 안 씀)
      serviceStart: svc, avgMonthly: rp['월평균임금'] ? num(rp['월평균임금']) : null, peakRates: wpy,
    };
    // 숫자 근거(화면 팝업): 규정·계산식·출처
    const why = [];
    if (retire.mid) why.push({ id: 'retire_mid', title: '중간정산 퇴직금', value: retire.mid.amount,
      rule: '근로자퇴직급여 보장법 제8조① 계속근로기간 1년에 30일분 이상 평균임금, ② 주택구입 등 사유로 퇴직 전에 미리 정산', 
      formula: `회사 예상퇴직금 조회값(${retire.mid.date} 기준, 세전) 그대로 · ${retire.mid.payYear}년에 받아 ${retire.mid.toIRP ? 'IRP로 옮김' : '바로 받음'}`,
      assume: ['회사에서 조회한 예상 금액 그대로 받아요. 실제 금액은 그때 월급으로 정해져요'],
      source: '시트 「기본값」 retire_plan 줄(회사 예상퇴직금 조회 줄에서 옮김)' });
    if (finalCalc) why.push({ id: 'retire_final', title: '정년 때 남은 퇴직금', value: finalAmount,
      rule: '근로자퇴직급여 보장법 제8조① 계속근로 1년에 30일분 평균임금 · ② 중간정산 뒤 계속근로기간은 정산 시점부터 새로 셈',
      formula: `월평균임금 ${finalCalc.avg.toLocaleString('ko-KR')}원 × 마지막 해 임금피크 지급률 ${Math.round(finalCalc.lastRate * 100)}% × 중간정산 뒤 근속 ${finalCalc.years}년 = ${finalAmount.toLocaleString('ko-KR')}원`,
      assume: ['임금피크 동안 평균 월급이 지급률만큼 줄어요', '월평균임금은 지금 조회한 값이 퇴직 때까지 그대로예요'],
      source: '시트 「기본값」 retire_plan·wagepeak_by_year 줄' });
    if (wpy.length) why.push({ id: 'wagepeak', title: '임금피크 기간 근로소득', value: wpy.map(r => wageNet[r.year]).reduce((a, b) => a + b, 0),
      rule: '회사 임금피크 규정 [별표10] 기본연봉 지급률(1·2·3년차)',
      formula: wpy.map(r => `${r.year}년 ${Math.round(wageNet[wpy[0].year - 1] / 10000).toLocaleString('ko-KR')}만원 × ${Math.round(r.amount * 100)}% = ${Math.round(wageNet[r.year] / 10000).toLocaleString('ko-KR')}만원`).join(' · '),
      assume: ['지급률은 세금 떼기 전 기본연봉에 걸리는 비율인데, 세금 뗀 월급에 그대로 곱했어요', '임금피크 전까지 월급은 적어 둔 금액 그대로예요'],
      source: '시트 「기본값」 wage_net(임금피크 전 마지막 소득)·wagepeak_by_year 줄' });

    assumed.push(`IRP는 정년 다음 해부터 ${NUM.n('RG_IRP_YEARS')}년에 나눠 꺼냄`, '정년 퇴직금도 IRP로 옮김');

    // 연금저축(NH)
    const nh = pairs(need('acct_nh')), nhAsOf = asOfOf('acct_nh'), nhOpen = Number(String(nh['가입'] || '').slice(0, 4)) || null;
    const nhAnnual = num(nh['납입'] || 0), nhEnd = num(nh['납입끝'] || retireYear), manW = (v) => Math.round(v / 10000).toLocaleString('ko-KR') + '만원';
    let nhBal = num(nh['잔액'] || 0), nhPaid = 0;
    if (asOf) {
      // 잔액 기준일까지 그해에 이미 넣은 돈: 「올해납입」 값 → 그해에 연 계좌면 잔액 → 둘 다 아니면 지난 날만큼 고르게 넣은 것으로 봄
      const at = nhAsOf || asOf, y = Number(at.slice(0, 4)), days = (Date.UTC(y, Number(at.slice(5, 7)) - 1, Number(at.slice(8, 10))) - Date.UTC(y - 1, 11, 31)) / 864e5;
      const paid = nhAnnual && y <= nhEnd ? nh['올해납입'] !== undefined ? num(nh['올해납입']) : nhOpen === y ? nhBal : Math.round(nhAnnual * Math.min(1, days / 365)) : 0;
      if (nhAnnual && y <= nhEnd && nh['올해납입'] === undefined && nhOpen !== y) notices.push(`${y}년에 이미 넣은 연금저축을 ${manW(paid)}으로 어림했어요. 시트 연금저축 줄의 앱 값에 「올해납입:금액」을 적으면 정확해져요.`);
      if (y < startYear) {        // 연금저축 잔액이 금융자산보다 앞선 해의 값: 그사이 계획대로 넣은 것으로 보고 잔액에 더함
        const add = Math.max(0, (y <= nhEnd ? nhAnnual - paid : 0)) + nhAnnual * Math.max(0, Math.min(startYear - 1, nhEnd) - y);
        if (add) { nhBal += add; notices.push(`연금저축 잔액은 ${short(at)} 값이라, ${startYear - 1}년까지 계획대로 ${manW(add)}을 더 넣은 것으로 봤어요. 시트에서 연금저축 잔액도 고쳐 주세요.`); }
      } else {
        nhPaid = y === startYear ? paid : 0;
        if (at > asOf && paid >= 1000000) notices.push(`연금저축 잔액(${short(at)})이 금융자산(${short(asOf)})보다 새 값이에요. 그사이 넣은 돈이 금융자산에서 안 빠졌을 수 있으니, 금융자산과 기준일도 고쳐 주세요.`);
      }
    }
    const accounts = [{ id: 'nh', name: '연금저축', balance: nhBal, nonCredited: 0, openDate: nh['가입'] || null,
      startYear: Math.max(num(nh['개시']), retireYear + 1), years: num(nh['햇수'] || 20),
      contrib: { annual: nhAnnual, from: nhOpen || startYear, to: nhEnd, ...(nhPaid ? { paid: { year: startYear, amount: nhPaid } } : {}) } }];
    assumed.push('연금저축은 일하는 동안 꺼내지 않고 정년 다음 해부터 꺼냄');

    // 옛 개인연금(삼성, 비과세): 기본 종신 + 장수우대(끝 나이까지) + 축하금
    const by = Number(String(birth).slice(0, 4));
    const sm = pairs(kv['acct_samsung_legacy']);
    const legacy = sm['개시'] ? {
      name: '옛 개인연금',
      // 개시는 「YYYY-MM」처럼 달까지 적을 수 있음(첫 해는 그 달부터만 셈)
      segments: [{ from: Number(String(sm['개시']).slice(0, 4)), fromMonth: Number(String(sm['개시']).slice(5, 7)) || 1, to: by + 120, annual: num(sm['기본']) },
        { from: Number(String(sm['개시']).slice(0, 4)), fromMonth: Number(String(sm['개시']).slice(5, 7)) || 1, to: by + num(sm['장수끝나이']), annual: num(sm['장수우대']) }],
      extras: Object.keys(sm).filter(k => /^축하금\d+$/.test(k)).map(k => ({ year: by + Number(k.slice(3)), amount: num(sm[k]) })),
    } : null;

    // 국민연금
    const np = pairs(need('np_self')), npStart = String(np['개시'] || '');
    const npObj = { monthlyAtStart: num(np['월']), startMonth: Number(npStart.slice(5, 7)) || 1, isNet: np['세후'] === '1', taxableShare: 1,
      quoteYear: Number((asOfOf('np_self') || '').slice(0, 4)) || startYear };   // 월액을 조회한 해
    if (num(np['기준해'] || 0)) npObj.baseYear = num(np['기준해']);   // 월액이 그해 돈 기준이면 앱 값에 「기준해:2026」처럼 적음
    const sn = pairs(kv['np_spouse']);
    const spouseNp = sn['개시'] ? { startYear: Number(sn['개시'].slice(0, 4)), startMonth: Number(sn['개시'].slice(5, 7)) || 1, monthly: num(sn['월']) } : null;

    // 집·주택연금·자산
    const hb = pairs(kv['house_buy']), houseYear = yearMap(hb)[0];
    const big = [];
    if (houseYear) {
      const cost = Math.round(houseYear.amount * (1 + num(hb['부대'] || 0)) - num(kv['jeonse'] || 0));
      big.push({ year: houseYear.year, amount: cost, name: '집 구입(전세금 돌려받은 뒤)', house: true });
    }
    const bigKv = pairs(kv['big']); yearMap(bigKv).forEach(b => big.push({ year: b.year, amount: b.amount, name: '큰돈', ...(bigKv['이름' + b.year] ? { label: String(bigKv['이름' + b.year]).slice(0, 14) } : {}) }));   // label: 시트에 적어 둔 이름. 시트가 이어진 폰에서만 보임
    const tv = pairs(kv['travel']);
    if (tv['격년홀수']) for (let y = startYear % 2 ? startYear : startYear + 1; y <= num(tv['끝'] || 2045); y += 2) big.push({ year: y, amount: num(tv['격년홀수']), name: '여행' });
    const hp = pairs(kv['housing_pension']);
    const lv = pairs(need('living'));

    const profile = {
      src: 'sheet', birth, ...(/^\d{4}(-\d{2}(-\d{2})?)?$/.test(String(kv['birth_spouse'] || '').trim()) ? { spouseBirth: String(kv['birth_spouse']).trim() } : {}), startYear, asOf, livingBaseYear: num(lv['기준해'] || 0) || Number((asOfOf('living') || '').slice(0, 4)) || startYear, wageNet, wageWhy, retire, accounts, legacy, np: npObj, spouseNp,
      housing: hp['개시'] ? { from: num(hp['개시']), monthly: num(hp['월']) } : null,
      house: houseYear ? { year: houseYear.year, price: houseYear.amount, extraRate: num(hb['부대'] || 0), jeonse: num(kv['jeonse'] || 0) } : null,
      deposit: num(kv['jeonse'] || 0),   // 전세보증금 — 내 집이 없는 해의 지역 건강보험료 재산분에 씀
      extraIncome: yearMap(pairs(kv['unemployment'])).map(x => ({ ...x, name: '실업급여' })),
      assets: num(need('assets_fin')) + num(kv['isa'] || 0),
      // 첫 화면 「지금 금융자산」 카드용(계산에는 안 씀)
      money: { inside: [{ name: '금융자산', amount: num(kv['assets_fin'] || 0), asOf }, ...(num(kv['isa'] || 0) ? [{ name: 'ISA', amount: num(kv['isa']), asOf: asOfOf('isa') }] : [])],
        outside: [...(num(kv['jeonse'] || 0) ? [{ name: '전세보증금', amount: num(kv['jeonse']), asOf: asOfOf('jeonse') }] : []), { name: '연금저축', amount: num(nh['잔액'] || 0), asOf: nhAsOf }], notices },
      isa: num(kv['isa'] || 0),          // 금융자산에 합쳐져 있는 ISA 몫 — 만기 돈 옮기기 비교에만 씀
      livingAnnual: num(lv['월']) * 12, big,
      propertyBaseByYear: houseYear ? [{ from: houseYear.year, value: num(kv['dep_property_base'] || 0), growth: num(lv['물가'] || 0) }] : [], // 26.12.23 JK: 재산 과표는 해마다 물가(생활비 줄 물가)만큼 올림
      spouseInsuredUntil: num(kv['spouse_insured_until'] || 0) || null,
      assume: { returnRate: num(need('return_rate')), returnNet: true, houseTax: true,   // 수익률은 세후 값(26.12.23 JK), 재산세를 해마다 넣음(26.12.24 JK)
         inflation: num(lv['물가'] || 0), dropAfterRetireFactor: num(lv['은퇴후'] || 1 - NUM.n('AS_LESS', 1)),
        dropAfter75Factor: num(lv['75세부터'] || 1 - NUM.n('AS_LESS', 2)), horizonAge: 100, warnAge: 90 },
    };
    assumed.push('ISA는 금융자산에 합침');
    why.push({ id: 'return_rate', title: '금융자산 수익률', value: null, rule: '법이 정한 값이 아니에요.', assume: [`해마다 ${(profile.assume.returnRate * 100).toFixed(1)}%씩 불어나요. 해마다 똑같이 불어난다고 봤지만 실제로는 오르내려요`],
      formula: `해마다 금융자산 × ${(profile.assume.returnRate * 100).toFixed(1)}%(세금 뗀 뒤)\n앱은 이것을 세금 떼기 전 값으로 바꾼 뒤 이자·배당 세금 ${NUM.T.fin}%와 지방소득세를 한 번만 빼요. 그래서 손에 남는 수익은 시트 값 그대로예요.\n건강보험료·종합과세 문턱은 세금 떼기 전 금액으로 봐요.\n연금계좌 안의 돈도 시트 값대로 불어나는 것으로 봐요.`,
      source: '시트 「기본값」 return_rate 줄' });
    if (asOf) assumed.push(`${short(asOf)} 잔액에서 시작해 그다음 날부터 셈함(그해 월급·생활비·수익은 남은 날만큼만)`);
    // 시트에 저장한 더한 돈(앱 키 add_숫자). 없으면 그대로
    return { profile: allLib().withKept(profile, rows, Number(((opt && opt.today) || asOf || '2026').slice(0, 4))), assumed, missing, src, why, notices };
  }

  return { build, pairs, dateOf };
});
