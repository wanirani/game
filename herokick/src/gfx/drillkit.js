// src/gfx/drillkit.js — 훈련장의 소품: 과녁 칸, 콘, 널, 고리, 선 (docs/GROW_SPEC.md 4.7 · 4.11). 담당 gfx.
//# allFunctionsCalledOnLoad
// 킥오프 앞에 다 만든다. 드로 콜은 종목마다 +4 까지. 자리는 ui/drills.js 의 run.look.

import * as THREE from './three.js';
import { flatMat, paint, alike } from './flat.js';
import { BALANCE } from '../data/index.js';

const G = BALANCE.field.goal, GOLD = new THREE.Color('#FFC61E'), HOT = new THREE.Color('#FFF3C2'), WHITE = new THREE.Color(1, 1, 1), INK = new THREE.Color('#14161f'), RED = new THREE.Color('#F0453A');
const GATE = 1.2, CELL_W = G.halfWidth * 2 / 3, CELL_H = G.height / 2, BOARD = [2.2, 1.15, 0.12], RING_R = 1.3;
const UP = [0, 1, 0], HIT_S = 0.5;

function tinted(geo, c, x, y, z) {
  const g = geo.toNonIndexed(), n = g.attributes.position.count, col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) col.set(c, i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.deleteAttribute('uv');
  return g.translate(x, y, z);
}
function coneGeo() {
  const parts = [], ORANGE = [0.96, 0.27, 0.03], add = (g, c, y) => parts.push(tinted(g, c, 0, y, 0));
  const R = [0.2, 0.158, 0.118, 0.09, 0.062, 0.025];
  for (let i = 0; i < 5; i++) add(new THREE.CylinderGeometry(R[i + 1], R[i], 0.116, 14, 1, i < 4), i === 1 || i === 3 ? [1, 1, 1] : ORANGE, 0.1 + i * 0.116);
  add(new THREE.BoxGeometry(0.48, 0.05, 0.48), ORANGE, 0.025);
  return THREE.BufferGeometryUtils.mergeGeometries(parts);
}

/** 면들을 하나의 도형으로 모은다. quad(네 점, 색, 진하기 넷 | 하나, 뒷면도) */
class Paint {
  constructor() { this.pos = []; this.col = []; this.idx = []; }
  quad(a, b, c, d, color, k = 1, both = true) {
    const o = this.pos.length / 3, op = Array.isArray(k) ? k : [k, k, k, k];
    [a, b, c, d].forEach((p, i) => { this.pos.push(...p); this.col.push(color.r, color.g, color.b, paint(op[i])); });
    this.idx.push(o, o + 1, o + 2, o, o + 2, o + 3);
    if (both) this.idx.push(o, o + 2, o + 1, o, o + 3, o + 2);
    return this;
  }
  floor(x, z, hx, hz, y, color, k) { return this.quad([x - hx, y, z + hz], [x + hx, y, z + hz], [x + hx, y, z - hz], [x - hx, y, z - hz], color, k, false); }
  /** 테: 면은 (u, v) 두 축이 정한다 */
  hoop(at, u, v, r0, r1, n, color, k0, k1) {
    for (let i = 0; i < n; i++) {
      const p = (r, a) => [0, 1, 2].map((q) => at[q] + u[q] * Math.cos(a) * r + v[q] * Math.sin(a) * r), a = i / n * Math.PI * 2, b = (i + 1) / n * Math.PI * 2;
      this.quad(p(r0, a), p(r1, a), p(r1, b), p(r0, b), color, [k0, k1, k1, k0]);
    }
    return this;
  }
  bull(at, u) { return this.hoop(at, u, UP, 0.24, 0.35, 24, WHITE, 1, 1).hoop(at, u, UP, 0, 0.12, 12, RED, 1, 1); }
  mesh(mat, order = 12) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3)); g.setAttribute('hkCol', new THREE.Float32BufferAttribute(this.col, 4)); g.setIndex(this.idx);
    const m = new THREE.Mesh(alike(g), mat);
    m.renderOrder = order; m.visible = false; m.userData.prewarm = true;
    return m;
  }
}

