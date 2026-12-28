// src/data/career/gear.js — 꾸밈 44개 (모자 · 유니폼 · 팔 · 문신 · 양말 · 신발), 상표 일곱, 로고와 문신의 그림, 세트, 글자 (docs/SHOP_SPEC.md 2 · 3장, 7.8). 담당 career.
//# allFunctionsCalledOnLoad
//
// 꾸밈은 모습만 바꾼다. src/sim 은 이 파일도 def.gear 도 읽지 않는다. 값은 게임 안의 코인이고 이 파일에만 있다 (진짜 돈 · 무작위 상자 · 기간 한정은 없다).
// 사고 입는 규칙은 src/career/gear.js, 그리기는 src/gfx/chars/gear.js, 무엇이 이번 판에 나오는지는 data/career/loop.js 의 SHIP 이 정한다.
// 상표의 이름은 wordplay.js 의 WP_BOOTS 하나뿐이다. 여기에는 농담 · 구호 · 색 · 로고만 둔다. 세는 검사는 tools/career/goods_check.mjs.
//
//   한 줄: { id, slot, brand, name, desc, price, need, gift, parts, tri, … }
//   price  코인. 0 이면 팔지 않고 해내면 받는다
//   need   살 수 있는 조건 null | ['lv' 레벨 | 'pop' 인기도 | 'm' 뛴 경기, 수]  (styles.js 와 같은 뜻)
//   gift   값 없이 받는 길 null | [[세는 것, 수] …]. 하나만 채우면 된다. 세는 것: 누적 수(state.gear.n)의 champ · kd · sv · g · a · st,
//          'first' 상점에 처음 들어감 · 'spon' 그 상표와 첫 계약 · 'S21' 모자 사냥
//   parts  assets/chars/gear.glb 의 조각 이름. 비어 있으면 질감에 칠만 한다. tri 는 더해지는 삼각형

import { wpThing } from './wordplay.js';

const deepFreeze = (o) => { for (const v of Object.values(o)) if (v && typeof v === 'object') deepFreeze(v); return Object.freeze(o); };

/** 상점의 자리 여섯과, 몸에 걸치는 칸 아홉 (state.gear.wear · def.gear). 문신만 칸이 넷이다: 오른팔 · 왼팔 · 다리 · 목 */
export const GEAR_SLOTS = Object.freeze(['hd', 'kt', 'ar', 'tt', 'sk', 'bt']);
export const WEAR_KEYS = Object.freeze(['hd', 'kt', 'ar', 'sk', 'bt', 'tR', 'tL', 'tG', 'tN']);
export const TATTOO_KEYS = Object.freeze(['tR', 'tL', 'tG', 'tN']);

// ── 상표 ──────────────────────────────────────────────────────────────────────
// logo: 24×24 칸의 그림. 그리는 차례 f 채우기 · s 선(굵기 w) · n 선(굵기 .9) · p 채우기 하나 더 · cut 바탕색으로 파내기 · dot 파낸 뒤 그림 색으로 다시 채우기.
// 신발에는 로고 하나만 놓는다. 나란한 줄 · 휘어진 갈고리 · 초승달 꼴 · 호랑이 줄무늬는 어디에도 쓰지 않는다 (2.2)

const brand = (id, bg, ink, joke, slogan, logo) => ({ id, name: wpThing(id).name, joke, slogan, bg, ink, logo });

