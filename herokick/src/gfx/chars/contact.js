// src/gfx/chars/contact.js — 공에 닿는 면 맞추기: 차는 발 · 이마 · 허벅지 · 가슴이 닿는 틱에 공의 겉면에 온다 (그림 전용). 담당 gfx-chars.
//# allFunctionsCalledOnLoad
// animmap 의 줄은 어느 면(spec.surf)이 몇 틱(sEv · seg 의 marks[1])에 닿는지만 적는다. 여기서
//   ① 닿는 틱에 공이 있을 자리를 미리 셈하고 ② 준비 동안 보이는 몸을 조금 옮기고 돌려(cMax · turn) ③ 디딤발을 공 옆에 못 박고(plant)
//   ④ 남은 몇 cm 는 다리의 두 뼈 IK(이마는 허리 · 목)로 메운다. 정지 화면 동안 붙들고, 떠난 뒤에는 cOut 틱에 걸쳐 푼다.
// 면의 자리는 몸마다 스킨에서 한 번 잰다 (큰 장화 · 투구를 쓴 영웅도 제 겉면으로 닿게). 프레임마다 새 객체를 만들지 않는다.

import * as THREE from '../three.js';

const PI = Math.PI, D2R = PI / 180, R_BALL = 0.11;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const smooth = (u) => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));
const smoothstep = (a, b, x) => smooth((x - a) / (b - a || 1));
const hyp2 = (x, y) => Math.sqrt(x * x + y * y);
/** 차는 동안 몸은 틱마다 0.85 배로 느려진다: 남은 n 틱에 가는 거리 ÷ 지금 빠르기 (초) */
const slow = (n) => (0.85 * (1 - 0.85 ** n)) / 0.15 / 60;
const wrap = (a) => a - 2 * PI * Math.floor((a + PI) / (2 * PI));

export const CONTACT = Object.freeze({
  in: 4, out: 5,               // 맞추기를 켜고 끄는 틱 (spec 이 적지 않았을 때)
  max: 0.24,                   // 보이는 몸을 옮겨도 되는 거리 m
  perTick: 0.055,              // 준비가 짧으면 한 틱에 이만큼만 (한 번에 차기에서 몸이 튀지 않게)
  air: 0.1, airBack: 0.34,     // 공중 동작은 한 틱에 이만큼 달려든다 · 옮긴 몸이 돌아오는 초 (뜬 채로 뒤로 미끄러지지 않게)
  head: 0.62, headTin: 6,      // 이마가 못 가는 거리는 그려지는 공이 온다: 한도 m · 닿기 전 몇 틱에 걸쳐
  reach: 0.075,                // 달려가 한 번에 찰 때는 한 틱에 이만큼 (마지막 걸음을 길게)
  ankle: 0.82,                 // 발목 라디안 (47°)
  back: 0.13, turnBack: 0.15,  // 옮긴 몸 · 돌린 몸이 제자리로 돌아오는 초
  keep: 2,                     // 닿은 뒤 옮긴 몸을 그대로 두는 틱
  plantHold: 5, plantOut: 5,   // 닿은 뒤 디딤발을 붙드는 틱 · 놓는 틱
  drop: 0.09,                  // 다리가 모자라면 골반을 이만큼까지 낮춘다 m
  stretch: 0.985,              // 다리가 다 펴지는 길이의 몫
  clear: 0.045,                // 디딤발의 안쪽과 공 사이에 남길 틈 (골반 높이의 몫)
  slide: 0.42, slideTick: 0.09, // 슬라이딩: 보이는 몸이 공 쪽으로 더 가는 거리 m · 한 틱의 몫
  ball: 0.24,                  // 다 뻗고도 모자라면 그려지는 공이 발로 더 오는 거리 m (chars.js)
  lunge: 0.08,                 // 몸이 못 간 거리 가운데 디딤발이 대신 나가는 몫 m
  hipBack: -24 * D2R,          // 넓적다리가 골반 뒤로 가는 끝
  square: 0.8,                 // 몸은 닿기 이만큼 앞에 다 돌아 있다: 마지막 틱의 발은 공이 가는 줄 위로만 간다 (틱)
  path: 0.12,                  // 옆으로 찰 때 닿기 전 발이 공 뒤에서 들어오는 거리 m/틱
  press: 0.008,                // 공 속으로 눌러 닿는 깊이 m
  yawFix: 20 * D2R,            // 발을 공이 가는 쪽으로 더 돌려도 되는 각
});

/** 기준 몸(키 1.8 m)의 면: [뼈, x 바깥쪽 −(오른발), y, z, 법선 x, y, z]. 스킨에서 못 재면 이 값 */
const REF = {
  instep: ['foot', 0.008, -0.07, 0.085, 0.14, 0.71, 0.69],
  inside: ['foot', 0.043, -0.12, 0.05, 0.99, 0.1, 0.05],
  insideFront: ['foot', 0.041, -0.112, 0.125, 0.8, 0.28, 0.53],
  outside: ['foot', -0.044, -0.118, 0.1, -0.92, 0.2, 0.34],
  toe: ['foot', 0, -0.112, 0.165, 0, 0.88, 0.47],
  heel: ['foot', 0, -0.12, -0.084, 0, 0.1, -0.99],
  sole: ['foot', 0, -0.168, 0.09, 0, -1, 0],
  thigh: ['upleg', 0, -0.25, 0.09, 0, 0.12, 0.99],
  chest: ['spine2', 0, -0.03, 0.115, 0, 0.15, 0.99],
  forehead: ['head', 0, 0.165, 0.098, 0, 0.22, 0.975],
};
const LEG = { L: ['hips', 'uplegL', 'legL', 'footL', 'toeL'], R: ['hips', 'uplegR', 'legR', 'footR', 'toeR'] };
const TRUNK = ['hips', 'spine', 'spine1', 'spine2', 'neck', 'head'];
/** 이마 · 가슴을 공에 대려고 마디마다 더 굽혀도 되는 각 (도) */
const BEND = { spine: 7, spine1: 7, spine2: 8, neck: 11, head: 12 };

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _d = new THREE.Vector3(), _n = new THREE.Vector3(), _s = new THREE.Vector3(), _t = new THREE.Vector3(), _u = new THREE.Vector3();
const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _qa = new THREE.Quaternion(), _qf = new THREE.Quaternion(), _qw = new THREE.Quaternion(), _qd = new THREE.Quaternion(), _qk = new THREE.Quaternion(), _u2 = new THREE.Vector3(), _wp = new THREE.Vector3(), _ws = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0), SIDE = new THREE.Vector3(1, 0, 0);

// ───────────────────────── 겉면 재기 (몸마다 한 번) ─────────────────────────

