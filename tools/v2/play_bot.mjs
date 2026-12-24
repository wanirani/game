// PLAY: test pilots for the boss fight — used by tools/v2/play_view.html (demo "boss") and tools/v2/play_rules_test.mjs.
//   bossBot(sim, inp, st)   reads the tells and answers: bell on the scream / the song, parry the sweep, roll out of what cannot be blocked,
//                           light for ghosts, combos in the openings, long bell on the kneeling queen. st = { cd, g, hold } (kept between ticks)
//   naiveBot(sim, inp, st)  walks up and mashes attack — never guards, rolls or rings (it must lose)
const D = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export function bossBot(sim, inp, st) {
  const h = sim.hero, dt = 1 / 60; st.cd = (st.cd ?? 0) - dt; st.g = (st.g ?? 0) - dt;
  inp.mx = 0; inp.mz = 0; inp.attack = false; inp.dash = false; inp.guard = false; inp.skill = false; inp.bell = false; inp.bellHeld = false; inp.attackHeld = false;
  let boss = null, near = null, nd = 1e9, threat = null;
  for (const e of sim.enemies) {
    if (e.dead || e.state === 'dead') continue;
    if (e.def.boss) boss = e;
    const d = D(e, h); if (!e.fled && e.solid && d < nd) { nd = d; near = e; }
    if (e.state === 'attack' && e.atk && !e.atk.shot && !e.atk.summon) { const left = e.atk.windup - e.stateT; if (e.atk.pulse ? e.phase !== 'recover' : left < 0.16 && left > -0.06) threat = e; }
  }
  if (h.act === 'ring' && !h.actDone) { inp.bellHeld = true; return; }   // keep the long ring going
  if (h.act || h.hurtT > 0) return;
  for (const s of sim.shots) if (!s.dead && !s.friendly && D(s, h) < 62 && !threat) threat = s;
  if (boss && boss.kneel > 0) {   // walk up and ring long
    const d = D(boss, h);
    if (d > 150) { inp.mx = (boss.x - h.x) / d; inp.mz = (boss.z - h.z) / d; } else if (h.bellOk) { inp.bell = true; inp.bellHeld = true; }
    return;
  }
  if (boss && boss.state === 'attack' && boss.atk && boss.atk.bell && h.bellOk && D(boss, h) < 250 && (boss.phase === 'windup' ? boss.stateT > 0.25 : !!boss.atk.pulse)) { inp.bell = true; return; }   // (bellHeld false = a tap)
  if (threat && threat.atk && threat.atk.guard === 'break') {   // cannot be blocked: out of the circle
    const R = threat.atk.radius?.r ?? threat.atk.pulse?.r ?? 200, d = D(threat, h) || 1;
    if (d < R + 30) { inp.mx = (h.x - threat.x) / d; inp.mz = (h.z - threat.z) / d; if (st.cd <= 0 && threat.atk.radius) { inp.dash = true; st.cd = 0.7; } }
    return;
  }
  if (threat) { inp.guard = true; st.g = 0.22; return; }
  if (st.g > 0) { inp.guard = true; return; }
  if (!near) { if (boss && boss.fled) { const d = D(boss, h); if (d > 220) { inp.mx = (boss.x - h.x) / d; inp.mz = (boss.z - h.z) / d; } } return; }
  if (near.def.fade != null && h.reso >= 1 && h.callCd <= 0 && nd < 240 && h.skillMode === 'call') { inp.skill = true; return; }
  const reach = near.def.boss ? near.r + 78 : 96;
  if (nd > reach) { inp.mx = (near.x - h.x) / nd; inp.mz = (near.z - h.z) / nd; }
  else if (st.cd <= 0) { inp.attack = true; st.cd = 0.28; }
}
export function naiveBot(sim, inp, st) {
  const h = sim.hero; st.cd = (st.cd ?? 0) - 1 / 60;
  inp.mx = 0; inp.mz = 0; inp.attack = false;
  let near = null, nd = 1e9; for (const e of sim.enemies) { if (e.dead || e.state === 'dead' || e.fled) continue; const d = D(e, h); if (d < nd) { nd = d; near = e; } }
  if (!near) return;
  if (nd > near.r + 80) { inp.mx = (near.x - h.x) / nd; inp.mz = (near.z - h.z) / nd; } else if (st.cd <= 0) { inp.attack = true; st.cd = 0.3; }
}
/**
 * PIECE 2: lights every candle of the chapel - walks to the nearest dark one, calls when it wears its rim, answers a lifted veil in reach (the bell when it may sound, else a roll through her), strikes
 * whoever stands close. st = { cd, r } (kept between ticks). opts.sera: she has no bell and no gauge (tools/v2/play_rules_test.mjs keeps her cells full)
 */
