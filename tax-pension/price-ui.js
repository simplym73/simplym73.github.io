/* 세금·연금 미리 준비 앱 — 「어떤 가격으로 신고할까」 화면 (26.12.26, 판 1.8)
 * 무슨 일인지 고르기 → 세 가지 고르기 → 답. 셈은 price-pick.js. 답은 이 폰(tp_price)에만 두고, 노후 계획에는 넣지 않는다.
 * 부모님 집은 내 재산이 아니라서 내 집 칸과 따로 둔다. index.html·easy-ui.js·house-ui.js의 함수를 함께 쓴다.
 */
'use strict';
const PriceUI = (() => {
  const PP = PricePick, KEY = 'tp_price', V = NUM.n;
  let X = null;   // {step: pick|ask|ans|fix, a, from: 어느 화면에서 왔나}
  const o = () => ({ infl: profile.assume.inflation || 0, year: nowYear() }), run = (a) => PP.run(a, o()), pc = (r) => Math.round(r * 1000) / 10 + '%', won = (v) => Math.round(v / 1e4) ? eokMan(v) : '0원';
  const saved = () => { try { return PP.clean(JSON.parse(localStorage.getItem(KEY) || 'null')); } catch (e) { return null; } };
  const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(X.a)); } catch (e) {} };
  const begin = (ev) => { const s = saved(); return s && s.ev === ev ? s : { ...PP.start(ev), ...(s ? { type: s.type, value: s.value, plan: s.plan } : {}) }; };
  const open = (ev, from) => { X = ev ? { step: 'ask', a: begin(ev), from } : { step: 'pick', a: null, from: null }; openHouse('price'); window.scrollTo(0, 0); };
  const draw = (top) => { const y = window.scrollY; renderHouse(); window.scrollTo(0, top ? 0 : y); };
  const depth = () => !X || X.step === 'pick' ? 1 : X.step === 'ans' && !X.from ? 3 : X.step === 'ask' && X.from ? 1 : 2;
  function back() {
    if (!X || X.step === 'pick') return openHouse(null);
    if (X.step === 'ans') X.step = 'ask'; else if (X.from) return openHouse(X.from); else X.step = 'pick';
    draw(true);
  }
  const PICK = [['inh', '🕊️', '돌아가신 분 집을 받아요', 1], ['gift', '🎁', '가족에게 그냥 줘요', 1], ['deal', '🤝', '부모와 자녀 사이', 1], ['sell', '🔑', '판 값 그대로 써요', 0], ['keep', '🏠', '공시가격만 써요', 0]];
  const stepOf = (v) => v < 1e8 ? 1e7 : v < 1e9 ? 5e7 : v < 3e9 ? 1e8 : 5e8;
  const seg = (k, items, a) => `<div class="pk-seg" role="group">${items.map(([v, l]) => `<button aria-pressed="${a[k] === v}" data-pk="${k}" data-pv='${JSON.stringify(v)}'>${l}</button>`).join('')}</div>`;
  const head = (t) => `<div class="hs-back"><button class="pk-x" id="ppBack" aria-label="뒤로">‹</button><h2>${esc(t)}</h2></div>`;

  // 「숫자 고치기」에서 넣은 집과 땅: 값·보증금·월세·대출·산 값·가진 햇수를 다시 안 묻고 가져옴
  function mineList(h) {
    const e = profile.estate, l = h ? [{ name: '사는 집', a: { value: Math.round(h.price) } }] : [], y = nowYear(); if (!e) return l;
    const one = (x, land) => l.push({ name: x.name, a: { value: Math.round(x.v), ...(land ? { type: 'land', farm: x.kind === 'farm' && !!x.farm8 } : {}), dep: x.dep || 0, rent: x.rent || 0, debt: x.loan || 0, open: !!(x.dep || x.rent || x.loan), off: x.off, cost: Math.max(0, Math.min(1, x.cost / Math.max(1, x.v))), hold: Math.max(0, y - x.buy) } });
    e.houses.filter(x => x.v >= 1e7).forEach(x => one(x, false)); e.others.filter(x => (x.kind === 'farm' || x.kind === 'land') && x.v >= 1e7).forEach(x => one(x, true)); return l;
  }
  function pickView() {
    return `${head('집과 땅 가격')}<div class="ez-hero"><h2>무슨 일이 있나요?</h2><p>가격을 고를 수 있는 일은 셋이에요.</p></div>
      ${PICK.map(([k, e, s, can]) => `<button class="pp-ev" data-ev="${k}"><span aria-hidden="true">${e}</span><span><b>${PP.EV[k]}</b><small>${s}</small></span><em class="${can ? 'on' : ''}">${can ? '고를 수 있어요' : '정해져 있어요'}</em></button>`).join('')}`;
  }
  function askView() {
    const a = X.a, give = a.ev !== 'inh', h = HP.homeOf(picked0.profile), what = { inh: '무엇을 받나요?', gift: '무엇을 주나요?', deal: '무엇을 사고파나요?' }[a.ev], who = a.ev === 'inh' ? '받은 분이' : a.ev === 'gift' ? '받는 사람이' : '사는 사람이';
    const opt = (v, b, s) => `<button class="pp-op" aria-pressed="${a.plan === v}" data-pk="plan" data-pv='"${v}"'><b>${b}</b>${s ? `<small>${s}</small>` : ''}</button>`;
    return `${head(PP.EV[a.ev])}<div class="ez-hero"><h2>세 가지만 골라 주세요</h2></div>
      <div class="card" data-noasm="1"><h2>${what}</h2><div class="pp-g">${Object.entries(PP.KIND).map(([k, l]) => `<button class="pp-op" aria-pressed="${a.type === k}" data-pk="type" data-pv='"${k}"'><b>${l}</b></button>`).join('')}</div></div>
      <div class="card" data-noasm="1"><h2>팔면 얼마쯤 할까요?</h2><div class="ow-big"><button id="ppM" aria-label="줄이기">−</button>${Num.tap('id="ppV"', eokMan(a.value))}<button id="ppP" aria-label="늘리기">＋</button></div>
        <div class="pp-q">${[3e8, 5e8, 1e9, 2e9].map(v => `<button class="chip" aria-pressed="${a.value === v}" data-pk="value" data-pv="${v}">${eokMan(v)}</button>`).join('')}</div>${give ? mineList(h).map((x, i) => `<button class="chip" data-mine="${i}">${esc(x.name)} ${eokMan(x.a.value)} 가져오기</button>`).join('') : ''}
        <button class="chip" id="ppDebt" aria-expanded="${a.open}">${a.open ? '전세나 대출 빼기' : '전세나 대출이 끼어 있어요'}</button>
        ${a.open ? slider('ppDep', '전세나 월세 보증금', a.dep, 0, a.value, 1e7, v => v ? eokMan(v) : '없음') + slider('ppRent', '한 달 월세', a.rent, 0, 1e7, 1e5, v => v ? man(v) : '없음', Num.MON) + slider('ppLoan', '이 집이나 땅에 걸린 대출', a.debt, 0, a.value, 1e7, v => v ? eokMan(v) : '없음') : ''}</div>
      <div class="card" data-noasm="1"><h2>${who} 나중에 어떻게 할 것 같아요?</h2><div class="pp-l">${opt('tax', '세금 내고 팔 것 같아요', a.type === 'land' ? '땅은 팔 때 세금이 있어요' : '다른 집이 더 있어요')}${a.type === 'land' ? '' : opt('free', '세금 없이 팔 것 같아요', '집이 이 한 채뿐이에요')}${opt('keep', '안 팔 것 같아요', '')}</div></div>
      <button class="primary ow-c" id="ppGo">답 보기</button>`;
  }

  // ---------- 답 ----------
  const bar = (r, mx, good) => `<div class="pp-bar${good ? ' on' : ''}"><div><span>${esc(r.label)}</span><b class="num">${won(r.sum)}</b></div><i><u style="width:${Math.max(r.sum ? 2 : 0, r.sum / mx * 100).toFixed(1)}%"></u></i><small>${r.parts.map(p => `${p[0]} ${won(p[1])}`).join(' + ')}</small></div>`;
  function say(r) {   // [윗줄, 큰 글, 아랫줄]
    const a = r.a, d = won(r.diff), all = a.plan === 'keep' ? '받을 때 내는 세금의 차이예요.' : '받을 때 세금과 나중에 팔 때 세금을 합친 차이예요.';
    if (r.ev === 'deal') { if (r.same) return ['어느 쪽이든', '세금이 같아요', '깎은 돈이 없거나 두 방법의 세금이 같아요.'];
      return r.best === 'low' ? [`시세보다 ${eokMan(r.cut)} 싸게 사면`, `<em>${d}</em> 덜 내요`, '시세대로 사고 그 돈을 현금으로 받는 것과 견줬어요.'] : ['시세대로 사면', `<em>${d}</em> 덜 내요`, a.plan === 'tax' ? '싸게 사면 나중에 팔 때 남긴 돈이 커져서 세금이 늘어요.' : '너무 싸게 사면 깎은 돈에도 증여세가 붙어요.']; }
    if (r.best === 'high') return [r.apt ? `감정가가 ${pc(V('AS_PP_LOW'))} 낮게 나오면` : '감정가로 신고하면', `<em>${d}</em> 덜 내요`, r.apt ? '감정을 받아 봐야 알 수 있는 금액이에요. ' + all : all];
    if (r.same) return [r.apt ? '이웃 집이 팔린 값으로' : `${r.low.name}으로`, '그대로 신고해요', `감정을 받아도 세금이 안 줄어요. 감정 비용 ${won(r.fee)}만 더 들어요.`];
    return [r.apt ? '이웃 집이 팔린 값으로 신고하면' : `${r.low.name}으로 신고하면`, `<em>${d}</em> 덜 내요`, all];
  }
  const when = (r) => {
    const row = (t, b) => `<div class="pp-when"><em>${t}</em><span>${b}</span></div>`;
    if (r.ev === 'deal') return `<h2>이것만은 지켜요</h2>${row('시세', '계약하기 전에 감정을 받아 시세를 정해 두면 안전해요.')}${row('돈', '통장으로 주고받은 기록을 남겨요. <b>기록이 없으면 그냥 준 것으로 봐요.</b>')}${row('한도', `깎은 돈이 시세의 ${pc(V('FAM_LOW'))}와 ${eokMan(NUM.row('FAM_LOW').base)} 가운데 작은 쪽을 넘으면 넘은 만큼 증여세가 있어요. 이 집은 <b>${eokMan(r.slack)}</b>이에요. 취득세는 딱 그만큼만 깎아도 증여로 봐요.`)}`;
    const inh = r.ev === 'inh', w = inh ? V('AP_WIN', 1) : V('AP_WIN', 3), f = V('AP_FILE', inh ? 1 : 2), m = 3 + w, last = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][3 + f - 1];
    const doc = r.best === 'high' ? row('감정서', inh ? `돌아가신 날부터 ${w}개월 안에 받아 둬요.` : `받은 날부터 ${w}개월 안에 받아 둬요. 받기 전 ${V('AP_WIN', 2)}개월 안에 받은 것도 돼요.`) : '';
    return `<h2>언제까지 하나요?</h2>${doc}${row('신고', `${inh ? '돌아가신' : '받은'} 달의 마지막 날부터 ${f}개월 안에 해요. <b>세금이 0원이어도 꼭 해요.</b>`)}<span class="small">3월 10일에 ${inh ? '돌아가셨다면' : '받았다면'} ${doc ? `감정서는 ${m}월 10일, ` : ''}신고는 ${3 + f}월 ${last}일까지예요. 신고를 안 하면 ${r.apt ? '나중에 얼마에 받은 집인지 다투게 될 수 있어요.' : '공시가격에 받은 것으로 굳어서, 나중에 팔 때 세금이 커질 수 있어요.'}</span>`;
  };
  function change(r) {   // 답이 바뀌는 때. 셈으로 확인한 것 먼저
    const a = r.a, li = [], word = (x) => x.ev === 'deal' ? x.best === 'low' ? '싸게 사는 쪽이' : '시세대로 사는 쪽이' : x.best === 'high' ? '감정가가' : x.apt ? '이웃 집이 팔린 값이' : x.low.name + '이', P = { tax: '다른 집이 있어서 세금을 내고 팔면', free: '집이 이 한 채뿐이라 세금 없이 팔면', keep: '안 팔 거면' };
    for (const f of PP.flips(a, o())) li.push([f.plan === 'keep' ? '🏡' : f.plan === 'free' ? '🏠' : '🔑', `${f.plan === 'tax' && a.type === 'land' ? '세금을 내고 팔면' : P[f.plan]} ${f.r.same ? (f.r.ev === 'deal' ? '어느 쪽이든 같아요.' : '감정은 안 받아도 돼요.') : `${word(f.r)} ${won(f.r.diff)} 유리해요.`}`]);
    const ih = NUM.house().ih, line = ih.all + (a.sp ? ih.sp[0] : 0);
    if (r.ev === 'inh') { if (a.value + a.other <= line) li.push(['💰', `물려받는 재산이 모두 ${eokMan(line)}을 넘으면 상속세가 생겨서 답이 바뀔 수 있어요.`]); li.push(['⏱️', `${V('AP_WIN', 1)}개월 안에 팔면 판 값이 곧 받은 값이라, 팔 때 세금이 거의 없고 감정 비용도 안 들어요.`]); }
    if (r.ev === 'gift' && a.plan === 'tax') li.push(['⏱️', `받고 ${V('GIFT_BACK')}년 안에 팔면 주신 분이 산 값으로 세금을 매겨요. 그래서 높게 신고해도 팔 때 세금이 안 줄어요.`]);
    if (r.ev === 'gift') li.push(['🏘️', `주는 사람 집안에 집이 여러 채고 집값 규제가 있는 동네면 취득세가 ${pc(NUM.house().aq.gift[1])}까지 올라요. 그때는 낮은 값이 더 유리해져요.`]);
    if (a.type === 'villa' && r.ev !== 'deal') li.push(['🏢', '같은 건물에서 비슷한 집이 최근에 팔렸으면 그 값을 먼저 써요. 그러면 공시가격으로 낼 수 없어요.']);
    if (a.type === 'land' && !a.farm && r.ev !== 'gift') li.push(['🌾', '부모님이 8년 넘게 그 동네에 살며 직접 농사지은 땅이면 세금이 훨씬 줄 수 있어요. 아래 「가정 바꿔 보기」에서 골라요.']);
    if (a.type === 'land') li.push(['✉️', '땅의 공시가격이 너무 높거나 낮으면 바꿔 달라고 할 수 있어요. 공시한 날부터 30일 안에 시청이나 구청, 군청에 글로 내요. 그 뒤 30일 안에 답이 와요.']);
    return li.length ? `<div class="card"><h2>이럴 땐 답이 바뀌어요</h2>${li.map(x => `<div class="pp-li"><span aria-hidden="true">${x[0]}</span><span>${x[1]}</span></div>`).join('')}</div>` : '';
  }
  function risk(r) {
    if (r.ev === 'deal') return `<div class="card" data-noasm="1"><h2>파는 부모님 세금은요?</h2><p>시세와 ${pc(V('FAM_SELL'))}나 ${eokMan(NUM.row('FAM_SELL').base)} 넘게 차이 나면, 싸게 팔아도 시세에 판 것으로 보고 세금을 매겨요. 그래서 싸게 판다고 부모님 세금이 줄지는 않아요.</p></div>`;
    if (r.apt || r.best !== 'low' || r.same || !(r.again > 0)) return '';
    const A = NUM.row('AP_AGAIN'), late = V('AP_LATE', r.ev === 'inh' ? 1 : 2);
    return `<div class="card"><h2>낮게 신고하면 조심할 것</h2><p>국세청이 다시 감정하면 <b>${won(r.again)}</b>을 더 내요. 시세와 ${pc(A.rate)}나 ${eokMan(A.base)} 넘게 차이 나면 대상이 될 수 있어요. ${r.ev === 'inh' ? '단독주택과 땅은 거의 다 그래요.' : ''}</p><p class="small">제때 신고하고 냈으면 벌금 같은 세금은 안 붙어요. 신고 기한 뒤 ${late}개월 안에 팔면 그 판 값으로 다시 매길 수도 있어요. 받은 뒤로 땅값이 올랐는데 다시 감정한 값을 그대로 쓴 세금은 줄여 준 대법원 판결이 있어요(2026년).</p></div>`;
  }
  const KNOW = () => `<p><b>시세</b> 지금 팔면 받을 값이에요. 이 집이 진짜로 팔렸거나 감정을 받았으면 그 값을 먼저 써요.</p><p><b>이웃 집이 팔린 값</b> 같은 단지에서 면적과 공시가격이 ${pc(V('AP_NEAR'))} 안으로 비슷한 집이 팔린 값이에요. 그런 집이 여럿이면 우리 집과 공시가격이 가장 비슷한 집을 써요. 가장 최근에 팔린 집이 아니에요.</p><p><b>감정가</b> 감정평가사가 매긴 값이에요. 공시가격이 ${eokMan(V('AP_TWO'))}을 넘으면 두 곳에서 받아요. 이웃 집 값의 ${pc(V('AP_LOW'))}보다 낮으면 다시 감정할 수 있어요.</p><p><b>공시가격</b> 나라가 해마다 매기는 값이에요. 시세보다 낮아요. 다른 값이 없을 때만 써요.</p>`;
  // 신고할 때 쓰는 값의 때(시행령 제49조④⑤): 물려받거나 받은 사람에게만
  function dayMore(inh) {
    return more('비슷한 집이 언제 팔린 값까지 보나요?', `<p><b>신고한 날까지</b>만 봐요. 신고한 뒤에 비슷한 집이 비싸게 팔려도 보통 그 값으로는 안 매겨요. 값이 오르는 때라면 일찍 신고하는 쪽이 나을 수 있어요.</p><p><b>더 예전에 팔린 값을 쓰고 싶으면</b> ${inh ? '돌아가시기' : '받기'} 전 2년 안에 팔렸거나 감정받은 값도 쓸 수 있는지 물어볼 수 있어요. 세무서를 거쳐 국세청 평가심의위원회에 신청해요. 늦어도 신고 마감 ${inh ? '4개월' : '70일'} 전까지예요. 3월 10일에 ${inh ? '돌아가셨다면 5월 말' : '받았다면 4월 21일'}까지라 서둘러야 해요.</p><p class="small">상속세 및 증여세법 시행령 제49조, 26.12.29 확인</p>`);
  }
  function shopMore(v) { const s = PP.shop(v), b = s.shop < s.cash; return more('현금 대신 상가를 사서 주면', `<p>현금은 전부에 증여세가 붙고, 상가는 나라가 매긴 값으로 낮게 신고할 수 있어요. 그런데 살 때와 줄 때 취득세를 두 번 내요.</p><p><b>${eokMan(s.v)}</b>이면 현금은 ${won(s.cash)}, 상가는 ${won(s.shop)}이에요(증여세 ${won(s.tax)}, 취득세 ${won(s.aqBuy + s.aqGift)}). ${b ? `상가가 ${won(s.cash - s.shop)} 적지만 꼭 그렇게 되지는 않아요.` : '이 금액에서는 상가가 유리하지 않아요.'}</p><p class="small">가정: 나라가 매긴 값이 산 값의 ${pc(s.k)}예요. 산 지 2년이 안 됐으면 산 값으로 매길 수 있어서 보통 2년 뒤를 말해요. 2년이 지나도 국세청이 다시 감정할 수 있고, 세를 놓았으면 보증금과 월세로 셈한 값이 더 클 때 그 값을 써요.</p>`); }

  function fixRows(r) {
    const a = r.a, out = [], yrs = PP.AFTER[a.ev].map(y => [y, y + '년']);
    if (a.ev === 'inh') out.push('<h3>부모님 한 분이 계신가요?</h3>' + seg('sp', [[true, '계세요'], [false, '안 계세요']], a), slider('ppOther', '함께 물려받는 다른 재산', a.other, 0, 3e9, 5e7, v => v ? eokMan(v) : '없음', Num.BAL));
    if (a.ev === 'gift') out.push('<h3>누구에게 주나요?</h3>' + seg('to', [['kid', '어른 자녀'], ['sp', '배우자']], a));
    if (a.ev === 'deal') out.push('<h3>시세의 얼마에 사나요?</h3>' + seg('pay', [[null, '알맞게'], [.9, '90%'], [.8, '80%'], [.6, '60%'], [.5, '50%']], a));
    if (a.plan !== 'keep') out.push('<h3>몇 년 뒤에 파나요?</h3>' + seg('after', yrs, a));
    if (a.ev === 'gift' && a.plan === 'tax' && a.after < V('GIFT_BACK')) out.push(slider('ppCost', '주신 분이 산 값', Math.round(a.value * a.cost / 1e7) * 1e7, 0, a.value, 1e7, eokMan));
    if (a.type !== 'apt' && a.ev !== 'deal') out.push(slider('ppOff', '공시가격(알면)', Math.round(r.G / 1e6) * 1e6, Math.round(a.value * .2 / 1e6) * 1e6, a.value, 1e6, eokMan));
    if (a.type === 'land') out.push('<h3>부모님이 8년 넘게 농사지은 땅인가요?</h3>' + seg('farm', [[false, '아니요'], [true, '네']], a) + (a.farm ? '<p class="small">더 붙는 세율을 빼고 셈했어요. 직접 농사지은 땅에서 깎아 주는 세금은 조건이 많아 안 넣었어요. 세무서에 꼭 물어보세요.</p>' : ''));
    return out.join('');
  }
  function assumeText(r) {
    const a = r.a, g = profile.assume.inflation || 0, t = [`시세 ${eokMan(a.value)} ${PP.KIND[a.type]}`];
    if (r.ev !== 'deal' && !r.apt) t.push(a.off ? `공시가격 ${eokMan(r.G)}` : `공시가격은 시세의 ${pc(PP.REAL[a.type])}(나라 평균)`);
    if (r.ev === 'inh') t.push(a.sp ? '부모님 한 분이 계심' : '부모님이 두 분 다 안 계심', a.other ? `다른 재산 ${eokMan(a.other)}` : '다른 재산 없음');
    if (r.ev === 'gift') t.push(a.to === 'sp' ? '배우자에게 줌' : '어른 자녀에게 줌', '10년 안에 준 다른 돈 없음', '빚은 주는 사람이 갚음');
    if (r.ev !== 'deal') t.push(a.open && (a.dep || a.debt) ? `보증금 ${a.dep ? eokMan(a.dep) : '없음'}, 대출 ${a.debt ? eokMan(a.debt) : '없음'}` : '전세와 대출 없음'); else t.push('10년 안에 받은 다른 돈 없음');
    if (a.plan !== 'keep') t.push(`${a.after}년 뒤 팖`, g ? `값은 해마다 ${pc(g)} 오름` : '값은 그대로'); if (a.plan === 'tax' && a.type !== 'land') t.push('다른 집이 있어 팔 때 세금을 내지만 더 붙는 세율은 없음'); if (a.type === 'land' && a.plan === 'tax') t.push(a.farm ? '농사짓던 땅' : '농사도 안 짓고 건물도 없는 땅');
    return t.join(', ') + '. 취득세에 함께 내는 작은 세금과 중개비는 뺐어요.';
  }
  function ansView() {
    const r = run(X.a), a = r.a, [k, b, s] = say(r), mx = Math.max(1, r.low.sum, r.high.sum);
    r.low.label = r.ev === 'deal' ? `${eokMan(r.low.value)}에 사면` : r.apt ? '이웃 집이 팔린 값이면' : `${r.low.name}이면`; r.high.label = r.ev === 'deal' ? '시세대로 사고 현금으로 받으면' : r.apt ? `감정가가 ${pc(V('AS_PP_LOW'))} 낮으면` : '감정가면';
    const from = r.ev !== 'deal' && !r.apt && r.from !== 'off' ? `<span class="note">공시가격 ${eokMan(r.G)}보다 ${r.from === 'rent' ? '보증금과 월세로 셈한 값' : '빚을 더한 값'} ${eokMan(r.L)}이 커서 그 값을 써요.</span>` : '';
    return `${head(PP.EV[a.ev])}
      <div class="card pp-top" role="status"><span>${k}</span><h2>${b}</h2><p>${s}</p></div>
      <div class="card" data-noasm="1">${bar(r.low, mx, r.best === 'low')}${bar(r.high, mx, r.best === 'high')}${from}${r.aq ? `<span class="small">받을 때 취득세 ${won(r.aq)}쯤은 어느 쪽이든 같아요. 상속은 공시가격으로 매겨요.</span>` : ''}</div>
      <div class="card" data-noasm="1">${when(r)}</div>${change(r)}${risk(r)}
      <div class="card">${more('가격 네 가지가 뭐예요?', KNOW())}${r.ev === 'deal' ? '' : dayMore(r.ev === 'inh')}${r.ev === 'gift' ? shopMore(a.value) : ''}${more('왜 이런지 법에서 보기', PP.LAW.map(l => `<div class="law"><b>${esc(l.name)}</b> · ${esc(l.law)}</div>`).join('') + '<p class="small">26.12.26 토요일에 확인했어요. 법이 바뀌면 달라져요.</p>')}</div>
      <div class="note warn pp-as"><b>가정</b> ${esc(assumeText(r))}</div>
      <div class="card" data-noasm="1"><details class="ez-more" id="ppFix"${X.fix ? ' open' : ''}><summary>가정 바꿔 보기</summary><div class="pp-fix">${fixRows(r)}</div></details></div>
      <p class="small" style="margin:0 4px">어림한 금액이고 노후 계획에는 안 들어가요. 신고하기 전에 세무사에게 한 번 확인하세요.</p>`;
  }
  function setView(k) {   // 가격이 정해져 있는 일
    const w = PP.landWhen(), mx = w.after;
    return k === 'sell' ? `${head(PP.EV.sell)}<div class="card pp-top"><span>고를 수 없어요</span><h2>진짜로 판 값을 써요</h2><p>계약서에 적은 값과 산 값의 차이에 세금을 매겨요.</p></div>
      <div class="card" data-noasm="1"><h2>세금을 줄이려면</h2><div class="pp-li"><span aria-hidden="true">🧾</span><span>집을 고친 돈과 중개비의 이체 기록을 모아 두세요. 그만큼 빼 줘요.</span></div><div class="pp-li"><span aria-hidden="true">🤝</span><span>가족에게 싸게 팔면 시세에 판 것으로 볼 수 있어요. 「가족끼리 사고팔아요」에서 봐요.</span></div><button class="chip" data-hs2="sell">집 팔고 전세로 가면 보기</button></div>
      <div class="card"><h2>안 쓰는 땅은 27년까지가 유리해요</h2>${bar({ label: '27년까지 팔면', sum: w.before, parts: [['세금', w.before]] }, mx, true)}${bar({ label: '28년부터 팔면', sum: w.after, parts: [['세금', w.after]] }, mx, false)}<span class="small">가정: ${eokMan(w.cost)}에 사서 ${w.hold}년 가진 땅을 ${eokMan(w.price)}에 팔 때예요. 농사짓는 땅이나 건물이 있는 땅은 해당하지 않을 수 있어요.</span><span class="small">28년부터 더 붙는 세율이 ${pc(V('LAND_ADD', null, 2027))}포인트에서 ${pc(V('LAND_ADD', null, 2028))}포인트로 오르고, 오래 가진 몫도 안 빼 줘요(소득세법 제104조①8호, 제95조).</span></div>`
      : `${head(PP.EV.keep)}<div class="card pp-top"><span>고를 수 없어요</span><h2>공시가격만 써요</h2><p>시세가 올라도 나라가 매긴 공시가격이 그대로면 세금도 그대로예요.</p></div>
      <div class="card" data-noasm="1"><h2>공시가격으로 정하는 것</h2>${[['🏠', '재산세와 종합부동산세'], ['🩺', '따로 내는 건강보험료와, 가족 건강보험에 오를 수 있는지'], ['👵', '기초연금을 받을 수 있는지']].map(x => `<div class="pp-li"><span aria-hidden="true">${x[0]}</span><span>${x[1]}</span></div>`).join('')}<button class="chip" data-hs2="buy">우리 집 해마다 세금 보기</button></div>`;
  }

  function view(box) {
    if (!X) X = { step: 'pick', a: null, from: null };
    box.innerHTML = `<div class="ez-col">${X.step === 'pick' ? pickView() : X.step === 'ask' ? askView() : X.step === 'ans' ? ansView() : setView(X.set)}</div>`;
    const set = (k, v) => { X.a = PP.fit({ ...X.a, [k]: v }); if (k === 'value') { X.a.off = null; for (const d of ['dep', 'debt']) X.a[d] = Math.min(X.a[d], v); } if (k === 'type') X.a.off = null; keep(); draw(); };
    on('ppBack', back); on('ppGo', () => { X.step = 'ans'; X.fix = false; keep(); draw(true); });
    box.querySelectorAll('[data-ev]').forEach(b => b.onclick = () => { const k = b.dataset.ev; if (k === 'sell' || k === 'keep') { X.step = 'fix'; X.set = k; } else { X.step = 'ask'; X.a = begin(k); } draw(true); });
    box.querySelectorAll('[data-hs2]').forEach(b => b.onclick = () => openHouse(b.dataset.hs2));
    box.querySelectorAll('[data-pk]').forEach(b => b.onclick = () => { const k = b.dataset.pk, v = JSON.parse(b.dataset.pv); set(k, v); const n = [...document.querySelectorAll(`[data-pk="${k}"]`)].find(x => x.dataset.pv === b.dataset.pv); if (n) n.focus({ preventScroll: true }); });
    const st = (d) => { const v = X.a.value; set('value', v < 5e9 ? Math.max(1e7, d > 0 ? v + stepOf(v) : v - stepOf(v - 1)) : Num.move(5e8, v, d > 0)); }; Num.wire(box, '#ppV', () => Num.open({ t: '팔면 얼마쯤 할까요?', v: X.a.value, lo: 1e7, done: (v) => set('value', v) }));
    on('ppM', () => { st(-1); document.getElementById('ppM').focus({ preventScroll: true }); }); on('ppP', () => { st(1); document.getElementById('ppP').focus({ preventScroll: true }); });
    box.querySelectorAll('[data-mine]').forEach(b => b.onclick = () => { const x = mineList(HP.homeOf(picked0.profile))[Number(b.dataset.mine)]; if (!x) return; const b0 = { dep: 0, rent: 0, debt: 0, open: false, off: null, cost: PP.start(X.a.ev).cost, hold: undefined }; X.a = PP.fit({ ...X.a, ...b0, ...(X.a.type === 'land' ? { type: 'house' } : {}), ...x.a }); keep(); draw(); });
    on('ppDebt', () => set('open', !X.a.open));
    const sl = (id, k, f, txt) => bindSlider(id, txt, v => { set(k, f ? f(v) : v); }, () => {});
    const z = (v) => v ? eokMan(v) : '없음'; sl('ppDep', 'dep', 0, z); sl('ppLoan', 'debt', 0, z); sl('ppRent', 'rent', 0, v => v ? man(v) : '없음'); sl('ppOther', 'other', 0, z); sl('ppCost', 'cost', v => v / X.a.value, eokMan); sl('ppOff', 'off', 0, eokMan);
    const fx = document.getElementById('ppFix'); if (fx) fx.ontoggle = () => { X.fix = fx.open; };
  }
  // 집·상속 첫 화면의 카드. 집이나 땅이 있는 사람에게만 보이고, 없는 사람은 「부모님께 받기」와 「자녀에게 주기」 안에서 들어옴
  const card = (h) => h || (profile.estate && [...profile.estate.houses, ...profile.estate.others].some(x => x.v && x.kind !== 'stock' && x.kind !== 'lend' && x.kind !== 'club')) ? `<button class="pp-card" id="ppOpen"><small>집이나 땅을 주고받을 일이 있다면</small><b>어떤 가격으로 신고하느냐에 따라 세금이 달라져요</b><span>무슨 일이 있는지 고르기 <i aria-hidden="true">›</i></span></button>` : '';
  const btn = (ev) => `<button class="chip" data-pp="${ev}">집이나 땅이면 어떤 가격으로 신고할까요?</button>`;
  const bind = (box, from) => { on('ppOpen', () => open(null)); box.querySelectorAll('[data-pp]').forEach(b => b.onclick = () => open(b.dataset.pp, from)); };
  return { view, card, btn, bind, open, back, depth };
})();
