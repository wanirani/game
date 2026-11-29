// WHIP lane — the hook under a ring while an elite strikes: every skill press and what became of it (node, the real rules, no browser, seeded).
//   node tools/v2/whip_hookpress.mjs [--mix both|lane|page] [--n 1000] [--seed 7] [--base <tree with src/v2/play>] [--kind gravekeeper_armor] [--list 12] [--out <file.json>]
// The hero stands 120 px from a whip ring, a grave-keeper (awake, never falling) beside him. One skill press after another; before some of them another press:
//   lane  every 20-59 ticks; in a third of the cases an attack, a jump or a roll 0-5 ticks before the skill press          (the build lane's mix)
//   page  every 4-33 ticks; before five of six presses an attack (x 3), a jump or a roll 0-14 ticks before the skill press   (the verifier's page mix)
// The hero's health is kept up; after every press he is set back to his spot. WHIP3 (2026-11-29): the three steps of a hook are counted apart -
//   thrown (the act began, event hook 'throw') · caught (the lash latched on the ring, event hook 'latch') · landed (event hook 'land')
// and every press that did not catch gets its cause:
//   hit before the throw      the hero was struck while the press was still carried (a press never fires across a hit - PLAY_API 1.1)
//   knocked out of the throw  the hook was thrown and a blow took it out of his hand before it latched (WHIP3 forbids this: untouchable from the throw's first tick)
//   ran out                   the press waited longer than the buffer (0.19 s) plus its hold (0.35 s in a roll, a stun, the air, an open hit window)
//   no ring on the free tick  the ring was out of reach on the tick the press was spent
//   taken by a newer press    a later press of another button took its place
// Exit 1: caught under 95 % in a mix that ran, a press knocked out of the throw, or a loss without a cause.
import fs from 'node:fs';
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const N = Number(arg('n', 1000)), SEED = Number(arg('seed', 7)), BASE = arg('base', null), KIND = arg('kind', 'gravekeeper_armor'), LIST = Number(arg('list', 12)), MIXARG = arg('mix', 'both'), OUT = arg('out', null), ROOT = new URL('../..', import.meta.url).pathname;
const P = await import((BASE ?? ROOT) + '/src/v2/play/index.js'), { Sim, flatArena } = P, DT = 1 / 60, realRandom = Math.random;
const CAUSES = ['hit before the throw', 'knocked out of the throw', 'ran out', 'no ring on the free tick', 'taken by a newer press'];

