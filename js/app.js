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
import * as friendsView from './views/friends.js';
import * as friends from './friends.js';
import * as panels from './views/panels.js';
import { openZoom } from './views/zoom.js';
import { calm, EASE, pressFx, pressEcho, ghostOut, segsBefore, segsAfter, keysOf, popNew, pressedOf, popPressed, slideIn, clipOf, CLIP_FULL } from './motion.js';

const $ = (s) => document.querySelector(s);
const TABS = ['main', 'cal', 'memo', 'stats', 'friends'];   // 친구는 PC에서 친구 기능을 켰을 때만(pc.json friends)
const TITLES = { main: '프로젝트', cal: '캘린더', memo: '메모', stats: '통계', friends: '친구' };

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
  const go = () => { store.setPrefs({ theme: cur.theme, accent: cur.accent, ...p, lookAt: isoNow() }); sync.changed(); render(); };
  if (document.startViewTransition && !calm()) document.startViewTransition(go); else go();   // 색이 부드럽게 넘어감
}

// 캘린더 — 고른 날의 일정 판이 살짝 올라옴
function dayFx() { slideIn($('#scroll').querySelectorAll('.day-head, .form, .evs'), { dy: 10, ms: 320, stagger: 40 }); }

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

// 판 — 아무 곳이나 잡고 아래로 끌면 따라 내려오고, 충분히(또는 빨리) 내리면 닫힘. 내용이 맨 위일 때만(아니면 스크롤)
function sheetDrag() {
  const box = $('#sheet');
  let g = null, eatUntil = 0;
  const start = (x, y, t, target) => {
    const sc = target.closest('.sheet');
    g = sc && !target.closest('input, textarea, select') ? { sc, x, y, on: null, off: 0, hist: [[t, y]] } : null;
  };
  const move = (x, y, t, e) => {
    if (!g) return;
    const dx = x - g.x, dy = y - g.y;
    if (g.on === null) {                                   // 첫 움직임에서 정함 — 늦게 정하면 브라우저가 스크롤로 가져가 버림
      if (!dx && !dy) return;
      if (dy <= 0 || Math.abs(dx) > dy * 1.5 || g.sc.scrollTop > 0) { g = null; return; }
      g.on = true; g.sc.style.transition = 'none';
    }
    if (e.cancelable) e.preventDefault();
    g.off = Math.max(0, dy);
    g.hist.push([t, y]); if (g.hist.length > 5) g.hist.shift();
    g.sc.style.transform = g.off ? `translateY(${g.off}px)` : '';
  };
  const end = (t, cancel) => {
    const s = g; g = null;
    if (!s?.on) return;
    if (s.off > 5) eatUntil = t + 400;                     // 끈 뒤의 클릭은 버튼 누름으로 치지 않음
    const [t0, y0] = s.hist[0], v = (s.hist[s.hist.length - 1][1] - y0) / Math.max(1, t - t0);   // px/ms
    if (!cancel && (s.off > 110 || (v > 0.5 && s.off > 20))) { ui.sheet = null; render(); return; }   // 복제본이 지금 자리에서 마저 내려감
    s.sc.style.transition = `transform .28s ${EASE}`; s.sc.style.transform = '';
  };
  box.addEventListener('touchstart', (e) => { const p = e.touches[0]; if (e.touches.length === 1) start(p.clientX, p.clientY, e.timeStamp, e.target); else g = null; }, { passive: true });
  box.addEventListener('touchmove', (e) => { const p = e.touches[0]; move(p.clientX, p.clientY, e.timeStamp, e); }, { passive: false });
  box.addEventListener('touchend', (e) => end(e.timeStamp, false));
  box.addEventListener('touchcancel', (e) => end(e.timeStamp, true));
  // 마우스(PC에서 열어 볼 때)
  box.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse' && e.button === 0) start(e.clientX, e.clientY, e.timeStamp, e.target); });
  window.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' && g) move(e.clientX, e.clientY, e.timeStamp, e); });
  window.addEventListener('pointerup', (e) => { if (e.pointerType === 'mouse') end(e.timeStamp, false); });
  box.addEventListener('click', (e) => { if (e.timeStamp < eatUntil) { e.stopPropagation(); e.preventDefault(); eatUntil = 0; } }, true);
}

