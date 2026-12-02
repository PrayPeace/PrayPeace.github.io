/**
 * ◈프레이피스 캐릭터 서고 자동 반영
 * 이 코드는 원본 시트 "◈프레이피스 캐릭터 모음집"의 Apps Script(확장 프로그램 → Apps Script)에 붙여 넣습니다.
 *
 * 하는 일
 *  1) 모든 탭(숨김 포함)의 글자를 가려서(SYNC_KEY 없으면 못 읽음) sync/dump.bin 으로 깃허브에 올림
 *  2) 사이트에 아직 없는 새 탭이면, 그 탭에서 가장 큰 셀 그림을 sync/img/<탭이름>.png 로 올림
 *  3) 깃허브가 알아서 캐릭터 목록(characters.json)과 그림을 고치고 사이트에 반영 (몇 분 걸림)
 *  4) 요약 시트(v5)의 '캐릭터' 탭도 사이트 목록에 맞춰 다시 씀
 *
 * 처음 한 번만
 *  - 프로젝트 설정(톱니바퀴) → 스크립트 속성: GITHUB_TOKEN(깃허브 토큰), SYNC_KEY(깃허브 저장소 비밀값과 같은 값), LOG_PASSWORD(세션 로그 비밀번호)
 *  - 시트를 새로고침하면 위쪽 메뉴에 "📚 서고"가 생김 → "매일 자동 보내기 켜기"
 */
const REPO = 'PrayPeace/Character_Archive';
const BRANCH = 'main';
const SUMMARY_ID = '1dauOCIxwd8xORReChEVdK7RoYzZ3vBp6pTSah2dAC30'; // 요약 시트 v5
const LOG_ID = '1zdev6RtZC5djIrsiWkl6hgVspXODLBwL-x2hEPipBo8';     // 세션 로그 (비공개)

function onOpen() {
  SpreadsheetApp.getUi().createMenu('📚 서고')
    .addItem('지금 사이트로 보내기', 'syncToSite')
    .addItem('요약 시트 지금 맞추기', 'updateSummarySheet')
    .addItem('세션 한글 파일 링크 채우기', 'linkSessionFiles')
    .addItem('새 회의록으로 세션 로그 쓰기', 'autoSessionLog')
    .addItem('비공개 자료 지금 백업하기', 'backupNow')
    .addSeparator()
    .addItem('매일 자동 보내기 켜기', 'installDailyTrigger')
    .addItem('매일 자동 보내기 끄기', 'removeDailyTrigger')
    .addToUi();
}

function installDailyTrigger() {
  removeDailyTrigger();
  ScriptApp.newTrigger('syncToSite').timeBased().everyDays(1).atHour(5).create();
  ScriptApp.newTrigger('updateSummarySheet').timeBased().everyDays(1).atHour(6).create();
  ScriptApp.newTrigger('autoSessionLog').timeBased().everyDays(1).atHour(7).create();
  toast_('매일 새벽 5시에 사이트로 보내고, 6시에 요약 시트를, 7시에 세션 로그를 맞춰요.');
}
function removeDailyTrigger() {
  ScriptApp.getProjectTriggers().forEach(t => {
    if (['syncToSite', 'updateSummarySheet', 'autoSessionLog'].includes(t.getHandlerFunction())) ScriptApp.deleteTrigger(t);
  });
}

/* ---------- 1. 모음집 → 깃허브 ---------- */
/* ---------- 비공개 자료 주간 백업 (12-02) ----------
 * 매일 05시 syncToSite가 부를 때마다 확인해서, 지난 백업에서 6.5일이 지났으면 드라이브 '서고 백업' 폴더에 사본을 남긴다.
 *  - 비공개 세션 로그 시트 사본 · 비공개 원본 묶음(praypeace-archives-private.json) 사본 · 비공개 원본 전체(praypeace-archives-source.json) 사본 · 작업함 검토 기록(PA_RV) json
 *  - 종류마다 최근 8개만 두고 더 오래된 것은 휴지통으로 (드라이브 휴지통에서 30일 동안 되살릴 수 있음)
 * 메뉴 '📚 서고 → 비공개 자료 지금 백업하기'로 바로 할 수도 있다. */
const BACKUP_KEEP = 8;
function backupNow() { const r = weeklyBackup_(true); toast_(r.ok ? '백업했어요: ' + r.made.join(', ') : '백업하지 못했어요: ' + (r.error || '')); }
function weeklyBackup_(force) {
  const P = PropertiesService.getScriptProperties(), last = +(P.getProperty('BACKUP_AT') || 0);
  if (!force && Date.now() - last < 6.5 * 864e5) return { ok: true, skipped: true };
  try {
    const it = DriveApp.getFoldersByName('서고 백업'), folder = it.hasNext() ? it.next() : DriveApp.createFolder('서고 백업');
    const day = Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd'), made = [];
    DriveApp.getFileById(LOG_ID).makeCopy('세션 로그 백업 ' + day, folder); made.push('세션 로그');
    const best = privFile_();
    if (best) { best.makeCopy('비공개 원본 백업 ' + day + '.json', folder); made.push('비공개 원본'); }
    // 비공개 원본 전체(source 묶음, 12-02부터 드라이브가 유일한 원본)
    const src = newestMine_('praypeace-archives-source.json');
    if (src) { src.makeCopy('비공개 원본 전체 백업 ' + day + '.json', folder); made.push('비공개 원본 전체'); }
    folder.createFile('작업함 백업 ' + day + '.json', JSON.stringify({ v: +(P.getProperty('PA_RV_V') || 0), rv: getBig_(P, 'PA_RV', {}) }), 'application/json'); made.push('작업함');
    // 종류마다 최근 BACKUP_KEEP개만
    const kinds = {}, fi = folder.getFiles();
    while (fi.hasNext()) { const f = fi.next(), m = /^(세션 로그 백업|비공개 원본 백업|비공개 원본 전체 백업|작업함 백업) /.exec(f.getName()); if (m) (kinds[m[1]] = kinds[m[1]] || []).push(f); }
    Object.keys(kinds).forEach(k => kinds[k].sort((a, b) => b.getDateCreated() - a.getDateCreated()).slice(BACKUP_KEEP).forEach(f => f.setTrashed(true)));
    P.setProperty('BACKUP_AT', String(Date.now()));
    return { ok: true, made: made };
  } catch (e) { Logger.log('backup: ' + e); return { ok: false, error: String(e && e.message || e) }; }
}

