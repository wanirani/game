// 이동 손맛 데이터 (owner: FEEL-MOVE) — feel.md §3, §9 WP1 · MASTER_PLAN §1.4, §1.9
// 걷기·달리기·질주 표, 영웅별 걸음 성격, 스테이지 지면, 대시 연출, 미끄러짐·방향 전환·착지 수치.
// 순수 데이터: 아무것도 import 하지 않는다 (render/hero_gait.js 와 game/feel_move.js 가 함께 읽는다).
//
// 걸음 위상 p.gaitPh (라디안): 한 걸음 = π. 발이 땅에 닿는 순간 = GAIT.contactPh + kπ.
//   render/hero.js 의 poseRun(달리기 자세)은 가까운 발이 ph ≈ π/2 − 0.45 에서 땅에 닿는다.
//   걷기·질주 자세(hero_gait.js)도 같은 위상 규약을 쓰고, 발소리 이벤트는 그 접지 순간에 가장 가까운 스텝에서 울린다
//   (feel M5 판정: x = (gaitPh − GAIT.contactPh) mod π 일 때 min(x, π − x) < 0.2 — 60Hz 한 스텝의 위상이 달리기 0.22 rad 라
//    '접지 직후' 로만 재면 0.2 를 넘는 스텝이 생긴다; 가장 가까운 스텝이면 오차 ≤ 0.14 rad).

/**
 * 몸놀림의 빠르기 (MOVE 2026-12, feel §3.8). 2026-09 의 수치에서 '같은 길을 k 배 빠르게' 지나가게 한다:
 *  걸어 다닐 때(탈것 제외) 세로 속도 k 배 · 중력 k² 배 · 최고 낙하 k 배 → 꼭짓점 높이는 그대로, 떠 있는 시간은 1/k.
 *  달리기 속도(data/characters.js speed)와 공중 가속(GAIT.air)도 같은 k · k² 배 → 달려 뛰는 거리도 그대로 (발판·계단·턱은 그 거리로 지었다).
 * p.vy 의 단위는 예전 그대로다 (점프 790, 포고 560, 스킬 도약 -1050 …): player.physics 가 moveBody 앞뒤에서만 바꾼다. 그래서 스킬·기믹·탈것의 수치는 고치지 않았다.
 */
export const PACE = { k: 1.125 };

/**
 * 입력 지키기 (MOVE 2026-12, feel §3.9). buf 초 먼저 누른 것은 지켰다가 할 수 있는 첫 틱에 한다. 동작·피격 경직 중에 누른 것은 그 동작이 놓아줄 때까지.
 *  chargeHold: 공격을 이만큼 넘게 누르고 있으면 '모으기' — 동작 끝에 한 번 더 휘두르지 않는다
 */
export const PRESS = { buf: 0.16, chargeHold: 0.28 };

/**
 * 걸음새 (feel §3.1, §3.3.2). mul = 기본 속도 B 배율. 그림(render/hero_gait.js locomote)의 값 — 길이는 자세 단위(다리 39.8), 각은 rad:
 *  duty 한 걸음 중 땅에 닿아 있는 거리의 비(1 보다 작으면 두 발이 뜬다, 1 보다 크면 두 발이 함께 닿는다) · Smax 디딤 길이 상한 · ahead 엉덩이 앞에 닿는 몫
 *  H 엉덩이 관절의 평균 높이 · bob 상하(±) · Hp 가장 낮은 때(fly: 디딤의 비율, 아니면 걸음의 비율) · rise 느릴 때 더 서는 양
 *  t0 닿을 때 발끝(−면 뒤꿈치부터) · flat/heelUp 발바닥이 다 닿는/뒤꿈치가 뜨는 때 · tEnd 밀 때 뒤꿈치 · push 밀 때 펴는 다리 길이
 *  clear 휘두르는 발이 바닥에서 뜨는 최소 높이 · W 휘두름 매듭 · TH 허벅지(앞 +) · KN 무릎 굽힘 · FT 정강이에 대한 발끝
 *  lean 기울기 · twist 어깨·엉덩이 비틀기 · arm 팔 흔들기, armUp 팔 중심(앞으로), reach 팔 뻗음(0.7 = 팔꿈치 90°)
 * 보폭은 여기 없다: 한 걸음 = 속도 ÷ 박자(CADENCE) 이므로 속도를 바꿔도 발이 미끄러지지 않는다.
 */
