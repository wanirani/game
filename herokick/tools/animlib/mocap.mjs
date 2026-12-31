// 풍운축구 animlib — 사람의 동작 녹화(뼈대만 든 GLB, 31관절)를 우리 정규 클립으로 옮긴다. 쓰는 법은 AUTHOR.md, 녹화의 목록은 CATALOG.md
//   자료의 일부: mocap.cs.cmu.edu (NSF EIA-0196217). 제품에 넣어도 되고, 자료 자체를 되파는 것만 안 된다.
//   node tools/animlib/mocap.mjs list                                          녹화 목록 (길이 · 설명)
//   node tools/animlib/mocap.mjs sheet <번호> [--from= --to= --step=0.1 --cols=12 --w=130 --h=170 --yaw=-60] [--out=파일.png]   연속 사진 (칸 아래 = 녹화의 초)
//   node tools/animlib/mocap.mjs proof <번호> [--from= --to= --n=8] [--out=파일.png]     원본 막대 사람(주황)과 우리 뼈대(파랑)를 겹친 판
//   node tools/animlib/mocap.mjs info <번호> [--from= --to=]                    디딤 · 뜀 · 빠른 순간의 숫자
//   node tools/animlib/mocap.mjs cut <번호> --from= --to= --as=이름 [--fps=30|60] [--mirror] [--yaw=도|auto] [--out=폴더]   → takes/<이름>.json (build.mjs 의 raw.json 과 같은 형식)
//   node tools/animlib/mocap.mjs board <이름[:처음[:끝[:yaw]]]> … [--cols=16 --w= --h= --out=파일.png]   녹화나 조각을 한 줄씩 한 장에
//   node tools/animlib/mocap.mjs cycles <번호> [--from= --to= --min= --max= --top=6 --half]   달리기 · 걷기에서 고리로 쓰기 좋은 한 바퀴 (--half: 한 걸음)
//   node tools/animlib/mocap.mjs cutall [이름 앞부분] [--out=폴더]                 cuts.mjs 의 표대로 모두 자르기
// 하는 일: ① 뼈마다 해부학 틀로 옮겨 쉬는 자세의 차이(팔 T자 ↔ 내린 팔, 벌린 다리, 발끝)를 없앤다 ② 다리 길이로 크기를 맞춘다 ③ 느린 곳의 떨림만 거른다(차는 순간은 거의 그대로)
//   ④ 디딘 발을 찾아 바닥에 붙이고 미끄러짐을 없앤다(IK) ⑤ 손목은 원본의 자료가 거칠어 반만 쓴다, 어깨뼈는 팔을 든 만큼 따라 오르게 한다
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import * as C from './core.mjs';
import * as A from './anat.mjs';
import { readAccessor } from '../pipeline/lib/glb.js';

const { V, qm, qc, qn, qv, qy, qx, qz, qslerp, qbasis, qlog, qexp } = A;
export const GENERIC = path.join(C.HK, 'assets/chars/generic.glb');
/** 이 나무에서 위로 올라가며 찾은 mocap/<이름> 폴더 (작업 폴더의 자료) */
const near = (n) => { const o = []; let d = C.HK; for (let i = 0; i < 6; i++) { d = path.dirname(d); o.push(path.join(d, n), path.join(d, 'mocap', n), path.join(d, 'm12/mocap', n)); } return o; };
/** 녹화 GLB 가 있는 폴더 (제품에는 넣지 않는다 — 옮겨 자른 것만 takes/ 에 남는다) */
export const DL = [process.env.ANIMLIB_MOCAP, path.join(C.HK, 'tools/animlib/dl'), ...near('dl')].find((d) => d && fs.existsSync(d)) ?? null;
/** 잘라 둔 조각을 찾는 곳: tools/animlib/takes 가 먼저, 없으면 이웃 폴더의 raw */
export const RAWS = () => [TAKES, path.join(C.HK, 'tools/animlib/takes'), process.env.ANIMLIB_RAW, ...near('raw').slice(0, 1), ...near('raw').filter((d) => /mocap.raw$/.test(d))].filter((d, i, a) => d && fs.existsSync(d) && a.indexOf(d) === i);
export const TAKES = process.env.ANIMLIB_TAKES ? path.resolve(process.env.ANIMLIB_TAKES) : path.join(C.HK, 'tools/animlib/takes');

let body_ = null;
/** 기준 몸 (일반 선수의 뼈대: 키 1.8 m, 골반 1.05 m, 좌우 대칭) */
export const refBody = () => (body_ ??= new A.Body(C.loadRig(GENERIC).rig));

// ───────────────────────── 원본 읽기 ─────────────────────────
export function readTake(id) {
  if (!DL) throw new Error('녹화 GLB 폴더를 찾지 못했습니다 (환경 변수 ANIMLIB_MOCAP 으로 알려 주세요)');
  const g = C.readGLB(path.join(DL, id + '.glb')), J = g.json, names = J.nodes.map((n) => n.name), par = names.map(() => -1); J.nodes.forEach((n, i) => (n.children ?? []).forEach((c) => { par[c] = i; }));
  const an = J.animations[0], t = readAccessor(g, an.samplers[0].input), rot = {}, tr = {}; for (const c of an.channels) (c.target.path === 'rotation' ? rot : tr)[c.target.node] = readAccessor(g, an.samplers[c.sampler].output, true);
  const off = J.nodes.map((n) => n.translation ?? [0, 0, 0]), n = t.length, ix = Object.fromEntries(names.map((x, i) => [x, i]));
  return retime({ id, name: an.name, n, dt: t[n - 1] / (n - 1), names, par, off, rot, tr, ix });
}
/**
 * 시간이 잘못 담긴 녹화: 뛰어오른 동안의 떨어지는 가속도(9.8 m/s²)와 걸음 수로 확인했다. 값 = 진짜 길이 ÷ 담긴 길이.
 * 2 인 것은 프레임 사이를 삼차식으로 채워 60 fps 로, 0.5 인 것은 한 칸씩 건너뛴다.
 */
