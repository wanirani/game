// src/gfx/stage/ambientfx.js — GPU-analytic particle pool for the stadium show (STADIUM_SPEC 5.7). 담당 gfx-stage.
//# allFunctionsCalledOnLoad
// One InstancedBufferGeometry quad, 6 vec4 per particle, closed-form two-phase drag motion on world time.
// Premultiplied blending: blend 0 = additive, 1 = normal, so fireworks and smoke share 1 draw call and 1 program.
// Slots [0, P) hold persistent looping cards (ice mist, glints, heat shimmer, desert haze); the rest is a ring.
// fix-stadium: streaks (kind 1) are thin and taper from a bright head to a faint tail that trails behind the particle, so a frozen
// frame (hit-stop / pause) shows a comet streak, not a glowing box (V11); confetti (kind 2) is smaller, glints as it flips and
// fades near the lens; emit() drops work once the 32-job queue is full, so CAP really bounds the writes per frame (RV-06).

import * as THREE from '../three.js';

const VERT = /* glsl */ `
attribute vec4 aP0, aV1, aV2, aK, aS, aC;
uniform float uTime, uScale;
varying vec4 vC;
varying vec3 vQ;
varying float vFog, vA, vGnd;
vec3 mot(vec3 v, float g, float d, float t) {
  vec3 a = vec3(0.0, -g, 0.0);
  return d < 0.05 ? v * t + 0.5 * a * t * t : a / d * t + (v - a / d) * (1.0 - exp(-d * t)) / d;
}
vec3 vel(vec3 v, float g, float d, float t) { vec3 a = vec3(0.0, -g, 0.0); return d < 0.05 ? v + a * t : a / d + (v - a / d) * exp(-d * t); }
void main() {
  float age = uTime - aP0.w, life = aV1.w, kind = aS.z, sd = aS.w;
  vQ = vec3(position.xy, kind);
  if (age < 0.0 || age > life) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  vec3 p = aP0.xyz, v;
  float tb = aV2.w, k = age / life, al = smoothstep(0.0, 0.06, age) * (1.0 - smoothstep(0.62, 1.0, k));
  if (kind > 4.5) {
    // persistent cards: 5 mist drift · 6 shimmer wobble · 7 glint twinkle
    float ph = sd * 6.2831;
    p += kind < 5.5 ? vec3(sin(uTime * 0.05 + ph) * 5.0, 0.0, cos(uTime * 0.04 + ph * 1.3) * 0.4) : vec3(0.0, sin(uTime * 1.7 + ph) * 0.25, 0.0);
    al = kind < 6.5 ? 0.55 + 0.45 * sin(uTime * (kind < 5.5 ? 0.3 : 2.3) + ph) : pow(max(0.0, sin(uTime * (1.5 + sd * 2.0) + ph * 7.0)), 24.0);
    v = vec3(0.0);
    k = 0.0;
  } else if (age < tb || tb <= 0.0) { p += mot(aV1.xyz, aK.x, aK.y, age); v = vel(aV1.xyz, aK.x, aK.y, age); }
  else { float t2 = age - tb; p += mot(aV1.xyz, aK.x, aK.y, tb) + mot(aV2.xyz, aK.x, aK.z, t2); v = vel(aV2.xyz, aK.x, aK.z, t2); }
  if (tb > 0.0) al *= age < tb ? step(sd, 0.004) : 0.3 + 0.7 * smoothstep(tb, tb + 0.15, age);   // shells: one trail carrier rises, the rest burst at tb
  if (kind > 1.5 && kind < 2.5) p.xz += vec2(sin(age * 2.7 + sd * 20.0), cos(age * 2.1 + sd * 13.0)) * 0.3 * min(age, 1.0);
  if (kind < 1.5 && sd > 0.6) al *= 0.55 + 0.45 * step(0.5, fract(age * 13.0 + sd * 7.0)) + 0.45 * (1.0 - step(0.45, k));
  vec4 mv = viewMatrix * vec4(p, 1.0);
  float sz = mix(aS.x, aS.y, k), m = 1.6 * -mv.z / uScale;
  if (sz < m) { al *= (sz / m) * (sz / m); sz = m; }
  vec2 o = position.xy * sz;
  if (kind > 0.5 && kind < 1.5) {
    vec2 vd = (viewMatrix * vec4(v, 0.0)).xy;
    float vl = length(vd);
    vec2 ax = vl > 1e-3 ? vd / vl : vec2(1.0, 0.0);
    // the quad's head (+x) sits just ahead of the particle and the tail streams behind it; half the old width
    o = ax * (position.x - 0.38) * sz * (1.0 + min(vl * 0.12, 5.0)) + vec2(-ax.y, ax.x) * position.y * sz * 0.5;
  } else if (kind > 1.5 && kind < 2.5) {
    float a = aK.w * age + sd * 6.28, f = abs(cos(age * aK.w * 1.3 + sd * 9.0)) * 0.8 + 0.2;
    o = mat2(cos(a), sin(a), -sin(a), cos(a)) * (position.xy * vec2(sz, sz * 0.6 * f));
    al *= (0.5 + 0.6 * f) * smoothstep(1.5, 4.5, -mv.z);    // glint on the flip; no sheets blown up across the lens
  } else if (kind > 5.5 && kind < 6.5) o.x *= 2.5;
  else if (kind > 2.5 && kind < 3.5) al *= smoothstep(1.1, 3.6, -mv.z / max(sz, 0.5));    // a puff blown up across the lens hides the players: it thins out as it nears
  mv.xy += o;
  vC = aC;
  // height of this corner over the pitch: puffs of dust and smoke melt into the ground instead of being cut by it in a straight line
  vGnd = kind > 2.5 && kind < 3.5 ? p.y + viewMatrix[1][0] * o.x + viewMatrix[1][1] * o.y : 9.0;
  vA = al;
  vFog = -mv.z;
  gl_Position = projectionMatrix * mv;
}`;

