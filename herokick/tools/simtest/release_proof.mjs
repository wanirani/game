#!/usr/bin/env node
// tools/simtest/release_proof.mjs — 공개한 뒤에 남의 기기와 나쁜 인터넷에서 일어나는 일 (출시 고치기). 진짜 브라우저. 한 가지에 20 ~ 90초.
//   node tools/simtest/release_proof.mjs [이름 …]  [--url http://…/] [--shots 폴더]      이름을 주지 않으면 모두 (몇 분)
// full      전체 화면: 첫 손가락에 한 번만 청한다. 거절 · 못 쓰는 틀 · 사람이 나간 뒤에는 다시 청하지 않고, 어느 때에도 게임을 멈추지 않는다
// upright   세워 든 화면의 안내 두 줄 (390x780)
// boot      모듈 하나를 받지 못함 · 매달림 · 명단을 받지 못함 · 3D 를 못 쓰는 기기: 까닭과 '다시 불러오기' 가 보인다. 한 번만 끊긴 것은 스스로 넘긴다
// lost      영웅 · 클립 파일을 첫 경기에 받지 못해도 다음 경기에는 제 모습으로 돌아온다
// blip      그림 · 소리 · 동작 파일이 한 번씩, 경기 모듈이 1.2초 동안 모두 끊긴다: 첫 경기부터 멀쩡하다
// hang      답하지 않는 영웅 파일 하나가 경기를 붙잡지 않는다
// menus     메뉴의 모듈 · 스타일시트를 한 번씩 놓쳐도 화면이 열린다
// first     처음 온 사람: 빠른 대전과 컵이 쉬움 · 1분으로 시작하고, 고른 적이 있으면 그것이 남는다. 첫 안내는 말하는 단추가 화면에 있을 때 나온다
// phones    작은 폰(844x340 · 740x305 · 740x360 · 667x331 · 667x375): 메인 메뉴의 아홉 줄이 모두 눌리고, 글이 겹치지 않고, 경기 설정이 끝까지 굴러간다
// calm      번쩍임 줄이기: 골의 조명 깜빡임이 나오지 않는다. 끄면 예전대로 나온다 (광고판의 깜빡임도 같은 규칙이지만 여기서 재지 않는다)
// context   그림판을 오래 잃었다가 되찾으면 오류 표시가 걷힌다
// back      경기 중의 뒤로 가기는 일시정지 창을 연다

import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { startServer } from '../serve.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const args = process.argv.slice(2);
const take = (k) => { const i = args.indexOf(k); return i < 0 ? '' : args.splice(i, 2)[1]; };
let base = take('--url');
const shots = take('--shots');
if (shots) fs.mkdirSync(shots, { recursive: true });
const PARTS = {};
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let pass = 0, fail = 0;
const ok = (good, text, more = '') => { good ? pass++ : fail++; console.log(`${good ? 'PASS' : 'FAIL'}  ${text}${more === '' ? '' : '  ' + (typeof more === 'string' ? more : JSON.stringify(more))}`); };
const GL = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--mute-audio', '--autoplay-policy=no-user-gesture-required'];
const srv = base ? null : await startServer({ port: 0, quiet: true });
if (srv) base = srv.url;
let browser = null;

/** 새 창 하나. routes = [[정규식, (route, 몇 번째) => …]] */
async function open({ w = 1000, h = 609, touch = false, init = null, routes = [], q = '', go = true } = {}) {
  browser ||= await chromium.launch({ args: GL });
  const c = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: touch, isMobile: touch });
  if (init) await c.addInitScript(init);
  const p = await c.newPage(), errs = [], said = [];
  p.on('pageerror', (e) => errs.push(String(e).slice(0, 160)));
  p.on('console', (m) => { if (m.text()[0] === '@') said.push(m.text()); });
  for (const [re, fn] of routes) { let n = 0; await p.route(re, (r) => fn(r, n++)); }
  if (go) await p.goto(base + q, { waitUntil: 'commit' });
  const hk = () => p.evaluate(() => document.documentElement.dataset.hk);
  const ready = (ms = 60000) => p.waitForFunction(() => document.documentElement.dataset.hk === 'ready', null, { timeout: ms });
  const text = () => p.evaluate(() => document.body.innerText.replace(/\s+/g, ' ').trim().slice(0, 200));
  const shot = async (n) => { if (shots) await p.screenshot({ path: path.join(shots, n + '.png') }); };
  return { c, p, errs, said, hk, ready, text, shot };
}
const cut = (r) => r.abort('connectionreset');
const once = (r, n) => (n === 0 ? cut(r) : r.continue());
/** 파일마다 처음 한 번만 끊는다 */
const onceEach = () => { const seen = new Set(); return (r) => { const u = r.request().url(); if (seen.has(u)) return r.continue(); seen.add(u); return cut(r); }; };
const inPlay = (p, ms = 90000) => p.waitForFunction(() => window.__hk && __hk.readyState === 'ready' && __hk.match && __hk.match.tick > 5, null, { timeout: ms });
const dolls = (p) => p.evaluate(() => { const L = __hk.ctx.chars.actors; return { dolls: L.filter((a) => a.placeholder).length, of: L.length, lib: !!__hk.ctx.chars.lib }; });