export const GAIT = {
  contactPh: Math.PI / 2 - 0.45,   // 접지 위상 (render/hero_gait.js 와 같은 규약)
  walkMax: 0.55,                   // 아날로그 기울기가 이보다 작으면 걷기 (키보드는 늘 ±1 → 걷기 없음)
  moveMin: 30,                     // 이 속도(px/s) 이하면 멈춰 선 것으로 본다 (예전 'run' 판정과 같다)
  walk: { mul: 0.5, accel: 2800, decel: 3200,
    duty: 1.2, clear: 1.5, Smax: 36, ahead: 0.38, H: 41.3, bob: 0.75, Hp: 0.1, fly: false, rise: 0.4, t0: -0.24, flat: 0.18, heelUp: 0.5, tEnd: 0.55, push: 0.993,
    W: [0, 0.22, 0.45, 0.7, 0.88, 1], TH: [-0.12, 0.18, 0.42, 0.42], KN: [0.75, 1.1, 0.55, 0.15], FT: [0.3, 0.12, 0, -0.08],
    lean: 0.05, leanBob: 0.01, hd: -0.02, twist: 0.8, arm: 0.42, armUp: 0.12, reach: 0.86, reachBob: 0.03 },
  run: { mul: 1, accel: 5000, accelB: 16, decel: 4500,   // accelB: 가속 ≥ B × 이 값 → 1/16 초(4틱)에 최고 속도
    duty: 0.7, clear: 1.6, Smax: 33, ahead: 0.3, H: 40.6, bob: 1.5, Hp: 0.3, fly: true, rise: 1.2, t0: -0.1, flat: 0.12, heelUp: 0.35, tEnd: 0.6, push: 0.985,
    W: [0, 0.2, 0.42, 0.68, 0.88, 1], TH: [-0.25, 0.2, 0.85, 0.68], KN: [1.35, 1.95, 1.55, 0.75], FT: [0.45, 0.35, 0.05, -0.12],
    lean: 0.17, leanBob: 0.025, hd: -0.05, twist: 1.3, arm: 0.8, armUp: 0.5, reach: 0.66, reachBob: 0.07 },
  sprint: { mul: 1.32, accel: 3300, decel: 4500,
    duty: 0.66, clear: 1.6, Smax: 35, ahead: 0.27, H: 40.3, bob: 1.7, Hp: 0.3, fly: true, rise: 1.2, t0: -0.04, flat: 0.1, heelUp: 0.3, tEnd: 0.65, push: 0.988,
    W: [0, 0.2, 0.42, 0.68, 0.88, 1], TH: [-0.25, 0.3, 1.0, 0.78], KN: [1.5, 2.15, 1.65, 0.75], FT: [0.5, 0.4, 0.08, -0.08],
    lean: 0.22, leanBob: 0.025, hd: -0.12, twist: 1.6, arm: 1.0, armUp: 0.6, reach: 0.64, reachBob: 0.07,
    ninja: { a1: 2.45, a2: 2.7, r: 0.94, lean: 0.06 } },   // 리아·아젤 '닌자 질주' (두 팔을 뒤로)
  air: { accel: 2784, decel: 1139 },   // 2200 · 900 의 k² 배 (PACE)
};

/** 걸음 박자 (걸음/초), r = |vx| / B 에 대해 구간 선형 (feel §3.3.1) */
export const CADENCE = { r: [0, 0.5, 1.0, 1.32], steps: [2.0, 3.3, 4.6, 5.1] };

