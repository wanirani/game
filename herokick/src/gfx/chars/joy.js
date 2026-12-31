// src/gfx/chars/joy.js — 축하 묶음('joy2')의 자료와 넣은 선수의 길: 달려 들어와 서서 제 축하를 한다 (그림 전용, 순수 함수). 담당 gfx-chars.
//# allFunctionsCalledOnLoad
// 클립은 달리던 자세에서 시작해 디디며 선다. 그동안 몸이 앞으로 가는 빠르기(go)는 클립을 만든 표와 같다 (tools/animlib/authored/_joy2.mjs → index.json 의 go).
// 골 장면은 그 길을 끝에서 거꾸로 펴 놓고(layWay) 틱마다 읽는다(onWay). 그래서 발이 땅에서 미끄러지지 않는다.
// 두 골 장면(stage/venuecam.js · gfx/goalview.js)과 상점의 미리 보기(gfx/lookroom.js)가 함께 쓴다.

import { BALANCE } from '../../data/index.js';

const MG = (BALANCE.match && BALANCE.match.goal) || {}, F = BALANCE.field, TICK = 1 / 60;
/** 화면이 넣은 선수에게 넘어가는 틱 · 거기서 축하가 시작할 때까지 달려 들어오는 틱 (animmap.js 의 CELEBRATE_WAIT = NET + IN) */
export const NET = MG.netCamTicks ?? 104, IN = 24;

// ── 클립의 표 ── go 축하를 시작한 뒤의 [초, m/s] · ph 첫 자세가 달리는 고리의 어디인가(0 … 1) · run 들어올 때의 고리 · kind 환호의 갈래 0 두 팔 · 1 손뼉 · 2 주먹 · −1 그 셋이 아니다
//    still 달려 들어오지 못한 골에서 건너뛰고 시작하는 때(초) · stand 그때 대신 하는 클립 · walk 계속 걸어가는 고리의 빠르기 m/s · far 옆에서 보이게 카메라를 비껴 지나가는 각(라디안) · past 카메라가 보는 자리를 이만큼(m) 지나서 선다 (들어올 때 화면 밖에서 시작하지 않게)
const G = [[0, 2.6], [0.2, 2.3], [0.35, 2.0], [0.5, 1.15], [0.65, 0.85], [0.8, 0.5], [0.95, 0.25], [1.1, 0]];
const HOP = [[0, 2.6], [0.2, 2.3], [0.35, 1.7], [0.5, 0.9], [0.62, 0.4], [0.75, 0]], FLIP = [[0, 2.6], [0.2, 2.3], [0.35, 1.7], [0.5, 0.7], [0.65, 0]];
const LEAP = [[0, 2.9], [0.86, 2.7], [1, 2], [1.2, 1.3], [1.42, 0.85], [1.6, 0.45], [1.8, 0]], SLIDE = [[0, 3.3], [0.2, 4], [0.3667, 4.2], [0.85, 2.1], [1.3333, 0]], SIT = [[0, 2.6], [0.2, 2.3], [0.35, 1.7], [0.5, 0.9], [0.65, 0.4], [0.8, 0]];
const SPRING = [[0, 3.1], [0.6, 3.1], [0.72, 2.6], [1, 2.7], [1.2, 2], [1.6, 1.4], [1.9, 0.6], [2.1, 0]], PLANE = [[0, 3.32], [1.5, 3.32], [1.85, 2.3], [2.1, 1.15], [2.3, 0.6], [2.6, 0]];
const j = (run, kind = -1, go = G, still = 0.86, o = {}) => Object.freeze({ go, ph: 0.76, run: 'joy_run_' + run, kind, still, stand: null, walk: 0, far: 0, past: 0, end: go[go.length - 1][0], ...o });
export const JOY = Object.freeze({
  // 달려와 서서 저마다 (일반 선수의 열하나)
  joy_pull: j('fist', 2), joy_ears: j('wide'), joy_sky: j('point', 0), joy_thump: j('fist', 2), joy_shrug: j('wide'), joy_leap: j('fist', 0, LEAP, 0, { ph: 0.96, stand: 'joy_jump' }), joy_jump: j('up', 0, HOP, 0.5), joy_open: j('wide', 0),
  joy_spring: j('wide', 0, SPRING, 0, { ph: 0, stand: 'joy_jump' }), joy_plane: j('wide', 0, PLANE, 0, { ph: 0, stand: 'joy_open' }), joy_dance: j('up', 0, [[0, 2.6], [0.2, 2.3], [0.35, 1.8], [0.5, 1], [0.65, 0.5], [0.85, 0]], 0.7),
  // 상점의 세리머니
  joy_fist: j('fist', 2), joy_hopin: j('up', 0, HOP, 0.34), joy_clap: j('up', 1), joy_punch: j('fist', 2, HOP, 0.42), joy_point: j('point', 0), joy_tea: j('wide'), joy_photo: j('wide'), joy_baby: j('wide'), joy_ring: j('point'),
  joy_phone: j('wide'), joy_fold: j('fist'), joy_wide: j('wide', 0), joy_flip: j('wide', -1, FLIP, 0.46), joy_spin: j('fist', 2, FLIP, 0.46), joy_slide: j('wide', -1, SLIDE, 0.3, { ph: 0, far: 0.62, past: 0.3 }), joy_zen: j('wide', -1, SIT, 0.6),
  joy_stroll: j('wide', -1, [[0, 0]], 0, { walk: 1.19, ph: 0, far: 0.92 }),
  // 영웅
  joy_rally: j('up', 2), joy_salute: j('wide'), joy_archer: j('point'), joy_flex: j('fist', 2), joy_roar: j('fist', 2), joy_bow: j('wide'), joy_wave: j('up', 0), joy_sword: j('point', 2), joy_pray: j('up'),
});
export const joyOf = (clip) => JOY[clip] || (clip && clip.endsWith('_l') && JOY[clip.slice(0, -2)]) || null;
/** 축하 한 줄. 상점(stylecele.js)과 선수(party.js)가 같은 모양을 쓴다: then 'hold' 끝 자세 그대로 | 'loop' 계속 돈다 | 이어서 돌릴 클립 · yaw 카메라에서 비껴 서는 각(도) · mates 곁의 동료가 함께 하는 클립 · alt 묶음이 아직 오지 않았을 때의 줄 */
export const joyRow = (clip, then = 'hold', o = {}) => Object.freeze({ clip, then, n: 1, fade: 0.14, yaw: 0, mates: null, alt: null, ...o });