let lookKey = '';
function applyTheme() {
  const S = store.get(), look = resolveLook(S.prefs, S.snapshot?.look);
  const key = look.dark + look.accent;
  if (key !== lookKey) { lookKey = key; applyLook(look); }
}

function ctx() {
  const S = store.get();
  return { refreshing: ui.refreshing, look: resolveLook(S.prefs, S.snapshot?.look), pending: S.ops.length, writtenAt: S.snapshot?.writtenAt, lastPush: S.lastPush, mode: S.mode, prefs: S.prefs, hasToken: !!drive.token(), bytes: sync.folderBytes() };
}

function head() {
  const S = store.get(), c = panels.chip(sync.getStatus(), ctx());
  let sub = '';
  if (ui.tab === 'main') sub = `<div class="sub-note">${I.lock}<span>보기만 — 고치기는 PC 아일랜드에서</span></div>`;
  else if (ui.tab === 'cal') sub = `<div class="sub-note edit">${I.pen}<span>편집 가능 — 드라이브에 바로 저장돼요</span></div>`;
  else if (ui.tab === 'memo') sub = `<div class="sub-note edit">${I.pen}<span>편집 가능 — 쓰는 대로 저장돼요</span></div><button class="cta" data-act="memo-new">${I.plus}새 메모</button>`;
  else if (ui.tab === 'friends') sub = `<div class="sub-note">${I.lock}<span>보기만 — 친구 PC가 올린 기록</span></div>`;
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
  if (ui.tab === 'friends') {
    const P = friends.people(snap, friends.dataFor(snap), { extra: mainView.liveExtra(snap), live: mainView.liveNow(snap) });
    return friendsView.render(snap, P, { keyless: !friends.configured(), readAt: friends.lastRead(), demo: !!snap?.demo });
  }
  return statsView.render(snap, ui);
}

const typing = () => { const a = document.activeElement; return !!(a && a.closest('#scroll') && /^(INPUT|TEXTAREA)$/.test(a.tagName)); };

