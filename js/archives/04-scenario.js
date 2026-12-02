/* 프레이피스 서고 · SCENARIO: 시나리오 서고
 * js/archives/ 의 파일들은 index.html에서 번호 순서대로 읽는다 (예전 archives.js 한 파일을 나눈 것, 12-02).
 * 모두 같은 전역 공간을 쓰므로, 앞 파일의 const·let·function을 뒤 파일에서 그대로 쓴다. 읽는 순서를 바꾸지 말 것. */
// ---------- SCENARIO ----------
// 시나리오 서고: 찾기 · 룰 · 조건 · 정렬. 해 봄·키퍼링·여러 번은 세션에서 자동으로 붙는다.
const RULE_LABEL = {
  CoC: 'CoC',
  UW: '언리미티드 월드',
  '트라이앵글 에이전시': '트라이앵글 에이전시',
  던전월드: '던전 월드',
  조선아곤: '조선 아곤',
  아곤: '아곤',
  에모크로아: '에모크로아',
  저녁노을어스름: '저녁노을 어스름',
  머더미스터리: '머더 미스터리',
  시노비가미: '시노비가미',
  '둘이서 수사': '둘이서 수사',
  인세인: '인세인',
  '너냐?!': '너냐?!',
  DnD: 'D&D',
  아리안로드: '아리안로드',
  카미가카리: '카미가카리',
  피아스코: '피아스코',
  크라임씬: '크라임씬',
  리얼월드: '리얼 월드',
  '1시간히어로': '1시간 히어로',
  탐공사: '탐공사',
  기타: '기타'
};
const ruleLabel = r => RULE_LABEL[r] || r;
let SCS = { rule: '', q: '', on: [], sort: 'recent', ...store.get('pa-scs', {}) };
const saveSCS = () => store.set('pa-scs', SCS);
const scSessions = sc => D.sessions.filter(s => s.scenarioId === sc.id).sort(cmpAsc);
function scenInfo(sc) {
  const ss = scSessions(sc),
    dated = ss.filter(s => s.date && s.date.v);
  const pcs = [...new Set(ss.flatMap(s => (s.pcs || []).filter(p => typeof p === 'string' && chars[p])))];
  return {
    ss,
    n: ss.length,
    pts: new Set(ss.map(s => s.playthroughId)).size,
    first: dated[0]?.date,
    last: dated[dated.length - 1]?.date,
    pcs
  };
}
const SC_TAGS = ['해 봄', '키퍼링', '여러 번 한 판', '여러 세션', '캠페인', '자작', '보유', '하고 싶음', '준비 중'];
function scenTags(sc, I) {
  const t = scenStatus(sc);
  if (I.pts > 1) t.push('여러 번 한 판');
  if (I.n > 1) t.push('여러 세션');
  if (sc.campaignId) t.push('캠페인');
  return t;
}
function scenList() {
  const q = SCS.q.trim().toLowerCase();
  const L = D.scenarios
    .map(sc => ({ sc, I: scenInfo(sc) }))
    .map(x => ({ ...x, tags: scenTags(x.sc, x.I) }))
    .filter(
      ({ sc, I, tags }) =>
        (!SCS.rule || sc.rule === SCS.rule) &&
        SCS.on.every(t => tags.includes(t)) &&
        qHit(
          [
            sc.title,
            ruleLabel(sc.rule),
            sc.era,
            camp[sc.campaignId]?.title,
            ...I.ss.map(s => s.title + ' ' + (s.no ?? '')),
            ...I.pcs.map(p => chars[p]['이름'])
          ].join(' '),
          q
        )
    );
  const dk = d => (d && d.v ? padDate(d.v) : '');
  const cmp = {
    recent: (a, b) => dk(b.I.last).localeCompare(dk(a.I.last)),
    old: (a, b) => (dk(a.I.first) || '9999').localeCompare(dk(b.I.first) || '9999'),
    name: (a, b) => a.sc.title.localeCompare(b.sc.title, 'ko'),
    many: (a, b) => b.I.n - a.I.n || b.I.pts - a.I.pts || dk(b.I.last).localeCompare(dk(a.I.last))
  }[SCS.sort];
  return L.sort(cmp);
}
function scenariosView() {
  const rules = [...new Set(D.scenarios.map(s => s.rule))].sort(
    (a, b) => D.scenarios.filter(s => s.rule === b).length - D.scenarios.filter(s => s.rule === a).length
  );
  const again = D.scenarios.filter(sc => scenInfo(sc).pts > 1).length;
  return `<div class="pagehead"><h2>SCENARIO<span>시나리오 서고</span></h2><p>모험했던 세계 ${D.scenarios.length}곳 · 룰 ${rules.length}가지 · 두 번 이상 한 시나리오 ${again}개. 해 봄·키퍼링·여러 번은 세션 기록에서 자동으로 붙고, 완주는 대장이 확인한 회차만 세요.</p></div>
<div class="chips"><button class="chip" data-scrule="" aria-pressed="${!SCS.rule}">전체 ${D.scenarios.length}</button>${rules.map(r => `<button class="chip" data-scrule="${esc(r)}" aria-pressed="${SCS.rule === r}">${esc(ruleLabel(r))} ${D.scenarios.filter(s => s.rule === r).length}</button>`).join('')}</div>
<div class="listbar">
  <input class="inp" id="scq" data-scs="q" type="search" value="${esc(SCS.q)}" placeholder="시나리오 · 세션 번호 · 캐릭터 이름" style="flex:1;min-width:180px" aria-label="시나리오 찾기">
  <select class="inp" data-scs="sort" aria-label="정렬" style="width:auto">${[
    ['recent', '최근에 한 순'],
    ['old', '처음 한 순'],
    ['name', '이름 순'],
    ['many', '세션 많은 순']
  ]
    .map(([v, l]) => `<option value="${v}"${SCS.sort === v ? ' selected' : ''}>${l}</option>`)
    .join('')}</select>
</div>
<div class="chips sm" aria-label="조건">${SC_TAGS.map(t => `<button class="chip" data-sctag="${t}" aria-pressed="${SCS.on.includes(t)}">${t}</button>`).join('')}${SCS.on.length ? '<button class="chip" data-sctag="">조건 지우기</button>' : ''}</div>
<div id="sclist"></div>`;
}
function renderScenList() {
  const el = $('#sclist');
  if (!el) return;
  const L = scenList();
  const span = I =>
    !I.first
      ? '일자 미상'
      : I.first === I.last || I.first.v === I.last.v
        ? dateText(I.first, true)
        : `${dateText(I.first, true)} ~ ${dateText(I.last, true)}`;
  el.innerHTML =
    `<p class="locked" style="margin:0 0 8px">${L.length}곳</p>` +
    (L.length
      ? `<div class="cards">${L.map(({ sc, I, tags }) => {
          const pts = playthroughs(sc),
            done = pts.filter(p => p.info.shown === '완주').length;
          return `<a class="scard" href="#${sc.id}"><small class="rl">${esc(ruleLabel(sc.rule))}${sc.era ? ' · ' + esc(sc.era) : ''}${sc.campaignId ? ' · ' + esc(camp[sc.campaignId].title) : ''}</small><b>${esc(sc.title)}</b>
  <small>${span(I)}</small>
  <div>${tags
    .filter(t => t !== '여러 세션')
    .map(t => `<span class="tag ${t === '키퍼링' || t === '자작' || t === '여러 번 한 판' ? 'gold' : ''}">${t}</span>`)
    .join('')}${sc.source === '자작' && sc.sourceSure === false ? '<span class="tag warn">자작 추정</span>' : ''}</div>
  ${
    I.pcs.length
      ? `<div class="mini">${I.pcs
          .slice(0, 4)
          .map(p => {
            const c = chars[p];
            return c.img
              ? `<img src="${esc(c.img)}" alt="${esc(c['이름'])}" title="${esc(c['이름'])}" loading="lazy">`
              : `<span class="ini" title="${esc(c['이름'])}">${esc(c['이름'][0])}</span>`;
          })
          .join('')}<small>${esc(
          I.pcs
            .map(p => chars[p]['이름'])
            .slice(0, 2)
            .join(', ')
        )}${I.pcs.length > 2 ? ' 외 ' + (I.pcs.length - 2) : ''}</small></div>`
      : ''
  }
  <small>${I.pts}회차 · 세션 ${I.n}회${done ? ' · 완주 ' + done : ''}</small></a>`;
        }).join('')}</div>`
      : `<p class="empty">조건에 맞는 시나리오가 없어요.${SCS.on.some(t => t === '보유' || t === '하고 싶음') ? ' 보유·하고 싶음은 아직 아무것도 체크하지 않았어요.' : ''}</p>`);
}
function scenarioDetail(sc) {
  const pts = playthroughs(sc);
  const field = (k, label) =>
    sc[k] ? `<dt>${label}</dt><dd>${esc(sc[k])}</dd>` : isAdmin() ? `<dt>${label}</dt><dd class="locked">비어 있음</dd>` : '';
  return `<div class="detail" style="padding:6px 0 20px"><a href="#scenarios" class="btn back">← 시나리오 서고</a>
<div class="pagehead" style="padding-top:14px"><h2 style="font-family:var(--f-head);font-size:24px">${esc(sc.title)}</h2></div>
<div>${scenStatus(sc)
  .map(t => `<span class="tag gold">${t}</span>`)
  .join(
    ''
  )}<span class="tag">${esc(sc.source)}</span>${sc.sourceSure === false ? '<span class="tag warn">자작인지 확인 필요</span>' : ''}</div>
<dl class="kv"><dt>룰</dt><dd>${esc(ruleLabel(sc.rule))}</dd>${(() => {
  const I = scenInfo(sc);
  return (
    (I.first
      ? `<dt>플레이한 때</dt><dd>${dateText(I.first)}${I.last && I.last.v !== I.first.v ? ' ~ ' + dateText(I.last) : ''}</dd>`
      : '') + (I.pcs.length ? `<dt>대장 캐릭터</dt><dd>${I.pcs.map(p => pcChip(p)).join(' ')}</dd>` : '')
  );
})()}<dt>시대·배경</dt><dd>${esc(sc.era || '미기록')}</dd>${sc.campaignId ? `<dt>캠페인</dt><dd>${esc(camp[sc.campaignId].title)}</dd>` : ''}${sc.note ? `<dt>메모</dt><dd>${esc(sc.note)}</dd>` : ''}
${field('author', '작가')}${field('players', '권장 인원')}${field('time', '예상 시간')}${field('genre', '장르')}
${(() => {
  const R = pts.map(p => rateOf(p.id)).filter(Boolean),
    avg = k => {
      const v = R.map(r => +r[k]).filter(Boolean);
      return v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length) : 0;
    };
  return R.length
    ? `<dt>대장 평점</dt><dd>작품 <span class="stars">${stars(avg('work'))}</span> · 플레이 경험 <span class="stars">${stars(avg('play'))}</span>${R.length > 1 ? ` <small class="locked">${R.length}회차 평균</small>` : ''}</dd>`
    : '';
})()}</dl>
${
  isAdmin()
    ? (() => {
        const m = scMark(sc);
        return `<div class="box adminbox"><h4>관리자 · 이 시나리오 표시</h4><div class="row-actions">${[
          ['owned', '보유'],
          ['wish', '하고 싶음'],
          ['prep', '준비 중']
        ]
          .map(
            ([k, l]) =>
              `<label class="chk"><input type="checkbox" data-scmark="${k}" data-sc="${esc(sc.id)}"${m[k] ? ' checked' : ''}> ${l}</label>`
          )
          .join('')}</div>
  <label class="locked" for="scmemo">개변 메모 · 키퍼링 준비 (관리자만 보여요)</label><textarea class="inp" id="scmemo" placeholder="바꾼 점, 준비할 것">${esc(m.memo || '')}</textarea><div class="row-actions"><button class="btn sm gilt" data-scmemo="${esc(sc.id)}">메모 저장</button></div></div>`;
      })()
    : ''
}
${pts
  .map((p, i) => {
    const rv = RV['rev:' + p.id];
    return `<div class="pt"><h5>${pts.length > 1 ? `${i + 1}회차` : '플레이 기록'} · 세션 ${p.ss.length}회 ${ptLabel(p.info)}</h5>${isAdmin() && p.info.note ? `<div class="locked">${esc(p.info.note)}</div>` : ''}${p.ss.map(s => `<div><a href="#${s.id}">${p.ss.length > 1 && s.part ? s.part + '번째 · ' : ''}${esc(s.title)}</a> <small style="color:var(--dust)">${dateText(s.date)}</small> ${(s.pcs || []).map(x => `<span class="tag">${esc(pcName(x))}</span>`).join('')}</div>`).join('')}
  ${rv && rv.text && (isAdmin() || rv.vis === '공개' || (rv.vis === '친구' && role === 'friend')) ? `<div class="box" style="margin-top:8px"><h4>대장 후기${isAdmin() ? ` · ${esc(rv.vis)}` : ''}</h4><p style="margin:0;white-space:pre-line">${esc(rv.text)}</p></div>` : ''}
  ${rateOf(p.id) ? `<div class="locked" style="margin-top:4px">평점 · 작품 <span class="stars">${stars(+rateOf(p.id).work)}</span> · 플레이 경험 <span class="stars">${stars(+rateOf(p.id).play)}</span></div>` : ''}
  ${isAdmin() ? `<div class="row-actions" style="margin-top:6px"><label class="locked">작품 <select class="inp" data-rate="${esc(p.id)}" data-k="work" style="width:auto">${[0, 1, 2, 3, 4, 5].map(n => `<option value="${n}"${+(rateOf(p.id)?.work || 0) === n ? ' selected' : ''}>${n ? stars(n) : '없음'}</option>`).join('')}</select></label><label class="locked">플레이 경험 <select class="inp" data-rate="${esc(p.id)}" data-k="play" style="width:auto">${[0, 1, 2, 3, 4, 5].map(n => `<option value="${n}"${+(rateOf(p.id)?.play || 0) === n ? ' selected' : ''}>${n ? stars(n) : '없음'}</option>`).join('')}</select></label></div>` : ''}
  ${isAdmin() ? `<details style="margin-top:6px"><summary class="locked" style="cursor:pointer">이 회차 후기 쓰기</summary><textarea class="inp" id="rev-${esc(p.id)}" placeholder="스포일러가 있으면 공개 범위를 비공개나 친구로">${esc(rv?.text || '')}</textarea><div class="row-actions"><select class="inp" id="revv-${esc(p.id)}">${['비공개', '친구', '공개'].map(v => `<option${(rv?.vis || '비공개') === v ? ' selected' : ''}>${v}</option>`).join('')}</select><button class="btn sm gilt" data-rev="${esc(p.id)}">후기 저장</button></div></details>` : ''}
</div>`;
  })
  .join('')}
</div>`;
}
