/* 프레이피스 서고 · 로그인·서버(웹 앱)·TRPG Archive 세션 붙이기
 * js/archives/ 의 파일들은 index.html에서 번호 순서대로 읽는다 (예전 archives.js 한 파일을 나눈 것, 12-02).
 * 모두 같은 전역 공간을 쓰므로, 앞 파일의 const·let·function을 뒤 파일에서 그대로 쓴다. 읽는 순서를 바꾸지 말 것. */
// ---------- 로그인 · 서버 (캐릭터 서고와 같은 앱 스크립트 웹 앱) ----------
// 비밀번호는 로그인 때 한 번만 보내고, 웹 앱이 준 표만 이 기기에 둔다 (친구 14일 localStorage, 관리자 12시간 sessionStorage). 캐릭터 서고와 같은 주소라 같은 'tok' 칸을 함께 쓴다.
// 권한은 서버가 정한다: 관리자(쓰기) · 친구(읽기). 방문객은 공개 데이터 + 승인·공개된 것(pa_pub)만 본다.
const LOG_URL = 'https://script.google.com/macros/s/AKfycbzDq0ROuPIsXvQ1wV1X5ilVRuhm6m3iM3-RxQpgiFIQVtbbSNO2tcJ4tidr4UPk9CDU3g/exec';
const lsDel = k => {
  try {
    localStorage.removeItem(k);
  } catch {}
  try {
    sessionStorage.removeItem(k);
  } catch {}
};
// 관리자 표는 sessionStorage(브라우저를 닫으면 사라짐, 서버에서도 12시간), 친구 표는 localStorage(14일). 12-02
function tokObj() {
  for (const st of ['sessionStorage', 'localStorage']) {
    try {
      const t = JSON.parse(window[st].getItem('tok') || 'null');
      if (t && t.exp > Date.now()) return t;
      if (t) window[st].removeItem('tok');
    } catch {}
  }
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
// 작업함 검토 기록은 서버에 저장 (잠깐 모아서 한 번에). 12-02:
//  · 화면 아래에 '저장 중… / ✔ 저장됨 / ⚠ 저장 못 함 [다시 시도]'를 보여 준다
//  · 탭을 닫거나 다른 앱으로 가면 기다리지 않고 바로 보낸다 (keepalive)
//  · 서버의 판 번호(RV_V)를 같이 보내서, 다른 탭·기기가 먼저 저장했으면 서버 것에 내 변경만 얹어 다시 보낸다 (덮어쓰기 방지)
let rvTimer = null,
  RV_V = null,
  RV_BASE = {},
  rvBusy = false,
  rvAgain = false;
function rvState(t, cls, retry) {
  let e = $('#rvState');
  if (!e) {
    e = document.createElement('div');
    e.id = 'rvState';
    e.setAttribute('role', 'status');
    e.className = 'rvstate';
    document.body.appendChild(e);
  }
  e.className = 'rvstate ' + (cls || '');
  e.innerHTML = esc(t) + (retry ? ' <button class="btn sm" data-rvretry>다시 시도</button>' : '');
  e.hidden = !t;
  const b = e.querySelector('[data-rvretry]');
  if (b) b.onclick = () => rvSend();
  if (cls === 'ok')
    setTimeout(() => {
      if (e.className.includes('ok')) e.hidden = true;
    }, 2500);
}
// RV_BASE(마지막으로 서버와 맞춘 것)와 지금 RV를 비교해 내가 바꾼 칸만 뽑는다
function rvDiff() {
  const ch = {};
  new Set([...Object.keys(RV), ...Object.keys(RV_BASE)]).forEach(k => {
    if (JSON.stringify(RV[k]) !== JSON.stringify(RV_BASE[k])) ch[k] = RV[k] === undefined ? null : RV[k];
  });
  return ch;
}
// 아직 서버에 못 올린 내 변경을 이 기기에 적어 둔다: 저장 중에 탭이 닫혀도 다음에 열면 되살림 (12-02)
function rvPending() {
  const d = rvDiff();
  store.set('rv-pending', Object.keys(d).length ? d : null);
}
async function rvSend(keep) {
  clearTimeout(rvTimer);
  rvTimer = null;
  if (rvBusy) {
    rvAgain = true;
    return;
  }
  rvBusy = true;
  rvState('작업함 저장 중…', 'busy');
  try {
    for (let i = 0; i < 3; i++) {
      const sent = JSON.parse(JSON.stringify(RV));
      const body = JSON.stringify({ op: 'pa_set', token: tok(), rv: sent, base: RV_V });
      const j = keep && body.length < 60000   // keepalive는 64KB까지만 보낼 수 있음. 넘으면 보통 전송(못 보내도 rv-pending에 남음)
        ? await (await fetch(LOG_URL, { method: 'POST', keepalive: true, body })).json()
        : await api('pa_set', { rv: sent, base: RV_V });
      if (j.ok) {
        RV_V = j.v ?? RV_V;
        RV_BASE = sent;
        rvPending();
        rvState('✔ 작업함 저장됨', 'ok');
        break;
      }
      if (j.error === 'stale' && j.rv) {
        // 다른 탭·기기가 먼저 저장함: 서버 것 위에 내 변경만 얹는다
        const mine = rvDiff();
        // 같은 항목을 다른 탭·기기도 고쳤으면 이 탭 것이 남는다 → 알려 준다 (12-02)
        const clash = Object.keys(mine).filter(k => JSON.stringify(j.rv[k]) !== JSON.stringify(RV_BASE[k]));
        if (clash.length) toast(`다른 탭·기기에서도 고친 항목 ${clash.length}개는 이 탭 내용으로 저장했어요`);
        RV = { ...j.rv };
        Object.entries(mine).forEach(([k, v]) => {
          if (v === null) delete RV[k];
          else RV[k] = v;
        });
        RV_BASE = j.rv;
        RV_V = j.v;
        if (typeof refreshInboxTabs === 'function' && $('#inbList')) {
          refreshInboxTabs();
          renderInbox();
        }
        continue;
      }
      rvState(j.error === 'big' ? '⚠ 작업함이 너무 커서 저장하지 못했어요' : '⚠ 작업함을 저장하지 못했어요. 다시 로그인해 주세요', 'err', j.error !== 'big');
      break;
    }
  } catch {
    rvState('⚠ 작업함을 저장하지 못했어요 (인터넷 연결)', 'err', true);
  }
  rvBusy = false;
  if (rvAgain) {
    rvAgain = false;
    rvSend();
  }
}
saveRV = () => {
  if (role !== 'admin' || !SERVER.priv) {
    toast('서버 자료를 아직 못 받아서 저장하지 않았어요');
    return;
  }
  rvState('작업함 저장 대기…', 'busy');
  rvPending();
  clearTimeout(rvTimer);
  rvTimer = setTimeout(() => rvSend(), 600);
};
// 탭을 닫거나 숨기면 기다리던 저장을 바로 보낸다
const rvFlush = () => {
  if (rvTimer) rvSend(true);
};
addEventListener('pagehide', rvFlush);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') rvFlush();
});
addEventListener('beforeunload', e => {
  if (rvTimer || rvBusy) {
    rvFlush();
    e.preventDefault();
    e.returnValue = '';
  }
});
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
// TRPG Archive 방 ↔ 시나리오 연결: 관리자가 작업함 '방 ↔ 시나리오'에서 정한 것 (RV trpgsc:<방>, 서버가 방문객에게도 내줌)
let TRPGSC = {},
  TRPG_ROOMS = {},
  LAST_TRPG = [];
