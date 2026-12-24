// v2 animlib — 조각 4 (브란 편) 의 산 동작 넷. 옛 묶음의 원본은 이미 없어서 따로 된 묶음 `oath` 로 굽고, 목록(index.json)에는 줄만 덧붙인다(옛 줄과 옛 묶음은 한 바이트도 안 바뀐다).
//   node tools/v2/animlib_oath.mjs     → assets/v2/char3d/clips/oath.glb + index.json 의 새 줄 넷
// 칸의 뜻은 animlib_spec.mjs 의 머리말. 원본 = 네 사람을 리깅할 때 하나씩 끼워 산 것 (주소: tools/v2/gen4/README.md)
export const RAW_DIR = process.env.OATH_RAW ?? '/tmp/claude-0/v4/raw', OWN_DIR = RAW_DIR;
export const GROUPS = ['oath'];
export const CLIPS = [
  { n: 'axe_chop', g: 'oath', id: 4, src: 'gareth_rig', cut: [0, 2.6], xz: 'auto', fps: 30, speed: 1, kind: 'attack', hand: 'both', man: { strike: [0.9, 1.12], hit: 1.07 }, ev: [[0.33, 'charge']], use: '내려찍기 — 두 손으로 머리 위로 올렸다가 바닥까지 (낮은 자세에서 시작해 그 자세로 돌아온다; 1.13–1.7초는 바닥에 박힌 채)' },
  { n: 'shield_combo', g: 'oath', id: 0, src: 'bran_rig', cut: [0, 2.4], xz: 'auto', fps: 30, speed: 1.3, kind: 'attack', man: { strike: [0.57, 0.73], hit: 0.66 }, ev: [[1.07, 'swing'], [1.23, 'hit']], use: '두 번 치기 — 오른손을 위에서 내려치고, 이어 오른손을 되올리며 왼팔의 방패가 앞으로 나온다' },
  { n: 'shield_combo_a', g: 'oath', id: 0, src: 'bran_rig', cut: [0.13, 0.95], xz: 'auto', fps: 30, speed: 1.4, kind: 'attack', man: { strike: [0.44, 0.6], hit: 0.53 }, use: '두 번 치기의 첫 타만 — 망치를 위에서 비스듬히 내려친다' },
  { n: 'shield_combo_b', g: 'oath', id: 0, src: 'bran_rig', cut: [0.85, 1.85], xz: 'auto', fps: 30, speed: 1.4, kind: 'attack', man: { strike: [0.24, 0.5], hit: 0.38 }, use: '두 번 치기의 둘째 타만 — 한 발 나아가며 되올려 치고 방패가 앞으로 나온다' },
  { n: 'shield_push', g: 'oath', id: 220, src: 'osvin_rig', cut: [0.2, 2.1], xz: 'auto', fps: 30, speed: 1.2, kind: 'attack', hand: 'L', man: { strike: [0.82, 1.0], hit: 0.92 }, ev: [[0.5, 'charge']], use: '방패 밀치기 — 몸을 낮춰 감았다가 왼팔을 앞으로 밀어 올린다' },
  { n: 'salute', g: 'oath', id: 0, src: 'ember_rig', cut: [1.6, 3.5], xz: 'auto', fps: 24, speed: 1, kind: 'story', ev: [[0.66, 'pound'], [0.94, 'pound']], use: '가슴에 주먹 — 곧게 서서 오른 주먹을 가슴에 댄다 (0.66–1.3초 동안 가슴에 있다; 오래 붙들려면 1.05초에서 멈춘다)' },
  // BODIES2: gifts of the smith's and Greta's rigs
  { n: 'chain_throw', g: 'oath', id: 0, src: 'smith_rig', mir: true, cut: [2.2, 4.8], xz: 'auto', fps: 30, speed: 1, kind: 'attack', hand: 'L', man: { strike: [1.93, 2.3], hit: 2.2 }, ev: [[1.2, 'charge']], use: '사슬 던지기 (원본 — 한쪽 무릎을 꿇은 채 던진다). 쓰는 몸은 oathclips2.js 가 다리를 새로 세우고 박자를 맞춘 것을 쓴다' },
  { n: 'head_down_charge', g: 'oath', id: 0, src: 'greta_rig', loop: true, xz: 'loop', fps: 30, speed: 1, kind: 'loco', use: '머리를 숙이고 내달리기 — 가레스의 돌진 (0.5초에 3.04 m)' },
];
