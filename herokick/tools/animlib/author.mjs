// 풍운축구 animlib — 동작 짓기: 바탕(사람의 녹화 · 있던 클립) + 사람 말로 된 키 자세 + IK 목표 → 게임 클립. 쓰는 법은 AUTHOR.md
//   node tools/animlib/author.mjs all                      authored/*.mjs 의 모든 클립(이름이 _ 로 시작하는 파일은 빼고)을 만들어 묶음 GLB 와 index.json 에 넣는다 (다른 클립은 그대로)
//   node tools/animlib/author.mjs build <이름|파일> …        그 클립(들)만
//   node tools/animlib/author.mjs strip <이름|파일> … [--n=12 --bodies=small,tall,broad,yi_sunsin --out=폴더 --from= --to= --zoom]   만들지 않고 연속 사진만 (정의에서 바로). index 에만 있는 이름이면 그 클립을 그린다
//   node tools/animlib/author.mjs try <이름|파일> …          보고 + 연속 사진 (묶음에 쓰지 않는다 — 고치는 동안은 이것)
//   node tools/animlib/author.mjs list | takes              지은 클립 · 바탕으로 쓸 수 있는 녹화 조각
// 순서: 바탕 자르기 · 시간 휘기 · 잇기 → 앞 맞추기 → 자리 맞추기 → over(부위 바꿔 끼우기) → spin → keys → arms → rootY · jump → 한계 → 디딤 · 목표 IK → 바닥 → 한계 → 검사 → 쓰기
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import * as C from './core.mjs';
import * as A from './anat.mjs';
import * as M from './mocap.mjs';

const { V, qm, qc, qn, qv, qx, qy, qz, qax, qslerp, qlog, qexp, qbasis, D2R } = A;
export const WF = 60;                 // 짓는 동안의 간격. 저장은 30fps + 타격 앞뒤만 60fps
export const BALL_R = 0.11;           // 공 반지름 (src/data/balance.js)
const DEFS = path.join(C.HK, 'tools/animlib/authored'), OUT = path.join(C.HK, '.work/author');
const body = () => M.refBody();
const r2 = (v) => +v.toFixed(2), r3 = (v) => +v.toFixed(3), F_ = (t) => Math.round(t * WF);

// ───────────────────────── 앉힌 자세 (base.pose) ─────────────────────────
const both = (o) => { const r = {}; for (const [k, v] of Object.entries(o)) if (A.CHAN[k]) r[k] = v; else { r[k + 'L'] = v; r[k + 'R'] = v; } return r; };
export const POSES = {
  stand: both({ armAbd: 11, armFlex: 4, elbow: 20, wrist: 8, hipFlex: 5, knee: 9, ankle: -4, footOut: 9, hipAbd: 3, spineBend: 3, shrug: 0 }),
  ready: both({ armAbd: 30, armFlex: 22, elbow: 62, wrist: 6, hipFlex: 42, hipAbd: 13, knee: 48, ankle: -20, footOut: 10, spineBend: 14, neckBend: -20, pitch: 14 }),   // 골키퍼 기본 자세
};
/** 통로의 값들 → 한 자세 */
export function poseOf(ch) {
  const E = Object.fromEntries(C.KEYS.map((k) => [k, [0, 0, 0]])); for (const [n, v] of Object.entries(ch)) for (const [b, c, sg, w] of A.CHAN[n] ?? bad(`모르는 통로 ${n}`)) E[b][c] += sg * w * v;
  const J = {}; for (const k of C.KEYS) J[k] = A.compOf(k, E[k]); return { J, root: [0, 0, 0] };
}
const bad = (m) => { throw new Error(m); };

// ───────────────────────── 바탕 읽기 ─────────────────────────
let index_ = null; const readIndex = () => (index_ ??= C.readJSON(path.join(C.DIRS.clips, 'index.json')) ?? bad('assets/clips/index.json 이 없습니다'));
const groups_ = new Map();
/** 이미 있는 게임 클립의 프레임 (alias · mirror 를 풀어서) */
export function gameClip(name, fps = WF) {
  const idx = readIndex(); let e = idx.clips.find((c) => c.n === name), mir = false; if (!e) bad(`index.json 에 없는 클립: ${name}`);
  while (e.alias || e.mirror) { if (e.mirror) mir = !mir; const n = e.alias ?? e.mirror; e = idx.clips.find((c) => c.n === n) ?? bad(`대상이 없음: ${n}`); }
  const g = idx.groups.find((x) => x.g === e.g); if (!groups_.has(g.g)) groups_.set(g.g, C.readGroup(path.join(C.DIRS.clips, g.file)).clips);
  const F = C.framesFromClip(groups_.get(g.g)[e.n], fps); return mir ? C.mirror(F) : F;
}
const usedTakes = new Map(), takeFile = (n) => { for (const d of M.RAWS()) { const f = path.join(d, n + '.json'); if (fs.existsSync(f)) { usedTakes.set(n, f); return f; } } return null; };
/** 이웃 raw 폴더에서 읽은 조각을 tools/animlib/takes 에 넣어 둔다 (이 나무만으로 다시 지을 수 있게) */
function keepTakes() { let n = 0; fs.mkdirSync(M.TAKES, { recursive: true }); for (const [k, f] of usedTakes) { const to = path.join(M.TAKES, k + '.json'); if (fs.existsSync(to) || path.resolve(f) === path.resolve(to)) continue; fs.copyFileSync(f, to + '.tmp'); fs.renameSync(to + '.tmp', to); n++; } return n; }
function loadBase(b) {
  if (b.take) { const f = takeFile(b.take) ?? bad(`녹화 조각이 없습니다: ${b.take} (tools/animlib/takes)`), F = C.framesFromJSON(C.readJSON(f)); return { S: body().fromFrames(F), dt: F.dt, name: b.take }; }
  if (b.mocap) { const c = M.cutTake(b.mocap); return { S: c.S, dt: c.dt, name: b.mocap }; }
  if (b.clip) { const F = gameClip(b.clip); return { S: body().fromFrames(F), dt: F.dt, name: b.clip }; }
  if (b.lib != null) { const j = C.readJSON(path.join(C.DIRS.raw, String(b.lib), 'raw.json')) ?? bad(`raw.json 이 없습니다: ${b.lib} (환경 변수 ANIMLIB_RAW)`), F = C.framesFromJSON(j); return { S: body().fromFrames(F), dt: F.dt, name: 'lib ' + b.lib }; }
  if (b.pose) { const p = typeof b.pose === 'string' ? POSES[b.pose] ?? bad(`모르는 자세 ${b.pose}`) : both(b.pose), n = F_(b.dur ?? 1) + 1; const s = poseOf(p); return { S: Array.from({ length: n }, () => ({ J: { ...s.J }, root: [0, 0, 0] })), dt: 1 / WF, name: 'pose', still: true }; }
  return bad('base 에 take · mocap · clip · lib · pose 가운데 하나를 적습니다');
}
/** 한 토막 → WF 간격의 {S, rate(원본 초/클립 초)} */
function segment(b) {
  const L = loadBase(b); let S = L.S; const dur0 = (S.length - 1) * L.dt; if (b.mirror) S = M.mirrorS(S);
  let w = b.warp, cut = b.cut; if (!w) { const [a, z] = cut ?? [0, dur0]; w = b.rev ? [[z, 0], [a, z - a]] : [[a, 0], [z, z - a]]; if (b.speed) w = w.map(([s, o]) => [s, o / b.speed]); } else if (b.speed) bad('warp 와 speed 는 함께 쓰지 않습니다');
  w = w.map(([s, o]) => [Math.max(0, Math.min(dur0, s)), o]); const off = w[0][1], f = A.curve(w.map(([s, o]) => [o - off, s]), true), dur = w[w.length - 1][1] - off;
  const n = F_(dur) + 1, out = M.resampleS(S, L.dt, (n - 1) / WF, WF, (t) => f(Math.min(dur, t))), rate = new Float32Array(n);
  for (let k = 0; k < n; k++) rate[k] = Math.max(0.15, Math.abs(f(Math.min(dur, (k + 0.5) / WF)) - f(Math.max(0, (k - 0.5) / WF))) * WF * (k === 0 || k === n - 1 ? 2 : 1));
  if (L.still) { let lo = 1e9; const { X, p } = body().fk(out[0].J, [0, 0, 0]); for (const s of ['L', 'R']) for (const q of ['ball', 'heel']) lo = Math.min(lo, p['foot' + s][1] + qv(X['foot' + s], M.SOLE[q](s))[1]); for (const s of out) s.root[1] = -lo / body().hipY; }
  if (b.stride) { const x0 = out[0].root[0], z0 = out[0].root[2]; for (const s of out) { s.root[0] = x0 + (s.root[0] - x0) * b.stride; s.root[2] = z0 + (s.root[2] - z0) * b.stride; } }
  return { S: out, rate, name: L.name, still: !!L.still };
}
const yawAbout = (S, deg, o) => { const q = qy(deg); for (const s of S) { s.J.hips = qn(qm(q, s.J.hips)); const v = qv(q, V.sub(s.root, o)); s.root = [o[0] + v[0], s.root[1], o[2] + v[2]]; } };
function joinSegments(list) {
  const segs = list.map(segment); let { S, rate } = segs[0]; S = S.map((s) => s); let R = Array.from(rate);
  for (let i = 1; i < segs.length; i++) {
    const b = list[i], g = segs[i], nb = Math.max(1, Math.min(S.length - 1, g.S.length - 1, F_(b.blend ?? 0.15))), m = nb >> 1, a = S.length - 1 - nb, P = S[a + m], Q = g.S[m];
    if (b.join !== 'keep') { yawAbout(g.S, M.facing(P) - M.facing(Q) + (b.yaw ?? 0), Q.root); const d = [P.root[0] - Q.root[0], 0, P.root[2] - Q.root[2]]; for (const s of g.S) s.root = V.add(s.root, d); }
    for (let k = 0; k <= nb; k++) { const u = A.smooth(k / nb), x = S[a + k], y = g.S[k], J = {}; for (const c of C.KEYS) J[c] = qslerp(x.J[c], y.J[c], u); S[a + k] = { J, root: V.lerp(x.root, y.root, u) }; R[a + k] = R[a + k] * (1 - u) + g.rate[k] * u; }
    for (let k = nb + 1; k < g.S.length; k++) { S.push(g.S[k]); R.push(g.rate[k]); }
  }
  return { S, rate: R, name: segs.map((s) => s.name).join(' + '), still: segs.every((s) => s.still) };
}

