// 친구 — 친구 PC가 자기 드라이브에 둔 공개 파일을 로그인 없이 읽기만(웹용 API 키). 형식: docs/sync-format.md '친구'
// 누구를 읽을지는 pc.json `friends`(PC 설정 그대로). 나는 친구 파일이 아니라 pc.json으로 셈(PC 아일랜드와 같은 값)
import { FRIENDS_KEY } from './config.js';
import { addDays, parseYmd, ymd } from './util.js';
import { DEMO_FRIENDS, demoFriendData } from './demo.js';

// 간격은 PC 아일랜드 friends.py와 같게
const READ_GAP = 5_000;        // 친구가 바뀌었는지(수정 시각) 묻는 간격 — 친구가 많으면 한 사람에 1초꼴로 늘림
const READ_SLOW = 120_000;     // 구글이 잦다고 거절했을 때(403 · 429 · 5xx)
const READ_TIMEOUT = 8_000;
const STALE = 180_000;         // 친구 PC가 3분 넘게 안 썼으면 '그리는 중' 아님(그리는 동안엔 1분마다 씀)
const SAVE = 'awi.friends';    // 마지막으로 읽은 것 — 꺼졌다 켜도 바로 보이게

// ── 순수 함수(시험 대상) ──────────────────────────────────────────────

export const weekStart = (day) => addDays(day, -parseYmd(day).getDay());   // 그 주 일요일
const sec = (v) => { const n = Math.floor(Number(v)); return n > 0 ? Math.min(n, 86400) : 0; };
const name20 = (v) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, 20);

// 친구 파일(JSON 글) → 고른 칸만. 모양이 틀리면 throw
export function parse(text) {
  const j = JSON.parse(String(text).replace(/^﻿/, ''));
  if (!j || typeof j !== 'object' || typeof j.day !== 'string') throw new Error('bad');
  return { name: name20(j.name), day: j.day.slice(0, 10), weekStart: String(j.weekStart || '').slice(0, 10), today: sec(j.today),
    week: Array.isArray(j.week) ? j.week.slice(0, 7).map(sec) : [], drawing: !!j.drawing, at: String(j.at || '').slice(0, 40) };
}

// 읽는 쪽 날짜로 본 친구 — 다른 날이면 오늘 0, 다른 주면 이번 주 비움, 3분 넘게 안 썼으면 그리는 중 아님
export function view(d, now = new Date()) {
  const today = ymd(now), at = Date.parse(d.at);
  return { name: d.name || '', today: d.day === today ? d.today : 0, week: d.weekStart === weekStart(today) ? [...d.week] : [],
    drawing: !!d.drawing && !isNaN(at) && now - at < STALE };
}

// 나 + 읽어 온 친구(목록 순서 그대로 — 정렬은 화면이). missing = 아직 못 읽은 친구(이름 · 까닭)
// extra = PC가 쓴 뒤 지금까지 더 그린 초(main.js liveExtra), live = 지금 그리는 중
// pc.json의 friends — 예시 데이터는 옛 예시(friends 칸 전)여도 보이게
export const friendsOf = (snap) => snap?.friends || (snap?.demo ? DEMO_FRIENDS : null);

export function people(snap, data, { now = new Date(), extra = 0, live = false } = {}) {
  const f = friendsOf(snap);
  if (!f) return { list: [], missing: [] };
  const today = ymd(now), ws = weekStart(today), dow = now.getDay();
  const byDate = Object.fromEntries((snap.stats?.days || []).map((d) => [d.date, d.sec]));
  const todaySec = (snap.today?.date === today ? snap.today.sec || 0 : byDate[today] || 0) + extra;
  const week = Array.from({ length: dow + 1 }, (_, i) => (i === dow ? todaySec : byDate[addDays(ws, i)] || 0));
  const list = [{ name: name20(f.me) || '나', today: todaySec, week, drawing: live, me: true }], missing = [];
  for (const x of Array.isArray(f.list) ? f.list : []) {
    const code = String(x?.code || ''), ent = data[code], alias = name20(x?.alias);
    if (!code) continue;
    if (ent?.d) list.push({ code, ...view(ent.d, now), name: alias || ent.d.name || '친구' });
    else missing.push({ code, name: alias || '친구', error: ent?.error || '읽는 중' });
  }
  return { list, missing };
}