const BOOK = new WeakMap();
/** 스킨의 쉬는 자세에서 발 · 이마의 겉면 → { 면 + L|R: {bone, p: Vector3 뼈에서 잰 자리(쉬는 자세의 축), n: Vector3} , sole + L|R: 발바닥 높이 } */
function skinOf(skinned, rig) {
  const g = skinned && skinned.geometry;
  if (g && BOOK.has(g)) return BOOK.get(g);
  const out = {}, k0 = rig.hipY / 1.05;
  for (const [name, r] of Object.entries(REF)) for (const s of ['L', 'R']) {
    const two = r[0] === 'foot' || r[0] === 'upleg', m = s === 'L' && two ? -1 : 1, bone = two ? r[0] + s : r[0];
    out[name + s] = { bone, p: new THREE.Vector3(m * r[1], r[2], r[3]).multiplyScalar(k0), n: new THREE.Vector3(m * r[4], r[5], r[6]).normalize() };
  }
  out.lowL = out.lowR = -0.168 * k0; out.tipL = out.tipR = 0.22 * k0; out.backL = out.backR = -0.09 * k0; out.front = 0.13 * k0; out.rear = 0.13 * k0; out.belly = 0;
  if (!g || !g.attributes || !g.attributes.skinIndex) return out;
  const P = g.attributes.position, N = g.attributes.normal, SI = g.attributes.skinIndex, SW = g.attributes.skinWeight, B = rig.bones, list = skinned.skeleton.bones;
  const kind = new Int8Array(list.length), trunk = ['hips', 'spine', 'spine1', 'spine2'].map((k) => B[k] && B[k].bone), hipY = B.hips ? B.hips.pos.y : rig.hipY;      // 1 왼발 2 오른발 3 머리 4 몸통
  const of = (b) => { for (let o = b; o && o.isBone; o = o.parent) { if (B.footL && o === B.footL.bone) return 1; if (B.footR && o === B.footR.bone) return 2; if (B.head && o === B.head.bone) return 3; } return trunk.includes(b) ? 4 : 0; };
  list.forEach((b, i) => { kind[i] = of(b); });
  if (B.head && g.userData.brow) for (let i = 0; i < kind.length; i++) if (kind[i] === 3) kind[i] = 0;      // 새 두상은 이마의 자리를 안다: 머리의 점(몸의 반이 넘는다)을 모으지 않는다
  const pts = [null, [], [], []], raw = !SW.isInterleavedBufferAttribute && !SI.isInterleavedBufferAttribute && SW.itemSize === 4 && SI.itemSize === 4, wa = SW.array, ia = SI.array; let front = 0, rear = 0;
  for (let i = 0; i < P.count; i++) {
    let bi = 0, bw = -1;
    if (raw) for (let j = i * 4, e = j + 4; j < e; j++) { const w = wa[j]; if (w > bw) { bw = w; bi = ia[j]; } }
    else for (let j = 0; j < 4; j++) { const w = SW.getComponent(i, j); if (w > bw) { bw = w; bi = SI.getComponent(i, j); } }
    const kd = kind[bi]; if (!kd) continue;
    _a.set(P.getX(i), P.getY(i), P.getZ(i)).applyMatrix4(skinned.bindMatrix);
    if (kd === 4) { const h = (_a.y - hipY) / k0; if (h > 0 && h < 0.26 && Math.abs(_a.x) < 0.12 * k0 && _a.z > front) front = _a.z; if (h > 0.12 && h < 0.34 && Math.abs(_a.x) < 0.1 * k0 && -_a.z > rear) rear = -_a.z; continue; }      // 배 · 가슴의 앞면 (공을 안는 높이)
    _n.set(N ? N.getX(i) : 0, N ? N.getY(i) : 0, N ? N.getZ(i) : 1).transformDirection(skinned.bindMatrix);
    pts[kd].push([_a.x, _a.y, _a.z, _n.x, _n.y, _n.z]);
  }
  if (front > 0) out.front = front;
  if (rear > 0) out.rear = Math.min(rear, 0.24 * k0);
  for (const s of ['L', 'R']) {
    const L = pts[s === 'L' ? 1 : 2], F = B['foot' + s], T = B['toe' + s];
    if (!F || !T || L.length < 24) continue;
    const g0 = s === 'L' ? -1 : 1, fx0 = T.pos.x - F.pos.x, fz0 = T.pos.z - F.pos.z, len = hyp2(fx0, fz0) || 0.12, fx = fx0 / len, fz = fz0 / len, mx = g0 * fz, mz = -g0 * fx;   // f 발끝 쪽, m 안쪽
    let y0 = 9, u1 = -9, u0 = 9;
    for (const v of L) { const u = (v[0] - F.pos.x) * fx + (v[2] - F.pos.z) * fz; v.u = u / len; v.m = (v[0] - F.pos.x) * mx + (v[2] - F.pos.z) * mz; v.nm = v[3] * mx + v[5] * mz; v.nf = v[3] * fx + v[5] * fz; if (v[1] < y0) y0 = v[1]; if (u > u1) u1 = u; if (u < u0) u0 = u; }
    out['low' + s] = y0 - F.pos.y; out['tip' + s] = u1; out['back' + s] = u0;
    const h = (v) => (v[1] - y0) / k0;
    const put = (name, ok, by, top) => {      // 조건에 맞는 점들 가운데 by 가 큰 몇 개의 평균
      const l = L.filter(ok); if (l.length < 3) return;
      l.sort((p, q) => by(q) - by(p)); const n = Math.max(3, Math.min(l.length, Math.round(l.length * top)));
      let x = 0, y = 0, z = 0, nx = 0, ny = 0, nz = 0; for (let i = 0; i < n; i++) { const v = l[i]; x += v[0]; y += v[1]; z += v[2]; nx += v[3]; ny += v[4]; nz += v[5]; }
      const o = out[name + s]; o.p.set(x / n - F.pos.x, y / n - F.pos.y, z / n - F.pos.z); _n.set(nx, ny, nz); if (_n.lengthSq() > 1e-6) o.n.copy(_n.normalize());
    };
    put('instep', (v) => v.u > 0.25 && v.u < 0.95 && v[4] > 0.25 && Math.abs(v.nm) < 0.55, (v) => v[4] - Math.abs(v.nm), 0.5);
    put('inside', (v) => v.u > 0.05 && v.u < 0.85 && v.nm > 0.6 && h(v) > 0.03 && h(v) < 0.1, (v) => v.m, 0.5);
    put('insideFront', (v) => v.u > 0.65 && v.u < 1.3 && v.nm > 0.45 && h(v) > 0.03 && h(v) < 0.1, (v) => v.m, 0.6);
    put('outside', (v) => v.u > 0.3 && v.u < 1.2 && v.nm < -0.6 && h(v) > 0.03 && h(v) < 0.1, (v) => -v.m, 0.5);
    put('toe', (v) => v.u > 1.15 && v.nf > 0.1 && v[4] > 0.1, (v) => v.u, 0.6);
    put('heel', (v) => v.u < -0.3 && v.nf < -0.5 && h(v) > 0.025 && h(v) < 0.1, (v) => -v.u, 0.6);
    put('sole', (v) => v.u > 0.4 && v.u < 1.2 && v[4] < -0.6, (v) => -v[1], 0.6);
  }
  const H = B.head, L = pts[3], W = g.userData.brow, C = g.userData.chest;
  if (C && B.spine2) { out.belly = Math.max(0, out.front - C[1]); for (const s of ['L', 'R']) out['chest' + s].p.set(0, C[0] - B.spine2.pos.y, C[1] - B.spine2.pos.z); }      // belly: 배가 가슴보다 나온 만큼
  if (H && W) for (const s of ['L', 'R']) { out['forehead' + s].p.set(0, W[0] - H.pos.y, W[1] - H.pos.z); out['forehead' + s].n.set(0, W[2], W[3]); }      // 새 두상은 살에서 잰 자리를 안다 (men.js browOf)
  else if (H && L.length > 30) {
    let top = -9; for (const v of L) if (v[1] > top) top = v[1];
    const hh = Math.min(0.30, top - H.pos.y), l = L.filter((v) => v[5] > 0.35 && Math.abs(v[0] - H.pos.x) < 0.06 * k0 && v[1] - H.pos.y > 0.5 * hh && v[1] - H.pos.y < 0.85 * hh).sort((p, q) => q[2] - p[2]);
    if (l.length >= 4) {
      const n = Math.max(4, Math.round(l.length * 0.6)); let x = 0, y = 0, z = 0, ny = 0, nz = 0; for (let i = 0; i < n; i++) { x += l[i][0]; y += l[i][1]; z += l[i][2]; ny += l[i][4]; nz += l[i][5]; }
      for (const s of ['L', 'R']) { out['forehead' + s].p.set(x / n - H.pos.x, y / n - H.pos.y, z / n - H.pos.z); out['forehead' + s].n.set(0, ny, nz).normalize(); }
    }
  }
  BOOK.set(g, out);
  return out;
}

