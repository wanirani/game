#!/usr/bin/env node
// tools/simtest/touch_start_proof.mjs — 손가락으로 시작해도 소리가 나는가, 게임 바깥을 만진 뒤 다시 만지면 깨어나는가. 진짜 브라우저. 한 가지에 30초쯤.
//   node tools/simtest/touch_start_proof.mjs [sound] [mouse] [frame]  [--url http://…/]      --url 이 없으면 이 폴더를 스스로 띄운다
// sound   손가락의 첫 누름은 브라우저가 사용자 동작으로 치지 않는다(떼는 순간부터). 첫 손가락에 소리가 켜져야 한다
// mouse   같은 것을 마우스로 (켜졌다는 알림은 한 번만 간다)
// frame   게임이 틀(iframe) 안에 있을 때: 바깥을 만지면 멈추고, 안을 한 번 만지면 일시정지 창과 함께 돌아온다
// 소리 시험에서는 첫 손가락 앞에 page.evaluate 를 부르지 않는다: Playwright 가 그때 사용자 동작을 하나 주어 잘못이 가려진다. 그래서 준비됐는지는 콘솔로 듣는다.

import { createRequire } from 'node:module';
import { startServer } from '../serve.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const args = process.argv.slice(2);
const at = args.indexOf('--url');
let base = at < 0 ? '' : args.splice(at, 2)[1];
const all = ['sound', 'mouse', 'frame'], want = args.length ? args : all;
for (const a of want) if (!all.includes(a)) { console.error('모르는 시험: ' + a); process.exit(2); }
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let pass = 0, fail = 0;
const ok = (good, text, more = '') => { good ? pass++ : fail++; console.log(`${good ? 'PASS' : 'FAIL'}  ${text}${more === '' ? '' : '  ' + more}`); };

const srv = base ? null : await startServer({ port: 0, quiet: true });
if (srv) base = srv.url;
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--mute-audio', '--autoplay-policy=document-user-activation-required'] });

async function sound(touch) {
  const name = touch ? '손가락' : '마우스';
  const c = await b.newContext({ viewport: { width: 1000, height: 609 }, hasTouch: touch, isMobile: touch });
  await c.addInitScript(() => {
    const A = window.AudioContext;
    window.AudioContext = class extends A { constructor(...a) { super(...a); window.__ac = this; this.addEventListener('statechange', () => console.info('@ac ' + this.state)); } };
    const t = setInterval(() => { if (document.documentElement.dataset.hk === 'ready') { clearInterval(t); console.info('@ready'); } }, 200);
  });
  const p = await c.newPage(), log = [];
  p.on('console', (m) => { const s = m.text(); if (s[0] === '@') log.push(s); });
  p.on('pageerror', (e) => log.push('!' + String(e).slice(0, 160)));
  await p.goto(base, { waitUntil: 'commit' });
  for (let i = 0; i < 300 && !log.includes('@ready'); i++) await wait(200);
  ok(log.includes('@ready'), `${name}: 첫 화면이 떴다`);
  await wait(2500);
  if (touch) await p.touchscreen.tap(500, 330); else await p.mouse.click(500, 330);
  for (let i = 0; i < 20 && !log.includes('@ac running'); i++) await wait(150);
  ok(log.includes('@ac running'), `${name}: 첫 누름에 소리가 켜졌다`, log.join(' '));
  const st = await p.evaluate(() => ({ ac: window.__ac && window.__ac.state, un: !!(window.__hk && window.__hk.audio && window.__hk.audio.unlocked) }));
  ok(st.ac === 'running' && st.un, `${name}: 게임도 소리가 켜진 것을 안다`, JSON.stringify(st));
  // 화면을 껐다 켠 것처럼 소리를 재우면 다음 누름에 깨어난다
  await p.evaluate(() => window.__ac.suspend()); await wait(400); log.length = 0;
  if (touch) await p.touchscreen.tap(500, 330); else await p.mouse.click(500, 330);
  for (let i = 0; i < 20 && !log.includes('@ac running'); i++) await wait(150);
  ok(log.includes('@ac running'), `${name}: 소리가 잠들어도 다음 누름에 깨어난다`);
  // 브라우저가 소리를 아예 닫아 버리면 새로 연다 (새것도 떼는 순간부터 깨어난다)
  await p.evaluate(() => { window.__ac0 = window.__ac; return window.__ac.close(); }); await wait(400); log.length = 0;
  if (touch) await p.touchscreen.tap(500, 330); else await p.mouse.click(500, 330);
  for (let i = 0; i < 20 && !log.includes('@ac running'); i++) await wait(150);
  const re = await p.evaluate(() => ({ fresh: window.__ac !== window.__ac0, ac: window.__ac.state, un: !!window.__hk.audio.unlocked }));
  ok(re.fresh && re.ac === 'running' && re.un, `${name}: 닫힌 소리도 다음 누름에 새로 열린다`, JSON.stringify(re));
  ok(!log.some((s) => s[0] === '!'), `${name}: 예외 0`, log.filter((s) => s[0] === '!').join(' '));
  await c.close();
}

