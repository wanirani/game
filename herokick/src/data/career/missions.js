// src/data/career/missions.js — 경기 미션의 표 (CAREER_SPEC 6.5). 담당 career.
//# allFunctionsCalledOnLoad
// 한 라운드에 셋이 나온다: 쉬움 · 보통 · 도전에서 하나씩 (고르는 법은 career/missions.js 의 offerMissions).
//
// 한 줄: { id, kind, need, at, … }
//   kind  어떤 놀이인가. 한 라운드의 셋은 kind 가 서로 다르고, 앞 라운드와도 되도록 겹치지 않는다
//   need  셀 것 [[칸, 횟수], …] 모두 채워야 한다. 칸은 career/counter.js 의 KEYS, 'g+a' 처럼 더할 수 있다
//         횟수 자리에 '=' 를 쓰면 at 의 횟수가 들어간다
//   at    포지션 → [수준 1 쉬움 | 2 보통 | 3 도전, 횟수, 1.5배 길이의 횟수]. 없는 포지션에는 나오지 않는다. 횟수는 적지 않으면 1, 셋째 칸은 scale 의 셈(올림)이 맞지 않을 때만
//   most  [칸, 많아야 몇 번]: 경기가 끝나야 정해진다          win  true = 이겨야 한다
//   scale true = 반 길이가 길면 횟수를 늘린다 (MISSION_SCALE)
//   long  [1.5배 길이의 횟수, 2배 길이의 횟수]: scale 의 셈이 맞지 않는 줄에 적는다. need 가 없는 줄이면 most 의 한도다
//   wide  긴 경기(1.5배부터)에서 덮어쓸 칸 { most, win … }: '한 골도 안 먹기' 는 오래 뛰면 어려워지기만 해서 '한 골까지만' 으로 바꾼다. 글자 열쇠는 .l · .l.s
//   how   true = 하는 법 한 줄이 있다 (글자 열쇠 .h): 단추를 알아야 하는 것
//   hand  true = AI 와 사람이 크게 다르게 하는 동작: 달성률을 '사람 대신' 이 뛴 판에서 잰다 (tools/career/mission_sim.mjs. 골키퍼는 사람 대신이 없어 늘 AI 로). ['MF'] 처럼 적으면 그 포지션만
//   from  이 단계부터 나온다          txt  다른 줄의 글자 열쇠를 함께 쓴다
//   old   true = 새로 나오지 않는다. 옛 저장(시험판 6 까지)에 남아 있어 id 는 영원히 안다
// 화면 글자는 text_missions.js 의 mission.<id> (긴 말) · .s (경기 중) · .h (하는 법). 옛 미션은 text_career.js 의 mission.<id>.<포지션 또는 team>
//
// 횟수와 수준은 잰 달성률로 골랐다: tools/career/mission_rates.json, 만드는 법은 docs/career/HOOKUP.md.

import { SHIP } from './loop.js';

/** 세는 곳(career/counter.js)이 쓰는 잣대: 중거리 슛(m) … (WHY ejja) */
export const MISSION_RULE = Object.freeze({ far: 16, answer: 30, late: 20, quick: 10, chain: 2 });
/** 반 길이(초) → 횟수 배수 */
export const MISSION_SCALE = [[75, 1], [105, 1.5], [9999, 2]];