export const TIME = { 141: 2, 143: 2, '90_08': 2, '90_11': 2, '87_01': 0.5 };
function retime(T) {
  const m = TIME[T.id] ?? TIME[T.id.split('_')[0]] ?? 1; if (m === 1) return T; const n = T.n, N = m === 2 ? n * 2 - 1 : (n + 1) >> 1;
  const re = (v, st) => { const o = new Float32Array(N * st), g = (k, c, a) => { const j = Math.max(0, Math.min(n - 1, k)) * st; let s = 1; if (st === 4) { let d = 0; for (let i = 0; i < 4; i++) d += v[j + i] * v[a * 4 + i]; if (d < 0) s = -1; } return v[j + c] * s; }; for (let k = 0; k < N; k++) { if (m !== 2 || k % 2 === 0) { const j = m === 2 ? k / 2 : k * 2; for (let c = 0; c < st; c++) o[k * st + c] = v[j * st + c]; continue; } const a = (k - 1) / 2; let l = 0; for (let c = 0; c < st; c++) { const x = (-g(a - 1, c, a) + 9 * g(a, c, a) + 9 * g(a + 1, c, a) - g(a + 2, c, a)) / 16; o[k * st + c] = x; l += x * x; } if (st === 4) for (let c = 0; c < 4; c++) o[k * st + c] /= Math.sqrt(l); } return o; };
  const rot = {}, tr = {}; for (const i in T.rot) rot[i] = re(T.rot[i], 4); for (const i in T.tr) tr[i] = re(T.tr[i], 3); return { ...T, n: N, dt: T.dt, rot, tr };
}
/** 원본의 한 프레임: 세계 회전 W, 자리 P (노드 차례) */
export function srcFK(T, k, R = T.rot, RT = null) {
  const W = [], P = [];
  for (let i = 0; i < T.names.length; i++) {
    const r = R[i], q = r ? [r[k * 4], r[k * 4 + 1], r[k * 4 + 2], r[k * 4 + 3]] : [0, 0, 0, 1], tt = T.tr[i] ? (RT ?? T.tr[i]).slice(k * 3, k * 3 + 3) : T.off[i], p = T.par[i];
    if (p < 0) { W[i] = q; P[i] = [...tt]; } else { W[i] = qm(W[p], q); P[i] = V.add(P[p], qv(W[p], tt)); }
  }
  return { W, P };
}

// ───────────────────────── 거르기: 느린 곳은 세게, 빠른 곳은 살짝 ─────────────────────────
function gaussQ(r, n, sig) {
  const R = Math.max(1, Math.ceil(sig * 3)), w = []; for (let i = -R; i <= R; i++) w.push(Math.exp(-0.5 * (i / sig) ** 2)); const o = new Float32Array(n * 4);
  for (let k = 0; k < n; k++) { let x = 0, y = 0, z = 0, u = 0; const a = k * 4; for (let i = -R; i <= R; i++) { const j = Math.max(0, Math.min(n - 1, k + i)) * 4, s = (r[a] * r[j] + r[a + 1] * r[j + 1] + r[a + 2] * r[j + 2] + r[a + 3] * r[j + 3] < 0 ? -1 : 1) * w[i + R]; x += s * r[j]; y += s * r[j + 1]; z += s * r[j + 2]; u += s * r[j + 3]; } const l = Math.hypot(x, y, z, u) || 1; o[a] = x / l; o[a + 1] = y / l; o[a + 2] = z / l; o[a + 3] = u / l; }
  return o;
}
export function gauss1(v, n, st, sig) { const R = Math.max(1, Math.ceil(sig * 3)), w = []; let ws = 0; for (let i = -R; i <= R; i++) { const x = Math.exp(-0.5 * (i / sig) ** 2); w.push(x); ws += x; } const o = new Float32Array(n * st); for (let k = 0; k < n; k++) for (let c = 0; c < st; c++) { let s = 0; for (let i = -R; i <= R; i++) s += v[Math.max(0, Math.min(n - 1, k + i)) * st + c] * w[i + R]; o[k * st + c] = s / ws; } return o; }
function smoothTake(T, light = 0.009, heavy = 0.032) {
  const R = {};
  for (const [i, r] of Object.entries(T.rot)) {
    const a = gaussQ(r, T.n, light / T.dt), b = gaussQ(r, T.n, heavy / T.dt), sp = new Float32Array(T.n), o = new Float32Array(T.n * 4);
    for (let k = 0; k < T.n; k++) { const p = Math.max(0, k - 1) * 4, q = Math.min(T.n - 1, k + 1) * 4, d = Math.abs(b[p] * b[q] + b[p + 1] * b[q + 1] + b[p + 2] * b[q + 2] + b[p + 3] * b[q + 3]); sp[k] = (2 * Math.acos(Math.min(1, d)) * 57.3) / ((q - p) / 4 || 1) / T.dt; }
    const sm = gauss1(sp, T.n, 1, 0.05 / T.dt);
    for (let k = 0; k < T.n; k++) { const w = A.smooth((sm[k] - 40) / 160), q = qslerp([...b.subarray(k * 4, k * 4 + 4)], [...a.subarray(k * 4, k * 4 + 4)], w); o.set(q, k * 4); }
    R[i] = o;
  }
  return { R, RT: gauss1(T.tr[0] ?? Object.values(T.tr)[0], T.n, 3, 0.012 / T.dt) };
}

// ───────────────────────── 옮기기 ─────────────────────────
const S30 = 0.5, C30 = Math.sqrt(0.75);
/** 원본의 쉬는 자세에서의 해부학 틀 (팔은 T 자 · 다리는 20° 벌림. 팔꿈치 축은 자료에서 확인: 30° 말려 있다) */
function srcRest(T) {
  const o = (n) => T.off[T.ix[n]], F = {}, I = [0, 0, 0, 1];
  F.pelvis = I;
  for (const [s, L] of [['l', 'L'], ['r', 'R']]) {
    const g = L === 'L' ? 1 : -1, xe = [0, g * C30, -g * S30], xh = [0, g, 0], ax = [g, 0, 0];
    F['arm' + L] = A.limbFrame(ax, xe); F['hand' + L] = A.limbFrame(ax, xh);
    const th = V.norm(o(s + 'tibia')), sh = V.norm(o(s + 'foot')), hinge = [Math.cos(20 * A.D2R), g * Math.sin(20 * A.D2R), 0];
    F['upleg' + L] = A.limbFrame(th, hinge); F['leg' + L] = A.limbFrame(sh, hinge);
    const f = o(s + 'toes'); F['foot' + L] = qy((Math.atan2(f[0], f[2]) * 180) / Math.PI);
  }
  return F;
}
const med = (a) => { const b = [...a].sort((x, y) => x - y); return b[Math.floor(b.length / 2)]; };
/** 구간 찾기: ok[k] 가 참인 줄 → [[a, b], …] (짧은 틈은 잇고 짧은 구간은 버린다) */
function runs(ok, n, gap, min) { const o = []; let a = -1; for (let k = 0; k <= n; k++) { if (k < n && ok[k]) { if (a < 0) a = k; } else if (a >= 0) { o.push([a, k - 1]); a = -1; } } for (let i = 1; i < o.length;) if (o[i][0] - o[i - 1][1] - 1 <= gap) { o[i - 1][1] = o[i][1]; o.splice(i, 1); } else i++; return o.filter((r) => r[1] - r[0] + 1 >= min); }

