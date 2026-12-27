// src/data/career/venues.js — 도전 모드의 구장 표 (CAREER_SPEC 11장). 담당 career-venue. 순수 자료: three · DOM 을 들이지 않는다.
//# allFunctionsCalledOnLoad
// 줄 하나 = 단계 하나. V0(학교 운동장) · V1(지역 구장) · V2(시민 운동장 보조구장)이 있다. 나머지는 이 표에 줄을 더하면 되고,
// 줄이 없는 단계는 resolveVenue 가 null 을 돌려줘 지금의 경기장이 그대로 나온다.
//
//   tier · id        단계 번호와 이름표 (캐시 열쇠에 들어간다)
//   name             화면에 적는 이름. {dong} · {city} 는 구장 주인의 동네와 도시 (venueName)
//   crowd            max 그릴 수 있는 가장 많은 사람 · exact 품질과 상관없이 말한 수만큼 그린다 · home/away 응원하는 쪽의 비율 · wear 구단 색 윗옷을 입은 비율
//   show             지금 경기장의 연출 가운데 남길 것 { director 불꽃 · LED 띠 · 큰 화면, crowdfx 꽃가루 · 섬광, goal 골 폭죽 · 번쩍임, sweep 킥오프 빛줄기 }
//   sound            { bed 웅성거림을 까는 가장 적은 사람 수(그보다 적으면 몇 사람의 박수만), beat 장터의 북과 골 징,
//                      horn 트로트가 나오는 스피커의 [x, z], who 이웃(audio/stands_table.js PEOPLE)이 서 있는 사람 자리의 id 또는 [x, z] }
//   ground.yard      { mottle 얼룩, wear 닳은 자리, rake 비질 자국 수, stones 잔돌 수, edge 줄 밖 'sand' | 'grass',
//                      turf 듬성듬성한 잔디 { stripe 결의 밝기, band 결 하나의 너비 m, blades 풀포기 수, bare 벗겨진 자리 수, soil 드러난 흙의 색 } }. 없으면 pitch.js 가 그린 바닥
//   ground.lines     { wobble 휘는 크기 m, gap 끊긴 비율, width m }   손으로 그은 석회 줄. 없으면 지금의 곧은 줄
//   look             pitch.look 위에 덮는 값 (객체는 안쪽까지 섞고 배열은 통째로 바꾼다. 곱하지 않으므로 두 번 덮어도 같다)
//   goal             골대 틀 소품
//   edge             { prop, step } 경기장 둘레를 두르는 소품. 보이지 않는 벽(펜스 충돌 면)이 여기 있다는 것을 눈으로 알려 준다
//   props            [소품, x, z, 돌림각, 옵션]  옵션 = { s 크기, y 높이, g 묶음, min/max 이 관중 수일 때만, soft 성능이 낮으면 뺀다, blob 바닥 그늘 반지름 }
//   cloth · boards · post   손 글씨 현수막 · 가게 광고판 · 기둥 전광판 자리
//   people           사람 자리. kind = stand 서서 · bench 긴 의자 · floor 바닥 · seats 관중석. w 는 먼저 차는 차례, cap 은 가장 많은 사람 수
// 좌표: 카메라는 +z 쪽 위에서 −z 를 본다. 먼 줄 z = −15, 끝줄 x = ±24. 돌림각 0 은 +z(경기장 쪽)를 본다.

const Q = Math.PI / 2;

/** 가게 이름 (모두 지어낸 이름). [이름, 바탕, 글자, 띠, 짧은 말] */
export const SHOPS = Object.freeze([
  ['새벽 국밥', '#B3322A', '#FFF4DC', '#F0B23C', '아침 여섯 시부터'],
  ['골목 철물점', '#23508C', '#FFFFFF', '#F2C335', '못 하나도 팝니다'],
  ['은하수 문구', '#F2C335', '#26306E', '#D8433B', '공책과 축구공'],
  ['달빛 세탁소', '#E9EEF2', '#1F5F8F', '#5FA8C9', '운동복 하루 완성'],
  ['까치 방앗간', '#3B7A47', '#FFF8E2', '#E9D28A', '떡과 참기름'],
  ['삼거리 정육점', '#8E2238', '#FFFFFF', '#F3C9BE', '단체 주문 환영'],
  ['보람 태권도장', '#FFFFFF', '#1C2A5E', '#C9372C', '새싹반 모집'],
  ['두레 분식', '#E8722E', '#FFF7E6', '#7B2A18', '김밥과 떡볶이'],
  ['느티나무 약국', '#1F8A70', '#FFFFFF', '#CDEBDD', '파스 있습니다'],
  ['햇살 꽃집', '#F7E3E6', '#A8325C', '#6DA35A', '축하 꽃다발'],
]);