function syncToSite() {
  try { weeklyBackup_(false); } catch (e) { Logger.log('backup: ' + e); }
  const lock = LockService.getScriptLock(); if (!lock.tryLock(1000)) return;
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet(), sheets = ss.getSheets();
    const props = PropertiesService.getScriptProperties();
    const col = n => { let s = ''; n++; while (n) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = (n - m - 1) / 26; } return s; };

    // 글자 덤프 (예전 dumpAllTabs와 같은 형식)
    const out = [];
    sheets.forEach((sh, i) => {
      out.push(`\n===== [${i + 1}] ${sh.getName()}${sh.isSheetHidden() ? ' (숨김)' : ''} =====`);
      sh.getDataRange().getDisplayValues().forEach((row, r) => {
        const cells = [];
        row.forEach((v, c) => { if (String(v).trim()) cells.push(`${col(c)}${r + 1}: ${String(v).replace(/\n/g, ' / ')}`); });
        if (cells.length) out.push(cells.join(' | '));
      });
    });
    const dump = out.join('\n');
    const files = [];
    const hash = Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, dump, Utilities.Charset.UTF_8));
    if (hash !== props.getProperty('lastDumpHash')) files.push({ path: 'sync/dump.bin', b64: Utilities.base64Encode(seal_(dump), Utilities.Charset.UTF_8) });

    // 사이트에 없는 탭의 그림
    const known = knownTabs_();
    const token = ScriptApp.getOAuthToken(), t0 = Date.now(), skipped = [];
    sheets.forEach((sh, i) => {
      if (i < 4) return;                          // 앞의 개요 탭 3개와 --- 탭
      const tab = sh.getName();
      if (known.has(tab) || known.has(tabHash_(tab)) || Date.now() - t0 > 3 * 60 * 1000) return;
      let best = null;
      sh.getDataRange().getValues().forEach(row => row.forEach(v => {
        if (!(v && typeof v === 'object' && typeof v.getContentUrl === 'function')) return;
        try {
          const url = v.getContentUrl() || v.getUrl(); if (!url) return;
          const b = UrlFetchApp.fetch(url, { headers: { Authorization: 'Bearer ' + token } }).getBlob().getBytes();
          if (!best || b.length > best.length) best = b;
        } catch (e) { skipped.push(tab + ': ' + e.message); }
      }));
      if (best && best.length > 20000) files.push({ path: 'sync/img/' + safe_(tab) + '.png', b64: Utilities.base64Encode(best) });
    });

    if (!files.length) { toast_('바뀐 것이 없어요.'); return; }
    commit_(files, '모음집에서 보냄: ' + files.length + '개 파일');
    props.setProperty('lastDumpHash', hash);
    toast_('사이트로 보냈어요(' + files.length + '개). 몇 분 뒤 사이트에 보여요.' + (skipped.length ? ' 그림 못 읽은 탭: ' + skipped.length : ''));
  } finally { lock.releaseLock(); }
}

