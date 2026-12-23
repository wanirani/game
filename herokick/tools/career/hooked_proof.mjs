// tools/career/hooked_proof.mjs — HOOKUP.md 의 토막을 모두 넣은 나무에서 진짜 게임으로 도전 모드를 돈다 (M · I · V · U 절의 증명). 담당 tools.
//   node tools/career/hooked_proof.mjs [play|quit|settings|sound …] [--root <폴더>] [--out .work/hooked]
// 토막이 없는 나무에서는 SKIP. 사본에서 해 보는 법:
//   사본을 만들고  node tools/career/hookup_check.mjs --root <사본> --apply  다음에  node tools/career/hooked_proof.mjs --root <사본>
// play      메뉴 → 도전 모드 → 빠른 시작 → 로딩 · HUD → 진짜 경기(끝까지 빨리 돌린다) → 기록
// quit      경기에서 일시정지 → 기권하기 → 기록 → 허브 · 탭 · 선택지(Q · E · Tab) → 메뉴
// settings  설정의 '저장' 탭: 칸 셋, 칸의 창, 돌아오는 자리
// sound     새 소리 다섯을 귀 없이 잰다 (길이 · 꼭대기 값)

import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const args = process.argv.slice(2);
const opt = (name, def) => { const i = args.indexOf(name); return i < 0 ? def : args.splice(i, 2)[1]; };
const ROOT = path.resolve(opt('--root', HERE));
const OUT = path.resolve(ROOT, opt('--out', '.work/hooked'));
const parts = args.length ? args : ['play', 'quit', 'settings', 'sound'];
const has = (file, text) => fs.readFileSync(path.join(ROOT, file), 'utf8').includes(text);
const need = [['src/ui/flow.js', "next === 'career'"], ['src/data/index.js', 'export function whoOf'], ['src/core/input.js', 'NAV_DIRS'], ['src/ui/screens/settings.js', 'career_save.js'], ['src/ui/hud.js', 'clubArt'], ['src/audio/index.js', 'sfx_career.js']];
const miss = need.filter(([f, x]) => !has(f, x));
if (miss.length) { console.log('SKIP: 아직 넣지 않은 토막이 있다: ' + miss.map(([f]) => f).join(', ')); process.exit(0); }

