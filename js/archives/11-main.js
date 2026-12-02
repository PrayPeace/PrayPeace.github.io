/* 프레이피스 서고 · 화면 고르기·검색·시작
 * js/archives/ 의 파일들은 index.html에서 번호 순서대로 읽는다 (예전 archives.js 한 파일을 나눈 것, 12-02).
 * 모두 같은 전역 공간을 쓰므로, 앞 파일의 const·let·function을 뒤 파일에서 그대로 쓴다. 읽는 순서를 바꾸지 말 것. */
// ---------- 화면 고르기 ----------
const listPages = new Set(['sessions', 'characters', 'scenarios']);
function render() {
  const h = decodeURIComponent(location.hash.slice(1));
  const base = h.split('/')[0].split('-')[0] === 'inbox' ? 'inbox' : h.split('/')[0];
  document.querySelectorAll('[data-admin]').forEach(a => (a.hidden = !isAdmin()));
  document
    .querySelectorAll('nav.menu a')
    .forEach(a =>
      a.setAttribute('aria-current', a.getAttribute('href') === '#' + base || (!h && a.getAttribute('href') === '#') ? 'page' : 'false')
    );
  let html,
    page = 'home';
  if (!h) html = home();
  else if (h === 'sessions') {
    html = sessionsView();
    page = 'list';
  } else if (h === 'scenarios') {
    html = scenariosView();
    page = 'list';
  } else if (h === 'characters') {
    html = charactersView();
    page = 'list';
  } else if (h === 'memory') {
    html = memoryView();
    page = 'memory';
  } else if (h === 'player') {
    html = playerView();
    page = 'list';
  } else if (base === 'journey') {
    const j = h.split('/');
    html = j[1] === 'c' ? campaignBook(j[2]) : journeyView(+j[1] || null);
    page = 'journey';
  } else if (base === 'inbox' || base === 'check') {
    html = isAdmin()
      ? base === 'inbox'
        ? inboxView()
        : checkView()
      : `<p class="empty" style="margin-top:20px">관리자 화면이에요. 관리자 로그인은 다음 단계에서 열려요.</p>`;
    page = 'detail';
  } else if (byId[h]) {
    html = sessionDetail(byId[h]);
    page = 'read';
  } else if (scen[h]) {
    html = scenarioDetail(scen[h]);
    page = 'read';
  } else if (chars[h]) {
    html = charDetail(chars[h]);
    page = 'detail';
  } else html = `<p class="empty" style="margin-top:20px">찾는 페이지가 없어요. <a href="#">처음으로</a></p>`;
  if (!chars[h]) LASTC = '';
  document.body.dataset.page = page;
  $('#view').innerHTML = html;
  if (h === 'sessions') renderSessionList();
  if (h === 'characters') renderCharList();
  if (h === 'scenarios') renderScenList();
  if (base === 'inbox' && isAdmin()) renderInbox();
  if (base === 'check' && isAdmin()) loadTrpgKey();
  const t = {
    '': '프레이피스 서고',
    sessions: '세션 기록',
    characters: '캐릭터 서고',
    scenarios: '시나리오 서고',
    memory: '추억관',
    player: '플레이어 서고',
    journey: '발자취',
    inbox: '작업함',
    check: '점검'
  }[base];
  document.title = (t || byId[h]?.title || scen[h]?.title || chars[h]?.['이름'] || '프레이피스 서고') + ' · THE PRAYPEACE ARCHIVES';
}
const saveSQ = () => store.set('pa-sq', SQ);
document.addEventListener('input', e => {
  const t = e.target;
  if (t.dataset.draft) {
    const k = t.dataset.draft,
      base = k.startsWith('mem:') ? memText(MEM[k.slice(4)]) : sumText(byId[k.slice(4)]);
    if (t.value === base) delete DR[k];
    else DR[k] = t.value;
    saveDR();
    const dd = $('#inbDirty');
    if (dd) dd.innerHTML = DR[k] != null ? '<span class="tag gold">저장 안 한 변경</span>' : '';
    const sv = $('#inbSaved');
    if (sv) sv.textContent = DR[k] != null ? '임시 저장됨 · 다른 항목을 승인하거나 페이지를 옮겨도 남아요' : '바뀐 것 없음';
    const row = document.querySelector(`[data-inbsel="${k}"] span`);
    if (row && DR[k] != null && !row.querySelector('.gold')) row.insertAdjacentHTML('afterbegin', '<i class="tag gold">임시 저장</i>');
  } else if (t.dataset.inbq !== undefined) {
    INB.q = t.value;
    saveINB();
    renderInbox();
  } else if (t.dataset.sq) {
    SQ[t.dataset.sq] = t.value;
    SQ.page = 1;
    saveSQ();
    renderSessionList();
  } else if (t.dataset.scs) {
    SCS[t.dataset.scs] = t.value;
    saveSCS();
    renderScenList();
  } else if (t.dataset.cs) {
    CS[t.dataset.cs] = t.value;
    store.set('pa-cs', CS);
    renderCharList();
  }
});
document.addEventListener('change', e => {
  const d = e.target.dataset;
  if (d.scmark && isAdmin()) {
    const k = 'sc:' + d.sc,
      r = { ...(RV[k] || {}) };
    r[d.scmark] = e.target.checked;
    RV[k] = r;
    saveRV();
    toast('저장했어요');
    return;
  }
  if (d.rate && isAdmin()) {
    const k = 'rate:' + d.rate,
      r = { ...(RV[k] || {}) };
    r[d.k] = +e.target.value;
    if (!r.work && !r.play) delete RV[k];
    else RV[k] = r;
    saveRV();
    render();
    toast('평점을 저장했어요');
    return;
  }
  if (e.target.dataset.inbf !== undefined) {
    INB.f = e.target.value;
    INB.sel = null;
    saveINB();
    renderInbox();
  }
});
document.addEventListener(
  'toggle',
  e => {
    const g = e.target.dataset?.g;
    if (!g) return;
    const s = new Set(store.get('pa-open', []));
    e.target.open ? s.add(g) : s.delete(g);
    store.set('pa-open', [...s]);
  },
  true
);
document.addEventListener('click', e => {
  const t = e.target.closest('button,[data-lbopen]');
  if (!t) return;
  const d = t.dataset;
  if (d.hideNotice !== undefined) {
    $('#notice').hidden = true;
    store.set('pa-notice-off', true);
  } else if (d.trpgcopy !== undefined) {
    const c = $('#trpgCode').value;
    if (!c) {
      $('#trpgOut').textContent = '복사할 코드가 아직 없어요';
      return;
    }
    $('#trpgCode').select();
    try {
      navigator.clipboard.writeText(c);
      $('#trpgOut').textContent = '✔ 복사했어요. 방 마스터 도구 → 서고 연결에 붙여 넣어 주세요';
    } catch {
      $('#trpgOut').textContent = '✔ 위 코드를 복사해 주세요';
    }
  } else if (d.trpglink !== undefined) {
    if (!confirm('새 코드를 만들면 지금 코드로 연결한 방은 모두 끊겨요. 만들까요?')) return;
    t.disabled = true;
    $('#trpgOut').textContent = '만드는 중…';
    api('trpg_link')
      .then(j => {
        if (!j.ok) throw 0;
        const c = LOG_URL + '#' + j.key;
        $('#trpgCode').value = c;
        $('#trpgCode').select();
        try {
          navigator.clipboard.writeText(c);
          $('#trpgOut').textContent = '✔ 복사했어요. 방 마스터 도구에 붙여 넣어 주세요';
        } catch {
          $('#trpgOut').textContent = '✔ 위 코드를 복사해 주세요';
        }
      })
      .catch(() => {
        $('#trpgOut').textContent = '만들지 못했어요. 다시 로그인해 주세요';
      })
      .finally(() => {
        t.disabled = false;
      });
  } else if (d.sqreset !== undefined) {
    SQ = { ...SQ0, sort: SQ.sort, group: SQ.group };
    saveSQ();
    render();
  } else if (d.sqgroup !== undefined) {
    SQ.group = !SQ.group;
    SQ.page = 1;
    saveSQ();
    t.setAttribute('aria-pressed', SQ.group);
    renderSessionList();
  } else if (d.pg) {
    SQ.page = +d.pg;
    saveSQ();
    renderSessionList();
    $('#slist').scrollIntoView({ block: 'start' });
    window.scrollBy(0, -90);
  } else if (d.scrule !== undefined) {
    SCS.rule = d.scrule;
    saveSCS();
    document.querySelectorAll('[data-scrule]').forEach(b => b.setAttribute('aria-pressed', b === t));
    renderScenList();
  } else if (d.sctag !== undefined) {
    const v = d.sctag;
    SCS.on = !v ? [] : SCS.on.includes(v) ? SCS.on.filter(x => x !== v) : [...SCS.on, v];
    saveSCS();
    render();
  } else if (d.shelf !== undefined) {
    CS.shelf = d.shelf;
    store.set('pa-cs', CS);
    document.querySelectorAll('[data-shelf]').forEach(b => b.setAttribute('aria-pressed', b === t));
    renderCharList();
  } else if (d.favonly !== undefined) {
    CS.fav = !CS.fav;
    store.set('pa-cs', CS);
    t.setAttribute('aria-pressed', CS.fav);
    renderCharList();
  } else if (d.rnd !== undefined) {
    const l = charList();
    if (l.length) location.hash = l[Math.floor(Math.random() * l.length)].id;
  } else if (d.ctab) {
    store.set('pa-ctab', d.ctab);
    render();
  } else if (d.spoil) {
    store.set('pa-spoil-' + d.spoil, true);
    render();
  } else if (d.fav) {
    FAV.has(d.fav) ? FAV.delete(d.fav) : FAV.add(d.fav);
    saveFav();
    render();
  } else if (d.scmemo) {
    const k = 'sc:' + d.scmemo;
    RV[k] = { ...(RV[k] || {}), memo: $('#scmemo').value.trim() };
    saveRV();
    toast('메모를 저장했어요');
  } else if (d.card) {
    shareCard(chars[d.card]).catch(() => toast('카드를 만들지 못했어요'));
  } else if (d.pick) {
    const id = d.pick;
    const L = PICKS.includes(id) ? PICKS.filter(x => x !== id) : [...PICKS, id].slice(-6);
    t.disabled = true;
    api('pickset', { ids: L })
      .then(j => {
        if (!j.ok) throw 0;
        PICKS = j.picks;
        toast(PICKS.includes(id) ? '첫 화면 추천에 넣었어요' : '추천에서 뺐어요');
        render();
      })
      .catch(() => {
        t.disabled = false;
        toast('저장하지 못했어요');
      });
  } else if (d.cover !== undefined) {
    const L = lbList(LB.c),
      src = L[LB.i + 1][0];
    t.disabled = true;
    setCover(LB.c, src)
      .then(() => {
        toast('대표 그림으로 정했어요');
        lbShow();
        render();
      })
      .catch(() => {
        t.disabled = false;
        toast('저장하지 못했어요. 관리자로 다시 로그인해 주세요');
      });
  } else if (d.login !== undefined) {
    loginOpen();
  } else if (d.share) {
    const u = location.href.split('#')[0] + '#' + d.share;
    (navigator.clipboard?.writeText(u) || Promise.reject()).then(
      () => toast('링크를 복사했어요'),
      () => toast(u)
    );
  } else if (d.searchfor) {
    openSearch(d.searchfor);
  } else if (d.dice) {
    const c = chars[d.dice],
      r = diceRows(c);
    try {
      localStorage.setItem('pa-dice-import', JSON.stringify({ id: c.id, name: c['이름'], checks: r.ok, skipped: r.skipped }));
    } catch {}
    location.href = 'dice.html';
  } else if (d.inbtab) {
    INB.tab = d.inbtab;
    INB.sel = null;
    saveINB();
    document.querySelectorAll('[data-inbtab]').forEach(x => x.setAttribute('aria-selected', x === t));
    renderInbox();
  } else if (d.inbsel) {
    INB.sel = d.inbsel;
    saveINB();
    document.querySelectorAll('.inb-row').forEach(x => x.setAttribute('aria-current', x === t));
    renderInbEditor();
    if (!matchMedia('(min-width:900px)').matches) $('#inbEdit').scrollIntoView({ block: 'start' });
  } else if (d.inbnav) {
    const l = inbFiltered(),
      i = l.findIndex(x => x.key === INB.sel),
      n = l[i + +d.inbnav];
    if (n) {
      INB.sel = n.key;
      saveINB();
      renderInbox();
    }
  } else if (d.inbact) {
    inbAct(d.inbact);
  } else if (d.rev) {
    RV['rev:' + d.rev] = { text: $('#rev-' + d.rev).value.trim(), vis: $('#revv-' + d.rev).value };
    saveRV();
    render();
    toast('후기를 저장했어요');
  } else if (d.lbopen) {
    lbOpen(d.lbopen, +d.i);
  } else if (d.lb) {
    if (d.lb === 'x') $('#lb').close();
    else lbStep(+d.lb);
  }
});
// 그림 크게 보기: 대표 그림(-1) + 앨범을 넘겨 가며
let LB = { c: null, i: -1 };
function lbList(c) {
  const L = [[c.img0 || c.img, '원래 대표 그림']];
  (c['앨범'] || []).forEach(a => {
    if (!L.some(x => x[0] === a[0])) L.push(a);
  });
  return L.filter(x => x[0]);
}
function lbShow() {
  const L = lbList(LB.c),
    x = L[LB.i + 1];
  $('#lbImg').src = x[0];
  $('#lbImg').alt = x[1] || '';
  $('#lbCap').textContent = `${LB.c['이름']} · ${x[1] || ''} (${LB.i + 2}/${L.length})`;
  const cb = $('#lbCover');
  cb.hidden = !isAdmin();
  const on = x[0] === LB.c.img;
  cb.disabled = on;
  cb.textContent = on ? '★ 대표 그림' : '대표로 정하기';
}
function lbOpen(id, i) {
  const c = chars[id];
  if (i === -1) {
    const k = lbList(c).findIndex(x => x[0] === c.img);
    i = k > 0 ? k - 1 : -1;
  }
  LB = { c, i };
  lbShow();
  $('#lb').showModal();
}
function lbStep(k) {
  const n = lbList(LB.c).length;
  LB.i = ((LB.i + 1 + k + n) % n) - 1;
  lbShow();
}
$('#lb').addEventListener('keydown', e => {
  if (e.key === 'ArrowLeft') lbStep(-1);
  if (e.key === 'ArrowRight') lbStep(1);
});
$('#lb').addEventListener('click', e => {
  if (e.target.id === 'lb') $('#lb').close();
});
// 목록 ↔ 상세: 검색 조건과 스크롤 자리를 기억
const SCROLL = {};
let curHash = location.hash;
window.addEventListener('hashchange', () => {
  SCROLL[curHash] = window.scrollY;
  curHash = location.hash;
  ['#searchDlg', '#lb'].forEach(x => {
    const d = $(x);
    if (d && d.open) d.close();
  });
  const h = location.hash.slice(1);
  render();
  const y = listPages.has(h) ? SCROLL[location.hash] : 0;
  window.scrollTo(0, y || 0);
});
// 통합 검색: 이름·번호·날짜·시나리오·태그·캠페인·추억(앨범 설명)
const dlg = $('#searchDlg'),
  q = $('#q'),
  sres = $('#sres');
