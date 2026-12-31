// src/gfx/chars/dolls.js — 대역 인형의 생김새: 피부 · 머리 모양 · 수염 · 머리쓰개 · 어깨 장식 · 옷자락 (영웅마다). 담당 gfx-chars.
//# allFunctionsCalledOnLoad
// 영웅 GLB 가 생기기 전까지 38명이 실루엣으로 갈리게 한다. placeholder.js 가 몸을 짓는 동안 dress() 를 부르고, 받은 도형은
// 모두 몸 메시 하나로 합쳐진다 (드로 콜 · 재질이 늘지 않는다). 근거는 roster.json 의 look 문장. 늦게 읽는다 (actor.js buildModel).
// 팀 색은 옷(주색 · 보조색 · 강조색)이 맡고, 여기 색은 머리 둘레와 어깨에만 쓴다.

import * as THREE from '../three.js';

const GOLD = '#E3B341', STEEL = '#A9B2BF', BRONZE = '#B87B3C', INK = '#23232B', FUR = '#9A7648', LEATHER = '#6B4428';
const BLACK = '#26211F', BROWN = '#5A3A22', BLOND = '#D9AE5C', RED = '#A8432A', GREY = '#B9B8B6', WHITE = '#E6E3DC';

/**
 * 영웅 → 생김새. skin 피부, hair [모양, 색], beard [모양, 색], gear [모양, 색, 둘째 색], ext 어깨 · 몸 장식 [모양, 색], robe 옷자락 길이(0–1), f 여성 체형.
 * 피부는 그 사람이 살던 고장과 look 문장(볕에 그을림 · 흰 살결 …)을 따른 자연스러운 색만 쓴다.
 */
