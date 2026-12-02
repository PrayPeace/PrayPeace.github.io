/* 프레이피스 서고 · SESSION: 세션 탐색기
 * js/archives/ 의 파일들은 index.html에서 번호 순서대로 읽는다 (예전 archives.js 한 파일을 나눈 것, 12-02).
 * 모두 같은 전역 공간을 쓰므로, 앞 파일의 const·let·function을 뒤 파일에서 그대로 쓴다. 읽는 순서를 바꾸지 말 것. */
// ---------- SESSION: 세션 탐색기 ----------
const SQ0 = { q: '', year: '', rule: '', role: '', st: '', camp: '', pc: '', src: '', sort: 'new', group: true, page: 1 };
let SQ = { ...SQ0, ...store.get('pa-sq', {}) };
const PAGE = 12;
function sessionMatches(s) {
  const q = SQ.q.trim().toLowerCase();
  if (q) {
    const hay = [
      s.no,
      s.title,
      s.rule,
      dateText(s.date, true),
      camp[s.campaignId]?.title,
      ...(s.pcs || []).map(pcName),
      canSeeSummary(s) ? shownSum(s) : ''
    ].join(' ');
    if (!qHit(hay, q)) return false;
  }
  if (SQ.year) {
    if (SQ.year === '미상' ? yearOf(s) : String(yearOf(s)) !== SQ.year) return false;
  }
  if (SQ.rule && s.rule !== SQ.rule) return false;
  if (SQ.role && s.role !== SQ.role) return false;
  if (SQ.st && ptInfo(s.playthroughId)[isAdmin() ? 'status' : 'shown'] !== SQ.st) return false;
  if (SQ.camp && (SQ.camp === '없음' ? s.campaignId : s.campaignId !== SQ.camp)) return false;
  if (SQ.pc && !(s.pcs || []).some(p => (typeof p === 'string' ? p : '#' + p.name) === SQ.pc)) return false;
  if (SQ.src && (SQ.src === '있음') !== !!(s.hasSource || s.source?.file)) return false;
  return true;
}
function sessionsView() {
  const opt = (k, label, vals) =>
    `<label for="f-${k}">${label}</label><select class="inp" id="f-${k}" data-sq="${k}"><option value="">전체</option>${vals.map(([v, t]) => `<option value="${esc(v)}"${SQ[k] === String(v) ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select>`;
  const years = [...new Set(D.sessions.map(yearOf).filter(Boolean))].sort((a, b) => b - a).map(y => [String(y), y + '년']);
  if (D.sessions.some(s => !yearOf(s))) years.push(['미상', '일자 미상']);
  const pcs = new Map();
  D.sessions.forEach(s => (s.pcs || []).forEach(p => pcs.set(typeof p === 'string' ? p : '#' + p.name, pcName(p))));
  const wide = matchMedia('(min-width:900px)').matches;
  return `<div class="pagehead"><h2>SESSION<span>세션 기록</span></h2><p>시나리오, 날짜, 캐릭터로 지난 모험을 찾아보세요. 날짜 옆 <span class="dt"><i>추정</i></span>은 파일 날짜로 짐작한 것이에요.</p></div>
<div class="explorer">
  <details class="fbox" ${wide || Object.keys(SQ0).some(k => !['sort', 'group', 'page'].includes(k) && SQ[k]) ? 'open' : ''}><summary>검색 및 필터</summary>
    <label for="f-q">이름 · 제목 · 번호</label><input class="inp" id="f-q" data-sq="q" type="search" value="${esc(SQ.q)}" placeholder="예: 195, 가면, 신은총">
    ${opt('year', '연도', years)}
    ${opt(
      'rule',
      '룰',
      [...new Set(D.sessions.map(s => s.rule))].map(r => [r, r])
    )}
    ${opt('role', '참가 역할', [
      ['PL', '플레이어(PL)'],
      ['KP', '키퍼·마스터(KP)']
    ])}
    ${opt(
      'st',
      '회차 상태',
      ['예정', '진행 중', '완주', '중단', '미확인'].map(v => [v, v])
    )}
    ${opt('camp', '캠페인', [...D.campaigns.map(c => [c.id, c.title]), ['없음', '캠페인 아님']])}
    ${opt(
      'pc',
      '캐릭터',
      [...pcs.entries()].sort((a, b) => (a[1] < b[1] ? -1 : 1))
    )}
    ${opt('src', '기록 원문', [
      ['있음', '원문 있음'],
      ['없음', '원문 없음']
    ])}
    <div style="margin-top:12px"><button class="btn sm" data-sqreset>조건 모두 지우기</button></div>
  </details>
  <section><div class="listbar"><b id="scount"></b>
    <label for="f-sort" style="position:absolute;left:-9999px">정렬</label>
    <select class="inp" id="f-sort" data-sq="sort"><option value="new"${SQ.sort === 'new' ? ' selected' : ''}>최신순</option><option value="old"${SQ.sort === 'old' ? ' selected' : ''}>오래된순</option><option value="no"${SQ.sort === 'no' ? ' selected' : ''}>세션 번호순</option></select>
    <button class="btn" data-sqgroup aria-pressed="${SQ.group}" title="같은 회차의 여러 세션을 한 줄로 접어요">회차 묶음</button>
  </div><div id="slist"></div></section>
</div>`;
}
function srow(s, inGroup) {
  const pi = ptInfo(s.playthroughId),
    multi = ptSessions(s.playthroughId).length > 1;
  return `<a class="srow" href="#${s.id}"><span class="n">${s.no ?? '—'}${multi && s.part ? `<small>·${s.part}</small>` : ''}</span>
  <span class="t"><b>${esc(s.title)}${multi && s.part && !inGroup ? ` <small style="display:inline">${s.part}번째</small>` : ''}</b><small>${esc(s.rule)} · ${(s.pcs || []).map(p => esc(pcName(p))).join(', ') || '대장 PC 미기록'}${s.role === 'KP' ? ' · 대장 키퍼' : ''}${s.aborted ? ' · <span class="tag bad">중단</span>' : ''}${!inGroup && s.campaignId ? ` · ${esc(camp[s.campaignId]?.title || '')}` : ''}</small></span>
  <span class="d">${dateText(s.date)}</span><span class="go" aria-hidden="true">›</span></a>`;
}
function renderSessionList() {
  const el = $('#slist');
  if (!el) return;
  let list = D.sessions.filter(sessionMatches);
  const key = s => (SQ.sort === 'no' ? String(s.no ?? 99999).padStart(5, '0') + String(s.part || 0).padStart(2, '0') : sortKey(s));
  const unknownLast = (a, b, dir) => {
    const ua = !yearOf(a),
      ub = !yearOf(b);
    if (SQ.sort !== 'no' && ua !== ub) return ua ? 1 : -1;
    return (key(a) < key(b) ? -1 : key(a) > key(b) ? 1 : 0) * dir;
  };
  const dir = SQ.sort === 'new' ? -1 : 1;
  // 회차 묶음: 같은 회차 세션이 2개 이상이면 한 줄로
  let items = [];
  if (SQ.group) {
    const seen = new Map();
    list.forEach(s => {
      const n = ptSessions(s.playthroughId).length;
      if (n > 1) {
        if (!seen.has(s.playthroughId)) {
          const g = { grp: true, id: s.playthroughId, ss: [] };
          seen.set(s.playthroughId, g);
          items.push(g);
        }
        seen.get(s.playthroughId).ss.push(s);
      } else items.push(s);
    });
    items.forEach(g => {
      if (g.grp) {
        g.ss.sort((a, b) => unknownLast(a, b, 1));
        g.rep = SQ.sort === 'new' ? g.ss[g.ss.length - 1] : g.ss[0];
      }
    });
    items.sort((a, b) => unknownLast(a.grp ? a.rep : a, b.grp ? b.rep : b, dir));
  } else {
    items = list.sort((a, b) => unknownLast(a, b, dir));
  }
  const pages = Math.max(1, Math.ceil(items.length / PAGE));
  if (SQ.page > pages) SQ.page = pages;
  const shown = items.slice((SQ.page - 1) * PAGE, SQ.page * PAGE);
  $('#scount').textContent = `세션 기록 · ${list.length}개${SQ.group && items.length !== list.length ? ` (${items.length}줄)` : ''}`;
  const openG = new Set(store.get('pa-open', []));
  el.innerHTML =
    (shown.length
      ? shown
          .map(it => {
            if (!it.grp) return srow(it);
            const sc = scen[it.ss[0].scenarioId],
              pi = ptInfo(it.id),
              all = ptSessions(it.id),
              c = it.ss[0].campaignId;
            const ds = all.map(s => s.date).filter(d => d && d.v),
              range = ds.length ? [...new Set([dateText(ds[0], true), dateText(ds[ds.length - 1], true)])].join(' ~ ') : '일자 미상';
            return `<details class="grp" data-g="${esc(it.id)}"${openG.has(it.id) ? ' open' : ''}><summary><div class="srow" role="presentation"><span class="n">${esc(it.ss[0].no ?? '—')}${it.ss.some(s => s.no !== it.ss[0].no) ? '<small>~</small>' : ''}</span>
    <span class="t"><b>${esc(sc?.title || it.ss[0].title)}</b><small>${esc(it.ss[0].rule)} · ${c ? esc(camp[c]?.title) + ' · ' : ''}세션 ${all.length}회${it.ss.length < all.length ? ` 중 ${it.ss.length}회 일치` : ''} ${ptLabel(pi)}</small></span>
    <span class="d">${esc(range)}</span><span class="go" aria-hidden="true">▾</span></div></summary><div class="inner">${it.ss.map(s => srow(s, true)).join('')}</div></details>`;
          })
          .join('')
      : '<p class="empty">조건에 맞는 세션이 없어요.</p>') +
    (pages > 1 || items.length
      ? `<nav class="pager" aria-label="쪽 넘기기"><button class="btn sm" data-pg="${SQ.page - 1}" ${SQ.page <= 1 ? 'disabled' : ''}>이전</button>${Array.from({ length: pages }, (_, i) => `<button class="btn sm" data-pg="${i + 1}" aria-pressed="${i + 1 === SQ.page}">${i + 1}</button>`).join('')}<button class="btn sm" data-pg="${SQ.page + 1}" ${SQ.page >= pages ? 'disabled' : ''}>다음</button><span class="hint">검색 조건 유지 · 상세에서 뒤로 가도 그대로</span></nav>`
      : '');
}
function sessionDetail(s) {
  const sc = scen[s.scenarioId],
    pts = playthroughs(sc),
    pi = pts.findIndex(p => p.id === s.playthroughId),
    pt = pts[pi],
    k = pt.ss.indexOf(s);
  const prev = pt.ss[k - 1],
    next = pt.ss[k + 1];
  const campSS = s.campaignId
    ? D.sessions.filter(x => x.campaignId === s.campaignId && x.playthroughId !== s.playthroughId).sort(cmpAsc)
    : [];
  const sum = s.summary
    ? canSeeSummary(s)
      ? `<p style="margin:0">${esc(shownSum(s))}</p>${isAdmin() ? `<p style="margin:6px 0 0"><span class="tag ${sumState(s) === 'ok' ? 'ok' : sumState(s) === 'no' ? 'bad' : 'warn'}">${{ draft: 'AI 초안 · 검토 대기', fix: '수정 필요', ok: '승인됨', no: '거절됨', hold: '보류' }[sumState(s)]}</span>${sumPub(s) != null && sumPub(s) !== sumText(s) ? ' <span class="tag gold">방문객은 예전 승인본을 봐요</span>' : ''} <a href="#inbox" style="font-size:12.5px;color:var(--gilt)">작업함에서 검토</a></p>` : ''}`
      : '<p class="locked" style="margin:0">요약을 검토하고 있어요.</p>'
    : `<p class="locked" style="margin:0">요약 없음${isAdmin() ? ' · 원본을 읽어 초안을 만들 차례' : ''}</p>`;
  const ending = s.aborted
    ? '<span class="tag bad">세션 중단</span>'
    : !s.ending
      ? '<span class="locked">결말 미기록</span>'
      : canSeeEnding(s)
        ? `<details class="spoil"${isAdmin() ? ' open' : ''}><summary style="cursor:pointer">스포일러 · 결말 펼치기</summary><p style="margin:6px 0 0">${esc(s.ending.text)}</p>${isAdmin() ? `<p style="margin:4px 0 0">${endState(s) === 'ok' ? `<span class="tag ok">승인 · ${esc(endVis(s))}</span>` : '<span class="tag warn">AI 초안 · 비공개</span>'}</p>` : ''}</details>`
        : '<span class="locked">결말은 공개하지 않았어요.</span>';
  return `<div class="detail" style="padding:6px 0 20px"><a href="#sessions" class="btn back">← 세션 목록</a>
<div class="pagehead" style="padding-top:14px"><h2 style="font-family:var(--f-head);font-size:24px">${esc(s.title)}</h2></div>
<div>${s.no != null ? `<span class="tag gold">${s.no}번</span>` : s.trpgKey ? '' : '<span class="tag warn">목차 번호 없음</span>'}${s.trpgKey ? '<span class="tag gold" title="TRPG Archive 방에서 바로 보낸 세션">TRPG Archive</span>' : ''}${s.partLabel ? `<span class="tag">${esc(s.partLabel)}</span>` : ''}<span class="tag">${esc(s.rule)}</span>${s.role === 'KP' ? '<span class="tag gold">대장 키퍼</span>' : ''}${s.campaignId ? `<span class="tag">${esc(camp[s.campaignId].title)}</span>` : ''}</div>
<dl class="kv">
  <dt>날짜</dt><dd>${dateText(s.date)}${s.date?.src && !dateSure(s.date) ? ` <small class="locked">(${esc(s.date.src)} 기준)</small>` : ''}</dd>
  <dt>시나리오</dt><dd><a href="#${sc.id}">${esc(sc.title)}</a>${pts.length > 1 ? ` · ${pi + 1}회차` : ''}</dd>
  <dt>이 회차</dt><dd>${ptLabel(pt.info)} 기록된 세션 ${pt.ss.length}회${pt.ss.length > 1 ? ` 중 ${k + 1}번째` : ''}${pt.info.status !== '완주' && pt.ss.length === 1 ? ' <small class="locked">(다른 세션 기록이 빠졌을 수도 있어요)</small>' : ''}</dd>
  <dt>대장 PC</dt><dd>${(s.pcs || []).length ? (s.pcs || []).map(pcChip).join('') : '<span class="locked">기록 없음</span>'}</dd>
  <dt>결말</dt><dd>${ending}</dd>
</dl>
<div class="box"><h4>스포일러 없는 요약</h4>${sum}</div>
${pt.ss.length > 1 ? `<div class="box"><h4>같은 회차의 세션</h4>${pt.ss.map((x, i) => (x === s ? `<div><b>${i + 1}번째 · 지금 보는 세션</b></div>` : `<div><a href="#${x.id}">${i + 1}번째 · ${esc(x.title)}</a> <small class="locked">${dateText(x.date)}</small></div>`)).join('')}<div class="row-actions">${prev ? `<a class="btn sm" href="#${prev.id}">‹ 이전 세션</a>` : ''}${next ? `<a class="btn sm" href="#${next.id}">다음 세션 ›</a>` : ''}</div></div>` : ''}
${campSS.length ? `<div class="box"><h4>같은 캠페인 · ${esc(camp[s.campaignId].title)}</h4>${campSS.map(x => `<div><a href="#${x.id}">${esc(x.title)}</a> <small class="locked">${dateText(x.date)}</small></div>`).join('')}</div>` : ''}
<div class="box"><h4>함께한 사람 · 녹화 · 기록 원문</h4>${logBox(s)}</div>
${isAdmin() && s.notes ? `<div class="box"><h4>관리 메모 (관리자만)</h4><p style="margin:0;font-size:13.5px">${esc(s.notes)}</p></div>` : ''}
</div>`;
}