/** 발바닥의 점 (발의 틀에서 본 자리): 앞 = 발볼 밑, 뒤 = 뒤꿈치 밑 */
export const SOLE = { ball: (s) => [s === 'L' ? 0.008 : -0.008, -0.168, 0.109], heel: () => [0, -0.168, -0.066] };

const cache = new Map();
/** 녹화 하나 → {S: [{J, root}] (원본 fps), dt, plants:{L:{ball:[[a,b]…], heel}, R}, T, scale} */
export function convert(id, { smooth = true, lock = true, wrist = 0.45 } = {}) {
  const ck = id + smooth + lock + wrist; if (cache.has(ck)) return cache.get(ck);
  const T = readTake(id), body = refBody(), F = srcRest(T), ix = T.ix, { R, RT } = smooth ? smoothTake(T) : { R: T.rot, RT: null }, n = T.n;
  const fr = []; for (let k = 0; k < n; k++) fr.push(srcFK(T, k, R, RT));
  const len = (a) => V.len(T.off[ix[a]]), ours = (V.len(body.off.legL) + V.len(body.off.footL)), scale = ours / ((len('ltibia') + len('lfoot') + len('rtibia') + len('rfoot')) / 2);
  // ── 발: 디딤 (발볼 = toes 관절, 뒤꿈치 = 발목) ──
  const plants = {}, floor = {}, tilt = {};
  for (const [s, L] of [['l', 'L'], ['r', 'R']]) {
    const at = (nm) => fr.map((f) => f.P[ix[nm]]), toe = at(s + 'toes'), ank = at(s + 'foot'), H = (p) => { const a = p.map((x) => x[1]).sort((x, y) => x - y); return a[Math.floor(a.length * 0.04)]; };
    const sp = (p) => { const v = new Float32Array(n); for (let k = 0; k < n; k++) { const a = p[Math.max(0, k - 1)], b = p[Math.min(n - 1, k + 1)]; v[k] = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / (2 * T.dt); } return gauss1(v, n, 1, 0.012 / T.dt); };
    const ht = H(toe), ha = H(ank), vt = sp(toe), va = sp(ank), g = Math.round(0.05 / T.dt), m = Math.max(2, Math.round(0.05 / T.dt));
    floor[L] = { ht, ha };
    plants[L] = { ball: runs(toe.map((p, k) => p[1] < ht + 0.045 && vt[k] < 0.55), n, g, m), heel: runs(ank.map((p, k) => p[1] < ha + 0.03 && va[k] < 0.45), n, g, m) };
    // 발바닥이 평평한 프레임에서 원본의 발이 기울어 있는 만큼을 뺀다
    let u = [0, 0, 0], c = 0; for (let k = 0; k < n; k++) if (toe[k][1] < ht + 0.015 && ank[k][1] < ha + 0.012 && vt[k] < 0.15 && va[k] < 0.15) { u = V.add(u, qv(qc(qm(fr[k].W[ix[s + 'foot']], F['foot' + L])), [0, 1, 0])); c++; }
    tilt[L] = c >= 6 ? V.norm(u) : null;
  }
  {   // 서 있는 동안의 발이 가장 낮은 값보다 두 발 모두 3 cm 넘게 높으면 서 있을 때를 바닥으로 (앉은 춤처럼 발이 바닥 밑으로 찍힌 녹화)
    const ry = fr.map((f) => f.P[ix.root][1]), top = Math.max(...ry), still = {}, w = 3;
    for (const [s, L] of [['l', 'L'], ['r', 'R']]) { const at = (nm) => fr.map((f) => f.P[ix[nm]]), toe = at(s + 'toes'), ank = at(s + 'foot'), v = (p, k) => { const a = Math.max(0, k - w), b = Math.min(n - 1, k + w); return V.len(V.sub(p[b], p[a])) / ((b - a) * T.dt); }, ya = [], yt = []; for (let k = 0; k < n; k++) if (ry[k] > top * 0.55 && v(toe, k) < 0.12 && v(ank, k) < 0.12) { ya.push(ank[k][1]); yt.push(toe[k][1]); } const q = (a) => a.sort((x, y) => x - y)[Math.floor(a.length * 0.15)]; still[L] = ya.length >= 24 ? { ha: q(ya), ht: q(yt) } : null; }
    if (still.L && still.R && ['L', 'R'].every((L) => still[L].ha - floor[L].ha > 0.03 / scale)) for (const [s, L] of [['l', 'L'], ['r', 'R']]) { floor[L] = still[L]; const at = (nm) => fr.map((f) => f.P[ix[nm]]), toe = at(s + 'toes'), ank = at(s + 'foot'), v = (p, k) => { const a = Math.max(0, k - 1), b = Math.min(n - 1, k + 1); return V.len(V.sub(p[b], p[a])) / ((b - a) * T.dt); }, g = Math.round(0.05 / T.dt), m = Math.max(2, Math.round(0.05 / T.dt)); plants[L] = { ball: runs(toe.map((p, k) => p[1] < still[L].ht + 0.045 && v(toe, k) < 0.55), n, g, m), heel: runs(ank.map((p, k) => p[1] < still[L].ha + 0.03 && v(ank, k) < 0.45), n, g, m) }; }
  }
  const arc = (a, b) => { const c = V.cross(a, b); return qn([c[0], c[1], c[2], 1 + V.dot(a, b)]); };
  // ── 뼈의 틀 옮기기 ──
  const hipOff = V.mul(V.add(body.offX.uplegL, body.offX.uplegR), 0.5), ankH = body.rest.footL[1], S = [], wmean = {};
  for (const [s, L] of [['l', 'L'], ['r', 'R']]) {   // 손목: 녹화마다 치우친 값(표식을 잘못 붙인 것)을 가운데 값으로 뺀다
    let q = null; for (let k = 0; k < n; k += 2) { const r = R[ix[s + 'hand']], v = [r[k * 4], r[k * 4 + 1], r[k * 4 + 2], r[k * 4 + 3]]; q = q ? qslerp(q, v, 1 / (k / 2 + 1)) : v; } wmean[L] = q;
  }
  const floorA = (floor.L.ha + floor.R.ha) / 2;
  for (let k = 0; k < n; k++) {
    const { W, P } = fr[k], X = {}, w = (nm) => W[ix[nm]];
    X.hips = w('root'); X.spine = w('lowerback'); X.spine1 = w('upperback'); X.spine2 = w('thorax'); X.neck = qslerp(w('lowerneck'), w('upperneck'), 0.5); X.head = w('head');
    for (const [s, L] of [['l', 'L'], ['r', 'R']]) {
      const g = L === 'L' ? 1 : -1;
      X['arm' + L] = qm(w(s + 'humerus'), F['arm' + L]);
      // 어깨뼈: 원본에는 없다 — 팔을 60° 넘게 들면 따라 오르고, 앞으로 뻗으면 앞으로 나간다
      const d = qv(qm(qc(X.spine2), X['arm' + L]), [0, -1, 0]), e = Math.acos(Math.max(-1, Math.min(1, -d[1]))) * 57.3, up = Math.max(0, e - 60) * 0.24, fw = Math.max(-14, Math.min(20, d[2] * 18));
      X['shoulder' + L] = qm(X.spine2, qm(qz(g * up), qy(-g * fw)));
      // 아래팔: 뻗은 쪽은 원본, 비틀림은 손목 비틀림의 반을 나눠 갖는다. 손: 비틀림 전부 + 꺾임은 치우침을 빼고 일부만
      const fa = qm(w(s + 'radius'), F['arm' + L]), wr = qm(w(s + 'wrist'), F['hand' + L]); X['forearm' + L] = qslerp(fa, wr, 0.5);
      const hr = R[ix[s + 'hand']], dev = qlog(qm(qc(wmean[L]), [hr[k * 4], hr[k * 4 + 1], hr[k * 4 + 2], hr[k * 4 + 3]])).map((v) => v * wrist);
      X['hand' + L] = qm(qm(w(s + 'wrist'), qexp(dev)), F['hand' + L]);
      X['upleg' + L] = qm(w(s + 'femur'), F['upleg' + L]); X['leg' + L] = qm(w(s + 'tibia'), F['leg' + L]);
      X['foot' + L] = qm(w(s + 'foot'), F['foot' + L]); if (tilt[L]) X['foot' + L] = qm(X['foot' + L], arc([0, 1, 0], tilt[L]));
      const tb = qlog(qm(qc(w(s + 'foot')), w(s + 'toes')))[0] * 57.3; X['toe' + L] = qm(X['foot' + L], qx(Math.max(-45, Math.min(12, tb))));
    }
    const J = {}; for (const b of C.KEYS) { const pa = A.PARENT[b]; J[b] = qn(pa ? qm(qc(X[pa]), X[b]) : X[b]); }
    const c = V.mul(V.add(P[ix.lfemur], P[ix.rfemur]), 0.5), o = qv(X.hips, hipOff), pos = [c[0] * scale - o[0], (c[1] - floorA) * scale + ankH - o[1], c[2] * scale - o[2]];
    S.push({ J, root: [pos[0] / body.hipY, (pos[1] - body.rest.hips[1]) / body.hipY, pos[2] / body.hipY] });
  }
  for (const s of S) {   // 깊이 웅크리면 골반이 뒤로 말린다: 엉덩관절이 114° 를 넘게 굽은 만큼을 골반과 허리가 나눠 갖는다 (원본의 뼈대는 엉덩관절 하나로만 굽어 한계를 넘는다)
    const ex = ['L', 'R'].map((q) => Math.max(0, -A.dec(s.J['upleg' + q])[0] - 114)), e = Math.min(34, Math.min(...ex) + (Math.max(...ex) - Math.min(...ex)) * 0.35); if (e < 0.2) continue;
    const o = qv(s.J.hips, hipOff); s.J.hips = qn(qm(s.J.hips, qx(-e))); for (const q of ['uplegL', 'uplegR']) s.J[q] = qn(qm(qx(e), s.J[q])); ['spine', 'spine1', 'spine2'].forEach((q, i) => { s.J[q] = qn(qm(qx(e * [0.42, 0.33, 0.25][i]), s.J[q])); }); s.root = V.add(s.root, V.mul(V.sub(o, qv(s.J.hips, hipOff)), 1 / body.hipY));
  }
  { const refs = {}; for (const s of S) A.limitPose(s.J, { mode: 'soft', refs }); }
  if (lock) { liftTrunk(body, S, T.dt); lockFeet(body, S, T.dt, plants); liftTrunk(body, S, T.dt); clearGround(body, S, T.dt); }
  const out = { id, name: T.name, S, dt: T.dt, n, plants, T, fr, scale, floorA }; cache.set(ck, out); return out;
}

