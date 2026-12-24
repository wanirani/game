// BALANCE: three model players on touch - BEGINNER · USUAL · GOOD. Pure (no imports, no globals): used by tools/v2/balance3d.mjs (Node) and injected into the real page (balance3d_page.mjs).
//   const pl = makePlayer('usual', rng, { bell, call });   each rule tick (also during hit-stop: a thumb does not stop):   pl.think(sim, inp, seen)
//   seen(o) -> is the thing (enemy or shot: x, y, z) inside the picture. inp gets { mx, mz, attack, attackHeld, dash, guard, skill, bell, bellHeld, jump, ult }
// How a player answers a wound-up blow: he notices it with probability `p`, `rt` seconds after the tell began (never if the enemy is outside the picture). With `wait` he holds his
// answer for the right moment (spread `sd`), else he answers at once - a roll that is too early ends before the blow. What he does: guard (parry when it falls in the window), roll, bell.
export const SKILL = {
  beginner: { p: 0.33, learn: 18, rt: [0.45, 0.6], wait: 0.1, sd: 0.11, guard: 0.4, wrong: 0.3, tap: [0.17, 0.3], mash: true, back: 0.12, bellGhost: 0.12, bellBoss: 0.15, call: 0.1, hold: 0.55, aim: 0.3, restAt: 0.45, brk: 0.35, buy: 0.5, kneel: [1.5, 4], breather: 0 },
  usual: { p: 0.6, learn: 7, rt: [0.3, 0.4], wait: 0.55, sd: 0.08, guard: 0.45, wrong: 0.08, tap: [0.19, 0.3], mash: false, back: 0.55, bellGhost: 0.5, bellBoss: 0.45, call: 0.5, hold: 0.4, aim: 0.14, restAt: 0.8, brk: 0.55, buy: 0.8, kneel: [0.8, 2], breather: 0.5 },
  good: { p: 0.85, learn: 2, rt: [0.22, 0.28], wait: 0.9, sd: 0.045, guard: 0.6, wrong: 0, tap: [0.2, 0.27], mash: false, back: 0.9, bellGhost: 0.9, bellBoss: 0.85, call: 0.9, hold: 0.3, aim: 0.07, restAt: 0.95, brk: 0.7, buy: 1, kneel: [0.4, 1], breather: 0.7 },
};
export function makePlayer(name, R, can = {}) {
  const C = SKILL[name], P = new Map(), dt = 1 / 60;
  const u = (a, b) => a + (b - a) * R(), g = () => (R() + R() + R() + R() - 2) * 0.866;   // about a normal with sd 0.5 .. x2 below
  let t = 0, tapT = 0, down = 0, act = null, actT = 0, goal = 0, lastHp = 100, shy = 0, knT = -1, ghostT = 0, blocked = 0, dirA = 0, dirT = 0, stuck = 0, lx = 0, lz = 0, esc = 0, escS = 1, circ = 1, jumpT = 0;
  const me = { cfg: C, answered: 0, missed: 0, walk: 0, wait: 0, ticks: 0, intent: '' };
  const reachOf = (a) => (a.iron !== undefined ? a.iron + 18 + (a.lunge ?? 0) : a.box ? a.box.f1 + (a.lunge ?? 0) : a.radius ? a.radius.r + a.radius.fwd + (a.lunge ?? 0) : a.arc ? a.arc.r : a.pulse ? a.pulse.r : 0);
  const stones = (sim) => (me.stones ??= sim.W.boxes.filter((b) => b.solid && !b.walk && b.y1 - sim.hero.y > 40 && b.x0 > sim.cap.x0 + 60 && b.x1 < sim.cap.x1 - 60 && b.z0 > sim.cap.z0 + 60 && b.z1 < sim.cap.z1 - 60));   // the anvil and the pillars of the captain's hall
  me.blockedHit = () => { blocked++; };
  me.plan = (e) => P.get(e);
  me.think = (sim, inp, seen) => {
    const h = sim.hero, E = sim.enemies; t += dt; me.ticks++;
    inp.mx = inp.mz = 0; inp.attack = inp.dash = inp.guard = inp.skill = inp.bell = inp.bellHeld = inp.jump = inp.ult = false; inp.attackHeld = false; me.intent = '';
    if (h.dead) { P.clear(); act = null; knT = -1; return; }
    if (h.hp < lastHp - 0.5 && C.breather && R() < C.breather && h.hp < h.hpMax * 0.35) shy = u(0.6, 1.4);
    lastHp = h.hp; shy -= dt; tapT -= dt; dirT -= dt; if (dirT <= 0) { dirT = u(0.3, 0.7); dirA = g() * C.aim; }
    // the kneeling queen: walk up, ring long
    let boss = null; for (const e of E) if (e.def.boss && !e.dead && e.state !== 'dead' && !(e.fled && e.alpha < 0.2)) boss = e;
    if (boss && boss.kneel > 0) {
      if (knT < 0) knT = t + u(C.kneel[0], C.kneel[1]);
      if (h.act === 'ring') { inp.bell = false; inp.bellHeld = true; me.intent = 'ring'; return; }
      const d = Math.hypot(boss.x - h.x, boss.z - h.z);
      if (d > 140) { const w = can.path ? can.path(h, boss) : null, x = (w ? w[0] : boss.x) - h.x, z = (w ? w[1] : boss.z) - h.z, l = Math.hypot(x, z) || 1; inp.mx = x / l; inp.mz = z / l; if (w && w[2] && h.onGround) inp.jump = true; me.walk++; } else if (t > knT) { inp.bell = true; inp.bellHeld = true; }
      me.intent = 'ring'; return;
    }
    knT = -1;
    // ── what is coming: every new wound-up attack and every shot gets one plan ──
    for (const [k, q] of P) if (q.gone(sim)) P.delete(k);
    for (const e of E) {
      if (e.state !== 'attack' || !e.atk || e.phase === 'recover' || e.dead) continue;
      const a = e.atk; if (a.dance || a.bloom || a.bind) continue;   // (what lies on the floor away from her is answered below: FLOOR)
      if (a.shot || a.summon) { if (!(a.bell || a.kind === 'cast')) continue; if (a.summon || a.shot) continue; }
      const key = e, was = P.get(e); if (was && was.a === a && e.stateT >= was.st) { was.st = e.stateT; continue; }
      const d = Math.hypot(e.x - h.x, e.z - h.z), R0 = reachOf(a); if (d > R0 + 90) continue;
      if (seen && !seen(e)) continue;   // (looked at again on the next tick: he sees it when it comes into the picture)
      const st = e.stateT, brk = a.guard === 'break', ok = R() < (a.charge && sim.cap && can.ways !== false ? Math.min(0.95, C.p + 0.25) : C.p);   // (the red lane of the captain lies there for more than a second)
      let what = 'none', from = -1; const at = t + u(C.rt[0], C.rt[1]);
      if (ok) {
        me.answered++;
        if (a.bell && can.bell && R() < C.bellBoss) { what = 'bell'; }
        else if (a.pulse) what = 'leave';
        else { what = R() < C.guard ? 'guard' : 'roll'; if (what === 'guard' && brk && R() >= C.wrong) what = 'roll'; if (what === 'guard' && !brk && a.guard === 'chip' && R() < C.back * 0.5) what = 'roll'; }
        if (R() < C.wait && what !== 'bell' && what !== 'leave') { from = a.windup - (what === 'guard' ? 0.11 : 0.13) + g() * 2 * C.sd; }   // (on the enemy's own clock: a hit-stop holds his arm too)
      } else me.missed++;
      // BALANCE 5: THE CAPTAIN'S CHARGE has three answers, and he knows all three as far as his `back` and `guard` go: a stone behind him in the lane (he steps out of it and lets him run), Bran (a cell or a half sun), the parry at the last moment
      if (ok && a.charge && sim.cap && can.bran && sim.kit.id === 'kael' && can.ways !== false) {
        const L = [e.dirX, e.dirZ], lies = (b) => { const x = (b.x0 + b.x1) / 2 - e.x, z = (b.z0 + b.z1) / 2 - e.z, f = x * L[0] + z * L[1], l = Math.abs(z * L[0] - x * L[1]); return f > d + 20 && f < 860 && l < Math.min(b.x1 - b.x0, b.z1 - b.z0) / 2 + 10; }, call = (h.reso >= 1 || sim.chooser?.free) && h.callCd <= 0.4;
        const only = can.only;   // (--only stone|parry|bran: he knows one answer, the others he only dodges)
        if (only === 'stone' ? stones(sim).some(lies) : only === undefined && stones(sim).some(lies) && R() < C.back) { what = 'lane'; from = -1; } else if (call && (only === undefined || only === 'bran') && R() < 0.35 + C.call * 0.6) { what = 'bran'; from = 0.3 + 0.4 * R(); } else if (only === 'parry' || (only === undefined && R() < C.guard)) { what = 'guard'; from = a.windup + Math.max(0, d - 66) / 760 - 0.1 + g() * 2 * C.sd; } else { what = 'roll'; from = a.windup - 0.1 + g() * 2 * C.sd; }
      }
      P.set(key, { e, a, st, what, at, from, calm: from > 0 && R() < C.wait, end: a.windup - st + a.strike + t + 0.05, done: false, gone: () => e.dead || e.state !== 'attack' || e.atk !== a || e.phase === 'recover', side: R() < 0.5 ? 1 : -1, back: R() < C.back });
    }
    for (const s of sim.shots) {
      if (s.dead || s.friendly || P.has(s)) continue; if (seen && !seen(s)) continue;
      const dx = h.x - s.x, dz = h.z - s.z, v = Math.hypot(s.vx, s.vz) || 1, along = (dx * s.vx + dz * s.vz) / v, off = Math.abs(dx * s.vz - dz * s.vx) / v; if (along < 0 || off > 46 || along > 420) continue;
      const ok = R() < C.p + 0.1, eta = along / v; let at = t + u(C.rt[0], C.rt[1]); const what = !ok ? 'none' : R() < C.guard ? 'guard' : 'side';
      if (what === 'guard' && R() < Math.max(0.4, C.wait)) at = Math.max(at, t + eta - 0.2 + g() * 2 * C.sd);
      if (ok) me.answered++; else me.missed++;
      P.set(s, { s, what, at, end: t + eta + 0.12, done: false, gone: () => s.dead || s.friendly, side: R() < 0.5 ? 1 : -1 });
    }
    // ── FLOOR (PIECE 2, the bride): circles that somebody laid away from himself. Each is noticed or not, once; one that is noticed is walked out of (rolled out of when it is late), and not walked into ──
    let fx = 0, fz = 0, flo = 0; me.wet = null;
    if (sim.markN > 0 && h.act !== 'ring') {
      const N = me.floor ??= new Map(), M = []; for (const m of sim.marks) {
        if (!m.on || m.n < 0 || m.phase > 2) continue; let q = N.get(m.seq); if (!q) { q = { ok: R() < C.p + 0.12, at: t + u(C.rt[0], C.rt[1]) }; N.set(m.seq, q); if (q.ok) me.answered++; else me.missed++; if (N.size > 60) N.delete(N.keys().next().value); }
        if (q.ok && t >= q.at) M.push(m);
      }
      const left = (m) => (m.phase === 0 ? m.wait - m.t + m.tell : m.phase === 1 ? m.tell - m.age : 0), hot = (x, z, w) => { let n = 0; for (const m of M) if (left(m) < w && Math.hypot(x - m.x, z - m.z) < m.r + 24) n++; return n; };
      if (M.length) { me.wet = (x, z) => hot(x, z, 0.75) > 0;
        if (hot(h.x, h.z, 0.75)) { let best = 1e9; for (let k = 0; k < 16; k++) { const a = k * Math.PI / 8, c = Math.cos(a), s = Math.sin(a); let d = 30; while (d < 300 && (hot(h.x + c * d, h.z + s * d, 0.75) || (sim.clearLine && !sim.clearLine(h.x, h.z, h.x + c * (d + 20), h.z + s * (d + 20), h.y + 56)))) d += 30; if (d < best) { best = d; fx = c; fz = s; } } let w = 9; for (const m of M) if (Math.hypot(h.x - m.x, h.z - m.z) < m.r + 24) w = Math.min(w, left(m)); flo = best < 300 ? (w < 0.3 && best > 55 ? 2 : 1) : 0; } }
      if (flo && h.hurtT <= 0 && !h.act && !(act && act.what === 'guard')) { inp.mx = fx; inp.mz = fz; if (flo === 2 && h.rollCd <= 0 && R() < 0.35) inp.dash = true; me.intent = 'floor'; return; }
    }
    // ── PIECE 4, the captain's floor: the rings of the anvil are jumped, the burning line and the burning rim are left (how surely = `p`, `back`; a beginner sees the fire as well, but later) ──
    if (sim.cap && boss && h.hurtT <= 0 && !h.act) { const c = sim.cap;
      if (can.ways !== false && can.bran && c.part < 3 && c.e.state !== 'attack' && c.backT > 0.1 && c.backT < 1.3) {   // he steps back: that is the sign of the charge. Who knows it puts a stone behind himself
        if (me.backed !== c.count) { me.backed = c.count; me.lure = R() < C.back * 0.6; } if (me.lure) { let b = null, bd = 420; for (const q of stones(sim)) { const x = (q.x0 + q.x1) / 2, z = (q.z0 + q.z1) / 2, k = Math.hypot(c.e.x - x, c.e.z - z) || 1, w = Math.max(q.x1 - q.x0, q.z1 - q.z0) / 2 + 70, px = x + (c.e.x - x) / k * w, pz = z + (c.e.z - z) / k * w, n = Math.hypot(px - h.x, pz - h.z); if (k > w + 120 && n < bd) { bd = n; b = [px, pz]; } } if (b !== null && bd > 16) { inp.mx = (b[0] - h.x) / bd; inp.mz = (b[1] - h.z) / bd; me.walk++; me.intent = 'lure'; return; } } }
      for (const q of c.rings) if (q.on && !q.hit) { if (q.seen !== c.count) { q.seen = c.count; q.ok = R() < C.p + 0.15; q.lead = 45 + g() * 90 * C.sd * 4; } const r = Math.hypot(h.x - c.ax, h.z - c.az); if (q.ok && r - q.r > 8 && r - q.r < q.lead && h.onGround) { inp.jump = true; me.intent = 'ring'; return; } }
      for (const q of c.fires) if (q.on && q.t > C.rt[0]) { const x = h.x - q.x, z = h.z - q.z, f = x * q.dx + z * q.dz, l = z * q.dx - x * q.dz; if (f > -10 && f < q.len + 10 && Math.abs(l) < q.half + 24) { const k = l < 0 ? -1 : 1; inp.mx = -q.dz * k; inp.mz = q.dx * k; me.intent = 'floor'; return; } }
      if (c.rim.state > 0) { const m = 90 + 20 + 40 * C.back, ax = h.x < c.x0 + m ? 1 : h.x > c.x1 - m ? -1 : 0, az = h.z < c.z0 + m ? 1 : h.z > c.z1 - m ? -1 : 0; me.edge = ax || az ? (me.edge ?? 0) + dt : 0; if (me.edge > C.rt[0] * 0.6 && (ax || az) && !(act && act.what === 'guard')) { const w = can.path ? can.path(h, { x: h.x + ax * 260, z: h.z + az * 260 }) : null, x = w ? w[0] - h.x : ax, z = w ? w[1] - h.z : az, l = Math.hypot(x, z) || 1; inp.mx = x / l; inp.mz = z / l; me.intent = 'floor'; return; } }
    }
    // ── the answer whose time has come ──
    if (act) {
      actT -= dt;
      if (act.what === 'guard') { inp.guard = true; me.intent = 'guard'; if (actT <= 0) act = null; return; }
      if (act.what === 'lane') { const e = act.e, l = Math.abs((h.z - e.z) * e.dirX - (h.x - e.x) * e.dirZ), past = (h.x - e.x) * e.dirX + (h.z - e.z) * e.dirZ < -20; if (e.state !== 'attack' || e.phase === 'recover' || past || actT <= 0) act = null; else if (l < 96) { inp.mx = act.x; inp.mz = act.z; } me.intent = 'lane'; return; }   // (out of the red lane, and he stays out of it until the captain is past)
      if (act.what === 'roll') { inp.mx = act.x; inp.mz = act.z; if (actT <= 0) act = null; me.intent = 'roll'; return; }
      if (act.what === 'side' || act.what === 'leave') { inp.mx = act.x; inp.mz = act.z; if (act.what === 'leave') { const e = act.q.e, d = Math.hypot(h.x - e.x, h.z - e.z) || 1; inp.mx = (h.x - e.x) / d; inp.mz = (h.z - e.z) / d; if (d > reachOf(act.q.a) + 30 || act.q.gone()) act = null; } if (actT <= 0) act = null; me.intent = 'away'; return; }
      act = null;
    }
    for (const [, q] of P) {
      if (q.done || q.what === 'none' || t < q.at || (q.from > 0 && q.e.stateT < q.from)) continue; q.done = true;
      const o = q.e ?? q.s; let dx = h.x - o.x, dz = h.z - o.z; const d = Math.hypot(dx, dz) || 1; dx /= d; dz /= d;
      if (q.e && d > reachOf(q.a) + 45 && q.what !== 'leave') continue;   // he is out of its reach by now
      if (q.what === 'bell') { if (h.bellOk) { inp.bell = true; me.intent = 'bell'; return; } q.what = 'roll'; if (q.a.veil && R() < C.wait) { q.from = q.a.windup - 0.13 + g() * 2 * C.sd; q.done = false; if (q.e.stateT < q.from) continue; q.done = true; } }   // (the bell still rests: a ghost nun can be rolled through as well, at the right moment)
      if (q.what === 'guard') { act = { what: 'guard' }; actT = Math.max(0.12, Math.min(q.end - t, C.hold + 0.25)); inp.dash = true; inp.guard = true; me.intent = 'guard'; return; }
      if (q.what === 'bran') { if ((h.reso >= 1 || sim.chooser?.free) && h.callCd <= 0 && !h.act) { inp.skill = true; me.intent = 'call'; } else if (q.e.phase === 'windup') q.done = false; return; }
      if (q.what === 'lane') { const l = (h.z - o.z) * o.dirX - (h.x - o.x) * o.dirZ, k = l < 0 ? -1 : 1; act = { what: 'lane', x: -o.dirZ * k, z: o.dirX * k, e: o }; actT = 2.4; inp.mx = act.x; inp.mz = act.z; return; }
      if (q.what === 'leave') { act = { what: 'leave', q, x: dx, z: dz }; actT = 4.5; return; }
      if (q.what === 'side') { const v = Math.hypot(q.s.vx, q.s.vz) || 1, k = (h.x - q.s.x) * -q.s.vz + (h.z - q.s.z) * q.s.vx >= 0 ? 1 : -1; act = { what: 'side', x: (-q.s.vz / v) * k, z: (q.s.vx / v) * k }; actT = 0.22; inp.mx = act.x; inp.mz = act.z; return; }
      let x = dx, z = dz;   // roll: away, or past the enemy's side (behind him) when he knows how
      if (q.back) { x = -dx * 0.75 - dz * q.side * 0.66; z = -dz * 0.75 + dx * q.side * 0.66; } else { const s = q.side * u(0.2, 0.9); x = dx - dz * s; z = dz + dx * s; }
      const l = Math.hypot(x, z) || 1; act = { what: 'roll', x: x / l, z: z / l }; actT = 0.1; inp.mx = act.x; inp.mz = act.z; inp.dash = true; me.intent = 'roll'; return;
    }
    // ── 2026-12-24: THE GREAT BLOW (can.ult = how often he keeps the moon for it, 0..1: 1 = always) when it is full and a boss, an elite or two others are near - THE BELL AS A BLOW (can.ring) when three stand round him. How soon he thinks of either = `call`, `bellGhost` ──
    let keep = false;
    if (can.ult || can.ring) { let n = 0, n3 = 0, big = 0; for (const e of E) { if (e.dead || e.state === 'dead' || !e.active || e.buried || e.hid || e.fled || e.kneel > 0) continue; const d = Math.hypot(e.x - h.x, e.z - h.z); if (d < 380) { n++; if (e.def.boss || e.def.elite || e.def.hp > 400) big = 1; } if (d < 210) n3++; }
      if (can.ult && h.ultOk !== undefined) { if (me.save === undefined || (h.reso < 0.5 && me.last >= 1)) me.save = R() < can.ult; if (sim.cap && can.bran && boss) me.save = false;   // (the captain: the red lane asks for Bran, the cells are kept for him)
        me.last = h.reso; keep = me.save && !(can.glass && sim.lits.some((q) => !q.lit));   // (the dark mirrors of the bride come first)
        if (h.ultOk && (big || n >= 2) && R() < (1 + C.call * 5) * dt) { inp.ult = true; me.ults = (me.ults ?? 0) + 1; me.intent = 'ult'; return; } }
      if (can.ring && can.bell && h.bellOk && n3 >= 3 && R() < (0.5 + C.bellGhost * 2.5) * dt) { inp.bell = true; me.rings = (me.rings ?? 0) + 1; me.intent = 'bell'; return; } }
    // ── PIECE 4: a brother kneels: he goes to him and calls Bran (the button shows him, free); played, Bran does it himself. And Bran called into a great blow, a run or a thrown hook ──
    { let kn = null, kd = 1e9; for (const e of E) if (e.kneelRelief > 0 && e.state === 'down') { const d = Math.hypot(e.x - h.x, e.z - h.z); if (d < kd) { kd = d; kn = e; } }
      if (kn !== null) { me.knee ??= t + u(C.kneel[0], C.kneel[1]) * 0.7; const own = h.kit === 'bran' || sim.kit?.id === 'bran'; if (t > me.knee && (can.bran || own) && h.hurtT <= 0) { if (kd > (own ? 95 : 150)) { if (kd < 420 && R() < 0.9) { inp.mx = (kn.x - h.x) / kd; inp.mz = (kn.z - h.z) / kd; me.walk++; me.intent = 'knee'; return; } } else if (own) { inp.bell = true; return; } else if (sim.chooser.free && !sim.ally.sign && R() < 0.12) { inp.skill = true; return; } } } else me.knee = undefined;
      if (can.bran && (can.only === undefined || can.only === 'bran') && kn === null && (h.reso >= 1 || sim.chooser?.free) && h.callCd <= 0 && !keep) for (const e of E) { const a = e.atk; if (e.state === 'attack' && a && e.phase === 'windup' && (a.str === 'H' || a.charge || a.chain) && !(a.charge && sim.cap && can.ways !== false && P.get(e)?.what !== 'none') && Math.hypot(e.x - h.x, e.z - h.z) < 330 && R() < C.call * dt * 3) { inp.skill = true; me.intent = 'call'; return; } }
    }
    // ── the fight: the nearest enemy that can be struck, else the nearest at all ──
    let hold = false; for (const [, q] of P) if (!q.done && q.calm && q.what !== 'none' && q.e.stateT > q.from - 0.32) hold = true;   // he does not begin a blow he could not get out of in time
    let tg = null, bd = 1e9, faint = null, fd = 1e9;
    for (const e of E) {
      if (e.dead || e.state === 'dead' || !e.active || e.buried || e.hid || e.low || (e.fled && !e.solid)) continue;   // (e.hid: a maid inside the glass, or one whose wave has not come)
      const d = Math.hypot(e.x - h.x, e.z - h.z) * (e.def.ai === 'ranged' && !C.mash ? 0.8 : 1) * (e.id === h.lock ? 0.85 : 1) + (e.def.fly ? 60 : 0);
      if (e.solid === false) { if (d < fd) { fd = d; faint = e; } } else if (d < bd) { bd = d; tg = e; }
    }
    if (h.act || h.hurtT > 0) { if (C.mash && tapT <= 0) { inp.attack = true; tapT = u(C.tap[0], C.tap[1]); } return; }
    if (faint && can.bell && h.bellOk && fd < 240) { ghostT -= dt; if (ghostT <= 0) { ghostT = 1.2; if (R() < (faint.def.veilT ? C.bellGhost * (1 - C.back) : C.bellGhost)) {   // (a ghost nun: who has understood her keeps the ring for the lifted veil)
      inp.bell = true; me.intent = 'bell'; return; } } }
    if (can.call && !keep && h.reso >= 1 && h.callCd <= 0 && h.skillMode === 'call' && (faint || (tg && (tg.def.boss || tg.def.elite))) && Math.min(fd, bd) < 230 && R() < C.call * dt * 1.5) { inp.skill = true; me.intent = 'call'; return; }
    if (can.glass && boss && sim.lits.some((q) => !q.lit)) {   // the bride is young: a dark mirror that wears its rim is lit (how soon = `call`); with a cell in hand he goes and stands before one
      if (sim.callTarget() !== null && h.callCd <= 0) { if (R() < (0.5 + C.call * 3) * dt * 1.6) { inp.skill = true; me.intent = 'light'; return; } }
      else if (h.reso >= 1 && h.callCd <= 0.6 && shy <= 0 && !hold) { goal -= dt; if (goal <= 0) { goal = u(0.8, 1.6); me.seek = R() < 0.35 + C.call * 0.6; }
        if (me.seek) { let c = null, cd = 1e9; for (const q of sim.lits) if (!q.lit) { const d = Math.hypot(q.x - h.x, q.z - h.z); if (d < cd) { cd = d; c = q; } } const x = (c.x - h.x) / cd, z = (c.z - h.z) / cd; if (!(me.wet && me.wet(h.x + x * 50, h.z + z * 50))) { inp.mx = cd > 90 ? x : x * 0.3; inp.mz = cd > 90 ? z : z * 0.3; } me.walk++; me.intent = 'glass'; return; } }
    }
    if (boss && sim.kit !== undefined && sim.kit.id === 'sera' && !can.sera) {   // PIECE 2: the bind - her light has to stand on the bride: she goes to her and lights it, and keeps off while it rests
      const d = Math.hypot(boss.x - h.x, boss.z - h.z) || 1, dx = (boss.x - h.x) / d, dz = (boss.z - h.z) / d;
      if (h.callCd <= 0) { if (d < 120) { if (R() < (1.5 + C.call * 5) * dt) inp.skill = true; } else { inp.mx = dx; inp.mz = dz; me.walk++; } me.intent = 'light'; return; }
      if (d < 220 && !C.mash) { inp.mx = -dx; inp.mz = -dz; me.intent = 'away'; return; }
    }
    if (can.sera) {   // PIECE 2 (SERA-KIT): the dome falls at her own feet: she stands where the most dark candles are near enough (a beginner: beside the next one) and lights them; while it rests she fights whoever is close
      const r = can.sera - 6, inR = (x, z) => { let n = 0; for (const q of sim.lits) if (!q.lit && Math.hypot(q.x - x, q.z - z) <= r) n++; return n; };
      let c = null, cd = 1e9; for (const q of sim.lits) if (!q.lit) { const d = Math.hypot(q.x - h.x, q.z - h.z); if (d < cd) { cd = d; c = q; } }
      if (c) {
        let sx = c.x, sz = c.z - 60, best = inR(sx, sz); if (!C.mash) for (const k of [-200, -100, 100, 200]) { const n = inR(c.x + k, c.z - 60); if (n > best) { best = n; sx = c.x + k; } }
        const d = Math.hypot(sx - h.x, sz - h.z), busy = tg && bd < 130 && !(C.back > 0.5 && h.callCd <= 0.3);
        if (h.callCd <= 0 && (inR(h.x, h.z) >= best || (d < 40)) && R() < (1.2 + C.call * 5) * dt) { inp.skill = true; me.intent = 'light'; return; }
        if (h.callCd <= 0 && faint && fd < 150 && inR(h.x, h.z) > 0 && R() < C.call * dt * 3) { inp.skill = true; me.intent = 'light'; return; }
        if (!busy && d > 24 && (h.callCd <= 2 || !tg)) { { const lane = Math.abs(sx - h.x) > 50 ? sz - 70 : sz, l = Math.hypot(sx - h.x, lane - h.z) || 1; inp.mx = (sx - h.x) / l; inp.mz = (lane - h.z) / l; } if (Math.hypot(h.x - lx, h.z - lz) < 1.2) stuck += dt; else stuck = Math.max(0, stuck - dt); lx = h.x; lz = h.z; if (stuck > 0.2) { stuck = 0; esc = 0.5; } if (esc > 0) { esc -= dt; if (sz - h.z > 150) { inp.mx = 1; inp.mz = 0; } else { inp.mx *= 0.7; inp.mz = -0.7; } }   /* (a pew before her: along it; a stand: back from the wall) */ me.walk++; me.intent = 'walk'; return; }
        if (!tg && !faint) return;
      }
    }
    if (can.light && h.skillMode === 'call' && h.callCd <= 0) {   // PIECE 2, the chapel: a dark candle before him wears its rim - how soon he answers it = `call`
      if (sim.callTarget() !== null && R() < (0.4 + C.call * 2.6) * dt) { inp.skill = true; me.intent = 'light'; return; }
    }
    if (can.light && (!tg || bd > 240) && (!faint || fd > 260 || R() < 0.004)) {   // nobody close: he walks on to the next dark candle
      let c = null, cd = 1e9; for (const q of sim.lits) if (!q.lit) { const d = Math.hypot(q.x - h.x, q.z - h.z); if (d < cd) { cd = d; c = q; } } if (c && cd > 150) { inp.mx = (c.x - h.x) / cd; inp.mz = (c.z - h.z) / cd; me.walk++; me.intent = 'walk'; return; } if (c) { h.lock = null; inp.mx = (c.x - h.x) / cd * 0.3; inp.mz = (c.z - h.z) / cd * 0.3; return; }
    }
    if (!tg || (faint && fd < bd * 0.4 && C.mash)) tg = faint ?? tg;
    if (!tg) return;
    let gx = tg.x, gz = tg.z, near = tg.r + (tg.def.fly ? 62 : 74);
    const D = tg.def, dx0 = h.x - tg.x, dz0 = h.z - tg.z, d0 = Math.hypot(dx0, dz0) || 1, front = (dx0 * tg.dirX + dz0 * tg.dirZ) / d0;
    let round = false;
    if (D.armorFront && tg.stagger <= 0 && blocked > C.learn) {   // blows ring off the armoured front: he has understood it and runs round to the back, then strikes (how often = `back`)
      goal -= dt; if (goal <= 0) { goal = u(1.1, 1.8); circ = R() < 0.5 ? 1 : -1; if (R() > C.back + 0.1) circ = 0; }
      if (circ && front > 0.12) { round = true; const a = Math.atan2(dz0, dx0) + circ * 0.9; gx = tg.x + Math.cos(a) * 96; gz = tg.z + Math.sin(a) * 96; near = 10; }
    }
    if (can.path && d0 > (sim.cap ? 88 : 110)) { const w = can.path(h, tg); if (w) { gx = w[0]; gz = w[1]; near = 12; if (w[2] && h.onGround) inp.jump = true; } }   // PIECE 2: a bank or a wall lies between: round it
    if (shy > 0) { gx = h.x + dx0; gz = h.z + dz0; near = 1; }   // hurt badly: he backs off for a moment
    let mx = gx - h.x, mz = gz - h.z; const d = Math.hypot(mx, mz) || 1; mx /= d; mz /= d;
    { const c = Math.cos(dirA), s = Math.sin(dirA), q = mx * c - mz * s; mz = mx * s + mz * c; mx = q; }
    const inReach = d0 < tg.r + 92 && Math.abs(tg.y - (tg.hover ?? 0) - h.y) < 70, can1 = tg.solid !== false;
    if (me.wet && !inReach && me.wet(h.x + mx * 50, h.z + mz * 50)) { me.intent = 'floor'; return; }   // (he does not walk into a circle he has seen)
    if (d > near) { inp.mx = mx; inp.mz = mz; if (!inReach) { me.walk++; me.intent = 'walk'; } } else if (inReach && R() < 0.5) { inp.mx = mx * 0.5; inp.mz = mz * 0.5; }
    if (faint === tg && !can1 && !C.mash) { me.wait++; me.intent = 'wait'; if (d0 < 120) { inp.mx = -mx * 0.6; inp.mz = -mz * 0.6; } }
    // stuck against a thing: sideways, a hop
    if ((inp.mx || inp.mz) && !inReach) { if (Math.hypot(h.x - lx, h.z - lz) < 1.2) stuck += dt; else stuck = Math.max(0, stuck - dt); if (stuck > 0.4) { stuck = 0; esc = 0.45; escS = R() < 0.5 ? 1 : -1; inp.jump = true; } } lx = h.x; lz = h.z;
    if (esc > 0) { esc -= dt; const q = inp.mx; inp.mx = inp.mx * 0.3 - inp.mz * escS; inp.mz = inp.mz * 0.3 + q * escS; }
    if (tapT <= 0 && shy <= 0 && !hold && !round && ((inReach && can1) || (C.mash && d0 < 230))) { inp.attack = true; down = 3; tapT = u(C.tap[0], C.tap[1]); if (inReach) me.intent = 'attack'; }
    if (h.move && h.guard === false && inReach) { inp.mx = inp.mx || mx * 0.3; inp.mz = inp.mz || mz * 0.3; }
  };
  me.reset = () => { P.clear(); act = null; shy = 0; stuck = 0; goal = 0; blocked = 0; lastHp = 1e9; me.seek = false; me.floor?.clear(); };
  return me;
}
