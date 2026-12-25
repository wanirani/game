// CHAPTER 5 PLAYED BY AN HONEST TOUCH BOT (made by HOST out of chapter2_play.mjs, 2026-12-24): the same page part, ?piece=4, the beats of 「5장 — 새벽의 서약」 (docs/v2/PIECE4.md 8.1).
//   node tools/v2/chapter5_play.mjs --out <dir> --from tools/v2/fixtures/saves_p2/e_card_r2_open.json [--to <event id>] [--max-seconds 500] [--shots 1] [--only <beat> --keep 1] [--device fold_open] [--res 0.5] [--budget 1]
//   node tools/v2/chapter5_play.mjs --out <dir> --from last          goes on after the last beat that saved (a run is cut into pieces of --max-seconds)
//   node tools/v2/chapter5_play.mjs --out <dir> --lab 1              the hands of the bot tried in the hall lab2: lean, still fire, fog, Bran on his mark, a plate, the shut way out
// HONEST PLAY: input goes in through the pad's own pointer handlers only. The bot reads the game's state to decide where to walk. Every help is written down with its beat, its reason and what was done.
// THE BEATS STAND IN ONE TABLE near the end of this file (between the two lines BEATS): one row = one thing a player does. The hands: walk, useSpot, ring, light (a call of Sera), lean, bran (a call on a floor mark), plate, groupBeat, go, brother / reliefBeat (a brother to his knee, Bran called beside him), heatBeat (the white iron), roomBeat.
// Output: <out>/table.md + table.json, <out>/state.json, <out>/saves/<nnn>_<event id>.json, <out>/shots/<nnn>_<beat>.png, <out>/seen.txt.
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import { start } from '../serve.mjs';
import { contextOptions } from '../qa/lib/viewports.mjs';
import { Touch, ensureTouchMode } from '../qa/lib/touch.mjs';
import { installBot } from './game_bot.mjs';

const args = Object.fromEntries(process.argv.slice(2).reduce((a, v, i, arr) => { if (v.startsWith('--')) a.push([v.slice(2), arr[i + 1] && !arr[i + 1].startsWith('--') ? arr[i + 1] : true]); return a; }, []));
// --out is required since 2026-11-18: a run without --from clears the numbered saves and stills of its folder, and a bare call (or "--help") once wiped another run's saves.
if (args.help || !args.out || args.out === true) { console.error('usage: node tools/v2/chapter5_play.mjs --out <dir> [--max-seconds 500] [--from last | <event id> | <save file>] [--to <event id>] [--shots 1] [--only <beat> --keep 1] [--device fold_open] [--res 0.5] [--budget 1] [--root <tree>] [--die tonight|past] [--crate 1]\n  --out is required: a run without --from CLEARS the numbered saves and stills in that folder.'); process.exit(2); }
const OUT = String(args.out), DEV = String(args.device || 'fold_open'), RES = Number(args.res ?? 0.5), VERB = !!args.verbose;
const MAXS = Number(args['max-seconds'] ?? 0), T0 = Date.now();
const SHOTS = !!args.shots && String(args.shots) !== '0', FROM = args.from ? String(args.from) : null, TO = args.to ? String(args.to) : null, KB = Number(args.budget ?? 1);
const DIE = args.die && args.die !== true ? String(args.die) : null, CRATE = !!args.crate && String(args.crate) !== '0', DOORPAST = !!args['door-past'] && String(args['door-past']) !== '0';
const EXE = '/opt/pw-browsers/chromium-1194/chrome-linux/chrome';
const GL_ARGS = ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'];
const DIFF = args['red-moon'] ? 'red' : args.story ? 'story' : args.normal ? 'normal' : null; if (args.wood && String(args.wood) !== '0') process.env.WOOD = '1';   // ROAD: --red-moon | --story | --normal = the difficulty the save is given (without one: what the save says) · --wood 1 = the wooden block first, the shut door, the way back for the stone
const LAB = !!args.lab && String(args.lab) !== '0';
const BRANP = !!args.bran && String(args.bran) !== '0', PLAY = (args.cut ? '&v2play=0' : args.sera ? '&v2play=1' : '') + (args.bran ? '&branplay=' + (BRANP ? 1 : 0) : '');   // ROUND 4: --bran 1 = Bran is played in the corridor and in part III, --bran 0 = he is only called (without it: as the tree is set)
//   // AUDIT: --cut 1 = Sera is only called, --sera 1 = she is played in the chapel and in the bind (without either: as the tree is set)
const SAVES = `${OUT}/saves`, SHOTD = `${OUT}/shots`, SF = `${OUT}/state.json`;
fs.mkdirSync(SAVES, { recursive: true }); fs.mkdirSync(SHOTD, { recursive: true });
if (!args.from) for (const d of [SAVES, SHOTD]) for (const f of fs.readdirSync(d)) if (/^\d{3}_.*\.(json|png)$/.test(f)) fs.rmSync(`${d}/${f}`);   // a clean run starts with empty save and still folders (only this tool's own files)
const { makeStory } = await import('../../src/v2/data/index.js'); const EVENTS = makeStory(4).EVENTS;
const log = (m) => console.log(`${new Date().toISOString().slice(11, 19)} ${m}`);

// ───────── state of the audit (kept on disk so a cut-off run continues) ─────────
let ST = { started: new Date().toISOString(), rows: {}, beats: [], helps: [], errors: [], lost: [], warnings: [], notes: [], num: { ticks: 0, deaths: 0, crossings: 0, saves: 0, storySaves: 0, lostWay: [], fights: [], maxNoSave: 0, lastSaveT: 0, blocks: {} }, lastT: 0 };
let resume = null;
if (FROM) {
  const files = fs.readdirSync(SAVES).filter((f) => f.endsWith('.json')).sort();
  let f = FROM === 'last' ? files[files.length - 1] : fs.existsSync(FROM) ? FROM : files.filter((x) => x.replace(/^\d+_/, '').replace(/\.json$/, '') === FROM).pop();
  if (!f) { console.error('no save to continue from: ' + FROM); process.exit(2); }
  if (!f.includes('/')) f = `${SAVES}/${f}`;
  resume = JSON.parse(fs.readFileSync(f, 'utf8')); resume.file = f; if (!resume.save) resume = { save: resume, file: f }; if (DIFF) resume.save = { ...resume.save, ch: { ...(resume.save.ch ?? {}), diff: DIFF } };
  if (fs.existsSync(SF)) { try { ST = JSON.parse(fs.readFileSync(SF, 'utf8')); } catch { /* start a new record */ } }
  ST.notes.push(`resumed ${new Date().toISOString()} from ${f} (after beat ${resume.beat} "${resume.beatId}")`);
}
const saveState = () => fs.writeFileSync(SF, JSON.stringify(ST));

