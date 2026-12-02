/* 프레이피스 서고 · 처음 화면: 전시실
 * js/archives/ 의 파일들은 index.html에서 번호 순서대로 읽는다 (예전 archives.js 한 파일을 나눈 것, 12-02).
 * 모두 같은 전역 공간을 쓰므로, 앞 파일의 const·let·function을 뒤 파일에서 그대로 쓴다. 읽는 순서를 바꾸지 말 것. */
// ---------- 처음: 전시실 ----------
function yearsAll() {
  const ys = D.sessions.map(yearOf).filter(Boolean);
  const lo = Math.min(...ys),
    hi = Math.max(new Date().getFullYear(), ...ys);
  return Array.from({ length: hi - lo + 1 }, (_, i) => lo + i);
}
function todayLines() {
  const dated = D.sessions.filter(s => s.date && s.date.v).sort(cmpAsc),
    recent = dated.slice(-3).reverse();
  const going = D.playthroughs
    .map(p => ({ p, i: ptInfo(p.id) }))
    .filter(x => x.i.shown === '진행 중')
    .map(x => scen[x.p.scenarioId])
    .filter(Boolean);
  const d = new Date(),
    md = String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'),
    y = d.getFullYear();
  const ago = D.sessions.filter(s => s.date && s.date.prec === 'day' && s.date.v.slice(5) === md && +s.date.v.slice(0, 4) < y);
  const row = (k, html) => (html ? `<li><b>${k}</b><span>${html}</span></li>` : '');
  const L = [
    row('최근 추가', recent.map(s => `<a href="#${s.id}">${esc(s.title)}</a> <small>${dateText(s.date, true)}</small>`).join(' · ')),
    row(
      '진행 중인 모험',
      going
        .slice(0, 3)
        .map(sc => `<a href="#${sc.id}">${esc(sc.title)}</a>`)
        .join(' · ')
    ),
    row(
      '몇 년 전 오늘',
      ago
        .slice(0, 3)
        .map(
          s =>
            `<a href="#${s.id}">${y - +s.date.v.slice(0, 4)}년 전 · ${esc(s.title)}</a>${dateSure(s.date) ? '' : ' <small>추정</small>'}`
        )
        .join(' · ')
    )
  ].join('');
  return L ? `<ul class="today">${L}</ul>` : '';
}
function exhibit() {
  const C = D.characters,
    rich = c => sessionsOfChar(c.id).length * 3 + (c['연대기'] || []).length * 2 + (c['앨범'] || []).length + (c['이야기'] ? 2 : 0);
  let picks = PICKS.map(id => chars[id]).filter(Boolean);
  const auto = !picks.length;
  if (auto) picks = [...C].sort((a, b) => rich(b) - rich(a)).slice(0, 3);
  const d = new Date(),
    md = String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const onDay = D.sessions.filter(s => s.date && s.date.prec === 'day' && s.date.v.slice(5) === md && (s.pcs || []).some(p => chars[p]));
  const seed = Math.floor(Date.now() / 864e5),
    withImg = C.filter(c => c.img);
  const todS = onDay.length ? onDay[seed % onDay.length] : null,
    tod = todS ? chars[todS.pcs.find(p => chars[p])] : withImg[seed % withImg.length];
  const short = c => c['한마디'] || (c['이야기'] || '').split(/(?<=[.!?。])\s/)[0];
  const card = (c, why) =>
    `<a class="pick" href="#${c.id}"><span class="pp">${c.img ? `<img src="${esc(c.img)}" alt="" loading="lazy">` : `<span class="ini">${esc(c['이름'][0])}</span>`}</span><span class="ptx"><small>${esc(why)}</small><b>${esc(c['이름'])}</b>${short(c) ? `<q>${esc(short(c))}</q>` : ''}</span></a>`;
  return `<div class="sect-t">${auto ? 'LONG STORIES · 오래 이어진 이야기' : "CURATOR'S PICK · 서고지기의 추천"}</div>
<section class="picks">${picks.map(c => card(c, auto ? `${Math.max(sessionsOfChar(c.id).length, playsOf(c))}번의 모험` : '서고지기의 추천')).join('')}${tod ? card(tod, todS ? `오늘의 캐릭터 · ${todS.date.v.slice(0, 4)}년 오늘 플레이` : '오늘의 캐릭터') : ''}</section>`;
}
function home() {
  const real = D.meta.totalsReal.characters,
    nS = D.sessions.length,
    nSc = D.scenarios.length;
  const pool = D.sessions.filter(s => s.summary && sumPub(s) != null);
  const pick = pool.length ? pool[Math.floor(Date.now() / 864e5) % pool.length] : null;
  const pc = pick && (pick.pcs || []).map(p => chars[p]).find(Boolean);
  return `
<section class="hero">${EMBLEM}
  <div class="eyebrow">EX LIBRIS · EST. 2021</div>
  <h1>THE PRAYPEACE ARCHIVES</h1>
  <div class="sub">수많은 세계, 수많은 삶, 그리고 우리가 만든 이야기.</div>
</section>
<section class="stats">
  <div class="stat"><b>${real}</b><small>CHARACTERS</small><span>살아 보았던 삶</span><em>캐릭터 서고 전체</em></div>
  <div class="stat"><b>${nS}</b><small>SESSIONS</small><span>함께한 시간</span><em>정리된 세션 기록</em></div>
  <div class="stat"><b>${nSc}</b><small>SCENARIOS</small><span>모험했던 세계</span><em>정리된 시나리오</em></div>
</section>
<div class="sect-t">THE COLLECTIONS</div>
<section class="cols">
  ${[
    ['sessions', 'session', '01', 'SESSION', '세션 기록', '함께 만들어 온 이야기'],
    ['characters', 'character', '02', 'CHARACTER', '캐릭터 서고', '우리가 살아 보았던 삶'],
    ['scenarios', 'scenario', '03', 'SCENARIO', '시나리오 서고', '모험이 기다리는 세계'],
    ['memory', 'memory', '04', 'MEMORY', '추억관', '잊고 싶지 않은 순간들'],
    ['player', 'player', '05', 'PLAYER', '플레이어 서고', '이 서고의 주인은 어떤 플레이어일까']
  ]
    .map(
      ([h, i, n, t, k, p]) => `
  <a class="coll" href="#${h}"><div class="ph"><img src="img/coll-${i}.svg" alt="" loading="lazy"></div><div class="meta"><div class="no">${n}</div><h3>${t}</h3><p><b>${k}</b>${p}</p></div></a>`
    )
    .join('')}
</section>
${todayLines()}
${exhibit()}
<section class="duo">
  <div class="panel"><div class="k">FROM THE ARCHIVES</div><h2>서고에서 꺼낸 오래된 기억</h2>
  ${
    pick
      ? `<a class="memory" href="#${pick.id}">${pc ? `<img src="${esc(pc.img)}" alt="">` : '<span class="noimg"></span>'}<div><b>${esc(pick.title)}</b><div style="color:var(--dust);font-size:13px">${dateText(pick.date)}${pc ? ' · ' + esc(pc['이름']) : ''}</div><div style="font-size:13.5px;margin-top:4px">${esc(sumPub(pick))}</div><div style="color:var(--gilt);font-size:12.5px;margin-top:4px">다시 만나기 →</div></div></a>`
      : `<p class="locked" style="margin:0">${isAdmin() ? '승인한 요약이 아직 없어요. <a href="#inbox">작업함</a>에서 요약을 승인하면 하루에 하나씩 여기에 나타나요.' : '오늘 다시 만날 이야기를 준비하고 있어요.'}</p>`
  }
  </div>
  <div class="panel"><div class="k">THE JOURNEY</div><h2>나의 TRPG 발자취</h2>
    <div class="journey">${yearsAll()
      .map(y => {
        const n = D.sessions.filter(s => yearOf(s) === y).length;
        return `<a class="yr" href="#journey/${y}"><i></i><span>${y}</span><small>${n}회</small></a>`;
      })
      .join('')}</div>
  </div>
</section>
<section class="toolrow">
  <a href="https://praypeace.github.io/TRPG_Archive/" target="_blank" rel="noopener"><b>TRPG Archive ↗</b><span>새로운 이야기를 시작하는 곳</span></a>
  <a href="dice.html"><b>ORACLE DICE ↗</b><span>AI 마스터와 노는 날의 주사위</span></a>
</section>`;
}
