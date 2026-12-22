// 카메라가 빠른 영웅을 따라가나 (owner: MOVE) — 달리기·질주·돌아서기·대시 연속에서 영웅의 화면 가로 위치와 앞쪽에 남은 화면을 잰다.
//   node tools/qa/move_camera.mjs [--heroes kael,lia] [--root TREE]      기준: 어느 순간에도 앞쪽에 화면의 45 % 이상, 뒤쪽에 15 % 이상
import path from 'node:path';
import { launchBrowser, startStatic } from './lib/server.mjs';
const argv = process.argv.slice(2), opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
const ROOT = path.resolve(String(opt('root', path.resolve(import.meta.dirname, '../..')))), HEROES = String(opt('heroes', 'kael,lia')).split(',');
const srv = await startStatic(ROOT, { brotli: false }), browser = await launchBrowser(['--mute-audio']);
for (const [vn, vp] of [['fold_open', { width: 1000, height: 756 }], ['phone2', { width: 740, height: 360 }]]) for (const char of HEROES) {
  const page = await browser.newPage({ viewport: vp });
  await page.goto(`${srv.origin}/index.html?scene=stage&stage=s04&char=${char}&nosw`);
  await page.waitForFunction(() => { const g = window.__game; return !!g?.world?.player && g.scenesReady !== false && !g.fade?.dir; }, null, { timeout: 90000, polling: 100 });
  const r = await page.evaluate(async () => {
    const g = window.__game, { input } = await import('/src/core/input.js'), w = g.world, p = w.player, K = input.sources.key, m = w.map;
    g._pageHidden = true; const T = 48;
    const pop = () => { for (let k = 0; k < 4 && g.top?.name !== 'stage'; k++) g.pop(); w.cutscene = false; w.inputLock = false; };
    pop(); for (const e of w.entities) if (e !== p) e.dead = true; w.transitioning = true; p.buffs.invincible = 99999;
    let best = null; for (let ty = 3; ty < m.h; ty++) for (let tx = 0, run = 0; tx <= m.w; tx++) { if (tx < m.w && m.typeAt(tx, ty) === 1 && !m.typeAt(tx, ty - 1) && !m.typeAt(tx, ty - 2)) run++; else { if (run > (best?.n ?? 0)) best = { n: run, t0: tx - run, ty }; run = 0; } }
    for (let tx = best.t0; tx < best.t0 + best.n; tx++) for (let ty = 0; ty < best.ty; ty++) m.set(tx, ty, 0);
    const X0 = best.t0 * T, X1 = X0 + best.n * T, out = { view: [g.viewW, g.viewH] };
    const tick = (n, fn) => { for (let i = 0; i < n; i++) { g.tick(1 / 60); if (g.top?.name !== 'stage') pop(); fn?.(i); } };
    const place = (x) => { for (const k in K) K[k] = false; p.x = x; p.y = best.ty * T - p.h - 1; p.vx = p.vy = 0; p.facing = 1; tick(90); };
    const at = () => { const c = w.camera, s = c.toScreen(p.cx, p.cy).x / g.viewW; return p.facing > 0 ? 1 - s : s; };   // 앞쪽에 남은 화면 비율
    const rec = (o, n) => tick(n, () => { const a = at(); o.min = Math.min(o.min, a); o.max = Math.max(o.max, a); o.end = a; });
    const O = () => ({ min: 9, max: -9, end: 0 }), mid = (X0 + X1) / 2;
    place(mid - 900); out.run = O(); K.right = true; tick(22); rec(out.run, 1);
    out.sprint = O(); rec(out.sprint, 150);
    out.turn = O(); K.right = false; K.left = true; tick(4); rec(out.turn, 70); K.left = false;
    place(mid - 900); out.dash = O(); K.right = true; tick(20); for (let i = 0; i < 6; i++) { K.dash = true; rec(out.dash, 2); K.dash = false; rec(out.dash, 21); } K.right = false;
    for (const k of ['run', 'sprint', 'turn', 'dash']) for (const q in out[k]) out[k][q] = Math.round(out[k][q] * 1000) / 10;
    return out;
  });
  const f = (o) => `앞 ${o.min}~${o.max}% 끝 ${o.end}%`;
  console.log(`${vn.padEnd(9)} ${char.padEnd(6)} ${r.view.join('x')}  달리기 ${f(r.run)} · 질주 ${f(r.sprint)} · 돌아서기 ${f(r.turn)} · 대시 연속 ${f(r.dash)}`);
  if ([r.run, r.sprint, r.dash].some((o) => o.min < 45 || o.max > 85) || r.turn.min < 25) process.exitCode = 1;
  await page.close();
}
await browser.close(); srv.close?.();
