// src/gfx/stage/shapes.js — GLB 가 없을 때의 도형 대역 (ARCHITECTURE 13.5절의 "없을 때"). 담당 gfx-stage.
//# allFunctionsCalledOnLoad
// 도형은 모두 단위 상자(x · z −0.5…0.5, y 0…1, 원점 = 바닥 가운데, 앞 = +Z) 안에 만들고, 놓을 때 항목의 size 로 늘린다.
// 한 도형은 꼭짓점 색을 가진 몸통 한 덩어리 + (있으면) 빛나는 부분 한 덩어리 — InstancedMesh 둘이면 그린다.

import * as THREE from '../three.js';
import { BufferGeometryUtils } from '../three.js';
import { shadeHex, mixHex } from './util.js';

// ── 부품 ─────────────────────────────────────────────────────────────────────

function paint(geo, hex) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  if (g !== geo) geo.dispose();
  const c = new THREE.Color(hex);
  const n = g.attributes.position.count;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'color') g.deleteAttribute(k);
  return g;
}

const box = (w, h, d, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y + h / 2, z);
const cyl = (rt, rb, h, x = 0, y = 0, z = 0, seg = 8) => new THREE.CylinderGeometry(rt, rb, h, seg).translate(x, y + h / 2, z);
const cone = (r, h, y = 0, seg = 8) => new THREE.ConeGeometry(r, h, seg).translate(0, y + h / 2, 0);
const ball = (r, x = 0, y = 0, z = 0, detail = 0) => new THREE.IcosahedronGeometry(r, detail).translate(x, y, z);

function merge(parts) {
  if (!parts.length) return null;
  const g = BufferGeometryUtils.mergeGeometries(parts, false);
  for (const p of parts) p.dispose();
  g.computeBoundingBox();
  g.computeBoundingSphere();
  return g;
}

// ── 도형 표: (팔레트) → { body: [geo...], glow: [geo...] } ─────────────────────
// 팔레트 p = { base, dark, light, leaf, accent, glow }

