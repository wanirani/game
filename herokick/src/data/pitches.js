// 풍운축구: 영웅 격투 리그 — 경기장 8곳 (테마 = 그림 + 물리 + 해저드). 데이터만.
//# allFunctionsCalledOnLoad
// 근거 문서: docs/GDD.md 14장. 새 경기장 = 이 배열에 한 덩어리 추가 + 소품 에셋.
//
// 좌표: 경기장은 XZ 평면, 원점이 센터 서클, 골라인 x = ±FL(24), 터치라인 z = ±FW(15) — fieldsize.js. 카메라는 +Z 쪽에서 -Z 를 본다
//       (화면 위쪽 = -Z = "먼 쪽", 화면 아래쪽 = +Z = "가까운 쪽").
// 단위: m, m/s, m/s², rad. 시간은 틱(1틱 = 1/60 초).
//
// physics
//   gravity       중력 가속도(공·선수 공통). 기준 20 — 실제 축구장의 0.42배 크기 구장에서 궤적 모양이 맞는 값.
//   slideDecel    미끄러지는 공의 감속(m/s²) — 찬 직후 · 튄 직후 접점이 미끄러지는 동안. 회전이 붙어 구르기 시작하면 ballFriction 으로 넘어간다 (FOOTBALL2 3.2 · 3.4절).
//   ballGrip      바운스 마찰 μb — 튈 때 땅이 공의 미끄럼을 잡는 세기 (FOOTBALL2 3.3절). 얼음 0.08 은 회전이 거의 안 붙는다.
//   ballFriction  구르는 공의 감속(m/s²).
//   ballBounce    반발 계수(0–1).
//   airDrag       공기저항 계수 k (a = -k·|v|·v). 마그누스(감아차기)도 airDrag / 0.012 에 비례한다.
//   traction      선수 접지(0–1). 가속·감속·넉백 마찰에 곱한다.
//   moveScale     선수 최고 속도 배율.
//   jumpScale     선수의 수직 초속도 배율(헤딩 점프·띄우기·골키퍼 다이빙).
//
// hazards[]: { type, optional, ...매개변수 }.  optional: true 는 경기 옵션 "해저드 끔"으로 꺼진다.
//            optional: false 는 바닥 성질이라 항상 켜져 있다.
//   bumpy      바운스 때 방향·높이가 조금 흔들린다          softSand  세게 떨어진 공이 박힌다, 태클이 짧다
//   tide       주기적으로 파도가 한쪽 띠를 적신다            lowGravity 공중 조향이 조금 된다(둥실 점프)
//   meteor     예고 뒤 운석이 떨어진다                        slide     태클·넉백·구르기가 길게 미끄러진다
//   vent       분출구가 차례로 터진다                         bumper    돌 등(석등)이 공을 튕겨 낸다
//   gust       모래바람이 공을 민다
//
// look: 색은 '#RRGGBB'. sky.sun.dir 는 장면에서 빛을 향하는 단위 벡터에 가까운 값 [x, y, z] — 하늘에 보이는 해.
//       key 는 선수를 비추는 빛 { dir, intensity(없으면 해의 세기) }. 카메라 쪽(+Z)에서 와야 화면에 보이는 앞면이 밝다. 해 쪽의 역광은 rim 이 맡는다.
// music: 그 경기장에 어울리는 곡의 열쇠 (match_a 정통 열혈 · match_b 거친 타악 · match_c 경쾌 · match_d 신비). 경기에는 노래가 없다: 소리 시험 화면에서만 쓴다.

import { FL, FW } from './fieldsize.js';