// ───────────────────────── 클립의 닿는 순간 (굽는 때 한 번) ─────────────────────────

const POSE = { rot: {}, root: [0, 0, 0] };
/** 정규 자세에서 사슬 끝 뼈의 모델 자리와 도는 각 (모델 단위) */
function fk(rig, chain, upto, P, Q) {
  Q.identity(); P.set(0, 0, 0); let prev = null;
  for (const k of chain) {
    const B = rig.bones[k]; if (!B) continue;
    if (!prev) P.set(B.pos.x + POSE.root[0] * rig.hipY, B.pos.y + POSE.root[1] * rig.hipY, B.pos.z + POSE.root[2] * rig.hipY);
    else P.add(_u.subVectors(B.pos, prev.pos).applyQuaternion(Q));
    const r = POSE.rot[k]; if (r) Q.multiply(_q2.set(r[0], r[1], r[2], r[3]));
    prev = B; if (k === upto) return true;
  }
  return false;
}

export class Contact {
  constructor(mo) {
    this.mo = mo; this.rig = mo.rig; this.skin = null; this.book = new Map(); this.pull = CONTACT.ball;      // 다리가 모자랄 때 공이 발로 더 오는 한도 (chars.js 의 _holdBall)
    this.id = -1; this.on = false; this.pre = false; this.pin = false; this.off = 0.5; this.name = ''; this.surf = ''; this.right = true; this.L = null;
    this.ox = 0.5; this.oy = 0.5; this.oz = 0.5; this.ow = 0.5; this.fly = false; this.mw = 1;                       // 그려지는 공을 이마로 휘는 거리 · 그 무게 (chars.js 의 _steerBall)
    this.s = 0.5; this.sh = 0.5; this.ev = 0.5; this.tin = 0.5; this.tout = 0.5; this.max = 0.5; this.up = 0.5;
    this.cx = 0.5; this.cy = 0.5; this.cz = 0.5; this.dx = 0.5; this.dz = 0.5; this.got = false; this.ground = false;      // 공이 닿는(닿은) 자리와 가는 쪽
    this.shx = 0.5; this.shy = 0.5; this.shz = 0.5; this.sx = 0.5; this.sz = 0.5; this.sy = 0.5;      // 몸 옮기기: 바라는 값 · 지금 값
    this.turnNow = 0.5; this.turn0 = 0.5; this.turn = 0.5;
    this.kx = 0.5; this.ky = 0.5; this.kz = 0.5; this.kick = 0.5;                                      // 닿은 순간의 어긋남(발목, 세계)과 그 무게
    this.px = 0.5; this.pz = 0.5; this.pw = 0.5; this.pOn = false; this.qp = new THREE.Quaternion(); this.yawC = 0.5; this.gy = 0.5; this.dt = 0.5; this.drop = 0.5;
    this.gap = 0.5; this.after = 0.5; this.hy = 0.5; this.h = new Float64Array(5); this.s0 = 0.5; this.rx = 0.5; this.ry = 0.5; this.rz = 0.5; this.vx = 0.5; this.vy = 0.5; this.vz = 0.5; this.fall = 0.5; this.hN = -99; this.placed = false;
    this.ball = null; this.p = null; this.now = 0; this.slR = 0; this.slId = -1; this.slT = 0; this.slX = 0.5; this.slZ = 0.5; this.slQ = 0.5; this.held = false;      // 슬라이딩 (slide)
    if (this.rig) this.skin = skinOf(mo.actor.skinned, this.rig);
    this.reset();
  }

  reset() {
    this.ox = this.oy = this.oz = this.ow = 0; this.fly = false; this.slR = 0; this.slId = -1; this.slX = this.slZ = this.slQ = 0; this.held = false;
    this.id = -1; this.on = false; this.pre = false; this.off = 0; this.got = false; this.placed = false; this.hN = -99; this.L = null; this.s = 0; this.ev = 0; this.shx = this.shy = this.shz = this.sx = this.sy = this.sz = 0;
    this.turnNow = this.turn0 = this.turn = 0; this.kx = this.ky = this.kz = 0; this.kick = 0; this.pw = 0; this.pOn = false; this.drop = 0; this.gap = 9; this.after = 0; this.hy = 0; this.s0 = 0; this.fall = 0; this.rx = this.ry = this.rz = this.vx = this.vy = this.vz = 0;
  }

  /** 클립이 닿는 순간: 이 몸에서 공의 가운데가 오는 자리와 디딤발의 자리 (모델 단위, 뿌리 기준). 경기 전에 굽는 때 부른다 */
  learn(actual, surf, right) {
    if (!this.rig || !this.skin || !surf || !actual || this.book.has(actual)) return this.book.get(actual) || null;
    this.book.set(actual, null);
    const src = this.mo.src, lib = src.lib;
    if (actual.startsWith('proc:') || !lib || !lib._debug || !lib.has(actual) || !lib.loaded(actual)) return null;
    const t = src.tOfActual(actual, 'contact'), rig = this.rig, S = this.skin[surf + (right ? 'R' : 'L')]; if (!S) return null;
    lib._debug.sampleCanon(lib._debug.canonOf(actual, true), t, POSE);
    const s = right ? 'R' : 'L', o = right ? 'L' : 'R';
    const chain = S.bone.startsWith('foot') || S.bone.startsWith('upleg') ? LEG[s] : TRUNK;
    if (!fk(rig, chain, S.bone, _a, _q)) return null;
    _n.copy(S.n).applyQuaternion(_q); _s.copy(S.p).applyQuaternion(_q).add(_a);
    const r = R_BALL / (this.mo.actor.root.scale.y || 1);
    const row = { bx: _s.x + _n.x * r, by: _s.y + _n.y * r, bz: _s.z + _n.z * r, px: 0, py: 0, pz: 0, q: new THREE.Quaternion(), ok: false };
    if (fk(rig, LEG[o], 'foot' + o, _b, _q)) {
      // 디딤발은 바닥에 평평하게: 발끝 방향만 남긴다
      _d.set(0, 0, 1).applyQuaternion(_q); row.px = _b.x; row.py = _b.y; row.pz = _b.z; row.q.setFromAxisAngle(UP, Math.atan2(_d.x, _d.z)); row.ok = true;
      // 큰 신을 신은 몸도 디딤발이 공에 닿지 않게: 발의 줄(뒤꿈치–발끝)에서 공까지가 가까우면 옆으로 물린다
      const h = hyp2(_d.x, _d.z) || 1, fx = _d.x / h, fz = _d.z / h, K = this.skin, vx = row.bx - row.px, vz = row.bz - row.pz, u = clamp(vx * fx + vz * fz, K['back' + o], K['tip' + o]);
      const ex = vx - fx * u, ez = vz - fz * u, d = hyp2(ex, ez), min = r + Math.abs(K['inside' + o].p.x) + CONTACT.clear * rig.hipY;
      if (d < min && d > 1e-3) { row.px -= (ex / d) * (min - d); row.pz -= (ez / d) * (min - d); }
    }
    this.book.set(actual, row);
    return row;
  }

  /** chars.js: 이 선수가 찬 공의 사건 — 진짜로 닿은 자리와 떠난 쪽 */
  hit(ev, tick) {
    if (!Number.isFinite(ev.x)) return;
    const h = hyp2(ev.vx || 0, ev.vz || 0), H = this.h;
    H[0] = ev.x; H[1] = ev.y || R_BALL; H[2] = ev.z; H[3] = h > 1 ? ev.vx / h : 0; H[4] = h > 1 ? ev.vz / h : 0; this.hN = tick;
  }