const SHAPES = {
  box: (p) => ({ body: [paint(box(1, 1, 1), p.base)] }),
  wall: (p) => ({ body: [paint(box(1, 0.85, 0.7), p.base), paint(box(1.04, 0.15, 1, 0, 0.85), p.dark)] }),
  tree: (p) => ({ body: [paint(cyl(0.06, 0.09, 0.35), p.dark), paint(cone(0.5, 0.8, 0.2), p.leaf)] }),
  roundTree: (p) => ({ body: [paint(cyl(0.06, 0.09, 0.45), p.dark), paint(ball(0.42, 0, 0.6, 0, 1).scale(1, 0.85, 1), p.leaf)] }),
  bush: (p) => ({ body: [paint(ball(0.5, 0, 0.5, 0, 1), p.leaf)] }),
  palm: (p) => ({ body: [paint(cyl(0.035, 0.06, 0.85, 0.05), p.dark), paint(cone(0.5, 0.18, 0.78, 7), p.leaf)] }),
  rock: (p) => ({ body: [paint(ball(0.5, 0, 0.45, 0, 0).scale(1, 0.9, 1), p.dark)] }),
  mountain: (p) => ({ body: [paint(cone(0.5, 1, 0, 7), p.base), paint(cone(0.17, 0.3, 0.7, 7), p.light)] }),
  pyramid: (p) => ({ body: [paint(cone(0.71, 1, 0, 4).rotateY(Math.PI / 4), p.light)] }),
  dune: (p) => ({ body: [paint(ball(0.5, 0, 0, 0, 2).scale(1, 2, 1), p.base)] }),
  crater: (p) => ({ body: [paint(new THREE.TorusGeometry(0.42, 0.08, 4, 16).rotateX(Math.PI / 2).scale(1, 2, 1).translate(0, 0.1, 0), p.light)] }),
  pool: (p) => ({ body: [paint(cyl(0.5, 0.5, 0.15, 0, 0, 0, 12), p.dark)], glow: [paint(cyl(0.42, 0.42, 0.04, 0, 0.15, 0, 12), p.lava)] }),
  dome: (p) => ({ body: [paint(new THREE.SphereGeometry(0.5, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 2, 1), p.light)] }),
  house: (p) => ({ body: [paint(box(0.86, 0.6, 0.86), p.light), paint(cone(0.68, 0.4, 0.6, 4).rotateY(Math.PI / 4), p.dark)] }),
  tower: (p) => ({ body: [paint(cyl(0.22, 0.32, 0.82), p.light), paint(box(0.5, 0.12, 0.5, 0, 0.82), p.dark)], glow: [paint(box(0.3, 0.06, 0.3, 0, 0.94), p.glow)] }),
  obelisk: (p) => ({ body: [paint(cyl(0.25, 0.4, 0.88, 0, 0, 0, 4).rotateY(Math.PI / 4), p.light), paint(cone(0.36, 0.12, 0.88, 4).rotateY(Math.PI / 4), p.accent)] }),
  lantern: (p) => ({ body: [paint(cyl(0.15, 0.22, 0.65), p.dark), paint(box(0.7, 0.1, 0.7, 0, 0.88), p.dark)], glow: [paint(box(0.5, 0.22, 0.5, 0, 0.65), p.glow)] }),
  banner: (p) => ({ body: [paint(cyl(0.04, 0.04, 1, -0.45), p.dark), paint(box(0.8, 0.55, 0.05, 0, 0.4), p.accent)] }),
  drum: (p) => ({ body: [paint(cyl(0.4, 0.4, 0.5, 0, 0.3, 0, 10).rotateX(Math.PI / 2).translate(0, 0.25, 0.25), p.accent), paint(box(0.9, 0.3, 0.3), p.dark)] }),
  pots: (p) => ({ body: [paint(ball(0.22, -0.25, 0.25, 0, 1), p.dark), paint(ball(0.18, 0.2, 0.2, 0.1, 1), p.dark), paint(ball(0.26, 0.05, 0.3, -0.2, 1), p.dark)] }),
  parasol: (p) => ({ body: [paint(cyl(0.03, 0.03, 0.8), p.dark), paint(cone(0.5, 0.25, 0.75, 8), p.accent)] }),
  boat: (p) => ({ body: [paint(cyl(0.5, 0.35, 0.4, 0, 0, 0, 6).scale(1, 1, 0.45), p.light), paint(cyl(0.02, 0.02, 1, 0.05), p.dark)] }),
  sphere: (p) => ({ body: [paint(ball(0.5, 0, 0.5, 0, 2), p.light)] }),
  earth: () => ({ body: [paint(ball(0.5, 0, 0, 0, 2), '#3F7FD6')] }),
  stand: (p) => ({ body: [0, 1, 2, 3].map((k) => paint(box(1, 0.17 + k * 0.07, 0.25, 0, 0, 0.33 - k * 0.2), k % 2 ? p.dark : p.base)).concat([paint(box(1, 1, 0.08, 0, 0, -0.46), p.dark)]) }),
  floodlight: (p) => ({ body: [paint(cyl(0.06, 0.1, 0.88), p.dark), paint(box(0.95, 0.16, 0.2, 0, 0.84), p.dark)], glow: [paint(box(0.85, 0.12, 0.05, 0, 0.86, 0.11), p.glow)] }),
  scoreboard: (p) => ({ body: [paint(box(0.12, 0.38, 0.3), p.dark), paint(box(1, 0.5, 0.3, 0, 0.376), p.dark)] }),   // 화면 가운데 y 0.626 · 앞면 z 0.15 (scoreboard.glb 의 meta 와 같게)
  dugout: (p) => ({ body: [paint(box(1, 0.1, 1), p.dark), paint(box(1, 1, 0.12, 0, 0, -0.44), p.base), paint(box(1, 0.1, 1, 0, 0.9), p.light)] }),
  fence: (p) => ({ body: [paint(box(1, 1, 0.16, 0, 0, 0.21), p.light)] }),
  cornerflag: (p) => ({ body: [paint(cyl(0.12, 0.12, 1, -0.37), p.light), paint(box(0.55, 0.3, 0.05, -0.08, 0.7), p.accent)] }),
  trophy: () => ({ body: [paint(cone(0.4, 0.6), '#E8B730'), paint(ball(0.3, 0, 0.75, 0, 1), '#F4CC4A')] }),
  // 13.5절 표의 "도형 대역으로 남는 것"
  marketStall: (p) => ({ body: [paint(box(0.9, 0.45, 0.8), p.light), paint(cone(0.75, 0.4, 0.55, 4).rotateY(Math.PI / 4), p.accent)].concat([-0.42, 0.42].map((x) => paint(cyl(0.03, 0.03, 0.6, x, 0, 0.38), p.dark))) }),
  strawBale: (p) => ({ body: [paint(cyl(0.5, 0.5, 1, 0, 0, 0, 10).rotateZ(Math.PI / 2).translate(0.5, 0.5, 0), mixHex(p.light, '#E2C26A', 0.6))] }),
  netRack: (p) => ({ body: [paint(cyl(0.03, 0.03, 1, -0.45), p.dark), paint(cyl(0.03, 0.03, 1, 0.45), p.dark), paint(box(0.9, 0.04, 0.04, 0, 0.95), p.dark), paint(box(0.85, 0.75, 0.02, 0, 0.15), shadeHex(p.light, 0.8))] }),
  solarPanel: (p) => ({ body: [paint(cyl(0.04, 0.04, 0.5), p.dark), paint(box(1, 0.05, 0.7).rotateX(-0.5).translate(0, 0.5, 0), '#22335E')] }),
  snowBank: () => ({ body: [paint(new THREE.SphereGeometry(0.5, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 2, 1), '#F2F8FF')] }),
  sled: (p) => ({ body: [paint(box(0.8, 0.25, 1, 0, 0.25), p.accent), paint(box(0.06, 0.1, 1.1, -0.35), p.dark), paint(box(0.06, 0.1, 1.1, 0.35), p.dark)] }),
  emberRock: (p) => ({ body: [paint(ball(0.45, 0, 0.45, 0, 0), p.dark)], glow: [paint(ball(0.3, 0.05, 0.5, 0.2, 0), p.glow)] }),
  chainBridge: (p) => ({ body: [paint(box(1, 0.06, 0.4, 0, 0.3), p.dark)].concat([-0.18, 0.18].map((z) => paint(cyl(0.015, 0.015, 1, 0, 0, z).rotateZ(Math.PI / 2).translate(0, 0.65, 0), p.light))) }),
  stoneStair: (p) => ({ body: [0, 1, 2].map((k) => paint(box(1 - k * 0.2, 0.33, 1 - k * 0.3, 0, k * 0.33, -k * 0.15), shadeHex(p.light, 1 - k * 0.08))) }),
  clothAwning: (p) => ({ body: [[-0.45, -0.45], [0.45, -0.45], [-0.45, 0.45], [0.45, 0.45]].map(([x, z]) => paint(cyl(0.025, 0.025, 0.9, x, 0, z), p.dark)).concat([paint(new THREE.PlaneGeometry(1, 1, 4, 4).rotateX(-Math.PI / 2).translate(0, 0.85, 0), p.accent)]) }),
  windFlag: (p) => ({ body: [paint(cyl(0.02, 0.03, 1, -0.4), p.dark), paint(box(0.8, 0.22, 0.02, 0.02, 0.75), p.accent)] }),
};

