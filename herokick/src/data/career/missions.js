// src/data/career/missions.js — 경기 미션 (CAREER_SPEC 6.5). 담당 career. 첫 조각(CA1)은 M01 · M02 · M03 셋이고 늘 그 셋이 나온다.
// by[포지션] = { stat, n, scale } : 내 선수의 stat 이 n 번 이상이면 달성. scale = true 면 반 길이에 맞춰 늘린다(90초 ×1.5, 120초 ×2, 올림).
//   stat: g 골 · a 도움 · ga 골+도움 · sh 슛 · steal 공 뺏기(가로채기 + 넘어뜨리기) · sv 선방 · p 패스
// team = { win, maxConc } : 팀 결과로 본다. hard = true 면 '도전' 이다: 코인이 CB.pay.hard 배.
// 횟수는 진짜 시뮬레이션에서 잰 달성률로 골랐다(real_sim.mjs --fit 의 표): 첫째 줄은 절반쯤, 도전은 셋에 하나쯤. 20% 아래로 떨어지면 real_sim.mjs --gate 가 실패한다.
// 화면 글자는 text_career.js 의 mission.<id>.<포지션 또는 team>
export const MATCH_MISSIONS = [
  { id: 'M01', by: {
    FW: { stat: 'sh', n: 1, scale: true }, MF: { stat: 'p', n: 10, scale: true },
    DF: { stat: 'p', n: 10, scale: true }, GK: { stat: 'sv', n: 1, scale: true },
  } },
  { id: 'M02', hard: true, by: {
    FW: { stat: 'ga', n: 1, scale: false }, MF: { stat: 'steal', n: 2, scale: true },
    DF: { stat: 'steal', n: 1, scale: true }, GK: { stat: 'p', n: 1, scale: true },
  } },
  { id: 'M03', team: { win: true, maxConc: 1 } },
];
/** 반 길이(초) → 횟수 배수 */
export const MISSION_SCALE = [[75, 1], [105, 1.5], [9999, 2]];
