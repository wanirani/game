// src/gfx/fx/summons.js — 소환물 (ARCHITECTURE 12.4 · 13.5절). 담당 gfx-fx.
//# allFunctionsCalledOnLoad
// props/<summonId>.glb 가 있으면 그것을, 없으면 13.5절 표의 도형 대역을 쓴다. 대역도 같은 크기 · 같은 원점(바닥 가운데, 앞 = +Z).
// 색은 그 필살기의 fx.color(c1) · fx.color2(c2), 빛나는 부분은 HDR(색 × 2.2, 톤매핑 끔).
// 등장 · 행동 · 퇴장(summon 사건의 appear · act · leave)은 SUMMON_MOTION 표의 시간 곡선으로 — 개체(ents.js)가 그 모습에 얹는다.
// 대역의 모양은 SUMMON_SHAPES 표만 고치면 된다 (고품질 다듬기는 GLB 를 넣으면 자동으로 바뀐다).

import * as THREE from '../three.js';
import { loadGLB } from '../gltf.js';
import { col } from './elements.js';
import { harness, rigSummon, HORSE_COAT } from './summonrig.js';
import { skinTemplate, cloneSkin } from './summonskin.js';
import { RIDE_POINT } from '../ride.js';
import { fitMap } from '../chars/lite.js';
import { whiteMap } from './walls.js';

const GLOW_K = 2.2;
const _c = new THREE.Color();

// ── 도형 조각 ─────────────────────────────────────────────────────────────────
// 조각 하나 = [모양, 크기, 자리, 돌림, 칠] — 칠: 'c1' 몸 색 · 'c2' 둘째 색 · 'glow' c1 발광 · 'glow2' c2 발광 · 'dark' 어두운 몸 · 'ghost' 반투명 c1
// 모양: box [w,h,l] · cyl [rTop,rBot,h] · cone [r,h] · sphere [r] · ico [r] · torus [R,r] · half [r,l] (눕힌 반원통) · tri [w,l] (삼각 판)

