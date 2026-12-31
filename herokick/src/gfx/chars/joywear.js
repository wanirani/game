// src/gfx/chars/joywear.js — 축하 묶음('joy2')의 클립을 몸에 입힌다: 다리 길이가 달라도 발 · 무릎이 땅에 닿게, 쥔 주먹, 손에 드는 것(찻잔 · 사진기). 담당 gfx-chars.
//# allFunctionsCalledOnLoad
// 받은 묶음을 굽는 lib.clip 을 감싼다 (chars.js 의 ensureLib 이 한 번 부른다). 클립마다 · 몸마다 처음 구울 때 한 번만 일하고, 그리는 동안에는 하는 일이 없다.

import * as THREE from '../three.js';
import { readRig } from './procanim.js';
import { hold } from './procparty.js';

/** 클립을 만든 몸의 쉬는 자리 (골반 높이 1.05 m, 왼쪽. 오른쪽은 x 의 부호가 반대) */
const REF = { hips: [0, 1.05, 0], upleg: [0.118, 0.959, 0], leg: [0.177, 0.595, 0.062], foot: [0.235, 0.168, -0.023], toe: [0.275, 0.042, 0.079] };
const KNEE = 0.055, SEAT = 0.13, HEEL = 0.05, TIP = 0.07;      // 무릎뼈 · 엉덩이의 두께, 발목 뒤 발꿈치, 발가락 끝 (기준 몸 m)
const TOP = 0.045, SIDE = 0.05;                                  // 발끝 마디에서 발등 · 바깥쪽 가장자리까지 (무릎 꿇기 · 책상다리에서 발등이 땅에 닿는다)
const FIST = [1.2, 0.62, 1.2];                                 // 손 뼈의 y 축이 손가락 쪽 (procparty.js 의 주먹과 같다)

const mul = (a, b, o) => { const ax = a[0], ay = a[1], az = a[2], aw = a[3], bx = b[0], by = b[1], bz = b[2], bw = b[3]; o[0] = aw * bx + ax * bw + ay * bz - az * by; o[1] = aw * by - ax * bz + ay * bw + az * bx; o[2] = aw * bz + ax * by - ay * bx + az * bw; o[3] = aw * bw - ax * bx - ay * by - az * bz; return o; };
/** 쿼터니언 q 로 돌린 (x, y, z) 의 높이 */
const upOf = (q, x, y, z) => { const a = q[0], b = q[1], c = q[2], w = q[3]; return y + 2 * (w * (c * x - a * z) + c * (b * z - c * y) - a * (a * y - b * x)); };

const upAt = (q, p) => upOf(q, p[0], p[1], p[2]);

/** 시각이 앞으로만 가는 읽기 */
function reader(tr) {
  const o = [0, 0, 0, 1]; let i = 0;
  if (!tr) return () => o;
  const T = tr.times, q = tr.q, n = T.length;
  return (t) => {
    while (i < n - 1 && T[i + 1] <= t) i++;
    const m = Math.min(n - 1, i + 1), u = m === i ? 0 : Math.max(0, Math.min(1, (t - T[i]) / (T[m] - T[i] || 1))), a = i * 4, b = m * 4;
    const s = q[a] * q[b] + q[a + 1] * q[b + 1] + q[a + 2] * q[b + 2] + q[a + 3] * q[b + 3] < 0 ? -u : u, r = 1 - u;
    const x = q[a] * r + q[b] * s, y = q[a + 1] * r + q[b + 1] * s, z = q[a + 2] * r + q[b + 2] * s, w = q[a + 3] * r + q[b + 3] * s, l = 1 / Math.sqrt(x * x + y * y + z * z + w * w || 1);
    o[0] = x * l; o[1] = y * l; o[2] = z * l; o[3] = w * l;
    return o;
  };
}

