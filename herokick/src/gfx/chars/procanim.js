// src/gfx/chars/procanim.js — 절차 자세 (ARCHITECTURE 14.7절 · 15.5절). 담당 gfx-chars.
//# allFunctionsCalledOnLoad
// 클립 묶음이 없을 때의 몸과, 클립 위에 덧입히는 작은 동작. 모두 정규 회전(모델 축, 쉬는 자세 기준)으로 적어서
// 대역 인형에도 진짜 영웅 뼈대에도 15.3절의 되돌리기 식 L = P⁻¹ · D · W(rest) 로 똑같이 맞는다.
// 뼈대 읽기는 animlib 과 같은 방법으로 여기 따로 둔다 (클립 묶음이 없어도 돌아야 하므로 lib 에 기대지 않는다).

import * as THREE from '../three.js';
import { boneKey } from '../animlib.js';

export const CANON_KEYS = Object.freeze(['hips', 'spine', 'spine1', 'spine2', 'neck', 'head', 'shoulderL', 'armL', 'forearmL', 'handL', 'shoulderR', 'armR', 'forearmR', 'handR', 'uplegL', 'legL', 'footL', 'toeL', 'uplegR', 'legR', 'footR', 'toeR']);
const D2R = Math.PI / 180;
const FPS = 30;
const swapLR = (k) => (/L$/.test(k) ? k.slice(0, -1) + 'R' : /R$/.test(k) ? k.slice(0, -1) + 'L' : k);
const smooth = (u) => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));

// ───────────────────────── 뼈대 읽기 ─────────────────────────

/** 뼈 목록 → Map(정규 이름 → 번호). 척추는 골반에서 가까운 순서로 spine · spine1 · spine2 (15.2절 5번) */
export function canonKeyMap(bones) {
  const idx = new Map(bones.map((b, i) => [b, i]));
  const key = new Map(), keyOf = new Array(bones.length).fill(null);
  bones.forEach((b, i) => { const k = boneKey(b.name); if (!key.has(k)) { key.set(k, i); keyOf[i] = k; } });
  const chain = [];
  let cur = key.get('hips');
  while (cur != null) {
    const nx = bones[cur].children.map((c) => idx.get(c)).find((c) => c != null && /^spine/.test(keyOf[c] ?? ''));
    if (nx == null) break;
    chain.push(nx);
    cur = nx;
  }
  if (chain.length) {
    for (const k of ['spine', 'spine1', 'spine2']) key.delete(k);
    const names = chain.length === 1 ? ['spine'] : chain.length === 2 ? ['spine', 'spine2'] : ['spine', 'spine1', 'spine2'];
    chain.slice(0, 3).forEach((j, i) => key.set(names[i], j));
  }
  return key;
}

export function findSkinned(model) {
  if (!model) return null;
  if (model.isSkinnedMesh) return model;
  let mesh = null;
  model.traverse((o) => { if (!mesh && o.isSkinnedMesh && o.skeleton) mesh = o; });
  return mesh;
}

const rigCache = new WeakMap();   // Skeleton → Rig

/**
 * 모델(믹서의 뿌리) → Rig. 쉬는 자세는 스킨의 역바인드 행렬에서 얻는다 (지금 자세와 무관).
 * Rig { sig, hipY, bones: { [정규 이름]: { bone, W, P, Pinv, Lrest, pos } }, hips: { bone, M, Minv, up, side } }
 */
export function readRig(model) {
  const mesh = findSkinned(model);
  if (!mesh) return null;
  const sk = mesh.skeleton;
  const hit = rigCache.get(sk);
  if (hit && hit.model === model) return hit;
  const bones = sk.bones, idx = new Map(bones.map((b, i) => [b, i]));
  let h = 2166136261 >>> 0;
  const f32 = new Float32Array(1), u8 = new Uint8Array(f32.buffer);
  for (let i = 0; i < bones.length; i++) {
    for (const ch of bones[i].name) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
    for (const e of sk.boneInverses[i].elements) { f32[0] = e; for (const b of u8) h = Math.imul(h ^ b, 16777619) >>> 0; }
  }
  const W = bones.map((b, i) => new THREE.Matrix4().copy(sk.boneInverses[i]).invert());
  const m = new THREE.Matrix4();
  const parentWorld = (b) => {
    const pi = idx.get(b.parent);
    if (pi != null) return W[pi].clone();
    const chain = [];
    for (let o = b.parent; o && o !== model; o = o.parent) chain.push(o);
    const out = new THREE.Matrix4();
    for (let i = chain.length - 1; i >= 0; i--) out.multiply(m.compose(chain[i].position, chain[i].quaternion, chain[i].scale));
    return out;
  };
  const rig = { sig: bones.length + ':' + h.toString(16), model, hipY: 1, bones: {}, hips: null, names: bones.map((b) => b.name) };
  const p = new THREE.Vector3(), s = new THREE.Vector3();
  for (const [k, i] of canonKeyMap(bones)) {
    if (!CANON_KEYS.includes(k)) continue;
    const b = bones[i], PW = parentWorld(b);
    const o = { bone: b, W: new THREE.Quaternion(), P: new THREE.Quaternion(), Pinv: null, Lrest: null, pos: new THREE.Vector3(), ax: new Float64Array(9) };
    W[i].decompose(o.pos, o.W, s);
    PW.decompose(p, o.P, s);
    o.Pinv = o.P.clone().invert();
    o.Lrest = o.Pinv.clone().multiply(o.W);
    for (let i = 0; i < 3; i++) new THREE.Vector3(i === 0 ? 1 : 0, i === 1 ? 1 : 0, i === 2 ? 1 : 0).applyQuaternion(o.Pinv).toArray(o.ax, i * 3);      // 정규의 세 축을 부모 좌표로 (motion.js 의 turn)
    rig.bones[k] = o;
    if (k === 'hips') {
      const Minv = PW.clone().invert();
      const N = new THREE.Matrix3().setFromMatrix4(Minv), up = new THREE.Vector3(0, 1, 0).applyMatrix3(N), side = new THREE.Vector3(1, 0, 0).applyMatrix3(N);      // 몸의 위 · 왼쪽
      rig.hips = { bone: b, M: PW, Minv, up, side };
    }
  }
  if (!rig.bones.hips) return null;
  rig.hipY = rig.bones.hips.pos.y || 1;
  rig.isRig = true;
  rigCache.set(sk, rig);
  return rig;
}

// ───────────────────────── 자세 표 (14.7절) ─────────────────────────

const POSE_KEYS = ['hips', 'spine', 'spine1', 'spine2', 'head', 'armL', 'forearmL', 'armR', 'forearmR', 'uplegL', 'legL', 'uplegR', 'legR'];