/** 늘 반 90초인 리그(핫케이크부터)에서 함께 빼는 줄 */
const LONG = {
  FW: ['N24', 'N25', 'N31', 'N33b', 'N42'],
  MF: ['N15', 'N16b', 'N17', 'N20', 'N22b', 'N27', 'N34', 'N42', 'N48'],
  DF: ['N05', 'N15', 'N23', 'N23b', 'N27', 'N29', 'N34', 'N42', 'N58', 'N59', 'N61'],
  GK: ['N05', 'N31', 'N32', 'N42', 'N46', 'N50'],
};
/** 리그에서 빼는 줄: 단계 → 포지션 → id 들. (WHY ykwa) */
export const MISSION_SKIP = Object.freeze({
  0: { FW: ['N08', 'N33b'], MF: ['N27', 'N57b'], DF: ['N47'], GK: ['N71'] },
  1: { FW: ['N15'], DF: ['N17', 'N23', 'N23b', 'N28'] },                                  // 필살기로도 공을 뺏는다: '한 번 뺏기' 는 열에 아홉이 해낸다
  2: { FW: ['N09', 'N09b', 'N15', 'N27', 'N34'], MF: ['N17', 'N33b', 'N34'], DF: ['N04', 'N16', 'N17', 'N28', 'N33b'] },
  3: { ...LONG, MF: [...LONG.MF, 'N22', 'N41'], GK: ['N05', 'N31', 'N32', 'N37', 'N42', 'N50', 'N55'] },
  4: { FW: [...LONG.FW, 'N32', 'N34', 'N48'], MF: [...LONG.MF, 'N22', 'N41'], DF: ['N04', ...LONG.DF, 'N26', 'N48'], GK: ['N05', 'N31', 'N35', 'N37', 'N42', 'N48', 'N50', 'N53', 'N55'] },
  5: { FW: [...LONG.FW.filter((x) => x !== 'N33b'), 'N03', 'N19', 'N07', 'N09', 'N21', 'N32', 'N41', 'N45', 'N48'], MF: [...LONG.MF, 'N02', 'N08', 'N41', 'N44', 'N45', 'N22'], DF: ['N15', 'N20b', 'N23', 'N23b', 'N26', 'N27', 'N29', 'N41', 'N42', 'N47', 'N48', 'N58', 'N59', 'N61', 'N62b', 'N34'], GK: ['N05', 'N31', 'N32', 'N37', 'N42', 'N48', 'N50', 'N53', 'N55'] },
});

/** 상대의 색깔 → 빈 곳에 맞는 줄 (TOP_SPEC 12.1, offerMissions 의 weak) */
export const MISSION_WEAK = Object.freeze({
  press: ['N18', 'N20', 'N20b', 'N21', 'N21b'], counter: ['N40', 'N41', 'N42', 'N45', 'N51'], short: ['N23', 'N23b', 'N24', 'N26', 'N57', 'N57b'],
  long: ['N15', 'N16', 'N16b', 'N22', 'N33', 'N33b'], body: ['N07', 'N08', 'N09', 'N22', 'N47'], trick: ['N16', 'N16b', 'N20', 'N30', 'N36'],
});

const FLD = (v) => ({ FW: v, MF: v, DF: v });
const ALL = (v) => ({ ...FLD(v), GK: v });

