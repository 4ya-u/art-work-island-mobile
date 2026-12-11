// 움직임 — 이 앱은 바뀔 때마다 innerHTML로 다시 그리므로 CSS 전환만으로는 안 움직임.
// 그래서: 누름(Web Animations) · 사라지는 것(복제본을 남겨 빠져나가게) · 고른 칸 표시(전 자리에서 새 자리로) · 새로 생긴 항목(톡 나타남)
// 기기의 '동작 줄이기'가 켜져 있으면 모두 끔
export const EASE = 'cubic-bezier(.22,1,.36,1)';
export const calm = () => !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);

// ── 누르면 살짝 작아졌다가 튕겨 돌아옴(큰 것은 덜) ──
export function pressFx() {
  const held = new Map();
  document.addEventListener('pointerdown', (e) => {
    if (calm() || e.button > 0) return;
    const el = e.target.closest('button, [data-act], a, label.pick');
    if (!el || el.disabled || el.classList.contains('close-area') || el.closest('.zoom-view')) return;
    const r = el.getBoundingClientRect(), area = r.width * r.height;
    const s = area > 30000 ? 0.98 : area > 6000 ? 0.96 : 0.9;
    el.animate([{ scale: '1' }, { scale: String(s) }], { duration: 120, easing: 'ease-out', fill: 'forwards' });
    held.set(e.pointerId, el);
  }, { passive: true });
  const up = (e) => {
    const el = held.get(e.pointerId);
    if (!el) return;
    held.delete(e.pointerId);
    const cur = getComputedStyle(el).scale;
    el.getAnimations().forEach((a) => { if (a.effect?.getKeyframes?.().some((k) => 'scale' in k)) a.cancel(); });
    if (el.isConnected) el.animate([{ scale: cur === 'none' ? '1' : cur }, { scale: '1' }], { duration: 380, easing: 'cubic-bezier(.3,1.6,.5,1)' });
  };
  document.addEventListener('pointerup', up, { passive: true });
  document.addEventListener('pointercancel', up, { passive: true });
}

// ── 누른 버튼이 다시 그려져 새것으로 바뀌었으면, 새것이 눌렸다 돌아오는 움직임을 이어받음 ──
export function pressEcho(el) {
  if (calm() || el.isConnected || !el.dataset.act) return;
  const id = el.dataset.v ?? el.dataset.id ?? el.dataset.day ?? el.dataset.c ?? el.dataset.tab;
  const n = [...document.querySelectorAll(`[data-act="${CSS.escape(el.dataset.act)}"]`)]
    .find((x) => (x.dataset.v ?? x.dataset.id ?? x.dataset.day ?? x.dataset.c ?? x.dataset.tab) === id);
  if (n && !n.closest('.zoom-view')) n.animate([{ scale: '.94' }, { scale: '1' }], { duration: 380, easing: 'cubic-bezier(.3,1.6,.5,1)' });
}

