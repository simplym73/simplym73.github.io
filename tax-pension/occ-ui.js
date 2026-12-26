/* 세금·연금 미리 준비 앱 — 공무원·사학·군인연금 넣는 화면 (26.12.26, 판 2.0)
 * - 나: 국민연금 질문 밑의 한 줄을 누른 사람만 질문이 바뀐다. 배우자: 마지막 칸의 「배우자 공무원연금」.
 * - 이미 받고 있는 사람은 금액만, 다니는 사람은 들어간 해까지, 그만두고 기다리는 사람은 그만둔 해까지 묻는다.
 * - 셈은 occ.js, 답은 own.js. say-ui.js·own-ui.js의 함수(bigStep·grid·kv2)를 함께 쓴다.
 */
'use strict';
const OccUI = (() => {
  const KEY = { me: { occ: 'occ', st: 'occSt', join: 'occJoin', quit: 'occQuit', won: 'gov' }, sp: { occ: 'spOcc', st: 'spOccSt', join: 'spOccJoin', quit: 'spOccQuit', won: 'spGov' } }, BASE = 2500000;
  const YEARS = ['occJoin', 'occQuit', 'spOccJoin', 'spOccQuit'], whoOf = (k) => /^sp/.test(k) ? 'sp' : 'me';
  const outOf = (a, who) => who === 'me' ? a.by + gOf(a).quit : a.spouseUntil ?? Math.max(nowYear(), (a.spBy || a.by) + NUM.n('AS_SP_UNTIL'));
  const get = (a, who) => OwnProfile.occOf({ ...a, by: a.by || 1975 }, who, nowYear(), outOf({ ...a, by: a.by || 1975 }, who));
  const name = (a, who) => Occ.PEN[a[KEY[who].occ]];
  const val = (a, who) => { const o = get(a, who); return o && o.monthly ? `월 ${man(o.monthly)}` : '못 받아요'; };
  // 켜고 끄기. 나는 국민연금을 「없어요」로 바꾸고, 끄면 되돌림
  function turn(a, who, on) {
    const k = KEY[who]; for (const x of Object.values(k)) a[x] = null;
    if (on) { a[k.occ] = 'gov'; a[k.won] = BASE; a[k.join] = Math.min(nowYear(), (who === 'me' ? a.by : a.spBy || a.by) + Occ.JOIN.gov); }
    if (who === 'me') { if (on) { Q.npWas = { np: a.np, worked: a.worked }; a.np = 0; a.worked = null; } else { a.np = Q.npWas ? Q.npWas.np : null; a.worked = Q.npWas ? Q.npWas.worked : null; Q.npWas = null; Q.know.np = undefined; } }
  }
  const btn = (who, f, v, on, l, s) => `<button data-oc="${who}" data-f="${f}" data-v="${v}" aria-pressed="${on}">${l}${s ? `<small>${s}</small>` : ''}</button>`;
  function body(a, who) {
    const k = KEY[who], o = get(a, who), Y = nowYear(), by = o.by, works = who === 'me' ? a.job !== 'done' : a.spouse === 'work', mil = o.kind === 'mil', pay = who === 'me' ? a.pay : a.spousePay, won = a[k.won], leave = mil ? '전역' : '그만';
    const st = [['now', '받고 있어요'], ...(works ? [['job', '아직 다녀요']] : []), ...(mil ? [] : [['left', '그만뒀어요']])], ys = [1985, 1990, 1995, 2000, 2005, 2010, 2015, 2020].filter(y => y >= by + 18 && y <= by + 45 && y <= Y).slice(0, 5);
    const yr = (f, v, lo, hi) => bigStep(f, `${v}년`, v, lo, hi);
    const amt = o.guess ? kv2([['세금 떼기 전 월급', `약 ${man(Rough.gross(pay || 0))}`], [mil ? '전역할 때까지 복무한 햇수' : '그만둘 때까지 다닌 햇수', `${Math.round(Occ.years(o.join, o.R))}년`], ['어림한 연금', o.monthly ? `약 월 ${man(o.monthly)}` : '못 받아요', true]]) + `<p class="small"><em class="ez-k">가정</em> 평생 평균 소득을 지금 월급의 ${NUM.n('AS_OCC_AVG') * 100}%로 봐요. 정확한 금액은 공단의 「예상 연금」에 나와요.</p><button class="chip" data-oc="${who}" data-f="know" data-v="1">금액을 알아요</button>`
      : bigStep(k.won, '월 ' + man(won), won, ...LIMS.gov) + grid(k.won, won, 4) + `<p class="small">세금 떼기 전 금액이에요.${o.st === 'now' ? '' : ' 지금 돈 기준으로 넣어요.'}</p>` + (o.st === 'job' && pay ? `<button class="chip" data-oc="${who}" data-f="know" data-v="0">금액을 몰라요</button>` : '');
    const when = o.from === null ? `<p class="note warn">${o.need}년을 못 채우면 다달이 나오는 연금이 없어요. 국민연금과 기간을 이으면 받을 수도 있으니 공단에 물어봐요.</p>`
      : `<p class="note ok"><b>${o.st === 'now' ? '지금부터 계속' : `${o.from - by}세(${o.from}년)부터 월 ${man(o.monthly)}을`} 받아요.</b> ${o.st === 'now' ? '해마다 물가만큼 올라요.' : mil ? '20년 넘게 복무하면 나이와 상관없이 전역한 다음부터 나와요.' : o.why === 'old' ? '오래 다녀서 그만두면 바로 나와요.' : o.age === 60 && o.join <= 1995 ? '95년까지 들어간 사람은 60세부터예요.' : '그만두는 해에 따라 나이가 정해져요.'}${o.st === 'job' ? ` <em class="ez-k">가정</em> ${o.R - by}세(${o.R}년)에 ${leave}${mil ? '할' : '둘'} 때예요.` : ''}</p>`;
    return `<div class="ow-g sy-t two" style="--n:2">${btn(who, 'kind', 'gov', !mil, '공무원·교사', '사립학교도')}${btn(who, 'kind', 'mil', mil, '군인', '장교·부사관')}</div>`
      + (st.length > 1 ? `<h3>지금 받고 있어요?</h3><div class="ow-g" style="--n:${st.length > 2 ? 3 : 2}">${st.map(([x, l]) => btn(who, 'st', x, o.st === x, l)).join('')}</div>` : '')
      + `<h3>한 달에 얼마 받아요?</h3>${amt}`
      + (o.st === 'now' ? '' : `<h3>몇 년에 들어갔어요?</h3>${yr(k.join, o.join, by + 15, Y)}<div class="ow-g" style="--n:${ys.length || 1}">${ys.map(y => btn(who, 'join', y, o.join === y, y)).join('')}</div>`)
      + (o.st === 'left' ? `<h3>몇 년에 그만뒀어요?</h3>${yr(k.quit, o.R, o.join, Y)}` : '')
      + when + `<p class="small">기초연금은 ${a.spouse && a.spouse !== 'none' ? '부부 모두' : ''} 못 받는 것으로 셈해요.</p>`.replace('은  못', '은 못')
      + (who === 'me' ? (a.np ? `<h3>따로 받는 국민연금</h3>${bigStep('np', '월 ' + man(a.np), a.np, 5 * W, LIMS.np[1])}<button class="chip" data-oc="me" data-f="np" data-v="0">국민연금은 없어요</button>` : `<button class="chip" data-oc="me" data-f="np" data-v="1">국민연금도 따로 받아요</button>`) + `<button class="chip" data-oc="me" data-f="off" data-v="1">공무원·교사·군인이 아니에요</button>` : '');
  }
  function bind(el, a, again, show) {
    el.querySelectorAll('[data-oc]').forEach(b => b.onclick = () => {
      const who = b.dataset.oc, k = KEY[who], f = b.dataset.f, v = b.dataset.v, o = a[k.occ] ? get(a, who) : null;
      if (f === 'on') { turn(a, who, true); again(); return show(); }
      if (f === 'off') { turn(a, who, false); again(); return show(); }
      if (f === 'kind' && v !== a[k.occ]) { const by = o.by; if (a[k.join] === null || a[k.join] === by + Occ.JOIN[a[k.occ]]) a[k.join] = Math.min(nowYear(), by + Occ.JOIN[v]); a[k.occ] = v; }
      if (f === 'st') { a[k.st] = v; a[k.quit] = v === 'left' ? a[k.quit] ?? nowYear() - 1 : null; if (v !== 'job' && !a[k.won]) a[k.won] = BASE; }
      if (f === 'join') a[k.join] = Number(v);
      if (f === 'know') a[k.won] = v === '1' ? Math.max(LIMS.gov[0], Math.round((o.monthly || BASE) / 5e4) * 5e4) : null;
      if (f === 'np') a.np = v === '1' ? 500000 : 0;
      again();
    });
  }
  const cur = (a, k) => { const o = get(a, whoOf(k)); return /Join/.test(k) ? o.join : o.R; };
  const lim = (a, k) => { const o = get(a, whoOf(k)); return /Join/.test(k) ? [o.by + 15, nowYear()] : [o.join, nowYear()]; };
  const line = '<button class="oc-ln" data-oc="me" data-f="on" data-v="1">공무원·교사·군인이면 여기를 눌러요</button>';
  return { KEY, YEARS, get, name, val, turn, body, bind, cur, lim, line };
})();
