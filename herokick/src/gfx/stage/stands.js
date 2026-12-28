// src/gfx/stage/stands.js — the arena round the pitch: stands, corners, upper tiers, roofs, banners, people at the boards.
//# allFunctionsCalledOnLoad
// Owner gfx-stage. Loaded with a literal dynamic import by arena.js (R11: match-only bytes).
//
// One kit (assets/props/stands_kit.glb, made by tools/stands/kit.py) is laid out by a plan (standplans.js) along a front line that
// runs round the pitch:  end −x → corner → far side → corner → end +x  (and a low near side that only shows when the camera
// looks away from the far side). Straights take the modules as they are; a corner is WEDGES flat wedges, every module in it is
// bent into its wedge at merge time. Everything of one section goes into one mesh, all sections share one material:
//   Lambert × baked vertex shade × 12-layer painted trim sheet (assets/tex/stands/<pitch>.webp, tools/stands/trim.py).
// So a whole ground costs 6–10 draw calls (2–5 in view), 1 program and one 256×128×12 array texture.
// The seats go to the crowd through the same anchors as the old blocks: stand (Matrix4[]), standEnd, standMeta — here standMeta
// has per-stand rows: { arena: true, per: [{ seatRows: [{ y, z, row, blocks, shade }], fill, chunk }] } (crowd.js seatList).
// Rule: nothing may hide the ball. update(camera) drops every section the camera stands in, under or behind, with its people.

import * as THREE from '../three.js';
import { peekGLB } from '../gltf.js';
import { Shown, stash } from './onedraw.js';
import { textureBytes } from './util.js';
import { seeded } from './util.js';

export const KIT_PATH = 'props/stands_kit.glb';
export const TILES = ['step', 'riser', 'seat', 'para', 'wall', 'roof', 'wood', 'cap', 'aisle', 'glow', 'banA', 'banB'];
const T_BAN_B1 = 12, T_FLAT = 15;                       // 12/13 = banA/banB in the colours of the other club, 15 = vertex colour only
const TW = 256, TH = 128;
export const WEDGES = 4;                                // flat wedges per 90° corner
const COL = { S: 2, s: 1, A: 1, T: 2, D: 4, P: 4, _: 2 };   // seats · half seats · stairs · way out · dugout · players' gate · nothing
const HIP = { y: 0.42, z: -0.5 };

// ── kit ──────────────────────────────────────────────────────────────────────

/** parsed kit: Map(module id → { width, prims: [{ tile, pos, nor, uv, col, idx }] }) */
async function loadKit() {
  const glb = await peekGLB(KIT_PATH);
  if (!glb) return null;
  if (glb.standsKit) return glb.standsKit;
  const kit = new Map();
  const v = new THREE.Vector3();
  glb.scene.updateMatrixWorld(true);
  for (const node of glb.scene.children) {
    const prims = [];
    node.traverse((o) => {
      if (!o.isMesh) return;
      const name = (o.material && o.material.name) || 'flat', g = o.geometry, n = g.attributes.position.count;
      const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2), col = new Float32Array(n * 3).fill(0.5);
      const P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, C = g.attributes.color;
      for (let i = 0; i < n; i++) {
        v.fromBufferAttribute(P, i).applyMatrix4(o.matrixWorld).toArray(pos, i * 3);
        v.fromBufferAttribute(N, i).toArray(nor, i * 3);
        if (U) { uv[i * 2] = U.getX(i); uv[i * 2 + 1] = U.getY(i); }
        if (C) { col[i * 3] = C.getX(i); col[i * 3 + 1] = C.getY(i); col[i * 3 + 2] = C.getZ(i); }
      }
      const k = TILES.indexOf(name);
      prims.push({ tile: k < 0 ? T_FLAT : k, pos, nor, uv, col, idx: g.index ? Array.from(g.index.array) : Array.from({ length: n }, (_, i) => i) });
    });
    let w = 0;
    for (const p of prims) for (let i = 0; i < p.pos.length; i += 3) w = Math.max(w, p.pos[i]);
    kit.set(node.name, { prims, maxX: w });
  }
  glb.standsKit = kit;
  return kit;
}

/** only the triangles near the module's left edge: the post / frame that also closes a run on its right end */
function postOf(mod, lim = 0.5) {
  return { prims: mod.prims.map((p) => {
    const idx = [];
    for (let i = 0; i < p.idx.length; i += 3) {
      let ok = true;
      for (let k = 0; k < 3; k++) if (Math.abs(p.pos[p.idx[i + k] * 3]) > lim) ok = false;
      if (ok) idx.push(p.idx[i], p.idx[i + 1], p.idx[i + 2]);
    }
    return { ...p, idx };
  }).filter((p) => p.idx.length) };
}

// ── frames: module space (x along the front, y up, z to the pitch) → world ───────────────────────────────────────────

/** straight run: origin (ox, oz), direction (dx, dz) along the front, inward (−dz·…) = local +z */
function straightFrame(ox, oz, dx, dz) {
  const nx = -dz, nz = dx;                               // local +z = X × Y seen from above: far side dir (1,0) → inward (0,1)
  return {
    kind: 'line', ox, oz, dx, dz, nx, nz,
    pos(x, y, z, out) { out[0] = ox + dx * x + nx * z; out[1] = y; out[2] = oz + dz * x + nz * z; },
    dir(x, y, z, out) { out[0] = dx * x + nx * z; out[1] = y; out[2] = dz * x + nz * z; },
    matrix(x = 0, y = 0, z = 0) { const m = new THREE.Matrix4().makeRotationY(Math.atan2(nx, nz)); const o = [0, 0, 0]; this.pos(x, y, z, o); return m.setPosition(o[0], o[1], o[2]); },
  };
}

/** corner wedge: apex (cx, cz), mid angle a (0 = −z, π/2 = +x), half angle h, front radius R; module x is a fraction 0..1 of the wedge */
function wedgeFrame(cx, cz, a, h, R) {
  const sx = Math.sin(a), sz = -Math.cos(a);             // outward
  const dx = -sz, dz = sx, nx = -sx, nz = -sz, t = Math.tan(h);
  return {
    kind: 'wedge', cx, cz, dx, dz, nx, nz, R, t,
    /** x is a fraction 0..1 */
    pos(x, y, z, out) { const r = R - z, w = (x - 0.5) * 2 * r * t; out[0] = cx + sx * r + dx * w; out[1] = y; out[2] = cz + sz * r + dz * w; },
    dir(x, y, z, out) { out[0] = dx * x + nx * z; out[1] = y; out[2] = dz * x + nz * z; },
    chord(z) { return 2 * (R - z) * t; },
    matrix(y = 0, z = 0) { const m = new THREE.Matrix4().makeRotationY(Math.atan2(nx, nz)); return m.setPosition(cx + sx * (R - z), y, cz + sz * (R - z)); },
  };
}

