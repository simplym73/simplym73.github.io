/* 세금·연금 미리 준비 앱 — 앞날 화면: 결론을 세 가지 앞날로, 원하는 사람만 네 가지를 말로 바꿈 (26.12.26, 판 1.4)
 * 셈은 future.js·scenario.js가 하고 여기서는 글과 모양만 만든다. index.html·easy-ui.js의 함수(sheet·picks·recompute)를 함께 쓴다.
 * 처음 입력 화면에서는 아무것도 묻지 않는다.
 */
'use strict';
const FutureUI = (() => {
  const Fut = TaxPensionFuture, N = TaxPensionScenario;
  const css = document.createElement('style');
  css.textContent = `.fu-line{display:flex;align-items:center;justify-content:space-between;gap:8px;width:100%;min-height:46px;border:0;border-radius:13px;padding:8px 12px;background:var(--bg);color:var(--ink);font-size:15px;font-weight:600;text-align:left}.fu-line b{color:var(--ink);font-weight:800}.fu-note{display:flex;flex-direction:column;gap:8px}.fu-line i,.fu-it i{flex:none;width:9px;height:9px;border-right:2px solid var(--mute);border-top:2px solid var(--mute);transform:rotate(45deg)}
.fu-tr{position:relative;height:18px}.fu-tr:before{content:"";position:absolute;left:0;right:0;top:4px;height:10px;border-radius:5px;background:var(--track)}.fu-tr i{position:absolute;top:4px;height:10px;border-radius:5px;background:var(--blue);opacity:.45;min-width:10px}.fu-tr i.g{background:#E8772E;opacity:.9}.fu-tr u{position:absolute;top:0;width:18px;height:18px;margin-left:-9px;border-radius:9px;background:var(--card);border:5px solid var(--blue);box-sizing:border-box}
.fu-row{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:10px 0;border-bottom:1px solid var(--track);color:var(--ink)}.fu-row:last-child{border-bottom:0}.fu-row span b{display:block;font-size:16px}.fu-row small{display:block;font-size:13px;line-height:1.45;color:var(--mute)}.fu-row>strong{flex:none;font-size:18px;font-weight:800}.fu-row.on span b,.fu-row.on>strong{color:var(--blueInk)}.fu-row.on>strong{font-size:21px}
.fu-it{display:flex;align-items:center;justify-content:space-between;gap:10px;width:100%;min-height:64px;border:0;border-bottom:1px solid var(--track);background:none;color:var(--ink);text-align:left;padding:8px 2px}.fu-it small{display:block;font-size:13px;line-height:1.45;color:var(--mute)}.fu-it b{font-size:16px}.fu-it em,.fu-op em{font-style:normal;font-size:12px;font-weight:800;border-radius:6px;padding:1px 7px;margin-left:6px;background:var(--track);color:var(--mute);white-space:nowrap}.fu-it em.ch{background:light-dark(#E9EFFC,#1E2E55);color:var(--blueInk)}
.fu-op{border-color:var(--line)}.fu-op strong{flex:none;font-size:16px;font-weight:800}.fu-op[aria-pressed="true"] strong,.fu-op[aria-pressed="true"] b{color:var(--blueInk)}.fu-list{display:flex;flex-direction:column;gap:8px}`;
  document.head.appendChild(css);

  const hzOf = (p) => p.assume.horizonAge || 100;
  const short = (d, hz) => d === null ? `${hz}세까지` : `${d}세`, long = (d, hz) => d === null ? `${hz}세까지 남아요` : `${d}세까지 써요`;
  const range = (a, b, hz = 100) => { const lo = a === null || a > hz ? null : a, hi = b === null || b > hz ? null : b; return lo === hi ? short(lo, hz) : hi === null ? `${lo}세~${hz}세 넘게` : `${lo}~${hi}세`; };

  // c: {base, picks, E, P, year, wrap} — 첫 화면과 「내 상황」이 같은 셈을 쓴다
  const here = () => ({ base: baseProfile, picks, E, P, year: nowYear(), wrap: (p) => withTries(p).profile });
  const prof = (c, pk) => { const x = N.apply(c.base, pk, c.E, c.year); return c.wrap ? c.wrap(x.profile) : x.profile; };
  const age = (c, pk) => c.P.run(c.E, prof(c, pk), { quiet: true }).summary.depletionAge;
  const D = (c) => N.defaults(c.base, c.E, c.year);
  const withPick = (c, k, v) => { const pk = { ...c.picks, [k]: v }; if (v === D(c)[k]) delete pk[k]; return pk; };
  function scenes(c) { const d = D(c); return { good: age(c, Fut.scenePicks(c.picks, d, 'good')), mid: age(c, c.picks), bad: age(c, Fut.scenePicks(c.picks, d, 'bad')) }; }

  // 고를 수 있는 것. 월급은 직접 넣고 아직 일하는 사람에게만
  const canWage = (b) => !!(b.future && b.wageReal);
  const NAME = { wage: '앞으로 월급', spend: '나이 들면 쓰는 돈', ret: '모은 돈 굴리기', infl: '물가' };
  const pc = (r) => Math.round(r * 1000) / 10 + '%';
  function options(k, c) {
    const b = c.base, A = b.assume, d = D(c);
    if (k === 'wage') {
      const self = b.future.job === 'self', W = self ? '버는 돈' : '월급', T = { up: ['물가보다 더 올라요'], flat: ['물가만큼 올라요'], avg: [self ? '물가만큼 올라요' : '내 나이 평균대로'], down: ['물가보다 덜 올라요'], peak: ['곧 줄어요(임금피크)'] };
      return Fut.WAGES[self ? 'self' : 'work'].map(v => { const p = prof(c, withPick(c, 'wage', v)), ys = Object.keys(p.wageNet).map(Number), y = Math.max(...ys), i = p.assume.inflation || 0, m = p.wageNet[y] / Math.pow(1 + i, y - b.future.from) / 12;
        return { v, t: T[v][0], s: ys.length < 2 ? `올해까지만 일해요` : v === 'peak' ? `마지막 ${Fut.PICK.peak.length}년에 ${Fut.PICK.peak.map(x => Math.round((1 - x) * 100)).join('·')}% 줄어요` : `${y - b.future.by}세 ${W}이 지금 돈으로 월 ${man(m)}`, base: v === d.wage }; });
    }
    if (k === 'spend') { const f1 = A.dropAfterRetireFactor ?? 1 - A.dropAfterRetire, f2 = A.dropAfter75Factor ?? 1 - A.dropAfter75, x = (f) => Math.round((1 - f) * 100);
      const P2 = Fut.PICK, quit = !!b.future && b.future.job === 'done', L = NUM.T.late, l1 = quit ? x(f1) : Math.max(x(f1), Math.round(P2.less * 100)), at = (n) => `${quit ? '' : `그만둔 뒤 ${l1}%, `}${L}세부터 ${Math.max(x(f2), l1, Math.round(n * 100))}% 덜 써요`, same = x(f1) === 0 && x(f2) === 0, d = (v) => v > 0 ? `${v}% 덜 써요` : v < 0 ? `${-v}% 더 써요` : '지금만큼 써요';
      return [{ v: 'base', t: same ? '지금만큼 계속 써요' : isOwn ? '내가 넣은 대로' : '적어 둔 대로', s: same ? '적은 생활비 그대로예요' : x(f1) === x(f2) ? `그만둔 뒤 ${d(x(f1))}` : `그만둔 뒤 ${d(x(f1))}. ${L}세부터 ${d(x(f2))}`, base: true }, ...(same ? [] : [{ v: 'none', t: '지금만큼 계속 써요', s: '적은 생활비 그대로예요' }]), ...(x(f2) < Math.round(P2.less75 * 100) ? [{ v: 'some', t: '조금씩 줄어요', s: at(P2.less75) }] : []), { v: 'much', t: '많이 줄어요', s: at(P2.much75) }]; }
    if (k === 'ret') { const r = A.returnRate; return [{ v: 'safe', t: '거의 예금으로', s: `세금 떼고 해마다 ${pc(Math.max(0, r + Fut.PICK.ret.safe))}` }, { v: 'base', t: '예금과 투자를 섞어요', s: `세금 떼고 해마다 ${pc(r)}`, base: true }, { v: 'grow', t: '투자를 많이 해요', s: `세금 떼고 해마다 ${pc(r + Fut.PICK.ret.grow)}. 줄어드는 해도 있어요` }]; }
    return [];
  }
  const Q = { wage: (c) => c.base.future.job === 'self' ? '앞으로 버는 돈은 어떻게 될까요?' : '앞으로 월급은 어떻게 될까요?', spend: () => '나이가 들면 쓰는 돈은 어떻게 될까요?', ret: () => '모은 돈은 어떻게 굴릴까요?' };
  const WHY = {
    wage: (c) => c.base.future.job === 'self' ? '버는 돈은 자료마다 달라서 물가만큼 오른다고 봤어요.' : `기본은 나이별 통계를 따랐어요. ${Fut.wageSay({ future: { ...c.base.future, wage: 'avg' } })}. 회사마다 달라요.`,
    spend: () => `안 고르면 적은 생활비를 그대로 써요. 「조금씩」과 「많이」의 비율은 나이 든 집의 지출 통계를 보고 앱이 정했어요. 병원비와 돌보는 비용이 드는 사람은 덜 줄어요.`,
    ret: () => '지난 20년 동안 예금은 세금을 떼면 해마다 2%쯤 불었어요. 투자는 더 불 수도, 줄 수도 있어요.' };
  const now = (k, c) => { const o = options(k, c), v = (N.apply(c.base, c.picks, c.E, c.year).answers)[k]; return o.find(x => x.v === v) || o.find(x => x.base); };
  // 고르는 단추. 오른쪽에 고르면 바뀌는 나이. data-set은 「내 상황」이 그대로 읽는다
  function body(k, c) {
    const cur = now(k, c).v, hz = hzOf(c.base);
    return `<div class="fu-list">${options(k, c).map(o => `<button class="pk-opt fu-op" aria-pressed="${o.v === cur}" data-set="${k}" data-val='${JSON.stringify(o.v)}'><span><b>${o.t}${o.base ? '<em>기본</em>' : ''}</b><small>${o.s}</small></span><strong class="num">${short(age(c, withPick(c, k, o.v)), hz)}</strong></button>`).join('')}</div><p class="small"><em class="ez-k">가정</em> ${WHY[k](c)}</p>`;
  }
  // 「내 상황」의 칸. 고르면 바뀌는 나이는 그 칸을 열 때만 셈함
  const TXT = { up: '물가보다 더 올라요', flat: '물가만큼 올라요', avg: '내 나이 평균대로', down: '물가보다 덜 올라요', peak: '곧 줄어요', none: '지금만큼 계속 써요', some: '조금씩 줄어요', much: '많이 줄어요', safe: '거의 예금으로', grow: '투자를 많이 해요' };
  const step = (k, a, S) => ({ t: k === 'wage' && S.base.future.job !== 'self' ? '앞으로 월급은 어떻게 될까요?' : Q[k]({ base: S.base }), short: a[k] === 'base' ? (k === 'spend' ? now('spend', { base: S.base, picks: {}, E: S.E, year: S.nowYear }).t : '섞어서 굴려요') : k === 'wage' && a[k] === 'avg' && S.base.future.job === 'self' ? TXT.flat : TXT[a[k]] || '',
    get b() { return body(k, { base: S.base, picks: S.picks, E: S.E, P: S.P, year: S.nowYear, wrap: (p) => withTries(p).profile }); } });

  // ---------- 첫 화면의 한 줄 ----------
  let memo = { key: '', v: null };
  function cached() { const key = JSON.stringify([isOwn ? own : isSample, picks, tries, localDay()]); if (memo.key !== key || memo.p !== baseProfile) memo = { key, p: baseProfile, v: { ...scenes(here()), ...(D(here()).spend === undefined || picks.spend === 'none' || !HelpUI.less().some(x => x > 0) ? {} : { flat: age(here(), { ...picks, spend: 'none' }) }) } }; return memo.v; }
  const eases = () => { const s = cached(), z = hzOf(baseProfile); return s.flat !== undefined && (s.flat ?? z + 1) !== (s.mid ?? z + 1); };   // 쓰는 돈이 안 줄면 나이가 달라지는 사람
  const n101 = (d, hz) => d === null ? hz + 1 : d;
  // 첫 화면 결론 칸의 나이는 「약 75세」와 「앞날에 따라 72~82세」 둘뿐. 내 숫자 때문에 달라지는 나이는 눌러 여는 화면에
  // now: 결론 나이(「약 59세」). 가정도 이 한 줄에 함께 적음
  function line(now = '') {
    const s = cached(), hz = hzOf(baseProfile);
    const f = s.bad === null ? `물가가 더 올라도 <b class="num">${hz}세까지</b> 남아요` : n101(s.bad, hz) === n101(s.good, hz) ? `물가나 이자가 달라져도 <b class="num">${now || '같은 나이'}</b>예요` : `물가가 많이 오르면 <b class="num">${short(s.bad === null || s.bad > hz ? null : s.bad, hz)}</b>, 덜 오르면 <b class="num">${short(s.good === null || s.good > hz ? null : s.good, hz)}</b>`;
    const fl = s.flat === undefined || n101(s.flat, hz) === n101(s.mid, hz) ? '' : '1';
    const own1 = quitNow() && fl;   // 이미 그만둔 사람에게는 물가보다 「지금처럼 쓰면」이 더 궁금함
    return `<button class="fu-line" id="fuBtn"><span>${own1 ? `지금처럼 계속 쓰면 <b class="num">${short(s.flat === null || s.flat > hz ? null : s.flat, hz)}${s.flat === null || s.flat > hz ? '' : '까지'}</b>` : f}<small><em class="ez-k">가정</em> ${asmTxt()}${res.summary.depletionAge === null ? '' : `. ${res.summary.depletionAge}세는 돈이 떨어지는 해라서, 그해 끝까지는 모자랄 수 있어요`}${fl && !own1 ? '. 눌러서 바꿔 볼 수 있어요' : ''}</small></span><i aria-hidden="true"></i></button>`;
  }
  // 예전 판에서 넣은 사람: 가정이 바뀌어 결론이 달라졌으면 한 번만 까닭을 알림
  // 판 1.4에서 월급·국민연금 가정이, 판 1.5에서 기초연금이, 판 1.7에서 맞벌이 배우자의 국민연금 어림이 들어감
  const SEEN = 'tp_fut_seen', SEEN2 = 'tp_bp_seen', SEEN3 = 'tp_sp_seen', SEEN4 = 'tp_aft_seen'; let old = undefined;
  const has = (k) => { try { return !!localStorage.getItem(k); } catch (e) { return true; } };
  const seen = () => { old = null; try { localStorage.setItem(SEEN, '1'); localStorage.setItem(SEEN2, '1'); localStorage.setItem(SEEN3, '1'); localStorage.setItem(SEEN4, '1'); } catch (e) {} };
  function note() {
    if (old === null || isSample) return ''; const fut = isOwn && !has(SEEN), bp = !has(SEEN2), sp = isOwn && !has(SEEN3) && !!(baseProfile.spouseNp && baseProfile.spouseNp.guess); const aft = isOwn && !has(SEEN4) && !HelpUI.less().some(x => x) && !('spend' in picks); if (!fut && !bp && !sp && !aft) { old = null; return ''; }
    if (old === undefined) { const keep = { ...Fut.RATE }; if (fut) Object.assign(Fut.RATE, Fut.OLD);
      try { const c = { ...here(), ...(isOwn ? { base: AllUI.fromOwn(own.a) } : {}) }; if (bp) c.base = { ...c.base, basic: false }; if (sp) c.base = { ...c.base, spouseNp: null }; if (aft) c.base = { ...c.base, assume: { ...c.base.assume, dropAfterRetire: Fut.PICK.less, dropAfter75: Fut.PICK.less75 } }; old = { d: age(c, picks) }; } catch (e) { old = null; } finally { Object.assign(Fut.RATE, keep); } }
    const now = cached().mid, hz = hzOf(baseProfile); if (!old || old.d === now) { seen(); return ''; }
    const why = [aft ? `전에는 ${quitNow() ? '' : `일을 그만두면 생활비를 ${Math.round(Fut.PICK.less * 100)}%, `}나이가 들면 ${Math.round(Fut.PICK.less75 * 100)}%까지 덜 쓴다고 쳤는데, 이제는 적은 그대로 셈해요.${quitNow() ? '' : ' 그만둔 뒤에 쓸 돈은 「숫자 고치기」에서 정할 수 있어요.'}` : '', bp && res.summary.basicFrom ? `${res.summary.basicFrom}세부터 받는 기초연금을 셈에 넣었어요.` : '', sp ? '배우자가 받을 국민연금을 어림해서 넣었어요.' : '', fut ? `${baseProfile.wageReal && baseProfile.future.job !== 'self' ? '월급은 나이에 따라 달라지고, ' : ''}국민연금은 받기 전까지 물가보다 조금 더 오른다고 가정을 바꿨어요.` : ''].filter(Boolean).join(' ');
    return `<div class="note ok fu-note"><span><b>예전에는 ${old.d ?? hz}세까지, 지금은 ${now ?? hz}세까지예요.</b> ${isOwn ? '넣은 숫자' : '시트 숫자'}는 그대로예요. ${why}${isOwn && own.a.big === null ? ' 자녀 결혼이나 차처럼 크게 나갈 돈은 아직 안 넣었어요. 「숫자 고치기」에서 넣으면 더 맞아요.' : ''}</span><button class="chip" id="fuSeen">알겠어요</button></div>`;
  }
  const bind = () => { on('fuBtn', open); on('fuSeen', () => { seen(); renderSummary(); }); };


  // ---------- 세 가지 앞날과 바꾸기 ----------
  const X = (a, hz, a0) => Math.max(0, Math.min(100, ((a ?? hz) - a0) / (hz - a0) * 100));
  const track = (lo, hi, mid, hz, a0, cls) => `<div class="fu-tr" role="img" aria-label="${range(lo, hi, hz)}"><i class="${cls || ''}" style="left:${X(lo, hz, a0)}%;width:${X(hi, hz, a0) - X(lo, hz, a0)}%"></i>${mid === undefined ? '' : `<u style="left:${X(mid, hz, a0)}%"></u>`}</div>`;
  const axis = (hz, a0) => `<div class="ez-ax" style="margin-top:0"><span>${a0}세</span><span>${hz}세</span></div>`;
  function item(k, c) {
    if (k === 'infl') { const a = N.apply(c.base, c.picks, c.E, c.year).answers.infl, ch = a !== D(c).infl; return `<button class="fu-it" data-fu="infl"><span><small>물가</small><b>해마다 ${a / 10}% 올라요</b>${ch ? '<em class="ch">바꿨어요</em>' : ''}</span><i aria-hidden="true"></i></button>`; }
    const o = now(k, c); return `<button class="fu-it" data-fu="${k}"><span><small>${k === 'wage' && c.base.future.job === 'self' ? '앞으로 버는 돈' : NAME[k]}</small><b>${o.t}</b>${o.base ? '' : '<em class="ch">바꿨어요</em>'}<small>${o.s}</small></span><i aria-hidden="true"></i></button>`;
  }
  const keys = (b) => [canWage(b) && 'wage', 'spend', 'ret', 'infl'].filter(Boolean);
  const changed = () => ['wage', 'spend', 'ret', 'infl'].some(k => k in picks);
  const save = () => { savePicks(); recompute(); renderAll(); };
  const cl = (a, hz) => a > hz ? null : a;
  function open() {
    const rough = isOwn ? ownB.est.filter(e => ['living', 'sev', 'np'].includes(e.k)).map(e => e.name) : [], c = here(), s = cached(), hz = hzOf(baseProfile), a0 = nowYear() - F.by, g = mainRange(), et = isOwn && !F.sum.tight && (estTop() || {}).v != null ? estTop() : null, i = profile.assume.inflation || 0, S = Fut.SCENE, r = profile.assume.returnRate, w = canWage(baseProfile), W = w && baseProfile.future.job === 'self' ? '버는 돈' : '월급';
    const row = (n, t, v, on) => `<div class="fu-row${on ? ' on' : ''}"><span><b>${n}</b><small>${t}</small></span><strong class="num">${short(v, hz)}</strong></div>`;
    const say = (x) => `물가 ${pc(Math.max(0, i + x.infl / 1000))}, 불어나는 비율 ${pc(r + x.ret)}${w ? `, ${W}은 보통보다 해마다 ${pc(Math.abs(x.wage))}p ${x.wage > 0 ? '더' : '덜'} 올라요` : ''}. ${isOwn ? '국민연금과 ' : ''}기초연금 기준은 ${pc(Math.abs(x.np))}p ${x.np > 0 ? '더' : '덜'} 올라요`;
    sheet('물가와 이자에 따라 달라져요', `<p>앞날은 아무도 몰라서, 나이 하나만 믿지 않게 셋으로 보여 드려요.</p>
      <div>${track(s.bad, s.good, s.mid, hz, a0)}${axis(hz, a0)}</div>
      <div>${row('넉넉할 때', say(S.good), s.good)}${row('보통', `물가 ${pc(i)}, 불어나는 비율 ${pc(r)}`, s.mid, true)}${row('빠듯할 때', say(S.bad), s.bad)}${s.flat === undefined || n101(s.flat, hz) === n101(s.mid, hz) ? '' : row('쓰는 돈이 안 줄 때', `그만둔 뒤에도 지금만큼 쓸 것 같으면 이쪽을 봐요`, s.flat)}</div>
      ${g && g.lo !== g.hi ? `<h3>나이가 달라지는 까닭은 두 가지예요</h3><div><div class="fu-row" style="border:0;padding-bottom:4px"><span><b>내 숫자가 조금 틀려서</b></span><strong class="num">${range(g.lo, g.hi, hz)}</strong></div>${track(cl(g.lo, hz), cl(g.hi, hz), undefined, hz, a0, 'g')}<p class="small">${rough.length ? `${rough.join(', ')}${tail(rough[rough.length - 1]) ? '을' : '를'} 어림했어요. 진짜 값을 넣으면 좁아져요.` : '생활비가 조금 달라도 나이가 바뀌어요.'}</p>${et ? `<button class="ez-if" id="fuEst" style="margin-top:8px"><span>${esc(et.name)}${tail(et.name) ? '이' : '가'} ${esc(et.text)}</span><i aria-hidden="true"></i></button>` : ''}</div><div><div class="fu-row" style="border:0;padding-bottom:4px"><span><b>앞날을 몰라서</b></span><strong class="num">${range(s.bad, s.good, hz)}</strong></div>${track(s.bad, s.good, undefined, hz, a0)}<p class="small">물가${w ? `와 ${W}` : '와 이자'}${w && W === '월급' ? '은' : w ? '은' : '는'} 아무도 몰라요. 해마다 다시 보면 돼요.</p></div>` : ''}
      <h3>내 생각대로 바꾸기</h3><p class="small">안 바꿔도 돼요. 바꾸면 결론이 바로 달라져요.</p><div>${keys(baseProfile).map(k => item(k, c)).join('')}</div>
      ${changed() ? '<button class="chip" id="fuReset">기본값으로 되돌리기</button>' : ''}
      <p class="small"><em class="ez-k">가정</em> 넉넉할 때와 빠듯할 때는 지난 25년에 있었던 물가와 월급을 보고 앱이 정했어요. 그렇게 될 확률은 아니에요.</p><button class="chip" id="fuAsm">가정 모두 보기</button>`, (d) => {
      d.querySelectorAll('[data-fu]').forEach(b => b.onclick = () => b.dataset.fu === 'infl' ? inflSheet() : ask(b.dataset.fu));
      on('fuAsm', assumeSheet); if (et) on('fuEst', () => { closeSheet(); fixNum(et.k); });
      on('fuReset', () => { const n = { ...picks }; for (const k of ['wage', 'spend', 'ret', 'infl']) delete n[k]; picks = n; save(); open(); });
    });
  }
  function ask(k) {
    const c = here(), s = cached(), hz = hzOf(baseProfile), a0 = nowYear() - F.by, d0 = age(c, withPick(c, k, D(c)[k])), ch = k in picks;
    sheet(Q[k](c), `<div class="ez-out" aria-live="polite"><span>${ch ? `기본은 ${short(d0, hz)}` : '지금 기본값이에요'}</span><b class="big num">${long(s.mid, hz)}</b><small>앞날에 따라 ${range(s.bad, s.good, hz)}</small></div>
      ${body(k, c)}<button class="chip" id="fuAll">앞날 모두 보기</button>`, (d) => {
      d.querySelectorAll('[data-set]').forEach(b => b.onclick = () => { picks = withPick(c, k, JSON.parse(b.dataset.val)); save(); const D0 = document.getElementById('whyDlg'), t = D0.scrollTop; ask(k); D0.scrollTop = t; });
      on('fuAll', open);
    });
  }
  return { eases, line, note, seen, bind, open, ask, step, canWage, scenes, scenesNow: () => cached(), range };
})();