export const BRANDS = deepFreeze([
  brand('boot_e', '#2E8B57', '#FFE9A8', '손수레에 싣고 다니며 파는 옷입니다.', '오늘도 골목을 돕니다.',
    { f: 'M2 7.2H16L14.8 11.8H3.2Z M5.2 6.4C5.2 3.2 7.8 2 9 2S12.8 3.2 12.8 6.4Z M10.5 16.8a1.5 1.5 0 1 1-3 0a1.5 1.5 0 1 1 3 0z', s: 'M13.6 16.8a4.6 4.6 0 1 1-9.2 0a4.6 4.6 0 1 1 9.2 0z M15 10.2H19.2L22.4 5.8', w: 2 }),
  brand('boot_g', '#1F6FB2', '#FFF6E0', '시골 버스 회사가 옷도 만듭니다.', '막차는 떠나도 멋은 남습니다.',
    { f: 'M5 2.2H19A2.6 2.6 0 0 1 21.6 4.8V18.4H2.4V4.8A2.6 2.6 0 0 1 5 2.2Z M4.4 18.4H8.4V22H4.4Z M15.6 18.4H19.6V22H15.6Z M.4 7.2H2.4V11.4H.4Z M21.6 7.2H23.6V11.4H21.6Z', cut: 'M4.8 7.4H19.2V12.2H4.8Z M8 4H16V5.8H8Z M7.9 15.4a1.5 1.5 0 1 1-3 0a1.5 1.5 0 1 1 3 0z M19.1 15.4a1.5 1.5 0 1 1-3 0a1.5 1.5 0 1 1 3 0z M9.8 14.8H14.2V16.2H9.8Z' }),
  brand('boot_c', '#FF7A8A', '#FFF1C2', '늘 발랄합니다.', '가만히 있으면 섭섭합니다.',
    { f: 'M16.3 7a4.3 4.3 0 1 1-8.6 0a4.3 4.3 0 1 1 8.6 0z M10.8 11a4.3 4.3 0 1 1-8.6 0a4.3 4.3 0 1 1 8.6 0z M21.8 11a4.3 4.3 0 1 1-8.6 0a4.3 4.3 0 1 1 8.6 0z M13 15.2a3.8 3.8 0 1 1-7.6 0a3.8 3.8 0 1 1 7.6 0z M18.6 15.2a3.8 3.8 0 1 1-7.6 0a3.8 3.8 0 1 1 7.6 0z M8 8h8v9H8z M9 18.2h6l-1.5 4.2h-3z', cut: 'M10.3 10.6a1 1 0 1 1-2 0a1 1 0 1 1 2 0z M15.7 10.6a1 1 0 1 1-2 0a1 1 0 1 1 2 0z M9.2 12.8Q12 13.6 14.8 12.8Q14 16 12 16Q10 16 9.2 12.8z' }),
  brand('boot_b', '#FF5A1F', '#FFFFFF', '"나이스 슛!"을 줄인 말입니다.', '일단 차고 봅니다.',
    { f: 'M11.2 .8L14.4 6.6L21.6 3.2L18.2 9.6L23.6 13.4L17.4 14.8L18.8 22.8L12.6 18.2L5.4 22L6.6 15.2L.4 12.2L6.2 9.2L3.4 2.8L9.6 6.4Z', cut: 'M16.6 12.1a4.4 4.4 0 1 1-8.8 0a4.4 4.4 0 1 1 8.8 0z', dot: 'M12.2 9.6L14.6 11.3L13.7 14.1H10.7L9.8 11.3Z' }),
  brand('boot_a', '#17324D', '#C8F03C', '"어디다 쏴?"라고 묻는데 연구소가 있습니다.', '정확히 계산했습니다. 아마도요.',
    { s: 'M2.4 21.8V11.6H21.6V21.8', w: 2.6, n: 'M8.8 12V21.8M15.2 12V21.8M2.4 16.8H21.6', f: 'M18.2 4.8a3 3 0 1 1-6 0a3 3 0 1 1 6 0z M9.8 7.2a1 1 0 1 1-2 0a1 1 0 1 1 2 0z M6.6 9a.7 .7 0 1 1-1.4 0a.7 .7 0 1 1 1.4 0z' }),
  brand('boot_d', '#1B1B22', '#F4F1E8', '"푸하!" 하고 웃는 하마입니다.', '하마터면 웃을 뻔했습니다.',
    { f: 'M6.6 1.8A2.5 2.5 0 0 1 9 4.3Q12 3.3 15 4.3A2.5 2.5 0 1 1 18.7 6.6Q19.4 8 19.6 9.6Q23 11.4 23 15.2Q23 22.6 12 22.6Q1 22.6 1 15.2Q1 11.4 4.4 9.6Q4.6 8 5.3 6.6A2.5 2.5 0 0 1 6.6 1.8Z', cut: 'M7.4 8.2Q8.8 6.4 10.2 8.2L9.6 8.9Q8.8 7.9 8 8.9Z M13.8 8.2Q15.2 6.4 16.6 8.2L16 8.9Q15.2 7.9 14.4 8.9Z M9.9 12a1 .8 0 1 1-2 0a1 .8 0 1 1 2 0z M16.1 12a1 .8 0 1 1-2 0a1 .8 0 1 1 2 0z M4 14.8Q12 17 20 14.8Q19.2 20.8 12 20.8Q4.8 20.8 4 14.8Z', dot: 'M7.6 15.7L10.4 16.1V18.2H7.8Z M16.4 15.7L13.6 16.1V18.2H16.2Z' }),
  brand('boot_f', '#F3EEE4', '#8A6A2F', '빨래가 날아간 것을 바람의 작품이라고 합니다.', '바람이 고른 옷입니다.',
    { f: 'M7.2 7.4L11.8 5.2Q14.2 7.2 16.4 4L21.2 4.6L23.4 10.2L19.6 12L18.4 10.4L20.2 20.2Q17.6 18.8 15.2 20.8Q12.6 22.6 9.6 21.4L8.4 13L6.8 14.4L3.6 11.6Z', s: 'M.8 2.6Q9 5.4 23 1.2', w: 1, p: 'M4.2 1.2H6.2V6.8H4.2Z' }),
]);

// ── 물건 ──────────────────────────────────────────────────────────────────────

const row = (slot) => (id, brandId, name, desc, price, need, gift, parts, tri, more = {}) => ({ id, slot, brand: brandId, name, desc, price, need, gift, parts, tri, ...more });
const hd = row('hd'), kt = row('kt'), ar = row('ar'), sk = row('sk'), bt = row('bt');
const tt = (id, name, desc, price, need, gift, at, art) => ({ id, slot: 'tt', brand: '', name, desc, price, need, gift, parts: [], tri: 0, at, art });
const ARM = ['tR', 'tL'], LIMB = ['tR', 'tL', 'tG'], ANY = ['tR', 'tL', 'tG', 'tN'];                                  // 문신을 붙일 수 있는 자리

