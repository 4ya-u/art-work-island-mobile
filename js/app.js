// 아일랜드 모바일 — 시작 · 화면 그리기 · 버튼 동작
import * as store from './store.js';
import * as drive from './drive.js';
import * as sync from './sync.js';
import { resolveLook, applyLook, onSystemThemeChange } from './theme.js';
import { I } from './icons.js';
import { esc, hms, todayYmd, parseYmd, ymd, isoNow } from './util.js';
import * as mainView from './views/main.js';
import * as calView from './views/calendar.js';
import * as memoView from './views/memo.js';
import * as statsView from './views/stats.js';
import * as panels from './views/panels.js';

const $ = (s) => document.querySelector(s);
const TABS = ['main', 'cal', 'memo', 'stats'];
const TITLES = { main: '프로젝트', cal: '캘린더', memo: '메모', stats: '통계' };

const ui = {
  tab: TABS.includes(localStorage.getItem('awi.tab')) ? localStorage.getItem('awi.tab') : 'main',
  sheet: null,            // { kind: 'project', id } | { kind: 'sync' }
  memoOpen: null, memoDraft: null,
  calSel: null, calMonth: null, form: null,
  statsMode: 'week', statsSel: null,
  start: null,            // 첫 화면 단계(0~3) — null이면 안 보임
  loginError: '', checking: false
};

const isIOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const standalone = () => navigator.standalone === true || (window.matchMedia && matchMedia('(display-mode: standalone)').matches);

// ── 그리기 ────────────────────────────────────────────────────────────

// 테마 · 강조색 — 폰에서 바꾸면 phone.json으로 PC에도 감(지금 보이는 값 위에 바꾼 것만 덮음)
function setLook(p) {
  const S = store.get(), cur = resolveLook(S.prefs, S.snapshot?.look);
  store.setPrefs({ theme: cur.theme, accent: cur.accent, ...p, lookAt: isoNow() });
  sync.changed();
}

// 캘린더 — 달 넘기기(밀기)
function moveMonth(dir) {
  const base = ui.calMonth || (() => { const d = parseYmd(ui.calSel || todayYmd()); return [d.getFullYear(), d.getMonth()]; })();
  const d = new Date(base[0], base[1] + dir, 1), now = new Date();
  ui.calMonth = [d.getFullYear(), d.getMonth()];
  ui.calSel = ymd(d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear() ? now : d);
  ui.form = null; render();
  const days = $('.month .days');   // 새 달은 민 쪽 반대편에서 미끄러져 들어옴
  days?.animate([{ transform: `translateX(${dir * 56}px)`, opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 300, easing: 'cubic-bezier(.22,1,.36,1)' });
}
function calSwipe() {
  const root = $('#scroll');
  let g = null, eatUntil = 0;
  root.addEventListener('pointerdown', (e) => {
    if (ui.tab !== 'cal' || !e.isPrimary || e.button > 0) return;
    const card = e.target.closest('.month');
    if (card) g = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, days: card.querySelector('.days'), on: false, hist: [[e.timeStamp, e.clientX]] };
  });
  root.addEventListener('pointermove', (e) => {
    if (!g || e.pointerId !== g.id) return;
    const dx = e.clientX - g.x, dy = e.clientY - g.y;
    if (!g.on) {
      if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) { g = null; return; }   // 세로로 미는 건 스크롤
      if (Math.abs(dx) < 10) return;
      g.on = true; g.days.style.transition = 'none';
      try { root.setPointerCapture(e.pointerId); } catch (_) { /* 없어도 됨 */ }
    }
    g.dx = dx; g.hist.push([e.timeStamp, e.clientX]); if (g.hist.length > 5) g.hist.shift();
    g.days.style.transform = `translateX(${dx}px)`;
    g.days.style.opacity = String(1 - Math.min(Math.abs(dx) / 500, 0.4));
  });
  const end = (e) => {
    if (!g || e.pointerId !== g.id) return;
    const s = g; g = null;
    if (!s.on) return;
    eatUntil = e.timeStamp + 400;                                      // 민 뒤의 클릭은 날짜 고르기로 치지 않음
    const [t0, x0] = s.hist[0], v = (e.clientX - x0) / Math.max(1, e.timeStamp - t0);   // px/ms
    const dir = e.type === 'pointercancel' ? 0 : (Math.abs(s.dx) > 70 || (Math.abs(v) > 0.4 && Math.abs(s.dx) > 20)) ? (s.dx < 0 ? 1 : -1) : 0;
    const el = s.days;
    el.style.transition = 'transform .18s ease-in, opacity .18s ease-in';
    if (!dir) { el.style.transform = ''; el.style.opacity = ''; return; }
    el.style.transform = `translateX(${-dir * el.offsetWidth * 0.6}px)`; el.style.opacity = '0';
    setTimeout(() => moveMonth(dir), 150);
  };
  root.addEventListener('pointerup', end);
  root.addEventListener('pointercancel', end);
  root.addEventListener('click', (e) => { if (e.timeStamp < eatUntil) { e.stopPropagation(); e.preventDefault(); eatUntil = 0; } }, true);
}

