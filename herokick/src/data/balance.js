// 풍운축구: 영웅 격투 리그 — 밸런스·타격감·물리 상수 (데이터만, 로직 없음)
// 근거 문서: docs/GDD.md. 이 파일의 숫자가 기준이다(문서와 다르면 이 파일이 맞다).
//
// 단위: 길이 m, 시간은 따로 적지 않으면 "틱"(1틱 = 1/60 초), 속도 m/s, 가속도 m/s², 각도 rad.
// [a, b] 꼴의 "스탯 범위"는 능력치 1 → 10 에 선형 대응한다:
//     값 = a + (b - a) * (스탯 - 1) / 9          (스탯 5 는 약 44% 지점)
// "팀 프레임"은 자기 팀 공격 방향을 +x' 로 본 좌표다: x' = x * dir (팀 0: dir = +1, 팀 1: dir = -1).
// 확률은 0–1. 색은 '#RRGGBB'.

export const BALANCE = {
  version: 1,
  tick: 1 / 60, // 초
  tickRate: 60,

  // ───────────────────────────────────────────────────────── 경기장 치수 (BRIEF 3)
  field: {
    halfLength: 22, // 골라인 x = ±22
    halfWidth: 14, // 터치라인 z = ±14
    goal: { halfWidth: 2.75, height: 2.4, depth: 2.0, postRadius: 0.06 },
    fenceHeight: 1.0,
    centerCircleRadius: 5.0,
    goalArea: { depth: 7.0, halfWidth: 6.0 }, // 골키퍼 활동 구역(골라인에서 7 m, z ±6)
    spawn: {
      // 킥오프 대형 (팀 프레임). 킥오프 팀의 MF 가 센터 스폿에 선다.
      GK: { x: -20.5, z: 0 },
      DF: { x: -11, z: 0 },
      MF: { x: -3.5, z: 0 },
      FW1: { x: -1.2, z: -6.5 },
      FW2: { x: -1.2, z: 6.5 },
      kickoffTaker: { x: -0.6, z: 0 },
    },
  },

  // ───────────────────────────────────────────────────────── 경기 진행
  match: {
    halfSeconds: 120, // 기본 전·후반 길이(초)
    halfOptions: [60, 120, 180],
    intro: { ticks: 240, skipAfter: 30 }, // 입장 + VS
    kickoff: {
      setupTicks: 90, // 대형 정렬 시간(시계 멈춤)
      whistleTicks: 30, // 휘슬 후 조작 가능까지
      protectTicks: 90, // 이 시간 또는 첫 터치 전까지 상대는 센터 서클 밖
      protectRadius: 5.0,
    },
    goal: {
      netHitStop: 10,
      slowmoScale: 0.25,
      slowmoTicks: 30, // 실제 틱(느려진 화면 기준)
      netCamTicks: 40,
      celebrateTicks: 180,
      skipAfter: 60,
      bannerTicks: 120,
    },
    halftime: { cardTicks: 300, skipAfter: 60 },
    fulltime: { whistleTicks: 120 },
    buzzer: { maxExtendTicks: 180 }, // 0:00 에 슛·필살기가 날아가는 중이면 끝날 때까지 연장
    golden: {
      fillKiAtTicks: 2700, // 연장 45초: 전원 기력 3칸
      weakenGkAtTicks: 5400, // 연장 90초: 골키퍼 필살 세이브 봉인 + 반응 지연
      weakenGkReactionAdd: 6,
      noGkAtTicks: 9000, // 연장 150초: 골키퍼 탈진(빈 골문)
      judgeAtTicks: 12000, // 연장 200초: 그래도 안 끝나면 판정(유효 슈팅 → 슈팅 → 점유율)
    },
    stall: {
      noTouchTicks: 480, // 8초 동안 아무도 공을 못 건드리면 센터에 드롭볼
      gkHoldMaxTicks: 180,
      dropBallHeight: 3.0,
    },
    assistWindowTicks: 300, // 이 안에 받은 패스의 주인이 도움
    mvp: { goal: 3, assist: 2, steal: 1, knockdown: 0.5, save: 1.5, perfectDodge: 1, clashWin: 2 },
    // 튜닝 목표(시뮬 테스트가 확인하는 범위, 2분×2 기준)
    targets: {
      goalsPerMatch: [4, 7],
      specialsPerTeam: [10, 14],
      possessionChangesPerMin: [8, 12],
      knockdownsPerMin: [4, 6],
      passCompletion: [0.62, 0.8],
    },
  },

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

  // ───────────────────────────────────────────────────────── 선수 이동
  player: {
    radius: 0.4,
    height: 1.8,
    headY: 1.65,
    massBase: 60, // 밀어내기 질량 = massBase + massPerPower * 힘
    massPerPower: 6,
    separationStiffness: 0.5, // 겹친 깊이의 이 비율을 매 틱 밀어냄
    speed: {
      walk: 2.4,
      run: [4.6, 6.0], // 속도 스탯 범위
      sprint: [6.2, 8.2], // 속도 스탯 범위
      ballRunScale: 0.94,
      ballSprintScale: 0.9,
      chargeMoveScale: 0.55, // 슛 충전 중
      exhaustedScale: 0.9, // 지친 상태의 달리기
    },
    accel: {
      ground: 34, // 목표 속도로 끌어가는 가속
      sprint: 22, // 달리기 → 스프린트 구간
      decel: 42, // 입력 없음
      brake: 50, // 반대 방향 입력
      knockbackFriction: 12, // 넉백 미끄러짐 감속(× max(traction, knockbackTractionMin))
      knockbackTractionMin: 0.35,
      // 모든 값에 경기장 traction 을 곱한다. 공중에서는 조작 불가.
    },
    turn: {
      idle: 20, // rad/s
      run: 13,
      sprint: 6.5,
      ballRun: [8.0, 11.5], // 기술 스탯 범위
      ballSprint: [3.8, 6.2], // 기술 스탯 범위
      chargeScale: 0.6,
      cutbackAngle: 2.0944, // 120°: 스프린트 드리블 중 이보다 크게 꺾으면 급정지 턴
      cutbackTicks: 10,
      cutbackSpeedScale: 0.3,
    },
    stamina: {
      max: 100,
      sprintDrainPerSec: 20,
      ballSprintDrainPerSec: 24,
      regenRunPerSec: 18,
      regenIdlePerSec: 30,
      regenDelayTicks: 24,
      exhaustedRecover: 25, // 0 이 되면 이 값까지 찰 때까지 스프린트 불가
      costDodge: 12,
      costSpin: 14,
      costSlide: 8,
      costBarge: 6,
    },
    jump: { vel: 5.2 }, // 헤딩 점프 초속도(× jumpScale)
  },

  // ───────────────────────────────────────────────────────── 공 물리
  ball: {
    radius: 0.11,
    gravityStd: 20, // 기준 중력(잔디). 실제 값은 경기장 physics.gravity
    airDragStd: 0.012, // a = -k·|v|·v  (k 단위 1/m). 실제 값은 경기장 physics.airDrag
    magnus: 0.012, // a = magnus · (airDrag / airDragStd) · (ω × v)  — 공기가 옅으면 덜 휜다
    spinMax: 80, // rad/s
    spinDecayAir: 0.6, // 1/s (ω *= exp(-k·dt))
    spinDecayGround: 4.0, // 1/s (구르는 동안 옆 스핀)
    maxSpeed: 60,
    substepDistance: 0.15, // 한 스텝 이동량이 이보다 크면 서브스텝으로 쪼갠다
    bounce: {
      // vy' = ballBounce · |vy|.  수평: v' = max(vGrip, v - μb · (1 + ballBounce) · |vy|)
      minVy: 0.9, // 튄 뒤 수직 속도가 이보다 작으면 구르기로 전환
      frictionBase: 0.15, // μb = frictionBase + frictionPerRoll · ballFriction
      frictionPerRoll: 0.04,
      gripKeep: 0.6, // vGrip = gripKeep · v - gripSpin · r · ω백스핀   (속 빈 공의 구름 조건)
      gripSpin: 0.4,
      spinKeepSide: 0.6, // 바운스 뒤 남는 옆 스핀
      spinKeepTop: 0.3, // 바운스 뒤 남는 톱·백스핀
    },
    roll: { stopSpeed: 0.15 },
    wall: { fenceRestitution: 0.55, upperRestitution: 0.4, tangentKeep: 0.9 },
    post: { restitution: 0.7 },
    net: { restitution: 0.1, damp: 0.15 },
    body: {
      restitution: 0.35, // 선수 몸에 맞고 튈 때
      blockStaggerSpeed: 24, // 이보다 빠른 공을 몸으로 막으면 휘청
      blockPoise: 10,
      blockHitstun: 12,
    },
  },

  // ───────────────────────────────────────────────────────── 드리블·소유
  dribble: {
    offsetRun: 0.55, // 발 앞 기준 거리
    offsetSprint: 0.8,
    offsetCharge: 0.45,
    touchPeriodRun: 18, // 터치 주기(틱)
    touchPeriodSprint: 13,
    touchPushRun: 0.22, // 터치 때 공이 앞으로 더 나가는 거리
    touchPushSprint: 0.48,
    followGain: 16, // 공 속도 = 선수 속도 + (기준점 - 공) · gain  (1/s)
    controlRadius: 1.35, // 이보다 멀어진 채
    lostTicks: 6, //   이 틱이 지나면 소유 상실
    exposed: {
      // "노출" 상태: 상대가 닿기만 해도 뺏긴다
      sprintTouchTicks: 5, // 스프린트 터치 직후
      trapTicks: 6, // 받는 순간
      spinRecoveryTicks: 8, // 스핀 무브 끝
      cutbackTicks: 10, // 급정지 턴
    },
    shieldArc: 2.0944, // 120°: 수비가 등 뒤 이 범위에 있으면 발 뻗기 불가
    reacquire: { kickerTicks: 14, victimTicks: 30, attackerTicks: 8 }, // 다시 잡을 수 있기까지
  },

  trap: {
    radius: 0.9, // 발밑 수평 반경
    radiusTarget: 1.25, // 패스 받는 대상
    footMaxY: 1.0,
    chestMaxY: 1.5,
    speedMax: [15, 24], // 기술 스탯 범위: 이보다 빠른 공은 못 잡고 몸에 맞고 튄다
    settleTicks: 6,
    assistTicks: 20, // 받는 선수가 공 경로로 자동 접근
    assistMaxStep: 1.2, // 자동 접근 최대 거리(m)
  },

  // ───────────────────────────────────────────────────────── 패스
  pass: {
    startupTicks: 3,
    recoveryTicks: 8,
    // 받는 선수 고르기 (사람의 스틱, GAMEPLAY_SPEC §3.1). 점수(작을수록) = angleWeight·min(각,cone)/cone + outerWeight·(각−cone)/cone
    //   + distWeight·거리 + 길 위험(0 · 0.5 · 1)·laneWeight(띄우는 공은 laneWeightAir) + markWeight·(markRadius − 가장 가까운 상대)/markRadius.
    // 스틱에서 snapAngle 안의 동료는 길과 상관없이 그 선수 (여럿이면 각 + snapDistWeight·거리가 작은 쪽). coneMax 밖은 절대 고르지 않는다. 우리 골키퍼는 우리 진영의 뚜렷한 백패스(±gkBackCone)만.
    target: {
      cone: 0.5236, coneMax: 0.8727, minDist: 2, maxDist: 34, // 30° · 50°
      angleWeight: 1.0, outerWeight: 2.0, distWeight: 0.0125,
      laneWeight: 0.8, laneWeightAir: 0.25, laneHalfWidth: 1.2, oppRunSpeed: 7.0,
      markWeight: 0.35, markRadius: 1.5,
      snapAngle: 0.2094, // 12°
      snapDistWeight: 0.0087, // rad/m (0.5°/m) — snapAngle 안 후보는 각 + 이 값·거리가 작은 선수 (한 줄에 선 두 동료: 앞의 선수, verify-gameplay)
      leadMaxSec: 0.6,
      gkBackCone: 0.4363, // 25°
    },
    // 받을 동료가 스틱 ±coneMax 안에 없으면 스틱 쪽 빈 곳으로: 짧게 = 땅볼 shortDist m (도착 shortArrive m/s), 길게 = 스루 longDist m
    space: { shortDist: 10, shortArrive: 3.5, longDist: 16, longArrive: 4.0, edgeMargin: 2.5 },
    // 크로스 (GAMEPLAY_SPEC §3.5): 상대 진영 측면(x' ≥ 6, |z| ≥ 6.5)에서 길게 누르고 스틱이 상자 가운데 쪽 ±aimCone 이거나 받는 동료가
    // 상자 안이면. 떨어지는 자리 = 받는 동료의 달려갈 자리 또는 스틱이 고른 구역(가까운 골대 · 먼 골대 · 페널티 지점, z 는 차는 쪽 = +).
    // 비행 시간 = clamp(base + perM·거리, min, max) 초, 머리 높이(arriveHeight)에 닿게 물리 그대로 두 번 고쳐 푼다. 안쪽으로 감기는 옆 스핀 curl.
    cross: {
      zone: { minX: 6, minAbsZ: 6.5 },
      aimCone: 1.309, // 75° (계약과 다름: 명세 60° — 8방향 키보드의 → 가 측면 대부분에서 들어가게)
      zoneSplit: 0.4363, // 스틱이 상자 가운데 방향에서 골라인 쪽으로 25° 넘게 = 가까운 골대, 반대쪽으로 25° 넘게 = 페널티 지점, 그 사이 = 먼 골대
      boxCentre: { x: 17, z: 0 }, boxReceiver: { minX: 14, maxAbsZ: 8 },
      targets: { near: { x: 18.6, z: 2.2 }, far: { x: 18.0, z: -3.2 }, spot: { x: 15.0, z: -0.5 } },
      clamp: { minX: 13.5, maxX: 19.8, maxAbsZ: 5.5 },
      autoMateRadius: 6, // 스틱 중립: 동료가 이 안에 있는 구역 가운데 상대와 가장 먼 곳
      arriveHeight: 1.75, heightRange: [1.4, 2.3],
      flight: { base: 0.62, perM: 0.028, min: 0.85, max: 1.35 },
      speedMax: 25,
      curl: 16, // rad/s
      solveIters: 2,
      receiverLeadSec: 1.0,
      // 받는 동료가 있을 때 떨어지는 점 고르기: 그의 달리는 자리와 세 구역 가운데 min(T − t동료 + ballSlack, t상대 − t동료) + (달리는 자리면 runBonus) 가 큰 곳.
      // 사람이 넘겨받는 크로스(반자동 · 자동)는 앞섬 handedLeadSec, 반응 handedReactSec, 준비 걸음(arm.maxStep) 밖의 구역은 빼고.
      pick: { headReach: 0.6, gkReach: 1.2, ballSlack: 0.3, runBonus: 0.15, handedLeadSec: 0.25, handedReactSec: 0.2 },
      error: { perStat: 0.0087, pressure: 0.0349, turned: 0.0524, heightSd: 0.12 }, // (10 − 패스) × 0.5° · 압박 +2° · 돌아서 +3° · 도착 높이 표준편차 0.12 m (명세의 vy ±4% 는 중력 20 에서 ±0.5 m 라 머리 높이를 벗어남)
      arm: { windowTicks: 40, radius: 4.0, maxStep: 3.0 }, // 날아오는 동료 크로스에 미리 A · B: 40틱 · 4 m 안이면 "준비" — 만나는 자리로 최대 3 m 다가가 받는다
      // 앞을 막은 수비 넘기기 (fix-gameplay F6): 길 위 가장 가까운 상대(옆 lateral m, 0.5 m < 앞 < 거리 − endGap)의 헤딩 원(aerial.reach × reachScale)에
      // 공이 들어가는 자리에서 height m 위가 될 때까지 비행 시간을 step 초씩(최대 maxSteps 번, flight.max + extraMax 까지) 늘린다. 그 자리가 minEnter m 보다
      // 가까우면(코앞의 수비) 넘기지 않는다. 비행 시간은 중력이 낮으면 √(20/g) 배 (달: 높고 둥실 뜬 크로스).
      lift: { lateral: 2.2, endGap: 3.0, reachScale: 0.9, height: 2.65, minEnter: 1.1, step: 0.08, maxSteps: 10, extraMax: 0.5 },
    },
    ground: {
      arriveSpeed: 7.5, // 받는 발밑 도착 속도
      firmArriveSpeed: 9.5, // 길게 눌렀는데 로빙·스루 조건이 아니면 "강한 패스"
      spaceSpeed: 12, // 받을 동료가 없을 때 스틱 방향 빈 곳으로
      dragDecel: 1.3, // 공기저항 보정(등가 감속, × airDrag / airDragStd)
      speedMin: 8,
      speedMax: [15.5, 21], // 패스 스탯 범위
      leadFactor: 0.6, // 받는 선수 이동 예측 비율
      // v0 = clamp( sqrt(arrive² + 2·(ballFriction + dragDecel·airDrag/airDragStd)·d), min, max )
    },
    lob: {
      angle: 0.6632, // 38°
      angleMin: 0.5236, // 30°
      angleMax: 0.9599, // 55°
      blockerDist: 3.0, // (옛 값, 읽지 않음) 아래 clear* 로 바뀌었다
      // 길 위의 상대(옆 blockerLateral m 안, 0.5 m < 앞 < 거리 − blockerEndGap)를 clearHeight m 위로 넘길 때까지 각을 clearStep 씩 올린다 (최대 angleMax)
      clearHeight: 2.35, clearStep: 0.0698, blockerLateral: 1.6, blockerEndGap: 3.0,
      flatFromDist: 22, // 이 거리 이상이고 길이 비었으면 angleMin (낮고 빠른 롱패스)
      dragCompPerDist: 0.3,
      backspin: 12, // rad/s
      minDist: 8,
      speedMax: 26,
      leadFactor: 0.9,
      // 띄우는 킥 공통식: v0 = (1 + dragCompPerDist·airDrag·d) · sqrt(g·d / sin 2θ)
    },
    through: {
      arriveSpeed: 5.5,
      lead: [3.5, 8.0], // 패스 스탯 범위: 받는 선수 앞 공간(m)
      leadFactor: 1.0,
      minForward: 3.0, // 받는 선수가 차는 선수보다 이만큼(팀 좌표 x') 앞일 때만 스루 — 뒤 · 옆 동료는 강한 패스(firm)
      runMinSpeed: 2.0, runMinDot: 0.3, // 받는 선수가 이 빠르기 넘게 앞쪽(달리는 방향 · 공격 방향 cos ≥ runMinDot)으로 달리면 앞 공간을 그 달리는 쪽에
    },
    auto: { laneHalfWidth: 1.6, lobDistance: 16, throughSpace: 6 }, // 길게 누름의 자동 판단
    oneTouch: { bufferTicks: 12, speedScale: 1.1, errorAdd: 0.0349 }, // +2°
    error: {
      perStat: 0.01047, // (10 - 패스) × 0.6°
      pressure: 0.0349, // 상대가 1.5 m 안: +2°
      pressureRadius: 1.5,
      turned: 0.0524, // 90° 넘게 돌아서 찰 때: +3°
      lobScale: 1.3,
    },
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

  // ───────────────────────────────────────────────────────── 격투
  combat: {
    // 3연타. startup/active/recovery 는 틱. range 는 공격자 중심에서, arc 는 정면 기준 반각.
    strikes: [
      {
        id: 'jab', name: '잽', startup: 4, active: 3, recovery: 9, cancelFrom: 7,
        range: 1.25, arc: 0.8727, lunge: 0.5,
        poise: 18, knockback: 2.2, hitstun: 16, hitStop: 3, feel: 'light',
        pop: { speed: 4.5, up: 2.5 }, // 공 가진 선수를 맞혔을 때 공이 튀는 속도
      },
      {
        id: 'hook', name: '훅', startup: 5, active: 3, recovery: 11, cancelFrom: 8,
        range: 1.35, arc: 1.0472, lunge: 0.6,
        poise: 24, knockback: 3.2, hitstun: 20, hitStop: 4, feel: 'medium',
        pop: { speed: 6.0, up: 3.0 },
      },
      {
        id: 'roundhouse', name: '돌려차기', startup: 7, active: 4, recovery: 16, cancelFrom: 99,
        range: 1.6, arc: 1.309, lunge: 0.9,
        poise: 40, launch: { speed: 5.0, up: 6.5 }, hitStop: 8, feel: 'heavy', downTicks: 100,
        pop: { speed: 7.5, up: 5.5 },
      },
    ],
    chain: {
      bufferTicks: 10,
      resetTicks: 30, // 마지막 타격 뒤 이 시간 안에 안 누르면 1타로 돌아감
      lockOnRange: 2.4,
      lockOnArc: 1.2217, // 70°
      lockOnTurn: 0.6981, // 타격 시작 때 최대 40° 자동 조준
      comboGapTicks: 45, // 같은 상대를 이 간격 안에 다시 맞히면 연타 수가 이어진다
    },
    powerScalePerPoint: 0.04, // 균형 피해 × (1 + 0.04 · (힘 - 5))
    barge: {
      // 어깨치기: 공 없이 스프린트(Shift · 터치 스틱 끝까지) + A — 빠르기와 상관없이. 스프린트 없이 A 여도 6 m/s 넘게 스프린트 중이면 (예전 규칙)
      minSpeed: 6.0, startup: 3, active: 10, recovery: 14, dash: 2.2, radius: 1.1, arc: 0.6981,
      poise: 30, poisePerPower: 2, knockback: 6.5, knockbackPerPower: 0.3,
      hitstun: 22, hitStop: 5, feel: 'heavy', pop: { speed: 7.0, up: 3.0 },
      staminaMin: 6, // = player.stamina.costBarge. 모자라면 잽
      dashScaleMin: 0.55, // 돌진 거리 × clamp(빠르기 / minSpeed, dashScaleMin, 1): 서서 하면 짧은 밀치기(약 1.2 m)
      aim: { cone: 0.6109, range: 3.2 }, // ±35°, 3.2 m 안의 상대(공 가진 상대 먼저)로 자동 조준
      maxTurnFromVel: 1.0472, // 2 m/s 넘게 달리는 중이면 달리는 방향에서 60° 까지만 꺾는다
      turn: { free: 1.0472, perExtraTick: 0.3491, maxExtra: 6 }, // 서서(또는 천천히) 크게 돌면: 60° 까지는 준비 3틱 안에, 넘으면 20° 마다 +1틱 제자리에서 돈 뒤 돌진 (뒤로 = 9틱, 휙 돌지 않는다)
    },
    slide: {
      // 슬라이딩 태클: 공 없이 B
      startup: 5, active: 24, recovery: 18, whiffRecovery: 24,
      speedStart: 11, speedEnd: 5, // 선형 감속 → 약 3.2 m
      length: 1.1, halfWidth: 0.55, maxHitY: 0.9,
      poise: 45, knockback: 4.5, hitstun: 26, hitStop: 6, feel: 'heavy',
      backArc: 2.0944, backScale: 1.3, // 뒤에서 걸면 피해 ×1.3
      ballReach: 0.7, ballKick: 9.0, ballKickInherit: 0.3, ballUp: 1.5,
      cleanSteal: [0.3, 0.75], // 수비 스탯 범위: 공을 차 내지 않고 바로 소유할 확률
      // 방향 · 자동 조준 · 자연스러운 돌기 (GAMEPLAY_SPEC §4.2). 방향 = 스틱(stickMin 이상) 아니면 몸 방향.
      stickMin: 0.3,
      aim: { cone: 0.6981, reach: 4.2, leadTicks: 12, nowCone: 0.6981, maxCorrect: 0.5236, leadSlack: 1.2 }, // 공 길 위에서 미끄럼이 먼저 닿는 자리(짧은 앞섬 12틱까지 2틱 간격, 없으면 준비가 끝날 때의 공 자리)가 ±40° · 4.2 m 안이거나 지금 공 · 공 가진 몸이 ±40° 안이면 그쪽으로 — 스틱에서 최대 30° (fix-gameplay F5: 75° 와 먼 앞섬은 엉뚱한 쪽으로 미끄러졌다)
      turn: { free: 1.0472, perExtraTick: 0.3491, maxExtra: 6 }, // 60° 까지는 준비 틱 안에 돈다. 넘으면 20° 마다 +1틱 (뒤로 돌기 = 11틱)
      lunge: { minScale: 0.5, extra: 0.8, full: 3.2 }, // 가까운 목표: 미끄럼 빠르기 × clamp((거리 + extra) / full, minScale, 1)
      phase: { downFrac: 0.6 }, // act.phase: windup → slide → down(회복의 앞 60%) → rise
    },
    dodge: {
      // 구르기 회피: 공 없이 C
      total: 28, iStart: 2, iEnd: 14, moveTicks: 20, distance: 3.4, cancelFrom: 22, cooldown: 12,
    },
    spin: {
      // 스핀 무브: 공 가지고 C
      total: 22, iStart: 2, iEnd: 12, moveTicks: 20, distance: 2.4, cooldown: 40,
    },
    perfectDodge: {
      // 절묘한 회피
      windowStart: 2, windowEnd: 9, // 회피 시작 뒤 이 틱 사이에 맞았어야 할 공격을 피하면 성립
      slowScale: 0.3, slowTicks: 36, // 회피자를 뺀 전부(공·시계 포함)가 느려진다
      ki: 0.4,
      counterTicks: 90, // 반격 유효 시간
      counterStartupCut: 2,
      counterPoiseScale: 2.0,
      counterHitStop: 10,
      spinBurstScale: 1.25, spinBurstTicks: 60, // 스핀 무브로 성공했을 때 가속
    },
    poise: {
      max: [80, 125], // 힘 스탯 범위
      regenPerSec: 25,
      regenDelayTicks: 90,
      gkAreaScale: 0.5, // 골키퍼가 자기 구역 안에서 받는 균형 피해
    },
    knockdown: {
      minTicks: 90, // 1.5초
      maxTicks: 150, // 2.5초
      perOverkill: 1.0, // 초과 피해 1당 +1틱
      launcherTicks: 100,
      specialTicks: 120,
      hazardTicks: 110,
      getupTicks: 24, // 넉다운 시간의 마지막 구간(일어나는 동작)
      wakeInvulnTicks: 30, // 조작 회복 뒤 무적
      techWindowTicks: 8, // 착지 직전 C: 낙법
      techRoll: 1.5,
    },
    juggle: { maxAirHits: 3, airHitUp: 2.5, spikeVy: -8.0 }, // 공중 3번째 타격(또는 공중 돌려차기)은 내려찍기
    steal: {
      pokeRange: 0.55, // 발 뻗기: 공과 이 거리 안
      contestIntervalTicks: 10,
      contestBase: 0.1, // P = clamp(base + perStat · (수비 - 기술), min, max)
      contestPerStat: 0.04,
      contestMin: 0.02,
      contestMax: 0.4,
    },
    popLoose: { inheritCarrier: 0.5, yawJitter: 0.4363, specialDefault: { speed: 6.0, up: 4.0 } }, // ±25°
    bodyContest: {
      // 드리블 스프린트 몸싸움(힘 스탯 차)
      powerDiff: 2, loserStaggerTicks: 10, loserPoise: 12, carrierSlowScale: 0.6, carrierSlowTicks: 12,
    },
  },

  // ───────────────────────────────────────────────────────── 기력 게이지
  ki: {
    max: 3,
    start: 0.5,
    startCaptain: 1.0,
    halftimeBonus: 0.4,
    passivePerSec: 0.006,
    gain: {
      jabHit: 0.05, hookHit: 0.07, launcherHit: 0.12, bargeHit: 0.1, counterHit: 0.2, airHit: 0.05, combo5: 0.1,
      slideBall: 0.15, slidePlayer: 0.08, poke: 0.1, shotBlock: 0.1, aerialWin: 0.08,
      passDone: 0.08, passReceive: 0.04, longPassDone: 0.12, oneTouch: 0.04,
      shotOnTarget: 0.1, goal: 0.3, assist: 0.2,
      gotHit: 0.04, knockedDown: 0.1, perfectDodge: 0.4,
      gkCatch: 0.2, gkParry: 0.12,
    },
    concede: 0.4, // 실점한 팀 전원
    comeback: {
      scaleByDeficit: [1.0, 1.25, 1.5, 1.75], // 0, 1, 2, 3점 이상 뒤질 때 획득 배율
      tricklePerSecAt3: 0.02, // 3점 이상 뒤지면 추가 자연 회복
    },
    cost: { special: 1, ultimate: 3, saveSpecial: 1 },
    refund: { savedSpecialShot: 0.25, gkClashWin: 0.2 },
  },

  // ───────────────────────────────────────────────────────── 필살기
  special: {
    // 컷인 정지(틱). first = 그 경기에서 처음, repeat = 두 번째부터. 설정 '짧게' = short, '끔' = off.
    cutin: {
      shot: { first: 54, repeat: 30 },
      dribble: { first: 36, repeat: 20 },
      defense: { first: 36, repeat: 20 },
      save: { first: 42, repeat: 24 },
      ultimate: { first: 132, repeat: 72 },
      short: 20,
      off: 6,
    },
    shotZoneMinX: 0, // 팀 프레임 x' > 0 (상대 진영)에서 S = 필살 슛
    ultimateMinX: -15, // 궁극기는 자기 골 구역 밖에서만
    powerGuide: { shot: [60, 85], save: [65, 90], dribble: [50, 80], defense: [50, 80], ultimate: [95, 105] },
    aim: { goalHalf: 2.2, autoSide: 1.8, defaultY: 1.2, startY: 0.6 },
    queuePriority: ['save', 'defense', 'shot', 'ultimate', 'dribble'], // 같은 틱에 겹치면 이 순서로 컷인 (같은 종류끼리는 공에 가까운 쪽 → 난수, ARCHITECTURE 20.4)
    hitCancel: true, // 타격이 맞았을 때 그 동작을 끊고 필살기로 이어 갈 수 있다
    duel: { random: 5, loserStaggerTicks: 30, dashCutTicks: 10 }, // 필살 돌파 대 필살 수비: power 비교(동점은 수비 승)
    // 슛 위력 S = power · f(d) + perShotStat · (슛 - 5) + bonus - 손실 ± random
    power: {
      distRef: 10, distSlope: 0.012, distMin: 0.8, distMax: 1.1, // f = clamp(max - slope·(d - ref), min, max)
      perShotStat: 1.5,
      random: 6,
      stopBelow: 25, // 손실로 S 가 이 밑으로 떨어지면 슛이 죽고 공이 흘러나온다
      stopSpeedKeep: 0.3, // 죽은 슛이 물리로 돌아올 때 남는 속도 비율
      chargeMaxTicks: 30, // S 를 누르고 있으면 "기 모으기": 떼는 순간(또는 30틱) 컷인 시작
      chargeBonus: 5, // 끝까지 모으면 S +5 (모으는 동안은 무방비)
      bodyBlockLoss: 10, // 기본: 몸으로 막을 때
    },
    shot: {
      blast: {
        windup: 20, speedBase: 34, speedPerPower: 0.1, startY: 0.6, aimY: 1.2,
        hitRadius: 0.9, poise: 70, knockback: 7.5, knockUp: 4.0, powerLossPerHit: 5,
        telegraphHalfWidth: 0.9,
      },
      curve: {
        windup: 22, speedBase: 27, speedPerPower: 0.08,
        ampFactor: 0.22, ampMin: 2.5, ampMax: 6.0, ampDecay: 0.35, arcHeight: 1.6,
        hitRadius: 0.45, poise: 40, powerLossPerHit: 10, readFactor: 1.0,
      },
      drop: {
        windup: 24, riseTicks: 30, hangTicks: 8,
        apexBase: 9, apexPerPower: 0.03, apexAt: 0.45,
        diveSpeedBase: 40, diveSpeedPerPower: 0.12, targetY: 0.5,
        powerBonus: 6, impactRadius: 2.5, impactPoise: 50, wallBlockDist: 2.5,
      },
      split: {
        windup: 20, count: 3, countHigh: 5, highPower: 85,
        speedBase: 30, speedPerPower: 0.08, spreadZ: 2.2, bulge: 1.2, tellFrom: 0.7,
        hitRadius: 0.4, powerLossPerHit: 10, readFactor: 0.6,
      },
      ground: {
        windup: 24, speedBase: 30, speedPerPower: 0.08, aimY: 0.3,
        halfWidth: 1.6, maxHitY: 1.0, poise: 60, launchUp: 6.5, launchSide: 3.0, powerLossPerHit: 4,
        parryPopUp: 8.0, clashRingRadius: 3.0, clashRingPoise: 25, fissureTicks: 90,
      },
      zigzag: {
        windup: 18, segments: 4, speedBase: 44, speedPerPower: 0.1,
        ampFactor: 0.16, ampMin: 2.0, ampMax: 4.5, pauseTicks: 4, y: 1.0,
        hitRadius: 0.7, stunTicks: 40, poise: 30, powerLossPerHit: 3, interceptLoss: 15, readFactor: 0.9,
      },
      giant: {
        windup: 28, growTicks: 12, radius: 1.1, speedBase: 19, speedPerPower: 0.05,
        hitRadius: 1.4, poise: 80, knockback: 8.0, powerBonus: 12, powerLossPerHit: 3,
        strikeLoss: { jab: 4, hook: 5, roundhouse: 8, slide: 8, barge: 6 }, specialLossFactor: 0.4,
      },
      vanish: {
        windup: 20, visibleFrac: 0.3, visibleMin: 4.0, speedA: 30, fadeTicks: 10, hiddenTicks: 24,
        minAimZ: 1.2, fakeZ: 2.0, reappearDist: 5.5, reappearZFactor: 0.5, speedBBase: 38, speedBPerPower: 0.1,
        hitRadius: 0.4, powerLossPerHit: 10, readFactor: 0.7,
      },
    },
    dribble: {
      dash: {
        windup: 8, active: 30, recovery: 10, speed: 16, steer: 1.2, // steer rad/s
        hitRadius: 1.0, poise: 45, knockback: 6.0, knockUp: 3.0, wallStagger: 30,
      },
      whirl: {
        windup: 10, active: 48, recovery: 14, moveSpeed: 6,
        pullRadius: 2.6, pullSpeed: 3.0, launchRadius: 1.6, launchUp: 8.0, launchOut: 3.0, poise: 60,
      },
      blink: {
        windup: 6, travelTicks: 4, distance: 7.5, landClear: 0.8, invulnAfter: 10, recovery: 6,
        decoyTicks: 30, decoyFoolTicks: 20,
      },
      ride: {
        windup: 16, active: 75, recovery: 12, speed: 12, turn: 1.6, hitRadius: 1.3,
        poise: 70, knockback: 7.0, knockUp: 4.0, shotSpeedScale: 1.15, autoDismountDist: 6, dismountStagger: 40,
      },
      clone: {
        windup: 8, count: 2, spread: 0.6109, ticks: 90, speedScale: 1.15, recovery: 4, whiffPenaltyTicks: 20,
      },
    },
    defense: {
      shock: {
        windup: 14, active: 6, recovery: 18, radius: 4.5, expandPerTick: 0.75,
        poise: 100, launchUp: 5.5, launchOut: 4.0, airborneImmuneY: 0.6, ballHomeSpeed: 14,
      },
      rush: {
        windup: 8, active: 24, recovery: 16, hitRecovery: 6, speed: 20, hitRadius: 1.1, aimArc: 0.5236,
        poiseCarrier: 100, poiseOther: 60, knockback: 6.0,
      },
      pull: {
        windup: 12, active: 36, recovery: 14, range: 12, halfAngle: 0.4363,
        carrierHoldTicks: 12, powerMargin: 3, carrierSlowScale: 0.5,
        ballAccel: 30, ballMaxSpeed: 18, playerDragSpeed: 5, endStaggerRadius: 2.0, endStaggerTicks: 30,
        shotSlowScale: 0.7, specialShotLoss: 8,
      },
      wall: {
        windup: 10, recovery: 12, distance: 3.0, width: 7.0, height: 3.2, thickness: 0.6, ticks: 150,
        ballRestitution: 0.5, shotLossFactor: 0.5,
      },
      freeze: {
        windup: 12, recovery: 14, radius: 3.5, ahead: 5.0, autoAimRange: 9, autoAimArc: 0.6981,
        bindTicks: 90, bindMinTicks: 45, mashCutTicks: 4, fieldTicks: 60, fieldMoveScale: 0.5,
      },
    },
    save: {
      // 격돌에서 골키퍼 방어력 G 에 더해지는 상성(슛 원형별)
      wall: { matchup: { blast: 8, giant: 8, ground: 8, drop: -8, vanish: -8, curve: -8 }, reboundSpeed: 12, deadDropDist: 2.0, deadDropSpeed: 3 },
      catch: { matchup: { split: 0, giant: -6 }, ignorePosition: true, parryToCatch: 0.5 },
      punch: { powerBonus: 5, reflectSpeed: 26, reflectAngle: 0.4363, reflectHitDist: 10, reflectPoise: 50, perfectDelta: -20, perfectShotPower: 40 },
      time: { stopTicks: 45, goalSpan: 20 }, // Δ > 0 일 때 골 확률 = clamp(Δ / goalSpan, 0, 1)
    },
    // 발동 동작(BRIEF 5.1 의 2박자). lead = 화면에서 걸리는 실제 틱(0.6–1.2초), at = 차는 점 [왼쪽+ · 위 · 앞] m,
    // advance = 선수가 나아가는 거리 m, pre = 앞 동작이 차지하는 비율, pop = 공 띄우기 모양 (ARCHITECTURE 14.5)
    choreo: {
      ultPre: 48, // 궁극기: 발동 동작 앞에 붙는 소환 준비의 실제 틱
      launch: {
        overhead: { lead: 42, at: [0.32, 2.02, -0.28], advance: 0, pre: 0, pop: 'lob' },
        volley: { lead: 42, at: [-0.45, 1.5, 0.65], advance: 0, pre: 0, pop: 'lob' },
        spin: { lead: 44, at: [0.78, 0.95, 0.8], advance: 0, pre: 0, pop: 'spiral' },
        stomp: { lead: 60, at: [0.1, 1.07, 0.72], advance: 0, pre: 0.4, pop: 'bounce' },
        charge: { lead: 60, at: [-0.26, 1.37, 1.05], advance: 0, pre: 0.5, pop: 'hover' },
        heel: { lead: 38, at: [-0.56, 1.46, 0.78], advance: 0, pre: 0, pop: 'lob' },
        flying: { lead: 40, at: [-0.09, 1.55, 1.22], advance: 1.6, pre: 0.3, pop: 'lob' },
        header: { lead: 36, at: [-0.2, 1.63, 0.79], advance: 1.8, pre: 0, pop: 'lob' },
        skyfall: { lead: 54, at: [0.3, 3.2, 0.79], advance: 0.8, pre: 0, pop: 'high' },
        rapid: { lead: 60, at: [0.66, 1.12, 0.79], advance: 0.6, pre: 0, pop: 'pin' },
        summon: { lead: 60, at: [0, 2.0, 1.6], advance: 0, pre: 0.4, pop: 'high' },
      },
    },
    ultimate: {
      windupScale: 1.5, powerBonus: 20, hitRadiusScale: 1.5, blockerLossScale: 0.5, wallLossScale: 0.5,
      readFactorScale: 0.5, summonSweepHalfWidth: 2.5, summonPoise: 100, summonKnockback: 9.0,
    },
    // 격돌: Δ = S - G
    clash: {
      goalFrom: -8, goalSpan: 28, // pGoal  = clamp((Δ - goalFrom) / goalSpan, 0, 1)
      catchFrom: -2, catchSpan: 18, // pCatch = clamp((catchFrom - Δ) / catchSpan, 0, 1);  pParry = 나머지
      struggleTicks: 60, // 필살 슛 대 필살 세이브: 연타 격돌 시간
      quickTicks: 20, // 골키퍼가 필살기 없이 버틸 때의 짧은 정지
      trickArchetypes: ['curve', 'split', 'zigzag', 'vanish'], // 골키퍼가 "읽어야" 하는 속임 슛
      mashPerPress: 1, mashMax: 8,
      readFailPenalty: 8, // 속임 슛(curve·split·zigzag·vanish)을 못 읽었을 때 G 감소
      goalCarryGkSpeed: 6.0, goalBallKeep: 0.6, // 골키퍼째 골문으로
      judgeDist: 1.2, // 골라인 앞 이 거리의 면에서 판정
    },
    gkPrompt: {
      // 사람 팀 골키퍼의 필살 세이브: 타이밍 버튼
      minWindowTicks: 36, slowScale: 0.5, slowLastTicks: 30,
      perfectTicks: 3, goodTicks: 8, okTicks: 14,
      bonus: { perfect: 12, good: 5, ok: 0, miss: -10 },
      splitRead: { perfect: 1.0, good: 0.6 }, // split 에서 진짜를 고를 확률
      dangerIconSpeed: 20, dangerIconTicks: 30, // 일반 슛에도 필살 세이브를 쓸 수 있는 경고 표시
    },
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

  // ───────────────────────────────────────────────────────── 팀 AI
  ai: {
    formation: {
      // (옛 표, 읽지 않음 — 문서 · 비교용) 팀 프레임. t = (공 x' + 22) / 44. x = lerp(xMin, xMax, t), z = clamp(zBase + zFollow·공 z, zClamp)
      roles: {
        DF: { xMin: -18, xMax: -2, zBase: 0, zFollow: 0.5, zClamp: [-6, 6] },
        MF: { xMin: -12, xMax: 8, zBase: 0, zFollow: 0.6, zClamp: [-9, 9] },
        FW1: { xMin: -4, xMax: 16, zBase: -6.5, zFollow: 0.35, zClamp: [-12, -1] },
        FW2: { xMin: -2, xMax: 17, zBase: 6.5, zFollow: 0.35, zClamp: [1, 12] },
      },
      // 국면별 대형 (GAMEPLAY_SPEC §5.1, 팀 프레임 x' · z'). x' = clamp(공 x' − behind (+ ahead), xMin, xMax).
      // 공격: DF · MF 의 z' = clamp(zFollow·공 z', ±zMax) (MF 는 반대쪽 대각선), 날개 = zWide, 공이 x' > tuckFromX 로 반대쪽 측면에 있으면 먼 쪽 날개는 zTuck(먼 골대).
      // 수비: z' = clamp(zBase + zFollow·공 z', ±zMax) — 공 쪽으로 좁게 모인다.
      attack: {
        DF: { behind: 10, xMin: -16, xMax: -2, zFollow: 0.3, zMax: 5, switchAbsZ: 6, switchZ: -1.5 },
        MF: { behind: 3, xMin: -10, xMax: 12, zFollow: -0.35, zMax: 7 },
        FW1: { ahead: 8.5, xMin: -2, xMax: 18.5, zWide: -11.5, zTuck: -5.0 },
        FW2: { ahead: 8.5, xMin: -2, xMax: 18.5, zWide: 11.5, zTuck: 5.0 },
        tuckFromX: 2, tuckBallZ: 5,
      },
      defend: {
        DF: { behind: 7, xMin: -19, xMax: 0, zBase: 0, zMax: 6 },
        MF: { behind: 3.5, xMin: -15, xMax: 6, zBase: 0, zMax: 8 },
        FW1: { behind: 1, xMin: -8, xMax: 10, zBase: -5, zMax: 9 },
        FW2: { behind: 1, xMin: -8, xMax: 10, zBase: 5, zMax: 9 },
        zFollow: 0.55,
      },
      arriveRadius: 1.0,
      sprintIfFar: 9.0,
      walkInside: 3.0,
    },
    // 역할별 움직임: 도착 반경 · 이 안이면 걷기 · 이보다 멀면 스프린트 (m). recovery: 공을 잃은 뒤 골문 쪽으로 이만큼 넘게 뒤처지면 스프린트 (GAMEPLAY_SPEC §5.5)
    move: {
      form: [1.0, 3.0, 14.0], formAtt: [1.0, 1.2, 14.0], outlet: [1.0, 3.0, 12.0], support: [1.2, 1.5, 12.0], box: [0.8, 1.2, 9.0], boxGo: [0.4, 0.6, 8.0],
      run: [0.8, 1.2, 8.0], cover: [0.8, 2.0, 9.0], mark: [0.6, 2.0, 12.0], last: [0.8, 2.0, 9.0], second: [0.8, 1.5, 5.0],
      press: [0.15, 1.2, 3.0], chase: [0.05, 0.6, 1.5], receive: [0.05, 0.6, 6.0], air: [0.2, 0.6, 1.5], recovery: 8, outletRecovery: 5,
      // 되돌아 뛰기: 상자 지키기(LAST) · 커버는 자리보다 deepRecovery m 넘게 위에 있으면 거리와 상관없이 스프린트 · 흐른 공 쫓기는 상대가
      // chaseContest 틱 안으로 따라붙을 때만 스프린트 (아니면 chaseCalm 거리부터)
      deepRecovery: 6, coverRecovery: 8, chaseContest: 15, chaseCalm: 10,
      followSpeed: 1.8,   // 자리가 이보다 빨리(m/s) 멀어지면 걷기 반경 안에서도 달린다
      reserve: 70,        // 스태미나가 이 아래면 LAST · COVER · PRESS · CHASE · AIR · SECOND · RECEIVE 말고는 스프린트하지 않는다
    },
    // 받아 주기 (§5.2): 공 가진 선수의 0.5초 뒤 자리에서 dist m, 앞 대각선(fwd, 라디안) 또는 앞에 3 m 안 상대가 있으면 옆 · 뒤 대각선(recycle)
    support: {
      dist: [8, 11], fwd: [0.52, 1.05], recycle: [1.92, 2.44], under: [1.92, 2.44], refreshTicks: 15, predictSec: 0.5,
      minSpacing: 6, mateSpacing: 5, laneShift: 2.0, frontPress: 3.0, maxFromCarrier: 20,
      // (옛 값) shortDist · angle · runTargetX · runTriggerDist · offerEveryTicks
      shortDist: 7, angle: 0.7854, runTargetX: 17, runTriggerDist: 14, offerEveryTicks: 45,
    },
    // 상자 안으로 달려 들어가기 (§5.2 의 3): 공 가진 선수가 크로스 구역(x' ≥ triggerX, |z| ≥ triggerAbsZ) 또는 x' ≥ anyX.
    // 점은 팀 프레임 (z 는 공 쪽 = +). 공 가진 선수가 goX 앞이거나 크로스를 준비하면 달려 들어가고, 그 전에는 holdBack m 뒤에서 기다린다.
    box: {
      triggerX: 0, triggerAbsZ: 6.5, anyX: 9, goX: 5, keepX: -4, sideKeepZ: 3,
      near: { x: 18.0, z: 1.2 }, far: { x: 17.8, z: -3.0 }, edge: { x: 16.2, z: -0.5 },
      holdBack: 1.0, jitter: 1.0, gapShift: 1.5, gapRadius: 1.0, refreshTicks: 15,
    },
    // 뒷공간 침투 (§5.2 의 4): 공 가진 선수가 가운데 3분의 1 에서 freeRadius m 안에 상대가 없으면 먼 쪽 공격수가 마지막 수비 + behindLast 까지
    run: { freeRadius: 3, behindLast: 3, maxX: 19, maxTicks: 90, cooldownTicks: 120 },
    utility: {
      // 계약과 다름 (GDD 11.3 의 maxDist 28): 24 m 넘게서는 일반 슛을 하지 않고 x' < minX(우리 진영)에서도 하지 않는다 (§5.9).
      // 중거리: longMin–longMax m · 열린 골문 ≥ longOpen · 슛 ≥ longStat 이면 문턱 longThreshold, 값 + longBonus
      shoot: {
        nearDist: 6, falloff: 22, perShotStat: 0.05, threshold: 0.36, maxDist: 24, minX: 2, blockerWidth: 0.8,
        longMin: 12, longMax: 22, longOpen: 0.6, longStat: 7, longThreshold: 0.36, longBonus: 0.08, longPressed: 1.6, longPressedFrom: 14, // longPressedFrom m 넘는 슛은 longPressed m 안에 상대가 있으면 차지 않는다
        aiErrPerM: 0.04, aiErrFrom: 10, // AI 가 찬 일반 슛의 오차 × (1 + aiErrPerM · max(0, 거리 − aiErrFrom)) — actions.shotError (§5.3)
      },
      specialShot: { base: 0.55, perExtraKi: 0.125, trailing: 0.2, gkHasKi: -0.25, maxDist: 26, ultimate: 0.95, chargeFreeRadius: 3.0 },
      // lineBreak: 길이 비고 받는 동료가 상대를 하나 이상 지나 있으면 · recycle: 압박받을 때 4 m 넘게 빈 동료에게 옆 · 뒤로 · short: 5 m 안 패스
      // gk: 우리 골키퍼에게 (우리 3분의 1 에서 압박받고 골키퍼가 비었을 때만 0)
      pass: {
        base: 0.35, progress: 0.45, progressRef: 20, open: 0.25, openRef: 6, laneBlocked: -0.4, lobPenalty: -0.1, pressure: 0.15,
        lineBreak: 0.2, recycle: 0.05, recycleFree: 4, short: -0.10, shortDist: 5, gk: -0.3, backOwnThird: -0.5, backOwnThirdFree: 4,
        backCalm: -0.15, outletCalm: -0.30, outletClose: -0.12,   // 압박 없을 때 뒤 · 옆 패스 감점 (받는 선수가 남는 수비면 outletCalm)
      },
      // 압박 없을 때 패스가 드리블보다 나아야 하는 몫: 앞으로 6 m 넘게 · 길 빈 패스 forward, 나머지 other. 상대가 pressEta 초 안에 닿으면 압박받는 것
      calmMargin: { forward: 0.0, other: 0.10, forwardMin: 6 },
      pressEta: 0.8,
      dribble: {
        base: 0.4, space: 0.25, spaceRef: 8, pressure: -0.3, pressureRadius: 2.5,
        dfMaxX: -3, dfBeyond: -0.6, corner: -0.3, cornerX: 17, cornerAbsZ: 6,
        stuckTicks: 240, stuckRadius: 4, cornerStuckTicks: 120, stuck: -1.0, hogTicks: 300, hog: -0.5,
      },
      // 크로스 (§5.3): 크로스 구역에서만. 값 = base + threat·상자 위협 + deep·[x' ≥ deepX] + pressure·[압박] + noRunner·[구역 6 m 안 달리는 동료 없음]
      //   + blocked·[앞 ±45° · 1.5 m 안 상대] + 잡음
      cross: { base: 0.30, threat: 0.30, deep: 0.15, deepX: 13, pressure: 0.15, noRunner: -0.25, blocked: -0.20, runnerNear: 6, minAbsZ: 7.0,
        // 측면 깊은 곳(공격 3분의 1, |z| > waitAbsZ)에서 waitFree m 안에 상대가 없고 상자 언저리(x′ ≥ waitBoxX)에 동료가 없으면 스틱 waitStick 로 천천히 몬다
        waitAbsZ: 7, waitFree: 4, waitBoxX: 14, waitStick: 0.45,
        // 받는 자리 쪽 ±blockArc(라디안) 안 blockDist m 안에 상대가 서 있으면 크로스하지 않는다 (차는 순간 몸에 맞는다 — 그보다 먼 수비는
        // actions 의 들어 올리기가 넘긴다). x′ < minX 의 얕은 크로스는 freeShallow m 안에 상대가 없을 때만
        blockArc: 1.0472, blockDist: 2.2, blockLook: 0.4, minX: 11, freeShallow: 4.5 },
      dribbleSpecial: { base: 0.6, minOpponentsAhead: 2, radius: 6 },
      clear: { ownZoneX: -15, value: 0.7, passBelow: 0.5 },
    },
    // 수비 (§5.4 · 5.6). slide*: 거리 slideMin–slideRange · 자기 빠르기 ≥ slideMinSpeed · 몸 방향과 공 쪽 각 ≤ slideArc ·
    // 공 가진 선수가 보는 쪽과 미끄럼 방향의 cos ≤ slideBehindDot (등 뒤 금지). barge*: 거리 ≤ bargeRange · 빠르기 ≥ bargeMinSpeed ·
    // 상대가 달리는 방향 ±bargeVelAngle 안 · 상대가 보는 쪽과의 cos ≤ bargeBehindDot (옆 · 앞에서만).
    defend: {
      slideRange: 3.8, slideMin: 1.6, slideArc: 0.6981, slideMinSpeed: 2.2, slideBehindDot: 0.3,
      strikeRange: 1.4, bargeRange: 2.5, bargeMinSpeed: 3.0, bargeVelAngle: 0.7854, bargeBehindDot: 0.3,
      coverDist: [4, 6], coverInside: 0.35, coverBehindX: 3, markBallShift: 0.2, markPullMax: 2.5, markFarX: 10, markRefresh: 12, markKeep: 3,
      dfMaxX: -7, lastX: [-17, -14], lastBehind: 7, lastTriggerX: 4, coverDfSlack: 40, coveredDist: 3, markLead: 0.35, lastBallZ: 0.4, lastBoxX: -10, lastBoxZ: 9, lastMaxX: -12.5,
      // 압박 이력(틱) · 우리 3분의 1 측면(|z| > dfWideZ)의 공 가진 상대에게는 DF 의 도착 시간에 dfWidePenalty 틱을 더한다
      pressKeep: 12, dfWideZ: 7, dfWidePenalty: 30, dfOwnThirdPenalty: 22, lastKeep: 20, lastDfBonus: 30,
      swarmRadius: 5, separation: 3.0, separationShift: 1.5, showOutside: 0.349, pressGoalSide: 1.5, contain: [1.8, 2.6],
      airRadius: 6, airStep: 0.8, secondBack: 4, humanSlackTicks: 30, humanFar: 5, humanCloseSpeed: 1.5, humanEngaged: 3,
      trapTouchline: 4, trapGoalSide: 2,
      // 상자 지키기를 압박보다 먼저 맡긴다: 공 가진 상대가 상자(x′ < −boxGuardX, |z| < boxGuardZ) 밖일 때. 접지가 lastSlowTraction 아래인
      // 경기장(얼음 · 달)에서는 공 x′ 가 lastTriggerX + lastSlowExtra 부터 (되돌아 뛰기가 느리다)
      boxGuardX: 12, boxGuardZ: 8, lastSlowTraction: 0.65, lastSlowExtra: 4, press2MaxTicks: 45,
      special: { shockRadius: 3.5, rushRange: 7, rushArc: 0.4363, pullRange: 10, wallRange: 8, freezeRange: 8 },
    },
    // 골키퍼 (§5.7): 크로스 잡기(골라인 claimLine m · 골키퍼 claimRadius m 안 · claimMargin 틱 먼저), 뒷공간 공 줍기(sweepDist m · 공격수보다 sweepMargin 틱 먼저),
    // 던지기는 길이 비었을 때(throwLane m), punt 는 puntAfter 틱부터
    gk: { claimLine: 4.5, claimRadius: 3.0, claimMargin: 4, sweepDist: 12, sweepMargin: 8, throwLane: 1.2, puntAfter: 75 },
    fight: { brawlRadius: 6.0 },
    ally: { defSpecialUse: 0.35 }, // 사람 팀의 AI 동료(나머지는 normal 값)
    difficulty: {
      easy: {
        name: '쉬움', reactionTicks: 24, decisionTicks: 30, aimError: 1.6, passError: 1.5, noise: 0.25,
        chargeSkill: 0.1, tackleChance: 0.25, comboMax: 1, aggressionPerSec: 0.05,
        dodgeChance: 0.05, perfectDodgeShare: 0.1, specialUse: 0.4, defSpecialUse: 0.3,
        gkReactionAdd: 5, gkRead: 0.2, gkSpecialUse: 0.35, gkTiming: [0.0, 0.2, 0.8], mash: 0.25,
        fooled: 0.9, speedScale: 0.95, kiGainScale: 0.85, humanKiGainScale: 1.2, leadMercyTicks: 8,
        markDist: 2.0, pressers: 1,
      },
      normal: {
        name: '보통', reactionTicks: 15, decisionTicks: 18, aimError: 1.0, passError: 1.0, noise: 0.15,
        chargeSkill: 0.3, tackleChance: 0.45, comboMax: 2, aggressionPerSec: 0.15,
        dodgeChance: 0.2, perfectDodgeShare: 0.25, specialUse: 0.7, defSpecialUse: 0.7,
        gkReactionAdd: 0, gkRead: 0.4, gkSpecialUse: 0.6, gkTiming: [0.1, 0.4, 0.5], mash: 0.5,
        fooled: 0.7, speedScale: 1.0, kiGainScale: 1.0, humanKiGainScale: 1.0, leadMercyTicks: 4,
        markDist: 1.5, pressers: 1,
      },
      hard: {
        name: '어려움', reactionTicks: 9, decisionTicks: 10, aimError: 0.7, passError: 0.7, noise: 0.08,
        chargeSkill: 0.55, tackleChance: 0.65, comboMax: 3, aggressionPerSec: 0.3,
        dodgeChance: 0.45, perfectDodgeShare: 0.5, specialUse: 0.9, defSpecialUse: 0.85,
        gkReactionAdd: -2, gkRead: 0.65, gkSpecialUse: 0.85, gkTiming: [0.3, 0.5, 0.2], mash: 0.75,
        fooled: 0.45, speedScale: 1.0, kiGainScale: 1.1, humanKiGainScale: 1.0, leadMercyTicks: 0,
        markDist: 1.1, pressers: 2,
      },
      legend: {
        name: '전설', reactionTicks: 5, decisionTicks: 6, aimError: 0.45, passError: 0.5, noise: 0.04,
        chargeSkill: 0.8, tackleChance: 0.8, comboMax: 3, aggressionPerSec: 0.4,
        dodgeChance: 0.7, perfectDodgeShare: 0.75, specialUse: 1.0, defSpecialUse: 1.0,
        gkReactionAdd: -3, gkRead: 0.85, gkSpecialUse: 1.0, gkTiming: [0.5, 0.45, 0.05], mash: 0.9,
        fooled: 0.25, speedScale: 1.03, kiGainScale: 1.2, humanKiGainScale: 0.9, leadMercyTicks: 0,
        markDist: 0.9, pressers: 2,
      },
    },
  },

  // ───────────────────────────────────────────────────────── 카메라
  camera: {
    fovDeg: 38,
    pitchDeg: 52, // 내려다보는 각
    distance: 26, distanceNear: 21, distanceFar: 31,
    presets: { near: -4, normal: 0, far: 4 }, // 설정의 카메라 거리 보정 (어느 시점이든 그 시점의 거리에 더한다)
    target: { ballWeight: 0.65, playerWeight: 0.35, leadSec: 0.25, leadMax: 4.0, clampX: 15, clampZ: 7 }, // sim/time.js 도 읽는다 — 고치지 말 것
    // 추적 시점 셋 (설정 열쇠 cameraView, 기본값은 modes.options.cameraView). 위의 fovDeg · pitchDeg · distance* 는 broadcast 와 같다.
    // yawDeg: +Z 쪽에서 사람 팀이 공격하는 쪽의 반대로 돌린 각 (사람 팀이 +X 로 공격하면 카메라가 −X 쪽으로 간다. 둘 다 AI 면 팀 0).
    // clampX.own/attack: 목표점이 사람 팀의 자기 골문 쪽 / 공격 쪽으로 갈 수 있는 끝. clampZ.near/far: +Z(카메라) 쪽 / −Z 쪽 끝.
    // goalPull: 공이 골라인에서 range m 안이면 목표점을 그 골 쪽으로 x, 가운데(z 0) 쪽으로 z 의 몫만큼 당긴다 (골문이 화면 끝으로 밀리지 않게).
    // lookLift: 공이 from m 보다 높으면 보는 점을 (높이 − from) × k (최대 max m) 만큼 들어 올리고, pitchPerM °/m (최대 pitchMax °) 더 내려다본다.
    // fit: 공이 화면 가장자리 안에 남도록 거리를 늘린다. 값은 화면 반폭 · 반높이에 대한 몫. soft 는 목표 거리(부드럽게 — 공 · 공의
    //      leadSec 뒤 자리 · ctrlRange m 안의 조종 선수 · 공이 골라인에서 goal m 안이면 그 골문 가운데), hard 는 지금 자세에서 공이 넘으면 바로 민다(공이 화면 밖으로 나가지 않게).
    //      soft 가 null 이면 목표 거리를 건드리지 않는다. distanceMax 가 위 끝. top 은 0.8 아래로 — 위쪽 HUD(점수판)가 화면 위
    //      0.82 까지 덮어서 높이 뜬 공이 그 뒤에 숨지 않게.
    viewOrder: ['diagonal', 'broadcast', 'close'],
    viewBlendSec: 0.5, // 경기 중에 시점을 바꾸면 이 시간에 걸쳐 섞는다
    views: {
      diagonal: {
        label: '대각 시점',
        pitchDeg: 37, yawDeg: 26, fovDeg: 40,
        distance: 21, distanceNear: 18, distanceFar: 25, casterDistance: 18, distanceMax: 42,
        heightStart: 4, perBallHeight: 0.4,
        clampX: { own: 15.5, attack: 14.5 }, clampZ: { near: 6.5, far: 6.5 },
        lookLift: { from: 2.5, k: 0.5, max: 9, pitchPerM: 1.2, pitchMax: 18 },
        goalPull: { range: 10, x: 0.1, z: 0.3 },
        fit: { leadSec: 0.3, ctrl: true, ctrlRange: 16, goal: 9, soft: { x: 0.8, top: 0.72, bottom: 0.7 }, hard: { x: 0.94, top: 0.8, bottom: 0.88 } },
      },
      broadcast: {
        label: '중계 시점',
        pitchDeg: 52, yawDeg: 0, fovDeg: 38,
        distance: 26, distanceNear: 21, distanceFar: 31, casterDistance: 21, distanceMax: 60,
        heightStart: 4, perBallHeight: 0.8,
        clampX: { own: 15, attack: 15 }, clampZ: { near: 7, far: 7 },
        lookLift: null,
        fit: { leadSec: 0, ctrl: false, soft: null, hard: { x: 0.97, top: 0.8, bottom: 0.95 } },
      },
      close: {
        label: '가까이 시점',
        pitchDeg: 30, yawDeg: 20, fovDeg: 42,
        distance: 15.5, distanceNear: 14.5, distanceFar: 18.5, casterDistance: 14, distanceMax: 36,
        heightStart: 3, perBallHeight: 0.4,
        clampX: { own: 16, attack: 15 }, clampZ: { near: 7, far: 6 },
        lookLift: { from: 2, k: 0.5, max: 9, pitchPerM: 1.4, pitchMax: 22 },
        goalPull: { range: 10, x: 0.2, z: 0.45 },
        fit: { leadSec: 0.25, ctrl: true, ctrlRange: 12, goal: 9, soft: { x: 0.86, top: 0.74, bottom: 0.78 }, hard: { x: 0.94, top: 0.8, bottom: 0.88 } },
      },
    },
    smoothing: { posHalfLifeSec: 0.18, zoomHalfLifeSec: 0.35 },
    zoom: { nearWhenDist: 6, farWhenBallSpeed: 18, heightStart: 4, perBallHeight: 0.8 },
    special: {
      dollyTicks: 12, windupBehind: 4.0, windupHeight: 1.2,
      chaseMinFlightTicks: 20, chaseBehind: 5.0, chaseHeight: 2.0, chaseFovDeg: 55, returnTicks: 20,
      dropLookUpDeg: 35,
      casterDistance: 21, casterWeight: 0.7, // 필살 돌파·수비: 중계 시점에서 당기고 시전자를 목표점에 반영
    },
    perfectDodge: { fovDeg: 34, inTicks: 6 },
    clash: { sideDist: 5.0, height: 1.4, dutchDeg: 20 },
    goal: { orbitTicks: 150, orbitTurns: 0.3, orbitDist: 5.5, orbitHeight: 1.6 },
    shake: { maxOffset: 0.6, rollDegPerMeter: 2.4, freqHz: 28, falloffDist: 30 }, // 진폭은 거리로 감쇠
  },

  // ───────────────────────────────────────────────────────── 타격감 표
  // hitStop: 틱. scope 'local' = 때린 쪽·맞은 쪽(·공)만 멈춤, 'global' = 시뮬 전체 멈춤.
  // shake: 카메라 흔들림 진폭(m), shakeSec: 감쇠 시간. flash.alpha 0–1, flash.frames = 60fps 프레임.
  // slowmo: { scale, ticks } 또는 null. haptic: 진동 ms(배열은 켬·끔 패턴).
  feel: {
    globalHitStopMax: 15,
    localHitStopOffscreenScale: 0.5,
    slowmoCooldownTicks: 120, // 선택적 슬로모션(heavy)끼리의 최소 간격. 격돌·골·절묘한 회피는 항상 나온다
    victimJitter: { amp: 0.04, hz: 30 }, // 히트스톱 동안 맞은 쪽이 떠는 폭(m)
    ballSquash: { kick: 0.75, bounce: 0.8, frames: 2, stretchMax: 1.35, stretchSpeedRef: 34 },
    spark: { light: 0.6, medium: 0.9, heavy: 1.4, special: 2.2 }, // 타격 불꽃 크기(m)
    popupFrom: 'heavy', // 이 등급부터 붓글씨 의성어("퍽!", "쾅!")가 뜬다
    sound: { pitchJitter: 0.06, musicDuckDb: -6, musicDuckSec: 0.4, crowdReactFrom: 'heavy' },
    gamepadRumble: { weakScale: 0.6, strongScale: 1.0 },
    classes: {
      light: { hitStop: 3, scope: 'local', shake: 0.06, shakeSec: 0.12, flash: { target: 'victim', alpha: 0.9, frames: 2 }, slowmo: null, sound: 'hit_light', haptic: 15 },
      medium: { hitStop: 4, scope: 'local', shake: 0.12, shakeSec: 0.18, flash: { target: 'victim', alpha: 1.0, frames: 3 }, slowmo: null, sound: 'hit_mid', haptic: 25 },
      heavy: { hitStop: 8, scope: 'global', shake: 0.25, shakeSec: 0.28, flash: { target: 'screen', alpha: 0.08, frames: 3 }, slowmo: { scale: 0.4, ticks: 10, onlyIfCarrier: true }, sound: 'hit_heavy', haptic: 45 },
      counter: { hitStop: 10, scope: 'global', shake: 0.3, shakeSec: 0.32, flash: { target: 'screen', alpha: 0.2, frames: 4 }, slowmo: { scale: 0.3, ticks: 18 }, sound: 'hit_counter', haptic: [30, 40, 60] },
      kick_pass: { hitStop: 1, scope: 'local', shake: 0.0, shakeSec: 0.0, flash: null, slowmo: null, sound: 'kick_soft', haptic: 8 },
      kick_shot: { hitStop: [2, 5], scope: 'local', shake: [0.05, 0.2], shakeSec: 0.2, flash: { target: 'ball', alpha: 1.0, frames: 3 }, slowmo: null, sound: 'kick_hard', haptic: [20, 40] }, // 충전 0→1 에 선형
      kick_perfect: { hitStop: 6, scope: 'global', shake: 0.24, shakeSec: 0.25, flash: { target: 'screen', alpha: 0.12, frames: 3 }, slowmo: null, sound: 'kick_perfect', haptic: 50 },
      volley: { hitStop: 5, scope: 'global', shake: 0.18, shakeSec: 0.22, flash: { target: 'ball', alpha: 1.0, frames: 3 }, slowmo: null, sound: 'kick_volley', haptic: 40 },
      header: { hitStop: 4, scope: 'local', shake: 0.12, shakeSec: 0.18, flash: { target: 'ball', alpha: 1.0, frames: 2 }, slowmo: null, sound: 'head', haptic: 30 },
      trap: { hitStop: 0, scope: 'local', shake: 0.0, shakeSec: 0.0, flash: null, slowmo: null, sound: 'trap', haptic: 6 },
      steal: { hitStop: 4, scope: 'global', shake: 0.1, shakeSec: 0.15, flash: { target: 'ball', alpha: 1.0, frames: 3 }, slowmo: null, sound: 'steal', haptic: 30 },
      body_block: { hitStop: 4, scope: 'local', shake: 0.14, shakeSec: 0.18, flash: { target: 'victim', alpha: 0.8, frames: 2 }, slowmo: null, sound: 'block_thud', haptic: 30 },
      post: { hitStop: 4, scope: 'global', shake: 0.2, shakeSec: 0.3, flash: { target: 'screen', alpha: 0.06, frames: 2 }, slowmo: null, sound: 'post_clang', haptic: 35 },
      fence: { hitStop: 0, scope: 'local', shake: 0.03, shakeSec: 0.1, flash: null, slowmo: null, sound: 'fence', haptic: 0 },
      bounce: { hitStop: 0, scope: 'local', shake: 0.0, shakeSec: 0.0, flash: null, slowmo: null, sound: 'bounce', haptic: 0 },
      gk_catch: { hitStop: 4, scope: 'global', shake: 0.1, shakeSec: 0.15, flash: null, slowmo: null, sound: 'catch_thump', haptic: 20 },
      gk_parry: { hitStop: 5, scope: 'global', shake: 0.18, shakeSec: 0.22, flash: { target: 'ball', alpha: 1.0, frames: 3 }, slowmo: null, sound: 'parry_slap', haptic: 35 },
      knockdown: { hitStop: 2, scope: 'local', shake: 0.08, shakeSec: 0.15, flash: null, slowmo: null, sound: 'body_fall', haptic: 15 },
      perfect_dodge: { hitStop: 0, scope: 'local', shake: 0.0, shakeSec: 0.0, flash: { target: 'screen', alpha: 0.15, frames: 4, color: '#6FD6FF' }, slowmo: { scale: 0.3, ticks: 36 }, sound: 'whoosh_time', haptic: 30 },
      special_release: { hitStop: 12, scope: 'global', shake: 0.4, shakeSec: 0.5, flash: { target: 'screen', alpha: 0.7, frames: 4, color: 'element' }, slowmo: null, sound: 'sp_launch', haptic: 80 },
      special_hit: { hitStop: 8, scope: 'global', shake: 0.3, shakeSec: 0.3, flash: { target: 'victim', alpha: 1.0, frames: 4, color: 'element' }, slowmo: null, sound: 'sp_hit', haptic: 50 },
      clash: { hitStop: 15, scope: 'global', shake: 0.5, shakeSec: 0.6, flash: { target: 'screen', alpha: 1.0, frames: 6 }, slowmo: { scale: 0.2, ticks: 24 }, sound: 'clash', haptic: [100, 50, 150] },
      goal: { hitStop: 10, scope: 'global', shake: 0.35, shakeSec: 0.5, flash: { target: 'screen', alpha: 0.3, frames: 6, color: 'team' }, slowmo: { scale: 0.25, ticks: 30 }, sound: 'goal_net', haptic: 200 },
      hazard: { hitStop: 4, scope: 'local', shake: 0.3, shakeSec: 0.4, flash: { target: 'victim', alpha: 0.8, frames: 3 }, slowmo: null, sound: 'hazard', haptic: 40 },
    },
  },

  // ───────────────────────────────────────────────────────── 원소별 이펙트 언어
  fx: {
    elements: {
      fire: { name: '불', primary: '#FF5A1F', secondary: '#FFD23C', glow: '#FF2A00', motif: ['불씨', '불꽃 혀', '아지랑이', '그을음 자국'], sound: '낮은 포효 + 타닥거림' },
      water: { name: '물', primary: '#1E9BFF', secondary: '#B8F1FF', glow: '#0066FF', motif: ['물방울', '물결 띠', '왕관 물보라', '동심원 파문'], sound: '밀려오는 파도 + 첨벙' },
      wind: { name: '바람', primary: '#3DE8A0', secondary: '#E8FFF4', glow: '#00C27A', motif: ['나선 줄기', '꽃잎·나뭇잎', '먼지 소용돌이'], sound: '울부짖는 바람 + 피리 휘파람' },
      earth: { name: '땅', primary: '#B5722A', secondary: '#F2D08A', glow: '#8A4B12', motif: ['바위 조각', '흙먼지 기둥', '갈라진 금'], sound: '우르릉 + 돌 부서짐' },
      thunder: { name: '번개', primary: '#FFE600', secondary: '#8A5BFF', glow: '#FFFFFF', motif: ['꺾인 번개 줄기', '불티', '깜빡이는 잔상'], sound: '찢어지는 뇌성 + 지지직' },
      light: { name: '빛', primary: '#FFF4C2', secondary: '#FFB300', glow: '#FFFFFF', motif: ['빛살', '렌즈 플레어', '깃털', '고리 후광'], sound: '합창 패드 + 종 반짝임' },
      dark: { name: '어둠', primary: '#7A1FE0', secondary: '#14041F', glow: '#C04DFF', motif: ['연기 줄기', '색 반전 고리', '그림자 파편'], sound: '거꾸로 부푸는 소리 + 저음 드론' },
      ice: { name: '얼음', primary: '#7FE7FF', secondary: '#FFFFFF', glow: '#3BB8FF', motif: ['얼음 결정', '서리 자국', '눈가루', '찬 안개'], sound: '유리 차임 + 쩍 갈라짐' },
      steel: { name: '강철', primary: '#C9D3E0', secondary: '#FF8A3C', glow: '#FFFFFF', motif: ['불꽃 스파크', '쇳조각', '칼날 궤적', '톱니'], sound: '쨍 하는 쇳소리 + 모루' },
      spirit: { name: '혼', primary: '#4FFFD2', secondary: '#C59BFF', glow: '#00FFC8', motif: ['도깨비불', '먹 붓자국', '짐승 기운 실루엣'], sound: '북 한 방 + 기합 + 징' },
    },
    // 품질 단계별 입자 수 배율
    particleScale: { low: 0.35, mid: 0.7, high: 1.0, ultra: 1.0 },
    trailLength: { normalShot: 0.35, specialShot: 1.2 }, // 초
    trailSpeed: { streak: 20, flame: 28 },
    decalSeconds: 6, // 필살기가 땅에 남기는 자국 // 공 속도가 이 이상이면 흰 줄기 / 팀 색 불꽃 줄기
    readability: { ringAlphaMin: 0.85, fxAlphaOverPlayers: 0.6, ballOutlinePx: 2 },
  },

  // ───────────────────────────────────────────────────────── 모드·옵션
  modes: {
    quick: { defaultHalfSeconds: 120, defaultDifficulty: 'normal', defaultPitch: 'grass', allowDraw: false },
    cup: {
      teams: 8,
      rounds: ['8강', '4강', '결승'],
      difficultyStep: [0, 0, 1], // 고른 난이도에서 라운드별로 올리는 단계(최대 '전설')
      pitchPool: ['grass', 'dirt', 'beach', 'palace', 'ice', 'desert', 'volcano', 'moon'],
      finalPitch: 'moon',
      simHalfSeconds: 60, // 다른 팀끼리의 경기는 화면 없이 시뮬로 결과를 낸다
      simTicksPerFrame: 600,
    },
    practice: { infiniteKiDefault: true, dummyModes: ['정지', '수비', '공격'], resetBallTicks: 30, lessons: 10 },
    dream: { slots: 3, size: 5, positions: ['GK', 'DF', 'MF', 'FW', 'FW'], maxCaptains: 1 },
    options: {
      kiSpeed: { normal: 1.0, fast: 1.5 },
      kiStartFull: false,
      hazards: true,
      cutin: 'full', // 'full' | 'short' | 'off'
      shakeScale: 1.0, // 0–1.5
      haptics: true,
      quality: 'auto', // 'low' | 'mid' | 'high' | 'ultra' | 'auto' — ultra 는 자동 조절이 올라가서만 닿는다 (ARCHITECTURE 17.1)
      volume: { music: 0.7, sfx: 0.9, crowd: 0.6, voice: 0.8 },
      autoSwitch: 'assist', // 'always' | 'assist' | 'off' — 'on' 은 'always' 의 옛 이름으로 받는다 (ARCHITECTURE 8.1)
      radar: true,
      camera: 'normal',
      cameraView: 'diagonal', // 'diagonal' | 'broadcast' | 'close' — camera.views
    },
  },

  // ───────────────────────────────────────────────────────── HUD·터치 (가로 화면 전용, 단위 CSS px)
  hud: {
    refHeight: 720, // 이 높이를 기준으로 비례 확대
    scoreboard: { width: 360, height: 56, top: 10 },
    teamPanel: { portrait: 40, gap: 6, top: 12, side: 12 },
    heroCard: { portrait: 96, left: 14, bottom: 14, kiSegWidth: 54, kiSegHeight: 14, staminaHeight: 6 },
    radar: { width: 160, height: 100, bottom: 10 },
    chargeBar: { width: 64, height: 8, offsetY: 2.3 }, // offsetY: 머리 위 높이(m)
    ballMarker: { heightLineFromY: 1.5, offscreenArrow: 28 },
    banner: { ticks: 70, comboHoldTicks: 60 },
    controlRing: { radius: 0.62, width: 0.09, arrowY: 2.25 }, // m
    passTargetChevronY: 2.15, // m
  },
  touch: {
    stick: { zoneWidthFrac: 0.45, radius: 60, deadzoneFrac: 0.12, floating: true },
    buttons: {
      A: { size: 84, right: 108, bottom: 22 },
      B: { size: 84, right: 20, bottom: 86 },
      C: { size: 72, right: 196, bottom: 78 },
      S: { size: 76, right: 96, bottom: 152 },
      ultimate: { size: 64, right: 20, bottom: 196 },
      switchPlayer: { size: 52, right: 204, bottom: 172 },
      pause: { size: 44, right: 12, top: 12 },
    },
    opacity: 0.7,
    sizeScale: [0.8, 1.3],
    pressScale: 1.12,
  },
};
