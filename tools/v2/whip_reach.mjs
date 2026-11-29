// WHIP-VERIFY: timing and reach, measured independently of whip_check (node, no browser).
//   node tools/v2/whip_reach.mjs [--v] [--only 1,2,3,4,5] [--noaim] [--tree <a tree with src/v2>] [--same <a tree with src/v2/whip: part 5>]
// Every hero move in src/v2/play/moves.js AS IT IS NOW is started through the real rules (Sim._startMove, Sim.update) with the real skeleton and clips
// driving the hand, the whip driven exactly as the scene does it (hooks.hit -> set('crack'), strikePreview -> aim, driveWhip, update(play dt)).
//   1  no enemy, eight facings: when does the lash arrive (tip inside the hit shape by the RULES' own test and lash extended) against the tick the
//      window opens? Late = a hit could land before the lash is there. Share of window ticks with the tip inside the shape.
//   2  an enemy at several places in the hit shape, eight facings: on the tick the rules land the hit, where is the tip (distance to the hit point,
//      to the enemy's body), where was it one tick before (how far it jumps in that tick) and how extended is the lash.
//      WHIP3: a tip step over 110 px in the hit tick is printed, not judged - since WHIP2 a strike runs on the rules' clock and its last tick IS that long
//      (the third hit 134-139 px, the plunge 218-220 px from over the head to the ground). What part 3 judges instead is the DRAWN lash on the struck body.
//   3  WHIP3 - AN ENEMY OFF THE AUTHORED BEARING (c1, c2, c3, sweep): asleep at 30 ... 140 degrees to either side where the move's shape holds him, two
//      distances, eight facings, the stick along the facing. Per row: the tick of the hit, the DRAWN lash (whip.drawn(1)) to his body on that tick (worst
//      facing), how often the swing-over was used, the streak's strength on the hit tick, the largest step of the drawn tip in the last three wind-up ticks.
//      Pass: drawn lash 2 px or nearer, swing-over 0, streak 0.2 or more for c3 and the sweep, tip step 160 px or less.
//   4  WHIP3 - THE PLUNGE, TIMING SCAN: jump held 3 / 6 / 30 ticks x attack 6 ... 26 ticks after the jump (real presses) x an enemy asleep in front, on
//      either side, behind. Per place: the drawn lash to his body on the hit tick and at the end of the freeze, and a second crack in the air.
//      Pass: on the body (2 px) on the hit tick AND at the end of the freeze in every timing, no second crack.
//   5  (--same <tree>) THE LASH WITHOUT A SIDE TARGET IS WHAT IT WAS: the whip module of <tree> and today's, driven side by side by the same rules -
//      nodes and streak compared bit for bit on every tick. Air swings and enemies in front must be identical in every case; the plunge timings are counted.
// --noaim: the scene's new call (strikePreview -> aim) is left out - the lash as it would be without W2. --tree: rules, skeleton and lash of another tree
// (its src/v2), the assets of this one - how the "before" numbers of parts 3 and 4 are taken.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readGLB } from './char3d_glbio.mjs';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'), DIR = path.join(root, 'assets/v2/char3d');
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const DT = 1 / 60, VERB = process.argv.includes('--v'), NOAIM = process.argv.includes('--noaim'), TREE = arg('tree', null), SAME = arg('same', null), ONLY = arg('only', null), SRC = (TREE ?? root) + '/src/v2';
const part = (n) => !ONLY || ONLY.split(',').includes(String(n));
const { buildModel } = await import(SRC + '/char3d/glb.js'), { Rig, Animator } = await import(SRC + '/char3d/skel.js'), { buildClips } = await import(SRC + '/char3d/clips.js');
const { Char3D, GRIP } = await import(SRC + '/char3d/hero3d.js'), { clipsFromGroup } = await import(SRC + '/play/animlib.js');
const WM = await import(SRC + '/whip/index.js'), { createWhip, driveWhip, WHIP_SHAPES, WHIP_ALIAS } = WM;
const OLD = SAME ? await import(SAME + '/src/v2/whip/index.js') : null;
const P = await import(SRC + '/play/index.js');
const { Sim, TUNE, MOVES, flatArena, driveHero, usePlayClips, UNIT, KINDS, registerKind } = P;
const index = JSON.parse(fs.readFileSync(path.join(DIR, 'clips/index.json'), 'utf8')), lib = {};
for (const g of index.groups) if (['locomotion', 'combat', 'reactions', 'magic', 'enemy'].includes(g.g)) Object.assign(lib, clipsFromGroup(buildModel(readGLB(path.join(DIR, 'clips', g.file))), index));
usePlayClips(lib);
const kael = buildModel(readGLB(path.join(DIR, 'kael.glb')));
function mkChar() {
  const rig = new Rig(kael), asset = { model: kael, clips: buildClips(rig, kael.anims), url: 'assets/v2/char3d/kael.glb' }, ch = Object.create(Char3D.prototype);
  Object.assign(ch, { asset, rig: new Rig(kael), dx: 1, dz: 0, scale: UNIT, kbT: 0, kbSp: 0, M: new Float32Array(16), WM: new Float32Array(16), _g: new Float32Array(16), _t: new Float32Array(16), grip: { ...GRIP } });
  ch.anim = new Animator(ch.rig, asset.clips); ch.anim.play('idle', { fade: 0 }); ch.anim.update(0); return ch;
}
registerKind('dummy', { ...KINDS.skeleton_soldier, name: 'dummy', hp: 99999, attacks: [], sight: 9999 }, (s, e, dt) => { s.setAnim(e, 'idle', dt); });
const CRACK = { L: 0.7, M: 1, H: 1.3, F: 1.6 }, AIMP = new Float32Array(12);
/** the scene's new line: who the rules expect the strike to reach -> the lash (left out with --noaim, and on a tree that has neither function) */
const aimOf = (sim, whip) => { if (!NOAIM && typeof sim.strikePreview === 'function' && typeof whip.aim === 'function') whip.aim(AIMP, sim.strikePreview(AIMP)); };