let lookKey = '';
function applyTheme() {
  const S = store.get(), look = resolveLook(S.prefs, S.snapshot?.look);
  const key = look.dark + look.accent;
  if (key !== lookKey) { lookKey = key; applyLook(look); }
}

function ctx() {
  const S = store.get();
  return { look: resolveLook(S.prefs, S.snapshot?.look), pending: S.ops.length, writtenAt: S.snapshot?.writtenAt, lastPush: S.lastPush, mode: S.mode, prefs: S.prefs, hasToken: !!drive.token(), bytes: sync.folderBytes() };
}

function head() {
  const S = store.get(), c = panels.chip(sync.getStatus(), ctx());
  let sub = '';
  if (ui.tab === 'main') sub = `<div class="sub-note">${I.lock}<span>보기만 — 고치기는 PC 아일랜드에서</span></div>`;
  else if (ui.tab === 'cal') sub = `<div class="sub-note edit">${I.pen}<span>편집 가능 — 드라이브에 바로 저장돼요</span></div>`;
  else if (ui.tab === 'memo') sub = `<div class="sub-note edit">${I.pen}<span>편집 가능 — 쓰는 대로 저장돼요</span></div><button class="cta" data-act="memo-new">${I.plus}새 메모</button>`;
  else {
    const m = ui.statsMode === 'month';
    sub = `<div class="sub-note">${I.lock}<span>보기만 — PC가 잰 기록</span></div>
      <div class="seg" role="group" aria-label="기간"><span class="ind" style="width:58px;transform:translateX(${m ? 61 : 0}px)"></span>
        <button style="width:58px" data-act="stats-mode" data-v="week" aria-pressed="${!m}">7일</button><button style="width:58px" data-act="stats-mode" data-v="month" aria-pressed="${m}">4주</button></div>`;
  }
  const banner = c.banner ? `<div class="banner" role="status"><span>${esc(c.banner)}</span>${c.act ? `<button class="cta sm" data-act="${c.act[0]}">${c.act[1]}</button>` : ''}</div>` : '';
  return `<div class="head-row"><h1>${TITLES[ui.tab]}</h1>
      <button class="chip ${c.cls}" data-act="sync-sheet" aria-label="동기화 상태: ${esc(c.text)}">${c.icon}<span>${esc(c.text)}</span></button></div>
    <div class="sub">${sub}</div>${S.mode ? banner : ''}`;
}

function body() {
  const S = store.get(), snap = S.snapshot, L = store.lists();
  if (ui.tab === 'main') return mainView.render(snap, { view: S.prefs.view });
  if (ui.tab === 'cal') return calView.render(snap, L.events, ui);
  if (ui.tab === 'memo') return memoView.render(L.memos, ui);
  return statsView.render(snap, ui);
}

const typing = () => { const a = document.activeElement; return !!(a && a.closest('#scroll') && /^(INPUT|TEXTAREA)$/.test(a.tagName)); };

