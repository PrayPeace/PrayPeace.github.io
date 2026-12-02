/* 프레이피스 서고 · 작업함(관리자)·공개용 데이터·점검
 * js/archives/ 의 파일들은 index.html에서 번호 순서대로 읽는다 (예전 archives.js 한 파일을 나눈 것, 12-02).
 * 모두 같은 전역 공간을 쓰므로, 앞 파일의 const·let·function을 뒤 파일에서 그대로 쓴다. 읽는 순서를 바꾸지 말 것. */
// ---------- 작업함(관리자): 한 번에 한 기록. 왼쪽 목록 + 오른쪽 편집기 ----------
// 쓰던 글은 항목별로 바로 임시 저장(pa-draft)하고, 버튼을 눌러도 편집기와 목록만 다시 그린다.
let INB = { tab: 'sum', f: 'wait', q: '', sel: null, ...store.get('pa-inb', {}) };
let DR = store.get('pa-draft', {});
const saveINB = () => store.set('pa-inb', INB),
  saveDR = () => store.set('pa-draft', DR);
const ST_LABEL = { draft: '검토 대기', fix: '수정 필요', ok: '승인', no: '거절', hold: '보류' };
function inbItems(tab) {
  if (tab === 'sum')
    return D.sessions
      .filter(s => s.summary)
      .map(s => ({
        key: 'sum:' + s.id,
        s,
        title: s.title,
        sub: `${s.no ?? '번호 없음'}${s.part ? '·' + s.part : ''} · ${s.rule} · ${dateText(s.date, true)}`,
        st: sumState(s),
        pubNow: sumPub(s) != null
      }));
  if (tab === 'end')
    return D.sessions
      .filter(s => s.ending)
      .map(s => ({ key: 'end:' + s.id, s, title: s.title, sub: `${s.no ?? ''} · ${s.rule} · ${endVis(s)}`, st: endState(s) }));
  if (tab === 'pt')
    return D.playthroughs.map(p => {
      const i = ptInfo(p.id);
      return {
        key: 'pt:' + p.id,
        p,
        title: scen[p.scenarioId]?.title || p.id,
        sub: `${p.id} · 세션 ${ptSessions(p.id).length}회 · ${i.sure ? '확정 ' + i.status : 'AI 추정 ' + i.status}`,
        st: i.sure ? 'ok' : 'draft'
      };
    });
  if (tab === 'rev')
    return D.playthroughs
      .filter(p => RV['rev:' + p.id]?.text)
      .map(p => ({ key: 'rev:' + p.id, p, title: scen[p.scenarioId]?.title || p.id, sub: RV['rev:' + p.id].vis, st: 'ok' }));
  if (tab === 'scene')
    return Object.values(MEM).map(m => {
      const s = byId[m.sessionId];
      return {
        key: 'mem:' + m.id,
        m,
        s,
        title: `${MEM_KIND[m.kind] || m.kind} · ${s ? s.title : m.title || m.sessionId}`,
        sub: `${s?.no ?? '번호 없음'} · ${m.who || '여럿'} · ${m.friends ? '친구 PC 나옴' : '대장 PC만'} · ${memVis(m)}`,
        st: memState(m)
      };
    });
  if (tab === 'link')
    return Object.values(TRPG_ROOMS).map(r => {
      const set = RV['trpgsc:' + r.room];
      return {
        key: 'trpgsc:' + r.room,
        r,
        title: r.name || r.room,
        sub: `TRPG Archive 방 · 세션 ${r.n}개 · ${set?.st === 'ok' ? '확인함' : { room: '이 방으로 만든 시나리오', title: '이름이 같은 시나리오(자동)', many: '이름이 같은 시나리오가 여럿', none: '맞는 시나리오 없음', static: '기존 기록에 붙음' }[r.how] || ''}`,
        st: set?.st === 'ok' || r.how === 'static' || r.how === 'room' ? 'ok' : 'draft'
      };
    });
  return [];
}
const inbWait = x => ['draft', 'fix', 'hold'].includes(x.st);
function inbFiltered() {
  const q = INB.q.trim().toLowerCase();
  return inbItems(INB.tab)
    .filter(x => (INB.f === 'all' || (INB.f === 'wait' ? inbWait(x) : x.st === INB.f)) && qHit(x.title + ' ' + x.sub, q))
    .sort((a, b) => (inbWait(a) ? 0 : 1) - (inbWait(b) ? 0 : 1) || (a.s && b.s ? cmpAsc(a.s, b.s) : 0));
}
function inboxView() {
  const tabs = [
    ['sum', '스포일러 없는 요약'],
    ['end', '결말·진상'],
    ['pt', '회차 상태'],
    ['rev', '개인 후기'],
    ['scene', '명장면 후보'],
    ['link', '방 ↔ 시나리오']
  ];
  return `<div class="pagehead"><h2>INBOX<span>관리자 작업함</span></h2><p>왼쪽에서 고르고 오른쪽에서 고쳐요. 쓰던 글은 바로 임시 저장돼서 다른 항목을 승인해도 사라지지 않아요. 승인한 글을 고치면 다시 승인해야 하고, 그동안 방문객은 예전에 승인한 글을 봐요.</p></div>
<div class="tabs" role="tablist">${tabs
  .map(([k, l]) => {
    const it = inbItems(k),
      w = it.filter(inbWait).length;
    return `<button role="tab" aria-selected="${INB.tab === k}" data-inbtab="${k}">${l}${w ? ` <span class="tag warn">${w}</span>` : ''}</button>`;
  })
  .join('')}</div>
<div class="inb"><section class="inb-list">
  <div class="row-actions" style="margin:0 0 8px"><select class="inp" data-inbf aria-label="상태 필터">${[
    ['wait', '검토할 것'],
    ['draft', '검토 대기'],
    ['fix', '수정 필요'],
    ['hold', '보류'],
    ['ok', '승인'],
    ['no', '거절'],
    ['all', '전체']
  ]
    .map(([v, l]) => `<option value="${v}"${INB.f === v ? ' selected' : ''}>${l}</option>`)
    .join('')}</select>
  <input class="inp" data-inbq type="search" value="${esc(INB.q)}" placeholder="번호 · 이름 · 룰 · 날짜" style="flex:1;min-width:120px"></div>
  <div id="inbProg"></div><div id="inbList"></div></section>
<section class="inb-edit" id="inbEdit"></section></div>`;
}
function renderInbox() {
  if (!$('#inbList')) return;
  const all = inbItems(INB.tab),
    list = inbFiltered(),
    done = all.filter(x => !inbWait(x)).length;
  if (!INB.sel || !all.some(x => x.key === INB.sel)) INB.sel = list[0]?.key || null;
  $('#inbProg').innerHTML = all.length
    ? `<div class="prog" title="검토 끝난 비율"><i style="width:${Math.round((done / all.length) * 100)}%"></i></div><small class="locked">${done} / ${all.length} 검토 끝</small>`
    : '';
  $('#inbList').innerHTML = list.length
    ? list
        .map(
          x =>
            `<button class="inb-row" data-inbsel="${esc(x.key)}" aria-current="${x.key === INB.sel}"><b>${esc(x.title)}</b><small>${esc(x.sub)}</small><span>${DR[x.key] != null ? '<i class="tag gold">임시 저장</i>' : ''}<i class="tag ${x.st === 'ok' ? 'ok' : x.st === 'no' ? 'bad' : 'warn'}">${ST_LABEL[x.st] || x.st}</i></span></button>`
        )
        .join('')
    : `<p class="locked">${INB.tab === 'scene' ? '아직 후보가 없어요. AI가 세션 기록에서 명대사·주사위·웃긴 장면 후보를 뽑아 비공개 묶음에 넣으면 여기에 떠요.' : INB.tab === 'rev' ? '아직 쓴 후기가 없어요. 시나리오 상세의 각 회차에서 써요.' : '이 조건에 맞는 항목이 없어요.'}</p>`;
  renderInbEditor();
}
function renderInbEditor() {
  const el = $('#inbEdit');
  if (!el) return;
  const x = inbItems(INB.tab).find(i => i.key === INB.sel);
  if (!x) {
    el.innerHTML = '<p class="empty">왼쪽에서 검토할 항목을 골라요.</p>';
    return;
  }
  const list = inbFiltered(),
    at = list.findIndex(i => i.key === x.key);
  const nav = `<div class="row-actions" style="margin-top:12px;border-top:1px solid var(--rule);padding-top:10px"><button class="btn sm" data-inbnav="-1" ${at <= 0 ? 'disabled' : ''}>‹ 이전</button><button class="btn sm" data-inbnav="1" ${at < 0 || at >= list.length - 1 ? 'disabled' : ''}>다음 ›</button><small class="locked" style="margin-left:auto">${at >= 0 ? `${at + 1} / ${list.length}` : '필터 밖 항목'}</small></div>`;
  const head = `<header style="display:flex;gap:8px;align-items:baseline;flex-wrap:wrap"><h3 style="font-family:var(--f-head);margin:0;font-size:18px">${esc(x.title)}</h3><small class="locked">${esc(x.sub)}</small><span class="tag ${x.st === 'ok' ? 'ok' : x.st === 'no' ? 'bad' : 'warn'}">${ST_LABEL[x.st] || x.st}</span>${x.s ? `<a href="#${x.s.id}" style="font-size:12.5px;color:var(--gilt);margin-left:auto">세션 열기 ↗</a>` : ''}</header>`;
  if (INB.tab === 'sum') {
    const s = x.s,
      saved = sumText(s),
      cur = DR[x.key] ?? saved,
      pub = sumPub(s),
      orig = s.summary.text,
      dirty = DR[x.key] != null && DR[x.key] !== saved;
    el.innerHTML = `${head}
  <div class="cmp"><div><h4>AI가 뽑은 원래 초안</h4><p>${esc(orig)}</p></div><div><h4>지금 공개된 글</h4><p>${pub != null ? esc(pub) : '<span class="locked">공개된 글 없음</span>'}</p></div></div>
  <label for="inbText" class="k" style="display:block;margin:12px 0 4px">고칠 글 ${dirty ? '<span class="tag gold" id="inbDirty">저장 안 한 변경</span>' : '<span id="inbDirty"></span>'}</label>
  <textarea class="inp" id="inbText" data-draft="${esc(x.key)}" rows="5">${esc(cur)}</textarea>
  <small class="locked" id="inbSaved">${DR[x.key] != null ? '임시 저장됨 · 다른 항목을 승인하거나 페이지를 옮겨도 남아요' : '고치기 시작하면 바로 임시 저장돼요'}</small>
  <div class="row-actions"><button class="btn gilt" data-inbact="approve">승인하고 다음 ›</button><button class="btn" data-inbact="save">저장(수정 필요로)</button><button class="btn" data-inbact="hold">보류</button><button class="btn" data-inbact="reject">거절</button>
  ${pub != null ? '<button class="btn" data-inbact="unpublish">승인 취소(공개 내리기)</button>' : ''}${saved !== orig || DR[x.key] != null ? '<button class="btn" data-inbact="restore">원래 초안으로 되돌리기</button>' : ''}</div>${nav}`;
  } else if (INB.tab === 'end') {
    const s = x.s;
    el.innerHTML = `${head}<div class="cmp"><div><h4>결말·진상 (스포일러)</h4><p>${esc(s.ending.text)}</p></div><div><h4>요약 상태와는 따로예요</h4><p class="locked">요약을 승인해도 결말은 이 화면에서 따로 승인해야 공개돼요.</p></div></div>
  <div class="row-actions"><label class="locked" for="inbVis">공개 범위</label><select class="inp" id="inbVis">${['비공개', '친구', '공개'].map(v => `<option${endVis(s) === v ? ' selected' : ''}>${v}</option>`).join('')}</select><button class="btn gilt" data-inbact="approve">이 범위로 승인하고 다음 ›</button><button class="btn" data-inbact="hold">보류</button><button class="btn" data-inbact="reject">거절</button>${RV[x.key] ? '<button class="btn" data-inbact="restore">처음 상태로</button>' : ''}</div>${nav}`;
  } else if (INB.tab === 'pt') {
    const p = x.p,
      i = ptInfo(p.id),
      ss = ptSessions(p.id);
    el.innerHTML = `${head}${p.note ? `<p class="locked">${esc(p.note)}</p>` : ''}<ol class="chron">${ss.map(s => `<li><span class="n">${s.no ?? '—'}</span><a href="#${s.id}">${esc(s.title)}${s.part ? ` · ${s.part}번째` : ''}</a><span class="d">${dateText(s.date)}</span></li>`).join('')}</ol>
  <div class="row-actions"><label class="locked" for="inbPt">회차 상태</label><select class="inp" id="inbPt">${['예정', '진행 중', '완주', '중단', '미확인'].map(v => `<option${i.status === v ? ' selected' : ''}>${v}</option>`).join('')}</select>
  <label class="locked" for="inbEndAt">완주·중단한 날</label><input class="inp" id="inbEndAt" type="date" value="${esc(RV[x.key]?.endedAt || '')}" style="width:auto">
  <button class="btn gilt" data-inbact="approve">확정하고 다음 ›</button>${RV[x.key] ? '<button class="btn" data-inbact="restore">확정 되돌리기</button>' : ''}</div>
  <small class="locked">완주 수는 이 날짜가 있는 해에만 세요. 날짜가 없으면 "연도 모름"으로 따로 세요.</small>${nav}`;
  } else if (INB.tab === 'rev') {
    const rv = RV[x.key];
    el.innerHTML = `${head}<p style="white-space:pre-line">${esc(rv.text)}</p><p class="locked">후기는 <a href="#${x.p.scenarioId}">시나리오 상세</a>의 회차에서 고쳐요.</p>${nav}`;
  } else if (INB.tab === 'link') {
    const r = x.r,
      cur = RV[x.key]?.st === 'ok' ? RV[x.key].sc || '' : r.sc;
    const opts = D.scenarios
      .filter(v => !v.trpgTemp)
      .slice()
      .sort((a, b) => (a.rule === r.rule ? 0 : 1) - (b.rule === r.rule ? 0 : 1) || a.title.localeCompare(b.title, 'ko'));
    el.innerHTML = `${head}<p class="locked">TRPG Archive 방 "${esc(r.name || r.room)}"(${esc(r.rule || '룰 모름')})에서 온 세션 ${r.n}개가 어느 시나리오의 기록인지 정해요. 이름만으로는 룰·판본이 다른 같은 이름 시나리오를 구별하지 못해서, 확실하지 않으면 여기서 확인해요.</p>
  <div class="row-actions"><label class="locked" for="inbSc">시나리오</label><select class="inp" id="inbSc" style="max-width:420px"><option value="">새 시나리오로 따로 두기 (방 이름)</option>${opts.map(v => `<option value="${esc(v.id)}"${v.id === cur ? ' selected' : ''}>${esc(v.title)} · ${esc(v.rule || '')}</option>`).join('')}</select>
  <button class="btn gilt" data-inbact="approve">이 연결로 확정하고 다음 ›</button>${RV[x.key] ? '<button class="btn" data-inbact="restore">자동으로 되돌리기</button>' : ''}</div>${nav}`;
  } else if (INB.tab === 'scene') {
    const m = x.m,
      cur = DR[x.key] ?? memText(m),
      vis = memVis(m);
    el.innerHTML = `${head}<div class="cmp"><div><h4>AI가 뽑은 원래 후보 · ${esc(MEM_KIND[m.kind] || m.kind)}</h4><p>${esc(m.text)}</p></div><div><h4>누가 나오나</h4><p>${m.friends ? '친구 PC가 나오는 장면이라 <b>로그인한 사람에게만</b> 걸 수 있어요.' : '대장 PC나 NPC만 나와요. 공개로 걸어도 돼요.'}</p></div></div>
  <label for="inbText" class="k" style="display:block;margin:12px 0 4px">걸릴 글 <span id="inbDirty"></span></label>
  <textarea class="inp" id="inbText" data-draft="${esc(x.key)}" rows="3">${esc(cur)}</textarea>
  <small class="locked" id="inbSaved">닉네임은 쓰지 말고 캐릭터 이름만 써요. 고치기 시작하면 바로 임시 저장돼요</small>
  <div class="row-actions"><label class="locked" for="inbVis">공개 범위</label><select class="inp" id="inbVis">${(m.friends ? ['친구'] : ['공개', '친구']).map(v => `<option${vis === v ? ' selected' : ''}>${v}</option>`).join('')}</select>
  <button class="btn gilt" data-inbact="approve">추억관에 걸고 다음 ›</button><button class="btn" data-inbact="hold">보류</button><button class="btn" data-inbact="reject">거절</button>${RV[x.key] || DR[x.key] != null ? '<button class="btn" data-inbact="restore">처음 상태로</button>' : ''}</div>${nav}`;
  }
}
function inbAct(a) {
  const k = INB.sel;
  if (!k) return;
  const [type, id] = [k.slice(0, k.indexOf(':')), k.slice(k.indexOf(':') + 1)];
  const list = inbFiltered(),
    at = list.findIndex(i => i.key === k);
  const goNext = () => {
    const nl = inbFiltered(),
      stay = nl.findIndex(i => i.key === k);
    INB.sel = (stay >= 0 ? nl[stay + 1] : nl[at] || nl[at - 1])?.key || null;
  };
  if (type === 'sum') {
    const s = byId[id],
      cur = (DR[k] ?? sumText(s)).trim(),
      r = { ...(RV[k] || {}) };
    if (['approve', 'save'].includes(a) && !cur) {
      toast('빈 요약은 저장하거나 승인할 수 없어요');
      return;
    }
    if (a === 'approve') {
      r.text = cur;
      r.pub = cur;
      r.st = 'ok';
    } else if (a === 'save') {
      r.text = cur;
      r.st = r.pub != null && cur === r.pub ? 'ok' : 'fix';
    } else if (a === 'hold') {
      if (DR[k] != null) r.text = cur;
      r.st = 'hold';
    } else if (a === 'reject') {
      r.st = 'no';
      delete r.pub;
    } else if (a === 'unpublish') {
      delete r.pub;
      r.st = 'draft';
    } else if (a === 'restore') {
      delete r.text;
      r.st = r.pub != null ? 'fix' : 'draft';
    }
    if (r.text === s.summary.text) delete r.text;
    RV[k] = r;
    delete DR[k];
    saveDR();
    toast(
      {
        approve: '승인했어요. 결말은 따로예요',
        save: r.st === 'ok' ? '승인한 글과 같아서 그대로 둬요' : '저장했어요. 다시 승인해야 공개돼요',
        hold: '보류했어요',
        reject: '거절했어요',
        unpublish: '공개를 내렸어요',
        restore: '원래 초안으로 되돌렸어요'
      }[a]
    );
  } else if (type === 'end') {
    if (a === 'restore') delete RV[k];
    else RV[k] = { st: a === 'approve' ? 'ok' : a === 'hold' ? 'hold' : 'no', vis: $('#inbVis').value };
    toast(a === 'approve' ? `결말을 "${RV[k].vis}" 범위로 승인했어요` : '처리했어요');
  } else if (type === 'mem') {
    const m = MEM[id],
      cur = (DR[k] ?? memText(m)).trim();
    if (a === 'approve' && !cur) {
      toast('빈 글은 걸 수 없어요');
      return;
    }
    if (a === 'restore') delete RV[k];
    else {
      const r = { st: a === 'approve' ? 'ok' : a === 'hold' ? 'hold' : 'no', vis: m.friends ? '친구' : $('#inbVis')?.value || '공개' };
      if (cur && cur !== m.text) r.text = cur;
      RV[k] = r;
    }
    delete DR[k];
    saveDR();
    toast(a === 'approve' ? `추억관에 "${RV[k].vis}" 범위로 걸었어요` : a === 'restore' ? '처음 상태로 되돌렸어요' : '처리했어요');
  } else if (type === 'trpgsc') {
    if (a === 'restore') delete RV[k];
    else RV[k] = { st: 'ok', sc: $('#inbSc').value };
    TRPGSC = trpgscFromRV();
    mergeTrpg(LAST_TRPG);
    toast(a === 'restore' ? '자동 연결로 되돌렸어요' : RV[k].sc ? '시나리오 연결을 확정했어요' : '새 시나리오로 따로 두기로 했어요');
  } else if (type === 'pt') {
    if (a === 'restore') delete RV[k];
    else RV[k] = { status: $('#inbPt').value, endedAt: $('#inbEndAt').value || null };
    toast(a === 'restore' ? 'AI 추정으로 되돌렸어요' : '회차 상태를 확정했어요');
  }
  saveRV();
  if (a === 'approve') goNext();
  saveINB();
  refreshInboxTabs();
  renderInbox();
}
function refreshInboxTabs() {
  document.querySelectorAll('[data-inbtab]').forEach(b => {
    const w = inbItems(b.dataset.inbtab).filter(inbWait).length;
    const t = b.querySelector('.tag');
    if (t) t.remove();
    if (w) b.insertAdjacentHTML('beforeend', ` <span class="tag warn">${w}</span>`);
  });
}
// ---------- 공개용 데이터 만들기(방문객이 받을 것) ----------
function publicData() {
  const r0 = role;
  role = 'visitor';
  const out = {
    sessions: D.sessions.map(s => {
      const o = {
        id: s.id,
        no: s.no,
        part: s.part,
        title: s.title,
        scenarioId: s.scenarioId,
        playthroughId: s.playthroughId,
        campaignId: s.campaignId,
        rule: s.rule,
        role: s.role,
        pcs: (s.pcs || []).map(p => (typeof p === 'string' ? p : { name: p.name })),
        date: s.date ? { v: s.date.v, prec: s.date.prec, sure: dateSure(s.date) } : null,
        aborted: s.aborted
      };
      if (canSeeSummary(s)) o.summary = sumPub(s);
      if (canSeeEnding(s)) o.ending = s.ending.text;
      return o;
    }),
    playthroughs: D.playthroughs.map(p => ({ id: p.id, scenarioId: p.scenarioId, status: ptInfo(p.id).shown }))
  };
  role = r0;
  return out;
}

