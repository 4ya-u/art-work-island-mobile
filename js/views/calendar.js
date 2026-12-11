// 캘린더 — 처음 판 모양(날짜 동그라미 + 일정 점). 넣기 · 지우기는 폰에서, 반복 · 묶음 · 불러온 일정은 보기만
import { esc, WD, ymd, parseYmd, todayYmd, hm } from '../util.js';
import { I } from '../icons.js';

const FALLBACK_CATS = [{ id: 'note', name: '일정', color: '#5B9DF0' }, { id: 'deadline', name: '마감', color: '#F08AAE' }];
export const catsOf = (snap) => (snap?.categories?.length ? snap.categories : FALLBACK_CATS);
const catOf = (cats, kind) => cats.find((c) => c.id === kind) || cats[0];
export const colorOf = (cats, e) => e.color || catOf(cats, e.kind).color;

// 그날 보이는 일정인가 — 하루 · 여러 날 · 매주 반복
export function occursOn(e, day) {
  if (e.repeat && e.repeat.days) {
    if (day < e.date) return false;
    if (e.repeat.until && day > e.repeat.until) return false;
    if ((e.repeat.skip || []).includes(day)) return false;
    return String(e.repeat.days).includes(String(parseYmd(day).getDay()));
  }
  if (e.endDate && e.endDate > e.date) return day >= e.date && day <= e.endDate;
  return e.date === day;
}
export const canEdit = (e) => !e.readonly && !(e.repeat && e.repeat.days) && !e.groupId && !(e.endDate && e.endDate > e.date);

export function render(snap, events, ui) {
  const cats = catsOf(snap);
  const today = todayYmd();
  const sel = ui.calSel || today;
  const [y, m] = ui.calMonth || [parseYmd(sel).getFullYear(), parseYmd(sel).getMonth()];
  const first = new Date(y, m, 1), startDow = first.getDay(), daysIn = new Date(y, m + 1, 0).getDate();
  const weeks = Math.ceil((startDow + daysIn) / 7);
  let cells = '';
  for (let i = 0; i < weeks * 7; i++) {
    const d = new Date(y, m, 1 - startDow + i), key = ymd(d), inMonth = d.getMonth() === m;
    const evs = inMonth ? events.filter((e) => occursOn(e, key)) : [];
    const cls = ['day', i % 7 === 0 ? 'sun' : '', inMonth ? '' : 'out', key === today && inMonth ? 'today' : '', key === sel && inMonth ? 'sel' : ''].filter(Boolean).join(' ');
    const dots = evs.slice(0, 3).map((e) => `<i style="background:${colorOf(cats, e)}"></i>`).join('');
    cells += `<button class="${cls}" ${inMonth ? `data-act="day" data-day="${key}"` : 'disabled tabindex="-1"'} aria-label="${d.getMonth() + 1}월 ${d.getDate()}일${evs.length ? ', 일정 ' + evs.length + '개' : ''}" aria-pressed="${key === sel && inMonth}">
      <span class="n">${d.getDate()}</span><span class="dots">${dots}</span></button>`;
  }

  const sd = parseYmd(sel);
  const list = events.filter((e) => occursOn(e, sel)).sort((a, b) => (a.start || '00') < (b.start || '00') ? -1 : (a.start || '00') > (b.start || '00') ? 1 : 0);
  const dayStat = (snap?.stats?.days || []).find((x) => x.date === sel);
  const sum = sel <= today ? '그린 시간 ' + hm(sel === today ? (snap?.today?.sec ?? dayStat?.sec ?? 0) : (dayStat?.sec || 0)) + ' · 일정 ' + list.length : '앞으로 올 날 · 일정 ' + list.length;

  const rows = list.map((e) => {
    const c = catOf(cats, e.kind), edit = canEdit(e);
    const why = e.readonly ? ' · 읽기 전용' : !edit ? ' · PC에서 고쳐요' : '';
    return `<div class="ev" data-key="e${esc(e.id)}">
      <div class="tm num">${e.start ? esc(e.start) : '하루 종일'}</div>
      <div class="bd"><b>${esc(e.title)}</b><span><i style="background:${colorOf(cats, e)}"></i>${esc(c.name)}${why}${e.pending ? ' · 올리는 중' : ''}</span></div>
      ${edit ? `<button class="icon-btn" data-act="del-event" data-id="${esc(e.id)}" aria-label="${esc(e.title)} 지우기">${I.x}</button>` : `<span class="lock" title="${e.readonly ? '읽기 전용' : 'PC에서 고쳐요'}">${I.lock}</span>`}
    </div>`;
  }).join('');

  const f = ui.form;
  const form = f ? `
    <div class="form">
      <label>제목<input id="ev-title" value="${esc(f.title)}" placeholder="예: 러프 공유" maxlength="120" enterkeyhint="done"></label>
      <div class="row"><label>시각<input id="ev-time" type="time" value="${esc(f.time)}"></label><span>비우면 하루 종일</span></div>
      <div style="display:flex;flex-direction:column;gap:6px;font-size:12px;color:var(--text2)">카테고리
        <div class="cats">${cats.map((c) => `<button data-act="form-cat" data-kind="${esc(c.id)}" aria-pressed="${f.kind === c.id}"><i style="background:${c.color}"></i>${esc(c.name)}</button>`).join('')}</div>
      </div>
      <div class="btns"><button class="ghost" data-act="form-cancel">취소</button><button class="cta" data-act="form-save">저장</button></div>
    </div>` : '';

  return `<div class="stack">
    <section class="card month" aria-label="${y}년 ${m + 1}월 — 옆으로 밀면 달이 넘어가요">
      <div class="month-head">
        <b>${y}년 ${m + 1}월</b>
        <button class="today-btn" data-act="cal-today">오늘</button>
      </div>
      <div class="wd">${WD.map((w, i) => `<div${i === 0 ? ' class="sun"' : ''}>${w}</div>`).join('')}</div>
      <div class="days">${cells}</div>
    </section>
    <div class="day-head">
      <div><b>${sd.getMonth() + 1}월 ${sd.getDate()}일 ${WD[sd.getDay()]}요일${sel === today ? ' · 오늘' : ''}</b><span class="num">${sum}</span></div>
      ${f ? '' : `<button class="cta" data-act="form-open">${I.plus}일정</button>`}
    </div>
    ${form}
    <div class="card evs">${rows || '<div class="empty">일정이 없어요</div>'}</div>
  </div>`;
}