/** in the page: taps, the fast-forward loop, the story spy, routes on the scene's own collision world, jump / echo assistance for the bot */
function installCa() {
  const g = window.__game, v = window.__v2, B = window.__bot;
  const fire = (type, id, x, y) => window.dispatchEvent(new PointerEvent(type, { pointerId: id, pointerType: 'touch', isPrimary: false, clientX: x, clientY: y, bubbles: true, cancelable: true, button: 0, buttons: type === 'pointerup' ? 0 : 1, width: 12, height: 12, pressure: type === 'pointerup' ? 0 : 0.5 }));
  const toClient = (lx, ly) => { const r = g.canvasRect, s = v.scene.state; return [r.x + lx / s.viewW * r.w, r.y + ly / s.viewH * r.h]; };
  const A = (window.__ca = { ticks: 0, raised: [], open: [], completed: [], lr: [], dlgT: 0, taps: 0, pills: 0, choice: 0, lost: [], passive: false, wantJump: false, jumpHold: 0, jumpCd: 0, echoCd: 0, echoHold: 0, echoes: 0, jumps: 0, deaths: 0, _dead: false, kills: 0, mods: null, autoEcho: true });
  const H = v.scene.host, EV = H.STORY.EVENTS;
  const get = (d, k) => { let x = d; for (const q of k.split('.')) x = x == null ? undefined : x[q]; return x; };
  // read-only spy: which sequences does this engine event start? (same test the runner makes: not done, data matches, conditions hold)
  const orig = H.st.story;
  H.st.story = (name, d, api) => {
    try {
      if (!name.startsWith('play.')) {
        const hits = [];
        for (const e of EV) { if (e.on !== name) continue; if (e.once !== false && H.st.isDone(e.id)) continue; let ok = true; for (const k in e.match ?? {}) if (get(d, k) !== e.match[k]) { ok = false; break; } if (!ok) continue; if (!H.st.test(e.if ?? null, e.ifAny ?? null)) continue; hits.push(e.id); }
        const key = name + ':' + (d?.event ?? d?.talk ?? d?.group ?? d?.id ?? d?.area ?? d?.phase ?? '');
        if (name !== 'enemy.kill') { A.lr.push(key); if (A.lr.length > 40) A.lr.shift(); }
        if (A.raised.length < 3000) A.raised.push({ t: A.ticks, key, hits, area: v.area, again: !!d?.again, refused: !!d?.refused, locked: d?.locked ?? null });
        for (const id of hits) A.open.push({ id, t0: A.ticks, seen0: H.seen.length, on: key, area: v.area });
      }
    } catch (e) { console.warn('[audit] spy failed', e); }
    return orig(name, d, api);
  };
  for (const c of document.querySelectorAll('canvas')) c.addEventListener('webglcontextlost', () => A.lost.push({ t: A.ticks, area: v.area }));
  A.draw = () => { g.alpha = 1; g.render(); };
  const pad = () => v.scene.hud.metrics?.().pad?.buttons ?? [];
  const btn = (id) => pad().find((q) => q.id === id) ?? null;
  A.relJump = () => { if (A.jumpHold > 0) { const b = btn('jump'); if (b) fire('pointerup', 13, b.cx, b.cy); A.jumpHold = 0; } if (A.ultHold > 0) { const b = btn('burst') ?? A.ultB; fire('pointerup', 17, b.cx, b.cy); A.ultHold = 0; A.ultCd = 45; } if (A.echoHold > 0) { const b = btn('bell'); if (b) fire('pointerup', 15, b.cx, b.cy); A.echoHold = 0; } };
  // the bot's brain plus: long jump presses where the way goes up a ledge or over a gap, a short ring of the bell at hidden ghosts and at the queen's scream / song
  const dec0 = B.decide;
  B.decide = () => {
    if (A.path && v.ready && v.scene.sim) A.follow();
    const o = dec0(), sc = v.scene, sim = sc.sim; A.wantJump = false; A.wantEcho = false;
    if (!v.ready || !sim) return o;
    const h = sim.hero;
    if (A.passive) {   // let himself be struck: walk up to the nearest enemy and stand there, no blow, no guard, no roll
      o.attack = false; o.guard = false; o.dash = false; o.mx = 0; o.mz = 0; let bd = 1e9, be = null;
      for (const e of sim.enemies) { if (e.dead || e.state === 'dead') continue; const dd = Math.hypot(e.x - h.x, e.z - h.z); if (dd < bd) { bd = dd; be = e; } }
      if (be && bd > 46) { o.mx = (be.x - h.x) / bd; o.mz = (be.z - h.z) / bd; }
    }
    // an attack that cannot be guarded (the plague corpse's grab) is rolled away from, as the roll tutorial teaches (CHAPTER lane: the bot used to guard it and be struck)
    if (!A.passive && h.onGround && !(h.rollCd > 0) && !(h.dashT > 0) && !sc.hud.modal) { const E = sim.enemies; for (let i = 0; i < E.length; i++) { const e = E[i], a = e.atk; if (e.dead || e.state !== 'attack' || !a || a.guard !== 'break' || a.pulse || a.air || e.phase !== 'windup' || e.tele < 0.5) continue; const dx = h.x - e.x, dz = h.z - e.z, d = Math.hypot(dx, dz) || 1, reach = (a.box ? a.box.f1 : a.radius ? a.radius.r : 80) + (a.lunge ?? 0) + 30; if (d > reach) continue; let ux = dx / d, uz = dz / d; { const X = sc.area?.exits ?? [], nearExit = (x, z) => X.some((q) => x > q.x0 - 90 && x < q.x1 + 90 && z > q.z0 - 90 && z < q.z1 + 90), ok = (vx, vz) => !nearExit(h.x + vx * 140, h.z + vz * 140) && sc._spotOk({ x: h.x + vx * 110, z: h.z + vz * 110, y: h.y }); if (!ok(ux, uz)) { const c = [[uz, -ux], [-uz, ux], [-ux, -uz]].find((q) => ok(q[0], q[1])); if (c) { ux = c[0]; uz = c[1]; A.sideRolls = (A.sideRolls ?? 0) + 1; } } }   /* not out of the area through an exit behind him, not into a wall: sideways, else past the enemy */ o.mx = ux; o.mz = uz; o.dash = true; o.attack = false; o.guard = false; A.rolls = (A.rolls ?? 0) + 1; break; } }
    // THE BACK DOOR (main session, 11-19): the brain steps and rolls straight away from every wind-up and knows no exits. On that night's graveyard road three corpses winding up in turns
    // walked him 400 px back and out of the area - three runs in seven once the rules carried his roll presses (more of his rolls come out). While a fight is on (an enemy awake within
    // 600 px) an open exit he is not walking to (pushExit names the one he is: A.exitGoal) is a wall to him: a step or a roll that would carry him into its box (24 px around it) loses
    // its part toward the box. Only then and only that near: the belltower's stair begins 60 px beside the door, and a wider wall with no fight on stopped him at its foot for 7200 ticks.
    if (!A.passive && (o.mx || o.mz) && !sc.hud.modal) {
      const X = sc.area?.exits ?? [], EN = sim.enemies; let fight = false, ne = null, nd = 1e9;
      for (let i = 0; i < EN.length; i++) { const e = EN[i]; if (e.active && !e.dead && e.state !== 'dead' && Math.abs(e.x - h.x) < 600 && Math.abs(e.z - h.z) < 600) { fight = true; if (Math.abs((e.gy ?? e.y) - h.y) < 90) { const dd = Math.hypot(e.x - h.x, e.z - h.z); if (dd < nd) { nd = dd; ne = e; } } } }
      // STORY (11-19): the 24 px wall kept his steps and rolls out of the exit's box, but a knock-back from its edge still carried him in (one run in nine on that night's graveyard
      // road). A RETREAT - a move away from the nearest awake enemy on his own floor - now stops 200 px before the box: he stands his ground out of a knock-back's reach.
      // Every other move (toward a way point, toward an enemy) keeps the 24 px, so the belltower's stair that begins 60 px beside the door is climbed as before.
      const md = Math.hypot(o.mx, o.mz) || 1, retreat = !!ne && nd > 1 && (o.mx * (h.x - ne.x) + o.mz * (h.z - ne.z)) / (md * nd) > 0.3;
      for (let i = 0; fight && i < X.length; i++) {
        const q = X[i]; if (q.locked || q.id === A.exitGoal) continue;
        const d = Math.hypot(o.mx, o.mz) || 1, far = o.dash ? 175 : 40, n = o.dash ? 4 : 1, m = retreat ? 200 : 24; let into = false;
        for (let k = 1; k <= n && !into; k++) { const ex = h.x + (o.mx / d) * far * k / n, ez = h.z + (o.mz / d) * far * k / n; into = ex > q.x0 - m && ex < q.x1 + m && ez > q.z0 - m && ez < q.z1 + m; }
        if (!into) continue;
        const cx = Math.max(q.x0, Math.min(q.x1, h.x)) - h.x, cz = Math.max(q.z0, Math.min(q.z1, h.z)) - h.z, cl = Math.hypot(cx, cz); if (cl < 1) continue;   // (already inside the box: the scene takes him)
        const nx = cx / cl, nz = cz / cl, dot = (o.mx * nx + o.mz * nz) / d; if (dot <= 0) continue;
        const rx = o.mx / d - nx * dot, rz = o.mz / d - nz * dot, rl = Math.hypot(rx, rz);
        if (rl > 0.25) { o.mx = (rx / rl) * d; o.mz = (rz / rl) * d; if (o.dash && !sc._spotOk({ x: h.x + (rx / rl) * 110, z: h.z + (rz / rl) * 110, y: h.y })) o.dash = false; }
        else { o.mx = 0; o.mz = 0; o.dash = false; }   // nothing of it is left: he stands his ground
        A.doorTurns = (A.doorTurns ?? 0) + 1; if (retreat) A.doorStands = (A.doorStands ?? 0) + 1;
      }
    }
    if (o.jump) { A.wantJump = true; o.jump = false; }
    if (!o.attack && !o.guard && !o.dash && (o.mx || o.mz) && h.onGround && A.mods) {
      const d = Math.hypot(o.mx, o.mz), ux = o.mx / d, uz = o.mz / d, W = sc.W, y0 = h.y, gnd = A.mods.world.groundAt;
      const ga = gnd(W, h.x + ux * 19, h.z + uz * 19, y0 + 125);
      if (Number.isFinite(ga) && ga - y0 > 19) A.wantJump = true;
      else if (!Number.isFinite(ga) || ga < y0 - 60) { for (let s = 50; s <= 150; s += 14) { const q = gnd(W, h.x + ux * s, h.z + uz * s, y0 + 30); if (Number.isFinite(q) && q > y0 - 105) { A.wantJump = true; break; } } }
    }
    if (A.autoEcho && !A.passive && sc._caps?.bell && h.bellOk && !(h.bellCd > 0) && A.echoCd <= 0 && !sc.hud.modal) {
      let want = false; const E = sim.enemies;
      for (let i = 0; i < E.length; i++) { const e = E[i]; if (e.dead || e.state === 'dead' || !e.active) continue; const dd = Math.hypot(e.x - h.x, e.z - h.z);
        if (e.def?.fade != null && !e.solid && dd < 230) want = true;
        else if (e.def?.boss && dd < 420 && e.atk && (e.atk.id === 'scream' || e.atk.id === 'song') && e.state === 'attack') want = true; }
      if (window.__near3?.(sim, h)) want = true;   // 2026-12-24: the bell is a blow: with three round him he rings
      if (want) A.wantEcho = true;
    }
    A.lastO = (o.mx || o.mz ? 'stick ' + o.mx.toFixed(2) + ',' + o.mz.toFixed(2) : 'no stick') + (o.attack ? ' attack' : '') + (o.guard ? ' guard' : '') + (o.dash ? ' roll' : '') + (A.wantJump ? ' jump' : '');
    return o;
  };
  /** what the bot was doing when a walk ran out of its budget (main session, 11-19: 'budget used' alone never said why) */
  A.why = () => { try { const sc = v.scene, sim = sc.sim, h = sim.hero, P = A.path, tg = sim.enemies.find((e) => e.id === B.tgId && !e.dead && e.state !== 'dead'); let nb = null, nd = 1e9; for (const e of sim.enemies) { if (e.dead || e.state === 'dead') continue; const d = Math.hypot(e.x - h.x, e.z - h.z); if (d < nd) { nd = d; nb = e; } }
    return 'bot: ' + (P ? 'way point ' + A.wi + '/' + P.length + ' (' + Math.round(P[A.wi][0]) + ',' + Math.round(P[A.wi][1]) + ')' : 'flat route') + '; last decision ' + (A.lastO ?? '-') + '; target ' + (tg ? tg.kind + '@' + Math.round(tg.x) + ',' + Math.round(tg.z) + ',y' + Math.round(tg.y) + ' ' + tg.state + (tg.active ? ' awake' : ' asleep') : 'none') + '; nearest enemy ' + (nb ? nb.kind + ' ' + Math.round(nd) + ' px y' + Math.round(nb.y) + ' ' + nb.state + (nb.active ? ' awake' : ' asleep') : 'none') + '; hero ' + (h.onGround ? 'on the ground' : 'in the air') + (h.move ? ' in ' + h.move.id : '') + (h.act ? ' act ' + h.act : '') + (h.guard ? ' guarding' : '') + '; off-wall starts ' + (A.offWall ?? 0) + ', door turns ' + (A.doorTurns ?? 0); } catch (e) { return 'bot: (state not readable: ' + (e?.message ?? e) + ')'; } };
  // ── THE BRIDE (ROAD, round 3): brideBot of play_bot.mjs thinks, five fingers on the pad do it (the same way as bride_page.mjs). It is on only while A.bride is set and he stands in her room; talks and cuts are tapped as everywhere
  const BF = (A.bf = { down: {}, tm: {}, inp: {}, st: {}, stick: false, press: {}, falls: 0, uses: {}, wins: {} }), BID = { attack: 41, roll: 42, jump: 43, skill: 44, bell: 45, burst: 46 };
  const bset = (k, on) => { const b = btn(k); if (!b || !!BF.down[k] === on) return; BF.down[k] = on; if (on) BF.press[k] = (BF.press[k] ?? 0) + 1; fire(on ? 'pointerdown' : 'pointerup', BID[k], b.cx, b.cy); };
  A.bup = () => { for (const k in BID) bset(k, false); if (BF.stick) { fire('pointerup', 21, B.ts.x0, B.ts.y0); BF.stick = false; } BF.tm = {}; };
  A.brideIn = () => { const h = v.scene.sim?.hero; if (h) BF.in = h.x > 10190 || (BF.in && h.x > 9700); return !!A.bride && !!h && v.area === 'convent_now' && BF.in && v.scene.sim.enemies.some((e) => e.def?.boss && !e.dead && e.state !== 'dead'); };
  A.capIn = () => A.captain && v.area === 'forge_now' && !!v.scene.sim?.cap && v.scene.sim.enemies.some((e) => e.kind === 'gareth' && e.active && !e.dead && e.state !== 'dead');   // (HOLD: the captain is fought by captainBot with the same five fingers; the rings of the anvil are jumped)
  A.branIn = () => v.scene.sim?.kit?.id === 'bran';   // ROUND 4: he is Bran: branBot of play_bot.mjs with the same fingers, along the way the beat has planned
  A.brideStep = () => {
    const s = v.scene.sim, I = BF.inp, S = B.ts; if (S.stick) B.touchEnd(); A.relJump(); if (s.kit?.id === 'sera') { if (!BF.sera) { BF.sera = s.time || 1; A.bup(); BF.stick = false; } window.__sb(s, I, BF.st2 ??= {}); } else if (A.branIn()) { if (A.path) A.follow(); const G = A.path ? A.path[A.wi] : A.flat?.[0] ?? null; window.__brb(s, I, BF.st4 ??= {}, { goal: G, k: A.branK }); if (I.ult) BF.oath = (BF.oath ?? 0) + 1; } else if (A.capIn()) window.__cb(s, I, BF.st3 ??= {}); else { if (BF.sera) { (BF.binds ??= []).push(+(s.time - BF.sera).toFixed(1)); BF.sera = 0; } window.__bb(s, I, BF.st); }   /* (AUDIT: bound by the thorns, the player is Sera) */
    if (!BF.stick) { fire('pointerdown', 21, S.x0, S.y0); BF.stick = true; } fire('pointermove', 21, S.x0 + I.mx * 60, S.y0 - I.mz * 60);
    const tap = (k, want, hold, rest) => { let q = BF.tm[k] ?? 0; if (hold) { bset(k, true); q = -1; } else if (q === -1) { bset(k, false); q = -rest - 1; } else if (q > 0) { if (--q === 0) { bset(k, false); q = -rest - 1; } } else if (q < -1) { if (++q === -1) q = 0; } else if (want) { bset(k, true); q = k === 'jump' ? 14 : 3; } BF.tm[k] = q; };
    tap('roll', I.dash, I.guard, 6); tap('attack', I.attack, I.attackHeld, 4); tap('skill', I.skill, false, 8); tap('bell', I.bell, I.bellHeld, 8); if (A.branIn()) { tap('burst', I.ult, false, 12); return; } if (A.capIn()) tap('jump', I.jump, false, 6); if (s.kit?.id !== 'sera') A.ultStep();
  };
  A.brideInfo = () => { const s = v.scene.sim, b = s?.enemies.find((e) => e.def?.boss && !e.dead); return { she: b ? [Math.round(b.hp), b.hpMax, b.state, b.bphase, +(b.kneel ?? 0).toFixed(1), !!b.active] : null, lit: (s?.lits ?? []).filter((l) => l.group === 'bride' && l.lit).map((l) => l.id), he: s ? [Math.round(s.hero.x), Math.round(s.hero.z), Math.round(s.hero.hp), +(s.hero.reso ?? 0).toFixed(2)] : null, press: BF.press, sera: s?.kit?.id === 'sera', binds: BF.binds ?? [], draughts: s?.hero?.draughts ?? null }; };
  // 2026-12-24: THE GREAT BLOW: the moon is full and two enemies or a boss are near: he presses it. Counted: how often, whom it reached, how many fell, how often it was cut (A.ultLog)
  const awake = (e) => !e.dead && e.state !== 'dead' && e.active && !e.hid && !e.buried && !e.fled && !(e.kneel > 0);
  window.__near3 = (sim, h) => { let n = 0; for (const e of sim.enemies) if (awake(e) && Math.hypot(e.x - h.x, e.z - h.z) < 210 && Math.abs(e.y - h.y) < 120) n++; return n >= 3; };
  A.ultStep = () => {
    const sc = v.scene, sim = sc.sim, h = sim?.hero; if (!h || !sim.U) return; const U = sim.U;
    if (A.ultHold > 0) { if (--A.ultHold === 0) { const b = btn('burst') ?? A.ultB; fire('pointerup', 17, b.cx, b.cy); A.ultCd = 45; } return; } if (A.ultCd > 0) A.ultCd--;
    if (A.passive || A.noUlt || !h.ultOk || sc.hud.modal || H.st.busy || A.ultCd > 0) return; let n = 0, boss = false; for (const e of sim.enemies) if (awake(e) && (!sim.clearLine || sim.clearLine(h.x, h.z, e.x, e.z, h.y + 56))) { const d = Math.hypot(e.x - h.x, e.z - h.z); if (d < 380) n++; if (e.def?.boss && d < 330) boss = true; }
    if (n < 2 && !boss) return; const b = btn('burst'); if (!b || b.disabled) return; A.ultB = b; fire('pointerdown', 17, b.cx, b.cy); A.ultHold = 4;
  };
  A.ultWatch = () => { const sim = v.scene.sim, U = sim?.U; if (!U) return; const L = (A.ultLog ??= []); let c = A.ultC;
    if (U.on && (!c || c.sim !== sim)) { c = A.ultC = { sim, r: { area: v.area, at: A.ticks, n: U.n, kinds: U.E.map((e) => e.kind + ' ' + Math.round(e.hp)).join(', ') }, E: U.E.slice(), slam: false }; L.push(c.r); }
    if (c) { if (c.sim === sim && U.on) c.slam = U.slam; if (c.sim !== sim || !U.on) { c.r.cut = !c.slam; c.r.fell = c.E.filter((e) => e.dead || e.state === 'dead').length; c.r.s = +((A.ticks - c.r.at) / 60).toFixed(2); c.r.reso = +(sim.hero.reso ?? 0).toFixed(1); A.ultC = null; } } };
  A.assist = () => {
    A.ultStep();
    const sc = v.scene, h = sc.sim?.hero; if (!h) return;
    if (A.jumpCd > 0) A.jumpCd--; if (A.echoCd > 0) A.echoCd--;
    if (A.jumpHold > 0) { if (--A.jumpHold === 0) { const b = btn('jump'); if (b) fire('pointerup', 13, b.cx, b.cy); A.jumpCd = 10; } }
    else if (A.wantJump && h.onGround && A.jumpCd <= 0) { const b = btn('jump'); if (b) { fire('pointerdown', 13, b.cx, b.cy); A.jumpHold = 20; A.jumps++; } }
    if (A.echoHold > 0) { if (--A.echoHold === 0) { const b = btn('bell'); if (b) fire('pointerup', 15, b.cx, b.cy); A.echoCd = 150; } }
    else if (A.wantEcho && A.echoCd <= 0 && A.jumpHold <= 0) { const b = btn('bell'); if (b && !b.disabled) { fire('pointerdown', 15, b.cx, b.cy); A.echoHold = 5; A.echoes++; } }
  };
  A.after = () => {
    A.ultWatch();
    const sc = v.scene, h = sc.sim?.hero, dead = !!h?.dead; if (dead && !A._dead) A.deaths++; A._dead = dead;
    if (A.open.length && !H.st.busy && !sc.hud.modal) { for (const o of A.open) { o.t1 = A.ticks; o.seen1 = H.seen.length; A.completed.push(o); } A.open.length = 0; }
  };
  A.step = (bot) => {
    const sc = v.scene, m = sc.hud?.modal ?? null;
    if ((A.bride || A.captain || A.wasBran) && (m || !v.ready || sc._go || sc.xing || !(A.brideIn() || A.capIn() || A.branIn()))) { A.bup(); A.wasBran = false; }
    if (m === 'dialog') {
      if (B.ts) B.touchEnd(); A.relJump();
      if (++A.dlgT >= 9) {
        A.dlgT = 0; const d = sc.hud.metrics?.().dialog; let x = sc.state.viewW / 2, y = sc.state.viewH * 0.3;
        // SCREENS (11-19): a choice is two cards and takes two taps on the same card - the first chooses it, the second (this loop's next tap, 9 ticks later) decides
        if (d && d.choices && Array.isArray(d.choiceRects) && d.choiceRects.length && d.shown >= d.total && d.page >= d.pages - 1) { const r = d.choiceRects[A.choice] ?? d.choiceRects[0]; if (r) { x = r.x + r.w / 2; y = r.y + r.h / 2; A.cardTaps = (A.cardTaps ?? 0) + 1; } }
        const c = toClient(x, y); fire('pointerdown', 31, c[0], c[1]); fire('pointerup', 31, c[0], c[1]); A.taps++;
      }
    } else if (m === 'end') { if (B.ts) B.touchEnd(); A.relJump(); }   // the ending card: the beat end_card takes its still and taps it
    else if (m === 'pause' && sc.hud.screen) {   // SCREENS (11-19): a screen is open (Rook's shop at his spot, the book after a card was touched): the bot closes it by its close button, an honest tap
      if (B.ts) B.touchEnd(); A.relJump();
      if (++A.dlgT >= 12) { A.dlgT = 0; const q = sc.hud.metrics?.().screen?.close; if (q) { const c = toClient(q.x + q.w / 2, q.y + q.h / 2); fire('pointerdown', 34, c[0], c[1]); fire('pointerup', 34, c[0], c[1]); A.taps++; A.screens = (A.screens ?? 0) + 1; } }
    }
    else if (bot && v.ready && !sc._go && !sc.xing && B.ts) { if (A.branIn()) { A.wasBran = true; A.brideStep(); } else if ((A.bride && A.brideIn()) || A.capIn()) A.brideStep(); else { B.touchStep(); A.assist(); } }
    // THE HAND CLOCK (ROAD, round 3): what this tick was - t a talk or a cut, x a crossing or a load, f a fight (an enemy awake within 700 px), w walking and looking
    { const C = (A.clk ??= { t: 0, x: 0, f: 0, w: 0, px: 0, lx: null, lz: 0 }), h = sc.sim?.hero; let k = 'w'; if (!v.ready || sc._go || sc.xing) k = 'x'; else if (m || H.st.busy) k = 't'; else { const E = sc.sim.enemies; for (let i = 0; i < E.length; i++) { const e = E[i]; if (e.active && !e.dead && e.state !== 'dead' && Math.abs(e.x - h.x) < 700 && Math.abs(e.z - h.z) < 700) { k = 'f'; break; } } } C[k]++; if (k === 'w' && h) { if (C.lx !== null) { const d = Math.hypot(h.x - C.lx, h.z - C.lz); if (d < 60) C.px += d; } C.lx = h.x; C.lz = h.z; }
      // the stretches in which he only walks (no talk, no fight, no crossing), over the ends of beats
      const R = (A.str ??= { n: 0, px: 0, a: null, lx: 0, lz: 0 }); if (k === 'w' && h) { if (!R.a) R.a = [v.area, Math.round(h.x), Math.round(h.z)]; else { const d = Math.hypot(h.x - R.lx, h.z - R.lz); if (d < 60) R.px += d; } R.n++; R.lx = h.x; R.lz = h.z; } else if (R.a) { if (R.n > 480) (A.walks ??= []).push({ s: +(R.n / 60).toFixed(1), px: Math.round(R.px), from: R.a, to: [Math.round(R.lx), Math.round(R.lz)], then: k === 't' ? 'talk' : k === 'f' ? 'fight' : 'crossing' }); R.n = 0; R.px = 0; R.a = null; } }
    g.tick(1 / 60); A.ticks++; A.after();
  };
  A.u = {
    idle: () => { const sc = v.scene; return v.ready && !sc.hud.modal && !H.st.busy && !sc._go && !sc.xing && sc.fadeA <= 0.01; },
    busy: () => !!H.st.busy || !!v.scene.hud.modal,
    away: () => !v.ready || !!v.scene._go || !!v.scene.xing,
    dead: () => !!v.scene.sim?.hero?.dead,
    tear: () => !!v.scene.ch?.tear,   // the queen is tearing through to the other night (src/v2/game/chapter.js)
    line: () => v.scene.hud.modal === 'dialog', cut: () => !!H.shotLock,   // a line is on the screen · a camera cut of the story holds the picture (the two keepers at the bell)
    modal: () => !!v.scene.hud.modal,
  };
  // the pad lays its buttons out when it is first shown. A run resumed into an open dialogue found them all at (0,0), every press of the bot hit nothing
  // and it lost every fight (2026-11-19): the buttons are measured again whenever a stretch of play begins.
  A.padNow = () => { const m = v.scene.hud?.metrics?.(); if (!B.ts || !m?.pad?.buttons) return; if (!B.ts.btn) B.ts.btn = {}; for (const b of m.pad.buttons) if (b.cx > 0 && b.cy > 0) B.ts.btn[b.id === 'roll' ? 'dash' : b.id] = { cx: b.cx, cy: b.cy, d: b.d, disabled: b.disabled }; };
  A.run = (n, bot, until) => { g._pageHidden = true; A.padNow(); let i = 0; for (; i < n; i++) { A.step(bot); if (i % 60 === 0) A.draw(); if (until && A.u[until]()) { i++; break; } } if (B.ts) B.touchEnd(); A.relJump(); if (A.bride || A.captain || A.wasBran) A.bup(); A.draw(); return A.status(i); };
  A.status = (i) => {
    const sc = v.scene, sim = sc.sim, h = sim?.hero, bs = sim?.bossState?.() ?? null; let awake = 0; if (sim) for (const e of sim.enemies) if (!e.dead && e.state !== 'dead' && e.active) awake++;
    return { i, ticks: A.ticks, ready: !!v.ready, area: v.area, sec: v.section, x: h ? Math.round(h.x) : 0, y: h ? Math.round(h.y) : 0, z: h ? Math.round(h.z) : 0, hp: h ? Math.round(h.hp) : 0, hpMax: h?.hpMax ?? 0, dead: !!h?.dead, onGround: !!h?.onGround, act: h?.act ?? null, hook: h?.hookId ?? null,
      modal: sc.hud?.modal ?? null, go: !!sc._go, xing: !!sc.xing, busy: !!H.st.busy, running: H.st.running ?? null, seen: H.seen.length, obj: H.objective ?? '', prompt: v.prompt?.id ?? null, left: sim ? sim.enemies.filter((e) => !e.dead).length : 0, awake, deaths: A.deaths,
      flags: Object.keys(H.st.state.flags).filter((k) => H.st.state.flags[k]), items: { ...H.st.state.items }, saves: H.saves, ended: H.ended ?? null, lr: A.lr.slice(-30), coins: sc.brk?.coins ?? 0,
      boss: bs ? { hp: Math.round(bs.hp), hpMax: bs.hpMax, phase: bs.phase, kneel: !!bs.kneel, fled: !!bs.fled, sub: bs.sub ?? null } : null, scene: !!sc.glr && !!sc.sim };
  };
  /** a route on the scene's own collision world (locked exits, people and breakables are in it) -> number of way points (0 = none) */
  A.plan = (tx, tz, r, direct) => {
    const sc = v.scene, h = sc.sim.hero, RG = A.mods.reach.reachGrid, gnd = A.mods.world.groundAt;
    // a person standing where the hero stands (people appear on top of him) must not close the start of the route
    const inside = sc.W.boxes.filter((b) => b.actor != null && b.solid && h.x > b.x0 - 34 && h.x < b.x1 + 34 && h.z > b.z0 - 34 && h.z < b.z1 + 34);
    const W = inside.length ? { ...sc.W, boxes: sc.W.boxes.filter((b) => !inside.includes(b)) } : sc.W; A.inPerson = inside.map((b) => b.actor);
    for (const opt of [{ R: 26, onFoot: true }, { R: 14, onFoot: true }, { R: 14, onFoot: false }, { R: 6, onFoot: false }]) {
      let G = RG(W, h.x, h.z, opt.R, { onFoot: opt.onFoot });
      // LEANING ON A WALL (main session, 11-19): the grid floods from the centre of the hero's cell, and a hero pressed against a solid thing stands in a cell that is "too close" for a
      // wide body - no flood at all, every wide body failed and only the 6-px body planned, through gaps he cannot pass (east of the fallen stair in graveyard_now he pushed
      // into the 26-px gap between the rubble and the coffin for 3000 ticks: CHAPTER-VERIFY's help at grave_now_a). Flood from one step off the wall instead.
      if (!G.cells && opt.R > 6) {
        const free = (x, z) => { for (const b of W.boxes) if (b.solid && !b.walk && x + 10 > b.x0 && x - 10 < b.x1 && z + 10 > b.z0 && z - 10 < b.z1 && b.y1 > h.y + 18 && b.y0 < h.y + 60) return false; return true; };
        off: for (const dist of [opt.R + 8, opt.R + 22]) for (let a = 0; a < 8; a++) {
          const sx = h.x + Math.cos(a * Math.PI / 4) * dist, sz = h.z + Math.sin(a * Math.PI / 4) * dist; let clear = true;
          for (let t = 0.25; t <= 1; t += 0.25) if (!free(h.x + (sx - h.x) * t, h.z + (sz - h.z) * t)) { clear = false; break; }
          const gy = gnd(W, sx, sz, h.y + 30); if (!clear || !Number.isFinite(gy) || Math.abs(gy - h.y) > 12) continue;   // on his own floor: a step sideways onto a flight he leans against is no start (the belltower's stone stair: the plan began on the stair and he pushed at its side for 7200 ticks)
          const g2 = RG(W, sx, sz, opt.R, { onFoot: opt.onFoot }); if (g2.cells) { G = g2; A.offWall = (A.offWall ?? 0) + 1; break off; }
        }
        // INSIDE A SOLID (main session, 11-19 evening): a knock-back off the ossuary terrace drops him into the fallen stair's rubble (graveyard_now 616,1836: 10 px inside its
        // south face, the terrace wall 4 px behind) - no cell near him is free, so the step-off above finds no start and three beats in a row read "no route". The rules let a body
        // that stands inside a solid walk out of it (probed: 150 ticks of stick in any direction carry him out), so flood from the nearest free spot on his own floor, whatever
        // lies between: the walk's first leg goes straight there.
        if (!G.cells && !free(h.x, h.z)) {
          ins: for (const dist of [40, 64, 90, 120, 150]) for (let a = 0; a < 16; a++) {
            const sx = h.x + Math.cos(a * Math.PI / 8) * dist, sz = h.z + Math.sin(a * Math.PI / 8) * dist;
            if (!free(sx, sz) || !sc._spotOk({ x: sx, z: sz, y: h.y })) continue;
            const gy = gnd(W, sx, sz, h.y + 30); if (!Number.isFinite(gy) || Math.abs(gy - h.y) > 12) continue;
            const g2 = RG(W, sx, sz, opt.R, { onFoot: opt.onFoot }); if (g2.cells) { G = g2; A.inSolid = (A.inSolid ?? 0) + 1; break ins; }
          }
        }
      }
      const p = G.near(tx, tz, r) ?? G.near(tx, tz, r * 2.2);
      if (p) { const path = G.path(p[0], p[1], true); if (path && path.length) {
        if (direct) path.push([tx, tz]);
        let lo = 1e9, hi = -1e9; for (const q of path) { const y = gnd(sc.W, q[0], q[1]); if (Number.isFinite(y)) { lo = Math.min(lo, y); hi = Math.max(hi, y); } }
        if (hi - lo > 30 || A.branIn()) { A.path = path; A.wi = 0; B.setRoute([path[0]]); } else { A.path = null; B.setRoute(path); }   // a route that climbs is followed way point by way point (the bot's own follower takes the nearest in 2D: wrong where floors lie behind each other)
        return path.length; } }
    }
    return 0;
  };
  A.route = (pts) => { A.path = null; A.flat = pts; B.setRoute(pts); return pts.length; };
  A.follow = () => {
    const P = A.path; if (!P) return; const sc = v.scene, h = sc.sim?.hero; if (!h) return; const gnd = A.mods.world.groundAt; let moved = false;
    while (A.wi < P.length - 1) { const q = P[A.wi], gy = gnd(sc.W, q[0], q[1], h.y + 40); if (Math.hypot(q[0] - h.x, q[1] - h.z) < 24 && h.onGround && Number.isFinite(gy) && Math.abs(gy - h.y) < 30) { A.wi++; moved = true; } else break; }
    if (moved) { const sk = B.skipMap; B.setRoute([P[A.wi]]); B.skipMap = sk; }
  };
  A.group = (gr) => { const sim = v.scene.sim; if (!sim) return { n: 0, best: null, d: 0, hid: 0, left: true };   /* he went through the open exit in the fight (VERIFY3) */ const h = sim.hero; let best = null, bd = 1e9, n = 0, hid = 0; for (const e of sim.enemies) { if (e.group !== gr || e.dead || e.state === 'dead') continue; n++; if (e.def?.fade != null && !e.solid) hid++; const d = Math.hypot(e.x - h.x, e.z - h.z); if (d < bd) { bd = d; best = [Math.round(e.x), Math.round(e.z), Math.round(e.hp), e.kind]; } } return { n, best, d: Math.round(bd), hid }; };
  A.trig = (event) => { const t = v.scene.area.triggers.find((q) => q.event === event); return t ? [(t.x0 + t.x1) / 2, (t.z0 + t.z1) / 2, t.id] : null; };
  A.exit = (id) => { const x = v.exits.find((q) => q.id === id), g = x && x.locked && x.lockAt ? x.lockAt : null; return x ? { x: g ? (g.x0 + g.x1) / 2 : (x.x0 + x.x1) / 2, z: g ? g.z0 - 6 : (x.z0 + x.z1) / 2, locked: x.locked ?? null, to: x.to, at: !!g } : null; };   // a shut gate in front of its exit box (lockAt, AREA_FORMAT 3): the hero walks up to the gate, not to the box behind it
  A.spot = (what, data) => {
    const P = v.scene.people;
    for (const p of P.list) if (p.id === what) return { id: p.id, x: p.x, y: p.y, z: p.z, r: p.r, person: true, on: !!p.on, talk: p.def.talk ?? null };
    for (const s of P.spots) { const d = s.def; if ((s.id === what || d.event === what) && (!data || Object.keys(data).every((k) => d.data?.[k] === data[k]))) return { id: s.id, x: s.x, y: s.y, z: s.z, r: s.r, person: false, on: !!s.on, kind: d.kind, event: d.event ?? null, locked: d.locked ?? null }; }
    return null;
  };
  A.pill = () => { const sc = v.scene; A.draw(); const P = sc.hud.metrics?.().prompts ?? []; const p = P.find((q) => q.action === 'confirm'); if (!p || !v.prompt) return null; const id = v.prompt.id; const c = toClient(p.x + p.w / 2, p.y + p.h / 2); fire('pointerdown', 32, c[0], c[1]); fire('pointerup', 32, c[0], c[1]); A.pills++; g.tick(1 / 60); A.ticks++; A.after(); g.tick(1 / 60); A.ticks++; A.after(); return id; };
  /** hold the bell button until the long ring has rung (a sequence, a crossing, a notice) or n ticks */
  A.bell = (n) => { const sc = v.scene, b = btn('bell'); if (!b) return { err: 'no bell button' }; if (B.ts) B.touchEnd(); A.relJump(); g._pageHidden = true; const seen0 = H.seen.length, lr0 = A.raised.length; let i = 0, rang = false, waited = 0, again = 0; const ae = A.autoEcho, h0 = sc.sim?.hero; A.autoEcho = false;
    while (h0 && waited < 240 && (!h0.bellOk || h0.bellCd > 0) && !sc.hud.modal && !H.st.busy) { A.step(true); waited++; }   // the bell rests after an echo / the hero is in a move: wait as a player would (the bot keeps guarding)
    if (B.ts) B.touchEnd(); A.relJump(); A.autoEcho = ae;
    fire('pointerdown', 15, b.cx, b.cy); for (; i < n; i++) { g.tick(1 / 60); A.ticks++; A.after(); if (i % 30 === 0) A.draw();
      if (i > 0 && i % 50 === 0 && h0 && !(h0.bellCharge > 0) && h0.act !== 'ring' && again < 3) { fire('pointerup', 15, b.cx, b.cy); for (let k = 0; k < 24; k++) { g.tick(1 / 60); A.ticks++; A.after(); } fire('pointerdown', 15, b.cx, b.cy); again++; }   /* the hold did not start (struck, or pressed too early): press again */
      if (H.st.busy || sc.hud.modal || sc.xing || H.seen.length > seen0 || A.raised.slice(lr0).some((q) => q.key.startsWith('bell.long'))) { rang = true; break; } } fire('pointerup', 15, b.cx, b.cy); g.tick(1 / 60); A.ticks++; A.after(); A.draw();
    return { i, rang, waited, again, act: sc.sim?.hero?.act ?? null, charge: sc.sim?.hero?.bellCharge ?? 0, disabled: !!b.disabled, raised: A.raised.slice(lr0).map((q) => q.key + (q.hits.length ? '>' + q.hits.join('+') : '')) }; };
  /** a short press of the bell button (echo) */
  A.echo = () => { const sc = v.scene, b = btn('bell'); if (!b) return { err: 'no bell button' }; if (B.ts) B.touchEnd(); A.relJump(); const lr0 = A.raised.length; fire('pointerdown', 15, b.cx, b.cy); for (let i = 0; i < 5; i++) { g.tick(1 / 60); A.ticks++; A.after(); } fire('pointerup', 15, b.cx, b.cy); for (let i = 0; i < 40; i++) { g.tick(1 / 60); A.ticks++; A.after(); } A.draw(); return { disabled: !!b.disabled, raised: A.raised.slice(lr0).map((q) => q.key + (q.hits.length ? '>' + q.hits.join('+') : '')) }; };
  /** a press of the skill button (the whip hook when a ring is in reach) */
  A.skill = () => { const sc = v.scene, h = sc.sim.hero, b = btn('skill'); if (!b) return { err: 'no skill button' }; if (B.ts) B.touchEnd(); A.relJump(); const hook0 = h.hookId ?? null, p0 = [Math.round(h.x), Math.round(h.y), Math.round(h.z)]; let flew = false;
    fire('pointerdown', 16, b.cx, b.cy); for (let i = 0; i < 4; i++) { g.tick(1 / 60); A.ticks++; A.after(); } fire('pointerup', 16, b.cx, b.cy);
    for (let i = 0; i < 150; i++) { g.tick(1 / 60); A.ticks++; A.after(); if (h.act === 'hook' || !h.onGround) flew = true; else if (flew && i > 12) break; } A.draw();
    return { hook0, flew, from: p0, to: [Math.round(h.x), Math.round(h.y), Math.round(h.z)], disabled: !!b.disabled, mode: h.skillMode ?? null }; };
  // ── PIECE 4: the hands of the fifth chapter ──
  /** what the rules know of a thing that moves: a stone, a pair of plates, a mark on the floor, a still fire */
  A.mv = (id) => { const S = v.scene.sim, M = S.mv, W = v.scene.W, o = {}; for (const k of ['leans', 'plates', 'grates', 'flames', 'still', 'heat']) for (const q of M?.[k] ?? []) if (q.id === id) { const b = q.boxes?.[0]; Object.assign(o, { kind: k, on: !!q.on, state: q.state ?? null, k: +(q.k ?? 0).toFixed(2), done: !!q.done, lit: q.lit ? [...q.lit] : null, ax: !!q.ax, s: q.s ?? 1, box: b ? [b.x0, b.z0, b.x1, b.z1] : null, x: q.x, z: q.z, w: q.w, d: q.d }); }
    for (const m of W.sunMarks ?? []) if (m.id === id) Object.assign(o, { mark: true, x: m.x, z: m.z, r: m.r ?? 70, off: !!m.off, stands: !!S.ally?.on && S.ally.mark === id }); return Object.keys(o).length ? o : null; };
  /** push the stick one way for n ticks or until the stone is home (one finger, as a player leans) */
  A.lean = (id, mx, mz, n) => { if (B.ts) B.touchEnd(); A.relJump(); const S = B.ts; let i = 0; fire('pointerdown', 22, S.x0, S.y0); for (; i < n; i++) { fire('pointermove', 22, S.x0 + mx * 58, S.y0 - mz * 58); A.step(false); const q = A.mv(id); if (!q || q.state === 'home' || H.st.busy || v.scene.hud.modal) break; } fire('pointerup', 22, S.x0, S.y0); A.step(false); A.draw(); return { i, q: A.mv(id) }; };
  /** what a call would do now: who comes at a short press */
  // PIECE 4, rows 26 to 51: a brother (alive in what state, where) · one press of the attack button at a thing · how white the iron is
  A.bro = (id) => { const e = v.scene.sim?.enemies.find((q) => q.brother === id); return e ? { state: e.state, dead: !!e.dead || e.state === 'dead', active: !!e.active, x: Math.round(e.x), z: Math.round(e.z), kneels: +(e.kneelRelief ?? 0).toFixed(1), low: !!e.low, hp: Math.round(e.hp), glow: +(e.glow ?? 0).toFixed(2) } : null; };
  A.hit = (dx, dz) => { const b = btn('attack'); if (!b) return { err: 'no attack button' }; if (B.ts) B.touchEnd(); A.relJump(); const S = B.ts; if (S) { fire('pointerdown', 22, S.x0, S.y0); for (let i = 0; i < 3; i++) { fire('pointermove', 22, S.x0 + dx * 58, S.y0 - dz * 58); A.step(false); } fire('pointerup', 22, S.x0, S.y0); } fire('pointerdown', 16, b.cx, b.cy); A.step(false); A.step(false); fire('pointerup', 16, b.cx, b.cy); for (let i = 0; i < 24; i++) A.step(false); A.draw(); return true; };
  A.waitWhite = (id, n) => { if (B.ts) B.touchEnd(); for (let i = 0; i < n; i++) { const q = v.scene.sim.mv?.heat.find((h) => h.id === id); if (q && q.state === 'white') return i; A.step(false); if (v.scene.hud.modal) return -2; } return -1; };
  A.call = () => { const s = v.scene, f = s.ally?.face; return { ids: f?.ids ? [...f.ids] : [], who: f?.ids?.[f.who] ?? null, free: !!f?.free, near: s.sim.chooser?.near?.id ?? null, cd: +(s.sim.hero.callCd ?? 0).toFixed(1), reso: +(s.sim.hero.reso ?? 0).toFixed(1), ally: s.sim.ally ? [!!s.sim.ally.on, s.sim.ally.state, s.sim.ally.mark] : null }; };
  /** rows 52 to 92 (HOLD): a quick touch of the call, nothing waited for · the hold: one thumb on the button as soon as the scene hands it over, lifted 0.8 s after the fire-pot is there */
  A.tapSkill = () => { const b = btn('skill'); if (!b) return false; if (B.ts) B.touchEnd(); A.relJump(); fire('pointerdown', 16, b.cx, b.cy); for (let i = 0; i < 4; i++) A.step(false); fire('pointerup', 16, b.cx, b.cy); A.step(false); return true; };
  A.holdOn = (n) => {
    if (B.ts) B.touchEnd(); A.relJump(); let i = 0, down = -1, pot = -1, up = -1; const G = () => H.grip;
    for (; i < n; i++) { const q = G(); if (q?.st && down < 0 && i > 0) { const b = btn('attack'); if (b) { fire('pointerdown', 18, b.cx, b.cy); down = i; } } if (q?.ph === 'pot' && pot < 0) pot = i; if (pot >= 0 && up < 0 && i > pot + 48) { const b = btn('attack') ?? { cx: 0, cy: 0 }; fire('pointerup', 18, b.cx, b.cy); up = i; } A.step(false); if (up >= 0 && !q?.st) break; if (down >= 0 && !q?.st) break; }
    if (down >= 0 && up < 0) fire('pointerup', 18, 0, 0); return { down, pot, up, end: i, slips: G()?.slips, log: G()?.log };
  };
  A.seen = (from) => H.seen.slice(from);
  A.save = () => { try { const o = H.compose(H.st.save()); o.why = 'audit'; return o; } catch (e) { return { err: String(e) }; } };
  // ── help (never used by honest play; every call is logged by the tool) ──
  A.fell = (group) => { const sim = v.scene.sim; let n = 0; for (const e of sim.enemies) if (e.group === group && !e.dead && e.state !== 'dead') { e.hp = 0; sim._kill(e); n++; } return n; };
  A.put = (x, z, y) => { const sc = v.scene, h = sc.sim.hero; if (y == null) { let gy = -1e9; for (const b of sc.W.boxes) if (b.walk && x >= b.x0 && x <= b.x1 && z >= b.z0 && z <= b.z1 && b.y1 > gy) gy = b.y1; if (gy > -1e8) y = gy; } h.x = x; h.z = z; if (y != null) h.y = y; h.vx = 0; h.vz = 0; h.vy = 0; if (h.safe) { h.safe.x = x; h.safe.z = z; h.safe.y = h.y; } sc.cam.snap = true; g.tick(1 / 60); A.ticks++; A.after(); return [Math.round(h.x), Math.round(h.y), Math.round(h.z)]; };
  A.emit = (name, data) => { v.scene.emit(name, data); return true; };
  A.bossHp = (k) => { const sim = v.scene.sim; for (const e of sim.enemies) if (e.def?.boss && !e.dead) { e.hp = Math.max(1, Math.round((e.hpMax ?? e.def.hp) * k)); return [e.hp, e.hpMax ?? e.def.hp]; } return null; };
  return import('/src/v2/world/reach.js').then((reach) => import('/src/v2/b/world.js').then((world) => { A.mods = { reach, world }; return true; }));
}

