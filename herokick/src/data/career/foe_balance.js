// src/data/career/foe_balance.js — 상대의 세기 숫자: 섞는 몫 · 색깔의 세기 · 몸의 모양 · 별의 덤 · 컵의 띠 (docs/TOP_SPEC.md 3.3 · 6 · 18.5). 담당 나(리그와 세기). 순수 자료.
//# allFunctionsCalledOnLoad
// WHY nffx

const deepFreeze = (o) => { for (const v of Object.values(o)) if (v && typeof v === 'object') deepFreeze(v); return Object.freeze(o); };

export const FB = deepFreeze({
  mixBy: {                                                 // 단계 → base 순위의 [끝 순위, 몫] (6.1). 컵으로 만난 구단은 순위를 보지 않는다: 내 리그의 가운데 몫(CB.tiers[].mix)에 cup.mix 를 더한다
    4: [[3, 0.30], [9, 0.15], [12, 0]],
    5: [[3, 0.35], [9, 0.20], [12, 0.05]],
  },
  hardAdd: 0.30, softMul: 0.5, step: 0.05,                 // '어려움' 이 더하는 몫, '조금 쉽게' 의 배, 눈금
  doze: { club: 'kr2_gwangyang', first: 0, second: 0.50 }, // 전날 드르렁즈의 전반과 후반 (6.4)
  stylePow: { 4: 1, press: 0.9, long: 2, trick: 1.25 },    // 컵케이크의 바탕과 따로 두는 색깔 (문 K6). 없는 단계와 컵은 1
  shape: {                                                 // 자리 0~4: GK, DF, MF, FW, FW. 합은 0 (6.4). T4 의 모든 구단과 T5 의 별이 없는 구단
    press: [-1, -1, 4, -1, -1], counter: [0, 1, -3, 4, -2], short: [0, 0, 0, 0, 0],
    long: [-2, -1, -3, 3, 3], body: [2, 4, 0, -3, -3], trick: [-3, -3, 2, 2, 2],
  },
  star: { tier: 5, up: 5, rest: -1.25 },                   // 별이 서는 단계, 별의 덤, 나머지 넷 (6.5)
  cup: {
    band: [[1, 3], [10, 12], [17, 19]],                    // 8강 · 4강 · 결승: 상대의 세기 = clamp(진짜, 우리 + 아래, 우리 + 위) (3.3)
    mix: [0, 0.20, 0.20],                                  // 상대의 몫에 더하는 값 (6.1)
    own: {                                                 // 재어서 따로 둔 단계 (문 K2). mix 는 더하는 값이 아니라 상대의 몫이다
      4: { band: [[-1, 1], [8, 10], [16, 18]], mix: [0, 0.05, 0.15] },
      5: { band: [[7, 9], [5, 7], [11.5, 13.5]], mix: [0, 0, 0.05], cut: 1 },      // cut = 처음 몇 단계의 상대는 리그의 깎는 값(tiers[].opp)도 받는가
    },
    goals: 1.25,                                           // 다른 구단끼리의 컵 경기: 한 팀 한 경기의 골 (6.6)
  },
});

export default FB;
