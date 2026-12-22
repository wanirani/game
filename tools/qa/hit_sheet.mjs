// 타격 장면 시트 (타격감, owner: HIT): 기술마다 '첫 타격 틱'을 0 으로 두고 앞뒤 그림을 한 줄로 늘어놓는다 (실제 게임 화면을 잘라 냄).
// node tools/qa/hit_sheet.mjs --hero kael [--moves whip1,whip4,…|combo] [--frames -4,-2,-1,0,…] [--out f.jpg] [--root TREE]
//      [--enemy skeleton] [--stage s04] [--dx 0.5] [--crop 300x210] [--hp 1e7 | --kill] [--crit] [--boss] [--quality medium]
import path from 'node:path';
import fs from 'node:fs';
import { launchBrowser, startStatic } from './lib/server.mjs';
import { freeze } from './lib/step.mjs';
const argv = process.argv.slice(2);
const opt = (k, d) => { const i = argv.indexOf('--' + k), e = argv.find((a) => a.startsWith('--' + k + '=')); if (e) return e.slice(k.length + 3); return i >= 0 ? (argv[i + 1] && !/^--/.test(argv[i + 1]) ? argv[i + 1] : true) : d; };
const ROOT = path.resolve(String(opt('root', path.resolve(import.meta.dirname, '../..'))));
const char = String(opt('hero', 'kael')), stage = String(opt('stage', 's04'));
const o = {
  moves: String(opt('moves', 'combo')), frames: String(opt('frames', '-4,-2,-1,0,1,2,4,6,8,11,15,20')).split(',').map(Number), enemy: String(opt('enemy', 'skeleton')),
  dx: opt('dx', null) == null ? null : Number(opt('dx')), crop: String(opt('crop', '300x210')).split('x').map(Number), kill: !!opt('kill', false), crit: !!opt('crit', false), k: Number(opt('k', 1)), q: String(opt('quality', 'medium')), numbers: !!opt('numbers', false), boss: !!opt('boss', false),
};
const srv = await startStatic(ROOT, { brotli: false });
const browser = await launchBrowser(['--mute-audio']);
const page = await (await browser.newContext({ viewport: { width: 1000, height: 756 }, deviceScaleFactor: 2 })).newPage();
page.on('pageerror', (e) => console.log('PAGEERROR', e.message));
page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load/.test(m.text())) console.log('CONSOLE', m.text().slice(0, 200)); });
await page.goto(`${srv.origin}/index.html?scene=stage&stage=${stage}&char=${char}${opt('boss', false) ? '&room=boss' : ''}&nosw`);
await page.waitForFunction(() => window.__game?.world?.player, null, { timeout: 90000 });
await page.evaluate(async (q) => { const g = window.__game; g.autoQualityOn = () => false; g._tier = q; g.world.applyQuality?.(); window.__hero = await import('/src/render/hero.js'); window.__mv = (await import('/src/data/movesets.js')).MOVESETS; }, o.q);
const pop = () => page.evaluate(() => { const g = window.__game; for (let i = 0; i < 4 && /^(dialogue|bossIntro|story|document|companionJoin|tutorial)$/.test(g.top?.name ?? ''); i++) g.pop(); g.world.cutscene = false; g.world.inputLock = false; });
for (let k = 0; k < 120; k++) { await pop(); if (k > 5 && await page.evaluate((c) => Object.entries(window.__hero.puppetStatus()).some(([a, v]) => a.startsWith(c + '/') && v.state === 1), char)) break; await page.waitForTimeout(100); }
// 적 리그를 미리 굽는다
await page.evaluate((en) => { const w = window.__game.world, p = w.player; w.spawnEnemy(en, p.cx + 70, p.bottom - 2, { facing: -1 }); }, o.enemy);
for (let k = 0; k < 12; k++) { await pop(); await page.waitForTimeout(120); }
if (opt('boss', false)) { await page.evaluate(() => { const w = window.__game.world; if (!w.boss) w.startBoss?.(); }); for (let k = 0; k < 60; k++) { await pop(); await page.waitForTimeout(120); }
  console.log(JSON.stringify(await page.evaluate(() => { const w = window.__game.world, b = w.boss; try { w.reveal?.skip?.(); } catch { /* */ } w.reveal = null; if (b) { b.hidden = false; b.alpha = 1; } return { cls: b?.constructor?.name, st: b?.state, hidden: b?.hidden, alpha: b?.alpha, x: b?.cx, b: b?.bottom, px: w.player.cx, top: window.__game.top?.name, boxes: (b?.hurtboxes?.() ?? []).length, parts: (b?.hitParts?.() ?? []).length }; })));
  for (let k = 0; k < 10; k++) { await pop(); await page.waitForTimeout(120); } }