/**
 * 영웅별 걸음 성격 (feel §3.3.2 표). cad 박자 · A 보폭 · bob 상하 · lean 기울기 · vol 발소리 · dust 먼지 · arm 팔 흔들기
 * sprintK 질주 배율 (feel §3.1) · skidDecel 미끄러짐 감속 (feel §3.2 은 1800, 브란 1500, 리아 2200 — 느린 세라·브란은
 *   60Hz 적분에서 미끄러짐이 M4 범위(달리기 17–26px, 질주 30–44px) 아래로 떨어져 1600·1300 으로 낮췄다) · ninja 닌자 질주 자세 · sprintKick 질주 발걸음 화면 반동 ·
 *   (MOVE 2026-12: 달리기가 1.125배 빨라져 모두 1.27배 — 미끄러지는 거리는 그대로, 멈추는 시간은 짧게)
 * knee 무릎 드는 정도 · low 낮게 달리는 양 · twist 어깨 비틀기 (모두 없으면 1·0·1) · sprintGravel 질주 발걸음 자갈 · sprintMist 질주 두 걸음마다 붉은 안개 · airFx 공중 점프 장식 · dashCol 대시 잔상 첫 색(없으면 필살기 색)
 */
export const PERSONALITY = {
  kael:   { cad: 1.0,  A: 1.0,  bob: 1.0, lean: 1.0, vol: 1.0, dust: 1.0, arm: 1.0, sprintK: 1.32, skidDecel: 2280, airFx: 'holy' },
  sera:   { cad: 1.08, A: 0.85, bob: 0.9, lean: 0.8, vol: 0.8, dust: 0.8, arm: 1.0, sprintK: 1.32, skidDecel: 2030, airFx: 'feather_w', knee: 0.9, twist: 0.7 },
  victor: { cad: 1.0,  A: 1.0,  bob: 1.0, lean: 0.9, vol: 1.0, dust: 1.0, arm: 0.8, sprintK: 1.32, skidDecel: 2280, airFx: 'smoke' },
  bran:   { cad: 0.9,  A: 1.1,  bob: 1.3, lean: 1.0, vol: 1.4, dust: 1.5, arm: 1.0, sprintK: 1.25, skidDecel: 1650, airFx: null, sprintKick: 0.8, sprintGravel: 1 },
  lia:    { cad: 1.1,  A: 1.0,  bob: 0.8, lean: 1.1, vol: 0.7, dust: 0.7, arm: 1.0, sprintK: 1.38, skidDecel: 2790, airFx: 'feather', ninja: true, low: 0.8 },
  azel:   { cad: 1.0,  A: 1.0,  bob: 0.6, lean: 1.0, vol: 0.8, dust: 0.5, arm: 1.0, sprintK: 1.32, skidDecel: 2280, airFx: 'bats', ninja: true, sprintMist: true },
  isolde: { cad: 0.97, A: 1.06, bob: 0.9, lean: 1.0, vol: 1.15, dust: 1.0, arm: 0.85, sprintK: 1.3, skidDecel: 2150, airFx: 'feather_w' },   // 판금 기사: 보폭 크고 발소리 무겁게, 공중 점프엔 날개 투구의 흰 깃
  _default: { cad: 1.0, A: 1.0, bob: 1.0, lean: 1.0, vol: 1.0, dust: 1.0, arm: 1.0, sprintK: 1.32, skidDecel: 2280, airFx: null },
};

/**
 * 스테이지별 지면 → 발소리 'step_<지면>' (feel §3.4, MASTER_PLAN §1.9). 모르는 스테이지는 'stone'.
 * { liquid: 'water', dry: 'stone' } = 플레이어가 액체 속이거나 방에 액체 칸이 있으면 water, 아니면 dry.
 * 방(room.surface)이나 스테이지(stage.surface)에 surface 가 있으면 그것이 먼저다.
 */
