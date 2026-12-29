// src/data/career/body_balance.js — 내 선수의 몸: 능력치 13개가 움직이는 숫자의 끝 값과 곡선 (docs/GROW_SPEC.md 2장). 담당 가. 값의 까닭은 docs/career/WHY.md 의 '몸'
//# allFunctionsCalledOnLoad
// WHY pmsw

const deepFreeze = (o) => { for (const v of Object.values(o)) if (v && typeof v === 'object') deepFreeze(v); return Object.freeze(o); };

export const BB = deepFreeze({
  on: true, gain: 1, from: 0,                    // on 이 거짓이면 bodyOf 는 언제나 null · gain 모든 새 숫자에 곱하는 저울 · from 은 재는 도구만 바꾼다: 1 이면 그 리그에 들어온 날을 at 으로 본다
  curve: { u: [15, 99], k: [[15, 0], [60, 0.4], [99, 1]] },      // 고른 곡선 · 늦게 크는 곡선 (2.1)
  top: {                                         // 99 에서의 값. 15 이하에서는 지금 값
    foot: 1.08, ballRun: 1.04, guard: null, slow: 6,
    shotMax: 1.06, accMul: 0.65, gold: [75, 90],
    duel: 0.18, jump: 5.35, headV: 1.18, headE: 0.60,
    passMax: 1.05, passMul: 0.60,
    speed: 1.025, drain: 0.50, regen: 1.50,
    reach: 1.3, back: 0.92, down: 15, lock: 9,
    push: 1.25, stag: 0.70,
    keeper: 1.04, heavy: 1.1,
  },
  mix: { speed: [0.85, 4.2], power: [0.7, 9.6] },      // S6 에 넣는 값 = 무게 × 능력치 + 더함
  mark: [50, 60, 70, 80, 90],                    // 마디 (2.4)
  tag: { perMatch: 3, matches: 2 },              // 경기 화면의 꼬리표: 한 경기에 몇 번, 몇 경기
});

export default BB;