// ───────────────────────── 층 ─────────────────────────
/** 키 [[t, 값|"+값"|null], …] → 바탕에 더할 값의 곡선 (t) => 도. base(t) = 그 통로의 바탕 값 */
function offsetCurve(keys, base, { ease = 0.15, hold = false, dur }) {
  const K = [...keys].sort((a, b) => a[0] - b[0]).map(([t, v]) => [t, v == null ? 0 : typeof v === 'string' ? Number(v) : v - base(t)]);
  if (K.some((k) => !Number.isFinite(k[1]))) bad('키 값이 숫자가 아닙니다: ' + JSON.stringify(keys));
  const e = Array.isArray(ease) ? ease : [ease, ease];
  if (!hold && K[0][1] !== 0 && K[0][0] > 0) K.unshift([K[0][0] - e[0], 0]);
  const z = K[K.length - 1]; if (!hold && z[1] !== 0 && z[0] < dur) K.push([z[0] + e[1], 0]);
  return A.curve(K);
}
const dirName = { up: [0, 1, 0], down: [0, -1, 0], front: [0, 0, 1], back: [0, 0, -1], out: [1, 0, 0], in: [-1, 0, 0] };   // out = 그 팔의 바깥쪽
const UPPER = ['spine', 'spine1', 'spine2', 'neck', 'head', 'shoulderL', 'armL', 'forearmL', 'handL', 'shoulderR', 'armR', 'forearmR', 'handR'];
const PARTS = { upper: UPPER, arms: UPPER.slice(5), armL: UPPER.slice(5, 9), armR: UPPER.slice(9), trunk: UPPER.slice(0, 3), head: ['neck', 'head'], lower: ['uplegL', 'legL', 'footL', 'toeL', 'uplegR', 'legR', 'footR', 'toeR'], legL: ['uplegL', 'legL', 'footL', 'toeL'], legR: ['uplegR', 'legR', 'footR', 'toeR'] };
const ramp = (t, t0, t1, e0, e1) => Math.min(t < t0 ? A.smooth(1 - (t0 - t) / (e0 || 1e-6)) : 1, t > t1 ? A.smooth(1 - (t - t1) / (e1 || 1e-6)) : 1);
const ez = (e, d) => (Array.isArray(e) ? e : [e ?? d, e ?? d]);

function applyKeys(S, def, dur) {
  const all = {}; for (const [n, v] of Object.entries(def.keys ?? {})) { const o = Array.isArray(v) ? { k: v } : v; for (const m of A.CHAN[n] || /^root[XYZ]$/.test(n) ? [n] : [n + 'L', n + 'R']) { if (!A.CHAN[m] && !/^root[XYZ]$/.test(m)) bad(`모르는 통로 '${n}' — AUTHOR.md 의 표`); all[m] = o; } }
  const E = A.anglesOf(S), hy = body().hipY, n = S.length, touched = new Set();
  for (const [name, o] of Object.entries(all)) {
    if (/^root/.test(name)) { const c = 'XYZ'.indexOf(name[4]), g = (t) => { const k = Math.max(0, Math.min(n - 1, F_(t))); return S[k].root[c] * hy + body().rest.hips[c]; }, f = offsetCurve(o.k, g, { ease: o.ease ?? def.ease, hold: o.hold ?? def.hold, dur }); o._f = f; for (let k = 0; k < n; k++) S[k].root[c] += f(k / WF) / hy; continue; }
    const base = (t) => A.chanValue(E, name, Math.max(0, Math.min(n - 1, F_(t)))); o['f' + name] = offsetCurve(o.k, base, { ease: o.ease ?? def.ease, hold: o.hold ?? def.hold, dur });
  }
  for (const [name, o] of Object.entries(all)) if (!/^root/.test(name)) for (const [b, c, sg, w] of A.CHAN[name]) { touched.add(b); for (let k = 0; k < n; k++) E[b][k][c] += sg * w * o['f' + name](k / WF); }
  for (const b of touched) for (let k = 0; k < n; k++) S[k].J[b] = A.compOf(b, E[b][k]);
}
/** arms: {R: [[t, {raise, side, bend, fore, in, wrist}], …]} — 팔을 "어느 쪽으로 얼마나 들고 아래팔은 어느 쪽" 으로 적는다 */
function applyArms(S, def, dur) {
  const n = S.length;
  for (const sd of ['L', 'R']) {
    const o0 = def.arms?.[sd] ?? def.arms?.both; if (!o0) continue; const o = Array.isArray(o0) ? { k: o0 } : o0, sg = sd === 'L' ? 1 : -1, K = [...o.k].sort((a, b) => a[0] - b[0]), kk = (t) => Math.max(0, Math.min(n - 1, F_(t)));
    const trunkX = (s) => ['spine', 'spine1', 'spine2'].reduce((q, b) => qm(q, s.J[b]), s.J.hips), T = [];
    for (const [t, a] of K) {
      const s = S[kk(t)], tx = trunkX(s); if (a == null) { T.push([t, null]); continue; }
      const th = (a.raise ?? 0) * D2R, ph = (a.side ?? 90) * D2R; let d = [sg * Math.sin(th) * Math.sin(ph), -Math.cos(th), Math.sin(th) * Math.cos(ph)];
      let f = a.fore ?? (a.raise > 60 ? 'up' : 'front'); f = typeof f === 'string' ? f.split('+').reduce((v, x) => V.add(v, dirName[x] ?? bad('모르는 쪽: ' + x)), [0, 0, 0]) : f; f = [sg * f[0], f[1], f[2]];
      if (a.in === 'world') { const w = qc(tx), y = qy(M.facing(s)); d = qv(w, qv(y, d)); f = qv(w, qv(y, f)); }
      let z = V.sub(f, V.mul(d, V.dot(f, d))); if (V.len(z) < 0.15) { const g = Math.abs(d[2]) < 0.8 ? [0, 0, 1] : [0, 1, 0]; z = V.sub(g, V.mul(d, V.dot(g, d))); } z = V.norm(z);
      const y = V.mul(d, -1), X = qbasis(V.cross(y, z), y, z), e = Math.acos(Math.max(-1, Math.min(1, -d[1]))) * 57.3, up = Math.max(0, e - 60) * 0.24, sh = qm(qz(sg * up), qy(-sg * Math.max(-14, Math.min(20, d[2] * 18))));
      T.push([t, { sh, arm: X, bend: a.bend ?? 25, wrist: a.wrist ?? 8, rot: a.palm ?? 0 }]);
    }
    const e = ez(o.ease ?? def.ease, 0.15), Q = [];   // 키마다 바탕에서의 차이(회전 벡터)를 재고 매끈하게 잇는다
    const diff = (t, a) => { const s = S[kk(t)], sh0 = s.J['shoulder' + sd], arm0 = qm(sh0, s.J['arm' + sd]); if (!a) return new Array(12).fill(0); const f0 = A.dec(s.J['forearm' + sd]), h0 = A.dec(s.J['hand' + sd]); return [...qlog(qm(a.sh, qc(sh0))), ...qlog(qm(a.arm, qc(arm0))), -a.bend - f0[0], 0 - f0[1] * 0.6, sg * a.rot - f0[2], 0 - h0[0], -sg * a.wrist - h0[1], 0 - h0[2]]; };
    const D = T.map(([t, a]) => [t, diff(t, a)]), hold = o.hold ?? def.hold; const zero = new Array(12).fill(0);
    for (let i = 1; i < D.length; i++) for (const c of [0, 3]) { const p = D[i - 1][1], q = D[i][1], v = [q[c], q[c + 1], q[c + 2]], l = V.len(v); if (l > 1e-6) { const alt = V.mul(v, (l - 2 * Math.PI) / l); if (V.len(V.sub(alt, [p[c], p[c + 1], p[c + 2]])) < V.len(V.sub(v, [p[c], p[c + 1], p[c + 2]])) - 1e-6) { q[c] = alt[0]; q[c + 1] = alt[1]; q[c + 2] = alt[2]; } } }
    if (!hold && D[0][0] > 0) D.unshift([D[0][0] - e[0], zero]); if (!hold && D[D.length - 1][0] < dur) D.push([D[D.length - 1][0] + e[1], zero]);
    const cu = zero.map((_, c) => A.curve(D.map(([t, v]) => [t, v[c]])));
    for (let k = 0; k < n; k++) {
      const t = k / WF, v = cu.map((f) => f(t)), s = S[k], sh0 = s.J['shoulder' + sd], arm0 = qm(sh0, s.J['arm' + sd]), sh = qn(qm(qexp(v.slice(0, 3)), sh0)), ar = qn(qm(qexp(v.slice(3, 6)), arm0)), f0 = A.dec(s.J['forearm' + sd]), h0 = A.dec(s.J['hand' + sd]);
      s.J['shoulder' + sd] = sh; s.J['arm' + sd] = qn(qm(qc(sh), ar)); s.J['forearm' + sd] = A.comp([f0[0] + v[6], f0[1] + v[7], f0[2] + v[8]]); s.J['hand' + sd] = A.comp([h0[0] + v[9], h0[1] + v[10], h0[2] + v[11]]);
    }
  }
}

// ───────────────────────── 짓기 ─────────────────────────
const surfOf = (name) => A.surf(name) ?? (C.KEYS.includes(name) ? { bone: name, p: [0, 0, 0], n: [0, 0, 1] } : bad(`모르는 자리 '${name}' — AUTHOR.md 의 표`));
const defChain = (b) => (/^(foot|leg|toe|upleg)/.test(b) ? ['leg' + b.slice(-1), 'ankle' + b.slice(-1)] : /^(hand|forearm)/.test(b) ? ['arm' + b.slice(-1), 'wrist' + b.slice(-1)] : /^(head|neck)$/.test(b) ? ['neck', 'trunk'] : ['trunk']);
const point = (fk, sf, ball) => V.add(fk.p[sf.bone], qv(fk.X[sf.bone], ball ? V.add(sf.p, V.mul(sf.n, BALL_R / V.len(sf.n))) : sf.p));
/** 디딘 구간 찾기 (한 발의 발볼 · 뒤꿈치) — rate = 원본 초/클립 초 (늦춘 곳도 원본의 빠르기로 본다) */
function findPlants(tr, rate, th = 0.045, vmax = 0.55) {
  const n = tr.length, out = []; let a = -1;
  const ok = (k) => { const p = tr[Math.max(0, k - 1)], q = tr[Math.min(n - 1, k + 1)], v = (Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) * WF) / (k === 0 || k === n - 1 ? 1 : 2) / rate[k]; return tr[k][1] < th && v < vmax; };
  for (let k = 0; k <= n; k++) { if (k < n && ok(k)) { if (a < 0) a = k; } else if (a >= 0) { out.push([a, k - 1]); a = -1; } }
  for (let i = 1; i < out.length;) if (out[i][0] - out[i - 1][1] <= 3) { out[i - 1][1] = out[i][1]; out.splice(i, 1); } else i++;
  return out.filter((r) => r[1] - r[0] >= 2);
}
/** 방향 a 를 b 쪽으로 각의 u 만큼 돌린다 */
const turn = (a, b, u) => { const c = V.cross(a, b), l = V.len(c); if (l < 1e-5) return V.norm(V.lerp(a, b, u)); return qv(qax(V.mul(c, 1 / l), Math.atan2(l, V.dot(a, b)) * 57.29578 * u), a); };
const med = (a) => [...a].sort((x, y) => x - y)[a.length >> 1];

