// v2 play — 세계와 부딪치기 (시범판 B 의 world.js 에서 놀이 규칙이 쓰는 세 함수만 가져왔다; DOM 없음).
// 세계 W = { boxes:[{x0,x1,z0,z1,y0,y1,solid,walk}], sections:[{id,x0,x1,z0,z1}] }.
// 장면이 다른 충돌을 쓰면 W.groundAt · W.moveXZ · W.sectionAt 을 달아 주면 된다 (bindWorld 가 그것을 먼저 쓴다).
export const STEP_UP = 18;     // 걸어서 오르는 턱
export const STEP_DOWN = 20;   // 걸어서 내려가는 턱 (넘으면 떨어진다)
const C_EPS = 0.05;            // HOPFIX: a body deeper than this in a solid is INSIDE it (carryS below); up to this it leans on the face

export function groundAt(W, x, z, yMax = Infinity) {
  let g = -Infinity;
  const B = W.boxes;
  for (let i = 0; i < B.length; i++) {
    const b = B[i];
    if (x < b.x0 || x > b.x1 || z < b.z0 || z > b.z1 || !b.walk) continue;
    if (b.y1 <= yMax && b.y1 > g) g = b.y1;
  }
  return g;
}
/**
 * 인자 · 반환값으로 숫자를 넘기지 않는 판 (놀이 규칙이 틱마다 부르는 길): 엔진은 실수를 함수 인자 · 반환값으로 넘길 때마다 16 바이트짜리 상자를 만든다.
 * S(= Sim)의 칸으로 주고받으면 만들지 않는다.  groundAtS: S.qx, S.qz, S.qy(이 높이 이하) → S.g   ·   moveXZs: e 를 (S.qx, S.qz) 만큼 옮긴다
 */
