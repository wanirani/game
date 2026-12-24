// v2 play - THINGS THAT MOVE (PIECE 4; docs/v2/PLAY_API.md 21, sheet docs/v2/PIECE4.md 2.2, 10.3): leans, plates, the still fire, white heat. Grates and flames only lie here (round 2 gives them their rules).
// Rules only. The lists come from the area (AREA_FORMAT 18): W.leans, W.plates, W.grates, W.flames, W.stillFires and W.heats, read once at `new Sim`. Without any of them sim.mv is null and nothing here ever runs.
//   sim.mv = { leans, plates, grates, flames, still, heat }   the area's rows plus: k 0..1 (how far it has moved, held, burnt down, how white it is) · on (its condition; a row with `when` is off until sim.setWhen(id, true)) ·
//     done (its flag stood when the area was built, or it has happened since) · state: leans 'rest' | 'push' | 'slide' | 'home' · still 'still' | 'thaw' | 'out' · plates 'idle' | 'half' | 'open' · heat 'cold' | 'white' | 'wait' | 'done'
//     leans: p 0..1 = how long he has leaned · plates: lit[i] for ids[i] · heat: n = blows that counted, t = s in its turn of HEAT.turn
//   Events, one plain object each: lean { id } · plates { id } · plateShut { id } · thaw { id } · heat { id, n } · heatDull { id }
export const MOVE = Object.freeze({ slide: 0.9, touch: 13, lone: 3, hold: 1, thaw: 1.4 });
export const HEAT = Object.freeze({ turn: 3.2, white: 1.4, clear: 300, rise: 0.25, times: 3 });

const LISTS = [['leans', 'leans'], ['plates', 'plates'], ['grates', 'grates'], ['flames', 'flames'], ['stillFires', 'still'], ['heats', 'heat']];
const mine = (b, id) => b.part === id || (b.part && b.part.part === id);
function newBox(B, id, solid) { const o = {}; if (B[0]) for (const k in B[0]) o[k] = undefined; o.x0 = o.x1 = o.z0 = o.z1 = o.y0 = o.y1 = 0; o.solid = solid; o.walk = false; o.part = undefined; o.actor = id; B.push(o); return o; }

/** Called once, by the constructor of the Sim */
export function initMovers(S) {
  const W = S.W, F = W.flags ?? {}, B = W.boxes ?? []; S.mv = null; const mv = { leans: [], plates: [], grates: [], flames: [], still: [], heat: [] }; let n = 0;
  for (const [from, to] of LISTS) for (const q of Array.isArray(W[from]) ? W[from] : []) { mv[to].push({ ...q, k: 0.5, on: !q.when, done: !!(q.flag && F[q.flag]), state: 'rest', t: 0.5 }); n++; }
  if (n === 0) return; S.mv = mv;
  for (const list in mv) for (const q of mv[list]) { q.t = 0; q.k = q.done ? 1 : 0; }
  for (const q of mv.leans) {
    q.p = 0.5; q.p = 0; q.state = q.done ? 'home' : 'rest'; q.ax = q.axis[0] === 'x'; q.s = q.axis[1] === '-' ? -1 : 1; q.boxes = B.filter((b) => mine(b, q.part ?? q.id)); q.floor = B.find((b) => b.actor === '_lean_' + q.id) ?? null;
    if (!q.boxes.length && !q.done) { const b = newBox(B, '_slab_' + q.id, true); b.y0 = (q.y ?? 0) - 20; b.y1 = (q.y ?? 0) + q.h; q.boxes.push(b); }
    if (!q.done) { for (const b of q.boxes) b.solid = true; place(q, 0); if (q.floor !== null) q.floor.solid = q.floor.walk = false; else if (q.top !== undefined) q.floor = newBox(B, '_lean_' + q.id, false); }   // (the same world may carry a second Sim: the stone lies again where the area has it)
  }
  for (const q of mv.plates) { q.state = q.done ? 'open' : 'idle'; q.lit = q.ids.map(() => q.done); q.lone = 0.5; q.lone = 0; q.said = false; }
  for (const q of mv.still) { q.state = q.done ? 'out' : 'still'; q.boxes = B.filter((b) => mine(b, q.part ?? q.id)); if (!q.boxes.length && !q.done) { const b = newBox(B, '_still_' + q.id, true); b.x0 = q.x; b.x1 = q.x + q.w; b.z0 = q.z; b.z1 = q.z + q.d; b.y0 = (q.y ?? 0) - 20; b.y1 = (q.y ?? 0) + q.h; q.boxes.push(b); } for (const b of q.boxes) b.solid = !q.done; }
  for (const q of mv.heat) { q.state = q.done ? 'done' : 'cold'; q.n = 0; q.pt = { x: 0.5, z: 0.5, y: 0.5, r: 6, h: 90 }; }
}
/** sim.setWhen(id, on): the condition of every row of that name, as the scene has found it */
export function setWhen(S, id, on) { if (S.mv === null) return; for (const l in S.mv) for (const q of S.mv[l]) if (q.id === id) q.on = !!on; }
/** sim.setHeat(row | null): a white heat that is not in the area's list: { id, x, z, w, d (the box of the anvil, x and z its least corner), y?, times? } */
export function setHeat(S, row) {
  if (row === null) { if (S.mv !== null) S.mv.heat.length = 0; return null; }
  S.mv ??= { leans: [], plates: [], grates: [], flames: [], still: [], heat: [] }; const q = { ...row, k: 0.5, on: row.on !== false, done: false, state: 'cold', t: 0.5, n: 0, pt: { x: 0.5, z: 0.5, y: 0.5, r: 6, h: 90 } }; q.k = 0; q.t = 0; const L = S.mv.heat, i = L.findIndex((v) => v.id === q.id); if (i >= 0) L[i] = q; else L.push(q); return q;
}
/** the stone's boxes where it is now */
function place(q, k) { const o = k * q.run * q.s, x = q.x + (q.ax ? o : 0), z = q.z + (q.ax ? 0 : o); for (let i = 0; i < q.boxes.length; i++) { const b = q.boxes[i]; b.x0 = x; b.x1 = x + q.w; b.z0 = z; b.z1 = z + q.d; } }

/** once a tick (Sim.update, after the hero, before the enemies) */
export function tickMovers(S, dt) {
  const M = S.mv; for (let i = 0; i < M.leans.length; i++) if (!M.leans[i].done) lean(S, M.leans[i], dt);
  for (let i = 0; i < M.plates.length; i++) if (!M.plates[i].done) plate(S, M.plates[i], dt);
  for (let i = 0; i < M.still.length; i++) { const q = M.still[i]; if (q.state !== 'thaw') continue; q.t += dt; q.k = Math.min(1, q.t / MOVE.thaw); if (q.k >= 1) { q.state = 'out'; q.done = true; for (let j = 0; j < q.boxes.length; j++) q.boxes[j].solid = false; } }
  for (let i = 0; i < M.heat.length; i++) if (!M.heat[i].done) heat(S, M.heat[i], dt);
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
export function reviveMovers(S) { const M = S.mv; for (const q of M.leans) if (q.state === 'push') { q.state = 'rest'; q.p = 0; } for (const q of M.plates) if (!q.done) { q.k = 0; q.lone = 0; } }