export const LOOKS = Object.freeze({
  gang_gamchan: { skin: '#E3B48D', hair: ['short', WHITE], beard: ['short', WHITE], gear: ['cap', INK], robe: 1 },
  yi_sunsin: { skin: '#DDAE86', hair: ['short', BLACK], beard: ['short', BLACK], gear: ['helm', STEEL, '#C8322E'], ext: ['pads', STEEL], robe: 1 },
  sejong: { skin: '#EBC19B', hair: ['short', BLACK], beard: ['short', BLACK], gear: ['wings', INK], robe: 1 },
  gwanggaeto: { skin: '#D9A67C', hair: ['short', BLACK], gear: ['helm', GOLD, GOLD], ext: ['pads', STEEL], robe: 0.8 },
  seondeok: { skin: '#F0CBA8', hair: ['bun', BLACK], gear: ['branch', GOLD], robe: 1, f: 1 },
  kintaro: { skin: '#E9B48E', hair: ['bob', BLACK], gear: ['band', '#7A4FD0'], ext: ['strap', '#7A4FD0'], robe: 0.2 },
  tomoe_gozen: { skin: '#F3D3B5', hair: ['pony', BLACK], gear: ['band', '#F2F2F2'], ext: ['plates', INK], robe: 0.7, f: 1 },
  katsushika_hokusai: { skin: '#DDB28C', hair: ['none', WHITE], beard: ['stub', GREY], gear: ['skull', '#31456F'], robe: 0.9 },
  miyamoto_musashi: { skin: '#CF9F74', hair: ['pony', BLACK], beard: ['stub', '#4A3B33'], gear: ['band', '#7A4FD0'], robe: 0.6 },
  minamoto_yoshitsune: { skin: '#F1CFAE', hair: ['short', BLACK], gear: ['eboshi', INK], robe: 0.4 },
  qin_shi_huang: { skin: '#E0B189', hair: ['short', BLACK], beard: ['point', BLACK], gear: ['board', INK, GOLD], robe: 1 },
  xiang_yu: { skin: '#D2A077', hair: ['knot', BLACK], beard: ['full', BLACK], gear: ['ring', STEEL], ext: ['pads', '#5C6470'], robe: 0.6 },
  zhuge_liang: { skin: '#EBC6A2', hair: ['short', BLACK], beard: ['point', BLACK], gear: ['fold', '#3C4A66'], robe: 1 },
  guan_yu: { skin: '#C98663', hair: ['short', BLACK], beard: ['long', BLACK], gear: ['skull', '#1E7F72'], ext: ['pads', GOLD], robe: 1 },
  hua_mulan: { skin: '#EDC49E', hair: ['pony', BLACK], gear: ['band', GOLD], robe: 0.4, f: 1 },
  charlemagne: { skin: '#F0C9AC', hair: ['bob', GREY], beard: ['full', WHITE], gear: ['crown', GOLD], robe: 0.9 },
  roland: { skin: '#F0C7A6', hair: ['bob', BLOND], gear: ['nasal', STEEL], robe: 0.7 },
  jeanne_darc: { skin: '#F3D0B3', hair: ['bob', BROWN], ext: ['pads', '#C9CFD8'], robe: 0.7, f: 1 },
  napoleon: { skin: '#EFC6A6', hair: ['short', BROWN], gear: ['bicorne', INK, GOLD], ext: ['epaul', GOLD] },
  dartagnan: { skin: '#EDC2A0', hair: ['curl', BROWN], beard: ['must', BROWN], gear: ['plume', '#4A3A30', '#F2F2F2'], robe: 0.4 },
  nelson: { skin: '#F2CDB2', hair: ['tail', GREY], gear: ['bicorne2', INK, GOLD], ext: ['epaul', GOLD], robe: 0.3 },
  boudica: { skin: '#F4CFB4', hair: ['bigbun', RED], ext: ['mantle', FUR], robe: 0.9, f: 1 },
  elizabeth_i: { skin: '#F7DCC8', hair: ['bouf', RED], gear: ['tiara', GOLD], ext: ['ruff', '#F6F6F2'], robe: 1, f: 1 },
  king_arthur: { skin: '#F1C9A9', hair: ['short', BLOND], beard: ['short', BLOND], gear: ['crown', GOLD], ext: ['mantle', '#A92F55'], robe: 0.8 },
  robin_hood: { skin: '#EDBF99', hair: ['short', BROWN], beard: ['short', BROWN], gear: ['peak', '#7A4A2C', '#D0476B'], robe: 0.5 },
  marcus_aurelius: { skin: '#DDAA82', hair: ['curl', BROWN], beard: ['full', BROWN], gear: ['laurel', GOLD], ext: ['strap', '#F2F2F2'], robe: 0.9 },
  spartacus: { skin: '#C8925F', hair: ['short', BLACK], beard: ['stub', '#4A372B'], ext: ['pad1', BRONZE], robe: 0.4 },
  leonardo_da_vinci: { skin: '#EBC3A1', hair: ['bob', WHITE], beard: ['long', WHITE], gear: ['beret', '#5B2A6E'], robe: 1 },
  julius_caesar: { skin: '#E2B08A', hair: ['short', GREY], gear: ['laurel', GOLD], ext: ['mantle', '#6B2A86'], robe: 0.6 },
  romulus: { skin: '#C99262', hair: ['short', BROWN], gear: ['wolf', '#7D7A78'], ext: ['mantle', '#7D7A78'], robe: 0.6 },
  leonidas: { skin: '#C68F62', hair: ['short', BLACK], beard: ['full', BLACK], gear: ['corinth', BRONZE, '#1FB9CF'], ext: ['mantle', '#A32B35'], robe: 0.5 },
  heracles: { skin: '#CB9466', hair: ['curl', BROWN], beard: ['full', BROWN], gear: ['lion', '#C08A3E'], ext: ['mantle', '#C08A3E'], robe: 0.3 },
  odysseus: { skin: '#C48B5D', hair: ['curl', BROWN], beard: ['short', BROWN], gear: ['egg', '#B9A98C'], ext: ['strap', '#1FA9B8'], robe: 0.6 },
  alexander: { skin: '#E3B189', hair: ['bob', '#B98544'], gear: ['band', '#F5F5F0'], ext: ['mantle', '#1D8FA6'], robe: 0.5 },
  achilles: { skin: '#D9A376', hair: ['curl', BLOND], gear: ['band', BRONZE], ext: ['pads', BRONZE], robe: 0.4 },
  khufu: { skin: '#A66B40', hair: ['none'], beard: ['royal', '#2A2320'], gear: ['nemes', '#F3EEE0', '#F3EEE0'], ext: ['collar', GOLD], robe: 0.6 },
  hatshepsut: { skin: '#A8703F', hair: ['bob', INK], gear: ['branch', GOLD], ext: ['collar', GOLD], robe: 0.8, f: 1 },
  cleopatra: { skin: '#B87E4E', hair: ['bob', INK], gear: ['tiara', GOLD], ext: ['collar', GOLD], robe: 0.8, f: 1 },
  ramesses_ii: { skin: '#9C623A', hair: ['none'], gear: ['war', '#2C62B8', GOLD], ext: ['collar', GOLD], robe: 0.5 },
  tutankhamun: { skin: '#AE7444', hair: ['none'], gear: ['nemes', GOLD, '#2B57A8'], ext: ['collar', GOLD], robe: 0.6 },
});
const PLAIN = Object.freeze({ skin: '#E8B98F', hair: ['short', BROWN], robe: 0.4 });

