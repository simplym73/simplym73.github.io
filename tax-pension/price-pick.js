/* 세금·연금 미리 준비 앱 — 집이나 땅을 어떤 가격으로 신고할까 (26.12.26, 판 1.8)
 * 상속·증여·가족끼리 사고팔기에서 신고하는 가격 두 가지를 나란히 셈한다. 받을 때 세금과 나중에 팔 때 세금을 합쳐서 본다.
 * 여기서 셈한 값은 노후 계획에 넣지 않는다. 숫자는 모두 숫자 표에서 읽고, 집 파는 세금은 house-plan.js의 sellTax를 쓴다.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./numbers-read.js'), require('./house-plan.js'));
  else root.PricePick = factory(root.TaxPensionNumbers, root.TaxPensionHouse);
})(typeof self !== 'undefined' ? self : this, function (N, HP) {
  'use strict';
  const H = N.house(), n = N.n, sum = (o) => o.parts.reduce((s, p) => s + p[1], 0);
  const prog = (x, t) => { if (x <= 0) return 0; for (const [u, r, d] of t) if (x <= u) return x * r - d; return 0; };
  const KIND = { house: '단독주택', villa: '빌라', apt: '아파트', land: '땅' }, EV = { inh: '상속받아요', gift: '증여해요', deal: '가족끼리 사고팔아요', sell: '팔아요', keep: '그냥 갖고 있어요' };
  const REAL = { house: n('HP_REAL_HOUSE'), villa: n('HP_REAL'), apt: n('HP_REAL'), land: n('HP_REAL_LAND') };
  const PLAN = { tax: 1, free: 1, keep: 1 }, AFTER = { inh: [3, 5, 10, 20], gift: [5, 11, 20], deal: [3, 5, 10] }, PAY = [1, .9, .8, .7, .6, .5];
  const start = (ev) => ({ ev, type: 'house', value: 5e8, plan: 'tax', open: false, dep: 0, rent: 0, debt: 0, off: null, sp: true, other: 0, after: n('AS_PP_AFTER', { inh: 1, gift: 2, deal: 3 }[ev] || 1), farm: false, to: 'kid', cost: n('AS_PP_COST'), pay: null });

  // 저장된 답은 꼴이 맞는 것만 받음
  function clean(v) {
    if (!v || typeof v !== 'object' || !['inh', 'gift', 'deal'].includes(v.ev)) return null;
    const a = start(v.ev), num = (k, lo, hi) => { if (Number.isFinite(v[k])) a[k] = Math.max(lo, Math.min(hi, v[k])); };
    if (KIND[v.type]) a.type = v.type; if (PLAN[v.plan]) a.plan = v.plan; num('value', 1e7, 1e14);
    for (const k of ['open', 'sp', 'farm']) if (typeof v[k] === 'boolean') a[k] = v[k];
    for (const k of ['dep', 'debt', 'other']) num(k, 0, 1e14); num('rent', 0, 1e11); num('cost', 0, 1); if (Number.isFinite(v.hold)) a.hold = Math.max(0, Math.min(60, v.hold));
    if (Number.isFinite(v.off)) a.off = Math.max(1e6, Math.min(1e14, v.off)); if (AFTER[v.ev].includes(v.after)) a.after = v.after;
    if (v.to === 'sp') a.to = 'sp'; if (PAY.includes(v.pay)) a.pay = v.pay;
    return fit(a);
  }
  // 땅은 한 채라 세금이 없는 경우가 없음
  const fit = (a) => a.type === 'land' && a.plan === 'free' ? { ...a, plan: 'tax' } : a;

  // 감정 비용(부가세까지). 공시가격이 기준을 넘으면 두 곳
  function fee(v, G) { const b = N.list('AP_FEE').find(r => v <= r.hi) || N.list('AP_FEE').at(-1); return Math.round((b.base + Math.max(0, v - b.lo) * b.rate) * (1 + n('AP_VAT')) * (G > n('AP_TWO') ? 2 : 1)); }
  // 땅 파는 세금. 쓰지 않는 땅은 세율이 더 붙고, 28년부터는 오래 가진 몫도 안 빼 줌
  function landTax({ price, cost, exp = 0, hold, year, farm }) {
    const g = price - cost - exp; if (g <= 0) return 0;
    const L = N.row('LAND_LONG'), r = (farm || year <= 2027) && hold >= L.lo ? Math.min(L.hi, L.base + L.rate * (Math.floor(hold) - L.lo)) : 0, b = Math.max(0, g * (1 - r) - H.cg.basic);
    return Math.round((prog(b, H.INC) + (farm ? 0 : n('LAND_ADD', null, year) * b)) * (1 + H.local));
  }
  // 나중에 파는 세금. cost = 신고한 값(그게 산 값이 됨)
  function later(a, price, cost, exp, hold, held, year) {
    if (a.plan === 'keep') return 0;
    if (a.type === 'land') return landTax({ price, cost, exp, hold, year, farm: a.farm });
    return HP.sellTax({ price, cost, exp, hold, held, live: a.plan === 'free' ? Math.min(hold, 3) : 0, year, many: a.plan === 'tax' }).tax;
  }
  const cutFile = 1 - H.gf.file;
  const inhTax = (a, v, cut) => { const ih = H.ih, base = v + a.other - a.dep - a.debt - ih.all - (a.sp ? ih.sp[0] : 0) - ih.funeral - cut; return Math.round(prog(Math.max(0, base), H.GIFT) * cutFile); };
  const giftTax = (a, v) => Math.round(prog(Math.max(0, v - H.gf.ded[a.to === 'sp' ? 0 : 1]), H.GIFT) * cutFile);
  // 받을 때 취득세(함께 내는 지방교육세·농어촌특별세는 뺌)
  const giftAq = (v, G) => Math.round((G <= n('AQ_GIFT_LOW') ? Math.min(G, v) : v) * H.aq.gift[0]);
  const buyAq = (a, v) => { const q = H.aq; return Math.round(v * (a.type === 'land' ? n('AQ_SHOP') : v <= q.low.p ? q.low.r : v < q.high.p ? (v / 1e8 * 2 / 3 - 3) / 100 : q.high.r)); };

  function run(a0, o = {}) {
    const a = fit(a0), g = o.infl || 0, y0 = o.year, V = a.value, G = Math.round(a.off || V * REAL[a.type]), yr = y0 + a.after, P = Math.round(V * Math.pow(1 + g, a.after)), apt = a.type === 'apt';
    if (a.ev === 'deal') return deal(a, V, P, yr);
    // 낮은 쪽: 공시가격. 세놓았거나 빚이 걸린 집은 보증금이나 빚으로 셈한 값과 견줘 큰 쪽(아파트는 이웃 집이 팔린 값)
    const byRent = a.open ? a.dep + a.rent * 12 / n('RENT_CAP') : 0, byDebt = a.open ? a.dep + a.debt : 0, L0 = Math.max(G, byRent, byDebt), from = L0 === G ? 'off' : byRent >= byDebt ? 'rent' : 'debt';
    const x = a.open ? a : { ...a, dep: 0, rent: 0, debt: 0 }, L = apt ? V : L0, hiV = apt ? Math.round(V * (1 - n('AS_PP_LOW'))) : V, f = fee(hiV, G);
    const one = (key, name, v, c) => {
      const parts = [];
      if (a.ev === 'inh') { parts.push(['상속세', inhTax(x, v, Math.min(c, n('AP_CUT')))]); if (a.plan !== 'keep') parts.push(['팔 때 세금', later(a, P, v, 0, a.after, Math.max(2, a.after), yr)]); }
      else {
        const t = giftTax(a, v), q = giftAq(v, G); parts.push(['증여세', t], ['취득세', q]);
        if (a.plan !== 'keep') { let s = later(a, P, v, q, a.after, a.after, yr);
          if (a.after < n('GIFT_BACK') && a.plan === 'tax') { const h = a.after + (a.hold ?? n('AS_PP_HOLD')); s = Math.max(s, later(a, P, Math.round(V * a.cost), t, h, h, yr)); }   // 10년 안에 팔면 주신 분이 산 값으로
          parts.push(['팔 때 세금', s]); }
      }
      if (c) parts.push(['감정 비용', c]);
      const r = { key, name, value: v, parts }; r.sum = sum(r); return r;
    };
    const low = one('low', apt ? '이웃 집이 팔린 값' : from === 'off' ? '공시가격' : from === 'rent' ? '보증금으로 셈한 값' : '빚으로 셈한 값', L, 0), high = one('high', '감정가', hiV, f), d = low.sum - high.sum;
    // 감정 비용만큼도 못 아끼면 감정하라고 하지 않음
    const best = d > f ? 'high' : 'low', same = best === 'low' && -d <= f + 1e4;
    const tax = (r) => r.parts[0][1], again = apt || L >= V ? 0 : (a.ev === 'inh' ? inhTax(x, V, 0) : giftTax(a, V)) - tax(low);
    return { a, ev: a.ev, V, G, L, from, P, year: yr, fee: f, two: G > n('AP_TWO'), low, high, best, diff: Math.abs(d), same, apt, again, aq: a.ev === 'inh' ? Math.round(G * n('AQ_INH', a.type === 'land' && a.farm ? 2 : 1)) : 0 };
  }

  // 가족끼리 사고팔기: 시세대로 사고 깎을 돈을 현금으로 받기 ↔ 처음부터 싸게 사기
  function deal(a, V, P, yr) {
    const F = N.row('FAM_LOW'), R = N.row('AS_PP_ROOM'), slack = Math.min(F.base, V * F.rate), cut = Math.round(a.pay ? V * (1 - a.pay) : Math.min(F.base - R.hi, V * (F.rate - R.rate)));
    const over = Math.max(0, cut - slack), deemed = cut >= Math.min(H.aq.deem.won, H.aq.deem.r * V), gone = (v, extra) => a.plan === 'keep' ? 0 : later(a, P, v + extra, 0, a.after, a.after, yr);
    const kid = { ...a, to: 'kid' }, mk = (key, name, v, parts) => { const r = { key, name, value: v, parts }; r.sum = sum(r); return r; }, s = a.plan === 'keep' ? [] : ['팔 때 세금'];
    const high = mk('high', '시세대로 사고 그만큼 현금으로 받기', V, [['증여세', giftTax(kid, cut)], ['취득세', buyAq(a, V)], ...s.map(k => [k, gone(V, 0)])]);
    // 증여세를 매긴 몫은 나중에 산 값에 더해 줌. 시세보다 많이 싸면 취득세를 증여로 보고 매김
    const low = mk('low', '처음부터 싸게 사기', V - cut, [['증여세', giftTax(kid, over)], ['취득세', deemed ? Math.round(V * H.aq.gift[0]) : buyAq(a, V)], ...s.map(k => [k, gone(V - cut, over)])]);
    const d = high.sum - low.sum;
    return { a, ev: 'deal', V, G: Math.round(V * REAL[a.type]), P, year: yr, cut, slack, over, deemed, low, high, best: d > 0 ? 'low' : 'high', diff: Math.abs(d), same: Math.abs(d) < 1e4, fee: 0, again: 0, apt: a.type === 'apt', aq: 0 };
  }

  // 답이 바뀌는 때: 고른 것 하나만 바꿔 다시 셈해서, 유리한 쪽이 정말 뒤집힐 때만 말함
  function flips(a, o) {
    const r = run(a, o), out = [];
    for (const p of ['tax', 'free', 'keep']) { if (p === r.a.plan || (p === 'free' && a.type === 'land')) continue; const x = run({ ...a, plan: p }, o); if (x.best !== r.best || x.same !== r.same) out.push({ plan: p, r: x }); }
    return out;
  }
  // 현금으로 줄까, 상가를 사서 줄까(금액 v, 기준시가 비율 k)
  function shop(v, k = n('AS_PP_SHOP')) {
    const kid = { to: 'kid' }, off = Math.round(v * k), cash = { tax: giftTax(kid, v) }, b = { tax: giftTax(kid, off), aqBuy: Math.round(v * n('AQ_SHOP')), aqGift: Math.round(off * H.aq.gift[0]) };
    return { v, k, off, cash: cash.tax, shop: b.tax + b.aqBuy + b.aqGift, ...b };
  }
  // 빈 땅을 27년까지 팔 때와 28년에 팔 때(보기: 5억원에 사서 20년 가진 땅을 10억원에)
  const landWhen = (price = 10e8, cost = 5e8, hold = 20) => ({ price, cost, hold, before: landTax({ price, cost, hold, year: 2027 }), after: landTax({ price, cost, hold, year: 2028 }) });

  const L = (k, name, law) => ({ k, name, law });
  const LAW = [
    L('order', '신고하는 값의 순서', '상속세 및 증여세법 제60조 · 시행령 제49조'), L('near', '비슷한 집 고르기', '상속세 및 증여세법 시행규칙 제15조③1호'), L('rent', '세놓거나 빚이 걸린 집', '상속세 및 증여세법 제61조⑤ · 제66조'),
    L('cost', '신고한 값이 산 값이 됨', '소득세법 시행령 제163조⑨'), L('obj', '땅의 공시가격이 틀렸을 때', '부동산 가격공시에 관한 법률 제11조①②'), L('back', '10년 안에 팔면 주신 분이 산 값', '소득세법 제97조의2'), L('dead', '물려받은 집은 돌아가신 분이 산 날부터', '소득세법 제104조②1호'),
    L('aq', '받을 때 취득세', '지방세법 제10조의2 · 제11조①1·2호'), L('fam', '가족끼리 싸게 사기', '상속세 및 증여세법 제35조 · 지방세법 제7조⑪ · 소득세법 시행령 제167조③④'), L('again', '국세청이 다시 감정하기', '상속세 및 증여세법 시행령 제49조① · 사무처리규정 제72조②'),
    L('land', '쓰지 않는 땅', '소득세법 제104조①8호 · 제95조 · 시행령 제168조의8 · 제168조의14'), L('penalty', '제때 신고하고 냈으면 벌금 같은 세금이 없음', '국세기본법 제47조의3④ · 제47조의4③'),
  ];
  return { KIND, EV, AFTER, PAY, REAL, LAW, start, clean, fit, run, flips, shop, landWhen, landTax, fee };
});