/** 정의 하나 → {def, S(모델 공간), W(세계 공간), removed, times, meta, report…} */
export function compose(def) {
  if (!/^[a-z][a-z0-9_]*$/.test(def.n ?? '')) bad(`이름 n 은 소문자 · 숫자 · _ : ${def.n}`);
  const B = body(), hy = B.hipY, warn = [], note = [], bases = Array.isArray(def.base) ? def.base : [def.base ?? bad(`${def.n}: base 가 없습니다`)], loop = !!def.loop;
  let { S, rate, name: src, still } = joinSegments(bases); def = still && def.hold == null ? { ...def, hold: true } : def;
  let n = S.length; if (!loop && (n - 1) % 2) { S.pop(); n--; } let dur = (n - 1) / WF;
  const at = (t) => Math.max(0, Math.min(n - 1, F_(t))), fkOf = (s) => B.fk(s.J, s.root);
  // ── 접촉 ──
  const ct = def.contact ? { ...def.contact } : null; let cs = null, ck = 0;
  let hands = null; if (ct) { if (ct.at === 'hands') { ct.at = 'palmR'; ct.limb ??= 'hands'; const w = (ct.wrap ?? 32) * D2R; hands = (s) => [s * -Math.sin(w), 0, Math.cos(w)]; } cs = surfOf(ct.at ?? bad(`${def.n}: contact.at 을 적습니다 (instepR …)`)); const t = Math.round(ct.t * WF) / WF; if (Math.abs(t - ct.t) > 1e-4) note.push(`접촉 시각을 ${ct.t} → ${r3(t)} 초로 맞춤 (1/60 초 눈금)`); ct.t = t; ck = at(t); if (ct.ball === 'auto') ct.ball = null; ct.dir = V.norm(ct.dir ?? [0, 0, 1]); }
  // ── 앞 맞추기 ──
  const hz = (v) => (Math.atan2(v[0], v[2]) * 180) / Math.PI; let face = def.face ?? (loop ? 'travel' : ct && /foot/.test(cs.bone) && !still ? 'strike' : still ? null : { t: 0, yaw: 0 });
  if (face === 'strike') { const a = point(fkOf(S[Math.max(0, ck - 1)]), cs, false), b = point(fkOf(S[Math.min(n - 1, ck + 1)]), cs, false), v = V.sub(b, a), y = hz(ct.dir) - hz(v); yawAbout(S, y, S[0].root); note.push(`차는 쪽을 앞에 맞춤 (몸을 ${y.toFixed(0)}° 돌림)`); }
  else if (face === 'travel') { const a = S[0].root, b = S[n - 1].root; yawAbout(S, -hz(V.sub(b, a)), S[0].root); }
  else if (typeof face === 'number') yawAbout(S, face, S[0].root);
  else if (face) yawAbout(S, (face.yaw ?? 0) - M.facing(S[at(face.t ?? 0)]), S[0].root);
  if (def.yaw) yawAbout(S, def.yaw, S[0].root);
  // ── 자리 맞추기 ──
  const pl = def.place ?? (ct?.ball && /foot|leg|head|spine/.test(cs.bone) ? 'contact' : 'start'); let mv = [0, 0, 0];
  if (pl === 'contact') { const p = point(fkOf(S[ck]), cs, true); mv = [(ct.ball[0] ?? p[0]) - p[0], 0, (ct.ball[2] ?? p[2]) - p[2]]; }
  else if (pl === 'start') mv = [-S[0].root[0] * hy, 0, -S[0].root[2] * hy];
  else { const f = fkOf(S[at(pl.t ?? 0)]), p = pl.at ? point(f, surfOf(pl.at), false) : f.p.hips, q = pl.pos ?? pl.hips ?? [0, 0]; mv = [q[0] - p[0], 0, q[q.length - 1] - p[2]]; }
  for (const s of S) s.root = V.add(s.root, V.mul(mv, 1 / hy));
  if (def.narrow != null && ct?.ball) for (const s of S) { const bx = (ct.ball[0] ?? 0) / hy; s.root[0] = bx + (s.root[0] - bx) * def.narrow; }   // 몸과 디딤발을 공 쪽으로 좁힌다 (공에서의 옆 거리 × narrow)
  // ── 순환: 처음과 끝을 잇고, 세 바퀴를 이어 풀고 가운데를 쓴다 ──
  let cyc = 0, adv = [0, 0, 0];
  if (loop) {
    let lo = typeof def.loop === 'object' ? def.loop : {}; if (lo.half) { ({ S, rate } = halfCycle(S, rate, hy)); lo = { ...lo, sym: true }; } ({ S, rate } = closeCycle(S, rate, lo, hy)); n = S.length; dur = (n - 1) / WF; cyc = n - 1; adv = V.sub(S[n - 1].root, S[0].root); adv[1] = 0;
    const T = []; for (let c = 0; c < 3; c++) for (let k = 0; k < cyc; k++) T.push({ J: { ...S[k].J }, root: V.add(S[k].root, V.mul(adv, c - 1)) }); T.push({ J: { ...S[0].J }, root: V.add(S[0].root, V.mul(adv, 2)) }); S = T; rate = [...rate.slice(0, cyc), ...rate.slice(0, cyc), ...rate.slice(0, cyc), rate[0]]; n = S.length;
  }
  const t0 = loop ? cyc : 0, periodic = (ks) => (loop && ks ? [-1, 0, 1].flatMap((c) => ks.map(([t, ...v]) => [t + (c * cyc) / WF, ...v])) : ks);
  const shift = (o) => (Array.isArray(o) ? { k: periodic(o) } : { ...o, k: periodic(o.k) }); const T0 = t0 / WF;   // 순환에서는 키의 시각도 세 바퀴로 되풀이한다
  const L = loop ? { ...def, keys: Object.fromEntries(Object.entries(def.keys ?? {}).map(([k, v]) => { const o = shift(v); o.k = o.k.map(([t, ...x]) => [t + T0, ...x]); return [k, { ...o, hold: true }]; })), arms: def.arms && Object.fromEntries(Object.entries(def.arms).map(([k, v]) => { const o = shift(v); o.k = o.k.map(([t, ...x]) => [t + T0, ...x]); return [k, { ...o, hold: true }]; })) } : def;
  const D = (n - 1) / WF, at3 = (t) => Math.max(0, Math.min(n - 1, F_(t) + t0));
  // ── 부위 바꿔 끼우기 ──
  for (const o of def.over ?? []) {
    const g = segment(o), bones = [].concat(o.bones ?? 'upper').flatMap((b) => PARTS[b] ?? (C.KEYS.includes(b) ? [b] : bad('모르는 부위 ' + b))), [a, z] = o.t ?? [0, dur], e = ez(o.ease, 0.15), gc = g.S.length - 1, w0 = o.w ?? 1;
    for (let k = 0; k < n; k++) { const t = (k - t0) / WF, tt = loop ? ((t % dur) + dur) % dur : t, w = (loop && !o.t ? 1 : ramp(tt, a, z, e[0], e[1])) * w0; if (w <= 0) continue; let i = F_(tt - (loop && !o.t ? 0 : a)); i = o.loop || loop ? ((i % gc) + gc) % gc : Math.max(0, Math.min(gc, i)); for (const b of bones) S[k].J[b] = qslerp(S[k].J[b], g.S[i].J[b], w); }
  }
  const S0 = S.map((q) => ({ J: { ...q.J } }));   // 고치기 전 (튀는 관절을 견줄 때)
  // ── 바탕의 디딤 (자세를 고치기 전의 자리에 발을 못 박는다) ──
  const base0 = S.map(fkOf), sole = (f, s, w) => V.add(f.p['foot' + s], qv(f.X['foot' + s], M.SOLE[w](s))), plants = [];
  const lockGoals = (def.goals ?? []).filter((g) => g.lock), over = (s, a, b) => lockGoals.some((g) => g.at === 'foot' + s && at3(g.lock[0]) <= b && at3(g.lock[1]) >= a);
  if (def.feet !== 'off') for (const s of ['L', 'R']) {
    const man = def.feet?.[s]; if (Array.isArray(man)) { for (const [a, b] of man) if (b > a) for (const w of ['ball', 'heel']) plants.push(mk(s, w, at3(a), at3(b))); continue; }
    if (still) { for (const w of ['ball', 'heel']) if (!over(s, 0, n - 1)) plants.push(mk(s, w, 0, n - 1)); continue; }
    for (const w of ['ball', 'heel']) for (const [a, b] of findPlants(base0.map((f) => sole(f, s, w)), rate, w === 'heel' ? 0.032 : 0.045)) if (!over(s, a, b)) plants.push(mk(s, w, a, b));
  }
  function mk(s, w, a, b, pos) { const P = []; for (let k = a; k <= b; k++) P.push(sole(base0[k], s, w)); return { s, w, a, b, at: pos ?? [med(P.map((p) => p[0])), 0, med(P.map((p) => p[2]))] }; }
  for (const g of lockGoals) {   // 손으로 적은 디딤: 자리 · 발끝 방향
    if (!/^foot[LR]$/.test(g.at)) bad('lock 은 footL · footR 에만 씁니다 (손은 t:[시작,끝] 과 pos)'); const s = g.at.slice(-1), a = at3(g.lock[0]), b = at3(g.lock[1]), m = (a + b) >> 1, bl = mk(s, 'ball', a, b).at, he = mk(s, 'heel', a, b).at; let c = V.lerp(bl, he, 0.45); const h = V.sub(bl, he), L0 = 0.175; if (g.pos) c = [g.pos[0] ?? c[0], 0, g.pos[1] ?? g.pos[2] ?? c[2]]; void m;
    const y = (g.yaw != null ? g.yaw : hz(h)) * D2R, d = [Math.sin(y), 0, Math.cos(y)]; plants.push(mk(s, 'ball', a, b, V.add(c, V.mul(d, L0 * 0.45)))); if (!g.toe) plants.push(mk(s, 'heel', a, b, V.add(c, V.mul(d, -L0 * 0.55)))); const e = ez(g.ease, 0.12); plants[plants.length - 1].e = e; plants[plants.length - (g.toe ? 1 : 2)].e = e;
  }
  // ── 몸 전체 돌리기 · 키 · 팔 · 높이 ──
  for (const o of def.spin ?? []) { const ax = { x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] }[o.axis] ?? o.axis, f = A.curve(o.keys.map(([t, v]) => [t + T0, v])); for (let k = 0; k < n; k++) S[k].J.hips = qn(qm(qax(ax, f(k / WF)), S[k].J.hips)); }
  applyKeys(S, L, D); applyArms(S, L, D);
  if (def.jump) for (const j of [].concat(def.jump)) { const a = at3(j.from), b = at3(j.to), ya = S[a].root[1], yb = S[b].root[1]; for (let k = a; k <= b; k++) { const u = (k - a) / (b - a); S[k].root[1] = ya + (yb - ya) * u + ((4 * (j.h ?? 0.4) * u * (1 - u)) / hy); } }
  // ── 한계 (바탕과 키) ──
  const overLim = {}, refs = {}; for (const s of S) A.limitPose(s.J, { mode: 'soft', over: overLim, refs });
  // ── 눈: 공 · 자리를 본다 ──
  const ballAt = (t) => ballPos(def, ct, t);
  for (const l of [].concat(def.look ?? [])) { const e = ez(l.ease, 0.18), t = [...(l.t ?? [0, dur])]; if (cs?.bone === 'head' && ct && (l.at ?? 'ball') === 'ball' && t[1] > ct.t - 0.14) { t[1] = ct.t - 0.14; e[1] = Math.min(e[1], 0.14); }   /* 이마로 칠 때는 공이 코앞에 오기 전에 눈길을 놓는다 (안 그러면 고개가 튄다) */ for (let k = 0; k < n; k++) { const tt = (k - t0) / WF, w = ramp(tt, t[0], t[1], e[0], e[1]) * (l.amount ?? 0.7); if (w <= 0) continue; const s = S[k], f = fkOf(s), eye = V.add(f.p.head, qv(f.X.head, [0, 0.1, 0.09])), q = l.at === 'ball' || !l.at ? ballAt(tt) : l.at; if (!q) continue; const d = V.norm(V.sub(q, eye)), z = V.norm(qv(f.X.head, [0, -(l.down ?? 0.12), 1])), ang = Math.acos(Math.max(-1, Math.min(1, V.dot(z, d)))) * 57.3, ax = V.cross(z, d); if (ang < 0.5 || V.len(ax) < 1e-4) continue; const tq = (part, bone) => { const pa = f.X[A.PARENT[bone]], R = qax(qv(qc(pa), ax), Math.min(70, ang) * w * part); s.J[bone] = qn(qm(R, s.J[bone])); }; tq(0.45, 'neck'); tq(0.55, 'head'); } }
  { const r = {}; for (const s of S) A.limitPose(s.J, { mode: 'soft', refs: r, keys: ['neck', 'head'] }); }
  // ── 목표 ──
  const goals = []; if (ct?.ball) { const o = { at: ct.at, t: ct.until ? [ct.t, ct.until] : ct.t, ball: ct.until && ct.path ? [[ct.t, ct.ball], ...ct.path] : ct.ball, dir: ct.dir, dirW: ct.square ?? 0.25, ease: ct.ease ?? (hands ? [0.25, 0.2] : [0.13, 0.1]), chain: ct.chain, w: hands ? 4 : 2 }; if (!hands) goals.push(o); else for (const s of ['L', 'R']) goals.push({ ...o, at: 'palm' + s, dir: hands(s === 'L' ? 1 : -1), dirW: ct.square ?? 0.4, fingers: ct.fingers ?? 'up', chain: ct.chain?.map((x) => (/^(arm|wrist)$/.test(x) ? x + s : x)) }); }   // until · path: 닿은 뒤에도 공을 쥐고 간다
  for (const g of def.goals ?? []) if (!g.lock) goals.push(g);
  const cur = S.map(fkOf), G1 = [], G2 = [];
  for (const g of goals) {
    const sf = surfOf(g.at), isBall = !!g.ball, P = g.ball ?? g.pos, tw = Array.isArray(g.t) ? g.t : [g.t, g.t], e = ez(g.ease, 0.15), ka = at3(tw[0]), kb = at3(tw[1]), chain = g.chain ?? defChain(sf.bone), path3 = Array.isArray(P?.[0]) ? P : null, f3 = path3 ? [0, 1, 2].map((c) => A.curve(path3.map(([t, v]) => [t, v[c]]), true)) : null, Pt = (t) => (f3 ? f3.map((f) => f(t)) : P), rel = g.rel;
    if (!P && !g.dir) bad(`${def.n}: goals 의 '${g.at}' 에 pos · ball · dir 가운데 하나를 적습니다`);
    const local = isBall ? V.add(sf.p, V.mul(sf.n, BALL_R / V.len(sf.n))) : sf.p, relOff = rel && !C.KEYS.includes(rel) ? bad('rel 은 뼈 이름 (head · hips · spine2 …)') : null; void relOff;
    const tgt = (k, F) => { const p = Pt((k - t0) / WF); return rel ? V.add(F[k].p[rel], qv(F[k].X[rel], p)) : p; };
    const add = (k, F) => { const t = (k - ka) / WF, u = k < ka ? A.smooth(1 - (ka - k) / WF / (e[0] || 1e-6)) : k > kb ? A.smooth(1 - (k - kb) / WF / (e[1] || 1e-6)) : 1; void t; if (u <= 0) return null; const o = { bone: sf.bone, local, w: (g.w ?? 1), chain, u };
      if (P) { const ke = Math.max(ka, Math.min(kb, k)), b = point(F[k], sf, isBall), edge = point(F[ke], sf, isBall), T = tgt(ke, F); o.pos = [0, 1, 2].map((c) => (T[c] == null ? null : b[c] + (T[c] - edge[c]) * u)); }
      if (g.dir) { const w0 = qv(F[k].X[sf.bone], sf.n), d = V.norm(rel ? qv(F[k].X[rel], g.dir) : g.dir); o.dir = [{ local: V.norm(sf.n), world: turn(V.norm(w0), d, u), w: g.dirW ?? 0.5 }]; }
      if (g.fingers && /^hand/.test(sf.bone)) { const sg = sf.bone.endsWith('L') ? 1 : -1, v = typeof g.fingers === 'string' ? g.fingers.split('+').reduce((q, x) => V.add(q, dirName[x] ?? bad('모르는 쪽: ' + x)), [0, 0, 0]) : g.fingers, w = V.norm([sg * v[0], v[1], v[2]]), c0 = qv(F[k].X[sf.bone], [0, -1, 0]); (o.dir ??= []).push({ local: [0, -1, 0], world: turn(c0, w, u), w: g.fingersW ?? 0.5 }); }   // 손끝이 가리키는 쪽 (out = 그 손의 바깥)
      return o; };
    for (let k = Math.max(0, ka - F_(e[0])); k <= Math.min(n - 1, kb + F_(e[1])); k++) (rel ? G2 : G1).push([k, add]);
  }
  M.liftTrunk(B, S, 1 / WF);
  const perK = Array.from({ length: n }, () => []), perK2 = Array.from({ length: n }, () => []); { const F1 = S.map(fkOf); for (const [k, f] of G1) { const o = f(k, F1); if (o) perK[k].push(o); } }
  // 디딤 목표
  const RMP = 0.09;
  for (const s of ['L', 'R']) for (const w of ['ball', 'heel']) { const ls = plants.filter((p) => p.s === s && p.w === w); if (!ls.length) continue; const F1 = S.map((q) => sole(fkOf(q), s, w)); for (let k = 0; k < n; k++) { let best = null; for (const l of ls) { const e = l.e ?? [RMP, RMP], u = k < l.a ? 1 - (l.a - k) / WF / e[0] : k > l.b ? 1 - (k - l.b) / WF / e[1] : 1; if (u > 0 && (!best || u > best.u)) best = { u, l }; } if (!best) continue; const { u, l } = best, d = V.sub(l.at, F1[Math.max(l.a, Math.min(l.b, k))]), pos = V.add(F1[k], V.mul(d, A.smooth(u))); pos[1] = Math.max(0, pos[1]); perK[k].push({ bone: 'foot' + s, local: M.SOLE[w](s), pos, w: (w === 'heel' ? (still ? 0.7 : 0.9) : still ? 3 : 1.6), chain: ['leg' + s, 'ankle' + s] }); } }
  solveSeq(B, S, perK);
  if (G2.length) { const F2 = S.map(fkOf); for (const [k, f] of G2) { const o = f(k, F2); if (o) perK2[k].push(o); } solveSeq(B, S, perK2); }
  // ── 바닥: 팔다리의 점이 땅 밑이면 올린다 ──
  for (const s of S) for (const sd of ['L', 'R']) M.flatToe(B, s, sd);
  if (def.ground !== 'off') M.clearGround(B, S, 1 / WF, { hold: (k) => [...perK[k], ...perK2[k]].map((g) => ({ ...g, w: (g.w ?? 1) * 1.5 })) });
  for (const s of S) A.limitPose(s.J, { mode: 'hard' });
  // ── 순환: 가운데 바퀴만 ──
  if (loop) { S = S.slice(cyc, cyc * 2 + 1); S[cyc] = { J: { ...S[0].J }, root: V.add(S[0].root, adv) }; n = S.length; S0.splice(0, cyc); S0.length = n; for (const p of plants) { p.a -= cyc; p.b -= cyc; } }
  // ── 게임이 옮기는 만큼 빼기 ──
  const removed = Array.from({ length: n }, () => [0, 0]), W = S.map((s) => ({ J: s.J, root: [...s.root] })); let travel = null, moveT = null;
  const xz = def.xz ?? (loop ? 'loop' : 'keep');
  if (def.sim) { const v = A.curve(def.sim.map(([t, z]) => [t, z])), vx = def.sim.some((s) => s[2]) ? A.curve(def.sim.map(([t, , x]) => [t, x ?? 0])) : () => 0;   // sim: [[초, 앞 m/s, 왼쪽 m/s], …]
    let z = 0, x = 0; for (let k = 1; k < n; k++) { z += v((k - 0.5) / WF) / WF; x += vx((k - 0.5) / WF) / WF; removed[k] = [x, z]; } const c = removed[ck]; for (let k = 0; k < n; k++) removed[k] = [removed[k][0] - c[0], removed[k][1] - c[1]]; }
  else if (xz === 'loop') for (let k = 0; k < n; k++) removed[k] = [(adv[0] * hy * k) / (n - 1), (adv[2] * hy * k) / (n - 1)];
  else if (xz === 'auto') { const R = { n, dt: 1 / WF, root: new Float32Array(n * 3) }; S.forEach((s, k) => R.root.set(s.root, k * 3)); const o = Float32Array.from(R.root), i = C.fixRoot(R, 'auto', 'keep'); for (let k = 0; k < n; k++) removed[k] = [(o[k * 3] - R.root[k * 3]) * hy, (o[k * 3 + 2] - R.root[k * 3 + 2]) * hy]; travel = [i.travel[0] * hy, i.travel[1] * hy]; moveT = i.moveT; }
  else if (xz !== 'keep') bad('xz 는 keep · auto · loop');
  if (def.home) { const [a, b, c2 = 1e9, d = 1e9 + 1] = def.home; for (let k = 0; k < n; k++) { const t = k / WF, u = Math.min(A.smooth((t - a) / (b - a || 1e-6)), 1 - A.smooth((t - c2) / (d - c2 || 1e-6))), hx = S[k].root[0] * hy - removed[k][0], hz2 = S[k].root[2] * hy - removed[k][1]; removed[k] = [removed[k][0] + hx * (1 - u), removed[k][1] + hz2 * (1 - u)]; } }   // home: [a, b, c, d] — a 까지 · d 부터는 골반이 원점(게임이 정한 자리) 위에 있다
  if (loop) { let mx = 0, mz = 0; for (let k = 0; k < n - 1; k++) { mx += S[k].root[0] * hy - removed[k][0]; mz += S[k].root[2] * hy - removed[k][1]; } for (const r of removed) { r[0] += mx / (n - 1); r[1] += mz / (n - 1); } travel = [adv[0] * hy, adv[2] * hy]; }
  S = S.map((s, k) => ({ J: s.J, root: [s.root[0] - removed[k][0] / hy, s.root[1], s.root[2] - removed[k][1] / hy] }));
  // ── 저장할 시각 ──
  const keep = new Set(); const st = def.fps === 60 ? 1 : 2; for (let k = 0; k < n; k += st) keep.add(k); keep.add(n - 1); if (loop && (n - 1) % 2) for (let k = 0; k < n; k++) keep.add(k);
  const dense = def.dense === false ? [] : def.dense ?? (ct ? [[ct.t - 0.13, ct.t + 0.1]] : []); for (const [a, b] of Array.isArray(dense[0]) || !dense.length ? dense : [dense]) for (let k = at(a); k <= at(b); k++) keep.add(k); if (ct) keep.add(ck);
  const ks = [...keep].sort((a, b) => a - b);
  return { def, S, S0, W, removed, n, dur: (n - 1) / WF, ks, ct, cs, ck, src, plants, overLim, warn, note, travel, moveT, loop, xz, ballAt };
}
/** 프레임마다의 목표를 이어서 푼다: 앞 답에서 출발해 한 번 풀고, 고친 양을 시간으로 부드럽게 한 뒤, 거기서 가까운 답으로 다시 맞춘다 (바탕의 빠른 움직임은 그대로 남는다) */
function solveSeq(B, S, per) {
  const n = S.length, pre = S.map((s) => ({ J: { ...s.J }, root: s.root })), warm = {}; for (let k = 0; k < n; k++) if (per[k].length) A.solve(B, S[k], per[k], { iters: 20, warm, k });
  const g = [0.4, 0.24, 0.06], sm = (at) => { const o = []; for (let k = 0; k < n; k++) { const v = [0, 0, 0]; for (let i = -2; i <= 2; i++) { const q = at(Math.max(0, Math.min(n - 1, k + i))), w = g[Math.abs(i)]; for (let c = 0; c < 3; c++) v[c] += q[c] * w; } o.push(v); } return o; };
  for (const b of C.KEYS) { const d = S.map((s, k) => qlog(qm(s.J[b], qc(pre[k].J[b])))); if (!d.some((v) => V.len(v) > 1e-4)) continue; const o = sm((k) => d[k]); for (let k = 0; k < n; k++) S[k].J[b] = qn(qm(qexp(o[k]), pre[k].J[b])); }
  { const d = S.map((s, k) => V.sub(s.root, pre[k].root)); if (d.some((v) => V.len(v) > 1e-5)) { const o = sm((k) => d[k]); for (let k = 0; k < n; k++) S[k].root = V.add(pre[k].root, o[k]); } }
  for (let k = 0; k < n; k++) if (per[k].length) A.solve(B, S[k], per[k], { iters: 12 });
}
/** 순환 바퀴의 처음과 끝을 맞춘다: 차이를 온 바퀴에 나눠 넣는다. sym = 왼걸음과 오른걸음을 같게(거울 평균) */
/** 반 바퀴(한 걸음) + 그 거울 = 한 바퀴 */
function halfCycle(S, rate, hy) {
  const H = S.length - 1; yawAbout(S, -(M.facing(S[0]) + M.facing(S[H])) / 2, S[0].root); const cx = (S[0].root[0] + S[H].root[0]) / 2, z0 = S[0].root[2]; for (const s of S) s.root = [s.root[0] - cx, s.root[1], s.root[2] - z0];
  const m0 = M.mirrorS([S[0]])[0], dx = m0.root[0] - S[H].root[0], dy = m0.root[1] - S[H].root[1]; for (const b of C.KEYS) { const E = qlog(qm(m0.J[b], qc(S[H].J[b]))); for (let k = 1; k <= H; k++) S[k].J[b] = qn(qm(qexp(V.mul(E, k / H)), S[k].J[b])); }
  for (let k = 1; k <= H; k++) S[k].root = [S[k].root[0] + (dx * k) / H, S[k].root[1] + (dy * k) / H, S[k].root[2]];
  const L = S[H].root[2], T = M.mirrorS(S.slice(1)); for (const s of T) s.root[2] += L; void hy; return { S: [...S, ...T], rate: [...rate.slice(0, H + 1), ...rate.slice(1, H + 1)] };
}
function closeCycle(S, rate, { sym = false, travel = null } = {}, hy) {
  let n = S.length; if (sym && (n - 1) % 2) { S = M.resampleS(S, 1 / WF, (n - 1) / WF, WF, (t) => t); }
  const N = S.length - 1, x0 = S[0].root, d = V.sub(S[N].root, x0), out = S.map((s) => ({ J: { ...s.J }, root: [...s.root] }));
  for (const b of C.KEYS) { const E = qlog(qm(S[0].J[b], qc(S[N].J[b]))); for (let k = 0; k <= N; k++) out[k].J[b] = qn(qm(qexp(V.mul(E, k / N - 0.5)), S[k].J[b])); }   // 앞의 반은 뒤로, 뒤의 반은 앞으로 나눠 맞춘다
  for (let k = 0; k <= N; k++) out[k].root[1] = S[k].root[1] + (S[0].root[1] - S[N].root[1]) * (k / N - 0.5);
  if (sym) {   // F(t) ← 가운데값(F(t), 거울 F(t + T/2))
    const H = N >> 1, mir = M.mirrorS(out.slice(0, N).map((s, k) => ({ J: s.J, root: [s.root[0] - (x0[0] + (d[0] * k) / N), s.root[1], s.root[2] - (x0[2] + (d[2] * k) / N)] }))), a = out.slice(0, N).map((s, k) => ({ J: s.J, root: [s.root[0] - (x0[0] + (d[0] * k) / N), s.root[1], s.root[2] - (x0[2] + (d[2] * k) / N)] }));
    let mx = 0; for (const s of a) mx += s.root[0] / N; for (const s of a) s.root[0] -= mx; for (const s of mir) s.root[0] += mx;
    for (let k = 0; k <= N; k++) { const i = k % N, j = (k + H) % N, J = {}; for (const b of C.KEYS) J[b] = qslerp(a[i].J[b], mir[j].J[b], 0.5); const r = V.lerp(a[i].root, mir[j].root, 0.5); out[k] = { J, root: [r[0], r[1], r[2] + (d[2] * k) / N] }; }
  }
  if (travel != null) { const a = out[0].root, L = (out[N].root[2] - a[2]) * hy || 1; for (let k = 0; k <= N; k++) out[k].root[2] += ((travel - L) * k) / N / hy; }
  return { S: out, rate: Array.from(rate).slice(0, N + 1) };
}
/** 공의 자리: ballPath [[t,[x,y,z]], …] 가 있으면 그것(접촉까지), 없으면 접촉까지 그 자리. 접촉 뒤에는 dir 쪽으로 떠난다 */
function ballPos(def, ct, t) {
  if (!ct?.ball) return def.ballPath ? pathAt(def.ballPath, t) : null; const B = ct.ball.map((v, c) => v ?? [0, BALL_R, 0.4][c]);
  if (t <= ct.t + 1e-6) { if (!def.ballPath) return B; return pathAt([...def.ballPath.filter((k) => k[0] < ct.t - 1e-6), [ct.t, B]], t); }
  if (ct.path) return pathAt([[ct.t, B], ...ct.path], t); if (ct.keep || ct.until) return B; const v = ct.speed ?? 16; return V.add(B, V.mul(ct.dir, v * (t - ct.t)));
}
const pathAt = (P, t) => { if (t <= P[0][0]) return P[0][1]; for (let i = 1; i < P.length; i++) if (t <= P[i][0]) return V.lerp(P[i - 1][1], P[i][1], (t - P[i - 1][0]) / (P[i][0] - P[i - 1][0] || 1)); return P[P.length - 1][1]; };

