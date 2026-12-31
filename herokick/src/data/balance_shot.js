// src/data/balance_shot.js — BALANCE 의 `input` · `shot` · `aerial` · `gk` (S 흐름 담당. A 는 gk.normalSave · shot.error 만).
//# allFunctionsCalledOnLoad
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
    passHoldTicks: 15, // 이 이상 누르면 센 패스(축구게임식) · 긴 패스(예전 방식의 로빙 · 스루). 12 → 15 (PLAY3 2.1: 톡 누름 4–14틱은 언제나 짧은 패스)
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
    // ── 조작 방식 (FOOTBALL2 부록 B.5). 경기 설정 cfg.controlScheme 이 'football' 이면 축구게임식, 그 밖(없음 포함)은 'classic' = 지금까지의 뜻 그대로.
    // 화면 · 설정의 기본값은 schemeDefault (사람이 고르는 프리셋). 단추의 뜻은 sim/input.js 가 누른 틱의 상황(공 · 공중볼 · 받을 공 · 수비)으로 정한다.
    schemeDefault: 'football',
    schemes: ['football', 'classic'],
    // 전용 패스 단추 (두 프리셋 공통: lob = 로빙 · 크로스, through = 스루). 요청은 reqTicks 틱 동안 맡아 둔다(차는 중 · 받기 직전의 누름)
    passButtons: {
      reqTicks: 12,
      // 로빙: 받을 동료와 떨어질 자리는 pass.lob.human (PLAY3 2.1 — 누른 길이와 상관없다). 받을 동료가 아무도 없을 때만 누른 길이 hold[0]…hold[1] 틱 →
      // 스틱 쪽 dist[0]…dist[1] m 의 빈 곳으로 띄운다(spaceAngle). hold[1] 틱이면 저절로 나간다.
      lob: { hold: [4, 28], dist: [12, 32], spaceAngle: 0.6632 },
      // 크로스 구역(pass.cross.zone)에서 받을 동료가 상자 안에 없을 때: 누른 길이 < zoneHold[0] = 가까운 골대, < zoneHold[1] = 페널티 지점, 그 이상 = 먼 골대
      cross: { zoneHold: [9, 18] },
      // 스루: 스틱 ±cone(밖은 coneMax 까지 감점) · minDist–maxDist 의 앞쪽(pass.through.human.minForward) 동료 가운데
      // 점수 = 각/cone + distWeight·거리 − runBonus·[앞으로 달리는 중] − callBonus·[침투 신호 p.call 2] + markWeight·붙은 상대 가 가장 작은 선수
      through: { cone: 0.6109, coneMax: 1.0472, minDist: 4, maxDist: 34, distWeight: 0.01, runBonus: 0.45, callBonus: 0.3, markWeight: 0.3, markRadius: 2.0 },
    },
    // 터치 (ui/touch.js, 부록 B.5): B 를 누른 손가락이 swipePx 움직이면 위 = 칩슛, 옆 = 감아차기 (cmd.shotMod).
    // 공을 가졌을 때 A: lobHoldTicks 안에 떼면 짧은 패스, 그보다 길게 누르면 로빙(그때부터 누른 길이 = 거리), 위로 throughSwipePx 밀면 스루.
    // 단추 자리와 크기는 ui/touch.js 의 PAD 에 있다.
    touch: { swipePx: 28, lobHoldTicks: 15, throughSwipePx: 36 },
    // 게임패드 (core/input.js, standard 배치): 아날로그 방아쇠(LT · RT)는 triggerOn 넘게 당기면 누름
    pad: { triggerOn: 0.35 },
    viewToastTicks: 60, // 시점 바꾸기 단추(V · 패드 Back): 새 시점 이름을 이만큼 띄운다
    // 카메라 기준 스틱 (FOOTBALL2 8.1): 설정 stickFrame 의 기본값. 'camera' = 화면 위가 스틱 위 · 'world' = 경기장 좌표 그대로
    stickFrame: 'camera',
    // ── S5 HUD (ui/hud.js · ui/touch.js, FOOTBALL2 4.5 · 부록 B.4 · FEEL F-04). px 는 CSS px, '720' 이 붙은 것은 높이 720 기준(화면 높이에 비례).
    hud: {
      // 슛 게이지: 폭 = max(minWidth, 선수 화면 키 × bodyFrac) (터치 패드가 보이면 minWidthTouch), 높이 = max(heightMin, height720 × 배율).
      // 슈터 머리 위 gapPx, 화면 가장자리에서 edgePx 안. 채움 색 단계: whiteTo 틱까지 흰색 → 노랑, 그 뒤 주황, over(sim) 부터 빨강.
      // 뗀 자리는 releaseHold 틱 보이고 releaseFade 틱에 걸쳐 사라진다. 등급 번쩍은 flashTicks.
      gauge: {
        minWidth: 120, minWidthTouch: 140, bodyFrac: 0.9, bodyHeight: 1.8, headY: 2.0, // PLAY3 4.2: 72 · 96 · .8 → 120 · 140 · .9
        height720: 15, heightMin: 8, heightTouch: 12, gapPx: 8, edgePx: 8,
        whiteTo: 22, releaseHold: 10, releaseFade: 15, flashTicks: 18, tipTicks: 150,
        ring: { widthPx: 5 }, // 터치 B 단추 둘레 고리의 두께
      },
      // 패스 종류 꼬리표 (passAim · 누르고 있는 동안): 뗀 뒤 holdTicks 더 보인다. 받을 동료 표시는 머리 위 markY m
      passHint: { holdTicks: 30, markY: 2.35, labelY: 2.2 },
      // 조종 선수 발밑의 체력 막대: 체력이 가득이 아니거나 달리는 동안 보이고, 가득 찬 뒤 hideTicks 뒤에 숨는다. 폭 720 기준 px
      stamina: { width720: 44, widthMin: 34, height720: 5, heightMin: 4, offsetPx: 12, hideTicks: 60 },
      // 첫 경기 안내 (부록 B.4): 경기가 처음 play 가 된 뒤 startTicks 에 첫 줄, 줄마다 showTicks 보이고 gapTicks 쉰다 (실제 틱).
      // 'sprint' 줄은 경기 시작 10초 안에 나와야 한다 (B.4).
      tips: { order: ['move', 'pass', 'shoot', 'cross', 'tackle', 'special', 'sprint', 'switch'], startTicks: 60, showTicks: 150, gapTicks: 18 },
    },
  },

  // ───────────────────────────────────────────────────────── 슛
  // 게이지 (FOOTBALL2_SPEC 4장): 막대 0–autoReleaseTicks(54). 단계 tap tapTicks–bands.tapTo · half –bands.halfTo · full –(overchargeTicks − 1)
  // · over overchargeTicks– . 스윗스팟 창 [pf, pt] 는 풀 구간 안에 있고 풀보다 먼저 본다 (shoot.shotBandAt). 판정하는 틱 = 뗀 틱에 막대가
  // 보여 주던 값(차지 상태의 stateTick) — 눈으로 본 자리가 그대로 등급이다.
  shot: {
    chargeMaxTicks: 36, // 충전 1.0 (힘 c = min(1, t / 36)). 48 → 36 (PLAY3 2.4: 8 m 에서 다 모으기 전에 뺏기던 것)
    tapTicks: 6, // 최소 충전
    perfectFrom: 27, // 슛 5 의 스윗스팟 창(아래 sweet 와 같은 값의 별칭 — HUD 목업 · AI 가 읽는다. S 단계 끝에 지운다)
    perfectTo: 35,
    bands: { tapTo: 10, halfTo: 22 }, // 단계 경계(틱): tap ≤ 10 · half ≤ 22 · full < overchargeTicks · over
    // 스윗스팟: 폭 w = base + round(perStat·(슛 − 1)/9) 틱 (슛 1 → 7 · 5 → 9 · 10 → 11). 차지 시작 틱에 pressRadius 안에 상대가 있으면 −pressCut,
    // 스태미나 < tiredStamina 이거나 탈진이면 −tiredCut, 최소 min. 창 pf = centre − floor((w − 1)/2), pt = pf + w − 1. 차지 시작에 정하고 바꾸지 않는다.
    sweet: { centre: 31, base: 7, perStat: 4, pressRadius: 1.5, pressCut: 2, tiredStamina: 30, tiredCut: 1, min: 4 },
    overchargeTicks: 42, // 이 틱부터 오버차지(힘이 들어간 슛)
    autoReleaseTicks: 54,
    // 퍼펙트 슛이 발을 떠나는 순간의 느린 화면 (PLAY3 2.6, 태그 'shot'): 공격 진영 · 골문까지 maxDist m 안 · 예측이 골문 안일 때만. cooldown 틱에 한 번,
    // 연습에서는 practiceMax 번째까지. 한 슛에 예고 슬로는 하나라, 이것이 걸린 슛에는 save · edge 를 걸지 않는다
    slow: { scale: 0.5, ticks: 16, maxDist: 24, cooldown: 300, practiceMax: 4 },
    // 뚫는 슛 (N2): 퍼펙트 게이지 슛은 길을 막은 필드 선수의 몸을 휘청이게 하고(hitstun 틱, push m/s 로 밀림) 빠르기 × keep 으로 그대로 날아간다. 한 슛에 max 명까지,
    // 두 팀이 같다. 골키퍼 · 필살기 중인 몸 · 무적인 몸은 지금처럼 막는다. 퍼펙트가 아닌 슛(반 · 톡 · 센 슛 · 오버차지)은 몸에 튄다 (ball.body).
    // deflect: 몸 가장자리에 스치면 그쪽으로 꺾이는 최대 각(rad, 약 4.6°). 0 이면 정면 8 m 의 퍼펙트가 91–93% 골이라 기준 90% 를 넘고, .08 이면 82% 다 (humanplay G-S6)
    through: { keep: 0.75, max: 2, hitstun: 16, push: 2.5, deflect: 0.08, launch: { speed: 7, up: 4.5, ticks: 60 } }, // launch: 뚫린 몸은 공이 가는 쪽으로 날아간다
    startupTicks: 5,
    recoveryTicks: 14,
    speedMin: 15,
    speedMax: [25, 34], // 슛 스탯 범위
    curveExp: 0.75, // v = min + (max - min) · c^exp
    perfectSpeedScale: 1.12, // 퍼펙트: v = min(v(t) · scale, speedMax · perfectSpeedCap)
    perfectSpeedCap: 1.08,
    perfectErrorScale: 0.4,
    weakErrorScale: 0.8, // 탭(갖다 놓는 슛)의 좌우 오차
    overErrorScale: 1.6,
    overHeightAdd: 0.6,
    height: { min: 0.3, range: 1.75, exp: 1.5 }, // 풀 · 퍼펙트 · 오버의 골문 도달 목표 높이 h = min + range · c^exp
    weakHeight: [0.3, 0.6], // 탭 구간(tapTicks–tapTo)의 목표 높이
    lowHeight: [0.25, 0.45], // 반 구간(깔아차기, style 'low')의 목표 높이
    perfectMaxHeight: 1.9, // 퍼펙트는 크로스바 아래로 떨어진다
    // 찬 순간의 회전 = spin[등급] · v / r (rad/s). + 앞구름(떨어짐), − 백스핀(뜸)
    spin: { weak: 0.06, low: 0.08, full: 0.06, perfect: 0.08, over: -0.10 },
    // 발사각: physics.simulateLaunch(공기 저항 · 회전 포함)로 골라인에서의 높이를 재며 할선법 iters 번 안에 푼다 (오차 tol m 안이면 멈춤).
    //         첫 값은 닫힌 식 θ0 = atan((h − y0)/d + gravityComp·g·T²/(2d)),  T = (exp(k·d) − 1)/(k·v).  범위 [min, maxBase + maxPerCharge·c]
    solve: { iters: 3, tol: 0.03, maxTicks: 180 },
    elevation: { min: 0.0, maxBase: 0.1745, maxPerCharge: 0.3142, gravityComp: 1.07, lowMax: 0.2094 }, // 10° + 18°·c. lowMax = 깔아차기(반 단계)의 위 한계 12°
    aim: {
      goalHalf: 2.3, // 조준 가능한 z 범위(골대 안쪽 0.45 m)
      autoSide: 1.9, // 스틱 중립(또는 골문 정면 ±straightDeg)이면 골키퍼 반대쪽 이 지점
      facingLimit: 1.7453, // 100°: 골문을 등지고 차면 보는 방향으로 나간다
      maxAssistDist: 30,
      // 사람의 조준: 골문 방향과 스틱의 각 φ. |φ| < straightDeg 면 자동(골키퍼 반대쪽), 아니면 그 쪽 구석으로
      // tz = sign(φ)·(innerFrac + (1 − innerFrac)·min(1, (|φ| − straightDeg)/spanDeg))·goalHalf
      // PLAY3 2.4: 8방향 스틱은 골문을 봐도 22° 까지 어긋난다 → ±30° 안은 자동, 그 밖은 구석(골대 안쪽 0.8 부터)
      straightDeg: 30,
      innerFrac: 0.8,
      spanDeg: 30,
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
      sidePerTick: 3.0, // rad/s per tick — 옆 회전은 감아차기(style 'curl')에만
      sideMax: [0, 0], // 일반 슛의 옆 애프터터치는 없다 (기술 스탯 범위 자리만 남김)
      curlSideScale: 0.25, // 감아차기: 찬 순간 옆 회전의 ±이 비율까지 조절
      topPerTick: 1.5, // 스틱 앞 = 떨어뜨리기(앞구름 +), 뒤 = 띄우기
      topMax: 12, // 찬 순간 회전에서 ± 이만큼까지
      overScale: 0, // 오버차지 슛의 애프터터치 배율 (빗맞은 공은 조절할 수 없다)
      curveSpin: 10, // 옆 회전이 이만큼(rad/s) 넘으면 curve 사건을 한 번 낸다
    },
    onTarget: { maxTicks: 180 }, // 유효 슛 판정: 이 틱까지의 예측 경로(physics.predictPath)가 골문 안으로 골라인을 지나는가
    // ── 슛 종류 (FOOTBALL2 5.2) ──
    // 감아차기(style 'curl'): 차지 minTicks 틱 뒤의 C(또는 cmd.shotMod 'curl' · 보조 단추 mod1)로 그 틱에 찬다. 옆 회전 ±(spinBase + spinPerStat·(기술 − 1)/9) rad/s,
    // 퍼펙트 ×perfectSpin · 오버 ×overSpin. 빠르기 = 그 틱의 v(t) × speedScale, 오차 × errorScale. 처음 방향은 겨냥한 구석의 골대 바깥
    // startOutside[0]…[1] m (startDist[0]…[1] m 거리에 맞춰)에서 시작해, 마그누스를 넣은 길이 겨냥점에 닿도록 좌우 각을 할선법 solveIters 번 (오차 solveTol m).
    // maxBend = 처음 방향이 겨냥점에서 벗어날 수 있는 가장 큰 거리(m) — 먼 거리에서 각이 터무니없이 벌어지지 않게.
    // topScale = 그 단계 앞구름(shot.spin)에 곱하는 값: 감는 슛은 옆으로 돌지 앞으로 떨어지지 않는다(앞구름이 다 실리면 0.92배 빠르기로는 20 m 에서 골문 높이에 닿지 못한다).
    curl: {
      minTicks: 10, spinBase: 38, spinPerStat: 12, perfectSpin: 1.15, overSpin: 0.7, speedScale: 0.92, errorScale: 0.8,
      startOutside: [0.6, 1.2], startDist: [9, 22], solveIters: 3, solveTol: 0.05, maxBend: 6, topScale: 0.25,
    },
    // 칩슛(style 'chip', 킥 sub 'chip'): 차지 minTicks 틱 뒤의 A(또는 cmd.shotMod 'chip' · 보조 단추 mod2). 정점 max(apexMin, gk.reachY + apexOverGK) m 를 넘겨
    // 골라인 앞 landBefore m 에 떨어뜨린다. 빠르기 ≤ maxSpeed (넘으면 높이는 지키고 수평 빠르기를 줄인다 — 짧게 떨어진다), 백스핀 backspin·v/r.
    // 등급은 떨어지는 자리의 오차만 바꾼다: ±landErr[등급] m (고르게). solveIters 번 simulateLaunch 로 정점 · 낙하점을 맞춘다.
    // 오버차지는 벌이다: 골라인 뒤 landErr.over m 에 떨어지도록 길게, 그리고 골라인을 크로스바 위 overClear m 로 지나도록 정점을 올려(overApexMax 까지)
    // 크로스바를 넘긴다. 그때의 빠르기 상한은 maxSpeed × overSpeedScale.
    chip: {
      minTicks: 6, maxSpeed: 18, apexMin: 2.6, apexOverGK: 0.6, landBefore: [0.5, 2.0], backspin: -0.12,
      landErr: { perfect: 0.3, good: 0.8, weak: 1.4, over: 2.5 }, solveIters: 3, minRange: 3,
      // 길 위의 골키퍼(옆 gkLateral m 안)의 손 위로 지나게 정점을 올린다 (apexMax 까지): 골키퍼 앞뒤 gk.armReach + 몸 반지름에서는 gk.chip.highY + clearGK,
      // 머리 위(gk.chip.topReach 안)에서는 gk.reachY + clearGK. 찬 자리–떨어지는 자리의 gkSpan 비율 밖(발밑 · 떨어지는 자리)은 보지 않는다.
      gkSpan: [0.08, 0.92], gkLateral: 2.5, clearGK: 0.3, apexMax: 4.2,
      overClear: 0.5, overApexMax: 6.5, overSpeedScale: 1.2,
    },
    // 무회전(style 'knuckle'): 퍼펙트 + 강슛 + 골까지 minDist m 이상이면 저절로. 회전 |w| ≤ spinMax(0 으로 찬다), 흔들림 세기 amp m/s² 를
    // physics.setWobble 로 켠다 (주파수 · 문턱 f1 · f2 · vMin · vFull · wMax · upScale 은 P 흐름의 BALANCE.ball.wobble). 위상은 rand(rng.sim) 세 번.
    // 흔들린 공이 틀 밖으로 나가지 않게 겨냥을 안쪽으로 당긴다: 옆 |z| ≤ aimMax m, 골라인 높이 ≤ maxHeight m.
    // near (12.1): 가까우면 흔들릴 틈이 없으므로 from m 에서는 옆 aim m 까지 겨누고, to m 에 이르며 aimMax 로 좁아진다 (거리는 공을 찬 자리의 것: 차지를 시작한
    // 자리보다 1.5 m 쯤 가깝다). 없으면 무회전이 시작되는 자리가 벽이었다: 슛 5 대 수비 5 의 퍼펙트가 17 · 18 · 20 m 에서 62 · 27 · 16%, 지금은 62 · 45 · 17%.
    // 17 m 안과 20 m 밖은 12.0.4 그대로다 (먼 슛이 전보다 잘 들어가면 안 된다)
    knuckle: { minDist: 16, spinMax: 3, amp: 15, aimMax: 1.5, maxHeight: 1.5, near: { from: 16, to: 18.5, aim: 1.85 } },
    // 깔아차기를 일부러(축구게임식): 뗄 때 스틱이 골문 반대쪽으로 pullDeg° 넘게 당겨져 있으면 그 힘 그대로 style 'low' (높이 lowHeight[1], 발사각 ≤ elevation.lowMax).
    // 스틱이 골문 정반대 ±backDeg° 면 겨냥은 자동(골키퍼 반대쪽).
    low: { pullDeg: 120, backDeg: 25 },
    // 거리의 규칙 (12.1, sim/range.js): 금색 칸은 goldFrom m 부터 goldPer m 마다 한 틱 좁아진다(goldMax 까지, sweet.min 밑으로는 안 내려간다).
    // near · far = 가까운 슛 · 중거리 · 먼 슛을 가르는 금(m, 슛 5), 슛 스탯 1 마다 perStat m 씩 멀어진다 (화면이 쓸 갈래 shotRange).
    // 중거리 한 방은 far 만 reach × perReach m 밀어 준다: 퍼펙트가 15% 쯤 들어가는 자리가 21 m 에서 1 · 2 · 3단계에 22 · 23.5 · 24.5 m 로 멀어진다
    range: { goldFrom: 18, goldPer: 2, goldMax: 5, near: 15, far: 21, perStat: 0.4, perReach: 0.5 },
    styleStartup: 4, // 감아차기 · 칩슛은 누른 틱에 차는 동작이 시작되어 이 틱 뒤에 공에 닿는다 (등급은 누른 틱)
    // 테두리 예고(FEEL F-09): ticks 틱 안에 골라인을 지날 슛의 예측 교차점이 골대 · 크로스바 안쪽 inside ~ 바깥 outside(크로스바 위는 over) m 이고
    // 빠르기 ≥ minSpeed, 골키퍼가 닿지 못하면 edge 사건 + 슬로 scale × slowTicks (태그 'edge', cooldown 틱에 한 번)
    edge: { ticks: 12, inside: 0.6, outside: 1.5, over: 0.9, minSpeed: 16, scale: 0.5, slowTicks: 12, cooldown: 600 },
    // 아까운 슛(FEEL F-09): 골라인 평면을 실제로 지난 점이 골대 밖 wide m 안 또는 크로스바 위 over m 안이면 nearMiss{part, dist}
    nearMiss: { wide: 1.5, over: 0.9 },
  },

  // ───────────────────────────────────────────────────────── 발리·헤딩 (자동 문맥)
  aerial: {
    reach: 1.8, // 수평 접근 한계
    jumpCap: 5.70, // 내 몸(p.d.own)과 기술의 뛰는 힘을 더한 값의 위 한계 m/s (GROW_SPEC 2.3)
    lungeSpeed: 8, // 만나는 자리로 몸을 옮기는 빠르기의 위 한계 (m/s)
    windowTicks: 20, // 이 시간 안에 닿을 공만
    minBallY: 0.4,
    lateTicks: 8, // 헤딩 · 발리 안내가 꺼진 뒤 이 틱 안에 누른 K · J 는 늦은 헤딩 누름 — 슬라이딩 · 잽으로 바꾸지 않고 버린다 (verify-gameplay)
    // 공중 슛(B)의 종류는 shoot.startAerial 이 위에서부터 고른다 (FOOTBALL2 5.3): 오버헤드 → 다이빙 헤딩 → 가위차기 → 헤딩 → 발리.
    volley: { yMin: 0.4, yMax: 1.2, speedScale: 1.08, errorScale: 1.4, reach: 1.2 }, // reach = 만나는 자리까지의 수평 거리(m) — 넘으면 높이에 맞는 헤딩(달려들어 머리로)
    header: { yMin: 1.2, yMax: 2.5, speedScale: 0.85, errorScale: 1.2 },
    // 오버헤드: 공 yMin–yMax m, 골문을 facingAway(100°) 넘게 등졌거나 스틱을 골문 반대로 pullAway(120°) 넘게 당기면서 minAway(70°) 넘게 등졌을 때.
    // 겨냥은 골키퍼 반대쪽 aimZ m (오차 ×1.8 이라 구석 shot.aim.autoSide 보다 안쪽). '돌아서 차는' 오차(error.offBalance)는 오버헤드에 붙지 않는다.
    overhead: { yMin: 0.9, yMax: 2.2, facingAway: 1.7453, pullAway: 2.0944, minAway: 1.2217, speedScale: 1.12, errorScale: 1.8, aimZ: 1.4 },
    // 다이빙 헤딩: 공 yMin–yMax m, 만나는 자리까지 reachMin–reachMax m, 선수 빠르기 ≥ minSpeed, 몸 방향과 공 쪽 ±cone. 찬 뒤 downTicks 틱 엎드렸다 getupTicks 틱 일어난다(넉다운 아님)
    diving: { yMin: 0.4, yMax: 1.0, reachMin: 1.2, reachMax: 2.4, minSpeed: 4, cone: 1.0472, speedScale: 0.95, errorScale: 1.3, downTicks: 40, getupTicks: 18, lungeSpeed: 12 },
    // 가위차기(옆 발리): 공 yMin–yMax m, 공이 오는 길과 몸 방향의 각 ≥ sideAngle(60°), 만나는 자리까지 ≤ reach m
    scissor: { yMin: 0.6, yMax: 1.4, sideAngle: 1.0472, reach: 1.4, speedScale: 1.05, errorScale: 1.5 },
    leadExtra: 1, // 공중 슛의 상태는 접촉 틱보다 이만큼 먼저 시작한 셈으로 친다(준비 동작 5.7 — 공중 창 판정은 그대로)
    // 공중 슛의 예고 슬로(태그 'aerial', FEEL F-13): 접촉 lead 틱 전부터. 배율 · 길이는 BALANCE.feel.classes[cls].slowmo, 없으면 이 값
    slow: { overhead: { lead: 10, scale: 0.35, ticks: 18 }, diving: { lead: 8, scale: 0.5, ticks: 10 }, scissor: { lead: 8, scale: 0.5, ticks: 12 } },
    // 공중 슛의 겨냥: 골라인에서의 목표 높이 height m. 발사각은 shoot.js 의 할선법(solveMax 까지), 오차를 더한 뒤 [elMin, elMax] 로 자른다
    aim: { height: 1.2, solveMax: 0.5, elMin: -0.35, elMax: 0.6 },
    timing: { perfectTicks: 4, perfectSpeedScale: 1.1, sloppySpeedScale: 0.8, sloppyErrorScale: 2.0, okSpeedScale: 1.0, okErrorScale: 1.3 }, // ok = 크로스에 미리 준비한 누름
    clearance: { distance: 18, angle: 0.6109 }, // 띄우는 킥 공통식으로 속도 계산
    headerPassMaxSpeed: 16,
    // 헤딩 패스는 스틱 ±cone · minDist–maxDist 의 동료에게. 없으면 우리 진영에서는 걷어내기(위쪽 성분 ≥ minUpfield), 상대 진영에서는 스틱 쪽 spaceDist m
    headerPass: { cone: 0.6981, minDist: 4, maxDist: 20, spaceDist: 8, spaceSpeed: 10 },
    clear: { speed: 15, up: 5, minUpfield: 0.3 },
    // 공중 경합: 같은 공을 ±tieTicks 안에 함께 노리면 점수 = perfectBonus·[정확] + powerWeight·힘 + defenderBonus·[자기 상자 안 수비] + noise·난수
    duel: { tieTicks: 2, radius: 1.4, powerWeight: 0.08, perfectBonus: 0.3, defenderBonus: 0.1, noise: 0.25 },
    recoveryTicks: 16,
    // 사람이 받는 동료 크로스 (PLAY3 2.5 · B.6): 남은 틱이 press 안이면 머리를 댄다(적어도 ok), perfect 안이면 정확. 골문 쪽으로 틱마다 turnPerTick(18°)
    // 까지 돌린다. 스틱 중립이고 공이 |z| > nearPostZ m 이면 가까운 골대를 겨냥한다
    human: { press: [5, 40], perfect: [8, 16], turnPerTick: 0.3142, nearPostZ: 2.5, armExtra: 20 }, // armExtra = 준비가 풀리기까지 press 의 끝에 더 기다리는 틱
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
    hold: { minTicks: 30, maxTicks: 90, hardMaxTicks: 180, backPassMaxTicks: 60, calmTicks: 30 },   // calmTicks: 필살 슛을 잡은 뒤 이만큼은 사람의 던지기 · 차기를 받지 않는다 (연타의 끝이 공을 흘리지 않게)
    throwBall: { maxDist: 14, speed: 13 },
    punt: { angle: 0.6981, minDist: 18, maxDist: 30, speedMax: 24 }, // 띄우는 킥 공통식으로 속도 계산
    openRadius: 4.0, // 이 안에 상대가 없으면 "비어 있음"
    normalSave: { base: 38, perDef: 4 }, // 필살 슛을 필살기 없이 막을 때 G = base + perDef·수비
    saveSpecialPerDef: 2, // 필살 세이브 G = power + perDef·(수비 - 5)
    position: { near: 0.9, far: 2.2, nearBonus: 6, farPenalty: 10 },
    // 강슛 쳐내기(FEEL F-04): 퍼펙트 슛 · 무회전 · 찬 빠르기 ≥ speed 인 슛은 잡기 가능 빠르기를 catchSpeed − catchCut 로 본다 (확률 아님)
    hardShot: { speed: 27, catchCut: 3 },
    // 슛 읽기(FOOTBALL2 4.3 "분명히 세지만 막을 수 있는 퍼펙트"): 땅 슛은 찬 자리–골라인 거리의 이 비율을 날아온 뒤에야 골키퍼가 읽기 시작한다
    // (keeper.shotOnGoal — 그 뒤에 반응 시간 reactionTicks 가 돈다). 세게 맞은 공일수록 늦게 읽힌다. 단계 shot.band 별, 확률 아님.
    // PLAY3 2.4: 톡 · 반도 읽는 데 시간이 걸린다. 두 팀 모두 사람이 없는 경기는 tap · half · full 을 아래 aiOnly 로 바꿔 읽는다.
    // perfect .58: 명세의 .50 으로는 16–20 m 구석을 노린 퍼펙트의 69%가 막혔다 (simtest shots C1 의 기준 25–60%, 정면 14 m 게이지 골 35–65% 와 함께 맞춘 값)
    read: { tap: 0.35, half: 0.30, full: 0.40, perfect: 0.58, over: 0 },
    // 가까이에서 찬 퍼펙트는 조금 일찍 읽는다: 거리 from m 안이면 perfect − cut, to m 부터는 그대로 (사이는 고르게). 그냥 .58 이면 정면 14 m 의 골이 66–69% 로 기준 65% 를
    // 넘고(humanplay G-S2), 모두 .55 로 낮추면 16–20 m 구석의 선방이 64% 로 기준 60% 를 넘는다(simtest shots C1)
    readNear: { from: 14, to: 16, cut: 0.05 },
    // 멀리서 찬 퍼펙트는 오는 내내 보인다: from m 부터 to m 까지 고르게 cut 만큼 일찍 읽는다 (12.1). 없으면 키운 선수(슛 9)의 퍼펙트가 동네 리그의 서툰 골키퍼(수비 2)에게
    // 22 · 24 · 26 m 에서 43 · 30 · 18% 들어갔다. 지금은 35 · 16 · 4%, 20 m 안은 그대로다. 중거리 한 방 · 춤추는 무회전으로 찬 공에는 skill 의 몫만 건다 (산 기술의 값)
    readLong: { from: 18, to: 26, cut: 0.12, skill: 0.25 },
    // 이보다 먼 데서(찬 자리에서 골문까지 m) 감아 찬 공은 골키퍼가 휘는 것을 끝까지 본다 (12.1, ai/gk.js). 없으면 20–24 m 에서 0% 이던 감아차기(슛 9 · 기술 9)가
    // 우리 진영 26–28 m 에서는 17–33% 들어갔다: 튀며 느려진 공을 골키퍼가 처음 읽은 자리에 서서 놓쳤다
    curlWatch: 23,
    // 칩슛: 이 비율을 날아올 때까지 골키퍼는 발이 묶여 공을 올려다본다 (물러나지 않는다) — 나와 있던 골키퍼의 머리 위를 넘기고, 골라인의 골키퍼는 그 뒤에 잡는다
    readChip: 0.6,
    // 공중 슛의 읽기: 종류 shot.kind → 타이밍 등급(perfect · ok · sloppy)별 같은 비율. 정확히 맞을수록 늦게 읽힌다.
    // 헤딩은 .5 / .4 로 두면 온 경기 헤딩의 62%가 골이 된다 (PLAY3 2.5). 명세의 .25 / .15 / .1 에서 조정 범위 끝(−0.10)까지 내렸다: 그 값으로는
    // controls_proof C-CR-3 의 장면에서 크로스의 61%가 골이었다 (기준 60%). 가위차기는 지금대로 바로 읽힌다.
    readAir: {
      overhead: { perfect: 0.5, ok: 0.3, sloppy: 0 }, header: { perfect: 0.15, ok: 0.05, sloppy: 0 },
      volley: { perfect: 0.5, ok: 0.4, sloppy: 0.15 }, diving: { perfect: 0.5, ok: 0.4, sloppy: 0.15 },
    },
    // PLAY3 2.4: jitterTicks = 반응 시간의 흔들림 ±틱, standTicks = 찬 뒤 이 틱 안에 다이빙 없이 서 있는 골키퍼는 몸에서 standReach m 안의 공만 막는다,
    // aiOnly = 두 팀 모두 사람이 없을 때 read 대신 쓰는 읽기 늦춤 (단계별 비율). 명세의 .25 / .20 / .35 로는 골이 경기당 7.5 (세 씨앗 120경기) 라
    // 명세 4.5 의 3번대로 두 번(−.10) 내렸다: 6.9. SIM-3 에서 clash.goalFrom −3 으로 필살 골이 줄어(6.9 → 5.5) 한 번(+.05),
    // SIM-4 에서 필살 슛 18 m 상한으로 다시 줄어(4.5–5.2) 또 한 번 되돌려 명세의 값이 되었다
    // standPerfect (12.1): 퍼펙트에는 그 틱이 이만큼 길다. 퍼펙트의 짧은 느린 화면 동안 골키퍼가 팔을 뻗어, 8–9 m 의 비스듬한 자리에서 퍼펙트가 가득 찬 슛보다 덜 들어갔다
    // (옆으로 30°, 8.5 m: 13% 대 93%). 4 면 8.5 m 까지 뒤지는 자리가 없고, 9 m 부터는 둘 다 막힌다
    jitterTicks: 5, standTicks: 14, standPerfect: 4, standReach: 0.1, aiOnly: { tap: 0.25, half: 0.20, full: 0.35 },
    // 슈퍼세이브(FEEL F-08): 퍼펙트 · 오버헤드 · 발리 · 정확 헤딩 · minDist m 밖에서 찬 빠르기 ≥ speed 의 풀차지를 막았거나 손끝 세이브면 save.super.
    // 쳐낸 슈퍼세이브에는 결과 슬로 scale × ticks (태그 'save')
    superSave: { speed: 27, minDist: 12, scale: 0.4, ticks: 12 },
    // 칩슛(shot.style 'chip')은 머리 위로 넘어가는 공: 높이 highY m 위에서는 손이 닿는 수평 거리가 줄어 reachY 에서 topReach m (머리 바로 위만).
    // 달려 나온 골키퍼의 앞 1.4 m · 높이 2.6 m 를 지나는 공까지 잡지 않게 — 골라인에 서 있는 골키퍼는 떨어지는 낮은 공을 그대로 잡는다.
    chip: { highY: 1.9, topReach: 0.45 },
    // 결정 순간 슬로(FEEL F-08): 슈퍼세이브감인 유효 슛에 다이빙을 시작했고 접촉까지 minLead 틱 이상 남았으면 scale × ticks (태그 'save', cooldown 틱에 한 번)
    saveSlow: { scale: 0.5, ticks: 12, minLead: 6, cooldown: 900 },
  },
};