export function candleBot(sim, inp, st, opts = {}) {
  const h = sim.hero, dt = 1 / 60; st.cd = (st.cd ?? 0) - dt; st.r = (st.r ?? 0) - dt;
  inp.mx = 0; inp.mz = 0; inp.attack = false; inp.dash = false; inp.guard = false; inp.skill = false; inp.bell = false; inp.bellHeld = false;
  if (h.act || h.hurtT > 0 || h.dead) return;
  let near = null, nd = 1e9;
  for (const e of sim.enemies) {
    if (e.dead || e.state === 'dead' || !e.active || e.hid) continue; const d = D(e, h);
    if (e.state === 'attack' && e.atk && e.atk.veil && !e.atk.snuff && e.phase === 'windup' && d < 290) {
      if (!opts.sera && h.bellOk && e.stateT > 0.1 && e.stateT < 0.45) { inp.bell = true; return; }
      if (e.stateT > e.atk.windup - 0.1 && st.r <= 0) { inp.mx = (e.x - h.x) / (d || 1); inp.mz = (e.z - h.z) / (d || 1); inp.dash = true; st.r = 0.8; return; }
    }
    if (e.solid && d < nd) { nd = d; near = e; }
  }
  if (h.skillMode === 'call' && sim.callTarget() !== null) { inp.skill = true; return; }
  if (near && nd < 170 && (h.callCd > 0.5 || nd < 100 || h.reso < 1)) { if (nd > 84) { inp.mx = (near.x - h.x) / nd; inp.mz = (near.z - h.z) / nd; } else if (st.cd <= 0) { inp.attack = true; st.cd = 0.26; } return; }
  let c = null, cd = 1e9; for (const q of sim.lits) if (!q.lit && q.kind === 'candle') { const d = D(q, h); if (d < cd) { cd = d; c = q; } }
  let gx = c ? c.x : h.x, gz = c ? c.z - 110 : h.z;
  if (c && !opts.sera && h.reso < 1 && sim.stands.length) { let s = null, sd = 1e9; for (const q of sim.stands) { const d = Math.hypot(q.x - c.x, q.z - c.z); if (d < sd) { sd = d; s = q; } } if (sd < 370) { const k = 104 / (sd || 1); gx = s.x + (c.x - s.x) * k; gz = s.z + (c.z - s.z) * k; } else if (near || sim.enemies.some((e) => e.active && !e.dead)) { const e = near ?? sim.enemies.find((q) => q.active && !q.dead && q.state !== 'dead'); if (e) { gx = e.x; gz = e.z; } } }   // the hunter without a cell: the stand that sees it, else a fight for the gauge
  const l = Math.hypot(gx - h.x, gz - h.z); if (l > 14) { inp.mx = (gx - h.x) / l; inp.mz = (gz - h.z) / l; } else if (c) { inp.mz = 0.2; }
}
/**
 * PIECE 2: Elsebeth, the cut version (no bind). While she is young: the four mirrors - with a cell in hand he walks to the nearest dark one and calls when it wears its rim. Out of every circle on the
 * floor before it bursts, a guard at the last moment for the lash, out of the drain's burst with a roll, combos in between, her light on her when she is old, the long bell when she kneels.
 * st = { cd, g, r } (kept between ticks). opts.mirrors false: he never lights one (the test of the clamp)
 */
