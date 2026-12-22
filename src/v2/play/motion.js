// v2 play — 움직임: 놀이 상태(sim.js 의 영웅 · 적) → 보는 방향 + 클립. docs/v2/PLAY_API.md §0 · docs/v2/ANIM_LIBRARY.md §4
// 규칙이 방향(dirX,dirZ)과 시간(moveT · animT · gait …)을 정하고, 여기서는 그것을 그림으로 옮기기만 한다:
//   · 방향은 부드럽게 따라 돈다. 스틱을 반대로 꺾어도 도는 쪽이 오락가락하지 않게 한번 정한 쪽으로 끝까지 돈다
//   · 달리기 · 걷기 클립의 시각은 규칙의 걸음 주기(gait)에서 온다 → 발 디딤과 땅 위 속도가 맞는다(발이 미끄러지지 않는다)
//   · 공격 클립은 "칼이 빠르게 지나가는 구간(strike)"이 규칙의 판정 구간(hit)과 겹치게 시간을 접는다
//   · 클립은 공용 라이브러리(assets/v2/char3d/clips/)를 처음 불릴 때 스스로 받아 붙인다. 받기 전에는 시범판의 클립으로 돈다
import { Rig, clipFromAnim, qmul, qconj, sampleClip, applyPose, CPose } from '../char3d/skel.js';
import { ASK, BP, CARRY, bodyOf, bodyStep, carryWeapon, stepFoot } from '../char3d/body.js';
import { driveHero as driveHeroProto } from '../char3d/hero3d.js';
import { loadAnimLib } from './animlib.js';
import { TUNE } from './tune.js';
import { KINDS } from './enemies.js';

const GROUPS = ['locomotion', 'combat', 'reactions', 'magic', 'enemy'];
const LIB = { clips: null, promise: null, failed: false };
const LEGS = ['uplegL', 'uplegR', 'legL', 'legR', 'footL', 'footR', 'toeL', 'toeR'];
const wrapPi = (a) => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const hyp = (x, z) => Math.sqrt(x * x + z * z), hyp3 = (x, y, z) => Math.sqrt(x * x + y * y + z * z);   // (Math.hypot 은 부를 때마다 임시 배열을 만든다)
/** 사원수 정규화 (Math.hypot 은 부를 때마다 임시 배열을 만든다 — requests.md core-verify) */
const qnorm = (a) => { const l = Math.sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2] + a[3] * a[3]) || 1; a[0] /= l; a[1] /= l; a[2] /= l; a[3] /= l; return a; };

const indexUrlOf = (asset) => String(asset?.url ?? 'assets/v2/char3d/kael.glb').replace(/[^/]*$/, 'clips/index.json');
/** 이미 받아 둔 클립 묶음을 쓴다 (node 검사 · 장면이 먼저 받았을 때) */
export function usePlayClips(clips) { LIB.clips = clips; }
export function playClipsReady() { return !!LIB.clips; }
/** 라이브러리를 받아(한 번만) asset.clips 에 붙인다. asset = loadCharAsset 결과, 또는 index.json 주소 */
export async function loadPlayClips(assetOrUrl) {
  if (!LIB.clips) {
    const url = typeof assetOrUrl === 'string' ? assetOrUrl : indexUrlOf(assetOrUrl);
    LIB.promise ??= loadAnimLib(url, { groups: GROUPS }).then((l) => { LIB.clips = l.clips; return l.clips; }, (e) => { LIB.failed = true; console.warn('[play] clip library not loaded:', e?.message ?? e); return null; });
    await LIB.promise;
  }
  if (assetOrUrl && typeof assetOrUrl === 'object') attach(assetOrUrl, true);
  return LIB.clips;
}
/**
 * 모델 파일에 든 클립 하나를 이름으로 찾아 asset.clips 에 더한다 (float_idle · fly 처럼 라이브러리에 없는 것만 — 필요한 이름만 만들어 첫 틱이 무겁지 않게).
 * 있으면(또는 만들었으면) true
 */
function ownClip(asset, name) {
  if (!name) return false;
  if (asset.clips[name]) return true;
  const miss = (asset._playMiss ??= new Set()); if (miss.has(name)) return false;
  const a = (asset.model.anims ?? []).find((q) => String(q.name).replace(/[^A-Za-z0-9_]/g, '_') === name);
  if (!a) { miss.add(name); return false; }
  const loop = /idle|walk|run|fly|float|flap/i.test(name);
  asset.clips[name] = clipFromAnim((asset._playRig ??= new Rig(asset.model)), a, { name, loop, inPlace: loop, rootRel: !loop });
  return true;
}
/** 캐릭터 자료에 라이브러리 클립을 붙인다. 붙었으면(또는 필요 없으면) true. 장면이 이미 붙여 두었으면 그대로 쓴다 (다시 받지 않는다) */
function attach(asset, useLib) {
  if (asset._play) return true;
  if (!useLib || (asset.clips.roll?.meta && asset.clips.atk3 && asset.clips.idle_combat)) { asset._play = true; return true; }
  if (!LIB.clips) {
    if (!LIB.promise && !LIB.failed && typeof fetch === 'function' && typeof location !== 'undefined') loadPlayClips(indexUrlOf(asset));
    return false;
  }
  Object.assign(asset.clips, LIB.clips);
  asset._play = true;
  return true;
}
/** 종류표가 이름으로 부르는 클립 가운데 모델 파일에만 있는 것을 꺼내 둔다 (자료마다 한 번) */
function attachKind(asset, D) {
  if (asset._playKind === D) return;
  asset._playKind = D;
  for (const k in D.clips) ownClip(asset, D.clips[k]);
  for (const a of D.attacks) ownClip(asset, a.clip);
}

/** 방향을 (tx,tz) 쪽으로 돌린다. k = 따라가는 빠르기(1/초), cap = 가장 빠른 회전(rad/초) */
// (틱마다 부르는 길에서는 실수를 함수 인자 · 반환값으로 넘기지 않는다 — 넘길 때마다 16 바이트 상자가 생긴다. 아래 TG · GT · WM · PB 와 _oT.time 으로 주고받는다: tools/v2/play_alloc.mjs)
const TG = { x: 0.5, z: 0.5 }, GT = { g: 0.5 }, WM = { t: 0.5 }, PB = { deg: 0.5 };
function turn(ch, S, dt, k, cap) {
  const cur = Math.atan2(ch.dz, ch.dx), PI2 = Math.PI * 2; let d = Math.atan2(TG.z, TG.x) - cur;
  if (d > Math.PI) d -= PI2; else if (d < -Math.PI) d += PI2;
  const sg = d < 0 ? -1 : 1, ad = d < 0 ? -d : d;
  if (ad > 2.2 && S.turnDir !== 0 && sg !== S.turnDir) d -= sg * PI2;   // 거의 반대쪽: 이미 돌던 쪽으로 계속 돈다
  if (ad > 0.3) S.turnDir = sg; else if (ad < 0.04) S.turnDir = 0;
  const lim = cap * dt; let st = d * (1 - Math.exp(-dt * k)); if (st > lim) st = lim; else if (st < -lim) st = -lim;
  const a = cur + st;
  ch.dx = Math.cos(a); ch.dz = Math.sin(a);
}
/** 순환 걸음 클립에서 오른발이 닿는 시각(주기 비율): 규칙의 gait 0 = 오른발 */
function footOff(clip) {
  if (clip._offR != null) return clip._offR;
  const ev = clip.events?.find((e) => e[1] === 'footR');
  return (clip._offR = ev ? ev[0] / clip.duration : 0);
}
/**
 * 걸음 맞추기 표: 규칙의 걸음 주기 g(0…1, 나아간 거리에 비례)를 클립의 주기 비율로 바꾼다. 디딘 발이 뒤로 가는 빠르기가 클립 안에서 고르지 않아
 * (걷기 클립은 디딘 동안에도 27 % 쯤 흔들린다) 그대로 틀면 발이 땅에서 밀린다 → 디딘 발이 뒤로 간 거리가 g 에 비례하도록 클립 시각을 고른다.
 * 클립마다 한 번(처음 쓸 때) 뼈대에 자세를 입혀 재고, 그 뒤로는 표만 읽는다. 표가 없으면(발 뼈 없음) g 그대로.
 */