export function groundAtS(W, S) {
  const x = S.qx, z = S.qz, yMax = S.qy, B = W.boxes; let g = -Infinity;
  for (let i = 0; i < B.length; i++) {
    const b = B[i];
    if (x < b.x0 || x > b.x1 || z < b.z0 || z > b.z1 || !b.walk) continue;
    if (b.y1 <= yMax && b.y1 > g) g = b.y1;
  }
  S.g = g;
}
const MV = { qx: 0.5, qz: 0.5 };
export function moveXZ(W, e, dx, dz) { MV.qx = dx; MV.qz = dz; moveXZs(W, e, MV); }
export function moveXZs(W, e, S) {
  // H2 (WHIP3, 2026-11-29): the sums that do not change inside a loop are taken once (z + r, z - r, nx + r, nx - r - the same doubles, so the same answers bit for bit)
  // and a box is first asked the question that sends most boxes away (is it beside the body at all?). In code the engine has not optimised yet every sum and every read
  // of a field that holds a fraction is a 16-byte number box: a pass over the 90 boxes of an area made some 400 of them a body, now about 150.
  const dx = S.qx, dz = S.qz, B = W.boxes, r = +e.r, y = +e.y, top = y + (e.h === undefined ? 80 : +e.h), feet = y + STEP_UP;
  if (dx !== 0) {
    const x0 = +e.x, z = +e.z, za = z + r, zb = z - r; let nx = x0 + dx, na = nx + r, nb = nx - r;
    for (let i = 0; i < B.length; i++) {
      const b = B[i];
      if (!b.solid || za <= b.z0 || zb >= b.z1 || b.y1 <= feet || b.y0 >= top) continue;
      if (na > b.x0 && nb < b.x1) {
        if (dx > 0 && x0 <= b.x0 - r + C_EPS) { const lim = b.x0 - r; if (lim < nx) { nx = lim; na = nx + r; nb = nx - r; } } else if (dx < 0 && x0 >= b.x1 + r - C_EPS) { const lim = b.x1 + r; if (lim > nx) { nx = lim; na = nx + r; nb = nx - r; } }
      }
    }
    e.x = nx;
  }
  if (dz !== 0) {
    const z0 = +e.z, x = +e.x, xa = x + r, xb = x - r; let nz = z0 + dz, na = nz + r, nb = nz - r;
    for (let i = 0; i < B.length; i++) {
      const b = B[i];
      if (!b.solid || xa <= b.x0 || xb >= b.x1 || b.y1 <= feet || b.y0 >= top) continue;
      if (na > b.z0 && nb < b.z1) {
        if (dz > 0 && z0 <= b.z0 - r + C_EPS) { const lim = b.z0 - r; if (lim < nz) { nz = lim; na = nz + r; nb = nz - r; } } else if (dz < 0 && z0 >= b.z1 + r - C_EPS) { const lim = b.z1 + r; if (lim > nz) { nz = lim; na = nz + r; nb = nz - r; } }
      }
    }
    e.z = nz;
  }
}
// ── HOPFIX (2026-11-29): A BODY NEVER RESTS INSIDE A SOLID  (docs/v2/PLAY_API.md 14) ──────────────────────────────────────────────
// moveXZs holds a body that comes at a solid from the side while its feet + the step are under the solid's top. A body that came down from a hop or
// off a ledge onto something LOWER than its feet were (or that a gate closed round) used to stand inside it until the player walked out.
// carryS takes such a body out: toward the nearest place where it fits, a few pixels a tick - a slide off the thing as off a rounded top.
//   inside       = its square (the square moveXZs moves, half-width e.r) is deeper than CARRY.eps in a solid it overlaps in height (the height test of
//                  moveXZs: top over feet + STEP_UP, underside under the head). A body leaning on a face is not inside.
//   where it fits = one of the four places straight out of everything it is in (-x, +x, -z, +z: its square just clear of those solids) where it is free
//                  of every solid at its height, where there is ground it can stand on - ground at its own level first; a drop only when S.cdrop is set and
//                  only down to S.cpit; never a place without ground (outside the walkable world) - and OPEN GROUND before a slot or a nook (opensS: can it
//                  walk on from there? - the strip between a market stall and the wall behind it is a nook the reach grid does not know); a pocket (shut
//                  in, no way to where the body came from: S.cax, S.caz - the hero's safe place, an enemy's home) and a slot it would be wedged in are
//                  no places at all. It never goes on through a second solid: every place it is carried to is one it could have walked to under the old
//                  rules (a body inside a solid walks out any free side) - nothing is added to the reach.
//   which place  = at its own level before a drop, then the nearest - a slot or a nook counts as CARRY.slot px further than open ground (a stair between its
//                  cheeks is a slot too, and the right place when it is close); a place lying the way the body moved this tick counts as
//                  nearer by CARRY.lead ticks of that move (he slides on the way he was going when both sides are as good).
//                  What the body moved AGAINST the way out this tick is taken back (the thing is solid: his own
//                  move adds sideways and outwards, not deeper), then it is carried S.cstep px (the Sim gives min(CARRY.v x dt, CARRY.max)).
// In: S.cmx, S.cmz (what the body moved this tick), S.cstep, S.cdrop, S.cpit, S.cax, S.caz.  Out: S.cx, S.cz (the carry of this tick, px; S.cg is used) and the return value
//   0 = it stands free (nothing was done) · 1 = carried · 2 = inside and no place found (the Sim's fallback: the hero's safe place, freeSpotS).
// Numbers go through fields of S (see groundAtS); nothing is allocated; no randomness.
export const CARRY = Object.freeze({ v: 360, max: 8, eps: 0.05, lead: 3, slot: 120, cell: 10, rim: 10, look: 400 });
const C_TINY = 1e-6, C_LEAD = 3, C_SLOT = 120, C_CELL = 10, C_RIM = 10, C_LOOK = 400;   // (slot 120: at 60 a hop over a market stall was carried into the strip behind it in 52 of 5,148 hops; a stair 8 px away must still win over open ground 160 px away)
const PQ = new Int8Array(2 * 441), PV = new Uint8Array(441), PG = new Float64Array(441);   // the pocket test's queue, marks and ground heights (a lattice of 21 x 21 cells; made once)
/** does body e fit at (S.qx, S.qz), at its own height: free of every solid it overlaps in height? */
export function fitsS(W, e, S) {
  const x = S.qx, z = S.qz, B = W.boxes, r = +e.r - C_TINY, y = +e.y, top = y + (e.h === undefined ? 80 : +e.h), feet = y + STEP_UP;
  for (let i = 0; i < B.length; i++) {
    const b = B[i];
    if (!b.solid || b.y1 <= feet || b.y0 >= top || x + r <= b.x0 || x - r >= b.x1 || z + r <= b.z0 || z - r >= b.z1) continue;
    return false;
  }
  return true;
}
/**
 * how open is the place (S.qx, S.qz)?  2 = open ground: straight walks from it (steps of CARRY.cell px where the body fits and the ground is at its level, S.cg; four
 * ways, CARRY.rim steps each) add up to half of all they could be · 1 = a slot or a nook with a way on: a flood of the lattice gets CARRY.rim cells away or to the
 * cell of (S.cax, S.caz) · 0 = a pocket (shut in: no place). S.qx, S.qz are kept.
 */