/** 적는 법 → { rot: {정규 이름: [rx, ry, rz]} (도), dy, dz } (dy 위 · dz 앞, 엉덩이 높이에 대한 비). chest 는 척추 셋에 3분의 1씩, forearm · leg 는 rx 한 값 */
function P(spec = {}) {
  const rot = {};
  for (const k of POSE_KEYS) rot[k] = [0, 0, 0];
  const set = (k, v) => { if (v == null) return; if (typeof v === 'number') rot[k] = [v, 0, 0]; else rot[k] = [v[0], v[1], v[2]]; };
  set('hips', spec.hips); set('head', spec.head);
  for (const k of ['armL', 'forearmL', 'armR', 'forearmR', 'uplegL', 'legL', 'uplegR', 'legR']) set(k, spec[k]);
  if (spec.chest) for (const k of ['spine', 'spine1', 'spine2']) rot[k] = spec.chest.map((v) => v / 3);
  return { rot, dy: spec.dy || 0, dz: spec.dz || 0, dx: spec.dx || 0 };
}
function mix(a, b, w) {
  const rot = {};
  for (const k of POSE_KEYS) rot[k] = a.rot[k].map((v, i) => v + (b.rot[k][i] - v) * w);
  return { rot, dy: a.dy + (b.dy - a.dy) * w, dz: (a.dz || 0) + ((b.dz || 0) - (a.dz || 0)) * w };
}
function patch(a, over = {}) {
  const rot = {};
  for (const k of POSE_KEYS) rot[k] = (over[k] != null ? (typeof over[k] === 'number' ? [over[k], 0, 0] : over[k]) : a.rot[k]).slice();
  return { rot, dy: over.dy != null ? over.dy : a.dy, dz: over.dz != null ? over.dz : a.dz || 0, dx: over.dx != null ? over.dx : a.dx || 0 };
}
function addRot(a, k, d, dy = 0) {
  const out = patch(a);
  out.rot[k] = out.rot[k].map((v, i) => v + d[i]);
  out.dy += dy;
  return out;
}

export const POSES = Object.freeze({
  stand: P(),
  ready: P({ dy: -0.06, chest: [10, 0, 0], head: [-6, 0, 0], armL: [-15, 0, 0], forearmL: -55, armR: [-15, 0, 0], forearmR: -55, uplegL: [-18, 0, 4], legL: 30, uplegR: [-14, 0, -4], legR: 26 }),
  crouch: P({ dy: -0.18, chest: [18, 0, 0], head: [-10, 0, 0], armL: [10, 0, 25], forearmL: -70, armR: [10, 0, -25], forearmR: -70, uplegL: [-45, 0, 10], legL: 75, uplegR: [-45, 0, -10], legR: 75 }),
  kick_back: P({ hips: [0, -12, 0], chest: [-6, -18, 0], armL: [-20, 0, 45], forearmL: -20, armR: [30, 0, -10], forearmR: -30, uplegL: [-8, 0, 0], legL: 12, uplegR: [38, 0, 0], legR: 75 }),
  kick_thru: P({ hips: [0, 14, 0], dy: -0.02, chest: [10, 16, 0], armL: [25, 0, 20], forearmL: 0, armR: [-35, 0, -15], forearmR: -30, uplegL: [6, 0, 0], legL: 8, uplegR: [-72, 0, 0], legR: 8 }),
  jab_out: P({ hips: [0, 18, 0], chest: [4, 22, 0], armL: [-25, 0, 5], forearmL: -115, armR: [-84, 0, 8], forearmR: -4, uplegL: [-16, 0, 0], legL: 24, uplegR: [6, 0, 0], legR: 14 }),
  hook_out: P({ hips: [0, -28, 0], chest: [6, -40, 0], armL: [-78, -35, 28], forearmL: -85, armR: [-25, 0, -5], forearmR: -115, uplegL: [4, 0, 0], legL: 16, uplegR: [-14, 0, 0], legR: 26 }),
  hikick: P({ hips: [-8, -35, -12], chest: [-18, -10, -10], armL: [-20, 0, 50], forearmL: 0, armR: [25, 0, -35], forearmR: 0, uplegL: [-100, 0, 35], legL: 6, uplegR: [4, 0, 0], legR: 10 }),
  upper: P({ hips: [0, 24, 0], dy: 0.04, chest: [-12, 26, 0], head: [-8, 0, 0], armL: [-20, 0, 0], forearmL: -110, armR: [-150, 0, -8], forearmR: -35, uplegL: [-6, 0, 0], legL: 6, uplegR: [8, 0, 0], legR: 6 }),
  smash_up: P({ dy: 0.03, chest: [-18, 0, 0], head: [-10, 0, 0], armL: [-165, 0, 10], forearmL: -20, armR: [-165, 0, -10], forearmR: -20 }),
  smash_down: P({ dy: -0.12, chest: [35, 0, 0], head: [10, 0, 0], armL: [-60, 0, -8], forearmL: -10, armR: [-60, 0, 8], forearmR: -10, uplegL: [-30, 0, 6], legL: 50, uplegR: [-30, 0, -6], legR: 50 }),
  shoulder: P({ hips: [0, 35, 0], dy: -0.10, chest: [28, 30, -8], armL: [-35, 0, 8], forearmL: -120, armR: [20, 0, -20], forearmR: 0, uplegL: [-40, 0, 0], legL: 50, uplegR: [20, 0, 0], legR: 30 }),
  slide: P({ hips: [-62, 0, 0], dy: -0.76, chest: [40, 0, 0], head: [15, 0, 0], armL: [30, 0, 40], forearmL: 0, armR: [30, 0, -40], forearmR: 0, uplegL: [-30, 0, 8], legL: 95, uplegR: [-20, 0, 0], legR: 4 }),
  tuck: P({ dy: -0.55, chest: [45, 0, 0], head: [30, 0, 0], armL: [-70, 0, 0], forearmL: -100, armR: [-70, 0, 0], forearmR: -100, uplegL: [-110, 0, 0], legL: 125, uplegR: [-110, 0, 0], legR: 125 }),
  hit_back: P({ chest: [-22, 0, 0], head: [-18, 0, 0], armL: [-10, 0, 35], forearmL: 0, armR: [-10, 0, -35], forearmR: 0, uplegL: [-8, 0, 0], legL: 14, uplegR: [10, 0, 0], legR: 6 }),
  hit_side: P({ hips: [0, 0, 6], chest: [0, 0, 22], head: [0, 0, 14], armL: [0, 0, 30], forearmL: 0, armR: [0, 0, -10], forearmR: 0, uplegR: [0, 0, -8], legR: 10 }),
  flail: P({ hips: [-38, 0, 0], chest: [-14, 0, 0], head: [-20, 0, 0], armL: [-30, 0, 95], forearmL: -30, armR: [-30, 0, -95], forearmR: -30, uplegL: [-40, 0, 12], legL: 55, uplegR: [-12, 0, -12], legR: 35 }),
  lying: P({ hips: [-90, 0, 0], dy: -0.90, armL: [0, 0, 35], armR: [0, 0, -35], uplegL: [0, 0, 6], uplegR: [0, 0, -6] }),
  prone: P({ hips: [90, 0, 0], dy: -0.90, head: [-25, 0, 0], armL: [-160, 0, 20], armR: [-160, 0, -20] }),
  kneel: P({ dy: -0.50, chest: [14, 0, 0], head: [22, 0, 0], armL: [0, 0, 8], armR: [0, 0, -8], uplegL: [-95, 0, 0], legL: 95, uplegR: [5, 0, 0], legR: 100 }),
  sit: P({ hips: [-15, 0, 0], dy: -0.88, chest: [25, 0, 0], head: [15, 0, 0], armL: [-30, 0, 0], armR: [-30, 0, 0], uplegL: [-95, 0, 14], legL: 60, uplegR: [-95, 0, -14], legR: 60 }),
  cheer: P({ chest: [-8, 0, 0], head: [-10, 0, 0], armL: [-10, 0, 120], forearmL: -20, armR: [-10, 0, -120], forearmR: -20 }),
  dive_l: P({ hips: [0, 0, -78], dy: -0.15, armL: [-10, 0, 150], armR: [-10, 0, -150], uplegL: [0, 0, 10], uplegR: [0, 0, -20], legR: 25 }),
  catch: P({ chest: [8, 0, 0], armL: [-55, 0, -15], forearmL: -95, armR: [-55, 0, 15], forearmR: -95 }),
  cast: P({ chest: [-8, 10, 0], head: [-6, 0, 0], armL: [-10, 0, 20], armR: [-160, 0, -10], forearmR: -10 }),
  palms: P({ chest: [12, 0, 0], armL: [-85, 0, -12], forearmL: -8, armR: [-85, 0, 12], forearmR: -8, uplegL: [-20, 0, 0], legL: 30, uplegR: [14, 0, 0], legR: 18 }),
  point: P({ chest: [0, 12, 0], head: [0, 8, 0], armR: [-88, 0, 5] }),
  stunned: P({ chest: [18, 0, 6], head: [26, 0, 10], armL: [0, 0, -4], armR: [0, 0, 4], uplegL: [-4, 0, 0], legL: 10, uplegR: [-4, 0, 0], legR: 10 }),
  fly: P({ hips: [70, 0, 0], dy: 0.20, chest: [-20, 0, 0], head: [-35, 0, 0], armL: [-150, 0, 10], armR: [-150, 0, -10], uplegL: [10, 0, 4], legL: 10, uplegR: [10, 0, -4], legR: 10 }),
});
const S = POSES;