function render() {
  applyTheme();
  $('#head').innerHTML = head();
  if (!typing()) $('#scroll').innerHTML = body();
  // 아래 탭 — 표시는 다시 그리지 않고 옮기기만 해서 미끄러지게
  const i = TABS.indexOf(ui.tab);
  $('#tabs .tab-ind').style.transform = `translateX(${i * 78}px)`;
  document.querySelectorAll('#tabs button').forEach((b) => { if (b.dataset.tab === ui.tab) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
  // 판
  const S = store.get();
  let sh = '';
  if (ui.sheet?.kind === 'project') sh = mainView.sheet(S.snapshot, ui.sheet.id);
  else if (ui.sheet?.kind === 'sync') sh = panels.syncSheet(sync.getStatus(), ctx());
  const box = $('#sheet'), k = JSON.stringify(ui.sheet);
  if (box.dataset.k !== k || sh !== box.dataset.html) {
    const same = box.dataset.k === k && sh, top = box.querySelector('.sheet')?.scrollTop || 0;   // 같은 판이 열린 채 내용만 바뀜 — 다시 솟아오르지 않게
    box.innerHTML = sh; box.dataset.k = k; box.dataset.html = sh;
    if (same) { box.firstElementChild?.classList.add('still'); const el = box.querySelector('.sheet'); if (el) el.scrollTop = top; }
  }
  // 첫 화면
  $('#start').innerHTML = ui.start == null ? '' : panels.start(ui.start, startCtx());
  document.body.classList.toggle('no-tabs', ui.start != null);
}

function startCtx() {
  const S = store.get(), snap = S.snapshot, L = store.lists();
  const month = ymd(new Date()).slice(0, 7);
  return {
    configured: drive.configured(), loginError: ui.loginError, checking: ui.checking,
    fromText: !snap ? '' : snap.demo ? '예시 데이터예요 — 고친 것은 이 폰에만 남아요' : 'PC가 ' + new Date(snap.writtenAt).toLocaleString('ko-KR', { month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' }) + '에 올린 기록이에요',
    got: snap ? [['프로젝트', '진행 중 ' + (snap.projects || []).length + '개'], ['메모', L.memos.length + '개'],
      ['일정', '이번 달 ' + L.events.filter((e) => String(e.date).startsWith(month)).length + '개'],
      ['화면', 'PC 아일랜드와 같게']] : []
  };
}

// ── 메모 쓰는 중 저장(모아서) ─────────────────────────────────────────

let memoTimer = 0;
function flushMemo() {
  clearTimeout(memoTimer);
  const d = ui.memoDraft;
  if (!d) return;
  ui.memoDraft = null;
  store.putMemo(d.id, { text: d.text, color: d.color });
  sync.changed();
}
function closeMemo() {
  flushMemo();
  const m = store.lists().memos.find((x) => x.id === ui.memoOpen);
  if (m && !String(m.text || '').trim()) { store.delMemo(m.id); sync.changed(); }
  ui.memoOpen = null;
}

// ── 버튼 동작 ─────────────────────────────────────────────────────────

const ACTS = {
  tab(el) {
    if (ui.memoOpen) closeMemo();
    ui.form = null; ui.sheet = null;
    if (ui.tab === el.dataset.tab) { $('#scroll').scrollTo({ top: 0, behavior: 'smooth' }); return; }
    ui.tab = el.dataset.tab; localStorage.setItem('awi.tab', ui.tab);
    render(); $('#scroll').scrollTop = 0;
  },
  view: (el) => store.setPrefs({ view: el.dataset.v }),
  project: (el) => { ui.sheet = { kind: 'project', id: el.dataset.id }; render(); },
  'close-sheet': () => { ui.sheet = null; render(); },
  async zoom(el) {
    try {
      const url = await sync.previewUrl(el.dataset.name);
      if (!url) return;
      const z = document.createElement('div');
      z.className = 'zoom-view'; z.setAttribute('role', 'dialog'); z.setAttribute('aria-label', '그림 크게 보기');
      z.innerHTML = `<img alt="" src="${url}"><button class="round-x" aria-label="닫기">${I.x}</button>`;
      z.addEventListener('click', () => z.remove());
      document.body.appendChild(z);
    } catch (e) { alert('그림을 받지 못했어요'); }
  },
  'sync-sheet': () => { ui.sheet = { kind: 'sync' }; render(); },

  day: (el) => { ui.calSel = el.dataset.day; ui.form = null; render(); },
  'cal-today': () => { ui.calSel = todayYmd(); ui.calMonth = null; render(); },
  'form-open': () => { ui.form = { title: '', time: '', kind: calView.catsOf(store.get().snapshot)[0].id }; render(); const t = $('#ev-title'); if (t) { t.focus({ preventScroll: true }); t.closest('.form').scrollIntoView({ block: 'center', behavior: 'smooth' }); } },
  'form-cat': (el) => { readForm(); ui.form.kind = el.dataset.kind; render(); },
  'form-cancel': () => { ui.form = null; render(); },
  'form-save'() {
    readForm();
    const title = ui.form.title.trim();
    if (!title) { $('#ev-title')?.focus(); return; }
    store.addEvent({ date: ui.calSel || todayYmd(), title, start: ui.form.time || null, kind: ui.form.kind });
    ui.form = null; sync.changed();
  },
  'del-event'(el) {
    const e = store.lists().events.find((x) => x.id === el.dataset.id);
    if (e && confirm(`'${e.title}' 일정을 지울까요?`)) { store.delEvent(e.id); sync.changed(); }
  },

  'memo-new'() {
    if (ui.memoOpen) closeMemo();
    if (ui.tab !== 'memo') ui.tab = 'memo';
    ui.memoOpen = store.newMemo();
    render(); $('#scroll').scrollTop = 0;
    $('#memo-text')?.focus({ preventScroll: true });
  },
  'memo-open'(el) { if (ui.memoOpen) closeMemo(); ui.memoOpen = el.dataset.id; render(); $('#scroll').scrollTo({ top: 0, behavior: 'smooth' }); },
  'memo-close': () => { closeMemo(); render(); },
  'memo-del'() {
    const id = ui.memoOpen; if (!id) return;
    const m = store.lists().memos.find((x) => x.id === id);
    if (m && String(m.text || '').trim() && !confirm('이 메모를 지울까요?')) return;
    clearTimeout(memoTimer); ui.memoDraft = null;
    store.delMemo(id); ui.memoOpen = null; sync.changed();
  },
  'memo-color'(el) {
    const id = ui.memoOpen, m = store.lists().memos.find((x) => x.id === id);
    if (!m) return;
    const text = ui.memoDraft?.text ?? m.text;
    clearTimeout(memoTimer); ui.memoDraft = null;
    store.putMemo(id, { text, color: el.dataset.c || null }); sync.changed();
  },

  'stats-mode': (el) => { ui.statsMode = el.dataset.v; ui.statsSel = null; render(); },
  bar: (el) => { ui.statsSel = Number(el.dataset.i); render(); },

  theme: (el) => setLook({ theme: el.dataset.v }),
  accent: (el) => setLook({ accent: el.dataset.v }),
  refresh: () => sync.refresh(true),
  retry: () => sync.retry(),
  login() { try { drive.signIn(); } catch (e) { ui.loginError = e.message; render(); } },
  async logout() {
    const n = store.get().ops.length;
    if (!confirm('로그아웃하면 이 폰에 받은 기록을 지워요.' + (n ? `\n아직 못 올린 ${n}개도 사라져요.` : '') + '\n로그아웃할까요?')) return;
    await drive.signOut(); store.reset(); ui.sheet = null; ui.start = 1; render();
  },
  'leave-demo'() { store.reset(); ui.sheet = null; ui.start = 1; render(); },

  'start-next': () => { ui.start = 1; render(); },
  demo() { sync.startDemo(); ui.start = 3; render(); },
  async 'start-check'() { ui.checking = true; render(); await sync.refresh(true); ui.checking = false; ui.start = store.get().snapshot ? 3 : 2; render(); },
  'start-memo'() { store.set({ startDone: true }); ui.start = null; ui.tab = 'memo'; render(); },
  'start-done'() { store.set({ startDone: true }); ui.start = null; ui.tab = 'main'; render(); }
};

function readForm() {
  if (!ui.form) return;
  const t = $('#ev-title'), h = $('#ev-time');
  if (t) ui.form.title = t.value;
  if (h) ui.form.time = h.value;
}

document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-act]');
  if (!el || el.disabled) return;
  const fn = ACTS[el.dataset.act];
  if (fn) { e.preventDefault(); fn(el); }
});
document.addEventListener('input', (e) => {
  if (e.target.id === 'memo-text' && ui.memoOpen) {
    const m = store.lists().memos.find((x) => x.id === ui.memoOpen);
    ui.memoDraft = { id: ui.memoOpen, text: e.target.value, color: m?.color || null };
    clearTimeout(memoTimer);
    memoTimer = setTimeout(flushMemo, 700);
  } else if (e.target.id === 'ev-title' || e.target.id === 'ev-time') readForm();
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && e.target.id === 'ev-title') { e.preventDefault(); ACTS['form-save'](); }
  if (e.key === 'Escape' && ui.sheet) { ui.sheet = null; render(); }
});
// 메모 칸에서 나가면(다른 곳 누름) 바로 저장
document.addEventListener('focusout', (e) => { if (e.target.id === 'memo-text') { flushMemo(); setTimeout(() => { if (!typing()) render(); }, 0); } });
window.addEventListener('pagehide', flushMemo);

