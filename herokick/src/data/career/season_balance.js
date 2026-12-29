// src/data/career/season_balance.js — 시즌의 규칙 숫자: 골이야컵 · 결과만 보기 · 계약 카드 · 이번 시즌의 약속 · 시즌 상 · 연습 메달 (docs/TOP_SPEC.md 3 · 4 · 5 · 13.5 · 18.5). 담당 가(시즌과 컵의 규칙). 순수 자료.
//# allFunctionsCalledOnLoad
// WHY wjnx

const deepFreeze = (o) => { for (const v of Object.values(o)) if (v && typeof v === 'object') deepFreeze(v); return Object.freeze(o); };

export const SB = deepFreeze({
  moves: { 1: 1, 2: 1, 3: 1, 4: 2 },                       // 아래 리그의 단계 → 자리를 바꾸는 구단 수 (2.3). 없는 단계는 1
  prize: { 12: [12, 6, 3] },                               // 구단 수 → 1 · 2 · 3위의 상금(W). 없으면 CB.pay.rank (5.4)
  cup: {
    from: 2, to: 5,                                        // 컵에 나가는 단계
    seats: { 3: { 2: 4, 3: 4 }, 4: { 2: 2, 3: 3, 4: 3 }, 5: { 2: 2, 3: 2, 4: 2, 5: 2 } },       // OPEN_TIER → 단계 → 자리 (3.1). 합은 여덟
    foe: { 2: { 2: 20, 3: 40, 4: 30, 5: 10 }, 3: { 2: 25, 3: 15, 4: 35, 5: 25 }, 4: { 2: 25, 3: 30, 4: 15, 5: 30 }, 5: { 2: 30, 3: 30, 4: 30, 5: 10 } },       // 내 단계 → 8강 상대의 리그를 고르는 무게 (3.2 의 2)
    draw: 0.3,                                             // 구단을 뽑는 무게 = 이 값 + base (3.2 의 1)
    days: { 7: [2, 4, 6], 11: [3, 6, 9] },                 // 라운드 수 → 몇 라운드를 마친 뒤인가 (2.1)
    late: { 3: [3, 5, 6], 4: [4, 5, 6] },                  // 시즌 가운데 처음 연 버전 2 의 저장: 끝난 라운드 → 날. 3 보다 앞이면 days, 4 보다 뒤이면 이번 시즌에는 없다 (15.3)
    crowd: [0.33, 0.46], final: 0.97,                      // 평소의 관중에 더하는 몫 (8강 · 4강), 결승은 끝값의 97% (3.4)
    pay: { semi: 2, second: 3, win: 6, golden: 1 },        // W (3.5, 3.6)
    pop: { second: 1.5, win: 4, golden: 1, upMul: 2 },
    rep: { second: 2, win: 4 },
  },
  skip: { from: 2, share: 1 / 3, lastKeep: 2, weak: 3 },   // 결과만 보기: 여는 단계 · 횟수 = 라운드 수의 몫(내림) · 못 쓰는 끝의 라운드 · 우리 세기를 낮추는 값 (4.1)
  card: { from: 4, pay: 0.15, grow: 1.1, fame: 1.2 },      // 계약 카드 (5.1)
  wish: { from: 2, pay: [1.3, 1.7, 2.5], popHard: 1.5 },   // 약속의 상: 쉬움 · 보통 · 도전 (W). 도전은 인기도도 (5.2)
  award: { from: 2, play: 2 / 3, pop: 1, young: 7.0, fine: 3 },     // 시즌 상 (5.3). best_player 의 +3 은 지금의 값(CB.pop.seasonMvp)이라 더하지 않는다
  medal: { bronze: 20, silver: 30, gold: 50 },             // 연습 메달의 코인. 위의 메달을 처음 따면 아래 것도 함께 받는다 (13.5)
});

