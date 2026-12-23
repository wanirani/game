// BALANCE: how hard is chapter 1? (node, no browser) Every fight in its real place with its real group, played by three model players on touch (balance3d_players.mjs) against the real rules.
//   node tools/v2/balance3d.mjs [--seeds 200] [--diff story|normal|red] [--players beginner,usual,good] [--fights sq,keeper] [--mode fights|chapter|both] [--jobs 2] [--json out.json] [--buy 0]   (--buy 0: he never buys a bottle from Rook)
//   fights:   each fight alone, full health, no draught, a fall ends the try     chapter: all of them in order - health carried on, candles, jars, silver, Rook, draughts, falls where the game puts him back
// Columns (mean over the seeds): t = seconds · p90 · lost = health lost in % of his greatest · blow = the hardest single blow % · win = share of tries won · off = blows from outside the picture (or two within 0.4 s) ·
//   noctl = longest time without control (s) · walk = share of the time walking to an enemy · wait = share waiting for a ghost to be solid · quiet = longest time without a blow given or taken (s)
// What it leaves out (docs/v2/PLAY_API.md 15): the whip ring, the charged lash, hiding behind walls, the time the story holds him. All ticks are counted, hit-stop too.
import fs from 'node:fs';
import { Worker, isMainThread, workerData, parentPort } from 'node:worker_threads';
import { loadPropsNode } from './world_node.mjs';
import { makePlayer, SKILL } from './balance3d_players.mjs';
const args = Object.fromEntries(process.argv.slice(2).reduce((a, v, i, arr) => { if (v.startsWith('--')) a.push([v.slice(2), arr[i + 1] && !arr[i + 1].startsWith('--') ? arr[i + 1] : true]); return a; }, []));
const N = +(args.seeds ?? 200), JOBS = +(args.jobs ?? 2), MODE = String(args.mode ?? 'both'), DIFF = String(args.diff ?? 'normal'), PLAYERS = String(args.players ?? 'beginner,usual,good').split(',');
const DT = 1 / 60, D = Math.PI / 180;
// the chapter in the order of its events. start = where he comes from · trig = [x0, x1, z0, z1] of the group's wake trigger · rest = a candle he passes AFTER this fight · shop = Rook is passed after it
export const STEPS = [
  { id: 'out_a', label: 'west gate: 2 soldiers', area: 'eshville_now', g: ['out_a'], start: [250, 150] },
  { id: 'out_b', label: 'west road: 3 soldiers', area: 'eshville_now', g: ['out_b'], start: [800, 150] },
  { id: 'st_a', label: 'street: 2 soldiers 1 mage', area: 'eshville_now', g: ['st_a'], start: [1480, 150], trig: [1500, 1560, 0, 300] },
  { id: 'st_b', label: 'street: 1 mage 2 soldiers', area: 'eshville_now', g: ['st_b'], start: [2420, 150] },
  { id: 'sq', label: 'square: 2 mages 3 soldiers', area: 'eshville_now', g: ['sq'], start: [3280, 150], trig: [3300, 3360, 0, 300], shop: 1, rest: 1 },
  { id: 'roost', label: 'tower stairs: 2 bats', area: 'belltower_now', flags: { promise: true }, g: ['tower_roost'], start: [120, 400], trig: [0, 720, 400, 450] },
  { id: 'bats5', label: 'tower top: 5 bats', area: 'belltower_now', flags: { promise: true }, g: ['tower_bats'], start: [360, 900], trig: [0, 720, 900, 960], rest: 1 },
  { id: 'sq_p', label: 'square 1697: 3 corpses', area: 'eshville_past', g: ['sq_p'], start: [3900, 1000], shop: 1 },
  { id: 'st_p', label: 'street 1697: 5 corpses', area: 'eshville_past', g: ['st_p'], start: [3200, 150], rest: 1 },
  { id: 'road', label: 'grave road: 2 soldiers 3 bats', area: 'graveyard_now', g: ['road', 'bats'], start: [600, 190], trig: [490, 710, 420, 470], tg: 'bats', bell: 1, rest: 1 },
  { id: 'keeper', label: 'ELITE: grave-keeper armour', area: 'graveyard_now', g: ['gate'], start: [600, 950], trig: [520, 680, 960, 1010], bell: 1, rest: 1 },
  { id: 'ghosts', label: 'grave field: 4 ghosts', area: 'graveyard_now', g: ['ghosts'], start: [600, 1300], trig: [100, 1100, 1380, 1430], bell: 1, rest: 1 },
  { id: 'road_p', label: 'grave road 1697: 3 corpses', area: 'graveyard_past', g: ['road'], start: [600, 190], trig: [490, 710, 420, 470], bell: 1, shop: 1, rest: 1 },
  { id: 'hall', label: 'ossuary: 2 rise', area: 'ossuary_now', g: ['oss_hall'], start: [600, 300], trig: [380, 820, 500, 560], bell: 1 },
  { id: 'arena', label: 'ossuary: 3 ghosts 2 mages', area: 'ossuary_now', g: ['oss_arena'], start: [600, 1480], trig: [100, 1100, 1510, 1560], bell: 1, call: 1, rest: 1 },
  { id: 'queen1', label: 'QUEEN 1: to half', area: 'ossuary_now', g: ['boss'], start: [600, 3000], trig: [100, 1100, 3010, 3700], bell: 1, call: 1, boss: 1 },
  { id: 'queen2', label: 'QUEEN 2: 1697, to a quarter', area: 'ossuary_past', flags: { queen_fled: true }, g: ['boss'], start: [600, 3120], trig: [100, 1100, 3010, 3700], bell: 1, call: 1, boss: 2, breath: 0.34 },
  { id: 'queen3', label: 'QUEEN 3: tonight, knell', area: 'ossuary_now', flags: { queen_fled: true, queen_driven: true }, g: ['boss'], start: [600, 3120], trig: [100, 1100, 3010, 3700], bell: 1, call: 1, boss: 3, breath: 0.34 },
];
const mulb = (a) => () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), a | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

