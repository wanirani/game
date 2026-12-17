// 풍운축구 animlib — 핵심 가공 함수 (node). tools/animlib/README.md
// 산 클립(리깅된 GLB 의 애니메이션) → 정규 프레임 → 자르기 · 거울상 · 제자리 만들기 · 순환 닫기 · 이벤트/접촉점 찾기 → 묶음 GLB.
//
// 정규 프레임(canonical frames): 30fps 로 뽑은 자세의 줄.
//   rot[key][k] = D_b(t_k) = P_b · L_b(t) · L_b(rest)⁻¹ · P_b⁻¹   (P_b = 부모 뼈의 쉬는 자세 세계 회전 — tools/pipeline/lib/skel.js)
//                 "쉬는 자세에서 캐릭터 축(x 왼쪽 · y 위 · z 앞)으로 얼마나 돌았나". 뼈의 로컬 축 · 길이와 무관해서 어느 영웅에게나 튼다.
//   root[k]     = 골반이 쉬는 자리에서 움직인 양 ÷ 골반 높이 (그래서 키가 달라도 맞는다. 미터로 바꿀 때는 × 기준 골반 높이)
// 좌표: +Y 위, 캐릭터는 +Z 를 본다, +X 는 캐릭터의 왼쪽. 키 1.8 m.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readGLB, writeGLB } from '../pipeline/lib/glbio.mjs';
import { buildModel } from '../pipeline/lib/glb.js';
import { Rig, CPose, clipFromAnim, sampleClip, applyPose, qmul, qconj, qnorm } from '../pipeline/lib/skel.js';

export { Rig, CPose, clipFromAnim, sampleClip, applyPose, readGLB, buildModel };

/** herokick/ 의 절대 경로와 이 도구가 쓰는 자리들 (전부 herokick/ 안) */
export const HK = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const DIRS = {
  clips: process.env.ANIMLIB_CLIPS ? path.resolve(process.env.ANIMLIB_CLIPS) : path.join(HK, 'assets/clips'),   // 묶음 GLB + index.json (ANIMLIB_CLIPS = 시험용 다른 폴더)
  work: path.join(HK, 'tools/pipeline/.work'),                // 영웅별 작업 폴더 (<heroId>/rigged.glb)
  raw: process.env.ANIMLIB_RAW ? path.resolve(process.env.ANIMLIB_RAW) : path.join(HK, 'tools/pipeline/.work/_clips'),          // <actionId>/raw.json (extract.mjs 가 쓴다)
  sheets: path.join(HK, 'tools/pipeline/.work/_sheets'),      // <clip>.png (shot.mjs 가 쓴다)
  manifest: path.join(HK, 'tools/pipeline/manifest'),         // <heroId>.json (rig.clipId)
  plan: path.join(HK, 'tools/pipeline/clip_plan.json'),       // 애니메이션 담당의 배정표
  overrides: path.join(HK, 'tools/animlib/overrides.json'),   // 손으로 적는 덮어쓰기
  hero: path.join(HK, 'assets/heroes/yi_sunsin.glb'),         // 기본 검사 · 캡처 모델
  docImg: path.join(HK, 'docs/img'),
};

/** 정규 프레임이 다루는 뼈 22개 (Meshy 사람형 24뼈에서 head_end · headfront 를 뺀 것) */
export const KEYS = ['hips', 'spine', 'spine1', 'spine2', 'neck', 'head', 'shoulderL', 'armL', 'forearmL', 'handL', 'shoulderR', 'armR', 'forearmR', 'handR', 'uplegL', 'legL', 'footL', 'toeL', 'uplegR', 'legR', 'footR', 'toeR'];
export const SRC_FPS = 30;
export const swapLR = (k) => (/L$/.test(k) ? k.slice(0, -1) + 'R' : /R$/.test(k) ? k.slice(0, -1) + 'L' : k);
export const cleanAnimName = (s) => String(s).replace(/^Armature\|/, '').replace(/\|baselayer$/, '');

export function loadRig(file) { const g = readGLB(file), model = buildModel(g); return { g, model, rig: new Rig(model) }; }

export function newFrames(n, dt) { const rot = {}; for (const k of KEYS) { rot[k] = new Float32Array(n * 4); for (let i = 0; i < n; i++) rot[k][i * 4 + 3] = 1; } return { n, dt, rot, root: new Float32Array(n * 3) }; }
const dot4 = (r, a, b) => r[a] * r[b] + r[a + 1] * r[b + 1] + r[a + 2] * r[b + 2] + r[a + 3] * r[b + 3];
function fixSigns(r, n) { for (let k = 1; k < n; k++) { const a = (k - 1) * 4, b = k * 4; if (dot4(r, a, b) < 0) for (let c = 0; c < 4; c++) r[b + c] = -r[b + c]; } }

/** 모델에 든 애니메이션 하나 → 30fps 정규 프레임 {n, dt, rot:{key: Float32Array(n*4)}, root: Float32Array(n*3), srcName, srcDur} */
export function framesFromAnim(rig, anim) {
  const clip = clipFromAnim(rig, anim, { loop: false });
  const dt = 1 / SRC_FPS, n = Math.max(2, Math.round(clip.duration / dt) + 1);
  const F = newFrames(n, dt), P = new CPose();
  for (let k = 0; k < n; k++) {
    sampleClip(clip, Math.min(clip.duration, k * dt), P);
    for (const key of KEYS) { const q = P.rot.get(key); if (q && q.set) F.rot[key].set(q, k * 4); }
    F.root.set(P.root, k * 3);
  }
  for (const key of KEYS) fixSigns(F.rot[key], n);
  F.srcName = cleanAnimName(anim.name); F.srcDur = clip.duration;
  return F;
}
/** GLB 파일의 애니메이션(이름을 주면 그것, 없으면 첫째) → 정규 프레임 */
export function rawFrames(file, animName = null) {
  const { model, rig } = loadRig(file);
  const anim = animName ? model.anims.find((x) => x.name === animName || cleanAnimName(x.name) === animName) : model.anims[0];
  if (!anim) throw new Error('애니메이션이 없습니다: ' + file + (animName ? ' #' + animName : ''));
  return framesFromAnim(rig, anim);
}

