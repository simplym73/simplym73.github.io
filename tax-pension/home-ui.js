/* 세금·연금 미리 준비 앱 — 집 카드: 「지금 집에 계속 살고 싶어요?」를 먼저 묻고 그대로·주택연금·작은 집을 한 표로 (26.12.27, 판 2.0.2)
 * 셈은 home-paths.js. 답(계속 살래요·옮겨도 괜찮아요)은 이 폰에만 두고, 첫 화면이 무엇을 먼저 권할지만 바꾼다. index.html·easy-ui.js·parts-ui.js·house-ui.js의 함수를 함께 쓴다.
 */
'use strict';
const STAYS = ['stay', 'move'], homeStay = () => { const v = ls.get(pickKey() + '_stay'); return STAYS.includes(v) ? v : null; };
const HomeUI = (() => {
  let key = '', val = null, cmpOpen = false;
  const data = () => { const k = pvKey; if (k !== key || !val) { key = k; val = HomePaths.build({ E, P, N: TaxPensionScenario, HP, base: baseProfile, picks, tries, Y: nowYear(), at: PV.by_.home && PV.by_.home.hp && PV.by_.home.st === 'long' ? PV.by_.home.at : null }); } return val; };
  const can = (c) => !!c && c.why !== 'ask' && c.why !== 'nohome' && !!data();
  const mon = (v) => { const m = Math.round(v / 1e4), e = Math.floor(m / 1e4), r = m % 1e4; return e ? `${e}억${r ? ` ${r.toLocaleString('ko-KR')}만` : ''}` : `${m.toLocaleString('ko-KR')}만`; };
  const cell = (v) => v >= 1e8 ? `${(Math.round(v / 1e7) / 10).toLocaleString('ko-KR')}억` : mon(v);   // 표 칸은 좁아서 1.9억처럼 짧게
  const NM = (h) => ({ A: h.planHp ? '안 받으면' : '그대로', B: '주택연금', C: h.C && h.C.kind === 'sell' ? '전세로' : '작은 집' });
  const active = () => tries.find(t => t.on && t.id !== 'gift') ? (picks.hpOn && tries.find(t => t.on && t.id === 'down' && t.a.hp) ? 'D' : 'C') : picks.hpOn ? 'B' : null;
  function table(h, col) {
    const N = NM(h), ks = ['A', 'B', 'C'].filter(k => h[k]), row = (n, f) => `<tr><th scope="row">${n}</th>${ks.map(k => `<td class="num${k === col ? ' me' : ''}">${f(h[k], k)}</td>`).join('')}</tr>`;
    return `<div class="hp-w"><table class="hp-t"><thead><tr><td></td>${ks.map(k => `<th scope="col"${k === col ? ' class="me"' : ''}>${N[k]}</th>`).join('')}</tr></thead><tbody>
      ${row('돈이 버티는 나이', x => `<b>${ageB(x.dep).replace('까지', '')}</b>`)}${row('다달이 받는 돈', x => x.month ? mon(x.month) : '없음')}${row('한 번에 생기는 돈', x => x.cash > 0 ? cell(x.cash) : x.cash < 0 ? `${cell(-x.cash)} 더 들어요` : '없음')}${row(`${h.T}세까지 모자람`, x => x.short ? cell(x.short) : '없음')}${row('물려줄 집 몫', x => x.left ? cell(x.left) : '거의 없음')}${row('이사', x => x.moveAge ? `${x.moveAge}세에` : '안 해요')}</tbody></table></div>`;
  }
  const NOTE = (h) => `<p class="small"><em class="ez-k">가정</em> 집값은 물가만큼 오르고, 금액은 요즘 물건값에 맞춰 바꾼 돈이에요. 물려줄 몫은 ${h.T}세 때예요.${h.B ? ` 주택연금은 처음 보증료로 집값의 ${p10(NUM.n('HB_FEE_FIRST'))}, 그 뒤 이자와 보증료로 한 해 ${p10(HomePaths.RATE)}를 뺐어요.` : ''}</p>`;
  const NOHP = (h) => h.B ? '' : h.no === 'high' ? `주택연금은 집의 공시가격이 ${AddIncome.LINE / 1e8}억원을 넘어서 못 들어요.` : h.no === 'many' ? `집을 모두 더한 공시가격이 ${AddIncome.LINE / 1e8}억원을 넘어서, 주택연금을 받으려면 한 채를 팔아야 해요.` : '';
  const ban = (cls, small, big, sub) => `<div class="hp-ban ${cls}"><small>${small}</small><b>${big}</b>${sub ? `<p>${sub}</p>` : ''}</div>`;
  const BUT = { B: () => `다달이 받는 돈이 평생 그대로라, 물가가 오르면 그 돈으로 살 수 있는 것이 줄어요. 물려줄 몫도 줄어요. 중간에 그만두면 받은 돈과 이자, 보증료를 한꺼번에 갚아야 해요.${hasSp() ? ' 배우자가 나보다 어리면 더 적게 받아요.' : ''}`, C: (h) => `집값이 물가만큼 안 오르면 덜 늘어요. ${h.C.kind === 'sell' ? '전세금은 이사할 때까지 못 쓰는 돈이에요.' : '파는 세금과 비용, 새 집을 살 때 드는 돈은 이미 뺐어요.'}`, D: () => '두 가지를 다 하는 거라 이사도 하고 물려줄 몫도 줄어요. 옮긴 다음에 주택연금을 새로 신청해요.' };
  const gainOf = (h, x) => `${h.A.dep === x.dep ? `돈이 떨어지는 나이는 ${ageB(x.dep).replace('까지', '')}로 같아요` : `돈이 버티는 나이 ${ageB(h.A.dep).replace('까지', '')} → ${ageB(x.dep).replace('까지', '')}`}`;

  function show(box, c) {
    const h = data(), st = homeStay(), on = active(), fine = h.A.dep > h.hz && !on, rec = on || HomePaths.first(h, st), no = NOHP(h), z = h.hz;
    const seg = `<div class="card hp-q"><h3>지금 집에 계속 살고 싶어요?</h3><div class="sy-k" role="group">${[['stay', '네, 계속 살래요'], ['move', '옮겨도 괜찮아요']].map(([k, t]) => `<button data-stay="${k}" aria-pressed="${st === k}">${t}</button>`).join('')}</div></div>`;
    const hpSay = (x) => `${gainOf(h, x)}.${x.dep > z ? '' : ' <b>그 뒤에도 연금은 평생 나와요</b>'}`;
    const top = fine ? ban('keep', '집을 안 옮겨도', `${z}세까지 돈이 남아요`, h.planHp ? '주택연금을 안 받아도 남아요.' : '집은 그대로 살다가 물려줄 수 있어요.')
      : on === 'D' ? ban('on', '지금 해 보는 중이에요', '작은 집으로 옮기고 주택연금까지', `돈이 버티는 나이 ${ageB(h.A.dep).replace('까지', '')} → ${ageB(PV.dep).replace('까지', '')}`)
      : on === 'B' && h.B ? ban('on', '지금 해 보는 중이에요', `${h.B.at}세부터 주택연금, 월 ${mon(h.B.month)}원`, hpSay(h.B))
      : on === 'C' && h.C ? ban('on', '지금 해 보는 중이에요', `${h.C.moveAge}세에 ${h.C.kind === 'sell' ? '집을 팔고 전세로' : '작은 집으로'}`, `${gainOf(h, h.C)}.`)
      : rec === 'B' ? ban('good', h.planHp ? '집을 안 옮기고, 지금 계획대로' : '집을 안 옮기고', `${h.B.at}세부터 주택연금, 월 ${mon(h.B.month)}원`, hpSay(h.B))
      : rec === 'C' ? ban('good', '작은 집으로 옮기면', `${mon(h.C.cash)}원이 생겨요`, `${h.C.moveAge}세에 지금 집의 ${h.C.size}%짜리로. ${gainOf(h, h.C)}`)
      : st === 'stay' ? ban('keep', '그대로 살면', upTo(h.A.dep), no || (h.B ? '주택연금을 받아도 돈이 떨어지는 나이는 같아요.' : ''))
      : st === 'move' ? ban('keep', '옮겨도', `돈이 떨어지는 나이는 ${ageB(h.A.dep).replace('까지', '')}로 같아요`, no)
      : ban('good', '집을 쓰면 더 버틸 수 있어요', [h.B && h.B.dep > h.A.dep ? `주택연금 ${ageB(h.B.dep).replace('까지', '')}` : '', h.C && h.C.dep > h.A.dep ? `${NM(h).C} ${ageB(h.C.dep).replace('까지', '')}` : ''].filter(Boolean).join(', ') || upTo(h.A.dep), `그대로 살면 ${upTo(h.A.dep)}. 위에서 고르면 맞는 쪽을 먼저 보여 드려요`);
    const d = !on && !fine && h.D && h.D.dep > h.A.dep ? `<div class="card"><h3>하나로 모자라면 이렇게도 돼요</h3><p>${h.D.moveAge}세에 작은 집으로 옮기고, 그 집으로 ${h.D.at}세부터 주택연금을 받으면 ${upTo(h.D.dep)}.</p><button class="chip" id="hpBoth">둘 다 넣어 셈해 보기</button></div>` : '';
    const go = on ? '<button class="primary ow-c try" id="hpOff">원래대로 되돌리기</button>' : rec === 'B' && h.B.pick ? '<button class="primary ow-c" id="hpGo">주택연금으로 셈해 보기</button>' : rec === 'C' ? '<button class="primary ow-c" id="hpGo">작은 집으로 셈해 보기</button>' : '';
    const link = [rec === 'B' || on === 'D' ? ['hpAgeBtn', '주택연금 받는 나이 바꾸기'] : null, rec === 'C' || on === 'D' ? ['hpSize', '옮기는 때와 크기 바꾸기'] : null, Estate.idle(profile).length ? ['hpIdle', '세 준 집이나 땅을 팔면 보기'] : null].filter(Boolean);
    const cmp = `<div class="card" data-noasm="1"><h3>나란히 보기</h3>${table(h, on === 'D' ? null : rec)}${no && st !== 'stay' ? `<p class="small">${no}</p>` : ''}${NOTE(h)}</div>`;
    box.innerHTML = `<div class="ez-col"><div class="hs-back"><button class="pk-x" id="ptBack" aria-label="뒤로">‹</button><h2>집</h2></div>
      ${fine ? top : on ? top : seg + top}
      ${fine ? `<details class="card pt-more" id="hpCmp"${cmpOpen ? ' open' : ''}><summary><span>그래도 견줘 보기<small>주택연금이면 다달이 얼마인지, 어디에 묻는지 봐요</small></span></summary>${table(h, null)}${no ? `<p class="small">${no}</p>` : ''}${NOTE(h)}${h.B && !on ? HelpUI.steps(c, 'B') : ''}</details>` : cmp}
      ${d}${go}${link.length ? `<div class="chips">${link.map(([id, t]) => `<button class="chip" id="${id}">${t}</button>`).join('')}</div>` : ''}
      ${rec && !fine ? `<details class="card pt-more"><summary><span>조심할 것</span></summary><p>${BUT[rec](h)}</p></details>` : ''}
      ${fine && !on ? '' : rec ? HelpUI.steps(c, rec) : (h.B && h.B.dep > h.A.dep || h.C && h.C.dep > h.A.dep) ? `<details class="card pt-more"><summary><span>진짜로 하려면<small>어디에 연락하는지 봐요</small></span></summary>${h.B && h.B.dep > h.A.dep ? HelpUI.steps(c, 'B') : ''}${h.C && h.C.dep > h.A.dep ? HelpUI.steps(c, 'C') : ''}</details>` : ''}${tipsBox('home')}<button class="chip" id="ptAllNum">이 숫자 자세히</button><p class="small" style="text-align:center;margin:0">눌러도 진짜 돈은 안 움직여요</p></div>`;
    on_('ptAllNum', () => HelpUI.num(c, rec && rec !== 'D' && h[rec] ? gainOf(h, h[rec]) : `돈이 버티는 나이 ${upTo(PV.dep)}`));
    const redo = () => { savePicks(); saveTries(); recompute(); renderAll(); window.scrollTo(0, 0); }, clean = () => { const q = { ...picks }; delete q.hpOn; delete q.hpAge; return q; }, noMove = () => tries.filter(t => t.id === 'gift'), put = (t) => [...noMove(), { id: 'down', on: true, a: { ...t.a } }];
    on_('ptBack', closePart); box.querySelectorAll('[data-stay]').forEach(b => b.onclick = () => { ls.set(pickKey() + '_stay', b.dataset.stay); renderSummary(); renderHouse(); });
    on_('hpGo', () => { if (rec === 'B') { picks = { ...clean(), ...h.B.pick }; tries = noMove(); } else { picks = clean(); tries = put(h.C); } redo(); });
    on_('hpBoth', () => { picks = { ...clean(), ...h.D.pick }; tries = put(h.D); redo(); });
    on_('hpOff', () => { picks = clean(); tries = noMove(); redo(); });
    on_('hpAgeBtn', () => openPick('one', 'home')); on_('hpSize', () => openHouse(h.C && h.C.kind === 'sell' ? 'sell' : 'down')); on_('hpIdle', () => EstateUI.sellSheet());
    const cd = document.getElementById('hpCmp'); if (cd) cd.ontoggle = () => { cmpOpen = cd.open; };
  }
  const on_ = (id, f) => { const e = document.getElementById(id); if (e) e.onclick = f; };
  // 「집·상속」 첫 화면의 결론: 집 카드와 같은 판단을 짧게
  function houseHero() {
    computeParts(); const c = PV.by_.home; if (!can(c) || c.st !== 'long') return null; const q = '집이 노후에 얼마나 도움 될까요?', go = (t, s) => todoCard({ id: 'hTodo', title: t, sub: s });
    if (c.hp) return hero(q, '집에 그대로 살면서', `주택연금으로 <em>${c.to > PV.hz ? `${PV.hz}세까지` : `${c.gain}년 더`}</em>`) + go('나란히 견줘 보기', '그대로, 주택연금, 작은 집을 한 표로 봐요.');
    if (c.both) return hero(q, '주택연금이나 작은 집으로', c.to > PV.hz ? `<em>${PV.hz}세</em>까지 남아요` : `<em>${c.gain}년까지 더</em> 써요`) + go('나란히 견줘 보기', '집에 계속 살고 싶은지부터 골라요.');
    return null;
  }
  return { can, show, houseHero, data, NM };
})();
