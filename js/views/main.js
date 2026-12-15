// 프로젝트 — 보기만(지금 그리는 것 · 진행 중 목록 · 자세히)
import { esc, hms, hm, long, rel, daysBetween, todayYmd, mixHex, parseYmd } from '../util.js';
import { I } from '../icons.js';
import { T } from '../theme.js';
import { thumbUrls } from '../sync.js';

const LIVE_LIMIT = 3 * 60 * 1000;   // pc.json이 이보다 오래되면 시간을 더 세지 않음

const firstChar = (s) => Array.from(String(s || '?').trim())[0] || '?';
const artColor = (p) => { const c = p.color || '#E7E7EC'; return T().dark ? mixHex(c, T().card, 0.32) : c; };
export const artStyle = (p) => {
  const url = p.thumb && thumbUrls[p.thumb];
  return url ? `background-image:url('${url}');background-color:${artColor(p)}` : `background:${artColor(p)}`;
};
export function dday(p) {
  if (!p.deadline) return null;
  const n = daysBetween(todayYmd(), p.deadline);
  return { text: n === 0 ? 'D-day' : n > 0 ? 'D-' + n : 'D+' + -n, soon: n <= 3, n };
}
// 그림 칸 — 그림이 있으면 누르면 크게 보기, 없으면 자세히(제목과 같음)
export const zoomable = (p) => !!p && !p.private && !!(p.preview || p.thumb);
function art(p, cls, inner = '') {
  return zoomable(p)
    ? `<button class="${cls} zoomable" style="${artStyle(p)}" data-act="zoom" data-id="${esc(p.id)}" aria-label="${esc(p.name)} 그림 크게 보기">${inner}</button>`
    : `<button class="${cls}" style="${artStyle(p)}" data-act="project" data-id="${esc(p.id)}" aria-label="${esc(p.name)} 자세히" tabindex="-1">${inner}</button>`;
}
const ddBadge = (p) => { const d = dday(p); return d ? `<span class="dd${d.soon ? ' soon' : ''}">${d.text}</span>` : ''; };

// 지금 재는 중이면 pc.json 이후 흐른 시간을 더함(오래된 기록이면 멈춤)
export function liveExtra(snap) {
  if (!snap?.now) return 0;
  const since = Date.now() - new Date(snap.writtenAt).getTime();
  return since > 0 && (since < LIVE_LIMIT || snap.demo) ? Math.floor(since / 1000) : 0;   // 예시 데이터는 늘 셈
}

// PC 기록이 3분 넘게 멈췄으면(PC 꺼짐 · 잠듦) '그리는 중'으로 보지 않음
export const liveNow = (snap) => !!snap?.now && (snap.demo || Date.now() - new Date(snap.writtenAt).getTime() < LIVE_LIMIT);