// ── 전체 화면 ──
/** 누르기 앞에 page.evaluate 를 부르지 않는다: Playwright 가 그때 사용자 동작을 하나 주어 잘못이 가려진다 (touch_start_proof.mjs 와 같다) */
const SPY = (how) => `(() => {
  const o = Element.prototype.requestFullscreen;
  ${how === 'none' ? "Object.defineProperty(Document.prototype, 'fullscreenEnabled', { get: () => false });" : ''}
  Element.prototype.requestFullscreen = function (...a) {
    console.info('@ask ' + navigator.userActivation.isActive);
    const r = ${how === 'refuse' ? "Promise.reject(new TypeError('not allowed'))" : how === 'mute' ? 'new Promise(() => {})' : 'o.apply(this, a)'};
    r.then(() => console.info('@in'), () => console.info('@no'));
    return r;
  };
  const t = setInterval(() => { if (document.documentElement.dataset.hk === 'ready') { clearInterval(t); console.info('@ready'); } }, 200);
})()`;
async function readyBySaid(s) { for (let i = 0; i < 300 && !s.said.includes('@ready'); i++) await wait(200); await wait(1500); }
PARTS.full = async () => {
  const KO = { ok: '받아 주는 곳', refuse: '거절하는 곳', none: '쓸 수 없는 틀', mute: '답이 없는 곳' };
  for (const how of ['ok', 'refuse', 'none', 'mute']) {
    const s = await open({ touch: true, init: SPY(how) });
    await readyBySaid(s);
    for (let i = 0; i < 3; i++) { await s.p.touchscreen.tap(500, 330); await wait(900); }
    const asks = s.said.filter((x) => x.startsWith('@ask'));
    if (how === 'none') ok(asks.length === 0, `전체 화면 (${KO[how]}): 청하지 않는다`, asks);
    else ok(asks.length === 1 && asks[0] === '@ask true', `전체 화면 (${KO[how]}): 세 번 눌러도 사용자 동작으로 한 번만 청한다`, asks);
    if (how === 'ok') ok(s.said.includes('@in'), '전체 화면이 되었다');
    const st = await s.p.evaluate(() => ({ paused: !!(__hk.loop && __hk.loop.paused), screen: (document.querySelector('.ui-screen') || { dataset: {} }).dataset.screen || null, overlay: !!document.querySelector('.hk-overlay') }));
    ok(!st.paused && !st.overlay && st.screen && st.screen !== 'title', `전체 화면 (${KO[how]}): 누름은 그대로 메뉴를 열었고 게임은 멈추지 않았다`, st);
    if (how === 'ok') {
      await s.p.evaluate(() => document.exitFullscreen()); await wait(1200);
      s.said.length = 0;
      for (let i = 0; i < 2; i++) { await s.p.touchscreen.tap(985, 300); await wait(600); }
      await s.p.reload({ waitUntil: 'commit' });
      await readyBySaid(s);
      for (let i = 0; i < 2; i++) { await s.p.touchscreen.tap(500, 330); await wait(700); }
      ok(!s.said.some((x) => x.startsWith('@ask')), '사람이 나간 뒤에는 다시 열어도 청하지 않는다', s.said);
      await s.p.evaluate(() => { __hk.ctx.fullscreen.set(true); }); await wait(700);
      ok(s.said.some((x) => x.startsWith('@ask')), "설정의 '전체 화면' 으로는 다시 켤 수 있다", s.said);
    }
    ok(s.errs.length === 0, `전체 화면 (${KO[how]}): 예외 0`, s.errs.join(' '));
    await s.c.close();
  }
  const m = await open({ touch: true, init: SPY('ok'), q: '?auto=match&human=0&device=touch&home=kor&away=fra&seed=3&quality=low&half=60' });
  await m.p.waitForFunction(() => window.__hk && __hk.match && __hk.match.phase === 'play', null, { timeout: 80000 });
  await m.p.touchscreen.tap(480, 200); await wait(500);
  ok(!m.said.some((x) => x.startsWith('@ask')) && !await m.p.evaluate(() => __hk.loop.paused), '사람이 뛰는 경기 중에는 청하지 않는다 (손가락이 끊기지 않게)', m.said);
  await m.c.close();
  const s = await open({ init: SPY('ok') });
  await readyBySaid(s);
  await s.p.mouse.click(500, 330); await wait(600);
  ok(!s.said.some((x) => x.startsWith('@ask')), '마우스만 있는 컴퓨터에서는 청하지 않는다');
  await s.c.close();
};

