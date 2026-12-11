// 선 아이콘(캔버스 디자인과 같은 모양)
const s = (d, cls = '') => `<svg viewBox="0 0 24 24" aria-hidden="true"${cls ? ` class="${cls}"` : ''}>${d}</svg>`;
export const I = {
  cloud: s('<path d="M7 18h10a4 4 0 0 0 .5-7.97A6 6 0 0 0 6.1 9.2 4.5 4.5 0 0 0 7 18z"/>'),
  cloudOk: s('<path d="M7 18h10a4 4 0 0 0 .5-7.97A6 6 0 0 0 6.1 9.2 4.5 4.5 0 0 0 7 18z"/><path d="M9.5 13.5l2 2 3.5-4"/>'),
  sync: s('<path d="M20 11a8 8 0 0 0-14.9-3.9M4 5v4h4M4 13a8 8 0 0 0 14.9 3.9M20 19v-4h-4"/>'),
  off: s('<path d="M7 18h10a4 4 0 0 0 1.6-.33M20.4 15A4 4 0 0 0 17.5 10a6 6 0 0 0-8.3-4.5M6.3 8.6A4.5 4.5 0 0 0 7 18"/><path d="M3 3l18 18"/>'),
  err: s('<path d="M12 3l10 18H2z"/><path d="M12 10v5M12 18h.01"/>'),
  key: s('<circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M16 7l3 3M14 9l2 2"/>'),
  pc: s('<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>'),
  lock: s('<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>'),
  pen: s('<path d="M4 20h4L19 9l-4-4L4 16z"/>'),
  plus: s('<path d="M12 5v14M5 12h14"/>'),
  x: s('<path d="M6 6l12 12M18 6L6 18"/>'),
  trash: s('<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>'),
  check: s('<path d="M5 12l5 5 9-10"/>'),
  share: s('<path d="M12 3v12M8 7l4-4 4 4"/><path d="M6 11H5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-1"/>'),
  addBox: s('<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M12 8v8M8 12h8"/>'),
  left: s('<path d="M15 6l-6 6 6 6"/>'),
  right: s('<path d="M9 6l6 6-6 6"/>')
};