// ───────────────────────── 이벤트 · 메타 ─────────────────────────
let ref_ = null; const refRig = () => (ref_ ??= C.loadRig(path.join(C.DIRS.clips, readIndex().groups[0].file)));
const LIMB = (sf) => (/^(foot|leg|upleg|toe)/.test(sf.bone) ? 'foot' + sf.bone.slice(-1) : /^(hand|forearm)/.test(sf.bone) ? 'hand' + sf.bone.slice(-1) : /^(head|neck)$/.test(sf.bone) ? 'head' : 'body');
const KIND_EV = { kick: 'contact', header: 'contact', tackle: 'contact', save: 'contact', trap: 'contact', punch: 'hit', strike: 'hit', attack: 'hit', cast: 'release' };
export function metaOf(c) {
  const { def, S, n, ct, cs, ck, dur, W } = c, rig = refRig().rig, F = body().toFrames(S, 1 / WF), J = C.fk(F, rig), FW = body().toFrames(W, 1 / WF), JW = C.fk(FW, rig), ev = [], pts = [], kind = def.kind ?? (ct ? 'kick' : c.loop ? 'loco' : 'emote'), out = {};
  const limbPt = (JJ, limb, k) => { if (limb === 'body') return [JJ.hips[k * 3], JJ.hips[k * 3 + 1], JJ.hips[k * 3 + 2]]; const tr = C.limbTrack(JJ, limb); return [tr[k * 3], tr[k * 3 + 1], tr[k * 3 + 2]]; };
  const vel = (JJ, limb, k) => { const a = Math.max(0, k - 1), b = Math.min(n - 1, k + 1); return V.mul(V.sub(limbPt(JJ, limb, b), limbPt(JJ, limb, a)), WF / (b - a)); };
  if (ct) {
    const name = ct.ev ?? KIND_EV[kind] ?? 'contact', limb = ct.limb ?? LIMB(cs), p = limbPt(J, limb, ck), v = vel(JW, limb, ck), vm = vel(J, limb, ck), sp = V.len(v), rv = V.sub(v, vm), sps = []; for (let k = 0; k < n; k++) sps.push(V.len(vel(JW, limb, k)));
    let a = ck, b = ck; while (a > 0 && sps[a - 1] > sps[ck] * 0.45 && ck - a < 12) a--; while (b < n - 1 && sps[b + 1] > sps[ck] * 0.45 && b - ck < 12) b++;
    out.strike = [r2(a / WF), r2(b / WF)]; if (name !== 'release') ev.push([r2(Math.max(0, a / WF - 0.03)), 'swing']); ev.push([r3(ct.t), name]);
    pts.push({ ev: name, t: r3(ct.t), limb, p: p.map(r3), dir: V.norm(sp > 0.3 ? v : ct.dir).map(r3), spd: +sp.toFixed(1), ...(Math.hypot(rv[0], rv[2]) > 0.3 ? { rv: [r2(rv[0]), 0, r2(rv[2])] } : {}) });
    if (ct.ball) { const q = point(body().fk(S[ck].J, S[ck].root), cs, true); out.ball = q.map(r3); out.surf = ct.at; }
  }
  const airs = c.loop ? [] : C.detectAir(FW, JW, { lift: 0.06, minFrames: 7 }); let best = null;
  for (const a of airs) {
    if (a.takeoff != null) ev.push([r2(a.takeoff / WF), 'takeoff']); if (a.land != null && JW.hips[a.land * 3 + 1] > 0.5) { const q = limbPt(J, a.limb, a.land); ev.push([r3(a.land / WF), 'land']); pts.push({ ev: 'land', t: r3(a.land / WF), limb: a.limb, p: [r3(q[0]), 0, r3(q[2])] }); }
    const k0 = a.takeoff ?? 0, k1 = a.land ?? n - 1; let kA = k0; for (let k = k0; k <= k1; k++) if (JW.hips[k * 3 + 1] > JW.hips[kA * 3 + 1]) kA = k; const o = { t: [r2(k0 / WF), r2(k1 / WF)], apex: r2(JW.hips[kA * 3 + 1]), rise: r2(JW.hips[kA * 3 + 1] - 1.05), tApex: r2(kA / WF) }; if (!best || o.apex > best.apex) best = o;
  }
  if (best) out.air = best;
  { const k = C.bodyDown(FW, JW, 1.05); if (k >= 0) { ev.push([r3(k / WF), 'body']); pts.push({ ev: 'body', t: r3(k / WF), limb: 'body', p: [r3(J.hips[k * 3]), 0, r3(J.hips[k * 3 + 2])] }); } }
  if (kind !== 'save' && kind !== 'tackle') for (const s of ['L', 'R']) for (const k of C.footPlants(JW, n, s, c.loop)) if (!ct || Math.abs(k - ck) > 3 || !cs.bone.endsWith(s)) ev.push([r2(k / WF), 'foot' + s]);
  for (const e of def.ev ?? []) { ev.push([e[0], e[1]]); if (e[2]) { const k = Math.min(n - 1, F_(e[0])), p = limbPt(J, e[2], k), v = vel(JW, e[2], k), sp = V.len(v) || 1; pts.push({ ev: e[1], t: r3(e[0]), limb: e[2], p: p.map(r3), dir: V.mul(v, 1 / sp).map(r3), spd: +sp.toFixed(1) }); } }
  const offEv = new Set(def.noEv ?? []), e2 = ev.filter((e) => !offEv.has(e[1])).map((e) => [Math.max(0, Math.min(r3(dur), e[0])), e[1]]).sort((a, b) => a[0] - b[0]);
  if (def.kind === 'save' && ct) { const hx = J.head[ck * 3] - J.hips[ck * 3], hz = J.head[ck * 3 + 2] - J.hips[ck * 3 + 2], hl = Math.hypot(hx, hz), k0 = best ? F_(best.t[0]) : 0, k1 = best ? F_(best.t[1]) : n - 1; if (hl > 0.25) out.dive = { dir: [r2(hx / hl), r2(hz / hl)], dist: r2(Math.hypot(JW.hips[k1 * 3] - JW.hips[k0 * 3], JW.hips[k1 * 3 + 2] - JW.hips[k0 * 3 + 2])), t: best ? best.t : [0, r2(dur)], reach: r3(ct.t) }; }
  const far = c.travel && Math.hypot(...c.travel) > 0.08;
  return { n: def.n, g: def.g, id: 'a', src: c.src, kind, loop: !!c.loop, dur: r3(dur), keys: c.ks.length, fps: Math.round((c.ks.length - 1) / dur), speed: def.speed ?? 1, ev: e2, ...(pts.length ? { pts: pts.filter((p) => !offEv.has(p.ev)).sort((a, b) => a.t - b.t) } : {}), ...(out.strike ? { strike: out.strike } : {}), ...(far ? { travel: c.travel.map(r2), ...(c.moveT ? { moveT: c.moveT.map(r2) } : {}) } : {}), ...(c.loop && far ? { mps: r2(Math.hypot(...c.travel) / dur) } : def.mps ? { mps: def.mps } : {}), ...(out.air ? { air: out.air } : {}), ...(out.dive ? { dive: out.dive } : {}), ...(out.ball ? { ball: out.ball, surf: out.surf } : {}), root: `author/${def.sim ? 'sim' : c.xz}`, ...(def.use ? { use: def.use } : {}), ...(def.meta ?? {}) };
}