export const GEAR = deepFreeze([
  // 머리. keepHair 머리카락을 누르지 않고 얹는다 · fringe 앞머리가 조금 보인다 · disc 원반처럼 난다 · clang 머리로 공을 맞히면 나는 소리와 높이
  hd('hd_rear', 'boot_e', '동네 모자', '골목 가게에서 가장 많이 팔린 초록 모자입니다.', 20, null, null, ['capA'], 240),
  hd('hd_visor', 'boot_g', '약수터 선캡', '아침 운동을 나온 분들이 가장 좋아하는 모자입니다.', 100, null, null, ['visor'], 120, { keepHair: true }),
  hd('hd_pot', 'boot_e', '양은 냄비', '머리로 공을 받으면 땡 하고 소리가 납니다.', 120, null, null, ['pot'], 200, { clang: ['post_clang', 1.6] }),
  hd('hd_straw', 'boot_e', '밀짚모자', '논일을 하다가 그대로 경기장에 왔습니다.', 140, null, [['S21', 1]], ['straw'], 220, { disc: true }),
  hd('hd_pop', 'boot_c', '팝콘 머리띠', '머리 위에 팝콘이 한가득 피어 있습니다.', 180, null, null, ['popband'], 180, { keepHair: true }),
  hd('hd_nice', 'boot_b', '뻥 모자', '멀리서도 한눈에 들어오는 주황색 모자입니다.', 200, null, [['first', 1]], ['capA'], 240),
  hd('hd_lab', 'boot_a', '안테나 모자', '안테나가 어디와 통하는지는 비밀입니다.', 200, null, [['first', 1]], ['capA', 'antenna'], 264),
  hd('hd_back', 'boot_d', '거꾸로 모자', '챙을 뒤로 돌려 썼습니다.', 220, null, [['first', 1]], ['capB'], 240, { fringe: true }),
  hd('hd_gat', 'boot_g', '선비의 갓', '넘어지면 넓은 챙이 빙글빙글 돌며 날아갑니다.', 0, null, [['champ', 1]], ['gat'], 264, { disc: true }),
  hd('hd_lux', 'boot_f', '금실 모자', '한 올 한 올 손으로 꿰맸다고 합니다.', 1800, ['pop', 12], null, ['capA'], 240),
  // 유니폼. 색은 구단의 것이고 우리 팀 다섯 명이 함께 입는다. shift 앞면의 평균색이 민무늬에서 움직이는 크기(kitDistance)
  kt('kt_polo', 'boot_g', '깃 달린 유니폼', '구단의 색으로 깃과 단추를 달았습니다.', 220, null, null, ['collar'], 64, { shift: 0.041 }),
  kt('kt_pop', 'boot_c', '팝콘 유니폼', '구단의 색 위에 팝콘 무늬가 은은하게 깔립니다.', 320, null, null, [], 0, { shift: 0.050 }),
  kt('kt_burst', 'boot_b', '뻥 유니폼', '한가운데에서 큰 무늬가 시원하게 터져 나옵니다.', 360, null, null, [], 0, { shift: 0.059 }),
  kt('kt_grid', 'boot_a', '눈금 유니폼', '옆구리에 자처럼 눈금을 그렸습니다.', 560, ['lv', 6], null, [], 0, { shift: 0.053 }),
  kt('kt_half', 'boot_d', '반반 유니폼', '왼쪽과 오른쪽의 진하기가 서로 다릅니다.', 640, ['pop', 6], null, [], 0, { shift: 0.062 }),
  kt('kt_lux', 'boot_f', '무늬 짜임 유니폼', '가까이에서 봐야 보이는 무늬가 더 비쌉니다.', 3200, ['pop', 14], null, [], 0, { shift: 0.025 }),
  // 팔. left 왼팔에만 낀다
  ar('ar_towel', 'boot_e', '수건 손목 밴드', '이마의 땀도 닦을 수 있습니다.', 20, null, [['spon', 1]], ['rings'], 96),
  ar('ar_flower', 'boot_g', '꽃무늬 토시', '밭일에도 축구에도 잘 어울립니다.', 120, null, [['spon', 1]], [], 0),
  ar('ar_black', 'boot_d', '한쪽 검정 토시', '한쪽만 끼는 것이 멋이라고 합니다.', 160, null, null, [], 0, { left: true }),
  ar('ar_guard', 'boot_b', '팔뚝 아대', '팔뚝을 넓게 감싸는 주황색 아대입니다.', 180, null, [['spon', 1]], [], 0),
  ar('ar_lab', 'boot_a', '벌집 아대', '벌집처럼 생긴 칸이 팔뚝을 덮습니다.', 180, null, [['spon', 1]], [], 0),
  ar('ar_scale', 'boot_b', '용 비늘 아대', '팔뚝을 용의 비늘로 덮었습니다.', 1200, ['lv', 10], [['kd', 20], ['sv', 60]], ['rings'], 96),
  ar('ar_lux', 'boot_f', '금실 아대', '땀을 닦기에는 너무 비쌉니다.', 1400, ['pop', 11], null, ['rings'], 96),
  // 문신. 물로 붙이는 판박이라서 상표가 없다. 한 번 사면 맞는 자리 여러 곳에 함께 붙일 수 있다. art 는 TATTOOS 의 열쇠
  tt('tt_bolt', '번개', '큰 번개가 한 줄기 내려옵니다.', 60, null, [['first', 1]], ANY, 'bolt'),
  tt('tt_cloud', '구름', '옛 그림에 나오는 뭉게구름입니다.', 80, null, null, ANY, 'cloud'),
  tt('tt_wave', '파도', '큰 파도가 몸을 감고 올라옵니다.', 140, null, null, LIMB, 'wave'),
  tt('tt_plum', '매화', '추위 속에서 가장 먼저 피는 꽃입니다.', 200, null, null, LIMB, 'plum'),
  tt('tt_fire', '도깨비불', '밤길에서 도깨비가 들고 다니던 불입니다.', 260, ['m', 6], null, ANY, 'fire'),
  tt('tt_carp', '잉어', '거센 물살을 거슬러 오르는 물고기입니다.', 380, ['m', 12], null, LIMB, 'carp'),
  tt('tt_dragon', '용', '팔을 휘감고 어깨까지 올라가는 용입니다.', 1800, ['lv', 12], [['champ', 2]], ARM, 'dragon'),
  // 양말. 바탕은 언제나 구단 색이 60% 이상이다. bare 위에서 이만큼은 살색 · left 왼쪽에 곱하는 색 · dots 점의 지름과 수 · flame 불꽃의 갈래 수와 높이
  sk('sk_half', 'boot_d', '내려 신은 양말', '양말을 발목까지 내려 신습니다.', 60, null, null, [], 0, { bare: 0.55 }),
  sk('sk_odd', 'boot_c', '짝짝이 양말', '세탁기가 한 짝씩 먹어 버렸습니다.', 100, null, null, [], 0, { left: '#FFD37A' }),
  sk('sk_dot', 'boot_a', '오돌토돌 양말', '점의 개수를 아무도 끝까지 세지 못했습니다.', 120, null, null, [], 0, { dots: [5, 24], ink: '#C8F03C' }),
  sk('sk_fire', 'boot_b', '불꽃 양말', '발목에서 불꽃 무늬가 올라옵니다.', 120, null, null, [], 0, { flame: [5, 0.45], ink: '#FF5A1F' }),
  // 신발. color 바탕 · left 왼쪽에 곱하는 색 · lace 끈의 색(false 면 끈이 없다) · logo 로고의 색 · mark 하나뿐인 덧그림
  bt('bt_rear', 'boot_e', '시장 축구화', '왼쪽과 오른쪽의 색이 아주 조금 다릅니다.', 40, null, null, [], 0, { color: '#2E8B57', left: '#E6F2C8' }),
  bt('bt_gomu', 'boot_e', '검정 고무신', '할아버지가 신던 그 신발입니다.', 100, null, null, [], 0, { color: '#17171B', lace: false, mark: 'toeDot' }),
  bt('bt_bus', 'boot_g', '버스 축구화', '발등에 손님은 탈 수 없습니다.', 260, null, null, [], 0, { color: '#1F6FB2', mark: 'windows', ink: '#FFF6E0' }),
  bt('bt_rain', 'boot_c', '노란 장화', '비가 오지 않아도 신을 수 있습니다.', 300, null, null, ['cuffs'], 120, { color: '#FFD23C' }),
  bt('bt_pop', 'boot_c', '팝콘화', '세게 찰 때마다 팝콘이 튀어 오릅니다.', 380, ['lv', 3], null, [], 0, { color: '#FF7A8A', mark: 'popcorn', ink: '#FFFFFF' }),
  bt('bt_nice', 'boot_b', '뻥 축구화', '이름은 뻥이지만 뻥 차는 소리는 진짜입니다.', 600, ['lv', 4], null, [], 0, { color: '#FF5A1F', logo: '#FFFFFF' }),
  bt('bt_lab', 'boot_a', '이천 시간 축구화', '연구원이 이천 시간 동안 끈만 묶었습니다.', 800, ['m', 14], null, [], 0, { color: '#17324D', lace: '#C8F03C', logo: '#C8F03C' }),
  bt('bt_horse', 'boot_d', '하마 축구화', '발을 구를 때마다 하마가 웃는 것 같습니다.', 880, ['pop', 7], null, [], 0, { color: '#1B1B22', logo: '#F4F1E8', mark: 'teeth' }),
  bt('bt_gold', 'boot_b', '금빛 뻥 축구화', '해낸 사람에게만 보내는 신발입니다.', 0, null, [['g', 20], ['a', 20], ['st', 80], ['sv', 80]], [], 0, { color: '#E2B23A', logo: '#FFFFFF' }),
  bt('bt_lux', 'boot_f', '비눗방울 구두', '세게 찰 때마다 비눗방울이 피어오릅니다.', 3800, ['pop', 16], null, [], 0, { color: '#F3EEE4', mark: 'rim', ink: '#8A6A2F' }),
]);

