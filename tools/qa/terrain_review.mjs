// 지형 그림 검토 (LOOK): 스테이지마다 방 몇 곳을 같은 자리에서 찍고, 청크 굽는 시간을 잰다 — 고치기 전/후 트리를 나란히 보려고.
//   node tools/qa/terrain_review.mjs --out DIR [--root TREE] [--jobs s01:r1,s04:r2:12:9] [--stages s01,s02] [--vp fold_open] [--dpr 1]
//        [--tier medium|high|low] [--zoom 1] [--hud] [--ents] [--bake] [--mover] [--hero kael]
// 일감 = 스테이지:방[:타일x:타일y]. 자리를 안 주면 지형의 모서리(발판·벽 끝)가 가장 많이 보이는 설 자리를 고른다 (맵만 보고 정하므로 두 트리에서 같다).
// --stages 는 스테이지마다 r1 과 발판이 가장 많은 방 하나. --hud 가 없으면 HUD·터치 버튼을 숨긴다. --ents 가 없으면 적을 치운다.
// --bake: 그림 대신 그 방의 모든 청크를 다시 굽는 시간(ms, 5번 중앙값)을 잰다.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { openEnv, startStatic, ROOT } from './lib/server.mjs';
import { freeze } from './lib/step.mjs';
import { VIEWPORTS } from './lib/viewports.mjs';
import { parseFlags, list } from './lib/report.mjs';

