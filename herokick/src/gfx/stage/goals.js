// src/gfx/stage/goals.js — 골대 둘과 그물 (ARCHITECTURE 12.2 · 13.5 · 20.1절). 담당 gfx-stage.
//# allFunctionsCalledOnLoad
// 골대는 props/goal.glb (없으면 원기둥), 그물은 Stage 가 만든 격자 천(선)이다. net · goal 사건에 출렁이고 ballPost 에 떤다.
// 골대 지역 좌표: 입구가 +Z, 그물 부피는 x −2.75…2.75 · y 0…2.4 · z −2…0 (goal.glb 의 meta 와 같다).

import * as THREE from '../three.js';
import { BufferGeometryUtils } from '../three.js';
import { BALANCE } from '../../data/index.js';
import { loadGLB } from '../gltf.js';

const G = BALANCE.field.goal;
const HW = G.halfWidth, GH = G.height, GD = G.depth;
const STEP = 1 / 120;
const K_LAP = 900, K_SPRING = 60, DAMP = 7, D_MAX = 0.55;

// ── 그물 천 ──────────────────────────────────────────────────────────────────

/** 판 하나: 원점 o, 가로 u, 세로 v (각각 길이를 가진 벡터), 바깥 법선 n, 칸 수 nu × nv */
function makePatch(o, u, v, n, nu, nv) {
  const count = (nu + 1) * (nv + 1);
  const base = new Float32Array(count * 3);
  const pinned = new Uint8Array(count);
  for (let j = 0; j <= nv; j++) {
    for (let i = 0; i <= nu; i++) {
      const k = j * (nu + 1) + i;
      const a = i / nu, b = j / nv;
      base[k * 3] = o.x + u.x * a + v.x * b;
      base[k * 3 + 1] = o.y + u.y * a + v.y * b;
      base[k * 3 + 2] = o.z + u.z * a + v.z * b;
      pinned[k] = i === 0 || j === 0 || i === nu || j === nv ? 1 : 0;
    }
  }
  return { nu, nv, count, base, pinned, n, d: new Float32Array(count), vel: new Float32Array(count), offset: 0 };
}

function patchesFor(segU, segV) {
  const total = 2 * GD + 2 * HW;
  const nb = Math.max(4, Math.round((segU * 2 * HW) / total));
  const ns = Math.max(2, Math.round((segU * GD) / total));
  const nv = Math.max(3, segV);
  const nr = Math.max(2, Math.round((segV * GD) / GH));
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  return [
    makePatch(V(-HW, 0, 0), V(0, 0, -GD), V(0, GH, 0), V(-1, 0, 0), ns, nv),
    makePatch(V(HW, 0, 0), V(0, 0, -GD), V(0, GH, 0), V(1, 0, 0), ns, nv),
    makePatch(V(-HW, 0, -GD), V(2 * HW, 0, 0), V(0, GH, 0), V(0, 0, -1), nb, nv),
    makePatch(V(-HW, GH, 0), V(2 * HW, 0, 0), V(0, 0, -GD), V(0, 1, 0), nb, nr),
  ];
}

