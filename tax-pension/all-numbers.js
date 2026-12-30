/* 세금·연금 미리 준비 앱 — 「모든 숫자」: 셈에 들어간 숫자를 한 줄씩 꺼내 놓고, 바꿔 보고, 빼 보고, 빠진 돈을 더함 (26.12.27, 판 2.0.4)
 * 화면은 all-ui.js. 여기는 셈만 한다. 넣은 숫자(시트나 tp_own)는 안 건드리고, 바꿔 본 것만 따로 둔다: {v, set: {칸: 값}, off: [뺀 줄], add: [더한 돈]}
 * 저장(판 2.0.5): 시트가 이어진 폰은 시트 줄로(commit), 시트가 없는 폰은 답(tp_own)과 따로 둔 칸(tp_keep_own)으로 옮긴다. 이미 저장된 더한 돈을 바꿔 보는 것은 alt에 둔다.
 * 아무것도 안 바꾸면 처음 입력을 그대로 돌려준다(셈이 한 글자도 안 달라짐).
 * 이름은 어느 집에나 맞는 말로만 적는다. 시트 줄에 「이름」이 있으면 그 이름은 시트가 이어진 폰에서만 보인다.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./numbers-read.js'), require('./sheetProfile.js'), require('./own.js'), require('./occ.js'));
  else root.AllNumbers = factory(root.TaxPensionNumbers, root.SheetProfile, root.OwnProfile, root.Occ);
})(typeof self !== 'undefined' ? self : this, function (NUM, SP, OP, OCC) {
  'use strict';
  const MON = 1e11, BAL = 1e14, n = NUM.n, num = (v) => Number(String(v).replace(/[,\s원]/g, '')), clone = (o) => JSON.parse(JSON.stringify(o));
  const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  // 묶음: [이름, 그림]
  const GROUP = { living: ['생활비', '🍚'], big: ['크게 나갈 돈', '🎁'], more: ['따로 넣은 돈', '📝'], work: ['월급과 그만두는 때', '🛠️'], sev: ['퇴직금', '💼'], pen: ['국민연금과 다른 연금', '🪙'], acct: ['연금통장', '🏦'], save: ['모아 둔 돈', '🐖'], home: ['집과 땅', '🏠'], me: ['나와 배우자', '👤'], asm: ['앞날 가정', '🔮'] };
  const CARD = { living: ['living', 'big', 'more'], home: ['home'], work: ['work'], sev: ['sev'], acct: ['acct'], health: ['me', 'home'], np: ['pen'], basic: ['pen', 'home'], gift: ['save', 'home', 'big'] };   // 첫 화면 카드 → 펼쳐 둘 묶음

  // ---------- 더하는 돈: 틀은 다섯 가지뿐 ----------
  // mon 다달이 나감, once 한 번 나감, every 몇 해마다 나감, in 다달이 받음(in1 한 번 받음), save 모아 둔 돈, wage 월급이 바뀌는 해
  const KIND = {
    care: { name: '간병비', e: '🧓', t: ['mon'], who: true, say: '나이 들어 드는 병원비, 부모님이나 배우자를 돌보는 데 드는 돈' },
    ins: { name: '퇴직 뒤 보험료', e: '🛡️', t: ['mon'], say: '회사 보험이 끝나고 내 돈으로 내는 보험' },
    kid: { name: '자녀에게 드는 돈', e: '🎒', t: ['mon'], say: '학원비, 등록금, 용돈' },
    trip: { name: '여행', e: '✈️', t: ['every'], say: '몇 해마다 한 번 가는 여행' },
    car: { name: '차 바꾸기', e: '🚗', t: ['every'], say: '몇 해마다 바꾸는 차' },
    fix: { name: '집수리', e: '🔧', t: ['every'], say: '몇 해마다 고치는 집' },
    one: { name: '큰돈 나갈 일', e: '🎁', t: ['once'], own: true, say: '결혼, 이사처럼 한 번 쓰는 돈' },
    etc: { name: '그 밖에 나갈 돈', e: '📝', t: ['mon', 'once', 'every'], own: true, say: '이름을 직접 적어요' },
    inc: { name: '그 밖에 받는 돈', e: '💰', t: ['in', 'in1'], own: true, say: '세금이 없는 용돈, 양육비, 보험금' },
    wage: { name: '월급이 바뀌는 해', e: '📈', t: ['wage'], say: '월급이나 버는 돈이 달라지는 해' },
    save: { name: '따로 모아 둔 돈', e: '🐖', t: ['save'], say: '아직 안 넣은 통장' },
  };
  const WHO = { mine: '내 부모님', his: '배우자 부모님', me: '나', sp: '배우자' };
  const CARE = { home: '요양원에 모실 때', priv: '간병인을 따로 쓸 때' }, ACC = { cash: '바로 쓸 돈', ps: '연금저축', irp: 'IRP' };
  const estCare = (w) => { const r = NUM.row(w === 'priv' ? 'CARE_PRIV' : 'CARE_HOME'); return { won: r.rate, source: r.source, year: String(r.cond), years: Math.ceil(n('CARE_MONTHS') / 12), months: n('CARE_MONTHS'), mSource: NUM.row('CARE_MONTHS').source }; };
  const nameClean = (s) => typeof s === 'string' ? s.replace(/[<>&"'`\\:;=\u0000-\u001f]/g, '').replace(/\s+/g, ' ').trim().slice(0, 14) : '';
  const yr = (v) => Number.isInteger(v) && v >= 1990 && v <= 2130 ? v : null, wonOk = (v, hi) => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= hi ? Math.round(v) : null;
  function cleanAdd(x) {
    if (!x || typeof x !== 'object' || !has(KIND, x.k)) return null; const K = KIND[x.k], t = K.t.includes(x.t) ? x.t : null, amt = wonOk(x.amt, ['mon', 'in', 'wage'].includes(t) ? MON : BAL), from = yr(x.from); if (!t || !amt || (t !== 'save' && !from)) return null;
    const r = { id: Number.isInteger(x.id) && x.id > 0 && x.id < 1e6 ? x.id : 1, k: x.k, t, amt }; if (t !== 'save') r.from = from;
    if (K.who) { if (!has(WHO, x.who)) return null; r.who = x.who; } if (K.own) { r.name = nameClean(x.name); if (!r.name) r.name = K.name; }
    if (['mon', 'every', 'in'].includes(t)) { r.to = x.to === null || x.to === undefined ? null : yr(x.to); if (x.to && !r.to || r.to && r.to < from) return null; }
    if (['mon', 'in'].includes(t) && yr(x.y2) && x.y2 > from && (!r.to || x.y2 <= r.to) && wonOk(x.amt2, MON) !== null) { r.y2 = x.y2; r.amt2 = Math.round(x.amt2); }
    if (t === 'every') { if (!Number.isInteger(x.step) || x.step < 1 || x.step > 40) return null; r.step = x.step; }
    if (t !== 'save') r.idx = x.idx === true; if (r.idx && yr(x.base)) r.base = x.base; if (t === 'save') r.acc = has(ACC, x.acc) ? x.acc : 'cash'; if (has(CARE, x.est) && x.k === 'care') r.est = x.est; if (x.on === false) r.on = false; return r;
  }
  const valOk = (v) => typeof v === 'number' ? Number.isFinite(v) && Math.abs(v) <= BAL : typeof v === 'string' && /^\d{4}(-\d{2}(-\d{2})?)?$/.test(v), KEY = /^[\w가-힣.|#]{1,48}$/, SID = /^(add_|k)\d{1,4}$/;
  function clean(o) {
    const r = { v: 1, set: {}, off: [], add: [] }; if (!o || typeof o !== 'object') return r; if (typeof o.at === 'string' && /^\d{4}-\d\d-\d\d$/.test(o.at)) r.at = o.at;
    if (o.alt && typeof o.alt === 'object') { const l = {}; for (const k of Object.keys(o.alt).slice(0, 60)) if (SID.test(k)) { const x = o.alt[k] === null ? null : cleanAdd(o.alt[k]); if (x || o.alt[k] === null) l[k] = x; } if (Object.keys(l).length) r.alt = l; }
    for (const k of Object.keys(o.set && typeof o.set === 'object' ? o.set : {}).slice(0, 200)) if (KEY.test(k) && k !== '__proto__' && valOk(o.set[k])) r.set[k] = o.set[k];
    if (Array.isArray(o.off)) r.off = [...new Set(o.off.filter(k => typeof k === 'string' && KEY.test(k)))].slice(0, 100);
    if (Array.isArray(o.add)) { const ids = new Set(); for (const x of o.add.slice(0, 40)) { const y = cleanAdd(x); if (!y) continue; while (ids.has(y.id)) y.id++; ids.add(y.id); r.add.push(y); } } return r;
  }
  const empty = (m) => !m || !(Object.keys(m.set).length || m.off.length || m.add.length || m.alt);

  // ---------- 시트 줄 → 숫자 한 줄씩 ----------
  const parts = (v) => String(v || '').split(';').map(s => { const i = s.indexOf(':'); return i > 0 ? [s.slice(0, i).trim(), s.slice(i + 1).trim()] : null; }).filter(Boolean);
  // f: [칸, 꼴, 이름, 가장 작은 값, 가장 큰 값]. 꼴: won 모은 돈, mon 다달이, yr 한 해 금액, year 해, age 나이, n 햇수, pct 비율, date 날짜
  const F = (k, t, v, l, lo, hi) => ({ k, t, v, l: l || '', lo: lo ?? (t === 'year' ? 1950 : t === 'age' ? 30 : t === 'n' ? 1 : 0), hi: hi ?? (t === 'year' ? 2120 : t === 'age' ? 120 : t === 'n' ? 60 : t === 'pct' ? 2 : t === 'mon' ? MON : BAL) });
  const RET = 'return_rate';
  function sheetItems(rows) {
    const L = [], kv = {}, used = new Set(); for (const r of rows || []) if (r.key) kv[r.key] = r;
    const P = (k) => { used.add(k); return kv[k] && String(kv[k].value ?? '') !== '' ? Object.fromEntries(parts(kv[k].value)) : null; }, S = (k) => { used.add(k); return kv[k] && String(kv[k].value ?? '') !== '' ? kv[k].value : null; };
    const I = (id, g, name, f, rm, o) => { f = f.filter(x => x && x.v !== undefined && x.v !== '' && !(typeof x.v === 'number' && !Number.isFinite(x.v))); if (f.length) L.push({ id, g, name, f, rm: rm || null, src: 'sheet', asOf: SP.dateOf((kv[id.split('|')[0]] || {}).asOf), say: (kv[id.split('|')[0]] || {}).name || '', ...(o || {}) }); };
    const ys = (o) => Object.keys(o || {}).filter(k => /^\d{4}$/.test(k)).sort(), W = (o, k) => o && o[k] !== undefined ? num(o[k]) : undefined;
    // 생활비
    const lv = P('living'); I('living|월', 'living', '한 달 생활비', [F('living|월', 'mon', W(lv, '월'))], null, { pick: 'living' });
    // 크게 나갈 돈
    const bg = P('big'); ys(bg).forEach((y, i) => I('big|' + y, 'big', nameClean(bg['이름' + y]) || (ys(bg).length > 1 ? `큰돈 나갈 일 ${i + 1}` : '큰돈 나갈 일'), [F('big|' + y, 'won', num(bg[y]), '얼마'), F(`big|${y}#y`, 'year', Number(y), '몇 년에', 2020)], 'off'));
    const tv = P('travel'); I('travel|격년홀수', 'big', '두 해마다 나가는 돈', [F('travel|격년홀수', 'won', W(tv, '격년홀수'), '한 번에 얼마'), F('travel|끝', 'year', W(tv, '끝') ?? (tv ? 2045 : undefined), '언제까지')], 'off');
    // 월급
    const wg = P('wage_net'); ys(wg).forEach((y, i) => I('wage_net|' + y, 'work', ys(wg).length > 1 ? `${y}년부터 한 해 월급` : '한 해 월급', [F('wage_net|' + y, 'yr', num(wg[y]), '세금 떼고 한 해에')], i ? 'off' : null));
    I('wage_net|끝', 'work', '월급이 끝나는 해', [F('wage_net|끝', 'year', W(wg, '끝'))], 'est');
    const pk = P('wagepeak_by_year'); I('wagepeak_by_year', 'work', '월급이 줄어드는 해', ys(pk).map(y => F('wagepeak_by_year|' + y, 'pct', num(pk[y]), `${y}년 받는 비율`)), 'off');
    const rd = S('retire_date'); if (rd) I('retire_date', 'work', '그만두는 날', [F('retire_date', 'date', String(rd))], null, { go: 'quit', pick: 'quit' });
    const un = P('unemployment'); ys(un).forEach(y => I('unemployment|' + y, 'work', '실업급여', [F('unemployment|' + y, 'won', num(un[y]), '모두 얼마'), F(`unemployment|${y}#y`, 'year', Number(y), '받는 해')], 'off'));
    // 퇴직금
    const rp = P('retire_plan'), sv = S('service_start'); if (sv) I('service_start', 'sev', '퇴직금을 세기 시작한 날', [F('service_start', 'date', String(sv))]);
    I('retire_plan|중간정산', 'sev', '미리 받는 퇴직금', [F('retire_plan|중간정산', 'won', W(rp, '중간정산'), '얼마'), F('retire_plan|중간정산연도', 'year', W(rp, '중간정산연도'), '받는 해', 2020)], 'off', { with: ['retire_plan|중간정산IRP'] });
    if (rp) I('retire_plan|정년', 'sev', rp['정년'] === '규정' ? '퇴직금을 셈하는 한 달 월급' : '그만둘 때 받는 퇴직금', [rp['정년'] === '규정' ? F('retire_plan|월평균임금', 'mon', W(rp, '월평균임금')) : F('retire_plan|정년', 'won', W(rp, '정년'))]);
    // 연금
    const np = P('np_self'); I('np_self|월', 'pen', '국민연금 한 달 금액', [F('np_self|월', 'mon', W(np, '월'))]);
    if (np && np['개시']) I('np_self|개시', 'pen', '국민연금 받기 시작하는 때', [F('np_self|개시', 'date', np['개시'])], null, { go: 'np', pick: 'npShift' });
    const sn = P('np_spouse'); I('np_spouse|월', 'pen', '배우자 국민연금', [F('np_spouse|월', 'mon', W(sn, '월'), '한 달에 얼마'), sn && sn['개시'] ? F('np_spouse|개시', 'date', sn['개시'], '언제부터') : null], 'off');
    const sm = P('acct_samsung_legacy'); if (sm && sm['개시']) {
      I('acct_samsung_legacy|기본', 'pen', '옛 개인연금', [F('acct_samsung_legacy|기본', 'yr', W(sm, '기본'), '한 해에 얼마'), F('acct_samsung_legacy|개시', 'date', sm['개시'], '언제부터')], 'row');
      I('acct_samsung_legacy|장수우대', 'pen', '옛 개인연금에서 더 받는 몫', [F('acct_samsung_legacy|장수우대', 'yr', W(sm, '장수우대'), '한 해에 얼마'), F('acct_samsung_legacy|장수끝나이', 'age', W(sm, '장수끝나이'), '몇 살까지')], 'zero');
      Object.keys(sm).filter(k => /^축하금\d+$/.test(k)).forEach(k => I('acct_samsung_legacy|' + k, 'pen', `옛 개인연금에서 ${k.slice(3)}세에 받는 돈`, [F('acct_samsung_legacy|' + k, 'won', num(sm[k]))], 'off'));
    }
    const hp = P('housing_pension'); I('housing_pension|월', 'home', '주택연금', [F('housing_pension|월', 'mon', W(hp, '월'), '한 달에 얼마'), F('housing_pension|개시', 'year', W(hp, '개시'), '언제부터')], 'off', { pick: 'hpAge' });
    // 연금통장
    const nh = P('acct_nh'); I('acct_nh|잔액', 'acct', '연금통장에 든 돈', [F('acct_nh|잔액', 'won', W(nh, '잔액'))], 'zero', { pick: 'psBal' }); I('acct_nh|납입', 'acct', '해마다 넣는 돈', [F('acct_nh|납입', 'yr', W(nh, '납입'), '한 해에 얼마'), F('acct_nh|납입끝', 'year', W(nh, '납입끝'), '언제까지')], 'zero', { pick: 'contrib' });
    I('acct_nh|개시', 'acct', '꺼내기 시작하는 해', [F('acct_nh|개시', 'year', W(nh, '개시'), '언제부터'), F('acct_nh|햇수', 'n', W(nh, '햇수'), '몇 년에 나눠')], null, { pick: 'plan' }); if (nh && nh['가입']) I('acct_nh|가입', 'acct', '연금통장을 만든 날', [F('acct_nh|가입', 'date', nh['가입'])], null, { pick: 'psOld' });
    // 모아 둔 돈, 집
    const one = (k, g, name, t, rm, o) => { const v = S(k); if (v !== null) I(k, g, name, [F(k, t, num(v))], rm, o); };
    one('assets_fin', 'save', '모아 둔 돈', 'won'); one('isa', 'save', 'ISA', 'won', 'off', { pick: 'isa' });
    one('jeonse', 'home', '전세보증금', 'won', 'off', { pick: 'deposit' }); const hb = P('house_buy'), hy = ys(hb)[0];
    if (hy) { I('house_buy|' + hy, 'home', '살 집의 값', [F('house_buy|' + hy, 'won', num(hb[hy]), '얼마'), F(`house_buy|${hy}#y`, 'year', Number(hy), '몇 년에', 2020)], 'row', { pick: 'price' }); I('house_buy|부대', 'home', '집 살 때 더 드는 비용', [F('house_buy|부대', 'pct', W(hb, '부대'), '집값의', 0, 0.3)], ['set', n('AS_BUY_COST')]); }
    one('dep_property_base', 'home', '세금과 건강보험료를 매기는 집값', 'won');
    // 나와 배우자
    const b1 = S('birth_self'), b2 = S('birth_spouse'); if (b1) I('birth_self', 'me', '태어난 날', [F('birth_self', 'date', String(b1))]); if (b2) I('birth_spouse', 'me', '배우자가 태어난 날', [F('birth_spouse', 'date', String(b2))], 'off');
    one('spouse_insured_until', 'me', '배우자가 직장에 다니는 마지막 해', 'year', 'off', { pick: 'spouse' });
    // 앞날 가정
    I('living|물가', 'asm', '물가가 해마다 오르는 비율', [F('living|물가', 'pct', W(lv, '물가'), '', 0, 0.1)], ['set', n('AS_INFL')], { pick: 'infl', fine: true }); { const v = S(RET); if (v !== null) I(RET, 'asm', '모은 돈이 해마다 불어나는 비율', [F(RET, 'pct', num(v), '', 0, 0.15)], ['set', n('AS_RET')], { pick: 'ret', fine: true }); }
    I('living|은퇴후', 'asm', '그만둔 뒤 생활비(지금의 몇 %)', [F('living|은퇴후', 'pct', W(lv, '은퇴후'), '', 0.1, 3)], 'est', { pick: 'spend', mon: num(W(lv, '월')) || 0 }); I('living|75세부터', 'asm', '75세부터 생활비(지금의 몇 %)', [F('living|75세부터', 'pct', W(lv, '75세부터'), '', 0.1, 3)], 'est', { pick: 'spend', mon: num(W(lv, '월')) || 0 });
    // 폰까지 오지만 셈에 안 쓰는 줄
    const rest = (rows || []).filter(r => r.key && !used.has(r.key) && !/^(app_|add_)/.test(r.key)).map(r => ({ id: r.key, name: r.name || IDLE[r.key] || '셈에 안 쓰는 줄', value: String(r.value ?? '') }));
    return { items: L, rest };
  }
  const IDLE = { wagepeak_start: '월급이 줄기 시작하는 날', wagepeak_rates: '월급이 줄어드는 비율(회사 규정)', hire_date: '회사에 들어간 날', link_tax_preview: '세금 미리보기 화면 주소' };

  // 바꾼 값을 시트 줄의 글에 다시 써 넣은 줄들(진짜 시트는 그대로)
  // day(YYYY-MM-DD)를 주면 오늘 금액으로 적은 줄의 기준일도 그날로 바꿈: 저장한 뒤와 같은 셈이 되게
  const DATED = { living: 'living|월', np_self: 'np_self|월', acct_nh: 'acct_nh|잔액', assets_fin: 'assets_fin' };
  function sheetRows(rows, m, day) {
    const l = rows1(rows, m); if (!day || l === rows) return l; const old = Object.fromEntries(rows.map(r => [r.key, r])), Y = Number(day.slice(0, 4));
    return l.map(r => { const k = DATED[r.key], a = k && old[r.key]; if (!k && old[r.key] && r !== old[r.key] && r.value !== old[r.key].value && !m.still) return { ...r, asOf: day }; if (!a || r === a || !(k in m.set) || m.still === k) return r; let v = r.value; if (/(^|;)기준해:\d{4}/.test(v)) v = v.replace(/((?:^|;)기준해:)\d{4}/, '$1' + Y); return { ...r, value: v, asOf: day }; });
  }
  function rows1(rows, m) {
    if (m.alt) { const a = m.alt; rows = rows.filter(r => a[r.key] !== null || !(r.key in a)).map(r => a[r.key] ? { ...r, value: addText(a[r.key]) } : r); }
    if (!Object.keys(m.set).length && !m.off.length) return rows; const it = sheetItems(rows).items, by = Object.fromEntries(it.map(i => [i.id, i])), set = {}, del = new Set(), rowDel = new Set();
    for (const id of m.off) { const i = by[id]; if (!i || !i.rm) continue; if (i.rm === 'zero') set[i.f[0].k] = 0; else if (Array.isArray(i.rm)) set[i.f[0].k] = i.rm[1]; else if (i.rm === 'row') rowDel.add(id.split('|')[0]); else for (const k of [...i.f.map(f => f.k), ...(i.with || [])]) del.add(k.replace(/#y$/, '')); }
    const known = new Set(it.flatMap(i => i.f.map(f => f.k))); for (const [k, v] of Object.entries(m.set)) if (known.has(k) && !(k in set)) set[k] = v;
    return rows.filter(r => !(r.key && (rowDel.has(r.key) || del.has(r.key)))).map(r => {
      const mine = Object.keys(set).filter(k => k.split(/[|#]/)[0] === r.key), gone = [...del].filter(k => k.split('|')[0] === r.key); if (!r.key || (!mine.length && !gone.length)) return r;
      if (r.key in set) return { ...r, value: String(set[r.key]) };
      let l = parts(r.value).filter(([a]) => !gone.includes(`${r.key}|${a}`)); const seen = new Set();
      l = l.map(([a, b]) => { const k = `${r.key}|${a}`, v = k in set ? String(set[k]) : b, y = set[k + '#y']; const n = /^이름(\d{4})$/.exec(a); if (n) return [`이름${set[`${r.key}|${n[1]}#y`] || n[1]}`, gone.includes(`${r.key}|${n[1]}`) ? '' : b]; return [y ? String(y) : a, v]; }).filter(x => x[1] !== '');
      for (const k of mine) { const a = k.split('|')[1]; if (/#y$/.test(a) || parts(r.value).some(([x]) => x === a)) continue; l.push([a, String(set[k])]); }
      // 같은 해로 옮겨 겹치면 더함
      const out = []; for (const [a, b] of l) { if (/^\d{4}$/.test(a) && seen.has(a)) { const o = out.find(x => x[0] === a); o[1] = String(num(o[1]) + num(b)); } else if (/^이름/.test(a) && seen.has(a)) { const o = out.find(x => x[0] === a); if (o[1] !== b) o[1] = `${o[1]}·${b}`.slice(0, 14); } else { seen.add(a); out.push([a, b]); } }
      return { ...r, value: out.map(x => x.join(':')).join(';') };
    });
  }

  // ---------- 눌러서 넣은 사람: 답 → 숫자 한 줄씩 ----------
  function ownItems(a, B, Y) {
    const L = [], g = B.guess, est = new Set(B.est.map(e => e.k)), soft = (k) => (a.soft || []).includes(k), done = a.job === 'done', two = a.spouse && a.spouse !== 'none', p = B.profile;
    const I = (id, gr, name, f, rm, o) => L.push({ id, g: gr, name, f, rm: rm || null, src: 'me', ...(o || {}) }), guess = (k) => est.has(k) && { src: 'est', how: (B.est.find(e => e.k === k) || {}).how || '' };
    const A = p.assume, f1 = A.dropAfterRetireFactor ?? 1 - A.dropAfterRetire, f2 = A.dropAfter75Factor ?? 1 - A.dropAfter75;
    I('living', 'living', '한 달 생활비', [F('living', 'mon', a.living, '', 1e5)], null, { ...guess('living'), pick: 'living' });
    if (a.endPay && a.endUntil) I('endPay', 'living', '언젠가 끝나는 돈', [F('endPay', 'mon', a.endPay, '한 달에 얼마'), F('endUntil', 'year', a.endUntil, '언제까지', Y, 2100)], 'off', { with: ['endUntil'] });
    if (a.rentPay) I('rentPay', 'living', '다달이 내는 월세', [F('rentPay', 'mon', a.rentPay)], 'off');
    for (const b of a.big || []) if (b.amt && b.y >= Y) I('big.' + b.k, 'big', b.k === 'buy' && OP.buyOf(a, Y) ? '살 집' : OP.BIG[b.k].name, [F(`big.${b.k}.amt`, 'won', b.amt, b.k === 'buy' && OP.buyOf(a, Y) ? '집값' : '얼마'), F(`big.${b.k}.y`, 'year', b.y, '몇 년에', Y, 2100), ...(b.k === 'buy' && OP.buyOf(a, Y) && b.ln ? [F('big.buy.ln', 'won', b.ln, '이 가운데 대출'), F('big.buy.lp', 'mon', b.lp ?? Math.round(b.ln * NUM.n('AS_ES_LOAN') / 12), '대출로 다달이 내는 돈')] : [])], 'off');
    if (!done) { I('pay', 'work', a.job === 'self' ? '한 달 버는 돈' : '한 달 월급', [F('pay', 'mon', a.pay, '세금 떼고 한 달에')], null, guess('pay')); I('quit', 'work', '그만두는 나이', [F('quit', 'age', g.quit, '', Math.max(40, g.age), 80)], a.quit !== null ? 'est' : null, { ...guess('quit'), pick: 'quit' }); }
    if (a.spousePay) I('spousePay', 'work', '배우자 한 달 월급', [F('spousePay', 'mon', a.spousePay, '세금 떼고 한 달에')], 'off');
    if (a.spouse === 'work') I('spouseUntil', 'work', '배우자가 일하는 마지막 해', [F('spouseUntil', 'year', p.spouseInsuredUntil, '', Y, 2100)], a.spouseUntil ? 'est' : null, { ...(a.spouseUntil ? {} : { src: 'est', how: `배우자가 ${NUM.n('AS_SP_UNTIL')}세가 되는 해까지 다니는 것으로 봤어요` }), pick: 'spouse' });
    if (a.job === 'work') I('sev', 'sev', '퇴직금', [F('sev', 'won', a.sev ?? g.sev)], a.sev !== null ? 'est' : null, guess('sev'));
    if (a.job === 'work' && a.sev > 0 && (est.has('sevTen') || a.sevTen !== undefined)) I('sevTen', 'sev', '지금 회사에 다닌 햇수(퇴직금 세금)', [F('sevTen', 'n', a.sevTen ?? Math.max(0, Y - g.sevJoin), '', 0, 60)], a.sevTen !== undefined ? 'est' : null, guess('sevTen'));
    if (a.ten !== null && a.sev === null) I('ten', 'sev', '지금 회사에 다닌 햇수', [F('ten', 'n', a.ten, '', 0, 60)]);
    if (a.spouse === 'work' && p.retire.sp) I('spSev', 'sev', '배우자 퇴직금', [F('spSev', 'won', p.retire.sp.amount)], a.spQ === 'won' ? 'est' : null, guess('spSev'));
    if (a.np !== null || est.has('np')) I('np', 'pen', '국민연금 한 달 금액', [F('np', 'mon', a.np ?? g.np)], a.np !== null ? 'est' : null, guess('np'));
    if (a.worked !== null && a.np === null) I('worked', 'pen', '지금까지 일한 햇수', [F('worked', 'n', a.worked, '', 0, 65)]);
    if (two && p.spouseNp) I('spNp', 'pen', '배우자 국민연금', [F('spNp', 'mon', p.spouseNp.monthly)], a.spNp !== null ? 'est' : null, guess('spNp'));
    const oc = p.occ || {}; if (oc.me && oc.me.monthly) I('gov', 'pen', OCC.PEN[oc.me.kind], [F('gov', 'mon', oc.me.monthly, '한 달에 얼마')], a.gov ? 'est' : null, guess('gov')); if (oc.sp && oc.sp.monthly) I('spGov', 'pen', '배우자 ' + OCC.PEN[oc.sp.kind], [F('spGov', 'mon', oc.sp.monthly, '한 달에 얼마')], a.spGov ? 'est' : null, guess('spGov'));
    if (a.pv) I('pv', 'pen', '연금보험', [F('pv', 'mon', a.pv, '한 달에 얼마'), F('pvFrom', 'year', a.pvFrom ?? a.by + 65, '언제부터', 1980, 2100), a.pvYears ? F('pvYears', 'n', a.pvYears, '몇 년 동안', 1, 60) : null].filter(Boolean), 'off', { with: ['pvFrom', 'pvYears'] });
    if (a.ps || a.ps === 0 && !a.mixed && !soft('ps')) I('ps', 'acct', '연금통장에 든 돈', [F('ps', 'won', a.ps)], 'zero', { ...guess('ps'), pick: 'psBal' }); if (a.spPs) I('spPs', 'acct', '배우자 연금통장', [F('spPs', 'won', a.spPs)], 'off');
    I('assets', 'save', a.mixed && !a.ps ? '모은 돈(연금통장까지)' : '모아 둔 돈', [F('assets', 'won', a.assets)], null, guess('assets'));
    if (a.home) I('home', 'home', '사는 집의 값', [F('home', 'won', a.home, '', 5e7), ...(a.homeSh ? [F('homeSh', 'n', a.homeSh, '내 몫(%)', 1, 99)] : [])], 'off');
    if (a.home && (a.homeCost !== undefined || est.has('homeCost'))) I('homeCost', 'home', '사는 집을 산 값', [F('homeCost', 'won', a.homeCost ?? p.homeNow.cost), F('homeBuy', 'year', p.homeNow.since, '산 해', 1950, Y)], a.homeCost !== undefined ? 'est' : null, { ...guess('homeCost'), with: ['homeBuy'] });
    if (a.depOut) I('depOut', 'home', OP.depName(a), [F('depOut', 'won', a.depOut, '낸 돈'), ...(a.depCutY ? [F('depCutY', 'year', a.depCutY, '줄이는 해', Y, 2100), F('depTo', 'won', a.depTo || 0, '줄인 뒤')] : [])], 'off', { pick: 'deposit' });
    const nm = OP.namesOf(a.props || []); (a.props || []).forEach((x, i) => I('props.' + i, 'home', nm[i], [['v', 'won', '지금 값'], ['dep', 'won', '받은 보증금'], ['rent', 'mon', '받는 월세'], ['loan', 'won', '대출'], ['lp', 'mon', '대출로 다달이 내는 돈'], ['cost', 'won', '산 값'], ['buy', 'year', '산 해', 1950], ['off', 'won', '공시가격'], ['move', 'year', '들어가 사는 해', Y], ['sell', 'year', '파는 해', Y], ['sh', 'n', '내 몫(%)', 1, 99]].filter(([k]) => x[k] !== undefined && x[k] !== null).map(([k, t, l, lo, hi]) => F(`props.${i}.${k}`, t, x[k], l, lo, hi ?? (t === 'year' ? 2100 : undefined))), 'off'));
    if (a.ot) I('ot', 'home', '살지 않는 집·땅·상가', [F('ot', 'won', a.ot, '지금 값'), ...(a.otRent ? [F('otRent', 'mon', a.otRent, '받는 월세')] : []), ...(a.otSell ? [F('otSell', 'year', a.otSell, '파는 해', Y, 2100)] : [])], 'off', { with: ['otRent', 'otSell'] });
    I('by', 'me', '태어난 해', [F('by', 'year', a.by, '', 1936, 2010)]); if (two) I('spBy', 'me', '배우자가 태어난 해', [F('spBy', 'year', a.spBy ?? a.by, '', 1920, 2010)], a.spBy !== null ? 'est' : null, guess('spBy'));
    I('infl', 'asm', '물가가 해마다 오르는 비율', [F('infl', 'pct', A.inflation, '', 0, 0.1)], null, { src: 'asm', go: 'infl', pick: 'infl' }); I('asm.ret', 'asm', '모은 돈이 해마다 불어나는 비율', [F('asm.ret', 'pct', A.returnRate, '', 0, 0.15)], null, { src: 'asm', pick: 'ret', fine: true });
    if (!done) I('asm.f1', 'asm', '그만둔 뒤 생활비(지금의 몇 %)', [F('asm.f1', 'pct', f1, '', 0.1, 3)], null, { src: 'asm', pick: 'spend', mon: a.living }); I('asm.f2', 'asm', '75세부터 생활비(지금의 몇 %)', [F('asm.f2', 'pct', f2, '', 0.1, 3)], null, { src: 'asm', pick: 'spend', mon: a.living });
    return { items: L, rest: [] };
  }
  function ownAns(a0, m) {
    const a = clone(a0), ks = Object.keys(m.set); if (!ks.length && !m.off.length) return a0; a.soft = [...(a.soft || [])];
    for (const k of ks) { const v = m.set[k], q = k.split('.'); if (q[0] === 'asm') continue;
      if (q[0] === 'big') { const b = (a.big || []).find(x => x.k === q[1]); if (b && ['amt', 'y', 'ln', 'lp'].includes(q[2])) b[q[2]] = v; continue; } if (q[0] === 'props') { const x = (a.props || [])[Number(q[1])]; if (x && q[2]) x[q[2]] = v; continue; }
      if (!has(OP.START, k)) continue; a[k] = v; a.soft = a.soft.filter(x => x !== k); if (k === 'living') a.left = null; if (k === 'ps') a.mixed = null; if (k === 'spSev') a.spQ = 'won'; }
    const cut = [], W = { endPay: ['endUntil'], pv: ['pvFrom', 'pvYears'], ot: ['otRent', 'otSell'] };
    for (const id of m.off) { const q = id.split('.'); if (q[0] === 'big' && q[1]) a.big = (a.big || []).filter(x => x.k !== q[1]); else if (q[0] === 'props') cut.push(Number(q[1])); else if (id === 'ps') { a.ps = 0; a.soft = a.soft.filter(x => x !== 'ps'); } else if (id === 'home') a.home = 0; else if (id === 'spSev') { a.spQ = null; a.spSev = null; } else if (has(OP.START, id) && !OP.NEED.includes(id)) for (const k of [id, ...(W[id] || [])]) a[k] = null; }
    if (cut.length) a.props = a.props.filter((x, i) => !cut.includes(i)); return OP.clean(a) || a0;
  }
  function ownAsm(p, m) { const s = m.set, A = {}; if ('asm.ret' in s) A.returnRate = s['asm.ret']; if ('asm.f1' in s) A.dropAfterRetireFactor = s['asm.f1']; if ('asm.f2' in s) A.dropAfter75Factor = s['asm.f2']; return Object.keys(A).length ? { ...p, assume: { ...p.assume, ...A } } : p; }
  // 가짜 숫자로 구경하는 사람: 보기만
  function sampleItems(p) {
    const L = [], I = (id, g, name, t, v) => { if (v) L.push({ id, g, name, f: [F(id, t, v)], rm: null, src: 'fake', view: true }); }, y0 = Object.keys(p.wageNet || {})[0], A = p.assume;
    I('living', 'living', '한 달 생활비', 'mon', p.livingAnnual / 12); (p.big || []).forEach((b, i) => L.push({ id: 'big.' + i, g: 'big', name: '큰돈 나갈 일' + (p.big.length > 1 ? ` ${i + 1}` : ''), f: [F('b', 'won', b.amount, '얼마'), F('y', 'year', b.year, '몇 년에')], rm: null, src: 'fake', view: true }));
    I('pay', 'work', '한 해 월급', 'yr', y0 && p.wageNet[y0]); I('sev', 'sev', '그만둘 때 받는 퇴직금', 'won', p.retire.final.amount); if (p.retire.mid) I('mid', 'sev', '미리 받는 퇴직금', 'won', p.retire.mid.amount); I('np', 'pen', '국민연금 한 달 금액', 'mon', p.np.monthlyAtStart); if (p.legacy) I('leg', 'pen', '옛 개인연금', 'yr', p.legacy.segments[0].annual);
    I('ps', 'acct', '연금통장에 든 돈', 'won', (p.accounts || []).reduce((s, a) => s + a.balance, 0)); I('assets', 'save', '모아 둔 돈', 'won', p.assets); if (p.homeNow) I('home', 'home', '사는 집의 값', 'won', p.homeNow.price); if (p.housing) I('hp', 'home', '주택연금', 'mon', p.housing.monthly); I('by', 'me', '태어난 날', 'date', p.birth); I('infl', 'asm', '물가가 해마다 오르는 비율', 'pct', A.inflation); I('ret', 'asm', '모은 돈이 해마다 불어나는 비율', 'pct', A.returnRate); return { items: L, rest: [] };
  }

  // ---------- 더한 돈 → 계산 입력 ----------
  const label = (x) => x.k === 'care' ? x.who === 'mine' || x.who === 'his' ? `부모님 간병비(${WHO[x.who]})` : `${x.who === 'me' ? '내' : '배우자'} 간병비` : KIND[x.k].own ? x.name : KIND[x.k].name;
  function plus(p0, m, Y) {
    const on = (m && m.add || []).filter(x => x.on !== false); if (!on.length) return p0; const p = clone(p0), flows = [], infl = (p.assume && p.assume.inflation) || 0, Y0 = (x) => x.base || Y;
    for (const x of on.filter(x => x.t === 'wage').sort((a, b) => a.from - b.from)) { let hit = false; for (const y of Object.keys(p.wageNet || {})) if (Number(y) >= x.from) { p.wageNet[y] = Math.round(x.amt * 12 * (x.idx ? Math.pow(1 + infl, Number(y) - Y0(x)) : 1)); hit = true; } if (hit && p.wageRaw) { delete p.wageRaw; if (p.future && p.future.wage === 'peak') p.future = { ...p.future, wage: 'avg' }; } if (hit) p.wageSet = true; }
    for (const x of on) {
      if (x.t === 'save') { if (x.acc === 'cash') p.assets += x.amt; else { p.accounts = p.accounts || []; const is = (z) => x.acc === 'irp' ? z.id === 'irp' : z.id === 'ps' || z.id === 'nh', z = p.accounts.find(is); if (z) z.balance += x.amt; else { const by = Number(String(p.birth).slice(0, 4)), R = Number(p.retire.final.date.slice(0, 4)); p.accounts.push({ id: x.acc, name: x.acc === 'irp' ? 'IRP' : '연금저축', balance: x.amt, nonCredited: 0, startYear: Math.max(R + 1, by + n('PEN_OPEN_AGE'), Y), years: x.acc === 'irp' ? n('RG_IRP_YEARS') : n('RG_PS_YEARS') }); } } continue; }
      if (x.t === 'wage') continue; const mon = x.t === 'mon' || x.t === 'in';
      flows.push({ in: x.t === 'in' || x.t === 'in1', name: label(x), k: x.k, from: x.from, to: x.t === 'once' || x.t === 'in1' ? x.from : x.to, step: x.step || 1, amount: mon ? x.amt * 12 : x.amt, mon, ...(x.y2 ? { y2: x.y2, amount2: x.amt2 * 12 } : {}), base: x.idx ? Y0(x) : null });
    }
    if (flows.length) p.flows = [...(p.flows || []), ...flows]; return p;
  }
  // 그해에 오가는 금액. part: 첫해의 남은 몫(다달이 오가는 돈만 줄임)
  function flowAt(f, year, infl, part) { if (year < f.from || (f.to !== null && year > f.to) || (year - f.from) % f.step) return 0; const a = f.y2 && year >= f.y2 ? f.amount2 : f.amount; return Math.round(a * (f.base ? Math.pow(1 + infl, year - f.base) : 1) * (f.mon ? part : 1)); }

  // 이미 있는 돈과 겹치는지. ctx: {picks, ans, profile}
  function overlap(m, x, ctx) {
    const same = [...(m.add || []), ...((ctx && ctx.kept) || [])].filter(y => y.id !== x.id && y.on !== false && y.k === x.k && (y.who || '') === (x.who || '') && (!KIND[x.k].own || y.name === x.name)), c = ctx || {}, P = c.profile || {}, big = (P.big || []).filter(b => !b.house && b.year === x.from);
    if (x.k !== 'one' && x.k !== 'wage' && same.length) return `「${label(x)}」라는 돈을 이미 ${same.length > 1 ? `${same.length}번 ` : ''}넣었어요. 같은 돈이면 두 번 세게 돼요.`; if (x.k === 'one' && same.some(y => y.from === x.from)) return `${x.from}년에 「${label(x)}」라는 돈을 이미 넣었어요. 같은 돈이면 두 번 세게 돼요.`;
    if (x.k === 'care' && c.picks && c.picks.care) return '「내 상황 바꾸기」에서 켠 간병비가 이미 들어 있어요. 같은 돈이면 그쪽을 꺼 주세요.';
    if ((x.k === 'kid' || x.k === 'etc') && c.ans && c.ans.endPay) return '「언젠가 끝나는 돈」이 이미 있어요. 그 안에 든 돈이면 두 번 세게 돼요.';
    if (['one', 'etc', 'car', 'fix', 'trip'].includes(x.k) && x.t !== 'mon' && big.length) return `${x.from}년에 크게 나갈 돈이 이미 있어요. 같은 돈이면 두 번 세게 돼요.`; if (x.k === 'trip' && (P.big || []).some(b => b.name === '여행')) return '몇 해마다 나가는 돈이 이미 있어요. 같은 돈이면 두 번 세게 돼요.'; return '';
  }
  // 이상한 값: 앞 값과 열 배 넘게 다르거나, 끝이 처음보다 앞서거나
  function odd(it, v) { for (const f of it.f) { const a = f.v, b = v[f.k]; if (b === undefined || typeof b !== 'number' || !['won', 'mon', 'yr'].includes(f.t)) continue; if (a > 0 && b >= a * 8) return '지금보다 여덟 배 넘게 커요. 0을 하나 더 누르지 않았나요?'; if (a >= 1e5 && b > 0 && b <= a / 8) return '지금의 8분의 1보다 작아요. 0을 하나 빠뜨리지 않았나요?'; } return ''; }
  // 얼마나 결론을 바꾸는지 볼 때 넣어 볼 다른 값들: [칸, 값, 말]
  function probes(it) { const f = it.f[0], v = f.v; if (it.view || it.go || typeof v !== 'number') return []; const c = (x) => Math.max(f.lo, Math.min(f.hi, x)); if (['won', 'mon', 'yr'].includes(f.t)) return v ? [[f.k, c(Math.round(v * 1.2)), '20% 늘면'], [f.k, c(Math.round(v * 0.8)), '20% 줄면']] : []; if (f.t === 'pct') { const d = it.fine ? 0.01 : 0.1; return [[f.k, c(v + d), it.fine ? '1%p 높으면' : '10%p 늘면'], [f.k, c(v - d), it.fine ? '1%p 낮으면' : '10%p 줄면']]; } if (['year', 'age'].includes(f.t) && it.id !== 'by') return [[f.k, c(v + 2), '2년 늦으면'], [f.k, c(v - 2), '2년 빠르면']]; return []; }
  // ---------- 저장: 더한 돈 ↔ 시트 한 줄의 글 ----------
  // 시트에는 사람이 읽는 말로 적음. 예: 종류:간병비;누구:배우자 부모님;꼴:다달이;금액:720000;부터:2030;까지:2031;물가:2026(그해 돈으로 적은 금액이고 물가만큼 오름)
  const SHAPE = { mon: '다달이', once: '한 번', every: '몇 해마다', in: '다달이 받음', in1: '한 번 받음', wage: '새 월급', save: '모은 돈' };
  const back = (o, v) => Object.keys(o).find(k => (o[k].name || o[k]) === v);
  function addText(x) { const p = [['종류', KIND[x.k].name], x.who && ['누구', WHO[x.who]], x.name && ['이름', x.name], ['꼴', SHAPE[x.t]], ['금액', x.amt], x.acc && ['통장', ACC[x.acc]], x.from && ['부터', x.from], x.to && ['까지', x.to], x.step && ['몇해', x.step], x.y2 && ['바뀌는해', x.y2], x.y2 && ['바뀐금액', x.amt2], x.idx && ['물가', x.base || 1], x.est && ['어림', CARE[x.est]]].filter(Boolean); return p.map(q => q.join(':')).join(';'); }
  function addOf(v) { const o = Object.fromEntries(parts(v)), N = (k) => o[k] === undefined ? undefined : num(o[k]), k = back(KIND, o['종류']); if (!k) return null; return cleanAdd({ id: 1, k, t: back(SHAPE, o['꼴']) || KIND[k].t[0], who: back(WHO, o['누구']), name: o['이름'], amt: N('금액'), acc: back(ACC, o['통장']), from: N('부터'), to: N('까지') ?? null, step: N('몇해'), y2: N('바뀌는해'), amt2: N('바뀐금액'), idx: !!N('물가'), base: N('물가') > 1 ? N('물가') : undefined, est: back(CARE, o['어림']) }); }
  // 시트에 저장된 더한 돈: [{sid: 앱 키, x}]
  const kept = (rows) => (rows || []).filter(r => /^add_\d{1,4}$/.test(r.key || '') && r.value).map(r => ({ sid: r.key, x: addOf(r.value), asOf: SP.dateOf(r.asOf) })).filter(z => z.x);
  function withKept(p, rows, Y) { const l = kept(rows); return l.length ? plus(p, { add: l.map(z => z.x.idx && !z.x.base ? { ...z.x, base: z.asOf ? Number(z.asOf.slice(0, 4)) : Y } : z.x) }, Y) : p; }

  // 바꿔 본 것 → 시트에 적을 줄들. day: 오늘(YYYY-MM-DD)
  const norm = (v) => String(v ?? '').replace(/,/g, '').trim();
  function commit(rows, m, day) {
    const to = sheetRows(rows, m, day), now = Object.fromEntries(to.filter(r => r.key).map(r => [r.key, r])), Y = Number(day.slice(0, 4)), c = { set: {}, was: {}, keep: [], name: {} };
    for (const r of rows) { if (!r.key || r.key in c.set) continue; const v = now[r.key] ? now[r.key].value : ''; if (norm(v) === norm(r.value)) continue; c.set[r.key] = String(v); c.was[r.key] = String(r.value ?? ''); if (r.key in DATED && !(DATED[r.key] in m.set)) c.keep.push(r.key); }
    let n = Math.max(0, ...rows.map(r => Number((/^add_(\d+)$/.exec(r.key || '') || [])[1] || 0)));
    for (const x of m.add) if (x.on !== false) { const k = 'add_' + ++n; c.set[k] = addText(x.idx ? { ...x, base: x.base || Y } : x); c.was[k] = null; c.name[k] = label(x); } return c;
  }
  // 저장하고 나면 시트에서 올 줄(미리 셈할 때)
  function after(rows, c, day) { const l = rows.map(r => r.key in c.set ? { ...r, value: c.set[r.key], asOf: c.keep.includes(r.key) ? r.asOf : day } : r); for (const k of Object.keys(c.set)) if (c.was[k] === null) l.push({ key: k, value: c.set[k], asOf: day, state: '' }); return l; }

  // ---------- 되돌리기: 고친 기록의 묶음 하나, 또는 그때까지 모두 ----------
  const map = (v) => new Map(parts(v)), plain = (v) => !parts(v).length;
  // 그 뒤에 같은 줄의 다른 칸을 고쳤으면 그 칸은 두고 이 칸만 돌림. 같은 칸을 또 고쳤으면 null
  function turn(cur, from, to) {
    if (norm(cur) === norm(from)) return String(to ?? ''); if (!cur || plain(cur) || plain(from) && from || plain(to) && to) return null;
    const c = map(cur), f = map(from), t = map(to); for (const k of new Set([...f.keys(), ...t.keys()])) { if (norm(f.get(k)) === norm(t.get(k))) continue; if (norm(c.get(k)) !== norm(f.get(k))) return null; if (t.has(k)) c.set(k, t.get(k)); else c.delete(k); } return [...c].map(x => x.join(':')).join(';');
  }
  // log: 새것부터 [{id, undone, lines: [{key, old, val}]}]. mode: one 이것만, all 이때로 모두, again 다시 넣기
  function goBack(rows, log, id, mode) {
    const i = log.findIndex(b => b.id === id); if (i < 0) return null; const L = mode === 'all' ? log.slice(0, i + 1).filter(b => !b.undone) : [log[i]], cur = Object.fromEntries(rows.filter(r => r.key).map(r => [r.key, String(r.value ?? '')])), now = { ...cur }, stuck = [];
    for (const b of L) for (const l of b.lines) { if (!(l.key in now)) { stuck.push(l.key); continue; } const v = mode === 'again' ? turn(now[l.key], l.old, l.val) : turn(now[l.key], l.val, l.old); if (v === null) stuck.push(l.key); else now[l.key] = v; }
    const c = { ids: L.map(b => b.id), again: mode === 'again', set: {}, was: {}, keep: [], name: {}, stuck: [...new Set(stuck)] }; for (const k of Object.keys(now)) if (norm(now[k]) !== norm(cur[k])) { c.set[k] = now[k]; c.was[k] = cur[k]; if (k in DATED) c.keep.push(k); } return c;
  }
  // 줄 하나가 무엇에서 무엇으로 바뀌었는지: [{name, a: 앞의 칸들, b: 뒤의 칸들}]. 빠졌으면 b가 null, 새로 생겼으면 a가 null
  function diff(key, old, val) {
    if (/^add_/.test(key)) { const a = addOf(old), b = addOf(val); return a || b ? [{ name: label(b || a), x: true, a, b }] : []; }
    const it = (v) => v === '' || v === null || v === undefined ? [] : sheetItems([{ key, value: v }]).items, A = it(old), B = it(val), eq = (p, q) => JSON.stringify(p.f.map(f => [f.k, f.v])) === JSON.stringify(q.f.map(f => [f.k, f.v]));
    let a = A.filter(p => !B.some(q => q.id === p.id && eq(p, q))), b = B.filter(q => !A.some(p => p.id === q.id && eq(p, q))); const out = [];
    for (const p of a) { const q = b.find(z => z.id === p.id) || (/#y$/.test((p.f[1] || {}).k || '') ? b.find(z => /#y$/.test((z.f[1] || {}).k || '') && !A.some(w => w.id === z.id)) : null); if (q) b = b.filter(z => z !== q); out.push({ name: p.name, a: p, b: q || null }); }
    return [...out, ...b.map(q => ({ name: q.name, a: null, b: q }))];
  }

  // ---------- 시트가 없는 폰: 저장한 것과 고친 기록 ----------
  // keep: 답(tp_own)에 칸이 없는 것만 따로 둠 {v, set: 앞날 가정, add: [더한 돈]}
  function cleanKeep(o) { const c = clean({ set: o && o.set, add: o && o.add }), r = { v: 1, set: {}, add: c.add }; for (const k of ['asm.ret', 'asm.f1', 'asm.f2']) if (typeof c.set[k] === 'number') r.set[k] = c.set[k]; return r; }
  const keptOwn = (kp) => ((kp && kp.add) || []).map(x => ({ sid: 'k' + x.id, x }));
  const noKeep = (k) => !k || !k.add.length && !Object.keys(k.set).length;
  function putKeep(p, kp, m, Y) { if (noKeep(kp)) return p; const alt = (m && m.alt) || {}, l = kp.add.map(x => { const s = 'k' + x.id; return s in alt ? alt[s] : x; }).filter(Boolean); return plus(ownAsm(p, { set: kp.set }), { add: l }, Y); }
  // 바꿔 본 것 → 새 답과 새 keep
  function commitOwn(s, m, day) {
    const Y = Number(day.slice(0, 4)), a = ownAns(s.a, m), k = cleanKeep(s.keep), alt = m.alt || {}; for (const q of Object.keys(m.set)) if (/^asm\./.test(q)) k.set[q] = m.set[q];
    k.add = k.add.map(x => { const i = 'k' + x.id; return i in alt ? alt[i] && { ...alt[i], id: x.id } : x; }).filter(Boolean); let n = Math.max(0, ...k.add.map(x => x.id)); for (const x of m.add) if (x.on !== false) k.add.push({ ...x, id: ++n, ...(x.idx ? { base: x.base || Y } : {}) });
    return { a, at: ['assets', 'ps'].some(q => q in m.set) || m.off.includes('ps') ? day : s.at, keep: k };
  }
  function flat(s) { const o = { '@at': s.at }; for (const k of Object.keys(s.a)) if (k !== 'big' && k !== 'soft') o[k] = s.a[k]; for (const b of s.a.big || []) o['big.' + b.k] = b; o['@big'] = s.a.big === null ? null : 1; o['@soft'] = s.a.soft || []; const k = cleanKeep(s.keep); for (const q of Object.keys(k.set)) o[q] = k.set[q]; for (const x of k.add) o['keep.' + x.id] = x; return o; }
  function unflat(o) { const a = {}, k = { set: {}, add: [] }, big = []; for (const q of Object.keys(o)) { const v = o[q]; if (v === undefined) continue; if (q[0] === '@') continue; if (/^big\./.test(q)) big.push(v); else if (/^asm\./.test(q)) k.set[q] = v; else if (/^keep\./.test(q)) k.add.push(v); else a[q] = v; } a.big = big.length ? big : o['@big'] === null ? null : []; a.soft = o['@soft'] || []; return { a: OP.clean(a), at: o['@at'], keep: cleanKeep(k) }; }
  const J = (v) => v === undefined ? '' : JSON.stringify(v);
  function ownDiff(s0, s1) { const a = flat(s0), b = flat(s1), d = {}; for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) if (J(a[k]) !== J(b[k])) d[k] = [a[k] === undefined ? null : a[k], b[k] === undefined ? null : b[k], a[k] === undefined, b[k] === undefined]; return Object.keys(d).some(k => k[0] !== '@') ? d : null; }
  // log: 새것부터 [{id, at, undone, d}]
  function ownBack(s, log, id, mode) {
    const i = log.findIndex(b => b.id === id); if (i < 0) return null; const L = mode === 'all' ? log.slice(0, i + 1).filter(b => !b.undone) : [log[i]], o = flat(s), stuck = [];
    for (const b of L) for (const k of Object.keys(b.d)) { const [x, y, nx, ny] = b.d[k], [f, t, nf, nt] = mode === 'again' ? [x, y, nx, ny] : [y, x, ny, nx]; if (J(o[k]) !== J(nf ? undefined : f)) { if (k[0] !== '@') stuck.push(k); continue; } if (nt) delete o[k]; else o[k] = t; }
    const n = unflat(o); return n.a ? { s: n, ids: L.map(b => b.id), stuck: [...new Set(stuck)] } : null;
  }
  const cleanLog = (l) => (Array.isArray(l) ? l : []).filter(b => b && Number.isInteger(b.id) && typeof b.at === 'string' && b.d && typeof b.d === 'object').slice(0, 40);

  return { SHAPE, addText, addOf, kept, withKept, commit, after, turn, goBack, diff, cleanKeep, keptOwn, noKeep, putKeep, commitOwn, ownDiff, ownBack, cleanLog, GROUP, CARD, KIND, WHO, CARE, ACC, estCare, clean, cleanAdd, nameClean, empty, sheetItems, sheetRows, ownItems, ownAns, ownAsm, sampleItems, label, plus, flowAt, overlap, odd, probes };
});
