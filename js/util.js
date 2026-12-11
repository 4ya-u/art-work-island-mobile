// 작은 도구들 — 글자 이스케이프, 시간 표시, 날짜 계산

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const pad = (n) => String(n).padStart(2, '0');

// 초 → '1:42' (시:분)
export const hm = (sec) => { const m = Math.round((sec || 0) / 60); return Math.floor(m / 60) + ':' + pad(m % 60); };
// 초 → '1:42:18'
export const hms = (sec) => { sec = Math.max(0, Math.floor(sec || 0)); return Math.floor(sec / 3600) + ':' + pad(Math.floor(sec / 60) % 60) + ':' + pad(sec % 60); };
// 초 → '1시간 5분' / '20분' / '0분'
export const long = (sec) => {
  const m = Math.round((sec || 0) / 60), h = Math.floor(m / 60), r = m % 60;
  return (h ? h + '시간' : '') + (h && r ? ' ' : '') + (r || !h ? r + '분' : '');
};

export const WD = ['일', '월', '화', '수', '목', '금', '토'];

// 날짜 문자열 'YYYY-MM-DD' ↔ Date(그 날 자정, 이 기기 시간대)
export const ymd = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
export const parseYmd = (s) => { const [y, m, d] = String(s).split('-').map(Number); return new Date(y, m - 1, d); };
export const addDays = (s, n) => { const d = parseYmd(s); d.setDate(d.getDate() + n); return ymd(d); };
export const todayYmd = () => ymd(new Date());
export const daysBetween = (a, b) => Math.round((parseYmd(b) - parseYmd(a)) / 86400000);

// ISO 8601 + 시간대(기기 기준) — '2026-12-11T21:40:00+09:00'
export const isoNow = (d = new Date()) => {
  const off = -d.getTimezoneOffset(), sign = off >= 0 ? '+' : '-', a = Math.abs(off);
  return ymd(d) + 'T' + pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds()) + sign + pad(Math.floor(a / 60)) + ':' + pad(a % 60);
};

// 지난 시각 → '방금' · '3분 전' · '오늘 09:30' · '어제 22:40' · '12월 9일'
export const rel = (iso, now = Date.now()) => {
  if (!iso) return '';
  const t = new Date(iso), diff = (now - t) / 1000;
  if (isNaN(t)) return '';
  if (diff < 60) return '방금';
  if (diff < 3600) return Math.floor(diff / 60) + '분 전';
  const today = todayYmd(), day = ymd(t), clock = pad(t.getHours()) + ':' + pad(t.getMinutes());
  if (day === today) return '오늘 ' + clock;
  if (day === addDays(today, -1)) return '어제 ' + clock;
  return (t.getMonth() + 1) + '월 ' + t.getDate() + '일';
};
// '3분 전' · '2시간 전' · '3일 전' (칩용 짧은 꼴)
export const ago = (iso, now = Date.now()) => {
  const s = (now - new Date(iso)) / 1000;
  if (!(s >= 0)) return '';
  if (s < 60) return '방금';
  if (s < 3600) return Math.floor(s / 60) + '분 전';
  if (s < 86400) return Math.floor(s / 3600) + '시간 전';
  return Math.floor(s / 86400) + '일 전';
};

export const uuid = () => (crypto.randomUUID ? crypto.randomUUID()
  : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => { const r = Math.random() * 16 | 0; return (c === 'x' ? r : (r & 3 | 8)).toString(16); }));

// 두 색 섞기(#RRGGBB) — p는 a의 비율
export const mixHex = (a, b, p) => {
  const x = parseInt(a.slice(1), 16), y = parseInt(b.slice(1), 16);
  return '#' + [16, 8, 0].map((s) => Math.round((x >> s & 255) * p + (y >> s & 255) * (1 - p)).toString(16).padStart(2, '0')).join('');
};
