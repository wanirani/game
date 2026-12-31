// 걸음 2 — 서기 · 멈춤 · 꺾기 · 되돌기
export default [
  // 경기 중의 서기: 어깨 너비, 앞을 보고, 무게를 옮기며 뒤꿈치를 든다. a 보통 · b 공이 가까울 때(발볼로 통통) · c 공이 멀 때(한쪽에 기대어)
  { n: 'mv_ready_a', g: 'move2', kind: 'loco', use: '경기 중 서기 (보통)', base: { take: 'gb_ready_a' }, loop: true, face: 0, xz: 'keep', feet: 'off' },
  { n: 'mv_ready_b', g: 'move2', kind: 'loco', use: '경기 중 서기 (공이 가까움)', base: { take: 'gb_ready_b' }, loop: true, face: 0, xz: 'keep', feet: 'off' },
  { n: 'mv_ready_c', g: 'move2', kind: 'loco', use: '경기 중 서기 (공이 멂)', base: { take: 'gb_ready_c' }, loop: true, face: 0, xz: 'keep', feet: 'off' },
  { n: 'mv_brake_l', g: 'move2', kind: 'loco', use: '달리다 멈춤 (왼발이 앞)', base: { take: 'gb_brake' }, face: 0, xz: 'keep', place: { t: 0, hips: [0, -0.1] }, feet: 'off', mirror: 'mv_brake_r' },
  { n: 'mv_cut_l', g: 'move2', kind: 'loco', use: '급히 왼쪽으로 꺾기', base: { take: 'gb_cut_l' }, face: 0, xz: 'keep', place: { t: 0, hips: [0.02, -0.06] }, feet: 'off', mirror: 'mv_cut_r', fps: 60 },
  // 마르세유 턴: 도는 몸은 그대로, 사람의 발목(45°)을 넘던 발만 고친다
  { n: 'mv_spin_l', g: 'move2', kind: 'loco', use: '마르세유 턴 — 왼쪽으로 돈다', base: { clip: 'spin_move' }, face: 0, xz: 'keep', feet: 'off', mirror: 'mv_spin_r',
    keys: { ankleR: [[0.18, null], [0.26, 33], [0.33, 33], [0.42, null]], ankleL: [[0.68, null], [0.78, 34], [0.86, null]] } },
];
