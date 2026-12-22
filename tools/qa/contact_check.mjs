// 접촉 검사 (타격감, owner: HIT): 근접 기술의 '첫 타격 틱'과 그 뒤 히트스톱 내내, 그려진 무기(칼날·궤적·찌르기 빛·채찍 끈·발)가
// 맞은 적의 몸에 닿아 있는지 px 로 잰다. 판정이 아니라 그림을 잰다 — 0 = 겹침, 숫자 = 가장 가까운 거리 (논리 px).
// node tools/qa/contact_check.mjs [--heroes kael,bran,…] [--root TREE] [--json FILE] [--max 12] [--jobs 2]
//   near = 적이 판정 상자 가운데쯤, far = 판정 끝에 겨우 걸친 자리. solid = 무기 실물만(칼날·끈·발), any = 궤적·섬광 포함
//   hold = 히트스톱이 끝날 때까지의 최댓값(any). prog = 첫 타격 틱의 휘두르기 진행(ph.u)
// 끝 코드: near any·hold 가 --max 를 넘는 기술이 하나라도 있으면 1. 좌표는 render/hero.js 의 HERO_PROBE 가 낸다.
import path from 'node:path';
import fs from 'node:fs';
import { launchBrowser, startStatic } from './lib/server.mjs';
import { freeze } from './lib/step.mjs';

const argv = process.argv.slice(2);
const opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
const ROOT = path.resolve(String(opt('root', path.resolve(import.meta.dirname, '../..'))));
const HEROES = String(opt('heroes', 'kael,sera,bran,lia,azel,isolde')).split(',');
const MAX = Number(opt('max', 12)), JOBS = Number(opt('jobs', 2));
const srv = await startStatic(ROOT, { brotli: false });
const browser = await launchBrowser(['--mute-audio']);

