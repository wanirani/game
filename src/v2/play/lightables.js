// v2 play - WHAT THE LANTERN LIGHTS (PIECE 2; docs/v2/PLAY_API.md 16, sheet docs/v2/PIECE2.md 7.1, 5.6): candles, mirrors, thorns, fog · lantern stands · the wind · the stopped figures.
// Rules only. The lists come from the area (AREA_FORMAT 17): W.lightables, W.stands, W.wind, W.stilled - read once, at `new Sim`; without them nothing here ever runs.
// The rules never write into those rows. They keep their own records, which the scene reads (never writes), and every record lives as long as the Sim (a fall changes none of them):
//   sim.lits[]   { id, kind, group, x, y, z, r, h, sec, area (box or null), lit, t (s since it was lit), under (her light lies on it now), burnT (s left, -1 = it burns steadily), bend (0..1: how far the flame
//                leans), outs (how often it went out), flinch (0..0.6 s: a struck hedge) }
//   sim.stands[] { id, x, z, r }   ·   sim.stand = the id of the stand he is in (the call is free) | null
//   sim.winds[]  { id, x0, x1, z0, z1, period, gust, hard, from, group, on (that night's shutter is open), live (it blows in turn now), t (s in its period), phase 0 still · 1 petals run (1 s) · 2 it blows }
//   sim.still[]  { id, group, x, y, z, r, h, pose, face, freed, freeT (s until the ring reaches it, -1 = not rung), box }
// Events, each with ONE plain object made for it (rare; a reader may keep it): light { id, kind, group } · lightCount { group, n } once per thing · lightClear { group } · blown { id } · stilled { id } ·
//   stilledHit { id } · stilledClear { group }. For picture and sound only, with the record itself: gust (wind, 'warn' | 'blow' | 'end') · thornHit (lit).
import { TUNE } from './tune.js';
import { difficulty } from './difficulty.js';

const on = (expr, F) => String(expr).split('|').some((f) => (f[0] === '!' ? !F[f.slice(1)] : !!F[f]));
const NEAR = 2;   // px: a box of the stage that lies on the row's own box is the row's box

/** read the four lists of W into the records of this Sim. Called once, by the constructor */
export function initLights(S) {
  const W = S.W, arr = (v) => (Array.isArray(v) ? v : []), B = W.boxes;
  S.lits = []; S.stands = []; S.winds = []; S.still = []; S.stand = null; S.passN = 0; S._pt = { x: 0.5, z: 0.5, y: 0.5, r: 0.5, h: 0.5 }; S._aimL = null; S._ld = 0.5;
  const box = (id, x0, x1, z0, z1, y, h) => {   // the boxes that shut the way until it is lit / freed: the scene's own (part: id), one of the stage that lies there, else a new one (same key layout as the others)
    const L = []; if (!B) return L;
    for (const b of B) if (b.part === id || (b.part && b.part.part === id) || (b.solid && b.brk === undefined && Math.abs(b.x0 - x0) < NEAR && Math.abs(b.x1 - x1) < NEAR && Math.abs(b.z0 - z0) < NEAR && Math.abs(b.z1 - z1) < NEAR)) L.push(b);
    if (!L.length) { const o = {}; if (B[0]) for (const k in B[0]) o[k] = undefined; o.x0 = x0; o.x1 = x1; o.z0 = z0; o.z1 = z1; o.y0 = y - 20; o.y1 = y + h; o.solid = true; o.walk = false; o.part = id; B.push(o); L.push(o); }
    return L;
  };
  const floor = (x, z, y) => { if (Number.isFinite(y)) return y; const g = S.w.ground(x, z); return Number.isFinite(g) ? g : 0; };
  const done = (id) => { const c = W.changing.find((k) => k.id === id && k.flag); return !!c && on(c.flag, W.flags); };   // a hedge whose changing part stands in its end state is gone, whatever its row says
  for (const q of arr(W.lightables)) {
    const b = q.box ?? null, shut = q.kind === 'thorn' || q.kind === 'fog', x = q.x ?? (b ? (b.x0 + b.x1) / 2 : 0), z = q.z ?? (b ? (b.z0 + b.z1) / 2 : 0), y = floor(x, z, shut ? undefined : q.floor);
    const o = { id: q.id, kind: q.kind, group: q.group ?? q.id, x, y: q.y ?? y, z, r: q.r ?? 16, h: 120, sec: S.w.section(x, z)?.id ?? null, area: b && shut ? { x0: b.x0, x1: b.x1, z0: b.z0, z1: b.z1 } : null, lit: !!q.lit || (shut && W.flags && Array.isArray(W.changing) ? done(q.id) : false), t: 0.5, under: false, burnT: -1.5, bend: 0.5, outs: 0, flinch: 0.5, hitAt: -9.5, boxes: null };
    o.t = o.lit ? 99 : 0; o.burnT = -1; o.bend = 0; o.flinch = 0; o.hitAt = -9;
    if (o.area) { o.boxes = box(o.id, b.x0, b.x1, b.z0, b.z1, y, 220); for (const k of o.boxes) k.solid = !o.lit; S.passN++; }
    S.lits.push(o);
  }
  for (const q of arr(W.stands)) S.stands.push({ id: q.id, x: q.x, z: q.z, r: q.r ?? TUNE.standR, at: q.at ?? null });   // at: [x, z] of the post, when it does not stand in the middle (a picture's word only: nightfx.js)
  for (const q of arr(W.wind)) {
    const o = { id: q.id, x0: q.x0, x1: q.x1, z0: q.z0, z1: q.z1, period: q.period ?? 6, gust: q.gust ?? 1.2, hard: q.hard !== false, from: q.from ?? 0, group: null, on: q.on !== undefined ? !!q.on : !q.when || !W.flags || on(q.when, W.flags), live: false, t: 0.5, phase: 0 }; o.t = 0;
    for (const l of S.lits) if (l.kind === 'candle' && l.x >= o.x0 && l.x <= o.x1 && l.z >= o.z0 && l.z <= o.z1) { o.group = l.group; break; }
    if (o.group !== null) S.winds.push(o);   // (a wind over no candle has nothing to say in the rules)
  }
  for (const q of arr(W.stilled)) {
    const y = floor(q.x, q.z, q.y), R = TUNE.stillR, o = { id: q.id, group: q.group ?? 'stilled', x: q.x, y, z: q.z, r: R, h: 96, pose: q.pose ?? 'stand', face: q.face ?? null, freed: !!q.freed, freeT: -1.5, hitAt: -9.5, box: null }; o.freeT = -1; o.hitAt = -9;
    o.box = box(q.id, q.x - R, q.x + R, q.z - R, q.z + R, y, 110); for (const k of o.box) k.solid = !o.freed; S.passN++;
    S.still.push(o);
  }
  S.lightN = S.lits.length + S.winds.length + S.still.length;
}

