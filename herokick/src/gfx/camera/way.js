// src/gfx/camera/way.js — 필살 슛을 처음부터 끝까지 찍는 카메라 하나 (PLAY3 2.7). 담당 gfx-camera.
//# allFunctionsCalledOnLoad
//
// 차는 곳 → 공과 함께 → 골키퍼 앞 → 결과. 한 번도 끊지 않고 좌우도 바꾸지 않는다: 눈이 공만 따라가면 되게.
//   makeWay(match, by, ex, ez, { advance, big })  장면을 만든다. (ex, ez) = 노리는 곳, advance = 차기 전에 나아가는 거리(m), big = 거대한 공
//   rePick(s, match, path)                        발사 때 진짜 길 path(u, out) 로 끝쪽 자리를 한 번만 다시 고른다
//   glide(s, p, b, dt)                           섞기까지 끝난 자세를 공에 맞춰 돌린다
//   stepWay(s, b, dt)                             프레임마다. b = 그려질 공의 자리, dt = 실제 초 → s.pos · s.look · s.fov
// 단계는 s.age(발사) · s.meet(만남) · s.res(결과)를 0 으로 놓으면 시작한다 (camera/director.js). 자리는 다른 선수가 가장 덜 가리는 곳을 고른다.

import * as THREE from '../three.js';
import { BALANCE } from '../../data/index.js';

const F = BALANCE.field;
/** 거리 · 높이 m, 화각 도, 틱 = 실제 틱. back · sides = 차는 모습은 옆에서 (등 뒤에서 보면 공이 몸에 가려 언제 찼는지 모른다), aim = 차기 전에 보는 점 (골문까지의 몫: 차는 선수가 화면의 왼쪽 · 오른쪽 4분의 1 안쪽에 서고 스틱과 단추 뒤로 들어가지 않게), back → endBack = 비행 동안 공 뒤의 거리, meetBack = 만남, sides · ends = 옆으로 비킨 거리의 후보 (+ 는 경기 카메라가 서 있는 쪽).
 *  far = 경기장 건너편에서 찍을 때의 값: 거기서 보면 골문이 왼쪽 · 오른쪽을 바꾼다. 비행의 절반 넘게 공이 가릴 때만 건너간다. cross = 비행 중에 반대쪽으로 넘어가는 값. spread = 굽이치는 공을 따라 돌다 기둥을 놓칠 때 여는 화각,
 *  lean = 준비 동작에서 미리 골문 쪽으로 도는 몫: 차는 순간에 그림이 튀지 않고도 골문이 곧 다 들어온다 */
