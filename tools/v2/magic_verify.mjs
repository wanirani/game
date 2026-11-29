// MAGIC-VERIFY lane — an independent look at the chapter's magic (not the MAGIC lane's magic_look.mjs): its own cells, its own measurements.
//   node tools/v2/magic_verify.mjs --set echo|queen|knell|lantern|arena|posts|ending|order [--device fold_open|phone2] [--tier mid|low] [--res 0.5] [--out /tmp/claude-0/v2/magicverify] [--only m1,m2]
// One page load per set (a bot save of the published tree), several moments in it. The game is advanced by rule ticks (g.tick(1/60)); every tick is
// drawn. What this tool does on its own:
//   SHEET   <out>/<device>_<tier>_<moment>.png: the whole picture WITH the HUD and the dialogue box, 480 px cells, the ticks asked for (consecutive around the trigger)
//           and the RULE drawn over it in green from the rules' own data (TUNE.echoR, sim.lights[].r, the attack's arc / radius) - never from the preset
//   PROBE   at the ticks asked for the frame is drawn twice, with and without the world-ring pass; along floor rays from the rule's centre the tool finds where the
//           ring's light is (peak and outer edge, in world px) = how far the PICTURE reaches, to be held against the rule; and the mean difference of the two
//           frames far outside the ring (what the ring pass changes in a picture it should not touch: antialiasing, colour)
//   ROWS    per tick: particles / quads / meshes / lights / rings / overdraw (fx.measure), draw calls, flash, slow motion, sound starts by event name, fx events
// Exit 1 on a page error.
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import { start } from '../serve.mjs';
import { contextOptions } from '../qa/lib/viewports.mjs';
import { Touch, ensureTouchMode } from '../qa/lib/touch.mjs';
import { install as installW, argsOf } from './whip_lib.mjs';

const args = argsOf(process.argv), SET = String(args.set || 'echo'), DEV = String(args.device || 'fold_open'), OUT = String(args.out || '/tmp/claude-0/v2/magicverify'), RES = String(args.res || '0.5');
const TIER = args.tier ? String(args.tier) : '', SAVES = '/tmp/claude-0/v2/pre14/chapter/saves', FIX = new URL('./fixtures/saves_apk14/', import.meta.url).pathname, ONLY = args.only ? String(args.only).split(',') : null;
const T0 = Date.now(), log = (m) => console.log(`[${((Date.now() - T0) / 1000).toFixed(0)}s] ${m}`);
const saveOf = (id) => { for (const d of [SAVES, FIX]) { if (!fs.existsSync(d)) continue; const f = fs.readdirSync(d).filter((x) => x.replace(/^\d+_/, '').replace(/\.json$/, '') === id).pop(); if (f) { const o = JSON.parse(fs.readFileSync(`${d}/${f}`, 'utf8')); return JSON.stringify(o.save ?? o); } } throw new Error('no save for ' + id); };