// P6 (FOOTBALL2 1.4절 '경기장 위험 요소'): 자리 있는 해저드는 경기장 크기에 대한 비율 · 선 기준 칸이 정본이다.
//   tide.fromTouch [a, b]   먼 쪽 터치라인에서 안쪽으로 a..b m 의 띠              → zone { zMin, zMax }
//   meteor.inset { x, z }   골라인 · 터치라인에서 이만큼 안쪽까지 떨어진다          → area { xMax, zMax }
//   vent.fx · fz · spots    분출구 자리 = (sx·fx·L, sz·fz·W)                       → vents [{ x, z }]
//   bumper.fx · fromTouch · spots  석등 자리 = (sx·fx·L, sz·(W − fromTouch))       → items [{ x, z }]
// 계약과 다름 (명세는 sim/hazards.js 가 경기 시작 때 푼다고 적음): 경기장 크기는 경기 중 바뀌지 않으므로 이 파일을 읽을 때 fitHazard 가
// 한 번 풀어 둔다 — sim(hazards.js · physics.js)과 그림(gfx/stage/hazards.js · simview · stagelab)이 지금처럼 zone · area · vents · items 를 읽는다.
const r4 = (v) => Math.round(v * 1e4) / 1e4;
function fitHazard(h) {
  if (h.type === 'tide') h.zone = { zMin: r4(-(FW - h.fromTouch[0])), zMax: r4(-(FW - h.fromTouch[1])) };
  else if (h.type === 'meteor') h.area = { xMax: r4(FL - h.inset.x), zMax: r4(FW - h.inset.z) };
  else if (h.type === 'vent') h.vents = h.spots.map(([sx, sz]) => ({ x: r4(sx * h.fx * FL), z: r4(sz * h.fz * FW) }));
  else if (h.type === 'bumper') h.items = h.spots.map(([sx, sz]) => ({ x: r4(sx * h.fx * FL), z: r4(sz * (FW - h.fromTouch)) }));
  return h;
}

export const PITCH_DEFAULT = 'grass';

