// 골 세리머니 — 영웅의 성격에 맞는 몸 (party.js 의 표). 앞은 모두 달려와 서는 녹화다
import { act } from './_joy2.mjs';

export default [
  // 군사를 부르듯: 한 팔을 앞으로 뻗어 지휘하고, 주먹을 번쩍 들어 함성을 이끈다
  act('joy_rally', '팔을 뻗어 군사를 부르고 주먹을 번쩍 들어 함성을 이끈다', 3.0, {
    st: [0.22, 26],
    arms: {
      R: [[0.15, null], [0.55, { raise: 58, side: 70, bend: 96, fore: 'up' }], [0.85, { raise: 100, side: 34, bend: 6, fore: 'front', palm: -30 }], [1.2, { raise: 98, side: 60, bend: 8, fore: 'front+out', palm: -30 }], [1.5, { raise: 60, side: 76, bend: 104, fore: 'up' }], [1.76, { raise: 164, side: 60, bend: 10, fore: 'up' }], [2.06, { raise: 128, side: 74, bend: 58, fore: 'up' }], [2.28, { raise: 164, side: 60, bend: 10, fore: 'up' }], [3.0, { raise: 156, side: 64, bend: 16, fore: 'up' }]],
      L: [[0.2, null], [0.9, { raise: 30, side: 130, bend: 56, fore: 'front' }], [1.5, { raise: 34, side: 110, bend: 60, fore: 'front' }], [1.8, { raise: 52, side: 100, bend: 34, fore: 'out+down', palm: 30 }], [3.0, { raise: 44, side: 104, bend: 40, fore: 'out+down', palm: 30 }]],
    },
    keys: {
      spineTwist: [[0.4, null], [0.6, -18], [0.88, 20], [1.25, 4], [1.5, -10], [1.8, 8], [3.0, 6]], spineBend: [[0.4, null], [0.88, 4], [1.5, 2], [1.8, -15], [3.0, -12]], neckBend: [[0.4, null], [0.9, -10], [1.5, -6], [1.8, -24], [3.0, -18]], neckTwist: [[0.4, null], [0.9, -18], [1.25, -4], [1.8, 6], [2.6, -10], [3.0, -10]],
      rootX: [[0.6, null], [0.9, '+0.03'], [1.8, '-0.03'], [3.0, '-0.03']], spineLean: [[0.5, null], [0.9, -3], [1.8, 5], [3.0, 4]],
    }, meta: { fist: 'R' },
  }),
  // 경례
  act('joy_salute', '두 발을 모아 서서 짧고 곧게 경례한다', 2.9, {
    st: [-0.13, 14],
    arms: {
      R: [[0.2, null], [0.68, { raise: 30, side: 40, bend: 60, fore: 'front+in' }], [0.96, { raise: 84, side: 72, bend: 132, fore: 'in+up' }], [1.95, { raise: 84, side: 72, bend: 132, fore: 'in+up' }], [2.22, { raise: 40, side: 40, bend: 60, fore: 'front+down' }], [2.5, { raise: 8, side: 80, bend: 14, fore: 'down' }], [2.9, { raise: 8, side: 80, bend: 14, fore: 'down' }]],
      L: [[0.2, null], [0.8, { raise: 7, side: 80, bend: 14, fore: 'down' }], [2.9, { raise: 7, side: 80, bend: 14, fore: 'down' }]],
    },
    goals: [{ at: 'fingersR', t: [0.98, 1.94], rel: 'head', pos: [-0.085, 0.165, 0.095], dir: [0.5, -0.8, -0.2], dirW: 0.3, ease: [0.22, 0.2] }],
    keys: { spineBend: [[0.4, null], [0.95, -9], [2.9, -7]], neckBend: [[0.4, null], [0.95, -5], [2.1, -4], [2.4, 6], [2.9, -4]], rootY: [[0.5, null], [0.9, '+0.012'], [2.9, '+0.012']], neckTwist: [[0.5, null], [0.95, 0], [2.0, 0], [2.4, 14], [2.9, 12]], spineTwist: [[0.5, null], [0.95, 0], [2.9, 0]], spineLean: [[0.5, null], [0.95, 0], [2.9, 0]] },
  }),
  // 활쏘기: 왼팔로 활을 들고 하늘 쪽으로 당겨 → 놓는다
  act('joy_archer', '하늘을 향해 활을 당겨 겨누고 놓는다', 3.0, {
    st: [0.3, 58],
    arms: {
      L: [[0.15, null], [0.62, { raise: 60, side: 40, bend: 40, fore: 'front' }], [0.95, { raise: 114, side: 94, bend: 6, fore: 'front+up' }], [2.3, { raise: 114, side: 96, bend: 6, fore: 'front+up' }], [3.0, { raise: 104, side: 96, bend: 12, fore: 'front+up' }]],
      R: [[0.15, null], [0.66, { raise: 62, side: 24, bend: 50, fore: 'front+in' }], [0.95, { raise: 82, side: 26, bend: 70, fore: 'in+front' }], [1.45, { raise: 100, side: 104, bend: 138, fore: 'in+up' }], [1.98, { raise: 102, side: 108, bend: 140, fore: 'in+up' }], [2.12, { raise: 96, side: 122, bend: 96, fore: 'up+out' }], [2.5, { raise: 84, side: 118, bend: 74, fore: 'up+out' }], [3.0, { raise: 64, side: 112, bend: 70, fore: 'up+out' }]],
    },
    keys: {
      spineTwist: [[0.4, null], [0.95, -10], [1.5, -14], [2.0, -14], [2.14, -18], [3.0, -10]], neckTwist: [[0.4, null], [0.95, 50], [2.0, 56], [3.0, 46]], neckBend: [[0.4, null], [1.0, -14], [2.0, -16], [3.0, -18]], spineBend: [[0.4, null], [1.0, -8], [1.5, -13], [2.0, -14], [2.14, -9], [3.0, -8]],
      spineLean: [[0.4, null], [1.0, 9], [1.5, 13], [2.0, 14], [3.0, 8]], rootX: [[0.6, null], [1.0, '+0.0'], [1.5, '-0.05'], [2.0, '-0.055'], [2.2, '-0.02'], [3.0, '-0.02']],
    }, meta: { fist: 'L' },
  }),
  // 알통: 두 팔을 굽혀 올리고 몸을 튼다
  act('joy_flex', '두 팔을 굽혀 알통을 뽐내고 몸을 틀어 한 번 더 뽐낸다', 3.0, {
    st: [0.24, 28],
    arms: {
      R: [[0.15, null], [0.6, { raise: 40, side: 60, bend: 70, fore: 'front+down' }], [0.92, { raise: 94, side: 88, bend: 122, fore: 'up+in' }], [1.45, { raise: 96, side: 88, bend: 128, fore: 'up+in' }], [1.7, { raise: 70, side: 60, bend: 70, fore: 'front+down' }], [2.05, { raise: 34, side: 66, bend: 104, fore: 'in+front' }], [2.4, { raise: 30, side: 72, bend: 110, fore: 'in+front' }], [3.0, { raise: 32, side: 70, bend: 106, fore: 'in+front' }]],
      L: [[0.15, null], [0.66, { raise: 44, side: 58, bend: 66, fore: 'front+down' }], [0.98, { raise: 90, side: 90, bend: 118, fore: 'up+in' }], [1.45, { raise: 92, side: 90, bend: 126, fore: 'up+in' }], [1.75, { raise: 66, side: 62, bend: 66, fore: 'front+down' }], [2.1, { raise: 36, side: 62, bend: 98, fore: 'in+front' }], [2.4, { raise: 32, side: 68, bend: 106, fore: 'in+front' }], [3.0, { raise: 34, side: 66, bend: 102, fore: 'in+front' }]],
    },
    keys: {
      spineBend: [[0.4, null], [0.65, 14], [0.98, -14], [1.45, -12], [1.72, 6], [2.1, 18], [2.4, 20], [3.0, 14]], spineTwist: [[0.4, null], [0.98, 8], [1.45, 6], [2.1, -18], [3.0, -14]], neckTwist: [[0.4, null], [0.98, -34], [1.3, -36], [1.5, 24], [2.1, 14], [3.0, 10]], neckBend: [[0.4, null], [0.98, -6], [1.45, -4], [2.1, -20], [3.0, -16]],
      rootY: [[0.4, null], [0.66, '-0.07'], [0.98, '-0.02'], [1.5, '-0.02'], [2.1, '-0.1'], [3.0, '-0.08']], shrug: [[1.8, 0], [2.1, 14], [3.0, 10]], spineLean: [[0.5, null], [0.98, -5], [1.5, -3], [2.1, 4], [3.0, 3]],
    }, meta: { fist: true },
  }),
  // 포효: 몸을 낮췄다가 가슴을 열며 외친다
  act('joy_roar', '몸을 낮췄다가 가슴을 활짝 열고 하늘에 대고 외친다', 2.9, {
    st: [0.26, 28],
    arms: {
      R: [[0.15, null], [0.62, { raise: 54, side: 26, bend: 112, fore: 'up+in' }], [0.95, { raise: 50, side: 118, bend: 38, fore: 'down+out' }], [1.5, { raise: 56, side: 114, bend: 46, fore: 'out+down' }], [2.0, { raise: 62, side: 108, bend: 56, fore: 'out+front' }], [2.9, { raise: 50, side: 110, bend: 54, fore: 'out+front' }]],
      L: [[0.15, null], [0.66, { raise: 50, side: 28, bend: 116, fore: 'up+in' }], [1.0, { raise: 46, side: 116, bend: 42, fore: 'down+out' }], [1.5, { raise: 52, side: 116, bend: 50, fore: 'out+down' }], [2.1, { raise: 58, side: 106, bend: 60, fore: 'out+front' }], [2.9, { raise: 46, side: 110, bend: 56, fore: 'out+front' }]],
    },
    keys: {
      spineBend: [[0.35, null], [0.64, 30], [0.98, -22], [1.5, -24], [2.0, -18], [2.9, -8]], neckBend: [[0.35, null], [0.64, 16], [1.0, -34], [1.5, -38], [2.0, -28], [2.9, -8]],
      rootY: [[0.4, null], [0.66, '-0.14'], [1.0, '-0.05'], [1.5, '-0.06'], [2.9, '-0.04']], neckTwist: [[0.5, null], [1.0, 0], [1.4, 12], [1.8, -12], [2.9, -6]], spineTwist: [[0.5, null], [1.4, 6], [1.8, -7], [2.9, 0]],
    }, meta: { fist: true },
  }),
  // 인사: 가슴에 손을 얹고 허리를 굽혀 절한다
  act('joy_bow', '가슴에 손을 얹고 다른 팔을 펴며 허리를 굽혀 절한다', 3.2, {
    st: [0.1, 24],
    arms: {
      R: [[0.2, null], [0.8, { raise: 40, side: 40, bend: 108, fore: 'in+up' }], [2.3, { raise: 40, side: 40, bend: 108, fore: 'in+up' }], [2.75, { raise: 86, side: 78, bend: 40, fore: 'out+up', palm: 60 }], [3.2, { raise: 92, side: 82, bend: 34, fore: 'out+up', palm: 60 }]],
      L: [[0.2, null], [0.8, { raise: 34, side: 70, bend: 40, fore: 'out+front', palm: 50 }], [1.3, { raise: 64, side: 108, bend: 20, fore: 'out', palm: 50 }], [1.9, { raise: 62, side: 112, bend: 22, fore: 'out', palm: 50 }], [2.5, { raise: 22, side: 90, bend: 36, fore: 'front+down' }], [3.2, { raise: 16, side: 90, bend: 30, fore: 'front+down' }]],
    },
    goals: [{ at: 'palmR', t: [0.85, 2.2], rel: 'spine2', pos: [0.05, 0.03, 0.135], dir: [0.1, 0, -1], ease: [0.3, 0.3], dirW: 0.6 }],
    keys: {
      pitch: [[0.6, null], [0.95, '+0'], [1.4, '+22'], [1.95, '+22'], [2.4, null]], rootZ: [[0.6, null], [0.95, '+0'], [1.4, '-0.07'], [1.95, '-0.07'], [2.4, null]],
      spineBend: [[0.4, null], [0.9, -6], [1.4, 24], [1.95, 24], [2.45, -4], [3.2, -7]], neckBend: [[0.4, null], [0.9, -8], [1.4, 22], [1.95, 20], [2.45, -4], [3.2, -10]], neckTwist: [[0.5, null], [0.9, 10], [1.4, 0], [2.0, 0], [2.7, -16], [3.2, -16]], spineTwist: [[0.5, null], [1.4, -6], [2.0, -6], [2.7, 8], [3.2, 6]],
    },
  }),
  // 손 흔들기: 관중석 끝까지 크게
  act('joy_wave', '한 손을 크게 흔들며 관중석을 돌아본다', 3.0, {
    arms: {
      R: [[0.15, null], [0.65, { raise: 120, side: 70, bend: 50, fore: 'up+out', palm: 50 }], [0.92, { raise: 142, side: 82, bend: 34, fore: 'up+out', palm: 50 }], [1.18, { raise: 140, side: 64, bend: 48, fore: 'up+in', palm: 50 }], [1.46, { raise: 144, side: 84, bend: 32, fore: 'up+out', palm: 50 }], [1.74, { raise: 140, side: 64, bend: 48, fore: 'up+in', palm: 50 }], [2.02, { raise: 144, side: 84, bend: 32, fore: 'up+out', palm: 50 }], [2.3, { raise: 138, side: 66, bend: 48, fore: 'up+in', palm: 50 }], [2.6, { raise: 134, side: 84, bend: 34, fore: 'up+out', palm: 50 }], [3.0, { raise: 126, side: 76, bend: 46, fore: 'up', palm: 50 }]],
      L: [[0.2, null], [0.9, { raise: 26, side: 98, bend: 46, fore: 'front+down' }], [1.6, { raise: 40, side: 88, bend: 44, fore: 'out+front', palm: 50 }], [3.0, { raise: 24, side: 98, bend: 40, fore: 'front+down' }]],
    },
    keys: {
      spineTwist: [[0.5, null], [0.9, -14], [1.4, -10], [2.1, 16], [3.0, 14]], neckTwist: [[0.5, null], [0.9, -30], [1.4, -22], [2.1, 26], [3.0, 24]], neckBend: [[0.5, null], [0.9, -12], [3.0, -12]], spineBend: [[0.5, null], [0.9, -9], [3.0, -8]], spineLean: [[0.5, null], [0.9, -7], [2.1, -5], [3.0, -4]], rootX: [[0.6, null], [0.95, '+0.045'], [1.5, '+0.03'], [2.1, '-0.03'], [3.0, '-0.03']],
    },
  }),
  // 칼을 뽑듯: 왼쪽 허리에서 뽑아 하늘로
  act('joy_sword', '왼쪽 허리에서 칼을 뽑듯 팔을 휘둘러 하늘을 가리킨다', 3.0, {
    st: [0.26, 26],
    arms: {
      R: [[0.15, null], [0.6, { raise: 38, side: 8, bend: 76, fore: 'in+down' }], [0.86, { raise: 34, side: 6, bend: 82, fore: 'in+down' }], [1.06, { raise: 96, side: 58, bend: 20, fore: 'front+out' }], [1.24, { raise: 158, side: 74, bend: 8, fore: 'up' }], [2.0, { raise: 164, side: 62, bend: 8, fore: 'up' }], [2.35, { raise: 88, side: 46, bend: 10, fore: 'front', palm: -20 }], [3.0, { raise: 88, side: 46, bend: 12, fore: 'front', palm: -20 }]],
      L: [[0.2, null], [0.65, { raise: 14, side: 60, bend: 60, fore: 'in+front' }], [0.9, { raise: 14, side: 70, bend: 62, fore: 'in+front' }], [1.24, { raise: 40, side: 118, bend: 40, fore: 'out+down' }], [3.0, { raise: 32, side: 116, bend: 52, fore: 'front+down' }]],
    },
    keys: {
      spineTwist: [[0.4, null], [0.86, 26], [1.1, -4], [1.3, -20], [2.0, -14], [2.4, 6], [3.0, 6]], spineBend: [[0.4, null], [0.86, 16], [1.28, -14], [2.0, -12], [2.4, -2], [3.0, -4]], neckBend: [[0.4, null], [0.86, -4], [1.28, -26], [2.0, -20], [2.4, -6], [3.0, -8]], neckTwist: [[0.4, null], [0.86, -16], [1.3, 0], [2.4, -8], [3.0, -8]],
      rootY: [[0.4, null], [0.86, '-0.1'], [1.26, '-0.02'], [2.0, '-0.02'], [2.4, '-0.06'], [3.0, '-0.05']], rootX: [[0.6, null], [0.86, '+0.04'], [1.3, '-0.04'], [2.4, '+0.0'], [3.0, '+0.0']],
    }, meta: { fist: true },
  }),
  // 한쪽 무릎을 꿇고 두 손을 모아 올려다본다
  act('joy_pray', '한쪽 무릎을 꿇고 두 손을 모아 하늘을 올려다본다', 3.2, {
    st: null, feet: { L: [], R: [] }, goals: [{ at: 'footR', lock: [0.4, 0.62], ease: [0.2, 0.2] }, { at: 'footL', lock: [0.6, 3.2], pos: [0.16, null], yaw: 8, ease: [0.18, 0.1] },
      { at: 'palmR', t: [1.05, 3.2], rel: 'spine2', pos: [-0.008, 0.1, 0.26], dir: [1, 0, 0], fingers: 'up+front', fingersW: 0.6, dirW: 0.8, ease: [0.35, 0.1] }, { at: 'palmL', t: [1.05, 3.2], rel: 'spine2', pos: [0.008, 0.1, 0.26], dir: [-1, 0, 0], fingers: 'up+front', fingersW: 0.6, dirW: 0.8, ease: [0.35, 0.1] }],
    arms: { both: [[0.2, null], [0.65, { raise: 34, side: 50, bend: 50, fore: 'front+out' }], [1.0, { raise: 34, side: 34, bend: 104, fore: 'up+in' }], [3.2, { raise: 34, side: 34, bend: 104, fore: 'up+in' }]] },
    keys: {
      rootY: [[0.45, null], [0.74, 0.85], [0.99, 0.53], [1.1, 0.49], [3.2, 0.49]], rootZ: [[0.5, null], [1.0, 1.13], [3.2, 1.13]], rootX: [[0.5, null], [1.0, -0.12], [3.2, -0.12]], pitch: [[0.5, null], [0.8, 8], [1.1, 0], [3.2, -3]], yaw: [[0.5, null], [1.0, 0], [3.2, 0]], roll: [[0.5, null], [1.0, 0], [3.2, 0]],
      hipFlexR: [[0.6, null], [0.98, 4], [3.2, 2]], kneeR: [[0.52, null], [0.8, 82], [1.02, 103], [3.2, 102]], ankleR: [[0.55, null], [0.72, 6], [0.98, 28], [3.2, 34]], hipAbdR: [[0.6, null], [1.0, 6], [3.2, 6]], hipRotR: [[0.6, null], [1.0, 0], [3.2, 0]],
      spineBend: [[0.45, null], [0.9, 12], [1.2, 6], [1.7, -10], [3.2, -14]], neckBend: [[0.45, null], [0.9, 14], [1.35, 20], [1.8, -20], [2.3, -30], [3.2, -28]], neckTwist: [[0.5, null], [1.0, 0], [3.2, 0]], spineTwist: [[0.5, null], [1.0, 0], [3.2, 0]], spineLean: [[0.5, null], [1.0, 0], [3.2, 0]],
    },
  }),
];