// ---------- 점검 ----------
function checkView() {
  const items = [];
  const L = ids =>
    `<div class="links">${ids
      .slice(0, 24)
      .map(
        id =>
          `<a href="#${esc(id)}">${esc(byId[id] ? (byId[id].no ?? '번호 없음') + (byId[id].part ? '·' + byId[id].part : '') : chars[id]?.['이름'] || scen[id]?.title || id)}</a>`
      )
      .join('')}</div>`;
  const add = (st, t, d, ids) =>
    items.push(
      `<li><span class="st ${st}">${st === 'ok' ? '통과' : st === 'warn' ? '확인 필요' : '문제'}</span><b>${t}</b><div style="color:var(--dust);font-size:13px">${d}</div>${ids && ids.length ? L(ids) : ''}</li>`
    );
  // 참조 무결성
  const allIds = [...D.sessions, ...D.characters, ...D.scenarios, ...D.campaigns, ...D.playthroughs].map(x => x.id);
  const dup = allIds.filter((x, i) => allIds.indexOf(x) !== i);
  add(
    dup.length ? 'bad' : 'ok',
    'ID가 겹치지 않는가',
    dup.length ? '겹치는 ID: ' + [...new Set(dup)].join(', ') : `${allIds.length}개 모두 하나뿐`
  );
  const badSc = D.sessions.filter(s => !scen[s.scenarioId]);
  add(
    badSc.length ? 'bad' : 'ok',
    '세션 → 시나리오 연결',
    badSc.length ? '없는 시나리오를 가리킴' : `${D.sessions.length}개 모두 통과`,
    badSc.map(s => s.id)
  );
  const badPc = D.sessions.filter(s => (s.pcs || []).some(p => typeof p === 'string' && !chars[p]));
  add(
    badPc.length ? 'bad' : 'ok',
    '세션 → 캐릭터 ID 연결',
    badPc.length
      ? '없는 캐릭터 ID를 가리킴: ' + [...new Set(badPc.flatMap(s => s.pcs.filter(p => typeof p === 'string' && !chars[p])))].join(', ')
      : '문자열 ID는 모두 서고에 있음',
    badPc.map(s => s.id)
  );
  const badCp = D.sessions.filter(s => s.campaignId && !camp[s.campaignId]);
  const mis = D.sessions.filter(s => scen[s.scenarioId]?.campaignId && s.campaignId !== scen[s.scenarioId].campaignId);
  add(
    badCp.length || mis.length ? 'bad' : 'ok',
    '캠페인 연결',
    badCp.length ? '없는 캠페인 ID' : mis.length ? '시나리오와 세션의 캠페인이 다름' : '모두 맞음',
    [...badCp, ...mis].map(s => s.id)
  );
  const noPt = [...new Set(D.sessions.map(s => s.playthroughId))].filter(id => !PT[id]);
  add(
    noPt.length ? 'bad' : 'ok',
    '모든 회차에 상태 기록이 있는가',
    noPt.length ? noPt.join(', ') : `${D.playthroughs.length}개 회차 모두 있음`
  );
  const fmt = { day: /^\d{4}-\d{2}-\d{2}$/, month: /^\d{4}-\d{2}$/, year: /^\d{4}$/ };
  const badDate = D.sessions.filter(
    s => s.date && s.date.prec !== 'unknown' && !(fmt[s.date.prec] && fmt[s.date.prec].test(s.date.v || '') && !isNaN(new Date(s.date.v)))
  );
  add(
    badDate.length ? 'bad' : 'ok',
    '날짜 형식',
    badDate.length ? '정밀도와 값이 맞지 않음' : '모두 올바름',
    badDate.map(s => s.id)
  );
  // 확인할 것
  const notIn = D.sessions.filter(s => (s.pcs || []).some(p => typeof p !== 'string'));
  add(
    notIn.length ? 'warn' : 'ok',
    '대장 PC가 캐릭터 서고에 없음',
    [...new Set(notIn.flatMap(s => s.pcs.filter(p => typeof p !== 'string').map(p => p.name)))].join(', ') + ' → 등록할지 정해야 해요',
    notIn.map(s => s.id)
  );
  const unk = D.sessions.filter(s => !s.date || s.date.prec === 'unknown');
  add(
    'warn',
    '날짜를 모르는 세션',
    '"일자 미상"으로 표시하고 지어내지 않아요',
    unk.map(s => s.id)
  );
  const est = D.sessions.filter(s => s.date && s.date.prec !== 'unknown' && !dateSure(s.date));
  add(
    'warn',
    '파일 날짜로 짐작한 세션',
    `${est.length}회. 화면에 "추정"으로 표시. 기록 본문이나 대장 확인으로 확정하면 사라져요`,
    est.map(s => s.id)
  );
  const multi = D.sessions.filter(s => s.notes && /한 파일/.test(s.notes));
  add(
    'warn',
    '한 파일에 여러 세션',
    '트라이앵글 에이전시는 "N번째 세션" 표시로 9회로 나눴어요',
    multi.map(s => s.id)
  );
  const ai = D.playthroughs.filter(p => !ptInfo(p.id).sure);
  add(
    ai.length ? 'warn' : 'ok',
    '확정하지 않은 회차 상태',
    `${ai.length}개. 방문객에게는 "미확인"으로 보여요 · <a href="#inbox" style="color:var(--gilt)">작업함</a>`
  );
  const one = D.playthroughs.filter(p => ptSessions(p.id).length === 1 && ptInfo(p.id).status !== '완주');
  add('warn', '세션이 하나뿐인 회차', `${one.length}개. "한 번에 끝남"으로 단정하지 않고 "기록된 세션 1회"로만 써요`);
  const diffs = D.characters
    .map(c => {
      const old = (c['연대기'] || []).map(r => String(r[0])),
        now = sessionsOfChar(c.id).map(s => String(s.no));
      const p = [...new Set(now.filter(n => !old.includes(n)))];
      return p.length ? `${c['이름']} +${p.join('·')}` : null;
    })
    .filter(Boolean);
  add(diffs.length ? 'warn' : 'ok', '지금 서고 연대기에 빠진 세션', diffs.join(' / ') + '. 기존 연대기는 지우지 않고 합쳐 보여요');
  const uw = D.characters.filter(c => diceRows(c).skipped.length);
  add(
    uw.length ? 'warn' : 'ok',
    '주사위 판정 데이터',
    uw
      .map(c => {
        const d = diceRows(c);
        return `${c['이름']}: ${d.ok.length + d.skipped.length}줄 중 ${d.ok.length}줄 사용, ${d.skipped.length}줄은 Oracle Dice에서 이유와 함께 보여 줌`;
      })
      .join(' / ') || '모두 읽힘',
    uw.map(c => c.id)
  );
  const ss = D.scenarios.filter(s => s.sourceSure === false);
  add(
    ss.length ? 'warn' : 'ok',
    '자작인지 확실하지 않은 시나리오',
    '"자작" 분류에서 빼고 "자작 추정"으로만 표시',
    ss.map(s => s.id)
  );
  // 공개 데이터 검사
  const pub = JSON.stringify(publicData());
  const leak = [];
  D.sessions.forEach(s => {
    if (s.notes && pub.includes(s.notes)) leak.push(s.id + ' 메모');
    if (s.source?.file && pub.includes(s.source.file)) leak.push(s.id + ' 원본 경로');
    if (s.summary && sumText(s) !== sumPub(s) && pub.includes(sumText(s))) leak.push(s.id + ' 미승인 요약');
    if (s.ending && !canSeeEnding({ ...s }) && pub.includes(s.ending.text) && endVis(s) !== '공개') leak.push(s.id + ' 결말');
  });
  const nSum = D.sessions.filter(s => s.summary && sumPub(s) == null).length,
    nEnd = D.sessions.filter(s => s.ending && !(endState(s) === 'ok' && endVis(s) === '공개')).length;
  add(
    leak.length ? 'bad' : 'ok',
    '방문객용 공개 데이터에 비공개 정보가 섞이는가',
    leak.length
      ? leak.join(', ')
      : `섞이지 않음 · 빠진 것: 미승인 요약 ${nSum}개, 비공개 결말 ${nEnd}개, 원본 경로·관리 메모·회차 메모 전부, 친구 닉네임·녹화 링크(처음부터 없음). 공개 파일 크기 ${Math.round(pub.length / 1024)}KB`
  );
  add(
    'warn',
    '실제 로그인',
    '시험판의 보기 전환은 화면만 바꿔요. 정식판은 친구·관리자 데이터를 로그인 뒤 서버(웹 앱)가 권한을 확인하고 보내요'
  );
  return `<div class="pagehead"><h2>CHECK<span>점검</span></h2><p>시험 데이터로 돌린 자동 검사예요. 링크를 누르면 해당 기록으로 바로 가요. 실제 사이트에서는 "문제"가 하나라도 있으면 반영하지 않아요.</p></div>${isAdmin() ? trpgLinkCard() : ''}<ul class="checks">${items.join('')}</ul>`;
}