/**
 * 디딘 발을 바닥에 붙인다. plants = {L:{ball:[[a,b]…], heel:[[a,b]…]}, R} (프레임). 높이는 골반을 통째로 부드럽게 옮겨 맞추고, 남은 미끄러짐은 다리 IK 로 없앤다.
 */
export function lockFeet(body, S, dt, plants, { ramp = 0.09 } = {}) {
  const n = S.length, pt = (s, k, w) => { const { X, p } = body.fk(S[k].J, S[k].root); return V.add(p['foot' + s], qv(X['foot' + s], SOLE[w](s))); };
  // 발바닥이 아래를 보지 않는 프레임(누움 · 구름)은 디딤이 아니다
  { const up = { L: [], R: [] }; for (let k = 0; k < n; k++) { const { X } = body.fk(S[k].J, S[k].root); for (const s of ['L', 'R']) up[s].push(qv(X['foot' + s], [0, 1, 0])[1] > 0.45); }
    const cut = (s, rs) => rs.flatMap(([a, b]) => { const o = []; let st = -1; for (let k = a; k <= b + 1; k++) { if (k <= b && up[s][k]) { if (st < 0) st = k; } else if (st >= 0) { if (k - st >= 3) o.push([st, k - 1]); st = -1; } } return o; }); plants = { L: { ball: cut('L', plants.L.ball), heel: cut('L', plants.L.heel) }, R: { ball: cut('R', plants.R.ball), heel: cut('R', plants.R.heel) } }; }
  const low = (k) => { const { X, p } = body.fk(S[k].J, S[k].root); let m = 9; for (const [b, l] of A.GROUND.trunk) m = Math.min(m, p[b][1] + qv(X[b], l)[1]); return m; };
  // 1) 높이: 디딘 순간들의 발바닥 높이를 0 으로 (뜬 동안은 앞뒤 값을 잇는다)
  const cor = new Array(n).fill(null); for (let k = 0; k < n; k++) { let m = null; for (const s of ['L', 'R']) for (const w of ['ball', 'heel']) if (plants[s][w].some(([a, b]) => k >= a && k <= b)) { const y = pt(s, k, w)[1]; m = m == null ? y : Math.min(m, y); } cor[k] = m != null && m > 0 ? Math.min(m, Math.max(0, low(k))) : m; }
  const ks = cor.map((v, i) => (v == null ? -1 : i)).filter((i) => i >= 0);
  if (ks.length) { const v = new Float32Array(n); for (let k = 0, j = 0; k < n; k++) { while (j < ks.length - 1 && ks[j + 1] <= k) j++; const a = ks[j], b = ks[Math.min(ks.length - 1, j + 1)]; v[k] = k <= ks[0] ? cor[ks[0]] : k >= ks[ks.length - 1] ? cor[ks[ks.length - 1]] : a === b ? cor[a] : cor[a] + ((cor[b] - cor[a]) * (k - a)) / (b - a); } const sm = gauss1(v, n, 1, 0.045 / dt); for (let k = 0; k < n; k++) S[k].root[1] -= sm[k] / body.hipY; }
  // 2) 자리: 디딤마다 가운데 값에 붙인다
  const locks = [], R = Math.max(2, Math.round(ramp / dt));
  for (const s of ['L', 'R']) for (const w of ['ball', 'heel']) for (const [a, b] of plants[s][w]) { const P = []; for (let k = a; k <= b; k++) P.push(pt(s, k, w)); locks.push({ s, w, a, b, at: [med(P.map((q) => q[0])), 0, med(P.map((q) => q[2]))], P0: P[0], P1: P[P.length - 1] }); }
  const base = S.map((q, k) => ({ L: { ball: pt('L', k, 'ball'), heel: pt('L', k, 'heel') }, R: { ball: pt('R', k, 'ball'), heel: pt('R', k, 'heel') } }));
  for (let k = 0; k < n; k++) {
    const goals = [];
    for (const s of ['L', 'R']) for (const w of ['ball', 'heel']) {
      let best = null; for (const l of locks) if (l.s === s && l.w === w) { const u = k < l.a ? 1 - (l.a - k) / R : k > l.b ? 1 - (k - l.b) / R : 1; if (u > 0 && (!best || u > best.u)) best = { u, l }; }
      const B = base[k][s][w];
      if (best) { const { u, l } = best, m = A.smooth(u), ref = k < l.a ? l.P0 : k > l.b ? l.P1 : B, d = V.sub(l.at, ref); goals.push({ bone: 'foot' + s, local: SOLE[w](s), pos: V.add(B, V.mul(d, m)), w: w === 'heel' ? 0.6 : 1, chain: ['leg' + s, 'ankle' + s] }); }
      else if (B[1] < 0.004) goals.push({ bone: 'foot' + s, local: SOLE[w](s), pos: [null, 0.004, null], min: 'y', w: 0.8, chain: ['leg' + s, 'ankle' + s] });
    }
    A.solve(body, S[k], goals, { iters: 10 });
    for (const s of ['L', 'R']) flatToe(body, S[k], s);
  }
  return S;
}
/** 몸통(등 · 엉덩이 · 어깨 · 머리)이 바닥 밑으로 들어간 만큼 몸을 부드럽게 든다. 돌려주는 값 = 가장 많이 든 높이 m */
export function liftTrunk(body, S, dt) {
  const n = S.length, need = new Float32Array(n); let mx = 0;
  for (let k = 0; k < n; k++) { const { X, p } = body.fk(S[k].J, S[k].root); let m = 0; for (const [b, l] of A.GROUND.trunk) m = Math.min(m, p[b][1] + qv(X[b], l)[1]); need[k] = -m; mx = Math.max(mx, -m); }
  if (mx < 0.002) return 0; const w = Math.max(1, Math.round(0.05 / dt)), d = new Float32Array(n); for (let k = 0; k < n; k++) for (let i = -w; i <= w; i++) d[k] = Math.max(d[k], need[Math.max(0, Math.min(n - 1, k + i))]);
  const g = gauss1(d, n, 1, 0.025 / dt); for (let k = 0; k < n; k++) S[k].root[1] += Math.max(g[k], need[k]) / body.hipY; return mx;
}
const LIMBS = ['foot', 'hand', 'forearm', 'leg'].flatMap((b) => ['L', 'R'].map((s) => { const g = b === 'foot' ? ['foot' + s, 'toe' + s] : [b + s]; return { b: b + s, pts: A.GROUND.limb.filter(([q]) => g.includes(q)), hold: b === 'foot' ? [SOLE.ball(s), SOLE.heel(s)] : [b === 'hand' ? [0, -0.08, 0] : [0, 0, 0]] }; }));
/**
 * 땅 밑으로 들어간 발 · 손 · 팔꿈치 · 무릎을 그 앞뒤까지 부드럽게 들어 올린다 (들어간 프레임만 올리면 관절이 툭 튄다).
 * 두 발이 함께 깊이 들어가면 먼저 골반을 올린다. hold(k) = 그 프레임에서 함께 지킬 IK 목표 (author.mjs 의 접촉 · 디딤). 돌려주는 값 = 가장 깊던 자리 m
 */