export const SURFACE = {
  s01: 'dirt', s02: 'dirt', s03: 'stone', s04: 'stone', s05: 'bone', s06: 'wood', s07: 'metal',
  s08: { liquid: 'water', dry: 'stone' },
  s09: 'metal', s10: 'snow', s11: 'stone', s12: 'stone', s13: 'flesh',
  // Part 2 (다른 세계)
  s14: 'metal',   // 거울 궁전: 유리 바닥 (금속성 울림)
  s15: 'metal',   // 대장간 지옥
  s16: { liquid: 'water', dry: 'stone' },
  s17: 'stone', s18: 'flesh', s19: 'dirt', s20: 'stone',
  s21: 'stone',   // 외전: 하늘 정원의 둥지 (s17 과 같은 하늘 대리석)
  s22: 'dirt',    // 외전: 이름 없는 언덕 (s02 와 같은 묘지 흙)
  s23: 'snow',    // 외전: 늑대 고개 (s10 과 같은 눈·얼음)
  s24: 'stone',   // 외전: 장미 수녀원 (s11 과 같은 예배당 대리석)
  s25: 'dirt',    // 외전: 불탄 목장 (s01 과 같은 마을 흙)
  s26: 'metal',    // 외전: 지하 공방 (s07 연구소와 같은 금속 바닥)
  s27: { liquid: 'water', dry: 'stone' },   // 외전 Ⅱ: 잠긴 수문 (s08 수로와 같은 물·돌)
  hub: 'dirt', town: 'dirt',   // 마을 허브 (HubScene 의 TOWN_STAGE.id 는 'town')
  _default: 'stone',
};
export const SURFACES = ['stone', 'dirt', 'wood', 'metal', 'snow', 'water', 'bone', 'flesh'];

/** 걸음새별 발소리·먼지 (feel §3.4) */
export const STEP = {
  walk:   { vol: 0.12, pitch: 0.06, dust: 0, dustP: 0 },
  run:    { vol: 0.18, pitch: 0.08, dust: 1, dustP: 0.4 },
  sprint: { vol: 0.24, pitch: 0.08, dust: 2, dustP: 1, pebble: 1, water: 4 },
  dustOpts: { size: 5, speed: 30 },
  pebble: { size: 2, color: '#7a7068' },
};

/** 질주 (feel §3.1, §3.5, §3.7; MASTER_PLAN §1.4) */
export const SPRINT = {
  tapWindow: 0.24,       // 첫 누름을 뗀 뒤 이 시간 안에 같은 방향을 다시 누르면 질주
  tapMax: 0.3,           // 첫 누름이 이보다 길면 '톡' 이 아니다 (달리다 잠깐 뗐다 다시 누른 것은 질주가 아님)
  landGrace: 0.2,        // 공중에서 두 번 톡 → 이 시간 안에 착지하면 질주로 시작
  chainWindow: 0.1,      // 지상 대시가 끝나고 이 시간 안에 같은 방향을 누르고 있으면 질주 (대시 연계)
  autoAfter: 0.2,        // 설정 '자동 달리기'(autoSprint) 켬: 이만큼 계속 달리면 질주
  holdAfter: 0.4,        // 설정과 상관없이 이만큼 계속 달리면 질주 (MOVE 2026-12, 소유자: 속도감이 없다). AUTO 의 이동은 빼고.
                         //   이렇게 저절로 시작한 질주의 공격은 질주 공격이 아니라 보통 콤보다 (총잡이가 적에게 미끄러져 들어가지 않게)
  touchHint: true,       // 터치 스틱 바깥 고리(input.sprintHint) → 질주
  rampAccel: 3300,       // B 에서 k·B 로 올라가는 가속
  decayT: 0.35,          // 질주가 끝난 속도가 B 로 줄어드는 시간 (공중에서 놓았다가 다시 누르고 착지)
  arenaMinTiles: 16,     // 이보다 좁은 보스 경기장에서는 질주 없음
  cmdWindow: 0.25,       // →→ 뒤 이 시간 안의 공격만 수룡참(→→+공격) 후보, 그 뒤는 늘 질주 공격 (MASTER_PLAN §1.4)
  lean: 0.1,             // 질주 중 기울기 덧셈 (applyFeelOverlay; 자세표의 0.36 위에 — 달리기와 확실히 달라 보이게)
  airLean: 0.06,         // 공중 질주는 조금 더
  // 카메라 (feel §3.7): 질주 룩어헤드 추가, 0.8초 뒤 줌 0.96, 끝나면 1.0 으로
  lookBoost: 50, zoom: 0.96, zoomAfter: 0.8,   // 0.4 → 0.8: 저절로 질주하게 되어 짧은 달리기마다 화면이 들고나지 않게
  // 화면 가장자리 속도선 (feel §3.5): 0.4초 이상 질주 → 0.1초마다 2줄, 알파 0.22, low 품질에선 끔
  edgeAfter: 0.4, edgeEvery: 0.1, edgeN: 2, edgeAlpha: 0.22,
};