// ── 지워질 요소의 복제본을 남겨 빠져나가는 움직임을 보여 줌 ──
// cls: CSS 애니메이션 이름표(.leaving 등) — 없으면 부른 쪽이 직접 움직임
// place: 원래 자리에 고정해서 남김(흐름 안에 있던 요소일 때)
export function ghostOut(el, cls = 'leaving', ms = 320, place = false) {
  if (!el || calm()) return null;
  const r = place ? el.getBoundingClientRect() : null;
  const g = el.cloneNode(true);
  if (r) Object.assign(g.style, { position: 'fixed', left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px', margin: '0', zIndex: '45' });
  const src = el.querySelectorAll('textarea, input');
  g.querySelectorAll('textarea, input').forEach((t, i) => { t.value = src[i]?.value ?? t.value; });
  g.removeAttribute('id');
  g.querySelectorAll('[id]').forEach((n) => n.removeAttribute('id'));
  g.querySelectorAll('[data-act]').forEach((n) => n.removeAttribute('data-act'));
  g.classList.remove('enter', 'still', 'intro');
  if (cls) g.classList.add(cls);
  g.setAttribute('aria-hidden', 'true');
  g.style.pointerEvents = 'none';
  document.body.appendChild(g);
  const inner = el.querySelector('.sheet, .start-card');   // 스크롤 위치도 그대로
  if (inner) { const gi = g.querySelector('.sheet, .start-card'); if (gi) gi.scrollTop = inner.scrollTop; }
  setTimeout(() => g.remove(), ms);
  return g;
}

// ── 고른 칸 표시(.seg .ind): 다시 그려도 전 자리에서 새 자리로 미끄러지게 ──
const segKey = (s) => s.getAttribute('aria-label') || '';
export function segsBefore(root) {
  const m = new Map();
  root.querySelectorAll('.seg').forEach((s) => { const ind = s.querySelector('.ind'); if (ind) m.set(segKey(s), ind.style.transform); });
  return m;
}
export function segsAfter(root, before) {
  if (calm()) return;
  root.querySelectorAll('.seg').forEach((s) => {
    const ind = s.querySelector('.ind'), old = before.get(segKey(s));
    if (ind && old != null && old !== ind.style.transform) ind.animate([{ transform: old }, { transform: ind.style.transform }], { duration: 420, easing: EASE });
  });
}

// ── 새로 생긴 항목(data-key) 톡 나타남 ──
export const keysOf = (root) => new Set([...root.querySelectorAll('[data-key]')].map((n) => n.dataset.key));
export function popNew(root, before) {
  if (calm() || !before) return;
  root.querySelectorAll('[data-key]').forEach((n) => {
    if (!before.has(n.dataset.key)) n.animate([{ opacity: 0, scale: '.92' }, { opacity: 1, scale: '1' }], { duration: 360, easing: EASE });
  });
}

// ── 사각형(화면 좌표) ↔ 전체 화면 잘라 보이기 ──
export function clipOf(r, el) {
  const e = el.getBoundingClientRect(), v = (n) => Math.max(0, n) + 'px';
  return `inset(${v(r.top - e.top)} ${v(e.right - r.right)} ${v(e.bottom - r.bottom)} ${v(r.left - e.left)} round 16px)`;
}
export const CLIP_FULL = 'inset(0px 0px 0px 0px round 0px)';

// ── 눌림 상태(aria-pressed)가 새로 켜진 칸은 톡 튀게 ──
const pkey = (n) => (n.dataset.act || '') + '|' + (n.dataset.v ?? n.dataset.day ?? n.dataset.c ?? n.dataset.i ?? '');
export const pressedOf = (root) => new Set([...root.querySelectorAll('[aria-pressed="true"][data-act]')].map(pkey));
export function popPressed(root, before) {
  if (calm() || !before) return;
  root.querySelectorAll('[aria-pressed="true"][data-act]').forEach((n) => {
    if (before.has(pkey(n))) return;
    const t = n.firstElementChild && !n.classList.contains('seg-btn') ? n.firstElementChild : n;
    if (n.closest('.seg')) return;                       // 고른 칸 표시가 따로 미끄러짐
    t.animate([{ scale: '.8' }, { scale: '1' }], { duration: 420, easing: 'cubic-bezier(.3,1.7,.5,1)' });
  });
}

// ── 들어오는 내용 — 옆에서(dx) 또는 아래에서(dy) 살짝 ──
export function slideIn(els, { dx = 0, dy = 10, ms = 340, stagger = 0, delay = 0 } = {}) {
  if (calm()) return;
  [...els].forEach((el, i) => el.animate(
    [{ opacity: 0, transform: `translate(${dx}px, ${dy}px)` }, { opacity: 1, transform: 'none' }],
    { duration: ms, delay: delay + i * stagger, easing: EASE, fill: 'backwards' }));
}