// ── section: a growing merged mesh ───────────────────────────────────────────

class Section {
  constructor(name) { this.name = name; this.P = []; this.N = []; this.T = []; this.C = []; this.I = []; this.O = []; this.over = []; this.tris = 0; this.near = null; }

  /**
   * put a module. o.over: a roof — its triangles come last in the mesh, so it can go alone (update below). o = { x, y, z (metres on the frame), sy (height scale), tint (number or [r, g, b]), ban (0/1 club), mirror, len (corner: module width in m), yaw, scale }
   */
  put(frame, mod, o = {}) {
    if (!mod) return;
    const { x = 0, y = 0, z = 0, sy = 1, sz = 1, tint = 1, ban = 0, mirror = false, yaw = 0, scale = 1 } = o;
    const wedge = frame.kind === 'wedge', len = o.len || 2;
    const cy = Math.cos(yaw), si = Math.sin(yaw), out = [0, 0, 0], [tr, tg, tb] = Array.isArray(tint) ? tint : [tint, tint, tint];
    const uk = wedge ? Math.max(0.25, Math.round(4 * frame.chord(z) / len) / 4) : 1;    // keep the trim's texel density in a stretched wedge
    const I = o.over ? this.O : this.I, v0 = this.P.length;
    for (const p of mod.prims) {
      const base = this.P.length / 3, n = p.pos.length / 3;
      const tile = p.tile === 10 || p.tile === 11 ? p.tile + (ban ? 2 : 0) : p.tile;
      for (let i = 0; i < n; i++) {
        let px = p.pos[i * 3] * scale, py = p.pos[i * 3 + 1] * scale * sy, pz = p.pos[i * 3 + 2] * scale * sz;
        let nx = p.nor[i * 3], ny = p.nor[i * 3 + 1], nz = p.nor[i * 3 + 2];
        if (ny < -0.6) { ny = 0.25; nz = 0.97; }              // undersides (roofs, tiers) take the light that comes in from the pitch
        if (mirror) { px = -px; nx = -nx; }
        if (yaw) { const a = px * cy + pz * si, b = -px * si + pz * cy; px = a; pz = b; const c = nx * cy + nz * si, d = -nx * si + nz * cy; nx = c; nz = d; }
        if (wedge && !o.loose) frame.pos(px / len, py + y, pz + z, out);
        else if (wedge) { frame.pos(0.5, py + y, pz + z, out); out[0] += frame.dx * (px + x); out[2] += frame.dz * (px + x); }
        else frame.pos(px + x, py + y, pz + z, out);
        this.P.push(out[0], out[1], out[2]);
        frame.dir(nx, ny, nz, out);
        this.N.push(out[0], out[1], out[2]);
        this.T.push(p.uv[i * 2] * uk, p.uv[i * 2 + 1], tile);
        this.C.push(p.col[i * 3] * tr, p.col[i * 3 + 1] * tg, p.col[i * 3 + 2] * tb);
      }
      for (let i = 0; i < p.idx.length; i += 3) {
        if (mirror) I.push(base + p.idx[i], base + p.idx[i + 2], base + p.idx[i + 1]);
        else I.push(base + p.idx[i], base + p.idx[i + 1], base + p.idx[i + 2]);
      }
      this.tris += p.idx.length / 3;
    }
    if (o.over) this.over.push([v0, this.P.length]);
  }

  /** raw quad in frame space (CCW seen from its front): pts [[x, y, z] × 4], uvs [[u, v] × 4], shade per corner */
  quad(frame, pts, uvs, tile, shade = [1, 1, 1, 1]) {
    const base = this.P.length / 3, out = [0, 0, 0];
    const a = pts[0], b = pts[1], c = pts[2];
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    pts.forEach((p, i) => {
      frame.pos(p[0], p[1], p[2], out); this.P.push(out[0], out[1], out[2]);
      frame.dir(nx, ny, nz, out); this.N.push(out[0], out[1], out[2]);
      this.T.push(uvs[i][0], uvs[i][1], tile); const s = shade[i] * 0.5; this.C.push(s, s, s);
    });
    this.I.push(base, base + 1, base + 2, base, base + 2, base + 3);
    this.tris += 2;
  }

  geometry() {
    const n = this.P.length / 3, g = new THREE.BufferGeometry();
    const nor = new Int8Array(n * 4), col = new Uint8Array(n * 4), aT = new Float32Array(this.T);
    for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) {
      nor[i * 4 + k] = Math.round(Math.max(-1, Math.min(1, this.N[i * 3 + k])) * 127);
      col[i * 4 + k] = Math.round(Math.max(0, Math.min(1, this.C[i * 3 + k])) * 255);
    }
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.P), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true));
    g.setAttribute('aShade', new THREE.BufferAttribute(col, 4, true));
    g.setAttribute('aT', new THREE.BufferAttribute(aT, 3));
    this.low = this.I.length;
    const I = this.I.concat(this.O);
    g.setIndex(new THREE.BufferAttribute(n > 65535 ? new Uint32Array(I) : new Uint16Array(I), 1));
    g.computeBoundingSphere();
    for (const [a, b] of this.over) for (let i = a / 3; i < b / 3; i++) col[i * 4 + 3] = 1;      // corners of the roof
    this.P = this.N = this.T = this.C = this.I = this.O = null;
    return g;
  }
}

// ── material ─────────────────────────────────────────────────────────────────

/** trim sheet (2 × 6 tiles, painted upright) → 12-layer array texture; row 0 of a layer is v = 0 (the foot of the picture) */
async function trimTexture(assets, pitchId, aniso) {
  const img = assets && assets.image ? await assets.image('tex/stands/' + pitchId + '.webp').catch(() => null) : null;
  const data = new Uint8Array(TW * TH * 4 * 12).fill(170);
  if (img && typeof document !== 'undefined') {
    const cv = document.createElement('canvas');
    cv.width = TW * 2; cv.height = TH * 6;
    const g = cv.getContext('2d', { willReadFrequently: true });
    g.drawImage(img, 0, 0, cv.width, cv.height);
    const src = g.getImageData(0, 0, cv.width, cv.height).data, row = TW * 4;
    for (let l = 0; l < 12; l++) for (let y = 0; y < TH; y++) {
      const s = (((l >> 1) * TH + (TH - 1 - y)) * TW * 2 + (l & 1) * TW) * 4;
      data.set(src.subarray(s, s + row), (l * TH + y) * row);
    }
  }
  const tex = new THREE.DataArrayTexture(data, TW, TH, 12);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = aniso;
  tex.needsUpdate = true;
  return tex;
}