export function render(snap, ui) {
  if (!snap) return `<div class="empty">아직 PC 기록이 없어요</div>`;
  const projects = snap.projects || [];
  const nowP = liveNow(snap) && projects.find((p) => p.id === snap.now.projectId);
  const extra = nowP ? liveExtra(snap) : 0;
  const pick = nowP || [...projects].sort((a, b) => String(b.lastWorkAt || '').localeCompare(String(a.lastWorkAt || '')))[0];

  let top = '';
  if (pick) {
    const d = dday(pick);
    const segs = (snap.today?.segments || []).map((g, i, arr) => {
      const [h, m] = String(g.start).split(':').map(Number), startMin = h * 60 + m;
      const live = nowP && i === arr.length - 1 && extra > 0;
      const w = (g.sec + (live ? extra : 0)) / 60;
      return `<i class="seg-bar${live || (nowP && i === arr.length - 1) ? ' live' : ''}" style="left:${(startMin / 1440 * 100).toFixed(2)}%;width:${(w / 1440 * 100).toFixed(2)}%"></i>`;
    }).join('');
    const hrs = [0, 6, 12, 18, 24].map((n, i) => `<span class="hr" style="left:${n / 24 * 100}%;transform:translateX(${i === 0 ? '0' : i === 4 ? '-100%' : '-50%'})">${n}시</span>`).join('');
    top = `
    <section class="card now" aria-label="${nowP ? '지금 그리는 것' : '마지막으로 그린 것'}">
      <div class="now-top">
        ${art(pick, 'now-art')}
        <button class="now-name" data-act="project" data-id="${esc(pick.id)}" aria-label="${esc(pick.name)} 자세히"><b>${esc(pick.name)}</b><span>${esc([pick.app, pick.stage].filter(Boolean).join(' · ') || '—')}</span></button>
        ${nowP ? '<span class="pill"><i class="dot"></i>그리는 중</span>' : `<span class="pill off">${esc(rel(pick.lastWorkAt) || '쉬는 중')}</span>`}
      </div>
      <div class="now-mid">
        <div class="now-time"><span>오늘 이 그림</span><b class="num" data-live="${nowP ? (pick.todaySec || 0) : ''}" data-at="${Date.now() - extra * 1000}">${hms((pick.todaySec || 0) + extra)}</b></div>
        <div class="now-side num">
          <span>오늘 전체 <b>${hm((snap.today?.sec || 0) + extra)}</b></span>
          <span>${d ? `마감 <b class="${d.soon ? 'warn' : ''}">${d.text}</b> · ` : ''}누적 <b>${hm((pick.totalSec || 0) + extra)}</b></span>
        </div>
      </div>
      <div class="timeline" role="img" aria-label="오늘 그린 때"><i class="track"></i>${segs}${hrs}</div>
    </section>`;
  }

  const isList = ui.view === 'list';
  const items = projects.map((p, i) => {
    const today = (p.todaySec || 0) + (nowP && p.id === nowP.id ? extra : 0);
    if (isList) return `
      <div class="prow">
        ${art(p, 'art')}
        <button class="body" data-act="project" data-id="${esc(p.id)}" aria-label="${esc(p.name)} 자세히">
          <span class="mid"><b>${esc(p.name)}</b><span>${esc(p.stage || '—')} ${ddBadge(p)}</span></span>
          <span class="end num"><b>${today ? hm(today) : '—'}</b><span>누적 ${hm(p.totalSec)}</span></span>
        </button>
      </div>`;
    return `
      <div class="card pcard">
        ${art(p, 'art', (p.thumb && thumbUrls[p.thumb] ? '' : esc(firstChar(p.name))) + (nowP && p.id === nowP.id ? '<span class="badge-now"><i class="dot"></i>지금</span>' : ''))}
        <button class="meta" data-act="project" data-id="${esc(p.id)}" aria-label="${esc(p.name)} 자세히"><b>${esc(p.name)}</b><span class="num"><span>${today ? '오늘 ' + hm(today) : '누적 ' + hm(p.totalSec)}</span>${ddBadge(p)}</span></button>
      </div>`;
  }).join('');

  return `<div class="stack">
    ${top}
    <div class="list-head">
      <div class="t">진행 중 <span>${projects.length}</span></div>
      <div class="seg" role="group" aria-label="보기 방식">
        <span class="ind" style="width:58px;transform:translateX(${isList ? 61 : 0}px)"></span>
        <button style="width:58px" data-act="view" data-v="card" aria-pressed="${!isList}">카드</button>
        <button style="width:58px" data-act="view" data-v="list" aria-pressed="${isList}">목록</button>
      </div>
    </div>
    ${projects.length ? (isList ? `<div class="card plist">${items}</div>` : `<div class="pgrid">${items}</div>`) : '<div class="card empty">진행 중인 프로젝트가 없어요</div>'}
    ${snap.doneCount ? `<div class="foot-note">완료한 프로젝트 ${snap.doneCount}개는 PC 아일랜드에서 볼 수 있어요</div>` : ''}
  </div>`;
}

// 프로젝트 자세히(아래에서 올라오는 판)
export function sheet(snap, id) {
  const p = (snap?.projects || []).find((x) => String(x.id) === String(id));
  if (!p) return '';
  const nowP = liveNow(snap) && snap.now.projectId === p.id, extra = nowP ? liveExtra(snap) : 0;
  const d = dday(p);
  const dl = p.deadline ? `${d.text} · ${parseYmd(p.deadline).getMonth() + 1}월 ${parseYmd(p.deadline).getDate()}일` : '없음';
  const rows = [['마감', dl], ['오늘', long((p.todaySec || 0) + extra)], ['최근 7일', long((p.weekSec || 0) + extra)], ['누적', long((p.totalSec || 0) + extra)], ['마지막 작업', nowP ? '지금' : rel(p.lastWorkAt) || '—']];
  return `
  <div class="sheet-wrap" role="dialog" aria-modal="true" aria-label="${esc(p.name)}">
    <button class="close-area" data-act="close-sheet" aria-label="닫기"></button>
    <div class="sheet">
      <span class="grab"></span>
      <div class="p-head">
        ${zoomable(p) ? `<button class="art zoomable" style="${artStyle(p)}" data-act="zoom" data-id="${esc(p.id)}" aria-label="그림 크게 보기"></button>` : `<span class="art" style="${artStyle(p)}"></span>`}
        <div><h2>${esc(p.name)}</h2><span class="muted" style="font-size:12.5px">${esc([p.app, p.stage].filter(Boolean).join(' · ') || '—')}</span></div>
      </div>
      <div class="kv">${rows.map(([k, v]) => `<div><span>${k}</span><b class="num">${esc(v)}</b></div>`).join('')}</div>
      ${p.planSec ? `<div class="para">마감까지 하루 <b style="color:var(--text);font-weight:600">${long(p.planSec)}</b>씩 그리면 맞춰요</div>` : ''}
      <div class="note-line">${I.lock}<span>그림 열기 · 이름 · 마감 바꾸기는 PC 아일랜드에서</span></div>
    </div>
  </div>`;
}
