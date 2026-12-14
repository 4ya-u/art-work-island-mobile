// 폰 안의 상태 — PC가 올린 pc.json(받은 그대로) + 폰에서 바꾼 작업 목록(ops)
// 화면은 늘 'pc.json 위에 ops를 차례로 덮은 모습'을 봅니다. 형식: docs/sync-format.md
import { isoNow, uuid } from './util.js';

const KEY = 'awi.v1';
const FRESH = () => ({
  mode: null,              // null(처음) | 'demo'(예시 데이터) | 'drive'(구글 드라이브)
  phoneId: uuid(),         // 이 폰의 작업 번호 묶음 이름 — rev를 0부터 다시 셀 때마다 새로(PC가 처리한 번호를 0으로 돌림)
  snapshot: null,          // 마지막으로 받은 pc.json
  snapshotModified: null,  // 그 파일의 드라이브 modifiedTime(바뀌었는지 볼 때)
  ops: [],                 // 아직 PC가 처리 안 한 작업
  rev: 0,                  // 마지막 작업 번호
  pushedRev: 0,            // 드라이브에 올린 phone.json에 든 마지막 rev
  lastPush: null,          // 이 폰 → 드라이브 마지막 시각
  lastPull: null,          // 드라이브에서 pc.json을 마지막으로 확인한 시각
  startDone: false,        // 첫 화면을 끝냈나
  lookPushedAt: null,      // 드라이브에 올린 화면 설정의 시각
  prefs: { theme: 'system', accent: '#7DE0D9', lookAt: null, view: 'card' }   // lookAt: 폰에서 테마 · 강조색을 바꾼 시각
});

let S = load();
const listeners = new Set();

function load() {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (raw && typeof raw === 'object') {
      const f = FRESH(), s = { ...f, ...raw, phoneId: raw.phoneId || f.phoneId, prefs: { ...f.prefs, ...(raw.prefs || {}) } };
      if (!raw.phoneId) localStorage.setItem(KEY, JSON.stringify(s));   // phoneId 전에 쓰던 폰 — 한 번 정하고 계속 씀
      return s;
    }
  } catch (e) { /* 깨진 저장 — 새로 시작 */ }
  return FRESH();
}
function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { console.warn('저장 못 함', e); } }

export const get = () => S;
export const subscribe = (fn) => (listeners.add(fn), () => listeners.delete(fn));
export function set(patch, { quiet = false } = {}) {
  S = { ...S, ...patch };
  save();
  if (!quiet) listeners.forEach((fn) => fn(S));
}
export const setPrefs = (p) => set({ prefs: { ...S.prefs, ...p } });
export function reset(keepPrefs = true) { const prefs = S.prefs; S = FRESH(); if (keepPrefs) S.prefs = prefs; save(); listeners.forEach((fn) => fn(S)); }

// ── 순수 함수(시험하기 쉽게 상태를 인자로 받음) ─────────────────────────

const sameId = (item, id) => item.id === id || (item.from && item.from === id);

// pc.json 위에 ops를 덮은 메모 · 일정
export function mergedLists(snapshot, ops) {
  const memos = (snapshot?.memos || []).map((m) => ({ ...m, phone: !!m.from, pending: false }));
  const events = (snapshot?.events || []).map((e) => ({ ...e, phone: !!e.from, pending: false }));
  for (const op of ops || []) {
    const list = op.type === 'memo' ? memos : op.type === 'event' ? events : null;
    if (!list) continue;
    const i = list.findIndex((x) => sameId(x, op.id));
    if (op.op === 'del') { if (i >= 0) list.splice(i, 1); continue; }
    if (op.op !== 'put') continue;
    const prev = i >= 0 ? list[i] : null;
    const item = { ...(prev || {}), ...op.data, id: prev ? prev.id : op.id, updatedAt: op.at, createdAt: prev?.createdAt || op.at, phone: true, pending: true };
    if (op.type === 'event') Object.assign(item, { endDate: null, repeat: null, groupId: null, readonly: false, end: item.end ?? null });
    if (i >= 0) list[i] = item; else if (op.type === 'memo') list.unshift(item); else list.push(item);
  }
  return { memos, events };
}