  /**
   * 동작 층이 자세를 정한 뒤: 새 동작이면 준비하고, 공이 닿을 자리 · 돌릴 각 · 옮길 거리를 이 프레임의 것으로 고친다.
   * B = 지금 그려지는 공(세계), yawSim = sim 의 방향
   */
  frame(spec, p, match, s, B, dt, id, name, yawSim) {
    const own = spec.liftKind === 'own', air = this.mo.A.view.air;      // 'own' = 보이는 높이를 공중 동작이 스스로 정한다
    this.ball = B; this.p = p; this.now = match.tick; this.slR = p.state === 'slide' ? (spec.modFoot < 0 ? -1 : 1) : 0;
    if (this.slR && id !== this.slId) { this.slId = id; this.slT = match.tick; this.slQ = 0; }
    this.dt = dt; this.hy = (p.y || 0) + (own ? spec.lift : 0);        // 뜬 높이: 땅은 뿌리보다 이만큼 아래
    const C = CONTACT, hold = spec.surf || spec.turn;
    // 원터치 준비(spec.pre)는 다음 킥과 한 벌: 공이 오기까지 남은 틱으로 시계를 재고, 킥에 들어오면 그대로 이어 간다
    if (spec.pre > 0) {
      if (!this.on || !this.pre) { this._start(spec, id, name, 0); this.max += clamp(hyp2(p.vx || 0, p.vz || 0) * 0.045, 0, 0.22); this.pre = true; this.ev = spec.pre + 1; this.tin = Math.min(this.tin, this.ev); }
      s = Math.max(this.s, this.ev - spec.pre - 1); if (s >= this.ev - 0.5) s = this.ev - 0.5;
    } else {
      if (hold && id !== this.id) { if (this.pre && this.on) this._join(spec, id, name); else this._start(spec, id, name, s); }
      else if (this.pre && !hold) this.on = false;
      this.pre = false; s += this.off;
    }
    if (this.on && !hold) { this.on = false; this.pOn = this.pOn && this.pw > 0; }
    if (!this.on) {
      this.turnNow *= Math.exp(-dt / C.turnBack); if (Math.abs(this.turnNow) < 1e-3) this.turnNow = 0;
      return;
    }
    this.s = s; this.ground = p.state === 'kick'; this.fly = own;
    const from = Math.max(this.s0, this.off), n0 = this.ev - from - (this.ev - from > 3 ? C.square : 0), u = n0 > 0 ? clamp((s - from) / n0, 0, 1) : 1;      // s0 = 맞추기가 시작된 틱 (공중 동작은 상태 가운데서 시작한다)
    this.turn = spec.turn;
    this.turnNow = this.turn0 + wrap(this.turn - this.turn0) * smooth(u);
    this.yawC = yawSim + this.turn;
    if (!this.got && match.tick - this.hN <= Math.max(0, s - this.ev) + 1.01 && s > this.ev - 1.01) {      // 공의 사건이 났다: 진짜 자리
      const H = this.h; this.got = true; this.sh = Math.max(s, p.stateTick); this.cx = H[0]; this.cy = H[1]; this.cz = H[2]; if (H[3] || H[4]) { this.dx = H[3]; this.dz = H[4]; }
    }
    const fresh = s <= this.ev + 1e-6 || !this.placed; this.placed = this.placed || s >= this.ev - 1e-6;
    if (!this.got && spec.surf && fresh) {
      // 닿는 틱의 공: 몸이 지닌 공은 몸과 함께(빠르기가 줄며) 가고, 빈 공은 제 빠르기로 난다
      const b = match.ball, own = b.mode === 'owned' || b.mode === 'held', n = Math.max(0, this.ev - s - (own ? 0 : 1 + (b.hitStop || 0))), rem = n / 60, k = own ? slow(n) : rem;      // 빈 공은 닿는 틱의 움직임보다 먼저 맞고, 앞의 접촉에 멈춰 있으면 그만큼 덜 난다
      this.cx = B.x + (own ? p.vx || 0 : b.vx || 0) * k; this.cz = B.z + (own ? p.vz || 0 : b.vz || 0) * k;
      this.cy = own ? B.y : Math.max(R_BALL, B.y + (b.vy || 0) * rem - 10 * rem * rem);      // 이 게임의 중력은 20 m/s²
      const a = p.act; let ux = 0, uz = 0; if (spec.go < 8) { ux = Math.sin(spec.go); uz = Math.cos(spec.go); } else if (a) { if (a.tx !== undefined) { ux = a.tx - p.x; uz = a.tz - p.z; } else if (a.ax !== undefined) { ux = a.ax; uz = a.az; } }
      const h = hyp2(ux, uz); this.dx = h > 0.2 ? ux / h : 0; this.dz = h > 0.2 ? uz / h : 0;
    }
    if (spec.surf && this.L && fresh) {
      const sc = this.mo.actor.root.scale.y || 1, k = p.state === 'aerial' ? Math.max(0, this.ev - s) / 60 : slow(Math.max(0, this.ev - s)), sn = Math.sin(this.yawC), cs = Math.cos(this.yawC), L = this.L;
      this.pull = C.ball;
      if (this.fall > 0) {      // 높이 뜬 공 · 손에 든 공: 그려지는 공이 발 앞으로 떨어져 온다 (chars.js 의 _steerBall)
        const h = this.fall * 0.5, n = Math.max(1, Math.min(C.headTin, this.ev - this.s0));
        this.ox = sn * h; this.oy = -this.fall; this.oz = cs * h; this.ow = this.got ? 0 : smoothstep(this.ev - n, this.ev, s);
      }
      const rx = this.mo.actor.root.position.x + (p.vx || 0) * k + (cs * L.bx + sn * L.bz) * sc, rz = this.mo.actor.root.position.z + (p.vz || 0) * k + (-sn * L.bx + cs * L.bz) * sc;      // 뿌리는 아직 옮기기 전
      if (this.fall > 0 && p.sub === 'gkPunt') {      // 손에서 놓은 공은 클립의 발등이 지나는 자리로 온다 (몸 앞 0.8 m: 무릎이 접힌 채 차지 않게)
        const x = rx - this.cx, y = (p.y || 0) + L.by * sc - this.cy, z = rz - this.cz, d = Math.sqrt(x * x + y * y + z * z), q = d > 1.2 ? 1.2 / d : 1; this.ox = x * q; this.oy = y * q; this.oz = z * q;
      }
      if (this.fall > 0) this.pull = C.ball + Math.sqrt(this.ox * this.ox + this.oy * this.oy + this.oz * this.oz);
      let ex = this.cx - rx + (this.fall > 0 ? this.ox : 0), ez = this.cz - rz + (this.fall > 0 ? this.oz : 0); const e = hyp2(ex, ez), m = Math.min(this.max, 0.05 + (this.off || this.pre ? C.reach : own && air ? C.air : C.perTick) * (this.ev - this.s0)), dy = this.cy + (this.fall > 0 ? this.oy : 0) - (own && air ? air.Y : p.y || 0) - L.by * sc;
      this.rx = ex; this.rz = ez;
      if (e > m) { ex *= m / e; ez *= m / e; }
      this.shx = ex; this.shz = ez; this.shy = this.up > 0 ? clamp(dy, -this.up, this.up) : 0;
      this.rx -= ex; this.rz -= ez; this.ry = dy - this.shy;      // 몸을 옮기고도 남는 어긋남: 휘두르는 내내 이만큼을 서서히 더하고, 공 자리 그대로는 마지막 틱에만
      const leg = this.surf !== 'forehead' && own && p.state === 'aerial' && this.fall <= 0;
      if (leg || this.surf === 'forehead') {      // 허리 · 목(6 cm) · 다리(10 cm)로 메울 만큼을 빼고 남는 것은 공이 이마 · 발등으로 휘어 온다
        const L = Math.sqrt(this.rx * this.rx + this.ry * this.ry + this.rz * this.rz), c = leg ? 0.1 : 0.06, q = L > c ? Math.min(C.head, L - c) / L : 0;
        this.ox = -this.rx * q; this.oy = -this.ry * q; this.oz = -this.rz * q; this.pull = C.head + 0.1; this.rx += this.ox; this.ry += this.oy; this.rz += this.oz;
        const n = Math.max(1, Math.min(C.headTin, this.ev - this.s0)); const lost = p.act && p.act.done && !this.got; this.ow = lost ? 0 : smoothstep(this.ev - n, this.ev, s);      // 경합에서 진 머리로는 휘지 않는다
        if (leg) this.mw = this.got ? 1 : lost ? 0 : 1 - smoothstep(0.6, 0.95, L);      // 못 닿을 공을 좇아 다리를 비틀지 않는다: 허공을 찬다
      }
    }
  }

