# 아일랜드 모바일 — 동기화 파일 형식 (v1)

PC 아일랜드와 폰 웹앱이 주고받는 파일의 **유일한 약속**입니다. 양쪽 메모리는 이 문서를 가리킵니다.
바꿀 때는 이 문서를 먼저 고치고 `v`를 올립니다(받는 쪽은 모르는 `v`면 읽지 않고 "버전이 달라요"를 보여 줌).

## 어디에

- 사용자 구글 드라이브의 **앱 전용 숨은 폴더**(`appDataFolder`, 범위 `https://www.googleapis.com/auth/drive.appdata`).
- 같은 구글 클라우드 프로젝트의 OAuth 클라이언트 둘(웹 · 데스크톱)이 같은 폴더를 봅니다.
- 서버 없음. 각자 **자기 파일만 씁니다** → 쓰기 충돌이 없습니다.

| 파일 | 쓰는 쪽 | 읽는 쪽 | 내용 |
|---|---|---|---|
| `pc.json` | PC | 폰 | 프로젝트 · 통계 요약, 메모 · 일정 전체, 화면 설정 |
| `phone.json` | 폰 | PC | 폰에서 바꾼 것(작업 목록) |
| `thumb-<프로젝트id>.jpg` | PC | 폰 | (선택) 카드용 작은 그림 |
| `preview-<프로젝트id>.jpg` | PC | 폰 | (선택) 눌러서 크게 보기용 그림 |

시각은 모두 **ISO 8601 + 시간대**(`2026-12-11T21:40:00+09:00`). 날짜는 `YYYY-MM-DD`, 시각은 `HH:MM`, 길이는 **초**.

## pc.json (PC → 폰)

