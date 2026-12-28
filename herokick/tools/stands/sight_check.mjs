#!/usr/bin/env node
// tools/stands/sight_check.mjs: nothing may hide the ball. Owner gfx-stage.
//
//   node tools/stands/sight_check.mjs [pitches=all]
//
// In a real browser, per ground:
//   play   the three play views (follow.js) for both attack directions, the ball on a grid over the whole pitch at 0.2 m and 4 m, on the
//          tablet (1000 x 609) and on a phone (844 x 390): the line from the camera to the ball, to a player beside it and to the parts of
//          the pitch in the frame must not meet a stand, roof, screen or mast that is drawn in that frame.
//   free   a camera anywhere the shots may put it (|x| <= 40, |z| <= 30, y 0.3 .. 22, shots.js clampCamera), looking at the pitch: the same.
// First, in node: the plans (standplans.js) are consistent: runs meet the corners, rows agree, nothing stands on the pitch.
// Exit 0 pass, 1 fail, 2 could not run.
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { startServer } from '../serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const ALL = ['grass', 'dirt', 'beach', 'moon', 'ice', 'volcano', 'palace', 'desert', 'V3', 'V4', 'V5'];      // V3 V4 V5 = the grounds of the upper career leagues (venue.js groundPlan)
const FULL = { V3: [2500, 'kr3_mokpo'], V4: [8000, 'kr2_anyang'], V5: [30000, 'kr1_ulsan'] };
const list = !process.argv[2] || process.argv[2] === 'all' ? ALL : process.argv[2].split(',');
let bad = 0;
{
  const { PLANS, venuePlan } = await import('../../src/gfx/stage/standplans.js');
  const W = { S: 2, s: 1, A: 1, T: 2, D: 4, P: 4, _: 2 }, wide = (c) => [...c].reduce((n, x) => { if (!W[x]) throw new Error('letter ' + x); return n + W[x]; }, 0);
  const all = { ...PLANS, ...Object.fromEntries(['V2', 'V3', 'V4', 'V5', 'V6', 'V7'].map((t) => [t, venuePlan(t)])) };
  for (const [id, p] of Object.entries(all)) {
    const F = p.front, say = (m) => { bad++; console.log(`FAIL plan ${id}: ${m}`); };
    if (F.x < 26 || F.z < 16.5) say('the front line stands on the keep-out strip (26, 16.5)');
    for (const [i, r] of p.far.entries()) {
      const a = r.at, b = r.at + wide(r.cols), cx = F.x - F.r;
      if (p.corner && !r.freeL && Math.abs(a + cx) > 0.01) say(`far run ${i} starts at ${a}, the corner at ${-cx}`);
      if (p.corner && !r.freeR && Math.abs(b - cx) > 0.01) say(`far run ${i} ends at ${b}, the corner at ${cx}`);
      if (p.corner && r.rows !== p.corner.rows) say(`far run ${i} has ${r.rows} rows, the corner ${p.corner.rows}`);
    }
    if (p.end && p.corner && (Math.abs(wide(p.end.cols) / 2 - (F.z - F.r)) > 0.01 || p.end.rows !== p.corner.rows)) say(`the ends are ${wide(p.end.cols)} m and ${p.end.rows} rows, the corners want ${2 * (F.z - F.r)} m and ${p.corner.rows}`);
  }
  if (!bad) console.log(`ok   ${Object.keys(all).length} plans fit together`);
}
let playwright;
for (const p of ['playwright', '/opt/node22/lib/node_modules/playwright']) { try { playwright = createRequire(import.meta.url)(p); break; } catch { /* next */ } }
if (!playwright) { console.error('no playwright'); process.exit(2); }
const srv = await startServer({ port: 0, root: ROOT, quiet: true });
const br = await playwright.chromium.launch({ headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
try {
  const page = await br.newPage({ viewport: { width: 640, height: 360 } });
  await page.goto(`http://127.0.0.1:${srv.port}/index.html?scene=stagelab&quality=mid&pitch=${FULL[list[0]] ? 'grass' : list[0]}&mute=1`, { timeout: 120000 });
  await page.waitForFunction(() => window.__hk && window.__hk.stagelab && window.__hk.stage && window.__hk.stage.active, null, { timeout: 240000 });
  await page.evaluate(() => window.__hk.stagelab.pause(true));
  for (const pitch of list) {
    if (FULL[pitch]) await page.evaluate(async ([id, crowd, club]) => {
      const { getPitch } = await import('/src/data/index.js'), st = window.__hk.stage;
      await st.load({ pitch: getPitch('grass'), context: { mode: 'career', career: {}, venue: { tier: Number(id[1]), crowd, club } } });
      st._activate(st._loaded);
      if (!st.active.key.includes(id)) throw new Error(id + ' did not come: ' + st.active.key);
    }, [pitch, ...FULL[pitch]]);
    else await page.evaluate((x) => window.__hk.stagelab.show(x, { night: false }), pitch);
    const r = await page.evaluate(async () => {
      const THREE = await import('/src/gfx/three.js'), F = await import('/src/gfx/camera/follow.js');
      const arena = window.__hk.stage.active, st = arena.stands;
      if (!st) return { none: true };
      const solid = []; st.group.updateMatrixWorld(true); st.group.traverse((o) => { if (o.isMesh) solid.push(o); });
      arena.root.traverse((o) => { if (o.isMesh && /scoreboard|jumbo/i.test(o.name + ' ' + (o.parent ? o.parent.name : ''))) solid.push(o); });
      const cam = new THREE.PerspectiveCamera(44, 1000 / 609, 0.1, 400), ray = new THREE.Raycaster(), d = new THREE.Vector3(), t = new THREE.Vector3(), hits = [];
      let rays = 0;
      const line = (tag, x, y, z) => {
        t.set(x, y, z); const L = d.copy(t).sub(cam.position).length(); if (L < 0.5) return;
        t.project(cam); if (t.z > 1 || Math.abs(t.x) > 1 || Math.abs(t.y) > 1) return;
        ray.set(cam.position, d.normalize()); ray.near = 0; ray.far = L - 0.25; rays++;
        const h = ray.intersectObjects(solid.filter((o) => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; }), false)[0];
        if (h) hits.push(`${tag}: ${h.object.name || h.object.parent.name} hides (${x.toFixed(1)}, ${y}, ${z.toFixed(1)}) from (${cam.position.toArray().map((v) => v.toFixed(1))})`);
      };
      const ground = (tag) => {                      // the parts of the pitch in the frame
        for (const [nx, ny] of [[-0.7, -0.6], [0.7, -0.6], [0, -0.85], [-0.5, 0], [0.5, 0], [0, 0.35]]) {
          t.set(nx, ny, 0.5).unproject(cam).sub(cam.position).normalize(); if (t.y > -0.02) continue;
          const k = -cam.position.y / t.y, x = cam.position.x + t.x * k, z = cam.position.z + t.z * k;
          if (Math.abs(x) < 22 && Math.abs(z) < 15) line(tag, x, 0.05, z);
        }
      };
      const place = (pos, look, fov, aspect) => { cam.position.copy(pos); cam.fov = fov; cam.aspect = aspect; cam.lookAt(look); cam.updateProjectionMatrix(); cam.updateMatrixWorld(true); st.update(cam, null); };
      for (const [w, h] of [[1000, 609], [844, 390]]) for (const view of F.VIEW_IDS) for (const dir of [1, -1]) for (let x = -21; x <= 21; x += 6) for (let z = -14; z <= 14; z += 7) for (const y of [0.2, 4]) {
        const p = { id: 0, team: 0, x: x - dir * 0.8, y: 0, z, vx: 0, vz: 0, state: 'idle', yaw: 0 };
        const m = { ball: { x, y, z, vx: 0, vy: 0, vz: 0, owner: -1 }, players: [p], teams: [{ dir, human: 0, controlled: 0 }, { dir: -dir, human: -1, controlled: -1 }], phase: 'play', tick: 100 };
        const f = F.createFollow(view); f.snap(m, { aspect: w / h, preset: 0 });
        place(f.pos, f.look, f.fov, w / h);
        line(`play ${view}`, x, y, z); line(`play ${view}`, p.x, 1, p.z); ground(`play ${view}`);
      }
      const nPlay = rays, look = new THREE.Vector3(), pos = new THREE.Vector3();
      let s = 7; const R = () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff; };
      for (let i = 0; i < 420; i++) {
        pos.set(-40 + 80 * R(), 0.3 + 21.7 * R() * R(), -30 + 60 * R()); look.set(-20 + 40 * R(), 0.3 + 1.5 * R(), -13 + 26 * R());
        place(pos, look, 30 + 24 * R(), 1000 / 609); line('free', look.x, look.y, look.z); ground('free');
      }
      return { play: nPlay, free: rays - nPlay, hits: hits.length, first: hits.slice(0, 5) };
    });
    if (r.none) { console.log(`${pitch}: no stands`); bad++; continue; }
    bad += r.hits;
    console.log(`${r.hits ? 'FAIL' : 'ok  '} ${pitch}: ${r.play} lines in the play views, ${r.free} from free cameras, ${r.hits} hidden${r.first.length ? '\n  ' + r.first.join('\n  ') : ''}`);
  }
} catch (e) { console.error(String(e).slice(0, 600)); bad = -1; }
await br.close(); await srv.close();
process.exit(bad < 0 ? 2 : bad ? 1 : 0);