  /** 원터치 준비에서 진짜 킥으로: 시계 · 옮긴 거리 · 디딤발은 이어지고 클립과 면만 바뀐다 */
  _join(spec, id, name) {
    const same = this.right === (spec.modFoot >= 0), x = this.px, z = this.pz, put = this.pOn && this.pw > 0.3;
    this.id = id; this.name = name; this.surf = spec.surf || ''; this.right = spec.modFoot >= 0; this.off = this.ev - spec.sEv; this.turn0 = this.turnNow; this.got = false; this.placed = false;
    this.L = this.surf ? this.learn(name, this.surf, this.right) : null; this.pOn = !!(spec.plant && this.L && this.L.ok); this.max = Math.max(this.max, spec.cMax || 0);
    this.pin = same && put; this.px = x; this.pz = z;      // 벌써 디딘 발은 그 자리에
  }

  _start(spec, id, name, s) {
    const C = CONTACT;
    this.id = id; this.on = true; this.off = 0; this.pre = false; this.pin = false; this.got = false; this.placed = false; this.name = name; this.surf = spec.surf || ''; this.right = spec.modFoot >= 0;
    this.ev = spec.mode === 'seg' && spec.nSeg > 1 ? spec.marks[1] : spec.sEv; this.tin = Math.min(spec.cIn || C.in, Math.max(1, this.ev)); this.tout = spec.cOut || C.out;
    this.sh = 0; this.max = spec.cMax || C.max; this.up = spec.cUp || 0; this.fall = spec.fall || 0; this.turn0 = this.turnNow; this.kick = 0; this.kx = this.ky = this.kz = 0;
    this.ox = this.oy = this.oz = this.ow = 0; this.vx = this.vy = this.vz = this.shx = this.shy = this.shz = this.rx = this.ry = this.rz = 0; this.s0 = s < 1 ? 0 : Math.min(s, this.ev); this.L = this.surf ? this.learn(name, this.surf, this.right) : null;
    this.pOn = !!(spec.plant && this.L && this.L.ok); this.pw = 0; this.s = s; this.mw = 1;
  }

  /** 뿌리가 놓이고 발 붙들기까지 끝난 뒤. 뿌리를 옮기고 다리 · 윗몸을 푼다 */
  post() {
    const C = CONTACT, dt = this.dt;
    if (!this.on) {
      if (this.sx || this.sz || this.sy || this.drop) {
        const k = Math.exp(-dt / (this.fly ? C.airBack : C.back)); this.sx *= k; this.sz *= k; this.sy *= k; this.drop *= Math.exp(-dt / 0.06);
        if (hyp2(this.sx, this.sz) < 2e-3) { this.sx = this.sz = 0; } if (Math.abs(this.sy) < 1e-3) this.sy = 0; if (this.drop < 1e-3) this.drop = 0;
        this._move();
      }
      if (this.after > 0 && this.rig) {      // 찬 다리가 걸음으로 돌아오는 동안도 발이 땅에 묻히지 않게
        this.after -= dt; const root = this.mo.actor.root, sc = root.scale.y || 1; root.updateMatrixWorld(true); this.gy = root.position.y - this.sy + this.drop;
        const g = clamp(this.after / 0.1, 0, 1); this._human(this.mo.feet[0], g); this._human(this.mo.feet[1], g); this._ankle(this.mo.feet[this.right ? 1 : 0]); this._floor(true, sc); this._floor(false, sc);
      }
      return;
    }
    this.after = 0.3;
    const s = this.s, ev = this.ev, root = this.mo.actor.root, sc = root.scale.y || 1;
    if (s <= ev + C.keep) { const w = ev > this.s0 ? smooth((s - this.s0) / (ev - this.s0)) : 1; this.sx = this.shx * w; this.sz = this.shz * w; this.sy = this.shy * w; }
    else { const k = Math.exp(-dt / (this.fly ? C.airBack : C.back)); this.sx *= k; this.sz *= k; this.sy *= k; }
    if (!this.surf || !this.rig) { this._move(); return; }
    const w = (s < ev ? smoothstep(ev - this.tin, ev, s) : 1 - smoothstep(ev + 0.5, ev + 0.5 + this.tout, s)) * this.mw;
    // 디딤발의 자리: 공의 옆, 클립이 디딘 만큼 떨어진 곳
    let pw = 0;
    if (this.pOn) {
      const land = ev <= 1.5 ? ev : ev - (ev > 4 ? 1.5 : 0.5);
      pw = s < land ? smooth(s / land) : 1 - smoothstep(ev + C.plantHold, ev + C.plantHold + C.plantOut, s);
      if (s <= ev + 1e-6 && !this.pin) {
        const sn = Math.sin(this.yawC), cs = Math.cos(this.yawC), ax = (this.L.px - this.L.bx) * sc, az = (this.L.pz - this.L.bz) * sc;
        // 공이 멀어 몸이 다 못 가면 디딤발은 몸 아래에 남고 차는 다리만 뻗는다 (두 발이 함께 앞으로 미끄러지지 않게)
        const far = hyp2(this.rx, this.rz), back = far > C.lunge ? 1 - C.lunge / far : 0;
        this.px = this.cx + cs * ax + sn * az - this.rx * back; this.pz = this.cz - sn * ax + cs * az - this.rz * back;
        this.qp.setFromAxisAngle(UP, this.yawC).multiply(this.L.q);
      }
    }
    this.pw = pw;
    if (pw <= 0.001) this.drop *= Math.exp(-dt / 0.04);      // 디딤이 끝나면 낮춘 골반을 되돌린다
    this._move();
    root.updateMatrixWorld(true);
    this.gy = root.position.y - this.sy + this.drop;
    if (pw > 0.001 || (this.pOn && s > ev)) this._plant(pw, sc);
    if (w > 0.001) {
      if (this.got ? s <= this.sh + 1e-3 : s < ev + 0.999) {      // 맞은 틱과 멈춤 동안만 붙든다. 시계가 다시 가면 (느린 장면이라도) 다리도 곧바로 공과 함께 나간다
        // 옆 · 뒤로 보내는 땅볼: 마지막 두 틱의 발은 공이 갈 줄 위를 따라 들어온다 (몸 앞으로만 지나가며 스치지 않게)
        const side = ev >= 3 && this.ground && (this.dx || this.dz) ? smoothstep(0.3, 0.75, Math.abs(wrap(Math.atan2(this.dx, this.dz) - this.yawC))) : 0;
        const e = Math.max(smoothstep(ev - 1, ev, s), 0.9 * side * smoothstep(ev - 2.2, ev - 0.9, s)), b = side * CONTACT.path * Math.max(0, ev - s);
        this.gap = this._aim(this.surf, this.right, this.cx + this.ox - this.dx * b, this.cy + this.oy, this.cz + this.oz - this.dz * b, w, this.dx, this.dz, e); this.kick = 1;
        if ((this.fall || (this.fly && this.surf !== 'forehead')) && s >= ev - 0.01) { this.vx += this.ox; this.vy += this.oy; this.vz += this.oz; }
      }
      else if (this.kick) this._trail(w);
    }
    if (s >= ev + 0.999) this._ankle(this.mo.feet[this.right ? 1 : 0]);
    this._floor(true, sc); this._floor(false, sc);
  }

