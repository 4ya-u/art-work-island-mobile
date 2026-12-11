// 화면 테마 · 강조색 — 아일랜드 web/css/base.css 색 이름 · 값과 core.js applyAccent 계산을 그대로 옮김

export const DEFAULT_ACCENT = '#7DE0D9';
export const ACCENTS = ['#7DE0D9', '#8FB8FF', '#B9A6FF', '#F5A3C7', '#FFB86B', '#9BE07D'];   // PC 아일랜드(core.js)와 같은 목록

const THEMES = {
  light: { surface: '#FAFAFC', card: '#FFFFFF', hi: '#EBEBEF', kpi: 'rgba(235,235,239,.65)', line: '#EEEEF2', art: '#F1F1F3', tabOn: '#FFFFFF',
    text: '#1B1B1D', text2: '#55555A', inactive: '#D5D5DA', accent: '#7DE0D9', accentD: '#3FC2B8', onAccent: '#1B1B1D',
    a1: 'rgba(125,224,217,.22)', a2: 'rgba(125,224,217,.45)', a3: 'rgba(125,224,217,.70)', a4: '#7DE0D9',
    // 경고색은 아일랜드 #A9761B보다 진하게 — 작은 글씨 대비 4.5:1
    warn: '#8A5F12', warnBg: 'rgba(169,118,27,.12)', danger: '#C0322E', dangerBg: 'rgba(192,50,46,.10)', sun: '#C0322E',
    badge: 'rgba(255,255,255,.92)', edge: 'rgba(255,255,255,1)', ring: 'rgba(0,0,0,.04)',
    shPill: '0 6px 18px rgba(20,24,40,.28)', shPanel: '0 14px 38px rgba(20,24,40,.30)', shCard: '0 6px 22px rgba(31,38,60,.06)', dim: 'rgba(20,24,32,.28)',
    glass: 'rgba(250,250,252,.72)', glassHi: 'rgba(255,255,255,.7)', glassEdge: 'rgba(255,255,255,.45)', memoRule: 'rgba(0,0,0,.06)', ink: 'rgba(27,27,29,.22)' },
  dark: { surface: '#1E2026', card: '#272930', hi: '#33363E', kpi: 'rgba(51,54,62,.7)', line: '#30333B', art: '#2A2C33', tabOn: '#3E414A',
    text: '#F4F5F7', text2: '#C4C7CF', inactive: '#4A4D58', accent: '#7DE0D9', accentD: '#5ED6CB', onAccent: '#0E1F1D',
    a1: 'rgba(125,224,217,.16)', a2: 'rgba(125,224,217,.32)', a3: 'rgba(125,224,217,.55)', a4: 'rgba(125,224,217,.85)',
    warn: '#E2AE55', warnBg: 'rgba(226,174,85,.14)', danger: '#FF7A7A', dangerBg: 'rgba(255,122,122,.14)', sun: '#FF7A7A',
    badge: 'rgba(30,32,38,.9)', edge: 'rgba(255,255,255,.07)', ring: 'rgba(255,255,255,.08)',
    shPill: '0 6px 18px rgba(0,0,0,.55)', shPanel: '0 14px 38px rgba(0,0,0,.6)', shCard: '0 6px 22px rgba(0,0,0,.22)', dim: 'rgba(0,0,0,.45)',
    glass: 'rgba(30,32,38,.72)', glassHi: 'rgba(255,255,255,.12)', glassEdge: 'rgba(255,255,255,.08)', memoRule: 'rgba(255,255,255,.08)', ink: 'rgba(255,255,255,.30)' }
};

const toHsl = ([r, g, b]) => {
  r /= 255; g /= 255; b /= 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
  if (!d) return [0, 0, l];
  const s = d / (1 - Math.abs(2 * l - 1));
  return [(mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4) * 60, s, l];
};
const fromHsl = ([h, s, l]) => {
  const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs((h / 60) % 2 - 1)), m = l - c / 2;
  const v = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return v.map((q) => Math.round((q + m) * 255));
};

// 강조색 하나에서 진한 색 · 옅은 단계(라이트 · 다크 따로)
export function tokens(dark, accent) {
  const t = Object.assign({ dark }, THEMES[dark ? 'dark' : 'light']);
  const hex = String(accent || '').toUpperCase();
  if (!/^#[0-9A-F]{6}$/.test(hex) || hex === DEFAULT_ACCENT) return t;
  const n = parseInt(hex.slice(1), 16), rgb = [n >> 16 & 255, n >> 8 & 255, n & 255];
  const [h, s, l] = toHsl(rgb), d = fromHsl([h, s, Math.max(0, l - (dark ? 0.06 : 0.16))]);
  const lum = (0.299 * rgb[0] + 0.587 * rgb[1] + 0.114 * rgb[2]) / 255, a = (x) => 'rgba(' + rgb.join(',') + ',' + x + ')';
  t.accent = hex; t.accentD = 'rgb(' + d.join(',') + ')'; t.onAccent = lum > 0.55 ? (dark ? '#0E1F1D' : '#1B1B1D') : '#FFFFFF';
  t.a1 = a(dark ? 0.16 : 0.22); t.a2 = a(dark ? 0.32 : 0.45); t.a3 = a(dark ? 0.55 : 0.70); t.a4 = dark ? a(0.85) : hex;
  return t;
}

const kebab = (k) => k.replace(/[A-Z]/g, (c) => '-' + c.toLowerCase());
const sysDark = () => !!(window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches);

// 테마 · 강조색은 PC와 하나 — 폰에서 바꾼 시각(prefs.lookAt)과 PC에서 바꾼 시각(look.at) 중 늦은 쪽
const when = (x) => (x ? Date.parse(x) || 0 : 0);
export const phoneLookWins = (prefs, pcLook) => !pcLook || (!!prefs.lookAt && when(prefs.lookAt) > when(pcLook.at));
export function resolveLook(prefs, pcLook) {
  const src = phoneLookWins(prefs, pcLook) ? prefs : pcLook;
  const theme = ['light', 'dark', 'system'].includes(src.theme) ? src.theme : 'system';
  return { dark: theme === 'dark' || (theme === 'system' && sysDark()), accent: String(src.accent || DEFAULT_ACCENT).toUpperCase(), theme };
}

let current = null;
export function applyLook(look) {
  const t = tokens(look.dark, look.accent), root = document.documentElement;
  for (const [k, v] of Object.entries(t)) if (typeof v === 'string') root.style.setProperty('--' + kebab(k), v);
  root.dataset.theme = look.dark ? 'dark' : 'light';
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.content = t.surface;
  current = t;
  return t;
}
export const T = () => current || tokens(false, DEFAULT_ACCENT);
export const onSystemThemeChange = (fn) => window.matchMedia && matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', fn);