export function brideBot(sim, inp, st, opts = {}) {
  const h = sim.hero, dt = 1 / 60; st.cd = (st.cd ?? 0) - dt; st.g = (st.g ?? 0) - dt; st.r = (st.r ?? 0) - dt;
  inp.mx = 0; inp.mz = 0; inp.attack = false; inp.attackHeld = false; inp.dash = false; inp.guard = false; inp.skill = false; inp.bell = false; inp.bellHeld = false;
  if (h.act === 'ring' && !h.actDone) { inp.bellHeld = true; return; }
  if (h.act || h.dead) return;
  let b = null; for (const e of sim.enemies) if (e.def.boss && !e.dead && e.state !== 'dead') b = e; if (!b) return;
  const d = D(b, h) || 1, ux = (b.x - h.x) / d, uz = (b.z - h.z) / d;
  if (b.kneel > 0) { if (d > 150) { inp.mx = ux; inp.mz = uz; } else if (h.bellOk) { inp.bell = true; inp.bellHeld = true; } return; }
  if (b.state === 'tied') { inp.attack = st.t !== b.stateT && b.stateT < 0.02; inp.attackHeld = true; return; }   // the two whips: hold
  // the circles: the nearest way to a place none of them covers
  const M = sim.marks.filter((m) => m.on && m.n >= 0 && m.phase < 3), left = (m) => (m.phase === 0 ? m.wait - m.t + m.tell : m.phase === 1 ? m.tell - m.age : 0), wet = (x, z) => M.some((m) => left(m) < 0.8 && Math.hypot(x - m.x, z - m.z) < m.r + 26);
  if (M.length && wet(h.x, h.z)) {
    let best = 1e9, fx = 0, fz = 0; for (let k = 0; k < 24; k++) { const a = k * Math.PI / 12, c = Math.cos(a), s = Math.sin(a); let q = 24; while (q < 320 && (wet(h.x + c * q, h.z + s * q) || !sim.clearLine(h.x, h.z, h.x + c * (q + 20), h.z + s * (q + 20), h.y + 56))) q += 24; if (q < best) { best = q; fx = c; fz = s; } }
    let w = 9; for (const m of M) if (Math.hypot(h.x - m.x, h.z - m.z) < m.r + 26) w = Math.min(w, left(m)); inp.mx = fx; inp.mz = fz; if (w < best / 270 && w < 0.34 && st.r <= 0) { inp.dash = true; st.r = 0.6; } return;
  }
  if (b.state === 'attack' && b.atk) {
    const a = b.atk, t = a.windup - b.stateT;
    if (a.pull && b.phase !== 'recover') { if (d < 230) { inp.mx = -ux; inp.mz = -uz; if (t < 0.5 && d < 200 && st.r <= 0) { inp.dash = true; st.r = 0.8; } } return; }
    if ((a.id === 'lash' || a.id === 'step') && b.phase !== 'recover' && t < 0.13 && d < 340) { inp.guard = true; st.g = 0.2; return; }
  }
  if (st.g > 0) { inp.guard = true; return; } if (h.hurtT > 0) return;
  const young = b.bphase === 1 && opts.mirrors !== false;
  if (h.skillMode === 'call' && h.callCd <= 0 && h.reso >= 1) {
    const q = sim.callTarget(); if (young ? q !== null : q === null && b.bphase === 2 && b.stagger <= 0 && !b.hid && d < 240 && h.reso >= 2) { inp.skill = true; return; }
  }
  if (young && h.reso >= 1 && h.callCd < 0.5) {
    let c = null, cd = 1e9; for (const q of sim.lits) if (!q.lit) { const k = D(q, h); if (k < cd) { cd = k; c = q; } }
    if (c) { const x = (c.x - h.x) / (cd || 1), z = (c.z - h.z) / (cd || 1); if (!wet(h.x + x * 40, h.z + z * 40)) { inp.mx = x; inp.mz = z; } return; }
  }
  if (b.hid) return;
  if (d > b.r + 78) { if (!wet(h.x + ux * 40, h.z + uz * 40)) { inp.mx = ux; inp.mz = uz; } } else if (st.cd <= 0) { inp.attack = true; st.cd = 0.28; }
}
/**
 * PIECE 2 (SERA-KIT, sheet 6): Sera in the bind. Out of every circle before it bursts, a roll through the lash, and as soon as her light has rested: up to the bride and the dome (it staggers her once; twice frees
 * the hunter). In between she keeps away and strikes only a bride who staggers. st = { cd, r } (kept between ticks)
 */