  /** 슬라이딩: 미끄러지는 동안 보이는 몸과 앞발이 가까운 공으로 간다. 건드린 순간은 그 자리에 붙들고, 모자란 만큼은 그려지는 공이 발바닥으로 온다 (_holdBall) */
  slide() {
    this.held = false; if (this.on || !this.rig || (!this.slR && !this.slX && !this.slZ)) return;
    const C = CONTACT, n = this.dt * 60, root = this.mo.actor.root, sc = root.scale.y || 1, right = this.slR > 0, S = this.slR ? this.skin[right ? 'soleR' : 'soleL'] : null, B = S && this.rig.bones[S.bone];
    let x = 0, y = 0, z = 0, w = 0, gx = 0, gz = 0;
    if (B) {
      const a = this.p.act, got = !!a && a.got && a.got !== 'none', H = this.h, own = got && this.hN >= this.slT; if (got) this.slQ += n * (this.p.ts ?? 1);      // 멈춘 동안은 공 곁에서 물러나지 않는다
      x = own ? H[0] : this.ball.x; y = own ? H[1] : this.ball.y; z = own ? H[2] : this.ball.z;
      root.updateMatrixWorld(true); this._surf(S, B, sc); gx = x - _s.x - _n.x * R_BALL; gz = z - _s.z - _n.z * R_BALL;
      const d = hyp2(gx, gz), front = gx * Math.sin(this.mo.yawV) + gz * Math.cos(this.mo.yawV) > -0.3;
      w = got ? 1 - smooth((this.slQ - 1) / 7) : front && y < 0.6 ? smoothstep(1.5, 0.45, d) : 0;
      const m = w * Math.min(1, C.slide / (d || 1)); gx *= m; gz *= m; this.held = own && this.slQ < 1.5; this.pull = C.slide;
    }
    const k = B && w > 0 ? 1 : Math.exp(-this.dt / C.airBack), ex = (k < 1 ? this.slX * k : gx) - this.slX, ez = (k < 1 ? this.slZ * k : gz) - this.slZ, e = hyp2(ex, ez), q = e > C.slideTick * n ? (C.slideTick * n) / e : 1;
    this.slX += ex * q; this.slZ += ez * q; if (hyp2(this.slX, this.slZ) < 3e-3 && w <= 0) this.slX = this.slZ = 0;
    root.position.x += this.slX; root.position.z += this.slZ; root.updateMatrixWorld(true);
    if (w > 0.02) {
      this.sy = 0; const o = this.drop; this.drop = 0; this._surf(S, B, sc);
      const far = Math.sqrt((x - _s.x - _n.x * R_BALL) ** 2 + (y - _s.y - _n.y * R_BALL) ** 2 + (z - _s.z - _n.z * R_BALL) ** 2);
      this._aim('sole', right, x, y, z, this.held ? 1 : w * smoothstep(0.5, 0.12, far), 0, 0, 1); this.drop = o;
    }
  }

  /** 발이 땅에 묻히지 않게: 가장 낮은 점이 땅보다 아래면 발목을 그만큼 든다 */
  _floor(right, sc) {
    const f = this.mo.feet[right ? 1 : 0], B = this.rig.bones[right ? 'footR' : 'footL']; if (!f.up || !f.kn || !f.ft || !B) return;
    const gy = this.gy - this.hy + 0.002, r = right ? 'R' : 'L', K = this.skin; _t.setFromMatrixPosition(f.ft.matrixWorld);
    if (_t.y - gy > (Math.max(K['tip' + r], -K['back' + r]) + Math.abs(K['low' + r])) * sc) return;      // 발이 이만큼 높으면 어느 쪽으로 돌아도 안 묻힌다
    wq(f.ft, _qw); _qf.copy(_qw).multiply(_qd.copy(B.W).invert());
    let d = gy - (_t.y + this._low(right, _qf, sc));
    if (f.toe) d = Math.max(d, -this.mo._sole(right ? 1 : 0, f.ft.matrixWorld.elements, f.toe.matrixWorld.elements, gy));      // 발끝 뼈가 따로 굽은 만큼까지
    if (d < 0.006) return;
    _t.y += d; this._leg(f, _t, _qw);
  }

  _move() { const P = this.mo.actor.root.position; P.x += this.sx; P.z += this.sz; P.y += this.sy - this.drop; }

  /** 디딤발을 제자리에: 다리가 모자라면 골반을 낮춘다 */
  _plant(w, sc) {
    const f = this.mo.feet[this.right ? 0 : 1], B = this.rig.bones[this.right ? 'footL' : 'footR'], root = this.mo.actor.root;
    if (!f.up || !f.kn || !f.ft || !B) return;
    _a.setFromMatrixPosition(f.up.matrixWorld); _b.setFromMatrixPosition(f.kn.matrixWorld); _c.setFromMatrixPosition(f.ft.matrixWorld);
    const y = this.gy - this.skin[this.right ? 'lowL' : 'lowR'] * sc, len = _a.distanceTo(_b) + _b.distanceTo(_c), far = len * 0.97;
    // 몸이 발보다 앞서 가면(달리며 찬 뒤) 뒤꿈치부터 뗀다: 발이 뒤에 남아 다리가 꺾이지 않게
    if (this.s > this.ev) w *= 1 - smooth((this.s - this.ev) / 2) * smoothstep(0.2, 0.38, hyp2(_a.x - this.px, _a.z - this.pz) / len);      // 멈춤이 풀리는 틱에 툭 놓지 않는다
    if (w < 0.001) { this.drop *= Math.exp(-this.dt / 0.04); wq(f.ft, _qw); _t.copy(_c); this._leg(f, _t, _qw); return; }      // 놓은 다리도 엉덩관절의 끝(hipBack)은 지킨다
    const lift = Math.sin(PI * w) * (this.s < this.ev ? 0.1 : 0.06) * sc;      // 옮겨 가는 동안은 들어서 간다
    _t.set(_c.x + (this.px - _c.x) * w, _c.y + (y - _c.y) * w + lift, _c.z + (this.pz - _c.z) * w);
    const h = hyp2(_a.x - _t.x, _a.z - _t.z), dy = _a.y - _t.y, r2 = far * far - h * h, need = r2 > 0 ? clamp(dy - Math.sqrt(r2), 0, CONTACT.drop * sc) : CONTACT.drop * sc;
    const nd = this.dt > 0 ? this.drop + (need * w - this.drop) * (1 - Math.exp(-this.dt / 0.025)) : this.drop;
    if (Math.abs(nd - this.drop) > 1e-5) { root.position.y -= nd - this.drop; this.drop = nd; root.updateMatrixWorld(true); }
    // 발은 바닥에 평평하게, 발끝은 디딘 쪽으로
    wq(f.ft, _qw);
    _qf.copy(this.qp).multiply(B.W); _qw.slerp(_qf, w);
    this._leg(f, _t, _qw);
  }

  /** 닿은 뒤: 그 순간의 어긋남만 줄여 가며 남긴다 */
  _trail(w) {
    const S = this.skin[this.surf + (this.right ? 'R' : 'L')];
    if (!S.bone.startsWith('foot')) { if (S.bone !== 'upleg' + (this.right ? 'R' : 'L')) this._trunk(S, null, w); return; }
    const f = this.mo.feet[this.right ? 1 : 0]; if (!f.ft) return;
    _t.setFromMatrixPosition(f.ft.matrixWorld); _t.x += this.kx * w; _t.y += this.ky * w; _t.z += this.kz * w;
    wq(f.ft, _qw);
    this._leg(f, _t, _qw);
  }

