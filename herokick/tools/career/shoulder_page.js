// tools/career/shoulder_page.js — shoulder_check.mjs 가 게임 화면 안에 심는 쪽: 진짜 선수(actor)의 뼈와 겉면을 게임이 움직인 그대로 읽는다. 담당 tools.
// 도우미 뼈나 run-time 에 고치는 모양(src/gfx/chars/shoulder.js)이 있어도 여기서 흉내 내지 않는다: 게임이 마지막에 적은 뼈 행렬 · 셰이프 값으로 점을 옮길 뿐이다.

export async function shoulderPage() {
  const Z = await import('/tools/career/shoulder_shape.mjs'), DEG = Math.PI / 180, SP = (window.__SP = { Z });
  const v3 = (p) => (Array.isArray(p) ? p : [p.x, p.y, p.z]), q4 = (q) => (Array.isArray(q) ? q : [q.x, q.y, q.z, q.w]);
  const qmul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]], qc = (a) => [-a[0], -a[1], -a[2], a[3]];
  const qv = (q, v) => { const t = Z.cross(q, v), u = [2 * t[0], 2 * t[1], 2 * t[2]], w = Z.cross(q, u); return [v[0] + q[3] * u[0] + w[0], v[1] + q[3] * u[1] + w[1], v[2] + q[3] * u[2] + w[2]]; };
  const qn = (q) => { const l = Math.sqrt(q[0] * q[0] + q[1] * q[1] + q[2] * q[2] + q[3] * q[3]) || 1; return q.map((x) => x / l); }, axis = (v, a) => { const u = Z.un(v), s = Math.sin(a / 2); return [u[0] * s, u[1] * s, u[2] * s, Math.cos(a / 2)]; }, arc = (a, b) => { const c = Z.cross(a, b), d = Z.dot(a, b); return d < -0.9999 ? [0, 0, 1, 0] : qn([c[0], c[1], c[2], 1 + d]); };
  const KEYS = ['hips', 'spine2', 'neck', 'head', 'shoulderL', 'armL', 'forearmL', 'handL', 'shoulderR', 'armR', 'forearmR', 'handR'];
  const Q = {}, worldQ = (b) => { if (!Q.t) { Q.p = b.position.clone(); Q.t = b.quaternion.clone(); Q.s = b.scale.clone(); } b.matrixWorld.decompose(Q.p, Q.t, Q.s); return [Q.t.x, Q.t.y, Q.t.z, Q.t.w]; };
  const posOf = (b) => { const e = b.matrixWorld.elements; return [e[12], e[13], e[14]]; };
  SP.rest = (a) => { const r = {}; for (const k of KEYS) r[k] = v3(a.rig.bones[k].pos); return r; };
  /** 지금의 자세 한 줄 (shoulder_motion.mjs 의 f) */
  SP.frame = (a, fresh = true) => { if (fresh) a.root.updateMatrixWorld(true); const B = a.rig.bones, p = {}, turn = (k) => qn(qmul(worldQ(B[k].bone), qc(q4(B[k].W)))).map((v) => +v.toFixed(5)); for (const k of KEYS) p[k] = posOf(B[k].bone).map((v) => +v.toFixed(5)); return { p, chest: turn('spine2'), head: turn('head') }; };
  /** 가슴에서 본 어깨뼈 · 위팔 · 아래팔이 쉬는 자세에서 돈 양 (다른 몸에 같은 자세를 입힐 때) */
  SP.turns = (a) => { const B = a.rig.bones, w = (k) => qn(qmul(worldQ(B[k].bone), qc(q4(B[k].W)))), ci = qc(w('spine2')), o = {}; for (const k of ['shoulder', 'arm', 'forearm']) for (const s of ['L', 'R']) o[k + s] = qmul(ci, w(k + s)).map((v) => +v.toFixed(4)); return o; };
  SP.scale = (a) => a.root.scale.y || 1;

  // ───────────────────────── 겉면 ─────────────────────────
  const bodies = new WeakMap(), TAG = { shirt: 1, arms: 2, gk_sleeves: 2 };
  SP.body = (a) => {
    const k = a.skinned, g = k.geometry; let B = bodies.get(k); if (B && B.g === g) return B;
    const P = g.attributes.position, SI = g.attributes.skinIndex, SW = g.attributes.skinWeight, n = P.count, tagOf = g.userData.parts ? new Uint8Array(n) : null;
    if (tagOf) { let o = 0; for (const [nm, c] of g.userData.parts) { if (TAG[nm]) tagOf.fill(TAG[nm], o, o + c); o += c; } }
    const at = g.index.array, idx = [], tag = []; for (let i = 0; i < at.length; i += 3) { if (tagOf && !tagOf[at[i]]) continue; idx.push(at[i], at[i + 1], at[i + 2]); if (tagOf) tag.push(tagOf[at[i]]); }
    const rest = new Float32Array(n * 3), W = new Float32Array(n * 4), I = new Uint16Array(n * 4), m = k.bindMatrix.elements;
    for (let i = 0; i < n; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i); for (let c = 0; c < 3; c++) rest[i * 3 + c] = m[c] * x + m[c + 4] * y + m[c + 8] * z + m[c + 12]; let s = 0; for (let j = 0; j < 4; j++) { I[i * 4 + j] = SI.getComponent(i, j); s += W[i * 4 + j] = SW.getComponent(i, j); } for (let j = 0; j < 4; j++) W[i * 4 + j] /= s || 1; }
    B = { g, idx: Uint32Array.from(idx), n, pos: new Float32Array(n * 3), used: [...new Set(idx)] };
    B.T = Z.topo({ idx: B.idx, tag: tagOf ? Uint8Array.from(tag) : null, rest, W, I, names: k.skeleton.bones.map((b) => b.name) }); const J = SP.rest(a); B.J = J; B.rule = { L: Z.ruler(B.T, J, 'L'), R: Z.ruler(B.T, J, 'R') };
    bodies.set(k, B); return B;
  };
  /** 겉면을 게임의 뼈로 옮겨 가슴의 자리에서 본다 → { pos, J, up } */
  SP.skin = (a) => {
    a.root.updateMatrixWorld(true); const B = SP.body(a), k = a.skinned, f = SP.frame(a, false), ci = qc(f.chest), sc = SP.scale(a), o = f.p.spine2, r0 = B.J.spine2, v = (Q.v = Q.v || a.root.position.clone());
    const home = (p) => { const q = qv(ci, Z.sub(p, o)); return [q[0] / sc + r0[0], q[1] / sc + r0[1], q[2] / sc + r0[2]]; };
    for (const i of B.used) { k.getVertexPosition(i, v); v.applyMatrix4(k.matrixWorld); const q = home([v.x, v.y, v.z]); B.pos[i * 3] = q[0]; B.pos[i * 3 + 1] = q[1]; B.pos[i * 3 + 2] = q[2]; }
    const J = {}; for (const n of KEYS) J[n] = home(f.p[n]); return { B, pos: B.pos, J, f };
  };
  SP.shape = (a, sides = 'LR') => { const s = SP.skin(a), out = {}; for (const c of sides) out[c] = Z.measure(s.B.T, s.pos, s.J, s.B.rule[c], c); return out; };

  // ───────────────────────── 시험 자세를 게임의 길로 ─────────────────────────
  /** 클립을 섞은 바로 뒤에 어깨뼈 · 위팔 · 아래팔만 바꿔 넣는다: 그 뒤의 게임 일(도우미 뼈 · 고치는 모양)은 그대로 흐른다. pose = { lift, way, clav: [올림, 앞으로], bend } | null */
  SP.hold = (a, pose) => {
    const mix = a.animator.mo.mix; if (!mix.__raw) { mix.__raw = mix.update; mix.update = function (...x) { const r = mix.__raw.apply(this, x); if (a.__hold) put(a, a.__hold); return r; }; }
    a.__hold = pose;
  };
  function put(a, o) {
    a.root.updateMatrixWorld(true); const B = a.rig.bones, R = SP.rest(a), h = Z.DIRS[o.way], l = o.lift * DEG, chest = qn(qmul(worldQ(B.spine2.bone), qc(q4(B.spine2.W))));
    const setW = (k, D) => { const b = B[k].bone; if (b.parent) b.parent.updateMatrixWorld(true); const P = worldQ(b.parent), q = qn(qmul(qc(P), qmul(qmul(chest, D), q4(B[k].W)))); b.quaternion.set(...q); b.updateMatrixWorld(true); };
    for (const s of ['L', 'R']) {
      const m = s === 'L' ? 1 : -1, aim = Z.un([m * h[0] * Math.sin(l), -Math.cos(l), h[2] * Math.sin(l)]), from = Z.un(Z.sub(R['forearm' + s], R['arm' + s])), f = Z.un(Z.sub(R['hand' + s], R['forearm' + s])), W = arc(from, aim);
      setW('shoulder' + s, qmul(axis([0, 1, 0], -m * o.clav[1] * DEG), axis([0, 0, 1], m * o.clav[0] * DEG))); setW('arm' + s, W);
      const n = Z.cross(from, f), ax = Z.len(n) > 0.05 ? n : [0, 0, 1], now = Math.acos(Math.max(-1, Math.min(1, Z.dot(from, f)))); setW('forearm' + s, qmul(W, axis(ax, (o.bend ?? 12) * DEG - now)));
    }
  }
}