const BY = new Map(GEAR.map((x) => [x.id, x]));
const BRAND_BY = new Map(BRANDS.map((x) => [x.id, x]));
export const gearOf = (id) => BY.get(id) || null;
export const gearIn = (slot) => GEAR.filter((x) => x.slot === slot);
export const brandOf = (id) => BRAND_BY.get(id) || null;
/** 상점의 자리 밖에서 부르는 이름: '용 값이 모였습니다' 가 아니라 '용 문신 값이 모였습니다' */
export const gearName = (x) => (x.slot === 'tt' ? `${x.name} 문신` : x.name);

/** 상점에 처음 들어가면 모자 셋 가운데 하나를 고르고, 번개 문신이 오른팔에 함께 붙는다 */
export const FIRST_GIFT = deepFreeze({ pick: ['hd_nice', 'hd_lab', 'hd_back'], also: 'tt_bolt', at: 'tR' });

// ── 세트: 모은 것으로 센다. 함께 입지 않아도 된다 ─────────────────────────────

/** 세트의 상: 물건 값의 30%를 10 단위로 내림, 가장 많아도 150. 한 번만 준다 */
export const SET_RULE = deepFreeze({ part: 0.3, step: 10, max: 150 });
const set = (brandId, kind, items) => {
  const full = items.reduce((a, id) => a + BY.get(id).price, 0);
  return { id: `${brandId}.${kind}`, brand: brandId, kind, items, price: full, coin: Math.min(SET_RULE.max, Math.floor((full * SET_RULE.part) / SET_RULE.step + 1e-9) * SET_RULE.step) };
};
/** kind 's' 작은 세트 | 'l' 전체 세트. 빨래날아가에는 작은 세트가 없다 (글 career.gear.set.lux) */
export const SETS = deepFreeze([
  set('boot_e', 's', ['hd_rear', 'ar_towel', 'bt_rear']),
  set('boot_e', 'l', ['hd_pot', 'hd_straw', 'ar_towel', 'bt_gomu']),
  set('boot_g', 's', ['hd_visor', 'ar_flower', 'kt_polo']),
  set('boot_g', 'l', ['hd_visor', 'ar_flower', 'kt_polo', 'bt_bus']),
  set('boot_c', 's', ['hd_pop', 'sk_odd', 'bt_rain']),
  set('boot_c', 'l', ['hd_pop', 'sk_odd', 'kt_pop', 'bt_pop']),
  set('boot_b', 's', ['hd_nice', 'ar_guard', 'sk_fire']),
  set('boot_b', 'l', ['hd_nice', 'ar_guard', 'kt_burst', 'bt_nice']),
  set('boot_a', 's', ['hd_lab', 'ar_lab', 'sk_dot']),
  set('boot_a', 'l', ['hd_lab', 'ar_lab', 'kt_grid', 'bt_lab']),
  set('boot_d', 's', ['hd_back', 'ar_black', 'sk_half']),
  set('boot_d', 'l', ['hd_back', 'ar_black', 'kt_half', 'bt_horse']),
  set('boot_f', 'l', ['hd_lux', 'ar_lux', 'kt_lux', 'bt_lux']),
]);