const SHAPES = Object.freeze({
  oar_sword: [
    ['box', [0.9, 0.25, 9], [0, 0.6, 0.6], null, 'c1'],
    ['box', [1.0, 0.08, 8.6], [0, 0.6, 0.6], null, 'glow'],
    ['sphere', [0.45], [0, 0.6, -4.2], null, 'c2'],
  ],
  dragon_blade: [
    ['cyl', [0.1, 0.1, 5.5], [0, 0.15, -1.2], [Math.PI / 2, 0, 0], 'dark'],
    ['box', [2.5, 0.12, 1.1], [0, 0.2, 2.4], null, 'glow'],
    ['torus', [1.1, 0.1], [0, 0.2, 2.9], [Math.PI / 2, 0, 0], 'c1'],
  ],
  grand_cannon: [
    ['cyl', [0.45, 0.6, 3.2], [0, 1.05, 0.4], [Math.PI / 2, 0, 0], 'dark'],
    ['cyl', [0.75, 0.75, 0.25], [-0.9, 0.75, -0.3], [0, 0, Math.PI / 2], 'c2'],
    ['cyl', [0.75, 0.75, 0.25], [0.9, 0.75, -0.3], [0, 0, Math.PI / 2], 'c2'],
    ['cyl', [0.42, 0.42, 0.1], [0, 1.05, 2.02], [Math.PI / 2, 0, 0], 'glow'],
  ],
  sword_in_stone: [
    ['ico', [1.2], [0, 0.8, 0], null, 'dark'],
    ['box', [0.16, 3, 0.06], [0, 2.4, 0], null, 'glow'],
    ['box', [0.9, 0.12, 0.12], [0, 3.2, 0], null, 'c2'],
  ],
  legion_eagle: [
    ['cyl', [0.06, 0.06, 4.5], [0, 2.25, 0], null, 'c2'],
    ['box', [1.4, 0.5, 0.05], [-0.7, 4.4, 0], [0, 0, 0.3], 'glow'],
    ['box', [1.4, 0.5, 0.05], [0.7, 4.4, 0], [0, 0, -0.3], 'glow'],
    ['box', [1.0, 0.8, 0.04], [0, 3.3, 0.06], null, 'c1'],
  ],
  gordian_knot: [
    ['torus', [0.8, 0.22], [0, 1.1, 0], [0, 0, 0], 'c1'],
    ['torus', [0.8, 0.22], [0, 1.1, 0], [Math.PI / 2, 0, 0], 'c2'],
    ['torus', [0.8, 0.22], [0, 1.1, 0], [0, Math.PI / 2, Math.PI / 4], 'glow'],
  ],
  ramesses_colossus: [
    ['box', [3.5, 3, 3], [0, 1.5, 0], null, 'c1'],
    ['box', [2.2, 3.4, 1.6], [0, 4.7, -0.5], null, 'c1'],
    ['box', [1.1, 1.3, 1.1], [0, 7.1, -0.4], null, 'c2'],
    ['box', [3.5, 7.5, 0.3], [0, 3.75, -1.6], null, 'dark'],
    ['box', [1.2, 0.2, 0.05], [0, 7.2, 0.17], null, 'glow'],
  ],
  great_wall: [
    ['box', [7, 3.2, 1.4], [0, 1.6, 0], null, 'c1'],
    ['box', [7, 0.4, 0.3], [0, 3.4, 0.55], null, 'c2'],
    ['box', [1.6, 4.6, 1.6], [2.9, 2.3, 0], null, 'c1'],
    ['cone', [0.35, 0.6], [2.9, 4.9, 0], null, 'glow'],
  ],
  great_pyramid: [
    ['cone4', [4.6, 4.2], [0, 2.1, 0], [0, Math.PI / 4, 0], 'ghost'],
    ['cone4', [0.6, 0.55], [0, 3.92, 0], [0, Math.PI / 4, 0], 'glow'],
  ],
  trojan_horse: [
    ['cyl', [0.8, 0.8, 2.6], [0, 2.2, 0], [Math.PI / 2, 0, 0], 'c1'],
    ['box', [0.6, 1.4, 0.7], [0, 3.1, 1.3], [-0.4, 0, 0], 'c1'],
    ['box', [0.6, 0.6, 1.1], [0, 3.8, 1.7], null, 'c2'],
    ['cyl', [0.12, 0.12, 1.3], [-0.5, 0.95, 1], null, 'dark'],
    ['cyl', [0.12, 0.12, 1.3], [0.5, 0.95, 1], null, 'dark'],
    ['cyl', [0.12, 0.12, 1.3], [-0.5, 0.95, -1], null, 'dark'],
    ['cyl', [0.12, 0.12, 1.3], [0.5, 0.95, -1], null, 'dark'],
    ['box', [1.6, 0.12, 3.6], [0, 0.25, 0], null, 'glow'],
  ],
  war_horse: [
    ['box', [0.7, 0.8, 2.5], [0, 1.5, 0], null, 'c1'],
    ['box', [0.45, 0.9, 0.5], [0, 2.1, 1.25], [-0.5, 0, 0], 'c1'],
    ['box', [0.4, 0.4, 0.8], [0, 2.55, 1.6], null, 'c2'],
    ['cyl', [0.09, 0.09, 1.1], [-0.25, 0.55, 0.9], null, 'dark'],
    ['cyl', [0.09, 0.09, 1.1], [0.25, 0.55, 0.9], null, 'dark'],
    ['cyl', [0.09, 0.09, 1.1], [-0.25, 0.55, -0.9], null, 'dark'],
    ['cyl', [0.09, 0.09, 1.1], [0.25, 0.55, -0.9], null, 'dark'],
    ['box', [0.08, 0.5, 1.2], [0, 2.0, 0.3], null, 'glow'],
  ],
  war_chariot: [
    ['half', [0.75, 1.2], [0, 0.75, -0.6], [0, Math.PI / 2, 0], 'c1'],
    ['cyl', [0.55, 0.55, 0.12], [-0.85, 0.55, -0.6], [0, 0, Math.PI / 2], 'c2'],
    ['cyl', [0.55, 0.55, 0.12], [0.85, 0.55, -0.6], [0, 0, Math.PI / 2], 'c2'],
    ['box', [0.12, 0.12, 2.2], [0, 0.7, 0.8], null, 'dark'],
    ['box', [0.5, 1.2, 1.4], [-0.45, 1.0, 1.6], null, 'ghost'],
    ['box', [0.5, 1.2, 1.4], [0.45, 1.0, 1.6], null, 'ghost'],
  ],
  ornithopter: [
    ['tri', [5, 2.0], [-1.3, 1.6, 0], [0, 0, 0.15], 'ghost'],
    ['tri', [5, 2.0], [1.3, 1.6, 0], [0, Math.PI, -0.15], 'ghost'],
    ['box', [0.18, 0.18, 2.8], [0, 1.6, 0], null, 'c2'],
    ['sphere', [0.25], [0, 1.6, 1.4], null, 'glow'],
  ],
});
const SHAPE_DEFAULT = [['ico', [1.0], [0, 1.0, 0], null, 'c1'], ['sphere', [0.35], [0, 2.1, 0], null, 'glow']];

