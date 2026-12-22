// 맞은 적이 빛에 가려지는가 (타격감): 기술마다 히트스톱의 각 프레임에서 '적 자신의 픽셀' 가운데 빛·무기·입자에 가린 몫(%)을 잰다.
// node tools/qa/hit_cover.mjs [--hero sera] [--moves st1,st3|combo|all] [--enemies skeleton,bat,golem] [--root TREE] [--cls id] [--json F] [--sheet F.jpg] [--quality medium] [--n 14] [--crit]
//   적 픽셀 = 같은 순간을 효과·영웅·투사체 없이 그린 그림과 적까지 뺀 그림의 차이. 가림 = 원래보다 60 넘게 밝아져 밝기 85% 이상이거나, 색이 평균 75 넘게 바뀜.
//   표: 0 = 첫 타격 틱, 뒤로 한 프레임씩. '정지' = 히트스톱 프레임 수. 끝 값 = 셋째 프레임(+2)부터 정지가 끝날 때까지의 최댓값 (기준 < 20)
import path from 'node:path';
import fs from 'node:fs';
import { launchBrowser, startStatic } from './lib/server.mjs';
import { freeze } from './lib/step.mjs';
const argv = process.argv.slice(2);
const opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? (argv[i + 1] && !/^--/.test(argv[i + 1]) ? argv[i + 1] : true) : d; };
const ROOT = path.resolve(String(opt('root', path.resolve(import.meta.dirname, '../..')))), char = String(opt('hero', 'sera')), cls = String(opt('cls', ''));
const o = { moves: String(opt('moves', 'combo')), enemies: String(opt('enemies', 'skeleton,bat')).split(','), N: Number(opt('n', 14)), sheet: opt('sheet', null), crit: !!opt('crit', false) };
const srv = await startStatic(ROOT, { brotli: false }), browser = await launchBrowser(['--mute-audio']);
const page = await (await browser.newContext({ viewport: { width: 1000, height: 756 } })).newPage();
page.on('pageerror', (e) => console.log('PAGEERROR', e.message));
await page.goto(`${srv.origin}/index.html?scene=stage&stage=${opt('stage', 's04')}&char=${char}&nosw`);
await page.waitForFunction(() => window.__game?.world?.player, null, { timeout: 90000 });
await page.evaluate(async ([q, cls]) => {
  const g = window.__game; g.autoQualityOn = () => false; g._tier = q; g.world.applyQuality?.(); window.__hero = await import('/src/render/hero.js'); window.__mv = (await import('/src/data/movesets.js')).MOVESETS;
  if (cls) { const pl = g.world.player; pl.hero.classId = cls; const st = await import('/src/game/stats.js'); pl.look = st.composeLook(pl.state, pl.hero); }
}, [String(opt('quality', 'medium')), cls]);
const pop = () => page.evaluate(() => { const g = window.__game; for (let i = 0; i < 4 && /^(dialogue|bossIntro|story|document|companionJoin|tutorial)$/.test(g.top?.name ?? ''); i++) g.pop(); g.world.cutscene = false; g.world.inputLock = false; });
for (let k = 0; k < 120; k++) { await pop(); if (k > 5 && await page.evaluate((c) => { try { window.__hero.drawHero(document.createElement('canvas').getContext('2d'), window.__game.world.player, window.__game.world, {}); } catch { /* */ } return Object.entries(window.__hero.puppetStatus()).some(([a, v]) => a.startsWith(c + '/') && v.state === 1); }, char)) break; await page.waitForTimeout(100); }
await page.evaluate((L) => { const w = window.__game.world, p = w.player; L.forEach((en, i) => w.spawnEnemy(en, p.cx + 70 + i * 30, p.bottom - 2, { facing: -1 })); }, o.enemies);
for (let k = 0; k < 14; k++) { await pop(); await page.waitForTimeout(120); }
await freeze(page);
const res = await page.evaluate((o) => {
  const g = window.__game, w = g.world, p = w.player, M = window.__mv[p.stats.weaponType ?? p.ch.weaponType];
  for (const k of ['dmg', 'callout', 'text']) w.fx[k] = () => null;
  const popS = () => { for (let k = 0; k < 4 && /^(dialogue|bossIntro|story|document|companionJoin|tutorial)$/.test(g.top?.name ?? ''); k++) g.pop(); w.cutscene = false; w.inputLock = false; };
  const all = { ...Object.fromEntries([...M.ground, ...M.air].map((m) => [m.id, [m, M.air.includes(m) ? 'air' : 'ground']])) };
  for (const [k, kd] of [['up', 'up'], ['down', 'down'], ['crouch', 'ground'], ['dash', 'ground'], ['charge', 'ground']]) if (M[k]) all[M[k].id] = [M[k], kd];
  const ids = o.moves === 'combo' ? M.ground.map((m) => m.id) : o.moves === 'all' ? Object.keys(all) : o.moves === 'fin' ? Object.keys(all).filter((k) => all[k][0].finisher) : o.moves.split(',');
  w.entities = w.entities.filter((e) => e === p || !(e.kind === 'enemy' || e.kind === 'projectile'));
  p.x += 190; for (let i = 0; i < 90; i++) { popS(); window.__qaStep(1, false); }
  const x0 = p.cx, floor = p.bottom, rows = [], tiles = [];
  const S = document.createElement('canvas'), sc = S.getContext('2d', { willReadFrequently: true });
  const grab = (R) => { S.width = R.w; S.height = R.h; sc.drawImage(g.canvas, R.x, R.y, R.w, R.h, 0, 0, R.w, R.h); return sc.getImageData(0, 0, R.w, R.h).data; };
  const rnd = () => g.__qaRender.call(g);
  for (const en of o.enemies) for (const id of ids) {
    const [mv, kind] = all[id], air = kind === 'air' || kind === 'down', b = mv.box ?? { x: 0, w: 160, y: -70, h: 30 };
    w.entities = w.entities.filter((e) => e === p || !(e.kind === 'enemy' || e.kind === 'projectile')); w.fx.list.length = 0;
    for (let i = 0; i < 40; i++) { p.move = null; p.vx = 0; popS(); window.__qaStep(1, false); }
    p.x += x0 - p.cx; p.y += floor - (air ? 95 : 0) - p.bottom; p.vx = p.vy = 0; p.facing = 1; p.hp = 1e6; p.iframes = 0; p.blinkT = 0; p.onGround = !air; p.stats.crit = o.crit ? 100 : 0;
    for (let i = 0; i < 2; i++) { popS(); window.__qaStep(1, false); }
    const dx = kind === 'down' ? b.x + b.w * 0.55 : 66, e = w.spawnEnemy(en, p.cx + dx, floor - 2, { facing: -1 }), fly = !!(e.def?.fly || e.noGravity);
    e.ai = { update() {}, init() {} }; e.harmless = true; e.hp = e.maxHp = 1e7; e.x += p.cx + dx - e.cx; if (fly) e.y = floor - 62 - e.h / 2;
    const hp0 = e.hp; p.startMove(w, mv, kind);
    const r = { en, id, cover: [], stop: 0, px: 0 }; let hit = -1;
    for (let i = 0; i < 110; i++) {
      popS(); if (air && hit < 0 && !(mv.vy > 0)) p.vy = kind === 'air' ? -20 : Math.min(p.vy, 0);
      window.__qaStep(1, true);
      if (hit < 0 && e.hp < hp0) hit = i;
      if (hit < 0) continue;
      if (i - hit >= o.N) break;
      if (w.hitstop > 0) r.stop = i - hit + 1;
      const cam = w.camera, z = (cam.zoom || 1) * g.scale, R = { x: Math.round((e.cx - cam.x) * z - 75 * z), y: Math.round((e.cy - cam.y) * z - 75 * z), w: Math.round(150 * z), h: Math.round(150 * z) };
      const A = grab(R); if (o.sheet) { const t = document.createElement('canvas'); t.width = R.w; t.height = R.h; t.getContext('2d').drawImage(S, 0, 0); tiles.push([t, `${en} ${id} +${i - hit}`, rows.length, i - hit]); }
      const L = w.entities, F = w.fx.list, ov = w.overlays; w.overlays = [];
      w.entities = L.filter((q) => q !== p && q.kind !== 'projectile'); w.fx.list = []; rnd(); const B = grab(R);
      w.entities = w.entities.filter((q) => q !== e); rnd(); const C = grab(R);
      w.entities = L; w.fx.list = F; w.overlays = ov;
      let n = 0, h = 0;
      for (let k = 0; k < A.length; k += 4) {
        if (Math.abs(B[k] - C[k]) + Math.abs(B[k + 1] - C[k + 1]) + Math.abs(B[k + 2] - C[k + 2]) < 30) continue;
        n++;
        const la = 0.2126 * A[k] + 0.7152 * A[k + 1] + 0.0722 * A[k + 2], lb = 0.2126 * B[k] + 0.7152 * B[k + 1] + 0.0722 * B[k + 2];
        if ((la > 217 && la - lb > 60) || Math.abs(A[k] - B[k]) + Math.abs(A[k + 1] - B[k + 1]) + Math.abs(A[k + 2] - B[k + 2]) > 225) h++;
      }
      r.px = Math.max(r.px, n); r.cover.push(n > 20 ? Math.round((h / n) * 100) : null);
    }
    r.max = Math.max(0, ...r.cover.slice(2, Math.max(3, r.stop)));
    rows.push(r);
  }
  let sheet = null;
  if (o.sheet && tiles.length) { const W = 170, c = document.createElement('canvas'); c.width = W * o.N; c.height = W * rows.length; const x = c.getContext('2d'); x.font = 'bold 12px sans-serif'; for (const [t, l, row, col] of tiles) { x.drawImage(t, col * W, row * W, W, W); x.fillStyle = '#ff5'; x.fillText(l, col * W + 4, row * W + 14); } sheet = c.toDataURL('image/jpeg', 0.88); }
  return { rows, sheet };
}, o);
for (const r of res.rows) console.log(`${char.padEnd(7)} ${r.en.padEnd(10)} ${r.id.padEnd(9)} 정지 ${String(r.stop).padStart(2)}f  ${r.cover.map((v) => String(v ?? '-').padStart(3)).join(' ')}   최대(+2~정지) ${r.cover.length ? r.max : 'NO HIT'}${r.max >= 20 ? ' ✗' : ''}`);
if (o.sheet && res.sheet) fs.writeFileSync(String(o.sheet), Buffer.from(res.sheet.split(',')[1], 'base64'));
if (opt('json', null)) fs.writeFileSync(String(opt('json')), JSON.stringify(res.rows));
await browser.close(); await srv.close?.();
process.exit(res.rows.some((r) => r.max >= 20) ? 1 : 0);