```jsonc
{
  "v": 1,
  "writtenAt": "2026-12-11T21:40:00+09:00",  // PC가 쓴 때. 폰은 이걸로 'PC 오래 꺼짐'을 판단
  "app": "0.32.0",                            // 아일랜드 버전(보여 주기만)
  "look": { "theme": "light", "accent": "#7DE0D9", "at": "2026-12-10T08:00:00+09:00" },  // theme: light | dark | system · at: PC에서 마지막으로 바꾼 시각(아래 '화면 설정')
  "goalMin": 120,                             // 하루 목표(분). 0 = 없음
  "now": { "projectId": 2, "startedAt": "2026-12-11T15:55:00+09:00" },  // 지금 재는 중. 없으면 null

  "projects": [                               // 진행 중만(완료 · 접어 둔 것 빼고). 보여 줄 순서대로
    {
      "id": 2,
      "name": "봄 일러스트",                  // 비공개 그림이면 "비공개 그림"으로 바꿔 보냄
      "private": false,                       // true면 thumb도 보내지 않음
      "app": "클립 스튜디오",                 // 마지막으로 쓴 프로그램(모르면 null)
      "stage": "채색",                        // 지금 단계 이름(없으면 null)
      "deadline": "2026-12-14",               // 이 프로젝트의 가장 가까운 마감 일정 날짜(없으면 null)
      "todaySec": 6138, "weekSec": 25800, "totalSec": 66000,   // weekSec = 최근 7일
      "lastWorkAt": "2026-12-11T15:55:00+09:00",
      "planSec": 4800,                        // (선택) 마감까지 하루에 그릴 몫. 모르면 빼거나 null
      "thumb": "thumb-2.jpg", "preview": "preview-2.jpg"   // (선택) 없으면 null
    }
  ],
  "doneCount": 12,                            // 완료한 프로젝트 수(보여 주기만)

  "today": {
    "date": "2026-12-11",
    "sec": 9420,                              // 오늘 전체
    "segments": [ { "start": "09:10", "sec": 1200, "projectId": 1 } ]   // 오늘 그린 조각(시작 순)
  },

  "stats": {
    "days": [ { "date": "2026-10-17", "sec": 5400 } ],   // 오늘까지 **56일**, 오래된 것부터. 안 그린 날도 sec 0으로
    "hours7": [0, 0, 0, 0, 0, 0, 0, 0, 20, 60, 85, 40, 10, 95, 120, 70, 110, 45, 0, 15, 60, 50, 17, 0],  // 최근 7일 시간대별 분(0~23시)
    "hours28": [ /* 24개, 최근 28일 */ ],
    "byProject7":  [ { "name": "봄 일러스트", "sec": 25800 } ],   // 많은 순, 최대 6개
    "byProject28": [ { "name": "봄 일러스트", "sec": 72600 } ],
    "streak": 6, "bestStreak": 14
  },

  "memos": [                                  // 전체, 아일랜드에 보이는 순서대로
    { "id": "pc:5", "text": "…", "color": "#7DE0D9", "createdAt": "…", "updatedAt": "…",
      "from": "ph:3f2a…" }                    // 폰에서 처음 만든 것이면 그때의 폰 id(아니면 빼도 됨)
  ],

  "categories": [                             // 일정 카테고리(아일랜드 evCats 그대로: 기본 둘 + 사용자가 더한 것)
    { "id": "note", "name": "일정", "color": "#5B9DF0" },
    { "id": "deadline", "name": "마감", "color": "#F08AAE" }
  ],

  "events": [                                 // 오늘 기준 지난 3달 ~ 앞으로 12달
    { "id": "pc:31", "date": "2026-12-12", "endDate": null,
      "title": "커미션 · 아이콘 3종 마감", "kind": "deadline", "color": null,   // kind = 카테고리 id, color null = 카테고리 색
      "start": null, "end": null,             // 'HH:MM', null = 하루 종일
      "repeat": null,                         // 매주 반복이면 { "days": "13", "until": null, "skip": ["2026-12-15"] }
      "groupId": null, "projectId": 1,
      "readonly": false,                      // 불러온 캘린더(.ics)는 true, id는 "ics:<아무 고유값>"
      "updatedAt": "…", "from": null }
  ],

  "applied": { "phoneRev": 17,                // PC가 처리한 phone.json의 마지막 rev(반영했든 버렸든)
               "phoneId": "5b0e…" },          // 그 rev가 어느 폰 묶음 것인지 — PC가 마지막으로 본 phone.json의 phoneId(못 봤으면 뺌)

  "friends": {                                // (선택) 친구 기능을 켰을 때만. 꺼져 있으면 칸 자체를 뺌 → 폰은 「친구」 탭을 숨김
    "me": "사에",                             // 친구에게 보이는 내 이름(설정 FRIEND_NAME, 비었으면 "")
    "list": [ { "code": "1AbC…", "alias": "민" } ]   // 설정 FRIENDS 그대로(code = 친구 파일 ID(UID 아님), alias = 내가 붙인 이름, 비었으면 "")
  }
}
```

## phone.json (폰 → PC)

```jsonc
{
  "v": 1,
  "writtenAt": "2026-12-11T21:41:02+09:00",
  "phoneId": "5b0e…",                         // 작업 번호 묶음 이름(uuid). 폰이 rev를 0부터 다시 셀 때마다(처음 · 로그아웃 · 예시에서 나옴) 새로 만듦
  "rev": 18,                                  // 지금까지 만든 마지막 작업 번호
  "ops": [                                    // 아직 PC가 처리했다고 안 한 작업만(rev 오름차순)
    { "rev": 16, "at": "2026-12-11T21:39:50+09:00", "op": "put", "type": "memo",
      "id": "ph:3f2a…", "data": { "text": "살 것: 펜심", "color": null } },
    { "rev": 17, "at": "…", "op": "put", "type": "event",
      "id": "ph:9c1d…", "data": { "date": "2026-12-14", "title": "러프 공유", "start": "19:30", "end": null, "color": null, "kind": "note" } },
    { "rev": 18, "at": "…", "op": "del", "type": "memo", "id": "pc:5" }
  ],
  "look": { "theme": "dark", "accent": "#B9A6FF", "at": "2026-12-11T21:40:10+09:00" }   // 폰에서 테마 · 강조색을 바꾼 적 있을 때만
}
```

