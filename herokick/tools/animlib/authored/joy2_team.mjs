// 골 세리머니 — 동료 · 골키퍼 · 진 편 · 이긴 편. 고리는 모두 제자리다 (게임이 자리를 옮기지 않는다)
const S0 = { armAbd: 12, armFlex: 4, elbow: 20, wrist: 8, hipFlex: 7, knee: 13, ankle: -5, footOut: 11, hipAbd: 6, spineBend: 3 };
/** 서서 도는 고리 하나: 두 발은 제자리에 붙이고 골반이 체중을 옮긴다 */
const stand = (n, use, d, { pose = {}, goals = [], keys = {}, lock = true, ...o }) => ({
  n, g: 'joy2', kind: 'emote', use, base: [{ pose: { ...S0, ...pose }, dur: d }], loop: true, noEv: ['swing', 'plant'], ...o,
  goals: [...(lock ? [{ at: 'footL', lock: [0, d], ease: [0.01, 0.01] }, { at: 'footR', lock: [0, d], ease: [0.01, 0.01] }] : []), ...goals], keys, mirror: n + '_l',
});
const cyc = (d, ...v) => v.map((x, i) => [+(d * i / v.length).toFixed(3), x]).concat([[d, v[0]]]);          // 고르게 놓은 값들을 한 바퀴로
const H = 1.16;                                                                                                // 두 번 뛰는 고리