// ───────────────────────── 절차 클립 표 ─────────────────────────
// keys: [[초, 자세]…]  extra(t) → { rot: {정규 이름: [도]}, dy } 순환 떨림.  mirror: _l · _r 이름이 거울상

const breathe = (dur) => (t) => ({ rot: { spine1: [1.5 * Math.sin((2 * Math.PI * t) / dur), 0, 0] }, dy: 0 });
const tuckRoll = (deg, dy) => addRot(S.tuck, 'hips', [deg, 0, 0], dy - S.tuck.dy);
const readyYaw = (deg) => addRot(S.ready, 'hips', [0, deg, 0]);
const crouchArmsPalms = patch(S.crouch, { armL: S.palms.rot.armL, forearmL: S.palms.rot.forearmL, armR: S.palms.rot.armR, forearmR: S.palms.rot.forearmR });
const flipKey = (base, rx, dy, over = {}) => patch(addRot(base, 'hips', [rx, 0, 0]), { dy, ...over });

const SALUTE = P({ chest: [-5, 0, 0], head: [-3, 0, 0], armL: [0, 0, -30], forearmL: [-10, 0, -4], armR: [-10, 61, -81], forearmR: [-30, 56, -62], uplegL: [0, 0, 2], uplegR: [0, 0, -2] });
const GREET = P({ chest: [2, 0, 0], armL: [-47, -33, -6], forearmL: [-17, -30, -49], armR: [-47, 33, 6], forearmR: [-17, 30, 49], uplegL: [0, 0, 3], uplegR: [0, 0, -3] });
const GREET_LOW = patch(addRot(addRot(addRot(addRot(GREET, 'spine', [9, 0, 0]), 'spine1', [9, 0, 0]), 'spine2', [9, 0, 0]), 'head', [12, 0, 0]));