let problems = 0; const notes = [], printed = [];
const flag = (m) => { problems++; notes.push(m); };

/** one run. o: { id, a (facing), enemy: { f, r } in the hero frame or null } */
function run(o) {
  const mv = MOVES[o.id], ca = Math.cos(o.a), sa = Math.sin(o.a), plunge = mv.kind === 'plunge';
  const spawns = o.enemy ? [{ kind: 'dummy', x: 700 + ca * o.enemy.f + sa * o.enemy.r, z: 500 + sa * o.enemy.f - ca * o.enemy.r, active: true }] : [];
  const hits = []; let whip = null;
  const hooks = { hit: (e, dmg, m, x, y, z) => { hits.push({ k: tick, x, y, z, e, ex: e.x, ez: e.z, tipBefore: [whip.tip.x, whip.tip.y, whip.tip.z], extBefore: whip.ext }); whip.set('crack', { x, y, z, strength: CRACK[m.str] ?? 1 }); } };
  const sim = new Sim(flatArena(1400, 1000, spawns), hooks), h = sim.hero, ch = mkChar();
  const hand = { x: 0, y: 0, z: 0, dx: 0, dy: 1, dz: 0, bx: 0, by: 0, bz: 0, br: 12, bh: 104, fx: 1, fz: 0, ground: 0 };
  const evs = []; whip = createWhip({ onEvent: (n, e) => evs.push({ n, kind: e.kind, k: tick }) });
  let tick = -100;
  h.x = 700; h.z = 500; h.dirX = ca; h.dirZ = sa;
  const pose = (dt) => { if (dt > 0) driveHero(ch, h, dt, TUNE); ch.dx = h.dirX; ch.dz = h.dirZ; whip.handFromMatrix(ch.weaponMatrix(ch.place(h.x, h.y, h.z)), hand); hand.bx = h.x; hand.by = h.y; hand.bz = h.z; hand.fx = h.dirX; hand.fz = h.dirZ; hand.ground = plunge ? 0 : h.y; };
  for (let i = 0; i < 40; i++) { tick++; sim.update(DT); h.x = 700; h.z = 500; h.dirX = ca; h.dirZ = sa; pose(DT); aimOf(sim, whip); driveWhip(whip, h, TUNE, null); whip.update(DT, hand); }
  for (const e of sim.enemies) e.hp = e.hpMax;
  if (plunge) { h.onGround = false; h.y = 200; h.vy = 0; }
  if (mv.kind === 'whip') h.whipLv = 1;
  sim._startMove(h, mv, ca, sa, true);
  tick = 0; const rec = []; let pullE = null;
  for (let i = 0; i < 80 && (h.move === mv || i < 4); i++, tick++) {
    const frozen = sim.stop > 0, t0 = h.moveT;
    sim.update(DT);
    if (frozen && sim.stop > 0) { whip.update(0, hand); rec.push({ k: tick, frozen: true }); continue; }
    pose(DT);
    for (const e of sim.enemies) if (e.pullT > 0) pullE = e;
    const pull = pullE && (pullE.pullT > 0 || h.pullT > 0) ? { x: pullE.x, y: pullE.y + (pullE.h ?? 80) * 0.55, z: pullE.z, r: Math.max(8, pullE.r * 0.55) } : null;
    aimOf(sim, whip); driveWhip(whip, h, TUNE, pull); whip.update(DT, hand);
    const inS = h.move ? sim._inShape(h, mv, whip.tip.x, whip.tip.z, 0, whip.tip.y, whip.tip.y) : false;
    const dx = whip.tip.x - h.x, dz = whip.tip.z - h.z, E0 = sim.enemies[0];
    rec.push({ k: tick, t: h.move ? h.moveT : t0, mode: whip.mode, ext: whip.ext, inS, f: dx * h.dirX + dz * h.dirZ, r: dx * h.dirZ - dz * h.dirX, y: whip.tip.y - h.y, tip: [whip.tip.x, whip.tip.y, whip.tip.z], s: whip.sw.s, land: h.plungeLand, now: E0 ? [E0.x, E0.y, E0.z, E0.r, E0.h] : null });
  }
  return { rec, hits, evs, mv, h };
}

