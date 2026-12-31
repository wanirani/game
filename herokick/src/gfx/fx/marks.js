// src/gfx/fx/marks.js — pitch marks (STADIUM_SPEC 7.1–7.3). Owner gfx-fx (loaded lazily by decals.js, not title-path code).
//# allFunctionsCalledOnLoad
// One InstancedMesh for every mark kind: footprints · skids · scorch · cracks · craters / divots · splash / wet, in partitioned rings
// whose sizes follow the tier (total = maxDecals × 2). A seeded 512×384 atlas of 12 cells (10 used) is generated once.
// The last two cells are signs of the career abilities: a lightning bolt and a fan of torn turf (abilityfx.js).
// Fades run in the shader from uTime (world time: marks freeze with hit-stop / time-stop), so steady frames cost no CPU and no upload.
// Blending is multiplicative (dst × mix(1, tint, a)), so marks follow the pitch lighting (dims, gold, night) without a lit shader;
// light marks (frost scratches, ash, splash rings) use tints above 1 with alpha capped so a × tint ≤ 1.
// Tints come from look.ground per pitch. Seeded hashes only (no Math.random). No per-frame allocation.

import * as THREE from '../three.js';

const ATW = 512, ATH = 384, CELL = 128;
// cells
const FOOT = 0, SKID = 1, SCORCH = 2, STAR = 3, CRATER = 4, DIVOT = 5, WET = 6, LONG = 7, BOLT = 8, FAN = 9;
// rings: footprints · skids · scorch · cracks · craters/divots · splash/wet — [low 32, mid 64, high 128, ultra 192]
const CAPS = { 32: [0, 4, 8, 12, 6, 2], 64: [24, 8, 10, 12, 6, 4], 128: [56, 16, 16, 20, 12, 8], 192: [88, 24, 24, 28, 18, 10] };
const R_FOOT = 0, R_SKID = 1, R_SCORCH = 2, R_CRACK = 3, R_CRATER = 4, R_WET = 5;
const Y = 0.024;

// per surface: which marks exist, lives (s) and tints (multipliers, > 1 = lighter). null = none on this surface
// crack: null on soft ground (grass, dirt, sand, dune) — a legacy addCrack (impacts, hazards) ploughs a furrow there instead (V10:
// stone-like branching cracks read wrong on sand); their scorch is a lighter sooty patch, not a near-black stain.
const SURF = {
  grass: { foot: null, skid: [8, 0.5, 0.46, 0.3], scorch: [0.42, 0.38, 0.32], star: null, crater: [10, 'divot', 0.55, 0.5, 0.36], crack: null, furrow: [0.56, 0.5, 0.36] },
  dirt: { foot: [4, 0.6, 0.52, 0.44], skid: [8, 0.58, 0.5, 0.42], scorch: [0.5, 0.44, 0.4], star: null, crater: [8, 'crater', 0.74, 0.68, 0.6], crack: null, furrow: [0.66, 0.58, 0.5] },
  sand: { foot: [5, 0.62, 0.56, 0.46], skid: [8, 0.66, 0.58, 0.46], scorch: [0.55, 0.52, 0.5], star: null, crater: [9, 'crater', 0.8, 0.75, 0.66], crack: null, furrow: [0.72, 0.65, 0.54], wet: [0.62, 0.64, 0.7] },
  dune: { foot: [5, 0.62, 0.56, 0.44], skid: [8, 0.66, 0.58, 0.44], scorch: [0.55, 0.52, 0.5], star: null, crater: [9, 'crater', 0.8, 0.75, 0.66], crack: null, furrow: [0.72, 0.65, 0.52] },
  regolith: { foot: [14, 0.4, 0.41, 0.47], skid: [10, 0.5, 0.5, 0.55], scorch: [0.34, 0.33, 0.34], star: null, crater: [20, 'crater', 0.5, 0.5, 0.56], crack: [0.42, 0.42, 0.45] },
  ice: { foot: null, skid: [10, 1.55, 1.6, 1.7], scorch: [0.72, 0.84, 1.0], star: [12, 1.6, 1.65, 1.75], crater: null, crack: [1.55, 1.6, 1.7], hot: true },
  basalt: { foot: [3, 1.5, 1.45, 1.42], skid: [6, 1.45, 1.4, 1.38], scorch: [0.4, 0.34, 0.32], star: [10, 0.35, 0.3, 0.3], crater: null, crack: [0.35, 0.3, 0.3], hiOnlyFoot: true },
  stone: { foot: null, skid: [3, 0.82, 0.8, 0.78], scorch: [0.36, 0.33, 0.3], star: [10, 0.45, 0.43, 0.4], crater: null, crack: [0.45, 0.43, 0.4] },
};