PARTS.upright = async () => {
  for (const [how, zoom] of [['refuse', ''], ['none', '?textzoom=1.3']]) {
    const s = await open({ w: 390, h: 780, touch: true, init: SPY(how), q: zoom });
    await readyBySaid(s);
    const first = await s.text();
    await s.shot('upright_' + how);
    ok(/가로로 돌려/.test(first) && (how === 'none' ? /회전 잠금을 풀어/.test(first) && !/한 번 눌러/.test(first) : /한 번 눌러/.test(first)), `세워 든 화면 (${how}): 두 줄로 알린다`, first);
    await s.p.touchscreen.tap(190, 300); await wait(1900);
    const then = await s.text();
    ok(!/한 번 눌러/.test(then) && /회전 잠금을 풀어/.test(then), `세워 든 화면 (${how}): 누른 뒤에는 잠금만 말한다`, then);
    const fit = await s.p.evaluate(() => { const e = document.querySelector('.hk-overlay-note'), r = e.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.right), innerWidth, Math.round(r.bottom), innerHeight]; });
    ok(fit[0] >= 0 && fit[1] <= fit[2] && fit[3] <= fit[4], `세워 든 화면 (${how}): 글이 화면 안에 있다`, fit);
    await s.shot('upright_' + how + '_after');
    ok(s.errs.length === 0, `세워 든 화면 (${how}): 예외 0`, s.errs.join(' '));
    await s.c.close();
  }
};

