// src/data/career/missions.js — 경기 미션 (CAREER_SPEC 6.5). 담당 career. 한 판에 셋이 나온다: 포지션 기본 하나(늘 M01), 도전 하나(hard), 쉬운 것 하나. 뒤의 둘은 라운드마다 돌아간다(career/missions.js offerMissions).
// by[포지션] = { stat, n, scale } : 내 선수의 stat 이 n 번 이상이면 달성. scale = true 면 반 길이에 맞춰 늘린다(90초 ×1.5, 120초 ×2, 올림).
//   stat: g 골 · a 도움 · ga 골+도움 · sh 슛 · steal 공 뺏기(가로채기 + 넘어뜨리기) · sv 선방 · p 패스
// team = { win, maxConc | by | goals } : 팀 결과로 본다. win 이면 이겨야 하고, maxConc 실점 이하 · by 골 차 이상 · goals 골 이상. hard = true 면 '도전' 이다: 코인이 CB.pay.hard 배.
// by 에 없는 포지션에는 나오지 않는다(골키퍼는 공을 뺏을 일이 거의 없다: 1.8%).
// 횟수는 진짜 시뮬레이션에서 잰 달성률로 골랐다(real_sim.mjs --fit 의 표): 첫째 줄은 절반쯤, 도전은 셋에 하나쯤. 20% 아래로 떨어지면 real_sim.mjs --gate 가 실패한다.
// 사람 대신(human_setup.mjs)으로도 견줬다: 수비수의 패스 10번은 서툰 사람의 2%만 해내서 7번으로, 미드필더의 공 뺏기 2번은 AI 14% · 사람 95% 로 갈려서 골이나 도움으로 바꿨다.
// 화면 글자는 text_career.js 의 mission.<id>.<포지션 또는 team>
export const MATCH_MISSIONS = [
  { id: 'M01', by: {
    FW: { stat: 'sh', n: 2, scale: true }, MF: { stat: 'p', n: 12, scale: true },
    DF: { stat: 'p', n: 7, scale: true }, GK: { stat: 'sv', n: 1, scale: true },
  } },
  { id: 'M02', hard: true, by: {
    FW: { stat: 'ga', n: 1, scale: false }, MF: { stat: 'ga', n: 1, scale: false },
    DF: { stat: 'steal', n: 1, scale: true }, GK: { stat: 'p', n: 1, scale: true },
  } },
  { id: 'M03', team: { win: true, maxConc: 1 } },
  // 여기부터 2026-12-23 에 더했다. 달성률은 같은 기록(5,376판)을 다시 센 값이다: 동네 / 권역
  { id: 'M10', hard: true, team: { win: true, by: 2 } },                                            // 38–43% / 26–34%
  { id: 'M19', team: { goals: 2 } },                                                                // 57–62% / 50–55%
  { id: 'M20', by: { FW: { stat: 'steal', n: 1, scale: true }, MF: { stat: 'steal', n: 1, scale: true } } },      // 60–61% / 55–63%
  { id: 'M21', hard: true, by: { FW: { stat: 'sh', n: 3, scale: true }, MF: { stat: 'sh', n: 2, scale: true }, DF: { stat: 'ga', n: 1, scale: false } } },      // 30 · 22 · 38% / 29 · 27 · 24%
];
/** 반 길이(초) → 횟수 배수 */
export const MISSION_SCALE = [[75, 1], [105, 1.5], [9999, 2]];
