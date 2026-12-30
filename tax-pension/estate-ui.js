/* 세금·연금 미리 준비 앱 — 세 준 집·땅·상가·주식 카드, 「팔면 몇 세까지」, 「우리 집 세금은 어떤 종류」 화면 (26.12.26, 판 1.9)
 * 셈은 estate.js와 projection.js. 있는 사람에게만 묻고, 모르면 비워 둔 채 어림한다. say-ui.js·own-ui.js·easy-ui.js의 함수를 함께 쓴다.
 */
'use strict';
const EstateUI = (() => {
  const GRP = { rentH: ['house'], land: ['farm', 'land', 'shop'], stock: ['stock', 'lend', 'club'] }, OFF = Estate.REAL, Y = () => nowYear(), n = NUM.n;
  const LONG = { farm: '논밭', land: '산·빈 땅', shop: '상가·오피스텔', stock: '상장 안 된 주식', lend: '빌려준 돈', club: '회원권' };
  const of = (a, g) => (a.props || []).filter(x => GRP[g].includes(x.k)), couple = (a) => !!a.spouse && a.spouse !== 'none', houses = (a) => (a.home ? 1 : 0) + of(a, 'rentH').length;
  const START = { house: { v: 3e8, use: 'jeonse', dep: 1.8e8 }, farm: { v: 1e8 }, land: { v: 1e8 }, shop: { v: 2e8, dep: 2e7, rent: 7e5 }, stock: { v: 3e7 }, lend: { v: 3e7 }, club: { v: 3e7 } };
  const fresh = (k) => ({ k, ...START[k] });
  const spSev = (a) => { const o = a.spQ !== 'won' && a.spOcc && OwnProfile.build({ ...a, spQ: a.spQ || 'dunno' }, E, localDay(), HP).profile.retire.sp; if (o) return o.amount; const b = a.spQ === 'won' ? a.spSev : a.spousePay ? Rough.sev({ pay: a.spousePay, ten: a.spQ === 'ten' ? a.spTen : n('AS_ES_SPSEV'), now: null, at: localDay(), R: Math.max(Y(), a.spouseUntil ?? Math.max(Y(), (a.spBy || a.by) + n('AS_SP_UNTIL'))) }) : 0; return b || 0; };
  const sum = (a, g) => { const l = of(a, g); return eokMan(l.reduce((s, x) => s + x.v, 0)); };
  // 카드 하나를 켜고 끔
  function turn(a, g, on) { const l = a.props || []; if (on && of(a, g).length) return; a.props = on ? [...l, fresh(GRP[g][0])] : l.filter(x => !GRP[g].includes(x.k)); Q.pi = on ? a.props.length - 1 : null; Q.more = false; }

  // ---------- 카드 ----------
  const seg = (f, v, items) => `<div class="pk-seg" role="group">${items.map(([x, l]) => `<button data-pf="${f}" data-pv='${JSON.stringify(x)}' aria-pressed="${v === x}">${l}</button>`).join('')}</div>`;
  const big = (f, txt, soft) => `<div class="ow-big es-b${soft ? ' soft' : ''}"><button data-ps="${f}" data-d="-1" aria-label="줄이기">−</button>${['sell', 'move', 'buy', 'sh'].includes(f) ? `<b class="num" aria-live="polite">${txt}</b>` : Num.tap(`data-pn="${f}"`, txt)}<button data-ps="${f}" data-d="1" aria-label="늘리기">＋</button></div>`;
  const chips = (f, v, l) => `<div class="ow-g" style="--n:4">${l.map(x => `<button data-pf="${f}" data-pv="${x * 1e4}" aria-pressed="${v === x * 1e4}">${short(x)}</button>`).join('')}</div>${f === 'v' ? '<button class="chip" data-pn="v">직접 적기</button>' : ''}`;
  const MONEY = { house: [10000, 20000, 30000, 50000], farm: [5000, 10000, 20000, 30000], land: [5000, 10000, 20000, 30000], shop: [10000, 20000, 30000, 50000], stock: [1000, 3000, 5000, 10000], lend: [1000, 3000, 5000, 10000], club: [1000, 3000, 5000, 10000] };
  const lpG = (x) => Math.round(x.loan * Estate.LOAN / 12 / 1e4) * 1e4;
  const rentG = (x) => Math.max(5e4, Math.round(x.v * n('AS_OT_YIELD') / 12 / 5e4) * 5e4), quitY = (a) => Math.min(2100, Math.max(Y() + 1, a.by + gOf(a).quit + 1)), sellY = (a) => Math.min(2100, Math.max(Y() + 1, a.by + Estate.SELL_AGE));
  const when = (a, f, x) => big(f, x[f] === Y() ? `올해 (${Y()}년)` : `${x[f] - a.by}세 (${x[f]}년)`);
  const owner = (f, own, sh) => `<h3>누구 것인가요?</h3><div class="pk-seg" role="group">${[['me', '나'], ['sp', '배우자'], ['both', '같이']].map(([v, l]) => `<button data-${f}="own" data-pv='"${v}"' aria-pressed="${(own || 'me') === v}">${l}</button>`).join('')}</div>${own === 'both' ? (f === 'pf' ? big('sh', `내 몫 ${sh || 50}%`) : `<div class="ow-big es-b"><button data-hs1="-10" aria-label="줄이기">−</button><b class="num">내 몫 ${sh || 50}%</b><button data-hs1="10" aria-label="늘리기">＋</button></div>`) : ''}`;
  // 사는 집이 누구 것인지: 부부이고 집이 두 채부터일 때만
  // 사는 집을 산 값: 팔 때 세금이 생길 수 있는 사람(12억원이 넘거나 집이 여러 채)에게만 물어봄
  const homeCost = (a) => { if (!(a.home > n('CG_FREE_LINE') || houses(a) > 1)) return ''; const c = a.homeCost ?? Math.round(a.home * Estate.PAID / 1e6) * 1e6, b = a.homeBuy ?? Y() - n('AS_HOME_SINCE'), g = (k) => a[k] !== undefined ? '' : '어림 ';
    return `<h3>이 집은 얼마에 샀어요?</h3>${bigStep('homeCost', g('homeCost') + eokMan(c), c, 0, Num.BAL)}<h3>언제 샀어요?</h3>${bigStep('homeBuy', `${g('homeBuy')}${b}년`, b, 1950, Y())}<p class="small">집을 팔거나 줄일 때 내는 세금이 달라져요. 모르면 그냥 두세요.</p>`; };
  const homeOwner = (a) => couple(a) && houses(a) > 1 ? owner('ho', a.homeOwn, a.homeSh) + '<p class="small">집 세금은 부부라도 한 사람씩 매겨서 물어봐요.</p>' : '';
  const more = (html) => `<details class="sy-d" id="esMore"${Q.more ? ' open' : ''}><summary>더 자세히 (몰라도 돼요)</summary>${html}</details>`;
  function list(a, g) {
    const l = a.props.map((x, i) => [x, i]).filter(([x]) => GRP[g].includes(x.k)), nm = OwnProfile.namesOf(a.props); if (!l.some(([, i]) => i === Q.pi)) Q.pi = l[0][1];
    return l.length > 1 ? `<div class="es-l">${l.map(([x, i]) => `<button data-pi="${i}" aria-pressed="${i === Q.pi}"><b>${esc(nm[i])}</b><small class="num">${eokMan(x.v)}</small></button>`).join('')}</div>` : '';
  }
  const foot = (a, g) => `<div class="es-f">${(a.props || []).length < 12 ? `<button data-pi="add" data-g="${g}">＋ ${{ rentH: '집', land: '땅·상가', stock: '주식·빌려준 돈' }[g]} 하나 더</button>` : ''}${of(a, g).length > 1 ? '<button data-pi="del">이것 빼기</button>' : ''}</div>`;
  const est = (x) => ({ off: x.off ?? Math.round(x.v * (OFF[x.k] || 0) / 1e6) * 1e6, cost: x.cost ?? Math.round(x.v * Estate.PAID / 1e6) * 1e6, buy: x.buy ?? Y() - Estate.SINCE });
  function body(a, g) {
    const l = list(a, g), x = a.props[Q.pi], e = est(x);
    const detail = (loan, off, cost) => more(`${loan ? `<h3>이 ${x.k === 'house' ? '집' : '것'}에 걸린 대출</h3>${big('loan', x.loan ? eokMan(x.loan) : '없어요')}${x.loan ? `<h3>이 대출로 다달이 내는 돈</h3>${big('lp', x.lp === 0 ? '다른 칸에 넣었어요' : `${x.lp ? '' : '어림 '}${man(x.lp ?? lpG(x))}`, x.lp === undefined)}<button class="chip" data-pf="lp" data-pv="${x.lp === 0 ? 'null' : '0'}" aria-pressed="${x.lp === 0}">생활비나 다른 칸에 이미 넣었어요</button><p class="small">이자와 갚는 돈을 더한 금액이에요. 모르면 그냥 두세요. 이자만 한 해 ${Math.round(Estate.LOAN * 1000) / 10}% 내는 것으로 셈해요.</p>` : ''}` : ''}${off ? `<h3>공시가격</h3>${big('off', `${x.off ? '' : '어림 '}${eokMan(e.off)}`, !x.off)}` : ''}${cost ? `<h3>산 값</h3>${big('cost', `${x.cost !== undefined ? '' : '어림 '}${eokMan(e.cost)}`, x.cost === undefined)}<h3>산 해</h3>${big('buy', `${x.buy ? '' : '어림 '}${e.buy}년`, !x.buy)}<p class="small">팔 때 내는 세금이 달라져요. 안 넣으면 어림으로 셈해요.</p>` : ''}`);
    const plan = (items) => `<h3>${x.k === 'stock' || x.k === 'lend' || x.k === 'club' ? '언제쯤 돈으로 바꿀래요?' : '앞으로 어떻게 할래요?'}</h3><div class="pk-seg" role="group">${items.map(([v, t]) => `<button data-plan="${v}" aria-pressed="${(x.move ? 'move' : x.sell ? 'sell' : 'keep') === v}">${t}</button>`).join('')}</div>${x.sell ? when(a, 'sell', x) : x.move ? when(a, 'move', x) : ''}`;
    const own = couple(a) && (g !== 'rentH' || houses(a) > 1) ? owner('pf', x.own, x.sh) : '';
    if (g === 'rentH') return `${l}<h3>지금 팔면 얼마 받아요?</h3>${big('v', eokMan(x.v))}${chips('v', x.v, MONEY.house)}<h3>어떻게 쓰고 있나요?</h3>${seg('use', x.use, [['jeonse', '전세 줬어요'], ['wolse', '월세 줬어요'], ['empty', '비어 있어요']])}
      ${x.use === 'wolse' ? `<h3>한 달 월세</h3>${big('rent', man(x.rent || 0))}` : ''}${x.use !== 'empty' ? `<h3>받은 보증금</h3>${big('dep', x.dep ? eokMan(x.dep) : '없어요')}` : ''}
      ${plan([...(a.home ? [] : [['move', '들어가 살래요']]), ['sell', '팔래요'], ['keep', '그대로 둘래요']])}
      ${a.home || renting(a) ? '' : '<button class="chip" data-rgo="1">나는 전세나 월세로 살아요</button>'}
      ${own}${detail(true, true, true)}<p class="small">여러 집이 세 사는 단독주택(다가구)은 통째로 한 채예요. 형제와 나눠 가진 집은 우리 몫의 값만 넣어요.</p>${foot(a, g)}`;
    if (g === 'land') return `${l}<h3>무엇인가요?</h3>${seg('k', x.k, [['farm', '논밭'], ['land', '산·빈 땅'], ['shop', '상가']])}
      ${x.byOff ? `<h3>공시지가는 얼마예요?</h3>${big('off', eokMan(x.off))}<p class="small">땅 전체의 공시지가예요. 「부동산 공시가격알리미」에서 봐요. 팔면 약 ${eokMan(x.v)}으로 어림했어요. 논밭과 산은 많이 다를 수 있어요.</p>` : `<h3>지금 팔면 얼마 받아요?</h3>${big('v', eokMan(x.v))}${chips('v', x.v, MONEY[x.k])}`}
      ${x.k === 'shop' ? '' : `<button class="chip" data-pf="byOff" data-pv="${!x.byOff}">${x.byOff ? '팔 값을 바로 넣을래요' : '모르겠어요, 공시지가로 어림해 주세요'}</button>`}
      ${x.k === 'farm' ? `<h3>근처에 살며 8년 넘게 직접 농사지었나요?</h3>${seg('farm8', !!x.farm8, [[true, '네'], [false, '아니요']])}<h3>한 달에 받는 돈</h3>${big('rent', x.rent ? man(x.rent) : '없어요')}<p class="small">빌려주고 한 해에 한 번 받으면 12로 나눠요.</p>` : ''}
      ${x.k === 'shop' ? `<h3>한 달 월세</h3>${big('rent', x.rent ? man(x.rent) : '없어요')}<h3>받은 보증금</h3>${big('dep', x.dep ? eokMan(x.dep) : '없어요')}<p class="small">사람이 사는 오피스텔은 「세 준 집」에 넣어요.</p>` : ''}
      ${plan([['sell', '팔래요'], ['keep', '계획 없어요']])}${x.k === 'land' && x.sell !== undefined && x.sell >= 2028 ? '<p class="note warn">직접 안 쓰는 땅은 28년부터 파는 세금이 늘어요. 결과의 「팔면」에서 27년에 팔 때와 견줘 드려요.</p>' : ''}${own}${detail(true, !x.byOff, true)}${foot(a, g)}`;
    return `${l}<h3>무엇인가요?</h3>${seg('k', x.k, [['stock', '상장 안 된 주식'], ['lend', '빌려준 돈'], ['club', '회원권']])}<h3>${x.k === 'lend' ? '돌려받을 돈은 얼마예요?' : '지금 팔면 얼마 받아요?'}</h3>${big('v', eokMan(x.v))}${chips('v', x.v, MONEY[x.k])}
      <p class="small">${x.k === 'stock' ? '최근에 사고판 값을 넣어요. 값을 모르고 팔 곳도 없으면 안 넣는 게 나아요. 상장된 주식은 모은 돈에 넣어요.' : x.k === 'lend' ? '못 받을 것 같은 돈은 빼고 넣어요.' : '골프나 콘도 회원권이에요.'}</p>${plan([['sell', '정해 뒀어요'], ['keep', '계획 없어요']])}${x.k === 'lend' ? '' : own + detail(false, false, true)}${foot(a, g)}<p class="small">금과 코인은 바로 팔 수 있어서 「모은 돈」에 더해요.</p>`;
  }
  // 예전 판에서 한 덩어리로 넣은 「살지 않는 집·땅·상가」: 무엇인지 고르면 새 카드로 옮김. 안 고르면 예전처럼 셈함
  const oldBody = (a) => `<p class="small">예전에 한꺼번에 넣은 ${eokMan(a.ot)}${a.otRent ? `, 월세 ${man(a.otRent)}` : ''}이에요. 무엇인지 고르면 세금을 더 맞게 셈해요. 여러 가지면 가장 큰 것을 고르고 나머지는 따로 더해요.</p><div class="ow-g" style="--n:2">${[['house', '집'], ['farm', '논밭'], ['land', '산·빈 땅'], ['shop', '상가']].map(([k, l]) => `<button data-old="${k}">${l}</button>`).join('')}</div>`;

  const ROUND = (v, st, up) => up ? (Math.floor(v / st) + 1) * st : (Math.ceil(v / st) - 1) * st;
  const stepM = (v, up) => (up ? v < 1e8 : v <= 1e8) ? 5e6 : (up ? v < 1e9 : v <= 1e9) ? 1e7 : 5e7;
  function bind(el, a, again, show) {
    const all = (q, f) => el.querySelectorAll(q).forEach(b => b.onclick = () => f(b)), set = (o) => { a.props = a.props.map((x, i) => i === Q.pi ? Object.fromEntries(Object.entries({ ...x, ...o }).filter(([, v]) => v !== undefined)) : x); again(); }, me = () => a.props[Q.pi];
    const m = el.querySelector('#esMore'); if (m) m.ontoggle = () => { Q.more = m.open; };
    all('[data-pi]', b => { const v = b.dataset.pi; if (v === 'add') { a.props = [...a.props, fresh(GRP[b.dataset.g][0])]; Q.pi = a.props.length - 1; } else if (v === 'del') { a.props = a.props.filter((_, i) => i !== Q.pi); Q.pi = null; } else Q.pi = Number(v); Q.more = false; again(); show(); });
    all('[data-pf]', b => { const f = b.dataset.pf, v = JSON.parse(b.dataset.pv), x = me();
      if (f === 'k') { if (x.k !== v) { a.props = a.props.map((y, i) => i === Q.pi ? { ...fresh(v), v: y.v, ...(y.sell ? { sell: y.sell } : {}), ...(y.own ? { own: y.own, sh: y.sh } : {}) } : y); again(); } return; }
      if (f === 'use') return set({ use: v, rent: v === 'wolse' ? x.rent || rentG(x) : undefined, dep: v === 'empty' ? undefined : v === x.use ? x.dep : Math.round(x.v * (v === 'jeonse' ? .6 : .1) / 1e7) * 1e7 });
      if (f === 'byOff') return set(v ? { byOff: true, off: x.off || Math.max(1e6, Math.round(x.v * OFF[x.k] / 1e6) * 1e6) } : { byOff: undefined, off: undefined });
      if (f === 'own') return set({ own: v, sh: v === 'both' ? x.sh || 50 : undefined }); if (f === 'farm8') return set({ farm8: v || undefined }); if (f === 'lp') return set({ lp: v ?? undefined }); set({ [f]: v }); });
    all('[data-ps]', b => { const f = b.dataset.ps, up = b.dataset.d === '1', x = me(), e = est(x), cur = x[f] ?? e[f] ?? (f === 'sh' ? 50 : f === 'lp' ? lpG(x) : 0), y = f === 'sell' || f === 'move' || f === 'buy', st = y ? 1 : f === 'sh' ? 10 : f === 'rent' || f === 'lp' ? 5e4 : stepM(cur, up);
      const lim = f === 'buy' ? [1960, Y()] : y ? [f === 'move' ? Y() + 1 : Y(), Math.min(2100, a.by + 95)] : f === 'sh' ? [10, 90] : f === 'rent' || f === 'lp' ? [0, Num.MON] : f === 'v' || f === 'off' ? [5e6, Num.BAL] : [0, Num.BAL], v = y || f === 'sh' ? Math.max(lim[0], Math.min(lim[1], ROUND(cur, st, up))) : Num.move(st, cur, up, ...lim), o = { [f]: v };
      if (f === 'off' && x.byOff) o.v = Math.round(v / OFF[x.k] / 1e6) * 1e6; set(o); });
    Num.wire(el, '[data-pn]', b => { const f = b.dataset.pn, x = me(); Num.open({ t: { v: x.k === 'lend' ? '돌려받을 돈은 얼마예요?' : '지금 팔면 얼마 받아요?', rent: '한 달 월세는 얼마예요?', dep: '받은 보증금은 얼마예요?', loan: '걸린 대출은 얼마예요?', lp: '이 대출로 한 달에 얼마 내요?', off: x.k === 'farm' || x.k === 'land' ? '공시지가는 얼마예요?' : '공시가격은 얼마예요?', cost: '산 값은 얼마예요?' }[f], v: x[f] ?? est(x)[f] ?? (f === 'lp' ? lpG(x) : 0), lo: f === 'v' || f === 'off' ? 5e6 : 0, hi: f === 'rent' || f === 'lp' ? Num.MON : Num.BAL, done: (v) => set({ [f]: v, ...(f === 'off' && x.byOff ? { v: Math.round(v / OFF[x.k] / 1e6) * 1e6 } : {}) }) }); });
    all('[data-plan]', b => { const v = b.dataset.plan, x = me(); set({ sell: v === 'sell' ? x.sell || (GRP.stock.includes(x.k) ? Math.min(2100, Y() + 5) : sellY(a)) : undefined, move: v === 'move' ? x.move || quitY(a) : undefined }); });
    // 전세·월세로 사는 사람의 보증금
    all('[data-rgo]', () => { etcTurn(a, 'rent', true); Q.at = 'rent'; again(); show(); });
    all('[data-stay]', b => { const v = b.dataset.stay; if (a.stay !== v) Object.assign(a, NORENT, { stay: v, depOut: v === 'jeonse' ? 2e8 : 2e7 }, v === 'wolse' ? { rentPay: 5e5 } : {}); again(); });
    const RF = { dep: ['depOut', '돌려받을 보증금은 얼마예요?', Num.BAL], rent: ['rentPay', '한 달 월세는 얼마예요?', Num.MON], to: ['depTo', '줄인 뒤 보증금은 얼마예요?', Num.BAL] }, putR = (f, v) => { a[RF[f][0]] = v; if (a.depCutY && (a.depTo || 0) >= a.depOut) a.depTo = Math.round(a.depOut / 2 / 1e6) * 1e6; again(); };
    all('[data-dep]', b => { const up = b.dataset.dep === '1', v = a.depOut || 0; putR('dep', Num.move(stepM(v, up), v, up)); });
    all('[data-rs]', b => { const f = b.dataset.rs, up = b.dataset.d === '1'; if (f === 'cutY') { a.depCutY = Math.max(Y() + 1, Math.min(2100, a.depCutY + (up ? 1 : -1))); return again(); } const v = a[RF[f][0]] || 0; putR(f, Num.move(f === 'rent' ? 5e4 : stepM(v, up), v, up)); });
    all('[data-rv]', b => putR(b.dataset.rv, Number(b.dataset.v)));
    Num.wire(el, '[data-rn]', b => { const f = b.dataset.rn; Num.open({ t: RF[f][1], v: a[RF[f][0]] || 0, hi: RF[f][2], done: (v) => putR(f, v) }); });
    all('[data-radd]', b => { a.rentAdd = b.dataset.radd === '1' ? true : null; again(); });
    all('[data-rcut]', b => { const on = b.dataset.rcut === '1'; a.depCutY = on ? a.depCutY || sellY(a) : null; a.depTo = on ? a.depTo ?? Math.round(a.depOut / 2 / 1e6) * 1e6 : null; again(); });
    all('[data-ho]', b => { a.homeOwn = JSON.parse(b.dataset.pv); a.homeSh = a.homeOwn === 'both' ? a.homeSh || 50 : null; again(); });
    all('[data-hs1]', b => { a.homeSh = Math.max(10, Math.min(90, (a.homeSh || 50) + Number(b.dataset.hs1))); again(); });
    all('[data-old]', b => { const k = b.dataset.old, o = { k, v: Math.max(5e6, a.ot), ...(k === 'house' ? { use: a.otRent ? 'wolse' : 'empty' } : {}), ...(a.otRent && k !== 'land' ? { rent: a.otRent } : {}), ...(a.otSell ? { sell: a.otSell } : {}) }; a.props = [...(a.props || []), o]; a.ot = a.otRent = a.otSell = null; Q.at = k === 'house' ? 'rentH' : 'land'; Q.pi = a.props.length - 1; again(); show(); });
  }
  // ---------- 전세·월세로 사는 사람이 집주인에게 낸 보증금 ----------
  const NORENT = { stay: null, depOut: null, rentPay: null, rentAdd: null, depCutY: null, depTo: null }, renting = (a) => a.stay === 'jeonse' || a.stay === 'wolse';
  const rentVal = (a) => [a.depOut ? eokMan(a.depOut) : '', a.rentPay ? `월세 ${man(a.rentPay)}` : ''].filter(Boolean).join(' · ') || '없어요';
  const bigR = (f, txt) => `<div class="ow-big es-b"><button ${f === 'dep' ? 'data-dep="-1"' : `data-rs="${f}" data-d="-1"`} aria-label="줄이기">−</button>${f === 'cutY' ? `<b class="num" aria-live="polite">${txt}</b>` : Num.tap(`data-rn="${f}"`, txt)}<button ${f === 'dep' ? 'data-dep="1"' : `data-rs="${f}" data-d="1"`} aria-label="늘리기">＋</button></div>`;
  const chipR = (f, v, l) => `<div class="ow-g" style="--n:4">${l.map(x => `<button data-rv="${f}" data-v="${x * 1e4}" aria-pressed="${v === x * 1e4}">${short(x)}</button>`).join('')}<button class="ow-dir" data-rn="${f}">직접 적기</button></div>`;
  const pickR = (at, v, items) => `<div class="pk-seg" role="group">${items.map(([x, t]) => `<button ${at}="${x}" aria-pressed="${v === x}">${t}</button>`).join('')}</div>`;
  function rentBody(a) {
    const w = a.stay === 'wolse', mv = (a.props || []).find(x => x.move), bu = OwnProfile.buyCash(a, Y());
    return `${pickR('data-stay', a.stay, [['jeonse', '전세'], ['wolse', '월세']])}<h3>집주인에게 돌려받을 보증금</h3>${bigR('dep', a.depOut ? eokMan(a.depOut) : '없어요')}${chipR('dep', a.depOut, w ? [500, 1000, 2000, 3000, 5000, 10000, 20000] : [10000, 20000, 30000, 40000, 50000, 70000, 100000])}<p class="small">전세대출을 받았으면 대출은 빼고 내 돈만 넣어요.</p>
      ${w ? `<h3>한 달 월세</h3>${bigR('rent', a.rentPay ? man(a.rentPay) : '없어요')}${chipR('rent', a.rentPay, [30, 50, 70, 100, 150, 200, 300])}${a.rentPay && a.left === null ? `<h3>아까 넣은 생활비에 월세도 들어 있나요?</h3>${pickR('data-radd', a.rentAdd ? '1' : '0', [['0', '들어 있어요'], ['1', '안 넣었어요']])}` : ''}` : ''}
      ${a.depOut ? `<h3>나중에 보증금을 줄여서 옮길래요?</h3>${pickR('data-rcut', a.depCutY ? '1' : '0', [['0', '그대로 살래요'], ['1', '줄여서 옮길래요']])}${a.depCutY ? `${bigR('cutY', `${a.depCutY - a.by}세 (${a.depCutY}년)`)}<h3>옮긴 집의 보증금</h3>${bigR('to', a.depTo ? eokMan(a.depTo) : '없어요')}` : ''}
      <p class="small"><em class="ez-k">가정</em> ${a.depCutY ? `${a.depCutY}년에 ${eokMan(a.depOut - (a.depTo || 0))}이 모은 돈에 더해져요.` : `보증금은 이사할 때까지 못 쓰는 돈이라 생활비로 안 써요.${mv ? ` 내 집에 들어가는 ${mv.move}년에 돌려받아요.` : ''}`}${bu && bu.dep ? ` 집을 사는 ${bu.year}년에 ${eokMan(bu.dep)}을 돌려받아 집값에 보태요.` : ''} 기초연금과 건강보험료를 셈할 때는 재산으로 봐요. 금액은 지금 그대로예요.</p>` : ''}`;
  }
  // 「더 넣으면 더 맞아요」와 첫 화면에서 바로 이 칸으로
  function depSheet() { openSay('mine', 'etc', false); if (!renting(Q.a)) etcTurn(Q.a, 'rent', true); Q.at = 'rent'; drawSay(); }

  // ---------- 결과 둘째 줄: 팔 계획이 없는 것까지 팔면 ----------
  let key = '', val = null; const dep = (p) => P.run(E, p, { quiet: true }).summary.depletionAge;
  function sellAll() { if (!profile.estate) return null; const k = JSON.stringify([own, picks, tries]); if (k === key) return val; key = k; const l = Estate.idle(profile); if (!l.length) return val = null; const s = Estate.sellAll(profile, Y(), res.summary.depletionYear); return val = { ...s, dep: dep(s.profile), now: res.summary.depletionAge }; }
  const nameL = (l) => l.length > 2 ? `${l[0]} 말고도 ${l.length - 1}가지` : l.join(', '), upT = (d) => d === null ? `${F.hz}세까지 남아요` : `${d}세까지 써요`;
  // 보증금: 줄일 계획이 없으면 묶인 돈이라 안 썼다고 알려 주고, 절반으로 줄이면 몇 세까지인지 보여 줌
  let dk = '', dv = null;
  const cutTo = (y, to) => { const q = JSON.parse(JSON.stringify(profile)); q.depositByYear = [{ from: y, value: to, back: true }, ...(q.depositByYear || []).filter(s => s.from > y)]; return q; };
  function depHalf() { if (!isOwn || !profile.deposit || (profile.depositByYear || []).length || profile.homeNow || profile.house) return null; const k = JSON.stringify([own, picks, tries]); if (k === dk) return dv; dk = k; const out = res.summary.depletionYear, y = Math.max(Y() + 1, Math.min(F.by + Estate.SELL_AGE, out ? out - 1 : Infinity)), to = Math.round(profile.deposit / 2 / 1e6) * 1e6; return dv = { y, age: y - F.by, to, dep: dep(cutTo(y, to)), now: res.summary.depletionAge }; }
  function depLine() {
    const s = depHalf(); if (!s) return ''; const nm = OwnProfile.depName(own.a), up = (s.dep ?? 999) - (s.now ?? 999);
    return up > 0 ? `<button class="es-s" id="esDep"><span><small>${nm}을 ${s.age}세에 절반으로 줄이면</small><b>약 ${upT(s.dep)}</b></span><i aria-hidden="true"></i></button>` : `<button class="ez-link" id="esDep">${nm} ${eokMan(profile.deposit)}은 이사할 때까지 못 쓰는 돈이라 뺐어요 <i class="go" aria-hidden="true"></i></button>`;
  }
  function depInfo() {
    const s = depHalf(), nm = OwnProfile.depName(own.a), D = profile.deposit, all = dep(cutTo(s.y, 0));
    sheet(`${nm}은 이렇게 셈했어요`, `<ul class="ez-ul"><li><b>계속 살면:</b> 집주인이 맡아 둔 돈이라 생활비로 안 써요.</li><li><b>줄여서 옮기면:</b> 줄인 만큼만 모은 돈에 더해요.</li><li><b>기초연금과 건강보험료:</b> 내 재산으로 봐요.</li></ul>
      <div class="es-t"><div><span>${s.age}세에</span><span>더 쓸 돈</span><span>버티는 나이</span></div>${[['그대로 살기', 0, s.now], ['절반으로 줄이기', D - s.to, s.dep], ['모두 돌려받기', D, all]].map(([t, w, d]) => `<div><b>${t}</b><b class="num">${w ? eokMan(w) : '없어요'}</b><b class="num">${d === null ? `${F.hz}세 넘게` : `${d}세`}</b></div>`).join('')}</div>
      <p class="small"><em class="ez-k">가정</em> 보증금은 지금 금액 그대로이고, 옮길 때 드는 이사 비용은 안 넣었어요. 월세를 새로 내게 되면 그만큼 덜 가요.</p><button class="chip" id="edFix">줄이는 해와 금액 정하기</button>`, () => on('edFix', () => { closeSheet(); depSheet(); }));
  }
  const line = () => sellLine() || depLine();
  function sellLine() {
    const s = sellAll(); if (!s) return ''; const nm = nameL(s.names), up = (s.dep ?? 999) - (s.now ?? 999), t = tail(nm);
    return up > 0 ? `<button class="es-s" id="esSell"><span><small>${esc(nm)}까지 ${s.age}세에 팔면</small><b>약 ${upT(s.dep)}</b></span><i aria-hidden="true"></i></button>` : `<button class="ez-link" id="esSell">${esc(nm)}${t ? '은' : '는'} 팔 계획이 없어서 안 넣었어요 <i class="go" aria-hidden="true"></i></button>`;
  }
  // 언제 파는 게 나은지: 몇 해를 골라 나란히
  function sellSheet() {
    const by = F.by, y0 = Y(), out = res.summary.depletionYear, hasLand = Estate.idle(profile).some(x => x.kind === 'land'), R = Number(profile.retire.final.date.slice(0, 4)), g = profile.assume.inflation || 0;
    const ys = [...new Set([y0 + 1, ...(hasLand ? [2027, 2028] : []), R + 1, by + 65, by + 70, by + 75, by + 80, ...(out && out - 1 < by + Estate.SELL_AGE ? [out - 1] : [])])].filter(y => y > y0 && y - by <= 90).sort((a, b) => a - b), nm = nameL(sellAll().names);
    const L = ys.map(y => { const q = JSON.parse(JSON.stringify(profile)); let get = 0, tax = 0; const ids = Estate.idle(q).map(x => x.id); for (const x of Estate.idle(q)) x.sell = y; const r = P.run(E, q, { quiet: true }), es = Estate.year(q, { year: y, age: y - by, infl: g, two: P.hasSpouse(q), home: 0 }); for (const x of es.sale.filter(x => ids.includes(x.id))) { get += x.get; tax += x.tax; } const real = Math.pow(1 + g, y - y0); return { y, d: r.summary.depletionAge, get: get / real, tax: tax / real }; });
    const top = Math.max(...L.map(x => x.d ?? 999)), best = L.filter(x => (x.d ?? 999) === top).sort((a, b) => b.get - a.get)[0], late = out ? L.filter(x => x.y > out && x.d !== null) : [], land = hasLand && y0 < 2028 ? [L.find(x => x.y === 2027), L.find(x => x.y === 2028)] : null;
    sheet(`${esc(nm)}, 언제 팔까요?`, `<p>${best.d === null && L.filter(x => x.d === null).length > 1 ? `${L.every(x => x.d === null) ? '언제 팔아도' : '일찍 팔면'} ${F.hz}세까지 남아요. 손에 가장 많이 쥐는 때는 <b>${best.y - by}세(${best.y}년)</b>예요.` : `<b>${best.y - by}세(${best.y}년)</b>에 팔면 돈이 가장 오래 가요. ${upT(best.d)}.`}</p>${Estate.idle(profile).filter(x => x.kind !== 'lend').length > 1 ? '<p class="small">모두 같은 해에 파는 것으로 셈했어요. 한 해에 하나씩 나눠 팔면 세금이 줄 수 있어요.</p>' : ''}${land && land[0] && land[1] && land[1].tax > land[0].tax ? `<p class="note warn">직접 안 쓰는 땅은 28년부터 세금이 늘어요. 27년에 팔면 ${man(land[0].tax)}, 28년에 팔면 ${man(land[1].tax)}이에요. 논밭이나 물려받은 땅은 예외가 있어요. <small>이미 정해진 법이에요. 26년 12월 22일에 공포됐고 28년 1월 1일부터예요(소득세법 제95조, 제104조①8호).</small></p>` : ''}
      <div class="es-t"><div><span>파는 때</span><span>손에 쥐는 돈</span><span>버티는 나이</span></div>${L.map(x => `<div class="${x === best ? 'on' : ''}"><b>${x.y - by}세<small>${x.y}년</small></b><b class="num">${eokMan(x.get)}<small>세금 ${x.tax >= 5e3 ? man(x.tax) : '없음'}</small></b><b class="num">${x.d === null ? `${F.hz}세 넘게` : `${x.d}세`}${late.includes(x) ? '<small>팔기 전에 바닥나요</small>' : ''}</b></div>`).join('')}</div>${late.length ? `<p class="note">${late[0].y - by}세부터 버티는 나이가 뚝 떨어지는 까닭은, 팔기 전인 <b>${out - by}세</b>에 모은 돈이 먼저 바닥나기 때문이에요. 그 전에 팔아야 판 돈을 이어서 쓸 수 있어요.</p>` : ''}
      <p class="small"><em class="ez-k">가정</em> 지금 물가로 바꾼 돈이에요. ${Estate.SAY.val}. ${Estate.SAY.cost}. ${Estate.SAY.sell}.</p>
      <details class="sy-d"><summary>기초연금을 받는 해에 팔면</summary><p>10년 넘게 가진 집이나 땅이면, 남긴 돈(판 값에서 산 값을 뺀 돈)을 ${eokMan(n('PEN_DOWN_MAX'))}까지 연금통장에 넣을 수 있어요. 판 날부터 6개월 안에 넣어요. 그 돈의 이자에는 해마다 세금이 안 붙어요.</p><p class="small">소득세법 시행령 제40조의2②1호</p></details>
      <button class="chip" id="esFix">파는 해를 정해서 넣기</button>`, () => on('esFix', () => { closeSheet(); openSay('mine', 'etc', true); const x = Estate.idle(profile)[0], i = (own.a.props || []).findIndex(z => !z.sell && !z.move); if (i >= 0) { Q.pi = i; Q.at = Object.keys(GRP).find(g => GRP[g].includes(own.a.props[i].k)); drawSay(true); } }));
  }
  const bindLine = () => { on('esSell', () => { const s = sellAll(); if (s) sellSheet(); }); on('esDep', () => { if (depHalf()) depInfo(); }); };

  // ---------- 우리 집 세금은 어떤 종류: 사람마다, 돈마다 ----------
  const TAG = { all: ['합쳐서 내요', 'b'], cut: ['떼고 끝나요', 'g'], own: ['따로 내요', 'g'], one: ['따로 셈해요', 'o'], no: ['세금 없어요', 'n'] };
  const WORD = { all: '종합과세', cut: '분리과세', own: '분리과세', one: '분류과세', no: '비과세' };
  // 한 사람이 받는 돈 목록: [이름, 언제·얼마, 갈래, 열쇠]
  function kinds(who) {
    const R = res.rows, me = who === 0, by = me ? F.by : profile.spouseBirth ? Number(profile.spouseBirth.slice(0, 4)) : F.by, L = [], self = profile.future && profile.future.job === 'self', now = Y();
    const at = (f) => { const l = R.filter(r => !r.part && f(r) > 0); return l.length ? { r: l[0], v: f(l[0]) } : null; }, say = (x) => x.r.year <= now + 1 ? `한 해 ${man(x.v)}` : `${x.r.year - by}세부터 한 해 ${man(x.v)}`, put = (n0, x, t, k, w) => x && L.push([n0, w || say(x), t, k, x]);
    if (me) put(self ? '버는 돈' : '월급', at(r => r.wage), 'all', 'wage'); else put('월급', at(r => r.spouseWage), 'all', 'wage');
    if (me) { const g = at(r => r.gain); put('이자·배당', g, g && g.r.finOverComp ? 'all' : 'cut', 'fin'); }
    const rt = at(r => r.estate && r.estate.who[who] ? r.estate.who[who].rent : 0); if (rt) { const q = rt.r.estate.who[who]; put('집 월세', rt, !q.rt ? 'no' : q.tax && q.tax.pick === 'sep' ? 'own' : 'all', 'rent'); }
    put('상가 월세', at(r => r.estate && r.estate.who[who] ? r.estate.who[who].shop : 0), 'all', 'shop');
    if (me && profile.other && profile.other.rent) put('받는 월세', at(r => r.rent), 'all', 'rent0');
    put('국민연금', at(r => me ? r.np : r.spouseNp), 'all', 'np'); { const o = profile.occ && profile.occ[me ? 'me' : 'sp']; if (o) put(Occ.PEN[o.kind], at(r => me ? r.occ : r.occSp), 'all', 'np'); } { const p = at(r => (r.accounts || []).reduce((t, x) => t + ((x.id === 'sps') === !me ? x.pay : 0), 0)); if (p) put('연금통장', p, R.some(r => (me ? r.creditedSum : r.credSp) > r.sepLimit && /종합/.test((me ? r.privateChoice : r.privSp) || '')) ? 'all' : 'cut', 'priv'); } if (me) { put(NAME.legacy, at(r => r.legacy), 'no', 'legacy'); put('주택연금', at(r => r.housing), 'no', 'housing'); put('기초연금', at(r => r.basic), 'no', 'basic'); }
    const e = profile.retire[me ? 'final' : 'sp'], m = me && profile.retire.mid; if (e && e.amount) put('퇴직금', { r: { year: Number(e.date.slice(0, 4)) }, v: e.amount }, 'one', 'sev', `${e.date.slice(0, 4)}년에 ${eokMan(e.amount)}`);
    if (me) { const h = R.find(r => r.houseSale > 0); if (h) put('집·땅 판 돈', { r: h, v: h.houseSale }, /세금 0원/.test((h.why.houseSale || {}).formula || '') && !/세금 [1-9]/.test(h.why.houseSale.formula) ? 'no' : 'one', 'sale', `${h.year}년에 ${eokMan(h.houseSale)}`); }
    return L;
  }
  const FL = () => NUM.row('FIN_COMP_LINE').base, ex = (t) => `<p class="note warn"><b>예</b> ${t}</p>`, law = (k, l) => `<p class="small">어려운 말로는 「${WORD[k]}」예요. ${l}</p>`;
  // 돈마다: [왜, 예, 법, 더]
  function why(k, t, x) {
    const T = NUM.T, r = x.r, wh = n('FIN_WH_RATE') * (1 + n('LOCAL_TAX')), bar = (v, line, msg) => { const f = Math.min(100, v / line * 100); return `<h3>${v < line ? `한 해 ${man(line - v)} 더 받으면 바뀌어요` : `기준 ${man(line)}을 넘었어요`}</h3><div class="ez-life" style="height:12px"><i style="width:${f}%"></i></div><p class="small">지금 ${man(v)} · 기준 ${man(line)}. ${msg}</p>`; };
    return {
      wage: () => ['한 해에 번 돈을 다른 돈과 한데 모아, 많을수록 높은 세율을 매겨요. 회사가 달마다 미리 떼고 다음 해 2월에 맞춰 봐요. 이 앱에는 뗀 뒤 금액을 넣어서 다시 안 빼요.', '월급만 있으면 회사가 다 해 줘서 5월에 따로 신고하지 않아요.', law(t, '소득세법 제14조 · 제137조')],
      fin: () => [`은행이 이자를 줄 때 세금 ${Math.round(wh * 1000) / 10}%를 미리 떼요. 한 사람이 한 해에 받은 이자와 배당이 ${man(FL())}까지면 그걸로 끝나요.`, `이자 100만원이면 ${Math.round(1e6 * wh).toLocaleString('ko-KR')}원을 떼고 ${Math.round(1e6 * (1 - wh)).toLocaleString('ko-KR')}원을 받아요.`, bar(Math.max(...res.rows.map(z => z.gain || 0)), FL(), '이자를 가장 많이 받는 해의 금액이에요. 넘은 몫은 다른 돈과 합쳐서 세금을 매겨요.') + `<p class="small">건강보험료는 기준이 달라요. 한 해 ${T.finHi}원을 넘으면 이자 전부를 소득으로 봐요.</p>` + law(t, '소득세법 제14조③6호 · 제62조')],
      rent: () => { const q = r.estate.who[x.who], z = q.tax; return t === 'no' ? ['우리 집이 한 채뿐이고 공시가격이 12억원까지라서 월세에 세금이 없어요. 건강보험료에도 안 들어가요.', '집 한 채를 세 주고 전세로 살면 그 월세에는 세금이 없어요.', law(t, '소득세법 제12조2호나목')] : [`부부가 가진 집을 모두 세면 ${r.estate.count}채라서 월세에 세금이 있어요. 둘 다 셈해서 적은 쪽으로 넣었어요.`, '한 해 월세가 한 사람에 2,000만원까지면 고를 수 있어요. 다음 해 5월에 신고해요.', `<div class="sy-kv">${[['따로 내기(월세만 떼어 14%)', z.sep, 'sep'], ['합쳐서 내기', z.all, 'all']].map(([a, v, p]) => `<div${z.pick === p ? ' class="sum"' : ''}><span>${a}</span><b class="num">${v === null ? '못 골라요' : man(v) + (z.pick === p ? ' ✓' : '')}</b></div>`).join('')}</div>` + law(t, '소득세법 제64조의2')]; },
      shop: () => ['상가 월세는 금액이 적어도 늘 다른 돈과 합쳐요. 쓴 돈을 뺀 나머지에 세금을 매겨요. 다음 해 5월에 신고해요.', '상가 월세가 있으면 가족의 건강보험에 이름을 올릴 수 없어요.', law(t, '소득세법 제14조③7호 · 국민건강보험법 시행규칙 별표 1의2')],
      rent0: () => ['예전에 한꺼번에 넣은 월세라 어림으로 셈했어요. 「숫자 고치기」에서 무엇인지 고르면 세금을 나눠 드려요.', '', ''],
      np: () => ['받을 때 조금씩 떼고, 다른 돈이 있으면 함께 모아 다시 셈해요. 2002년 뒤에 낸 보험료 몫에만 세금이 있어요.', '국민연금만 받으면 공단이 다 해 줘서 5월에 따로 신고하지 않아요.', law(t, '소득세법 제20조의3 · 제73조')],
      priv: () => [`꺼낼 때 ${T.wht}% 가운데 나이에 맞는 세율로 떼요. 한 해 ${T.sep}원까지면 그걸로 끝나요.`, `넘으면 전부를 ${T.sep15}%로 따로 낼지, 다른 돈과 합칠지 골라요.`, bar(Math.max(0, ...res.rows.map(z => (x.who ? z.credSp : z.creditedSum) || 0)), n('PEN_SEP_LIMIT'), '퇴직금에서 온 돈은 이 기준에 안 들어가요.') + law(t, '소득세법 제14조③9호 · 제64조의4')],
      legacy: () => ['오래 유지한 보험이라 세금이 없는 것으로 봤어요. 실제로 그런지는 보험회사에 확인해요.', '', law(t, '소득세법 제16조①9호')], housing: () => ['집을 맡기고 빌려 쓰는 돈이라 세금이 없어요.', '', ''], basic: () => ['나라에서 주는 돈이라 세금이 없어요.', '', ''],
      sev: () => ['여러 해 일한 값을 한 번에 받는 돈이라, 다른 돈과 합치지 않고 일한 햇수로 나눠 따로 셈해요. 그래서 세금이 훨씬 적어요.', '같은 1억원이라도 월급으로 받을 때보다 퇴직금으로 받을 때 세금이 적어요.', law(t, '소득세법 제4조①2호 · 제48조 · 제55조')],
      sale: () => [t === 'no' ? '세금이 없는 경우예요. 집이 한 채뿐이고 2년 넘게 가졌으면 12억원까지는 세금이 없어요.' : '여러 해 동안 오른 값을 한 번에 받는 돈이라, 다른 돈과 합치지 않고 판 이익에만 따로 매겨요. 부부가 같이 가졌으면 한 사람씩 나눠 셈해요.', '10년 넘게 갖고 있던 땅은 오른 값의 일부를 빼 주기도 해요.', law(t === 'no' ? 'no' : 'one', '소득세법 제4조①3호 · 제89조 · 제95조')],
    }[k]();
  }
  let kw = 0;
  function kindSheet() {
    const two = P.hasSpouse(profile); if (!two) kw = 0; const L = kinds(kw);
    sheet('우리 집 세금은 어떤 종류일까요?', `${two ? `<div class="pk-seg" role="group">${['나', '배우자'].map((t, i) => `<button data-kw="${i}" aria-pressed="${kw === i}">${t}</button>`).join('')}</div>` : ''}<div class="es-k">${L.map((x, i) => `<button data-kd="${i}"><span><b>${esc(x[0])}</b><small>${esc(x[1])}</small></span><em class="${TAG[x[2]][1]}">${TAG[x[2]][0]}</em></button>`).join('') || '<p class="small">받는 돈이 없어요.</p>'}</div>
      <ul class="ez-ul"><li><b>합쳐서 내요:</b> 모두 더해서, 많을수록 높은 세율이에요.</li><li><b>떼고 끝나요·따로 내요:</b> 정해진 세율로 한 번 내고 끝이에요.</li><li><b>따로 셈해요:</b> 퇴직금과 집처럼 한 번에 받는 큰돈이에요.</li></ul>
      ${healthLines(two)}${kidLines(two)}<p class="small"><em class="ez-k">가정</em> 고를 것은 없어요. 넣은 금액을 보고 앱이 나눴어요. ${two ? (own && isOwn && own.a.spPs ? '이자는 모두 내 이름으로 봤어요.' : '이자와 연금통장은 모두 내 이름으로 봤어요.') : ''}</p>`, (d) => {
      d.querySelectorAll('[data-kt]').forEach(b => b.onclick = () => { const v = b.dataset.kt === '1'; if (!!own.a.kidTakes === v) return; own.a = OwnProfile.clean({ ...own.a, kidTakes: v ? true : null }); ownChanged(); kindSheet(); });
      d.querySelectorAll('[data-kw]').forEach(b => b.onclick = () => { kw = Number(b.dataset.kw); kindSheet(); });
      d.querySelectorAll('[data-kd]').forEach(b => b.onclick = () => { const x = L[Number(b.dataset.kd)], [w, e, h] = why(x[3], x[2], { ...x[4], who: kw }); sheet(`${esc(x[0])}: 왜 「${TAG[x[2]][0]}」인가요?`, `<p>${w}</p>${e ? ex(e) : ''}${h}<button class="chip" id="kdBack">‹ 목록으로</button>`, () => on('kdBack', kindSheet)); }); });
  }
  // 건강보험도 사람마다
  function healthLines(two) {
    const R = res.rows, w = R.filter(r => r.wage > 0), last = w[w.length - 1], out = R.find(r => !r.wage && r.health > 0), sp = R.find(r => r.spouseOut), mo = R.find(r => r.healthMore && r.wage > 0 && !r.spouseOut), L = [];
    if (last) L.push(['나', `${last.year}년까지 월급에서 떼요${out ? `. ${out.year - F.by}세부터 월 ${man(FirstLines.perMonth(out, out.health))}` : ''}`, mo ? ['더 내요', 'o'] : out ? ['따로 내요', 'o'] : ['걱정 없어요', 'g']]); else L.push(['나', out ? `${out.year - F.by}세부터 월 ${man(FirstLines.perMonth(out, out.health))}` : `${R[0].by === 'kid' ? '자녀' : '배우자'} 보험에 함께 올라요`, out ? ['따로 내요', 'o'] : ['걱정 없어요', 'g']]);
    if (two) L.push(['배우자', sp ? `월세나 재산 때문에 ${sp.year}년부터 따로 내요` : profile.spouseInsuredUntil ? `${profile.spouseInsuredUntil}년까지 직장에서 내요` : profile.spouse === 'regional' ? '건강보험료를 따로 내고 있어요' : '내가 다니는 동안 내 보험에 함께 올라요', sp ? ['빠졌어요', 'o'] : ['걱정 없어요', 'g']]);
    return `<h3>건강보험도 사람마다 달라요</h3><div class="es-k">${L.map(x => `<div><span><b>${x[0]}</b><small>${esc(x[1])}</small></span><em class="${x[2][1]}">${x[2][0]}</em></div>`).join('')}</div>`;
  }
  // 가족 공제: 배우자를 내가 빼는지, 자녀가 이미 빼고 있는지(한 사람은 한 곳에서만)
  function kidLines(two) {
    if (!two || !isOwn || !(own.a.kidTakes || res.rows.some(r => r.deductSp && r.np > 0))) return '';
    return `<h3>자녀가 연말정산에 배우자를 올렸나요?</h3><div class="pk-seg" role="group">${[['0', '아니요'], ['1', '네, 올렸어요']].map(([v, t]) => `<button data-kt="${v}" aria-pressed="${(own.a.kidTakes ? '1' : '0') === v}">${t}</button>`).join('')}</div><p class="small">한 사람은 한 집에서만 빼 줘요. 자녀가 올렸으면 내 세금에서는 안 빼고 셈해요. 벌이가 많아 세율이 높은 쪽에서 빼면 온 가족 세금이 더 줄어요. 둘 다 올리면 배우자 쪽이 먼저예요(소득세법 시행령 제106조).</p>`;
  }
  // 부부 연금통장을 누구 것부터 꺼낼지: 세 순서의 평생 세금·건강보험료와 버티는 나이
  const WAY = [[null, '둘을 같이'], ['me', '내 것 먼저'], ['sp', '배우자 것 먼저']]; let wk = '', wv = null;
  function orders() {
    if (!isOwn || !own.a.spPs || !own.a.ps) return null; const k = JSON.stringify([own, picks, tries]); if (k === wk) return wv; wk = k;
    return wv = WAY.map(([w, t]) => { const b = AllUI.fromOwn({ ...own.a, psWay: w }), s = P.run(E, TaxPensionScenario.apply(b, picks, E, Y()).profile, { quiet: true }).summary; return { w, t, cost: s.tax + s.health, d: s.depletionAge }; });
  }
  function orderBox() {
    if (!isOwn) return ''; const l = orders(); if (!l) return own.a.spouse && own.a.spouse !== 'none' && own.a.ps ? '<button class="chip" id="psAdd">배우자 연금통장도 넣어 견주기</button>' : '';
    const best = [...l].sort((a, b) => (b.d ?? 999) - (a.d ?? 999) || a.cost - b.cost)[0], cur = l.find(x => x.w === (own.a.psWay || null)), mn = Math.min(...l.map(x => x.cost)), same = l.every(x => x.d === best.d) && Math.max(...l.map(x => x.cost)) - mn < 1e5;
    return `<div class="es-t od"><div><span>꺼내는 순서</span><span>평생 세금·건강보험료</span><span>버티는 나이</span></div>${l.map(x => `<div class="${x === cur ? 'on' : ''}"><b>${x.t}${x === cur ? '<small>지금 셈</small>' : ''}</b><b class="num">${x.cost - mn < 1e4 ? '가장 적어요' : `${man(x.cost - mn)} 더`}</b><b class="num">${x.d === null ? `${F.hz}세 넘게` : `${x.d}세`}</b></div>`).join('')}</div>${same ? '<p class="small">어느 순서든 거의 같아요. 편한 쪽으로 꺼내면 돼요.</p>' : best === cur ? '<p class="small">지금 순서가 가장 좋아요.</p>' : `<button class="chip" id="psWay" data-w="${best.w || ''}">${best.t} 꺼내는 것으로 바꾸기</button>${best.cost - mn >= 1e4 ? '<p class="small">돈이 가장 오래 가는 순서를 골랐어요. 오래 갈수록 세금과 건강보험료를 내는 해도 늘어요.</p>' : ''}`}`;
  }
  const bindOrder = () => { on('psAdd', () => { openSay('mine', 'etc', true); }); on('psWay', () => { own.a = OwnProfile.clean({ ...own.a, psWay: document.getElementById('psWay').dataset.w || null }); ownChanged(); }); };
  // 이자·배당을 부부가 반씩 나누면 줄어드는 세금과 건강보험료(평생)
  function finSave() { if (!P.hasSpouse(profile) || profile.src !== 'own') return 0; const t = (s) => s.tax + s.health, b = P.run(E, { ...profile, finShare: .5 }, { quiet: true }).summary; return Math.max(0, t(res.summary) - t(b)); }
  return { GRP, of, sum, body, oldBody, homeOwner, homeCost, spSev, turn, bind, depSheet, line, bindLine, sellSheet, kindSheet, finSave, orders, orderBox, bindOrder, LONG, NORENT, renting, rentVal, rentBody };
})();