export function opensS(W, e, S) {
  const x = S.qx, z = S.qz, y0 = +e.y, g0 = S.cg, ai = Math.round((S.cax - x) / C_CELL), aj = Math.round((S.caz - z) / C_CELL);
  let sum = 0;
  for (let k = 0; k < 4; k++) {   // (a walk follows the ground: a step up to STEP_UP, down to STEP_DOWN at a time - stairs are a way)
    const dx = k === 0 ? C_CELL : k === 1 ? -C_CELL : 0, dz = k === 2 ? C_CELL : k === 3 ? -C_CELL : 0; let gy = g0;
    for (let n = 1; n <= C_RIM; n++) { S.qx = x + dx * n; S.qz = z + dz * n; S.qy = gy + STEP_UP; groundAtS(W, S); const gn = S.g; if (!(gn >= gy - STEP_DOWN)) break; e.y = gn; if (!fitsS(W, e, S)) break; gy = gn; sum++; }
  }
  e.y = y0; S.qx = x; S.qz = z;
  if (sum >= 2 * C_RIM) return 2;
  if (ai >= -1 && ai <= 1 && aj >= -1 && aj <= 1) return 1;
  PV.fill(0); PV[220] = 1; PG[220] = g0; PQ[0] = 0; PQ[1] = 0; let head = 0, tail = 1, open = 0;
  while (head < tail && open === 0) {
    const i = PQ[head * 2], j = PQ[head * 2 + 1], gy = PG[(j + C_RIM) * 21 + i + C_RIM]; head++;
    for (let k = 0; k < 4; k++) {
      const a = i + (k === 0 ? 1 : k === 1 ? -1 : 0), b = j + (k === 2 ? 1 : k === 3 ? -1 : 0), m = (b + C_RIM) * 21 + a + C_RIM;
      if (PV[m] === 1) continue;
      S.qx = x + a * C_CELL; S.qz = z + b * C_CELL; S.qy = gy + STEP_UP; groundAtS(W, S); const gn = S.g; if (!(gn >= gy - STEP_DOWN)) continue;
      e.y = gn; if (!fitsS(W, e, S)) continue;
      if (a === C_RIM || a === -C_RIM || b === C_RIM || b === -C_RIM || (a - ai >= -1 && a - ai <= 1 && b - aj >= -1 && b - aj <= 1)) { open = 1; break; }
      PV[m] = 1; PG[m] = gn; PQ[tail * 2] = a; PQ[tail * 2 + 1] = b; tail++;
    }
  }
  e.y = y0; S.qx = x; S.qz = z; return open;
}
/**
 * H2 (WHIP3, 2026-11-29): IS BODY e INSIDE A SOLID? - the first question of carryS, asked alone and cheaply: 1 = its square is deeper than CARRY.eps in a solid it
 * overlaps in height (carryS would act), 0 = it stands free (carryS would return 0). The Sim asks this once a tick for every body that walks; only for a body that IS
 * inside does it lay out the carry's numbers and call carryS. Before, every body paid for those numbers and for a pass that added and subtracted its radius at every
 * box, every tick - nothing in optimised code, but 7 KB of number boxes a body a tick in an area of 90 boxes while the engine has not optimised the rules (the first
 * seconds of a page, and after a full collection). The same doubles are compared as in carryS (x + r, x - r, z + r, z - r are taken once), so the answer is the same.
 */