// ── 상대의 차림 (career/gear.js foeGear): hash('gear', 씨앗, 시즌, 구단) 만으로 고른다. 단계 0 … 5, 그 위는 5 와 같다 ──
// ace 에이스가 걸치는 자리(배열이면 그 가운데 하나) · more 더 걸치는 사람 수 · each 그 사람의 물건 수 · brands 고르는 상표. 문신에는 상표가 없다.
// 동료는 유니폼만 나와 함께 입는다. 상대 에이스는 내가 쓴 모자와 같은 것을 쓰지 않는다

const ALL_SIX = ['boot_e', 'boot_g', 'boot_c', 'boot_b', 'boot_a', 'boot_d'];
export const FOE_GEAR = deepFreeze([
  { ace: ['hd', 'ar'], more: 1, each: 1, brands: ['boot_e', 'boot_g'] },
  { ace: ['hd', ['sk', 'tt']], more: 1, each: 1, brands: ['boot_e', 'boot_g', 'boot_c'] },
  { ace: ['hd', 'bt'], more: 2, each: 1, brands: ['boot_b', 'boot_a', 'boot_d'] },
  { ace: ['hd', 'tt', 'bt'], more: 2, each: 2, brands: ALL_SIX },
  { ace: ['hd', 'tt', 'bt'], more: 3, each: 2, brands: ALL_SIX },
  { ace: ['hd', 'tt', 'bt', 'ar'], more: 4, each: 2, brands: ALL_SIX },
]);
export const FOE_NEVER = deepFreeze(['hd_gat', 'bt_gold']);

// ── 그림의 수 ─────────────────────────────────────────────────────────────────

/** 유니폼: 앞면의 평균색이 민무늬에서 limit 넘게 움직이면 깃과 로고만 바꾼다 (career.gear.kitLite). soft · deep 은 구단 첫 색에서 옮기는 몫 */
export const KIT_LOOK = deepFreeze({ limit: 0.065, soft: 0.05, deep: 0.10, gold: '#C9A24A', logo: { chest: 15, back: 9 } });

/** 문신: 색 하나. 밝은 살에는 light, 짙은 살에는 dark. 살과의 밝기 차이 · 테두리 · 가장 가는 선(픽셀) */
export const TATTOO_INK = deepFreeze({ light: '#22304E', dark: '#120D18', contrast: 0.35, edge: 1.5, thin: 3 });