export function clearGround(body, S, dt, { hold = null, eps = 0.003 } = {}) {
  const n = S.length; let worst = 0;
  const need = (g) => { const d = new Float32Array(n); for (let k = 0; k < n; k++) { const { X, p } = body.fk(S[k].J, S[k].root); let m = 0; for (const [b, l] of g.pts) m = Math.min(m, p[b][1] + qv(X[b], l)[1]); d[k] = m < -eps ? -m : 0; } return d; };
  const env = (d, w, s) => { const o = new Float32Array(n); for (let k = 0; k < n; k++) for (let i = -w; i <= w; i++) o[k] = Math.max(o[k], d[Math.max(0, Math.min(n - 1, k + i))]); const g = gauss1(o, n, 1, s); for (let k = 0; k < n; k++) o[k] = Math.max(g[k], d[k]); return o; };
  const w = Math.max(1, Math.round(0.04 / dt)), sg = 0.02 / dt, feet = LIMBS.slice(0, 2);
  { const a = need(feet[0]), b = need(feet[1]), m = a.map((v, k) => Math.max(0, Math.min(v, b[k]) - 0.01)); if (m.some((v) => v > 0)) { const e = env(m, w * 2, sg * 2); for (let k = 0; k < n; k++) S[k].root[1] += e[k] / body.hipY; } }
  for (let pass = 0; pass < 3; pass++) {
    const act = LIMBS.map((g) => ({ g, d: need(g) })).filter((x) => x.d.some((v) => v > 0)); if (!act.length) break; for (const x of act) { x.e = env(x.d, w, sg); for (const v of x.d) worst = Math.max(worst, v); }
    for (let k = 0; k < n; k++) { const on = act.filter((x) => x.e[k] > 0.0005); if (!on.length) continue; const f = body.fk(S[k].J, S[k].root), up = new Map(on.map((x) => [x.g.b, x.e[k]])), goals = (hold?.(k) ?? []).map((q) => (up.has(q.bone) && /^(hand|forearm)/.test(q.bone) && q.pos?.[1] != null ? { ...q, pos: [q.pos[0], q.pos[1] + up.get(q.bone), q.pos[2]] } : q)); for (const { g, e } of on) for (const l of g.hold) { const q = V.add(f.p[g.b], qv(f.X[g.b], l)); goals.push({ bone: g.b, local: l, pos: [q[0], q[1] + e[k] + 0.001, q[2]], w: 1.5, chain: A.chainOfLimb(g.b) }); } A.solve(body, S[k], goals, { iters: 10 }); }
    for (const s of S) for (const sd of ['L', 'R']) flatToe(body, s, sd);
  }
  return worst;
}
/** 뒤꿈치가 들리면 발가락 마디를 바닥에 눕힌다 (땅 가까이에서만) */
export function flatToe(body, s, side) {
  const { X, p } = body.fk(s.J, s.root), f = X['foot' + side], z = qv(f, [0, 0, 1]), ball = V.add(p['foot' + side], qv(f, SOLE.ball(side))); if (ball[1] > 0.09) return;
  const up = (Math.asin(Math.max(-1, Math.min(1, -z[1]))) * 180) / Math.PI; if (up <= 2) return;   // 발끝이 내려간 각
  const w = 1 - A.smooth((ball[1] - 0.02) / 0.07), a = Math.min(52, up) * w, cur = A.dec(s.J['toe' + side])[0]; s.J['toe' + side] = qx(Math.min(cur * (1 - w), 0) - a);
}