await freeze(page);
const url = await page.evaluate((o) => {
  const g = window.__game, w = g.world, p = w.player, M = window.__mv[p.stats.weaponType ?? p.ch.weaponType];
  if (!o.numbers) for (const k of ['dmg', 'callout', 'text']) w.fx[k] = () => null;
  const popS = () => { for (let k = 0; k < 4 && /^(dialogue|bossIntro|story|document|companionJoin|tutorial)$/.test(g.top?.name ?? ''); k++) g.pop(); w.cutscene = false; w.inputLock = false; };
  const all = { ...Object.fromEntries([...M.ground, ...M.air].map((m) => [m.id, [m, M.air.includes(m) ? 'air' : 'ground']])), [M.up?.id]: [M.up, 'up'], [M.down?.id]: [M.down, 'down'], [M.crouch?.id]: [M.crouch, 'ground'], [M.dash?.id]: [M.dash, 'ground'], [M.charge?.id]: [M.charge, 'ground'] };
  const ids = o.moves === 'combo' ? M.ground.map((m) => m.id) : o.moves === 'all' ? Object.keys(all) : o.moves.split(',');
  const [CW, CH] = o.crop, S = 1, F = o.frames, back = 8;
  const cv = document.createElement('canvas'); cv.width = CW * F.length; cv.height = CH * ids.length; const oc = cv.getContext('2d');
  oc.font = 'bold 14px sans-serif';
  w.entities = w.entities.filter((e) => e === p || !(e.kind === 'enemy' || e.kind === 'projectile'));
  p.x += 190; for (let i = 0; i < 90; i++) { popS(); window.__qaStep(1, false); }
  const x0 = p.cx, floor = p.bottom;
  ids.forEach((id, row) => {
    const [mv, kind] = all[id], air = kind === 'air' || kind === 'down', b = mv.box ?? { x: 0, w: 160, y: -70, h: 30 };
    w.entities = w.entities.filter((e) => e === p || !(e.kind === 'enemy' || e.kind === 'projectile'));
    for (let i = 0; i < 40; i++) { p.move = null; p.vx = 0; popS(); window.__qaStep(1, false); }
    p.x += x0 - p.cx; p.y += floor - (air ? 95 : 0) - p.bottom; p.vx = p.vy = 0; p.facing = 1; p.hp = 1e6; p.iframes = 0; p.blinkT = 0; p.onGround = !air; p.stats.crit = o.crit ? 100 : 0;
    for (let i = 0; i < 2; i++) { popS(); window.__qaStep(1, false); }
    const dx = kind === 'down' ? b.x + b.w * 0.55 : o.dx != null ? Math.max(30, b.x + b.w * o.dx) : 66;
    let e = null;
    if (o.boss) { e = w.boss; e.think = () => {}; e.harmless = true; e.invuln = false; e.dead = false; if (!w.entities.includes(e)) w.entities.push(e); e.facing = -1; const hb = (e.hitParts?.() ?? e.hurtboxes?.() ?? []).filter((q) => q && !q.off).sort((a, c) => c.y + c.h - a.y - a.h)[0] ?? e; p.x += hb.x - 45 - p.cx; }
    else e = w.spawnEnemy(o.enemy, p.cx + dx, floor - 2, { facing: -1 }); e.ai = { update() {}, init() {} }; e.harmless = true;
    e.hp = e.maxHp = o.kill ? 1 : 1e7; if (!o.boss) e.x += p.cx + dx - e.cx; else e.stats.maxHp = 1e7; const hp0 = e.hp;
    p.startMove(w, mv, kind);
    const shots = []; let hit = -1;
    const snap = () => { const c = document.createElement('canvas'); c.width = CW; c.height = CH; const cam = w.camera, z = (cam.zoom || 1) * g.scale, sc = CW / 300 / (z) ; const px = ((o.boss ? p.cx + 60 : x0 + 45) - cam.x) * z, py = (floor - cam.y) * z; const sw = 300 * z * o.k, sh = CH / CW * sw; c.getContext('2d').drawImage(g.canvas, px - sw / 2, py - sh * 0.86, sw, sh, 0, 0, CW, CH); return c; };
    for (let i = 0; i < 90; i++) { popS(); if (air && hit < 0 && !(mv.vy > 0)) p.vy = Math.min(p.vy, 0); if (air && hit < 0 && kind === 'air') p.vy = -20; window.__qaStep(1, true); shots.push(snap()); if (hit < 0 && (e.hp < hp0 || e.dying > 0)) hit = i; if (hit >= 0 && i >= hit + F[F.length - 1]) break; }
    F.forEach((f, c) => { const s = shots[(hit < 0 ? 0 : hit) + f]; if (s) oc.drawImage(s, c * CW, row * CH); oc.fillStyle = f === 0 ? '#ff5' : '#fff'; oc.fillText(`${id} ${f >= 0 ? '+' : ''}${f}`, c * CW + 5, row * CH + 15); oc.strokeStyle = '#555'; oc.strokeRect(c * CW, row * CH, CW, CH); });
    if (hit < 0) { oc.fillStyle = '#f55'; oc.fillText('NO HIT', 5, row * CH + 34); }
  });
  return cv.toDataURL('image/jpeg', 0.88);
}, o);
const out = String(opt('out', `/tmp/claude-0/up2d/hit/sheet_${char}.jpg`));
fs.writeFileSync(out, Buffer.from(url.split(',')[1], 'base64')); console.log(out);
await browser.close(); await srv.close();
