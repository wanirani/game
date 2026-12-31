// src/gfx/stage/ambientgeo.js — stadium show primitives (STADIUM_SPEC 5.2 · 5.6). 담당 gfx-stage.
//# allFunctionsCalledOnLoad
// Birds and dust devils move in the vertex shader on world time (no CPU per frame). Beams are additive open cones.
// Material patches: pitch light pools / aurora tint / lava pulse, palm sway, per-instance lantern flicker.

import * as THREE from '../three.js';
import { unseenWhen } from '../unseen.js';

const FOG_V = '#include <fog_pars_vertex>\n';
const FOG_F = '#include <fog_pars_fragment>\n';

function shaderMat(vert, frag, uniforms, extra) {
  return new THREE.ShaderMaterial({ uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, uniforms]), vertexShader: vert, fragmentShader: frag, fog: true, ...extra });
}

function instAttr(g, name, arr) { g.setAttribute(name, new THREE.InstancedBufferAttribute(arr, 4)); }

// ── birds (V shape, two hinged wings, 4 tris) ───────────────────────────────

const BIRD_V = FOG_V + /* glsl */ `
attribute float aW;
attribute vec4 aP, aQ;
uniform float uTime, uScat, uGull;
void main() {
  float s = uScat, t = uTime, ph = aQ.y;
  float ang = ph + aQ.x * t * (1.0 + 0.8 * s);
  float R = aP.z + 8.0 * s, H = aP.w + 6.0 * s + sin(t * 0.7 + ph) * 0.8;
  H -= uGull * 5.0 * pow(max(0.0, sin(t * 0.33 + ph * 3.0)), 16.0);
  vec2 fw = vec2(-sin(ang), cos(ang)) * sign(aQ.x);
  float amp = mix(1.0, 0.2 + 0.8 * step(0.55, sin(t * 0.5 + ph * 5.0)), uGull);
  vec3 lp = position * aQ.w;
  lp.y += (sin(t * aQ.z * 6.2831 + ph * 4.0) * 0.7 * amp + 0.15) * aW * aQ.w;
  vec3 wp = vec3(aP.x + cos(ang) * R, H, aP.y + sin(ang) * R) + vec3(-fw.y, 0.0, fw.x) * lp.x + vec3(fw.x, 0.0, fw.y) * lp.z;
  wp.y += lp.y;
  vec4 mvPosition = viewMatrix * vec4(wp, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;
const FLAT_F = FOG_F + /* glsl */ `
uniform vec3 uCol;
void main() {
  gl_FragColor = vec4(uCol, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;

/** createFlock(n, hex, [cx, cz, r, h, gull], rnd) → { mesh, uniforms } — circling birds; uScat 0…1 scatters them */
export function createFlock(n, hex, cfg, rnd) {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, 0, 0.22, 0, 0, -0.18, -0.45, 0, 0.02, -1, 0, -0.12, 0.45, 0, 0.02, 1, 0, -0.12]), 3));
  g.setAttribute('aW', new THREE.BufferAttribute(new Float32Array([0, 0, 0.45, 1, 0.45, 1]), 1));
  g.setIndex([0, 2, 1, 2, 3, 1, 0, 1, 4, 4, 1, 5]);
  const P = new Float32Array(n * 4), Q = new Float32Array(n * 4);
  const [cx, cz, r, h, gull] = cfg;
  for (let i = 0; i < n; i++) {
    const grp = i % 3;                                            // three loose sub-flocks
    P.set([cx + (grp - 1) * r * 0.6 + (rnd() - 0.5) * 3, cz + (rnd() - 0.5) * 4, r * (0.6 + rnd() * 0.6), h + (rnd() - 0.5) * 4], i * 4);
    Q.set([(0.25 + rnd() * 0.2) * (grp === 1 ? -1 : 1) * (gull ? 0.6 : 1), rnd() * 6.28, gull ? 1.6 : 3.2 + rnd(), gull ? 0.75 : 0.42], i * 4);
  }
  instAttr(g, 'aP', P);
  instAttr(g, 'aQ', Q);
  g.instanceCount = 0;
  const mat = shaderMat(BIRD_V, FLAT_F, { uTime: { value: 0 }, uScat: { value: 0 }, uGull: { value: gull ? 1 : 0 }, uCol: { value: new THREE.Color(hex) } }, { side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(g, mat);
  mesh.name = 'stage:flock';
  mesh.frustumCulled = false;
  // 새마다 지금 있는 자리(BIRD_V 의 ang · R · H)에 날개를 다 담는 상자
  unseenWhen(mesh, (v) => {
    const k = Math.abs(mat.uniforms.uScat.value), t = mat.uniforms.uTime.value;
    for (let i = 0; i < n * 4; i += 4) {
      const a = Q[i + 1] + Q[i] * t * (1 + 0.8 * k), r = P[i + 2] + 8 * k, h = P[i + 3] + 6 * k, x = P[i] + Math.cos(a) * r, z = P[i + 1] + Math.sin(a) * r;
      if (!v.out(x - 2, h - (gull ? 7 : 2), z - 2, x + 2, h + 2, z + 2)) return false;
    }
    return true;
  });
  return { mesh, uniforms: mat.uniforms, count: n };
}

// ── dust / sand devils (twisted ribbon, 16 × 2 segments) ────────────────────

const DEVIL_V = FOG_V + /* glsl */ `
attribute vec4 aD, aE;
uniform float uTime;
varying vec2 vUv;
varying float vEnv;
void main() {
  float age = uTime - aD.z, life = aE.z, v = uv.y;
  vUv = uv;
  vEnv = smoothstep(0.0, 1.5, age) * (1.0 - smoothstep(life - 2.5, life, age));
  if (age < 0.0 || age > life) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  vec2 c = aD.xy + aE.xy * age + vec2(sin(age * 0.4 + aD.w * 6.0) * 3.0, cos(age * 0.33 + aD.w * 4.0) * 2.0);
  float a = aD.w * 9.0 + uTime * 4.0 + v * 7.0, r = (0.35 + v * v * 2.6) * aE.w * (uv.x * 2.0 - 1.0);
  vec2 lean = vec2(sin(v * 2.5 + uTime * 1.3 + aD.w), cos(v * 2.0 + uTime)) * v * 1.3;
  vec4 mvPosition = viewMatrix * vec4(c.x + lean.x + cos(a) * r, v * 9.0 * aE.w, c.y + lean.y + sin(a) * r, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;
const DEVIL_F = FOG_F + /* glsl */ `
uniform vec3 uCol;
uniform float uTime;
varying vec2 vUv;
varying float vEnv;
void main() {
  float u = vUv.x * 2.0 - 1.0, v = vUv.y;
  float a = (1.0 - u * u) * smoothstep(0.0, 0.12, v) * (1.0 - smoothstep(0.55, 1.0, v)) * (0.5 + 0.5 * sin(v * 18.0 - uTime * 9.0 + u * 4.0)) * vEnv * 0.45;
  gl_FragColor = vec4(uCol, a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;

/** createDevils(max, hex) → { mesh, spawn(x, z, vx, vz, t0, life, scale, seed), alive(t) } */
export function createDevils(max, hex) {
  const base = new THREE.PlaneGeometry(1, 1, 1, 16);
  const g = new THREE.InstancedBufferGeometry();
  g.index = base.index;
  g.setAttribute('position', base.getAttribute('position'));
  g.setAttribute('uv', base.getAttribute('uv'));
  const D = new Float32Array(max * 4), E = new Float32Array(max * 4);
  for (let i = 0; i < max; i++) D[i * 4 + 2] = -1e6;
  instAttr(g, 'aD', D);
  instAttr(g, 'aE', E);
  g.instanceCount = 0;
  const mat = shaderMat(DEVIL_V, DEVIL_F, { uTime: { value: 0 }, uCol: { value: new THREE.Color(hex) } }, { transparent: true, depthWrite: false, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(g, mat);
  mesh.name = 'stage:devils';
  mesh.frustumCulled = false;
  // 살아 있는 기둥이 모두 화면 밖일 때 (DEVIL_V 의 식: 가운데 c, 기울기 1.3, 반지름 2.95 × 크기)
  unseenWhen(mesh, (v) => {
    const t = mat.uniforms.uTime.value;
    for (let i = 0; i < max * 4; i += 4) {
      const age = t - D[i + 2], k = Math.abs(E[i + 3]), w = 1.8 + 3 * k, q = D[i + 3], x = D[i] + E[i] * age + Math.sin(age * 0.4 + q * 6) * 3, z = D[i + 1] + E[i + 1] * age + Math.cos(age * 0.33 + q * 4) * 2;
      if (age > -0.1 && age < E[i + 2] + 0.1 && !v.out(x - w, -0.5, z - w, x + w, 9 * k + 0.5, z + w)) return false;
    }
    return true;
  });
  mesh.renderOrder = 5;
  let next = 0;
  return {
    mesh, uniforms: mat.uniforms,
    spawn(x, z, vx, vz, t0, life, scale, seed) {
      if (!max) return;
      const i = next;
      next = (next + 1) % max;
      const o = i * 4;
      D[o] = x; D[o + 1] = z; D[o + 2] = t0; D[o + 3] = seed;
      E[o] = vx; E[o + 1] = vz; E[o + 2] = life; E[o + 3] = scale;
      g.attributes.aD.needsUpdate = true;
      g.attributes.aE.needsUpdate = true;
      g.instanceCount = max;
    },
    alive(t) { for (let i = 0; i < max; i++) if (t - D[i * 4 + 2] < E[i * 4 + 2]) return true; return false; },
  };
}

// ── beams (open cone, apex at origin, axis +Z, additive) ────────────────────

const BEAM_V = /* glsl */ `
varying float vV;
varying vec3 vN, vW, vCol, vAx;
void main() {
  mat4 m = modelMatrix * instanceMatrix;
  vec4 w = m * vec4(position, 1.0);
  vV = position.z;
  vW = w.xyz;
  vN = mat3(m) * normal;
  vAx = mat3(m) * vec3(0.0, 0.0, 1.0);
  vCol = vec3(1.0);
  #ifdef USE_INSTANCING_COLOR
  vCol = instanceColor;
  #endif
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
const BEAM_F = /* glsl */ `
varying float vV;
varying vec3 vN, vW, vCol, vAx;
void main() {
  vec3 v = normalize(cameraPosition - vW);
  float a = pow(1.0 - vV, 1.5) * pow(abs(dot(normalize(vN), v)), 1.5);
  a *= 1.0 - 0.85 * smoothstep(0.6, 0.95, abs(dot(normalize(vAx), v)));   // looking down the cone: fade, no white fan
  // no colorspace_fragment: additive light drawn straight to the screen (low quality has no post pass) would be lifted
  // to sRGB before the add and turn half the picture white. With the post pass that include is a no-op anyway.
  gl_FragColor = vec4(vCol * a, 1.0);
}`;

/** createBeams(max) → { mesh, begin(), add(ax, ay, az, tx, ty, tz, radius, color, k), end() → count } */
export function createBeams(max) {
  const seg = 16, pos = [0, 0, 0], nrm = [0, 0, 0], idx = [];
  for (let i = 0; i <= seg; i++) {
    const a = (i / seg) * Math.PI * 2;
    pos.push(Math.cos(a), Math.sin(a), 1);
    nrm.push(Math.cos(a), Math.sin(a), 0);
    if (i < seg) idx.push(0, i + 1, i + 2);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  geo.setIndex(idx);
  const mat = new THREE.ShaderMaterial({ vertexShader: BEAM_V, fragmentShader: BEAM_F, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, toneMapped: false });
  const mesh = new THREE.InstancedMesh(geo, mat, max);
  mesh.name = 'stage:beams';
  mesh.frustumCulled = false;
  mesh.renderOrder = 7;
  const c = new THREE.Color(), m = new THREE.Matrix4(), x = new THREE.Vector3(), y = new THREE.Vector3(), z = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < max; i++) mesh.setColorAt(i, c.setRGB(0, 0, 0));
  mesh.count = 0;
  let n = 0;
  return {
    mesh,
    begin() { n = 0; },
    add(ax, ay, az, tx, ty, tz, radius, color, k) {
      if (n >= max || k <= 0.001) return;
      z.set(tx - ax, ty - ay, tz - az);
      const len = z.length() || 1;
      z.multiplyScalar(1 / len);
      x.crossVectors(Math.abs(z.y) > 0.99 ? x.set(1, 0, 0) : up, z).normalize();
      y.crossVectors(z, x);
      m.makeBasis(x.multiplyScalar(radius), y.multiplyScalar(radius), z.multiplyScalar(len)).setPosition(ax, ay, az);
      mesh.setMatrixAt(n, m);
      mesh.setColorAt(n, c.copy(color).multiplyScalar(k));
      n++;
    },
    end() {
      mesh.count = n;
      if (n) { mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor.needsUpdate = true; }
      return n;
    },
  };
}

// ── material patches ─────────────────────────────────────────────────────────

/** Pitch ground: 6 light pools (x, z, r, k) + colours, ice aurora tint (k, t), lava emissive pulse, grade (dim × gold tint). → uniforms */
export function patchGround(mat) {
  const U = {
    uPool: { value: Array.from({ length: 6 }, () => new THREE.Vector4(0, 0, 1, 0)) },
    uPoolC: { value: Array.from({ length: 6 }, () => new THREE.Color(1, 1, 1)) },
    uAur: { value: new THREE.Vector4() }, uAurC0: { value: new THREE.Color() }, uAurC1: { value: new THREE.Color() },
    uLava: { value: 1 }, uGrade: { value: new THREE.Color(1, 1, 1) },
    uSpecK: { value: 1 },            // direct-light specular gain (ice: < 1 so sun / rim never blow a glare blob on the pitch, V8)
  };
  const prev = mat.onBeforeCompile;
  mat.onBeforeCompile = (sh, r) => {
    if (prev) prev(sh, r);
    Object.assign(sh.uniforms, U);
    sh.vertexShader = 'varying vec3 vHkW;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvHkW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = 'varying vec3 vHkW;\nuniform vec4 uPool[6], uAur;\nuniform vec3 uPoolC[6], uAurC0, uAurC1, uGrade;\nuniform float uLava, uSpecK;\n' + sh.fragmentShader
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= uLava;')
      .replace('vec3 totalSpecular = reflectedLight.directSpecular +', 'vec3 totalSpecular = reflectedLight.directSpecular * uSpecK +')
      .replace('#include <opaque_fragment>', `vec3 hkL = vec3(0.0);
for (int i = 0; i < 6; i++) { float f = 1.0 - smoothstep(0.0, uPool[i].z, length(vHkW.xz - uPool[i].xy)); hkL += uPoolC[i] * uPool[i].w * f * f; }
if (uAur.x > 0.0) { float b = 0.5 + 0.5 * sin(vHkW.x * 0.21 + uAur.y * 0.3 + sin(vHkW.z * 0.17 + uAur.y * 0.2) * 2.0); hkL += mix(uAurC0, uAurC1, 0.5 + 0.5 * sin(vHkW.z * 0.1 + uAur.y * 0.1)) * b * b * uAur.x; }
outgoingLight = outgoingLight * uGrade + diffuseColor.rgb * hkL;
#include <opaque_fragment>`);
  };
  mat.customProgramCacheKey = () => 'hkground';
  mat.needsUpdate = true;
  return U;
}

/** Palms: bend ∝ y², per-instance phase. U = { value: Vector2(time, amplitude) } shared by all palm materials */
export function patchSway(mat, U) {
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uSway = U;
    sh.vertexShader = 'uniform vec2 uSway;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
float hkS = transformed.y * transformed.y * 0.006 * uSway.y, hkP = 0.0;
#ifdef USE_INSTANCING
hkP = instanceMatrix[3].x * 0.37 + instanceMatrix[3].z * 0.21;
#endif
transformed.x += sin(uSway.x * 1.9 + hkP) * hkS;
transformed.z += cos(uSway.x * 1.4 + hkP) * hkS * 0.6;`);
  };
  mat.customProgramCacheKey = () => 'hksway';
  mat.needsUpdate = true;
}

/** Lanterns / lamps: per-instance emissive flicker. U = { value: Vector3(time, depth 0…1, speed) } */
export function patchFlicker(mat, U) {
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uFlk = U;
    sh.vertexShader = 'varying float vHkF;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvHkF = float(gl_InstanceID);');
    sh.fragmentShader = 'varying float vHkF;\nuniform vec3 uFlk;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
float hkT = uFlk.x * uFlk.z + vHkF * 1.7;
totalEmissiveRadiance *= 1.0 - uFlk.y * (0.5 + 0.5 * sin(hkT * 3.1) * sin(hkT * 1.7 + 1.3));`);
  };
  mat.customProgramCacheKey = () => 'hkflicker';
  mat.needsUpdate = true;
}