/**
 * one sequence the way the scene runs it, for one or two lashes side by side (parts 3, 4, 5).
 * o: { a: facing, foes: [{ f, r }] asleep (wake 'trigger' - the hero does not lock on them), seq(i) -> input of tick i | start: move id (Sim._startMove with the stick along the
 *      facing, o.air: from 200 px up), n: ticks, freeze: frozen ticks after a hit, both: also the lash of --same }
 */
function play(o) {
  const ca = Math.cos(o.a ?? 0), sa = Math.sin(o.a ?? 0), X0 = 700, Z0 = 500;
  const spawns = (o.foes ?? []).map((q) => ({ kind: 'dummy', x: X0 + ca * q.f + sa * q.r, z: Z0 + sa * q.f - ca * q.r, active: !!q.awake, wake: q.awake ? undefined : 'trigger', face: [-ca, -sa] }));
  const hits = [], cracks = []; let tick = -100, frozen = 0;
  const L = [{ M: WM, w: null, aim: true }]; if (o.both && OLD) L.push({ M: OLD, w: null, aim: false });
  const hooks = { hit: (e, dmg, m, x, y, z) => { hits.push({ k: tick, id: m.id, e, x, y, z, ex: e.x, ey: e.y, ez: e.z, er: e.r, eh: e.h }); for (const q of L) q.w.set('crack', { x, y, z, strength: CRACK[m.str] ?? 1 }); frozen = o.freeze ?? 6; } };
  const sim = new Sim(flatArena(1400, 1000, spawns), hooks), h = sim.hero, ch = mkChar();
  const hand = { x: 0, y: 0, z: 0, dx: 0, dy: 1, dz: 0, bx: 0, by: 0, bz: 0, br: 12, bh: 104, fx: 1, fz: 0, ground: 0 };
  for (const q of L) q.w = q.M.createWhip(q === L[0] ? { onEvent: (n, e) => { if (n === 'crack') cracks.push({ k: tick, kind: e.kind }); } } : {});
  const whip = L[0].w, N = new Float32Array(whip.n * 3);
  h.x = X0; h.z = Z0; h.dirX = ca; h.dirZ = sa;
  const pose = (dt) => { if (dt > 0) driveHero(ch, h, dt, TUNE); ch.dx = h.dirX; ch.dz = h.dirZ; whip.handFromMatrix(ch.weaponMatrix(ch.place(h.x, h.y, h.z)), hand); hand.bx = h.x; hand.by = h.y; hand.bz = h.z; hand.fx = h.dirX; hand.fz = h.dirZ; hand.ground = 0; };
  const lash = (dt, rdt) => { for (const q of L) { if (dt > 0) { if (q.aim) aimOf(sim, q.w); q.M.driveWhip(q.w, h, TUNE, null); } q.w.update(dt, hand, rdt); } };
  /** the nearest node of the DRAWN lash (from the third on) to a body cylinder */
  const bodyD = (B) => { let m = 1e9; whip.drawn(1, N); for (let i = 2; i < whip.n; i++) { const q = i * 3, dh = Math.max(0, Math.hypot(N[q] - B.ex, N[q + 2] - B.ez) - B.er), y = N[q + 1], dv = y < B.ey ? B.ey - y : y > B.ey + B.eh ? y - B.ey - B.eh : 0, d = Math.hypot(dh, dv); if (d < m) m = d; } return m; };
  const bits = (x, y) => { const a = new Uint32Array(x.buffer, x.byteOffset, x.length), b = new Uint32Array(y.buffer, y.byteOffset, y.length); if (a.length !== b.length) return false; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false; return true; };
  let diff = -1, diffH = -1, oldSwung = false;   // the first tick on which the two lashes' nodes / streaks are not bit for bit the same · the lash of --same swung over where today's did not
  const same = (i) => { if (L.length < 2) return; if (diff < 0 && !bits(L[0].w.nodes, L[1].w.nodes)) diff = i; if (diffH < 0 && !bits(L[0].w.hist, L[1].w.hist)) { diffH = i; oldSwung = L[1].w.pin.e0 < 1 && !(L[0].w.pin.e0 < 1); } };
  for (let i = 0; i < 20; i++) { tick++; sim.update(DT, {}); sim.stop = 0; h.x = X0; h.z = Z0; h.dirX = ca; h.dirZ = sa; pose(DT); lash(DT, DT); }
  if (o.start) { const mv = MOVES[o.start]; if (o.air) { h.onGround = false; h.y = 200; h.vy = 0; } if (mv.kind === 'whip') h.whipLv = 1; sim._startMove(h, mv, ca, sa, true); }
  const rows = []; let lastTip = null; tick = 0;
  for (let i = 0; i < (o.n ?? 70); i++, tick++) {
    if (frozen > 0) { frozen--; lash(0, DT); const H0 = hits[0], e = H0.e; rows.push({ i, ice: true, d: bodyD({ ex: e.x, ey: e.y, ez: e.z, er: e.r, eh: e.h }), pe: whip.pin.e, live: whip.trailLive }); same(i); continue; }
    sim.update(DT, o.seq ? o.seq(i) : { mx: o.start && h.move ? ca : 0, mz: o.start && h.move ? sa : 0 }); sim.stop = 0; for (const e of sim.enemies) e.hp = e.hpMax;
    pose(DT); lash(DT, DT);
    same(i);
    whip.drawn(1, N); const o3 = (whip.n - 1) * 3, tip = [N[o3], N[o3 + 1], N[o3 + 2]], step = lastTip ? Math.hypot(tip[0] - lastTip[0], tip[1] - lastTip[1], tip[2] - lastTip[2]) : 0; lastTip = tip;
    const hitNow = hits.filter((q) => q.k === tick), H0 = hitNow[0] ?? hits[0], e = H0 ? H0.e : sim.enemies[0];
    rows.push({ i, mv: h.move ? h.move.id : '-', mt: h.moveT, s: whip.sw.s, mode: whip.mode, land: h.plungeLand, hy: h.y, pe: whip.pin.e, yaw: whip.yaw ?? 0, live: whip.trailLive, step, hit: hitNow.length ? hitNow : null,
      d: e ? bodyD({ ex: e.x, ey: e.y, ez: e.z, er: e.r, eh: e.h }) : -1, tipHit: H0 ? Math.hypot(whip.tip.x - H0.x, whip.tip.y - H0.y, whip.tip.z - H0.z) : -1 });
  }
  return { rows, hits, cracks, diff, diffH, oldSwung, h, sim };
}

