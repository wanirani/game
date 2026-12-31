// 풍운축구 animlib — 걸음의 바탕: 녹화에서 자른 한 걸음(한 바퀴)을 다른 빠르기의 걸음으로 바꾼다 → takes/gb_*.json (author.mjs 의 base.take 로 쓴다)
//   node tools/animlib/gaitbase.mjs [이름 …]
// 하는 일: ① 골반에서 본 발볼의 길을 뽑는다 ② 디딤을 곧은 길로 바꾼다: st = { td, to, a, b } — td 초에 골반 앞 a m 에 디뎌 to 초에 뒤 b m 에서 뗀다.
//   그래서 디딘 발의 빠르기가 고르고(미끄러지지 않는다), 걸음의 빠르기 = (a − b) / (to − td). 앞(pre) · 뒤(post) 초는 녹화의 길과 매끈하게 잇는다
//   ③ 발의 세계 회전은 녹화 그대로 두고 두 뼈 IK 로 다리를 다시 푼다 (무릎은 한쪽으로만). k = 떠 있는 발의 앞뒤 폭, lift = 더 높이, narrow = 두 발의 옆 간격
import { pathToFileURL } from 'node:url';
import * as A from './anat.mjs';
import * as M from './mocap.mjs';
import { compose, WF } from './author.mjs';

