// src/gfx/chars/weapon_data.js — 영웅마다 메는 무기와 자리. 손으로 고치지 않는다:
//# allFunctionsCalledOnLoad
// tools/pipeline/weapons.json 을 고친 뒤 node tools/pipeline/validate_weapons.mjs --install 이 새로 쓴다. 수의 뜻은 weapon_fit.js 머리말.

/** 영웅마다 파일 하나 (굽기 tools/pipeline/props/build_w.py) */
export const weaponFile = (id) => 'props/weapon_' + id + '.glb';

export const HERO_WEAPONS = Object.freeze({
  gang_gamchan: { kind: 'fan', bone: 'Spine01', offset: [0, 0.04, 0], snap: 'back', gap: 0.012, pivot: [0, 0, 0], rotation: [0, 180, -10], scale: 1, tint: 'team' },
  yi_sunsin: { kind: 'sword', bone: 'Spine01', offset: [0, -0.04, 0], snap: 'back', gap: 0.007, pivot: [0, 0, 0], rotation: [-3, 180, -47], scale: 1, tint: 'team' },
  sejong: { kind: 'brush', bone: 'Spine01', offset: [0, 0.03, 0], snap: 'back', gap: 0.012, pivot: [0, 0, 0], rotation: [0, 180, 34], scale: 1, tint: 'team' },
  gwanggaeto: { kind: 'axe', bone: 'Spine01', offset: [0, 0.03, 0], snap: 'back', gap: 0.007, pivot: [0, 0.17, 0], rotation: [0, 180, -34], scale: 1, tint: 'team' },
  seondeok: { kind: 'staff', bone: 'Spine01', offset: [0, 0.03, 0], snap: 'back', gap: 0.016, pivot: [0, -0.1, 0], rotation: [0, 180, -24], scale: 1, tint: 'team' },
  kintaro: { kind: 'axe', bone: 'Spine01', offset: [0, 0.03, 0], snap: 'back', gap: 0.004, pivot: [0, 0.16, 0], rotation: [0, 180, -34], scale: 1, tint: 'team' },
  tomoe_gozen: { kind: 'spear', bone: 'Spine01', offset: [0, 0, 0], snap: 'back', gap: 0.002, pivot: [0, -0.18, 0], rotation: [0, 180, 33], scale: 1, tint: 'team' },
  katsushika_hokusai: { kind: 'brush', bone: 'Spine01', offset: [0, 0.03, 0], snap: 'back', gap: 0.011, pivot: [0, 0, 0], rotation: [0, 180, 34], scale: 1, tint: 'team' },
  miyamoto_musashi: { kind: 'sword', bone: 'Hips', offset: [0, -0.07, 0], snap: 'hipL', gap: 0.01, pivot: [0, 0.2, 0], rotation: [55, 90, 0], scale: 1, tint: 'team' },
  minamoto_yoshitsune: { kind: 'fan', bone: 'Hips', offset: [0, -0.08, 0], snap: 'hipL', gap: 0.01, pivot: [0, -0.08, 0], rotation: [15, 90, 0], scale: 1, tint: 'team' },
  qin_shi_huang: { kind: 'shield', bone: 'Spine01', offset: [0, 0.01, 0], snap: 'back', gap: 0.013, pivot: [0, 0, 0], rotation: [0, 180, 0], scale: 1, tint: 'team' },
  xiang_yu: { kind: 'axe', bone: 'Spine01', offset: [0, 0.03, 0], snap: 'back', gap: 0.015, pivot: [0, 0.14, 0], rotation: [0, 180, -34], scale: 1, tint: 'team' },
  zhuge_liang: { kind: 'fan', bone: 'Spine01', offset: [0, 0.04, 0], snap: 'back', gap: 0.017, pivot: [0, 0, 0], rotation: [0, 180, -10], scale: 1, tint: 'team' },
  guan_yu: { kind: 'spear', bone: 'Spine01', offset: [0, 0, 0], snap: 'back', gap: 0.016, pivot: [0, -0.18, 0], rotation: [0, 180, 33], scale: 1, tint: 'team' },
  hua_mulan: { kind: 'sword', bone: 'Hips', offset: [0, -0.07, 0], snap: 'hipL', gap: 0.01, pivot: [0, 0.2, 0], rotation: [55, 90, 0], scale: 1, tint: 'team' },
  charlemagne: { kind: 'shield', bone: 'Spine01', offset: [0, 0.01, 0], snap: 'back', gap: 0.035, pivot: [0, 0, 0], rotation: [0, 180, 0], scale: 1, tint: 'team' },
  roland: { kind: 'sword', bone: 'Spine01', offset: [0, -0.04, 0], snap: 'back', gap: 0.02, pivot: [0, 0, 0], rotation: [-2, 180, -47], scale: 1, tint: 'team' },
  jeanne_darc: { kind: 'spear', bone: 'Spine01', offset: [0, 0, 0], snap: 'back', gap: 0.028, pivot: [0, -0.18, 0], rotation: [0, 180, 33], scale: 1, tint: 'team' },
  dartagnan: { kind: 'sword', bone: 'Hips', offset: [0, -0.07, 0], snap: 'hipL', gap: 0.01, pivot: [0, 0.22, 0], rotation: [55, 90, 0], scale: 1, tint: 'team' },
  nelson: { kind: 'sword', bone: 'Hips', offset: [0, -0.07, 0], snap: 'hipL', gap: 0.01, pivot: [0, 0.2, 0], rotation: [55, 90, 0], scale: 1, tint: 'team' },
  boudica: { kind: 'spear', bone: 'Spine01', offset: [0, 0, 0], snap: 'back', gap: 0.027, pivot: [0, -0.18, 0], rotation: [0, 180, 33], scale: 1, tint: 'team' },
  elizabeth_i: { kind: 'fan', bone: 'Spine01', offset: [0, 0.04, 0], snap: 'back', gap: 0.013, pivot: [0, 0, 0], rotation: [-1, 180, -10], scale: 1, tint: 'team' },
  king_arthur: { kind: 'sword', bone: 'Spine01', offset: [0, -0.04, 0], snap: 'back', gap: 0.012, pivot: [0, 0, 0], rotation: [0, 180, -47], scale: 1, tint: 'team' },
  robin_hood: { kind: 'bow', bone: 'Spine01', offset: [0, -0.07, 0], snap: 'back', gap: 0.075, pivot: [0, 0, 0], rotation: [0, 180, -38], scale: 1, tint: 'team' },
  marcus_aurelius: { kind: 'staff', bone: 'Spine01', offset: [0, 0.03, 0], snap: 'back', gap: 0.002, pivot: [0, -0.1, 0], rotation: [0, 180, -24], scale: 1, tint: 'team' },
  spartacus: { kind: 'shield', bone: 'Spine01', offset: [0, 0.01, 0], snap: 'back', gap: 0.017, pivot: [0, 0, 0], rotation: [0, 180, 0], scale: 1, tint: 'team' },
  leonardo_da_vinci: { kind: 'brush', bone: 'Spine01', offset: [0, 0.03, 0], snap: 'back', gap: 0.038, pivot: [0, 0, 0], rotation: [0, 180, 34], scale: 1, tint: 'team' },
  julius_caesar: { kind: 'sword', bone: 'Hips', offset: [0, -0.07, 0], snap: 'hipL', gap: 0.01, pivot: [0, 0.08, 0], rotation: [55, 90, 0], scale: 1, tint: 'team' },
  romulus: { kind: 'spear', bone: 'Spine01', offset: [0, 0, 0], snap: 'back', gap: 0.031, pivot: [0, -0.18, 0], rotation: [0, 180, 33], scale: 1, tint: 'team' },
  leonidas: { kind: 'shield', bone: 'Spine01', offset: [0, 0.01, 0], snap: 'back', gap: 0.03, pivot: [0, 0, 0], rotation: [0, 180, 0], scale: 1, tint: 'team' },
  odysseus: { kind: 'bow', bone: 'Spine01', offset: [0, -0.07, 0], snap: 'back', gap: 0.028, pivot: [0, 0, 0], rotation: [0, 180, -38], scale: 1, tint: 'team' },
  alexander: { kind: 'sword', bone: 'Spine01', offset: [0, -0.04, 0], snap: 'back', gap: 0.012, pivot: [0, 0, 0], rotation: [-7, 180, -47], scale: 1, tint: 'team' },
  achilles: { kind: 'spear', bone: 'Spine01', offset: [0, 0, 0], snap: 'back', gap: 0.028, pivot: [0, -0.18, 0], rotation: [0, 180, 33], scale: 1, tint: 'team' },
  khufu: { kind: 'shield', bone: 'Spine01', offset: [0, 0.01, 0], snap: 'back', gap: 0.011, pivot: [0, 0, 0], rotation: [0, 180, 0], scale: 1, tint: 'team' },
  hatshepsut: { kind: 'fan', bone: 'Spine01', offset: [0, 0.04, 0], snap: 'back', gap: 0.041, pivot: [0, 0, 0], rotation: [-1, 180, -10], scale: 1, tint: 'team' },
  cleopatra: { kind: 'staff', bone: 'Spine01', offset: [0, 0.03, 0], snap: 'back', gap: 0.028, pivot: [0, -0.1, 0], rotation: [0, 180, -24], scale: 1, tint: 'team' },
  ramesses_ii: { kind: 'bow', bone: 'Spine01', offset: [0, -0.07, 0], snap: 'back', gap: 0.045, pivot: [0, 0, 0], rotation: [0, 180, -38], scale: 1, tint: 'team' },
  tutankhamun: { kind: 'sword', bone: 'Hips', offset: [0, -0.07, 0], snap: 'hipL', gap: 0.01, pivot: [0, 0, 0], rotation: [55, 90, 0], scale: 1, tint: 'team' },
});
