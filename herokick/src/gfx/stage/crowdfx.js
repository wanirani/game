// src/gfx/stage/crowdfx.js — festive stand effects (STADIUM_SPEC 4.7, 4.8, 6.2/6.3 crowd parts). Owner gfx-stage.
//# allFunctionsCalledOnLoad
// One instanced quad pool, one program, premultiplied blending (paper/smoke normal + sparks/flashes additive in 1 dc):
// confetti + streamers from cannons at the scoring stand front (fence behind the goal where there are no stands),
// coloured smoke flares with hand-held light cores in the ultras block, camera-flash sparkles at fan heads.
// Motion is closed-form in the vertex shader (worldT); flashes run on the crowd clock. Emission is capped per frame.
// fix-stadium: kinds 0 paper · 1 smoke · 2 light core · 3 flash · 4 streamer (RV-05: streamers fly again); paper is small, flips
// fast and fades near the camera (V11); colours from teamcolors.js (V2); full time celebrates the winner's end only (V5).

import * as THREE from '../three.js';
import { BALANCE } from '../../data/index.js';
import { hashF } from './crowdmood.js';
import { teamPalette } from './teamcolors.js';

const L = BALANCE.field.halfLength;
const EMIT_PER_FRAME = 400;
const GOLD = [1.0, 0.62, 0.12], WHITE = [0.92, 0.92, 0.92];

const VERT = /* glsl */`
uniform float uT, uCT, uFl;
attribute vec4 aP, aV, aK, aC;
varying vec4 vC; varying vec2 vUv; varying float vK;
vec3 dragP(vec3 v0, float d, float g, float t) { vec3 a = v0 + vec3(0., g / d, 0.); return a * (1. - exp(-d * t)) / d - vec3(0., g / d * t, 0.); }
vec3 dragV(vec3 v0, float d, float g, float t) { return (v0 + vec3(0., g / d, 0.)) * exp(-d * t) - vec3(0., g / d, 0.); }
void main() {
  float k = aK.x, sd = aK.z, t = uT - aP.w, life = aV.w;
  vec3 p = aP.xyz; vec2 sz = vec2(aK.y); float a = 1., ang = 0.;
  vK = k; vUv = position.xy + .5; vC = aC;
  if (k > 2.5 && k < 3.5) {
    float h = fract(sin(floor(15. * uCT + 97. * sd) * 12.9898 + sd * 78.233) * 43758.5453);
    a = step(h, .035 * uFl);
  } else if (t < 0. || t > life) a = 0.;
  else if (k < .5 || k > 3.5) {
    float g = 9.8 * aC.w, tb = aK.w, t1 = min(t, tb), t2 = max(t - tb, 0.);
    p += dragP(aV.xyz, .4, g, t1);
    vec3 v1 = dragV(aV.xyz, .4, g, t1);
    float d2 = k > 3.5 ? 9. : 6.5;
    p += dragP(v1, d2, g, t2) + vec3(sin(2.3 * t + sd * 40.), 0., cos(1.9 * t + sd * 31.)) * .6 * min(t2, 1.);
    ang = t * (4. + 6. * sd) + sd * 6.28;
    float fp = abs(cos(t * (9. + 9. * sd) + sd * 20.));                 // paper flip: thin edge-on ↔ bright face-on
    sz *= k > 3.5 ? vec2(.35, 2.6) : vec2(1., .2 + .8 * fp);
    vC.rgb *= k > 3.5 ? 1. : .55 + .6 * fp;
    a = 1. - smoothstep(.8 * life, life, t);
  } else if (k < 1.5) {
    float u = t / life;
    p += vec3(.5 * sin(sd * 17.) + .35, .9, .5 * cos(sd * 23.)) * t;
    sz *= 1. + 2. * sqrt(u);
    ang = sd * 6.28 + t * .3;
    a = .4 * smoothstep(0., .1, u) * (1. - smoothstep(.55, 1., u));
  } else {
    a = (.75 + .25 * sin(t * 37. + sd * 9.)) * (1. - smoothstep(.85 * life, life, t));
  }
  vec4 mv = modelViewMatrix * vec4(p, 1.);
  if (k < .5 || k > 3.5) a *= smoothstep(1.5, 4.5, -mv.z);              // no paper sheets blown up across the lens
  vC.a = a;
  if (k > 2.5 && k < 3.5) sz *= clamp(-mv.z * .006, .15, .6);
  float c = cos(ang), s = sin(ang);
  vec2 q = position.xy * sz;
  mv.xy += a > 0. ? vec2(c * q.x - s * q.y, s * q.x + c * q.y) : vec2(0.);
  gl_Position = projectionMatrix * mv;
  if (a <= 0.) gl_Position = vec4(0., 0., -2., 1.);
}`;