/** 빛나는 과녁 한 칸: 골라인의 금색 판과 그물 쪽으로 들어간 상자 */
function cellPaint() {
  const p = new Paint(), w = CELL_W / 2 - 0.05, h = CELL_H / 2 - 0.05, d = 0.9, e = 0.09;
  const F = (z, y) => [-0.02, y, z], B = (z, y) => [d, y, z];
  p.quad(F(-w, -h), F(w, -h), F(w, h), F(-w, h), GOLD, 0.42);
  for (const [a, b] of [[[-w, -h], [w, -h]], [[w, -h], [w, h]], [[w, h], [-w, h]], [[-w, h], [-w, -h]]]) {
    p.quad(F(...a), F(...b), B(...b), B(...a), GOLD, [0.6, 0.6, 0, 0]);
    const inn = (q) => [q[0] * (1 - e / w), q[1] * (1 - e / h)];
    p.quad(F(...a), F(...b), F(...inn(b)), F(...inn(a)), HOT, 1);
  }
  return p.bull([-0.04, 0, 0], [0, 0, 1]);
}
function gridPaint() {
  const p = new Paint(), t = 0.022, x = BALANCE.field.halfLength - 0.03;
  for (const z of [-CELL_W / 2, CELL_W / 2]) p.quad([x, 0.02, z - t], [x, 0.02, z + t], [x, G.height, z + t], [x, G.height, z - t], WHITE, 0.6);
  return p.quad([x, CELL_H - t, -G.halfWidth], [x, CELL_H - t, G.halfWidth], [x, CELL_H + t, G.halfWidth], [x, CELL_H + t, -G.halfWidth], WHITE, 0.6);
}
function gatePaint() {
  const p = new Paint(), z = GATE - 0.16;
  p.floor(0, 0, 0.14, z, 0.03, HOT, 1);
  for (const s of [-1, 1]) p.quad([s * 0.14, 0.028, z], [s * 0.14, 0.028, -z], [s * 2, 0.028, -z], [s * 2, 0.028, z], GOLD, [0.8, 0.8, 0, 0]);
  // 두 콘에서 서는 빛과 문 위의 화살표
  for (const s of [-1, 1]) p.quad([0, 0.02, s * GATE], [0, 2.4, s * GATE], [0, 2.4, s * (GATE - 0.16)], [0, 0.02, s * (GATE - 0.16)], GOLD, [1, 0, 0, 1]);
  for (const [x, z] of [[0.5, 0], [0, 0.5]]) p.quad([-x, 3, -z], [x, 3, z], [0, 2.3, 0], [0, 2.3, 0], HOT, 1);
  return p;
}
/** 널의 앞에 뜨는 빛 (나를 보는 쪽 = -z) */
function boardPaint() {
  const p = new Paint(), w = BOARD[0] / 2, h = BOARD[1], z = -BOARD[2] / 2 - 0.02, e = 0.1;
  p.quad([-w, 0.06, z], [w, 0.06, z], [w, h, z], [-w, h, z], GOLD, 0.72);
  p.quad([-w, h, z], [w, h, z], [w, h - e, z - 0.01], [-w, h - e, z - 0.01], HOT, 1).quad([-w, 0.06, z], [w, 0.06, z], [w, 0.06 + e, z - 0.01], [-w, 0.06 + e, z - 0.01], HOT, 1);
  p.quad([-w, h, 0], [w, h, 0], [w, h + 0.7, 0], [-w, h + 0.7, 0], GOLD, [0.5, 0.5, 0, 0]);
  return p.bull([0, h / 2 + 0.03, z - 0.015], [1, 0, 0]).floor(0, -0.95, w, 0.9, 0.03, GOLD, [0, 0, 0.5, 0.5]);
}
function woodGeo() {
  const parts = [], tone = [[0.62, 0.37, 0.18], [0.7, 0.44, 0.22], [0.58, 0.33, 0.16]];
  const box = (w, h, d, x, y, z, c) => parts.push(tinted(new THREE.BoxGeometry(w, h, d), c, x, y, z));
  const h = (BOARD[1] - 0.1) / 3;
  tone.forEach((c, i) => box(BOARD[0], h - 0.03, BOARD[2], 0, 0.1 + h * (i + 0.5), 0, c));
  for (const s of [-1, 1]) { box(0.12, BOARD[1] + 0.12, 0.1, s * 0.86, (BOARD[1] + 0.12) / 2, 0.1, [0.3, 0.19, 0.11]); box(0.12, 0.1, 0.8, s * 0.86, 0.05, 0.36, [0.3, 0.19, 0.11]); }
  return THREE.BufferGeometryUtils.mergeGeometries(parts);
}
/** 고리: +z 로 뚫렸다 */
function ringPaint(color) {
  const p = new Paint(), n = 40, m = 8, t = 0.1, c = new THREE.Color();
  const at = (i, j) => { const a = i / n * Math.PI * 2, b = j / m * Math.PI * 2, r = RING_R + 0.02 + Math.cos(b) * t; return [Math.cos(a) * r, Math.sin(a) * r, Math.sin(b) * t]; };
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
    const a = (i + 0.5) / n * Math.PI * 2, b = (j + 0.5) / m * Math.PI * 2, up = Math.sin(a) * Math.cos(b);
    c.copy(color).lerp(up > 0 ? HOT : INK, Math.abs(up) * (up > 0 ? 0.75 : 0.5));
    p.quad(at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1), c, 1, false);
  }
  return p.hoop([0, 0, 0], [1, 0, 0], [0, 1, 0], RING_R * 0.45, RING_R, n, color, 0, 0.4);
}
const stemPaint = () => { const p = new Paint(); for (const x of [-0.5, 0.5]) p.quad([x - 0.04, -1.25, 0], [x + 0.04, -1.25, 0], [x + 0.04, -5, 0], [x - 0.04, -5, 0], HOT, [1, 1, 0.3, 0.3]); return p; };
function whoPaint() {
  const p = new Paint();
  p.hoop([0, 0.035, 0], [1, 0, 0], [0, 0, -1], 0.62, 0.86, 32, GOLD, 1, 1).hoop([0, 0.034, 0], [1, 0, 0], [0, 0, -1], 0, 0.62, 24, GOLD, 0.1, 0.4);
  for (const [x, z] of [[1, 0], [0, 1]]) p.quad([-x * 0.5, 0.05, -z * 0.5], [x * 0.5, 0.05, z * 0.5], [x * 0.5, 3.4, z * 0.5], [-x * 0.5, 3.4, -z * 0.5], GOLD, [0.3, 0.3, 0, 0]);
  return p;
}
function linePaint(gold) {
  const p = new Paint(), z = BALANCE.field.halfWidth - 0.1;
  if (!gold) { for (let i = 0; i < 20; i++) { const a = -z + i * 2 * z / 20; p.floor(0, a + z / 20, 0.16, z / 20, 0.026, i % 2 ? WHITE : RED, 0.95); } return p.floor(-1, 0, 0.85, z, 0.024, RED, [0, 0.34, 0.34, 0]); }
  p.floor(0, 0, 0.2, z, 0.03, HOT, 1).floor(-1.2, 0, 1, z, 0.028, GOLD, [0, 0.6, 0.6, 0]);
  return p.quad([0, 0.03, -z], [0, 0.03, z], [0, 1.5, z], [0, 1.5, -z], GOLD, [0.6, 0.6, 0, 0]);
}

