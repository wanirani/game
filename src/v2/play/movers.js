// v2 play - THINGS THAT MOVE (PIECE 4; docs/v2/PLAY_API.md 21, sheet docs/v2/PIECE4.md 2.2, 10.3): leans, plates, the still fire, white heat; the falling grates, the breathing fire, the smith at the count's chain (FIRE-RULES).
// Rules only. The lists come from the area (AREA_FORMAT 18): W.leans, W.plates, W.grates, W.flames, W.stillFires and W.heats, read once at `new Sim`. Without any of them sim.mv is null and nothing here ever runs.
//   sim.mv = { leans, plates, grates, flames, still, heat, smith }   the area's rows plus: k 0..1 (how far it has moved, held, burnt down, how white it is) · on (its condition; a row with `when` is off until sim.setWhen(id, true)) ·
//     done (its flag stood when the area was built, or it has happened since) · state: leans 'rest' | 'push' | 'slide' | 'home' · still 'still' | 'thaw' | 'out' · plates 'idle' | 'half' | 'open' · heat 'cold' | 'white' | 'wait' | 'done'
//     leans: p 0..1 = how long he has leaned · plates: lit[i] for ids[i] · heat: n = blows that counted, t = s in its turn of HEAT.turn
//     grates: k 0 = up .. 1 = down, state 'up' | 'warn' | 'down' | 'still' (its condition is gone: it hangs open), wk 0..1 = how far the warning has run. (x, z) = its middle, w wide, d deep, gy = its floor
//     flames: k 0..1 = how high the fire stands, state 'off' | 'warn' | 'on' | 'out' (for good), wk as above, split = null or { x, z, w, l } = the shield that parts it and the free box round it (w across, l along the way)
//     smith: null or { id, x, z, n = strokes so far, wait = somebody stands too near, k 0..1 = the hammer goes up, state 'off' | 'work' | 'wait' | 'done', t = s since his last stroke, clear = s the room has been empty }
//   Events, one plain object each: stroke { id, n } · gustHeld { id, n } · flameOut { id } · lean { id } · plates { id } · plateShut { id } · thaw { id } · heat { id, n } · heatDull { id }
import { attackRow } from './bosskit.js';
import { atkOf } from './difficulty.js';
import { gustPassed } from './bran.js';
export const MOVE = Object.freeze({ slide: 0.9, touch: 13, lone: 3, hold: 1, thaw: 1.4 });
/** the grates: how fast one runs down and up (s) · where it is a wall, where it strikes (k) · from grate to grate the round begins so much later */
export const GRATE = Object.freeze({ fall: 0.16, rise: 0.45, wall: 0.5, hit: 0.42, lag: 0.3, d: 24, off: 14 });
/** the breathing fire: s until it stands, until it is gone · high enough to burn (k) · how high (px) · how far off a shield still parts it (px) · THE LEE: so wide (across the corridor) and so long is free of it round Bran's planted shield. The sheet
 *  says 110; a man who passes Bran's body walks 46 px beside his middle and is 28 wide himself, so 110 would burn his sleeve: 160 · the played Bran: s in the gust until it counts · s between two rays in the last fire */
export const FIRE = Object.freeze({ up: 0.14, down: 0.3, burn: 0.55, h: 170, part: 40, lee: Object.freeze([160, 200]), own: 70, count: 0.2, ray: 1 });
/** the smith who cuts the count's chain, by the name of the group that comes for him: where he stands (the guest of that name says it better) · his strokes · s of an empty room before one · s after which he strikes although they are there (never the last
 *  one: that falls in an empty room) · the hammer goes up · who is so near stops him · s he stands there after a blow */
export const STROKES = Object.freeze({ chain_waves: Object.freeze({ id: 'chain', guest: 'smith', x: 1500, z: 2160, times: 3, clear: 1, late: 22, lift: 0.7, near: 120, flinch: 0.8 }) });
export const HEAT = Object.freeze({ turn: 3.2, white: 1.4, clear: 300, rise: 0.25, times: 3 });

