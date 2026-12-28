// src/data/career/specials.js — 스페셜 미션의 표 (CAREER_SPEC 6.5). 담당 career.
//# allFunctionsCalledOnLoad
// 네 라운드에 한 번쯤, 고른 미션에 더해서 걸린다. 누가 부탁하고 · 사연이 있고 · 상이 크다. 못 해도 잃는 것은 없다. 언제 나오는지는 career/quest.js.
//
// 한 줄: { id, tier: [낮은 단계, 높은 단계], need · most · win · even · gap(미션 표와 같은 뜻), n, by, when, len, sum, prize, hand }
//   need  [[칸, 횟수 또는 '=' (n 의 값)] …]      even  지지 않는다      gap  몇 골 차 이상 ('=' 는 n)
//   by    포지션 → 위의 칸을 덮어쓸 것 + txt(글자 열쇠의 끝). by 가 있으면 거기 적힌 포지션에만 나온다
//   long · wide  긴 경기의 횟수 · 긴 경기에서 덮어쓸 칸 (missions.js 와 같다. wide 의 글자는 .g.l · .s.l)
//   when  'rival' 맞수전 · 'last' 시즌의 마지막 라운드 · 'home' · 'away' 에만 걸린다
//   len   이어지는 경기 수: 잇달아 해내야 한다. 시즌이 바뀌거나 구단을 옮겨도 이어지고, 진 경기도 할 일을 했으면 센다. 한 번 못 하면 거기서 끝
//   sum   [칸, 모을 수] len 경기 안에 모은다 (한 경기를 못 해도 이어진다)
//   prize coin 수당의 몇 배 · pop 인기도 · train 훈련 횟수 · coupon { off 깎는 % , max 수당의 몇 배까지의 물건 } · boots 축구화 색 (look_paint.js 의 BOOTS 6 … 8: 상점에 없다) · gear 꾸밈의 물건
//   hand  true = 달성률을 '사람 대신' 으로 잰다 (missions.js 와 같다). by 안에 적으면 그 포지션만
// 글자는 text_missions.js 의 special.<id>.*. 표의 뒤에 더하기만 한다: 저장의 quest 가 id 로 가리킨다. 프로 여덟의 달성률은 mission_sim.mjs --pro 로 잰다.

import { SHIP, HUNT } from './loop.js';

const LOW = [0, 1];
const PRO = [2, 8];

