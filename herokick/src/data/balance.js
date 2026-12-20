// 풍운축구: 영웅 격투 리그 — 밸런스·타격감·물리 상수 (데이터만, 로직 없음)
// 근거 문서: docs/GDD.md. 이 파일의 숫자가 기준이다(문서와 다르면 이 파일이 맞다).
//
// 단위: 길이 m, 시간은 따로 적지 않으면 "틱"(1틱 = 1/60 초), 속도 m/s, 가속도 m/s², 각도 rad.
// [a, b] 꼴의 "스탯 범위"는 능력치 1 → 10 에 선형 대응한다:
//     값 = a + (b - a) * (스탯 - 1) / 9          (스탯 5 는 약 44% 지점)
// "팀 프레임"은 자기 팀 공격 방향을 +x' 로 본 좌표다: x' = x * dir (팀 0: dir = +1, 팀 1: dir = -1).
// 확률은 0–1. 색은 '#RRGGBB'.

// FOOTBALL2_SPEC 9.2절 0단계: input · shot · aerial · gk 는 balance_shot.js, ai · special 은 balance_ai.js 로 나눴다(값 그대로,
// 키 순서 그대로). 이 파일에 남은 것: field · match · player · ball · dribble · trap · pass · combat · ki · camera · feel · fx · modes · hud · touch.
import { BALANCE_SHOT } from './balance_shot.js';
import { BALANCE_AI } from './balance_ai.js';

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
      replayTicks: 0, // 0단계 C: 골 다시보기 길이(틱). 0 = 다시보기 없음(P5 F-12 가 채운다)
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
  input: BALANCE_SHOT.input, // balance_shot.js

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
  shot: BALANCE_SHOT.shot, // balance_shot.js

  // ───────────────────────────────────────────────────────── 발리·헤딩 (자동 문맥)
  aerial: BALANCE_SHOT.aerial, // balance_shot.js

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
  special: BALANCE_AI.special, // balance_ai.js

  // ───────────────────────────────────────────────────────── 골키퍼
  gk: BALANCE_SHOT.gk, // balance_shot.js

  // ───────────────────────────────────────────────────────── 팀 AI
  ai: BALANCE_AI.ai, // balance_ai.js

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
      // 0단계 C 사건 계약: 새 등급 7개. 값은 지금 대신 쓰는 등급을 그대로 옮겼다(sim 타이밍은 옛 등급 그대로 — feel-build 가 FEEL 1.2절 값으로 바꾼다).
      kick_clear: { hitStop: [2, 5], scope: 'local', shake: [0.05, 0.2], shakeSec: 0.2, flash: { target: 'ball', alpha: 1.0, frames: 3 }, slowmo: null, sound: 'kick_hard', haptic: [20, 40] }, // ← kick_shot
      overhead: { hitStop: 5, scope: 'global', shake: 0.18, shakeSec: 0.22, flash: { target: 'ball', alpha: 1.0, frames: 3 }, slowmo: null, sound: 'kick_volley', haptic: 40 }, // ← volley
      header_shot: { hitStop: 4, scope: 'local', shake: 0.12, shakeSec: 0.18, flash: { target: 'ball', alpha: 1.0, frames: 2 }, slowmo: null, sound: 'head', haptic: 30 }, // ← header
      steal_light: { hitStop: 4, scope: 'global', shake: 0.1, shakeSec: 0.15, flash: { target: 'ball', alpha: 1.0, frames: 3 }, slowmo: null, sound: 'steal', haptic: 30 }, // ← steal
      tackle_clean: { hitStop: 4, scope: 'global', shake: 0.1, shakeSec: 0.15, flash: { target: 'ball', alpha: 1.0, frames: 3 }, slowmo: null, sound: 'steal', haptic: 30 }, // ← steal
      gk_block: { hitStop: 4, scope: 'local', shake: 0.14, shakeSec: 0.18, flash: { target: 'victim', alpha: 0.8, frames: 2 }, slowmo: null, sound: 'block_thud', haptic: 30 }, // ← body_block
      near_miss: { hitStop: 0, scope: 'local', shake: 0.0, shakeSec: 0.0, flash: null, slowmo: null, sound: 'near_whoosh', haptic: 0 }, // 'near_whoosh' 는 아직 소리 조리법이 없어 조용하다(audio 몫)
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
