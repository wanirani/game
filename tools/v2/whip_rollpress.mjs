// WHIP3 W4 — A ROLL PRESSED WITH THE STICK PUSHED IS A ROLL: every press of the roll / guard button in a fight and what became of it (node, the real rules, seeded).
//   node tools/v2/whip_rollpress.mjs [--n 4000] [--seeds 5,6,7] [--base <tree with src/v2/play>] [--list 6] [--out <file.json>]
// The press mix of the page tool (whipverify_page --part press) replayed on the bare rules: the four buttons shuffled, n presses each, 5-34 ticks apart, held 2-5
// ticks; the stick as that tool sets it (a roll press: pushed some way in 85 % of the cases, else at rest; other presses change it now and then); two skeleton
// soldiers, a ghost and a grave-keeper awake around him, everybody kept alive; when he has strayed 230 px he and the enemies are moved back together - his carried
// presses are not touched (the page tool's own "bring him home" dropped them: 33-42 of 4,000 roll presses, a fault of the tool).
// PASS 1 (taps): for every roll press made with the stick pushed - did he roll? If not, why:
//   BECAME A GUARD TAP   the stick had gone back to rest before the roll could start and the press raised the guard instead (the fault W4 removes; must be 0)
//   taken by a newer press · hit before it could roll · the button was still down, the stick at rest, when the roll could start: the guard (by rule) · ran out
// PASS 2 (the other side - blocks must stay blocks): the same mix, but every sixth roll press is a BLOCK: the stick is let go after 1-3 ticks and the button is held
//   for 12-30. Counted: rolls that started on a tick with the stick at rest and the button DOWN (must be 0 - a held button is a guard), and rolls that started with
//   the stick at rest and the button up that did not go toward the direction of their press (must be 0).
// Exit 1 on a roll press that became a guard tap, a block that became a roll, or a remembered roll in the wrong direction.
import fs from 'node:fs';
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const N = Number(arg('n', 4000)), SEEDS = String(arg('seeds', '5,6,7')).split(',').map(Number), BASE = arg('base', null), LIST = Number(arg('list', 6)), OUT = arg('out', null), ROOT = new URL('../..', import.meta.url).pathname;
const P = await import((BASE ?? ROOT) + '/src/v2/play/index.js'), { Sim, flatArena } = P, DT = 1 / 60, realRandom = Math.random;