/** 등장 · 행동 · 퇴장의 시간(초)과 모양. 행동은 앞(+Z)으로 내지르며 커졌다 돌아온다 */
export const SUMMON_MOTION = Object.freeze({
  appear: { sec: 0.45, rise: 1.2, overshoot: 1.12 },
  act: { sec: 0.5, lunge: 1.4, pulse: 0.15 },
  leave: { sec: 0.4, sink: 1.0 },
});

export const SUMMON_IDS = Object.freeze(Object.keys(SHAPES));

const GEOS = new Map();
function geo(kind, a) {
  const key = kind + ':' + a.join(',');
  let g = GEOS.get(key);
  if (g) return g;
  switch (kind) {
    case 'box': g = new THREE.BoxGeometry(a[0], a[1], a[2]); break;
    case 'cyl': g = new THREE.CylinderGeometry(a[0], a[1], a[2], 14); break;
    case 'cone': g = new THREE.ConeGeometry(a[0], a[1], 12); break;
    case 'cone4': g = new THREE.ConeGeometry(a[0], a[1], 4); break;
    case 'sphere': g = new THREE.SphereGeometry(a[0], 14, 10); break;
    case 'ico': g = new THREE.IcosahedronGeometry(a[0], 0); break;
    case 'torus': g = new THREE.TorusGeometry(a[0], a[1], 8, 20); break;
    case 'half': g = new THREE.CylinderGeometry(a[0], a[0], a[1], 14, 1, false, -Math.PI / 2, Math.PI).rotateX(Math.PI / 2); break;
    case 'tri': {
      g = new THREE.BufferGeometry();
      const w = a[0] / 2, l = a[1];
      g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, l * 0.5, w, 0, -l * 0.5, 0, 0, -l * 0.5], 3));
      g.computeVertexNormals();
      break;
    }
    default: g = new THREE.BoxGeometry(1, 1, 1);
  }
  GEOS.set(key, g);
  return g;
}

function paint(kind, c1, c2, mats) {
  let m;
  switch (kind) {
    case 'glow': case 'glow2':
      _c.copy(col(kind === 'glow' ? c1 : c2)).multiplyScalar(GLOW_K);
      m = new THREE.MeshBasicMaterial({ color: _c.clone(), toneMapped: false });
      break;
    case 'ghost':
      m = new THREE.MeshBasicMaterial({ color: col(c1).clone(), transparent: true, opacity: 0.45, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true });
      break;
    case 'dark':
      m = new THREE.MeshLambertMaterial({ map: whiteMap(), color: col(c1).clone().multiplyScalar(0.35) });
      break;
    case 'c2': m = new THREE.MeshLambertMaterial({ map: whiteMap(), color: col(c2).clone() }); break;
    default: m = new THREE.MeshLambertMaterial({ map: whiteMap(), color: col(c1).clone() });
  }
  m.transparent = true;                   // ents.js 의 _occlusion 이 셰이더를 새로 짜지 않게
  mats.push(m);
  return m;
}

/**
 * 소환물 하나의 모습 → { obj: THREE.Group, mats: Material[], fromGlb: bool }.
 * templates: Map(summonId → THREE.Object3D | null) — load 에서 받아 둔 GLB 원본.
 */