/** 구경꾼의 옷과 머리 색. 살색은 선수와 같은 다섯 가지(look_paint.js 의 SKIN)를 쓴다 */
export const CROWD_PALETTE = Object.freeze({
  skin: [[1, 24], [2, 48], [3, 18], [4, 6], [5, 4]],                       // [살색 번호, 몫] — 선수 생성기의 비율과 같다
  hair: ['#1E1B1A', '#2A2320', '#3B2A20', '#241F26', '#5A3D28'],
  grey: ['#8D8A86', '#B9B6B0', '#6D6A68'],
  top: ['#E9E4D8', '#D9DEE2', '#4C6A8F', '#2F4A6B', '#8FA9BE', '#A9483F', '#C97B4A', '#D9B25C', '#6E8B5B', '#3F6152', '#7E6A8C', '#C9A0A0', '#5B5F66', '#B7B09E', '#2C3038', '#7FB0B5'],
  bottom: ['#2E3A50', '#3B4A66', '#54565C', '#2A2B30', '#7B6A52', '#A3927A', '#4B5546', '#6B7F96'],
  shoes: ['#E7E4DC', '#2A2A2E', '#7A5B43', '#B9463C', '#3D5B86', '#D8D2C4'],
  hat: ['#E8E2D0', '#2F4A6B', '#A9483F', '#3F6152', '#D9C08A', '#2C3038'],
  eyes: '#241E1C',
});

/** 카메라 쪽 울타리 (z 21.6, 드나드는 자리 하나를 비운다)와 두 끝의 모서리 */
const NEAR_HEDGE = [-27, -19, -11, -3, 9, 17, 25].map((x, i) => ['venue_hedge', x, 21.6 + (i % 2) * 0.12, (i % 3 - 1) * 0.012, { g: 'theme' }]);

