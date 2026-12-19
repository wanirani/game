// src/gfx/stage/crowd.js — the crowd (STADIUM_SPEC 4.1–4.4, 4.9, 4.10). Owner gfx-stage.
// One seat model (lower stands, upper tiers, corners, wall tops, sand groups), team sections, code-built 3D fans and billboard cards
// sharing one animation chunk (CROWD_GLSL) driven by crowdmood.js. Fans 1 dc + cards 1 dc; Lambert, so rig dims/strobes reach them.

import * as THREE from '../three.js';
import { loadGLB } from '../gltf.js';
import { hashF } from './crowdmood.js';

/** stand.glb meta (used when the catalog has none) */
export const STAND_META_DEFAULT = Object.freeze({
  seatRows: [{ y: 1.2, z: 1.48 }, { y: 1.7, z: 0.58 }, { y: 2.2, z: -0.32 }, { y: 2.7, z: -1.22 }],
  seatBlocksX: [[-6, -3.5], [-2.5, 2.5], [3.5, 6]],
});
/** per-pitch stadium extras (look.stadium overrides) */
const STADIUM = { grass: { upper: 1, corners: 1 }, ice: { upper: 1 }, palace: { upper: 1 }, dirt: { wallFans: 1 }, beach: { sandFans: 1 } };
const UPPER_ROWS = [0, 1, 2, 3, 4, 5].map((k) => ({ y: 7.8 + 0.62 * k, z: -3.0 - 0.95 * k }));
const UPPER_BLOCKS = [[-5.5, -0.5], [0.5, 5.5]];
const CORNER_ROWS = [0, 1, 2, 3].map((k) => ({ y: 1.2 + 0.5 * k, z: 1.48 - 0.9 * k, w: 4.4 + 0.5 * k }));
// denim, charcoal, sand, olive, burgundy, cream, grey, navy
const NEUTRAL = ['#3E5680', '#38383E', '#BBA57E', '#646B42', '#6C2734', '#D9CDB0', '#7E8187', '#25324F'];
const DEFAULT_COLORS = [{ primary: '#2F62C8', secondary: '#F2F2F2', accent: '#F4C431' }, { primary: '#C83A32', secondary: '#202020', accent: '#F2F2F2' }];

const GLSL_COMMON = /* glsl */`
uniform float uCT;
uniform vec4 uA[3], uB[3], uG[2], uW, uBall;
uniform vec3 uSC[6];
attribute vec4 aSeat, aLook, aCol, aCard;
varying vec3 vHk;
float hS, hJ, hLean, hGasp, hWave, hUp, hClap, hDesp, hRoll, hCard;
vec4 hA, hB;
vec3 rx(vec3 v, float a) { float c = cos(a), s = sin(a); return vec3(v.x, c * v.y + s * v.z, c * v.z - s * v.y); }
vec3 ry(vec3 v, float a) { float c = cos(a), s = sin(a); return vec3(c * v.x + s * v.z, v.y, c * v.z - s * v.x); }
vec3 rz(vec3 v, float a) { float c = cos(a), s = sin(a); return vec3(c * v.x - s * v.y, s * v.x + c * v.y, v.z); }
vec3 skinCol() { float k = mod(aLook.x, 8.); vec3 c = k < .5 ? vec3(.93,.72,.58) : k < 1.5 ? vec3(.8,.58,.43) : k < 2.5 ? vec3(.62,.42,.29) : k < 3.5 ? vec3(.42,.27,.18) : k < 4.5 ? vec3(.97,.82,.7) : vec3(.7,.5,.35); return c * c; }
vec3 cardCol() { return uBall.w > .5 ? (mod(floor(aCard.w * 9.) + floor(aSeat.w * 3.), 2.) < .5 ? vec3(1., .55, .08) : vec3(.9)) : aCard.rgb; }
void hkEval(vec3 W) {
  int s = int(aSeat.y + .5);
  hA = uA[s]; hB = uB[s];
  float r = aSeat.z, ph = aSeat.w;
  hGasp = 0.;
  for (int i = 0; i < 2; i++) {
    vec4 g = uG[i];
    float d = length(W.xz - g.xy), t = uCT - g.z - d / 18.;
    hGasp = max(hGasp, g.w * clamp(1. - d / 60., .3, 1.) * smoothstep(0., .12, t) * (1. - smoothstep(.12, .75, t)));
  }
  float wd = mod(aSeat.x - uW.x + uW.z * .5, uW.z) - uW.z * .5;
  hWave = uW.y * exp(-wd * wd / 3.06);
  hDesp = hA.w * (.7 + .3 * r);
  hS = max(step(7.5, aLook.x), smoothstep(.35 * r, .35 * r + .45, max(hA.y, hWave))) * (1. - hDesp);
  hJ = hB.z * hS * .32 * pow(abs(sin(6.2832 * ((1.6 + .6 * r) * uCT + ph))), .7);
  hLean = .28 * hA.x - .32 * hGasp + .3 * hDesp;
  hUp = max(max(hB.x * (.75 + .25 * r), hWave), .9 * hA.z) * (1. - hDesp);
  hClap = hB.y * (1. - min(1., hUp * 2.));
  hRoll = .06 * sin(6.2832 * (.31 * uCT + ph));
  hCard = smoothstep(0., 1., 1.6 * uW.w - .6 * aCard.w);
}
`;

