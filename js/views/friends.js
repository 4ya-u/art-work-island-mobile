// 친구 — 보기만. PC 아일랜드 확대 「친구」 탭과 같은 두 카드: 오늘(많이 그린 순 막대 · 그리는 중 점) · 이번 주(강조 표)
import { esc, hm, long, WD, rel } from '../util.js';

// 이번 주 칸 진하기 — 정한 구간(1 · 2 · 4시간)이라 주가 바뀌어도 같은 뜻(PC와 같음)
const LV = [0, 3600, 7200, 14400];
const lv = (v) => (!v ? 0 : LV.filter((x) => v >= x).length);
const dot = (p) => (p.drawing ? '<i class="frdot" aria-label="그리는 중"></i>' : '');

function todayCard(ppl) {
  const rows = [...ppl].sort((a, b) => b.today - a.today), max = Math.max(1, ...rows.map((p) => p.today));
  const on = rows.filter((p) => p.drawing).length;
  return `<section class="card frcard" data-k="fr-today">
    <div class="chart-head"><b>오늘</b><span>${on ? on + '명 그리는 중' : '그리는 사람 없음'}</span></div>
    ${rows.map((p, r) => `<div class="ftrow${p.me ? ' me' : ''}"><span class="rk num">${r + 1}</span><b>${dot(p)}<span>${esc(p.name)}</span></b>`
      + `<u><s style="width:${Math.round(p.today / max * 100)}%"></s></u><em class="num">${hm(p.today)}</em></div>`).join('')}
  </section>`;
}

function weekCard(ppl) {
  const dow = new Date().getDay();
  const rows = ppl.map((p) => ({ ...p, sum: p.week.reduce((a, b) => a + b, 0) })).sort((a, b) => b.sum - a.sum);
  const mi = rows.findIndex((p) => p.me);
  const where = mi <= 0 ? '나 1위' : `나 ${mi + 1}위 · 앞 사람까지 ${hm(rows[mi - 1].sum - rows[mi].sum)}`;
  return `<section class="card frcard" data-k="fr-week">
    <div class="chart-head"><b>이번 주</b><span>${where}</span></div>
    <table class="fwtab"><thead><tr><th class="nm"></th>${WD.map((d, i) => `<th class="${i === dow ? 't' : ''}">${d}</th>`).join('')}<th class="sum">합계</th></tr></thead>
    <tbody>${rows.map((p) => `<tr class="${p.me ? 'me' : ''}"><td class="nm"><b>${dot(p)}<span>${esc(p.name)}</span></b></td>`
      + WD.map((d, i) => {
        if (i > dow) return '<td class="c fut"></td>';
        const v = p.week[i] || 0;
        return `<td class="c l${lv(v)}${i === dow ? ' t' : ''}" aria-label="${esc(p.name)} ${d}요일 ${long(v)}">${v >= 60 ? hm(v) : '·'}</td>`;
      }).join('')
      + `<td class="sum num">${hm(p.sum)}</td></tr>`).join('')}</tbody></table>
    <div class="fwleg">${[['1', '1시간 안'], ['2', '1–2'], ['3', '2–4'], ['4', '4시간+']].map(([l, h]) => `<span><i class="l${l}"></i>${h}</span>`).join('')}</div>
  </section>`;
}

// P = friends.people() 결과, c = { keyless, readAt, demo }
export function render(snap, P, c) {
  if (!snap) return '<div class="empty">아직 PC 기록이 없어요</div>';
  if (c.keyless && !c.demo) return '<div class="card empty">이 앱에는 친구 읽기 설정이 아직 없어요</div>';
  const miss = P.missing.length
    ? `<div class="foot-note">못 읽은 친구 · ${P.missing.map((m) => `${esc(m.name)}(${esc(m.error)})`).join(' · ')}</div>` : '';
  if (P.list.length < 2) {
    return `<div class="stack" style="gap:12px"><div class="card empty">${P.missing.length ? '친구 기록을 읽어 오는 중이에요' : '아직 친구가 없어요 — 친구 코드는 PC 아일랜드 설정 › 친구에서 넣어요'}</div>${miss}</div>`;
  }
  const when = c.demo ? '예시 친구예요' : c.readAt ? '친구 기록 · ' + rel(c.readAt) + ' 읽음' : '';
  return `<div class="stack" style="gap:12px">${todayCard(P.list)}${weekCard(P.list)}${miss}${when ? `<div class="foot-note">${esc(when)}</div>` : ''}</div>`;
}
