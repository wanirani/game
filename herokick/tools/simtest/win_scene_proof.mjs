#!/usr/bin/env node
// tools/simtest/win_scene_proof.mjs — 이긴 경기의 끝 장면 (src/gfx/endview.js). 진짜 경기 화면을 틱마다 밟아 잰다. 1분쯤.
//   node tools/simtest/win_scene_proof.mjs [--root 나무]
// 보는 것: 이기면 휘슬 뒤 CUT 틱에 한 번만 넘어가 LEN 틱 동안 주인공을 본다 · 그동안 sim 의 해시와 점수는 그대로 · 넘기기(이른 것은 무시) · 지거나 비기거나 관전이면 전과 같이 곧바로 닫힌다
// 끝 코드: FAIL 이 있으면 1, 준비 실패는 2.
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url)), i0 = process.argv.indexOf('--root');
const ROOT = path.resolve(i0 < 0 ? path.join(HERE, '../..') : process.argv[i0 + 1]);
const require = createRequire(import.meta.url);
let pw = null;
for (const p of ['playwright', '/opt/node-tools/node_modules/playwright']) { try { pw = require(p); break; } catch { /* 다음 */ } }
if (!pw) { console.error('Playwright 가 없습니다'); process.exit(2); }
const { startServer } = await import(pathToFileURL(path.join(ROOT, 'tools/serve.mjs')).href);
const srv = await startServer({ port: 0, root: ROOT, quiet: true }), base = srv.url.replace(/\/$/, '');
const br = await pw.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const cx = await br.newContext({ viewport: { width: 1000, height: 609 }, hasTouch: true, isMobile: true, locale: 'ko-KR' }), pg = await cx.newPage(), bad = [];
pg.on('console', (m) => { if (m.type() === 'error') bad.push(m.text().slice(0, 200)); });
pg.on('pageerror', (e) => bad.push(e.message.slice(0, 200)));
let fail = 0;
const check = (ok, name, value) => { if (!ok) fail += 1; console.log(`  ${ok ? 'PASS' : 'FAIL'}  ${name} — ${value}`); };
const WHISTLE = 120, CUT = 56, LEN = 160, SKIP = 40;

/** 한 경기의 끝: 점수를 정해 두고 종료 휘슬부터 닫힐 때까지 밟는다. press = 그 틱(휘슬부터)에 s 를 한 번 누른다 */
async function end({ score, human = '0', pitch = 'grass', press = -1 }) {
  await pg.goto(`${base}/index.html?scene=match&human=${human}&home=kor&away=fra&pitch=${pitch}&seed=7&hazards=0&quality=low&render=0&device=kb`);
  await pg.waitForFunction(() => window.__hk && window.__hk.match && document.documentElement.dataset.hk === 'ready', null, { timeout: 60000 });
  return pg.evaluate(async ({ score, press }) => {
    const h = window.__hk, c = h.ctx, cam = c.stage.camera, v = cam.position.clone(), rows = [];
    h.loop.setPaused(true); c.stage.render = () => {};
    await h.stepUntil((m) => m.phase === 'play', 2400);
    h.match.score[0] = score[0]; h.match.score[1] = score[1];
    let sum = null; c.bus.on('match', (e) => { if (e.phase === 'end') sum = e.summary; });
    h.scenario({ type: 'phase', phase: 'fulltime' }); await h.step(1);
    const key = (t) => dispatchEvent(new KeyboardEvent(t, { code: 'KeyS', key: 's', bubbles: true }));
    let hash = null, moved = 0;
    for (let t = 1; t < 400 && h.match; t++) {
      if (t === press) key('keydown');
      if (t === press + 4) key('keyup');
      await h.step(1); const m = h.match; if (!m) { rows.push({ t, gone: true }); break; }
      if (m.phase === 'ended') { const x = h.hash(); if (hash === null) hash = x; else if (hash !== x) moved += 1; }
      const E = c.fx.replay.endView, s = E.view && E.view.players[E.win.star], a = s && c.chars.actors[s.id].root.position;
      const at = (y) => { v.set(a.x, y, a.z).project(cam); return [v.x, v.y]; };
      rows.push({ t, ph: m.phase, shot: c.camera.shot, star: s ? s.id : -1, head: a ? at(1.75) : null, feet: a ? at(0) : null, pads: !document.querySelector('.hk-goal') });
    }
    return { rows, moved, sum: sum && { score: sum.score, winner: sum.winner } };
  }, { score, press });
}
const cutOf = (r) => { const f = r.rows.find((x) => x.shot === 'goalCeleb'); return f ? f.t : -1; };
const near = (a, b, n = 2) => Math.abs(a - b) <= n;

try {
  for (const pitch of ['grass', 'dirt', 'beach', 'moon', 'ice', 'volcano', 'palace', 'desert']) {
    const r = await end({ score: [2, 1], pitch }), seen = r.rows.filter((x) => x.shot === 'goalCeleb'), n = r.rows.length;
    const changes = r.rows.filter((x, i) => i && x.shot && r.rows[i - 1].shot !== x.shot).length;
    const inside = seen.filter((x) => x.head && Math.abs(x.head[0]) < 0.8 && x.head[1] < 0.8 && x.feet[1] > -0.98).length;
    check(near(cutOf(r), CUT + 1) && near(n, CUT + LEN, 3) && changes === 1, `이긴 경기의 끝 (${pitch})`, `넘어감 ${cutOf(r)}틱 · 닫힘 ${n}틱 · 화면 바뀜 ${changes}번`);
    check(seen.length > 0 && inside === seen.length, `  주인공의 온몸이 화면에 (${pitch})`, `${inside}/${seen.length}틱`);
    check(r.moved === 0 && r.sum && r.sum.winner === 0, `  경기의 값은 그대로 (${pitch})`, `해시가 달라진 틱 ${r.moved} · 이긴 팀 ${r.sum && r.sum.winner}`);
  }
  const a = await end({ score: [2, 1], press: CUT + SKIP + 8 }), b = await end({ score: [2, 1], press: CUT + 10 });
  check(near(a.rows.length, CUT + SKIP + 9, 3) && a.sum && a.sum.winner === 0, '넘기기: 새로 누른 단추 하나', `${CUT + SKIP + 8}틱에 누름 → ${a.rows.length}틱에 닫힘`);
  check(near(b.rows.length, CUT + LEN, 3), '너무 이른 누름은 넘기지 않는다', `${CUT + 10}틱에 누름 → ${b.rows.length}틱에 닫힘`);
  for (const [name, o] of [['진 경기', { score: [0, 1] }], ['비긴 경기', { score: [1, 1] }], ['관전', { score: [2, 1], human: 'none' }]]) {
    const r = await end(o);
    check(cutOf(r) < 0 && near(r.rows.length, WHISTLE, 3), `${name}: 장면이 없다`, `넘어감 ${cutOf(r)} · 닫힘 ${r.rows.length}틱`);
  }
  check(bad.length === 0, '콘솔 오류', String(bad.length) + (bad[0] ? ' ' + bad[0] : ''));
} catch (e) { console.error('중단: ' + e.message.slice(0, 500)); fail += 1; }
await br.close(); await srv.close();
console.log(fail ? `FAIL ${fail}` : 'PASS'); process.exit(fail ? 1 : 0);