const DEFS = {
  stand: { dur: 2.0, loop: true, keys: [[0, S.stand]], extra: breathe(2.0) },
  ready: { dur: 1.6, loop: true, keys: [[0, S.ready]], extra: breathe(1.6) },
  kick: { dur: 0.60, ev: [[0.25, 'contact']], mirror: true, keys: [[0, S.ready], [0.12, S.kick_back], [0.25, mix(S.kick_back, S.kick_thru, 0.6)], [0.34, S.kick_thru], [0.60, S.ready]] },
  jab: { dur: 0.45, ev: [[0.10, 'hit']], keys: [[0, S.ready], [0.10, S.jab_out], [0.22, S.ready]] },
  hook: { dur: 0.50, ev: [[0.13, 'hit']], keys: [[0, S.ready], [0.05, mix(S.ready, S.jab_out, 0.2)], [0.13, S.hook_out], [0.50, S.ready]] },
  hikick: { dur: 0.70, ev: [[0.20, 'hit']], keys: [[0, S.ready], [0.08, mix(S.ready, S.crouch, 0.4)], [0.20, S.hikick], [0.70, S.ready]] },
  upper: { dur: 0.60, ev: [[0.15, 'hit']], keys: [[0, mix(S.ready, S.crouch, 0.6)], [0.15, S.upper], [0.60, S.ready]] },
  smash: { dur: 0.70, ev: [[0.30, 'hit']], keys: [[0, S.ready], [0.15, S.smash_up], [0.30, S.smash_down], [0.70, S.ready]] },
  shoulder: { dur: 0.55, ev: [[0.12, 'hit']], mirror: true, keys: [[0, S.ready], [0.12, S.shoulder], [0.30, S.shoulder], [0.55, S.ready]] },
  slide: { dur: 1.00, ev: [[0.12, 'body'], [0.30, 'contact']], mirror: true, keys: [[0, S.ready], [0.12, S.slide], [0.75, S.slide], [1.00, S.crouch]] },
  roll: { dur: 0.80, keys: [[0, mix(tuckRoll(0, -0.55), S.crouch, 0.5)], [0.2, tuckRoll(90, -0.62)], [0.4, tuckRoll(180, -0.40)], [0.6, tuckRoll(270, -0.62)], [0.8, mix(tuckRoll(0, -0.55), S.crouch, 0.5)]] },
  spin: { dur: 0.70, mirror: true, keys: [[0, readyYaw(0)], [0.175, readyYaw(90)], [0.35, readyYaw(180)], [0.525, readyYaw(270)], [0.70, readyYaw(360)]] },
  hit: { dur: 0.50, keys: [[0, S.hit_back], [0.50, S.ready]] },
  hit_side: { dur: 0.60, mirror: true, keys: [[0, S.hit_side], [0.60, S.ready]] },
  flail: { dur: 0.50, loop: true, keys: [[0, S.flail]], extra: (t) => { const a = 15 * Math.sin(2 * Math.PI * 4 * t); return { rot: { armL: [0, 0, a], armR: [0, 0, -a] }, dy: 0 }; } },
  fall: { dur: 0.60, ev: [[0.45, 'body']], keys: [[0, S.hit_back], [0.45, S.lying], [0.60, S.lying]] },
  getup: { dur: 1.00, keys: [[0, S.lying], [0.40, S.sit], [0.70, S.kneel], [1.00, S.ready]] },
  rise: { dur: 1.00, keys: [[0, S.prone], [0.55, S.kneel], [1.00, S.ready]] },
  dive: { dur: 1.00, ev: [[0.15, 'takeoff'], [0.40, 'contact'], [0.80, 'land']], mirror: true, keys: [[0, S.ready], [0.15, S.crouch], [0.40, patch(S.dive_l, { dy: S.dive_l.dy + 0.10 })], [0.80, patch(addRot(S.dive_l, 'hips', [0, 0, -12]), { dy: -0.80 })], [1.00, patch(addRot(S.dive_l, 'hips', [0, 0, -12]), { dy: -0.80 })]] },
  catch_high: { dur: 0.90, ev: [[0.45, 'contact']], keys: [[0, S.crouch], [0.45, patch(S.cheer, { dy: 0.30 })], [0.90, S.catch]] },
  scoop: { dur: 0.80, ev: [[0.35, 'contact']], keys: [[0, S.ready], [0.35, crouchArmsPalms], [0.80, S.catch]] },
  palms: { dur: 0.60, ev: [[0.20, 'contact'], [0.20, 'release']], keys: [[0, S.ready], [0.20, S.palms], [0.60, S.ready]] },
  cast: { dur: 0.80, ev: [[0.30, 'release']], keys: [[0, S.ready], [0.30, S.cast], [0.80, S.ready]] },
  point: { dur: 0.80, ev: [[0.30, 'release']], keys: [[0, S.ready], [0.30, S.point], [0.80, S.point]] },
  carry: { dur: 1.0, loop: true, keys: [[0, S.catch]] },
  charge: { dur: 0.60, ev: [[0.25, 'release']], keys: [[0, S.ready], [0.25, S.crouch], [0.60, S.crouch]], extra: (t) => ({ rot: { spine1: [t > 0.25 ? Math.sin(2 * Math.PI * 12 * t) : 0, 0, 0] }, dy: 0 }) },
  flip: {
    dur: 1.00, ev: [[0.20, 'takeoff'], [0.55, 'contact'], [0.90, 'land']],
    keys: [[0, S.crouch], [0.30, flipKey(mix(S.crouch, S.tuck, 0.3), -45, 0.25)], [0.55, flipKey(S.stand, -135, 0.50, { uplegR: [-60, 0, 0], legR: 10, uplegL: [20, 0, 0], legL: 70, armL: [-20, 0, 60], armR: [-20, 0, -60] })], [0.75, flipKey(S.tuck, -250, 0.30)], [1.00, flipKey(S.crouch, -360, S.crouch.dy)]],
  },
  fly: { dur: 0.90, ev: [[0.10, 'takeoff'], [0.45, 'contact'], [0.80, 'land']], keys: [[0, S.crouch], [0.45, S.fly], [0.80, S.tuck], [0.90, S.crouch]] },
  // 골 축하 (party.js): 이마에 손끝을 대는 경례 · 두 손을 모아 하는 인사
  salute: { dur: 2.4, hold: true, keys: [[0, S.stand], [0.32, SALUTE], [2.4, SALUTE]], extra: breathe(1.2) },
  greet: { dur: 2.2, hold: true, keys: [[0, S.stand], [0.35, GREET], [0.75, GREET_LOW], [1.25, GREET_LOW], [1.7, GREET], [2.2, GREET]] },
  cheer: { dur: 1.0, loop: true, keys: [[0, S.cheer]], extra: (t) => ({ rot: {}, dy: 0.04 * Math.sin(2 * Math.PI * 2 * t) }) },
  kneel: { dur: 0.80, hold: true, keys: [[0, S.ready], [0.80, S.kneel]] },
  sit: { dur: 0.80, hold: true, keys: [[0, S.ready], [0.80, S.sit]] },
  stunned: { dur: 1.6, loop: true, keys: [[0, S.stunned]], extra: (t) => ({ rot: { spine1: [0, 0, 6 * Math.sin((2 * Math.PI * t) / 1.6)] }, dy: 0 }) },
  shocked: {
    dur: 0.4, loop: true, keys: [[0, S.stunned]],
    extra: (t) => { const rot = {}; ['armL', 'forearmL', 'armR', 'forearmR', 'uplegL', 'legL', 'uplegR', 'legR'].forEach((k, i) => { rot[k] = [8 * Math.sin(2 * Math.PI * 15 * t + i * 1.7), 0, 0]; }); return { rot, dy: 0 }; },
  },
};

// 골 세리머니와 환호(st_ · mt_)는 경기 그림에서만 쓰므로 procparty.js 가 늦게 넣는다 (chars.js 의 _loadMotion). 타이틀까지 받는 양을 아낀다
let late = null;                           // { keyed, dragHands, absOf, plant }
export function addClips(defs, tools) { Object.assign(DEFS, defs); late = tools; }
export const bench = { P, addRot, breathe, smooth };

// 순환 이동 (14.7절의 식). 한 바퀴를 1초 클립으로도 굽는다: 클립 시각 = 걸음 위상 (0 왼발 디딤, 0.5 오른발)
const GAITS = Object.freeze({
  walk: { A: 22, B: -4, K: 30, S: 18, E: 20, lean: 3, bob: 0.010, sink: 0 },
  run: { A: 38, B: -8, K: 65, S: 35, E: 75, lean: 10, bob: 0.020, sink: 0.02 },
  sprint: { A: 50, B: -12, K: 85, S: 50, E: 88, lean: 18, bob: 0.025, sink: 0.03 },
  dribble: { A: 34, B: -8, K: 60, S: 30, E: 70, lean: 14, bob: 0.020, sink: 0.03 },
  backpedal: { A: -20, B: -4, K: 30, S: 14, E: 40, lean: -4, bob: 0.010, sink: 0.03 },
});
export const GAIT_NAMES = Object.freeze([...Object.keys(GAITS), 'strafe_l', 'strafe_r']);

