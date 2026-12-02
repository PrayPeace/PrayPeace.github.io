/* 프레이피스 서고 · 캐릭터 상세 도구: 관련 인물·추모·성장·소개 카드·입장 연출
 * js/archives/ 의 파일들은 index.html에서 번호 순서대로 읽는다 (예전 archives.js 한 파일을 나눈 것, 12-02).
 * 모두 같은 전역 공간을 쓰므로, 앞 파일의 const·let·function을 뒤 파일에서 그대로 쓴다. 읽는 순서를 바꾸지 말 것. */
// ---------- 캐릭터 서고에서 옮긴 것: 관련 인물 · 기억 · 성장 기록 · 소개 카드 · 이전/다음 · 입장 연출 ----------
/* 관련 인물: 같은 세션·시나리오 > 같은 분류 > 같은 직업 > 같은 서가·시대 */
function related(c) {
  const k = x => String(x).replace(/\[[^\]]*\]|CoC|UW|[\s_\-·.,:!?~'"()]/gi, '');
  const mySess = new Set(sessionsOfChar(c.id).map(s => s.scenarioId));
  const mine = new Set([...(c['시나리오'] || []), ...(c['연대기'] || []).map(x => x[1])].map(k).filter(x => x.length > 1));
  const jw = o => new Set(String(o['직업'] || '').match(/[가-힣A-Za-z]{2,}/g) || []),
    my = jw(c);
  return D.characters
    .filter(o => o.id !== c.id)
    .map(o => {
      let v = 0,
        why = '';
      if (
        sessionsOfChar(o.id).some(s => mySess.has(s.scenarioId)) ||
        [...(o['시나리오'] || []), ...(o['연대기'] || []).map(x => x[1])].map(k).some(x => mine.has(x))
      ) {
        v += 10;
        why = '같은 시나리오';
      } else if (c['분류'] && o['분류'] === c['분류']) {
        v += 10;
        why = c['분류'];
      }
      const jj = [...jw(o)].filter(w => my.has(w));
      if (jj.length) {
        v += 4;
        why = why || '같은 직업 · ' + jj[0];
      }
      if (shelfOf(o) === shelfOf(c)) v += 1;
      if (o['시대'] && o['시대'] === c['시대']) v += 1;
      return { o, v, why };
    })
    .filter(x => x.v >= 5)
    .sort((a, b) => b.v - a.v)
    .slice(0, 6);
}
function relHTML(c) {
  const L = related(c);
  return L.length
    ? `<h4>관련 인물</h4><div class="rel">${L.map(({ o, why }) => `<a href="#${o.id}">${o.img ? `<img src="${esc(o.img)}" alt="" loading="lazy">` : `<span class="ini">${esc(o['이름'][0])}</span>`}<span>${esc(o['이름'])}<small>${esc(why)}</small></span></a>`).join('')}</div>`
    : '';
}
/* 추모 기록: 시트·손으로 적은 칸만(지어내지 않음) */
function memHTML(c) {
  if (!isLost(c) && !c['최후']) return '';
  const C = c['연대기'] || [],
    L = C[C.length - 1],
    ss = sessionsOfChar(c.id),
    last = ss.length
      ? ss[ss.length - 1].title + ' (' + dateText(ss[ss.length - 1].date, true) + ')'
      : L
        ? L[1] + (L[2] ? ' (' + L[2] + ')' : '')
        : '';
  const rows = [
    ['최후', c['최후']],
    ['마지막 말', c['마지막말']],
    ['마지막 세션', last],
    ['복귀 가능성', c['복귀']],
    ['추모글', c['추모글']]
  ].filter(x => x[1]);
  return `<div class="box memo-box"><h4>🕯 기억</h4>${rows.length ? `<dl class="kv" style="margin:0">${rows.map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`).join('')}</dl>` : ''}${c['최후'] || c['마지막말'] ? '' : '<p class="locked" style="margin:6px 0 0">최후와 마지막 말은 아직 적혀 있지 않아요.</p>'}</div>`;
}
/* 시트 성장 기록: 자동 반영 때 바뀐 예전 시트(시트이력) */
function histHTML(c) {
  const H = c['시트이력'] || [];
  if (!H.length) return '';
  const num = s => {
    const m = {};
    ['특성치', '기능', '기본'].forEach(k =>
      ((s && s[k]) || []).forEach(([n, v]) => {
        const x = parseFloat(v);
        if (!isNaN(x)) m[n] = x;
      })
    );
    return m;
  };
  const st = [...H.map(h => ({ d: h['날짜'], s: h['시트'] })), { d: '지금', s: c['시트'] }],
    li = [];
  for (let i = 1; i < st.length; i++) {
    const a = num(st[i - 1].s),
      b = num(st[i].s),
      ch = Object.keys(b)
        .filter(k => k in a && a[k] !== b[k])
        .map(k => `<span class="${b[k] > a[k] ? 'up' : 'down'}">${esc(k)} ${a[k]}→${b[k]}</span>`);
    li.push(`<li><b>${esc(st[i - 1].d)} → ${esc(st[i].d)}</b> ${ch.length ? ch.join(', ') : '숫자 변화 없음(글 내용만 바뀜)'}</li>`);
  }
  return `<div class="sheet-sec"><h4>성장 기록</h4><ol class="hist">${li.join('')}</ol></div>`;
}
/* 소개 카드 PNG: 그림 · 이름 · 서가 · 직업 · 한마디 (서고 색) */
async function shareCard(c) {
  const W = 1080,
    H = 600,
    cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const g = cv.getContext('2d');
  g.fillStyle = '#1a1918';
  g.fillRect(0, 0, W, H);
  g.fillStyle = '#22201d';
  g.fillRect(24, 24, W - 48, H - 48);
  g.strokeStyle = '#e2b14a';
  g.lineWidth = 2;
  g.strokeRect(24, 24, W - 48, H - 48);
  if (c.img)
    await new Promise(r => {
      const im = new Image();
      im.onload = () => {
        const w = 380,
          h = H - 48,
          sc = Math.max(w / im.width, h / im.height),
          sw = w / sc,
          sh = h / sc;
        g.drawImage(im, (im.width - sw) / 2, 0, sw, sh, 24, 24, w, h);
        r();
      };
      im.onerror = r;
      im.src = c.img;
    });
  const x = 440;
  try {
    await document.fonts.ready;
  } catch {}
  g.fillStyle = '#e2b14a';
  g.font = '500 22px Georgia,serif';
  g.fillText((RULES[shelfOf(c)] || shelfOf(c)) + ' · ' + c.id, x, 96);
  g.fillStyle = '#efe6d2';
  g.font = '700 60px serif';
  g.fillText(c['이름'], x, 176);
  g.fillStyle = '#a69c8a';
  g.font = '26px sans-serif';
  g.fillText(
    [c['직업'], c['나이'] && c['나이'] + (/\d$/.test(c['나이']) ? '세' : ''), c['시대']].filter(Boolean).join(' · ').slice(0, 34),
    x,
    224
  );
  g.fillText(c['상태'] || '', x, 262);
  const q = c['한마디'] || '';
  if (q) {
    g.fillStyle = '#efe6d2';
    g.font = '700 30px serif';
    let line = '',
      y = 340;
    for (const ch of '“' + q + '”') {
      if (g.measureText(line + ch).width > W - x - 60) {
        g.fillText(line, x, y);
        line = '';
        y += 44;
        if (y > 480) break;
      }
      line += ch;
    }
    g.fillText(line, x, y);
  }
  g.fillStyle = '#a69c8a';
  g.font = '20px Georgia,serif';
  g.fillText('THE PRAYPEACE ARCHIVES · 프레이피스 서고', x, H - 60);
  const a = document.createElement('a');
  a.download = c['이름'] + '_소개카드.png';
  a.href = cv.toDataURL('image/png');
  document.body.appendChild(a);
  a.click();
  a.remove();
}
/* 이전/다음: 지금 캐릭터 목록(서가·필터·정렬) 순서 */
function prevNext(c) {
  const L = charList(),
    i = L.findIndex(x => x.id === c.id);
  if (i < 0) return {};
  return { prev: L[i - 1], next: L[i + 1] };
}
/* 입장 연출: 룰마다 한 번, 천천히, 깜빡임·원 모양 없음. 설정: 처음 한 번(기본) · 매번 · 끄기 */
const ENTER = { CoC1920: 'e-coc1920', CoC현대: 'e-coc', 델타그린: 'e-coc', SG: 'e-sg', 인세인: 'e-insane', UW: 'e-uw' };
let LASTC = '';
function enterClass(c) {
  const again = LASTC === c.id;
  LASTC = c.id;
  if (again) return ''; // 탭만 바꿀 때는 다시 안 함
  const fx = store.get('fx', 'first');
  if (fx === 'off' || still || matchMedia('(prefers-reduced-motion:reduce)').matches) return '';
  if (fx === 'first') {
    const s = store.get('pa-seen', []);
    if (s.includes(c.id)) return '';
    store.set('pa-seen', [...s, c.id].slice(-400));
  }
  return 'enter ' + (ENTER[shelfOf(c)] || '');
}
