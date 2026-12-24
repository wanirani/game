// PIECE 4 (GARETH): the captain as strips of pictures out of the running game, in his own hall (forge_now, spawn anchor), one page for all acts. NOT honest play: the hunter is set down and cannot die, blows are started by hand.
//   TMPDIR=/dev/shm node tools/v2/gareth_look.mjs --out <dir> [--only chop,charge] [--every 12] [--device fold_open] [--w 300] [--h 300] [--full] [--nomarks]
// The hall for a person, by address, without the story: index.html?scene=v2g&piece=4&v2auto=0&area=forge_now&spawn=anchor&callers=bran,sera   (he sleeps two steps in front of you; the skill button calls Bran)
// One sheet an act: <out>/<act>.jpg (python3 + PIL). --full: the whole picture; else cut out round him, in twice the size of the game. --nomarks: nothing lies on the floor (does his body say it alone?)
import { chromium } from 'playwright-core';
import fs from 'node:fs'; import path from 'node:path'; import { execFileSync } from 'node:child_process';
import { start } from '../serve.mjs'; import { contextOptions } from '../qa/lib/viewports.mjs';
const A = Object.fromEntries(process.argv.slice(2).reduce((a, v, i, r) => { if (v.startsWith('--')) a.push([v.slice(2), r[i + 1] && !r[i + 1].startsWith('--') ? r[i + 1] : true]); return a; }, []));
const OUT = path.resolve(String(A.out ?? '/tmp/claude-0/v4/gareth/look')), W = +(A.w ?? 300), H = +(A.h ?? 300), only = A.only ? String(A.only).split(',') : null; fs.mkdirSync(OUT, { recursive: true });
// [name, pictures, ticks between, before (in the page, G = helpers)]
const at = (id, x, z, dx, dz, part) => new Function('G', `G.set(${x}, ${z}, ${dx}, ${dz}, ${part ?? 1}); G.go('${id}');`);
const ACTS = [
  ['idle', 6, 20, (G) => { G.set(1420, 1900, 300, 0, 1); G.e.cd = 99; G.e.def.standoff; G.tick(6); }],
  ['walk', 12, 9, (G) => { G.set(1200, 2250, 330, 0, 1); G.e.cd = 99; G.tick(20); }],
  ['back', 8, 9, (G) => { G.set(1500, 1950, 130, 0, 1); G.S().cap.must = true; G.e.cd = 0; G.tick(4); }],
  ['cut', 9, 12, at('cut', 1420, 1900, 120, 0)], ['cut_s', 9, 12, at('cut', 1500, 1800, 0, 120)], ['chop', 13, 12, at('chop', 1350, 1900, 240, 0)], ['chop_s', 13, 12, at('chop', 1500, 1700, 0, 210)], ['shoulder', 7, 12, at('shoulder', 1420, 1900, 80, 0)],
  ['charge', 16, 10, at('charge', 1150, 2300, 420, 0)], ['charge_s', 14, 12, at('charge', 1300, 1650, 0, 420)], ['chain', 10, 12, at('chain', 1300, 2300, 340, 0, 2)], ['anvil', 12, 12, (G) => { G.set(1500, 2182, 0, 190, 2); G.e.dirX = 0; G.e.dirZ = -1; G.go('anvil'); }],
  ['bran', 20, 10, (G) => { G.set(1150, 2300, 330, 0, 1); G.h().reso = 3; G.go('charge'); G.tick(20); G.key('skill1'); }], ['bran_s', 20, 10, (G) => { G.set(1300, 1620, 0, 360, 1); G.h().reso = 3; G.go('charge'); G.tick(20); G.key('skill1'); }],
  ['parry', 14, 12, (G) => { G.set(1150, 2300, 300, 0, 1); G.go('charge'); G.until(() => G.e.phase === 'strike', 120); G.e.def.onGuard(G.S(), G.e, G.e.atk, 'hero', 'parry'); }],
  ['pillar', 12, 10, (G) => { G.set(1200, 1690, 300, 0, 1); G.go('charge'); G.e.dirX = 1; G.h().z += 140; G.tick(66); }],
  ['open', 14, 12, (G) => { G.set(1350, 1900, 84, 0, 1); G.go('charge'); G.until(() => G.e.phase === 'strike', 120); G.e.def.onGuard(G.S(), G.e, G.e.atk, 'ally', ''); G.hit = 22; }],
  ['shut3', 12, 8, (G) => { G.set(1350, 1900, 84, 0, 1); G.e.cd = 9; G.hit = 20; }],
  ['haul', 14, 12, (G) => { G.set(1300, 1900, 250, 0, 2); G.go('chain'); G.tick(66); G.S()._cancelAttack(G.e, 2); G.e.def.onHaul(G.S(), G.e); }],
  ['lock', 12, 12, (G) => { G.set(1350, 1900, 84, 0, 1); G.e.hp = Math.round(G.e.def.hp * 0.6) + 5; G.e.cd = 9; G.hit = 20; }],
  ['rim', 8, 14, (G) => { G.set(1500, 1950, -400, 60, 2); G.S().cap.rimT = 0.9; G.e.cd = 9; }],
  ['kneel', 12, 14, (G) => { G.set(1420, 1900, 130, 0, 3); const c = G.S().cap; c.met = 3; c.broken = true; G.e.hp = Math.ceil(G.e.def.hp * 0.04); }],
  ['bow', 8, 60, (G) => { G.set(1420, 1900, 130, 0, 3); const c = G.S().cap; c.met = 3; c.broken = true; G.e.hp = Math.ceil(G.e.def.hp * 0.04); G.tick(480); }],
  ['sent', 12, 14, (G) => { G.set(1420, 1900, 130, 0, 3); const c = G.S().cap; c.met = 3; c.broken = true; G.e.hp = Math.ceil(G.e.def.hp * 0.04); G.tick(180); G.S().knell(G.e); }],
];
const srv = await start(9700 + Math.floor(Math.random() * 200)), port = srv.address().port, br = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1194/chrome-linux/chrome', args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), errs = new Set(); let bad = 0;
try {
  const page = await (await br.newContext({ ...contextOptions(String(A.device ?? 'fold_open')), deviceScaleFactor: A.full ? 1 : 2, serviceWorkers: 'block' })).newPage(); page.setDefaultTimeout(240000);
  page.on('pageerror', (e) => errs.add(e.message + ' ' + String(e.stack).split('\n')[1])); page.on('console', (m) => { if (m.type() === 'error' && !/404/.test(m.text())) errs.add('[c] ' + m.text().slice(0, 200)); });
  await page.goto(`http://localhost:${port}/index.html?scene=v2g&piece=4&v2auto=0&area=forge_now&spawn=anchor&callers=bran,sera`); await page.waitForFunction(() => window.__v2 && (window.__v2.ready || window.__v2.error));
  for (let i = 0; i < 200; i++) { const ok = await page.evaluate(() => { __game._pageHidden = true; __game.tick(1 / 60); const s = __v2.scene; return __v2.ready && !!s.sim && !s.loading && !s._loading; }); if (ok && i > 30) break; await page.waitForTimeout(120); }
  await page.evaluate(async (nomarks) => {
    const sc = __v2.scene, g = __game, { GARETH_ATTACKS } = await import('/src/v2/play/gareth.js'), all = Object.values(GARETH_ATTACKS);
    const G = (window.G = { S: () => sc.sim, h: () => sc.sim.hero, hit: 0, n: 0, e: sc.sim.enemies.find((q) => q.kind === 'gareth'),
      floor(x, z) { let y = -1e9; for (const b of sc.W.boxes) if (b.walk && x >= b.x0 && x <= b.x1 && z >= b.z0 && z <= b.z1 && b.y1 > y && b.y1 < 40) y = b.y1; return y; },
      put(x, z) { const h = G.h(), y = G.floor(x, z); h.x = x; h.z = z; h.y = y; h.vx = h.vy = h.vz = 0; h.safe = { x, z, y }; sc.cam.snap = true; },
      tick(k) { for (let i = 0; i < k; i++) { const h = G.h(); h.hp = h.hpMax; if (G.hit > 0 && G.n % G.hit === 0) G.press = 'attack'; G.n++; g.tick(1 / 60); G.press = ''; } },
      until(f, m) { for (let i = 0; i < m && !f(); i++) G.tick(1); }, key(a) { G.press = a; g.tick(1 / 60); G.press = ''; },
      set(x, z, dx, dz, part) { const S = G.S(), e = G.e, h = G.h(); G.hit = 0; for (const q of S.enemies) if (q !== e) { q.x = -9999; q.dead = true; q.active = false; } if (S.ally) { S.ally.on = false; } S.chooser && (S.chooser.due = 0); S.callFree = false;
        e.dead = false; e.hid = false; e.active = true; e.state = 'chase'; e.stateT = 0; e.atk = null; e.stagger = 0; e.stun = 0; e.kneel = 0; e.kneelT = 0; e.dying = 0; e.cd = 3; S.cap.e = null; e.def.top(S, e); e.hp = e.def.hp * [0, 1, 0.6, 0.25][part]; e.x = x; e.z = z; e.y = e.gy = G.floor(x, z); e.vx = e.vz = 0; G.put(x + dx, z + dz); h.act = null; h.move = null; h.dirX = -Math.sign(dx); h.dirZ = -Math.sign(dz); h.reso = 0; h.callCd = 0; h.dead = false; h.pullT = 0;
        const d = Math.hypot(dx, dz) || 1; e.dirX = dx / d; e.dirZ = dz / d; G.tick(20); e.x = x; e.z = z; G.put(x + dx, z + dz); e.cd = 3; e.dirX = dx / d; e.dirZ = dz / d; S.cap.first = ''; },
      go(id) { const S = G.S(), e = G.e, c = S.cap; if (e.state === 'attack') S._cancelAttack(e, 0.1); c.first = ''; c.laid = 0; c.was = c.cur; c.cur = id; c.answered = false; S.startAttack(e, all.find((q) => q.id === id)); } });
    const inp = g.input, p0 = inp.pressed; inp.pressed = function (n) { return n === G.press || p0.call(this, n); }; sc.hud.draw = () => {};
    if (nomarks) { const nf = sc.night ?? {}; for (const k of ['marks', 'bossmarks']) if (sc[k]?.draw) sc[k].draw = () => {}; if (nf.marks?.draw) nf.marks.draw = () => {}; }
  }, !!A.nomarks);
  for (const [name, n, dt, before] of ACTS) {
    if (only && !only.includes(name)) continue; const ev = +(A.every ?? dt), files = [], L = [];
    const r = await page.evaluate((src) => { try { (0, eval)('(' + src + ')')(window.G); return ''; } catch (e) { return 'FAILED ' + e.message + String(e.stack).split('\n')[1]; } }, before.toString()); if (r) { bad++; console.log(name, r); continue; }
    for (let i = 0; i < n; i++) {
      const s = await page.evaluate(([k, first]) => { const sc = __v2.scene, G = window.G, e = G.e, a = e._a3, p = {}, q = {}; if (!first) G.tick(k); __game.alpha = 1; __game.render(); sc.project(e.x, e.y + 70, e.z, p); sc.project(e.x, e.y + 160, e.z, q); const o = {}; sc.project(e.x, e.y, e.z, o); const c = sc.sim.cap; return { x: p.x, y: p.y, tall: Math.round((o.y - q.y) / 160 * 139), st: e.state, a: e.atk?.id ?? '', ph: e.atk ? e.phase : '', t: +(e.stateT ?? 0).toFixed(2), clip: a?.anim.cur?.name, ct: +(a?.anim.t ?? 0).toFixed(2), hold: a?.rig.hold ? a.rig.hold.want : '', open: +c.open.toFixed(1), hp: Math.round(100 * e.hp / e.def.hp), w: innerWidth, h: innerHeight }; }, [ev, i === 0]);
      const f = path.join(OUT, `_${name}_${String(i).padStart(2, '0')}.jpg`); let clip; if (!A.full && Number.isFinite(s.x)) clip = { x: Math.max(0, Math.min(s.w - W, s.x - W / 2)), y: Math.max(0, Math.min(s.h - H, s.y - H * 0.55)), width: W, height: H }; await page.screenshot({ path: f, type: 'jpeg', quality: 86, ...(clip ? { clip } : {}) }); files.push(f); L.push(`${s.st}${s.a ? ' ' + s.a + ' ' + s.ph : ''} ${s.t} | ${s.clip} ${s.ct} ${s.hold}${s.open > 0 ? ' OPEN ' + s.open : ''} ${s.hp}% ${s.tall}px`);
    }
    execFileSync('python3', ['-c', 'import sys,json\nfrom PIL import Image,ImageDraw\no=sys.argv[1];T=json.loads(sys.argv[2]);w=int(sys.argv[3]);L=sys.argv[4:];I=[Image.open(p).convert("RGB") for p in L];h=int(I[0].height*w/I[0].width);c=min(len(I),max(3,1800//w))\nS=Image.new("RGB",(c*w,h*((len(I)+c-1)//c)))\nfor i,m in enumerate(I):\n t=m.resize((w,h),Image.LANCZOS);ImageDraw.Draw(t).text((5,4),T[i],fill=(255,255,0));S.paste(t,(i%c*w,i//c*h))\nS.save(o,quality=88)', path.join(OUT, name + '.jpg'), JSON.stringify(L), A.full ? '600' : '360', ...files]); for (const f of files) fs.unlinkSync(f);
    console.log(name, L[0], '..', L[L.length - 1]);
  }
} finally { console.log('page errors', JSON.stringify([...errs].slice(0, 6))); await br.close(); srv.close(); }
process.exit(bad || errs.size ? 1 : 0);
