// 보기 3 (밑그림) — 몸 던지기 둘: 도약 녹화에 90_16 의 "길게 편 몸" 을 잇는다. 이을 때 yaw 로 던지는 쪽을 정한다
export default [
  {
    n: 'ex_dive_header', g: 'demo', kind: 'header', use: '보기: 다이빙 헤딩',
    base: [{ take: 'leap_R', cut: [0.55, 1.0] }, { take: 'dive_long', cut: [1.2, 2.1], blend: 0.2 }],   // 왼발로 구르고 → 몸을 편다
    contact: { at: 'forehead', t: 0.4, ball: [0.1, 1.0, 1.75], dir: [0, -0.1, 1], chain: ['neck', 'trunk', 'pelvis'], ease: [0.16, 0.12] },
    keys: { neckBend: [[0.2, null], [0.34, '-14'], [0.42, '+4'], [0.6, null]] },
    look: { at: 'ball', t: [0, 0.3], amount: 0.6 },
  },
  {
    n: 'ex_gk_dive', g: 'demo', kind: 'save', use: '보기: 골키퍼 오른쪽으로 던져 잡기',
    base: [{ pose: 'ready', dur: 0.35 }, { take: 'dive_long', cut: [1.12, 2.0], blend: 0.24, yaw: -90 }], place: 'start', feet: 'off',
    spin: [{ axis: 'x', keys: [[0.08, 0], [0.32, -72], [0.55, -66], [0.8, -40], [1.0, -30]] }],                 // 배가 땅이 아니라 앞(공 오는 쪽)을 보게 돌린다 → 옆으로 눕는다
    keys: {                                                                                                     // 아래쪽 다리는 땅에 붙고 위쪽 다리는 접어 올린다
      hipAbdR: [[0.35, null], [0.55, -10], [1, -6]], hipFlexR: [[0.35, null], [0.55, 14], [1, 20]], kneeR: [[0.35, null], [0.55, 30], [1, 35]],
      hipFlexL: [[0.35, null], [0.55, 45], [1, 45]], kneeL: [[0.35, null], [0.55, 70], [1, 70]],
    },
    arms: { both: [[0.1, null], [0.26, { raise: 150, side: 35, bend: 45, fore: 'up' }], [0.6, { raise: 150, side: 25, bend: 45, fore: 'up' }], [1.0, { raise: 135, side: 20, bend: 60, fore: 'up' }]] },
    contact: { at: 'hands', t: 0.3667, ball: [-0.95, 1.2, 0.3], dir: [0, 0, 1], square: 0.1, keep: true, until: 1.0, path: [[0.6, [-0.95, 0.3, 0.3]], [1.0, [-0.9, 0.2, 0.32]]], ease: [0.2, 0.2], chain: ['arm', 'wrist', 'trunk'] },
    hold: true, mirror: 'ex_gk_dive_l',
  },
];
