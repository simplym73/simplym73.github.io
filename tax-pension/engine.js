/* 세금·연금 미리 준비 앱 — 계산 엔진 v0.1 (26.12.22)
 * 숫자(세율·요율·공제)는 모두 숫자 표(numbers.js, 그중 축 사전 「2-1 계산값」 163줄)에서만 읽는다.
 * 계산마다 어떤 줄(CV ID)을 썼는지 used 에 남긴다(설계안 5절 「이 계산에 쓴 법령」).
 * 금액은 원 단위. 개인 숫자는 이 파일에 넣지 않는다.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./numbers-read.js'));
  else root.TaxPensionEngine = factory(root.TaxPensionNumbers);
})(typeof self !== 'undefined' ? self : this, function (NUM) {
  'use strict';

  // 축 사전에 아직 없는 값은 숫자 표의 AN- 줄에서 읽는다 — 화면에 「앱 가정」으로 표시한다
  const APP_ASSUMPTIONS = {
    personalDeduction: NUM.n('TX_PERSON'), // 종합소득 기본공제(본인) — 「2-1 계산값」에 아직 없음
  };

  const LIFE = NUM.n('PEN_WHT_LIFE'), LAST = NUM.n('PEN_LIMIT_LAST'), mw = (w) => (w / 10000).toLocaleString('ko-KR') + '만원';   // LAST: 한 해 한도를 따지는 마지막 연차

  const TOP = [NUM.n('HI_TOP', 1), NUM.n('HI_TOP', 2)];   // 건강보험료 한 달 끝: 월급에 매기는 것(회사 몫까지), 직장이 없는 사람과 월급 밖 소득

  function createEngine(basis) {
    const rows = basis.rows;

    const memo = new Map();                // 같은 값·같은 날짜는 다시 찾지 않음(꺼내는 계획을 수백 번 셈하므로)
    function pick(code, date, trace) {
      const key = code + '|' + date;
      let r = memo.get(key);
      if (!r) { r = find(code, date); memo.set(key, r); }
      if (trace) r.rows.forEach(x => trace.add(x.id, r.assumed));
      return r;
    }
    function find(code, date) {
      const all = rows.filter(r => r.code === code);
      if (!all.length) throw new Error('기준표에 없는 값 코드: ' + code);
      let hit = all.filter(r => (!r.from || r.from <= date) && (!r.to || date <= r.to));
      let assumed = false;
      if (!hit.length) {
        // RULE_FUTURE(CV-0002): 법이 아직 정하지 않은 해는 마지막 값을 그대로 씀
        const latestFrom = all.map(r => r.from || '').sort().pop();
        hit = all.filter(r => (r.from || '') === latestFrom);
        if (!hit.length || latestFrom > date) throw new Error(code + ': ' + date + ' 에 맞는 줄 없음');
        assumed = true;
      }
      hit.sort((a, b) => (a.seq || 0) - (b.seq || 0));
      return { rows: hit, assumed };
    }

    // 구간: 아래 경계 초과 · 위 경계 이하 (첫 구간은 0 포함)
    function band(code, date, x, trace) {
      const { rows: rs } = pick(code, date);
      // 경계값은 아래 구간에 넣음(「이하」). 아래 구간이 없는 맨 낮은 줄만 시작값도 받음. 줄 순서가 거꾸로인 표(조기노령연금)도 맞게
      const r = rs.find(r => (r.lo === null || x > r.lo || (x === r.lo && !rs.some(q => q.hi === r.lo))) && (r.hi === null || x <= r.hi));
      if (!r) throw new Error(code + ': 구간 없음 ' + x);
      trace && trace.add(r.id);
      return r;
    }
    const one = (code, date, trace) => pick(code, date, trace).rows[0];
    const progressive = (r, x) => r.base + r.rate * (x - r.lo);

    function newTrace() {
      const m = new Map();
      return {
        add(id, assumed) { m.set(id, (m.get(id) || false) || !!assumed); },
        list() {
          return [...m.keys()].sort().map(id => {
            const r = rows.find(x => x.id === id);
            return { id, vr: r.vr, law: r.law, status: r.status, checked: r.checked, next: r.next, assumed: m.get(id) };
          });
        },
      };
    }

    // 소득세 기본세율 (소득세법 제55조①)
    function incomeTax(base, date, trace) {
      if (base <= 0) return 0;
      return Math.floor(progressive(band('INC_TAX_RATE', date, base, trace), base));
    }
    const localTax = (tax, date, trace) => Math.floor(tax * one('LOCAL_TAX', date, trace).rate);

    // 근속연수: 1년 미만 끝수는 1년 (CV-0008)
    function serviceYears(startDate, endDate) {
      const s = new Date(startDate + 'T00:00:00Z'), e = new Date(endDate + 'T00:00:00Z');
      e.setUTCDate(e.getUTCDate() + 1); // 끝날 포함
      let n = e.getUTCFullYear() - s.getUTCFullYear();
      const ann = new Date(s); ann.setUTCFullYear(s.getUTCFullYear() + n);
      if (ann > e) n -= 1;
      const ann2 = new Date(s); ann2.setUTCFullYear(s.getUTCFullYear() + n);
      return ann2.getTime() === e.getTime() ? n : n + 1;
    }

    // ① 퇴직소득세 (소득세법 제48조·제55조②)
    function retirementTax({ income, startDate, endDate }) {
      const t = newTrace(), d = endDate;
      one('RT_SVC_ROUND', d, t);
      const years = serviceYears(startDate, endDate);
      const sr = band('RT_SVC_DED', d, years, t);
      let svcDed = progressive(sr, years);
      if (svcDed > income) { one('RT_DED_CAP', d, t); svcDed = income; }
      const conv = Math.floor((income - svcDed) / years * one('RT_CONV_MULT', d, t).rate);
      const convDed = Math.floor(progressive(band('RT_CONV_DED', d, conv, t), conv));
      const base = Math.max(0, conv - convDed);
      one('RT_TAX_MULT', d, t);
      const tax = Math.floor(incomeTax(base, d, t) / 12 * years);
      const local = localTax(tax, d, t);
      return { years, svcDed, conv, convDed, base, tax, localTax: local, total: tax + local, used: t.list() };
    }

    // 연금수령한도 (시행령 제40조의2③3호) — 11년차부터 한도 없음
    function pensionLimit(balance, limitYear, date) {
      const t = newTrace();
      const r = one('PEN_LIMIT', date, t);
      const limit = limitYear > LAST ? Infinity : Math.floor(balance / (LAST + 1 - limitYear) * r.rate);
      return { limit, used: t.list() };
    }

    // 퇴직금에서 온 연금: 퇴직소득세의 몇 % (실제로 받은 햇수 기준, 제129조①5의3)
    function deferredRatio(actualYear, date, trace) {
      return band('PEN_DEFER_RT', date, actualYear, trace).rate;
    }

    // 나이별 연금소득 원천징수세율 (제129조①5의2) — 아래 경계 이상·위 경계 미만
    function pensionWithholdingRate(age, date, trace) {
      const { rows: rs } = pick('PEN_WHT_AGE', date);
      const r = rs.find(r => age >= r.lo && (r.hi === null || age < r.hi));
      trace && trace.add(r.id);
      return r.rate;
    }

    // 종합소득세: 연금소득(공제 뒤) + 다른 종합소득금액 − 종합소득공제
    function comprehensiveTax({ pensionTotal = 0, otherIncome = 0, personalDeduction = APP_ASSUMPTIONS.personalDeduction, date }, t) {
      let ded = 0;
      if (pensionTotal > 0) {
        ded = Math.floor(progressive(band('PEN_INC_DED', date, pensionTotal, t), pensionTotal));
        ded = Math.min(ded, one('PEN_INC_DED_CAP', date, t).rate, pensionTotal);
      }
      const pensionIncome = pensionTotal - ded;
      const base = Math.max(0, pensionIncome + otherIncome - personalDeduction);
      const tax = incomeTax(base, date, t);
      return { pensionDeduction: ded, pensionIncome, base, tax };
    }

    // ③ 국민연금 소득세 3단계 (제20조의3·제47조의2, 시행령 제40조①1호)
    function publicPensionTax({ annualPension, taxableShare, otherIncome = 0, personalDeduction, date }) {
      const t = newTrace();
      one('PUB_PEN_TAXBASE', date, t);
      const taxable = Math.floor(annualPension * taxableShare);            // ① 과세 대상 연금액
      const c = comprehensiveTax({ pensionTotal: taxable, otherIncome, personalDeduction, date }, t); // ②③
      const local = localTax(c.tax, date, t);
      return { taxable, ...c, localTax: local, total: c.tax + local,
        assumptions: personalDeduction === undefined ? [`종합소득 기본공제 ${mw(APP_ASSUMPTIONS.personalDeduction)}(앱 가정)`] : [], used: t.list() };
    }

    // ② 연금계좌에서 꺼낼 때 세금 (한 해)
    //  credited: 세액공제 받은 돈과 수익을 연금으로 꺼낸 금액
    //  deferred: 퇴직금에서 온 돈을 연금으로 꺼낸 금액, deferredRetTax/deferredRetIncome: 그 퇴직금의 퇴직소득세·퇴직소득
    //  publicTaxable: 같은 해 국민연금 과세 대상 연금액(종합과세 비교 때 합침), life: credited 가운데 평생 받는 계약에서 나온 몫(나이 세율과 견줘 낮은 쪽)
    function privatePensionTax({ age, date, credited = 0, deferred = 0, deferredRetTax = 0, deferredRetIncome = 1,
      actualYear = 1, publicTaxable = 0, otherIncome = 0, personalDeduction, life = 0 }) {
      const t = newTrace();
      // 퇴직금에서 온 돈: 퇴직소득세 × 비율, 1,500만원 셈에서 빠짐(제14조③9호)
      const ratio = deferred > 0 ? deferredRatio(actualYear, date, t) : 0;
      const deferredTax = Math.floor(deferred * (deferredRetTax / deferredRetIncome) * ratio);
      // 세액공제 받은 돈: 나이별 원천징수
      const rate = credited > 0 ? pensionWithholdingRate(age, date, t) : 0;
      const withheld = Math.floor((credited - life) * rate + life * Math.min(rate, LIFE));
      const sepLimit = credited > 0 ? one('PEN_SEP_LIMIT', date, t).rate : 0;
      let choice = '분리과세', creditedTax = withheld, compare = null;
      if (credited > sepLimit) {
        const sep15 = Math.floor(credited * one('PEN_SEP15', date, t).rate);
        const withoutPriv = comprehensiveTax({ pensionTotal: publicTaxable, otherIncome, personalDeduction, date }, t).tax;
        const withPriv = comprehensiveTax({ pensionTotal: publicTaxable + credited, otherIncome, personalDeduction, date }, t).tax;
        const comp = withPriv - withoutPriv;
        compare = { sep15, comprehensive: comp };
        if (comp < sep15) { choice = '종합과세'; creditedTax = comp; } else { choice = `${NUM.T.sep15}% 분리과세`; creditedTax = sep15; }
      }
      // 기준 아래여도 다른 소득과 합쳐 신고할 수 있음(제64조의4 · 제14조③9호). 합치는 쪽이 적으면 그만큼 돌려받을 수 있다고 알려만 줌
      let mergeSave = 0;
      if (credited > 0 && credited <= sepLimit) { const c0 = comprehensiveTax({ pensionTotal: publicTaxable, otherIncome, personalDeduction, date }, t).tax, c1 = comprehensiveTax({ pensionTotal: publicTaxable + credited, otherIncome, personalDeduction, date }, t).tax; const d = Math.max(0, withheld - (c1 - c0)); mergeSave = d ? d + localTax(d, date) : 0; }
      const tax = deferredTax + creditedTax;
      const local = localTax(tax, date, t);
      return { deferredRatio: ratio, deferredTax, withholdingRate: rate, sepLimit, choice, creditedTax, compare, mergeSave,
        tax, localTax: local, total: tax + local, used: t.list() };
    }

    // 연금계좌에서 한도를 넘겨 꺼낸 몫(연금외수령, 시행령 제40조의2⑤): 퇴직금에서 온 돈은 퇴직소득세를 깎지 않고 그대로(시행령 제202조의2②),
    // 세액공제 받은 돈과 수익은 기타소득세(제129조①6호나목, 분리과세). 세액공제 안 받은 원금은 세금 없음
    function lumpTax({ deferred = 0, deferredRetTax = 0, deferredRetIncome = 1, credited = 0, date }) {
      const t = newTrace();
      const deferredTax = Math.floor(deferred * (deferredRetTax / deferredRetIncome));
      const otherRate = credited > 0 ? one('PEN_OTHER15', date, t).rate : 0, otherTax = Math.floor(credited * otherRate);
      const tax = deferredTax + otherTax, local = localTax(tax, date, t);
      return { deferredTax, otherRate, otherTax, tax, localTax: local, total: tax + local, used: t.list() };
    }

    // 정해진 사정으로 꺼낼 때 연금으로 쳐 주는 금액 한도(시행령 제20조의2①②, 시행규칙 제11조의2①)
    //  reason: care(3개월 이상 요양·재난 15일 이상 입원) = 병원비·간병비 + 쉬는 달 × 150만원 + 200만원, med(본인 의료비) = 낸 의료비까지, 그 밖(파산·개인회생·천재지변)은 한도 없음
    function hardshipCap({ reason, cost = 0, leaveMonths = 0, date }) {
      const t = newTrace(); one('PEN_HARD_DOC', date, t);
      if (reason === 'med') return { cap: cost, used: t.list() };
      if (reason !== 'care') return { cap: Infinity, used: t.list() };
      const base = one('PEN_HARD_BASE', date, t).base, leave = one('PEN_HARD_LEAVE', date, t).base;
      return { cap: cost + leaveMonths * leave + base, base, leave, used: t.list() };
    }

    // 같은 목돈을 그냥 꺼낼 때와 정해진 사정으로 꺼낼 때의 세금. acc: 그해 계획대로 꺼낸 뒤 계좌에 남은 상태(projection의 row.left)
    //  그냥: 남은 한도 안은 연금(그해 이미 꺼낸 credited 위에 얹은 만큼의 세금), 넘는 몫은 연금외수령
    //  정해진 사정: 한도와 상관없이 연금 세율, 1,500만원 셈에서도 빠짐(제14조③9호나목, 시행령 제40조의2③). 인정 한도(cap)를 넘는 몫은 그냥 꺼낸 것과 같음
    function takeTax({ acc, amount, cap = Infinity, age, date, credited = 0, publicTaxable = 0, otherIncome, personalDeduction }) {
      const t = newTrace(), box = { non: acc.nonCredited, def: acc.deferred, cred: acc.credited };
      const split = (amt) => { const non = Math.min(amt, box.non), def = Math.min(amt - non, box.def), cred = Math.min(amt - non - def, box.cred); box.non -= non; box.def -= def; box.cred -= cred; return { non, def, cred }; };
      const part = (o) => { const r = privatePensionTax({ age, date, deferredRetTax: acc.deferredRetTax, deferredRetIncome: acc.deferredRetIncome, actualYear: acc.nth, publicTaxable, otherIncome, personalDeduction, ...o }); r.used.forEach(u => t.add(u.id, u.assumed)); return r; };
      const pay = Math.min(amount, box.non + box.def + box.cred), hardAmt = Math.min(pay, Math.max(0, cap));
      let tax = 0; const out = { pay, hard: hardAmt };
      if (hardAmt > 0) {
        const s = split(hardAmt), ratio = s.def > 0 ? deferredRatio(acc.nth, date, t) : 0, rate = s.cred > 0 ? pensionWithholdingRate(age, date, t) : 0;
        const dt = Math.floor(s.def * acc.deferredRetTax / acc.deferredRetIncome * ratio), ct = Math.floor(s.cred * rate), x = dt + ct + localTax(dt + ct, date, t);
        Object.assign(out, { hardSplit: s, hardRatio: ratio, hardRate: rate, hardDef: dt, hardCred: ct, hardTax: x }); tax += x;
      }
      const rest = pay - hardAmt;
      if (rest > 0) {
        const inAmt = acc.open ? Math.min(rest, acc.limitLeft) : 0, a = split(inAmt), b = split(rest - inAmt);
        const inDef = a.def > 0 ? part({ deferred: a.def }).total : 0;
        const inCred = a.cred > 0 ? part({ credited: credited + a.cred }).total - (credited > 0 ? part({ credited }).total : 0) : 0;
        const over = lumpTax({ deferred: b.def, deferredRetTax: acc.deferredRetTax, deferredRetIncome: acc.deferredRetIncome, credited: b.cred, date });
        over.used.forEach(u => t.add(u.id, u.assumed));
        Object.assign(out, { inAmt, inSplit: a, inDef, inCred, overAmt: rest - inAmt, overSplit: b, over }); tax += inDef + inCred + over.total;
      }
      return { ...out, total: tax, used: t.list() };
    }

    // ISA 만기 돈을 연금계좌로 옮길 때(소득세법 제59조의3③④): 옮긴 돈의 10%와 300만원 중 적은 금액만큼 공제 한도가 커짐
    //  room: 그해 아직 남은 소득세(이보다 많이는 못 돌려받음), used: 그해 이미 공제 한도에 들어간 납입액, prior: 앞서 옮겨 이미 쓴 추가 한도(2026년까지는 직전 1년, 2027년부터 직전 2년 합계)
    function transferCredit({ used = 0, amount, prior = 0, date, lowIncome = false, room = Infinity }) {
      const t = newTrace(), r = one('ISA_TRANSFER', date, t), caps = pick('PEN_CREDIT_CAP', date, t).rows, capAll = caps.find(x => x.name.includes('합산')).rate;
      const rate = pick('PEN_CREDIT_RATE', date).rows.find(x => x.seq === (lowIncome ? 1 : 2)); t.add(rate.id);
      const extra = Math.max(0, Math.min(Math.floor(amount * r.rate), r.hi - prior));
      const want = Math.max(0, Math.min(used + amount, capAll + extra) - used), more = room === Infinity ? want : Math.min(want, Math.floor(room / rate.rate)), loc = one('LOCAL_TAX', date, t).rate;
      return { extra, extraRate: r.rate, extraCap: r.hi, capAll, rate: rate.rate, loc, more, want, non: amount - more, refund: Math.floor(more * rate.rate * (1 + loc)), used: t.list() };
    }

    // 지난해까지 공제 못 받은 납입액을 올해 낸 것으로 바꾸기(시행령 제118조의3): 올해 남은 공제 자리와 올해 납입 한도, 아직 남은 소득세(tax) 안에서만
    function carryCredit({ ps = 0, irp = 0, amount, inPs = true, date, lowIncome = false, tax = Infinity }) {
      const t = newTrace(), caps = pick('PEN_CREDIT_CAP', date, t).rows, capAll = caps.find(x => x.name.includes('합산')).rate, capPs = caps.find(x => x.name.includes('연금저축')).rate;
      const payCap = one('PEN_PAY_CAP', date, t).rate, rate = pick('PEN_CREDIT_RATE', date).rows.find(x => x.seq === (lowIncome ? 1 : 2)); t.add(rate.id);
      const usedPs = Math.min(ps, capPs), usedAll = Math.min(usedPs + irp, capAll);
      const room = Math.max(0, Math.min(inPs ? capPs - usedPs : Infinity, capAll - usedAll, payCap - ps - irp, tax === Infinity ? Infinity : Math.floor(tax / rate.rate))), moved = Math.min(amount, room), loc = one('LOCAL_TAX', date, t).rate;
      return { capPs, capAll, payCap, usedAll, room, moved, left: amount - moved, years: room > 0 ? Math.ceil(amount / room) : null, rate: rate.rate, loc, refund: Math.floor(moved * rate.rate * (1 + loc)), used: t.list() };
    }

    // ④ 건보료 — 피부양자 판정 (시행규칙 별표 1의2)
    //  income: 피부양자 판정 소득(공적연금 총액 + 근로·사업 등, 사적연금 제외), propertyBase: 재산세 과세표준 합
    function dependentCheck({ income, propertyBase, date }) {
      const t = newTrace();
      const incLimit = one('HI_DEP_INC', date, t).hi;
      const { rows: pr } = pick('HI_DEP_PROP', date, t);
      let ok = income <= incLimit, reason = ok ? '' : '소득이 연 ' + (incLimit / 10000).toLocaleString('ko-KR') + '만원을 넘어요';
      if (ok) {
        if (propertyBase <= pr[0].hi) { /* 통과 */ }
        else if (propertyBase <= pr[1].hi) {
          if (income > pr[1].base) { ok = false; reason = `재산 ${pr[0].hi / 1e8}억~${pr[1].hi / 1e8}억 구간이라 소득 ${mw(pr[1].base)} 이하여야 해요`; }
        } else { ok = false; reason = `재산세 과세표준이 ${pr[1].hi / 1e8}억원을 넘어요`; }
      }
      const room = (propertyBase > pr[0].hi && propertyBase <= pr[1].hi ? pr[1].base : incLimit) - income;
      const light = !ok ? 'red' : room < incLimit * 0.1 ? 'yellow' : 'green';
      return { ok, reason, incomeRoom: room, light, used: t.list() };
    }

    // ④ 건보료 — 지역가입자 월 보험료 (국민건강보험법 시행령 제41~44조)
    //  rentDeposit: 집이 없을 때 전세보증금(시행령 제42조①2호). 보증금 × 평가 비율만 재산으로 봄(시행규칙 제45조·별표 8)
    function regionalPremium({ publicPension = 0, wage = 0, otherIncome = 0, privatePension = 0, propertyBase = 0, rentDeposit = 0, date }) {
      const t = newTrace();
      const { rows: ir } = pick('HI_INC_RATIO', date, t);
      const r50 = ir.find(r => r.rate === 0.5).rate, r100 = ir.find(r => r.rate === 1).rate;
      const priv = one('HI_PRIVPEN', date, t).rate;
      const yearIncome = (publicPension + wage) * r50 + otherIncome * r100 + privatePension * priv;
      const rate = one('HI_RATE', date, t).rate;
      const incomePremium = Math.floor(yearIncome / 12 * rate);
      const rentRate = rentDeposit > 0 ? one('HI_RENT_EVAL', date, t).rate : 0, rentBase = Math.floor(rentDeposit * rentRate);
      const propDed = one('HI_PROP_DED', date, t).rate, propNet = Math.max(0, propertyBase + rentBase - propDed);
      let propertyPremium = 0, estimated = false, propGrade = null, propPoints = 0;
      if (propNet > 0) {
        // 시행령 별표 4 제3호 재산등급별 점수(60등급) × 점수당 금액
        const g = band('HI_PROP_GRADE', date, propNet, t);
        propertyPremium = Math.floor(g.base * one('HI_PROP_PT_WON', date, t).rate); propGrade = g.seq; propPoints = g.base;
      }
      const hiRaw = incomePremium + (propertyPremium || 0), hi = Math.min(hiRaw, TOP[1]);
      const ltc = Math.floor(hi * one('LTC_RATIO', date, t).rate);
      return { incomePremium, propertyPremium, estimated, ltc, total: estimated ? null : hi + ltc, yearIncome, top: hiRaw > hi ? hi : 0, rate, propNet, propDed, rentRate, rentBase, propGrade, propPoints,
        r50, priv, ptWon: propNet > 0 ? one('HI_PROP_PT_WON', date).rate : 0, ltcRate: one('LTC_RATIO', date).rate, used: t.list() };
    }

    // 건보 임의계속가입(국민건강보험법 제110조): 그만두기 전 12개월 평균 보수로 매긴 보험료를 본인이 다 내되 고시로 절반 깎음.
    // 보수 외 소득이 기준을 넘으면 넘는 몫만 더(제71조①). 장기요양은 깎기 전 보험료로 셈(앱 가정 — 고시에 장기요양 이야기가 없음)
    function keepPremium({ monthlyPay = 0, publicPension = 0, otherIncome = 0, date }) {
      const t = newTrace(), months = one('HI_KEEP_MONTHS', date, t).base, cut = one('HI_KEEP_CUT', date, t).rate, rate = one('HI_RATE', date, t).rate;
      const full = Math.min(TOP[0], Math.floor(monthlyPay * rate)), pay = Math.floor(full * (1 - cut));
      const line = one('HI_EXTRA_LINE', date, t).base, sum = publicPension + otherIncome, over = Math.max(0, sum - line);
      const r50 = pick('HI_INC_RATIO', date, t).rows.find(r => r.rate === 0.5).rate;
      const extra = over ? Math.min(TOP[1], Math.floor(over * (publicPension * r50 + otherIncome) / sum / 12 * rate)) : 0;
      const ltcRate = one('LTC_RATIO', date, t).rate, ltc = Math.floor((full + extra) * ltcRate);
      return { months, cut, rate, full, pay, extra, over, line, ltc, ltcRate, total: pay + extra + ltc, used: t.list() };
    }

    // 이자·배당 세금(소득세법 제129조①1·2호, 제14조③6호): 원천징수 14% + 지방소득세. 기준 넘는 해는 종합과세 대상 표시만(앱 가정)
    function financialIncomeTax({ income = 0, date }) {
      const t = newTrace();
      if (income <= 0) return { tax: 0, local: 0, total: 0, overComp: false, healthCounted: 0, used: t.list() };
      const tax = Math.floor(income * one('FIN_WH_RATE', date, t).rate);
      const local = localTax(tax, date, t);
      const overComp = income > one('FIN_COMP_LINE', date, t).base;
      const healthCounted = income > one('HI_FIN_LINE', date, t).base ? income : 0; // 시행규칙 제44조① 단서: 1천만원 이하면 안 넣음
      return { tax, local, total: tax + local, overComp, healthCounted, used: t.list() };
    }

    // 국민연금 시작 나이 (제61조①·부칙)
    function npStartAge(birthYear, date) {
      const t = newTrace();
      const { rows: rs } = pick('NP_START_AGE', date);
      const r = rs.find(r => (r.lo === null || birthYear > r.lo) && (r.hi === null || birthYear <= r.hi));
      t.add(r.id);
      return { age: r.base, used: t.list() };
    }

    // 국민연금 일찍·늦게 받기 비율 (제62조②·제63조②)
    function npTimingRatio({ monthsEarly = 0, monthsDeferred = 0, date }) {
      const t = newTrace();
      if (monthsEarly > 0) {
        const yrs = Math.ceil(monthsEarly / 12);
        const base = band('NP_EARLY', date, yrs, t).rate;
        const add = (yrs * 12 - monthsEarly) * one('NP_EARLY_MONTH', date, t).rate;
        return { ratio: Math.round((base + add) * 10000) / 10000, used: t.list() };
      }
      if (monthsDeferred > 0) {
        const r = one('NP_DEFER', date, t);
        return { ratio: Math.round((1 + Math.min(monthsDeferred, r.hi) * r.rate) * 10000) / 10000, used: t.list() };
      }
      return { ratio: 1, used: [] };
    }

    // 보험료를 덜 낸 달만큼 줄어드는 월 연금(제51조①·제63조①): 한 달치 = (A값 + 기준소득월액) × 기본연금액 비율 × 한 해 몫 ÷ 12 ÷ 12
    //  fullPay: 예상액이 계속 낼 것으로 본 월급, paidPay: 그 달에 실제로 내는 월급(안 내면 null → A값 몫까지 빠짐)
    function npShortfall({ months, fullPay, paidPay = null, date }) {
      const t = newTrace(), mult = one('NP_BASIC_MULT', date, t).rate, add = one('NP_YEAR_ADD', date, t).rate, a = one('NP_A_VALUE', date, t).rate;
      const cap = one('NP_INCOME_CAP', date, t), clamp = (x) => Math.max(cap.lo, Math.min(cap.hi, x)), full = clamp(fullPay), paid = paidPay === null ? null : clamp(paidPay);
      const lostBase = paid === null ? a + full : Math.max(0, full - paid), perMonth = lostBase * mult * add / 144;
      return { months, mult, add, aValue: a, full, paid, lostBase, perMonth, loss: Math.round(perMonth * months), used: t.list() };
    }

    // 일하면서 받으면 줄어드는 시작선 = A값 + 200만원 (제63조의2)
    function npWorkCutLine(date) {
      const t = newTrace();
      const a = pick('NP_A_VALUE', date, t);
      const line = a.rows[0].rate + one('NP_WORK_CUT', date, t).base;
      return { line, aValueAssumed: a.assumed, used: t.list() };
    }

    // 원리금 균등 나눠 받기(강의 검산용, 앱 가정 수익률)
    function annuityPayment(pv, rate, years) {
      return rate === 0 ? pv / years : pv * rate / (1 - Math.pow(1 + rate, -years));
    }

    return { pick, incomeTax, serviceYears, retirementTax, pensionLimit, deferredRatio, pensionWithholdingRate,
      comprehensiveTax: (o) => comprehensiveTax(o, newTrace()), publicPensionTax, privatePensionTax, lumpTax, hardshipCap, takeTax, transferCredit, carryCredit,
      dependentCheck, regionalPremium, keepPremium, financialIncomeTax, npStartAge, npTimingRatio, npShortfall, npWorkCutLine, annuityPayment, APP_ASSUMPTIONS };
  }

  return { createEngine };
});
