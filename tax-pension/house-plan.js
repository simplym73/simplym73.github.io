/* 세금·연금 미리 준비 앱 — 집·증여를 노후 계획에 넣어 보기 (26.12.24, 판 0.8)
 * 1) 집 세금(재산세·종부세): 해마다 표(projection.js)가 이 파일의 함수로 셈한다.
 * 2) 넣어 본 일(tries): 집 줄이기·집 팔고 전세·자녀에게 주기를 입력(profile)에 덧입힌다. 시트는 고치지 않는다.
 * 같은 돈을 두 번 세지 않는 법
 *  - 취득세는 집 살 때 부대비용 안에 있다고 보고 따로 더하지 않는다.
 *  - 집을 줄이거나 팔면 주택연금을 뺀다(작은 집으로 다시 고른 때만 줄여서 넣는다).
 *  - 자녀에게 주는 돈은 시트의 큰돈 한 줄을 바꾸거나, 큰돈에 없는 새 돈일 때만 더한다.
 *  - 집 판 돈은 세금·비용·새 집값을 뺀 한 줄만 넘긴다.
 * 세율은 숫자 표(numbers.js)에서 읽는다. 「집·증여·상속 세금」 도구(house-tax.html)도 같은 묶음(N.house())을 쓰고, 시험이 두 셈을 서로 맞춰 본다.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./numbers-read.js'));
  else root.TaxPensionHouse = factory(root.TaxPensionNumbers);
})(typeof self !== 'undefined' ? self : this, function (N) {
  'use strict';
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const won = (n) => Math.round(n).toLocaleString('ko-KR') + '원';
  const pct = (r) => (Math.round(r * 10000) / 100) + '%';

  const H = N.house(), mwon = (w) => Math.round(w / 1e7) + '천만원', won억 = (w) => Math.round(w / 1e6) / 100 + '억원';
  const PEN_MAX = N.n('PEN_DOWN_MAX'), PEN_AGE = N.n('PEN_DOWN_AGE'), PEN_PRICE = N.n('PEN_DOWN_LINE');   // 집 줄이고 남은 돈을 연금통장에
  const at = (o, y) => o[Math.max(2026, Math.min(2029, y))];   // 해마다 다른 값. 2029년 뒤는 2029년 값 그대로
  const step = (rs, x) => { let v = 0; for (const [lo, r] of rs) if (x >= lo) v = r; return v; };   // [시작, 비율]

  // 근거 줄. 축 사전 「2-1 계산값」에는 아직 없는 줄이라 여기 둔다(더하기는 제안으로 남김)
  const LAW = [
    { k: 'base', name: '재산세 과세표준(공시가격 × ' + pct(H.pt.fmv) + ', 집이 한 채면 ' + pct(H.pt.one[0][1]) + '~' + pct(H.pt.one[H.pt.one.length - 1][1]) + ')', law: '지방세법 제110조① · 시행령 제109조①2호', vr: 'VR-0116', status: '확인됨', checked: '2026-12-24' },
    { k: 'rate', name: '주택 재산세 세율', law: '지방세법 제111조①3호나목', vr: 'VR-0222', from: '2011-01-01', status: '확인됨', checked: '2026-12-24' },
    { k: 'city', name: '도시지역분 ' + pct(H.pt.city), law: '지방세법 제112조①2호', vr: 'VR-0223', from: '2011-01-01', status: '확인됨', checked: '2026-12-24' },
    { k: 'day', name: '6월 1일에 가진 사람이 냄', law: '지방세법 제107조 · 제114조', vr: '', status: '확인됨', checked: '2026-12-24' },
    { k: 'low', name: '1주택 낮은 세율·비율(' + Math.round(H.pt.one[0][1] * 100) + '~' + pct(H.pt.one[2][1]) + ')', law: '지방세법 제111조의2 · 시행령 제109조①2호 단서', vr: 'VR-0498', status: `낮은 세율은 ${H.pt.lowTo % 100}년까지 확인됨 · 비율은 ${H.pt.oneTo % 100}년분까지만 확인됨`, checked: '2027-01-02' },
    { k: 'jong', name: '종부세 1세대 1주택 공제 ' + won억(H.jt[2027].one[0]), law: '종합부동산세법 제7조 · 제8조① · 제9조', vr: '', from: '2027-01-01', status: '공정시장가액비율(' + pct(H.jt[2027].fmv) + ')은 확인 전', checked: '2026-12-24' },
    { k: 'share', name: '지역 건강보험료는 지역가입자 재산만', law: '국민건강보험법 제69조⑤ · 제72조①', vr: '', status: '확인됨', checked: '2026-12-24' },
    { k: 'sell', name: '1세대 1주택 양도세(' + won억(H.cg.free) + '까지 없음)', law: '소득세법 제89조①3호 · 제95조 · 제103조', vr: 'VR-0033', status: '확인됨', checked: '2026-12-24' },
    { k: 'gift', name: '증여재산공제·혼인출산 공제', law: '상속세 및 증여세법 제47조② · 제53조 · 제53조의2 · 제56조 · 제69조', vr: 'VR-0070 · VR-0075', status: '확인됨', checked: '2026-12-24' },
  ];
  const lawText = (...ks) => LAW.filter(l => ks.includes(l.k)).map(l => l.law).join(' · ');

  const INC = H.INC, GIFT = H.GIFT;
  const prog = (x, t) => { if (x <= 0) return 0; for (const [u, r, d] of t) if (x <= u) return x * r - d; return 0; };
  const steps = (x, t) => { let s = 0, lo = 0; for (const [u, r] of t) { if (x <= lo) break; s += (Math.min(x, u) - lo) * r; lo = u; } return s; };

  const NORMAL = H.pt.fmv, ONE = H.pt.one;
  const lowRatio = (official) => ONE.find(([u]) => official <= u)[1];
  // 과세표준이 1주택 낮은 비율로 만든 값일 때의 공시가격
  function officialFrom(base) { for (const [u, r] of ONE) if (base / r <= u) return base / r; }

  // 한 해 재산세(한 채). low = 1주택 낮은 세율(29년분까지)
  function propertyTax(base, low) {
    const [, r, lo, b] = (low ? H.pt.low : H.pt.rate).find(([u]) => base <= u), tax = b + (base - lo) * r, edu = tax * H.pt.edu, city = base * H.pt.city;
    return { tax, edu, city, total: tax + edu + city };
  }
  // 27년부터 1세대 1주택에 직접 사는 경우의 종부세(농어촌특별세 포함). 그 앞 해는 셈하지 않고 문턱만 봄
  function jongTax({ official, year, age, hold }) {
    const J = at(H.jt, year), line = J.lineOne; if (year < 2027) return { total: 0, line, over: official > line };
    if (official <= line) return { total: 0, line, over: false };
    const base = (official - J.one[0]) * J.fmv, raw = steps(base, J.two), dup = base * NORMAL * H.pt.rate[H.pt.rate.length - 1][1];
    let t = Math.max(0, raw - dup);
    const ag = step(H.jt.age, age), hy = step(J.live, hold);
    t -= Math.min(t * Math.min(H.jt.max, ag + hy), J.cut);
    return { total: t * (1 + H.jt.farm), line, over: true };
  }
  // 그해 집 세금: base = 그해 과세표준(집 전체). months = 그해 셈을 시작하는 달(첫해만), normal = 과세표준이 보통 비율(60%)로 만든 값, many = 집이 더 있어 1주택 낮은 세율을 못 씀
  function yearTax({ base, year, age, hold, normal, many, startMonth = 1 }) {
    if (!(base > 0)) return null;
    const official = normal ? base / NORMAL : officialFrom(base), low = year <= H.pt.lowTo && !many && official <= H.pt.lowLine;
    const p = propertyTax(base, low), j = jongTax({ official, year, age, hold });
    const july = startMonth <= 7 ? p.total / 2 : 0, sept = startMonth <= 9 ? p.total / 2 : 0;
    return { base, official, low, ...p, jong: Math.round(j.total), jongLine: j.line, july: Math.round(july), sept: Math.round(sept), year: Math.round(p.total), sum: Math.round(july) + Math.round(sept) + Math.round(j.total) };
  }

  // 1세대 1주택을 파는 세금(2년 넘게 갖고 산 집). 도구의 sellCore에서 1주택 갈래와 같은 셈
  // many = 집이 더 있어 세금을 내는 경우(더 붙는 세율은 없다고 봄), held = 짧게 갖고 판 세율을 따질 햇수(물려받은 집은 돌아가신 분이 산 날부터라 hold와 다름)
  function sellTax({ price, cost, exp, hold, live, year, many = false, held = hold }) {
    const gain = price - cost - exp; if (gain <= 0) return { tax: 0, gain, why: '남긴 돈이 없어요' };
    const G = H.cg, free = !many && held >= G.hold && live >= G.live;
    if (free && price <= G.free) return { tax: 0, gain, why: won억(G.free) + ' 이하 1주택이라 세금이 없어요' };
    const tg = free ? gain * (price - G.free) / price : gain;
    let r = 0, cap = Infinity;
    if (free && hold >= G.ltrMin) { const [h, l] = at(G.one, year); r = Math.min(h.y * hold, h.max) + Math.min(l.y * live, l.max); cap = at(G.cap, year); }
    else if (many && hold >= G.ltrMin) { const [h, l] = at(G.etc, year), lv = l && live >= G.live ? Math.min(l.y * live, l.max) : 0; r = year <= 2027 ? Math.min(h.max, h.b + h.y * (Math.floor(hold) - G.ltrMin)) : Math.max(Math.min(h.y * hold, h.max), lv); cap = at(G.cap, year); }
    const ded = Math.min(tg * r, cap), basic = year >= 2027 && hold >= G.big.y && live >= G.big.y && price <= G.big.price ? G.big.won : G.basic, base = Math.max(0, tg - ded - basic);
    let t = prog(base, INC); if (held < 1) t = Math.max(t, base * G.short[0]); else if (held < 2) t = Math.max(t, base * G.short[1]);
    return { tax: Math.round(t * (1 + H.local)), gain, why: free ? won억(G.free) + ' 넘는 몫에만 세금이 있어요' : many ? '집이 더 있어서 세금을 내요' : '2년이 안 돼서 세금이 커요' };
  }

  // 어른 자녀에게 줄 때 증여세(기한 안에 신고하면 깎음). prior = 그 앞 10년 안에 준 돈
  function giftTax({ amount, prior = 0, marry = false, payer = 'child' }) {
    const ded = H.gf.ded[1] + (marry ? H.gf.marry : 0), raw = (x) => prog(Math.max(0, x - ded), GIFT);
    const need = (a) => Math.max(0, raw(prior + a) - raw(prior)) * (1 - H.gf.file);
    let tax = need(amount), extra = 0;
    if (payer === 'me') { for (let i = 0; i < 60; i++) tax = need(amount + tax); extra = tax; }   // 대신 낸 세금도 준 돈으로 봄
    return { tax: Math.round(tax), extra: Math.round(extra), ded, base: Math.max(0, prior + amount + extra - ded) };
  }

  const estLib = () => typeof module === 'object' && module.exports ? require('./estate.js') : self.Estate;
  // ---------- 넣어 본 일 ----------
  const SELL_COST = N.n('AS_SELL_COST');                 // 앱 가정: 중개비·이사비
  const infl = (p) => (p.assume && p.assume.inflation) || 0;
  // 지금(또는 살) 집: 값의 기준 해와 산 값
  function homeOf(p) {
    if (p.noHome) return null;
    if (p.house) return { price: p.house.price, year: p.house.year, cost: p.house.price, exp: p.house.price * p.house.extraRate, since: p.house.year, extraRate: p.house.extraRate, plan: true };
    if (p.homeNow) return { price: p.homeNow.price, year: p.startYear, cost: p.homeNow.cost, exp: 0, since: p.homeNow.since, extraRate: p.homeNow.extraRate ?? N.n('AS_BUY_COST'), plan: false };
    return null;
  }
  const valueAt = (h, y, g) => h.price * Math.pow(1 + g, Math.max(0, y - h.year));
  const minYear = (p, nowYear) => { const h = homeOf(p); return h ? Math.max(h.since + 2, nowYear + 1) : null; };
  // 자녀에게 줄 돈으로 바꿀 수 있는 큰돈(집·여행·간병은 뺌)
  const bigLines = (p) => (p.big || []).filter(b => !b.house && !b.auto && b.name !== '여행' && b.name !== '부양·간병' && b.name !== '차').map(b => ({ year: b.year, amount: b.amount, name: b.label || b.name || '큰돈' }));

  function defaults(id, p, nowYear, short) {
    if (id === 'gift') { const l = bigLines(p); return { year: Math.max(nowYear + 1, l.length ? l[l.length - 1].year : nowYear + 5), amount: 100000000, from: null, marry: true, prior: 0, payer: 'child' }; }
    const lo = minYear(p, nowYear) || nowYear + 1, y = Math.max(lo, short ? short - 1 : lo);
    return id === 'sell' ? { year: y, grow: 'cpi', dep: 60 } : { year: y, grow: 'cpi', size: 60, hp: false, pen: false };
  }

  function segs(p) { return Array.isArray(p.propertyBaseByYear) && p.propertyBaseByYear.length ? p.propertyBaseByYear : p.propertyBase ? [{ from: p.startYear || 0, value: p.propertyBase, growth: 0 }] : []; }
  function baseAt(p, y) { let v = 0; for (const s of segs(p)) if (y >= s.from) v = Math.round(s.value * Math.pow(1 + (s.growth || 0), y - s.from)); return v; }

  function applyHouse(p, t, out, nowYear) {
    const h = homeOf(p), a = t.a; if (!h) { out.push({ id: t.id, ok: false, reason: '계획에 집이 없어서 넣을 수 없어요.' }); return p; }
    const Y = Math.max(minYear(p, nowYear), a.year), g = a.grow === 'flat' ? 0 : infl(p), V = Math.round(valueAt(h, Y, g)), hold = Y - h.since;
    const others = p.estate ? p.estate.houses.filter(x => !x.sell || Y <= x.sell).length : 0, st = sellTax({ price: V, cost: h.cost, exp: h.exp, hold, live: hold, year: Y, many: others > 0 }), fee = Math.round(V * SELL_COST), sell = t.id === 'sell';
    const next = Math.round(V * (sell ? a.dep : a.size) / 100), buy = sell ? 0 : Math.round(next * h.extraRate), owe = p.house && p.house.loan ? Math.round(estLib().loanAt(p.house, Y, p.house.year).left) : 0, cash = V - st.tax - fee - next - buy - owe;
    const f = [`${Y}년 집값 ${won(V)}` + (g ? ` (${h.year}년 ${won(h.price)}이 해마다 ${pct(g)} 오른 것으로 봄)` : ' (집값이 그대로인 것으로 봄)'), `− 양도세 ${won(st.tax)} (${st.why})`, `− 파는 비용 ${won(fee)} (집값의 ${pct(SELL_COST)})`,
      sell ? `− 새로 낼 전세금 ${won(next)}` : `− 새 집값 ${won(next)}`, ...(sell ? [] : [`− 새 집 살 때 드는 비용 ${won(buy)} (취득세·중개비 ${pct(h.extraRate)})`]), ...(owe ? [`− 집을 살 때 빌린 돈 가운데 남은 ${won(owe)}`] : []), `= 손에 남는 돈 ${won(cash)}`].join('\n');
    const why = { title: sell ? '집 팔고 남은 돈' : '집 줄이고 남은 돈', assume: [g ? `집값은 해마다 물가만큼(${pct(g)}) 올라요` : '집값은 지금 그대로예요', `파는 비용은 집값의 ${pct(SELL_COST)}예요`, others ? '산 뒤로 직접 살았고, 6월 1일이 지난 뒤에 팔아요. 다른 집이 있어서 세금을 내요. 규제 지역의 더 붙는 세율은 안 넣었어요' : '집은 한 채이고 산 뒤로 직접 살아요. 6월 1일이 지난 뒤에 팔아요', '세율과 기준 금액은 이미 정해진 법까지만 넣고, 그 뒤로는 그대로 간다고 봐요'], rule: lawText('sell') + '\n판 돈은 건강보험료 소득이 아니에요(국민건강보험법 시행령 제41조①). 그 돈의 이자만 다음 해부터 들어가요.', formula: f, source: '「집·상속」에서 고른 값 · 집값은 ' + (p.src === 'own' ? '넣은 값' : '시트 집 구입 줄') };
    if (cash >= 0) (p.houseSale = p.houseSale || []).push({ year: Y, amount: cash, why });
    else (p.big = p.big || []).push({ year: Y, amount: -cash, name: '집 옮기며 더 드는 돈', auto: true });
    // 과세표준: 다음 해부터 새 집 크기만큼(6월 1일이 지난 뒤 파는 것으로 봄)
    const s = segs(p), cur = baseAt(p, Y + 1), gr = s.length ? s[s.length - 1].growth || 0 : 0;
    p.propertyBaseByYear = [...s, { from: Y + 1, value: sell ? 0 : Math.round(cur * a.size / 100), growth: sell ? 0 : gr }];
    if (sell) p.depositByYear = [...(p.depositByYear || []), { from: Y + 1, value: next }];
    let hp = null;
    if (p.housing) {
      if (!sell && a.hp) { const m0 = p.housing.monthly; hp = { from: Math.max(p.housing.from, Y + 1), monthly: Math.round(m0 * a.size / 100), before: m0 }; p.housing = { from: hp.from, monthly: hp.monthly, ...(p.housing.made ? { made: true, startMonth: hp.from === p.housing.from ? p.housing.startMonth : 1 } : {}) }; }
      else { hp = { off: true, before: p.housing.monthly }; p.housing = null; }
    }
    p.houseMoved = { year: Y, kind: t.id };
    // 집을 줄이고 남은 돈은 새 연금저축에 1억원까지(소득세법 시행령 제40조의2②1호다목): 본인이나 배우자가 60세 이상, 부부 합쳐 한 채, 기준시가 12억원 이하, 6개월 안에
    let pen = null;
    if (!sell) { const by = p.birth ? +String(p.birth).slice(0, 4) : null, sb = p.spouseBirth ? +String(p.spouseBirth).slice(0, 4) : null, age = Math.max(by ? Y - by : 0, sb ? Y - sb : 0), max = Math.min(PEN_MAX, Math.max(0, V - next)), amt = Math.floor(Math.min(max, Math.max(0, cash)) / 1e6) * 1e6;
      pen = { can: !others && age >= PEN_AGE && V * N.n('HP_REAL') <= PEN_PRICE && amt > 0, amount: amt, why: others ? 'many' : age < PEN_AGE ? 'age' : V * N.n('HP_REAL') > PEN_PRICE ? 'price' : amt <= 0 ? 'none' : null, on: false };
      if (pen.can && a.pen) { pen.on = true; p.moveIn = { year: Y, amount: amt, years: 10 }; } }
    out.push({ id: t.id, ok: true, year: Y, value: V, tax: st.tax, taxWhy: st.why, fee, next, buy, cash, hp, pen, why });
    return p;
  }
  function applyGift(p, t, out, nowYear) {
    const a = t.a, Y = Math.max(nowYear, a.year), x = giftTax(a);
    if (a.from === null || a.from === undefined) { out.push({ id: 'gift', ok: false, reason: '시트에 이미 적힌 돈인지 먼저 골라 주세요.' }); return p; }
    let old = null;
    if (a.from !== 'new') { const i = (p.big || []).findIndex(b => b.year === a.from && bigLines({ big: [b] }).length); if (i < 0) { out.push({ id: 'gift', ok: false, reason: '바꿀 큰돈 줄이 시트에서 바뀌었어요. 다시 골라 주세요.' }); return p; } old = p.big[i]; p.big.splice(i, 1); }
    p.big = p.big || []; p.big.push({ year: Y, amount: a.amount, name: '자녀에게 줌', auto: true });
    if (x.extra) p.big.push({ year: Y, amount: x.extra, name: '증여세 대신 냄', auto: true });
    const why = { title: '자녀에게 줄 때 증여세', assume: ['세율과 기준 금액은 이미 정해진 법까지만 넣고, 그 뒤로는 그대로 간다고 봐요', '기한 안에 신고해요', '줄 돈은 적은 금액 그대로예요. 물가가 올라도 안 바꿔요'], rule: lawText('gift') + '\n세금은 받은 사람이 내요. 대신 내 주면 그 돈도 준 것으로 봐요.', formula: `주는 돈 ${won(a.amount)}` + (x.extra ? ` + 대신 내는 세금 ${won(x.extra)}` : '') + (a.prior ? ` + 앞 10년에 준 돈 ${won(a.prior)}` : '') + `\n− 공제 ${won(x.ded)} (10년 ${mwon(H.gf.ded[1])}${a.marry ? ' + 혼인·출산 ' + won억(H.gf.marry) : ''})\n= 세금 매기는 돈 ${won(x.base)}\n증여세 ${won(x.tax)} (기한 안에 신고해 ${pct(H.gf.file)} 깎은 값${a.prior ? ', 앞에 낸 세금은 뺌' : ''})`, source: '「집·상속」에서 고른 값' };
    out.push({ id: 'gift', ok: true, year: Y, amount: a.amount, tax: x.tax, extra: x.extra, payer: a.payer, old: old ? { year: old.year, amount: old.amount } : null, why });
    return p;
  }
  // tries: [{id:'down'|'sell'|'gift', on, a}]. 켜진 것만 덧입힘. 집은 줄이기와 팔기 중 하나만
  function apply(p0, tries, nowYear) {
    const on = (tries || []).filter(t => t.on); if (!on.length) return { profile: p0, items: [] };
    let p = clone(p0); const items = [], house = on.filter(t => t.id === 'down' || t.id === 'sell').slice(-1)[0], gift = on.find(t => t.id === 'gift');
    if (house) p = applyHouse(p, house, items, nowYear);
    if (gift) p = applyGift(p, gift, items, nowYear);
    return { profile: p, items };
  }
  return { H, LAW, lawText, propertyTax, officialFrom, lowRatio, jongTax, yearTax, sellTax, giftTax, homeOf, valueAt, minYear, bigLines, defaults, baseAt, apply, NORMAL, SELL_COST };
});