let shownTab = null;
function render() {
  applyTheme();
  // 친구 탭 — PC에서 친구 기능을 켰을 때만. 꺼졌는데 친구 탭에 있으면 프로젝트로
  const frOn = !!friends.friendsOf(store.get().snapshot);
  if (!frOn && ui.tab === 'friends') ui.tab = 'main';
  const tabs = $('#tabs'), frBtn = tabs.querySelector('[data-tab="friends"]');
  if (frBtn.hidden === frOn) { frBtn.hidden = !frOn; tabs.classList.toggle('five', frOn); }
  // 헤더 — 칩 · 띠가 바뀌면 살짝 움직임, 고른 칸 표시는 미끄러짐
  const hd = $('#head'), chip0 = hd.querySelector('.chip')?.textContent, ban0 = hd.querySelector('.banner')?.textContent;
  const hSeg = segsBefore(hd), hPr = pressedOf(hd);
  hd.innerHTML = head();
  segsAfter(hd, hSeg); popPressed(hd, hPr);
  const chip = hd.querySelector('.chip');
  if (chip && chip0 != null && chip.textContent !== chip0 && !calm()) {
    chip.animate([{ scale: '.92' }, { scale: '1' }], { duration: 420, easing: 'cubic-bezier(.3,1.6,.5,1)' });
    slideIn(chip.querySelectorAll('span'), { dy: 5, ms: 260 });
  }
  const ban = hd.querySelector('.banner');
  if (ban && ban.textContent !== ban0) slideIn([ban], { dy: -8, ms: 320 });
  // 본문
  const sc = $('#scroll'), same = shownTab === ui.tab;
  if (!typing()) {
    const keys = same ? keysOf(sc) : null, pr = same ? pressedOf(sc) : null;
    const ed = sc.querySelector('.meditor.full'), closing = ed && ui.memoOpen !== ed.dataset.id;
    const ghost = closing ? ghostOut(ed, null, 420) : null;   // 닫히는 메모 — 카드 자리로 줄어듦
    sc.innerHTML = body();
    if (ghost) memoCloseFx(ghost, ed.dataset.id);
    popNew(sc, keys); popPressed(sc, pr);
  }
  shownTab = ui.tab;
  ui.memoAnim = false;                                   // 메모는 처음 열 때만 올라오는 움직임
  sc.classList.toggle('locked', ui.tab === 'memo' && !!ui.memoOpen);   // 메모가 화면을 덮는 동안 뒤는 안 움직임
  // 아래 탭 — 표시는 다시 그리지 않고 옮기기만 해서 미끄러지게
  const i = TABS.indexOf(ui.tab);
  $('#tabs .tab-ind').style.transform = `translateX(${i * (frOn ? 66 : 78)}px)`;   // 칸 폭 + 틈 2(app.css #tabs)
  document.querySelectorAll('#tabs button').forEach((b) => { if (b.dataset.tab === ui.tab) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
  // 판
  const S = store.get();
  let sh = '';
  if (ui.sheet?.kind === 'project') sh = mainView.sheet(S.snapshot, ui.sheet.id);
  else if (ui.sheet?.kind === 'sync') sh = panels.syncSheet(sync.getStatus(), ctx());
  const box = $('#sheet'), k = JSON.stringify(ui.sheet);
  if (box.dataset.k !== k || sh !== box.dataset.html) {
    const still = box.dataset.k === k && sh, top = box.querySelector('.sheet')?.scrollTop || 0;   // 같은 판이 열린 채 내용만 바뀜 — 다시 솟아오르지 않게
    const bSeg = segsBefore(box), bPr = pressedOf(box);
    if (!sh && box.firstElementChild) ghostOut(box.firstElementChild, 'leaving', 320);   // 닫힘 — 아래로 내려감
    box.innerHTML = sh; box.dataset.k = k; box.dataset.html = sh;
    if (still) {
      box.firstElementChild?.classList.add('still'); const el = box.querySelector('.sheet'); if (el) el.scrollTop = top;
      segsAfter(box, bSeg); popPressed(box, bPr);
    }
  }
  // 첫 화면 — 같은 단계면 다시 움직이지 않음, 단계가 바뀌면 카드가 옆으로 넘어감, 끝나면 흐려지며 사라짐
  const st = $('#start'), sh2 = ui.start == null ? '' : panels.start(ui.start, startCtx());
  if (st.dataset.html !== sh2) {
    const old = st.firstElementChild, step0 = st.dataset.step, step = String(ui.start ?? '');
    if (old && !sh2) ghostOut(old, 'leaving', 380);
    else if (old && step0 !== step) ghostOut(old.querySelector('.start-card'), 'card-out', 340, true);
    st.innerHTML = sh2; st.dataset.html = sh2; st.dataset.step = step;
    if (old && st.firstElementChild) st.firstElementChild.classList.add(step0 !== step ? 'step' : 'still');
  }
  document.body.classList.toggle('no-tabs', ui.start != null);
}

// 메모 — 카드에서 커지며 열리고, 닫으면 카드 자리로 줄어듦
function memoGrowFrom(rect) {
  const ed = $('#scroll .meditor.full');
  if (!ed || !rect || calm()) return;
  ed.classList.remove('enter');
  ed.animate([{ clipPath: clipOf(rect, ed), opacity: 0.6 }, { clipPath: CLIP_FULL, opacity: 1 }], { duration: 440, easing: EASE });
  slideIn(ed.querySelectorAll('.top, textarea, .foot'), { dy: 8, ms: 320, delay: 110 });
}
function memoCloseFx(g, id) {
  const card = [...$('#scroll').querySelectorAll('.mcard')].find((c) => c.dataset.id === id);
  if (!card) { g.classList.add('leaving'); return; }
  const r = card.getBoundingClientRect();
  g.animate([{ clipPath: CLIP_FULL, opacity: 1 }, { clipPath: clipOf(r, g), opacity: 0.4 }], { duration: 380, easing: EASE, fill: 'forwards' });
  g.querySelectorAll('.top, textarea, .foot').forEach((n) => n.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, fill: 'forwards' }));
  card.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 220, delay: 240, fill: 'backwards' });
}

// 통계 — 막대가 자라며 들어옴
function growStats() {
  if (calm()) return;
  document.querySelectorAll('#scroll .bars .b').forEach((b, i) => b.animate([{ transform: 'scaleY(0)' }, { transform: 'none' }], { duration: 560, delay: 60 + i * 35, easing: EASE, fill: 'backwards' }));
  document.querySelectorAll('#scroll .byp .bar i, #scroll .goal i').forEach((b, i) => b.animate([{ transform: 'scaleX(0)' }, { transform: 'none' }], { duration: 620, delay: 120 + i * 40, easing: EASE, fill: 'backwards' }));
  document.querySelectorAll('#scroll .hours i').forEach((c, i) => c.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300, delay: 100 + i * 12, fill: 'backwards' }));
}

