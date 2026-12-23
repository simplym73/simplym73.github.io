/* 정본 「우리집 재무 기본값」 기본값 탭의 「앱 키」「앱 값」 줄 → 계산 입력(profile)
 * 앱 값 꼴: 숫자 하나, 날짜 하나(YYYY-MM-DD), 또는 「이름:값;이름:값」 목록.
 * 시트에 없는 값은 「앱 가정」으로 채우고 assumed 목록에 남긴다(화면에 그대로 보임).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.SheetProfile = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const num = (v) => Number(String(v).replace(/[,\s원]/g, ''));
  function pairs(v) {                       // "a:1;b:2" → {a:'1', b:'2'}
    const o = {};
    String(v || '').split(';').forEach(s => { const i = s.indexOf(':'); if (i > 0) o[s.slice(0, i).trim()] = s.slice(i + 1).trim(); });
    return o;
  }
  const yearMap = (o) => Object.keys(o).filter(k => /^\d{4}$/.test(k)).map(k => ({ year: Number(k), amount: num(o[k]) }));

  function build(rows) {
    const kv = {}; const src = {};
    for (const r of rows) if (r.key) { kv[r.key] = r.value; src[r.key] = r; }
    const assumed = [], missing = [];
    const need = (k) => { if (kv[k] === undefined || kv[k] === '') { missing.push(k); return null; } return kv[k]; };

    const birth = need('birth_self');
    const retireDate = need('retire_date');
    const retireYear = Number(String(retireDate).slice(0, 4));

    // 근로소득(세후): 「연도:금액」은 그 해부터 다음 값까지, 「끝」 해까지
    const w = pairs(need('wage_net')), wageNet = {};
    const steps = yearMap(w).sort((a, b) => a.year - b.year), wEnd = num(w['끝'] || retireYear);
    steps.forEach((s, i) => { const to = i + 1 < steps.length ? steps[i + 1].year - 1 : wEnd; for (let y = s.year; y <= to; y++) wageNet[y] = s.amount; });
    // 임금피크(26.12.23 JK): 임금피크 전 마지막 해 소득 × 연도별 지급률(시트 wagepeak_by_year)
    const wpy = yearMap(pairs(kv['wagepeak_by_year'])).sort((a, b) => a.year - b.year);
    if (wpy.length) {
      const peakBase = wageNet[wpy[0].year - 1] || 0;
      wpy.forEach(r => { if (r.year <= wEnd) wageNet[r.year] = Math.round(peakBase * r.amount); });
    }

    // 퇴직금: 중간정산(임금피크 진입 때)과 정년
    const rp = pairs(need('retire_plan')), svc = need('service_start');
    const midYear = num(rp['중간정산연도']);
    const retire = {
      mid: rp['중간정산'] ? { date: `${midYear - 1}-12-31`, payYear: midYear, start: svc, amount: num(rp['중간정산']), toIRP: rp['중간정산IRP'] === '1' } : null,
      final: { date: retireDate, start: `${midYear || Number(String(svc).slice(0, 4))}-01-01`, amount: num(rp['정년'] || 0), toIRP: true },
      irpStartYear: retireYear + 1, irpYears: 10,
    };
    assumed.push('IRP는 정년 다음 해부터 10년에 나눠 꺼냄', '정년 퇴직금도 IRP로 옮김');

    // 연금저축(NH)
    const nh = pairs(need('acct_nh'));
    const accounts = [{ id: 'nh', name: '연금저축', balance: num(nh['잔액'] || 0), nonCredited: 0,
      startYear: Math.max(num(nh['개시']), retireYear + 1), years: num(nh['햇수'] || 20),
      contrib: { annual: num(nh['납입'] || 0), from: 2026, to: num(nh['납입끝'] || retireYear) } }];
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
    const npObj = { monthlyAtStart: num(np['월']), startMonth: Number(npStart.slice(5, 7)) || 1, isNet: np['세후'] === '1', taxableShare: 1 };
    if (npObj.isNet) assumed.push('국민연금 예상액이 세후 값이라 국민연금 세금은 다시 셈하지 않음');
    const sn = pairs(kv['np_spouse']);
    const spouseNp = sn['개시'] ? { startYear: Number(sn['개시'].slice(0, 4)), startMonth: Number(sn['개시'].slice(5, 7)) || 1, monthly: num(sn['월']) } : null;

    // 집·주택연금·자산
    const hb = pairs(kv['house_buy']), houseYear = yearMap(hb)[0];
    const big = [];
    if (houseYear) {
      const cost = Math.round(houseYear.amount * (1 + num(hb['부대'] || 0)) - num(kv['jeonse'] || 0));
      big.push({ year: houseYear.year, amount: cost, name: '집 구입(전세금 돌려받은 뒤)' });
    }
    yearMap(pairs(kv['big'])).forEach(b => big.push({ year: b.year, amount: b.amount, name: '큰돈' }));
    const tv = pairs(kv['travel']);
    if (tv['격년홀수']) for (let y = 2027; y <= num(tv['끝'] || 2045); y += 2) big.push({ year: y, amount: num(tv['격년홀수']), name: '여행' });
    const hp = pairs(kv['housing_pension']);
    const lv = pairs(need('living'));

    const profile = {
      birth, startYear: 2026, wageNet, retire, accounts, legacy, np: npObj, spouseNp,
      housing: hp['개시'] ? { from: num(hp['개시']), monthly: num(hp['월']) } : null,
      extraIncome: yearMap(pairs(kv['unemployment'])).map(x => ({ ...x, name: '실업급여' })),
      assets: num(need('assets_fin')) + num(kv['isa'] || 0),
      livingAnnual: num(lv['월']) * 12, big,
      propertyBaseByYear: houseYear ? [{ from: houseYear.year, value: num(kv['dep_property_base'] || 0), growth: num(lv['물가'] || 0) }] : [], // 26.12.23 JK: 재산 과표는 해마다 물가(생활비 줄 물가)만큼 올림
      spouseInsuredUntil: num(kv['spouse_insured_until'] || 0) || null,
      assume: { returnRate: num(need('return_rate')), inflation: num(lv['물가'] || 0), dropAfterRetireFactor: num(lv['은퇴후'] || 0.85),
        dropAfter75Factor: num(lv['75세부터'] || 0.75), horizonAge: 100, warnAge: 90 },
    };
    assumed.push('ISA는 금융자산에 합침');
    return { profile, assumed, missing, src };
  }

  return { build, pairs };
});
