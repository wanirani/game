// FX lane (2026-12-22) — the multisampled ring copy (src/v2/fx/worldrings.js) where it must give way: node tools/v2/magic_ringaa.mjs
//   refused    the frame buffer says "not complete" (forced once): the plain copy takes over, the ring is still drawn, no error
//   glerror    the first resolve raises a GL error (forced once): the same
//   resize     the window changes its size while a ring lives (fold_open -> phone size and back): new buffers of the new size, no error, picture = the plain one with a ring of zero strength
//   minute     60 s of rings over the game: gl.getError stays 0, nothing new allocated (one frame buffer per size)
import { launch, argsOf } from './whip_lib.mjs';
const args = argsOf(process.argv), L = await launch(null), p = await L.page('fold_open'); let bad = 0; const ok = (n, c, note) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${n}  (${note})`); if (!c) bad++; };
await L.open(p, String(args.area || 'graveyard_now'), '&v2res=0.5&v2tier=mid');
await p.evaluate(async () => {
  const { RG } = await import('/src/v2/fx/index.js'), sc = window.__v2.scene, g = window.__game, gl = sc.glr.gl, Z = (window.__Z = { made: 0 }), R = sc.fx.rings; window.__W.drawEvery = 0; window.__W.clear();
  const cr = gl.createFramebuffer.bind(gl); gl.createFramebuffer = () => { Z.made++; return cr(); };
  Z.read = () => { const c = sc.glr.canvas, w = c.width, h = c.height, a = new Uint8Array(w * h * 4); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, a); return { w, h, a }; };
  Z.frame = () => { g.alpha = 1; g.render(); return Z.read(); };
  Z.plain = () => { const n = R.live; R.live = 0; const f = Z.frame(); R.live = n; return f; };
  Z.diff = (A, B) => { if (A.w !== B.w || A.h !== B.h) return -1; let n = 0; for (let o = 0; o < A.a.length; o += 4) if (Math.max(Math.abs(A.a[o] - B.a[o]), Math.abs(A.a[o + 1] - B.a[o + 1]), Math.abs(A.a[o + 2] - B.a[o + 2])) > 12) n++; return n; };
  Z.ring = (s) => { const h = sc.sim.hero, k = R.play(RG({ r0: 120, r1: 120, dur: 1e4, hold: 1, str: s, fill: s ? 0.4 : 0, col: [0.8, 0.9, 1.3] }), h.x, h.y + 60, h.z, 1, 1); for (let i = 0; i < 4; i++) g.tick(1 / 60); return k; };
  Z.again = () => { R._freeMs(); R.ms = -1; R.msW = 0; R.msWhy = ''; };
});
const r1 = await p.evaluate(() => { const Z = window.__Z, sc = window.__v2.scene, gl = sc.glr.gl, R = sc.fx.rings, out = {};
  const c0 = gl.checkFramebufferStatus.bind(gl); Z.again(); gl.checkFramebufferStatus = (t) => (c0(t), 0); let k = Z.ring(1); let A = Z.frame(), B = Z.plain(); gl.checkFramebufferStatus = c0; out.refused = { ms: R.ms, on: R.msOn, why: R.msWhy, lit: Z.diff(A, B), err: gl.getError(), bytes: R.msBytes }; R.stop(k, 0.001); for (let i = 0; i < 4; i++) window.__game.tick(1 / 60);
  const e0 = gl.getError.bind(gl); let arm = 0; Z.again(); const b0 = gl.blitFramebuffer.bind(gl); gl.blitFramebuffer = (...a) => { arm = 1; return b0(...a); }; gl.getError = () => { if (arm) { arm = 0; return 0x502; } return e0(); }; k = Z.ring(1); A = Z.frame(); B = Z.plain(); gl.getError = e0; gl.blitFramebuffer = b0; out.glerror = { ms: R.ms, on: R.msOn, why: R.msWhy, lit: Z.diff(A, B), err: gl.getError(), bytes: R.msBytes }; R.stop(k, 0.001); for (let i = 0; i < 4; i++) window.__game.tick(1 / 60);
  Z.again(); return out; });
for (const n of ['refused', 'glerror']) { const q = r1[n]; ok(n, q.ms === 0 && !q.on && q.lit > 500 && q.err === 0 && q.bytes === 0, JSON.stringify(q)); }
await p.evaluate(() => { window.__Z.k = window.__Z.ring(0); }); const V0 = p.viewportSize(), sizes = [[V0.width, V0.height], [844, 390], [V0.width, V0.height]], seen = [];
for (const [w, h] of sizes) { await p.setViewportSize({ width: w, height: h }); await p.waitForTimeout(500); seen.push(await p.evaluate(() => { const Z = window.__Z, sc = window.__v2.scene, R = sc.fx.rings; for (let i = 0; i < 3; i++) window.__game.tick(1 / 60); const A = Z.frame(), on = R.msOn, B = Z.plain(); return { size: [A.w, A.h], copy: [R.w, R.h], ms: [R.msW, R.msH], on, diff: Z.diff(A, B), err: sc.glr.gl.getError() }; })); }
ok('resize', seen.every((q) => q.on && q.diff === 0 && q.err === 0 && q.size[0] === q.ms[0] && q.size[1] === q.ms[1]) && seen[0].size[0] !== seen[1].size[0], JSON.stringify(seen));
const r3 = await p.evaluate(async () => { const Z = window.__Z, sc = window.__v2.scene, R = sc.fx.rings, g = window.__game; R.stop(Z.k, 0.001); for (let i = 0; i < 4; i++) g.tick(1 / 60); const m0 = Z.made; let errs = 0, thru = 0; const { PRESET_IDS } = await import('/src/v2/fx/index.js'), h = sc.sim.hero; for (let i = 0; i < 3600; i++) { h.hp = h.hpMax; if (i % 72 === 0) sc.fx.playAt(PRESET_IDS['bell.echo'], h.x, h.y, h.z, 1, 0, 1, h.x, h.y, h.z); g.tick(1 / 60); if (i % 24 === 6) { g.alpha = 1; g.render(); if (R.msOn) thru++; if (sc.glr.gl.getError()) errs++; } } return { frames: 150, throughTheCopy: thru, errs, newFrameBuffers: Z.made - m0, live: R.live }; });
ok('minute', r3.errs === 0 && r3.newFrameBuffers === 0 && r3.throughTheCopy > 40, JSON.stringify(r3));
await L.close(); for (const e of L.errs) console.log('ERR ' + e); console.log(bad || L.errs.length ? 'FAILED' : 'ALL OK'); process.exit(bad || L.errs.length ? 1 : 0);