export const WAY = Object.freeze({
  back: 2.4, endBack: 7.0, meetBack: 5.6, sides: [5.4, 4.6, 3.6, -5.4, -4.2], aim: 0.09, aimMax: 0.9, heights: [2.3, 3.4], ends: [1.7, 3.2, 4.4, -1.7, -3.2, -4.4], far: 7, cross: 6, fov: 42, fovMax: 66, spread: 8, lean: 0.25,
  big: { near: 6.2, wide: 18, back: 9.5, endBack: 10, meetBack: 2.2, heights: [3.8, 4.8], ends: [6.0, 7.2, 4.8, -6.0, -7.2], meetSide: 9.4 },      // 집채만 한 공: 만남은 옆에서 (공 · 골키퍼가 나란히 서게). 뒤에서 보면 공이 골키퍼를 통째로 덮는다
  up: [2.4, 0.9],                        // 높이 뜬 공(드롭은 12 m 까지 오른다): 공이 오른 만큼 물러나고 올라선다. [.9, .35] 이던 때는 고개만 들어 화면이 1초 가까이 하늘뿐이었다
  settle: 20, join: 16, joinFar: 40,     // 컷인 뒤 · 준비 동작에서 이 자리로 옮겨 오는 틱. joinFar = 소환물을 찍던 먼 자리에서 발사와 함께 올 때 (16 이면 한 틱에 1.1 m 를 날아 눈이 놓친다)
  keep: 8, follow: 34, meetIn: 26,       // 발사 뒤 이만큼 머물렀다가 follow 에 걸쳐 공을 따라나선다 · 만남에 다가서는 틱
  glide: 0.019,                          // 비행 동안 공이 화면에서 한 틱에 움직이는 몫의 한도 (화각에 견준 각. 1000x609 에서 13 px 쯤 = 눈이 따라가는 빠르기). 넘치는 만큼은 카메라가 공과 함께 돈다
  resMin: 5.6, resMax: 13,               // 결과: 공과 막은 선수가 함께 들어오게 물러나는 거리
  after: 74, lost: 60, returnSec: 0.6,   // 결과를 보여 준 뒤 · 공이 그냥 사라진 뒤 경기 카메라로 돌아가는 때와 걸리는 초
});

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (k) => { const t = clamp(k, 0, 1); return t * t * (3 - 2 * t); };
const ease = (ticks, tau) => 1 - Math.exp(-ticks / tau);
const inX = (x) => clamp(x, -F.halfLength + 0.3, F.halfLength - 0.3);
const inZ = (z) => clamp(z, -F.halfWidth - 2.5, F.halfWidth + 2.5);
const DEG = Math.PI / 180;
const BIG_R = 1.1;                      // 거대한 공의 반지름 (m)
const _t = { x: 0, y: 0, z: 0 };

export function makeWay(match, by, ex, ez, { advance = 0, big = false } = {}) {
  const p = match.players[by];
  const gx = ex, gz = clamp(ez, -F.goal.halfWidth, F.goal.halfWidth), gs = Math.sign(gx) || 1;
  let dx = gx - p.x, dz = gz - p.z, l = Math.hypot(dx, dz) || 1;
  const sx = p.x + (dx / l) * advance, sz = p.z + (dz / l) * advance;
  dx = gx - sx; dz = gz - sz; l = Math.max(1.5, Math.hypot(dx, dz));
  let fx = dx / l, fz = dz / l;
  if (fx * gs < 0.5) { fx = gs * 0.5; fz = (Math.sign(fz) || 1) * Math.sqrt(0.75); }      // 골라인 가까이서 옆으로 차도 골문 쪽을 앞에 둔다
  let lx = fz, lz = -fx;
  if (lz < 0) { lx = -lx; lz = -lz; }                                                      // 옆자리의 + 쪽은 늘 경기 카메라의 쪽(+z): 왼쪽으로 차던 팀은 이 그림에서도 왼쪽으로 찬다
  const G = big ? WAY.big : WAY;
  const s = {
    way: true, by, team: p.team, aspect: 16 / 9, pos: new THREE.Vector3(), look: new THREE.Vector3(), fov: WAY.fov, fovW: WAY.fov, lift: 0,
    sx, sz, ex: gx, ez: gz, fx, fz, lx, lz, D: l, near: G.near || G.back, back: G.back, endBack: G.endBack, meetBack: G.meetBack, heights: G.heights, ends: G.ends || WAY.ends, meetSide: G.meetSide || 0,
    side: WAY.sides[0], h: G.heights[0], end: NaN, h2: NaN,
    age: -1, meet: -1, res: -1, ox: NaN, oy: NaN, open: 0, pre: 0, run: false, gone: 0, shown: false, up: 0, toBall: 0, hold: new THREE.Vector3(), dirX: 0, dirZ: 0, gk: null,
  };
  pick(s, match, WAY.sides, false, null);
  pick(s, match, s.ends, true, null);
  return s;
}

export function rePick(s, match, path) { pick(s, match, s.ends, true, path); }

/** 결과가 났다: 보는 방향은 그대로 두고 물러나기 시작한다. gk = 공을 막은 선수(없으면 null) */
export function resultWay(s, gk) {
  if (s.res >= 0) return;
  s.res = 0; s.gk = gk; s.hold.copy(s.look);
  const dx = s.look.x - s.pos.x, dz = s.look.z - s.pos.z, h = Math.hypot(dx, dz) || 1;
  s.dirX = dx / h; s.dirZ = dz / h;
}