/** 종목 id 의 소품 → { set(name, i, on, x, y, z, w = 보는 쪽), update(dt), dispose() } */
export function createDrillKit(ctx, id) {
  const root = new THREE.Group(), host = ctx.stage && ctx.stage.groups && ctx.stage.groups.fx, flat = flatMat({ color: 0xffffff }), M = {}, many = {}, D = new THREE.Object3D();
  root.name = 'drill';
  let time = 0, solid = null;
  const add = (name, p, order) => { M[name] = p.mesh(flat, order); root.add(M[name]); return M[name]; };
  const inst = (name, geo, n, sway) => {
    solid = solid || new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0 });
    const m = new THREE.InstancedMesh(geo, solid, n);
    m.castShadow = true; m.frustumCulled = false; m.userData.prewarm = true;
    root.add(m);
    return (many[name] = { m, n, sway, at: new Float32Array(n * 4), shake: new Float32Array(n), dirty: true });
  };
  if (id === 'd_aim') { add('cell', cellPaint(), 13); add('grid', gridPaint(), 12).visible = true; }
  if (id === 'd_slalom') { inst('gate', coneGeo(), 12, 0.55); add('lit', gatePaint()); }
  if (id === 'd_wall') { inst('board', woodGeo(), 3, 0.3); add('litboard', boardPaint()); }
  if (id === 'd_steal') { add('line', linePaint(false), 11); add('goldline', linePaint(true)); }
  if (id === 'd_ring') { add('ring', ringPaint(GOLD), 14); add('ringhigh', stemPaint(), 13); add('who', whoPaint()); }
  if (host) host.add(root);

  function write(b) {
    for (let i = 0; i < b.n; i++) {
      const s = b.shake[i], k = s > 0 ? Math.sin(s * 42) * s / HIT_S * b.sway : 0;
      D.position.set(b.at[i * 4], b.at[i * 4 + 1], b.at[i * 4 + 2]); D.rotation.set(k, b.at[i * 4 + 3], k * 0.5); D.updateMatrix();
      b.m.setMatrixAt(i, D.matrix);
    }
    b.m.instanceMatrix.needsUpdate = true; b.dirty = false;
  }
  const put = (b, i, x, y, z, w) => { b.at[i * 4] = x; b.at[i * 4 + 1] = y; b.at[i * 4 + 2] = z; b.at[i * 4 + 3] = w; b.dirty = true; };
  return {
    root,
    set(name, i, on, x = 0, y = 0, z = 0, w = 0) {
      if (name === 'gate') { put(many.gate, i * 2, x, y, z - GATE, 0.4 * i); put(many.gate, i * 2 + 1, x, y, z + GATE, 1.1 * i); return; }
      if (name === 'board') { put(many.board, i, x, y, z, w); return; }
      if (name === 'shake') { many.gate.shake[i * 2] = many.gate.shake[i * 2 + 1] = HIT_S; return; }
      if (name === 'bang') { many.board.shake[i] = HIT_S; return; }
      const m = M[name];
      if (!m) return;
      if (on) { m.position.set(x, y, z); m.rotation.y = w; m.userData.pop = time; }
      m.visible = !!on;
      if (name === 'ring' && !on) M.ringhigh.visible = false;
    },
    update(dt) {
      time += dt;
      for (const name in M) {
        const m = M[name];
        if (!m.visible || name === 'grid' || name === 'line') continue;
        const age = time - m.userData.pop, k = age < 0.18 ? 1.35 - 0.35 * age / 0.18 : 1 + (name === 'ring' ? 0.03 : name === 'cell' ? 0.04 : 0) * Math.sin(time * 7);
        if (name === 'lit' || name === 'goldline' || name === 'who') m.scale.set(1, age < 0.18 ? k : 0.86 + 0.14 * Math.sin(time * 7), 1); else m.scale.setScalar(k);
      }
      for (const name in many) {
        const b = many[name];
        let on = b.dirty;
        for (let i = 0; i < b.n; i++) if (b.shake[i] > 0) { b.shake[i] = Math.max(0, b.shake[i] - dt); on = true; }
        if (on) write(b);
      }
    },
    dispose() {
      root.removeFromParent();
      for (const name in M) M[name].geometry.dispose();
      for (const name in many) { many[name].m.geometry.dispose(); many[name].m.dispose(); }
      flat.dispose(); if (solid) solid.dispose();
    },
  };
}