// ───────────────────────── raw.json (extract.mjs ↔ build.mjs) ─────────────────────────
const r5 = (v) => Math.round(v * 1e5) / 1e5;
/** 정규 프레임 → JSON 으로 쓸 수 있는 객체. extra: {id, name, src, …} */
export function framesToJSON(F, extra = {}) {
  const rot = {}; for (const k of KEYS) rot[k] = Array.from(F.rot[k], r5);
  return { v: 1, format: 'herokick-canonical-clip', ...extra, fps: Math.round(1 / F.dt), n: F.n, dur: r5((F.n - 1) * F.dt), keys: KEYS, rot, root: Array.from(F.root, r5) };
}
export function framesFromJSON(j) {
  if (j?.format !== 'herokick-canonical-clip' || !j.rot || !j.root) throw new Error('raw.json 형식이 아닙니다');
  const F = newFrames(j.n, 1 / j.fps);
  for (const k of KEYS) { const src = j.rot[k]; if (!src) continue; const r = F.rot[k]; r.set(src); for (let i = 0; i < j.n; i++) { const q = r.subarray(i * 4, i * 4 + 4), l = Math.hypot(q[0], q[1], q[2], q[3]) || 1; q[0] /= l; q[1] /= l; q[2] /= l; q[3] /= l; } fixSigns(r, j.n); }
  F.root.set(j.root); F.srcName = j.name; F.srcDur = j.dur; F.id = j.id;
  return F;
}

// ───────────────────────── 자르기 · 거울상 ─────────────────────────
/** 프레임 [a, b] (포함) 을 잘라 새 프레임으로. reverse 면 거꾸로 */
export function slice(F, a, b, reverse = false) {
  a = Math.max(0, Math.min(F.n - 2, a)); b = Math.max(a + 1, Math.min(F.n - 1, b));
  const n = b - a + 1, G = newFrames(n, F.dt);
  for (let k = 0; k < n; k++) {
    const s = reverse ? b - k : a + k;
    for (const key of KEYS) G.rot[key].set(F.rot[key].subarray(s * 4, s * 4 + 4), k * 4);
    G.root.set(F.root.subarray(s * 3, s * 3 + 3), k * 3);
  }
  for (const key of KEYS) fixSigns(G.rot[key], n);
  return G;
}

/**
 * 좌우 거울상. 캐릭터의 가운데 면(x = 0)에 비춘다:
 *   · 왼쪽 뼈 ↔ 오른쪽 뼈를 맞바꾸고
 *   · 회전 (x, y, z, w) → (x, −y, −z, w)   (회전축은 유사 벡터라 비추면 y · z 성분이 뒤집힌다)
 *   · 골반 이동 x → −x
 * 쉬는 자세가 좌우 대칭이라 가능하다 (Meshy 의 A 자세). 두 번 하면 원래대로다 (check.mjs 가 숫자로 확인).
 */
export function mirror(F) {
  const G = newFrames(F.n, F.dt);
  for (const key of KEYS) {
    const src = F.rot[swapLR(key)], dst = G.rot[key];
    for (let k = 0; k < F.n; k++) { dst[k * 4] = src[k * 4]; dst[k * 4 + 1] = -src[k * 4 + 1]; dst[k * 4 + 2] = -src[k * 4 + 2]; dst[k * 4 + 3] = src[k * 4 + 3]; }
  }
  for (let k = 0; k < F.n; k++) { G.root[k * 3] = -F.root[k * 3]; G.root[k * 3 + 1] = F.root[k * 3 + 1]; G.root[k * 3 + 2] = F.root[k * 3 + 2]; }
  return G;
}
/**
 * 몸 전체를 Y 축으로 더 돌린다 (도 · 오른손 법칙: +면 캐릭터의 왼쪽으로 돈다). 골반 회전 앞에 곱한다.
 *   keys: [[초, 도], …] — 그 사이는 부드럽게 잇고(smoothstep), 첫 키 앞 · 끝 키 뒤는 그 값 그대로.
 *   골반 이동(x, z)은 첫 키의 각만큼만 돌린다 (전체를 같은 각으로 돌릴 때 이동 방향도 같이 돌도록. 도중에 바뀌는 각으로 이동까지 돌리면 길이 휜다)
 */
export function turnY(F, keys) {
  const T = F.n - 1, r = F.rot.hips, q = [0, 0, 0, 1], x0 = F.root[0], z0 = F.root[2];
  const at = (t) => { if (t <= keys[0][0]) return keys[0][1]; for (let i = 1; i < keys.length; i++) if (t <= keys[i][0]) { const u = (t - keys[i - 1][0]) / (keys[i][0] - keys[i - 1][0] || 1), w = u * u * (3 - 2 * u); return keys[i - 1][1] * (1 - w) + keys[i][1] * w; } return keys[keys.length - 1][1]; };
  const a0 = (keys[0][1] * Math.PI) / 180, ca = Math.cos(a0), sa = Math.sin(a0);
  for (let k = 0; k <= T; k++) {
    const a = (at(k * F.dt) * Math.PI) / 180;
    qmul([0, Math.sin(a / 2), 0, Math.cos(a / 2)], r.subarray(k * 4, k * 4 + 4), q); qnorm(q); r.set(q, k * 4);
    const x = F.root[k * 3] - x0, z = F.root[k * 3 + 2] - z0;
    F.root[k * 3] = x0 + x * ca + z * sa; F.root[k * 3 + 2] = z0 - x * sa + z * ca;
  }
  fixSigns(r, F.n);
  return F;
}
/** 두 프레임 줄의 가장 큰 차이 {rot(쿼터니언 성분, 부호 무시), root} */
export function framesDiff(A, B) {
  if (A.n !== B.n) return { rot: Infinity, root: Infinity };
  let dr = 0, dp = 0;
  for (const key of KEYS) { const a = A.rot[key], b = B.rot[key]; for (let k = 0; k < A.n; k++) { const s = a[k * 4] * b[k * 4] + a[k * 4 + 1] * b[k * 4 + 1] + a[k * 4 + 2] * b[k * 4 + 2] + a[k * 4 + 3] * b[k * 4 + 3] < 0 ? -1 : 1; for (let c = 0; c < 4; c++) dr = Math.max(dr, Math.abs(a[k * 4 + c] - s * b[k * 4 + c])); } }
  for (let i = 0; i < A.root.length; i++) dp = Math.max(dp, Math.abs(A.root[i] - B.root[i]));
  return { rot: dr, root: dp };
}