/** 모자가 움직이는 때 다섯 (3.5). 규칙은 모른다: 그림이 사건을 듣고, 시간은 worldDt 다. up m · tilt 도(뒤로는 음수) · ticks 다시 쓰는 때 */
export const HAT_MOVE = deepFreeze({
  line: [1.665, 1.715], inset: 0.97,                         // 모자 선: 뒤통수와 이마의 높이. 걸친 머리카락은 바깥 면의 이만큼 안으로
  fall: { side: 2.2, up: 4.2, body: 0.5, spin: 9, g: 9.8, bounce: 0.3, back: 18 },
  disc: { spin: 14, g: 5.4 },
  bump: { up: 0.08, tilt: 12, ticks: 16 },
  head: { up: 0.12, tilt: 0, ticks: 20 },
  shot: { up: 0.06, tilt: -10, ticks: 14, charge: 0.5 },
  goal: { up: 0.55, at: 24, ticks: 48 },                     // 세리머니의 화면은 머리 위로 0.6 m 까지만 보인다: 그 안에서 던지고 받는다
  most: 3, others: 360,                                      // 함께 나는 수, 내 선수가 아닌 사람의 모자가 다시 날 때까지의 틱
});

/** 신발에서 튀는 조각 (3.6). 어떤 기술이 나와도 지우지 않는다. shape 는 gfx/fx/particles.js 의 모양, move 는 움직임의 이름, life 초 */
export const BOOT_FX = deepFreeze({
  when: { shot: { n: 10, charge: 0.5 }, clear: { n: 8 }, pass: { n: 8, dist: 25 }, slide: { n: 8 } }, life: 0.4,
  of: {
    bt_rear: { shape: 'dot', color: '#A58B63', move: 'low' },
    bt_gomu: { shape: 'dot', color: '#A58B63', move: 'low' },
    bt_bus: { shape: 'shard', color: '#FFF6E0', move: 'flutter' },
    bt_rain: { shape: 'dot', color: '#7CC8F2', move: 'drop' },
    bt_pop: { shape: 'dot', color: '#FFF1C2', move: 'up', group: 3 },
    bt_nice: { shape: 'star', color: '#FF5A1F', move: 'back' },
    bt_lab: { shape: 'ring', color: '#C8F03C', move: 'grow' },
    bt_horse: { shape: 'dot', color: '#1B1B22', edge: '#FFFFFF', move: 'back' },
    bt_gold: { shape: 'star', color: '#F2CE63', move: 'up' },
    bt_lux: { shape: 'ring', color: '#FFFFFF', alpha: 0.6, move: 'float', life: 1.2 },
  },
});

