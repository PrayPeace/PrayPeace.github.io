/* 프레이피스 서고 · 데이터 받기·색인·공통 도구
 * js/archives/ 의 파일들은 index.html에서 번호 순서대로 읽는다 (예전 archives.js 한 파일을 나눈 것, 12-02).
 * 모두 같은 전역 공간을 쓰므로, 앞 파일의 const·let·function을 뒤 파일에서 그대로 쓴다. 읽는 순서를 바꾸지 말 것. */
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const store = {
  get(k, d) {
    try {
      const v = localStorage.getItem(k);
      return v == null ? d : JSON.parse(v);
    } catch {
      return d;
    }
  },
  set(k, v) {
    try {
      localStorage.setItem(k, JSON.stringify(v));
    } catch {}
  }
};
// 정식판: 공개 데이터(data/*.json)만 받는다. 친구·관리자 화면은 로그인 뒤 서버(웹 앱)가 권한을 확인하고 보내는 데이터로 연다(다음 단계).
let D = null,
  role = 'visitor';
// 검토 기록: 정식판에서는 서버에 저장한다. 공개 데이터에는 이미 승인된 것만 들어 있어 방문객 화면은 이것을 쓰지 않는다.
let RV = {};
// 추억 후보(세션 기록에서 뽑은 명대사·주사위·웃긴 장면·감동 장면). 관리자는 비공개 묶음 전체, 그 밖은 서버가 승인·범위로 거른 것만 받는다
let MEM = {};
const MEM_KIND = { quote: '명대사', dice: '전설적인 주사위', laugh: '웃겼던 순간', moment: '감동적인 장면' };
const memRV = m => RV['mem:' + m.id] || {};
const memState = m => memRV(m).st || (m.status === 'approved' ? 'ok' : 'draft'),
  memText = m => memRV(m).text || m.text,
  memVis = m => memRV(m).vis || m.vis || (m.friends ? '친구' : '공개');
const shownMems = kind =>
  Object.values(MEM)
    .filter(m => m.kind === kind && (!isAdmin() || memState(m) === 'ok'))
    .sort(
      (a, b) =>
        (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) ||
        String(a.sessionId).localeCompare(String(b.sessionId)) ||
        String(a.id).localeCompare(String(b.id))
    );
let saveRV = () => {};
// 즐겨찾기: 지금 캐릭터 서고(/Character_Archive/)와 같은 주소라 같은 'fav' 칸을 함께 쓴다
let FAV = new Set(store.get('fav', []));
let saveFav = () => store.set('fav', [...FAV]);
let still = store.get('pa-still', false);
function applyMotion() {
  document.documentElement.classList.toggle('still', still);
  const mb = $('#motionBtn');
  mb.innerHTML = `<span class="mdot" aria-hidden="true"></span>움직임 ${still ? 'OFF' : 'ON'}`;
  mb.setAttribute('aria-pressed', String(!still));
  mb.setAttribute('aria-label', still ? '움직임 켜기 (지금 꺼짐)' : '움직임 끄기 (지금 켜짐)');
}
applyMotion();
$('#motionBtn').addEventListener('click', () => {
  still = !still;
  store.set('pa-still', still);
  applyMotion();
});
function toast(t) {
  document.querySelectorAll('.toast').forEach(x => x.remove());
  const d = document.createElement('div');
  d.className = 'toast';
  d.role = 'status';
  d.textContent = t;
  document.body.appendChild(d);
  setTimeout(() => d.remove(), 2200);
}

const EMBLEM =
  '<svg viewBox="0 0 80 64" aria-hidden="true" fill="none" stroke="#e2b14a" stroke-width="1.4"><path d="M40 6l11 19H29z"/><path d="M40 37L29 18h22z"/><path d="M14 22c-2 12 4 24 18 30M66 22c2 12-4 24-18 30"/><path d="M15 28l-5-2M15 34l-6 0M17 40l-6 2M21 45l-5 4M65 28l5-2M65 34l6 0M63 40l6 2M59 45l5 4"/><rect x="30" y="50" width="8" height="6"/><rect x="42" y="50" width="8" height="6"/></svg>';