const LISTS = [['leans', 'leans'], ['plates', 'plates'], ['grates', 'grates'], ['flames', 'flames'], ['stillFires', 'still'], ['heats', 'heat']];
const mine = (b, id) => b.part === id || (b.part && b.part.part === id);
function newBox(B, id, solid) { const o = {}; if (B[0]) for (const k in B[0]) o[k] = undefined; o.x0 = o.x1 = o.z0 = o.z1 = o.y0 = o.y1 = 0; o.solid = solid; o.walk = false; o.part = undefined; o.actor = id; B.push(o); return o; }

/** Called once, by the constructor of the Sim */
export function initMovers(S) {
  const W = S.W, F = W.flags ?? {}, B = W.boxes ?? []; S.mv = null; const mv = { leans: [], plates: [], grates: [], flames: [], still: [], heat: [] }; let n = 0;
  for (const [from, to] of LISTS) for (const q of Array.isArray(W[from]) ? W[from] : []) { mv[to].push({ ...q, secsOn: typeof q.on === 'number' ? q.on + 1e-9 : 0.5, k: 0.5, on: !q.when, done: !!(q.flag && F[q.flag]), state: 'rest', t: 0.5 }); n++; }
  const smith = smithOf(W); if (n === 0 && smith === null) return; S.mv = mv;
  for (const list in mv) for (const q of mv[list]) { q.t = 0; q.k = q.done ? 1 : 0; }
  for (const q of mv.leans) {
    q.p = 0.5; q.p = 0; q.state = q.done ? 'home' : 'rest'; q.ax = q.axis[0] === 'x'; q.s = q.axis[1] === '-' ? -1 : 1; q.boxes = B.filter((b) => mine(b, q.part ?? q.id)); q.floor = B.find((b) => b.actor === '_lean_' + q.id) ?? null;
    if (!q.boxes.length && !q.done) { const b = newBox(B, '_slab_' + q.id, true); b.y0 = (q.y ?? 0) - 20; b.y1 = (q.y ?? 0) + q.h; q.boxes.push(b); }
    if (!q.done) { for (const b of q.boxes) b.solid = true; place(q, 0); if (q.floor !== null) q.floor.solid = q.floor.walk = false; else if (q.top !== undefined) q.floor = newBox(B, '_lean_' + q.id, false); }   // (the same world may carry a second Sim: the stone lies again where the area has it)
  }
  for (const q of mv.plates) { q.state = q.done ? 'open' : 'idle'; q.lit = q.ids.map(() => q.done); q.lone = 0.5; q.lone = 0; q.said = false; }
  for (const q of mv.still) { q.state = q.done ? 'out' : 'still'; q.boxes = B.filter((b) => mine(b, q.part ?? q.id)); if (!q.boxes.length && !q.done) { const b = newBox(B, '_still_' + q.id, true); b.x0 = q.x; b.x1 = q.x + q.w; b.z0 = q.z; b.z1 = q.z + q.d; b.y0 = (q.y ?? 0) - 20; b.y1 = (q.y ?? 0) + q.h; q.boxes.push(b); } for (const b of q.boxes) b.solid = !q.done; }
  mv.grates.forEach((q, i) => {
    q.lag = q.lag ?? i * GRATE.lag; q.half = (q.w ?? 180) / 2; q.dh = (q.d ?? GRATE.d) / 2; q.up ??= 1.6; q.warn ??= 0.8; q.down ??= 1.2; q.wk = 0.5; q.wk = 0; q.hit = false; q.state = 'still'; q.atk = trap('grate', q.dmg ?? 12, 'blunt', q.warn, q.down);
    const id = '_grate_' + q.id; let b = B.find((v) => v.actor === id); if (b === undefined) b = newBox(B, id, false); b.solid = false; b.x0 = q.x - q.half; b.x1 = q.x + q.half; b.z0 = q.z - q.dh; b.z1 = q.z + q.dh; const y = q.y ?? groundOf(S, q.x, q.z); b.y0 = y - 20; b.y1 = y + 200; q.gy = 0.5; q.gy = y; q.box = b;
  });
  for (const q of mv.flames) { q.d ??= 120; q.warn ??= 0.5; q.wk = 0.5; q.wk = 0; q.gy = 0.5; q.gy = q.y ?? groundOf(S, (q.x0 + q.x1) / 2, q.z); q.held = 0.5; q.held = 0; q.n = 0; q.told = false; q.sp = { x: 0.5, z: 0.5, w: 0.5, l: 0.5 }; q.split = q.sp; q.split = null; q.state = q.done ? 'out' : 'off'; if (q.done) q.k = 0; q.atk = trap('fire_breath', q.dmg ?? 14, 'magic', q.warn, q.secsOn); }
  mv.smith = smith;
  for (const q of mv.heat) { q.state = q.done ? 'done' : 'cold'; q.n = 0; q.pt = { x: 0.5, z: 0.5, y: 0.5, r: 6, h: 90 }; }
}
/** sim.setWhen(id, on): the condition of every row of that name, as the scene has found it */
export function setWhen(S, id, on) { if (S.mv === null) return; for (const l in S.mv) if (l !== 'smith') for (const q of S.mv[l]) if (q.id === id) q.on = !!on; }
/** sim.setHeat(row | null): a white heat that is not in the area's list: { id, x, z, w, d (the box of the anvil, x and z its least corner), y?, times? } */
export function setHeat(S, row) {
  if (row === null) { if (S.mv !== null) S.mv.heat.length = 0; return null; }
  S.mv ??= { leans: [], plates: [], grates: [], flames: [], still: [], heat: [], smith: null }; const q = { ...row, k: 0.5, on: row.on !== false, done: false, state: 'cold', t: 0.5, n: 0, pt: { x: 0.5, z: 0.5, y: 0.5, r: 6, h: 90 } }; q.k = 0; q.t = 0; const L = S.mv.heat, i = L.findIndex((v) => v.id === q.id); if (i >= 0) L[i] = q; else L.push(q); return q;
}
/** the stone's boxes where it is now */
function place(q, k) { const o = k * q.run * q.s, x = q.x + (q.ax ? o : 0), z = q.z + (q.ax ? 0 : o); for (let i = 0; i < q.boxes.length; i++) { const b = q.boxes[i]; b.x0 = x; b.x1 = x + q.w; b.z0 = z; b.z1 = z + q.d; } }