/** index.json 의 클립 한 줄(meta)을 거울상에 맞게 바꾼다: 이벤트 · 접촉점의 좌우, 뺀 이동의 x */
export function mirrorMeta(m) {
  const o = { ...m };
  if (m.ev) o.ev = m.ev.map((e) => [e[0], swapLR(e[1]), ...e.slice(2)]);
  if (m.pts) o.pts = m.pts.map((p) => ({ ...p, limb: swapLR(p.limb), p: [neg0(-p.p[0]), p.p[1], p.p[2]], ...(p.dir ? { dir: [neg0(-p.dir[0]), p.dir[1], p.dir[2]] } : {}), ...(p.rv ? { rv: [neg0(-p.rv[0]), p.rv[1], p.rv[2]] } : {}) }));
  if (m.travel) o.travel = [neg0(-m.travel[0]), m.travel[1]];
  if (typeof m.aim === 'number') o.aim = neg0(-m.aim);
  if (m.dive) o.dive = { ...m.dive, dir: [neg0(-m.dive.dir[0]), m.dive.dir[1]] };
  return o;
}
const neg0 = (v) => (v === 0 ? 0 : v);   // -0 을 JSON 에 쓰지 않는다

// ───────────────────────── 죽은 구간 · 이동 · 순환 ─────────────────────────
/** 프레임 사이 "움직임 양" (뼈 회전 각속도 합 rad/s + 골반 속도) — 죽은 구간 찾기용 */
export function energy(F) {
  const e = new Float32Array(F.n);
  for (let k = 1; k < F.n; k++) {
    let s = 0;
    for (const key of KEYS) { const d = Math.abs(dot4(F.rot[key], (k - 1) * 4, k * 4)); s += 2 * Math.acos(Math.min(1, d)); }
    const dx = F.root[k * 3] - F.root[k * 3 - 3], dy = F.root[k * 3 + 1] - F.root[k * 3 - 2], dz = F.root[k * 3 + 2] - F.root[k * 3 - 1];
    e[k] = (s + 4 * Math.hypot(dx, dy, dz)) / F.dt;
  }
  e[0] = e[1] ?? 0;
  return e;
}
/** 앞뒤의 죽은 프레임을 뺀 [a, b]. head/tail: 문턱(상위 10% 움직임의 비율) */
export function autoTrim(F, head = 0.12, tail = 0.07, pad = 2) {
  const e = energy(F), s = Array.from(e).sort((x, y) => x - y), ref = s[Math.floor(s.length * 0.9)] || 1;
  let a = 0, b = F.n - 1;
  while (a < F.n - 3 && e[a + 1] < ref * head) a++;
  while (b > a + 3 && e[b] < ref * tail) b--;
  return [Math.max(0, a - pad), Math.min(F.n - 1, b + pad)];
}

function gauss(arr, n, stride, off, sigma) {   // 반사 채움 가우시안 저역 통과
  const R = Math.max(1, Math.ceil(sigma * 3)), w = []; let ws = 0;
  for (let i = -R; i <= R; i++) { const v = Math.exp(-0.5 * (i / sigma) ** 2); w.push(v); ws += v; }
  const out = new Float32Array(n);
  for (let k = 0; k < n; k++) { let s = 0; for (let i = -R; i <= R; i++) { let j = k + i; if (j < 0) j = -j; if (j > n - 1) j = 2 * (n - 1) - j; j = Math.max(0, Math.min(n - 1, j)); s += arr[j * stride + off] * w[i + R]; } out[k] = s / ws; }
  return out;
}
/**
 * 골반 수평 이동 다듬기 (제자리 만들기). 캐릭터 위치는 게임이 정하므로 클립에서는 뺀다.
 *   xz: 'loop' 직선 성분 + 평균 제거 (순환 클립)
 *       'auto' 느린 이동(σ = 0.18초 저역 통과)만 빼고 빠른 흔들림(무게 이동)은 남김 (한 번짜리 클립)
 *       'keep' 첫 프레임을 원점으로만 (제자리 동작 · 이동까지 클립에 맡길 때)
 *   y : 'keep' | 'detrend'(끝 높이를 처음과 같게) | 'zero'
 * 돌려주는 값: 뺀 이동 {travel:[x, z] (골반 높이 단위), moveT:[t0, t1] 그 이동의 5–95% 가 일어난 구간(초)}
 */