/** 문신의 그림: 38×62 칸. 그리는 차례 s 선(굵기 w) · f 채우기 · cut 살색으로 파내기 · dot 다시 채우기 */
export const TATTOOS = deepFreeze({
  bolt: { f: 'M24 1L7 27H17L10 42H18L9 61L33 32H23L29 18H20L30 1Z' },
  cloud: { s: 'M4 12C10 2 24 2 26 11C27 18 17 20 16 13C16 10 19 9 20 11M34 30C28 20 14 20 12 29C11 36 21 38 22 31C22 28 19 27 18 29M4 48C10 38 24 38 26 47C27 54 17 56 16 49C16 46 19 45 20 47', w: 4, f: 'M2 14H9L4 17Z M36 32H29L34 35Z M2 50H9L4 53Z' },
  wave: { s: 'M3 57.8C8 54 13 54 18 57.2C23.4 60.4 30 60 35.8 55.6', w: 3.4, f: 'M1.6 47C-.4 26 8.4 4.6 24.4 3C33.6 2.2 38.4 9.2 36 16.2C34.2 21.4 28.2 22.6 25.2 19C28.8 19.4 31.2 16.8 30 13.8C28.4 10.2 22.8 11 20 16.2C15.6 24.6 18.8 34.6 28 37.8C31.4 39 34.6 38.8 37.4 37.8V47.6C27 52.8 11 52.6 1.6 47ZM31.4 27a2.3 2.3 0 1 1 4.6 0a2.3 2.3 0 1 1-4.6 0zM25.6 29.4a1.7 1.7 0 1 1 3.4 0a1.7 1.7 0 1 1-3.4 0zM3.2 8.4a2 2 0 1 1 4 0a2 2 0 1 1-4 0z', cut: 'M8 42C5.8 28 10.4 15 20 9.4C13 17.4 10.6 31.6 16.6 41.6C19.4 45.4 24.6 46.6 30.4 45C22.6 49 12.6 48 8 42Z' },
  plum: { s: 'M8 61C12 48 24 42 20 28C18 20 22 12 30 4M19 40C12 36 8 32 6 26', w: 3.4, f: 'M28 8m-4 0a4 4 0 1 1 8 0a4 4 0 1 1-8 0 M22 13m-4 0a4 4 0 1 1 8 0a4 4 0 1 1-8 0 M33 14m-4 0a4 4 0 1 1 8 0a4 4 0 1 1-8 0 M24 20m-4 0a4 4 0 1 1 8 0a4 4 0 1 1-8 0 M31 20m-4 0a4 4 0 1 1 8 0a4 4 0 1 1-8 0 M7 18m-3.5 0a3.5 3.5 0 1 1 7 0a3.5 3.5 0 1 1-7 0 M3.5 23m-3.5 0a3.5 3.5 0 1 1 7 0a3.5 3.5 0 1 1-7 0 M11 23m-3.5 0a3.5 3.5 0 1 1 7 0a3.5 3.5 0 1 1-7 0 M5 28m-3.5 0a3.5 3.5 0 1 1 7 0a3.5 3.5 0 1 1-7 0 M10 28m-3.5 0a3.5 3.5 0 1 1 7 0a3.5 3.5 0 1 1-7 0 M27 44m-3 0a3 3 0 1 1 6 0a3 3 0 1 1-6 0', cut: 'M30 15a2.4 2.4 0 1 1-4.8 0a2.4 2.4 0 1 1 4.8 0z M9.2 24a2 2 0 1 1-4 0a2 2 0 1 1 4 0z' },
  fire: { f: 'M19 1C22 12 33 16 32 30C38 26 37 20 36 17C40 34 34 46 26 50C31 44 28 37 23 34C24 41 19 42 18 47C10 44 11 36 14 31C8 34 7 40 9 46C0 38 0 26 7 19C7 24 9 26 12 26C10 16 20 12 19 1Z M20 50C25 53 24 59 19 62C14 59 14 54 20 50Z' },
  carp: { f: 'M12.6 8.6C13.4 3.4 25.8 3.4 26.6 8.6C30.4 14.6 31 24 28 31.6C26 36.6 24.4 40.4 24.6 45L17.6 45.6C17.4 40.4 13 35.8 10.8 30.4C8 23.4 9 14.4 12.6 8.6ZM25.2 42.6C25.8 50.8 31 56.6 37 59C30.4 62 23.6 60 19.8 54.4C15.4 59.4 7.6 59.6 2.4 54.6C9.6 54.4 15.6 49.6 17 42.6ZM28.4 16.4C33.8 15.4 38 19.6 38 26.6C33.4 28 28.6 26 26.4 22ZM12.8 22C10.6 26 5.8 28 1.2 26.6C1.2 19.6 5.4 15.4 10.8 16.4ZM27.4 32C31.6 32.4 33.4 35.8 33 39.6C29.4 39.6 26.4 37.8 24.8 34.8ZM14.4 34.8C12.8 37.8 9.8 39.6 6.2 39.6C5.8 35.8 7.6 32.4 11.8 32ZM24 5.4C27.4 2.8 31.6 3 32.4 6.4C33 9 31.4 10.4 30 10.2C31 8.6 30.4 6.6 28.4 6.6C27 6.6 26.4 7.4 26 8.4ZM13.2 8.4C12.8 7.4 12.2 6.6 10.8 6.6C8.8 6.6 8.2 8.6 9.2 10.2C7.8 10.4 6.2 9 6.8 6.4C7.6 3 11.8 2.8 15.2 5.4Z', cut: 'M14.05 9a1.35 1.35 0 1 1 2.7 0a1.35 1.35 0 1 1-2.7 0zM22.45 9a1.35 1.35 0 1 1 2.7 0a1.35 1.35 0 1 1-2.7 0zM10.2 17.4Q19.6 9.6 29 17.4L28.6 19.2Q19.6 11.8 10.6 19.2ZM17.3 17.6Q19.6 21 21.9 17.6Q19.6 19 17.3 17.6ZM12.3 20.6Q14.6 24 16.9 20.6Q14.6 22 12.3 20.6ZM22.5 20.6Q24.8 24 27.1 20.6Q24.8 22 22.5 20.6ZM17.3 23.4Q19.6 26.8 21.9 23.4Q19.6 24.8 17.3 23.4ZM12.3 25.6Q14.6 29 16.9 25.6Q14.6 27 12.3 25.6ZM22.6 25.6Q24.9 29 27.2 25.6Q24.9 27 22.6 25.6ZM17.4 28.4Q19.7 31.8 22 28.4Q19.7 29.8 17.4 28.4ZM13.1 30.6Q15.4 34 17.7 30.6Q15.4 32 13.1 30.6ZM22.1 30.6Q24.4 34 26.7 30.6Q24.4 32 22.1 30.6ZM17.7 33.2Q20 36.6 22.3 33.2Q20 34.6 17.7 33.2ZM18.5 37.8Q20.6 40.9 22.7 37.8Q20.6 39.1 18.5 37.8ZM35.8 20.8L31 21.4L30.8 20.2ZM35 24.6L30.4 23.4L30.6 22.4ZM2.4 20.8L7.6 21.4L7.8 20.2ZM3.2 24.6L8.2 23.4L8 22.4ZM20.6 46.4L20 52.4L22.2 52.2ZM9.4 55L16 50.4L15 54ZM30.8 57.8L24.8 51.4L25.6 55.6Z' },
  dragon: { s: 'M27.6 17C35.4 23.4 32 30.6 21.6 33.4C10.4 36.4 8 42.6 15 46C21.4 49 28 48.4 26.4 55', w: 6.6, f: 'M30.4 20.6C33.8 15.4 32.8 9.8 28.8 7L38 .8L25.4 4.2C17 2.4 9 4 2.6 8.2C.8 9.8 1.2 12 3.4 12.4L13.4 12.2L4.4 16.4C3.6 18.8 5.2 20.4 7.2 20.2L16 17.6C18.4 21 24 23 30.4 20.6ZM30.4 7.8L37.8 7.4L32 14.8ZM33.7 19.7L39.2 23.4L34.8 24.8ZM33.9 28.2L34.3 34.9L30.5 32.2ZM14.4 33.2L7.8 32.3L10.3 36.3ZM8.5 38.6L3.8 43.4L8.4 43.8ZM13.6 48.3L16.4 54.3L18.4 50.2ZM20.4 35.6L24.8 35.2L27.6 39.4L33 38.6L29.4 41.2L31.4 45.2L27 42.8L23.6 45L24.2 41ZM22.8 53L15.6 61.6L25.2 58.8L33.6 61.8L29.8 53Z', cut: 'M15.4 9.6Q18.8 5.8 22.6 8.6Q19.6 11.8 15.4 9.6Z' },
});