// ───────────────────────── 검사 ─────────────────────────
let dolls_ = {}; const SIZES = { small: { scale: 0.93, build: 0.9 }, tall: { scale: 1.07, build: 1 }, broad: { scale: 1, build: 1.2 }, generic: {} };
export async function dollOf(name) { if (dolls_[name]) return dolls_[name]; const { Doll } = await import('./softview.mjs'); if (SIZES[name]) return (dolls_[name] = new Doll(M.GENERIC, SIZES[name])); const f = path.join(C.HK, `assets/heroes/${name}.glb`); if (!fs.existsSync(f)) bad(`몸이 없습니다: ${name}`); return (dolls_[name] = new Doll(f)); }
/** 공 중심에서 몸의 겉면까지의 거리 [m, 조각] */
function meshGap(doll, b) {
  let best = 1e9, nm = ''; for (const p of doll.prims) { const o = p.out, I = p.idx; for (let t = 0; t < I.length; t += 3) { const a = I[t] * 3, x = o[a] - b[0], y = o[a + 1] - b[1], z = o[a + 2] - b[2]; if (x * x + y * y + z * z > 0.16) continue; const d = triDist(b, o, a, I[t + 1] * 3, I[t + 2] * 3); if (d < best) { best = d; nm = p.name; } } } return [best, nm];
}
function triDist(p, o, ia, ib, ic) {   // 점과 삼각형의 거리
  const a = [o[ia], o[ia + 1], o[ia + 2]], b = [o[ib], o[ib + 1], o[ib + 2]], c = [o[ic], o[ic + 1], o[ic + 2]], ab = V.sub(b, a), ac = V.sub(c, a), ap = V.sub(p, a), d1 = V.dot(ab, ap), d2 = V.dot(ac, ap); if (d1 <= 0 && d2 <= 0) return V.len(ap);
  const bp = V.sub(p, b), d3 = V.dot(ab, bp), d4 = V.dot(ac, bp); if (d3 >= 0 && d4 <= d3) return V.len(bp); const vc = d1 * d4 - d3 * d2; if (vc <= 0 && d1 >= 0 && d3 <= 0) return V.len(V.sub(p, V.add(a, V.mul(ab, d1 / (d1 - d3)))));
  const cp = V.sub(p, c), d5 = V.dot(ab, cp), d6 = V.dot(ac, cp); if (d6 >= 0 && d5 <= d6) return V.len(cp); const vb = d5 * d2 - d1 * d6; if (vb <= 0 && d2 >= 0 && d6 <= 0) return V.len(V.sub(p, V.add(a, V.mul(ac, d2 / (d2 - d6)))));
  const va = d3 * d6 - d5 * d4; if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) return V.len(V.sub(p, V.add(b, V.mul(V.sub(c, b), (d4 - d3) / (d4 - d3 + d5 - d6))))); const k = 1 / (va + vb + vc); return V.len(V.sub(p, V.add(a, V.add(V.mul(ab, vb * k), V.mul(ac, vc * k)))));
}
const CAPS = [   // 몸속으로 들어가기 쉬운 짝 [이름, 뼈 a → b 의 관, 반지름] × [관, 반지름]
  ...['L', 'R'].flatMap((s) => [['아래팔 ' + s + ' × 몸통', ['forearm' + s, 'hand' + s, 0.035], ['spine', 'neck', 0.105]], ['손 ' + s + ' × 몸통', ['hand' + s, null, 0.03, [0, -0.09, 0]], ['spine', 'neck', 0.11]], ['손 ' + s + ' × 골반', ['hand' + s, null, 0.03, [0, -0.09, 0]], ['hips', 'spine', 0.12]], ['손 ' + s + ' × 머리', ['hand' + s, null, 0.03, [0, -0.09, 0]], ['head', null, 0.09, [0, 0.12, 0]]], ['손 ' + s + ' × 허벅지', ['hand' + s, null, 0.03, [0, -0.09, 0]], ['upleg' + s, 'leg' + s, 0.07]]]),
  ['두 정강이', ['legL', 'footL', 0.045], ['legR', 'footR', 0.045]], ['두 허벅지', ['uplegL', 'legL', 0.045], ['uplegR', 'legR', 0.045]], ['오른발 × 왼정강이', ['footR', 'toeR', 0.04], ['legL', 'footL', 0.045]], ['왼발 × 오른정강이', ['footL', 'toeL', 0.04], ['legR', 'footR', 0.045]],
];
function segDist(p1, q1, p2, q2) { const d1 = V.sub(q1, p1), d2 = V.sub(q2, p2), r = V.sub(p1, p2), a = V.dot(d1, d1), e = V.dot(d2, d2), f = V.dot(d2, r), cl = (x) => Math.max(0, Math.min(1, x)); let s, t; if (a < 1e-9 && e < 1e-9) return V.len(r); if (a < 1e-9) { s = 0; t = cl(f / e); } else { const c = V.dot(d1, r); if (e < 1e-9) { t = 0; s = cl(-c / a); } else { const b = V.dot(d1, d2), den = a * e - b * b; s = den > 1e-9 ? cl((b * f - c * e) / den) : 0; t = (b * s + f) / e; if (t < 0) { t = 0; s = cl(-c / a); } else if (t > 1) { t = 1; s = cl((b - c) / a); } } } return V.len(V.sub(V.add(p1, V.mul(d1, s)), V.add(p2, V.mul(d2, t)))); }