// ---------- 데이터 색인 ----------
let byId = {},
  chars = {},
  scen = {},
  camp = {},
  PT = {};
function idx() {
  byId = {};
  chars = {};
  scen = {};
  camp = {};
  PT = {};
  D.sessions.forEach(s => (byId[s.id] = s));
  D.characters.forEach(c => (chars[c.id] = c));
  D.scenarios.forEach(s => (scen[s.id] = s));
  D.campaigns.forEach(c => (camp[c.id] = c));
  D.playthroughs.forEach(p => (PT[p.id] = p));
}
const isAdmin = () => role === 'admin';
// 요약 · 결말 · 회차 상태는 각각 따로 승인한다
const sumState = s => (!s.summary ? 'none' : RV['sum:' + s.id]?.st || (s.summary.status === 'approved' ? 'ok' : 'draft'));
const sumText = s => RV['sum:' + s.id]?.text ?? s.summary?.text ?? '';
const sumPub = s => {
  const r = RV['sum:' + s.id];
  if (r) return r.pub ?? null;
  return s.summary?.status === 'approved' ? s.summary.text : null;
};
const canSeeSummary = s => !!s.summary && (isAdmin() || sumPub(s) != null);
const shownSum = s => (isAdmin() ? sumText(s) : sumPub(s));
const endState = s => (!s.ending ? 'none' : RV['end:' + s.id]?.st || (s.ending.status === 'approved' ? 'ok' : 'draft'));
const endVis = s => RV['end:' + s.id]?.vis || s.ending?.vis || '비공개';
const canSeeEnding = s =>
  !!s.ending && (isAdmin() || (endState(s) === 'ok' && (endVis(s) === '공개' || (endVis(s) === '친구' && role === 'friend'))));
function ptInfo(id) {
  const p = PT[id] || { status: '미확인', by: 'AI 추정' },
    r = RV['pt:' + id];
  const status = r?.status || p.status,
    sure = !!r || p.by === '대장 확인';
  return { status, sure, note: p.note, shown: sure ? status : '미확인', endedAt: r?.endedAt || p.endedAt || null }; // 방문객·친구는 확인된 상태만
}
const ptLabel = pi =>
  isAdmin() && !pi.sure && pi.status !== '미확인'
    ? `<span class="tag warn" title="AI가 기록을 보고 짐작한 상태예요. 작업함에서 확정해요">AI 추정 · ${esc(pi.status)}</span>`
    : `<span class="tag ${pi.shown === '완주' ? 'ok' : pi.shown === '중단' ? 'bad' : pi.shown === '진행 중' ? 'gold' : ''}">${esc(pi.shown)}</span>`;

// 날짜: 값·정밀도·출처. 기록 본문·대장 확인만 '확정', 파일 날짜는 '추정'
const dateSure = d => !!d && (d.sure != null ? !!d.sure : /기록 본문|대장 확인|실제/.test(d.src || ''));
function dateText(d, plain) {
  if (!d || d.prec === 'unknown' || !d.v) return '일자 미상';
  let t;
  if (d.prec === 'day') {
    const [y, m, dd] = d.v.split('-');
    t = `${y}.${m}.${dd}`;
  } else if (d.prec === 'month') {
    const [y, m] = d.v.split('-');
    t = `${y}년 ${+m}월`;
  } else t = `${d.v}년`;
  if (plain) return t + (dateSure(d) ? '' : ' 추정');
  return `<span class="dt" title="${esc(d.src || '')}${dateSure(d) ? '' : ' 기준 추정'}">${t}${dateSure(d) ? '' : '<i>추정</i>'}</span>`;
}
const yearOf = s => (s.date && s.date.v ? +s.date.v.slice(0, 4) : null);
const padDate = v => (v.length === 4 ? v + '-00-00' : v.length === 7 ? v + '-00' : v);
const sortKey = s =>
  (s.date && s.date.v ? padDate(s.date.v) : '9999') +
  String(s.no ?? 0).padStart(4, '0') +
  (s.part ? String(s.part).padStart(2, '0') : '');