// normalise once: [life, r, g, b] → { life, t: [r, g, b] } · crater [life, kind, r, g, b] → { life, kind, t } · colour-only → { t }
for (const k in SURF) {
  const S = SURF[k];
  for (const f of ['foot', 'skid', 'star']) if (S[f]) S[f] = { life: S[f][0], t: S[f].slice(1) };
  if (S.crater) S.crater = { life: S.crater[0], kind: S.crater[1], t: S.crater.slice(2) };
}

const VERT = /* glsl */`
attribute vec4 aD;                // cell, t0, life, fadeIn
uniform float uTime;
varying vec2 vUv;
varying vec3 vTint;
varying float vA, vFog;
void main() {
  float age = uTime - aD.y, life = aD.z;
  if (age < 0.0 || age > life || life <= 0.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  float cell = aD.x;
  vUv = vec2((mod(cell, 4.0) + position.x + 0.5) * 0.25, (floor(cell / 4.0) + position.z + 0.5) / 3.0);
  vTint = instanceColor;
  vA = smoothstep(0.0, max(0.01, aD.w), age) * (1.0 - smoothstep(0.75 * life, life, age));
  vec4 mv = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
  vFog = -mv.z;
  gl_Position = projectionMatrix * mv;
}`;

const FRAG = /* glsl */`
uniform sampler2D uAtlas;
uniform float fogNear, fogFar;
varying vec2 vUv;
varying vec3 vTint;
varying float vA, vFog;
void main() {
  vec4 t = texture2D(uAtlas, vUv);
  float a = t.a * vA * (1.0 - smoothstep(fogNear, fogFar, vFog));
  if (a < 0.004) discard;
  // R = tint weight, G = rim highlight (pushes toward a lighter mark)
  vec3 m = mix(vec3(1.0), vTint, t.r) * (1.0 + 0.45 * t.g);
  m = min(m, vec3(0.999 / max(a, 0.001)));
  gl_FragColor = vec4(m, 1.0);
  #include <colorspace_fragment>
  gl_FragColor = vec4(gl_FragColor.rgb * a, a);
}`;