/** 걸음 위상 φ 의 이동 자세 (도) */
export function locoPose(gait, phase) {
  if (gait === 'strafe_l' || gait === 'strafe_r') {
    const th = 2 * Math.PI * phase + (gait === 'strafe_r' ? Math.PI : 0), c = Math.cos(th), sn = Math.sin(th);
    const r = S.ready.rot;
    return patch(S.ready, { uplegL: [r.uplegL[0], 0, 14 * c], uplegR: [r.uplegR[0], 0, 14 * c], legL: 25 * Math.max(0, sn) + 8, legR: 25 * Math.max(0, -sn) + 8 });
  }
  const g = GAITS[gait] || GAITS.run, th = 2 * Math.PI * phase, c = Math.cos(th), sn = Math.sin(th);
  return P({
    uplegL: [-g.A * c + g.B, 0, 0], uplegR: [g.A * c + g.B, 0, 0],
    legL: g.K * Math.max(0, sn), legR: g.K * Math.max(0, -sn),
    armL: [g.S * c, 0, 0], armR: [-g.S * c, 0, 0],
    forearmL: -g.E, forearmR: -g.E,
    chest: [g.lean, 6 * c, 0],
    dy: -g.bob * Math.abs(sn) - g.sink,
  });
}
for (const g of GAIT_NAMES) DEFS[g] = { dur: 1.0, loop: true, ev: [[0, 'footL'], [0.5, 'footR']], loco: g };

/** 14.7절 PROC_OF — 클립 이름 → 그것을 대신하는 절차 자세 이름 */
const PROC_OF_LIST = {
  ready: ['ready', 'idle_combat', 'gk_ready', 'ride'],
  kick: ['shot', 'pass', 'chip', 'volley', 'tackle_stand', 'sp_charge', 'sp_heel', 'sp_volley', 'sp_spin', 'sp_axe', 'sp_rapid'],
  jab: ['punch1', 'atk1', 'stab', 'thrust', 'combo_a1', 'cast_quick', 'parry'],
  hook: ['punch2', 'atk2', 'atk2_fore', 'combo_a2', 'combo_a3', 'dash_strike'],
  hikick: ['kick_high', 'atk3', 'whip_lash', 'sp_twister'],
  upper: ['punch3', 'launcher', 'cast_raise'],
  smash: ['heavy', 'plunge', 'charged', 'ground_slam', 'sp_stomp', 'sp_skyfall'],
  shoulder: ['shoulder'],
  slide: ['slide_tackle'],
  roll: ['roll', 'backhop', 'backstep'],
  spin: ['spin_move', 'whirl'],
  hit: ['hit_light', 'hit_heavy', 'block_hit'],
  hit_side: ['stagger', 'stumble'],
  flail: ['launched', 'blown_away', 'air'],
  fall: ['knockdown', 'death_back', 'death_front'],
  getup: ['getup', 'kneel_up'],
  rise: ['rise'],
  dive: ['gk_dive_l'],
  catch_high: ['gk_catch_high', 'jump', 'header'],
  scoop: ['gk_scoop', 'pickup'],
  palms: ['gk_punch', 'cast_channel', 'cast_channel_end', 'push', 'roar', 'scream'],
  cast: ['cast_big', 'cast_sweep', 'gk_throw', 'wave', 'open_door'],
  point: ['point', 'taunt'],
  carry: ['carry', 'pull_rope'],
  charge: ['power_up'],
  flip: ['overhead_kick', 'sp_overhead', 'celebrate_backflip', 'sp_scissor'],
  fly: ['sp_flying', 'sp_header'],
  cheer: ['cheer', 'victory', 'flex', 'celebrate_slide', 'burn_hop'],
  kneel: ['kneel_down', 'defeat_tantrum', 'bow', 'joy_sad_down', 'joy_sad_down2', 'joy_gk_down', 'joy_gk_down2'],
  sit: ['sit_down', 'sit_idle'],
  stunned: ['stun', 'block'],
  shocked: ['shocked'],
  walk: ['walk', 'guard_walk', 'shamble', 'limp', 'brute_walk'],
  run: ['run'],
  sprint: ['sprint', 'charge_run'],
  dribble: ['dribble'],
  // 'joy2' 묶음이 오기 전
  mt_arms: ['joy_cheer_arms', 'joy_keeper'], mt_clap: ['joy_cheer_clap'], mt_fist: ['joy_cheer_fist'], mt_stop: ['joy_arrive'], mt_part: ['joy_part'], st_baby: ['joy_cradle'], st_clap: ['joy_five', 'joy_fivet', 'joy_fives'],
  mt_hug: ['joy_hug'], mt_hugt: ['joy_hugt'], mt_hugs: ['joy_hugs'], mt_hugb: ['joy_hugb'], mt_hugbt: ['joy_hugbt'], mt_hugbs: ['joy_hugbs'],
  backpedal: ['backpedal'],
  strafe_l: ['strafe_l'],
  strafe_r: ['strafe_r'],
};
const PROC_OF_MAP = new Map();
for (const [proc, names] of Object.entries(PROC_OF_LIST)) for (const n of names) PROC_OF_MAP.set(n, proc);
PROC_OF_MAP.set('gk_dive_r', 'dive_r');
PROC_OF_MAP.set('stagger_r', 'hit_side_r');

/** 클립 이름 → 절차 자세 이름 ('proc:' 없이). 거울상 이름(_l · _r)은 거울상 절차 자세로. 표에 없으면 'stand' */
export function procOf(name) {
  const n = String(name || '').replace(/^proc:/, '');
  if (DEFS[n]) return n;
  if (PROC_OF_MAP.has(n)) return PROC_OF_MAP.get(n);
  const m = /^(.*)_(l|r)$/.exec(n);
  if (m && PROC_OF_MAP.has(m[1])) { const p = PROC_OF_MAP.get(m[1]); return DEFS[p] && DEFS[p].mirror ? p + '_' + m[2] : p; }
  return 'stand';
}

/** 'kick_l' → { def, mirrored: true } */
function resolveDef(name) {
  const n = String(name || '').replace(/^proc:/, '');
  if (DEFS[n]) return { def: DEFS[n], base: n, mirrored: false };
  const m = /^(.*)_(l|r)$/.exec(n);
  if (m && DEFS[m[1]] && DEFS[m[1]].mirror) return { def: DEFS[m[1]], base: m[1], mirrored: true };
  if (!late && /^(st_|mt_)/.test(n)) return { def: DEFS.cheer, base: 'cheer', mirrored: false };     // procparty.js 를 못 받았다
  return null;
}

