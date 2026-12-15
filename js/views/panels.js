// 첫 화면(4단계) · 동기화 판 · 머리줄 칩과 띠
import { esc, ago, rel } from '../util.js';
import { I } from '../icons.js';
import { ACCENTS } from '../theme.js';

export function start(step, ctx) {
  let card = '';
  if (step === 0) card = `
    <div class="card start-card" data-step="${step}">
      <div class="h"><b>먼저 홈 화면에 추가해 주세요</b><span>사파리 탭에서 열었을 때만 보여요. 홈 화면 앱이어야 로그인이 유지되고 화면이 넓어져요.</span></div>
      <div class="steps">
        <div><span class="no">1</span><span>화면 아래 공유 버튼 누르기</span>${I.share}</div>
        <div><span class="no">2</span><span>'홈 화면에 추가' 고르기</span>${I.addBox}</div>
        <div><span class="no">3</span><span>홈 화면의 아일랜드 아이콘으로 열기</span></div>
      </div>
      <button class="cta big" data-act="start-next">추가했어요</button>
      <button class="link" data-act="start-next">사파리에서 그냥 쓰기</button>
    </div>`;
  else if (step === 1) card = `
    <div class="card start-card" data-step="${step}">
      <div class="h"><b>구글 계정으로 이어요</b><span>서버 없이 내 구글 드라이브만 써요.</span></div>
      ${['드라이브에 이 앱만 보는 숨은 폴더 하나만 써요', '다른 드라이브 파일은 못 보고, 드라이브 목록에도 안 보여요', 'PC 아일랜드에서 로그인한 계정과 같아야 해요']
        .map((p) => `<div class="promise"><i>${I.check}</i><span>${p}</span></div>`).join('')}
      ${ctx.loginError ? `<div class="warn-text">${esc(ctx.loginError)}</div>` : ''}
      ${ctx.configured ? '<button class="cta big" data-act="login">구글 계정으로 로그인</button>'
        : '<div class="warn-text">아직 구글 연결 설정 전이에요(docs/SETUP.md). 그동안은 예시 데이터로 둘러볼 수 있어요.</div>'}
      <button class="link" data-act="demo">예시 데이터로 둘러보기</button>
      <a class="fine" href="privacy.html">개인정보처리방침</a>
    </div>`;
  else if (step === 2) card = `
    <div class="card start-card" data-step="${step}">
      <div class="ic-row"><span class="status-ic">${I.pc}</span><div><b>PC 아일랜드를 기다리는 중</b><span>드라이브에 아직 PC 기록이 없어요</span></div></div>
      <div class="steps">
        <div><span>PC 아일랜드 › 설정 › <b>모바일 연동</b></span></div>
        <div><span>같은 구글 계정으로 로그인</span></div>
      </div>
      <div class="para">PC가 켜져 있으면 1분 안에 올라와요. 화면 테마 · 강조색도 PC와 같게 맞춰져요.</div>
      <button class="cta big" data-act="start-check"${ctx.checking ? ' disabled' : ''}>${ctx.checking ? '확인 중…' : '다시 확인'}</button>
      <button class="link" data-act="start-memo">먼저 메모만 쓰기</button>
    </div>`;
  else card = `
    <div class="card start-card" data-step="${step}">
      <div class="ic-row"><span class="status-ic done">${I.check}</span><div><b>다 이어졌어요</b><span>${esc(ctx.fromText)}</span></div></div>
      <div class="kv">${ctx.got.map(([k, v]) => `<div><span>${k}</span><b>${esc(v)}</b></div>`).join('')}</div>
      <button class="cta big" data-act="start-done">시작하기</button>
    </div>`;
  return `<div class="start" role="dialog" aria-modal="true" aria-label="시작하기">
    <div class="start-top">
      <div class="app-mark" aria-hidden="true"><span class="pill"><span class="a"></span><span class="live"></span><span class="ln"></span></span></div>
      <h1>아일랜드 모바일</h1>
      <p>PC 아일랜드의 메모 · 캘린더를 폰에서 쓰고<br>프로젝트 · 통계를 봐요</p>
    </div>
    ${card}
  </div>`;
}