function knownTabs_() {
  const list = JSON.parse(rawFile_('characters.json') || '[]');
  const s = new Set();
  list.forEach(c => {
    if (c['원본탭'] && c['원본탭'][0] !== '(') s.add(c['원본탭']);
    [c['원본탭해시']].concat(c['다른탭해시'] || [], c['다른탭'] || []).forEach(h => { if (h) s.add(h); });   // 비공개로 뺀 탭(해시), 합쳐 지운 탭
  });
  return s;
}
function tabHash_(t) {   // tools/privatize.py 와 같은 해시(sha256 앞 24자리)
  return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, t, Utilities.Charset.UTF_8)
    .map(b => ('0' + (b & 255).toString(16)).slice(-2)).join('').slice(0, 24);
}
// 공개 저장소라 글자를 그대로 올리지 않음: gzip 후 HMAC-SHA256 키스트림으로 XOR (깃허브 Actions가 tools/unseal.py로 품)
function seal_(text) {
  const key = Utilities.newBlob(PropertiesService.getScriptProperties().getProperty('SYNC_KEY') || '').getBytes();
  if (!key.length) throw new Error('스크립트 속성 SYNC_KEY 가 없어요.');
  const gz = Utilities.gzip(Utilities.newBlob(text, 'text/plain', 'd.txt')).getBytes();
  const nonce = Utilities.getUuid(), out = new Array(gz.length);
  for (let i = 0, c = 0; i < gz.length; c++) {
    const ks = Utilities.computeHmacSha256Signature(Utilities.newBlob(nonce + ':' + c).getBytes(), key);
    for (let j = 0; j < 32 && i < gz.length; j++, i++) out[i] = gz[i] ^ ks[j];
  }
  return nonce + '\n' + Utilities.base64Encode(out);
}
function safe_(t) { return t.replace(/[\\/:*?"<>|]/g, '_'); }

/* ---------- 2. 사이트 목록 → 요약 시트 ---------- */
function updateSummarySheet() {
  const list = JSON.parse(rawFile_('characters.json') || '[]');
  if (!list.length) return;
  const ORDER = ['CoC1920', 'CoC현대', 'UW', 'SG', 'TA', '저녁노을', '에모크로아', '아곤', '던전월드', '둘수사', '너냐', '인세인', '델타그린', '무협', '탐공사', '피아스코', '1시간히어로'];
  const NAME = { CoC1920: 'CoC 1920년대', CoC현대: 'CoC 현대', UW: '언리미티드 월드', SG: '시노비가미', TA: '트라이앵글 에이전시', 저녁노을: '저녁노을 어스름', 에모크로아: '에모크로아', 아곤: '아곤·조선 아곤', 던전월드: '던전 월드', 둘수사: '둘이서 수사', 너냐: '너냐?!', 인세인: '인세인', 델타그린: '델타 그린', 무협: '무협', 탐공사: '탐공사', 피아스코: '피아스코', '1시간히어로': '1시간 히어로' };
  list.sort((a, b) => ((ORDER.indexOf(a['서가']) + 100) % 100 - (ORDER.indexOf(b['서가']) + 100) % 100) || a.id.localeCompare(b.id));
  const sh = SpreadsheetApp.openById(SUMMARY_ID).getSheetByName('캐릭터');
  const old = sh.getDataRange().getValues(), head = old[0];
  const keep = {};  // 그림 원본 위치 칸(맨 뒤 4칸)은 원래 값 유지
  old.slice(1).forEach(r => { keep[r[0]] = r.slice(26, 30); });
  const rows = list.map(c => [c.id, c['이름'], c['원어/별명'], NAME[c['서가']] || c['서가'], c['룰'], c['시스템'], c['시대'], c['분류'], c['상태'], c['성별'], c['나이'], c['국적'], c['직업'], c['종족'], c['이성'], c['시나리오횟수'], (c['시나리오'] || []).join(' / '), c['한마디'], c['외견'], c['성격'], c['배경'], c['비고'], c['원본탭'], '', c['공개'] || 'O', c.img || '']
    .map(v => v == null ? '' : v).concat(keep[c.id] || ['', '', '', '']));
  sh.getRange(2, 1, Math.max(sh.getMaxRows() - 1, 1), head.length).clearContent();
  sh.getRange(2, 1, rows.length, 30).setValues(rows);
}

/* ---------- 깃허브 ---------- */
function gh_(method, path, body) {
  const token = PropertiesService.getScriptProperties().getProperty('GITHUB_TOKEN');
  if (!token) throw new Error('스크립트 속성 GITHUB_TOKEN 이 없어요.');
  const res = UrlFetchApp.fetch('https://api.github.com/repos/' + REPO + path, {
    method: method, muteHttpExceptions: true, contentType: 'application/json',
    headers: { Authorization: 'Bearer ' + token, Accept: 'application/vnd.github+json' },
    payload: body ? JSON.stringify(body) : undefined
  });
  const code = res.getResponseCode();
  if (code >= 300 && code !== 404) throw new Error('깃허브 ' + code + ': ' + res.getContentText().slice(0, 300));
  return code === 404 ? null : JSON.parse(res.getContentText() || '{}');
}
function rawFile_(path) {
  const token = PropertiesService.getScriptProperties().getProperty('GITHUB_TOKEN');
  const res = UrlFetchApp.fetch('https://api.github.com/repos/' + REPO + '/contents/' + path + '?ref=' + BRANCH, {
    muteHttpExceptions: true, headers: { Authorization: 'Bearer ' + token, Accept: 'application/vnd.github.raw+json' }
  });
  return res.getResponseCode() === 200 ? res.getContentText('UTF-8') : '';
}
// 여러 파일을 커밋 하나로 올림
function commit_(files, message) {
  const ref = gh_('get', '/git/ref/heads/' + BRANCH);
  const head = ref.object.sha;
  const base = gh_('get', '/git/commits/' + head).tree.sha;
  const tree = files.map(f => ({ path: f.path, mode: '100644', type: 'blob', sha: gh_('post', '/git/blobs', { content: f.b64, encoding: 'base64' }).sha }));
  const t = gh_('post', '/git/trees', { base_tree: base, tree: tree });
  const c = gh_('post', '/git/commits', { message: message, tree: t.sha, parents: [head] });
  gh_('patch', '/git/refs/heads/' + BRANCH, { sha: c.sha });
}
function toast_(m) { try { SpreadsheetApp.getActiveSpreadsheet().toast(m, '📚 서고', 8); } catch (e) { Logger.log(m); } }

/* ---------- 3. 비공개 세션 로그·즐겨찾기·대표 이미지 (웹 앱) ----------
 * 배포: 배포 → 웹 앱, 실행: 나, 액세스: 모든 사용자. 주소는 사이트 LOG_URL. (GitHub Actions '서고 스크립트 배포'가 새 버전으로 바꿔 줌)
 * 비밀번호: 스크립트 속성 LOG_PASSWORD. 비밀번호는 로그인 때 한 번만 POST 본문으로 받고, 그 뒤로는 만료되는 표(토큰)만 씀.
 *  - GET  ?op=covers                      대표 이미지 목록 (누구나)
 *  - POST {op:'login', pw}                → {ok, token, exp}  (10분에 10번 틀리면 15분 잠금)
 *  - POST {op:'sessions'|'fav'|'favset'|'coverset'|'pickset'|'logout', token, ...}
 * 세션 로그에는 친구 닉네임이 있어 깃허브에는 안 올림.
 *
 * 프레이피스 서고(praypeace.github.io)용 — 권한 두 가지:
 *  - 스크립트 속성 ADMIN_PASSWORD 가 있으면: 그 비밀번호 = 관리자(쓰기), LOG_PASSWORD = 친구(읽기만).
 *  - ADMIN_PASSWORD 가 없으면 지금처럼 LOG_PASSWORD 하나가 관리자.
 *  - GET  ?op=pa_pub                      승인·공개된 요약/결말, 확정한 회차 상태, 승인한 추억 (누구나)
 *  - POST {op:'whoami'}                   → {role, exp}
 *  - POST {op:'pa_view'}                  친구 범위까지 보이는 결말 (로그인한 누구나)
 *  - POST {op:'pa_get'} / {op:'pa_set', rv}   작업함 검토 기록 + 비공개 원본 (관리자)
 * 비공개 원본은 드라이브의 'praypeace-archives-private.json'(내 것 중 가장 최근 것, 캐시 10분)에서 읽음. 깃허브에는 없음.
 */
const TOKEN_DAYS = 14;
const ADMIN_TOKEN_HOURS = 12;   // 관리자 표는 짧게 (12-02): 친구 14일, 관리자 12시간
function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function doGet(e) {
  const P = PropertiesService.getScriptProperties();
  if (e && e.parameter && e.parameter.op === 'pa_pub') return json_(paOut_(P, ''));
  if (e && e.parameter && e.parameter.op === 'covers') return json_({ ok: true, cover: JSON.parse(P.getProperty('COVER') || '{}'), picks: JSON.parse(P.getProperty('PICKS') || '[]') });
  return json_({ ok: false, error: 'old' });   // 비밀번호를 주소에 싣는 옛 방식은 막음
}
function tokens_(P) {
  const now = Date.now(), m = JSON.parse(P.getProperty('TOKENS') || '{}');
  Object.keys(m).forEach(k => { if (texp_(m[k]) < now) delete m[k]; });
  return m;
}
function texp_(v) { return typeof v === 'number' ? v : (v && v.e) || 0; }
function trole_(v) { return (v && typeof v === 'object' && v.r) || 'friend'; }   // 역할이 없는 옛 토큰(숫자)은 친구로만 (12-02: 관리자로 올라가던 구멍 막음)
/* 큰 글은 스크립트 속성 한 칸(9KB)에 안 들어가서 나눠 담음.
 * 한도는 글자 수가 아니라 UTF-8 바이트라서(한글 한 글자 = 3바이트) 바이트로 세서 자른다 (12-02, 예전엔 한글 8,000자 = 24KB로 넘쳤음) */
function u8len_(s) { let n = 0; for (const ch of String(s)) { const c = ch.codePointAt(0); n += c < 0x80 ? 1 : c < 0x800 ? 2 : c < 0x10000 ? 3 : 4; } return n; }
function chunkBytes_(s, max) {
  const out = []; let cur = '', n = 0;
  for (const ch of String(s)) { const b = u8len_(ch); if (n + b > max && cur) { out.push(cur); cur = ''; n = 0; } cur += ch; n += b; }
  out.push(cur); return out;
}
function putBig_(P, k, s) {
  const parts = chunkBytes_(s, 8000), n = parts.length, o = {};
  for (let i = 0; i < n; i++) o[k + '_' + i] = parts[i];
  o[k + '_N'] = String(n);
  const old = +(P.getProperty(k + '_N') || 0);
  P.setProperties(o);
  for (let i = n; i < old; i++) P.deleteProperty(k + '_' + i);
}
function getBig_(P, k, d) {
  const n = +(P.getProperty(k + '_N') || 0);
  if (!n) return d;
  let s = ''; for (let i = 0; i < n; i++) s += P.getProperty(k + '_' + i) || '';
  try { return JSON.parse(s); } catch (x) { return d; }
}
/* 캐시 한 칸은 100KB(바이트)까지라 큰 글은 나눠 담는다 (12-02: 예전엔 9만 자 넘으면 아예 안 담아서, 비공개 원본을 요청마다 드라이브에서 다시 읽었음) */
function cPut_(C, k, s, ttl) {
  const parts = chunkBytes_(s, 90000), o = {};
  if (parts.length > 20) return false;
  parts.forEach((x, i) => { o[k + '#' + i] = x; }); o[k + '#n'] = String(parts.length);
  try { C.putAll(o, ttl); return true; } catch (e) { return false; }
}
function cGet_(C, k) {
  const n = +(C.get(k + '#n') || 0); if (!n) return null;
  const keys = []; for (let i = 0; i < n; i++) keys.push(k + '#' + i);
  const got = C.getAll(keys); let s = '';
  for (const kk of keys) { if (got[kk] == null) return null; s += got[kk]; }
  return s;
}
function cDel_(C, ks) { const all = []; ks.forEach(k => { all.push(k + '#n'); for (let i = 0; i < 20; i++) all.push(k + '#' + i); }); C.removeAll(all); }
// 같은 이름의 드라이브 파일 중 '내(스크립트 주인) 것'에서 가장 최근 것. 남이 공유해 준 옛 사본(예: 예전 보조 계정 것)은 건너뜀.
// Claude의 드라이브 연결은 남이 만든 파일 내용을 덮어쓸 수 없어서, 고칠 때마다 새 파일로 올리고 옛것은 휴지통에 넣는다 → 그래서 이름으로 가장 최근 것을 쓴다 (12-02).
// 결과는 캐시(10분)에 담기므로 드라이브 검색은 10분에 한 번 정도.
function newestMine_(name) {
  let me = ''; try { me = Session.getEffectiveUser().getEmail(); } catch (e) {}
  const it = DriveApp.getFilesByName(name); let best = null;
  while (it.hasNext()) {
    const f = it.next();
    try { if (me && f.getOwner() && f.getOwner().getEmail() !== me) continue; } catch (e) {}
    if (!best || f.getLastUpdated() > best.getLastUpdated()) best = f;
  }
  return best;
}
// 비공개 원본 묶음(서버용): 속성 PRIV_FILE_ID가 있으면 그 파일, 없으면 이름으로 내 것 중 가장 최근 것
function privFile_() {
  const id = PropertiesService.getScriptProperties().getProperty('PRIV_FILE_ID');
  try { if (id) return DriveApp.getFileById(id); } catch (e) { Logger.log('priv id: ' + e); }
  return newestMine_('praypeace-archives-private.json');
}
function paPriv_() {
  const C = CacheService.getScriptCache(), c = cGet_(C, 'pa_priv');
  if (c) return withTrpgMem_(JSON.parse(c));
  const f = privFile_();
  let o = { sessions: {}, playthroughs: {} };
  try { if (f) o = JSON.parse(f.getBlob().getDataAsString('UTF-8')); } catch (e) { Logger.log('priv: ' + e); }
  cPut_(C, 'pa_priv', JSON.stringify(o), 600);
  return withTrpgMem_(o);
}
// 방문객·친구에게 주는 답(pa_pub·pa_view)은 통째로 5분 담아 둔다. 작업함 저장·방 세션 받기 때 비움
function paOut_(P, role) {
  const C = CacheService.getScriptCache(), k = 'pa_out_' + (role || 'pub'), c = cGet_(C, k);
  if (c) return JSON.parse(c);
  const o = Object.assign({ ok: true }, paPub_(P, role));
  cPut_(C, k, JSON.stringify(o), 300);
  return o;
}
function paOutClear_() { try { cDel_(CacheService.getScriptCache(), ['pa_out_pub', 'pa_out_friend', 'pa_out_admin']); } catch (e) {} }
/* 방문객에게 보일 것만: 승인한 요약(pub), 승인+공개 결말, 대장이 확정한 회차 */
function paPub_(P, role) {
  const rv = getBig_(P, 'PA_RV', {}), pv = paPriv_(), o = { sum: {}, end: {}, pt: {}, rev: {}, sc: {}, rate: {}, mem: {}, trpgsc: {} };
  Object.keys(rv).forEach(k => {
    const r = rv[k] || {}, id = k.slice(k.indexOf(':') + 1);
    if (k.indexOf('sum:') === 0 && r.pub) o.sum[id] = r.pub;
    if (k.indexOf('end:') === 0 && r.st === 'ok' && (r.vis === '공개' || (role && r.vis === '친구'))) {
      const e = ((pv.sessions || {})[id] || {}).ending; if (e && e.text) o.end[id] = e.text;
    }
    if (k.indexOf('rev:') === 0 && r.text && (r.vis === '공개' || (role && r.vis === '친구'))) o.rev[id] = { text: r.text, vis: r.vis };   // 대장 후기
    if (k.indexOf('sc:') === 0) o.sc[id] = { owned: !!r.owned, wish: !!r.wish, prep: !!r.prep };   // 개변 메모(memo)는 빼고
    if (k.indexOf('rate:') === 0 && (r.work || r.play)) o.rate[id] = { work: +r.work || 0, play: +r.play || 0 };
    if (k.indexOf('mem:') === 0 && r.st === 'ok') {   // 추억 후보: 친구가 나오는 장면은 로그인한 사람에게만
      const m = (pv.memories || {})[id];
      if (m && (role ? (r.vis === '공개' || r.vis === '친구') : (r.vis === '공개' && !m.friends)))
        o.mem[id] = { sessionId: m.sessionId, kind: m.kind, who: m.who || '', text: r.text || m.text, pinned: !!m.pinned, title: m.title || '' };
    }
    if (k.indexOf('pt:') === 0 && r.status) o.pt[id] = { status: r.status, endedAt: r.endedAt || null };
    if (k.indexOf('trpgsc:') === 0 && r.st === 'ok') o.trpgsc[id] = String(r.sc || '');   // TRPG Archive 방 ↔ 시나리오 연결 (관리자가 확인한 것만)
  });
  // 원본에서 한꺼번에 승인한 것(대장이 채팅으로 승인): 작업함 기록이 없을 때만
  const see = v => v === '공개' || (role && v === '친구');
  Object.keys(pv.sessions || {}).forEach(id => {
    const e = pv.sessions[id].ending;
    if (e && e.text && e.status === 'approved' && !rv['end:' + id] && see(e.vis)) o.end[id] = e.text;
  });
  Object.keys(pv.memories || {}).forEach(id => {
    const m = pv.memories[id];
    if (m.status === 'approved' && !rv['mem:' + id] && see(m.vis) && (role || !m.friends))
      o.mem[id] = { sessionId: m.sessionId, kind: m.kind, who: m.who || '', text: m.text, pinned: !!m.pinned, title: m.title || '' };
  });
  try { o.trpg = trpgSessions_(role); } catch (e) { Logger.log('trpg_ss: ' + e); o.trpg = []; }
  return o;
}
function sha_(t) { return Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, t, Utilities.Charset.UTF_8)); }
function doPost(e) {
  let q = {};
  try { q = JSON.parse((e && e.postData && e.postData.contents) || '{}'); } catch (x) { return json_({ ok: false }); }
  const P = PropertiesService.getScriptProperties(), C = CacheService.getScriptCache();
  const lock = LockService.getScriptLock(); lock.waitLock(10000); LOCK_HELD_ = true;
  try {
    if (q.op === 'trpg_ping' || q.op === 'trpg_in') {     // TRPG 아카이브 방이 보냄: 연결 코드의 열쇠로 확인
      if (C.get('locked')) return json_({ ok: false, error: 'locked' });
      const want = P.getProperty('TRPG_KEY');
      if (!want || String(q.key || '') !== want) {
        const n = +(C.get('fails') || 0) + 1; C.put('fails', String(n), 600);
        if (n >= 10) { C.put('locked', '1', 900); C.remove('fails'); }
        return json_({ ok: false, error: 'key' });
      }
      return json_(q.op === 'trpg_ping' ? { ok: true } : trpgIn_(q));
    }
    if (q.op === 'login') {
      if (C.get('locked')) return json_({ ok: false, error: 'locked' });
      const want = P.getProperty('LOG_PASSWORD'), adm = P.getProperty('ADMIN_PASSWORD'), pw = String(q.pw || '');
      // 관리자 비밀번호(ADMIN_PASSWORD)가 없으면 관리자 표는 아예 안 줌: 친구 비밀번호는 언제나 친구까지만 (12-02 검수)
      const role = adm && pw === adm ? 'admin' : (want && pw === want && pw !== adm ? 'friend' : '');
      if (!role) {
        Utilities.sleep(800);
        const n = +(C.get('fails') || 0) + 1; C.put('fails', String(n), 600);
        if (n >= 10) { C.put('locked', '1', 900); C.remove('fails'); }
        return json_({ ok: false });
      }
      C.remove('fails');
      const tok = Utilities.getUuid() + Utilities.getUuid().slice(0, 8), exp = Date.now() + (role === 'admin' ? ADMIN_TOKEN_HOURS * 36e5 : TOKEN_DAYS * 864e5);
      const m = tokens_(P); m[sha_(tok)] = { e: exp, r: role };
      const keys = Object.keys(m).sort((a, b) => texp_(m[b]) - texp_(m[a])).slice(0, 20), mm = {}; keys.forEach(k => mm[k] = m[k]);
      P.setProperty('TOKENS', JSON.stringify(mm));
      return json_({ ok: true, token: tok, exp: exp, role: role });
    }
    const m = tokens_(P), th = sha_(String(q.token || ''));
    if (!q.token || !m[th]) return json_({ ok: false, error: 'auth' });
    if (q.op === 'logout') { delete m[th]; P.setProperty('TOKENS', JSON.stringify(m)); return json_({ ok: true }); }
    const role = trole_(m[th]);
    if (q.op === 'whoami') return json_({ ok: true, role: role, exp: texp_(m[th]) });
    if (q.op === 'pa_view') return json_(paOut_(P, role));
    if (q.op === 'sessions') return sessions_(m[th]);
    if (q.op === 'fav') return json_({ ok: true, fav: JSON.parse(P.getProperty('FAV') || '[]') });
    if (role !== 'admin') return json_({ ok: false, error: 'role' });   // 아래는 쓰기: 관리자만
    if (q.op === 'trpg_key') return json_({ ok: true, key: P.getProperty('TRPG_KEY') || '' });   // 지금 쓰는 연결 열쇠 보기 (관리자만, 새로 만들지 않음)
    if (q.op === 'trpg_link') {   // TRPG 아카이브 연결 코드의 열쇠를 새로 만든다 (예전 열쇠는 못 씀)
      const key = (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '');
      P.setProperty('TRPG_KEY', key); return json_({ ok: true, key: key });
    }
    if (q.op === 'pa_get') { let tr = []; try { tr = trpgSessions_('admin'); } catch (e) { Logger.log('trpg_ss: ' + e); } return json_({ ok: true, rv: getBig_(P, 'PA_RV', {}), v: +(P.getProperty('PA_RV_V') || 0), priv: paPriv_(), trpg: tr }); }
    if (q.op === 'pa_set') {   // 작업함 저장. base(받아 간 판 번호)가 지금 판과 다르면 덮지 않고 지금 것을 돌려줌 → 화면이 합쳐서 다시 보냄 (두 탭·두 기기 충돌 방지, 12-02)
      const rv = q.rv && typeof q.rv === 'object' ? q.rv : null, s = rv ? JSON.stringify(rv) : '';
      if (!rv || u8len_(s) > 400000) return json_({ ok: false, error: 'big' });   // 스크립트 속성 전체 한도(500KB) 안에서
      const cur = +(P.getProperty('PA_RV_V') || 0);
      if (q.base == null || q.base === '' || +q.base !== cur) return json_({ ok: false, error: 'stale', rv: getBig_(P, 'PA_RV', {}), v: cur });
      putBig_(P, 'PA_RV', s); P.setProperty('PA_RV_V', String(cur + 1)); paOutClear_(); return json_({ ok: true, n: Object.keys(rv).length, v: cur + 1 });
    }
    if (q.op === 'fav') return json_({ ok: true, fav: JSON.parse(P.getProperty('FAV') || '[]') });
    if (q.op === 'favset') {
      const ids = (Array.isArray(q.ids) ? q.ids : []).map(x => String(x).trim()).filter(x => /^[a-z]+-\d{3}$/.test(x)).slice(0, 500);
      P.setProperty('FAV', JSON.stringify(ids)); return json_({ ok: true, fav: ids });
    }
    if (q.op === 'pickset') {   // 서고지기의 추천 (첫 화면 전시, 최대 6명)
      const ids = (Array.isArray(q.ids) ? q.ids : []).map(x => String(x).trim()).filter(x => /^[a-z]+-\d{3}$/.test(x)).slice(0, 6);
      P.setProperty('PICKS', JSON.stringify(ids)); return json_({ ok: true, picks: ids });
    }
    if (q.op === 'coverset') {   // 대표 이미지 바꾸기 (src 빈 값이면 원래대로)
      const id = String(q.id || ''), src = String(q.src || ''), c = JSON.parse(P.getProperty('COVER') || '{}');
      if (!/^[a-z]+-\d{3}$/.test(id) || (src && !/^img\/(album\/[a-z]+-\d{3}\/\d+|[a-z]+-\d{3})\.webp$/.test(src))) return json_({ ok: false });
      if (src) c[id] = src; else delete c[id];
      P.setProperty('COVER', JSON.stringify(c)); return json_({ ok: true, cover: c });
    }
    return json_({ ok: false });
  } finally { LOCK_HELD_ = false; lock.releaseLock(); }
}
// 한 실행 안에서 스크립트 잠금을 두 번 잡지 않게: doPost가 이미 잡았으면 안쪽(trpgIn_·trpgNumberAll_)은 그대로 씀 (12-02 검수)
let LOCK_HELD_ = false;
// 로그인한 사람에게 내주는 세션로그 칸 (허용 목록: 나중에 시트에 칸이 늘어도 저절로 나가지 않음, 12-02 검수)
const SESSION_COLS_ = ['번호', '시나리오', '룰', 'KP', 'PL', '대장PC', '날짜', '녹화', '영상', '파일', '링크', '회차'];
function sessions_(tv) {
  const v = SpreadsheetApp.openById(LOG_ID).getSheetByName('세션로그').getDataRange().getDisplayValues();
  const h = v[0].filter(k => SESSION_COLS_.indexOf(k) >= 0);
  return json_({ ok: true, exp: texp_(tv), sessions: v.slice(1).filter(r => r.join('')).map(r => Object.fromEntries(h.map(k => [k, r[v[0].indexOf(k)]]))) });
}

/* 구글 드라이브 '세션 기록' 폴더에 한글 파일을 올려 두면, 파일 이름으로 찾아 '링크' 칸을 채움 (메뉴에서 실행) */
function linkSessionFiles() {
  const it = DriveApp.getFoldersByName('세션 기록');
  if (!it.hasNext()) { toast_("드라이브에 '세션 기록' 폴더가 없어요."); return; }
  const map = {};
  const walk = f => { const fi = f.getFiles(); while (fi.hasNext()) { const x = fi.next(); map[x.getName()] = x.getUrl(); } const fo = f.getFolders(); while (fo.hasNext()) walk(fo.next()); };
  walk(it.next());
  const sh = SpreadsheetApp.openById(LOG_ID).getSheetByName('세션로그');
  const v = sh.getDataRange().getValues(), h = v[0], fi = h.indexOf('파일'), li = h.indexOf('링크');
  let n = 0;
  for (let r = 1; r < v.length; r++) { const u = map[v[r][fi]]; if (u && v[r][li] !== u) { sh.getRange(r + 1, li + 1).setValue(u); n++; } }
  toast_('한글 파일 링크 ' + n + '개를 채웠어요.');
}

/* ---------- 4. 새 회의록 한글 파일 → 세션 로그 자동 쓰기 ----------
 * 드라이브 '세션 기록' 폴더(하위 폴더 포함)에서, 세션로그 '파일' 칸에 아직 없는 한글 파일을 찾아 한 줄씩 덧붙임.
 * .hwpx 는 안의 글을 읽어 제목·KP·PL·내 캐릭터를 뽑고, .hwp(옛 형식)는 파일 이름만으로 적음.
 * 내 캐릭터는 본문 앞부분에서 '프레이피스(이름)'·'이름(프레이피스)'·'이름(나)'를 찾고, 없으면 모음집 탭 이름과 맞춰 '(추정)'을 붙임.
 * 기존 줄은 건드리지 않음. 매일 7시(자동 켜기 시) 또는 메뉴에서 실행.
 */
function autoSessionLog() {
  const it = DriveApp.getFoldersByName('세션 기록');
  if (!it.hasNext()) { toast_("드라이브에 '세션 기록' 폴더가 없어요."); return; }
  const files = [];
  const walk = f => { const fi = f.getFiles(); while (fi.hasNext()) { const x = fi.next(); if (/\.hwpx?$/i.test(x.getName())) files.push(x); } const fo = f.getFolders(); while (fo.hasNext()) walk(fo.next()); };
  walk(it.next());

  const sh = SpreadsheetApp.openById(LOG_ID).getSheetByName('세션로그');
  const v = sh.getDataRange().getValues(), h = v[0];
  const col = k => h.indexOf(k);
  const have = new Set(v.slice(1).map(r => String(r[col('파일')] || '').trim()).filter(Boolean));
  const linked = new Set(v.slice(1).map(r => String(r[col('링크')] || '')).filter(Boolean));
  const trpgRow = {};   // TRPG 아카이브가 바로 보낸 줄: 같은 제목의 한글 파일이 오면 새 줄 대신 그 줄에 링크만
  v.forEach((r, i) => { if (i && /^TRPG:/.test(String(r[col('파일')])) && !r[col('링크')]) trpgRow[String(r[col('시나리오')]).trim()] = i; });
  const tabs = SpreadsheetApp.getActiveSpreadsheet().getSheets().map(s => s.getName().trim()).filter(n => n.length >= 2);
  const ME = /(프레이피스|PrayPeace|\bPP\b)/i;

  const add = [];
  files.sort((a, b) => a.getDateCreated() - b.getDateCreated()).forEach(f => {
    const name = f.getName();
    if (have.has(name) || linked.has(f.getUrl())) return;
    have.add(name);
    let lines = [];
    if (/\.hwpx$/i.test(name)) { try { lines = hwpxLines_(f.getBlob()); } catch (e) { Logger.log(name + ': ' + e); } }
    const base = name.replace(/\.hwpx?$/i, '');
    const num = (base.match(/^(\d+)\s*[.\s]/) || [])[1] || '';
    const title = (lines[0] || base.replace(/^\d+\s*\.?\s*/, '')).trim();
    if (trpgRow[title] != null && col('링크') >= 0) { sh.getRange(trpgRow[title] + 1, col('링크') + 1).setValue(f.getUrl()); delete trpgRow[title]; return; }
    const top = lines.slice(0, 10);
    const roleLine = top.find(l => /(키퍼|KP|GM|마스터)\s*[:;：]|PL\s*[:;：]/i.test(l)) || '';
    const kp = ((roleLine.match(/(?:키퍼|KP|GM|마스터)\s*[:;：]\s*([^/|]+)/i) || [])[1] || '').trim();
    const pls = ((roleLine.match(/(?:PL|PC)\s*[:;：]\s*(.+)$/i) || [])[1] || '')
      .split(/[,，、]/).map(x => x.trim()).filter(x => x && !ME.test(x)).join(',');
    add.push(rowFor_(h, {
      번호: num, 시나리오: title, 룰: ruleOf_(base + ' ' + title), KP: kp, PL: pls,
      대장PC: myPc_(top, tabs, ME),
      날짜: Utilities.formatDate(f.getLastUpdated(), 'Asia/Seoul', 'yyyy-MM-dd') + ' (파일)',
      파일: name, 링크: f.getUrl(), 머리말: lines.slice(0, 8).join(' / ').slice(0, 400)
    }));
  });
  if (add.length) sh.getRange(sh.getLastRow() + 1, 1, add.length, h.length).setValues(add);
  linkSessionFiles();
  toast_('새 세션 ' + add.length + '개를 세션 로그에 적었어요.');
}

function hwpxLines_(blob) {
  const parts = Utilities.unzip(blob.setContentType('application/zip'))
    .filter(b => /^Contents\/section\d+\.xml$/.test(b.getName()))
    .sort((a, b) => a.getName().localeCompare(b.getName(), 'en', { numeric: true }));
  const out = [];
  parts.forEach(b => {
    const x = b.getDataAsString('UTF-8');
    (x.match(/<hp:p\b[\s\S]*?<\/hp:p>/g) || []).forEach(p => {
      const t = (p.match(/<hp:t\b[^>]*>[\s\S]*?<\/hp:t>/g) || []).map(s => s.replace(/<[^>]+>/g, '')).join('')
        .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&amp;/g, '&').trim();
      if (t) out.push(t);
    });
  });
  return out;
}