// ───────────────────────── 굽기 ─────────────────────────

const _e = new THREE.Euler();
function qDeg(r, out = new THREE.Quaternion()) { _e.set(r[0] * D2R, r[1] * D2R, r[2] * D2R, 'YXZ'); return out.setFromEuler(_e); }

function poseQuats(pose) {
  const q = {};
  for (const k of POSE_KEYS) q[k] = qDeg(pose.rot[k]);
  return { q, dy: pose.dy, dz: pose.dz || 0, dx: pose.dx || 0 };
}

/** 정의 → 정규 클립 { dur, rot: Map, root } (1/30 초 간격으로 미리 샘플링) */
function bakeCanon(def) {
  const n = Math.max(2, Math.round(def.dur * FPS) + 1);
  const times = new Float32Array(n);
  const rot = new Map(POSE_KEYS.map((k) => [k, new Float32Array(n * 4)]));
  const rootP = new Float32Array(n * 3);
  const keys = def.keys ? def.keys.map(([t, pose]) => [t, poseQuats(pose)]) : null;
  const tmp = new THREE.Quaternion(), ex = new THREE.Quaternion();
  for (let i = 0; i < n; i++) {
    const t = (def.dur * i) / (n - 1);
    times[i] = t;
    let dy, dz = 0, dx = 0;
    const qs = {};
    if (def.loco) {
      const pq = poseQuats(locoPose(def.loco, t / def.dur));
      for (const k of POSE_KEYS) qs[k] = pq.q[k];
      dy = pq.dy;
    } else {
      let j = 0;
      while (j < keys.length - 1 && keys[j + 1][0] <= t) j++;
      const a = keys[j], b = keys[Math.min(keys.length - 1, j + 1)];
      const u = b === a || b[0] <= a[0] ? 0 : smooth((t - a[0]) / (b[0] - a[0]));
      for (const k of POSE_KEYS) qs[k] = def.lag && def.lag[k] ? late.keyed(keys, k, def, t - def.lag[k]) : tmp.copy(a[1].q[k]).slerp(b[1].q[k], u).clone();
      dy = a[1].dy + (b[1].dy - a[1].dy) * u;
      dz = a[1].dz + (b[1].dz - a[1].dz) * u; dx = a[1].dx + (b[1].dx - a[1].dx) * u;
      if (def.extra) {
        const x = def.extra(t);
        for (const k of Object.keys(x.rot)) qs[k].multiply(qDeg(x.rot[k], ex));
        dy += x.dy || 0; dx += x.dx || 0; dz += x.dz || 0;
      }
    }
    for (const k of POSE_KEYS) {
      const arr = rot.get(k), q = qs[k], o = i * 4;
      let s = 1;
      if (i > 0 && arr[o - 4] * q.x + arr[o - 3] * q.y + arr[o - 2] * q.z + arr[o - 1] * q.w < 0) s = -1;
      arr[o] = q.x * s; arr[o + 1] = q.y * s; arr[o + 2] = q.z * s; arr[o + 3] = q.w * s;
    }
    rootP[i * 3] = dx; rootP[i * 3 + 1] = dy;
    rootP[i * 3 + 2] = dz;
  }
  if (def.drag) late.dragHands(def, n, rot);
  const out = { dur: def.dur, rot: new Map(), root: { times, p: rootP } };
  for (const [k, q] of rot) out.rot.set(k, { times, q });
  return out;
}

function mirrorCanon(src) {
  const out = { dur: src.dur, rot: new Map(), root: null };
  for (const [k, tr] of src.rot) {
    const q = new Float32Array(tr.q.length);
    for (let i = 0; i < q.length; i += 4) { q[i] = tr.q[i]; q[i + 1] = -tr.q[i + 1]; q[i + 2] = -tr.q[i + 2]; q[i + 3] = tr.q[i + 3]; }
    out.rot.set(swapLR(k), { times: tr.times, q });
  }
  if (src.root) { const p = new Float32Array(src.root.p); for (let i = 0; i < p.length; i += 3) p[i] = -p[i]; out.root = { times: src.root.times, p }; }
  return out;
}

// 세리머니(st_) · 환호(mt_)의 뼈에서 바로잡을 때의 위 뼈 (자세와 식은 procparty.js)
const ABS_UP = { forearmL: 'armL', forearmR: 'armR', legL: 'uplegL', legR: 'uplegR', footL: 'legL', footR: 'legR' };
const HAND_UP = { handL: 'forearmL', handR: 'forearmR' };

/** 정규 클립 → 이 뼈대의 THREE.AnimationClip (15.3 · 15.4절의 되돌리기) */
function buildClip(name, canon, rig, meta, { def = {}, mirrored = false } = {}) {
  const AB = /^(st_|mt_)/.test(name) && late ? late.absOf(rig) : null, inv = new THREE.Quaternion();
  const tracks = [], D = new THREE.Quaternion(), L = new THREE.Quaternion();
  const turnAt = (k, i, out) => {                          // 바로잡은 회전 (뼈 k, i 째 칸)
    const t = canon.rot.get(k), o = t ? Math.min(i, t.times.length - 1) * 4 : 0;
    if (t) out.set(t.q[o], t.q[o + 1], t.q[o + 2], t.q[o + 3]); else out.identity();
    const C = AB[HAND_UP[k]];
    if (C) return out.premultiply(inv.copy(C).invert()).multiply(C);      // 손: 아래팔의 축에서 적은 것을 이 몸의 축으로
    if (AB[ABS_UP[k]]) out.premultiply(inv.copy(AB[ABS_UP[k]]).invert());
    return AB[k] ? out.multiply(AB[k]) : out;
  };
  const G = AB && canon.root && !def.upper ? late.plant(rig, canon.root.times, turnAt, canon.root.p, def, mirrored) : null;
  for (const k of CANON_KEYS) {
    const B = rig.bones[k];
    if (!B) continue;
    let tr = canon.rot.get(k);
    if (G && G[k]) {
      const vals = new Float32Array(G[k].length);
      for (let i = 0; i < vals.length; i += 4) { L.copy(B.Pinv).multiply(D.set(G[k][i], G[k][i + 1], G[k][i + 2], G[k][i + 3])).multiply(B.W).normalize(); L.toArray(vals, i); }
      tracks.push(new THREE.QuaternionKeyframeTrack(B.bone.name + '.quaternion', canon.root.times, vals));
      continue;
    }
    if (!tr && AB && AB[ABS_UP[k]]) tr = { times: [0], q: [0, 0, 0, 1] };
    if (tr) {
      const vals = new Float32Array(tr.q.length);
      for (let i = 0; i < tr.q.length; i += 4) {
        if (AB) turnAt(k, i >> 2, D); else D.set(tr.q[i], tr.q[i + 1], tr.q[i + 2], tr.q[i + 3]);
        L.copy(B.Pinv).multiply(D).multiply(B.W).normalize();
        vals[i] = L.x; vals[i + 1] = L.y; vals[i + 2] = L.z; vals[i + 3] = L.w;
      }
      tracks.push(new THREE.QuaternionKeyframeTrack(B.bone.name + '.quaternion', tr.times, vals));
    } else {
      const q = B.Lrest;
      tracks.push(new THREE.QuaternionKeyframeTrack(B.bone.name + '.quaternion', [0], [q.x, q.y, q.z, q.w]));
    }
  }
  const H = rig.bones.hips, rt = canon.root, n = rt ? rt.times.length : 1, pv = new Float32Array(n * 3), v = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    v.set(H.pos.x + (rt ? rt.p[i * 3] : 0) * rig.hipY, H.pos.y + (rt ? rt.p[i * 3 + 1] : 0) * rig.hipY, H.pos.z + (rt ? rt.p[i * 3 + 2] : 0) * rig.hipY);
    if (G) { v.x += G.off[i * 3]; v.y += G.off[i * 3 + 1]; v.z += G.off[i * 3 + 2]; }
    v.applyMatrix4(rig.hips.Minv);
    pv[i * 3] = v.x; pv[i * 3 + 1] = v.y; pv[i * 3 + 2] = v.z;
  }
  tracks.push(new THREE.VectorKeyframeTrack(H.bone.name + '.position', rt ? rt.times : [0], pv));
  if (AB) late.dress(rig, def, tracks);
  const clip = new THREE.AnimationClip('proc:' + name, meta.dur, tracks);
  clip.userData = { meta };
  return clip;
}

