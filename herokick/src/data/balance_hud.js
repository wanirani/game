// src/data/balance_hud.js — 느낌 표의 HUD 쪽 (알림 · 칭찬 · 해설 · 긴장 · 결과 화면: FEEL_SPEC F-16–F-19 · F-30 · F-37 · F-38). 담당 feel-build 소리 · HUD.
//# allFunctionsCalledOnLoad
// balance_feel.js 와 같은 성격의 조절 값이지만 경기 · 결과 화면에서만 읽으므로 타이틀 예산(1.2 MB) 밖에 둔다.
// BALANCE 는 얼어 있어 붙이지 않는다: 읽는 쪽(src/ui/tiers.js · notices.js · resultfx.js · src/audio/matchfx.js)이 직접 import 한다.
// 틱 = 실제 틱(match.tick). 뜻은 src/ui/tiers.js · notices.js 머리말.

export const BALANCE_HUD = {
  notices: {
    ticks: { T1: 105, T2: 60, T3: 48, T4: 48 },
    queueTicks: 48,
    kickoffPeriods: [1],
    stealGapTicks: 480,
    hazardGapTicks: 1200,
    hazardTextOnce: true,
    deniedGapTicks: 240,
  },
  praise: {
    sideGapTicks: 210,
    anyGapTicks: 240,
    keyGapTicks: 1200,
    keyGap: { oneTwo: 5400, beat: 5400, combo: 900, save: 1800, lineClear: 600, hold: 3600 },
    whyGapTicks: 480,                     // 빗나간 까닭: 같은 까닭을 다시 말하기까지 (POLISH_SPEC 5.2)
    topTicks: 88,                         // 빗나간 까닭 · 완벽한 태클이 서 있는 틱 (들고 남 19틱을 빼고 1초 남짓을 또렷하게)
    holdTicks: 40,                        // 등지고 받은 공을 이만큼 지키면 말한다
    powerSpeed: 27,
    chainShow: 3, chainBump: [3, 5, 8], chainGoal: 5,
    chainNotes: [1, 1.26, 1.5, 2],
    breakawaySec: 5,
    hatTrick: 3,
    size: { small: 0.85, normal: 1, big: 1.2 },
    height: { B: 0.064, A: 0.078, S: 0.11 },
    speedFrac: 0.55, bestFrom: 60,
    pressFlashFrames: 4,
  },
  commentary: {
    gapTicks: 360,
    keyGapTicks: 1200,
    keyGap: { beat: 5400, oneTwo: 5400, chance: 3600, chain5: 3600, cleanTackle: 3600 },
    queueTicks: 48,
    lineTicks: 150,
    wideDelayTicks: 40,
    breakawayTicks: 240,
    lastChanceSec: 12,
  },
  tension: {
    chanceDist: 16, chanceConeDeg: 60,
    laneM: 3,
    coolTicks: 480,
    crowd: 0.55, crowdSec: 0.6,
    heartHz: 1.6, heartDb: -18,
    late: { orangeSec: 60, pulseSec: 30, maxDiff: 1 },
    vignette: { oneOnOne: 0.06, golden: 0.04 },
  },
  result: {
    stamp: [0, 20], count: [20, 60], mvp: [60, 80], rows: [80, 150], rowGapTicks: 4,
    stampFrom: 1.4,
  },
};
