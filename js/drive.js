// 구글 로그인(토큰 방식, 페이지 이동) + 드라이브 앱 전용 폴더 읽고 쓰기 — 서버 없이 폰에서 바로
// 팝업 대신 페이지 이동을 쓰는 까닭: 홈 화면 앱(standalone)에서는 팝업이 막히거나 돌아오지 않을 수 있음
import { CLIENT_ID } from './config.js';
import { uuid } from './util.js';

const SCOPE = 'https://www.googleapis.com/auth/drive.appdata';
const TOKEN_KEY = 'awi.token';
const STATE_KEY = 'awi.oauthState';
const API = 'https://www.googleapis.com/drive/v3/';
const UPLOAD = 'https://www.googleapis.com/upload/drive/v3/files';

export class AuthError extends Error { constructor(m = '로그인 필요') { super(m); this.name = 'AuthError'; } }
export class DriveError extends Error {
  constructor(status, reason, msg) { super(msg || ('드라이브 오류 ' + status)); this.name = 'DriveError'; this.status = status; this.reason = reason; }
}

export const configured = () => !!CLIENT_ID;
export const redirectUri = () => location.origin + location.pathname.replace(/index\.html$/, '');

function readToken() { try { return JSON.parse(localStorage.getItem(TOKEN_KEY) || 'null'); } catch (e) { return null; } }
export const token = () => { const t = readToken(); return t && t.exp > Date.now() + 60_000 ? t.access : null; };
export const hadToken = () => !!readToken();   // 한 번이라도 로그인했나(만료 여부와 상관없이)
export const clearToken = () => localStorage.removeItem(TOKEN_KEY);

// 구글 로그인 화면으로 이동. silent면 이미 허락한 계정은 화면 없이 바로 돌아옴(안 되면 error=interaction_required)
export function signIn({ silent = false } = {}) {
  if (!CLIENT_ID) throw new Error('클라이언트 ID가 비어 있어요(js/config.js)');
  const state = uuid();
  sessionStorage.setItem(STATE_KEY, state);
  if (silent) sessionStorage.setItem('awi.silentTried', String(Date.now()));
  const p = new URLSearchParams({ client_id: CLIENT_ID, redirect_uri: redirectUri(), response_type: 'token', scope: SCOPE, include_granted_scopes: 'true', state });
  if (silent) p.set('prompt', 'none');
  location.assign('https://accounts.google.com/o/oauth2/v2/auth?' + p);
}

// 로그인에서 돌아왔을 때(주소 # 뒤에 토큰) — 앱 시작 때 한 번 부름
export function handleRedirect() {
  const h = location.hash;
  if (!/(access_token|error)=/.test(h)) return null;
  const q = new URLSearchParams(h.slice(1));
  history.replaceState(null, '', location.pathname + location.search);
  const want = sessionStorage.getItem(STATE_KEY);
  sessionStorage.removeItem(STATE_KEY);
  if (!want || q.get('state') !== want) return { error: 'state' };
  if (q.get('error')) return { error: q.get('error') };
  if (!(q.get('scope') || '').includes('drive.appdata')) return { error: 'scope' };
  const exp = Date.now() + (Number(q.get('expires_in')) || 3600) * 1000;
  localStorage.setItem(TOKEN_KEY, JSON.stringify({ access: q.get('access_token'), exp }));
  return { ok: true };
}

export async function signOut() {
  const t = readToken();
  clearToken();
  if (t?.access) {
    try { await fetch('https://oauth2.googleapis.com/revoke', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'token=' + encodeURIComponent(t.access) }); } catch (e) { /* 꺼져 있어도 로컬은 지움 */ }
  }
}

async function api(url, opts = {}) {
  const t = token();
  if (!t) throw new AuthError();
  const r = await fetch(url.startsWith('http') ? url : API + url, { ...opts, headers: { ...(opts.headers || {}), Authorization: 'Bearer ' + t } });
  if (r.status === 401) { clearToken(); throw new AuthError(); }
  if (!r.ok) {
    let reason = '', msg = '';
    try { const j = await r.json(); reason = j.error?.errors?.[0]?.reason || j.error?.status || ''; msg = j.error?.message || ''; } catch (e) { /* 본문 없음 */ }
    if (reason === 'storageQuotaExceeded') msg = '드라이브 용량이 가득 찼어요';
    throw new DriveError(r.status, reason, msg);
  }
  return r;
}

// 앱 폴더의 파일 목록(이름 · id · 고친 시각 · 크기)
export async function listFiles() {
  const out = [];
  let page = '';
  do {
    const r = await api('files?spaces=appDataFolder&pageSize=200&fields=nextPageToken,files(id,name,modifiedTime,size)' + (page ? '&pageToken=' + page : ''));
    const j = await r.json();
    out.push(...(j.files || []));
    page = j.nextPageToken || '';
  } while (page);
  return out;
}
export const readJson = async (id) => (await api('files/' + id + '?alt=media')).json();
export const readBlob = async (id) => (await api('files/' + id + '?alt=media')).blob();

// JSON 파일 쓰기 — id가 있으면 내용만 바꾸고, 없으면 앱 폴더에 새로 만듦
export async function writeJson(name, obj, id) {
  const body = JSON.stringify(obj);
  if (id) {
    const r = await api(UPLOAD + '/' + id + '?uploadType=media&fields=id,modifiedTime', { method: 'PATCH', headers: { 'Content-Type': 'application/json; charset=UTF-8' }, body });
    return r.json();
  }
  const b = 'awi' + uuid().replace(/-/g, '');
  const meta = { name, parents: ['appDataFolder'], mimeType: 'application/json' };
  const multipart = `--${b}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(meta)}\r\n--${b}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${body}\r\n--${b}--`;
  const r = await api(UPLOAD + '?uploadType=multipart&fields=id,modifiedTime', { method: 'POST', headers: { 'Content-Type': 'multipart/related; boundary=' + b }, body: multipart });
  return r.json();
}
