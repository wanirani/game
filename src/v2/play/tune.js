// v2 play — 조율값 한 곳. 단위: 거리 = 논리 px (1 m = UNIT 58), 시간 = 초, 속도 = px/초. docs/v2/PLAY_API.md §4
export const UNIT = 58;

/** CONTACT: how many seconds before the count a foe's step into this blow begins (stepT of the row, else the lead of the picture's stroke) */
export const stepLead = (a) => (a.lunge > 0 && a.charge !== true ? a.stepT ?? a.snap ?? a.arrive ?? 0 : 0);
export const TUNE = {
  // ── 영웅: 이동 ──
  runX: 410, runZ: 310,            // 가장 빠른 속도 (좌우 · 앞뒤 — 비스듬한 카메라에서는 깊이가 줄어 보여 앞뒤를 덜 준다). 빠르기 조율: 275 · 208 → 1.5배 (주인: "느린 느낌")
  accel: 28, airAccel: 12,         // 속도가 목표를 따라가는 빠르기 (1/초) — 20 · 9 → 28 · 12: 박차고 서는 것이 더 날래다
  // 돌기: 속도는 늘 몸이 보는 쪽으로만 난다 (옆 · 뒤로 미끄러지지 않는다). 작은 꺾음은 달리던 채로 돌고, 크게 꺾으면 멈춰 서서 돌아선 뒤 박찬다
  turnRate: 17.4, turnEase: 36,    // 몸이 도는 가장 빠른 빠르기(rad/초 — 장면의 TURN_RUN 17.5 를 넘기지 않는다; 한 프레임 17° 아래라 툭 꺾여 보이지 않는다) · 작은 각을 따라붙는 빠르기(1/초)
  turnKeep: 40, turnSlow: 0.5,     // 이 각(도) 안으로 꺾을 때는 속도를 그대로 · pivotAt 에 가까울수록 이 비율까지 줄인다
  pivotAt: 100, pivotEnd: 45,      // 스틱이 몸과 이 각(도) 넘게 벌어지면 돌아서기(멈춤 → 제자리 돌기) · 이 각 안으로 들어오면 박차고 나간다
  pivotRate: 17.4, brake: 26,      // 돌아서는 빠르기(rad/초; 180° = 0.18초 — 예전 14.8) · 돌아설 때 멈추는 빠르기(1/초 — 예전 18)
  sideDamp: 24,                    // 몸이 보는 쪽이 아닌 속도(밀림 · 막기 뒤)가 스러지는 빠르기(1/초)
  walkBelow: 150,                  // 이 속도 아래는 걷기 걸음 (예전 120 — 1.25배만 올린다: 더 올리면 짧은 걷기 보폭이 너무 잦게 종종거린다)
  stepL: { run: 0.54, walk: 0.46 }, // 걸음 주기에서 왼발이 닿는 때 (오른발 = 0; 달리기 · 걷기 클립의 발 사건 자리)
  strideRun: 222, strideWalk: 74,  // 한 걸음 주기에 나아가는 거리 (달리기 클립 0.8초 · 걷기 클립 1.17초의 실제 보폭 — 발이 미끄러지지 않게)
  jumpV: 822, gravity: 3000, jumpCut: 0.42, coyote: 0.09,   // 점프: 높이는 그대로(113) · 중력을 올려 덜 떠 있다 (예전 720 · 2300 — 공중 0.62 → 0.55초)
  landT: 0.1,                      // 내려앉는 자세 (예전 0.12)
  stopSkidAbove: 190,              // 이 속도보다 빨리 달리다 스틱을 놓으면 미끄러져 서는 동작을 튼다 (그림만; 크게 두면 꺼진다 — 걷기의 가장 빠른 170 보다 위)
  stopSkidT: 0.25,                 // 미끄러져 서는 동작의 길이 (그림만; 예전 0.3)
  runBank: 1.1,                    // 달리며 돌 때 도는 쪽으로 기우는 정도 (도 ÷ (rad/초); 최대 11°. 0 = 끔)
  runLeanFix: 12,                  // 달리기 클립의 숙임을 이만큼(도) 세운다 (motion.js — 그림만 바뀐다)
  pivotLean: 9,                    // 돌아서며 버티는 자세의 뒤로 젖힘(19°)을 이만큼(도) 앞으로 당긴다 (motion.js — 그림만 바뀐다)
  chargeCoil: 12,                  // 모으는 동안 윗몸을 이만큼(도)까지 앞으로 웅크린다 (motion.js — 그림만 바뀐다)
  // ── 영웅: 구르기 (옛 대시 자리. 입력 이름은 그대로 dash) ──
  rollT: 0.35, rollDist: 175, rollIfr: 0.34, rollCd: 0.48, rollSweep: 0.24,   // 시간 · 거리 · 무적 · 다시 구르기까지 · 구른 뒤 훑기를 받아 주는 시간 (예전 0.46 · 150 · 0.3 · 0.62 · 0.26 — 1.3배 빨리, 조금 더 멀리)
  // rollIfr 0.26 → 0.34 (WHIP, 2026-11-19): 무적이 "굴러서 피하라"는 공격의 판정 구간을 덮어야 한다 — 유령의 덮침 · 주검의 붙잡기 0.30초, 여왕의 비명 0.25초. 판정 0.1초 전부터 첫 판정 틱까지 어느 틱에 굴러도 맞지 않는다 (표: PLAY_API §4.1)
  rollChain: 1.2, rollIn: 0.05, rollUp: 0.8,    // MASH (12-22): 구르기 + 공격을 이어 연타할 때 — 훑기 뒤 이 시간 안의 다음 「구르며 공격」은 연타의 다음 타(둘째 · 셋째) · 그 타가 나오는 때: 같이 눌렀으면 구르기 시작 뒤 rollIn 초(몸을 숙이는 동안), 나중에 눌렀으면 구르기 길이의 rollUp(다시 일어선 때) — 구르는 몸이 거꾸로일 때는 나오지 않는다 (sim.js _hero)
  dashV: 650, dashT: 0.35, dashCd: 0.48, dashIfr: 0.34,                       // (옛 이름. 읽는 코드가 있을까 봐 남긴다)
  // ── 영웅: 막기 · 튕겨내기 ──
  parryWin: 0.2,                   // 막기 시작 뒤 이 시간 안에 공격이 닿으면 튕겨내기
  parryT: 0.42, blockT: 0.24,      // 튕겨낸 뒤 · 막은 뒤 자세 시간
  guardTap: 0.3,                   // dash 만 눌렀을 때(스틱 없음) 막기를 유지하는 최소 시간
  guardArc: 100,                   // 앞쪽 ±도 안에서 온 공격만 막는다
  guardPush: 130,                  // 막았을 때 밀리는 속도
  // ── 영웅: 공격 ──
  dmgBase: 11,
  hitZ: 28, assistZ: 64,           // (옛 이름) 판정 옆 폭 · 조준 보정 폭
  lockRange: 380, lockKeep: 470,   // 락온이 걸리는 거리 · 풀리는 거리
  lockAim: 230,                    // 스틱 없이 공격하면 이 거리 안의 락온 대상 쪽으로 돈다
  aimCone: 55,                     // 스틱을 민 채 공격하면 그 방향 ±도 안의 적으로 보정
  lungeMax: 42,                    // 공격이 대상에게 닿도록 내딛는 최대 거리 (다리가 한 걸음으로 옮길 수 있는 만큼 — motion.js 가 그동안 다리를 달리기 걸음으로 덮는다)
  queueT: 0.25,                    // 먼저 누른 공격을 기억하는 시간 (연타 1 · 2 도중에 눌러 다음 타로 잇는 눌림)
  bufT: 0.19,                      // 입력 기억: 공격 · 구르기 · 점프 · 솜씨의 눌림을 들고 있는 시간 — 영웅이 그 일을 할 수 있게 되는 첫 틱에 나간다 (60 Hz 로 누른 틱 + 11틱 = 0.18초; sim.js _hero 머리). 공격과 한 틱 어긋나게 누른 솜씨가 연타 1 의 판정 끝(12틱)까지 살아 있는 값
  bufHold: 0.35,                   // 솜씨 눌림은 영웅이 저절로 끝나는 까닭으로 못 움직이는 동안(구르기 · 밀림 · 공중 · 열려 있는 판정 구간 · 내려베기) 이 시간까지는 나이를 먹지 않는다 = 구르기 한 번 (WHIP2, sim.js _hero 머리 · PLAY_API §1.1)
  // ── 영웅: 도구 (GDD §7) ──
  chargeHold: 0.25, chargeT: 0.44, chargeMin: 0.35, chargeKeep: 0.6,   // (예전 0.3 · 0.55 — 1.25배 빨리) 공격을 이만큼 누르고 있으면 모으기 시작 · 다 모으는 시간 · 이보다 덜 모으면 그냥 푼다 · 다 모은 채 버티는 시간(지나면 저절로 나간다)
  pullT: 0.2,                      // 휘감기에 끌려오고 · 끌려가는 시간
  resoCells: 3, resoParry: 0.5,    // 울림 눈금 칸 수 · 튕겨낼 때 차는 양 (타격: L 0.08 · M 0.1 · H 0.16 · F 0.2 · 휘감기 0.18–0.45)
  hookRange: 330, hookRise: 280, hookThrow: 0.16, hookSpeed: 760,      // 채찍 걸기: 고리가 이 거리 안 · 이 높이 차 안이면 · 던지는 시간 · 날아가는 빠르기
  keepCall: true,      // a call (Sera called; her lantern) pressed while the rest has less left than a press is kept in mind (bufT) waits and goes, it is not refused (2026-12-23; play_seedrun.mjs asks with it off)
  lockSeen: 0.4,       // MEND2 (2026-12-23): the lock never jumps by itself, nor by the button, onto a ghost thinner than this (0 = as before: play_seedrun.mjs asks with it off)
  apart: 12,   // MEND 2 (2026-12-24): two foes keep this much more ground between them (px on top of both bodies + 18), and are parted faster. Measured with balance3d: the share of a fight in which two stand closer than 46 px fell from 15-44 % to 0-4 % (bats 21 %), the fights last 0-1 s longer and cost him the same. 0 = as before (play_seedrun.mjs)
  stepIn: true,   // CONTACT (2026-12-24): a foe's step into a blow begins with the stroke of the picture (`arrive` / `snap` of the row, s before the count), stops at the body it has struck, and counts when the iron is there (`iron` of the row: how far before his middle the end of the weapon is, px). false = as before (play_seedrun.mjs)
  corners: true,   // CORNERS (nav.js): an enemy that something stands between it and him goes the way round, and does not strike through a wall. false = as before 2026-12-23 (only play_seedrun.mjs turns it off: with it off chapter 1 is the old game bit for bit)
  callCd: 6, callAt: 0.32, callT: 0.7, callR: 190, callDur: 5, callAim: 260, callNear: 110,   // 부름(세라의 등불): 쉼 · 빛이 놓이는 때 · 동작 길이 · 빛의 반지름 · 머무는 시간 · 락온 대상이 이 거리 안이면 그 발밑에
  // ── the lantern (PIECE 2, PLAY_API 16, lightables.js): [radius, stays, rests] by level (level 1 = callR, callDur, callCd above) · a lantern stand: reach, rest · how far the light looks for a thing = callAim (before him), callNear (all round)
  callLevels: [[190, 5, 6], [220, 6, 5.5], [250, 7, 5]], standR: 120, standCd: 2,
  candleR: 130, burnT: 15, burnLean: 4, gustAt: 0.25,   // a burning candle's circle (the dead are seen in it) · a candle that cannot hold burns so long after her light has left it, leaning in the last burnLean · how far into a hard gust the flame goes
  snuffSee: 620, stillR: 20, stillGap: 0.25, flinchT: 0.6, waveGap: 0.35, waveIn: 0.25, bellDaze: 1.6,   // how far a nun sees a candle · body of a stopped figure · between two of them after a ring · a struck hedge · from "so few are left" to the next wave · from a wave's coming to the hand bell
  waves: {   // how the later waves of a group come (sim.js _waves): left = so few on their feet, after = the last of that kind has fallen, behind = set down px behind his back, daze = the hand bell's stun
    st_deep: { left: 1 }, hill_ghosts: { left: 1, behind: 170 }, hill_bend: { after: 'skeleton_mage' }, hill_corpses: { left: 1 }, gate_corpses: { left: 2, daze: 2 }, court_well: { left: 2 }, cloister: { left: 2 }, ward_dead: { left: 0 }, corridor_maids: { left: 0 }, chapel_bats_n: { left: 0 }, chapel_bats_s: { left: 0 },
  },
  bellTap: 0.3, bellCd: 2.2, echoAt: 0.2, echoT: 0.52, echoR: 260, echoReveal: 3.5,   // 종: 이보다 짧게 누르면 메아리 · 쉼 · 울리는 때 · 동작 길이 · 닿는 반지름 · 드러나 있는 시간
  // ── the bell strikes (2026-12-24, ult.js, PLAY_API 20) ── the ring of the short bell runs out at bellV px a second (the picture draws the same ring) and strikes whom it reaches: bellMv x dmgBase, small ones are thrown about 70 px back
  //   (bellPush = the speed they start with) and reel bellStun s, a flyer falls and tumbles bellFall s, a heavy one flinches. false = the game of before (play_seedrun.mjs)
  bellHit: true, bellV: 1180, bellMv: 0.8, bellPush: 590, bellStun: 0.35, bellFall: 0.7,
  // ── the great blow 「만월의 종」 (ult.js, PLAY_API 20) ── times in seconds from the press; it spends the whole moon. r on the floor plan, up / down = how much higher / lower they may stand · tolls, lances [first, last], slam: when · push = the speed they are
  //   thrown back with · stun s · free = so long after the slam the stick moves him · after = untouchable so long after the end · brk = what breaks. on: false = the game of before
  ult: { on: true, cells: 3, T: 2.5, r: 460, up: 200, down: 120, tolls: [0.56, 0.92, 1.28], tollMv: 1.6, lances: [1.5, 1.98], lanceMv: 1.0, slam: 2.14, slamMv: 13, push: 620, stun: 1.3, free: 0.3, after: 0.6, last: 0.6, brk: 260 },
  ringT: 0.8, knellRange: 200,     // 길게: bellTap 뒤 이만큼 더 누르면 다 찬다(= hooks.ringLong) · 무릎 꿇은 보스가 이 거리 안이면 조종
  // ── PIECE 4: BRAN (bran.js) ── run = his speed as a share of the hunter's (390 of 410) · surge [px, s, rest from its start] · walk = with the shield up · ram [px a s, s, how fast it turns rad/s, rest from its start, what is left of it on his feet s] · riposte = 「맞받기」 s
  //   plant [to set it down, stands, rest, how far they hear it] · bronze [s, the hammer meets the rim, r, px a s, push, stagger s] · chip = his share of what a guarded blow still takes · oath = the great blow 「새벽 서약」: times from the press
  bran: { run: 390 / 410, surge: [150, 0.26, 0.44], walk: 300, turn: 15, tap: 0.3, ram: [720, 330 / 720, 2.4, 0.95, 0.14], carry: 5, bumpT: 0.7, riposte: 0.4, riposteT: 1.2, plant: [0.25, 1.5, 6, 340], hide: 0.75, bronze: [0.35, 0.13, 300, 1180, 560, 0.7], chip: 0.5,
    rays: 5, rayBlock: 1, rayParry: 2, rayGust: 1, gust: 170,
    meet: { gap: 62, v: 440, slow: 6, hold: 1.2, least: 0.3, heave: 0.42, at: 0.14, back: 760, light: 1.8, open: 4, parry: 1.5 },
    oath: { T: 2.4, line: 0.3, shields: [0.5, 1.15], n: 6, run: [1.25, 1.75], far: 600, side: 230, wallMv: 8.8, hammer: 2.0, r: 260, hammerMv: 13, still: 0.12, free: 0.24, push: 620, stun: 1.3, after: 0.6, up: 200, down: 120, brk: 260 } },
  // ── 적 ──
  enemyPace: 1.2,                  // 적의 걷기 · 다가오기 빠르기 배수 (enemies.js 의 speed 에 곱한다). 예고(windup) 길이는 그대로 — 읽을 수 있어야 공정하다
  // ── 영웅: 몸 ──
  heroHp: 100, hurtIfr: 0.95, hurtT: 0.26, pitDmg: 8, pitY: -170, deadT: 2.1,
  ownHitstop: true,                // 맞혔을 때 규칙이 스스로 멈춘다 (hooks.hit 이 { stop } 을 돌려주면 그 값을 쓴다)
};