// ───────────────────────── 덧입힘 ─────────────────────────

const OV = { q: new THREE.Quaternion(), r: new THREE.Quaternion(), v: new THREE.Vector3(), a: new THREE.Vector3(), b: new THREE.Vector3(), c: new THREE.Vector3(), pq: new THREE.Quaternion(), w: new THREE.Quaternion() };

/** 정규 회전 r(도)을 뼈 k 에 덧입힌다: L ← P⁻¹ · R · P · L (부모 쉬는 자세 축 기준의 회전) */
function applyCanon(rig, k, r, weight) {
  const B = rig.bones[k];
  if (!B || weight === 0) return;
  qDeg([r[0] * weight, r[1] * weight, r[2] * weight], OV.r);
  OV.q.copy(B.Pinv).multiply(OV.r).multiply(B.P);
  B.bone.quaternion.premultiply(OV.q);
}
function applyChest(rig, r, weight) { for (const k of ['spine', 'spine1', 'spine2']) applyCanon(rig, k, [r[0] / 3, r[1] / 3, r[2] / 3], weight); }
function applyDy(rig, dy) { if (!dy || !rig.hips) return; rig.hips.bone.position.addScaledVector(rig.hips.up, dy * rig.hipY); }

/**
 * 슛을 모으는 몸: 차는 쪽 어깨와 골반을 뒤로 감고, 반대 팔을 앞 옆으로 뻗고, 얼굴은 앞을 본다. 게이지가 찰수록 깊어지고 끝에서는 잘게 떨린다.
 * k = 서 있는 몫 (0..1): 서서 모을 때는 무릎을 눌렀다 폈다 하며 무게를 싣는다
 */
const COIL = Object.freeze({ R: coilOf(1), L: coilOf(-1) });
function coilOf(f) { return Object.freeze({ chest: [10, -38 * f, 8 * f], head: [-9, 30 * f, -5 * f], near: f > 0 ? 'armL' : 'armR', nearA: [-34, 0, 46 * f], nearF: [-16, 0, 0], far: f > 0 ? 'armR' : 'armL', farA: [38, 0, -26 * f], farF: [-24, 0, 0], shake: [0, 1.6 * f, 0], bob: [2.2, 0, 0] }); }
function coil(rig, C, w, t, k, g) {      // g = 이쪽 발의 몫 (발이 바뀌는 사이에는 두 쪽을 섞는다)
  const u = Math.min(1, w / 0.45), e = u * u * (3 - 2 * u) * g, bob = Math.sin(2 * Math.PI * 1.9 * t) * k;      // 보통 슛은 게이지의 넷 가운데 하나쯤에서 뗀다: 그때 벌써 감겨 있게
  applyChest(rig, C.chest, e); applyChest(rig, C.shake, Math.sin(2 * Math.PI * 13 * t) * w * w * w * g); if (k > 0.01) applyChest(rig, C.bob, bob * e);
  applyCanon(rig, 'head', C.head, e);
  applyCanon(rig, C.near, C.nearA, e); applyCanon(rig, C.near === 'armL' ? 'forearmL' : 'forearmR', C.nearF, e);
  applyCanon(rig, C.far, C.farA, e); applyCanon(rig, C.far === 'armL' ? 'forearmL' : 'forearmR', C.farF, e);
}

/** 세계 기준으로 뼈를 돌려 from 쪽 방향을 to 쪽으로 (팔 뻗기) */
function aimBone(bone, fromW, toW, weight) {
  OV.a.copy(fromW).normalize();
  OV.b.copy(toW).normalize();
  if (OV.a.lengthSq() < 1e-8 || OV.b.lengthSq() < 1e-8) return;
  OV.w.setFromUnitVectors(OV.a, OV.b);
  OV.q.identity().slerp(OV.w, weight);
  bone.parent.getWorldQuaternion(OV.pq);
  OV.r.copy(OV.pq).invert().multiply(OV.q).multiply(OV.pq);
  bone.quaternion.premultiply(OV.r);
}

// ───────────────────────── proc 객체 ─────────────────────────