function search() {
  const v = q.value.trim().toLowerCase();
  if (!v) {
    sres.innerHTML =
      '<p class="locked" style="padding:8px 16px">이름, 세션 번호, 날짜(2022, 2022.10), 시나리오, 직업, 시대, 캠페인으로 찾아요. 초성(ㄴㅇㄹㅌㅌ)만 쳐도 돼요.</p>';
    return;
  }
  const hit = (...xs) => xs.some(s => qHit(s, v));
  const cs = D.characters.filter(c => hit(c['이름'], c['직업'], c['시대'], c['서가'], c['원어/별명'], ...(c['시나리오'] || [])));
  const ss = D.sessions.filter(
    s =>
      hit(s.title, s.no, dateText(s.date, true), s.date?.v, camp[s.campaignId]?.title, ...(s.pcs || []).map(pcName)) ||
      (canSeeSummary(s) && hit(shownSum(s)))
  );
  const scs = D.scenarios.filter(s => hit(s.title, s.rule, s.era, camp[s.campaignId]?.title));
  const mem = D.characters.flatMap(c => (c['앨범'] || []).filter(([, cap]) => hit(cap)).map(([, cap]) => ({ c, cap })));
  sres.innerHTML =
    (cs.length
      ? `<h6>CHARACTER</h6>${cs.map(c => `<a href="#${c.id}">${esc(c['이름'])}<small>${esc(c['서가'] || '')} · ${esc(c['직업'] || '')}</small></a>`).join('')}`
      : '') +
      (ss.length
        ? `<h6>SESSION</h6>${ss
            .slice(0, 30)
            .map(s => `<a href="#${s.id}">${s.no != null ? s.no + '. ' : ''}${esc(s.title)}<small>${dateText(s.date, true)}</small></a>`)
            .join('')}`
        : '') +
      (scs.length
        ? `<h6>SCENARIO</h6>${scs.map(s => `<a href="#${s.id}">${esc(s.title)}<small>${esc(s.rule)}</small></a>`).join('')}`
        : '') +
      (mem.length
        ? `<h6>MEMORY</h6>${mem.map(m => `<a href="#${m.c.id}">${esc(m.cap)}<small>${esc(m.c['이름'])} 앨범</small></a>`).join('')}`
        : '') || '<p class="locked" style="padding:8px 16px">찾는 것이 없어요.</p>';
}
function openSearch(v) {
  dlg.showModal();
  q.value = v || '';
  search();
  q.focus();
}
$('#searchBtn').addEventListener('click', () => openSearch(''));
document.addEventListener('keydown', e => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault();
    openSearch(q.value);
  }
});
q.addEventListener('input', search);
sres.addEventListener('click', e => {
  if (e.target.closest('a')) dlg.close();
});
dlg.addEventListener('click', e => {
  if (e.target === dlg) dlg.close();
});