const ids = Object.keys(MOVES), noShape = ids.filter((id) => !WHIP_SHAPES[id] && !WHIP_SHAPES[WHIP_ALIAS[id]]);
console.log(`whip_reach${TREE ? ' (tree ' + TREE + ')' : ''}${NOAIM ? ' --noaim (no strikePreview -> aim)' : ''} · the scene's aim call: ${!NOAIM && typeof Sim.prototype.strikePreview === 'function' && typeof createWhip({}).aim === 'function' ? 'made' : 'NOT made'}`);
console.log(`moves in src/v2/play/moves.js now: ${ids.join(' ')}`);
console.log(noShape.length ? `MOVES WITHOUT A WHIP SHAPE: ${noShape.join(' ')}` : 'every move has its own whip shape (WHIP_SHAPES / WHIP_ALIAS)');
if (noShape.length) flag('moves without a shape: ' + noShape.join(' '));
console.log(`weapon class in the move table: ${ids.map((id) => id + '=' + MOVES[id].weapon).join(' ')}`);
const mm = (a, f = 0) => (a.length ? `${Math.min(...a).toFixed(f)}..${Math.max(...a).toFixed(f)}` : '-');

if (part(1)) {
  console.log('\n1  air swing, eight facings (ms relative to the tick the window opens; + = late)');
  console.log('   move    window      lash arrives (ext >= 0.9 and tip in shape)   tip enters shape   tip in shape during window   ext at window open   crack/air');
  for (const id of ids) {
    const mv = MOVES[id], rows = [];
    for (let d = 0; d < 8; d++) {
      const R = run({ id, a: (d * Math.PI) / 4, enemy: null }).rec.filter((q) => !q.frozen), live = R.filter((q) => q.mode === 'swing');
      const open = live.find((q) => q.t >= mv.hit[0] - 1e-9), arrive = live.find((q) => q.ext >= 0.9 && q.inS), enter = live.find((q) => q.inS);
      const win = live.filter((q) => q.t >= mv.hit[0] - 1e-9 && (mv.kind === 'plunge' ? q.land == null : q.t <= mv.hit[1] + 1e-9)), inW = win.filter((q) => q.inS).length;
      rows.push({ d, late: arrive && open ? (arrive.t - open.t) * 1000 : null, enter: enter && open ? (enter.t - open.t) * 1000 : null, share: win.length ? inW / win.length : 0, ext0: open ? open.ext : 0, n: win.length });
    }
    const lates = rows.map((r) => r.late), ent = rows.map((r) => r.enter), sh = rows.map((r) => r.share), e0 = rows.map((r) => r.ext0);
    const rng = (a, f = 0) => (a.some((v) => v == null) ? 'NEVER in some facing' : `${Math.min(...a).toFixed(f)}..${Math.max(...a).toFixed(f)}`);
    console.log(`   ${id.padEnd(7)} ${String(mv.hit[0]).padEnd(4)}-${String(mv.hit[1]).padEnd(5)}  ${rng(lates).padEnd(22)} ms                    ${rng(ent).padEnd(12)} ms     ${rng(sh.map((v) => v * 100))} %                   ${rng(e0, 2)}`);
    if (lates.some((v) => v == null)) flag(`${id}: the lash never arrives (extended + in shape) in some facing`);
    else if (Math.max(...lates) > 17) flag(`${id}: the lash arrives up to ${Math.max(...lates).toFixed(0)} ms after the window opens (a hit can land ${Math.round(Math.max(...lates) / 16.7)} tick(s) before it)`);
    if (VERB) for (const r of rows) console.log(`        facing ${r.d * 45}: arrive ${r.late?.toFixed(0)} ms, enter ${r.enter?.toFixed(0)} ms, in shape ${(r.share * 100).toFixed(0)} % of ${r.n} ticks, ext at open ${r.ext0.toFixed(2)}`);
  }
}

