// v2g films of chapter 5 (PIECE 4; docs/v2/PIECE4.md 8.4, 9 `shots`). Same form as films2.js; films.js takes this list in. Plain moving pictures: a place, who stands where, seconds.
// The heights of the fort: the road and the yard 120, the hall of the anvil 0, the rooms above it 300, the rail 450 (world/west.js, world/forge.js). Everything looks north. Nothing the story needs may live in here.
import { groundAt } from '../b/world.js';
import { lay } from './helm4.js';

const cl = (v, a, b) => (v < a ? a : v > b ? b : v);

/** (the finished collar WITH its clasp lay on the anvil here before a blow was struck: now only the world's own piece lies there, an open ring first, the clasp on it after the third blow) */
const collar = () => false;

export const FILMS4 = {
  // the black ditch: over it to the broken gate, then his boots at the edge between two burnt beam ends
  ditch_gap: (d, h) => { const x = cl(h.x, 640, 1000); d.mark(x, 2372, x, 2760); return [
    [2.6, [x - 190, 330, 1900], [x - 170, 300, 1960], [x + 20, 150, 2640], [x + 20, 160, 2640]],
    [2.4, [x + 278, 236, 2222], [x + 262, 230, 2234], [x - 10, 172, 2440], [x - 10, 170, 2440]],
  ]; },
  // over the edge and down: red dark, one giant at an anvil
  captain_anvil: () => [
    [3.2, [1470, 640, 1180], [1476, 600, 1290], [1500, 60, 2060], [1500, 60, 2100], { on: (d) => d.shows('gareth', 'cap_anvil') }],
    [3.8, [1276, 214, 1812], [1296, 196, 1858], [1476, 84, 2130], [1482, 92, 2140]],
  ],
  // a man under a falling iron gate; back until he is small
  gate_held_up: (d) => { d.mark(1262, 330, 1375, 480); return [
    [3, [1346, 388, 316], [1340, 390, 296], [1375, 392, 480], [1375, 390, 480]],
    [3, [1300, 420, 168], [1286, 440, 84], [1370, 380, 480], [1370, 384, 480]],
  ]; },
  // the iron collar on the anvil, the smith and the old man bent over it; then all three round it (STAGE; assets p_gareth_clasp.glb: modelled as it sits on him, so 2.04 m over its own floor)
  collar_told: (d) => {
    const by = d.sc.people, S = by.byId('hadwin1'), O = by.byId('osvin_forge'), C = d.sc.cast, put = (p, x, z) => { if (p && p.on) { d.host._place(p, x, z); p.put = true; const l = Math.hypot(1500 - x, 2070 - z) || 1; p.a3.dx = p.hx = (1500 - x) / l; p.a3.dz = p.hz = (2070 - z) / l; } };
    const was = [S, O].map((p) => (p ? [p.x, p.z] : null)), K = { on: false }, iron = 'p_gareth_clasp'; if (S) { try { C._prop(iron, 512, S.a3.asset.id).catch(() => {}); } catch { /* the anvil stays bare */ } }
    const per = () => { if (!K.on && S) K.on = collar(d, S); };
    d.mark(1306, 1990, 1500, 2070);
    return [
      [2.4, [1488, 164, 1912], [1492, 156, 1928], [1502, 106, 2084], [1502, 107, 2084], { on: () => { put(S, 1452, 2142); put(O, 1552, 2142); d.undo = () => { if (S) { lay(S.a3, null); if (was[0]) d.host._place(S, was[0][0], was[0][1]); } if (O && was[1]) d.host._place(O, was[1][0], was[1][1]); }; }, per }],
      [2.2, [1444, 206, 1668], [1446, 200, 1690], [1440, 72, 2070], [1441, 74, 2070], { on: () => { put(S, 1388, 2092); put(O, 1602, 2040); }, per }],
    ];
  },
  // the gate rests on a stone, and a man sits on it as on a bench
  bran_sits: (d) => { d.mark(1296, 372, 1375, 452); return [
    [2.4, [1250, 438, 120], [1258, 430, 150], [1366, 370, 470], [1366, 372, 470]],
    [2.6, [1330, 400, 262], [1334, 398, 274], [1372, 382, 452], [1372, 384, 452]],
  ]; },
  // seven plates in a stone: one turns its blank side out; then the armour that stands empty, and nobody speaks while the anvil counts (the step reliefTell)
  plate_turns: () => [
    [2.4, [436, 500, 1216], [434, 500, 1228], [424, 500, 1361], [424, 500, 1361]],
    [1.6, [590, 408, 936], [582, 404, 950], [462, 366, 1190], [462, 368, 1190]],
  ],
  // over the fallen plate and down: the bell of the gallery below
  bell_below: () => [[4, [1560, 640, 880], [1510, 590, 950], [1240, 330, 1318], [1236, 340, 1318]]],
};