function install() {
  const v = window.__v2, g = window.__game, W = window.__W, M = (window.__MV = {});
  W.drawEvery = 0; W.keepHp = true;
  M.sc = () => v.scene;
  M.queen = () => v.scene.sim?.enemies.find((x) => x.def?.boss && !x.dead && x.state !== 'dead') ?? null;
  M.idle = () => { const sc = v.scene, H = sc.host; return !!v.ready && !!sc.sim && !sc.hud.modal && !(H && (H.st.busy || H.locks())) && !sc._go && !sc.xing && sc.fadeA <= 0.01; };
  M.settle = (max = 900) => { let d = 0; for (let i = 0; i < max; i++) { const sc = v.scene; if (v.ready && sc.sim) { if (i > 8 && M.idle()) return true; if (sc.hud?.modal === 'dialog' && ++d >= 6) { d = 0; sc.hud.advanceDialog(); } } g.tick(1 / 60); } return false; };
  M.putY = (x, z, y) => { const sc = v.scene; sc._enterAt(null, { x, z, y }); sc.cam.snap = true; const h = sc.sim.hero; h._px = h.x; h._py = h.y; h._pz = h.z; return [Math.round(h.x), Math.round(h.z), Math.round(h.y)]; };
  M.near = (x, z, y, dist) => { const sc = v.scene; for (let k = 0; k < 8; k++) { const a = -Math.PI / 2 + (k * Math.PI) / 4 * (k % 2 ? 1 : -1), px = x + Math.cos(a) * dist, pz = z + Math.sin(a) * dist; if (sc._spotOk({ x: px, z: pz, y })) return [px, pz]; } return null; };
  M.face = (x, z) => { const sc = v.scene, h = sc.sim.hero, dx = x - h.x, dz = z - h.z, l = Math.hypot(dx, dz) || 1; h.dirX = dx / l; h.dirZ = dz / l; if (h.wishX !== undefined) { h.wishX = h.dirX; h.wishZ = h.dirZ; } if (sc.heroA) { sc.heroA.dx = h.dirX; sc.heroA.dz = h.dirZ; } };
  M.clear = (keep) => { for (const e of v.scene.sim.enemies) { if (keep && keep.includes(e)) continue; e.wakeBy = 'trigger'; e.active = false; e.state = 'idle'; e.atk = null; e.x = e.homeX = -99999; e.z = e.homeZ = -99999; e._px = e.x; e._pz = e.z; e._used = false; } };
  M.enemy = (kind, x, z, o = {}) => { const e = W.enemy(kind, x, z, o); if (o.hidden) { e.revealT = 0; e.solidT = 0; e.alpha = e.def.fade ?? 1; e.solid = false; } return e; };
  M.press = (id, until) => { W.down(id); M._up = { id, at: until }; };
  // sound starts and fx events, by name, per tick
  M.rec = { tick: 0, snd: [], ev: [], play: [], bn: [] };
  M.hook = async () => {
    const sc = v.scene, fx = sc.fx, { feel } = await import('/src/v2/feel/index.js'), { PRESET_LIST } = await import('/src/v2/fx/presets.js');
    if (feel.__mv) return; feel.__mv = true;
    const p0 = feel.play.bind(feel); feel.play = (name, pos, vol, pitch) => { M.rec.snd.push([M.rec.tick, name, +(+(vol ?? 1)).toFixed(2), +(+(pitch ?? 1)).toFixed(3)]); return p0(name, pos, vol, pitch); };
    if (feel.loopStart) { const l0 = feel.loopStart.bind(feel); feel.loopStart = (name, ...r) => { M.rec.snd.push([M.rec.tick, 'LOOP+' + name, 1, 1]); return l0(name, ...r); }; const l1 = feel.loopStop.bind(feel); feel.loopStop = (h, ...r) => { M.rec.snd.push([M.rec.tick, 'LOOP-', 1, 1]); return l1(h, ...r); }; }
    const f0 = feel.sound.fire.bind(feel.sound); M.fired = 0; M.startedN = 0; feel.sound.fire = (...a) => { const st = f0(...a); M.fired++; if (st) M.startedN++; return st; };
    M.feel = feel; M.names = PRESET_LIST.map((p) => p.name);
  };
  M.hookFx = () => { const fx = v.scene.fx; if (!fx || fx.__mv) return; fx.__mv = true; const pa = fx.playAt.bind(fx); fx.playAt = (id, ...r) => { M.rec.play.push([M.rec.tick, M.names ? M.names[id] : id]); return pa(id, ...r); }; };
  const pc = document.createElement('canvas'), px = pc.getContext('2d', { willReadFrequently: true });
  M.grab = () => { const GC = v.scene.glr.canvas; pc.width = GC.width; pc.height = GC.height; px.drawImage(GC, 0, 0); return px.getImageData(0, 0, GC.width, GC.height); };
  /** the frame with and without the ring pass; floor rays from (cx, cy, cz): where is the ring's light? spec = [cx, cz, r, cy, a0, a1] */
  M.probe = (spec) => {
    const sc = v.scene, R = sc.fx.rings, Q = {}, [cx, cz, rr, cy, a0, a1] = spec, GC = sc.glr.canvas;
    g.alpha = 1; g.render(); const A = M.grab(); const pr = R.pr; R.pr = null; g.render(); const B = M.grab(); R.pr = pr; g.render();
    const w = A.width, h = A.height, dA = A.data, dB = B.data;
    const dif = (X, Y) => { const xi = Math.round(X), yi = Math.round(Y); if (xi < 0 || yi < 0 || xi >= w || yi >= h) return -1; const o = (yi * w + xi) * 4; return (dA[o] - dB[o]) * 0.3 + (dA[o + 1] - dB[o + 1]) * 0.59 + (dA[o + 2] - dB[o + 2]) * 0.11; };
    const A0 = a0 ?? 0, A1 = a1 ?? Math.PI * 2, NA = 24, rays = [], rMax = rr + 90;
    for (let j = 0; j < NA; j++) {
      const a = A0 + ((A1 - A0) * (j + 0.5)) / NA; let pk = -1, pv = 0; const prof = [];
      for (let d = 30; d <= rMax; d += 1) { sc.project(cx + Math.cos(a) * d, cy, cz + Math.sin(a) * d, Q); const val = dif((Q.x / g.viewW) * w, (Q.y / g.viewH) * h); prof.push(val); if (val > pv) { pv = val; pk = d; } }
      let edge = -1; for (let i = prof.length - 1; i >= 0; i--) if (prof[i] >= Math.max(6, pv * 0.4)) { edge = 30 + i; break; }
      rays.push({ a: +a.toFixed(2), peak: pk, v: +pv.toFixed(1), edge });
    }
    // what the pass changes far from any ring: mean |difference| of pixels whose floor distance is unknown is not measured - instead the whole frame's mean and the share of pixels that changed by more than 12
    let sum = 0, n = 0, big = 0; for (let o = 0; o < dA.length; o += 16) { const d = Math.abs(dA[o] - dB[o]) + Math.abs(dA[o + 1] - dB[o + 1]) + Math.abs(dA[o + 2] - dB[o + 2]); sum += d; n++; if (d > 36) big++; }
    const good = rays.filter((q) => q.v >= 8), med = (k) => { const s = good.map((q) => q[k]).sort((x, y) => x - y); return s.length ? s[s.length >> 1] : -1; };
    sc.project(cx, cy, cz, Q); const c0x = Q.x, c0y = Q.y; sc.project(cx + rr, cy, cz, Q); const pxPerWorld = Math.hypot(Q.x - c0x, Q.y - c0y) / rr * (w / g.viewW);
    return { rule: rr, rays: good.length, peakMed: med('peak'), edgeMed: med('edge'), peakMin: good.length ? Math.min(...good.map((q) => q.peak)) : -1, peakMax: good.length ? Math.max(...good.map((q) => q.peak)) : -1, frameMeanDiff: +(sum / n / 3).toFixed(2), frameChanged: +(big / n).toFixed(4), ringsLive: R.live, pxPerWorldX: +pxPerWorld.toFixed(3), samples: GC.width + 'x' + GC.height };
  };
  /** MAGICFIX: how much light does the ring pass put ON A PLACE in this frame? spec = [cx, cz, r, cy] · at every distance of `dists` (world px from the centre) eight places
   *  round the centre, each at the floor and 60 px above it (a body standing there): the frame with the ring pass minus the frame without it, luma 0..255. -> per distance
   *  the median over the places that are on the screen */
  M.lightAt = (spec, dists) => {
    const sc = v.scene, R = sc.fx.rings, Q = {}, [cx, cz, , cy] = spec;
    g.alpha = 1; g.render(); const A = M.grab(); const pr = R.pr; R.pr = null; g.render(); const B = M.grab(); R.pr = pr; g.render();
    const w = A.width, h = A.height, dA = A.data, dB = B.data, out = {};
    const dif = (X, Y) => { const xi = Math.round(X), yi = Math.round(Y); if (xi < 0 || yi < 0 || xi >= w || yi >= h) return null; const o = (yi * w + xi) * 4; return (dA[o] - dB[o]) * 0.3 + (dA[o + 1] - dB[o + 1]) * 0.59 + (dA[o + 2] - dB[o + 2]) * 0.11; };
    for (const d of dists) { const vals = []; for (let j = 0; j < 8; j++) { const a = (j + 0.5) * Math.PI / 4; for (const up of [0, 60]) { sc.project(cx + Math.cos(a) * d, cy + up, cz + Math.sin(a) * d, Q); const q = dif((Q.x / g.viewW) * w, (Q.y / g.viewH) * h); if (q !== null) vals.push(q); } } vals.sort((x, y) => x - y); out[d] = vals.length ? +vals[vals.length >> 1].toFixed(1) : null; }
    out.rings = R.live; return out;
  };
  /** PACED: the ticks run at 60 a second of REAL time without drawing, so that the audio engine hears the game as a player would; the sum that enters the
   *  master chain (after the master gain, before the compressor and the limiter) is watched: its peak per quarter second, and the engine's voices */
  M.paced = async (P) => {
    if (!M.feel.sound.eng) { try { M.feel.sound.host.unlock(); } catch { /* no audio */ } await new Promise((r) => setTimeout(r, 400)); }
    const eng = M.feel.sound.eng; if (!eng) return { ctx: 'no engine', rows: [], snd: [], late: 0, music: null, starts: 0, miss: 0 }; const ctx = eng.ctx; if (!M._an) { M._an = ctx.createAnalyser(); M._an.fftSize = 2048; eng.master.connect(M._an); M._buf = new Float32Array(2048); }
    try { if (ctx.state !== 'running') await ctx.resume(); } catch { /* stays suspended */ }
    const an = M._an, buf = M._buf, steps = P.steps || {}, rows = [], st0 = M.feel.sound.stats(); let win = 0, late = 0; M.rec.snd.length = 0;
    const t0 = performance.now();
    for (let i = 0; i < P.n; i++) {
      M.rec.tick = i; if (steps[i]) { try { (0, eval)(steps[i]); } catch (e) { rows.push({ t: i, err: String(e) }); } }
      if (M._up && i >= M._up.at) { W.up(M._up.id); M._up = null; }
      const h = v.scene.sim?.hero; if (h) h.hp = h.hpMax ?? h.hp;
      g.tick(1 / 60);
      if (performance.now() - t0 > (i + 3) * 1000 / 60) late++;
      while (performance.now() - t0 < (i + 1) * 1000 / 60) await new Promise((r) => setTimeout(r, 1));
      an.getFloatTimeDomainData(buf); for (let k = 0; k < buf.length; k++) { const a = buf[k] < 0 ? -buf[k] : buf[k]; if (a > win) win = a; }
      if (i % 15 === 14) { rows.push({ t: i, pre: win > 0 ? +(20 * Math.log10(win)).toFixed(1) : -99, voices: eng.voices, live: eng.live.length }); win = 0; }
    }
    const st1 = M.feel.sound.stats();
    return { ctx: ctx.state, rate: ctx.sampleRate, late, music: { players: eng.players ? eng.players.length : null, gain: eng.musicG ? +eng.musicG.gain.value.toFixed(2) : null }, starts: st1.starts - st0.starts, miss: st1.miss - st0.miss, rows, snd: M.rec.snd.slice() };
  };
  /** LONG: n ticks, drawn every `every`; the pools are read after every tick. -> the worst and the last values, and the first / last third's means (does anything grow?) */
  M.long = (P) => {
    const steps = P.steps || {}, f0 = v.scene.fx, K = ['particles', 'quads', 'meshes', 'lights', 'rings'], worst = { overdraw: 0, seqs: 0, draws: 0 }, sum = [{}, {}, {}], cnt = [0, 0, 0]; for (const k of K) worst[k] = 0;
    const st0 = M.feel.sound.stats(), spawn0 = f0.particles.spawned, drop0 = f0.particles.dropped; let ringPasses0 = f0.rings.passes, drawn = 0;
    for (let i = 0; i < P.n; i++) {
      M.rec.tick = i; for (const key of Object.keys(steps)) { if (key.startsWith('%')) { const [m, r] = key.slice(1).split(':').map(Number); if (i % m === r) (0, eval)(steps[key]); } else if (+key === i) (0, eval)(steps[key]); }
      if (M._up && i >= M._up.at) { W.up(M._up.id); M._up = null; }
      const h = v.scene.sim?.hero; if (h) h.hp = h.hpMax ?? h.hp;
      g.tick(1 / 60);
      const f = v.scene.fx, m = f.measure(), third = Math.min(2, Math.floor((i * 3) / P.n)); cnt[third]++;
      for (const k of K) { if (m[k] > worst[k]) worst[k] = m[k]; sum[third][k] = (sum[third][k] || 0) + m[k]; }
      if (m.overdraw > worst.overdraw) worst.overdraw = +m.overdraw.toFixed(2); if (f.seqs.live > worst.seqs) worst.seqs = f.seqs.live; sum[third].overdraw = (sum[third].overdraw || 0) + m.overdraw; sum[third].seqs = (sum[third].seqs || 0) + f.seqs.live;
      if (i % P.every === 0) { g.alpha = 1; g.render(); drawn++; const st = v.scene.glr.stats; if (st && st.draws > worst.draws) worst.draws = st.draws; }
    }
    const f = v.scene.fx, last = f.measure(), st1 = M.feel.sound.stats(), eng = M.feel.sound.eng;
    const mean = sum.map((o, j) => Object.fromEntries(Object.entries(o).map(([k, x]) => [k, +(x / cnt[j]).toFixed(2)])));
    return { ticks: P.n, drawn, worst, meanFirstThird: mean[0], meanLastThird: mean[2], last: { ...last, overdraw: +last.overdraw.toFixed(2), seqs: f.seqs.live }, spawned: f.particles.spawned - spawn0, dropped: f.particles.dropped - drop0, ringPasses: f.rings.passes - ringPasses0, particleCap: f.T.particles, ringBytes: f.rings.bytes, soundStarts: st1.starts - st0.starts, soundMiss: st1.miss - st0.miss, voices: eng ? eng.voices : null, live: eng ? eng.live.length : null, echoes: v.scene.mg.stats.echoes, found: v.scene.mg.stats.found, heap: performance.memory ? performance.memory.usedJSHeapSize : null };
  };
  /** one moment. P = { n, shots: [ticks], probes: { tick: 'code -> spec' }, rule: 'code -> spec' | null, steps: { tick: code }, turn } */
  M.run = (P) => {
    const sc0 = v.scene, hc = g.canvas, COLS = P.cols || 4, CW = 480, CH = Math.round((CW * g.viewH) / g.viewW);
    const want = P.shots, cv = document.createElement('canvas'); cv.width = CW * COLS; cv.height = CH * Math.ceil(want.length / COLS); const cx = cv.getContext('2d'); cx.fillStyle = '#000'; cx.fillRect(0, 0, cv.width, cv.height);
    const rows = [], probes = {}, Q = {}; let cell = 0; const steps = P.steps || {}; M.rec.snd.length = 0; M.rec.ev.length = 0; M.rec.play.length = 0; M.rec.bn.length = 0; M.hookFx();
    for (let i = 0; i < P.n; i++) {
      M.rec.tick = i;
      if (steps[i]) { try { (0, eval)(steps[i]); } catch (e) { rows.push({ tick: i, err: String(e) }); } }
      if (M._up && i >= M._up.at) { W.up(M._up.id); M._up = null; }
      const sc = v.scene, h = sc.sim?.hero; if (h && W.keepHp) h.hp = h.hpMax ?? h.hp;
      if (sc.hud?.modal === 'dialog' && P.turn && i % 8 === 7) sc.hud.advanceDialog();
      M.hookFx();
      g.tick(1 / 60);
      { let b = ''; try { const H = v.scene.hud, q = H.stats ? H.stats() : H.info ? H.info() : null; b = q && q.banner ? q.banner + ':' + q.bannerTitle + (q.bannerShown ? '' : '(veiled)') : ''; } catch { b = '?'; } const md = v.scene.hud?.modal ?? '', key = b + '|' + md, L = M.rec.bn; if (!L.length || L[L.length - 1][2] !== key) L.push([i, i, key]); else L[L.length - 1][1] = i; }
      const skip = P.sparse && !want.includes(i) && !(P.probes && P.probes[i]); if (skip) continue;
      const f = v.scene.fx, d0 = v.scene.glr.stats ? v.scene.glr.stats.draws : 0;
      g.alpha = 1; g.render();
      let m = null; try { m = f ? f.measure() : null; } catch { m = null; }
      const F = f ? f.feel : null, st = v.scene.glr.stats;
      rows.push({ t: i, p: m ? m.particles : 0, q: m ? m.quads : 0, me: m ? m.meshes : 0, li: m ? m.lights : 0, rg: m ? m.rings : 0, od: m ? +m.overdraw.toFixed(2) : 0, dr: st ? st.draws : 0, fl: F ? +F.screen.flash[3].toFixed(2) : 0, slow: F && F.slowT > 0 ? +F.slowScale.toFixed(2) : 1, stop: F ? +F.stop.toFixed(3) : 0, seq: f ? f.seqs.live : 0, modal: v.scene.hud?.modal ?? '' });
      if (P.probes && P.probes[i]) { try { const sp = (0, eval)(P.probes[i]); probes[i] = sp ? M.probe(sp) : null; } catch (e) { probes[i] = { err: String(e) }; } }
      if (P.lights && P.lights.ticks.includes(i)) { try { const sp = (0, eval)(P.lights.spec); probes['light@' + i] = sp ? M.lightAt(sp, P.lights.dists) : null; if (probes['light@' + i]) probes["light@" + i].heroHp = v.scene.sim.hero.hp; } catch (e) { probes['light@' + i] = { err: String(e) }; } }
      if (!want.includes(i)) continue;
      const GC = v.scene.glr.canvas, X0 = (cell % COLS) * CW, Y0 = Math.floor(cell / COLS) * CH; cell++;
      cx.save(); cx.beginPath(); cx.rect(X0, Y0, CW, CH); cx.clip();
      cx.drawImage(GC, 0, 0, GC.width, GC.height, X0, Y0, CW, CH);
      if (!P.nohud) cx.drawImage(hc, 0, 0, hc.width, hc.height, X0, Y0, CW, CH);
      const mark = P.rule ? (0, eval)(P.rule) : null, k = CW / g.viewW;
      if (mark) { cx.strokeStyle = 'rgba(60,255,110,0.95)'; cx.lineWidth = 1; cx.setLineDash([3, 5]); cx.beginPath(); const [mx, mz, mr, my, a0, a1] = mark; const A0 = a0 ?? 0, A1 = a1 ?? Math.PI * 2;
        for (let j = 0; j <= 64; j++) { const a = A0 + ((A1 - A0) * j) / 64; v.scene.project(mx + Math.cos(a) * mr, my, mz + Math.sin(a) * mr, Q); if (j === 0) cx.moveTo(X0 + Q.x * k, Y0 + Q.y * k); else cx.lineTo(X0 + Q.x * k, Y0 + Q.y * k); }
        if (a0 != null) { v.scene.project(mx, my, mz, Q); cx.lineTo(X0 + Q.x * k, Y0 + Q.y * k); cx.closePath(); } cx.stroke(); cx.setLineDash([]); }
      cx.restore();
      const ms = Math.round(((i - (P.t0 ?? 0)) * 1000) / 60);
      cx.fillStyle = 'rgba(0,0,0,0.65)'; cx.fillRect(X0, Y0, 132, 16); cx.fillStyle = '#fff'; cx.font = '12px monospace'; cx.fillText(`t${i} ${ms >= 0 ? '+' : ''}${ms}ms`, X0 + 3, Y0 + 12);
    }
    return { png: cv.toDataURL('image/png'), rows, probes, snd: M.rec.snd.slice(), play: M.rec.play.slice(), bn: M.rec.bn.slice(), area: v.area, fired: M.fired, started: M.startedN };
  };
}