if (part(2)) {
  console.log('\n2  with an enemy in the hit shape, eight facings: the tick the rules land the hit');
  console.log('   move    enemy at (f, r)   hit at t (window opens)   tip -> hit point px   tip -> enemy axis at the hit px (enemy r)   tip -> his axis where he stands after the tick px   lash ext   tip jump in that tick px   tip one tick before: f, behind the hero?');
  for (const id of ids) {
    const mv = MOVES[id], reach = mv.box ? mv.box.f1 : mv.arc.r;
    const spots = mv.kind === 'plunge' ? [{ f: 40, r: 0 }, { f: 70, r: 0 }, { f: 40, r: 30 }] : [{ f: Math.max(34, reach * 0.3), r: 0 }, { f: reach * 0.62, r: 0 }, { f: reach * 0.95, r: 0 }, { f: reach * 0.6, r: (mv.box ? mv.box.side : reach * 0.6) * 0.8 }, { f: reach * 0.6, r: -(mv.box ? mv.box.side : reach * 0.6) * 0.8 }];
    if (mv.arc && mv.arc.deg >= 180) spots.push({ f: 0, r: reach * 0.7 }, { f: 0, r: -reach * 0.7 }); if (mv.arc && mv.arc.deg >= 270) spots.push({ f: -reach * 0.5, r: reach * 0.5 });
    for (const sp of spots) {
      const agg = { n: 0, miss: 0, tipHit: [], tipAxis: [], tipNow: [], ext: [], jump: [], tHit: [], fBefore: [], er: 0 };
      for (let d = 0; d < 8; d++) {
        const R = run({ id, a: (d * Math.PI) / 4, enemy: sp }), H = R.hits[0];
        if (!H) { agg.miss++; continue; }
        const q = R.rec.find((x) => x.k === H.k && !x.frozen) ?? R.rec.find((x) => x.k >= H.k && !x.frozen);
        if (!q) { agg.miss++; continue; }
        const e = H.e; agg.er = e.r; agg.n++;
        agg.tipHit.push(Math.hypot(q.tip[0] - H.x, q.tip[1] - H.y, q.tip[2] - H.z)); agg.tipAxis.push(Math.hypot(q.tip[0] - H.ex, q.tip[2] - H.ez)); agg.tipNow.push(Math.hypot(q.tip[0] - q.now[0], q.tip[2] - q.now[2])); agg.ext.push(q.ext);
        agg.jump.push(Math.hypot(q.tip[0] - H.tipBefore[0], q.tip[1] - H.tipBefore[1], q.tip[2] - H.tipBefore[2])); agg.tHit.push(q.t);
        const bx = H.tipBefore[0] - R.h.x, bz = H.tipBefore[2] - R.h.z; agg.fBefore.push(bx * R.h.dirX + bz * R.h.dirZ);
      }
      console.log(`   ${id.padEnd(7)} (${sp.f.toFixed(0).padStart(4)}, ${sp.r.toFixed(0).padStart(4)})      ${mm(agg.tHit, 3)} (${mv.hit[0]})${agg.miss ? '  NO HIT in ' + agg.miss + ' facings' : ''}      ${mm(agg.tipHit).padEnd(12)}          ${mm(agg.tipAxis).padEnd(10)} (${agg.er})            ${mm(agg.tipNow, 1).padEnd(12)}            ${mm(agg.ext, 2)}     ${mm(agg.jump).padEnd(10)}               ${mm(agg.fBefore)}`);
      if (agg.tipHit.length && Math.max(...agg.tipHit) > 14) flag(`${id} enemy (${sp.f.toFixed(0)}, ${sp.r.toFixed(0)}): on the hit tick the tip is up to ${Math.max(...agg.tipHit).toFixed(0)} px from the hit point (and ${Math.max(...agg.tipNow).toFixed(1)} px from the axis of the body where it stands after that tick)`);
      if (agg.jump.length && Math.max(...agg.jump) > 110) printed.push(`${id} enemy (${sp.f.toFixed(0)}, ${sp.r.toFixed(0)}): the tip moves up to ${Math.max(...agg.jump).toFixed(0)} px in the hit tick`);
    }
  }
}