// ───────── the talks of chapter 5 whose pictures are set (films2.js takes the list into PAGES) ─────────
const D2R = Math.PI / 180;
/** a brother in black iron, awake, asleep or given back, by his name */
const brother = (d, id) => { const E = d.sc.sim.enemies, h = d.sc.sim.hero; let k = null, bd = 1e9; for (let i = 0; i < E.length; i++) { const e = E[i]; if (e.brother === id || (id === 'gareth' && e.kid === 'gareth')) { const m = Math.hypot(e.x - h.x, e.z - h.z); if (m < bd) { bd = m; k = e; } } } return k === null ? null : { x: k.x, y: k.y, z: k.z, hy: k.y + (k.low || k.state === 'given' || k.state === 'dead' ? 74 : id === 'gareth' ? 118 : 100), e: k }; };
/** somebody's place; Bran while he is still the called one: his place in the rules */
const body = (d, id) => { const b = d._body(id); if (b !== null || id !== 'bran') return b; const A = d.sc.sim.ally; return A && A.who === 'bran' && Number.isFinite(A.x) ? { x: A.x, y: A.y, z: A.z, hy: A.y + 104 } : null; };
/**
 * The place from which two people (a, b: { x, y, z, hy }) are both free: beside one another, nobody before them, no anvil and no post over the glass. From the south when it can be.
 * On a low, wide screen the picture is lifted so far that the taller head has its room under the upper bar (2026-12-25: at Loren's relief Bran's hair was cut on a narrow phone).
 * o = { dist: least distance (240), up: over their heads (8), at: how far under the heads the middle of the picture lies (34), side: how much a place off the south costs (0.4) } -> a picture | null = the director looks for one
 */