const V0 = {
  tier: 0, id: 'school', name: '{dong} 학교 운동장',
  crowd: { max: 30, exact: true, home: 0.55, away: 0.2, wear: 0.2, kids: 0.24 },
  show: { director: false, crowdfx: false, goal: false, sweep: false },
  sound: { bed: 40, beat: false, horn: [-14.2, -17], who: { mega: [-14.2, -17], coach: 'bench2', lead: 'chat1', knee: 'bench1', kidb: 'endR', gran: 'floor1', meal: 'chat2', kidg: 'near', gp: 'chat3', away: 'chat4' } },
  look: {
    sky: { top: '#4F9BE0', horizon: '#CFE4F0', bottom: '#D9D2BC', sun: { dir: [0.62, 0.46, -0.42], color: '#FFF1CF', intensity: 2.6 }, clouds: 0.45 },
    key: { dir: [0.66, 0.6, 0.34] },
    ground: { colors: ['#CAB088', '#B5976A'], outer: '#C1A77E' },
    lineColor: '#FBF8F0',
    fog: { color: '#CFDDE4', near: 78, far: 300 },
    lightColor: '#FFF2D6',
    ambient: { sky: '#C2DAF2', ground: '#A98B60', intensity: 0.86 },
    rim: { color: '#FFEBC4', intensity: 0.7 },
  },
  ground: { yard: { mottle: 1.5, wear: 1.2, rake: 26, stones: 420, edge: 'sand' }, lines: { wobble: 0.055, gap: 0.03, width: 0.11 } },
  goal: 'venue_goal',
  edge: { prop: 'venue_tyres', step: 4 },
  props: [
    ['venue_school', 0, -43, 0, { g: 'backdrop' }],
    ['venue_platform', 4.5, -24.6, 0, { g: 'theme' }],
    ['venue_town', 4, -92, 0, { g: 'backdrop', s: 1.25 }],
    ['venue_town', -96, -20, Q, { g: 'backdrop', s: 1.1 }],
    ['venue_town', 98, -14, -Q, { g: 'backdrop', s: 1.1 }],
    ['venue_poles', -13.6, -18.6, 0, { g: 'theme', cloth: true }],
    ['venue_table', -14.2, -17.0, 0.05, { g: 'theme', blob: [1.1, 0.5] }],
    ['venue_bench', -6.8, -17.4, 0.02, { g: 'theme' }],
    ['venue_bench', 7.4, -17.4, -0.03, { g: 'theme' }],
    ['venue_bags', -4.6, -17.1, 0.35, { g: 'theme', blob: [0.95, 0.62] }],
    ['venue_bag', 9.3, -17.2, -0.4, { g: 'theme', blob: [0.6, 0.4] }],
    ['venue_cones', 12.4, -17.1, 0.1, { g: 'theme' }],
    ['venue_bicycle', -20.4, -18.3, 0.35, { g: 'theme', blob: [0.9, 0.24] }],
    ['venue_bicycle_b', -18.9, -18.7, 0.5, { g: 'theme', blob: [0.9, 0.24], min: 6 }],
    ['venue_bicycle', 19.0, -18.5, -0.55, { g: 'theme', blob: [0.9, 0.24], min: 14 }],
    ['venue_bicycle_b', 20.3, -18.1, -0.35, { g: 'theme', blob: [0.9, 0.24], min: 22 }],
    ['venue_chinup', 17.6, -22.6, 0, { g: 'theme' }],
    ['grass_tree_a', -25.5, -23.5, 0.4, { g: 'theme', s: 1.05 }],
    ['grass_tree_b', -31, -30, 1.9, { g: 'theme', s: 1.2 }],
    ['grass_tree_a', -20.5, -31, 2.7, { g: 'theme', s: 0.95 }],
    ['grass_tree_b', 25.6, -25.5, 0.9, { g: 'theme', s: 1.1 }],
    ['grass_tree_a', 32, -29, 2.2, { g: 'theme', s: 1.2 }],
    ['grass_tree_b', 33, -12, 0.2, { g: 'theme', s: 1.1 }],
    ['grass_tree_a', 34.5, 3, 1.2, { g: 'theme', s: 1.15 }],
    ['grass_tree_a', -33, -13, 3.1, { g: 'theme', s: 1.1 }],
    ['grass_tree_b', -34.5, 2, 1.4, { g: 'theme', s: 1.2 }],
    ['grass_bush', -28.4, -19.4, 0, { g: 'theme' }],
    ['grass_bush', 29.2, -19.6, 0.9, { g: 'theme' }],
    ['grass_bush', -31, 10, 0.7, { g: 'theme' }],
    ['grass_bush', 31.4, 11.5, 2.1, { g: 'theme' }],
    // 카메라 쪽(+z)과 두 끝: 낮은 울타리, 길 건너 나무와 마을. 축하 · 컷인 · 다시 보기의 카메라가 어느 쪽을 봐도 빈 땅이 아니다.
    // 울타리는 넘어다볼 만큼 낮고, 나무는 경기 카메라(z 33 m 까지)보다 뒤에 있어 경기 화면에는 들지 않는다
    ...NEAR_HEDGE,
    ['venue_town', -6, 92, Math.PI, { g: 'backdrop', s: 1.25 }],
    ['grass_tree_b', -35.5, 15.5, 2.6, { g: 'theme', s: 1.15 }],
    ['grass_tree_b', 35.8, 16.5, 0.5, { g: 'theme', s: 1.2 }],
    ['grass_tree_a', -31, 30, 1.7, { g: 'theme', s: 1.1 }],
    ['grass_tree_a', -17.5, 38.5, 0.3, { g: 'theme', s: 1.15 }],
    ['grass_tree_b', -5, 40, 2.2, { g: 'theme', s: 1.15 }],
    ['grass_tree_a', 7.5, 38.5, 2.9, { g: 'theme', s: 1.05 }],
    ['grass_tree_b', 19.5, 39.5, 1.1, { g: 'theme', s: 1.2 }],
    ['grass_tree_a', 32, 31, 0.8, { g: 'theme', s: 1.15 }],
  ],
  cloth: { texts: ['{nick} 힘내라!', '{dong} 조기축구회', '오늘도 다치지 말고 즐겁게', '{dong} 이겨라!'], ink: ['#1F4E8C', '#B5322B', '#2B2B2B', '#2E6B3F'] },
  people: [
    { id: 'bench1', kind: 'bench', x: -6.8, z: -17.4, yaw: 0.02, cap: 3, w: 1 },
    { id: 'chat1', kind: 'stand', x: 0.6, z: -17.2, yaw: 0, cap: 4, w: 2 },
    { id: 'table', kind: 'stand', x: -16.6, z: -17.3, yaw: 0.25, cap: 3, w: 3 },
    { id: 'floor1', kind: 'floor', x: 3.9, z: -16.7, yaw: 0, cap: 3, w: 3 },
    { id: 'bench2', kind: 'bench', x: 7.4, z: -17.4, yaw: -0.03, cap: 3, w: 4 },
    { id: 'chat2', kind: 'stand', x: 15.6, z: -17.3, yaw: -0.1, cap: 4, w: 5 },
    { id: 'chat3', kind: 'stand', x: -10.2, z: -17.6, yaw: 0.08, cap: 3, w: 6 },
    { id: 'endL', kind: 'stand', x: -27.2, z: -7.6, yaw: Q, cap: 3, w: 6 },
    { id: 'endR', kind: 'stand', x: 27.2, z: -6.4, yaw: -Q, cap: 3, w: 6 },
    { id: 'near', kind: 'floor', x: -9, z: 17.2, yaw: Math.PI, cap: 3, w: 7 },
    { id: 'chat4', kind: 'stand', x: 21.8, z: -17.0, yaw: -0.35, cap: 3, w: 7 },
  ],
};

