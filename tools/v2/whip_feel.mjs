// WHIP lane — hit feel end to end (scene v2g, today's tree, one browser, game advanced by ticks, frames drawn by the tool).
//   node tools/v2/whip_feel.mjs [--device fold_open] [--out /tmp/claude-0/v2/whip] [--areas graveyard_now,eshville_now,eshville_past] [--shots]
// For every hero hit type (first, second, third hit, sweep, charged coil, plunge) against every enemy kind the areas hold and against a
// breakable, at 60 Hz (one frame per tick, drawn at alpha 0.5) and at 120 Hz (two frames per tick, alpha 0.25 and 0.75), it records the
// display frame on which (the frames of the hit tick and of the tick after it are really drawn; the values are read from the state those draws use)
//   reach   a drawn node of the lash touches the target's body (what the frame shows: the scene's own interpolation; a crack puts the tip on the contact point, the charged coil winds round the body)
//   freeze  the picture stops (the first frame after which hero, enemy and lash are drawn where they were drawn the frame before)
//   spark   the first frame in which the particles of the hit preset are DRAWN: their age at the effect clock of that frame is above 0 (at age 0 the particle shader
//           gives alpha 0 - MAGIC 2026-11-19: this column used to be the frame after the REQUEST), and whether its point lies ON the target's body
//   flash   the enemy's hit flash is drawn (actor.hitAge)   pose  the rules put it in its hurt / stagger / death state (the clip follows on that tick)
//   number  the damage number is on        sound  the audio engine was asked to start (+ its own 4 ms and the spread delay)   buzz  the vibration was asked for
// all as frames relative to `reach`. Pass = every one within one display frame of reach at both rates.
// Also: the strength table (frozen ticks, shake, sound, vibration per move) and what several things struck in one tick start in the audio engine.
// THE TARGET STANDS (MAGICFIX 2026-11-29): a row measures a hit on a target that stands asleep where it was put. The scene wakes a sleeping enemy the hero is within
// 200 px of by setting off its group's wake trigger, once (src/v2/game/index.js WAKE_NEAR - the owner's fix of 2026-11-18), on a tick that depends on how long the page ran
// before this tool took it. The first row against a kind whose trigger had not gone off was then a swing at a target flying away - a bat does 200 px/s: sometimes the hit
// landed to the side of the strike, which the whip answers with its drawn swing-over (docs/v2/WHIP.md 3) and this tool read as "reach two frames late" (c1 on a bat at
// 60 Hz, red or green by the load of the machine). So the area's wake triggers go off BEFORE anything is measured (the hero has walked through), and every row
// reports how far its target moved between being put and being struck: more than 1 px fails the line "every target stood" (a wrong stage is never a pass).
// WHIP3 (2026-11-29), two rows more:
//   c3_beside   the third hit with nobody in front and the target asleep BESIDE the hero (10 px behind his shoulder line, 100 px to the side - 90 degrees and more off the
//               authored strike). Before WHIP3 the lash cracked in front and swung over during the hit-stop: reach came 3-4 frames after the flash. Judged like every row.
//   plunge on a bat   A bat that sleeps hangs 96 px over the floor; this tool's plunge (a short hop, the attack 12 ticks after the jump) lands before its hit window
//               opens, and the landing ring of the rules reaches 90 px up - so the row struck nothing and dropped out of the table (measured by the main session on the
//               bare rules: 0 of 120 phases, on APK 14's tree and today's alike; APK 14's chain had measured it only because an earlier row had left the bat low).
//               It is staged now: the bat is held at the BOTTOM OF ITS DIVE, 48 px over the floor (enemies.js AI.bat: hover + 18 - (hover - 30) = 48) - where a bat
//               is when it has come down for the hero. It does not move (a row needs a standing target) and no limit is changed. What a plunge does to a bat at
//               every other height is the table of tools/v2/whip_plungebat.mjs (node).
// Writes <out>/feel.json. Exit 1 on a failed line or a page error.
import fs from 'node:fs';
import { launch, argsOf } from './whip_lib.mjs';

const args = argsOf(process.argv), DEV = String(args.device || 'fold_open'), OUT = String(args.out || '/tmp/claude-0/v2/whip'), AREAS = String(args.areas || 'graveyard_now,eshville_now,eshville_past').split(',');
let fails = 0; const ok = (name, cond, note = '') => { console.log(`${cond ? 'ok  ' : 'FAIL'} ${name}${note ? '  (' + note + ')' : ''}`); if (!cond) fails++; };

