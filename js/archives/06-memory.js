/* 프레이피스 서고 · MEMORY·발자취
 * js/archives/ 의 파일들은 index.html에서 번호 순서대로 읽는다 (예전 archives.js 한 파일을 나눈 것, 12-02).
 * 모두 같은 전역 공간을 쓰므로, 앞 파일의 const·let·function을 뒤 파일에서 그대로 쓴다. 읽는 순서를 바꾸지 말 것. */
// ---------- MEMORY: 감상 중심 ----------
function memoryView() {
  const lost = D.characters.filter(isLost);
  const albums = D.characters.filter(c => (c['앨범'] || []).length).sort((a, b) => b['앨범'].length - a['앨범'].length);
  const halls = [
    ['명대사', '세션 속 대사와 캐릭터 대표 대사', 'quote'],
    ['전설적인 주사위', '믿기 힘든 판정의 순간', 'dice'],
    ['웃겼던 순간', '다시 읽어도 웃긴 장면', 'laugh'],
    ['감동적인 장면', '오래 남은 장면', 'moment']
  ];
  const memLine = m => {
    const s = byId[m.sessionId];
    return `<p style="margin-top:12px;color:var(--ivory)">${m.kind === 'quote' ? `<span style="font-family:var(--f-head);font-size:16px">“${esc(memText(m))}”</span>` : esc(memText(m))}${m.pinned ? ' <span class="tag gold">고정</span>' : ''}${isAdmin() && memVis(m) !== '공개' ? ' <span class="tag warn">친구에게만</span>' : ''}<br><small class="locked">${m.who ? esc(m.who) + ' · ' : ''}${s ? `<a href="#${s.id}" style="color:var(--gilt)">${esc(s.title)}</a>` : m.title ? esc(m.title) : ''}</small></p>`;
  };
  const quotes = D.characters.filter(c => c['한마디']);
  const day = Math.floor(Date.now() / 864e5),
    qs = quotes.length
      ? Array.from({ length: Math.min(4, quotes.length) }, (_, i) => quotes[(day * 7 + i * 13) % quotes.length]).filter(
          (c, i, a) => a.indexOf(c) === i
        )
      : [];
  return `<section class="mhead"><div class="eyebrow">THE PRAYPEACE ARCHIVES</div><h2>MEMORY</h2><p>모험은 끝났지만, 이야기는 남아 있다.</p></section>
<div class="sect-t">HALL OF MEMORIES</div>
<section class="halls">${halls
  .map(
    (
      [h, p],
      i
    ) => `<div class="hall"><div class="k">${['QUOTES', 'LEGENDARY DICE', 'LAUGHTER', 'MOMENTS'][i]}</div><h3>${h}</h3><p>${p}</p>
  ${shownMems(halls[i][2]).map(memLine).join('')}
  ${i === 0 && qs.length ? qs.map(c => `<p style="margin-top:12px;color:var(--ivory);font-family:var(--f-head);font-size:16px">“${esc(c['한마디'])}” <a href="#${c.id}" style="font-size:13px;color:var(--gilt);font-family:var(--f-kr)">— ${esc(c['이름'])}</a></p>`).join('') + `<p class="locked" style="margin-top:8px">대표 대사 ${quotes.length}개 중 오늘의 ${qs.length}개</p>` : shownMems(halls[i][2]).length ? '' : `<p style="margin-top:12px" class="locked">${isAdmin() ? '아직 건 추억이 없어요. <a href="#inbox" style="color:var(--gilt)">작업함</a>의 명장면 후보에서 걸어요.' : role === 'visitor' ? '로그인하면 더 많은 추억이 보여요.' : '아직 걸린 추억이 없어요.'}</p>`}</div>`
  )
  .join('')}</section>
<div class="sect-t">GALLERY</div>
<p class="locked" style="text-align:center;margin:-4px 0 14px">캐릭터 서고와 같은 대표 그림을 보여요. 누르면 그 캐릭터의 앨범 ${albums.reduce((n, c) => n + c['앨범'].length, 0)}장을 넘겨 볼 수 있어요.</p>
${albums.length ? `<div class="gallery">${albums.map(c => `<button class="ccard" style="padding:0;text-align:left;font:inherit;color:inherit;cursor:zoom-in" data-lbopen="${c.id}" data-i="-1"><div class="pic"><img src="${esc(c.img || c['앨범'][0][0])}" alt="" loading="lazy"><span class="fav">${c['앨범'].length}장</span></div><div class="cap"><b>${esc(c['이름'])}</b><small>${esc(RULES[shelfOf(c)] || shelfOf(c))}</small></div></button>`).join('')}</div>` : '<p class="empty">앨범 그림이 아직 없어요.</p>'}
<section class="memoriam"><div class="k">IN MEMORIAM</div><h3>돌아오지 못한 이들에게</h3><p class="locked" style="font-size:14px">그들이 남긴 마지막 이야기.</p>
${lost.length ? `<div style="margin-top:12px">${lost.map(c => `<a class="pc" href="#${c.id}">${c.img ? `<img src="${esc(c.img)}" alt="">` : ''}${esc(c['이름'])} <small class="locked">${esc(c['상태'])}</small></a>`).join('')}</div>` : '<p style="margin:10px 0 0">아직 돌아오지 못한 이가 없어요.</p>'}</section>`;
}
// ---------- 발자취 ----------
function journeyView(y) {
  const ys = yearsAll();
  y = y && ys.includes(y) ? y : ys[ys.length - 1];
  const ss = D.sessions.filter(s => yearOf(s) === y).sort(cmpAsc),
    sure = ss.filter(s => dateSure(s.date)).length;
  const pcs = new Map();
  ss.forEach(s =>
    (s.pcs || []).forEach(p => {
      if (typeof p === 'string') pcs.set(p, (pcs.get(p) || 0) + 1);
    })
  );
  const top = [...pcs.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3);
  const pts = [...new Set(ss.map(s => s.playthroughId))].map(id => ptInfo(id));
  const doneY = D.playthroughs.map(p => ptInfo(p.id)).filter(i => i.shown === '완주' && i.endedAt && +i.endedAt.slice(0, 4) === y).length,
    doneNoDate = D.playthroughs.map(p => ptInfo(p.id)).filter(i => i.shown === '완주' && !i.endedAt).length;
  const unknown = D.sessions.filter(s => !yearOf(s)).length;
  const firstY = c => {
      const s = sessionsOfChar(c.id).find(x => yearOf(x));
      return s ? yearOf(s) : null;
    },
    lastS = c => {
      const L = sessionsOfChar(c.id).filter(x => yearOf(x));
      return L[L.length - 1];
    };
  const newChars = D.characters.filter(c => firstY(c) === y),
    bye = D.characters.filter(c => isLost(c) && lastS(c) && yearOf(lastS(c)) === y);
  const lostNoDate = D.characters.filter(c => isLost(c) && !lastS(c)).length;
  const face = c => `<a class="pc" href="#${c.id}">${c.img ? `<img src="${esc(c.img)}" alt="">` : ''}${esc(c['이름'])}</a>`;
  return `<div class="pagehead"><h2>THE JOURNEY<span>나의 TRPG 발자취</span></h2><p>연도를 누르면 그해의 연감이 열려요. 세션 수·회차 수·완주 수는 따로 세요. 날짜를 모르는 세션 ${unknown}회는 어느 해에도 들어가지 않아요.</p></div>
${campLinks()}
<div class="journey">${ys.map(v => `<a class="yr" href="#journey/${v}" aria-current="${v === y}"><i></i><span>${v}</span><small>${D.sessions.filter(s => yearOf(s) === v).length}회</small></a>`).join('')}</div>
<div class="yearbook"><div class="k">YEARBOOK</div><h3 style="font-family:var(--f-head);margin:4px 0 6px;font-size:20px">${y}년의 모험</h3>
<div class="ybgrid">
  <div><b>${ss.length}</b><small>세션 · 날짜 확정 ${sure} · 추정 ${ss.length - sure}</small></div>
  <div><b>${pts.length}</b><small>시나리오 회차</small></div>
  <div><b>${doneY}</b><small>이 해에 완주 (대장 확인, 끝난 날 기준)${doneNoDate ? ` · 끝난 날 모름 ${doneNoDate}` : ''}</small></div>
  <div><b>${ss.filter(s => s.role === 'KP').length}</b><small>키퍼링</small></div>
  <div><b>${newChars.length}</b><small>처음 세션에 나온 캐릭터</small></div>
  <div><b>${bye.length}</b><small>작별한 인물 · 마지막 세션이 이 해인 로스트·사망${lostNoDate ? ` · 세션 기록 없는 ${lostNoDate}명은 빠짐` : ''}</small></div>
</div>
${top.length ? `<p style="margin:6px 0">가장 많이 함께한 캐릭터: ${top.map(([id, n]) => `<a href="#${id}">${esc(chars[id]['이름'])}</a> ${n}회`).join(' · ')}</p>` : ''}
${rulesRow(ss)}
${memsOf(ss)}
${newChars.length ? `<h4 class="ybh">새로 만난 캐릭터</h4><div class="pcs">${newChars.map(face).join('')}</div>` : ''}
${bye.length ? `<h4 class="ybh">🕯 작별한 인물</h4><div class="pcs">${bye.map(c => `<span>${face(c)}<small class="locked"> 마지막 세션 ${esc(lastS(c).title)}</small></span>`).join('')}</div>` : ''}
<ol class="chron" style="margin-top:8px">${ss.map(s => `<li><span class="n">${s.no ?? '—'}</span><a href="#${s.id}">${esc(s.title)}</a><span class="d">${dateText(s.date)}</span></li>`).join('') || '<li class="locked">이 해의 세션이 없어요.</li>'}</ol>
${ss.length && sure < ss.length ? `<p class="locked" style="margin:8px 0 0">이 해의 세션 ${ss.length - sure}회는 파일 날짜로 짐작한 것이라 실제 해와 다를 수 있어요.</p>` : ''}</div>`;
}