export function fixRoot(F, xz = 'auto', y = 'keep', sigmaSec = 0.18) {
  const n = F.n, r = F.root, T = n - 1;
  const x0 = r[0], z0 = r[2], x1 = r[T * 3], z1 = r[T * 3 + 2];
  const info = { travel: [x1 - x0, z1 - z0], moveT: [0, T * F.dt] };
  if (xz === 'loop') {
    let mx = 0, mz = 0;
    for (let k = 0; k < n; k++) { const u = k / T; r[k * 3] -= x0 + (x1 - x0) * u; r[k * 3 + 2] -= z0 + (z1 - z0) * u; mx += r[k * 3]; mz += r[k * 3 + 2]; }
    for (let k = 0; k < n; k++) { r[k * 3] -= mx / n; r[k * 3 + 2] -= mz / n; }
  } else if (xz === 'auto') {
    const sx = gauss(r, n, 3, 0, sigmaSec / F.dt), sz = gauss(r, n, 3, 2, sigmaSec / F.dt);
    const tot = Math.hypot(sx[T] - sx[0], sz[T] - sz[0]);
    if (tot > 0.05) {
      const ax = (sx[T] - sx[0]) / tot, az = (sz[T] - sz[0]) / tot; let a = 0, b = T;
      for (let k = 0; k < n; k++) { const p = ((sx[k] - sx[0]) * ax + (sz[k] - sz[0]) * az) / tot; if (p < 0.05) a = k; if (p < 0.95) b = Math.min(T, k + 1); }
      info.moveT = [a * F.dt, b * F.dt];
    }
    for (let k = 0; k < n; k++) { r[k * 3] -= sx[k]; r[k * 3 + 2] -= sz[k]; }
    const a0 = r[0], c0 = r[2], a1 = r[T * 3], c1 = r[T * 3 + 2];
    for (let k = 0; k < n; k++) { const u = k / T; r[k * 3] -= a0 + (a1 - a0) * u; r[k * 3 + 2] -= c0 + (c1 - c0) * u; }
  } else { for (let k = 0; k < n; k++) { r[k * 3] -= x0; r[k * 3 + 2] -= z0; } }
  if (y === 'detrend') { const y0 = r[1], y1 = r[T * 3 + 1]; for (let k = 0; k < n; k++) r[k * 3 + 1] -= (y1 - y0) * (k / T); }
  else if (y === 'zero') for (let k = 0; k < n; k++) r[k * 3 + 1] = 0;
  return info;
}

const poseDist = (F, a, b) => { let s = 0; for (const key of KEYS) { const r = F.rot[key], d = Math.abs(dot4(r, a * 4, b * 4)); s += 1 - Math.min(1, d); } return s + 2 * Math.abs(F.root[a * 3 + 1] - F.root[b * 3 + 1]); };
/** 가장 잘 이어지는 순환 구간 [a, b] (길이 minSec ~ maxSec). 돌려주는 값 [a, b, 어긋남] */
export function findLoop(F, minSec, maxSec, from = 0, to = F.n - 1) {
  const lo = Math.round(minSec / F.dt), hi = Math.round(maxSec / F.dt); let best = [from, Math.min(to, from + lo), 1e9];
  for (let a = from; a + lo <= to - 1; a++) for (let b = a + lo; b <= Math.min(to - 1, a + hi); b++) {
    const c = poseDist(F, a, b) + poseDist(F, a + 1, b + 1);
    if (c < best[2]) best = [a, b, c];
  }
  return best;
}
/** 끝 자세를 첫 자세와 같게 만든다 (끝의 W 프레임에 걸쳐 차이를 나눠 넣음). 돌려주는 값: 남은 어긋남 */
export function closeLoop(F, W = 6) {
  const n = F.n, T = n - 1; W = Math.max(1, Math.min(W, T));
  const q = [0, 0, 0, 1], D = [0, 0, 0, 1], c = [0, 0, 0, 1];
  for (const key of KEYS) {
    const r = F.rot[key]; qmul(r.subarray(0, 4), qconj(r.subarray(T * 4, T * 4 + 4), c), D); qnorm(D);
    if (D[3] < 0) { D[0] = -D[0]; D[1] = -D[1]; D[2] = -D[2]; D[3] = -D[3]; }
    for (let k = T - W + 1; k <= T; k++) {
      const u = (k - (T - W)) / W, w = u * u * (3 - 2 * u);
      const Dw = qnorm([D[0] * w, D[1] * w, D[2] * w, 1 - w + D[3] * w]);
      qmul(Dw, r.subarray(k * 4, k * 4 + 4), q); qnorm(q); r.set(q, k * 4);
    }
    fixSigns(r, n);
  }
  for (let ch = 0; ch < 3; ch++) { const d = F.root[ch] - F.root[T * 3 + ch]; for (let k = T - W + 1; k <= T; k++) { const u = (k - (T - W)) / W; F.root[k * 3 + ch] += d * u * u * (3 - 2 * u); } }
  return poseDist(F, 0, T);
}

/** 다른 fps 로 다시 뽑는다 (길이는 그대로) */
export function resample(F, fps) {
  const dur = (F.n - 1) * F.dt, M = Math.max(1, Math.round(dur * fps)), G = newFrames(M + 1, dur / M);
  for (let i = 0; i <= M; i++) {
    const t = (i / M) * (F.n - 1), k = Math.min(F.n - 2, Math.floor(t)), u = t - k;
    for (const key of KEYS) {
      const r = F.rot[key], a = k * 4, b = a + 4, s = dot4(r, a, b) < 0 ? -u : u;
      G.rot[key].set(qnorm([r[a] * (1 - u) + r[b] * s, r[a + 1] * (1 - u) + r[b + 1] * s, r[a + 2] * (1 - u) + r[b + 2] * s, r[a + 3] * (1 - u) + r[b + 3] * s]), i * 4);
    }
    for (let c = 0; c < 3; c++) G.root[i * 3 + c] = F.root[k * 3 + c] * (1 - u) + F.root[k * 3 + 3 + c] * u;
  }
  for (const key of KEYS) fixSigns(G.rot[key], G.n);
  return G;
}

