// src/data/balance_feel.js — BALANCE 의 `feel` (타격감 표. feel-build 담당).
//# allFunctionsCalledOnLoad
//
// FEEL_SPEC 3.2절: balance.js 에서 옮겼다(값과 주석은 그대로). 읽는 쪽은 지금처럼 BALANCE.feel 로 읽는다 —
// balance.js 가 원래 자리(키 순서 그대로)에 끼워 넣고, BALANCE 객체는 옮기기 전과 깊은 비교로 같다.
// 새 느낌 숫자(FEEL_SPEC 1.2–1.4절)는 이 파일에만 더한다. 단위 표기는 balance.js 첫머리를 따른다.

// hitStop: 틱. scope 'local' = 때린 쪽·맞은 쪽(·공)만 멈춤, 'global' = 시뮬 전체 멈춤.
// shake: 카메라 흔들림 진폭(m), shakeSec: 감쇠 시간. flash.alpha 0–1, flash.frames = 60fps 프레임.
// slowmo: { scale, ticks } 또는 null. haptic: 진동 ms(배열은 켬·끔 패턴).
//
// FEEL_SPEC 1.3절의 조리표 칸 (v1 — 그림 줄기):
//   tier 'C'|'B'|'A'|'S'      등급의 무게. 흔들림 거리 감쇠 · 화면 크기 하한 · 의성어 크기 · 한 틱에 한 번인 화면 반응의 우선순위.
//   shakePx                   흔들림 진폭, 화면 px(720p 기준 · 화면 높이에 비례). 시점 · 거리와 상관없이 같은 px 로 보인다.
//                             (shake = 옛 m 값. shakePx 가 없는 줄만 이것을 shakeRefPxPerM 로 바꿔 쓴다)
//   zoom [도, 들어감 초, 나옴 초]   줌 펀치 (camera.fovKick). 겹치면 큰 쪽, 합은 zoomCapDeg 까지. 연출 샷 중에는 걸지 않는다.
//   kick                      카메라 킥 px — 맞은 방향으로 밀었다가 kickReturnSec 에 돌아온다.
//   zoomHold = 줌 펀치가 다 들어간 채 그 등급의 정지(hitStop) 동안 머문다 (골: 정지 내내 골문 쪽 −5°).
//   soft = 느린 공을 받은 선방의 값: speed [아래, 위](m/s) 사이에서 soft 값 → 본값으로 잇는다 (톡 찬 슛을 잡고 화면이 크게 울리지 않게).
//   flash.target 'screen'|'ball'|'victim'. 'screen' 은 flashCap 을 넘지 못한다 (F-27).
//   bands / kinds / strong / third   같은 등급 안의 단계별 덮어쓰기 (슛 5단계 · 필살 종류 · A 슛 선방 · 3타).

// 슛 5단계 (F-03). kick.band 로 고른다. perfect 는 kick_perfect 등급이 따로 있다.
// hitStop · scope 는 sim 이 읽어야 걸린다 (.work/fb2_requests.md 1번) — 그림(흔들림 · 줌 · 킥 · 섬광)은 지금도 단계별이다.
// look = 그림의 말씨 (fx/shotfx.js): ring 고리 반지름(m) · streaks 줄기 수 · after 공 잔상 수 · glow 접촉 빛 크기(m).
const SHOT_BANDS = {
  tap: { tier: 'C', hitStop: 2, scope: 'local', shakePx: 3, shakeSec: 0.12, zoom: null, kick: 0, flash: { target: 'ball', alpha: 0.8, frames: 2 }, haptic: 20, look: { ring: 0.5, streaks: 2, after: 0, glow: 0.5, color: '#FFFFFF' } },
  half: { tier: 'B', hitStop: 2, scope: 'global', shakePx: 5, shakeSec: 0.16, zoom: null, kick: 2, flash: { target: 'ball', alpha: 1.0, frames: 3 }, haptic: 28, look: { ring: 0.9, streaks: 4, after: 1, glow: 0.9, color: '#FFFFFF' } },
  full: { tier: 'B', hitStop: 4, scope: 'global', shakePx: 11, shakeSec: 0.22, zoom: [-2.2, 0.05, 0.25], kick: 3, flash: { target: 'ball', alpha: 1.0, frames: 3 }, haptic: 40, look: { ring: 1.4, streaks: 7, after: 2, glow: 1.2, color: '#FFF3C4' } },
  over: { tier: 'B', hitStop: 3, scope: 'global', shakePx: 9, shakeSec: 0.2, zoom: [-1.5, 0.05, 0.2], kick: 2, flash: { target: 'ball', alpha: 1.0, frames: 3, color: '#FF3B30' }, haptic: 35, look: { ring: 1.0, streaks: 5, after: 0, glow: 1.0, color: '#FF5A3C', scuff: true } },
};
// 필살 발동의 종류별 값 (1.3절). move = 돌파 · 수비. ultimate 는 shot 줄에 덮어쓴다. hitStop 은 sim 이 읽어야 걸린다 (요청 4번).
const SPECIAL_KINDS = {
  ultimate: { zoom: [-4.5, 0.06, 0.4], flash: { target: 'screen', alpha: 0.3, frames: 3, color: 'element' } },
  move: { tier: 'B', hitStop: 2, shakePx: 6, shakeSec: 0.2, zoom: [-1.2, 0.05, 0.25], kick: 2, flash: { target: 'screen', alpha: 0.18, frames: 2, color: 'element' } },
  save: { tier: 'A', hitStop: 3, shakePx: 9, shakeSec: 0.25, zoom: [-2, 0.05, 0.3], kick: 3, flash: { target: 'screen', alpha: 0.09, frames: 2, color: 'element' } }, // 섬광은 옅게: 1초에 하나뿐인 자리를 격돌의 결과에 남긴다
};

