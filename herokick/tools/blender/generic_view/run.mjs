// tools/blender/generic_view/run.mjs — 일반 선수의 몸(assets/chars/generic.glb)을 게임의 코드로 세워 재고 찍는다. 담당 tools.
//   NODE_PATH=$(npm root -g) node tools/blender/generic_view/run.mjs [--out .work/generic_body] [--root <폴더>] [묶음 …]
//   묶음: numbers(재기만) · body · head · hair · band · normal · slim · big · line · atlas. 안 적으면 모두.
// PASS 는 "깨지지 않았다"는 뜻일 뿐이니 찍은 그림은 사람이 연다.

import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const args = process.argv.slice(2);
const opt = (name, def) => { const i = args.indexOf(name); return i < 0 ? def : args.splice(i, 2)[1]; };
const ROOT = path.resolve(opt('--root', path.join(path.dirname(fileURLToPath(import.meta.url)), '../../..')));
const OUT = path.resolve(ROOT, opt('--out', '.work/generic_body'));
const { startServer } = await import(pathToFileURL(path.join(ROOT, 'tools/serve.mjs')).href);
const { chromium } = createRequire(import.meta.url)('playwright');

const KIT = [{ primary: '#C8323A', secondary: '#F1F1EE', accent: '#F4C542' }, { primary: '#2B62B8', secondary: '#F1F1EE', accent: '#FFFFFF' }, { primary: '#2E9E6A', secondary: '#1D2430', accent: '#F5E663' }];
const man = (skin, hair, hairCol, build, x = {}) => ({ look: { skin, hair, hairCol, boots: x.boots || 0, beard: x.beard || 0, band: x.band }, build, kit: KIT[x.kit || 0], pattern: x.pattern || 0, number: x.number || 10, name: x.name || '김하늘', role: x.role, height: x.height });
const NORMAL = man(2, 0, 1, 1);
const SLIM = man(4, 9, 0, 0.86, { kit: 1, pattern: 1, number: 7, name: '박도윤', boots: 1 });
const BIG = man(1, 2, 3, 1.22, { kit: 2, pattern: 2, number: 4, name: '최강석', beard: 1, boots: 2 });
const KEEPER = man(3, 5, 0, 1, { role: 'GK', number: 1, name: '이서준', boots: 4 });
const LINE = [
  man(1, 0, 4, 1, { height: 1.78, boots: 3, number: 8, name: '문시우' }), man(2, 5, 0, 0.9, { height: 1.68, boots: 1, number: 11, name: '한가온' }), man(3, 11, 1, 1.05, { height: 1.82, boots: 4, number: 5, name: '정로운', beard: 2 }), man(4, 10, 0, 1, { height: 1.86, boots: 2, number: 9, name: '오세찬' }),
  man(5, 1, 0, 1.18, { height: 1.93, boots: 5, number: 3, name: '백승우', beard: 1 }), man(2, 6, 2, 0.88, { height: 1.72, boots: 1, number: 14, name: '유하람', kit: 1, pattern: 1 }), man(1, 8, 5, 0.95, { height: 1.76, number: 17, name: '남도현', kit: 1, pattern: 1 }), man(3, 3, 7, 1, { height: 1.8, boots: 2, number: 20, name: '서강민', kit: 1, pattern: 1 }),
];
const CLIPS = ['idle', 'run', 'sprint', 'slide_tackle', 'header', 'overhead_kick', 'gk_dive_r', 'celebrate_backflip', 'celebrate_slide', 'victory', 'knockdown', 'getup'];
const at = (o, yaw, x = {}) => ({ o, yaw, pitch: 6, dist: 4.4, y: 0.92, ...x });
const twelve = (f) => Array.from({ length: 12 }, (_, i) => f(i));
const clips = (o) => [CLIPS.flatMap((clip) => [0.3, 0.55].map((t) => ({ o: clip.startsWith('gk') ? { ...o, role: 'GK' } : o, clip, t, yaw: 35, pitch: 8, dist: 4.6, follow: true }))), 8, 230, 300];
const MODES = {
  body: [[NORMAL, SLIM, BIG, KEEPER].flatMap((o) => [0, 40, 90, 180].map((y) => at(o, y))), 8, 230, 440],
  head: [[NORMAL, SLIM, BIG].flatMap((o) => [0, 35, 90, 150].map((y) => at(o, y, { dist: 1.05, y: 1.64, pitch: 4 }))), 4, 380, 380],
  hair: [twelve((i) => man(1 + (i * 2) % 5, i, [0, 1, 3, 5, 0, 1, 2, 4, 1, 0, 0, 7][i], 1, { beard: i === 1 ? 1 : i === 11 ? 2 : 0 })).flatMap((o) => [15, 80, 150].map((y) => at(o, y, { dist: 1.25, y: 1.66 }))), 9, 200, 230],
  band: [twelve((i) => man(2, i, 1, 1, { band: true })).flatMap((o) => [10, 100, 170].map((y) => at(o, y, { dist: 1.25, y: 1.66, pitch: 10 }))), 9, 200, 220],
  normal: clips(NORMAL), slim: clips(SLIM), big: clips(BIG),
  line: [[20, 200].flatMap((y) => LINE.map((o) => at(o, y, { clip: 'idle', t: 0.1, dist: 4.6, y: 0.95 }))), 8, 230, 440],
};

