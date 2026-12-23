/* 세금·연금 미리 준비 앱 — 해마다 표·두 안 비교 v0.2 (26.12.22)
 * 입력(profile)은 사람 숫자, 세율·요율은 engine(basis.json)에서만 읽는다.
 * 「앱 가정」은 profile.assume 에 모아 두고 화면에 그대로 표시한다.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.TaxPensionProjection = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const clone = (o) => JSON.parse(JSON.stringify(o));
  const yearOf = (d) => Number(String(d).slice(0, 4));

  function run(E, profileIn) {
    const p = clone(profileIn);
    const A = p.assume;                       // 앱 가정
    const birthYear = yearOf(p.birth);
    const startYear = p.startYear || 2026;
    const endYear = birthYear + (A.horizonAge || 100);
    const retireYear = yearOf(p.retire.final.date);
    const notes = [];

    // 국민연금 시작 해와 금액 (제61조·제62조·제63조)
    const npAge = E.npStartAge(birthYear, `${birthYear + 60}-01-01`).age;
    const early = p.np.earlyMonths || 0, defer = p.np.deferMonths || 0;
    const npBaseYear = birthYear + npAge;
    const npStartYear = npBaseYear + Math.round((defer - early) / 12);
    const npFirstMonths = 12 - ((p.np.startMonth || 1) - 1);     // 시작 해에 받는 달 수
    const npRatio = E.npTimingRatio({ monthsEarly: early, monthsDeferred: defer, date: `${npStartYear}-01-01` }).ratio;
    const npMonthly = Math.round(p.np.monthlyAtStart * npRatio);
    const npAnnual = npMonthly * 12;

    // 연금계좌: 세 덩어리(세액공제 안 받은 원금 → 퇴직금에서 온 돈 → 세액공제 받은 돈과 수익)
    const accounts = (p.accounts || []).map(a => ({ ...a, nonCredited: a.nonCredited || 0, deferred: 0,
      credited: a.balance - (a.nonCredited || 0), deferredRetTax: 0, deferredRetIncome: 1, paidYears: 0 }));

    let assets = p.assets;
    const rows = [];
    const retireEvents = {};
    for (const key of ['mid', 'final']) {
      const ev = p.retire[key];
      if (!ev || !ev.amount) continue;
      const t = E.retirementTax({ income: ev.amount, startDate: ev.start, endDate: ev.date });
      retireEvents[ev.payYear || yearOf(ev.date)] = { key, ev, t };
    }
    let refundNext = 0;

    for (let year = startYear; year <= endYear; year++) {
      const age = year - birthYear;
      const date = `${year}-12-31`;
      const row = { year, age, start: assets, wage: 0, lump: 0, privatePension: 0, legacy: 0, np: 0, spouseNp: 0, housing: 0,
        extra: 0, refund: refundNext, contrib: 0, taxRetire: 0, taxPrivate: 0, taxPublic: 0, health: 0, healthEstimated: false,
        living: 0, big: 0, notes: [] };
      refundNext = 0;

      // 근로소득(정본 값이 세후라 세금 다시 안 셈) — 앱 가정
      if (year <= retireYear) row.wage = (p.wageNet[year] ?? 0);

      // 퇴직금: 일시금 또는 IRP(60일 안에 옮기면 세금을 미룸, 제146조②2호)
      const re = retireEvents[year];
      if (re) {
        if (re.ev.toIRP) {
          const irp = accounts.find(a => a.id === 'irp');
          const st = Math.max(year + 1, p.retire.irpStartYear || year + 1);
          if (irp) { irp.balance += re.ev.amount; irp.deferred += re.ev.amount;
            irp.deferredRetTax += re.t.tax; irp.deferredRetIncome = (irp.deferredRetIncome > 1 ? irp.deferredRetIncome : 0) + re.ev.amount; }
          else accounts.push({ id: 'irp', name: '퇴직금 IRP', balance: re.ev.amount, nonCredited: 0, deferred: re.ev.amount, credited: 0,
            deferredRetTax: re.t.tax, deferredRetIncome: re.ev.amount, startYear: st, years: p.retire.irpYears || 10, paidYears: 0 });
          row.notes.push((re.key === 'mid' ? '중간정산금' : '퇴직금') + '을 60일 안에 IRP로 옮겨 세금을 미뤄요');
        } else { row.lump += re.ev.amount; row.taxRetire += re.t.total; }
      }

      // 연금계좌 넣기(세액공제는 다음 해 돌려받음, 제59조의3)
      for (const a of accounts) {
        const c = a.contrib;
        if (!c || year < c.from || year > c.to) continue;
        const amt = (c.byYear && c.byYear[year] != null) ? c.byYear[year] : c.annual;
        a.balance += amt; a.credited += amt; row.contrib += amt;
        const cap = E.pick('PEN_CREDIT_CAP', date).rows.find(r => r.name.includes('연금저축')).rate;
        const rate = E.pick('PEN_CREDIT_RATE', date).rows.find(r => r.seq === (p.lowIncome ? 1 : 2)).rate;
        const loc = E.pick('LOCAL_TAX', date).rows[0].rate;
        refundNext += Math.floor(Math.min(amt, cap) * rate * (1 + loc));
      }

      // 연금계좌 꺼내기
      let creditedSum = 0, deferredTax = 0;
      const pays = [];
      for (const a of accounts) {
        if (year < a.startYear || a.balance <= 0) continue;
        const remaining = Math.max(1, a.startYear + a.years - year);
        let pay = Math.round(E.annuityPayment(a.balance, A.returnRate, remaining));
        const limitYear = (a.limitYear0 || 1) + (year - a.startYear);
        const lim = E.pensionLimit(a.balance, limitYear, `${year}-01-01`).limit;
        pay = Math.min(pay, lim, a.balance);
        let left = pay;
        const fromNon = Math.min(left, a.nonCredited); left -= fromNon;
        const fromDef = Math.min(left, a.deferred); left -= fromDef;
        const fromCred = Math.min(left, a.credited); left -= fromCred;
        a.paidYears += 1;
        if (fromDef > 0) {
          const r = E.privatePensionTax({ age, date, deferred: fromDef, deferredRetTax: a.deferredRetTax,
            deferredRetIncome: a.deferredRetIncome, actualYear: a.paidYears });
          deferredTax += r.total;
        }
        creditedSum += fromCred;
        a.nonCredited -= fromNon; a.deferred -= fromDef; a.credited -= fromCred;
        a.balance -= pay;
        const gain = Math.round(a.balance * A.returnRate);
        a.credited += gain; a.balance += gain;                 // 불어난 돈은 세액공제 받은 돈과 수익 쪽
        pays.push({ id: a.id, name: a.name, pay, fromNon, fromDef, fromCred, balance: a.balance });
        row.privatePension += pay;
      }
      row.accounts = pays;
      // 아직 꺼내기 전인 계좌도 해마다 불어남
      for (const a of accounts) if (!pays.some(x => x.id === a.id) && a.balance > 0) {
        const gain = Math.round(a.balance * A.returnRate); a.credited += gain; a.balance += gain;
      }

      // 옛 개인연금(비과세): 구간별 금액 + 축하금
      if (p.legacy) {
        for (const s of p.legacy.segments || []) if (year >= s.from && year <= s.to)
          row.legacy += year === s.from && s.fromMonth > 1 ? Math.round(s.annual * (13 - s.fromMonth) / 12) : s.annual;
        for (const x of p.legacy.extras || []) if (x.year === year) row.legacy += x.amount;
      }
      // 국민연금(본인), 배우자 국민연금
      if (year === npStartYear) row.np = npMonthly * (defer || early ? 12 : npFirstMonths);
      else if (year > npStartYear) row.np = npAnnual;
      if (p.spouseNp && year >= p.spouseNp.startYear)
        row.spouseNp = p.spouseNp.monthly * (year === p.spouseNp.startYear ? 12 - ((p.spouseNp.startMonth || 1) - 1) : 12);
      // 주택연금(앱 가정: 정본 계획값)
      if (p.housing && year >= p.housing.from) row.housing = p.housing.monthly * 12;
      // 세금 없는 소득(실업급여 등)
      row.extra = (p.extraIncome || []).filter(x => x.year === year).reduce((s, x) => s + x.amount, 0);

      // 세금: 국민연금 → 사적연금(1,500만원 판정, 분리·종합 비교)
      const npGross = p.np.isNet ? 0 : row.np;           // 정본 값이 세후면 국민연금 세금은 다시 안 셈(앱 가정)
      const publicTaxable = Math.floor(npGross * (p.np.taxableShare ?? 1));
      if (npGross > 0) row.taxPublic = E.publicPensionTax({ annualPension: npGross, taxableShare: p.np.taxableShare ?? 1, date }).total;
      if (creditedSum > 0) {
        const r = E.privatePensionTax({ age, date, credited: creditedSum, publicTaxable });
        row.taxPrivate = r.total; row.privateChoice = r.choice; row.creditedSum = creditedSum; row.sepLimit = r.sepLimit;
      }
      row.taxPrivate += deferredTax;

      // 건보료: 일하는 동안은 직장(세후 월급에 들어 있음, 앱 가정), 그 뒤 배우자 피부양자 → 못 남으면 지역
      const propBase = propertyBaseAt(p, year);
      // 금융자산 수익: 앱 가정으로 모두 이자·배당으로 보고 원천징수 세금을 뺌
      row.gain = Math.round(assets * A.returnRate);
      const fin = E.financialIncomeTax({ income: Math.max(0, row.gain), date: `${year}-12-31` });
      row.taxFin = fin.total; row.finOverComp = fin.overComp; row.finHealth = fin.healthCounted;
      if (row.wage === 0) {
        const spouseOk = p.spouseInsuredUntil ? year <= p.spouseInsuredUntil : !!p.spouseInsured;
        const dep = E.dependentCheck({ income: row.np + row.finHealth, propertyBase: propBase, date: `${year}-01-01` });
        row.dependent = dep.ok && spouseOk;
        row.dependentLight = spouseOk ? dep.light : 'red';
        row.dependentReason = spouseOk ? dep.reason : '배우자가 직장 건보가 아니에요';
        if (!row.dependent) {
          const prem = E.regionalPremium({ publicPension: row.np + row.spouseNp, privatePension: row.privatePension, otherIncome: row.finHealth,
            propertyBase: propBase, date: `${year}-01-01` });
          if (prem.estimated) { row.healthEstimated = true; row.health = (prem.incomePremium + prem.ltc) * 12; } // 재산분은 추정이라 빼고 「추정」 표시
          else row.health = prem.total * 12;
        }
      }

      // 생활비(앱 가정: 물가 반영, 은퇴 뒤·75세부터 줄임)와 큰돈
      const f = age >= 75 ? A.dropAfter75Factor ?? (1 - A.dropAfter75) : year > retireYear ? A.dropAfterRetireFactor ?? (1 - A.dropAfterRetire) : 1;
      row.living = Math.round(p.livingAnnual * Math.pow(1 + (A.inflation || 0), year - startYear) * f);
      row.big = (p.big || []).filter(b => b.year === year).reduce((s, b) => s + b.amount, 0);

      row.inflow = row.wage + row.lump + row.privatePension + row.legacy + row.np + row.spouseNp + row.housing + row.extra + row.refund;
      row.tax = row.taxRetire + row.taxPrivate + row.taxPublic + row.taxFin;
      row.outflow = row.tax + row.health + row.living + row.big + row.contrib;
      assets = assets + row.gain + row.inflow - row.outflow;
      row.end = assets;
      row.accountBal = accounts.reduce((t, a) => t + Math.max(0, a.balance), 0);   // 연금계좌에 남은 돈
      row.endTotal = assets + row.accountBal;
      row.gap = row.wage === 0 && row.np === 0 && year > retireYear; // 소득 빈 기간
      rows.push(row);
    }

    // 요약
    const dep = rows.find(r => r.endTotal < 0);   // 연금계좌 잔액까지 합쳐 바닥나는 해
    const sum = (k) => rows.reduce((s, r) => s + (r[k] || 0), 0);
    const income = { wage: sum('wage'), lump: sum('lump'), privatePension: sum('privatePension'), legacy: sum('legacy'),
      np: sum('np') + sum('spouseNp'), housing: sum('housing') };
    const totalIn = Object.values(income).reduce((a, b) => a + b, 0);
    const gapYears = rows.filter(r => r.gap).map(r => r.year);
    const depletionAge = dep ? dep.age : null;
    const signal = depletionAge === null ? 'green' : depletionAge >= (A.warnAge || 90) ? 'yellow' : 'red';
    return {
      rows, npStartYear, npAnnual, notes,
      summary: { depletionYear: dep ? dep.year : null, depletionAge, signal, income, totalIn,
        tax: sum('tax'), health: sum('health'), living: sum('living'),
        gapFrom: gapYears[0] || null, gapTo: gapYears.length ? gapYears[gapYears.length - 1] : null,
        healthEstimatedYears: rows.filter(r => r.healthEstimated).length, endAssets: assets,
        cashShortYear: (rows.find(r => r.end < 0) || {}).year || null },
    };
  }

  function propertyBaseAt(p, year) {
    if (Array.isArray(p.propertyBaseByYear)) {
      let v = 0;
      for (const s of p.propertyBaseByYear) if (year >= s.from) v = Math.round(s.value * Math.pow(1 + (s.growth || 0), year - s.from));
      return v;
    }
    return p.propertyBase || 0;
  }

  // 두 안 비교: 같은 사람, 손잡이만 바꿔 한 번 더
  function compare(E, profile, patchA, patchB) {
    const apply = (patch) => { const p = clone(profile); patch(p); return p; };
    const a = run(E, apply(patchA)).summary, b = run(E, apply(patchB)).summary;
    return { a, b, diff: { tax: b.tax - a.tax, health: b.health - a.health, endAssets: b.endAssets - a.endAssets } };
  }

  return { run, compare, propertyBaseAt };
});
