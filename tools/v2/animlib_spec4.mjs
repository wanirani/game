// v2 animlib — 조각 4 (브란 편) 의 산 동작 넷. 옛 묶음의 원본은 이미 없어서 따로 된 묶음 `oath` 로 굽고, 목록(index.json)에는 줄만 덧붙인다(옛 줄과 옛 묶음은 한 바이트도 안 바뀐다).
//   node tools/v2/animlib_oath.mjs     → assets/v2/char3d/clips/oath.glb + index.json 의 새 줄 넷
// 칸의 뜻은 animlib_spec.mjs 의 머리말. 원본 = 네 사람을 리깅할 때 하나씩 끼워 산 것 (주소: tools/v2/gen4/README.md)
export const RAW_DIR = process.env.OATH_RAW ?? '/tmp/claude-0/v4/raw', OWN_DIR = RAW_DIR;
export const GROUPS = ['oath'];
export const CLIPS = [
  { n: 'axe_chop', g: 'oath', id: 0, src: 'gareth_rig', xz: 'keep', kind: 'attack', hand: 'both', use: '' },
  { n: 'shield_combo', g: 'oath', id: 0, src: 'bran_rig', xz: 'keep', kind: 'attack', hits: 2, use: '' },
  { n: 'shield_push', g: 'oath', id: 0, src: 'osvin_rig', xz: 'keep', kind: 'attack', hand: 'L', use: '' },
  { n: 'salute', g: 'oath', id: 0, src: 'ember_rig', xz: 'keep', kind: 'story', use: '' },
];