if (part(3)) {
  console.log('\n3  WHIP3 - an enemy off the authored bearing, asleep, the stick along the facing, eight facings (worst of the eight)');
  console.log('   move    bearing   dist   struck in   hit tick   bearing left at the hit   DRAWN lash -> body on the hit tick px   swing-over used   streak on the hit tick   tip step: last 3 wind-up ticks / hit tick px   path turned by');
  for (const id of ['c1', 'c2', 'c3', 'sweep']) {
    const mv = MOVES[id], want = mv.arc ? [mv.arc.r * 0.45, mv.arc.r * 0.8] : [36, 50];
    for (const deg of [30, -30, 60, -60, 90, -90, 120, -120, 140, -140]) for (const dist of want) {
      const br = (deg * Math.PI) / 180, foe = { f: Math.cos(br) * dist, r: Math.sin(br) * dist };
      const A = { n: 0, d: [], so: 0, live: [], stepW: [], stepH: [], tick: [], yaw: [], left: [] };
      for (let k = 0; k < 8; k++) {
        const R = play({ a: (k * Math.PI) / 4, foes: [foe], start: id, freeze: 8, n: 60 }), H = R.hits[0]; if (!H) continue;
        const i0 = R.rows.findIndex((q) => q.i === H.k), q0 = R.rows[i0], pre = R.rows.slice(Math.max(0, i0 - 3), i0);
        const ex = H.ex - R.h.x, ez = H.ez - R.h.z;
        A.n++; A.d.push(q0.d); if (q0.pe < 1) A.so++; A.live.push(q0.live); A.stepW.push(Math.max(0, ...pre.map((q) => q.step))); A.stepH.push(q0.step); A.tick.push(H.k); A.yaw.push((q0.yaw * 180) / Math.PI);
        A.left.push(Math.abs(Math.atan2(ex * R.h.dirZ - ez * R.h.dirX, ex * R.h.dirX + ez * R.h.dirZ)) * 180 / Math.PI);
      }
      if (!A.n) { if (VERB) console.log(`   ${id.padEnd(7)} ${String(deg).padStart(5)}   ${dist.toFixed(0).padStart(4)}   not struck (outside the move's shape)`); continue; }
      const dmax = Math.max(...A.d), lmin = Math.min(...A.live), smax = Math.max(...A.stepW), needStreak = id === 'c3' || id === 'sweep';
      const bad = []; if (dmax > 2) bad.push(`drawn lash ${dmax.toFixed(1)} px from the body on the hit tick`); if (A.so) bad.push(`swing-over used in ${A.so} of ${A.n}`); if (needStreak && lmin < 0.2) bad.push(`streak ${lmin.toFixed(2)} on the hit tick`); if (smax > 160) bad.push(`tip step ${smax.toFixed(0)} px in the wind-up`);
      console.log(`   ${id.padEnd(7)} ${String(deg).padStart(5)}   ${dist.toFixed(0).padStart(4)}   ${A.n} of 8      ${mm(A.tick)}        ${mm(A.left)} deg                ${mm(A.d, 1).padEnd(12)}                      ${A.so} of ${A.n}            ${mm(A.live, 2)}               ${mm(A.stepW)} / ${mm(A.stepH)}                    ${mm(A.yaw)} deg${bad.length ? '   <-- ' + bad.join(', ') : ''}`);
      if (bad.length) flag(`part 3 · ${id}, enemy at ${deg} degrees, ${dist.toFixed(0)} px: ${bad.join(' · ')}`);
    }
  }
}