/** 달리는 고리(joy_run_*) 한 바퀴의 길이 m · 왼발을 디디는 위상 (거울은 오른발의 것) */
export const RUN_M = 2.49, RUN_L = 0.64, RUN_L2 = 0.1333;
const WALK_M = 1.33, RUN_V = 3.5;
/** 선수마다 다리의 길이 (기준 몸 = 1). 골 장면이 보폭과 길을 여기에 맞춘다. chars.js 가 경기마다 적는다 */
export const LEG = new Float32Array(10).fill(1);

// ── 넣은 선수의 길 ──
const smooth = (k) => { const t = k < 0 ? 0 : k > 1 ? 1 : k; return t * t * (3 - 2 * t); };
const LAST = 220, HERE = 118;                    // 적어 두는 틱 · 걷는 세리머니가 정한 자리를 지나는 틱
/** 길 하나: 화면이 넘어간 뒤 k 틱의 자리 · 몸의 쪽 · 들어오는 고리의 위상. 처음에 한 번만 만들어 두고 골마다 다시 편다 */
export const newWay = () => ({ x: new Float32Array(LAST + 1), z: new Float32Array(LAST + 1), yaw: new Float32Array(LAST + 1), ph: new Float32Array(LAST + 1), clip: '', h: 1, still: false, swing: 0 });
function goAt(go, t) {
  if (t <= go[0][0]) return go[0][1];
  for (let i = 1; i < go.length; i++) if (t <= go[i][0]) { const a = go[i - 1], b = go[i]; return a[1] + ((b[1] - a[1]) * (t - a[0])) / (b[0] - a[0]); }
  return go[go.length - 1][1];
}
/** k 틱의 빠르기 m/s (기준 몸) */
const speedAt = (J, k) => (J.walk ? J.walk : k < IN ? J.go[0][1] + (RUN_V - J.go[0][1]) * smooth((IN - k) / 14) : goAt(J.go, (k - IN) * TICK));
const lastOf = (J) => (J.walk ? LAST : Math.min(LAST, IN + Math.ceil(J.end * 60)));
/** 위상: 들어오는 고리는 IN 틱에 클립의 첫 자세가 되게, 걷는 고리는 간 거리로 */
function phases(w, J, flip) {
  let d = 0;
  if (J.walk) for (let k = 0; k <= LAST; k++) w.ph[k] = ((k * J.walk * TICK) / WALK_M) % 1;
  else for (let k = IN; k >= 0; k--) { w.ph[k] = (((J.ph - (flip ? RUN_L2 : RUN_L) - d / RUN_M) % 1) + 2) % 1; d += speedAt(J, k - 0.5) * TICK; }
}
/** 끝에서 카메라를 비껴 보는 각 (라디안): 옆으로 지나가는 축하 · 서서 하는 축하 */
export const slant = (clip) => joyOf(clip).far || 0.26;
/** (x, z) 에 yaw 를 보고 서도록 거꾸로 편다. swing = 들어올 때 몸의 쪽이 끝에서 벗어난 각 (휘어 들어온다) */
export function layWay(w, clip, h, x, z, yaw, swing = 0) {
  const J = joyOf(clip), last = lastOf(J), mid = J.walk ? HERE : last, turn = J.walk ? 1 : IN + Math.min(40, Math.round(J.end * 40));
  w.clip = clip; w.h = h; w.still = false; w.swing = swing;
  x += Math.sin(yaw) * J.past * h; z += Math.cos(yaw) * J.past * h;
  const head = (k) => yaw + swing * (1 - smooth((k - 6) / (turn - 6)));
  w.x[mid] = x; w.z[mid] = z; w.yaw[mid] = head(mid);
  for (let k = mid; k > 0; k--) { const v = speedAt(J, k - 0.5) * h * TICK, a = head(k - 0.5); w.x[k - 1] = w.x[k] - Math.sin(a) * v; w.z[k - 1] = w.z[k] - Math.cos(a) * v; w.yaw[k - 1] = head(k - 1); }
  for (let k = mid; k < LAST; k++) { const v = k < last ? speedAt(J, k + 0.5) * h * TICK : 0, a = head(k + 0.5); w.x[k + 1] = w.x[k] + Math.sin(a) * v; w.z[k + 1] = w.z[k] + Math.cos(a) * v; w.yaw[k + 1] = head(k + 1); }
  phases(w, J, clip.endsWith('_l'));
}
/** 들어오는 도중(k0 틱)에 다른 축하를 골랐다: 지금 자리에서 앞으로 다시 편다. 서는 축하는 끝 자리까지 조금씩 맞추고, 미끄러지거나 걷는 것은 가던 데서 yaw 로 꺾는다 */
export function turnWay(w, clip, k0, x, z, yaw) {
  const J = joyOf(clip), last = lastOf(J), k1 = Math.max(0, Math.min(LAST, k0)), x0 = w.x[k1], z0 = w.z[k1], y0 = w.yaw[k1], home = !J.far, dy = Math.atan2(Math.sin(yaw - y0), Math.cos(yaw - y0));
  const run = joyOf(w.clip), gone = (k) => y0 + dy * smooth((k - k1) / 18);
  w.clip = clip;
  let px = x0, pz = z0;
  for (let k = k1; k < LAST; k++) { const v = k < last ? speedAt(J, k + 0.5) * w.h * TICK : 0, a = gone(k + 0.5); px += Math.sin(a) * v; pz += Math.cos(a) * v; w.x[k + 1] = px; w.z[k + 1] = pz; w.yaw[k + 1] = gone(k + 1); }
  if (home) { const ex = x - px, ez = z - pz; for (let k = k1; k < LAST; k++) { const u = smooth((k + 1 - k1) / Math.max(1, last - k1)); w.x[k + 1] += ex * u; w.z[k + 1] += ez * u; } }
  if (run && (run.walk || J.walk)) phases(w, J, clip.endsWith('_l'));
}
/** 화면이 옮겨 가는 골 (넘기는 그림이 없다): 넣은 선수는 제자리에서 시작한다. 미끄러지거나 걷는 것만 go 쪽으로 most m 까지 간다 */
export function stayWay(w, clip, h, x, z, yaw, go, most) {
  const J = joyOf(clip), moves = J.far;
  w.clip = clip; w.h = h; w.still = true; w.swing = 0;
  const from = (k) => (J.walk ? J.walk * smooth((k - IN) / 12) : goAt(J.go, (k - IN) * TICK + J.still));
  let all = 0, px = x, pz = z, f = 1;
  if (moves) { for (let k = IN; k < LAST; k++) all += from(k + 0.5) * h * TICK; if (!J.walk) f = Math.min(1, most / all); }
  let d = 0;
  for (let k = 0; k <= LAST; k++) {
    w.x[k] = px; w.z[k] = pz; w.yaw[k] = moves ? yaw + Math.atan2(Math.sin(go - yaw), Math.cos(go - yaw)) * smooth((k - IN + 14) / 20) : yaw;
    let v = moves && k >= IN ? from(k + 0.5) * h * TICK * f : 0;
    if (J.walk && d + v > most - 0.3) v = Math.max(0, (most - d) * (v / 0.3)) * 0.9;                         // 화면 끝 앞에서 천천히 선다
    d += v; px += Math.sin(go) * v; pz += Math.cos(go) * v;
    w.ph[k] = J.walk ? (d / (WALK_M * h)) % 1 : 0;
  }
}
/** 넣은 선수의 껍데기 q 에 k 틱의 자리를 적는다. (ox, oz) = 정한 자리에서 진짜 선수가 더 미끄러진 몫. 몸은 껍데기의 빠르기 없이 자리로만 간다 (다리는 클립이 움직인다) */
export function onWay(q, w, k, ox = 0, oz = 0, dt = 1) {
  const at = (a, t) => { const u = t < 0 ? 0 : t > LAST - 1 ? LAST - 1 : t, i = Math.floor(u); return a[i] + (a[i + 1] - a[i]) * (u - i); };
  q.x = at(w.x, k) + ox; q.z = at(w.z, k) + oz; q.yaw = at(w.yaw, k); q.px = at(w.x, k - dt) + ox; q.pz = at(w.z, k - dt) + oz; q.pyaw = at(w.yaw, k - dt);
  q.speed = q.vx = q.vz = q.moveX = q.moveZ = 0; q.stride = w.ph[k < 0 ? 0 : k > LAST ? LAST : Math.round(k)];
  q.cheer = w.still ? 'still' : 'in';
}
/** 그 길이 얼마나 나쁜가: 울타리 밖으로 나가거나 누군가(near(k) → 그때의 가장 가까운 사람까지의 거리 m)와 부딪친다. 작을수록 좋다 */
function costOf(w, near) {
  let out = 0, hit = 0;
  for (let k = 0; k <= IN + 70; k += 4) {
    out = Math.max(out, Math.abs(w.x[k]) - F.halfLength + 0.4, Math.abs(w.z[k]) - F.halfWidth + 0.3);
    const d = near ? near(k, w.x[k], w.z[k]) : 9;
    if (d < 0.8) hit = Math.max(hit, 0.8 - d);
  }
  return Math.max(0, out) * 6 + hit * 4;
}
/**
 * 들어오는 길을 고른다: 휘어 들어오는 각(swings)과 서는 쪽(yaws)을 차례로 펴 보고 막히지 않는 첫 길, 없으면 가장 덜 막히는 길.
 * 상점의 미끄러지기 · 걷기는 옆에서 보이게 카메라에서 크게 비껴 간다
 */