/** once a tick (Sim.update, after the hero, before the enemies) */
export function tickMovers(S, dt) {
  const M = S.mv; for (let i = 0; i < M.leans.length; i++) if (!M.leans[i].done) lean(S, M.leans[i], dt);
  for (let i = 0; i < M.plates.length; i++) if (!M.plates[i].done) plate(S, M.plates[i], dt);
  for (let i = 0; i < M.still.length; i++) { const q = M.still[i]; if (q.state !== 'thaw') continue; q.t += dt; q.k = Math.min(1, q.t / MOVE.thaw); if (q.k >= 1) { q.state = 'out'; q.done = true; for (let j = 0; j < q.boxes.length; j++) q.boxes[j].solid = false; } }
  for (let i = 0; i < M.heat.length; i++) if (!M.heat[i].done) heat(S, M.heat[i], dt);
  for (let i = 0; i < M.grates.length; i++) grate(S, M.grates[i], dt);
  if (M.flames.length > 0) { S.bran.wind = 0; for (let i = 0; i < M.flames.length; i++) flame(S, M.flames[i], dt); }
  if (M.smith !== null) smith(S, M.smith, dt);
}
const trap = (id, dmg, weapon, windup, strike) => attackRow({ id, dmg, weapon, guard: 'break', parry: false, windup, strike, recover: 0.1, knock: 0 });
function groundOf(S, x, z) { S.qx = x; S.qz = z; S.qy = 1e9; S._gq(); return S.g > -1e8 ? S.g : 0; }
/** he is struck by a thing and set back: `s` = to which side along z, S._sv = how far (px). The speed that gives this way while he reels (Sim._hero takes 6 dt of it a tick) */
function setBack(S, atk, s) {
  const h = S.hero, q = S._src, dist = S._sv; q.e = null; q.atk = atkOf(atk); q.shot = null; S._hx = 0; S._hz = s; const r = S._hurt(q.atk.dmg, q); if (r === 'hurt') { h.vx = 0; h.vz = s * dist * 6.7 / (1 - Math.exp(-6 * h.hurtT)); } return r;
}

