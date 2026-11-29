// MAGICFIX-VERIFY lane — its own probes of what the MAGICFIX lane changed (not that lane's tools, not its measuring code).
//   node tools/v2/magic_fixverify.mjs [--jobs echo,queen,lantern,posts,knell,e_fh,e_fl,e_pm,e_ph,e_pl] [--res 0.5] [--out /tmp/claude-0/v2/magicfixverify] [--saves <dir of bot saves>] [--ringaa 0|1]
// One browser, one page after the other (a bot save of APK 14's chain per job). The game is advanced by rule ticks; frames are read straight from the screen's
// frame buffer (gl.readPixels), never through a 2D canvas.
//   edges    ONE tick drawn with a ring of zero strength alive (the frame goes through the ring copy) and drawn again with the pass kept out (the pool's count set
//            to 0 for that draw): share of pixels whose largest channel differs by more than 12 and by more than 36 of 255. Controls: each of the two drawn
//            twice (must be 0 pixels). Crops x4: at the hero, and where most strong changes lie on a bright ground.
//   reach    floor rays from the rule's centre: where is the ring's light (frame with the pass minus frame without)? -> peak and outer edge in world px, held
//            against the rules' own number (TUNE.echoR, the lantern's light, the attack's arc / radius)
//   scream / sweep   a frame table of the queen's attack for a hero who really stands at the distance: phase, the tick he is hurt, rings alive, the light of the
//            ring pass on the floor round his feet and on his body
//   ghosts   five hidden ghosts in the echo's reach: the tick each gets its beat (preset bell.found at its place) against the rule 0.35 x (1 - sqrt(1 - d / r)) s
//   posts    stills of the hung bell posts from the hall, plain and with the posts' lights and the hall's own lamps marked
//   knell    how long the frame goes through the ring pass during a knell
// Exit 1 on a page error.
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import { start } from '../serve.mjs';
import { contextOptions } from '../qa/lib/viewports.mjs';
import { Touch, ensureTouchMode } from '../qa/lib/touch.mjs';
import { install as installW } from './whip_lib.mjs';

const args = Object.fromEntries(process.argv.slice(2).reduce((a, v, i, arr) => { if (v.startsWith('--')) a.push([v.slice(2), arr[i + 1] && !arr[i + 1].startsWith('--') ? arr[i + 1] : true]); return a; }, []));
const OUT = String(args.out || '/tmp/claude-0/v2/magicfixverify'), RES = String(args.res || '0.5'), SAVES = String(args.saves || '/tmp/claude-0/v2/pre15/chapter/saves'), FIX = new URL('./fixtures/saves_apk15/', import.meta.url).pathname;
const RINGAA = args.ringaa === undefined ? '' : `&v2ringaa=${args.ringaa}`;   // FX3: the owner's switch of the multisampled ring copy (src/v2/game/perf.js), to probe both paths
const JOBS = {
  echo: { save: 'ev_echo_first', dev: 'fold_open', tier: 'mid', run: ['edges', 'echo', 'ghosts'] },
  queen: { save: 'ev_boss_intro', dev: 'fold_open', tier: 'mid', run: ['edges', 'scream', 'sweep'] },
  lantern: { save: 'ev_oss_sera', dev: 'fold_open', tier: 'mid', run: ['lantern'] },
  posts: { save: 'ev_knells_done', dev: 'fold_open', tier: 'mid', run: ['posts'] },
  posts_now: { save: 'ev_boss_intro', dev: 'fold_open', tier: 'mid', run: ['posts'] },   // FX3: the same four posts tonight (the hall's own lamps burn cold there), and on the small phone
  posts_p: { save: 'ev_knells_done', dev: 'phone2', tier: 'mid', run: ['posts'] },
  posts_now_p: { save: 'ev_boss_intro', dev: 'phone2', tier: 'mid', run: ['posts'] },
  knell: { save: 'ev_boss_kneel', dev: 'fold_open', tier: 'mid', run: ['knell'] },
  e_fh: { save: 'ev_boss_intro', dev: 'fold_open', tier: 'high', run: ['edges'] },
  e_fl: { save: 'ev_boss_intro', dev: 'fold_open', tier: 'low', run: ['edges'] },
  e_pm: { save: 'ev_boss_intro', dev: 'phone2', tier: 'mid', run: ['edges'] },
  e_ph: { save: 'ev_boss_intro', dev: 'phone2', tier: 'high', run: ['edges'] },
  e_pl: { save: 'ev_boss_intro', dev: 'phone2', tier: 'low', run: ['edges'] },
};
const WANT = String(args.jobs || Object.keys(JOBS).filter((k) => !/^posts_/.test(k)).join(',')).split(',');
const T0 = Date.now(), log = (m) => console.log(`[${((Date.now() - T0) / 1000).toFixed(0)}s] ${m}`);
const saveOf = (id) => { for (const d of [SAVES, FIX]) { if (!fs.existsSync(d)) continue; const f = fs.readdirSync(d).filter((x) => x.replace(/^\d+_/, '').replace(/\.json$/, '') === id).pop(); if (f) { const o = JSON.parse(fs.readFileSync(`${d}/${f}`, 'utf8')); return JSON.stringify(o.save ?? o); } } throw new Error('no save for ' + id); };