  /**
   * 공의 가운데 (x, y, z)에 면을 무게 w 로 댄다. (dx, dz) = 공이 갈 쪽(모르면 0, 0) → 남은 틈 m.
   * 발은 두 뼈 IK, 이마 · 가슴은 허리에서 머리까지 조금씩
   */
  reach(surf, right, x, y, z, w, dx, dz) { return this._aim(surf, right, x, y, z, w, dx, dz, 1); }
  /** e = 공 자리 그대로 맞추는 몫. 0 이면 클립의 휘두르기에 남은 어긋남(rx · ry · rz)만 더한다 — 발이 미리 공에 가 붙어 뒤로 뺀 다리가 사라지지 않게 */
  _aim(surf, right, x, y, z, w, dx, dz, e) {
    const S = this.skin && this.skin[surf + (right ? 'R' : 'L')], B = S && this.rig.bones[S.bone]; if (!B) return 9;
    if (!S.bone.startsWith('foot')) {
      if (e < 1) { this._surf(S, B, this.mo.actor.root.scale.y || 1); _d.set(x, y, z).sub(_s).addScaledVector(_n, -R_BALL).multiplyScalar(e); _d.x += this.rx * (1 - e) + _s.x + _n.x * R_BALL; _d.y += this.ry * (1 - e) + _s.y + _n.y * R_BALL; _d.z += this.rz * (1 - e) + _s.z + _n.z * R_BALL; }
      else _d.set(x, y, z);
      const g = this._trunk(S, _d, w);
      if (e >= 1 && surf === 'forehead') { this.vx = _s.x + _n.x * R_BALL - this.cx; this.vy = _s.y + _n.y * R_BALL - this.cy; this.vz = _s.z + _n.z * R_BALL - this.cz; }      // 공은 이마의 겉면까지 온다 (_holdBall)
      return g;
    }
    const f = this.mo.feet[right ? 1 : 0], sc = this.mo.actor.root.scale.y || 1; if (!f.up || !f.kn || !f.ft) return 9;
    const r = R_BALL - CONTACT.press;
    wq(f.ft, _qw); _t.setFromMatrixPosition(f.ft.matrixWorld);
    const ax = _t.x, ay = _t.y, az = _t.z;
    _qd.copy(B.W).invert(); _qf.copy(_qw).multiply(_qd);                          // 쉬는 자세에서 돈 각 (세계)
    // 면이 공 가는 쪽을 보게 조금 돌린다 (수평으로만)
    if (dx || dz) {
      _n.copy(S.n).applyQuaternion(_qf); const h = hyp2(_n.x, _n.z);
      if (h > 0.35) { const g = clamp(wrap(Math.atan2(dx, dz) - Math.atan2(_n.x, _n.z)), -CONTACT.yawFix, CONTACT.yawFix) * w * smoothstep(0.35, 0.7, h); _q.setFromAxisAngle(UP, g); _qf.premultiply(_q); _qw.premultiply(_q); }
    }
    _n.copy(S.n).applyQuaternion(_qf); _s.copy(S.p).multiplyScalar(sc).applyQuaternion(_qf);
    _u.set(x - _n.x * r - _s.x, y - _n.y * r - _s.y, z - _n.z * r - _s.z);        // 발목이 가야 할 자리
    // 발끝 · 발바닥 · 뒤꿈치가 땅에 묻히지 않게
    { const lo = this._low(right, _qf, sc), g = this.mo.actor.root.position.y - this.sy + this.drop - this.hy + 0.004; if (_u.y + lo < g) _u.y = g - lo; }
    const o = (1 - e) * w; w *= e;
    _t.set(ax + (_u.x - ax) * w + this.rx * o, ay + (_u.y - ay) * w + this.ry * o, az + (_u.z - az) * w + this.rz * o);
    let nx = _n.x * r, ny = _n.y * r, nz = _n.z * r;                               // _leg 가 _n 을 쓴다
    this._leg(f, _t, _qw);
    if (this._ankle(f)) {                                                          // 발목이 사람의 끝에 걸렸다: 덜 꺾은 발의 면을 다시 공에 댄다
      wq(f.ft, _qw); _qf.copy(_qw).multiply(_qd.copy(B.W).invert()); _n.copy(S.n).applyQuaternion(_qf); _s.copy(S.p).multiplyScalar(sc).applyQuaternion(_qf); nx = _n.x * r; ny = _n.y * r; nz = _n.z * r;
      _t.set(ax + (x - nx - _s.x - ax) * w + this.rx * o, ay + (y - ny - _s.y - ay) * w + this.ry * o, az + (z - nz - _s.z - az) * w + this.rz * o);
      this._leg(f, _t, _qw); this._ankle(f);
    }
    _c.setFromMatrixPosition(f.ft.matrixWorld); this.kx = _c.x - ax; this.ky = _c.y - ay; this.kz = _c.z - az;
    _s.add(_c); if (e >= 1) { this.vx = _s.x + nx - x; this.vy = _s.y + ny - y; this.vz = _s.z + nz - z; }
    return Math.sqrt((_s.x - x) ** 2 + (_s.y - y) ** 2 + (_s.z - z) ** 2) - R_BALL;
  }

  /** 이렇게 돈 발에서 발목보다 가장 낮은 점까지 (m, 음수) */
  _low(right, qd, sc) {
    const K = this.skin, s = right ? 'R' : 'L', F = this.rig.bones['foot' + s], T = this.rig.bones['toe' + s], low = K['low' + s] * sc; let m = 9;
    let fx = 0, fz = 1; if (T) { fx = T.pos.x - F.pos.x; fz = T.pos.z - F.pos.z; const l = hyp2(fx, fz) || 1; fx /= l; fz /= l; }
    for (let i = 0; i < 3; i++) { const u = (i === 0 ? K['tip' + s] * 0.92 : i === 1 ? K['back' + s] * 0.8 : K['tip' + s] * 0.55) * sc; _a.set(fx * u, i === 0 ? low * 0.94 : low, fz * u).applyQuaternion(qd); if (_a.y < m) m = _a.y; }
    return m;
  }

  /** 넓적다리는 골반 뒤로 hipBack 까지만 (뒤로 뺀 다리 · 몸이 앞서 간 디딤발) */
  _hip(f, g) {
    const up = f.up, H = this.rig.bones.hips, U = this.rig.bones[f.right ? 'uplegR' : 'uplegL'], N = this.rig.bones[f.right ? 'legR' : 'legL']; if (!H || !U || !N) return;
    wq(H.bone, _qa).multiply(_qk.copy(H.W).invert());
    _d.setFromMatrixPosition(f.kn.matrixWorld).sub(_a.setFromMatrixPosition(up.matrixWorld)).applyQuaternion(_qk.copy(_qa).invert());
    const over = CONTACT.hipBack - (Math.atan2(_d.z, -_d.y) - Math.atan2(N.pos.z - U.pos.z, U.pos.y - N.pos.y));
    if (over > 0.01 && over < 1.2) { _q.setFromAxisAngle(_d.set(1, 0, 0).applyQuaternion(_qa), -over * g); turn(up, _q); up.updateMatrixWorld(true); }
  }