async function lab() {
  loadPropsNode();
  const src = process.env.BN_SRC || '../../src/v2';   // BN_SRC=/dev/shm/old/src/v2: measure another tree
  const { AREAS } = await import(src + '/world/index.js'), { compileEnv } = await import(src + '/env/build.js'), { sectionAt } = await import(src + '/b/world.js');
  const { Sim, TUNE, DROP_TABLE, PICK } = await import(src + '/play/index.js');
  let setDiff = () => {}, DIFFS = null; try { const m = await import(src + '/play/difficulty.js'); setDiff = m.setDifficulty; DIFFS = m.DIFFICULTY; } catch { /* a tree from before the choice */ }
  const { SHOP } = await import(src + '/data/shop.js');
  const cache = new Map();
  const world = async (S) => {
    const key = S.id; if (cache.has(key)) return cache.get(key);
    const A = await AREAS[S.area](S.flags ?? {}), W0 = compileEnv(A.stage), sp = A.stage.spawns.filter((e) => S.g.includes(e.group));
    const xs = [S.start[0], ...sp.map((e) => e.x)], zs = [S.start[1], ...sp.map((e) => e.z)], b = [Math.min(...xs) - 620, Math.max(...xs) + 620, Math.min(...zs) - 620, Math.max(...zs) + 620];
    const W = { boxes: W0.boxes.filter((q) => q.x1 > b[0] && q.x0 < b[1] && q.z1 > b[2] && q.z0 < b[3]).map((q) => ({ ...q })), sections: W0.sections, sprites: [], spawns: sp, start: { x: S.start[0], z: S.start[1], y: 0 }, hookPoints: [] };
    { let y = -1e9; for (const q of W.boxes) if (q.walk && S.start[0] >= q.x0 && S.start[0] <= q.x1 && S.start[1] >= q.z0 && S.start[1] <= q.z1 && q.y1 > y) y = q.y1; W.start.y = y > -1e9 ? y : 0; }
    W.breakables = A.breakables.filter((q) => q.x > b[0] && q.x < b[1] && q.z > b[2] && q.z < b[3]);
    // the jars of this area go to the fight they stand nearest to (he breaks some of them on his way after it)
    const mates = STEPS.filter((q) => q.area === S.area && !(q.boss > 1)); let jars = 0;
    const kinds = {}; for (const q of A.breakables) { let best = null, bd = 1e12; for (const m of mates) { const d = (q.x - m.start[0]) ** 2 + (q.z - m.start[1]) ** 2; if (d < bd) { bd = d; best = m; } } if (best === S) { jars++; kinds[q.kind] = (kinds[q.kind] ?? 0) + 1; } }
    const r = { W, sectionAt, jars, kinds, A }; cache.set(key, r); return r;
  };
  /** the picture of the fold (960 x 800 logical, index.js _camera / _matrix without the lag): is the point inside it */
  const view = (W, h) => { const sec = sectionAt(W, h.x, h.z) ?? W.sections[0], R = sec.cam, Hv = 800, F = 880 * (1 + ((Hv - 540) / 540) * 0.3), cp = Math.cos(R.pitch), sp = Math.sin(R.pitch), yaw = R.yaw;
    const lx = h.x + (R.leadX ?? 0) * h.dirX, lz = 130 + (h.z - 130) * R.zFollow + (R.leadZ ?? 0), ly = h.y + R.lookY + (Hv - 540) * (R.tallK ?? 0.4);
    let px = lx - Math.sin(yaw) * cp * R.dist; px = Math.max(R.minX ?? -1e5, Math.min(R.maxX ?? 1e5, px)); const py = ly + sp * R.dist, pz = lz - Math.cos(yaw) * cp * R.dist;
    let fx = lx - px, fy = ly - py, fz = lz - pz; const fl = Math.hypot(fx, fy, fz); fx /= fl; fy /= fl; fz /= fl; const rl = Math.hypot(fz, fx), rx = fz / rl, rz = -fx / rl, ux = fy * rz, uy = fz * rx - fx * rz, uz = -fy * rx;
    return (o) => { const dx = o.x - px, dy = o.y + 50 - py, dz = o.z - pz, f = dx * fx + dy * fy + dz * fz; if (f < 60) return false; return Math.abs((dx * rx + dz * rz) / f) * F < 480 && Math.abs((dx * ux + dy * uy + dz * uz) / f) * F < 400; }; };
  /** one fight. st = { hp, hpMax, dr, reso } goes in and out · revive = he stands up again and goes on, else a fall ends it */
  async function fight(S, who, seed, st, revive) {
    const { W } = await world(S), R = mulb(seed * 7919 + S.id.length * 131 + S.start[0]), R2 = mulb(seed * 104729 + 17), keep = Math.random; Math.random = R;
    const M = { t: 0, lost: 0, blow: 0, deaths: 0, dr: 0, off: 0, off1: 0, noctl: 0, walk: 0, wait: 0, quiet: 0, hits: 0, coins: 0, win: false, by: {} };
    let last = -9, quiet = 0, nc = 0, seen = null, sim = null, dead = false; const seenAt = new Map(), pl = makePlayer(who, R2, { bell: !!S.bell, call: !!S.call });
    const boss = () => sim.enemies.find((e) => e.def.boss);
    const place = () => { if (S.boss > 1) { const e = boss(), K = e.def; e.hp = Math.round(K.hp * (S.boss === 2 ? K.phaseAt : 0.25)); e.bphase = 2; e.fled = false; e.solid = true; e.alpha = 1; e.kneel = 0; e.sumCd = 0.5; e.songCd = 5; e.cd = 1.2; } };
    const hooks = { event(n, a, b, c) {
      if (n === 'heroHurt') { const d = a / sim.hero.hpMax; M.lost += d; M.blow = Math.max(M.blow, d); M.hits++; const s = c && (c.shot ?? c.e), id = (c && c.atk && c.atk.id) || (c && c.shot ? c.shot.kind : 'pit'); M.by[id] = (M.by[id] ?? 0) + 1; if (M.t - last < 0.4) M.off++; else if (s && !(M.t - (seenAt.get(s) ?? -9) < 0.6)) M.off++; last = M.t; quiet = 0; }
      else if (n === 'guard' && d2(arguments[4])) { M.lost += arguments[4] / sim.hero.hpMax; M.by.chip = (M.by.chip ?? 0) + 1; }
      else if (n === 'hit') { quiet = 0; const inf = arguments[7]; if (inf && inf.blocked) pl.blockedHit(); }
      else if (n === 'draught') M.dr++;
      else if (n === 'heroDie') { M.deaths++; dead = true; }
      else if (n === 'respawn') { place(); pl.reset(); }
    } };
    const d2 = (v) => typeof v === 'number' && v > 0;
    sim = new Sim(W, hooks); sim.seedDrops((seed * 31) | 0); sim.freezeSection = false; sim.respawnAt(S.start[0], S.start[1], W.start.y);
    const h0 = sim.hero; h0.hpMax = st.hpMax; h0.hp = Math.min(st.hpMax, st.hp); h0.draughts = st.dr; h0.reso = st.reso ?? 0; { const f = W.spawns[0], dx = f.x - h0.x, dz = f.z - h0.z, l = Math.hypot(dx, dz) || 1; h0.dirX = dx / l; h0.dirZ = dz / l; } place();
    const inp = {}, T = S.trig, tgG = S.tg ?? S.g[0], first = [...W.spawns].sort((a, b) => Math.hypot(a.x - h0.x, a.z - h0.z) - Math.hypot(b.x - h0.x, b.z - h0.z));
    const lim = S.boss ? 420 : 200; let n = 0;
    while (M.t < lim) {
      const h = sim.hero; seen = view(W, h); n++; M.t += DT;
      for (const e of sim.enemies) if (!e.dead && e.active && seen(e)) seenAt.set(e, M.t); for (const s of sim.shots) if (seen(s)) seenAt.set(s, M.t);
      pl.think(sim, inp, seen);
      let act = 0; for (const e of sim.enemies) if (e.active && !e.dead && e.state !== 'dead') act++;
      if (!act && !h.dead) {   // nobody awake: he walks on to the next of them (and the scene's wake rules)
        const nx = first.map((q) => sim.enemies.find((e) => e.homeX === q.x && e.homeZ === q.z)).find((e) => e && !e.dead && e.state !== 'dead'); if (nx) { const dx = nx.x - h.x, dz = nx.z - h.z, l = Math.hypot(dx, dz) || 1, j = n % 90 > 70 && Math.hypot(h.vx, h.vz) < 40; inp.mx = dx / l + (j ? 0.9 * ((n / 90) % 2 < 1 ? 1 : -1) : 0); inp.mz = dz / l; inp.jump = j && n % 90 === 75; inp.attack = false; }
        const inT = T && h.x > T[0] && h.x < T[1] && h.z > T[2] && h.z < T[3];
        for (const e of sim.enemies) if (!e.active && !e.dead && ((inT && e.group === tgG) || (n % 6 === 0 && Math.hypot(e.x - h.x, e.z - h.z) < 200))) { if (e.group != null) for (const o of sim.enemies) { if (o.group === e.group) sim.wake(o); } }
      } else if (T && h.x > T[0] && h.x < T[1] && h.z > T[2] && h.z < T[3]) for (const e of sim.enemies) if (!e.active && !e.dead && e.group === tgG) sim.wake(e);
      quiet += DT; if (act) M.quiet = Math.max(M.quiet, quiet); else quiet = 0;
      nc = h.hurtT > 0 && !h.dead ? nc + DT : 0; M.noctl = Math.max(M.noctl, nc);
      sim.update(DT, inp);
      if (dead) { if (!revive) break; if (!sim.hero.dead) { dead = false; sim.hero.hpMax = st.hpMax; sim.hero.hp = st.hpMax; sim.hero.draughts = Math.max(0, st.dr - M.dr); } }
      if (M.deaths > 25) break;
      const b = S.boss ? boss() : null;
      if (S.boss === 1 ? b.fled : S.boss === 2 ? b.hp <= b.def.hp * 0.25 : sim.enemies.every((e) => e.dead || e.state === 'dead')) { M.win = !sim.hero.dead; if (M.win) break; }
    }
    M.walk = pl.walk / n; M.wait = pl.wait / n; const h = sim.hero; st.hp = h.hp > 0 ? h.hp : st.hpMax; st.dr = h.draughts; st.reso = h.reso; M.coins = h.coins; Math.random = keep; M.end = h.hp / h.hpMax; return M;
  }
  /** the chapter from start to end: carried health, candles, jars, silver, draughts */
  async function chapter(who, seed) {
    const C = args.buy === undefined ? SKILL[who] : { ...SKILL[who], buy: +args.buy }, R = mulb(seed * 65537 + 3), st = { hp: 100, hpMax: 100, dr: 0, reso: 0 }, K = DIFFS?.[DIFF] ?? {}, out = { deaths: 0, t: 0, dr: 0, silver: [], bought: 0, heal: 0, by: {}, at: {}, coins: 0 }; let coins = 0, haveRest = false, extra = K.draughts ?? 0;
    st.dr = extra; let area0 = 0;
    for (let i = 0; i < STEPS.length; i++) {
      const S = STEPS[i]; if (S.breath) st.hp = Math.min(st.hpMax, st.hp + st.hpMax * (CHECK ? S.breath : 0));   // (chapter.js TEAR_HEAL; before this lane: nothing)
      const before = i;
      if (i && STEPS[i - 1].area !== S.area) area0 = i;
      const m = await fight(S, who, seed * 53 + i, st, haveRest || !!CHECK || i > 4); out.t += m.t; out.dr += m.dr; out.deaths += m.deaths; if (m.deaths) out.at[S.id] = (out.at[S.id] ?? 0) + m.deaths; coins += m.coins; out.by[S.id] = m.deaths;
      if (!m.win && !(haveRest || CHECK || i > 4)) { out.restart = (out.restart ?? 0) + 1; st.hp = st.hpMax; if (out.restart < 30) { i = area0 - 1; continue; } }
      // jars on the way
      const { kinds } = await world(S); for (const k in kinds) for (let j = 0; j < kinds[k]; j++) { if (R() > C.brk) continue; const T = DROP_TABLE[k], q = R() * 100, s = T.share; if (q < s[0]) continue; if (q < s[0] + s[1]) coins += T.coins[0] + Math.floor(R() * (T.coins[1] - T.coins[0] + 1)); else if (q < s[0] + s[1] + s[2]) { if (st.hp < st.hpMax) { st.hp = Math.min(st.hpMax, st.hp + PICK.heal); out.heal++; } else coins += PICK.spare; } }
      const g = VICTORY(); if (g && st.hp < st.hpMax) st.hp = Math.min(st.hpMax, st.hp + g);
      if (S.shop) { out.silver.push(coins); const G = SHOP.rook.goods.find((x) => x.id === 'draught'); while (coins >= G.price && st.dr < G.limit + extra && R() < C.buy) { coins -= G.price; st.dr++; out.bought++; } }
      if (S.rest) { haveRest = true; if (R() < C.restAt || st.hp < st.hpMax * 0.5) st.hp = st.hpMax; }
    }
    out.coins = coins; return out;
  }
  const CHECK = typeof Sim.prototype._checkpoint === 'function', VICTORY = () => TUNE.victoryHeal ?? 0;
  setDiff(DIFF);
  return { fight, chapter, TUNE, world };
}
if (!isMainThread) {
  const L = await lab();
  parentPort.on('message', async (j) => { if (!j) process.exit(0); const out = []; for (let s = j.s0; s < j.s1; s++) out.push(j.kind === 'fight' ? await L.fight(STEPS[j.i], j.who, s, { hp: 100, hpMax: 100, dr: 0, reso: 0.5 }, false) : await L.chapter(j.who, s)); parentPort.postMessage({ j, out }); });
} else if (process.argv[1] && process.argv[1].endsWith('balance3d.mjs')) {
  const t0 = Date.now(), jobs = [], F = args.fights ? String(args.fights).split(',') : null, res = {};
  if (MODE !== 'chapter') STEPS.forEach((S, i) => { if (!F || F.includes(S.id)) for (const who of PLAYERS) for (let s = 0; s < N; s += 25) jobs.push({ kind: 'fight', i, who, s0: s + 1, s1: Math.min(N, s + 25) + 1 }); });
  if (MODE !== 'fights') for (const who of PLAYERS) for (let s = 0; s < N; s += 10) jobs.push({ kind: 'chapter', who, s0: s + 1, s1: Math.min(N, s + 10) + 1 });
  await Promise.all(Array.from({ length: JOBS }, () => new Promise((done, bad) => { const w = new Worker(new URL(import.meta.url), { argv: process.argv.slice(2) }); const next = () => { const j = jobs.shift(); if (!j) { w.postMessage(null); done(); return; } w.postMessage(j); }; w.on('message', ({ j, out }) => { const k = j.kind === 'fight' ? STEPS[j.i].id + '|' + j.who : 'chapter|' + j.who; (res[k] ??= []).push(...out); next(); }); w.on('error', bad); next(); })));
  const mean = (L, f) => L.reduce((a, x) => a + f(x), 0) / Math.max(1, L.length), pct = (L, f, p) => { const q = L.map(f).sort((a, b) => a - b); return q[Math.min(q.length - 1, Math.floor(q.length * p))] ?? 0; }, f1 = (v, w = 5, d = 0) => v.toFixed(d).padStart(w);
  console.log(`difficulty ${DIFF} · ${N} seeds · ${((Date.now() - t0) / 1000).toFixed(0)} s of measuring`);
  if (MODE !== 'chapter') {
    console.log('fight'.padEnd(31) + 'player      t   p90  lost%  blow%   win%   off  noctl walk% wait% quiet  struck by');
    STEPS.forEach((S) => { for (const who of PLAYERS) { const L = res[S.id + '|' + who]; if (!L) continue; const W = L.filter((x) => x.win), Q = W.length ? W : L, by = {}; for (const x of L) for (const k in x.by) by[k] = (by[k] ?? 0) + x.by[k] / L.length;
      console.log(S.label.padEnd(31) + who.padEnd(9) + f1(mean(Q, (x) => x.t), 4) + f1(pct(Q, (x) => x.t, 0.9), 6) + f1(100 * mean(L, (x) => x.lost), 7) + f1(100 * Math.max(...L.map((x) => x.blow)), 7) + f1(100 * W.length / L.length, 7) + f1(mean(L, (x) => x.off), 6, 2) + f1(Math.max(...L.map((x) => x.noctl)), 7, 2) + f1(100 * mean(L, (x) => x.walk), 6) + f1(100 * mean(L, (x) => x.wait), 6) + f1(mean(L, (x) => x.quiet), 6, 1) + '  ' + Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([k, v]) => k + ' ' + v.toFixed(1)).join(' ')); } });
  }
  if (MODE !== 'fights') for (const who of PLAYERS) { const L = res['chapter|' + who]; if (!L) continue; const at = {}; for (const x of L) for (const k in x.at) at[k] = (at[k] ?? 0) + x.at[k] / L.length;
    console.log(`CHAPTER ${who.padEnd(9)} deaths ${mean(L, (x) => x.deaths).toFixed(1)} (p10 ${pct(L, (x) => x.deaths, 0.1)}, median ${pct(L, (x) => x.deaths, 0.5)}, p90 ${pct(L, (x) => x.deaths, 0.9)}) · fighting ${(mean(L, (x) => x.t) / 60).toFixed(1)} min · draughts used ${mean(L, (x) => x.dr).toFixed(1)}, bought ${mean(L, (x) => x.bought).toFixed(1)} · silver at Rook ${[0, 1, 2].map((i) => mean(L.filter((x) => x.silver.length > i), (x) => x.silver[i]).toFixed(0)).join(' / ')}, left ${mean(L, (x) => x.coins).toFixed(0)} · heals ${mean(L, (x) => x.heal).toFixed(1)} · village begun again ${mean(L, (x) => x.restart ?? 0).toFixed(1)}\n   falls per fight: ${Object.entries(at).map(([k, v]) => k + ' ' + v.toFixed(2)).join(' · ') || 'none'}`); }
  if (args.json) fs.writeFileSync(String(args.json), JSON.stringify(res));
  console.log(`done in ${((Date.now() - t0) / 1000).toFixed(0)} s`);
  process.exit(0);
}