function install() {
  const v = window.__v2, g = window.__game, W = window.__W, V = (window.__FV = {});
  W.drawEvery = 0; W.keepHp = true; V._q = {};
  // staging (as the earlier verifier staged its moments)
  V.queen = () => v.scene.sim?.enemies.find((x) => x.def?.boss && !x.dead && x.state !== 'dead') ?? null;
  V.idle = () => { const sc = v.scene, H = sc.host; return !!v.ready && !!sc.sim && !sc.hud.modal && !(H && (H.st.busy || H.locks())) && !sc._go && !sc.xing && sc.fadeA <= 0.01; };
  V.settle = (max = 900) => { let d = 0; for (let i = 0; i < max; i++) { const sc = v.scene; if (v.ready && sc.sim) { if (i > 8 && V.idle()) return true; if (sc.hud?.modal === 'dialog' && ++d >= 6) { d = 0; sc.hud.advanceDialog(); } } g.tick(1 / 60); } return false; };
  V.putY = (x, z, y) => { const sc = v.scene; sc._enterAt(null, { x, z, y }); sc.cam.snap = true; const h = sc.sim.hero; h._px = h.x; h._py = h.y; h._pz = h.z; };
  V.near = (x, z, y, dist) => { const sc = v.scene; for (let k = 0; k < 8; k++) { const a = -Math.PI / 2 + (k * Math.PI) / 4 * (k % 2 ? 1 : -1), px = x + Math.cos(a) * dist, pz = z + Math.sin(a) * dist; if (sc._spotOk({ x: px, z: pz, y })) return [px, pz]; } return null; };
  V.face = (x, z) => { const sc = v.scene, h = sc.sim.hero, dx = x - h.x, dz = z - h.z, l = Math.hypot(dx, dz) || 1; h.dirX = dx / l; h.dirZ = dz / l; if (h.wishX !== undefined) { h.wishX = h.dirX; h.wishZ = h.dirZ; } if (sc.heroA) { sc.heroA.dx = h.dirX; sc.heroA.dz = h.dirZ; } };
  V.clear = () => { for (const e of v.scene.sim.enemies) { e.wakeBy = 'trigger'; e.active = false; e.state = 'idle'; e.atk = null; e.x = e.homeX = -99999; e.z = e.homeZ = -99999; e._px = e.x; e._pz = e.z; e._used = false; } };
  V.ghost = (x, z, o) => { const e = W.enemy('grave_ghost', x, z, o || {}); e.revealT = 0; e.solidT = 0; e.alpha = e.def.fade ?? 1; e.solid = false; return e; };
  // what is played and what sounds, by tick
  V.rec = { tick: 0, play: [], snd: [] };
  V.hook = async () => {
    const { feel } = await import('/src/v2/feel/index.js'), { PRESET_LIST } = await import('/src/v2/fx/presets.js'); V.names = PRESET_LIST.map((p) => p.name); V.feel = feel;
    if (!feel.__fv) { feel.__fv = true; const p0 = feel.play.bind(feel); feel.play = (name, pos, vol, pitch) => { V.rec.snd.push([V.rec.tick, name, +(+(pitch ?? 1)).toFixed(3)]); return p0(name, pos, vol, pitch); }; }
  };
  V.hookFx = () => { const fx = v.scene.fx; if (!fx || fx.__fv) return; fx.__fv = true; const pa = fx.playAt.bind(fx); fx.playAt = (id, x, y, z, ...r) => { V.rec.play.push([V.rec.tick, V.names[id] ?? String(id), x, y, z]); return pa(id, x, y, z, ...r); }; };
  // frames
  V.read = () => { const gl = v.scene.glr.gl, GC = v.scene.glr.canvas, w = GC.width, h = GC.height, a = new Uint8Array(w * h * 4); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, a); return { w, h, a }; };
  /** the tick as it stands, drawn; pass = false: the ring pass is kept out of this one draw (the pool says "nothing alive", as between two echoes) */
  V.frame = (pass) => { const R = v.scene.fx.rings, n = R.live, ga = R.g[3]; if (!pass) { R.live = 0; R.g[3] = 0; } g.alpha = 1; g.render(); const F = V.read(); R.live = n; R.g[3] = ga; return F; };
  V.diff = (A, B) => { const a = A.a, b = B.a; let n = 0, c12 = 0, c36 = 0, mx = 0, sum = 0; for (let o = 0; o < a.length; o += 4) { const d = Math.max(Math.abs(a[o] - b[o]), Math.abs(a[o + 1] - b[o + 1]), Math.abs(a[o + 2] - b[o + 2])); n++; sum += d; if (d > 12) c12++; if (d > 36) c36++; if (d > mx) mx = d; } return { over12: +((100 * c12) / n).toFixed(3), over36: +((100 * c36) / n).toFixed(3), max: mx, mean: +(sum / n).toFixed(3), n12: c12, n36: c36 }; };
  V.at = (F, x, y, z) => { const Q = V._q; v.scene.project(x, y, z, Q); const X = Math.round((Q.x / g.viewW) * F.w), Y = Math.round((Q.y / g.viewH) * F.h); if (!(X >= 0 && Y >= 0 && X < F.w && Y < F.h)) return -1; return ((F.h - 1 - Y) * F.w + X) * 4; };
  V.lum = (A, B, o) => (A.a[o] - B.a[o]) * 0.3 + (A.a[o + 1] - B.a[o + 1]) * 0.59 + (A.a[o + 2] - B.a[o + 2]) * 0.11;
  V.canvasOf = (F) => { const cv = document.createElement('canvas'); cv.width = F.w; cv.height = F.h; const c = cv.getContext('2d'), id = c.createImageData(F.w, F.h), D = id.data, rw = F.w * 4; for (let y = 0; y < F.h; y++) { const s = (F.h - 1 - y) * rw; D.set(F.a.subarray(s, s + rw), y * rw); } for (let o = 3; o < D.length; o += 4) D[o] = 255; c.putImageData(id, 0, 0); return cv; };
  V.sheet = (cells, cols, cw) => { if (!cells.length) return null; const F0 = cells[0].F, ch = Math.round((cw * F0.h) / F0.w), cv = document.createElement('canvas'); cv.width = cw * cols; cv.height = ch * Math.ceil(cells.length / cols); const c = cv.getContext('2d'); c.fillStyle = '#000'; c.fillRect(0, 0, cv.width, cv.height);
    cells.forEach((q, i) => { const X = (i % cols) * cw, Y = Math.floor(i / cols) * ch; c.drawImage(V.canvasOf(q.F), X, Y, cw, ch); c.fillStyle = 'rgba(0,0,0,0.7)'; c.fillRect(X, Y, 8 * q.label.length + 8, 17); c.fillStyle = '#fff'; c.font = '13px monospace'; c.fillText(q.label, X + 4, Y + 13); }); return cv.toDataURL('image/png'); };
  V.cropPng = (A, B, cx, cyUp, W2, H2, Z) => {
    const x0 = Math.max(0, Math.min(A.w - W2, Math.round(cx - W2 / 2))), y0 = Math.max(0, Math.min(A.h - H2, Math.round(cyUp - H2 / 2)));
    const cv = document.createElement('canvas'); cv.width = (W2 * Z + 8) * 3; cv.height = H2 * Z + 20; const c = cv.getContext('2d'); c.fillStyle = '#000'; c.fillRect(0, 0, cv.width, cv.height);
    for (let p = 0; p < 3; p++) { const id = c.createImageData(W2 * Z, H2 * Z), D = id.data;
      for (let y = 0; y < H2; y++) for (let x = 0; x < W2; x++) { const so = ((y0 + H2 - 1 - y) * A.w + x0 + x) * 4; let r = 0, gg = 0, b = 0;
        if (p === 0) { r = B.a[so]; gg = B.a[so + 1]; b = B.a[so + 2]; } else if (p === 1) { r = A.a[so]; gg = A.a[so + 1]; b = A.a[so + 2]; } else { r = Math.min(255, Math.abs(A.a[so] - B.a[so]) * 4); gg = Math.min(255, Math.abs(A.a[so + 1] - B.a[so + 1]) * 4); b = Math.min(255, Math.abs(A.a[so + 2] - B.a[so + 2]) * 4); }
        for (let zy = 0; zy < Z; zy++) for (let zx = 0; zx < Z; zx++) { const o = ((y * Z + zy) * W2 * Z + x * Z + zx) * 4; D[o] = r; D[o + 1] = gg; D[o + 2] = b; D[o + 3] = 255; } }
      c.putImageData(id, p * (W2 * Z + 8), 20); }
    c.fillStyle = '#fff'; c.font = '13px monospace'; c.fillText('no ring alive', 6, 14); c.fillText('a ring of zero strength alive', W2 * Z + 14, 14); c.fillText('difference x4', (W2 * Z + 8) * 2 + 6, 14);
    return cv.toDataURL('image/png');
  };
  /** EDGES */
  V.edges = async () => {
    const sc = v.scene, R = sc.fx.rings, gl = sc.glr.gl, h = sc.sim.hero, { RG } = await import('/src/v2/fx/worldrings.js');
    for (let i = 0; i < 90; i++) g.tick(1 / 60);
    let guard = 0; while (R.active && guard++ < 900) g.tick(1 / 60);
    const hd = R.play(RG({ r0: 5, r1: 5, dur: 1000, hold: 1, str: 0 }), h.x, h.y + 60, h.z, 1, 0);
    g.tick(1 / 60);
    const live = R.live, active = R.active;
    const N0 = V.frame(false), A = V.frame(true), msOnA = R.msOn, A2 = V.frame(true), B = V.frame(false), B2 = V.frame(false), glErr = gl.getError();   // (FX3: N0 = the plain frame BEFORE any frame of this tick went through the pass)
    // FX3 - THE RING'S OWN LIGHT THROUGH BOTH COPIES: a standing ring with a dome (strength 1) drawn through the multisampled copy (F1) and through the plain copy (F0, the owner's
    // switch set in the page), then the same two with only the zero-strength ring (Z1, Z0). Where Z1 and Z0 agree to the bit (= not on a silhouette) F1 and F0 must agree too.
    let lightSame = null;
    if (R.ms > 0 && sc.perf.ringaa !== false) {
      const hd2 = R.play(RG({ r0: 150, r1: 150, dur: 1000, hold: 1, str: 1, fill: 0.5, gap: 30, col: [0.6, 0.9, 1.4] }), h.x, h.y + 60, h.z, 1, 1); for (let i = 0; i < 4; i++) R.update();
      const F1 = V.frame(true); sc.perf.ringaa = false; const F0 = V.frame(true); sc.perf.ringaa = true;
      R.stop(hd2, 0.0001); R.update(); R.update();
      const Z1 = V.frame(true); sc.perf.ringaa = false; const Z0 = V.frame(true); sc.perf.ringaa = true;
      // (a pixel counts as off a silhouette when it and its eight neighbours are the same in Z1 and Z0; where two equally dark things meet the colours agree but the depths do not -
      // the resolved depth is one of the four samples, the plain depth the pixel's middle - so the ring's line may sit up to a pixel differently there: the tail of the numbers below)
      const W4 = F1.w * 4, a = F1.a, b = F0.a, z1 = Z1.a, z0 = Z0.a, edge = new Uint8Array(a.length / 4);
      for (let o = 0, q = 0; o < a.length; o += 4, q++) if (z1[o] !== z0[o] || z1[o + 1] !== z0[o + 1] || z1[o + 2] !== z0[o + 2]) edge[q] = 1;
      let n = 0, lit = 0, mx = 0, c2 = 0, c12 = 0, c36 = 0, sum = 0;
      for (let y = 1; y < F1.h - 1; y++) for (let x = 1; x < F1.w - 1; x++) { const q = y * F1.w + x; if (edge[q] || edge[q - 1] || edge[q + 1] || edge[q - F1.w] || edge[q + F1.w] || edge[q - F1.w - 1] || edge[q - F1.w + 1] || edge[q + F1.w - 1] || edge[q + F1.w + 1]) continue; const o = q * 4; n++;
        if (Math.max(a[o] - z1[o], a[o + 1] - z1[o + 1], a[o + 2] - z1[o + 2]) <= 6) continue; lit++; const d = Math.max(Math.abs(a[o] - b[o]), Math.abs(a[o + 1] - b[o + 1]), Math.abs(a[o + 2] - b[o + 2])); sum += d; if (d > mx) mx = d; if (d > 2) c2++; if (d > 12) c12++; if (d > 36) c36++; }
      lightSame = { pixelsOffSilhouettes: n, ofAll: +((100 * n) / (a.length / 4)).toFixed(2), litByTheRing: lit, meanDifferenceWhereLit: +(sum / Math.max(1, lit)).toFixed(3), over2: c2, over12: c12, over36: c36, maxDifference: mx, zeroRingTwoCopies: V.diff(Z1, Z0).over12 };
    }
    R.stop(hd, 0.01); g.tick(1 / 60); g.tick(1 / 60);
    const ab = V.diff(A, B), aa = V.diff(A, A2), bb = V.diff(B, B2), nb = V.diff(N0, B);
    // where to look: the hero, and the 24 px block with most strong changes on a bright ground
    const Q = {}; sc.project(h.x, h.y + 60, h.z, Q); const hx = (Q.x / g.viewW) * A.w, hyUp = A.h - 1 - (Q.y / g.viewH) * A.h;
    const bs = 24, bw = Math.floor(A.w / bs), bh = Math.floor(A.h / bs), cnt = new Float32Array(bw * bh), lm = new Float32Array(bw * bh);
    for (let y = 0; y < bh * bs; y++) for (let x = 0; x < bw * bs; x++) { const o = (y * A.w + x) * 4, d = Math.max(Math.abs(A.a[o] - B.a[o]), Math.abs(A.a[o + 1] - B.a[o + 1]), Math.abs(A.a[o + 2] - B.a[o + 2])), k = Math.floor(y / bs) * bw + Math.floor(x / bs); if (d > 36) cnt[k]++; lm[k] += B.a[o] * 0.3 + B.a[o + 1] * 0.59 + B.a[o + 2] * 0.11; }
    let best = 0, bv = -1; for (let k = 0; k < cnt.length; k++) { const s = cnt[k] * (0.25 + lm[k] / (bs * bs * 255)); if (s > bv) { bv = s; best = k; } }
    const wx = (best % bw) * bs + bs / 2, wyUp = Math.floor(best / bw) * bs + bs / 2;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return { area: v.area, tier: sc.fx.tier, post: !!(sc.fx.post && sc.fx.post.active), antialias: gl.getContextAttributes().antialias, samples: gl.getParameter(gl.SAMPLES), size: [A.w, A.h], ms: R.ms, msOn: msOnA, msWhy: R.msWhy, copyBytes: R.w * R.h * 8, msBytes: R.msBytes, ringaa: sc.perf.ringaa, glError: glErr, ringsLive: live, passOn: active,
      ringVsNone: ab, control_ringTwice: aa.n12 + '/' + aa.max, control_noneTwice: bb.n12 + '/' + bb.max, control_plainBeforeVsAfterThePass: nb.n12 + '/' + nb.max, lightSame, identical: ab.max === 0, worstBlock: { x: wx, yFromTop: A.h - 1 - wyUp, n36: cnt[best], luma: Math.round(lm[best] / (bs * bs)) },
      heroPng: V.cropPng(A, B, hx, hyUp, 150, 110, 4), worstPng: V.cropPng(A, B, wx, wyUp, 150, 110, 4) };
  };
  /** REACH: rule = [cx, cy, cz, r, a0, a1] */
  V.reachOf = (A, B, rule) => {
    const [cx, cy, cz, rr, a0, a1] = rule, NA = 24, rays = [];
    for (let j = 0; j < NA; j++) { const a = a0 + ((a1 - a0) * (j + 0.5)) / NA, prof = []; let pv = 0, pk = -1;
      for (let d = 20; d <= rr + 80; d++) { const o = V.at(A, cx + Math.cos(a) * d, cy, cz + Math.sin(a) * d), val = o < 0 ? 0 : V.lum(A, B, o); prof.push(val); if (val > pv) { pv = val; pk = d; } }
      const th = Math.max(6, pv * 0.4); let edge = -1; for (let i = prof.length - 1; i >= 0; i--) if (prof[i] >= th) { edge = 20 + i; break; }
      if (pv >= 8) rays.push([pk, edge, pv]); }
    const m = (k) => { const s = rays.map((q) => q[k]).sort((x, y) => x - y); return s.length ? s[s.length >> 1] : -1; };
    return { rays: rays.length, peak: m(0), edge: m(1), light: Math.round(m(2)) };
  };
  V.lightAt = (A, B, x, y, z) => { const fl = []; for (let j = 0; j < 8; j++) { const a = ((j + 0.5) * Math.PI) / 4, o = V.at(A, x + Math.cos(a) * 24, y, z + Math.sin(a) * 24); if (o >= 0) fl.push(V.lum(A, B, o)); } fl.sort((p, q) => p - q); const ob = V.at(A, x, y + 60, z), oc = V.at(A, x, y + 1, z); return [fl.length ? Math.round(fl[fl.length >> 1]) : null, fl.length ? Math.round(fl[fl.length - 1]) : null, ob >= 0 ? Math.round(V.lum(A, B, ob)) : null, oc >= 0 ? Math.round(V.lum(A, B, oc)) : null]; };   // [median and max of eight floor points 24 px round him, his body 60 px up, FX3: the floor at the very point the rules test]
  /** THE ECHO: its reach, tick by tick */
  V.echo = async () => {
    const sc = v.scene, sim = sc.sim, h = sim.hero, R = sc.fx.rings, T = (await import('/src/v2/play/index.js')).TUNE; V.hookFx(); V.clear();
    for (let i = 0; i < 150; i++) g.tick(1 / 60);
    h.bellCd = 0; V.rec.play.length = 0; V.rec.snd.length = 0; let t0 = -1, c = null; const rows = [];
    for (let i = 0; i < 64; i++) {
      V.rec.tick = i; if (i === 2) W.down('bell'); if (i === 6) W.up('bell'); h.hp = h.hpMax; g.tick(1 / 60);
      if (t0 < 0 && V.rec.play.some((q) => q[1] === 'bell.echo')) { t0 = i; c = [h.x, h.y, h.z]; }
      if (t0 >= 0 && R.active) { const A = V.frame(true), B = V.frame(false), q = V.reachOf(A, B, [c[0], c[1], c[2], T.echoR, 0, Math.PI * 2]); rows.push([i - t0, q.peak, q.edge, q.rays, q.light, R.live]); }
    }
    const far = rows.filter((q) => q[3] >= 8), stand = far.filter((q) => q[0] >= 22 && q[0] <= 30);
    return { rule: T.echoR, echoAtTick: t0, lastTickWithRing: rows.length ? rows[rows.length - 1][0] : -1, maxEdge: far.length ? Math.max(...far.map((q) => q[2])) : -1, maxPeak: far.length ? Math.max(...far.map((q) => q[1])) : -1, standing: stand.map((q) => `+${q[0]}:${q[1]}/${q[2]}`).join(' '), rows: rows.map((q) => q.join('/')).join(' '), sounds: V.rec.snd.map((q) => q[0] + ':' + q[1]).join(' ') };
  };
  /** FIVE HIDDEN GHOSTS in reach */
  V.ghosts = async () => {
    const sc = v.scene, sim = sc.sim, h = sim.hero, T = (await import('/src/v2/play/index.js')).TUNE; V.hookFx(); V.clear();
    for (let i = 0; i < 200; i++) g.tick(1 / 60);
    const D = [60, 110, 160, 205, 245], AN = [0.3, 1.6, 2.9, 4.2, 5.5], G = D.map((d, i) => V.ghost(h.x + Math.cos(AN[i]) * d, h.z + Math.sin(AN[i]) * d, { fresh: i > 0 }));
    h.bellCd = 0; V.rec.play.length = 0; V.rec.snd.length = 0; let t0 = -1; const rimOn = G.map(() => -1), waitAt0 = [], dist = [];
    for (let i = 0; i < 80; i++) {
      V.rec.tick = i; if (i === 2) W.down('bell'); if (i === 6) W.up('bell'); h.hp = h.hpMax; g.tick(1 / 60);
      if (t0 < 0 && V.rec.play.some((q) => q[1] === 'bell.echo')) { t0 = i; G.forEach((e, k) => { waitAt0[k] = e._mk ? !!e._mk.wait : null; dist[k] = Math.hypot(e.x - h.x, e.z - h.z); }); }
      G.forEach((e, k) => { if (rimOn[k] < 0 && e._mk && e._mk.rim && e._mk.rim[4] > 0.02) rimOn[k] = i; });
    }
    const found = V.rec.play.filter((q) => q[1] === 'bell.found');
    const rows = G.map((e, k) => { let best = null, bd = 1e9; for (const f of found) { const d = Math.hypot(f[2] - e.x, f[4] - e.z); if (d < bd) { bd = d; best = f; } }
      const want = 60 * 0.35 * (1 - Math.sqrt(1 - dist[k] / T.echoR)); return { d: Math.round(dist[k]), ruleTicks: +want.toFixed(1), beatTick: best && bd < 30 ? best[0] - t0 : null, rimFirstTick: rimOn[k] >= 0 ? rimOn[k] - t0 : null, waitedAtEcho: waitAt0[k], revealT: +(+e.revealT).toFixed(2) }; });
    return { echoAtTick: t0, beats: found.length, rows, sounds: V.rec.snd.map((q) => (q[0] - t0) + ':' + q[1] + '@' + q[2]).join(' '), stats: { echoes: sc.mg.stats.echoes, found: sc.mg.stats.found } };
  };
  /** THE QUEEN'S ATTACK with a hero at `dist` */
  V.atk = async (name, dist, opt) => {
    const sc = v.scene, sim = sc.sim, h = sim.hero, e = V.queen(), R = sc.fx.rings; if (!e) return { skip: 'no queen in ' + v.area };
    const { ATTACKS } = await import('/src/v2/play/enemies.js'), A = ATTACKS[name];
    if (!e.active) sim.wake(e); e.cd = 99; V.settle(600);
    const p = V.near(e.x, e.z, h.y, dist); if (!p) return { skip: 'no free spot at ' + dist }; V.putY(p[0], p[1], h.y); V.face(e.x, e.z);
    for (let i = 0; i < 24; i++) { e.cd = 99; h.hp = h.hpMax; g.tick(1 / 60); }
    let guard = 0; while (R.active && guard++ < 500) { e.cd = 99; h.hp = h.hpMax; g.tick(1 / 60); }
    V.hookFx(); V.rec.play.length = 0; V.rec.snd.length = 0;
    // FX3: opt.ang = the hero stands that many degrees off her facing (she is held to that facing through the wind-up: the rules turn her toward him for its first four fifths)
    const ang = ((opt.ang || 0) * Math.PI) / 180, aim = () => { const dx = h.x - e.x, dz = h.z - e.z, l = Math.hypot(dx, dz) || 1, c = Math.cos(-ang), s2 = Math.sin(-ang); e.dirX = (dx * c - dz * s2) / l; e.dirZ = (dx * s2 + dz * c) / l; };
    aim(); e.cd = 0; e.lastAtk = A.id; sim.startAttack(e, A);
    const W0 = Math.round(A.windup * 60), rows = [], cells = [], h0x = h.x, h0z = h.z; let strike = -1, hurtAt = -1, hurt0 = 0;
    const fwd = A.radius ? A.radius.fwd ?? 0 : 0, an = Math.atan2(e.dirZ, e.dirX), half = A.arc ? ((A.arc.deg ?? A.arc.a ?? 210) * Math.PI) / 360 : Math.PI;
    const rule = [e.x + e.dirX * fwd, e.gy, e.z + e.dirZ * fwd, A.radius ? A.radius.r : A.arc ? A.arc.r : A.range, A.radius ? 0 : an - half, A.radius ? Math.PI * 2 : an + half];
    for (let i = 0; i < opt.n; i++) {
      V.rec.tick = i; h.hp = h.hpMax; const hx = h.x, hy = h.y, hz = h.z; if (ang && e.state === 'attack' && e.phase === 'windup') aim(); g.tick(1 / 60);
      const hurt = Math.round(h.hpMax - h.hp); if (strike < 0 && e.phase === 'strike') strike = i; if (hurtAt < 0 && hurt > 0) { hurtAt = i; hurt0 = hurt; }
      const row = { t: i, ph: e.state === 'attack' && e.phase ? e.phase.slice(0, 2) : '--', tele: +(+e.tele || 0).toFixed(2), hurt, rg: R.live, d: Math.round(Math.hypot(hx - e.x, hz - e.z)), play: V.rec.play.filter((q) => q[0] === i).map((q) => q[1]).join('+') };
      const lab = `t${i} ${i - W0 >= 0 ? '+' : ''}${Math.round(((i - W0) * 1000) / 60)}ms`;
      if (i >= W0 - 5 && i <= W0 + 22) { const FA = V.frame(true), FB = V.frame(false); row.light = V.lightAt(FA, FB, hx, hy, hz); if (R.active) { const q = V.reachOf(FA, FB, rule); row.reach = [q.peak, q.edge, q.rays]; } if (opt.cells && opt.cells.includes(i - W0)) cells.push({ F: FA, label: lab }); }
      else if (opt.cells && opt.cells.includes(i - W0)) cells.push({ F: V.frame(true), label: lab });
      rows.push(row);
    }
    const near = rows.filter((q) => q.reach && q.reach[2] >= 8);
    const sr = rows.find((q) => q.t === strike), offAxis = sr ? Math.round((Math.acos(Math.max(-1, Math.min(1, ((h0x - e.x) * e.dirX + (h0z - e.z) * e.dirZ) / (Math.hypot(h0x - e.x, h0z - e.z) || 1)))) * 180) / Math.PI) : null;
    return { name, asked: dist, askedAngle: opt.ang || 0, degreesOffHerFacing: offAxis, lightOnStrikeTick: sr ? sr.light ?? null : null, lightOnTheFourTicksBefore: rows.filter((q) => q.t >= strike - 4 && q.t < strike).map((q) => (q.light ? q.light[3] : null)).join('/'), stood: rows[0].d, windupTicks: W0, strikeTicks: Math.round(A.strike * 60), arc: A.arc ?? null, radius: A.radius ?? null, ruleR: rule[3], firstStrikeTick: strike, hurtTick: hurtAt, hurt: hurt0, maxEdge: near.length ? Math.max(...near.map((q) => q.reach[1])) : -1, maxPeak: near.length ? Math.max(...near.map((q) => q.reach[0])) : -1,
      plays: V.rec.play.map((q) => q[0] + ':' + q[1]).join(' '), sounds: V.rec.snd.map((q) => q[0] + ':' + q[1]).join(' '), rows, png: opt.cells ? V.sheet(cells, 5, 420) : null };
  };
  /** SERA'S LANTERN: the dome against the rules' light */
  V.lantern = async () => {
    const sc = v.scene, sim = sc.sim, h = sim.hero, R = sc.fx.rings; V.hookFx(); V.clear();
    if (!sim.caller) sim.setCaller('sera'); h.reso = h.resoMax; h.callCd = 0; let L = null; const rows = [];
    for (let i = 0; i < 330; i++) {
      V.rec.tick = i; if (i === 2) W.down('skill'); if (i === 6) W.up('skill'); h.hp = h.hpMax; g.tick(1 / 60);
      if (!L && sim.lights.length) L = sim.lights[sim.lights.length - 1];
      if (L && [60, 120, 200, 290].includes(i)) { const A = V.frame(true), B = V.frame(false), q = V.reachOf(A, B, [L.x, L.y, L.z, L.r, 0, Math.PI * 2]); rows.push({ t: i, peak: q.peak, edge: q.edge, rays: q.rays, light: q.light, rings: R.live }); }
    }
    let end = -1; for (let i = 330; i < 420; i++) { g.tick(1 / 60); if (end < 0 && !R.active) end = i; }
    return { area: v.area, caller: sim.caller, rule: L ? L.r : null, lightSeconds: L ? L.t ?? L.life ?? null : null, rows, ringPassEndsAtTick: end, plays: [...new Set(V.rec.play.map((q) => q[1]))].join(' ') };
  };
  /** THE KNELL: for how long does the frame go through the ring pass? */
  V.knell = async () => {
    const sc = v.scene, sim = sc.sim, h = sim.hero, e = V.queen(), R = sc.fx.rings; if (!e) return { skip: 'no queen in ' + v.area }; V.hookFx();
    if (!e.active) sim.wake(e); e.fled = false; e.fleeHold = false; e.alpha = 1; e.hp = 1; for (let i = 0; i < 30; i++) g.tick(1 / 60); V.settle(600);
    const p = V.near(e.x, e.z, h.y, 130); if (p) V.putY(p[0], p[1], h.y); V.face(e.x, e.z); h.bellCd = 0; for (let i = 0; i < 20; i++) g.tick(1 / 60);
    V.rec.play.length = 0; V.rec.snd.length = 0; let k0 = -1, first = -1, last = -1, gmax = 0, n = 0, maxLive = 0;
    for (let i = 0; i < 640; i++) { V.rec.tick = i; if (i === 2) W.down('bell'); if (i === 75) W.up('bell'); h.hp = h.hpMax; g.tick(1 / 60);
      if (k0 < 0 && V.rec.play.some((q) => q[1] === 'bell.knell')) k0 = i;
      if (R.active) { if (first < 0) first = i; last = i; n++; } if (R.g[3] > gmax) gmax = R.g[3]; if (R.live > maxLive) maxLive = R.live; if (i % 12 === 0) { g.alpha = 1; g.render(); } }
    return { kneel: e.kneel ?? null, knellAtTick: k0, passFirst: first - k0, passLast: last - k0, passSeconds: +((last - k0 + 1) / 60).toFixed(2), ticksWithPass: n, gradeMax: +gmax.toFixed(3), maxRings: maxLive, sounds: V.rec.snd.filter((q) => /knell|toll/.test(q[1])).map((q) => (q[0] - k0) + ':' + q[1]).join(' ') };
  };
  /** THE BELL POSTS from the hall */
  V.posts = async () => {
    const sc = v.scene, h = sc.sim.hero, K = sc.area.def.knells; if (!K) return { skip: 'no knell posts in ' + sc.area.id };
    V.clear(); const cx = K.reduce((s, q) => s + q.x, 0) / K.length, cz = K.reduce((s, q) => s + q.z, 0) / K.length, glows = (sc.W.env && sc.W.env.fx && sc.W.env.fx.glows) || [];
    const out = { area: sc.area.id, hero0: [Math.round(h.x), Math.round(h.z), Math.round(h.y)], posts: K.map((q) => [q.x, q.z, q.h ?? null, q.hung ? 1 : 0]), lights: Array.from(sc.mg.posts).map((q) => (q >= 0 ? 1 : 0)).join(''), lamps: glows.length, shots: [] }, y0 = h.y;
    for (const back of [300, 480, 660]) {
      let p = null; for (const s of [-1, 1]) { p = V.near(cx, cz + s * back, y0, 0) || V.near(cx, cz + s * back, y0, 50); if (p) break; } if (!p) { out.shots.push({ back, skip: 'no free spot' }); continue; }
      V.putY(p[0], p[1], y0); V.face(cx, cz); for (let i = 0; i < 50; i++) g.tick(1 / 60);
      const F = V.frame(true), cv = V.canvasOf(F), plain = cv.toDataURL('image/png'), c = cv.getContext('2d'), Q = {}; let seen = 0;
      c.lineWidth = 1.5; for (const q of K) { if (!q.hung) continue; sc.project(q.x, y0 + (q.h ?? 120) + 8, q.z - 10, Q); const X = (Q.x / g.viewW) * F.w, Y = (Q.y / g.viewH) * F.h; if (X > 0 && Y > 0 && X < F.w && Y < F.h) seen++; c.strokeStyle = '#3f6'; c.strokeRect(X - 14, Y - 14, 28, 28); }
      for (const q of glows) { sc.project(q.x, q.y ?? y0 + 120, q.z, Q); const X = (Q.x / g.viewW) * F.w, Y = (Q.y / g.viewH) * F.h; c.strokeStyle = '#f80'; c.beginPath(); c.arc(X, Y, 11, 0, 6.3); c.stroke(); }
      out.shots.push({ back, hero: [Math.round(h.x), Math.round(h.z)], postsOnScreen: seen, plainPng: plain, markedPng: cv.toDataURL('image/png') });
    }
    return out;
  };
}

