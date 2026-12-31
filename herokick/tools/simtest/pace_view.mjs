#!/usr/bin/env node
// tools/simtest/pace_view.mjs — 진짜 경기에서 화면에 나타난 그림마다 공과 카메라의 자리를 적는다 (ARCHITECTURE 11.1절). 담당 core.
//   node tools/simtest/pace_view.mjs [--root <판>]... [--case 이름] [--json 파일]
// 화면과 주 스레드를 흉내 낸 기계(pace_proof.mjs 와 같다) 위에서 진짜 경기 장면이 돈다. 시각 · rAF · MessageChannel 만 가짜이고 그림 한 장에 드는 ms 는 표에서 온다.
//   덜컥 = 잇달아 나타난 그림 사이의 빠르기 변화 (m/s, 평균). 공과 카메라가 같은 길을 가도 그림이 고르지 않으면 커진다. '고른 그림' 은 늦는 것이 없을 때의 값이다
//   늦은 그림이 드물 때는 '게임의 빠르기' 를 본다: 공의 값은 큰 쪽 5 % 를 버리므로, 한 번에 크게 뛰는 것은 빠지고 여러 장에 나누어 갚는 것만 남는다. 차는 순간이 어느 그림에 걸렸는가에도 흔들린다
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';

const HERE = path.dirname(fileURLToPath(import.meta.url)), args = process.argv.slice(2);
const all = (k) => args.flatMap((a, i) => (a === k ? [args[i + 1]] : []));
const ROOTS = all('--root').length ? all('--root').map((r) => path.resolve(r)) : [path.resolve(HERE, '../..')];
const { chromium } = createRequire(import.meta.url)('playwright');
const CASES = {
  '고른 그림 (60 Hz)': { V: 1000 / 60, lo: 8, hi: 8 },
  '60 Hz, 2초에 한 번 45 ms': { V: 1000 / 60, lo: 9, hi: 9, spike: 45, each: 120 },
  '60 Hz, 13 - 20 ms': { V: 1000 / 60, lo: 13, hi: 20 },
  '120 Hz, 5 - 11 ms': { V: 1000 / 120, lo: 5, hi: 11 },
  '120 Hz, 13 - 21 ms': { V: 1000 / 120, lo: 13, hi: 21 },
};

function virtual() {
  const now = performance.now.bind(performance), raf = window.requestAnimationFrame.bind(window), caf = window.cancelAnimationFrame.bind(window), Real = window.MessageChannel;
  const W = window.__vt = { on: false, t: 0, q: [], posts: [], id: 1e6 };
  performance.now = () => (W.on ? W.t : now());
  window.requestAnimationFrame = (fn) => { if (!W.on) return raf(fn); W.q.push([++W.id, fn]); return W.id; };
  window.cancelAnimationFrame = (id) => { W.q = W.q.filter((x) => x[0] !== id); caf(id); };
  window.MessageChannel = function () {
    const c = new Real(), post = c.port2.postMessage.bind(c.port2);
    c.port2.postMessage = (m) => { if (W.on) W.posts.push(c.port1); else post(m); };
    return c;
  };
  const P = WebGL2RenderingContext.prototype;
  for (const [k, i] of [['drawElements', 1], ['drawArrays', 2], ['drawElementsInstanced', 1], ['drawArraysInstanced', 2]]) { const f = P[k]; P[k] = function (...a) { if (W.on) a[i] = 0; return f.apply(this, a); }; }
  let s = 777; Math.random = () => { s = (s * 48271) % 2147483647; return s / 2147483647; };
}

/** 경기 장면 위에서 기계를 돌린다 (페이지 안) */
async function drive({ V, lo, hi, spike = 0, each = 0, sec }) {
  const W = window.__vt, h = window.__hk, x = h.ctx, out = [];
  let r = 4242, k = 0, chip = 0, made = null, ready = null;
  const R = () => (r = (r * 48271) % 2147483647) / 2147483647;
  const render = x.stage.render;
  x.stage.render = function (f) {
    render.call(this, f);
    W.t += each && k % each === each >> 1 ? spike : lo + (hi - lo) * R(); k += 1;
    const m = h.match, p = x.chars.ball.position;
    const c = x.stage.camera.position;
    made = { game: m.tick - 1 + f.alpha, bx: p.x, bz: p.z, cx: c.x, cy: c.y, cz: c.z, cut: m.cine ? 1 : 0 };
  };
  W.t = performance.now(); W.on = true;
  const L = x.loop; L.stop(); L.start();
  let vs = Math.ceil(W.t / V); const t0 = vs * V, end = t0 + sec * 1000;
  while (W.t < end) {
    while (vs * V < chip - V) vs += 1;
    const stamp = vs * V; W.t = Math.max(W.t, stamp);
    const q = W.q; W.q = []; made = null;
    for (const [, fn] of q) fn(stamp);
    W.t += 0.3;
    if (made) ready = made;
    if (ready) { chip = Math.max(chip, W.t) + 3; out.push({ ...ready, at: Math.ceil((chip + 0.01) / V) * V - t0 }); ready = null; }
    vs = Math.max(vs + 1, Math.ceil((W.t - 0.01) / V));
    made = null;
    const p = W.posts; W.posts = [];
    for (const port of p) if (port.onmessage) port.onmessage({});
    if (made) ready = made;
    if (out.length % 40 === 0) await new Promise((go) => { setTimeout(go, 0); });
  }
  x.stage.render = render; W.on = false;
  return out;
}