function ruleOf_(t) {
  const R = [[/1시간\s*히어로/, '1시간히어로'], [/탐공사/, '탐공사'], [/무협/, '무협'], [/트라이앵글|\bTA\b/i, 'TA'], [/CoC|크툴루/i, 'CoC'], [/\bUW\b|언월|언리미티드/i, 'UW'], [/에모크로아/, '에모크로아'], [/시노비가미|\bSG\b/i, 'SG'],
    [/저녁노을/, '저녁노을'], [/아곤/, '아곤'], [/던전\s*월드/, '던전월드'], [/둘이서\s*수사/, '둘수사'],
    [/너냐/, '너냐'], [/인세인/, '인세인'], [/델타\s*그린/, '델타그린']];
  const m = R.find(([re]) => re.test(t));
  return m ? m[1] : '기타';
}

function myPc_(top, tabs, ME) {
  const txt = top.join('\n');
  let m = txt.match(/(?:프레이피스|PrayPeace|PP)\s*\(([^)]+)\)/i);          // 프레이피스(이름)
  if (m) return m[1].trim();
  m = txt.match(/([^\s,/()]+(?: [^\s,/()]+)?) *\((?:프레이피스|PrayPeace|PP|나)\)/i);   // 이름(프레이피스) / 이름(나)
  if (m) return m[1].trim();
  const hit = tabs.filter(n => txt.includes(n));
  return hit.length ? hit[0] + ' (추정)' : '';
}