function standMaterial(tex, uniforms) {
  const m = new THREE.MeshLambertMaterial({ color: 0xffffff });
  m.name = 'stands';
  m.uniforms = { uTrim: { value: tex } };                 // three.js ignores it here; stage.js counts texture memory by it
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms, m.uniforms);
    // aShade.a = which part this corner belongs to (section × 2, + 1 = its roof): a part that must not be seen folds into one point
    sh.vertexShader = 'attribute vec4 aShade;\nattribute vec3 aT;\nuniform float uShow[64];\nvarying vec3 vT, vSh;\n' + sh.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = uShow[int(aShade.a * 255.0 + 0.5)] > 0.5 ? position : vec3(0.0);\nvT = aT; vSh = aShade.rgb * 2.0;');
    sh.fragmentShader = 'precision highp sampler2DArray;\nuniform sampler2DArray uTrim;\nuniform vec3 uClub[4];\nuniform vec2 uGlow;\nvarying vec3 vT, vSh;\n' + sh.fragmentShader
      .replace('#include <color_fragment>', /* glsl */`
        float tl = floor(vT.z + 0.5), ban = step(9.5, tl) * step(tl, 13.5), two = step(11.5, tl) * ban;
        vec3 tx = texture(uTrim, vec3(vT.xy, min(tl - two * 2.0, 11.0))).rgb;
        vec3 clubs = mix(uClub[0] * tx.r + uClub[1] * tx.g, uClub[2] * tx.r + uClub[3] * tx.g, two) * (0.45 + tx.b * 1.1);
        diffuseColor.rgb *= mix(mix(tx, clubs, ban), vec3(1.0), step(14.5, tl)) * vSh;`)
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += step(8.5, tl) * step(tl, 9.5) * tx * vSh * uGlow.x + clubs * ban * uGlow.y;');
  };
  m.customProgramCacheKey = () => 'hk-stands';
  return m;
}

// ── plan → sections ──────────────────────────────────────────────────────────

const widthOf = (cols) => { let w = 0; for (const c of cols) w += COL[c] || 0; return w; };

/** 'AS3AT' style shorthand is not needed: a column string is plain letters. → [{ c, x0, x1 }] from the run's left end */
export function columnsOf(cols, x0 = 0) {
  const out = [];
  let x = x0;
  for (const c of cols) { const w = COL[c]; if (!w) continue; out.push({ c, x0: x, x1: x + w }); x += w; }
  return out;
}

/** runs of the plan in world terms: [{ id, side, frame, len, spec }] */
function runsOf(plan) {
  const F = plan.front, out = [];
  for (const sp of plan.far || []) out.push({ id: 'far', side: 'far', frame: straightFrame(sp.at, -F.z, 1, 0), len: widthOf(sp.cols), spec: sp, x: sp.at });
  for (const s of [-1, 1]) if (plan.end) {
    const sp = plan.end, len = widthOf(sp.cols), half = len / 2;
    out.push({ id: s < 0 ? 'endL' : 'endR', side: s < 0 ? 'endL' : 'endR', s, frame: s > 0 ? straightFrame(F.x, -half + (sp.dz || 0), 0, 1) : straightFrame(-F.x, half + (sp.dz || 0), 0, -1), len, spec: { ...sp, freeL: s < 0 || !plan.corner, freeR: s > 0 || !plan.corner } });
  }
  if (plan.near) { const sp = plan.near, len = widthOf(sp.cols); out.push({ id: 'near', side: 'near', frame: straightFrame(len / 2, F.near || 18.2, -1, 0), len, spec: { ...sp, freeL: true, freeR: true } }); }
  return out;
}

/** true when (x, z) lies inside the plan's built area (margin m): old props there are taken away */
export function footprint(plan, x, z, m = 0.6) {
  const F = plan.front, depth = (sp) => sp.rows * 0.8 + (sp.upper ? 1 + [].concat(sp.upper).reduce((d, u) => d + u.rows * 0.8 - (u.over ?? 1.4) + 1, 0) : sp.roof ? 1.2 : 0.6);
  for (const sp of plan.far || []) if (x > sp.at - m && x < sp.at + widthOf(sp.cols) + m && z < -F.z + 0.3 && z > -F.z - depth(sp) - m) return true;
  if (plan.end) { const h = widthOf(plan.end.cols) / 2; if (Math.abs(x) > F.x - 0.3 && Math.abs(x) < F.x + depth(plan.end) + m && Math.abs(z - (plan.end.dz || 0)) < h + m) return true; }
  if (plan.corner) { const cx = F.x - F.r, cz = -(F.z - F.r), ax = Math.abs(x) - cx, az = -(z - cz); if (ax > 0 && az > 0 && Math.hypot(ax, az) > F.r - 0.3 && Math.hypot(ax, az) < F.r + depth(plan.corner) + m) return true; }
  if (plan.near && Math.abs(x) < widthOf(plan.near.cols) / 2 + m && z > (F.near || 18.2) - 0.3 && z < (F.near || 18.2) + depth(plan.near) + m) return true;
  return false;
}

/** layout entries of an arena ground: old stands / dugouts / boards out, props inside the new footprint out, plan.move / plan.drop / plan.add applied. Pure. */
export function applyPlan(plan, entries) {
  const drop = new Set(['stand', 'dugout', 'scoreboard', ...(plan.drop || [])]);
  const out = [];
  for (const e of entries) {
    if (e.group === 'kit' || e.group === 'hazard' || e.group === 'sky' || e.group === 'backdrop') { out.push(e); continue; }
    if (drop.has(e.prop) || (plan.move && plan.move[e.prop])) continue;
    if (footprint(plan, e.position[0], e.position[2])) continue;
    out.push(e);
  }
  for (const [prop, list] of Object.entries(plan.move || {})) for (const [x, z, ry = 0, scale = 1, y = 0] of list) out.push({ prop, position: [x, y, z], rotationY: ry, scale, group: 'theme' });
  return out;
}

/**
 * buildStands({ pitch, plan, quality, night, assets }) → Promise<Stands | null>
 * Stands = { group, anchors: { stand, standEnd, standMeta, staff, roofs, fronts, screens, led }, sections, stats, update(camera, crowd), setTeams(palette, homeSign), dispose() }
 */
