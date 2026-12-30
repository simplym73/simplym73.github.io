/* 세금·연금 미리 준비 앱 — 연 파일에서 앱의 칸에 넣을 숫자를 찾는 곳 (26.12.29, 판 2.1)
 * kinds: bank 뱅크샐러드 엑셀, pension 통합연금포털 예시연금액, wage 근로소득 원천징수영수증, simple 연말정산 간소화
 * 규칙: 확실히 읽은 것만 넣는다. 못 읽었거나 뜻이 여럿이면 비워 두고 까닭과 직접 넣는 곳을 돌려준다(miss).
 * 「진짜 파일로 확인 전」: 뱅크샐러드·원천징수·간소화는 공개된 예로, 통합연금포털은 금감원 보도자료 그림(26.12.15, 16.12.26)으로 본 모양이다. 셈만 하고 화면·저장은 안 한다.
 */
(function (root, factory) { if (typeof module === 'object' && module.exports) module.exports = factory(); else root.FileFind = factory(); })(typeof self !== 'undefined' ? self : globalThis, function () {
  'use strict';
  const NAME = { bank: '뱅크샐러드', pension: '통합연금포털', wage: '원천징수영수증', simple: '연말정산 간소화' };
  const BIG1 = 3e6, SAN = { np: 0.06, hi: 0.06, ei: 0.02, tax: 0.5 };   // 한 번에 이만큼 넘게 쓴 것은 생활비에서 뺌 / 총급여에 견준 보험료·세금의 위쪽 끝(넘으면 잘못 읽은 것으로 봄)
  const sq = (v) => String(v ?? '').replace(/[\s\u00a0]+/g, ''), num = (v) => { if (typeof v === 'number') return Number.isFinite(v) ? v : null; const s = sq(v).replace(/[₩원]$/, ''); if (!/^[-+△▲]?₩?\d[\d,]*(\.\d+)?$/.test(s)) return null; const n = Number(s.replace(/[^\d.]/g, '')); return /^[-△▲]/.test(s) ? -n : n; };
  const line = (r) => r.map(sq).join('\u0001'), man = (v) => Math.round(v / 1e4) * 1e4, days = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate();
  const won = (v) => { const m = Math.round(v / 1e4), e = Math.floor(m / 1e4), r = m % 1e4; return `${e ? `${e}억${r ? ' ' : ''}` : ''}${r || !e ? `${r.toLocaleString('ko-KR')}만` : ''}원`; };
  const ymd = (v) => { if (typeof v === 'number') { if (v < 20000 || v > 80000) return null; const d = new Date(Date.UTC(1899, 11, 30) + Math.floor(v) * 864e5); return { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate() }; } const q = /(20\d\d)[-./년]\s*(\d\d?)[-./월]\s*(\d\d?)/.exec(String(v ?? '')); return q ? { y: +q[1], m: +q[2], d: +q[3] } : null; };

  function kindOf(doc) {
    const S = doc.sheets, all = S.map(s => s.rows.slice(0, 400).map(line).join('\n')).join('\n'), t = all.replace(/\u0001/g, '');
    if (S.some(s => /가계부내역/.test(sq(s.name))) || /\d\.재무현황/.test(t)) return 'bank';
    if (/소득[·ㆍ.∙・]?세액공제증명서류/.test(t)) return 'simple'; if (/근로소득원천징수영수증|근로소득지급명세서/.test(t)) return 'wage';
    if (/예시연금액/.test(t) || S.some(s => ageTable(s.rows))) return 'pension'; return null;
  }

  // ---------- 뱅크샐러드 ----------
  const PSN = /연금저축|IRP|개인형퇴직연금/i, WORKPEN = /퇴직연금|DC형?|DB형?/i, ISAN = /ISA|개인종합자산관리/i;
  function bank(doc) {
    const f = { ps: 0, psN: 0, liquid: 0, isa: 0, other: [], loans: [] }; let at = null, hd = null, got = false;
    for (const s of doc.sheets) for (const r of s.rows) {
      const q = r.map(sq), head = q.find(x => /^\d\.[가-힣]+$/.test(x)); if (head) { at = head.slice(2); hd = null; continue; }
      if (at === '고객정보') { const i = q.findIndex(x => /^연령/.test(x)); if (i >= 0) { hd = i; continue; } if (hd !== null && f.age === undefined && q[hd]) { const a = parseInt(q[hd], 10); if (a > 0 && a < 120) f.age = a; hd = null; } continue; }
      if (at === '대출현황') { const i = q.findIndex(x => x === '대출잔액'); if (i >= 0) { hd = { v: i, n: q.indexOf('상품명') }; continue; } if (hd && q[hd.n] && num(r[hd.v]) > 0) f.loans.push({ n: String(r[hd.n]), v: num(r[hd.v]) }); continue; }
      if (at !== '재무현황') continue; const i = q.indexOf('상품명'), j = q.indexOf('금액'); if (i > 0 && j > i) { hd = { g: q.indexOf('항목'), n: i, v: j, cur: '' }; got = true; continue; } if (!hd) continue;
      if (/^총자산/.test(q[hd.g])) { hd = null; continue; } if (q[hd.g]) hd.cur = q[hd.g]; const v = num(r[hd.v]), n = q[hd.n]; if (v === null || !n) continue;
      const g = hd.cur.replace(/자산$/, ''); if (PSN.test(n) && /연금|투자|저축|신탁/.test(g)) { f.ps += v; f.psN++; } else if (/^(자유입출금|신탁|현금|저축성|투자성)$/.test(g)) { if (WORKPEN.test(n)) f.other.push(['퇴직연금', v]); else { f.liquid += v; if (ISAN.test(n)) f.isa += v; } } else if (/^연금/.test(g)) f.other.push([WORKPEN.test(n) ? '퇴직연금' : '연금보험', v]); else if (v > 0) f.other.push([/보험/.test(g) ? '보험' : /부동산|동산|실물/.test(g) ? '집, 땅, 차' : '그 밖의 자산', v]);
    }
    f.money = got; const S = doc.sheets.find(s => /가계부내역/.test(sq(s.name))), H = S ? S.rows.findIndex(r => r.map(sq).includes('타입') && r.map(sq).includes('금액')) : -1; if (H < 0) return f;
    const h = S.rows[H].map(sq), c = (k) => h.indexOf(k), L = []; for (const r of S.rows.slice(H + 1)) { const d = ymd(r[c('날짜')]), v = num(r[c('금액')]); if (!d || v === null) continue; L.push({ k: d.y * 12 + d.m - 1, d, v, t: sq(r[c('타입')]), cat: sq(r[c('대분류')]), n: sq(r[c('내용')]) + sq(r[c('소분류')]), cur: c('화폐') < 0 ? '' : sq(r[c('화폐')]) }); } if (!L.length) return f;
    const T = L.reduce((a, b) => b.k * 40 + b.d.d > a.k * 40 + a.d.d ? b : a); f.last = T.d; const full = T.d.d === days(T.d.y, T.d.m) ? T.k : T.k - 1;
    const out = L.filter(x => x.t === '지출' && (!x.cur || x.cur === 'KRW')), from = out.length ? Math.min(...out.map(x => x.k)) : 0, lo = Math.max(from + 1, full - 11), N = full - lo + 1; f.months = Math.max(0, N); if (N < 3) return f;
    const W = out.filter(x => x.k >= lo && x.k <= full), big = W.filter(x => -x.v >= BIG1), sum = (l) => -l.reduce((s, x) => s + x.v, 0); f.spend = sum(W.filter(x => -x.v < BIG1)) / N; f.big = big.length ? { n: big.length, v: sum(big), per: sum(big) / N } : null; f.ends = Math.max(0, sum(W.filter(x => -x.v < BIG1 && /교육|금융|대출/.test(x.cat))) / N); f.rent = W.some(x => /월세/.test(x.n)); f.foreign = L.some(x => x.t === '지출' && x.cur && x.cur !== 'KRW'); return f;
  }

  // ---------- 통합연금포털: 나이가 한 살씩 이어지는 표 ----------
  const ageOf = (v) => { const m = /^(?:만)?(\d{2,3})(?:세)?$/.exec(sq(v)); return m && +m[1] >= 40 && +m[1] <= 110 ? +m[1] : null; };
  const flip = (rows) => { const w = Math.max(0, ...rows.map(r => r.length)); return w > 300 ? [] : Array.from({ length: w }, (_, j) => rows.map(r => r[j] ?? null)); };
  function ageTable(rows0) {
    for (const rows of [rows0, flip(rows0)]) for (let c = 0; c < 6; c++) for (let i = 0; i < rows.length; i++) {
      const a = ageOf(rows[i][c]); if (a === null) continue; const at = [i]; for (let k = i + 1; k < rows.length && k <= at[at.length - 1] + 10; k++) if (ageOf(rows[k][c]) === a + at.length) at.push(k);   // 쪽이 넘어가 머리글이 되풀이돼도 이어 읽음
      const n = at.length; if (n < 10 || at[2] !== i + 2) continue; const R = at.map(k => rows[k]); if (rows[i].px) return { from: a, n, cols: placed(rows, i, R) };
      const w = Math.max(...R.map(r => r.length)), H = rows.slice(Math.max(0, i - 3), i).map(sq1), cols = []; for (let j = 0; j < w; j++) { if (j === c) continue; const v = R.map(r => num(r[j])); if (v.every(x => x === null)) continue; cols.push({ h: H.map(r => r[j] || '').filter(Boolean), up: H.map(r => { let k = j; while (k > c && !r[k]) k--; return k > c ? r[k] : ''; }).filter(Boolean), v: v.map(x => x || 0) }); }
      return { from: a, n, cols: cols.filter(x => !/^[연년]도/.test(x.h[x.h.length - 1] || '')) };
    } return null;
  }
  // PDF: 머리글은 칸 가운데, 숫자는 오른쪽 끝에 놓이고 빈칸은 아예 없어서, 적힌 자리로 어느 칸의 이름인지 맞춤
  function placed(rows, i, R) {
    const m = Math.max(...R.map(r => r.length)) - 1, F = R.filter(r => r.length === m + 1), E = Array.from({ length: m + 1 }, (_, j) => [Math.min(...F.map(r => r.px[j][0])), Math.max(...F.map(r => r.px[j][1]))]), hd = Array(m).fill(''), G = [];
    let k = i - 1; while (k >= 0 && k >= i - 7 && !/예시연금액|단위|조회|갱신/.test(sq(rows[k].join('')))) k--;
    for (const r of rows.slice(k + 1, i)) r.forEach((t, j) => { const [x, y] = r.px[j], mid = (x + y) / 2; t = sq(t); if (/^(연령|나이)/.test(t)) return; if (/^(본인|배우자|가족.{0,3})$/.test(t)) return void G.push([mid, t]); let b = -1, w = 0; for (let q = 1; q <= m; q++) { const o = Math.min(y, E[q][1]) - Math.max(x, E[q][0]); if (o > w) { w = o; b = q; } } if (b < 0) { b = 1; while (b < m && mid > E[b][1]) b++; } hd[b - 1] += t; });
    G.sort((p, q) => p[0] - q[0]); const L = E[0][1], cut = []; let from = L; for (const [mid] of G) { from = 2 * mid - from; cut.push(from + 12); }
    const val = (r, q) => { if (r.length === m + 1) return num(r[q]); const j = r.findIndex((_, j) => j && Math.min(r.px[j][1], E[q][1]) - Math.max(r.px[j][0], E[q][0]) > 0); return j < 0 ? null : num(r[j]); };
    return hd.map((h, q) => { let g = cut.findIndex(x => E[q + 1][1] <= x); if (g < 0) g = G.length - 1; return { h: h ? [h] : [], up: G.length ? [G[g][1]] : [], v: R.map(r => val(r, q + 1) || 0) }; });
  }
  const sq1 = (r) => Array.from(r, sq), WHO = /^(본인|배우자|가족.{0,3})$/;
  // 칸 이름 → 종류. 포털은 계약마다 한 칸이고 이름이 회사나 상품 이름이라, 「연금보험」이 든 이름도 연금저축일 수 있음(금감원 16.12.26 그림) → 종류 이름 그대로일 때만 정하고 나머지는 'x'(물어봄)
  const PCOL = (c) => { const t = c.h.length ? c.h[c.h.length - 1] : '', u = [...new Set([...c.h, ...c.up])].filter(x => !WHO.test(x)), one = (x) => /합계|총액|총계|^계$|^총/.test(x) ? 'sum' : /국민연금/.test(x) ? 'np' : /공무원|사학|군인|우체국직원|별정우체국|직역/.test(x) ? 'gov' : /주택연금|종신(지급|혼합|방식)|감소형|정액형/.test(x) ? 'home' : /연금저축|연저/.test(x) ? 'ps' : /퇴직|IRP|확정(급여|기여)|^D[BC]/i.test(x) ? 'dc' : /^연금보험(?!.*(생명|화재|손해))/.test(x) ? 'ins' : /^개인연금(?!저축|보험|신탁)/.test(x) ? 'priv' : ''; for (const x of [t, ...u]) { const k = one(x); if (k) return k; } return u.length ? 'x' : ''; };
  const whoOf = (c) => { const g = c.up.find(x => WHO.test(x)); return !g || g === '본인' ? 'me' : g === '배우자' ? 'sp' : 'fam'; };
  function pension(doc) {
    const text = doc.sheets.map(s => s.rows.map(line).join('\n')).join('\n').replace(/\u0001/g, ' '), S = doc.pdf ? [doc.sheets.flatMap(s => s.rows)] : doc.sheets.map(s => s.rows), title = /예시\s*연금액/.test(text), T = S.map(ageTable).find(t => t && t.cols.some(c => title ? PCOL(c) : !['', 'x'].includes(PCOL(c)))) || null, f = {}; if (!T) return f; f.table = true;
    const u = /단위\s*[:：]?\s*(천\s*원|만\s*원|원)/.exec(text) || /\((천원|만원|원)(?:\/[연년월])?\)/.exec(sq(text)), hs = T.cols.flatMap(c => [...c.h, ...c.up]).join(' '), big = Math.max(0, ...T.cols.flatMap(c => c.v)); f.unit = u ? { 원: 1, 천원: 1e3, 만원: 1e4 }[sq(u[1])] : null;
    f.per = /월(별|간)?(예상|예시)?(연금)?(수령)?액|월예상|\(월\)|매월/.test(hs) ? 1 : /연간|연액|\(연\)|연수령/.test(hs) ? 12 : /월\s*(예상|예시|평균)?\s*(연금|수령)\s*액|원\s*\/\s*월/.test(text) ? 1 : /연간\s*(예상|예시)?\s*(연금|수령)?\s*액|원\s*\/\s*[연년]/.test(text) ? 12 : null; f.nowWon = /현재\s*가치/.test(text) && !/미래\s*가치/.test(text);
    // 금감원 서식(「연령(만)」 표): 「55세부터 90세까지 매년 받는 연금액」이라 한 해 금액. 파일에 단위 글이 없으면 숫자 크기로 원과 만원을 가름(가정)
    if (title && /연령\(만\)/.test(sq(text)) && big > 0) { if (!f.unit) { f.unit = big >= 1e5 ? 1 : 1e4; f.guess = true; } if (!f.per) { f.per = 12; f.guess = true; } }
    const run = (v) => { const i = v.findIndex(x => x > 0); if (i < 0) return null; let n = 1; while (v[i + n] > 0) n++; const a = v[i], b = n > 1 ? v[i + 1] : a, part = n > 2 && Math.abs(b - a) > a * 0.1, raw = part ? b : Math.max(a, b), z = v[i + n - 1], rest = v.slice(i + 1, i + n - (n > 3 ? 1 : 0)); return { age: T.from + i, raw, years: i + n >= v.length ? null : part && a < b && z < raw * 0.9 && n > 3 ? n - 1 : n, up: rest.length > 5 && rest.every((x, j) => !j || x > rest[j - 1] * 1.003), vary: rest.some(x => Math.abs(x - raw) > raw * 0.1) }; };   // 첫해와 끝해는 몇 달만 받을 수 있어 둘째 해 것으로 봄
    const C = T.cols.map(c => ({ c, k: PCOL(c), w: whoOf(c), r: run(c.v) })), of = (k, w) => C.filter(x => x.k === k && x.w === (w || 'me')), np = of('np'), sp = of('np', 'sp'), ins = of('ins').map(x => x.r).filter(Boolean); f.npCols = np.length; if (np.length === 1) f.np = np[0].r || { raw: 0 }; if (sp.length === 1 && sp[0].r) f.spNp = sp[0].r;
    f.insN = ins.length; if (ins.length === 1) f.ins = ins[0]; f.list = of('x').filter(x => x.r).map(x => ({ ...x.r, name: x.c.h[x.c.h.length - 1] || x.c.up[x.c.up.length - 1] })); f.home = of('home').some(x => x.r); f.priv = of('priv').some(x => x.r); f.ret = [...of('dc'), ...of('ps')].some(x => x.r); f.gov = of('gov').some(x => x.r); return f;
  }
  // 단위나 달·해가 파일에 없으면 말이 되는 뜻만 골라 한 번 묻게 함
  function meanings(f) { const x = f.np && f.np.raw ? f.np : f.ins; if (!x) return []; const L = []; for (const u of f.unit ? [f.unit] : [1, 1e3, 1e4]) for (const p of f.per ? [f.per] : [1, 12]) { const m = x.raw * u / p; if (m >= 3e4 && m <= 5e6) L.push({ unit: u, per: p, month: m, year: x.raw * u }); } return L; }

  // ---------- 원천징수영수증 ----------
  function wage(doc) {
    const L = doc.sheets.flatMap(s => s.rows).map(line), f = {}, all = L.join('\n'), flat = all.replace(/\u0001/g, ''); const N = (s) => (s.match(/(?:^|\u0001)[-△▲]?\d[\d,]*(?=$|\u0001)/g) || []).map(x => num(x.replace('\u0001', ''))), plain = (s) => s.replace(/\u0001/g, '');
    const y = /귀속(?:년도|연도)?[:：]?(20\d\d)/.exec(flat) || /(20\d\d)년?귀속/.exec(flat); if (y) f.year = +y[1];
    const after = (re) => { const o = []; L.forEach((s, i) => { let m = re.exec(s); if (m) { let v = /^[^\d]*?\u0001([-△▲]?\d[\d,]*)(?=$|\u0001)/.exec(s.slice(m.index + m[0].length)); if (!v && L[i + 1] && /대상금액|공제금액/.test(L[i + 1])) v = /\u0001([-△▲]?\d[\d,]*)(?=$|\u0001)/.exec('\u0001' + L[i + 1]); if (v) o.push(num(v[1])); } }); return o; }, gap = (w) => [...w].join('\u0001?');
    const g = after(new RegExp(gap('총급여') + '(?:\\([^\\n]*?\\))?(?!\u0001?액)')), sums = L.filter(s => /^[^가-힣]*계(\u0001|$)/.test(s) && !/합\u0001?계/.test(s)).map(N).filter(l => l.length); f.gross = g.find(v => v > 0) ?? (sums[0] ? Math.max(...sums[0]) : null);
    if (sums[0]) { const [a, b, c] = sums[0]; if (c !== undefined && a + b === c) { f.prev = b; if (f.gross === null) f.gross = c; } }
    const free = L.filter(s => /비과세소득\s*계/.test(plain(s))).map(N).filter(l => l.length)[0]; f.free = free ? Math.max(...free) : 0; const tx = L.filter(s => /결정세액/.test(plain(s))).map(N).filter(l => l.length >= 2)[0]; f.tax = tx ? tx.slice(0, 3).reduce((s, v) => s + v, 0) : null;
    const pick = (w) => { const l = after(new RegExp(gap(w) + '(?:\\([^)\\n]*\\))?')); return l.length ? l[0] : null; }; f.np = pick('국민연금보험료'); f.hi = pick('건강보험료'); f.ei = pick('고용보험료');
    const R = [...all.matchAll(/(20\d\d)[-./년]\u0001?(\d\d?)[-./월]\u0001?(\d\d?)일?\u0001?[~∼～-]\u0001?(20\d\d)[-./년]\u0001?(\d\d?)[-./월]\u0001?(\d\d?)/g)].map(m => [+m[1] * 12 + +m[2], +m[4] * 12 + +m[5]]).filter(([a, b]) => b >= a && b - a < 12); if (R.length) { const s = new Set(); R.slice(0, 2).forEach(([a, b]) => { for (let i = a; i <= b; i++) s.add(i); }); f.months = f.prev > 0 && R.length === 1 ? 12 : Math.min(12, s.size); if (!f.year) f.year = Math.floor((R[0][1] - 1) / 12); } else f.months = 12;
    const G = f.gross, ok = (v, k) => v !== null && v >= 0 && v <= G * SAN[k]; if (!(G > 0)) return f; if (ok(f.tax, 'tax') && ok(f.np, 'np') && ok(f.hi, 'hi') && ok(f.ei, 'ei')) f.net = (G + f.free - f.tax - f.np - f.hi - f.ei) / f.months; return f;
  }

  // ---------- 연말정산 간소화 ----------
  function simple(doc) {
    const f = { sec: [] }, by = {}; let cur = ''; for (const s of doc.sheets) { const L = s.rows.map(line), t = L.join('\n'), p = t.replace(/\u0001/g, ''), h = /\[([가-힣·ㆍ()A-Z]+)/.exec(p); if (h) cur = h[1]; if (cur) (by[cur] = by[cur] || []).push(L); const y = /(20\d\d)년?귀속/.exec(p); if (y) f.year = +y[1]; }
    f.sec = Object.keys(by); const tot = (re, w) => { const l = Object.keys(by).filter(k => re.test(k)).map(k => { const v = by[k].flat().map(s => { const m = new RegExp([...w].join('\u0001?') + '[^\\d\\n-]*(-?\\d[\\d,]*)').exec(s); return m ? num(m[1]) : null; }).filter(v => v !== null); return v.length ? Math.max(...v) : null; }); return !l.length ? undefined : l.some(v => v === null) ? null : l.reduce((s, v) => s + v, 0); };
    const a = tot(/^연금저축/, '순납입금액합계'), b = tot(/^퇴직연금/, '순납입금액합계'); if (a !== undefined || b !== undefined) f.paid = a === null || b === null ? null : (a || 0) + (b || 0);
    f.rent = tot(/^월세/, '인별합계금액'); const rk = Object.keys(by).filter(k => /^월세/.test(k)); if (rk.length && f.year) { const s = new Set(); for (const m of rk.flatMap(k => by[k].flat()).join('\n').matchAll(/(20\d\d)[-./]\u0001?(\d\d?)[-./]\u0001?\d\d?\u0001?[~∼～-]\u0001?(20\d\d)[-./]\u0001?(\d\d?)[-./]/g)) for (let i = Math.max(+m[1] * 12 + +m[2], f.year * 12 + 1); i <= Math.min(+m[3] * 12 + +m[4], f.year * 12 + 12); i++) s.add(i); f.rentMonths = s.size || null; } return f;
  }

  const READ = { bank, pension, wage, simple };
  function read(doc) { const kind = kindOf(doc), born = [...new Set(doc.sheets.flatMap(s => s.births || []))]; return { name: doc.name, kind, born: kind === 'simple' ? null : born.length === 1 ? born[0] : null, borns: born, f: kind ? READ[kind](doc) : null }; }

  // 누구 파일인지: 태어난 해로 맞춤. 화면에서 고른 것(doc.who)이 먼저
  function whose(d, c) {
    if (d.who) return d.who; const L = d.borns && d.borns.length ? d.borns : d.kind === 'bank' && d.f.age !== undefined ? [c.Y - d.f.age, c.Y - d.f.age - 1] : []; if (!L.length || !c.by && !c.spBy) return 'me'; const me = L.includes(c.by), sp = L.includes(c.spBy);
    if (d.kind === 'simple') { const o = d.borns[0]; return me && o === c.by || !sp && me ? 'me' : sp ? 'sp' : 'ask'; } return me ? 'me' : sp ? 'sp' : c.dual && !c.spBy ? 'sp' : 'ask';
  }
  /* docs: read()의 결과들. c: {mode: 'own'|'sheet', a: 답(own), v: {칸: 값}(sheet), has: 시트에 있는 칸, by, spBy, dual, Y, fresh: 처음 넣는 사람, bigIn: 큰돈을 넣을지, high: 기준 금액}
     돌려주는 것: rows [{id, who, name, t, was, v, put, how, file}], miss [{name, why, go}], ask [{doc, t, opts}] */
  const short = (t) => t.length > 18 ? t.slice(0, 17) + '…' : t;
  function plan(docs, c) {
    const rows = [], miss = [], ask = [], own = c.mode === 'own', a = c.a || {}, seen = {}; const M = (name, why, go, d) => { if (!miss.some(m => m.name === name)) miss.push({ name, why, go, file: d && NAME[d.kind] }); }, spN = (w, n) => w === 'sp' ? '배우자 ' + n : n;
    const add = (id, name, t, was, v, put, how, d, x) => { if (!rows.some(r => r.id === id)) rows.push({ id, name, t, was: was ?? null, v, put, how, file: NAME[d.kind], ...(x || {}) }); };
    const L = docs.filter(d => d.kind).map(d => ({ ...d, w: whose(d, c) })), newer = (x, y) => (x.f.year || 0) - (y.f.year || 0) || (x.f.last ? x.f.last.y * 400 + x.f.last.m * 32 + x.f.last.d : 0) - (y.f.last ? y.f.last.y * 400 + y.f.last.m * 32 + y.f.last.d : 0);
    for (const d of L) { if (d.w === 'ask') { ask.push({ doc: d.i, k: 'who', t: `「${NAME[d.kind]}」 파일은 누구 것이에요?`, opts: [['me', '내 것'], ['sp', '배우자 것']] }); continue; } const k = d.w + d.kind; if (seen[k]) M(`${NAME[d.kind]} 파일이 둘 이상`, '가장 새것 하나만 썼어요. 회사가 둘이었으면 월급을 더해 직접 넣어 주세요', d.kind === 'wage' ? d.w === 'me' ? 'pay' : 'spousePay' : null, d); if (!seen[k] || newer(d, seen[k]) > 0) seen[k] = d; }
    const by = c.by || (seen.mewage && seen.mewage.born) || (seen.mesimple && seen.mesimple.borns[0]) || null;
    if (own && c.fresh && !c.by && by) add('by', '태어난 해', 'year', null, by, { by }, '서류에 적힌 해예요. 주민번호는 바로 지웠어요', seen.mewage || seen.mesimple);
    const spOk = !own || !!a.spouse && a.spouse !== 'none', B = seen.mebank, SB = seen.spbank;
    // 뱅크샐러드
    for (const [d, w] of [[B, 'me'], [SB, 'sp']]) { if (!d) continue; const f = d.f; if (!f.money) { M(spN(w, '모아 둔 돈'), '파일에서 「재무현황」 표를 못 찾았어요', 'assets', d); continue; }
      const isaRow = !own && c.has('isa');
      if (w === 'me') { const s2 = SB && SB.f.money ? SB.f.liquid : 0, v = f.liquid - (isaRow ? f.isa : 0) + s2, how = `예금, 주식, 펀드를 더했어요. 연금통장${isaRow ? ', ISA' : ''}, 퇴직연금, 보험은 뺐어요${s2 ? '. 배우자 것도 더했어요' : ''}`; if (own) add('assets', '모아 둔 돈', 'won', c.set.has('assets') ? a.assets : null, Math.round(v), { assets: Math.round(v), mixed: null }, how, d); else if (c.has('assets_fin')) add('assets', '모아 둔 돈', 'won', c.v.assets_fin, Math.round(v), { assets_fin: Math.round(v) }, how, d); if (isaRow && f.isa) add('isa', 'ISA', 'won', c.v.isa, Math.round(f.isa), { isa: Math.round(f.isa) }, '이름에 ISA가 든 계좌예요', d); }
      if (f.psN) { const v = Math.round(f.ps); if (own && w === 'me') add('ps', '연금통장에 든 돈', 'won', c.set.has('ps') ? a.ps : null, v, { ps: v, mixed: null }, '연금저축과 IRP를 더했어요', d); else if (own && spOk) add('spPs', '배우자 연금통장', 'won', a.spPs, v, { spPs: v, spPsIn: null }, '배우자의 연금저축과 IRP를 더했어요', d); else if (own) M('배우자 연금통장', '배우자가 있다고 먼저 넣어야 해요', 'spouse', d); else if (w === 'me' && c.has('acct_nh|잔액')) add('ps', '연금통장에 든 돈', 'won', c.v['acct_nh|잔액'], v, { 'acct_nh|잔액': v }, '연금저축과 IRP를 더했어요', d); else M(spN(w, '연금통장'), '시트에 넣을 줄이 없어요', null, d); } else M(spN(w, '연금통장'), '파일에 연금저축이나 IRP가 없어요', w === 'sp' ? 'spPs' : 'ps', d);
      if (w === 'me') { const wasL = own ? c.set.has('living') ? a.living : null : c.v['living|월']; if (f.spend === undefined) M('한 달 생활비', f.months === undefined ? '파일에서 「가계부 내역」을 못 찾았어요' : '지출 기록이 석 달이 안 돼요', 'living', d); else { const cut = own && a.endPay && !c.gone ? Math.min(f.ends, a.endPay) : 0, v = Math.max(1e5, man(f.spend + (c.bigIn && f.big ? f.big.per : 0) - cut)); if (own || c.has('living|월')) add('living', '한 달 생활비', 'mon', wasL, v, own ? { living: v, left: null, ...(f.rent ? { rentAdd: null } : {}) } : { 'living|월': v }, `지난 ${f.months}달 지출의 평균이에요${cut ? '. 끝나는 돈은 뺐어요' : own && !c.gone && !a.endPay && f.ends >= 1e4 ? `. 대출과 학원에 쓴 월 ${won(man(f.ends))}도 들어 있어요. 「다달이 나가는 돈」에 또 적으면 두 번 빠져요` : ''}${f.foreign ? '. 외국 돈으로 쓴 것은 빠졌어요' : ''}`, d, f.big ? { big: { n: f.big.n, v: f.big.v, on: !!c.bigIn } } : null); } 
        if (f.loans.length) M('대출', `${won(f.loans.reduce((s, x) => s + x.v, 0))}이 있어요. 다달이 얼마를 언제까지 갚는지는 파일에 없어요`, own ? 'endPay' : null, d); const o = f.other.filter(x => x[0] === '연금보험'); if (o.length && !seen.mepension) M('연금보험', '쌓인 돈만 있고 한 달에 받을 돈이 없어요', own ? 'pv' : null, d); }
      for (const t of ['퇴직연금', '보험', '집, 땅, 차', '그 밖의 자산']) { const s = f.other.filter(x => x[0] === t).reduce((z, x) => z + x[1], 0); if (s > 0) M(spN(w, t), `파일에 ${won(s)}이 있는데 모은 돈에 안 넣었어요. ${t === '퇴직연금' ? '그만둘 때 받는 퇴직금에 들어갈 돈이에요' : t === '집, 땅, 차' ? '집과 땅은 따로 넣어 주세요' : '쓸 돈이면 모은 돈에 더해 주세요'}`, own ? t === '퇴직연금' ? w === 'me' && a.job === 'work' ? 'sev' : null : t === '집, 땅, 차' ? 'home' : 'assets' : null, d); }
    }
    if (SB && !B && SB.f.money) M('모아 둔 돈', '배우자 파일만 있어요. 내 파일까지 고르면 두 사람 것을 더해요', own ? 'assets' : null, SB);
    // 통합연금포털
    for (const w of ['me', 'sp']) { const d = seen[w + 'pension']; if (!d) continue; const f = d.f, nm = spN(w, '국민연금'), go = w === 'me' ? 'np' : 'spNp'; if (!f.table) { M(nm, '파일에서 나이마다 적힌 표를 못 찾았어요', go, d); continue; }
      let u = d.mean || (f.unit && f.per ? { unit: f.unit, per: f.per } : null); if (!u) { const o = meanings(f); if (o.length) { const x = f.np && f.np.raw ? f.np : f.ins; ask.push({ doc: d.i, k: 'mean', t: `파일의 ${x.age}세 ${x === f.np ? '국민연금' : '연금보험'} 칸에 「${x.raw.toLocaleString('ko-KR')}」이라고 있어요. 어떤 뜻이에요?`, why: '파일에 원인지 만원인지, 한 달인지 한 해인지 안 적혀 있어요', opts: o.map(m => [m, m.per === 1 ? `한 달에 ${won(m.month)}` : `한 해에 ${won(m.year)} (한 달 ${won(m.month)})`]) }); continue; } }
      const m = (x) => man(x.raw * u.unit / u.per), odd = (x) => { const v = x.raw * u.unit / u.per; return v < 1e4 || v > 1e7; }, yr = u && u.per === 12 ? `한 해 금액${f.guess ? '(가정)' : ''}을 12로 나눴어요. ` : '', tail = (x) => yr + (x.up ? '해마다 오르게 적혀 있어서 지금 돈으로는 더 적을 수 있어요' : f.nowWon ? '지금 돈 기준이에요' : '지금 돈 기준인지는 파일에 안 적혀 있어요');
      const putNp = (w, x) => { const nm = spN(w, '국민연금'), go = w === 'me' ? 'np' : 'spNp'; if (!x.raw || !u || odd(x)) return M(nm, x.raw ? '금액의 뜻을 알 수 없어요' : '파일의 국민연금 금액이 비어 있어요', go, d); const v = m(x), at0 = own && w === 'me' && by && c.npAge ? c.npAge(by) : null, how = `${x.age}세부터 받는 금액이에요. ${at0 && at0 !== x.age ? `${by}년에 태어난 사람은 ${at0}세부터 받을 수 있어서 ${at0}세부터로 셈해요. ` : ''}${tail(x)}`;
        if (own && w === 'me') a.occ ? M(nm, '공무원·교사·군인연금을 넣은 사람은 여기에 국민연금을 못 넣어요', 'np', d) : add('np', nm, 'mon', a.np, v, { np: v, worked: null }, how, d); else if (own) spOk ? add('spNp', nm, 'mon', a.spNp, v, { spNp: v }, how, d) : M(nm, '배우자가 있다고 먼저 넣어야 해요', 'spouse', d); else { const k = w === 'me' ? 'np_self|월' : 'np_spouse|월'; c.has(k) ? add(go, nm, 'mon', c.v[k], v, { [k]: v }, how, d) : M(nm, '시트에 넣을 줄이 없어요', null, d); } };
      if (!f.np) M(nm, f.npCols ? '국민연금 칸이 여럿이라 고르지 못했어요' : '파일에 국민연금 칸이 따로 없어요', go, d); else putNp(w, f.np); if (w === 'me' && f.spNp && !seen.sppension) putNp('sp', f.spNp);
      if (w !== 'me') { if (f.ins || f.insN || f.ret || f.priv) M('배우자의 다른 연금', '배우자의 연금보험, 연금저축, 퇴직연금은 이 파일에서 안 넣었어요', own ? 'spNp' : null, d); continue; } let ins = f.ins; const IL = f.list || [];
      if (!ins && !f.insN && IL.length && own && by) { if (d.pick === undefined) ask.push(IL.length === 1 ? { doc: d.i, k: 'pick', t: `「${short(IL[0].name)}」, 어떤 연금이에요?`, why: '해마다 연말정산에서 세금을 돌려받았으면 연금저축이에요', opts: [[0, '연금보험'], [-1, '연금저축이나 퇴직연금'], [-2, '몰라요']] } : { doc: d.i, k: 'pick', t: '이 가운데 연금보험은 어느 것이에요?', why: '연말정산에서 세금을 돌려받은 연금저축과 퇴직연금은 아니에요', opts: [...IL.slice(0, 8).map((x, i) => [i, short(x.name)]), [-3, '둘 이상'], [-1, '없어요'], [-2, '몰라요']] }); else if (d.pick >= 0) ins = IL[d.pick]; else if (d.pick < -1) M('연금보험', d.pick === -2 ? '어느 것인지 몰라서 비워 뒀어요' : '연금보험이 여럿이라 나누지 못했어요', 'pv', d); } else if (!ins && !f.insN && IL.length) M('연금보험', own ? '태어난 해를 먼저 넣어야 해요' : '시트에 있는 옛 개인연금과 같은 것인지 몰라요', own ? 'pv' : null, d);
      if (f.insN > 1) M('연금보험', '연금보험이 여럿이라 나누지 못했어요', own ? 'pv' : null, d); if (ins && u) { if (!own) M('연금보험', '시트에 있는 옛 개인연금과 같은 것인지 몰라요', null, d); else if (!by) M('연금보험', '태어난 해를 먼저 넣어야 해요', 'pv', d); else if (odd(ins)) M('연금보험', '금액의 뜻을 알 수 없어요', 'pv', d); else { const v = m(ins), from = by + ins.age; add('pv', '연금보험', 'mon', a.pv, v, { pv: v, pvFrom: from, pvYears: ins.years }, `${ins.age}세부터 ${ins.years ? `${ins.years}년 동안` : '평생'} 받아요${ins.years ? '' : '(파일의 끝 나이까지 있어요)'}. ${yr}${ins.vary && !ins.up ? '해마다 금액이 달라서 둘째 해 것으로 했어요' : ins.up ? '해마다 오르게 적혀 있어요' : ''}`.trim().replace(/\.$/, ''), d); } }
      if (f.ret) M('연금저축과 퇴직연금', '파일에는 해마다 받을 돈만 있어요. 앱에는 지금 통장에 든 돈을 넣어 주세요', own ? 'ps' : null, d); if (f.home) M('주택연금', '앱에 넣는 칸이 따로 없어요', null, d); if (f.priv) M('개인연금', '연금통장과 연금보험이 한 칸에 합쳐져 있어서 나누지 못했어요', own ? 'pv' : null, d); if (f.gov && !a.occ) M('공무원·교사·군인연금', '어느 연금인지 먼저 골라야 해요', own ? 'np' : null, d);
    }
    // 원천징수영수증
    for (const w of ['me', 'sp']) { const d = seen[w + 'wage']; if (!d) continue; const f = d.f, nm = spN(w, own ? '한 달 월급' : '한 해 월급'), go = w === 'me' ? 'pay' : 'spousePay', yT = f.year ? `${f.year}년에` : '한 해 동안'; if (!(f.gross > 0)) { M(nm, '파일에서 「총급여」를 못 찾았어요', go, d); continue; }
      const hi = f.gross * 12 / f.months > c.high, why = '세금이나 보험료 칸을 못 읽어서, 통장에 들어오는 돈을 셈하지 못했어요', how = `${yT} 받은 돈에서 세금과 보험료를 빼고 ${f.months}달로 나눴어요. 상여도 들어 있어요`;
      if (own && w === 'me') { if (a.job !== 'work' && !c.fresh) { M(nm, a.job === 'done' ? '일을 그만뒀다고 넣으셨어요' : '가게·프리랜서로 넣으셨어요', 'pay', d); continue; } if (f.net) { const v = man(f.net); add('pay', nm, 'mon', c.set.has('pay') ? a.pay : null, v, { job: 'work', pay: v, high: hi }, how, d, { also: a.high !== hi }); } else { add('high', `연봉이 ${won(c.high)}을 넘는지`, 'yes', a.high, hi, { high: hi }, `${yT} 총급여가 ${won(f.gross)}이에요`, d); M(nm, why, 'pay', d); } }
      else if (own) { if (a.spouse === 'dep' || a.spouse === 'regional') M(nm, '배우자가 직장에 안 다닌다고 넣으셨어요', 'spouse', d); else if (f.net) { const v = man(f.net); add('spousePay', nm, 'mon', a.spouse === 'work' ? a.spousePay : null, v, { spouse: 'work', spousePay: v, ...(d.born && !a.spBy ? { spBy: d.born } : {}) }, how, d); } else M(nm, why, 'spousePay', d); }
      else if (w === 'sp') M(nm, '시트에 넣을 줄이 없어요', null, d); else { const k = 'wage_net|' + f.year; if (!c.has(k)) M(nm, `시트에 ${f.year || '그'}년 월급 줄이 없어요`, null, d); else if (f.net) { const v = man(f.net * f.months); add('pay', `${f.year}년 한 해 월급`, 'yr', c.v[k], v, { [k]: v }, `${yT} 받은 돈에서 세금과 보험료를 뺐어요`, d); } else M(nm, why, null, d); }
    }
    // 연말정산 간소화
    for (const w of ['me', 'sp']) { const d = seen[w + 'simple']; if (!d) continue; const f = d.f; if (w === 'sp') { M('배우자 연말정산', '배우자 것에서 채울 칸이 없어요', null, d); continue; }
      if (!own && f.paid > 0 && c.has('acct_nh|납입')) add('paid', '연금통장에 해마다 넣는 돈', 'yr', c.v['acct_nh|납입'], Math.round(f.paid), { 'acct_nh|납입': Math.round(f.paid) }, `${f.year ? f.year + '년에' : '한 해 동안'} 넣은 돈이에요`, d); else if (f.paid === null) M('연금통장에 넣은 돈', '「순납입금액 합계」를 못 읽었어요', null, d);
      if (f.rent > 0) { if (!own) M('월세', '시트에 넣을 줄이 없어요', null, d); else if (a.home) { if (!rows.length) M('월세', '내 집에 산다고 넣으셨어요', 'etc', d); } else if (a.stay && a.stay !== 'wolse') M('월세', '월세로 산다고 안 넣으셨어요', 'depOut', d); else if (f.rentMonths) { const v = man(f.rent / f.rentMonths); add('rentPay', '다달이 내는 월세', 'mon', a.rentPay, v, { stay: 'wolse', rentPay: v }, `${f.year}년 ${f.rentMonths}달 동안 낸 ${won(f.rent)}을 나눴어요. ${a.rentAdd ? '생활비에 더해요' : '생활비에 들어 있는 것으로 봐요'}`, d); } else M('월세', `${won(f.rent)}을 냈지만 몇 달 치인지 못 읽었어요`, 'depOut', d); }
      else if (!rows.some(r => r.file === NAME.simple) && !miss.some(m => m.file === NAME.simple)) M('연말정산 간소화', own ? '월세가 없어서 이 파일로 채울 칸이 없어요' : '채울 칸이 없어요', null, d);
    }
    const same = rows.filter(r => r.was !== null && r.was === r.v && !r.also && !Object.keys(r.put).some(k => own && k !== 'mixed' && k !== 'left' && k !== 'worked' && k !== 'rentAdd' && k !== 'high' && k !== 'job' && a[k] !== r.put[k])); return { rows: rows.filter(r => !same.includes(r)), same, miss: miss.filter(m => !rows.some(r => r.name === m.name)), ask, who: Object.fromEntries(L.map(d => [d.i, [d.w, !!d.who || d.w === 'sp' || !(d.borns.length || d.kind === 'bank' && d.f.age !== undefined)]])) };   // who: 누구 것으로 봤는지, 화면에 바꾸는 단추를 둘지
  }
  return { NAME, read, plan, kindOf, ageTable, won, _: { bank, pension, wage, simple, whose, meanings, num, ymd } };
});