function rowFor_(h, o) { return h.map(k => (o[k] === undefined ? '' : o[k])); }
// 세션 통산 번호: 세션로그 '번호' 칸의 가장 큰 숫자 + 1 (12-02: TRPG Archive에서 온 세션도 옛 기록에 이어 번호를 받음)
function nextNo_(v, ni) { let m = 0; for (let r = 1; r < v.length; r++) { const n = String(v[r][ni]).trim(); if (/^\d+$/.test(n)) m = Math.max(m, +n); } return m + 1; }
function trpgPart_(room, sess) { room = String(room || '').trim(); sess = String(sess || '').trim(); return sess ? (room ? room + ' ' : '') + sess + '회차' : ''; }
// 세션로그 머리글에 '회차' 칸이 없으면 '파일' 칸 앞에… 끼우면 대장이 쓰던 칸이 밀리므로, 맨 끝에 붙인다
function logHeads_(sh) {
  const h = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(String);
  if (h.indexOf('회차') < 0) { h.push('회차'); sh.getRange(1, h.length).setValue('회차'); }
  return h;
}
// 예전에 번호 없이 들어온 방 세션(파일 칸 TRPG:…)에 통산 번호·회차를 채움 (날짜 → 방 → 회차 순). 서고가 TRPG 목록을 읽을 때 한 번 돌고, 채울 게 없으면 바로 끝
function trpgNumberAll_() {
  const ss = SpreadsheetApp.openById(LOG_ID), sh = ss.getSheetByName('세션로그'), t = ss.getSheetByName('아카이브기록');
  if (!sh) return 0;
  let v = sh.getDataRange().getValues(); const h0 = v[0].map(String), fi0 = h0.indexOf('파일'), ni0 = h0.indexOf('번호');
  if (fi0 < 0 || ni0 < 0 || !v.slice(1).some(r => /^TRPG:/.test(String(r[fi0])) && !/^\d+$/.test(String(r[ni0]).trim()))) return 0;
  const own_ = !LOCK_HELD_, lock = own_ ? LockService.getScriptLock() : null; if (own_) { lock.waitLock(20000); LOCK_HELD_ = true; }
  try {
    const h = logHeads_(sh); v = sh.getDataRange().getValues();
    const fi = h.indexOf('파일'), ni = h.indexOf('번호'), ci = h.indexOf('회차'), di = h.indexOf('날짜');
    const info = {}; if (t) t.getDataRange().getValues().slice(1).forEach(r => { info[String(r[0])] = { room: String(r[2] || ''), sess: String(r[3] || '') }; });
    const todo = [];
    for (let r = 1; r < v.length; r++) { const f = String(v[r][fi]); if (/^TRPG:/.test(f) && !/^\d+$/.test(String(v[r][ni]).trim())) todo.push(r); }
    const key = r => { const id = String(v[r][fi]).slice(5), x = info[id] || {}; return [String(v[r][di] || '').slice(0, 10), id.split('#')[0], ('00000' + (x.sess || id.split('#')[1])).slice(-5)].join('|'); };
    todo.sort((a, b) => (key(a) < key(b) ? -1 : key(a) > key(b) ? 1 : 0));
    todo.forEach(r => {
      v[r][ni] = nextNo_(v, ni);
      const id = String(v[r][fi]).slice(5), x = info[id] || {};
      if (ci >= 0 && !String(v[r][ci] || '').trim()) v[r][ci] = trpgPart_(x.room, x.sess || id.split('#')[1]);
      sh.getRange(r + 1, 1, 1, h.length).setValues([v[r].concat(Array(Math.max(0, h.length - v[r].length)).fill('')).slice(0, h.length)]);
    });
    return todo.length;
  } finally { if (own_) { LOCK_HELD_ = false; lock.releaseLock(); } }
}