const GW_N = 48, _gwP = new CPose();
function gaitWarp(ch, clip) {
  if (clip._gw !== undefined) return clip._gw;
  clip._gw = null;
  const rig = ch.rig, jl = rig.key.get('footL'), jr = rig.key.get('footR'); if (jl == null || jr == null || !clip.loop) return null;
  const N = GW_N, off = footOff(clip), W = rig.world, zl = [], yl = [], zr = [], yr = [];
  for (let i = 0; i <= N; i++) { sampleClip(clip, ((off + i / N) % 1) * clip.duration, _gwP); applyPose(rig, _gwP); zl.push(W[jl * 16 + 14]); yl.push(W[jl * 16 + 13]); zr.push(W[jr * 16 + 14]); yr.push(W[jr * 16 + 13]); }
  const lowL = Math.min(...yl) + 0.035, lowR = Math.min(...yr) + 0.035, inc = []; let sum = 0, n = 0;
  for (let i = 0; i < N; i++) {
    const cl = yl[i] < lowL && yl[i + 1] < lowL, cr = yr[i] < lowR && yr[i + 1] < lowR;
    const d = cl && cr ? (zl[i] > zr[i] ? zl[i] - zl[i + 1] : zr[i] - zr[i + 1]) : cl ? zl[i] - zl[i + 1] : cr ? zr[i] - zr[i + 1] : -1;
    inc.push(d); if (d > 0) { sum += d; n++; }
  }
  if (n < N * 0.3) return null;
  const mean = sum / n; let tot = 0;
  for (let i = 0; i < N; i++) { inc[i] = inc[i] > 0 ? clamp(inc[i], mean * 0.5, mean * 1.9) : mean; tot += inc[i]; }   // 둘 다 뜬 구간은 평균 빠르기로 · 너무 급한 곳은 눌러 둔다(동작이 덜컹거리지 않게)
  const tb = new Float32Array(N + 1); let acc = 0, k = 1;
  for (let i = 0; i < N && k < N; i++) { const a0 = acc; acc += inc[i] / tot; while (k < N && k / N <= acc) { tb[k] = (i + (k / N - a0) / (acc - a0)) / N; k++; } }
  tb[N] = 1; clip._gw = tb; clip._gwStride = tot;
  return tb;
}
/** 걸음 주기 g → 그 클립의 시각 (g 0 = 오른발이 닿는 때) */
function gaitTime(ch, clip, g) { GT.g = g; gaitPO(ch, clip); return _oT.time; }
/** 같은 것 — GT.g 를 읽어 _oT.time 에 적는다 (틱마다 부르는 길) */
function gaitPO(ch, clip) {
  const tb = gaitWarp(ch, clip), g = GT.g; let p = g;
  if (tb) { const x = g * GW_N, i = Math.min(GW_N - 1, x | 0); p = tb[i] + (tb[i + 1] - tb[i]) * (x - i); }
  if (clip._offR == null) footOff(clip);
  _oT.time = ((p + clip._offR) % 1) * clip.duration;
}
/**
 * 뼈 몇 개만 다른 자세(P)로 덮는다 (w = 섞는 비율). 자세를 입힌 뒤에 부르고 끝에 rig.pose() 를 부른다 — 준비 자세의 칼 든 팔처럼 "몸은 그대로, 팔만" 바꿀 때
 */
const _l1 = [0, 0, 0, 1], _l2 = [0, 0, 0, 1], _l3 = [0, 0, 0, 1], _l4 = [0, 0, 0, 1];
function layerBones(rig, P, keys, w) {
  const R = rig.R, PW = rig.parWR, RR = rig.restR;
  for (let i = 0; i < keys.length; i++) {
    const j = rig.key.get(keys[i]), d = P.rot.get(keys[i]); if (j == null || !d || !d.set) continue;
    const o = j * 4;
    _l1[0] = PW[o]; _l1[1] = PW[o + 1]; _l1[2] = PW[o + 2]; _l1[3] = PW[o + 3]; _l4[0] = RR[o]; _l4[1] = RR[o + 1]; _l4[2] = RR[o + 2]; _l4[3] = RR[o + 3];
    qmul(qconj(_l1, _l2), d, _l3); qmul(_l3, _l1, _l2); qmul(_l2, _l4, _l3); qnorm(_l3);   // applyPose 와 같은 식: P⁻¹ · d · P · rest
    const sg = R[o] * _l3[0] + R[o + 1] * _l3[1] + R[o + 2] * _l3[2] + R[o + 3] * _l3[3] < 0 ? -w : w;
    _l2[0] = R[o] * (1 - w) + _l3[0] * sg; _l2[1] = R[o + 1] * (1 - w) + _l3[1] * sg; _l2[2] = R[o + 2] * (1 - w) + _l3[2] * sg; _l2[3] = R[o + 3] * (1 - w) + _l3[3] * sg; qnorm(_l2);
    R[o] = _l2[0]; R[o + 1] = _l2[1]; R[o + 2] = _l2[2]; R[o + 3] = _l2[3];
  }
}
const READY_ARM = ['shoulderR', 'armR', 'forearmR', 'handR'], STEP_LEGS = ['uplegL', 'uplegR', 'legL', 'legR', 'footL', 'footR'], _legP = new CPose();

/** 영웅 기술: 규칙 시간 t → 클립 시각. 클립의 strike 구간이 판정 구간 [h0,h1] 과 겹친다 */
export function warpMove(clip, t, mv) { WM.t = t; warpMovePO(clip, mv); return _oT.time; }
function warpMovePO(clip, mv) {   // WM.t → _oT.time
  const t = WM.t, S = mv.strike ?? clip.meta?.strike; if (!S) { _oT.time = (t / mv.dur) * clip.duration; return; }
  const h0 = mv.hit[0], h1 = mv.hit[1], lead = mv.lead ?? 0.2, tail = mv.tail ?? 0.35;
  if (t < h0) _oT.time = Math.max(0, S[0] - lead * (1 - t / h0));
  else if (t < h1) _oT.time = S[0] + (S[1] - S[0]) * ((t - h0) / (h1 - h0));
  else _oT.time = Math.min(clip.duration - 0.01, S[1] + tail * ((t - h1) / Math.max(0.01, mv.dur - h1)));
}
/** 적 공격: 예고(windup) 동안 준비 동작을 천천히 올려 붙들고, 판정(strike) 동안 strike 구간을, 그 뒤는 마무리 */
export function warpAttack(clip, t, a) { WM.t = t; warpAttackPO(clip, a); return _oT.time; }
function warpAttackPO(clip, a) {   // WM.t → _oT.time
  const t = WM.t, dur = clip.duration; let s0, s1;
  const SK = a.cut ?? clip.meta?.strike;   // (a.strike 는 판정 길이(초)다 — 클립 구간은 a.cut)
  if (SK) { s0 = SK[0]; s1 = SK[1]; }
  else { const r = clip.events?.find((e) => e[1] === 'release'); if (r) { s0 = r[0]; s1 = Math.min(dur, r[0] + 0.16); } else { s0 = dur * 0.4; s1 = dur * 0.62; } }
  const w = a.windup, st = a.strike;
  if (t < w) { const u = 1 - t / w, lead = Math.min(s0, w * 1.5); _oT.time = s0 - lead * u * u; }
  else if (t < w + st) _oT.time = s0 + (s1 - s0) * ((t - w) / st);
  else _oT.time = Math.min(dur - 0.01, s1 + (t - w - st) * 1.1);
}
function pinLegs(rig) {   // 떠다니는 적: 다리 뼈를 쉬는 자세로 묶는다 (옷자락이 찢어지지 않게 — CAST_R1_ENEMIES §4)
  for (const b of LEGS) { const j = rig.key.get(b); if (j != null) for (let c = 0; c < 4; c++) rig.R[j * 4 + c] = rig.restR[j * 4 + c]; }
  rig.pose();
}
const _q = [0, 0, 0, 1], _a = [0, 0, 0, 1], _b = [0, 0, 0, 1], _c = [0, 0, 0, 1], _p = [0, 0, 0, 1], _r = [0, 0, 0, 1];
/** 노드의 지금 세계 회전(모델 공간)을 사원수로. 크기는 버린다 */
function worldQuat(rig, n, o) {
  if (n < 0) { o[0] = o[1] = o[2] = 0; o[3] = 1; return o; }
  const W = rig.world, k = n * 16;
  const sx = 1 / (hyp3(W[k], W[k + 1], W[k + 2]) || 1), sy = 1 / (hyp3(W[k + 4], W[k + 5], W[k + 6]) || 1), sz = 1 / (hyp3(W[k + 8], W[k + 9], W[k + 10]) || 1);
  const m00 = W[k] * sx, m10 = W[k + 1] * sx, m20 = W[k + 2] * sx, m01 = W[k + 4] * sy, m11 = W[k + 5] * sy, m21 = W[k + 6] * sy, m02 = W[k + 8] * sz, m12 = W[k + 9] * sz, m22 = W[k + 10] * sz, t = m00 + m11 + m22;
  if (t > 0) { const r = Math.sqrt(t + 1) * 2; o[3] = r / 4; o[0] = (m21 - m12) / r; o[1] = (m02 - m20) / r; o[2] = (m10 - m01) / r; }
  else if (m00 > m11 && m00 > m22) { const r = Math.sqrt(1 + m00 - m11 - m22) * 2; o[3] = (m21 - m12) / r; o[0] = r / 4; o[1] = (m01 + m10) / r; o[2] = (m02 + m20) / r; }
  else if (m11 > m22) { const r = Math.sqrt(1 + m11 - m00 - m22) * 2; o[3] = (m02 - m20) / r; o[0] = (m01 + m10) / r; o[1] = r / 4; o[2] = (m12 + m21) / r; }
  else { const r = Math.sqrt(1 + m22 - m00 - m11) * 2; o[3] = (m10 - m01) / r; o[0] = (m02 + m20) / r; o[1] = (m12 + m21) / r; o[2] = r / 4; }
  return o;
}
/**
 * 뼈 하나를 모델 공간의 축으로 deg 만큼 더 돌린다. axis 0 = 옆 축(X: + 는 앞으로 숙임), 1 = 세로 축(Y: + 는 왼쪽으로 돌림), 2 = 앞 축(Z: + 는 오른쪽으로 기울임).
 * 자세를 입힌 뒤(Animator.update 뒤)에 부르고, 끝에 rig.pose() 를 한 번 부른다. 부모의 "지금" 세계 회전으로 옮겨 넣으므로 어떤 자세에서도 축이 맞는다
 */