/** 지은 클립의 검사: [경고 줄…], [알림 줄…] */
export async function inspect(c) {
  const { S, W, n, ct, cs, ck, def, plants, removed } = c, B = body(), warn = [...c.warn], info = [...c.note], T = (k) => (k / WF).toFixed(2), fk = W.map((s) => B.fk(s.J, s.root));
  // 관절 한계
  const o2 = {}; for (const s of S) A.limitPose({ ...s.J }, { mode: 'hard', over: o2 }); for (const [k, v] of Object.entries(o2)) if (v > 1) warn.push(`관절 한계 넘음 ${k} ${v.toFixed(0)}°`);
  const ov = Object.entries(c.overLim).filter(([, v]) => v > 6).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([k, v]) => `${k} ${v.toFixed(0)}°`); if (ov.length) info.push('바탕 · 키가 한계를 넘어 눌러 둔 관절: ' + ov.join(' · '));
  // 발 미끄러짐 (클립이 디딘 동안, 세계에서)
  let slip = 0, slipAt = ''; for (const p of plants) { const a = Math.max(0, p.a), b = Math.min(n - 1, p.b); if (b - a < 2) continue; let mx = 0; const q = (k) => V.add(fk[k].p['foot' + p.s], qv(fk[k].X['foot' + p.s], M.SOLE[p.w](p.s))), o = q((a + b) >> 1); for (let k = a; k <= b; k++) mx = Math.max(mx, Math.hypot(q(k)[0] - o[0], q(k)[2] - o[2])); if (mx > slip) { slip = mx; slipAt = `${p.s} ${T(a)}–${T(b)}`; } } if (slip > 0.02) warn.push(`디딘 발이 미끄러짐 ${(slip * 100).toFixed(1)} cm (${slipAt})`);
  // 바닥 (메시)
  const doll = await dollOf('generic'), P = new C.CPose(), F = B.toFrames(S, 1 / WF); let lo = 1, loK = 0, loN = ''; const lows = []; for (let k = 0; k < n; k++) { const [y, nm] = doll.pose(C.poseAt(F, k, P)).low(); lows.push(y); if (y < lo) { lo = y; loK = k; loN = nm; } } if (lo < -0.02) warn.push(`땅 밑으로 ${(-lo * 100).toFixed(1)} cm (${loN} @${T(loK)}초)`);
  for (const p of plants) { const a = Math.max(0, p.a), b = Math.min(n - 1, p.b); let h = 0; for (let k = a; k <= b; k++) h = Math.max(h, lows[k]); if (h > 0.03) { warn.push(`디딘 발(${p.s})이 떠 있음 ${(h * 100).toFixed(1)} cm (${T(a)}–${T(b)})`); break; } }
  // 튐
  const jerk = (Q, b) => { const o = new Float32Array(n); let pv = null; for (let k = 1; k < n; k++) { const d = qlog(qm(Q[k].J[b], qc(Q[k - 1].J[b]))).map((x) => x * 57.3); if (pv) o[k] = V.len(V.sub(d, pv)); pv = d; } return o; };
  const pops = []; for (const b of C.KEYS) if (!/^toe/.test(b)) { const j = jerk(S, b), j0 = jerk(c.S0 ?? S, b), lim = /^(leg|foot|hand|forearm)/.test(b) ? 14 : 8; for (let k = 2; k < n; k++) { let m = 0; for (let i = -3; i <= 3; i++) m = Math.max(m, j0[k + i] ?? 0); if (j[k] > lim && j[k] > m * 1.7) pops.push([j[k], b, k]); } } pops.sort((a, b) => b[0] - a[0]); const seen = new Set(), pp = pops.filter(([, b]) => !seen.has(b) && seen.add(b)).slice(0, 4); if (pp.length) warn.push('툭 튀는 관절: ' + pp.map(([j, b, k]) => `${b} @${T(k)} (${j.toFixed(0)}°/프레임²)`).join(' · '));
  // 몸 겹침
  const hits = {}; const ends = (f, [a, b, , l]) => { const p = f.p[a]; return [p, b ? f.p[b] : V.add(p, qv(f.X[a], l))]; }; for (let k = 0; k < n; k++) for (const [nm, x, y] of CAPS) { const [a, b] = ends(fk[k], x), [d, e] = ends(fk[k], y), g = x[2] + y[2] - segDist(a, b, d, e); if (g > 0.02 && g > (hits[nm]?.[0] ?? 0)) hits[nm] = [g, k]; } const hs = Object.entries(hits); if (hs.length) warn.push('몸 겹침: ' + hs.map(([k, [g, i]]) => `${k} ${(g * 100).toFixed(0)}cm @${T(i)}`).join(' · '));
  // 접촉
  const E = A.anglesOf(S), v = (nm, k) => A.chanValue(E, nm, k);
  if (ct) {
    const f = B.fk(S[ck].J, S[ck].root), q = point(f, cs, true), V0 = V.sub(point(fk[Math.min(n - 1, ck + 1)], cs, false), point(fk[Math.max(0, ck - 1)], cs, false)), sp = V.len(V0) * WF / 2, nrm = qv(f.X[cs.bone], V.norm(cs.n));
    if (ct.ball) {
      const e = V.len(V.sub(q, q.map((x, i) => ct.ball[i] ?? x))); if (e > 0.012) warn.push(`닿는 면이 공에서 ${(e * 100).toFixed(1)} cm 벗어남 (ease 를 늘리거나 chain 에 'pelvis' · 'root' 를 더한다)`);
      doll.pose(C.poseAt(F, ck, P)); const [g, nm] = meshGap(doll, q); info.push(`접촉 ${ct.at} @${r3(ct.t)}초 · 공 (${q.map((x) => x.toFixed(2)).join(', ')}) · 겉면까지 ${((g - BALL_R) * 100).toFixed(1)} cm (${nm}) · 빠르기 ${sp.toFixed(1)} m/s · 가는 쪽 (${V.norm(V0).map((x) => x.toFixed(2)).join(', ')}) · 면과 공 가는 쪽의 각 ${(Math.acos(Math.max(-1, Math.min(1, V.dot(nrm, ct.dir)))) * 57.3).toFixed(0)}°`); if (g < BALL_R - 0.025) warn.push(`공이 몸(${nm})에 ${((BALL_R - g) * 100).toFixed(1)} cm 파묻힘`);
      for (let k = Math.max(0, ck - F_(0.35)); k < ck - 1; k++) { const b = c.ballAt(k / WF); if (!b) break; const bm = [b[0] - removed[k][0] + removed[ck][0] * 0, b[1], b[2] - removed[k][1]]; doll.pose(C.poseAt(F, k, P)); const [d, m] = meshGap(doll, bm); if (d < BALL_R - 0.02) { warn.push(`공에 먼저 닿음: ${m} @${T(k)}초 (${((BALL_R - d) * 100).toFixed(1)} cm 파고듦)`); break; } }
    }
    if (/^(foot|leg)/.test(cs.bone)) { const s = cs.bone.slice(-1), o = s === 'R' ? 'L' : 'R', h = f.p['foot' + o], b = ct.ball ? q : f.p[cs.bone]; info.push(`차는 순간: 차는 무릎 ${v('knee' + s, ck).toFixed(0)}° · 발목 ${v('ankle' + s, ck).toFixed(0)}° · 디딤 무릎 ${v('knee' + o, ck).toFixed(0)}° · 디딤발은 공 옆 ${(Math.abs(b[0] - h[0]) * 100).toFixed(0)} cm, 앞뒤 ${((V.add(h, qv(f.X['foot' + o], [0, 0, 0.06]))[2] - b[2]) * 100).toFixed(0)} cm, 높이 ${((h[1] - B.rest.footL[1]) * 100).toFixed(0)} cm`); let bk = 0; for (let k = Math.max(0, ck - F_(0.4)); k <= ck; k++) if (v('knee' + s, k) > v('knee' + s, bk) || k === Math.max(0, ck - F_(0.4))) bk = k; info.push(`뒤로 뺀 순간 @${T(bk)}: 무릎 ${v('knee' + s, bk).toFixed(0)}° · 엉덩관절 ${v('hipFlex' + s, bk).toFixed(0)}°`); }
    if (cs.bone === 'head') { let bk = ck; for (let k = Math.max(0, ck - F_(0.5)); k <= ck; k++) if (v('spineBend', k) < v('spineBend', bk)) bk = k; info.push(`이마 높이 ${point(f, cs, false)[1].toFixed(2)} m · 골반 ${f.p.hips[1].toFixed(2)} m · 가장 젖힌 순간 @${T(bk)} 허리 ${v('spineBend', bk).toFixed(0)}° → 접촉 ${v('spineBend', ck).toFixed(0)}° · 목 ${v('neckBend', bk).toFixed(0)}° → ${v('neckBend', ck).toFixed(0)}°`); }
  }
  const h = (k) => `(${(S[k].root[0] * B.hipY).toFixed(2)}, ${(S[k].root[2] * B.hipY).toFixed(2)})`; info.push(`몸(골반)의 자리 x z: 처음 ${h(0)}${ct ? ' · 접촉 ' + h(ck) : ''} · 끝 ${h(n - 1)} · 보는 쪽 ${M.facing(S[0]).toFixed(0)}°${ct ? ' → ' + M.facing(S[ck]).toFixed(0) + '°' : ''} → ${M.facing(S[n - 1]).toFixed(0)}°`);
  return { warn, info };
}