fs.mkdirSync(OUT, { recursive: true });
const port = 9300 + Math.floor(Math.random() * 250), srv = await start(port);
const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1194/chrome-linux/chrome', args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const errs = [], all = {};
const strip = (id, o, pre = '') => { if (!o || typeof o !== 'object') return; for (const k of Object.keys(o)) { const x = o[k]; if (typeof x === 'string' && x.startsWith('data:image/png')) { const f = `${OUT}/${id}_${pre}${k.replace(/Png$/, '')}.png`; fs.writeFileSync(f, Buffer.from(x.split(',')[1], 'base64')); o[k] = f; } else if (Array.isArray(x)) x.forEach((y, i) => strip(id, y, `${pre}${k}${i}_`)); else if (x && typeof x === 'object') strip(id, x, `${pre}${k}_`); } };
for (const id of WANT) {
  const J = JOBS[id]; if (!J) { log('unknown job ' + id); continue; }
  let ctx = null;
  try {
    ctx = await browser.newContext({ ...contextOptions(J.dev) }); const page = await ctx.newPage();
    page.on('pageerror', (e) => errs.push(`[page, ${id}] ${String(e).slice(0, 300)}`));
    page.on('console', (m) => { if (m.type() === 'error') errs.push(`[console, ${id}] ` + m.text().slice(0, 200)); });
    await page.addInitScript((s) => { try { if (window.top !== window) return; if (sessionStorage.getItem('__fv_seeded')) return; sessionStorage.setItem('__fv_seeded', '1'); localStorage.setItem('bn.v2.save', s); } catch { /* storage */ } }, saveOf(J.save));
    await page.goto(`http://localhost:${port}/index.html?scene=v2g&v2auto=0&v2res=${RES}&v2tier=${J.tier}${RINGAA}`);
    await page.waitForFunction(() => window.__v2?.id === 'g' && (window.__v2.ready || window.__v2.error), null, { timeout: 240000 });
    await page.waitForFunction(() => window.__v2?.stats?.hud === 'ui', null, { timeout: 30000 }).catch(() => {});
    try { const cdp = await ctx.newCDPSession(page), T = new Touch(cdp, page); await ensureTouchMode(T, page); await page.waitForTimeout(300); } catch (e) { log('touch mode: ' + String(e).slice(0, 100)); }
    await page.evaluate(installW); await page.evaluate(install);
    await page.evaluate(async () => { await window.__FV.hook(); window.__FV.settle(1500); });
    log(`${id}: ${J.save} on ${J.dev} tier ${J.tier} loaded, area ${await page.evaluate(() => window.__v2.area)}`);
    all[id] = {};
    for (const part of J.run) {
      const list = part === 'scream' ? [60, 120, 170, 230].map((d) => ['scream' + d, `window.__FV.atk('Q_SCREAM', ${d}, { n: 100, cells: ${d === 170 ? '[-40, -10, -3, -1, 0, 1, 2, 4, 8, 14]' : 'null'} })`])
        : part === 'sweep' ? [['sweep150', `window.__FV.atk('Q_SWEEP', 150, { n: 84, cells: [-20, -2, 0, 1, 2, 4, 6, 8, 12, 16] })`],
          // FX3: the frame table inside the fan, and a hero just outside each edge of the fan (the rules: 105 degrees either side) and just beyond its reach (205 + his radius)
          ...[60, 110, 200].map((d) => ['sweep' + d, `window.__FV.atk('Q_SWEEP', ${d}, { n: 80, cells: null })`]),
          ...[[150, 100, 'in100L'], [150, -100, 'in100R'], [150, 108, 'edge108L'], [150, -108, 'edge108R'], [150, 117, 'out117L'], [150, -117, 'out117R'], [228, 0, 'beyond228'], [250, 0, 'beyond250']].map(([d, a, n]) => ['sweep_' + n, `window.__FV.atk('Q_SWEEP', ${d}, { n: 80, cells: null, ang: ${a} })`])]
        : [[part, `window.__FV.${part}()`]];
      for (const [key, code] of list) {
        let r = null; try { r = await page.evaluate(`(async () => await ${code})()`); } catch (e) { log(`${id}.${key}: failed - ${String(e.message).slice(0, 400)}`); errs.push(`[tool, ${id}.${key}] ${String(e.message).slice(0, 300)}`); continue; }
        strip(id, r, key + '_'); all[id][key] = r; fs.writeFileSync(`${OUT}/fixverify_${id}.json`, JSON.stringify(all[id]));
        const rows = r && r.rows && typeof r.rows !== 'string' ? r.rows : null, short = { ...r }; if (rows) delete short.rows;
        log(`${id}.${key} ${JSON.stringify(short)}`);
        if (rows) for (const q of rows) { if (q && q.t !== undefined && q.light === undefined && key.startsWith('s')) continue; console.log('      ' + JSON.stringify(q)); }
      }
    }
  } catch (e) { errs.push(`[tool, ${id}] ` + (e?.stack ?? e)); }
  if (ctx) await ctx.close();
}
await browser.close(); srv.close?.();
for (const e of errs) console.log('ERR ' + e);
console.log(errs.length ? `FAILED: ${errs.length} errors` : 'ALL OK');
process.exit(errs.length ? 1 : 0);
