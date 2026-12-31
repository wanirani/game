// 골 세리머니 — 상점의 세리머니(stylecele.js 의 ce_*)가 쓰는 몸. 앞은 모두 달려와 서는 녹화다
import { act, stop, feet, GO, PH } from './_joy2.mjs';

/** 다리를 꼬고 앉은 자세 */
const SIT = { pitch: -14, hipFlexR: 111, hipFlexL: 108, hipAbdR: 42, hipAbdL: 27, hipRot: 54, kneeR: 141, kneeL: 116, ankle: 15 };
/** 무릎 미끄럼의 빠르기: 0.37초까지 내달리고 0.97초에 걸쳐 고르게 선다 (stylecele.js 의 slide 와 같은 길이) */
const SLIDE = [[0, 3.3], [0.2, 4.0], [0.3667, 4.2], [0.85, 2.1], [1.3333, 0]];
export default [
  // 불끈: 무릎을 차올리며 아래에서 위로 올려 치는 주먹 → 한 번 더
  act('joy_fist', '무릎을 차올리며 주먹을 올려 치고 불끈 쥔다', 2.9, {
    st: null, goals: [{ at: 'footR', lock: [0.4, 2.9], ease: [0.2, 0.1] }, { at: 'footL', lock: [1.06, 2.9], pos: [0.18, null], yaw: 24, ease: [0.2, 0.1] }], feet: { L: [], R: [] },
    arms: {
      R: [[0.15, null], [0.55, { raise: 34, side: 158, bend: 82, fore: 'front+down' }], [0.82, { raise: 74, side: 48, bend: 98, fore: 'up' }], [1.12, { raise: 64, side: 54, bend: 104, fore: 'up' }], [1.42, { raise: 40, side: 146, bend: 92, fore: 'front' }], [1.64, { raise: 72, side: 48, bend: 98, fore: 'up' }], [2.1, { raise: 62, side: 54, bend: 106, fore: 'up' }], [2.9, { raise: 56, side: 56, bend: 106, fore: 'up' }]],
      L: [[0.2, null], [0.6, { raise: 46, side: 60, bend: 74, fore: 'front' }], [0.85, { raise: 40, side: 140, bend: 80, fore: 'front+down' }], [1.4, { raise: 40, side: 60, bend: 84, fore: 'front+up' }], [1.66, { raise: 36, side: 142, bend: 92, fore: 'front' }], [2.9, { raise: 28, side: 128, bend: 78, fore: 'front' }]],
    },
    keys: {
      hipFlexL: [[0.5, null], [0.84, 84], [0.96, 60], [1.08, null]], kneeL: [[0.5, null], [0.82, 98], [0.96, 66], [1.08, null]], ankleL: [[0.6, null], [0.84, 6], [1.08, null]],
      rootY: [[0.35, null], [0.58, '-0.07'], [0.84, '+0.03'], [1.12, '-0.05'], [1.42, '-0.08'], [1.66, '-0.02'], [2.9, '-0.02']], rootX: [[0.5, null], [0.84, '-0.05'], [1.1, '+0.03'], [1.6, '-0.03'], [2.9, '-0.02']],
      spineBend: [[0.3, null], [0.58, 22], [0.84, 6], [1.0, -4], [1.42, 16], [1.66, -4], [2.9, -5]], spineTwist: [[0.4, null], [0.58, -26], [0.84, 20], [1.1, 10], [1.42, -20], [1.66, 18], [2.9, 12]], spineLean: [[0.5, null], [0.84, 6], [1.4, 4], [1.66, -5], [2.9, -3]],
      neckBend: [[0.3, null], [0.58, 4], [0.86, -10], [1.42, -10], [1.7, -20], [2.9, -14]], neckTwist: [[0.4, null], [0.84, -16], [1.66, -14], [2.9, -8]],
    }, meta: { fist: true },
  }),
  // 폴짝: 무릎을 접으며 세 번 튀어 오른다
  act('joy_hopin', '달려와 두 팔을 들고 폴짝폴짝 뛴다', 2.6, {
    base: [{ take: 'stop_a', cut: [0.5, 0.96] }, ...[0, 1, 2].map((i) => ({ take: 'jump_2ft_a', cut: [i ? 0.36 : 0.3, i < 2 ? 0.94 : 1.3], blend: i ? 0.1 : 0.16 }))], st: null,
    sim: [[0, 2.6], [0.2, 2.3], [0.35, 1.7], [0.5, 0.9], [0.62, 0.4], [0.75, 0]], home: [-2, -1, 1.0, 1.4], goals: [],
    arms: {
      R: [[0.15, null], [0.5, { raise: 84, side: 60, bend: 60, fore: 'up+front' }], [0.8, { raise: 146, side: 62, bend: 26, fore: 'up' }], [1.05, { raise: 118, side: 70, bend: 62, fore: 'up' }], [1.32, { raise: 152, side: 64, bend: 18, fore: 'up' }], [1.55, { raise: 118, side: 70, bend: 62, fore: 'up' }], [1.8, { raise: 150, side: 62, bend: 20, fore: 'up' }], [2.6, { raise: 128, side: 70, bend: 48, fore: 'up' }]],
      L: [[0.15, null], [0.55, { raise: 72, side: 66, bend: 70, fore: 'up+front' }], [0.86, { raise: 134, side: 66, bend: 34, fore: 'up' }], [1.12, { raise: 108, side: 72, bend: 72, fore: 'up' }], [1.38, { raise: 140, side: 66, bend: 28, fore: 'up' }], [1.62, { raise: 108, side: 72, bend: 72, fore: 'up' }], [1.86, { raise: 142, side: 66, bend: 26, fore: 'up' }], [2.6, { raise: 118, side: 72, bend: 56, fore: 'up' }]],
    },
    keys: { neckBend: [[0.4, null], [0.8, -16], [2.6, -14]], spineBend: [[0.5, null], [0.8, -10], [1.05, 0], [1.32, -10], [1.55, 0], [1.8, -10], [2.6, -6]], spineTwist: [[0.6, null], [0.9, 10], [1.4, -12], [1.9, 10], [2.6, 0]], spineLean: [[0.6, null], [0.9, 5], [1.4, -5], [1.9, 5], [2.6, 0]] },
    meta: { go: [[0, 2.6], [0.2, 2.3], [0.35, 1.7], [0.5, 0.9], [0.62, 0.4], [0.75, 0]] },
  }),
  // 박수: 머리 위 손뼉을 관중석 한쪽에서 다른 쪽으로 돌리고, 손을 흔든다
  act('joy_clap', '머리 위로 손뼉을 치며 관중석을 돌아보고 손을 흔든다', 3.0, {
    arms: {
      R: [[0.1, null], [0.55, { raise: 118, side: 56, bend: 62, fore: 'up+in' }], [2.0, { raise: 118, side: 56, bend: 62, fore: 'up+in' }], [2.3, { raise: 122, side: 78, bend: 48, fore: 'up+out', palm: 40 }], [2.48, { raise: 118, side: 82, bend: 62, fore: 'up+in', palm: 40 }], [2.66, { raise: 122, side: 78, bend: 48, fore: 'up+out', palm: 40 }], [2.84, { raise: 118, side: 82, bend: 62, fore: 'up+in', palm: 40 }], [3.0, { raise: 120, side: 80, bend: 54, fore: 'up', palm: 40 }]],
      L: [[0.1, null], [0.55, { raise: 118, side: 56, bend: 62, fore: 'up+in' }], [2.0, { raise: 112, side: 58, bend: 66, fore: 'up+in' }], [2.4, { raise: 32, side: 80, bend: 50, fore: 'front+down' }], [3.0, { raise: 18, side: 84, bend: 34, fore: 'front+down' }]],
    },
    goals: [
      { at: 'palmR', t: [0.62, 2.0], rel: 'spine2', dir: [1, 0, 0.1], fingers: 'up', ease: [0.3, 0.3], pos: [[0.62, [-0.17, 0.5, 0.2]], [0.74, [-0.012, 0.54, 0.22]], [0.9, [-0.27, 0.47, 0.17]], [1.05, [-0.012, 0.56, 0.21]], [1.21, [-0.27, 0.47, 0.17]], [1.36, [-0.012, 0.56, 0.2]], [1.52, [-0.27, 0.47, 0.17]], [1.67, [-0.012, 0.55, 0.21]], [1.86, [-0.2, 0.5, 0.2]], [2.0, [-0.03, 0.5, 0.24]]] },
      { at: 'palmL', t: [0.62, 2.0], rel: 'spine2', dir: [-1, 0, 0.1], fingers: 'up', ease: [0.3, 0.3], pos: [[0.62, [0.17, 0.5, 0.2]], [0.74, [0.012, 0.54, 0.22]], [0.9, [0.27, 0.47, 0.17]], [1.05, [0.012, 0.56, 0.21]], [1.21, [0.27, 0.47, 0.17]], [1.36, [0.012, 0.56, 0.2]], [1.52, [0.27, 0.47, 0.17]], [1.67, [0.012, 0.55, 0.21]], [1.86, [0.2, 0.5, 0.2]], [2.0, [0.03, 0.5, 0.24]]] },
    ],
    keys: {
      spineTwist: [[0.5, null], [0.75, 14], [1.05, 14], [1.36, -10], [1.7, -14], [2.2, -4], [3.0, 0]], spineLean: [[0.5, null], [0.75, -5], [1.36, 4], [1.7, 5], [3.0, 0]], neckTwist: [[0.5, null], [0.75, 22], [1.05, 20], [1.36, -18], [1.75, -24], [2.4, 6], [3.0, 8]], neckBend: [[0.5, null], [0.8, -14], [1.8, -12], [2.4, -4], [3.0, -4]],
      spineBend: [[0.5, null], [0.8, -8], [1.9, -6], [2.3, 2], [3.0, 0]], rootX: [[0.6, null], [0.95, '+0.03'], [1.6, '-0.04'], [2.4, '+0.01'], [3.0, '+0.01']],
    },
  }),
  // 점프 주먹: 뛰어오르며 허공을 두 번 친다
  act('joy_punch', '뛰어오르며 주먹으로 하늘을 두 번 친다', 2.8, {
    base: [{ take: 'stop_a', cut: [0.5, 0.93] }, { take: 'jump_big', cut: [0.24, 1.3], blend: 0.18 }, { take: 'jump_big', cut: [0.3, 2.0], blend: 0.14, mirror: true }], st: null,
    sim: [[0, 2.6], [0.2, 2.3], [0.35, 1.7], [0.5, 0.9], [0.62, 0.4], [0.75, 0]], home: [-2, -1, 1.1, 1.5], goals: [],
    arms: {
      // 모으는 동안(0.32 – 0.42) 오른팔은 굽혀 몸통 곁에 조금만 뒤로: 녹화의 팔은 등 뒤로 넘어가고 윗몸이 42° 숙어 두 어깨가 한 줄로 네모나 보였다. 허리도 그동안 16° 덜 굽힌다 (spineBend)
      // 주먹은 어깨 앞을 지나 귀 옆으로 오르고 앞으로 내려온다 (뒤에서 곧장 올리면 아래팔이 머리 뒤로 접힌다)
      R: [[0.12, null], [0.32, { raise: 24, side: 146, bend: 100, fore: 'front' }], [0.42, { raise: 26, side: 128, bend: 104, fore: 'front' }], [0.54, { raise: 34, side: 96, bend: 108, fore: 'front+up' }], [0.7, { raise: 84, side: 32, bend: 112, fore: 'up' }], [0.88, { raise: 162, side: 42, bend: 14, fore: 'up' }], [1.06, { raise: 138, side: 40, bend: 46, fore: 'up' }], [1.24, { raise: 84, side: 38, bend: 106, fore: 'up' }], [1.44, { raise: 38, side: 88, bend: 110, fore: 'front+up' }], [1.72, { raise: 34, side: 124, bend: 100, fore: 'front' }], [2.1, { raise: 40, side: 104, bend: 112, fore: 'up+front' }], [2.8, { raise: 36, side: 100, bend: 104, fore: 'up+front' }]],
      L: [[0.15, null], [0.6, { raise: 48, side: 50, bend: 92, fore: 'up+front' }], [0.88, { raise: 32, side: 122, bend: 96, fore: 'front' }], [1.34, { raise: 34, side: 96, bend: 110, fore: 'front+up' }], [1.54, { raise: 84, side: 32, bend: 112, fore: 'up' }], [1.72, { raise: 162, side: 42, bend: 14, fore: 'up' }], [1.92, { raise: 136, side: 42, bend: 50, fore: 'up' }], [2.16, { raise: 74, side: 46, bend: 112, fore: 'up' }], [2.8, { raise: 48, side: 80, bend: 108, fore: 'up' }]],
    },
    keys: { hipFlexL: [[0.74, null], [0.92, '+6'], [1.12, null]], spineTwist: [[0.4, null], [0.6, -16], [0.86, 16], [1.4, 18], [1.7, -16], [2.2, -4], [2.8, 0]], neckBend: [[0.18, null], [0.4, '+8'], [0.86, -26], [1.35, -4], [1.7, -26], [2.2, -16], [2.8, -12]], spineBend: [[0.18, null], [0.4, '-16'], [0.86, -12], [1.3, 8], [1.7, -12], [2.1, 4], [2.8, 0]] },
    meta: { go: [[0, 2.6], [0.2, 2.3], [0.35, 1.7], [0.5, 0.9], [0.62, 0.4], [0.75, 0]], fist: true },
  }),
  // 하늘 보기 · 손가락: 관중 한쪽을 가리키고, 다른 손으로 다른 쪽, 가슴에 손을 얹고 고개를 숙인다
  act('joy_point', '관중을 하나하나 가리키고 가슴에 손을 얹어 고개를 숙인다', 3.0, {
    arms: {
      R: [[0.15, null], [0.5, { raise: 60, side: 40, bend: 90, fore: 'up' }], [0.78, { raise: 106, side: 62, bend: 6, fore: 'out+front', palm: -30 }], [1.2, { raise: 104, side: 54, bend: 10, fore: 'front+out', palm: -30 }], [1.62, { raise: 58, side: 40, bend: 96, fore: 'in+front' }], [2.0, { raise: 46, side: 42, bend: 112, fore: 'in+up' }], [3.0, { raise: 46, side: 42, bend: 112, fore: 'in+up' }]],
      L: [[0.2, null], [0.8, { raise: 24, side: 120, bend: 44, fore: 'front+down' }], [1.05, { raise: 56, side: 46, bend: 84, fore: 'up+front' }], [1.34, { raise: 104, side: 58, bend: 8, fore: 'out+front', palm: -30 }], [1.66, { raise: 98, side: 62, bend: 14, fore: 'out+front', palm: -30 }], [2.15, { raise: 30, side: 90, bend: 40, fore: 'out+down' }], [3.0, { raise: 16, side: 80, bend: 26, fore: 'front+down' }]],
    },
    goals: [{ at: 'palmR', t: [1.95, 3.0], rel: 'spine2', pos: [0.055, 0.06, 0.135], dir: [0.1, 0, -1], ease: [0.3, 0.1], dirW: 0.6 }],
    keys: {
      spineTwist: [[0.4, null], [0.8, 22], [1.15, 12], [1.4, -20], [1.7, -16], [2.2, 0], [3.0, 0]], neckTwist: [[0.4, null], [0.8, -34], [1.15, -20], [1.4, 34], [1.7, 26], [2.2, 0], [3.0, 0]], neckBend: [[0.4, null], [0.8, -8], [1.6, -8], [2.15, 24], [2.6, 30], [3.0, 26]],
      spineBend: [[0.4, null], [0.8, -8], [1.7, -6], [2.2, 8], [2.6, 14], [3.0, 12]], rootX: [[0.6, null], [0.9, '-0.05'], [1.45, '+0.03'], [2.2, '-0.01'], [3.0, '-0.01']], spineLean: [[0.5, null], [0.8, 6], [1.4, -6], [2.2, 0], [3.0, 0]],
    }, meta: { point: true },
  }),
  // 차 한 모금: 왼손 접시, 오른손 찻잔. 한 모금 마시고 흐뭇하게 고개를 끄덕인다
  act('joy_tea', '접시를 받쳐 들고 차를 한 모금 마신 뒤 고개를 끄덕인다', 3.2, {
    st: [0.1, 34],
    arms: {
      R: [[0.2, null], [0.6, { raise: 24, side: 30, bend: 100, fore: 'front+up' }], [1.05, { raise: 42, side: 62, bend: 122, fore: 'up+in' }], [1.75, { raise: 46, side: 64, bend: 122, fore: 'up+in' }], [2.2, { raise: 24, side: 30, bend: 100, fore: 'front+up' }], [3.2, { raise: 24, side: 30, bend: 100, fore: 'front+up' }]],
      L: [[0.15, null], [0.36, { raise: 32, side: 56, bend: 78, fore: 'front' }], [0.6, { raise: 26, side: 40, bend: 84, fore: 'front+in' }], [3.2, { raise: 26, side: 38, bend: 84, fore: 'front+in' }]],
    },
    goals: [
      { at: 'palmL', t: [0.65, 3.2], rel: 'spine2', pos: [0.105, -0.12, 0.295], dir: [-0.15, 1, 0], fingers: 'in+front', fingersW: 0.6, dirW: 1, ease: [0.3, 0.1] },
      { at: 'palmR', t: [0.65, 3.2], rel: 'spine2', dir: [1, 0, 0.1], fingers: 'front+up+in', fingersW: 0.4, dirW: 0.6, ease: [0.3, 0.1], pos: [[0.65, [-0.04, -0.03, 0.3]], [0.85, [-0.04, -0.03, 0.3]], [1.12, [-0.085, 0.13, 0.28]], [1.3, [-0.085, 0.165, 0.235]], [1.65, [-0.085, 0.165, 0.235]], [2.05, [-0.04, -0.02, 0.29]], [3.2, [-0.04, -0.03, 0.29]]] },
    ],
    keys: {
      rootX: [[0.6, null], [1.0, '-0.06'], [3.2, '-0.05']], spineLean: [[0.6, null], [1.0, 4], [3.2, 3]],
      spineBend: [[0.5, null], [1.0, -4], [1.4, -13], [1.65, -12], [2.05, 0], [2.4, 12], [2.7, 10], [3.2, 0]], neckBend: [[0.5, null], [1.0, 2], [1.35, -20], [1.65, -18], [2.05, -2], [2.4, 16], [2.7, 13], [3.2, -2]],
      neckTwist: [[0.5, null], [1.0, 0], [1.9, 0], [2.1, 14], [2.9, 10], [3.2, 6]], neckLean: [[1.8, null], [2.1, 6], [2.6, 4], [3.2, 0]],
    }, meta: { cup: true },
  }),
  // 사진 한 장: 무릎을 굽혀 관중을 찍고, 몸을 돌려 한 장 더
  act('joy_photo', '사진기를 눈에 대고 관중을 찍고 몸을 돌려 한 장 더 찍는다', 3.0, {
    st: [0.22, 26],
    arms: {
      R: [[0.2, null], [0.6, { raise: 40, side: 36, bend: 112, fore: 'up+front' }], [3.0, { raise: 48, side: 46, bend: 126, fore: 'up+in' }]],
      L: [[0.2, null], [0.64, { raise: 40, side: 36, bend: 112, fore: 'up+front' }], [3.0, { raise: 44, side: 40, bend: 126, fore: 'up+in' }]],
    },
    goals: [
      { at: 'palmR', t: [0.8, 3.0], rel: 'head', dir: [1, 0, -0.1], fingers: 'front+up', fingersW: 0.6, dirW: 0.9, ease: [0.32, 0.1], pos: [[0.8, [-0.1, 0.085, 0.185]], [1.36, [-0.1, 0.085, 0.185]], [1.55, [-0.1, -0.07, 0.26]], [1.75, [-0.1, -0.05, 0.25]], [2.0, [-0.1, 0.085, 0.185]], [3.0, [-0.1, 0.085, 0.185]]] },
      { at: 'palmL', t: [0.86, 3.0], rel: 'head', dir: [-0.8, 0.5, -0.1], fingers: 'front+up', fingersW: 0.6, dirW: 0.7, ease: [0.32, 0.1], pos: [[0.86, [0.095, 0.05, 0.2]], [1.36, [0.095, 0.05, 0.2]], [1.55, [0.095, -0.1, 0.27]], [1.75, [0.095, -0.08, 0.26]], [2.0, [0.095, 0.05, 0.2]], [3.0, [0.095, 0.05, 0.2]]] },
    ],
    keys: {
      rootY: [[0.5, null], [0.95, '-0.11'], [1.36, '-0.12'], [1.62, '-0.03'], [2.0, '-0.15'], [3.0, '-0.14']], rootX: [[0.6, null], [1.0, '-0.03'], [2.0, '+0.05'], [3.0, '+0.05']],
      spineBend: [[0.5, null], [0.95, 10], [1.08, 12], [1.14, 6], [1.24, 11], [1.6, 0], [2.0, 12], [2.16, 14], [2.22, 8], [2.32, 13], [3.0, 11]], spineTwist: [[0.5, null], [0.95, -14], [1.4, -14], [2.0, 24], [3.0, 24]], spineLean: [[0.5, null], [0.95, 6], [1.4, 6], [2.0, -8], [3.0, -8]],
      neckBend: [[0.5, null], [0.95, 0], [1.4, 0], [1.6, 10], [2.0, 0], [3.0, 0]], neckTwist: [[0.5, null], [0.95, -6], [1.4, -6], [2.0, 14], [3.0, 14]], neckLean: [[0.5, null], [0.95, 8], [1.4, 8], [2.0, -6], [3.0, -6]],
    }, meta: { cam: true },
  }),
  // 아기 어르기
  act('joy_baby', '두 팔로 아기를 안고 좌우로 어른다', 3.3, {
    st: [0.2, 22],
    arms: {
      R: [[0.2, null], [0.65, { raise: 22, side: 30, bend: 96, fore: 'in+front' }], [3.3, { raise: 22, side: 30, bend: 96, fore: 'in+front' }]],
      L: [[0.15, null], [0.42, { raise: 36, side: 52, bend: 78, fore: 'front' }], [0.68, { raise: 26, side: 38, bend: 92, fore: 'in+front' }], [3.3, { raise: 26, side: 38, bend: 92, fore: 'in+front' }]],
    },
    goals: [
      { at: 'palmR', t: [0.72, 3.3], rel: 'spine2', pos: [0.13, -0.15, 0.25], dir: [0.1, 1, -0.2], fingers: 'in', fingersW: 0.6, dirW: 0.9, ease: [0.3, 0.1] },
      { at: 'palmL', t: [0.78, 3.3], rel: 'spine2', pos: [-0.12, -0.21, 0.29], dir: [-0.1, 1, -0.2], fingers: 'in', fingersW: 0.6, dirW: 0.9, ease: [0.3, 0.1] },
    ],
    keys: {
      rootX: [[0.6, null], [0.95, '-0.07'], [1.45, '+0.06'], [1.95, '-0.07'], [2.45, '+0.06'], [2.95, '-0.06'], [3.3, '-0.03']], rootY: [[0.6, null], [0.95, '-0.01'], [1.2, '+0'], [1.45, '-0.02'], [1.7, '+0'], [1.95, '-0.02'], [2.2, '+0'], [2.45, '-0.02'], [3.3, '-0.01']],
      spineLean: [[0.6, null], [0.95, 9], [1.45, -9], [1.95, 9], [2.45, -9], [2.95, 8], [3.3, 3]], spineTwist: [[0.6, null], [0.95, -14], [1.45, 14], [1.95, -14], [2.45, 14], [2.95, -12], [3.3, -4]], spineBend: [[0.6, null], [0.95, 8], [3.3, 8]],
      neckBend: [[0.6, null], [1.0, 24], [2.2, 26], [2.7, 4], [3.3, 6]], neckLean: [[0.6, null], [1.0, -7], [1.5, 7], [2.0, -7], [2.5, 6], [3.3, 0]], neckTwist: [[0.6, null], [1.0, 6], [1.5, -6], [2.0, 6], [2.6, -14], [3.3, -10]],
    },
  }),
  // 반지에 입맞춤
  act('joy_ring', '반지에 입을 맞추고 그 손을 하늘로 들어 관중에게 보인다', 3.0, {
    arms: {
      R: [[0.15, null], [0.55, { raise: 36, side: 56, bend: 126, fore: 'up+in' }], [1.05, { raise: 38, side: 58, bend: 130, fore: 'up+in' }], [1.5, { raise: 158, side: 62, bend: 10, fore: 'up', palm: -30 }], [1.95, { raise: 152, side: 70, bend: 16, fore: 'up', palm: -30 }], [2.35, { raise: 48, side: 42, bend: 110, fore: 'in+up' }], [2.52, { raise: 58, side: 46, bend: 96, fore: 'in+front' }], [2.68, { raise: 48, side: 42, bend: 110, fore: 'in+up' }], [3.0, { raise: 48, side: 42, bend: 108, fore: 'in+up' }]],
      L: [[0.2, null], [0.75, { raise: 18, side: 100, bend: 36, fore: 'front+down' }], [1.5, { raise: 34, side: 100, bend: 30, fore: 'out+down' }], [2.3, { raise: 26, side: 110, bend: 40, fore: 'front+down' }], [3.0, { raise: 24, side: 110, bend: 40, fore: 'front+down' }]],
    },
    goals: [{ at: 'handR', t: [0.72, 1.08], rel: 'head', pos: [[0.72, [-0.07, -0.08, 0.19]], [0.85, [-0.055, -0.055, 0.145]], [1.0, [-0.055, -0.055, 0.145]], [1.08, [-0.06, -0.06, 0.17]]], fingers: 'up+in', fingersW: 0.5, ease: [0.25, 0.2] }, { at: 'fistR', t: [2.32, 2.37], rel: 'spine2', pos: [0.055, 0.08, 0.15], ease: [0.15, 0.1] }, { at: 'fistR', t: [2.65, 3.0], rel: 'spine2', pos: [0.055, 0.08, 0.15], ease: [0.13, 0.1] }],
    keys: {
      neckBend: [[0.4, null], [0.75, 16], [1.05, 14], [1.5, -26], [2.0, -20], [2.4, 0], [3.0, 2]], neckTwist: [[0.4, null], [0.85, 6], [1.5, -10], [1.95, -22], [2.4, 0], [3.0, 6]],
      spineBend: [[0.4, null], [0.8, 8], [1.05, 8], [1.5, -14], [2.0, -10], [2.36, 2], [2.52, -6], [2.68, 2], [3.0, 0]], spineTwist: [[0.5, null], [1.0, 8], [1.55, -12], [2.0, -18], [2.5, 4], [3.0, 2]], spineLean: [[0.5, null], [1.5, -6], [2.0, -5], [3.0, 0]], rootX: [[0.6, null], [1.5, '-0.045'], [2.3, '+0.02'], [3.0, '+0.02']],
    }, meta: { fist: 'R' },
  }),
  // 전화 춤: 엄지와 새끼손가락을 귀에 대고 몸을 비튼다
  act('joy_phone', '손 전화를 귀에 대고 무릎을 비비며 춤춘다', 3.4, {
    base: [{ take: 'stop_a', cut: [0.5, 1.2] }, { take: 'dance_twist', cut: [0.75, 3.7], blend: 0.3 }], st: null, home: [-2, -1, 0.95, 1.5],
    arms: {
      R: [[0.2, null], [0.7, { raise: 56, side: 72, bend: 132, fore: 'up+in' }], [3.6, { raise: 56, side: 72, bend: 132, fore: 'up+in' }]],
      L: [[0.4, null], [0.9, { raise: 40, side: 50, bend: 80, fore: 'front+out' }], [1.25, { raise: 62, side: 80, bend: 50, fore: 'out+front' }], [1.6, { raise: 36, side: 40, bend: 84, fore: 'front+in' }], [1.95, { raise: 64, side: 84, bend: 44, fore: 'out+up' }], [2.3, { raise: 36, side: 40, bend: 84, fore: 'front+in' }], [2.65, { raise: 62, side: 80, bend: 50, fore: 'out+front' }], [3.6, { raise: 40, side: 50, bend: 80, fore: 'front+out' }]],
    },
    goals: [{ at: 'palmR', t: [0.75, 3.6], rel: 'head', pos: [-0.125, 0.02, 0.055], dir: [1, 0, -0.1], fingers: 'up+back', fingersW: 0.4, dirW: 0.7, ease: [0.25, 0.1] }],
    keys: { hipAbdR: [[1.0, null], [1.22, '+6'], [1.45, null]], neckLean: [[0.5, null], [0.9, 12], [1.6, 6], [2.3, 13], [3.6, 8]], neckBend: [[0.5, null], [0.9, -4], [3.6, -4]] },
  }),
  // 팔짱: 턱을 들고 관중을 둘러보며 끄덕인다
  act('joy_fold', '팔짱을 끼고 턱을 든 채 천천히 둘러보며 끄덕인다', 3.2, {
    st: [0.24, 28],
    arms: {
      R: [[0.2, null], [0.6, { raise: 30, side: 40, bend: 92, fore: 'in+front' }], [3.2, { raise: 26, side: 34, bend: 104, fore: 'in' }]],
      L: [[0.2, null], [0.7, { raise: 34, side: 36, bend: 96, fore: 'in+front' }], [3.2, { raise: 26, side: 34, bend: 104, fore: 'in' }]],
    },
    goals: [
      { at: 'handR', t: [0.85, 3.2], rel: 'spine2', pos: [0.115, -0.085, 0.165], dir: [0.1, 0.1, -1], fingers: 'in+up', fingersW: 0.4, ease: [0.32, 0.1] },
      { at: 'handL', t: [0.95, 3.2], rel: 'spine2', pos: [-0.1, -0.03, 0.215], dir: [-0.1, 0.1, -1], fingers: 'in', fingersW: 0.4, ease: [0.34, 0.1] },
    ],
    keys: {
      spineBend: [[0.4, null], [1.0, -9], [3.2, -8]], neckBend: [[0.4, null], [1.0, -12], [1.9, -10], [2.12, 6], [2.34, -10], [2.56, 5], [2.8, -10], [3.2, -10]], neckTwist: [[0.4, null], [1.0, 20], [1.4, 22], [1.9, -20], [2.7, -22], [3.2, -14]],
      rootX: [[0.6, null], [1.1, '+0.055'], [1.6, '+0.05'], [2.1, '-0.05'], [3.2, '-0.05']], spineLean: [[0.6, null], [1.1, -5], [1.6, -4], [2.1, 5], [3.2, 4]], spineTwist: [[0.6, null], [1.1, 8], [1.6, 6], [2.1, -8], [3.2, -8]],
    },
  }),
  // 두 팔 벌리기: 앞을 보고 활짝, 가슴을 내민 채 두 관중석으로 돈다
  act('joy_wide', '두 팔을 크게 벌려 들고 가슴을 내민 채 관중석을 돌아본다', 3.2, {
    st: [0.22, 26],
    arms: {
      R: [[0.1, null], [0.5, { raise: 60, side: 40, bend: 84, fore: 'up+in' }], [0.82, { raise: 90, side: 88, bend: 10, fore: 'out', palm: 62, wrist: -16 }], [1.3, { raise: 82, side: 92, bend: 12, fore: 'out', palm: 62, wrist: -18 }], [1.62, { raise: 60, side: 60, bend: 62, fore: 'up+front', palm: 30 }], [1.95, { raise: 98, side: 92, bend: 8, fore: 'out', palm: 62, wrist: -16 }], [3.2, { raise: 90, side: 94, bend: 12, fore: 'out', palm: 62, wrist: -18 }]],
      L: [[0.1, null], [0.55, { raise: 56, side: 44, bend: 88, fore: 'up+in' }], [0.9, { raise: 84, side: 90, bend: 12, fore: 'out', palm: 62, wrist: -16 }], [1.3, { raise: 78, side: 94, bend: 14, fore: 'out', palm: 62, wrist: -18 }], [1.68, { raise: 56, side: 64, bend: 66, fore: 'up+front', palm: 30 }], [2.02, { raise: 92, side: 94, bend: 10, fore: 'out', palm: 62, wrist: -16 }], [3.2, { raise: 96, side: 92, bend: 14, fore: 'out', palm: 62, wrist: -18 }]],
    },
    keys: {
      spineBend: [[0.3, null], [0.5, 10], [0.86, -20], [1.3, -16], [1.62, 4], [1.98, -22], [3.2, -18]], neckBend: [[0.3, null], [0.5, 8], [0.9, -14], [1.6, 2], [2.0, -18], [3.2, -14]],
      spineTwist: [[0.5, null], [0.86, 0], [1.6, 0], [2.05, 20], [2.4, 18], [2.9, -20], [3.2, -20]], neckTwist: [[0.5, null], [0.9, 0], [1.6, 0], [2.05, 24], [2.4, 20], [2.9, -26], [3.2, -24]], rootX: [[0.6, null], [1.5, '+0'], [2.1, '+0.05'], [2.45, '+0.045'], [2.95, '-0.02'], [3.2, '-0.02']],
      rootY: [[0.4, null], [0.56, '-0.05'], [0.9, '-0.01'], [1.62, '-0.05'], [2.0, '-0.02'], [3.2, '-0.02']],
    },
  }),
  // 공중 돌기: 서자마자 뒤로 한 바퀴, 무릎으로 받아 내려서 두 팔을 든다
  act('joy_flip', '달려와 뒤로 공중돌기를 하고 내려서서 두 팔을 든다', 3.0, {
    base: [{ take: 'stop_a', cut: [0.5, 0.95] }, { take: 'flip_back_a', cut: [0.2, 2.35], warp: [[0.2, 0], [1.2, 1.0], [2.35, 2.5]], blend: 0.18 }], st: null, ground: undefined,
    sim: [[0, 2.6], [0.2, 2.3], [0.35, 1.7], [0.5, 0.7], [0.65, 0]], home: [-2, -1, 0.7, 1.5], goals: [],
    arms: {
      // 모으는 동안의 두 팔(0.32 – 0.40)은 조금만 뒤로 · 팔꿈치를 굽혀, 그 뒤는 녹화 그대로 앞으로 휘둘러 오른다. 허리는 18° 덜 굽힌다: 어깨가 한 줄로 네모나 보이지 않게
      R: [[0.12, null], [0.32, { raise: 26, side: 146, bend: 60, fore: 'front' }], [0.4, { raise: 30, side: 142, bend: 54, fore: 'front' }], [0.48, null], [0.8, null], [0.97, { raise: 62, side: 42, bend: 34, fore: 'front' }], [1.12, { raise: 60, side: 44, bend: 34, fore: 'front' }], [1.34, { raise: 74, side: 50, bend: 26, fore: 'front' }], [1.55, { raise: 56, side: 62, bend: 34, fore: 'front' }], [1.9, { raise: 120, side: 70, bend: 50, fore: 'up' }], [2.25, { raise: 150, side: 66, bend: 16, fore: 'up' }], [3.0, { raise: 142, side: 72, bend: 22, fore: 'up' }]],
      L: [[0.12, null], [0.32, { raise: 22, side: 136, bend: 70, fore: 'front' }], [0.4, { raise: 26, side: 134, bend: 62, fore: 'front' }], [0.48, null], [0.8, null], [0.99, { raise: 60, side: 44, bend: 38, fore: 'front' }], [1.13, { raise: 58, side: 46, bend: 36, fore: 'front' }], [1.35, { raise: 68, side: 56, bend: 30, fore: 'front' }], [1.58, { raise: 50, side: 68, bend: 38, fore: 'front' }], [1.98, { raise: 110, side: 74, bend: 56, fore: 'up' }], [2.35, { raise: 140, side: 70, bend: 20, fore: 'up' }], [3.0, { raise: 146, side: 68, bend: 18, fore: 'up' }]],
    },
    keys: { neckBend: [[0.18, null], [0.42, '+8'], [0.62, null], [1.5, null], [2.0, -14], [3.0, -18]], spineBend: [[0.18, null], [0.42, '-18'], [0.62, null], [1.6, null], [2.2, -14], [3.0, -10]], neckTwist: [[1.8, null], [2.3, 14], [3.0, -12]] },
    meta: { go: [[0, 2.6], [0.2, 2.3], [0.35, 1.7], [0.5, 0.7], [0.65, 0]] },
  }),
  // 뛰어 돌기: 뛰어올라 한 바퀴 돌고, 두 다리를 벌려 내려서며 두 팔을 아래 뒤로 뿌린다
  act('joy_spin', '뛰어올라 한 바퀴 돌고 다리를 벌려 내려서며 두 팔을 뒤로 뿌린다', 2.8, {
    base: [{ take: 'stop_a', cut: [0.5, 0.95] }, { take: 'jump_turn_b', cut: [0.24, 1.36], warp: [[0.24, 0], [1.13, 0.89], [1.3, 1.1], [1.36, 2.4]], blend: 0.18 }], st: null,
    sim: [[0, 2.6], [0.2, 2.3], [0.35, 1.7], [0.5, 0.7], [0.65, 0]], home: [-2, -1, 0.7, 1.2],
    goals: [{ at: 'footR', lock: [1.17, 2.8], pos: [-0.36, 0.86], yaw: -28, ease: [0.16, 0.1] }, { at: 'footL', lock: [1.19, 2.8], pos: [0.3, 0.92], yaw: 28, ease: [0.16, 0.1] }],
    arms: {
      // 모으는 동안의 두 팔(0.33 – 0.47)은 굽혀 몸통 곁에, 오른팔이 조금 더 높고 뒤로. 허리는 26° 덜 굽힌다(녹화는 56° 까지 숙었다): 어깨가 한 줄로 네모나 보이지 않게
      R: [[0.12, null], [0.33, { raise: 27, side: 140, bend: 92, fore: 'front' }], [0.46, { raise: 32, side: 122, bend: 84, fore: 'front' }], [0.58, { raise: 42, side: 104, bend: 74, fore: 'front' }], [0.72, { raise: 84, side: 44, bend: 88, fore: 'up' }], [0.88, { raise: 128, side: 52, bend: 50, fore: 'up' }], [1.05, { raise: 96, side: 70, bend: 40, fore: 'up+out' }], [1.24, { raise: 36, side: 128, bend: 10, fore: 'down', palm: 30 }], [1.45, { raise: 42, side: 134, bend: 8, fore: 'down', palm: 40 }], [2.8, { raise: 38, side: 126, bend: 14, fore: 'down', palm: 40 }]],
      L: [[0.12, null], [0.34, { raise: 20, side: 120, bend: 88, fore: 'front' }], [0.47, { raise: 26, side: 108, bend: 80, fore: 'front' }], [0.6, { raise: 42, side: 100, bend: 74, fore: 'front' }], [0.74, { raise: 78, side: 46, bend: 88, fore: 'up' }], [0.9, { raise: 110, side: 54, bend: 66, fore: 'up' }], [1.06, { raise: 90, side: 72, bend: 44, fore: 'up+out' }], [1.25, { raise: 34, side: 128, bend: 12, fore: 'down', palm: 30 }], [1.47, { raise: 40, side: 134, bend: 8, fore: 'down', palm: 40 }], [2.8, { raise: 36, side: 128, bend: 14, fore: 'down', palm: 40 }]],
    },
    keys: {
      spineBend: [[0.18, null], [0.45, '-26'], [0.72, null], [1.0, null], [1.26, 14], [1.55, -18], [2.8, -14]], neckBend: [[0.18, null], [0.45, '+12'], [0.72, null], [1.0, null], [1.26, -6], [1.55, -24], [2.1, -22], [2.8, -14]], rootY: [[1.05, null], [1.3, '-0.1'], [1.6, '-0.055'], [2.8, '-0.055']], spineTwist: [[1.05, null], [1.5, 0], [2.8, 6]], neckTwist: [[1.05, null], [1.5, 0], [2.2, 8], [2.8, -10]],
      pitch: [[1.02, null], [1.3, 0], [2.8, 0]], roll: [[1.02, null], [1.3, 0], [2.8, 0]], spineLean: [[1.02, null], [1.4, 0], [2.8, 0]],
    }, meta: { go: [[0, 2.6], [0.2, 2.3], [0.35, 1.7], [0.5, 0.7], [0.65, 0]], fist: true },
  }),
  // 무릎 미끄럼: 두 걸음 더 내달려 무릎을 던지고, 몸을 뒤로 젖혀 두 팔을 벌린 채 미끄러진다 → 끝에서 두 주먹
  {
    n: 'joy_slide', g: 'joy2', kind: 'emote', use: '무릎으로 길게 미끄러지며 두 팔을 벌리고 외친다', mirror: 'joy_slide_l', home: [-2, -1, 0.34, 0.6], noEv: ['swing'], feet: { L: [], R: [] },
    base: [{ take: 'run_b', cut: [0.033, 0.40] }, { pose: { pitch: -16, hipFlex: 8, knee: 112, ankle: 40, toe: 0 }, dur: 2.65, blend: 0.24 }],
    sim: SLIDE,
    arms: {
      R: [[0.1, null], [0.42, { raise: 70, side: 60, bend: 50, fore: 'front+up' }], [0.72, { raise: 76, side: 108, bend: 18, fore: 'out+down', palm: 50 }], [1.35, { raise: 88, side: 104, bend: 14, fore: 'out+up', palm: 50 }], [1.62, { raise: 70, side: 40, bend: 96, fore: 'up' }], [1.86, { raise: 36, side: 138, bend: 114, fore: 'front+up' }], [2.9, { raise: 34, side: 124, bend: 110, fore: 'front+up' }]],
      L: [[0.1, null], [0.46, { raise: 60, side: 64, bend: 56, fore: 'front+up' }], [0.78, { raise: 68, side: 112, bend: 22, fore: 'out+down', palm: 50 }], [1.35, { raise: 80, side: 108, bend: 18, fore: 'out+up', palm: 50 }], [1.66, { raise: 62, side: 46, bend: 100, fore: 'up' }], [1.92, { raise: 38, side: 134, bend: 110, fore: 'front+up' }], [2.9, { raise: 36, side: 120, bend: 106, fore: 'front+up' }]],
    },
    keys: {
      rootX: [[0.3, null], [0.6, 0], [2.9, 0]],
      rootY: [[0.1, null], [0.24, 0.93], [0.34, 0.83], [0.45, 0.62], [0.57, 0.46], [0.75, 0.44], [1.35, 0.47], [1.62, 0.50], [1.86, 0.44], [2.9, 0.44]],
      pitch: [[0.3, null], [0.42, -8], [0.62, -26], [1.3, -18], [1.62, -8], [1.88, -12], [2.9, -12]],
      hipFlexR: [[0, '+6'], [0.2, '+4'], [0.42, 62], [0.58, 8], [0.75, 6], [1.35, 4], [1.62, -4], [1.88, 14], [2.9, 13]], hipFlexL: [[0, '+6'], [0.2, '+8'], [0.42, 48], [0.58, 11], [0.75, 9], [1.35, 6], [1.62, -2], [1.88, 17], [2.9, 16]],
      hipAbdR: [[0.3, null], [0.56, 14], [2.9, 15]], hipAbdL: [[0.3, null], [0.56, 15], [2.9, 17]],
      kneeR: [[0.26, null], [0.42, 100], [0.56, 122], [0.75, 124], [1.35, 114], [1.62, 104], [1.88, 118], [2.9, 117]], kneeL: [[0.26, null], [0.42, 104], [0.56, 124], [0.75, 126], [1.35, 116], [1.62, 106], [1.88, 120], [2.9, 119]],
      ankle: [[0.3, null], [0.56, 40], [2.9, 40]], hipRot: [[0.3, null], [0.56, 0], [2.9, 0]],
      spineBend: [[0.25, null], [0.44, 10], [0.7, -20], [1.35, -24], [1.62, -10], [1.88, 14], [2.2, 2], [2.9, -4]], neckBend: [[0.25, null], [0.6, -14], [1.35, -26], [1.7, -14], [1.9, -26], [2.9, -20]],
      spineTwist: [[0.4, null], [0.8, 9], [1.35, -6], [1.88, 8], [2.9, 0]], spineLean: [[0.4, null], [0.8, 6], [1.35, -5], [1.88, 0], [2.9, 0]], neckTwist: [[0.4, null], [0.9, 16], [1.4, -12], [1.9, 6], [2.9, -10]], roll: [[0.3, null], [0.7, 4], [1.35, -2], [2.9, 0]],
    }, meta: { go: SLIDE, ph: 0, fist: true },
  },
  // 명상: 자리에 앉아 다리를 꼬고 두 손을 무릎에
  act('joy_zen', '그 자리에 앉아 다리를 꼬고 눈을 감은 듯 숨을 고른다', 3.4, {
    st: null, feet: { L: [], R: [] }, base: [{ take: 'stop_a', cut: [0.5, 0.98] }, { take: 'dance_russian', cut: [0.12, 0.56], warp: [[0.12, 0], [0.34, 0.32], [0.56, 0.7]], blend: 0.2 }, { pose: SIT, dur: 2.6, blend: 0.34 }],
    sim: [[0, 2.6], [0.2, 2.3], [0.35, 1.7], [0.5, 0.9], [0.65, 0.4], [0.8, 0]], home: [-2, -1, 1.0, 1.5], goals: [{ at: 'palmR', t: [1.75, 3.4], rel: 'legR', pos: [0.02, 0.06, 0.1], dir: [0.1, -0.4, 1], dirW: 0.2, ease: [0.42, 0.1] }, { at: 'palmL', t: [1.8, 3.4], rel: 'legL', pos: [-0.02, 0.06, 0.1], dir: [-0.1, -0.4, 1], dirW: 0.2, ease: [0.42, 0.1] }],
    arms: {
      R: [[0.4, null], [0.95, { raise: 48, side: 30, bend: 40, fore: 'front' }], [1.3, { raise: 40, side: 50, bend: 50, fore: 'front+out' }], [1.7, { raise: 34, side: 40, bend: 46, fore: 'front+out', palm: 70 }], [3.4, { raise: 34, side: 40, bend: 46, fore: 'front+out', palm: 70 }]],
      L: [[0.4, null], [1.0, { raise: 44, side: 34, bend: 44, fore: 'front' }], [1.36, { raise: 38, side: 52, bend: 54, fore: 'front+out' }], [1.76, { raise: 34, side: 40, bend: 46, fore: 'front+out', palm: 70 }], [3.4, { raise: 34, side: 40, bend: 46, fore: 'front+out', palm: 70 }]],
    },
    keys: {
      rootY: [[0.98, null], [1.36, 0.215], [1.5, 0.19], [3.4, 0.19]],
      spineBend: [[0.95, null], [1.36, 26], [1.8, 17], [2.3, 11], [2.8, 18], [3.4, 13]], neckBend: [[0.6, null], [1.1, 4], [1.5, 8], [1.9, 6], [2.35, -8], [2.8, 6], [3.4, 0]], shrug: [[1.8, 0], [2.3, 7], [2.8, 0], [3.4, 5]],
    }, meta: { go: [[0, 2.6], [0.2, 2.3], [0.35, 1.7], [0.5, 0.9], [0.65, 0.4], [0.8, 0]] },
  }),
  // 산책: 뒷짐을 지고 걷는다 (순환)
  {
    n: 'joy_stroll', g: 'joy2', kind: 'loco', use: '뒷짐을 지고 둘러보며 느긋하게 걷는다', base: { take: 'walk', cut: [0.417, 1.533] }, loop: true, noEv: ['swing'], mirror: 'joy_stroll_l',
    arms: { both: [[0, { raise: 30, side: 172, bend: 58, fore: 'in+back' }], [0.55, { raise: 30, side: 172, bend: 58, fore: 'in+back' }]] },
    goals: [{ at: 'handR', t: [-1.2, 2.4], rel: 'hips', pos: [-0.03, 0.09, -0.17], fingers: 'in+down', fingersW: 0.4, chain: ['armR', 'wristR'] }, { at: 'handL', t: [-1.2, 2.4], rel: 'hips', pos: [0.06, 0.05, -0.185], fingers: 'in+down', fingersW: 0.4, chain: ['armL', 'wristL'] }],
    keys: { pitch: [[0, '+8'], [0.55, '+8']], hipFlex: [[0, '+13'], [0.55, '+13']], spineBend: [[0, '-14'], [0.55, '-14']], neckBend: [[0, '-6'], [0.55, '-6']], neckTwist: [[0, '+14'], [0.55, '+22']] },
  },
];