const { V, qm, qc, qn, qv, qx } = A;
const fromTo = (a, b) => { const c = V.cross(a, b), d = V.dot(a, b); return qn([c[0], c[1], c[2], 1 + d]); };
/** 다리 s 의 발목을 P(세계 m)로. 발의 세계 회전 Xf 를 지킨다 */
export function legTo(B, S, s, P, Xf) {
  const { X, p } = B.fk(S.J, S.root), h = p['upleg' + s], k0 = p['leg' + s], a0 = p['foot' + s], l1 = V.len(V.sub(k0, h)), l2 = V.len(V.sub(a0, k0));
  const d = Math.min(0.992 * (l1 + l2), Math.max(0.2, V.len(V.sub(P, h)))), ang = (x) => Math.acos(Math.max(-1, Math.min(1, (l1 * l1 + l2 * l2 - x * x) / (2 * l1 * l2)))), del = ((ang(V.len(V.sub(a0, h))) - ang(d)) * 180) / Math.PI;
  const J = { ...S.J }; J['leg' + s] = qn(qm(J['leg' + s], qx(del))); let f = B.fk(J, S.root);
  if (Math.abs(V.len(V.sub(f.p['foot' + s], h)) - d) > 0.004) { J['leg' + s] = qn(qm(S.J['leg' + s], qx(-del))); f = B.fk(J, S.root); }
  const q = fromTo(V.norm(V.sub(f.p['foot' + s], h)), V.norm(V.sub(P, h))), Xu = qn(qm(q, f.X['upleg' + s]));
  J['upleg' + s] = qn(qm(qc(X.hips), Xu)); J['foot' + s] = qn(qm(qc(qm(Xu, J['leg' + s])), Xf)); return { J, root: S.root };
}
const herm = (p0, v0, p1, v1, T, u) => { const u2 = u * u, u3 = u2 * u; return (2 * u3 - 3 * u2 + 1) * p0 + (u3 - 2 * u2 + u) * T * v0 + (-2 * u3 + 3 * u2) * p1 + (u3 - u2) * T * v1; };
/** 옆걸음: 녹화가 느려서(0.7 m/s) 발의 길을 손으로 짓는다. 가는 쪽 발이 벌려 딛고, 다른 발이 몸 밑으로 모인다. 몸은 준비 자세(pose)로 낮게 */
export function sideBase({ name, pose, T, v, lead, trail, hop = 0.02, up = 0.09, roll = 3 }) {
  const B = M.refBody(), hy = B.hipY, N = Math.round(T * WF), out = [], c0 = compose({ n: name, g: 'x', kind: 'loco', base: { pose, dur: 0.2 }, dense: false }).S[0], f0 = B.fk(c0.J, c0.root), lowest = Math.min(V.add(f0.p.footL, qv(f0.X.footL, M.SOLE.ball('L')))[1], V.add(f0.p.footR, qv(f0.X.footR, M.SOLE.ball('R')))[1]);
  for (let i = 0; i < N; i++) {
    const t = i / WF, w = 2 * Math.PI * (t / T), low = 0.5 - 0.5 * Math.cos(w * 2 - 0.6); let s = { J: { ...c0.J, hips: qn(qm(A.qz(-roll * Math.sin(w)), c0.J.hips)) }, root: [0, c0.root[1] - lowest / hy + (hop * (low - 0.5)) / hy, 0] }; const F = B.fk(s.J, s.root);
    for (const [sd, st] of [['L', lead], ['R', trail]]) {
      const [t0, t1, x0, z] = st, D = t1 - t0, u = (((t - t0) % T) + T) % T, x1 = x0 - v * D; let x, y = 0.006, tilt = 0;
      if (u <= D) x = x0 - v * u; else { const q = (u - D) / (T - D); x = herm(x1, -v * 0.6, x0, -v * 0.5, T - D, q); y += up * Math.sin(Math.PI * q) ** 1.2; tilt = 14 * Math.sin(Math.PI * q); }
      const Xf = qn(qm(A.qy(sd === 'L' ? 8 : -4), qx(tilt))), off = qv(Xf, M.SOLE.ball(sd)); s = legTo(B, s, sd, V.sub([x, y, z], off), Xf); void F;
    }
    out.push(s);
  }
  out.push({ J: out[0].J, root: [...out[0].root] }); out.forEach((s, i) => { s.root = [s.root[0] + (v * i) / WF / hy, s.root[1], s.root[2]]; });
  M.saveTake(name, out, WF, { from: '손으로 지은 옆걸음', note: '' }); console.log(`${name}: ${T.toFixed(3)}초 ${(v * T).toFixed(2)} m → ${v.toFixed(2)} m/s`);
}
/** 발의 길을 손으로 적는 짧은 동작: 윗몸 = pose + keys(author.mjs 의 통로), hip = [[초, x, y(선 높이에서 m), z]], feet.L · R = [[초, x, 높이, z, 발끝 바깥 각, 발끝 숙임]] (발볼의 자리 m) */
export function stepBase({ name, pose, T, keys, hip, feet }) {
  const B = M.refBody(), hy = B.hipY, N = Math.round(T * WF), out = [], C0 = compose({ n: name, g: 'x', kind: 'emote', base: { pose, dur: T }, keys, feet: 'off', ground: 'off', hold: true, dense: false }).S, cv = (k, c) => A.curve(k.map((r) => [r[0], r[c] ?? 0])), H = [1, 2, 3].map((c) => cv(hip, c)), F = Object.fromEntries(['L', 'R'].map((s) => [s, [1, 2, 3, 4, 5].map((c) => cv(feet[s], c))]));
  for (let i = 0; i <= N; i++) {
    const t = i / WF; let s = { J: { ...C0[Math.min(i, C0.length - 1)].J }, root: [H[0](t) / hy, (STAND_Y - hy + H[1](t)) / hy, H[2](t) / hy] };
    for (const sd of ['L', 'R']) { const sg = sd === 'L' ? 1 : -1, [x, y, z, yaw, pit] = F[sd].map((f) => f(t)), Xf = qn(qm(A.qy(sg * yaw), qx(pit))), off = qv(Xf, M.SOLE.ball(sd)), hl = V.sub(qv(Xf, M.SOLE.heel(sd)), off)[1]; s = legTo(B, s, sd, V.sub([x, 0.006 + Math.max(0, y) + Math.max(0, -hl), z], off), Xf); }
    out.push(s);
  }
  M.saveTake(name, out, WF, { from: '손으로 지은 발 디딤', note: '' }); console.log(`${name}: ${T.toFixed(2)}초`);
}
const STAND_Y = 1.03;   // 무릎을 조금 굽히고 선 골반 높이 (기준 몸 m)
/** 서서 기다리는 자세: 두 발은 제자리(feet = [x, z, 발끝 바깥 각]), 무게를 좌우로 옮기며(sway m) 가벼워진 발의 뒤꿈치를 든다(heel 도). bob = 위아래(m), lean = 무게가 실린 쪽(+ 왼쪽, m) */
export function standBase({ name, pose, T, feet, sway = 0.02, bob = 0.006, heel = 10, lean = 0, twist = 2, drop = 0 }) {
  const B = M.refBody(), hy = B.hipY, N = Math.round(T * WF), out = [], c0 = compose({ n: name, g: 'x', kind: 'loco', base: { pose, dur: 0.2 }, dense: false }).S[0], f0 = B.fk(c0.J, c0.root), low = Math.min(...['L', 'R'].map((s) => V.add(f0.p['foot' + s], qv(f0.X['foot' + s], M.SOLE.ball(s)))[1]));
  for (let i = 0; i <= N; i++) {
    const w = (2 * Math.PI * (i % N)) / N, sx = Math.sin(w), x = lean + sway * sx; let s = { J: { ...c0.J, hips: qn(qm(qn(qm(A.qy(twist * Math.sin(w - 0.5)), A.qz(-28 * x))), c0.J.hips)) }, root: [x / hy, c0.root[1] + (-low + 0.006 - drop + bob * Math.cos(2 * w)) / hy, 0] };
    s.J.spine1 = qn(qm(s.J.spine1, A.qz(22 * x))); s.J.spine = qn(qm(s.J.spine, A.qy(-twist * 0.8 * Math.sin(w - 0.7))));
    for (const sd of ['L', 'R']) { const sg = sd === 'L' ? 1 : -1, [fx, fz, yaw] = feet[sd], up = heel * Math.max(0, -sg * (sx + lean * 12) - 0.15) ** 1.4 + (feet[sd][3] ?? 0), Xf = qn(qm(A.qy(sg * yaw), qx(up))), off = qv(Xf, M.SOLE.ball(sd)); s = legTo(B, s, sd, V.sub([fx, 0.006, fz], off), Xf); }
    out.push(s);
  }
  M.saveTake(name, out, WF, { from: '손으로 지은 서기', note: '' }); console.log(`${name}: ${T.toFixed(2)}초`);
}
/** 녹화의 발은 옆으로 20~30° 누워 있다(발의 표식이 비뚤게 붙은 것). 정강이에 맞춰 발목의 굽힘만 남기고, 디딘 동안(ws)은 발바닥을 땅과 나란히. pk = 디딘 동안의 발꿈치 들림을 줄이는 비 */
function levelFoot(B, S, sd, X0, ws, pk) {
  const sg = sd === 'L' ? 1 : -1, Xk = B.fk(S.J, S.root).X['leg' + sd], e = A.dec(qm(qc(Xk), X0)), X1 = qm(Xk, A.comp([e[0], e[1] * 0.2, e[2] * 0.35]));
  if (ws <= 0) return qn(X1);
  const w = qv(X0, [0, 0, 1]), p = (-Math.asin(Math.max(-1, Math.min(1, w[1]))) * 180) / Math.PI, flat = qm(A.qy(sg * 7), qx(p * pk));
  return qn(A.qslerp(X1, flat, ws));
}
/** 떠 있는 다리: 녹화는 조깅이라(가장 빨라도 4 m/s) 질주로 늘이면 허벅지가 몸 밑에서 멈칫한다. 뗀 때(0) → 디딜 때(1) 의 허벅지(선 몸의 앞 +, 도) · 무릎 굽힘을 곡선으로 바꾸고, 두 끝은 원래 길에 매끈하게 잇는다 */
function swingLeg(B, S, sd, N, T, td, D, sw) {
  const th = A.curve(sw.thigh), kn = A.curve(sw.knee), [e0, e1] = sw.ease ?? [0.16, 0.2];
  for (let i = 0; i < N; i++) {
    const p = (((((i / WF - td - D) % T) + T) % T) / (T - D)); if (p >= 1) continue;
    const w = A.smooth(p / e0) * A.smooth((1 - p) / e1), f = B.fk(S[i].J, S[i].root), u = V.sub(f.p['leg' + sd], f.p['upleg' + sd]), v = V.sub(f.p['foot' + sd], f.p['leg' + sd]);
    const deg = 180 / Math.PI, a = Math.atan2(u[2], -u[1]) * deg, k = Math.acos(Math.max(-1, Math.min(1, V.dot(u, v) / V.len(u) / V.len(v)))) * deg, J = { ...S[i].J };
    J['upleg' + sd] = qn(qm(qc(f.X.hips), qm(qx(-(th(p) - a) * w), f.X['upleg' + sd]))); J['leg' + sd] = qn(qm(J['leg' + sd], qx((kn(p) - k) * w))); S[i] = { J, root: S[i].root };
  }
}
export function gaitBase({ name, base, loop, st, k = 1, kb = k, lift = 0, dz = 0, narrow = 1, bounce = 1, rise = 0, dir = null, sw = null, keys = undefined, note = '' }) {
  const B = M.refBody(), hy = B.hipY, c = compose({ n: name, g: 'x', kind: 'loco', base, loop, keys, face: st.a < st.b ? 0 : 'travel', dense: false }), N = c.S.length - 1, T = N / WF, v = (st.a - st.b) / (st.to - st.td), out = [], y0 = 0.006;
  let my = 0; for (let i = 0; i < N; i++) my += c.S[i].root[1] / N;
  const S = c.S.slice(0, N).map((s) => ({ J: { ...s.J }, root: [s.root[0], my + (s.root[1] - my) * bounce + rise / hy, s.root[2]] })), F = c.S.slice(0, N).map((s) => B.fk(s.J, s.root)), bl = (sd) => M.SOLE.ball(sd);
  for (const sd of ['L', 'R']) {
    const off = F.map((f) => qv(f.X['foot' + sd], bl(sd))), Q = F.map((f, i) => { const a = f.p['foot' + sd], q = V.add(a, off[i]); return [q[0] * narrow, Math.max(y0, q[1]) * (1 + lift), q[2] * (q[2] > 0 ? k : kb) + dz]; });
    const at = (t, c2) => { const x = ((((t / T) % 1) + 1) % 1) * N, i = Math.floor(x) % N, u = x - Math.floor(x); return Q[i][c2] * (1 - u) + Q[(i + 1) % N][c2] * u; }, vel = (t, c2) => ((at(t + 1 / WF, c2) - at(t - 1 / WF, c2)) * WF) / 2;
    const td = st.td + (sd === 'R' ? T / 2 : 0), D = st.to - st.td, pre = st.pre ?? 0.1, post = st.post ?? 0.08; let sx = 0, ns = 0; for (let i = 0; i < N; i++) { const u = (((i / WF - td) % T) + T) % T; if (u <= D) { sx += Q[i][0]; ns++; } } sx /= ns;
    for (let i = 0; i < N; i++) {
      const t = i / WF, u = (((t - td) % T) + T) % T; let q = Q[i];
      if (u <= D) q = [q[0] + (sx - q[0]) * 0.8, y0, st.a - v * u];
      else if (u < D + post) { const w = (u - D) / post, e = td + D + post, sm = A.smooth(w); q = [q[0] + (sx - q[0]) * 0.8 * (1 - sm), herm(y0, st.vy1 ?? 0.6, at(e, 1), vel(e, 1), post, w), herm(st.b, -v * (st.tail ?? 0.6), at(e, 2), vel(e, 2), post, w)]; }
      else if (u > T - pre) { const w = (u - T + pre) / pre, e = td - pre, sm = A.smooth(w); q = [q[0] + (sx - q[0]) * 0.8 * sm, Math.max(y0, herm(at(e, 1), vel(e, 1), y0, st.vy0 ?? -0.7, pre, w)), herm(at(e, 2), vel(e, 2), st.a, -v * (st.claw ?? 0.6), pre, w)]; }
      if (dir) q = [q[0] - q[2] * dir[0], q[1], -q[2] * dir[1]];   // 비스듬히 가는 걸음: 앞뒤 길을 가는 쪽으로 눕힌다
      const X0 = F[i].X['foot' + sd], ws = u <= D ? 1 : u < D + post ? 1 - A.smooth((u - D) / post) : u > T - pre ? A.smooth((u - T + pre) / pre) : 0;
      S[i] = legTo(B, S[i], sd, V.sub(q, off[i]), X0);
      const X1 = levelFoot(B, S[i], sd, X0, ws, u <= D ? 0.45 + 0.55 * A.smooth(u / D) : 1); S[i] = legTo(B, S[i], sd, V.sub(q, qv(X1, bl(sd))), X1);
    }
  }
  if (sw) for (const sd of ['L', 'R']) swingLeg(B, S, sd, N, T, st.td + (sd === 'R' ? T / 2 : 0), st.to - st.td, sw);
  const adv = v * T; for (let i = 0; i <= N; i++) { const s = S[i % N]; out.push({ J: s.J, root: [s.root[0] - (dir ? (dir[0] * adv * i) / N / hy : 0), s.root[1], s.root[2] + ((dir ? -dir[1] : 1) * adv * i) / N / hy] }); }
  const f = M.saveTake(name, out, WF, { from: `${base.take ?? base.clip ?? ''} (걸음 ${c.travel[1].toFixed(2)} → ${adv.toFixed(2)} m)`, note });
  console.log(`${name}: ${T.toFixed(3)}초 ${adv.toFixed(2)} m → ${v.toFixed(2)} m/s`, f ?? '');
}
const RUNH = (T, m = 0.14) => ({ take: 'run_fast', warp: [[1.0, 0], [1.13, m], [1.317, T / 2]] });
export const BASES = [
  { name: 'gb_jog', base: { take: 'run_b', cut: [0.033, 0.783], speed: 1.03 }, loop: { sym: true }, st: { td: 0.565, to: 0.775, a: 0.30, b: -0.42, pre: 0.12, post: 0.1 }, kb: 0.85 },
  { name: 'gb_run', base: RUNH(0.6167), loop: { half: true }, st: { td: 0.145, to: 0.305, a: 0.36, b: -0.462, post: 0.07 }, k: 1.1, kb: 0.8, dz: 0.02,
    sw: { thigh: [[0, -26], [0.08, -21], [0.3, 3], [0.55, 32], [0.68, 50], [0.78, 55], [0.88, 48], [1, 36]], knee: [[0, 18], [0.14, 36], [0.34, 84], [0.5, 108], [0.62, 109], [0.74, 99], [0.835, 82], [0.91, 46], [1, 18]] } },
  { name: 'gb_sprint', base: RUNH(0.5, 0.135), loop: { half: true }, st: { td: 0.145, to: 0.27, a: 0.36, b: -0.54, pre: 0.14, post: 0.075 }, k: 1.12, kb: 0.82, dz: 0.03, lift: 0.1,
    sw: { thigh: [[0, -34], [0.08, -29], [0.25, -4], [0.5, 40], [0.63, 68], [0.72, 75], [0.82, 66], [1, 38]], knee: [[0, 18], [0.12, 38], [0.3, 100], [0.44, 129], [0.55, 127], [0.71, 98], [0.8, 68], [0.88, 42], [1, 18]] } },
  { name: 'gb_drib', base: RUNH(0.5333, 0.115), loop: { half: true }, st: { td: 0.13, to: 0.29, a: 0.34, b: -0.44, pre: 0.1, post: 0.08 }, k: 0.92, kb: 0.74, dz: 0.03,
    sw: { thigh: [[0, -24], [0.08, -19], [0.3, 5], [0.55, 34], [0.7, 51], [0.8, 54], [0.9, 46], [1, 37]], knee: [[0, 18], [0.14, 34], [0.34, 78], [0.5, 98], [0.62, 102], [0.74, 89], [0.83, 70], [0.91, 42], [1, 18]] } },
  { name: 'gb_back', base: { take: 'walk_back', cut: [1.15, 2.433], speed: 2.4 }, loop: { sym: true }, st: { td: 0.155, to: 0.4, a: -0.33, b: 0.22, pre: 0.09, post: 0.09, vy1: 0.4, vy0: -0.5 }, lift: 0.35, rise: -0.075, bounce: 1.6 },
  { name: 'gb_back_l', base: { take: 'walk_back', cut: [1.15, 2.433], speed: 2.4 }, loop: { sym: true }, st: { td: 0.155, to: 0.39, a: -0.31, b: 0.23, pre: 0.09, post: 0.09, vy1: 0.4, vy0: -0.5 }, lift: 0.35, rise: -0.08, bounce: 1.6, narrow: 1.35, dir: [Math.SQRT1_2, -Math.SQRT1_2] },
];
const SHUF = { hipFlex: 36, hipAbd: 7, knee: 44, ankle: -16, footOut: 8, pitch: 10, spineBend: 12, neckBend: -14, armAbd: 26, armFlex: 6, elbow: 62, wrist: 4 };
export const SIDES = [
  { name: 'gb_side', pose: SHUF, T: 0.4667, v: 2.3, lead: [0.0, 0.18, 0.47, 0.03], trail: [0.22, 0.4, -0.055, -0.03] },
];
const STAND = { hipFlex: 16, hipAbd: 4, knee: 22, ankle: -8, footOut: 8, pitch: 5, spineBend: 8, neckBend: -8, armAbd: 14, armFlex: 0, elbow: 38, wrist: 6 };
export const STANDS = [
  { name: 'gb_ready_a', pose: { ...STAND, armFlexL: 6, elbowL: 46, elbowR: 34 }, T: 2.4, feet: { L: [0.15, 0.05, 12], R: [-0.15, -0.06, 16] }, sway: 0.022, heel: 12 },
  { name: 'gb_ready_b', pose: { ...STAND, hipFlex: 30, knee: 40, ankle: -14, pitch: 9, spineBend: 13, neckBend: -16, armAbd: 23, armFlex: 8, elbow: 64 }, T: 1.1, feet: { L: [0.2, 0.0, 10, 5], R: [-0.2, -0.03, 12, 5] }, sway: 0.03, bob: 0.012, heel: 20, twist: 3 },
  { name: 'gb_ready_c', pose: { ...STAND, hipFlex: 8, knee: 11, pitch: 1, spineBend: 6, neckBend: -5, armAbd: 10, armFlex: -4, elbow: 22, armFlexR: 2, elbowR: 30 }, T: 3.2, feet: { L: [0.17, 0.1, 18], R: [-0.11, -0.03, 10] }, sway: 0.012, bob: 0.004, heel: 5, lean: -0.035, drop: 0.012 },
];
export const STEPS = [
  // 멈춤 (왼발이 앞): 뒤꿈치로 버티며 주저앉고, 뒷발이 따라 붙고, 앞발을 거두며 일어선다
  { name: 'gb_brake', T: 0.6, pose: { ...STAND, armAbd: 24, elbow: 58 }, hip: [[0, 0, -0.03, -0.1], [0.12, 0, -0.13, -0.05], [0.26, 0, -0.1, -0.01], [0.45, 0, -0.03, 0], [0.6, 0, -0.012, 0]],
    keys: { pitch: [[0, -8], [0.12, 4], [0.28, 10], [0.6, 5]], spineBend: [[0, 2], [0.12, 16], [0.3, 14], [0.6, 8]], neckBend: [[0, 2], [0.12, -8], [0.6, -8]], spineTwist: [[0, 8], [0.2, -4], [0.6, 0]],
      armFlexL: [[0, -20], [0.13, 8], [0.3, 4], [0.6, 6]], armFlexR: [[0, 26], [0.13, 14], [0.3, -4], [0.6, 0]], armAbd: [[0, 26], [0.12, 38], [0.32, 24], [0.6, 14]], elbowL: [[0, 70], [0.15, 62], [0.6, 46]], elbowR: [[0, 74], [0.15, 56], [0.6, 34]] },
    feet: { L: [[0, 0.13, 0, 0.36, 8, -14], [0.06, 0.13, 0, 0.36, 8, 0], [0.3, 0.13, 0, 0.36, 8, 0], [0.39, 0.14, 0.03, 0.2, 10, 12], [0.49, 0.15, 0, 0.05, 12, 0], [0.6, 0.15, 0, 0.05, 12, 0]],
      R: [[0, -0.13, 0.03, -0.3, 10, 38], [0.08, -0.13, 0, -0.26, 10, 34], [0.18, -0.14, 0.06, -0.12, 12, 22], [0.28, -0.15, 0, -0.01, 16, 0], [0.6, -0.15, 0, -0.01, 16, 0]] } },
  // 급히 왼쪽으로 꺾기: 오른발을 바깥에 넓게 딛고 낮게 앉으며 왼쪽으로 기운다 → 밀어내고 왼발이 새 쪽으로 나간다
  { name: 'gb_cut_l', T: 0.3, pose: { ...STAND, armAbd: 30, elbow: 70 }, hip: [[0, 0.02, -0.07, -0.06], [0.1, 0.06, -0.2, -0.02], [0.18, 0.08, -0.17, 0.02], [0.3, 0.06, -0.08, 0.05]],
    keys: { pitch: [[0, 4], [0.1, 14], [0.3, 18]], roll: [[0, -6], [0.1, -15], [0.2, -13], [0.3, -6]], spineBend: [[0, 6], [0.1, 14], [0.3, 6]], spineLean: [[0, 4], [0.1, -6], [0.3, -2]], spineTwist: [[0, -8], [0.12, 10], [0.3, 6]], neckBend: [[0, -6], [0.1, -14], [0.3, -10]], neckLean: [[0, 4], [0.1, 13], [0.3, 6]], neckTwist: [[0, 14], [0.12, 14], [0.3, 0]],
      armFlexR: [[0, -10], [0.1, 18], [0.3, 24]], armFlexL: [[0, 18], [0.1, -14], [0.3, -44]], armAbdR: [[0, 34], [0.1, 40], [0.3, 16]], armAbdL: [[0, 30], [0.1, 44], [0.3, 24]], elbowR: [[0, 66], [0.12, 78], [0.3, 104]], elbowL: [[0, 80], [0.12, 60], [0.3, 88]] },
    feet: { R: [[0, -0.36, 0.0, 0.2, -4, -8], [0.05, -0.37, 0, 0.17, -8, 0], [0.18, -0.38, 0, -0.08, -14, 8], [0.25, -0.36, 0, -0.26, -14, 34], [0.3, -0.32, 0.03, -0.38, -8, 46]],
      L: [[0, 0.1, 0.16, -0.3, 6, 40], [0.08, 0.13, 0.13, -0.1, 10, 26], [0.18, 0.2, 0.13, 0.16, 12, 6], [0.3, 0.2, 0.09, 0.36, 8, -8]] } },
];
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) { const w = process.argv.slice(2), on = (b) => !w.length || w.includes(b.name); for (const b of BASES) if (on(b)) gaitBase(b); for (const b of SIDES) if (on(b)) sideBase(b); for (const b of STANDS) if (on(b)) standBase(b); for (const b of STEPS) if (on(b)) stepBase(b); }