/** 옆자리와 높이를 고른다. end = 비행 뒤 절반의 자리(골키퍼까지 본다) */
function pick(s, match, sides, end, path) {
  const big = s.near !== s.back;
  let best = Infinity, bs = sides[0], bh = s.heights[0];
  const side0 = s.side, h0 = s.h, n = 12, dist = s.D - 1;
  const gk = match.players[(1 - s.team) * 5], me = match.players[s.by];
  for (let hi = 0; hi < s.heights.length; hi++) for (let si = 0; si < sides.length; si++) {
    let c;
    if (end) { s.end = sides[si]; s.h2 = s.heights[hi]; c = Math.abs(s.end - clamp(side0, -2.6, 2.6)) * 0.16 + Math.abs(s.h2 - h0) * 0.3 + (s.end * side0 < 0 ? WAY.cross : 0); }
    else { s.side = sides[si]; s.h = s.heights[hi]; c = si * 0.12 + hi * 0.35 + (s.side < 0 ? WAY.far : 0); }
    for (let i = 0; i <= n; i++) {
      const u = end ? 0.5 + (0.5 * i) / n : i / n;
      let x = s.sx + s.fx * dist * u, z = s.sz + s.fz * dist * u, y = 1.1;
      if (path) { path(u, _t); x = _t.x; y = _t.y; z = _t.z; }
      pose(s, x, y, z, end ? 1 : 0, 0);
      c += hidden(s, match, x, y, z, i === 0 ? s.by : -1);
      if (!end && i < 2 && me) c += hidden(s, match, me.x, 1.1, me.z, s.by) * 2;
      if (end && i > n - 4 && gk) {
        c += hidden(s, match, gk.x, 1.2, gk.z, gk.id);
        if (big) c += eclipse(s, x, z, gk) * 2;                                            // 집채만 한 공이 골키퍼를 덮지 않게
      }
    }
    if (Math.abs(s.pos.z) > F.halfWidth + 1.5) c += 3;
    if (c < best - 1e-6) { best = c; bs = sides[si]; bh = s.heights[hi]; }
  }
  if (end) { s.end = bs; s.h2 = bh; s.side = side0; s.h = h0; } else { s.side = bs; s.h = bh; }
}

/** 거대한 공이 골키퍼를 가리는 몫 (0…1): 카메라에서 본 두 방향의 각을 공과 몸의 너비에 견준다 */
function eclipse(s, x, z, gk) {
  const ax = x - s.pos.x, az = z - s.pos.z, bx = gk.x - s.pos.x, bz = gk.z - s.pos.z, a = Math.hypot(ax, az) || 1, b = Math.hypot(bx, bz) || 1;
  const off = Math.abs(Math.atan2(ax * bz - az * bx, ax * bx + az * bz)), wide = Math.atan2(BIG_R, a) + Math.atan2(0.35, b);
  return clamp(1 - off / wide, 0, 1);
}

/** 카메라와 점 (x, h, z) 사이를 다른 선수가 막는가 (1), 카메라 코앞에 서 있는가 (0.5) */
function hidden(s, match, x, h, z, own) {
  const c = s.pos, dx = x - c.x, dz = z - c.z, L2 = dx * dx + dz * dz || 1, L = Math.sqrt(L2);
  let n = 0;
  for (const p of match.players) {
    if (p.id === own || p.state === 'out') continue;
    const t = ((p.x - c.x) * dx + (p.z - c.z) * dz) / L2;
    if (t < 0.02 || t > 1 - 0.2 / L) continue;
    if (Math.abs((p.x - c.x) * dz - (p.z - c.z) * dx) / L > 0.5) continue;
    if (c.y + (h - c.y) * t < (p.y || 0) + 1.8) return 1;
    if (t * L < 1.2) n = 0.5;
  }
  return n;
}