async function frame() {
  const c = await b.newContext({ viewport: { width: 1000, height: 609 }, hasTouch: true, isMobile: true });
  const p = await c.newPage(), errs = [];
  p.on('pageerror', (e) => errs.push(String(e).slice(0, 160)));
  const inner = base + '?auto=match&human=0&device=touch&home=kor&away=fra&seed=3&quality=low&half=60';
  await p.route('**/host.html', (r) => r.fulfill({ contentType: 'text/html', body: `<body style="margin:0;background:#ddd"><button style="height:30px">바깥</button><iframe src="${inner}" style="border:0;width:1000px;height:570px" allow="autoplay; fullscreen"></iframe>` }));
  await p.route((u) => u.search.includes('auto=match'), async (r) => { const x = await r.fetch(), hd = { ...x.headers() }; for (const k of ['content-security-policy', 'x-frame-options', 'cross-origin-opener-policy']) delete hd[k]; r.fulfill({ response: x, headers: hd }); });
  await p.goto(base + 'host.html');
  let f = null;
  for (let i = 0; i < 100 && !f; i++) { f = p.frames().find((x) => x.url().includes('auto=match')); await wait(100); }
  await f.waitForFunction(() => window.__hk && window.__hk.match && window.__hk.match.phase === 'play', null, { timeout: 80000 });
  const st = () => f.evaluate(() => ({ tick: window.__hk.match.tick, paused: window.__hk.loop.paused, screen: (document.querySelector('.ui-screen') || { dataset: {} }).dataset.screen || null }));
  await f.evaluate(() => window.focus()); await wait(300);
  await p.touchscreen.tap(20, 15); await wait(900);
  const out = await st();
  ok(out.paused, '틀: 바깥을 만지면 경기가 기다린다', JSON.stringify(out));
  await p.touchscreen.tap(480, 300);
  let back = await st();
  for (let i = 0; i < 40 && back.screen !== 'pause'; i++) { await wait(250); back = await st(); }      // 창은 처음 열 때 파일을 받는다
  ok(back.screen === 'pause', '틀: 안을 한 번 만지면 일시정지 창이 뜬다', JSON.stringify(back));
  const go = await f.evaluate(() => { const e = [...document.querySelectorAll('.ui-screen button, .ui-screen [data-label], .ui-screen [role=button]')].find((x) => /계속/.test(x.textContent)); if (!e) return null; const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; });
  if (go) { const box = await (await f.frameElement()).boundingBox(); await p.touchscreen.tap(box.x + go[0], box.y + go[1]); }
  let run = await st();
  for (let i = 0; i < 40 && !(!run.paused && run.tick > back.tick); i++) { await wait(250); run = await st(); }
  ok(!run.paused && run.tick > back.tick, "틀: '계속' 을 누르면 이어진다", JSON.stringify(run));
  ok(errs.length === 0, '틀: 예외 0', errs.join(' '));
  await c.close();
}

try {
  if (want.includes('sound')) await sound(true);
  if (want.includes('mouse')) await sound(false);
  if (want.includes('frame')) await frame();
} catch (e) { ok(false, '끝까지 돌았다', String(e && e.message ? e.message : e).slice(0, 240)); }
await b.close();
if (srv) await srv.close();
console.log(`touch_start_proof: PASS ${pass}  FAIL ${fail}`);
process.exit(fail ? 1 : 0);