function pitchBone(rig, key, deg, axis = 0) { PB.deg = deg; pitchBoneS(rig, key, axis); }
function pitchBoneS(rig, key, axis) {   // PB.deg 만큼
  const j = rig.key.get(key); if (j == null) return;
  const h = (PB.deg * Math.PI) / 360, P = worldQuat(rig, rig.parent[j], _p), R = rig.R, o = j * 4;
  _q[0] = 0; _q[1] = 0; _q[2] = 0; _q[axis] = Math.sin(h); _q[3] = Math.cos(h);
  _r[0] = R[o]; _r[1] = R[o + 1]; _r[2] = R[o + 2]; _r[3] = R[o + 3];   // (subarray 는 부를 때마다 보기 객체를 만든다 — 값만 옮겨 쓴다)
  qmul(qconj(P, _a), _q, _b); qmul(_b, P, _c); qmul(_c, _r, _a); qnorm(_a);   // R' = P⁻¹ · q · P · R
  R[o] = _a[0]; R[o + 1] = _a[1]; R[o + 2] = _a[2]; R[o + 3] = _a[3];
}
/** 뼈 하나(번호 j)를 모델 공간의 회전 q 만큼 더 돌린다 (R' = P⁻¹ · q · P · R — P 는 부모의 지금 세계 회전). 부른 뒤 rig.pose() */
function rotBone(rig, j, q) {
  const P = worldQuat(rig, rig.parent[j], _p), R = rig.R, o = j * 4;
  _r[0] = R[o]; _r[1] = R[o + 1]; _r[2] = R[o + 2]; _r[3] = R[o + 3];
  qmul(qconj(P, _a), q, _b); qmul(_b, P, _c); qmul(_c, _r, _a); qnorm(_a);
  R[o] = _a[0]; R[o + 1] = _a[1]; R[o + 2] = _a[2]; R[o + 3] = _a[3];
}
const _ikq = [0, 0, 0, 1];
/**
 * 다리 하나를 두 마디 IK 로 편다: 발목이 모델 공간의 (tx, ty, tz) 에 오도록 무릎 각을 맞추고 넓적다리를 돌린다. w = 섞는 비율(0…1; 목표를 지금 발목 자리와 섞는다).
 * 닿지 않는 거리면 다리를 곧게 뻗어 그쪽을 향한다(발이 끌려온다). 자세를 입힌 뒤에 부른다 — 안에서 rig.pose() 를 두 번 부른다 (영웅의 내딛기에서만 쓴다)
 */
function legIK(rig, side, tx, ty, tz, w) {
  const ju = rig.key.get('upleg' + side), jk = rig.key.get('leg' + side), jf = rig.key.get('foot' + side); if (ju == null || jk == null || jf == null) return;
  const W = rig.world, hx = W[ju * 16 + 12], hy = W[ju * 16 + 13], hz = W[ju * 16 + 14], kx = W[jk * 16 + 12], ky = W[jk * 16 + 13], kz = W[jk * 16 + 14];
  let ax = W[jf * 16 + 12], ay = W[jf * 16 + 13], az = W[jf * 16 + 14];
  tx = ax + (tx - ax) * w; ty = ay + (ty - ay) * w; tz = az + (tz - az) * w;
  const ux = hx - kx, uy = hy - ky, uz = hz - kz, vx = ax - kx, vy = ay - ky, vz = az - kz, l1 = hyp3(ux, uy, uz), l2 = hyp3(vx, vy, vz); if (l1 < 1e-4 || l2 < 1e-4) return;
  const d = clamp(hyp3(tx - hx, ty - hy, tz - hz), 0.05, l1 + l2 - 0.003);
  const th0 = Math.acos(clamp((ux * vx + uy * vy + uz * vz) / (l1 * l2), -1, 1)), th1 = Math.acos(clamp((l1 * l1 + l2 * l2 - d * d) / (2 * l1 * l2), -1, 1));
  let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const nl = hyp3(nx, ny, nz);
  if (nl > 1e-4) { nx /= nl; ny /= nl; nz /= nl; } else { nx = 1; ny = 0; nz = 0; }   // 곧게 편 다리: 무릎 축 = 옆 축
  const hd = (th1 - th0) / 2, sn = Math.sin(hd);
  _ikq[0] = nx * sn; _ikq[1] = ny * sn; _ikq[2] = nz * sn; _ikq[3] = Math.cos(hd);
  rotBone(rig, jk, _ikq); rig.pose();
  ax = W[jf * 16 + 12]; ay = W[jf * 16 + 13]; az = W[jf * 16 + 14];
  // 넓적다리: (발목 − 골반 관절) 을 (목표 − 골반 관절) 쪽으로 돌린다 (가장 짧은 호)
  let fx = ax - hx, fy = ay - hy, fz = az - hz, gx = tx - hx, gy = ty - hy, gz = tz - hz; const fl = hyp3(fx, fy, fz), gl = hyp3(gx, gy, gz); if (fl < 1e-4 || gl < 1e-4) return;
  fx /= fl; fy /= fl; fz /= fl; gx /= gl; gy /= gl; gz /= gl;
  const cx = fy * gz - fz * gy, cy = fz * gx - fx * gz, cz = fx * gy - fy * gx, dt = fx * gx + fy * gy + fz * gz;
  _ikq[0] = cx; _ikq[1] = cy; _ikq[2] = cz; _ikq[3] = 1 + dt; qnorm(_ikq);
  rotBone(rig, ju, _ikq); rig.pose();
}
const _o = { fade: 0.12, time: null, speed: 1, restart: false };
/** Animator.play 에 줄 옵션 (틱마다 새 객체를 만들지 않게 하나를 돌려 쓴다) */
const PO = (fade, time = null, speed = 1, restart = false) => { _o.fade = fade; _o.time = time; _o.speed = speed; _o.restart = restart; return _o; };
/** 시각을 밖에서 정하는 판: _oT.time 을 먼저 적고(늘 실수 — 칸에 바로 쓴다) POT(fade) 를 넘긴다 */
const _oT = { fade: 0.12, time: 0.5, speed: 1, restart: false };
const POT = (fade) => { _oT.fade = fade; return _oT; };
const pick = (C, a, b, c, d) => (a && C[a] ? a : b && C[b] ? b : c && C[c] ? c : d && C[d] ? d : null);   // (나머지 인자 배열을 만들지 않는다)