// 돌아보기 도우미: 룰 비율, 그 세션들에 걸린 추억(보여도 되는 것만), 캠페인 바로가기
function rulesRow(ss) {
  const r = countBy(ss, s => s.rule || '미기록');
  return r.length
    ? `<h4 class="ybh">룰</h4><div>${r.map(([k, n]) => `<span class="tag">${esc(ruleLabel(k))} ${n}</span>`).join('')}</div>`
    : '';
}
function memsOf(ss) {
  const ids = new Set(ss.map(s => s.id)),
    L = Object.keys(MEM_KIND)
      .flatMap(k => shownMems(k))
      .filter(m => ids.has(m.sessionId));
  if (!L.length)
    return role === 'visitor' && ss.length ? '<p class="locked" style="margin:8px 0 0">로그인하면 이 기간의 추억이 더 보여요.</p>' : '';
  return `<h4 class="ybh">이 기간의 추억 ${L.length}</h4>${Object.keys(MEM_KIND)
    .map(k => {
      const M = L.filter(m => m.kind === k);
      return M.length
        ? `<div class="ybmem"><div class="k">${esc(MEM_KIND[k])}</div>${M.map(m => {
            const s = byId[m.sessionId];
            return `<p>${m.kind === 'quote' ? `“${esc(memText(m))}”` : esc(memText(m))}${m.pinned ? ' <span class="tag gold">고정</span>' : ''}<br><small class="locked">${m.who ? esc(m.who) + ' · ' : ''}${s ? `<a href="#${s.id}">${esc(s.title)}</a>` : esc(m.title || '')}</small></p>`;
          }).join('')}</div>`
        : '';
    })
    .join('')}`;
}
const campSessions = id => D.sessions.filter(s => s.campaignId === id).sort(cmpAsc);
function campLinks() {
  const C = D.campaigns.filter(c => campSessions(c.id).length);
  return C.length
    ? `<p class="camplinks">캠페인 돌아보기: ${C.map(c => `<a class="btn sm" href="#journey/c/${c.id}">${esc(c.title)}</a>`).join(' ')}</p>`
    : '';
}
function campaignBook(id) {
  const c = camp[id];
  if (!c) return `<p class="empty" style="margin-top:20px">그런 캠페인이 없어요. <a href="#journey">발자취로</a></p>`;
  const ss = campSessions(id),
    dated = ss.filter(s => s.date && s.date.v);
  const pcs = new Map();
  ss.forEach(s =>
    (s.pcs || []).forEach(p => {
      if (typeof p === 'string' && chars[p]) pcs.set(p, (pcs.get(p) || 0) + 1);
    })
  );
  const pts = [...new Set(ss.map(s => s.playthroughId).filter(Boolean))].map(pid => ({
    pid,
    i: ptInfo(pid),
    sc: scen[PT[pid]?.scenarioId],
    n: ss.filter(s => s.playthroughId === pid)
  }));
  const lost = [...pcs.keys()].map(p => chars[p]).filter(isLost);
  const face = (p, n) => {
    const ch = chars[p];
    return `<a class="pc" href="#${p}">${ch.img ? `<img src="${esc(ch.img)}" alt="">` : ''}${esc(ch['이름'])}${n ? ` <small class="locked">${n}회</small>` : ''}</a>`;
  };
  return `<div class="pagehead"><h2>CAMPAIGN<span>${esc(c.title)} 돌아보기</span></h2><p><a href="#journey">← 발자취</a> · 기록된 세션만 모았어요. 날짜를 모르는 세션은 맨 뒤에 놓여요.</p></div>
${campLinks()}
<div class="yearbook"><div class="k">CAMPAIGN BOOK</div><h3 style="font-family:var(--f-head);margin:4px 0 6px;font-size:20px">${esc(c.title)}</h3>
<div class="ybgrid">
  <div><b>${ss.length}</b><small>세션</small></div>
  <div><b>${pts.length}</b><small>시나리오 회차</small></div>
  <div><b>${pts.filter(x => x.i.shown === '완주').length}</b><small>완주 (대장 확인)</small></div>
  <div><b>${pcs.size}</b><small>함께한 대장 캐릭터</small></div>
  <div><b>${dated.length ? dateText(dated[0].date, true).replace(' 추정', '') : '—'}</b><small>첫 세션${dated.length > 1 ? ` · 마지막 ${esc(dateText(dated[dated.length - 1].date, true).replace(' 추정', ''))}` : ''}</small></div>
  <div><b>${lost.length}</b><small>작별한 인물 (로스트·사망)</small></div>
</div>
${
  pcs.size
    ? `<h4 class="ybh">함께한 캐릭터</h4><div class="pcs">${[...pcs.entries()]
        .sort((a, b) => b[1] - a[1])
        .map(([p, n]) => face(p, n))
        .join('')}</div>`
    : ''
}
${pts.length ? `<h4 class="ybh">시나리오 회차</h4>${pts.map(x => `<div style="margin:4px 0">${x.sc ? `<a href="#${x.sc.id}">${esc(x.sc.title)}</a>` : esc(x.pid)} <small class="locked">세션 ${x.n.length}회</small> ${ptLabel(x.i)}</div>`).join('')}` : ''}
${rulesRow(ss)}
${memsOf(ss)}
${lost.length ? `<h4 class="ybh">🕯 작별한 인물</h4><div class="pcs">${lost.map(ch => face(ch.id)).join('')}</div>` : ''}
<h4 class="ybh">세션 흐름</h4>
<ol class="chron" style="margin-top:8px">${ss.map(s => `<li><span class="n">${s.no ?? '—'}</span><a href="#${s.id}">${esc(s.title)}</a><span class="d">${dateText(s.date)}</span></li>`).join('') || '<li class="locked">세션이 없어요.</li>'}</ol></div>`;
}
