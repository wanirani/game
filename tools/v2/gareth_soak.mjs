// GARETH (PIECE 4), no picture: random hands against the captain, the hunter and Bran, with falls and stolen health at any moment - does a state of his ever stick?   node tools/v2/gareth_soak.mjs [--seeds 200] [--secs 90]
//   A new part in the middle of a charge, a fall in the middle of anything, a call that ends before he arrives, the kneel, the knell. Exit 1 with the first cases.
const { Sim } = await import('../../src/v2/play/index.js');
const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i < 0 ? d : +process.argv[i + 1]; }, SEEDS = arg('seeds', 200), SECS = arg('secs', 90), DT = 1 / 60;
let seed = 1; const R = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }; Math.random = R;
const box = (x0, x1, z0, z1, y0, y1, solid) => ({ x0, x1, z0, z1, y0, y1, solid, walk: !solid });
const hall = () => ({ boxes: [box(0, 1200, 0, 1060, -40, 0, false), box(-60, 0, -60, 1120, -40, 900, true), box(1200, 1260, -60, 1120, -40, 900, true), box(0, 1200, -60, 0, -40, 900, true), box(0, 1200, 1060, 1120, -40, 900, true), box(525, 675, 525, 615, -20, 60, true), ...[[180, 180], [1020, 180], [180, 980], [1020, 980]].map(([x, z]) => box(x - 37, x + 37, z - 37, z + 37, -20, 400, true))],
  sprites: [], hookPoints: [], breakables: [], start: { x: 1050, z: 330, y: 0 }, sections: [], sunMarks: [['arena_n', 600, 880], ['arena_s', 600, 260]].map(([id, x, z]) => ({ id, x, z, r: 70, row: { does: 'charge' } })), spawns: [{ kind: 'gareth', x: 600, y: 0, z: 680, group: 'captain', wake: 'trigger', face: [0, -1] }] });
const bad = [], N = { falls: 0, claps: 0, parts: 0, kneels: 0, sent: 0, midCharge: 0, thrown: 0 }; let secs = 0;
for (let k = 1; k <= SEEDS; k++) {
  seed = k * 7919; const who = k % 3 === 0 ? 'bran' : 'kael', s = new Sim(hall(), { event: (n, a, b) => { if (n === 'shove' && b === 'thrown') N.thrown++; if (n === 'clasp') N.claps++; else if (n === 'boss.phase') { N.parts++; if (s.enemies[0].atk?.charge) N.midCharge++; } else if (n === 'kneel') N.kneels++; } }, { hero: who });
  s.setReliefs?.(true); s.setCallers(['sera', 'bran']); s.chooser.who = s.chooser.pick = 1; s.respawnAt(1050, 330, 0); s.hero.hpMax = s.hero.hp = 167; const e = s.enemies[0], D = e.def, I = { mx: 0, mz: 0 }; let still = 0, was = '', knelt = 0, die = false;
  const say = (t) => { if (bad.length < 12) bad.push(`seed ${k} ${who} ${s.time.toFixed(1)} s part ${s.cap?.part}: ${t} · ${e.state} ${e.atk?.id ?? '-'} ${e.phase ?? '-'} stagger ${e.stagger.toFixed(2)} open ${s.cap?.open.toFixed(2)} cd ${e.cd.toFixed(2)} hero ${s.hero.act}`); };
  for (let i = 0; i < SECS * 60; i++) {
    const h = s.hero, c = s.cap; secs += DT; if (!e.active && !h.dead && i % 40 === 0) s.wake(e);
    if (i % 12 === 0) { const a = R() * 6.283, to = R() < 0.5, d = Math.hypot(e.x - h.x, e.z - h.z) || 1; I.mx = to ? (e.x - h.x) / d : Math.cos(a); I.mz = to ? (e.z - h.z) / d : Math.sin(a); }
    I.attack = R() < 0.09; I.dash = R() < 0.015; I.guard = R() < 0.6 ? I.guard : R() < 0.35; I.jump = R() < 0.01; I.skill = R() < 0.008; I.bell = R() < 0.004; I.ult = R() < 0.002; if (R() < 0.01) h.reso = h.resoMax;
    if (!h.dead) { if (R() < 0.0006) { die = true; h.hp = 1; } else if (!die) h.hp = Math.max(h.hp, 60); }   // now and then he is let fall
    if (h.dead && die) { N.falls++; die = false; }
    if (R() < 0.004 && e.active && !(e.kneel > 0)) e.hp = Math.max(e.hp * 0.8, c.part === 1 ? D.locks[0] * D.hp : c.part === 2 ? D.locks[1] * D.hp : D.kneelAt * D.hp * (c.met >= 3 ? 1 : 3));
    s.update(DT, I);
    if (![e.x, e.z, e.y, e.hp, h.x, h.z, s.cap.open, s.cap.knee, e.stateT, e.glowT, e.kx].every(Number.isFinite)) { say('a number is gone'); break; }
    if (e.x < s.cap.x0 - 5 || e.x > s.cap.x1 + 5 || e.z < s.cap.z0 - 5 || e.z > s.cap.z1 + 5) { say(`out of the hall ${e.x | 0},${e.z | 0}`); break; }
    const st = e.state === 'dead' || e.dead ? 'dead' : `${e.state}|${e.atk?.id ?? ''}|${Math.round(e.x / 4)}|${Math.round(e.z / 4)}`; still = st === was && e.active && !(e.kneel > 0) && !h.dead && st !== 'dead' ? still + (h.act === 'ult' ? 0 : DT) : 0; was = st; if (still > 9) { say('he has stood in one state for 9 s'); break; }
    if (s.callFree && (s.cap.part !== 3 || e.kneel > 0 || h.dead === true && !e.active)) { say('Bran is free where he should not be'); break; }
    if (s.meet === e && e.state !== 'meet') { say('at the shield, but not in the state for it'); break; }
    if (e.state === 'attack' && s.cap.open > 0.05 && e.stateT > 0.1) { say('he strikes with his collar open'); break; }
    if (e.kneel > 0) { knelt += DT; if (s.cap.rim.state !== 0 || s.cap.fires.some((f) => f.on)) { say('his fires burn while he kneels'); break; } if (knelt > 14) { h.x = e.x + 50; h.z = e.z; s.knell(e); N.sent++; for (let j = 0; j < 300; j++) s.update(DT, {}); if (!e.dead && e.state !== 'dead') say('the long ring did not send him'); break; } } else if (knelt > 0.2 && e.state !== 'dead' && !e.dead && e.active) { say('he rose from his knee'); break; }
  }
}
console.log(`${SEEDS} seeds, ${(secs / 60).toFixed(0)} minutes: ` + Object.entries(N).map(([a, b]) => `${a} ${b}`).join(' · ')); for (const b of bad) console.log('FAIL ' + b); console.log(bad.length ? `FAIL ${bad.length}` : 'ALL OK'); process.exit(bad.length ? 1 : 0);