const trpgNk = t =>
  String(t || '')
    .replace(/^(CoC|UW|SG|TA)[\s_\-]*/i, '')
    .replace(/\d+\s*회차|세션\s*\d+/g, '')
    .replace(/[\s_\-·.,:!?~'"()\[\]]/g, '')
    .toLowerCase();
// 방 하나의 시나리오 찾기 (12-02): ① 관리자가 정한 연결 ② 예전에 이 방으로 만든 시나리오 ③ 이름이 같고 룰도 맞는 시나리오가 딱 하나일 때만.
// 그 밖에는 방 이름으로 임시 시나리오를 만들고 unsure 표시 → 작업함 '방 ↔ 시나리오'에서 확인
function trpgScenario(room, x) {
  const fixed = Object.prototype.hasOwnProperty.call(TRPGSC, room),
    set = TRPGSC[room];
  if (fixed && set && scen[set]) return { sc: scen[set], how: 'set' };
  let same = [];
  if (!fixed) {
    const mine = D.scenarios.find(v => v.trpgRoom === room && !v.trpgTemp);
    if (mine) return { sc: mine, how: 'room' };
    const want = trpgNk(x.room) || trpgNk(x.title);
    same = want ? D.scenarios.filter(v => !v.trpgTemp && trpgNk(v.title) === want && (!x.rule || !v.rule || v.rule === x.rule)) : [];
    if (same.length === 1) return { sc: same[0], how: 'title' };
  }
  let tmp = D.scenarios.find(v => v.id === 'sc-trpg-' + room);
  if (!tmp) {
    tmp = { id: 'sc-trpg-' + room, title: x.room || x.title, rule: x.rule || '기타', era: '', source: '', trpgRoom: room, trpgTemp: true };
    D.scenarios.push(tmp);
  }
  return { sc: tmp, how: fixed ? 'set' : same.length > 1 ? 'many' : 'none' };
}
// TRPG Archive 방에서 서고로 보낸 세션을 세션·시나리오·회차·캐릭터에 붙인다.
// 같은 세션이 이미 정적 기록에 있으면(번호가 같거나 trpgKey가 같음) 새로 만들지 않고 그 기록에 이어 붙인다 (두 번 보이지 않게, 12-02)
function mergeTrpg(list) {
  if (!Array.isArray(list) || !list.length) return;
  LAST_TRPG = list;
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
  TRPG_ROOMS = {};
  list.forEach(x => {
    const room = String(x.key).split('#')[0],
      oldId = 'trpg-' + String(x.key).replace(/[^a-z0-9]/g, '-'),
      // 12-02: 서고가 통산 번호를 매겨 보내면 옛 기록과 같은 이름표(s-번호)를 쓴다. 번호가 없을 때만 예전 이름표
      id = x.no != null ? 's-' + x.no : oldId;
    // ① 정적 기록에 이미 있는 세션이면 그 기록에 이어 붙임
    const old = D.sessions.find(v => !v.trpgOnly && (v.trpgKey === x.key || (x.no != null && v.no === x.no && !String(v.id).startsWith('trpg-'))));
    if (old) {
      old.trpgKey = x.key;
      old.trpg = { room: x.room, kp: x.kp || '', pl: x.pl || '' };
      if (!old.summary && x.one) old.summary = { text: x.one, status: 'approved' };
      if (!old.date && x.date) old.date = { v: x.date, prec: 'day', sure: true, src: 'TRPG Archive 기록' };
      const dup = D.sessions.findIndex(v => v.trpgOnly && v.trpgKey === x.key);
      if (dup >= 0) D.sessions.splice(dup, 1);
      (TRPG_ROOMS[room] = TRPG_ROOMS[room] || { room, name: x.room || x.title, rule: x.rule, n: 0, how: 'static', sc: old.scenarioId }).n++;
      return;
    }
    const found = trpgScenario(room, x),
      sc = found.sc;
    (TRPG_ROOMS[room] = TRPG_ROOMS[room] || { room, name: x.room || x.title, rule: x.rule, n: 0, how: found.how, sc: sc.id }).n++;
    const ptid = 'pt-trpg-' + room;
    let pt = D.playthroughs.find(p => p.id === ptid);
    if (!pt) {
      pt = { id: ptid, scenarioId: sc.id, status: '미확인', by: 'AI 추정', note: 'TRPG Archive 방 기록' };
      D.playthroughs.push(pt);
    }
    pt.scenarioId = sc.id;
    const pcs = String(x.pc || '')
      .split(/[,，]/)
      .map(n => n.trim())
      .filter(Boolean)
      .map(n => byName(n) || { name: n });
    const ses = {
      id,
      no: x.no ?? null,
      title: x.title || (x.room || '') + ' ' + x.sess + '회차',
      partLabel: x.part || (x.sess ? (x.room ? x.room + ' ' : '') + x.sess + '회차' : ''),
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
      trpgOnly: true,
      trpg: { room: x.room, kp: x.kp || '', pl: x.pl || '' }
    };
    const i = D.sessions.findIndex(v => v.trpgOnly && v.trpgKey === x.key);
    if (i >= 0) D.sessions[i] = ses;
    else D.sessions.push(ses);
  });
  // 연결이 바뀌어 아무 세션도 가리키지 않게 된 임시 시나리오는 지움
  D.scenarios = D.scenarios.filter(v => !v.trpgTemp || D.sessions.some(s => s.scenarioId === v.id));
  idx();
  D.sessions.forEach(s => {
    if (s.trpgKey) {
      byId['TRPG:' + s.trpgKey] = s;
      byId['trpg-' + String(s.trpgKey).replace(/[^a-z0-9]/g, '-')] = byId['trpg-' + String(s.trpgKey).replace(/[^a-z0-9]/g, '-')] || s;   // 예전 주소(#…/trpg-…)도 열리게
    }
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
        TRPGSC = j.trpgsc || {};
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
        RV = g.rv || {};
        RV_BASE = JSON.parse(JSON.stringify(RV));
        RV_V = g.v ?? null;
        const pend = store.get('rv-pending', null);   // 지난번에 못 올린 변경이 있으면 얹어서 다시 저장
        if (pend && typeof pend === 'object' && Object.keys(pend).length) {
          Object.entries(pend).forEach(([k, v]) => {
            if (v === null) delete RV[k];
            else RV[k] = v;
          });
          setTimeout(() => {
            toast(`저장하지 못했던 작업함 변경 ${Object.keys(pend).length}개를 되살려 저장해요`);
            saveRV();
          }, 0);
        }
        TRPGSC = trpgscFromRV();
        mergeTrpg(g.trpg);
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
        TRPGSC = v.trpgsc || {};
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
function trpgscFromRV() {
  const o = {};
  Object.keys(RV).forEach(k => {
    if (k.startsWith('trpgsc:') && RV[k]?.st === 'ok') o[k.slice(7)] = RV[k].sc || '';
  });
  return o;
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
    const tv = JSON.stringify({ t: j.token, exp: j.exp, role: j.role });
    lsDel('tok');
    try {
      (j.role === 'admin' ? sessionStorage : localStorage).setItem('tok', tv);
    } catch {}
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
    store.set('rv-pending', null);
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