const args = parseFlags();
const root = path.resolve(String(args.root ?? ROOT)), out = String(args.out ?? '/tmp/claude-0/qa/terrain');
fs.mkdirSync(out, { recursive: true });
const { STAGES } = await import(pathToFileURL(path.join(ROOT, 'src/data/stages.js')).href);
const count = (o) => (o.map || o.tiles || []).join('').split('').filter((c) => c === '-' || c === '=').length;
const auto = (id) => {
  const R = STAGES[id].rooms, rest = Object.keys(R).filter((k) => k !== 'r1' && k !== 'boss');
  rest.sort((a, b) => count(R[b]) - count(R[a]) || a.localeCompare(b));
  return [`${id}:r1`, `${id}:${rest[0]}`];
};
const jobs = args.jobs ? list(args.jobs, []) : list(args.stages, Object.keys(STAGES).filter((k) => /^s\d\d$/.test(k))).flatMap(auto);
const V = VIEWPORTS[String(args.vp ?? 'fold_open')];
const vp = { ...V.context, deviceScaleFactor: Number(args.dpr ?? 1) };
const env = await openEnv();
const own = root === ROOT ? null : await startStatic(root, { brotli: false });
const s = await env.page(vp, 'index.html?scene=stage&stage=s01' + (args.hero ? `&char=${args.hero}` : ''), { settings: { quality: String(args.tier ?? 'medium') }, ...(own ? { origin: own.origin } : {}) });
const page = s.page;
await page.waitForFunction(() => window.__game?.world?.player, null, { timeout: 60000 });
await freeze(page);
const rows = [];
for (const j of jobs) {
  const [stage, room, tx, ty] = j.split(':');
  try {
    await page.evaluate(({ stage, room }) => window.__game.go('stage', { stageId: stage, roomId: room }, { fade: false }), { stage, room });
    for (let i = 0; i < 80; i++) {
      const ok = await page.evaluate((st) => { window.__qaStep(1, false); const w = window.__game.world; return !!w?.player && w.stageId === st && !!w.bg; }, stage);
      if (ok && i > 4) break;
      await page.waitForTimeout(80);
    }
    for (let i = 0; i < 100; i++) {   // 텍스처·원경이 다 온 뒤에 굽게
      if (await page.evaluate(async () => { const w = window.__game.world, { assets } = await import('/src/core/assets.js'); return [w.stage.tex, w.stage.tex2, w.room.bg ?? w.stage.bg].every((k) => !k || !!assets.get(k)); })) break;
      await page.waitForTimeout(60);
    }
    const info = await page.evaluate(async ({ tx, ty, tier, zoom, hud, ents, bake, mover }) => {
      const g = window.__game, now = () => g.__qaRealNow();
      g.autoQualityOn = () => false; g._tier = tier; g.quality = tier; try { g.world.applyQuality(); } catch { /* */ }
      const pop = () => { for (let i = 0; i < 6 && /^(dialogue|bossIntro|story|document|companionJoin|tutorial)$/.test(g.top?.name ?? ''); i++) g.pop(); const w = g.world; if (w) { w.cutscene = false; w.inputLock = false; } };
      const w = g.world, m = w.map, p = w.player, S = 48, W = m.w, H = m.h, T = m.tiles;
      const sol = (x, y) => (x < 0 || x >= W || y >= H ? true : y < 0 ? false : [1, 2, 6].includes(T[y * W + x]) && true);
      const { T: K } = await import('/src/core/physics.js');
      const isS = (x, y) => { if (x < 0 || x >= W || y >= H) return true; if (y < 0) return false; const t = T[y * W + x]; return t === K.SOLID || t === K.BREAK; };
      const isO = (x, y) => x >= 0 && y >= 0 && x < W && y < H && T[y * W + x] === K.ONEWAY;
      void sol;
      if (bake) {
        const tr = w.tiles, all = [];
        for (let cy = 0; cy <= Math.floor((H - 1) / 16); cy++) for (let cx = 0; cx <= Math.floor((W - 1) / 16); cx++) all.push([cx, cy]);
        const runs = [], use = all.slice(0, 8);
        for (let r = 0; r < 6; r++) {
          tr.invalidate();
          const t0 = now();
          for (const [cx, cy] of use) { const c = tr.chunk(cx, cy); c.getContext('2d').getImageData(0, 0, 1, 1); }
          runs.push(now() - t0);
        }
        runs.shift(); runs.sort((a, b) => a - b);
        return { chunks: use.length, ms: +(runs[2] / use.length).toFixed(2), max: +(runs[4] / use.length).toFixed(2) };
      }
      let bx = Number(tx), by = Number(ty);
      if (!Number.isFinite(bx)) {
        let best = -1;
        for (let y = 4; y < H - 1; y++) for (let x = 6; x < W - 6; x++) {
          if (isS(x, y) || isS(x, y - 1) || !(isS(x, y + 1) || isO(x, y + 1))) continue;
          let sc = 0;
          for (let yy = Math.max(0, y - 9); yy < Math.min(H, y + 4); yy++) for (let xx = Math.max(1, x - 9); xx < Math.min(W - 1, x + 11); xx++) {
            if (isO(xx, yy)) sc += 1.2; else if (isS(xx, yy)) sc += (!isS(xx - 1, yy) ? 1 : 0) + (!isS(xx + 1, yy) ? 1 : 0) + (!isS(xx, yy + 1) ? 0.5 : 0) + (!isS(xx, yy - 1) ? 0.3 : 0);
          }
          if (sc > best + 1e-6) { best = sc; bx = x; by = y; }
        }
      }
      for (let k = 0; k < 10; k++) { pop(); window.__qaStep(3, false); }
      const clear = () => { if (!ents) for (const e of w.entities) if (e.isEnemy || e.kind === 'enemy' || e.kind === 'projectile' || e.kind === 'npc') e.dead = true; };
      const put = () => { p.x = bx * S + 24 - p.w / 2; p.y = (by + 1) * S - p.h; p.vx = 0; p.vy = 0; p.hp = p.maxHp; };
      p.buffs.invincible = 9999; put(); clear();
      w.camera.follow(p, 1 / 60, true);
      for (let k = 0; k < 40; k++) { pop(); clear(); window.__qaStep(1, false); }
      p.buffs.invincible = 0; p.iframes = 0; w.banner = null;
      w.tiles.invalidate();
      if (!hud) { w.hudHidden = true; const c = document.getElementById('tpadcv'); if (c) c.style.visibility = 'hidden'; }
      if (mover) { const W = w.constructor.prototype, o = W.drawPlatform; if (!o.__mv) { W.drawPlatform = function (c, q, cr) { if (!this.tiles?.edge?.mover?.(c, q, cr)) o.call(this, c, q, cr); }; W.drawPlatform.__mv = 1; } }
      if (zoom) { w.camera.zoomTarget = zoom; w.camera.zoom = zoom; w.camera.follow(p, 1 / 60, true); }
      window.__qaStep(1, true); window.__qaStep(1, true);
      return { at: [bx, by], room: w.roomId, tier: g._tier, zoom: +w.camera.zoom.toFixed(3) };
    }, { tx, ty, tier: String(args.tier ?? 'medium'), zoom: args.zoom ? Number(args.zoom) : 0, hud: !!args.hud, ents: !!args.ents, bake: !!args.bake, mover: !!args.mover });
    if (!args.bake) await page.screenshot({ path: path.join(out, `${stage}_${room}.png`) });
    rows.push({ stage, room, ...info });
    console.log(j, JSON.stringify(info));
  } catch (e) { console.log(j, 'ERR', String(e.message).split('\n')[0]); }
}
fs.writeFileSync(path.join(out, args.bake ? 'bake.json' : 'shots.json'), JSON.stringify({ root, errs: s.errs, rows }, null, 1));
console.log('errs', s.errs.length, s.errs.slice(0, 3).join(' | ').slice(0, 400));
await env.close(); await own?.close();
