// v2 play — 움직임: 놀이 상태(sim.js 의 영웅 · 적) → 보는 방향 + 클립. docs/v2/PLAY_API.md §0 · docs/v2/ANIM_LIBRARY.md §4
// 규칙이 방향(dirX,dirZ)과 시간(moveT · animT · gait …)을 정하고, 여기서는 그것을 그림으로 옮기기만 한다:
//   · 방향은 부드럽게 따라 돈다. 스틱을 반대로 꺾어도 도는 쪽이 오락가락하지 않게 한번 정한 쪽으로 끝까지 돈다
//   · 달리기 · 걷기 클립의 시각은 규칙의 걸음 주기(gait)에서 온다 → 발 디딤과 땅 위 속도가 맞는다(발이 미끄러지지 않는다)
//   · 공격 클립은 "칼이 빠르게 지나가는 구간(strike)"이 규칙의 판정 구간(hit)과 겹치게 시간을 접는다
//   · 클립은 공용 라이브러리(assets/v2/char3d/clips/)를 처음 불릴 때 스스로 받아 붙인다. 받기 전에는 시범판의 클립으로 돈다
import { layPoses } from './branposes.js';   // PIECE 4
import { Rig, clipFromAnim, qmul, qconj, sampleClip, applyPose, CPose } from '../char3d/skel.js';
import { ASK, BP, CARRY, bodyOf, bodyStep, carryWeapon, stepFoot, worldQuat } from '../char3d/body.js';
import { driveHero as driveHeroProto } from '../char3d/hero3d.js';
import { loadAnimLib } from './animlib.js';
import { TUNE, stepLead } from './tune.js';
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
/**
 * A walk or run without jolts. The clips hold 30 poses a second and are read along straight lines between them, so a joint keeps one speed for a pose and then takes another all at
 * once: at a run the shin changed by up to 19 degrees a tick more than it had the tick before. Once per clip, when its body is first used: the poses of the loop are eased against their two
 * neighbours (1 : 2 : 1, so a jolt of one captured frame goes) and laid out again on a curve through them at twice the density. Loops only - a strike keeps its snap.
 */