/** 미끄러짐 · 방향 전환 · 달리기 시작 (feel §3.2) */
export const SKID = {
  runMin: 0.9,           // 달리기에서 방향을 놓을 때 |vx| ≥ 0.9·B 면 미끄러짐
  minHold: 0.2,          // 이보다 짧게 누른 '톡' 을 놓을 때는 미끄러지지 않는다 (두 번 톡 질주 사이에 끼익 소리가 나지 않게)
  runT: 0.16, sprintT: 0.22,
  decel: 1800,           // 영웅별 값은 PERSONALITY.skidDecel
  edgeProbe: 6,          // 가장자리 보호: 앞쪽 6px 아래에 발판이 없으면 멈춤
  puffEvery: 0.03,       // 앞발 먼지 간격
  sparkSurfaces: ['metal', 'stone'],
  pivotMin: 0.7,         // 반대 방향 입력 시 |vx| ≥ 0.7·B 면 방향 전환 동작
  pivotT: 0.08, pivotAccel: 5000, pivotB: 33,   // 돌아서기 가속 = B × pivotB (≥ pivotAccel) → 달리기에서 돌아서는 데 잃는 시간 ≤ 0.08초
  pivotDust: 6,
  runStartT: 0.08, runStartDust: 3, runStartVol: 0.12,
  rollSkidT: 0.1,        // 빅터 구르기 끝의 짧은 미끄러짐 (모습만; 대시 거리는 그대로)
};

/** 착지 (feel §3.2, §3.6) */
export const LAND = {
  heavyVy: 900, heavyFall: 192,      // 이 속도 이상 또는 최고점에서 4칸 넘게 떨어지면 무거운 착지
  heavyT: 0.18, normalT: 0.12,
  heavyInPlace: 0.5,                 // |vx| 가 이보다 빠르게(B 배율) 달리며 방향을 누른 채 착지하면 다리는 계속 달린다 (소리·충격만)
  ring: { w: 90, h: 14, color: '#d8c8b0' }, gravel: 8, kick: 5, rumble: [0.4, 0.2, 100],
  takeoffRing: { r0: 8, r1: 34, color: 'rgba(216,200,176,0.7)' },
  momentum: 0.35,                    // 착지 뒤 질주 속도가 B 로 줄어드는 시간
};

/** 찌그러짐·늘어남 스프링과 충격값 (feel §3.6), 가속 기울기 (§3.3.2) */
export const SQUASH = {
  omega: 30, zeta: 0.35,
  takeoff: 1.14, airJump: 1.10, wall: 1.08, land: 0.84, heavy: 0.72,
  fallStretch: 0.06, fallRef: 980,
  wallLean: 0.3, leanDecay: 6,
  accLeanDiv: 9000, accLeanMin: -0.12, accLeanMax: 0.2, accLeanTau: 0.08,
};

/**
 * 대시의 속도 곡선 (feel §3.8): 대시 속도 × (k0 → k1, 남은 시간에 비례해 줄어듦). 누른 틱에 바로 튀어 나간다.
 *  exit: 끝날 때 남는 속도 비율 (방향을 누르고 있으면 달리기 속도까지는 깎지 않는다)
 */
export const DASH = { k0: 1.38, k1: 0.88, exit: 0.5 };

/**
 * 대시 공격은 여는 한 수다 (FIX4 2026-12, feel §3.9). 시작한 뒤 again 초 동안은 다시 나오지 않는다: 그 사이 대시·질주 중에 누른 공격은 대시를 끊고
 * 바로 콤보의 다음 타로 나간다 (대시 공격 = 콤보의 1타 → 다음은 2타). 왜: 대시와 공격을 함께 연타하면 거의 대시 공격만 나와 빅터는 손해, 리아는 이득이었다.
 */
