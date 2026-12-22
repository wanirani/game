// WHIP lane, 2026-12-22 - NO LOST PRESS, and MASHING (node, the bare rules, no browser).  docs/v2/PLAY_API.md 1.1
//   node tools/v2/play_presses.mjs [--part table|mash] [--tree <a tree with src/v2/play>] [--v]        exit 1 when a line marked "judged" fails
// PART 1 - what he is doing x what is pressed. Every state is staged from its first tick; the press comes on every tick of it in turn. Told: the ticks from the press to the
//   first tick on which the answer is SEEN (the move, the roll, the guard, the jump, the hook or the call has started) - smallest / middle / largest - and the presses that got
//   no answer in 60 ticks. For a lost press: how EARLY it was = the ticks until a press of the same button would have been answered on its own tick. Judged: no press lost
//   that was at most 9 ticks (0.15 s; the tenth is 0.167) early. "never" = the state gives no such answer within 60 ticks whatever the tick (said, not judged).
// PART 2 - ten seconds of a hammering thumb against one body that does not strike back, rules only (the hit-stop runs as in the game): the plain combo at its best rhythm is 100 %.
//   Judged (the four hammerings of attack + roll, the stick at rest or toward him): over the five rhythms 85 ... 115 % of the plain combo on average and no rhythm outside 75 ... 120 %,
//   and the sweep (the roll attack) at most 8 times in the ten seconds. Not judged, printed: the stick held to the right or turning - he rolls away from the body, that is no fight;
//   and the jump with an attack one tick later.
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] ?? true : d; }, V = process.argv.includes('--v');
const ROOT = arg('tree', new URL('../..', import.meta.url).pathname), PART = arg('part', 'both'), { Sim, flatArena, TUNE, MOVES } = await import(ROOT + '/src/v2/play/index.js'), DT = 1 / 60; let bad = 0;
const rng = (s) => () => { s |= 0; s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const mid = (a) => (a.length ? [...a].sort((p, q) => p - q)[a.length >> 1] : NaN), J = (n) => Array.from({ length: n }, (_, i) => i);

if (PART !== 'mash') {
  // a state: how it is brought about (script of inputs from tick 0; at(sim, t): anything else), the press ticks tried, the test "is he still in it"
  const S = {
    'standing': { n: 20, from: 5 }, 'running': { n: 20, from: 5, run: true },
    'hit 1': { s: { 0: { attack: true } }, in: (h) => h.move?.id === 'c1' }, 'hit 2': { s: { 0: { attack: true }, 10: { attack: true } }, in: (h) => h.move?.id === 'c2' },
    'hit 3': { s: { 0: { attack: true }, 10: { attack: true }, 24: { attack: true } }, in: (h) => h.move?.id === 'c3' },
    'the sweep': { s: { 0: { dash: true, mx: 1 }, 8: { attack: true } }, in: (h) => h.move?.id === 'sweep' },
    'a roll': { s: { 0: { dash: true, mx: 1 } }, in: (h) => h.dashT > 0 }, 'rest after a roll': { s: { 0: { dash: true, mx: 1 } }, in: (h) => h.dashT <= 0 && h.rollCd > 0 },
    'rising': { s: { 0: { jump: true } }, hold: { jumpHeld: true }, in: (h) => !h.onGround && h.vy > 0 }, 'falling': { s: { 0: { jump: true } }, hold: { jumpHeld: true }, in: (h) => !h.onGround && h.vy <= 0 },
    'the plunge': { s: { 0: { jump: true }, 14: { attack: true } }, hold: { jumpHeld: true }, in: (h) => h.move?.id === 'plunge' },
    'the guard': { hold: { guard: true }, s: { 0: { dash: true } }, in: (h) => h.guard, n: 30 },
    'a parry': { hold: { guard: true }, s: { 0: { dash: true } }, at: (s, t) => { if (t === 4) s.hurtHero(5, -1, 0, { atk: { str: 'M' }, x: s.hero.x + 40, z: s.hero.z }); }, in: (h) => h.parryOk > 0 },
    'a stun': { at: (s, t) => { if (t === 1) s.hurtHero(5, -1, 0, { atk: { str: 'M' } }); }, in: (h) => h.hurtT > 0 },
    'the coil': { hold: { attackHeld: true }, until: 46, s: { 0: { attack: true } }, in: (h) => h.move?.id === 'whip' }, 'winding the coil': { hold: { attackHeld: true }, s: { 0: { attack: true } }, in: (h) => h.charging },
    'the hook': { s: { 0: { skill: true } }, ring: true, in: (h) => h.act === 'hook' }, 'the call': { s: { 0: { skill: true } }, in: (h) => h.act === 'call' },
  };
  const P = { attack: { i: { attack: true }, seen: (n) => n === 'attack' }, 'roll (stick)': { i: { dash: true }, stick: true, seen: (n) => n === 'roll' }, 'guard (no stick)': { i: { dash: true, guard: true }, hold: 6, seen: (n) => n === 'guardUp' }, jump: { i: { jump: true, jumpHeld: true }, hold: 8, seen: (n) => n === 'jump' }, skill: { i: { skill: true }, seen: (n, a, b, c) => (n === 'hook' && c === 'throw') || n === 'act' || (n === 'call' && c === 'start') } };
  const go = (st, press, at, ring) => {   // -> the ticks to the answer | -1 lost | null when he is not in the state on the tick before the press
    let t = -1, ans = -1; const sim = new Sim(flatArena(2000, 1500, []), { event: (n, a, b, c) => { if (at >= 0 && t >= at && ans < 0 && P[press].seen(n, a, b, c)) ans = t - at; } }), h = sim.hero;
    h.reso = 3; sim.caller ??= { id: 'sera' }; if (st.ring || ring) for (let k = -6; k <= 6; k++) sim.hookPoints.push({ id: 'r' + k, x: h.x + k * 300 + 200, y: 0, z: h.z, to: [h.x + k * 300 + 230, h.z] });
    for (t = 0; t < at + 61; t++) {
      if (t === at && !(st.in ? st.in(h) : t >= st.from)) return null;
      let q = { mx: st.run ? 1 : 0, mz: 0, ...(st.hold && t < (st.until ?? 1e9) && t < at ? st.hold : {}), ...(t < at ? st.s?.[t] ?? {} : {}) };
      const d = t - at; if (d >= 0) { q = { mx: st.run && !press.startsWith('guard') ? 1 : 0, mz: 0 }; if (P[press].stick && d < 30) q.mx = 1; if (d === 0) Object.assign(q, P[press].i); else if (d < (P[press].hold ?? 3)) { if (P[press].i.guard) q.guard = true; if (P[press].i.jumpHeld) q.jumpHeld = true; } }
      st.at?.(sim, t); h.hp = h.hpMax; if (press === 'skill') { h.reso = 3; if (t >= at - 0) h.callCd = h.act === 'call' ? h.callCd : 0; } sim.update(DT, q); sim.stop = 0; if (ans >= 0) return ans;
    }
    return -1;
  };
  console.log('PART 1 - ticks to the answer: smallest/middle/largest of the presses answered · LOST n of all (the least early of them, in ticks)' + (arg('tree', null) ? '   tree ' + ROOT : ''));
  console.log('  ' + 'he is ...'.padEnd(20) + Object.keys(P).map((p) => p.padEnd(27)).join(''));
  for (const s in S) {
    let row = '  ' + s.padEnd(20);
    for (const p in P) {
      const r = new Map(); for (let at = 1; at < (S[s].n ? S[s].n + 5 : 110); at++) { const v = go(S[s], p, at, p === 'skill' && s === 'the hook'); if (v !== null) r.set(at, v); }
      const all = [...r.keys()], lost = all.filter((a) => r.get(a) < 0), okv = all.filter((a) => r.get(a) >= 0).map((a) => r.get(a)); if (!all.length) { row += '(not staged)'.padEnd(27); continue; }
      // the first tick on which a press is answered at once: the press ticks go on past the end of the state (the script goes on without a press)
      const late = (a) => { for (let q = a + 1; q <= a + 60; q++) { const st = { ...S[s], in: () => true, from: 0 }; const v = go(st, p, q, false); if (v === 0) return q - a; } return 61; };
      const early = lost.map(late), least = early.length ? Math.min(...early) : 0, fail = early.filter((e) => e <= 9).length;
      const never = !okv.length && least > 60; if (fail) bad++;
      row += (`${okv.length ? `${Math.min(...okv)}/${mid(okv)}/${Math.max(...okv)}` : '-'}${lost.length ? `  ${fail ? 'LOST' : 'lost'} ${lost.length} of ${all.length} (${least > 60 ? 'never' : least})` : ''}`).padEnd(27);
      if (V && fail) console.log(`      ${s} · ${p}: lost on ticks ${lost.map((a, i) => `${a}(${early[i]})`).join(' ')}`);
    }
    console.log(row);
  }
  console.log(`  judged: a press at most 9 ticks (0.15 s) early is lost in ${bad} of the cells above`);
}

if (PART !== 'table') {
  const T = 600, st0 = [['stick at rest', () => [0, 0]], ['stick toward him', (h, e) => { const d = Math.hypot(e.x - h.x, e.z - h.z) || 1; return [(e.x - h.x) / d, (e.z - h.z) / d]; }], ['stick held right', () => [1, 0]], ['stick turning', (h, e, t) => [Math.cos(t / 23), Math.sin(t / 23)]]];
  const run = (kind, f, stick, seed = 1) => {
    Math.random = rng(seed); let dmg = 0, hits = 0, last = -1, gap = 1e9, swings = {}; const mv = {}, sim = new Sim(flatArena(900, 700, [{ kind, x: 70, z: 0, active: true }]), { hit: (e, d, m) => { dmg += d; hits++; mv[m.id] = (mv[m.id] ?? 0) + 1; }, attack: (h, m) => { swings[m.id] = (swings[m.id] ?? 0) + 1; } }), h = sim.hero, e = sim.enemies[0], R = rng(seed + 99); let guard = 0, ifr = 0;
    for (let t = 0; t < T; t++) { e.hp = e.hpMax = 1e6; e.cd = 99; e.stun = Math.max(e.stun, 0.1); h.hp = h.hpMax; const [mx, mz] = stick(h, e, t), q = { mx, mz, ...f(t, R) }; if (q.dash) guard = 3; if (guard-- > 0) q.guard = true; sim.update(DT, q); if (h.ifr > 0) ifr++; }
    return { dmg, hits, mv, swings, ifr: ifr / T };
  };
  const SETS = {
    'attack': (n) => (t) => ({ attack: t % n === 0 }), 'attack + roll on one tick': (n) => (t) => ({ attack: t % n === 0, dash: t % n === 0 }), 'attack, roll half a beat later': (n) => (t) => ({ attack: t % n === 0, dash: t % n === (n >> 1) }),
    'two thumbs, no rhythm': (n) => (t, R) => ({ attack: R() < 1 / n, dash: R() < 1 / n }), 'attack twice, then roll': (n) => (t) => ({ attack: t % (3 * n) === 0 || t % (3 * n) === n, dash: t % (3 * n) === 2 * n }), 'jump, attack one tick later': (n) => (t) => ({ jump: t % n === 0, jumpHeld: t % n < 4, attack: t % n === 1 }),
  };
  const avg = (kind, f, s) => { let d = 0, h = 0, i = 0; const m = {}; for (let k = 1; k <= 6; k++) { const r = run(kind, f, s, k * 17); d += r.dmg / 6; h += r.hits / 6; i += r.ifr / 6; for (const x in r.mv) m[x] = (m[x] ?? 0) + r.mv[x] / 6; } return { d, h, i, m }; };
  for (const [kind, what] of [['dummy', 'a body that is hardly pushed'], ['skeleton_soldier', 'a skeleton soldier (pushed as in play)']]) {
    let best = 0; const base = {}; for (const [sn, s] of st0) for (const n of [4, 6, 8, 10, 12]) { const r = avg(kind, SETS.attack(n), s); base[sn + n] = r.d; best = Math.max(best, r.d); }
    console.log(`PART 2 - ${what}: damage in 10 s, % of the plain combo in the same rhythm (its own row: damage)   [hits · share of the time he cannot be hurt]`);
    for (const set in SETS) for (const [sn, s] of st0) { let row = `  ${set.padEnd(32)}${sn.padEnd(18)}`, sum = 0, lo = 1e9, hi = 0, sw = 0; for (const n of [4, 6, 8, 10, 12]) { const r = avg(kind, SETS[set](n), s), k = 100 * r.d / base[sn + n]; row += (set === 'attack' ? `${r.d.toFixed(0)} [${r.h.toFixed(0)}]` : `${k.toFixed(0)} % [${r.h.toFixed(0)} · ${(100 * r.i).toFixed(0)}%]`).padEnd(18); sum += k / 5; lo = Math.min(lo, k); hi = Math.max(hi, k); sw = Math.max(sw, r.m.sweep ?? 0); if (V && n === 6) row += JSON.stringify(Object.fromEntries(Object.entries(r.m).map(([a, b]) => [a, +b.toFixed(1)]))) + ' '; } if ((set.includes('roll') || set.includes('thumbs')) && (sn === 'stick at rest' || sn === 'stick toward him')) { const f = sum < 85 || sum > 115 || lo < 75 || hi > 120 || sw > 8; if (f) bad++; row += `  mean ${sum.toFixed(0)} %, sweeps ${sw.toFixed(1)}${f ? '  <- FAIL' : ''}`; } console.log(row); }
  }
}
console.log(`play_presses: ${bad ? 'FAIL (' + bad + ')' : 'PASS'}`); process.exit(bad ? 1 : 0);