const FRAG = /* glsl */ `
uniform vec3 fogColor;
uniform float fogNear, fogFar;
varying vec4 vC;
varying vec3 vQ;
varying float vFog, vA, vGnd;
void main() {
  float kind = vQ.z, al = vA * smoothstep(0.0, 0.6, vGnd);
  vec2 q = vQ.xy;
  float r = length(q) * 2.0, a;
  vec3 c = vC.rgb;
  float bl = step(0.25, vC.a);              // 0 additive · 0.5..1 normal with opacity (a - 0.5) * 2
  if (kind < 0.5 || kind > 6.5) { a = 1.0 - smoothstep(0.0, 1.0, r); a *= a; c *= 1.0 + 2.0 * a * (1.0 - bl); }
  else if (kind < 1.5) {
    float h = q.x + 0.5;                                    // 0 tail … 1 head
    float w = mix(0.12, 1.0, h * h);                         // tapers to a needle at the tail
    a = (1.0 - smoothstep(0.0, w, abs(q.y) * 2.0)) * h * h * (1.0 - smoothstep(0.42, 0.5, q.x));
    c *= 0.6 + 0.9 * smoothstep(0.7, 1.0, h);                // hot head
  }
  else if (kind < 2.5) a = step(abs(q.x), 0.45) * step(abs(q.y), 0.45);
  else if (kind < 3.5 || kind > 4.5) a = (1.0 - smoothstep(0.2, 1.0, r)) * (0.7 + 0.3 * sin(q.x * 9.0 + q.y * 7.0));
  else { a = 1.0 - smoothstep(0.0, 1.0, r); c *= 1.0 + 3.0 * smoothstep(0.5, 0.0, r); }
  a *= al * (bl > 0.5 ? min(1.0, (vC.a - 0.5) * 2.0) : 1.0);
  if (a < 0.004) discard;
  gl_FragColor = vec4(c * a, a * bl);
  gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor * gl_FragColor.a, smoothstep(fogNear, fogFar, vFog));
  #include <colorspace_fragment>
}`;