const TAP = (id, at = 2, len = 4) => ({ [at]: `window.__MV.press('${id}', ${at + len})` });
const seq = (a, b, s = 1) => { const o = []; for (let i = a; i <= b; i += s) o.push(i); return o; };
const ECHO_RULE = `(() => { const T = window.__tune, k = window.__mk; return [k[0], k[1], T.echoR, k[2]]; })()`;
const SETS = {
  // THE ECHO in the graveyard tonight: nothing / one / four ghosts (the fourth beyond the three pings) / in the middle of a fight of six, beside graves and the wall
  echo: { save: 'ev_echo_first', moments: {
    echo_none: { n: 70, t0: 14, shots: [...seq(13, 27, 2), ...seq(30, 44, 2)], probes: { 30: ECHO_RULE, 38: ECHO_RULE }, rule: ECHO_RULE, steps: TAP('bell'),
      pre: `const M = window.__MV, sc = M.sc(), h = sc.sim.hero; M.clear([]); h.bellCd = 0; window.__mk = [h.x, h.z, h.y]; return 'no ghost; hero at ' + [h.x | 0, h.z | 0, h.y | 0]` },
    echo_one: { n: 300, t0: 14, shots: [...seq(13, 35, 2), 40, 60, 120, 200, 215, 222, 228, 240], probes: { 34: ECHO_RULE }, rule: ECHO_RULE, steps: TAP('bell'),
      pre: `const M = window.__MV, sc = M.sc(), h = sc.sim.hero; M.clear([]); for (let i = 0; i < 150; i++) window.__game.tick(1 / 60); const g1 = M.enemy('grave_ghost', h.x + 150, h.z + 40, { hidden: true }); M.face(g1.x, g1.z); h.bellCd = 0; window.__mk = [h.x, h.z, h.y]; window.__g = [g1]; return 'one ghost at ' + Math.round(Math.hypot(g1.x - h.x, g1.z - h.z))` },
    echo_four: { n: 120, t0: 14, shots: [...seq(13, 43, 2)], rule: ECHO_RULE, steps: TAP('bell'),
      pre: `const M = window.__MV, sc = M.sc(), h = sc.sim.hero; M.clear([]); for (let i = 0; i < 260; i++) window.__game.tick(1 / 60); const P = [[90, 30], [-150, 60], [60, 200], [230, -60]]; window.__g = P.map((p, i) => M.enemy('grave_ghost', h.x + p[0], h.z + p[1], { hidden: true, fresh: i > 0 })); M.face(h.x + 1, h.z); h.bellCd = 0; window.__mk = [h.x, h.z, h.y]; return 'four ghosts at ' + window.__g.map((g1) => Math.round(Math.hypot(g1.x - h.x, g1.z - h.z))).join(', ')`,
      after: `(() => { const sc = window.__MV.sc(); return window.__g.map((e) => ({ d: Math.round(Math.hypot(e.x - window.__mk[0], e.z - window.__mk[1])), revealT: +e.revealT.toFixed(2), mk: e._mk ? +e._mk.rim[4].toFixed(2) : null })); })()`,
      watch: `window.__g.map((e) => (e._mk ? e._mk.rim[4].toFixed(1) : '-')).join(' ')` },
    echo_fight: { n: 150, t0: 40, shots: [...seq(36, 66, 2)], rule: ECHO_RULE, protect: true,
      pre: `const M = window.__MV, sc = M.sc(), sim = sc.sim, h = sim.hero; M.clear([]); for (let i = 0; i < 260; i++) window.__game.tick(1 / 60); const K = ['skeleton_soldier', 'skeleton_soldier', 'plague_corpse', 'grave_ghost', 'grave_ghost', 'bat']; window.__g = K.map((k, i) => { const a = i * 1.047, e = M.enemy(k, h.x + Math.cos(a) * (95 + (i % 2) * 60), h.z + Math.sin(a) * (80 + (i % 2) * 50), { fresh: true, awake: true, cd: 0.3 + i * 0.12, hidden: k === 'grave_ghost', hp: 400 }); return e; }); M.face(window.__g[0].x, window.__g[0].z); h.bellCd = 0; return 'six awake around the hero'`,
      steps: { 4: `window.__W.down('attack')`, 6: `window.__W.up('attack')`, 18: `window.__W.down('attack')`, 20: `window.__W.up('attack')`, 34: `{ const h = window.__MV.sc().sim.hero; window.__mk = [h.x, h.z, h.y]; }`, 36: `{ const h = window.__MV.sc().sim.hero; h.bellCd = 0; window.__mk = [h.x, h.z, h.y]; window.__MV.press('bell', 40); }`, 60: `window.__W.down('attack')`, 62: `window.__W.up('attack')` } },
    echo_ten: { paced: true, n: 660, steps: Object.fromEntries(Array.from({ length: 10 }, (_, k) => [10 + k * 60, `{ const h = window.__MV.sc().sim.hero; h.bellCd = 0; h.act = null; window.__MV.press('bell', ${10 + k * 60 + 4}); }`])),
      pre: `const M = window.__MV, sc = M.sc(), h = sc.sim.hero; M.clear([]); for (let i = 0; i < 300; i++) window.__game.tick(1 / 60); const g1 = M.enemy('grave_ghost', h.x + 150, h.z + 40, { hidden: true, fresh: true }), g2 = M.enemy('grave_ghost', h.x - 120, h.z + 90, { hidden: true, fresh: true }); return 'ten echoes in ten seconds (the rest of 2.2 s of the rules lifted by the tool), two ghosts in reach'` },
    echo_cost: { long: true, n: 3600, every: 6, steps: { '%72:10': `{ const h = window.__MV.sc().sim.hero; h.bellCd = 0; window.__MV.press('bell', window.__MV.rec.tick + 4); }`, '%72:40': `window.__W.down('attack')`, '%72:42': `window.__W.up('attack')`, '%72:56': `window.__W.down('attack')`, '%72:58': `window.__W.up('attack')`, '%240:0': `{ for (const e of window.__g) { if (e.dead || e.state === 'dead') continue; e.hp = e.hpMax = 99999; } }` },
      pre: `const M = window.__MV, sc = M.sc(), sim = sc.sim, h = sim.hero; M.clear([]); for (let i = 0; i < 300; i++) window.__game.tick(1 / 60); const K = ['skeleton_soldier', 'skeleton_soldier', 'plague_corpse', 'grave_ghost', 'grave_ghost', 'bat']; window.__g = K.map((k, i) => { const a = i * 1.047; return M.enemy(k, h.x + Math.cos(a) * (95 + (i % 2) * 60), h.z + Math.sin(a) * (80 + (i % 2) * 50), { fresh: true, awake: true, cd: 0.3 + i * 0.12, hidden: k === 'grave_ghost' }); }); M.face(window.__g[0].x, window.__g[0].z); return 'a fight of six for a minute, an echo every 1.2 s and two attacks between'` },
    echo_ctl: { long: true, n: 3600, every: 6, steps: { '%72:40': `window.__W.down('attack')`, '%72:42': `window.__W.up('attack')`, '%72:56': `window.__W.down('attack')`, '%72:58': `window.__W.up('attack')`, '%240:0': `{ for (const e of window.__g) { if (e.dead || e.state === 'dead') continue; e.hp = e.hpMax = 99999; } }` },
      pre: `const M = window.__MV, sc = M.sc(), sim = sc.sim, h = sim.hero; M.clear([]); for (let i = 0; i < 300; i++) window.__game.tick(1 / 60); const K = ['skeleton_soldier', 'skeleton_soldier', 'plague_corpse', 'grave_ghost', 'grave_ghost', 'bat']; window.__g = K.map((k, i) => { const a = i * 1.047; return M.enemy(k, h.x + Math.cos(a) * (95 + (i % 2) * 60), h.z + Math.sin(a) * (80 + (i % 2) * 50), { fresh: true, awake: true, cd: 0.3 + i * 0.12, hidden: k === 'grave_ghost' }); }); M.face(window.__g[0].x, window.__g[0].z); return 'CONTROL: the same fight of six for a minute with no echo'` },
    aa: { custom: `const M = window.__MV, sc = M.sc(), g = window.__game, R = sc.fx.rings, { RG } = await import('/src/v2/fx/worldrings.js'); const h = sc.sim.hero; M.clear([]); for (let i = 0; i < 200; i++) g.tick(1 / 60);
      const hd = R.play(RG({ r1: 5, dur: 100, hold: 1, str: 0 }), h.x, h.y + 60, h.z, 1, 0); g.tick(1 / 60);
      g.alpha = 1; g.render(); const A = M.grab(); const live = R.live, pr = R.pr; R.pr = null; g.render(); const B = M.grab(); R.pr = pr; R.stop(hd, 0.01); g.tick(1 / 60); g.tick(1 / 60);
      let n = 0, sum = 0, c12 = 0, c36 = 0, mx = 0; const a = A.data, b = B.data; for (let o = 0; o < a.length; o += 4) { const d = Math.max(Math.abs(a[o] - b[o]), Math.abs(a[o + 1] - b[o + 1]), Math.abs(a[o + 2] - b[o + 2])); n++; sum += d; if (d > 12) c12++; if (d > 36) c36++; if (d > mx) mx = d; }
      const Q = {}; sc.project(h.x, h.y + 60, h.z, Q); const W2 = 260, H2 = 190, x0 = Math.max(0, Math.min(A.width - W2, Math.round((Q.x / g.viewW) * A.width - W2 / 2))), y0 = Math.max(0, Math.min(A.height - H2, Math.round((Q.y / g.viewH) * A.height - H2 / 2)));
      const cv = document.createElement('canvas'); cv.width = W2 * 6 + 12; cv.height = H2 * 3; const cx = cv.getContext('2d'); cx.imageSmoothingEnabled = false; const t = document.createElement('canvas'); t.width = A.width; t.height = A.height; const tx = t.getContext('2d');
      tx.putImageData(B, 0, 0); cx.drawImage(t, x0, y0, W2, H2, 0, 0, W2 * 3, H2 * 3); tx.putImageData(A, 0, 0); cx.drawImage(t, x0, y0, W2, H2, W2 * 3 + 12, 0, W2 * 3, H2 * 3);
      cx.fillStyle = '#fff'; cx.font = '14px monospace'; cx.fillText('no ring alive (the game as it is between echoes)', 8, 16); cx.fillText('a ring alive (the frame through the ring copy)', W2 * 3 + 20, 16);
      return { ringsLive: live, samplesDefault: sc.glr.gl.getParameter(sc.glr.gl.SAMPLES), meanMaxChannelDiff: +(sum / n).toFixed(3), shareOver12: +(c12 / n).toFixed(4), shareOver36: +(c36 / n).toFixed(4), maxDiff: mx, png: cv.toDataURL('image/png') };` },
  } },
  ending: { save: 'ev_keepers', moments: {
    ending: { n: 700, t0: 0, shots: [...seq(0, 280, 40), 520, 560, 600, 606, 610, 612, 616, 660], sparse: true, turn: true,
      pre: `const M = window.__MV, sc = M.sc(), d = sc.area.interact.find((q) => q.id === 'big_bell'); if (!d) throw new Error('no big bell in ' + sc.area.id); M.putY(d.x - 70, d.z - 6, d.y ?? 0); for (let i = 0; i < 20; i++) window.__game.tick(1 / 60); sc.emit('interact', { id: d.id, kind: d.kind, event: d.event ?? null, data: d.data ?? null, locked: d.locked ?? null, spot: d, ring: true }); const SH = (await import('/src/v2/game/storyhost.js')).SHOTS; let ok = false; for (let i = 0; i < 9000 && !ok; i++) { const s = M.sc(); if (s.host?.shot === SH.ring_widen) { ok = true; break; } if (s.hud?.modal === 'dialog' && i % 6 === 5) s.hud.advanceDialog(); window.__game.tick(1 / 60); if (i % 400 === 399) await new Promise((r) => setTimeout(r, 30)); } if (!ok) throw new Error('camera ring_widen not reached'); return 'at ring_widen in ' + window.__v2.area` },
  } },
  queen: { save: 'ev_boss_intro', moments: {
    queen_sweep: { n: 110, t0: 58, shots: [...seq(40, 56, 8), ...seq(58, 82, 2)], protect: true, pre: `return await window.__MV.queenAtk('Q_SWEEP', 150)`, steps: { 4: `window.__MV.startAtk()` },
      probes: { 70: `(() => { const e = window.__MV.queen(), A = window.__atk, a = Math.atan2(e.dirZ, e.dirX), d = (A.arc.deg ?? A.arc.a ?? 210) * Math.PI / 360; return [e.x, e.z, A.arc.r, e.gy, a - d, a + d]; })()` },
      rule: `(() => { const e = window.__MV.queen(); if (!e) return null; const A = window.__atk, a = Math.atan2(e.dirZ, e.dirX), d = (A.arc.deg ?? A.arc.a ?? 210) * Math.PI / 360; return [e.x, e.z, A.arc.r, e.gy, a - d, a + d]; })()` },
    queen_scream: { n: 130, t0: 73, shots: [...seq(40, 70, 10), ...seq(72, 94, 2)], protect: true, pre: `return await window.__MV.queenAtk('Q_SCREAM', 170)`, steps: { 4: `window.__MV.startAtk()` },
      probes: { 90: `(() => { const e = window.__MV.queen(), A = window.__atk; return [e.x, e.z, A.radius.r, e.gy]; })()` },
      lights: { ticks: [69, 70, 71, 72, 73, 74, 76, 80, 84, 88], dists: [60, 120, 170, 230], spec: `(() => { const e = window.__MV.queen(); return [e.x, e.z, 235, e.gy]; })()` },   // MAGICFIX: the voice's light where a hero would stand, on the ticks round the strike
      rule: `(() => { const e = window.__MV.queen(); if (!e) return null; const A = window.__atk; return [e.x + e.dirX * (A.radius.fwd ?? 0), e.z + e.dirZ * (A.radius.fwd ?? 0), A.radius.r, e.gy]; })()` },
    queen_wail: { n: 150, t0: 49, shots: [...seq(30, 46, 8), ...seq(48, 100, 4)], protect: true, pre: `return await window.__MV.queenAtk('Q_WAIL', 330)`, steps: { 4: `window.__MV.startAtk()` } },
    queen_flee: { n: 200, t0: 6, shots: seq(6, 190, 12), pre: `return await window.__MV.queenAtk('Q_SWEEP', 200)`, steps: { 4: `{ const e = window.__MV.queen(); e.cd = 9; e.hp = Math.floor(e.def.hp * e.def.phaseAt) - 1; }` } },
  } },
  knell: { save: 'ev_boss_kneel', moments: {
    knell_queen: { n: 420, t0: 68, shots: [...seq(64, 100, 4), ...seq(110, 290, 12), 320, 380], turn: false,
      pre: `const M = window.__MV, sc = M.sc(), sim = sc.sim, h = sim.hero, e = M.queen(); if (!e) throw new Error('no queen'); if (!e.active) sim.wake(e); e.fled = false; e.fleeHold = false; e.alpha = 1; e.hp = 1; for (let i = 0; i < 30; i++) window.__game.tick(1 / 60); M.settle(600); const p = M.near(e.x, e.z, h.y, 130); if (p) M.putY(p[0], p[1], h.y); M.face(e.x, e.z); h.bellCd = 0; for (let i = 0; i < 20; i++) window.__game.tick(1 / 60); window.__q = e; return 'kneel ' + e.kneel + ' dist ' + Math.round(Math.hypot(e.x - h.x, e.z - h.z)) + ' area ' + sc.area.id`,
      steps: { 2: `window.__MV.press('bell', 75)` } },
  } },
  knellsound: { save: 'ev_boss_kneel', moments: {
    knell_sound: { paced: true, n: 400, steps: { 2: `window.__MV.press('bell', 75)` },
      pre: `const M = window.__MV, sc = M.sc(), sim = sc.sim, h = sim.hero, e = M.queen(); if (!e) throw new Error('no queen'); if (!e.active) sim.wake(e); e.fled = false; e.fleeHold = false; e.alpha = 1; e.hp = 1; for (let i = 0; i < 30; i++) window.__game.tick(1 / 60); M.settle(600); const p = M.near(e.x, e.z, h.y, 130); if (p) M.putY(p[0], p[1], h.y); M.face(e.x, e.z); h.bellCd = 0; for (let i = 0; i < 20; i++) window.__game.tick(1 / 60); return 'the knell with the music of the hall, real time; music id ' + (sc.host ? sc.host.musicId : null)` },
  } },
  lantern: { save: 'ev_oss_sera', moments: {
    lantern: { n: 360, t0: 21, shots: [...seq(18, 48, 2), 60, 120, 200, 280, 300, 310, 320, 330], probes: { 60: `(() => { const L = window.__L; return L ? [L.x, L.z, L.r, L.y] : null; })()`, 200: `(() => { const L = window.__L; return L ? [L.x, L.z, L.r, L.y] : null; })()` },
      pre: `const M = window.__MV, sc = M.sc(), sim = sc.sim, h = sim.hero; M.clear([]); if (!sim.caller) sim.setCaller('sera'); h.reso = h.resoMax; h.callCd = 0; const g1 = M.enemy('grave_ghost', h.x + 150, h.z + 30, { hidden: true, awake: true, cd: 9 }), g2 = M.enemy('grave_ghost', h.x + 40, h.z + 170, { hidden: true, fresh: true, awake: true, cd: 9 }); M.face(g1.x, g1.z); window.__g = [g1, g2]; return 'caller ' + sim.caller + ' area ' + sc.area.id`,
      steps: { ...TAP('skill'), 40: `{ const Ls = window.__MV.sc().sim.lights; window.__L = Ls.length ? Ls[Ls.length - 1] : null; }` }, rule: `(() => { const Ls = window.__MV.sc().sim.lights, L = Ls.length ? Ls[Ls.length - 1] : window.__L; return L ? [L.x, L.z, L.r, L.y] : null; })()` },
    echo_past: { n: 90, t0: 14, shots: [...seq(13, 43, 2)], rule: ECHO_RULE, steps: TAP('bell'), probes: { 34: ECHO_RULE },
      pre: `const M = window.__MV, sc = M.sc(), h = sc.sim.hero; M.clear([]); for (let i = 0; i < 400; i++) window.__game.tick(1 / 60); const g1 = M.enemy('grave_ghost', h.x - 140, h.z + 60, { hidden: true, fresh: true }); M.face(g1.x, g1.z); h.bellCd = 0; window.__mk = [h.x, h.z, h.y]; return 'era ' + sc.area.era + ' pitch ' + sc.bridge.bellPitch` },
  } },
  arena: { save: 'ev_oss_arena', moments: {
    mage: { n: 170, t0: 50, shots: seq(20, 164, 6), protect: true,
      pre: `const M = window.__MV, sc = M.sc(), sim = sc.sim, h = sim.hero; M.clear([]); const p = M.near(h.x, h.z, h.y, 300) || [h.x + 300, h.z]; const e = M.enemy('skeleton_mage', p[0], p[1], { awake: true, cd: 0.05 }); window.__W.keepHp = true; M.face(e.x, e.z); return 'mage at ' + Math.round(Math.hypot(e.x - h.x, e.z - h.z)) + ' area ' + sc.area.id` },
    knell_small: { n: 110, t0: 4, shots: [...seq(4, 34, 2)],
      pre: `const M = window.__MV, sc = M.sc(), sim = sc.sim, h = sim.hero; M.clear([]); for (let i = 0; i < 200; i++) window.__game.tick(1 / 60); const p = M.near(h.x, h.z, h.y, 150) || [h.x + 150, h.z]; const e = M.enemy('skeleton_soldier', p[0], p[1], { fresh: true, hp: 50 }); M.face(e.x, e.z); window.__ke = e; return 'a lesser enemy made to kneel by the tool (no such enemy kneels in the chapter)'`,
      steps: { 4: `{ const sim = window.__MV.sc().sim, e = window.__ke; e.kneel = 3; sim.knell(e); }` } },
  } },
  posts: { save: 'ev_knells_done', moments: {
    posts: { n: 40, t0: 0, shots: [10, 30], cols: 2,
      pre: `const M = window.__MV, sc = M.sc(), h = sc.sim.hero, K = sc.area.def.knells; if (!K) throw new Error('no knell posts in ' + sc.area.id); M.clear([]); const p = M.near(600, 3560, h.y, 0) || M.near(600, 3500, h.y, 60) || [600, 3500]; M.putY(p[0], p[1], h.y); M.face(600, 3872); for (let i = 0; i < 30; i++) window.__game.tick(1 / 60); return 'hung ' + K.map((q) => q.hung ? 1 : 0).join('') + ' in ' + sc.area.id + ', lights ' + Array.from(sc.mg.posts).map((q) => q >= 0 ? 1 : 0).join('') + ' posts ' + JSON.stringify(K.map((q) => [q.x, q.z, q.h ?? null]))` },
  } },
};

