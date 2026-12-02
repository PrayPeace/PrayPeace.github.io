/* 프레이피스 서고 · 로그인·서버(웹 앱)·TRPG Archive 세션 붙이기
 * js/archives/ 의 파일들은 index.html에서 번호 순서대로 읽는다 (예전 archives.js 한 파일을 나눈 것, 12-02).
 * 모두 같은 전역 공간을 쓰므로, 앞 파일의 const·let·function을 뒤 파일에서 그대로 쓴다. 읽는 순서를 바꾸지 말 것. */
// ---------- 로그인 · 서버 (캐릭터 서고와 같은 앱 스크립트 웹 앱) ----------
// 비밀번호는 로그인 때 한 번만 보내고, 웹 앱이 준 표(14일)만 이 기기에 둔다. 캐릭터 서고와 같은 주소라 같은 'tok' 칸을 함께 쓴다.
// 권한은 서버가 정한다: 관리자(쓰기) · 친구(읽기). 방문객은 공개 데이터 + 승인·공개된 것(pa_pub)만 본다.
const LOG_URL = 'https://script.google.com/macros/s/AKfycbzDq0ROuPIsXvQ1wV1X5ilVRuhm6m3iM3-RxQpgiFIQVtbbSNO2tcJ4tidr4UPk9CDU3g/exec';
const lsDel = k => {
  try {
    localStorage.removeItem(k);
  } catch {}
};
function tokObj() {
  try {
    const t = JSON.parse(localStorage.getItem('tok') || 'null');
    if (t && t.exp > Date.now()) return t;
    lsDel('tok');
  } catch {}
  return null;
}
const tok = () => tokObj()?.t || '';
async function api(op, data) {
  const r = await fetch(LOG_URL, { method: 'POST', body: JSON.stringify({ op, token: tok(), ...(data || {}) }) });
  const j = await r.json();
  if (!j.ok && j.error === 'auth') {
    lsDel('tok');
    setRole('visitor');
  }
  return j;
}
let LOGS = null,
  PICKS = [],
  SERVER = { pub: false, priv: false };