// recipe: [kind, blend, dir(0 sphere · 1 cone up · 2 hemisphere · 3 wind · 4 straight up), spread, sMin, sMax, g, drag, lMin, lMax, size0, size1, hdr, spin, colA, colB, jitter]
const R = {
  spark: [0, 0, 0, 1, 3, 9, 4, 1.8, 0.4, 0.9, 0.14, 0.03, 3, 0, 0xFFD27A, 0xFF7A2A, 0.2],
  bomb: [4, 0, 1, 0.45, 20, 34, 9.8, 0.05, 2.8, 3.6, 1.6, 0.9, 3, 0, 0xFF6A1A, 0xFFB040, 3],
  ash: [3, 1, 2, 1, 1, 3, -0.5, 0.5, 4, 6.5, 4, 12, 1, 0, 0x2A2220, 0x463832, 4],
  spray: [0, 1, 1, 0.55, 4, 9, 9.8, 0.6, 0.8, 1.5, 0.18, 0.4, 1, 0, 0xF4FBFF, 0xCFEFFF, 2],
  geyser: [3, 1, 1, 0.12, 9, 17, 9.8, 0.7, 1.4, 2.4, 0.5, 1.4, 1, 0, 0xE6C98A, 0xC9A866, 0.8],
  petal: [2, 1, 2, 1, 1, 5, 1.0, 1.6, 4, 7, 0.11, 0.11, 1, 5, 0xFFB7C9, 0xFFF2F5, 8],
  leaf: [2, 1, 2, 1, 0.2, 0.8, 1.0, 1.4, 5, 8, 0.2, 0.2, 1, 4, 0xD2691E, 0xE8A33A, 2],
  lantern: [4, 0, 4, 0.2, 0.35, 0.5, 0, 0, 11, 13, 0.7, 0.55, 1.6, 0, 0xFFA040, 0xFFC070, 1],
  cracker: [0, 0, 0, 1, 2, 6, 0, 4, 0.12, 0.3, 0.4, 0.05, 4, 0, 0xFFF2C0, 0xFF5030, 0.3],
  glitter: [2, 0, 1, 0.7, 5, 11, 2, 1.8, 2, 3.5, 0.12, 0.12, 1.8, 8, 0xFFFFFF, 0x9ADFFF, 1],
  debris: [2, 1, 2, 1, 2, 6, 1.62, 0.05, 3.5, 4.5, 0.3, 0.24, 1, 3, 0x8A8C94, 0x5E6068, 0.6],
  dune: [3, 1, 3, 0.25, 3, 7, -0.15, 0.4, 2, 3.5, 0.8, 2.6, 1, 0, 0xE8CC8A, 0xF0D9A6, 3],
  smoke: [3, 1, 2, 1, 0.5, 1.5, -0.4, 0.5, 3, 5, 1.2, 3.5, 1, 0, 0xCCCCCC, 0x8A8A8A, 0.6],
  moondust: [3, 1, 2, 1, 0.6, 1.8, 0.5, 0.9, 1.1, 1.9, 0.7, 1.9, 1, 0, 0xB9BCC6, 0x7C7F8A, 0.6],      // gone before the celebration camera comes near
  confetti: [2, 1, 1, 0.5, 8, 16, 3, 2.2, 3, 5, 0.085, 0.085, 1, 14, 0xFFFFFF, 0xFFD040, 0.8],
  shell: [1, 0, 0, 1, 7, 11, 9.8, 1.4, 1.4, 2.0, 0.28, 0.1, 3, 0, 0xFFD27A, 0xFFFFFF, 0],
  ring: [1, 0, 5, 1, 10, 11, 9.8, 1.5, 1.3, 1.8, 0.62, 0.22, 1.9, 0, 0xFFFFFF, 0xFFD27A, 0],         // shells (director, STADIUM_SPEC 6.2)
  willow: [1, 0, 0, 1, 5, 8.5, 5, 2.2, 2.6, 3.4, 0.55, 0.16, 1.7, 0, 0xFFC24A, 0xFFE9A0, 0],
  peony: [1, 0, 0, 1, 8, 12, 9.8, 1.4, 1.4, 2.0, 0.62, 0.22, 1.9, 0, 0xFFD27A, 0xFFFFFF, 0],
  gerb: [1, 0, 1, 0.2, 7, 11, 9.8, 0.7, 0.7, 1.1, 0.3, 0.08, 2.2, 0, 0xFFE2A0, 0xFFFFFF, 0.25],
  comet: [0, 0, 0, 1, 3, 5, 1.62, 0.5, 3.5, 4.5, 0.4, 0.15, 2.4, 0, 0xBFE8FF, 0xFFFFFF, 0],
  ember: [0, 0, 2, 1, 0.3, 1.5, 1.2, 0.6, 3, 5, 0.12, 0.05, 3, 0, 0xFF8A3A, 0xFFD070, 34],
};
const PERSIST = { mist: [5, 1, 0.3], shimmer: [6, 1, 0.16], glint: [7, 0, 3] };   // kind, normal?, opacity (normal) or HDR (additive)
export const RECIPES = Object.keys(R);
const CAP = 400;                       // particles per frame (director cap); the rest waits in the queue