const { startServer } = await import(pathToFileURL(path.join(ROOT, 'tools/serve.mjs')).href);
const { chromium } = createRequire(import.meta.url)('playwright');
fs.mkdirSync(OUT, { recursive: true });
const srv = await startServer({ port: 0, root: ROOT, quiet: true });
const base = srv.url.replace(/\/$/, '');
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const bad = [];
let page = null;
/** 묶음마다 새 저장소에서 시작한다: 앞 묶음의 선수가 남아 있으면 '새로' 가 '이어 하기' 가 된다 */
async function fresh() {
  if (page) await page.context().close();
  page = await (await browser.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
  page.on('console', (m) => { if (m.type() === 'error') bad.push('콘솔 ' + m.text().slice(0, 200)); });
  page.on('pageerror', (e) => bad.push('예외 ' + e.message.slice(0, 200)));
  page.on('response', (r) => { if (r.status() >= 400) bad.push(`${r.status()} ${r.url().slice(base.length)}`); });
}

let pass = 0; let fail = 0;
const ok = (name, good, detail = '') => { if (good) pass += 1; else fail += 1; console.log(`${good ? 'PASS' : 'FAIL'}  ${name}${detail === '' ? '' : '  ' + detail}`); };
const shot = (name) => page.screenshot({ path: path.join(OUT, name + '.jpg'), type: 'jpeg', quality: 85 });
const boot = async (query) => {
  await page.goto(`${base}/?quality=low&${query}`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__hk && document.documentElement.dataset.hk === 'ready', null, { timeout: 60000 });
};
const name = () => page.evaluate(() => { const c = window.__hk.ctx.ui.cur; return c ? c.name : ''; });
const until = async (want, rest = 500, ms = 25000) => {
  await page.waitForFunction((n) => { const c = window.__hk.ctx.ui.cur; return c && c.name === n; }, want, { timeout: ms }).catch(async () => { throw new Error(`${want} 화면이 오지 않는다 (지금 ${await name()})`); });
  await page.waitForTimeout(rest);
};
const key = async (k, rest = 120) => { await page.keyboard.press(k); await page.waitForTimeout(rest); };
const focus = (k) => page.evaluate((x) => { const u = window.__hk.ctx.ui; const i = u.cur.items.findIndex((it) => it.key === x); if (i >= 0) u._focus(i, true); return i; }, k);
/** 서명은 사람이 한다 (2026-12-23): 기다려서는 넘어가지 않고, 0.8초 꾹 눌러야 도장이 찍힌다. 기사도 누를 때까지 남는다 */
const sign = async () => {
  await until('career_sign', 4500); if ((await name()) !== 'career_sign') throw new Error('누르지 않았는데 서명이 지나갔다');
  await page.keyboard.down('Enter'); await page.waitForTimeout(1000); await page.keyboard.up('Enter');
  await until('career_news', 700); await key('Enter');
};
const state = () => page.evaluate(async () => (await import('/src/ui/career.js')).careerState(window.__hk.ctx));
const matchReady = async () => {
  await page.waitForFunction(() => { try { return !!window.__hk.match && window.__hk.summary() && window.__hk.ctx.loop.running; } catch { return false; } }, null, { timeout: 60000 });
  await page.waitForTimeout(600);
};

const RUN = {
  async play() {
    await boot('screen=menu&seed=7');
    await until('menu');
    ok('메뉴에 도전 모드가 있다', (await focus('career')) >= 0);
    await page.waitForTimeout(300); await shot('menu');
    await key('Enter'); await until('career_slots'); await key('Enter'); await until('career_create'); await key('ArrowRight'); await key('Enter', 500); await key('Enter', 600); await key('Enter', 500);
    await key('Enter'); await sign(); await until('career_prematch', 700);
    await page.evaluate(() => { window.__sub = [...document.querySelectorAll('.ui-scr-body *, [class^=cr-]')].map((e) => e.childElementCount ? '' : e.textContent).find((t) => t.includes('운동장')) || ''; });
    await key('Enter', 0);
    const load = await page.waitForFunction(() => { const c = document.querySelectorAll('.ui-load-team .cr-art-crest'); return c.length === 2 ? [...document.querySelectorAll('.ui-load-team')].map((e) => e.textContent) : null; }, null, { timeout: 15000 }).then((h) => h.jsonValue()).catch(() => null);
    if (load) await shot('loading');
    ok('로딩 화면에 두 구단의 문장과 이름', !!load, load ? load.join(' : ') : '');
    const [pre, now] = await page.evaluate(() => [window.__sub, (document.querySelector('.ui-load-pitch') || {}).textContent]);
    ok('로딩 화면의 구장 이름이 경기 앞 화면과 같다', !!now && now.includes('학교 운동장') && !!pre && pre.includes(now.replace(/^.*?([가-힣]+동 학교 운동장).*$/, '$1')), `${pre} → ${now}`);
    await matchReady();
    await page.evaluate(() => window.__hk.ffwd(6)); await page.waitForTimeout(700); await shot('hud');
    const hud = await page.evaluate(() => {
      const faces = [...document.querySelectorAll('.hud-mini canvas')].map((c) => { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let h = 0; for (let i = 0; i < d.length; i += 16) h = (h * 31 + d[i] * 3 + d[i + 1] * 5 + d[i + 2]) | 0; return h; });
      return { n: faces.length, kinds: new Set(faces).size, cache: window.__hk.ctx.ui.hud.portraitCache.size };
    });
    ok('HUD: 얼굴 열이 저마다 다르다', hud.n === 10 && hud.kinds >= 9, JSON.stringify(hud));
    const t0 = Date.now();
    // ffwd 는 경기를 멈춰 둔다: 끝난 단계까지 감고 나서 풀면 장면이 스스로 닫힌다
    const end = await page.evaluate(async () => { for (let n = 0; n < 40 && !['fulltime', 'end', 'over'].includes(window.__hk.match.phase); n++) await window.__hk.ffwd(8); const p = window.__hk.match.phase; window.__hk.resume(); return p; });
    console.log('      경기의 마지막 단계: ' + end);
    await until('career_post', 3500, 60000);
    await shot('post');
    const s1 = await state();
    ok('진짜 경기의 결과가 규칙에 들어갔다', s1.season.round === 1 && /^[WDL]\d+-\d+$/.test(s1.season.results[0]), `${s1.season.results[0]}, ${Math.round((Date.now() - t0) / 1000)}초`);
  },
  async quit() {
    await boot('screen=career&seed=7');
    await until('career_slots'); await key('Enter'); await until('career_create'); await key('ArrowRight'); await key('Enter', 500); await key('Enter', 600); await key('Enter', 500);
    await key('Enter'); await sign(); await until('career_prematch', 700); await key('Enter', 0); await matchReady();
    await page.evaluate(() => window.__hk.ffwd(5)); await key('Escape'); await until('pause', 400); await shot('pause');
    const rows = await page.evaluate(() => window.__hk.ctx.ui.cur.items.map((it) => it.key || it.value));
    ok('일시정지에 다시 하기가 없다', !rows.includes('restart'), rows.join(' '));
    const at = await page.evaluate(() => { const u = window.__hk.ctx.ui; const i = u.cur.items.findIndex((it) => it.value === 'quit' || it.key === 'quit'); if (i >= 0) u._focus(i, true); return i; });
    ok('기권하기가 있다', at >= 0);
    await key('Enter', 500);
    if ((await name()) === 'confirm') { await shot('quit'); await page.evaluate(() => { const u = window.__hk.ctx.ui; u._focus(u.cur.items.findIndex((it) => it.value === true), true); }); await key('Enter'); }
    await until('career_post', 3000);
    const s2 = await state();
    ok('기권은 0:3 패', s2.season.round === 1 && s2.season.results[0] === 'L0-3', s2.season.results[0]);
    await focus('hub'); await key('Enter'); await until('career_hub', 600); await shot('hub');
    await key('KeyE'); await until('career_player', 400); await key('KeyE'); await until('career_league', 400); await key('KeyQ'); await until('career_player', 300);
    ok('Q · E 가 진짜 입력에서 온다', true);
    await key('Escape'); await until('career_hub'); await key('Tab'); await until('career_options', 300); await key('Escape'); await until('career_hub', 300);
    await key('Escape'); await until('career_slots', 300); await key('Escape'); await until('menu', 500);
    ok('메뉴로 돌아온다', true);
  },
  async settings() {
    await boot('screen=settings');
    await until('settings', 900);
    const tabs = await page.evaluate(() => [...document.querySelectorAll('.ui-tab-label')].map((e) => e.textContent));
    ok("설정에 '저장' 탭이 있다", tabs.at(-1) === '저장', tabs.join(' '));
    await key('KeyQ', 400); await shot('settings');
    const on = await page.evaluate(() => { const l = [...document.querySelectorAll('.ui-set-list')].filter((x) => !x.hidden); return l.length === 1 ? l[0].innerText.replace(/\s+/g, ' ') : ''; });
    ok('저장하는 곳과 칸 셋이 보인다', on.includes('이 기기') && on.includes('3번 칸'), on);
    await focus('save.2'); await key('Enter'); await until('career_ask', 400); await shot('settings_slot');
    await key('Escape'); await until('settings', 700);
    ok('닫으면 같은 줄로 돌아온다', await page.evaluate(() => { const c = window.__hk.ctx.ui.cur; return c.items[c.focus].key === 'save.2'; }));
    await shot('settings_back');
    await key('KeyE', 300); await key('ArrowDown'); await key('ArrowDown');
    ok('다른 탭도 그대로 넘어간다', await page.evaluate(() => document.querySelector('.ui-tab-on').textContent === '조작'));
    await key('Escape'); await until('menu', 400);
  },
  async sound() {
    await boot('screen=menu');
    const r = await page.evaluate(async () => {
      const { RECIPES } = await import('/src/audio/sfx.js');
      const before = 'ui_pen' in RECIPES;
      window.__hk.ctx.bus.emit('ui:sfx', { name: 'ui_pen' });
      for (let i = 0; i < 100 && !RECIPES.ui_pen; i++) await new Promise((r) => setTimeout(r, 30));
      if (before || !RECIPES.ui_pen) return { ui_pen: [0, 0, 0] };          // 처음 불릴 때 들어와야 한다
      const out = {};
      for (const n of ['ui_pen', 'ui_stamp', 'ui_paper', 'ui_levelup', 'ui_reveal', 'ui_ok']) {
        const ac = new OfflineAudioContext(1, 44100, 44100);
        const end = RECIPES[n](ac, ac.destination, 0, 1);
        const d = (await ac.startRendering()).getChannelData(0);
        let peak = 0, sum = 0; for (const v of d) { peak = Math.max(peak, Math.abs(v)); sum += v * v; }
        out[n] = [Number(end.toFixed(2)), Number(peak.toFixed(2)), Number(Math.sqrt(sum / d.length).toFixed(3))];
      }
      return out;
    });
    ok('새 소리 다섯: 소리가 나고 찌그러지지 않는다', Object.values(r).every(([end, peak]) => end > 0.03 && end < 1 && peak > 0.02 && peak < 1), JSON.stringify(r));
  },
};

for (const p of parts) {
  const n = bad.length;
  await fresh();
  try { await RUN[p](); } catch (e) { ok(`${p}: 끝까지 돌았다`, false, String((e && e.message) || e).slice(0, 300)); await shot('fail_' + p).catch(() => {}); }
  ok(`${p}: 콘솔 오류 · 예외 · 못 찾은 파일 0`, bad.length === n, [...new Set(bad.slice(n))].slice(0, 6).join(' | '));
}
await browser.close();
await srv.close();
console.log(`${fail ? 'FAIL' : 'PASS'}  통과 ${pass} · 실패 ${fail}`);
process.exit(fail ? 1 : 0);