function mulberry(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const hash = (a, b) => { let h = (a * 374761393 + b * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** the bolt's corners in its cell (u, v): the same shape as BOLT in abilityfx.js, cell width = 0.6 × length */
const ZIG = [[0.767, 0.03], [0.167, 0.44], [0.7, 0.5], [0.267, 0.97]];

/** seeded atlas: 10 cells of 128², R = tint weight, G = rim highlight, A = coverage */
/** 자국 질감의 화소를 한 줄씩 칠한다 → { data, y 다음 줄, row(y) } */
function painter(seed) {
  const rnd = mulberry(seed);
  const data = new Uint8Array(ATW * ATH * 4);
  const noise = new Float32Array(64 * 64);
  for (let i = 0; i < noise.length; i++) noise[i] = rnd();
  const nz = (x, y) => {                          // value noise on a 64² lattice, x/y in lattice units
    const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
    const g = (a, b) => noise[((b & 63) << 6) | (a & 63)];
    const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
    return (g(xi, yi) * (1 - u) + g(xi + 1, yi) * u) * (1 - v) + (g(xi, yi + 1) * (1 - u) + g(xi + 1, yi + 1) * u) * v;
  };
  const rays = [];
  for (let k = 0; k < 6; k++) rays.push(k * Math.PI / 3 + (rnd() - 0.5) * 0.5);
  const put = (cell, x, y, r, g, a) => {
    const px = (cell % 4) * CELL + x, py = Math.floor(cell / 4) * CELL + y, o = (py * ATW + px) * 4;
    data[o] = Math.round(Math.min(1, Math.max(0, r)) * 255); data[o + 1] = Math.round(Math.min(1, Math.max(0, g)) * 255);
    data[o + 2] = 0; data[o + 3] = Math.round(Math.min(1, Math.max(0, a)) * 255);
  };
  const row = (y) => {
    for (let x = 0; x < CELL; x++) {
      const u = (x + 0.5) / CELL, v = (y + 0.5) / CELL;     // v = 1 is the mark's forward end (+local z)
      const cx = u - 0.5, cy = v - 0.5, r = Math.hypot(cx, cy) * 2, ang = Math.atan2(cy, cx);
      const n1 = nz(u * 12, v * 12), n2 = nz(u * 30 + 9, v * 30 + 3);
      // 0 footprint: forefoot + heel, tread bars, raised rim
      {
        const fore = Math.hypot((cx) / 0.3, (v - 0.68) / 0.27), heel = Math.hypot(cx / 0.24, (v - 0.24) / 0.18);
        const d = Math.min(fore, heel);
        const tread = 0.9 + 0.1 * Math.sign(Math.sin(v * 46));
        const a = sstep(1.05, 0.85, d) * (0.85 + 0.15 * n2);
        put(FOOT, x, y, tread, sstep(0.8, 1.0, d) * sstep(1.25, 1.0, d), a);
      }
      // 1 skid strip: streaks along v, tapered start, ragged edges
      {
        const edge = 0.36 + 0.08 * (nz(v * 18, 2) - 0.5);
        const w = Math.abs(cx);
        const streak = 0.65 + 0.35 * nz(u * 40, v * 3);
        const a = sstep(edge + 0.06, edge - 0.04, w) * sstep(0.0, 0.12, v) * (0.75 + 0.25 * n1);
        put(SKID, x, y, streak, sstep(edge - 0.08, edge, w) * 0.8, a);
      }
      // 2 scorch: irregular blot with soot noise
      {
        const edge = 0.78 + 0.2 * (nz(Math.cos(ang) * 3 + 5, Math.sin(ang) * 3 + 5) - 0.5) * 2;
        const a = sstep(edge, edge * 0.55, r) * (0.7 + 0.3 * n2);
        put(SCORCH, x, y, 0.75 + 0.25 * n1, 0, a);
      }
      // 3 crack star: 6 jagged rays + small centre pit
      {
        let m = 0;
        for (let k = 0; k < 6; k++) {
          const ra = rays[k], len = 0.55 + 0.4 * hash(k, 3);
          const along = (cx * Math.cos(ra) + cy * Math.sin(ra)) * 2, side = (-cx * Math.sin(ra) + cy * Math.cos(ra)) * 2;
          if (along < 0 || along > len) continue;
          const jag = (nz(along * 9 + k * 7, k) - 0.5) * 0.14 * along;
          const wdt = 0.035 * (1 - along / len) + 0.008;
          m = Math.max(m, sstep(wdt, wdt * 0.3, Math.abs(side - jag)));
        }
        m = Math.max(m, sstep(0.12, 0.05, r));
        put(STAR, x, y, 1, m * 0.4, m);
      }
      // 4 crater: dark rim ring, lighter core, speckled ejecta
      {
        const rim = sstep(0.62, 0.78, r) * sstep(0.98, 0.84, r);
        const core = sstep(0.66, 0.2, r);
        const ej = r > 0.9 && r < 1.0 && n2 > 0.72 ? 0.6 : 0;
        put(CRATER, x, y, Math.max(rim, ej), core * 0.9, Math.max(rim, core * 0.5, ej) * (0.85 + 0.15 * n1));
      }
      // 5 divot: torn turf blob, darker soil centre, clods around
      {
        const edge = 0.62 + 0.22 * (nz(Math.cos(ang) * 2.5 + 11, Math.sin(ang) * 2.5 + 2) - 0.5) * 2;
        const blob = sstep(edge, edge * 0.6, r);
        const clod = r > edge && r < 1 && n2 > 0.78 ? 0.8 : 0;
        put(DIVOT, x, y, 0.8 + 0.2 * n1, sstep(edge * 0.6, edge, r) * 0.6, Math.max(blob * (0.8 + 0.2 * n1), clod));
      }
      // 6 wet patch + splash ring
      {
        const ring = sstep(0.66, 0.76, r) * sstep(0.9, 0.8, r);
        const wet = sstep(0.95, 0.3, r) * (0.6 + 0.4 * n1);
        put(WET, x, y, wet, ring, Math.max(wet * 0.7, ring * 0.6));
      }
      // 7 long crack (legacy addCrack): jagged line along v with hairline branches
      {
        const path = (nz(v * 8, 4) - 0.5) * 0.3;
        const d = Math.abs(cx - path);
        const taper = Math.min(1, v / 0.12, (1 - v) / 0.12);
        const br = Math.abs(cx - path - (v % 0.25 - 0.125) * 1.6 * (hash(Math.floor(v * 4), 9) - 0.5)) < 0.018 && hash(Math.floor(v * 4), 5) > 0.4 ? 0.7 : 0;
        const m = Math.max(sstep(0.06, 0.015, d), br) * taper;
        put(LONG, x, y, 1, m * 0.3, m);
      }
      // 8 lightning bolt: a thick zigzag that tapers to the tip (distances in lengths, the cell is 0.6 as wide as long)
      {
        let d = 9;
        for (let k = 1; k < ZIG.length; k++) {
          const ax = ZIG[k - 1][0] * 0.6, ay = ZIG[k - 1][1], bx = ZIG[k][0] * 0.6 - ax, by = ZIG[k][1] - ay, px = u * 0.6 - ax, py = v - ay;
          const t = Math.min(1, Math.max(0, (px * bx + py * by) / (bx * bx + by * by)));
          d = Math.min(d, Math.hypot(px - bx * t, py - by * t));
        }
        const wd = 0.062 * (1.15 - 0.55 * v), a = sstep(wd, wd * 0.72, d) * (0.85 + 0.15 * n2);
        put(BOLT, x, y, 1, 0, a);
      }
      // 9 fan: seven torn furrows that open from the foot (v = 0) to the front
      {
        const fx = cx, fy = v - 0.02, rr = Math.hypot(fx, fy), th = Math.atan2(fx, fy), k = th / 0.62;
        const lane = Math.abs((((k + 1) * 3) % 1 + 1) % 1 - 0.5) * 2;                    // 0 on a furrow, 1 between two
        const ragged = 0.86 + 0.14 * nz(th * 9 + 20, 3);
        const a = Math.abs(k) > 1.12 ? 0 : sstep(0.72, 0.3, 1 - lane) * sstep(0.08, 0.2, rr) * sstep(ragged, ragged - 0.12, rr) * (0.65 + 0.35 * n1);
        put(FAN, x, y, 1, 0, a);
      }
    }
  };
  return { data, y: 0, row };
}
let half = null;      // 메뉴에서 쉬는 동안 칠하던 것
/** 메뉴에서 쉬는 동안 (scenes/warm.js): gap 의 틈마다 한 줄씩 미리 칠한다. 다 못 칠한 줄은 createMarks 가 마저 칠한다 */
export async function atlasAhead(gap) { const p = half = half || painter(7); while (p.y < CELL && await gap(3)) if (p.y < CELL) p.row(p.y++); }
function buildAtlas() {
  const p = half || painter(7); half = null;
  while (p.y < CELL) p.row(p.y++);
  const tex = new THREE.DataTexture(p.data, ATW, ATH, THREE.RGBAFormat);
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

/**
 * createMarks(total) → Marks
 * Marks = { mesh, setPitch(pitch, lowTier), setCap(total), add(ring, cell, x, z, yaw, w, l, tint[3], life, fadeIn) → slot,
 *   addCrack(x, z, a, len, sec), addScorch(x, z, d, sec), onEvent(ev, m, fx, kickUp) → bool, update(wdt), fill(), clear(), alive, dispose() }
 */
export function createMarks(total = 64) {
  const MAX = 192;
  const geo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);   // XZ plane, local +z = forward (v = 1)
  const aD = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4).setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('aD', aD);
  const atlas = buildAtlas();
  const uniforms = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uTime: { value: 0 }, uAtlas: { value: null } }]);
  uniforms.uAtlas.value = atlas;
  const mat = new THREE.ShaderMaterial({
    uniforms, vertexShader: VERT, fragmentShader: FRAG, fog: true, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.DstColorFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
  });
  const mesh = new THREE.InstancedMesh(geo, mat, MAX);
  mesh.name = 'fx:marks';
  mesh.userData.prewarm = true;           // 화질 단계가 바뀐 뒤의 경기에서도 막 뒤에서 짠다 (gfx/warmup.js)
  mesh.frustumCulled = false;
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  mesh.renderOrder = 1;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const D = aD.array;
  const white = new THREE.Color(1, 1, 1);
  for (let i = 0; i < MAX; i++) { D[i * 4 + 2] = -1; mesh.setColorAt(i, white); }
  mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
  const base = new Int16Array(6), size = new Int16Array(6), head = new Int16Array(6);
  const death = new Float32Array(MAX);
  const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _y = new THREE.Vector3(0, 1, 0), _c = new THREE.Color();
  let now = 0, lastDeath = -1, warm = 0, lo = MAX, hi = -1, surf = SURF.grass, lifeK = 1, total0 = 0, seq = 0, kickType = 'dust_puff';
  const stepN = new Uint8Array(64);
  // tracked skids: up to 4 (sliding tackles, and bodies pushed back by a hit — wake.js)
  const sk = [];
  for (let k = 0; k < 4; k++) sk.push({ pid: -1, slot: -1, x: 0, z: 0, yaw: 0, w: 0.5, t: 0, body: false });
  let skN = 0;

  function setCap(t) {
    const key = t >= 192 ? 192 : t >= 128 ? 128 : t >= 64 ? 64 : 32;
    if (key === total0) return;
    total0 = key;
    const caps = CAPS[key];
    let b = 0;
    for (let r = 0; r < 6; r++) { base[r] = b; size[r] = caps[r]; head[r] = 0; b += caps[r]; }
    mesh.count = b;
    lifeK = key === 32 ? 0.6 : 1;
    clear();
  }
  function touch(i) { if (i < lo) lo = i; if (i > hi) hi = i; }
  function writeMatrix(i, x, z, yaw, w, l) {
    _p.set(x, Y, z); _q.setFromAxisAngle(_y, yaw); _s.set(w, 1, l);
    _m.compose(_p, _q, _s);
    mesh.setMatrixAt(i, _m);
    touch(i);
  }
  /** one mark in ring r → slot (or −1 when the ring is empty on this tier) */
  function add(r, cell, x, z, yaw, w, l, tint, life, fadeIn = 0.08) {
    if (!size[r] || !tint) return -1;
    const i = base[r] + head[r];
    head[r] = (head[r] + 1) % size[r];
    const lf = life * lifeK;
    writeMatrix(i, x, z, yaw, w, l);
    _c.setRGB(tint[0], tint[1], tint[2]);
    mesh.setColorAt(i, _c);
    D[i * 4] = cell; D[i * 4 + 1] = now; D[i * 4 + 2] = lf; D[i * 4 + 3] = fadeIn;
    death[i] = now + lf;
    if (death[i] > lastDeath) lastDeath = death[i];
    for (let k = 0; k < sk.length; k++) if (sk[k].slot === i) sk[k].pid = -1;     // ring wrapped over a tracked skid
    return i;
  }
  // partial uploads: three clears an attribute's updateRanges once it has uploaded them. Frames can update without rendering
  // (stepUntil, quiet frames), so the dirty span grows until the renderer has consumed it, instead of replacing an unsent range.
  let pLo = MAX, pHi = -1;
  function range(attr, w) {
    const r = attr.updateRanges;
    if (r.length === 1) { r[0].start = pLo * w; r[0].count = (pHi - pLo + 1) * w; }
    else { attr.clearUpdateRanges(); attr.addUpdateRange(pLo * w, (pHi - pLo + 1) * w); }
    attr.needsUpdate = true;
  }
  function flush() {
    if (hi < lo) return;
    if (aD.updateRanges.length === 0) { pLo = lo; pHi = hi; }      // the last span was uploaded (or none yet)
    else { if (lo < pLo) pLo = lo; if (hi > pHi) pHi = hi; }
    range(mesh.instanceMatrix, 16);
    range(mesh.instanceColor, 3);
    range(aD, 4);
    lo = MAX; hi = -1;
  }
  function clear() {
    for (let i = 0; i < MAX; i++) { D[i * 4 + 2] = -1; death[i] = 0; }
    pLo = 0; pHi = MAX - 1;
    range(aD, 4);   // whole buffer (merges with any span not yet uploaded)
    lastDeath = -1; for (const s of sk) s.pid = -1; skN = 0;
  }
  const H = (a, b) => hash(((a * 1000) | 0) + seq * 31, b);

  // ── event → marks (7.2 / 7.3) ──
  function footprint(ev, m, fx) {
    const f = surf.foot;
    if (!f || !size[R_FOOT] || (surf.hiOnlyFoot && total0 < 128)) return;
    const p = m && m.players ? m.players[ev.by] : null;
    if (!p) return;
    const id = ev.by & 63;
    stepN[id]++;
    if (!ev.sprint && (stepN[id] & 1)) return;
    const cam = fx && fx.ctx && fx.ctx.camera && fx.ctx.camera.target;
    if (cam && cam.isVector3 && Math.hypot(ev.x - cam.x, ev.z - cam.z) > 22) return;
    const yaw = p.yaw || 0, side = ev.foot === 'R' ? -1 : 1;   // local +x is the runner's left
    const x = ev.x + Math.cos(yaw) * 0.11 * side, z = ev.z - Math.sin(yaw) * 0.11 * side;
    add(R_FOOT, FOOT, x, z, yaw + (H(ev.x, 3) - 0.5) * 0.15, 0.22 * side, 0.4, f.t, f.life, 0.05);   // a little over life size so prints read from the match camera
  }
  function skidStart(ev, m) {
    const s = surf.skid;
    if (!s || !size[R_SKID]) return;
    const yaw = Math.atan2(ev.dx || 0, ev.dz || 1);
    const i = add(R_SKID, SKID, ev.x, ev.z, yaw, 0.5, 0.2, s.t, s.life, 0.05);
    if (i < 0) return;
    const k = skN++ % sk.length;
    sk[k].pid = typeof ev.by === 'number' ? ev.by : -1; sk[k].slot = i; sk[k].x = ev.x; sk[k].z = ev.z; sk[k].yaw = yaw; sk[k].t = now; sk[k].body = false; sk[k].w = 0.5;
    if (surf.crater && surf.crater.kind === 'divot') divot(ev.x, ev.z, 0.35, 0.8);
  }
  /** a body pushed back by a hit: the mark grows while the feet drag (narrower than a slide) */
  function skid(id, x, z, dx, dz) {
    const s = surf.skid;
    if (!s || !size[R_SKID]) return;
    const yaw = Math.atan2(dx, dz), i = add(R_SKID, SKID, x, z, yaw, 0.5, 0.2, s.t, s.life, 0.03);
    if (i < 0) return;
    const k = sk[skN++ % sk.length];
    k.pid = id; k.slot = i; k.x = x; k.z = z; k.yaw = yaw; k.t = now; k.body = true; k.w = 0.5;
  }
  function divot(x, z, d, k = 1) {
    const c = surf.crater;
    if (!c || !size[R_CRATER]) return;
    add(R_CRATER, c.kind === 'divot' ? DIVOT : CRATER, x, z, H(x + z, 7) * 6.283, d * k, d * k * (0.8 + 0.3 * H(z, 2)), c.t, c.life, 0.06);
  }
  function crater(x, z, d) {
    const c = surf.crater;
    if (!c || !size[R_CRATER]) return;
    add(R_CRATER, c.kind === 'divot' ? DIVOT : CRATER, x, z, H(x, 5) * 6.283, d, d, c.t, c.life, 0.1);
  }
  function scorch(x, z, d, sec = 6) { if (surf.scorch) add(R_SCORCH, SCORCH, x, z, H(x * 3 + z, 11) * 6.283, d, d, surf.scorch, surf.hot ? 8 : sec, 0.12); }
  function star(x, z, d) {
    const s = surf.star;
    if (!s) return false;
    add(R_CRACK, STAR, x, z, H(x + 2 * z, 13) * 6.283, d, d, s.t, s.life, 0.06);
    return true;
  }
  /** a career ability's sign on the ground: 'bolt' | 'fan' from the foot at (x, z) forward along yaw */
  function sign(kind, x, z, yaw, len) {
    const t = (surf.skid || SURF.grass.skid).t, bolt = kind === 'bolt';
    add(R_CRACK, bolt ? BOLT : FAN, x + Math.sin(yaw) * len * 0.5, z + Math.cos(yaw) * len * 0.5, yaw, bolt ? len * 0.6 : len, len, t, bolt ? 0.7 : 4, 0.02);
  }
  const isHot = (el) => el === 'fire' || el === 'thunder';
  function onEvent(ev, m, fx, kick) {
    let handled = false;
    switch (ev.type) {
      case 'step': footprint(ev, m, fx); handled = true; break;
      case 'swing': if (ev.kind === 'slide') { skidStart(ev, m); handled = true; } break;
      case 'tackle': case 'jump': case 'land': handled = true; break;
      case 'kick': if ((ev.cls === 'kick_shot' || ev.cls === 'kick_perfect') && (ev.mag ?? 0) > 0.5 && (ev.y ?? 0) < 0.6 && surf.crater && surf.crater.kind === 'divot') divot(ev.x, ev.z, 0.32); break;
      case 'hit': {
        const heavy = ev.cls === 'heavy' || ev.cls === 'special_hit' || ev.cls === 'counter';
        if (isHot(ev.element) && (ev.y ?? 0) < 2.5) scorch(ev.x, ev.z, ev.cls === 'special_hit' ? 2.2 : 1.3);
        if (heavy && (surf === SURF.ice || (surf === SURF.stone && ev.cls === 'special_hit'))) star(ev.x, ev.z, ev.cls === 'special_hit' ? 2.6 : 1.6);
        break;
      }
      case 'knockdown':
        if ((ev.cause === 'launcher' || ev.cause === 'spike' || ev.cause === 'special' || (ev.ticks | 0) >= 60) && surf === SURF.ice) star(ev.x, ev.z, 1.5);
        if (surf.crater && surf.crater.kind !== 'divot' && surf !== SURF.regolith) crater(ev.x, ev.z, 0.9);
        break;
      case 'special':
        if (ev.phase === 'impact' && (ev.y ?? 0) < 3) {
          const pw = ev.powerLeft ?? 1, d = 1.2 + 1.8 * Math.min(1, pw);
          if (isHot(ev.element)) scorch(ev.x, ev.z, d);
          if (surf === SURF.ice || surf === SURF.stone || surf === SURF.basalt) star(ev.x, ev.z, 1.5 + 2 * Math.min(1, pw));
          else if (surf === SURF.regolith && pw >= 0.5) crater(ev.x, ev.z, 1 + 1.5 * Math.min(1, pw));
          else if (surf.crater && surf.crater.kind === 'crater') crater(ev.x, ev.z, 0.8 + 0.8 * Math.min(1, pw));
          else if (surf.crater) divot(ev.x, ev.z, 0.6, 1.4);
        }
        break;
      case 'ballBounce': {
        const sp = ev.speed || 0;
        if (surf === SURF.ice && sp > 22) star(ev.x, ev.z, 1.5);
        else if (surf === SURF.regolith && sp > 18) crater(ev.x, ev.z, 1.0);
        break;
      }
      case 'hazard':
        if (ev.kind === 'gust' && ev.stage === 'start' && surf === SURF.dune) {      // desert: gusts erase footprints (fade × 4)
          for (let i = base[R_FOOT]; i < base[R_FOOT] + size[R_FOOT]; i++) {
            const left = death[i] - now;
            if (left > 0.8) { D[i * 4 + 2] = (now - D[i * 4 + 1]) + left / 4; death[i] = now + left / 4; touch(i); }
          }
        }
        break;
      default: break;
    }
    // WET (beach tide band): splash ring + wet patch; kick-up handles droplets. The band test runs once per event, only on a pitch
    // that has one, and goes to kick-up as wet (0/1) — RV-03: every surfaceAt(ev.x, ev.z) boxes two doubles
    let wet = 0;
    const t = ev.type;
    if (surf.wet && (t === 'step' || t === 'ballBounce' || t === 'land' || t === 'jump' || (t === 'swing' && ev.kind === 'slide') || (t === 'tackle' && ev.result !== 'whiff') || (t === 'kick' && (ev.mag ?? 0) > 0.6)) && fx && fx.ctx && fx.ctx.stage && typeof fx.ctx.stage.surfaceAt === 'function') {
      wet = fx.ctx.stage.surfaceAt(ev.x, ev.z) === 1 ? 1 : 0;
      if (wet && (t === 'step' ? ev.sprint : t === 'ballBounce' || (t === 'swing' && ev.kind === 'slide'))) add(R_WET, WET, ev.x, ev.z, H(ev.z, 17) * 6.283, t === 'step' ? 0.7 : 1.4, t === 'step' ? 0.7 : 1.4, surf.wet, 3, 0.05);
    }
    if (kick) kick(fx, ev, m, kickType, wet);
    seq++;
    return handled;
  }

  return {
    mesh,
    get alive() { let n = 0; for (let i = 0; i < mesh.count; i++) if (death[i] > now) n++; return n; },
    setPitch(pitch) {
      const look = pitch && pitch.look;
      surf = (look && SURF[look.ground.type]) || SURF.grass;
      kickType = (look && look.kickUp && typeof look.kickUp === 'object' && look.kickUp.type) || 'dust_puff';
      clear();
    },
    setCap, add, clear, skid, sign,
    addCrack(x, z, a, len, sec = 6) {
      const yaw = Math.atan2(Math.cos(a), Math.sin(a));
      if (!surf.crack) {                 // soft ground: a short ploughed furrow (skid streaks), shorter-lived than a crack
        if (!surf.furrow) return;
        const l = len * 0.7;
        add(R_CRACK, SKID, x + Math.cos(a) * l * 0.5, z + Math.sin(a) * l * 0.5, yaw, 0.42, l, surf.furrow, sec * 0.6, 0.05);
        return;
      }
      add(R_CRACK, LONG, x + Math.cos(a) * len * 0.5, z + Math.sin(a) * len * 0.5, yaw, 0.6, len, surf.crack, sec, 0.05);
    },
    addScorch(x, z, d, sec = 6) { scorch(x, z, d, sec); },
    onEvent,
    /** stadium_check: fill every ring to its cap around the centre circle */
    fill() {
      for (let r = 0; r < 6; r++) for (let k = 0; k < size[r]; k++) {
        const x = -12 + (k % 12) * 2.2, z = -8 + r * 3 + Math.floor(k / 12) * 0.7;
        const cell = [FOOT, SKID, SCORCH, STAR, CRATER, WET][r];
        add(r, cell, x, z, k * 0.7, r === 0 ? 0.16 : 1.2, r === 0 ? 0.3 : r === 1 ? 2.5 : 1.2, [0.5, 0.5, 0.5], 30, 0.05);
      }
    },
    update(wdt, m) {
      now += wdt || 0;
      uniforms.uTime.value = now;
      // tracked skids grow with the slide
      for (let k = 0; k < sk.length; k++) {
        const s = sk[k];
        if (s.pid < 0) continue;
        const p = m && m.players ? m.players[s.pid] : null;
        if (!p || (s.body ? p.y > 0.2 || Math.hypot(p.vx, p.vz) < 0.5 : p.state !== 'slide') || now - s.t > 2.5) { s.pid = -1; continue; }
        const dx = p.x - s.x, dz = p.z - s.z, len = Math.hypot(dx, dz);
        if (s.body && len > 3.2) { s.pid = -1; continue; }      // 밀려난 자국은 짧다: 끌려가거나 자리를 옮긴 몸을 따라 끝없이 길어지지 않는다
        if (len < 0.25) continue;
        writeMatrix(s.slot, s.x + dx * 0.5, s.z + dz * 0.5, Math.atan2(dx, dz), s.w, len + 0.3);
      }
      flush();
      warm++;
      mesh.visible = lastDeath > now || warm < 4;
    },
    dispose() { geo.dispose(); mat.dispose(); atlas.dispose(); mesh.dispose(); },
  };
}