- `put`은 **그 항목의 지금 모습 전체**(부분 고침 아님). 같은 항목의 앞선 put은 폰이 지우고 마지막 것만 남깁니다.
- 폰에서 새로 만든 항목의 id는 `ph:<uuid>`. 이미 PC에 있는 항목은 pc.json의 id(`pc:<n>`)를 그대로 씁니다.
- 폰이 만들 수 있는 일정: **하루짜리 · 반복 없음 · 묶음 없음**, 카테고리는 pc.json `categories` 중 하나(색은 null = 카테고리 색). 반복 · 묶음 · 여러 날 일정과 `readonly` 일정은 폰에서 고치거나 지우지 않습니다.
- 폰은 `pc.json.applied.phoneRev` 이하의 작업을 목록에서 뺍니다. 단 `applied.phoneId`가 **있는데 자기 `phoneId`와 다르면** 하나도 빼지 않습니다(PC가 아직 새 묶음을 못 봄). `applied.phoneId`가 없으면(옛 PC) 그냥 뺍니다.

## PC가 합치는 법(아일랜드 몫)

1. `phone.json`을 받아 `rev > 지난번 처리한 rev`인 작업만 rev 순으로 처리. `phoneId`가 지난번과 다르면 처리한 rev를 0으로 돌리고 시작(폰이 번호를 처음부터 다시 셈). `phoneId`가 없어도 `rev`가 처리한 rev보다 작거나, 처리한 rev 안쪽에 PC가 못 본 `ph:` put이 있으면 0으로.
2. `put` + `ph:` id: 처음 보면 새로 넣고 `ph:id ↔ 새 정수 id` 짝을 저장(다시 와도 같은 줄을 고침). 이후 pc.json에 `from`으로 실어 줌.
3. `put` + `pc:` id: `op.at`이 그 항목의 마지막 고친 시각보다 **나중이면** 덮어씀. 아니면(PC에서 더 나중에 고침) 버림 — 메모는 내용을 잃지 않게 **새 메모로 남김**(앞에 "폰에서 고친 내용" 한 줄).
4. `del`: `op.at`이 마지막 고친 시각보다 나중이면 지움. 이미 없으면 무시.
5. 끝나면 `applied.phoneRev`를 올려 `pc.json`을 다시 씀.
6. 일정 표에는 고친 시각 칸이 없으므로 `updated_at` 칸을 더하거나 따로 기록할 것.
7. `phone.json.look`이 있고 `look.at`이 PC에서 마지막으로 바꾼 시각보다 나중이면 `THEME` · `ACCENT_COLOR`에 반영하고, 그 시각을 PC의 마지막 바꾼 시각으로 저장(아래 '화면 설정').

## 언제 쓰고 읽나

- **PC**: 켜질 때 1번, 그다음 바뀐 게 있으면 최대 1분에 1번 `pc.json`을 씀. `phone.json`은 1분마다 `modifiedTime`만 보고 바뀌었으면 받음.
- **폰**: 열 때 · 앞으로 올 때 · 보는 동안 1분마다 `pc.json`의 `modifiedTime`을 보고 바뀌었으면 받음. 고친 뒤 1.5초 모아서 `phone.json`을 씀.
- 폰은 `writtenAt`이 하루 넘게 지났으면 'PC 오래 꺼짐' 띠를 보여 줌. `now`가 있어도 `writtenAt`이 3분 넘게 지났으면 시간을 더 세지 않음.

## 그림(선택)

- `thumb-<id>.jpg`: 짧은 변 360px, JPEG 품질 80 정도(수십 KB). `preview-<id>.jpg`: 긴 변 1600px.
- 진행 중 · 비공개 아님인 프로젝트만. 그림이 바뀌었을 때만 다시 올리고, 목록에서 빠진 프로젝트의 그림은 지움.
- 폰은 pc.json에 이름이 있을 때만 받고, 받은 것은 폰에 보관(이름 + 드라이브 수정 시각으로 다시 받을지 판단).
- 드라이브 저장 용량에 들어갑니다.

## 화면 설정(테마 · 강조색) — PC와 폰이 하나

- 테마(`light` · `dark` · `system`)와 강조색은 **PC와 폰이 같은 값을 씁니다.** 어느 쪽에서 바꾸든 다른 쪽도 바뀝니다.
- 정하는 법: **늦게 바꾼 쪽이 이김.** PC는 `pc.json.look.at`(PC에서 마지막으로 바꾼 시각), 폰은 `phone.json.look.at`(폰에서 바꾼 시각).
  - 폰: `look.at`(폰)이 `pc.json.look.at`보다 나중이면 자기 것을, 아니면 pc.json 것을 보여 줌. `pc.json.look.at`이 없으면 0으로 봄.
  - PC: 위 '합치는 법' 7. 반영한 뒤 `pc.json.look`은 반영한 값과 그 `at`을 그대로 실음(그러면 폰도 같은 값).