// ───────────────────────── 관절 위치 (FK) · 이벤트 ─────────────────────────
/** 프레임 k 를 정규 자세 P 에 */
export function poseAt(F, k, P) {
  P.clear();
  for (const key of KEYS) { const q = P.q(key), r = F.rot[key]; q[0] = r[k * 4]; q[1] = r[k * 4 + 1]; q[2] = r[k * 4 + 2]; q[3] = r[k * 4 + 3]; }
  P.root[0] = F.root[k * 3]; P.root[1] = F.root[k * 3 + 1]; P.root[2] = F.root[k * 3 + 2];
  return P;
}
const FK_BONES = ['hips', 'spine2', 'head', 'headfront', 'armL', 'armR', 'forearmL', 'forearmR', 'handL', 'handR', 'uplegL', 'uplegR', 'legL', 'legR', 'footL', 'footR', 'toeL', 'toeR'];
/**
 * 뼈대 rig 에 프레임마다 자세를 입혀 관절 위치(m, 모델 공간)를 잰다. 각 Float32Array(n*3).
 *   뼈: hips spine2 head headfront arm* forearm* hand* upleg* leg* foot*(발목) toe*(발볼)
 *   타격점: instep*(발등 = 발목과 발볼의 가운데), fist*(주먹 = 손목에서 팔 방향으로 9 cm), brow(이마 = headfront 뼈, 없으면 머리 뼈 앞 위)
 *   rest: 쉬는 자세의 같은 점들 {이름: [x, y, z]} — 발이 서 있을 때의 높이를 알기 위해
 */
export function fk(F, rig, fistLen = 0.09) {
  const out = { rest: {} }, P = new CPose(), have = FK_BONES.filter((nm) => rig.key.has(nm));
  const derived = ['instepL', 'instepR', 'fistL', 'fistR', 'brow'];
  for (const nm of [...have, ...derived]) out[nm] = new Float32Array(F.n * 3);
  const read = (dst, k) => {
    for (const nm of have) { const j = rig.key.get(nm) * 16; for (let c = 0; c < 3; c++) dst[nm][k * 3 + c] = rig.world[j + 12 + c]; }
    for (const s of ['L', 'R']) {
      const f = dst['foot' + s], t = dst['toe' + s], h = dst['hand' + s], fa = dst['forearm' + s], o = k * 3;
      for (let c = 0; c < 3; c++) dst['instep' + s][o + c] = (f[o + c] + t[o + c]) / 2;
      const dx = h[o] - fa[o], dy = h[o + 1] - fa[o + 1], dz = h[o + 2] - fa[o + 2], l = Math.hypot(dx, dy, dz) || 1;
      dst['fist' + s][o] = h[o] + (dx / l) * fistLen; dst['fist' + s][o + 1] = h[o + 1] + (dy / l) * fistLen; dst['fist' + s][o + 2] = h[o + 2] + (dz / l) * fistLen;
    }
    if (dst.headfront) for (let c = 0; c < 3; c++) dst.brow[k * 3 + c] = dst.headfront[k * 3 + c];
    else { const o = k * 3; dst.brow[o] = dst.head[o]; dst.brow[o + 1] = dst.head[o + 1] + 0.1; dst.brow[o + 2] = dst.head[o + 2] + 0.09; }   // headfront 뼈가 없는 뼈대: 머리 뼈 앞 위 (돌지 않는 어림값)
  };
  for (let k = 0; k < F.n; k++) { applyPose(rig, poseAt(F, k, P)); read(out, k); }
  const R = {}; for (const nm of [...have, ...derived]) R[nm] = new Float32Array(3);
  applyPose(rig, P.clear()); read(R, 0);
  for (const nm of Object.keys(R)) out.rest[nm] = Array.from(R[nm]);
  return out;
}
/** 타격 부위 이름 → fk() 결과에서 재는 점 */
export const LIMB_POINT = { footR: 'instepR', footL: 'instepL', handR: 'fistR', handL: 'fistL', head: 'brow' };
export const LIMBS = Object.keys(LIMB_POINT);
/** 두 부위의 가운데 점 줄 ('hands' = 두 주먹, 'feet' = 두 발등) */
export function limbTrack(J, limb) {
  if (LIMB_POINT[limb]) return J[LIMB_POINT[limb]];
  const pair = limb === 'hands' ? ['fistL', 'fistR'] : limb === 'feet' ? ['instepL', 'instepR'] : null;
  if (!pair) throw new Error('모르는 부위: ' + limb + ' (footR footL handR handL head hands feet)');
  const a = J[pair[0]], b = J[pair[1]], o = new Float32Array(a.length); for (let i = 0; i < a.length; i++) o[i] = (a[i] + b[i]) / 2; return o;
}

/** 뼈대의 "지금 자세"에서 타격 부위의 자리 [x, y, z] (fk() 와 같은 규칙 — 한 순간만 잴 때) */
export function limbNow(rig, limb, fistLen = 0.09) {
  const at = (k) => { const j = rig.key.get(k); return j == null ? null : [rig.world[j * 16 + 12], rig.world[j * 16 + 13], rig.world[j * 16 + 14]]; };
  const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
  const fist = (s) => { const h = at('hand' + s), f = at('forearm' + s), d = [h[0] - f[0], h[1] - f[1], h[2] - f[2]], l = Math.hypot(...d) || 1; return [h[0] + (d[0] / l) * fistLen, h[1] + (d[1] / l) * fistLen, h[2] + (d[2] / l) * fistLen]; };
  const instep = (s) => mid(at('foot' + s), at('toe' + s));
  switch (limb) {
    case 'footL': return instep('L'); case 'footR': return instep('R'); case 'feet': return mid(instep('L'), instep('R'));
    case 'handL': return fist('L'); case 'handR': return fist('R'); case 'hands': return mid(fist('L'), fist('R'));
    case 'head': { const b = at('headfront'); if (b) return b; const h = at('head'); return [h[0], h[1] + 0.1, h[2] + 0.09]; }
    default: return at(limb);
  }
}

