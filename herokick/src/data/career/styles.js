// src/data/career/styles.js — 스타일 상점의 물건 35개 (세리머니 17 · 슛 폼 9 · 드리블 9). 담당 career.
//# allFunctionsCalledOnLoad
//
// 스타일은 보이는 동작만 바꾼다. 능력치 · 판정 · 골이 들어갈 확률은 하나도 바꾸지 않는다: src/sim 은 이 파일을 모른다.
// 그림에 대한 것도 여기 적지 않는다. 동작은 src/gfx/chars/stylemove.js 가 같은 id 로 찾고, 그 파일은 이 파일을 들이지 않는다.
// 둘이 맞는지는 tools/career/style_proof.mjs 가 본다. 값은 이 파일에만 있다 (게임 안의 코인. 진짜 돈 · 무작위 상자 · 기간 한정은 없다).
//
//   한 줄: { id, shelf, name, desc, star, price, need, gift }
//   star  동작의 주인: 이름은 wordplay.js 의 wpStar(star).name
//   need  살 수 있는 조건 null | ['lv' 레벨 | 'pop' 인기도 | 'deed' 활약 | 'm' 뛴 경기, 수]
//   gift  해내면 값 없이 받는 일 null | ['champ' 우승 | 'hat' 한 경기 3골 | 'air' 머리 · 발리 골 | 'mis' 경기 미션, 수]

export const SHELVES = Object.freeze(['cele', 'shot', 'drib']);

const row = (shelf) => (id, name, desc, star, price, need = null, gift = null) => Object.freeze({
  id, shelf, name, desc, star, price, need: need && Object.freeze(need), gift: gift && Object.freeze(gift),
});
const ce = row('cele');
const sh = row('shot');
const dr = row('drib');