// 머리줄 칩 — 상태 여섯 가지(캔버스 States)
export function chip(st, ctx) {
  const n = ctx.pending;
  switch (st.kind) {
    case 'demo': return { cls: 'plain', icon: I.cloud, text: '예시 데이터' };
    case 'saving': return { cls: 'spin', icon: I.sync, text: '저장 중…' };
    case 'offline': return { cls: 'plain', icon: I.off, text: '오프라인' + (n ? ' · ' + n + '개 대기' : ''), banner: '인터넷이 끊겨 폰에 보관 중이에요. 연결되면 바로 올려요.' };
    case 'error': return { cls: 'danger', icon: I.err, text: '저장 못 함', banner: '드라이브에 저장하지 못했어요' + (st.msg ? ' — ' + st.msg : '') + '.', act: ['retry', '다시 시도'] };
    case 'login': return { cls: 'warn', icon: I.key, text: '로그인 필요', banner: '구글 로그인이 풀렸어요.' + (n ? ' 쓴 건 폰에 남아 있으니 다시 로그인하면 올라가요.' : ''), act: ['login', '로그인'] };
    case 'nopc': return { cls: 'plain', icon: I.pc, text: 'PC 기다리는 중', banner: '드라이브에 아직 PC 기록이 없어요. PC 아일랜드 › 설정 › 모바일 연동에서 같은 계정으로 이어 주세요.' };
    default: break;
  }
  if (!ctx.mode) return { cls: 'plain', icon: I.key, text: '연결 전' };   // 첫 화면을 아직 안 끝냄
  const w = ctx.writtenAt;
  if (w && Date.now() - new Date(w) > 86400000) {
    const d = Math.floor((Date.now() - new Date(w)) / 86400000), dt = new Date(w);
    return { cls: 'warn', icon: I.pc, text: 'PC ' + d + '일 전', banner: `PC 아일랜드가 ${d}일째 안 켜졌어요. 프로젝트 · 통계는 ${dt.getMonth() + 1}월 ${dt.getDate()}일 기준이에요.` };
  }
  if (ctx.lastPush && Date.now() - new Date(ctx.lastPush) < 15000) return { cls: '', icon: I.cloudOk, text: '저장됨 · 방금' };
  return { cls: '', icon: I.cloud, text: w ? 'PC에서 ' + ago(w) : '연결됨' };
}

// 지금 다시 받기 — 누르면 돌아가는 표시 · 끝나면 '받았어요'(잠깐)
const refreshBtn = (r) => r === 'busy' ? `<button class="ghost busy" disabled aria-live="polite">${I.sync}받는 중…</button>`
  : r === 'done' ? `<button class="ghost done" data-act="refresh" aria-live="polite">${I.check}받았어요</button>`
  : r === 'fail' ? `<button class="ghost fail" data-act="refresh" aria-live="polite">${I.err}못 받았어요 · 다시</button>`
  : `<button class="ghost" data-act="refresh">${I.sync}지금 다시 받기</button>`;

// 1024씩 넘으면 윗 단위로: 10 아래는 소수 한 자리(1.5 MB), 그 위는 정수(340 KB)
export function size(b) {
  const u = ['B', 'KB', 'MB', 'GB'];
  let n = b, i = 0;
  for (;;) {
    const r = n < 10 && i ? Math.round(n * 10) / 10 : Math.round(n);
    if (r < 1024 || i === u.length - 1) return r + ' ' + u[i];
    n /= 1024; i++;
  }
}