async function measure({ kinds: KINDS_WANT, targets: ONLY_T, moves: ONLY_M }) {
  const v = window.__v2, sc = v.scene, W = window.__W, g = window.__game, { feel } = await import('/src/v2/feel/index.js'), { PRESET_IDS } = await import('/src/v2/fx/index.js'), { MOVES } = await import('/src/v2/play/index.js');
  const NAME = {}; for (const k in PRESET_IDS) NAME[PRESET_IDS[k]] = k;
  const sim = () => sc.sim, hero = () => sc.sim.hero, fx = sc.fx, F = fx.feel;
  W.clear(); W.drawEvery = 0;
  { const TR = sc.area && sc.area.triggers ? sc.area.triggers : []; for (const t of TR) if (t.wake && !sc.fired.has(t.id)) sc.fired.add(t.id); }   // the wake triggers have gone off (see THE TARGET STANDS above): nothing wakes by nearness in the middle of a row
  // spot: a free straight near where the hero stands (whip_lib W.straight - the sweep's roll needs 175 px of room and then a target that can stand there;
  // from the start spot along +x the roll ended in a wall and the sweep was never measured against an enemy)
  const ST = W.straight(hero().x, hero().z), X0 = ST.x, Z0 = ST.z, DX = ST.dx, DZ = ST.dz;
  const rec = { frame: 0, hit: null, fxAt: [], snd: [], buzz: [], brk: null };
  const playAt0 = fx.playAt.bind(fx); fx.playAt = (id, x, y, z, ...r) => { const t = fx.time, s0 = fx.particles.spawned, ret = playAt0(id, x, y, z, ...r); rec.fxAt.push({ name: NAME[id] ?? String(id), x, y, z, frame: rec.frame, t, n: fx.particles.spawned - s0 }); return ret; };   // t = the effect clock the particles are born at, n = how many
  const fire0 = feel.sound.fire.bind(feel.sound); feel.sound.fire = (r, bus, pos, vol, pitch, delay) => { const st = fire0(r, bus, pos, vol, pitch, delay); rec.snd.push({ bus, delay: delay || 0, vol: +(+vol).toFixed(2), started: st, frame: rec.frame }); return st; };
  const hap0 = feel.haptics.play.bind(feel.haptics); feel.haptics.play = (n) => { rec.buzz.push({ name: n, frame: rec.frame }); return hap0(n); };
  const hookHit = (want) => { const H = sim().hooks, h0 = H.hit, b0 = H.break; H.hit = function (e, dmg, mv, x, y, z, info) { if (!rec.any) rec.any = { e, x: e.x, z: e.z }; if (!rec.hit && mv.id === want) rec.hit = { e, x, y, z, frame: rec.frame, str: mv.strength, stop0: F.stop, tr0: F.trauma, ex: e.x, ey: e.y, ez: e.z, er: e.r, eh: e.h }; const r = h0.call(this, e, dmg, mv, x, y, z, info); if (rec.hit && rec.hit.e === e && rec.hit.stop == null) { rec.hit.stop = F.stop; rec.hit.shake = +(F.trauma - rec.hit.tr0).toFixed(3); rec.hit.feel = r ? { stop: r.stop, shake: r.shake, kick: r.kick, zoom: r.zoom, haptic: r.haptic, layers: r.layers ? r.layers.length : null } : null; } return r; };
    H.break = function (b, by, dx, dz) { if (!rec.brk && by === want && b === rec.jar) rec.brk = { b, frame: rec.frame, x: b.x, y: b.y + b.h * 0.55, z: b.z, ex: b.x, ey: b.y, ez: b.z, er: b.r, eh: b.h }; return b0 ? b0.call(this, b, by, dx, dz) : undefined; }; return () => { H.hit = h0; H.break = b0; }; };
  const SCRIPT = {   // finger scripts [tick, 'down'|'up', button] + where the target stands (px in front of the hero's start, he faces +x)
    c1: { ev: [[2, 'down', 'attack'], [5, 'up', 'attack']], d: 70, n: 60 },
    c2: { ev: [[2, 'down', 'attack'], [5, 'up', 'attack'], [13, 'down', 'attack'], [16, 'up', 'attack']], d: 74, n: 70 },
    c3: { ev: [[2, 'down', 'attack'], [5, 'up', 'attack'], [13, 'down', 'attack'], [16, 'up', 'attack'], [26, 'down', 'attack'], [29, 'up', 'attack']], d: 80, n: 100 },
    c3_beside: { id: 'c3', ev: [[2, 'down', 'attack'], [5, 'up', 'attack'], [13, 'down', 'attack'], [16, 'up', 'attack'], [26, 'down', 'attack'], [29, 'up', 'attack']], d: -10, side: 100, n: 100, noJar: true },   // WHIP3: nobody in front, the target beside him
    sweep: { ev: [[2, 'down', 'roll'], [5, 'up', 'roll'], [12, 'down', 'attack'], [15, 'up', 'attack']], d: 250, n: 90, stick: true },
    whip: { ev: [[2, 'down', 'attack'], [52, 'up', 'attack']], d: 170, n: 110 },
    plunge: { ev: [[2, 'down', 'jump'], [5, 'up', 'jump'], [14, 'down', 'attack'], [17, 'up', 'attack']], d: 46, n: 90 },
  };
  /** the drawn lash against a body (axis ex,ez, radius er, from ey up eh): smallest distance of a drawn node to the body surface (0 = touching or inside) */
  const DRAWN = new Float32Array(sc.whip.n * 3), drawnLash = (a) => (sc.whip.drawn ? sc.whip.drawn(a, DRAWN) : sc.whip.sample(a, DRAWN));   // the centre line the mesh is built from (WHIP2: whip.drawn)
  const lashOn = (a, C) => { const w = sc.whip, n = w.n, N = drawnLash(a); let m = 1e9; for (let i = 2; i < n; i++) { const o = i * 3, x = N[o], y = N[o + 1], z = N[o + 2]; const dh = Math.max(0, Math.hypot(x - C.ex, z - C.ez) - C.er - 2), dv = y < C.ey - 4 ? C.ey - 4 - y : y > C.ey + C.eh + 4 ? y - C.ey - C.eh - 4 : 0; const d = Math.hypot(dh, dv); if (d < m) m = d; } return m; };
  const tipDrawn = (a) => { const w = sc.whip, o = (w.n - 1) * 3, N = drawnLash(a); return [N[o], N[o + 1], N[o + 2]]; };
  // the audio engine counts in its own clock (the 100 ms budget window, the same-instant spread): one tick must take one tick of real time around a hit
  let tReal = performance.now(); const pace = async () => { const w = tReal + 16.7 - performance.now(); if (w > 0.5) await new Promise((r) => setTimeout(r, w)); tReal = performance.now(); };
  const run = async (move, target, rate) => {
    const S = SCRIPT[move], h = hero(); let e = null, b = null;
    if (target === 'jar' && S.noJar) return null;
    W.put(X0, Z0, DX, DZ); h.reso = 0; for (let i = 0; i < 20; i++) g.tick(1 / 60);
    let sx = DX, sz = DZ;
    if (target === 'jar') {
      // THE HERO STANDS TOO (MAGICFIX 2026-11-29): he used to be put d px to the LEFT of the first whole breakable, whatever is there. In the graveyard that spot has no floor
      // (inside the wall beside the first urn), in the village a crate stands on it; since HOPFIX the rules do not let a body rest inside a solid and move him off -
      // the rules' hit shape still broke the jar, the drawn lash struck where he no longer faced it ("reach 11 frames late"). Now: the first side of the first
      // whole breakable where there is floor on the jar's level all the way and where he is still on his spot after 20 ticks.
      const lvl = (x, z, y0) => { const gy = W.ground(x, z); return Number.isFinite(gy) && Math.abs(gy - y0) < 3; };
      pick: for (const q of sim().breakables) { if (q.broken) continue; const y0 = W.ground(q.x, q.z);
        for (const sd of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
          const x = q.x + sd[0] * S.d, z = q.z + sd[1] * S.d; let free = Number.isFinite(y0); for (let r = 0; free && r <= S.d; r += 30) free = lvl(x - sd[0] * r, z - sd[1] * r, y0);
          const cl = sim().clearLine ? Math.max(0, S.d - (q.r ?? 14) - 16) : 0;   // nothing solid between him and the jar (three lines 18 px apart, as W.straight asks): a roll that is turned aside by a stone is not the row either
          for (const o of [-18, 0, 18]) if (free && cl > 0 && !sim().clearLine(x - sd[1] * o, z + sd[0] * o, x - sd[0] * cl - sd[1] * o, z - sd[1] * cl + sd[0] * o, y0 + 40)) free = false;
          if (!free) continue; W.put(x, z, -sd[0], -sd[1]); for (let i = 0; i < 20; i++) g.tick(1 / 60);
          if (!q.broken && Math.hypot(h.x - x, h.z - z) <= 1 && Math.abs(h.y - y0) < 3) { b = q; sx = -sd[0]; sz = -sd[1]; rec.jarAt = [Math.round(q.x), Math.round(q.z), sd[0], sd[1]]; break pick; }
        } }
      if (!b) return null;
    }
    else e = W.enemy(target, X0 + S.d * DX - (S.side ?? 0) * DZ, Z0 + S.d * DZ + (S.side ?? 0) * DX, {});
    if (e && target === 'bat' && move === 'plunge') { e.hover = 48; e.y = e.gy + e.hover; e._py = e.y; }   // WHIP3: the bat at the bottom of its dive (see the head of this file) - asleep at 96 px the plunge of this script does not reach it
    const B0 = e ? { ex: e.x, ey: e.y, ez: e.z, er: e.r, eh: e.h } : b ? { ex: b.x, ey: b.y, ez: b.z, er: b.r, eh: b.h } : null;   // the target's body before it is struck: the lash is watched against it from the first frame (it used to be watched from the hit tick on - a lash that was through the enemy a tick early went unseen)
    rec.frame = 0; rec.hit = null; rec.brk = null; rec.any = null; rec.jar = b;   /* (only the row's own breakable counts: the wide third hit also breaks a jar that stands beside or behind - a hit to the side, not this row) */ rec.fxAt.length = 0; rec.snd.length = 0; rec.buzz.length = 0;
    const un = hookHit(S.id ?? move), fr = [], held = new Set(); let simT = sim().time, drawn = 0; const PUT = e ? [e.x, e.z] : null;
    for (let i = 0; i < S.n; i++) {
      for (const q of S.ev) if (q[0] === i) { if (q[1] === 'down') { W.down(q[2]); held.add(q[2]); } else { W.up(q[2]); held.delete(q[2]); } }
      if (S.stick) { W.stick(sx, sz); if (i % 8 === 0 && !rec.hit && !rec.brk) { g.alpha = 1; g.render(); } }   // (the pad lets go of a held stick when the HUD is not drawn for a while)
      h.hp = h.hpMax; await pace(); g.tick(1 / 60);
      const moved = sim().time !== simT; simT = sim().time;
      if (rec.hit && rec.hit.pin === undefined) { const pn = sc.whip.pin, hx = hero(); rec.hit.pin = pn && pn.e0 < 1 ? +pn.ang.toFixed(3) : 0; rec.hit.geo = [hx.x, hx.z, hx.dirX, hx.dirZ, sc.whip.root.x, sc.whip.root.z, rec.hit.e.y - (rec.hit.e.gy ?? rec.hit.e.y)].map((q) => +(+q).toFixed(1)); }   // MAGICFIX: is this a hit to the side of the strike (the whip's own pin)? + where everything stood
      for (const al of rate === 120 ? [0.25, 0.75] : [0.5]) {
        rec.frame++; if ((rec.hit || rec.brk) && drawn < 4) { g.alpha = al; g.render(); drawn++; }   // only the frames of the hit tick and the next are really drawn (software WebGL is slow); every value below is state the draw reads
        const hh = hero(), a = sc._hitSnap ? 1 : al, tp = tipDrawn(a), C = rec.hit ?? rec.brk, tg = rec.hit ? rec.hit.e : null, CB = C ?? B0;
        fr.push({ f: rec.frame, tick: i, moved, key: [hh._px + (hh.x - hh._px) * a, tp[0], tp[1], tp[2], tg ? tg._px + (tg.x - tg._px) * a : 0].map((q) => Math.round(q * 100)).join(','),
          tipD: C ? Math.hypot(tp[0] - C.x, tp[1] - C.y, tp[2] - C.z) : -1, bodyD: CB ? lashOn(a, CB) : -1, flash: tg && tg._a3 ? tg._a3.hitAge >= 0 && tg._a3.hitAge < 0.14 : false, pose: tg ? ['hurt', 'stagger', 'death'].includes(tg.anim) || tg.state === 'dead' : false,
          num: sc.numbers.some((q) => q.on && q.t < 0.05), stop: F.stop > 0, fxT: fx.time });
      }
      if (rec.hit && rec.frame - rec.hit.frame > (rate === 120 ? 36 : 18)) break;
      if (rec.brk && !rec.hit && rec.frame - rec.brk.frame > (rate === 120 ? 24 : 12)) break;
    }
    for (const q of held) W.up(q); W.stick(0, 0); un();
    const C = rec.hit ?? rec.brk; let out = null;
    if (C) {
      const f0 = C.frame + 1;   // the first frame drawn after the tick of the hit (rec.frame counts drawn frames; the hit happened inside the tick before frame f0)
      const first = (p) => { const q = fr.find((x) => x.f >= f0 - 2 && p(x)); return q ? q.f : null; };
      // a drawn node of the lash touches the target's body: from the hit tick's first frame on - or EARLIER, when the lash was already on the body in the frames
      // just before it (walked back over at most three ticks while it touches without a gap; the frames of an earlier hit of the same combo are not counted)
      let reach = first((x) => x.f >= f0 && x.bodyD >= 0 && x.bodyD <= 1);
      { const back = rate === 120 ? 6 : 3; let k = fr.findIndex((x) => x.f === f0); if (k >= 0 && fr[k].bodyD >= 0 && fr[k].bodyD <= 1) { let j = k; while (j > 0 && k - (j - 1) <= back && fr[j - 1].bodyD >= 0 && fr[j - 1].bodyD <= 1) j--; if (j < k && k - j < back) reach = fr[j].f; } }
      let freeze = null; for (let k = 1; k < fr.length; k++) if (fr[k].f >= f0 && fr[k].key === fr[k - 1].key) { freeze = fr[k - 1].f; break; }
      const sp = rec.fxAt.filter((q) => q.name.startsWith('hit.') && q.frame >= C.frame), tg = rec.hit ? rec.hit.e : null;
      const on = sp.length && tg ? sp.every((q) => Math.hypot(q.x - C.ex, q.z - C.ez) <= C.er + 6 && q.y >= C.ey - 2 && q.y <= C.ey + C.eh + 2) : null;   // against where the target stood when it was hit
      const snd = rec.snd.filter((q) => q.frame >= C.frame && (q.bus === 'f3_hit' || q.bus === 'f3_big' || q.bus === 'f3_enemy')), bz = rec.buzz.filter((q) => q.frame >= C.frame);
      const frozenTicks = (() => { const t = new Set(); for (const x of fr) if (x.f >= f0 && !x.moved) t.add(x.tick); let n = 0; const first0 = fr.find((x) => x.f >= f0 && !x.moved); if (!first0) return 0; for (let k = first0.tick; t.has(k); k++) n++; return n; })();
      const tipMin = Math.min(...fr.filter((x) => x.f >= f0 && x.bodyD >= 0).map((x) => x.bodyD)), tipAt = fr.find((x) => x.f === f0)?.tipD ?? -1;
      out = { move, target, rate, strength: rec.hit ? rec.hit.str : null, contact: f0, reach, freeze, spark: sp.length ? first((x) => x.f >= f0 && x.fxT > sp[0].t + 1e-7) : null, sparkAsked: sp.length ? sp[0].frame + 1 : null, sparkN: sp.length ? sp[0].n : 0, sparkOn: on, fxNames: [...new Set(rec.fxAt.filter((q) => q.frame >= C.frame && q.frame <= C.frame + 1).map((q) => q.name))].join('+'),
        flash: first((x) => x.flash), pose: first((x) => x.pose), number: first((x) => x.num), sound: snd.length ? snd[0].frame + 1 : null, soundStarted: snd.length ? snd[0].started : null, soundMs: snd.length ? 4 + Math.round(snd[0].delay * 1000) : null, buzz: bz.length ? bz[0].frame + 1 : null, buzzName: bz.length ? bz[0].name : null,
        frozenTicks, jarAt: rec.brk && !rec.hit ? rec.jarAt ?? null : null, movedPx: rec.any && PUT && rec.any.e === e ? +Math.hypot(rec.any.x - PUT[0], rec.any.z - PUT[1]).toFixed(1) : 0, pin: rec.hit ? rec.hit.pin ?? 0 : 0, geo: rec.hit ? rec.hit.geo ?? null : null, hitAt: rec.hit ? [rec.hit.x, rec.hit.y, rec.hit.z].map((q) => +q.toFixed(1)) : null, stop: rec.hit ? +(rec.hit.stop ?? 0).toFixed(3) : null, shake: rec.hit ? rec.hit.shake : null, feel: rec.hit ? rec.hit.feel : null, tipMin: +tipMin.toFixed(1), tipAt: +tipAt.toFixed(1) };
    }
    if (e && target === 'bat') e.hover = e.def.hover;   // (the staged bat goes back up)
    if (e) { e._used = false; e.x = e.homeX = -99999; e.z = e.homeZ = -99999; e._px = e.x; e._pz = e.z; e.active = false; e.state = 'idle'; e.atk = null; e.wakeBy = 'trigger'; e.stun = 0; e.kx = e.kz = 0; }
    F.stop = 0; F.slowT = 0; for (let i = 0; i < 50; i++) { hero().hp = hero().hpMax; g.tick(1 / 60); } g.alpha = 1; g.render();
    return out;
  };
  const have = KINDS_WANT.filter((k) => sim().enemies.some((q) => q.kid === k && !q.dead)), rows = [];
  const targets = [...have]; if (sim().breakables && sim().breakables.some((q) => !q.broken)) targets.push('jar');
  for (const target of targets) for (const move of Object.keys(SCRIPT)) for (const rate of [60, 120]) { if ((ONLY_T && !ONLY_T.includes(target)) || (ONLY_M && !ONLY_M.includes(move))) continue; const r = await run(move, target, rate); if (r) rows.push(r); else rows.push({ move, target, rate, miss: true }); }
  // several things struck in one tick: four soldiers (or whatever the area has most of) around the hero in the third hit; every whole breakable within 400 px broken at once
  const multi = {}; { const SND = await import('/src/v2/feel/sound.js'), qi = feel.sound.q; multi.cap = { hit: SND.FLURRY.hit[qi], enemy: SND.FLURRY.enemy[qi] }; }
  { const kind = have[0]; if (kind) { W.put(X0, Z0, 1, 0); for (let i = 0; i < 10; i++) g.tick(1 / 60); const es = []; for (let k = 0; k < 4; k++) { const a = (k * Math.PI) / 2 + 0.4; es.push(W.enemy(kind, X0 + Math.cos(a) * 78, Z0 + Math.sin(a) * 60, { fresh: k > 0 && !sim().enemies.some((q) => q.kid === kind && !q.dead && !q._used) })); }
      rec.snd.length = 0; rec.frame = 0; let n = 0; const H = sim().hooks, h0 = H.hit; H.hit = function (...A) { if (A[2].id === 'c3') n++; return h0.apply(this, A); };
      const ev = SCRIPT.c3.ev; for (let i = 0; i < 70; i++) { for (const q of ev) if (q[0] === i) { if (q[1] === 'down') W.down(q[2]); else W.up(q[2]); } hero().hp = hero().hpMax; await pace(); g.tick(1 / 60); rec.frame++; }
      H.hit = h0; const first = rec.snd.find((q) => q.bus === 'f3_hit' || q.bus === 'f3_big'), same = first ? rec.snd.filter((q) => (q.bus === 'f3_hit' || q.bus === 'f3_big') && q.frame >= first.frame + 0 && q.frame <= first.frame + 40) : [];
      const c3s = rec.snd.filter((q) => (q.bus === 'f3_hit' || q.bus === 'f3_big')); const lastFrame = c3s.length ? c3s[c3s.length - 1].frame : -1, grp = c3s.filter((q) => q.frame === lastFrame);
      multi.enemies = { kind, struck: n, asked: grp.length, started: grp.filter((q) => q.started).length, delaysMs: grp.map((q) => Math.round(q.delay * 1000)), vols: grp.map((q) => q.vol) };
      for (const e of es) { e._used = false; e.x = e.homeX = -99999; e.z = e.homeZ = -99999; e.active = false; e.state = 'idle'; e.atk = null; e.wakeBy = 'trigger'; }
      F.stop = 0; for (let i = 0; i < 40; i++) g.tick(1 / 60); } }
  { const B = (sim().breakables ?? []).filter((q) => !q.broken); if (B.length >= 2) { let best = null, bn = 0; for (const q of B) { const n = B.filter((o) => Math.hypot(o.x - q.x, o.z - q.z) < 400).length; if (n > bn) { bn = n; best = q; } }
      await new Promise((r) => setTimeout(r, 400)); rec.snd.length = 0; rec.frame = 0; const n = sim().breakAt(best.x, best.z, 400, 'sweep'); g.tick(1 / 60);
      const grp = rec.snd.filter((q) => q.bus === 'f3_enemy'); multi.jars = { broken: n, asked: grp.length, started: grp.filter((q) => q.started).length, delaysMs: grp.map((q) => Math.round(q.delay * 1000)), vols: grp.map((q) => q.vol) }; } }
  return { area: v.area, kinds: have, rows, multi, strengths: Object.fromEntries(Object.values(MOVES).map((m) => [m.id, m.strength + (m.strength !== m.str ? ' (rules ' + m.str + ')' : '')])) };
}

