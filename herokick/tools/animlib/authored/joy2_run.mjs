// 골 세리머니 — 달리는 몸 (순환). 다리와 몸통은 진짜 달리기 녹화, 팔과 고개는 키
const RUN = { take: 'run_b', cut: [0.033, 0.783] }, L = 0.75, q = L / 4;
// 녹화의 넓적다리는 뒤로 33° 까지 간다: 두 다리를 6° 앞으로 (무릎이 조금 더 높이 올라온다)
const row = (n, use, { keys, ...o }) => ({ n, g: 'joy2', kind: 'loco', use, base: RUN, loop: true, noEv: ['swing'], keys: { hipFlex: [[0, '+6'], [q * 2, '+6']], ...keys }, ...o });
export default [
  row('joy_run_wide', '두 팔을 벌리고 달린다', {
    arms: {
      R: [[0, { raise: 94, side: 84, bend: 16, fore: 'out+up', palm: 40, wrist: -8 }], [q * 2, { raise: 104, side: 94, bend: 26, fore: 'out+up', palm: 40, wrist: 6 }]],
      L: [[0, { raise: 88, side: 92, bend: 28, fore: 'out+up', palm: 40, wrist: 8 }], [q * 2, { raise: 76, side: 80, bend: 18, fore: 'out+front', palm: 40, wrist: -8 }]],
    },
    keys: { spineBend: [[0, '-9'], [q * 2, '-9']], neckBend: [[0, '-6'], [q * 2, '-2']], spineLean: [[0, '-3'], [q * 2, '+3']], neckTwist: [[0, '+8'], [q * 2, '+14']] },
  }),
  row('joy_run_point', '오른손을 높이 들고 관중을 보며 달린다', {
    arms: {
      R: [[0, { raise: 158, side: 60, bend: 14, fore: 'up' }], [q * 2, { raise: 150, side: 72, bend: 30, fore: 'up+front' }]],
      L: [[0, { raise: 34, side: 40, bend: 78, fore: 'front' }], [q * 2, { raise: 30, side: 172, bend: 84, fore: 'front+down' }]],
    },
    keys: { spineBend: [[0, '-8'], [q * 2, '-8']], spineLean: [[0, '-5'], [q * 2, '-2']], neckTwist: [[0, '-20'], [q * 2, '-16']], neckBend: [[0, '-8'], [q * 2, '-5']] },
  }),
  row('joy_run_fist', '두 주먹을 쥐고 외치며 달린다', {
    arms: {
      R: [[0, { raise: 58, side: 26, bend: 112, fore: 'up+front' }], [q * 2, { raise: 40, side: 150, bend: 96, fore: 'front+down' }]],
      L: [[0, { raise: 40, side: 150, bend: 96, fore: 'front+down' }], [q * 2, { raise: 58, side: 26, bend: 112, fore: 'up+front' }]],
    },
    keys: { neckBend: [[0, '-10'], [q * 2, '-10']], },
    meta: { fist: true },
  }),
  row('joy_run_up', '두 팔을 번쩍 들고 동료에게 달려간다', {
    arms: {
      R: [[0, { raise: 132, side: 62, bend: 38, fore: 'up+front' }], [q * 2, { raise: 148, side: 74, bend: 26, fore: 'up' }]],
      L: [[0, { raise: 150, side: 70, bend: 24, fore: 'up' }], [q * 2, { raise: 128, side: 58, bend: 44, fore: 'up+front' }]],
    },
    keys: { spineBend: [[0, '-8'], [q * 2, '-8']], spineLean: [[0, '-3'], [q * 2, '+3']], neckBend: [[0, '-6'], [q * 2, '-6']] },
  }),
];