fs.mkdirSync(OUT, { recursive: true });
const S = SETS[SET]; if (!S) { console.log('unknown set ' + SET); process.exit(2); }
const port = 9600 + Math.floor(Math.random() * 300), srv = await start(port);
const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1194/chrome-linux/chrome', args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const errs = [], jf = `${OUT}/${DEV}_${TIER || 'def'}_${SET}.json`, all = {};
let ctx = null;
try {
  ctx = await browser.newContext({ ...contextOptions(DEV) }); const page = await ctx.newPage();
  page.on('pageerror', (e) => errs.push(`[page] ${String(e).slice(0, 300)}`));
  page.on('console', (m) => { if (m.type() === 'error') errs.push('[console] ' + m.text().slice(0, 200)); });
  await page.addInitScript((s) => { try { if (window.top !== window) return; if (sessionStorage.getItem('__mv_seeded')) return; sessionStorage.setItem('__mv_seeded', '1'); localStorage.setItem('bn.v2.save', s); } catch { /* storage */ } }, saveOf(S.save));
  await page.goto(`http://localhost:${port}/index.html?scene=v2g&v2auto=0&v2res=${RES}${TIER ? '&v2tier=' + TIER : ''}`);
  await page.waitForFunction(() => window.__v2?.id === 'g' && (window.__v2.ready || window.__v2.error), null, { timeout: 240000 });
  await page.waitForFunction(() => window.__v2?.stats?.hud === 'ui', null, { timeout: 30000 }).catch(() => {});
  try { const cdp = await ctx.newCDPSession(page), T = new Touch(cdp, page); await ensureTouchMode(T, page); await page.waitForTimeout(300); } catch (e) { log('touch mode: ' + String(e).slice(0, 100)); }
  await page.evaluate(installW); await page.evaluate(install);
  await page.evaluate(async () => {
    const M = window.__MV; await M.hook(); window.__tune = (await import('/src/v2/play/index.js')).TUNE;
    M.queenAtk = async (name, dist) => { const sc = M.sc(), sim = sc.sim, h = sim.hero, e = M.queen(); if (!e) throw new Error('no queen in ' + window.__v2.area); const { ATTACKS } = await import('/src/v2/play/enemies.js'); window.__atk = ATTACKS[name];
      if (!e.active) sim.wake(e); e.cd = 99; M.settle(600); const p = M.near(e.x, e.z, h.y, dist); if (p) M.putY(p[0], p[1], h.y); M.face(e.x, e.z); for (let i = 0; i < 24; i++) { e.cd = 99; window.__game.tick(1 / 60); } return name + ' from ' + Math.round(Math.hypot(e.x - h.x, e.z - h.z)) + ' px, queen hp ' + Math.round(e.hp) + ', arc ' + JSON.stringify(window.__atk.arc ?? null) + ' radius ' + JSON.stringify(window.__atk.radius ?? null) + ' strike ' + window.__atk.strike; };
    M.startAtk = () => { const sim = M.sc().sim, e = M.queen(), h = sim.hero, dx = h.x - e.x, dz = h.z - e.z, l = Math.hypot(dx, dz) || 1; e.dirX = dx / l; e.dirZ = dz / l; e.cd = 0; e.lastAtk = window.__atk.id; sim.startAttack(e, window.__atk); };
  });
  log(`loaded ${S.save} on ${DEV} tier ${TIER || 'default'}: ` + JSON.stringify(await page.evaluate(() => { const sc = window.__v2.scene, gl = sc.glr.gl; return { area: window.__v2.area, tier: sc.fx?.tier, post: sc.fx?.post?.active ?? null, aa: gl.getContextAttributes().antialias, samples: gl.getParameter(gl.SAMPLES), canvas: [sc.glr.canvas.width, sc.glr.canvas.height], view: [window.__game.viewW, window.__game.viewH] }; })));
  await page.evaluate(() => window.__MV.settle(1500));
  for (const [id, Mo] of Object.entries(S.moments)) {
    if (ONLY && !ONLY.includes(id)) continue;
    let note = '';
    try { note = Mo.pre ? await page.evaluate(`(async () => { ${Mo.pre} })()`) : ''; } catch (e) { log(`${id}: setup failed - ${String(e.message).slice(0, 300)}`); all[id] = { skip: String(e.message).slice(0, 300) }; continue; }
    if (Mo.custom) {
      let r = null; try { r = await page.evaluate(`(async () => { ${Mo.custom} })()`); } catch (e) { log(`${id}: failed - ${String(e.message).slice(0, 300)}`); continue; }
      if (r.png) { fs.writeFileSync(`${OUT}/${DEV}_${TIER || 'def'}_${id}.png`, Buffer.from(r.png.split(',')[1], 'base64')); delete r.png; }
      all[id] = r; fs.writeFileSync(jf, JSON.stringify(all)); log(`${id.padEnd(12)} ${JSON.stringify(r)}`); continue;
    }
    if (Mo.paced || Mo.long) {
      const r = await page.evaluate(Mo.paced ? (P) => window.__MV.paced(P) : (P) => window.__MV.long(P), { n: Mo.n, steps: Mo.steps ?? {}, every: Mo.every ?? 6 });
      all[id] = { note, ...r }; fs.writeFileSync(jf, JSON.stringify(all));
      if (Mo.paced) { const sn = {}; for (const q of r.snd) sn[q[1]] = (sn[q[1]] || 0) + 1; log(`${id.padEnd(12)} ${note}\n      audio ${r.ctx} ${r.rate} Hz, late ticks ${r.late}, music ${JSON.stringify(r.music)}, engine starts ${r.starts} miss ${r.miss}\n      sounds ${JSON.stringify(sn)}\n      peak before the master chain per quarter second (dBFS) and voices: ${r.rows.map((q) => `t${q.t}:${q.pre}/${q.voices}/${q.live}`).join(' ')}`); }
      else log(`${id.padEnd(12)} ${note}\n      ${JSON.stringify(r)}`);
      continue;
    }
    const r = await page.evaluate((P) => window.__MV.run(P), { n: Mo.n, shots: Mo.shots, t0: Mo.t0, steps: Mo.steps ?? {}, rule: Mo.rule ?? null, probes: Mo.probes ?? null, lights: Mo.lights ?? null, turn: !!Mo.turn, cols: Mo.cols ?? 4, sparse: !!Mo.sparse });
    fs.writeFileSync(`${OUT}/${DEV}_${TIER || 'def'}_${id}.png`, Buffer.from(r.png.split(',')[1], 'base64')); delete r.png;
    if (Mo.after) { try { r.after = await page.evaluate(Mo.after); } catch (e) { r.after = String(e); } }
    const w = (k) => Math.max(...r.rows.map((q) => q[k] ?? 0)), sn = {}; for (const s of r.snd) sn[s[1]] = (sn[s[1]] || 0) + 1;
    const pl = {}; for (const s of r.play) pl[s[1]] = (pl[s[1]] || 0) + 1;
    all[id] = { note, ...r };
    log(`${id.padEnd(12)} ${note}\n      worst: particles ${w('p')} quads ${w('q')} meshes ${w('me')} lights ${w('li')} rings ${w('rg')} overdraw ${w('od')} draws ${Math.min(...r.rows.map((q) => q.dr))}..${w('dr')} flash ${w('fl')} slowmo-min ${Math.min(...r.rows.map((q) => q.slow))}\n      sounds ${JSON.stringify(sn)}\n      presets ${JSON.stringify(pl)}\n      banner|modal by tick ${r.bn.map((q) => `[${q[0]}..${q[1]}] ${q[2]}`).join('  ')}\n      probes ${JSON.stringify(r.probes)}${r.after ? '\n      after ' + JSON.stringify(r.after) : ''}`);
    fs.writeFileSync(jf, JSON.stringify(all));
  }
} catch (e) { errs.push('[tool] ' + (e?.stack ?? e)); }
if (ctx) await ctx.close();
await browser.close(); srv.close?.();
for (const e of errs) console.log('ERR ' + e);
console.log(errs.length ? `FAILED: ${errs.length} errors` : 'ALL OK');
process.exit(errs.length ? 1 : 0);