// ── 읽기 ──────────────────────────────────────────────────────────────

let data = (() => { try { return JSON.parse(localStorage.getItem(SAVE) || '{}').data || {}; } catch (e) { return {}; } })();
let readAt = (() => { try { return JSON.parse(localStorage.getItem(SAVE) || '{}').at || null; } catch (e) { return null; } })();
let nextTry = 0, busy = false;
const listeners = new Set();
export const onChange = (fn) => (listeners.add(fn), () => listeners.delete(fn));
export const configured = () => !!FRIENDS_KEY;
export const lastRead = () => readAt;
export const dataFor = (snap) => (snap?.demo ? demoFriendData() : data);

const url = (code, what) => `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(code)}?${what}&key=${encodeURIComponent(FRIENDS_KEY)}`;
const httpGet = (u) => fetch(u, { cache: 'no-store', signal: AbortSignal.timeout?.(READ_TIMEOUT) });

// 친구 한 명 → { d, mt } 또는 { error } · slow = 잠시 뜸하게. 수정 시각부터 묻고 지난번(prev)과 같으면 내용은 안 읽음
// (get = 시험에서 갈아 끼움)
export async function readOne(code, prev, get = httpGet) {
  const keep = prev?.d ? { d: prev.d, mt: prev.mt } : {};      // 잠깐 못 읽으면 지난 값은 그대로 보임
  const bad = (r) => (r.status === 404 ? { error: '코드를 찾을 수 없어요 — 바뀌었거나 친구가 껐어요' }
    : { ...keep, error: '읽지 못했어요(' + r.status + ')', slow: r.status === 403 || r.status === 429 || r.status >= 500 });
  try {
    let r = await get(url(code, 'fields=modifiedTime'));
    if (!r.ok) return bad(r);
    const mt = (await r.json()).modifiedTime;
    if (mt && keep.d && mt === keep.mt) return keep;
    r = await get(url(code, 'alt=media'));
    if (!r.ok) return bad(r);
    const text = await r.text();
    let d;
    try { d = parse(text); } catch (e) { return { error: '친구 파일이 아니에요' }; }
    // 수정 시각은 바뀌었는데 내용이 옛것이면(구글 쪽 늦음) 새 시각을 적지 않음 — 다음에 다시 읽게
    return { d, mt: JSON.stringify(d) === JSON.stringify(keep.d) ? keep.mt : mt };
  } catch (e) {
    return { ...keep, error: '연결하지 못했어요' };
  }
}

// 친구 탭을 보는 동안 1초마다 부름 — 아직 때가 아니면 그냥 돌아감. 바뀐 게 있을 때만 알림(다시 그리기)
export async function refresh(snap) {
  const list = snap?.friends?.list;
  if (busy || snap?.demo || !FRIENDS_KEY || !Array.isArray(list) || !navigator.onLine || Date.now() < nextTry) return;
  busy = true;
  try {
    const codes = [...new Set(list.map((x) => String(x?.code || '')).filter(Boolean))];
    nextTry = Date.now() + Math.max(READ_GAP, codes.length * 1000);
    const got = await Promise.all(codes.map((c) => readOne(c, data[c])));
    if (got.some((x) => x.slow)) nextTry = Date.now() + READ_SLOW;
    const was = JSON.stringify(data), first = !readAt;
    data = Object.fromEntries(codes.map((c, i) => { const { slow, ...ent } = got[i]; return [c, ent]; }));
    readAt = new Date().toISOString();
    try { localStorage.setItem(SAVE, JSON.stringify({ data, at: readAt })); } catch (e) { /* 못 둬도 됨 */ }
    if (first || JSON.stringify(data) !== was) listeners.forEach((fn) => fn());
  } finally { busy = false; }
}
