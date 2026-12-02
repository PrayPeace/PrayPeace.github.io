/* 프레이피스 서고 · CHARACTER: 캐릭터 회랑
 * js/archives/ 의 파일들은 index.html에서 번호 순서대로 읽는다 (예전 archives.js 한 파일을 나눈 것, 12-02).
 * 모두 같은 전역 공간을 쓰므로, 앞 파일의 const·let·function을 뒤 파일에서 그대로 쓴다. 읽는 순서를 바꾸지 말 것. */
// ---------- CHARACTER: 그림 중심 회랑 (지금 캐릭터 서고와 같은 서가·상태·정렬) ----------
const RULES = {
  CoC1920: 'CoC 1920년대',
  CoC현대: 'CoC 현대',
  UW: '언리미티드 월드',
  SG: '시노비가미',
  저녁노을: '저녁노을 어스름',
  에모크로아: '에모크로아',
  던전월드: '던전 월드',
  아곤: '아곤·조선 아곤',
  둘수사: '둘이서 수사',
  너냐: '너냐?!',
  인세인: '인세인',
  델타그린: '델타 그린',
  무협: '무협',
  탐공사: '탐공사',
  피아스코: '피아스코',
  TA: '트라이앵글 에이전시',
  '1시간히어로': '1시간 히어로',
  미분류: '미분류'
};
const RULE_ORDER = Object.keys(RULES);
const shelfOf = c => c['서가'] || c['룰'] || '미분류';
const isLost = c => /로스트|사망|격리|모험불가/.test(c['상태'] || '');
const playsOf = c => +c['시나리오횟수'] || (c['시나리오'] || []).length || 0;
const CS0 = { shelf: '', st: '', sort: 'img', q: '', fav: false };
let CS = { ...CS0, ...store.get('pa-cs', {}) };
// 파일 번호: 서가 순서 → 시대 → id로 늘 같은 번호. 필터·정렬과 상관없이 고정
let FILENO = null;
function fileNo(c) {
  if (!FILENO) {
    const ro = x => {
      const i = RULE_ORDER.indexOf(shelfOf(x));
      return i < 0 ? 99 : i;
    };
    const L = [...D.characters].sort(
      (a, b) => ro(a) - ro(b) || String(a['시대'] || '').localeCompare(String(b['시대'] || '')) || a.id.localeCompare(b.id)
    );
    FILENO = new Map(L.map((x, i) => [x.id, i + 1]));
  }
  return FILENO.get(c.id);
}
const pad3 = n => String(n).padStart(3, '0');
function charList() {
  const q = CS.q.trim().toLowerCase();
  const list = D.characters.filter(
    c =>
      (!CS.shelf || shelfOf(c) === CS.shelf) &&
      (!CS.fav || FAV.has(c.id)) &&
      (!CS.st ||
        (CS.st === '생존' ? /생존/.test(c['상태'] || '') : CS.st === 'lost' ? isLost(c) : !/생존/.test(c['상태'] || '') && !isLost(c))) &&
      qHit(
        [c['이름'], c['원어/별명'], c['직업'], c['시대'], c['종족'], c['시스템'], ...(c['시나리오'] || []), ...(c['태그'] || [])].join(
          ' '
        ),
        q
      )
  );
  const ro = c => {
    const i = RULE_ORDER.indexOf(shelfOf(c));
    return i < 0 ? 99 : i;
  };
  const byRule = (a, b) => ro(a) - ro(b) || String(a['시대'] || '').localeCompare(String(b['시대'] || '')) || a.id.localeCompare(b.id);
  const cmp =
    {
      img: (a, b) => !!b.img - !!a.img || byRule(a, b),
      id: byRule,
      name: (a, b) => a['이름'].localeCompare(b['이름'], 'ko'),
      plays: (a, b) => playsOf(b) - playsOf(a) || byRule(a, b)
    }[CS.sort] || byRule;
  return list.sort(cmp);
}
function charactersView() {
  const shelves = RULE_ORDER.filter(k => D.characters.some(c => shelfOf(c) === k)).concat(
    [...new Set(D.characters.map(shelfOf))].filter(k => !RULE_ORDER.includes(k))
  );
  return `<div class="pagehead"><h2>CHARACTER<span>캐릭터 서고</span></h2><p>살아 보았던 ${D.characters.length}개의 삶. 서가를 고르거나 이름·직업·시나리오로 찾아요. 그림을 누르면 인물 기록이 열려요.</p></div>
<div class="chips"><button class="chip" data-shelf="" aria-pressed="${!CS.shelf}">전체 ${D.characters.length}</button>${shelves.map(s => `<button class="chip" data-shelf="${esc(s)}" aria-pressed="${CS.shelf === s}">${esc(RULES[s] || s)} ${D.characters.filter(c => shelfOf(c) === s).length}</button>`).join('')}</div>
<div class="listbar">
  <input class="inp" id="cq" data-cs="q" type="search" value="${esc(CS.q)}" placeholder="이름 · 직업 · 시나리오 · 시대" style="flex:1;min-width:180px" aria-label="캐릭터 찾기">
  <select class="inp" data-cs="st" aria-label="상태" style="width:auto"><option value="">모든 상태</option><option value="생존"${CS.st === '생존' ? ' selected' : ''}>생존</option><option value="lost"${CS.st === 'lost' ? ' selected' : ''}>로스트·사망</option><option value="etc"${CS.st === 'etc' ? ' selected' : ''}>그 밖</option></select>
  <select class="inp" data-cs="sort" aria-label="정렬" style="width:auto"><option value="img"${CS.sort === 'img' ? ' selected' : ''}>그림 있는 인물 먼저</option><option value="id"${CS.sort === 'id' ? ' selected' : ''}>룰·시대 순</option><option value="name"${CS.sort === 'name' ? ' selected' : ''}>이름 순</option><option value="plays"${CS.sort === 'plays' ? ' selected' : ''}>시나리오 많은 순</option></select>
  <button class="btn" data-favonly aria-pressed="${CS.fav}">★ 즐겨찾기</button><button class="btn" data-rnd>🎲 아무나 한 명</button>
</div><div id="clist"></div>`;
}
function renderCharList() {
  const el = $('#clist');
  if (!el) return;
  const list = charList();
  el.innerHTML =
    `<p class="locked" style="margin:0 0 8px">${list.length}명</p>` +
    (list.length
      ? `<div class="gallery">${list.map(c => `<a class="ccard" href="#${c.id}"><div class="pic">${c.img ? `<img src="${esc(c.img)}" alt="" loading="lazy">` : `<span class="ini">${esc(c['이름'][0])}</span>`}${FAV.has(c.id) ? '<span class="fav" aria-label="즐겨찾기">★</span>' : ''}${isLost(c) ? '<span class="lost" aria-label="추모">🕯</span>' : ''}</div><div class="cap"><b>${esc(c['이름'])}</b><small>${esc(RULES[shelfOf(c)] || shelfOf(c))}${c['직업'] ? ' · ' + esc(c['직업']) : ''}</small><br><small>${esc(c['상태'] || '')}${playsOf(c) ? ` · 시나리오 ${playsOf(c)}` : ''}</small></div></a>`).join('')}</div>`
      : '<p class="empty">조건에 맞는 캐릭터가 없어요.</p>');
}
function sheetHTML(sh) {
  if (!sh) return '<p class="locked">시트가 없어요.</p>';
  const o = [];
  if (sh['특성치'])
    o.push(
      `<div class="sheet-sec"><h4>특성치 <small class="locked">값 · 1/2 · 1/5</small></h4><div class="statg">${sh['특성치'].map(([k, v]) => `<div class="st8"><small>${esc(k)}</small><b>${esc(v)}</b><i>${Math.floor(v / 2)} · ${Math.floor(v / 5)}</i></div>`).join('')}</div></div>`
    );
  if (sh['파생'])
    o.push(
      `<div class="sheet-sec"><h4>체력 · 마력 · 그 밖</h4><div class="statg">${sh['파생'].map(([k, v]) => `<div class="st8"><small>${esc(k)}</small><b>${esc(v)}</b></div>`).join('')}</div></div>`
    );
  if (sh['기능']) {
    const sk = sh['기능'],
      top = sk.filter(x => x[1] >= 50).slice(0, 16),
      li = x =>
        `<li class="${x[1] >= 50 ? 'hi' : ''}">${esc(x[0])}<b>${esc(x[1])}</b><i>${Math.floor(x[1] / 2)}·${Math.floor(x[1] / 5)}</i></li>`;
    o.push(
      `<div class="sheet-sec"><h4>주요 기능</h4><ul class="skills">${(top.length ? top : sk.slice(0, 8)).map(li).join('')}</ul><details class="more"><summary>모든 기능 ${sk.length}개 보기</summary><ul class="skills">${sk.map(li).join('')}</ul></details></div>`
    );
  }
  if (sh['무기'])
    o.push(
      `<div class="sheet-sec"><h4>무기</h4><div class="tblwrap"><table class="wp"><thead><tr><th>무기</th><th>성공</th><th>피해</th><th>사거리</th></tr></thead><tbody>${sh['무기'].map(w => `<tr><td>${esc(w[0])}</td><td class="n">${esc(w[1])}</td><td class="n">${esc(w[2])}</td><td>${esc(w[3] ?? '')}</td></tr>`).join('')}</tbody></table></div></div>`
    );
  if (sh['소지품'])
    o.push(
      `<div class="sheet-sec"><h4>소지품</h4><ul class="skills">${sh['소지품'].map(x => `<li>${esc(Array.isArray(x) ? x.join(' ') : x)}</li>`).join('')}</ul></div>`
    );
  if (sh['기본'])
    o.push(
      `<div class="sheet-sec"><h4>기본 수치</h4><div class="statg">${sh['기본'].map(([k, v]) => `<div class="st8"><small>${esc(k)}</small><b>${esc(v)}</b></div>`).join('')}</div></div>`
    );
  if (sh['판정']) {
    const P = sh['판정'],
      dmg = P.filter(x => /^피해/.test(x[0])),
      chk = P.filter(x => !/^피해/.test(x[0])),
      mod = f => {
        const m = String(f).match(/([+-]\d+)$/);
        return m ? m[1] : f;
      };
    if (chk.length)
      o.push(
        `<div class="sheet-sec"><h4>판정</h4><ul class="skills">${chk
          .map(x => {
            const md = mod(x[1]);
            return `<li class="${parseInt(md) >= 3 ? 'hi' : ''}" title="${esc(x[1])}">${esc(x[0])}<b>${esc(md)}</b></li>`;
          })
          .join('')}</ul></div>`
      );
    if (dmg.length)
      o.push(
        `<div class="sheet-sec"><h4>피해</h4><ul class="skills">${dmg.map(x => `<li>${esc(x[0].replace(/^피해\(?|\)$/g, ''))}<b>${esc(x[1])}</b></li>`).join('')}</ul></div>`
      );
  }
  if (sh['가방'])
    o.push(
      `<div class="sheet-sec"><h4>가방</h4><div class="tblwrap"><table class="wp"><thead><tr><th>물품</th><th>개수</th><th>태그·효과</th></tr></thead><tbody>${sh['가방'].map(w => `<tr><td>${esc(w[0])}</td><td class="n">${esc(w[1])}</td><td>${esc(w[2] ?? '')}</td></tr>`).join('')}</tbody></table></div></div>`
    );
  if (sh['내용'])
    o.push(
      `<div class="sheet-sec"><h4>시트 내용</h4><div class="slines">${sh['내용']
        .slice(0, 2)
        .map(b => `<p>${(Array.isArray(b) ? b : [b]).map(esc).join('<br>')}</p>`)
        .join('')}</div>${
        sh['내용'].length > 2
          ? `<details class="more"><summary>시트 전체 보기</summary><div class="slines">${sh['내용']
              .slice(2)
              .map(b => `<p>${(Array.isArray(b) ? b : [b]).map(esc).join('<br>')}</p>`)
              .join('')}</div></details>`
          : ''
      }</div>`
    );
  return o.join('') || '<p class="locked">시트가 없어요.</p>';
}
// 연대기 합치기: 세션 번호만으로 같다고 보지 않는다. 번호가 같고 날짜가 맞거나(한쪽이 비었거나) 새 날짜가 추정일 때만 같은 기록.
// 지금 서고에 확인된 날짜가 있으면 새 추정 날짜로 덮지 않는다. 남는 기존 기록은 지우지 않고 함께 보인다.
function chronicle(c) {
  const ss = sessionsOfChar(c.id),
    old = (c['연대기'] || []).map(r => ({
      no: String(r[0]),
      title: String(r[1] || '').replace(/_/g, ' '),
      date: r[2] || '',
      used: false
    }));
  const rows = ss.map(s => {
    const nd = s.date && s.date.v ? s.date.v : '';
    const m = old.find(
      o =>
        !o.used &&
        o.no === String(s.no) &&
        (!o.date || !nd || o.date.startsWith(nd.slice(0, 7)) || nd.startsWith(o.date.slice(0, 7)) || !dateSure(s.date))
    );
    if (m) m.used = true;
    const keepOld = m && m.date && !dateSure(s.date);
    return {
      s,
      no: s.no,
      date: keepOld ? m.date : nd,
      dateHTML: keepOld
        ? `<span class="dt" title="지금 캐릭터 서고에 적힌 날짜">${esc(m.date.replace(/-/g, '.'))}</span>`
        : dateText(s.date),
      conflict: m && m.date && nd && !m.date.startsWith(nd) && dateSure(s.date) ? m.date : null,
      matched: !!m
    };
  });
  old
    .filter(o => !o.used)
    .forEach(o => rows.push({ old: o, no: o.no, date: o.date, dateHTML: esc(o.date ? o.date.replace(/-/g, '.') : '일자 미상') }));
  rows.sort(
    (a, b) => (a.date || '9999').localeCompare(b.date || '9999') || String(a.no).localeCompare(String(b.no), undefined, { numeric: true })
  );
  return { rows, fromSessions: ss.length, fromOld: old.filter(o => !o.used).length };
}
function charDetail(c) {
  const ss = sessionsOfChar(c.id),
    CH = chronicle(c);
  const dice = diceRows(c),
    album = c['앨범'] || [];
  const tab = store.get('pa-ctab', '인물');
  const story = c['이야기'] || '';
  const first = story.split(/(?<=[.!?。])\s/)[0];
  const tabs = ['인물', '시트', '연대기', '앨범'];
  const prose = [
    ['외견', '외견'],
    ['성격', '성격'],
    ['배경', '배경']
  ]
    .filter(([k]) => c[k])
    .map(([k, l]) => `<h4>${l}</h4><p>${esc(String(c[k]).replace(/ \/ /g, '\n'))}</p>`)
    .join('');
  const kv = [
    ['원어/별명', '원어·별명'],
    ['성별', '성별'],
    ['나이', '나이'],
    ['국적', '국적'],
    ['종족', '종족'],
    ['직업', '직업'],
    ['시대', '시대'],
    ['이성', '이성'],
    ['시스템', '룰']
  ]
    .filter(([k]) => c[k])
    .map(([k, l]) => `<dt>${l}</dt><dd>${esc(c[k])}</dd>`)
    .join('');
  const tagList = [c['시대'], c['직업'], ...(c['시나리오'] || [])].filter(Boolean);
  const panes = {
    인물: `${memHTML(c)}
    <dl class="kv">${kv}</dl>
    ${story ? `<div class="prose"><h4>이야기</h4>${role === 'admin' || store.get('pa-spoil-' + c.id, false) || first === story ? `<p>${esc(story)}</p>` : `<p>${esc(first)}</p><button class="btn sm" data-spoil="${c.id}">스포일러 포함 · 이어서 읽기</button>`}</div>` : ''}
    <div class="prose">${prose || '<p class="locked">인물 소개가 아직 없어요.</p>'}${c['비고'] ? `<h4>비고</h4><p>${esc(String(c['비고']).replace(/ \/ /g, '\n'))}</p>` : ''}</div>
    ${tagList.length ? `<div style="margin-top:12px">${tagList.map(t => `<button class="tag" style="background:none;cursor:pointer" data-searchfor="${esc(t)}">#${esc(t)}</button>`).join('')}</div>` : ''}
    <div class="prose">${relHTML(c)}</div>`,
    시트: sheetHTML(c['시트']) + histHTML(c),
    연대기: `<p class="locked" style="margin:0 0 8px">세션 기록 ${CH.fromSessions}줄과 지금 캐릭터 서고의 연대기 ${CH.fromOld}줄을 합쳐 시간순으로 보여요. 기존 기록은 지우지 않아요.</p><ol class="chron">${CH.rows.map(r => (r.s ? `<li><span class="n">${r.no ?? '—'}</span><a href="#${r.s.id}">${esc(r.s.title)}${r.s.part && ptSessions(r.s.playthroughId).length > 1 ? ` · ${r.s.part}번째` : ''}</a><span class="d">${r.dateHTML}</span></li>` : `<li><span class="n">${esc(r.no)}</span><span>${esc(r.old.title)} <span class="tag">기존 서고 기록</span></span><span class="d">${r.dateHTML}</span></li>`)).join('')}</ol>${!CH.rows.length ? '<p class="locked">기록이 없어요.</p>' : ''}`,
    앨범: album.length
      ? `<div class="album">${album.map(([p, cap], i) => `<figure><button data-lbopen="${c.id}" data-i="${i}" aria-label="${esc(cap || '그림')} 크게 보기"><img src="${esc(p)}" alt="${esc(cap || '')}" loading="lazy"></button>${cap ? `<figcaption>${esc(cap)}</figcaption>` : ''}</figure>`).join('')}</div>`
      : '<p class="locked">앨범 그림이 아직 없어요.</p>'
  };
  const t = tabs.includes(tab) ? tab : '인물';
  const { prev, next } = prevNext(c);
  return `<div class="cnav"><a href="#characters" class="btn back">← 캐릭터 서고</a><span>${prev ? `<a class="btn sm" href="#${prev.id}" title="${esc(prev['이름'])}">‹ 이전</a>` : ''}${next ? `<a class="btn sm" href="#${next.id}" title="${esc(next['이름'])}">다음 ›</a>` : ''}</span></div>
<div class="cd ${enterClass(c)}"><aside>${c.img ? '' : '<div class="portrait ini">' + esc(c['이름'][0]) + '</div>'}<img class="portrait"${c.img ? '' : ' hidden'} src="${esc(c.img)}" alt="${esc(c['이름'])}" data-lbopen="${c.id}" data-i="-1"><div>
  <div class="fileno" title="서가 순서로 매긴 서고 파일 번호">FILE #${pad3(fileNo(c))} <span>· ${pad3(fileNo(c))} / ${pad3(D.characters.length)}</span></div>
  <h2>${esc(c['이름'])}</h2>${c['한마디'] ? `<p class="tagline">“${esc(c['한마디'])}”</p>` : ''}<div><span class="tag gold">${esc(RULES[shelfOf(c)] || shelfOf(c))}</span><span class="tag">${esc(c['상태'] || '')}</span><span class="tag" title="세션 기록에 연결된 수">세션 기록 ${ss.length}</span>${playsOf(c) ? `<span class="tag" title="캐릭터 시트에 적힌 시나리오 수">시나리오 ${playsOf(c)}</span>` : ''}</div>
  <div class="locked" style="margin-top:6px">${esc([c['시스템'] || c['룰'], c['직업']].filter(Boolean).join(' · '))}</div>
  <div class="actions"><button class="btn" data-fav="${c.id}" aria-pressed="${FAV.has(c.id)}">${FAV.has(c.id) ? '★ 즐겨찾기됨' : '☆ 즐겨찾기'}</button><button class="btn" data-share="${c.id}">링크 복사</button><button class="btn" data-card="${c.id}">소개 카드 PNG</button>${isAdmin() ? `<button class="btn" data-pick="${c.id}" aria-pressed="${PICKS.includes(c.id)}">${PICKS.includes(c.id) ? '★ 첫 화면 추천됨' : '첫 화면에 추천'}</button>` : ''}${dice.ok.length ? `<button class="btn gilt" data-dice="${c.id}">🎲 판정 굴리기</button>` : ''}</div>
  ${album.length ? `<div class="locked" style="margin-top:8px">그림을 누르면 크게 보여요 · 앨범 ${album.length}장</div>` : ''}
</div></aside>
<section><div class="tabs" role="tablist">${tabs.map(x => `<button role="tab" aria-selected="${x === t}" data-ctab="${x}">${x}${x === '앨범' && album.length ? ` ${album.length}` : ''}${x === '연대기' ? ` ${CH.rows.length}` : ''}</button>`).join('')}</div>
<div role="tabpanel">${panes[t]}</div></section></div>`;
}
