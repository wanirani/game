// 「새벽 서약」, Bran's great blow, as large pictures out of the running game (PIECE 4 round 4, lane DAWN; docs/v2/FX.md 21). NOT honest play: he is set down, his rays are given, he cannot die.
//   TMPDIR=/dev/shm node tools/v2/fx_dawn_look.mjs --out <dir> [--only yard_e,arena_n,...] [--at 0.1,0.3,...] [--film] [--device fold_open|phone2] [--tier low] [--extra "&dawn=0"] [--act bell|ram|parry|plant|heave] [--list] [--bare]
// One sheet a scene <out>/<scene>.jpg, the single pictures <out>/<scene>_<ms>.jpg. A line a scene: draws, triangles, particles, the share of near-white pixels (a pixel counts when all three colours are over 235) - the rule says at most a fifth.
import fs from 'node:fs'; import path from 'node:path'; import { execFileSync } from 'node:child_process';
import { chromium } from 'playwright-core'; import { start } from '../serve.mjs'; import { contextOptions } from '../qa/lib/viewports.mjs';
const A = {}; for (let i = 2; i < process.argv.length; i++) if (process.argv[i].startsWith('--')) { const n = process.argv[i + 1]; A[process.argv[i].slice(2)] = n === undefined || n.startsWith('--') ? true : n; }
const OUT = path.resolve(String(A.out ?? '/tmp/claude-0/v4/dawn/look')), only = A.only ? String(A.only).split(',') : null; fs.mkdirSync(OUT, { recursive: true });
const FORGE = 'p4_seat_stone,p4_bran_free,p4_rolf_sent,p4_ian_sent,p4_dit_sent,p4_bern_sent,p4_loren_sent,p4_markus_sent';
const E = [1, 0], N = [0, 1], S = [0, -1], W = [-1, 0];
/** name, area, flags, where he stands (null = where the area sets him), the way he looks (N = into the picture), foes [kind, ahead, to his right] */
const SCENES = [
  ['yard_n', 'lab2', '', null, N], ['yard_e', 'lab2', '', null, E], ['yard_s', 'lab2', '', null, S], ['yard_w', 'lab2', '', null, W],
  ['arena_n', 'forge_now', FORGE + ',p4_corridor_out', [1300, 1800], N], ['arena_e', 'forge_now', FORGE + ',p4_corridor_out', [1000, 1800], E], ['arena_s', 'forge_now', FORGE + ',p4_corridor_out', [1300, 2100], S],
  ['corridor', 'forge_now', FORGE, [2900, 1500], N],
].filter((s) => !only || only.includes(s[0]));
if (A.list) { console.log(SCENES.map((s) => s[0]).join(' ')); process.exit(0); }
const FOES = [['skeleton_soldier', 170, -60], ['skeleton_soldier', 230, 50], ['skeleton_soldier', 330, -20], ['gravekeeper_armor', 420, 90], ['skeleton_soldier', 260, 150], ['skeleton_soldier', 200, -170]];
const srv = await start(9700 + Math.floor(Math.random() * 250)), port = srv.address().port, br = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1194/chrome-linux/chrome', args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const AT = A.film ? Array.from({ length: Math.round(+(A.len ?? 3.6) * 30) }, (_, i) => i / 30) : String(A.at ?? '0.1,0.25,0.4,0.55,0.75,0.95,1.18,1.35,1.5,1.7,1.85,1.97,2.05,2.2,2.5,3.0').split(',').map(Number);
try {
  for (const [name, area, flags, at, dir] of SCENES) {
    const page = await (await br.newContext({ ...contextOptions(String(A.device ?? 'fold_open')), deviceScaleFactor: +(A.dpr ?? 1) })).newPage(), errs = []; page.setDefaultTimeout(180000);
    page.on('pageerror', (e) => errs.push(e.message + ' ' + (e.stack ?? '').split('\n')[1])); page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning' && /v2g|shader|GL/.test(m.text()) && !/ReadPixels/.test(m.text())) errs.push('[c] ' + m.text().slice(0, 400)); });
    await page.goto(`http://localhost:${port}/index.html?scene=v2g&area=${area}&v2auto=0&v2story=0&piece=4&nosw&hero=bran&foes=0${A.tier ? '&v2tier=' + A.tier : ''}${A.extra ?? ''}`); await page.waitForFunction(() => window.__v2 && (window.__v2.ready || window.__v2.error)); await page.evaluate((fl) => { window.__game._pageHidden = true; const o = {}; for (const f of fl.split(',').filter(Boolean)) o[f] = true; if (fl) __v2.scene.setWorldFlags(o); }, flags);
    for (let i = 0; i < 200; i++) { const ok = await page.evaluate(() => { __game.tick(1 / 60); const s = __v2.scene; return __v2.ready && !!s.sim && !s.loading && !s._loading && s.sim.kit.id === 'bran'; }); if (ok && i > 25) { await page.evaluate(() => { for (let k = 0; k < 260; k++) { const q = __v2.scene.sim.hero; q.hp = q.hpMax; __game.tick(1 / 60); } }); break; } await page.waitForTimeout(100); }
    const info = await page.evaluate(async ([at, dir, FOES, bare, act, A2]) => {
      const sc = __v2.scene, g = __game, S = () => sc.sim, h = () => sc.sim.hero; if (bare) sc.hud.draw = () => {};
      const D = (window.D = { t: 0, tick(k) { for (let i = 0; i < k; i++) { const q = h(); q.hp = q.hpMax; g.tick(1 / 60); } } });
      for (const e of S().enemies) { e.x = -9999; e.z = -9999; e.dead = true; e.active = false; }
      const q = h(); if (at) { let y = -1e9; for (const b of sc.W.boxes) if (b.walk && at[0] >= b.x0 && at[0] <= b.x1 && at[1] >= b.z0 && at[1] <= b.z1 && b.y1 > y) y = b.y1; q.x = at[0]; q.z = at[1]; q.y = y + 1; q.vx = q.vy = q.vz = 0; q.safe = { x: q.x, z: q.z, y }; } sc.cam.snap = true;
      const face = () => { q.dirX = dir[0]; q.dirZ = dir[1]; q.facing = dir[0] || 1; }; face(); D.tick(20); face(); const put = (k, f, r) => { const e = S().addEnemy({ kind: k, x: q.x + dir[0] * f + dir[1] * r, z: q.z + dir[1] * f - dir[0] * r }); if (e) { e.active = true; e.hid = false; } return !!e; };
      let n = 0; for (const [k, f, r] of FOES) { try { if (put(k, f, r)) n++; } catch (e) { D.err = String(e); } } D.tick(6); for (const e of S().enemies) e.cd = 9; face(); if (A2) { const n0 = S()._face.bind(S()); S()._face = function (o, x, z) { if (o === q) { face(); return; } return n0(o, x, z); }; }
      S().bran.rays = 5; const inp = g.input, p0 = inp.pressed, K = { oath: 'skill2', bell: 'ult' }[act]; let left = 2; inp.pressed = function (nm) { if (nm === K && left > 0) { left--; return true; } return p0.call(this, nm); };
      let i = 0; while (h().act === null && i++ < 12) D.tick(1); inp.pressed = p0; const c = sc.cam; return { act: h().act, foes: n, err: D.err, at: [q.x | 0, q.y | 0, q.z | 0], dir: [q.dirX, q.dirZ], cam: [c.px - q.x, c.py - q.y, c.pz - q.z].map(Math.round), f: [c.fx, c.fy, c.fz].map((v) => +v.toFixed(2)), focal: Math.round(sc.focal), view: [g.viewW, g.viewH] };
    }, [at, dir, FOES, !!A.bare, String(A.act ?? 'oath'), !A.free]);
    const files = [], T = []; let t = 0, dr = 0, tr = 0, pt = 0; for (const a of AT) {
      const s = await page.evaluate((k) => { const sc = __v2.scene, g = __game, h = sc.sim.hero; for (let i = 0; i < 80 && window.D.t < k; i++) { const b = sc.sim.time; D.tick(1); window.D.t += Math.max(0, sc.sim.time - b); } g.alpha = 1; g.render(); return [h.act, +h.actT.toFixed(2), sc.glr.stats.draws, sc.glr.stats.tris, sc.fx?.particles.count ?? 0]; }, a).catch(async () => null) ?? [];
      const f = path.join(OUT, `${name}_${String(Math.round(a * 1000)).padStart(4, '0')}.jpg`); await page.screenshot({ path: f, type: 'jpeg', quality: 90 }); files.push(f); T.push(a.toFixed(2) + ' ' + (s[0] ?? '-')); dr = Math.max(dr, s[2] ?? 0); tr = Math.max(tr, s[3] ?? 0); pt = Math.max(pt, s[4] ?? 0);
    }
    const py = 'import sys\nfrom PIL import Image,ImageDraw\nimport numpy as np\no=sys.argv[1];T=sys.argv[2].split(",");L=sys.argv[3:];w=640;I=[Image.open(p).convert("RGB") for p in L];h=int(I[0].height*w/I[0].width);S=Image.new("RGB",(4*w,h*((len(I)+3)//4)));W=[]\nfor i,m in enumerate(I):\n a=np.asarray(m.resize((w,h)));W.append(float((a.min(axis=2)>235).mean()));t=m.resize((w,h),Image.LANCZOS);ImageDraw.Draw(t).text((8,h-18),T[i]+" white %.3f"%W[-1],fill=(255,255,0));S.paste(t,((i%4)*w,(i//4)*h))\nif len(I)<40: S.save(o,quality=88)\nprint("%.3f"%max(W),"at",T[W.index(max(W))])';
    const wh = execFileSync('python3', ['-c', py, path.join(OUT, name + '.jpg'), T.join(','), ...files]).toString().trim();
    if (A.film) { execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', '30', '-pattern_type', 'glob', '-i', path.join(OUT, name + '_*.jpg'), '-vf', 'crop=trunc(iw/2)*2:trunc(ih/2)*2', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '19', path.join(OUT, name + '.mp4')]); }
    console.log(name, JSON.stringify(info), 'draws', dr, 'tris', tr, 'particles', pt, 'white', wh, errs.length ? 'ERRORS ' + JSON.stringify([...new Set(errs)].slice(0, 4)) : 'no errors'); await page.context().close();
  }
} finally { await br.close(); srv.close(); }