export function syncSheet(st, ctx) {
  const c = chip(st, ctx);
  const head = st.kind === 'demo' ? ['예시 데이터로 보는 중', '고친 것은 이 폰에만 남아요', '']
    : st.kind === 'error' ? ['저장 못 함', st.msg || '잠시 뒤 다시 시도해 주세요', 'danger']
    : st.kind === 'login' ? ['로그인 필요', '쓴 건 폰에 남아 있어요', 'warn']
    : st.kind === 'offline' ? ['오프라인', ctx.pending ? ctx.pending + '개를 폰에 보관 중' : '연결되면 다시 받아요', 'warn']
    : st.kind === 'saving' ? ['저장 중…', '드라이브에 올리는 중', '']
    : st.kind === 'nopc' ? ['PC 기록을 기다리는 중', '드라이브에 아직 pc.json이 없어요', 'warn']
    : ['모두 저장됐어요', (ctx.lastPush ? rel(ctx.lastPush) : '방금') + ' · 올릴 것 ' + (ctx.pending ? ctx.pending + '개' : '없음'), ''];
  const pcOn = ctx.writtenAt && Date.now() - new Date(ctx.writtenAt) < 3 * 60000;
  const rows = [
    ['이 폰 → 드라이브', ctx.lastPush ? rel(ctx.lastPush) : '아직 없음'],
    ['PC → 드라이브', ctx.writtenAt ? ago(ctx.writtenAt) + (pcOn ? ' · PC 켜져 있음' : '') : '아직 없음'],
    ['계정', ctx.mode === 'demo' ? '예시 데이터(로그인 안 함)' : ctx.hasToken ? '구글 계정 · 연결됨' : '로그인 필요'],
    ...(ctx.bytes != null ? [['드라이브 앱 폴더', size(ctx.bytes)]] : [])
  ];
  const lk = ctx.look;
  const mine = `
    <div class="mine">
      <div class="mine-head"><b>테마 · 강조색</b><span>PC 아일랜드와 같이 바뀌어요</span></div>
      <div class="seg" role="group" aria-label="테마" style="align-self:flex-start">
        <span class="ind" style="width:72px;transform:translateX(${['system', 'light', 'dark'].indexOf(lk.theme) * 75}px)"></span>
        ${[['system', '시스템'], ['light', '라이트'], ['dark', '다크']].map(([k, n]) => `<button style="width:72px" data-act="theme" data-v="${k}" aria-pressed="${lk.theme === k}">${n}</button>`).join('')}
      </div>
      <div class="accents" role="group" aria-label="강조색">${ACCENTS.map((a) => `<button data-act="accent" data-v="${a}" aria-label="강조색 ${a}" aria-pressed="${lk.accent === a}"><span style="background:${a}"></span></button>`).join('')}
        <label class="pick${ACCENTS.includes(lk.accent) ? '' : ' on'}" aria-label="강조색 직접 고르기">
          <span style="${ACCENTS.includes(lk.accent) ? '' : '--c:' + lk.accent}"></span><input type="color" data-look-pick value="${lk.accent.toLowerCase()}">
        </label></div>
    </div>`;
  return `
  <div class="sheet-wrap" role="dialog" aria-modal="true" aria-label="동기화">
    <button class="close-area" data-act="close-sheet" aria-label="닫기"></button>
    <div class="sheet">
      <span class="grab"></span>
      <div class="sheet-title"><h2>동기화</h2></div>
      <div class="sync-state ${head[2]}"><span class="ic">${c.icon}</span><div><b>${esc(head[0])}</b><span>${esc(head[1])}</span></div></div>
      <div class="kv">
        ${rows.map(([k, v]) => `<div><span>${k}</span><b>${esc(v)}</b></div>`).join('')}
      </div>
      ${mine}
      <div class="para"><a class="fine" href="privacy.html">개인정보처리방침</a></div>
      <div class="para">프로젝트 · 통계는 PC가 올린 것만 보여요. 폰에서 쓴 메모 · 일정은 바로 드라이브에 저장되고, PC가 켜지면 아일랜드에 합쳐져요.</div>
      <div class="btn-row">
        ${ctx.mode === 'demo'
          ? `<button class="ghost" data-act="leave-demo">예시 끝내기</button>`
          : `${refreshBtn(ctx.refreshing)}${ctx.hasToken ? '<button class="ghost danger" data-act="logout">로그아웃</button>' : '<button class="ghost" data-act="login">로그인</button>'}`}
      </div>
    </div>
  </div>`;
}
