// src/data/balance_shot.js — BALANCE 의 `input` · `shot` · `aerial` · `gk` (S 흐름 담당. A 는 gk.normalSave · shot.error 만).
//
// FOOTBALL2_SPEC 9.2절 0단계에서 balance.js 에서 옮겼다(값과 주석은 그대로). 읽는 쪽은 지금처럼 BALANCE.<키> 로 읽는다 —
// balance.js 가 원래 자리(키 순서 그대로)에 끼워 넣고, BALANCE 객체는 옮기기 전과 깊은 비교로 같다.
// 단위 · 스탯 범위 · 팀 프레임 표기는 balance.js 첫머리를 따른다.

export const BALANCE_SHOT = {
  // ───────────────────────────────────────────────────────── 입력 해석
  input: {
    bufferTicks: 10, // 선입력 유지
    stickDeadzone: 0.18,
    walkThreshold: 0.55, // 스틱 크기가 이보다 작으면 걷기
    autoSprintThreshold: 0.92, // 터치: 스틱을 끝까지 밀면 자동 스프린트
    passHoldTicks: 12, // 이 이상 누르면 긴 패스(로빙·스루)
    ultimateChordTicks: 4, // S 와 A 를 이 간격 안에 누르면 궁극기
    aimNeutral: 0.3, // 조준 스틱이 이보다 작으면 자동 조준
    switchCooldownTicks: 8, // 전환 버튼 되누름 간격
    switchBufferTicks: 20, // 쿨다운 · 히트스톱 중 누른 전환을 맡아 두는 틱 (controls-build)
    autoSwitchCooldownTicks: 45,
    autoSwitchAdvantage: 8.0, // (옛 값, 읽지 않음 — 문서 호환) 자동 전환은 아래 switch 의 "공에 닿는 시간" 으로 정한다
    // 선수 전환 (sim/switching.js, GAMEPLAY_SPEC §2). 설정 off = 수동 · assist = 반자동 · always = 자동.
    // 시간은 틱. *Gain: 1순위 동료가 지금 선수보다 이만큼 먼저 닿아야 자동으로 바꾼다. *Cooldown: 자동 전환 뒤 쉬는 틱.
    switch: {
      cycleWindowTicks: 40, // 이 안에 다시 누르면 얼린 순서의 다음 선수
      evalEvery: { semi: 6, auto: 3 },
      defGain: { semi: 24, auto: 18 }, // 상대가 공을 가졌을 때 (공 가진 상대 곁 · 골문 쪽 자리까지)
      looseGain: { semi: 15, auto: 10 }, // 흐른 공
      interceptGain: { semi: 12, auto: 8 }, // 상대가 패스를 찬 틱
      defCooldown: { semi: 60, auto: 40 },
      looseCooldown: { semi: 45, auto: 30 },
      engagedDist: 3.0, // 지금 선수가 공(공 가진 상대)에서 이 안이면 바꾸지 않는다
      keepWithin: { defence: { semi: 40, auto: 15 }, loose: { semi: 30, auto: 12 } }, // 지금 선수가 이 틱 안에 닿으면(수비 · 흐른 공) 더 빠른 동료가 있어도 바꾸지 않는다 — 잦은 바뀜 막기
      goalSide: 1.0, // 압박 자리: 공 가진 상대에서 우리 골문 쪽으로 m
      carrierLeadMax: 0.4, // 공 가진 상대의 속도 앞섬 상한(초)
      beatenX: 1.5, beatenPenalty: 30, // 공 가진 상대보다 이 m 넘게 위쪽(제쳐진 선수)이면 +틱
      predictTicks: 48, predictEvery: 6, // 흐른 공의 예측 경로
      passHoldExtra: 15, passHoldMax: 150, // 사람이 찬 패스 · 크로스를 넘겨받은 선수를 공이 닿을 때까지(+extra) 지킨다 (빈 곳 패스 · 구역 크로스 포함)
    },
    aimLatchTicks: 8, // 패스 · 크로스 · 태클: 스틱을 단추와 같은 틱에 놓아도 이 틱(또는 그 누름 길이) 안의 마지막 스틱 방향을 쓴다
    mashPerPressTicks: 2, // 넉다운 연타 1회당 줄어드는 틱
  },

  // ───────────────────────────────────────────────────────── 슛
  shot: {
    chargeMaxTicks: 48, // 충전 1.0
    tapTicks: 6, // 최소 충전
    perfectFrom: 40, // 완벽한 슛 구간(틱)
    perfectTo: 46,
    overchargeTicks: 54, // 이 뒤로는 힘이 들어간 슛
    autoReleaseTicks: 66,
    startupTicks: 5,
    recoveryTicks: 14,
    speedMin: 15,
    speedMax: [25, 34], // 슛 스탯 범위
    curveExp: 0.75, // v = min + (max - min) · c^exp
    perfectSpeedScale: 1.08,
    perfectErrorScale: 0.5,
    overErrorScale: 1.6,
    overHeightAdd: 0.6,
    height: { min: 0.3, range: 1.75, exp: 1.5 }, // 골문 도달 목표 높이 h = min + range · c^exp
    // 발사각: T = (exp(k·d) - 1) / (k·v)  (k = airDrag; k·d < 0.0001 이면 T = d / v)
    //         θ = clamp( atan((h - y0)/d + gravityComp·g·T² / (2d)), min, maxBase + maxPerCharge·c )
    elevation: { min: 0.0, maxBase: 0.1745, maxPerCharge: 0.3142, gravityComp: 1.07 }, // 10° + 18°·c
    aim: {
      goalHalf: 2.3, // 조준 가능한 z 범위(골대 안쪽 0.45 m)
      autoSide: 1.9, // 스틱 중립이면 골키퍼 반대쪽 이 지점
      facingLimit: 1.7453, // 100°: 골문을 등지고 차면 보는 방향으로 나간다
      maxAssistDist: 30,
    },
    error: {
      perStat: 0.00803, // (10 - 슛) × 0.46°
      sprint: 0.0262, // +1.5°
      pressure: 0.0262, // +1.5°
      pressureRadius: 1.5,
      offBalance: 0.0349, // 60° 넘게 돌아서 찰 때 +2°
      verticalScale: 0.5,
    },
    aftertouch: {
      ticks: 30, // 슛 뒤 이 틱 동안 스틱이 스핀을 준다
      sidePerTick: 3.0, // rad/s per tick
      sideMax: [33, 60], // 기술 스탯 범위
      topPerTick: 1.5,
      topMax: 20,
    },
  },

  // ───────────────────────────────────────────────────────── 발리·헤딩 (자동 문맥)
  aerial: {
    reach: 1.8, // 수평 접근 한계
    windowTicks: 20, // 이 시간 안에 닿을 공만
    minBallY: 0.4,
    lateTicks: 8, // 헤딩 · 발리 안내가 꺼진 뒤 이 틱 안에 누른 K · J 는 늦은 헤딩 누름 — 슬라이딩 · 잽으로 바꾸지 않고 버린다 (verify-gameplay)
    volley: { yMin: 0.4, yMax: 1.2, speedScale: 1.08, errorScale: 1.4 },
    header: { yMin: 1.2, yMax: 2.5, speedScale: 0.85, errorScale: 1.2 },
    overhead: { yMin: 0.9, yMax: 2.0, facingAway: 1.7453, speedScale: 1.12, errorScale: 1.8 },
    timing: { perfectTicks: 4, perfectSpeedScale: 1.1, sloppySpeedScale: 0.8, sloppyErrorScale: 2.0, okSpeedScale: 1.0, okErrorScale: 1.3 }, // ok = 크로스에 미리 준비한 누름
    clearance: { distance: 18, angle: 0.6109 }, // 띄우는 킥 공통식으로 속도 계산
    headerPassMaxSpeed: 16,
    // 헤딩 패스는 스틱 ±cone · minDist–maxDist 의 동료에게. 없으면 우리 진영에서는 걷어내기(위쪽 성분 ≥ minUpfield), 상대 진영에서는 스틱 쪽 spaceDist m
    headerPass: { cone: 0.6981, minDist: 4, maxDist: 20, spaceDist: 8, spaceSpeed: 10 },
    clear: { speed: 15, up: 5, minUpfield: 0.3 },
    // 공중 경합: 같은 공을 ±tieTicks 안에 함께 노리면 점수 = perfectBonus·[정확] + powerWeight·힘 + defenderBonus·[자기 상자 안 수비] + noise·난수
    duel: { tieTicks: 2, radius: 1.4, powerWeight: 0.08, perfectBonus: 0.3, defenderBonus: 0.1, noise: 0.25 },
    recoveryTicks: 16,
  },

  // ───────────────────────────────────────────────────────── 골키퍼
  gk: {
    arc: { rMin: 1.0, rPerDist: 0.06, rMax: 3.0, zMax: 2.4 }, // 골 중심에서 공 쪽으로 r = clamp(rMin + rPerDist·d, rMin, rMax)
    shuffleSpeed: 4.5,
    reactionTicks: [18, 9], // 수비 스탯 범위
    diveSpeed: [5.6, 8.6], // 수비 스탯 범위
    diveMaxTicks: 24,
    armReach: 0.9,
    reachY: 2.6,
    catchSpeed: [18, 27], // 수비 스탯 범위: 이 속도 이하면 캐치
    catchStretch: 0.7, // 다이빙 거리가 최대의 이 비율 이하일 때만 캐치
    fingertip: { stretch: 0.9, extraSpeed: 6, speedKeep: 0.7, deflect: 0.2094 }, // 손끝 스침
    parry: { speedMin: 8, speedMax: 14, upMin: 4, upMax: 7, sideJitter: 0.5236 },
    diveRecoverTicks: 20, // 다이빙 뒤 일어나는 시간(리바운드 기회)
    rush: { carrierDist: 9, gkBallDist: 7, maxOut: 5.5, smotherRange: 1.0 },
    hold: { minTicks: 30, maxTicks: 90, hardMaxTicks: 180, backPassMaxTicks: 60 },
    throwBall: { maxDist: 14, speed: 13 },
    punt: { angle: 0.6981, minDist: 18, maxDist: 30, speedMax: 24 }, // 띄우는 킥 공통식으로 속도 계산
    openRadius: 4.0, // 이 안에 상대가 없으면 "비어 있음"
    normalSave: { base: 38, perDef: 4 }, // 필살 슛을 필살기 없이 막을 때 G = base + perDef·수비
    saveSpecialPerDef: 2, // 필살 세이브 G = power + perDef·(수비 - 5)
    position: { near: 0.9, far: 2.2, nearBonus: 6, farPenalty: 10 },
  },
};