const L = await launch(OUT), all = [];
try {
  const page = await L.page(DEV);
  for (const area of AREAS) {
    await L.open(page, area, '&v2res=0.5');
    const r = await page.evaluate(measure, { kinds: ['skeleton_soldier', 'skeleton_mage', 'plague_corpse', 'grave_ghost', 'gravekeeper_armor', 'bat'], targets: args.targets ? String(args.targets).split(',') : null, moves: args.moves ? String(args.moves).split(',') : null });   // --targets bat,jar --moves c1,sweep: only those rows (for looking at one row; the release chain runs all)
    all.push(r);
    if (args.shots) await page.screenshot({ path: `${OUT}/feel_${area}.png` });
  }
  await page.context().close();
} catch (e) { L.errs.push('[tool] ' + (e?.stack ?? e)); }
await L.close();

const seenKinds = new Set(), rows = [];
for (const A of all) for (const r of A.rows) { const k = r.target === 'jar' ? 'jar@' + A.area : r.target; if (r.target !== 'jar' && seenKinds.has(r.target + r.move + r.rate)) continue; seenKinds.add(r.target + r.move + r.rate); rows.push({ ...r, area: A.area }); }
const rel = (r, k) => (r[k] == null ? ' -' : (r[k] - r.reach >= 0 ? '+' : '') + (r[k] - r.reach));
console.log(`[${DEV}] frames relative to the frame on which the drawn lash tip is on the contact point. 60 Hz: one frame = 16.7 ms · 120 Hz: one frame = 8.3 ms`);
console.log('move    target              Hz  reach freeze spark(on body) flash pose number sound(+ms) buzz   frozen ticks · stop s · shake · effects');
let bad = 0, n = 0, noReach = 0;
for (const r of rows) {
  if (r.miss) continue;
  if (r.reach == null) { noReach++; console.log(`${r.move.padEnd(7)} ${r.target.padEnd(19)} ${String(r.rate).padStart(3)}  the drawn lash never touched the target's body (nearest ${r.tipMin} px) · freeze ${r.freeze != null ? r.freeze - r.contact : '-'} spark ${r.spark != null ? r.spark - r.contact : '-'} (frames after the hit tick's first frame)`); continue; }
  n++; const offs = ['freeze', 'spark', 'flash', 'number', 'sound', 'buzz'].filter((k) => r[k] != null && !(k === 'number' && r.target === 'jar')).map((k) => r[k] - r.reach), worst = offs.reduce((m, q) => Math.max(m, Math.abs(q)), 0); if (worst > 1 || r.sparkOn === false) bad++;
  console.log(`${r.move.padEnd(7)} ${r.target.padEnd(19)} ${String(r.rate).padStart(3)}  ${String(r.reach - r.contact).padStart(3)}   ${rel(r, 'freeze').padStart(3)}    ${rel(r, 'spark').padStart(3)} ${r.sparkOn == null ? '      ' : r.sparkOn ? '(on)  ' : '(OFF) '}    ${rel(r, 'flash').padStart(3)}  ${rel(r, 'pose').padStart(3)}   ${rel(r, 'number').padStart(3)}   ${rel(r, 'sound').padStart(3)} ${r.soundMs != null ? '(+' + r.soundMs + ')' : '     '}${r.soundStarted === false ? ' NOT STARTED' : ''} ${rel(r, 'buzz').padStart(3)} ${String(r.buzzName ?? '').padEnd(6)} ${r.frozenTicks} · ${r.stop ?? '-'} · ${r.shake ?? '-'} · ${r.fxNames}${worst > 1 ? '   <-- more than one frame apart' : ''}`);
}
ok(`every hit: freeze, spark, flash, number, sound and vibration within one display frame of the lash reaching the target (${n} measured hits at 60 and 120 Hz)`, n > 0 && bad === 0, `${bad} hits with something more than one frame away or a spark off the body`);
ok('the drawn lash touches the target in every measured hit', noReach === 0, `${noReach} without`);
{ const mv = rows.filter((r) => !r.miss && r.movedPx > 1), sd = rows.filter((r) => !r.miss && r.pin);
  ok('every target stood where it was put until it was struck (no row measured a target on the move)', mv.length === 0, mv.length ? mv.map((r) => `${r.move} ${r.target} ${r.rate}: ${r.movedPx} px`).join(' · ') : 'the area\'s wake triggers were set off before the first row');
  if (sd.length) console.log('NOTE hits to the side of the strike (the whip turns its drawn lash over to them in 0.07 s of real time, docs/v2/WHIP.md 3): ' + sd.map((r) => `${r.move} ${r.target} ${r.rate} (${Math.round(r.pin * 57.3)} deg)`).join(' · ')); }