/** proc 객체 하나 (14.7절). THREE 는 계약의 모양대로 받지만 이 파일은 src/gfx/three.js 를 직접 쓴다 */
export function createProcAnim(_three) {
  const canonCache = new Map();   // 이름 → 정규 클립
  const clipCache = new Map();    // 뼈대 서명 → Map(이름 → AnimationClip)
  const metaCache = new Map();

  function meta(name) {
    const n = String(name || '').replace(/^proc:/, '');
    if (metaCache.has(n)) return metaCache.get(n);
    const r = resolveDef(n);
    if (!r) return null;
    const m = Object.freeze({ n: 'proc:' + n, dur: r.def.dur, speed: 1, loop: !!r.def.loop, hold: !!r.def.hold, ev: Object.freeze((r.def.ev || []).map((e) => Object.freeze(e.slice()))), proc: true });
    metaCache.set(n, m);
    return m;
  }
  function canonOf(n) {
    if (canonCache.has(n)) return canonCache.get(n);
    const r = resolveDef(n);
    const base = canonCache.get(r.base) || bakeCanon(r.def);
    canonCache.set(r.base, base);
    const c = r.mirrored ? mirrorCanon(base) : base;
    canonCache.set(n, c);
    return c;
  }
  const proc = {
    has: (name) => !!resolveDef(name),
    meta,
    names: () => Object.keys(DEFS),
    /** → THREE.AnimationClip ('proc:' 을 뗀 이름). 뼈대별 캐시 */
    clip(name, model) {
      const n = String(name || '').replace(/^proc:/, '');
      const rig = model && model.isRig ? model : readRig(model);
      if (!rig || !resolveDef(n)) return null;
      let cache = clipCache.get(rig.sig);
      if (!cache) { cache = new Map(); clipCache.set(rig.sig, cache); }
      const r = resolveDef(n);
      if (r.def.cup || r.def.cam) late.hold(rig, r.def);   // 손에 드는 것은 몸마다 하나씩
      if (!cache.has(n)) cache.set(n, buildClip(n, canonOf(n), rig, meta(n), r));
      return cache.get(n);
    },
    /** 이 뼈대의 클립을 버린다 (배우를 치울 때) */
    forget(rig) { if (rig) clipCache.delete(rig.sig); },
    /** 순환 이동 자세를 뼈에 바로 쓴다 */
    locomotion(actor, gait, phase) {
      const rig = actor && actor.rig;
      if (!rig) return;
      const pose = locoPose(gait, ((phase % 1) + 1) % 1);
      for (const k of POSE_KEYS) {
        const B = rig.bones[k];
        if (!B) continue;
        qDeg(pose.rot[k], OV.r);
        B.bone.quaternion.copy(B.Pinv).multiply(OV.r).multiply(B.W);
      }
      const H = rig.bones.hips;
      H.bone.position.set(H.pos.x, H.pos.y + pose.dy * rig.hipY, H.pos.z).applyMatrix4(rig.hips.Minv);
    },
    /**
     * 믹서 뒤에 부른다. weight 0…1.  args (이름마다):
     *   look_ball { ball: Vector3 (배우 모델 공간), dt } · header_nod { d: 접촉까지의 틱(음수 앞) } · reach_ball { target: Vector3 (세계) }
     *   charge_lean · charge_ki · strain { t: 초 } · pant { t } · head_down
     */
    overlay(name, actor, weight, args = {}) {
      const rig = actor && actor.rig;
      if (!rig || !(weight > 0)) return;
      switch (name) {
        case 'look_ball': {
          const st = actor.look || (actor.look = { yaw: 0, pitch: 0 });
          let yaw = 0, pitch = 0;
          const b = args.ball;
          if (b) {
            const dx = b.x, dz = b.z, dyb = b.y - 1.6, hd = Math.hypot(dx, dz);
            const ang = Math.atan2(dx, dz);
            if (Math.abs(ang) <= 100 * D2R && hd > 0.05) {
              yaw = Math.max(-60, Math.min(60, ang / D2R));
              pitch = Math.max(-25, Math.min(25, Math.atan2(-dyb, Math.max(0.3, hd)) / D2R));
            }
          }
          const k = 1 - Math.exp(-10 * (args.dt || 0));
          st.yaw += (yaw - st.yaw) * k;
          st.pitch += (pitch - st.pitch) * k;
          const w = 0.7 * weight;
          applyCanon(rig, 'spine2', [st.pitch * 0.15, st.yaw * 0.15, 0], w);
          applyCanon(rig, 'neck', [st.pitch * 0.25, st.yaw * 0.25, 0], w);
          applyCanon(rig, 'head', [st.pitch * 0.6, st.yaw * 0.6, 0], w);
          break;
        }
        case 'header_nod': {
          const d = args.d ?? 0;
          let c = 0, h = 0;
          if (d >= -12 && d < -6) { const u = smooth((d + 12) / 6); c = -22 * u; h = -16 * u; }
          else if (d >= -6 && d < 0) { const u = smooth((d + 6) / 6); c = -22 + 54 * u; h = -16 + 40 * u; }
          else if (d >= 0 && d < 8) { const u = smooth(d / 8); c = 32 * (1 - u); h = 24 * (1 - u); }
          applyChest(rig, [c, 0, 0], weight);
          applyCanon(rig, 'head', [h, 0, 0], weight);
          break;
        }
        case 'reach_ball': {
          const T = args.target;
          if (!T) break;
          actor.model.updateMatrixWorld(true);
          for (const s of ['L', 'R']) {
            const arm = rig.bones['arm' + s], fa = rig.bones['forearm' + s], hand = rig.bones['hand' + s];
            if (!arm || !fa) continue;
            fa.bone.quaternion.slerp(fa.Lrest, 0.8 * weight);
            arm.bone.updateMatrixWorld(true);
            arm.bone.getWorldPosition(OV.a);
            (hand ? hand.bone : fa.bone).getWorldPosition(OV.b);
            OV.c.copy(T).sub(OV.a);
            OV.v.copy(OV.b).sub(OV.a);
            aimBone(arm.bone, OV.v, OV.c, weight);
          }
          break;
        }
        case 'charge_lean':
          { const g = args.f === undefined ? 1 : 0.5 + 0.5 * args.f; if (g > 0.002) coil(rig, COIL.R, weight, args.t || 0, args.k || 0, g); if (g < 0.998) coil(rig, COIL.L, weight, args.t || 0, args.k || 0, 1 - g); }
          break;
        case 'charge_ki':
          applyDy(rig, -0.10 * weight);
          applyChest(rig, [10, 0, 0], weight);
          applyCanon(rig, 'armL', [0, 0, 18], weight);
          applyCanon(rig, 'armR', [0, 0, -18], weight);
          applyCanon(rig, 'forearmL', [-60, 0, 0], weight);
          applyCanon(rig, 'forearmR', [-60, 0, 0], weight);
          break;
        case 'pant':
          applyChest(rig, [14 + 3 * Math.sin(2 * Math.PI * 1.6 * (args.t || 0)), 0, 0], weight);
          applyCanon(rig, 'head', [10, 0, 0], weight);
          break;
        case 'head_down':
          applyCanon(rig, 'head', [28, 0, 0], weight);
          applyChest(rig, [10, 0, 0], weight);
          break;
        case 'strain':
          applyChest(rig, [0, 0, 1.5 * Math.sin(2 * Math.PI * 18 * (args.t || 0))], weight);
          applyDy(rig, -0.03 * weight);
          break;
        default:
          break;
      }
    },
  };
  return proc;
}

export const OVERLAYS = Object.freeze(['look_ball', 'header_nod', 'reach_ball', 'charge_lean', 'charge_ki', 'pant', 'head_down', 'strain']);