function setRole(r) {
  role = r;
  document.body.dataset.role = r;
  const b = $('#loginBtn');
  if (b) {
    b.textContent = r === 'visitor' ? '로그인' : r === 'admin' ? '관리자 · 로그아웃' : '친구 · 로그아웃';
    b.setAttribute('aria-label', r === 'visitor' ? '로그인' : '로그아웃');
  }
  // 즐겨찾기: 관리자는 서버(어느 기기에서나 같음, 'ofav'), 그 밖은 이 브라우저('fav'). 캐릭터 서고와 같은 규칙
  FAV = new Set(store.get(r === 'admin' ? 'ofav' : 'fav', []));
}
saveFav = () => {
  store.set(role === 'admin' ? 'ofav' : 'fav', [...FAV]);
  if (role === 'admin') api('favset', { ids: [...FAV] }).catch(() => {});
};
// 작업함 검토 기록은 서버에 저장 (잠깐 모아서 한 번에)
let rvTimer = null;
saveRV = () => {
  if (role !== 'admin' || !SERVER.priv) {
    toast('서버 자료를 아직 못 받아서 저장하지 않았어요');
    return;
  }
  clearTimeout(rvTimer);
  rvTimer = setTimeout(
    () =>
      api('pa_set', { rv: RV })
        .then(j => {
          if (!j.ok) toast('작업함을 서버에 저장하지 못했어요. 다시 로그인해 주세요');
        })
        .catch(() => toast('작업함을 서버에 저장하지 못했어요. 인터넷 연결을 확인해 주세요')),
    600
  );
};
// 공개 겹치기: 승인한 요약, 범위 안의 결말, 확정한 회차
function overlayPub(o) {
  if (!o) return;
  Object.entries(o.sum || {}).forEach(([id, t]) => {
    const s = byId[id];
    if (s && !isAdmin()) s.summary = { text: t, status: 'approved' };
  });
  Object.entries(o.end || {}).forEach(([id, t]) => {
    const s = byId[id];
    if (s && !isAdmin()) s.ending = { text: t, status: 'approved', vis: role === 'friend' ? '친구' : '공개' };
  });
  Object.entries(o.pt || {}).forEach(([id, p]) => {
    if (PT[id]) {
      PT[id].status = p.status;
      PT[id].by = '대장 확인';
      if (p.endedAt) PT[id].endedAt = p.endedAt;
    }
  });
  Object.entries(o.rev || {}).forEach(([id, r]) => {
    if (!isAdmin()) RV['rev:' + id] = r;
  });
  Object.entries(o.sc || {}).forEach(([id, m]) => {
    if (!isAdmin()) RV['sc:' + id] = { owned: !!m.owned, wish: !!m.wish, prep: !!m.prep };
  });
  Object.entries(o.rate || {}).forEach(([id, r]) => {
    if (!isAdmin()) RV['rate:' + id] = r;
  });
  if (!isAdmin()) {
    MEM = {};
    Object.entries(o.mem || {}).forEach(([id, m]) => {
      MEM[id] = { id, ...m };
    });
  }
}
// 관리자: 비공개 원본(초안·메모)을 공개 데이터 위에 겹친다
function overlayPriv(pv) {
  if (!pv) return;
  Object.entries(pv.sessions || {}).forEach(([id, x]) => {
    const s = byId[id];
    if (!s) return;
    if (x.summary) s.summary = x.summary;
    if (x.ending) s.ending = x.ending;
    if (x.notes) s.notes = x.notes;
    if (x.pcNotes) s.pcs = s.pcs.map(p => (typeof p === 'object' ? x.pcNotes.find(n => n.name === p.name) || p : p));
  });
  Object.entries(pv.playthroughs || {}).forEach(([id, p]) => {
    if (PT[id]) Object.assign(PT[id], p);
  });
  MEM = {};
  Object.entries(pv.memories || {}).forEach(([id, m]) => {
    MEM[id] = { id, ...m };
  });
}
// TRPG Archive 방에서 서고로 보낸 세션: 서버가 내준 목록을 세션·시나리오·회차·캐릭터(연대기)·발자취에 그대로 붙인다
// 같은 세션을 다시 받으면 덮어쓰고, 결말·본문은 서버가 애초에 안 보낸다
function mergeTrpg(list) {
  if (!Array.isArray(list) || !list.length) return;
  const nk = t =>
    String(t || '')
      .replace(/^(CoC|UW|SG|TA)[\s_\-]*/i, '')
      .replace(/\d+\s*회차|세션\s*\d+/g, '')
      .replace(/[\s_\-·.,:!?~'"()\[\]]/g, '')
      .toLowerCase();
  const byName = n => {
    n = String(n || '').trim();
    if (!n) return null;
    const L = D.characters;
    return (
      (
        L.find(c => c['이름'] === n) ||
        (L.filter(c => c['이름'].split(/\s+/)[0] === n.split(/\s+/)[0]).length === 1 &&
          L.find(c => c['이름'].split(/\s+/)[0] === n.split(/\s+/)[0]))
      )?.id || null
    );
  };
  list.forEach(x => {
    const room = String(x.key).split('#')[0],
      id = 'trpg-' + String(x.key).replace(/[^a-z0-9]/g, '-');
    const want = nk(x.room) || nk(x.title);
    let sc = D.scenarios.find(v => v.trpgRoom === room) || D.scenarios.find(v => nk(v.title) === want);
    if (!sc) {
      sc = { id: 'sc-trpg-' + room, title: x.room || x.title, rule: x.rule || '기타', era: '', source: '', trpgRoom: room };
      D.scenarios.push(sc);
    }
    const ptid = 'pt-trpg-' + room;
    if (!D.playthroughs.find(p => p.id === ptid))
      D.playthroughs.push({ id: ptid, scenarioId: sc.id, status: '미확인', by: 'AI 추정', note: 'TRPG Archive 방 기록' });
    const pcs = String(x.pc || '')
      .split(/[,，]/)
      .map(n => n.trim())
      .filter(Boolean)
      .map(n => byName(n) || { name: n });
    const ses = {
      id,
      no: x.no ?? null,
      title: x.title || (x.room || '') + ' ' + x.sess + '회차',
      scenarioId: sc.id,
      playthroughId: ptid,
      part: x.sess || null,
      rule: x.rule || sc.rule,
      role: x.mine === 'KP' ? 'KP' : 'PL',
      pcs,
      date: x.date ? { v: x.date, prec: 'day', sure: true, src: 'TRPG Archive 기록' } : null,
      hasSource: true,
      summary: x.one ? { text: x.one, status: 'approved' } : null,
      trpgKey: x.key,
      trpg: { room: x.room, kp: x.kp || '', pl: x.pl || '' }
    };
    const i = D.sessions.findIndex(v => v.id === id);
    if (i >= 0) D.sessions[i] = ses;
    else D.sessions.push(ses);
  });
  idx();
  D.sessions.forEach(s => {
    if (s.trpgKey) byId['TRPG:' + s.trpgKey] = s;
  });
}
async function syncServer() {
  try {
    const j = await (await fetch(LOG_URL + '?op=covers')).json();
    if (j.ok) {
      applyCovers(j.cover);
      PICKS = j.picks || [];
    }
  } catch {}
  if (!tok()) {
    try {
      const j = await (await fetch(LOG_URL + '?op=pa_pub')).json();
      if (j.ok) {
        mergeTrpg(j.trpg);
        overlayPub(j);
        SERVER.pub = true;
      }
    } catch {}
    render();
    return;
  }
  try {
    const w = await api('whoami');
    if (!w.ok) {
      setRole('visitor');
      return syncServer();
    }
    setRole(w.role === 'admin' ? 'admin' : 'friend');
    if (role === 'admin') {
      const g = await api('pa_get');
      if (g.ok) {
        mergeTrpg(g.trpg);
        RV = g.rv || {};
        overlayPriv(g.priv);
        SERVER.priv = true;
      }
      const f = await api('fav');
      if (f.ok) {
        FAV = new Set(f.fav || []);
        store.set('ofav', [...FAV]);
      }
    } else {
      const v = await api('pa_view');
      if (v.ok) {
        mergeTrpg(v.trpg);
        overlayPub(v);
        SERVER.pub = true;
      }
    }
    const l = await api('sessions');
    if (l.ok) LOGS = l.sessions || [];
  } catch {
    toast('서버에 닿지 못했어요. 공개 자료로 보여 드려요');
  }
  render();
}
// 대표 그림: 웹 앱 COVER (경로는 캐릭터 서고 기준 img/...)
function applyCovers(m) {
  if (!m) return;
  const base = D.meta.charImgBase || '';
  D.characters.forEach(c => {
    if (!c.img0) c.img0 = c.img;
    const v = m[c.id];
    if (v) {
      const full = base + v;
      if ([c.img0, ...(c['앨범'] || []).map(a => a[0])].includes(full)) c.img = full;
    }
  });
}
async function setCover(c, src) {
  const base = D.meta.charImgBase || '';
  const rel = src === c.img0 ? '' : src.slice(base.length);
  const j = await api('coverset', { id: c.id, src: rel });
  if (!j.ok) throw 0;
  c.img = src;
}
// 로그인 창
function loginOpen() {
  if (role !== 'visitor') {
    logout();
    return;
  }
  $('#pwmsg').textContent = '';
  $('#loginDlg').showModal();
  $('#pw').focus();
}
async function login(pw) {
  $('#pwmsg').textContent = '확인 중…';
  try {
    const j = await (await fetch(LOG_URL, { method: 'POST', body: JSON.stringify({ op: 'login', pw }) })).json();
    if (!j.ok) {
      $('#pwmsg').textContent = j.error === 'locked' ? '여러 번 틀려서 15분 동안 잠겼어요.' : '비밀번호가 맞지 않아요.';
      return;
    }
    store.set('tok', { t: j.token, exp: j.exp, role: j.role });
    $('#pw').value = '';
    $('#loginDlg').close();
    toast(j.role === 'admin' ? '관리자로 들어왔어요' : '친구로 들어왔어요');
    location.reload();
  } catch {
    $('#pwmsg').textContent = '서버에 닿지 못했어요. 잠시 뒤 다시 해 보세요.';
  }
}
async function logout() {
  try {
    await api('logout');
  } catch {}
  lsDel('tok');
  lsDel('ofav');
  toast('로그아웃했어요. 이 기기에서 표를 지웠어요');
  setTimeout(() => location.reload(), 400);
}
// 세션 로그(비공개 시트) 한 줄 찾기: 번호가 같은 줄
const logFor = s =>
  !LOGS
    ? []
    : s.trpgKey
      ? LOGS.filter(x => String(x['파일']) === 'TRPG:' + s.trpgKey)
      : s.no != null
        ? LOGS.filter(x => String(x['번호']) === String(s.no))
        : [];
function vids(v) {
  return String(v || '')
    .split(/\n+/)
    .map(t => {
      const m = t.match(/https?:\/\/\S+/);
      return m ? `<a href="${esc(m[0])}" target="_blank" rel="noopener">▶ ${esc(t.replace(m[0], '').trim() || '영상')}</a>` : '';
    })
    .filter(Boolean)
    .join(' ');
}
function logBox(s) {
  if (role === 'visitor')
    return '<p class="locked" style="margin:0">친구·관리자 비밀번호로 로그인하면 함께한 사람, 녹화, 한글 기록이 보여요.</p>';
  if (!LOGS) return '<p class="locked" style="margin:0">세션 로그를 불러오는 중이에요…</p>';
  const L = logFor(s);
  return (
    (L.length
      ? L.map(
          x =>
            `<dl class="kv" style="margin:0"><dt>키퍼</dt><dd>${esc(x['KP'] || '—')}</dd><dt>플레이어</dt><dd>${esc(x['PL'] || '—')}</dd>${x['대장PC'] ? `<dt>내 캐릭터</dt><dd>${esc(x['대장PC'])}</dd>` : ''}<dt>녹화</dt><dd>${esc(x['녹화'] || '모름')} ${vids(x['영상'])}</dd>${x['링크'] ? `<dt>기록 원문</dt><dd><a href="${esc(x['링크'])}" target="_blank" rel="noopener">한글 파일 열기</a></dd>` : ''}</dl>`
        ).join('')
      : '<p class="locked" style="margin:0">세션 로그에 이 번호 줄이 없어요.</p>') +
    (isAdmin() && s.source?.file ? `<p class="locked" style="margin:6px 0 0">원본 파일: <code>${esc(s.source.file)}</code></p>` : '')
  );
}