export const STYLES = Object.freeze([
  ce('ce_fist', '주먹 불끈', '몸을 낮추고 주먹을 힘껏 당깁니다.', null, 0),
  ce('ce_hop', '폴짝 만세', '두 팔을 들고 신나게 뛰어오릅니다.', null, 0),
  ce('ce_clap', '박수 인사', '관중에게 머리 위로 박수를 보냅니다.', null, 0),
  ce('ce_punch', '하늘 주먹', '뛰어올라 하늘로 주먹을 휘두릅니다.', 'airpunch', 120),
  ce('ce_tea', '차 한 모금', '찻잔을 들어 여유 있게 한 모금 마십니다.', 'teacup', 240),
  ce('ce_photo', '사진 한 장', '사진기를 들고 양쪽 관중석을 찍습니다.', 'snapshot', 360),
  ce('ce_baby', '아기 어르기', '두 팔을 요람처럼 흔들고 동료도 함께합니다.', 'cradle', 420),
  ce('ce_point', '하늘 두 손가락', '고개를 들고 두 손으로 하늘을 가리킵니다.', 'skypoint', 480, ['lv', 4]),
  ce('ce_stroll', '산책', '고개를 들고 관중 앞을 천천히 걸어갑니다.', 'stroll', 540, ['lv', 5]),
  ce('ce_ring', '반지에 입맞춤', '손에 입을 맞춘 뒤 그 손을 관중에게 뻗습니다.', 'ringkiss', 600, ['deed', 5]),
  ce('ce_phone', '전화 춤', '전화를 받는 시늉을 하며 엉덩이를 흔듭니다.', 'phonedance', 700, ['lv', 8], ['champ', 1]),
  ce('ce_slide', '무릎 미끄럼', '무릎으로 잔디 위를 길게 미끄러집니다.', 'kneeslide', 800, ['deed', 10]),
  ce('ce_fold', '팔짱', '팔짱을 끼고 다리를 꼰 채 고개를 끄덕입니다.', 'armfold', 1200, ['pop', 10]),
  ce('ce_wide', '두 팔 활짝', '두 팔을 활짝 벌리고 함성을 듣습니다.', 'openarms', 1500, ['pop', 14]),
  ce('ce_flip', '공중제비', '뒤로 한 바퀴를 넘어 착지합니다.', 'backflip', 1800, ['lv', 12], ['hat', 1]),
  ce('ce_spin', '반 바퀴 착지', '뛰어올라 몸을 돌리고 두 팔을 아래로 뻗습니다.', 'jumpturn', 3000, ['deed', 25]),
  ce('ce_zen', '앉아서 숨 고르기', '잔디에 책상다리로 앉아 숨을 고릅니다.', 'zenseat', 3600, ['pop', 18]),

  sh('sh_basic', '기본 슛', '군더더기 없는 기본 슛입니다.', null, 0),
  sh('sh_toe', '발끝 콕', '짧게 끊어서 발끝으로 콕 찌릅니다.', 'slalom', 180),
  sh('sh_blast', '통쾌한 한 방', '몸을 숙이고 달려온 힘을 모두 싣습니다.', 'dashcannon', 300),
  sh('sh_zone', '감아 차고 지켜보기', '몸을 열어 찬 뒤 공을 끝까지 바라봅니다.', 'farcorner', 420),
  sh('sh_calm', '힘 뺀 슛', '서두르지 않고 다리를 가볍게 휘두릅니다.', 'shiver', 600, ['deed', 5]),
  sh('sh_volley', '통째로 돌려 차기', '몸을 옆으로 눕히며 다리를 크게 돌립니다.', 'highkick', 900, ['lv', 9], ['air', 3]),
  sh('sh_bend', '활처럼 기울여 감기', '한 팔을 크게 벌리고 몸을 활처럼 기울입니다.', 'bender', 1200, ['lv', 11]),
  sh('sh_cannon', '대포알', '깊이 웅크렸다가 두 발이 뜨도록 때립니다.', 'cannon', 1800, ['deed', 15]),
  sh('sh_stance', '벌려 서서 무회전', '다리를 벌리고 섰다가 짧게 끊어 찹니다.', 'jumpturn', 3000, ['lv', 13]),

  dr('dr_basic', '기본 드리블', '기본에 충실한 드리블입니다.', null, 0),
  dr('dr_bull', '황소 드리블', '몸을 숙이고 힘으로 밀고 나갑니다.', 'bulldash', 150),
  dr('dr_scissor', '헛다리 짚기', '몸을 세우고 달리다 공 위로 다리를 돌립니다.', 'sidefeint', 300),
  dr('dr_shield', '몸으로 감추기', '어깨를 앞세우고 한 팔로 공을 지킵니다.', 'pivot', 420, ['lv', 4]),
  dr('dr_twotouch', '양발 옮기기', '두 팔을 벌리고 좌우로 살랑살랑 옮겨 갑니다.', 'twotouch', 600, ['lv', 7], ['mis', 10]),
  dr('dr_drag', '발바닥 끌기', '공을 밟고 서 있다가 뒤로 끌며 돌아섭니다.', 'heelturn', 900, ['m', 14]),
  dr('dr_upright', '꼿꼿한 드리블', '허리를 꼿꼿이 세우고 우아하게 달립니다.', 'roulette', 1200, ['pop', 12]),
  dr('dr_samba', '엉덩이 리듬', '어깨와 엉덩이를 흔들며 춤추듯 달립니다.', 'elastic', 2400, ['deed', 20]),
  dr('dr_close', '발에 붙는 드리블', '몸을 낮추고 잔걸음으로 공에 붙어 달립니다.', 'skypoint', 3600, ['m', 35]),
]);

/** 처음부터 가진 것 다섯. 저장에는 적지 않는다 */
export const FREE = Object.freeze({ cele: Object.freeze(['ce_fist', 'ce_hop', 'ce_clap']), shot: 'sh_basic', drib: 'dr_basic' });

const BY = new Map(STYLES.map((x) => [x.id, x]));
/** 물건 한 줄. 모르는 id 면 null */
export const styleOf = (id) => BY.get(id) || null;