// ───────────────────────── 묶음에 쓰기 ─────────────────────────
/** 묶음 GLB 의 애니메이션을 그대로 꺼낸다 (비트 그대로) → [{name, L}] */
function rawAnims(file) {
  if (!fs.existsSync(file)) return []; const g = C.readGLB(file), J = g.json, dv = g.bin; const arr = (ai) => { const a = J.accessors[ai], bv = J.bufferViews[a.bufferView], o = (bv.byteOffset ?? 0) + (a.byteOffset ?? 0), sz = { SCALAR: 1, VEC3: 3, VEC4: 4 }[a.type], T = a.componentType === 5126 ? Float32Array : Int16Array, buf = dv.slice(o, o + a.count * sz * T.BYTES_PER_ELEMENT); return new T(buf.buffer, buf.byteOffset, a.count * sz); };
  const key = new Map([...refRig().rig.key].map(([k, j]) => [j, k])); return J.animations.map((an) => { const L = { tracks: [] }; for (const ch of an.channels) { const s = an.samplers[ch.sampler]; if (ch.target.path === 'translation') { L.times = arr(s.input); L.root = { node: ch.target.node, v: arr(s.output) }; } else L.tracks.push({ node: ch.target.node, key: key.get(ch.target.node), q: arr(s.output) }); } return { name: an.name, L }; });
}
const OLD = new Set(['locomotion', 'combat', 'reactions', 'magic', 'story', 'enemy']);
export function writeClips(list) {
  const file = path.join(C.DIRS.clips, 'index.json'), idx = C.readJSON(file), byG = new Map(); for (const c of list) { const g = c.def.g ?? bad(`${c.def.n}: 묶음 g 를 적습니다`); if (OLD.has(g)) bad(`옛 묶음 '${g}' 에는 넣지 않습니다`); if (!/^[a-z][a-z0-9_]*$/.test(g)) bad('묶음 이름: ' + g); const e = idx.clips.find((x) => x.n === c.def.n); if (e && e.g !== g) bad(`'${c.def.n}' 은 이미 묶음 '${e.g}' 에 있습니다 — 다른 이름을 쓰거나 그 묶음에 넣습니다`); byG.set(g, [...(byG.get(g) ?? []), c]); }
  for (const [g, cs] of byG) {
    const f = path.join(C.DIRS.clips, g + '.glb'), items = rawAnims(f).filter((a) => !cs.some((c) => c.def.n === a.name)).map((a) => ({ ...a, old: true })), order = idx.clips.filter((c) => c.g === g && !c.alias && !c.mirror).map((c) => c.n);
    for (const c of cs) { const F = body().toFrames(c.ks.map((k) => c.S[k]), 1 / 30), L = C.toLocal(F, refRig().rig); L.times = Float32Array.from(c.ks, (k) => +(k / WF).toFixed(5)); items.push({ name: c.def.n, L }); }
    const pos = (n) => { const i = order.indexOf(n); return i < 0 ? 1e6 : i; }; items.sort((a, b) => pos(a.name) - pos(b.name)); const bytes = C.writeClipGLB(f, refRig().g.json, items); let row = idx.groups.find((x) => x.g === g); if (!row) idx.groups.push(row = { g, file: g + '.glb' }); row.bytes = bytes; row.clips = items.length;
  }
  for (const c of list) {
    const put = (row) => { const i = idx.clips.findIndex((x) => x.n === row.n); if (i >= 0) idx.clips[i] = row; else { let j = idx.clips.length; for (let k = idx.clips.length - 1; k >= 0; k--) if (idx.clips[k].g === row.g) { j = k + 1; break; } idx.clips.splice(j, 0, row); } }, m = c.meta; put(m);
    if (c.def.mirror) { const q = C.mirrorMeta(m), o = { n: c.def.mirror, g: m.g, mirror: m.n, kind: q.kind, loop: q.loop, dur: q.dur, speed: q.speed, ev: q.ev }; for (const k of ['pts', 'strike', 'travel', 'moveT', 'mps', 'air', 'dive']) if (q[k]) o[k] = q[k]; if (m.ball) { o.ball = [m.ball[0] ? -m.ball[0] : 0, m.ball[1], m.ball[2]]; o.surf = C.swapLR(m.surf); } if (m.use) o.use = m.use + ' (좌우 거울)'; put({ ...o, ...(c.def.meta ?? {}) }); }
    for (const a of [].concat(c.def.alias ?? [])) put(typeof a === 'string' ? { n: a, g: m.g, alias: m.n } : { g: m.g, alias: m.n, ...a });
  }
  const js = JSON.stringify(idx).replace(/\{"n":/g, '\n{"n":').replace(/\],"clips":\[/, '],\n"clips":[').replace(/\],"ext":/, '\n],"ext":'); fs.writeFileSync(file + '.tmp', js + '\n'); fs.renameSync(file + '.tmp', file); index_ = null; groups_.clear();
  return [...byG.keys()].map((g) => idx.groups.find((x) => x.g === g));
}