  /** 킥에서 걸음으로 넘어가는 동안 섞인 자세의 무릎이 거꾸로 꺾이거나 넓적다리가 너무 뒤로 가지 않게 (g = 세기) */
  _human(f, g) {
    const up = f.up, kn = f.kn, ft = f.ft; if (!up || !kn || !ft) return;
    this._hip(f, g);
    _a.setFromMatrixPosition(up.matrixWorld); _b.setFromMatrixPosition(kn.matrixWorld); _c.setFromMatrixPosition(ft.matrixWorld);
    _n.subVectors(_b, _a).normalize(); _u2.subVectors(_c, _b).normalize();
    const dot = _n.dot(_u2); if (dot < 0.9) return;                                                 // 26° 넘게 굽은 무릎은 볼 것 없다
    _d.set(1, 0, 0).applyQuaternion(_qk.copy(f.right ? this.rig.bones.uplegR.W : this.rig.bones.uplegL.W).invert()).applyQuaternion(wq(up, _qa));
    const cur = Math.atan2(_n.cross(_u2).dot(_d), dot); if (cur > 0.035) return;
    _q.setFromAxisAngle(_d, (0.035 - cur) * g); turn(kn, _q); kn.updateMatrixWorld(true);
  }

  /** 발목이 사람의 한계를 넘지 않게: 공에 맞춘 발의 각을 붙든 채 정강이만 따라가면 60° 넘게 꺾였다. 넘어서 고쳤으면 true */
  _ankle(f) {
    const K = this.rig.bones, S = f.right ? K.legR : K.legL, F = f.right ? K.footR : K.footL; if (!f.kn || !f.ft || !S || !F) return false;
    wq(f.kn, _qa); wq(f.ft, _qw); _qf.copy(_qw).multiply(_qd.copy(F.W).invert());
    _q.copy(_qa).multiply(_qk.copy(S.W).invert()).invert().multiply(_qf);                          // 정강이에서 본 발의 돈 각 (몸의 축)
    const a = wrap(2 * Math.atan2(_q.x, _q.w)), over = a > CONTACT.ankle ? a - CONTACT.ankle : a < -CONTACT.ankle ? a + CONTACT.ankle : 0; if (!over) return false;
    _qw.copy(_qf).multiply(_q2.setFromAxisAngle(SIDE, -over)).multiply(F.W);
    f.ft.quaternion.copy(_qa.invert().multiply(_qw)); f.ft.updateMatrixWorld(true); return true;
  }
  /** 두 뼈 IK: 발목을 T 로, 발의 세계 회전은 qw 로. 무릎은 굽던 쪽 그대로, 발목은 사람의 한계 안으로 */
  _leg(f, T, qw) {
    const up = f.up, kn = f.kn, ft = f.ft;
    _a.setFromMatrixPosition(up.matrixWorld); _b.setFromMatrixPosition(kn.matrixWorld); _c.setFromMatrixPosition(ft.matrixWorld);
    const l1 = _a.distanceTo(_b), l2 = _b.distanceTo(_c); if (l1 < 1e-4 || l2 < 1e-4) return;
    const L = l1 + l2; let d = _a.distanceTo(T); const far = CONTACT.stretch * L, r = 0.02 * L;
    if (d > far - r) d = far - r * Math.exp((far - r - d) / r);                  // 다 펴질 즈음에는 부드럽게 멈춘다
    d = Math.max(d, 0.3 * L);
    // 무릎의 축 = 넓적다리의 왼쪽(쉬는 자세의 x). 부호가 있는 각이라 덜 펴지든 더 펴지든 언제나 앞으로만 굽는다
    wq(up, _qa); _d.set(1, 0, 0).applyQuaternion(_qk.copy(f.right ? this.rig.bones.uplegR.W : this.rig.bones.uplegL.W).invert()).applyQuaternion(_qa);
    _n.subVectors(_b, _a).normalize(); _u2.subVectors(_c, _b).normalize();
    const want = PI - Math.acos(clamp((l1 * l1 + l2 * l2 - d * d) / (2 * l1 * l2), -1, 1)), dot = _n.dot(_u2), cur = Math.atan2(_n.cross(_u2).dot(_d), dot);
    if (Math.abs(cur - want) > 1e-4) { _q.setFromAxisAngle(_d, want - cur); turn(kn, _q); kn.updateMatrixWorld(true); _c.setFromMatrixPosition(ft.matrixWorld); }
    _d.subVectors(_c, _a).normalize(); _n.subVectors(T, _a).normalize();
    _q.setFromUnitVectors(_d, _n); turn(up, _q); up.updateMatrixWorld(true);
    this._hip(f, 1);
    wq(kn, _qa); ft.quaternion.copy(_qa.invert().multiply(qw));
    ft.updateMatrixWorld(true);
  }

  /** 이마 · 가슴: C(공의 가운데)에 대고 허리 → 머리를 조금씩 돌린다. C 가 없으면 아무것도 (클립이 푼다) */
  _trunk(S, C, w) {
    if (!C) return 9;
    const sc = this.mo.actor.root.scale.y || 1, B = this.rig.bones[S.bone], r = R_BALL - CONTACT.press, cx = C.x, cy = C.y, cz = C.z;
    let gap = 9;
    for (let it = 0; it < 3; it++) {
      for (let i = 1; i < TRUNK.length; i++) {
        const k = TRUNK[i], J = this.rig.bones[k]; if (!J) continue;
        this._surf(S, B, sc);                                                       // _s 면의 자리, _n 법선
        _u.set(cx - _n.x * r, cy - _n.y * r, cz - _n.z * r);
        _a.setFromMatrixPosition(J.bone.matrixWorld); _s.sub(_a); _u.sub(_a);
        if (_s.lengthSq() > 1e-6 && _u.lengthSq() > 1e-6) {
          _q.setFromUnitVectors(_s.normalize(), _u.normalize());
          const ang = 2 * Math.acos(clamp(Math.abs(_q.w), 0, 1)), lim = (BEND[k] * D2R * w) / 3;
          if (ang > 1e-4) { _q2.identity().slerp(_q, Math.min(1, lim / ang) * Math.min(1, 0.4 + 0.15 * i)); _q.copy(_q2); turn(J.bone, _q); J.bone.updateMatrixWorld(true); }
        }
        if (k === S.bone) break;
      }
    }
    this._surf(S, B, sc); gap = Math.sqrt((_s.x - cx) ** 2 + (_s.y - cy) ** 2 + (_s.z - cz) ** 2) - R_BALL;
    return gap;
  }
  /** 오른손 바닥에 얹힌 공의 가운데 → o (던지는 골키퍼. chars.js 의 _syncBall) */
  palm(o) {
    const B = this.rig && this.rig.bones.handR; if (!B) return false;
    const sc = this.mo.actor.root.scale.y || 1; wq(B.bone, _qf); _qd.copy(B.W).invert(); _qf.multiply(_qd);
    o.set(0.01, -0.146, 0.03).multiplyScalar(sc).applyQuaternion(_qf); _b.setFromMatrixPosition(B.bone.matrixWorld); o.add(_b); return true;
  }
  _surf(S, B, sc) {
    wq(B.bone, _qf); _qd.copy(B.W).invert(); _qf.multiply(_qd);
    _n.copy(S.n).applyQuaternion(_qf); _s.copy(S.p).multiplyScalar(sc).applyQuaternion(_qf); _b.setFromMatrixPosition(B.bone.matrixWorld); _s.add(_b);
  }
}

/** 세계 회전 qw 를 뼈에 (부모 세계 회전 기준으로 바꿔 앞에 곱한다) */
/** 막 셈한 세계 행렬에서 방향만 (부른 쪽이 이미 다시 셈했으니 부모 줄을 또 걷지 않는다) */
function wq(o, q) { o.matrixWorld.decompose(_wp, q, _ws); return q; }

function turn(bone, qw) {
  wq(bone.parent, _qa);
  _q2.copy(_qa).invert().multiply(qw).multiply(_qa);
  bone.quaternion.premultiply(_q2);
}