// ───────── a lean ─────────
function presses(S, q) {
  const h = S.hero, y = q.y ?? 0; if (h.dead || S.hold || !h.onGround || h.hurtT > 0 || h.dashT > 0 || h.move !== null || h.act !== null || !(h.m > 0.3) || Math.abs(h.y - y) > 30) return false;
  const a = q.ax ? h.x : h.z, c = q.ax ? h.z : h.x, c0 = q.ax ? q.z : q.x, c1 = c0 + (q.ax ? q.d : q.w), e = q.ax ? (q.s > 0 ? q.x : q.x + q.w) : (q.s > 0 ? q.z : q.z + q.d), gap = (e - a) * q.s;   // gap = from his middle to the marked side
  return gap > 0 && gap < h.r + MOVE.touch && c > c0 - 4 && c < c1 + 4 && (q.ax ? h.ux : h.uz) * q.s > 0.6;
}
function lean(S, q, dt) {
  if (q.state === 'slide') { slide(S, q, dt); return; }
  if (q.on && presses(S, q)) { q.state = 'push'; q.p += dt / (q.secs ?? 0.6); if (q.p >= 1) { q.p = 1; q.state = 'slide'; q.t = 0; S.emit('leanGo', { id: q.id }); } }
  else { q.state = 'rest'; q.p = Math.max(0, q.p - dt * 4); }
}
/** it slides by itself. Who stands before it is pushed along; when he cannot give way it waits for him; who stands on it rides */
function slide(S, q, dt) {
  const k = Math.min(1, q.k + dt / MOVE.slide), o = (k - q.k) * q.run * q.s, h = S.hero, E = S.enemies, b = q.boxes[0];
  if (!h.dead && b !== undefined) {
    const on = h.y >= b.y1 - 3 && h.y < b.y1 + 3 && h.x > b.x0 && h.x < b.x1 && h.z > b.z0 && h.z < b.z1; if (on) { S.qx = q.ax ? o : 0; S.qz = q.ax ? 0 : o; S._mq(h); }
    else if (ahead(q, b, h, o)) { const g = into(q, b, h, o); S.qx = q.ax ? g * q.s : 0; S.qz = q.ax ? 0 : g * q.s; h.pushed = true; S._mq(h); if (into(q, b, h, o) > 0.5) return; }
  }
  for (let i = 0; i < E.length; i++) { const e = E[i]; if (e.dead || b === undefined || !ahead(q, b, e, o)) continue; const g = into(q, b, e, o); S.ex = q.ax ? g * q.s : 0; S.ez = q.ax ? 0 : g * q.s; S._emq(e); }
  q.k = k; place(q, k);
  if (k >= 1) {
    q.state = 'home'; q.done = true; const f = q.floor; if (f !== null) { const a = q.boxes[0]; f.x0 = a.x0; f.x1 = a.x1; f.z0 = a.z0; f.z1 = a.z1; f.y1 = q.top; f.y0 = Math.min(q.y ?? 0, q.top - 34); f.solid = true; f.walk = true; for (let i = 0; i < q.boxes.length; i++) q.boxes[i].solid = false; }
    S.emit('lean', { id: q.id });
  }
}
/** how far a body reaches into the stone where it will be */
const into = (q, b, h, o) => (q.ax ? (q.s > 0 ? b.x1 + o - (h.x - h.r) : h.x + h.r - (b.x0 + o)) : (q.s > 0 ? b.z1 + o - (h.z - h.r) : h.z + h.r - (b.z0 + o)));
function ahead(q, b, h, o) { const m = q.ax ? (h.x - (b.x0 + b.x1) / 2) * q.s : (h.z - (b.z0 + b.z1) / 2) * q.s, c = q.ax ? h.z > b.z0 - h.r && h.z < b.z1 + h.r : h.x > b.x0 - h.r && h.x < b.x1 + h.r; return m > 0 && c && h.y < b.y1 - 3 && h.y + h.h > b.y0 && into(q, b, h, o) > 0; }