function runMix(SEED, blocks) {
  let seed = SEED >>> 0; const rnd = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  Math.random = rnd;
  let tick = 0, evRoll = null, evGuard = false, evHurt = false;
  const sim = new Sim(flatArena(1400, 1000, [{ kind: 'skeleton_soldier', x: 830, z: 500, active: true }, { kind: 'skeleton_soldier', x: 580, z: 540, active: true }, { kind: 'grave_ghost', x: 720, z: 640, active: true }, { kind: 'gravekeeper_armor', x: 760, z: 370, active: true }]),
    { event: (n, a, b) => { if (n === 'roll') evRoll = [a, b]; else if (n === 'heroHurt') evHurt = true; else if (n === 'guardUp') evGuard = true; } });
  const h0 = () => sim.hero, X0 = 700, Z0 = 500;
  { const h = h0(); h.x = X0; h.z = Z0; h.y = 0; h.safe.x = X0; h.safe.z = Z0; }
  const held = { attack: 0, roll: 0, jump: 0, skill: 0 }, T = []; let stick = [0, 0], stickOff = -1;
  const st = (q) => (q.dead ? 'dead' : q.hurtT > 0 ? 'stunned' : q.act ? 'act:' + q.act : q.dashT > 0 ? 'rolling' : q.move ? 'move:' + q.move.id : q.charging ? 'charging' : !q.onGround ? 'air' : q.rollCd > 0 ? 'free (rest after a roll)' : 'free');
  const step = (press) => {
    const h = h0(); h.hp = h.hpMax; for (const e of sim.enemies) { e.hp = e.hpMax = 99999; }
    if (stickOff === 0) stick = [0, 0]; if (stickOff >= 0) stickOff--;
    const down = held.roll > 0, gt0 = h.guardTap, inp = { mx: stick[0], mz: stick[1], attack: press === 'attack', dash: press === 'roll', jump: press === 'jump', skill: press === 'skill', jumpHeld: held.jump > 0, attackHeld: held.attack > 0, guard: down };
    evRoll = null; evGuard = false; evHurt = false; sim.stop = 0; sim.update(DT, inp); sim.stop = 0; tick++;
    for (const k in held) if (held[k] > 0) held[k]--;
    const q = h0(); T.push({ t: tick, press, pushed: stick[0] !== 0 || stick[1] !== 0, sx: stick[0], sz: stick[1], down, roll: evRoll, guard: evGuard || (gt0 <= 0 && q.guardTap > 0), hurt: evHurt, st: st(q), bufD: q.bufD });
  };
  for (let i = 0; i < 30; i++) step(null);
  const order = []; for (const k of ['attack', 'roll', 'jump', 'skill']) for (let i = 0; i < N; i++) order.push(k); for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  const presses = []; let nRoll = 0;
  for (let i = 0; i < order.length; i++) {
    const K = order[i], gap = 5 + Math.floor(rnd() * 30); let hd = 2 + Math.floor(rnd() * 4), sv = null, block = false;
    if (K === 'roll') { if (rnd() < 0.85) { const a = rnd() * 6.2832; sv = [Math.cos(a), Math.sin(a)]; } else sv = [0, 0]; } else if (rnd() < 0.4) { if (rnd() < 0.25) sv = [0, 0]; else { const a = rnd() * 6.2832; sv = [Math.cos(a), Math.sin(a)]; } }
    if (sv) stick = sv; if (K === 'skill') { h0().reso = h0().resoMax; h0().callCd = 0; }
    { const q = h0(); if (Math.hypot(q.x - X0, q.z - Z0) > 230) { const dx = X0 - q.x, dz = Z0 - q.z; q.x = X0; q.z = Z0; q.safe.x = X0; q.safe.z = Z0; for (const e of sim.enemies) { e.x += dx; e.z += dz; e.homeX += dx; e.homeZ += dz; } } }   // home: he and the enemies together, his presses untouched
    for (let k = 0; k < gap; k++) step(null);
    if (K === 'roll' && blocks && nRoll++ % 6 === 5 && (stick[0] !== 0 || stick[1] !== 0)) { block = true; hd = 12 + Math.floor(rnd() * 19); stickOff = 1 + Math.floor(rnd() * 3); }
    const q = h0(), p = { K, t: tick + 1, st: st(q), pushed: stick[0] !== 0 || stick[1] !== 0, dir: [stick[0], stick[1]], hd, block, rollCd: q.rollCd };
    presses.push(p); held[K] = hd; step(K);
    for (let k = 1; k < Math.min(hd, 5); k++) step(null);
  }
  stick = [0, 0]; for (let k = 0; k < 60; k++) step(null);
  Math.random = realRandom;
  // ── judge ──
  const at = (t) => T[t - 1], rolls = presses.filter((p) => p.K === 'roll'), R = { seed: SEED, blocks, rollPresses: rolls.length, pushed: 0, rolled: 0, not: {}, notBy: {}, list: [], heldRoll: 0, wrongDir: 0, heldGuard: 0, blockN: 0, blockRolledAtOnce: 0, blockGuard: 0, blockOther: 0, remembered: 0 };
  for (const p of rolls) {
    if (!p.pushed) continue; R.pushed++; if (p.block) R.blockN++;
    let rolledAt = -1, why = null;
    for (let t = p.t; t <= p.t + 13 && t <= T.length; t++) {
      const q = at(t);
      if (t > p.t && q.press === 'roll') break;   // the next roll press owns what follows
      if (q.roll) { rolledAt = t; break; }
      if (q.guard && !why) why = q.down ? 'the button was still down, the stick at rest, when the roll could start: the guard (by rule)' : 'BECAME A GUARD TAP';
      if (q.hurt && !why) why = 'hit before it could roll';
      if (t > p.t && q.press && q.press !== 'roll' && !why) why = 'taken by a newer press';
    }
    if (rolledAt >= 0) { R.rolled++; if (p.block) { if (rolledAt === p.t) R.blockRolledAtOnce++; else R.blockOther++; } continue; }
    if (!why) why = 'ran out (' + p.st + ')';
    if (p.block && why.startsWith('the button')) R.blockGuard++;
    R.not[why] = (R.not[why] ?? 0) + 1; (R.notBy[why] ??= {})[p.st] = (R.notBy[why][p.st] ?? 0) + 1;
    if (why === 'BECAME A GUARD TAP' && R.list.length < LIST) R.list.push(`press @${p.t} (${p.st}, stick ${p.dir.map((v) => v.toFixed(2)).join(',')}, held ${p.hd}): ` + T.slice(p.t - 1, p.t + 11).map((q) => `${q.st}${q.pushed ? '>' : '.'}${q.down ? 'D' : ''}${q.bufD > 0 ? '*' : ''}${q.guard ? ' GUARD' : ''}`).join(' | '));
  }
  // the invariants, tick by tick: a roll with the stick at rest starts only for a released press, toward its direction - never with the button down
  for (const q of T) {
    if (!q.roll || q.pushed) continue;
    if (q.down) { R.heldRoll++; continue; }
    R.remembered++;
    let p = null; for (const c of rolls) { if (c.t <= q.t && q.t - c.t <= 13) p = c; }
    if (!p || !(p.dir[0] * q.roll[0] + p.dir[1] * q.roll[1] > 0.999)) R.wrongDir++;
  }
  return R;
}

