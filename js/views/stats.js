// 통계 — 보기만(PC가 잰 기록). 7일 = 이번 주(일~토), 4주 = 최근 4주의 주별 합
import { esc, hm, long, WD, parseYmd, todayYmd, addDays } from '../util.js';
import { liveExtra } from './main.js';

function weekData(snap) {
  const today = todayYmd(), dow = parseYmd(today).getDay(), sun = addDays(today, -dow);
  const byDate = Object.fromEntries((snap.stats?.days || []).map((d) => [d.date, d.sec]));
  const extra = liveExtra(snap);
  const val = (k) => (k === today ? (snap.today?.sec ?? byDate[k] ?? 0) + extra : byDate[k] ?? 0);
  const days = [], prev = [];
  for (let i = 0; i < 7; i++) {
    const k = addDays(sun, i), d = parseYmd(k);
    days.push({ d: WD[i], label: `${d.getMonth() + 1}월 ${d.getDate()}일 ${WD[i]}요일`, sec: k > today ? null : val(k), today: k === today });
    prev.push(byDate[addDays(sun, i - 7)] ?? 0);
  }
  const total = days.reduce((a, x) => a + (x.sec || 0), 0);
  const prevSame = prev.slice(0, dow + 1).reduce((a, x) => a + x, 0);   // 지난주 같은 요일까지
  const diff = total - prevSame;
  return { title: '이번 주', days, now: dow, total, totalLabel: '이번 주', totalSub: '지난주 같은 때보다 ' + (diff >= 0 ? '+' : '−') + hm(Math.abs(diff)),
    avgDays: dow + 1, hours: snap.stats?.hours7 || [], hourNote: '최근 7일 · 진할수록 많이 그림', projects: snap.stats?.byProject7 || [] };
}

function monthData(snap) {
  const today = todayYmd(), dow = parseYmd(today).getDay(), sun = addDays(today, -dow);
  const byDate = Object.fromEntries((snap.stats?.days || []).map((d) => [d.date, d.sec]));
  const extra = liveExtra(snap);
  const sumWeek = (start) => { let s = 0; for (let i = 0; i < 7; i++) { const k = addDays(start, i); if (k <= today) s += k === today ? (snap.today?.sec ?? byDate[k] ?? 0) + extra : byDate[k] ?? 0; } return s; };
  const days = [];
  for (let w = 3; w >= 0; w--) {
    const start = addDays(sun, -7 * w), d = parseYmd(start);
    days.push({ d: w === 0 ? '이번 주' : `${d.getMonth() + 1}/${d.getDate()}`, label: w === 0 ? '이번 주 (아직 진행 중)' : `${d.getMonth() + 1}월 ${d.getDate()}일 주`, sec: sumWeek(start), today: w === 0 });
  }
  const total = days.reduce((a, x) => a + x.sec, 0);
  let before = 0; for (let w = 4; w <= 7; w++) before += sumWeek(addDays(sun, -7 * w));
  const diff = total - before;
  return { title: '최근 4주', days, now: 3, total, totalLabel: '최근 4주', totalSub: '그 전 4주보다 ' + (diff >= 0 ? '+' : '−') + hm(Math.abs(diff)),
    avgDays: 21 + dow + 1, hours: snap.stats?.hours28 || [], hourNote: '최근 4주 · 진할수록 많이 그림', projects: snap.stats?.byProject28 || [] };
}

export function render(snap, ui) {
  if (!snap) return `<div class="empty">아직 PC 기록이 없어요</div>`;
  const month = ui.statsMode === 'month';
  const d = month ? monthData(snap) : weekData(snap);
  const selI = ui.statsSel != null && ui.statsSel < d.days.length ? ui.statsSel : d.now;
  const scale = Math.max(1, ...d.days.map((x) => x.sec || 0));
  const bars = d.days.map((x, i) => {
    const on = i === selI, none = x.sec == null;
    const h = none ? 3 : Math.max(3, Math.round(x.sec / scale * 100));
    return `<button data-act="bar" data-i="${i}" aria-pressed="${on}" aria-label="${esc(x.label)} ${none ? '아직 없음' : long(x.sec)}">
      <span class="v num">${none ? '' : hm(x.sec)}</span><span class="b${none ? ' none' : ''}" style="height:${h}px"></span><span class="d${on || x.today ? ' on' : ''}">${esc(x.d)}</span></button>`;
  }).join('');
  const sel = d.days[selI];
  const todaySec = (snap.today?.sec || 0) + liveExtra(snap), goal = (snap.goalMin || 0) * 60;
  const kpis = [
    { label: '오늘', value: hm(todaySec), sub: goal ? `목표 ${long(goal)} · ${Math.round(todaySec / goal * 100)}%` : '목표 없음', goal: goal ? Math.min(100, Math.round(todaySec / goal * 100)) : null },
    { label: d.totalLabel, value: hm(d.total), sub: d.totalSub },
    { label: '연속', value: (snap.stats?.streak || 0) + '일', sub: '최장 ' + (snap.stats?.bestStreak || 0) + '일' },
    { label: '하루 평균', value: hm(Math.round(d.total / Math.max(1, d.avgDays))), sub: d.avgDays + '일 기준' }
  ].map((k) => `<div class="card kpi"><span>${k.label}</span><b class="num">${k.value}</b><span>${esc(k.sub)}</span>${k.goal != null ? `<span class="goal"><i style="width:${k.goal}%"></i></span>` : ''}</div>`).join('');

  const hmax = Math.max(1, ...d.hours), lv = ['var(--hi)', 'var(--a1)', 'var(--a2)', 'var(--a3)', 'var(--a4)'];
  const cells = Array.from({ length: 24 }, (_, i) => d.hours[i] || 0).map((m) => `<i style="background:${lv[m <= 0 ? 0 : Math.min(4, 1 + Math.floor(m / hmax * 3.999))]}"></i>`).join('');
  const peak = d.hours.length ? d.hours.indexOf(Math.max(...d.hours)) : -1;
  const top = Math.max(1, ...d.projects.map((p) => p.sec));
  const rows = d.projects.map((p) => `<div class="r"><span>${esc(p.name)}</span><span class="bar"><i style="width:${Math.round(p.sec / top * 100)}%"></i></span><span class="num">${long(p.sec)}</span></div>`).join('');

  return `<div class="stack" style="gap:12px">
    <div class="kpis">${kpis}</div>
    <section class="card chart">
      <div class="chart-head"><b>${d.title}</b><span>${esc(sel.label)} · ${sel.sec == null ? '아직 없음' : long(sel.sec)}</span></div>
      <div class="bars">${bars}</div>
    </section>
    <section class="card chart">
      <div class="chart-head"><b>시간대</b><span>${d.hourNote}</span></div>
      <div class="hours" role="img" aria-label="${peak >= 0 ? '가장 많이 그린 때: ' + peak + '시' : '기록 없음'}">${cells}</div>
      <div class="hours-axis"><span>0시</span><span>6시</span><span>12시</span><span>18시</span><span>24시</span></div>
    </section>
    <section class="card byp"><b>프로젝트별</b>${rows || '<span class="muted" style="font-size:13px">기록 없음</span>'}</section>
  </div>`;
}
