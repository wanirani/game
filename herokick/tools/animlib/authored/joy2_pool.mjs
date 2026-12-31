// 골 세리머니 — 일반 선수의 열한 가지. 모두 달려와 멈추는 녹화(또는 달리다 뛰는 녹화)로 시작한다.
import { act, stop, feet, GO, PH } from './_joy2.mjs';

const SPRING = [[0, 3.1], [0.6, 3.1], [0.72, 2.6], [1.0, 2.7], [1.2, 2.0], [1.6, 1.4], [1.9, 0.6], [2.1, 0]], PLANE = [[0, 3.32], [1.5, 3.32], [1.85, 2.3], [2.1, 1.15], [2.3, 0.6], [2.6, 0]];
/** 녹화의 팔이 떨리는 사이를 프레임마다의 키로 덮는다 (키 사이는 녹화에 더하는 차이라서, 성긴 키로는 떨림이 남는다) */
const dense = (a, b, p, q) => { const n = Math.round((b - a) * 60); return Array.from({ length: n + 1 }, (_, i) => { const u = i / n, m = (k) => p[k] + (q[k] - p[k]) * u; return [a + (b - a) * u, { raise: m('raise'), side: m('side'), bend: m('bend'), wrist: m('wrist'), fore: p.fore }]; }); };