export default [
  // ── 환호 셋: 두 팔 들고 뛰기 · 머리 위 손뼉 · 주먹 당기기 ──
  {
    n: 'joy_cheer_arms', g: 'joy2', kind: 'emote', use: '두 팔을 들고 제자리에서 두 번씩 뛴다', base: [{ take: 'jump_2ft_a', cut: [0.36, 0.98] }, { take: 'jump_2ft_a', cut: [0.36, 0.98], blend: 0.1, mirror: true }], loop: true, xz: 'loop', noEv: ['swing'], mirror: 'joy_cheer_arms_l',
    arms: {
      R: [[0, { raise: 118, side: 70, bend: 66, fore: 'up' }], [0.3, { raise: 156, side: 62, bend: 18, fore: 'up' }], [0.57, { raise: 120, side: 74, bend: 60, fore: 'up' }], [0.87, { raise: 148, side: 66, bend: 26, fore: 'up' }], [1.14, { raise: 118, side: 70, bend: 66, fore: 'up' }]],
      L: [[0, { raise: 104, side: 74, bend: 76, fore: 'up' }], [0.34, { raise: 136, side: 68, bend: 36, fore: 'up' }], [0.6, { raise: 112, side: 74, bend: 66, fore: 'up' }], [0.91, { raise: 152, side: 62, bend: 22, fore: 'up' }], [1.14, { raise: 104, side: 74, bend: 76, fore: 'up' }]],
    },
    keys: { neckBend: [[0, -10], [0.3, -20], [0.57, -10], [0.87, -20], [1.14, -10]], spineBend: [[0, 4], [0.3, -10], [0.57, 4], [0.87, -10], [1.14, 4]], spineTwist: [[0, 0], [0.3, 11], [0.57, 0], [0.87, -11], [1.14, 0]], neckTwist: [[0, 6], [0.3, 12], [0.6, -6], [0.9, -14], [1.14, 6]], spineLean: [[0, 0], [0.3, -4], [0.57, 0], [0.87, 5], [1.14, 0]] },
  },
  stand('joy_cheer_clap', '머리 위로 손뼉을 치며 체중을 옮긴다', 1.32, {
    pose: { hipAbd: 9, spineBend: -4 },
    arms: { both: [[0, { raise: 118, side: 56, bend: 62, fore: 'up+in' }], [1.32, { raise: 118, side: 56, bend: 62, fore: 'up+in' }]] },
    goals: [
      { at: 'palmR', t: [-1, 2.4], rel: 'spine2', dir: [1, 0, 0.1], fingers: 'up', pos: [[0, [-0.012, 0.53, 0.23]], [0.17, [-0.28, 0.46, 0.17]], [0.33, [-0.012, 0.55, 0.21]], [0.5, [-0.26, 0.47, 0.17]], [0.66, [-0.012, 0.53, 0.23]], [0.83, [-0.28, 0.46, 0.17]], [0.99, [-0.012, 0.55, 0.21]], [1.16, [-0.26, 0.47, 0.17]], [1.32, [-0.012, 0.53, 0.23]]] },
      { at: 'palmL', t: [-1, 2.4], rel: 'spine2', dir: [-1, 0, 0.1], fingers: 'up', pos: [[0, [0.012, 0.53, 0.23]], [0.17, [0.28, 0.46, 0.17]], [0.33, [0.012, 0.55, 0.21]], [0.5, [0.26, 0.47, 0.17]], [0.66, [0.012, 0.53, 0.23]], [0.83, [0.28, 0.46, 0.17]], [0.99, [0.012, 0.55, 0.21]], [1.16, [0.26, 0.47, 0.17]], [1.32, [0.012, 0.53, 0.23]]] },
    ],
    keys: { rootX: cyc(1.32, '-0.045', '+0.045'), rootY: cyc(1.32, '-0.035', '-0.015', '-0.035', '-0.015'), spineLean: cyc(1.32, 5, -5), spineTwist: cyc(1.32, 9, -8), neckTwist: cyc(1.32, 14, -12), neckBend: cyc(1.32, -14, -10, -14, -10), spineBend: cyc(1.32, -6, -9, -6, -9) },
  }),
  stand('joy_cheer_fist', '몸을 낮추며 두 주먹을 힘껏 당긴다', 1.4, {
    pose: { hipAbd: 11, hipFlex: 16, knee: 26, ankle: -10 },
    arms: {
      R: [[0, { raise: 50, side: 62, bend: 112, fore: 'up+front' }], [0.22, { raise: 104, side: 56, bend: 70, fore: 'up' }], [0.46, { raise: 18, side: 128, bend: 122, fore: 'front+up' }], [0.72, { raise: 18, side: 116, bend: 118, fore: 'front+up' }], [0.94, { raise: 98, side: 58, bend: 76, fore: 'up' }], [1.16, { raise: 19, side: 126, bend: 122, fore: 'front+up' }], [1.4, { raise: 50, side: 62, bend: 112, fore: 'up+front' }]],
      L: [[0, { raise: 24, side: 88, bend: 112, fore: 'front+up' }], [0.26, { raise: 64, side: 56, bend: 100, fore: 'up+front' }], [0.5, { raise: 16, side: 126, bend: 116, fore: 'front+up' }], [0.76, { raise: 16, side: 112, bend: 112, fore: 'front+up' }], [0.98, { raise: 56, side: 60, bend: 104, fore: 'up+front' }], [1.2, { raise: 16, side: 122, bend: 118, fore: 'front+up' }], [1.4, { raise: 24, side: 88, bend: 112, fore: 'front+up' }]],
    },
    keys: { rootY: [[0, '-0.03'], [0.24, '-0.005'], [0.47, '-0.085'], [0.72, '-0.06'], [0.94, '-0.01'], [1.17, '-0.08'], [1.4, '-0.03']], rootX: [[0, '-0.02'], [0.47, '+0.025'], [1.17, '-0.035'], [1.4, '-0.02']], spineBend: [[0, 4], [0.24, -6], [0.47, 17], [0.72, 12], [0.94, -4], [1.17, 16], [1.4, 4]], spineTwist: [[0, -4], [0.24, 10], [0.47, -10], [0.72, -8], [0.94, 6], [1.17, -10], [1.4, -4]], neckBend: [[0, -8], [0.24, -14], [0.5, -12], [0.94, -14], [1.2, -12], [1.4, -8]], neckTwist: [[0, 0], [0.47, 10], [0.94, -8], [1.4, 0]], spineLean: [[0, 0], [0.47, 4], [1.17, -4], [1.4, 0]] },
    meta: { fist: true },
  }),
  // 아기 어르기(동료): 넣은 선수의 joy_baby 와 같은 품
  stand('joy_cradle', '두 팔로 아기를 안고 좌우로 어른다 (고리)', 1.0, {
    pose: { hipAbd: 11, hipFlex: 11, knee: 20, ankle: -8 },
    arms: { both: [[0, { raise: 22, side: 30, bend: 94, fore: 'in+front' }], [1, { raise: 22, side: 30, bend: 94, fore: 'in+front' }]] },
    goals: [{ at: 'palmR', t: [-1, 2], rel: 'spine2', pos: [0.13, -0.15, 0.25], dir: [0.1, 1, -0.2], fingers: 'in', fingersW: 0.6, dirW: 0.9 }, { at: 'palmL', t: [-1, 2], rel: 'spine2', pos: [-0.12, -0.21, 0.27], dir: [-0.1, 1, -0.2], fingers: 'in', fingersW: 0.6, dirW: 0.9 }],
    keys: { rootX: cyc(1, '-0.065', '+0.065'), rootY: cyc(1, '-0.03', '-0.01', '-0.03', '-0.01'), spineLean: cyc(1, 9, -9), spineTwist: cyc(1, -14, 14), spineBend: [[0, 8], [1, 8]], neckBend: cyc(1, 20, 24), neckLean: cyc(1, -6, 6), neckTwist: cyc(1, 5, -5) },
  }),
  // ── 달려온 동료 ──
  // 서기: 마지막 걸음을 디디며 두 팔을 벌린다
  {
    n: 'joy_arrive', g: 'joy2', kind: 'emote', use: '달려와 디디며 두 팔을 벌려 반긴다', base: { take: 'stop_a', cut: [0.92, 1.95], warp: [[0.92, 0], [1.3, 0.3], [1.95, 1.3]] }, xz: 'keep', home: [-2, -1, 0.25, 0.45], noEv: ['swing'], mirror: 'joy_arrive_l',
    goals: [{ at: 'footR', lock: [0, 1.3], ease: [0.05, 0.1] }, { at: 'footL', lock: [0.2, 1.3], pos: [0.15, null], yaw: 16, ease: [0.16, 0.1] }],
    arms: { R: [[0, null], [0.32, { raise: 82, side: 60, bend: 40, fore: 'front+up', palm: 50 }], [0.7, { raise: 78, side: 70, bend: 48, fore: 'front+up', palm: 50 }], [1.0, { raise: 84, side: 64, bend: 40, fore: 'front+up', palm: 50 }], [1.3, { raise: 78, side: 68, bend: 46, fore: 'front+up', palm: 50 }]], L: [[0, null], [0.36, { raise: 70, side: 62, bend: 44, fore: 'front+up', palm: 50 }], [0.74, { raise: 66, side: 72, bend: 52, fore: 'front+up', palm: 50 }], [1.04, { raise: 72, side: 64, bend: 42, fore: 'front+up', palm: 50 }], [1.3, { raise: 66, side: 70, bend: 50, fore: 'front+up', palm: 50 }]] },
    keys: { rootY: [[0, null], [0.4, '-0.03'], [1.3, '-0.03']], spineBend: [[0, null], [0.4, 2], [0.7, -4], [1.0, 3], [1.3, -2]], neckBend: [[0, null], [0.4, -6], [1.3, -8]], neckTwist: [[0, null], [0.4, 0], [1.3, 0]], spineTwist: [[0, null], [0.4, 6], [1.0, -6], [1.3, 0]] },
  },
  // 하이파이브: 0.30초에 두 오른손이 가운데(앞 0.46 m)에서 만난다. 뒤에는 그 손을 주먹으로 당긴다
  ...[['', 0], ['t', -0.09], ['s', 0.09]].map(([v, up]) => ({
    n: 'joy_five' + v, g: 'joy2', kind: 'emote', use: '오른손을 높이 들어 상대의 손과 마주친다' + (v === 't' ? ' (상대가 작다)' : v ? ' (상대가 크다)' : ''), base: [{ pose: { ...S0, hipAbd: 8, hipFlex: 12, knee: 20, ankle: -8 }, dur: 1.4 }], noEv: ['swing'], points: { hit: 0.3 }, mirror: 'joy_five' + v + '_l',
    goals: [{ at: 'footL', lock: [0, 1.4], ease: [0.01, 0.01] }, { at: 'footR', lock: [0, 1.4], ease: [0.01, 0.01] }, { at: 'palmR', t: [0.27, 0.34], world: true, pos: [0, 1.7 + up, 0.45], dir: [0, 0.05, 1], fingers: 'up', ease: [0.2, 0.24] }],
    arms: { R: [[0, { raise: 84, side: 112, bend: 84, fore: 'up' }], [0.12, { raise: 100, side: 116, bend: 78, fore: 'up' }], [0.3, { raise: 124, side: 24, bend: 26, fore: 'up' }], [0.5, { raise: 78, side: 30, bend: 50, fore: 'front+up' }], [0.74, { raise: 34, side: 110, bend: 112, fore: 'front+up' }], [1.4, { raise: 30, side: 100, bend: 104, fore: 'front+up' }]], L: [[0, { raise: 34, side: 50, bend: 66, fore: 'front' }], [0.3, { raise: 40, side: 130, bend: 66, fore: 'front+down' }], [0.74, { raise: 30, side: 100, bend: 80, fore: 'front' }], [1.4, { raise: 26, side: 100, bend: 76, fore: 'front' }]] },
    keys: { spineTwist: [[0, -20], [0.12, -22], [0.3, 16], [0.5, 12], [0.8, -6], [1.4, 0]], spineBend: [[0, -4], [0.3, 4], [0.76, 12], [1.4, 4]], rootY: [[0, '-0.03'], [0.14, '-0.05'], [0.3, '+0'], [0.76, '-0.07'], [1.4, '-0.02']], rootZ: [[0, '-0.06'], [0.3, '+0.03'], [0.8, '-0.02'], [1.4, '+0']], neckBend: [[0, -10], [0.3, -14 - up * 60], [0.8, -8], [1.4, -6]], neckTwist: [[0, 14], [0.3, -10], [0.8, 4], [1.4, 0]] },
  })),
  // 포옹: 상대는 앞 0.42 m 에서 나를 본다. 오른팔은 상대의 왼어깨 위로, 왼팔은 옆구리를 감고, 머리는 내 오른쪽으로 비킨다. 둘째(b)는 흔드는 쪽이 반대다
  ...[['', 0, 0], ['t', -0.075, 0.02], ['s', 0.07, -0.02]].flatMap(([v, up, bend]) => ['joy_hug', 'joy_hugb'].map((n, k) => {
    const sg = k ? -1 : 1, D = 1.7, sway = (a) => [[0, '+0'], [0.24, `${a > 0 ? '+' : '-'}${Math.abs(a).toFixed(3)}`], [0.62, `${a > 0 ? '-' : '+'}${Math.abs(a * 0.9).toFixed(3)}`], [1.0, `${a > 0 ? '+' : '-'}${Math.abs(a).toFixed(3)}`], [1.4, `${a > 0 ? '-' : '+'}${Math.abs(a * 0.8).toFixed(3)}`], [D, `${a > 0 ? '+' : '-'}${Math.abs(a * 0.4).toFixed(3)}`]];
    return {
      n: n + v, g: 'joy2', kind: 'emote', use: '끌어안고 등을 두드리며 흔든다' + (v === 't' ? ' (상대가 작다)' : v ? ' (상대가 크다)' : ''), base: [{ pose: { ...S0, hipAbd: 9, ...(v === 't' ? { hipFlex: 25, knee: 38, ankle: -14 } : { hipFlex: 14, knee: 20, ankle: -8 }) }, dur: D }], xz: 'keep', place: { t: 0, hips: [-0.04, 0] }, noEv: ['swing'], mirror: n + v + '_l',
      goals: [{ at: 'footL', lock: [0, D], ease: [0.01, 0.01] }, { at: 'footR', lock: [0, D], ease: [0.01, 0.01] },
        { at: 'palmR', t: [0.2, D], rel: 'spine2', dir: [0.35, -0.3, -1], fingers: 'in+down', fingersW: 0.5, dirW: 0.7, ease: [0.18, 0.1], pos: [[0, [-0.2, 0.12 + up, 0.42]], [0.2, [-0.13, 0.04 + up, 0.36]], ...(k ? [[0.7, [-0.12, 0.05 + up, 0.35]], [0.78, [-0.13, 0.08 + up, 0.42]], [0.86, [-0.11, 0.04 + up, 0.35]], [0.95, [-0.13, 0.08 + up, 0.42]], [1.03, [-0.11, 0.04 + up, 0.35]]] : [[0.32, [-0.11, 0.04 + up, 0.35]], [0.41, [-0.13, 0.08 + up, 0.42]], [0.49, [-0.11, 0.04 + up, 0.35]], [0.58, [-0.13, 0.08 + up, 0.42]], [0.66, [-0.11, 0.04 + up, 0.35]]]), [D, [-0.1, 0.03 + up, 0.35]]] },
        { at: 'palmL', t: [0.22, D], rel: 'spine2', dir: [-0.4, 0.15, -1], fingers: 'in', fingersW: 0.6, dirW: 0.7, ease: [0.2, 0.1], pos: [[0, [0.3, -0.12 + up * 0.6, 0.36]], [0.22, [0.1, -0.17 + up * 0.6, 0.36]], [D, [0.08, -0.17 + up * 0.6, 0.355]]] }],
      arms: { R: [[0, { raise: 84, side: 62, bend: 40, fore: 'front+up' }], [0.2, { raise: 104, side: 40, bend: 62, fore: 'front+in' }], [D, { raise: 104, side: 40, bend: 62, fore: 'front+in' }]], L: [[0, { raise: 64, side: 70, bend: 42, fore: 'front' }], [0.22, { raise: 46, side: 52, bend: 62, fore: 'front+in' }], [D, { raise: 46, side: 52, bend: 62, fore: 'front+in' }]] },
      keys: {
        rootX: sway(0.03 * sg), rootY: [[0, '-0.03'], [0.2, '-0.045'], [0.62, '-0.02'], [1.0, '-0.045'], [D, '-0.03']], rootZ: [[0, '-0.02'], [0.24, '+0.015'], [D, '+0.015']],
        spineBend: [[0, 4], [0.22, 9 + bend * 200], [D, 8 + bend * 200]], spineLean: [[0, 0], [0.24, 5 + 3 * sg], [0.62, 5 - 3 * sg], [1.0, 5 + 3 * sg], [1.4, 5 - 3 * sg], [D, 5]], spineTwist: [[0, 4], [0.24, -4], [D, -4]],
        neckLean: [[0, 4], [0.22, v === 's' ? 9 : 17], [D, v === 's' ? 8 : 15]], neckTwist: v === 's' ? [[0, -10], [0.24, -56], [0.9, -48], [D, -54]] : [[0, 0], [0.24, -14], [0.9, -20], [D, -12]], neckBend: [[0, -8], [0.24, v === 't' ? 14 : 2], [0.9, v === 't' ? 18 : 7], [D, v === 't' ? 14 : 4]],
      },
    };
  })),
  // 떨어지기: 팔을 풀고 상대의 어깨를 툭 친 뒤 내린다
  {
    n: 'joy_part', g: 'joy2', kind: 'emote', use: '팔을 풀고 상대의 팔을 툭 치며 물러난다', base: [{ pose: { ...S0, hipAbd: 8, hipFlex: 10, knee: 17, ankle: -6 }, dur: 0.8 }], noEv: ['swing'], mirror: 'joy_part_l',
    arms: { R: [[0, { raise: 92, side: 56, bend: 60, fore: 'front+up' }], [0.16, { raise: 76, side: 70, bend: 60, fore: 'front+up' }], [0.34, { raise: 48, side: 58, bend: 66, fore: 'front' }], [0.55, { raise: 26, side: 78, bend: 58, fore: 'front' }], [0.8, { raise: 18, side: 84, bend: 40, fore: 'front+down' }]], L: [[0, { raise: 56, side: 66, bend: 56, fore: 'front+in' }], [0.18, { raise: 46, side: 84, bend: 52, fore: 'front' }], [0.4, { raise: 28, side: 88, bend: 48, fore: 'front' }], [0.8, { raise: 16, side: 86, bend: 36, fore: 'front+down' }]] },
    keys: { spineBend: [[0, 8], [0.3, 0], [0.8, 2]], neckLean: [[0, 8], [0.25, 0], [0.8, 0]], neckTwist: [[0, 8], [0.3, 0], [0.8, 0]], neckBend: [[0, 0], [0.3, -6], [0.8, -4]], rootY: [[0, '-0.03'], [0.4, '-0.03'], [0.8, '-0.01']] },
  },
  // 골키퍼(저 끝에서 혼자): 깊이 앉았다 솟으며 두 주먹을 내지르고, 돌아서며 다시 주먹을 쥔다
  {
    n: 'joy_keeper', g: 'joy2', kind: 'emote', use: '저 끝의 골키퍼가 혼자 솟구치며 두 주먹을 불끈 쥔다', base: { take: 'jump_2ft_d', cut: [0.1, 2.2] }, xz: 'auto', noEv: ['swing'], mirror: 'joy_keeper_l',
    arms: { R: [[0, null], [0.42, { raise: 34, side: 150, bend: 86, fore: 'front' }], [0.8, { raise: 150, side: 60, bend: 34, fore: 'up' }], [1.05, { raise: 142, side: 66, bend: 50, fore: 'up' }], [1.36, { raise: 40, side: 118, bend: 112, fore: 'front+up' }], [1.7, { raise: 62, side: 84, bend: 104, fore: 'up' }], [2.1, { raise: 36, side: 116, bend: 110, fore: 'front+up' }]], L: [[0, null], [0.45, { raise: 32, side: 148, bend: 90, fore: 'front' }], [0.84, { raise: 138, side: 64, bend: 46, fore: 'up' }], [1.08, { raise: 130, side: 70, bend: 60, fore: 'up' }], [1.42, { raise: 36, side: 120, bend: 114, fore: 'front+up' }], [1.76, { raise: 54, side: 88, bend: 106, fore: 'up' }], [2.1, { raise: 32, side: 118, bend: 106, fore: 'front+up' }]] },
    keys: { neckBend: [[0, null], [0.8, -24], [1.3, -4], [1.7, -20], [2.1, -14]], spineBend: [[0, null], [0.4, '+4'], [0.8, -12], [1.36, 14], [1.7, -6], [2.1, 4]], spineTwist: [[0, null], [0.8, 8], [1.36, -10], [1.75, 8], [2.1, 0]] },
    meta: { fist: true },
  },
  // ── 진 편 ──
  // 허리에 손: 고개를 숙였다가 들어 한숨을 쉬고 다시 떨군다
  stand('joy_sad_hips', '허리에 두 손을 얹고 고개를 떨군다', 4.0, {
    pose: { hipAbd: 8, footOut: 14 },
    arms: { both: [[0, { raise: 36, side: 112, bend: 88, fore: 'in+down' }], [4, { raise: 36, side: 112, bend: 88, fore: 'in+down' }]] },
    goals: [{ at: 'handR', t: [-1, 5], rel: 'hips', pos: [-0.165, 0.07, 0.03], fingers: 'front+down', fingersW: 0.7 }, { at: 'handL', t: [-1, 5], rel: 'hips', pos: [0.165, 0.07, 0.03], fingers: 'front+down', fingersW: 0.7 }],
    keys: { rootX: [[0, '-0.05'], [1.5, '-0.055'], [2.3, '+0.04'], [3.5, '+0.035'], [4, '-0.05']], rootY: [[0, '-0.012'], [1.9, '-0.004'], [4, '-0.012']], spineLean: [[0, 4], [1.5, 4], [2.3, -4], [3.5, -3], [4, 4]], spineBend: [[0, 9], [0.9, 5], [1.5, 9], [2.2, -3], [2.9, 5], [4, 9]], neckBend: [[0, 26], [1.4, 24], [2.15, -8], [2.7, 2], [3.3, 24], [4, 26]], neckTwist: [[0, 0], [0.5, 10], [1.0, -10], [1.5, 0], [2.3, -14], [3.2, 0], [4, 0]], shrug: [[0, 0], [1.6, 0], [2.15, 9], [2.8, -2], [4, 0]] },
  }),
  // 머리를 감싸 쥔다
  stand('joy_sad_head', '두 손으로 머리를 감싸 쥐고 믿지 못한다', 4.0, {
    pose: { hipAbd: 7, footOut: 13 },
    arms: { both: [[0, { raise: 112, side: 82, bend: 132, fore: 'in+up' }], [4, { raise: 112, side: 82, bend: 132, fore: 'in+up' }]] },
    goals: [{ at: 'palmR', t: [-1, 5], rel: 'head', pos: [-0.085, 0.215, 0.0], dir: [0.7, -0.75, 0], fingers: 'in+up', fingersW: 0.4, dirW: 0.7 }, { at: 'palmL', t: [-1, 5], rel: 'head', pos: [0.085, 0.215, 0.0], dir: [-0.7, -0.75, 0], fingers: 'in+up', fingersW: 0.4, dirW: 0.7 }],
    keys: { rootX: [[0, '+0.045'], [1.6, '+0.04'], [2.5, '-0.05'], [3.6, '-0.045'], [4, '+0.045']], rootY: [[0, '-0.012'], [2, '-0.02'], [4, '-0.012']], spineLean: [[0, -4], [1.6, -3], [2.5, 4], [3.6, 3], [4, -4]], spineTwist: [[0, 0], [1.2, 12], [2.6, -14], [4, 0]], spineBend: [[0, -6], [1.2, -9], [2.4, 6], [3.2, 4], [4, -6]], neckBend: [[0, -12], [1.2, -16], [2.4, 14], [3.2, 12], [4, -12]], neckTwist: [[0, 0], [1.2, 14], [2.6, -8], [4, 0]] },
  }),
  // 무릎에 두 손을 짚고 숨을 몰아쉰다
  stand('joy_sad_bend', '무릎에 두 손을 짚고 고개를 떨군 채 숨을 몰아쉰다', 3.2, {
    pose: { hipAbd: 13, footOut: 14, hipFlex: 62, knee: 34, ankle: -14, pitch: 40, spineBend: 24, neckBend: 4 },
    arms: { both: [[0, { raise: 62, side: 24, bend: 16, fore: 'front', in: 'world' }], [3.2, { raise: 62, side: 24, bend: 16, fore: 'front', in: 'world' }]] },
    goals: [{ at: 'palmR', t: [-1, 4], rel: 'uplegR', pos: [-0.015, -0.36, 0.085], dir: [0.1, 0.1, -1], fingers: 'down+in', fingersW: 0.4, dirW: 0.5 }, { at: 'palmL', t: [-1, 4], rel: 'uplegL', pos: [0.015, -0.36, 0.085], dir: [-0.1, 0.1, -1], fingers: 'down+in', fingersW: 0.4, dirW: 0.5 }],
    keys: { rootY: cyc(3.2, '-0.03', '-0.012', '-0.03', '-0.012'), rootX: [[0, '-0.02'], [1.6, '+0.02'], [3.2, '-0.02']], spineBend: cyc(3.2, 26, 19, 26, 20), neckBend: [[0, 20], [0.8, 12], [1.4, -18], [2.0, -22], [2.6, 14], [3.2, 20]], neckTwist: [[0, 0], [1.4, 12], [2.0, 14], [2.8, 0], [3.2, 0]], shrug: cyc(3.2, 0, 7, 0, 7) },
  }),
  // 팔을 뿌리친다 (한 번) → 허리에 손
  {
    n: 'joy_sad_arm', g: 'joy2', kind: 'emote', use: '한 팔을 크게 뿌리치며 돌아본다', base: [{ pose: { ...S0, hipAbd: 8 }, dur: 1.7 }], noEv: ['swing', 'plant'], mirror: 'joy_sad_arm_l',
    goals: [{ at: 'footL', lock: [0, 1.7], ease: [0.01, 0.01] }, { at: 'footR', lock: [0, 1.7], ease: [0.01, 0.01] }],
    arms: { R: [[0, { raise: 14, side: 84, bend: 26, fore: 'front' }], [0.4, { raise: 104, side: 58, bend: 78, fore: 'up' }], [0.62, { raise: 74, side: 60, bend: 22, fore: 'front+down' }], [0.78, { raise: 26, side: 100, bend: 10, fore: 'down' }], [1.1, { raise: 24, side: 116, bend: 24, fore: 'front+down' }], [1.42, { raise: 40, side: 108, bend: 54, fore: 'front+down' }], [1.7, { raise: 40, side: 108, bend: 80, fore: 'in+down' }]], L: [[0, { raise: 14, side: 84, bend: 26, fore: 'front' }], [0.42, { raise: 26, side: 92, bend: 54, fore: 'front' }], [0.8, { raise: 30, side: 116, bend: 34, fore: 'front+down' }], [1.7, { raise: 32, side: 112, bend: 78, fore: 'in+down' }]] },
    keys: { spineTwist: [[0, 0], [0.4, -16], [0.78, 20], [1.2, 14], [1.7, 0]], spineBend: [[0, 3], [0.4, -8], [0.78, 18], [1.2, 12], [1.7, 8]], neckBend: [[0, 0], [0.4, -16], [0.8, 10], [1.7, 22]], neckTwist: [[0, 0], [0.4, 10], [0.8, -26], [1.2, -24], [1.7, 0]], rootY: [[0, '+0'], [0.4, '+0'], [0.78, '-0.06'], [1.7, '-0.012']], rootX: [[0, '+0'], [0.4, '-0.03'], [0.8, '+0.05'], [1.7, '-0.05']], rootZ: [[0, '+0'], [0.4, '-0.02'], [0.8, '+0.03'], [1.7, '+0']] },
  },
  // 주저앉기: 쪼그려 앉아 두 팔을 무릎에 얹고 고개를 묻는다 → 고리
  ...(() => {
    const SQ = { pitch: 18, hipFlex: 112, hipAbd: 17, hipRot: -2, knee: 128, ankle: -30, footOut: 6, spineBend: 26, neckBend: 14 };
    const G = (t) => [{ at: 'handR', t, rel: 'legR', pos: [-0.02, 0.03, 0.2], fingers: 'front+down', fingersW: 0.4, ease: [0.4, 0.1] }, { at: 'handL', t, rel: 'legL', pos: [0.02, 0.03, 0.2], fingers: 'front+down', fingersW: 0.4, ease: [0.4, 0.1] }];
    const arm = { raise: 60, side: 34, bend: 24, fore: 'front+down', in: 'world' };
    return [{
      n: 'joy_sad_down', g: 'joy2', kind: 'emote', use: '그대로 쪼그려 앉아 고개를 묻는다', base: [{ pose: { ...S0, hipAbd: 8 }, dur: 0.5 }, { pose: SQ, dur: 1.5, blend: 0.5 }], home: [-2, -1, 0.3, 0.8], noEv: ['swing', 'plant'], mirror: 'joy_sad_down_l',
      goals: G([0.8, 1.5]), arms: { both: [[0, { raise: 14, side: 84, bend: 26, fore: 'front' }], [0.35, { raise: 52, side: 70, bend: 90, fore: 'up+in' }], [0.8, arm], [1.5, arm]] }, keys: { neckBend: [[0, 0], [0.3, -14], [0.9, 30], [1.5, 26]] },
    }, stand('joy_sad_down2', '쪼그려 앉아 고개를 묻고 숨을 쉰다 (고리)', 3.4, { pose: SQ, goals: G([-1, 5]), arms: { both: [[0, arm], [3.4, arm]] }, keys: { spineBend: cyc(3.4, 26, 20, 26, 21), neckBend: [[0, 26], [1.2, 30], [1.8, -4], [2.4, 0], [3.0, 26], [3.4, 26]], neckTwist: [[0, 0], [1.8, 10], [2.4, 12], [3.4, 0]], rootY: cyc(3.4, '+0', '+0.008', '+0', '+0.008') } })];
  })(),
  // 골을 내준 골키퍼: 두 무릎을 꿇고 주저앉아 땅을 치고 고개를 떨군다 → 고리
  ...(() => {
    const KN = { pitch: 8, hipFlex: 60, hipAbd: 9, hipRot: -8, knee: 140, ankle: 42, spineBend: 22 };
    return [{
      n: 'joy_gk_down', g: 'joy2', kind: 'emote', use: '두 무릎을 꿇고 주저앉아 땅을 한 번 친다', base: [{ pose: { ...S0, hipAbd: 9 }, dur: 0.5 }, { pose: KN, dur: 2.1, blend: 0.46 }], feet: { L: [], R: [] }, home: [-2, -1, 0.3, 0.8], noEv: ['swing', 'plant'], mirror: 'joy_gk_down_l',
      arms: { R: [[0, { raise: 14, side: 84, bend: 26, fore: 'front' }], [0.5, { raise: 40, side: 70, bend: 50, fore: 'front' }], [1.0, { raise: 96, side: 46, bend: 74, fore: 'up+front', in: 'world' }], [1.22, { raise: 46, side: 24, bend: 8, fore: 'front+down', in: 'world' }], [1.5, { raise: 40, side: 28, bend: 20, fore: 'front', in: 'world' }], [2.1, { raise: 26, side: 34, bend: 34, fore: 'front', in: 'world' }]], L: [[0, { raise: 14, side: 84, bend: 26, fore: 'front' }], [0.55, { raise: 40, side: 74, bend: 50, fore: 'front' }], [1.2, { raise: 26, side: 34, bend: 36, fore: 'front', in: 'world' }], [2.1, { raise: 26, side: 34, bend: 34, fore: 'front', in: 'world' }]] },
      keys: { spineBend: [[0, 3], [0.6, 14], [1.0, 4], [1.24, 52], [1.55, 44], [2.1, 26]], neckBend: [[0, 0], [0.3, -10], [1.0, 0], [1.25, 14], [2.1, 26]], spineTwist: [[0, 0], [1.0, -14], [1.24, 14], [1.6, 6], [2.1, 0]] },
      meta: { fist: 'R' },
    }, stand('joy_gk_down2', '무릎을 꿇고 앉아 고개를 떨군다 (고리)', 3.6, { lock: false, feet: { L: [], R: [] }, pose: KN, arms: { both: [[0, { raise: 26, side: 34, bend: 34, fore: 'front', in: 'world' }], [3.6, { raise: 26, side: 34, bend: 34, fore: 'front', in: 'world' }]] }, keys: { spineBend: cyc(3.6, 26, 19, 26, 20), neckBend: [[0, 26], [1.4, 30], [2.0, -6], [2.7, -2], [3.3, 24], [3.6, 26]], neckTwist: [[0, 0], [1.0, 8], [2.0, -10], [2.7, -12], [3.6, 0]] } })];
  })(),
];