const FRAG = /* glsl */`
varying vec4 vC; varying vec2 vUv; varying float vK;
void main() {
  vec2 d = vUv - .5; float r = length(d) * 2.;
  vec3 c = vC.rgb; float a = vC.a, blend = 1.;
  if (vK > 1.5 && vK < 3.5) { float g = max(0., 1. - r); a *= g * g; c = (vK > 2.5 ? vec3(3.5, 3.6, 4.) : c * 3.) * (.35 + .65 * g * g); blend = 0.; }
  else if (vK > .5 && vK < 1.5) { a *= smoothstep(1., .2, r) * (.75 + .25 * sin(vUv.x * 9. + vUv.y * 7.)); }
  else { c *= .8 + .4 * vUv.y; }
  if (a < .004) discard;
  gl_FragColor = vec4(c * a, a * blend);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

/**
 * buildCrowdFx({ crowd, quality, pitch, mood }) → CrowdFx
 * CrowdFx = { group, setTeams(match), onEvent(ev, match), update(dt, worldDt), clear(), stats }
 */
export function buildCrowdFx({ crowd, quality, pitch, mood }) {
  const q = quality || {};
  const hi = q.maxParticles >= 2500, ultra = q.maxParticles >= 4500, lo = q.maxParticles < 1000;
  const T = ultra ? { conf: 1400, fl: 8, puffs: 36 } : hi ? { conf: 800, fl: 6, puffs: 30 } : lo ? { conf: 120, fl: 2, puffs: 12 } : { conf: 400, fl: 4, puffs: 20 };
  const seats = crowd ? crowd.seats : [];
  const share = (q.crowdDensity ?? 1) >= 0.5 ? Math.min(1, q.crowdDensity) : 0;
  const nFlash = Math.min(ultra ? 900 : hi ? 600 : 300, Math.round(0.9 * seats.length * share));
  const nPool = Math.max(160, Math.round((q.maxParticles || 1500) * 0.4));
  const N = nFlash + nPool;
  const geo = new THREE.InstancedBufferGeometry();
  const base = new THREE.PlaneGeometry(1, 1);
  geo.index = base.index;
  geo.setAttribute('position', base.getAttribute('position'));
  const A = {};
  for (const k of ['aP', 'aV', 'aK', 'aC']) { A[k] = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4); A[k].setUsage(THREE.DynamicDrawUsage); geo.setAttribute(k, A[k]); }
  geo.instanceCount = N;
  const uniforms = { uT: { value: 0 }, uCT: { value: 0 }, uFl: { value: 0 } };
  const mat = new THREE.ShaderMaterial({
    uniforms, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 3;
  mesh.name = 'crowd:fx';
  const group = new THREE.Group();
  group.name = 'crowdfx';
  group.add(mesh);
  // flash points at fan heads (static part of the pool)
  for (let i = 0; i < nFlash; i++) {
    const s = seats[Math.floor((i * seats.length) / nFlash)];
    A.aP.array.set([s.wx, s.wy + 0.8, s.wz, 0], i * 4);
    A.aK.array.set([3, 1, hashF(i, 3), 0], i * 4);
  }
  const g = pitch && pitch.id === 'moon' ? 0.3 : 1;
  const pal = new Float32Array(2 * 3 * 3);       // [team][primary, secondary, accent][rgb] linear
  let head = 0, worldT = 0, lastDeath = -1, warm = 3, pending = 0, ftDone = false;
  // pending emission jobs (fixed ring; no allocation on events)
  const JOBS = 48, jobs = [];
  for (let i = 0; i < JOBS; i++) jobs.push({ kind: 0, n: 0, done: 0, x: 0, y: 0, z: 0, fx: 0, fz: 0, t0: 0, team: 0, mix: 0, seed: 0 });
  let jHead = 0;
  function queue(kind, n, x, y, z, fx, fz, t0, team, mix, seed) {
    const j = jobs[jHead++ % JOBS];
    pending += n - (j.n - j.done);
    j.kind = kind; j.n = n; j.done = 0; j.x = x; j.y = y; j.z = z; j.fx = fx; j.fz = fz; j.t0 = t0; j.team = team; j.mix = mix; j.seed = seed;
  }
  const AL = [A.aP, A.aV, A.aK, A.aC];
  function put(i, px, py, pz, t0, vx, vy, vz, life, kind, size, seed, tb, r, gg, b, gs) {
    const o = (nFlash + i) * 4, P = A.aP.array, V = A.aV.array, K = A.aK.array, C = A.aC.array;
    P[o] = px; P[o + 1] = py; P[o + 2] = pz; P[o + 3] = t0;
    V[o] = vx; V[o + 1] = vy; V[o + 2] = vz; V[o + 3] = life;
    K[o] = kind; K[o + 1] = size; K[o + 2] = seed; K[o + 3] = tb;
    C[o] = r; C[o + 1] = gg; C[o + 2] = b; C[o + 3] = gs;
    if (t0 + life > lastDeath) lastDeath = t0 + life;
  }
  const col = new Float32Array(3);
  /** paper colour: team primary/secondary/white/gold 40/30/15/15; mix = share of j.team's colours; team -1 = gold/white */
  function paperCol(j, h, h2) {
    let t = j.team;
    if (t >= 0 && h2 > j.mix) t = 1 - t;
    const k = t < 0 ? -1 : h < 0.4 ? 0 : h < 0.7 ? 1 : -1;
    if (k < 0) { col.set(h < (t < 0 ? 0.5 : 0.85) ? WHITE : GOLD); return; }
    const b = (t * 3 + k) * 3;
    col[0] = pal[b]; col[1] = pal[b + 1]; col[2] = pal[b + 2];
  }
  const lift = (c) => c + (1 - c) * 0.15;
  let m = null;
  /** x of side t's section end (it attacks that goal; crowd.js homeSign), for the no-stand fallback */
  function endX(t, match) {
    const tm = (match || m) && (match || m).teams;
    const d = crowd ? (t === 0 ? crowd.homeSign : -crowd.homeSign) : (tm && tm[t] && tm[t].dir) || (t ? -1 : 1);
    return (d < 0 ? -1 : 1) * L;
  }
  function run(budget) {
    let used = 0;
    for (let n = 0; n < JOBS && used < budget && pending > 0; n++) {
      const j = jobs[n];
      while (j.done < j.n && used < budget) {
        const i = j.done++, sd = j.seed + i * 13;
        const slot = head; head = (head + 1) % nPool;
        if (j.kind === 0) {             // confetti cannon: packed shot then flutter
          const streamer = hashF(sd, 1) < 0.1;
          const sp = 2 + 4 * hashF(sd, 2), up = 14 + 6 * hashF(sd, 3);
          paperCol(j, hashF(sd, 6), hashF(sd, 7));
          put(slot, j.x, j.y, j.z, j.t0 + 0.04 * hashF(sd, 8), j.fx * sp + (hashF(sd, 4) - 0.5) * 3.2, up * Math.sqrt(g), j.fz * sp + (hashF(sd, 5) - 0.5) * 3.2,
            5 + 2.5 * hashF(sd, 9), streamer ? 4 : 0, streamer ? 0.1 : 0.07 + 0.04 * hashF(sd, 10), hashF(sd, 11), 0.35 + 0.25 * hashF(sd, 12), col[0], col[1], col[2], g);
        } else if (j.kind === 1) {      // smoke puff (7.5/s for 4 s)
          const b = j.team * 9;
          put(slot, j.x + (hashF(sd, 1) - 0.5) * 0.3, j.y, j.z + (hashF(sd, 2) - 0.5) * 0.3, j.t0 + i / 7.5, 0, 0, 0, 3.6, 1, 0.7, hashF(sd, 3), 0,
            lift(pal[b]), lift(pal[b + 1]), lift(pal[b + 2]), 0);
        } else {                        // hand-held light core
          const b = j.team * 9;
          put(slot, j.x, j.y, j.z, j.t0, 0, 0, 0, 4.2, 2, 0.32, hashF(sd, 1), 0, 0.6 + 0.4 * pal[b], 0.45 + 0.3 * pal[b + 1], 0.35, 0);
        }
        used++; pending--;
      }
    }
    if (used) for (let k = 0; k < 4; k++) { const a = AL[k]; a.clearUpdateRanges(); a.addUpdateRange(nFlash * 4, nPool * 4); a.needsUpdate = true; }
  }
  function cannon(s, t, paper, conf, mix, seed, t0) {
    const d = Math.hypot(s.wx, s.wz) || 1;
    queue(0, conf, s.wx - (s.wx / d) * 1.2, s.wy + 0.3, s.wz - (s.wz / d) * 1.2, -s.wx / d, -s.wz / d, t0 + 0.1, paper, mix, seed);
  }
  /** cannons + flares in side t's ultras block; paper = colour team (-1 gold/white), mix = share of paper team's colours */
  function celebrate(t, paper, x, conf, flares, mix, seed, t0) {
    const U = crowd && t >= 0 ? crowd.ultras[t] : null;
    if (U && U.length) {
      let a = seats[U[0]], b = a;
      for (let n = 0; n < U.length; n++) {
        const s = seats[U[n]];
        if (s.row !== 0) continue;
        if (s.wx * s.wz < a.wx * a.wz) a = s;
        if (s.wx * s.wz > b.wx * b.wz) b = s;
      }
      cannon(a, t, paper, conf >> 1, mix, seed + 7919, t0);
      cannon(b, t, paper, conf >> 1, mix, seed + 15838, t0);
      for (let n = 0, k = 0; n < U.length && k < flares; n += Math.max(1, Math.floor(U.length / flares))) {
        const s = seats[U[n]];
        queue(1, T.puffs, s.wx, s.wy + 1.55, s.wz, 0, 0, t0 + 0.15, t, 1, seed + n * 31);
        queue(2, 1, s.wx, s.wy + 1.4, s.wz, 0, 0, t0 + 0.15, t, 1, seed + n * 37);
        k++;
      }
    } else {                            // no stands: cannons on the fence behind that goal
      const sx = x < 0 ? -1 : 1;
      queue(0, conf >> 1, sx * (L + 1.6), 0.8, -5, -sx * 0.6, 0.2, t0 + 0.1, paper, mix, seed + 101);
      queue(0, conf >> 1, sx * (L + 1.6), 0.8, 5, -sx * 0.6, -0.2, t0 + 0.1, paper, mix, seed + 202);
    }
  }
  const api = {
    group,
    stats: { flashPts: nFlash, pool: nPool },
    get alive() { return lastDeath > worldT ? 1 : 0; },
    /** palette for paper / smoke / cores: main · second · third of teamcolors.js (allocates; once per match, and at build) */
    setTeams(match) {
      const P = teamPalette(match);
      for (let t = 0; t < 2; t++) [P.main[t], P.second[t], P.third[t]].forEach((c, i) => pal.set([c.r, c.g, c.b], (t * 3 + i) * 3));
      m = match || null;
      warm = 3; ftDone = false;
    },
    onEvent(ev, match) {
      const seed = ((ev.tick ?? (match ? match.simTick : 0)) | 0) * 131;
      if (ev.type === 'goal') celebrate(ev.team, ev.team, ev.x, T.conf, T.fl, 1, seed, worldT);
      else if (!ftDone && ((ev.type === 'whistle' && ev.kind === 'full') || ev.type === 'matchEnd')) {
        ftDone = true;
        const sc = match && match.score ? match.score : null;
        const w = ev.type === 'matchEnd' && (ev.winner === 0 || ev.winner === 1) ? ev.winner : sc ? (sc[0] > sc[1] ? 0 : sc[1] > sc[0] ? 1 : -1) : -1;
        // V5: the winner's end gets the paper and the flares; the losing end stays dark. A draw: gold/white at both ends.
        if (w >= 0) celebrate(w, w, endX(w, match), T.conf, T.fl, 0.85, seed, worldT + 0.3);
        else { celebrate(0, -1, endX(0, match), T.conf >> 1, 0, 0.7, seed, worldT + 0.3); celebrate(1, -1, endX(1, match), T.conf >> 1, 0, 0.7, seed + 5, worldT + 0.6); }
      }
    },
    update(dt, worldDt) {
      worldT += worldDt;
      uniforms.uT.value = worldT;
      run(EMIT_PER_FRAME);
      const md = mood;
      const fl = md ? Math.max(md.flash, 0) : 0;
      uniforms.uFl.value = fl;
      uniforms.uCT.value = md ? md.t : 0;
      const on = lastDeath > worldT || (nFlash > 0 && fl > 0.05) || warm > 0 || pending > 0;
      if (warm > 0) warm--;
      mesh.visible = on;
    },
    clear() { lastDeath = -1; pending = 0; for (const j of jobs) j.n = j.done = 0; for (const a of AL) { a.array.fill(0, nFlash * 4); a.clearUpdateRanges(); a.needsUpdate = true; } },
  };
  api.setTeams(null);   // RV-01: never a black (all-zero) palette, even before the first match / after a quality rebuild
  return api;
}