// ── 글자 ──────────────────────────────────────────────────────────────────────

/** 상점과 꾸미기의 글 (7.8). ui/career.js 가 addText 로 더한다. 스타일 탭의 이름은 있는 열쇠 career.style.entry 를 쓴다 */
export const TEXT_GEAR = Object.freeze({
  'career.shop.title': '상점',
  'career.gear.tab': '꾸미기',
  'career.gear.slot.hd': '머리', 'career.gear.slot.kt': '유니폼', 'career.gear.slot.ar': '팔', 'career.gear.slot.tt': '문신', 'career.gear.slot.sk': '양말', 'career.gear.slot.bt': '신발',
  'career.gear.at.tR': '오른팔', 'career.gear.at.tL': '왼팔', 'career.gear.at.tG': '다리', 'career.gear.at.tN': '목',
  'career.gear.honest': '꾸미기는 모습만 바꿉니다. 능력치와 골이 들어갈 확률은 그대로입니다.',
  'career.gear.first': '처음 오신 손님께 모자를 하나 드립니다. 마음에 드는 것을 골라 주세요.', 'career.gear.first.bolt': '번개 문신도 함께 드립니다.', 'career.gear.first.ok': '이걸로 할게요',
  'career.gear.wear': '입기', 'career.gear.off': '벗기', 'career.gear.buy': '{n} 코인으로 구입', 'career.gear.want': '목표로 삼기',
  'career.gear.wearing': '입는 중', 'career.gear.own': '가지고 있음',
  'career.gear.stick': '붙이기', 'career.gear.peel': '떼기', 'career.gear.stuck': '붙어 있음',
  'career.gear.ask': '{name}, {n} 코인에 살까요?', 'career.gear.ask.body': '사고 나면 {m} 코인이 남습니다. 한번 산 물건은 계속 쓸 수 있습니다.',
  'career.gear.ask.first': '이 물건은 모습만 바꿉니다. 능력을 키우려면 기술과 훈련을 이용해 주세요.', 'career.gear.ask.yes': '구입하기', 'career.gear.ask.no': '다음에',
  'career.gear.capfly': '모자가 날아가도 잃어버리지 않습니다. 일어나면 다시 씁니다.',
  'career.gear.kit': '색은 구단의 것입니다. 경기에서는 우리 팀이 모두 함께 입습니다.', 'career.gear.kitLite': '이 구단에서는 깃과 상표만 바뀝니다.',
  'career.gear.tattoo': '물로 붙이는 판박이라서 언제든지 뗄 수 있습니다.', 'career.gear.gkArm': '골키퍼는 긴 소매를 입어서 팔 문신이 보이지 않습니다. 다리나 목을 골라 보세요.',
  'career.gear.only': '파는 물건이 아닙니다. 해내면 받습니다.', 'career.gear.match': '경기에서 보기', 'career.gear.count': '{x} / {y}',
  'career.gear.set.s': '작은 세트 {a} / {b}', 'career.gear.set.l': '전체 세트 {a} / {b}',
  'career.gear.set.done': '{brand} 전체 세트를 모았습니다. {n} 코인을 받았습니다.', 'career.gear.set.small': '{brand} 작은 세트를 모았습니다. {n} 코인을 받았습니다.', 'career.gear.set.lux': '작은 것은 취급하지 않습니다.',
  'career.gear.need.lv': '레벨 {n}부터 살 수 있습니다.', 'career.gear.need.pop': '인기도 {n}부터 살 수 있습니다.', 'career.gear.need.m': '{n}경기를 뛰면 살 수 있습니다.',
  'career.gear.gift.champ': '시즌에서 우승하면 무료로 받습니다.', 'career.gear.gift.champ2': '시즌에서 두 번 우승하면 무료로 받습니다. 지금 {v}번입니다.',
  'career.gear.gift.kd': '상대를 {n}번 넘어뜨리면 무료로 받습니다. 지금 {v}번입니다.', 'career.gear.gift.sv': '상대의 슛을 {n}번 막으면 무료로 받습니다. 지금 {v}번입니다.',
  'career.gear.gift.gold': '골 20개, 도움 20개, 공 뺏기 80번, 선방 80번 가운데 하나를 해내면 받습니다.', 'career.gear.gift.S21': '스페셜 미션 모자 사냥의 상이기도 합니다.',
  'career.gear.post.gift': '새 물건을 받았습니다: {name}', 'career.gear.post.open': '새 물건이 들어왔습니다: {name}', 'career.gear.post.ready': '목표로 삼은 {name} 값이 모였습니다.', 'career.gear.post.seen': '오늘 본 물건: {name}',
  'career.gear.fixed': '꾸미기 기록의 일부를 읽지 못해 읽을 수 있는 것만 남겼습니다. 코인은 그대로입니다.',
});