// --root <dir>: the same bot, but the game is served from a snapshot of the tree - to tell a change of one lane from a change that was there before
const http = await import('node:http'), path = await import('node:path');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.ogg': 'audio/ogg', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.glb': 'model/gltf-binary', '.bin': 'application/octet-stream', '.m4a': 'audio/mp4', '.mp4': 'video/mp4', '.txt': 'text/plain; charset=utf-8' };
const serveRoot = (root, p) => new Promise((r) => { const s = http.createServer((req, res) => { let u = decodeURIComponent(req.url.split('?')[0]); if (u === '/') u = '/index.html'; const f = path.join(root, u); if (!f.startsWith(root)) { res.writeHead(403); res.end(); return; } fs.readFile(f, (err, data) => { if (err) { res.writeHead(404); res.end('not found'); return; } res.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-cache' }); res.end(data); }); }); s.listen(p, () => r(s)); });
const port = 8200 + Math.floor(Math.random() * 700), srv = args.root && args.root !== true ? await serveRoot(path.resolve(String(args.root)), port) : await start(port);
const browser = await chromium.launch({ executablePath: EXE, args: GL_ARGS });
const ctx = await browser.newContext(contextOptions(DEV)), page = await ctx.newPage(), errs = [];
let BEAT = '(boot)';
page.on('console', (m) => { if (m.type() === 'error') errs.push({ beat: BEAT, text: '[console.error] ' + m.text().slice(0, 300) }); else if (VERB && m.type() === 'warning') console.log('       [warn] ' + m.text().slice(0, 200)); });
page.on('pageerror', (e) => errs.push({ beat: BEAT, text: '[pageerror] ' + String(e.message).slice(0, 300) }));
page.on('crash', () => errs.push({ beat: BEAT, text: '[page crashed]' }));
await page.addInitScript((s) => { try { if (window.top !== window) return; if (sessionStorage.getItem('__ca_seeded')) return; sessionStorage.setItem('__ca_seeded', '1'); if (s == null) localStorage.removeItem('bn.v2.save'); else localStorage.setItem('bn.v2.save', s); } catch { /* storage */ } }, resume ? JSON.stringify(resume.save) : null);

const ev = (fn, arg) => page.evaluate(fn, arg);
const st = () => ev(() => window.__ca.status(0));
const run = (n, bot = true, until = null) => ev(([a, b, u]) => window.__ca.run(a, b, u), [n, bot, until]);
let shotN = 0;
const shot = async (name) => { if (!SHOTS) return null; const f = `${SHOTD}/${String(shotBase + ++shotN).padStart(3, '0')}_${name.replace(/[^a-z0-9_]+/gi, '_')}.png`; try { await ev(() => window.__ca?.draw()); await page.waitForTimeout(100); await page.screenshot({ path: f }); return f; } catch (e) { return null; } };
async function open() {
  await page.goto(`http://localhost:${port}/index.html?scene=v2g&v2auto=0&piece=4${LAB ? '&area=lab2&v2story=1&callers=sera,bran' : ''}${PLAY}${RES < 1 ? '&v2res=' + RES : ''}`);
  await page.waitForFunction(() => window.__v2?.id === 'g' && (window.__v2.ready || window.__v2.error), null, { timeout: 180000 });
  await page.waitForFunction(() => window.__v2?.stats?.hud === 'ui', null, { timeout: 30000 }).catch(() => {});
  const cdp = await page.context().newCDPSession(page), T = new Touch(cdp, page);
  await ensureTouchMode(T, page); await page.waitForTimeout(300);
  await ev(installBot, [[0, 0]]); await ev(installCa); await ev((src) => { window.__bb = new Function(src.replace(/^import .*$/gm, '').replace(/export /g, '') + '; return brideBot;')(); window.__sb = new Function(src.replace(/^import .*$/gm, '').replace(/export /g, '') + '; return seraBot;')(); window.__cb = new Function(src.replace(/^import .*$/gm, '').replace(/export /g, '') + '; return captainBot;')(); window.__brb = new Function(src.replace(/^import .*$/gm, '').replace(/export /g, '') + '; return branBot;')(); }, fs.readFileSync(new URL('./play_bot.mjs', import.meta.url), 'utf8'));
  // (the pad lays its buttons out when it is first shown: a run resumed into a dialogue measures them all at (0,0) here - A.run measures again, see padNow)
  const pad = await ev(() => { const m = window.__v2.scene.hud.metrics?.(); if (!m?.pad) return null; const Bt = {}; for (const b of m.pad.buttons) Bt[b.id === 'roll' ? 'dash' : b.id] = { cx: b.cx, cy: b.cy, d: b.d, disabled: b.disabled }; return Bt; });
  const vp = await ev(() => [innerWidth, innerHeight]);
  await ev(([x0, y0, btn]) => { const B = window.__bot; B.opt.giveUp = 1500; B.touchSetup(x0, y0, 56, btn); }, [Math.round(vp[0] * 0.2), Math.round(vp[1] * 0.68), pad]);
  if (VERB) log('pad buttons: ' + JSON.stringify(Object.fromEntries(Object.entries(pad ?? {}).map(([k, b]) => [k, [Math.round(b.cx), Math.round(b.cy), b.disabled ? 'off' : 'on']]))));
  return ev(() => ({ area: window.__v2.area, hud: window.__v2.stats.hud, story: !!window.__v2.scene.host, err: window.__v2.error ?? null, pad: Object.keys(window.__v2.scene.hud.metrics().pad.buttons.reduce((o, b) => { o[b.id] = 1; return o; }, {})).join(' '), view: [innerWidth, innerHeight, devicePixelRatio] }));
}
/** fast-forward; waits out area loads. -> last status */
async function play(ticks, { bot = false, until = null, pred = null, chunk = 240 } = {}) {
  let s = null, left = ticks, loads = 0;
  while (left > 0) {
    s = await run(Math.min(chunk, left), bot, until);
    if (!s.ready) { await page.waitForTimeout(350); if (++loads > 200) break; continue; }
    left -= Math.max(1, s.i);
    if (until && (await ev((u) => window.__ca.u[u](), until))) break;
    if (pred && pred(s)) break;
  }
  return s ?? (await st());
}
/** let a running sequence and its dialogues finish (the bot keeps guarding the hero where he stands) */
async function settle(max = 3000, bot = true) {
  await ev(() => { const h = window.__v2.scene.sim?.hero; if (h && window.__v2.ready) window.__ca.route([[h.x, h.z]]); }).catch(() => {});
  await play(30, { bot }); let s = await play(max, { bot, until: 'idle', chunk: 120 }); await play(24, { bot });
  if (!(await ev(() => window.__ca.u.idle()))) s = await play(max, { bot, until: 'idle', chunk: 120 });
  return st();
}
const help = (reason, what) => { ST.helps.push({ beat: BEAT, reason, what, t: ST.num.ticks }); log(`  HELP [${BEAT}] ${reason} — ${what}`); beatHelp.push(what); };
let beatHelp = [];
/** walk (and fight what is in the way) to a point; done = within r, or pred(status) */
async function walk(tx, tz, { r = 60, budget = 3600, pred = null, planR = null, direct = false } = {}) {
  budget *= KB; let s = await st(), used = 0, planAt = -1e9, noPath = 0, deaths0 = s.deaths; const area0 = s.area;
  while (used < budget) {
    if (!s.ready) { await page.waitForTimeout(350); s = await st(); used += 10; continue; }
    if ((pred && pred(s)) || Math.hypot(s.x - tx, s.z - tz) < r) return { ok: true, s, used };
    if (s.area !== area0) return { ok: false, s, used, why: 'the area changed to ' + s.area };
    if (used - planAt >= 420 || s.deaths !== deaths0) { deaths0 = s.deaths; const n = await ev(([x, z, rr, dr]) => window.__ca.plan(x, z, rr, dr), [tx, tz, planR ?? Math.max(20, r * 0.7), direct]); planAt = used; if (!n) { if (++noPath >= 3) return { ok: false, s, used, why: `no route on the scene's own collision world from (${s.x},${s.z},y${s.y}) to (${tx},${tz})` }; } else noPath = 0; }
    s = await run(150, true); used += Math.max(1, s.i);
  }
  return { ok: false, s, used, why: `honest budget of ${budget} ticks used; hero at (${s.x},${s.z},y${s.y}), target (${tx},${tz}); ${await ev(() => window.__ca.why())}` };
}
/** fight until a group has fallen (honest budget), -> { ok, left } */
async function clear(group, { budget = 3600 } = {}) {
  budget *= KB; let used = 0, s = await st(), q = null; const t0 = s.ticks, hp0 = s.hp, d0 = s.deaths;
  await ev(() => { const B = window.__bot; B.opt.giveUp = 1e9; B.skipMap = {}; });
  while (used < budget) {
    q = await ev((gr) => window.__ca.group(gr), group); if (!q.n) break;
    if (q.d > 220) { const n = await ev(([x, z]) => window.__ca.plan(x, z, 110), q.best); if (!n) await ev((p) => window.__ca.route([p]), [q.best[0], q.best[1]]); } else await ev((p) => window.__ca.route([p]), [q.best[0], q.best[1]]);
    s = await run(180, true); used += Math.max(1, s.i);
    if (!s.ready) { await page.waitForTimeout(350); s = await st(); }
  }
  await ev(() => { window.__bot.opt.giveUp = 1500; });
  q = await ev((gr) => window.__ca.group(gr), group); s = await st();
  ST.num.fights.push({ beat: BEAT, group, ticks: s.ticks - t0, hp: [hp0, s.hp], deaths: s.deaths - d0, left: q.n, presses: await ev(() => ({ ...(window.__bot.ts?.presses ?? {}) })) });   // presses = what the pad has taken from the bot since the page was opened (a fight with none is the tool's, not the game's)
  return { ok: !q.n, left: q.n, used, s, why: q.n ? `${q.n} of group "${group}" still stand after the honest budget of ${budget} ticks (nearest ${JSON.stringify(q.best)}, hidden ${q.hid}; hero hp ${s.hp}, deaths in the fight ${s.deaths - d0})` : '' };
}
async function clearOrHelp(group, o) { const r = await clear(group, o); if (!r.ok) { const n = await ev((g) => window.__ca.fell(g), group); help(r.why, `felled the last ${n} of group "${group}" by script`); } await settle(); return { ok: true, honest: r.ok }; }
const trig = (e) => ev((x) => window.__ca.trig(x), e);
async function walkTrig(event, o = {}) { const p = await trig(event), s0 = await st(); if (!p) return { ok: false, why: `no trigger with event "${event}" in ${s0.area} (state ${s0.flags.join('+')})` }; const key = 'trigger:' + event; const w = await walk(p[0], p[1], { r: 22, budget: 3600, pred: (s) => s.lr.includes(key), ...o }); const s = await settle(); return { ...w, ok: w.ok || s.lr.includes(key), p }; }
/** walk to a person or a spot and tap the pill that is offered for it */
async function useSpot(what, { budget = 3000, data = null, how = 'pill' } = {}) {
  const s0 = await st(), t = await ev(([w, d]) => window.__ca.spot(w, d), [what, data]);
  if (!t) return { ok: false, why: `no person or spot "${what}"${data ? JSON.stringify(data) : ''} in ${s0.area} in this state (${s0.flags.join('+') || 'base'})` };
  if (!t.on) return { ok: false, why: `"${what}" is in ${s0.area} but not shown in this state` };
  const want = t.id, w = await walk(t.x, t.z, { r: t.person ? 96 : Math.max(36, t.r * 0.7), budget, pred: (s) => s.prompt === want && how === 'pill' });
  if (how === 'bell') { const s1 = await st(), far = Math.round(Math.hypot(s1.x - t.x, s1.z - t.z)); if (far > t.r + 60) return { ok: false, s: s1, why: `did not reach the bell "${what}": the hero stands ${far} px from it (its ring is heard within ${Math.round(t.r + 60)}); ${w.why ?? 'the walk ended there'}` };   // (a long ring in the air is not this beat: the scene takes the bell within r + 60)
    let rang = null; for (let i = 0; i < 3; i++) { rang = await ev(() => window.__ca.bell(260)); if (rang.rang) break; await play(140, { bot: true }); } const s = await settle(); return { ok: !!rang?.rang, rang, s, why: rang?.rang ? '' : `the long ring did nothing at "${what}" (hero ${s.x},${s.z},y${s.y}; spot ${Math.round(t.x)},${Math.round(t.z)},y${Math.round(t.y)}; ${JSON.stringify(rang)}; ${w.why ?? ''})` }; }
  let got = null, offered = new Set();
  for (let i = 0; i < 10 && !got; i++) { const s = await play(24, { bot: true }); if (s.prompt) offered.add(s.prompt); if (s.prompt === want) got = await ev(() => window.__ca.pill()); else if (i % 3 === 2) await walk(t.x, t.z, { r: t.person ? 60 : 30, budget: 300, pred: (q) => q.prompt === want }); }
  for (let k = 0; k < 8 && !got; k++) { const an = k * Math.PI / 4, px = t.x + Math.cos(an) * (t.person ? 70 : t.r * 0.8), pz = t.z + Math.sin(an) * (t.person ? 70 : t.r * 0.8); await walk(px, pz, { r: 22, budget: 360, pred: (q) => q.prompt === want }); const s = await play(20, { bot: true }); if (s.prompt) offered.add(s.prompt); if (s.prompt === want) got = await ev(() => window.__ca.pill()); }
  if (!got) { const s = await st(); return { ok: false, offered: [...offered], s, why: `the prompt for "${want}" was never offered (hero ${s.x},${s.z},y${s.y}; spot ${Math.round(t.x)},${Math.round(t.z)},y${Math.round(t.y)} r${t.r}; prompts offered on the way: ${[...offered].join(', ') || 'none'}; enemies awake: ${s.awake}; ${w.why ?? ''})` }; }
  const s = await settle(); return { ok: true, s };
}
/** hold the bell button next to a bell: the long ring (crossing / hanging) */
async function ring(spotId, o = {}) { return useSpot(spotId, { ...o, how: 'bell' }); }
async function waitArea(id, max = 4200, bot = true) { await play(max, { bot: false, pred: (q) => q.ready && q.area === id && !q.go && !q.xing, chunk: 60 }); const s = await settle(3600, bot); return { ok: s.area === id, s, why: s.area === id ? '' : `still in ${s.area} (wanted ${id}); last events ${s.lr.slice(-5).join(' ')}` }; }
/** push the hero through / against an exit */
async function pushExit(id, { budget = 3600, to = null } = {}) {
  const x = await ev((q) => window.__ca.exit(q), id), s0 = await st(); if (!x) return { ok: false, why: `no exit "${id}" in ${s0.area}` };
  await ev((q) => { window.__ca.exitGoal = q; }, id);   // the one exit the bot may walk into (every other open exit is a wall to it: THE BACK DOOR in the page part)
  const w = await walk(x.x, x.z, { r: 12, budget, planR: 70, direct: true, pred: (s) => s.go || s.area !== s0.area || s.lr.includes('exit.locked:' + id) || s.lr.includes('exit.missing:' + id) });
  await ev(() => { if (window.__ca) window.__ca.exitGoal = null; });
  if (to) { const a = await waitArea(to); return { ...a, locked: x.locked }; }
  const s = await settle(); return { ok: w.ok || s.lr.includes('exit.locked:' + id), s, locked: x.locked, why: w.why };
}
/** the hero lets himself be struck down (no help: he walks into the enemies and does not defend) */
async function dieOnPurpose(group, budget = 5400) {
  await ev(() => { window.__ca.passive = true; });
  let s = await st(); const d0 = s.deaths; let used = 0;
  while (used < budget && s.deaths === d0) { const q = await ev((gr) => window.__ca.group(gr), group); if (!q.n) break; await ev((p) => window.__ca.route([p]), [q.best[0], q.best[1]]); s = await run(200, true); used += Math.max(1, s.i); }
  await ev(() => { window.__ca.passive = false; });
  if (s.deaths === d0) return { ok: false, why: `the hero was not struck down in ${budget} ticks standing among group "${group}"` };
  s = await play(900, { bot: false, pred: (q) => q.ready && !q.dead, chunk: 30 }); s = await settle(3000, false);
  return { ok: true, s };
}

// ───────── the table ─────────
let seenAt = 0, lastEvT = resume ? (ST.lastT ?? 0) : 0, saveN = resume ? Number(String(resume.file).split('/').pop().slice(0, 3)) || 0 : 0;
let shotBase = resume ? fs.readdirSync(SHOTD).filter((f) => /^\d{3}_/.test(f)).map((f) => Number(f.slice(0, 3))).reduce((a, b) => Math.max(a, b), 0) : 0;
const T_BASE = resume ? (resume.ticks ?? ST.num.ticks ?? 0) : 0, D_BASE = resume ? (ST.num.deaths ?? 0) : 0;   // ticks of the runs before this one (the page's counter starts at 0 again)
const fmtSeen = (e) => (e[0] === 'line' ? `${e[1]}: ${String(e[2]).replace(/\n/g, ' / ')}` : e[0] === 'banner' ? `[띠] ${e[1]}${e[2] ? ' — ' + e[2] : ''}` : e[0] === 'notice' ? `[알림] ${e[1]}` : e[0] === 'objective' ? `[목표] ${e[1]}` : e[0] === 'prompt' ? `[단추 안내] ${e[1]}` : e[0] === 'choice' ? `[고르기] ${e[1]}` : `[${e[0]}] ${e[1]}${e[2] ? ' ' + e[2] : ''}`);
const SEEN = [];
if (resume && fs.existsSync(`${OUT}/seen.txt`)) { for (const l of fs.readFileSync(`${OUT}/seen.txt`, 'utf8').split('\n')) if (l) SEEN.push(l); SEEN.push(`══ resumed from ${resume.file.split('/').pop()}`); }
async function collect(beat, result, still) {
  const c = await ev((from) => { const A = window.__ca, H = window.__v2.scene.host; return { completed: A.completed.splice(0), raised: A.raised.splice(0), done: H.st.state.done.slice(), lost: A.lost.splice(0), warnings: H.warnings.slice(), seen: A.seen(from), ults: A.ultC ? [] : A.ultLog?.splice(0) ?? [], echoes: A.echoes, ticks: A.ticks, deaths: A.deaths, status: A.status(0), save: A.save(), clk: (() => { const C = A.clk ?? null; A.clk = { t: 0, x: 0, f: 0, w: 0, px: 0, lx: null, lz: 0 }; return C; })(), walks: (A.walks ?? []).splice(0) }; }, seenAt);
  c.ticks += T_BASE; c.deaths += D_BASE; for (const o of c.completed) { o.t0 += T_BASE; o.t1 += T_BASE; }
  const base = seenAt; seenAt += c.seen.length; SEEN.push(`── ${beat.id} — ${beat.label}`); for (const e of c.seen) SEEN.push('   ' + fmtSeen(e));
  const newErr = errs.splice(0); for (const e of newErr) ST.errors.push(e); for (const l of c.lost) ST.lost.push({ beat: beat.id, ...l });
  const warnNew = c.warnings.filter((w) => !ST.warnings.includes(w)); for (const w of warnNew) ST.warnings.push(w);
  const helpTxt = beatHelp.length ? beatHelp.join('; ') : null, evs = [];
  const row = (id, o) => { const first = !ST.rows[id]; if (first || ST.rows[id].status === 'not reached') { ST.rows[id] = { id, status: helpTxt ? 'helped' : 'honest', help: helpTxt, beat: beat.id, dt: Math.max(0, (o.t1 ?? c.ticks) - lastEvT), ticks: o.t1 ?? c.ticks, seen: (o.seen ?? []).map(fmtSeen), on: o.on ?? null, area: o.area ?? c.status.area, errors: newErr.map((e) => e.text), warnings: warnNew, still, times: 1 }; lastEvT = o.t1 ?? c.ticks; evs.push(id); } else { ST.rows[id].times = (ST.rows[id].times ?? 1) + 1; (ST.rows[id].all ??= [ST.rows[id].ticks]).push(o.t1 ?? c.ticks); } };   // all = every tick the sequence finished at (the report measures the stretches between save steps)
  for (const o of c.completed) row(o.id, { ...o, seen: c.seen.slice(Math.max(0, o.seen0 - base), Math.max(0, o.seen1 - base)) });
  for (const id of c.done) if (!ST.rows[id]) row(id, { on: '(run from another sequence, or before this run)', seen: [] });
  if (c.ults.length) { (ST.num.ults ??= []).push(...c.ults.map((u) => ({ beat: beat.id, ...u }))); log('  the great blow x' + c.ults.length + ': ' + c.ults.map((u) => `${u.kinds || 'nobody'} -> ${u.fell} fell${u.cut ? ' CUT, moon ' + u.reso : ''}`).join(' | ')); } ST.num.echoes = c.echoes;
  ST.num.ticks = c.ticks; ST.num.deaths = c.deaths; ST.num.storySaves = c.status.saves; ST.lastT = lastEvT;
  // saves: one file per story event that completed in this beat (the game's own save object, composed now) + the beat to continue after
  if (c.save && !c.save.err && c.status.ready && !c.status.busy) for (const id of evs.length ? evs : []) { const f = `${SAVES}/${String(++saveN).padStart(3, '0')}_${id}.json`; fs.writeFileSync(f, JSON.stringify({ event: id, beat: beat.n, beatId: beat.id, ticks: c.ticks, at: new Date().toISOString(), save: c.save })); ST.num.saves++; }
  for (const w of c.walks) (ST.walks ??= []).push({ ...w, beat: beat.id });
  ST.beats.push({ n: beat.n, id: beat.id, label: beat.label, ok: !!result?.ok, clk: c.clk ? { t: c.clk.t, x: c.clk.x, f: c.clk.f, w: c.clk.w, px: Math.round(c.clk.px), lines: c.seen.filter((q) => q[0] === 'line').length } : null, why: result?.ok ? '' : String(result?.why ?? '?').slice(0, 700), help: helpTxt, events: evs, raised: c.raised.filter((q) => q.hits.length || /^(exit|interact|talk|trigger|boss|hero|bell)/.test(q.key)).map((q) => q.key + (q.hits.length ? '>' + q.hits.join('+') : '') + (q.again ? ' (again)' : '')).slice(0, 40), ticks: c.ticks, at: [c.status.area, c.status.x, c.status.z, c.status.y], hp: c.status.hp, deaths: c.deaths, still, errors: newErr.map((e) => e.text), obj: c.status.obj, flags: c.status.flags.join(' '), items: Object.keys(c.status.items).filter((k) => c.status.items[k] > 0).join(' ') });
  saveState(); writeTable(); fs.writeFileSync(`${OUT}/seen.txt`, SEEN.join('\n') + '\n');
  return { c, evs };
}
function writeTable() {
  const L = ['| # | event (GDD minute) | result | Δ ticks | what the player sees | errors · warnings | still |', '|---|---|---|---|---|---|---|'];
  EVENTS.forEach((e, i) => { const r = ST.rows[e.id]; const cut = (s, n) => (s.length > n ? s.slice(0, n - 1) + '…' : s).replace(/\|/g, '/');
    if (!r) L.push(`| ${i + 1} | ${e.id} (${e.minute}) | not reached | | | | |`);
    else L.push(`| ${i + 1} | ${e.id} (${e.minute}) | ${r.status === 'honest' ? 'honest play' : r.status === 'helped' ? 'WITH HELP: ' + cut(r.help ?? '', 160) : r.status} | ${r.dt} | ${cut(r.seen.slice(0, 3).join(' ▸ '), 150)} | ${cut([...r.errors, ...r.warnings].join(' ; '), 120)} | ${r.still ? r.still.split('/').pop() : ''} |`); });
  // what was not reached, with the reason of the beat that was meant to reach it (STORY, 11-19: an optional beat that reached nothing used to count as neither a help nor a failure)
  const NR = EVENTS.filter((e) => !ST.rows[e.id]).map((e) => { const b = ST.beats.find((q) => !q.ok && ('ev_' + q.id === e.id || q.id === e.id)); return { id: e.id, safety: !!e.safety, beat: b ? b.id : null, why: b ? b.why : e.safety ? 'a safety net (not asked for)' : 'no beat of this run plays it (another branch, a fall, a locked door that was never pushed)' }; });
  const failed = ST.beats.filter((q) => !q.ok);
  L.push('', `not reached: ${NR.length} of ${EVENTS.length} sequences (${NR.filter((q) => q.beat).length} of them by a beat that failed) · beats that failed: ${failed.length} · helps: ${ST.helps.length}`);
  for (const q of NR) L.push(`- ${q.id}: not reached — ${q.beat ? 'beat ' + q.beat + ': ' : ''}${String(q.why).slice(0, 300)}`);
  for (const q of failed) if (!NR.some((n) => n.beat === q.id)) L.push(`- beat ${q.id} failed (its sequences were reached otherwise): ${String(q.why).slice(0, 300)}`);
  ST.notReached = NR;
  fs.writeFileSync(`${OUT}/table.md`, L.join('\n') + '\n'); fs.writeFileSync(`${OUT}/table.json`, JSON.stringify({ rows: ST.rows, beats: ST.beats, helps: ST.helps, errors: ST.errors, lost: ST.lost, warnings: ST.warnings, num: ST.num, walks: ST.walks ?? [], notes: ST.notes, notReached: ST.notReached }, null, 1));
}

// ───────── the plan: one beat = one thing the player does; `fn` returns { ok, why } after honest play (and logged help where it failed) ─────────
const P = []; const add = (id, label, fn) => P.push({ n: P.length, id, label, fn });
const note = (m) => { ST.notes.push(`[${BEAT}] ${m}`); log('  note: ' + m); };
const putNear = async (x, z, why, what) => { const at = await ev(([a, b]) => window.__ca.put(a, b), [x, z]); help(why, `${what ?? 'put the hero'} at ${at}`); await play(20, { bot: false }); };
const emitHelp = async (name, data, why) => { await ev(([n, d]) => window.__ca.emit(n, d), [name, data]); help(why, `raised the engine event ${name} ${JSON.stringify(data)} by hand`); return settle(); };
/** a beat that walks into a trigger; on failure the hero is put into the box */
const trigBeat = (id, label, event, o = {}) => add(id, label, async () => { let w = await walkTrig(event, o); if (!w.ok && w.p) { await putNear(w.p[0], w.p[1], w.why, `put the hero into trigger ${event}`); await settle(); w = { ok: true }; } return w; });
const defOf = (what, data) => ev(([w, dt]) => { const a = window.__v2.scene.area; const p = a.actors.find((q) => q.id === w); if (p) return { person: true, id: p.id, talk: p.talk ?? null }; const q = a.interact.find((t) => (t.id === w || t.event === w) && (!dt || Object.keys(dt).every((k) => t.data?.[k] === dt[k]))); return q ? { person: false, id: q.id, kind: q.kind, event: q.event ?? null, data: q.data ?? null, locked: q.locked ?? null } : null; }, [what, data ?? null]);
/** press a person or a spot; when honest play does not get the prompt, the engine event is raised by hand (logged) */
async function spotOrHelp(id, what, o = {}) { const r = await useSpot(what, o); if (r.ok) return r; ST.num.lostWay.push({ beat: id, why: r.why }); const d = await defOf(what, o.data); if (!d) return r; if (d.person) await emitHelp('talk', { id: d.id, talk: d.talk }, r.why); else await emitHelp('interact', { id: d.id, kind: d.kind, event: d.event, data: d.data, locked: d.locked }, r.why); return { ok: true, helped: true }; }
const spotBeat = (id, label, what, o = {}) => add(id, label, async () => spotOrHelp(id, what, o));
/** the long ring at a bell and the crossing to `to`; help: the hero is put next to the bell, then the ring is raised by hand */
const crossBeat = (id, label, bell, to, o = {}) => add(id, label, async () => {
  let r = await ring(bell, { budget: o.budget ?? 3600 });
  if (!r.ok) { ST.num.lostWay.push({ beat: id, why: r.why }); const t = await ev((b) => window.__ca.spot(b), bell); if (!t) return r; await putNear(t.x, t.z - 44, r.why, `put the hero next to the bell ${bell}`); r = await ring(bell, { budget: 600 }); if (!r.ok) { const d = await defOf(bell); await emitHelp('interact', { id: d.id, kind: d.kind, event: d.event, data: d.data, locked: d.locked, ring: true }, r.why); } }
  if (o.shot) await shot(o.shot);
  const a = await waitArea(to, 6000); if (a.ok) ST.num.crossings++; if (o.after) await o.after(a); return a; });
const groupBeat = (id, label, group, o = {}) => add(id, label, async () => clearOrHelp(group, o));

const go = (id, to) => add('exit_' + id + '_' + to, 'exit ' + id + ' -> ' + to, async () => pushExit(id, { to, budget: 6000 }));
const has = (e) => ev((q) => window.__v2.scene.host.st.isDone(q), e);
/** light a thing with Sera's light: walk up to it and press the skill button until the rules count it as lit */
async function light(id, { budget = 5400, d = 90, till = null } = {}) {
  const L = () => ev((q) => { const l = window.__v2.scene.sim.lits.find((o) => o.id === q), h = window.__v2.scene.sim.hero; return l ? { x: l.x, z: l.z, lit: !!l.lit, d: Math.hypot(l.x - h.x, l.z - h.z), can: h.skillCd ?? null, reso: h.reso ?? null } : null; }, id);
  let t = await L(), used = 0, presses = 0; if (!t) return { ok: false, why: `no light "${id}" here` };
  while (!t.lit && used < budget && !(till && presses && await has(till))) { 
    // the call costs a cell of his resonance and only blows fill it: with less than one he goes to the lantern stand, as the goal's words say (there it is free and looks all round)
    const q = await ev(([x, z]) => { const S = window.__v2.scene.sim; if (S.hero.reso >= 1) return null; let b = null, bd = 370; for (const o of S.stands) { const e = Math.hypot(o.x - x, o.z - z); if (e < bd) { bd = e; b = o; } } if (!b) return null; const k = Math.min(1, 80 / (Math.hypot(x - b.x, z - b.z) || 1)); return { x: b.x + (x - b.x) * k, z: b.z + (z - b.z) * k * 0.2 }; }, [t.x, t.z]);
    const w = q ? await walk(q.x, q.z, { r: 24, budget: 1800 }) : await walk(t.x, t.z - d, { r: presses ? 24 : 40, budget: 1800 }); used += w.used + 200; for (let k = 0; k < 20 && await ev(() => { const S = window.__v2.scene.sim; return S.kit?.id === 'sera' && S.hero.callCd > 0; }); k++) { await play(30, { bot: true }); used += 30; } /* (Sera: her light costs nothing but its rest) */ await ev(() => window.__ca.skill()); presses++; await play(110, { bot: true }); await settle(3000); t = await L(); if (!t) return { ok: false, why: 'the area changed' }; }
  note(`light ${id}: lit ${t.lit} after ${presses} presses, ${used} ticks`);
  if (!t.lit) note('  why: ' + JSON.stringify(await ev((q) => { const S = window.__v2.scene.sim, h = S.hero, l = S.lits.find((o) => o.id === q); return { l: [l.x, l.z, l.y, l.outs, l.burnT, l.kind], h: [Math.round(h.x), Math.round(h.y), Math.round(h.z), +h.dirX.toFixed(2), +h.dirZ.toFixed(2)], mode: h.skillMode, reso: h.reso, cd: h.callCd, stand: S.stand, lights: S.lights.map((o) => [Math.round(o.x), Math.round(o.z), o.r]), foes: S.enemies.filter((e) => e.active && !e.dead && e.state !== 'dead').map((e) => [e.kind, Math.round(e.x), Math.round(e.z), e.state]) }; }, id))); return { ok: t.lit, why: `"${id}" not lit after ${presses} presses (${JSON.stringify(t)})` };
}
/** a bank of fog opens only while her light stands: he goes through at once; when it has closed before him he calls her again */
async function through(id) {
  for (let n = 0; n < 4; n++) {
    const q = await ev((i) => { const S = window.__v2.scene.sim, l = S.lits.find((o) => o.id === i); return l ? { x: S.hero.x, z: S.hero.z, fz: l.z, lit: !!l.lit } : null; }, id); if (!q || q.z > q.fz + 40) return true;
    if (!q.lit) { const r = await light(id, { d: 80 }); if (!r.ok) return false; await settle(); } await walk(q.x < 420 ? 440 : q.x > 1080 ? 1060 : q.x, q.fz + 62, { r: 20, budget: 420, planR: 60 });
  }
  return false;
}
const done = (id, label, row, max = 6000) => add(id, label, async () => { await settle(max); const s = await st(); note(`goal 「${s.obj}」 at ${s.x},${s.z}`); return { ok: await has(row), why: row + ' did not run' }; });

/** lean on a stone: to its marked side, then the stick held against it until it lies at home */
async function lean(id, { budget = 3600 } = {}) {
  let q = await ev((i) => window.__ca.mv(i), id); if (!q || !q.box) return { ok: false, why: `no stone "${id}" here` }; if (q.done || q.state === 'home') return { ok: true, why: 'it lies at home already' }; if (!q.on) return { ok: false, why: `the stone "${id}" cannot be leaned on yet (its condition does not hold)` };
  let why = ''; for (let n = 0; n < 5; n++) {
    q = await ev((i) => window.__ca.mv(i), id); const [x0, z0, x1, z1] = q.box, tx = q.ax ? (q.s > 0 ? x0 - 22 : x1 + 22) : (x0 + x1) / 2, tz = q.ax ? (z0 + z1) / 2 : (q.s > 0 ? z0 - 22 : z1 + 22);
    const w = await walk(tx, tz, { r: 16, budget: budget / 3 }); why = w.why ?? ''; const r = await ev(([i, a, b]) => window.__ca.lean(i, a, b, 240), [id, q.ax ? q.s : 0, q.ax ? 0 : q.s]); note(`lean ${id}: ${JSON.stringify(r)}`);
    if (!r.q || r.q.state === 'home' || r.q.done) { await settle(); return { ok: true }; } await settle(1200);
  }
  return { ok: false, why: `the stone "${id}" did not go home: ${JSON.stringify(q)}; ${why}` };
}
/** Bran on a floor mark: near it a short press of the call calls him and nobody else */
async function bran(mark, { budget = 3600 } = {}) {
  let m = await ev((i) => window.__ca.mv(i), mark); if (!m || !m.mark) return { ok: false, why: `no mark "${mark}" here` }; if (m.stands) return { ok: true }; if (m.off) return { ok: false, why: `the mark "${mark}" is off now` };
  let c = null; for (let n = 0; n < 6; n++) {
    await walk(m.x, m.z - 78, { r: 40, budget: budget / 4, planR: 60 }); c = await ev(() => window.__ca.call()); if (c.near !== mark || c.who !== 'bran') await walk(m.x + 78, m.z, { r: 30, budget: budget / 4, planR: 60 });
    await ev(() => window.__ca.skill()); await play(40, { bot: true }); m = await ev((i) => window.__ca.mv(i), mark); if (m?.stands) { note(`Bran stands on ${mark} after ${n + 1} presses`); return { ok: true }; } await play(60, { bot: true });
  }
  return { ok: false, why: `Bran does not stand on "${mark}": ${JSON.stringify(c)}` };
}
/** a plate of a pair: he stands on it until the pair is open */
async function plate(id, x, z) { const w = await walk(x, z, { r: 30, budget: 3000 }); let q = null; for (let i = 0; i < 12; i++) { await ev(() => { const h = window.__v2.scene.sim.hero; window.__ca.route([[h.x, h.z]]); }); await play(30, { bot: false }); q = await ev((k) => window.__ca.mv(k), id); if (q?.state === 'open' || q?.done) { await settle(); return { ok: true }; } } return { ok: false, why: `the plates "${id}" did not open: ${JSON.stringify(q)}; ${w.why ?? ''}` }; }
const leanBeat = (id, label, stone, o = {}) => add(id, label, async () => { const r = await lean(stone, o); return r; });
const branBeat = (id, label, mark, o = {}) => add(id, label, async () => bran(mark, o));

// ───────── BEATS: the table of the chapter (rounds 1 and 2: rows 1 to 51 of the sheet's 8.1). Later rounds put their rows at the end; nothing else has to be touched ─────────
if (LAB) {
leanBeat('lab_lean', '돌을 민다', 'lab_stone');
add('lab_thaw', '멈춘 불을 종으로 깨운다', async () => { await walk(480, 170, { r: 30 }); await ev(() => window.__ca.echo()); await play(140, { bot: true }); const q = await ev(() => window.__ca.mv('lab_fire')); return { ok: q?.state === 'out' || !!q?.done, why: JSON.stringify(q) }; });
branBeat('lab_bran', '브란을 문양에 세운다', 'lab_w');
add('lab_plate', '발판', async () => plate('lab_pair', 790, 520));
add('lab_fog', '안개를 등불로 연다', async () => light('lab_fog', { d: 60 }));
add('lab_way', '닫힌 길의 알림', async () => { const r = await pushExit('lab_out', { budget: 900 }); const s = await st(); return { ok: s.area === 'lab2' && (await ev(() => window.__v2.scene.area.exits.find((x) => x.id === 'lab_out')._shut)), why: r.why }; });
} else {
add('open', '5장이 열린다 (ev6_open / 맺음 카드)', async () => { await settle(6000, false); let s = await st(); if (s.area === 'inn_now' && !(await has('ev6_open_card'))) { const x = await ev(() => window.__v2.exits.map((e) => [e.id, e.to])); const r = await pushExit(x[0][0], { to: 'eshville_now', budget: 3600 }); s = r.s; } note(`goal 「${s.obj}」 in ${s.area}`); return { ok: await has('ev6_open') || await has('ev6_open_card'), why: 'neither ev6_open nor ev6_open_card ran' }; });
add('out', '여관에서 거리로', async () => { const s = await st(); if (s.area === 'eshville_now') return { ok: true }; const x = await ev(() => window.__v2.exits.map((e) => [e.id, e.to])); if (!x.length) return { ok: false, why: 'no way out of ' + s.area }; return pushExit(x[0][0], { to: 'eshville_now', budget: 3600 }); });
add('west_shut', '성문은 아직 닫혀 있다', async () => { const r = await pushExit('to_west', { budget: 14000 }); const s = await st(); const q = await ev(() => window.__v2.scene.area.exits.find((x) => x.id === 'to_west')); note(`the west gate before the pot: area ${s.area}, shut ${q?._shut}, says ${q?.says}`); return { ok: s.area === 'eshville_now' && !!q?._shut, why: r.why }; });
add('pot', '하드윈의 화로 단지 (ev6_pot)', async () => { const r = await spotOrHelp('pot', 'shop.smithy', { budget: 14000 }); await settle(6000); const s = await st(); note(`after Hadwin: goal 「${s.obj}」, pot ${s.flags.includes('p4_pot_given')}`); return { ok: await has('ev6_pot') || await has('ev6_pot_talk'), why: 'ev6_pot did not run; ' + (r.why ?? '') }; });
go('to_west', 'west_now');
done('road', '서쪽 들길 (ev6_road)', 'ev6_road');
add('fog_1', '첫 안개', async () => { const r = await light('fog_1', { d: 80 }); await settle(); note('through fog_1: ' + await through('fog_1')); return { ok: r.ok && await has('ev6_fog'), why: r.why ?? 'ev6_fog did not run' }; });
add('road_bones', '길의 해골', async () => { await through('fog_1'); return clearOrHelp('road_bones', { budget: 7200 }); });
trigBeat('road_ghosts', '안개 속의 유령', 'road.ghosts', { budget: 3600 });
add('fog_2', '둘째 안개', async () => { const r = await light('fog_2', { d: 80 }); await settle(); note('through fog_2: ' + await through('fog_2')); return r; });   // (the ghosts circle behind the bank: her light first, then they come in one by one)
groupBeat('road_ghosts_fight', '유령 셋', 'road_ghosts', { budget: 7200 });
add('greta', '불탄 목장의 그레타 (ev6_greta)', async () => { const w = await walk(740, 760, { r: 40, budget: 4800 }); await settle(6000); return { ok: await has('ev6_greta'), why: 'ev6_greta did not run; ' + (w.why ?? '') }; });
spotBeat('ranch_rest', '목장의 촛불', 'ranch_rest');
trigBeat('chain_first', '사슬 대장장이가 온다', 'ranch.chain', { budget: 3600 });
groupBeat('ranch_chain', '사슬 대장장이', 'ranch_chain', { budget: 9000 });
done('chain_done', '그 뒤의 말 (ev6_chain_clear)', 'ev6_chain_clear');
trigBeat('ditch', '끊긴 마당 (ev6_ditch)', 'yard.ditch', { budget: 9000 });
crossBeat('bell_yard_1', '마당의 종 → 1697', 'yard_bell', 'west_past', { budget: 5400 });
done('osvin', '오스빈 (ev6_osvin)', 'ev6_osvin', 9000);
trigBeat('cart', '수레 앞 (ev6_cart)', 'cart.near', { budget: 9000 });
groupBeat('cart_corpses', '수레를 지킨다', 'cart_corpses', { budget: 9000 });
done('cart_done', '수레 뒤의 말 (ev6_cart_clear)', 'ev6_cart_clear');
trigBeat('slab_near', '돌판 앞 (ev6_slab_ready)', 'slab.near', { budget: 9000, planR: 150 });
leanBeat('slab', '돌판을 밀어 놓는다', 'slab');
done('slab_done', '돌판이 건너편에 닿는다 (ev6_slab)', 'ev6_slab', 9000);
crossBeat('bell_yard_2', '마당의 종 → 오늘 밤', 'yard_bell', 'west_now', { budget: 5400 });
done('yard_now', '삼백 년 뒤의 돌판 (ev6_yard_now)', 'ev6_yard_now');
add('over', '돌판을 건넌다', async () => { const w = await walk(750, 2820, { r: 60, budget: 7200 }); await settle(); return w; });
groupBeat('yard_smiths', '마당의 대장장이 둘', 'yard_smiths', { budget: 10800 });
done('yard_clear', '마당이 비었다 (ev6_yard_clear)', 'ev6_yard_clear');
spotBeat('wall_letter', '벽의 글 (ev6_wall_letter)', 'sign.wall');
go('to_forge', 'forge_now');
done('forge_enter', '지하 대장간 (ev6_forge_enter)', 'ev6_forge_enter', 9000);
// ── round 2: rows 26 to 51 ──
/** he fights a brother until he goes down on his knee (and, while nobody can relieve him, until he has gone back to his post) */
async function brother(id, group, { until = 'kneels', budget = 10800 } = {}) {
  let used = 0, q = null, s = await st(); const t0 = s.ticks, hp0 = s.hp, d0 = s.deaths; let fell = d0; budget *= KB; await ev(() => { window.__bot.opt.giveUp = 1e9; window.__bot.skipMap = {}; });
  while (used < budget) { q = await ev((i) => window.__ca.bro(i), id); if (!q || q.dead || (until === 'kneels' ? q.kneels > 0 : q.state === 'post' && !q.active && used > 0)) break; if (!q.low || s.deaths !== fell) { fell = s.deaths; /* (he fell and stands at the bell again: a new way, not the old straight line into the broken floor) */ const far = Math.hypot(q.x - s.x, q.z - s.z) > 220 && await ev(([x, z]) => window.__ca.plan(x, z, 110), [q.x, q.z]); if (!far) await ev((p) => window.__ca.route([p]), [q.x, q.z]); } s = await run(q.low ? 60 : 120, true); used += Math.max(1, s.i); if (!s.ready) { await page.waitForTimeout(300); s = await st(); } }
  await ev(() => { window.__bot.opt.giveUp = 1500; }); s = await st(); ST.num.fights.push({ beat: BEAT, group, ticks: s.ticks - t0, hp: [hp0, s.hp], deaths: s.deaths - d0, left: q?.kneels > 0 ? 0 : 1, presses: null });
  const ok = !!q && (until === 'kneels' ? q.kneels > 0 : q.state === 'post'); return { ok, q, why: ok ? '' : `${id} after ${used} ticks: ${JSON.stringify(q)}` };
}
/** he goes down, Bran is called beside him, the hand on his breast */
const reliefBeat = (id, group, row, o = {}) => add('relief_' + id, id + ' 의 교대', async () => {
  let why = ''; for (let n = 0; n < 6 && !(await has(row)); n++) {
    const r = await brother(id, group, o); if (!r.ok) { why = r.why; if (r.q?.dead) { await settle(6000); break; } continue; }
    for (let k = 0; k < 3; k++) { const q = await ev((i) => window.__ca.bro(i), id); if (!q || q.dead || !(q.kneels > 0)) break; { const s0 = await st(), d = Math.hypot(q.x - s0.x, q.z - s0.z) || 1; if (d > 150) await walk(q.x + (s0.x - q.x) / d * 96, q.z + (s0.z - q.z) / d * 96, { r: 34, budget: 400, planR: 60 }); else await play(24, { bot: false }); } /* (Bran comes within 230 px: no way round the kneeling man) */ const c = await ev(() => window.__ca.call()); why = JSON.stringify([q, c]); if (c.reso < 1 && !c.free) await play(60, { bot: true }); await ev(() => window.__ca.skill()); await play(170, { bot: false, pred: (t) => t.dlg || t.modal }); if ((await ev((i) => window.__ca.bro(i), id))?.dead) break; }
    await settle(9000);
  }
  note(`relief ${id}: ${await has(row)}`); return { ok: await has(row), why: row + ' did not run; ' + why };
});
const roomBeat = (id, label, x, z, row, o = {}) => add(id, label, async () => { const w = await walk(x, z, { r: 60, budget: 7200, ...o }); await settle(9000); return { ok: row ? await has(row) : w.ok, why: (row ? row + ' did not run; ' : '') + (w.why ?? '') }; });
const heatBeat = (n, row) => add('heat_' + n, '모루의 흰 쇠, ' + n + '번째', async () => {
  let why = ''; for (let i = 0; i < 12; i++) { const n0 = await ev(() => window.__v2.scene.sim.mv.heat[0]?.n ?? -1); const w = await walk(1500, 2004, { r: 14, budget: 1800 }); const t = await ev(() => window.__ca.waitWhite('clasp', 400)); if (t >= 0) await ev(() => window.__ca.hit(0, 1)); why = `white after ${t}, ${w.why ?? ''} ` + JSON.stringify(await ev(() => window.__ca.mv('clasp'))); await settle(6000); if ((await ev(() => window.__v2.scene.sim.mv.heat[0]?.n ?? 9)) > n0 || (row && await has(row))) return { ok: true }; const g = await ev(() => window.__ca.group('forge_dead')); if (g.n) await clear('forge_dead', { budget: 3600 }); }
  return { ok: false, why };
});
trigBeat('rolf_near', '롤프의 자리 (ev6_rolf)', 'post.rolf', { budget: 5400 });
add('rolf_goes', '롤프가 다시 일어나 제자리로 간다 (ev6_rolf_up)', async () => { let r = null; for (let n = 0; n < 3 && !(await has('ev6_rolf_up')); n++) { r = await brother('rolf', 'post_rolf', { until: 'post' }); await settle(6000); } return { ok: await has('ev6_rolf_up'), why: r?.why }; });
spotBeat('roster', '당번 돌 (ev6_roster)', 'sign.roster');
trigBeat('fire_near', '멈춘 불 (ev6_still_near)', 'fire.still', { budget: 5400 });
add('thaw', '멈춘 불을 종으로 깨운다 (ev6_thaw)', async () => { for (let i = 0; i < 4 && !(await has('ev6_thaw')); i++) { await walk(744, 1150, { r: 26 }); await ev(() => window.__ca.echo()); await play(140, { bot: true }); await settle(); } return { ok: await has('ev6_thaw'), why: 'the ring did not wake the fire' }; });
roomBeat('hub', '모루가 보인다 (ev6_hub)', 1200, 1220, 'ev6_hub');
roomBeat('gate', '문을 진 브란 (ev6_gate)', 1262, 340, 'ev6_gate');
groupBeat('gate_rush', '브란을 지킨다', 'gate_rush', { budget: 14400 });
done('gate_clear', '브란의 말 (ev6_gate_clear)', 'ev6_gate_clear');
crossBeat('bell_hub_1', '위층의 종 → 1697', 'hub_bell', 'forge_past', { budget: 7200 });
roomBeat('side_past', '1697 의 샛문 (ev6_side_past)', 1262, 340, 'ev6_side_past');
groupBeat('side_dead', '샛문의 죽은 것들', 'side_dead', { budget: 9000 });
done('side_clear', '돌을 밀 수 있다 (ev6_side_clear)', 'ev6_side_clear');
leanBeat('seat', '받침돌을 밀어 넣는다', 'seat');
done('seat_done', '받침돌 (ev6_seat)', 'ev6_seat');
trigBeat('stair', '계단 머리 (ev6_stair)', 'stair.down', { budget: 7200 });
groupBeat('stair_armor', '계단의 갑옷', 'stair_armor', { budget: 9000 });
roomBeat('smith', '대장장이 하드윈 (ev6_smith)', 1400, 1880, 'ev6_smith');
heatBeat(1, 'ev6_heat_1');
groupBeat('forge_dead', '모루 둘레의 죽은 것들', 'forge_dead', { budget: 9000 });
heatBeat(2); heatBeat(3, 'ev6_clasp');
done('clasp', '조임쇠 (ev6_clasp)', 'ev6_clasp');
crossBeat('bell_hub_2', '위층의 종 → 오늘 밤', 'hub_bell', 'forge_now', { budget: 9000 });
done('back_2', '달라진 밤 (ev6_back_2)', 'ev6_back_2');
roomBeat('bran_seat', '돌에 앉은 브란 (ev6_bran_seat)', 1262, 340, 'ev6_bran_seat');
add('coal_bones', '브란을 부른다: 넷이 쓰러진다', async () => { const g0 = await ev(() => window.__ca.group('coal_bones')); if (g0.best) await walk(g0.best[0] + 130, g0.best[1], { r: 60, budget: 600 }); await ev(() => window.__ca.skill()); await play(120, { bot: false }); note('coal_bones after one call: ' + (await ev(() => window.__v2.scene.sim.enemies.filter((e) => e.group === 'coal_bones').map((e) => e.state + ':' + Math.round(e.hp)).join(' ')))); return clearOrHelp('coal_bones', { budget: 9000 }); });
trigBeat('rolf_2', '롤프에게 (ev6_rolf_2)', 'post.rolf', { budget: 9000 });
reliefBeat('rolf', 'rolf_again', 'ev6_relief_rolf');
roomBeat('scale', '저울방 (ev6_scale)', 1960, 380, 'ev6_scale', { budget: 10800 });
reliefBeat('ian', 'post_twins', 'ev6_relief_ian');
reliefBeat('dit', 'post_twins', 'ev6_relief_dit');
done('scale_clear', '두 발판 (ev6_scale_clear)', 'ev6_scale_clear');
branBeat('scale_bran', '브란을 문양에 세운다', 'scale_w');
add('scale_plate', '카엘이 다른 발판에 선다', async () => plate('scale', 2240, 330));
done('scale_door', '저울방의 문 (ev6_scale_door)', 'ev6_scale_door');
roomBeat('rail', '무너진 난간 (ev6_rail)', 2060, 1010, 'ev6_rail');
// ── round 3 (HOLD): rows 52 to 92 ──
reliefBeat('bern', 'post_bern', 'ev6_relief_bern');
crossBeat('bell_hub_3', '위층의 종 → 1697', 'hub_bell', 'forge_past', { budget: 14400 });
roomBeat('chain_room', '사슬에 묶인 대장장이 (ev6_chain_talk)', 1400, 1880, 'ev6_chain_talk', { budget: 10800 });
/** the three waves, the three strokes, and the hold: the thumb goes on the button when it is handed over, and is lifted 0.8 s after the fire-pot has come */
add('chain', '세 번 내리치고, 붙잡고, 놓는다 (ev6_chain, ev6_let_go)', async () => {
  if (await has('ev6_let_go')) return { ok: true };   // (the way to the room was walked with the whip in his hand: strokes and hold were over before)
  let used = 0; await ev(() => { const B = window.__bot; B.opt.giveUp = 1e9; B.skipMap = {}; });
  while (used < 21600 * KB && !(await ev(() => window.__v2.scene.host.st.running === 'ev6_chain'))) { const q = await ev(() => window.__ca.group('chain_waves')), up = await ev(() => window.__v2.scene.sim.hero.y > 100); if (!up || !(await ev(() => window.__ca.plan(1500, 1930, 60)))) await ev((p) => window.__ca.route([p]), !up && q.best ? [q.best[0], q.best[1]] : [1500, 1930]); const s = await run(up ? 200 : 60, true); used += Math.max(1, s.i); }   // (fallen in the waves he gets up at the candle of the upper floor: the way down by the stair, as at first)
  await ev(() => { window.__bot.opt.giveUp = 1500; }); const r = await ev(() => window.__ca.holdOn(3600)); note('the hold: ' + JSON.stringify(r)); await settle(9000);
  return { ok: await has('ev6_let_go'), why: 'ev6_let_go did not run after ' + used + ' ticks: ' + JSON.stringify(r) };
});
crossBeat('bell_hub_4', '위층의 종 → 오늘 밤', 'hub_bell', 'forge_now', { budget: 14400 });
done('breathes', '대장간이 숨을 쉰다 (ev6_breathes)', 'ev6_breathes');
groupBeat('gap_bats', '난간 너머의 박쥐', 'gap_bats', { budget: 7200 });
roomBeat('loan', '망치를 빌린다 (ev6_loan)', 2060, 1010, 'ev6_loan', { budget: 10800, ...(BRANP ? { pred: (s) => s.x > 2440 } : {}) });   // (--bran 1: he is set down in the corridor as Bran)
if (BRANP) {   // ROUND 4: he IS Bran: nobody is called; the shield, the ram, the bell beside a kneeling brother, the great blow into the last fire
  done('bran_swap', '브란이 된다', 'ev6_loan');
  /** he goes on until the row has run: to the nearest one of the group, else to the point; what stands in his way he fights */
  const ownBeat = (id, label, row, group, x, z) => add(id, label, async () => {
    let used = 0; const f0 = (await st()).deaths, t0 = await ev(() => window.__v2.scene.sim.time); await ev(() => { window.__ca.bf.press = {}; });
    const over = async () => (row ? await has(row) : false) || (!row && !(await ev((g) => window.__ca.group(g), group)).n);
    while (used < (row === 'ev6_voice_1' ? 2400 : 9000) * KB && !(await over())) { const q = group ? await ev((g) => window.__ca.group(g), group) : null; if (q?.best) await ev((p) => window.__ca.route([p]), [q.best[0], q.best[1]]); else if (!(await ev(([a, b]) => window.__ca.plan(a, b, 40), [x, z]))) await ev((p) => window.__ca.route([p]), [x, z]); const s = await run(id === 'fire_end' ? 300 : 90, true); used += Math.max(1, s.i); if (s.busy || s.modal) await settle(9000); }   /* (every run() ends with all fingers lifted: at 90 ticks he dropped the shield in the last fire every 1.5 s, was burnt and thrown back, and one run in four fell again and again; a thumb that stays down is never burnt there: 24 of 24 by the rules, 12-25) */
    const ok = await over(); await settle(9000); const s = await st(), n = await ev(() => ({ press: window.__ca.bf.press, t: window.__v2.scene.sim.time })); note(`${id}: ${(n.t - t0).toFixed(1)} s of the game's clock, health ${s.hp}, falls ${s.deaths - f0}, presses ${JSON.stringify(n.press)}`); return { ok, why: `${row ?? group} after ${used} ticks at ${s.x},${s.z} ${await ev(() => { const A = window.__ca, S = window.__v2.scene.sim, h = S.hero, I = A.bf.inp; return JSON.stringify({ kit: S.kit?.id, path: A.path?.slice(0, 5), wi: A.wi, flat: A.flat, in: [I.mx, I.mz, I.guard, I.attack], act: h.act, hurt: h.hurtT, v: [h.vx, h.vz], hold: S.hold, goal: window.__v2.scene.hud.modal }); })}` };
  });
  ownBeat('voice_1', '첫 불길을 방패로 지난다 (ev6_voice_1)', 'ev6_voice_1', null, 2900, 1110);
  ownBeat('corridor_bones', '회랑의 해골 다섯', null, 'corridor_bones', 2900, 1172);
  ownBeat('loren_near', '둘째 불길을 지난다: 로렌 (ev6_loren)', 'ev6_loren', null, 2900, 1420);
  ownBeat('relief_loren', '로렌의 달리기를 받아 던진다, 교대', 'ev6_relief_loren', 'post_loren', 2900, 1500);
  ownBeat('markus_near', '셋째 불길을 지난다: 마르쿠스 (ev6_markus)', 'ev6_markus', null, 2900, 1830);
  ownBeat('relief_markus', '마르쿠스, 교대', 'ev6_relief_markus', 'post_markus', 2900, 1900);
  ownBeat('fire_end', '마지막 불길 앞에 서서 새벽 서약으로 끈다 (ev6_corridor_end)', 'ev6_corridor_end', null, 2900, 2360);
} else {
branBeat('cut_1', '첫째 불길 앞에 브란을 세운다', 'cut_1');
trigBeat('voice_1', '방패 뒤로 지난다 (ev6_voice_1)', 'fire.voice1', { budget: 5400 });
groupBeat('corridor_bones', '회랑의 해골', 'corridor_bones', { budget: 9000 });
trigBeat('loren_near', '로렌 (ev6_loren)', 'post.loren', { budget: 5400 });
branBeat('cut_2', '둘째 불길', 'cut_2');
reliefBeat('loren', 'post_loren', 'ev6_relief_loren');
branBeat('cut_3', '셋째 불길', 'cut_3');
trigBeat('markus_near', '마르쿠스 (ev6_markus)', 'post.markus', { budget: 5400 });
reliefBeat('markus', 'post_markus', 'ev6_relief_markus');
trigBeat('fire_last', '마지막 불길 앞', 'fire.last', { budget: 5400 });
branBeat('cut_4', '넷째 불길', 'cut_4');
trigBeat('fire_end', '회랑의 끝 (ev6_corridor_end)', 'fire.end', { budget: 9000 });
}
roomBeat('cool', '식힘방 (ev6_cool)', 2330, 1890, 'ev6_cool', { budget: 7200 });
branBeat('cool_door', '쓰러진 문을 든다 (ev6_cool_door)', 'cool_door');
roomBeat('captain', '진홍의 갑주군주 (ev6_captain)', 1700, 1900, 'ev6_captain', { budget: 14400 });
/** the captain: he is fought with the stick and the buttons, and Bran is called into every charge */
add('captain_fight', '세 번의 돌진을 받는다 (ev6_clasp_open … ev6_gareth_kneel)', async () => {
  const f0 = (await st()).deaths, L = []; let used = 0; await ev(() => { window.__ca.captain = true; window.__ca.bf.press = {}; });
  while (used < 64800 * KB && !(await has('ev6_gareth_kneel'))) {
    const q = await ev(() => { const S = window.__v2.scene.sim, e = S?.enemies.find((o) => o.kind === 'gareth'), c = S?.cap; return e && c ? { hp: +(e.hp / e.hpMax).toFixed(2), on: !!e.active, part: c.part, met: c.met, hero: Math.round(S.hero.hp) } : null; });
    if (q) { const key = q.part + '/' + q.met; if (L.at(-1)?.[1] !== key) L.push([used, key, q.hp, q.hero]); }
    if (q && !q.on) { const w = await walk(1640, 1900, { r: 80, budget: 3600 }); used += w.used; }
    const s = await run(300, true); used += Math.max(1, s.i); if (!s.ready) await page.waitForTimeout(200); if (s.busy || s.modal) await settle(9000);
  }
  await settle(9000); const s = await st(), pr = await ev(() => { window.__ca.captain = false; return window.__ca.bf.press; }), falls = s.deaths - f0; note(`the captain: ${used} ticks (${Math.round(used / 60)} s), falls ${falls}, presses ${JSON.stringify(pr)}, part/charges met: ${JSON.stringify(L)}`); ST.num.fights.push({ beat: BEAT, group: 'captain', ticks: used, hp: [0, s.hp], deaths: falls, left: (await has('ev6_gareth_kneel')) ? 0 : 1, presses: pr });
  return { ok: await has('ev6_gareth_kneel'), why: 'he does not kneel: ' + JSON.stringify(L.slice(-4)) };
});
add('captain_sent', '긴 종 (ev6_gareth_sent)', async () => {
  let r = null; for (let n = 0; n < 4 && !(await has('ev6_gareth_sent')); n++) { const e = await ev(() => { const q = window.__v2.scene.sim.enemies.find((o) => o.kind === 'gareth'); return q ? [q.x, q.z] : null; }); if (e) await walk(e[0] + 90, e[1], { r: 60, budget: 1800, planR: 90 }); r = await ev(() => window.__ca.bell(260)); await settle(9000); }
  return { ok: await has('ev6_gareth_sent'), why: JSON.stringify(r) };
});
crossBeat('anchor_1', '닻종 → 1697', 'anchor_forge', 'forge_past', { budget: 7200 });
done('anchor_past', '오스빈의 자리 (ev6_anchor_past)', 'ev6_anchor_past', 9000);
groupBeat('door_dead', '문을 지킨다', 'door_dead', { budget: 14400 });
done('answer', '오스빈의 앞 절반 (ev6_answer)', 'ev6_answer', 9000);
add('oath', '「답한다」 (ev6_oath)', async () => { const r = await spotOrHelp('oath', 'oath.answer'); await settle(9000); return { ok: await has('ev6_oath'), why: r.why }; });
crossBeat('anchor_2', '닻종 → 오늘 밤, 들길로', 'anchor_forge', 'west_now', { budget: 7200 });
done('road_dead', '마을 앞의 길 (ev6_road_dead)', 'ev6_road_dead', 9000);
/** half of the dead stand behind a bank of fog (z 480): whenever the nearest one is on the other side, Sera opens it (her stands on both sides), he goes through at once and fights on there */
add('road_fight', '세라와 브란, 한 싸움', async () => {
  const at = () => ev(() => { const S = window.__v2.scene.sim, h = S.hero; let n = 0, foe = 0, bd = 1e12; for (const e of S.enemies) { if (e.group !== 'road_dead' || e.dead || e.state === 'dead') continue; n++; const d = Math.hypot(e.x - h.x, e.z - h.z) + (e.active && !e.hid ? 0 : 1e6); if (d < bd) { bd = d; foe = e.z; } } return n ? { n, foe, z: h.z } : null; });
  for (let k = 0, q; k < 12 && (q = await at()) !== null; k++) { if ((q.z > 480) !== (q.foe > 480)) { const up = q.z > 480; await walk(740, up ? 555 : 405, { r: 30, budget: 900, planR: 60 }); const on = await ev(() => { const S = window.__v2.scene.sim, g = window.__v2.scene.game; if (!window.__ca.tapSkill()) return 'no button'; for (let i = 0; i < 70; i++) { if (S.lits.find((l) => l.id === 'fog_3')?.lit) return i; window.__ca.step(false); } return 'shut'; }); note(`fog_3 from the ${up ? 'south' : 'north'}: open after ${on}`); if (typeof on === 'number') await walk(740, up ? 400 : 560, { r: 24, budget: 260, planR: 60 }); } await clear('road_dead', { budget: 900 }); note(`road_dead: ${JSON.stringify(q)}`); }
  return clearOrHelp('road_dead', { budget: 3600 });
});
done('road_clear', '길이 비었다 (ev6_road_clear)', 'ev6_road_clear');
go('to_eshville', 'eshville_now');
add('hammer', '옛 모루 위의 망치 (ev6_hammer)', async () => { const r = await spotOrHelp('hammer', 'shop.smithy', { budget: 14000 }); await settle(9000); return { ok: await has('ev6_hammer') || await has('ev6_hammer_talk'), why: r.why }; });
go('to_inn', 'inn_now');
done('inn_door', '여관 (ev6_inn_door)', 'ev6_inn_door');
add('inn_night', '다섯이 앉은 식탁 (ev6_inn_night)', async () => { const r = await spotOrHelp('inn_night', 'inn.table'); await settle(9000); return { ok: await has('ev6_inn_night'), why: r.why }; });
trigBeat('post', '브란의 자리에 선다 (ev6_post)', 'inn.post', { budget: 5400 });
add('end_card', '5장의 맺음 카드', async () => { const s = await play(2400, { pred: (q) => q.modal === 'end' }); await shot('end_card'); note(`the card: modal ${s.modal}, ended ${s.ended}`); return { ok: await has('ev6_post') && s.modal === 'end', why: 'no card: modal ' + s.modal }; });
}
// ───────── BEATS end ─────────

const NEED={};
// ───────── run ─────────
const SKIP = args.skip ? String(args.skip).split(',') : [];
const ONLY = args.only ? String(args.only).split(',') : null, RB = resume ? Math.max(P.findIndex((b) => b.id === resume.beatId), -1) : -1;   // the beat we continue after is found by its id (the plan may have grown since the save was written)
if (resume && !args.keep && !ONLY) {   // forget what the earlier run recorded after the save we continue from (those beats are played again)
  const idx = Object.fromEntries(P.map((b) => [b.id, b.n])), later = (id) => (idx[id] ?? -1) > RB;
  ST.beats = ST.beats.filter((b) => !later(b.id)); ST.walks = (ST.walks ?? []).filter((b) => !later(b.beat)); ST.helps = ST.helps.filter((h) => !later(h.beat)); ST.num.lostWay = ST.num.lostWay.filter((h) => !later(h.beat)); ST.num.fights = ST.num.fights.filter((h) => !later(h.beat));
  for (const k of Object.keys(ST.rows)) { const r = ST.rows[k]; if (later(r.beat)) { delete ST.rows[k]; continue; } if (r.all && resume.ticks != null) { r.all = r.all.filter((t) => t <= resume.ticks); r.times = Math.max(1, r.all.length); } }   // (also the later firings of a sequence that fires many times)
  for (const f of fs.readdirSync(SAVES)) { if (!/^\d{3}_/.test(f)) continue; if (Number(f.slice(0, 3)) > saveN) fs.rmSync(`${SAVES}/${f}`); }
  lastEvT = resume.ticks ?? lastEvT;
}
let code = 0;
try {
  const o = await open(); log(`opened: ${JSON.stringify(o)}${resume ? ' (continuing after beat ' + resume.beat + ' ' + resume.beatId + ')' : ' (clean save)'}`);
  if (o.err || !o.story || o.hud !== 'ui') throw new Error('the game did not open as 「본 게임」 with the story and the new interface: ' + JSON.stringify(o));
  ST.open = o;
  if (resume) {
    await settle(3000); let s = await st(); log(`resumed: ${s.area} ${s.x},${s.z},y${s.y} hp ${s.hp}/${s.hpMax} goal 「${s.obj}」 modal ${s.modal} enemies ${s.left}`);
    if (s.modal === 'end') {   // the save after chapter 1's ending comes up with its card: a player taps 「이 밤에 남아 계속한다」, closes the book, and Elise is there with the letter
      for (let i = 0; i < 60 && !(await ev(() => window.__v2?.scene?.hud?.metrics?.().end?.ready ?? false).catch(() => false)); i++) await play(30, { bot: false });
      const q = await ev(() => { const m = window.__v2.scene.hud.metrics?.().end; if (!m?.rows?.length) return null; const g = window.__game, v = window.__v2.scene.state, r = g.canvasRect, z = m.rows[0]; const x = r.x + (z.x + z.w / 2) / v.viewW * r.w, y = r.y + (z.y + z.h / 2) / v.viewH * r.h, f = (t) => window.dispatchEvent(new PointerEvent(t, { pointerId: 33, pointerType: 'touch', isPrimary: false, clientX: x, clientY: y, bubbles: true, cancelable: true, button: 0, buttons: t === 'pointerup' ? 0 : 1, pressure: t === 'pointerup' ? 0 : 0.5 })); f('pointerdown'); f('pointerup'); return z.label; });
      await play(180, { bot: false }); s = await st(); log(`the card of chapter 1: tapped 「${q}」 → modal ${s.modal} goal 「${s.obj}」`);
    }
  }
  for (const b of P) {
    if (ONLY ? !ONLY.includes(b.id) : (b.side || SKIP.includes(b.id) || (resume && b.n <= RB))) continue;
    BEAT = b.id; beatHelp = []; const t0 = Date.now(); let r;
    await ev(() => { window.__ca.lr.length = 0; }).catch(() => {});
    if (NEED[b.id]) { const s0 = await st().catch(() => null); if (s0 && s0.ready && s0.area !== NEED[b.id][0]) { const okGo = await ev(([a, sp]) => window.__v2.scene.travelTo(a, sp), NEED[b.id]).catch(() => false); help(`the hero is in ${s0.area} but this beat is played in ${NEED[b.id][0]} (an earlier beat did not get him there)`, `moved the hero to ${NEED[b.id][0]} / spawn ${NEED[b.id][1]} with scene.travelTo (${okGo})`); await waitArea(NEED[b.id][0], 3000).catch(() => {}); } }
    try { r = await b.fn(); } catch (e) { r = { ok: false, why: 'tool error: ' + String(e?.message ?? e).slice(0, 300) }; if (/Target closed|crash|Execution context/.test(String(e))) { errs.push({ beat: b.id, text: '[tool] ' + String(e).slice(0, 200) }); } }
    if (b.last) { ST.beats.push({ n: b.n, id: b.id, label: b.label, ok: !!r?.ok, why: r?.ok ? '' : String(r?.why ?? '?').slice(0, 700), help: null, events: [], raised: [], ticks: ST.num.ticks, at: ['(left)', 0, 0, 0], hp: 0, deaths: ST.num.deaths, still: null, errors: [], obj: '', flags: '', items: '' }); ST.end = { ok: !!r?.ok, why: r?.why ?? '' }; log(`${r?.ok ? 'ran ' : 'NOT '} ${b.n} ${b.id}${r?.ok ? '' : ' — ' + String(r?.why ?? '?').slice(0, 300)}`); break; }
    let still = null; try { still = await shot(b.id); } catch { /* no picture */ }
    let col = null; try { col = await collect(b, r, still); } catch (e) { log('  collect failed: ' + String(e).slice(0, 200)); errs.push({ beat: b.id, text: '[tool] collect: ' + String(e).slice(0, 200) }); }
    const s = col?.c.status;
    log(`${r?.ok ? 'ran ' : 'NOT '} ${b.n} ${b.id}${r?.ok ? '' : ' — ' + String(r?.why ?? '?').slice(0, 400)} [${s ? `${s.area} ${s.x},${s.z},y${s.y} hp ${s.hp} t${s.ticks}` : '?'}; events ${col?.evs.join(' ') || '-'}; ${((Date.now() - t0) / 1000).toFixed(0)} s]`);
    if (TO && ST.rows[TO]) { log('reached --to ' + TO); break; }
    if (MAXS && (Date.now() - T0) / 1000 > MAXS) { log(`stopped after ${MAXS} s of wall time at beat ${b.n} ${b.id} — continue with --from last`); break; }
    if (s && !s.scene) { log('the scene was left (the end)'); break; }
  }
} catch (e) { code = 1; log('FATAL ' + String(e?.stack ?? e).slice(0, 800)); ST.notes.push('fatal: ' + String(e?.message ?? e).slice(0, 400)); }
for (const e of errs.splice(0)) ST.errors.push(e);
saveState(); writeTable();
log(`table: ${OUT}/table.md · rows reached ${Object.keys(ST.rows).length}/${EVENTS.length} · not reached ${(ST.notReached ?? []).length} (by a failed beat: ${(ST.notReached ?? []).filter((q) => q.beat).map((q) => q.id).join(' ') || 'none'}) · beats that failed ${ST.beats.filter((q) => !q.ok).length} · helps ${ST.helps.length} · page errors ${ST.errors.length} · context lost ${ST.lost.length} · saves ${ST.num.saves}`);
await browser.close().catch(() => {}); srv.close?.();
process.exit(code);
