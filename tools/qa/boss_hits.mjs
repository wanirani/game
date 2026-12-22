// 보스가 실제로 주는 피해의 종류 (owner: FIX4-RULES) — 장마다 보스전을 그리지 않고 빨리 돌리며 영웅이 맞은 공격을 모두 적는다: type(phys|mag) · 속성 · 배율 · 갈래.
//   node tools/qa/boss_hits.mjs [--stages s11,s12] [--secs 60] [--hero lia] [--diff normal]
//   왜: tools/balance.mjs 의 bossTakenMag 는 '같은 한 방이 마법이라면' 의 값이다. 8장 뒤의 보스에게 마법(type 'mag') 공격이 정말 있는지 이것으로 본다.
import path from 'node:path';
import { launchBrowser, startStatic } from './lib/server.mjs';
const argv = process.argv.slice(2), opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
const srv = await startStatic(path.resolve(String(opt('root', path.resolve(import.meta.dirname, '../..')))), { brotli: false }), browser = await launchBrowser(['--mute-audio']);
const SECS = Number(opt('secs', 60)), hero = opt('hero', 'lia'), diff = opt('diff', 'normal');
async function one(stage) {
  const ctx = await browser.newContext({ viewport: { width: 960, height: 540 } }), page = await ctx.newPage(), errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  await page.goto(`${srv.origin}/index.html?scene=stage&stage=${stage}&room=boss&char=${hero}&diff=${diff}&nosw`);
  await page.waitForFunction(() => { const g = window.__game; return !!g?.world?.player && g.scenesReady !== false && !g.fade?.dir; }, null, { timeout: 90000, polling: 100 });
  const r = await page.evaluate(async ({ SECS }) => {
    const g = window.__game; g._pageHidden = true; const w = g.world, p = w.player;
    const pop = () => { for (let k = 0; k < 6 && g.top?.name !== 'stage'; k++) g.pop(); w.cutscene = false; w.inputLock = false; };
    pop();
    for (let i = 0; i < 30; i++) { g.tick(1 / 60); pop(); }
    { const L = await import('/src/game/bosses/lazy.js'); await L.loadBoss(w.room?.bossId ?? w.stage.boss); }
    if (!w.boss && w.arenaX !== undefined) { p.x = w.arenaX + 100; w.startBoss(); }
    for (let i = 0; i < 600 && !(w.boss && w.bossActive); i++) { g.tick(1 / 60); pop(); if (i % 60 === 59) await new Promise((f) => setTimeout(f, 30)); }
    w.reveal?.finish?.(true); const SM = (await import('/src/game/player.js')).spellMul ?? null;   // 이 공격에 걸리는 보스 술법 배율 (data/bosses_*.js spell)
    const b = w.boss; if (!b) return { err: 'no boss' };
    const seen = {}, th = p.takeHit;
    p.takeHit = function (d, atk, ww, info) {
      const own = atk.owner === b || atk.owner?.owner === b || atk.owner?.kind === 'boss';
      const k = `${own ? '' : 'foe '}${atk.type ?? 'phys'}|${atk.element ?? '-'}|${(atk.tags ?? []).join('+') || 'swing'}|mv ${atk.mv}${SM ? ' × ' + SM(atk) : ''}`;
      (seen[k] ??= { n: 0 }).n++; p.hp = p.stats.hp; this.hurtT = 0; return false;
    };
    const A = () => w.arena ?? { x0: 0, x1: w.map.pxW };
    for (let f = 0; f < SECS * 60; f++) {
      if (f % 600 === 0) { const q = [1, 0.7, 0.45, 0.3, 0.18, 0.1][Math.min(5, Math.floor(f / (SECS * 10)))]; b.hp = Math.min(b.hp, b.stats.maxHp * q); try { b.takeHit?.(1, { team: 'player', owner: p, stats: p.stats, mv: 0 }, w, { x: b.cx, y: b.cy }); } catch { /* */ } }
      if (f % 90 === 0) { const a = A(); p.x = Math.max(a.x0 + 60, Math.min(a.x1 - 90, b.cx + (f % 180 ? 70 : -200))); p.vy = 0; }
      p.iframes = 0; p.hp = p.stats.hp; w.hitstop = 0; g.tick(1 / 60); pop();
      if (f % 300 === 0) await new Promise((r2) => setTimeout(r2, 0));
      if (b.dying > 0 || b.dead) break;
    }
    return { id: b.id, phase: b.phase, statsMag: b.stats.mag ?? null, atk: b.stats.atk, seen };
  }, { SECS });
  await ctx.close(); return { stage, ...r, errs };
}
const L = String(opt('stages', 's08,s09,s10,s11,s12,s13,s14,s15,s16,s17,s18,s19,s20,s21,s22,s23,s24,s25')).split(',');
let mag = 0;
const work = async () => { while (L.length) { const r = await one(L.shift()); const K = Object.entries(r.seen ?? {}), m = K.filter(([k]) => k.startsWith('mag')); mag += m.length; console.log(r.stage, r.id, r.err ?? `페이즈 ${r.phase} · 맞은 공격 ${K.reduce((a, [, v]) => a + v.n, 0)}번 ${K.length}갈래 · 보스 마법(type mag) ${m.length}갈래 · stats.mag ${r.statsMag}`, r.errs.length ? 'ERR ' + r.errs[0] : ''); if (argv.includes('--rows')) for (const [k, v] of K.sort()) console.log('     ', k, '×' + v.n); } };
await Promise.all([work(), work()]);
await browser.close(); await srv.close(); process.exit(0);