export function insideS(W, e) {
  const B = W.boxes, r = +e.r, x = +e.x, z = +e.z, y = +e.y, top = y + (e.h === undefined ? 80 : +e.h), feet = y + STEP_UP, xa = x + r, xb = x - r, za = z + r, zb = z - r;
  for (let i = 0; i < B.length; i++) {
    const b = B[i];
    if (!b.solid || za <= b.z0 || zb >= b.z1 || xa <= b.x0 || xb >= b.x1 || b.y1 <= feet || b.y0 >= top) continue;
    let p = xa - b.x0; const q = b.x1 - x + r, s = za - b.z0, t = b.z1 - z + r;
    if (q < p) p = q; if (s < p) p = s; if (t < p) p = t;
    if (p > C_EPS) return 1;
  }
  return 0;
}
export function carryS(W, e, S) {
  const B = W.boxes, r = +e.r, x = +e.x, z = +e.z, y = +e.y, top = y + (e.h === undefined ? 80 : +e.h), feet = y + STEP_UP;
  let deep = 0, x0 = 1e30, x1 = -1e30, z0 = 1e30, z1 = -1e30;
  for (let i = 0; i < B.length; i++) {
    const b = B[i];
    if (!b.solid || b.y1 <= feet || b.y0 >= top || x + r <= b.x0 || x - r >= b.x1 || z + r <= b.z0 || z - r >= b.z1) continue;
    let p = x + r - b.x0; const q = b.x1 - x + r, s = z + r - b.z0, t = b.z1 - z + r;
    if (q < p) p = q; if (s < p) p = s; if (t < p) p = t;
    if (p <= C_TINY) continue;
    if (p > deep) deep = p;
    if (b.x0 < x0) x0 = b.x0; if (b.x1 > x1) x1 = b.x1; if (b.z0 < z0) z0 = b.z0; if (b.z1 > z1) z1 = b.z1;
  }
  S.cx = 0; S.cz = 0;
  if (deep <= C_EPS) return 0;
  S.qx = x; S.qz = z; S.qy = feet; groundAtS(W, S);
  const gRef = S.g > -1e9 ? S.g : y, mx = S.cmx, mz = S.cmz, drop = S.cdrop, pit = S.cpit;
  if (gRef < y) {   // in the air: the way out must be clear of what it will stand in once it is down, too (a thing beside the one it is in, lower than its feet are now)
    const f2 = gRef + STEP_UP;
    for (let i = 0; i < B.length; i++) {
      const b = B[i];
      if (!b.solid || b.y1 <= f2 || b.y0 >= top || x + r - C_TINY <= b.x0 || x - r + C_TINY >= b.x1 || z + r - C_TINY <= b.z0 || z - r + C_TINY >= b.z1) continue;
      if (b.x0 < x0) x0 = b.x0; if (b.x1 > x1) x1 = b.x1; if (b.z0 < z0) z0 = b.z0; if (b.z1 > z1) z1 = b.z1;
    }
  }
  let best = -1, bc = 1e30, bd = 0, bl = -1;
  for (let k = 0; k < 4; k++) {
    const tx = k === 0 ? x0 - r : k === 1 ? x1 + r : x, tz = k === 2 ? z0 - r : k === 3 ? z1 + r : z;
    const d = k === 0 ? x - tx : k === 1 ? tx - x : k === 2 ? z - tz : tz - z;
    if (d > C_LOOK) continue;
    S.qx = tx; S.qz = tz; if (!fitsS(W, e, S)) continue;
    S.qy = feet; groundAtS(W, S); const g = S.g;
    if (!(g > -1e9)) continue;
    const level = g >= gRef - STEP_DOWN;
    if (!level && (!drop || g < pit)) continue;
    e.y = g; S.cg = g; S.qx = tx; S.qz = tz; const op = fitsS(W, e, S) ? opensS(W, e, S) : 0; e.y = y;   // judged where it will STAND (a body in the air is over things that will shut it in once it is down): it must fit there too
    if (op === 0) continue;   // a pocket is no place
    const own = k === 0 ? -mx : k === 1 ? mx : k === 2 ? -mz : mz, c = (own > 0 ? d - own * C_LEAD : d) + (op === 1 ? C_SLOT : 0), rank = level ? 1 : 0;   // its own level before a drop; a slot counts as CARRY.slot px further than open ground
    if (rank > bl || (rank === bl && c < bc)) { best = k; bc = c; bd = d; bl = rank; }
  }
  if (best < 0) return 2;
  const own = best === 0 ? -mx : best === 1 ? mx : best === 2 ? -mz : mz, back = own < 0 ? -own : 0;
  let tot = back + S.cstep; if (tot > bd) tot = bd;
  const fwd = tot > back ? tot - back : 0;
  if (best === 0) { e.x = tot >= bd ? x0 - r : x - tot; S.cx = -fwd; } else if (best === 1) { e.x = tot >= bd ? x1 + r : x + tot; S.cx = fwd; }
  else if (best === 2) { e.z = tot >= bd ? z0 - r : z - tot; S.cz = -fwd; } else { e.z = tot >= bd ? z1 + r : z + tot; S.cz = fwd; }
  return 1;
}
/**
 * The fallback: the nearest place round body e (rings of 10 px out to CARRY.look, towards the camera first) where it fits, with ground at its level,
 * inside the box sec ({x0, x1, z0, z1} - its section; null = anywhere). -> true and S.qx, S.qz = the place | false
 */
