// 그림 크게 보기 — 작은 그림을 바로 띄우고 큰 그림이 오면 바꿈
// 두 손가락 · 두 번 톡 = 확대, 확대한 채 끌기 = 이동, 확대 안 한 채 아래로 밀기(휙 밀어도) · Esc = 닫기 — 닫기 버튼은 없음
import { esc } from '../util.js';
import { calm } from '../motion.js';

const MAX = 5, DOUBLE = 2.5;

export function openZoom({ name, thumb, load, from }) {
  const z = document.createElement('div');
  z.className = 'zoom-view';
  z.setAttribute('role', 'dialog');
  z.setAttribute('aria-label', (name || '그림') + ' 크게 보기');
  z.innerHTML = `<div class="zoom-stage"><img alt="${esc(name || '')}" draggable="false"></div>
    <div class="zoom-msg" aria-live="polite"></div>`;
  const img = z.querySelector('img'), msg = z.querySelector('.zoom-msg');
  if (thumb) img.src = thumb; else msg.textContent = '그림 받는 중…';
  document.body.appendChild(z);
  // 시계 밑 번짐도 검게 — iOS가 앱 바탕색(밝은색)으로 상태 표시줄 밑을 번지게 칠해서, 크게 보는 동안만 바탕 · theme-color를 검정으로
  const meta = document.querySelector('meta[name="theme-color"]'), meta0 = meta?.content;
  document.documentElement.classList.add('zooming'); if (meta) meta.content = '#000000';
  const unDark = () => { document.documentElement.classList.remove('zooming'); if (meta && meta0) meta.content = meta0; };

  // 누른 그림 자리에서 커지며 열리고, 닫을 때 그 자리로 돌아감
  const ease = 'cubic-bezier(.22,1,.36,1)';
  const flip = () => {
    if (!from?.isConnected || !img.naturalWidth || calm()) return null;
    const a = from.getBoundingClientRect(), b = img.getBoundingClientRect();
    if (!a.width || !b.width) return null;
    const k = Math.max(a.width / b.width, a.height / b.height);
    return `translate(${a.left + a.width / 2 - (b.left + b.width / 2)}px, ${a.top + a.height / 2 - (b.top + b.height / 2)}px) scale(${k})`;
  };
  if (thumb && !calm()) {
    const grow = () => { const t = flip(); if (t) img.animate([{ transform: t, borderRadius: '14px' }, { transform: 'none', borderRadius: '0' }], { duration: 420, easing: ease }); };
    if (img.complete && img.naturalWidth) grow(); else img.addEventListener('load', grow, { once: true });
  }

  Promise.resolve().then(load).then((url) => {
    if (!z.isConnected) return;
    if (url && url !== img.src) img.src = url;          // 크기가 같은 비율이라 확대 상태는 그대로
    msg.textContent = url || thumb ? '' : '아직 그림이 없어요';
  }).catch(() => { if (z.isConnected && !thumb) msg.textContent = '그림을 받지 못했어요'; });

  // ── 확대 · 이동 ──
  let s = 1, x = 0, y = 0;
  const W = () => z.clientWidth || innerWidth, H = () => z.clientHeight || innerHeight;   // 빈칸(--gap)만큼 늘어난 실제 크기
  const center = () => ({ cx: W() / 2, cy: H() / 2 });
  const fit = () => {
    if (s <= 1) { s = 1; x = 0; y = 0; return; }
    const mx = Math.max(0, (img.offsetWidth * s - W()) / 2), my = Math.max(0, (img.offsetHeight * s - H()) / 2);
    x = Math.min(mx, Math.max(-mx, x)); y = Math.min(my, Math.max(-my, y));
  };
  const show = (anim) => {
    img.style.transition = anim ? 'transform .28s cubic-bezier(.22,1,.36,1)' : 'none';
    img.style.transform = `translate(${x}px, ${y}px) scale(${s})`;
  };
  // (px, py) 화면 점이 그대로 있게 배율을 ns로
  const zoomAt = (ns, px, py, from = { s, x, y }) => {
    const { cx, cy } = center();
    const ux = (px - cx - from.x) / from.s, uy = (py - cy - from.y) / from.s;
    s = Math.min(MAX, Math.max(1, ns)); x = px - cx - s * ux; y = py - cy - s * uy;
  };

  const pts = new Map();
  let g = null, lastTap = 0;
  const begin = () => {
    const p = [...pts.values()];
    if (p.length >= 2) {
      const [a, b] = p;
      g = { mode: 'pinch', d: Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, s, x, y, mx: (a[0] + b[0]) / 2, my: (a[1] + b[1]) / 2 };
    } else if (p.length === 1) g = { mode: 'pan', sx: p[0][0], sy: p[0][1], x, y, t: performance.now(), moved: false };
    else g = null;
  };

  z.addEventListener('pointerdown', (e) => {
    try { z.setPointerCapture(e.pointerId); } catch (_) { /* 없어도 됨 */ }
    pts.set(e.pointerId, [e.clientX, e.clientY]);
    begin();
  });
  z.addEventListener('pointermove', (e) => {
    if (!pts.has(e.pointerId) || !g) return;
    pts.set(e.pointerId, [e.clientX, e.clientY]);
    const p = [...pts.values()];
    if (g.mode === 'pinch' && p.length >= 2) {
      const [a, b] = p, d = Math.hypot(a[0] - b[0], a[1] - b[1]);
      const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
      zoomAt(g.s * d / g.d, g.mx, g.my, g);
      x += mx - g.mx; y += my - g.my;                      // 두 손가락을 같이 옮기면 이동
      show(false);
    } else if (g.mode === 'pan') {
      const dx = e.clientX - g.sx, dy = e.clientY - g.sy;
      if (Math.abs(dx) + Math.abs(dy) > 6) g.moved = true;
      if (s > 1) { x = g.x + dx; y = g.y + dy; fit(); show(false); }
      else if (g.moved) {                                   // 확대 안 했으면 아래로 밀어 닫기
        y = Math.max(0, dy); show(false);
        const t = performance.now(); g.vy = (y - (g.py ?? 0)) / Math.max(1, t - (g.pt ?? g.t)); g.py = y; g.pt = t;   // 휙 미는 빠르기
        z.style.backgroundColor = `rgba(0,0,0,${Math.max(0.3, 1 - y / 400)})`;
      }
    }
  });
  const end = (e) => {
    if (!pts.has(e.pointerId)) return;
    pts.delete(e.pointerId);
    const was = g;
    if (was?.mode === 'pan' && pts.size === 0) {
      if (s <= 1 && (y > 110 || (y > 30 && (was.vy || 0) > 0.5)) && e.type !== 'pointercancel') { close(); return; }
      if (!was.moved && performance.now() - was.t < 300) {   // 톡
        const now = performance.now();
        if (now - lastTap < 320) { if (s > 1) { s = 1; x = 0; y = 0; } else zoomAt(DOUBLE, e.clientX, e.clientY); lastTap = 0; }
        else lastTap = now;
      }
    }
    if (s < 1.02) s = 1;
    fit(); show(true);
    z.style.backgroundColor = '';
    begin();                                               // 두 손가락 중 하나만 떼면 이어서 이동
  };
  z.addEventListener('pointerup', end);
  z.addEventListener('pointercancel', end);
  z.addEventListener('wheel', (e) => { e.preventDefault(); zoomAt(s * Math.exp(-e.deltaY / 300), e.clientX, e.clientY); fit(); show(false); }, { passive: false });

  const onKey = (e) => { if (e.key === 'Escape') close(); };
  function close() {
    document.removeEventListener('keydown', onKey);
    unDark();
    const t = s === 1 && x === 0 && y === 0 ? flip() : null;
    if (t) {                                               // 제자리에서 닫으면 그림이 원래 칸으로 줄어듦
      msg.style.opacity = '0';
      z.animate([{ backgroundColor: '#000' }, { backgroundColor: 'rgba(0,0,0,0)' }], { duration: 320, easing: 'ease', fill: 'forwards' });
      img.animate([{ transform: 'none' }, { transform: t, borderRadius: '14px' }], { duration: 340, easing: ease, fill: 'forwards' });
      setTimeout(() => z.remove(), 330);
    } else if (s === 1 && y > 0 && !calm()) {              // 아래로 끌어 닫으면 그대로 아래로 빠짐
      msg.style.opacity = '0';
      z.animate([{ backgroundColor: getComputedStyle(z).backgroundColor }, { backgroundColor: 'rgba(0,0,0,0)' }], { duration: 260, easing: 'ease', fill: 'forwards' });
      img.animate([{ transform: img.style.transform }, { transform: `translate(${x}px, ${H()}px)` }], { duration: 280, easing: 'cubic-bezier(.4,0,.9,.6)', fill: 'forwards' });
      setTimeout(() => z.remove(), 270);
    } else {
      z.classList.add('closing');
      setTimeout(() => z.remove(), 180);
    }
  }
  document.addEventListener('keydown', onKey);
  return close;
}
