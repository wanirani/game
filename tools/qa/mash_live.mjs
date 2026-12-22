// 산 적을 상대로 한 연타표 (owner: FIX4-VERIFY) — 진짜 게임(브라우저)에서 제 AI 로 움직이는 적 셋을 상대로 '공격만' 과 '대시+공격 번갈아 · 아무렇게나' 를 두드려 피해·대시 공격 몫·잃은 누름을 잰다.
//   node tools/qa/mash_live.mjs [--root TREE] [--heroes victor,lia] [--secs 12] [--seeds 2] [--rates 4,6,8] [--foes skeleton,zombie,armor_knight] [--json FILE] [--why]
//   --why: 공격이 나간 순간마다 앞(front)·등 뒤(back)의 가장 가까운 적까지 몸 사이 px, 누른 방향, 그 공격이 맞았나를 모아 빗나간 까닭을 센다
//   영웅은 가까운 적 쪽을 누르며 두드린다. 적·영웅의 HP 는 줄지 않는다(피해만 적는다). '묶임' = 다 놓고 1.5초 뒤에도 동작·대시·경직이 남은 판의 수 (0 이어야 한다)
import fs from 'node:fs';
import path from 'node:path';
import { launchBrowser, startStatic } from './lib/server.mjs';
import { freeze } from './lib/step.mjs';
const argv = process.argv.slice(2), opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
const ROOT = path.resolve(opt('root', path.resolve(import.meta.dirname, '../..')));
const o = { secs: +opt('secs', 12), seeds: +opt('seeds', 2), rates: opt('rates', '4,6,8').split(',').map(Number), foes: opt('foes', 'skeleton,zombie,armor_knight').split(','), why: argv.includes('--why') };
const srv = await startStatic(ROOT, { brotli: false }), browser = await launchBrowser(['--mute-audio']), all = [];
let bad = 0;
for (const char of opt('heroes', 'kael,sera,victor,bran,lia,azel,isolde').split(',')) {
  const page = await (await browser.newContext({ viewport: { width: 500, height: 300 } })).newPage();
  page.on('pageerror', (e) => { bad++; console.log('PAGEERROR', char, e.message); });
  await page.goto(`${srv.origin}/index.html?scene=stage&stage=s04&char=${char}&nosw`);
  await page.waitForFunction(() => window.__game?.world?.player, null, { timeout: 90000 });
  await freeze(page);
  const rows = await page.evaluate((o) => {
    const g = window.__game, p0 = g.world.player, real = Math.random, out = [];
    const rng = (s) => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    const popS = () => { for (let k = 0; k < 6 && /^(dialogue|bossIntro|story|document|companionJoin|tutorial|levelup|pause)$/.test(g.top?.name ?? ''); k++) g.pop(); g.world.cutscene = false; g.world.inputLock = false; };
    for (let i = 0; i < 60; i++) { popS(); window.__qaStep(1, false); }
    const X = p0.x + 190, Y = p0.bottom;
    const run = (pat, rate, seed) => {
      const w = g.world, p = w.player; Math.random = rng(seed * 991 + rate);
      w.entities = w.entities.filter((e) => e === p || !(e.kind === 'enemy' || e.kind === 'projectile'));
      p.x = X; p.y = Y - p.h; p.vx = p.vy = 0; p.move = null; p.facing = 1;
      let dmg = 0; const E = o.foes.map((id, i) => { const e = w.spawnEnemy(id, X + 110 + i * 70, Y - 2, { facing: -1 }); e.maxHp = e.hp = 1e9; const th = e.takeHit.bind(e); e.takeHit = (...a) => { const h = e.hp, r = th(...a); dmg += h - e.hp; if (h > e.hp) { if (cur) { cur.hit = 1; cur.dmg += h - e.hp; } if (!seen) { seen = 1; n.hit++; } } e.hp = 1e9; return r; }; return e; });
      const n = { all: 0, dash: 0, hit: 0 }; let seen = 1, cur = null; const log = []; const sm = p.startMove; let last = -9, gap = 99;
      p.startMove = function (ww, mv, kind) { if (mv) { n.all++; seen = 0; if (kind === 'dash') { n.dash++; gap = Math.min(gap, this.t - last); last = this.t; } } const r = sm.call(this, ww, mv, kind); if (mv && o.why) { const G = (d) => Math.min(999, ...E.filter((e) => (e.cx - this.cx) * d > 0).map((e) => Math.round(Math.abs(e.cx - this.cx) - e.w / 2 - this.w / 2))); cur = { id: mv.id, kind, ax: g.input.axisX * this.facing, front: G(this.facing), back: G(-this.facing), hit: 0, dmg: 0 }; log.push(cur); } return r; };
      const slots = pat === 'attack' ? rate : rate * 2, per = 60 / slots, rnd = rng(seed * 31 + rate * 7);
      const plan = Array.from({ length: Math.ceil(o.secs * slots) + 1 }, (_, i) => pat === 'attack' ? 'attack' : pat === 'turns' ? (i % 2 ? 'dash' : 'attack') : rnd() < 0.5 ? 'attack' : 'dash');
      for (let f = 0; f < o.secs * 60 + 90; f++) {
        const K = g.input.sources.key, rest = f >= o.secs * 60, i = Math.floor(f / per), on = !rest && f - i * per < per / 2;
        const t = E.reduce((a, e) => Math.abs(e.cx - p.cx) < Math.abs(a.cx - p.cx) ? e : a), dx = t.cx - p.cx;
        K.attack = on && plan[i] === 'attack'; K.dash = on && plan[i] === 'dash';
        K.right = !rest && dx > 30; K.left = !rest && dx < -30;
        p.hp = p.stats.hp; p.mp = 0; popS(); window.__qaStep(1, false);
      }
      const stuck = !!p.move || p.dashT > 0 || (p.hurtT ?? 0) > 1; delete p.startMove; if (p.startMove !== sm) p.startMove = sm;
      return { dmg, ...n, gap, stuck, log };
    };
    for (const pat of ['attack', 'turns', 'random']) for (const rate of o.rates) { let a = { dmg: 0, hit: 0, all: 0, dash: 0, gap: 99, stuck: 0, log: [] }; for (let s = 1; s <= o.seeds; s++) { const r = run(pat, rate, s); a.dmg += r.dmg; a.all += r.all; a.hit += r.hit; a.dash += r.dash; a.gap = Math.min(a.gap, r.gap); a.stuck += r.stuck; a.log.push(...r.log); } out.push({ pat, rate, ...a }); }
    Math.random = real; return out;
  }, o);
  const base = Object.fromEntries(rows.filter((r) => r.pat === 'attack').map((r) => [r.rate, r]));
  for (const r of rows) all.push({ char, ...r, ratio: r.dmg / base[r.rate].dmg });
  const c = (pat) => all.filter((r) => r.char === char && r.pat === pat).map((r) => `${r.ratio.toFixed(2)}(${Math.round((r.dash / r.all) * 100)}%)`).join(' ');
  const S = (pat, k) => rows.filter((r) => r.pat === pat).reduce((a, r) => a + r[k], 0), hs = (pat) => Math.round((S(pat, 'hit') / S(pat, 'all')) * 100) + '%', ph = (pat) => S(pat, 'dmg') / S(pat, 'hit');
  const mean = all.filter((r) => r.char === char && r.pat !== 'attack').reduce((a, r) => a + r.ratio, 0) / (o.rates.length * 2);
  console.log(char.padEnd(7), 'turns', c('turns'), '| random', c('random'), `| mean ${mean.toFixed(2)} | gap ${Math.min(...rows.map((r) => r.gap)).toFixed(2)} | stuck ${rows.reduce((a, r) => a + r.stuck, 0)} | 맞힌 몫 공격만 ${hs('attack')} 번갈아 ${hs('turns')} · 맞힌 한 번의 피해 배율 ${(ph('turns') / ph('attack')).toFixed(2)}`);
  if (o.why) for (const r of rows) {
    const m = {}; for (const l of r.log) { const k = l.id; (m[k] ??= { n: 0, miss: 0, back: 0, far: 0, dmg: 0 }).n++; m[k].dmg += l.dmg; if (!l.hit) { m[k].miss++; if (l.front > 900) m[k].back++; else m[k].far += l.front; } }
    console.log('  ', r.pat.padEnd(6), r.rate, Math.round(r.dmg), Object.entries(m).map(([k, v]) => `${k} ${v.n}번 빗${v.miss}(앞에 없음 ${v.back}, 나머지 평균 ${Math.round(v.far / Math.max(1, v.miss - v.back))}px) 피해 ${Math.round(v.dmg / v.n)}`).join(' · '));
  }
  await page.context().close();
}
if (opt('json', null)) fs.writeFileSync(opt('json'), JSON.stringify(all));
await browser.close(); await srv.close?.(); process.exit(bad ? 1 : 0);