function netGeometry(patches) {
  let total = 0;
  for (const p of patches) { p.offset = total; total += p.count; }
  const pos = new Float32Array(total * 3);
  const idx = [];
  for (const p of patches) {
    pos.set(p.base, p.offset * 3);
    const w = p.nu + 1;
    for (let j = 0; j <= p.nv; j++) {
      for (let i = 0; i <= p.nu; i++) {
        const k = p.offset + j * w + i;
        if (i < p.nu) idx.push(k, k + 1);
        if (j < p.nv) idx.push(k, k + w);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  const attr = new THREE.BufferAttribute(pos, 3);
  attr.setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('position', attr);
  g.setIndex(idx);
  g.computeBoundingSphere();
  return g;
}

function stepPatch(p, h) {
  const w = p.nu + 1;
  let energy = 0;
  for (let k = 0; k < p.count; k++) {
    if (p.pinned[k]) continue;
    const lap = p.d[k - 1] + p.d[k + 1] + p.d[k - w] + p.d[k + w] - 4 * p.d[k];
    p.vel[k] += (K_LAP * lap * 0.01 - K_SPRING * p.d[k] - DAMP * p.vel[k]) * h;
  }
  for (let k = 0; k < p.count; k++) {
    if (p.pinned[k]) continue;
    p.d[k] = Math.max(-D_MAX, Math.min(D_MAX, p.d[k] + p.vel[k] * h));
    energy += Math.abs(p.d[k]) + Math.abs(p.vel[k]) * 0.1;
  }
  return energy;
}

function writePatch(p, pos) {
  for (let k = 0; k < p.count; k++) {
    const o = (p.offset + k) * 3, b = k * 3, d = p.d[k];
    pos[o] = p.base[b] + p.n.x * d;
    pos[o + 1] = p.base[b + 1] + p.n.y * d;
    pos[o + 2] = p.base[b + 2] + p.n.z * d;
  }
}

/** 그물 하나. → { lines, poke(local, strength), update(dt), reset() } */
function createNet(segU, segV) {
  const patches = patchesFor(segU, segV);
  const geo = netGeometry(patches);
  geo.setAttribute('color', new THREE.BufferAttribute(new Uint8Array(geo.attributes.position.count * 4).fill(255), 4, true));      // 흰색: 뒤 그물(fx/backnet.js)과 셰이더를 나눠 쓴다
  const mat = new THREE.LineBasicMaterial({ color: 0xf4f6f8, vertexColors: true, transparent: true, opacity: 0.78, depthWrite: false });
  const lines = new THREE.LineSegments(geo, mat);
  lines.name = 'net';
  lines.renderOrder = 2;
  let active = false, acc = 0;
  const tmp = new THREE.Vector3();
  return {
    lines,
    /** 지역 좌표의 점 local 근처를 바깥으로 민다. strength ≈ 공 속력(m/s) */
    poke(local, strength, radius = 0.9) {
      for (const p of patches) {
        for (let k = 0; k < p.count; k++) {
          if (p.pinned[k]) continue;
          tmp.set(p.base[k * 3], p.base[k * 3 + 1], p.base[k * 3 + 2]);
          const dist = tmp.distanceTo(local);
          if (dist < radius) { const f = 1 - dist / radius; p.vel[k] += strength * 0.32 * f * f; }
        }
      }
      active = true;
    },
    update(dt) {
      if (!active || !(dt > 0)) return;
      acc = Math.min(acc + dt, 0.1);
      let energy = 0;
      while (acc >= STEP) { acc -= STEP; energy = 0; for (let i = 0; i < patches.length; i++) energy += stepPatch(patches[i], STEP); }
      const pos = geo.attributes.position.array;
      for (let i = 0; i < patches.length; i++) writePatch(patches[i], pos);
      geo.attributes.position.needsUpdate = true;
      if (energy < 1e-3) { for (const p of patches) { p.d.fill(0); p.vel.fill(0); writePatch(p, pos); } active = false; }
    },
    reset() {
      for (const p of patches) { p.d.fill(0); p.vel.fill(0); writePatch(p, geo.attributes.position.array); }
      geo.attributes.position.needsUpdate = true;
      active = false;
    },
  };
}

// ── 골대 틀 ──────────────────────────────────────────────────────────────────

/** goal.glb 가 없을 때: 흰 원기둥 셋(굵기 0.12) + 그물을 거는 가는 뒤 틀 */
function fallbackFrame() {
  const r = 0.06, px = HW + r, bar = GH + r;
  const parts = [
    new THREE.CylinderGeometry(r, r, bar + r, 10).translate(-px, (bar + r) / 2, 0),
    new THREE.CylinderGeometry(r, r, bar + r, 10).translate(px, (bar + r) / 2, 0),
    new THREE.CylinderGeometry(r, r, 2 * px + 2 * r, 10).rotateZ(Math.PI / 2).translate(0, bar, 0),
  ];
  const t = 0.025;
  for (const s of [-1, 1]) {
    parts.push(new THREE.CylinderGeometry(t, t, GH, 6).translate(s * px, GH / 2, -GD));
    parts.push(new THREE.CylinderGeometry(t, t, GD, 6).rotateX(Math.PI / 2).translate(s * px, GH, -GD / 2));
    parts.push(new THREE.CylinderGeometry(t, t, GD, 6).rotateX(Math.PI / 2).translate(s * px, t, -GD / 2));
  }
  parts.push(new THREE.CylinderGeometry(t, t, 2 * px, 6).rotateZ(Math.PI / 2).translate(0, GH, -GD));
  parts.push(new THREE.CylinderGeometry(t, t, 2 * px, 6).rotateZ(Math.PI / 2).translate(0, t, -GD));
  const g = BufferGeometryUtils.mergeGeometries(parts.map((p) => { p.deleteAttribute('uv'); return p; }), false);
  for (const p of parts) p.dispose();
  return new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0xf4f4f0, roughness: 0.4, metalness: 0.1 }));
}