export function lookOf(hero) { return LOOKS[hero && hero.id] || PLAIN; }

/** 머리 반지름 (m, 모델 공간) — 경기 거리에서 머리 모양이 읽히게 실제보다 조금 크다 */
export const HEAD_R = 0.135;

/**
 * 머리 · 어깨 · 옷자락을 입힌다. K = { add(geo, color, bone), hc: 머리 한가운데(Vector3), P(뼈 이름) → 자리, W: 몸집 배율, chestW, kit }
 */
export function dress(L, K) {
  const { add, hc, P, W, chestW, kit } = K, R = HEAD_R;
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  /** 머리에 붙는 도형: 머리 한가운데가 원점. o = { s: 배율, r: 회전 } */
  const head = (g, color, x, y, z, o = {}) => {
    if (o.s) g.scale(o.s[0], o.s[1], o.s[2]);
    if (o.r) { if (o.r[0]) g.rotateX(o.r[0]); if (o.r[2]) g.rotateZ(o.r[2]); if (o.r[1]) g.rotateY(o.r[1]); }
    g.translate(hc.x + x, hc.y + y, hc.z + z);
    add(g, color, 'Head');
  };
  const ball = (r, w = 9, h = 6) => new THREE.SphereGeometry(r, w, h);
  const dome = (r, k = 0.5, w = 9, h = 3) => new THREE.SphereGeometry(r, w, h, 0, Math.PI * 2, 0, Math.PI * k);
  const cyl = (r1, r0, h, n = 10, open = false) => new THREE.CylinderGeometry(r1, r0, h, n, 1, open);
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const cone = (r, h, n = 8) => new THREE.ConeGeometry(r, h, n, 1);
  const spikes = (n, r, y, h, w, color) => { for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; head(cone(w, h, 4), color, Math.sin(a) * r, y, Math.cos(a) * r - 0.006); } };
  const each = (f) => { f(1); f(-1); };

  // ── 머리카락
  const [hs, hc0] = L.hair || ['none'];
  const closed = ['helm', 'corinth', 'nasal', 'war', 'skull'].includes(L.gear && L.gear[0]);   // 머리를 다 덮는 쓰개 밑으로는 머리숱을 줄인다
  const cap = () => (closed ? head(ball(R * 1.02, 8, 5), hc0, 0, 0.004, -0.02) : head(ball(R * 1.07, 9, 6), hc0, 0, 0.026, -0.03));
  // 옆 · 뒷머리: 턱 앞으로 나오면 수염처럼 보인다 — 얼굴 뒤쪽 절반에만 두고, 볼 옆 가닥을 따로 단다
  const side = (k = 1) => {
    head(ball(R * 1.12, 9, 5), hc0, 0, -0.045 * k, -0.078, { s: [1.04, 1.05, 0.74] });
    each((q) => head(box(0.03, 0.15 * k, 0.07), hc0, 0.128 * q, -0.05 * k, -0.005));
  };
  if (hs !== 'none') cap();
  if (hs === 'bob') side();
  else if (hs === 'bun') { head(ball(0.062, 7, 5), hc0, 0, R + 0.055, -0.03); side(0.5); }
  else if (hs === 'bigbun') { head(new THREE.TorusGeometry(0.062, 0.036, 5, 8), hc0, 0, 0.045, -0.165, { r: [0.3, 0, 0] }); side(0.6); }
  else if (hs === 'bouf') { head(ball(R * 0.95, 9, 6), hc0, 0, 0.09, -0.02, { s: [1.05, 0.8, 0.95] }); each((s) => head(ball(0.055, 6, 5), hc0, 0.115 * s, 0.03, -0.02)); }
  else if (hs === 'knot') head(cyl(0.032, 0.042, 0.09, 7), hc0, 0, R + 0.06, -0.02);
  else if (hs === 'pony') { head(ball(0.05, 7, 5), hc0, 0, 0.13, -0.085); head(cone(0.05, 0.26, 7), hc0, 0, 0.0, -0.2, { r: [Math.PI + 0.35, 0, 0] }); }
  else if (hs === 'tail') head(box(0.045, 0.15, 0.045), hc0, 0, -0.09, -0.15);
  else if (hs === 'curl') for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; head(ball(0.058, 5, 4), hc0, Math.sin(a) * 0.108, 0.045 + 0.02 * (i % 2), -0.045 + Math.cos(a) * 0.09); }

  // ── 수염
  const [bs, bc] = L.beard || ['none'];
  if (bs === 'short') head(ball(0.07, 7, 4), bc, 0, -0.092, 0.064, { s: [1.15, 0.75, 0.85] });
  else if (bs === 'stub') head(ball(0.085, 7, 4), bc, 0, -0.066, 0.045, { s: [1.05, 0.8, 0.9] });
  else if (bs === 'full') head(ball(0.092, 7, 5), bc, 0, -0.095, 0.055, { s: [1.12, 0.95, 0.85] });
  else if (bs === 'point') { head(box(0.075, 0.016, 0.025), bc, 0, -0.045, 0.125); head(cone(0.034, 0.12, 6), bc, 0, -0.15, 0.1, { r: [Math.PI - 0.15, 0, 0] }); }
  else if (bs === 'long') { head(ball(0.085, 7, 4), bc, 0, -0.085, 0.058, { s: [1.1, 0.8, 0.85] }); head(cone(0.072, 0.27, 7), bc, 0, -0.215, 0.105, { r: [Math.PI - 0.12, 0, 0], s: [1, 1, 0.55] }); }
  else if (bs === 'must') { each((s) => head(box(0.05, 0.014, 0.02), bc, 0.03 * s, -0.04, 0.128, { r: [0, 0, 0.35 * s] })); head(cone(0.022, 0.06, 5), bc, 0, -0.125, 0.105, { r: [Math.PI, 0, 0] }); }
  else if (bs === 'royal') head(cyl(0.02, 0.026, 0.11, 6), bc, 0, -0.17, 0.105);

  // ── 머리쓰개
  const [gs, g0, g1] = L.gear || ['none'];
  const shell = (k = 1.12, cut = 0.5, y = 0.022, z = -0.012, s = null) => head(dome(R * k, cut), g0, 0, y, z, s ? { s } : {});
  switch (gs) {
    case 'band': head(cyl(R * 1.09, R * 1.09, 0.032, 12, true), g0, 0, 0.05, -0.012, { r: [-0.12, 0, 0] }); break;
    case 'skull': shell(1.13, 0.46, 0.03); head(cyl(R * 1.1, R * 1.12, 0.03, 10, true), g0, 0, 0.03, -0.012); break;
    case 'cap': head(cyl(R * 0.95, R * 1.08, 0.1, 9), g0, 0, 0.1, -0.012); break;
    case 'wings': head(cyl(R * 0.98, R * 1.08, 0.085, 9), g0, 0, 0.092, -0.012); head(box(0.15, 0.09, 0.1), g0, 0, 0.165, -0.055); each((s) => head(box(0.035, 0.13, 0.02), g0, 0.055 * s, 0.215, -0.11, { r: [-0.3, 0, -0.35 * s] })); break;
    case 'board': head(cyl(R * 0.9, R * 1.06, 0.085, 9), g0, 0, 0.09, -0.012); head(box(0.21, 0.022, 0.31), g0, 0, 0.145, 0); head(box(0.215, 0.026, 0.02), g1, 0, 0.145, 0.155); break;
    case 'fold': head(cyl(R * 0.72, R * 1.08, 0.15, 6), g0, 0, 0.12, -0.02, { r: [-0.1, 0, 0] }); each((s) => head(box(0.03, 0.17, 0.014), g0, 0.04 * s, -0.03, -0.155, { r: [0.12, 0, 0] })); break;
    case 'eboshi': head(cone(0.075, 0.2, 7), g0, 0, 0.19, -0.03, { r: [-0.28, 0, 0], s: [0.8, 1, 1.1] }); break;
    case 'ring': head(cyl(0.05, 0.05, 0.05, 8), g0, 0, R + 0.05, -0.02); break;
    case 'crown': head(cyl(R * 1.14, R * 1.08, 0.045, 12, true), g0, 0, 0.075, -0.012); head(cyl(R * 1.0, R * 1.0, 0.02, 12), g0, 0, 0.065, -0.012); spikes(8, R * 1.1, 0.115, 0.06, 0.028, g0); break;
    case 'tiara': head(cyl(R * 1.1, R * 1.09, 0.026, 12, true), g0, 0, 0.062, -0.012, { r: [-0.12, 0, 0] }); head(cone(0.028, 0.08, 4), g0, 0, 0.115, R - 0.01); break;
    case 'branch': head(cyl(R * 1.11, R * 1.09, 0.034, 12, true), g0, 0, 0.066, -0.012); head(box(0.016, 0.17, 0.012), g0, 0, 0.17, R - 0.02); each((s) => { head(box(0.075, 0.014, 0.012), g0, 0.035 * s, 0.165, R - 0.02); head(box(0.014, 0.06, 0.012), g0, 0.068 * s, 0.19, R - 0.02); }); break;
    case 'laurel': each((s) => { for (let i = 0; i < 4; i++) { const a = (0.35 + i * 0.52) * s; head(cone(0.022, 0.075, 4), g0, Math.sin(a) * R * 1.1, 0.066 + 0.006 * i, Math.cos(a) * R * 1.1 - 0.012, { r: [0, a, -0.9 * s] }); } }); break;
    case 'helm': shell(1.17, 0.5, 0.02); head(cyl(R * 1.19, R * 1.21, 0.026, 12, true), g0, 0, 0.018, -0.012); head(cone(0.018, 0.09, 5), g0, 0, 0.21, -0.012); head(ball(0.034, 6, 4), g1, 0, 0.255, -0.012); head(cyl(R * 1.16, R * 1.24, 0.12, 10, true), g0, 0, -0.045, -0.035); break;
    case 'nasal': head(cone(R * 1.16, 0.2, 9), g0, 0, 0.13, -0.012); head(cyl(R * 1.17, R * 1.17, 0.03, 10, true), g0, 0, 0.028, -0.012); head(box(0.024, 0.1, 0.02), g0, 0, 0.0, 0.142); break;
    case 'corinth': shell(1.17, 0.52, 0.02); head(cyl(R * 1.17, R * 1.2, 0.17, 10, true), g0, 0, -0.06, -0.03); each((s) => head(box(0.045, 0.14, 0.05), g0, 0.085 * s, -0.062, 0.1)); head(box(0.022, 0.09, 0.02), g0, 0, -0.0, 0.142);
      head(new THREE.CylinderGeometry(0.2, 0.2, 0.04, 10, 1, false, 0, Math.PI), g1, 0, 0.045, -0.02, { r: [0, 0, Math.PI / 2] }); break;
    case 'war': shell(1.16, 0.45, 0.025); head(ball(R * 1.12, 9, 6), g0, 0, 0.13, -0.05, { s: [0.95, 1.05, 1.1] }); head(cyl(R * 1.18, R * 1.14, 0.03, 12, true), g1, 0, 0.04, -0.012); head(cone(0.02, 0.07, 4), g1, 0, 0.09, R + 0.012); break;
    case 'nemes': shell(1.15, 0.5, 0.02); head(cyl(R * 1.18, R * 1.16, 0.03, 12, true), GOLD, 0, 0.045, -0.012); head(cone(0.02, 0.06, 4), GOLD, 0, 0.09, R + 0.008);
      each((s) => { head(box(0.06, 0.24, 0.1), g0, 0.135 * s, -0.09, 0.0, { r: [0, 0, 0.18 * s] }); head(box(0.062, 0.03, 0.104), g1, 0.142 * s, -0.12, 0.0, { r: [0, 0, 0.18 * s] }); head(box(0.062, 0.03, 0.104), g1, 0.152 * s, -0.18, 0.0, { r: [0, 0, 0.18 * s] }); });
      head(box(0.2, 0.2, 0.05), g0, 0, -0.08, -0.13); break;
    case 'bicorne': head(cyl(0.21, 0.2, 0.05, 10), g0, 0, 0.085, -0.01, { s: [1, 1, 0.62] }); head(new THREE.CylinderGeometry(0.205, 0.205, 0.05, 12, 1, false, -Math.PI / 2, Math.PI), g0, 0, 0.09, 0.02, { r: [-Math.PI / 2, 0, 0], s: [1, 1, 0.75] }); head(box(0.045, 0.06, 0.012), g1, 0.06, 0.15, 0.052); break;
    case 'bicorne2': head(cyl(0.2, 0.19, 0.05, 10), g0, 0, 0.085, -0.01, { s: [0.62, 1, 1] }); head(new THREE.CylinderGeometry(0.2, 0.2, 0.06, 12, 1, false, -Math.PI / 2, Math.PI), g0, 0, 0.09, -0.01, { r: [-Math.PI / 2, Math.PI / 2, 0], s: [1, 1, 0.75] }); head(box(0.075, 0.05, 0.05), g1, 0, 0.15, 0.06); break;
    case 'plume': head(cyl(0.21, 0.205, 0.022, 12), g0, 0, 0.082, -0.012, { r: [0, 0, 0.14] }); head(cyl(0.095, 0.12, 0.1, 9), g0, 0, 0.13, -0.012); head(cone(0.035, 0.26, 5), g1, -0.13, 0.17, -0.07, { r: [-1.0, 0, 0.5] }); break;
    case 'peak': head(cone(0.145, 0.2, 6), g0, 0, 0.12, 0.0, { r: [0.35, 0, 0], s: [0.95, 0.85, 1.25] }); head(cone(0.022, 0.22, 4), g1, 0.1, 0.17, -0.07, { r: [-0.7, 0, -0.25] }); break;
    case 'beret': head(cyl(0.15, 0.115, 0.05, 11), g0, 0.02, 0.105, -0.02, { r: [-0.1, 0, -0.16] }); head(cyl(0.05, 0.15, 0.035, 11), g0, 0.025, 0.146, -0.02, { r: [-0.1, 0, -0.16] }); break;
    case 'egg': head(dome(R * 1.13, 0.5), g0, 0, 0.035, -0.012, { s: [1, 1.35, 1] }); break;
    case 'wolf': case 'lion': {
      const big = gs === 'lion';
      head(ball(R * (big ? 1.3 : 1.18), 9, 7), g0, 0, 0.035, -0.055, { s: [1.05, 1.05, 1] });
      head(box(0.13, 0.055, 0.14), g0, 0, 0.13, 0.075, { r: [0.12, 0, 0] });                       // 짐승의 주둥이가 이마 위로
      each((s) => head(big ? ball(0.034, 6, 4) : cone(0.036, 0.09, 4), g0, 0.095 * s, 0.17, -0.02));
      break;
    }
    default: break;
  }

  // ── 어깨 · 가슴
  const [es, e0] = L.ext || ['none'];
  const at = (g, color, x, y, z, bone) => { g.translate(x, y, z); add(g, color, bone); };
  const pad = (S, r, color) => { const p = P(S + 'Arm'); const g = dome(r, 0.55, 8, 3); g.scale(1.05, 0.9, 1.1); at(g, color, p.x * 0.94, p.y + 0.012, p.z + 0.03, S + 'Shoulder'); };
  switch (es) {
    case 'pads': pad('Left', 0.095 * W, e0); pad('Right', 0.095 * W, e0); break;
    case 'pad1': pad('Left', 0.115 * W, e0); add(strap(chestW, W, 1), LEATHER, 'Spine01'); break;
    case 'plates': each((s) => { const g = box(0.05, 0.17, 0.17); g.rotateZ(0.35 * s); at(g, e0, s * (chestW / 2 + 0.075), 1.4, 0, (s > 0 ? 'Left' : 'Right') + 'Shoulder'); }); break;
    case 'epaul': each((s) => at(box(0.12, 0.03, 0.12), e0, s * (chestW / 2 + 0.01), 1.485, 0, (s > 0 ? 'Left' : 'Right') + 'Shoulder')); break;
    case 'mantle': { const g = cyl(0.08 * W, chestW * 0.74, 0.1, 11, true); g.scale(1, 1, 0.66); at(g, e0, 0, 1.472, 0.0, 'Spine'); break; }
    case 'ruff': { const g = cyl(0.155, 0.12, 0.035, 12); at(g, e0, 0, 1.535, 0.01, 'neck'); break; }
    case 'collar': { const g = cyl(0.08, 0.17 * W, 0.06, 12, true); g.scale(1, 1, 0.75); at(g, e0, 0, 1.468, 0.01, 'Spine'); break; }
    case 'strap': add(strap(chestW, W, 1), e0, 'Spine01'); break;
    default: break;
  }

  // ── 옷자락: 주색이 엉덩이까지 내려와 멀리서도 팀 색 덩어리가 커진다. 허리띠는 강조색
  const robe = L.robe || 0;
  const wY = 1.135, len = 0.07 + 0.2 * robe, wr = (L.f ? 0.152 : 0.16) * W;
  { const g = cyl(wr * 1.02, wr * (1.12 + 0.3 * robe), len, 11, true); g.scale(1, 1, 0.68); at(g, kit.primary, 0, wY - len / 2, 0.004, 'Hips'); }
  { const g = cyl(wr * 1.07, wr * 1.07, 0.05, 11, true); g.scale(1, 1, 0.75); at(g, kit.accent, 0, wY + 0.005, 0.004, 'Hips'); }
}

/** 가슴을 비스듬히 두르는 띠 (앞 · 뒤 두 장) */
function strap(chestW, W, side) {
  const g = new THREE.TorusGeometry(chestW * 0.56, 0.026, 3, 12);
  g.scale(1, 1, 1.4);
  g.rotateX(Math.PI / 2);
  g.scale(1, 1, 0.68);
  g.rotateZ(0.75 * side);
  g.translate(0, 1.33, 0.012);
  return g;
}