export function seraBot(sim, inp, st) {
  const h = sim.hero, dt = 1 / 60; st.cd = (st.cd ?? 0) - dt; st.r = (st.r ?? 0) - dt;
  inp.mx = 0; inp.mz = 0; inp.attack = false; inp.attackHeld = false; inp.dash = false; inp.guard = false; inp.skill = false; inp.bell = false; inp.bellHeld = false; if (h.act || h.dead || h.hurtT > 0) return;
  let b = null; for (const e of sim.enemies) if (e.def.boss && !e.dead && e.state !== 'dead') b = e; if (!b) return;
  const d = D(b, h) || 1, ux = (b.x - h.x) / d, uz = (b.z - h.z) / d, M = sim.marks.filter((m) => m.on && m.n >= 0 && m.phase < 3), left = (m) => (m.phase === 0 ? m.wait - m.t + m.tell : m.phase === 1 ? m.tell - m.age : 0), wet = (x, z) => M.some((m) => left(m) < 0.8 && Math.hypot(x - m.x, z - m.z) < m.r + 26);
  if (M.length && wet(h.x, h.z)) { let best = 1e9, fx = 0, fz = 0; for (let k = 0; k < 24; k++) { const a = k * Math.PI / 12, c = Math.cos(a), s = Math.sin(a); let q = 24; while (q < 320 && (wet(h.x + c * q, h.z + s * q) || !sim.clearLine(h.x, h.z, h.x + c * (q + 20), h.z + s * (q + 20), h.y + 56))) q += 24; if (q < best) { best = q; fx = c; fz = s; } } inp.mx = fx; inp.mz = fz; return; }
  if (b.state === 'attack' && b.atk && b.atk.id === 'lash' && b.phase !== 'recover' && d < 350) { const t = b.atk.windup - b.stateT; if (t < 0.14 && st.r <= 0) { inp.mx = -uz; inp.mz = ux; inp.dash = true; st.r = 0.7; } else if (t < 0.45) { inp.mx = -uz; inp.mz = ux; } return; }
  if (h.callCd <= 0) { if (d < 130) { inp.skill = true; return; } inp.mx = ux; inp.mz = uz; return; }
  if (b.stagger > 0.3) { if (d > b.r + 56) { inp.mx = ux; inp.mz = uz; } else if (st.cd <= 0) { inp.attack = true; st.cd = 0.28; } return; }
  if (d < 260 && h.callCd > 1.2) { inp.mx = -ux; inp.mz = -uz; }
}
/**
 * PIECE 4: the captain in the crimson armour (play/gareth.js). Calls Bran into the lane of every charge (his own cell, or free by a half sun and in the third part), parries the cut, guards the shoulder and the chain, steps
 * aside of the axe and strikes while it sticks, jumps the rings of the anvil, keeps out of the fire, rings long when he kneels. st = { cd, g, late } kept between ticks. opts.miss (0..1): how many charges he answers too late
 * (the beginner of the proof: 0.67); opts.rng for that
 */
