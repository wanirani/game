// 걸음 2 — 앞으로 가는 순환: 걷기 · 조깅 · 달리기 · 질주 · 드리블 (사람의 녹화를 고리로 잇고 축구의 빠르기로 걸음을 넓힌다)
/** 달리는 팔: 왼발이 앞에 디딜 때(tf) 오른팔이 가장 앞. 반 바퀴 뒤 왼팔 */
const swing = (dur, tf, { fwd, back, ef, eb, em, abd = 12, wrist = 4 }) => {
  const h = dur / 2, one = (t0) => ({ flex: [[t0, fwd], [t0 + h, back]], el: [[t0, ef], [t0 + h * 0.55, em], [t0 + h, eb], [t0 + h * 1.5, (ef + eb) / 2]] });
  const R = one(tf), L = one(tf + h), cyc = (k) => k.map(([t, v]) => [((t % dur) + dur) % dur, v]).sort((a, b) => a[0] - b[0]);
  return { armFlexR: cyc(R.flex), armFlexL: cyc(L.flex), elbowR: cyc(R.el), elbowL: cyc(L.el), armAbd: [[0, abd]], wrist: [[0, wrist]] };
};
/** 왼다리의 키를 적으면 반 바퀴 뒤의 오른다리에도 (시각은 왼발 기준) */
const both = (dur, o) => Object.fromEntries(Object.entries(o).flatMap(([k, v]) => [[k + 'L', v], [k + 'R', v.map(([t, x]) => [t + dur / 2, x])]]));
export default [
  { n: 'mv_walk', g: 'move2', kind: 'loco', use: '걷기 1.5 m/s', base: { take: 'walk', cut: [0.417, 1.533], speed: 1.12 }, loop: { sym: true }, keys: { ...swing(1, 0.62, { fwd: 22, back: -24, ef: 40, eb: 22, em: 26, abd: 9 }), pitch: [[0, '+6']], hipFlex: [[0, '+6']], spineBend: [[0, '-3']] } },
  { n: 'mv_jog', g: 'move2', kind: 'loco', use: '조깅 3.4 m/s', base: { take: 'gb_jog' }, loop: { sym: true }, keys: { ...swing(0.7333, 0.5, { fwd: 14, back: -34, ef: 104, eb: 88, em: 84, abd: 13 }), pitch: [[0, '+8']], hipFlex: [[0, '+8']], spineBend: [[0, '-3']], ...both(0.7333, { knee: [[-0.24, null], [-0.167, '+13'], [-0.11, null]] }) } },
  { n: 'mv_run', g: 'move2', kind: 'loco', use: '달리기 5.1 m/s', base: { take: 'gb_run' }, loop: { sym: true },
    keys: { ...swing(0.6333, 0.13, { fwd: 22, back: -46, ef: 110, eb: 92, em: 80 }), pitch: [[0, '+2']], hipFlex: [[0, '+3']], spineBend: [[0, '-7']] } },
  { n: 'mv_sprint', g: 'move2', kind: 'loco', use: '전력 질주 7.2 m/s', base: { take: 'gb_sprint' }, loop: { sym: true },
    keys: { ...swing(0.5, 0.12, { fwd: 34, back: -54, ef: 116, eb: 90, em: 74 }), pitch: [[0, '+4']], spineBend: [[0, '-2']],
      ...both(0.5, { knee: [[0.09, null], [0.133, '+6'], [0.18, null]] }) } },
  // 공을 몰 때: 걸음이 짧고 몸이 서고 팔이 옆으로 벌어진다. 고개는 게임이 공 쪽으로 숙인다
  { n: 'mv_drib', g: 'move2', kind: 'loco', use: '드리블 4.9 m/s', base: { take: 'gb_drib' }, loop: { sym: true },
    keys: { ...swing(0.5333, 0.11, { fwd: 12, back: -34, ef: 92, eb: 78, em: 70, abd: 27 }), pitch: [[0, '-2']], spineBend: [[0, '0']] } },
  { n: 'mv_back', g: 'move2', kind: 'loco', use: '뒷걸음 2.3 m/s', base: { take: 'gb_back' }, loop: { sym: true }, face: 0,
    keys: { ...swing(0.5333, 0.4, { fwd: 10, back: -14, ef: 72, eb: 62, em: 62, abd: 25 }), pitch: [[0, '+12']], hipFlex: [[0, '+8']], neckBend: [[0, '-18']] } },
  { n: 'mv_side_l', g: 'move2', kind: 'loco', use: '왼쪽 옆걸음 2.3 m/s', base: { take: 'gb_side' }, loop: true, face: 0, mirror: 'mv_side_r',
    keys: { elbow: [[0, '+4'], [0.12, '-6'], [0.23, '+4'], [0.35, '-4']], armAbd: [[0, '+5'], [0.23, '-4']] } },
  { n: 'mv_back_l', g: 'move2', kind: 'loco', use: '왼쪽 비스듬한 뒷걸음 2.3 m/s', base: { take: 'gb_back_l' }, loop: true, face: 0, mirror: 'mv_back_r',
    keys: { ...swing(0.5333, 0.4, { fwd: 10, back: -14, ef: 72, eb: 62, em: 62, abd: 25 }), pitch: [[0, '+12']], hipFlex: [[0, '+8']], neckBend: [[0, '-18']] } },
];