// ROWS THAT MEASURED NOTHING (MAGICFIX-VERIFY 2026-11-29): a row whose move never struck its target is skipped above (r.miss) and judged by no line. Two are so by nature - the jar
// is broken by the first hit, c2 and c3 find nothing left - but "plunge on a bat" was measured in APK 14's chain and measures nothing since 2026-11-29 (the cause is not looked into).
// They are named here so that a row cannot drop out of the table unseen. A NOTE, not a limit. (WHIP3: the cause was the bat's height - the row is staged now, see the head.)
{ const ms = rows.filter((r) => r.miss && !(r.move === 'c3_beside' && r.target === 'jar')); if (ms.length) console.log('NOTE rows that measured nothing (not judged): ' + [...new Set(ms.map((r) => `${r.move} ${r.target}`))].join(' · ')); }
// the strength table, from the measured rows at 60 Hz against the first kind that has all moves
const st = {}; for (const r of rows) if (!r.miss && r.rate === 60 && r.feel && !st[r.move]) st[r.move] = r;
console.log('\nstrength per move (60 Hz, first measured target): move · feel strength · frozen ticks · hit-stop s · shake added · kick · zoom · vibration · sound layers');
for (const m of Object.keys(st)) { const r = st[m]; console.log(`  ${m.padEnd(7)} ${String(r.strength).padEnd(2)} ${String(r.frozenTicks).padStart(2)} ticks  ${r.stop} s  shake ${r.shake}  kick ${r.feel.kick}  zoom ${r.feel.zoom}  ${r.feel.haptic}  ${r.feel.layers ?? '?'} layers  (on ${r.target})`); }
const cls = (m) => st[m]?.frozenTicks ?? 0;
const hv = cls('sweep') || cls('plunge');   // the H class: the sweep when it was measured, else the plunge (same strength)
if (!cls('sweep')) console.log('NOTE the sweep was not measured against an enemy: this tool\'s finger script (roll, attack) did not land it on the standing target - it is the same swing code with strength H (like the plunge)');
ok('light < medium < heavy: the first hit freezes fewer ticks than the second, the second fewer than the sweep / plunge, those fewer than the third hit and the charged coil', cls('c1') < cls('c2') && cls('c2') < hv && hv < cls('c3') && cls('whip') >= cls('c3'), ['c1', 'c2', 'sweep', 'plunge', 'c3', 'whip'].map((m) => m + ' ' + cls(m)).join(' · '));
for (const A of all) {
  if (A.multi.enemies) { const q = A.multi.enemies; ok(`${A.area}: ${q.struck} x ${q.kind} struck by one third hit start ${q.started} hit sounds, spread ${q.delaysMs.join(' / ')} ms`, q.struck >= 2 && q.started >= Math.min(q.struck, A.multi.cap.hit) && q.started <= Math.min(q.struck, A.multi.cap.hit + 1), `asked ${q.asked}, levels ${q.vols.join(' / ')}; a flurry holds ${A.multi.cap.hit} at this quality, a finishing blow sounds beside it - src/v2/feel/sound.js FLURRY`); }
  if (A.multi.jars && A.multi.jars.broken < 2) console.log(`NOTE ${A.area}: only ${A.multi.jars.broken} whole breakable left within reach after the rows above - several at once not judged here`);
  else if (A.multi.jars) { const q = A.multi.jars; ok(`${A.area}: ${q.broken} breakables broken in one tick start ${q.started} break sounds, spread ${q.delaysMs.join(' / ')} ms`, q.broken >= 2 && q.started === Math.min(q.broken, A.multi.cap.enemy), `asked ${q.asked}, levels ${q.vols.join(' / ')}; the queue holds ${A.multi.cap.enemy}`); }
}
fs.writeFileSync(`${OUT}/feel.json`, JSON.stringify({ device: DEV, areas: all, rows }, null, 1));
for (const e of L.errs) { console.log('ERR ' + e); fails++; }
console.log(fails ? `FAILED: ${fails}` : 'ALL OK');
process.exit(fails ? 1 : 0);