export function captainBot(sim, inp, st, opts = {}) {
  const h = sim.hero, dt = 1 / 60, c = sim.cap; st.cd = (st.cd ?? 0) - dt; st.g = (st.g ?? 0) - dt;
  inp.mx = 0; inp.mz = 0; inp.attack = false; inp.dash = false; inp.guard = false; inp.skill = false; inp.skillHeld = false; inp.bell = false; inp.bellHeld = false; inp.jump = false; inp.attackHeld = false; inp.ult = false;
  const e = sim.enemies.find((q) => q.def.boss && !q.dead && q.state !== 'dead'); if (!e || h.dead) return;
  if (h.act === 'ring' && !h.actDone) { inp.bellHeld = true; return; }
  if (h.act || h.hurtT > 0) return;
  const dx = e.x - h.x, dz = e.z - h.z, d = Math.hypot(dx, dz) || 1, ux = dx / d, uz = dz / d, a = e.state === 'attack' ? e.atk : null, to = (x, z, k = 1) => { const q = Math.hypot(x, z) || 1; inp.mx = (x / q) * k; inp.mz = (z / q) * k; };
  if (e.kneel > 0) { if (d > 150) to(dx, dz); else if (h.bellOk) { inp.bell = true; inp.bellHeld = true; } return; }
  for (const q of c.rings) if (q.on && !q.hit) { const r = Math.hypot(h.x - c.ax, h.z - c.az); if (r - q.r > 10 && r - q.r < 85 && h.onGround) { inp.jump = true; inp.jumpHeld = true; return; } }
  inp.jumpHeld = true;
  const inFire = c.fires.find((q) => { if (!q.on) return false; const x = h.x - q.x, z = h.z - q.z, f = x * q.dx + z * q.dz, l = z * q.dx - x * q.dz; return f > -20 && f < q.len + 20 && Math.abs(l) < q.half + 22; });
  if (a && a.charge && e.phase !== 'recover') {
    if (st.atk !== e.stateT && e.stateT < (st.t0 ?? 0)) st.late = (opts.rng ?? Math.random)() < (opts.miss ?? 0); st.t0 = e.stateT;
    const A = sim.ally, stands = A && A.on && A.state === 'stand' && !A.taken && Math.hypot(A.x - h.x, A.z - h.z) < 220, can = sim.chooser && (h.reso >= 1 || sim.chooser.free) && h.callCd <= 0;
    if (stands || (A && A.sign)) { const vx = h.x - A.x, vz = h.z - A.z; if (vx * -e.dirX + vz * -e.dirZ > -20) to(e.dirX * 80 + (A.x - h.x), e.dirZ * 80 + (A.z - h.z), 0.6); return; }   // behind him
    if (can && e.phase === 'windup' && e.stateT > (st.late ? 1.0 : 0.3)) { if (d > 130 || e.stateT > 0.55) { inp.skill = true; return; } }
    if (e.phase === 'windup' && can) { if (d < 170) to(-dx, -dz); return; }
    const l = dz * e.dirX - dx * e.dirZ; to(e.dirZ * (l > 0 ? 1 : -1), -e.dirX * (l > 0 ? 1 : -1)); if (e.phase === 'strike' && d < 260 && h.rollCd <= 0) inp.dash = true; return;   // nobody comes: out of the lane
  }
  if (a && a.id === 'chop' && e.phase !== 'recover') { const l = -dz * e.dirX + dx * e.dirZ; if (Math.abs(l) < 74) { to(-e.dirZ * (l > 0 ? 1 : -1) + ux * 0.4, e.dirX * (l > 0 ? 1 : -1) + uz * 0.4); return; } }
  else if (a && e.phase !== 'recover' && (a.id === 'cut' || a.id === 'shoulder' || a.id === 'chain')) { const left = a.windup - e.stateT; if (left < 0.13 && left > -0.2) { if (!st.up) { inp.dash = true; st.up = true; } inp.guard = true; st.g = 0.16; return; } }
  if (st.g > 0) { inp.guard = true; return; } st.up = false;
  if (inFire) { const x = h.x - inFire.x, z = h.z - inFire.z, l = z * inFire.dx - x * inFire.dz, s = l < 0 ? -1 : 1; to(-inFire.dz * s, inFire.dx * s); return; }
  if (c.rim.state > 0) { const m = 120; if (h.x < c.x0 + m) { to(1, uz * 0.5); return; } if (h.x > c.x1 - m) { to(-1, uz * 0.5); return; } if (h.z < c.z0 + m) { to(ux * 0.5, 1); return; } if (h.z > c.z1 - m) { to(ux * 0.5, -1); return; } }
  if (d > e.r + 78) to(dx, dz); else if (st.cd <= 0) { inp.attack = true; st.cd = 0.28; }
}
/**
 * PIECE 4, ROUND 4: BRAN PLAYED (play/bran.js), in the corridor of the furnace and in the captain's third part. Shield up before every fire and through it; the ram into a row of three; behind the shield when a blow comes, then the
 * hammer; a charge is held and thrown back; the bell beside a man who kneels; the great blow into the last fire and into the third charge. opts.goal [x, z] = where he walks when nobody is awake · opts.k 'usual' | 'beginner'
 * (sees a blow later, forgets the shield at two fires of five, never rams, holds a charge until the shield throws by itself) | 'lost' (a beginner who never raises the shield at all until opts.told: the line of help after the second fall) · opts.rng · st is kept between the ticks
 */
