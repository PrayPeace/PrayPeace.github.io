/* 프레이피스 서고 · PLAYER: 플레이어 서고
 * js/archives/ 의 파일들은 index.html에서 번호 순서대로 읽는다 (예전 archives.js 한 파일을 나눈 것, 12-02).
 * 모두 같은 전역 공간을 쓰므로, 앞 파일의 const·let·function을 뒤 파일에서 그대로 쓴다. 읽는 순서를 바꾸지 말 것. */
// ---------- PLAYER: 플레이어 서고 (대장 프레이피스의 플레이 특징). 공개 데이터와 캐릭터 서고에서 셈만 한다. 지어낸 글은 넣지 않는다.
const normGender = g => (/^(남|男|m)/i.test(g || '') ? '남' : /^(여|女|f)/i.test(g || '') ? '여' : '');
const normNation = n => {
  n = String(n || '')
    .split(/[\/(]/)[0]
    .trim();
  return /^(한국|대한민국|서울|조선)/.test(n) ? '한국' : n;
};
const ageNum = a => {
  const m = String(a || '').match(/\d+/);
  return m ? +m[0] : null;
};
const JOBS = [
  ['학생', '학생|고등|대학생|중학'],
  ['의료', '의사|간호|약사|약리|외과|의학|수의'],
  ['탐정·수사', '탐정|형사|수사|경찰|경사|경위|FBI|요원'],
  ['학자·교수', '교수|학자|연구|박사|고고|신비학'],
  ['군인·용병', '군|소령|대위|병사|용병|저격'],
  ['예술·연예', '배우|가수|작가|화가|음악|아이돌|기자|사진'],
  ['범죄·뒷골목', '밀주|갱|마피아|도둑|사기|킬러|암살|현상금'],
  ['종교·오컬트', '신부|목사|수녀|무당|도사|퇴마|사제|수도'],
  ['부유층', '딜레탕트|귀족|부호|사업가|회장|상속'],
  ['직장인', '회사|사원|직원|공무원|교사|변호사|기술|엔지니어|운전']
];
const jobCat = j => {
  for (const [k, re] of JOBS) if (new RegExp(re).test(j || '')) return k;
  return j ? '그 밖' : '';
};
function bars(rows, opt = {}) {
  const max = Math.max(1, ...rows.map(r => r[1]));
  const tot = rows.reduce((a, r) => a + r[1], 0);
  return `<ul class="bars">${rows.map(([k, v, href]) => `<li>${href ? `<a href="${href}">${esc(k)}</a>` : `<span>${esc(k)}</span>`}<i style="--w:${((v / max) * 100).toFixed(1)}%"></i><b>${v}${opt.pct && tot ? ` <small>${Math.round((v / tot) * 100)}%</small>` : ''}</b></li>`).join('')}</ul>`;
}
const countBy = (xs, f) => {
  const m = new Map();
  xs.forEach(x => {
    const k = f(x);
    if (k) m.set(k, (m.get(k) || 0) + 1);
  });
  return [...m].sort((a, b) => b[1] - a[1]);
};
function playerView() {
  const S = D.sessions,
    C = D.characters,
    dated = S.filter(s => s.date && s.date.v).sort(cmpAsc);
  const first = dated[0],
    years = yearsAll(),
    nKP = S.filter(s => s.role === 'KP').length;
  const byRule = countBy(S, s => s.rule),
    top = byRule[0] || ['', 0];
  const ruleFirst = r => {
    const x = dated.find(s => s.rule === r);
    return x ? yearOf(x) : null;
  };
  const perYear = years.map(y => {
    const ys = S.filter(s => yearOf(s) === y);
    const tr = countBy(ys, s => s.rule)[0];
    return [y + '년', ys.length, '#journey/' + y, tr];
  });
  const days = S.filter(s => s.date && s.date.prec === 'day');
  const wd = ['일', '월', '화', '수', '목', '금', '토'].map((d, i) => [
    d + '요일',
    days.filter(s => new Date(s.date.v + 'T12:00:00').getDay() === i).length
  ]);
  const months = Array.from({ length: 12 }, (_, i) => [i + 1 + '월', days.filter(s => +s.date.v.slice(5, 7) === i + 1).length]);
  const gender = countBy(C, c => normGender(c['성별'])),
    ages = C.map(c => ageNum(c['나이'])).filter(a => a && a < 200);
  const band = countBy(ages, a => (a < 20 ? '10대 이하' : a < 30 ? '20대' : a < 40 ? '30대' : a < 50 ? '40대' : '50대 이상')).sort(
    (a, b) => a[0].localeCompare(b[0], 'ko')
  );
  const avg = ages.length ? Math.round(ages.reduce((a, b) => a + b, 0) / ages.length) : null;
  const nation = countBy(C, c => normNation(c['국적'])).slice(0, 6),
    jobs = countBy(C, c => jobCat(c['직업']))
      .filter(r => r[0] !== '그 밖')
      .slice(0, 8);
  const lost = C.filter(isLost).length,
    shelf = countBy(C, shelfOf);
  const mostPlayed = C.map(c => ({ c, n: Math.max(sessionsOfChar(c.id).length, playsOf(c)) }))
    .filter(x => x.n > 1)
    .sort((a, b) => b.n - a.n)
    .slice(0, 6);
  const longest = C.map(c => {
    const ss = sessionsOfChar(c.id).filter(s => s.date && s.date.v);
    return ss.length > 1
      ? {
          c,
          a: ss[0],
          b: ss[ss.length - 1],
          d:
            (new Date(padDate(ss[ss.length - 1].date.v).replace(/-00/g, '-01')) -
              new Date(padDate(ss[0].date.v).replace(/-00/g, '-01'))) /
            864e5
        }
      : null;
  })
    .filter(Boolean)
    .sort((x, y) => y.d - x.d)
    .slice(0, 3);
  const again = D.scenarios
    .map(sc => ({ sc, I: scenInfo(sc) }))
    .filter(x => x.I.pts > 1 || x.I.n > 2)
    .sort((a, b) => b.I.n - a.I.n)
    .slice(0, 6);
  const kpList = S.filter(s => s.role === 'KP');
  const facts = [
    first &&
      `${dateText(first.date, true).replace(' 추정', '')}에 첫 기록을 남긴 뒤 ${years.length}해 동안 세션 ${S.length}번을 기록했어요.`,
    top[0] && `가장 많이 한 룰은 ${ruleLabel(top[0])}로, 전체 세션의 ${Math.round((top[1] / S.length) * 100)}%예요.`,
    byRule.length > 1 && `룰은 모두 ${byRule.length}가지를 해 봤어요.`,
    (() => {
      const r = byRule.find(([k]) => k !== top[0]);
      const y = r && ruleFirst(r[0]);
      return r && y ? `두 번째로 많은 ${ruleLabel(r[0])}는 ${y}년부터 시작했어요.` : '';
    })(),
    perYear.length &&
      (() => {
        const m = [...perYear].sort((a, b) => b[1] - a[1])[0];
        return `가장 바빴던 해는 ${m[0]}, 세션 ${m[1]}번이에요.`;
      })(),
    gender.length &&
      `캐릭터 ${C.length}명 가운데 성별이 적힌 ${gender.reduce((a, g) => a + g[1], 0)}명 중 ${gender[0][0] === '남' ? '남성' : '여성'}이 ${gender[0][1]}명이에요.`,
    avg && `나이가 적힌 캐릭터의 평균 나이는 ${avg}살이에요.`,
    `잃어버린 캐릭터(로스트·사망·격리 등)는 ${lost}명이에요.`,
    nKP ? `대부분은 플레이어로 참여했고, 키퍼·마스터로 연 세션은 ${nKP}번이에요.` : ''
  ].filter(Boolean);
  const card = (c, sub) =>
    `<a class="ccard" href="#${c.id}"><div class="pic">${c.img ? `<img src="${esc(c.img)}" alt="" loading="lazy">` : `<span class="ini">${esc(c['이름'][0])}</span>`}</div><div class="cap"><b>${esc(c['이름'])}</b><small>${sub}</small></div></a>`;
  return `<div class="pagehead"><h2>PLAYER<span>플레이어 서고</span></h2><p>서고의 주인 프레이피스는 어떤 플레이어일까요? 세션 기록과 캐릭터 서고에서 센 숫자로 보는 플레이 특징이에요. 날짜는 대부분 파일 날짜로 추정한 값이에요.</p></div>
<section class="stats pstats">
  <div class="stat"><b>${S.length}</b><small>SESSIONS</small><span>기록한 세션</span></div>
  <div class="stat"><b>${C.length}</b><small>CHARACTERS</small><span>만든 캐릭터</span></div>
  <div class="stat"><b>${D.scenarios.length}</b><small>SCENARIOS</small><span>다녀온 세계</span></div>
  <div class="stat"><b>${byRule.length}</b><small>SYSTEMS</small><span>해 본 룰</span></div>
</section>
<div class="box ptraits"><h4>숫자로 본 특징</h4><ul>${facts.map(f => `<li>${esc(f)}</li>`).join('')}</ul></div>
<div class="pgrid">
  <div class="box"><h4>룰 취향 <small class="locked">세션 수</small></h4>${bars(
    byRule.slice(0, 10).map(([k, v]) => [ruleLabel(k), v]),
    { pct: true }
  )}${byRule.length > 10 ? `<p class="locked">그 밖 ${byRule.length - 10}가지 룰 ${byRule.slice(10).reduce((a, r) => a + r[1], 0)}번</p>` : ''}</div>
  <div class="box"><h4>해마다 <small class="locked">세션 수 · 그해 가장 많이 한 룰</small></h4>${bars(perYear.map(([k, v, h]) => [k, v, h]))}<p class="locked">${perYear.map(r => `${r[0]} ${r[3] ? ruleLabel(r[3][0]) : ''}`).join(' · ')}</p></div>
  <div class="box"><h4>세션 요일 <small class="locked">날짜가 날 단위로 남은 ${days.length}번</small></h4>${bars(wd)}</div>
  <div class="box"><h4>세션 달 <small class="locked">같은 ${days.length}번</small></h4>${bars(months)}</div>
  <div class="box"><h4>캐릭터 서가 <small class="locked">캐릭터 수</small></h4>${bars(
    shelf.slice(0, 8).map(([k, v]) => [RULES[k] || k, v, '#characters']),
    { pct: true }
  )}</div>
  <div class="box"><h4>자주 맡는 직업 <small class="locked">직업 칸을 묶어서</small></h4>${jobs.length ? bars(jobs) : '<p class="locked">직업이 적힌 캐릭터가 없어요.</p>'}</div>
  <div class="box"><h4>캐릭터 나이</h4>${bars(band)}${avg ? `<p class="locked">평균 ${avg}살 · 나이가 적힌 ${ages.length}명</p>` : ''}</div>
  <div class="box"><h4>캐릭터 국적 <small class="locked">많은 순 6</small></h4>${bars(nation)}</div>
</div>
${mostPlayed.length ? `<div class="sect-t">MOST PLAYED</div><p class="locked">가장 여러 번 함께 모험한 캐릭터</p><div class="gallery">${mostPlayed.map(({ c, n }) => card(c, `${n}번의 모험`)).join('')}</div>` : ''}
${longest.length ? `<div class="sect-t">LONGEST JOURNEY</div><p class="locked">첫 세션과 마지막 세션 사이가 가장 긴 캐릭터</p><div class="gallery">${longest.map(({ c, a, b }) => card(c, `${dateText(a.date, true)} ~ ${dateText(b.date, true)}`)).join('')}</div>` : ''}
${again.length ? `<div class="sect-t">FAVORITE WORLDS</div><p class="locked">여러 세션이나 여러 회차를 한 시나리오</p><div class="cards">${again.map(({ sc, I }) => `<a class="scard" href="#${sc.id}"><small class="rl">${esc(ruleLabel(sc.rule))}</small><b>${esc(sc.title)}</b><small>${I.pts}회차 · 세션 ${I.n}회</small></a>`).join('')}</div>` : ''}
${kpList.length ? `<div class="sect-t">AS KEEPER</div><p class="locked">대장이 키퍼·마스터로 연 세션</p><div class="cards">${kpList.map(s => `<a class="scard" href="#${s.id}"><small class="rl">${esc(ruleLabel(s.rule))}</small><b>${esc(s.title)}</b><small>${dateText(s.date, true)}</small></a>`).join('')}</div>` : ''}`;
}