export const BALANCE_FEEL = {
  // ── 화면 기준 값 (F-07 · F-27) — 모두 720p 기준 px, 화면 높이에 비례 ──
  shakeRefPxPerM: 45, // 옛 m 흔들림(임팩트 · 해저드)을 px 로 바꾸는 값 (대각 시점의 목표점 px/m)
  shakeMaxPx: 26, // 겹친 흔들림의 위 끝
  // 흔들림 거리 감쇠 [이 거리(m)까지 그대로, 이 거리에서, 이 배율]. null = 감쇠 없음. 거리는 사건 자리 ↔ 카메라가 보는 점
  shakeFalloff: { C: [4, 30, 0], B: [20, 35, 0.5], A: null, S: null },
  zoomCapDeg: 6, // 겹친 줌 펀치의 합 상한 (°)
  zoomMinFrames: 10, // 줌 펀치 하나(들어감 + 나옴)의 가장 짧은 길이 (R7: FOV 변화는 10f 이상)
  fovReversals: { windowSec: 1, max: 2 }, // 이 시간 안에 FOV 방향 바뀜은 이만큼까지 (격돌 제외, R7 의 60f 창). 넘치는 줌 펀치는 반대로 걸거나 걸지 않는다
  shotZoomHoldSec: 0.75, // 내 슛의 줌 펀치가 들어간 채 머무는 시간 (공이 나는 동안 — 결과의 줌이 이어 들어간다)
  saveCap: { ticks: 150 }, // 선방(catch · parry · gk_block)의 흔들림 · 줌은 이 틱 안에 찬 슛의 값을 넘지 않는다
  quietAfterBig: 0.7, // A · S 등급 반응 뒤 이 시간(초) 동안 C 등급 흔들림을 재운다
  kickReturnSec: 0.15, // 카메라 킥이 돌아오는 시간
  kickInSec: 0.03,
  sizeFloorPx: { C: 16, B: 24, A: 48, S: 96 }, // 불꽃 · 고리 · 반짝의 화면 크기 하한
  onoHeight: { C: 0.045, B: 0.054, A: 0.074, S: 0.104 }, // 의성어 글자 높이 ÷ 화면 높이 (A ≥ 6% · S ≥ 10% 를 여유 있게 넘는다)
  onoLifeSec: 0.37, // 의성어가 떠 있는 시간 (튀어나옴 6f + 머묾 16f)
  onoLift: { up: 2.4, back: 0.9 }, // 의성어 자리: 머리 위 높이(m) · 힘이 가는 쪽의 반대로 물리는 거리(m) — 선수와 공을 가리지 않게
  shakeRollDegPerPx: 0.05, // 흔들림 1 px 에 섞는 기울임(도)
  flashCap: { alpha: 0.6, perSec: 1, reduceScale: 0.5 }, // 전체 화면 섬광 상한. reduceScale = '번쩍임 줄이기' 배율 (흰 전체 화면은 가장자리만)
  getupFlash: { alpha: 0.6, frames: 2, ring: 1.0, mashedRing: 1.3 }, // 기상: 몸 흰 깜빡 + 먼지 고리 (F-25)
  perfectLook: { afterimages: 3, ring: 2.0, streaks: 12, rays: 8, bloom: 1.6, bloomSec: 0.2 }, // 퍼펙트 슛의 그림 (F-03)
  // ── 큰 순간 (v2 — 선방 · 골대 · 골 연출 · 다시 보기 · 공중 마무리) ──
  // 골 장면 (F-11 · F-12): 골이 먼저, 그다음 넣은 선수. 길이는 match.goal (netCamTicks · celebrateTicks · replayTicks).
  goalSeq: {
    // 1부 — 골 보기: 플레이어가 보던 쪽 그대로 inTicks 에 한 번 다가가 선다 (끊지 않는다 · 넘어갔다 돌아오지 않는다)
    watch: {
      inTicks: 36, ease: 2.4, // 다가가는 틱 · 바로 떠나 부드럽게 서는 정도
      pxPerM: 82, // 선 뒤 공 자리의 1 m 가 화면 몇 px 인가 (720p 기준 — 공 지름 0.22 m ≈ 18 px)
      pitchDeg: 34, pitchLowDeg: 27, turnMaxDeg: 26, // 내려다보는 각의 위 끝 (0 = 보던 각 그대로) · 낮춘 각 · 공이 기둥 · 골키퍼에 가릴 때만 골문 앞쪽으로 도는 각의 끝
      ballBias: 0.5, lagSec: 0.16, // 보는 점: 그물 한가운데 → 공 · 공을 늦춰 따라가는 시간
      drop: 0.06, creep: 0.05, fovMax: 44, // 공을 화면 한가운데보다 아래에 둔다('골!!' 의 자리) · 선 뒤에도 천천히 다가가는 몫
    },
    clearSec: 0.25, // 골이 나면 슛의 충격 고리 · 불꽃(느린 화면을 타던 것)을 이 초 안에 걷는다 — 공이 그물에 닿을 때는 공만 남는다
    // 화면 바꾸기 — 한 번. by 'auto' = 넣은 선수가 이미 화면 안이고 카메라가 갈 길이 moveMax m 안이면 moveTicks 에 걸쳐 옮겨 가고, 아니면 dissolveTicks 동안 겹쳐 넘긴다
    change: { by: 'auto', moveMax: 9.5, moveTicks: 54, lookLead: 1.15, dissolveTicks: 22 },
    // 2부 — 넣은 선수의 정면
    celebDist: 4.6, celebHeight: 1.3, celebLookY: 1.15, celebFov: 35, celebArcDeg: 10, celebTurnMaxDeg: 50, // 거리 · 높이 · 보는 높이 · 시야각 · 도는 각 · 보던 쪽에서 돌아서는 각의 끝
    turn: { from: -14, ticks: 28 }, // 넣은 선수가 카메라를 보며 돌아서는 때 (netCam 끝 기준 틱)
    join: { count: 2, from: 22, speed: 5, hurry: 6.6, stop: 1.9, within: 34, sideDeg: 120, behindDeg: 150 }, // 달려와 합류하는 동료 (보기 전용). hurry 카메라 앞을 지나야 하는 동료의 가장 빠른 걸음 — 그래도 늦으면 오지 않는다
    walk: { from: 8, speed: 5.2, margin: 1.5, moving: 1.8, depth: 11, max: 10 }, // 축하 화면에서 걸어 나가는 상대: 떠나는 틱 · 빠르기 · 화면 가장자리에서 더 · 넣은 선수 뒤 이만큼까지 · 가장 멀리 (보기 전용)
    paper: { count: 150, size: 0.13, life: 3, fall: 1.6, back: [0.8, 7], high: [1.6, 7], wide: 6 }, // 넣은 선수 뒤로 내리는 색종이: 장 수(품질 배율) · 크기 · 초 · 떨어지는 빠르기 · 그의 뒤 몇 m · 높이 · 옆으로
    scoreTag: { from: 48, ticks: 90 }, // '동점!' · '역전!' 꼬리표: 넣은 선수에게 넘어간 뒤 몇 틱 · 떠 있는 틱
  },
  // 다시 보기 (F-12 ④ — gfx/replay.js). 창 길이는 sim 의 match.goal.replayTicks. 여기는 그 안의 편집.
  replay: {
    ringTicks: 330, // 되감아 둘 세계 틱 (5.5초)
    recordAfter: 58, // 골 단계의 이 틱까지 담는다 (그물에 박힌 뒤 몇 걸음까지)
    barsFrac: 0.08, barsInSec: 0.3, // 위아래 띠의 높이(화면 높이 비율) · 들어오는 시간
    // 골: 각도 하나로 킥부터 그물까지. lead 킥 앞(세계 틱) · flightTicks 공이 나는 동안을 화면의 몇 틱에 맞출까 (빠르기는 speedMin … speedMax) · 그물에서 freeze 틱 멈춤 · 그 뒤 afterSpeed
    // back 슈터 뒤 카메라 거리(m) → endBack 골문 앞에 설 때 · sides 옆으로 비켜 서는 거리(+ 경기장 안쪽) · heights 높이
    one: { lead: 24, leadSpeed: 0.85, flightTicks: 84, speedMin: 0.3, speedMax: 1.2, freeze: 8, afterSpeed: 0.35, afterTicks: 36, back: 5.6, sides: [2.4, -2.4, 4.2, -4.2], heights: [2.7, 3.8], ends: [1.7, -1.7, 0.2, 3.4, -3.4, 4.8, -4.8], restWeight: 4, endBack: 7.4, fov: 42, maxGap: 150, keep: 20 }, // keep 찬 뒤 이만큼(경기 틱)은 카메라가 슈터 뒤에 남는다. // sides · heights · ends 는 후보: 공이 사람에 가장 덜 가리는 자리를 고른다. restWeight 그물에 닿는 때와 멎은 공이 가리지 않는 것을 이만큼 더 친다
    // 슈퍼세이브의 다시 보기 (설정 '골과 선방'): 각도 A 슈터 뒤 → 각도 B 골키퍼 앞
    a: { before: 30, after: 10, speed: 0.6, back: 4.8, side: 1.4, height: 1.0, fov: 44, specialLead: 10, maxGap: 200 },
    b: { before: 12, speed: 0.35, freeze: 12, behind: 3.4, side: 1.2, height: 2.9, fov: 38, track: 0.6 },
    outTicks: 8, // 끝에서 띠가 걷히는 틱
    path: { width: 0.1, color: '#FFD23C' }, // 공 궤적 선
  },
  // 선방 (F-08): 글러브 불꽃의 화면 크기 하한 · 골키퍼 쪽으로 당기는 카메라 · 쳐낸 공의 꼬리
  saveLook: {
    floorPx: 48, // 글러브 불꽃 크기 하한 (720p 기준 px)
    pull: { k: 0.2, ticks: 30 }, // 카메라가 보는 점을 골키퍼 쪽으로 이만큼, 이 틱 동안
    parryStreakTicks: 20, // 쳐낸 공의 꼬리
    superColor: '#FFD23C',
  },
  // 테두리 예고 (F-09 — sim 의 edge 사건): 보는 점을 공이 골라인을 지날 자리로 이만큼, 이 틱 동안. 골 · 골대 · 빗나감에 똑같이 건다
  edge: { pull: { k: 0.15, ticks: 30 } },
  // 골대 뒤 그물 (F-09): 골문 위 · 옆으로 벗어난 공이 닿아 출렁이는 높은 그물 (sim 의 ballWall part 'upper' 자리)
  backNet: { height: 6, halfWidth: 6, back: 0.35, cols: 16, rows: 8, color: '#E9EEF5', alpha: 0.2, flash: 0.5, ripple: 0.5, damp: 3.2 }, // flash = 공이 닿은 순간 더해지는 불투명도
  // 공 꼬리의 말씨 (F-31): shot.style → 꼬리. 드리블 터치 먼지 · 질주 줄기
  styleTrail: {
    curl: { sec: 0.7, w: 0.12, c1: '#7FE0FF', c2: '#FFFFFF', helix: 0.16, turns: 3.2 },
    knuckle: { sec: 0.55, w: 0.1, c1: '#F4F6FF', c2: '#B9C4D9', wobble: 0.1, hz: 9 },
    chip: { sec: 0.9, w: 0.07, c1: '#FFF3C4', c2: '#FFFFFF' },
    low: { sec: 0.4, w: 0.1, c1: '#FFFFFF', c2: '#DCEBFF' },
  },
  touchPuff: { scale: 0.7, sprintScale: 1.0 },
  sprintStreak: { frac: 0.95, floor: 4.5, minSpeed: 7.2, everyTicks: 3, len: 0.9, width: 0.05, alpha: 0.55 }, // 질주 줄기: 제 최고 속도(공을 몰면 ×ballSprintScale)의 frac 이상 · 적어도 floor m/s 일 때 선수 뒤 두 줄 (minSpeed 는 최고 속도를 모를 때만)
  globalHitStopMax: 15,
  localHitStopOffscreenScale: 0.5,
  // 느린 화면의 들어감 · 나옴 [틱] (sim/time.js): 한 칸에 꺾이면 화면이 끊긴 것처럼 읽힌다. 없는 tag 는 바로 걸리고 바로 풀린다
  slowRamp: { heavy: [3, 6], counter: [4, 6], clash: [4, 8], defense: [6, 6], shot: [2, 6], aerial: [3, 6], save: [3, 5], edge: [3, 4], line: [2, 4], dodge: [2, 8], result: [4, 8], ability: [2, 6], gkHand: [2, 5] },
  slowmoCooldownTicks: 120, // 선택적 슬로모션(heavy)끼리의 최소 간격. 격돌·골·절묘한 회피는 항상 나온다
  victimJitter: { amp: 0.13, end: 0.05, hz: 30 }, // 멈춘 동안 맞은 쪽이 떠는 폭(m): 맞은 순간 amp → 풀릴 때 end. 때린 쪽은 떨지 않는다
  // 크기의 사다리: 작은 타격 → 큰 타격이 화면에서 다른 크기로 읽히게 흔들림 · 줌 · 글자를 여섯 단으로 가른다 (720p 기준 px)
  //   1 톡 · 헛치기 · 짧은 헤딩 3 / 0 / 글자 없음    2 서서 뺏기 · 반 슛 · 몸에 막힌 공 6–7 / −1.2 / .036    3 슬라이딩 · 센 슛 · 발리 · 잡기 10–11 / −2 / .046
  //   4 어깨치기 · 세 번째 타격 · 수비 필살기 성공 · 쳐내기 · 골대 15 / −3 / .062    5 퍼펙트 · 반격 · 필살 · 오버헤드 19–20 / −4.5 / .086    6 격돌 · 골
  wordSize: { dribble_hit: 0.044, steal_strike: 0.036, body_block: 0.036, header_shot: 0.04, slide_body: 0.046, tackle_clean: 0.046, kick_full: 0.046, heavy: 0.062, post: 0.062, kick_perfect: 0.086, counter: 0.086, special_hit: 0.08, special_release: 0.08, overhead: 0.082, shot_through: 0.074, defense_result: 0.084 }, // 글자 높이 ÷ 화면 높이. 없는 등급은 onoHeight
  // 그림에만 있는 등급 (사건의 cls 가 아니라 feel.js 가 고른다 — 정지 · 소리는 사건의 등급대로). jitterTicks = 맞은 쪽이 떠는 틱
  picture: {
    steal_strike: { tier: 'B', hitStop: 5, jitterTicks: 9, scope: 'global', shakePx: 7, shakeSec: 0.18, zoom: [-1.2, 0.04, 0.2], kick: 4, flash: { target: 'victim', alpha: 1.0, frames: 3 }, haptic: 30 },
    slide_body: { tier: 'B', hitStop: 6, jitterTicks: 7, scope: 'global', shakePx: 10, shakeSec: 0.22, zoom: [-2, 0.05, 0.22], kick: 3, flash: { target: 'victim', alpha: 1.0, frames: 3 }, haptic: 40 },
    // 돌파 필살기로 제친 상대: 그 선수만 서고 달리는 쪽은 그대로 — 작은 반응
    dribble_hit: { tier: 'B', hitStop: 4, scope: 'local', shakePx: 6, shakeSec: 0.16, zoom: [-1, 0.04, 0.2], kick: 2, flash: { target: 'victim', alpha: 0.9, frames: 3 }, haptic: 25 },
    // 수비 필살기가 통한 틱 (specialResult): 카메라가 공으로 당겨 가고(pull [몫, 틱]), 공이 있는 자리에 큰 말이 뜬다(wordSec 초)
    defense_result: { tier: 'A', hitStop: 0, scope: 'global', shakePx: 14, shakeSec: 0.32, zoom: [-3, 0.1, 0.35], zoomHold: 0.45, kick: 0, flash: null, haptic: [45, 30, 60], pull: [0.55, 54], ringHush: [0.28, 0.5], wordSec: 0.75 },
    // POLISH_SPEC 4.1: 골문 앞의 큰 순간들. 정지와 느림은 sim 이 건다 (BALANCE.drama.thud · lineSlow): 여기의 hitStop 은 맞은 쪽이 떠는 길이로만 쓰인다
    line_clear: { tier: 'A', hitStop: 6, scope: 'global', shakePx: 13, shakeSec: 0.28, zoom: [-2.5, 0.05, 0.25], kick: 3, flash: null, haptic: 40 }, // 골라인에서 걷어냄 (사건 lineClear)
    tackle_perfect: { tier: 'B', hitStop: 6, scope: 'global', shakePx: 13, shakeSec: 0.24, zoom: [-2.5, 0.05, 0.22], kick: 4, flash: { target: 'ball', alpha: 1.0, frames: 4 }, haptic: 45 }, // 사람의 선수가 낀 완벽한 태클
    trap_press: { tier: 'C', hitStop: 0, scope: 'local', shakePx: 0, shakeSec: 0, zoom: null, kick: 0, flash: { target: 'ball', alpha: 0.9, frames: 8 }, haptic: 12 }, // 등지고 돌려 받음 (trap.press)
  },
  // 맞은 뒤의 몇 걸음 (fx/wake.js): 끌린 자국 · 흙먼지 · 뺏은 공의 팀 색 줄. sec = 따라가는 초, minSpeed = 이보다 느리면 자국이 없다(m/s)
  // limb = 때리는 손 · 차는 발이 지나간 획: 골반에 견준 빠르기가 from(m/s)을 넘는 동안만 [굵기 m], len 세계 초
  // recoil = 골키퍼가 센 공을 받고 밀려나는 그림(결과는 sim 이 이미 정했다): 공의 빠르기 from–to m/s → dist m, 그리고 back 초에 제자리로
  wake: {
    slots: 4, sec: 0.9, minSpeed: 1.5, everySec: 0.05, puff: 2.2, blades: 1.8, threadW: 0.17,
    limb: { from: 5, len: 0.13, jab: 0.07, hook: 0.1, roundhouse: 0.17, counter: 0.19, shot: { tap: 0.05, half: 0.08, full: 0.13, perfect: 0.19, over: 0.13 } },
    recoil: { from: 14, to: 32, dist: [0.2, 0.65], out: 0.16, back: 0.8 },
    struggle: 0.45, // 연타 격돌: 앞선 쪽으로 골키퍼와 공이 밀리는 가장 큰 거리 (m, 그림만)
  },
  // hard = 센 슛(full) · 퍼펙트, glove = 골키퍼의 장갑에 눌린 공. 정지 동안 찌그러진 채 보이게 프레임도 저마다
  ballSquash: { kick: 0.75, bounce: 0.8, frames: 2, hard: 0.62, hardFrames: 5, glove: 0.7, gloveFrames: 5, stretchMax: 1.35, stretchSpeedRef: 34 },
  spark: { light: 0.6, medium: 1.15, heavy: 1.5, special: 2.2 }, // 타격 불꽃 크기(m)
  popupFrom: 'heavy', // 이 등급부터 붓글씨 의성어("퍽!", "쾅!")가 뜬다
  sound: { pitchJitter: 0.06, musicDuckDb: -6, musicDuckSec: 0.4, crowdReactFrom: 'heavy' },
  gamepadRumble: { weakScale: 0.6, strongScale: 1.0 },
  // ── 소리 · 관중 · 진동 · 음악 (feel-build 소리 줄기 — F-06 · F-10 · F-14 · F-28 · F-32 · F-37). 그림 줄기의 칸과 섞지 않는다 ──
  audio: {
    shotBand: { tap: 'shot_tap', half: 'shot_half', full: 'shot_full', over: 'shot_over' }, // kick.band → 슛 소리 (F-03). perfect 는 kick_perfect 등급의 소리
    passKind: { ground: 'pass_ground', firm: 'pass_firm', through: 'pass_through', lob: 'pass_lob', cross: 'pass_cross', chip: 'chip', gkThrow: 'pass_lob', headerPass: 'head' }, // kick.kind → 패스 소리 (F-14)
    speedRef: 30, // 세기(0…1) = mag, 없으면 speed ÷ 이 값. 세기는 크기가 아니라 바디 주파수(−25%까지) · 길이(+50%까지)로 간다
    massBody: 0.5, // 공 질량 배율 1 에서 벗어난 만큼 × 이 값으로 킥 바디 주파수를 옮긴다 (무거운 공 = 낮게). ±massBodyMax 까지
    massBodyMax: 0.06,
    voiceCap: { low: 24, mid: 32, high: 40, ultra: 40 }, // 동시 소리 상한 (화질 등급별). 넘치면 C → B 의 오래된 것부터 끊고 A · S 는 끊지 않는다
    stealUnder: { strike: 'hit_heavy', slide: 'hit_mid', barge: 'hit_heavy', special: 'hit_heavy' }, stealUnderDb: { strike: 0, slide: -4, barge: -4, special: -4 }, // 뺏는 소리 밑에 까는 타격음: 서서 뺏기는 몸의 타격이 약한 등급(jab)이라 슬라이딩 · 어깨치기만큼 묵직하게 채운다
    smallAfterBig: { db: -6, sec: 0.15 }, // 큰 순간(A · S) 뒤 이 시간 동안 C 등급 소리를 낮춘다
    duck: { B: [-3, 0.2], A: [-6, 0.4], S: [-12, 1.8], clash: [-8, 1.2] }, // 음악 덕킹 [dB, 초] (F-32). 경기에는 노래가 없어 타이틀의 시연에서만 들린다
    // 큰 타격 바로 앞의 숨: 필살기가 나가는 순간 · 격돌의 끝 · 퍼펙트 슛의 발이 닿기 ticks 틱 앞에서 음악과 관중이 db 만큼 꺼졌다가, 타격 뒤 hold 초에 돌아온다
    hush: { db: -9, ticks: 6, hold: 0.06 },
    swingGain: 1.9, // 헛돌아도 들리는 바람 소리 (타격보다는 작게)
    slideHiss: 0.9, // 미끄러지는 동안 잔디 쓸리는 소리의 크기
    kbSub: { from: 'B', db: 3 }, // 키보드에는 진동이 없다: 이 등급부터 50 Hz 낮은 층을 얹는다 (F-28)
    chargeDb: -20, // 슛 게이지 음 (사람). 상대 · AI 의 충전은 chargeOtherDb
    chargeOtherDb: -30,
    barDown: 0.89, // 크로스바는 골대보다 한 음 낮게
  },
  crowdFx: {
    resultTicks: 90, // 기대 뒤 이 틱 안에 결과 반응이 반드시 난다 (1.5초 — F-10 · R5)
    settleTicks: 72, // 결과 사건이 없으면 이 틱에 웅성임으로 가라앉는다
    gateSec: 0.8, // 같은 종류끼리의 최소 간격. 기대 뒤의 결과 반응은 막지 않는다
    chargeThird: 0.34, // 상대 골문 쪽 이 비율 안에서 충전을 시작하면 관중이 부푼다
    freeBall: { speed: 14, within: 14, lookSec: 1.0, margin: 3 }, // 슛 사건 없이 골문으로 날아가는 공도 기대를 부른다 (빗맞은 공 · 헤딩 경합)
    braceSec: 0.2, // 기대가 걸린 공이 이 시간 안에 골라인에 닿으면 함성 바닥이 한 번 더 부푼다 (sim 의 edge 예고와 같은 12f)
    nearMiss: { wide: 1.5, over: 0.9 }, // 골대 바깥 이 거리(m) 안으로 빗나가면 아까운 슛의 탄식, 더 멀면 짧은 "어~"
  },
  // 진동 (F-28 — gfx/fx/haptics.js). 길이(ms · 패턴)는 등급 표의 haptic 칸이 정한다. 여기는 기기별 모습:
  // pad = 등급별 두 모터의 세기(weak 가벼운 모터, strong 묵직한 모터). 터치는 아래 touch 표
  haptics: {
    pad: { C: { weak: 0.4, strong: 0 }, B: { weak: 0.6, strong: 0.5 }, A: { weak: 0.6, strong: 1 }, S: { weak: 1, strong: 1 } },
    padMs: { C: [0, 10], B: [20, 40], A: [60, 90], S: [120, 200] }, // 패드에서 등급별 길이 범위 (ms 를 이 안으로 맞춘다)
    // 터치(폰 · 태블릿): 손에 든 기기가 울리는 유일한 '타격'이다. 내 선수가 주거나 받은 접촉만, 등급마다 다른 길이(ms)로. 없는 등급 · 0 은 울리지 않는다
    // minGapMs = 두 진동 사이의 가장 짧은 틈 · 긴 무늬가 울리는 동안에는 더 큰 등급만 끼어든다. all = 내 접촉이 아니어도 울리는 등급 (격돌 · 골)
    touch: {
      light: 0, steal_light: 0, medium: 25, steal: 28, steal_strike: 28, slide_body: 35, tackle_clean: 35, heavy: 40, counter: [30, 40, 60],
      kick_pass: 0, shot_tap: 0, shot_half: 15, shot_full: 25, shot_over: 20, volley: 30, header_shot: 30, kick_perfect: [35, 20, 45], overhead: 60, shot_through: 50,
      body_block: 20, dribble_hit: 25, clash_tap: 15, gk_catch: 30, gk_parry: 30, gk_block: 30, knockdown: 30, perfect_dodge: 30, post: 35,
      special_release: 60, special_hit: 60, defense_result: [45, 30, 60], clash: [100, 50, 150], goal: 200, hazard: 40,
      line_clear: 40, tackle_perfect: 45, near_miss: 15, trap_press: 12, barge_win: 45, // POLISH_SPEC 4.1 · 4.4 (barge_win: 내 선수가 어깨로 밀어 공을 떼어 냄). 아까운 슛은 내 슛만, 걷어내기는 내 선수가 했을 때만 (feel.js)
    },
    touchAll: ['clash', 'goal'], touchGapMs: 120,
    kbBoost: 1.2, kbFrom: 'B', // 키보드 대체: 진동이 없는 기기에서 이 등급부터 줌 펀치 · 카메라 킥에 곱할 배율 (haptics.js keyboardBoost — 그림 쪽이 읽는다)
  },
  musicFx: {
    stingerDb: -8, // 스팅어 크기 (효과음 버스 위, 덕킹을 타지 않는다)
    late: { from: 60, maxDiff: 1, clapHz: 2 }, // 마지막 N초(점수 차 ≤ maxDiff): 관중의 박자 박수
    heartbeatDb: -14, // 골든골 · 마지막 10초: 심장 박동
    drumDb: -1, // 그 박동에 얹는 낮은 북 (경기에는 노래가 없다: 긴장은 북과 관중이 준다)
  },
  // ── 필살기 컷인의 그림 (F-02 의 보여 주는 쪽 — src/ui/cutin_frame.js). 정지 길이는 sim 의 special.cutin 이 정하고, 여기는 그 안에서 어떻게 보일지다 ──
  // 갈래: big(슛 · 세이브의 큰 띠) · ult(궁극기: 띠 둘 + 화면 가득 붓 제목) · clash(필살 세이브가 필살 슛을 맞는 갈라진 화면)
  //       · band(돌파 · 수비 · 되풀이 · 셋째: 좁은 그림 띠가 경기 위로 흘러 나간다) · strip(설정 '짧게': 좁은 띠, 바로 빠진다)
  cutin: {
    repeatSec: 30, // 같은 필살기를 이 시간 안에 다시 쓰면 좁은 띠(band)
    stackFull: 2, // 연달아 뜨는 큰 컷인은 이만큼까지. 그다음부터 좁은 띠
    minBig: 14, // 정지가 이 틱보다 짧으면 큰 컷인 대신 좁은 띠 (그릴 시간이 없다)
    flow: { total: 50, minTail: 14, maxTail: 40, drift: 3, out: 10 }, // 좁은 띠: 정지 + 꼬리 = total 틱. 꼬리(정지가 풀린 뒤 경기 위로 흐르는 틱)는 [minTail, maxTail]. drift = 흐르는 동안 밀리는 거리(화면 폭 %), out = 빠져나가는 틱
    handoff: { big: 8, ult: 10, clash: 6, strip: 5 }, // 정지가 풀린 뒤 띠가 장면 효과 위에서 닫히는 틱 (정지를 늘리지 않는다)
    lead: { big: 7, ult: 9, clash: 5 }, // 정지가 풀리기 이만큼 전부터 글자 · 그림이 빠지고 어둠이 걷힌다 (ref 길이 기준)
    ref: { big: 42, ult: 84, clash: 30 }, // 들어오는 박자의 기준 길이(틱). 정지가 이보다 짧으면 박자를 그만큼 줄인다
    kMin: 0.5, // 박자를 줄이는 아래 끝
    beat: { big: 11, ult: 19, clash: 7, band: 6.5 }, // 이름이 찍히는 틱(ref 길이 기준, 좁은 띠는 그대로): 띠가 떨리고 소리의 '쾅'이 여기에 온다 (data/cutin_rule.js)
    flash: { big: 0.32, ult: 0.55, clash: 0.5 }, // 뜨는 순간의 전체 화면 섬광 (fx.screenFlash 를 지난다: flashCap · 초당 횟수 · '번쩍임 줄이기')
    dim: { big: 0.52, ult: 0.8, clash: 0.62, band: 0, strip: 0 }, // 옻칠 어둠의 세기
    tilt: { big: -7, ult: -8, clash: -6, band: -3.5, strip: -3 }, // 띠의 기울기(도, 오른쪽이 올라간다)
    shakePx: { big: 5, ult: 10, clash: 9, band: 2 }, // 이름이 찍히는 순간 띠의 떨림 (720p 기준 px)
    quoteMin: 30, // 정지가 이 틱 이상일 때만 대사 자막을 띄운다
  },
  // 퍼펙트 슛이 몸을 뚫고 나간 순간 (사건 shotThrough). 정지는 sim 이 body_block 줄로 건다(4틱, 공과 맞은 선수만) — 여기는 그림 · 소리 · 진동뿐이다.
  // 줌은 없다: 슛의 줌이 아직 공을 타고 있다. 넣은 쪽이 사람 팀이면 글자 하나('뚫었다!')
  shotThrough: { tier: 'A', hitStop: 4, scope: 'local', shake: 0.28, shakePx: 16, shakeSec: 0.28, zoom: null, kick: 6, flash: { target: 'victim', alpha: 1.0, frames: 4 }, slowmo: null, sound: 'shot_through', haptic: 55 },
  // 터치: 오른쪽 아래 단추 자리에 공 · 내 선수 · 크로스를 받을 선수가 들어가면 추적 카메라가 보는 점을 옮겨 비켜 준다.
  // pad = 단추 묶음의 둘레에 더하는 여유(화면의 몫), max = 보는 점을 옮기는 가장 먼 거리(m), mate = 고른 동료가 단추 밑일 때 옮기는 가장 먼 거리(m), range = 공에서 이보다 먼 내 선수는 치지 않는다(m)
  // farX · farZ = 크로스를 올리기 전에 비워 둘 먼 쪽 골대 앞자리 (골라인에서 · 가운데에서, m)
  touchCorner: { padX: 0.02, padY: 0.03, max: 5.5, mate: 3, range: 18, bodyY: 0.9, farX: 1.8, farZ: 3.8 },
  // 알림 · 칭찬 · 해설 · 긴장 · 결과 화면 (F-16–F-19 · F-38) 숫자는 경기 쪽 파일 balance_hud.js 에 있다 (타이틀 예산)
  classes: {
    light: { tier: 'C', hitStop: 3, scope: 'local', shake: 0.06, shakePx: 3, shakeSec: 0.12, zoom: null, kick: 0, flash: { target: 'victim', alpha: 0.9, frames: 2 }, slowmo: null, sound: 'hit_light', haptic: 15 },
    medium: { tier: 'C', hitStop: 5, scope: 'local', shake: 0.12, shakePx: 6, shakeSec: 0.18, zoom: null, kick: 2, flash: { target: 'victim', alpha: 1.0, frames: 3 }, slowmo: null, sound: 'hit_mid', haptic: 25 },
    heavy: { tier: 'B', hitStop: 8, scope: 'global', third: { hitStop: 9, slow: { scale: 0.4, ticks: 16 } }, shake: 0.25, shakePx: 15, shakeSec: 0.3, zoom: [-3, 0.05, 0.25], kick: 7, flash: { target: 'screen', alpha: 0.08, frames: 3 }, slowmo: { scale: 0.4, ticks: 10, onlyIfCarrier: true }, sound: 'hit_heavy', haptic: 45 },
    counter: { tier: 'A', hitStop: 10, scope: 'global', shake: 0.3, shakePx: 20, shakeSec: 0.36, zoom: [-5, 0.06, 0.3], kick: 5, flash: { target: 'screen', alpha: 0.2, frames: 4 }, slowmo: { scale: 0.3, ticks: 18 }, sound: 'hit_counter', haptic: [30, 40, 60] },
    kick_pass: { tier: 'C', hitStop: 1, scope: 'local', shake: 0.0, shakePx: 0, shakeSec: 0.0, zoom: null, kick: 0, flash: null, slowmo: null, sound: 'kick_soft', haptic: 8 },
    kick_shot: { tier: 'B', hitStop: [2, 5], scope: 'local', shake: [0.05, 0.2], shakePx: [3, 11], shakeSec: 0.2, zoom: null, kick: 0, flash: { target: 'ball', alpha: 1.0, frames: 3 }, slowmo: null, bands: SHOT_BANDS, sound: 'kick_hard', haptic: [20, 40] }, // 충전 0→1 에 선형
    kick_perfect: { tier: 'A', hitStop: 5, scope: 'global', shake: 0.24, shakePx: 20, shakeSec: 0.34, zoom: [-4.5, 0.06, 0.3], kick: 5, flash: { target: 'screen', alpha: 0.15, frames: 3, color: '#FFE9A8' }, rim: { color: '#FFD23C', alpha: 0.9, frames: 6 }, slowmo: null, sound: 'kick_perfect', haptic: 50 },
    volley: { tier: 'B', hitStop: 4, scope: 'global', shake: 0.18, shakePx: 10, shakeSec: 0.22, zoom: [-3, 0.05, 0.25], kick: 3, flash: { target: 'ball', alpha: 1.0, frames: 3 }, slowmo: null, sound: 'kick_volley', haptic: 40 },
    header: { tier: 'C', hitStop: 3, scope: 'local', shake: 0.12, shakePx: 3, shakeSec: 0.12, zoom: null, kick: 0, flash: { target: 'ball', alpha: 1.0, frames: 2 }, slowmo: null, sound: 'head', haptic: 30 },
    trap: { tier: 'C', hitStop: 0, scope: 'local', shake: 0.0, shakePx: 0, shakeSec: 0.0, zoom: null, kick: 0, flash: null, slowmo: null, sound: 'trap', haptic: 6 },
    steal: { tier: 'B', hitStop: 4, scope: 'global', shake: 0.1, shakePx: 5, shakeSec: 0.15, zoom: [-1.2, 0.05, 0.2], kick: 0, flash: { target: 'ball', alpha: 1.0, frames: 3 }, slowmo: null, sound: 'steal', haptic: 28 },
    body_block: { tier: 'B', hitStop: 4, scope: 'local', shake: 0.14, shakePx: 7, shakeSec: 0.18, zoom: [-1, 0.05, 0.2], kick: 2, flash: { target: 'victim', alpha: 0.8, frames: 2 }, slowmo: null, sound: 'block_thud', haptic: 30 },
    post: { tier: 'A', hitStop: 6, scope: 'global', shake: 0.2, shakePx: 14, shakeSec: 0.32, zoom: [-3, 0.05, 0.25], kick: 3, flash: { target: 'screen', alpha: 0.08, frames: 2 }, slowmo: { scale: 0.35, ticks: 18 }, sound: 'post_clang', haptic: 35 },
    fence: { tier: 'C', hitStop: 0, scope: 'local', shake: 0.03, shakePx: 2, shakeSec: 0.1, zoom: null, kick: 0, flash: null, slowmo: null, sound: 'fence', haptic: 0 },
    bounce: { tier: 'C', hitStop: 0, scope: 'local', shake: 0.0, shakePx: 0, shakeSec: 0.0, zoom: null, kick: 0, flash: null, slowmo: null, sound: 'bounce', haptic: 0 },
    gk_catch: { tier: 'B', hitStop: 5, scope: 'global', strong: { hitStop: 7, shakePx: 12, zoom: -3 }, soft: { speed: [15, 21], shakePx: 3, zoom: 0, kick: 0, flashAlpha: 0.8 }, shake: 0.1, shakePx: 8, shakeSec: 0.18, zoom: [-2, 0.05, 0.2], kick: 2, flash: { target: 'victim', alpha: 1.0, frames: 2 }, slowmo: null, sound: 'catch_thump', haptic: 20 },
    gk_parry: { tier: 'B', hitStop: 6, scope: 'global', strong: { hitStop: 8, shakePx: 14, zoom: -3.5 }, shake: 0.18, shakePx: 13, shakeSec: 0.26, zoom: [-2.5, 0.05, 0.25], kick: 3, flash: { target: 'ball', alpha: 1.0, frames: 3 }, slowmo: null, sound: 'parry_slap', haptic: 35 },
    knockdown: { tier: 'C', hitStop: 2, scope: 'local', shake: 0.08, shakePx: 4, shakeSec: 0.15, zoom: null, kick: 0, flash: null, slowmo: null, sound: 'body_fall', haptic: 15 },
    perfect_dodge: { tier: 'A', hitStop: 0, scope: 'local', shake: 0.0, shakePx: 0, shakeSec: 0.0, zoom: null, kick: 0, flash: { target: 'screen', alpha: 0.15, frames: 4, color: '#6FD6FF' }, slowmo: { scale: 0.3, ticks: 30 }, sound: 'whoosh_time', haptic: 30 },
    special_release: { tier: 'A', hitStop: 8, scope: 'global', kinds: SPECIAL_KINDS, shake: 0.4, shakePx: 20, shakeSec: 0.4, zoom: [-4, 0.06, 0.35], kick: 4, flash: { target: 'screen', alpha: 0.1, frames: 2, color: 'element' }, slowmo: null, sound: 'sp_launch', haptic: 80 },
    special_hit: { tier: 'A', hitStop: 6, scope: 'global', shake: 0.3, shakePx: 17, shakeSec: 0.32, zoom: [-3.5, 0.05, 0.25], kick: 4, flash: { target: 'victim', alpha: 1.0, frames: 4, color: 'element' }, slowmo: null, sound: 'sp_hit', haptic: 50 },
    clash: { tier: 'S', hitStop: 15, scope: 'global', shake: 0.5, shakePx: 24, shakeSec: 0.6, zoom: [-6, 0.08, 0.4], kick: 6, flash: { target: 'screen', alpha: 0.3, frames: 2 }, slowmo: { scale: 0.25, ticks: 20 }, sound: 'clash', haptic: [100, 50, 150] },
    goal: { tier: 'S', hitStop: 10, scope: 'global', shake: 0.35, shakePx: 16, shakeSec: 0.5, zoom: [-5, 0.08, 0.6], zoomHold: 1.43, kick: 0, flash: { target: 'screen', alpha: 0.3, frames: 6, color: 'team' }, slowmo: { scale: 0.25, ticks: 30 }, sound: 'goal_net', haptic: 200 },
    hazard: { tier: 'B', hitStop: 4, scope: 'local', shake: 0.3, shakePx: 14, shakeSec: 0.4, zoom: null, kick: 0, flash: { target: 'victim', alpha: 0.8, frames: 3 }, slowmo: null, sound: 'hazard', haptic: 40 },
    // 0단계 C 사건 계약: 새 등급 7개. 값은 지금 대신 쓰는 등급을 그대로 옮겼다(sim 타이밍은 옛 등급 그대로 — feel-build 가 FEEL 1.2절 값으로 바꾼다).
    kick_clear: { tier: 'C', hitStop: 2, scope: 'local', shake: 0.05, shakePx: 2, shakeSec: 0.1, zoom: null, kick: 0, flash: null, slowmo: null, sound: 'kick_clear', haptic: 15 }, // FEEL 1.3: 클리어 · 펀트 (시간은 sim 이 아직 kick_shot 으로 건다)
    overhead: { tier: 'A', hitStop: 8, scope: 'global', shake: 0.24, shakePx: 19, shakeSec: 0.32, zoom: [-4, 0.06, 0.3], kick: 4, flash: { target: 'screen', alpha: 0.12, frames: 3 }, slowmo: { scale: 0.35, ticks: 18 }, sound: 'kick_overhead', haptic: 60 },
    header_shot: { tier: 'B', hitStop: 4, scope: 'global', shake: 0.14, shakePx: 9, shakeSec: 0.2, zoom: [-2, 0.05, 0.2], kick: 3, flash: { target: 'ball', alpha: 1.0, frames: 3 }, slowmo: null, sound: 'head_shot', haptic: 35 },
    steal_light: { tier: 'C', hitStop: 2, scope: 'local', shake: 0.04, shakePx: 2, shakeSec: 0.1, zoom: null, kick: 0, flash: { target: 'ball', alpha: 0.8, frames: 2 }, slowmo: null, sound: 'steal_light', haptic: 15 }, // 가로채기 · 발 뻗기
    tackle_clean: { tier: 'B', hitStop: 5, scope: 'global', shake: 0.2, shakePx: 10, shakeSec: 0.2, zoom: [-2, 0.05, 0.2], kick: 3, flash: { target: 'ball', alpha: 1.0, frames: 3 }, slowmo: null, sound: 'tackle_clean', haptic: 40 }, // 공만 따낸 슬라이딩
    gk_block: { tier: 'B', hitStop: 5, scope: 'global', shake: 0.14, shakePx: 8, shakeSec: 0.2, zoom: [-2, 0.05, 0.2], kick: 2, flash: null, slowmo: null, sound: 'gk_block', haptic: 35 },
    near_miss: { tier: 'A', hitStop: 0, scope: 'local', shake: 0.0, shakePx: 0, shakeSec: 0.0, zoom: [-1.5, 0.1, 0.4], kick: 0, flash: null, slowmo: null, sound: 'near_whoosh', haptic: 15, hapTier: 'C' }, // 진동은 내 슛만 (nearMiss.mine — feel.js)
  },
};
