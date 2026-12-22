// tools/career/generic_shots.mjs — 일반 선수 열 명의 경기를 진짜 화면으로 보는 묶음 (docs/career/HOOKUP.md S-1 의 증명). 담당 tools.
//   node tools/career/generic_shots.mjs [--root <폴더>] [--out .work/generic]
// S-1 이 들어온 나무에서만 돈다(없으면 SKIP). 커리어 규칙이 만든 진짜 경기 의도에 공용 필살기 둘을 달아 연다.
// 찍는 것: vs · hud · cutin · goal · jumbo(전광판의 판) · replay · result. 재는 것: 빈 초상 0, 빈 이름 0, 콘솔 오류 0, 못 찾은 파일 0,
// 같은 선수의 몸은 다시 쓰고 외형을 바꾸면 새로 만드는지. PASS 는 "깨지지 않았다"는 뜻일 뿐이니 찍은 그림은 사람이 연다.

import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const args = process.argv.slice(2);
const opt = (name, def) => { const i = args.indexOf(name); return i < 0 ? def : args[i + 1]; };
const ROOT = path.resolve(opt('--root', HERE));
const OUT = path.resolve(ROOT, opt('--out', '.work/generic'));
const DATA = await import(pathToFileURL(path.join(ROOT, 'src/data/index.js')).href);
if (typeof DATA.whoOf !== 'function') { console.log('SKIP: S-1 이 아직 들어오지 않았다 (data.whoOf 없음)'); process.exit(0); }

const { startServer } = await import(pathToFileURL(path.join(ROOT, 'tools/serve.mjs')).href);
const { chromium } = createRequire(import.meta.url)('playwright');
fs.mkdirSync(OUT, { recursive: true });
const srv = await startServer({ port: 0, root: ROOT, quiet: true });
const base = srv.url.replace(/\/$/, '');
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const bad = [];
page.on('console', (m) => { if (m.type() === 'error') bad.push('콘솔 ' + m.text().slice(0, 200)); });
page.on('pageerror', (e) => bad.push('예외 ' + e.message.slice(0, 200)));
page.on('response', (r) => { if (r.status() >= 400) bad.push(`${r.status()} ${r.url().slice(base.length)}`); });

let pass = 0; let fail = 0;
const ok = (name, good, detail = '') => { if (good) pass += 1; else fail += 1; console.log(`${good ? 'PASS' : 'FAIL'}  ${name}${detail === '' ? '' : '  ' + detail}`); };
const shot = (name) => page.screenshot({ path: path.join(OUT, name + '.png') });
const blankCount = (sel) => page.evaluate((s) => [...document.querySelectorAll(s)].filter((c) => {
  const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
  for (let i = 3; i < d.length; i += 4) if (d[i]) return false;
  return true;
}).length, sel);

async function boot(query) {
  await page.goto(`${base}/?${query}`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__hk && (window.__hk.ready === true || document.documentElement.dataset.hk === 'ready'), null, { timeout: 90000 });
  await page.evaluate(async () => {
    const S = await import('/src/career/state.js');
    const T = await import('/src/career/transfer.js');
    const M = await import('/src/career/match.js');
    const L = await import('/src/data/career/leagues.js');
    await import('/src/data/playerdef.js');                    // 공용 필살기 표를 건다 (경기 길에서는 sim 이 들인다)
    const d = S.presetDraft('striker');
    d.name = '한가온'; d.nameEn = 'HANGAON';
    const st = T.joinClub(S.createCareer(d, 'browse'), L.clubsOf('kr_l6')[2]).state;
    const it = M.kickoff(st).intent;
    it.config.humans = [{ team: 0, device: 'kb' }];
    Object.assign(it.config.options, { intro: false, cutin: 'full' });
    it.config.pitch = 'grass';                                 // 전광판이 있는 경기장
    Object.assign(it.config.home.lineup[3].specials, { shot: 'c_shot_blast@fire' });
    it.config.home.lineup[3].cry = { shot: '간다!' };
    window.__it = it;
  });
}

async function play() {
  await page.evaluate(() => { window.__err = null; window.__hk.ctx.scenes.go('match', structuredClone(window.__it)).catch((e) => { window.__err = String(e && e.stack || e); }); });
  await page.waitForTimeout(500);
  await page.waitForFunction(() => window.__err || (window.__hk.ctx.loop && (() => { try { window.__hk.summary(); return true; } catch { return false; } })()), null, { timeout: 90000 });
  const err = await page.evaluate(() => window.__err);
  if (err) throw new Error(err);
}
/** 내 선수의 배우 번호 (같은 몸이면 같은 번호) */
const myActor = () => page.evaluate(() => { const a = window.__hk.chars.actors[3]; const L = window.__A || (window.__A = []); if (!L.includes(a)) L.push(a); return L.indexOf(a); });
const leave = async (change) => { await page.evaluate((c) => { window.__hk.ctx.scenes.go('uilab').catch(() => {}); if (c) Object.assign(window.__it.config.home.lineup[3].look, c); }, change || null); await page.waitForTimeout(1500); };