// 새 작업 하나를 목록에 넣기 — 같은 항목의 앞선 put은 지움(put은 전체 모습이라)
export function withOp(state, op, snapshot) {
  let ops = state.ops.filter((o) => !(o.type === op.type && o.id === op.id && o.op === 'put'));
  if (op.op === 'del' && op.id.startsWith('ph:')) {
    const pcKnows = (snapshot?.[op.type === 'memo' ? 'memos' : 'events'] || []).some((x) => x.from === op.id);
    const uploaded = state.ops.some((o) => o.type === op.type && o.id === op.id && o.rev <= state.pushedRev);
    if (!pcKnows && !uploaded) return { ops, rev: state.rev };     // PC가 본 적 없는 새 항목 — 그냥 없던 일로
  }
  const rev = state.rev + 1;
  return { ops: ops.concat([{ ...op, rev, at: op.at || isoNow() }]), rev };
}

// pc.json을 받았을 때 — PC가 처리한 작업은 목록에서 뺌.
// PC가 마지막으로 본 폰(applied.phoneId)이 지금 내 것과 다르면 그 번호는 옛 묶음 것이라 하나도 안 뺌(없으면 옛 PC — 지금처럼)
export function acceptSnapshot(state, snapshot) {
  const seen = snapshot?.applied?.phoneId;
  if (seen && seen !== state.phoneId) return { snapshot, ops: state.ops };
  const done = snapshot?.applied?.phoneRev || 0;
  return { snapshot, ops: state.ops.filter((o) => o.rev > done) };
}

// ── 상태를 바꾸는 동작 ────────────────────────────────────────────────

export const lists = () => mergedLists(S.snapshot, S.ops);

function pushOp(op) { set(withOp(S, op, S.snapshot)); }

export function putMemo(id, data) { pushOp({ op: 'put', type: 'memo', id, data: { text: data.text ?? '', color: data.color || null } }); }
export function newMemo() { const id = 'ph:' + uuid(); putMemo(id, { text: '', color: null }); return id; }
export function delMemo(id) { pushOp({ op: 'del', type: 'memo', id }); }

export function addEvent({ date, title, start, kind }) {
  const id = 'ph:' + uuid();
  pushOp({ op: 'put', type: 'event', id, data: { date, title, start: start || null, end: null, color: null, kind: kind || 'note' } });
  return id;
}
export function delEvent(id) { pushOp({ op: 'del', type: 'event', id }); }

export const newPhoneId = () => uuid();
export function onSnapshot(snapshot, modified) { set({ ...acceptSnapshot(S, snapshot), snapshotModified: modified ?? S.snapshotModified, lastPull: isoNow() }); }
export function phoneFile() {
  const f = { v: 1, writtenAt: isoNow(), phoneId: S.phoneId, rev: S.rev, ops: S.ops };
  if (S.prefs.lookAt) f.look = { theme: S.prefs.theme, accent: S.prefs.accent, at: S.prefs.lookAt };
  return f;
}
// 올릴 게 있나 — 작업이 남았거나 화면 설정을 바꾼 뒤 아직 안 올림
export const needsPush = () => S.rev > S.pushedRev || (!!S.prefs.lookAt && S.prefs.lookAt !== S.lookPushedAt);
// 예시 데이터 — 작업을 곧바로 pc.json에 합친 것처럼(올리는 중 표시 없이)
export function demoMerge() {
  if (!S.ops.length || !S.snapshot) return;
  const L = mergedLists(S.snapshot, S.ops), clean = (x) => { const { pending, phone, ...rest } = x; return phone && !rest.from && String(rest.id).startsWith('ph:') ? { ...rest, from: rest.id } : rest; };
  set({ snapshot: { ...S.snapshot, memos: L.memos.map(clean), events: L.events.map(clean) }, ops: [], pushedRev: S.rev, lastPush: isoNow() });
}
export function markPushed(rev, lookAt) { set({ pushedRev: Math.max(S.pushedRev, rev), lastPush: isoNow(), ...(lookAt ? { lookPushedAt: lookAt } : {}) }); }