function mulberry(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/**
 * createBursts(n, persist, seed) → { mesh, emit(recipe, x, y, z, n, colA, colB, power), shot(...), card(kind, x, y, z, size, color) → bool,
 *   wind(dx, dz), update(worldT, frameCount), alive(), dispose() }
 * colA/colB: THREE.Color (HDR allowed) or null for the recipe colours. power scales speed (shell/comet: burst height in m).
 */
export function createBursts(n, persist = 0, seed = 1) {
  const N = Math.max(16, n | 0), P = Math.min(persist | 0, N - 16);
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0]), 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  const names = ['aP0', 'aV1', 'aV2', 'aK', 'aS', 'aC'], A = {}, D = {};
  for (const nm of names) {
    D[nm] = new Float32Array(N * 4);
    A[nm] = new THREE.InstancedBufferAttribute(D[nm], 4).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute(nm, A[nm]);
  }
  for (let i = 0; i < N; i++) D.aV1[i * 4 + 3] = -1;            // dead
  g.instanceCount = 0;
  const mat = new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uTime: { value: 0 }, uScale: { value: 600 } }]),
    vertexShader: VERT, fragmentShader: FRAG, fog: true, transparent: true, depthWrite: false, toneMapped: false,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  });
  const mesh = new THREE.Mesh(g, mat);
  mesh.name = 'stage:bursts';
  mesh.frustumCulled = false;
  mesh.renderOrder = 6;
  const death = new Float32Array(N);
  const rnd = mulberry(seed);
  const cA = new THREE.Color(), cB = new THREE.Color(), cT = new THREE.Color(), qa = new THREE.Color(), qb = new THREE.Color();
  const Q = new Float32Array(32 * 12);
  let ringX = 1, ringY = 0, ringZ = 0;
  let head = P, hw = P, qn = 0, used = 0, now = 0, lastDeath = 0, nP = 0, wx = 1, wz = 0.3, lo = N, hi = -1;

  function put(i, x, y, z, vx, vy, vz, life, v2x, v2y, v2z, tb, gr, d1, d2, spin, s0, s1, kind, c, blend) {
    const o = i * 4;
    D.aP0[o] = x; D.aP0[o + 1] = y; D.aP0[o + 2] = z; D.aP0[o + 3] = now;
    D.aV1[o] = vx; D.aV1[o + 1] = vy; D.aV1[o + 2] = vz; D.aV1[o + 3] = life;
    D.aV2[o] = v2x; D.aV2[o + 1] = v2y; D.aV2[o + 2] = v2z; D.aV2[o + 3] = tb;
    D.aK[o] = gr; D.aK[o + 1] = d1; D.aK[o + 2] = d2; D.aK[o + 3] = spin;
    D.aS[o] = s0; D.aS[o + 1] = s1; D.aS[o + 2] = kind; D.aS[o + 3] = rnd();
    D.aC[o] = c.r; D.aC[o + 1] = c.g; D.aC[o + 2] = c.b; D.aC[o + 3] = blend;
    death[i] = now + life;
    if (i >= P && now + life > lastDeath) lastDeath = now + life;
    if (i < lo) lo = i;
    if (i > hi) hi = i;
  }

  function dir(mode, spread, out) {
    if (mode === 4) { out.set((rnd() - 0.5) * spread, 1, (rnd() - 0.5) * spread); return; }
    if (mode === 5) { const a = rnd() * Math.PI * 2, c = Math.cos(a); out.set(c * ringX, Math.sin(a) * 0.9 + ringY * c, c * ringZ); return; }
    if (mode === 3) { out.set(wx + (rnd() - 0.5) * spread, 0.15 + rnd() * 0.25, wz + (rnd() - 0.5) * spread); return; }
    const u = rnd() * 2 - 1, a = rnd() * Math.PI * 2, s = Math.sqrt(1 - u * u);
    out.set(Math.cos(a) * s, mode === 0 ? u : Math.abs(u), Math.sin(a) * s);
    if (mode === 1) { out.x *= spread; out.z *= spread; out.y = 1; }
  }
  const dv = new THREE.Vector3();

  function emitNow(name, x, y, z, cnt, colA, colB, power) {
    const r = R[name];
    if (!r) return;
    cA.setHex(r[14]).multiplyScalar(r[12]);
    cB.setHex(r[15]).multiplyScalar(r[12]);
    if (colA) cA.copy(colA).multiplyScalar(r[12]);
    if (colB) cB.copy(colB).multiplyScalar(r[12]);
    const shell = name === 'shell' || name === 'comet' || name === 'ring' || name === 'willow' || name === 'peony';
    if (r[2] === 5) { const a = rnd() * Math.PI * 2; ringX = Math.cos(a); ringZ = Math.sin(a); ringY = (rnd() - 0.5) * 0.6; }
    const up = shell ? Math.sqrt(2 * r[6] * Math.max(2, power || 12)) : 0, tb = shell ? up / r[6] : 0;
    const k = shell ? 1 : (power || 1), j = r[16];
    for (let i = 0; i < cnt; i++) {
      const slot = head;
      if (death[slot] > now && name !== 'confetti') return;      // ring caught up with live particles: skip
      head = head + 1 >= N ? P : head + 1;
      if (head > hw) hw = head;
      if (head === P) hw = N;
      dir(r[2], r[3], dv);
      const sp = (r[4] + rnd() * (r[5] - r[4])) * k;
      const life = r[8] + rnd() * (r[9] - r[8]);
      cT.copy(rnd() < 0.5 ? cA : cB);
      const jx = (rnd() - 0.5) * j, jz = (rnd() - 0.5) * j;
      if (shell) { put(slot, x, y, z, 0, up, 0, tb + life, dv.x * sp, dv.y * sp, dv.z * sp, tb, r[6], 0.15, r[7], 0, r[10], r[11], r[0], cT, r[1]); D.aS[slot * 4 + 3] = i === 0 ? 0 : 0.01 + 0.99 * D.aS[slot * 4 + 3]; }
      else put(slot, x + jx, y + (r[2] === 4 ? 0 : (rnd() - 0.5) * j * 0.3), z + jz, dv.x * sp, dv.y * sp, dv.z * sp, life, 0, 0, 0, 0, r[6], r[7], r[7], r[13] * (rnd() + 0.5), r[10], r[11], r[0], cT, r[1]);
    }
  }

  // three clears updateRanges after uploading them; frames can update without rendering (stepUntil / quiet frames), so the
  // dirty span grows until it is consumed instead of replacing a span that was never sent
  let pLo = N, pHi = -1;
  function flushRanges() {
    if (hi < lo) return;
    if (A[names[0]].updateRanges.length === 0) { pLo = lo; pHi = hi; } else { if (lo < pLo) pLo = lo; if (hi > pHi) pHi = hi; }
    for (const nm of names) {
      const a = A[nm], r = a.updateRanges;
      if (r.length === 1) { r[0].start = pLo * 4; r[0].count = (pHi - pLo + 1) * 4; } else { a.clearUpdateRanges(); a.addUpdateRange(pLo * 4, (pHi - pLo + 1) * 4); }
      a.needsUpdate = true;
    }
    lo = N; hi = -1;
  }

  return {
    mesh, size: N,
    emit(name, x, y, z, cnt, colA = null, colB = null, power = 0) {
      cnt = Math.min(CAP, Math.max(0, cnt | 0));
      if (!cnt || !R[name]) return;
      if (used + cnt > CAP) {
        if (qn >= 32) return;                               // queue full: drop (RV-06), the frame stays within CAP
        const o = qn++ * 12;
        Q[o] = RECIPES.indexOf(name); Q[o + 1] = x; Q[o + 2] = y; Q[o + 3] = z; Q[o + 4] = cnt; Q[o + 11] = power;
        const a = colA || qa.setHex(R[name][14]), b = colB || qb.setHex(R[name][15]);
        Q[o + 5] = a.r; Q[o + 6] = a.g; Q[o + 7] = a.b; Q[o + 8] = b.r; Q[o + 9] = b.g; Q[o + 10] = b.b;
        return;
      }
      used += cnt;
      emitNow(name, x, y, z, cnt, colA, colB, power);
    },
    /** one hand-aimed particle (lava lobs): ballistic when drag < 0.05. hdr multiplies the colour. */
    shot(x, y, z, vx, vy, vz, life, gr, drag, s0, s1, kind, color, blend, hdr = 1) {
      const slot = head;
      if (death[slot] > now) return;
      head = head + 1 >= N ? P : head + 1;
      if (head > hw) hw = head;
      if (head === P) hw = N;
      put(slot, x, y, z, vx, vy, vz, life, 0, 0, 0, 0, gr, drag, drag, 0, s0, s1, kind, cT.copy(color).multiplyScalar(hdr), blend);
    },
    /** a persistent looping card in the reserved slots (mist · shimmer · glint). → false when full */
    card(kind, x, y, z, size, color) {
      const p = PERSIST[kind];
      if (!p || nP >= P) return false;
      cT.copy(color).multiplyScalar(p[1] ? 1 : p[2]);
      now = -1;
      put(nP++, x, y, z, 0, 0, 0, 1e9, 0, 0, 0, 0, 0, 0, 0, 0, size, size, p[0], cT, p[1] ? 0.5 + p[2] / 2 : 0);
      now = 0;
      return true;
    },
    wind(dx, dz) { const l = Math.hypot(dx, dz) || 1; wx = dx / l; wz = dz / l; },
    update(worldT) {
      now = worldT;
      mat.uniforms.uTime.value = worldT;
      used = 0;
      if (qn) {
        const take = qn;
        qn = 0;
        for (let i = 0; i < take; i++) {
          const o = i * 12;
          if (used >= CAP) { Q.copyWithin(qn * 12, o, o + 12); qn++; continue; }
          qa.setRGB(Q[o + 5], Q[o + 6], Q[o + 7]);
          qb.setRGB(Q[o + 8], Q[o + 9], Q[o + 10]);
          used += Q[o + 4];
          emitNow(RECIPES[Q[o]], Q[o + 1], Q[o + 2], Q[o + 3], Q[o + 4], qa, qb, Q[o + 11]);
        }
      }
      flushRanges();
      const on = nP > 0 || lastDeath > worldT || qn > 0;
      g.instanceCount = on ? (nP > 0 && lastDeath <= worldT ? nP : hw) : 0;
      return on;
    },
    alive() { let a = 0; for (let i = P; i < N; i++) if (death[i] > now) a++; return a + nP; },
    setViewport(h, fov) { mat.uniforms.uScale.value = h / (2 * Math.tan((fov * Math.PI) / 360)); },
    dispose() { g.dispose(); mat.dispose(); },
  };
}