// ───────── the plates ─────────
function plate(S, q, dt) {
  const h = S.hero, A = S.ally; let n = 0; const N = q.ids.length;
  for (let i = 0; i < N; i++) {
    let w = false, p = null; if (q.pads) for (let j = 0; j < q.pads.length; j++) if (q.pads[j].id === q.ids[i]) p = q.pads[j];
    if (q.on) { if (p !== null) { const dx = h.x - p.x, dz = h.z - p.z, r = (p.r ?? 70) + (q.lit[i] ? 8 : 0); w = !h.dead && h.onGround && dx * dx + dz * dz < r * r; } else w = A !== undefined && A.on && A.state === 'stand' && A.mark === q.ids[i]; }
    q.lit[i] = w; if (w) n++;
  }
  if (S.hold) return; q.state = n > 0 ? 'half' : 'idle'; q.k = n === N ? Math.min(1, q.k + dt / (q.hold ?? MOVE.hold)) : Math.max(0, q.k - dt * 3);
  if (n > 0 && n < N) { q.lone += dt; if (q.lone >= MOVE.lone && !q.said) { q.said = true; S.emit('plateShut', { id: q.id }); } } else { q.lone = 0; q.said = false; }
  if (q.k >= 1) { q.done = true; q.state = 'open'; for (let i = 0; i < N; i++) q.lit[i] = true; S.emit('plates', { id: q.id }); }
}

// ───────── the still fire ─────────
/** a short ring at (S.hero) reaches r px: every still fire in it moves on (Sim._echo, bran.js) */
export function ringMovers(S, r) {
  const h = S.hero, L = S.mv.still; for (let i = 0; i < L.length; i++) {
    const q = L[i]; if (q.state !== 'still' || !q.on) continue; const x = h.x < q.x ? q.x - h.x : h.x > q.x + q.w ? h.x - q.x - q.w : 0, z = h.z < q.z ? q.z - h.z : h.z > q.z + q.d ? h.z - q.z - q.d : 0; if (x * x + z * z > r * r || Math.abs(h.y - (q.y ?? 0)) > 140) continue;
    q.state = 'thaw'; q.t = 0; S.emit('thaw', { id: q.id });
  }
}

