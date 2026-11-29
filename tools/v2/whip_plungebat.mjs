// WHIP3 — what a plunge does to a bat at each height a bat is at (node, the real rules, no browser).   node tools/v2/whip_plungebat.mjs [--tree <a tree with src/v2/play>]
// A bat (KINDS.bat) hangs 96 px over the floor while it sleeps, circles the hero between 87 and 105 px when it is awake, rises to 114 px as it winds up its dive and
// comes down to 48 px at the bottom of the dive (enemies.js AI.bat); only a dying bat falls to the floor. The plunge strikes with a box that goes with the hero while he
// falls (moves.js: 24 px behind to 84 px ahead, 46 px to each side, from 50 px under his feet to 110 px over them; open from 0.06 s after the attack until he lands)
// and with a ring on landing (92 px around a point 18 px ahead, from 10 px under the floor to 90 px over it).
// The bat is held still at each height (asleep - it does not fly off) at three places; the plunge is pressed at 63 timings: jump held 3 / 6 / 30 ticks x attack
// 6 ... 26 ticks after the jump (the six latest presses after a short hop come when he has landed and are a first hit, not a plunge - they are left out).
// Nothing here is judged: it is the table for the owner's question "is that a miss?". Exit 0.
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const ROOT = arg('tree', new URL('../..', import.meta.url).pathname), { Sim, flatArena, KINDS, MOVES } = await import(ROOT + '/src/v2/play/index.js'), DT = 1 / 60;
const D = KINDS.bat, P = MOVES.plunge, low = D.hover + 18 - (D.hover - 30);
const HEIGHTS = [[D.hover + 18, 'the top of the wind-up of its dive'], [D.hover + 9, 'awake, circling (highest)'], [D.hover, 'ASLEEP, hanging · awake, circling (middle)'], [D.hover - 9, 'awake, circling (lowest)'], [Math.round((D.hover + low) / 2), 'half way down its dive'], [low, 'the bottom of its dive'], [0, 'on the floor (dying)']];
console.log(`whip_plungebat${process.argv.includes('--tree') ? ' (rules of ' + ROOT + ')' : ''}: the bat's body is ${D.hpx ?? '?'} px tall, radius ${D.r} · plunge box f ${P.box.f0}..${P.box.f1}, side ${P.box.side}, y ${P.box.y0}..${P.box.y1} from his feet, open from ${P.hit[0]} s · landing ring r ${P.land.r} around ${P.land.fwd} px ahead, y ${P.land.y0}..${P.land.y1} over the floor`);
console.log('   bat over the floor (px)   where a bat is at that height                    place            plunges   struck   by the box in the air   by the ring on landing   NOT struck');
for (const [f, r, place] of [[46, 0, '46 px ahead'], [0, 0, 'under him'], [80, 30, '80 ahead, 30 beside']]) for (const [hv, what] of HEIGHTS) {
  let n = 0, air = 0, ring = 0, miss = 0;
  for (const J of [3, 6, 30]) for (let A = 6; A <= 26; A++) {
    let got = null, plunged = false;
    const sim = new Sim(flatArena(900, 600, []), { hit: (e, dmg, mv) => { if (mv.id === 'plunge' && !got) got = sim.hero.plungeLand != null ? 'ring' : 'air'; }, attack: (h, mv) => { if (mv.id === 'plunge') plunged = true; } }), h = sim.hero; h.hp = h.hpMax = 1e6; h.dirX = 1; h.dirZ = 0;
    const e = sim.addEnemy({ kind: 'bat', x: h.x + f, z: h.z - r, active: false, wake: 'trigger' }); e.hp = e.hpMax = 99999; e.hover = hv; e.y = e.gy + hv;
    for (let t = 0; t < 20; t++) sim.update(DT, {});
    for (let i = 0; i < 90; i++) { sim.update(DT, { jump: i === 2, jumpHeld: i >= 2 && i < 2 + J, attack: i === 2 + A }); sim.stop = 0; }
    if (!plunged) continue;
    n++; if (got === 'air') air++; else if (got === 'ring') ring++; else miss++;
  }
  console.log(`   ${String(hv).padStart(5)}                     ${what.padEnd(46)}   ${place.padEnd(20)} ${String(n).padStart(3)}      ${String(air + ring).padStart(3)}        ${String(air).padStart(3)}                     ${String(ring).padStart(3)}                    ${String(miss).padStart(3)}`);
}
