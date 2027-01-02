/* 세금·연금 미리 준비 앱 — 집을 한 채씩, 땅·상가·주식을 하나씩 셈하기 (26.12.26, 판 1.9)
 * p.estate가 있을 때만(살지 않는 집이나 땅·상가·주식을 카드로 넣은 사람) projection.js가 부른다. 없으면 셈이 예전 그대로다.
 * - 재산세는 하나씩, 종부세와 월세 세금과 파는 세금은 부부라도 한 사람씩 매긴다. 부부 몫은 집마다 다를 수 있다.
 * - 사는 집은 예전처럼 propertyBaseByYear(집·증여 화면과 주택연금이 함께 씀)에서 읽고, 여기서는 「몇 채인지」만 함께 센다.
 * - 숫자는 모두 숫자 표에서 읽는다. 넣지 않은 것(규제 지역 여러 채의 더 붙는 세율 등)은 SAY에 적어 화면의 「가정」에 보인다.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./numbers-read.js'), require('./house-plan.js'));
  else root.Estate = factory(root.TaxPensionNumbers, root.TaxPensionHouse);
})(typeof self !== 'undefined' ? self : this, function (N, HP) {
  'use strict';
  const H = N.house(), n = N.n, won = (v) => Math.round(v).toLocaleString('ko-KR') + '원', pct = (r) => Math.round(r * 1e4) / 100 + '%', eok = (w) => Math.round(w / 1e6) / 100 + '억원';
  const KIND = { house: '세 준 집·빈 집', farm: '논밭', land: '산·빈 땅', shop: '상가·오피스텔', stock: '상장 안 된 주식', lend: '빌려준 돈', club: '회원권' }, USE = { jeonse: '전세', wolse: '월세', empty: '비어 있음', live: '들어가 삶' };
  const REAL = { house: n('HP_REAL'), farm: n('HP_REAL_LAND'), land: n('HP_REAL_LAND'), shop: n('AS_ES_SHOP') }, PAID = n('AS_ES_PAID'), LOAN = n('AS_ES_LOAN'), KEEP = n('AS_ES_KEEP'), FEE = HP.SELL_COST, SINCE = n('AS_HOME_SINCE'), SELL_AGE = n('AS_ES_SELL');
  const steps = (x, t) => { let s = 0, lo = 0; for (const [u, r] of t) { if (x <= lo) break; s += (Math.min(x, u) - lo) * r; lo = u; } return s; };
  const band = (x, code, y) => { const r = N.list(code, y).find(r => r.hi === null || x <= r.hi); return (r.base || 0) + (x - (r.lo || 0)) * r.rate; };
  const step = (rs, x) => { let v = 0; for (const [lo, r] of rs) if (x >= lo) v = r; return v; }, prog = (x, t) => { if (x <= 0) return 0; for (const [u, r, d] of t) if (x <= u) return x * r - d; return 0; };
  const J = (y) => H.jt[Math.max(2026, Math.min(2029, y))], CGY = (o, y) => o[Math.max(2026, Math.min(2029, y))];
  const TOP = H.pt.rate[H.pt.rate.length - 1][1], dup = (b) => b * H.pt.fmv * TOP, FARM = 1 + H.jt.farm, LOC = 1 + H.local, LFMV = n('LT_FMV'), LMAX = N.list('LT_ALL').slice(-1)[0].rate, SITE = n('AS_ES_SITE');
  const LAW = {
    hold: '지방세법 제106조① · 제110조① · 제111조① · 제112조①(재산세) · 종합부동산세법 제7조~제9조 · 제10조의2 · 제12조~제14조(집은 한 사람씩 합치고, 논밭과 상가는 종부세가 거의 없음)',
    rent: '소득세법 제12조2호나목(집 한 채의 월세는 공시가격 12억원까지 세금 없음) · 제25조①(보증금은 세 채부터) · 제43조②(같이 가진 집은 몫대로) · 제64조의2(한 해 2천만원까지는 따로 낼지 고름) · 제12조2호가목(논밭을 빌려준 돈은 세금 없음)',
    sell: '소득세법 제89조①3호 · 제94조 · 제95조② · 제103조 · 제104조①(파는 세금은 한 사람씩) · 조세특례제한법 제69조(8년 농사지은 땅) · 증권거래세법 제8조①',
    health: '국민건강보험법 시행령 제41조① · 제42조①(집·땅·상가는 재산에 들어가고, 주식과 빌려준 돈은 안 들어감) · 시행규칙 별표 1의2(세금 매기는 월세나 상가 월세가 있으면 가족 건강보험에서 빠짐) · 국민건강보험법 제71조(월급 밖 소득)',
  };
  const SAY = {
    val: '집·땅·상가의 값과 월세는 해마다 물가만큼 올라요. 받은 보증금은 그대로예요',
    off: `공시가격을 안 넣으면 집은 시세의 ${pct(REAL.house)}, 땅은 ${pct(REAL.land)}, 상가는 ${pct(REAL.shop)}로 봐요`,
    loan: `대출은 다달이 내는 돈을 넣었으면 이자를 한 해 ${Math.round(LOAN * 1000) / 10}%로 보고 나머지만큼 줄여요. 안 넣었으면 이자만 내고, 대출은 팔 때 갚아요. 월세 세금에서 이자를 빼 주는 몫은 안 넣었어요`,
    cost: `산 값과 산 해를 안 넣으면 ${SINCE}년 전에 지금 값의 ${pct(PAID)}를 주고 산 것으로 봐요`,
    rent: `월세에서 고치는 돈으로 ${pct(KEEP)}를 빼요. 쓴 돈으로 쳐 주는 비율은 집 월세를 합쳐 낼 때 ${pct(n('AS_ES_COST', 1))}, 상가 월세 ${pct(n('AS_ES_COST', 2))}예요`,
    sell: `팔 때 비용은 값의 ${pct(FEE)}예요. 규제 지역의 여러 채에 더 붙는 세율, 두 채가 잠깐 겹칠 때와 물려받은 집의 특례는 안 넣었어요`,
    farm: `논밭은 낮은 재산세 요건을 갖춘 것으로 봐요. 직접 ${n('FARM_YEARS')}년 넘게 농사지었으면 파는 세금을 한 해 ${eok(n('FARM_FREE'))}까지 빼요`,
    stock: `주식은 중소기업 주식이라 세율을 ${pct(n('ST_TAX', 1))}로 봐요. 큰 회사면 ${pct(n('ST_TAX', 2))}예요. 빌려준 돈은 원금만 돌려받는 것으로 봐요`,
    dep: '세 준 집에 들어가 살면 그해에 세입자 보증금을 돌려주고, 내가 낸 보증금을 돌려받아요',
    low: `${H.pt.lowTo + 1}년부터는 집 한 채의 낮은 재산세율이 이어지는지 안 정해져서 보통 세율로 봤어요. 공시가격에 곱하는 비율은 ${H.pt.oneTo % 100}년과 같다고 봤어요`,
  };
  const saysOf = (p) => { const e = p.estate, hs = e.houses.length > 0, k = (...l) => e.others.some(o => l.includes(o.kind)), sale = [...e.houses, ...e.others].some(x => x.sell);
    return [SAY.val, [...e.houses, ...e.others].some(x => x.loan) && SAY.loan, (hs || k('farm', 'land', 'shop')) && SAY.off, sale && SAY.cost, (e.houses.some(h => h.rent) || k('shop')) && SAY.rent, sale && SAY.sell, k('farm') && SAY.farm, k('stock', 'lend') && SAY.stock, e.houses.some(h => h.move) && SAY.dep, (hs || p.homeNow) && SAY.low].filter(Boolean); };

  // ---------- 파는 세금 ----------
  // 하나를 팔 때 남긴 돈에서 오래 가진 몫까지 뺀 금액(사람마다). shares: 사람마다의 몫, one: 집이 이 한 채뿐인지
  function gainOf({ kind, price, cost, hold, live = 0, year, one, shares, farm8 }) {
    const G = H.cg, gain = price - cost - price * FEE, no = (why) => ({ free: true, g: shares.map(() => 0), add: 0, fix: 0, why }); if (kind === 'lend') return no('돌려받는 원금에는 세금이 없어요');
    if (gain <= 0) return { ...no('남긴 돈이 없어서 세금이 없어요'), fix: kind === 'stock' ? price * n('ST_FEE') : 0 };
    if (kind === 'stock') return { stock: true, g: shares.map(s => gain * s), add: 0, fix: price * n('ST_FEE'), why: `남긴 돈에서 한 사람 ${won(G.basic)}씩 빼고 ${pct(n('ST_TAX', 1))}` };
    const free = kind === 'house' && one && hold >= G.hold; if (free && price <= G.free) return no(`집이 이 한 채뿐이고 ${eok(G.free)}까지라 세금이 없어요`);
    const L = N.row('LAND_LONG'), own = kind === 'farm' && farm8; let r = 0, cap = Infinity, basic = G.basic, add = 0;
    if (free) { if (hold >= G.ltrMin && live >= G.live) { const [h, l] = CGY(G.one, year); r = Math.min(h.y * hold, h.max) + Math.min(l.y * live, l.max); cap = CGY(G.cap, year); } if (year >= 2027 && hold >= G.big.y && live >= G.big.y && price <= G.big.price) basic = G.big.won; }
    else if (kind === 'house') { if (hold >= G.ltrMin) { const [h, l] = CGY(G.etc, year), lv = l && live >= G.live ? Math.min(l.y * live, l.max) : 0; r = year <= 2027 ? Math.min(h.max, h.b + h.y * (Math.floor(hold) - G.ltrMin)) : Math.max(Math.min(h.y * hold, h.max), lv); cap = CGY(G.cap, year); } }
    else if (kind !== 'club') { const plain = kind === 'shop' || own; if (hold >= L.lo && (plain || year <= 2027)) r = Math.min(L.hi, L.base + L.rate * (Math.floor(hold) - L.lo)); if (!plain) add = n('LAND_ADD', null, year); }
    const g = shares.map(s => { const x = (free ? gain * (price - G.free) / price : gain) * s; return x - Math.min(x * r, cap); });
    return { g, add, own, basic, fix: 0, min: kind === 'house' && hold < 2 ? G.short[hold < 1 ? 0 : 1] : 0, why: free ? `${eok(G.free)} 넘는 몫에만 세금이 있어요` : kind === 'house' ? '집이 더 있어서 세금을 내요' : own ? '직접 농사지은 땅이라 깎아 줘요' : add ? `직접 안 쓰는 땅이라 세율에 ${pct(add)}p가 더 붙어요` : '남긴 돈에 세금을 내요' };
  }
  // 한 해에 판 것을 한 사람씩 모아 셈함(같은 해에 여러 개를 팔면 세율이 올라감). 기본으로 빼 주는 금액은 주식과 나머지에 한 번씩. 돌려주는 값: 판 것마다의 세금
  function saleTaxes(list) {
    const tax = list.map(x => x.fix || 0), who = Math.max(0, ...list.map(x => x.g.length));
    for (let i = 0; i < who; i++) {
      const st = list.map((x, k) => [x, k]).filter(([x]) => x.stock && x.g[i] > 0), sg = st.reduce((t, [x]) => t + x.g[i], 0), sTax = Math.max(0, sg - H.cg.basic) * n('ST_TAX', 1) * LOC; st.forEach(([x, k]) => { tax[k] += sTax * x.g[i] / sg; });
      const l = list.map((x, k) => [x, k]).filter(([x]) => !x.stock && x.g[i] > 0), sum = l.reduce((t, [x]) => t + x.g[i], 0); if (!(sum > 0)) continue;
      const cut = Math.min(1, Math.max(...l.map(([x]) => x.basic || 0)) / sum), base = sum * (1 - cut), t0 = prog(base, H.INC);
      for (const [x, k] of l) { const b = x.g[i] * (1 - cut); let t = t0 * x.g[i] / sum + b * x.add; if (x.min) t = Math.max(t, b * x.min); if (x.own) t = Math.max(0, t - n('FARM_FREE')); tax[k] += t * LOC; }
    }
    return tax.map(Math.round);
  }
  const saleTax = (o) => { const g = gainOf(o); return { tax: saleTaxes([g])[0], why: g.why }; };

  // ---------- 월세 세금(한 사람). other: 그 사람의 다른 소득, ded: 이미 다른 소득에서 뺀 금액 ----------
  // rt: 세금 매기는 집 월세(한 해), shop: 상가 월세. T(x): 과세표준 x의 소득세
  function rentTax({ rt = 0, shop = 0, other = 0, ded = 0, way = null }, T) {
    const R = H.rn, shopNet = shop * (1 - n('AS_ES_COST', 2)), t = (x) => T(Math.max(0, x - ded)), base = t(other), withShop = t(other + shopNet), sepOk = rt <= R.sep;
    const sepNet = Math.max(0, rt * (1 - R.cost[0]) - (other + shopNet <= n('RN_SEP') ? R.ded[0] : 0)), allNet = rt * (1 - n('AS_ES_COST', 1)), sep = sepNet * R.tax, all = t(other + shopNet + allNet) - withShop;
    const pick = !rt ? null : way === 'all' || (way === 'sep' && sepOk) ? way : sepOk && sep <= all ? 'sep' : 'all', house = pick === 'sep' ? sep : pick ? all : 0;
    return { won: Math.floor((house + withShop - base) * LOC), pick, sep: sepOk ? Math.floor(sep * LOC) : null, all: Math.floor(all * LOC), shopTax: Math.floor((withShop - base) * LOC), net: pick === 'sep' ? sepNet : pick ? allNet : 0, shopNet, rt, shop };
  }

  /* 세 준 집·땅의 대출: 그해 내는 돈(pay)과 그해 끝에 남은 대출(left).
   * 다달이 내는 돈을 알면 이자(가정 LOAN)를 뺀 만큼 대출이 줄고, 모르면 이자만 내고 대출은 그대로, 0이면 다른 칸에 이미 넣은 것으로 보고 여기서는 안 뺌 */
  function loanAt(x, y, y0) {
    let left = x.loan || 0, pay = 0; if (!left) return { pay, left }; if (x.pay === 0) return { pay, left }; if (x.pay === null || x.pay === undefined) return { pay: left * LOAN, left };
    for (let t = y0; t <= y; t++) { const it = left * LOAN; pay = Math.min(x.pay * 12, left + it); left = Math.max(0, Math.min(left, left + it - pay)); } return { pay, left };
  }
  /* 그해 가진 것. o: {year, age, spAge, infl, home(사는 집의 그해 공시가격, 없으면 0), single(혼자 남은 뒤), month(첫해 시작 달)}
   * 돌려주는 값: items(재산세를 매긴 것), house(july·sept·jong·sum), who[나, 배우자]{rt, shop, base(건강보험 재산), rent}, cash(월세에서 고치는 돈을 뺀 값), off(공시가격 합), debt, count, sale[], move */
  function year(p, o) {
    const e = p.estate, y = o.year, up = Math.pow(1 + o.infl, y - (p.startYear || y)), two = !!o.two && !o.single, who = two ? [0, 1] : [0], sh = (x) => two ? x.share : [1];
    const hs = e.houses.filter(h => !h.sell || y <= h.sell), ot = e.others.filter(x => !x.sell || y <= x.sell), use = (h) => h.move && y >= h.move ? 'live' : h.use, m0 = o.month || 1;
    const all = [...(o.home > 0 ? [{ name: '사는 집', home: true, off: o.home, share: e.homeShare || [1, 0], u: 'live', since: o.since ?? y - SINCE, live: o.since ?? y - SINCE, dep: 0, rent: 0, loan: 0 }] : []), ...hs.map(h => ({ ...h, off: h.off * up, u: use(h), since: h.buy, live: use(h) === 'live' ? h.move : null, rent: h.rent * up }))];
    const one = all.length === 1, P = who.map(() => ({ rt: 0, rent: 0, shop: 0, base: 0, off: 0, liveOff: 0, n: 0, land: 0, dep: 0 })), items = [], y0 = p.startYear || y, lo = (x) => loanAt(x, y, y0); let off = 0, debt = 0, loanPay = 0, cash = 0, prop = 0, jong = 0;
    for (const h of all) {
      const b = h.off * (one ? HP.lowRatio(h.off) : H.pt.fmv), low = one && y <= H.pt.lowTo && h.off <= H.pt.lowLine, t = HP.propertyTax(b, low).total, s = sh(h); prop += t; off += h.off; items.push({ name: h.name, off: h.off, base: b, tax: t });
      const lent = h.u !== 'live', dep = lent ? h.dep || 0 : 0; debt += Math.min(dep, h.off * n('BP_DEP_DEBT')) + lo(h).left; loanPay += lo(h).pay; const r = lent && h.u === 'wolse' ? h.rent * 12 : 0; cash += r * (1 - KEEP);
      who.forEach(i => { const q = P[i]; if (!(s[i] > 0)) return; q.base += b * s[i]; q.off += h.off * s[i]; q.n++; if (!lent) q.liveOff += h.off * s[i]; q.rent += r * s[i]; q.dep += dep * s[i]; });
    }
    for (const x of ot) {
      const f = (x.off || 0) * up, s = sh(x), b = f * LFMV; let t = 0; loanPay += lo(x).pay;
      if (x.kind === 'shop') { t = (b * (1 - SITE) * n('LT_BLDG') + band(b * SITE, 'LT_SITE')) * (1 + H.pt.edu) + b * H.pt.city; debt += Math.min(x.dep || 0, f * n('BP_DEP_DEBT')); }
      else if (x.kind === 'farm') t = b * n('LT_FARM') * (1 + H.pt.edu); else if (x.kind === 'land') { t = band(b, 'LT_ALL') * (1 + H.pt.edu); who.forEach(i => { P[i].land += f * s[i]; }); }
      if (f) { prop += t; off += f; items.push({ name: x.name, off: f, base: b, tax: t }); who.forEach(i => { P[i].base += b * s[i]; }); }
      const r = (x.rent || 0) * 12 * up; if (r) { cash += r * (1 - (x.kind === 'farm' ? 0 : KEEP)); if (x.kind !== 'farm') who.forEach(i => { P[i].shop += r * s[i]; }); }   // 논밭을 빌려준 돈은 세금이 없음
    }
    // 종부세: 한 사람씩. 우리 집이 한 채뿐이면 1주택 규칙(부부가 같이 가지면 적게 나오는 쪽)
    const j = J(y);
    if (y >= 2027) {
      const single = (h, a) => { const lv = h.u === 'live', ded = j.one[lv ? 0 : 1], line = lv ? j.lineOne : ded; if (h.off <= line) return 0; const b = (h.off - ded) * j.fmv; let t = Math.max(0, steps(b, j.two) - dup(b)); t -= Math.min(t * Math.min(H.jt.max, step(H.jt.age, a) + Math.max(lv ? step(j.live, y - (h.live ?? h.since)) : 0, step(j.hold, y - h.since))), j.cut); return t * FARM; };
      const many = (q, joint) => { if (q.off <= j.lineMany) return 0; const ded = joint ? (q.liveOff ? n('JT_DED_PAIR', 1) : n('JT_DED_PAIR', 2)) : j.ded[0] + j.ded[1] * (q.off ? q.liveOff / q.off : 0), b = Math.max(0, q.off - ded) * j.fmv; return Math.max(0, steps(b, q.n >= 3 ? j.many : j.two) - dup(b)) * FARM; };
      if (one) { const h = all[0], s = sh(h), a = two && s[1] > s[0] ? o.spAge ?? o.age : o.age; jong = two && s[0] > 0 && s[1] > 0 ? Math.min(single(h, a), P.reduce((t, q) => t + many(q, true), 0)) : single(h, a); }
      else jong = P.reduce((t, q) => t + many(q, false), 0);
      for (const q of P) { const v = q.land - n('LT_JT_DED'); if (v > 0) { const b = v * j.fmv; jong += Math.max(0, steps(b, N.bands('LT_JT', y)) - b * LFMV * LMAX) * FARM; } }
    }
    // 세금 매기는 월세: 우리 집이 두 채부터(한 채면 공시가격 12억원을 넘을 때만). 보증금은 세 채부터 3억원 넘는 몫
    const taxed = all.length >= 2 || all.some(h => h.off > n('RN_DEP_TWO')); P.forEach(q => { q.rt = taxed ? q.rent : 0; if (all.length >= 3) q.rt += Math.max(0, q.dep - H.rn.free) * H.rn.part * H.rn.rate; });
    const july = m0 <= 7 ? Math.round(prop / 2) : 0, sept = m0 <= 9 ? Math.round(prop / 2) : 0; jong = Math.round(jong);
    // 파는 것, 들어가 사는 것
    const sale = []; let move = 0;
    for (const h of e.houses) { if (h.sell === y) { const v = h.v * up, hold = y - h.buy, t = gainOf({ kind: 'house', price: v, cost: h.cost, hold, live: h.move ? Math.max(0, y - h.move) : h.lived || 0, year: y, one, shares: sh(h) }), dep = use(h) === 'live' ? 0 : h.dep || 0; sale.push({ id: h.id, name: h.name, v, fee: v * FEE, t, dep, loan: lo(h).left }); }
      if (h.move === y) move -= h.dep || 0; }
    for (const x of e.others) if (x.sell === y) { const v = x.kind === 'lend' ? x.v : x.v * up, t = gainOf({ kind: x.kind, price: v, cost: x.cost, hold: y - x.buy, year: y, shares: sh(x), farm8: x.farm8 }), fee = x.kind === 'lend' ? 0 : v * FEE; sale.push({ id: x.id, name: x.name, v, fee, t, dep: x.dep || 0, loan: lo(x).left }); }
    const tx = saleTaxes(sale.map(x => x.t)); sale.forEach((x, i) => { x.tax = tx[i]; x.why = x.t.why; x.get = x.v - x.fee - x.tax - x.dep - x.loan; delete x.t; });
    move += depGet(p, y);
    return { items, house: { july, sept, jong, year: Math.round(prop), sum: july + sept + jong, estate: true }, who: P, cash, off, debt, loanPay, count: all.length, taxed, sale, move, deposit: o.home > 0 ? 0 : depAt(p, y) };
  }

  // 월급 밖 소득이 한 해 기준을 넘는 직장인이 더 내는 건강보험료(장기요양까지). pub: 국민연금(절반만 봄), oth: 이자·월세
  const extraPremium = (E, { pub = 0, oth = 0, date }) => { const k = E.keepPremium({ monthlyPay: 0, publicPension: pub, otherIncome: oth, date }); return { month: k.extra + Math.floor(k.extra * k.ltcRate), over: k.over, line: k.line, rate: k.rate }; };

  // 내가 낸 전세·월세 보증금: 그해 남아 있는 금액(depAt)과 그해 돌려받아 쓸 수 있게 된 돈(depGet). back이 붙은 줄만 돈이 들어옴
  const depAt = (p, y) => { let d = p.deposit || 0; for (const s of p.depositByYear || []) if (y >= s.from) d = s.back ? Math.min(d, s.value) : s.value; return d; };
  const depGet = (p, y) => (p.depositByYear || []).some(s => s.back && s.from === y) ? Math.max(0, depAt(p, y - 1) - depAt(p, y)) : 0;
  // 집 말고 다른 집이 있는지(그해)
  const more = (p, y) => p.estate ? p.estate.houses.filter(h => !h.sell || y <= h.sell) : [];
  const moreOff = (p, y, infl) => more(p, y).reduce((s, h) => s + h.off * Math.pow(1 + infl, y - (p.startYear || y)), 0);
  // 팔 계획이 없는 것을 모두 판다면: SELL_AGE살(지났으면 다음 해)에 판 것으로 바꾼 입력
  const idle = (p) => p.estate ? [...p.estate.houses.filter(h => !h.sell && !h.move), ...p.estate.others.filter(x => !x.sell)] : [];
  // out: 안 팔면 돈이 떨어지는 해. 그보다 늦게 팔면 소용이 없어서 그 앞 해로 당김
  function sellAll(p, nowYear, out) { const q = JSON.parse(JSON.stringify(p)), y = Math.max(nowYear + 1, Math.min(Number(String(p.birth).slice(0, 4)) + SELL_AGE, out ? out - 1 : Infinity)); for (const x of idle(q)) x.sell = y; return { profile: q, year: y, age: y - Number(String(p.birth).slice(0, 4)), names: idle(p).map(x => x.name) }; }
  return { loanAt, depAt, depGet, KIND, USE, REAL, PAID, LOAN, SINCE, SELL_AGE, LAW, SAY, saysOf, saleTax, rentTax, year, extraPremium, gainOf, saleTaxes, more, moreOff, idle, sellAll };
});