const V1 = {
  tier: 1, id: 'park', name: '{city} 지역 구장',
  crowd: { max: 300, exact: false, home: 0.5, away: 0.22, wear: 0.4, kids: 0.16 },
  show: { director: false, crowdfx: false, goal: false, sweep: false },
  sound: { bed: 40, beat: false, horn: [-30.2, -9.5], who: { mega: 'tent', coach: 'bench2', lead: 'bench1', knee: 'railL', kidb: 'R1', gran: 'railR', meal: 'L1', kidg: 'near1', gp: 'near2', away: 'R2' } },
  look: {
    sky: { top: '#3F8FDD', horizon: '#D8EAF0', bottom: '#C9D6B8', sun: { dir: [0.35, 0.72, -0.5], color: '#FFF6E0', intensity: 2.6 }, clouds: 0.35 },
    key: { dir: [0.45, 0.78, 0.44] },
    ground: { colors: ['#A9805A', '#96704C'], outer: '#7A9455' },
    lineColor: '#E6E3DA',
    fog: { color: '#CFE0E0', near: 80, far: 300 },
    lightColor: '#FFF6E2',
    ambient: { sky: '#C6DEF4', ground: '#8A8A5C', intensity: 0.86 },
    rim: { color: '#FFF0D0', intensity: 0.7 },
  },
  ground: { yard: { mottle: 0.75, wear: 0.7, rake: 10, stones: 160, edge: 'grass' }, lines: null },
  goal: 'venue_goal',
  edge: { prop: 'venue_rail', step: 4, skip: [[-10, -15.35], [10, -15.35]] },
  props: [
    ['venue_stand', -9.4, -18.6, 0, { g: 'stadium' }],
    ['venue_stand', 9.4, -18.6, 0, { g: 'stadium' }],
    ['venue_stand', -21.8, -18.6, 0, { g: 'stadium', min: 100 }],
    ['venue_stand', 21.8, -18.6, 0, { g: 'stadium', min: 100 }],
    ['venue_shopboard', -10, -15.32, 0, { g: 'kit', board: 0 }],
    ['venue_shopboard', 10, -15.32, 0, { g: 'kit', board: 1 }],
    ['venue_postboard', 0, -18.9, 0, { g: 'stadium', post: true }],
    ['cornerflag', -23.9, -14.9, 0, { g: 'kit' }],
    ['cornerflag', -23.9, 14.9, 0, { g: 'kit' }],
    ['cornerflag', 23.9, -14.9, Math.PI, { g: 'kit' }],
    ['cornerflag', 23.9, 14.9, Math.PI, { g: 'kit' }],
    ['venue_bench', -3.5, -16.9, 0, { g: 'theme' }],
    ['venue_bench', 3.5, -16.9, 0, { g: 'theme' }],
    ['venue_bags', -5.7, -16.8, 0.3, { g: 'theme', blob: [0.95, 0.62] }],
    ['venue_cones', 5.9, -16.8, 0.1, { g: 'theme' }],
    ['venue_tent', -30.6, -9.5, Q, { g: 'theme' }],
    ['venue_table', -30.2, -9.5, Q, { g: 'theme' }],
    ['venue_bicycle', 28.6, -13.6, 1.2, { g: 'theme', blob: [0.5, 0.7] }],
    ['venue_bicycle_b', 29.4, -12.4, 1.35, { g: 'theme', blob: [0.5, 0.7] }],
    ['venue_lamp', -28.6, -16.4, 0, { g: 'stadium' }],
    ['venue_lamp', 28.6, -16.4, 0, { g: 'stadium' }],
    ['venue_town', 0, -84, 0, { g: 'backdrop', s: 1.25 }],
    ['venue_town', -98, -16, Q, { g: 'backdrop', s: 1.1 }],
    ['venue_town', 98, -20, -Q, { g: 'backdrop', s: 1.1 }],
    ['grass_tree_a', -14, -29, 0.4, { g: 'theme', s: 1.25 }],
    ['grass_tree_b', -5.5, -31, 1.9, { g: 'theme', s: 1.3 }],
    ['grass_tree_a', 5, -29.5, 2.7, { g: 'theme', s: 1.2 }],
    ['grass_tree_b', 14.5, -31, 0.9, { g: 'theme', s: 1.3 }],
    ['grass_tree_a', 24, -29, 2.2, { g: 'theme', s: 1.25 }],
    ['grass_tree_b', -24, -30.5, 0.2, { g: 'theme', s: 1.3 }],
    ['grass_tree_a', 36, -15, 1.2, { g: 'theme', s: 1.2 }],
    ['grass_tree_b', 37, 4, 1.2, { g: 'theme', s: 1.2 }],
    ['grass_tree_a', -37, -18, 3.1, { g: 'theme', s: 1.2 }],
    ['grass_tree_b', -37.5, 3, 1.4, { g: 'theme', s: 1.2 }],
    ['grass_bush', -20, -26.5, 0, { g: 'theme' }],
    ['grass_bush', 0, -26, 0.9, { g: 'theme' }],
    ['grass_bush', 19, -26.5, 2.1, { g: 'theme' }],
    // 카메라 쪽과 두 끝 (V0 의 설명과 같다)
    ...NEAR_HEDGE,
    ['venue_town', 10, 94, Math.PI, { g: 'backdrop', s: 1.25 }],
    ['grass_tree_a', -37, 17, 2.6, { g: 'theme', s: 1.2 }],
    ['grass_tree_a', 37.5, 18, 0.5, { g: 'theme', s: 1.2 }],
    ['grass_tree_b', -31, 31, 1.7, { g: 'theme', s: 1.25 }],
    ['grass_tree_b', -19, 38.5, 0.3, { g: 'theme', s: 1.2 }],
    ['grass_tree_a', -6.5, 39.5, 2.2, { g: 'theme', s: 1.2 }],
    ['grass_tree_b', 6, 38.5, 2.9, { g: 'theme', s: 1.25 }],
    ['grass_tree_a', 18.5, 39.5, 1.1, { g: 'theme', s: 1.15 }],
    ['grass_tree_b', 31.5, 32, 0.8, { g: 'theme', s: 1.25 }],
  ],
  boards: { kind: 'shop', count: 2 },
  people: [
    { id: 'bench1', kind: 'bench', x: -3.5, z: -16.9, yaw: 0, cap: 3, w: 1 },
    { id: 'bench2', kind: 'bench', x: 3.5, z: -16.9, yaw: 0, cap: 3, w: 1 },
    { id: 'stand', kind: 'seats', prop: 'venue_stand', share: 0.72, w: 2 },
    { id: 'railL', kind: 'stand', x: -18.4, z: -16.9, yaw: 0, cap: 5, w: 3, max: 99 },
    { id: 'railR', kind: 'stand', x: 18.4, z: -16.9, yaw: 0, cap: 5, w: 3, max: 99 },
    { id: 'tent', kind: 'stand', x: -28.4, z: -12.3, yaw: Q, cap: 4, w: 4 },
    { id: 'L1', kind: 'stand', x: -27.0, z: -5.2, yaw: Q, cap: 14, w: 5, rows: 2 },
    { id: 'R1', kind: 'stand', x: 27.0, z: -5.6, yaw: -Q, cap: 16, w: 5, rows: 2 },
    { id: 'L2', kind: 'stand', x: -27.0, z: 6.6, yaw: Q, cap: 16, w: 6, rows: 2 },
    { id: 'R2', kind: 'stand', x: 27.0, z: 6.2, yaw: -Q, cap: 16, w: 6, rows: 2 },
    { id: 'near1', kind: 'floor', x: -12, z: 17.2, yaw: Math.PI, cap: 5, w: 7 },
    { id: 'near2', kind: 'floor', x: 9, z: 17.4, yaw: Math.PI, cap: 5, w: 7 },
  ],
};