/**
 * 영웅 상태(sim.hero) → 방향 · 클립. ch = Char3D. 장면은 이 뒤에 ch.place(h.x, h.y, h.z) 로 놓고 그리면 된다.
 * 라이브러리 클립이 아직 없으면 시범판의 몰이(char3d/hero3d.js)로 돈다.
 */
export function driveHero(ch, h, dt, T = TUNE, world = null) {
  const C = ch.asset.clips;
  if (!attach(ch.asset, true) || !C.roll || !C.atk3) return driveHeroProto(ch, h, dt, T);
  const S = (ch._pm ??= { turnDir: 0, landC: null, wasDead: false, prev: '' }), A = ch.anim, st = h.anim;
  // ── 방향 ──
  if (h.dead || st === 'hurt') { /* 그대로 둔다: 맞고 밀리는 쪽으로 돌지 않는다 */ }
  else if (st === 'attack' || st === 'parry' || st === 'block') { TG.x = h.dirX; TG.z = h.dirZ; turn(ch, S, dt, 42, 40); }
  else if (st === 'roll') { if (h.roll) { TG.x = h.roll.dx; TG.z = h.roll.dz; } else { TG.x = h.dirX; TG.z = h.dirZ; } turn(ch, S, dt, 34, 32); }
  else if (st === 'guard') { TG.x = h.dirX; TG.z = h.dirZ; turn(ch, S, dt, 22, 18); }
  else if (T.legacyTurn) { TG.x = h.dirX; TG.z = h.dirZ; turn(ch, S, dt, h.onGround ? 22 : 12, 15); }
  else { TG.x = h.dirX; TG.z = h.dirZ; turn(ch, S, dt, 90, 40); }   // 걷고 달리고 돌아설 때: 규칙이 몸의 방향을 이미 빠르기를 묶어 돌린다(sim._locomote) — 그림은 그대로 따른다 (속도와 몸이 어긋나지 않게)
  { const a1 = Math.atan2(ch.dz, ch.dx); let da = a1 - (S.ang ?? a1); if (da > Math.PI) da -= Math.PI * 2; else if (da < -Math.PI) da += Math.PI * 2; const w = dt > 0 ? da / dt : 0; S.ang = a1; S.angV = (S.angV ?? 0) + (w - (S.angV ?? 0)) * Math.min(1, dt * 14); }   // 도는 빠르기 (rad/초, + = 왼쪽으로)
  // ── 클립 ──
  if (S.wasDead && !h.dead) A.play('idle', PO(0, null, 1, true));   // 다시 시작: 누운 자세에서 섞이지 않고 바로 선다
  S.wasDead = !!h.dead;
  if (st === 'land' && S.prev !== 'land') S.landC = 0;
  if (S.landC != null) { S.landC += dt; if ((st !== 'land' && st !== 'idle') || S.landC > 0.3) S.landC = null; }
  // 달리다 스틱을 놓으면: 뒤로 버티며 미끄러져 서는 동작 (run_stop 의 앞 0.55초를 TUNE.stopSkidT 초에). 다시 밀거나 다른 동작이 오면 바로 끊긴다
  const sp = hyp(h.vx, h.vz), ground = h.onGround && !h.move && h.dashT <= 0 && (st === 'run' || st === 'walk' || st === 'idle');
  if (S.wasPush && !h.pushed && ground && sp > (T.stopSkidAbove ?? 190) && C.run_stop) S.stopC = 0;
  const skT = T.stopSkidT ?? 0.3;   // 미끄러져 서는 길이 (그림만)
  if (S.stopC != null) { S.stopC += dt; if (h.pushed || !ground || S.stopC > skT) S.stopC = null; }
  S.wasPush = !!h.pushed;
  S.prev = st;
  if (h.dead) A.play(pick(C, 'knockdown', 'death'), PO(0.08, Math.min((h.deadT ?? h.animT) * 1.3, 2.45)));
  else if (st === 'hurt') A.play(h.heavyHurt && C.hit_heavy ? 'hit_heavy' : 'hit_light', PO(0.04, 0.02 + h.animT * 1.3));
  else if (st === 'parry') A.play('parry', PO(0.03, 0.28 + (T.parryT - h.parryOk) * 1.5));
  else if (st === 'block') A.play('block_hit', PO(0.03, 0.03 + (T.blockT - h.blockT) * 1.3));
  else if (st === 'guard') A.play('block', PO(0.08));
  else if (st === 'attack' && h.move) {
    const mv = h.move, clip = C[mv.clip] ?? C.atk1;
    // 내려베기: 떨어지는 동안은 칼을 머리 위로 든 자세(0.13초)로 버티다가, 땅에 닿기 0.12초 전부터 내리쳐 닿는 순간 칼이 몸 앞을 지난다(0.25초) → 웅크려 받는다
    if (mv.kind === 'plunge') A.play(clip.name, PO(0.05, h.plungeLand == null ? Math.min(0.13, 0.03 + h.moveT * 1.2) + 0.12 * (1 - clamp((h.plungeEta ?? 1) / 0.12, 0, 1)) : Math.min(clip.duration - 0.02, 0.25 + (h.moveT - h.plungeLand) * 1.5)));
    else { WM.t = h.moveT; warpMovePO(clip, mv); A.play(clip.name, POT(0.05)); }
  }
  else if (st === 'charge') A.play(C.charged ? 'charged' : 'atk1', PO(0.1, 0.5 + Math.min(1, h.charge ?? 0) * 0.34 + (h.charge >= 1 ? 0.012 * Math.sin((h.t ?? 0) * 34) : 0)));   // 모으기: 칼을 뒤로 감아 올린 채 버틴다 (다 모이면 가늘게 떤다)
  else if (st === 'echo') A.play('cast_raise', PO(0.06, 0.3 + (h.actT ?? 0) * 1.5));                                   // 메아리: 종 조각을 치켜든다 (울리는 때 = 클립의 0.6초)
  else if (st === 'ring') A.play(C.cast_big ? 'cast_big' : 'cast_raise', PO(0.1, h.actDone ? Math.min(2.3, 1.7 + (h.actT ?? 0) * 1.1) : 0.4 + (h.bellCharge ?? 0) * 1.25));   // 길게: 웅크려 모았다가 다 차면 두 손을 하늘로
  else if (st === 'call') A.play(C.point ? 'point' : 'cast_raise', PO(0.07, 0.2 + (h.actT ?? 0) * 1.5));               // 부름: 팔을 뻗어 자리를 가리킨다
  else if (st === 'hook') { if ((h.actT ?? 0) < (T.hookThrow ?? 0.16)) A.play('thrust', PO(0.04, 0.3 + (h.actT ?? 0) * 2.2)); else A.play('air', PO(0.1)); }   // 채찍 걸기: 내지르고 → 날아간다
  else if (st === 'roll') { const u = h.roll ? clamp(h.roll.t / h.roll.dur, 0, 1) : 0; _oT.time = 0.13 + u * 0.89; A.play('roll', POT(0.05)); }
  else if (st === 'jump') A.play('jump', PO(0.05, 0.1 + h.animT));
  else if (st === 'fall') A.play('air', PO(0.14));
  else if (S.landC != null) A.play('land', PO(0.04, 0.04 + S.landC * 1.5));
  else if (S.stopC != null) A.play(h.lock != null && C.idle_combat ? 'idle_combat' : 'idle', PO(0.2));   // (BODY: run_stop leaned him 40 degrees back with both feet sliding - the body stops in five ticks. Now the carrying foot stays, the weight rocks back and forward (heroBody) and the other foot comes home by a step)
  else if (st === 'turn') {
    // 돌아서기: 달리던 것은 뒤로 버티며 낮게 미끄러지는 자세(run_stop 0.09–0.3초)로 멈추고, 반쯤 돌면 박차는 달리기 자세로 넘어간다. 걷던 것(walkBelow + 30 아래)은 제자리걸음으로 돈다
    const total = Math.max(0.08, ((h.pivotA ?? 3.1) - (T.pivotEnd ?? 45) * 0.01745) / (T.pivotRate ?? 14.8)), u = (h.pivotT ?? 0) / total;
    if ((h.pivotV ?? 275) < (T.walkBelow ?? 120) + 30 || !C.run_stop) { GT.g = (0.3 + (h.pivotT ?? 0) * 1.5) % 1; gaitPO(ch, C.walk); A.play('walk', POT(0.1)); }
    else { const g = (h.pivotG ?? 0.86) - 0.32 * (1 - clamp(u, 0, 1)); GT.g = g < 0 ? g + 1 : g; gaitPO(ch, C.run); _oT.restart = S.prev0 !== 'turn'; A.play('run', POT(0.1)); _oT.restart = false; }   // (BODY: one foot carries and turns under him while the other leg swings through to the push-off the rules chose - before, he sat back 30 degrees on two sliding feet)
  }
  else if (st === 'run' || st === 'walk') { GT.g = h.gait; gaitPO(ch, C[st]); A.play(st, POT(S.prev0 === 'turn' ? 0.06 : 0.14)); }
  else A.play(h.lock != null && C.idle_combat ? 'idle_combat' : 'idle', PO(0.2));
  S.prev0 = st;
  A.update(dt);
  // 준비 자세(락온한 채 서 있을 때): idle_combat 은 칼끝이 등 뒤를 본다 → 칼 든 팔만 겨눔 자세(guard_walk 의 팔: 칼끝이 앞)로 덮는다. 공격이 시작되면 0.1초에 풀려 준비 동작이 그대로 나온다
  const rdy = st === 'idle' && h.lock != null && !h.dead && A.cur === C.idle_combat && C.block && !T.legacyTurn ? 1 : 0;
  S.ready = (S.ready ?? 0) + (rdy - (S.ready ?? 0)) * Math.min(1, dt * (rdy ? 9 : 16));
  const readyOn = S.ready > 0.02;
  if (readyOn) layerBones(ch.rig, (ch.asset._readyPose ??= sampleClip(C.block, 0.42, new CPose())), READY_ARM, S.ready);
  // 달릴 때 윗몸을 조금 세운다: 달리기 클립은 26° 숙어 있어 위에서 비스듬히 보는 카메라에 얼굴이 묻힌다 → 골반–머리 선으로 19° 쯤
  S.lean = (S.lean ?? 0) + ((st === 'run' && !h.dead ? 1 : 0) - (S.lean ?? 0)) * Math.min(1, dt * 9);
  // 돌아서며 버티는 자세(run_stop)는 이미 19° 뒤로 젖어 있다 → 그동안에는 위의 "세우기"를 얹지 않고 오히려 조금 앞으로 당긴다 (젖힌 채 넘어갈 듯 보이지 않게)
  const brace = st === 'turn' && A.cur === C.run_stop && !T.legacyTurn ? 1 : 0;
  S.brace = (S.brace ?? 0) + (brace - (S.brace ?? 0)) * Math.min(1, dt * (brace ? 30 : 12));
  if (S.lean > 0.02 || S.brace > 0.02) {
    const up = (T.pivotLean ?? 9) * S.brace - (T.runLeanFix ?? 12) * S.lean * (1 - S.brace);   // + = 앞으로 숙임
    PB.deg = up * 0.55; pitchBoneS(ch.rig, 'spine', 0); PB.deg = up * 0.45; pitchBoneS(ch.rig, 'spine2', 0);
    const bank = clamp(-(S.angV ?? 0) * (T.runBank ?? 1.1), -11, 11) * S.lean;   // 돌 때 도는 쪽으로 몸을 기울인다 (달리는 동안만)
    if (Math.abs(bank) > 0.3) { PB.deg = bank * 0.5; pitchBoneS(ch.rig, 'hips', 2); pitchBoneS(ch.rig, 'spine', 2); }
  }
  // 모으기: 모일수록 윗몸을 앞으로 웅크린다(용수철을 감듯이) — 놓으면 0.07초에 풀리며 휘두름이 그 힘을 받아 나간다 (TUNE.chargeCoil 도, 0 이면 끈다)
  const coil = st === 'charge' && !h.dead ? Math.min(1, h.charge ?? 0) : 0;
  S.coil = (S.coil ?? 0) + (coil - (S.coil ?? 0)) * Math.min(1, dt * 14);
  if (S.coil > 0.02) { const cd = (T.chargeCoil ?? 12) * S.coil; PB.deg = cd * 0.6; pitchBoneS(ch.rig, 'spine', 0); PB.deg = cd * 0.4; pitchBoneS(ch.rig, 'spine2', 0); }
  // the bell that will not answer (WHIP2; hero.recoil 1 -> 0 over 0.3 s, written by src/v2/game/crossing.js - the rules do not read it): thrown back from the bell -
  // the upper body rocks back 15 degrees and the ringing arm is jerked back and down, then both ease home. Picture only.
  const rec = h.recoil > 0 && !h.dead ? h.recoil : 0;
  if (rec > 0.02) { const k = rec * rec * (3 - 2 * rec); PB.deg = -9 * k; pitchBoneS(ch.rig, 'spine', 0); PB.deg = -6 * k; pitchBoneS(ch.rig, 'spine2', 0); PB.deg = 38 * k; pitchBoneS(ch.rig, 'armR', 0); PB.deg = -5 * k; pitchBoneS(ch.rig, 'head', 0); }
  // 락온한 적을 고개로 본다 (서 있거나 걷고 달릴 때만; 공격 · 구르기 중에는 몸이 이미 그쪽을 본다)
  let look = 0;
  if (h.lock != null && !h.dead && (st === 'idle' || st === 'run' || st === 'walk' || st === 'guard' || st === 'land')) {
    const tx = h.lockX - h.x, tz = h.lockZ - h.z, f = tx * ch.dx + tz * ch.dz, l = tz * ch.dx - tx * ch.dz;   // 앞 · 왼쪽 성분 (모델의 +X = 왼쪽)
    if (f * f + l * l > 400) look = clamp(Math.atan2(l, f) * 57.3, -(T.lookMax ?? 58), T.lookMax ?? 58);
    if (Math.abs(Math.atan2(l, f)) > 2.4) look = 0;   // 등 뒤의 적까지 목을 꺾어 보지는 않는다
  }
  else if (st === 'idle' && !h.dead && ch.near) {   // 싸움이 없을 때: 곁의 사람 · 살필 것을 본다 (장면이 ch.near 에 적는다)
    const tx = ch.near.x - h.x, tz = ch.near.z - h.z, f = tx * ch.dx + tz * ch.dz, l = tz * ch.dx - tx * ch.dz, a = Math.atan2(l, f); if (f * f + l * l > 400 && Math.abs(a) < 1.9) look = clamp(a * 57.3, -52, 52);
  }
  S.look = (S.look ?? 0) + (look - (S.look ?? 0)) * Math.min(1, dt * 8);
  if (Math.abs(S.look) > 0.5) { PB.deg = S.look * 0.4; pitchBoneS(ch.rig, 'neck', 1); PB.deg = S.look * 0.45; pitchBoneS(ch.rig, 'head', 1); PB.deg = S.look * 0.15; pitchBoneS(ch.rig, 'spine2', 1); }
  heroBody(ch, h, S, st, dt, T, world);
}