function runMix(MIX) {
  let seed = SEED >>> 0; const rnd = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  Math.random = rnd;
  const X0 = 0, Z0 = 0, ev = []; let tick = 0;
  const sim = new Sim(flatArena(900, 700, [{ kind: KIND, x: X0 + 70, z: Z0 + 30, active: true }]), { event: (n, a, b, c) => { if (n === 'heroHurt') ev.push([tick, 'hurt']); else if (n === 'hook') ev.push([tick, c]); else if (n === 'act' && b === 'call') ev.push([tick, 'call']); else if (n === 'deny') ev.push([tick, 'deny:' + c]); } });
  sim.hookPoints.push({ id: 'r1', x: X0 + 120, y: 0, z: Z0, to: [X0 + 320, Z0 + 40] });
  const foe = sim.enemies[0], h0 = () => sim.hero;
  const home = () => { const h = h0(); h.x = X0; h.z = Z0; h.y = 0; h.vx = h.vz = h.vy = 0; h.onGround = true; h.act = null; h.move = null; h.dashT = 0; h.hurtT = 0; h.ifr = 0; h.rollCd = 0; h.charging = false; h.dirX = 1; h.dirZ = 0; sim.dropPresses(); foe.x = X0 + 70; foe.z = Z0 + 30; };
  const state = (h) => (h.dead ? 'dead' : h.hurtT > 0 ? 'stunned' : h.act ? 'act:' + h.act : h.dashT > 0 ? 'rolling' : h.move ? 'move:' + h.move.id : !h.onGround ? 'air' : 'free');
  const step = (inp) => { const h = h0(); h.hp = h.hpMax; foe.hp = foe.hpMax = 99999; sim.stop = 0; sim.update(DT, inp); sim.stop = 0; tick++; if (h0().act === null && Math.hypot(h0().x - X0, h0().z - Z0) > 150 && h0().onGround && !(h0().hurtT > 0) && !(h0().dashT > 0)) home(); };
  home(); for (let i = 0; i < 30; i++) step({});
  const presses = [];
  for (let i = 0; i < N; i++) {
    const gap = MIX === 'page' ? 4 + Math.floor(rnd() * 30) : 20 + Math.floor(rnd() * 40); for (let k = 0; k < gap; k++) step({});
    let pre = null, d = 0;
    if (MIX === 'page') { pre = ['none', 'attack', 'attack', 'attack', 'jump', 'roll'][Math.floor(rnd() * 6)]; d = Math.floor(rnd() * 15); if (pre === 'none') pre = null; }
    else { pre = rnd() < 0.34 ? ['attack', 'jump', 'roll'][Math.floor(rnd() * 3)] : null; d = Math.floor(rnd() * 6); }
    if (pre) { step(pre === 'attack' ? { attack: true } : pre === 'jump' ? { jump: true, jumpHeld: true } : { mx: 1, mz: 0, dash: true }); for (let k = 0; k < d; k++) step(pre === 'jump' ? { jumpHeld: k < 2 } : pre === 'roll' ? { mx: k < 2 ? 1 : 0 } : {}); }
    const h = h0(), p = { t: tick, st: state(h), lit: h.hookId != null, pre, d, thrown: -1, latch: -1, land: -1, hurt: -1, why: null, trace: [] };
    ev.length = 0;
    // one line per tick after the press: the state, * = the press is still carried, ! = no ring in reach, H = a blow landed in this tick
    let lostAt = -1, lostHurt = false, lostRing = true, seen = 0;
    const note = () => { const q = h0(); let hurtNow = false; for (; seen < ev.length; seen++) { const e = ev[seen], k = e[0] - p.t; if (e[1] === 'throw' && p.thrown < 0) p.thrown = k; else if (e[1] === 'latch' && p.latch < 0) p.latch = k; else if (e[1] === 'land' && p.land < 0) p.land = k; else if (e[1] === 'hurt') { hurtNow = true; if (p.hurt < 0) p.hurt = k; } }
      const carried = q.bufS > 0; if (p.thrown < 0 && !carried && lostAt < 0) { lostAt = p.trace.length; lostHurt = hurtNow; lostRing = q.hookId != null; }
      p.trace.push(`${state(q)}${carried ? '*' : ''}${q.hookId == null ? '!' : ''}${hurtNow ? 'H' : ''}`); };
    step({ skill: true }); note();
    for (let k = 0; k < 110; k++) { if (p.land >= 0) break; if (p.thrown >= 0 && !h0().act && k > p.thrown + 2) break; step({}); note(); }
    if (p.lit && p.latch < 0) p.why = p.thrown >= 0 ? (p.hurt >= p.thrown ? 'knocked out of the throw' : 'other: thrown, no latch, no blow') : lostAt < 0 ? 'other: still carried after 110 ticks' : lostHurt ? 'hit before the throw' : !lostRing ? 'no ring on the free tick' : 'ran out';
    presses.push(p);
    if (h0().act === 'hook') { for (let k = 0; k < 60 && h0().act; k++) step({}); }
    home(); for (let k = 0; k < 8; k++) step({});
  }
  Math.random = realRandom;
  const lit = presses.filter((q) => q.lit), thrown = lit.filter((q) => q.thrown >= 0), caught = lit.filter((q) => q.latch >= 0), landed = lit.filter((q) => q.land >= 0), by = {}, why = {}, waits = {};
  for (const q of lit) { const B = (by[q.st] ??= { n: 0, thrown: 0, caught: 0, in12: 0 }); B.n++; if (q.thrown >= 0) { B.thrown++; if (q.thrown <= 12) B.in12++; const w = q.thrown === 0 ? '0' : q.thrown <= 12 ? '1-12' : q.thrown <= 20 ? '13-20' : '21+'; waits[w] = (waits[w] ?? 0) + 1; } if (q.latch >= 0) B.caught++; else { const k = q.why; (why[k] ??= { n: 0, by: {} }).n++; why[k].by[q.st] = (why[k].by[q.st] ?? 0) + 1; } }
  const pc = (a) => (a / lit.length * 100).toFixed(1), in12 = thrown.filter((q) => q.thrown <= 12).length, knocked = why['knocked out of the throw']?.n ?? 0, other = Object.keys(why).filter((k) => !CAUSES.includes(k));
  console.log(`whip_hookpress${BASE ? ' (rules of ' + BASE + ')' : ''} · mix ${MIX}: ${N} skill presses under the ring, ${KIND} striking (seed ${SEED}) · the ring was lit at ${lit.length} of them`);
  console.log(`  thrown ${thrown.length} (${pc(thrown.length)} %) · CAUGHT ${caught.length} (${pc(caught.length)} %) · landed ${landed.length} (${pc(landed.length)} %) · thrown within 12 rule ticks ${in12} (${pc(in12)} %) · wait in rule ticks ${JSON.stringify(waits)} · longest ${Math.max(-1, ...thrown.map((q) => q.thrown))}`);
  console.log('  by the hero\'s state at the press (thrown / caught / thrown within 12 ticks, of presses): ' + Object.entries(by).map(([k, v]) => `${k} ${v.thrown}/${v.caught}/${v.in12} of ${v.n}`).join(' · '));
  console.log(`  not caught: ${lit.length - caught.length} - ` + (CAUSES.concat(other).map((k) => `${k} ${why[k]?.n ?? 0}${why[k] ? ' (' + Object.entries(why[k].by).map(([s, n]) => `${s} ${n}`).join(', ') + ')' : ''}`).join(' · ')));
  const miss = lit.filter((q) => q.latch < 0);
  for (const q of miss.slice(0, LIST)) console.log(`    press @${q.t} (${q.st}${q.pre ? ', ' + q.pre + ' ' + q.d + ' ticks before' : ''}) ${q.why}: ${q.trace.slice(0, 40).join(' ')}`);
  const bad = []; if (caught.length / lit.length < 0.95) bad.push(`caught ${pc(caught.length)} % is under 95 %`); if (knocked > 0) bad.push(`${knocked} press(es) knocked out of the throw`); if (other.length) bad.push(`loss without a cause: ${other.join(', ')}`);
  console.log(`  ${bad.length ? 'FAIL ' + bad.join(' · ') : 'PASS caught ' + pc(caught.length) + ' % (95 % asked), knocked out of the throw 0, every loss has its cause'}`);
  return { mix: MIX, n: N, lit: lit.length, thrown: thrown.length, caught: caught.length, landed: landed.length, in12, by, why, bad, miss: miss.map((q) => ({ t: q.t, st: q.st, pre: q.pre, d: q.d, thrown: q.thrown, hurt: q.hurt, why: q.why, trace: q.trace })) };
}

const res = (MIXARG === 'both' ? ['lane', 'page'] : [MIXARG]).map(runMix), bad = res.flatMap((r) => r.bad.map((b) => `${r.mix}: ${b}`));
if (OUT) { fs.mkdirSync(OUT.replace(/\/[^/]*$/, '') || '.', { recursive: true }); fs.writeFileSync(OUT, JSON.stringify({ seed: SEED, kind: KIND, base: BASE, mixes: res })); }
console.log(bad.length ? `whip_hookpress: FAIL - ${bad.join(' · ')}` : `whip_hookpress: PASS (${res.map((r) => `${r.mix} caught ${(r.caught / r.lit * 100).toFixed(1)} %`).join(' · ')})`);
process.exit(bad.length ? 1 : 0);