export default [
  act('joy_pull', '달려와 무릎을 굽히며 두 주먹을 힘껏 당긴다', 2.8, {
    arms: {
      R: [[0.1, null], [0.62, { raise: 118, side: 34, bend: 88, fore: 'up+in' }], [0.8, { raise: 34, side: 158, bend: 112, fore: 'front+up' }], [1.02, { raise: 30, side: 152, bend: 104, fore: 'front' }], [1.22, { raise: 62, side: 60, bend: 112, fore: 'up' }], [1.4, { raise: 36, side: 156, bend: 114, fore: 'front+up' }], [2.0, { raise: 30, side: 140, bend: 100, fore: 'front' }], [2.8, { raise: 24, side: 110, bend: 60, fore: 'front+down' }]],
      L: [[0.1, null], [0.66, { raise: 106, side: 46, bend: 80, fore: 'up' }], [0.84, { raise: 38, side: 146, bend: 106, fore: 'front+up' }], [1.02, { raise: 32, side: 140, bend: 98, fore: 'front' }], [1.24, { raise: 54, side: 70, bend: 104, fore: 'up' }], [1.43, { raise: 40, side: 144, bend: 108, fore: 'front+up' }], [2.0, { raise: 34, side: 130, bend: 92, fore: 'front' }], [2.8, { raise: 26, side: 100, bend: 52, fore: 'front+down' }]],
    },
    keys: {
      rootY: [[0.4, null], [0.62, '+0.02'], [0.84, '-0.15'], [1.02, '-0.12'], [1.22, '-0.03'], [1.42, '-0.16'], [2.0, '-0.1'], [2.8, '-0.04']],
      rootX: [[0.6, null], [0.86, '+0.03'], [1.4, '-0.03'], [2.6, '+0.02']],
      spineBend: [[0.35, null], [0.6, -14], [0.82, 24], [1.04, 14], [1.22, 2], [1.42, 22], [2.0, 10], [2.8, 2]],
      spineTwist: [[0.5, null], [0.62, 8], [0.84, -8], [1.22, 4], [1.42, 9], [2.8, 0]],
      spineLean: [[0.5, null], [0.84, -5], [1.42, 5], [2.8, 0]],
      neckBend: [[0.35, null], [0.6, 6], [0.86, -34], [1.1, -30], [1.24, -16], [1.46, -36], [2.1, -26], [2.8, -8]],
      neckTwist: [[0.6, null], [0.9, 10], [1.46, -14], [2.8, -6]],
    },
    st: [0.2, 24],
    meta: { fist: true },
  }),
  act('joy_ears', '멈춰 서서 두 손을 귀에 대고 관중의 소리를 듣는다', 2.8, {
    arms: { R: [[0.1, null], [0.7, { raise: 76, side: 40, bend: 128, fore: 'up+in' }], [1.5, { raise: 76, side: 40, bend: 128, fore: 'up+in' }], [2.05, { raise: 78, side: 74, bend: 128, fore: 'up+in' }]], L: [[0.1, null], [0.7, { raise: 78, side: 74, bend: 128, fore: 'up+in' }], [1.5, { raise: 78, side: 74, bend: 128, fore: 'up+in' }], [2.05, { raise: 76, side: 40, bend: 128, fore: 'up+in' }]] },
    goals: [{ at: 'fingersR', t: [0.78, 2.8], rel: 'head', pos: [-0.105, 0.075, -0.02], dir: [0.35, 0, 1], ease: [0.25, 0.2] }, { at: 'fingersL', t: [1.02, 2.8], rel: 'head', pos: [0.105, 0.075, -0.02], dir: [-0.35, 0, 1], ease: [0.3, 0.2] }],
    keys: {
      rootX: [[0.6, null], [1.05, '-0.05'], [1.55, '-0.05'], [2.0, '+0.05'], [2.8, '+0.05']],
      rootY: [[0.5, null], [1.1, '+0'], [1.75, '-0.01'], [2.8, '+0']],
      spineLean: [[0.6, null], [1.05, 13], [1.5, 12], [2.0, -12], [2.8, -10]],
      spineTwist: [[0.6, null], [1.05, -12], [1.5, -12], [2.0, 16], [2.8, 16]],
      spineBend: [[0.6, null], [1.05, 9], [1.7, 4], [2.1, 9], [2.8, 7]],
      neckLean: [[0.6, null], [1.05, 12], [1.55, 12], [2.0, -12], [2.8, -12]],
      neckTwist: [[0.6, null], [1.05, -7], [1.55, -7], [2.0, 9], [2.8, 10]],
      neckBend: [[0.6, null], [1.1, -4], [2.8, -6]],
    },
  }),
  act('joy_sky', '두 손가락으로 하늘을 가리키고 올려다본다', 2.8, {
    arms: {
      R: [[0.1, null], [0.42, { raise: 50, side: 40, bend: 90, fore: 'up+front' }], [0.85, { raise: 164, side: 60, bend: 12, fore: 'up', palm: -10 }], [1.42, { raise: 158, side: 58, bend: 18, fore: 'up', palm: -10 }], [1.66, { raise: 138, side: 62, bend: 46, fore: 'up', palm: -10 }], [1.92, { raise: 166, side: 56, bend: 8, fore: 'up', palm: -10 }], [2.8, { raise: 160, side: 56, bend: 14, fore: 'up', palm: -10 }]],
      L: [[0.1, null], [0.55, { raise: 40, side: 36, bend: 96, fore: 'up+front' }], [1.02, { raise: 152, side: 52, bend: 22, fore: 'up', palm: -10 }], [1.5, { raise: 154, side: 56, bend: 18, fore: 'up', palm: -10 }], [1.74, { raise: 130, side: 66, bend: 54, fore: 'up', palm: -10 }], [2.04, { raise: 162, side: 60, bend: 10, fore: 'up', palm: -10 }], [2.8, { raise: 150, side: 56, bend: 20, fore: 'up', palm: -10 }]],
    },
    keys: {
      spineBend: [[0.4, null], [0.95, -16], [1.4, -16], [1.68, -6], [1.95, -20], [2.8, -13]], neckBend: [[0.4, null], [0.95, -36], [1.8, -42], [2.8, -34]],
      rootX: [[0.6, null], [1.1, '-0.04'], [1.9, '+0.04'], [2.8, '+0.03']], rootZ: [[0.5, null], [1.0, '+0.02'], [2.8, '+0.02']],
      spineLean: [[0.6, null], [1.1, 4], [1.9, -5], [2.8, -3]], neckTwist: [[0.6, null], [1.2, 6], [2.0, -8], [2.8, -6]],
    }, meta: { point: true },
  }),
  act('joy_thump', '오른 주먹으로 가슴을 두 번 치고 관중을 가리킨다', 2.8, {
    arms: {
      R: [[0.1, null], [0.5, { raise: 70, side: 70, bend: 100, fore: 'front+in' }], [0.72, { raise: 46, side: 44, bend: 118, fore: 'in+up' }], [0.88, { raise: 60, side: 52, bend: 96, fore: 'in+front' }], [1.04, { raise: 46, side: 44, bend: 118, fore: 'in+up' }], [1.22, { raise: 58, side: 50, bend: 100, fore: 'in+front' }], [1.55, { raise: 104, side: 28, bend: 8, fore: 'front', palm: -20 }], [2.8, { raise: 98, side: 34, bend: 14, fore: 'front', palm: -20 }]],
      L: [[0.1, null], [0.7, { raise: 26, side: 120, bend: 52, fore: 'front+down' }], [1.2, { raise: 22, side: 128, bend: 46, fore: 'front+down' }], [1.6, { raise: 44, side: 98, bend: 34, fore: 'out+down', palm: 40 }], [2.8, { raise: 38, side: 96, bend: 38, fore: 'out+down', palm: 40 }]],
    },
    goals: [{ at: 'fistR', t: [0.7, 0.75], rel: 'spine2', pos: [0.055, 0.035, 0.135], ease: [0.14, 0.12] }, { at: 'fistR', t: [1.02, 1.07], rel: 'spine2', pos: [0.055, 0.035, 0.135], ease: [0.14, 0.14] }],
    keys: {
      spineBend: [[0.4, null], [0.66, -10], [0.76, 4], [0.9, -8], [1.06, 5], [1.5, -8], [2.8, -5]], neckBend: [[0.4, null], [0.8, 4], [1.1, 2], [1.55, -14], [2.8, -10]],
      spineTwist: [[0.4, null], [0.75, 8], [1.05, 8], [1.5, 20], [2.8, 16]], neckTwist: [[0.4, null], [1.05, 0], [1.5, -16], [2.8, -12]],
      rootX: [[0.6, null], [1.05, '+0.02'], [1.6, '-0.05'], [2.8, '-0.04']], rootY: [[0.5, null], [0.76, '-0.02'], [0.92, '+0.005'], [1.06, '-0.02'], [1.6, '+0.005'], [2.8, '+0.005']], spineLean: [[0.6, null], [1.6, 5], [2.8, 3]],
    }, meta: { fist: 'R' },
  }),
  act('joy_shrug', '두 손바닥을 펴고 어깨를 으쓱하며 고개를 젓는다', 2.8, {
    arms: {
      R: [[0.15, null], [0.85, { raise: 34, side: 62, bend: 92, fore: 'out+front', palm: 78, wrist: -26 }], [1.3, { raise: 40, side: 70, bend: 86, fore: 'out+front+up', palm: 78, wrist: -34 }], [1.9, { raise: 32, side: 62, bend: 88, fore: 'out+front', palm: 78, wrist: -26 }], [2.8, { raise: 30, side: 60, bend: 80, fore: 'out+front', palm: 78, wrist: -22 }]],
      L: [[0.15, null], [0.95, { raise: 30, side: 58, bend: 86, fore: 'out+front', palm: 78, wrist: -24 }], [1.38, { raise: 42, side: 76, bend: 80, fore: 'out+front+up', palm: 78, wrist: -34 }], [1.95, { raise: 34, side: 64, bend: 84, fore: 'out+front', palm: 78, wrist: -26 }], [2.8, { raise: 32, side: 62, bend: 76, fore: 'out+front', palm: 78, wrist: -22 }]],
    },
    keys: {
      shrug: [[0.6, 0], [0.95, 12], [1.3, 27], [1.6, 24], [1.95, 8], [2.8, 6]],
      neckLean: [[0.6, null], [1.3, 13], [1.7, 12], [2.1, -5], [2.8, -5]], neckTwist: [[0.6, null], [1.1, 10], [1.4, -14], [1.75, 14], [2.1, -10], [2.8, -14]], neckBend: [[0.6, null], [1.3, 2], [2.8, -4]],
      rootX: [[0.6, null], [1.2, '-0.055'], [1.9, '-0.05'], [2.5, '+0.02'], [2.8, '+0.02']], spineLean: [[0.6, null], [1.3, 7], [1.9, 5], [2.8, -3]], spineBend: [[0.5, null], [1.3, -7], [2.0, -3], [2.8, -4]], spineTwist: [[0.6, null], [1.3, -6], [2.2, 7], [2.8, 6]],
    },
  }),
  // ── 뛰는 것 ──
  act('joy_leap', '달리다 한 발로 뛰어오르며 오른 주먹을 하늘로 지른다', 3.0, {
    base: [{ take: 'leap_L', cut: [0.02, 0.93] }, { take: 'stop_a', cut: [0.57, 1.95], warp: [[0.57, 0], [1.42, 0.85], [1.94, 2.12]], blend: 0.14, yaw: 30 }], yaw: 4, st: null,
    sim: [[0, 2.9], [0.86, 2.7], [1.0, 2.0], [1.2, 1.3], [1.42, 0.85], [1.6, 0.45], [1.8, 0]],
    goals: [{ at: 'footR', lock: [1.24, 3.0], ease: [0.2, 0.1] }, { at: 'footL', lock: [1.5, 3.0], pos: [0.17, null], yaw: 20, ease: [0.18, 0.1] }],
    arms: {
      R: [[0.1, null], [0.22, { raise: 34, side: 104, bend: 98, fore: 'front' }], [0.34, { raise: 26, side: 120, bend: 104, fore: 'front+up' }], [0.46, { raise: 82, side: 34, bend: 104, fore: 'up' }], [0.6, { raise: 158, side: 48, bend: 26, fore: 'up' }], [0.78, { raise: 164, side: 56, bend: 16, fore: 'up' }], [1.05, { raise: 92, side: 78, bend: 70, fore: 'up' }], [1.44, { raise: 66, side: 54, bend: 108, fore: 'up' }], [1.62, { raise: 44, side: 84, bend: 112, fore: 'front+up' }], [1.8, { raise: 32, side: 122, bend: 112, fore: 'front+up' }], [2.1, { raise: 34, side: 110, bend: 108, fore: 'front+up' }], [3.0, { raise: 26, side: 100, bend: 84, fore: 'front' }]],
      L: [[0.3, null], [0.62, { raise: 66, side: 100, bend: 40, fore: 'out+down' }], [0.95, { raise: 56, side: 104, bend: 46, fore: 'out+front' }], [1.5, { raise: 30, side: 100, bend: 72, fore: 'front' }], [1.72, { raise: 26, side: 120, bend: 86, fore: 'front' }], [3.0, { raise: 20, side: 96, bend: 52, fore: 'front+down' }]],
    },
    keys: {
      spineBend: [[0.35, null], [0.62, -14], [0.85, -4], [1.25, -8], [1.52, -10], [1.74, 16], [2.2, 4], [3.0, 0]], neckBend: [[0.35, null], [0.62, -22], [0.95, -8], [1.5, -8], [1.76, -30], [2.3, -22], [3.0, -10]],
      ankleL: [[0.5, null], [0.66, 30], [0.84, 12], [0.95, 4], [1.08, null]], ankleR: [[0.48, null], [0.66, 20], [0.84, 12], [1.0, null]], spineTwist: [[0.4, null], [0.6, 12], [1.0, 4], [1.5, -8], [1.74, 10], [3.0, 4]], rootY: [[0, '+0.05'], [0.24, '+0.05'], [0.42, null], [1.4, null], [1.74, '-0.06'], [2.2, '-0.02'], [3.0, '-0.01']], neckTwist: [[1.3, null], [1.74, -10], [3.0, -6]],
    }, meta: { go: [[0, 2.9], [0.86, 2.7], [1.0, 2.0], [1.2, 1.3], [1.42, 0.85], [1.6, 0.45], [1.8, 0]], ph: 0.96, fist: true },
  }),
  act('joy_jump', '달려와 두 발로 뛰어오르며 두 팔을 번쩍 든다', 2.9, {
    base: [{ take: 'stop_a', cut: [0.5, 1.0] }, { take: 'jump_2ft_d', cut: [0.3, 2.2], warp: [[0.3, 0], [0.5, 0.16], [0.78, 0.4], [1.37, 0.99], [2.2, 1.8]], blend: 0.2 }], st: null,
    sim: [[0, 2.6], [0.2, 2.3], [0.35, 1.7], [0.5, 0.9], [0.62, 0.4], [0.75, 0]],
    goals: [{ at: 'footR', lock: [0.42, 0.64], ease: [0.2, 0.06], toe: true }],
    arms: {
      R: [[0.25, null], [0.4, { raise: 44, side: 116, bend: 52, fore: 'down+front' }], [0.55, { raise: 46, side: 150, bend: 36, fore: 'back+down' }], [0.65, { raise: 36, side: 92, bend: 30, fore: 'down+front' }], [0.76, { raise: 62, side: 30, bend: 40, fore: 'front+up' }], [0.98, { raise: 156, side: 60, bend: 18, fore: 'up' }], [1.35, { raise: 150, side: 74, bend: 30, fore: 'up' }], [1.7, { raise: 128, side: 76, bend: 52, fore: 'up' }], [2.05, { raise: 152, side: 68, bend: 22, fore: 'up' }], [2.9, { raise: 140, side: 74, bend: 34, fore: 'up' }]],
      L: [[0.25, null], [0.4, { raise: 44, side: 114, bend: 54, fore: 'down+front' }], [0.58, { raise: 46, side: 146, bend: 40, fore: 'back+down' }], [0.68, { raise: 34, side: 92, bend: 34, fore: 'down+front' }], [0.79, { raise: 58, side: 32, bend: 44, fore: 'front+up' }], [1.03, { raise: 146, side: 62, bend: 26, fore: 'up' }], [1.4, { raise: 142, side: 80, bend: 36, fore: 'up' }], [1.8, { raise: 120, side: 78, bend: 58, fore: 'up' }], [2.18, { raise: 146, side: 72, bend: 26, fore: 'up' }], [2.9, { raise: 130, side: 78, bend: 40, fore: 'up' }]],
    },
    keys: {
      spineBend: [[0.6, null], [1.02, -14], [1.4, 2], [1.7, 4], [2.1, -10], [2.9, -8]], neckBend: [[0.5, null], [1.05, -20], [1.5, -12], [2.1, -20], [2.9, -16]],
      hipFlexR: [[0.76, null], [0.98, -12], [1.16, null]], kneeR: [[0.76, null], [0.98, 78], [1.2, null]], kneeL: [[0.78, null], [1.0, 46], [1.2, null]],
      spineLean: [[1.5, null], [1.9, 5], [2.5, -4], [2.9, -3]], neckTwist: [[1.4, null], [1.9, 14], [2.6, -12], [2.9, -10]],
    }, meta: { go: [[0, 2.6], [0.2, 2.3], [0.35, 1.7], [0.5, 0.9], [0.62, 0.4], [0.75, 0]], fist: true },
  }),
  act('joy_open', '가슴을 내밀고 두 팔을 벌려 관중을 맞는다', 2.9, {
    arms: {
      R: [[0.05, null], [0.4, { raise: 72, side: 84, bend: 26, fore: 'out+front', palm: 40 }], [0.95, { raise: 56, side: 104, bend: 14, fore: 'out+down', palm: 56, wrist: -14 }], [1.6, { raise: 64, side: 98, bend: 18, fore: 'out', palm: 60, wrist: -18 }], [2.05, { raise: 88, side: 84, bend: 34, fore: 'out+up', palm: 60, wrist: -12 }], [2.4, { raise: 104, side: 80, bend: 40, fore: 'up+out', palm: 50, wrist: -6 }], [2.9, { raise: 96, side: 84, bend: 36, fore: 'up+out', palm: 50 }]],
      L: [[0.05, null], [0.5, { raise: 64, side: 88, bend: 32, fore: 'out+front', palm: 40 }], [1.05, { raise: 50, side: 100, bend: 18, fore: 'out+down', palm: 56, wrist: -14 }], [1.6, { raise: 58, side: 102, bend: 14, fore: 'out', palm: 60, wrist: -18 }], [2.15, { raise: 82, side: 88, bend: 30, fore: 'out+up', palm: 60, wrist: -12 }], [2.5, { raise: 98, side: 84, bend: 44, fore: 'up+out', palm: 50, wrist: -6 }], [2.9, { raise: 92, side: 86, bend: 42, fore: 'up+out', palm: 50 }]],
    },
    keys: {
      spineBend: [[0.3, null], [1.0, -17], [1.7, -13], [2.9, -10]], neckBend: [[0.3, null], [1.0, -12], [1.7, -6], [2.3, -16], [2.9, -14]], neckTwist: [[0.5, null], [1.1, 26], [1.7, -24], [2.4, -30], [2.9, -26]],
      spineTwist: [[0.5, null], [1.1, 10], [1.8, -12], [2.9, -12]], rootX: [[0.6, null], [1.1, '+0.03'], [1.8, '-0.04'], [2.9, '-0.04']], spineLean: [[0.6, null], [1.1, -5], [1.8, 5], [2.9, 4]],
    },
  }),
  // 손 짚고 앞돌기: 달려와 두 손을 짚고 넘어, 한 발씩 내려서며 가슴을 펴고 두 팔을 활짝 든다
  act('joy_spring', '달려와 두 손을 짚고 앞으로 넘어 내려서며 두 팔을 활짝 편다', 2.9, {
    base: [{ take: 'run_b', cut: [0.033, 0.41] }, { take: 'handspring', cut: [0.02, 1.5], blend: 0.16 }, { take: 'stop_a', cut: [1.15, 1.95], warp: [[1.15, 0], [1.94, 1.3]], blend: 0.24 }], st: null,
    sim: SPRING, home: [-2, -1, 1.9, 2.4], goals: [],
    arms: {
      R: [[1.05, null], [1.4, { raise: 118, side: 72, bend: 34, fore: 'up+out' }], [1.8, { raise: 138, side: 70, bend: 18, fore: 'up' }], [2.3, { raise: 128, side: 76, bend: 26, fore: 'up' }], [2.9, { raise: 132, side: 74, bend: 22, fore: 'up' }]],
      L: [[0.7, null], ...dense(0.7333, 0.8667, { raise: 160, side: 74, bend: 16, fore: 'up', wrist: 0 }, { raise: 142, side: 82, bend: 22, fore: 'up', wrist: 0 }), [0.95, { raise: 122, side: 84, bend: 20, fore: 'up' }], [1.12, { raise: 82, side: 72, bend: 30, fore: 'front' }], [1.5, { raise: 104, side: 78, bend: 40, fore: 'up+out' }], [1.9, { raise: 124, side: 74, bend: 26, fore: 'up' }], [2.4, { raise: 136, side: 70, bend: 18, fore: 'up' }], [2.9, { raise: 122, side: 76, bend: 30, fore: 'up' }]],
    },
    keys: { hipFlexR: [[0, '+9'], [1.15, '+9'], [1.4, null]], hipFlexL: [[0, '+10'], [0.32, '+10'], [0.5, '+4'], [1.1, '+4'], [1.4, null]], spineBend: [[1.2, null], [1.7, -10], [2.9, -8]], neckBend: [[1.2, null], [1.7, -14], [2.9, -12]], neckTwist: [[1.4, null], [2.0, 14], [2.9, -12]] },
    meta: { go: SPRING, ph: 0 },
  }),
  // 비행기: 두 팔을 날개처럼 펴고 좌우로 기울며 달리다 천천히 선다
  act('joy_plane', '두 팔을 날개처럼 펴고 좌우로 기울며 달린다', 3.2, {
    base: [{ take: 'run_b', cut: [0.033, 0.783] }, { take: 'run_b', cut: [0.033, 0.783], blend: 0 }, { take: 'stop_a', cut: [0.42, 1.95], warp: [[0.42, 0], [1.42, 1.0], [1.94, 1.9]], blend: 0.14 }], st: null,
    sim: PLANE, home: [-2, -1, 2.5, 2.9], goals: [],
    arms: {
      R: [[0, { raise: 92, side: 86, bend: 10, fore: 'out', palm: 60 }], [0.6, { raise: 88, side: 88, bend: 6, fore: 'out', palm: 60 }], [1.35, { raise: 96, side: 86, bend: 8, fore: 'out', palm: 60 }], [2.0, { raise: 90, side: 88, bend: 12, fore: 'out', palm: 60 }], [2.5, { raise: 100, side: 84, bend: 22, fore: 'out+up', palm: 50 }], [3.2, { raise: 112, side: 80, bend: 30, fore: 'out+up', palm: 40 }]],
      L: [[0, { raise: 90, side: 88, bend: 12, fore: 'out', palm: 60 }], [0.6, { raise: 96, side: 86, bend: 8, fore: 'out', palm: 60 }], [1.35, { raise: 88, side: 88, bend: 6, fore: 'out', palm: 60 }], [2.0, { raise: 94, side: 88, bend: 12, fore: 'out', palm: 60 }], [2.5, { raise: 86, side: 86, bend: 24, fore: 'out+up', palm: 50 }], [3.2, { raise: 96, side: 82, bend: 34, fore: 'out+up', palm: 40 }]],
    },
    keys: { hipFlex: [[0, '+6'], [1.4, '+6'], [1.7, null]], roll: [[0, '+0'], [0.6, '+12'], [1.35, '-12'], [2.0, '+8'], [2.5, '+0'], [3.2, '+0']], spineLean: [[0, '+0'], [0.6, '+14'], [1.35, '-14'], [2.0, '+9'], [2.5, '+0'], [3.2, '+0']], neckBend: [[0, '-8'], [2.0, '-8'], [2.6, '-14'], [3.2, '-12']], spineBend: [[0, '-6'], [2.0, '-6'], [2.6, -8], [3.2, -8]] },
    meta: { go: PLANE, ph: 0 },
  }),
  // 춤: 달려와 서서 무릎을 풀고 골반을 비트는 춤
  act('joy_dance', '달려와 서서 무릎을 풀고 몸을 비틀며 춤춘다', 3.0, {
    base: [{ take: 'stop_a', cut: [0.5, 1.2] }, { take: 'dance_twist', cut: [1.0, 3.3], blend: 0.22 }], st: null, goals: [], keys: { hipAbdR: [[0.55, null], [0.82, '+9'], [1.12, '+9'], [1.45, null]], neckBend: [[0.6, null], [1.0, -8], [3.0, -8]], neckTwist: [[0.7, null], [1.2, '+10'], [1.9, '-8'], [2.7, '+8']] },
    sim: [[0, 2.6], [0.2, 2.3], [0.35, 1.8], [0.5, 1.0], [0.65, 0.5], [0.85, 0]], home: [-2, -1, 1.1, 1.5],
    meta: { go: [[0, 2.6], [0.2, 2.3], [0.35, 1.8], [0.5, 1.0], [0.65, 0.5], [0.85, 0]] },
  }),
];
