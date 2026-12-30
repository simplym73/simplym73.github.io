/* 세금·연금 미리 준비 앱 — 「내 상황 고르기」 (26.12.24)
 * 시트에서 읽은 입력(profile)에 화면에서 고른 답(picks)만 덧입혀 새 입력을 만든다.
 * - 아무것도 안 고르면(picks = {}) 입력을 그대로 돌려준다 → 결과가 시트 값과 똑같다.
 * - 시트는 고치지 않는다. 고른 답은 화면 쪽에서 이 폰에만 저장한다.
 * - 법정 숫자는 engine(숫자 표)에서만 읽는다. 사람 숫자는 이 파일에 적지 않는다.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./numbers-read.js'), require('./add-income.js'), require('./np-more.js'), require('./occ.js'));
  else root.TaxPensionScenario = factory(root.TaxPensionNumbers, root.AddIncome, root.NpMore, root.Occ);
})(typeof self !== 'undefined' ? self : this, function (NUM, AI, NM, OCC) {
  'use strict';

  const PA = NUM.n('PEN_OPEN_AGE'), PY = NUM.n('PEN_OPEN_YEARS'), OLD_END = NUM.ymd('PEN_OLD_DATE'), IRP_Y = NUM.n('RG_IRP_YEARS');   // 연금통장을 꺼낼 수 있는 나이·가입 햇수, 옛 규칙을 쓰는 가입일 끝, 퇴직금을 나눠 꺼내는 햇수
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const yearOf = (d) => Number(String(d).slice(0, 4));
  const won = (n) => Math.round(n).toLocaleString('ko-KR') + '원';
  const man = (n) => Math.round(n / 10000).toLocaleString('ko-KR') + '만원';
  const isPs = (a) => a.id !== 'irp' && a.owner !== 'sp';   // 배우자 통장은 내 계획에 안 섞음
  // 연금 꺼내는 계획(plan.js)은 해마다 표를 함께 써야 해서 쓸 때 찾는다
  const planLib = () => typeof module === 'object' && module.exports ? { L: require('./plan.js'), P: require('./projection.js') } : { L: self.TaxPensionPlan, P: self.TaxPensionProjection };

  const P0 = () => planLib().P, roughLib = () => typeof module === 'object' && module.exports ? require('./rough.js') : self.Rough;
  const houseLib = () => typeof module === 'object' && module.exports ? require('./house-plan.js') : self.TaxPensionHouse;
  // 주택연금을 처음 고를 때의 나이: 65세(그보다 나이가 많으면 고를 수 있는 가장 이른 나이)
  const HP_START = NUM.n('AS_HP_START'), KID_AGE = NUM.n('AS_KID_AGE'), ALONE = { age: NUM.n('AS_ALONE_AGE'), liv: Math.round(NUM.n('AS_ALONE_LIVING') * 100) };
  const hpStart = (p, nowYear) => p.housing ? p.housing.from - yearOf(p.birth) : Math.max(HP_START, AI.minAge(p, houseLib(), nowYear) || 0);

  // 근속 달 수: 한 달이 안 되는 끝수는 한 달로(회사 예상퇴직금 조회와 같은 셈)
  function svcMonths(start, end) {
    const s = new Date(start + 'T00:00:00Z'), e = new Date(end + 'T00:00:00Z'); e.setUTCDate(e.getUTCDate() + 1);
    const m = (e.getUTCFullYear() - s.getUTCFullYear()) * 12 + e.getUTCMonth() - s.getUTCMonth();
    return m + (e.getUTCDate() > s.getUTCDate() ? 1 : 0);
  }
  const dayAfter = (d) => { const x = new Date(d + 'T00:00:00Z'); x.setUTCDate(x.getUTCDate() + 1); return x.toISOString().slice(0, 10); };

  // 사람과 시트에서 바로 나오는 사실
  function facts(p, E, nowYear) {
    const by = yearOf(p.birth), r = p.retire || {}, mid = r.mid && r.mid.amount ? r.mid : null, fin = r.final;
    const midYear = mid ? (mid.payYear || yearOf(mid.date)) : null;
    const rates = r.peakRates || [];
    const peakStart = rates.length ? rates[0].year : mid ? yearOf(mid.date) + 1 : null;
    const svcStart = r.serviceStart || (mid ? mid.start : fin.start);
    const avg = r.avgMonthly || (mid ? mid.amount / (svcMonths(mid.start, mid.date) / 12) : fin.amount ? fin.amount / (svcMonths(fin.start, fin.date) / 12) : 0);
    const aRow = E.pick('NP_A_VALUE', `${nowYear}-12-31`).rows[0];
    return { by, age: nowYear - by, nowYear, retireYear: yearOf(fin.date), mid, midYear, rates, peakStart, svcStart, avg,
      npBase: by + E.npStartAge(by, `${Math.max(by + 60, 2008)}-01-01`).age, aValue: aRow.rate, workCut: aRow.rate + E.pick('NP_WORK_CUT', `${nowYear}-12-31`).rows[0].base };
  }
  function rateAt(f, y) {
    if (!f.rates.length || y < f.rates[0].year) return 1;
    let v = 1; for (const r of f.rates) if (y >= r.year) v = r.amount;
    return v;
  }
  // 연금계좌에서 처음 꺼낼 수 있는 해: 55세, 가입 5년(퇴직금이 든 계좌는 5년 조건 없음) — 시행령 제40조의2③1·2호
  function eligibleYear(a, by) {
    const y55 = by + PA;
    if (a.id === 'irp' || !a.openDate) return y55;
    return Math.max(y55, yearOf(a.openDate) + PY);
  }

  // 시트 값에서 미리 골라 둘 답
  function defaults(p, E, nowYear) {
    const f = facts(p, E, nowYear), r = p.retire;
    const ps = (p.accounts || []).find(isPs), irp = (p.accounts || []).find(a => a.id === 'irp');
    const ways = [r.mid && r.mid.amount ? !!r.mid.toIRP : null, r.final && r.final.amount ? !!r.final.toIRP : null].filter(x => x !== null);
    const early = p.np.earlyMonths || 0, defer = p.np.deferMonths || 0;
    const spouseOn = p.spouseInsuredUntil ? true : !!p.spouseInsured;
    const plan = p.house || null;
    const npStartNow = f.npBase + Math.round((defer - early) / 12);
    return {
      stage: nowYear > f.retireYear ? (nowYear >= npStartNow ? 'pension' : 'retired') : f.peakStart && nowYear >= f.peakStart ? 'peak' : 'work',
      quit: f.retireYear,
      sevType: 'db', sevWay: ways.length && ways.every(x => x) ? 'irp' : ways.every(x => !x) ? 'lump' : 'mix', mid: !!f.mid,
      acPs: !!ps, acIrp: !!irp, acLegacy: !!p.legacy, psBal: ps ? ps.balance : 0, irpBal: irp ? irp.balance : 0,
      psOld: !!(ps && ps.openDate && ps.openDate <= OLD_END),
      contrib: (p.accounts || []).reduce((s, a) => s + (a.contrib ? a.contrib.annual : 0), 0),
      npState: !p.np.monthlyAtStart ? 'none' : nowYear >= npStartNow ? 'now' : 'will', npShift: Math.round((defer - early) / 12), npHold: 0,   // npHold: 이미 받을 나이인 사람이 내년부터 몇 년 미룰지
      occE: 0,   // 공무원·교사 연금을 몇 년 일찍 받을지(occ.js). 군인은 없음
      npKeep: false, npSp: false, npBack: 0,   // 국민연금 더 내기: 내가 60세 뒤에도, 배우자가 60세까지, 배우자의 빈 기간 몇 년치를 한꺼번에
      alone: 'no', aloneAge: Math.max(ALONE.age, f.retireYear + 1 - f.by, f.age + 1), aloneLiv: ALONE.liv,   // 한 사람이 먼저 떠난 뒤: 누가(me·sp), 내 나이로 언제, 그 뒤 생활비 비율(%)
      spouse: spouseOn ? 'work' : p.spouse || 'regional',
      home: plan && plan.year > nowYear ? 'plan' : (p.propertyBase || (p.propertyBaseByYear || []).length) ? 'own' : 'rent',
      keepHi: false, kidHi: false, kidAge: Math.max(KID_AGE, f.retireYear + 1 - f.by, f.age + 1),   // 건강보험: 그만둔 뒤 직장 보험료 그대로(싼 해에만), 자녀 직장 건강보험에 오르기
      psFree: ps ? ps.nonCredited || 0 : 0, psLife: !!(ps && ps.life), isa: p.isa || 0,   // 연금저축 가운데 세금을 안 돌려받은 돈, 평생 받는 계약인지, 만기에 옮길 ISA
      own: p.houseShare === 0.5 ? 'half' : 'me', baseRule: p.baseRule || 'sheet', price: plan ? plan.price : 0, deposit: p.deposit || 0, hpOn: !!p.housing, hpAge: hpStart(p, nowYear),
      leave: (p.extraIncome || []).length ? 'sheet' : 'me',   // 그만두는 까닭: 정년·회사 사정(firm)이면 실업급여를 셈함, 내가 먼저(me)면 안 받음, sheet는 시트에 적힌 금액
      work: 0, workYears: 3,
      living: Math.round(p.livingAnnual / 12), care: false, careAge: NUM.n('AS_CARE', 1), careYears: NUM.n('AS_CARE', 2), careCost: NUM.n('AS_CARE', 3),
      infl: Math.round(((p.assume && p.assume.inflation) || 0) * 1000),   // 물가(0.1%를 1로). 생활비·국민연금·집 기준값·간병비가 함께 움직임
      npMoney: p.np.baseYear ? 'now' : 'start',   // 국민연금 월액이 지금 돈인지(now), 처음 받는 해의 금액인지(start)
      bpOut: !!p.basicOut,   // 공무원연금 같은 직역연금을 받는 집: 기초연금 없음(기초연금법 제3조③)
      wage: p.future ? p.future.wage || 'avg' : 'sheet', spend: 'base', ret: 'base', scene: 'mid',   // 앞날 가정(future.js). scene은 화면에서 셋을 견줄 때만 씀
      plan: null,   // 연금 꺼내는 계획 {start, years, first} — 꺼내기 탭에서 고름
    };
  }

  // 국민연금을 일찍 받는 해에 A값보다 많이 벌면 조기노령연금을 못 받음(국민연금법 제61조②)
  function earlyBlock(p, f, a, shift) {
    if (shift >= 0) return '';
    const start = f.npBase + shift;
    if (start <= f.nowYear) return '이미 지난 해예요';
    for (let y = start; y < f.npBase; y++) {
      const m = incomeAt(p, f, a, y) / 12;
      if (m > f.aValue) return `${y}년에 월 ${man(m)} 벌어서 안 돼요(월 ${man(f.aValue)} 넘게 벌면 못 받아요)`;
    }
    return '';
  }
  // 받을 나이가 된 사람이 내년부터 미룰 수 있는 햇수: 받기 시작하는 나이에서 5년이 되기 전까지(국민연금법 제62조①, 출생연도별 나이는 제61조와 부칙)
  const holdMax = (f, E) => { const top = E.pick('NP_DEFER', `${f.nowYear}-12-31`).rows[0].hi / 12; return f.nowYear < f.npBase ? 0 : Math.max(0, Math.min(top, f.npBase + top - (f.nowYear + 1))); };
  function quitYear(a, f) { return a.stage === 'retired' || a.stage === 'pension' ? Math.min(f.nowYear, f.retireYear) : a.quit; }
  // 그만두기 전 1년의 월급(건강보험 임의계속가입 셈) = 월평균임금 × 마지막 해 지급률(앱 가정)
  function lastPay(p, a, E, nowYear) { const f = facts(p, E, nowYear), R = quitYear(a, f); return Math.round(f.avg * payGrow(p, R) * rateAt(f, R)); }
  // 월급이 물가만큼 오른다고 본 입력(시트 없는 폰)에서만 1이 아님
  function payGrow(p, y) { return p.wageIndexed ? Math.pow(1 + ((p.assume && p.assume.inflation) || 0), Math.max(0, y - p.wageIndexed)) * ((p.wageReal && p.wageReal[y]) || 1) : 1; }
  // 물가 하나를 바꾸면 물가에 묶인 것이 모두 함께 움직임. 생활비·국민연금·간병비는 셈할 때 assume.inflation을 읽고, 여기서는 미리 올려 둔 값만 다시 맞춤
  const futLib = () => typeof module === 'object' && module.exports ? require('./future.js') : self.TaxPensionFuture;
  function setInflation(p, to) {
    const from = (p.assume && p.assume.inflation) || 0, k = (n) => Math.pow((1 + to) / (1 + from), n);
    for (const s of p.propertyBaseByYear || []) if (s.growth) s.growth = to; else if (s.growth === 0 && s.cpi) s.growth = to;
    if (p.wageIndexed) {
      for (const y of Object.keys(p.wageNet)) p.wageNet[y] = Math.round(p.wageNet[y] * k(Number(y) - p.wageIndexed));
      for (const e of [p.retire.final, p.retire.sp]) if (e && e.indexed) e.amount = Math.round(e.amount * k(yearOf(e.date) - p.wageIndexed));
    }
    p.assume = { ...p.assume, inflation: to };
  }
  function incomeAt(p, f, a, y) {
    const R = quitYear(a, f);
    if (y <= R) return (p.wageNet && p.wageNet[y]) || 0;
    return a.work > 0 && y > R && y <= R + a.workYears ? a.work * 12 : 0;
  }

  // 일찍 그만두면 줄어드는 국민연금. 시트 예상액은 만 60세까지 지금 월급으로 계속 낸다고 본 값(국민연금공단 예상연금 안내)이라,
  // 그만둔 다음 달부터 만 60세 생일이 든 달까지 안 내는 달만큼 뺀다. 다시 직장에 다니는 달은 그 월급으로 낸 것으로 봄(앱 가정: 세후 월급을 기준소득월액으로)
  function npCut(p, f, a, R, E) {
    if (!p.np.monthlyAtStart) return null;
    const date = `${f.nowYear}-12-31`, endAge = E.pick('NP_JOIN_END', date).rows[0], endY = f.by + endAge.base, bm = Number(p.birth.slice(5, 7));
    const total = Math.max(0, (endY - R - 1) * 12 + bm);
    if (!total) return null;
    const work = a.work > 0 ? Math.min(total, a.workYears * 12) : 0, off = total - work;
    const x = E.npShortfall({ months: off, fullPay: f.avg, date }), w = work ? E.npShortfall({ months: work, fullPay: f.avg, paidPay: a.work, date }) : null;
    const loss = x.loss + (w ? w.loss : 0), net0 = p.np.monthlyAtStart;
    // 시트 값이 세후면 세전으로 되돌려 빼고 다시 세금을 뗌
    const taxOf = (m) => E.publicPensionTax({ annualPension: m * 12, taxableShare: p.np.taxableShare ?? 1, date }).total / 12;
    let gross = net0;
    if (p.np.isNet) { let lo = net0, hi = net0 * 2; for (let i = 0; i < 50; i++) { const m = (lo + hi) / 2; if (m - taxOf(m) < net0) lo = m; else hi = m; } gross = hi; }
    const left = Math.max(0, gross - loss), after = Math.round(p.np.isNet ? left - taxOf(left) : left);
    const used = [...x.used, { id: endAge.id, law: endAge.law }];
    const formula = `시트 예상액 월 ${won(net0)}${p.np.isNet ? `(세후) → 세전으로 월 ${won(gross)}` : ''}\n${R + 1}년 1월부터 만 ${endAge.base}세(${endY}년 ${bm}월)까지 ${total}개월` +
      (off ? `\n안 내는 ${off}개월: (A값 ${won(x.aValue)} + 내 월급 ${won(x.full)}) × ${x.mult} × ${Math.round(x.add * 100)}% ÷ 12 ÷ 12 = 한 달에 ${won(x.perMonth)} → 월 ${won(x.loss)} 줄어듦` : '') +
      (w ? `\n일하는 ${work}개월: 월급이 ${won(w.full)} → ${won(w.paid)}이라 월 ${won(w.loss)} 줄어듦` : '') +
      `\n${p.np.isNet ? '다시 세금을 떼면 ' : ''}월 ${won(after)}`;
    const note = `국민연금 보험료를 ${off ? off + '개월 덜 내서' : '더 적은 월급으로 내서'}, 연금이 월 ${man(net0)}에서 ${man(after)}으로 줄어요.`;
    return { months: total, off, work, loss, gross, before: net0, after, used, formula, note };
  }

  // 고른 답을 덧입힌 입력. notes: 화면에 보일 「따라 바뀐 것」, why: 「숫자 근거」 바꿔 끼울 줄(null이면 뺌)
  function apply(p0, picks, E, nowYear) {
    const D = defaults(p0, E, nowYear), ch = {};
    for (const k of Object.keys(picks || {})) if (k in D && picks[k] !== D[k]) ch[k] = picks[k];
    if (!Object.keys(ch).length) return { profile: p0, answers: D, changed: [], notes: [], why: {} };
    if ('deposit' in ch && (ch.home || D.home) !== 'rent') { delete ch.deposit; if (!Object.keys(ch).length) return { profile: p0, answers: D, changed: [], notes: [], why: {} }; }
    if ('kidAge' in ch && !(ch.kidHi ?? D.kidHi)) { delete ch.kidAge; if (!Object.keys(ch).length) return { profile: p0, answers: D, changed: [], notes: [], why: {} }; }
    if ('hpAge' in ch && !(ch.hpOn ?? D.hpOn)) { delete ch.hpAge; if (!Object.keys(ch).length) return { profile: p0, answers: D, changed: [], notes: [], why: {} }; }   // 주택연금을 안 받으면 나이는 뜻이 없음
    let p = clone(p0); const a = { ...D, ...ch }, f = facts(p0, E, nowYear), notes = [], why = {};
    if (p.wageRaw) { p.wageNet = p.wageRaw; delete p.wageRaw; }   // 직접 넣은 임금피크: 줄이기 전 월급으로 돌려놓고, 그만두는 때를 정한 뒤 다시 줄임(cutPeak)
    if ('infl' in ch) setInflation(p, a.infl / 1000);
    if ('wage' in ch || 'scene' in ch) futLib().setWage(p, a.wage, futLib().sceneWage(a));
    if ('ret' in ch || 'spend' in ch || 'scene' in ch) futLib().setRest(p, a);
    if ('bpOut' in ch) p.basicOut = a.bpOut;
    if ('npMoney' in ch) { if (a.npMoney === 'now') p.np.baseYear = p.np.quoteYear || nowYear; else delete p.np.baseYear; }
    const R = quitYear(a, f), quitMoved = R !== f.retireYear;

    // ①② 언제 그만둘지
    if (quitMoved) {
      for (const y of Object.keys(p.wageNet)) if (Number(y) > R) delete p.wageNet[y];
      p.retire.final.date = `${R}-12-31`;
      p.retire.irpStartYear = Math.max(R + 1, f.by + PA);
      for (const ac of p.accounts || []) {
        if (ac.startYear === f.retireYear + 1) ac.startYear = Math.max(R + 1, eligibleYear(ac, f.by));
        if (ac.contrib) ac.contrib.to = Math.min(ac.contrib.to, R);
      }
      if ((p.extraIncome || []).length) { p.extraIncome = []; if (a.leave !== 'firm') notes.push({ q: 'quit', text: '스스로 일찍 그만두면 실업급여는 못 받는다고 가정했어요.' }); }
      if (p.occ && p.occ.me && p.occ.me.st === 'job') { const o0 = p.occ.me, o = p.occ.me = OCC.move(o0, R); p.basicOut = !!(o.monthly || (p.occ.sp && p.occ.sp.monthly)) || (p.basicOut && 'bpOut' in ch);
        notes.push({ q: 'quit', text: o.from === null ? `${OCC.PEN[o.kind]}은 ${o.need}년을 못 채워서 다달이 못 받는 것으로 셈했어요.` : `${OCC.PEN[o.kind]}은 ${o.from}년(${o.from - o.by}세)부터 월 ${man(o.monthly)}으로 셈했어요.` }); }
      const cut = a.npState === 'will' ? npCut(p0, f, a, R, E) : null;
      if (cut) { p.np.cut = cut; p.np.monthlyAtStart = cut.after; notes.push({ q: 'quit', text: cut.note }); }
      if (f.rates.length && R < f.rates[0].year) why.wagepeak = null;
    }

    futLib().cutPeak(p, R);

    // ③ 퇴직금: 회사 퇴직금·DB형은 월평균임금 × 마지막 해 지급률 × 근속, DC형은 해마다 쌓은 돈
    const midOn = a.mid && a.sevType === 'db' && f.mid && R >= f.midYear;
    if (quitMoved || 'mid' in ch || 'sevType' in ch) {
      if (!midOn) { p.retire.mid = null; why.retire_mid = null; }
      const fin = p.retire.final, start = midOn ? dayAfter(f.mid.date) : f.svcStart;
      fin.start = start;
      const months = svcMonths(start, fin.date), rate = rateAt(f, R);
      let formula;
      if (a.sevType === 'none') fin.amount = 0;
      else if (a.sevType === 'dc') {
        let sum = 0; const s0 = yearOf(start);
        for (let y = s0; y <= R; y++) {
          const m = svcMonths(y === s0 ? start : `${y}-01-01`, `${y}-12-31`);
          sum += f.avg * payGrow(p, y) * rateAt(f, y) * m / 12;
        }
        fin.amount = Math.round(sum);
        formula = `해마다 (월평균임금 ${won(f.avg)} × 그해 지급률)씩 쌓은 합계 = ${won(fin.amount)}`;
      } else {
        const avgR = Math.round(f.avg * payGrow(p, R));
        fin.amount = Math.round(avgR * rate * months / 12);
        formula = `월평균임금 ${won(avgR)} × 마지막 해 지급률 ${Math.round(rate * 100)}% × ${midOn ? '중간정산 뒤 ' : ''}근속 ${Math.floor(months / 12)}년 ${months % 12}개월 = ${won(fin.amount)}`;
        if (fin.gov) { fin.amount = roughLib().govSev(fin.amount, months / 12); formula += `\n공무원·교사·군인 퇴직수당 비율을 곱하면 ${won(fin.amount)}`; }
      }
      why.retire_final = fin.amount ? { id: 'retire_final', title: '그만둘 때 퇴직금', value: fin.amount,
        rule: a.sevType === 'dc' ? '근로자퇴직급여 보장법 제20조①(확정기여형: 회사가 해마다 임금의 12분의 1 이상을 넣음)'
          : '근로자퇴직급여 보장법 제8조① 계속근로 1년에 30일분 평균임금 · ② 중간정산 뒤 근속은 정산 시점부터 새로 셈',
        assume: [a.sevType === 'dc' ? '회사가 넣은 돈이 불어나는 몫은 0으로 봤어요' : '퇴직하기 전 석 달의 평균 월급을 지금 아는 월평균임금으로 봤어요', P0().assumptions(p).wage],
        formula, source: '시트 「기본값」 퇴직금 줄의 월평균임금 · 「내 상황」에서 고른 값' } : null;
      if ('mid' in ch && !a.mid && f.rates.length && a.sevType === 'db' && R >= f.rates[0].year)
        notes.push({ q: 'sev', text: `중간정산을 안 하면 퇴직금 전체가 임금피크 뒤 월급(${Math.round(rate * 100)}%)으로 계산돼서 크게 줄어요.` });
    }
    if ('sevWay' in ch) for (const k of ['mid', 'final']) if (p.retire[k]) p.retire[k].toIRP = a.sevWay === 'irp';

    // 실업급여: 정년이나 회사 사정으로 그만두는 사람만. 시트에 금액이 있고 그만두는 해가 그대로면 그 금액을 씀
    if (a.leave === 'me' && 'leave' in ch) p.extraIncome = [];
    if (a.leave === 'firm' && !(p.extraIncome || []).length) {
      const x = joblessAt(p, p0, a, E, nowYear);
      if (x.ok) p.extraIncome = [{ year: x.year, amount: x.amount, name: '실업급여', calc: x }];
      else if (x.text) notes.push({ q: 'quit', text: x.text });
    }

    // ④ 연금 계좌
    p.accounts = p.accounts || [];
    let ps = p.accounts.find(isPs), irp = p.accounts.find(x => x.id === 'irp');
    const irpStart = Math.max(R + 1, f.by + PA);
    if ('acPs' in ch || 'psBal' in ch) {
      if (!a.acPs) { p.accounts = p.accounts.filter(x => !isPs(x)); ps = null; }
      else if (!ps) { ps = { id: 'ps', name: '연금저축', balance: a.psBal, nonCredited: 0, startYear: irpStart, years: 15 }; p.accounts.push(ps); }
      else { ps.balance = a.psBal; ps.nonCredited = Math.min(ps.nonCredited || 0, a.psBal); }
    }
    if (ps && ('psFree' in ch || 'psLife' in ch)) { ps.nonCredited = Math.min(a.psFree, ps.balance); if (a.psLife) ps.life = true; else delete ps.life; }
    if ('isa' in ch) p.isa = a.isa;
    if ('psOld' in ch && ps) { if (a.psOld) { ps.openDate = null; ps.old2013 = true; if (ps.startYear > irpStart) ps.startYear = irpStart; } }
    if ('acIrp' in ch || 'irpBal' in ch) {
      if (!a.acIrp) { p.accounts = p.accounts.filter(x => x.id !== 'irp'); irp = null; }
      else if (!irp) { irp = { id: 'irp', name: 'IRP', balance: a.irpBal, nonCredited: 0, startYear: irpStart, years: p.retire.irpYears || IRP_Y }; p.accounts.push(irp); }
      else irp.balance = a.irpBal;
    }
    if (!a.acLegacy) p.legacy = null;
    if ('contrib' in ch) setContrib(p, a.contrib, E, nowYear, R, irpStart);

    // ⑤ 국민연금
    let shift = a.npShift;
    if (a.npState === 'none') { p.np.monthlyAtStart = 0; shift = 0; }
    if (a.npState === 'now' && D.npState !== 'now') p.np.forceStart = nowYear;
    while (shift < 0 && earlyBlock(p0, f, a, shift)) shift++;
    if (shift !== a.npShift && a.npState === 'will') notes.push({ q: 'np', text: `${earlyBlock(p0, f, a, a.npShift)} → ${shift < 0 ? -shift + '년 일찍' : '제때'} 받는 것으로 셈했어요.` });
    if ('npShift' in ch || shift !== a.npShift) { p.np.earlyMonths = shift < 0 ? -shift * 12 : 0; p.np.deferMonths = shift > 0 ? shift * 12 : 0; if (shift) p.np.startMonth = p.np.startMonth || 1; }
    a.npShift = shift;
    a.npHold = a.npState === 'now' && D.npState === 'now' && p.np.monthlyAtStart > 0 ? Math.max(0, Math.min(a.npHold, holdMax(f, E))) : 0;
    if (a.npHold) p.np.hold = { from: nowYear + 1, years: a.npHold };

    // 공무원·교사 연금 일찍 받기: 그만둔 다음 해보다 앞당길 수는 없음
    if (p.occ && p.occ.me && 'occE' in ch) { a.occE = Math.min(a.occE, OCC.earlyMax(p.occ.me)); p.occ.me = { ...p.occ.me, early: a.occE }; }

    // ⑥ 배우자
    if ('spouse' in ch) {
      p.spouse = a.spouse;
      if (a.spouse === 'work') p.spouseInsured = true;
      else { p.spouseInsured = false; p.spouseInsuredUntil = null;
        p.spouseReason = a.spouse === 'none' ? '배우자가 없다고 골랐어요' : a.spouse === 'dep' ? '배우자가 내 건강보험에 올라 있던 사이라, 그만두면 함께 지역가입자가 돼요' : '배우자가 지역가입자예요'; }
      if (a.spouse === 'none') { if (p.occ && p.occ.sp) { p.occ = p.occ.me ? { ...p.occ, sp: null } : null; if (!('bpOut' in ch)) p.basicOut = !!(p.occ && p.occ.me.monthly); } p.spouseNp = null; delete p.spouseBirth; delete p.retire.sp; if (p.estate) { p.estate.homeShare = [1, 0]; for (const x of [...p.estate.houses, ...p.estate.others]) x.share = [1, 0]; } }
      if (a.spouse !== 'work') delete p.spouseWage;
    }

    // 건강보험: 다니던 때 보험료 그대로 3년(싼 해에만), 자녀 직장 건강보험
    if (a.keepHi) { const pay = lastPay(p, a, E, nowYear); if (pay > 0 && !(p.future && p.future.job && p.future.job !== 'work')) p.keepHealth = { monthlyPay: pay, auto: true }; }
    if (a.kidHi) p.kidHealth = { from: f.by + a.kidAge };

    // 국민연금 더 내기(np-more.js): 못 하는 까닭이 있으면 안 넣고 알려 줌
    for (const [on, who] of [[a.npKeep && (a.npState === 'will' || a.npState === 'none' && !!p.np.short), 'me'], [a.npSp, 'sp']]) if (on) { const x = NM.plan(E, p, { who, nowYear, back: who === 'sp' ? a.npBack : 0 }); if (x.ok) NM.put(p, x, nowYear);
      else notes.push({ q: 'np', text: x.why === 'short' ? `배우자가 65세까지 내도 10년을 못 채워서 연금을 못 받아요. 빈 기간을 한꺼번에 내면 될 수도 있어요.` : x.why === 'lack' ? '65세가 되기 전까지 내도 10년을 못 채워서 안 넣었어요.' : who === 'me' ? '60세 뒤에 더 낼 기간이 없어서 안 넣었어요.' : '배우자가 더 낼 기간이 없어서 안 넣었어요.' }); }
    // 한 사람이 먼저 떠난 뒤(projection.js)
    if (a.alone !== 'no' && p.spouse !== 'none' && f.by + a.aloneAge > nowYear) p.alone = { year: f.by + a.aloneAge, who: a.alone, living: a.aloneLiv / 100 };

    // ⑦ 집
    if ('home' in ch || 'price' in ch) {
      const h = p.house;
      p.big = (p.big || []).filter(b => !b.house);
      if (a.home === 'rent') { p.propertyBase = 0; p.propertyBaseByYear = []; p.housing = null; p.house = null; p.noHome = true; if (p.depositByYear) p.depositByYear = p.depositByYear.filter(x => !x.buy); if (p.rentPay && h && h.own) p.rentPay = { ...p.rentPay, until: null };
        notes.push({ q: 'home', text: '집을 안 사니 주택연금을 뺐어요. 지역가입자가 되는 해에는 집 대신 전세보증금으로 재산 건강보험료를 셈해요. 보증금은 남는 돈에 안 넣었어요.' }); }
      else if (h && a.home === 'plan') {
        const k = h.price ? a.price / h.price : 1;
        p.big.push({ year: h.year, amount: Math.round(a.price * (1 + h.extraRate) - h.jeonse - (h.loan || 0)), name: h.own ? '집 사기(살 때 드는 비용까지)' : '집 구입(전세금 돌려받은 뒤)', house: true });
        for (const s of p.propertyBaseByYear || []) s.value = Math.round(s.value * k);
        if (p.housing) p.housing.monthly = Math.round(p.housing.monthly * k);
        p.house = { ...h, price: a.price };
        if (k !== 1) notes.push({ q: 'home', text: '집값에 맞춰 재산 건강보험료 기준과 주택연금 월 금액도 같은 비율로 바뀐다고 가정했어요.' });
      }
    }
    // 공동명의·재산세 과세표준 비율(정본에 줄이 없어 화면에서 고름)
    if (a.home !== 'rent' && a.spouse !== 'none' && a.own === 'half') { p.houseShare = 0.5; if (p.estate) p.estate.homeShare = [0.5, 0.5]; if ('own' in ch) notes.push({ q: 'home', text: '배우자가 직장에 다니는 동안은 집의 내 몫만 건강보험료에 넣어요. 배우자도 그만두면 다시 집 전체로 셈해요.' }); }
    if (a.home !== 'rent' && 'baseRule' in ch && a.baseRule === '60') {
      const H = typeof module === 'object' && module.exports ? require('./house-plan.js') : self.TaxPensionHouse, up = (v) => v ? Math.round(H.officialFrom(v) * H.NORMAL) : v;
      p.baseRule = '60'; if (p.propertyBase) p.propertyBase = up(p.propertyBase); for (const s of p.propertyBaseByYear || []) s.value = up(s.value);
      notes.push({ q: 'home', text: `시트의 과세표준을 1주택 낮은 비율(${NUM.T.oneFmv}%)로 만든 값으로 보고, 보통 비율 ${NUM.T.fmv}%로 다시 셈했어요. 그렇다고 가정한 값이에요.` });
    }
    if ('deposit' in ch) p.deposit = a.deposit;
    if (a.home !== 'rent' && ('hpOn' in ch || 'hpAge' in ch)) {
      const H = houseLib(), x = a.hpOn ? AI.homePay(p, a.hpAge, H, nowYear) : null;
      if (!a.hpOn) p.housing = null;
      else if (!x.ok) { if ('hpOn' in ch) p.housing = null; notes.push({ q: 'home', text: x.text }); }
      else if (p.housing) {   // 시트에 적힌 금액이 있으면 그 금액에, 시작하는 나이가 달라진 만큼만 늘리거나 줄임
        const y = AI.homePay(p, D.hpAge, H, nowYear), k = y.ok ? x.monthly / y.monthly : null;
        p.housing = { from: f.by + x.age, monthly: k ? Math.round(p.housing.monthly * k) : x.monthly, moved: k ? { k, before: p.housing.monthly, age: D.hpAge, now: x.age } : null };
      } else p.housing = { from: x.from, startMonth: x.startMonth, monthly: x.monthly, made: true, calc: x };
      a.hpAge = x && x.ok ? x.age : a.hpAge;
    }

    // ⑧ 은퇴 뒤 일하기: 직장에 다니며 받는 세후 월급
    if (a.work > 0) {
      p.postWork = { monthly: a.work, from: R + 1, to: R + a.workYears };
      if ((p.extraIncome || []).length) {
        const left = p.extraIncome.filter(x => x.year < p.postWork.from || x.year > p.postWork.to);
        if (left.length !== p.extraIncome.length) { p.extraIncome = left; notes.push({ q: 'work', text: '바로 다시 일하면 실업급여는 안 받는다고 가정했어요.' }); }
      }
    }

    // 마지막: 생활비와 부양·간병
    if ('living' in ch) p.livingAnnual = a.living * 12;
    if (a.care) {
      p.big = p.big || [];
      const inf = (p.assume && p.assume.inflation) || 0, y0 = p.livingBaseYear || p.startYear || nowYear;
      for (let i = 0; i < a.careYears; i++) { const y = f.by + a.careAge + i; p.big.push({ year: y, amount: Math.round(a.careCost * Math.pow(1 + inf, y - y0)), name: '부양·간병' }); }
    }
    // 연금 꺼내는 계획은 다른 답이 모두 들어간 뒤 마지막에
    if (a.plan) { const { L, P } = planLib(); if (L.accountsOf(p).length) p = L.apply(E, P, p, a.plan, nowYear); }
    return { profile: p, answers: a, changed: groupsOf(ch), notes, why };
  }

  // 그만두는 해에 정년·회사 사정이면 받을 실업급여(add-income.js). p: 그만두는 때까지 덧입힌 입력
  function joblessAt(p, p0, a, E, nowYear) {
    const f = facts(p0, E, nowYear), R = quitYear(a, f);
    return AI.jobless(p, { R, pay: lastPay(p, a, E, nowYear), years: svcMonths(f.svcStart, `${R}-12-31`) / 12, nowYear });
  }

  // 해마다 넣는 돈: 연금저축 공제 한도까지 먼저, 나머지는 IRP(소득세법 제59조의3①)
  function setContrib(p, total, E, nowYear, R, irpStart) {
    p.accounts = p.accounts || [];
    let ps = p.accounts.find(isPs), irp = p.accounts.find(x => x.id === 'irp');
    const old = p.accounts.map(x => x.contrib).filter(Boolean)[0];
    const from = old ? old.from : nowYear, to = old ? Math.min(old.to, R) : R;
    const capPs = E.pick('PEN_CREDIT_CAP', `${nowYear}-12-31`).rows.find(r => r.name.includes('연금저축')).rate;
    // 잔액 기준일까지 이미 넣은 돈은 그대로 두고, 이미 지난 해(기준일 해 ~ 작년)는 원래 넣던 금액으로 둔다
    const before = new Map(p.accounts.map(x => [x.id, x.contrib])), y0 = p.startYear || nowYear;
    const plan = (acc, annual) => { const o = before.get(acc.id), c = { annual, from, to };
      if (o && o.paid) c.paid = o.paid;
      if (p.asOf && y0 < nowYear) { c.byYear = {}; for (let y = Math.max(y0, from); y < nowYear; y++) c.byYear[y] = o && y >= o.from && y <= o.to ? (o.byYear && o.byYear[y] != null ? o.byYear[y] : o.annual) : 0; }
      acc.contrib = c; };
    for (const x of p.accounts) { delete x.contrib; const o = before.get(x.id); if (p.asOf && o && (o.paid || y0 < nowYear)) plan(x, 0); }
    const toPs = Math.min(total, capPs), toIrp = total - toPs;
    if (toPs > 0) {
      if (!ps) { ps = { id: 'ps', name: '연금저축', balance: 0, nonCredited: 0, startYear: irpStart, years: 15 }; p.accounts.push(ps); }
      plan(ps, toPs);
    }
    if (toIrp > 0) {
      if (!irp) { irp = { id: 'irp', name: 'IRP', balance: 0, nonCredited: 0, startYear: irpStart, years: (p.retire && p.retire.irpYears) || IRP_Y }; p.accounts.push(irp); }
      plan(irp, toIrp);
    }
  }

  const GROUP = { infl: 'infl', wage: 'wage', spend: 'spend', ret: 'ret', npMoney: 'np', stage: 'stage', quit: 'quit', sevType: 'sev', sevWay: 'sev', mid: 'sev', acPs: 'acct', acIrp: 'acct', acLegacy: 'acct', psBal: 'acct', irpBal: 'acct', psOld: 'acct', contrib: 'acct',
    npState: 'np', npShift: 'np', npHold: 'np', occE: 'occ', npKeep: 'np', npSp: 'np', npBack: 'np', alone: 'alone', aloneAge: 'alone', aloneLiv: 'alone', bpOut: 'basic', spouse: 'spouse', home: 'home', own: 'home', baseRule: 'home', price: 'home', deposit: 'home', hpOn: 'home', hpAge: 'home', leave: 'quit', keepHi: 'health', kidHi: 'health', kidAge: 'health', psFree: 'acct', psLife: 'acct', isa: 'acct', work: 'work', workYears: 'work', living: 'living', care: 'living', careAge: 'living', careYears: 'living', careCost: 'living', plan: 'plan' };
  const G_ORDER = ['stage', 'quit', 'sev', 'acct', 'np', 'occ', 'basic', 'spouse', 'alone', 'health', 'home', 'work', 'living', 'wage', 'spend', 'ret', 'infl', 'plan'];
  function groupsOf(ch) { return [...new Set(Object.keys(ch).filter(k => !(k === 'workYears' && !ch.work) && !(/^care./.test(k) && !ch.care) && !(/^alone./.test(k) && (ch.alone ?? 'no') === 'no') && !(k === 'npBack' && !ch.npSp)).map(k => GROUP[k]))].sort((x, y) => G_ORDER.indexOf(x) - G_ORDER.indexOf(y)); }

  return { apply, holdMax, setInflation, defaults, facts, earlyBlock, quitYear, lastPay, eligibleYear, setContrib, svcMonths, joblessAt, GROUP };
});