const NAMES = ['sessions', 'scenarios', 'campaigns', 'meta', 'playthroughs'];
// 공개 데이터 스키마(schema 2): summary·ending은 승인된 글(문자열)만, playthrough.status는 대장이 확인한 것만 들어 있다.
function normalize(D) {
  D.sessions.forEach(s => {
    if (typeof s.summary === 'string') s.summary = { text: s.summary, status: 'approved' };
    if (typeof s.ending === 'string') s.ending = { text: s.ending, status: 'approved', vis: '공개' };
    s.pcs = s.pcs || [];
  });
  D.playthroughs.forEach(p => {
    if (!p.by) p.by = p.status && p.status !== '미확인' ? '대장 확인' : 'AI 추정';
  });
  D.scenarios.forEach(sc => {
    if (sc.sourceSure == null && sc.source === '자작') sc.sourceSure = true;
  });
  const base = D.meta.charImgBase || '';
  D.characters = (D.characters || [])
    .filter(c => c && c.id && c['이름'])
    .map(c => ({ ...c, img: c.img ? base + c.img : '', ['앨범']: (c['앨범'] || []).map(([p, cap]) => [base + p, cap]) }));
  D.meta.totalsReal = { characters: D.characters.length };
  return D;
}
$('#loginForm').addEventListener('submit', e => {
  e.preventDefault();
  login($('#pw').value);
});
document.querySelector('[data-logindlg-close]').addEventListener('click', () => $('#loginDlg').close());
$('#fxSel').value = store.get('fx', 'first');
$('#fxSel').addEventListener('change', e => store.set('fx', e.target.value));
function fail(err) {
  $('#view').innerHTML =
    `<p class="empty" style="margin-top:20px">서고 자료를 읽지 못했어요 (${esc(err.message || err)}). 잠시 뒤 새로고침해 보세요.</p>`;
}
Promise.all(
  NAMES.map(n =>
    fetch(`data/${n}.json`, { cache: 'no-cache' }).then(r => {
      if (!r.ok) throw new Error(n + '.json');
      return r.json();
    })
  )
)
  .then(a => {
    const d = Object.fromEntries(NAMES.map((n, i) => [n, a[i]]));
    return fetch(d.meta.charactersUrl, { cache: 'no-cache' })
      .then(r => {
        if (!r.ok) throw new Error('캐릭터 서고');
        return r.json();
      })
      .then(c => {
        d.characters = c;
        return d;
      });
  })
  .then(d => {
    D = normalize(d);
    idx();
    const to = tokObj();
    setRole(to ? (to.role === 'friend' ? 'friend' : 'admin') : 'visitor');
    render();
    syncServer();
  })
  .catch(fail);
