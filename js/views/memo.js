// 메모 — 폰에서 쓰고 고치고 지움(색 = 아일랜드 일정 색 7개 + 없음)
import { esc, rel, mixHex } from '../util.js';
import { I } from '../icons.js';
import { T } from '../theme.js';

export const COLORS = ['#7DE0D9', '#5B9DF0', '#9B87F5', '#F08AAE', '#F2A65A', '#7BC96F', '#9AA0A6'];
const NAMES = ['청록', '파랑', '보라', '분홍', '주황', '초록', '회색'];

export const tint = (c) => (c ? mixHex(c, T().card.startsWith('#') ? T().card : '#FFFFFF', T().dark ? 0.16 : 0.12) : T().card);
const firstLine = (t) => (String(t || '').split('\n')[0] || '빈 메모').slice(0, 40);

function size(text) {
  const t = String(text || ''), lines = t.split('\n').reduce((a, l) => a + 1 + Math.floor(l.length / 16), 0);
  return lines >= 4 ? { rows: 10, clamp: 7 } : { rows: 7, clamp: 4 };
}

export function render(memos, ui) {
  const open = ui.memoOpen && memos.find((m) => m.id === ui.memoOpen);
  let editor = '';
  if (open) {
    const cur = open.color || '';
    const sw = [''].concat(COLORS).map((c, i) => {
      const on = cur === c;
      const ring = on ? `0 0 0 2px ${tint(cur)}, 0 0 0 3.5px ${T().text}` : '';
      const dot = c ? `background:${c};${ring ? 'box-shadow:' + ring : ''}` : `box-shadow:inset 0 0 0 1.5px ${T().text2}${ring ? ', ' + ring : ''}`;
      return `<button data-act="memo-color" data-c="${c}" aria-label="${c ? '색: ' + NAMES[i - 1] : '색 없음'}" aria-pressed="${on}"><span style="${dot}"></span></button>`;
    }).join('');
    // 화면 가득 — 위: 목록으로 · 지우기 · 완료 / 가운데: 글 / 아래: 색 · 언제
    editor = `
    <div class="meditor full${ui.memoAnim ? ' enter' : ''}" data-id="${esc(open.id)}" role="dialog" aria-modal="true" aria-label="메모" style="--mc:${open.color || 'transparent'};background:${tint(open.color)}">
      <div class="top">
        <button class="back" data-act="memo-close" aria-label="메모 목록으로">${I.left}<span>메모</span></button>
        <span class="grow"></span>
        <button class="icon-btn del" data-act="memo-del" aria-label="이 메모 지우기">${I.trash}</button>
        <button class="done-btn" data-act="memo-close">완료</button>
      </div>
      <textarea id="memo-text" aria-label="메모 내용" placeholder="여기에 적어요">${esc(open.text)}</textarea>
      <div class="foot">
        <div class="swatches">${sw}</div>
        <span class="meta">${open.phone ? '폰에서' : 'PC에서'} · ${esc(rel(open.updatedAt) || '방금')}${open.pending ? ' · 올리는 중' : ''}</span>
      </div>
    </div>`;
  }
  const cards = memos.map((m) => {
    const { rows, clamp } = size(m.text);
    return `<button class="mcard" data-key="m${esc(m.id)}" style="grid-row:span ${rows};border-left-color:${m.color || 'transparent'};background:${tint(m.color)}" data-act="memo-open" data-id="${esc(m.id)}" aria-label="메모 열기: ${esc(firstLine(m.text))}">
      <span class="tx${m.text ? '' : ' empty-t'}" style="-webkit-line-clamp:${clamp}">${esc(m.text || '(빈 메모)')}</span>
      <span class="mt">${m.phone ? '폰' : 'PC'} · ${esc(rel(m.updatedAt))}${m.pending ? ' · 올리는 중' : ''}</span>
    </button>`;
  }).join('');
  return `<div class="stack" style="gap:12px">
    ${editor}
    ${cards ? `<div class="memo-grid">${cards}</div>` : '<div class="card empty">메모가 없어요 — 위의 새 메모로 적어 보세요</div>'}
  </div>`;
}