// 시민 운동장의 보조구장 (떡케이크 리그). 소품은 모두 앞의 두 구장의 것이다: 관중석이 먼 쪽을 끝에서 끝까지 두 단으로 채우고 두 골문 뒤에도 하나씩 선다.
// 늦은 오후의 낮은 햇빛, 결이 보이는 잔디(골문 앞은 흙), 광고판 여섯, 조명탑 넷. 뒤의 네 칸은 앞 단의 등 뒤에 올려 앉힌다(y): 밑은 앞 단이 가린다
const V2 = {
  tier: 2, id: 'civic', name: '{city} 시민 운동장 보조구장',
  crowd: { max: 900, exact: false, home: 0.56, away: 0.2, wear: 0.55, kids: 0.12 },
  show: { director: false, crowdfx: false, goal: false, sweep: false },
  sound: { bed: 40, beat: false, horn: [0, -18.9], who: { mega: [0, -18.9], coach: 'bench2', lead: 'bench1', knee: 'L1', kidb: 'R1', gran: 'near2', meal: 'L2', kidg: 'near1', gp: 'near3', away: 'R2' } },
  look: {
    sky: { top: '#4A8AD0', horizon: '#F6DDB4', bottom: '#CDC49A', sun: { dir: [-0.62, 0.42, -0.46], color: '#FFE2AE', intensity: 2.7 }, clouds: 0.4 },
    key: { dir: [-0.6, 0.62, 0.44] },
    ground: { colors: ['#6A9E4E', '#598C44'], outer: '#7A9A52' },
    lineColor: '#F4F2E6',
    fog: { color: '#E6D9C0', near: 86, far: 310 },
    lightColor: '#FFEBC8',
    ambient: { sky: '#D3DCEB', ground: '#8C8F5C', intensity: 0.84 },
    rim: { color: '#FFE0AE', intensity: 0.85 },
  },
  ground: { yard: { mottle: 0.7, wear: 0.95, rake: 0, stones: 40, edge: 'grass', turf: { stripe: 1.09, band: 4, blades: 5200, bare: 26, soil: '#B59468' } }, lines: null },
  goal: 'venue_goal',
  edge: { prop: 'venue_rail', step: 4, skip: [-18, -14, -10, -6, 6, 10, 14, 18].map((x) => [x, -15.35]) },
  props: [
    ...[-22, -9.6, 9.6, 22].flatMap((x) => [['venue_stand', x, -18.6, 0, { g: 'stadium' }], ['venue_stand', x, -22.24, 0, { g: 'stadium', y: 1.68 }]]),
    ['venue_stand', -28, -4, Q, { g: 'stadium' }],
    ['venue_stand', 28, -4, -Q, { g: 'stadium' }],
    ...[-17.12, -12, -6.88, 6.88, 12, 17.12].map((x, i) => ['venue_shopboard', x, -15.32, 0, { g: 'kit', board: i }]),
    ['venue_postboard', 0, -18.9, 0, { g: 'stadium', post: true, s: 1.2 }],
    ['cornerflag', -23.9, -14.9, 0, { g: 'kit' }],
    ['cornerflag', -23.9, 14.9, 0, { g: 'kit' }],
    ['cornerflag', 23.9, -14.9, Math.PI, { g: 'kit' }],
    ['cornerflag', 23.9, 14.9, Math.PI, { g: 'kit' }],
    ['venue_bench', -4.4, -16.9, 0, { g: 'theme' }],
    ['venue_bench', 4.4, -16.9, 0, { g: 'theme' }],
    ['venue_bags', -6.6, -16.8, 0.3, { g: 'theme', blob: [0.95, 0.62] }],
    ['venue_cones', 6.8, -16.8, 0.1, { g: 'theme' }],
    ['venue_tent', -31.4, 9.2, Q, { g: 'theme' }],
    ['venue_table', -31, 9.2, Q, { g: 'theme' }],
    ['venue_lamp', -30.2, -16.2, 0, { g: 'stadium', s: 1.25 }],
    ['venue_lamp', 30.2, -16.2, 0, { g: 'stadium', s: 1.25 }],
    ['venue_lamp', -15.8, -27, 0, { g: 'stadium', s: 1.25 }],
    ['venue_lamp', 15.8, -27, 0, { g: 'stadium', s: 1.25 }],
    ['venue_town', 0, -84, 0, { g: 'backdrop', s: 1.25 }],
    ['venue_town', -98, -16, Q, { g: 'backdrop', s: 1.1 }],
    ['venue_town', 98, -20, -Q, { g: 'backdrop', s: 1.1 }],
    ['grass_tree_a', -31, -30, 0.4, { g: 'theme', s: 1.3 }],
    ['grass_tree_b', -22.5, -33, 1.9, { g: 'theme', s: 1.35 }],
    ['grass_tree_a', -7, -32, 2.7, { g: 'theme', s: 1.3 }],
    ['grass_tree_b', 6.5, -33, 0.9, { g: 'theme', s: 1.35 }],
    ['grass_tree_a', 23, -32.5, 2.2, { g: 'theme', s: 1.3 }],
    ['grass_tree_b', 32, -29, 0.2, { g: 'theme', s: 1.3 }],
    ['grass_tree_a', 39, -13, 1.2, { g: 'theme', s: 1.2 }],
    ['grass_tree_b', 39.5, 5, 1.2, { g: 'theme', s: 1.2 }],
    ['grass_tree_a', -39, -15, 3.1, { g: 'theme', s: 1.2 }],
    ['grass_tree_b', -39.5, 4, 1.4, { g: 'theme', s: 1.2 }],
    // 카메라 쪽과 두 끝 (V0 의 설명과 같다)
    ...NEAR_HEDGE,
    ['venue_town', 10, 94, Math.PI, { g: 'backdrop', s: 1.25 }],
    ['grass_tree_a', -38, 18, 2.6, { g: 'theme', s: 1.2 }],
    ['grass_tree_a', 38.5, 19, 0.5, { g: 'theme', s: 1.2 }],
    ['grass_tree_b', -31, 31, 1.7, { g: 'theme', s: 1.25 }],
    ['grass_tree_b', -19, 38.5, 0.3, { g: 'theme', s: 1.2 }],
    ['grass_tree_a', -6.5, 39.5, 2.2, { g: 'theme', s: 1.2 }],
    ['grass_tree_b', 6, 38.5, 2.9, { g: 'theme', s: 1.25 }],
    ['grass_tree_a', 18.5, 39.5, 1.1, { g: 'theme', s: 1.15 }],
    ['grass_tree_b', 31.5, 32, 0.8, { g: 'theme', s: 1.25 }],
  ],
  boards: { kind: 'shop', count: 6 },
  people: [
    { id: 'bench1', kind: 'bench', x: -4.4, z: -16.9, yaw: 0, cap: 3, w: 1 },
    { id: 'bench2', kind: 'bench', x: 4.4, z: -16.9, yaw: 0, cap: 3, w: 1 },
    { id: 'stand', kind: 'seats', prop: 'venue_stand', share: 0.88, w: 2 },
    { id: 'L1', kind: 'stand', x: -27.0, z: 7.2, yaw: Q, cap: 28, w: 3, rows: 2 },
    { id: 'R1', kind: 'stand', x: 27.0, z: 7.2, yaw: -Q, cap: 28, w: 3, rows: 2 },
    { id: 'L2', kind: 'stand', x: -27.0, z: -12.6, yaw: Q, cap: 10, w: 4, rows: 2 },
    { id: 'R2', kind: 'stand', x: 27.0, z: -12.6, yaw: -Q, cap: 10, w: 4, rows: 2 },
    { id: 'near1', kind: 'floor', x: -14, z: 17.2, yaw: Math.PI, cap: 6, w: 6 },
    { id: 'near2', kind: 'floor', x: 0, z: 17.4, yaw: Math.PI, cap: 6, w: 6 },
    { id: 'near3', kind: 'floor', x: 13, z: 17.2, yaw: Math.PI, cap: 6, w: 6 },
  ],
};