/** 상태마다 몸이 땅에 어떻게 서는가 (char3d/body.js 에 묻는 값). reach · straight = 무릎을 펴는 정도, narrow = 두 발 사이, max = 발이 이만큼 처지면 한 발 옮긴다 */
const FEET = (o) => ({ lock: 1, max: 20.5, settle: 0, reach: 0.01, straight: 0.99, narrow: 1.001, lift: 0.045, back: 0.01, free: 14.5, ...o });
const FT = {
  idle: FEET({ settle: 1, max: 40.5, reach: 0.999, straight: 0.9975, back: 5.5 }),              // 서 있기: 무릎을 편다 · 등을 세운다
  ready: FEET({ settle: 1, max: 40.5, reach: 0.999, straight: 0.972, narrow: 0.7, back: -7.5 }), // 준비 자세: 낮추되 앉지 않는다
  run: FEET({ max: 26.5 }), walk: FEET({ max: 22.5, reach: 0.6, straight: 0.992 }), turn: FEET({ max: 24.5 }),
  attack: FEET({ max: 48.5 }), guard: FEET({ settle: 1, max: 40.5, reach: 0.6, straight: 0.98 }), land: FEET({ max: 40.5 }), hurt: FEET({ max: 34.5 }), act: FEET({ settle: 1, max: 40.5 }),
  roll: FEET({ lock: 0 }), dead: FEET({ lock: 0 }), air: FEET({ lock: -1 }),
};
const FT_OF = { idle: 'idle', run: 'run', walk: 'walk', turn: 'turn', attack: 'attack', guard: 'guard', block: 'guard', parry: 'guard', land: 'land', hurt: 'hurt', roll: 'roll', jump: 'air', fall: 'air', hook: 'air' };
const floorAt = (w, h, x, z) => { const g = w.ground(x, z, h.y + 18); return g > h.y - 20 && g < h.y + 19 ? g : h.y; };
function heroBody(ch, h, S, st, dt, T, w) {
  const air = !h.onGround && st !== 'roll' && !h.dead, F = h.dead ? FT.dead : air ? FT.air : FT[st === 'idle' && ch.anim.cur === ch.asset.clips.idle_combat ? 'ready' : FT_OF[st] ?? 'act'], B = bodyOf(ch), A = ASK;
  if (S.b === undefined) S.b = { reach: F.reach, straight: F.straight, narrow: F.narrow, back: F.back, lean: 0.001, leanV: 0.001, pv: 0.001, gl: 0.001, gr: 0.001, br: 0.001, move: null };
  const b = S.b, k = Math.min(1, dt * 13);
  b.reach += (F.reach - b.reach) * k; b.straight += (F.straight - b.straight) * k; b.narrow += (F.narrow - b.narrow) * k; b.back += (F.back - b.back) * k;
  // 무게: 빨라지면 앞으로, 멈추면 뒤로 기울었다가 돌아온다 (발은 그 자리) — 속도가 바뀐 만큼 밀리는 용수철
  const v = h.vx * ch.dx + h.vz * ch.dz, dv = b.v === undefined || air || st === 'roll' || st === 'hurt' || h.dead ? 0 : clamp(v - b.v, -80, 80); b.v = v;
  if (dt > 0) { b.leanV += dv * (T.leanKick ?? 0.62); b.leanV += (-b.lean * 340 - b.leanV * 23) * dt; b.lean += b.leanV * dt; b.lean = clamp(b.lean, -14, 12); }
  b.br = (b.br + dt * (st === 'idle' ? 1.75 : 2.6)) % 6.2832; const breath = Math.sin(b.br) * (st === 'idle' ? 0.9 : 0);
  if (Math.abs(b.back + breath) > 0.05) { PB.deg = b.back * 0.6 + breath * 0.3; pitchBoneS(ch.rig, 'spine', 0); PB.deg = b.back * 0.4 + breath; pitchBoneS(ch.rig, 'spine2', 0); PB.deg = -b.back * 0.55 - breath * 1.1; pitchBoneS(ch.rig, 'neck', 0); }
  // 내딛기: 공격이 몸을 앞으로 옮기는 동안 앞발은 들어 옮기고 뒷발은 디딘 자리에 남아 민다
  if (st === 'attack' && h.move && h.move.step && h.move.kind !== 'plunge' && (h.stepDist ?? 0) > 6) { if (b.move !== h.move || h.moveT < b.mt) { b.move = h.move; stepFoot(ch, 0, h.move.step[1] - h.move.step[0] + 0.03); } b.mt = h.moveT; } else b.move = null;
  A.stretch = 1; A.drag = 0; A.lock = F.lock; A.max = (st === 'attack' && h.move && h.move.clip === 'atk3' ? 24.5 : F.max) * ch.scale / 58; A.settle = F.settle; A.reach = b.reach; A.straight = b.straight; A.narrow = b.narrow; { const tu = st === 'turn' && (h.pivotV ?? 275) > 150 ? 1 : 0; b.pv += (tu - b.pv) * Math.min(1, dt * 26); } A.pitch = b.lean; A.yaw = 0; A.shiftZ = 0; A.shiftY = -0.055 * b.pv; A.swing = st === 'run' || st === 'walk' ? 1 : 0; A.lift = F.lift; A.free = F.free; A.gL = 0; A.gR = 0;
  // 층계 · 턱: 발마다 그 발밑의 바닥에 놓는다 (장면은 몸을 부드럽게 올려 그린다: ch.footY = 그림의 발바닥 높이)
  const y0 = ch.footY !== undefined && Math.abs(ch.footY - h.y) < 40 ? ch.footY : h.y;
  if (w && h.onGround && F.lock > 0) {
    const s = ch.scale, gl = floorAt(w, h, h.x + (ch.dx * B.L.tz - ch.dz * B.L.tx) * s, h.z + (ch.dz * B.L.tz + ch.dx * B.L.tx) * s), gr = floorAt(w, h, h.x + (ch.dx * B.R.tz - ch.dz * B.R.tx) * s, h.z + (ch.dz * B.R.tz + ch.dx * B.R.tx) * s), q = Math.min(1, dt * 24);
    b.gl += ((gl - y0) / s - b.gl) * q; b.gr += ((gr - y0) / s - b.gr) * q; } else { b.gl *= 0.7; b.gr *= 0.7; }
  A.gL = Math.abs(b.gl) > 0.003 ? b.gl : 0; A.gR = Math.abs(b.gr) > 0.003 ? b.gr : 0;
  B.soft = 26.5; BP.x = h.x; BP.y = h.y; BP.z = h.z; BP.dt = dt; bodyStep(ch);
}