export const MATCH_MISSIONS = [
  // ── 공중볼 ──
  { id: 'N01', kind: 'air', need: [['sh.air', '=']], at: { FW: [1], MF: [2] } },
  { id: 'N02', kind: 'air', need: [['sh.head', '=']], at: { FW: [2], MF: [3] } },
  { id: 'N03', kind: 'air', need: [['g.air', '=']], at: { FW: [3] } },
  { id: 'N04', kind: 'air', need: [['t.g.air', '=']], at: { MF: [1], DF: [1], GK: [1] } },
  { id: 'N05', kind: 'air', need: [['t.g.air', '=']], at: { MF: [3, 2], DF: [3, 2], GK: [3, 2] } },
  // ── 슛 ──
  { id: 'N06', kind: 'shot', need: [['sh.perf', '=']], at: { FW: [1], MF: [1] }, hand: true, how: true },
  { id: 'N09b', kind: 'shot', need: [['g.perf', '=']], at: { FW: [2] }, hand: true, how: true },
  { id: 'N07', kind: 'shot', need: [['sh.on', '=']], at: { FW: [2, 5, 7], MF: [2, 2, 3] }, hand: true, scale: true },          // 필살기 슛은 늘 골문 안으로 간다: 사람은 AI 보다 훨씬 많이 찬다
  { id: 'N08', kind: 'shot', need: [['sh.curl', '=']], at: { FW: [2, 2], MF: [3, 2] }, hand: true, how: true },
  { id: 'N09', kind: 'shot', need: [['sh.far', '=']], at: { FW: [2] }, hand: true, how: true },
  { id: 'N25', kind: 'shot', need: [['sh.one', '=']], at: { FW: [2, 2] }, hand: true },          // 미드필더는 노려도 권역에서 20% 아래
  // ── 골 ──
  { id: 'N10', kind: 'goal', need: [['g+a', '=']], at: { FW: [1], MF: [2] } },          // 수비수는 사람 대신이 열 판에 한 번 남짓이라 뺐다
  { id: 'N11', kind: 'goal', need: [['g.h1', '=']], at: { FW: [3] } },
  { id: 'N12', kind: 'goal', need: [['g.first', '=']], at: { FW: [3] } },
  { id: 'N13', kind: 'goal', need: [['g', '=']], at: { MF: [3] } },
  { id: 'N14', kind: 'goal', need: [['a', '=']], at: { MF: [3] } },
  { id: 'N70', kind: 'goal', need: [['t.g.re', '=']], at: ALL([3]) },          // 튀어나온 공으로 넣은 골 (시험판 9.1: 도전 모드에서도 골키퍼가 공을 흘린다)
  // ── 패스 ──
  { id: 'N15', kind: 'pass', need: [['p.run', '=']], at: { FW: [2, 3], MF: [2, 3], DF: [1, 2] }, hand: ['MF'] },
  { id: 'N62', kind: 'pass', need: [['p', '=']], at: { MF: [1, 10, 15], DF: [2, 7, 10] }, hand: true, scale: true },
  { id: 'N62b', kind: 'pass', need: [['p', '=']], at: { MF: [3, 13, 18], DF: [3, 8, 11] }, hand: true, scale: true },
  { id: 'N16', kind: 'feed', need: [['p.key', '=']], at: { FW: [1], DF: [2] } },
  { id: 'N16b', kind: 'feed', need: [['p.key', '=']], at: { MF: [2, 2] }, hand: true, scale: true },
  { id: 'N17', kind: 'pass', need: [['p.h1', '=']], at: { MF: [2, 5], DF: [2, 4, 5] }, scale: true },
  { id: 'N17b', kind: 'pass', need: [['p.h1', '=']], at: { MF: [3, 7, 10] }, hand: true, scale: true },
  { id: 'N18', kind: 'pass', need: [['p.one', '=']], at: { MF: [1, 2] }, hand: true },
  { id: 'N19', kind: 'feed', need: [['p.cross', '=']], at: { FW: [3] } },
  { id: 'N20', kind: 'feed', need: [['p.thr', '=']], at: { FW: [2, 2, 3], MF: [1, 3], DF: [1, 3, 4] }, hand: true, how: true },
  { id: 'N20b', kind: 'feed', need: [['p.thr', '=']], at: { DF: [3, 5, 6] }, hand: true, how: true },
  { id: 'N21', kind: 'feed', need: [['p.long', '=']], at: { FW: [3] } },
  { id: 'N21b', kind: 'feed', need: [['p.long', '=']], at: { MF: [2], DF: [3] }, hand: true },
  { id: 'N22', kind: 'pass', need: [['p.onetwo', '=']], at: { FW: [1, 3, 4], MF: [2, 4], DF: [1] }, hand: true, scale: true },
  { id: 'N22b', kind: 'pass', need: [['p.onetwo', '=']], at: { MF: [3, 5, 7], DF: [2, 2] }, hand: true, scale: true },
  // ── 뺏기 ──
  { id: 'N23', kind: 'steal', need: [['st', '=']], at: { FW: [2, 2], MF: [1, 3, 4], DF: [1] }, hand: true, scale: true },
  { id: 'N23b', kind: 'steal', need: [['st', '=']], at: { DF: [2, 2] }, hand: true, scale: true },
  { id: 'N24', kind: 'steal', need: [['st.h1', '=']], at: { FW: [2, 1], MF: [2, 2, 2], DF: [1] }, hand: true },
  { id: 'N57', kind: 'steal', need: [['st.h2', '=']], at: { DF: [1] }, hand: true },
  { id: 'N57b', kind: 'steal', need: [['st.h2', '=']], at: { MF: [3, 3, 4] }, hand: true, scale: true },
  { id: 'N58', kind: 'steal', need: [['st.out', '=']], at: { DF: [1] }, hand: true },
  { id: 'N58b', kind: 'steal', need: [['st.out', '=']], at: { DF: [2, 2] }, hand: true, scale: true },
  { id: 'N59', kind: 'steal', need: [['st', 1], ['p.key', 1]], at: { DF: [2] }, hand: true },
  { id: 'N60', kind: 'steal', need: [['st.h1', 1], ['st.h2', 1]], even: true, at: { DF: [3] }, hand: true },
  { id: 'N60b', kind: 'steal', need: [['st.h1', 1], ['st.h2', 1]], at: { MF: [1] }, hand: true },
  { id: 'N61', kind: 'beat', need: [['st', 1], ['beat', 1]], at: { DF: [2] }, hand: true },
  { id: 'N26', kind: 'steal', need: [['st.slide', '=']], at: { FW: [2, 2], MF: [1, 2], DF: [2] }, hand: true, how: true },
  { id: 'N27', kind: 'body', need: [['st.barge', '=']], at: { FW: [3, 2, 3], MF: [2, 3], DF: [2] }, hand: true, how: true },
  { id: 'N28', kind: 'body', need: [['kd', '=']], at: { FW: [3, 2, 2], MF: [2, 2, 2], DF: [3, 1, 1] }, hand: true, scale: true },
  { id: 'N29', kind: 'steal', need: [['st.high', '=']], at: { DF: [3] }, hand: true },          // AI 수비수는 올라가지 않는다
  { id: 'N46', kind: 'steal', need: [['t.st.star', '=']], at: { ...FLD([2, 2, 3]), GK: [2] }, hand: true },          // 사람은 AI 보다 자주 뺏는다
  { id: 'N46b', kind: 'steal', need: [['t.st.star', '=']], even: true, at: { GK: [2] } },               // 골키퍼의 것: 반이 90초인 핫케이크에서 N46 이 너무 쉬워 그 자리를 채운다
  // ── 제치기 ──
  { id: 'N47', kind: 'beat', need: [['beat', '=']], at: { FW: [1, 3], MF: [1, 4, 6], DF: [1, 1, 1] }, hand: true, scale: true },
  // ── 팀 ──
  { id: 'N30', kind: 'team', need: [['t.g.first', '=']], at: ALL([1]) },
  { id: 'N31', kind: 'team', need: [['t.men', '=']], at: ALL([2, 2]) },
  { id: 'N32', kind: 'team', need: [['t.run', '=']], at: { ...ALL([2, 9, 11]), FW: [2, 10, 11], DF: [2, 9, 10] } },
  { id: 'N33', kind: 'team', need: [['t.g.pass', '=']], at: ALL([1]) },
  { id: 'N33b', kind: 'team', need: [['t.g.pass', '=']], at: ALL([3, 2]) },
  { id: 'N34', kind: 'team', need: [['t.g', '=']], at: ALL([3, 3]), long: [4, 5] },
  { id: 'N35', kind: 'team', need: [['t.best', '=']], at: ALL([2, 2]) },
  { id: 'N35b', kind: 'team', need: [['t.best', '=']], at: { GK: [3, 3, 3] }, from: 4, txt: 'N35' },               // 컵케이크부터 N53 과 N55 의 자리를 채운다
  // ── 때 ──
  { id: 'N36', kind: 'time', need: [['t.g.h1', '=']], at: ALL([1]) },
  { id: 'N37', kind: 'time', need: [['t.g.h1', 1], ['t.g.h2', 1]], at: ALL([2]) },
  { id: 'N38', kind: 'time', need: [['t.g.late', '=']], at: ALL([3]) },
  { id: 'N40', kind: 'time', need: [['t.lead1', '=']], win: true, at: ALL([2]) },
  { id: 'N49', kind: 'time', need: [['t.g.h2', '=']], at: ALL([1]) },
  // ── 지키기 ──
  { id: 'N41', kind: 'guard', most: ['o.g.h1', 0], at: ALL([1]), wide: { most: ['o.g.h1', 1], win: true } },
  { id: 'N51', kind: 'guard', most: ['o.g.h2', 0], at: { GK: [1] }, wide: { most: ['o.g.h2', 1], win: true } },
  { id: 'N42', kind: 'guard', most: ['o.g', 0], at: ALL([2]), wide: { most: ['o.g', 1] } },
  { id: 'N44', kind: 'guard', need: [['t.g', '=']], most: ['o.g', 1], at: ALL([2, 2]) },
  { id: 'N45', kind: 'guard', most: ['o.sh', 2], at: ALL([2]), long: [4, 5] },          // 흘린 공을 다시 차는 슛이 생겨 긴 경기에서는 한 번 더 봐준다 (시험판 9.1. N48 · N56 · S13 도 같다)
  { id: 'N48', kind: 'guard', most: ['o.star.sh', 0], at: ALL([1]), wide: { most: ['o.star.sh', 1] } },
  { id: 'N43', kind: 'guard', need: [['t.lead1', '=']], most: ['o.g', 0], at: { DF: [3], GK: [3] }, wide: { most: ['o.g', 1] } },
  // ── 골키퍼 ──
  { id: 'N50', kind: 'save', need: [['sv', '=']], even: true, at: { GK: [2, 1, 1] }, scale: true },
  { id: 'N71', kind: 'save', need: [['sv', '=']], at: { GK: [2, 1, 2] } },               // 반이 90초인 핫케이크에서 N50 이 너무 쉬워 그 자리를 채운다 (시험판 9.1)
  { id: 'N52', kind: 'save', need: [['sv.catch', '=']], at: { GK: [2] } },
  { id: 'N53', kind: 'save', need: [['sv.h2', '=']], at: { GK: [3] } },
  { id: 'N55', kind: 'save', need: [['sv', '=']], win: true, at: { GK: [3, 1, 1] }, scale: true },
  { id: 'N56', kind: 'guard', most: ['o.sh', 1], at: { GK: [3] }, long: [3, 4] },
  { id: 'N54', kind: 'pass', need: [['p', '=']], at: { GK: [3] } },
  { id: 'N63', kind: 'save', need: [['sv', '=']], at: { GK: [1] }, from: 4, txt: 'M01.GK' },
  // 골키퍼의 손 (GROW_SPEC 5.8). (WHY edut)
  ...(SHIP.gk ? [{ id: 'N80', kind: 'save', need: [['sv.fine', '=']], at: { GK: [2] }, hand: true }, { id: 'N80b', kind: 'save', need: [['sv.fine', '=']], at: { GK: [3, 2] }, hand: true, txt: 'N80' }] : []),
  // ── 시험판 6 까지의 미션: 새로 나오지 않지만 저장에 남은 것은 그때와 같게 끝까지 센다 ── (WHY 46)
  { id: 'M01', old: true, by: { FW: ['sh', 2], MF: ['p.try', 12], DF: ['p.try', 7], GK: ['sv', 1] }, scale: true },
  { id: 'M02', old: true, hard: true, by: { FW: ['g+a', 1], MF: ['g+a', 1], DF: ['st+kd', 1], GK: ['p.try', 1] }, scale: ['DF', 'GK'] },
  { id: 'M03', old: true, win: true, most: ['o.g', 1] },
  { id: 'M10', old: true, hard: true, win: true, gap: 2 },
  { id: 'M19', old: true, team: ['t.g', 2] },
  { id: 'M20', old: true, by: { FW: ['st+kd', 1], MF: ['st+kd', 1] }, scale: true },
  { id: 'M21', old: true, hard: true, by: { FW: ['sh', 3], MF: ['sh', 2], DF: ['g+a', 1] }, scale: ['FW', 'MF'] },
];