export function buildSummon(summonId, c1, c2, templates, { team, specialId } = {}) {
  const obj = new THREE.Group();
  obj.name = 'summon-' + (summonId || 'unknown');
  const mats = [];
  const tpl = templates && templates.get(summonId);
  if (tpl) {
    // 노드 이름이 있는 모델은 색(팀 · 말 털)과 움직임을 얻는다 (summonrig.js). 재질은 이 개체만의 것 — 비치기 · 치우기가 듣는다
    // 받을 때 엮어 둔 모델은 재질마다 한 번에 그린다 (summonskin.js)
    const sk = tpl.userData.skin ? cloneSkin(tpl.userData.skin) : null;
    const rig = rigSummon(summonId, sk ? sk.root : tpl.clone(true), { glow: c1, team, coat: HORSE_COAT[specialId], oneHand: RIDE_POINT.has(specialId) });
    if (sk) rig.free = sk.free;
    obj.add(rig.root);
    return { obj, mats: rig.mats, rig, fromGlb: true };
  }
  for (const [kind, size, pos, rot, pt] of SHAPES[summonId] || SHAPE_DEFAULT) {
    const mesh = new THREE.Mesh(geo(kind, size), paint(pt, c1, c2, mats));
    mesh.position.set(pos[0], pos[1], pos[2]);
    if (rot) mesh.rotation.set(rot[0], rot[1], rot[2]);
    obj.add(mesh);
  }
  return { obj, mats, fromGlb: false };
}

/** 소환물 그림의 긴 변 px: 높은 화질만 원래의 1024, 그 밑은 512 (GLB 안의 그림은 gltf.js 의 fitImage 를 지나지 않는다) */
export function* fitSummons(templates, textureMaxSize) {
  const seen = new Set();
  for (const g of templates.values()) if (g) g.traverse((o) => { const t = o.isMesh && o.material && o.material.map; if (t) seen.add(t); });
  for (const t of seen) { fitMap(t, textureMaxSize >= 2048 ? 0 : 512); yield t; }          // 한 걸음에 한 장
}

/** 전차를 끄는 두 필: 그려진 군마를 그대로 맨다 (summonrig.js harness). 전차 GLB 안의 무늬 없는 말은 군마를 받지 못했을 때만 남는다 */
const PULLED_BY = Object.freeze({ war_chariot: 'war_horse' });

/** 소환물 GLB 원본들을 받아 둔다 (없으면 null — 대역을 쓴다) */
export async function loadSummonTemplates(ids) {
  const out = new Map();
  await Promise.all((ids || []).map(async (id) => {
    let g = null;
    try { g = await loadGLB('props/' + id + '.glb'); } catch { g = null; }
    if (g && g.scene && PULLED_BY[id] && !g.scene.userData.skin) {
      try { const h = await loadGLB('props/' + PULLED_BY[id] + '.glb'); if (h && h.scene) harness(g.scene, h.scene); } catch { /* 전차 안의 말로 달린다 */ }
    }
    if (g && g.scene) { try { skinTemplate(id, g.scene); } catch { /* 엮지 못하면 조각마다 그린다 */ } }
    out.set(id, g && g.scene ? g.scene : null);
  }));
  return out;
}

/**
 * 등장 · 행동 · 퇴장의 지금 모양 → out { s 크기 배율, y 높이 더함, fwd 앞으로 더함, glow 발광 배율 }.
 * stage = 'appear' | 'act' | 'fire' | 'leave' | null, t = 그 단계에 들어선 뒤 지난 초. act = 소환물마다의 { lunge, pulse } (summonrig.js SUMMON_ACT)
 */
export function summonPose(stage, t, out, act = null) {
  out.s = 1; out.y = 0; out.fwd = 0; out.glow = 1;
  if (stage === 'appear') {
    const M = SUMMON_MOTION.appear, u = Math.min(1, t / M.sec);
    const e = 1 - Math.pow(1 - u, 3);
    out.s = u < 0.75 ? e * M.overshoot : M.overshoot + (1 - M.overshoot) * ((u - 0.75) / 0.25);
    out.y = -M.rise * (1 - e);
    out.glow = 1 + (1 - u);
  } else if (stage === 'act') {
    const M = SUMMON_MOTION.act, u = Math.min(1, t / M.sec);
    const hump = Math.sin(Math.PI * Math.min(1, u * 1.6));
    out.fwd = (act ? act.lunge : M.lunge) * hump;
    out.s = 1 + (act ? act.pulse : M.pulse) * hump;
    out.glow = 1 + hump;
  } else if (stage === 'leave') {
    const M = SUMMON_MOTION.leave, u = Math.min(1, t / M.sec);
    out.s = Math.max(0.001, 1 - u * u);
    out.y = -M.sink * u;
    out.glow = 1 + u;
  }
  return out;
}