/** 자세: 공이 (bx, by, bz). gate = 떠난 뒤 따라가기 시작하는 몫, meet = 만남으로 다가선 몫 (0…1) */
function pose(s, bx, by, bz, gate, meet) {
  const along = (bx - s.sx) * s.fx + (bz - s.sz) * s.fz;
  const k = Math.max(smooth(along / Math.max(2, s.D - 1)) * gate, meet);
  const from = s.near === s.back ? s.back : lerp(s.near, s.back, smooth(s.age / WAY.big.wide));      // 거대한 공: 차는 모습은 가까이, 공이 부푸는 만큼 물러난다
  const back = lerp(lerp(from, s.endBack, k), s.meetBack, meet) + s.up * WAY.up[0];
  const sd0 = lerp(s.side, Number.isFinite(s.end) ? s.end : s.side * 0.7, k), sd = s.meetSide ? lerp(sd0, s.meetSide * (sd0 < 0 ? -1 : 1), meet) : sd0;
  s.pos.x = inX(lerp(s.sx, s.ex, k) - s.fx * back + s.lx * sd);
  s.pos.z = inZ(lerp(s.sz, s.ez, k) - s.fz * back + s.lz * sd);
  s.pos.y = lerp(s.h, Number.isFinite(s.h2) ? s.h2 : s.h, k) - 0.5 * meet + s.up * WAY.up[1];
  const w = lerp(0.35, 0.25, k), e = s.toBall;                                            // 떠나기 전에는 갈 길 쪽, 떠난 뒤에는 공과 골문 사이
  const aim = Math.min(WAY.aim, WAY.aimMax / s.D);                                        // 멀리서 차도 차는 선수가 단추 뒤로 밀려나지 않게
  s.look.x = lerp(lerp(s.sx, s.ex, aim), lerp(bx, s.ex, w), e);
  s.look.z = lerp(lerp(s.sz, s.ez, aim), lerp(bz, s.ez, w), e);
  s.look.y = lerp(1.0, clamp(lerp(by, 1.1, 0.4), 0.7, 6), e);
  // 높이 뜬 공: 공이 화면 위로 나가지 않게 화각을 넓히고 보는 점을 올린다
  const gd = Math.hypot(s.look.x - s.pos.x, s.look.z - s.pos.z), bd = Math.max(1, Math.hypot(bx - s.pos.x, bz - s.pos.z));
  const elB = Math.atan2(by - s.pos.y, bd), elG = Math.atan2(0.2 - s.pos.y, Math.hypot(s.ex - s.pos.x, s.ez - s.pos.z));
  s.fovW = clamp((elB - elG) / DEG / 0.74, WAY.fov, WAY.fovMax);
  if (e > 0.01) keepGoal(s, bx, bz, (1 - (1 - e) * (1 - e)) * (1 - 0.85 * meet));      // 만남의 주인공은 공과 골키퍼: 골문 구석에서 만나면 먼 기둥을 놓아주고 둘을 화면 안쪽에 둔다
  if (s.up > 0.05) { const ly = s.pos.y + Math.tan(elB - s.fovW * DEG * 0.32) * gd; if (ly > s.look.y) s.look.y = ly; }
  if (e > 0.01 && meet < 1) keepFoot(s, bx, by, bz, e * (1 - meet));
}