export const PITCHES = [
  // ─────────────────────────────────────────────── 1. 잔디 (표준)
  {
    id: 'grass',
    name: '한빛 경기장',
    nameEn: 'Hanbit Stadium',
    surface: '잔디',
    desc: '모든 것의 기준이 되는 잔디 구장입니다. 공이 정직하게 구르고 정직하게 튑니다.',
    tip: '기본기를 익히기 좋습니다. 땅볼 패스가 가장 믿을 만합니다.',
    physics: { gravity: 20, slideDecel: 6.0, ballGrip: 0.45, ballFriction: 3.2, ballBounce: 0.58, airDrag: 0.012, traction: 1.0, moveScale: 1.0, jumpScale: 1.0 },
    hazards: [],
    look: {
      sky: {
        top: '#2B6FD6', horizon: '#FFC98A', bottom: '#FFE9C7',
        sun: { dir: [-0.45, 0.62, -0.64], color: '#FFE2B0', intensity: 2.6 },
        stars: false, clouds: 0.35,
      },
      key: { dir: [-0.45, 0.62, 0.64] },
      ground: { type: 'grass', colors: ['#3FA34D', '#2F8F45'], stripes: 10, outer: '#2A7A3C', detail: '잔디 줄무늬(깎은 결)' },
      lineColor: '#FFFFFF',
      fog: { color: '#FFD9A8', near: 60, far: 180 },
      lightColor: '#FFF1D6',
      ambient: { sky: '#9CC4FF', ground: '#4E7A3A', intensity: 0.75 },
      rim: { color: '#FFD9A0', intensity: 1.1 },
      propsTheme: 'stadium',
      props: ['stand_main', 'stand_side', 'floodlight', 'banner_row', 'bench', 'scoreboard_tower'],
      crowd: true,
      weather: 'clear',
      kickUp: { type: 'grass_blades', color: '#58C063', amount: 0.6 },
      surfaceSound: 'grass',
    },
    ambience: 'stadium',
    music: 'match_a',
  },

  // ─────────────────────────────────────────────── 2. 흙 운동장
  {
    id: 'dirt',
    name: '장터 흙마당',
    nameEn: 'Market Dirt Yard',
    surface: '흙',
    desc: '장터 옆 다져진 흙마당입니다. 공이 잘 구르지 않고, 튈 때마다 제멋대로 흔들리며 먼지가 피어오릅니다.',
    tip: '패스는 세게, 가까이 하세요. 불규칙하게 튄 뒤 흘러나온 공을 노리세요.',
    physics: { gravity: 20, slideDecel: 7.6, ballGrip: 0.50, ballFriction: 5.0, ballBounce: 0.5, airDrag: 0.012, traction: 0.88, moveScale: 0.97, jumpScale: 1.0 },
    hazards: [
      { type: 'bumpy', optional: false, angleJitter: 0.105, bounceJitter: 0.08, minImpactVy: 2.0 }, // 방향 ±6°, 반발 ±0.08
    ],
    look: {
      sky: {
        top: '#5AA6E8', horizon: '#F6D9A6', bottom: '#F2C98C',
        sun: { dir: [0.35, 0.8, -0.48], color: '#FFF0C8', intensity: 2.9 },
        stars: false, clouds: 0.2,
      },
      key: { dir: [0.4, 0.76, 0.5] },
      ground: { type: 'dirt', colors: ['#B98852', '#A6763F'], stripes: 0, outer: '#8E6A3A', detail: '발자국·바퀴 자국, 군데군데 잔돌' },
      lineColor: '#F3EBD8',
      fog: { color: '#E9CFA0', near: 45, far: 140 },
      lightColor: '#FFF3D0',
      ambient: { sky: '#BBD6F2', ground: '#9A7448', intensity: 0.8 },
      rim: { color: '#FFE0A8', intensity: 0.9 },
      propsTheme: 'village',
      props: ['wood_fence', 'thatched_house', 'big_tree', 'guardian_post', 'market_stall', 'straw_bale', 'drum_stand'],
      crowd: true,
      weather: 'dusty',
      kickUp: { type: 'dust_puff', color: '#D2AE7A', amount: 1.0 },
      surfaceSound: 'dirt',
    },
    ambience: 'village',
    music: 'match_b',
  },

  // ─────────────────────────────────────────────── 3. 모래사장
  {
    id: 'beach',
    name: '해돋이 모래사장',
    nameEn: 'Sunrise Beach',
    surface: '모래',
    desc: '푹신한 모래에 공이 푹 죽습니다. 발이 빠져 느리고, 먼 쪽 물가에는 파도가 밀려왔다 나갑니다.',
    tip: '땅볼은 14 m를 넘기면 멈춥니다. 로빙과 발리로 공중전을 하세요. 젖은 물가에서는 공이 잘 구릅니다.',
    physics: { gravity: 20, slideDecel: 11.0, ballGrip: 0.60, ballFriction: 9.5, ballBounce: 0.22, airDrag: 0.012, traction: 0.7, moveScale: 0.86, jumpScale: 0.9 },
    hazards: [
      { type: 'softSand', optional: false, plugVy: 7.0, plugBounce: 0.08, slideScale: 0.7, knockbackScale: 0.8 }, // 낙하 속도 7 m/s 이상이면 박힘
      fitHazard({
        type: 'tide', optional: true,
        firstAtTicks: 600, periodTicks: 1200, warnTicks: 90, washTicks: 240, wetTicks: 480,
        fromTouch: [0, 4.5], // 먼 쪽 터치라인 띠 (→ zone, 48 × 30: z −15..−10.5)
        ballPush: { x: 0, z: 2.0 }, // 파도가 밀려드는 동안 띠 안의 공에 주는 가속(m/s²)
        playerMoveScale: 0.9, // 파도 속 이동 배율
        wet: { slideDecel: 7.0, ballGrip: 0.50, ballFriction: 4.5, ballBounce: 0.3, traction: 0.75, moveScale: 0.95 }, // 젖은 모래(파도가 빠진 뒤 wetTicks 동안)
      }),
    ],
    look: {
      sky: {
        top: '#3D7BD9', horizon: '#FFB27A', bottom: '#FFE3B8',
        sun: { dir: [0.1, 0.28, -0.95], color: '#FFC58A', intensity: 2.4 },
        stars: false, clouds: 0.45,
      },
      key: { dir: [0.35, 0.5, 0.79] },
      ground: { type: 'sand', colors: ['#F0D9A2', '#E4C987'], stripes: 0, outer: '#D9BC78', detail: '물결 무늬 모래, 먼 쪽은 젖은 모래와 바다' },
      lineColor: '#FFFFFF',
      fog: { color: '#FFD2A6', near: 55, far: 170 },
      lightColor: '#FFE6C4',
      ambient: { sky: '#A9D0FF', ground: '#E0C68C', intensity: 0.85 },
      rim: { color: '#FFB37A', intensity: 1.3 },
      propsTheme: 'seaside',
      props: ['pine_tree', 'lighthouse', 'fishing_boat', 'parasol', 'rock_pile', 'net_rack', 'sea_plane'],
      crowd: true,
      weather: 'sea_breeze',
      kickUp: { type: 'sand_spray', color: '#F5E2B0', amount: 1.2 },
      surfaceSound: 'sand',
    },
    ambience: 'waves',
    music: 'match_c',
  },

  // ─────────────────────────────────────────────── 4. 달 표면
  {
    id: 'moon',
    name: '고요의 달 기지',
    nameEn: 'Tranquil Moon Base',
    surface: '달 표면',
    desc: '중력이 3분의 1입니다. 공도 사람도 높이 뜨고 천천히 내려옵니다. 공기가 없어 공이 느려지지도, 휘지도 않습니다.',
    tip: '감아차기가 통하지 않습니다. 띄운 공이 오래 떠 있는 동안 자리를 잡고 발리를 노리세요. 운석 예고 고리를 조심하세요.',
    physics: { gravity: 7, slideDecel: 2.1, ballGrip: 0.40, ballFriction: 2.0, ballBounce: 0.7, airDrag: 0.001, traction: 0.6, moveScale: 0.92, jumpScale: 0.75 },
    hazards: [
      { type: 'lowGravity', optional: false, airSteer: 2.0, landingDustTicks: 40 }, // 점프 중 수평 조향 2 m/s²
      fitHazard({
        type: 'meteor', optional: true,
        firstAtTicks: 600, intervalTicks: [900, 1500], warnTicks: 90,
        radius: 2.2, inset: { x: 5, z: 3 }, // 골문 앞 5 m · 터치라인 3 m 는 떨어지지 않는다 (→ area, 48 × 30: xMax 19, zMax 12)
        playerPoise: 60, playerLaunchUp: 6.0, playerKnockOut: 3.5,
        ballImpulse: 9.0, ballUp: 6.0,
      }),
    ],
    look: {
      sky: {
        top: '#02030A', horizon: '#0B1030', bottom: '#151A3A',
        sun: { dir: [-0.7, 0.5, 0.5], color: '#FFFFFF', intensity: 3.2 },
        stars: true, clouds: 0, earth: { dir: [0.42, 0.2, -0.88], size: 0.16 },
      },
      key: { dir: [-0.5, 0.3, 0.81] },
      // 바닥은 선수의 옷 · 살갗보다 어둡게 (밝은 회색이면 선수가 묻힌다). 색은 푸른 기 없는 회색 — 파란 팀도 빨간 팀도 떠 보인다
      ground: { type: 'regolith', colors: ['#6B696B', '#555356'], stripes: 0, outer: '#454448', detail: '고운 회색 흙, 얕은 크레이터 무늬, 발자국이 남는다' },
      lineColor: '#63D6E6',   // 번짐 문턱(1.0) 바로 아래: 빛나는 선은 남고, 번진 빛이 선수를 뿌옇게 덮지 않는다
      fog: { color: '#05060F', near: 90, far: 260 },
      lightColor: '#F4F7FF',
      ambient: { sky: '#3A4A8A', ground: '#5A5C66', intensity: 0.55 },
      rim: { color: '#9FD8FF', intensity: 1.5 },
      propsTheme: 'lunar',
      props: ['crater_rim', 'dome_habitat', 'antenna_dish', 'rover', 'solar_panel', 'light_pylon', 'boulder'],
      crowd: false,
      weather: 'vacuum',
      kickUp: { type: 'slow_dust', color: '#B9BBC4', amount: 0.9 },
      surfaceSound: 'dust',
    },
    ambience: 'space',
    music: 'match_d',
  },

  // ─────────────────────────────────────────────── 5. 빙판
  {
    id: 'ice',
    name: '얼음 호수',
    nameEn: 'Frozen Lake',
    surface: '얼음',
    desc: '꽁꽁 언 호수입니다. 공은 끝없이 미끄러지고, 선수는 쉽게 멈추지도 돌지도 못합니다. 태클 한 번에 구장 끝까지 미끄러집니다.',
    tip: '미리 꺾고 미리 멈추세요. 슬라이딩 태클은 1.6배 멀리 나갑니다. 빗나가면 그만큼 멀리 밀려납니다.',
    physics: { gravity: 20, slideDecel: 1.2, ballGrip: 0.08, ballFriction: 0.8, ballBounce: 0.62, airDrag: 0.012, traction: 0.22, moveScale: 1.0, jumpScale: 1.0 },
    hazards: [
      { type: 'slide', optional: false, tackleDistScale: 1.6, knockbackScale: 1.1, dodgeDistScale: 1.2, downSlide: true },
    ],
    look: {
      sky: {
        top: '#0E1B4D', horizon: '#6FB7E8', bottom: '#CDEBFF',
        sun: { dir: [0.5, 0.35, -0.79], color: '#DDF1FF', intensity: 2.2 },
        stars: true, clouds: 0.15, aurora: { colors: ['#4FFFB0', '#7A6BFF'], intensity: 0.6 },
      },
      key: { dir: [0.5, 0.5, 0.7] },
      ground: { type: 'ice', colors: ['#BFE9F7', '#9AD4EC'], stripes: 0, outer: '#E8F6FF', detail: '비치는 얼음, 금 간 무늬, 스케이트 자국, 둘레는 눈 더미' },
      lineColor: '#1C4FA8',
      fog: { color: '#CFE9FF', near: 50, far: 150 },
      lightColor: '#E6F4FF',
      ambient: { sky: '#8FC4FF', ground: '#BFE0F0', intensity: 0.9 },
      rim: { color: '#BFF3FF', intensity: 1.4 },
      propsTheme: 'winter',
      props: ['snow_pine', 'snow_bank', 'ice_hut', 'bonfire_barrel', 'sled', 'snow_mountain'],
      crowd: true,
      weather: 'snow',
      kickUp: { type: 'ice_shards', color: '#EAFBFF', amount: 0.7 },
      surfaceSound: 'ice',
    },
    ambience: 'wind_cold',
    music: 'match_d',
  },

  // ─────────────────────────────────────────────── 6. 화산
  {
    id: 'volcano',
    name: '불의 산 분화구',
    nameEn: 'Crater of the Fire Mountain',
    surface: '현무암',
    desc: '단단한 현무암 바닥이라 공이 유난히 잘 튑니다. 네 개의 분출구가 차례로 불기둥을 뿜습니다.',
    tip: '분출구가 붉게 달아오르면 1.5초 뒤 터집니다. 상대를 그 위로 밀어 넣거나, 솟은 공을 발리로 꽂으세요.',
    physics: { gravity: 20, slideDecel: 6.6, ballGrip: 0.45, ballFriction: 3.6, ballBounce: 0.78, airDrag: 0.011, traction: 0.95, moveScale: 1.0, jumpScale: 1.0 },
    hazards: [
      fitHazard({
        type: 'vent', optional: true,
        firstAtTicks: 480, periodTicks: 840, warnTicks: 90, eruptTicks: 45,
        fx: 9 / 22, fz: 6 / 14, spots: [[-1, -1], [1, 1], [1, -1], [-1, 1]], // (→ vents, 48 × 30: (±9.82, ±6.43))
        offsets: [0, 210, 420, 630], // 분출구별 주기 안 시작 틱
        radius: 1.6,
        playerPoise: 100, playerLaunchUp: 9.0, playerKnockOut: 2.5,
        ballUp: 14.0, ballSide: 4.0,
      }),
    ],
    look: {
      sky: {
        top: '#1A0B12', horizon: '#C4421A', bottom: '#FF8A3C',
        sun: { dir: [0.2, 0.55, -0.81], color: '#FF9A5A', intensity: 2.0 },
        stars: false, clouds: 0.7, ashClouds: true,
      },
      key: { dir: [0.25, 0.75, 0.61], intensity: 2.3 },
      ground: { type: 'basalt', colors: ['#3A3238', '#2B2529'], stripes: 0, outer: '#1E1A1D', detail: '육각 현무암 판, 틈새로 붉은 빛, 둘레는 용암 강' },
      lineColor: '#FFB347',
      fog: { color: '#5A1E12', near: 40, far: 130 },
      lightColor: '#FFC49A',
      ambient: { sky: '#7A2A1A', ground: '#FF5A1F', intensity: 0.7 },
      rim: { color: '#FF6A2A', intensity: 1.6 },
      propsTheme: 'volcanic',
      props: ['lava_river', 'basalt_column', 'vent_cone', 'ember_rock', 'chain_bridge', 'crater_wall'],
      crowd: false,
      weather: 'embers',
      kickUp: { type: 'ember_sparks', color: '#FF8A3C', amount: 0.8 },
      surfaceSound: 'rock',
    },
    ambience: 'lava',
    music: 'match_b',
  },

  // ─────────────────────────────────────────────── 7. 궁궐 돌마당
  {
    id: 'palace',
    name: '궁궐 돌마당',
    nameEn: 'Palace Stone Court',
    surface: '박석',
    desc: '넓적한 돌을 깐 궁궐 앞마당입니다. 공이 빠르게 구르고 높이 튑니다. 네 귀퉁이 석등은 공을 세차게 튕겨 냅니다.',
    tip: '패스가 빠릅니다. 받는 쪽은 미리 움직이세요. 석등에 맞은 공은 더 빨라져 돌아옵니다.',
    physics: { gravity: 20, slideDecel: 2.8, ballGrip: 0.20, ballFriction: 1.9, ballBounce: 0.72, airDrag: 0.012, traction: 0.95, moveScale: 1.03, jumpScale: 1.0 },
    hazards: [
      fitHazard({
        type: 'bumper', optional: true,
        fx: 0.5, fromTouch: 1.4, spots: [[-1, -1], [1, -1], [-1, 1], [1, 1]], // (→ items, 48 × 30: (±12, ±13.6))
        radius: 0.5, height: 2.1, restitution: 1.1, minOutSpeed: 6.0, blocksPlayers: true, prop: 'stone_lantern', // height = 석등 모델(palace_stone_lantern 1.37 × 2.88 m)을 지름 1.0 m 로 줄인 높이 — 보이는 석등 전체가 판정 (ARCHITECTURE 20.11)
      }),
    ],
    look: {
      sky: {
        top: '#24408F', horizon: '#F2A66B', bottom: '#FFD9A8',
        sun: { dir: [-0.6, 0.38, -0.7], color: '#FFD09A', intensity: 2.5 },
        stars: false, clouds: 0.3,
      },
      key: { dir: [-0.55, 0.55, 0.62] },
      ground: { type: 'stone', colors: ['#B9B2A4', '#A39C8E'], stripes: 0, outer: '#8C8576', detail: '크기가 제각각인 박석, 이음새에 이끼' },
      lineColor: '#FDF6E3',
      fog: { color: '#F3C79A', near: 55, far: 160 },
      lightColor: '#FFE8C8',
      ambient: { sky: '#9DB4E8', ground: '#A89C86', intensity: 0.8 },
      rim: { color: '#FFC98A', intensity: 1.2 },
      propsTheme: 'palace',
      props: ['throne_hall', 'gate_pavilion', 'stone_lantern', 'silk_lantern_row', 'court_drum', 'pine_old', 'stone_stair'],
      crowd: true,
      weather: 'petals',
      kickUp: { type: 'stone_dust', color: '#D8D2C4', amount: 0.35 },
      surfaceSound: 'stone',
    },
    ambience: 'court',
    music: 'match_a',
  },

  // ─────────────────────────────────────────────── 8. 사막 유적
  {
    id: 'desert',
    name: '모래바람 유적',
    nameEn: 'Ruins of the Sandwind',
    surface: '사막 모래',
    desc: '무너진 기둥 사이의 모래 구장입니다. 공이 무겁게 구르고, 이따금 모래바람이 불어 공을 통째로 밀어 버립니다.',
    tip: '깃발이 펄럭이면 1.5초 뒤 바람이 붑니다. 바람을 등지고 차면 슛이 빨라지고, 맞바람 로빙은 되돌아옵니다.',
    physics: { gravity: 20, slideDecel: 9.0, ballGrip: 0.55, ballFriction: 6.0, ballBounce: 0.35, airDrag: 0.012, traction: 0.8, moveScale: 0.93, jumpScale: 0.95 },
    hazards: [
      { type: 'softSand', optional: false, plugVy: 9.0, plugBounce: 0.12, slideScale: 0.8, knockbackScale: 0.85 },
      {
        type: 'gust', optional: true,
        firstAtTicks: 540, intervalTicks: [720, 1080], warnTicks: 90, blowTicks: 180,
        directions: [[1, 0], [-1, 0], [0, 1], [0, -1]], // 매번 하나를 고른다 (x, z)
        ballAccelAir: 4.5, ballAccelGround: 2.0, playerAccel: 0.6,
        fogBoost: 0.5, // 부는 동안 안개 far 를 이 비율로 줄인다
      },
    ],
    look: {
      sky: {
        top: '#3F8FE0', horizon: '#F7D38A', bottom: '#F2C06A',
        sun: { dir: [0.15, 0.9, -0.41], color: '#FFF2C2', intensity: 3.1 },
        stars: false, clouds: 0.05,
      },
      key: { dir: [0.35, 0.78, 0.52] },
      ground: { type: 'dune', colors: ['#E6C27A', '#D4AC60'], stripes: 0, outer: '#C2994E', detail: '바람 무늬 모래, 반쯤 묻힌 돌판' },
      lineColor: '#26C6B8',
      fog: { color: '#EFCB86', near: 40, far: 125 },
      lightColor: '#FFF4D2',
      ambient: { sky: '#BFD9F5', ground: '#E0B866', intensity: 0.9 },
      rim: { color: '#FFE09A', intensity: 1.0 },
      propsTheme: 'ruins',
      props: ['broken_column', 'obelisk', 'pyramid_far', 'lion_statue', 'palm_tree', 'cloth_awning', 'wind_flag'],
      crowd: false,
      weather: 'heat_haze',
      kickUp: { type: 'sand_spray', color: '#F0D28E', amount: 1.0 },
      surfaceSound: 'sand',
    },
    ambience: 'desert_wind',
    music: 'match_c',
  },
];