export async function buildStands({ pitch, plan, quality, night = false, assets = null }) {
  const [kit, tex] = await Promise.all([loadKit(), trimTexture(assets, plan.trim || pitch.id, Math.min(4, quality.anisotropy || 1))]);
  if (!kit) { tex.dispose(); return null; }
  const M = (id) => kit.get(id), posts = new Map();
  const post = (id) => { if (!posts.has(id)) posts.set(id, M(id) && postOf(M(id))); return posts.get(id); };
  const st = plan.style, F = plan.front, lite = (quality.maxParticles || 1500) < 1000;
  const FL = st.floor ?? 0.75, TREAD = 0.8, RISE = st.rise ?? 0.48, ry = RISE / 0.48;
  const rnd = seeded('stands:' + pitch.id);
  const sections = [], anchors = { stand: [], standEnd: [], standMeta: { arena: true, seatRows: [], per: [] }, roofs: [], fronts: [], screens: [], led: [], staff: [] };
  const seatStand = (matrix, rows, extra) => { if (!rows.some((r) => r.blocks.length)) return; anchors.stand.push(matrix); anchors.standEnd.push(!!extra.end); anchors.standMeta.per.push({ seatRows: rows, fill: extra.fill ?? 1, chunk: extra.chunk }); };
  const floorOf = (k) => FL + k * RISE;
  const tread = st.tread || 1;                             // how bright the steps are: pale stone in full sun burns out
  const shadeAt = (k, rows, roofed) => (roofed ? 1 - 0.34 * Math.max(0, (k - rows * 0.35) / (rows * 0.65)) : 1);

  // ── a run of columns ──
  function straight(run) {
    const { spec, frame } = run, cols = columnsOf(spec.cols), L = run.len, rows = spec.rows, near = run.side === 'near';
    const secs = [];
    const nSec = L > 30 ? 3 : 1;
    for (let i = 0; i < nSec; i++) secs.push(new Section('stands:' + run.id + (nSec > 1 ? i : '')));
    const at = (x) => secs[Math.min(nSec - 1, Math.max(0, Math.floor((x / L) * nSec)))];
    const roofed = !!spec.roof;
    // seats and stairs
    const seatRows = [];
    for (let k = 0; k < rows; k++) {
      const y = floorOf(k), z = -k * TREAD, tint = shadeAt(k, rows, roofed), blocks = [];
      for (const { c, x0, x1 } of cols) {
        const cut = c === 'D' ? k < 3 : c === 'P' ? k < 4 : c === 'T' ? k >= 2 && k < 6 : c === '_';
        if (c === 'T' && k === 2 && rows >= 6) at(x0).put(frame, M('tunnel'), { x: x0, y, z, sy: ry });
        if (cut && !(c === 'T' && rows < 6)) continue;
        if (c === 'A') {
          at(x0).put(frame, M('aisle'), { x: x0, y, z, tint: tint * 1.5, sy: ry });
          if (!lite && k > 0 && k % 1 === 0 && !near) at(x0).put(frame, M('handrail'), { x: x0 + 0.45, y, z, tint: 0.62 * tint, sy: ry });
          continue;
        }
        for (let x = x0; x < x1 - 0.01; x += 2) at(x).put(frame, M(st.row), { x, y, z, tint: tint * tread, sy: ry });
        const last = blocks[blocks.length - 1];
        if (last && Math.abs(last[1] - x0) < 0.01) last[1] = x1; else blocks.push([x0, x1]);
      }
      seatRows.push({ y: y + HIP.y * ry, z: z + HIP.z, row: k * 5 / Math.max(5, rows - 1), blocks, shade: tint });
    }
    const chunk = run.side === 'endL' ? 0 : run.side === 'endR' ? 1 : undefined;
    emitSeats(frame, L, seatRows, { end: run.side === 'endL' || run.side === 'endR', chunk, fill: spec.fill ?? st.fill ?? 0.96 });
    // front
    for (const { c, x0, x1 } of cols) {
      if (c === '_') continue;
      if (c === 'D' || c === 'P') {
        const k = c === 'D' ? 3 : 4, y = floorOf(k), z = -k * TREAD + 0.01;
        at(x0).put(frame, M(c === 'D' ? 'dugout' : 'gate'), { x: x0, tint: (c === 'D' ? st.dugoutTint : st.gateTint) || 1 });
        if (rows > k) at(x0).quad(frame, [[x0, y - 1.1, z], [x1, y - 1.1, z], [x1, y, z], [x0, y, z]], [[0, 0], [1.33, 0], [1.33, 0.7], [0, 0.7]], 4, [0.5, 0.5, 0.85, 0.85]);
        continue;
      }
      const w = x1 - x0;
      at(x0).put(frame, w < 1.5 ? half(st.para) : M(st.para), { x: x0, tint: st.paraTint || 1 });
      if (st.foot && !near) at(x0).put(frame, w < 1.5 ? half(st.foot) : M(st.foot), { x: x0 });
    }
    // back: wall or low rail, or the concourse under an upper tier
    const top = floorOf(rows - 1), zb = -rows * TREAD;
    const backId = spec.back || st.back;
    for (let x = 0; x < L - 0.01; x += 2) if (backId) at(x).put(frame, L - x < 1.99 ? half(backId) : M(backId), { x, y: top + RISE, z: zb, tint: roofed || spec.upper ? 0.72 : 1 });
    const bh = backId === 'back_wall' ? 2.4 : 1.1;
    for (let x = 0; x < L - 0.01; x += 6) { const w = Math.min(6, L - x); at(x).quad(frame, [[x + w, 0, zb - 0.2], [x, 0, zb - 0.2], [x, top + RISE + bh, zb - 0.2], [x + w, top + RISE + bh, zb - 0.2]], [[w / 3, 0], [0, 0], [0, (top + bh) / 1.5], [w / 3, (top + bh) / 1.5]], 4, [0.7, 0.7, 1, 1]); }
    let H = top + RISE + bh, D = -zb;
    // upper tiers (one spec or a list from the bottom up)
    let ztop = zb, ytop = top;
    for (const up of [].concat(spec.upper || [])) {
      const zu = ztop, z0 = zu + (up.over ?? 1.4), y0 = ytop + (up.lift ?? 3.1), uy = (up.rise ?? 0.56) / 0.48, UR = 0.48 * uy, ur = [];
      const ucols = columnsOf(up.cols || spec.cols.replace(/[DPT]/g, (c) => (COL[c] === 4 ? 'SS' : 'S')));
      for (let x = 0; x < L - 0.01; x += 2) at(x).put(frame, L - x < 1.99 ? half('fascia') : M('fascia'), { x, y: y0, z: z0 });
      for (let k = 0; k < up.rows; k++) {
        const y = y0 + k * UR, z = z0 - k * TREAD, tint = shadeAt(k, up.rows, roofed) * 0.94, blocks = [];
        for (const { c, x0, x1 } of ucols) {
          if (c === 'A') { at(x0).put(frame, M('aisle'), { x: x0, y, z, tint: tint * 1.5, sy: uy }); continue; }
          for (let x = x0; x < x1 - 0.01; x += 2) at(x).put(frame, M(st.row), { x, y, z, tint: tint * tread, sy: uy });
          const last = blocks[blocks.length - 1];
          if (last && Math.abs(last[1] - x0) < 0.01) last[1] = x1; else blocks.push([x0, x1]);
        }
        ur.push({ y: y + HIP.y * uy, z: z + HIP.z, row: k * 5 / Math.max(5, up.rows - 1), blocks, shade: tint * 0.9 });
      }
      emitSeats(frame, L, ur, { end: true, chunk, fill: up.fill ?? 0.82 });
      ztop = z0 - up.rows * TREAD; ytop = y0 + (up.rows - 1) * UR;
      for (let x = 0; x < L - 0.01; x += 2) at(x).put(frame, L - x < 1.99 ? half('back_wall') : M('back_wall'), { x, y: ytop + UR, z: ztop, tint: 0.72 });
      for (let x = 0; x < L - 0.01; x += 6) { const w = Math.min(6, L - x), h = ytop + UR + 2.4; at(x).quad(frame, [[x + w, 0, ztop - 0.2], [x, 0, ztop - 0.2], [x, h, ztop - 0.2], [x + w, h, ztop - 0.2]], [[w / 3, 0], [0, 0], [0, h / 1.5], [w / 3, h / 1.5]], 4, [0.7, 0.7, 1, 1]); }
      for (const [x, s] of [[0, -1], [L, 1]]) {                             // side walls of the upper tier
        for (let k = 0; k < up.rows; k++) secs[s < 0 ? 0 : nSec - 1].put(frame, M('end_row'), { x, y: y0 + k * UR, z: z0 - k * TREAD, sy: uy, mirror: s > 0 });
        sideWall(secs[s < 0 ? 0 : nSec - 1], frame, x, s, zu, ztop, 0, () => y0 + (up.rows - 1) * UR - 1);
      }
      if (up.led !== false) for (let x = 2; x < L; x += 4) anchors.led.push({ frame, x, y: y0 - 0.12, z: z0 + 0.012 });
      H = ytop + UR + 2.4; D = -ztop;
    }
    // roof
    if (spec.roof) {
      const R = spec.roof, id = R.id || st.roof, spans = R.spans || [[0, L]], zR = ztop, yR = ytop;
      for (const [a, b] of spans) {
        for (let x = a; x < b - 3.9; x += 4) at(x).put(frame, M(id), { x, y: yR + (R.y || 0), z: zR, over: true });
        at(b - 0.1).put(frame, post(id), { x: b, y: yR + (R.y || 0), z: zR, over: true });
        for (let x = a + 4; x < b; x += 8) { const m = frame.matrix(x, yR + (st.roofTop || 5), zR + 3); anchors.roofs.push([m.elements[12], m.elements[13], m.elements[14]]); }
        if (R.led) for (let x = a + 2; x < b; x += 4) anchors.led.push({ frame, x, y: yR + (R.y || 0) + 4.66, z: zR + 5.76 });      // a light strip along the front edge of the roof (roof_steel: 4.7 m up, 5.6 m out)
      }
      H = Math.max(H, yR + (st.roofTop || 5)); D += 1;
    }
    // free ends
    for (const [x, s, free] of [[0, -1, spec.freeL], [L, 1, spec.freeR]]) if (free) {
      const sec = secs[s < 0 ? 0 : nSec - 1];
      for (let k = 0; k < rows; k++) sec.put(frame, M('end_row'), { x, y: floorOf(k), z: -k * TREAD, sy: ry, mirror: s > 0 });
      sideWall(sec, frame, x, s, 0, zb, 0, (z) => floorOf(Math.min(rows - 1, Math.round(-z / TREAD - 0.5))) - 1);
    }
    // apron between boards and parapet
    if (!near) for (let x = 0; x < L - 0.01; x += 4) { const w = Math.min(4, L - x), a = F.apron ?? 1.25; at(x).quad(frame, [[x, 0.03, a], [x + w, 0.03, a], [x + w, 0.03, 0], [x, 0.03, 0]], [[0, 0], [w / 2, 0], [w / 2, a], [0, a]], TILES.indexOf(st.apron || 'step'), [0.95, 0.95, 0.5, 0.5]); }
    // cloth over the parapet
    dressFront(run, at, cols);
    for (let x = 3; x < L; x += 6) { const m = frame.matrix(x, 1.4, 0.05); anchors.fronts.push([m.elements[12], m.elements[13], m.elements[14]]); }
    secs.forEach((s) => sections.push({ sec: s, side: run.side, frame, depth: D, top: H, chunk }));
    run.secs = secs; run.at = at;
  }

  const halves = new Map();
  /** a 1 m wide module: the 2 m one squeezed (parapet / back wall behind a stair) */
  function half(id) {
    if (!halves.has(id)) { const m = M(id); halves.set(id, m && { prims: m.prims.map((p) => { const pos = p.pos.slice(), uv = p.uv.slice(); for (let i = 0; i < pos.length; i += 3) pos[i] = pos[i] > 0.3 ? pos[i] - 1 * Math.min(1, pos[i] / 2) : pos[i]; for (let i = 0; i < uv.length; i += 2) uv[i] *= 0.5; return { ...p, pos, uv }; }) }); }
    return halves.get(id);
  }

  function sideWall(sec, frame, x, s, z0, z1, y0, topAt) {
    for (let z = z0; z > z1 + 0.01; z -= TREAD) {
      const t = topAt(z - TREAD / 2), b = Math.max(z1, z - TREAD);
      if (t <= y0 + 0.02) continue;
      const q = [[x, y0, b], [x, y0, z], [x, t, z], [x, t, b]], uv = [[-b / 3, 0], [-z / 3, 0], [-z / 3, t / 1.5], [-b / 3, t / 1.5]];
      if (s > 0) { q.reverse(); uv.reverse(); }
      sec.quad(frame, q, uv, 4, s > 0 ? [0.85, 0.85, 0.6, 0.6] : [0.6, 0.6, 0.85, 0.85]);
    }
  }

  /** 12 m blocks: tifo pictures and the pre-goal lean work per stand matrix */
  function emitSeats(frame, L, rows, extra) {
    const n = Math.max(1, Math.round(L / 12)), w = L / n;
    for (let i = 0; i < n; i++) {
      const a = i * w, b = a + w, mid = (a + b) / 2;
      seatStand(frame.matrix(mid, 0, 0), rows.map((r) => ({ ...r, blocks: r.blocks.map(([p, q]) => [Math.max(p, a) - mid, Math.min(q, b) - mid]).filter(([p, q]) => q - p > 0.3) })), extra);
    }
  }

  function corner(s) {
    const sp = plan.corner, rows = sp.rows, sec = new Section('stands:corner' + (s < 0 ? 'L' : 'R'));
    const cx = s * (F.x - F.r), cz = -(F.z - F.r), h = Math.PI / 4 / WEDGES, chunk = s < 0 ? 0 : 1;
    const frames = [];
    for (let i = 0; i < WEDGES; i++) frames.push(wedgeFrame(cx, cz, s * (2 * i + 1) * h, h, F.r));
    const roofed = !!sp.roof;
    for (const fr of frames) {
      const seatRows = [];
      for (let k = 0; k < rows; k++) {
        const y = floorOf(k), z = -k * TREAD, w = fr.chord(z + HIP.z), n = Math.max(1, Math.floor((w - 0.12) / 0.5));
        sec.put(fr, M(st.row), { y, z, len: 2, tint: shadeAt(k, rows, roofed) * tread, sy: ry });
        seatRows.push({ y: y + HIP.y * ry, z: z + HIP.z + 0.04, row: k * 5 / Math.max(5, rows - 1), blocks: [[-n * 0.25, n * 0.25]], shade: shadeAt(k, rows, roofed) });
      }
      seatStand(fr.matrix(0, 0), seatRows, { end: true, chunk, fill: sp.fill ?? st.fill ?? 0.96 });
      sec.put(fr, M(st.para), { len: 2, tint: st.paraTint || 1 });
      if (st.foot) sec.put(fr, M(st.foot), { len: 2 });
      const top = floorOf(rows - 1), zb = -rows * TREAD, id = sp.back || st.back;
      sec.put(fr, M(id), { y: top + RISE, z: zb, len: 2, tint: roofed ? 0.75 : 1 });
      const bh = id === 'back_wall' ? 2.4 : 1.1, w = fr.chord(zb), H = top + RISE + bh;
      sec.quad(fr, [[1, 0, zb - 0.2], [0, 0, zb - 0.2], [0, H, zb - 0.2], [1, H, zb - 0.2]], [[w / 3, 0], [0, 0], [0, H / 1.5], [w / 3, H / 1.5]], 4, [0.7, 0.7, 1, 1]);
      sec.quad(fr, [[0, 0.03, F.apron ?? 1.25], [1, 0.03, F.apron ?? 1.25], [1, 0.03, 0], [0, 0.03, 0]], F.apron ? [[0, 0], [fr.chord(F.apron) / 2, 0], [fr.chord(0) / 2, F.apron], [0, F.apron]] : [[0, 0], [0.5, 0], [0.5, 1], [0, 1]], TILES.indexOf(st.apron || 'step'), [0.95, 0.95, 0.5, 0.5]);
      if (sp.roof) sec.put(fr, M(sp.roof.id || st.roof), { y: top, z: zb, len: 4, over: true });
    }
    const H = floorOf(rows - 1) + (sp.roof ? 5 : 3);
    sections.push({ sec, side: s < 0 ? 'cornerL' : 'cornerR', frame: straightFrame(s * F.x, 0, 0, s), corner: [cx, cz, F.r], depth: rows * TREAD + 1, top: H, chunk });
    if (sp.screen) {
      const mid = wedgeFrame(cx, cz, s * Math.PI / 4, h, F.r), d = rows * TREAD + 1.4, y = sp.screen.y ?? floorOf(rows - 1) - 1.4;
      sec.put(mid, M('screen'), { loose: true, y, z: -d });
      anchors.screens.push(mid.matrix(y, -d));
    }
    return { sec, frames };
  }

  /** banners over the parapet and flags on the back rail, one letter of cloth.seq per block of seats: L long banner · s short ones · - nothing */
  function dressFront(run, at, cols) {
    const b = plan.cloth || {}, near = run.side === 'near', e = run.side === 'endL' ? -1 : run.side === 'endR' ? 1 : 0, seq = b.seq || '';
    const clubAt = (x) => { if (e) return e > 0 ? 0 : 1; const o = [0, 0, 0]; run.frame.pos(x, 0, 0, o); return o[0] > 0 ? 0 : 1; };
    const blocks = [];
    for (const { c, x0, x1 } of cols) { const l = blocks[blocks.length - 1]; if (c === 'S') { if (l && Math.abs(l[1] - x0) < 0.01) l[1] = x1; else blocks.push([x0, x1]); } }
    blocks.forEach(([x0, x1], i) => {
      const c = seq ? seq[(i + (e ? 1 : 0)) % seq.length] : '-', y = 1.15;
      if (!near && c === 'L' && x1 - x0 >= 4) {
        at(x0).put(run.frame, M('banner_l'), { x: x0 + 0.05, y, z: b.z ?? 0.07, ban: clubAt(x0) });
        if (x1 - x0 >= 10) at(x1 - 4).put(run.frame, M('banner_l'), { x: x1 - 4.05, y, z: b.z ?? 0.07, ban: clubAt(x0) });
        if (x1 - x0 >= 6) at(x0 + 4).put(run.frame, M('banner_s'), { x: x0 + 4 + (x1 - x0 >= 10 ? (x1 - x0 - 10) / 2 : 0), y, z: b.z ?? 0.07, ban: clubAt(x0) });
      } else if (!near && c === 's') for (let x = x0; x < x1 - 1.9; x += 4) at(x).put(run.frame, M('banner_s'), { x, y, z: b.z ?? 0.07, ban: clubAt(x) });
      if (b.flags && !near && i % b.flags[0] === b.flags[1]) at(x0).put(run.frame, M('flag'), { x: (x0 + x1) / 2, y: floorOf(run.spec.rows - 1) + 0.5, z: -run.spec.rows * TREAD + 0.15, ban: clubAt(x0), yaw: (rnd() - 0.5) * 0.7, scale: 1.25 });
    });
  }

  const runs = runsOf(plan);
  runs.forEach(straight);
  const corners = plan.corner ? [corner(-1), corner(1)] : [];

  // ── loose pieces: people at the boards, lamps, masts … [module, side, x, z, yaw, scale, y] (x along the run's front, z towards the pitch)
  const bySide = {};
  for (const r of runs) (bySide[r.id] = bySide[r.id] || []).push(r);
  const world = straightFrame(0, 0, 1, 0);
  for (const [id, x, z, yaw = 0, scale = 1, y = 0] of plan.loose || []) {
    // people are drawn by crowd.js, like everybody else in the ground: painted figures, no extra draw call. The camera gets its operator
    if (PEOPLE.has(id)) anchors.staff.push({ role: id, x, z, y, yaw });
    const seated = id.startsWith('photo') || (id === 'ballkid' && Math.abs(x) > 24);      // the children behind the goals are seen from above: they need a seat
    if (PEOPLE.has(id) && !seated) continue;
    if (id === 'tvcam') { if (lite) continue; anchors.staff.push({ role: 'camop', x: x - 0.62 * Math.sin(yaw), z: z - 0.62 * Math.cos(yaw), y: y + 0.3, yaw }); }
    // nearest section by position, so that it hides and culls with it
    let best = null, bd = 1e9;
    for (const s of sections) {
      const o = s.corner ? [s.corner[0], 0, s.corner[1]] : [0, 0, 0];
      const d = s.corner ? (Math.abs(x) > s.corner[0] * Math.sign(s.corner[0]) && Math.sign(x) === Math.sign(s.corner[0]) && z < s.corner[1] ? -1 : 1e6) : s.side === 'far' ? (z < -12 && Math.abs(x) <= 24.5 ? Math.abs(x - secMid(s)) * 0.01 : 1e5) : s.side === 'near' ? (z > 15 ? 0 : 1e5) : (Math.sign(x) === (s.side === 'endR' ? 1 : -1) ? 0.5 : 1e5);
      if (d < bd) { bd = d; best = s; }
      void o;
    }
    if (best && PEOPLE.has(id)) gearCase(best.sec, x, z, yaw, id === 'ballkid' ? 0.8 : 1);
    else if (best) best.sec.put(world, M(id), { x, z, y, yaw, scale, ban: x > 0 ? 0 : 1 });
  }
  /** the case a photographer or a ball child sits on, with the soft shade it throws on the floor: 12 triangles */
  function gearCase(sec, x, z, yaw, k = 1) {
    const c = Math.cos(yaw), n = Math.sin(yaw), P = (px, py, pz) => [x + px * c + pz * n, py, z - px * n + pz * c], uv = [[0, 0], [1, 0], [1, 1], [0, 1]];
    const w = 0.24, h = 0.42 * k, a = -0.30, b = 0.10, q = (p, s) => sec.quad(world, p, uv, T_FLAT, s);
    q([P(-w, h, b), P(w, h, b), P(w, h, a), P(-w, h, a)], [0.16, 0.16, 0.2, 0.2]);
    q([P(-w, 0, b), P(w, 0, b), P(w, h, b), P(-w, h, b)], [0.05, 0.05, 0.10, 0.10]);
    q([P(w, 0, a), P(-w, 0, a), P(-w, h, a), P(w, h, a)], [0.05, 0.05, 0.10, 0.10]);
    q([P(w, 0, b), P(w, 0, a), P(w, h, a), P(w, h, b)], [0.05, 0.05, 0.08, 0.08]);
    q([P(-w, 0, a), P(-w, 0, b), P(-w, h, b), P(-w, h, a)], [0.05, 0.05, 0.08, 0.08]);
    q([P(-0.36, 0.045, 0.42), P(0.36, 0.045, 0.42), P(0.32, 0.045, -0.4), P(-0.32, 0.045, -0.4)], [0.05, 0.05, 0.03, 0.03]);
  }
  function secMid(s) { const i = Number(s.sec.name.slice(-1)); const r = runs.find((q) => q.secs && q.secs.includes(s.sec)); if (!r) return 0; const n = r.secs.length; return r.x + r.len * ((Number.isFinite(i) && n > 1 ? i : 0) + 0.5) / n; }

  // ── meshes ──
  const uniforms = { uClub: { value: [new THREE.Color('#2F62C8'), new THREE.Color('#F2F2F2'), new THREE.Color('#C83A32'), new THREE.Color('#F2F2F2')] }, uGlow: { value: new THREE.Vector2((plan.glow ?? 1) * (night === 'dusk' ? 1.4 : night ? 1.8 : 1), night === 'dusk' ? 0.08 : night || pitch.look.sky.stars ? 0.12 : 0.05) } };
  const mat = standMaterial(tex, uniforms);
  const group = new THREE.Group();
  group.name = 'stands';
  const kept = stash('stands:parts');                       // the sections: seen by whoever asks (visible · geometry), drawn as one below
  group.add(kept);
  let tris = 0;
  for (const s of sections) {
    tris += s.sec.tris;
    const mesh = new THREE.Mesh(s.sec.geometry(), mat);
    mesh.renderOrder = 0.5;   // behind the players and the people in the seats, before the sky: hidden pixels are not shaded
    mesh.name = s.sec.name;
    mesh.castShadow = false; mesh.receiveShadow = false;
    mesh.matrixAutoUpdate = false;
    kept.add(mesh);
    s.mesh = mesh; s.low = s.sec.low;
    const P = mesh.geometry.attributes.position.array;
    s.prof = outline(s, P);                                                   // the whole section
    s.rows = s.sec.over.length ? outline(s, P, s.sec.over) : s.prof;          // without its roof
    s.sec = null;
  }
  const one = mergeSections(sections, mat, uniforms);
  group.add(one);

  // ── nothing may hide the ball ──
  let crowdBy = null;
  const dir = new THREE.Vector3();
  const hidden = { endL: false, endR: false, near: false, far: false };
  /** metres behind the front line (corners: beyond the inner radius, inside the quarter; -1 = not behind it) */
  function behind(s, x, z) {
    if (s.corner) {
      const ax = (x - s.corner[0]) * Math.sign(s.corner[0]), az = -(z - s.corner[1]);
      return ax > -1 && az > -1 ? Math.hypot(Math.max(0, ax), Math.max(0, az)) - s.corner[2] : -1;
    }
    const f = s.frame;
    return -((x - f.ox) * f.nx + (z - f.oz) * f.nz);
  }
  /** side view of a section: [depth, highest point there, …] in half metres */
  function outline(s, P, skip = null) {
    const top = [];
    for (let i = 0; i < P.length; i += 3) {
      if (skip && skip.some(([a, b]) => i >= a && i < b)) continue;
      const k = Math.max(0, Math.floor(behind(s, P[i], P[i + 2]) * 2)); if (!(top[k] >= P[i + 1])) top[k] = P[i + 1];
    }
    const out = [];
    for (let k = 0, h = 0; k < top.length; k++) { h = Math.max(h * 0.999, top[k] || 0); out.push(k / 2, h); }
    return out;
  }
  /** is the camera in this section, under it, or behind it and too low to see the whole pitch over it? */
  function camInside(s, p, prof = s.prof) {
    const d = behind(s, p.x, p.z);
    if (d <= -0.45) return false;
    const reach = 1.5;                                    // from the front line to the nearest edge of the pitch: the steepest look over the stand
    for (let i = 0; i < prof.length && prof[i] < d + 1; i += 2) if (prof[i + 1] + 0.8 > p.y * (prof[i] + reach) / (d + reach)) return true;
    return false;
  }
  const api = {
    group, anchors, sections, uniforms, texture: tex,
    stats: { tris, sections: sections.length, stands: anchors.stand.length, textureMB: textureBytes(tex) / 1048576 },
    /** per frame: a section the camera is in, under or behind goes, with its spectators; if only the roof is in the way, only the roof goes; the near side shows only to a camera that looks away from the far side */
    update(camera, crowd = null) {
      if (!camera) return;
      const p = camera.position;
      camera.getWorldDirection(dir);
      hidden.endL = hidden.endR = hidden.far = false;
      hidden.near = dir.z < 0.2;
      for (const s of sections) {
        if (s.corner) continue;
        if (camInside(s, p, s.rows)) hidden[s.side] = true;
      }
      for (const s of sections) {
        const bare = s.rows !== s.prof && camInside(s, p);                      // only the roof is in the way: the rows and the people under it stay
        if (bare !== !!s.bare) { s.bare = bare; s.mesh.geometry.setDrawRange(s.from, bare ? s.low : s.full); }
        if (s.corner) s.mesh.visible = !camInside(s, p, s.rows) && !(s.side === 'cornerL' ? hidden.endL : hidden.endR) && !hidden.far;
        else s.mesh.visible = !hidden[s.side];
      }
      if (crowd && crowd.group) {
        if (!crowdBy || crowdBy.crowd !== crowd) crowdBy = { crowd, list: crowd.group.children.map((m) => { const k = /^crowd:people:(\d+)/.exec(m.name); return [m, k ? Number(k[1]) : -1]; }) };
        for (const [m, c] of crowdBy.list) if (c >= 0) m.visible = c === 0 ? !hidden.endL : c === 1 ? !hidden.endR : c >= 6 ? !hidden.near : !hidden.far;
      }
    },
    /** palette = teamcolors.js teamPalette(match); homeSign = crowd.homeSign (which end is team 0's) */
    setTeams(palette, homeSign = 1) {
      if (!palette) return;
      const a = homeSign >= 0 ? 0 : 1, c = uniforms.uClub.value;
      c[0].copy(palette.main[a]); c[1].copy(palette.second[a]); c[2].copy(palette.main[1 - a]); c[3].copy(palette.second[1 - a]);
    },
    info() { return { ...api.stats, hidden: Object.keys(hidden).filter((k) => hidden[k]), bare: sections.filter((q) => q.bare).map((q) => q.mesh.name) }; },
    dispose() { one.geometry.dispose(); mat.dispose(); tex.dispose(); },
  };
  return api;
}

