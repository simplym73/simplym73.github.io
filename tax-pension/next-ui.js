/* 세금·연금 미리 준비 앱 — 결론 밑 「한 달 얼마면 100세까지」, 챙길 일, 결과 글로 복사, 내 금액 보러 가기 (26.12.29)
 * 셈과 순서는 enough.js·todos.js·share-text.js. 여기서는 글과 모양만. index.html·easy-ui.js·parts-ui.js의 함수를 함께 쓴다.
 */
'use strict';
const NextUI = (() => {
  // ---------- 1. 한 달에 얼마면 끝까지 ----------
  const N = TaxPensionScenario, Fut = TaxPensionFuture; let memo = { key: '', v: {} };
  const EN = { good: '넉넉할 때', mid: '보통', bad: '빠듯할 때' };
  function enough(scene = 'mid') {
    const { living, ...rest } = picks, key = JSON.stringify([isOwn ? own : isSample, rest, tries, localDay(), nowOf()]);
    if (memo.key !== key || memo.p !== baseProfile) memo = { key, p: baseProfile, v: {} };
    if (!memo.v[scene]) {
      const Y = nowYear(), D = N.defaults(baseProfile, E, Y), pk = scene === 'mid' ? picks : Fut.scenePicks(picks, D, scene);
      const none = (v) => P.run(E, withTries(N.apply(baseProfile, { ...pk, living: v }, E, Y).profile).profile, { quiet: true }).summary.depletionAge === null, now = nowOf();
      memo.v[scene] = Enough.judge(Enough.most(none, now), now, scene === 'mid' ? res.summary.depletionAge === null : none(now));
    }
    return memo.v[scene];
  }
  const nowOf = () => picked.answers.living, HZ = () => profile.assume.horizonAge || 100;
  // 글에 넣는 한 줄(금액이 들어 있어서, 금액을 넣겠다고 고른 사람의 글에만 씀)
  const rough = () => isOwn && ownB.est.length > 0 ? '약 ' : '';   // 어림한 칸이 있으면 결론 나이처럼 「약」을 붙임
  const ease = () => FutureUI.eases() ? '나이 들며 덜 쓰는 것으로 치면, ' : '';
  const sayOf = (r, b = (x) => x) => r.st === 'cut' ? `한 달 생활비 ${man(r.now)}을 ${rough()}${b(man(r.to))}으로 줄이면 ${HZ()}세까지 가요` : r.st === 'spare' ? r.to > r.now ? `${ease()}지금 한 달 ${rough()}${b(man(r.to))}까지 쓰면 ${HZ()}세까지 가요` : `한 달 ${b(man(r.now))}이면 ${HZ()}세까지 딱 맞아요` : r.st === 'hard' ? `생활비만 줄여서는 ${HZ()}세까지 가기 어려워요` : '';
  function line() { const r = enough(), t = r.st === 'cut' ? `생활비를 월 ${rough()}<b class="num">${man(r.now - r.to)}</b>${PV.first && PV.first.k === 'living' && PV.first.now - PV.first.act > r.now - r.to ? '만 줄여도' : ' 줄이면'} ${HZ()}세까지 가요<small>한 달 ${man(r.now)} → ${man(r.to)}</small>` : sayOf(r, (x) => `<b class="num">${x}</b>`); return t ? `<button class="fu-line" id="nxEn"><span>${t}</span><i aria-hidden="true"></i></button>` : ''; }
  // 따로 넣은 돈은 이 밖에 더 나감, 버는 돈보다 많이 쓰는 셈이면 그 말도(글18)
  const sepOut = () => profile.ending || (profile.big || []).length ? ' 대출이나 큰돈처럼 따로 넣은 돈은 이 밖에 더 나가요.' : '';
  const more = () => { const r0 = res.rows.find(r => !r.part), r = enough(), i = r0 ? (r0.wage + (r0.spouseWage || 0)) / 12 : 0; return i > 0 && r.to > i ? ` 지금 버는 돈 월 ${man(i)}보다 많아서, 그만큼은 모은 돈을 꺼내 쓰는 셈이에요.` : ''; };
  const cell = (r) => r.st === 'free' ? '걱정 없어요' : r.to > 0 ? man(r.to) : '어려워요';
  // 다른 계획(p)에서 끝까지 가는 한 달 생활비. 나이 견주는 표에서 씀
  function mostOf(p, pk) { const Y = nowYear(), x = { ...pk }; delete x.living; try { return Enough.most((v) => P.run(E, withTries(N.apply(p, { ...x, living: v }, E, Y).profile).profile, { quiet: true }).summary.depletionAge === null, nowOf()); } catch (e) { return 0; } }
  function open() {
    const r = enough(), hz = HZ(), S = { good: enough('good'), mid: r, bad: enough('bad') }, i = p10(profile.assume.inflation || 0), k = picks.living !== undefined;
    const why = r.st === 'cut' ? `지금은 한 달 ${man(r.now)}을 쓰는 계획이에요. 지금부터 ${man(r.now - r.to)} 덜 쓰면 모아 둔 돈이 ${hz}세까지 남아요.` : r.st === 'spare' ? r.to > r.now ? `지금은 한 달 ${man(r.now)}을 쓰는 계획이에요. ${man(r.to - r.now)} 더 써도 ${hz}세까지 가요.${sepOut()}${more()} 크게 아플 때나 물려줄 돈은 따로 생각해 주세요.` : `지금 쓰는 만큼이 ${hz}세까지 가는 끝이에요. 더 쓰면 모자라요.` : r.to > 0 ? `셈으로는 한 달 ${man(r.to)}인데, 지금보다 너무 많이 줄여야 해서 권하지 않아요. 집, 일, 연금 받는 때도 함께 바꾸면 덜 줄여도 돼요.` : '생활비를 다 줄여도 다른 나갈 돈 때문에 모자라요. 집, 일, 연금 받는 때를 함께 봐야 해요.';
    sheet(`한 달에 얼마 쓰면 ${hz}세까지 갈까요?`, `<p>${why}</p>
      <h3>앞날에 따라 달라요</h3><div>${['good', 'mid', 'bad'].map(s => `<div class="fu-row${s === 'mid' ? ' on' : ''}"><span><b>${EN[s]}</b><small>${s === 'mid' ? '첫 화면에 보이는 금액이에요' : s === 'good' ? '물가가 덜 오르고 월급과 연금이 더 오르면' : '물가가 더 오르고 월급과 연금이 덜 오르면'}</small></span><strong class="num">${cell(S[s])}</strong></div>`).join('')}</div>${isOwn ? '<button class="chip" id="nxLiv">내 생활비 고치기</button>' : ''}
      <p class="small"><em class="ez-k">가정</em> 물가 해마다 ${i}, 돈이 불어나는 비율 ${p10(profile.assume.returnRate)}. 요즘 물건값으로 본 한 달 생활비예요. 앞으로 물가만큼 같이 오르고, ${aftSay()}. 큰돈, 대출, 간병비처럼 생활비와 따로 넣은 돈은 그대로 나가는 것으로 봤어요.</p>
      ${r.st === 'cut' && !(k && picks.living === r.to) ? `<button class="primary ow-c" id="nxPut">${man(r.to)}으로 셈해 보기</button><p class="small">눌러도 진짜 돈이나 ${isSample || isOwn ? '넣은 숫자' : '시트'}는 안 바뀌어요. 위쪽 「모두 되돌리기」로 바로 뺄 수 있어요. 마음에 들면 「이대로 정하기」를 눌러요.</p>` : ''}`, () => { on('nxLiv', () => { closeSheet(); openSay('mine', 'living', true); }); on('nxPut', () => { closeSheet(); picks = { ...picks, living: r.to }; savePicks(); recompute(); renderAll(); window.scrollTo(0, 0); }); });
  }

  // ---------- 2. 내 금액 보러 가기: 「몰라요」를 누른 사람에게만. 주소는 26.12.29에 열어 봄 ----------
  const GO = {
    np: ['국민연금공단에서 내 예상 금액 보기', 'https://www.nps.or.kr/elctcvlcpt/comm/getOHAC0000M5.do?menuId=MN24001036', '본인 확인을 하면 나와요. 보고 와서 「금액을 알아요」를 누르고 넣으면 더 맞아요.'],
    sev: ['통합연금포털에서 쌓인 퇴직연금 보기', 'https://www.fss.or.kr/fss/lifeplan/anntyLogin/list.do?menuNo=200945', '본인 확인을 하면 나와요. 회사가 퇴직연금에 들지 않았으면 안 나오니 회사에 물어보세요.'],
    high: ['홈택스에서 내 연봉이나 소득 보기', 'https://www.hometax.go.kr', '본인 확인을 하면 지난해 소득을 볼 수 있어요.'],
  };
  const go = (k) => `<div class="nx-go"><a href="${GO[k][1]}" target="_blank" rel="noopener noreferrer">${GO[k][0]}<span aria-hidden="true">↗</span></a><small>${GO[k][2]}</small></div>`;

  // ---------- 3. 챙길 일 ----------
  const T = { put: '연금통장에 돈 넣기', carry: '지난해 못 돌려받은 세금 챙기기', file: '번 돈 세금 신고하기', merge: '연금에서 뗀 세금 돌려받기', isa: 'ISA 돈 연금통장으로 옮기기', irp: '퇴직금을 연금통장으로 옮기기', ui: '실업급여 신청하기', keep: '다니던 때 건강보험료로 내겠다고 신청하기', basic: '기초연금 신청하기' };
  function todos() {
    computeParts(); const a = picked.answers, Y = nowYear(), c = PV.by_, work = a.stage !== 'retired' && a.stage !== 'pension';
    // ISA: 같은 해에 연금통장도 채우면 900만원 몫이 겹치므로(소득세법 제59조의3③④) 「연금통장에 돈 넣기」가 함께 나올 때는 그 위에 더 돌려받는 몫만
    const put = work && c.acct.st === 'save' && backWon(c.acct) > 0 ? { won: backWon(c.acct), add: c.acct.add } : null, isa = (plus) => isaRefund(profile.isa, Y, plus).refund;
    return Todos.list({ today: new Date(), work, quit: Number(profile.retire.final.date.slice(0, 4)), put, carry: a.contrib > 0,
      isa: work && profile.isa > 0 ? { won: isa(put ? put.add : 0), alone: isa(0), with: put ? put.add : 0, bal: profile.isa, days: E.pick('ISA_TRANSFER_DAYS', `${Y}-12-31`).rows[0].base } : null,
      rows: res.rows.slice(0, 3).map(r => ({ year: r.year, file: r.file || [], save: r.mergeSave || 0 })), irp: c.sev.amt > 0 ? { days: NUM.T.irpDays } : null,
      ui: c.sev.ui && c.sev.ui.ok !== false ? { won: c.sev.ui.amount } : null, keep: c.health.via === 'keep' ? { won: c.health.won } : null, basic: c.basic.nowGet && c.basic.month ? { month: c.basic.month, both: c.basic.both } : null });
  }
  const TT = (x) => x.id === 'put' ? `연금통장에 ${man(x.add)} 넣기` : x.id === 'basic' ? '기초연금 받고 있는지 보기' : T[x.id];   // 넣을 돈과 돌려받을 돈을 갈라 적음(글03)
  const W1 = (x) => !x.won ? '' : x.id === 'put' || x.id === 'isa' ? `${manC(x.won)}${x.with ? ' 더' : ''} 돌려받아요` : x.unit ? `월 ${man(x.won)}` : x.id === 'keep' ? `${man(x.won)} 덜 내요` : x.id === 'ui' ? `모두 ${man(x.won)}` : man(x.won);
  const L1 = (x) => ({ put: () => '연금저축이나 IRP예요. 은행이나 증권사에서 만들고, 형편 되는 만큼만 넣어도 돼요. 오른쪽 금액은 내년에 돌려받는 세금이에요. 넣은 돈은 내 통장에 그대로 있어요.', carry: () => '한도보다 많이 넣어서 세금을 못 돌려받은 돈이 있으면, 올해 넣은 것으로 바꿔 달라고 금융회사에 신청해요.', file: () => `${fileWhy(x.why)} ${x.guess ? '지난해에도 그랬으면 ' : ''}홈택스에서 직접 신고해요.`, merge: () => `${x.guess ? '지난해에도 올해와 같았으면, ' : ''}연금통장에서 받은 돈을 합쳐서 신고하면 돌려받아요. 안 해도 벌은 없어요.`,
    isa: () => !x.with ? `${man(x.bal)}을 옮기면 돌려받는 세금이에요.` : x.won ? `같은 해에 ${man(x.with)}을 넣고 ${man(x.bal)}도 옮기면 더 돌려받는 세금이에요. ISA 돈만 옮기면 ${manC(x.alone)}이에요.` : `ISA 돈만 옮기면 ${manC(x.alone)}을 돌려받아요. 같은 해에 ${man(x.with)}도 넣으면 그보다 더 늘지는 않아요.`, irp: () => '세금을 미루고, 이미 뗀 세금도 돌려받아요.', ui: () => '정년이나 회사 사정으로 그만뒀을 때 고용센터에 신청해요. 늦으면 남은 날만큼 못 받아요.', keep: () => '건강보험공단에 신청해야 해요. 평생 덜 내는 돈이에요.', basic: () => `${x.both ? '부부가 합쳐 받는 금액이에요. ' : ''}저절로 안 나와서 주민센터나 국민연금공단에 신청해요. 이미 받고 있으면 안 해도 돼요.` })[x.id]();
  const GOTO = { put: () => openPart('acct'), carry: () => openTake('add', 'add', 'carry'), isa: () => openTake('add', 'add', 'isa'), irp: () => openPart('sev'), ui: () => openPart('sev'), keep: () => openPart('health'), basic: () => openPart('basic') };
  // 올해 안에 할 일을 한 줄로. 없으면 없다고 말함(프09)
  const thisYear = (x) => x.days !== null ? !/^내년/.test(x.when) : x.id !== 'isa';
  function todoLine() { const l = todos().filter(x => !isDone(x)), y = l.filter(thisYear), d = y[0] || l[0]; return !d ? '<p class="small" style="margin:0 4px">올해 안에 꼭 할 일은 없어요.</p>' : `<button class="pt-est" id="nxTodo"><span>${y.length ? `<b class="nx-b">올해 안에 할 일 ${y.length}가지</b> ` : `<b class="nx-b">올해 안에 꼭 할 일은 없어요.</b> 다음은 `}${TT(d)}, ${d.id === 'basic' ? '지금 바로 할 수 있어요' : d.when}</span><i aria-hidden="true"></i></button>`; }
  // 했다고 표시한 일은 이 폰에만 해마다 적어 둠. 달력에 넣기는 날짜와 이름만 든 파일(금액은 안 넣음)
  const DONE = 'tp_done', dkey = (x) => `${x.id}_${x.days === null ? nowYear() : new Date(Date.now() + x.days * 864e5).getFullYear()}`, doneL = () => { try { const l = JSON.parse(localStorage.getItem(DONE) || '[]'); return Array.isArray(l) ? l.filter(k => typeof k === 'string').slice(0, 60) : []; } catch (e) { return []; } }, isDone = (x) => doneL().includes(dkey(x));
  const BSC = { id: 'basic', days: null }, basicDone = () => isDone(BSC), basicSet = (v) => { if (v !== basicDone()) flipDone(BSC); };
  const flipDone = (x) => { const k = dkey(x), l = doneL(); ls.set(DONE, JSON.stringify(l.includes(k) ? l.filter(z => z !== k) : [...l, k])); };
  function toCal(x) {
    const t = new Date(); t.setDate(t.getDate() + x.days); const z = (n) => String(n).padStart(2, '0'), d = (q) => `${q.getFullYear()}${z(q.getMonth() + 1)}${z(q.getDate())}`, e = new Date(t); e.setDate(e.getDate() + 1);
    const f = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//tax-pension//KO', 'BEGIN:VEVENT', `UID:${dkey(x)}@tax-pension`, `DTSTAMP:${d(new Date())}T000000Z`, `DTSTART;VALUE=DATE:${d(t)}`, `DTEND;VALUE=DATE:${d(e)}`, `SUMMARY:${T[x.id]} 마지막 날`, 'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${T[x.id]}`, 'TRIGGER:-P7D', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
    const u = URL.createObjectURL(new Blob([f], { type: 'text/calendar' })), l = document.createElement('a'); l.href = u; l.download = `${T[x.id].replace(/\s+/g, '_')}.ics`; document.body.appendChild(l); l.click(); l.remove(); setTimeout(() => URL.revokeObjectURL(u), 1000); HelpUI.say('<b>달력 파일을 만들었어요</b><span>파일을 열면 폰 달력에 들어가요. 7일 앞에 알려 줘요.</span>');
  }
  function openTodos() {
    const all = todos(), l = [...all.filter(x => !isDone(x)), ...all.filter(isDone)];
    sheet('챙길 일, 급한 것부터', `<div class="fu-list">${l.map((x, i) => `<${GOTO[x.id] ? 'button' : 'div'} class="nx-td${x.days !== null && x.days <= Todos.SOON ? ' soon' : ''}" data-nx="${i}"><span class="nx-w">${x.when}</span><span class="nx-t"><b>${TT(x)}</b>${x.won ? `<strong class="num">${W1(x)}</strong>` : ''}</span><small>${L1(x)}</small></${GOTO[x.id] ? 'button' : 'div'}><div class="nx-ac"><button class="chip" data-ndone="${i}" aria-pressed="${isDone(x)}">${isDone(x) ? '✓ 했어요' : '했어요'}</button>${x.days !== null && !isDone(x) ? `<button class="chip" data-ncal="${i}">달력에 넣기</button>` : ''}</div>`).join('')}</div>${quitNow() ? '' : '<button class="chip" id="nxQuit">그만두면 할 일 차례 보기</button>'}
      <p class="small"><em class="ez-k">가정</em> 금액은 넣은 숫자로 어림했어요. 신고하거나 큰돈을 옮기기 전에는 세무사에게 확인해요.</p>`, (d) => { d.querySelectorAll('button[data-nx]').forEach(b => b.onclick = () => { closeSheet(); GOTO[l[Number(b.dataset.nx)].id](); }); d.querySelectorAll('[data-ndone]').forEach(b => b.onclick = () => { flipDone(l[Number(b.dataset.ndone)]); openTodos(); if (currentTab === '0') renderSummary(); }); d.querySelectorAll('[data-ncal]').forEach(b => b.onclick = () => toCal(l[Number(b.dataset.ncal)])); on('nxQuit', HelpUI.quitSheet); });
  }

  // ---------- 4. 결과를 글로 복사 ----------
  const homeDo = (c) => c.both ? '집으로 돈 마련하기(작은 집으로 옮기거나 주택연금 받기)' : c.hp ? `집에 그대로 살면서 ${c.at}세부터 주택연금 받기` : `${c.at}세에 작은 집으로 옮기기`;
  const DO = { living: '생활비 줄이기', work: '그만둔 뒤에도 조금 더 벌기', sev: '퇴직금 나눠 받기', acct: '연금통장에 돈 넣기', health: '건강보험료 줄이기', np: '국민연금 받는 방법 바꾸기' };
  function text(money) {
    computeParts(); const s = F.sum, hz = F.hz, sc = FutureUI.scenesNow(), c = s.tight ? null : PV.first, r = enough(), same = (sc.bad ?? hz + 1) === (sc.good ?? hz + 1);
    const doW = c && ({ living: () => `생활비 월 ${man(c.now - c.act)} 줄이기`, work: () => `그만둔 뒤 ${c.years}년 동안 월 ${man(c.act)} 벌기`, acct: () => `연금통장에 ${man(c.add)} 넣기` })[c.k];
    const hp = picked.answers.hpOn && profile.housing, chg = [...(picks.hpOn && hp ? [`${profile.housing.from - F.by}세부터 주택연금 받기`] : []), ...(picks.living !== undefined ? [money ? `생활비 월 ${man(picked.answers.living)}` : '생활비'] : []), ...(picks.spend !== undefined ? [picks.spend === 'none' ? '나이 들어도 쓰는 돈이 안 줄어요' : '나이 들면 쓰는 돈 줄이기'] : []), ...(picks.work ? ['그만둔 뒤에도 벌기'] : []), ...(picks.npHold ? [`국민연금 ${picks.npHold}년 미루기`] : [])];
    // 바꿔 본 것이 있을 때 나이를 나란히: 주택연금을 안 받으면, 지금처럼 쓰면
    const depOf = (q) => P.run(E, withTries(N.apply(baseProfile, q, E, nowYear()).profile).profile, { quiet: true }).summary.depletionAge, sayA = (d) => d === null || d > hz ? `${hz}세까지 남아요` : `${d}세까지예요`;
    const lines = () => { const o = []; if (picks.hpOn && hp) { const q = { ...picks }; delete q.hpOn; delete q.hpAge; const d = depOf(q); if ((d ?? hz + 1) !== (s.age ?? hz + 1)) o.push(`주택연금을 안 받으면 ${sayA(d)}`); } if (picks.spend !== 'none' && HelpUI.less().some(x => x > 0)) { const d = depOf({ ...picks, spend: 'none' }); if ((d ?? hz + 1) !== (s.age ?? hz + 1)) o.push(`나이가 들어도 지금처럼 쓰면 ${sayA(d)}`); } if (!quitNow()) o.push(`${Number(profile.retire.final.date.slice(0, 4)) - F.by}세까지 일하는 것으로 셈했어요`); if (!o.length && triedNow()) { const b = origLine().replace(/^원래는/, '바꾸기 전에는'); if (origRes([]).summary.depletionAge !== s.age) o.push(b); } return o; };
    const more = picked.changed.length + tries.filter(t => t.on).length > chg.length ? ['그 밖의 몇 가지'] : [];
    return ShareText.build({ today: new Date(), changes: chg.length ? [...chg, ...more] : [], before: lines(),  mine: isOwn ? ownB.mine.filter(x => !/건강보험/.test(x.val)).map(x => [x.name, x.val]) : [], guess: isOwn ? ownB.est.filter(x => x.k !== 'ps').map(x => x.name) : [], sample: isSample, tried: picked.changed.length > 0 || tries.some(t => t.on), about: isOwn && ownB.est.length > 0, age: s.age, hz, asm: `물가는 해마다 ${p10(profile.assume.inflation || 0)}, 돈이 불어나는 비율은 ${p10(profile.assume.returnRate)}`, future: same ? '' : FutureUI.range(sc.bad, sc.good, hz), money,
      enough: r.st === 'cut' || r.st === 'spare' ? sayOf(r) + '.' : '', first: c ? { t: c.k === 'sev' && c.only ? '실업급여 신청하기' : c.k === 'home' ? homeDo(c) : DO[c.k], tWon: doW ? doW() : '', gain: c.st === 'long' ? c.to > hz ? `돈이 ${hz}세까지 남아요` : `돈이 ${c.gain}년 더 가요` : money ? `${man(c.k === 'acct' ? backWon(c) : c.won)} 아껴요` : '돈을 아껴요' } : null,
      todos: [...(hp ? [{ t: `${profile.housing.from - F.by}세부터 주택연금`, when: '한국주택금융공사 1688-8114에 물어보기', won: `월 ${man(profile.housing.monthly / Math.pow(1 + (profile.assume.inflation || 0), Math.max(0, profile.housing.from - nowYear())))}` }] : []), ...todos().filter(x => !isDone(x)).slice(0, 3).map(x => ({ t: x.id === 'basic' ? '기초연금, 아직 안 받으면 신청하기' : T[x.id], when: x.id === 'basic' ? `${x.when}, 전화 129` : x.when, won: W1(x) })), ...(PV.by_.basic.month > 0 && !PV.by_.basic.nowGet ? [{ t: '기초연금 신청하기', when: `${PV.by_.basic.age}세에, 신청해야 받아요, 전화 129`, won: '' }] : [])] });
  }
  async function copy(t) {
    try { await navigator.clipboard.writeText(t); return true; } catch (e) {}
    const a = document.getElementById('nxTx'); try { a.focus(); a.select(); return document.execCommand('copy'); } catch (e) { return false; }   // 복사를 막은 폰: 글을 골라 둠
  }
  function openShare() {
    let money = false; const draw = (say) => { const b = text(money);
      sheet('결과 보내기', `<p>아래 글이 그대로 가요. 처음에는 금액을 뺐어요.</p>
        <button class="nx-sw" id="nxMon" role="switch" aria-checked="${money}"><span><b>금액도 넣기</b><small>${money ? '받는 사람이 내 돈과 넣은 숫자를 볼 수 있어요' : '나이와 할 일만 들어 있어요'}</small></span><i aria-hidden="true"></i></button>
        <textarea id="nxTx" readonly rows="${b.split('\n').length + 2}" aria-label="복사할 글">${esc(b)}</textarea>
        ${navigator.share ? '<button class="primary ow-c" id="nxSend">카톡이나 문자로 보내기</button>' : ''}<button class="${navigator.share ? 'chip' : 'primary ow-c'}" id="nxCp">${say === true ? '복사했어요' : '글 복사하기'}</button><p class="small" role="status">${say === true ? '이제 카카오톡이나 문자를 열고, 글 쓰는 칸을 길게 눌러 「붙여넣기」를 누르세요.' : say === false ? '이 폰에서는 바로 복사가 안 돼요. 위의 글을 길게 눌러서 복사해 주세요.' : ''}</p>`, () => {
        on('nxMon', () => { money = !money; draw(); }); on('nxSend', async () => { try { await navigator.share({ text: b }); } catch (e) { if (!e || e.name !== 'AbortError') draw(await copy(b)); } }); on('nxCp', async () => draw(await copy(b))); }); };
    draw();
  }
  // ---------- 5. 금액 없이 보여 주기(프16): 옆 사람에게 화면을 보여 줄 때 ----------
  function openShow() {
    computeParts(); const s = F.sum, hz = F.hz, c = s.tight ? null : PV.first, about = isOwn && ownB.est.length > 0, l = todos().filter(x => thisYear(x) && !isDone(x)).slice(0, 3), age0 = nowYear() - F.by, a = s.age ?? hz;
    ownView = 'show';
    full(`<div class="pk-head"><button class="pk-x" id="swX" aria-label="닫기">✕</button><b>금액 없이 보여 주기</b><span></span></div><div class="pk-body" data-noasm="1"><div class="card sw">${isSample ? '<p>가짜 숫자로 본 예시예요</p>' : ''}<h2>${s.age === null ? `모은 돈이<br><em>${hz}세까지</em> 남아요` : `모은 돈을<br><em>${about ? '약 ' : ''}${s.age}세</em>까지 써요`}</h2>
      <div><div class="ez-life"><i style="width:${Math.max(2, Math.min(100, (a - age0) / (hz - age0) * 100))}%"></i></div><div class="ez-ax" style="margin-top:4px"><span>지금 ${age0}세</span><span>${hz}세</span></div></div>
      ${quitNow() ? '' : `<p style="margin:0">${Number(profile.retire.final.date.slice(0, 4)) - F.by}세까지 일하는 것으로 셈했어요</p>`}${c || l.length ? `<ul>${c ? `<li>${c.k === 'sev' && c.only ? '실업급여 신청하기' : c.k === 'home' ? homeDo(c) : DO[c.k]}<small>${c.st === 'long' ? c.to > hz ? `하면 돈이 ${hz}세까지 남아요` : `하면 돈이 ${c.gain}년 더 가요` : '하면 돈을 아껴요'}</small></li>` : ''}${l.filter(x => !(c && c.k === 'acct' && x.id === 'put')).map(x => `<li>${T[x.id]}<small>${x.when}</small></li>`).join('')}</ul>` : ''}
      <p class="small"><em class="ez-k">가정</em> 앞날을 어림해서 셈한 나이라 실제와 달라요.</p></div></div><div class="pk-foot"><button class="primary ow-c" id="swSend">금액 없이 글로 보내기</button></div>`);
    on('swX', closeFull); on('swSend', () => { closeFull(); openShare(); });
  }
  const actRow = () => '<div class="pt-act"><button id="nxShow">금액 빼고 보여 주기</button><button id="nxShare">결과 보내기</button></div>';
  const bind = () => { on('nxEn', open); on('nxTodo', openTodos); on('nxShare', openShare); on('nxShow', openShow); };

  const css = document.createElement('style');
  css.textContent = `.nx-b{color:var(--blueInk)!important}.nx-go{display:flex;flex-direction:column;gap:4px;border-top:1px solid var(--line);padding-top:10px}.nx-go a{display:flex;align-items:center;justify-content:space-between;gap:8px;min-height:46px;border-radius:13px;padding:0 14px;background:var(--bg);color:var(--blueInk);font-size:15px;font-weight:700;text-decoration:none}.nx-go small{font-size:13px;line-height:1.45;color:var(--mute)}
.nx-td{display:flex;flex-direction:column;gap:4px;width:100%;box-sizing:border-box;border:1px solid var(--line);border-radius:14px;padding:12px 14px;background:none;color:var(--ink);text-align:left;white-space:normal}.nx-td.soon{border-color:#E8772E}.nx-w{font-size:13px;font-weight:800;color:var(--mute)}.soon .nx-w{color:var(--orInk)}.nx-t{display:flex;justify-content:space-between;align-items:baseline}.nx-t b{flex:1 1 0;font-size:16px;min-width:0;word-break:keep-all}.nx-t strong{flex:none;margin-left:14px;white-space:nowrap;font-size:16px;font-weight:800;color:var(--blueInk)}.nx-td small{font-size:13px;line-height:1.45;color:var(--mute)}
.nx-ac{display:flex;gap:8px;margin:-2px 0 8px}.nx-ac .chip[aria-pressed="true"]{background:var(--okBg);color:var(--okInk)}
.nx-sw{display:flex;align-items:center;justify-content:space-between;gap:10px;width:100%;min-height:56px;border:1px solid var(--line);border-radius:14px;padding:8px 14px;background:none;color:var(--ink);text-align:left}.nx-sw small{display:block;font-size:13px;color:var(--mute)}.nx-sw i{flex:none;position:relative;width:46px;height:28px;border-radius:14px;background:var(--track)}.nx-sw i:after{content:"";position:absolute;left:3px;top:3px;width:22px;height:22px;border-radius:11px;background:#fff;box-shadow:0 1px 3px rgba(0,0,0,.3)}.nx-sw[aria-checked="true"] i{background:var(--blue)}.nx-sw[aria-checked="true"] i:after{left:21px}
#nxTx{width:100%;box-sizing:border-box;border:1px solid var(--line);border-radius:14px;padding:12px 14px;background:var(--bg);color:var(--ink);font:inherit;font-size:14px;line-height:1.55;resize:none}.nx-cp{align-self:center}`;
  document.head.appendChild(css);
  return { basicDone, basicSet, mostOf, line, todoLine, actRow, bind, go, enough, todos, text };
})();