// ── 첫 화면이 뜨기 전 ──
PARTS.boot = async () => {
  let s = await open({ routes: [[/src\/core\/bus\.js/, cut]] });
  await wait(4000);
  let v = await s.text();
  ok(/불러오지 못했어요/.test(v) && /다시 불러오기/.test(v), '모듈 하나를 받지 못함: 까닭과 단추', v);
  await s.shot('boot_lost');
  await s.p.unroute(/src\/core\/bus\.js/);
  await s.p.click('.hk-overlay-button');
  await s.ready().then(() => ok(true, "'다시 불러오기' 로 게임이 뜬다"), () => ok(false, "'다시 불러오기' 로 게임이 뜬다"));
  await s.c.close();

  let let_ = null;
  s = await open({ routes: [[/src\/core\/bus\.js/, (r) => { let_ = r; }]] });
  await wait(2500);
  v = await s.text();
  ok(/불러오는 중이에요/.test(v) && !/다시 불러오기/.test(v), '모듈이 늦음: 먼저 기다린다고 알린다', v);
  await wait(26500);
  v = await s.text();
  ok(/오래 걸리고 있어요/.test(v) && /다시 불러오기/.test(v), '모듈이 매달림: 25초 뒤에 단추가 나온다', v);
  await s.shot('boot_slow');
  await let_.continue();
  await s.ready().catch(() => {});
  await wait(800);
  v = await s.text();
  ok(await s.hk() === 'ready' && !/오래 걸리고|불러오는 중/.test(v), '뒤늦게 오면 안내를 스스로 걷는다', v);
  await s.c.close();

  s = await open({ routes: [[/roster\.json/, cut]] });
  await s.p.waitForFunction(() => document.documentElement.dataset.hk === 'error', null, { timeout: 60000 }).catch(() => {});
  v = await s.text();
  ok(/불러오지 못했어요/.test(v) && /다시 불러오기/.test(v) && !/불러오는 중/.test(v), '명단을 끝내 받지 못함: 까닭과 단추', v);
  await s.shot('boot_roster');
  await s.c.close();

  s = await open({ routes: [[/roster\.json/, once], [/assets\/manifest\.json/, once], [/src\/scenes\/boot\.js/, once], [/src\/gfx\/stage\.js/, once]] });
  await s.ready().catch(() => {});
  ok(await s.hk() === 'ready' && await s.p.evaluate(() => __hk.ctx.assets.mode) === 'manifest', '명단 · 목록 · 장면 · 무대가 한 번씩 끊겨도 뜬다', await s.hk());
  ok(s.errs.length === 0, '첫 화면: 예외 0', s.errs.join(' '));
  await s.c.close();

  const plain = await chromium.launch({ args: ['--disable-gpu', '--disable-3d-apis', '--mute-audio'] });
  const keep = browser; browser = plain;
  s = await open({});
  await s.p.waitForFunction(() => document.documentElement.dataset.hk === 'error', null, { timeout: 60000 }).catch(() => {});
  v = await s.text();
  ok(/3D 화면을 열 수 없어요/.test(v) && /다른 브라우저/.test(v), '3D 를 못 쓰는 기기: 제 말로 알린다', v);
  await s.shot('boot_nogl');
  await plain.close();
  browser = keep;
};