export const SPECIALS = [
  { id: 'S01', tier: LOW, win: true, gap: '=', n: 2, prize: { coin: 2.5 } },
  { id: 'S02', tier: LOW, need: [['t.g.pass', '=']], n: 2, by: { FW: {}, MF: {}, DF: {} }, prize: { coupon: { off: 50, max: 12 } } },
  { id: 'S03', tier: LOW, need: [['t.g.air', '=']], n: 2, by: { FW: { need: [['sh.head', '=']], n: 1, txt: 'me' }, MF: { need: [['sh.head', '=']], n: 1, txt: 'me' }, DF: { txt: 'team' }, GK: { txt: 'team' } }, prize: { pop: 2.5 } },
  { id: 'S04', tier: LOW, when: 'rival', win: true, most: ['o.g', 0], wide: { most: ['o.g', 1] }, by: { FW: {}, MF: {}, DF: {}, GK: { wide: null } }, prize: { train: 3, coin: 1 } },
  {
    id: 'S05', tier: LOW, by: { FW: { need: [['g.air', '=']], txt: 'fw' }, MF: { need: [['sh.air', '=']], txt: 'mf' }, DF: { need: [['p.key', '=']], txt: 'df' }, GK: { need: [['sv.catch', '=']], txt: 'gk' } },
    prize: { pop: 2, coin: 1 },
  },
  {
    id: 'S06', tier: LOW, by: { FW: { need: [['g.h1', '=']], txt: 'fw' }, MF: { need: [['p.key', '=']], n: 2, long: [3, 4], even: true, hand: true, txt: 'mf' }, DF: { need: [['st', '='], ['beat', 1]], n: 2, hand: true, txt: 'df' }, GK: { need: [['sv', '=']], win: true, txt: 'gk' } },
    prize: { pop: 2, train: 2 },
  },
  { id: 'S07', tier: LOW, when: 'last', need: [['t.g.late', '=']], prize: { boots: 6 } },
  { id: 'S08', tier: LOW, need: [['t.run', '=']], n: 10, long: [12, 14], by: { FW: { n: 11, long: [13, 15] }, MF: {}, DF: {}, GK: {} }, prize: { coin: 2.5 } },
  { id: 'S09', tier: LOW, win: true, need: [['t.men', '=']], n: 2, prize: { pop: 2.5 } },
  { id: 'S10', tier: LOW, hand: true, need: [['kd', '=']], n: 2, by: { FW: {}, MF: { long: [3, 4] }, DF: { need: [['t.kd', '=']], n: 6, long: [8, 11], txt: 'team' } }, prize: { train: 3 } },
  { id: 'S11', tier: LOW, hand: true, by: { FW: { need: [['st', '=']], n: 2, long: [3, 4], txt: 'all' }, MF: { need: [['st.h1', '=']], n: 2, long: [3, 4], txt: 'h1' }, DF: { need: [['st', '=']], n: 2, long: [2, 3], even: true, txt: 'even' } }, prize: { coin: 1.5, train: 1 } },
  {
    id: 'S12', tier: LOW, by: { FW: { need: [['p.cross', '=']], txt: 'fw' }, MF: { need: [['a', '=']], txt: 'mf' }, DF: { need: [['p.long', '=']], hand: true, txt: 'df' }, GK: { need: [['t.run', '=']], n: 9, long: [12, 14], txt: 'gk' } },
    prize: { coupon: { off: 100, max: 6 } },
  },
  { id: 'S13', tier: LOW, scale: true, most: ['o.sh', 2], by: { FW: {}, MF: {}, DF: {} }, prize: { train: 2, coin: 1 } },
  { id: 'S14', tier: LOW, win: true, need: [['t.g.h1', 1], ['t.g.h2', 1]], prize: { coin: 1.5, pop: 1 } },
  { id: 'S15', tier: LOW, hand: true, by: { FW: { need: [['p.key', '=']], n: 2, long: [3, 4], txt: 'fw' }, MF: { need: [['p.thr', '=']], n: 4, long: [6, 8], txt: 'mf' }, DF: { need: [['p.thr', '=']], n: 4, long: [6, 8], txt: 'mf' } }, prize: { coin: 2 } },
  { id: 'S16', tier: LOW, by: { FW: { need: [['g.first', '=']], txt: 'fw' }, MF: { need: [['g', '=']], txt: 'mf' }, DF: { need: [['p.key', '=']], txt: 'df' } }, prize: { pop: 1.5, train: 2 } },
  // 이어지는 스페셜
  { id: 'S17', tier: LOW, len: 3, need: [['t.g.h1', '=']], prize: { boots: 7, coin: 1.5 } },
  { id: 'S18', tier: LOW, len: 3, by: { FW: { sum: ['g', 5], hand: true, txt: 'fw' }, MF: { sum: ['sh.on', 7], hand: true, txt: 'mf' }, DF: { sum: ['t.g.air', 4], txt: 'team' }, GK: { sum: ['t.g.air', 4], txt: 'team' } }, prize: { coupon: { off: 100, max: 10 } } },
  { id: 'S19', tier: LOW, when: 'rival', len: 2, win: true, most: ['o.g', 1], by: { FW: {}, MF: {}, DF: {} }, prize: { boots: 8, pop: 1 } },
  { id: 'S20', tier: LOW, len: 3, most: ['o.g.h1', 0], wide: { most: ['o.g.h1', 1], win: true, even: false }, by: { FW: {}, MF: {}, DF: {}, GK: { even: true, txt: 'gk' } }, prize: { coin: 3, train: 2 } },
  ...(SHIP.hunt ? [HUNT] : []),                             // 모자 사냥 (S21): 네 리그 모두
  // 프로 (떡케이크 리그부터. 핫케이크 리그의 경기는 반 90초라 long · wide 가 그 리그의 숫자다)
  { id: 'P01', tier: PRO, win: true, gap: '=', n: 2, need: [['t.g.first', 1]], prize: { coin: 2, pop: 1.5 } },
  { id: 'P02', tier: PRO, need: [['t.g.h1', 1], ['t.g.h2', 1]], n: 2, wide: { need: [['t.g.h1', '=']] }, prize: { pop: 2.5 } },
  { id: 'P03', tier: PRO, by: { FW: { need: [['g', '=']], long: [2, 3], txt: 'fw' }, MF: { need: [['g+a', '=']], win: true, txt: 'mf' }, DF: { need: [['p.key', '=']], txt: 'df' }, GK: { need: [['sv', '=']], long: [2, 3], txt: 'gk' } }, prize: { pop: 2, train: 2 } },
  { id: 'P04', tier: PRO, need: [['t.g.late', '=']], prize: { pop: 2.5 } },
  { id: 'P05', tier: PRO, when: 'home', win: true, gap: '=', n: 2, prize: { coin: 3 } },
  { id: 'P06', tier: PRO, when: 'away', win: true, most: ['o.g', 0], wide: { most: ['o.g.h2', 0] }, prize: { coin: 2, train: 2 } },
  { id: 'P07', tier: PRO, need: [['t.g.h1', 1], ['t.g', '=']], n: 2, long: [3, 4], wide: { need: [['t.g', '=']], win: true }, prize: { coupon: { off: 100, max: 6 } } },
  { id: 'P08', tier: PRO, len: 3, even: true, most: ['o.g', 1], long: [2, 3], by: { FW: {}, MF: {}, DF: {}, GK: { win: true, txt: 'win' } }, prize: { coin: 4, pop: 1 } },
];

/** 새로 내지 않는 자리: 단계 → 포지션 → id 들. 그 리그에서 너무 쉬운 것이다 (missions.js 의 MISSION_SKIP 과 같다). 저장에 이미 걸린 것은 그대로 끝까지 센다 */
export const SPECIAL_SKIP = Object.freeze({ 0: { FW: ['S15'], DF: ['S05', 'S15', 'S16'] }, 2: { FW: ['P03'], GK: ['P03'] }, 3: { FW: ['S21'], DF: ['P03'] } });