export const DASH_ATK = { again: 0.7, fresh: 2 };   // fresh: 앞의 대시 공격이 시작되고 이 초가 지나야 다시 온 힘 (그 전에는 movesets.js 의 mvRe)

/**
 * 스쳐 지난 적에게 돌아서기 (FIX4-MASH2 2026-12, feel §3.9). 대시 중이나 끝난 뒤 win 초 안에 '방향을 누르지 않고' 누른 공격: 앞에 닿는 적이 없으면 방금 지나친 적 쪽으로 친다.
 *  gun: 총·마법이 '앞에 적이 있다' 고 보는 거리 · slack: 대시를 시작한 자리에서 이만큼 뒤까지도 '지나친' 적 (그 사이 적도 걷는다). 누른 방향이 늘 먼저다.
 */
export const DASH_TURN = { win: 0.35, gun: 480, slack: 20 };

/**
 * 따라붙는 걸음 (feel §3.9). 콤보로 맞힌 적이 밀려나 다음 타가 gap px 안에서 모자라면 그 타의 내딛는 걸음이 늘어난다 (max px 까지, 그 무기의 대시 공격이 내딛는 빠르기로).
 *  mem: 맞힌 지 이 초 안 · bite: 판정이 몸에 이만큼 들어가게 · pushed: 맞힌 때보다 이만큼 멀어졌을 때만. 땅 위에서 휘두르는 타만 (총·마법 탄은 아니다). 낭떠러지·벽·반대로 누른 방향 앞에서는 걷지 않는다.
 */
export const STEP_IN = { gap: 60, max: 50, mem: 0.6, bite: 8, pushed: 4 };

/**
 * 대시 연출 (feel §3.5). type: dash(카엘·브란·리아) · blink(세라) · roll(빅터) · mist(아젤)
 * ghostEvery 잔상 간격, ghosts 'trail' | 'ends'(시작·끝 두 장) | 0, lineEvery 속도선 간격, lines 한 번에 몇 줄
 */
export const DASH_FX = {
  // 잔상 상한: feel §3.5 최대 6 · §8 drawHero 예산(영웅 포함 high 10 / medium 6 / low 3) 안에 들도록 low 2
  ghostEvery: 0.035, ghostLife: 0.2, ghostCap: { high: 6, medium: 5, low: 2 },
  lineLen: [60, 140], lineLife: 0.12, lineSpeed: 260, lineY: 40, lineW: 2, lineAlpha: 0.5,
  // dust = startDash 의 먼지 8개에 더할 수 (dash 합계 10, roll 합계 12)
  dash:  { ring: { r0: 10, r1: 60, ry: 0.35, life: 0.18, color: 'rgba(255,255,255,0.8)' }, dust: 2, ghosts: 'trail', lineEvery: 0.03, lines: 2, lineColor: '#ffffff', lookBoost: 60, kick: 3, endDust: 4 },
  blink: { flash: 70, ring: { r0: 8, r1: 56, ry: 1, life: 0.2, color: 'rgba(255,242,176,0.9)' }, ghosts: 'ends', lines: 0, endSparkle: 6 },
  roll:  { dust: 4, ring: { r0: 10, r1: 50, ry: 0.28, life: 0.22, color: 'rgba(216,200,176,0.8)' }, ghosts: 0, trailEvery: 0.03, lineEvery: 0.03, lines: 1, lineColor: '#fff4e0', endSkid: true },
  mist:  { bats: 2, ghosts: 'trail', ghostEvery: 0.08, ghostTint: '#b0103a', lineEvery: 0.02, lines: 1, lineColor: '#ff3050', endMist: 6 },
};

/** 추격 점프 '추격!' (feel §4.3; 값은 data/feel_hit.js JUGGLE 가 있으면 그쪽) */
export const CHASE = { window: 0.35, vyK: 1.05, lead: 40, airStall: 0.5, maxVxK: 1.4, callout: '추격!', color: '#ffe070' };