const holds = (S) => S.W.candlesHold !== false;   // before Agnes's lantern is found no candle holds (the area hands the flag in as W.candlesHold; the scene may turn it while the Sim lives)
const countLit = (S, group) => { let n = 0; for (let i = 0; i < S.lits.length; i++) if (S.lits[i].group === group && S.lits[i].lit) n++; return n; };
const sizeOf = (S, group) => { let n = 0; for (let i = 0; i < S.lits.length; i++) if (S.lits[i].group === group) n++; return n; };
/** how many of a group are lit (the boss's four mirrors, the chapel's seven) */
export const litCount = countLit;

/** the point of a lightable that is nearest to (S.qx, S.qz) -> S._pt.x, .z and the distance S._ld: a hedge is as near as its nearest leaf */
function reach(S, L) {
  const p = S._pt, a = L.area, x = S.qx, z = S.qz; let px = L.x, pz = L.z;
  if (a !== null) { px = x < a.x0 ? a.x0 : x > a.x1 ? a.x1 : x; pz = z < a.z0 ? a.z0 : z > a.z1 ? a.z1 : z; }
  p.x = px; p.z = pz; const dx = px - x, dz = pz - z; S._ld = Math.sqrt(dx * dx + dz * dz);
}
/** may light from (S.qx, S.qz), in the hero's room, fall on it? The same room - or, over a room's edge, nothing solid between */
function open(S, L) { if (L.sec === null || S.here === null || L.sec === S.here) return true; reach(S, L); return S.clearLine(S.qx, S.qz, S._pt.x, S._pt.z, S.hero.y + 60); }

/** THE AIM (7.1): the nearest thing that is not lit within TUNE.callAim of him and inside the 120 degrees before him (the stick, else his face; at a stand, and within TUNE.callNear = an arm and a step, all round: who stands beside a candle means that candle) -> its record | null */
export function aimLight(S) {
  const h = S.hero, fx = h.m > 0.15 ? h.ux : h.dirX, fz = h.m > 0.15 ? h.uz : h.dirZ, A = S.lits, all = S.stand !== null; let best = null, bd = TUNE.callAim;
  S.qx = h.x; S.qz = h.z;
  for (let i = 0; i < A.length; i++) {
    const L = A[i]; if (L.lit) continue;
    reach(S, L); const d = S._ld; if (!(d < bd)) continue;
    if (!all && d > TUNE.callNear && (S._pt.x - h.x) * fx + (S._pt.z - h.z) * fz < 0.5 * d) continue;
    if (!open(S, L)) continue;
    bd = d; best = L;
  }
  if (best !== null) reach(S, best);
  return best;
}
/** Sera's light has been laid down (L = a row of sim.lights): everything that is not lit and lies in it is lit now, the nearest to its middle first. Of mirrors only that nearest one: one light, one mirror (BRIDE: her four hang
 *  170 px apart on one wall and a light is 220 wide - two calls used to light all of them) */