// 3D fan (origin = seat top, faces +Z): legs unfold about the hip, arms about the shoulder, head yaws to the ball; then
// the upper body leans/rolls about the hip and everything lifts by the stand-up (+ jump)
const FAN_VERT = /* glsl */`#include <beginnormal_vertex>
vec3 W = instanceMatrix[3].xyz;
hkEval(W);
float part = aPart.x, w = aPart.y, ph = aSeat.w;
int s = int(aSeat.y + .5);
vec3 p = position, n = objectNormal, hip = vec3(0., .07, 0.);
vHk = aCol.rgb;
if (part < .5) {
  float ang = -1.45 * hS;
  if (w < 1.5) { p = rx(p - hip, ang) + hip; n = rx(n, ang); }
  else p += rx(vec3(0., 0., .4), ang) - vec3(0., 0., .4);
  float r = fract(aSeat.z * 7.31);
  vHk = r < .45 ? vec3(.05, .08, .16) : r < .7 ? vec3(.03, .03, .04) : r < .85 ? vec3(.28, .22, .13) : vec3(.12, .12, .13);
} else {
  if ((part > 2.5 && part < 4.5) || part > 7.5) {
    float sx = part > 3.5 ? 1. : -1.;
    float a = mix(mix(mix(mix(mix(.15, 2.8, hUp), 1.25, hClap), 1.5, hGasp), 2.5, hDesp), 2.1, hCard);
    a += hA.z > .5 ? .25 * hA.z * sin(6.2832 * (2.2 * uCT + ph)) : 0.;
    float el = max(hGasp * 1.6, hDesp * 2.);
    float sp = sx * (.1 + .25 * hUp + .45 * hDesp - hClap * (.4 + .2 * sin(20.1 * uCT + 6. * ph)));
    if (aLook.w > .5 && sx > 0.) { a = 2.85; el = 0.; sp = .15 + (.1 + .5 * clamp(hA.z + hB.x + .5 * hS, 0., 1.)) * sin(6.2832 * (1.1 * uCT + ph)); }
    else if (part > 7.5) p = vec3(.255, .58, 0.);
    vec3 sh = vec3(.255 * sx, .58, 0.), q = p - sh;
    if (part > 7.5) { q.z += .12 * pow(max(w, 0.), 1.4) * sin(6. * w - 7. * uCT + 6. * ph); vHk = w < 0. ? vec3(.2) : w < .5 ? uSC[s] : uSC[s + 3]; }
    else if (w > .5) { q = rx(q + vec3(0., .25, 0.), el) - vec3(0., .25, 0.); n = rx(n, el); }
    q = rz(rx(q, a), sp); n = rz(rx(n, a), sp);
    p = q + sh;
    if (part < 7.5 && w > .84) vHk = skinCol();
  } else if (part > 1.5 && part < 5.5) {
    vec3 lb = (vec3(uBall.x, 0., uBall.y) - W) * mat3(instanceMatrix), nk = vec3(0., .6, 0.);
    float yaw = clamp(.6 * atan(lb.x, max(lb.z, 1.)), -.7, .7) + .3 * hDesp * sin(3.77 * uCT + 6. * ph);
    if (part > 4.5) {
      p.y += w > .5 && w < 1.5 ? (aLook.y > 1.5 ? .05 : -.03) : 0.;
      p = aLook.y < .5 || (w > 1.5 && aLook.y > 1.5) ? nk : p;
      vHk = aLook.y > 1.5 ? uSC[s + 3] : uSC[s];
    } else {
      float r = fract(aSeat.w * 5.17);
      vHk = w < .5 ? skinCol() : r < .55 ? vec3(.012, .01, .008) : r < .8 ? vec3(.07, .035, .015) : r < .92 ? vec3(.32, .2, .07) : vec3(.3);
    }
    p = ry(rx(p - nk, .5 * hDesp - .25 * hGasp), yaw) + nk; n = ry(rx(n, .5 * hDesp), yaw);
  } else if (part > 5.5 && part < 6.5) {
    float k = aLook.z * smoothstep(.55, .9, hUp);
    vec3 c = vec3(0., 1.24, .06);
    p = ry((p - c) * vec3(1., k, k), .5 * hB.w * sin(15.7 * uCT + 6. * ph)) + c;
    vHk = fract((p.x + .32) * 4.7) < .5 ? uSC[s] : uSC[s + 3];
  } else if (part > 6.5) {
    vec3 c = vec3(0., .92, .22);
    p = (p - c) * hCard + c; vHk = cardCol();
  }
  p = rz(rx(p - hip, hLean), hRoll) + hip; n = rz(rx(n, hLean), hRoll);
}
p.y += .48 * hS + hJ;
objectNormal = n;
vec3 hkP = p;`;