/** 점의 속도 벡터 (가운데 차분) Float32Array(n*3) 과 빠르기 Float32Array(n) */
export function velocity(pos, n, dt) {
  const v = new Float32Array(n * 3), s = new Float32Array(n);
  for (let k = 0; k < n; k++) {
    const a = Math.max(0, k - 1), b = Math.min(n - 1, k + 1), h = (b - a) * dt || dt;
    for (let c = 0; c < 3; c++) v[k * 3 + c] = (pos[b * 3 + c] - pos[a * 3 + c]) / h;
    s[k] = Math.hypot(v[k * 3], v[k * 3 + 1], v[k * 3 + 2]);
  }
  return { v, s };
}
export const speedOf = (pos, n, dt) => { const v = new Float32Array(n); for (let k = 1; k < n; k++) v[k] = Math.hypot(pos[k * 3] - pos[k * 3 - 3], pos[k * 3 + 1] - pos[k * 3 - 2], pos[k * 3 + 2] - pos[k * 3 - 1]) / dt; v[0] = v[1] ?? 0; return v; };
/** 봉우리 찾기: 값이 thr 넘고 좌우 w 프레임 안에서 가장 큰 곳 */
export function peaks(v, thr, w = 5) {
  const out = [];
  for (let k = 0; k < v.length; k++) { if (v[k] < thr) continue; let ok = true; for (let i = Math.max(0, k - w); i <= Math.min(v.length - 1, k + w); i++) if (v[i] > v[k] || (v[i] === v[k] && i < k)) { ok = false; break; } if (ok) out.push(k); }
  return out;
}

/**
 * 타격 · 접촉 순간 찾기 (슛 · 헤더 · 주먹 · 발차기 · 세이브 공통).
 *   limbs : 후보 부위들. 봉우리 빠르기가 가장 큰 부위가 타격 부위다 (디딤발도 움직이지만 차는 발이 훨씬 빠르다).
 *   hits  : 찾을 타격 수 (빠른 순으로 고르고 시간순으로 돌려준다)
 *   at    : 'speed'   부위가 가장 빠른 순간 (기본 — 슛은 발이 가장 빠를 때 공에 닿는다)
 *           'forward' 앞(+z) 속도가 가장 큰 순간
 *           'reach'   빠른 구간 안에서 몸통(골반)에서 가장 멀리 뻗은 순간 (주먹 · 밀어차기 — 다 뻗었을 때 닿는다)
 *   from/to: 찾는 구간(초)
 * 돌려주는 값: [{k(프레임, 소수), t(초), limb, p:[x,y,z] m, dir:[단위 속도 방향], spd m/s, strike:[t0,t1] 빠른 구간}]
 */
export function detectStrikes(F, J, { limbs = ['footR', 'footL'], hits = 1, at = 'speed', from = 0, to = Infinity, minSep = 0.2 } = {}) {
  const n = F.n, dt = F.dt, ka = Math.max(0, Math.round(from / dt)), kb = Math.min(n - 1, Math.round(Math.min(to, (n - 1) * dt) / dt));
  const cands = [];
  for (const limb of limbs) {
    const pos = limbTrack(J, limb), { v, s } = velocity(pos, n, dt);
    const win = s.subarray(ka, kb + 1); let mx = 0; for (const x of win) mx = Math.max(mx, x);
    for (const k0 of peaks(win, mx * 0.5, 4)) cands.push({ limb, k: k0 + ka, spd: s[k0 + ka], pos, v, s });
  }
  cands.sort((a, b) => b.spd - a.spd);
  const sep = Math.max(1, Math.round(minSep / dt)), picked = [];
  for (const c of cands) { if (picked.length >= hits) break; if (picked.some((p) => Math.abs(p.k - c.k) < sep)) continue; picked.push(c); }
  picked.sort((a, b) => a.k - b.k);
  return picked.map(({ limb, k, pos, v, s }) => {
    let a = k, b = k; while (a > ka && s[a - 1] > s[k] * 0.45) a--; while (b < kb && s[b + 1] > s[k] * 0.45) b++;
    let kc = k;
    if (at === 'forward') { for (let i = a; i <= b; i++) if (v[i * 3 + 2] > v[kc * 3 + 2]) kc = i; }
    else if (at === 'reach') { const d = (i) => Math.hypot(pos[i * 3] - J.hips[i * 3], pos[i * 3 + 2] - J.hips[i * 3 + 2]) + 0.5 * Math.abs(pos[i * 3 + 1] - J.hips[i * 3 + 1]); for (let i = k; i <= Math.min(kb, b + 3); i++) if (d(i) > d(kc)) kc = i; }
    // 봉우리의 소수 프레임 (포물선 맞춤) — 30fps 격자보다 정확한 접촉 시각
    let kf = kc;
    if (at !== 'reach' && kc > 0 && kc < n - 1) { const f = at === 'forward' ? (i) => v[i * 3 + 2] : (i) => s[i], y0 = f(kc - 1), y1 = f(kc), y2 = f(kc + 1), den = y0 - 2 * y1 + y2; if (den < -1e-9) kf = kc + Math.max(-0.5, Math.min(0.5, (0.5 * (y0 - y2)) / den)); }
    const i0 = Math.max(0, Math.min(n - 2, Math.floor(kf))), u = kf - i0, lerp = (arr, c) => arr[i0 * 3 + c] * (1 - u) + arr[i0 * 3 + 3 + c] * u;
    const p = [lerp(pos, 0), lerp(pos, 1), lerp(pos, 2)], vv = [lerp(v, 0), lerp(v, 1), lerp(v, 2)], sp = Math.hypot(vv[0], vv[1], vv[2]) || 1;
    return { k: kf, t: kf * dt, limb, p, dir: [vv[0] / sp, vv[1] / sp, vv[2] / sp], spd: sp, strike: [a * dt, b * dt] };
  });
}