const cmpAsc = (a, b) => (sortKey(a) < sortKey(b) ? -1 : sortKey(a) > sortKey(b) ? 1 : 0);
// 초성 검색: 'ㄴㅇㄹㅌㅌ'처럼 자음만 쳐도 찾는다(띄어쓰기 무시). 자음이 없으면 평소처럼 글자 그대로.
const CHO = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';
const toCho = t => String(t ?? '').replace(/[가-힣]/g, ch => CHO[Math.floor((ch.charCodeAt(0) - 0xac00) / 588)]);
const hasCho = v => /[ㄱ-ㅎ]/.test(v);
const qHit = (hay, v) => {
  hay = String(hay ?? '').toLowerCase();
  if (!v) return true;
  if (hay.includes(v)) return true;
  if (!hasCho(v)) return false;
  const sq = x => toCho(x).replace(/\s+/g, '');
  return sq(hay).includes(sq(v));
};
const sessionsOfChar = id => D.sessions.filter(s => (s.pcs || []).includes(id)).sort(cmpAsc);
const ptSessions = id => D.sessions.filter(s => s.playthroughId === id).sort((a, b) => (a.part || 0) - (b.part || 0) || cmpAsc(a, b));
const pcName = p => (typeof p === 'string' ? chars[p]?.['이름'] || p : p.name);
// 대장이 사이트에서 넣는 시나리오 표시·평점: 서버 검토 기록(RV)의 sc:<시나리오id>, rate:<회차id>. 개변 메모는 관리자만
const scMark = sc => ({ owned: !!sc.owned, wish: !!sc.wish, prep: !!sc.prep, ...(RV['sc:' + sc.id] || {}) });
const rateOf = ptid => RV['rate:' + ptid] || null;
const stars = n => (n ? '★'.repeat(n) + '☆'.repeat(5 - n) : '');
function scenStatus(sc) {
  const ss = D.sessions.filter(s => s.scenarioId === sc.id),
    st = [];
  if (ss.some(s => s.role === 'PL')) st.push('해 봄');
  if (ss.some(s => s.role === 'KP')) st.push('키퍼링');
  const m = scMark(sc);
  if (m.owned) st.push('보유');
  if (m.wish) st.push('하고 싶음');
  if (m.prep) st.push('준비 중');
  if (sc.source === '자작' && sc.sourceSure !== false) st.push('자작');
  return st;
}
function playthroughs(sc) {
  const ids = [...new Set(D.sessions.filter(s => s.scenarioId === sc.id).map(s => s.playthroughId))];
  return ids.map(id => ({ id, ss: ptSessions(id), info: ptInfo(id) }));
}
function pcChip(p) {
  if (typeof p === 'string') {
    const c = chars[p];
    if (!c) return `<span class="pc none">${esc(p)} · 서고에 없음</span>`;
    return `<a class="pc" href="#${c.id}"><img src="${esc(c.img)}" alt="">${esc(c['이름'])}</a>`;
  }
  return `<span class="pc none">${esc(p.name)}${isAdmin() && p.note ? ` · ${esc(p.note)}` : ''}</span>`;
}
// 주사위 판정: 이름 자리에 식이 들어간 줄은 빼고, 왜 뺐는지 함께 넘김
function diceRows(c) {
  const rows = c['판정'] || c['시트']?.['판정'] || [],
    ok = [],
    skipped = [];
  const good = /^[+\-]?((\d*d\d+)|\d+)([+\-]((\d*d\d+)|\d+))*$/i;
  rows.forEach(([l, e]) => {
    if (/^\s*[\dd+\-\s]+$/i.test(l)) skipped.push([l, e, '이름 자리에 식이 들어가 있음(원본 확인 필요)']);
    else if (!good.test(String(e).replace(/\s+/g, ''))) skipped.push([l, e, '주사위 식으로 읽을 수 없음']);
    else ok.push([l, e]);
  });
  return { ok, skipped };
}