if (part(4)) {
  console.log('\n4  WHIP3 - the plunge, timing scan: jump held 3 / 6 / 30 ticks x attack 6..26 ticks after the jump = 63 timings, the enemy asleep');
  for (const [name, f, r] of [['in front (46, 0)', 46, 0], ['beside, left (0, -52)', 0, -52], ['beside, right (0, 52)', 0, 52], ['behind (-46, 0)', -46, 0]]) {
    let n = 0, noHit = 0, offHit = 0, offEnd = 0, so = 0, twice = 0, worstHit = 0, worstEnd = 0; const lost = [];
    for (const J of [3, 6, 30]) for (let A = 6; A <= 26; A++) {
      const R = play({ a: 0, foes: [{ f, r }], seq: (i) => ({ jump: i === 2, jumpHeld: i >= 2 && i < 2 + J, attack: i === 2 + A }), freeze: 6, n: 80 }), H = R.hits.find((q) => q.id === 'plunge');
      if (!H) { noHit++; continue; }
      const i0 = R.rows.findIndex((q) => q.i === H.k), q0 = R.rows[i0], ice = R.rows.slice(i0 + 1, i0 + 7), prev = R.rows[i0 - 1], end = ice.length ? ice[ice.length - 1].d : q0.d;
      const air = R.cracks.filter((c) => c.kind === 'air' && c.k >= H.k).length;
      n++; if (q0.d > 2) offHit++; if (end > 2) offEnd++; if (q0.pe < 1) so++; if (air) twice++; if (q0.d > worstHit) worstHit = q0.d; if (end > worstEnd) worstEnd = end;
      if (q0.d > 2 || end > 2 || air) lost.push(`J${J} A${A}: hit at move time ${q0.mt.toFixed(3)} ${q0.land != null ? 'on landing' : 'in the air at y ' + q0.hy.toFixed(0)} · s ${prev ? prev.s.toFixed(2) : '?'} -> ${q0.s.toFixed(2)} · drawn lash ${q0.d.toFixed(1)} px on the hit tick, ${end.toFixed(1)} px at the end of the freeze${air ? ' · cracks AGAIN in the air' : ''}`);
    }
    console.log(`   ${name.padEnd(22)} ${n} timings with a hit${noHit ? ' (' + noHit + ' without)' : ''} · lash NOT on the enemy on the hit tick: ${offHit} (worst ${worstHit.toFixed(1)} px) · not on him at the end of the freeze: ${offEnd} (worst ${worstEnd.toFixed(1)} px) · swing-over used ${so} · a second crack in the air: ${twice}`);
    for (const l of lost.slice(0, VERB ? 99 : 4)) console.log('        ' + l);
    if (offHit || offEnd || twice) flag(`part 4 · plunge, enemy ${name}: of ${n} timings the drawn lash is off the enemy on the hit tick in ${offHit}, at the end of the freeze in ${offEnd}; a second crack in the air in ${twice}`);
  }
}