// ───────────────────────── 자르기 · 저장 ─────────────────────────
/** {S, dt} 를 다른 간격으로 다시 뽑는다: 시각 함수 src(t) 로 (시간 휘기에도 쓴다) */
export function resampleS(S, dt, dur, fps, src = (t) => t) {
  const n = Math.max(2, Math.round(dur * fps) + 1), out = [];
  for (let i = 0; i < n; i++) { const x = Math.max(0, Math.min(S.length - 1, src(Math.min(dur, i / fps)) / dt)), a = Math.min(S.length - 2, Math.floor(x)), u = x - a, J = {}; for (const k of C.KEYS) J[k] = qslerp(S[a].J[k], S[a + 1].J[k], u); out.push({ J, root: V.lerp(S[a].root, S[a + 1].root, u) }); }
  return out;
}
/** 녹화의 [from, to] 초 → {S, dt} (원본 fps 그대로, 첫 골반이 수평 원점) */
export function cutTake(id, from = 0, to = 1e9, o = {}) {
  const c = convert(id, o), a = Math.max(0, Math.round(from / c.dt)), b = Math.min(c.n - 1, Math.round(to / c.dt)), S = c.S.slice(a, b + 1).map((s) => ({ J: { ...s.J }, root: [...s.root] }));
  const x0 = S[0].root[0], z0 = S[0].root[2]; for (const s of S) { s.root[0] -= x0; s.root[2] -= z0; } return { S, dt: c.dt, name: c.name, id };
}
/** 몸 전체를 Y 축으로 돌린다 (도, + = 왼쪽으로). 수평 원점 둘레로 */
export function yawS(S, deg) { const q = qy(deg); for (const s of S) { s.J.hips = qn(qm(q, s.J.hips)); s.root = qv(q, s.root); } return S; }
export function mirrorS(S) { const m = (q) => [q[0], -q[1], -q[2], q[3]]; return S.map((s) => { const J = {}; for (const k of C.KEYS) J[k] = m(s.J[C.swapLR(k)]); return { J, root: [-s.root[0], s.root[1], s.root[2]] }; }); }
/** 골반이 보는 쪽(도, 0 = +Z, + = 왼쪽) */
/** 몸이 보는 쪽(도, + = 왼쪽). 바로 섰을 때는 골반의 앞, 엎드리거나 뒤집혔을 때는 골반의 왼쪽 축으로 잰다(엎드리면 머리 쪽) */
export const facing = (s) => { const x = qv(s.J.hips, [1, 0, 0]), z = qv(s.J.hips, [0, 0, 1]), up = qv(s.J.hips, [0, 1, 0])[1], a = V.norm([z[0], 0, z[2]]), b = V.norm([-x[2], 0, x[0]]), u = A.smooth((0.9 - up) / 0.25) * A.smooth((Math.hypot(x[0], x[2]) - 0.35) / 0.25), p = Math.atan2(a[0], a[2]), d = Math.atan2(b[0], b[2]) - p, e = Math.atan2(Math.sin(d), Math.cos(d)); return ((p + e * u) * 180) / Math.PI; };
/** 골반에서 발이 뻗은 쪽(도) */
const footDir = (s, side) => { const { p } = refBody().fk(s.J, s.root), v = V.sub(p['foot' + side], p.hips); return (Math.atan2(v[0], v[2]) * 180) / Math.PI; };
export function saveTake(name, S, fps, extra = {}, dir = TAKES) { const F = refBody().toFrames(S, 1 / fps), j = C.framesToJSON(F, { id: name, name, ...extra }); fs.mkdirSync(dir, { recursive: true }); const f = path.join(dir, name + '.json'), t = f + '.tmp' + process.pid; fs.writeFileSync(t, JSON.stringify(j)); fs.renameSync(t, f); return f; }