async function runHero(char) {
  const ctx = await browser.newContext({ viewport: { width: 1000, height: 756 } });
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  await page.goto(`${srv.origin}/index.html?scene=stage&stage=s04&char=${char}&nosw`);
  await page.waitForFunction(() => window.__game?.world?.player, null, { timeout: 90000 });
  await page.evaluate(async () => {
    const g = window.__game; g.autoQualityOn = () => false; g._tier = 'medium'; g.world.applyQuality?.();
    window.__hero = await import('/src/render/hero.js');
    window.__mv = (await import('/src/data/movesets.js')).MOVESETS;
  });
  for (let k = 0; k < 160; k++) {
    const ok = await page.evaluate((char) => {
      const g = window.__game;
      for (let i = 0; i < 4 && /^(dialogue|bossIntro|story|document|companionJoin|tutorial)$/.test(g.top?.name ?? ''); i++) g.pop();
      if (g.world) { g.world.cutscene = false; g.world.inputLock = false; }
      return Object.entries(window.__hero.puppetStatus()).some(([k2, v]) => k2.startsWith(char + '/') && v.state === 1);
    }, char);
    if (ok && k > 5) break;
    await page.waitForTimeout(100);
  }
  await freeze(page);
  const rows = await page.evaluate(() => {
    const g = window.__game, w = g.world, p = w.player, PR = window.__hero.HERO_PROBE;
    const cv = document.createElement('canvas'); cv.width = 64; cv.height = 64; const oc = cv.getContext('2d');
    for (const k of ['dmg', 'callout', 'text']) w.fx[k] = () => null;
    const pop = () => { for (let k = 0; k < 4 && /^(dialogue|bossIntro|story|document|companionJoin|tutorial)$/.test(g.top?.name ?? ''); k++) g.pop(); w.cutscene = false; w.inputLock = false; };
    const step = () => { window.__qaStep(1, false); pop(); };
    const clear = () => { for (const e of w.entities) if (e !== p && (e.kind === 'enemy' || e.kind === 'projectile' || e.kind === 'prop')) e.dead = true; w.entities = w.entities.filter((e) => e === p || !e.dead); };
    clear(); for (let i = 0; i < 30; i++) step();
    // 넓은 평지 찾기
    const x0 = p.cx, floor = p.bottom;
    const inside = (P, x, y) => { let c = false; for (let i = 0, j = P.length - 2; i < P.length; j = i, i += 2) { const xi = P[i], yi = P[i + 1], xj = P[j], yj = P[j + 1]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; };
    const segRect = (ax, ay, bx, by, R) => { let m = 1e9; const n = Math.max(2, Math.ceil(Math.hypot(bx - ax, by - ay) / 2)); for (let i = 0; i <= n; i++) { const x = ax + (bx - ax) * i / n, y = ay + (by - ay) * i / n; m = Math.min(m, Math.hypot(Math.max(R.x - x, 0, x - R.x - R.w), Math.max(R.y - y, 0, y - R.y - R.h))); } return m; };
    const dist = (it, R) => {
      const P = it.pts; let m = 1e9;
      for (let i = 0; i + 3 < P.length; i += 2) m = Math.min(m, segRect(P[i], P[i + 1], P[i + 2], P[i + 3], R));
      if ((it.kind === 'trail' || it.kind === 'spin') && inside(P, R.x + R.w / 2, R.y + R.h / 2)) m = 0;
      return m;
    };
    const measure = (e) => {
      PR.on = true; PR.list.length = 0;
      try { window.__hero.drawHero(oc, p, w, {}); } finally { PR.on = false; }
      const R = e.hurtbox ? e.hurtbox() : e; let solid = 1e9, any = 1e9;
      for (const it of PR.list) { const d = dist(it, R); any = Math.min(any, d); if (/blade|lash|foot/.test(it.kind)) solid = Math.min(solid, d); }
      return { solid, any, ph: PR.ph, u: PR.u };
    };
    const run = (mv, kind, far) => {
      clear();
      for (let i = 0; i < 4; i++) { p.move = null; p.vx = 0; step(); }
      const air = kind === 'air' || kind === 'down', b = mv.box, h0 = mv.hit[0];
      p.x += x0 - p.cx; p.y += floor - (air ? 150 : 0) - p.bottom; p.vx = 0; p.vy = 0; p.facing = 1; p.hp = 1e6; p.iframes = 1; p.onGround = !air; p.stats.crit = 0;
      const e = w.spawnEnemy('skeleton', p.cx + 60, floor - 2, { facing: -1 });
      e.hp = e.maxHp = 1e8; e.ai = { update() {}, init() {} }; e.noGravity = true; e.stun = 0;
      const spin = /spin|nova/.test(mv.anim) || mv.nova || b.x < -40;
      const drift = (mv.lunge ?? 0) * h0 * 0.85 * (air ? 0.6 : 1) + (mv.vx ?? 0) * h0;
      let dx = far ? b.x + b.w + e.w / 2 - 12 : spin ? (b.x + b.w) * 0.55 : Math.max(kind === 'up' ? 30 : 42, b.x + b.w * 0.5);
      if (kind === 'down') dx = b.x + b.w * 0.55;
      p.startMove(w, mv, kind);
      const place = () => {
        const cx = p.cx + dx; e.x += cx - e.cx; e.vx = e.vy = 0;
        const by = kind === 'down' ? p.bottom + b.y + b.h + e.h - 14 : kind === 'air' ? p.bottom + b.y + b.h / 2 + e.h / 2 : floor;
        e.y += by - e.bottom;
      };
      const hp0 = e.hp;
      for (let i = 0; i < 70; i++) {
        place(); if (air && !(mv.vy > 0)) p.vy = 0;
        const t0 = p.moveT;
        step();
        if (e.hp < hp0) {
          const t = p.moveT * p.atkSpeedMul, m = measure(e); let hold = m.any, holdS = m.solid, n = 0;
          while (w.hitstop > 0 && n < 40) { step(); n++; if (w.hitstop > 0) { const q = measure(e); hold = Math.max(hold, q.any); holdS = Math.max(holdS, q.solid); } }
          const r = { late: Math.round((t - h0) * 60 * 10) / 10, solid: m.solid, any: m.any, hold, holdS, ph: m.ph, u: m.u, n };
          p.move = null; return r;
        }
        measure(e);   // 매 틱 그린다 (게임과 같게: 잔상·붙잡은 자세가 앞 프레임을 본다)
        if (!p.move && i > 2) return { miss: `기술이 끝남 (${i}틱, t ${t0.toFixed(3)})` };
      }
      return { miss: '안 맞음' };
    };
    const M = window.__mv[p.stats.weaponType ?? p.ch.weaponType], out = [];
    const L = [...M.ground.map((m) => [m, 'ground']), ...M.air.map((m) => [m, 'air']), [M.up, 'up'], [M.down, 'down'], [M.crouch, 'ground'], [M.dash, 'ground'], [M.charge, 'ground']];
    for (const [m, k] of L) {
      if (!m?.box || m.pillar || m.nova) { out.push({ id: m?.id, skip: 1 }); continue; }
      out.push({ id: m.id, kind: k, near: run(m, k, false), far: k === 'up' || k === 'down' ? null : run(m, k, true) });
    }
    return out;
  });
  await ctx.close();
  return { char, rows, errs };
}
const res = {}; const queue = [...HEROES];
await Promise.all(Array.from({ length: JOBS }, async () => { while (queue.length) { const h = queue.shift(); try { res[h] = await runHero(h); } catch (e) { res[h] = { char: h, rows: [], errs: [String(e.message).slice(0, 300)] }; } } }));
await browser.close(); await srv.close();
let bad = 0, n = 0; const f = (v) => (v == null ? '-' : v > 1e6 ? 'none' : v.toFixed(0)).padStart(5);
console.log('hero   move       |  near: solid   any  hold  ph   u  |  far: solid   any  hold');
for (const h of HEROES) for (const r of res[h].rows) {
  if (r.skip) continue;
  n++; const a = r.near, b = r.far; const ng = !!a.miss || a.any > MAX || a.hold > MAX; if (ng) bad++;
  console.log(h.padEnd(7) + r.id.padEnd(10), ' |', a.miss ? a.miss : `     ${f(a.solid)} ${f(a.any)} ${f(a.hold)}   ${a.ph} ${a.u.toFixed(2)} `, '|', !b ? '' : b.miss ? b.miss : `    ${f(b.solid)} ${f(b.any)} ${f(b.hold)}`, ng ? ' NG' : '');
}
for (const h of HEROES) if (res[h].errs.length) console.log(h, 'ERR', res[h].errs.slice(0, 3).join(' | '));
console.log(`contact: ${n - bad}/${n} moves within ${MAX} px on the hit tick and through the hit-stop`);
if (opt('json')) fs.writeFileSync(opt('json'), JSON.stringify(res, null, 1));
process.exit(bad || HEROES.some((h) => res[h].errs.length) ? 1 : 0);