/** 적의 걸음 시각: 규칙의 걸음 주기를 따르되, 뒤로 물러나는 동안은 걸음도 거꾸로 간다 (예전에는 앞으로 걷는 다리로 뒤로 밀려났다). → _oT.time */
function walkPhase(ch, e, S, c, dt) {
  if (S.gx === undefined) { S.gx = e.x; S.gz = e.z; S.gp = e.gait; S.g0 = e.gait; S.rev = 0; }
  const f = (e.x - S.gx) * ch.dx + (e.z - S.gz) * ch.dz, l = (e.z - S.gz) * ch.dx - (e.x - S.gx) * ch.dz; S.gx = e.x; S.gz = e.z;
  if (dt > 0) { if (f < 0 && -f > Math.abs(l) * 0.7) S.rev = 1; else if (f > Math.abs(l) * 0.2 || f * f + l * l < 1e-6) S.rev = 0; }
  let d = e.gait - S.g0; S.g0 = e.gait; if (d < -0.5) d += 1; S.gp = (S.gp + (S.rev ? -d : d) + 1) % 1; if (S.b) S.b.rev = S.rev;
  _oT.time = ((S.gp + c._offR) % 1) * c.duration;
}
/**
 * 적 · 인물 상태 → 방향 · 클립. e 가 sim 의 적(e.def 또는 KINDS 에 있는 e.kind)이면 종류표의 클립 이름을 쓴다.
 * 그 밖의 것(말하는 인물 등)은 e.dirX/dirZ 를 보고, e.clip 또는 e.anim 과 같은 이름의 클립을 튼다(없으면 idle).
 */