/**
 * every section in one mesh and one draw call (ARCHITECTURE 17.7). The section meshes keep their place in the tree and their slice of the
 * shared buffers (for rays and for update()), a number per part switches them on and off in the shader
 */
function mergeSections(sections, mat, uniforms) {
  let nv = 0, ni = 0;
  for (const s of sections) { const g = s.mesh.geometry; nv += g.attributes.position.count; ni += g.index.count; }
  const pos = new Float32Array(nv * 3), nor = new Int8Array(nv * 4), sh = new Uint8Array(nv * 4), aT = new Float32Array(nv * 3), idx = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
  const g = new THREE.BufferGeometry(), parts = [];
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true));
  g.setAttribute('aShade', new THREE.BufferAttribute(sh, 4, true)); g.setAttribute('aT', new THREE.BufferAttribute(aT, 3));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  let v = 0, i = 0;
  sections.forEach((s, k) => {
    const q = s.mesh.geometry, A = q.attributes, X = q.index.array, sphere = q.boundingSphere.clone();
    pos.set(A.position.array, v * 3); nor.set(A.normal.array, v * 4); sh.set(A.aShade.array, v * 4); aT.set(A.aT.array, v * 3);
    for (let j = 0; j < A.position.count; j++) sh[(v + j) * 4 + 3] += k * 2;
    for (let j = 0; j < X.length; j++) idx[i + j] = X[j] + v;
    s.from = i; s.full = X.length;
    const own = s.mesh.geometry = new THREE.BufferGeometry();
    for (const name in g.attributes) own.setAttribute(name, g.attributes[name]);
    own.setIndex(g.index); own.setDrawRange(s.from, s.full);
    own.boundingSphere = sphere; own.boundingBox = new THREE.Box3().setFromCenterAndSize(sphere.center, new THREE.Vector3().setScalar(sphere.radius * 2));
    parts.push({ sphere, shown: () => s.mesh.visible }, { sphere, shown: () => s.mesh.visible && !s.bare });
    v += A.position.count; i += X.length;
  });
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 60);
  const shown = new Shown(parts, 64), mesh = new THREE.Mesh(g, mat);
  uniforms.uShow = { value: shown.on };
  mesh.name = 'stands:all';
  mesh.renderOrder = 0.5;
  mesh.frustumCulled = false; mesh.matrixAutoUpdate = false;
  mesh.raycast = () => {};                                                    // rays meet the sections
  mesh.onBeforeRender = (r, s, camera) => { shown.test(camera); };
  return mesh;
}