// TRPG 아카이브 연결: 방 마스터 도구에 붙여 넣을 코드(웹 앱 주소#열쇠)를 만든다. 새로 만들면 예전 코드는 못 씀
const trpgLinkCard = () =>
  `<section class="card" style="margin:14px 0;padding:14px"><h4 style="margin:0 0 6px">📚 TRPG 아카이브 연결</h4><p class="locked" style="margin:0 0 8px">TRPG 아카이브 방의 마스터 도구 → "서고 연결"에 붙여 넣을 코드예요. 연결된 방에서 세션 기록을 만들면 세션 로그에 한 줄이 생기고, 결말은 비공개로 남고, AI가 고른 명대사는 추억관(로그인한 사람만)에 걸려요. 아래가 지금 쓰는 코드라 방마다 그대로 붙여 넣으면 돼요. "새로 만들기"를 누르면 예전 코드로 연결한 방은 모두 끊기니, 코드가 새어 나갔을 때만 눌러요.</p><input id="trpgCode" readonly style="width:min(100%,420px)" placeholder="지금 코드를 불러오는 중…"> <button data-trpgcopy>코드 복사</button> <button data-trpglink>새로 만들기</button> <span id="trpgOut" class="locked"></span></section>`;
function loadTrpgKey() {
  const el = $('#trpgCode');
  if (!el) return;
  api('trpg_key')
    .then(j => {
      if (!j.ok) throw 0;
      el.value = j.key ? LOG_URL + '#' + j.key : '';
      el.placeholder = j.key ? '' : '아직 만든 코드가 없어요. 새로 만들기를 눌러 주세요';
      if (!j.key) $('#trpgOut').textContent = '';
    })
    .catch(() => {
      el.placeholder = '코드를 불러오지 못했어요. 다시 로그인해 주세요';
    });
}