export function freeSpotS(W, e, S, sec) {
  const x = +e.x, z = +e.z, y = +e.y, r = +e.r, feet = y + STEP_UP;
  S.qx = x; S.qz = z; S.qy = feet; groundAtS(W, S); const gRef = S.g > -1e9 ? S.g : y;
  for (let d = 10; d <= C_LOOK; d += 10) {
    const n = d < 12 ? 8 : Math.round(d * 0.7);
    for (let k = 0; k < n; k++) {
      const t = (k / n) * 6.283185307179586, px = x + Math.sin(t) * d, pz = z - Math.cos(t) * d;
      if (sec !== null && (px - r < sec.x0 || px + r > sec.x1 || pz - r < sec.z0 || pz + r > sec.z1)) continue;
      S.qx = px; S.qz = pz; if (!fitsS(W, e, S)) continue;
      S.qy = feet; groundAtS(W, S); const g = S.g; if (!(g >= gRef - STEP_DOWN)) continue;
      e.y = g; S.cg = g; S.qx = px; S.qz = pz; const op = fitsS(W, e, S) ? opensS(W, e, S) : 0; e.y = y; if (op === 0) continue;
      S.qx = px; S.qz = pz; return true;
    }
  }
  return false;
}
/**
 * H1 (WHIP3, 2026-12-22): THE WAY OUT PAST A SECOND SOLID - for the hero, when none of the four places straight out is one (a corner between two things: carryS gives 2).
 * The nearest place round body e (rings of 10 px out to CARRY.way) that he may be CARRIED to, a few pixels a tick, instead of being put back where he jumped from:
 *   it is free at his height now and at the height he will stand at · its ground is on the level of the ground under him (never higher than a step over it - this can never
 *   lift him; with S.cdrop a lower floor, not below S.cpit, when there is no level one) · he can walk on from there (opensS: open ground first, then a slot with a way on) ·
 *   and the straight line to it crosses no solid higher than a jump (C_WALL over the ground under him) that he is not inside already - a wall is never passed.
 * -> true and S.qx, S.qz = the place | false. sec: its section ({x0, x1, z0, z1}) or null.
 */
