/* 세금·연금 미리 준비 앱 — 「모든 숫자」: 셈에 들어간 숫자를 한 줄씩 꺼내 놓고, 바꿔 보고, 빼 보고, 빠진 돈을 더함 (26.12.27, 판 2.0.4)
 * 화면은 all-ui.js. 여기는 셈만 한다. 넣은 숫자(시트나 tp_own)는 안 건드리고, 바꿔 본 것만 따로 둔다: {v, set: {칸: 값}, off: [뺀 줄], add: [더한 돈]}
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
  const GROUP = { living: ['생활비', '🍚'], big: ['크게 나갈 돈', '🎁'], work: ['월급과 그만두는 때', '🛠️'], sev: ['퇴직금', '💼'], pen: ['국민연금과 다른 연금', '🪙'], acct: ['연금통장', '🏦'], save: ['모아 둔 돈', '🐖'], home: ['집과 땅', '🏠'], me: ['나와 배우자', '👤'], asm: ['앞날 가정', '🔮'] };
  const CARD = { living: ['living', 'big'], home: ['home'], work: ['work'], sev: ['sev'], acct: ['acct'], health: ['me', 'home'], np: ['pen'], basic: ['pen', 'home'], gift: ['save', 'home', 'big'] };   // 첫 화면 카드 → 펼쳐 둘 묶음

  // ---------- 더하는 돈: 틀은 다섯 가지뿐 ----------
  // mon 다달이 나감, once 한 번 나감, every 몇 해마다 나감, in 다달이 받음(in1 한 번 받음), save 모아 둔 돈, wage 월급이 바뀌는 해
  const KIND = {
    care: { name: '간병비', e: '🧓', t: ['mon'], who: true, say: '부모님, 나, 배우자를 돌보는 데 드는 돈' },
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
  const nameClean = (s) => typeof s === 'string' ? s.replace(/[<>&"'`\\\u0000-\u001f]/g, '').replace(/\s+/g, ' ').trim().slice(0, 14) : '';
  const yr = (v) => Number.isInteger(v) && v >= 1990 && v <= 2130 ? v : null, wonOk = (v, hi) => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= hi ? Math.round(v) : null;
  function cleanAdd(x) {
    if (!x || typeof x !== 'object' || !has(KIND, x.k)) return null; const K = KIND[x.k], t = K.t.includes(x.t) ? x.t : null, amt = wonOk(x.amt, ['mon', 'in', 'wage'].includes(t) ? MON : BAL), from = yr(x.from); if (!t || !amt || (t !== 'save' && !from)) return null;
    const r = { id: Number.isInteger(x.id) && x.id > 0 && x.id < 1e6 ? x.id : 1, k: x.k, t, amt }; if (t !== 'save') r.from = from;
    if (K.who) { if (!has(WHO, x.who)) return null; r.who = x.who; } if (K.own) { r.name = nameClean(x.name); if (!r.name) r.name = K.name; }
    if (['mon', 'every', 'in'].includes(t)) { r.to = x.to === null || x.to === undefined ? null : yr(x.to); if (x.to && !r.to || r.to && r.to < from) return null; }
    if (['mon', 'in'].includes(t) && yr(x.y2) && x.y2 > from && (!r.to || x.y2 <= r.to) && wonOk(x.amt2, MON) !== null) { r.y2 = x.y2; r.amt2 = Math.round(x.amt2); }
    if (t === 'every') { if (!Number.isInteger(x.step) || x.step < 1 || x.step > 40) return null; r.step = x.step; }
    if (t !== 'save') r.idx = x.idx === true; if (t === 'save') r.acc = has(ACC, x.acc) ? x.acc : 'cash'; if (has(CARE, x.est) && x.k === 'care') r.est = x.est; if (x.on === false) r.on = false; return r;
  }
  const valOk = (v) => typeof v === 'number' ? Number.isFinite(v) && Math.abs(v) <= BAL : typeof v === 'string' && /^\d{4}(-\d{2}(-\d{2})?)?$/.test(v), KEY = /^[\w가-힣.|#]{1,48}$/;
  function clean(o) {
    const r = { v: 1, set: {}, off: [], add: [] }; if (!o || typeof o !== 'object') return r;
    for (const k of Object.keys(o.set && typeof o.set === 'object' ? o.set : {}).slice(0, 200)) if (KEY.test(k) && k !== '__proto__' && valOk(o.set[k])) r.set[k] = o.set[k];
    if (Array.isArray(o.off)) r.off = [...new Set(o.off.filter(k => typeof k === 'string' && KEY.test(k)))].slice(0, 100);
    if (Array.isArray(o.add)) { const ids = new Set(); for (const x of o.add.slice(0, 40)) { const y = cleanAdd(x); if (!y) continue; while (ids.has(y.id)) y.id++; ids.add(y.id); r.add.push(y); } } return r;
  }
  const empty = (m) => !m || !(Object.keys(m.set).length || m.off.length || m.add.length);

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
    const bg = P('big'); ys(bg).forEach((y, i) => I('big|' + y, 'big', ys(bg).length > 1 ? `큰돈 나갈 일 ${i + 1}` : '큰돈 나갈 일', [F('big|' + y, 'won', num(bg[y]), '얼마'), F(`big|${y}#y`, 'year', Number(y), '몇 년에', 2020)], 'off'));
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
    I('living|은퇴후', 'asm', '그만둔 뒤 생활비를 쓰는 비율', [F('living|은퇴후', 'pct', W(lv, '은퇴후'))], 'est', { pick: 'spend' }); I('living|75세부터', 'asm', '75세부터 생활비를 쓰는 비율', [F('living|75세부터', 'pct', W(lv, '75세부터'))], 'est', { pick: 'spend' });
    // 폰까지 오지만 셈에 안 쓰는 줄
    const rest = (rows || []).filter(r => r.key && !used.has(r.key) && !/^app_/.test(r.key)).map(r => ({ id: r.key, name: r.name || IDLE[r.key] || '셈에 안 쓰는 줄', value: String(r.value ?? '') }));
    return { items: L, rest };
  }
  const IDLE = { wagepeak_start: '월급이 줄기 시작하는 날', wagepeak_rates: '월급이 줄어드는 비율(회사 규정)', hire_date: '회사에 들어간 날', link_tax_preview: '세금 미리보기 화면 주소' };

  // 바꾼 값을 시트 줄의 글에 다시 써 넣은 줄들(진짜 시트는 그대로)
  function sheetRows(rows, m) {
    if (!Object.keys(m.set).length && !m.off.length) return rows; const it = sheetItems(rows).items, by = Object.fromEntries(it.map(i => [i.id, i])), set = {}, del = new Set(), rowDel = new Set();
    for (const id of m.off) { const i = by[id]; if (!i || !i.rm) continue; if (i.rm === 'zero') set[i.f[0].k] = 0; else if (Array.isArray(i.rm)) set[i.f[0].k] = i.rm[1]; else if (i.rm === 'row') rowDel.add(id.split('|')[0]); else for (const k of [...i.f.map(f => f.k), ...(i.with || [])]) del.add(k.replace(/#y$/, '')); }
    const known = new Set(it.flatMap(i => i.f.map(f => f.k))); for (const [k, v] of Object.entries(m.set)) if (known.has(k) && !(k in set)) set[k] = v;
    return rows.filter(r => !(r.key && (rowDel.has(r.key) || del.has(r.key)))).map(r => {
      const mine = Object.keys(set).filter(k => k.split(/[|#]/)[0] === r.key), gone = [...del].filter(k => k.split('|')[0] === r.key); if (!r.key || (!mine.length && !gone.length)) return r;
      if (r.key in set) return { ...r, value: String(set[r.key]) };
      let l = parts(r.value).filter(([a]) => !gone.includes(`${r.key}|${a}`)); const seen = new Set();
      l = l.map(([a, b]) => { const k = `${r.key}|${a}`, v = k in set ? String(set[k]) : b, y = set[k + '#y']; return [y ? String(y) : a, v]; });
      for (const k of mine) { const a = k.split('|')[1]; if (/#y$/.test(a) || parts(r.value).some(([x]) => x === a)) continue; l.push([a, String(set[k])]); }
      // 같은 해로 옮겨 겹치면 더함
      const out = []; for (const [a, b] of l) { if (/^\d{4}$/.test(a) && seen.has(a)) { const o = out.find(x => x[0] === a); o[1] = String(num(o[1]) + num(b)); } else { seen.add(a); out.push([a, b]); } }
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
    for (const b of a.big || []) if (b.amt && b.y >= Y) I('big.' + b.k, 'big', OP.BIG[b.k].name, [F(`big.${b.k}.amt`, 'won', b.amt, '얼마'), F(`big.${b.k}.y`, 'year', b.y, '몇 년에', Y, 2100)], 'off');
    if (!done) { I('pay', 'work', a.job === 'self' ? '한 달 버는 돈' : '한 달 월급', [F('pay', 'mon', a.pay, '세금 떼고 한 달에')], null, guess('pay')); I('quit', 'work', '그만두는 나이', [F('quit', 'age', g.quit, '', Math.max(40, g.age), 80)], a.quit !== null ? 'est' : null, { ...guess('quit'), pick: 'quit' }); }
    if (a.spousePay) I('spousePay', 'work', '배우자 한 달 월급', [F('spousePay', 'mon', a.spousePay, '세금 떼고 한 달에')], 'off');
    if (a.spouse === 'work') I('spouseUntil', 'work', '배우자가 일하는 마지막 해', [F('spouseUntil', 'year', p.spouseInsuredUntil, '', Y, 2100)], a.spouseUntil ? 'est' : null, { ...(a.spouseUntil ? {} : { src: 'est', how: '배우자가 정년까지 다니는 것으로 봤어요' }), pick: 'spouse' });
    if (a.job === 'work') I('sev', 'sev', '퇴직금', [F('sev', 'won', a.sev ?? g.sev)], a.sev !== null ? 'est' : null, guess('sev'));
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
    if (a.depOut) I('depOut', 'home', OP.depName(a), [F('depOut', 'won', a.depOut, '낸 돈'), ...(a.depCutY ? [F('depCutY', 'year', a.depCutY, '줄이는 해', Y, 2100), F('depTo', 'won', a.depTo || 0, '줄인 뒤')] : [])], 'off', { pick: 'deposit' });
    const nm = OP.namesOf(a.props || []); (a.props || []).forEach((x, i) => I('props.' + i, 'home', nm[i], [['v', 'won', '지금 값'], ['dep', 'won', '받은 보증금'], ['rent', 'mon', '받는 월세'], ['loan', 'won', '대출'], ['cost', 'won', '산 값'], ['buy', 'year', '산 해', 1950], ['off', 'won', '공시가격'], ['move', 'year', '들어가 사는 해', Y], ['sell', 'year', '파는 해', Y], ['sh', 'n', '내 몫(%)', 1, 99]].filter(([k]) => x[k] !== undefined && x[k] !== null).map(([k, t, l, lo, hi]) => F(`props.${i}.${k}`, t, x[k], l, lo, hi ?? (t === 'year' ? 2100 : undefined))), 'off'));
    if (a.ot) I('ot', 'home', '살지 않는 집·땅·상가', [F('ot', 'won', a.ot, '지금 값'), ...(a.otRent ? [F('otRent', 'mon', a.otRent, '받는 월세')] : []), ...(a.otSell ? [F('otSell', 'year', a.otSell, '파는 해', Y, 2100)] : [])], 'off', { with: ['otRent', 'otSell'] });
    I('by', 'me', '태어난 해', [F('by', 'year', a.by, '', 1936, 2010)]); if (two) I('spBy', 'me', '배우자가 태어난 해', [F('spBy', 'year', a.spBy ?? a.by, '', 1920, 2010)], a.spBy !== null ? 'est' : null, guess('spBy'));
    I('infl', 'asm', '물가가 해마다 오르는 비율', [F('infl', 'pct', A.inflation, '', 0, 0.1)], null, { src: 'asm', go: 'infl', pick: 'infl' }); I('asm.ret', 'asm', '모은 돈이 해마다 불어나는 비율', [F('asm.ret', 'pct', A.returnRate, '', 0, 0.15)], null, { src: 'asm', pick: 'ret', fine: true });
    I('asm.f1', 'asm', '그만둔 뒤 생활비를 쓰는 비율', [F('asm.f1', 'pct', f1)], null, { src: 'asm', pick: 'spend' }); I('asm.f2', 'asm', '75세부터 생활비를 쓰는 비율', [F('asm.f2', 'pct', f2)], null, { src: 'asm', pick: 'spend' });
    return { items: L, rest: [] };
  }
  function ownAns(a0, m) {
    const a = clone(a0), ks = Object.keys(m.set); if (!ks.length && !m.off.length) return a0; a.soft = [...(a.soft || [])];
    for (const k of ks) { const v = m.set[k], q = k.split('.'); if (q[0] === 'asm') continue;
      if (q[0] === 'big') { const b = (a.big || []).find(x => x.k === q[1]); if (b && ['amt', 'y'].includes(q[2])) b[q[2]] = v; continue; } if (q[0] === 'props') { const x = (a.props || [])[Number(q[1])]; if (x && q[2]) x[q[2]] = v; continue; }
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
    const on = (m && m.add || []).filter(x => x.on !== false); if (!on.length) return p0; const p = clone(p0), flows = [], infl = (p.assume && p.assume.inflation) || 0;
    for (const x of on.filter(x => x.t === 'wage').sort((a, b) => a.from - b.from)) { let hit = false; for (const y of Object.keys(p.wageNet || {})) if (Number(y) >= x.from) { p.wageNet[y] = Math.round(x.amt * 12 * (x.idx ? Math.pow(1 + infl, Number(y) - Y) : 1)); hit = true; } if (hit && p.wageRaw) { delete p.wageRaw; if (p.future && p.future.wage === 'peak') p.future = { ...p.future, wage: 'avg' }; } if (hit) p.wageSet = true; }
    for (const x of on) {
      if (x.t === 'save') { if (x.acc === 'cash') p.assets += x.amt; else { p.accounts = p.accounts || []; const is = (z) => x.acc === 'irp' ? z.id === 'irp' : z.id === 'ps' || z.id === 'nh', z = p.accounts.find(is); if (z) z.balance += x.amt; else { const by = Number(String(p.birth).slice(0, 4)), R = Number(p.retire.final.date.slice(0, 4)); p.accounts.push({ id: x.acc, name: x.acc === 'irp' ? 'IRP' : '연금저축', balance: x.amt, nonCredited: 0, startYear: Math.max(R + 1, by + n('PEN_OPEN_AGE'), Y), years: x.acc === 'irp' ? n('RG_IRP_YEARS') : n('RG_PS_YEARS') }); } } continue; }
      if (x.t === 'wage') continue; const mon = x.t === 'mon' || x.t === 'in';
      flows.push({ in: x.t === 'in' || x.t === 'in1', name: label(x), k: x.k, from: x.from, to: x.t === 'once' || x.t === 'in1' ? x.from : x.to, step: x.step || 1, amount: mon ? x.amt * 12 : x.amt, mon, ...(x.y2 ? { y2: x.y2, amount2: x.amt2 * 12 } : {}), base: x.idx ? Y : null });
    }
    if (flows.length) p.flows = flows; return p;
  }
  // 그해에 오가는 금액. part: 첫해의 남은 몫(다달이 오가는 돈만 줄임)
  function flowAt(f, year, infl, part) { if (year < f.from || (f.to !== null && year > f.to) || (year - f.from) % f.step) return 0; const a = f.y2 && year >= f.y2 ? f.amount2 : f.amount; return Math.round(a * (f.base ? Math.pow(1 + infl, year - f.base) : 1) * (f.mon ? part : 1)); }

  // 이미 있는 돈과 겹치는지. ctx: {picks, ans, profile}
  function overlap(m, x, ctx) {
    const same = (m.add || []).filter(y => y.id !== x.id && y.on !== false && y.k === x.k && (y.who || '') === (x.who || '') && (!KIND[x.k].own || y.name === x.name)), c = ctx || {}, P = c.profile || {}, big = (P.big || []).filter(b => !b.house && b.year === x.from);
    if (x.k !== 'one' && x.k !== 'wage' && same.length) return `「${label(x)}」라는 돈을 이미 ${same.length > 1 ? `${same.length}번 ` : ''}넣었어요. 같은 돈이면 두 번 세게 돼요.`; if (x.k === 'one' && same.some(y => y.from === x.from)) return `${x.from}년에 「${label(x)}」라는 돈을 이미 넣었어요. 같은 돈이면 두 번 세게 돼요.`;
    if (x.k === 'care' && c.picks && c.picks.care) return '「내 상황 바꾸기」에서 켠 간병비가 이미 들어 있어요. 같은 돈이면 그쪽을 꺼 주세요.';
    if ((x.k === 'kid' || x.k === 'etc') && c.ans && c.ans.endPay) return '「언젠가 끝나는 돈」이 이미 있어요. 그 안에 든 돈이면 두 번 세게 돼요.';
    if (['one', 'etc', 'car', 'fix', 'trip'].includes(x.k) && x.t !== 'mon' && big.length) return `${x.from}년에 크게 나갈 돈이 이미 있어요. 같은 돈이면 두 번 세게 돼요.`; if (x.k === 'trip' && (P.big || []).some(b => b.name === '여행')) return '몇 해마다 나가는 돈이 이미 있어요. 같은 돈이면 두 번 세게 돼요.'; return '';
  }
  // 이상한 값: 앞 값과 열 배 넘게 다르거나, 끝이 처음보다 앞서거나
  function odd(it, v) { for (const f of it.f) { const a = f.v, b = v[f.k]; if (b === undefined || typeof b !== 'number' || !['won', 'mon', 'yr'].includes(f.t)) continue; if (a > 0 && b >= a * 8) return '지금보다 여덟 배 넘게 커요. 0을 하나 더 누르지 않았나요?'; if (a >= 1e5 && b > 0 && b <= a / 8) return '지금의 8분의 1보다 작아요. 0을 하나 빠뜨리지 않았나요?'; } return ''; }
  // 얼마나 결론을 바꾸는지 볼 때 넣어 볼 다른 값들: [칸, 값, 말]
  function probes(it) { const f = it.f[0], v = f.v; if (it.view || it.go || typeof v !== 'number') return []; const c = (x) => Math.max(f.lo, Math.min(f.hi, x)); if (['won', 'mon', 'yr'].includes(f.t)) return v ? [[f.k, c(Math.round(v * 1.2)), '20% 늘면'], [f.k, c(Math.round(v * 0.8)), '20% 줄면']] : []; if (f.t === 'pct') { const d = it.fine ? 0.01 : 0.1; return [[f.k, c(v + d), it.fine ? '1%p 높으면' : '10%p 늘면'], [f.k, c(v - d), it.fine ? '1%p 낮으면' : '10%p 줄면']]; } if (['year', 'age'].includes(f.t) && it.id !== 'by') return [[f.k, c(v + 2), '2년 늦으면'], [f.k, c(v - 2), '2년 빠르면']]; return []; }
  return { GROUP, CARD, KIND, WHO, CARE, ACC, estCare, clean, cleanAdd, nameClean, empty, sheetItems, sheetRows, ownItems, ownAns, ownAsm, sampleItems, label, plus, flowAt, overlap, odd, probes };
});