/** 디자인 이름 · GLB id → 도형 이름과 (목록이 없을 때의) 크기 */
const RULES = [
  [/^market_stall$/, 'marketStall', [4, 3, 3]], [/^straw_bale$/, 'strawBale', [1.4, 1, 1]], [/^net_rack$/, 'netRack', [3, 2, 0.3]],
  [/^solar_panel$/, 'solarPanel', [3, 2, 2]], [/^snow_bank$/, 'snowBank', [4, 1.2, 3]], [/^sled$/, 'sled', [1, 0.6, 1.8]],
  [/^ember_rock$/, 'emberRock', [2, 1.6, 2]], [/^chain_bridge$/, 'chainBridge', [8, 2, 2]], [/^stone_stair$/, 'stoneStair', [5, 1.2, 3]],
  [/^cloth_awning$/, 'clothAwning', [4, 2.6, 4]], [/^wind_flag$/, 'windFlag', [1.2, 5, 0.3]], [/^sea_plane$/, null, null],
  [/^stand/, 'stand', [12, 7.2, 4.46]], [/floodlight|light_pylon/, 'floodlight', [3.6, 14, 2.3]], [/scoreboard/, 'scoreboard', [9.5, 10.2, 2]],
  [/dugout|bench/, 'dugout', [5.2, 2.2, 1.8]], [/^fence$/, 'fence', [4, 1, 0.62]], [/cornerflag/, 'cornerflag', [0.66, 1.6, 0.17]],
  [/trophy/, 'trophy', [0.64, 0.92, 0.35]], [/earth/, 'earth', [12, 12, 12]],
  [/lava_pool|lava_river/, 'pool', [7.6, 0.8, 6]], [/vent/, 'pool', [3, 0.2, 3]], [/crater/, 'crater', [8.5, 0.8, 8.5]],
  [/pyramid/, 'pyramid', [50, 24, 45]], [/dune/, 'dune', [60, 8, 30]], [/hill|mountain|ridge|cone|island|crater_wall/, 'mountain', [50, 20, 15]],
  [/palm|pine_tree/, 'palm', [5.5, 7, 5.5]], [/deadtree|tree_autumn|big_tree|tree_b|pine_old|palace_pine/, 'roundTree', [6, 6.5, 4.5]],
  [/tree|pine/, 'tree', [4.5, 7.5, 4.5]], [/bush/, 'bush', [3.3, 1.8, 2.1]], [/rock|boulder/, 'rock', [4.2, 2.6, 3.6]],
  [/dome|igloo|dome_habitat|ice_hut/, 'dome', [8, 3.5, 8]], [/snowman/, 'sphere', [2.4, 3, 2.4]],
  [/lighthouse/, 'tower', [5, 15, 5]], [/obelisk|spire|basalt_column|jangseung|guardian_post|column|spikes/, 'obelisk', [3, 9, 3]],
  [/lantern|lamp|bonfire/, 'lantern', [1.3, 3.5, 1.3]], [/banner|flagpole/, 'banner', [2.5, 8, 1]], [/wall|wood_fence/, 'wall', [6, 2, 1.2]],
  [/drum/, 'drum', [3.8, 3.6, 1.9]], [/onggi/, 'pots', [3.3, 1.4, 2.3]], [/parasol/, 'parasol', [3.4, 2.6, 3.5]], [/boat|lander|rover/, 'boat', [5, 3, 2.3]],
  [/hall|choga|hut|house|corridor|gate|pavilion|statue|ruin|antenna|giwa|haetae|thatched/, 'house', [8, 5, 6]],
];

