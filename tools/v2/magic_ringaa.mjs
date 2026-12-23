// FX lane (2026-12-22), PERF (2026-12-23) - how the frame stays antialiased while a ring of light lives (src/v2/fx/worldrings.js, EDGES), and every way it must give way: node tools/v2/magic_ringaa.mjs
//   screen     this browser hands the screen's samples over: way 2, no memory beyond the plain copy, and a ring of ZERO strength changes no pixel (against the frame without a ring)
//   nodepth    a driver that throws the screen's depth away without an error (the blit is made to drop it): the proof notices, our own multisampled buffers take over - 0 pixels again;
//              they are let go 8 s after the last ring and made again for the next one
//   budget     the same driver, and the samples do not fit into the limit (10 MB in this small picture, 40 in the game): the plain copy
//   refused    ... and the frame buffer says "not complete": the plain copy, the ring is still drawn, no error
//   glerror    ... and the first resolve raises a GL error: the same
//   resize     the window changes its size while a ring lives (fold_open -> phone size and back), on way 2 and on way 1
//   lost       the context is lost and comes back while a ring lives: proved again, the next ring as smooth
//   minute     60 s of rings over the game: gl.getError stays 0, no new frame buffer
import { launch, argsOf } from './whip_lib.mjs';
const args = argsOf(process.argv), L = await launch(null), p = await L.page('fold_open'); let bad = 0; const ok = (n, c, note) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${n}  (${note})`); if (!c) bad++; };
await L.open(p, String(args.area || 'graveyard_now'), '&v2res=0.5&v2tier=mid');
await p.evaluate(async () => {
  const { RG } = await import('/src/v2/fx/index.js'), sc = window.__v2.scene, g = window.__game, gl = sc.glr.gl, Z = (window.__Z = { made: 0 }); window.__W.drawEvery = 0; window.__W.clear();
  Z.warm = { way: sc.fx.rings.way, why: sc.fx.rings.why, ms: +sc.fx.rings.proveMs.toFixed(1), bytes: sc.fx.rings.bytes, px: sc.glr.canvas.width * sc.glr.canvas.height };   // what the loading screen left
  const cr = gl.createFramebuffer.bind(gl); gl.createFramebuffer = () => { Z.made++; return cr(); };
  Object.defineProperty(Z, 'R', { get: () => sc.fx.rings });
  Z.read = () => { const c = sc.glr.canvas, w = c.width, h = c.height, a = new Uint8Array(w * h * 4); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, a); return { w, h, a }; };
  Z.frame = () => { g.alpha = 1; g.render(); return Z.read(); };
  Z.plain = () => { const R = Z.R, n = R.live; R.live = 0; const f = Z.frame(); R.live = n; return f; };
  Z.diff = (A, B) => { if (A.w !== B.w || A.h !== B.h) return -1; let n = 0; for (let o = 0; o < A.a.length; o += 4) if (Math.max(Math.abs(A.a[o] - B.a[o]), Math.abs(A.a[o + 1] - B.a[o + 1]), Math.abs(A.a[o + 2] - B.a[o + 2])) > 12) n++; return n; };
  Z.ring = (s) => { const h = sc.sim.hero, k = Z.R.play(RG({ r0: 120, r1: 120, dur: 1e4, hold: 1, str: s, fill: s ? 0.4 : 0, col: [0.8, 0.9, 1.3] }), h.x, h.y + 60, h.z, 1, 1); for (let i = 0; i < 4; i++) g.tick(1 / 60); return k; };
  Z.end = (k) => { Z.R.stop(k, 0.001); for (let i = 0; i < 4; i++) g.tick(1 / 60); };
  Z.again = (max) => { const R = Z.R; R._freeMs(); R.way = -1; R.msW = 0; R.why = ''; R.msMax = max ?? 40 * 1048576; };
  const b0 = gl.blitFramebuffer.bind(gl), c0 = gl.checkFramebufferStatus.bind(gl), e0 = gl.getError.bind(gl); let arm = 0;
  Z.fake = (o) => {   // nodepth: the screen's depth is dropped, silently · refused · glerror: the first resolve of our own buffers
    gl.blitFramebuffer = o.nodepth ? (a, b, c, d, e, f, g2, h, m, q) => { const scr = gl.getParameter(gl.READ_FRAMEBUFFER_BINDING) === null; if (!scr) arm = o.glerror ? 1 : 0; return b0(a, b, c, d, e, f, g2, h, scr ? m & ~gl.DEPTH_BUFFER_BIT : m, q); } : b0;
    gl.checkFramebufferStatus = o.refused ? (t) => (c0(t), 0) : c0; gl.getError = o.glerror ? () => { if (arm) { arm = 0; return 0x502; } return e0(); } : e0; };
  Z.say = (A, B) => { const R = Z.R; return { way: R.way, smooth: R.msOn, why: R.why, diff: Z.diff(A, B), err: e0(), own: R.msBytes, bytes: R.bytes }; };
});
const w0 = await p.evaluate(() => { const Z = window.__Z, k = Z.ring(0), A = Z.frame(), B = Z.plain(), q = Z.say(A, B); Z.end(k); return { warm: Z.warm, ...q }; });
ok('screen', w0.warm.way === 2 && w0.warm.bytes === w0.warm.px * 8 && w0.way === 2 && w0.smooth && w0.diff === 0 && w0.err === 0 && w0.own === 0, JSON.stringify(w0));
const r1 = await p.evaluate(() => { const Z = window.__Z, g = window.__game, out = {};
  Z.fake({ nodepth: true }); Z.again(1e9); let k = Z.ring(0), A = Z.frame(), B = Z.plain(); out.nodepth = Z.say(A, B); Z.end(k); const kept = Z.R.msBytes; for (let i = 0; i < 520; i++) g.tick(1 / 60); const gone = Z.R.msBytes; k = Z.ring(0); A = Z.frame(); B = Z.plain(); out.nodepth.after = [kept, gone, Z.R.msBytes, Z.diff(A, B), Z.R.msMade]; Z.end(k);
  Z.again(10 * 1048576); k = Z.ring(1); A = Z.frame(); B = Z.plain(); out.budget = Z.say(A, B); Z.end(k);
  Z.fake({ nodepth: true, refused: true }); Z.again(1e9); k = Z.ring(1); A = Z.frame(); B = Z.plain(); out.refused = Z.say(A, B); Z.end(k);
  Z.fake({ nodepth: true, glerror: true }); Z.again(1e9); k = Z.ring(1); A = Z.frame(); B = Z.plain(); out.glerror = Z.say(A, B); Z.end(k);
  Z.fake({}); return out; });
{ const q = r1.nodepth; ok('nodepth', q.way === 1 && q.smooth && q.diff === 0 && q.err === 0 && q.own > 0 && q.after[0] > 0 && q.after[1] === 0 && q.after[2] > 0 && q.after[3] === 0, JSON.stringify(q)); }
for (const n of ['budget', 'refused', 'glerror']) { const q = r1[n]; ok(n, q.way === 0 && !q.smooth && q.diff > 500 && q.err === 0 && q.own === 0, JSON.stringify(q)); }
const V0 = p.viewportSize(), sizes = [[V0.width, V0.height], [844, 390], [V0.width, V0.height]];
for (const way of [2, 1]) {
  await p.evaluate((way) => { const Z = window.__Z; Z.fake({ nodepth: way === 1 }); Z.again(1e9); Z.k = Z.ring(0); }, way); const seen = [];
  for (const [w, h] of sizes) { await p.setViewportSize({ width: w, height: h }); await p.waitForTimeout(500); seen.push(await p.evaluate(() => { const Z = window.__Z, R = Z.R; for (let i = 0; i < 3; i++) window.__game.tick(1 / 60); const A = Z.frame(), q = { way: R.way, on: R.msOn, copy: [R.w, R.h] }, B = Z.plain(); return { ...q, size: [A.w, A.h], diff: Z.diff(A, B), err: window.__v2.scene.glr.gl.getError() }; })); }
  ok('resize on way ' + way, seen.every((q) => q.way === way && q.on && q.diff === 0 && q.err === 0 && q.size[0] === q.copy[0] && q.size[1] === q.copy[1]) && seen[0].size[0] !== seen[1].size[0], JSON.stringify(seen)); await p.evaluate(() => { window.__Z.fake({}); window.__Z.end(window.__Z.k); });
}
await p.evaluate(() => { const Z = window.__Z, gl = window.__v2.scene.glr.gl; Z.again(); Z.ring(1); Z.frame(); Z.x = gl.getExtension('WEBGL_lose_context'); Z.x.loseContext(); }); await p.waitForTimeout(400); await p.evaluate(() => { for (let i = 0; i < 5; i++) { window.__game.tick(1 / 60); window.__game.render(); } window.__Z.x.restoreContext(); }); await p.waitForTimeout(1500);
const r2 = await p.evaluate(() => { const Z = window.__Z, g = window.__game; for (let i = 0; i < 5; i++) { g.tick(1 / 60); g.render(); } const way = Z.R.way, k = Z.ring(0), A = Z.frame(), B = Z.plain(), q = Z.say(A, B); Z.end(k); return { wayAfter: way, lost: window.__v2.scene.glr.lost, ...q }; });
ok('lost', r2.wayAfter === 2 && !r2.lost && r2.way === 2 && r2.smooth && r2.diff === 0 && r2.err === 0, JSON.stringify(r2));
const r3 = await p.evaluate(async () => { const Z = window.__Z, sc = window.__v2.scene, g = window.__game; const m0 = Z.made; let errs = 0, thru = 0; const { PRESET_IDS } = await import('/src/v2/fx/index.js'), h = sc.sim.hero; for (let i = 0; i < 3600; i++) { h.hp = h.hpMax; if (i % 72 === 0) sc.fx.playAt(PRESET_IDS['bell.echo'], h.x, h.y, h.z, 1, 0, 1, h.x, h.y, h.z); g.tick(1 / 60); if (i % 24 === 6) { g.alpha = 1; g.render(); if (Z.R.msOn && Z.R.active) thru++; if (sc.glr.gl.getError()) errs++; } } return { frames: 150, throughTheCopy: thru, errs, newFrameBuffers: Z.made - m0, live: Z.R.live }; });
ok('minute', r3.errs === 0 && r3.newFrameBuffers === 0 && r3.throughTheCopy > 40, JSON.stringify(r3));
await L.close(); const errs = L.errs.filter((e) => !/CONTEXT_LOST/.test(e)); for (const e of errs) console.log('ERR ' + e); console.log(bad || errs.length ? 'FAILED' : 'ALL OK'); process.exit(bad || errs.length ? 1 : 0);