// ───────────────────────── 명령 ─────────────────────────
async function main() {
  const { args, opt } = C.opts(), [cmd, id] = args, num = (k, d) => (opt[k] != null ? Number(opt[k]) : d);
  const OUT = path.join(C.HK, '.work/mocap');
  if (cmd === 'list') { const metaF = path.join(DL, '..', 'meta.jsonl'), M = new Map(fs.existsSync(metaF) ? fs.readFileSync(metaF, 'utf8').trim().split('\n').map((l) => JSON.parse(l)).map((x) => [x.id.split('-')[0], x]) : []); for (const f of fs.readdirSync(DL).filter((x) => /\.glb$/.test(x)).sort((a, b) => a.localeCompare(b, 'en', { numeric: true }))) { const k = f.slice(0, -4), m = M.get(k); console.log(k.padEnd(8), String(m?.seconds ?? '').padStart(7), m?.title ?? '', '|', m?.subject_summary ?? ''); } return; }
  if (cmd === 'board') {   // 한 장에 여러 개: 한 줄 = 녹화나 조각 하나  (이름[:시작[:끝[:보는각]]])
    const { Sheet, Doll } = await import('./softview.mjs'), rows = args.slice(1), N = num('cols', 16), sh = new Sheet(N, rows.length, num('w', 100), num('h', 118)), doll = new Doll(GENERIC), B = refBody(), P = new C.CPose();
    rows.forEach((spec, r) => {
      const [nm, a, b, yw] = spec.split(':'), f = RAWS().map((d) => path.join(d, nm + '.json')).find((x) => fs.existsSync(x)); let S, dt; if (f) { const F = C.framesFromJSON(C.readJSON(f)); S = B.fromFrames(F); dt = F.dt; } else ({ S, dt } = convert(nm));
      const dur = (S.length - 1) * dt, t0 = a ? +a : 0, t1 = b ? Math.min(+b, dur) : dur, yaw = yw ? +yw : num('yaw', -60);
      for (let i = 0; i < N; i++) { const t = t0 + ((t1 - t0) * i) / Math.max(1, N - 1), s = S[Math.min(S.length - 1, Math.round(t / dt))], h = V.mul(s.root, B.hipY); doll.pose(C.poseAt(B.toFrames([s], 1 / 30), 0, P)); sh.begin({ yaw, pitch: num('pitch', 8), look: [h[0], Math.max(0.92, h[1] + B.hipY - 0.35), h[2]], span: num('span', 2.35) }); sh.floor(h[0], h[2], 1); doll.draw(sh); sh.end(i, r, { sub: t.toFixed(2), label: i ? '' : nm }); }
    });
    console.log(sh.save(path.resolve(opt.out ?? path.join(OUT, 'board.png')))); return;
  }
  if (cmd === 'cutall') {
    const { CUTS } = await import('./cuts.mjs'), dir = opt.out ? path.resolve(opt.out) : path.join(DL, '../raw'); let n = 0, by = 0; const r3 = (v) => Math.round(v * 1000) / 1000;
    for (const [name, take, a, b, fps, front, marks, note] of CUTS) { if (id && !name.startsWith(id)) continue; const t = cutTake(take, a, b), S = t.S, z = S[S.length - 1].root, yaw = front === 'go' ? (Math.atan2(z[0], z[2]) * 180) / Math.PI : typeof front === 'number' ? -front : front[0] === 'f' ? footDir(S[Math.round((parseFloat(front.slice(4)) - a) / t.dt)], front[2]) : facing(S[Math.max(0, Math.min(S.length - 1, Math.round((parseFloat(front.slice(2)) - a) / t.dt)))]); yawS(S, -yaw);
      const dur = Math.min(b - a, (S.length - 1) * t.dt), R2 = resampleS(S, t.dt, dur, fps), f = saveTake(name, R2, fps, { from: `${take} ${t.name}`, srcHip: refBody().hipY, cut: [a, b], marks: Object.fromEntries(Object.entries(marks).map(([k, v]) => [k, r3(v - a)])), note }, dir); n++; by += fs.statSync(f).size; }
    console.log(`${dir} 에 ${n}개 · ${(by / 1e6).toFixed(1)} MB`); return;
  }
  if (!id) { console.error('쓰는 법: mocap.mjs list | sheet | proof | info | cut <번호> …  (파일 맨 위 설명)'); process.exit(2); }
  const { Sheet, Doll } = await import('./softview.mjs'), c = convert(id), dur = (c.n - 1) * c.dt, from = num('from', 0), to = Math.min(dur, num('to', dur)), body = refBody();
  const frames = (ts) => { const S = ts.map((t) => { const x = Math.max(0, Math.min(c.n - 1, Math.round(t / c.dt))); return { J: c.S[x].J, root: [...c.S[x].root], x }; }); return S; };
  if (cmd === 'sheet') {
    const step = num('step', Math.max(0.1, (to - from) / 47)), n = Math.min(120, Math.floor((to - from) / step + 1e-6) + 1), cols = num('cols', 12), W = num('w', 130), H = num('h', 170), sh = new Sheet(Math.min(cols, n), Math.ceil(n / cols), W, H), doll = new Doll(GENERIC), P = new C.CPose();
    const S = frames(Array.from({ length: n }, (_, i) => from + i * step)), F = body.toFrames(S, step);
    for (let i = 0; i < n; i++) { const hx = S[i].root[0] * body.hipY, hy = (1 + S[i].root[1]) * body.hipY, hz = S[i].root[2] * body.hipY; doll.pose(C.poseAt(F, i, P)); const fy = opt.follow ? facing(S[i]) : 0; sh.begin({ yaw: num('yaw', -60) + fy, pitch: num('pitch', 8), look: [hx, Math.max(0.85, hy - 0.15), hz], span: num('span', 2.3) }); sh.floor(hx, hz, 1.2); doll.draw(sh); sh.end(i % cols, Math.floor(i / cols), { sub: (from + i * step).toFixed(2), label: i ? '' : id }); }
    console.log(sh.save(opt.out ? path.resolve(opt.out) : path.join(OUT, `sheet_${id}.png`)), `${n}칸 · ${dur.toFixed(2)}초`); return;
  }
  if (cmd === 'proof') {   // 원본 막대 사람(주황) + 우리 뼈대(파랑) — 골반 가운데를 맞춰 겹친다
    const n = num('n', 8), W = num('w', 230), H = num('h', 290), sh = new Sheet(n, 2, W, H), S = frames(Array.from({ length: n }, (_, i) => from + ((to - from) * i) / Math.max(1, n - 1))), T = c.T;
    const doll = new Doll(GENERIC), P = new C.CPose(), F = body.toFrames(S, 1);
    for (let i = 0; i < n; i++) for (const [r, yaw] of [[0, num('yaw', -60)], [1, num('yaw', -60) + 90]]) {
      const { p } = body.fk(S[i].J, S[i].root), sc = c.scale, src = c.fr[S[i].x].P.map((q) => [q[0] * sc, (q[1] - c.floorA) * sc + body.rest.footL[1], q[2] * sc]);
      sh.begin({ yaw, pitch: 6, look: [p.hips[0], Math.max(0.85, p.hips[1] - 0.12), p.hips[2]], span: num('span', 2.3) }); sh.floor(p.hips[0], p.hips[2], 1.2);
      if (opt.body) doll.pose(C.poseAt(F, i, P)).draw(sh);
      for (const k of C.KEYS) if (A.PARENT[k]) sh.line(p[A.PARENT[k]], p[k], 0.03, /R$/.test(k) ? [30, 70, 200] : [90, 150, 240], !!opt.body);
      T.names.forEach((nm, j) => { if (T.par[j] >= 0 && !/thumb|fingers/.test(nm)) sh.line(src[T.par[j]], src[j], 0.012, [240, 120, 20], true); });
      sh.end(i, r, { sub: (S[i].x * c.dt).toFixed(2) + 's', label: i ? '' : id + (r ? '' : ' src orange / ours blue') });
    }
    console.log(sh.save(opt.out ? path.resolve(opt.out) : path.join(OUT, `proof_${id}.png`))); return;
  }
  if (cmd === 'info') {
    const a = Math.round(from / c.dt), b = Math.round(to / c.dt), S = c.S.slice(a, b + 1), F = body.toFrames(S, c.dt), J = C.fk(F, body.rig), tt = (k) => ((k + a) * c.dt).toFixed(2);
    console.log(`${id} ${c.name} ${dur.toFixed(2)}초 · 크기 ×${c.scale.toFixed(3)}`);
    for (const s of ['L', 'R']) console.log(` 디딤 ${s}: 발볼 ${c.plants[s].ball.filter((r) => r[1] >= a && r[0] <= b).map((r) => (r[0] * c.dt).toFixed(2) + '–' + (r[1] * c.dt).toFixed(2)).join(' ')}`);
    for (const l of ['footR', 'footL', 'handR', 'handL', 'head']) { const { s } = C.velocity(C.limbTrack(J, l), F.n, F.dt), mx = Math.max(...s); console.log(` ${l.padEnd(6)} 가장 빠름 ${mx.toFixed(1)} m/s @${tt(s.indexOf(mx))}  봉우리 ${C.peaks(s, mx * 0.6, Math.round(0.12 / c.dt)).map((k) => tt(k) + '(' + s[k].toFixed(1) + ')').join(' ')}`); }
    let hi = 0; for (let k = 0; k < F.n; k++) if (J.hips[k * 3 + 1] > J.hips[hi * 3 + 1]) hi = k; console.log(` 골반 가장 높음 ${J.hips[hi * 3 + 1].toFixed(2)} m @${tt(hi)} · 이동 (${((F.root[(F.n - 1) * 3] - F.root[0]) * body.hipY).toFixed(2)}, ${((F.root[(F.n - 1) * 3 + 2] - F.root[2]) * body.hipY).toFixed(2)}) m · 보는 쪽 ${facing(S[0]).toFixed(0)}° → ${facing(S[S.length - 1]).toFixed(0)}°`);
    for (const r of C.detectAir(F, J, { lift: 0.06, minFrames: Math.round(0.1 / c.dt) })) console.log(` 뜀 ${r.takeoff == null ? '…' : tt(r.takeoff)} – ${r.land == null ? '…' : tt(r.land)}`);
    return;
  }
  if (cmd === 'cycles') {   // 달리기 · 걷기에서 고리로 쓰기 좋은 한 바퀴(왼발 · 오른발 한 번씩) 찾기
    const S = c.S, dt = c.dt, a0 = Math.round(from / dt), b0 = Math.round(to / dt), lo = Math.round(num('min', opt.half ? 0.16 : 0.34) / dt), hi = Math.round(num('max', opt.half ? 0.65 : 1.3) / dt), W8 = { hips: 2, uplegL: 2, uplegR: 2, legL: 1.5, legR: 1.5, footL: 0.8, footR: 0.8, armL: 1, armR: 1, forearmL: 0.7, forearmR: 0.7, spine: 1, spine1: 1, spine2: 1 };
    const Y = S.map((s) => facing(s)), J = S.map((s, k) => ({ ...s.J, hips: qm(qy(-Y[k]), s.J.hips) })), ang = (p, q) => 2 * Math.acos(Math.min(1, Math.abs(p[0] * q[0] + p[1] * q[1] + p[2] * q[2] + p[3] * q[3]))) * 57.3, Jm = opt.half ? mirrorS(J.map((j) => ({ J: j, root: [0, 0, 0] }))).map((s) => s.J) : null, dif = (a, b, half = !!opt.half) => { let e = 0, w = 0; for (const k in W8) { e += ang(J[a][k], (half ? Jm : J)[b][k]) * W8[k]; w += W8[k]; } return e / w + Math.abs(S[a].root[1] - S[b].root[1]) * body.hipY * 100; }, out = [];
    for (let a = a0; a + lo <= b0; a++) for (let b = a + lo; b <= Math.min(b0, a + hi); b++) { let e = dif(a, b), m = 1; if (e > 22) continue; for (const d of [-3, 3]) if (a + d >= 0 && b + d < S.length && a + d < S.length && b + d >= 0) { e += dif(a + d, b + d); m++; } e /= m; let mv = 0; for (let k = a; k < b; k += 4) mv = Math.max(mv, dif(a, k, false)); if (mv < 12) continue; const x = (S[b].root[0] - S[a].root[0]) * body.hipY, z = (S[b].root[2] - S[a].root[2]) * body.hipY; out.push({ a, b, e, d: Math.hypot(x, z), turn: ((Y[b] - Y[a] + 540) % 360) - 180, dir: ((Math.atan2(x, z) * 57.3 - Y[a] + 540) % 360) - 180 }); }
    out.sort((p, q) => p.e - q.e); const got = []; for (const o of out) { if (got.some((g) => Math.abs(g.a - o.a) < 5 && Math.abs(g.b - o.b) < 8)) continue; got.push(o); if (got.length >= num('top', 6)) break; }
    for (const o of got) console.log(` ${(o.a * dt).toFixed(3)} – ${(o.b * dt).toFixed(3)}  ${((o.b - o.a) * dt).toFixed(3)}초 · ${o.d.toFixed(2)} m · ${(o.d / ((o.b - o.a) * dt)).toFixed(2)} m/s · 이음매 ${o.e.toFixed(1)}° · 도는 각 ${o.turn.toFixed(0)}° · 가는 쪽 ${o.dir.toFixed(0)}° (몸 기준)`); if (!got.length) console.log(' 한 바퀴가 없습니다 (짧은 녹화: loop:{sym:true} 로 반 바퀴를 거울로 잇기)'); return;
  }
  if (cmd === 'cut') {
    if (!opt.as) { console.error('--as=이름 이 필요합니다'); process.exit(2); } const fps = num('fps', 30), t = cutTake(id, from, to); let S = t.S; if (opt.mirror) S = mirrorS(S);
    if (opt.yaw != null) yawS(S, opt.yaw === 'auto' ? -facing(S[Math.round(num('at', 0) / t.dt)] ?? S[0]) : Number(opt.yaw)); const R2 = resampleS(S, t.dt, to - from, fps);
    console.log(saveTake(opt.as, R2, fps, { from: `${id} ${t.name}`, srcHip: refBody().hipY, cut: [from, +to.toFixed(3)], ...(opt.mirror ? { mirrored: true } : {}) }, opt.out ? path.resolve(opt.out) : TAKES), `${R2.length}프레임 ${fps}fps`); return;
  }
  console.error('모르는 명령: ' + cmd); process.exit(2);
}
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) await main();
void qbasis;