/** → { shape, size } . shape 가 null 이면 놓지 않는다 (예: sea_plane 은 sky.js 가 만든다) */
export function shapeFor(name) {
  for (const [re, shape, size] of RULES) if (re.test(name)) return { shape, size };
  return { shape: 'box', size: [3, 3, 3] };
}

/** 경기장 색에서 뽑은 대역 팔레트 (13.5절: look.ground.outer 와 look.lightColor) */
export function palette(look) {
  const outer = look.ground.outer, light = look.lightColor || '#ffffff';
  return {
    base: mixHex(outer, light, 0.35),
    dark: shadeHex(outer, 0.62),
    light: mixHex(light, outer, 0.25),
    leaf: mixHex(outer, '#3E8A45', look.ground.type === 'ice' ? 0.35 : 0.6),
    accent: mixHex(look.rim ? look.rim.color : light, '#C0392B', 0.45),
    glow: light,
    lava: '#FF6A2A',                     // 용암 웅덩이 · 분출구 (pool)
  };
}

const cache = new Map();

/** 도형의 기하 (팔레트별로 한 번). → { body: BufferGeometry, glow: BufferGeometry|null } */
export function shapeGeometry(shape, pal) {
  const key = shape + '|' + pal.base + pal.dark + pal.light + pal.leaf + pal.accent + pal.glow + pal.lava;
  if (!cache.has(key)) {
    const def = (SHAPES[shape] || SHAPES.box)(pal);
    cache.set(key, { body: merge(def.body || []), glow: def.glow ? merge(def.glow) : null });
  }
  const g = cache.get(key);
  return { body: g.body ? g.body.clone() : null, glow: g.glow ? g.glow.clone() : null };
}

export const SHAPE_NAMES = Object.freeze(Object.keys(SHAPES));