/** plan.tone = { prop: factor }: a landmark that burns out white in this light, darker, most of all on its upward faces */
function tone(props, plan) {
  for (const id in plan.tone || {}) {
    const rec = props.placed.get(id);
    for (const mesh of rec ? rec.meshes : []) {
      const g = mesh.geometry.clone(), a = g.attributes.color, n = g.attributes.normal;
      if (!a || !n) continue;
      const out = new Float32Array(a.count * 3);
      for (let i = 0; i < a.count; i++) { const k = 1 - (1 - plan.tone[id]) * (0.75 + 0.25 * Math.max(0, n.getY(i))); out[i * 3] = a.getX(i) * k; out[i * 3 + 1] = a.getY(i) * k; out[i * 3 + 2] = a.getZ(i) * k * k; }
      g.setAttribute('color', new THREE.BufferAttribute(out, 3));
      mesh.geometry = g;
    }
  }
}

/** the red rail and grey back of the stock board frame (fence.glb) in this ground's own colours: a copy of the geometry, no new draw call */
export function paintFences(props, plan) {
  if (props && props.placed) tone(props, plan);
  const rec = props && props.placed && props.placed.get('fence');
  if (!rec || !plan.board) return;
  const rail = new THREE.Color(plan.board[0]), body = new THREE.Color(plan.board[1]), c = new THREE.Color();
  for (const mesh of rec.meshes) {
    const g = mesh.geometry.clone(), a = g.attributes.color;
    if (!a) continue;
    const out = new Float32Array(a.count * 3);
    for (let i = 0; i < a.count; i++) {
      c.setRGB(a.getX(i), a.getY(i), a.getZ(i));
      const lum = 0.3 * c.r + 0.6 * c.g + 0.1 * c.b;
      if (c.r > 1.8 * Math.max(c.g, 1e-3) && c.r > 0.15) c.copy(rail).multiplyScalar(0.75 + 0.5 * Math.min(1, c.r)); else c.copy(body).multiplyScalar(0.6 + 0.6 * Math.min(1, lum * 1.5));
      c.toArray(out, i * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(out, 3));
    mesh.geometry = g;
    if (mesh.material && mesh.material.color) mesh.material.color.set('#FFFFFF');
  }
}

/** plan.loose words that are people (crowd.js STAFF): anchors.staff, not a module */
const PEOPLE = new Set(['photo_kneel', 'photo_sit', 'ballkid', 'steward', 'coach', 'sub']);