/* ---------- 5. TRPG 아카이브에서 바로 받기 ----------
 * 방에서 세션 기록(내 스타일)을 만들면 방 서버가 op:'trpg_in'으로 보냄 (열쇠 = 작업함 점검 화면에서 만든 연결 코드).
 *  - 세션로그: 파일 칸 'TRPG:<방>#<세션>' 줄을 새로 쓰거나 고침 (같은 세션을 다시 보내면 그 줄만 고침)
 *  - '아카이브기록' 탭: 한 줄 요약·결말·후일담·명대사·본문. 결말은 여기에만 있고 어디에도 공개하지 않음 (기본 비공개)
 *  - 명대사: AI가 고르고 방 서버가 실제 대사와 대조한 것. 추억관에 바로 걸림, 로그인한 사람만 (친구 닉네임이 나오므로)
 */
const TRPG_COLS = ['ID', '받은 때', '방', '세션', '제목', '날짜', '한 줄', '결말', '후일담', '명대사', '열쇠 단서', '본문'];
function trpgSheet_() {
  const ss = SpreadsheetApp.openById(LOG_ID);
  let sh = ss.getSheetByName('아카이브기록');
  if (!sh) { sh = ss.insertSheet('아카이브기록'); sh.getRange(1, 1, 1, TRPG_COLS.length).setValues([TRPG_COLS]); sh.setFrozenRows(1); }
  return sh;
}
function trpgIn_(q) {
  const str = (v, n) => String(v == null ? '' : v).replace(/\r/g, '').slice(0, n);
  const id = str(q.id, 40);
  if (!/^r[a-z0-9]{4,12}#\d{1,5}$/.test(id)) return { ok: false, error: 'id' };
  const title = str(q.title, 120).trim() || '제목 없음';
  const ME = /(프레이피스|PrayPeace|\bPP\b)/i;
  const pl = (Array.isArray(q.pl) ? q.pl : []).map(x => str(x, 40).trim()).filter(x => x && !ME.test(x)).slice(0, 12);
  const play = q.play && typeof q.play === 'object' ? q.play : null;
  const date = str(q.date, 10) + (play && play.start ? ' ' + str(play.start, 5) + '~' + str(play.end, 5) : '');
  const quotes = (Array.isArray(q.quotes) ? q.quotes : []).slice(0, 3).map(x => ({ who: str(x && x.who, 40), text: str(x && x.text, 200) })).filter(x => x.text);
  const file = 'TRPG:' + id;
  // 1) 세션로그 한 줄
  const sh = SpreadsheetApp.openById(LOG_ID).getSheetByName('세션로그');
  const own_ = !LOCK_HELD_, lock = own_ ? LockService.getScriptLock() : null; if (own_) { lock.waitLock(20000); LOCK_HELD_ = true; }   // 통산 번호가 겹치지 않게
  let at = -1;
  try {
  const h = logHeads_(sh), v = sh.getDataRange().getValues(), fi = h.indexOf('파일'), ni = h.indexOf('번호');
  const row = {
    시나리오: title, 룰: ruleOf_(title + ' ' + str(q.rule, 40)), KP: str(q.kp, 40), PL: pl.join(','), 대장PC: str(q.myPc, 60),
    날짜: date, 파일: file, 회차: trpgPart_(q.room, q.sess), 머리말: ('TRPG Archive · ' + str(q.room, 40) + ' 세션 ' + str(q.sess, 5) + ' · ' + str(q.one, 200)).slice(0, 400)
  };
  for (let r = 1; r < v.length; r++) if (String(v[r][fi]) === file) { at = r; break; }
  if (at > 0) {   // 고치기: 비어 있지 않은 값만 덮고, 대장이 손댄 번호·링크·영상 칸은 그대로 (번호가 비어 있으면 다음 통산 번호)
    const cur = v[at].slice();
    h.forEach((k, i) => { if (row[k] !== undefined && row[k] !== '') cur[i] = row[k]; });
    if (ni >= 0 && !/^\d+$/.test(String(v[at][ni]).trim())) cur[ni] = nextNo_(v, ni);
    sh.getRange(at + 1, 1, 1, h.length).setValues([cur]);
  } else { row.번호 = ni >= 0 ? nextNo_(v, ni) : ''; sh.appendRow(rowFor_(h, row)); }
  } finally { if (own_) { LOCK_HELD_ = false; lock.releaseLock(); } }
  // 2) 아카이브기록 (비공개)
  const t = trpgSheet_(), tv = t.getDataRange().getValues();
  const rec = [id, Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd HH:mm'), str(q.room, 40), str(q.sess, 5), title, date, str(q.one, 200), str(q.ending, 400),
    JSON.stringify((Array.isArray(q.epilogue) ? q.epilogue : []).slice(0, 20).map(x => str(x, 400))), JSON.stringify(quotes), str(q.keys, 300), str(q.body, 20000)];
  let ta = -1; for (let r = 1; r < tv.length; r++) if (String(tv[r][0]) === id) { ta = r; break; }
  if (ta > 0) t.getRange(ta + 1, 1, 1, rec.length).setValues([rec]); else t.appendRow(rec);
  CacheService.getScriptCache().removeAll(['trpg_mem', 'trpg_ss']); paOutClear_();
  return { ok: true, added: at < 0, row: at > 0 ? at + 1 : sh.getLastRow() };
}
// 추억관에 걸 명대사: 비공개 묶음의 memories에 더해 줌 (승인된 것으로, 로그인한 사람만)
function trpgMems_() {
  const C = CacheService.getScriptCache(), c = C.get('trpg_mem');
  if (c) return JSON.parse(c);
  const out = {};
  const sh = SpreadsheetApp.openById(LOG_ID).getSheetByName('아카이브기록');
  if (sh) sh.getDataRange().getValues().slice(1).forEach(r => {
    let qs = []; try { qs = JSON.parse(r[9] || '[]'); } catch (e) {}
    qs.forEach((x, i) => { out['trpg-' + String(r[0]).replace(/[^a-z0-9]/g, '-') + '-' + i] = { sessionId: 'TRPG:' + r[0], title: String(r[4]) + ' · 세션 ' + r[3], kind: 'quote', who: x.who || '', text: x.text, friends: true, status: 'approved', vis: '친구' }; });
  });
  const s = JSON.stringify(out); if (s.length < 90000) C.put('trpg_mem', s, 600);
  return out;
}
/* 방에서 보낸 세션을 사이트 세션 목록에 붙일 모양으로: 세션로그 TRPG 줄(번호·룰·대장PC·KP·PL) + 아카이브기록(한 줄 요약·날짜)
 * 결말·후일담·본문은 내주지 않음. KP·PL(친구 닉네임)은 로그인한 사람에게만 */
function trpgSessions_(role) {
  const C = CacheService.getScriptCache(), c = C.get('trpg_ss');
  let L = c ? JSON.parse(c) : null;
  if (!L) {
    try { trpgNumberAll_(); } catch (e) { Logger.log('trpg_no: ' + e); }
    L = [];
    const ss = SpreadsheetApp.openById(LOG_ID), lg = ss.getSheetByName('세션로그'), t = ss.getSheetByName('아카이브기록');
    const byFile = {};
    if (lg) { const v = lg.getDataRange().getValues(), h = v[0], col = k => h.indexOf(k);
      v.slice(1).forEach(r => { const f = String(r[col('파일')] || ''); if (/^TRPG:/.test(f)) byFile[f.slice(5)] = { no: r[col('번호')], part: col('회차') >= 0 ? r[col('회차')] : '', rule: r[col('룰')], kp: r[col('KP')], pl: r[col('PL')], pc: r[col('대장PC')] }; }); }
    if (t) t.getDataRange().getValues().slice(1).forEach(r => {
      const id = String(r[0] || ''); if (!/^r[a-z0-9]{4,12}#\d{1,5}$/.test(id)) return;
      const g = byFile[id] || {}, d = String(r[5] || '').match(/\d{4}-\d{2}-\d{2}/);
      L.push({ key: id, room: String(r[2] || ''), sess: +r[3] || 0, title: String(r[4] || ''), date: d ? d[0] : '', one: String(r[6] || ''),
        no: /^\d+$/.test(String(g.no).trim()) ? +String(g.no).trim() : null, part: String(g.part || ''), rule: String(g.rule || ''), pc: String(g.pc || '').replace(/\s*\(추정\)\s*/g, ''), kp: String(g.kp || ''), pl: String(g.pl || ''),
        mine: /^(나|프레이피스|PrayPeace|PP)$/i.test(String(g.kp || '').trim()) ? 'KP' : 'PL' });   // 대장이 키퍼였는지 (방이 KP 칸에 '나'를 보냄)
    });
    const s = JSON.stringify(L); if (s.length < 90000) C.put('trpg_ss', s, 600);
  }
  if (role) return L;
  // 방문객: KP·PL을 비우고, 제목·방 이름·한 줄 요약에 섞인 친구 닉네임도 가린다 (AI 요약은 정적 데이터처럼 CI 검사를 거치지 않으므로)
  const names = trpgNames_(L);
  return L.map(x => Object.assign({}, x, { kp: '', pl: '', title: maskNames_(x.title, names), room: maskNames_(x.room, names), one: maskNames_(x.one, names) }));
}
// 방에서 받은 세션들의 KP·PL 칸에 나온 닉네임 전부 (대장 자신·'나'는 빼고, 한 글자는 너무 많이 가려서 뺌)
function trpgNames_(L) {
  const set = {};
  L.forEach(x => [x.kp].concat(String(x.pl || '').split(/[,，]/)).forEach(n => { n = String(n || '').trim(); if (n.length >= 2 && !/^(나|프레이피스|PrayPeace|PP|KP|PL)$/i.test(n)) set[n] = 1; }));
  return Object.keys(set).sort((a, b) => b.length - a.length);
}
function maskNames_(t, names) {
  let s = String(t || '');
  names.forEach(n => { if (s.indexOf(n) >= 0) s = s.split(n).join('○○'); });
  return s;
}
function withTrpgMem_(o) {
  try { o.memories = Object.assign({}, trpgMems_(), o.memories || {}); } catch (e) { Logger.log('trpg_mem: ' + e); }
  return o;
}