/** SB 의 칸은 18.5 에서 굳은 모양이라 … (WHY wxgm) */
export const SX = deepFreeze({
  plan: { 12: { derby: 6, top: 10, same: 3 } },            // 구단 수 → 맞수전과 가장 강한 구단을 두는 라운드(0부터), 같은 쪽이 이어질 수 있는 수 (2.1). 없으면 본래의 일정
  venue: '골이야 주경기장',                                 // 결승의 구장: 누구의 홈도 아니다 (3.4)
  star: { tier: 5, tell: 2 },                              // 별 잡기: 이 단계의 구단만 · 기사는 한 시즌에 두 번까지 (6.5, 10.4)
  cupWin: { 2: 4 },                                        // 단계 → 컵 우승의 상금(W). 없으면 SB.cup.pay.win. T1 → T2 의 한 경기 벌이가 한도 1.7 배를 넘지 않게 낮췄다 (econ_sim --part t)
  kin: [['V01', 'V05', 'V10'], ['V03', 'V08'], ['V04', 'V09', 'V11']],      // 같은 일을 시키는 약속들(순위 · 포지션의 기록 · 컵): 한 구단이 내미는 셋에는 하나만 든다. 7골과 9골을 나란히 내밀지 않는다
  fresh: { from: 4 },                                      // 이 단계부터: 새것이 없던 경기의 다음은 걸린 것이 새 말이거나 스페셜이 있다 (문 K5)
  df: 0.1,                                                 // 수비니어상을 겨루는 다른 구단 수비수의 평점에 더한다: 없으면 내가 떡케이크 시즌의 절반에서 받는다 (문 K3: 10 ~ 30%)
  top: { played: 8 },                                      // 무패 우승: 뛴 리그 경기가 이만큼은 있어야 한다 (5.5)
});

/** 이번 시즌의 약속 (5.2). (WHY vugh) */
export const WISHES = deepFreeze([
  { id: 'V01', lv: 1, n: { 2: 2, 3: 2, 4: 2, 5: 2 } },
  { id: 'V02', lv: 0, n: { 2: 2, 3: 2, 4: 3, 5: 3 } },
  { id: 'V03', lv: 0, by: { FW: { 2: 5, 3: 8, 4: 12, 5: 11 }, MF: { 2: 5, 3: 7, 4: 11, 5: 10 }, DF: { 2: 13, 3: 15, 4: 22, 5: 22 }, GK: { 2: 5, 3: 5, 4: 8, 5: 8 } } },
  { id: 'V04', lv: 0, n: { 2: 1, 3: 1, 4: 1, 5: 1 }, when: 'cup' },
  { id: 'V05', lv: 0, n: { 2: 3, 3: 3, 4: 3, 5: 3 } },
  { id: 'V06', lv: 1, n: { 2: 1, 3: 1, 4: 1, 5: 1 }, when: 'rival' },
  { id: 'V07', lv: 1, n: { 2: 5, 3: 5, 4: 6, 5: 6 } },
  { id: 'V08', lv: 1, by: { FW: { 2: 6, 3: 9, 4: 14, 5: 13 }, MF: { 2: 6, 3: 8, 4: 13, 5: 12 }, DF: { 2: 15, 3: 17, 4: 25, 5: 25 }, GK: { 2: 3, 3: 3, 4: 4, 5: 4 } } },
  { id: 'V09', lv: 1, n: { 2: 2, 3: 2, 4: 2, 5: 2 }, when: 'cup' },
  { id: 'V10', lv: 2, n: { 2: 1, 3: 1, 4: 1, 5: 1 } },
  { id: 'V11', lv: 2, n: { 2: 3, 3: 3, 4: 3, 5: 3 }, when: 'cup' },
  { id: 'V12', lv: 2, n: { 2: 3, 3: 3, 4: 3, 5: 3 }, when: 'last' },
  { id: 'V13', lv: 2, n: { 2: 1, 3: 1, 4: 1, 5: 1 } },
]);

/** 시즌 상의 id: 표의 차례다 (5.3). (WHY fmjr) */
export const AWARDS = deepFreeze(['top_scorer', 'best_assist', 'best_defender', 'best_keeper', 'best_player', 'young_player', 'best_goal']);

/** 정상의 목표판의 줄 (5.5, 10.2 에서 연다) */
export const TOP_GOALS = deepFreeze(['run', 'double', 'unbeaten', 'stars', 'clubs', 'best']);

export default SB;