/** 위아래로도: 가까운 기둥의 발치가 화면 아래로 빠지지 않게 고개를 숙이고, 그러면 공이 위로 나갈 때는 화각을 넓힌다. 그래도 모자라면 공이 먼저다. w = 얼마나 */
function keepFoot(s, bx, by, bz, w) {
  const dx = s.look.x - s.pos.x, dz = s.look.z - s.pos.z, h = Math.hypot(dx, dz) || 1, fx = dx / h, fz = dz / h, X = (s.ex - s.pos.x) * fx, hw = F.goal.halfWidth + 0.1;
  const near = Math.max(1.5, X + Math.min((hw - s.pos.z) * fz, (-hw - s.pos.z) * fz)), foot = Math.atan2(-s.pos.y, near);
  const ball = Math.atan2(by + 0.3 - s.pos.y, Math.max(1, (bx - s.pos.x) * fx + (bz - s.pos.z) * fz)), need = Math.min(WAY.fovMax, (ball - foot) / DEG / 0.94);
  if (need > s.fovW) s.fovW = lerp(s.fovW, need, w);
  const half = s.fovW * DEG * 0.47, now = Math.atan2(s.look.y - s.pos.y, h), want = Math.max(Math.min(now, foot + half), Math.min(now, ball - half));
  s.look.y = s.pos.y + Math.tan(now + (want - now) * w) * h;
}

/** 골문의 두 기둥과 공이 함께 들어오게 보는 쪽을 조금 돌리고, 그래도 모자라면 화각을 넓힌다. w = 얼마나 (발사 때 0 → 1) */
function keepGoal(s, bx, bz, w) {
  const dx = s.look.x - s.pos.x, dz = s.look.z - s.pos.z, h = Math.hypot(dx, dz) || 1, fx = dx / h, fz = dz / h;
  const at = (x, z) => { const X = x - s.pos.x, Z = z - s.pos.z; return Math.atan2(Z * fx - X * fz, Math.max(0.5, X * fx + Z * fz)); };
  const a = at(s.ex, F.goal.halfWidth + 0.1), b = at(s.ex, -F.goal.halfWidth - 0.1), c = at(bx, bz) * 0.94;
  const lo = Math.min(a, b, c), hi = Math.max(a, b, c), tan = (fov) => Math.tan((fov * DEG) / 2) * s.aspect;
  const need = Math.min(WAY.fovMax, (2 * Math.atan(Math.tan(Math.min(1.2, (hi - lo) / 2)) / (0.94 * s.aspect))) / DEG);
  if (need > s.fovW) s.fovW = lerp(s.fovW, need, w);
  const half = Math.atan(tan(s.fovW) * 0.94), d = (hi - lo > 2 * half ? (hi + lo) / 2 : clamp(0, hi - half, lo + half)) * w;
  const sn = Math.sin(d), cs = Math.cos(d);
  s.look.x = s.pos.x + (fx * cs - fz * sn) * h; s.look.z = s.pos.z + (fz * cs + fx * sn) * h;
}

export function stepWay(s, b, dt) {
  const T = dt * 60;
  if (s.age >= 0) s.age += T;
  if (s.meet >= 0) s.meet += T;
  s.toBall += ((s.age >= 0 ? 1 : s.pre > 8 ? WAY.lean : 0) - s.toBall) * ease(T, s.age >= 0 ? 4 : 10);
  if (s.age < 0 && s.run) s.pre += T;
  if (s.res >= 0) { s.res += T; stepResult(s, b, T); return; }
  s.up += (clamp((s.meet >= 0 ? 0 : b.y) - 2, 0, 5) * 0.8 - s.up) * ease(T, 7);
  pose(s, b.x, b.y, b.z, s.age < 0 ? 0 : smooth((s.age - WAY.keep) / WAY.follow), s.meet < 0 ? 0 : smooth(s.meet / WAY.meetIn));
  if (s.meet < 0 && s.open > s.fovW) s.fovW = s.open;
  s.fov += (s.fovW - s.fov) * ease(T, s.fovW > s.fov ? 3 : 8);      // 넓히기는 빨리: 솟는 공을 올려다보느라 골문의 발치를 잃지 않게
}

/**
 * 그려질 자세 p { pos, look, fov } 를 마지막으로 손본다 (camera.js 가 샷 섞기 뒤에 부른다): 공이 화면에서 눈보다 빨리 움직이지 않고, 화면 밖으로 나가지 않는다.
 * 휘는 · 솟는 · 꺾는 공도, 먼 샷에서 옮겨 오는 동안에도, 튕겨 나간 결과에서도 카메라가 공과 함께 돌아 본다
 */