export function driveActor(ch, e, dt) {
  const D = e.def ?? (e.kind != null ? KINDS[e.kind] : null);
  const S = (ch._pm ??= { turnDir: 0, init: false }), C = ch.asset.clips, A = ch.anim;
  if (!D) {
    attach(ch.asset, true);
    TG.x = e.dirX ?? e.facing ?? 1; TG.z = e.dirZ ?? 0; turn(ch, S, dt, 12, 14);
    if (e.clip && !C[e.clip]) ownClip(ch.asset, e.clip);   // 그 모델에만 든 클립 (마을 사람의 걸음 등)
    const want = e.state === 'dead' ? pick(C, 'death_back', 'death') : pick(C, e.clip, e.anim);
    A.play(want ?? pick(C, 'idle') ?? Object.keys(C)[0], PO(0.15));
    A.update(dt); return;
  }
  attach(ch.asset, D.lib !== false); attachKind(ch.asset, D);
  const K = D.clips, atk = e.state === 'attack' && e.atk;
  if (e.state !== 'dead' && !e.dead) { TG.x = e.dirX; TG.z = e.dirZ; turn(ch, S, dt, atk ? 24 : 13, 22); }
  let name = null, o = PO(0.14);   // (PO 는 하나를 돌려 쓴다 — 마지막에 부른 값이 남는다)
  if (e.state === 'dead' || e.dead) { name = pick(C, K.death, 'death'); if (name && !C[name].loop) o = PO(0.08, Math.min(Math.max(0, D.dieT - e.dying) * 1.25 + 0.02, C[name].duration - 0.02)); }
  else if (e.kneel > 0) { name = pick(C, K.kneel, K.stagger, K.hurt); if (name && !C[name].loop) o = PO(0.3, Math.min(C[name].duration - 0.05, 1.15 + 0.18 * Math.sin((e.t ?? 0) * 1.4))); }   // 무릎 꿇음: 머리를 감싼 자세로 숨만 쉰다
  else if (e.anim === 'buried' || e.state === 'rise') { name = pick(C, K.rise, 'rise'); if (name) o = PO(e.anim === 'buried' ? 0 : 0.1, e.anim === 'buried' ? 0.02 : Math.min(0.02 + e.stateT * (C[name].duration / (D.riseT ?? 1.25)), C[name].duration - 0.02)); }
  else if (e.state === 'stagger') { name = pick(C, e.staggerSide < 0 ? (K._staggerR ??= K.stagger + '_r') : null, K.stagger, K.hurt); if (name && !C[name].loop) o = PO(0.06, Math.min(0.02 + e.animT * 1.15, C[name].duration - 0.02)); }
  else if (e.anim === 'hurt') { name = pick(C, K.hurt); if (name && !C[name].loop) o = PO(0.04, 0.02 + e.animT * 1.3); }
  else if (atk) { name = pick(C, atk.clip); if (name) { if (C[name].loop) o = PO(0.08, null, e.phase === 'strike' ? 1.7 : 1.2); else { WM.t = e.stateT; warpAttackPO(C[name], atk); o = POT(0.07); } } }
  else if (e.anim === 'walk') { name = pick(C, K.walk); if (name && D.stride && !D.floats && !D.fly) { const c = C[name]; if (c._offR == null) footOff(c); walkPhase(ch, e, S, c, dt); o = POT(0.16); } }   // (적의 걸음은 stride 를 뼈대에서 재서 맞춰 두었다 — 표를 쓰지 않는다)
  if (!name) name = pick(C, K.idle, 'idle', 'run') ?? Object.keys(C)[0];
  A.play(name, o);
  if (!S.init) { S.init = true; if (!A.ext) A.t = (e.id * 0.37) % (C[name].duration || 1); }   // 떼로 나올 때 같은 박자로 움직이지 않게
  A.update(dt);
  // 숙임: 나는 것(박쥐)은 몸을 앞으로 숙여 날고 내리꽂을 때 더 숙인다. 떠다니는 것은 움직이는 만큼 숙여 자락이 뒤로 흐른다. (골반 뼈를 돌린다 → 장면은 ch.place 그대로)
  const strike = atk && e.phase === 'strike', want = D.pitch ? D.pitch + (strike ? 24 : 0) : D.floats ? (e.kneel > 0 ? 52 : strike ? (atk.pulse ? 6 : 20) : 12 * clamp((e.moved ?? 0) / (D.speed || 60), 0, 1)) : 0;
  S.pitch = (S.pitch ?? want) + (want - (S.pitch ?? want)) * Math.min(1, dt * 7);
  if (S.pitch > 0.5 && e.state !== 'dead') { PB.deg = S.pitch; pitchBoneS(ch.rig, 'hips', 0); }
  S.bow = (S.bow ?? 0) + ((e.kneel > 0 && e.state !== 'dead' ? 1 : 0) - (S.bow ?? 0)) * Math.min(1, dt * 5);   // 무릎 꿇음: 윗몸을 깊이 숙인다 (자락은 그대로 드리운 채)
  if (S.bow > 0.02) { pitchBone(ch.rig, 'spine', 24 * S.bow); pitchBone(ch.rig, 'spine2', 20 * S.bow); pitchBone(ch.rig, 'neck', 12 * S.bow); }
  if (D.floats) pinLegs(ch.rig); else if (D.fly) { if (S.pitch > 0.5 && e.state !== 'dead') ch.rig.pose(); } else actorBody(ch, e, S, D, atk, dt);
  // 비침: 유령의 흐림 · 또렷함을 장면의 그리기 옵션에 바로 적는다 (장면이 e.alpha 를 스스로 읽으면 그 값이 이긴다 — 같은 값이다)
  if (ch.opt && (D.fade != null || D.boss)) ch.opt.alpha = e.state === 'dead' ? 1 : clamp(e.alpha ?? 1, 0.05, 1);
}

/**
 * 걷는 적의 몸: 발은 디딘 자리에, 다리는 가는 쪽으로(옆걸음 · 뒷걸음), 무게는 종류마다 다르게.
 * walk.max = 발이 처지는 한도(px, 키 1.8 m 기준) · lift = 고쳐 딛는 발의 높이 · drop = 디딜 때마다 골반이 내려앉는 깊이(무거운 걸음) · drag = 오른발을 들지 않고 끈다(주검) · rattle = 걸음마다 뼈가 흔들리는 도(해골)
 */