- `system`: PC는 Windows 설정, 폰은 폰 설정을 따름(같은 `system`이어도 실제 밝기는 다를 수 있음).
- 강조색은 `#RRGGBB` 대문자. 목록은 아일랜드 `core.js` ACCENTS와 같음(`#7DE0D9` `#8FB8FF` `#B9A6FF` `#F5A3C7` `#FFB86B` `#9BE07D`). PC의 `ACCENT_COLOR = ""`(기본)은 `#7DE0D9`로 실어 보내고, 폰에서 `#7DE0D9`가 오면 `""`로 저장. PC에서 직접 고른 색도 그대로 오가며 폰은 그 색을 쓰되 목록에선 아무것도 안 골린 것으로 보임.
- 그 밖의 설정(하루 목표 · 글꼴 · 유리 등)은 오가지 않음. 폰의 '카드/목록' 보기는 폰에만.

## 친구(선택) — 숨은 폴더 밖, 친구끼리 읽는 공개 파일

PC 아일랜드가 만든 기능(아일랜드 `friends.py`). 이 문서에는 폰이 읽는 데 필요한 것만 적습니다.

- 각자 PC가 자기 드라이브 **맨 위**에 `아트 워크 아일랜드 - 친구 공개.json`을 '링크가 있는 모든 사용자: 읽기'로 둡니다(범위 `drive.file`, 친구 기능을 켠 사람만 PC에서 더 허락). 그 **파일 ID**가 `pc.json` `friends.list[].code`.
- 0.40.0부터 사람끼리 주고받는 코드는 숫자 12자리 **UID**(PC가 번호 서비스로 파일 ID와 바꿈). **폰에는 늘 파일 ID만 옵니다** — 폰은 UID도 번호 서비스도 모릅니다.
- 폰은 친구 파일을 **로그인 없이 읽기만** 합니다: `GET https://www.googleapis.com/drive/v3/files/<코드>?alt=media&key=<API 키>`.
  키는 같은 구글 클라우드 프로젝트의 **웹용 API 키**(HTTP 리퍼러 제한 `https://4ya-u.github.io/*`, API 제한 'Google Drive API') — `js/config.js` `FRIENDS_KEY`. PC 키(`friends_key.txt`)와 따로 둡니다(PC 키는 리퍼러 제한을 걸 수 없어서).
  404 = 코드가 바뀌었거나 친구가 껐음(0.40.0부터 끄면 파일은 두고 공개만 풂 — 다시 켜면 같은 코드로 저절로 다시 읽힘).
- 폰은 탭을 보는 동안 **5초마다**(친구가 5명을 넘으면 한 사람에 1초꼴) 수정 시각만 묻고(`?fields=modifiedTime&key=…`), 바뀌었을 때만 내용(`alt=media`)을 읽음 — PC와 같음. 403 · 429 · 5xx면 2분 쉼. 마지막으로 읽은 값을 폰에 둡니다(꺼진 동안에도 보이게).

```jsonc
{ "v": 1, "name": "사에",                     // 친구가 직접 쓴 이름(20자)
  "day": "2026-12-15", "weekStart": "2026-12-13",   // weekStart = 그 주 일요일
  "today": 5400,                              // 오늘 그린 초
  "week": [3600, 0, 5400],                    // 일요일부터 오늘까지 날마다 초
  "drawing": true, "at": "2026-12-15T21:40:00+09:00" }   // at = 친구 PC가 마지막으로 쓴 때
```

읽는 쪽(폰 · PC 같음): `day`가 오늘과 다르면 오늘 0 · `weekStart`가 이번 주 일요일과 다르면 이번 주 비움(주마다 비워짐) · `at`이 3분 넘게 지났으면 그리는 중 아님.
나(이 사용자)는 친구 파일을 읽지 않고 `pc.json`의 `today` · `stats.days` · `now`로 셈(PC와 같은 값).
