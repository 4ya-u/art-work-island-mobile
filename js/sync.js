// 드라이브와 주고받기 — pc.json 받기 · phone.json 올리기 · 그림 받기, 그리고 머리줄 칩에 보일 상태
import * as store from './store.js';
import * as drive from './drive.js';
import { demoSnapshot } from './demo.js';

const PUSH_DELAY = 1500;       // 고친 뒤 모아서 올리기까지
const POLL_EVERY = 60_000;     // 보는 동안 pc.json 확인 간격

// 상태: idle · ok · saving · offline · error · login · nopc · demo
let status = { kind: 'idle', msg: '' };
const listeners = new Set();
export const onStatus = (fn) => (listeners.add(fn), () => listeners.delete(fn));
export const getStatus = () => status;
function setStatus(kind, msg = '') { status = { kind, msg, at: Date.now() }; listeners.forEach((fn) => fn(status)); }

let files = null;              // 이름 → { id, modifiedTime, size }
let pushTimer = 0, pollTimer = 0, busy = null;
export const thumbUrls = {};   // 그림 이름 → objectURL
const urlMod = {};             // 그림 이름 → 그 objectURL을 만든 파일의 modifiedTime(PC가 그림을 고치면 이름은 그대로, 이것만 바뀜)
function setUrl(name, blob, mod) {
  if (thumbUrls[name]) URL.revokeObjectURL(thumbUrls[name]);
  urlMod[name] = mod;
  return (thumbUrls[name] = URL.createObjectURL(blob));
}
export const folderBytes = () => (files ? Object.values(files).reduce((a, f) => a + Number(f.size || 0), 0) : null);

const isDemo = () => store.get().mode === 'demo';
const pending = () => store.get().ops.length;

export function startDemo() {
  store.set({ mode: 'demo', phoneId: store.newPhoneId(), snapshot: demoSnapshot(), snapshotModified: 'demo', ops: [], rev: 0, pushedRev: 0, lastPull: new Date().toISOString() });
  setStatus('demo');
}

// 고친 뒤 부름 — 1.5초 모아서 올림
export function changed() {
  if (isDemo()) { store.demoMerge(); setStatus('demo'); return; }   // 예시: PC가 곧바로 합친 것처럼
  clearTimeout(pushTimer);
  if (!navigator.onLine) { setStatus('offline'); return; }
  setStatus('saving');
  pushTimer = setTimeout(() => run(push), PUSH_DELAY);
}

// 한 번에 하나씩만(받기 · 올리기가 겹치지 않게)
function run(fn) {
  const go = () => fn().catch(fail).finally(() => { busy = null; });
  busy = busy ? busy.then(go) : go();
  return busy;
}

function fail(e) {
  console.warn('동기화', e);
  if (e instanceof drive.AuthError) setStatus('login');
  else if (!navigator.onLine || e instanceof TypeError) setStatus('offline');
  else setStatus('error', e.message || '드라이브에 저장하지 못했어요');
}

async function refreshList() {
  const list = await drive.listFiles();
  files = {};
  for (const f of list) if (!files[f.name] || f.modifiedTime > files[f.name].modifiedTime) files[f.name] = f;
}

async function pull(force = false) {
  if (isDemo()) { setStatus('demo'); return 'demo'; }
  if (!navigator.onLine) { setStatus('offline'); return 'offline'; }
  await refreshList();
  const pc = files['pc.json'];
  if (!pc) { store.set({ lastPull: new Date().toISOString() }); setStatus('nopc'); return 'nopc'; }
  const S = store.get();
  if (force || pc.modifiedTime !== S.snapshotModified || !S.snapshot) {
    const j = await drive.readJson(pc.id);
    if (!j || j.v !== 1) { setStatus('error', 'PC 아일랜드와 형식 버전이 달라요(앱을 새로 고치거나 아일랜드를 업데이트)'); return 'version'; }
    store.onSnapshot(j, pc.modifiedTime);
  } else store.set({ lastPull: new Date().toISOString() }, { quiet: true });
  loadThumbs();                                  // 기다리지 않음
  const after = store.get();
  if (store.needsPush()) await push();
  else setStatus('ok');
  return 'ok';
}

async function push() {
  if (isDemo()) return;
  if (!files) await refreshList();               // phone.json이 이미 있는지 먼저 봐야 두 개가 안 생김
  const file = store.phoneFile();
  const res = await drive.writeJson('phone.json', file, files['phone.json']?.id);
  files['phone.json'] = { ...(files['phone.json'] || {}), id: res.id, modifiedTime: res.modifiedTime };
  store.markPushed(file.rev, file.look?.at);
  setStatus(store.needsPush() ? 'saving' : 'ok');
}

export const refresh = (force = true) => run(() => pull(force));
export const retry = () => run(async () => { await pull(false); if (store.needsPush()) await push(); });

// 그림(선택) — pc.json에 이름이 있는 것만, 폰 캐시에 보관
async function loadThumbs() {
  const snap = store.get().snapshot;
  if (!snap || !files || !('caches' in window)) return;
  const names = new Set();
  for (const p of snap.projects || []) { if (p.thumb) names.add(p.thumb); }
  let cache;
  try { cache = await caches.open('awi-art'); } catch (e) { return; }
  let got = false;
  for (const name of names) {
    const f = files[name];
    if (!f) continue;
    if (thumbUrls[name] && urlMod[name] === f.modifiedTime) continue;
    const base = './__art/' + encodeURIComponent(name) + '?m=', key = base + encodeURIComponent(f.modifiedTime);
    try {
      let res = await cache.match(key);
      if (!res) {
        const blob = await drive.readBlob(f.id);
        res = new Response(blob, { headers: { 'Content-Type': blob.type || 'image/jpeg' } });
        await cache.put(key, res.clone());
        for (const old of await cache.keys()) if (old.url.includes(base.slice(1)) && !old.url.endsWith(key.slice(1))) await cache.delete(old);   // 옛 판은 버림
      }
      setUrl(name, await res.blob(), f.modifiedTime); got = true;
    } catch (e) { console.warn('그림', name, e); }
  }
  if (got) store.set({}, {});                    // 화면 다시 그리기
}

// 크게 보기용 그림 — 누를 때 받음
export async function previewUrl(name) {
  if (!name || isDemo()) return null;
  if (!files) await refreshList();
  const f = files[name];
  if (!f) return thumbUrls[name] || null;
  if (thumbUrls[name] && urlMod[name] === f.modifiedTime) return thumbUrls[name];
  return setUrl(name, await drive.readBlob(f.id), f.modifiedTime);
}

// 앱 시작 · 앞으로 올 때 · 1분마다
export function startLoop() {
  const tick = () => { if (document.visibilityState === 'visible' && store.get().mode === 'drive') refresh(false); };
  clearInterval(pollTimer);
  pollTimer = setInterval(tick, POLL_EVERY);
  document.addEventListener('visibilitychange', tick);
  window.addEventListener('online', () => { if (store.get().mode === 'drive') retry(); });
  window.addEventListener('offline', () => { if (store.get().mode === 'drive') setStatus('offline'); });
  if (isDemo()) setStatus('demo'); else tick();
}

export const pendingCount = pending;