if (part(5) && OLD) {
  console.log(`\n5  the lash of ${SAME} beside today's, the same rules driving both: nodes and streak bit for bit on every tick`);
  const out = []; let G = null;
  const open = () => { G = { n: 0, nodes: 0, streak: 0, swung: 0 }; };
  const one = (label, o) => { const R = play({ ...o, both: true }); G.n++; if (R.diff < 0) G.nodes++; else out.push(`${label}: the NODES differ from tick ${R.diff}`); if (R.diffH < 0) G.streak++; else if (R.diff < 0 && R.oldSwung) G.swung++; else if (R.diff < 0) out.push(`${label}: the streak differs from tick ${R.diffH} and the old lash did not swing over there`); return R; };
  const line = (what) => console.log(`   ${what}: nodes identical in ${G.nodes} of ${G.n} · streak identical in ${G.streak} of ${G.n}${G.swung ? ` · in the other ${G.swung} the old lash swung over a hit that today's lands on at once (its streak was put out on the hit tick; today's keeps it)` : ''}`);
  open(); for (const id of ids) for (let k = 0; k < 8; k++) one(`${id} in the air, facing ${k * 45}`, { a: (k * Math.PI) / 4, foes: [], start: id, air: MOVES[id].kind === 'plunge', n: 70 });
  line('air swings (6 moves x 8 facings)');
  open(); for (const id of ids) { const mv = MOVES[id], reach = mv.box ? mv.box.f1 : mv.arc.r; for (const q of mv.kind === 'plunge' ? [{ f: 40, r: 0 }, { f: 70, r: 0 }, { f: 40, r: 30 }] : [{ f: Math.max(34, reach * 0.3), r: 0 }, { f: reach * 0.62, r: 0 }, { f: reach * 0.95, r: 0 }, { f: reach * 0.6, r: 30 }, { f: reach * 0.6, r: -30 }]) for (let k = 0; k < 8; k++) one(`${id} with an enemy at (${q.f.toFixed(0)}, ${q.r}), facing ${k * 45}`, { a: (k * Math.PI) / 4, foes: [q], start: id, air: mv.kind === 'plunge', freeze: 8, n: 70 }); }
  line('an enemy in front or inside the aim cone - the hero turns to him as he strikes (6 moves x 3-5 places x 8 facings)');
  open(); for (const id of ['c1', 'c2', 'c3', 'sweep']) { const reach = MOVES[id].box ? MOVES[id].box.f1 : MOVES[id].arc.r; for (let k = 0; k < 8; k++) one(`${id} with one enemy in front and one beside, facing ${k * 45}`, { a: (k * Math.PI) / 4, foes: [{ f: reach * 0.6, r: 0 }, { f: 0, r: 44 }], start: id, freeze: 8, n: 70 }); }
  line('one enemy in front and a second one beside (the lash stays on the one in front; 4 moves x 8 facings)');
  for (const [name, f, r] of [['in front', 46, 0], ['beside', 0, -52], ['behind', -46, 0]]) {
    let n = 0, same = 0, b1 = 0, b2 = 0, other = 0, ground = 0;
    for (const J of [3, 6, 30]) for (let A = 6; A <= 26; A++) {
      const R = play({ a: 0, foes: [{ f, r }], seq: (i) => ({ jump: i === 2, jumpHeld: i >= 2 && i < 2 + J, attack: i === 2 + A }), freeze: 6, n: 80, both: true }), H = R.hits.find((q) => q.id === 'plunge'); n++;
      if (R.diff < 0) { same++; continue; }
      if (!H && R.hits.length && R.rows.some((q) => q.hit && Math.abs(q.yaw) > 0.3)) { ground++; continue; }   // the attack came after the landing: a first hit on the ground with the enemy at his flank - W2's own case (part 3)
      const i0 = H ? R.rows.findIndex((q) => q.i === H.k) : -1, q0 = R.rows[i0], prev = R.rows[i0 - 1];
      if (H && R.diff === H.k && prev && prev.mode !== 'swing') b2++; else if (H && R.diff === H.k && prev && q0.s - prev.s > 0.3) b1++; else { other++; out.push(`plunge timing J${J} A${A}, enemy ${name}: the nodes differ from tick ${R.diff} (the plunge's hit on tick ${H ? H.k : '-'}, lash phase ${prev ? prev.s.toFixed(2) : '?'} -> ${q0 ? q0.s.toFixed(2) : '?'}) - neither of the two cases W3 changes`); }
    }
    console.log(`   the plunge, 63 timings, enemy ${name} (nodes): ${same} identical · ${b1} differ from the hit tick on because he landed on the tick the window opened (W3-1) · ${b2} because the plunge landed on its first tick (W3-2)${ground ? ` · ${ground} were no plunge (the attack came after the landing: a first hit with the enemy at his flank, where W2 turns the lash)` : ''} · other ${other}`);
  }
  for (const l of out.slice(0, VERB ? 999 : 12)) console.log('     ' + l);
  if (out.length) flag(`part 5 · ${out.length} case(s) where the lash without a side target is not bit for bit the lash of ${SAME}`);
} else if (part(5) && ONLY) console.log('\n5  needs --same <tree>');

console.log(`\nwhip_reach: ${problems} mismatch(es)`);
for (const n of notes) console.log('  - ' + n);
if (printed.length) { console.log(`printed, not judged (${printed.length}; the strike's own speed in its last tick since WHIP2):`); for (const n of printed) console.log('  · ' + n); }
process.exit(problems ? 1 : 0);