export function castLight(S, L) {
  const A = S.lits; let glass = false;
  for (let k = 0; k < A.length; k++) {
    let best = null, bd = L.r; S.qx = L.x; S.qz = L.z;
    for (let i = 0; i < A.length; i++) { const q = A[i]; if (q.lit || (glass && q.kind === 'mirror')) continue; reach(S, q); if (S._ld <= bd && open(S, q)) { bd = S._ld; best = q; } }
    if (best === null) return; if (best.kind === 'mirror') glass = true; lightUp(S, best);
  }
}
/** one thing catches the light -> true if it was dark */
export function lightUp(S, L) {
  if (!L || L.lit) return false;
  L.lit = true; L.t = 0; L.under = true; L.bend = 0; L.flinch = 0; L.burnT = -1;
  if (L.boxes !== null) for (let i = 0; i < L.boxes.length; i++) L.boxes[i].solid = false;
  const n = countLit(S, L.group), all = n === sizeOf(S, L.group);
  S.emit('light', { id: L.id, kind: L.kind, group: L.group }); S.emit('lightCount', { group: L.group, n });
  if (all && !(L.kind === 'candle' && !holds(S))) { for (let i = 0; i < S.winds.length; i++) if (S.winds[i].group === L.group) calm(S, S.winds[i]); S.emit('lightClear', { group: L.group }); }   // (all lit: the wind has nothing left to say. Candles that cannot hold yet are never "all lit")
  const E = S.enemies; for (let i = 0; i < E.length; i++) if (E[i].def.onLight !== undefined) E[i].def.onLight(S, E[i], L);   // whom that light concerns (the bride: bride.js)
  return true;
}
function calm(S, w) { w.on = false; w.live = false; if (w.phase === 2) S.emit('gust', w, 'end'); w.phase = 0; w.t = 0; }
/** a candle goes out (the wind, or a nun's breath) */
export function putOut(S, L) {
  if (!L || !L.lit || L.kind !== 'candle') return false;
  L.lit = false; L.t = 0; L.bend = 0; L.burnT = -1; if (holds(S)) L.outs++;
  S.emit('blown', { id: L.id }); return true;
}
/** the nearest burning candle a nun can still snuff: in her room, within TUNE.snuffSee -> record | null (one that went out twice holds against her too) */
export function snuffable(S, e) {
  const A = S.lits; let best = null, bd = TUNE.snuffSee;
  for (let i = 0; i < A.length; i++) { const L = A[i]; if (L.kind !== 'candle' || !L.lit || L.outs >= 2) continue; const dx = L.x - e.x, dz = L.z - e.z, d = Math.sqrt(dx * dx + dz * dz); if (d < bd && (L.sec === null || S.here === null || L.sec === S.here)) { bd = d; best = L; } }
  return best !== null && countLit(S, best.group) < sizeOf(S, best.group) ? best : null;   // (all seven burn: it is over)
}

/** the short ring: the stopped hour within its reach moves on - the nearest first, each next one TUNE.stillGap later */
export function ringStill(S) {
  const A = S.still, h = S.hero, R = TUNE.echoR; let k = 0;
  for (;;) {
    let best = null, bd = R; for (let i = 0; i < A.length; i++) { const q = A[i]; if (q.freed || q.freeT >= 0) continue; const dx = q.x - h.x, dz = q.z - h.z, d = Math.sqrt(dx * dx + dz * dz); if (d < bd) { bd = d; best = q; } }
    if (best === null) return k; best.freeT = k * TUNE.stillGap; k++;
  }
}
/** a blow passes through a stopped figure; a hedge flinches and closes again. mv = the move of _heroHit / _plungeImpact */
export function passHits(S, h, mv) {
  const A = S.still, B = S.lits, p = S._pt;
  for (let i = 0; i < A.length; i++) { const q = A[i]; if (q.freed || S.time - q.hitAt < 0.3 || !S._inShapeO(h, mv, q)) continue; q.hitAt = S.time; S.emit('stilledHit', { id: q.id }); }
  for (let i = 0; i < B.length; i++) {
    const q = B[i]; if (q.lit || q.area === null || S.time - q.hitAt < 0.3) continue; S.qx = h.x; S.qz = h.z; reach(S, q); p.r = 4; p.y = h.y; p.h = 110;
    if (S._inShapeO(h, mv, p)) { q.hitAt = S.time; q.flinch = TUNE.flinchT; S.emit('thornHit', q); }
  }
}