export function branBot(sim, inp, st, opts = {}) {
  const h = sim.hero, dt = 1 / 60, B = sim.bran, R = opts.rng ?? Math.random, poor = opts.k !== undefined && opts.k !== 'usual', bare = opts.k === 'lost' && !opts.told; st.cd = (st.cd ?? 0) - dt; st.g = (st.g ?? 0) - dt; st.t = (st.t ?? 0) + dt; st.ramT = (st.ramT ?? 0) - dt;
  inp.mx = 0; inp.mz = 0; inp.attack = false; inp.dash = false; inp.guard = false; inp.skill = false; inp.skillHeld = false; inp.bell = false; inp.bellHeld = false; inp.jump = false; inp.jumpHeld = true; inp.attackHeld = false; inp.ult = false;
  if (h.dead) { st.g = 0; return; } const to = (x, z, k = 1) => { const q = Math.hypot(x, z) || 1; inp.mx = (x / q) * k; inp.mz = (z / q) * k; }, up = (s = 0.2) => { if (bare) return; inp.guard = true; if (!h.guard && !st.pr) { inp.dash = true; st.pr = 6; } st.g = Math.max(st.g, s); }; if (st.pr > 0) st.pr--;   // (a press of the shield's button is inp.dash, the thumb that stays is inp.guard)
  if (h.act === 'shove') { inp.guard = true; st.meet = (st.meet ?? 0) + dt; if (!poor && st.meet > 0.55 && st.cd <= 0) { inp.attack = true; st.cd = 0.3; } return; } st.meet = 0;
  if (h.act === 'heave' || h.act === 'oath' || h.act === 'plant' || h.act === 'bronze' || h.act === 'relief') return;
  let e = null, bd = 1e9, near = 0, kneel = null; for (const q of sim.enemies) { if (q.dead || q.state === 'dead' || !q.active || q.hid || q.buried) continue; if (Math.abs((q.gy ?? q.y) - h.y) > 130) continue; const d = Math.hypot(q.x - h.x, q.z - h.z); if (q.kneelRelief > 0) { if (d < 900) kneel = q; continue; } if (q.kneel > 0) continue; if (d < 170) near++; if (d < bd) { bd = d; e = q; } }
  // the fire before him or over him
  const F = sim.mv?.flames ?? []; let f = null; for (const q of F) { if (q.state === 'out' || !q.on || h.x < q.x0 || h.x > q.x1) continue; const m = q.d / 2 + h.r + 8; if (Math.abs(h.z - q.z) < m + 34) f = q; }
  if (f !== null) { if (st.fire !== f.id) { st.fire = f.id; st.dare = poor && f.last !== true && R() < 0.4; } } else st.fire = null;
  const five = !bare && B.rays >= 5 - 1e-6;
  if (five && h.ultOk && ((f !== null && f.last === true) || (e !== null && e.def.boss && ((e.atk !== null && e.atk.charge === true) || (sim.cap?.met === 2)) && bd < 420) || (near >= 3))) { inp.ult = true; return; }
  if (kneel !== null && !(e !== null && bd < 220)) { const d = Math.hypot(kneel.x - h.x, kneel.z - h.z); if (d > 92) to(kneel.x - h.x, kneel.z - h.z); else if (h.bellCd <= 0) inp.bell = true; if (f !== null && !(f.last === true)) up(); return; }
  if (e !== null && bd < 760) {
    const dx = e.x - h.x, dz = e.z - h.z, a = e.state === 'attack' ? e.atk : null; let hit = false; for (const q of sim.enemies) { const w = q.state === 'attack' && !q.dead && q.phase !== 'recover' ? q.atk : null; if (w === null) continue; const d = Math.hypot(q.x - h.x, q.z - h.z), left = w.windup - q.stateT; if (d < (w.charge ? 900 : 230) && left < (poor ? 0.16 : 0.3) && !(poor && ((q.id + Math.floor(sim.time ?? st.t)) % 3 === 0))) hit = true; }
    if (hit) { to(dx, dz, 0.05); up(a !== null && a.charge ? 0.5 : 0.25); return; }
    if (st.g > 0) { up(0); if (f !== null) to(dx, dz, 0.4); return; }
    if (f !== null && !st.dare) { up(); const s = h.z < f.z ? 1 : -1; to(dx * 0.3, f.last === true ? s : Math.abs(dz) > 40 ? dz : s); return; }
    if (!poor && st.ramT <= 0 && bd > 90 && bd < 330 && !e.def.boss && !(e.def.poise) && near < 2) { let row = 0; for (const q of sim.enemies) if (!q.dead && q.active && Math.abs((q.x - h.x) * dz - (q.z - h.z) * dx) / bd < 60 && (q.x - h.x) * dx + (q.z - h.z) * dz > 0) row++; if (row >= 2 || sim.enemies.filter((q) => !q.dead && q.active && q.state !== 'dead').length >= 3) { to(dx, dz); up(0.1); if (h.guard) { inp.attack = true; st.ramT = 2.6; } return; } }
    const reach = e.r + 62; if (bd > reach) to(dx, dz); else if (st.cd <= 0) { to(dx, dz, 0.3); inp.attack = true; st.cd = poor ? 0.42 : 0.27; }
    return;
  }
  st.g = 0; const G = opts.goal; if (G === undefined || G === null) return; const gx = G[0] - h.x, gz = G[1] - h.z; if (Math.hypot(gx, gz) < 16) return; to(gx, gz); if (f !== null && !st.dare) { up(); to(gx * 0.2, gz); }
}