export const both = (d, a, b, o = {}) => {
  if (!a || !b) return null; const sep = Math.hypot(b.x - a.x, b.z - a.z); if (sep > 460) return null;
  const sc = d.sc, W = sc.W, h = sc.sim.hero, D0 = Math.max(o.dist ?? 240, sep * 1.25 + 90) + Math.max(0, Math.abs(a.hy - b.hy) - 40) * 1.2, mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2, top = Math.max(a.hy, b.hy), my = Math.max((a.hy + b.hy) / 2 - (o.at ?? 34), top - 50), ux = (b.x - a.x) / (sep || 1), uz = (b.z - a.z) / (sep || 1), mine = (q) => (q === h && (a.k === 'hero' || b.k === 'hero')) || q === a.p || q === b.p || q === a.e || q === b.e;
  let best = 900, P = null; const fire = sc.sim.mv ? sc.sim.mv.flames : null, GL = W.env?.fx?.glows ?? [];
  for (let g = 0; g < 24; g++) for (const k of [1, 0.84, 1.2]) for (const up of [o.up ?? 8, 40, 74]) {
    const t = g * 15 * D2R, sx = Math.sin(t), sz = -Math.cos(t), D = D0 * k, ex = mx + sx * D, ez = mz + sz * D, ey = top + up, yy = d.F > 0 ? Math.max(my, top + 16 - D * d.Vh * 0.395 / d.F) : my; let c = (g > 12 ? 24 - g : g) * 15 * (o.side ?? 0.4) + Math.abs(k - 1) * 60 + up * 0.4;
    const apart = sep < 30 ? 1 : Math.abs(sx * uz - sz * ux); if (apart < 0.5) c += (0.5 - apart) * 500; if (o.not && sx * o.not[0] + sz * o.not[1] > 0.2) c += 90; if (c >= best) continue;
    const gy = groundAt(W, ex, ez, ey + 40); if (Number.isFinite(gy) && ey < gy + 30) continue; if (d._ray(ex, ey, ez, ex + 1, ey - 1, ez)) continue;
    if (d._ray(ex, ey, ez, a.x, a.hy, a.z) || d._ray(ex, ey, ez, b.x, b.hy, b.z)) continue; if (d._ray(ex, ey, ez, a.x, a.hy - 44, a.z)) c += 70; if (d._ray(ex, ey, ez, b.x, b.hy - 44, b.z)) c += 70;
    // what lies near before the glass: eight looks through the picture, each as far as half the way
    for (const u of [-0.36, -0.12, 0.12, 0.36]) for (const v of [-0.3, -0.12]) if (d._ray(ex, ey, ez, ex + (-sx - sz * u) * D * 0.55, ey + (v - (ey - yy) / D) * D * 0.55, ez + (-sz + sx * u) * D * 0.55)) c += 55;
    if (fire) for (let i = 0; i < fire.length; i++) { const q = fire[i]; if (!q.on || q.state === 'out') continue; const w = (q.d ?? 120) / 2 + 34, z0 = q.z - w, z1 = q.z + w; if (ex < q.x0 - 60 || ex > q.x1 + 60) continue; if (ez > z0 && ez < z1) c += 420; else if ((ez - q.z) * (mz - q.z) < 0) c += 300; }   // (a wall of fire round the glass, or between it and them)
    for (let i = 0; i < GL.length; i++) for (const q of [a, b]) { const g = GL[i], hx = q.x - ex, hy = q.hy - ey, hz = q.z - ez, lx = g.x - ex, ly = g.y + 14 - ey, lz = g.z - ez, s = (hx * lx + hy * ly + hz * lz) / (hx * hx + hy * hy + hz * hz); if (s < 1.03) continue; const px = lx / s - hx, py = ly / s - hy, pz = lz / s - hz, p2 = px * px + py * py + pz * pz; if (p2 < 1300) c += 170 * (1 - p2 / 2600); }   // (VERIFY 3 U5: a torch on the wall stood right on the hunter's head: his hair burned)
    const who = (q) => { if (mine(q) || Math.abs(q.y - a.y) > 110) return; const n = Math.min(d._near2(ex, ez, a.x, a.z, q.x, q.z), d._near2(ex, ez, b.x, b.z, q.x, q.z)), l = Math.hypot(q.x - ex, q.z - ez); if (n < 34) c += 260; else if (n < 60) c += 40; if (l < 142) c += 300; };
    who(h); for (const q of sc.people.list) if (q.on) who(q); for (const q of sc.sim.enemies) if (!q.dead && q.state !== 'dead') who(q);
    if (c < best) { best = c; P = [[ex, ey, ez], [ex - sx * 12, ey - 1, ez - sz * 12], [mx, yy, mz], [mx, yy, mz]]; }
  }
  return P;
};
/** all pages of a talk between these two, one quiet picture; found when its first page comes */
const hold = (n, find) => Array.from({ length: n }, (_, i) => (i === 0 ? find : 'keep'));
/** Bran lays his fist on the breast of a brother: both from the side, the kneeling man never behind the hunter (the hunter steps back beside Bran when he stands between) */
export const relief = (id) => (d, h) => {
  const k = brother(d, id), b = body(d, 'bran'); if (k === null || b === null) return [];
  let up = false; const lead = b.k === 'hero', find = () => {
    if (up) return 'keep'; const w = d.sc.people.byId('bran'), q = body(d, 'bran') ?? b, A = d.sc.sim.ally, on = !!w && w.on, called = !on && !!A && A.on && A.who === 'bran', l = Math.hypot(q.x - k.x, q.z - k.z) || 1, ox = q.x, oz = q.z; let fx = (k.x - q.x) / l, fz = (k.z - q.z) / l;
    const put = (x, z) => { if (lead) d.mark(x, z, k.x, k.z); else if (on) { d.host._place(w, x, z); w.put = true; } else if (called) { const gy = groundAt(d.sc.W, x, z, k.y + 60); A.x = x; A.z = z; if (Number.isFinite(gy)) A.y = gy; const T = d.sc.people.stood; T.x = x; T.y = A.y; T.z = z; T.n = 1; } };   // (the called one stands where the stairs let him, now and then two steps off: under the cut he comes up to the man)
    const free = (x, z) => { const gy = groundAt(d.sc.W, x, z, k.y + 60); return Number.isFinite(gy) && Math.abs(gy - k.y) < 44 && d._stand(h, x, z, { y: gy, p: w }); }, look = (gx, gz) => both(d, body(d, 'bran') ?? b, k, { dist: 215, up: 2, at: 26, not: [-gz, gx] }), left = (Q, gx, gz) => (Q[0][0] - k.x) * -gz + (Q[0][2] - k.z) * gx > 0;
    // on the corridor's stairs he stood one step over the man and his fist hung in the air above the bent head: beside him, on the man's own step, when there is room
    const even = (x, z) => Math.abs(groundAt(d.sc.W, x, z, k.y + 60) - k.y) < 9; let beside = false; if (!even(k.x - fx * 52, k.z - fz * 52)) for (const gx of fx < 0 ? [-1, 1] : [1, -1]) if (even(k.x - gx * 52, k.z) && free(k.x - gx * 52, k.z)) { fx = gx; fz = 0; beside = true; break; }
    if (l > 54 || beside) put(k.x - fx * 52, k.z - fz * 52); let P = look(fx, fz);
    // only his shield side is free for the eye, as at the end of the corridor: the shield would hide the kneeling man. Then he goes round to the man's other side, and the same eye sees his bare hand
    if (P && (on || called || lead) && left(P, fx, fz) && free(k.x + fx * 52, k.z + fz * 52)) { put(k.x + fx * 52, k.z + fz * 52); const Q = look(-fx, -fz); if (Q && !left(Q, -fx, -fz)) { P = Q; fx = -fx; fz = -fz; } else put(l > 54 || beside ? k.x - fx * 52 : ox, l > 54 || beside ? k.z - fz * 52 : oz); }
    up = P !== null; if (w) { w.face = { x: k.x, z: k.z }; w.a3.dx = w.hx = fx; w.a3.dz = w.hz = fz; } if (called) { A.dirX = fx; A.dirZ = fz; const T = d.sc.people.stood; T.face[0] = fx; T.face[1] = fz; const a3 = d.sc.ally?.body.a3; if (a3) { a3.dx = fx; a3.dz = fz; } } if (P) P[4] = lead ? { see: [k.x, k.z], hero: 'give_rest' } : { see: [k.x, k.z], act: { bran: 'give_rest' } }; return P;
  };
  if (!lead && Math.hypot(h.x - k.x, h.z - k.z) < 150 && !d.sc.sim.enemies.some((e) => e.active && !e.dead && e !== k.e && e.state !== 'dead')) {
    const l = Math.hypot(b.x - k.x, b.z - k.z) || 1, ux = (b.x - k.x) / l, uz = (b.z - k.z) / l;
    for (const [f, s] of [[92, 58], [92, -58], [120, 20], [120, -20], [70, 90], [70, -90]]) { const x = b.x + ux * f - uz * s, z = b.z + uz * f + ux * s; const gy = groundAt(d.sc.W, x, z, h.y + 60); if (d._stand(h, x, z, { y: Number.isFinite(gy) && Math.abs(gy - h.y) < 60 ? gy : h.y, p: b.p })) { d.mark(x, z, k.x, k.z); break; } }   // (in the corridor he steps up a stair)
  }
  return [find, find, find];
};
/** he looks at a brother from two steps away, not from inside his armour */
const apart = (d, h, id) => { const k = brother(d, id); if (k === null || Math.hypot(h.x - k.x, h.z - k.z) > 96) return; for (const [x, z] of [[-118, -24], [118, -24], [-100, -70], [100, -70], [-120, 30], [120, 30]]) if (d._stand(h, k.x + x, k.z + z, { y: h.y })) { d.mark(k.x + x, k.z + z, k.x, k.z); return; } };
const with2 = (n, a, b, o) => (d) => hold(n, () => both(d, body(d, a), b.startsWith('=') ? brother(d, b.slice(1)) : body(d, b), o));
const smith = (d) => both(d, body(d, 'hadwin1'), body(d, LEAD(d)), { dist: 230, up: 4 }), osvin = (d) => both(d, body(d, 'osvin'), body(d, 'hadwin1'), { dist: 260, up: 4 });
const LEAD = (d) => (d.sc.heroId ?? 'kael');
/** one man by himself, his face free */
const alone = (d, id) => { const b = body(d, id); return both(d, b, b, { dist: 250, up: 6 }); };

