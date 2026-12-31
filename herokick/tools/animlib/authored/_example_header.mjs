// 보기 2 — 뛰어 헤딩: 제자리 높이뛰기 녹화(16_03)의 다리와 뜀에, 젖히기 → 이마로 찍기를 얹는다
export default [
  {
    n: 'ex_header', g: 'demo', kind: 'header', use: '보기: 뛰어 헤딩',
    base: { take: 'jump_high_2ft', warp: [[0.38, 0], [0.66, 0.2], [0.9, 0.44], [1.2, 0.74], [1.8, 1.24]] },   // 웅크림은 빠르게, 뜬 동안은 원본의 속도 그대로 (중력)
    contact: { at: 'forehead', t: 0.4667, ball: [0, 2.12, 0.42], dir: [0, -0.18, 1], chain: ['trunk', 'neck', 'root'], ease: [0.2, 0.16], speed: 14 },
    ballPath: [[0, [0.5, 3.1, 4.2]]],                                                     // 공이 오는 길 (그림과 눈길에만 쓴다)
    keys: {
      spineBend: [[0.14, null], [0.35, -32], [0.4667, 2], [0.56, 28], [0.9, null]],       // 활처럼 젖혔다가 → 찍는다. 닿는 순간은 앞으로 가는 도중
      neckBend: [[0.14, null], [0.35, -20], [0.4667, 2], [0.56, 18], [0.9, null]],
      pitch: [[0.16, null], [0.35, -14], [0.4667, 0], [0.58, 12], [0.9, null]],
      hipFlex: [[0.22, null], [0.35, -16], [0.4667, 8], [0.6, 24], [0.76, null]],          // 다리는 몸통과 반대로 (뒤로 → 앞으로)
      knee: [[0.22, null], [0.35, 66], [0.4667, 38], [0.6, 14], [0.76, null]],
    },
    arms: {                                                                                // 팔꿈치를 벌려 균형, 찍을 때 뒤로 당긴다
      both: [[0.14, null], [0.32, { raise: 82, side: 70, bend: 75, fore: 'front+up' }], [0.4667, { raise: 58, side: 118, bend: 88, fore: 'front' }], [0.62, { raise: 46, side: 105, bend: 70, fore: 'front' }], [0.95, null]],
    },
    look: { at: 'ball', t: [0, 0.44], amount: 0.8 },
    mirror: 'ex_header_l',
  },
];