export function softenLoop(clip) {
  if (!clip || clip._soft || !clip.loop || clip.fn || !clip.tracks) return; clip._soft = true;
  const lay = (times, V, w) => {   // w = 4 (turn) | 3 (place)
    const n = times.length, m = n - 1; if (m < 6 || Math.abs(times[m] - times[0] - clip.duration) > 1e-3) return null;
    const st = clip.duration / m; for (let i = 1; i < n; i++) if (Math.abs(times[i] - times[i - 1] - st) > st * 0.05) return null;   // (only evenly spaced poses)
    { let d = 0; if (w === 4) { for (let c = 0; c < 4; c++) d += V[c] * V[m * 4 + c]; if (Math.abs(d) < 0.9995) return null; } else for (let c = 0; c < 3; c++) if (Math.abs(V[c] - V[m * 3 + c]) > 0.01) return null; }   // (the last pose is the first)
    const S = new Float64Array(m * w), dot = (A, a, B, b) => { let d = 0; for (let c = 0; c < 4; c++) d += A[a + c] * B[b + c]; return d < 0 ? -1 : 1; };
    for (let i = 0; i < m; i++) { const o = i * w, a = ((i + m - 1) % m) * w, b = ((i + 1) % m) * w, sa = w === 4 ? dot(V, a, V, o) : 1, sb = w === 4 ? dot(V, b, V, o) : 1; let l = 0; for (let c = 0; c < w; c++) { S[o + c] = V[o + c] * 0.5 + (V[a + c] * sa + V[b + c] * sb) * 0.25; l += S[o + c] * S[o + c]; } if (w === 4) { l = Math.sqrt(l) || 1; for (let c = 0; c < 4; c++) S[o + c] /= l; } }
    const T = new Float32Array(m * 2 + 1), O = new Float32Array((m * 2 + 1) * w);
    for (let i = 0; i <= m * 2; i++) {
      T[i] = times[0] + i * st * 0.5; const k = (i >> 1) % m, o = i * w, p1 = k * w; if (!(i & 1)) { for (let c = 0; c < w; c++) O[o + c] = S[p1 + c]; continue; }
      const p0 = ((k + m - 1) % m) * w, p2 = ((k + 1) % m) * w, p3 = ((k + 2) % m) * w, s0 = w === 4 ? dot(S, p0, S, p1) : 1, s2 = w === 4 ? dot(S, p2, S, p1) : 1, s3 = w === 4 ? dot(S, p3, S, p2) * s2 : 1; let l = 0;
      for (let c = 0; c < w; c++) { O[o + c] = (S[p1 + c] + S[p2 + c] * s2) * 0.5625 - (S[p0 + c] * s0 + S[p3 + c] * s3) * 0.0625; l += O[o + c] * O[o + c]; } if (w === 4) { l = Math.sqrt(l) || 1; for (let c = 0; c < 4; c++) O[o + c] /= l; }
    }
    return { T, O };
  };
  for (const tr of clip.tracks) { if (tr.step) continue; const r = lay(tr.times, tr.rot, 4); if (r) { tr.times = r.T; tr.rot = r.O; } }
  if (clip.root) { const r = lay(clip.root.times, clip.root.pos, 3); if (r) { clip.root.times = r.T; clip.root.pos = r.O; } }
}
/** 종류표가 이름으로 부르는 클립 가운데 모델 파일에만 있는 것을 꺼내 둔다 (자료마다 한 번) */
function attachKind(asset, D) {
  if (asset._playKind === D || (D.brother !== undefined && asset._kinds !== undefined && asset._kinds.has(D))) return;   // (PIECE 4: six rows share the one body of the brothers)
  asset._playKind = D; if (D.brother !== undefined) (asset._kinds ??= new Set()).add(D);
  for (const k in D.clips) ownClip(asset, D.clips[k]);
  for (const a of D.attacks) ownClip(asset, a.clip); if (D.hook !== undefined) { ownClip(asset, D.hook.clip); ownClip(asset, D.stamp.clip); }
  softenLoop(asset.clips[D.clips.walk]);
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
  softenLoop(clip);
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
  const mean = sum / n; let tot = 0; for (let i = 0; i < N; i++) inc[i] = inc[i] > 0 ? clamp(inc[i], mean * 0.5, mean * 1.9) : mean;
  for (let p = 0; p < 3; p++) { const o = inc.slice(); for (let i = 0; i < N; i++) inc[i] = o[i] * 0.5 + (o[(i + N - 1) % N] + o[(i + 1) % N]) * 0.25; }   // (the pace of the clip changes over a few poses, not from one to the next)
  for (let i = 0; i < N; i++) tot += inc[i];   // 둘 다 뜬 구간은 평균 빠르기로 · 너무 급한 곳은 눌러 둔다(동작이 덜컹거리지 않게)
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
const UPPER = ['spine', 'spine1', 'spine2', 'neck', 'head', 'shoulderL', 'armL', 'forearmL', 'handL', 'shoulderR', 'armR', 'forearmR', 'handR'];
const READY_ARM = ['shoulderR', 'armR', 'forearmR', 'handR'];

/** 영웅 기술: 규칙 시간 t → 클립 시각. 클립의 strike 구간이 판정 구간 [h0,h1] 과 겹친다 */
export function warpMove(clip, t, mv) { WM.t = t; warpMovePO(clip, mv); return _oT.time; }
function warpMovePO(clip, mv) {   // WM.t → _oT.time
  const t = WM.t, S = mv.strike ?? clip.meta?.strike; if (!S) { _oT.time = (t / mv.dur) * clip.duration; return; }
  const h0 = mv.hit[0], h1 = mv.hit[1], lead = mv.lead ?? 0.2, tail = mv.tail ?? 0.35;
  if (t < h0) _oT.time = Math.max(0, S[0] - lead * (1 - t / h0));
  else if (t < h1) _oT.time = S[0] + (S[1] - S[0]) * ((t - h0) / (h1 - h0));
  else _oT.time = Math.min(clip.duration - 0.01, S[1] + tail * ((t - h1) / Math.max(0.01, mv.dur - h1)));
}
const RUN_PX = 176;   // px a body of 1.80 m makes in one round of charge_run
/** 적 공격: 예고(windup) 동안 준비 동작을 천천히 올려 붙들고, 판정(strike) 동안 strike 구간을, 그 뒤는 마무리 */
export function warpAttack(clip, t, a) { WM.t = t; warpAttackPO(clip, a); return _oT.time; }
function warpAttackPO(clip, a) {   // WM.t → _oT.time
  const t = WM.t, dur = clip.duration; let s0, s1;
  const SK = a.cut ?? clip.meta?.strike;   // (a.strike 는 판정 길이(초)다 — 클립 구간은 a.cut)
  if (SK) { s0 = SK[0]; s1 = SK[1]; }
  else { const r = clip.events?.find((e) => e[1] === 'release'); if (r) { s0 = r[0]; s1 = Math.min(dur, r[0] + 0.16); } else { s0 = dur * 0.4; s1 = dur * 0.62; } }
  const w = a.windup - (a.snap ?? a.arrive ?? 0), st = a.strike;   // snap: the picture's stroke begins so many seconds before the rule's, so the iron is AT him when the blow counts (PIECE 4)
  if (t < w) { const u = 1 - t / w, lead = Math.min(s0, w * 1.5); _oT.time = s0 - lead * u * u; }
  else if (t < w + st) _oT.time = s0 + (s1 - s0) * ((t - w) / st);
  else _oT.time = Math.min(dur - 0.01, s1 + (t - w - st) * 1.1);
}
function pinLegs(rig) {   // 떠다니는 적: 다리 뼈를 쉬는 자세로 묶는다 (옷자락이 찢어지지 않게 — CAST_R1_ENEMIES §4)
  for (const b of LEGS) { const j = rig.key.get(b); if (j != null) for (let c = 0; c < 4; c++) rig.R[j * 4 + c] = rig.restR[j * 4 + c]; }
  rig.pose();
}
/**
 * PIECE 2: gowns that hang from the hips (the bride, the dead of the convent). Both legs swing TOGETHER, so the skirt moves like one bell and never splits: it trails when she glides, swings on when she stops,
 * and turns after her (`lag` s behind the chest). swing = degrees at full pace, side = degrees when she drifts sideways. The queen and the grave ghost are not in here: they stay as they are
 */
const GOWN = { elsebeth: { lag: 0.2, swing: 13, side: 7 }, elsebeth_old: { lag: 0.2, swing: 13, side: 7 }, ghost_nun: { lag: 0.12, swing: 17, side: 8 } };
function gown(ch, e, S, G, D, dt) {
  const rig = ch.rig, a = Math.atan2(ch.dz, ch.dx); let g = S.gw;
  if (g === null) g = S.gw = { a: a + 0.001, x: e.x + 0.001, z: e.z + 0.001, p: 0.001, pv: 0.001, s: 0.001, sv: 0.001, vf: 0.001, vl: 0.001 };
  if (dt > 0) {
    const h = dt > 0.034 ? 0.034 : dt, vx = (e.x - g.x) / dt, vz = (e.z - g.z) / dt; let f = vx * ch.dx + vz * ch.dz, l = vz * ch.dx - vx * ch.dz; g.x = e.x; g.z = e.z; const m = (D.speed || 70) * 1.6; if (vx * vx + vz * vz > 360000) f = l = 0; f = f > m ? m : f < -m ? -m : f; l = l > m ? m : l < -m ? -m : l; g.vf += (f - g.vf) * Math.min(1, h * 9); g.vl += (l - g.vl) * Math.min(1, h * 9);
    const sp = D.speed || 70, tp = G.swing * g.vf / sp, ts = G.side * g.vl / sp; g.pv += ((tp - g.p) * 46 - g.pv * 7) * h; g.p += g.pv * h; g.sv += ((ts - g.s) * 46 - g.sv * 7) * h; g.s += g.sv * h; g.p = g.p > 24 ? 24 : g.p < -20 ? -20 : g.p; g.s = g.s > 14 ? 14 : g.s < -14 ? -14 : g.s;
    let d = a - g.a; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; g.a += d * (1 - Math.exp(-h / G.lag * 1.6));
  }
  let y = (a - g.a) * 57.2958; while (y > 180) y -= 360; while (y < -180) y += 360; y = y > 38 ? 38 : y < -38 ? -38 : y;
  if (Math.abs(y) > 0.4) { PB.deg = -y; pitchBoneS(rig, 'hips', 1); rig.poseW(); PB.deg = y * 0.6; pitchBoneS(rig, 'spine', 1); PB.deg = y * 0.4; pitchBoneS(rig, 'spine2', 1); bendFlush(rig); }
  for (let i = 0; i < 8; i++) { const j = rig.key.get(LEGS[i]); if (j != null) for (let c = 0; c < 4; c++) rig.R[j * 4 + c] = rig.restR[j * 4 + c]; }
  if (Math.abs(g.p) > 0.2 || Math.abs(g.s) > 0.2) { rig.poseW(); for (let i = 0; i < 2; i++) { PB.deg = g.p; pitchBoneS(rig, LEGS[i], 0); } rig.poseW(); for (let i = 0; i < 2; i++) { PB.deg = -g.s; pitchBoneS(rig, LEGS[i], 2); } }
  rig.pose();
}
const _q = [0, 0, 0, 1], _a = [0, 0, 0, 1], _b = [0, 0, 0, 1], _c = [0, 0, 0, 1], _p = [0, 0, 0, 1], _r = [0, 0, 0, 1];
/**
 * 뼈 하나를 모델 공간의 축으로 deg 만큼 더 돌린다. axis 0 = 옆 축(X: + 는 앞으로 숙임), 1 = 세로 축(Y: + 는 왼쪽으로 돌림), 2 = 앞 축(Z: + 는 오른쪽으로 기울임).
 * 자세를 입힌 뒤(Animator.update 뒤)에 부르고, 끝에 rig.pose() 를 한 번 부른다. 부모의 "지금" 세계 회전으로 옮겨 넣으므로 어떤 자세에서도 축이 맞는다
 */
function pitchBone(rig, key, deg, axis = 0) { PB.deg = deg; pitchBoneS(rig, key, axis); }
// 등 · 목 · 머리의 돌림은 모아 두었다가 뼈마다 한 번에 넣는다 (bendFlush — 한 틱에 열두 번이던 셈이 네 번 이하가 된다)
const BK = ['spine', 'spine2', 'neck', 'head'], BA = new Float32Array(12), BF = { on: 0 };
function bendFlush(rig) {
  if (!BF.on) return; BF.on = 0;
  for (let i = 0; i < 4; i++) {
    const o = i * 3, x = BA[o] * 0.0087266, y = BA[o + 1] * 0.0087266, z = BA[o + 2] * 0.0087266; BA[o] = BA[o + 1] = BA[o + 2] = 0; if (x * x + y * y + z * z < 1e-7) continue;
    const j = rig.key.get(BK[i]); if (j == null) continue; const sy = Math.sin(y), cy = Math.cos(y), P = worldQuat(rig, rig.parent[j], _p), R = rig.R, k = j * 4;
    _q[0] = cy * x + sy * z; _q[1] = sy; _q[2] = cy * z - sy * x; _q[3] = cy; _r[0] = R[k]; _r[1] = R[k + 1]; _r[2] = R[k + 2]; _r[3] = R[k + 3];
    qmul(qconj(P, _a), _q, _b); qmul(_b, P, _c); qmul(_c, _r, _a); qnorm(_a); R[k] = _a[0]; R[k + 1] = _a[1]; R[k + 2] = _a[2]; R[k + 3] = _a[3];
  }
}
function pitchBoneS(rig, key, axis) {   // PB.deg 만큼
  const n = key === 'spine' ? 0 : key === 'spine2' ? 1 : key === 'neck' ? 2 : key === 'head' ? 3 : -1; if (n >= 0) { BA[n * 3 + axis] += PB.deg; BF.on = 1; return; }
  const j = rig.key.get(key); if (j == null) return;
  const h = (PB.deg * Math.PI) / 360, P = worldQuat(rig, rig.parent[j], _p), R = rig.R, o = j * 4;
  _q[0] = 0; _q[1] = 0; _q[2] = 0; _q[axis] = Math.sin(h); _q[3] = Math.cos(h);
  _r[0] = R[o]; _r[1] = R[o + 1]; _r[2] = R[o + 2]; _r[3] = R[o + 3];   // (subarray 는 부를 때마다 보기 객체를 만든다 — 값만 옮겨 쓴다)
  qmul(qconj(P, _a), _q, _b); qmul(_b, P, _c); qmul(_c, _r, _a); qnorm(_a);   // R' = P⁻¹ · q · P · R
  R[o] = _a[0]; R[o + 1] = _a[1]; R[o + 2] = _a[2]; R[o + 3] = _a[3];
}
const _o = { fade: 0.12, time: null, speed: 1, restart: false };
/** Animator.play 에 줄 옵션 (틱마다 새 객체를 만들지 않게 하나를 돌려 쓴다) */
const PO = (fade, time = null, speed = 1, restart = false) => { _o.fade = fade; _o.time = time; _o.speed = speed; _o.restart = restart; return _o; };
/** 시각을 밖에서 정하는 판: _oT.time 을 먼저 적고(늘 실수 — 칸에 바로 쓴다) POT(fade) 를 넘긴다 */
const _oT = { fade: 0.12, time: 0.5, speed: 1, restart: false };
const POT = (fade) => { _oT.fade = fade; return _oT; };
const pick = (C, a, b, c, d) => (a && C[a] ? a : b && C[b] ? b : c && C[c] ? c : d && C[d] ? d : null);   // (나머지 인자 배열을 만들지 않는다)

// Everything a body keeps from tick to tick, laid out at birth: every number is a fraction field from the first moment (settle: 0.5, then its value), so all bodies share ONE
// layout for good. Fields that came into being one by one as the fight needed them gave four layouts at once; the engine then threw the fast code away and boxed every number it read.
const settle = (o) => { for (const k in o) if (typeof o[k] === 'number') { const v = o[k]; o[k] = 0.5; o[k] = v; } return o; };
const heroPm = (ch) => settle({ turnDir: 0, landC: -1, wasDead: false, prev: '', prev0: '', ang: Math.atan2(ch.dz, ch.dx), angV: 0, ready: 0, lean: 0, coil: 0, look: 0, b: null });
const actorPm = (e) => settle({ py: 0, pv: 0, jf: 0, jfv: 0, jl: 0, jlv: 0, jy: 0, jyv: 0, hf: 0, hfv: 0, hl: 0, hlv: 0, hurtT: 0, hurtN: 0, js: 1, fl: 0, sk: 0, skv: 0, kn: 0.001, up: 0.001, face: 0.001, gw: null, turnDir: 0, init: false, pitch: NaN, bow: 0, gx: NaN, gz: 0, gp: 0, g0: 0, rev: 0, b: null });
/** PERF: the tables of the walk and the run (measured on the skeleton, 5 to 14 ms each the first time) are made while the area loads, not with the first step. ch = the hero, foes = the area's enemies, bodies = model name -> loaded body */
export function warmMotion(ch, foes, bodies) {
  if (ch && attach(ch.asset, true)) for (const k of ['run', 'walk']) { const c = ch.asset.clips[k]; if (c) gaitWarp(ch, c); }
  for (const as of bodies.values()) softenLoop(as.clips?.walk);
  for (let i = 0; i < foes.length; i++) { const D = foes[i].def, as = D && bodies.get(D.model); if (as && attach(as, D.lib !== false)) attachKind(as, D); }
}
/**
 * 영웅 상태(sim.hero) → 방향 · 클립. ch = Char3D. 장면은 이 뒤에 ch.place(h.x, h.y, h.z) 로 놓고 그리면 된다.
 * 라이브러리 클립이 아직 없으면 시범판의 몰이(char3d/hero3d.js)로 돈다.
 */
export function driveHero(ch, h, dt, T = TUNE, world = null) {
  const C = ch.asset.clips;
  if (!attach(ch.asset, true) || !C.roll || !C.atk3) return driveHeroProto(ch, h, dt, T);
  const S = (ch._pm ??= heroPm(ch)), A = ch.anim, st = h.anim;
  // ── 방향 ──
  if (h.dead || st === 'hurt') { /* 그대로 둔다: 맞고 밀리는 쪽으로 돌지 않는다 */ }
  else if (st === 'attack' || st === 'parry' || st === 'block') { TG.x = h.dirX; TG.z = h.dirZ; turn(ch, S, dt, 42, 40); }
  else if (st === 'roll') { if (h.roll) { TG.x = h.roll.dx; TG.z = h.roll.dz; } else { TG.x = h.dirX; TG.z = h.dirZ; } turn(ch, S, dt, 34, 32); }
  else if (st === 'guard') { TG.x = h.dirX; TG.z = h.dirZ; turn(ch, S, dt, 22, 18); }
  else if (T.legacyTurn) { TG.x = h.dirX; TG.z = h.dirZ; turn(ch, S, dt, h.onGround ? 22 : 12, 15); }
  else { TG.x = h.dirX; TG.z = h.dirZ; turn(ch, S, dt, 90, 40); }   // 걷고 달리고 돌아설 때: 규칙이 몸의 방향을 이미 빠르기를 묶어 돌린다(sim._locomote) — 그림은 그대로 따른다 (속도와 몸이 어긋나지 않게)
  { const a1 = Math.atan2(ch.dz, ch.dx); let da = a1 - S.ang; if (da > Math.PI) da -= Math.PI * 2; else if (da < -Math.PI) da += Math.PI * 2; const w = dt > 0 ? da / dt : 0; S.ang = a1; S.angV += (w - S.angV) * Math.min(1, dt * 14); }   // 도는 빠르기 (rad/초, + = 왼쪽으로)
  // ── 클립 ──
  const oathMan = ch.asset.id === 'bran'; if (oathMan) { if (C.brace === undefined) layPoses(ch, 'bran'); branWant(ch, h, st); }   // PIECE 4: his shield has stances of its own (char3d/oath.js)
  if (S.wasDead && !h.dead) A.play('idle', PO(0, null, 1, true));   // 다시 시작: 누운 자세에서 섞이지 않고 바로 선다
  S.wasDead = !!h.dead;
  if (st === 'land' && S.prev !== 'land') S.landC = 0;
  if (S.landC >= 0) { S.landC += dt; if ((st !== 'land' && st !== 'idle') || S.landC > 0.3) S.landC = -1; }   // (-1 = not landing)
  S.prev = st;
  if (h.dead) A.play(pick(C, 'knockdown', 'death'), PO(0.08, Math.min((h.deadT ?? h.animT) * 1.3, 2.45)));
  else if (oathMan && BRAN_ACTS[st] === true) branPose(ch, C, A, h, S, st, dt, T);
  else if (st === 'hurt') A.play(h.heavyHurt && C.hit_heavy ? 'hit_heavy' : 'hit_light', PO(0.04, 0.02 + h.animT * 1.3));
  else if (st === 'parry') A.play('parry', PO(0.03, 0.28 + (T.parryT - h.parryOk) * 1.5));
  else if (st === 'block') A.play('block_hit', PO(0.03, 0.03 + (T.blockT - h.blockT) * 1.3));
  else if (st === 'guard') A.play('block', PO(0.08));
  else if (st === 'attack' && h.move) {
    const mv = h.move, clip = C[mv.clip] ?? C.atk1;
    // 내려베기: 떨어지는 동안은 칼을 머리 위로 든 자세(0.13초)로 버티다가, 땅에 닿기 0.12초 전부터 내리쳐 닿는 순간 칼이 몸 앞을 지난다(0.25초) → 웅크려 받는다
    if (mv.kind === 'plunge') A.play(clip.name, PO(0.05, h.plungeLand == null ? Math.min(0.13, 0.03 + h.moveT * 1.2) + (oathMan ? 0.29 : 0.12) * (1 - clamp((h.plungeEta ?? 1) / 0.12, 0, 1)) : Math.min(clip.duration - 0.02, (oathMan ? 0.42 : 0.25) + (h.moveT - h.plungeLand) * (oathMan ? 0.9 : 1.5))));
    else { WM.t = h.moveT; warpMovePO(clip, mv); A.play(clip.name, POT(0.05)); }
  }
  else if (st === 'charge') A.play(C.charged ? 'charged' : 'atk1', PO(0.1, 0.5 + Math.min(1, h.charge ?? 0) * 0.34 + (h.charge >= 1 ? 0.012 * Math.sin((h.t ?? 0) * 34) : 0)));   // 모으기: 칼을 뒤로 감아 올린 채 버틴다 (다 모이면 가늘게 떤다)
  else if (st === 'echo') A.play('cast_raise', PO(0.06, 0.3 + (h.actT ?? 0) * 1.5));                                   // 메아리: 종 조각을 치켜든다 (울리는 때 = 클립의 0.6초)
  else if (st === 'ring') A.play(C.cast_big ? 'cast_big' : 'cast_raise', PO(0.1, h.actDone ? Math.min(2.3, 1.7 + (h.actT ?? 0) * 1.1) : 0.4 + (h.bellCharge ?? 0) * 1.25));   // 길게: 웅크려 모았다가 다 차면 두 손을 하늘로
  else if (st === 'ult') ultPose(C, A, h, T);                                                                          // the great blow (ULT): below
  else if (st === 'call' && ch.asset.id === 'sera') A.play('cast_raise', PO(0.07, 0.28 + (h.actT ?? 0)));                // Sera (SERA-KIT): the staff goes up over her; the light falls as it is highest (the clip's 0.6 s, TUNE.callAt)
  else if (st === 'call') A.play(C.point ? 'point' : 'cast_raise', PO(0.07, 0.2 + (h.actT ?? 0) * 1.5));               // 부름: 팔을 뻗어 자리를 가리킨다
  else if (st === 'hook') { if ((h.actT ?? 0) < (T.hookThrow ?? 0.16)) A.play('thrust', PO(0.04, 0.3 + (h.actT ?? 0) * 2.2)); else A.play('air', PO(0.1)); }   // 채찍 걸기: 내지르고 → 날아간다
  else if (st === 'roll') { const u = h.roll ? clamp(h.roll.t / h.roll.dur, 0, 1) : 0; _oT.time = 0.13 + u * 0.89; A.play('roll', POT(0.05)); }
  else if (st === 'jump') A.play('jump', PO(0.05, 0.1 + h.animT));
  else if (st === 'fall') A.play('air', PO(0.14));
  else if (S.landC >= 0) A.play('land', PO(0.04, 0.04 + S.landC * 1.5));
  else if (st === 'turn') {
    // 돌아서기: 달리던 것은 디딘 한 발로 돌며 다른 다리를 박차는 자세까지 당겨 온다. 걷던 것(walkBelow + 30 아래)은 제자리걸음으로 돈다. (달리다 멈추기는 따로 동작이 없다: 서 있기로 섞이는 동안 디딘 발이 남고 무게가 뒤로 갔다 온다 — heroBody)
    const total = Math.max(0.08, ((h.pivotA ?? 3.1) - (T.pivotEnd ?? 45) * 0.01745) / (T.pivotRate ?? 14.8)), u = (h.pivotT ?? 0) / total;
    if ((h.pivotV ?? 275) < (T.walkBelow ?? 120) + 30) { GT.g = (0.3 + (h.pivotT ?? 0) * 1.5) % 1; gaitPO(ch, C.walk); A.play('walk', POT(0.1)); }
    else { const g = (h.pivotG ?? 0.86) - 0.32 * (1 - clamp(u, 0, 1)); GT.g = g < 0 ? g + 1 : g; gaitPO(ch, C.run); _oT.restart = S.prev0 !== 'turn'; A.play('run', POT(0.1)); _oT.restart = false; }   // (BODY: one foot carries and turns under him while the other leg swings through to the push-off the rules chose - before, he sat back 30 degrees on two sliding feet)
  }
  else if (st === 'run' || st === 'walk') { GT.g = h.gait; gaitPO(ch, C[st]); A.play(st, POT(S.prev0 === 'turn' ? 0.06 : 0.14)); }
  else A.play(h.lock != null && C.idle_combat ? 'idle_combat' : 'idle', PO(0.2));
  S.prev0 = st;
  A.update(dt);
  // 준비 자세(락온한 채 서 있을 때): idle_combat 은 칼끝이 등 뒤를 본다 → 칼 든 팔만 겨눔 자세(guard_walk 의 팔: 칼끝이 앞)로 덮는다. 공격이 시작되면 0.1초에 풀려 준비 동작이 그대로 나온다
  const rdy = st === 'idle' && h.lock != null && !h.dead && A.cur === C.idle_combat && C.block && !T.legacyTurn && !oathMan ? 1 : 0;
  S.ready += (rdy - S.ready) * Math.min(1, dt * (rdy ? 9 : 16));
  const readyOn = S.ready > 0.02;
  if (readyOn) layerBones(ch.rig, (ch.asset._readyPose ??= sampleClip(C.block, 0.42, new CPose())), READY_ARM, S.ready);
  // 달릴 때 윗몸을 조금 세운다: 달리기 클립은 26° 숙어 있어 위에서 비스듬히 보는 카메라에 얼굴이 묻힌다 → 골반–머리 선으로 19° 쯤
  S.lean += ((st === 'run' && !h.dead ? 1 : 0) - S.lean) * Math.min(1, dt * 9);
  if (S.lean > 0.02) {
    const up = -(T.runLeanFix ?? 12) * S.lean;   // + = 앞으로 숙임
    PB.deg = up * 0.55; pitchBoneS(ch.rig, 'spine', 0); PB.deg = up * 0.45; pitchBoneS(ch.rig, 'spine2', 0);
    const bank = clamp(-S.angV * (T.runBank ?? 1.1), -11, 11) * S.lean;   // 돌 때 도는 쪽으로 몸을 기울인다 (달리는 동안만)
    if (Math.abs(bank) > 0.3) { PB.deg = bank * 0.5; pitchBoneS(ch.rig, 'hips', 2); pitchBoneS(ch.rig, 'spine', 2); }
  }
  // 모으기: 모일수록 윗몸을 앞으로 웅크린다(용수철을 감듯이) — 놓으면 0.07초에 풀리며 휘두름이 그 힘을 받아 나간다 (TUNE.chargeCoil 도, 0 이면 끈다)
  const coil = st === 'charge' && !h.dead ? Math.min(1, h.charge ?? 0) : 0;
  if (!oathMan) S.coil += (coil - S.coil) * Math.min(1, dt * 14);
  if (S.coil > 0.02 && !oathMan) { const cd = (T.chargeCoil ?? 12) * S.coil; PB.deg = cd * 0.6; pitchBoneS(ch.rig, 'spine', 0); PB.deg = cd * 0.4; pitchBoneS(ch.rig, 'spine2', 0); }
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
  S.look += (look - S.look) * Math.min(1, dt * 8);
  if (Math.abs(S.look) > 0.5) { PB.deg = S.look * 0.4; pitchBoneS(ch.rig, 'neck', 1); PB.deg = S.look * 0.45; pitchBoneS(ch.rig, 'head', 1); PB.deg = S.look * 0.15; pitchBoneS(ch.rig, 'spine2', 1); }
  if (oathMan) branLean(ch, h, S, st, dt, T, world);
  if (st === 'ult' && !h.dead) {   // knees up to the chest while he is in the air; the head goes with the bell
    const t = h.actT ?? 0, a = T.ult.slam - 0.24, u = clamp((t - a) / 0.24, 0, 1), k = u > 0 && u < 1 ? Math.sin(Math.min(1, u / 0.45) * 1.5708) * (u > 0.72 ? 1 - (u - 0.72) / 0.28 : 1) : 0;
    if (k > 0.02) { bendFlush(ch.rig); ch.rig.poseW(); PB.deg = -62 * k; pitchBoneS(ch.rig, 'uplegL', 0); PB.deg = -44 * k; pitchBoneS(ch.rig, 'uplegR', 0); ch.rig.poseW(); PB.deg = 78 * k; pitchBoneS(ch.rig, 'legL', 0); PB.deg = 70 * k; pitchBoneS(ch.rig, 'legR', 0); ch.rig.pose(); }
  }
  heroBody(ch, h, S, st, dt, T, world);
}

/**
 * THE GREAT BLOW (ULT), a picture of hero.actT only: he bends low and gathers (cast_big), throws the bell up over his head and holds it there - each toll goes through his arms -, sinks for the leap, goes up with
 * his knees drawn in and both hands over his head (jump, plunge) and is down with the blow on the tick of the slam; then he stays low a moment and stands. How high he is is drawn by the scene (game/ultshow.js lift)
 */
function ultPose(C, A, h, T) {
  const U = T.ult, t = h.actT ?? 0, S = U.slam, big = C.cast_big ? 'cast_big' : 'cast_raise';
  if (t < S - 0.34) {
    let k = t < 0.14 ? 0.3 + t * 2.2 : t < 0.46 ? 0.61 + (t - 0.14) * 3.4 : 1.7; for (let i = 0; i < 3; i++) { const u = t - U.tolls[i]; if (u > -0.12 && u < 0.3) k = 1.7 - 0.10 * clamp((u + 0.12) / 0.12, 0, 1) + 0.16 * (u > 0 ? Math.exp(-u * 9) * Math.sin(Math.min(1, u * 22) * 1.57) : 0) + 0.10 * clamp(u / 0.3, 0, 1); }
    A.play(big, PO(0.08, k)); return;
  }
  if (t < S - 0.24) { A.play('jump', PO(0.06, 0.02 + (t - S + 0.34) * 0.9)); return; }   // he sinks
  if (t < S - 0.15) { A.play('jump', PO(0.05, 0.12 + (t - S + 0.24) * 1.6)); return; }   // off the ground
  A.play('plunge', PO(0.05, t < S - 0.05 ? 0.10 + (t - S + 0.15) * 0.4 : t < S ? 0.14 + (t - S + 0.05) * 3.2 : Math.min(C.plunge ? C.plunge.duration - 0.03 : 0.9, 0.36 + (t - S) * 0.9)));
}

/** 상태마다 몸이 땅에 어떻게 서는가 (char3d/body.js 에 묻는 값). reach · straight = 무릎을 펴는 정도, narrow = 두 발 사이, max = 발이 이만큼 처지면 한 발 옮긴다 */
const FEET = (o) => ({ lock: 1, max: 20.5, settle: 0, reach: 0.01, straight: 0.99, narrow: 1.001, lift: 0.045, back: 0.01, head: 0.01, armL: 0.01, free: 14.5, ...o });
const FT = {
  idle: FEET({ settle: 1, max: 40.5, reach: 0.999, straight: 0.9975, back: 5.5 }),              // 서 있기: 무릎을 편다 · 등을 세운다
  ready: FEET({ settle: 1, max: 40.5, reach: 0.999, straight: 0.972, narrow: 0.7, back: -13.5, head: -17.5, armL: 26.5 }), // 준비 자세: 낮추되 앉지 않는다 · 고개를 들어 적을 본다 · 앞손이 얼굴을 가리지 않는다
  run: FEET({ max: 26.5, lift: 0.068 }), walk: FEET({ max: 22.5, reach: 0.6, straight: 0.992 }), turn: FEET({ max: 24.5 }),
  attack: FEET({ max: 48.5 }), guard: FEET({ settle: 1, max: 40.5, reach: 0.6, straight: 0.98 }), land: FEET({ max: 40.5 }), hurt: FEET({ max: 34.5 }), act: FEET({ settle: 1, max: 40.5 }),
  roll: FEET({ lock: 0 }), dead: FEET({ lock: 0 }), air: FEET({ lock: -1 }), sit: FEET({ lock: 0 }),   // sit: at a table (char3d/seats.js): legs and hips as the seat has them
};
/**
 * PIECE 2 (SERA-KIT): Sera as the hero: the same questions, her own answers (a leg of 0.98 m under him who has 1.05; she stands taller and lighter). carry = where the lantern's end of her staff points while she stands
 * or goes (model space, +Z ahead), arm = degrees of the arm and the forearm that hold it; low = how much the hips sink under the clip (m: her stride is his, her leg is not); in a blow the clip leads it. The hunter never reads this table
 */
FT.sera = {
  idle: FEET({ settle: 1, max: 40.5, reach: 0.999, straight: 0.9992, narrow: 0.95, back: 3.5 }), ready: FEET({ settle: 1, max: 40.5, reach: 0.999, straight: 0.98, narrow: 0.7, back: -9.5, head: -12.5, armL: 20.5 }),
  run: FEET({ max: 28.5, lift: 0.068, low: 0.02 }), walk: FEET({ max: 24.5, reach: 0.6, straight: 0.992, low: 0.012 }), turn: FEET({ max: 26.5, low: 0.02 }), attack: FT.attack, guard: FT.guard, land: FT.land, hurt: FT.hurt, act: FT.act, roll: FT.roll, dead: FT.dead, air: FT.air, sit: FT.sit,
};
/** PIECE 4: Bran: broad, low, the knees never locked straight in a fight; he slides back against the captain on both feet (skid), then they hold */
FT.bran = {
  ...FT, idle: FEET({ settle: 1, max: 40.5, reach: 0.999, straight: 0.996, back: 3.5 }), ready: FEET({ settle: 1, max: 40.5, reach: 0.9, straight: 0.972, narrow: 1.001, back: -6.5, head: -8.5 }),
  run: FEET({ max: 28.5, lift: 0.07 }), guard: FEET({ settle: 1, max: 40.5, reach: 0.6, straight: 0.975 }), gwalk: FEET({ max: 28.5, lift: 0.06 }), skid: FEET({ lock: 0 }), act: FEET({ settle: 1, max: 48.5 }), sera: null,
};
const BRAN_ACTS = { surge: true, shield: true, riposte: true, ram: true, plant: true, bronze: true, shove: true, heave: true, oath: true };
/** walking behind the shield? (his act does not say so: the speed does) */
const BM2 = 45 * 45, stepping = (h) => h.vx * h.vx + h.vz * h.vz > BM2;
function branFeet(h, st, w) {
  if (st === 'surge' || st === 'ram') return stepping(h) ? 'gwalk' : 'guard'; if (st === 'shield') return stepping(h) ? 'gwalk' : 'guard'; if (st === 'shove') return w !== null && w.bran !== undefined && !w.bran.rest ? 'skid' : 'act';
  if (st === 'plant') return h.actT > 0.2 ? 'act' : 'guard'; if (st === 'riposte' || st === 'bronze' || st === 'heave' || st === 'oath') return 'act'; return FT_OF[st] ?? 'act';
}
/** the shield's stance over whatever clip runs ('' = the clip decides) */
function branWant(ch, h, st) {
  const H = ch.rig.hold; if (H === null || H === undefined) return;
  H.want = h.dead || st === 'hurt' ? '' : st === 'shield' || st === 'surge' || st === 'ram' || st === 'shove' || st === 'heave' ? 'guard' : st === 'bronze' ? (h.actT < 0.3 ? 'ring' : '') : st === 'oath' && h.actT < TUNE.bran.oath.hammer - 0.36 ? (h.actT > 0.14 ? 'plant' : 'guard') : st === 'plant' ? (h.actT > 0.12 ? 'plant' : 'guard') : st === 'attack' && h.move !== null && h.move.kind === 'plunge' ? (h.plungeLand === null ? 'guard' : 'plant') : '';
}
/** line of points: at a .. b -> c .. d */
const span = (t, a, b, c, d) => c + (d - c) * clamp((t - a) / (b - a), 0, 1);
/** a picture of hero.act and hero.actT only */
function branPose(ch, C, A, h, S, st, dt, T) {
  const t = h.actT, Q = T.bran;
  if (st === 'surge' || st === 'ram' || (st === 'shield' && stepping(h))) { if (stepping(h)) { const c = C.guard_run !== undefined ? 'guard_run' : 'run'; GT.g = h.gait; gaitPO(ch, C[c]); A.play(c, POT(st === 'shield' ? 0.1 : 0.05)); } else A.play('block', PO(0.06)); return; }
  if (st === 'shield') { A.play('block', PO(0.08, 0.2 + 0.05 * Math.sin(t * 2.4))); return; }   // (the clip opens his chest later on: he stays behind the wood)
  if (st === 'riposte' && C.shield_push) { A.play('shield_push', PO(0.03, t < 0.08 ? 0.8 + t * 2 : span(t, 0.08, Q.riposte, 0.96, 1.01))); return; }
  if (st === 'plant' && C.shield_plant) { A.play('shield_plant', PO(0.05, Math.min(C.shield_plant.duration - 0.02, t))); return; }
  if (st === 'bronze') { A.play('knell', PO(0.04, t + 0.01)); return; }
  if (st === 'shove') { A.play('brace', PO(0.04, Math.min(1.68, t) + (t > 0.5 && t < 1.6 ? 0.012 * Math.sin(t * 41) : 0))); return; }
  if (st === 'heave') { A.play('heave', PO(0.03, t + 0.005)); return; }
  if (st === 'oath') { A.play('vow', PO(0.06, Math.min(2.38, t))); return; }   // (its keys are the rules' own seconds: branposes.js)
  A.play('block', PO(0.08));
}
/** how far he bends behind the shield, and what a blow on it does to him: the trunk gives, the feet do not hear of it */
function branLean(ch, h, S, st, dt, T, w) {
  const R = w !== null && w !== undefined && w.bran !== undefined ? w.bran : null, go = stepping(h); let to = 0;
  if (!h.dead) to = st === 'ram' ? (go ? 26 : 16) : st === 'surge' ? 17 : st === 'shield' ? (go ? (R !== null && R.wind > 0 ? 19 : 7) : 4) : st === 'shove' ? 15 : 0;
  S.coil += (to - S.coil) * Math.min(1, dt * (to > S.coil ? 24 : 12)); const j = R !== null && R.jolt > 0 && !h.dead ? R.jolt * R.jolt * 11 : 0, a = S.coil - j;
  if (Math.abs(a) > 0.3) { PB.deg = a * 0.55; pitchBoneS(ch.rig, 'spine', 0); PB.deg = a * 0.45; pitchBoneS(ch.rig, 'spine2', 0); PB.deg = -a * 0.5 + j * 0.3; pitchBoneS(ch.rig, 'head', 0); }
}
const STAFF = { idle: { d: [-0.1, 0.99, 0.1], arm: [-8, -40] }, ready: { d: [0.12, 0.72, 0.68], arm: [0, 0] }, run: { d: [0.14, 0.8, 0.57], arm: [-6, -20], out: -20 }, walk: { d: [-0.08, 0.96, 0.26], arm: [-10, -44], out: 0.01 }, air: { d: [0.14, 0.86, 0.46], arm: [0, 0], out: -20 } };
STAFF.roll = { d: [-0.98, 0.16, 0.1], arm: [0, 0] }; STAFF.call = { d: [-0.04, 0.99, 0.1], arm: [0, 0] }; STAFF.turn = STAFF.run; STAFF.land = STAFF.walk;
/** her staff: called with the pose laid and the bends flushed, before the feet (body.js carryWeapon turns the forearm and the wrist) */
function staffHold(ch, h, st, b, air, dt) {
  const mv = st === 'attack' ? h.move : null, arc = mv !== null && mv !== undefined && mv.arc !== undefined && h.moveT > mv.hit[0] - 0.13 && h.moveT < mv.hit[1] + 0.12;
  if (arc) {   // her third blow (and the one out of a roll): the lantern goes round the arc of the rule, from her right to her left, in the ticks in which it strikes
    const u = clamp((h.moveT - mv.hit[0]) / (mv.hit[1] - mv.hit[0]), 0, 1), a = (u - 0.5) * mv.arc.deg * 0.01745; b.car += (1 - b.car) * Math.min(1, dt * 26); b.cx = Math.sin(a); b.cy = 0.18; b.cz = Math.cos(a); b.a1 += -b.a1 * Math.min(1, dt * 20); b.a2 += -b.a2 * Math.min(1, dt * 20);
    const l = 1 / hyp3(b.cx, b.cy, b.cz); CARRY.x = b.cx * l; CARRY.y = b.cy * l; CARRY.z = b.cz * l; CARRY.w = b.car; CARRY.wrist = 1.7; CARRY.rate = dt * 40; carryWeapon(ch); return;
  }
  const V = air ? STAFF.air : st === 'idle' && ch.anim.cur === ch.asset.clips.idle_combat ? STAFF.ready : STAFF[st], on = V !== undefined ? 1 : 0, k = Math.min(1, dt * (on ? 9 : 20)); b.car += (on - b.car) * k;
  if (on) { b.cx += (V.d[0] - b.cx) * k; b.cy += (V.d[1] - b.cy) * k; b.cz += (V.d[2] - b.cz) * k; b.a1 += (V.arm[0] - b.a1) * k; b.a2 += (V.arm[1] - b.a2) * k; b.a3 += ((V.out ?? 0) - b.a3) * k; }
  if (b.car < 0.02) { if (ch._cr) ch._cr = ch._cx = ch._cy = ch._cz = 0; return; }
  PB.deg = b.a1 * b.car; pitchBoneS(ch.rig, 'armR', 0); if (Math.abs(b.a3) > 0.1) { PB.deg = b.a3 * b.car; pitchBoneS(ch.rig, 'armR', 2); } PB.deg = b.a2 * b.car; pitchBoneS(ch.rig, 'forearmR', 0);
  const l = 1 / hyp3(b.cx, b.cy, b.cz); CARRY.x = b.cx * l; CARRY.y = b.cy * l; CARRY.z = b.cz * l; CARRY.w = b.car; CARRY.wrist = st === 'roll' ? 1.8 : 1.25; CARRY.rate = dt * (st === 'roll' ? 26 : 14); carryWeapon(ch);
}
const FT_OF = { idle: 'idle', run: 'run', walk: 'walk', turn: 'turn', attack: 'attack', guard: 'guard', block: 'guard', parry: 'guard', land: 'land', hurt: 'hurt', roll: 'roll', jump: 'air', fall: 'air', hook: 'air' };
const FL = { x: 0.5, z: 0.5, y: 0.5 };
/** 발밑의 바닥 (FL.x, FL.z → FL.y): 몸이 선 높이에서 한 턱(18–20px) 안쪽만, 아니면 몸의 높이. w = 규칙(Sim — 상자를 만들지 않는 물음) 또는 { ground(x, z, y) } */
function floorAt(w, h) { let g; if (w._gq) { w.qx = FL.x; w.qz = FL.z; w.qy = h.y + 18; w._gq(); g = w.g; } else g = w.ground(FL.x, FL.z, h.y + 18); FL.y = g > h.y - 20 && g < h.y + 19 ? g : h.y; }
function heroBody(ch, h, S, st, dt, T, w) {
  const she = ch.asset.id === 'sera', FT_ = she ? FT.sera : ch.asset.id === 'bran' ? FT.bran : FT, air = (!h.onGround || (st === 'ult' && h.actT > T.ult.slam - 0.24 && h.actT < T.ult.slam)) && st !== 'roll' && !h.dead, F = h.dead ? FT_.dead : air ? FT_.air : st === 'idle' && ch.anim.cur.sit === true ? FT_.sit : FT_[st === 'idle' && ch.anim.cur === ch.asset.clips.idle_combat ? 'ready' : FT_ === FT.bran ? branFeet(h, st, w) : FT_OF[st] ?? 'act'], B = bodyOf(ch), A = ASK;
  if (S.b === null) S.b = { reach: F.reach, straight: F.straight, narrow: F.narrow, back: F.back, head: F.head, armL: F.armL, lean: 0.001, leanV: 0.001, pv: 0.001, gl: 0.001, gr: 0.001, br: 0.001, v: 0.01, mt: 0.01, move: null, car: 0.001, cx: 0.001, cy: 0.99, cz: 0.1, a1: 0.001, a2: 0.001, a3: 0.001, low: 0.001 };
  const b = S.b, k = Math.min(1, dt * 13);
  b.reach += (F.reach - b.reach) * k; b.straight += (F.straight - b.straight) * k; b.narrow += (F.narrow - b.narrow) * k; b.back += (F.back - b.back) * k; b.head += (F.head - b.head) * k; b.armL += (F.armL - b.armL) * k;
  // 무게: 빨라지면 앞으로, 멈추면 뒤로 기울었다가 돌아온다 (발은 그 자리) — 속도가 바뀐 만큼 밀리는 용수철
  const v = h.vx * ch.dx + h.vz * ch.dz; let dv = air || st === 'roll' || st === 'hurt' || h.dead ? 0 : v - b.v; dv = dv > 80 ? 80 : dv < -80 ? -80 : dv; b.v = v;
  if (dt > 0) { b.leanV += dv * (T.leanKick ?? 0.62); b.leanV += (-b.lean * 340 - b.leanV * 23) * dt; const ln = b.lean + b.leanV * dt; b.lean = ln < -14 ? -14 : ln > 12 ? 12 : ln; }
  b.br = (b.br + dt * (st === 'idle' ? 1.75 : 2.6)) % 6.2832; const breath = Math.sin(b.br) * (st === 'idle' ? 0.9 : 0);
  if (Math.abs(b.back + breath) > 0.05) { PB.deg = b.back * 0.6 + breath * 0.3; pitchBoneS(ch.rig, 'spine', 0); PB.deg = b.back * 0.4 + breath; pitchBoneS(ch.rig, 'spine2', 0); PB.deg = -b.back * 0.55 - breath * 1.1; pitchBoneS(ch.rig, 'neck', 0); }
  if (Math.abs(b.head) > 0.1) { PB.deg = b.head; pitchBoneS(ch.rig, 'head', 0); }
  if (Math.abs(b.armL) > 0.1) { PB.deg = b.armL; pitchBoneS(ch.rig, 'armL', 0); }
  // 내딛기: 공격이 몸을 앞으로 옮기는 동안 앞발은 들어 옮기고 뒷발은 디딘 자리에 남아 민다
  if (st === 'attack' && h.move && h.move.step && h.move.kind !== 'plunge' && (h.stepDist ?? 0) > 6) { if (b.move !== h.move || h.moveT < b.mt) { b.move = h.move; stepFoot(ch, 0, h.move.step[1] - h.move.step[0] + 0.03); } b.mt = h.moveT; } else b.move = null;
  A.stretch = 1; A.drag = 0; A.lock = F.lock; A.max = (st === 'attack' && h.move && h.move.clip === 'atk3' ? 24.5 : F.max) * ch.scale / 58; A.settle = F.settle; A.reach = b.reach; A.straight = b.straight; A.narrow = b.narrow; { const tu = st === 'turn' && (h.pivotV ?? 275) > 150 ? 1 : 0; b.pv += (tu - b.pv) * Math.min(1, dt * 26); if (b.pv < 1e-4) b.pv = 0; } A.pitch = b.lean; A.yaw = 0; A.shiftZ = 0; A.shiftY = -0.055 * b.pv; if (she) { b.low += ((F.low ?? 0) - b.low) * k; A.shiftY -= b.low; } A.swing = st === 'run' || st === 'walk' ? 1 : 0; A.lift = F.lift; A.free = F.free; A.gL = 0; A.gR = 0; A.even = st === 'run' || st === 'walk' || st === 'turn' || st === 'idle' ? 11.5 : 0;
  // 층계 · 턱: 발마다 그 발밑의 바닥에 놓는다 (장면은 몸을 부드럽게 올려 그린다: ch.footY = 그림의 발바닥 높이)
  const y0 = ch.footY !== undefined && Math.abs(ch.footY - h.y) < 40 ? ch.footY : h.y;
  if (w && h.onGround && F.lock > 0) {
    const s = ch.scale, q = Math.min(1, dt * 24); FL.x = h.x + (ch.dx * B.L.tz - ch.dz * B.L.tx) * s; FL.z = h.z + (ch.dz * B.L.tz + ch.dx * B.L.tx) * s; floorAt(w, h); const gl = FL.y;
    FL.x = h.x + (ch.dx * B.R.tz - ch.dz * B.R.tx) * s; FL.z = h.z + (ch.dz * B.R.tz + ch.dx * B.R.tx) * s; floorAt(w, h); const gr = FL.y;
    b.gl += ((gl - y0) / s - b.gl) * q; b.gr += ((gr - y0) / s - b.gr) * q; } else { b.gl *= 0.7; b.gr *= 0.7; }
  if (b.gl * b.gl < 1e-10) b.gl = 0; if (b.gr * b.gr < 1e-10) b.gr = 0;
  A.gL = Math.abs(b.gl) > 0.003 ? b.gl : 0; A.gR = Math.abs(b.gr) > 0.003 ? b.gr : 0;
  bendFlush(ch.rig); if (she) staffHold(ch, h, h.dead ? 'dead' : st, b, air, dt); B.soft = 26.5; BP.x = h.x; BP.y = h.y; BP.z = h.z; BP.dt = dt; bodyStep(ch);
}

/** 적의 걸음 시각: 규칙의 걸음 주기를 따르되, 뒤로 물러나는 동안은 걸음도 거꾸로 간다 (예전에는 앞으로 걷는 다리로 뒤로 밀려났다). → _oT.time */
function walkPhase(ch, e, S, c, dt) {
  if (S.gx !== S.gx) {   // (NaN: its first step)
    S.gx = e.x; S.gz = e.z; S.gp = e.gait; S.g0 = e.gait; S.rev = 0; }
  const f = (e.x - S.gx) * ch.dx + (e.z - S.gz) * ch.dz, l = (e.z - S.gz) * ch.dx - (e.x - S.gx) * ch.dz; S.gx = e.x; S.gz = e.z;
  if (dt > 0) { if (f < 0 && -f > Math.abs(l) * 0.7) S.rev = 1; else if (f > Math.abs(l) * 0.2 || f * f + l * l < 1e-6) S.rev = 0; }
  let d = e.gait - S.g0; S.g0 = e.gait; if (d < -0.5) d += 1; S.gp = (S.gp + (S.rev ? -d : d) + 1) % 1; if (S.b) S.b.rev = S.rev;
  _oT.time = ((S.gp + c._offR) % 1) * c.duration;
}
/**
 * MEND 3: THE BLOW IS SEEN ON THE BODY. A spring on top of whatever clip runs: the trunk is thrown away from the side the blow came from, there in 0.05 s, back in 0.25 s with a small swing over; the head comes a moment
 * later (a second spring that hangs on the first), the arms open, the pelvis gives a few pixels (the feet stay), the skirt swings after it. e.jk, jx, jz = how hard and which way (sim._hitEnemy); a blow from afar (ult.js)
 * has none and is known by its flash. The rules know nothing of it: a boss in her attack goes on with it, and her warning is still her warning (0.75 of it while she winds up)
 */
const J = { f: 0.5, l: 0.5 };
function joltTake(ch, e, S, atk, dt) {
  const far = e.flashT > S.fl + 0.06; S.fl = e.flashT; let k = e.jk; e.jk = 0; if (k === 0.5) k = 0; if (k > 40) { k -= 50; S.pv = 250; S.py = Math.max(S.py, 0.1); }   // (0.5 = as it was born)
  const quiet = e.state === 'dead' || e.dead || e.kneel > 0 || e.state === 'age' || e.anim === 'buried' || e.state === 'rise' || e.hid || e.fled || e.low === true;
  if (quiet) k = 0;
  else if (k > 0) { J.f = e.jx * ch.dx + e.jz * ch.dz; J.l = e.jz * ch.dx - e.jx * ch.dz; }
  else if (far) { k = 3; const n = Math.sqrt(e.kx * e.kx + e.kz * e.kz); if (n > 1) { J.f = (e.kx * ch.dx + e.kz * ch.dz) / n; J.l = (e.kz * ch.dx - e.kx * ch.dz) / n; } else { J.f = -1; J.l = 0.2; } }
  if (k > 0) {
    const a = (9 + 12.5 * k) * (e.anim === 'hurt' || e.state === 'stagger' ? 0.35 : atk && e.phase === 'windup' ? 0.75 : 1); S.js = -S.js;
    S.jf = S.jf * 0.3 + a * J.f * 0.5; S.jfv = a * J.f * 15; S.jl = S.jl * 0.3 + a * J.l * 0.5; S.jlv = a * J.l * 15; S.jy = S.jy * 0.3 + a * S.js * 0.25; S.jyv = a * S.js * 8; S.skv += a * J.f * 9;
    if (S.gw !== null) { S.gw.pv += a * J.f * 9; S.gw.sv += a * J.l * 6; }
  }
  if (dt > 0) {
    const h = dt > 0.034 ? 0.034 : dt, W = 196, C = 12.6;
    S.jfv += (-S.jf * W - S.jfv * C) * h; S.jf += S.jfv * h; S.jlv += (-S.jl * W - S.jlv * C) * h; S.jl += S.jlv * h; S.jyv += (-S.jy * W - S.jyv * C) * h; S.jy += S.jyv * h;
    S.hfv += ((S.jf - S.hf) * 520 - S.hfv * 24) * h; S.hf += S.hfv * h; S.hlv += ((S.jl - S.hl) * 520 - S.hlv * 24) * h; S.hl += S.hlv * h; S.skv += (-S.sk * 60 - S.skv * 7) * h; S.sk += S.skv * h;
    if (quiet) { S.jf *= 0.8; S.jl *= 0.8; S.jy *= 0.8; S.sk *= 0.9; }
  }
}
/** PIECE 4: a small foe leaves the ground under Bran's blow (picture only: about 21 px high, a third of a second); the marker is e.jk + 50 (play/bran.js struck) */
function popUp(ch, S, dt) {
  S.pv -= 1500 * dt; S.py += S.pv * dt; if (S.py <= 0) { S.py = 0; S.pv = 0; return; }
  const rig = ch.rig, h = rig.key.get('hips'); if (h == null) return; const P = rig.parWR, T = rig.T, o = h * 4, x = -P[o], y = -P[o + 1], z = -P[o + 2], w = P[o + 3], v = S.py / ch.scale / (rig.restWS[h] || 1), tx = -2 * z * v, tz = 2 * x * v;
  T[h * 3] += w * tx + y * tz; T[h * 3 + 1] += v + z * tx - x * tz; T[h * 3 + 2] += w * tz - y * tx; rig.pose();
}
const joltOn = (S) => S.jf * S.jf + S.jl * S.jl + S.jy * S.jy + S.hf * S.hf + S.hl * S.hl > 0.3;
function joltPose(ch, S, D) {
  const rig = ch.rig, fl = D.floats === true;
  PB.deg = S.jf * 0.35; pitchBoneS(rig, 'hips', 0); PB.deg = -S.jl * 0.35; pitchBoneS(rig, 'hips', 2);
  if (fl) { SH.z = S.hf * 0.006; SH.x = S.hl * 0.006; shiftHips(rig); }
  rig.poseW();
  PB.deg = S.jf * 0.35; pitchBoneS(rig, 'spine', 0); PB.deg = -S.jl * 0.35; pitchBoneS(rig, 'spine', 2); PB.deg = S.jy * 0.5; pitchBoneS(rig, 'spine', 1);
  PB.deg = S.jf * 0.35; pitchBoneS(rig, 'spine2', 0); PB.deg = -S.jl * 0.35; pitchBoneS(rig, 'spine2', 2); PB.deg = S.jy * 0.5; pitchBoneS(rig, 'spine2', 1);
  PB.deg = S.hf * 0.3; pitchBoneS(rig, 'neck', 0); PB.deg = -S.hl * 0.3; pitchBoneS(rig, 'neck', 2);
  PB.deg = S.hf * 0.6; pitchBoneS(rig, 'head', 0); PB.deg = -S.hl * 0.6; pitchBoneS(rig, 'head', 2); PB.deg = S.jy * 0.6; pitchBoneS(rig, 'head', 1);
  const o = Math.sqrt(S.hf * S.hf + S.hl * S.hl);   // the arms open and trail behind the trunk
  PB.deg = S.hf * 0.9; pitchBoneS(rig, 'armL', 0); PB.deg = o * 0.9; pitchBoneS(rig, 'armL', 2);
  PB.deg = S.hf * 0.6; pitchBoneS(rig, 'armR', 0); PB.deg = -o * 0.6; pitchBoneS(rig, 'armR', 2);
}
/** the pelvis moved in the picture: z ahead, x to its left (model units), whatever way the armature lies */
const SH = { z: 0.5, x: 0.5 };
function shiftHips(rig) {
  const h = rig.key.get('hips'); if (h == null) return; const k = 1 / (rig.restWS[h] || 1), P = rig.parWR, T = rig.T, o = h * 4, x = -P[o], y = -P[o + 1], z = -P[o + 2], w = P[o + 3], vx = SH.x * k, vz = SH.z * k;
  const tx = 2 * y * vz, ty = 2 * (z * vx - x * vz), tz = -2 * y * vx; T[h * 3] += vx + w * tx + y * tz - z * ty; T[h * 3 + 1] += w * ty + z * tx - x * tz; T[h * 3 + 2] += vz + w * tz + x * ty - y * tx;
}
/**
 * 적 · 인물 상태 → 방향 · 클립. e 가 sim 의 적(e.def 또는 KINDS 에 있는 e.kind)이면 종류표의 클립 이름을 쓴다.
 * 그 밖의 것(말하는 인물 등)은 e.dirX/dirZ 를 보고, e.clip 또는 e.anim 과 같은 이름의 클립을 튼다(없으면 idle).
 */
export function driveActor(ch, e, dt) {
  const D = e.def ?? (e.kind != null ? KINDS[e.kind] : null);
  const S = (ch._pm ??= actorPm(e)), C = ch.asset.clips, A = ch.anim;
  if (!D) {
    attach(ch.asset, true);
    TG.x = e.dirX ?? e.facing ?? 1; TG.z = e.dirZ ?? 0; turn(ch, S, dt, 12, 14);
    if (e.clip && !C[e.clip]) ownClip(ch.asset, e.clip);   // 그 모델에만 든 클립 (마을 사람의 걸음 등)
    const want = e.state === 'dead' ? pick(C, 'death_back', 'death') : pick(C, e.clip, e.anim);
    A.play(want ?? pick(C, 'idle') ?? Object.keys(C)[0], PO(0.15));
    A.update(dt); return;
  }
  attach(ch.asset, D.lib !== false); attachKind(ch.asset, D); if (D.onGuard !== undefined && C.press === undefined) layPoses(ch, 'captain');   // PIECE 4: somebody whose charge a shield can meet
  const K = D.clips, atk = e.state === 'attack' && e.atk;
  if (e.state !== 'dead' && !e.dead) { TG.x = e.dirX; TG.z = e.dirZ; turn(ch, S, dt, atk ? 24 : 13, 22); }
  let name = null, o = PO(0.14);   // (PO 는 하나를 돌려 쓴다 — 마지막에 부른 값이 남는다)
  if (e.state === 'dead' || e.dead) { name = pick(C, K.death, 'death'); if (name && !C[name].loop) o = PO(0.08, Math.min(Math.max(0, D.dieT - e.dying) * Math.max(1.25, (C[name].duration - 0.05) / Math.max(0.55, D.dieT - 0.75)) + 0.02, C[name].duration - 0.02)); if (S.up > 1 && name === K.kneel) o = PO(0.1, C[name].duration - 0.02); }   // (sent while she kneels: she stays down)
  else if (e.low === true && K[e.anim] !== undefined && e.anim !== 'walk') { name = pick(C, e.anim === 'down' && C[K.down] !== undefined && e.animT >= C[K.down].duration - 0.03 ? K.given : null, K[e.anim], K.given, K.idle); if (name && !C[name].loop) o = PO(0.12, Math.min(e.animT, C[name].duration - 0.02)); }   // PIECE 4 (play/forge.js): down on one knee and held there · relieved · up again · asleep at his post
  else if (e.hauled > 0 && e.stagger > 0 && K.hauled !== undefined && C[K.hauled] !== undefined) { name = K.hauled; o = D.trails === true ? PO(0.09, Math.min(0.92, 0.42 + e.animT * 1.9)) : PO(0.05, Math.min(C[name].duration - 0.02, 0.05 + e.animT * 1.1)); }   // the smith torn forward by his own chain; the captain torn down on one knee, he holds himself up on his axe
  else if (e.anim === 'bare' && K.bare !== undefined) name = pick(C, K.bare, K.idle);   // his hands are empty
  else if (e.state === 'age' && C.bride_age) { name = 'bride_age'; o = PO(0.1, Math.min(C[name].duration - 0.02, e.stateT)); }   // PIECE 2: her borrowed years leave her
  else if (e.kneel > 0 && K.kneel && C[K.kneel] && C[K.kneel].own) { name = K.kneel; o = PO(0.18, Math.min(C[name].duration - 0.02, e.kneelT ?? 0)); S.up = 1.15; }   // PIECE 2: she has a kneel of her own: down once, then still (and up again by K.rise)
  else if (e.kneel > 0 && D.rises === false && C.relieved !== undefined && C[K.kneel] !== undefined) { if ((e.kneelT ?? 0) < C[K.kneel].duration - 0.05) { name = K.kneel; o = PO(0.14, e.kneelT ?? 0); } else { name = 'relieved'; o = PO(0.12); } }   // GARETH: down on one knee, the axe laid beside him; there he stays
  else if (e.kneel > 0) { name = pick(C, K.kneel, K.stagger, K.hurt); if (name && !C[name].loop) o = PO(0.3, Math.min(C[name].duration - 0.05, 1.15 + 0.18 * Math.sin((e.t ?? 0) * 1.4))); }   // 무릎 꿇음: 머리를 감싼 자세로 숨만 쉰다
  else if (e.anim === 'buried' || e.state === 'rise') { name = pick(C, K.rise, 'rise'); if (name) o = PO(e.anim === 'buried' ? 0 : 0.1, e.anim === 'buried' ? 0.02 : Math.min(0.02 + e.stateT * (C[name].duration / (D.riseT ?? 1.25)), C[name].duration - 0.02)); }
  else if (e.state === 'stagger' && e.fell > 0 && C.knockdown !== undefined && C.getup !== undefined) { const u = e.animT, r = e.fell - 0.62; name = u < r ? 'knockdown' : 'getup'; o = u < r ? PO(0.05, Math.min(1.75, 0.05 + u * 4.2)) : PO(0.14, Math.min(C.getup.duration - 0.05, 0.25 + (u - r) * 2.5)); }   // PIECE 4 (CALL): Bran has landed before a small foe: thrown on its back, and up again
  else if (e.state === 'stagger') { name = pick(C, e.staggerSide < 0 ? (K._staggerR ??= K.stagger + '_r') : null, K.stagger, K.hurt); if (name && !C[name].loop) o = PO(0.06, D.sway !== undefined && e.animT * 1.15 > D.sway[1] ? (D.sway[0] + D.sway[1]) / 2 + (D.sway[1] - D.sway[0]) / 2 * Math.cos((e.animT * 1.15 - D.sway[1]) * 3.4) : Math.min(0.02 + e.animT * 1.15, C[name].duration - 0.02)); }   // (sway: the captain reels for four seconds: he sways where he stands, he does not freeze)
  else if (e.anim === 'hurt') { if (e.animT < S.hurtT) S.hurtN ^= 1; S.hurtT = e.animT; name = pick(C, (S.hurtN === 1) !== (e.side < 0) ? (S.hurtR ??= K.hurt + '_r') : null, K.hurt); if (name && !C[name].loop) o = PO(0.04, 0.02 + e.animT * 1.3); }   // (MEND 3: a blow in a row begins again, and the other way)
  else if (e.anim === 'meet') { name = pick(C, 'press', K.meet, K.idle); if (name) o = PO(0.04, Math.min(1.68, e.animT) + (e.animT > 0.5 && e.animT < 1.6 ? 0.012 * Math.sin(e.animT * 41) : 0)); }   // PIECE 4: shoulder against a shield (play/bran.js meetTick: one clock for the two of them)
  else if (atk && atk.charge === true && atk.spear !== true && C.charge_scrape !== undefined && C.charge_run !== undefined) {   // GARETH: the horns low, the axe drawn over the stones twice; he runs (one round of the clip = 235 px of him at 2.40 m); he brakes on both heels
    if (e.phase === 'strike') { GT.g = ((e.stateT - atk.windup) * atk.lunge / atk.strike / (RUN_PX * ch.scale / 58 * (ch.rig.restHipY / 1.05)) + 0.02) % 1; name = 'charge_run'; o = PO(0.07, GT.g * C[name].duration); } else if (e.phase === 'windup') { name = 'charge_scrape'; o = PO(0.12, Math.min(1.09, e.stateT / atk.windup * 1.1)); } else { name = 'charge_stop'; o = PO(0.06, Math.min(1.19, (e.stateT - atk.windup - atk.strike) * 1.25)); } }
  else if (atk && atk.charge === true && atk.spear !== true && C.shoulder !== undefined && C.run !== undefined) {   // the captain's charge: he sinks back, then runs with the shoulder ahead (his legs by the way he makes)
    if (e.phase === 'strike') { GT.g = ((e.stateT - atk.windup) * atk.lunge / atk.strike / (222 * ch.scale / 58 * (ch.rig.restHipY / 1.05)) + 0.86) % 1; gaitPO(ch, C.run); name = 'run'; o = POT(0.08); } else { name = 'shoulder'; o = PO(0.14, e.phase === 'windup' ? Math.min(1.18, e.stateT / atk.windup * 1.0) : 1.18); } }
  else if (atk) { name = pick(C, atk.clip); if (name) { if (C[name].loop) o = PO(0.08, null, e.phase === 'strike' ? 1.7 : 1.2); else { WM.t = e.stateT; warpAttackPO(C[name], atk); o = POT(0.07); } } }
  else if (e.anim === 'walk') { name = pick(C, K.walk); if (name && D.stride && !D.floats && !D.fly) { const c = C[name]; if (c._offR == null) footOff(c); walkPhase(ch, e, S, c, dt); o = POT(0.16); } }   // (적의 걸음은 stride 를 뼈대에서 재서 맞춰 두었다 — 표를 쓰지 않는다)
  if (S.up > 0.01 && !(e.kneel > 0)) { S.up -= dt; if (name === null || name === K.walk) { if (K.rise && C[K.rise] && C[K.rise].own && e.state !== 'dead') { name = K.rise; o = PO(0.12, Math.max(0, C[name].duration - 0.02 - Math.max(0, S.up) * (C[name].duration / 1.15))); } } else S.up = 0.001; }
  if (!name) name = pick(C, K.idle, 'idle', 'run') ?? Object.keys(C)[0];
  const was = A.cur; A.play(name, o); const own = (e.id * 0.618) % 1;
  if ((!S.init || A.cur !== was) && !A.ext && A.cur !== null && A.cur.loop) A.t = own * (A.cur.duration || 1); S.init = true;   // 떼로 나올 때 같은 박자로 움직이지 않게 (MEND 2: every time a loop begins, not only the first: five that woke together went on in step)
  if (!A.ext && !atk && A.cur !== null && A.cur.loop) A.speed *= 0.93 + 0.14 * own;
  A.update(dt);
  if (name === 'run' && atk && atk.charge === true) layerBones(ch.rig, (ch.asset._shPose ??= sampleClip(C.shoulder, 1.19, new CPose())), UPPER, 1);
  if (ch.rig.hold !== null && ch.rig.hold !== undefined && ch.rig.hold.kind === 'two') ch.rig.hold.want = e.anim === 'meet' || (atk && atk.charge === true && atk.spear !== true && name !== 'charge_scrape' && name !== 'charge_run' && name !== 'charge_stop') ? 'one' : name === K.walk && D.trails === true ? 'trail' : '';
  // MEND 3: a boss is drawn where the rules have her: some of her clips walk (the wave of the queen carried her two thirds of a metre aside, out of the ring of the lock and past the whip)
  if (D.boss && D.floats) { const h = ch.rig.key.get('hips') * 16, W = ch.rig.world, x = W[h + 12], z = W[h + 14] - 0.08, n = Math.sqrt(x * x + z * z); if (n > 0.12) { const q = 0.12 / n - 1; SH.x = x * q; SH.z = z * q; shiftHips(ch.rig); } }
  // 숙임: 나는 것(박쥐)은 몸을 앞으로 숙여 날고 내리꽂을 때 더 숙인다. 떠다니는 것은 움직이는 만큼 숙여 자락이 뒤로 흐른다. (골반 뼈를 돌린다 → 장면은 ch.place 그대로)
  if (name === 'charge_run') { const w = Math.min(1, (e.stateT - atk.windup) * 6); PB.deg = 15 * w; pitchBoneS(ch.rig, 'hips', 0); PB.deg = 6 * w; pitchBoneS(ch.rig, 'spine2', 0); }   // GARETH: a ton of iron leans into its run, the axe behind it
  const strike = atk && e.phase === 'strike', want = D.pitch ? D.pitch + (strike ? 24 : 0) : D.floats ? (e.kneel > 0 ? (S.up > 1 ? 0 : 52) : strike ? (atk.pulse ? 6 : 20) : 12 * clamp((e.moved ?? 0) / (D.speed || 60), 0, 1)) : 0;
  if (S.pitch !== S.pitch) S.pitch = want; S.pitch += (want - S.pitch) * Math.min(1, dt * 7);
  if (S.pitch > 0.5 && e.state !== 'dead') { PB.deg = S.pitch; pitchBoneS(ch.rig, 'hips', 0); }
  S.bow += ((e.kneel > 0 && S.up < 1 && e.state !== 'dead' ? 1 : 0) - S.bow) * Math.min(1, dt * 5);   // 무릎 꿇음: 윗몸을 깊이 숙인다 (자락은 그대로 드리운 채)
  if (D.rises === false && e.kneel > 0 && e.kneelT > D.kneelWait && e.state !== 'dead') { const w = Math.min(1, (e.kneelT - D.kneelWait) / 2.4), q = w * w * (3 - 2 * w); pitchBone(ch.rig, 'spine2', 9 * q); pitchBone(ch.rig, 'neck', 16 * q); pitchBone(ch.rig, 'head', 14 * q); }   // GARETH: left alone he only bows his head deeper
  if (S.bow > 0.02) { pitchBone(ch.rig, 'spine', 24 * S.bow); pitchBone(ch.rig, 'spine2', 20 * S.bow); pitchBone(ch.rig, 'neck', 12 * S.bow); }
  if (!D.fly) { joltTake(ch, e, S, atk, dt); if (joltOn(S)) joltPose(ch, S, D); }
  if (D.floats || D.fly) bendFlush(ch.rig);
  if (D.floats) { const G = GOWN[D.model]; if (G !== undefined) gown(ch, e, S, G, D, dt); else { pinLegs(ch.rig); if (Math.abs(S.sk) > 0.3) { PB.deg = S.sk; pitchBoneS(ch.rig, 'uplegL', 0); PB.deg = S.sk; pitchBoneS(ch.rig, 'uplegR', 0); ch.rig.pose(); } } } else if (D.fly) { if (S.pitch > 0.5 && e.state !== 'dead') ch.rig.pose(); } else actorBody(ch, e, S, D, atk, dt);
  if (S.py > 0 && dt > 0) popUp(ch, S, dt);
  if (D.trails === true) ch.clasp = e.glowT;   // GARETH: the band at his throat (cast.js): 0 shut and dark .. 1 open and white-hot
  // PIECE 2: the face that flashes at a wind-up (the maid of glass): full for 0.15 s, then a glow that rises to the strike (cast.js draws it)
  if (ch.glow) { const w = atk && e.phase === 'windup' ? (e.stateT < 0.15 ? 1 : 0.22 + 0.5 * clamp((e.stateT - 0.15) / Math.max(0.05, atk.windup - 0.15), 0, 1)) : 0; S.face += (w - S.face) * Math.min(1, dt * (w > S.face ? 40 : 12)); ch.faceK = S.face > 0.01 ? S.face : 0; }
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
  mirror_maid: { stand: FEET({ settle: 1, max: 30.5, reach: 0.999, straight: 0.9985, narrow: 0.7, back: 0.001, lift: 0.03 }), walk: FEET({ max: 30.5 }), rattle: 0, drop: 0.01 },   // PIECE 2: a doll: legs like sticks, the trunk never sinks
};
const WT0 = { stand: FEET({ settle: 1, max: 36.5, reach: 0.999, straight: 0.99 }), walk: FEET({ max: 30.5 }), rattle: 0, drop: 0.01 }, W_ATK = FEET({ max: 44.5 }), W_CAP = FEET({ max: 15.5, lift: 0.07 }), W_HIT = FEET({ max: 30.5 }), W_DOWN = FEET({ lock: 0 }), W_MEET = FEET({ max: 60.5, reach: 0.001, straight: 0.985 });   // W_MEET: against the shield his hips stay as low as the pose has them (branposes.js)
function actorBody(ch, e, S, D, atk, dt) {
  const V = WT[D.model] ?? WT0, dead = e.state === 'dead' || e.dead, down = dead || e.anim === 'buried' || e.state === 'rise' || e.low === true || (D.rises === false && (e.kneel > 0 || e.hauled > 0)) || (e.fell > 0 && e.state === 'stagger'), walk = e.anim === 'walk' && !atk && !down, F = down ? W_DOWN : e.anim === 'meet' ? W_MEET : atk ? (D.trails === true && atk.charge !== true ? W_CAP : W_ATK) : e.state === 'stagger' || e.anim === 'hurt' ? W_HIT : walk ? V.walk : V.stand, A = ASK, B = bodyOf(ch), rig = ch.rig;
  if (S.b === null) S.b = { reach: F.reach, straight: F.straight, narrow: F.narrow, back: F.back, yaw: 0.001, rev: 0, drop: 0.001, dropV: 0.001, rat: 0.001, ratV: 0.001, x: e.x, z: e.z, onL: 0, onR: 0, atk: null, hind: 0, car: V.carry ? 1.001 : 0, aim: 0.001, vf: 0.001 };
  const b = S.b, k = Math.min(1, dt * 11);
  b.reach += (F.reach - b.reach) * k; b.straight += (F.straight - b.straight) * k; b.narrow += (F.narrow - b.narrow) * k; b.back += (F.back - b.back) * k;
  if (F === W_MEET) { b.reach = F.reach; b.straight = F.straight; b.narrow = F.narrow; b.back = 0.001; }
  // 옆으로 · 비스듬히 갈 때: 골반과 다리를 가는 쪽으로 튼다 (가슴은 영웅을 본다)
  const skid = e.anim === 'meet' && (e.x - b.x) * (e.x - b.x) + (e.z - b.z) * (e.z - b.z) > 0.04;   // (against the shield: he slides on both feet, then they hold)
  let yw = 0; if (walk && dt > 0) { const vx = (e.x - b.x) / dt, vz = (e.z - b.z) / dt, f = vx * ch.dx + vz * ch.dz, l = vz * ch.dx - vx * ch.dz; if (vx * vx + vz * vz > 60) { yw = Math.atan2(b.rev ? -l : l, b.rev ? -f : f) * 57.3; yw = yw > 90 ? 90 : yw < -90 ? -90 : yw; yw *= 0.72; } }
  b.x = e.x; b.z = e.z; b.yaw += (yw - b.yaw) * Math.min(1, dt * 9);
  // 디디는 순간: 무게가 내려앉고(갑주 · 주검) 뼈가 흔들린다(해골)
  const L = B.L.on, R = B.R.on, hit = walk && ((L && !b.onL) || (R && !b.onR)); b.onL = L; b.onR = R;
  if (hit) { b.dropV -= V.drop * 26; b.ratV += V.rattle * (L ? 24 : -24); } if (e.anim === 'hurt' && e.animT < dt * 1.5) b.ratV += V.rattle * 60;
  if (dt > 0) { const h = dt > 0.034 ? 0.034 : dt; b.dropV += (-b.drop * 260 - b.dropV * 20) * h; b.drop += b.dropV * h; b.ratV += (-b.rat * 1500 - b.ratV * 13) * h; const rt = b.rat + b.ratV * h; b.rat = rt < -7 ? -7 : rt > 7 ? 7 : rt; }
  if (Math.abs(b.yaw) > 0.5) { PB.deg = -b.yaw; pitchBoneS(rig, 'spine', 1); }
  if (!down) { if (Math.abs(b.back) > 0.05) { PB.deg = b.back * 0.6; pitchBoneS(rig, 'spine', 0); PB.deg = b.back * 0.4; pitchBoneS(rig, 'spine2', 0); PB.deg = -b.back * 0.6; pitchBoneS(rig, 'neck', 0); }
    if (Math.abs(b.rat) > 0.05) { PB.deg = b.rat * 0.5; pitchBoneS(rig, 'spine2', 2); PB.deg = -b.rat; pitchBoneS(rig, 'head', 2); PB.deg = b.rat * 1.3; pitchBoneS(rig, 'armL', 0); } }
  bendFlush(rig);
  if (V.carry) { b.car += ((down || atk || e.state === 'stagger' ? 0 : 1) - b.car) * Math.min(1, dt * (atk ? 15 : 8));   // 걷고 서 있을 때 무기를 드는 법: 칼끝은 앞 아래로, 지팡이는 곧게 (클립의 빈손 걸음은 칼을 등 뒤로, 지팡이를 눕혀 들었다)
    if (b.car > 0.02) { PB.deg = V.arm[0] * b.car; pitchBoneS(rig, 'armR', 0); PB.deg = V.arm[1] * b.car; pitchBoneS(rig, 'forearmR', 0); } }
  // 찌르기: 뻗는 동안 날(삽날)이 표적을 본다 (맨손으로 뜬 클립이라 칼끝이 땅을 보고 있었다)
  { const on = atk && (atk.clip === 'stab' || atk.clip === 'thrust') && (e.phase === 'strike' || (e.phase === 'windup' && e.stateT > atk.windup - 0.1) || e.phase === 'recover') ? 1 : 0; b.aim += (on - b.aim) * Math.min(1, dt * (on ? 20 : 9));
    const cw = b.car > b.aim ? b.car : b.aim;
    if (cw > 0.02) { const q = V.carry && b.car > 0.02 ? b.aim / (b.aim + b.car) : 1, r = 1 - q; CARRY.x = 0.02 * q + (r > 0 ? V.carry[0] * r : 0); CARRY.y = -0.06 * q + (r > 0 ? V.carry[1] * r : 0); CARRY.z = 0.99 * q + (r > 0 ? V.carry[2] * r : 0); CARRY.w = cw; CARRY.wrist = 0.9 + 0.55 * q; CARRY.rate = dt * (on ? 30 : 11); carryWeapon(ch); } else if (ch._cr) ch._cr = ch._cx = ch._cy = ch._cz = 0; }
  const s = ch.scale / 58; A.stretch = 1; A.drag = V.drag ? 1 : 0; A.lock = skid || S.py > 0 ? 0 : F.lock; A.max = F.max * s; A.settle = F.settle; A.reach = b.reach; A.straight = b.straight; A.narrow = b.narrow; A.pitch = 0; A.yaw = b.yaw; A.shiftZ = down ? 0 : S.hf * 0.006; A.shiftY = b.drop; A.swing = walk ? 1 : 0; A.lift = F.lift; A.free = F.free; A.gL = 0; A.gR = 0; A.even = atk || down || F === W_HIT || F === W_MEET ? 0 : 11;
  // the feet go with the body (CONTACT): the front foot first; when the body has gone over it the hind foot is drawn after it - left where it was it hung in the air through the whole recovery, its leg too short
  if (atk && atk.lunge > 6) { const ld = stepLead(atk), T = atk.strike + ld, t = e.stateT - atk.windup + ld, far = atk.lunge > 24 && atk.charge !== true;   // t = seconds since he began to step
    if (t < 0) b.atk = null; else if (b.atk !== e.atk) { if (e.phase !== 'recover') { b.atk = e.atk; b.hind = far ? 1 : 0; stepFoot(ch, 0, far ? Math.max(0.1, T * (1 - 16 / atk.lunge)) : atk.strike + 0.06 + (e.phase === 'windup' ? atk.windup - e.stateT : 0)); } }
    else if (b.hind > 0 && (t >= T * Math.min(0.55, 40 / atk.lunge) || e.phase === 'recover')) { b.hind = 0; stepFoot(ch, 1, Math.max(0.16, T - t + 0.12)); } } else b.atk = null;
  B.soft = 18.5; BP.x = e.x; BP.y = e.y; BP.z = e.z; BP.dt = dt; bodyStep(ch);
}
/** CAST-A: the people of the convent, each with a carriage of her own. back = degrees the chest comes up over the clip · up = how high the first step out of standing lifts the foot (model units; 0.045 = everybody's) · max = how far a planted foot may trail before it is lifted and set again (px; 26.5 = everybody's: on a right-angle turn that foot was drawn over the floor) */
const P_OWN = { nun: { back: 1.5, up: 0.1, max: 14.5 }, nun_old: { back: 1.5, up: 0.1, max: 14.5 }, agnes: { back: 4.5, up: 0.1, max: 14.5 }, nun_young: { back: 0.5, up: 0.1, max: 14.5 }, camilla: { back: 0, up: 0.1, max: 14.5, still: true },   // still: she never turns her head to him
  bran: { back: 0, up: 0.1, max: 18.5 }, osvin: { back: 1, up: 0.1, max: 14.5 }, ember_knight: { back: 0, up: 0.1, max: 14.5 }, greta: { back: 0, up: 0.1, max: 14.5 } };   // PIECE 4: measured by BODIES (body3d_check). No row for gareth and chain_smith: measured at twelve moments of the step, their turning feet slide less without one (gareth 3.7 px at most against 7.2)
const P_STAND = { idle: 5, talk1: 3, talk2: 3, talk3: 2, look_around: 4, lantern_look: 3, lantern_talk: 3, stand_b: 5, stand_c: 5, walk: 3.5, nod: 3, wave: 3, point: 0.01, cheer: 0.01 };
/**
 * 마을 사람: 클립의 자세(people.js 가 튼다) 위에 몸을 세운다 — 펴진 무릎, 디딘 발, 곁의 영웅을 보는 고개. 장면이 틱마다 부른다 (자세가 새로 입혀진 틱에만 일한다).
 * p = { x, y, z } · near = 볼 것 { x, z } 또는 null. 걷는 사람은 옮겨지는 빠르기에 걸음을 맞춘다 (보폭을 1.4배까지 늘리고 나머지는 빠르게)
 */
export function drivePerson(ch, p, dt, near = null) {
  const B = bodyOf(ch), rig = ch.rig, c = ch.anim.cur; if (!c || !B.ok) return;
  const S = (ch._pp ??= { x: p.x, z: p.z, v: 0.001, look: 0.001, acc: 0.001, back: 3.001, reach: 0.9, go: 0.001, sh: 0.001, hx: 0.5, hz: 0.5 });
  S.acc += dt; { const dx = p.x - S.x, dz = p.z - S.z, d = Math.sqrt(dx * dx + dz * dz); S.x = p.x; S.z = p.z; if (dt > 0) S.v += ((d < 60 ? d / dt : 0) - S.v) * Math.min(1, dt * 28); }
  if (rig.poseN === B.poseN) return;
  const t = S.acc > 0.1 ? 0.1 : S.acc; S.acc = 0;
  const own = P_OWN[ch.asset.id]; S.go = c.name === 'walk' ? S.go + t : 0;
  const up = P_STAND[c.name], walk = c.name === 'walk', nat = 63.2 * ch.scale / 58 * (rig.restHipY / 1.05); let st = 1;
  if (walk) { const r = S.v / nat; st = r > 1 ? Math.min(1.42, Math.sqrt(r)) : 1; if (own !== undefined) { const w = S.go > 0.45 && Math.abs(ch.dx * S.hz - ch.dz * S.hx) < 0.01 ? 1 : 0; S.sh += (w - S.sh) * Math.min(1, t * (w > 0 ? 2 : 14)); S.hx = ch.dx; S.hz = ch.dz; if (st > 1.16) st += (1.16 - st) * S.sh; }   /* SERA-KIT K3: once she walks, short quick steps - a long stride opened the habit's hem into a wide stiff bell; the first step and a turn keep the long one (the foot would slide) */ ch.anim.speed = S.v > 12 ? clamp(r / st, 0.5, 2.2) : 1; } else if (c.name === 'idle') ch.anim.speed = 1;
  let look = 0; if (near && !(own !== undefined && own.still)) { const tx = near.x - p.x, tz = near.z - p.z, f = tx * ch.dx + tz * ch.dz, l = tz * ch.dx - tx * ch.dz, a = Math.atan2(l, f); if (f * f + l * l < 90000 && Math.abs(a) < 2) look = clamp(a * 57.3, -55, 55); }
  S.look += (look - S.look) * Math.min(1, t * 6); if (Math.abs(S.look) > 0.5) { PB.deg = S.look * 0.42; pitchBoneS(rig, 'neck', 1); PB.deg = S.look * 0.48; pitchBoneS(rig, 'head', 1); }
  const k = Math.min(1, t * 9); S.back += ((up ?? 0) + (own !== undefined && up !== undefined ? own.back : 0) - S.back) * k; S.reach += ((up === undefined ? 0 : walk ? 0.6 : 0.999) - S.reach) * k;
  if (Math.abs(S.back) > 0.05) { PB.deg = S.back * 0.6; pitchBoneS(rig, 'spine', 0); PB.deg = S.back * 0.4; pitchBoneS(rig, 'spine2', 0); PB.deg = -S.back * 0.9; pitchBoneS(rig, 'neck', 0); }
  const A = ASK, s = ch.scale / 58; A.lock = up === undefined ? 0 : 1; A.max = (walk ? (own !== undefined ? own.max : 26.5) : 34.5) * s; A.settle = up === undefined || walk ? 0 : 1; A.reach = S.reach; A.straight = walk ? 0.992 : 0.9975; A.narrow = 1; A.pitch = 0; A.yaw = 0; A.shiftZ = 0; A.shiftY = 0; A.swing = walk ? 1 : 0; A.lift = own === undefined ? 0.045 : walk ? (S.go < 0.4 ? own.up : 0.045) : 0.056; A.free = 14.5; A.drag = 0; A.even = up === undefined ? 0 : 11; A.stretch = st; A.gL = 0; A.gR = 0;
  bendFlush(rig); B.soft = 14.5; BP.x = p.x; BP.y = p.y; BP.z = p.z; BP.dt = t; bodyStep(ch);
}

/**
 * 놓기: ch.place(e.x, e.y, e.z) 와 같다 (옛 이름을 남겨 둔다). 박쥐의 숙임은 driveActor 가 골반 뼈에 넣으므로 장면은 그냥 ch.place 를 써도 된다.
 */
export function placeActor(ch, e) { return ch.place(e.x, e.y, e.z); }
