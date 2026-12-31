// 공중 2 — 받기: 발 안쪽 · 허벅지 · 가슴. 닿기 0.2초, 힘을 죽이며 0.15초, 발밑에 내려놓기까지 0.35초
const yk = (k) => ({ k, ease: [0, 0], hold: true });
export default [
  {
    n: 'tr_foot', g: 'air2', kind: 'kick', use: '발 안쪽으로 받기: 앞으로 마중 나갔다가 공과 함께 당긴다', mirror: 'tr_foot_l', noEv: ['swing'],
    base: { pose: 'stand', dur: 0.62 }, feet: 'off', face: 0, place: 'start',
    contact: { at: 'insideR', t: 0.2, ball: [-0.08, 0.16, 0.66], dir: [0.1, 0, 1], chain: ['legR', 'ankleR'], ease: [0.12, 0.1], keep: true, until: 0.3, path: [[0.2, [-0.08, 0.16, 0.66]], [0.3, [-0.06, 0.12, 0.42]]] },
    ballPath: [[0, [-0.1, 0.3, 3.0]]],
    keys: {
      rootX: yk([[0, 0], [0.2, 0.05], [0.35, 0.03], [0.62, 0]]), rootZ: yk([[0, 0], [0.2, 0.04], [0.34, 0.02], [0.62, 0.02]]), rootY: yk([[0, 1.0], [0.18, 0.95], [0.32, 0.94], [0.62, 1.0]]),
      yaw: yk([[0, 0], [0.2, -14], [0.34, -8], [0.62, 0]]), roll: yk([[0, 0], [0.2, -5], [0.62, 0]]), pitch: yk([[0, 6], [0.2, -2], [0.34, 8], [0.62, 8]]),
      spineBend: [[0, 10], [0.2, 12], [0.34, 20], [0.62, 12]], spineTwist: [[0, 0], [0.2, 14], [0.4, 6], [0.62, 0]], neckBend: [[0, 10], [0.2, 14], [0.34, 14], [0.62, 6]],
      hipFlexR: [[0, 10], [0.1, 26], [0.2, 44], [0.32, 22], [0.45, 6], [0.62, 2]], hipAbdR: [[0, 5], [0.2, 10], [0.4, 10], [0.62, 6]], hipRotR: [[0, 6], [0.2, 48], [0.34, 44], [0.5, 14], [0.62, 6]],
      kneeR: [[0, 24], [0.1, 44], [0.2, 26], [0.32, 40], [0.45, 26], [0.62, 16]], ankleR: [[0, 0], [0.2, -16], [0.34, -14], [0.62, 0]],
    },
    goals: [{ at: 'footL', lock: [0, 0.62], pos: [0.13, 0.05], yaw: 12, toe: false }],
    arms: {
      L: [[0, { raise: 22, side: 70, bend: 46, fore: 'front' }], [0.2, { raise: 58, side: 70, bend: 48, fore: 'front' }], [0.36, { raise: 48, side: 76, bend: 50, fore: 'front' }], [0.62, { raise: 24, side: 70, bend: 44, fore: 'front' }]],
      R: [[0, { raise: 22, side: 90, bend: 46, fore: 'front' }], [0.2, { raise: 46, side: 108, bend: 52, fore: 'front' }], [0.36, { raise: 40, side: 92, bend: 56, fore: 'front' }], [0.62, { raise: 24, side: 80, bend: 44, fore: 'front' }]],
    },
    look: { at: 'ball', t: [0, 0.5], amount: 0.7 },
  },
  {
    n: 'tr_thigh', g: 'air2', kind: 'kick', use: '허벅지로 받기: 넓적다리를 수평 가까이 들었다가 공과 함께 내린다', mirror: 'tr_thigh_l', noEv: ['swing'],
    base: { pose: 'stand', dur: 0.66 }, feet: 'off', face: 0, place: 'start',
    contact: { at: 'thighR', t: 0.2, ball: [-0.1, 1.05, 0.25], dir: [0, 1, 0.1], chain: ['legR'], ease: [0.12, 0.1], keep: true, until: 0.28, path: [[0.2, [-0.1, 1.05, 0.25]], [0.28, [-0.1, 0.95, 0.28]]] },
    ballPath: [[0, [-0.1, 1.9, 2.4]]],
    keys: {
      rootX: yk([[0, 0], [0.2, 0.05], [0.62, 0]]), rootZ: yk([[0, 0], [0.2, -0.05], [0.62, 0]]), rootY: yk([[0, 1.0], [0.2, 0.99], [0.34, 0.96], [0.66, 1.01]]),
      pitch: yk([[0, 4], [0.2, -10], [0.34, -2], [0.66, 4]]), roll: yk([[0, 0], [0.2, -5], [0.66, 0]]), yaw: yk([[0, 0], [0.2, 6], [0.66, 0]]),
      spineBend: [[0, 8], [0.2, 8], [0.34, 20], [0.66, 10]], neckBend: [[0, 0], [0.2, 18], [0.34, 16], [0.66, 6]],
      hipFlexR: [[0, 6], [0.1, 60], [0.2, 104], [0.3, 78], [0.44, 18], [0.66, 2]], kneeR: [[0, 20], [0.1, 80], [0.2, 84], [0.3, 70], [0.44, 26], [0.66, 14]], hipAbdR: [[0, 5], [0.2, 2], [0.66, 5]], hipRotR: [[0, 4], [0.2, 10], [0.66, 6]],
      ankleR: [[0, 0], [0.2, 16], [0.44, 0], [0.66, 0]],
    },
    goals: [{ at: 'footL', lock: [0, 0.66], pos: [0.1, 0.0], yaw: 10, toe: false }],
    arms: {
      L: [[0, { raise: 24, side: 70, bend: 46, fore: 'front' }], [0.2, { raise: 74, side: 78, bend: 50, fore: 'front' }], [0.36, { raise: 56, side: 80, bend: 50, fore: 'front' }], [0.66, { raise: 22, side: 70, bend: 40, fore: 'front' }]],
      R: [[0, { raise: 24, side: 90, bend: 46, fore: 'front' }], [0.2, { raise: 66, side: 100, bend: 56, fore: 'front' }], [0.36, { raise: 52, side: 96, bend: 56, fore: 'front' }], [0.66, { raise: 22, side: 80, bend: 40, fore: 'front' }]],
    },
    look: { at: 'ball', t: [0, 0.5], amount: 0.6 },
  },
  {
    n: 'tr_chest', g: 'air2', kind: 'kick', use: '가슴으로 받기: 무릎을 굽혀 몸을 뒤로 젖히고 두 팔을 벌려 가슴을 내민 뒤 힘을 뺀다', noEv: ['swing'],
    base: { pose: 'stand', dur: 0.75 }, feet: 'off', face: 0, place: 'start',
    contact: { limb: 'head', at: 'chest', t: 0.2333, ball: [0.02, 1.36, 0.28], dir: [0, 0.6, 1], chain: ['trunk', 'root'], ease: [0.14, 0.12], keep: true, until: 0.3, path: [[0.2333, [0.02, 1.36, 0.28]], [0.3, [0.02, 1.34, 0.28]]] },
    ballPath: [[0, [0.1, 2.0, 3.0]]],
    keys: {
      rootX: yk([[0, 0], [0.75, 0]]), rootZ: yk([[0, 0], [0.2333, 0.1], [0.34, 0.03], [0.5, 0], [0.75, 0]]), rootY: yk([[0, 1.0], [0.14, 0.97], [0.2333, 0.99], [0.36, 0.92], [0.5, 0.95], [0.75, 1.01]]),
      pitch: yk([[0, 4], [0.14, -10], [0.2333, -16], [0.34, -8], [0.5, 6], [0.75, 4]]),
      spineBend: [[0, 6], [0.14, -14], [0.2333, -26], [0.33, -8], [0.48, 24], [0.75, 8]], neckBend: [[0, 0], [0.2333, 20], [0.34, 18], [0.5, 12], [0.75, 6]], spineTwist: [[0, 0], [0.2333, 5], [0.5, -5], [0.75, 0]],
    },
    goals: [{ at: 'footR', lock: [0, 0.75], pos: [-0.14, -0.2], yaw: -22, toe: true }, { at: 'footL', lock: [0.1, 0.75], pos: [0.14, 0.18], yaw: 10, toe: false }],
    arms: {
      L: [[0, { raise: 24, side: 70, bend: 46, fore: 'front' }], [0.14, { raise: 66, side: 92, bend: 44, fore: 'front' }], [0.2333, { raise: 76, side: 112, bend: 44, fore: 'front+up' }], [0.36, { raise: 62, side: 96, bend: 50, fore: 'front' }], [0.75, { raise: 20, side: 70, bend: 40, fore: 'front' }]],
      R: [[0, { raise: 24, side: 80, bend: 46, fore: 'front' }], [0.14, { raise: 58, side: 96, bend: 50, fore: 'front' }], [0.2333, { raise: 68, side: 116, bend: 52, fore: 'front+up' }], [0.36, { raise: 56, side: 98, bend: 56, fore: 'front' }], [0.75, { raise: 20, side: 70, bend: 40, fore: 'front' }]],
    },
    look: { at: 'ball', t: [0, 0.6], amount: 0.5 },
  },
];