// ───────── the falling grates ─────────
/** a body under it: he stands in its opening, or would when it were a wall */
const under = (q, o) => o.x > q.x - q.half - o.r && o.x < q.x + q.half + o.r && o.z > q.z - q.dh - o.r && o.z < q.z + q.dh + o.r && Math.abs(o.y - q.gy) < 90;
function grate(S, q, dt) {
  const b = q.box, h = S.hero; if (!q.on) { q.state = 'still'; q.wk = 0; q.t = 0; q.hit = false; if (q.k > 0) q.k = Math.max(0, q.k - dt / GRATE.rise); b.solid = false; return; }
  if (q.state === 'still') { q.state = 'up'; q.t = -q.lag; }
  if (S.hold) return;   // (the story holds him: nothing falls, nothing rises)
  q.t += dt; const a = q.up, c = a + q.warn;
  if (q.t >= c + q.down) { q.t -= c + q.down; q.hit = false; }
  q.state = q.t < a ? 'up' : q.t < c ? 'warn' : 'down'; q.wk = q.state === 'warn' ? (q.t - a) / q.warn : 0;
  if (q.state === 'warn') { q.k = Math.min(q.wk * 0.6, 0.085 + 0.03 * Math.sin(q.t * 52)); b.solid = false; return; }   // (it slips by a hand and shakes in its rails: 0.8 s to be gone)
  if (q.state !== 'down') { q.k = Math.max(0, q.k - dt / GRATE.rise); if (q.k < GRATE.wall) b.solid = false; return; }
  let k = Math.min(1, q.k + dt / GRATE.fall);
  if (!b.solid && k > GRATE.hit) {   // it is at his head: who stands there holds it up until he is out of it. It strikes the hunter once; bodies of others only stop it
    let in_ = false; if (!h.dead && under(q, h)) { in_ = true; if (!q.hit) { const s = h.vz > 20 ? -1 : h.vz < -20 ? 1 : h.z < q.z ? -1 : 1; S._sv = Math.max(20, q.dh + h.r + GRATE.off - (h.z - q.z) * s); if (setBack(S, q.atk, s)) q.hit = true; } }
    const E = S.enemies; for (let i = 0; i < E.length && !in_; i++) { const e = E[i]; if (!e.dead && e.state !== 'dead' && !e.hid && !e.def.fly && under(q, e)) in_ = true; }
    if (in_) k = GRATE.hit; else if (k >= GRATE.wall) b.solid = true;
  }
  q.k = k;
}

// ───────── the breathing fire ─────────
/** whose shield parts it: Bran who was called and stands in its row, or the played one behind his raised shield -> q.split. One record a fire, used again and again */
function parted(S, q) {
  const A = S.ally, h = S.hero, p = q.sp, z = q.d / 2 + FIRE.part;
  if (A !== undefined && A.on && A.state === 'stand' && A.x > q.x0 && A.x < q.x1 && Math.abs(A.z - q.z) < z && Math.abs(A.y - q.gy) < 140) { p.x = A.x; p.z = A.z; p.w = FIRE.lee[0]; p.l = FIRE.lee[1]; return p; }
  if (S.kit.id === 'bran' && h.guard && !h.dead && h.x > q.x0 && h.x < q.x1 && Math.abs(h.z - q.z) < q.d / 2 + h.r + 6 && Math.abs(h.y - q.gy) < 140) { p.x = h.x; p.z = h.z; p.w = p.l = FIRE.own; return p; }
  return null;
}
/** black burnt bones and the brothers stand in it unhurt (they are made of it): only the hero burns */
function flame(S, q, dt) {
  const h = S.hero; if (q.state === 'out') { q.k = Math.max(0, q.k - dt / FIRE.down); q.split = null; return; }
  if (!q.on) { q.state = 'off'; q.t = 0; q.wk = 0; q.n = 0; q.split = null; q.k = Math.max(0, q.k - dt / FIRE.down); return; }
  q.split = parted(S, q); if (q.whole === true && q.state !== 'on') { q.state = 'on'; q.wk = 0; q.k = 1; q.held = 0; q.told = false; }   // (whole: a fire without a pause, until the count's chain is cut: nobody passes; it stands from the first moment on, in a talk too)
  if (S.hold) return;
  const own = S.kit.id === 'bran', last = q.last === true && own, a = q.off - q.warn, c = q.off, was = q.state; q.t += dt; if (last || q.whole === true) q.t = c; else if (q.t >= c + q.secsOn) q.t -= c + q.secsOn;   // (the last fire has no pause for him who can hold it; for the hunter it breathes like the others)
  q.state = q.t < a ? 'off' : q.t < c ? 'warn' : 'on'; q.wk = q.state === 'warn' ? (q.t - a) / q.warn : 0;
  if (q.state !== 'on') { q.k = Math.max(0, q.k - dt / FIRE.down); return; }
  if (was !== 'on') { q.held = 0; q.told = false; } q.k = Math.min(1, q.k + dt / FIRE.up);
  const dz = h.z - q.z, m = q.d / 2 + h.r; if (h.dead || q.k < FIRE.burn || h.x < q.x0 || h.x > q.x1 || dz <= -m || dz >= m || h.y > q.gy + FIRE.h || h.y < q.gy - 120) return;
  const s = dz < 0 ? -1 : 1, p = q.split;   // s = the side of it he is on: it throws him back there, never through it and never into another one
  if (p !== null && Math.abs(h.x - p.x) <= p.w / 2 && Math.abs(h.z - p.z) <= p.l / 2) {
    if (!own || !h.guard) return; S.bran.wind = 0.1; q.held += dt;   // it breaks on his own shield: he walks on slowly, and it is worth a ray
    if (last) { const lim = q.z + s * (q.d / 2 - 12); if ((h.z - lim) * s < 0) { S.qx = 0; S.qz = lim - h.z; S._mq(h); } if (q.held >= FIRE.ray) { q.held -= FIRE.ray; held(S, q); } }
    else if (!q.told && q.held >= FIRE.count) { q.told = true; held(S, q); }
    return;
  }
  S._sv = Math.max(q.push ?? 60, m + 4 - Math.abs(dz)); if (setBack(S, q.atk, s) === false && last) { const lim = q.z + s * (q.d / 2 - 12); if ((h.z - lim) * s < 0) { S.qx = 0; S.qz = lim - h.z; S._mq(h); } }   // (the last fire holds him at its rim even while nothing can hurt him: after a blow, after he has stood up again)
}
function held(S, q) { q.n++; gustPassed(S); S.emit('gustHeld', { id: q.id, n: q.n }); }
/** the six shields have gone forward (bran.js, his great blow): the last fire within their reach is out for good, once his shield has held it (q.n: one ray at least; the blow that sends Markus or Loren, 220 and 670 px away, does not take the corridor's last lesson with it) */
export function oathMovers(S) { const L = S.mv.flames, h = S.hero; let any = false; for (let i = 0; i < L.length; i++) { const q = L[i]; if (q.last !== true || !q.on || q.state === 'out' || q.n === 0 || h.x < q.x0 || h.x > q.x1 || Math.abs(h.z - q.z) > 700) continue; q.state = 'out'; q.done = true; q.wk = 0; any = true; S.emit('flameOut', { id: q.id }); } return any; }