// ── 경기의 파일 ──
const MATCH = '?auto=match&human=none&home=kor&away=fra&seed=3&quality=low&ffwd=6';
PARTS.lost = async () => {
  for (const [what, re] of [['영웅', /assets\/heroes\/.*\.glb/], ['클립', /assets\/clips\//]]) {
    let down = true;
    const s = await open({ q: MATCH, routes: [[re, (r) => (down ? r.abort('internetdisconnected') : r.continue())]] });
    await inPlay(s.p);
    const one = await dolls(s.p);
    ok(one.of === 10 && (what === '영웅' ? one.dolls === 10 : !one.lib), `${what} 파일을 모두 잃은 첫 경기도 열린다 (인형 · 절차 자세)`, one);
    down = false;
    await wait(4500);
    await s.p.evaluate(() => { __hk.restart(5); });
    await s.p.waitForFunction(() => __hk.readyState === 'ready' && __hk.match && __hk.match.tick > 5 && __hk.match.seed !== 3 && __hk.ctx.chars.lib && __hk.ctx.chars.actors.length === 10 && !__hk.ctx.chars.actors.some((a) => a.placeholder), null, { timeout: 60000 }).catch(() => {});
    const two = await dolls(s.p);
    ok(two.dolls === 0 && two.lib && two.of === 10, `${what}: 연결이 돌아온 다음 경기는 제 모습이다`, two);
    ok(s.errs.length === 0, `${what}: 예외 0`, s.errs.join(' '));
    await s.shot('lost_' + (what === '영웅' ? 'glb' : 'clips'));
    await s.c.close();
  }
};
PARTS.blip = async () => {
  let until = 0, n = 0;
  const gap = (r) => { if (!until && /src\/sim\/index\.js/.test(r.request().url())) until = Date.now() + 1200; if (Date.now() < until) { n++; return cut(r); } return r.continue(); };
  const s = await open({ q: MATCH, routes: [[/assets\/(heroes|clips|props|balls|chars|tex|audio|cutins)\//, onceEach()], [/src\/.*\.js/, gap]] });
  await inPlay(s.p, 110000).catch(() => {});
  const a = await dolls(s.p).catch((e) => String(e));
  ok(a.dolls === 0 && a.lib && a.of === 10 && n > 0, `끊긴 모듈 ${n}개, 파일마다 한 번씩: 첫 경기부터 멀쩡하다`, a);
  const lost = await s.p.evaluate(() => __hk.ctx.assets.givenUp);
  ok(lost === 0, '포기한 파일 0', lost);
  ok(s.errs.length === 0, '예외 0', s.errs.join(' '));
  await s.c.close();
};
PARTS.hang = async () => {
  const held = [];
  const s = await open({ q: MATCH.replace('&ffwd=6', ''), routes: [[/assets\/heroes\/.*\.glb/, (r, n) => (n === 0 ? held.push(r) : r.continue())]] });
  const at = Date.now();
  await s.p.waitForFunction(() => window.__hk && __hk.readyState === 'ready' && __hk.match, null, { timeout: 90000 }).catch(() => {});
  const a = await dolls(s.p).catch((e) => String(e));
  ok(held.length === 1 && a.dolls === 0, `답하지 않는 영웅 파일: 끊고 다시 받아 경기가 열린다 (${((Date.now() - at) / 1000).toFixed(0)}초)`, a);
  ok(Date.now() - at < 60000, '붙잡힌 시간이 한없지 않다');
  await s.c.close();
};

PARTS.menus = async () => {
  const s = await open({ q: '?assets=1', routes: [[/src\/ui\/(screens\/\w+|matchhud|stagekit|blades|ballpick|dreamteam|menupics|flow)\.js|css\/(menu|k2|match_menus|modes|hud|touch)\.css/, onceEach()]] });
  await s.ready(90000).catch(() => {});
  const see = (n) => s.p.waitForFunction((x) => { const e = document.querySelector(`.ui-screen[data-screen="${x}"]`); return e && e.getBoundingClientRect().width > 0; }, n, { timeout: 25000 }).then(() => true, () => false);
  await wait(1500);
  await s.p.mouse.click(500, 330);
  ok(await see('menu'), '메인 메뉴가 열린다');
  const press = async (label) => { const b = await s.p.evaluate((l) => { const e = document.querySelector(`.k2-main [data-label="${l}"]`); if (!e) return null; const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, label); if (b) await s.p.mouse.click(b[0], b[1]); return !!b; };      // 메인 메뉴는 진짜 포인터만 받는다
  for (const [label, name] of [['설정', 'settings'], ['조작법', 'help']]) {
    await wait(900);
    await press(label);
    ok(await see(name), `${label}이 열린다`);
    await wait(600);
    await s.p.keyboard.press('Escape');
    await see('menu');
  }
  await s.p.waitForFunction(() => /touch\.css/.test([...document.querySelectorAll('link[rel=stylesheet]')].filter((l) => l.sheet).map((l) => l.href).join(' ')), null, { timeout: 15000 }).catch(() => {});
  const sheets = await s.p.evaluate(() => [...document.querySelectorAll('link[rel=stylesheet]')].map((l) => [l.getAttribute('href'), !!l.sheet]));
  ok(sheets.some(([h]) => /menu\.css/.test(h)) && sheets.every(([, good]) => good), '스타일시트가 모두 걸렸다', sheets.filter(([, g]) => !g));
  await s.shot('menus');
  ok(s.errs.length === 0 && !/문제가 생겼|오류/.test(await s.text()), '오류 창과 예외가 없다', s.errs.join(' '));
  await s.c.close();
};

PARTS.first = async () => {
  const opt = (v) => `localStorage.setItem('herokick.last', JSON.stringify(${JSON.stringify(v)}))`;
  const picked = (p) => p.evaluate(() => [...document.querySelectorAll('.ui-screen:not(.k2-gone) .k2-line')].map((e) => [e.dataset.label, ...[...e.querySelectorAll('.k2-cell.k2-on, .k2-st-mid')].map((x) => x.textContent)].join(' ')).filter((x) => /시간|난이도|길이|전반|분/.test(x)));
  for (const [name, seed, want] of [['처음', '', /쉬움/], ['고른 적이 있음', opt({ v: 1, half: 120, diff: 'normal' }), /보통/]]) {
    const s = await open({ init: seed || '1', q: '?screen=quick' });
    await s.ready();
    const got = await s.p.evaluate(async () => { const m = await import('/src/ui/flow.js'); const c = __hk.ctx; return m.initialPick(c.data, c.save.get('last', null)); });
    ok(name === '처음' ? got.diff === 'easy' && got.half === 60 : got.diff === 'normal' && got.half === 120, `${name}: 빠른 대전은 ${got.diff}, ${got.half}초씩`);
    await s.c.close();
    const cup = await open({ init: seed || '1', q: '?screen=cup' });
    await cup.ready();
    await cup.p.waitForSelector('[data-screen="teamselect"]', { timeout: 30000 }); await wait(1200);
    await cup.p.keyboard.press('Enter');
    await cup.p.waitForFunction(() => [...document.querySelectorAll('.ui-screen:not(.k2-gone)')].some((e) => e.dataset.screen !== 'teamselect' && /난이도/.test(e.textContent)), null, { timeout: 20000 }).catch(() => {});
    await wait(900);
    const rows = await picked(cup.p);
    ok(want.test(rows.join(' | ')) && (name !== '처음' || /1분/.test(rows.join(' '))), `${name}: 컵 대회의 처음 값`, rows);
    await cup.shot('first_cup_' + (seed ? 'saved' : 'new'));
    await cup.c.close();
  }
  // 안내: 손가락으로 하는 경기를 간단한 봇이 뛰며, 줄마다 그때의 공 임자를 센다
  const s = await open({ touch: true, q: '?auto=match&device=touch&human=0&tips=1&quality=low&seed=7&half=120&speed=4&diff=easy' });
  await s.p.waitForFunction(() => window.__hk && __hk.ctx && __hk.ctx.match && __hk.ctx.match.tick > 5, null, { timeout: 90000 });
  await s.p.evaluate(() => {
    const c = __hk.ctx; window.__T = []; let n = 0, last = '';
    setInterval(() => { const m = c.match; if (!m) return; const p = m.players[m.teams[0].ctrl]; n++; const has = m.ball.owner === p.id, tx = has ? 30 * (m.teams[0].dir || 1) : m.ball.x, tz = has ? 0 : m.ball.z, dx = tx - p.x, dz = tz - p.z, l = Math.hypot(dx, dz) || 1; c.input.setTouch({ mx: dx / l, mz: dz / l, a: n % 9 === 0, b: n % 7 < 2, c: false, s: false, ult: false, switch: false, sprint: false, lob: false, through: false, shotMod: null }); }, 60);
    const step = () => { const m = c.match, T = c.ui && c.ui.hud && c.ui.hud.help ? c.ui.hud.help.tips : null; if (m && T && T.now !== last) { last = T.now; if (last) { const o = m.ball.owner; window.__T.push([last, o < 0 ? 'loose' : o < 5 ? 'us' : 'them', m.tick]); } } window.__D = !!(T && T.done); requestAnimationFrame(step); };
    step();
  });
  await s.p.waitForFunction(() => window.__D || (__hk.ctx.match && __hk.ctx.match.phase === 'ended'), null, { timeout: 100000 }).catch(() => {});
  const T = await s.p.evaluate(() => window.__T), fit = { pass: 'us', shoot: 'us', cross: 'us', tackle: 'them', switch: 'them' };
  ok(T.some((x) => x[0] === 'sprint' && x[2] <= 600 + 60), '첫 안내: 달리기는 시작 10초 안에 나온다', T.find((x) => x[0] === 'sprint'));
  const bad = T.filter(([id, w]) => fit[id] && fit[id] !== w);
  ok(T.length === 10 && new Set(T.map((x) => x[0])).size === 10, '첫 안내: 열 줄이 한 경기 안에 한 번씩 나온다', T);
  ok(bad.length === 0, '첫 안내: 패스 · 슛 · 크로스는 우리 공일 때, 태클 · 전환은 상대 공일 때 나온다', bad);
  await s.c.close();
};

/** 맨 위 화면에서 서로 겹치거나 밖으로 나간 글 */
const OVER = () => {
  const root = [...document.querySelectorAll('.ui-screen:not(.k2-gone)')].pop(); if (!root) return ['화면이 없음'];
  const L = [], w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); let n;
  while ((n = w.nextNode())) {
    const t = n.textContent.trim(), e = n.parentElement; if (!t || !e.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) continue;
    const g = document.createRange(); g.selectNodeContents(n); const r = g.getBoundingClientRect(); if (r.width < 2) continue;
    let c = e, cutOff = false;
    while (c && c !== root) { if (getComputedStyle(c).overflow !== 'visible') { const q = c.getBoundingClientRect(); if (r.bottom < q.top + 4 || r.top > q.bottom - 4) cutOff = true; } c = c.parentElement; }
    if (!cutOff && !e.closest('.cr-shirt, canvas')) L.push([t.slice(0, 12), r]);
  }
  const out = [];
  for (let i = 0; i < L.length; i++) { const a = L[i][1]; if (a.right > innerWidth + 2 || a.bottom > innerHeight + 2) out.push('밖 ' + L[i][0]); for (let j = i + 1; j < L.length; j++) { const b = L[j][1], x = Math.min(a.right, b.right) - Math.max(a.left, b.left), y = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top); if (x > 3 && y > 5) out.push(L[i][0] + ' x ' + L[j][0]); } }
  return out;
};
const OLD = JSON.parse(fs.readFileSync(new URL('../career/saves/t6.json', import.meta.url), 'utf8')).FW_round3;      // 시험판 6 에서 하던 동네 리그 (읽기만)
PARTS.phones = async () => {
  for (const [w, h] of [[844, 340], [740, 305], [740, 360], [667, 331]]) {
    const s = await open({ w, h, touch: true, q: '?screen=menu&quality=low' });
    await s.p.waitForSelector('[data-screen="menu"]', { timeout: 60000 }); await wait(1500);
    const r = await s.p.evaluate(() => [...document.querySelectorAll('[data-screen="menu"] button')].map((b) => { const g = document.createRange(); g.selectNodeContents(b.querySelector('.k2-main-lb') || b); const q = g.getBoundingClientRect(), x = q.x + q.width / 2, y = q.y + q.height / 2, e = y < innerHeight ? document.elementFromPoint(x, y) : null; return [b.dataset.label, !!e && e.closest('button') === b, Math.round(b.getBoundingClientRect().height)]; }));
    ok(r.length === 9 && r.every((x) => x[1]), `메인 메뉴 ${w}x${h}: 아홉 줄이 모두 제 자리에서 눌린다`, r.filter((x) => !x[1]));
    await s.shot(`menu_${w}x${h}`);
    await s.c.close();
  }
  for (const [w, h] of [[740, 360], [667, 375]]) {
    const s = await open({ w, h, touch: true, q: '?screen=menu&quality=low' });
    await s.ready();
    const put = await s.p.evaluate(async (d) => { const { store } = await (await import('/src/core/store_wire.js')).gameStore(__hk.ctx); await store.read('career.1'); return (await store.write('career.1', d)).ok; }, OLD);
    ok(put, `도전 모드 ${w}x${h}: 지난 시험판의 저장을 1번 칸에 놓았다`);
    await s.p.goto(base + '?screen=career&quality=low', { waitUntil: 'commit' });
    const tap = async (t) => { const b = await s.p.locator(`.ui-screen:not(.k2-gone) >> text=${t}`).first().boundingBox({ timeout: 8000 }); await s.p.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2); };
    await s.p.waitForSelector('text=이어 하기', { timeout: 60000 }); await wait(900);
    for (const [n, t] of [['hub', '이어 하기'], ['player', '선수'], ['league', '리그'], ['pre', '준비하러 가기']]) {
      try { await tap(t); await wait(1700); const o = await s.p.evaluate(OVER); ok(o.length === 0, `도전 모드 ${w}x${h} ${n}: 겹치거나 나간 글이 없다`, o.slice(0, 8)); await s.shot(`career_${w}_${n}`); } catch (e) { ok(false, `도전 모드 ${w}x${h} ${n}`, e.message.slice(0, 120)); }
    }
    await s.c.close();
  }
  for (const [w, h] of [[740, 360], [740, 305], [844, 390]]) {
    const s = await open({ w, h, touch: true, q: '?screen=matchoptions&quality=low' });
    await s.p.waitForSelector('.k2-opt-list', { timeout: 60000 }); await wait(1300);
    const cdp = await s.c.newCDPSession(s.p), T = (type, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: 120, y }] });
    await T('touchStart', 260); for (let y = 250; y > 60; y -= 14) { await T('touchMove', y); await wait(16); } await T('touchEnd'); await wait(900);
    const r = await s.p.evaluate(() => { const e = [...document.querySelectorAll('.k2-opt-list .k2-line')].pop().getBoundingClientRect(); return [Math.round(e.top), Math.round(e.bottom), innerHeight]; });
    ok(r[1] <= r[2] + 1, `경기 설정 ${w}x${h}: 밀면 마지막 줄이 다 보인다`, r);
    await s.c.close();
  }
};

PARTS.calm = async () => {
  const s = await open({ q: MATCH });
  await s.p.waitForFunction(() => window.__hk && __hk.match && __hk.match.phase === 'play' && document.documentElement.dataset.hk === 'ready', null, { timeout: 80000 });
  const run = (on) => s.p.evaluate(async (v) => {
    const c = __hk.ctx, st = c.stage, m = __hk.match; c.save.setSetting('reduceFlash', v); st.rig.cue('reset');
    st.onEvent({ type: 'goal', team: 0, by: 2, x: 24, z: 0, tick: m.tick }, m); st.onEvent({ type: 'clash', stage: 'start', shooter: 2, saver: 5, tick: m.tick }, m);
    let light = 0; const t0 = performance.now();
    while (performance.now() - t0 < 1500) { light = Math.max(light, st.rig.mod.strobe); await new Promise((r) => requestAnimationFrame(r)); }
    return light;
  }, on);
  const off = await run(false); await wait(2500); const on = await run(true);
  ok(off > 0.9, '번쩍임 줄이기를 끄면 골에서 조명이 깜빡인다', off);
  ok(on === 0, '켜면 조명이 깜빡이지 않는다', on);
  ok(s.errs.length === 0, '예외 0', s.errs.join(' '));
  await s.c.close();
};

PARTS.context = async () => {
  const s = await open({ q: MATCH });
  await inPlay(s.p);
  await s.p.evaluate(() => { const gl = document.getElementById('hk-canvas').getContext('webgl2'); window.__x = gl.getExtension('WEBGL_lose_context'); window.__x.loseContext(); });
  await s.p.waitForFunction(() => document.documentElement.dataset.hk === 'error', null, { timeout: 15000 }).catch(() => {});
  ok(await s.hk() === 'error', '그림판을 5초 넘게 잃으면 알린다', await s.text());
  await s.p.evaluate(() => { window.__x.restoreContext(); }); await wait(1500);
  ok(await s.hk() === 'ready' && !await s.p.evaluate(() => !!document.querySelector('[data-overlay^="context"]')), '되찾으면 표시가 걷힌다', await s.hk());
  await s.c.close();
};

PARTS.back = async () => {
  const s = await open({ q: '?auto=match&human=0&home=kor&away=fra&seed=3&quality=low&half=60' });
  await s.p.waitForFunction(() => window.__hk && __hk.match && __hk.match.phase === 'play', null, { timeout: 80000 });
  for (let i = 0; i < 2; i++) {
    await s.p.evaluate(() => history.back());
    const there = await s.p.waitForFunction(() => { const e = document.querySelector('.ui-screen'); return e && e.dataset.screen === 'pause'; }, null, { timeout: 12000 }).then(() => true, () => false);
    ok(there && await s.p.evaluate(() => !!__hk.match), `경기 중의 뒤로 가기 ${i + 1}번째: 일시정지 창이 열리고 경기는 남아 있다`);
    await wait(600);
    await s.p.keyboard.press('Escape');
    await s.p.waitForFunction(() => !__hk.loop.paused, null, { timeout: 8000 }).catch(() => {});
  }
  await s.p.evaluate(() => { __hk.ctx.bus.emit('match', { phase: 'end' }); }); await wait(300);
  ok(await s.p.evaluate(() => !(history.state && history.state.hk)), '경기가 끝나면 끼워 둔 자리를 거둔다');
  ok(s.errs.length === 0, '예외 0', s.errs.join(' '));
  await s.c.close();
};

const want = args.length ? args : Object.keys(PARTS);
for (const a of want) if (!PARTS[a]) { console.error('모르는 시험: ' + a); process.exit(2); }
for (const a of want) {
  const at = Date.now();
  try { await PARTS[a](); } catch (e) { ok(false, `${a}: 끝까지 돌았다`, String(e && e.message ? e.message : e).slice(0, 240)); }
  console.log(`--    ${a} ${((Date.now() - at) / 1000).toFixed(0)}초`);
}
if (browser) await browser.close();
if (srv) await srv.close();
console.log(`release_proof: PASS ${pass}  FAIL ${fail}`);
process.exit(fail ? 1 : 0);
