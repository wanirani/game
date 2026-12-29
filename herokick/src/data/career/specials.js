// src/data/career/specials.js — 스페셜 미션의 표 (CAREER_SPEC 6.5). 담당 career.
//# allFunctionsCalledOnLoad
// 자세한 말: docs/career/WHY.md 51

import { SHIP, HUNT } from './loop.js';

const LOW = [0, 1];
const PRO = [2, 8];
const CUP = [2, 5];
const TOP = [4, 5];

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
  // 프로 (떡케이크 리그부터. (WHY fkyx)
  { id: 'P01', tier: PRO, win: true, gap: '=', n: 2, need: [['t.g.first', 1]], prize: { coin: 2, pop: 1.5 } },
  { id: 'P02', tier: PRO, need: [['t.g.h1', 1], ['t.g.h2', 1]], n: 2, wide: { need: [['t.g.h1', '=']] }, prize: { pop: 2.5 } },
  { id: 'P03', tier: PRO, by: { FW: { need: [['g', '=']], long: [2, 3], txt: 'fw' }, MF: { need: [['g+a', '=']], win: true, txt: 'mf' }, DF: { need: [['p.key', '=']], txt: 'df' }, GK: { need: [['sv', '=']], long: [2, 3], txt: 'gk' } }, prize: { pop: 2, train: 2 } },
  { id: 'P04', tier: PRO, need: [['t.g.late', '=']], prize: { pop: 2.5 } },
  { id: 'P05', tier: PRO, when: 'home', win: true, gap: '=', n: 2, prize: { coin: 3 } },
  { id: 'P06', tier: PRO, when: 'away', win: true, most: ['o.g', 0], wide: { most: ['o.g.h2', 0] }, prize: { coin: 2, train: 2 } },
  { id: 'P07', tier: PRO, need: [['t.g.h1', 1], ['t.g', '=']], n: 2, long: [3, 4], wide: { need: [['t.g', '=']], win: true }, prize: { coupon: { off: 100, max: 6 } } },
  { id: 'P08', tier: PRO, len: 3, even: true, most: ['o.g', 1], long: [2, 3], by: { FW: {}, MF: {}, DF: {}, GK: { win: true, txt: 'win' } }, prize: { coin: 4, pop: 1 } },
  // 골이야컵 (TOP_SPEC 12.3): 컵의 날마다 하나. quest.js 의 cupSpecial 이 고른다
  { id: 'K01', tier: CUP, when: 'cup', win: true, need: [['t.g.first', '=']], prize: { coin: 2, pop: 1 } },
  { id: 'K02', tier: CUP, when: 'cup', need: [['t.g.h1', '=']], prize: { coin: 1.5 } },
  { id: 'K03', tier: CUP, when: 'cup', win: true, most: ['o.g', 1], prize: { coin: 1.5, train: 1 } },
  {
    id: 'K04', tier: CUP, when: 'cup', hand: true, prize: { pop: 2 },
    by: { FW: { need: [['t.st.star', '=']], n: 1, long: [2, 3], txt: 'all' }, MF: { need: [['t.st.star', '=']], n: 1, long: [2, 3], txt: 'all' }, DF: { need: [['t.st.star', '=']], n: 2, long: [3, 4], txt: 'all' }, GK: { need: [['sv', '=']], n: 1, long: [2, 3], hand: false, txt: 'gk' } },
  },
  { id: 'K05', tier: CUP, when: 'cup', by: { FW: { need: [['g', '=']], txt: 'fw' }, MF: { need: [['g+a', '=']], txt: 'mf' }, DF: { need: [['p.key', '=']], txt: 'df' }, GK: { need: [['sv', '=']], n: 1, long: [2, 3], txt: 'gk' } }, prize: { pop: 1.5, train: 1 } },
  { id: 'K06', tier: CUP, when: 'cup', cup: { up: true }, weight: 3, win: true, prize: { coin: 2, pop: 1 } },
  { id: 'K07', tier: CUP, when: 'cup', cup: { from: 1 }, hand: true, need: [['t.kd', '=']], n: 7, long: [10, 14], by: { FW: {}, MF: {}, DF: { n: 6, long: [9, 12] }, GK: {} }, prize: { coin: 2 } },
  { id: 'K08', tier: CUP, when: 'cup', cup: { from: 2 }, weight: 3, win: true, need: [['t.g.h2', '=']], prize: { coin: 2, pop: 1 } },
  // 컵케이크 리그의 분석관의 노트 (12.2): 상대의 색깔이 foe 와 같은 경기에만
  { id: 'Q01a', tier: [4, 4], foe: 'press', need: [['p.long', '=']], n: 1, long: [1, 2], hand: true, by: { FW: { need: [['p.long', '='], ['t.g', 2]], txt: 'two' }, MF: { need: [['p.long', '='], ['t.g', 2]], txt: 'two' }, DF: {} }, prize: { coin: 2, train: 2 } },
  { id: 'Q01b', tier: [4, 4], foe: 'counter', most: ['o.g.h1', 0], win: true, prize: { coin: 2, train: 2 } },
  { id: 'Q01c', tier: [4, 4], foe: 'short', need: [['st', '=']], n: 2, long: [3, 5], hand: true, by: { FW: {}, MF: { n: 4, long: [6, 9] }, DF: { n: 3, long: [4, 6] } }, prize: { coin: 2, train: 2 } },
  { id: 'Q01d', tier: [4, 4], foe: 'long', need: [['t.g.pass', '=']], n: 2, prize: { coin: 2, train: 2 } },
  { id: 'Q01e', tier: [4, 4], foe: 'body', need: [['beat', '=']], n: 1, long: [2, 3], hand: true, by: { FW: { n: 5, long: [8, 11] }, MF: { n: 6, long: [9, 13] }, DF: { n: 2, long: [3, 4] } }, prize: { coin: 2, train: 2 } },
  { id: 'Q01f', tier: [4, 4], foe: 'trick', need: [['t.g.h1', '=']], n: 2, prize: { coin: 2, train: 2 } },
  // 컵케이크와 케이크 리그
  { id: 'Q02', tier: [5, 5], when: 'star', win: true, most: ['o.star.g', 0], prize: { coin: 2, pop: 2 } },
  { id: 'Q03', tier: [5, 5], when: 'star', need: [['t.st.star', '=']], n: 3, long: [4, 5], hand: true, prize: { pop: 2.5 } },
  { id: 'Q04', tier: TOP, when: 'away', win: true, need: [['t.g.h2', '=']], by: { FW: { n: 2 }, MF: {}, DF: { n: 2 }, GK: { n: 2 } }, prize: { coin: 2.5 } },
  { id: 'Q05', tier: TOP, len: 3, sum: ['t.g', 8], by: { FW: { sum: ['t.g', 9] }, MF: {}, DF: {}, GK: { sum: ['t.g', 10] } }, prize: { train: 3, coin: 2 } },
  { id: 'Q06', tier: TOP, when: 'home', need: [['t.g.first', '=']], most: ['o.g.h1', 0], prize: { coupon: { off: 100, max: 6 } } },
];

/** 새로 내지 않는 자리: 단계 → 포지션 → id 들. (WHY 52) */
export const SPECIAL_SKIP = Object.freeze({ 0: { FW: ['S14', 'S15'], DF: ['S05', 'S15', 'S16'], GK: ['S03'] }, 2: { FW: ['P03'], GK: ['P03'] }, 3: { FW: ['S21'], DF: ['P03'] }, 4: { GK: ['P05', 'P07'] }, 5: { FW: ['P03'], DF: ['P03'], GK: ['Q03'] } });
