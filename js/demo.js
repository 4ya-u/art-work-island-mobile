// '둘러보기'용 예시 pc.json — 오늘 날짜에 맞춰 만듦(형식은 docs/sync-format.md 그대로)
import { addDays, isoNow, todayYmd } from './util.js';

export function demoSnapshot() {
  const today = todayYmd(), now = new Date();
  const at = (dayOff, hh, mm) => { const d = new Date(now); d.setDate(d.getDate() + dayOff); d.setHours(hh, mm, 0, 0); return isoNow(d); };
  const min = (m) => m * 60;
  const startedAt = new Date(now.getTime() - min(25) * 1000);

  // 최근 56일 — 그럴듯한 오르내림
  const days = [];
  for (let i = 55; i >= 0; i--) {
    const v = i === 0 ? 157 : [95, 160, 120, 190, 75, 0, 130, 88, 142, 60][i % 10] + (i % 7 === 3 ? 30 : 0);
    days.push({ date: addDays(today, -i), sec: min(v) });
  }

  const projects = [
    { id: 1, name: '커미션 · 아이콘 3종', app: '포토샵', stage: '마무리', deadline: addDays(today, 1), todaySec: min(20), weekSec: min(125), totalSec: min(405), lastWorkAt: at(0, 9, 30), planSec: min(40), color: '#F3E3A8' },
    { id: 2, name: '봄 일러스트', app: '클립 스튜디오', stage: '채색', deadline: addDays(today, 3), todaySec: min(102), weekSec: min(430), totalSec: min(1100), lastWorkAt: isoNow(), planSec: min(80), color: '#F6D9CB' },
    { id: 3, name: '캐릭터 시트', app: '클립 스튜디오', stage: '선화', deadline: addDays(today, 12), todaySec: min(35), weekSec: min(200), totalSec: min(545), lastWorkAt: at(0, 10, 35), planSec: min(25), color: '#D8E4F7' },
    { id: 4, name: '여름 축제 팬아트', app: '클립 스튜디오', stage: '러프', deadline: null, todaySec: 0, weekSec: min(65), totalSec: min(250), lastWorkAt: at(-3, 20, 10), color: '#DDF0D5' },
    { id: 5, name: '비공개 그림', private: true, app: '포토샵', stage: '연습', deadline: null, todaySec: 0, weekSec: min(40), totalSec: min(135), lastWorkAt: at(-5, 22, 0), color: '#E7DDF5' },
    { id: 6, name: '크로키 모음', app: '클립 스튜디오', stage: '연습', deadline: null, todaySec: 0, weekSec: min(50), totalSec: min(750), lastWorkAt: at(-2, 23, 15), color: '#F1E6DA' }
  ].map((p) => ({ private: false, thumb: null, preview: null, ...p }));

  const ev = (id, off, title, extra = {}) => ({ id: 'pc:' + id, date: addDays(today, off), endDate: null, title, kind: 'note', color: null,
    start: null, end: null, repeat: null, groupId: null, projectId: null, readonly: false, updatedAt: at(-7, 12, 0), ...extra });

  return {
    v: 1, demo: true, writtenAt: isoNow(), app: '예시', look: { theme: 'system', accent: '#7DE0D9' }, goalMin: 120,
    now: { projectId: 2, startedAt: isoNow(startedAt) },
    projects, doneCount: 12,
    today: { date: today, sec: min(157), segments: [
      { start: '09:10', sec: min(20), projectId: 1 }, { start: '10:00', sec: min(35), projectId: 3 },
      { start: '13:20', sec: min(57), projectId: 2 }, { start: (() => { const d = startedAt; return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); })(), sec: min(45), projectId: 2 }] },
    stats: {
      days,
      hours7: [0, 0, 0, 0, 0, 0, 0, 0, 20, 60, 85, 40, 10, 95, 120, 70, 110, 45, 0, 15, 60, 50, 17, 0],
      hours28: [10, 0, 0, 0, 0, 0, 0, 30, 90, 240, 310, 160, 60, 380, 420, 300, 350, 180, 40, 90, 230, 200, 90, 30],
      byProject7: [['봄 일러스트', 430], ['캐릭터 시트', 200], ['커미션 · 아이콘 3종', 125], ['크로키 모음', 42]].map(([name, m]) => ({ name, sec: min(m) })),
      byProject28: [['봄 일러스트', 1210], ['캐릭터 시트', 640], ['커미션 · 아이콘 3종', 405], ['여름 축제 팬아트', 390], ['크로키 모음', 327]].map(([name, m]) => ({ name, sec: min(m) })),
      streak: 6, bestStreak: 14
    },
    memos: [
      { id: 'pc:1', text: '봄 일러스트\n- 벚꽃 색 조금 더 차갑게\n- 머리카락 하이라이트 줄이기\n- 배경 흐림 한 단계', color: '#7DE0D9', createdAt: at(0, 8, 12), updatedAt: at(0, 8, 12), from: 'ph:demo-1' },
      { id: 'pc:2', text: '커미션 아이콘 — 의뢰인 요청\n테두리 2px, 배경 투명, 512 / 128 두 크기로', color: '#F2A65A', createdAt: at(-1, 22, 40), updatedAt: at(-1, 22, 40) },
      { id: 'pc:3', text: '전철에서 본 구도: 위에서 내려다본 계단 + 우산', color: null, createdAt: at(-1, 18, 5), updatedAt: at(-1, 18, 5), from: 'ph:demo-3' },
      { id: 'pc:4', text: '살 것: 펜심, 종이 B5', color: '#F08AAE', createdAt: at(-2, 9, 0), updatedAt: at(-2, 9, 0), from: 'ph:demo-4' },
      { id: 'pc:5', text: '크로키 주제 목록\n손 · 옷 주름 · 앉은 자세 · 뒷모습', color: '#5B9DF0', createdAt: at(-3, 21, 0), updatedAt: at(-3, 21, 0) },
      { id: 'pc:6', text: '연말 정리 그림 — 올해 그린 것 12장 한 장에', color: null, createdAt: at(-5, 11, 0), updatedAt: at(-5, 11, 0) }
    ],
    categories: [{ id: 'note', name: '일정', color: '#5B9DF0' }, { id: 'deadline', name: '마감', color: '#F08AAE' },
      { id: 'c1', name: '커미션', color: '#F2A65A' }, { id: 'c2', name: '개인', color: '#9B87F5' }],
    events: [
      ev(11, -8, '크로키 모음 정리'),
      ev(12, 0, '아이콘 시안 전달', { start: '14:00', kind: 'c1', projectId: 1 }),
      ev(13, 0, '스트리밍 크로키', { start: '21:00', kind: 'c2' }),
      ev(14, 1, '커미션 · 아이콘 3종 마감', { kind: 'deadline', projectId: 1 }),
      ev(15, 3, '봄 일러스트 마감', { kind: 'deadline', projectId: 2 }),
      ev(16, 3, '채색 피드백 받기', { start: '19:30' }),
      ev(17, 6, '새 커미션 상담', { start: '15:00', kind: 'c1' }),
      ev(18, 12, '캐릭터 시트 마감', { kind: 'deadline', projectId: 3 }),
      ev(19, -14, '주간 크로키', { start: '20:00', kind: 'c2', repeat: { days: String(new Date().getDay()), until: null, skip: [] } }),
      { ...ev(20, 14, '연말 휴일'), id: 'ics:demo-holiday', readonly: true, color: '#9AA0A6' }
    ],
    applied: { phoneRev: 0 },
    friends: DEMO_FRIENDS
  };
}

// 친구(예시) — pc.json friends 칸과 친구 파일. 오늘 요일만큼 이번 주를 채움
export const DEMO_FRIENDS = { me: '', list: [
  { code: 'demo-friend-min-000000001', alias: '민' },
  { code: 'demo-friend-haru-00000002', alias: '' },
  { code: 'demo-friend-sora-00000003', alias: '소라' }
] };
export function demoFriendData(now = new Date()) {
  const today = todayYmd(), dow = now.getDay(), ws = addDays(today, -dow), min = (m) => m * 60;
  const one = (name, todayMin, pattern, drawing) => {
    const week = Array.from({ length: dow + 1 }, (_, i) => (i === dow ? min(todayMin) : min(pattern[i % pattern.length])));
    return { d: { name, day: today, weekStart: ws, today: min(todayMin), week, drawing, at: isoNow(now) } };
  };
  return {
    'demo-friend-min-000000001': one('민', 112, [140, 95, 0, 210, 60, 180, 30], true),
    'demo-friend-haru-00000002': one('하루', 40, [45, 70, 120, 0, 85, 20, 55], false),
    'demo-friend-sora-00000003': one('sora', 0, [250, 0, 30, 0, 95, 300, 0], false)
  };
}