/** a tick of all of it (Sim.update, only when the area has one of the lists) */
export function tickLights(S, dt) {
  const A = S.lits, Ls = S.lights, N = S.still, Ws = S.winds, T = TUNE, hold = holds(S), E = S.enemies, tale = difficulty().id === 'story', still = S.hold;   // (while the story holds him the wind and the flames wait as the enemies do)
  // the wind
  for (let i = 0; i < Ws.length; i++) {
    const w = Ws[i]; if (!w.on || still) continue;
    if (!w.live) { if (countLit(S, w.group) < w.from || (w.from > 0 && !hold)) continue; w.live = true; w.t = 0; }   // the soft one begins when so many burn, and does not stop again before all do
    w.t += dt; const g0 = w.period - w.gust, ph = w.t >= g0 ? 2 : w.t >= g0 - 1 ? 1 : 0;
    if (ph !== w.phase && ph > 0) { w.phase = ph; S.emit('gust', w, ph === 1 ? 'warn' : 'blow'); }
    if (w.t >= w.period) { w.t -= w.period; w.phase = 0; S.emit('gust', w, 'end'); }
  }
  // the flames
  for (let i = 0; i < A.length; i++) {
    const L = A[i]; if (L.flinch > 0) L.flinch = L.flinch > dt ? L.flinch - dt : 0;
    if (!L.lit) continue; L.t += dt; let un = false;
    for (let j = 0; j < Ls.length; j++) { const q = Ls[j]; let dx = q.x - L.x, dz = q.z - L.z; if (L.kind === 'fog' && L.area !== null) { S.qx = q.x; S.qz = q.z; reach(S, L); dx = S._ld; dz = 0; } if (dx * dx + dz * dz <= q.r * q.r) un = true; }
    if (L.kind === 'fog') { if (!un && L.under) { L.lit = false; L.t = 0; for (let j = 0; j < L.boxes.length; j++) L.boxes[j].solid = true; } L.under = un; continue; }   // fog closes behind her light
    L.under = un; if (L.kind !== 'candle') continue;
    let soft = false, blow = false, out = false;
    for (let j = 0; j < Ws.length; j++) { const w = Ws[j]; if (!w.live || L.x < w.x0 || L.x > w.x1 || L.z < w.z0 || L.z > w.z1) continue; if (w.hard) { if (w.phase === 2) { blow = true; if (w.t >= w.period - w.gust + T.gustAt && !still) out = true; } } else { soft = true; if (w.phase === 2) blow = true; } }
    if (!out && (!hold || (soft && !tale && L.outs < 2))) {   // it cannot hold: T.burnT seconds from the moment her light has left it
      if (un || L.burnT < 0) L.burnT = T.burnT; else if (!still) { L.burnT -= dt; if (L.burnT <= 0) out = true; }
    } else L.burnT = -1;
    const want = blow ? 1 : L.burnT >= 0 && L.burnT < T.burnLean ? 0.35 + 0.5 * (1 - L.burnT / T.burnLean) : 0; L.bend += (want - L.bend) * Math.min(1, 8 * dt);
    if (out) { putOut(S, L); continue; }
    // the circle of a burning candle: in it the dead are seen and can be struck
    const R = T.candleR; for (let j = 0; j < E.length; j++) { const e = E[j]; if (e.def.fade == null || e.dead || e.state === 'dead') continue; const dx = e.x - L.x, dz = e.z - L.z; if (dx * dx + dz * dz < R * R && e.revealT < 0.2) e.revealT = 0.2; }
  }
  // the stopped hour
  for (let i = 0; i < N.length; i++) {
    const q = N[i]; if (q.freed || q.freeT < 0) continue; q.freeT -= dt; if (q.freeT > 0) continue;
    q.freed = true; q.freeT = -1; for (let j = 0; j < q.box.length; j++) q.box[j].solid = false;
    S.emit('stilled', { id: q.id }); let left = 0; for (let j = 0; j < N.length; j++) if (N[j].group === q.group && !N[j].freed) left++; if (left === 0) S.emit('stilledClear', { group: q.group });
  }
}
/** a tick of the lantern stands: is he in one? There the call costs no cell and rests TUNE.standCd */
export function tickStand(S) {
  const h = S.hero, A = S.stands; let id = null;
  for (let i = 0; i < A.length; i++) { const q = A[i], dx = q.x - h.x, dz = q.z - h.z; if (dx * dx + dz * dz <= q.r * q.r) { id = q.id; break; } }
  S.stand = id; if (id !== null && h.callCd > 0 && h.callCdMax - h.callCd >= TUNE.standCd) h.callCd = 0;
}