/** 발바닥 높이 줄: 발목 · 발볼이 서 있을 때보다 얼마나 떠 있나 (둘 중 낮은 쪽, m). 0 근처 = 땅을 디딤 */
export function soleHeight(J, n, side) {
  const h = new Float32Array(n), f = J['foot' + side], t = J['toe' + side], f0 = J.rest['foot' + side][1], t0 = J.rest['toe' + side][1];
  for (let k = 0; k < n; k++) h[k] = Math.min(f[k * 3 + 1] - f0, t[k * 3 + 1] - t0);
  return h;
}
/**
 * 발 디딤 순간들 [프레임…]: 발바닥이 내려와 땅 가까이에 닿는 프레임. loop 면 두 바퀴 돌려 이음매에 걸친 디딤도 잡는다.
 * (원본 도구와 같은 규칙: 그 클립에서 발이 움직인 높이 범위 R 의 아래 30% + 6 cm 안으로 내려오면 디딤, 55% 위로 올라가면 뗌)
 */
export function footPlants(J, n, side, loop = false) {
  const f = J['foot' + side], t = J['toe' + side], h = new Float32Array(n); let mn = 1e9, mx = -1e9;
  for (let k = 0; k < n; k++) { h[k] = Math.min(f[k * 3 + 1] - 0.07, t[k * 3 + 1]); mn = Math.min(mn, h[k]); mx = Math.max(mx, h[k]); }
  const R = mx - mn, out = []; if (R < 0.035) return out;
  const isDown = (k) => h[k] < mn + R * 0.3 && h[k] < mn + 0.06, isUp = (k) => h[k] > mn + R * 0.55;
  if (loop) { let down = false; const m = n - 1; for (let i = 1; i < 2 * m + 1; i++) { const k = i % m; if (!down && isDown(k)) { down = true; if (i > m) out.push(k); } else if (down && isUp(k)) down = false; } }
  else { let down = h[0] < mn + R * 0.4; for (let k = 1; k < n; k++) { if (!down && isDown(k)) { down = true; out.push(k); } else if (down && isUp(k)) down = false; } }
  return out.sort((a, b) => a - b);
}
/**
 * 뜀: 두 발이 모두 땅에서 뜬 구간들 [{takeoff, land, limb, p}] (프레임). limb = 먼저 닿는 발 (동시에 닿으면 'feet'), p = 그 발의 자리.
 * 뜬 채로 시작하는 클립은 takeoff 가 null, 뜬 채로 끝나는 클립은 land 가 null 이다 (뜀을 도약 · 공중 · 착지로 나눠 자른 경우).
 * lift: 발바닥이 이만큼(m) 넘게 뜨면 뜬 것으로 본다. minFrames 보다 짧은 뜸은 버린다(달리기의 공중 구간 등).
 */
export function detectAir(F, J, { lift = 0.08, minFrames = 4 } = {}) {
  const n = F.n, hL = soleHeight(J, n, 'L'), hR = soleHeight(J, n, 'R'), out = [];
  let start = -1;
  for (let k = 0; k <= n; k++) {
    const up = k < n && hL[k] > lift && hR[k] > lift;
    if (up && start < 0) start = k;
    else if (!up && start >= 0) {
      if (k - start >= minFrames && k < n) {
        const both = Math.abs(hL[k] - hR[k]) < 0.04 && hL[k] <= lift && hR[k] <= lift, limb = both ? 'feet' : hL[k] < hR[k] ? 'footL' : 'footR', tr = limbTrack(J, limb);
        out.push({ takeoff: start > 0 ? start - 1 : null, land: k, limb, p: [tr[k * 3], 0, tr[k * 3 + 2]] });
      } else if (k - start >= minFrames && start > 0) out.push({ takeoff: start - 1, land: null, limb: null, p: null });   // 뜬 채로 클립이 끝남

      start = -1;
    }
  }
  return out;
}
/** 몸이 바닥에 닿는 순간 (쓰러짐 · 다이빙): 골반이 가장 낮은 높이 근처에 처음 닿는 프레임. 서 있다가 낮아질 때만. 없으면 -1 */
export function bodyDown(F, J, hipRef) {
  const n = F.n; let mn = 1e9; for (let k = 0; k < n; k++) mn = Math.min(mn, J.hips[k * 3 + 1]);
  if (!(mn < hipRef * 0.5 && J.hips[1] > hipRef * 0.7)) return -1;
  for (let k = 1; k < n; k++) if (J.hips[k * 3 + 1] < mn + 0.06) return k;
  return -1;
}

// ───────────────────────── 묶음 GLB 쓰기 ─────────────────────────
/** 정규 프레임 → 기준 뼈대의 glTF 애니메이션 조각 {times, tracks:[{node, key, q:Int16Array}], root:{node, v:Float32Array}} */
export function toLocal(F, rig, eps = 1e-5) {
  const tracks = [], q = [0, 0, 0, 1], a = [0, 0, 0, 1], b = [0, 0, 0, 1];
  for (const key of KEYS) {
    const j = rig.key.get(key); if (j == null) continue;
    const r = F.rot[key]; let moved = false;
    for (let k = 0; k < F.n && !moved; k++) if (1 - Math.abs(r[k * 4 + 3]) > eps) moved = true;   // 쉬는 자세에서 약 0.5° 넘게 벗어난 적이 있나
    if (!moved) continue;
    const Pw = rig.parWR.subarray(j * 4, j * 4 + 4), Lr = rig.restR.subarray(j * 4, j * 4 + 4), out = new Int16Array(F.n * 4);
    for (let k = 0; k < F.n; k++) { qmul(qconj(Pw, a), r.subarray(k * 4, k * 4 + 4), b); qmul(b, Pw, a); qmul(a, Lr, q); qnorm(q); for (let c = 0; c < 4; c++) out[k * 4 + c] = Math.round(q[c] * 32767); }
    tracks.push({ node: j, key, q: out });
  }
  const j = rig.key.get('hips'), v = new Float32Array(F.n * 3), k0 = rig.restHipY / (rig.restWS[j] || 1), Pc = qconj(rig.parWR.subarray(j * 4, j * 4 + 4), [0, 0, 0, 1]);
  for (let k = 0; k < F.n; k++) {
    const p = [F.root[k * 3] * k0, F.root[k * 3 + 1] * k0, F.root[k * 3 + 2] * k0];
    const tx = 2 * (Pc[1] * p[2] - Pc[2] * p[1]), ty = 2 * (Pc[2] * p[0] - Pc[0] * p[2]), tz = 2 * (Pc[0] * p[1] - Pc[1] * p[0]);
    v[k * 3] = rig.restT[j * 3] + p[0] + Pc[3] * tx + Pc[1] * tz - Pc[2] * ty; v[k * 3 + 1] = rig.restT[j * 3 + 1] + p[1] + Pc[3] * ty + Pc[2] * tx - Pc[0] * tz; v[k * 3 + 2] = rig.restT[j * 3 + 2] + p[2] + Pc[3] * tz + Pc[0] * ty - Pc[1] * tx;
  }
  const times = new Float32Array(F.n); for (let k = 0; k < F.n; k++) times[k] = +(k * F.dt).toFixed(5);
  return { times, tracks, root: { node: j, v } };
}