// ───────── the smith at the count's chain ─────────
function smithOf(W) {
  let g = null; for (const s of W.spawns ?? []) if (s.group != null && Object.hasOwn(STROKES, s.group)) g = s.group; if (g === null) return null;
  const T = STROKES[g], o = { group: g, id: T.id, T, x: 0.5, z: 0.5, n: 0, wait: false, k: 0.5, state: 'off', t: 0.5, clear: 0.5, flinch: 0.5 }; o.x = T.x; o.z = T.z; o.k = o.t = o.clear = o.flinch = 0; return o;
}
/** his strokes begin again at none: a new life, a new Sim. They who came for him stand up again too (Sim._revive) */
export function smithAnew(S) {
  const q = S.mv.smith; if (q === null || q.state === 'done') return; q.n = 0; q.wait = false; q.state = 'off'; q.k = q.t = q.clear = q.flinch = 0; S.done = false;
  const E = S.enemies; for (let i = 0; i < E.length; i++) { const e = E[i]; if (e.group !== q.group) continue; if (e.dead) S.kills--; e.dead = false; e.state = 'idle'; e.dying = 0; e.hp = e.hpMax; e.folded = false; e.alpha = 1; e.solid = true; }
}
function smith(S, q, dt) {
  const T = q.T, G = S.guests, E = S.enemies; for (let i = 0; i < G.length; i++) if (G[i].id === T.guest) { q.x = G[i].x; q.z = G[i].z; }
  if (q.state === 'done') return; let up = 0, near = false, awake = false;
  for (let i = 0; i < E.length; i++) { const e = E[i]; if (e.dead || e.state === 'dead') continue; if (e.group === q.group && (e.active || (e.wave > 0 && e.waveGo))) awake = true; if (!e.active || e.wave > 0) continue; up++; const dx = e.x - q.x, dz = e.z - q.z, r = T.near + e.r; if (dx * dx + dz * dz < r * r) near = true; }
  if (q.state === 'off') { if (!awake) return; q.state = 'work'; q.t = 0; q.clear = 0; q.n = 0; }
  q.wait = near; if (S.hold || S.hero.dead) return; q.t += dt; q.clear = up === 0 ? q.clear + dt : 0; if (q.flinch > 0) q.flinch -= dt;
  const late = q.t >= T.late - T.lift && q.n < T.times - 1, go = !near && q.flinch <= 0 && (q.clear >= T.clear - T.lift || late);
  q.state = near || q.flinch > 0 ? 'wait' : 'work'; if (!go) { if (q.k > 0) q.k = Math.max(0, q.k - dt / 0.3); return; }
  q.k += dt / T.lift; if (q.k < 1) return; q.k = 0; q.n++; q.t = 0; q.clear = 0; if (q.n >= T.times) q.state = 'done'; S.emit('stroke', { id: q.id, n: q.n });
}
/** may this wave of his group come? Each one waits for a stroke: the first link, the second link (Sim._waves) -> true = now */
export const strokeCalls = (S, e) => e.wave <= S.mv.smith.n;