try {
  await boot('auto=match&human=none&seed=1&quality=low');
  await page.evaluate(() => { window.__hk.ctx.ui.show('vs', { intent: window.__it, n: 5, total: 5, auto: false }); });   // auto: false = 5초 뒤에 저절로 닫히지 않는다
  await page.waitForSelector('.ui-vs-hname', { timeout: 20000 });
  await page.waitForTimeout(1200);
  await shot('vs');
  const vs = await page.evaluate(() => ({ names: [...document.querySelectorAll('.ui-vs-hname, .ui-vs-cap')].map((e) => e.textContent.trim()), none: document.querySelectorAll('.ui-bust-none').length }));
  ok('VS 의 이름 열둘이 모두 있고 물음표 칸이 없다', vs.names.length === 12 && vs.names.every(Boolean) && !vs.none, vs.names.join(' '));
  const vsFaces = await page.evaluate(() => document.querySelectorAll('.ui-vs canvas').length);
  ok('VS 의 빈 초상 0', vsFaces >= 10 && await blankCount('.ui-vs canvas') === 0, `초상 ${vsFaces}`);

  await boot('scene=uilab&quality=low&seed=1');
  await play();
  await page.evaluate(() => window.__hk.ffwd(6));
  await page.waitForTimeout(800);
  await shot('hud');
  const hud = await page.evaluate(() => ({ minis: document.querySelectorAll('.hud-mini').length, me: document.querySelectorAll('.hud-mini-me').length, name: document.querySelector('.hud-card-name').textContent }));
  ok('HUD: 초상 열, 별 하나, 카드에 번호와 이름', hud.minis === 10 && hud.me === 1 && /^\d+ \S+/.test(hud.name), JSON.stringify(hud));
  ok('HUD 의 빈 초상 0', await blankCount('.hud-mini canvas, .hud-card-face canvas') === 0);
  ok('몸이 열이고 모두 제 선수의 것', await page.evaluate(() => window.__hk.chars.actors.every((a, i) => a && a.heroId === (i < 5 ? window.__it.config.home : window.__it.config.away).lineup[i % 5].id)));

  await page.evaluate(() => window.__hk.scenario({ type: 'special', id: 'c_shot_blast@fire' }));
  const cut = await page.evaluate(() => window.__hk.stepUntil((m) => m.cine && m.cine.kind === 'cutin' && m.cine.t >= m.cine.len / 2, 600));
  await page.waitForTimeout(400);
  await shot('cutin');
  ok('공용 필살기의 컷인', cut > 0);
  const goal = await page.evaluate(() => { const n = window.__hk.match.score[0] + window.__hk.match.score[1]; return window.__hk.stepUntil((m) => m.score[0] + m.score[1] > n, 5000); });
  await page.evaluate(() => window.__hk.stepUntil(() => false, 45));
  await page.waitForTimeout(400);
  await shot('goal');
  const banner = await page.evaluate(() => { const g = window.__hk.match.goal; const cfg = window.__it.config; return { by: g && (g.scorer < 5 ? cfg.home : cfg.away).lineup[g.scorer % 5].name, text: document.querySelector('.hud-banner') ? document.querySelector('.hud-banner').textContent : '' }; });
  ok('골 띠에 넣은 선수의 이름', goal > 0 && !!banner.by && banner.text.includes(banner.by), JSON.stringify(banner));
  const jumbo = await page.evaluate(() => {
    let out = null;
    window.__hk.stage.scene.traverse((o) => { const im = o.material && o.material.map && o.material.map.image; if (!out && im && im.width === 512 && im.height === 288 && im.toDataURL) out = im.toDataURL(); });
    return out;
  });
  if (jumbo) fs.writeFileSync(path.join(OUT, 'jumbo.png'), Buffer.from(jumbo.split(',')[1], 'base64'));
  ok('전광판의 판을 떴다', !!jumbo);
  await page.evaluate(() => window.__hk.ffwd(2.2));
  await page.waitForTimeout(700);
  await shot('replay');
  await page.evaluate(() => { const s = window.__hk.summary(); if (s.mvp < 0) s.mvp = 3; window.__hk.ctx.ui.show('result', { summary: s, intent: window.__it }); });
  await page.waitForTimeout(3500);
  await shot('result');
  const mvp = await page.evaluate(() => { const e = document.querySelector('.ui-mvp-name'); return e ? e.textContent.trim() : ''; });
  ok('결과 화면의 최우수 선수: 이름과 번호', /\S+ \d+$/.test(mvp), mvp);

  await boot('scene=uilab&quality=low&seed=1');
  await play(); const a = await myActor();
  await leave(); await play(); const b = await myActor();
  await leave({ hair: 5 }); await play(); const c = await myActor();
  ok('같은 외형이면 몸을 다시 쓰고, 머리를 바꾸면 새로 만든다', a === b && c !== b, `${a} ${b} ${c}`);
} catch (e) {
  ok('끝까지 돌았다', false, String(e && e.message).slice(0, 300));
  await shot('fail').catch(() => {});
}
ok('콘솔 오류 · 예외 · 못 찾은 파일 0', !bad.length, [...new Set(bad)].slice(0, 6).join(' | '));
await browser.close();
await srv.close();
console.log(`PASS ${pass} FAIL ${fail}  그림: ${OUT}`);
process.exit(fail ? 1 : 0);