// billboard card: quad yawed to the camera; silhouette drawn by an SDF in the fragment
const CARD_VERT = /* glsl */`#include <beginnormal_vertex>
vec3 W = instanceMatrix[3].xyz;
hkEval(W);
vec3 ld = (cameraPosition - W) * mat3(instanceMatrix); ld.y = 0.; ld = normalize(ld + vec3(0., 0., 1e-3));
float H = 1.2 + .5 * hS, sx = .8;
if (uAt > .5) {   // Fable art: one sliced fan per seat (seated strips / cheering strips)
  vec4 r = uRect[int(hS > .5 ? floor(aSeat.z * uRN.y) + uRN.x : floor(aSeat.z * uRN.x))];
  sx = (H + .62) * .6667 * (r.z - r.x) / max(r.w - r.y, 1e-3);
  vUvA = vec2(mix(r.x, r.z, position.x + .5), mix(r.w, r.y, position.y + .5));
}
vP = vec2(position.x * sx, (position.y + .5) * (H + .62));
vec3 hkP = vec3(ld.z, 0., -ld.x) * vP.x + vec3(0., vP.y + hJ - .3, 0.);
objectNormal = normalize(ld + vec3(0., .7, 0.));
int s = int(aSeat.y + .5);
vS = vec4(H, max(max(hUp, hClap * .45), hCard * .8), hCard, aLook.y);
vHk = aCol.rgb; vSk = skinCol(); vCd = cardCol(); vHt = aLook.y > 1.5 ? uSC[s + 3] : uSC[s];`;

const CARD_FRAG = /* glsl */`
if (uAt > .5) {
  vec4 ta = texture2D(uAtlas, vUvA);
  if (ta.a < .5) discard;
  float mx = max(ta.r, max(ta.g, ta.b)), mn = min(ta.r, min(ta.g, ta.b));
  float nt = (1. - smoothstep(.06, .16, mx - mn)) * smoothstep(.12, .3, mx) * (1. - smoothstep(.7, .9, mx));
  diffuseColor.rgb *= mix(ta.rgb, vHk * (.45 + mx), nt * .85);
} else {
float H = vS.x; vec2 p = vP;
vec2 q = vec2(abs(p.x), p.y), sh = vec2(.17, H - .33), e = sh + vec2(.06 + .12 * vS.y, mix(-.4, .5, vS.y));
vec2 d0 = abs(p - vec2(0., H * .5 - .02)) - vec2(.15, H * .5 - .2);
float bd = length(max(d0, 0.)) + min(max(d0.x, d0.y), 0.) - .05;
float hd = length((p - vec2(0., H - .13)) * vec2(1., .88)) - .115;
vec2 pa = q - sh, ba = e - sh;
float ad = length(pa - ba * clamp(dot(pa, ba) / dot(ba, ba), 0., 1.)) - .045;
vec2 d1 = abs(p - vec2(0., H + .02)) - vec2(.28, .22) * vS.z;
float cd = vS.z > .02 ? length(max(d1, 0.)) + min(max(d1.x, d1.y), 0.) : 9.;
if (min(min(bd, hd), min(ad, cd)) > 0.) discard;
vec3 c = cd < 0. ? vCd : hd < 0. ? (vS.w > .5 && p.y > H - .1 ? vHt : vSk) : (ad < 0. && length(q - e) < .07 ? vSk : vHk);
diffuseColor.rgb *= c;
}`;

const DESAT = '#include <opaque_fragment>\ngl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(dot(gl_FragColor.rgb, vec3(.3, .59, .11))), uBall.z);';

function crowdMaterial(uniforms, card) {
  const m = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms);
    const vary = card ? 'varying vec2 vP, vUvA;\nvarying vec4 vS;\nvarying vec3 vSk, vCd, vHt;\nuniform float uAt;\n' : '';
    sh.vertexShader = GLSL_COMMON + vary + (card ? 'uniform vec4 uRect[64];\nuniform vec2 uRN;\n' : 'attribute vec2 aPart;\n') + sh.vertexShader
      .replace('#include <beginnormal_vertex>', card ? CARD_VERT : FAN_VERT)
      .replace('#include <begin_vertex>', 'vec3 transformed = hkP;');
    sh.fragmentShader = 'uniform vec4 uBall;\nvarying vec3 vHk;\n' + vary + (card ? 'uniform sampler2D uAtlas;\n' : '') + sh.fragmentShader
      .replace('#include <color_fragment>', card ? CARD_FRAG : 'diffuseColor.rgb *= vHk;')
      .replace('#include <opaque_fragment>', DESAT);
  };
  m.customProgramCacheKey = () => (card ? 'hk-crowd-card' : 'hk-crowd-fan');
  return m;
}