// ───────────────────────── 연속 사진 ─────────────────────────
/** rows: 옆(왼쪽 · 오른쪽 가운데 차는 발 쪽) · 앞 · 위, 접촉 순간은 붉은 테. 마지막 줄 = 접촉 순간을 가까이 (몸마다) */
export async function strip(c, { n = 12, bodies = ['generic'], from = 0, to = null, out = null, w = 150, h = 190, zoom = true, views = null, span = null } = {}) {
  const { Sheet } = await import('./softview.mjs'), end = to ?? c.dur, F = body().toFrames(c.S, 1 / WF), P = new C.CPose(), ts = Array.from({ length: n }, (_, i) => from + ((end - from) * i) / Math.max(1, n - 1)); let ci = -1; if (c.ct && c.ct.t >= from && c.ct.t <= end) { ci = 0; ts.forEach((t, i) => { if (Math.abs(t - c.ct.t) < Math.abs(ts[ci] - c.ct.t)) ci = i; }); ts[ci] = c.ct.t; }
  const side = c.cs && /L$/.test(c.cs.bone) ? 90 : -90, V3 = views ?? [['SIDE', side + 0, 4], ['FRONT', c.cs ? 20 : 0, 6], ['TOP', 0, 88]], more = bodies.filter((b) => b !== 'generic'), zb = zoom && c.ct?.ball ? bodies : [], zr = zb.length ? Math.ceil((zb.length * 3) / n) : 0, sh = new Sheet(n, V3.length + more.length + zr, w, h); let mx = 0; for (const s of c.S) mx = Math.max(mx, (1 + s.root[1]) * 1.05); const sp = span ?? Math.max(2.25, mx + 1.15);
  const cell = async (col, row, bd, t, cam, opt) => { const doll = await dollOf(bd), k = Math.max(0, Math.min(c.n - 1, F_(t))), b0 = c.ballAt(t); doll.pose(C.poseAt(F, k, P)); sh.begin(cam); sh.floor(cam.look[0], cam.look[2], 1.4); doll.draw(sh); if (b0) sh.ball([b0[0] - c.removed[k][0], b0[1], b0[2] - c.removed[k][1]], BALL_R, [250, 250, 90]); sh.end(col, row, opt); };
  for (let i = 0; i < n; i++) { const k = Math.max(0, Math.min(c.n - 1, F_(ts[i]))), r = c.S[k].root, look = [r[0] * 1.05 * 0.6, sp * 0.44, r[2] * 1.05 * 0.6 + (c.ct?.ball ? 0.12 : 0)]; let row = 0; for (const [nm, yaw, pitch] of V3) { await cell(i, row++, 'generic', ts[i], { yaw, pitch, look: pitch > 60 ? [look[0], 0.8, look[2]] : look, span: pitch > 60 ? Math.min(sp, 2.2) : sp }, { sub: ts[i].toFixed(2) + (i === ci ? ' *' : ''), label: i ? '' : `${nm} ${c.def.n}`, border: i === ci ? [220, 60, 30] : null }); } for (const b of more) await cell(i, row++, b, ts[i], { yaw: side + 15, pitch: 5, look, span: sp }, { sub: ts[i].toFixed(2), label: i ? '' : b, border: i === ci ? [220, 60, 30] : null }); }
  if (zr) { let j = 0; const q = c.meta?.ball ?? c.ct.ball; for (const b of zb) for (const [nm, yaw, pitch] of [['SIDE', side, 4], ['FRONT', 15, 8], ['TOP', 0, 88]]) { await cell(j % n, V3.length + more.length + Math.floor(j / n), b, c.ct.t, { yaw, pitch, look: [q[0], Math.max(0.2, q[1]), q[2] - 0.05], span: /head|spine/.test(c.cs.bone) ? 1.1 : 0.85 }, { label: b + ' ' + nm, sub: 'CONTACT', border: [220, 60, 30] }); j++; } }
  const f = out ?? path.join(OUT, c.def.n + '.png'); fs.mkdirSync(path.dirname(f), { recursive: true }); return sh.save(f);
}
/** 게임에 있는 클립을 같은 판으로 본다 (전 · 후를 견줄 때) */
export function fromGame(name) { const F = gameClip(name), idx = readIndex(); let e = idx.clips.find((x) => x.n === name); if (e.alias) e = { ...idx.clips.find((x) => x.n === e.alias), ...e }; const S = body().fromFrames(F), p = (e.pts ?? []).find((x) => x.ev === 'contact' || x.ev === 'hit'); const limb = p && { footR: 'instepR', footL: 'instepL', head: 'forehead', handR: 'palmR', handL: 'palmL', hands: 'palmR' }[p.limb]; const ct = p && limb ? { at: limb, t: Math.round(p.t * WF) / WF, ball: e.ball ?? null, dir: p.dir ?? [0, 0, 1] } : null; return { def: { n: name }, S, W: S, removed: S.map(() => [0, 0]), n: S.length, dur: (S.length - 1) * F.dt, ct, cs: ct && A.surf(limb), ck: ct ? F_(ct.t) : 0, plants: [], overLim: {}, warn: [], note: [], ballAt: (t) => (ct?.ball ? ballPos({}, ct, t) : null), meta: e, loop: !!e.loop }; }

// ───────────────────────── 명령 ─────────────────────────
export async function loadDefs() { const out = []; if (!fs.existsSync(DEFS)) return out; for (const f of fs.readdirSync(DEFS).filter((x) => /\.(mjs|json)$/.test(x)).sort()) { const p = path.join(DEFS, f), d = /\.json$/.test(f) ? C.readJSON(p) : (await import(pathToFileURL(p).href)).default; for (const x of [].concat(d)) out.push({ ...x, _file: f.replace(/\.\w+$/, '') }); } const seen = new Map(); for (const d of out) { if (seen.has(d.n)) bad(`이름이 겹칩니다: ${d.n} (${seen.get(d.n)} · ${d._file})`); seen.set(d.n, d._file); } return out; }
export async function make(def) { const c = compose(def); c.meta = metaOf(c); return c; }
async function main() {
  const { args, opt } = C.opts(), cmd = args[0], names = args.slice(1);
  if (cmd === 'takes') { const dirs = M.RAWS(), seen = new Set(); for (const d of dirs) for (const f of fs.readdirSync(d).filter((x) => /\.json$/.test(x)).sort()) { if (seen.has(f)) continue; seen.add(f); const j = C.readJSON(path.join(d, f)); if (j.format) console.log(`${f.slice(0, -5).padEnd(26)} ${j.dur.toFixed(2)}초 ${j.fps}fps  ${j.from ?? j.name ?? ''} ${j.cut ? j.cut.join('–') + '초' : ''}${j.marks && Object.keys(j.marks).length ? '  [' + Object.entries(j.marks).map(([k, v]) => k + ' ' + v).join(' · ') + ']' : ''}${j.note ? '  ' + j.note : ''}`); } return; }
  const defs = await loadDefs();
  if (cmd === 'list') { for (const d of defs) console.log(`${d._file.padEnd(16)} ${d.n.padEnd(22)} ${String(d.g).padEnd(8)} ${d.use ?? ''}`); return; }
  if (!['all', 'build', 'try', 'strip', 'game'].includes(cmd)) { console.error('쓰는 법: author.mjs all | build | try | strip | list | takes … (파일 맨 위 설명과 AUTHOR.md)'); process.exit(2); }
  const sopt = { n: opt.n ? +opt.n : 12, bodies: opt.bodies ? opt.bodies.split(',') : ['generic'], from: opt.from ? +opt.from : 0, to: opt.to ? +opt.to : null, ...(opt.w ? { w: +opt.w } : {}), ...(opt.h ? { h: +opt.h } : {}), ...(opt.span ? { span: +opt.span } : {}), zoom: opt.zoom !== '0' }, outOf = (n) => (opt.out ? path.join(path.resolve(opt.out), n + '.png') : null);
  let pick = cmd === 'all' ? defs.filter((d) => !d._file.startsWith('_')) : names.flatMap((n) => { const x = defs.filter((d) => d.n === n || d._file === n || path.basename(n).replace(/\.\w+$/, '') === d._file); return x.length ? x : cmd === 'strip' || cmd === 'game' ? [{ _game: n }] : bad(`지은 클립이 없습니다: ${n}`); }), nw = 0; const t0 = Date.now(), done = [];
  for (const d of pick) {
    if (d._game) { console.log(await strip(fromGame(d._game), { ...sopt, out: outOf(d._game) })); continue; }
    let c; try { c = await make(d); } catch (e) { console.error(`✗ ${d.n}: ${opt.stack ? e.stack : e.message}`); process.exitCode = 1; continue; }
    if (cmd !== 'strip') { const { warn, info } = await inspect(c), m = c.meta; nw += warn.length; console.log(`■ ${m.n} [${m.g}] ${m.dur}초 ${m.keys}키 · ${m.src}\n    ev ${m.ev.map((e) => e[1] + '@' + e[0]).join(' ')}${m.travel ? ` · travel ${m.travel.join(',')}${m.mps ? ' ' + m.mps + ' m/s' : ''}` : ''}${m.air ? ` · 뜀 ${m.air.t.join('–')} 골반 ${m.air.apex} m @${m.air.tApex}` : ''}`); for (const s of info) console.log('    · ' + s); for (const s of warn) console.log('    !! ' + s); }
    if (cmd === 'strip' || cmd === 'try' || opt.strip) console.log('    ' + (await strip(c, { ...sopt, out: outOf(d.n) }))); done.push(c);
  }
  if ((cmd === 'all' || cmd === 'build') && done.length) { const k = keepTakes(); if (k) console.log(`쓴 조각 ${k}개를 tools/animlib/takes 에 넣어 둠`); }
  if ((cmd === 'all' || cmd === 'build') && done.length) for (const g of writeClips(done)) console.log(`씀 ${g.file} ${(g.bytes / 1024).toFixed(0)} KB · 클립 ${g.clips}개`);
  if (cmd !== 'strip') console.log(`${done.length}개 · 경고 ${nw} · ${((Date.now() - t0) / 1000).toFixed(1)}초`);
}
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) await main();