const all = []; let bad = 0;
console.log(`whip_rollpress${BASE ? ' (rules of ' + BASE + ')' : ''}: ${N} presses a button, seeds ${SEEDS.join(' ')}`);
for (const sd of SEEDS) {
  const A = runMix(sd, false), B = runMix(sd, true); all.push(A, B);
  const tap = A.not['BECAME A GUARD TAP'] ?? 0, causes = Object.entries(A.not).map(([k, v]) => `${k} ${v} (${Object.entries(A.notBy[k]).map(([s, n]) => `${s} ${n}`).join(', ')})`).join(' · ');
  console.log(` seed ${sd} · taps: roll presses ${A.rollPresses}, with the stick pushed ${A.pushed} - rolled ${A.rolled}, did not roll ${A.pushed - A.rolled}: ${causes || '-'}`);
  console.log(`          rolls that started with the stick at rest: for a released press ${A.remembered} (toward another direction than its press: ${A.wrongDir}) · with the button down ${A.heldRoll}`);
  for (const l of A.list) console.log('     ' + l);
  console.log(`        · blocks: ${B.blockN} presses with the stick let go after 1-3 ticks and the button held 12-30 - rolled on the press tick (stick pushed, roll free: a roll by rule) ${B.blockRolledAtOnce} · rolled later while the stick was still pushed ${B.blockOther} · ended as the guard ${B.blockGuard} · rolls that started with the stick at rest and the button DOWN ${B.heldRoll} · remembered rolls ${B.remembered} (wrong direction ${B.wrongDir}) · roll presses that became a guard tap ${B.not['BECAME A GUARD TAP'] ?? 0}`);
  if (tap || (B.not['BECAME A GUARD TAP'] ?? 0) || A.heldRoll || B.heldRoll || A.wrongDir || B.wrongDir) bad++;
}
if (OUT) { fs.mkdirSync(OUT.replace(/\/[^/]*$/, '') || '.', { recursive: true }); fs.writeFileSync(OUT, JSON.stringify(all)); }
console.log(bad ? `whip_rollpress: FAIL in ${bad} of ${SEEDS.length} seeds (a roll press became a guard tap, a block became a roll, or a remembered roll went another way)` : 'whip_rollpress: PASS (no roll press with the stick pushed became a guard tap · no block became a roll · every remembered roll went the way of its press)');
process.exit(bad ? 1 : 0);