const mean = (a) => a.reduce((x, y) => x + y, 0) / Math.max(1, a.length);
/**
 * 잇달은 그림 사이의 빠르기 차이. 진짜로 차이거나 (공을 차는 순간) 화면이 넘어간 곳 (컷) 은 뺀다: 공은 2 m/s 넘게 움직이고 있을 때,
 * 카메라는 40 m/s 아래일 때만 보고, 큰 쪽 5 % 는 버린다 (차는 순간들)
 */
function judge(p) {
  const v = [], j = { ball: [], cam: [], game: [] };
  for (let i = 1; i < p.length; i++) {
    const dt = (p[i].at - p[i - 1].at) / 1000, a = p[i], b = p[i - 1];
    v.push(!(dt > 0) || a.cut || b.cut ? null : { game: (a.game - b.game) / 60 / dt, ball: Math.hypot(a.bx - b.bx, a.bz - b.bz) / dt, cam: Math.hypot(a.cx - b.cx, a.cy - b.cy, a.cz - b.cz) / dt });
  }
  for (let i = 1; i < v.length; i++) {
    const a = v[i], b = v[i - 1];
    if (!a || !b || a.cam > 40 || b.cam > 40) continue;
    j.game.push(Math.abs(a.game - b.game)); j.cam.push(Math.abs(a.cam - b.cam));
    if (Math.min(a.ball, b.ball) > 2 && Math.max(a.ball, b.ball) < 60) j.ball.push(Math.abs(a.ball - b.ball));
  }
  const cut = (a) => mean(a.sort((x, y) => x - y).slice(0, Math.ceil(a.length * 0.95)));
  return { fps: 1000 * (p.length - 1) / (p[p.length - 1].at - p[0].at), ball: cut(j.ball), cam: cut(j.cam), game: 100 * mean(j.game) };
}

const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const table = {};
const only = all('--case');
for (const root of ROOTS) {
  const { startServer } = await import(pathToFileURL(path.join(root, 'tools/serve.mjs')).href), srv = await startServer({ port: 0, root, quiet: true });
  for (const [name, c] of Object.entries(CASES)) {
    if (only.length && !only.some((o) => name.includes(o))) continue;
    const ctx = await browser.newContext({ viewport: { width: 1000, height: 609 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true });
    await ctx.addInitScript(virtual);
    const p = await ctx.newPage(), errs = []; p.on('pageerror', (e) => errs.push(String(e)));
    await p.goto(`${srv.url || srv}?scene=match&home=kor&away=fra&pitch=grass&seed=5&human=0&device=touch&quality=mid&intro=0&mute=1`);
    await p.waitForFunction(() => { const h = window.__hk; return h && h.scene === 'match' && h.ctx.loop && h.match && h.match.tick > 0; }, null, { timeout: 90000 });
    await p.evaluate(async () => { const L = window.__hk.ctx.loop, m = () => window.__hk.match; L.setPaused(true); window.__vt.on = true; while (m().tick < 300) L.stepOnce(1); window.__vt.on = false; L.setPaused(false); });
    const pics = await p.evaluate(drive, { ...c, sec: 16 });
    const half = pics.filter((x) => x.at > 6000);
    (table[name] ||= []).push({ root, ...judge(half), pics: args.includes('--json') ? half : undefined, errs });
    await ctx.close();
  }
  await srv.close();
}
await browser.close();
for (const [name, rows] of Object.entries(table)) { console.log(name); for (const r of rows) console.log(`    ${path.basename(path.dirname(r.root)).padEnd(6)} 초에 ${r.fps.toFixed(1)}장  덜컥: 공 ${r.ball.toFixed(2)} m/s, 카메라 ${r.cam.toFixed(2)} m/s, 게임의 빠르기 ${r.game.toFixed(1)} %${r.errs.length ? '  오류 ' + r.errs[0] : ''}`); }
if (all('--json')[0]) fs.writeFileSync(all('--json')[0], JSON.stringify(table));
process.exit(0);
