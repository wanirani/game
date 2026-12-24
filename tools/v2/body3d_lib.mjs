// BODY: scenarios and measures for how the people of the 3D game stand and move. Used by body3d_check.mjs (node, numbers)
// and body3d_view.html (browser, pictures). `X` = the modules of ONE tree (play index, cast Actor3D, Rig, UNIT), so that an older tree can be measured the same way.
export const DT = 1 / 60;
const wrap = (a) => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };
const st = (mx, mz) => ({ mx, mz });
const S = (sec, inp, press) => ({ n: Math.round(sec * 60), inp: inp ?? {}, press });
const DUMMY = (x, z = 0) => ({ kind: 'skeleton_soldier', x, z, active: true });
/** hero scenarios: seq of { n ticks, inp, press }; from = first tick that is measured */
export const HERO = {
  owner: { seq: [S(0.8), S(0.95, st(1, 0)), S(0.95), S(0.55, st(-1, 0)), S(0.5, st(1, 0)), S(0.45, st(-1, 0)), S(1.0)], from: 0, show: true },
  charge: { seq: [S(0.5), S(0.9, { attackHeld: true }, 'attack'), S(0.9)], spawns: [DUMMY(190)], hold: true, from: 28, show: true },
  bell: { seq: [S(0.5), S(0.1, { bellHeld: true }, 'bell'), S(1)], from: 28, show: true },
  plunge: { seq: [S(0.5), S(0.25, { jumpHeld: true }, 'jump'), S(1, {}, 'attack')], from: 28, show: true },
  sweep: { seq: [S(0.3), S(0.5, st(1, 0)), S(0.36, st(1, 0), 'dash'), S(0.9, {}, 'attack')], from: 44, show: true },
  call: { seq: [S(0.5), S(0.1, {}, 'skill'), S(1)], from: 28, show: true },
  idle: { seq: [S(3)], from: 20 },
  ready: { seq: [S(2.4)], spawns: [DUMMY(150)], hold: true, from: 50 },
  walk: { seq: [S(0.4), S(3, st(0.36, 0))], from: 60 },
  runX: { seq: [S(0.3), S(2.4, st(1, 0))], from: 50 },
  runZ: { seq: [S(0.3), S(2.4, st(0, 1))], from: 50 },
  runDiag: { seq: [S(0.3), S(2.4, st(0.71, -0.71))], from: 50 },
  runHalf: { seq: [S(0.3), S(2.4, st(0.62, 0))], from: 50 },
  start: { seq: [S(0.5), S(0.6, st(1, 0))], from: 26 },
  stop: { seq: [S(0.3), S(0.9, st(1, 0)), S(1)], from: 70 },
  stopWalk: { seq: [S(0.3), S(1.2, st(0.36, 0)), S(0.8)], from: 86 },
  turn90: { seq: [S(0.3), S(0.8, st(1, 0)), S(0.7, st(0, 1)), S(0.5)], from: 60 },
  turn180: { seq: [S(0.3), S(0.8, st(1, 0)), S(0.8, st(-1, 0))], from: 60 },
  roll: { seq: [S(0.3), S(0.5, st(1, 0)), S(0.7, st(1, 0), 'dash'), S(0.5)], from: 44 },
  jump: { seq: [S(0.5), S(1.1, { jumpHeld: true }, 'jump'), S(0.4)], from: 28 },
  jumpRun: { seq: [S(0.3), S(0.6, st(1, 0)), S(0.9, { ...st(1, 0), jumpHeld: true }, 'jump'), S(0.4)], from: 50 },
  guard: { seq: [S(0.5), S(0.8, { guard: true }), S(0.5)], from: 28 },
  hurt: { seq: [S(0.5), S(1.0)], from: 28, hurtAt: 30 },
  combo: { seq: [S(0.5), S(0.27, {}, 'attack'), S(0.27, {}, 'attack'), S(1.2, {}, 'attack')], spawns: [DUMMY(110)], hold: true, from: 28 },
};
export const HERO_IDS = Object.keys(HERO).filter((k) => !HERO[k].show);
export const ENEMY = {
  banshee_queen: { x: 300 }, skeleton_soldier: { x: 420 }, skeleton_mage: { x: 560 }, plague_corpse: { x: 330 }, grave_ghost: { x: 360 }, gravekeeper_armor: { x: 400 }, bat: { x: 340 },
  mirror_maid: { x: 420 },   // PIECE 2 (the ghost nun and the bride have no feet to measure: src/v2/play/motion.js GOWN)
};
/** the scene's own turn cap (game/index.js _turn) on top of the drive's turning */
export function sceneTurn(o, ha, h, a0, dt) {
  const a1 = Math.atan2(ha.dz, ha.dx); let d = wrap(a1 - a0); const act = !!h.move || h.dashT > 0 || h.hurtT > 0 || h.dead, max = (act ? 34 : 17.5) * dt;
  const rem = wrap(Math.atan2(h.dirZ, h.dirX) - a0), big = Math.abs(rem) > 2.0;
  if (big) { o.hold = 0.2; if (!o.dir && Math.abs(d) > 1e-4) o.dir = d > 0 ? 1 : -1; } else if (o.dir && (o.hold -= dt) <= 0) o.dir = 0;
  if (big && o.dir && d * o.dir < 0) d = o.dir * max;
  if (d > max) d = max; else if (d < -max) d = -max;
  ha.dx = Math.cos(a0 + d); ha.dz = Math.sin(a0 + d);
}
/** a runner: { sim, ch, step() -> false at the end, tick } */
export function heroRun(X, asset, id, o = {}) {
  const def = HERO[id], sera = asset.id === 'sera' && X.KITS, sim = new X.Sim(o.arena ?? X.flatArena(6000, 6000, def.spawns ?? []), {}, sera ? { hero: 'sera' } : undefined), callr = sera && sim.setCaller('sera', 1), ch = new X.Actor3D(asset, o.weapon ?? null, sera ? { grip: X.KITS.sera.grip } : {}), tn = { dir: 0, hold: 0 };
  let total = 0; for (const s of def.seq) total += s.n;
  const R = { def, sim, ch, tick: 0, total, press: -1, end: false,
    inputAt(i) { let k = 0; for (const s of def.seq) { if (i < k + s.n) { const inp = { mx: 0, mz: 0, ...s.inp }; if (i === k && s.press) inp[s.press] = true; return inp; } k += s.n; } return { mx: 0, mz: 0 }; },
    step() {
      if (R.tick >= total) { R.end = true; return false; }
      const inp = R.inputAt(R.tick), h = sim.hero;
      if (def.hold) for (const e of sim.enemies) { e.cd = 99; e.x = def.spawns[0].x; e.z = def.spawns[0].z; e.hp = e.hpMax; if (e.state === 'attack') e.state = 'chase'; }
      sim.update(DT, inp); sim.stop = 0;
      if (def.hurtAt === R.tick) { h.hurtT = X.TUNE.hurtT; h.vx = -180; h.vz = 0; h.anim = 'hurt'; h.animT = 0; h.heavyHurt = false; }
      const a0 = Math.atan2(ch.dz, ch.dx); X.driveHero(ch, h, DT, X.TUNE, sim); sceneTurn(tn, ch, h, a0, DT); R.tick++; return true;
    } };
  return R;
}
export function enemyRun(X, asset, weapon, kind, o = {}) {
  const K = X.KINDS[kind], sim = new X.Sim(X.flatArena(6000, 6000, [{ kind, x: o.x ?? ENEMY[kind].x, z: 0, active: true }]), {}), ch = new X.Actor3D(asset, weapon ?? null, { height: K.height, grip: K.grip, scale: K.scale });
  const R = { sim, ch, tick: 0, total: o.ticks ?? 420,
    step() { if (R.tick >= R.total) return false; const h = sim.hero, e = sim.enemies[0]; h.hp = h.hpMax; h.ifr = 9; if (!e) return false; sim.update(DT, { mx: 0, mz: 0 }); sim.stop = 0; X.driveActor(ch, e, DT); R.tick++; return true; } };
  Object.defineProperty(R, 'e', { get: () => sim.enemies[0] });
  return R;
}
const J = ['hips', 'spine', 'spine1', 'spine2', 'neck', 'head', 'armL', 'armR', 'forearmL', 'forearmR', 'handL', 'handR', 'uplegL', 'uplegR', 'legL', 'legR', 'footL', 'footR'];
/** probe of one body: sole points (heel under the ankle, ball under the toe joint, fixed to those bones in the rest pose), knees, joint rotations */
export function probe(ch) {
  const rig = ch.rig, model = rig.model, rr = new rig.constructor(model), W0 = rr.world, P = [];
  const inv = (W, p) => { const o = [0, 0, 0], d = [p[0] - W[12], p[1] - W[13], p[2] - W[14]]; for (let c = 0; c < 3; c++) { const x = W[c * 4], y = W[c * 4 + 1], z = W[c * 4 + 2]; o[c] = (d[0] * x + d[1] * y + d[2] * z) / (x * x + y * y + z * z); } return o; };
  for (const s of ['L', 'R']) for (const b of ['foot', 'toe']) { const j = rig.key.get(b + s); if (j == null) continue; const W = W0.subarray(j * 16, j * 16 + 16); P.push({ side: s, bone: b, j, l: inv(W, [W[12], rr.minY, W[14] - (b === 'foot' ? 0.03 : -0.02)]) }); }
  const at = (p, M) => { const W = rig.world, o = p.j * 16, [x, y, z] = p.l, a = W[o] * x + W[o + 4] * y + W[o + 8] * z + W[o + 12], b = W[o + 1] * x + W[o + 5] * y + W[o + 9] * z + W[o + 13], c = W[o + 2] * x + W[o + 6] * y + W[o + 10] * z + W[o + 14]; return [M[0] * a + M[4] * b + M[8] * c + M[12], M[1] * a + M[5] * b + M[9] * c + M[13], M[2] * a + M[6] * b + M[10] * c + M[14]]; };
  const jp = (k) => { const j = rig.key.get(k), W = rig.world; return j == null ? null : [W[j * 16 + 12], W[j * 16 + 13], W[j * 16 + 14]]; };
  const knee = (s) => { const a = jp('upleg' + s), b = jp('leg' + s), c = jp('foot' + s); if (!a) return 0; const u = [a[0] - b[0], a[1] - b[1], a[2] - b[2]], v = [c[0] - b[0], c[1] - b[1], c[2] - b[2]], d = u[0] * v[0] + u[1] * v[1] + u[2] * v[2]; return 180 - Math.acos(Math.max(-1, Math.min(1, d / (Math.hypot(...u) * Math.hypot(...v))))) * 57.2958; };
  return { P, snap(x, y, z) { const M = ch.place(x, y, z); return { x, y, z, pts: P.map((p) => at(p, M)), knee: [knee('L'), knee('R')], R: J.map((k) => { const j = rig.key.get(k); return j == null ? null : [rig.R[j * 4], rig.R[j * 4 + 1], rig.R[j * 4 + 2], rig.R[j * 4 + 3]]; }), clip: ch.anim.cur?.name ?? '', hip: jp('hips')?.[1] ?? 0, head: jp('head')?.[1] ?? 0, face: Math.atan2(ch.dz, ch.dx) }; } };
}
const qang = (a, b) => { const d = Math.abs(a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3]); return 2 * Math.acos(Math.min(1, d)) * 57.2958; };
const qm = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
/** measures over a list of snaps (one per tick). gy(x, z, y) = the floor. thr = a sole point this near the floor counts as planted (px) */
export function measure(L, gy = () => 0, thr = 1.6) {
  const n = L.length, NP = L[0].pts.length, contacts = [], low = [];
  let air = 0, lowest = 1e9, highStand = 0;
  for (let i = 0; i < n; i++) { let m = 1e9; for (const p of L[i].pts) m = Math.min(m, p[1] - gy(p[0], p[2], L[i].y)); low.push(m); lowest = Math.min(lowest, m); highStand = Math.max(highStand, m); if (m > thr * 1.6) air++; }
  for (let k = 0; k < NP; k++) {   // a contact = a run of ticks with the point down; its slide = the farthest it gets from where it came down (first and last tick left out: it is still landing / already lifting)
    let a = -1; const flush = (b) => { if (a < 0) return; const s = a + 1, e = b - 2; if (e - s >= 2) { const p0 = L[s].pts[k]; let d = 0, path = 0; for (let i = s; i <= e; i++) { const p = L[i].pts[k]; d = Math.max(d, Math.hypot(p[0] - p0[0], p[2] - p0[2])); if (i > s) path += Math.hypot(p[0] - L[i - 1].pts[k][0], p[2] - L[i - 1].pts[k][2]); } contacts.push({ k, t0: s, t1: e, d, path }); } a = -1; };
    for (let i = 0; i < n; i++) { const p = L[i].pts[k], on = p[1] - gy(p[0], p[2], L[i].y) < thr; if (on && a < 0) a = i; else if (!on && a >= 0) flush(i); } flush(n);
  }
  // pop = the part of a joint's turn in one tick that its turn of the tick before does not explain (a fast swing is not a pop, a jump is)
  let pop = 0, popAt = -1, popJ = '', turn = 0, pops = 0;
  for (let i = 1; i < n; i++) for (let j = 0; j < J.length; j++) { const a = L[i - 1].R[j], b = L[i].R[j]; if (!a) continue; turn = Math.max(turn, qang(a, b));
    if (i > 1) { const z = L[i - 2].R[j], dq = qm(a, [-z[0], -z[1], -z[2], z[3]]), pr = qm(dq, a), d = qang(pr, b); if (d > 12) pops++; if (d > pop) { pop = d; popAt = i; popJ = J[j]; } } }
  const S = contacts.map((c) => c.d), kn = L.flatMap((s) => s.knee);
  return { n, contacts, slideMax: S.length ? Math.max(...S) : 0, slideMean: S.length ? S.reduce((a, b) => a + b, 0) / S.length : 0, air: air / n, lowest, highest: highStand, kneeMin: Math.min(...kn), kneeMax: Math.max(...kn), kneeMean: kn.reduce((a, b) => a + b, 0) / kn.length, pop, popAt, popJ, pops, turn };
}
/** ticks from tick `at` until the pose differs visibly (some joint > 6 deg, or the body turned > 6 deg, from the pose of the tick before the press) */
export function firstChange(L, at, base = at - 1) {
  for (let i = at; i < L.length; i++) { let m = Math.abs(wrap(L[i].face - L[base].face)) * 57.3; for (let j = 0; j < J.length; j++) if (L[i].R[j]) m = Math.max(m, qang(L[i].R[j], L[base].R[j])); if (m > 6) return i - at + 1; } return -1;
}
/** CAST-A (piece 2): the people of the convent. personRun = how the story moves one (storyhost.js: 130 px/s, the clip walk <-> idle with a fade of 0.25 s, she turns at 5 a second): start · stop · turn (a right angle on her way) */
export const NEW_PEOPLE = ['nun', 'nun_old', 'agnes', 'nun_young', 'camilla', 'bran', 'gareth', 'osvin', 'ember_knight', 'chain_smith', 'greta'];
export const OATH = ['bran', 'gareth', 'osvin', 'ember_knight', 'chain_smith', 'greta'];   // PIECE 4: a layer of clips of their own over the library
export function personRun(X, asset, id) {
  const ch = new X.Actor3D(asset, null, {}), p = { x: 0, y: 0, z: 0 }, V = 130, go = id === 'start' ? 40 : 0, end = id === 'stop' ? 90 : 1e9, bend = id === 'turn' ? 80 : 1e9, total = id === 'turn' ? 170 : 150; ch.dx = 1; ch.dz = 0; ch.anim.play(id === 'start' ? 'idle' : 'walk', { fade: 0, restart: true });
  const R = { ch, p, tick: 0, from: id === 'start' ? 30 : id === 'stop' ? 70 : 60, step() {
    if (R.tick >= total) return false; const i = R.tick++, on = i >= go && i < end, tx = i >= bend ? 0 : 1, tz = i >= bend ? 1 : 0, want = on ? 'walk' : 'idle';
    if (on) { p.x += tx * V * DT; p.z += tz * V * DT; }
    const cur = Math.atan2(ch.dz, ch.dx), a = cur + wrap(Math.atan2(tz, tx) - cur) * (1 - Math.exp(-DT * 5)); ch.dx = Math.cos(a); ch.dz = Math.sin(a);
    if (ch.anim.cur?.name !== want) ch.anim.play(want, { fade: 0.25 }); ch.anim.update(DT); X.drivePerson?.(ch, p, DT); return true; } };
  return R;
}