// ───────── white heat ─────────
function heat(S, q, dt) {
  if (!q.on) { q.t = 0; q.k = 0; q.state = 'cold'; return; }
  const x = q.x + q.w / 2, z = q.z + q.d / 2, E = S.enemies, R = HEAT.clear * HEAT.clear; let foe = false; for (let i = 0; i < E.length && !foe; i++) { const e = E[i]; if (e.dead || e.state === 'dead' || !e.active || e.low) continue; const dx = e.x - x, dz = e.z - z; if (dx * dx + dz * dz < R) foe = true; }
  if (foe || S.hold) { q.t = 0; q.k = Math.max(0, q.k - dt / HEAT.rise); q.state = foe ? 'wait' : 'cold'; return; }
  q.t = (q.t + dt) % HEAT.turn; const w = q.t >= HEAT.turn - HEAT.white; q.state = w ? 'white' : 'cold'; q.k = w ? Math.min(1, q.k + dt / HEAT.rise) : Math.max(0, q.k - dt / HEAT.rise);
}
/** a blow of the hero's passes over the anvil (Sim._heroHit): white = it counts, else it rings dull and costs nothing. One answer a blow */
export function heatHits(S, h, mv) {
  const L = S.mv.heat; for (let i = 0; i < L.length; i++) {
    const q = L[i], p = q.pt, key = -100 - i; if (q.done || !q.on || h.hitIds.has(key)) continue; p.x = h.x < q.x ? q.x : h.x > q.x + q.w ? q.x + q.w : h.x; p.z = h.z < q.z ? q.z : h.z > q.z + q.d ? q.z + q.d : h.z; p.y = q.y ?? h.y; if (!S._inShapeO(h, mv, p)) continue;
    h.hitIds.add(key); if (q.state !== 'white') { S.emit('heatDull', { id: q.id }); continue; }
    q.n++; q.t = 0; q.state = 'cold'; if (q.n >= (q.times ?? HEAT.times)) { q.done = true; q.state = 'done'; } S.emit('heat', { id: q.id, n: q.n });
  }
}
/** after a fall: a stone that slides goes on, one he only leaned on lies still */
export function reviveMovers(S) { const M = S.mv; for (const q of M.leans) if (q.state === 'push') { q.state = 'rest'; q.p = 0; } for (const q of M.plates) if (!q.done) { q.k = 0; q.lone = 0; } for (const q of M.grates) { q.t = -q.lag; q.k = 0; q.wk = 0; q.hit = false; q.box.solid = false; if (q.state !== 'still') q.state = 'up'; } for (const q of M.flames) if (q.state !== 'out') { q.t = 0; q.k = 0; q.wk = 0; q.n = 0; q.split = null; q.state = 'off'; } }