/** 골대의 그림자와 차례. '비치는 것' 줄의 맨 앞에 세운다: 그대로 불투명하게 그려지고, 공과 셰이더 하나를 나눠 쓴다 (ball.js late) */
export function dressFrame(frame, cast) {
  frame.traverse((o) => {
    if (!o.isMesh) return;
    o.castShadow = cast; o.receiveShadow = true; o.renderOrder = -1;
    o.material.transparent = true;
  });
}

/**
 * buildGoals(entries, quality) → Promise<Goals>
 * entries: layouts 의 goal 항목 둘(없으면 기본 x = ±22). Goals = { group, goals[], onNet(ev), onGoal(ev), onPost(ev), update(dt), reset(), setNetSegments(seg) }
 */
export async function buildGoals(entries, quality) {
  const group = new THREE.Group();
  group.name = 'goals';
  const list = entries && entries.length ? entries : [
    { position: [-BALANCE.field.halfLength, 0, 0], rotationY: Math.PI / 2, scale: 1 },
    { position: [BALANCE.field.halfLength, 0, 0], rotationY: -Math.PI / 2, scale: 1 },
  ];
  const cast = quality.shadowCasters === 'near' || quality.shadowCasters === 'all';
  const goals = [];
  for (const e of list) {
    const g = new THREE.Group();
    g.position.fromArray(e.position);
    g.rotation.set(0, e.rotationY || 0, 0, 'YXZ');
    g.scale.setScalar(e.scale || 1);
    const glb = await loadGLB('props/goal.glb');
    const frame = glb ? glb.scene : fallbackFrame();
    dressFrame(frame, cast);
    frame.name = glb ? 'goalFrame' : 'goalFrameFallback';
    g.add(frame);
    const seg = quality.netSegments || [28, 14];
    const net = createNet(seg[0], seg[1]);
    g.add(net.lines);
    group.add(g);
    goals.push({ group: g, net, ry: e.rotationY || 0, wobble: 0, wobbleT: 0, x: e.position[0], fallback: !glb });
  }
  const local = new THREE.Vector3();
  const nearest = (x) => goals.reduce((a, b) => (Math.abs(b.x - x) < Math.abs(a.x - x) ? b : a), goals[0]);

  function poke(ev, k, radius) {
    const g = nearest(ev.x || 0);
    g.group.updateMatrixWorld(true);
    local.set(ev.x || 0, ev.y || 1, ev.z || 0);
    g.group.worldToLocal(local);
    g.net.poke(local, Math.max(4, ev.speed || 10) * k, radius);
  }

  return {
    group, goals,
    onNet(ev) { poke(ev, 1, 0.9); },
    onGoal(ev) { poke(ev, 1.6, 1.3); },
    onPost(ev) {
      const g = nearest(ev.x || 0);
      g.wobble = Math.min(0.035, 0.012 + (ev.speed || 10) * 0.0012);
      g.wobbleT = 0;
    },
    update(dt) {
      for (let i = 0; i < goals.length; i++) {
        const g = goals[i];
        g.net.update(dt);
        if (g.wobble > 0) {
          g.wobbleT += dt;
          const a = g.wobble * Math.exp(-g.wobbleT * 5) * Math.sin(g.wobbleT * 2 * Math.PI * 9);
          g.group.rotation.set(a, g.ry, 0, 'YXZ');
          if (g.wobbleT > 1.2) { g.wobble = 0; g.group.rotation.set(0, g.ry, 0, 'YXZ'); }
        }
      }
    },
    reset() {
      for (const g of goals) { g.net.reset(); g.wobble = 0; g.group.rotation.set(0, g.ry, 0, 'YXZ'); }
    },
    /** 품질의 그물 격자가 바뀌었다 */
    setNetSegments(seg) {
      for (const g of goals) {
        g.group.remove(g.net.lines);
        g.net.lines.geometry.dispose();
        g.net.lines.material.dispose();
        g.net = createNet(seg[0], seg[1]);
        g.group.add(g.net.lines);
      }
    },
    setShadows(q) {
      const c = q.shadowCasters === 'near' || q.shadowCasters === 'all';
      for (const g of goals) g.group.traverse((o) => { if (o.isMesh) o.castShadow = c; });
    },
  };
}
