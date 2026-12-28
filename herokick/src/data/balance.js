// 풍운축구: 영웅 격투 리그 — 밸런스·타격감·물리 상수 (데이터만, 로직 없음)
//# allFunctionsCalledOnLoad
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
import { BALANCE_FEEL } from './balance_feel.js';
import { BALANCE_DRAMA } from './balance_drama.js';
// P6 (FOOTBALL2 1.3절): 경기장 크기 FL · FW 와 44 × 28 기준 좌표를 옮기는 식(lineAt 선 기준 · midAt 중원 비례 · wideAt 폭 비례)은 fieldsize.js 한 곳.
import { FL, FW, lineAt, midAt, wideAt } from './fieldsize.js';

export const BALANCE = {
  version: 1,
  tick: 1 / 60, // 초
  tickRate: 60,

  // ───────────────────────────────────────────────────────── 경기장 치수 (BRIEF 3)
  field: {
    halfLength: FL, // 골라인 x = ±FL (P6: 48 × 30 m → 24, fieldsize.js)
    halfWidth: FW, // 터치라인 z = ±FW (P6: 15)
    goal: { halfWidth: 2.75, height: 2.4, depth: 2.0, postRadius: 0.06 },
    fenceHeight: 1.0,
    centerCircleRadius: 5.0,
    goalArea: { depth: 7.0, halfWidth: 6.0 }, // 골키퍼 활동 구역(골라인에서 7 m, z ±6)
    spawn: {
      // 킥오프 대형 (팀 프레임). 킥오프 팀의 MF 가 센터 스폿에 선다.
      // (44 m 기준 값 → 지금 크기: GK 선 기준, 나머지 중원 · 폭 비례. 48 × 30: GK −22.5, DF −12.57, MF −4.0, FW (−1.37, ∓6.62))
      GK: { x: lineAt(-20.5), z: 0 },
      DF: { x: midAt(-11), z: 0 },
      MF: { x: midAt(-3.5), z: 0 },
      FW1: { x: midAt(-1.2), z: wideAt(-6.5) },
      FW2: { x: midAt(-1.2), z: wideAt(6.5) },
      kickoffTaker: { x: -0.6, z: 0 }, // 공 옆 자리(크기와 무관)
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
      // FEEL F-26 빠른 재시작: 골 뒤 킥오프만 짧게 (첫 킥오프 · 후반 킥오프는 위 값 그대로). 정렬 동안 선수는 남은 시간 안에 자리에 닿도록
      // 미끄러지듯 빨리 간다(최고 glideMax m/s, 남은 거리 ÷ 남은 시간 — 달리기보다 느리면 달리기 빠르기)
      afterGoal: { setupTicks: 45, whistleTicks: 20, glideMax: 30 },
    },
    goal: {
      netHitStop: 10,
      slowmoScale: 0.25,
      slowmoTicks: 30, // 실제 틱(느려진 화면 기준)
      // 골 장면의 네 토막 (실제 틱): 공이 든 그물 netCam → 넣은 선수 celebrate (화면 옮기기 포함) → 다시 보기 replay → 킥오프.
      // 골이 먼저 보이고(보던 쪽 그대로 1.7초), 화면은 한 번만 바뀐다 (gfx/camera/goalseq.js). 줄에서 다음 플레이까지 다시 보기가 있으면 8.3초, 없으면 5.5초
      netCamTicks: 104,
      celebrateTicks: 160,
      skipAfter: 75, // 골 뒤 이 틱부터, 새로 누른 단추만 다음 토막으로 넘긴다 (누르고 있던 단추 · 스틱은 넘기지 않는다). 한 번에 한 토막
      celebSkipAfter: 100, // 넣은 선수의 토막은 시작하고 이 틱이 지나야 넘길 수 있다 (슛 단추를 연타하던 손이 축하를 지우지 않게)
      partSkipAfter: 40, // 다시 보기는 시작하고 이 틱 뒤부터
      lastTicks: 60, // 사람이 하는 경기: 남은 시간이 이보다 적을 때 들어간 골은 그 반의 마지막 골이다 (킥오프 대형을 보여 주고 곧바로 끝내지 않는다)
      rest: { out: 1.1, drag: 2.6 }, // 골 장면의 공(화면이 있는 경기만): 그물에서 되튀는 빠르기의 위 끝(m/s) · 멎어 가는 정도(/초) — 얼음판에서도 줄 밖으로 다시 굴러 나오지 않는다
      // FEEL F-12: 즉석 다시보기 창(틱). 경기 옵션 replay 가 'off' 가 아니면 goal 단계가 netCam + celebrate 뒤에 이만큼 더 이어진다
      // (렌더가 그동안 다시보기를 튼다). 'off' 면 0. 화면 없는 경기(headless)는 늘 0
      replayTicks: 170,
      bannerDelay: 28, // '골!!' 은 공이 그물에 닿을 때 뜬다 (줄을 넘고 0.47초 — 정지 10틱 + 느린 화면)
      bannerTicks: 76, // 화면이 넣은 선수에게 넘어가는 동안 물러난다
    },
    halftime: { cardTicks: 180, skipAfter: 20 }, // FEEL F-26: 300 → 180, 60 → 20
    fulltime: { whistleTicks: 120 },
    buzzer: { maxExtendTicks: 180, shotRoom: 45 }, // 0:00 에 슛·필살기가 날아가는 중이면 끝날 때까지 연장. shotRoom: sim/rules.js lastAttack
    golden: {
      fillKiAtTicks: 2700, // 연장 45초: 전원 기력 3칸
      weakenGkAtTicks: 5400, // 연장 90초: 골키퍼 필살 세이브 봉인 + 반응 지연
      weakenGkReactionAdd: 6,
      noGkAtTicks: 9000, // 연장 150초: 골키퍼 탈진(빈 골문)
      judgeAtTicks: 12000, // 연장 200초: 그래도 안 끝나면 판정(유효 슈팅 → 슈팅 → 점유율)
    },
    stall: {
      noTouchTicks: 480, // 8초 동안 아무도 공을 못 건드리면 센터에 드롭볼
      gkHoldMaxTicks: 120, // FEEL F-26: 180 → 120
      dropBallHeight: 3.0,
    },
    assistWindowTicks: 300, // 이 안에 받은 패스의 주인이 도움
    mvp: { goal: 3, assist: 2, steal: 1, knockdown: 0.5, save: 1.5, perfectDodge: 1, clashWin: 2 },
    // 튜닝 목표(시뮬 테스트가 확인하는 범위, 2분×2 기준)
    // 두 팀 모두 컴퓨터인 경기의 기준 (PLAY3 3.3: 세 씨앗 120경기의 평균, simtest matches --seeds 1,101,7000). targets 밖 = 실패, goals 밖 = 경고
    targets: {
      goalsPerMatch: [4, 7],
      specialsPerTeam: [8, 14],
      possessionChangesPerMin: [4, 7], // FOOTBALL2 2.1 (공식 바뀜: 킥오프 · 드롭 제외)
      knockdownsPerMin: [3.6, 6],
      passCompletion: [0.70, 0.86],
    },
    goals: { goalsPerMatch: [4, 6.7], knockdownsPerMin: [4, 6], passCompletion: [0.72, 0.86] },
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
      knockbackTractionMin: 0.62, // 넉백이 커진 만큼(어깨 9) 얼음 · 달에서 끝없이 미끄러지지 않게: 얼음 6.5 m (예전 0.35 로 6.1 m)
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
    // 주발 (CAREER_SPEC 4.2 S-4): 발 능력치 a(0–99)가 있는 선수만. 차는 세기 × clamp(min + gain × (a − from) / span, min, max), 오차 × (2 − 그 값).
    // 공이 몸 정면 ±frontDeg 안이면 센 발로 찬다. 영웅에게는 이 능력치가 없다
    foot: { min: 0.8, gain: 0.2, from: 20, span: 40, max: 1.05, frontDeg: 10 },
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
    spinMax: 80, // rad/s — 떠 있는 공의 회전 상한. 땅에 붙어 구르는 공은 v / r 그대로 돈다 (FOOTBALL2 B.1)
    spinDecayAir: 0.6, // 1/s (ω *= exp(-k·dt))
    spinDecayGround: 4.0, // 1/s (구르는 동안 옆 스핀)
    maxSpeed: 60,
    substepDistance: 0.15, // 한 스텝 이동량이 이보다 크면 서브스텝으로 쪼갠다
    // 미끄럼 → 구름 (FOOTBALL2 3.2): 접점 미끄럼 u = v + ω × r 이 slipEps 보다 크면 바닥 slideDecel 로 미끄러지며 회전이 붙고,
    // 0 이 되면 구른다(감속 ballFriction, ω = v / r). 속 빈 껍질이라 I = inertia · m r² — 회전 없이 찬 공은 0.6 v 에서 구르기 시작한다.
    slipEps: 0.05, // m/s
    inertia: 0.6667, // kI = I / (m r²)
    groundCurl: 0.0015, // 구르는 공에 남은 옆 스핀이 길을 휘는 가속 = groundCurl · ωy × v
    // 땅볼을 찰 때의 앞구름 (ballKick 에 spin 을 주지 않은 땅볼 — 패스 · 스루 · 손으로 굴린 공): 미끄럼이 skidSec 초에 끝나도록
    // 구름 비율 f = clamp(1 − skidSec · (1 + 1/kI) · slideDecel / v0, min, max),  ω = f · v0 / r  (B.1: 0.35초 안에 구르기 시작)
    kickRoll: { skidSec: 0.3, min: 0.5, max: 0.95 },
    bounce: {
      // 수직: vy' = e · |vy|,  e = ballBounce · (1 − hardLoss · min(1, |vy| / hardVy))  (세게 떨어질수록 덜 튄다)
      // 수평 (충격량): 접점 미끄럼 u 를 줄이는 J = min(ballGrip · (1 + e) · |vy|, |u| · kI / (1 + kI)) — 속도와 회전이 함께 바뀐다
      //   (앞구름이 많은 공은 튄 뒤 차고 나가고, 백스핀은 멈칫한다)
      minVy: 0.9, // 튄 뒤 수직 속도가 이보다 작으면 구르기로 전환
      hardLoss: 0.15,
      hardVy: 15,
      spinKeepSide: 0.6, // 바운스 뒤 남는 옆 스핀
    },
    roll: { stopSpeed: 0.15 },
    // 무회전 흔들림 (FOOTBALL2 5.2.3) — setWobble(b, { t0, A0, p1, p2, p3 }) 로 켠 공이 떠 있고 |ω| < wMax, v > vMin 일 때
    //   옆 가속 A · (sin(2π f1 τ + p1) + second · sin(2π f2 τ + p2)),  위 가속 upScale · A · sin(2π f2 τ + p3)
    //   A = A0 · 공 성격(knuckle) · clamp((v − vMin) / (vFull − vMin), 0, 1),  τ = 찬 뒤 지난 공의 시간(초)
    wobble: { f1: 2.2, f2: 3.7, second: 0.6, upScale: 0.6, vMin: 18, vFull: 28, wMax: 8 },
    // 그림의 공 회전 (FOOTBALL2 3.7 · B.1) — gfx/chars/ball.js 와 chars.js 의 공 따라가기만 읽는다 (sim 은 읽지 않는다).
    //   stepMax: 한 프레임에 돌리는 각의 상한(rad) — 무늬가 겹쳐 거꾸로 도는 것처럼 보이지 않게. easeSec: 그림의 각속도가 sim 값을 따라가는 시간
    //   (찬 · 튄 · 터치한 프레임은 바로). streak*: |ω| 가 From → To (rad/s)로 오르면 회전축 둘레의 줄무늬 껍질이 Alpha 까지 짙어진다
    //   (빠른 공은 흐려지는 대신 무늬가 줄로 남는다). ownedJump · ownedSec: 가진 공 그림이 한 프레임에 이보다 크게(m) 튀면 이 시간(초)에 걸쳐 메운다.
    visual: { stepMax: 0.55, easeSec: 0.05, streakFrom: 30, streakTo: 80, streakAlpha: 0.38, streakScale: 1.02, ownedJump: 0.15, ownedSec: 0.1 },
    wall: { fenceRestitution: 0.55, upperRestitution: 0.4, tangentKeep: 0.9 },
    post: { restitution: 0.7 },
    net: { restitution: 0.1, damp: 0.15 },
    body: {
      restitution: 0.35, // 선수 몸에 맞고 튈 때
      blockStaggerSpeed: 17, // 이보다 빠른 공을 몸으로 막으면 휘청
      blockHeavySpeed: 24, // 이보다 빠르면 크게 밀린다
      blockPush: 3.4, // 공이 온 쪽으로 밀리는 빠르기 (m/s)
      blockPop: 4.4, blockKeep: 0.7, // 몸에 막힌 슛은 이 빠르기로 떠오르고 옆 속도는 × blockKeep — 흐른 공으로 읽히게
      blockPoise: 10,
      blockHitstun: 12,
    },
  },

  // ───────────────────────────────────────────────────────── 드리블·소유
  dribble: {
    offsetRun: 0.55, // 발 앞 기준 거리 — 서서 · 달리며 드리블(idle · move)이 아닌 상태(구르기 · 필살 등)에서 공을 붙여 두는 자리
    offsetSprint: 0.8, // (읽지 않음 — 스프린트의 앞섬은 touch.gapSprint · swingSprint · swingLong)
    offsetCharge: 0.45, // 슛 모으기 · 차기 준비: 디딤발 앞
    // 드리블은 터치 (FOOTBALL2 3.5): 서서 · 달리는 동안 공은 발로 툭 친 속도로 혼자 구르다가(감속 = 바닥 slideDecel × decelScale)
    // 다음 터치 때 발 앞 gap m 에 닿는다. 터치 속도 v0 = (d + ½ a T²) / T (그 전에 서면 √(2 a d) — 멈추는 터치).
    // 주기 T 는 '터치 사이에 공이 더 앞서는 거리' swing 에서 나온다: T = √(8 · swing / a) → 잔디 달리기 35틱 · 스프린트 39틱 · 길게 51틱,
    //   모래는 짧게, 얼음 · 달은 길게(상한 periodMax). 명세 3.5절의 12–20틱은 같은 감속으로 공이 3 cm 밖에 못 앞서서 바꿨다.
    touch: {
      gapIdle: 0.45, gapRun: 0.36, gapSprint: 0.42, // 터치하는 순간 몸 중심에서 공까지 (m) — 틱 끝에 보이는 거리는 선수의 한 틱 이동만큼 더 멀다
      swingRun: 0.26, swingSprint: 0.32, swingLong: 0.55, // 터치 사이에 공이 더 앞서는 거리 (m)
      leadRun: 0.72, leadSprint: 0.82, leadLong: 1.07, // 터치 사이의 몸–공 거리 상한 — 넘을 것 같으면 주기를 줄여 당겨 온다 (fitPeriod)
      longEvery: 2, // 스프린트는 이 번째 터치마다 길게 친다 — 그 터치만 앞섬이 exposeLead 를 넘어 노출된다
      periodMin: 20, periodMax: 44, periodLongMax: 60, // 틱
      turnAngle: 0.5236, // 30°: 몸이 이보다 크게 돌아야 하면 '돌기 터치' — 짧게(turnPeriod 틱 뒤 자리로) 친다
      turnPeriod: 12, // 돌기 터치 · 공을 얻은 뒤 첫 터치
      fixMiss: 0.3, // 다음 터치 때 공과 발 앞 자리가 이보다 어긋날 것 같으면 바로 고쳐 친다 (방향 바꿈 · 멈춤 · 출발)
      fixMinTicks: 6, // 고쳐 치는 터치 사이의 최소 틱
      restMiss: 0.12, // 서 있을 때 공이 발 앞 이 안에 있으면 건드리지 않는다
      reach: 1.35, // 발이 닿는 거리(= controlRadius) — 이보다 먼 공(뺏은 직후)은 carry 로 끌어온다
      maxSpeed: 14, // 터치 속도 상한 (m/s)
      exposeLead: 0.9, // 공이 이보다 멀리 앞서 있는 동안은 노출 (길게 친 스프린트 터치)
      exposeHold: 2, // 그 노출이 이어지는 틱
      gatherTicks: 20, // 공을 얻은 뒤 이 틱 동안은 거리로 노출 · 놓침을 세지 않는다
      decelScale: 1.0,
      airOffset: 0.32, // 떠 있는 가진 공(가슴 · 허벅지로 받음)이 떨어지는 동안 몸 앞에 붙는 거리
    },
    // 터치가 아닌 붙임 (슛 모으기 · 차기 준비 · 떠 있는 공 · 닿지 않는 공 · 구르기/필살): 공 속도 = 선수 속도 + (기준점 − 공) · gain.
    // pullMax = 선수에 대한 끌림 속도 상한 (m/s) — 틱당 0.15 m (B.1 순간이동 없음). 구르기 · 필살처럼 선수가 튀는 상태는 상한 없이 따라간다.
    carry: { gain: 16, pullMax: 9 },
    controlRadius: 1.35, // 이보다 멀어진 채
    lostTicks: 6, //   이 틱이 지나면 소유 상실
    exposed: {
      // "노출" 상태: 상대가 닿기만 해도 뺏긴다
      trapTicks: 6, // 무거운 첫 터치 (trap.cushion.heavyRel 보다 빠른 공을 받음)
      spinRecoveryTicks: 8, // 스핀 무브 끝
      cutbackTicks: 10, // 급정지 턴
    },
    // 몸으로 지키기 (FOOTBALL2 2.4). 각 θ = 공 가진 선수의 몸 방향과 수비 쪽 사이 (0 = 정면, π = 등 뒤).
    //   뒤쪽 arc(120°) 안의 수비(θ > 120°)는 찌르기 · 다툼 불가. 등진 쪽(90° < θ ≤ 120°)의 다툼은 × contestScale.
    //   버티기 자세(빠르기 ≤ stanceMaxSpeed, 스프린트 · 슛 모으기 아님, 상대가 radius m 안 → p.shield = 1): 막는 호가 stanceArc(180°),
    //   옆(θ > steal.frontArc)의 다툼 × stanceContestScale, 어깨치기의 균형 피해 × bargeScale.
    shield: { arc: 2.0944, stanceArc: 3.1416, stanceMaxSpeed: 3.0, contestScale: 0.5, stanceContestScale: 0.3, bargeScale: 0.8, radius: 2.5 },
    // 받기 보호 (FOOTBALL2 2.3): 깨끗한 받기(내게 온 패스 · 공과의 속도 차 ≤ cleanRel · trapMax) 뒤 ticks 틱, 가로챈 공은 interceptTicks 틱,
    // 어깨치기 · 슬라이딩 · 다툼을 버텨 낸 뒤 survivedTicks 틱 (p.protect). 보호 중에는 찌르기 · 다툼이 없고, 슬라이딩은 몸 정면 ±frontArc 에서
    // 온 것만 공을 따낸다(밖에서 온 슬라이딩이 몸에 맞으면 넘어지고 공은 흐른다). 타격은 그대로. 스스로 길게 친 공(노출)은 보호가 끝난다.
    // humanTicks: 사람이 조종하는 선수가 받은 뒤 AI 의 달려들기에서 보호되는 틱 (PLAY3 2.3). 30 → 40: 보통의 G-M7 이 90판에서 분당 3.47 로 한도 3.4 를 넘어 명세 4.5 의 5번 둘째 단계를 썼다
    protect: { ticks: 18, humanTicks: 40, interceptTicks: 12, survivedTicks: 12, frontArc: 1.0472, cleanRel: 0.8, survivedRadius: 2.5 },
    reacquire: { kickerTicks: 14, victimTicks: 30, attackerTicks: 8 }, // 다시 잡을 수 있기까지
  },

  trap: {
    radius: 0.9, // 발밑 수평 반경
    radiusTarget: 1.25, // 패스 받는 대상
    footMaxY: 1.0,
    chestMaxY: 1.5,
    speedMax: [15, 24], // 기술 스탯 범위: 이보다 빠른 공은 못 잡고 몸에 맞고 튄다
    settleTicks: 6,
    // 조절된 첫 터치 (FOOTBALL2 3.6): 받은 공은 그 자리에서 선수 속도 + d̂ · s 로 나간다 (d̂ = 스틱 stickMin 이상이면 스틱, 아니면 공이 오던 방향).
    // s = clamp(k · 상대 빠르기, min, max). 상대 빠르기가 heavyRel · trapMax 를 넘으면 무거운 터치: s × heavyScale + 노출(exposed.trapTicks).
    // ticks 틱 뒤부터 드리블 터치가 공을 발 앞으로 가져온다. 떠 있는 공(가슴 · 허벅지)은 그 높이에서 몸 앞에 붙어 떨어진다(b.settle).
    // 받는 중: 받은 틱에 땅볼이 아직 footReach(m) 밖에서 다가오고 있으면 굴러오던 그대로 오게 두고, 발에 닿는 틱(footReach 안 · 가장 가까운 틱 ·
    // recvTicks 가 다 됨)에 힘을 죽인다 — 공이 발 앞 1 m 에서 혼자 서지 않는다. 오던 방향으로 죽이는 공은 몸 중심 under(m) 앞에서 서게 s 를 자른다.
    cushion: { k: 0.25, min: 0.8, max: 3.0, heavyScale: 1.8, heavyRel: 0.8, stickMin: 0.5, ticks: 8, footReach: 0.6, recvTicks: 10, under: 0.4 },
    assistTicks: 20, // 받는 선수가 공 경로로 자동 접근
    assistMaxStep: 1.2, // 자동 접근 최대 거리(m)
    // 받는 선수의 마중 (부록 B.2): 내게 오는 패스면 스틱을 밀지 않은 선수(조종을 막 넘겨받은 사람 · 명령 없는 AI)는 공 길 위의 만나는 자리로
    // 제 발로 걸어간다 — 찬 뒤 ticks 틱 안, 가장 멀리 maxStep m (1–2걸음), 달리기 빠르기 × speedScale. 스틱을 밀면 그 선수가 직접 움직인다.
    meet: { ticks: 50, maxStep: 2.2, speedScale: 0.85, near: 0.12, gain: 6 }, // gain: 만나는 자리 가까이에서 속도 = 거리 × gain (1/s) — 지나치지 않는다
    // 가로채기 (FOOTBALL2 2.6): 패스 대상이 아닌 선수의 받기 반경은 공이 빠를수록 작다 — lerp(radiusSlow, radiusFast, (v − speedSlow) / (speedFast − speedSlow)),
    // 받을 수 있는 속도 차 = trapMax × trapScale. 공이 fastFrom 이상이면 높이 fastFootMaxY 아래(발)에서만. 찬 순간 차는 선수의 nearKicker.radius 안에
    // 있던 상대는 공이 그 원을 nearKicker.clear m 넘게 벗어날 때까지(길어야 nearKicker.ticks 틱) 그 공을 받지도 몸으로 막지도 못한다
    // (명세는 5틱 · 몸 굴절은 됨 — 사람 봇의 패스 손실 대부분이 붙은 수비의 발 · 몸이어서 넓혔다, 부록 B.2 가 먼저다).
    intercept: { radiusSlow: 0.9, radiusFast: 0.5, speedSlow: 6, speedFast: 12, fastFootMaxY: 0.55, fastFrom: 14, trapScale: 0.7, nearKicker: { radius: 2.8, ticks: 30, clear: 0.6 } },
    // 방향 퍼스트터치 (FOOTBALL2 2.11): 받는 순간 스틱 ≥ stickMin 이면 공을 그 방향 dist m 로 받는다. 무거운 터치면 노출 exposed 틱.
    firstTouch: { stickMin: 0.5, dist: 0.6, exposed: 4 },
    // 받기 도움 (PLAY3 2.1 · B.1): 패스가 오는 동안 스틱이 찬 틱의 방향에서 sameDeg(라디안, 50°) 안이면 도움이 전부 이끈다. 벗어난 방향을 newTicks 틱
    // 누르면 새 방향 — 만날 자리 쪽이면 그대로 돕고, 아니면 스틱을 sideMix 만큼 섞고, 내적 < outDot 이 outTicks 틱 이어지면 도움을 끈다. relTicks 틱 놓으면
    // 기억한 방향을 지운다. maxStep = 도움으로 움직이는 거리의 위 끝(m), slack(m) · react(초) = 만날 자리의 여유, decel = 굴러오는 공의 예측 감속(m/s²)
    rv: { sameDeg: 0.8727, newTicks: 6, relTicks: 4, maxStep: 9, sideMix: 0.35, outDot: -0.2, outTicks: 18, slack: 0.35, react: 0.05, decel: 3.0 },
  },

  // ───────────────────────────────────────────────────────── 패스
  pass: {
    startupTicks: 4, // FOOTBALL2 2.7 (3 → 4: 준비 동작이 보이게)
    recoveryTicks: 8,
    // 받는 선수 고르기 (사람의 스틱, GAMEPLAY_SPEC §3.1). 점수(작을수록) = angleWeight·min(각,cone)/cone + outerWeight·(각−cone)/cone
    //   + distWeight·거리 + 길 위험(0 · 0.5 · 1)·laneWeight(띄우는 공은 laneWeightAir) + markWeight·(markRadius − 가장 가까운 상대)/markRadius.
    // 스틱에서 snapAngle 안의 동료는 길과 상관없이 그 선수 (여럿이면 각 + snapDistWeight·거리가 작은 쪽). coneMax 밖은 절대 고르지 않는다. 우리 골키퍼는 우리 진영의 뚜렷한 백패스(±gkBackCone)만.
    target: {
      cone: 0.5236, coneMax: 0.8727, minDist: 2, maxDist: 34, // 30° · 50°
      angleWeight: 1.0, outerWeight: 2.0, distWeight: 0.0125,
      laneWeight: 1.4, laneWeightAir: 0.25, laneHalfWidth: 1.2, oppRunSpeed: 7.0,
      markWeight: 0.35, markRadius: 1.5,
      snapAngle: 0.2094, // 12°
      snapDistWeight: 0.0087, // rad/m (0.5°/m) — snapAngle 안 후보는 각 + 이 값·거리가 작은 선수 (한 줄에 선 두 동료: 앞의 선수, verify-gameplay)
      leadMaxSec: 0.6,
      gkBackCone: 0.4363, // 25°
      gkStickBack: 0.5, // 우리 골키퍼는 스틱이 뚜렷이 뒤(팀 좌표 x' 성분 ≤ −0.5)를 향할 때만 (부록 B.2)
      // FOOTBALL2 2.10: 받는 발밑에 상대((거리 − trap.radius) / oppRunSpeed)가 공(거리 / reachBallSpeed)보다 safeMargin 초 넘게 늦지 않으면 감점 reachWeight
      // (늦을수록 0 으로). 고른 후보의 길 위험이 widenRisk[0] 을 넘고 스틱 ±widenCone 안에 위험 widenRisk[1] 아래 · widenMinDist m 넘는 후보가 있으면 그쪽.
      reachWeight: 1.2, safeMargin: 0.25, reachBallSpeed: 12, widenCone: 0.9599, widenRisk: [0.5, 0.25], widenMinDist: 6,
      // 사람의 땅볼 패스 (PLAY3 2.1): 스틱 ±near(40°) 안에서 점수 = 각(도로 바꾼 값) + distW·거리 + laneW·길 위험 + [거리 < closeDist] closePenalty 가 가장 작은
      // 동료. 그 길 위험이 wideRisk 를 넘으면 ±wide(55°) 안의 열린 동료. lead = 동료의 달리는 쪽을 미리 더하는 초. 누른 틱의 대상은 스틱이 lockTurn(34°)
      // 넘게 돌아가기 전까지 그대로다
      human: { near: 0.6981, distW: 0.5, laneW: 15, closeDist: 4, closePenalty: 15, wide: 0.9599, wideRisk: 0.5, lead: 0, lockTurn: 0.5934 },
      // fallbackCone 100°: coneMax 안에 동료가 없으면 이 안에서 점수가 가장 낮은 동료에게 (빈 곳 패스는 그 밖에도 없을 때만 — 부록 B.2).
      // 고른 동료의 길에 상대가 서 있을 때 길이 빈 동료를 찾는 범위이기도 하다 (80° 면 사람 봇의 짧은 패스 80% · 소유 2.9초, 100° 면 85% · 3.6초).
      fallbackCone: 1.7453,
    },
    // 받을 동료가 스틱 ±coneMax 안에 없으면 스틱 쪽 빈 곳으로: 짧게 = 땅볼 shortDist m (도착 shortArrive m/s), 길게 = 스루 longDist m
    space: { shortDist: 10, shortArrive: 3.5, longDist: 16, longArrive: 4.0, edgeMargin: 2.5 },
    // 크로스 (GAMEPLAY_SPEC §3.5): 상대 진영 측면(x' ≥ 6, |z| ≥ 6.5)에서 길게 누르고 스틱이 상자 가운데 쪽 ±aimCone 이거나 받는 동료가
    // 상자 안이면. 떨어지는 자리 = 받는 동료의 달려갈 자리 또는 스틱이 고른 구역(가까운 골대 · 먼 골대 · 페널티 지점, z 는 차는 쪽 = +).
    // 비행 시간 = clamp(base + perM·거리, min, max) 초, 머리 높이(arriveHeight)에 닿게 물리 그대로 두 번 고쳐 푼다. 안쪽으로 감기는 옆 스핀 curl.
    cross: {
      // 좌표는 44 m 기준 값의 선 기준(x) · 폭 비례(z) — 골라인까지의 거리가 크기와 무관 (P6)
      zone: { minX: lineAt(6), minAbsZ: wideAt(6.5) },
      aimCone: 1.309, // 75° (계약과 다름: 명세 60° — 8방향 키보드의 → 가 측면 대부분에서 들어가게)
      goalCone: 1.2217, // 70° (FOOTBALL2 2.10 의 4번): 크로스 구역에서 길게 누르고 스틱이 골문 쪽 ±goalCone 안이면 언제나 크로스
      clearNear: { radius: 3, height: 2.0, maxExtraDeg: 8, lateral: 1.0 }, // 처음 몇 m (FOOTBALL2 7.3): radius m 안 앞 수비 자리에서 공 높이 ≥ height 가 되게 발사각을 최대 maxExtraDeg 올린다
      zoneSplit: 0.4363, // 스틱이 상자 가운데 방향에서 골라인 쪽으로 25° 넘게 = 가까운 골대, 반대쪽으로 25° 넘게 = 페널티 지점, 그 사이 = 먼 골대
      boxCentre: { x: lineAt(17), z: 0 }, boxReceiver: { minX: lineAt(14), maxAbsZ: wideAt(8) },
      targets: { near: { x: lineAt(18.6), z: 2.2 }, far: { x: lineAt(18.0), z: -3.2 }, spot: { x: lineAt(15.0), z: -0.5 } },
      clamp: { minX: lineAt(13.5), maxX: lineAt(19.8), maxAbsZ: 5.5 },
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
      // 사람 팀의 크로스에 대한 수비의 반응 (PLAY3 2.5): 찬 뒤 react 틱 동안 헤딩을 시작하지 못하고, 그 뒤 clear[난이도] 확률로만 걷어 내려 한다. lob = 로빙에도 쓰는가
      // best = 사람의 크로스가 받을 동료와 자리를 함께 고르는 값 (actions.bestCross, 부록 B.2): 달려가는 자리의 앞섬 lead 초, 거리 minDist m 이상,
      //   동료 반응 react 초 · 늦어도 되는 여유 late 초, 상대 반응 oppReact 초, 여유의 위 끝 cap 초, 골문에서 farFrom m 넘는 자리는 m 당 farCost 씩 깎는다
      // meet = 조종하는 선수가 달려가는 공중 만남 자리 (actions.airMeet): 내려오는 공의 높이 yMin–yMax m, 몸이 닿는 여유 slack m, 도착 여유 spare 틱, 예측 ticks 틱, sprintFrom m 넘으면 스프린트
      human: {
        react: 24, clear: { easy: 0.3, normal: 0.5, hard: 0.75, legend: 0.9 }, lob: false,
        best: { lead: 0.6, minDist: 5, react: 0.15, late: 0.2, oppReact: 0.3, cap: 0.9, farFrom: 9, farCost: 0.1 },
        meet: { yMin: 0.3, yMax: 2.1, slack: 0.5, spare: 4, ticks: 110, sprintFrom: 1.5 },
      },
    },
    ground: {
      arriveSpeed: 7.0, // 받는 발밑 도착 속도 (가까운 패스 — 아래 arriveFar 와 거리로 섞는다. 7.5 → 5.5 → 7.0: PLAY3 2.1, 굴러가는 동안 끊기지 않게)
      firmArriveSpeed: 8.5, // 길게 눌렀는데 로빙·스루 조건이 아니면 "강한 패스"
      // 패스 무게 (부록 B.2: 받는 선수에게 5–9 m/s): 겨냥 거리 arriveNearDist → arriveFarDist m 에서 도착 빠르기 arriveSpeed → arriveFar.
      // 받는 선수가 마중 나와 겨냥점보다 앞에서 받으므로(그 자리의 공이 더 빠르다) 겨냥점 값은 낮게 잡는다.
      arriveFar: 8.0, arriveNearDist: 6, arriveFarDist: 20,
      spaceSpeed: 12, // 받을 동료가 없을 때 스틱 방향 빈 곳으로
      dragDecel: 1.3, // 공기저항 보정(등가 감속, × airDrag / airDragStd)
      speedMin: 8,
      speedMax: [15.5, 21], // 패스 스탯 범위
      leadFactor: 0.6, // 받는 선수 이동 예측 비율
      // v0 = 미끄럼(skidSec 초, 감속 slideDecel + D) 뒤 구름(감속 ballFriction + D)으로 d m 를 가서 arrive 로 닿는 초속, [min, max] 로 자름
      //   (D = dragDecel·airDrag/airDragStd — actions.groundPassSpeed, FOOTBALL2 2.7 · 3.2)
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
      // 사람의 로빙 (PLAY3 2.1 · B.5): 스틱 ±cones[0](40°), 없으면 ±cones[1](70°) · dist m 안 동료의 떨어질 자리 일곱 곳에서 여유가 가장 큰 짝.
      // reach(m) · slack · margin(초) = 동료와 상대의 여유, cap = 점수의 위 끝, angW = 각 1도마다 빼는 점수, sprintFrom m 넘게 떨어지면 달려가서 받는다
      human: { cones: [0.6981, 1.2217], dist: [6, 30], reach: 0.6, slack: 0.3, margin: 0.2, cap: 0.9, angW: 0.02, sprintFrom: 2 },
    },
    through: {
      arriveSpeed: 5.5,
      lead: [3.5, 8.0], // 패스 스탯 범위: 받는 선수 앞 공간(m)
      leadFactor: 1.0,
      minForward: 3.0, // 받는 선수가 차는 선수보다 이만큼(팀 좌표 x') 앞일 때만 스루 — 뒤 · 옆 동료는 강한 패스(firm)
      runMinSpeed: 2.0, runMinDot: 0.3, // 받는 선수가 이 빠르기 넘게 앞쪽(달리는 방향 · 공격 방향 cos ≥ runMinDot)으로 달리면 앞 공간을 그 달리는 쪽에
      // 사람의 스루 (PLAY3 2.1 · B.5): minForward m 넘게 앞의 동료, 없으면 스틱 ±cone(60°) · dist m 안. 동료 앞 ahead m 가운데 여유
      // min(공 − 동료 + slack, 상대 + margin − 늦은 쪽, cap) − laneW·길 위험 + aheadW·앞 거리 가 가장 큰 곳
      human: { minForward: 1.5, cone: 1.0472, dist: [3, 24], ahead: [7, 5.5, 4, 2.5, 1.2], slack: 0.15, margin: 0.3, cap: 0.45, laneW: 0.3, aheadW: 0.02 },
    },
    auto: { laneHalfWidth: 1.6, lobDistance: 16, throughSpace: 6 }, // 길게 누름의 자동 판단
    oneTouch: { bufferTicks: 12, speedScale: 1.1, errorAdd: 0.0349, perfect: { window: 4, speed: 1.1, error: 0.6 } }, // +2°. perfect (FOOTBALL2 2.11): 공이 닿기 window 틱 안에 누른 원터치 — 빠르기 × speed, 오차 × error
    // 띄워 넘기는 패스 (FOOTBALL2 2.10): 땅볼 패스 줄 laneHalf m 안 · 차는 선수 pressRadius m 안에 상대가 서 있으면(받는 동료가 minDist–maxDist m)
    // 그 상대 위를 clearY m 넘게 지나는 낮은 로빙으로 바꾼다 (pass.kind 'lob', style 'dink'). 각은 angleMin 에서 step 씩 angleMax 까지.
    dink: { pressRadius: 3.5, laneHalf: 1.0, clearY: 2.0, maxDist: 22, minDist: 5, angleMin: 0.5236, angleMax: 1.0472, step: 0.0524, backspin: 8, minAlong: 0.9, lead: 0.6 },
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
    hardKnock: 4, // 이보다 빠르게 밀리면(m/s) 크게 맞은 몸짓 — 맞은 쪽으로 돌며 뒷걸음친다
    // 3연타. startup/active/recovery 는 틱. range 는 공격자 중심에서, arc 는 정면 기준 반각.
    strikes: [
      {
        id: 'jab', name: '잽', startup: 4, active: 3, recovery: 9, cancelFrom: 7,
        range: 1.25, arc: 0.8727, lunge: 0.5,
        poise: 18, knockback: 3.2, knockWin: 4.8, hitstun: 16, hitStop: 3, feel: 'light', // knockWin = 공 가진 상대를 맞혔을 때의 밀림 (v² / 24 m: 4.8 → 약 1 m)
        pop: { speed: 4.5, up: 2.5 }, // 공 가진 선수를 맞혔을 때 공이 튀는 속도
      },
      {
        id: 'hook', name: '훅', startup: 6, active: 3, recovery: 11, cancelFrom: 9,
        range: 1.35, arc: 1.0472, lunge: 0.8,
        poise: 24, knockback: 6, hitstun: 20, hitStop: 4, feel: 'medium',
        pop: { speed: 6.0, up: 3.0 },
      },
      {
        id: 'roundhouse', name: '돌려차기', startup: 7, active: 4, recovery: 16, cancelFrom: 99,
        range: 1.6, arc: 1.309, lunge: 0.9,
        poise: 40, launch: { speed: 7.5, up: 5.5 }, hitStop: 8, feel: 'heavy', downTicks: 100,
        pop: { speed: 7.5, up: 5.5 },
      },
    ],
    strike: { whiffExtra: 8, hitBrake: 0.35 }, // hitBrake = 맞힌 뒤 내딛던 빠르기 × 이 값(공이 흐르기만 했으면 그대로): 때린 쪽은 그 자리에 버티고 맞은 쪽만 간다. 헛친 타격의 회복 + 이 틱 (FOOTBALL2 2.9)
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
      // FOOTBALL2 2.5 · 2.9: 공 가진 상대의 정면(θ ≤ steal.frontArc)에서 치면 넉백 · 균형 피해 × front, 옆이면 × side. 헛치면 회복 whiffRecovery 틱 + whiffSlow
      angleScale: { front: 0.8, side: 1.15 }, whiffRecovery: 20, whiffSlow: { scale: 0.8, ticks: 30 },
      contact: 0.95, contactKeep: 0.35, // 닿는 범위(radius + 몸) 안이어도 몸이 이 거리로 붙을 때까지 기다렸다가 부딪힌다 — 더 가까워지지 않거나 활성의 마지막 틱이면 그 자리에서, 한 번 들어온 상대는 범위를 contactKeep m 벗어나도 맞는다
      hitBrake: 0.35, // 부딪힌 뒤 돌진 빠르기 × 이 값 (상대를 뚫고 달려가지 않게)
      sideFall: { speed: 7.5, up: 3, ticks: 14 }, // 공 가진 상대의 옆 · 뒤(θ > steal.frontArc)를 치면 낮게 떠서(0.3초) 나가떨어진다. ticks = 땅에 닿은 뒤 일어설 때까지
      poise: 30, poisePerPower: 2, knockback: 9, knockbackPerPower: 0.3,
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
      whiffLockTicks: 30, // 헛친 뒤 이 틱 동안 다시 슬라이딩 불가 (FOOTBALL2 2.9)
      // 깨끗한 탈취 확률 × scale — 각 θ(공 가진 선수의 몸 방향 기준 태클이 들어온 쪽) [θ 상한, 배율] (FOOTBALL2 2.5). 0 이면 공은 흘러나가기만 한다
      angleScale: [[0.7854, 1.0], [1.9199, 0.85], [3.1416, 0]],
      speedStart: 11, speedEnd: 5, // 선형 감속 → 약 3.2 m
      length: 1.1, halfWidth: 0.55, maxHitY: 0.9,
      poise: 45, knockback: 6, hitstun: 26, hitStop: 6, feel: 'heavy',
      bodyBrake: 0.45, // 공을 따내고 몸에 닿은 뒤 미끄럼 빠르기 × 이 값 (둘이 한 덩어리로 흘러가지 않게). 공이 흐르기만 했으면 그대로 미끄러져 공을 따라간다
      looseKnock: 0.75, // 공을 따내지 못한 슬라이딩의 밀림 × 이 값
      trip: { speed: 5.5, up: 2.6, ticks: 12 }, // 공을 먼저 따낸 슬라이딩의 다리에 걸린 상대: 미끄러진 쪽으로 낮게 떠서(0.26초) 넘어진다. ticks = 땅에 닿은 뒤 일어설 때까지
      win: { active: 8, recovery: 12 }, // 공을 따낸 뒤: 미끄럼은 이 틱만 더, 회복은 이만큼 — 공을 앞에 두고 먼저 일어난다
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
      counterLunge: 3.2, counterReach: 4.5, counterStep: 0.62, // 반격: 이 거리(m) 안의 상대에게 틱마다 counterStep m 씩, 가장 멀리 counterLunge m 까지 달려들어 친다. 헛치면 반격 창은 남는다
      counterLaunch: { speed: 8, up: 4.5 },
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
      // FEEL F-25 (FOOTBALL2 2.9): 넘어져 있는 시간을 줄인다 — 90/150/100/120/24 → 60/96/72/84/18
      minTicks: 60, // 1.0초
      maxTicks: 96, // 1.6초
      perOverkill: 1.0, // 초과 피해 1당 +1틱
      launcherTicks: 72,
      specialTicks: 84,
      hazardTicks: 110,
      getupTicks: 18, // 넉다운 시간의 마지막 구간(일어나는 동작)
      landKeep: 0.55, bounce: { from: 4.2, up: 2.2, keep: 0.75, cut: 12 }, // 던져진 몸이 땅에 닿을 때: 옆 빠르기의 landKeep 만큼 미끄러진다. from m/s 보다 세게 떨어지면 up 으로 한 번 튄다(그만큼 눕는 틱을 cut 줄인다)
      wakeInvulnTicks: 30, // 조작 회복 뒤 무적
      techWindowTicks: 8, // 착지 직전 C: 낙법
      techRoll: 1.5,
    },
    juggle: { maxAirHits: 3, airHitUp: 2.5, spikeVy: -8.0 }, // 공중 3번째 타격(또는 공중 돌려차기)은 내려찍기
    steal: {
      pokeRange: 0.55, // 발 뻗기: 공과 이 거리 안
      contestIntervalTicks: 10,
      contestBase: 0.08, // P = clamp(base + perStat · (수비 - 기술), min, max)   (FOOTBALL2 2.5: .1 → .08, .04 → .035, .4 → .30)
      contestPerStat: 0.035,
      contestMin: 0.02,
      contestMax: 0.30,
      frontArc: 1.0472, sideScale: 0.7, // 정면 θ ≤ 60° 는 P 그대로, 옆(60° 넘음)은 × sideScale, 막는 호 안은 0 (dribble.shield)
      // 싸움에서 진 쪽의 비용 (FOOTBALL2 2.9): 다툼 굴림에 진 수비는 ticks 틱 동안 다시 다투거나 찌르지 못하고 slowTicks 틱 동안 빠르기 × speedScale.
      // 공 가진 선수가 beatRadius m 안의 수비를 beatBy m 넘게 지나치면 beat 사건 (FEEL F-21).
      beaten: { ticks: 24, speedScale: 0.85, slowTicks: 20, beatRadius: 2.2, beatBy: 0.5, beatGapTicks: 60 },
    },
    // 사람이 단추를 누른 태클 (PLAY3 2.3). θ = 공 가진 선수의 몸 방향에서 태클이 들어온 쪽까지의 각. θ ≤ winArc(110°)이면 공이 발에 붙고, 뒤에서는
    // backWin 확률로 붙거나 softKick m/s(타격 · 어깨는 softPop)로 흐른다. 뺏긴 선수는 victimReacq 틱 뒤에 다시 잡는다. ballReach m · lateral m = 슬라이딩이
    // 공 · 몸에 닿는 범위, strikeExtra m = 발 뻗기의 덧거리, lunge m = 달려들기(목표까지 − lungeGap, 최대 lungeTurn 40° 돌림), bargeCone 50° = 어깨의 조준,
    // slideDown 틱 = θ ≤ winArc 에서 몸에 닿은 슬라이딩의 넘어짐
    deliberate: {
      ballReach: 1.0, lateral: 0.2, winArc: 1.9199, backWin: 0.7, softKick: 3.5, softPop: { speed: 3, up: 1 }, victimReacq: 45,
      strikeExtra: 0.25, lunge: [0.5, 1.6], lungeGap: 0.9, lungeTurn: 0.6981, bargeCone: 0.8727, slideDown: 60,
      strikeStop: 5, // 서서 뺏은 순간의 전체 정지(틱). 슬라이딩은 5 · 어깨치기는 8 (E18)
      strikeLocal: [1, 4], // 그 뒤에 더 서 있는 틱 [때린 쪽, 맞은 쪽] — 경기는 흐르고 맞은 쪽만 버틴다 (국소 정지는 전체 정지가 끝난 뒤에 센다)
      winFree: 7, // 공을 따낸 서서 치기 · 어깨치기는 닿은 뒤 이 틱이면 끝난다: 바로 몰고 나간다
      reach: { near: 4.2, slide: 3.3, strike: 2.2, barge: 2.6 }, // hint.tk: 4.2 m 안이면 1, 권하는 단추가 지금 누르면 닿는 거리면 2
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
    cost: { special: 1, ultimate: 3, saveSpecial: 1, defenseSpecial: 0.65 }, // defenseSpecial: 사람이 조종하는 선수의 필살 수비만 (PLAY3 2.8)
    refund: { savedSpecialShot: 0.25, gkClashWin: 0.2 },
  },

  // ───────────────────────────────────────────────────────── 필살기
  special: BALANCE_AI.special, // balance_ai.js

  // ───────────────────────────────────────────────────────── 골키퍼
  gk: BALANCE_SHOT.gk, // balance_shot.js

  // ───────────────────────────────────────────────────────── 골문 앞과 막판의 규칙 (경기마다 options.drama 로 켜고 끈다)
  drama: BALANCE_DRAMA, // balance_drama.js

  // ───────────────────────────────────────────────────────── 팀 AI
  ai: BALANCE_AI.ai, // balance_ai.js

  // ───────────────────────────────────────────────────────── 카메라
  camera: {
    fovDeg: 38,
    pitchDeg: 52, // 내려다보는 각
    distance: 26, distanceNear: 21, distanceFar: 31,
    presets: { near: -4, normal: 0, far: 4 }, // 설정의 카메라 거리 보정 (m). frame 이 있는 추적 시점은 이 값 대신 frame.zoom · least 를 쓴다
    // clamp* 는 골라인 · 터치라인에서 잰 값 (P6: FL − 7, FW − 7 — 48 × 30 에서 17 · 8)
    target: { ballWeight: 0.65, playerWeight: 0.35, leadSec: 0.25, leadMax: 4.0, clampX: FL - 7, clampZ: FW - 7 }, // sim/time.js 도 읽는다 — 고치지 말 것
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
    // 시점마다 frame = 담아서 잡는 카메라(gfx/camera/follow.js frameAim): 공 · 조종 선수 · 골문은 꼭, 받을 동료 · 가까운 동료는 정한 거리(cap…)
    // 안에서 담기는 만큼만 물러난다. near 몸싸움 · 드리블, mid 공이 떨어져 있을 때, far 빠른 공, setup 킥오프 자리 (m). capPass 고른 동료,
    // capLong 날아가는 패스, capMate · capHeld 나머지 동료(공을 막 잡았을 때 · 오래 가졌을 때), capDef 수비할 때. mateFar 보다 먼 동료와
    // 공격 반대쪽 동료(back)는 덜 챙긴다. 줌은 천천히 들어가고(inHalf · inMax · holdSec) 빨리 나온다(outHalf · outMax).
    // 거리(near … capLong, casterDistance, distanceMax)는 16:9 화면의 값이다. 화면이 네모날수록 그만큼 더 물러나(shapeZoom) 같은 너비를 보고, 16:9 보다 긴 화면은 더 넓게 본다. casterDistance(필살 돌파 · 수비)는 거리 설정과 화면 모양의 몫을 제곱근만큼만 받는다: 시전자가 늘 평소보다 뚜렷이 크게.
    // zoom: 설정의 '카메라 거리'(가까이 · 기본 · 멀리)가 모든 거리에 곱하는 배. least: 거리마다 공이 있는 곳에서 보이는 너비의 아래 끝 (m) — 몸싸움에서도 이보다 다가가지 않는다.
    // pitchFrom … pitchTo: 이 거리(16:9 값) 사이에서 내려다보는 각이 pitchNear → pitchFar 로 바뀐다.
    views: {
      diagonal: {
        label: '대각 시점',
        pitchDeg: 41, yawDeg: 26, fovDeg: 34.4, // 각과 거리는 frame 이 정한다. 41° · 24/21/28 은 frame 이 없을 때의 값
        distance: 24, distanceNear: 21, distanceFar: 28, casterDistance: 16, distanceMax: 42,
        heightStart: 4, perBallHeight: 0.4,
        clampX: { own: FL - 6.5, attack: FL - 7.5 }, clampZ: { near: FW - 7.5, far: FW - 7.5 },
        lookLift: { from: 2.5, k: 0.5, max: 9, pitchPerM: 1.2, pitchMax: 18 },
        goalPull: { range: 10, x: 0.1, z: 0.3 },
        fit: { leadSec: 0.3, ctrl: true, ctrlRange: 22, goal: 13, soft: { x: 0.8, top: 0.72, bottom: 0.7 }, hard: { x: 0.94, top: 0.8, bottom: 0.88 } },
        frame: { centre: 1, up: 0.71, ahead: 0.35, flyWeight: 0.64, mateLead: 0.7, wide: { x: 0.8, top: 0.9, bottom: 0.74 }, near: 17.8, mid: 17.8, far: 28, setup: 21, duel: 0.95, duelBall: 3, duelFoe: 2.6, pitchNear: 23.5, pitchFar: 31, pitchFrom: 15, pitchTo: 30, lookY: 0.6, zoom: { near: 0.78, normal: 1, far: 1.2 }, least: { near: 15, normal: 21.3, far: 27.4 },
          lead: 0.54, leadMax: 3, fastFrom: 12, fastSpan: 14, capPass: 24.5, mateFar: 21.2, back: 0.52, capMate: 20.5, capHeld: 21.5, capDef: 18.5, heldFrom: 0.33, heldSpan: 0.5, capLong: 26, posHalf: 0.19, panLead: 0.06, panHalf: 0.12, panMax: 14, aimHalf: 0.1, shiftHalf: 0.2,
          bandOut: 0.02, bandIn: 0.07, outHalf: 0.2, outMax: 0.9, inHalf: 0.92, inMax: 0.3, holdSec: 0.52, ease: 0.06 },
      },
      broadcast: {
        label: '중계 시점',
        pitchDeg: 52, yawDeg: 0, fovDeg: 33.52,
        distance: 26, distanceNear: 21, distanceFar: 31, casterDistance: 20, distanceMax: 60,
        heightStart: 4, perBallHeight: 0.8,
        clampX: { own: FL - 7, attack: FL - 7 }, clampZ: { near: FW - 7, far: FW - 7 },
        lookLift: null,
        fit: { leadSec: 0.15, ctrl: true, ctrlRange: 22, goal: 11, soft: { x: 0.86, top: 0.76, bottom: 0.84 }, hard: { x: 0.94, top: 0.8, bottom: 0.92 } },
        frame: { centre: 0.85, up: 0.63, ahead: 0.56, flyWeight: 0.83, mateLead: 0.3, wide: { x: 0.88, top: 0.92, bottom: 0.84 }, near: 21.5, mid: 21.5, far: 31, setup: 24, duel: 0.95, duelBall: 3, duelFoe: 2.6, pitchNear: 34, pitchFar: 50, pitchFrom: 19, pitchTo: 33, lookY: 0.6, zoom: { near: 0.78, normal: 1, far: 1.2 }, least: { near: 15.5, normal: 21.5, far: 27.4 }, lead: 0.4, leadMax: 3, fastFrom: 12, fastSpan: 14, capPass: 28, mateFar: 22.82, back: 0.54, capMate: 24.5, capHeld: 25, capDef: 22, heldFrom: 0.27, heldSpan: 0.5, capLong: 34, posHalf: 0.16, panLead: 0.18, panHalf: 0.12, panMax: 14, aimHalf: 0.1, shiftHalf: 0.12, bandOut: 0.02, bandIn: 0.07, outHalf: 0.17, outMax: 0.9, inHalf: 0.46, inMax: 0.2, holdSec: 0.16, ease: 0.06 },
      },
      close: {
        label: '가까이 시점',
        pitchDeg: 26, yawDeg: 20, fovDeg: 35.52, // 대각보다 더 가깝고 낮게: 16:9 · 거리 '기본'에서 선수 키가 화면 높이의 약 15% (대각 12%)
        distance: 13.5, distanceNear: 12.5, distanceFar: 16.5, casterDistance: 12.5, distanceMax: 36,
        heightStart: 3, perBallHeight: 0.4,
        clampX: { own: FL - 6, attack: FL - 7 }, clampZ: { near: FW - 7, far: FW - 8 },
        lookLift: { from: 2, k: 0.5, max: 9, pitchPerM: 1.4, pitchMax: 22 },
        goalPull: { range: 10, x: 0.2, z: 0.45 },
        fit: { leadSec: 0.25, ctrl: true, ctrlRange: 22, goal: 9, soft: { x: 0.86, top: 0.74, bottom: 0.78 }, hard: { x: 0.94, top: 0.8, bottom: 0.88 } },
        frame: { centre: 1, up: 0.83, ahead: 0.42, flyWeight: 0.72, mateLead: 0.5, wide: { x: 0.84, top: 0.91, bottom: 0.73 }, near: 14.5, mid: 14.5, far: 23, setup: 17, duel: 0.95, duelBall: 3, duelFoe: 2.6, pitchNear: 21.22, pitchFar: 27.28, pitchFrom: 12, pitchTo: 26, lookY: 0.6, zoom: { near: 0.78, normal: 1, far: 1.2 }, least: { near: 12, normal: 17.3, far: 22.2 }, lead: 0.53, leadMax: 3, fastFrom: 12, fastSpan: 14, capPass: 20.5, mateFar: 20.97, back: 0.6, capMate: 16.5, capHeld: 17.5, capDef: 15, heldFrom: 0.2, heldSpan: 0.5, capLong: 21, posHalf: 0.2, panLead: 0, panHalf: 0.12, panMax: 14, aimHalf: 0.1, shiftHalf: 0.14, bandOut: 0.02, bandIn: 0.07, outHalf: 0.21, outMax: 0.9, inHalf: 0.89, inMax: 0.17, holdSec: 0.6, ease: 0.06 },
      },
    },
    smoothing: { posHalfLifeSec: 0.18, zoomHalfLifeSec: 0.35 },
    zoom: { nearWhenDist: 6, farWhenBallSpeed: 18, heightStart: 4, perBallHeight: 0.8 },
    special: {
      dollyTicks: 12, windupBehind: 4.0, windupHeight: 1.2,
      chaseMinFlightTicks: 20, chaseBehind: 5.0, chaseHeight: 2.0, chaseFovDeg: 55, returnTicks: 17,
      dropLookUpDeg: 35,
      casterDistance: 21, casterWeight: 0.7, // 필살 돌파·수비: 중계 시점에서 당기고 시전자를 목표점에 반영
      pullHalf: 0.08, pullMax: 1.7, pullOut: 1.4, pullPos: 0.1, pullRoom: 1.15, // 필살 돌파·수비(약 0.5초): 다가가는 반감기 (초) · 1초에 다가가는 몫의 끝 · 끝나고 1초에 물러나는 몫의 끝 · 보는 점의 반감기 (초) · 조종 선수도 담으려고 더 물러나는 배
    },
    perfectDodge: { fovDeg: 34, inTicks: 6 },
    clash: { sideDist: 5.0, height: 1.4, dutchDeg: 20 },
    goal: { orbitTicks: 150, orbitTurns: 0.3, orbitDist: 5.5, orbitHeight: 1.6 },
    shake: { maxOffset: 0.6, rollDegPerMeter: 2.4, freqHz: 28, falloffDist: 30 }, // 진폭은 거리로 감쇠
  },

  // ───────────────────────────────────────────────────────── 타격감 표
  feel: BALANCE_FEEL, // balance_feel.js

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
    decalSeconds: 6, // 필살기가 땅에 남기는 자국 (꼬리 값은 gfx/flightlook.js)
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
    practice: { infiniteKiDefault: true, dummyModes: ['정지', '수비', '공격'], resetBallTicks: 30, lessons: 12 },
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
      recvAssist: 'full', // 받기 도움 'full' | 'soft' | 'off' (PLAY3 2.1)
      flightSlow: 'normal', // 필살 슛 보여 주기 'long' | 'normal' | 'short' (PLAY3 2.7 — special.flight.way)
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
    opacity: 0.7,
    sizeScale: [0.8, 1.3],
    pressScale: 1.12,
  },
};