const WT = {
  skeleton_soldier: { stand: FEET({ settle: 1, max: 36.5, reach: 0.999, straight: 0.97, narrow: 0.8, back: -5.5 }), walk: FEET({ max: 30.5, reach: 0.5, straight: 0.992 }), rattle: 3.2, drop: 0.012, carry: [0.12, -0.5, 0.86], arm: [-6, -22] },
  skeleton_mage: { stand: FEET({ settle: 1, max: 36.5, reach: 0.999, straight: 0.9965, back: 7.5 }), walk: FEET({ max: 30.5, reach: 0.5, straight: 0.992, back: 5.5 }), rattle: 2.4, drop: 0.008, carry: [0.1, 0.97, 0.2], arm: [-14, -62] },
  plague_corpse: { stand: FEET({ settle: 1, max: 30.5, reach: 0.7, straight: 0.992, back: 9.5, lift: 0.015 }), walk: FEET({ max: 34.5, reach: 0.4, straight: 0.99, back: 6.5, lift: 0.045 }), rattle: 0, drop: 0.03, drag: 1 },
  gravekeeper_armor: { stand: FEET({ settle: 1, max: 36.5, reach: 0.999, straight: 0.972, narrow: 0.85, back: -6.5, lift: 0.06 }), walk: FEET({ max: 36.5, reach: 0.55, straight: 0.985, back: -4.5, lift: 0.06 }), rattle: 0, drop: 0.045 },
};
const WT0 = { stand: FEET({ settle: 1, max: 36.5, reach: 0.999, straight: 0.99 }), walk: FEET({ max: 30.5 }), rattle: 0, drop: 0.01 }, W_ATK = FEET({ max: 44.5 }), W_HIT = FEET({ max: 30.5 }), W_DOWN = FEET({ lock: 0 });
function actorBody(ch, e, S, D, atk, dt) {
  const V = WT[D.model] ?? WT0, dead = e.state === 'dead' || e.dead, down = dead || e.anim === 'buried' || e.state === 'rise', walk = e.anim === 'walk' && !atk && !down, F = down ? W_DOWN : atk ? W_ATK : e.state === 'stagger' || e.anim === 'hurt' ? W_HIT : walk ? V.walk : V.stand, A = ASK, B = bodyOf(ch), rig = ch.rig;
  if (S.b === undefined) S.b = { reach: F.reach, straight: F.straight, narrow: F.narrow, back: F.back, yaw: 0.001, rev: 0, drop: 0.001, dropV: 0.001, rat: 0.001, ratV: 0.001, x: e.x, z: e.z, onL: 0, onR: 0, atk: null, car: V.carry ? 1.001 : 0, aim: 0.001, vf: 0.001 };
  const b = S.b, k = Math.min(1, dt * 11);
  b.reach += (F.reach - b.reach) * k; b.straight += (F.straight - b.straight) * k; b.narrow += (F.narrow - b.narrow) * k; b.back += (F.back - b.back) * k;
  // 옆으로 · 비스듬히 갈 때: 골반과 다리를 가는 쪽으로 튼다 (가슴은 영웅을 본다)
  let yw = 0; if (walk && dt > 0) { const vx = (e.x - b.x) / dt, vz = (e.z - b.z) / dt, f = vx * ch.dx + vz * ch.dz, l = vz * ch.dx - vx * ch.dz; if (vx * vx + vz * vz > 60) { yw = Math.atan2(b.rev ? -l : l, b.rev ? -f : f) * 57.3; yw = yw > 90 ? 90 : yw < -90 ? -90 : yw; yw *= 0.72; } }
  b.x = e.x; b.z = e.z; b.yaw += (yw - b.yaw) * Math.min(1, dt * 9);
  // 디디는 순간: 무게가 내려앉고(갑주 · 주검) 뼈가 흔들린다(해골)
  const L = B.L.on, R = B.R.on, hit = walk && ((L && !b.onL) || (R && !b.onR)); b.onL = L; b.onR = R;
  if (hit) { b.dropV -= V.drop * 26; b.ratV += V.rattle * (L ? 24 : -24); } if (e.anim === 'hurt' && e.animT < dt * 1.5) b.ratV += V.rattle * 60;
  if (dt > 0) { const h = dt > 0.034 ? 0.034 : dt; b.dropV += (-b.drop * 260 - b.dropV * 20) * h; b.drop += b.dropV * h; b.ratV += (-b.rat * 1500 - b.ratV * 13) * h; b.rat += b.ratV * h; b.rat = clamp(b.rat, -7, 7); }
  if (Math.abs(b.yaw) > 0.5) { PB.deg = -b.yaw; pitchBoneS(rig, 'spine', 1); }
  if (!down) { if (Math.abs(b.back) > 0.05) { PB.deg = b.back * 0.6; pitchBoneS(rig, 'spine', 0); PB.deg = b.back * 0.4; pitchBoneS(rig, 'spine2', 0); PB.deg = -b.back * 0.6; pitchBoneS(rig, 'neck', 0); }
    if (Math.abs(b.rat) > 0.05) { PB.deg = b.rat * 0.5; pitchBoneS(rig, 'spine2', 2); PB.deg = -b.rat; pitchBoneS(rig, 'head', 2); PB.deg = b.rat * 1.3; pitchBoneS(rig, 'armL', 0); } }
  if (V.carry) { b.car += ((down || atk || e.state === 'stagger' ? 0 : 1) - b.car) * Math.min(1, dt * (atk ? 15 : 8));   // 걷고 서 있을 때 무기를 드는 법: 칼끝은 앞 아래로, 지팡이는 곧게 (클립의 빈손 걸음은 칼을 등 뒤로, 지팡이를 눕혀 들었다)
    if (b.car > 0.02) { PB.deg = V.arm[0] * b.car; pitchBoneS(rig, 'armR', 0); PB.deg = V.arm[1] * b.car; pitchBoneS(rig, 'forearmR', 0); CARRY.x = V.carry[0]; CARRY.y = V.carry[1]; CARRY.z = V.carry[2]; CARRY.w = b.car; carryWeapon(ch); } }
  // 찌르기: 뻗는 동안 날(삽날)이 표적을 본다 (맨손으로 뜬 클립이라 칼끝이 땅을 보고 있었다)
  { const on = atk && (atk.clip === 'stab' || atk.clip === 'thrust') && (e.phase === 'strike' || (e.phase === 'windup' && e.stateT > atk.windup - 0.1) || (e.phase === 'recover' && e.stateT < atk.windup + atk.strike + 0.22)) ? 1 : 0; b.aim += (on - b.aim) * Math.min(1, dt * (on ? 20 : 9));
    if (b.aim > 0.02) { CARRY.x = 0.02; CARRY.y = -0.06; CARRY.z = 0.99; CARRY.w = b.aim; carryWeapon(ch); } }
  const s = ch.scale / 58; A.stretch = 1; A.drag = V.drag ? 1 : 0; A.lock = F.lock; A.max = F.max * s; A.settle = F.settle; A.reach = b.reach; A.straight = b.straight; A.narrow = b.narrow; A.pitch = 0; A.yaw = b.yaw; A.shiftZ = 0; A.shiftY = b.drop; A.swing = walk ? 1 : 0; A.lift = F.lift; A.free = F.free; A.gL = 0; A.gR = 0;
  if (atk && atk.lunge > 6 && e.phase === 'strike' && b.atk !== e.atk) { b.atk = e.atk; stepFoot(ch, 0, atk.strike + 0.06); } else if (!atk || e.phase === 'windup') b.atk = null;
  B.soft = 18.5; BP.x = e.x; BP.y = e.y; BP.z = e.z; BP.dt = dt; bodyStep(ch);
}
const P_STAND = { idle: 5, talk1: 3, talk2: 3, talk3: 2, look_around: 4, lantern_look: 3, walk: 3.5, nod: 3, wave: 3, point: 0.01, cheer: 0.01 };
/**
 * 마을 사람: 클립의 자세(people.js 가 튼다) 위에 몸을 세운다 — 펴진 무릎, 디딘 발, 곁의 영웅을 보는 고개. 장면이 틱마다 부른다 (자세가 새로 입혀진 틱에만 일한다).
 * p = { x, y, z } · near = 볼 것 { x, z } 또는 null. 걷는 사람은 옮겨지는 빠르기에 걸음을 맞춘다 (보폭을 1.4배까지 늘리고 나머지는 빠르게)
 */
export function drivePerson(ch, p, dt, near = null) {
  const B = bodyOf(ch), rig = ch.rig, c = ch.anim.cur; if (!c || !B.ok) return;
  const S = (ch._pp ??= { x: p.x, z: p.z, v: 0.001, look: 0.001, acc: 0.001, back: 3.001, reach: 0.9 });
  S.acc += dt; { const dx = p.x - S.x, dz = p.z - S.z, d = Math.sqrt(dx * dx + dz * dz); S.x = p.x; S.z = p.z; if (dt > 0) S.v += ((d < 60 ? d / dt : 0) - S.v) * Math.min(1, dt * 10); }
  if (rig.poseN === B.poseN) return;
  const t = S.acc > 0.1 ? 0.1 : S.acc; S.acc = 0;
  const up = P_STAND[c.name], walk = c.name === 'walk', nat = 63.2 * ch.scale / 58 * (rig.restHipY / 1.05); let st = 1;
  if (walk) { const r = S.v / nat; st = r > 1 ? Math.min(1.42, Math.sqrt(r)) : 1; ch.anim.speed = S.v > 12 ? clamp(r / st, 0.5, 2.2) : 1; } else if (c.name === 'idle') ch.anim.speed = 1;
  let look = 0; if (near) { const tx = near.x - p.x, tz = near.z - p.z, f = tx * ch.dx + tz * ch.dz, l = tz * ch.dx - tx * ch.dz, a = Math.atan2(l, f); if (f * f + l * l < 90000 && Math.abs(a) < 2) look = clamp(a * 57.3, -55, 55); }
  S.look += (look - S.look) * Math.min(1, t * 6); if (Math.abs(S.look) > 0.5) { PB.deg = S.look * 0.42; pitchBoneS(rig, 'neck', 1); PB.deg = S.look * 0.48; pitchBoneS(rig, 'head', 1); }
  const k = Math.min(1, t * 9); S.back += ((up ?? 0) - S.back) * k; S.reach += ((up === undefined ? 0 : walk ? 0.6 : 0.999) - S.reach) * k;
  if (Math.abs(S.back) > 0.05) { PB.deg = S.back * 0.6; pitchBoneS(rig, 'spine', 0); PB.deg = S.back * 0.4; pitchBoneS(rig, 'spine2', 0); PB.deg = -S.back * 0.9; pitchBoneS(rig, 'neck', 0); }
  const A = ASK, s = ch.scale / 58; A.lock = up === undefined ? 0 : 1; A.max = 34.5 * s; A.settle = up === undefined || walk ? 0 : 1; A.reach = S.reach; A.straight = walk ? 0.992 : 0.9975; A.narrow = 1; A.pitch = 0; A.yaw = 0; A.shiftZ = 0; A.shiftY = 0; A.swing = walk ? 1 : 0; A.lift = 0.045; A.free = 14.5; A.drag = 0; A.stretch = st; A.gL = 0; A.gR = 0;
  B.soft = 14.5; BP.x = p.x; BP.y = p.y; BP.z = p.z; BP.dt = t; bodyStep(ch);
}

/**
 * 놓기: ch.place(e.x, e.y, e.z) 와 같다 (옛 이름을 남겨 둔다). 박쥐의 숙임은 driveActor 가 골반 뼈에 넣으므로 장면은 그냥 ch.place 를 써도 된다.
 */
export function placeActor(ch, e) { return ch.place(e.x, e.y, e.z); }