// ── 시작 ──────────────────────────────────────────────────────────────

function boot() {
  const back = drive.handleRedirect();
  const S = store.get();
  const silentTried = Number(sessionStorage.getItem('awi.silentTried') || 0);
  const wasSilent = Date.now() - silentTried < 120_000;

  if (back?.ok) {
    if (S.mode !== 'drive') store.set({ mode: 'drive', snapshot: null, snapshotModified: null, ops: [], rev: 0, pushedRev: 0 });
    if (!store.get().startDone) { ui.start = 2; ui.checking = true; sync.refresh(true).then(() => { ui.checking = false; ui.start = store.get().snapshot ? 3 : 2; render(); }); }
  } else if (back?.error && !wasSilent) {
    ui.loginError = back.error === 'access_denied' ? '로그인을 취소했어요. 다시 눌러 주세요.' : back.error === 'scope' ? '드라이브 권한을 허락해야 이어져요.' : '로그인하지 못했어요(' + back.error + ').';
    ui.start = 1;
  } else if (!S.startDone || !S.mode) {
    ui.start = isIOS && !standalone() ? 0 : 1;
    if (S.mode === 'demo') ui.start = 3;
  } else if (S.mode === 'drive' && !drive.token() && drive.hadToken() && navigator.onLine && !wasSilent && drive.configured()) {
    // 토큰은 1시간짜리 — 열 때 화면 없이 다시 받아 옴(이미 허락한 계정이면 바로 돌아옴)
    drive.signIn({ silent: true });
    return;
  }
  render();
  store.subscribe(() => render());
  sync.onStatus(() => render());
  onSystemThemeChange(() => { lookKey = ''; render(); });
  calSwipe();
  if (store.get().mode === 'demo') store.demoMerge();   // 예시에서 남은 작업이 있으면 바로 합침
  sync.startLoop();

  // 지금 그리는 시간 — 1초마다 숫자만
  setInterval(() => {
    const snap = store.get().snapshot;
    if (ui.tab === 'main' && snap?.now) {
      const el = document.querySelector('[data-live]');
      if (el && el.dataset.live !== '') el.textContent = hms(Number(el.dataset.live) + mainView.liveExtra(snap));
    }
  }, 1000);
  setInterval(() => { if (!typing() && !ui.sheet) render(); }, 30_000);   // '3분 전' 같은 글자

  if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch((e) => console.warn('오프라인 준비 못 함', e));
}

boot();