// ── procedural fan (74 tris, origin at the seat top, faces +Z; aPart = (part, weight)) ──────────────────────────────
// parts: 0 legs (w 1 thigh, 2 shin), 1 torso, 2 head (w 1 hair), 3/4 arms (w = down the arm), 5 hat (w 1 crown, 2 brim),
// 6 scarf, 7 tifo card, 8 held flag (w -1 pole, else along the cloth)

/** Builds the fan geometry. Pure apart from three. */
export function fanGeometry() {
  const P = [], N = [], A = [];
  const quad = (part, w, v, inside) => {
    const [a, b, c] = v;
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz) || 1;
    if (inside && nx * (a[0] - inside[0]) + ny * (a[1] - inside[1]) + nz * (a[2] - inside[2]) < 0) { nx = -nx; ny = -ny; nz = -nz; }
    for (const k of v.length === 3 ? [0, 1, 2] : [0, 1, 2, 0, 2, 3]) {
      const p = v[k];
      P.push(p[0], p[1], p[2]); N.push(nx / l, ny / l, nz / l); A.push(part, typeof w === 'function' ? w(p) : w);
    }
  };
  // tapered box around (cx, cz): bottom half sizes (hw0, hd0) at y0, top (hw1, hd1) at y1; faces = subset of '+x-x+y-y+z-z'
  const tbox = (part, w, cx, cz, y0, y1, hw0, hd0, hw1, hd1, faces) => {
    const b = (sx, sz) => [cx + sx * hw0, y0, cz + sz * hd0], t = (sx, sz) => [cx + sx * hw1, y1, cz + sz * hd1];
    const F = { '+z': [b(-1, 1), b(1, 1), t(1, 1), t(-1, 1)], '-z': [b(1, -1), b(-1, -1), t(-1, -1), t(1, -1)],
      '+x': [b(1, 1), b(1, -1), t(1, -1), t(1, 1)], '-x': [b(-1, -1), b(-1, 1), t(-1, 1), t(-1, -1)],
      '+y': [t(-1, 1), t(1, 1), t(1, -1), t(-1, -1)], '-y': [b(-1, -1), b(1, -1), b(1, 1), b(-1, 1)] };
    for (let i = 0; i < faces.length; i += 2) quad(part, w, F[faces.slice(i, i + 2)]);
  };
  tbox(0, 1, 0, 0.185, 0, 0.15, 0.16, 0.235, 0.16, 0.235, '+z+x-x+y');              // thighs (seated)
  tbox(0, 2, 0, 0.36, -0.32, 0.12, 0.14, 0.06, 0.15, 0.06, '+z+x-x');               // shins
  tbox(1, 0, 0, -0.01, 0.02, 0.6, 0.17, 0.11, 0.2, 0.12, '+z+x-x+y');               // torso
  const arm = (p) => Math.min(1, Math.max(0, (0.58 - p[1]) / 0.5));
  tbox(3, arm, -0.255, 0, 0.06, 0.58, 0.045, 0.05, 0.055, 0.055, '+z-z+x-x');      // arm L
  tbox(4, arm, 0.255, 0, 0.06, 0.58, 0.045, 0.05, 0.055, 0.055, '+z-z+x-x');       // arm R
  tbox(2, 0, 0, 0.005, 0.62, 0.84, 0.075, 0.09, 0.1, 0.105, '+z+x-x');              // face
  tbox(2, 1, 0, -0.005, 0.82, 0.92, 0.105, 0.12, 0.095, 0.11, '+z-z+x-x+y');        // hair
  const hb = [[-0.115, 0.86, 0.125], [0.115, 0.86, 0.125], [0.115, 0.86, -0.125], [-0.115, 0.86, -0.125]], apex = [0, 0.99, -0.01];
  for (let i = 0; i < 4; i++) quad(5, (p) => (p === apex ? 1 : 0), [hb[i], hb[(i + 1) & 3], apex], [0, 0.8, 0]);   // hat crown
  quad(5, 2, [[-0.1, 0.865, 0.1], [0.1, 0.865, 0.1], [0.1, 0.865, 0.24], [-0.1, 0.865, 0.24]], [0, 0, 0.15]);     // cap brim
  quad(6, 0, [[-0.32, 1.18, 0.06], [0, 1.18, 0.06], [0, 1.3, 0.06], [-0.32, 1.3, 0.06]]);                       // scarf
  quad(6, 0, [[0, 1.18, 0.06], [0.32, 1.18, 0.06], [0.32, 1.3, 0.06], [0, 1.3, 0.06]]);
  quad(7, 0, [[-0.26, 0.7, 0.22], [0.26, 0.7, 0.22], [0.26, 1.14, 0.22], [-0.26, 1.14, 0.22]]);                 // tifo card
  // held flag on the right hand, in hanging-arm space: pole beyond the hand, cloth outward (+x)
  quad(8, -1, [[0.25, 0.06, 0], [0.28, 0.06, 0], [0.28, -0.98, 0], [0.25, -0.98, 0]]);
  for (let i = 0; i < 4; i++) {
    const x0 = 0.28 + i * 0.19, x1 = x0 + 0.19;
    quad(8, (p) => (p[0] - 0.28) / 0.76, [[x0, -0.48, 0], [x1, -0.48, 0], [x1, -0.98, 0], [x0, -0.98, 0]]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g.setAttribute('aPart', new THREE.Float32BufferAttribute(A, 2));
  return g;
}

// ── seats ──────────────────────────────────────────────────────────────────

function rowsOf(out, M, rows, blocks, src, step = 0.5) {
  rows.forEach((row, r) => {
    for (const [x0, x1] of blocks) {
      const n = Math.round((x1 - x0) / step);
      for (let k = 0; k < n; k++) out.push({ M, x: x0 + step * (k + 0.5), y: row.y, z: row.z, row: r, src });
    }
  });
}

const _v = new THREE.Vector3(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _m = new THREE.Matrix4(), _o = new THREE.Matrix4();
function facing(x, z) { return new THREE.Matrix4().makeRotationY(Math.atan2(-x, -z)).setPosition(x, 0, z); }

/** Seat list for this arena (pure apart from three math). opts = { stands, meta, pitchId, look, walls } */
export function seatList({ stands, meta, pitchId, look, walls = [] }) {
  const m = meta && meta.seatRows ? meta : STAND_META_DEFAULT;
  const cfg = { ...(STADIUM[pitchId] || {}), ...((look && look.stadium) || {}) };
  const out = [];
  for (const M of stands) rowsOf(out, M, m.seatRows, m.seatBlocksX, 0);
  if (cfg.upper) for (const M of stands) rowsOf(out, M, UPPER_ROWS, UPPER_BLOCKS, 1);
  const corners = cfg.corners ? [-1, 1].map((s) => new THREE.Matrix4().makeRotationY(-s * 0.7).setPosition(s * 21.2, 0, -20.5)) : [];
  for (const M of corners) CORNER_ROWS.forEach((row, r) => { for (let k = 0; k < 10; k++) out.push({ M, x: (k / 9 - 0.5) * row.w, y: row.y, z: row.z, row: r, src: 2 }); });
  if (cfg.wallFans) for (const M of walls) rowsOf(out, M, [{ y: 1.55, z: 0.1 }], [[-2.75, 2.75]], 3, 0.55);
  if (cfg.sandFans) {
    const rnd = (i) => hashF(i, 91);
    for (const sx of [-1, 1]) for (let i = 0; i < 30; i++) {
      const a = rnd(i * 2 + (sx > 0 ? 1 : 0)) * 6.283, r = 0.6 + 2.6 * Math.sqrt(rnd(i * 2 + 60));
      const x = sx * (32 + Math.cos(a) * r * 0.7), z = 9 + Math.sin(a) * r;
      out.push({ M: facing(x, z), x: 0, y: 0.24, z: 0, row: 0, src: 4 });
    }
  }
  for (const s of out) {
    _v.set(s.x, s.y, s.z).applyMatrix4(s.M);
    s.wx = _v.x; s.wy = _v.y; s.wz = _v.z;
  }
  // compact ring coordinate (the wave jumps gaps between stands)
  const order = out.map((s, i) => i).sort((a, b) => Math.atan2(out[a].wz, out[a].wx) - Math.atan2(out[b].wz, out[b].wx));
  let acc = 0, prev = null;
  for (const i of order) {
    const s = out[i], ang = Math.atan2(s.wz, s.wx) * 30;
    if (prev !== null) acc += Math.min(Math.max(ang - prev, 0), 1.5);
    s.ring = acc; prev = ang;
  }
  return { seats: out, ringLen: acc + 1.5, corners, upper: !!cfg.upper };
}

// ── Fable crowd cards (4.10): tex/crowd/1..6.webp → 1024×1536 atlas; fans sliced at alpha-column valleys ──────────────
// Strict probe: only when the manifest lists all six (no guessing requests). Without them: dummy 1×1 texture, uAt = 0, same program.

const ART = [1, 2, 3, 4, 5, 6].map((k) => 'tex/crowd/' + k + '.webp');
let dummyTex = null;

async function crowdArt(assets) {
  if (!assets || typeof document === 'undefined' || !ART.every((p) => assets.has(p) === true)) return null;
  const imgs = await Promise.all(ART.map((p) => assets.image(p)));
  if (imgs.some((im) => !im)) return null;
  const W = 1024, SH = 256, cv = document.createElement('canvas');
  cv.width = W; cv.height = SH * 6;
  const g = cv.getContext('2d', { willReadFrequently: true });
  const rects = [[], []];   // strips 1–3 seated, 4–6 cheering
  imgs.forEach((im, k) => {
    g.drawImage(im, 0, k * SH, W, SH);
    const a = g.getImageData(0, k * SH, W, SH).data, col = new Float32Array(W);
    let mx = 0;
    for (let x = 0; x < W; x++) { let t = 0; for (let y = 0; y < SH; y += 2) t += a[(y * W + x) * 4 + 3]; col[x] = t; mx = Math.max(mx, t); }
    for (let x = 0; x < W;) {
      while (x < W && col[x] < mx * 0.03) x++;
      const x0 = x;
      while (x < W && col[x] >= mx * 0.03) x++;
      if (x - x0 < 12) continue;
      let y0 = -1, y1 = -1;
      for (let y = 0; y < SH; y++) {
        let hit = false;
        for (let xx = x0; xx < x && !hit; xx += 2) hit = a[(y * W + xx) * 4 + 3] > 128;
        if (hit) { if (y0 < 0) y0 = y; y1 = y; }
      }
      const r = rects[k < 3 ? 0 : 1];
      if (y0 >= 0 && r.length < 32) r.push([x0 / W, (k * SH + y0) / (SH * 6), x / W, (k * SH + y1 + 1) / (SH * 6)]);
    }
  });
  if (!rects[0].length && !rects[1].length) return null;
  if (!rects[0].length) rects[0] = rects[1]; else if (!rects[1].length) rects[1] = rects[0];
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace; tex.flipY = false;
  return { tex, rects };
}

// ── build ──────────────────────────────────────────────────────────────────

function instAttr(geo, name, n) {
  const a = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4);
  geo.setAttribute(name, a);
  return a;
}

/**
 * buildCrowd({ stands, meta, density, pitchId, look, walls, mood }) → Promise<Crowd>
 * Crowd = { group, count, fans, cards, seats, ultras: [idx[], idx[]], ringLen, setTeams(match), update(dt, realDt, match), stats }
 */
export async function buildCrowd({ stands, meta, density = 1, pitchId, look, walls, mood, assets = null }) {
  const group = new THREE.Group();
  group.name = 'crowd';
  const { seats, ringLen, corners, upper } = seatList({ stands, meta, pitchId, look, walls });
  const art = await crowdArt(assets);
  const share = art ? 0 : density >= 0.5 ? Math.min(1, density) : 0;   // the art replaces the 3D fans on every tier
  const byDist = seats.map((s, i) => i).sort((a, b) => Math.hypot(seats[a].wx, seats[a].wz) - Math.hypot(seats[b].wx, seats[b].wz));
  const n3 = Math.round(seats.length * share);
  byDist.forEach((si, k) => { seats[si].card = k >= n3; });
  const uniforms = {
    uCT: { value: 0 }, uA: { value: [0, 1, 2].map(() => new THREE.Vector4()) }, uB: { value: [0, 1, 2].map(() => new THREE.Vector4()) },
    uG: { value: [new THREE.Vector4(0, 0, -9, 0), new THREE.Vector4(0, 0, -9, 0)] }, uW: { value: new THREE.Vector4(0, 0, ringLen, 0) },
    uBall: { value: new THREE.Vector4() }, uSC: { value: [0, 1, 2, 3, 4, 5].map(() => new THREE.Color()) },
    uAt: { value: art ? 1 : 0 }, uRN: { value: new THREE.Vector2(art ? art.rects[0].length : 1, art ? art.rects[1].length : 1) },
    uRect: { value: Array.from({ length: 64 }, (_, i) => { const r = art && (i < art.rects[0].length ? art.rects[0][i] : art.rects[1][i - art.rects[0].length]); return r ? new THREE.Vector4(...r) : new THREE.Vector4(); }) },
    uAtlas: { value: art ? art.tex : (dummyTex = dummyTex || Object.assign(new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1), { needsUpdate: true })) },
  };
  const meshes = [];
  for (const card of [false, true]) {
    const list = seats.filter((s) => s.card === card);
    if (!list.length) continue;
    const geo = card ? new THREE.PlaneGeometry(1, 1) : fanGeometry();
    if (card) { geo.deleteAttribute('uv'); geo.deleteAttribute('normal'); geo.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(12), 3)); }
    const attrs = { aSeat: instAttr(geo, 'aSeat', list.length), aLook: instAttr(geo, 'aLook', list.length), aCol: instAttr(geo, 'aCol', list.length), aCard: instAttr(geo, 'aCard', list.length) };
    const inst = new THREE.InstancedMesh(geo, crowdMaterial(uniforms, card), list.length);
    list.forEach((s, i) => {
      s.mesh = meshes.length; s.i = i;
      const h = card ? 1 : 0.92 + 0.16 * hashF(s.src * 1000 + i, 7);
      _o.makeTranslation(s.x, s.y, s.z);
      _m.multiplyMatrices(s.M, _o).decompose(_v, _q, _s);
      inst.setMatrixAt(i, _m.compose(_v, _q, _s.set(h, h, h)));
    });
    inst.instanceMatrix.needsUpdate = true;
    inst.computeBoundingSphere();
    inst.boundingSphere.radius += 2;
    inst.castShadow = inst.receiveShadow = false;
    inst.frustumCulled = false;
    inst.name = card ? 'crowd:cards' : 'crowd:fans';
    group.add(inst);
    meshes.push({ inst, attrs, card });
  }
  // upper tiers / corners (Blender props, optional: without the GLB the seats still read as a floating terrace of fans)
  const extra = [];
  if (upper && stands.length) extra.push(['props/stand_upper.glb', stands]);
  if (corners.length) extra.push(['props/stand_corner.glb', corners]);
  for (const [path, mats] of extra) {
    const glb = await loadGLB(path);
    if (!glb) continue;
    glb.scene.updateMatrixWorld(true);
    glb.scene.traverse((o) => {
      if (!o.isMesh) return;
      const im = new THREE.InstancedMesh(o.geometry, o.material, mats.length);
      mats.forEach((M, i) => im.setMatrixAt(i, _m.multiplyMatrices(M, o.matrixWorld)));
      im.instanceMatrix.needsUpdate = true;
      im.computeBoundingSphere();
      im.castShadow = false; im.receiveShadow = true;
      im.name = 'crowd:' + path.slice(6, -4);
      group.add(im);
    });
  }
  const ultras = [[], []];
  let desat = 0;
  const crowd = {
    group, seats, ringLen, ultras, uniforms,
    count: seats.length,
    stats: { fans: n3, cards: seats.length - n3, art: !!art },
    /** Sections, shirts, looks and tifo for this match (null = title backdrop defaults). Allocates; once per match. */
    setTeams(match) {
      const T = match && match.teams;
      const cols = [0, 1].map((t) => (T && T[t] && T[t].colors) || DEFAULT_COLORS[t]);
      const homeSign = T && T[0] && T[0].dir ? -T[0].dir : -1;
      const c = new THREE.Color(), hsv = { h: 0, s: 0, l: 0 };
      const clampCol = (hex) => {
        c.set(hex || '#888888').getHSL(hsv);
        // S ≤ 0.75 and V in [0.18, 0.85] (HSL approximation)
        c.setHSL(hsv.h, Math.min(hsv.s, 0.75), Math.min(0.62, Math.max(0.14, hsv.l)));
        return c.clone();
      };
      const p0 = clampCol(cols[0].primary), p1 = clampCol(cols[1].primary);
      const close = Math.abs(p0.r - p1.r) + Math.abs(p0.g - p1.g) + Math.abs(p0.b - p1.b) < 0.25;
      const pal = [0, 1].map((t) => {
        const k = cols[t];
        const pri = t === 1 && close ? k.secondary : k.primary, sec = t === 1 && close ? k.primary : k.secondary;
        return [clampCol(pri), clampCol(sec), clampCol(k.accent || sec)];
      });
      const sc = uniforms.uSC.value;
      sc[0].copy(pal[0][0]); sc[1].copy(pal[1][0]); sc[2].set('#6A6E76');
      sc[3].copy(pal[0][1]); sc[4].copy(pal[1][1]); sc[5].set('#2A2D33');
      const neutral = NEUTRAL.map(clampCol);
      const weights = (s) => {
        const u = s.wx * homeSign;
        if (Math.abs(s.wx) > 25) return u > 0 ? [0.8, 0.1] : [0.1, 0.8];
        return u > 4 ? [0.7, 0.15] : u < -4 ? [0.15, 0.7] : [0.42, 0.42];
      };
      seats.forEach((s, i) => {
        const w = weights(s), k = hashF(i, 17);
        s.side = k < w[0] ? 0 : k < w[0] + w[1] ? 1 : 2;
        s.w = s.side < 2 ? w[s.side] : 0;
      });
      for (const t of [0, 1]) {
        const end = t === 0 ? homeSign : -homeSign;
        ultras[t] = seats.map((s, i) => i).filter((i) => seats[i].side === t && seats[i].w >= 0.7 && seats[i].src !== 4)
          .sort((a, b) => (seats[b].wx * end - seats[b].row * 3) - (seats[a].wx * end - seats[a].row * 3)).slice(0, 30);
      }
      const ultra = new Set([...ultras[0], ...ultras[1]]);
      const WHITE = new THREE.Color(0.9, 0.9, 0.9);
      const tifB = [0, 1].map((t) => { const k = pal[t][1]; return 0.2126 * k.r + 0.7152 * k.g + 0.0722 * k.b < 0.05 ? WHITE : k; });
      const pattern = [0, 1].map((t) => Math.floor(hashF(((T && T[t] && T[t].id) || 'ab').charCodeAt(0) + t * 7, 5) * 6));
      seats.forEach((s, i) => {
        const { attrs } = meshes[s.mesh], j = s.i * 4, side = s.side;
        const isU = ultra.has(i);
        let shirt;
        if (side === 2) shirt = neutral[Math.floor(hashF(i, 29) * 8)];
        else { const k = hashF(i, 23); shirt = k < 0.6 ? pal[side][0] : k < 0.85 ? pal[side][1] : k < 0.9 ? pal[side][2] : neutral[Math.floor(hashF(i, 31) * 8)]; }
        const hatK = hashF(i, 37);
        const hat = hatK < 0.3 ? (pitchId === 'ice' ? (hatK < 0.21 ? 2 : 1) : hatK < 0.1 ? 2 : 1) : pitchId === 'ice' && hatK < 0.6 ? 2 : 0;
        const scarf = side < 2 && hashF(i, 41) < (isU ? 0.9 : 0.45) ? 1 : 0;
        const flag = isU && hashF(i, 43) < 0.34 ? 1 : 0;
        attrs.aSeat.array.set([s.ring, side, hashF(i, 47), hashF(i, 53)], j);
        attrs.aLook.array.set([Math.floor(hashF(i, 59) * 6) + (s.src === 4 ? 8 : 0), hat, scarf, flag], j);
        attrs.aCol.array.set([shirt.r, shirt.g, shirt.b, s.row], j);
        // tifo: picture by the end the seat looks from; (u, v) inside its stand module
        const ts = s.wx * homeSign > 0 ? 0 : 1, pt = pattern[ts];
        const u = Math.min(1, Math.max(0, s.x / 12 + 0.5)), v = s.row / 5;
        const du = u - 0.5, dv = v - 0.5, rr = Math.hypot(du * 2.2, dv * 2);
        const alt = pt === 0 ? Math.floor(u * 6) % 2 : pt === 1 ? (u * 3 + Math.abs(dv)) % 1 < 0.5 : pt === 2 ? (rr > 0.45 && rr < 0.8) : pt === 3 ? Math.abs(du) * 2 + Math.abs(dv) < 0.55 : pt === 4 ? v < 0.5 : (Math.floor(u * 6) + s.row) % 2;
        const cc = alt ? (pt === 3 || pt === 2 ? WHITE : tifB[ts]) : pal[ts][0];
        attrs.aCard.array.set([cc.r, cc.g, cc.b, s.src > 2 ? 9 : u], j);
      });
      for (const { attrs } of meshes) for (const a of Object.values(attrs)) a.needsUpdate = true;
      if (mood) mood.ringLen = ringLen;
    },
    /** dt = crowd clock (0 in time-stop), realDt for the desaturate ease */
    update(dt, realDt, match) {
      const md = mood;
      if (!md) return;
      const u = uniforms;
      u.uCT.value = md.t;
      const A = u.uA.value, B = u.uB.value, G = u.uG.value;
      A[0].set(md.lean0, md.stand0, md.celebrate0, md.despair0);
      A[1].set(md.lean1, md.stand1, md.celebrate1, md.despair1);
      A[2].set(md.tension * 0.6, md.standN, Math.max(md.celebrate0, md.celebrate1) * 0.4, 0);
      B[0].set(md.armsUp0, md.clap0, md.celebrate0, Math.max(md.celebrate0, md.hype0));
      B[1].set(md.armsUp1, md.clap1, md.celebrate1, Math.max(md.celebrate1, md.hype1));
      B[2].set(Math.max(md.armsUp0, md.armsUp1) * 0.5, Math.max(md.clap0, md.clap1) * 0.7, Math.max(md.celebrate0, md.celebrate1) * 0.3, 0);
      G[0].set(md.gasp0x, md.gasp0z, md.gasp0t, md.gasp0a);
      G[1].set(md.gasp1x, md.gasp1z, md.gasp1t, md.gasp1a);
      u.uW.value.set(md.wavePos, md.waveK, ringLen, md.tifo);
      const stop = !!(match && match.cine && match.cine.kind === 'timestop');
      desat += ((stop ? 0.6 : 0) - desat) * Math.min(1, realDt * 8);
      const b = match && match.ball;
      u.uBall.value.set(b ? b.x : 0, b ? b.z : 0, desat, md.tifoGold);
    },
  };
  crowd.setTeams(null);
  return crowd;
}
