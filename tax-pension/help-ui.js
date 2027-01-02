/* 세금·연금 미리 준비 앱 — 도움말: 지금 화면 설명, 낱말 풀이, 진짜로 하는 차례와 연락할 곳, 「저장했어요」, 숫자가 나온 까닭 (26.12.29, 판 2.2)
 * 셈은 하나도 안 한다. 이미 나온 결과를 말로 풀기만 한다. index.html·easy-ui.js·parts-ui.js의 함수를 함께 쓴다.
 * 전화번호는 26.12.29에 공식 안내에서 봄: 주택금융공사·국민연금공단·고용노동부·국세상담센터·금융감독원은 그 기관 누리집, 건강보험공단·보건복지상담센터는 정책브리핑.
 */
'use strict';
const HelpUI = (() => {
  // ---------- 누구 숫자인지 ----------
  // 할머니·할아버지는 답에는 어머니·아버지로 두고(예전 판에서도 열리게) 부르는 이름만 이 폰에 따로 적어 둠
  const WHO = 'tp_who', KIN = { mom: ['어머니', 'gma', '할머니'], dad: ['아버지', 'gpa', '할아버지'] };
  const kin = (w) => { const k = KIN[w]; return k ? ls.get(WHO) === k[1] ? k[2] : k[0] : ''; };
  const setKin = (x) => { const w = x === 'gma' ? 'mom' : x === 'gpa' ? 'dad' : x; if (w === x) { try { localStorage.removeItem(WHO); } catch (e) {} } else ls.set(WHO, x); return w; };
  const isKin = (a, x) => a.who === x && !(KIN[x] && ls.get(WHO) === KIN[x][1]) || KIN[a.who] && KIN[a.who][1] === x && ls.get(WHO) === x;

  // ---------- 저장했어요: 앞 나이와 뒤 나이 ----------
  const HZ = () => profile.assume.horizonAge || 100;
  function diff(a0, a1) {
    const z = HZ(), n = (x) => x === null ? z : x, d = n(a1) - n(a0);
    if (a0 === a1) return a1 === null ? `돈은 그대로 ${z}세까지 남아요` : `돈이 떨어지는 나이는 ${a1}세 그대로예요`;
    return a1 === null ? `${a0}세까지였는데, 이제 ${z}세까지 남아요` : a0 === null ? `${z}세까지 남았는데, 이제 ${a1}세까지 써요` : `${a0}세 → ${a1}세, ${Math.abs(d)}년 ${d > 0 ? '더 써요' : '덜 써요'}`;
  }
  let sayT = 0;
  function say(html, bad) {
    let e = document.getElementById('tpSay'); if (!e) { e = document.createElement('div'); e.id = 'tpSay'; e.setAttribute('role', 'status'); document.body.appendChild(e); }
    e.className = bad ? 'bad' : ''; e.innerHTML = html; clearTimeout(sayT); sayT = setTimeout(hush, 7000); e.onclick = hush;
  }
  const hush = () => { clearTimeout(sayT); const e = document.getElementById('tpSay'); if (e) e.remove(); };
  const saved = (a0, ok = true) => ok ? (say(`<b>✓ 저장했어요</b><span>${diff(a0, res.summary.depletionAge)}</span>${ownPrev ? '<button class="chip" id="sayUndo">되돌리기</button>' : ''}`), on('sayUndo', (e) => { e.stopPropagation(); hush(); ownUndo(); })) : say('<b>이 폰에 저장하지 못했어요</b><span>앱을 닫으면 사라져요. 인터넷 창이 「비공개」인지 봐 주세요.</span>', true);

  // ---------- 낱말 풀이: 한 화면에 셋까지 점선 ----------
  const WORDS = {
    '주택연금': '집을 나라 기관(한국주택금융공사)에 맡기고, 그 집에 그대로 살면서 평생 다달이 돈을 받는 것이에요.',
    '보증료': '주택연금을 받을 때 내는 이용료예요. 지금 돈으로 내지 않고, 나중에 집을 팔아 갚을 돈에 더해져요.',
    '임금피크': '회사를 그만두기 몇 해 전부터 월급을 줄이는 대신 정년까지 다니게 하는 제도예요.',
    '현재가치': '나중에 받을 돈을 요즘 물건값에 맞춰 바꾼 금액이에요.',
    '예상연금': '국민연금공단이 「이만큼 받을 것 같아요」 하고 미리 셈해 준 금액이에요.',
    '공시가격': '나라가 해마다 정해서 알려 주는 집값이에요. 진짜로 사고파는 값보다 보통 낮아요.',
    '중간정산': '회사를 다니는 동안 퇴직금을 미리 받는 것이에요.',
    '실업급여': '회사를 그만두고 새 일을 찾는 동안 나라에서 주는 돈이에요. 신청해야 나와요.',
    '연말정산': '한 해 동안 낸 세금을 다음 해 2월에 다시 셈해서, 더 냈으면 돌려받는 일이에요.',
    '기초연금': '65세가 넘고 소득과 재산이 적은 사람에게 나라가 다달이 주는 돈이에요. 신청해야 나와요.',
    '퇴직연금': '회사가 퇴직금을 은행 같은 곳에 미리 맡겨 두는 것이에요.',
    '장기요양': '나이가 들어 혼자 지내기 어려울 때 돌봐 주는 보험이에요. 건강보험료와 함께 내요.',
    '재산세': '집이나 땅을 가진 사람이 해마다 내는 세금이에요.',
    '전세보증금': '전세로 살 때 집주인에게 맡겨 둔 돈이에요. 이사할 때 돌려받아요.',
    '증여세': '살아 있을 때 돈이나 집을 공짜로 받은 사람이 내는 세금이에요.',
    '상속세': '세상을 떠난 사람의 재산을 물려받을 때 내는 세금이에요.',
    '소득공제': '세금을 매기기 전에 번 돈에서 빼 주는 것이에요. 세금이 줄어요.',
    '세액공제': '셈한 세금에서 바로 빼 주는 것이에요.',
    'IRP': '퇴직금도 받을 수 있는 연금통장이에요. 연금저축과 합쳐 한 해 900만원 넣은 것까지, 그 일부를 세금에서 돌려받아요. 이름은 「개인형 퇴직연금」이에요.',
    '국민연금': '일하는 동안 다달이 낸 돈을 나이 들어 평생 받는 것이에요. 국민연금공단이 주고, 신청해야 나와요.',
    '퇴직금': '회사를 그만둘 때 회사가 주는 돈이에요. 1년 넘게 다니면 받아요.',
    'DB형': '퇴직할 때 받을 돈이 정해져 있는 퇴직연금이에요. 마지막 월급에 다닌 햇수를 곱해요.',
    'DC형': '회사가 해마다 내 통장에 넣어 주고, 내가 굴리는 퇴직연금이에요. 굴린 만큼 받아요.',
    'ISA': '예금과 투자를 한 통장에 담고 이자 세금을 덜 내는 통장이에요. 이름은 「개인종합자산관리계좌」예요.',
    '연금저축': '나이 들어 연금으로 받으려고 스스로 모으는 통장이에요. 한 해 600만원 넣은 것까지, 그 일부를 세금에서 돌려받아요. 퇴직금은 못 받아요.',
    '연금통장': '연금저축과 IRP를 이 앱에서 함께 부르는 말이에요. 한 해에 넣은 돈의 일부를 세금에서 돌려받는데, 연금저축은 600만원, 둘을 합치면 900만원 넣은 것까지 쳐 줘요. IRP는 퇴직금도 받을 수 있어요.',
    '연금보험': '보험회사에 돈을 넣고 나이 들어 다달이 받는 보험이에요.',
    '건강보험료': '병원비를 함께 내려고 다달이 내는 돈이에요. 회사를 그만두면 따로 내야 할 수 있어요.',
  };
  const RE = new RegExp(Object.keys(WORDS).filter(k => !['건강보험료', '국민연금', '퇴직금'].includes(k)).sort((a, b) => b.length - a.length).join('|'));
  function mark(root, max = 3) {
    if (!root) return; let n = root.querySelectorAll('.wd').length; const used = new Set([...root.querySelectorAll('.wd')].map(e => e.dataset.wd)), L = [];
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); let t; while ((t = w.nextNode())) if (RE.test(t.nodeValue) && !t.parentNode.closest('button,a,summary,h1,h2,em,svg,select,label,[role=img],.ez-hero')) L.push(t);
    // 이미 표시한 낱말은 글을 쪼개지 않고 건너뜀. 쪼개면 화면이 바뀐 것으로 보여 이 일이 끝없이 되풀이됨(27.01.02)
    for (let e of L) for (let at = 0; ;) { if (n >= max) return; const q = RE.exec(e.nodeValue.slice(at)); if (!q) break; if (used.has(q[0])) { at += q.index + q[0].length; continue; } const m = { 0: q[0], index: at + q.index }; at = 0; const rest = e.splitText(m.index); const after = rest.splitText(m[0].length);
      { used.add(m[0]); n++; const b = document.createElement('button'); b.className = 'wd'; b.type = 'button'; b.dataset.wd = m[0]; b.textContent = m[0]; b.setAttribute('aria-label', m[0] + ' 뜻 보기'); rest.replaceWith(b); b.onclick = (ev) => { ev.stopPropagation(); word(m[0]); }; }
      e = after; }
  }
  const word = (k) => sheet(`${k}${tail(k) || /[A-Z]$/.test(k) && k !== 'IRP' ? '이' : k === 'IRP' ? '가' : '가'} 뭐예요?`, `<p>${WORDS[k]}</p><button class="chip" id="wdAll">다른 낱말도 보기</button>`, () => on('wdAll', words));
  const words = () => sheet('낱말 풀이', `<div>${Object.keys(WORDS).sort((a, b) => a.localeCompare(b, 'ko')).map(k => `<div class="ez-word"><b>${k}</b><small>${WORDS[k]}</small></div>`).join('')}</div>`);

  // ---------- 지금 화면 도움말: 무엇을 보여 주나, 어떻게 읽나, 다음에 무엇을 누르나 ----------
  const HOW = {
    0: ['처음', ['내 돈을 몇 살까지 쓸 수 있는지 보여 줘요.', '초록 막대가 돈이 남아 있는 동안이에요. 막대가 끝나는 나이부터 돈이 모자라요.', '「먼저 할 일」을 누르면, 하면 무엇이 좋아지는지 나와요. 눌러 봐도 진짜 돈은 안 움직여요.']],
    part: ['카드', ['이 일을 하면 돈이 몇 년 더 가는지, 또는 얼마를 아끼는지 보여 줘요.', '「지금」과 「바꾸면」의 나이를 견줘 보세요. 까닭과 조심할 것도 밑에 있어요.', '「셈해 보기」는 셈만 해 보는 단추예요. 진짜로 하려면 「진짜로 하려면」에 적힌 곳에 연락해요.']],
    1: ['해마다', ['나이마다 들어오는 돈과 쓰는 돈을 막대로 보여 줘요.', '초록색은 들어온 돈, 주황색은 모은 돈에서 꺼내 쓰는 몫이에요. 빨간색은 돈이 떨어져 모자란 몫이에요.', '막대를 누르면 그해에 얼마가 들어오고 나가는지 나와요.']],
    2: ['연금', ['연금을 언제, 어떻게 받으면 세금이 적은지 보여 줘요.', '맨 위에 지금 가장 좋은 방법이 나와요. 아래 칸은 하나씩 견줘 보는 곳이에요.', '궁금한 칸을 눌러 보세요. 마음에 들면 「바꿔 보기」를 눌러요.']],
    3: ['세금·보험료', ['일을 그만둔 뒤 세금과 건강보험료를 얼마나 내는지 보여 줘요.', '나이를 누르면 그해에 내는 돈이 동그라미로 나와요.', '「왜」라고 적힌 줄을 누르면 까닭이 나와요.']],
    4: ['집·상속', ['집을 팔거나 옮기거나 물려줄 때 돈이 어떻게 달라지는지 보여 줘요.', '맨 위가 지금 계획의 답이에요. 아래는 하나씩 해 보는 곳이에요.', '해 보고 싶은 일을 눌러 보세요. 마음에 안 들면 바로 뺄 수 있어요.']],
    set: ['설정', ['새 폰으로 옮기거나, 지우거나, 숫자와 법이 언제 것인지 보는 곳이에요.', '하고 싶은 일을 누르면 바로 열려요.', '숫자를 보고 고치려면 첫 화면 맨 위의 「내 숫자」를 눌러요.']],
  };
  function screen() {
    const k = currentTab === '0' && pv ? 'part' : currentTab, [n, l] = HOW[k], t = k === 'part' ? PART[pv][1] : n;
    sheet(`「${t}」 화면은 이렇게 봐요`, `<button class="al-add" id="huWords"><span aria-hidden="true">📖</span><span><b>어려운 낱말 풀이</b><small>연금통장, 주택연금 같은 말 ${Object.keys(WORDS).length}개</small></span></button><ol class="hu-3">${['무엇을 보여 주나요', '어떻게 읽나요', '다음에 무엇을 누르나요'].map((q, i) => `<li><b>${q}</b>${l[i]}</li>`).join('')}</ol>
      <button class="chip" id="huIntro">첫 화면 다시 보기</button>`, () => { on('huWords', words); on('huIntro', () => { closeSheet(); openIntro(false); }); });
  }

  // ---------- 진짜로 하려면: 어디에, 무엇을 들고, 언제까지 ----------
  // 공무원·사학연금공단과 국방민원콜센터(군인연금)는 법제처 생활법령 누리집에서 봄(26.12.30)
  const TO = {
    gov: ['공무원연금공단', '1588-4321', 'https://www.geps.or.kr'], edu: ['사학연금공단', '1588-4110', 'https://www.tp.or.kr'], mil: ['국방민원콜센터(군인연금)', '1577-9090', 'https://www.mps.mil.kr', '군인연금'],
    hf: ['한국주택금융공사', '1688-8114', 'https://www.hf.go.kr'], nps: ['국민연금공단', '1355', 'https://www.nps.or.kr'], nhis: ['국민건강보험공단', '1577-1000', 'https://www.nhis.or.kr'],
    job: ['고용노동부 상담', '1350', 'https://www.work24.go.kr', '고용24'], tax: ['국세상담센터', '126', 'https://www.hometax.go.kr', '홈택스'], bok: ['보건복지상담센터', '129', 'https://www.bokjiro.go.kr', '복지로'], fss: ['금융감독원 상담', '1332', 'https://www.fss.or.kr/fss/lifeplan/lifeplanIndex/index.do?menuNo=201101', '통합연금포털'] };
  const call = (k) => { const [n, p, u, s] = TO[k]; return `<div class="hu-to"><a href="tel:${p.replace(/-/g, '')}">📞 ${n} ${p}</a><a href="${u}" target="_blank" rel="noopener noreferrer">🌐 ${s || '누리집'} 열기</a></div>`; };
  const MOVE = () => ({ t: '진짜로 집을 옮기려면', s: ['가까운 부동산 중개소 두세 곳에 지금 집이 얼마에 팔리는지 물어봐요.', '집을 팔 때 내는 세금을 국세상담센터나 세무사에게 물어봐요.', '옮길 집을 먼저 정하고, 파는 날과 이사하는 날을 맞춰요.'], to: ['tax'] });
  const HPS = () => ({ t: '진짜로 주택연금을 받으려면', s: ['한국주택금융공사에 전화하거나 가까운 지사에 가서 상담을 받아요. 누리집에서 상담을 예약해도 돼요.', '신청할 때 주민등록등본, 가족관계증명서, 집 등기 서류 같은 것이 들어요. 상담할 때 내가 낼 것을 확인해요.', '부부 가운데 한 사람이라도 55세가 넘으면 신청할 수 있어요. 되는지는 신청하고 한 달 안에 알려 줘요.'], to: ['hf'] });
  function stepsOf(c, kind) {
    const M = c.more || (c.ing && c.ing[0]);
    switch (c.k) {
      case 'home': return c.why === 'ask' || c.why === 'nohome' ? null : kind === 'B' ? HPS() : kind === 'C' ? MOVE() : c.st === 'keep' ? null : c.hp || kind === 'D' ? HPS() : c.both ? null : MOVE();
      case 'np': if (c.occ) return { s: ['내 연금을 맡은 곳에 물어봐요. 공무원은 공무원연금공단, 교사는 사학연금공단(국공립 학교는 공무원연금공단), 군인은 국군재정관리단이에요.', '몇 살부터 한 달에 얼마 받는지, 일찍 받으면 얼마 줄어드는지 물어봐요.', '받을 때가 되면 신분증과 통장을 준비해서 신청해요.'], to: baseProfile.occ && baseProfile.occ.me && baseProfile.occ.me.kind === 'mil' ? ['mil'] : ['gov', 'edu'] };
        if (c.hold && !M) return { t: '받거나 미루려면 이렇게 해요', s: ['아직 신청을 안 했으면 신분증과 내 통장을 준비해서 신청해요. 저절로 안 나와요.', '미루고 싶으면 국민연금공단에 전화해서 「지급 연기」를 신청하고 싶다고 말해요. 이미 받고 있어도 할 수 있어요.', '전부 미룰지 일부만 미룰지 고르고, 다시 받을 때 한 달에 얼마인지 물어봐요.'], to: ['nps'] };
        if (c.why === 'now') return { t: '받는 동안 챙길 일', s: ['지금 받는 금액이 맞는지 궁금하면 국민연금공단에 전화해요. 주민등록번호로 본인을 확인해요.', '이사하거나 받는 통장을 바꾸면 공단에 알려요.', '받던 사람이 세상을 떠나면 저절로 안 넘어가요. 가족이 유족연금을 신청해요.'], to: ['nps'] };
        if (M) return { s: [`국민연금공단에 전화해서 「${M.who === 'sp' ? '임의가입' : '임의계속가입'}」을 하고 싶다고 말해요. ${M.who === 'sp' ? '소득이 없는 사람이 스스로 드는 것이에요.' : '60세가 지나도 더 내는 것이에요.'}`, '한 달에 얼마를 낼지 고르고, 받을 돈이 얼마로 느는지 물어봐요.', `${M.who === 'sp' ? '배우자가 60세가 되기 전' : '65세가 되기 전'}에 신청해요. 신분증을 준비해요.`], to: ['nps'] };
        return { t: '받을 때는 이렇게 해요', s: ['국민연금공단에 전화해서 몇 살부터 얼마 받는지 물어봐요. 일찍 받거나 늦게 받으면 얼마인지도 물어봐요.', '신분증, 내 통장, 혼인관계증명서(상세)를 준비해요.', '받을 나이가 되면 신청해요. 저절로 안 나와요. 5년이 지나면 못 받는 돈이 생겨요.'], to: ['nps'] };
      case 'health': return c.month || c.keep || c.kid ? { s: ['배우자나 자녀의 회사 건강보험에 함께 오를 수 있는지 먼저 물어봐요. 되면 가족관계증명서를 그 회사에 내요.', '안 되면 다니던 때 보험료로 내는 「임의계속가입」과 따로 내는 돈을 견줘 달라고 공단에 전화해요.', '처음 받은 건강보험료 고지서의 내는 날에서 2개월 안에 신청해요. 지나면 못 해요.'], to: ['nhis'] } : null;
      case 'living': return c.act || c.now ? { s: ['은행이나 카드 앱에서 지난 석 달 동안 쓴 돈을 봐요. 앱을 안 쓰면 통장을 은행에 가져가서 정리하면 돼요.', `다달이 저절로 나가는 돈부터 봐요. 보험, 휴대전화, 구독처럼 한 번 줄이면 계속 줄어드는 것이에요.${c.act && c.st === 'long' ? ` 한 달에 ${man(c.now - c.act)}을 찾으면 돼요.` : ''}`, '한 달 뒤에 진짜 쓴 돈을 「내 숫자」에 넣어 봐요.'], to: [] } : null;
      case 'work': return c.why === 'old' || c.st === 'keep' ? null : { s: ['고용24에서 구직 등록을 해요. 할 수 있는 일과 바라는 시간을 적어요.', '신분증을 들고 가까운 고용센터에 가면 상담을 받아요.', '일을 고를 때 직장 건강보험에 들어 주는지 꼭 물어봐요. 들어 주면 건강보험료를 따로 안 내요.'], to: ['job'] };
      case 'sev': return c.only || c.uiOn ? { s: ['고용24에서 구직 신청을 해요.', '신분증을 들고 사는 곳의 고용센터에 가서 실업급여를 신청해요.', '그만둔 다음 날부터 1년 안에 다 받아야 해요. 늦게 신청하면 덜 받아요.'], to: ['job'] } : c.amt && (c.st === 'save' || c.st === 'on') ? { s: ['그만두기 전에 은행이나 증권사에서 IRP 통장을 만들어요.', '회사에 「퇴직금을 이 통장으로 넣어 주세요」라고 말하고 통장 사본을 내요.', `이미 통장으로 받았으면 받은 날부터 ${NUM.T.irpDays}일 안에 옮겨요.`], to: ['fss'] }
        : c.why === 'got' ? { t: `받은 지 ${NUM.T.irpDays}일이 안 됐으면`, s: ['퇴직금이 통장에 들어온 날짜를 봐요.', `은행이나 증권사에서 IRP 통장을 만들고 「받은 퇴직금을 옮기고 싶어요」라고 말해요. ${NUM.T.irpDays}일 안에 옮기면 뗀 세금도 돌려받아요.`, '신분증과 퇴직소득 원천징수영수증을 가져가요. 영수증은 다니던 회사에서 받아요.'], to: ['fss'] }
        : c.amt ? { t: '퇴직금을 받으려면', s: ['그만두기 전에 회사 인사 담당자에게 얼마를 언제 주는지 물어봐요.', '한 번에 받을지 나눠 받을지 정해요. 나눠 받으려면 은행이나 증권사에서 IRP 통장을 만들어요.', '그만두고 14일이 지나도 안 주면 고용노동부에 물어봐요.'], to: ['job'] } : null;
      case 'acct': return c.st === 'save' || c.st === 'on' ? { s: ['은행이나 증권사 앱에서 「연금저축」이나 「IRP」를 찾아요. 없으면 신분증으로 새로 만들어요.', `12월 31일까지 ${man(c.add || c.act)}을 넣어요. 급히 쓸 돈은 남겨 둬요.`, `${own && isOwn && own.a.job === 'self' ? '내년 5월에 세금을 신고할 때' : '내년 2월 연말정산 때'} 돌려받아요. 넣었다는 서류는 금융회사 앱에서 받아요.`], to: ['fss'] } : c.bal ? { t: '꺼낼 때는 이렇게 해요', s: ['통합연금포털에서 내 연금통장이 어디에 얼마 있는지 봐요.', '통장이 있는 금융회사에 「연금으로 받고 싶어요」라고 말하고 몇 년에 나눌지 골라요.', '신분증과 돈을 받을 통장을 준비해요. 한 번에 빼면 세금이 더 나가는지 물어봐요.'], to: ['fss'] } : null;
      case 'basic': return c.month && !(c.nowGet && NextUI.basicDone()) ? { t: '받으려면 이렇게 해요', s: ['가까운 주민센터나 국민연금공단 지사에서 신청해요. 인터넷은 「복지로」예요.', '신분증과 통장을 준비해요. 집에서 나가기 어려우면 국민연금공단(1355)에 찾아와 달라고 해요.', c.nowGet ? '지금 바로 신청할 수 있어요. 늦게 신청한 달의 돈은 못 받아요.' : `65세 생일이 있는 달의 한 달 전부터 신청할 수 있어요.${c.age > 65 ? ` 이 계획으로는 ${c.age}세쯤부터 받아요. 해마다 다시 물어봐요.` : ''}`], to: ['bok'] } : null;
      case 'gift': return { s: ['누구에게 언제 얼마를 줄지 가족과 먼저 이야기해요.', '세금이 얼마인지 국세상담센터나 세무사에게 물어봐요.', '받은 사람이 받은 달 끝에서 석 달 안에 홈택스나 세무서에 신고해요.'], to: ['tax'] };
      default: return null;
    }
  }
  const steps = (c, kind) => { const x = stepsOf(c, kind); return x ? `<div class="card hu-s" data-noasm="1"><h3>${x.t || '진짜로 하려면'}</h3><ol>${x.s.map(t => `<li>${t}</li>`).join('')}</ol>${x.to.map(call).join('')}${x.to.length ? '<p class="small">상담은 평일 낮에 해요. 번호는 26년 12월 말에 공식 안내에서 봤어요.</p>' : ''}</div>` : ''; };

  // ---------- 그만두면 할 일 차례(프10): 앱의 카드에 흩어진 기한만 모음 ----------
  function quitSheet() {
    computeParts(); const c = PV.by_, u = c.sev.ui && c.sev.ui.ok !== false, self = isOwn && own.a.job === 'self', L = [
      ['그만두기 전', self ? null : `퇴직금이 얼마이고 언제 들어오는지 회사에 물어봐요. 나눠 받으려면 은행이나 증권사에서 IRP 통장을 만들어 회사에 알려요.`],
      ['그만둔 바로 뒤', u ? '회사 사정이나 정년으로 그만뒀으면 고용24에서 구직 신청을 하고 고용센터에 실업급여를 신청해요. 그만둔 다음 날부터 1년 안에 다 받아야 해요.' : null],
      ['14일 안', self ? null : '퇴직금이 들어왔는지 봐요. 안 들어왔으면 회사에 물어보고, 그래도 안 주면 고용노동부(1350)에 물어봐요.'],
      [`퇴직금을 받고 ${NUM.T.irpDays}일 안`, self ? null : '일반 통장으로 받았어도 이때까지 IRP로 옮기면 이미 뗀 세금을 돌려받아요.'],
      ['90일 안', '배우자나 자녀의 회사 건강보험에 오를 수 있으면 신고해요. 늦으면 그사이 보험료를 내요.'],
      ['첫 고지서의 내는 날에서 2개월 안', self ? null : '다니던 때 보험료로 내는 쪽이 싸면 건강보험공단(1577-1000)에 신청해요. 지나면 못 해요.'],
      [`${E.npStartAge(F.by, `${Math.max(F.by + 60, 2026)}-01-01`).age}세가 되면`, '국민연금을 신청해요. 저절로 안 나와요.'], [`${NUM.T.bpAge}세가 되기 한 달 전`, '기초연금을 신청해요. 저절로 안 나와요.']].filter(x => x[1]);
    sheet('그만두면 할 일, 차례대로', `<ol class="hu-3">${L.map(([t, s]) => `<li><b>${t}</b>${s}</li>`).join('')}</ol><p class="small">캡처해 두면 그때 다시 보기 쉬워요.</p>`);
  }

  // ---------- 넣은 숫자와 다르게 나오는 까닭 ----------
  const rowsIn = (a, b) => res.rows.filter(r => !r.part && !r.wage && r.age >= a && r.age <= b);
  const nowP = (r, v) => v / Math.pow(1 + (profile.assume.inflation || 0), Math.max(0, r.year - nowYear())) / 12e4;
  const less = () => { const A = profile.assume, x = (f, d) => Math.round((1 - (f ?? 1 - d)) * 100); return [x(A.dropAfterRetireFactor, A.dropAfterRetire), x(A.dropAfter75Factor, A.dropAfter75)]; };
  // 「쓰는 돈」이 넣은 생활비와 다른 까닭. out: 화면에 적힌 금액(만원)
  function livWhy(from, to, out) {
    const l = rowsIn(from, to), put = Math.round(picked.answers.living / 1e4); if (!l.length || put === out) return '';
    const av = (g) => Math.round(l.reduce((t, r) => t + nowP(r, g(r) || 0), 0) / l.length), debt = av(r => r.debtPay), end = av(r => r.endPay), rent = av(r => r.rentPaid), mon = av(r => r.moreMon), liv = av(r => r.living - (r.debtPay || 0) - (r.endPay || 0) - (r.rentPaid || 0)), rest = out - liv - debt - end - rent - mon, [f1, f2] = less(), m = (v) => v.toLocaleString('ko-KR') + '만원', cut = put - liv >= 1 && (f1 || f2), Y0 = profile.livingBaseYear || Number(String(profile.asOf || localDay()).slice(0, 4)), up = !cut && liv - put >= 1 && Y0 < nowYear();
    if (Math.abs(put - liv) < 1 && out - liv < 1) return '';
    const pc = f1 && f2 !== f1 && to >= 75 ? `${from >= 75 ? f2 : `${f1}~${f2}`}%` : `${f1}%`, add = [[debt, '대출로 내는 돈'], [end, '몇 해만 더 내는 돈'], [rent, '월세'], [mon, '따로 넣은 돈'], [rest, '세금과 건강보험료 같은 돈']].filter(x => x[0] >= 1).map(([v, n]) => `${n} ${m(v)}`);
    // 대출·월세·따로 넣은 돈까지 무엇을 더했는지 다 적음(27.01.02). 해가 바뀐 뒤에는 넣은 생활비가 물가만큼 오른 것도 적음
    return `쓰는 돈 ${m(out)}은 ${ownB && isOwn && ownB.est.some(e => e.k === 'living') ? '어림한' : '넣은'} 생활비 ${m(put)}${cut ? `에서 ${pc}를 뺀 ${m(liv)}` : up ? `(${String(Y0).slice(2)}년)이 물가만큼 오른 ${m(liv)}` : ''}${add.length ? `에 ${add.join(', ')}을 더한 돈` : ''}이에요.${cut ? ` ${quitNow() ? '나이가 들수록' : '일을 그만두면'} 덜 쓴다고 쳤어요. 월세처럼 안 줄 돈이 많으면 ${isOwn && !quitNow() && !('spend' in picks) ? '「내 숫자」의 「그만둔 뒤 생활비」를' : '맨 위의 「가정」 줄을 눌러'} 바꿔요.` : ''}`;
  }
  // 월급을 받는 동안 돈이 떨어질 때: 집값이나 결혼처럼 한 번에 나가는 돈 하나 때문인지(그것을 빼면 더 오래 가는지) 다시 셈해 봄(27.01.02)
  let bigMemo = { key: null };
  function bigCause() {
    const s = res.summary; if (!F.sum.tight) return null; if (bigMemo.key === res) return bigMemo.v; bigMemo = { key: res, v: null };
    const r = res.rows.find(x => x.year === s.depletionYear), once = [...(profile.big || []).map(b => ({ b, y: b.year, amt: b.amount, house: !!b.house, name: b.name })), ...(profile.flows || []).filter(f => !f.in && !f.mon && f.from <= s.depletionYear).map(f => ({ f, y: f.from, amt: f.amount, name: f.name }))].filter(x => x.y >= nowYear() && x.y <= s.depletionYear).sort((a, b) => b.amt - a.amt)[0]; if (!r || !once) return null;
    let d; try { if (once.house && isOwn && once.b) d = P.run(E, withTries(TaxPensionScenario.apply(AllUI.fromOwn({ ...own.a, big: (own.a.big || []).filter(b => b.k !== 'buy') }), picks, E, nowYear()).profile).profile, { quiet: true }).summary.depletionAge; else { const p = JSON.parse(JSON.stringify(profile)); if (once.b) { p.big = p.big.filter(x => !(x.year === once.y && x.amount === once.amt)); if (once.house) p.house = null; } else p.flows = p.flows.filter(x => !(x.from === once.y && x.amount === once.amt)); d = P.run(E, p, { quiet: true }).summary.depletionAge; } } catch (e) { return null; }
    if (d !== null && d <= s.depletionAge) return null; const gapW = Math.max(0, -r.end), R0 = res.rows.find(x => x.year === once.y) || r;
    return bigMemo.v = { ...once, age: once.y - F.by, year: once.y, dry: s.depletionYear, dryAge: s.depletionAge, short: gapW, had: Math.max(0, R0.end + once.amt), without: d, same: once.y === s.depletionYear, id: once.house ? 'big.buy' : null };
  }
  const bigName = (c) => c.house ? '집을 사는 데' : `「${String(c.name || '큰돈').replace(/\(.*$/, '')}」에`;
  // 돈이 떨어진 뒤: 다달이 얼마가 나오고 얼마가 모자라는지
  function afterDry() {
    const d = res.summary.depletionAge, z = HZ(); if (d === null || d >= z - 1) return ''; const l = res.rows.filter(r => !r.part && r.age > d && r.age <= Math.min(90, z)); if (!l.length) return '';
    const av = (f) => Math.round(l.reduce((t, r) => t + nowP(r, f(r)), 0) / l.length), i = av(r => r.inflow - (r.lump || 0) - (r.houseSale || 0)), o = av(r => r.outflow - (r.big || 0) + (r.moreMon || 0) - (r.taxRetire || 0)), m = (v) => v.toLocaleString('ko-KR') + '만원';
    return i <= 0 ? `${d + 1}세부터는 들어오는 돈이 없어서 월 ${m(o)}이 모자라요.` : o > i ? `${d + 1}세부터는 연금 같은 돈 월 ${m(i)}만 나와서 월 ${m(o - i)}이 모자라요.${less()[1] > less()[0] && d + 1 >= 75 ? ' 이때는 나이가 들어 덜 쓰는 것으로 쳐서 아래 금액보다 적어요.' : ''}` : '';
  }
  // 국민연금: 넣은 금액보다 크게 나오는 까닭
  function npWhy(c) {
    if (!isOwn || c.occ || !c.opt || !c.start) return ''; const z = c.opt.find(x => x.n === 0), put = own.a.np ?? ownB.guess.np, g = profile.np.realGrow; if (!z || !put || !g || Math.abs(z.month - put) < 1e4) return '';
    return `${own.a.np === null ? '어림한' : '넣은'} 국민연금은 월 ${man(put)}이에요. 받기 전까지 해마다 물가보다 ${p10(g)}씩 더 오른다고 쳐서 ${c.ref}세에는 월 ${man(z.month)}이 돼요. 두 금액 모두 요즘 물건값에 맞춘 돈이에요.`;
  }

  // ---------- 이 숫자 자세히: 넣은 숫자, 쓴 규칙, 나온 답 ----------
  function num(c, ans) {
    const a = picked.answers, A = profile.assume, [f1, f2] = less(), sum = shown(), base = `물가는 한 해 ${p10(A.inflation || 0)} 오르고, 모은 돈은 한 해 ${p10(A.returnRate)} 불어난다고 쳤어요.`;
    const inp = [`생활비 월 ${man(a.living)}`, `모은 돈 ${sum ? eokMan(sum) : '0원'}`, ...({ home: [c.now ? `집값 ${eokMan(c.now)}` : ''], np: [c.start ? `국민연금 ${c.start}세부터` : ''], work: [c.act ? `벌 돈 월 ${man(c.act)}` : ''], sev: [c.amt ? `퇴직금 ${eokMan(c.amt)}` : ''], acct: [c.act ? `한 해 넣을 돈 ${man(c.act)}` : ''], health: [], basic: [], gift: [c.act ? `줄 돈 ${eokMan(c.act)}` : ''], living: [c.act && c.st !== 'keep' ? `줄인 생활비 월 ${man(c.act)}` : ''] }[c.k] || [])].filter(Boolean);
    const rule = { living: `${aftSay()}.`, home: '집값은 물가만큼 오르고, 파는 세금과 비용은 뺐어요.', work: '번 돈에서 세금과 보험료를 뗀 돈으로 봤어요.', sev: '퇴직금 세금은 법에 적힌 비율로 셈했어요.', acct: '돌려받는 세금은 올해 낼 세금을 넘지 않게 셈했어요.', health: '건강보험료는 소득과 집값을 더해 공단이 매기는 방법대로 셈했어요.', np: '일찍 받으면 줄고 늦게 받으면 느는 비율은 국민연금법대로예요.', basic: '소득과 재산을 더한 금액이 나라가 정한 기준보다 적은지 해마다 봤어요.', gift: '받는 사람이 내는 세금까지 셈했어요.' }[c.k];
    // 그 카드의 금액이 나온 식(설05): 해마다 셈할 때 적어 둔 것을 그대로 보임
    const wk = { health: ['health'], np: ['occ', 'np'], basic: ['basic'], sev: ['taxRetire'], home: ['housing'] }[c.k] || [], wr = res.rows.find(r => !r.part && wk.some(k => r.why[k] && r[k] > 0)), wo = wr && wr.why[wk.find(k => wr.why[k] && wr[k] > 0)];
    const back = c.k === 'acct' && c.act && c.st === 'save' ? backWon(c) : 0, fml = wo && wo.formula ? `<li><b>${wr.age}세 한 해 금액이 나온 식</b><span style="white-space:pre-line">${esc(wo.formula)}</span></li>` : back ? `<li><b>돌려받는 돈이 나온 식</b>${man(c.act)} × ${p10(back / c.act)} = ${man(back)}</li>` : '';
    sheet('이 숫자는 이렇게 나왔어요', `<ol class="hu-3"><li><b>넣은 숫자</b>${inp.join(', ')}</li><li><b>쓴 규칙 <em class="ez-k">가정</em></b>${rule} ${base}</li>${fml}<li><b>나온 답</b>${ans}</li></ol><p class="small">올해부터 ${HZ()}세까지 한 해씩, 들어온 돈을 더하고 쓴 돈을 뺐어요. 모은 돈이 다 떨어지는 나이가 답이에요.</p><button class="primary ow-c" id="huNum">숫자 하나하나 보고 바꾸기</button>`, () => on('huNum', () => { closeSheet(); AllUI.open({ groups: AllUI.GROUPS(c.k) }); }));
  }
  const shown = () => { const a = AllUI.ans(); return a ? a.assets + a.ps : profile.assets; };

  const css = document.createElement('style');
  css.textContent = `#tpSay{position:fixed;left:16px;right:16px;bottom:calc(74px + env(safe-area-inset-bottom));z-index:60;max-width:448px;margin:0 auto;display:flex;flex-direction:column;gap:2px;border-radius:16px;padding:12px 16px;background:var(--okBg);color:var(--okInk);box-shadow:0 6px 24px rgba(0,0,0,.22);font-size:15px;line-height:1.45}#tpSay b{font-size:16px}#tpSay .chip{align-self:flex-start;margin-top:6px}#tpSay.bad{background:var(--redBg);color:var(--red)}
.wd{display:inline;border:0;border-bottom:2px dotted var(--blueInk);background:none;color:inherit;font:inherit;padding:0;margin:0;cursor:pointer}
.hu-3{list-style:none;padding:0!important;gap:12px!important}.hu-3 li{border-radius:14px;background:var(--bg);padding:12px 14px}.hu-3 li>b{display:block;margin-bottom:2px;color:var(--ink)}
.hu-s ol{margin:0;padding:0;list-style:none;counter-reset:s;display:flex;flex-direction:column;gap:12px}.hu-s li{counter-increment:s;position:relative;padding-left:36px;font-size:15px;line-height:1.5;color:var(--sub)}.hu-s li::before{content:counter(s);position:absolute;left:0;top:0;width:25px;height:25px;border-radius:13px;background:var(--track);color:var(--ink);font-size:14px;font-weight:800;line-height:25px;text-align:center}
.hu-to{display:flex;flex-direction:column;gap:8px}.hu-to a{display:flex;align-items:center;justify-content:center;min-height:48px;border-radius:14px;background:var(--blBg);color:var(--blueInk);font-size:15px;font-weight:700;text-decoration:none}
p.hu-w{font-size:13px!important;line-height:1.5!important;color:var(--mute)!important;margin:0;border-top:1px solid var(--track);padding-top:8px}`;
  document.head.appendChild(css);
  return { quitSheet, less, kin, setKin, isKin, diff, say, hush, saved, mark, words, screen, steps, livWhy, bigCause, bigName, afterDry, npWhy, num, WORDS, TO };
})();