/**
 * 뼈대 + 스킨 + 애니메이션만 든 GLB (메시 없음) 를 쓴다. refJson: 기준 뼈대 GLB 의 JSON (노드 · 스킨을 빌린다).
 * items: [{name, L(toLocal 결과), it?}] — 클립마다 버퍼뷰 하나: [시각 f32][골반 이동 f32×3][회전 int16×4 × 뼈…]. it 가 있으면 it.bytes 에 크기를 적는다.
 */
export function writeClipGLB(outPath, refJson, items) {
  const chunks = []; let size = 0; const views = [], accessors = [], animations = [];
  const push = (bytes) => { const pad = (4 - (size % 4)) % 4; if (pad) { chunks.push(new Uint8Array(pad)); size += pad; } chunks.push(new Uint8Array(bytes.buffer, bytes.byteOffset, bytes.byteLength)); size += bytes.byteLength; };
  for (const { name, L, it } of items) {
    const n = L.times.length, start = size + ((4 - (size % 4)) % 4);
    push(L.times); push(L.root.v); for (const t of L.tracks) push(t.q);
    const bv = views.length; views.push({ buffer: 0, byteOffset: start, byteLength: size - start });
    const aT = accessors.length; accessors.push({ bufferView: bv, byteOffset: 0, componentType: 5126, count: n, type: 'SCALAR', min: [0], max: [L.times[n - 1]] });
    const samplers = [], channels = [];
    accessors.push({ bufferView: bv, byteOffset: n * 4, componentType: 5126, count: n, type: 'VEC3' });
    samplers.push({ input: aT, output: accessors.length - 1 }); channels.push({ sampler: 0, target: { node: L.root.node, path: 'translation' } });
    L.tracks.forEach((t, i) => { accessors.push({ bufferView: bv, byteOffset: n * 16 + i * n * 8, componentType: 5122, normalized: true, count: n, type: 'VEC4' }); samplers.push({ input: aT, output: accessors.length - 1 }); channels.push({ sampler: samplers.length - 1, target: { node: t.node, path: 'rotation' } }); });
    animations.push({ name, samplers, channels });
    if (it) it.bytes = size - start;
  }
  const J = refJson;
  const nodes = J.nodes.map((nd) => { const o = { name: nd.name }; for (const k of ['children', 'translation', 'rotation', 'scale', 'matrix']) if (nd[k]) o[k] = nd[k]; return o; });
  const json = { asset: { version: '2.0', generator: 'herokick tools/animlib' }, scene: 0, scenes: [{ nodes: J.scenes[J.scene ?? 0].nodes }], nodes, skins: [{ joints: J.skins[0].joints }], animations, accessors, bufferViews: views };
  const bin = new Uint8Array(size); { let o = 0; for (const ch of chunks) { bin.set(ch, o); o += ch.byteLength; } }
  return writeGLB(outPath, json, bin);
}

/** 묶음 GLB 를 읽어 {이름: 정규 클립(skel.js clipFromAnim 결과)} 으로 — 검사용 (게임은 src/gfx/animlib.js 를 쓴다) */
export function readGroup(file) {
  const model = buildModel(readGLB(file)), rig = new Rig(model), out = {};
  for (const a of model.anims) out[a.name] = clipFromAnim(rig, a, { name: a.name, loop: false });
  return { model, rig, clips: out };
}
/** 정규 클립(시각마다 표본) → 정규 프레임 (fps 로 다시 뽑음) */
export function framesFromClip(clip, fps = SRC_FPS) {
  const n = Math.max(2, Math.round(clip.duration * fps) + 1), F = newFrames(n, clip.duration / (n - 1)), P = new CPose();
  for (let k = 0; k < n; k++) { sampleClip(clip, Math.min(clip.duration, k * F.dt), P); for (const key of KEYS) { const q = P.rot.get(key); if (q && q.set) F.rot[key].set(q, k * 4); } F.root.set(P.root, k * 3); }
  for (const key of KEYS) fixSigns(F.rot[key], n);
  return F;
}

export const readJSON = (f, dflt = null) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { if (e.code === 'ENOENT') return dflt; throw new Error(f + ': ' + e.message); } };
export const opts = (argv = process.argv.slice(2)) => ({ args: argv.filter((a) => !a.startsWith('--')), opt: Object.fromEntries(argv.filter((a) => a.startsWith('--')).map((a) => { const i = a.indexOf('='); return i < 0 ? [a.slice(2), '1'] : [a.slice(2, i), a.slice(i + 1)]; })) });