/** 두 다리의 뼈 자리 → [골반 → 넓적다리, → 정강이, → 발목, → 발끝] 의 벡터와 발목 · 발끝의 높이 */
function legsOf(pos, s) {
  const d = (a, b) => [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  return ['L', 'R'].map((side) => { const p = (k) => pos(k, side), h = p('hips'), u = p('upleg'), l = p('leg'), f = p('foot'), t = p('toe') || [f[0], f[1] * 0.25, f[2] + 0.1 * s]; return { hu: d(h, u), ul: d(u, l), lf: d(l, f), ft: d(f, t), fy: f[1], ty: t[1], s }; });
}
/** 발끝 마디의 둥근 몸이 아래로 나온 길이: 모로 눕거나 · 발등이 닿거나 · 발끝으로 선 발은 그 모서리가 가장 낮다 (바로 디딘 발은 0) */
function round(q) { return Math.hypot(upOf(q, SIDE, 0, 0), Math.min(0, upOf(q, 0, TOP, 0)), Math.min(0, upOf(q, 0, 0, TIP))); }
/** 골반에서 가장 낮은 곳까지의 높이 (음수). shoe = 잰 신 (없으면 기준 몸의 두께로) */
function lowest(L, A, shoe) {
  let low = -SEAT * L[0].s;
  for (let i = 0; i < 2; i++) {
    const g = L[i], a = A[i];
    const k = upAt(A.hips, g.hu) + upAt(a.u, g.ul), f = k + upAt(a.l, g.lf), t = f + upAt(a.f, g.ft);
    low = Math.min(low, k - KNEE * g.s);
    if (shoe) { const F = shoe[i * 2], O = shoe[i * 2 + 1]; for (let j = 0; j < F.length; j++) low = Math.min(low, f + upAt(a.f, F[j])); for (let j = 0; j < O.length; j++) low = Math.min(low, t + upAt(a.t, O[j])); continue; }
    low = Math.min(low, f + upOf(a.f, 0, -g.fy, -HEEL * g.s), t + upOf(a.t, 0, -g.ty, 0), t + upOf(a.t, 0, -g.ty, TIP * g.s), t - round(a.t) * g.s, f + upOf(a.f, (i ? -SIDE : SIDE) * g.s, 0, 0));
  }
  return low;
}

const FINE = 1 / 30;
/** 자리의 열쇠 사이를 FINE 초로 잘게 (굽는 때 한 번): 열쇠 사이에서 발이 구르며 두꺼운 신이 땅에 묻히지 않게 */
function finer(tr) {
  const T = [], V = [], t = tr.times, v = tr.values;
  for (let i = 0; i < t.length; i++) {
    const n = i ? Math.max(1, Math.ceil((t[i] - t[i - 1]) / FINE - 0.01)) : 1;
    for (let k = i ? 1 : n; k <= n; k++) { const u = k / n, a = i ? i - 1 : 0; T.push(t[a] + (t[i] - t[a]) * u); for (let c = 0; c < 3; c++) V.push(v[a * 3 + c] + (v[i * 3 + c] - v[a * 3 + c]) * u); }
  }
  tr.times = new Float32Array(T); tr.values = new Float32Array(V);
}

const FEET = ['footL', 'toeL', 'footR', 'toeR'], WAYS = [];
for (let x = -1; x < 2; x++) for (let y = -1; y < 2; y++) for (let z = -1; z < 2; z++) if (x || y || z) { const l = Math.hypot(x, y, z); WAYS.push([x / l, y / l, z / l]); }
const boots = new WeakMap();
/** 영웅의 신: 저마다 다른 장화 · 갑옷 신의 끝점들을 그물에서 한 번 잰다 → 발 마디마다 그 뼈에서 본 자리 [[x, y, z] …] | null (그물을 읽을 수 없을 때) */
function bootsOf(rig, hero) {
  if (boots.has(rig)) return boots.get(rig);
  let mesh = null, out = null; hero.traverse((o) => { if (!mesh && o.isSkinnedMesh) mesh = o; });
  const g = mesh && mesh.geometry.attributes, P = g && g.position, I = g && g.skinIndex, W = g && g.skinWeight;
  if (P && I && W && FEET.every((k) => rig.bones[k])) {
    const B = mesh.skeleton.bones, of = B.map((b) => { let o = b; while (o && o.isBone) { const i = FEET.findIndex((k) => rig.bones[k].name === o.name); if (i >= 0) return i; o = o.parent; } return -1; });
    const top = FEET.map(() => WAYS.map(() => [-9, 0, 0, 0])), v = new THREE.Vector3(), raw = (a) => (a.isInterleavedBufferAttribute ? [a.data.array, a.data.stride, a.offset] : [a.array, a.itemSize, 0]), [wa, ws, wo] = raw(W), [ia, is, io] = raw(I);
    for (let i = 0; i < P.count; i++) {
      let b = 0, w = -1; for (let j = 0, p = i * ws + wo, q = i * is + io; j < 4; j++) { const x = wa[p + j]; if (x > w) { w = x; b = ia[q + j]; } }
      const k = of[b]; if (k === undefined || k < 0) continue;
      const c = rig.bones[FEET[k]].pos; v.fromBufferAttribute(P, i).applyMatrix4(mesh.bindMatrix); v.x -= c[0]; v.y -= c[1]; v.z -= c[2];
      for (let d = 0; d < WAYS.length; d++) { const u = WAYS[d], h = u[0] * v.x + u[1] * v.y + u[2] * v.z, q = top[k][d]; if (h > q[0]) { q[0] = h; q[1] = v.x; q[2] = v.y; q[3] = v.z; } }
    }
    if (top.every((l) => l[0][0] > -9)) out = top.map((l) => l.filter((q, i) => l.findIndex((r) => r[1] === q[1] && r[2] === q[2] && r[3] === q[3]) === i).map((q) => [q[1], q[2], q[3]]));
  }
  boots.set(rig, out);
  return out;
}

/** 골반을 올리고 내려, 기준 몸에서 땅에 닿던 곳이 이 몸에서도 땅에 닿게 한다 */
function ground(clip, canon, rig, shoe) {
  const H = rig.bones.hips, tr = clip.tracks.find((t) => t.name === H.name + '.position'), rt = canon.root;
  if (!tr || !rt || !rig.bones.uplegL || !rig.bones.legL || !rig.bones.footL) return;
  const s = rig.hipY / REF.hips[1], ref = legsOf((k, side) => { const p = REF[k]; return side === 'L' ? p : [-p[0], p[1], p[2]]; }, 1), own = legsOf((k, side) => { const b = rig.bones[k === 'hips' ? k : k + side]; return b && b.pos; }, s);
  const R = (k) => reader(canon.rot.get(k)), q = { hips: R('hips'), u: [R('uplegL'), R('uplegR')], l: [R('legL'), R('legR')], f: [R('footL'), R('footR')], t: [R('toeL'), R('toeR')] };
  const A = [0, 1].map(() => ({ u: [0, 0, 0, 1], l: [0, 0, 0, 1], f: [0, 0, 0, 1], t: [0, 0, 0, 1] })), up = new THREE.Vector3(0, 1, 0).transformDirection(H.Pinv), len = new THREE.Vector3(0, 1, 0).applyMatrix4(H.Pinv).sub(new THREE.Vector3().applyMatrix4(H.Pinv)).length();
  if (shoe) finer(tr);
  for (let i = 0; i < tr.times.length; i++) {
    const t = tr.times[i]; A.hips = q.hips(t);
    for (let k = 0; k < 2; k++) { const a = A[k]; mul(A.hips, q.u[k](t), a.u); mul(a.u, q.l[k](t), a.l); mul(a.l, q.f[k](t), a.f); mul(a.f, q.t[k](t), a.t); }
    const dy = (lowest(ref, A, null) * s - lowest(own, A, shoe)) * len;
    tr.values[i * 3] += up.x * dy; tr.values[i * 3 + 1] += up.y * dy; tr.values[i * 3 + 2] += up.z * dy;
  }
}

const ARM = ['hips', 'spine', 'spine1', 'spine2', 'shoulderR', 'armR', 'forearmR', 'handR'], AT = 1.7;
/** 사진기: 두 손으로 들고 있는 때(AT 초)에 두 손 사이에 바로 서게 단다. 오른손 뼈에서 본 자리와 방향 */
function between(lib, name, rig, mesh) {
  const D = lib._debug, c = D.canonOf(name), pose = { rot: {}, root: [0, 0, 0] }, q = new THREE.Quaternion(), v = new THREE.Vector3();
  D.sampleCanon(c, AT, pose);
  for (const k of ARM) if (rig.bones[k]) q.multiply(new THREE.Quaternion().fromArray(pose.rot[k] || [0, 0, 0, 1]));
  q.multiply(new THREE.Quaternion().fromArray(rig.bones.handR.W)).invert();
  const r = D.fkPoint(rig, c, AT, 'handR'), l = D.fkPoint(rig, c, AT, 'handL'), h = D.fkPoint(rig, c, AT, 'forearmR');
  const dir = v.set(r[0] - h[0], r[1] - h[1], r[2] - h[2]).normalize();
  const hand = [r[0] - dir.x * 0.09, r[1] - dir.y * 0.09, r[2] - dir.z * 0.09];                    // fkPoint 의 주먹은 손목에서 9 cm 앞
  mesh.position.set((r[0] + l[0]) / 2 - hand[0], (r[1] + l[1]) / 2 - hand[1] + 0.02, (r[2] + l[2]) / 2 - hand[2] + 0.02).applyQuaternion(q);
  mesh.quaternion.copy(q);
}

export function wearJoy(lib) {
  const bake = lib.clip, done = new WeakSet(), held = new WeakSet();
  lib.clip = (name, hero) => {
    const clip = bake(name, hero), m = clip.userData && clip.userData.meta;
    if (!m || m.g !== 'joy2') return clip;
    const rig = lib._debug.rigOf(hero), body = m.cup || m.cam ? readRig(hero) : null, k = m.cup ? 'cup' : 'cam';
    if (body) { hold(body, { [k]: true }); if (m.cam && body.cam && !held.has(body.cam)) { held.add(body.cam); between(lib, name, rig, body.cam); } }      // 몸마다 하나씩
    if (done.has(clip)) return clip;
    done.add(clip);
    ground(clip, lib._debug.canonOf(name), rig, hero.userData && hero.userData.headTop ? null : bootsOf(rig, hero));
    if (m.fist) for (const s of 'LR') if (m.fist === true || (m.fist === s) === !m.mirror) { const h = rig.bones['hand' + s]; if (h) clip.tracks.push(new THREE.VectorKeyframeTrack(h.name + '.scale', [0], FIST)); }
    if (body && body[k]) clip.tracks.push(new THREE.BooleanKeyframeTrack(k + '.visible', [0], [true]));
    return clip;
  };
  return lib;
}