/** 단계 표. 차례는 상관없다(tier 로 찾는다) */
export const VENUES = Object.freeze([V0, V1, V2]);

const BY_TIER = new Map(VENUES.map((v) => [v.tier, v]));
export const venueRow = (tier) => BY_TIER.get(tier) || null;
/** 줄이 없는 단계 가운데 여기부터(핫케이크 리그)는 조명을 켠 저녁 경기다: gfx/stage/venue.js 의 litNight */
export const LIT_FROM = 3;

/** 줄이 없는 단계(핫케이크 리그부터)의 이름. 모습은 지금의 큰 경기장이고, 이름만 홈 구단의 도시를 단다 */
const BIG_NAME = '{city} 종합 운동장';

/** 구장의 이름: '상계동 학교 운동장'. club = 구장 주인 { city, dong }. 동네가 없는 구단(실업 리그부터)이 동네 리그까지 내려오면 도시를 적는다 */
export function venueName(tier, club) {
  const row = venueRow(tier);
  return (row ? row.name : BIG_NAME).replace(/\{(\w+)\}/g, (m, k) => (club && (club[k] || club.city)) || '').trim();
}

/** 관중 수 → 함성의 크기 0 … 1 (12명 0.17 · 30명 0.27 · 150명 0.49 · 300명 0.6 · 3천 명 1). 0명이면 0 */
export function crowdLoudness(n) {
  if (!(n > 0)) return 0;
  return Math.min(1, Math.pow(Math.log10(1 + n) / 3.5, 1.6) * 1.04);
}

/** 경기의 맥락 → 관중 소리 { n, loud, bed, beat, who { 이웃: [x, z] }, speaker [x, z] } | null. audio/index.js 가 load 에서 읽는다. 구장의 줄이 없으면 null (지금 소리 그대로) */
export function soundOf(context) {
  const v = context && context.venue, row = v ? venueRow(v.tier) : null;
  if (!row) return null;
  const n = Number.isFinite(v.crowd) ? Math.max(0, Math.round(v.crowd)) : 0, { bed, beat, horn, who } = row.sound, at = {};
  for (const [k, w] of Object.entries(who)) { const p = Array.isArray(w) ? w : row.people.find((x) => x.id === w); at[k] = Array.isArray(p) ? p : [p.x, p.z]; }
  return { n, loud: crowdLoudness(n), bed, beat, who: at, speaker: horn };
}