/** four pages of the two: Bran at the left of the picture looking right (his shield is on the far arm then: at the right it hid him whole), the hunter before him, the eye south of them (STAGE) */
export const shieldRight = (d, x0, x1, z, y, back = 222) => {
  const place = () => { const lead = d.sc.heroId === 'bran', q = body(d, lead ? 'kael' : 'bran'); if (!q?.p || !d.sc.people.standAt) return false; d.mark(lead ? x0 : x1, z, lead ? x1 : x0, z); d.sc.people.standAt(q.p, lead ? x1 : x0, y, z, lead ? -1 : 1, 0); return true; }, m = (x0 + x1) / 2;
  return [() => (place() ? [[m - 14, y + 108, z - back], [m - 8, y + 107, z - back + 6], [m, y + 82, z], [m, y + 83, z]] : undefined), 'keep', 'keep', 'keep'];
};

export const PAGES4 = {
  // the fire-pot: from the page on which he gives it Hadwin holds it before his breast, until it is given (storyhost.js `give` puts it away)
  'p4.pot': (d) => { const p = d.sc.people.byId('hadwin'), key = 'p4.pot', show = () => { const a = p?.a3; if (a?.potG && d.setKey === key) a.pot('breast'); }; if (p?.a3 && d.sc.cast.pot) d.sc.cast.pot(p.a3).then(() => { if (p.potOn) show(); }).catch(() => {}); const two = () => { const h = d.sc.sim?.hero; if (!p || !h || Math.abs(p.x - h.x) > 150 || Math.abs(p.z - h.z) > 60) return undefined; const x = (p.x + h.x) / 2, z = (p.z + h.z) / 2; return d._ray(x, p.y + 108, z - 200, x, p.y + 90, z) ? undefined : [[x, p.y + 108, z - 200], [x + 4, p.y + 107, z - 190], [x + 8, p.y + 90, z], [x + 10, p.y + 90, z]]; }; return [undefined, two, () => { if (p) { p.potOn = true; show(); } return two(); }, undefined, two]; },   // (pages 2, 3 and 5: both of them, from the street; found by itself the picture showed the smith's back and the pot behind him)
  'p4.rolf': (d, h) => { apart(d, h, 'rolf'); return hold(1, () => both(d, body(d, LEAD(d)), brother(d, 'rolf'))); }, 'p4.rolf_up': (d, h) => { apart(d, h, 'rolf'); return hold(1, () => both(d, body(d, LEAD(d)), brother(d, 'rolf'), { dist: 270 })); },
  'p4.relief_rolf.1': relief('rolf'), 'p4.relief_ian': relief('ian'), 'p4.relief_dit': relief('dit'), 'p4.relief_bern.1': relief('bern'), 'p4.relief_loren': relief('loren'), 
  // at the anvil that night: the smith at its west end, the hunter before him, Osvin behind the hunter's shoulder
  'p4.smith': (d) => { d.mark(1306, 1990, 1388, 2092); const S = d.sc.people.byId('hadwin1'), iron = (f) => () => { if (collar(d, S)) d.undo = () => lay(S.a3, null); return f(); };   // (the collar of the film before it stays on the anvil; the old man's pages: he at the right, before him the anvil's face with the collar on it)
    return [iron(() => smith(d)), iron(() => (d.sc.people.byId('osvin_forge')?.on ? [[1556, 170, 1822], [1560, 168, 1830], [1570, 92, 2036], [1571, 93, 2036]] : osvin(d))), 'keep', () => smith(d), 'keep']; },
  'p4.osvin': (d) => [undefined, undefined, () => alone(d, 'osvin'), 'keep', undefined],   // (the picture stayed on the hunter while the old man told his name)
  'p4.clasp': (d) => [() => smith(d), () => osvin(d), () => smith(d)],
  'p4.bran_seat': with2(7, 'bran', 'kael', { dist: 250, up: 4 }),
  'p4.scale_door': with2(1, 'bran', 'kael'),
  'p4.rail': () => [[[2900, 612, 664], [2900, 588, 716], [2900, 474, 1010], [2900, 480, 1010], { secs: 5 }]],   // what he sees: four rows of fire from wall to wall, none of them with a pause (over his back nobody knew which fire)
  'p4.still_near': (d, h) => [[[h.x - 150, h.y + 150, h.z - 150], [h.x - 138, h.y + 144, h.z - 142], [h.x + 200, h.y + 78, h.z + 26], [h.x + 200, h.y + 80, h.z + 26]]],
  // the great wheel stands at z 2398: both step back from it, or its spokes stand before their faces
  'p4.corridor_end': (d, h) => shieldRight(d, 2870, 2982, 2318, h.y, 184),
  'p4.loren': (d) => [() => alone(d, 'bran')],
  'p4.cool': (d, h) => [() => both(d, body(d, 'rook'), body(d, LEAD(d))), ...shieldRight(d, h.x, h.x + 112, h.z, h.y).slice(0, 2)],
  // the supper of five: he who does not sit stands at the door; whoever speaks at the table is found by the director
  'p4.inn_night.1': (d) => { const door = () => { const b = body(d, 'bran'); return both(d, b, b, { dist: 250, up: 6 }); }; return [undefined, door, undefined, door, undefined, door, undefined, door]; },
  'p4.inn_night.2': with2(4, 'bran', 'kael', { dist: 250 }), 'p4.post': with2(3, 'bran', 'kael', { dist: 220 }),
  // the loan: his empty hand and the hunter's words · the hammer held out between them · he has it, and looks at it (dir.ham: people.js _hammer)
  'p4.loan': (d, h) => { const P = shieldRight(d, h.x, h.x + 112, h.z, h.y); if (d.sc.heroId === 'bran') return P; const xb = h.x, z = h.z, y = h.y, m = xb + 56;
    P[1] = [[m + 6, y + 100, z - 150], [m + 2, y + 100, z - 144], [m + 2, y + 84, z], [m + 1, y + 84, z]]; P[2] = () => { d.ham = 1; return [[xb + 84, y + 100, z - 104], [xb + 79, y + 100, z - 100], [xb + 6, y + 82, z], [xb + 6, y + 82, z]]; }; return P; },
  // the captain: he and Bran, the anvil never before the glass
  'p4.captain': (d) => [[[1734, 146, 1984], [1722, 144, 1996], [1494, 88, 2165], [1494, 88, 2165]], 'keep',   // (from the door, past the end of the anvil: his front, his axe, the fire behind him; Bran from his free side: from the south his shield hid him whole)
    () => { const b = d.sc.heroId === 'bran' ? null : body(d, 'bran'); return b ? [[b.x - 158, b.y + 110, b.z + 78], [b.x - 154, b.y + 109, b.z + 76], [b.x, b.y + 86, b.z], [b.x, b.y + 87, b.z]] : undefined; }],
  'p4.captain_2': (d) => hold(1, () => both(d, brother(d, 'gareth'), body(d, LEAD(d)), { dist: 300, up: 6 })),
  'p4.gareth_kneel': (d) => hold(6, () => both(d, brother(d, 'gareth'), body(d, 'bran') ?? body(d, LEAD(d)), { dist: 220, up: 2 })),
};