export function glide(s, p, b, dt) {
  if (s.res > WAY.after) return;
  const dx = p.look.x - p.pos.x, dy = p.look.y - p.pos.y, dz = p.look.z - p.pos.z, h = Math.hypot(dx, dz) || 1, r = Math.hypot(h, dy);
  const bx = b.x - p.pos.x, bz = b.z - p.pos.z, yb = Math.atan2(bz, bx), pb = Math.atan2(b.y - p.pos.y, Math.hypot(bx, bz) || 1);
  let ox = yb - Math.atan2(dz, dx), oy = pb - Math.atan2(dy, h);
  ox = Math.atan2(Math.sin(ox), Math.cos(ox));
  if (s.age < 0) { s.ox = ox; s.oy = oy; return; }                 // 준비 동작: 공이 지금 화면의 어디에 있는지만 적어 둔다. 차는 순간에 그림이 튀지 않게
  if (Number.isFinite(s.ox)) {
    const lim = WAY.glide * p.fov * DEG * dt * 60, mx = ox - s.ox, my = oy - s.oy, d = Math.hypot(mx, my);
    if (d > lim) { ox = s.ox + (mx / d) * lim; oy = s.oy + (my / d) * lim; }
  }
  const half = p.fov * DEG * 0.5, wide = Math.atan(Math.tan(half) * s.aspect);
  s.ox = ox = clamp(ox, -wide * 0.8, wide * 0.8); s.oy = oy = clamp(oy, -half * 0.76, half * 0.88);
  const yaw = yb - ox, pitch = pb - oy, c = Math.cos(pitch) * r;
  p.look.set(p.pos.x + Math.cos(yaw) * c, p.pos.y + Math.sin(pitch) * r, p.pos.z + Math.sin(yaw) * c);
  // 굽이치는 공을 따라 돌다가 기둥을 놓치면 화각을 그만큼 (spread 도까지) 연다
  let out = 0;
  if (s.toBall > 0.9 && s.meet < 0 && s.res < 0) for (let i = -1; i < 2; i += 2) { const a = Math.atan2(i * (F.goal.halfWidth + 0.1) - p.pos.z, s.ex - p.pos.x) - yaw; out = Math.max(out, Math.abs(Math.atan2(Math.sin(a), Math.cos(a)))); }
  const need = out > 0 && out < 1.2 ? (2 * Math.atan(Math.tan(out) / (0.97 * s.aspect))) / DEG : 0;
  s.open = Math.max(Math.min(need, WAY.fov + WAY.spread), s.open);      // 한 번 열면 만날 때까지 그대로: 좁혔다 넓혔다 하지 않는다
}

function stepResult(s, b, T) {
  const g = s.gk || s.hold, e = ease(T, 12), ux = s.dirX, uz = s.dirZ;
  const across = Math.abs((b.x - g.x) * uz - (b.z - g.z) * ux), deep = Math.max(0, -((b.x - g.x) * ux + (b.z - g.z) * uz)), up = Math.max(0, b.y - 1.5);
  const dist = clamp(Math.max(across * 1.05 + 3, deep * 0.55 + 4.2, up * 1.4 + 5), WAY.resMin, WAY.resMax);
  s.look.x += (lerp(g.x, b.x, 0.45) - s.look.x) * e;
  s.look.y += (clamp(lerp(1.1, b.y, 0.35), 0.8, 3) - s.look.y) * e;
  s.look.z += (lerp(g.z, b.z, 0.45) - s.look.z) * e;
  s.pos.x += (inX(s.look.x - ux * dist) - s.pos.x) * e;
  s.pos.y += (1.7 + dist * 0.1 - s.pos.y) * e;
  s.pos.z += (inZ(s.look.z - uz * dist) - s.pos.z) * e;
}