export function pickWay(w, clip, h, x, z, cam, side, near) {
  const J = joyOf(clip), far = J.far, yaws = far ? [far, -far, far - 0.3, 0.3 - far, far + 0.28, -0.28 - far] : [0.26, -0.26], swings = far ? [0] : [0.42, -0.42, 0.8, -0.8, 0.1, 1.2, -1.2];
  let best = Infinity, by = 0, bs = 0;
  for (const s of swings) for (const y of yaws) {
    if (!far && (s < 0) !== (y < 0) && Math.abs(s) > 0.2) continue;               // 옆으로 휘어 들어오며 카메라 쪽으로 몸을 연다
    layWay(w, clip, h, x, z, cam + y * side, s * side);
    const c = costOf(w, near);
    if (c < best - 0.02) { best = c; by = y; bs = s; }
    if (best < 0.02) return w;
  }
  layWay(w, clip, h, x, z, cam + by * side, bs * side);
  return w;
}

/** 화면이 넘어간 뒤 축하가 시작할 때까지 도는 클립: 저마다의 달리는 고리 (걷는 세리머니는 그 클립 그대로) */
export const runOf = (clip) => { const J = joyOf(clip); return !J ? null : J.walk ? clip : J.run + (clip.endsWith('_l') ? '_l' : ''); };
/** 이 줄(row)이 골 장면에서 쓰는 클립들 (경기 중에 미리 굽는다) */
export function rowClips(r, out = []) {
  const J = r && joyOf(r.clip);
  if (!r) return out;
  out.push(r.clip);
  if (J) { out.push(runOf(r.clip)); if (J.stand) out.push(J.stand); }
  if (r.then !== 'hold' && r.then !== 'loop') out.push(r.then);
  if (r.mates) out.push(r.mates);
  return out;
}