const want = args.length ? args : ['numbers', ...Object.keys(MODES), 'atlas'];
let fail = 0;
const ok = (name, good, detail) => { if (!good) fail += 1; console.log(`${good ? 'PASS' : 'FAIL'}  ${name}  ${detail}`); };
const srv = await startServer({ port: 0, root: ROOT, quiet: true });
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const bad = [];
try {
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
  page.on('pageerror', (e) => bad.push(e.message.slice(0, 200)));
  page.on('console', (m) => { if (m.type() === 'error') bad.push(m.text().slice(0, 200)); });
  page.on('response', (r) => { if (r.status() >= 400) bad.push(`${r.status()} ${r.url()}`); });
  await page.goto(`${srv.url.replace(/\/$/, '')}/tools/blender/generic_view/index.html`);
  await page.waitForFunction(() => window.__gen, null, { timeout: 90000 });
  const save = (name, url) => { fs.mkdirSync(OUT, { recursive: true }); fs.writeFileSync(path.join(OUT, name + '.png'), Buffer.from(url.split(',')[1], 'base64')); console.log(`그림  ${path.join(OUT, name + '.png')}`); };
  if (want.includes('numbers')) {
    const size = fs.statSync(path.join(ROOT, 'assets/chars/generic.glb')).size;
    ok('크기 300 KB 이하', size <= 300000, `${size} B`);
    const b = await page.evaluate(() => window.__gen.bones());
    ok('뼈가 임시 몸과 같다', b.want === b.have && b.names && b.parents && b.move < 1e-6 && b.turn < 1e-6, JSON.stringify(b));
    const costs = [];
    for (let hair = 0; hair < 12; hair++) for (const beard of [0, 1, 2]) for (const role of ['FIELD', 'GK']) costs.push(await page.evaluate((o) => window.__gen.cost(o), { ...man(3, hair, 0, 1, { beard, band: true }), role }));
    ok('삼각형 3,500 이하', Math.max(...costs.map((c) => c.tris)) <= 3500, `${costs.length}가지 가운데 가장 무거운 선수 ${Math.max(...costs.map((c) => c.tris))}, 가장 가벼운 선수 ${Math.min(...costs.map((c) => c.tris))}`);
    ok('그리기 호출 1 + 외곽선 1', costs.every((c) => c.calls === 2), `${Math.max(...costs.map((c) => c.calls))}`);
    for (const [name, build] of [['마른', 0.86], ['보통', 1], ['큰', 1.22]]) {
      const r = await page.evaluate(([o, c]) => window.__gen.measure(o, c), [{ ...NORMAL, build }, [...CLIPS, 'gk_dive_l', 'gk_catch_high']]);
      const top = Object.entries(r).sort((p, q) => q[1].max - p[1].max)[0];
      const over = Object.entries(r).sort((p, q) => q[1].over2 - p[1].over2)[0];
      ok(`${name} 몸: 클립 ${Object.keys(r).length}개`, Object.values(r).every((x) => !x.bad && x.max < 3.5 && x.over2 < 0.4), `가장 늘어난 모서리 ${top[1].max}배(${top[0]}), 두 배 넘는 모서리 ${over[1].over2}%(${over[0]})`);
    }
  }
  for (const m of want) if (MODES[m]) { await page.evaluate((a) => window.__gen.sheet(...a), MODES[m]); save(m, await page.evaluate(() => document.getElementById('c').toDataURL('image/png'))); }
  if (want.includes('atlas')) save('atlas', await page.evaluate((o) => window.__gen.atlas(o), NORMAL));
  const warns = await page.evaluate(() => window.__gen.warns);
  ok('오류 · 경고 없음', !bad.length && !warns.length, JSON.stringify([...bad, ...warns].slice(0, 5)));
} finally {
  await browser.close();
  await srv.close();
}
console.log(fail ? `FAIL ${fail}` : 'PASS');
process.exit(fail ? 1 : 0);