const C_WAY = 120, C_WALL = 131, C_SIN = new Float64Array(84), C_COS = new Float64Array(84); for (let k = 0; k < 84; k++) { C_SIN[k] = Math.sin((k / 84) * 6.283185307179586); C_COS[k] = Math.cos((k / 84) * 6.283185307179586); }
export function wayOutS(W, e, S, sec) {
  const x = +e.x, z = +e.z, y = +e.y, r = +e.r, feet = y + STEP_UP; let slot = 0, sx = 0, sz = 0;
  S.qx = x; S.qz = z; S.qy = feet; groundAtS(W, S); const gRef = S.g > -1e9 ? S.g : y, passes = S.cdrop ? 2 : 1;
  for (let pass = 0; pass < passes; pass++) {
    for (let d = 10; d <= C_WAY; d += 10) for (let k = 0; k < 84; k += d < 30 ? 6 : d < 60 ? 3 : 2) {
      const px = x + C_SIN[k] * d, pz = z - C_COS[k] * d;
      if (sec !== null && (px - r < sec.x0 || px + r > sec.x1 || pz - r < sec.z0 || pz + r > sec.z1)) continue;
      S.qx = px; S.qz = pz; if (!fitsS(W, e, S)) continue;
      S.qy = feet; groundAtS(W, S); const g = S.g; if (!(g <= gRef + STEP_UP) || (pass === 0 ? !(g >= gRef - STEP_DOWN) : !(g >= S.cpit && g < gRef - STEP_DOWN))) continue;
      e.y = g; S.cg = g; S.qx = px; S.qz = pz; const op = fitsS(W, e, S) ? opensS(W, e, S) : 0; e.y = y; if (op === 0 || (op === 1 && slot === 1)) continue;
      if (crossesS(W, e, px, pz, gRef + C_WALL)) continue;
      if (op === 2) { S.qx = px; S.qz = pz; return true; }
      slot = 1; sx = px; sz = pz;   // (the nearest slot is kept: it is taken when no open ground is within reach)
    }
    if (slot === 1) { S.qx = sx; S.qz = sz; return true; }
  }
  return false;
}
/** does the straight way of body e to (px, pz) cross a solid whose top is over wall, one it is not inside now? (samples every 6 px; for wayOutS only: it runs once, when the way out is looked for) */
function crossesS(W, e, px, pz, wall) {
  const B = W.boxes, r = +e.r - C_EPS, x = +e.x, z = +e.z, y = +e.y, top = y + (e.h === undefined ? 80 : +e.h), n = Math.ceil(Math.sqrt((px - x) * (px - x) + (pz - z) * (pz - z)) / 6);
  for (let i = 0; i < B.length; i++) {
    const b = B[i]; if (!b.solid || b.y1 <= wall || b.y0 >= top || (x + r > b.x0 && x - r < b.x1 && z + r > b.z0 && z - r < b.z1)) continue;
    for (let j = 1; j <= n; j++) { const qx = x + (px - x) * (j / n), qz = z + (pz - z) * (j / n); if (qx + r > b.x0 && qx - r < b.x1 && qz + r > b.z0 && qz - r < b.z1) return true; }
  }
  return false;
}
export function sectionAt(W, x, z) {
  const S = W.sections; if (!S) return null;
  for (const s of S) if (x >= s.x0 && x < s.x1 && z >= s.z0 && z < s.z1) return s;
  return null;
}
/** e(x, z 를 가진 것)가 서 있는 구역 (숫자 인자를 넘기지 않는 판) */
export function sectionOf(W, e) {
  const S = W.sections; if (!S) return null;
  const x = e.x, z = e.z;
  for (let i = 0; i < S.length; i++) { const s = S[i]; if (x >= s.x0 && x < s.x1 && z >= s.z0 && z < s.z1) return s; }
  return null;
}
/** 세계 하나에 묶은 세 함수. W 가 자기 함수를 갖고 있으면 그것을 쓴다 */
export function bindWorld(W) {
  return {
    ground: W.groundAt ? (x, z, yMax) => W.groundAt(x, z, yMax) : (x, z, yMax) => groundAt(W, x, z, yMax),
    move: W.moveXZ ? (e, dx, dz) => W.moveXZ(e, dx, dz) : (e, dx, dz) => moveXZ(W, e, dx, dz),
    section: W.sectionAt ? (x, z) => W.sectionAt(x, z) : (x, z) => sectionAt(W, x, z),
  };
}
/** 검사 · 보기용 평평한 마당 (가운데 0,0 · 반폭 hw · 반깊이 hd). 둘레는 벽 */
export function flatArena(hw = 520, hd = 360, spawns = []) {
  const W = {
    start: { x: 0, z: 0, y: 0 }, sections: [{ id: 'arena', x0: -hw, x1: hw, z0: -hd, z1: hd }], spawns: [],
    boxes: [
      { x0: -hw, x1: hw, z0: -hd, z1: hd, y0: -40, y1: 0, solid: false, walk: true },
      { x0: -hw - 40, x1: -hw, z0: -hd - 40, z1: hd + 40, y0: -40, y1: 300, solid: true, walk: false },
      { x0: hw, x1: hw + 40, z0: -hd - 40, z1: hd + 40, y0: -40, y1: 300, solid: true, walk: false },
      { x0: -hw, x1: hw, z0: -hd - 40, z1: -hd, y0: -40, y1: 300, solid: true, walk: false },
      { x0: -hw, x1: hw, z0: hd, z1: hd + 40, y0: -40, y1: 300, solid: true, walk: false },
    ],
  };
  for (const s of spawns) W.spawns.push({ y: 0, ...s });
  return W;
}