// 친구 — 막대가 자라고 표 칸이 차례로
function growFriends() {
  if (calm()) return;
  document.querySelectorAll('#scroll .ftrow u s').forEach((b, i) => b.animate([{ transform: 'scaleX(0)' }, { transform: 'none' }], { duration: 620, delay: 80 + i * 45, easing: EASE, fill: 'backwards' }));
  document.querySelectorAll('#scroll .fwtab td.c').forEach((c, i) => c.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260, delay: 120 + i * 6, fill: 'backwards' }));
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
  if (document.activeElement?.id === 'memo-text') document.activeElement.blur();   // 글 칸에 커서가 남아 있으면 화면을 다시 못 그림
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
    const d = TABS.indexOf(el.dataset.tab) > TABS.indexOf(ui.tab) ? 1 : -1;
    ui.tab = el.dataset.tab; localStorage.setItem('awi.tab', ui.tab);
    render(); $('#scroll').scrollTop = 0;
    slideIn($('#scroll').children, { dx: 26 * d, dy: 0, ms: 380 });   // 누른 탭 쪽에서 밀려 들어옴
    slideIn($('#head').querySelectorAll('h1, .sub'), { dx: 12 * d, dy: 0, ms: 320 });
    if (ui.tab === 'stats') growStats();
    if (ui.tab === 'friends') { growFriends(); friends.refresh(store.get().snapshot); }
  },
  view: (el) => { if (store.get().prefs.view === el.dataset.v) return; store.setPrefs({ view: el.dataset.v }); slideIn($('#scroll').querySelectorAll('.pcard, .prow'), { dy: 8, ms: 300, stagger: 18 }); },
  project: (el) => { ui.sheet = { kind: 'project', id: el.dataset.id }; render(); },
  'close-sheet': () => { ui.sheet = null; render(); },
  zoom(el) {   // 그림 크게 보기 — 작은 그림 먼저, 큰 그림(preview)은 받는 대로
    const p = (store.get().snapshot?.projects || []).find((x) => String(x.id) === el.dataset.id);
    if (!p) return;
    openZoom({ name: p.name, thumb: p.thumb && sync.thumbUrls[p.thumb], load: () => sync.previewUrl(p.preview || p.thumb), from: el.querySelector('img') || el });
  },
  'sync-sheet': () => { ui.sheet = { kind: 'sync' }; render(); },

  day: (el) => { if (ui.calSel === el.dataset.day) return; ui.calSel = el.dataset.day; ui.form = null; render(); dayFx(); },
  'cal-today': () => { ui.calSel = todayYmd(); ui.calMonth = null; render(); dayFx(); },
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

  'memo-new'(el) {
    if (ui.memoOpen) closeMemo();
    if (ui.tab !== 'memo') ui.tab = 'memo';
    const r = el?.getBoundingClientRect?.();
    ui.memoOpen = store.newMemo(); ui.memoAnim = !r;
    render(); memoGrowFrom(r);
    $('#memo-text')?.focus({ preventScroll: true });
  },
  'memo-open'(el) { if (ui.memoOpen) closeMemo(); const r = el.getBoundingClientRect(); ui.memoOpen = el.dataset.id; render(); memoGrowFrom(r); },
  'memo-close': () => { closeMemo(); render(); },
  'memo-del'() {
    const id = ui.memoOpen; if (!id) return;
    if (document.activeElement?.id === 'memo-text') document.activeElement.blur();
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
    const ta = $('#memo-text'), had = document.activeElement === ta, sel = ta ? [ta.selectionStart, ta.selectionEnd] : null;
    const bg0 = $('#scroll .meditor.full')?.style.background, pr = pressedOf($('#scroll'));
    store.putMemo(id, { text, color: el.dataset.c || null }); sync.changed();
    $('#scroll').innerHTML = body();
    const ed = $('#scroll .meditor.full');
    if (ed && bg0 && !calm()) ed.animate([{ background: bg0 }, { background: ed.style.background }], { duration: 320, easing: 'ease' });
    popPressed($('#scroll'), pr);                       // 쓰는 중이어도 색은 바로 바꿔 보여 줌
    if (had) { const t = $('#memo-text'); t?.focus({ preventScroll: true }); t?.setSelectionRange(...sel); }   // 커서 · 키보드 그대로
  },

  'stats-mode': (el) => { if (ui.statsMode === el.dataset.v) return; ui.statsMode = el.dataset.v; ui.statsSel = null; render(); growStats(); },
  bar: (el) => { ui.statsSel = Number(el.dataset.i); render(); },

  theme: (el) => setLook({ theme: el.dataset.v }),
  accent: (el) => setLook({ accent: el.dataset.v }),
  async refresh() {
    if (ui.refreshing === 'busy') return;
    clearTimeout(ui.refreshTimer);
    ui.refreshing = 'busy'; render();
    const t0 = Date.now();
    await sync.refresh(true);
    await new Promise((r) => setTimeout(r, Math.max(0, 600 - (Date.now() - t0))));   // 너무 빨리 끝나도 돈 것이 보이게
    ui.refreshing = ['error', 'offline', 'login'].includes(sync.getStatus().kind) ? 'fail' : 'done'; render();
    ui.refreshTimer = setTimeout(() => { ui.refreshing = null; render(); }, 1800);
  },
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
  if (fn) { e.preventDefault(); fn(el); pressEcho(el); }
});
// 강조색 직접 고르기 — 고르는 동안은 색만 미리 보이고(저장 · 다시 그리기 없음), 다 고르면 저장해 PC로도 감
document.addEventListener('input', (e) => {
  if (!e.target.matches('[data-look-pick]')) return;
  const S = store.get();
  applyLook({ ...resolveLook(S.prefs, S.snapshot?.look), accent: e.target.value.toUpperCase() });
  const dot = e.target.previousElementSibling; if (dot) dot.style.setProperty('--c', e.target.value);
});
document.addEventListener('change', (e) => {
  if (!e.target.matches('[data-look-pick]')) return;
  lookKey = '';                                          // 미리 보기로 바꾼 색을 저장된 값으로 다시 맞춤
  setLook({ accent: e.target.value.toUpperCase() });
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
// 메모 화면의 버튼은 눌러도 글 칸 포커스를 뺏지 않음(뺏기면 화면이 다시 그려져 누른 것이 사라짐)
document.addEventListener('mousedown', (e) => { if (e.target.closest('.meditor .swatches button')) e.preventDefault(); });
document.addEventListener('focusout', (e) => { if (e.target.id === 'memo-text') { flushMemo(); setTimeout(() => { if (!typing()) render(); }, 0); } });
window.addEventListener('pagehide', flushMemo);

// ── 시작 ──────────────────────────────────────────────────────────────

function boot() {
  const back = drive.handleRedirect();
  const S = store.get();
  const silentTried = Number(sessionStorage.getItem('awi.silentTried') || 0);
  const wasSilent = Date.now() - silentTried < 120_000;

  if (back?.ok) {
    if (S.mode !== 'drive') store.set({ mode: 'drive', phoneId: store.newPhoneId(), snapshot: null, snapshotModified: null, ops: [], rev: 0, pushedRev: 0 });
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
  pressFx();
  store.subscribe(() => render());
  sync.onStatus(() => render());
  friends.onChange(() => { if (ui.tab === 'friends' && !typing()) render(); });
  onSystemThemeChange(() => { lookKey = ''; render(); });
  calSwipe();
  sheetDrag();
  // 키보드가 올라오면 보이는 높이만큼만(화면 가득 메모의 아래 칸이 키보드에 안 가리게)
  const vv = window.visualViewport;
  if (vv) {
    const fitVV = () => { const r = document.documentElement.style; r.setProperty('--vvh', vv.height + 'px'); r.setProperty('--vvt', vv.offsetTop + 'px'); };
    vv.addEventListener('resize', fitVV); vv.addEventListener('scroll', fitVV); fitVV();
  }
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
  // 친구 — 친구 탭을 보는 동안만 읽음(5초 간격 · 물러나기는 friends.js가 지킴)
  const frTick = () => { if (ui.tab === 'friends' && document.visibilityState === 'visible') friends.refresh(store.get().snapshot); };
  setInterval(frTick, 1000);
  document.addEventListener('visibilitychange', frTick);
  frTick();

  if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch((e) => console.warn('오프라인 준비 못 함', e));
}

boot();
