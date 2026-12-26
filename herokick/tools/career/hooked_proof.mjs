// tools/career/hooked_proof.mjs — HOOKUP.md 의 토막을 모두 넣은 나무에서 진짜 게임으로 도전 모드를 돈다 (M · I · V · U 절의 증명). 담당 tools.
//   node tools/career/hooked_proof.mjs [play|quit|settings|sound …] [--root <폴더>] [--out .work/hooked]
// 토막이 없는 나무에서는 SKIP. 사본에서 해 보는 법:
//   사본을 만들고  node tools/career/hookup_check.mjs --root <사본> --apply  다음에  node tools/career/hooked_proof.mjs --root <사본>
// play      메뉴 → 도전 모드 → 빠른 시작 → 로딩 · HUD → 진짜 경기(끝까지 빨리 돌린다) → 기록
// quit      경기에서 일시정지 → 기권하기 → 기록 → 허브 · 탭 · 선택지(Q · E · Tab) → 메뉴
// settings  설정의 '저장' 탭: 저장하기 · 불러오기, 칸 셋, 칸의 창, 돌아오는 자리
// shop      스타일 상점: 미리 보기의 선수가 무대에 크게 서 있고, 물건마다 새로 움직이고, 하나 사서 쓰면 저장에 남는다 (소유자의 화면, 손가락, 글자 1.3배)
// sound     새 소리 다섯을 귀 없이 잰다 (길이 · 꼭대기 값)
// easier    권역에서 세 판 내리 지면 '한 칸 낮춰도 괜찮아' 가 뜨고, 설정에서 따르면 다음 경기의 상대가 약해진다 (소유자의 화면 1000×609, 손가락)
// harder    동네에서 두 골 넘는 차로 세 판 내리 이기면 '한 칸 올려 보자' 가 뜨고, 따르면 다음 경기의 AI 와 상대가 세진다 (1280×720, 자판)
//           경기 셋은 진짜로 뛰고 점수만 정해 둔다. --size 1000x609 로 크기를, --early 1000 으로 '기록 화면을 1초 만에 넘기면 조언을 보는가' 를 판정한다

import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const args = process.argv.slice(2);
const opt = (name, def) => { const i = args.indexOf(name); return i < 0 ? def : args.splice(i, 2)[1]; };
const ROOT = path.resolve(opt('--root', HERE));
const OUT = path.resolve(ROOT, opt('--out', '.work/hooked'));
const SIZE = opt('--size', '');
const EARLY = Number(opt('--early', 0));
const parts = args.length ? args : ['play', 'quit', 'settings', 'shop', 'sound', 'easier', 'harder'];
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
async function fresh({ size = '1280x720', touch = false } = {}) {
  if (page) await page.context().close();
  const [width, height] = (SIZE || size).split('x').map(Number);
  page = await (await browser.newContext({ viewport: { width, height }, hasTouch: touch, isMobile: touch })).newPage();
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

// ── 난이도 조언 ──────────────────────────────────────────────────────────────

const mod = (p) => import(pathToFileURL(path.join(ROOT, p)).href);
/** 그 단계의 시즌 첫 경기 앞에 선 선수를 만들어 1번 칸에 넣고 도전 모드를 연다 (위 단계는 결과 모델 봇이 올려 준다) */
async function seat(tier, change = (x) => x, query = '') {
  await (await mod('src/data/index.js')).loadData();
  const [S, T, R, L] = await Promise.all(['src/career/state.js', 'src/career/transfer.js', 'src/career/rng.js', 'src/data/career/leagues.js'].map(mod));
  const { playSeason } = await import('./bot.mjs');
  const d = S.presetDraft('striker');
  d.name = '가온'; d.nameEn = 'GAON';
  let s = T.joinClub(S.createCareer(d, 'advice.' + tier), L.clubsOf('kr_l6')[0]).state;
  for (let g = 0; s.club.tier < tier && g < 12; g++) { s = await playSeason(s, 'good', R.hashRng('advice', tier, g)); s = T.acceptOffer(s, s.season.end.pick).state; }
  await boot('screen=menu&seed=7'); await until('menu');
  const put = await page.evaluate(async (doc) => {
    const { store } = await (await import('/src/core/store_wire.js')).gameStore(window.__hk.ctx);
    await store.read('career.1');
    const w = await store.writeSeason('career.1', doc); await store.idle();
    return w.ok;
  }, change(s));
  if (!put) throw new Error('선수를 칸에 넣지 못했다');
  await boot('screen=career&seed=7' + query); await until('career_slots');
}

/** want = -1 | 1, tier = 뛸 단계, score = 정해 둘 점수, touch = 손가락 */
async function advice(want, { tier, score, touch }) {
  const note = want < 0 ? 'easier' : 'harder';
  const text = (await mod('src/data/career/text_career.js')).TEXT_CAREER['career.note.' + note];
  /** 그 이름의 단추를 누른다: 손가락이면 톡, 자판이면 초점을 옮겨 Enter */
  const press = async (k, rest = 300) => {
    if (touch) {
      const at = await page.evaluate((x) => { const it = window.__hk.ctx.ui.cur.items.find((i) => i.key === x); const n = it && (it.node || it.el); if (!n) return null; const b = n.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; }, k);
      if (!at) throw new Error('누를 것이 없다: ' + k);
      await page.touchscreen.tap(...at); await page.waitForTimeout(rest);
    } else { if ((await focus(k)) < 0) throw new Error('누를 것이 없다: ' + k); await key('Enter', rest); }
  };
  /** 조언의 자리와 짙기 (o = 위로 이어진 모든 요소의 짙기를 곱한 값: 화면이 넘어오는 동안은 보인다고 치지 않는다) */
  const shown = () => page.evaluate((x) => { const n = [...document.querySelectorAll('.cr-foot-said, .cr-tip-t')].find((e) => e.textContent === x); if (!n) return null; const b = n.getBoundingClientRect(); return { x: Math.round(b.left), y: Math.round(b.top), w: Math.round(b.width), h: Math.round(b.height), o: ((e, o) => { for (; e; e = e.parentElement) o *= Number(getComputedStyle(e).opacity); return o; })(n, 1), in: b.left >= 0 && b.right <= innerWidth && b.top >= 0 && b.bottom <= innerHeight }; }, text);
  await seat(tier);
  await key('Enter');
  await until('career_hub', 600);
  const early = [];
  let seen = null;
  for (let n = 1; n <= 3; n++) {
    if ((await name()) === 'career_hub') { await press('go', 0); await until('career_prematch', 700); }
    await press('go', 0); await matchReady();
    await page.evaluate(async (sc) => {                                                       // 경기는 진짜로 흐르고 점수만 정한다
      const hk = window.__hk;
      for (let i = 0; i < 40 && !['fulltime', 'end', 'over'].includes(hk.match.phase); i++) { hk.match.score[0] = sc[0]; hk.match.score[1] = sc[1]; await hk.ffwd(8); }
      hk.resume();
    }, score);
    await until('career_post', 0, 60000);
    const t0 = Date.now();
    if (n === 3 && EARLY) {
      await page.waitForTimeout(EARLY); await press('next', 0);
      let saw = false; while (Date.now() - t0 < 7000) { if (await shown()) saw = true; await page.waitForTimeout(60); }
      ok(`${note}: 기록 화면을 ${EARLY}ms 만에 넘겨도 조언을 본다`, saw && !!(await shown()) && (await name()) === 'career_prematch', `지금 화면 ${await name()}, 조언 ${JSON.stringify(await shown())}`);
      await shot('advice_' + note + '_early');
      return;
    }
    for (let last = null; Date.now() - t0 < 6000;) {                                          // 다 나타나고 자리도 멈춘 때
      const a = await shown();
      if (a && a.o > 0.95 && last && last.x === a.x && last.y === a.y) { seen = { at: Date.now() - t0, ...a }; break; }
      last = a; await page.waitForTimeout(40);
    }
    if (n < 3) { if (seen) early.push(n); seen = null; await press('next', 0); await until('career_prematch', 500); }
  }
  await page.waitForTimeout(500); await shot('advice_' + note);                                // 화면의 첫 누름 막이(0.4초)가 풀린 뒤에
  const s3 = await state();
  ok(`${note}: 셋째 경기 뒤에 조언이 화면 안에 뜬다. 첫째와 둘째 뒤에는 없다`, !!seen && seen.in && !early.length, `${s3.season.results.join(' ')} → ${seen ? `'${text}' ${(seen.at / 1000).toFixed(1)}초에, 자리 ${seen.x},${seen.y} 크기 ${seen.w}×${seen.h}` : '뜨지 않았다'}`);
  ok(`${note}: 조언이 점수와 승패를 가리지 않고, 따로 뜨는 알림 띠도 없다`, await page.evaluate(() => { const a = document.querySelector('.cr-foot-said').getBoundingClientRect(), b = document.querySelector('.cr-score'); const r = b && b.getBoundingClientRect(); return !document.querySelector('.cr-toast') && !!r && (a.top >= r.bottom || a.bottom <= r.top); }));
  // 따른다: 허브 → 도전 모드 설정 → 난이도 한 칸
  await press('hub', 0); await until('career_hub', 600);
  ok(`${note}: 허브에도 조언과 단추가 있다`, !!(await shown()) && (await shown()).in);
  await shot('advice_' + note + '_hub');
  if (touch) await press('tip', 0); else await key('Tab');                    // 손가락은 조언 옆의 단추로, 자판은 늘 있던 길로
  await until('career_options', 500);
  if (touch) {
    const at = await page.evaluate((x) => { const n = [...document.querySelectorAll('.cr-opts button, .cr-opts [role=button], .cr-opts .cr-seg')].find((e) => e.textContent.trim() === x && e.getBoundingClientRect().width); if (!n) return null; const b = n.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; }, want < 0 ? '쉬움' : '어려움');
    if (!at) throw new Error('난이도 단추가 없다');
    await page.touchscreen.tap(...at);
  } else { await focus('difficulty'); await key(want < 0 ? 'ArrowLeft' : 'ArrowRight'); }
  await page.waitForTimeout(350); await shot('advice_' + note + '_opt');
  await press('done', 0); await until('career_hub', 500);
  const s4 = await state();
  ok(`${note}: 설정에서 고르면 바로 남는다`, s4.opts.difficulty === want, `난이도 ${s3.opts.difficulty} → ${s4.opts.difficulty}`);
  ok(`${note}: 따르고 나면 조언은 사라진다`, !(await shown()) && s4.season.tip === undefined);
  // 다음 경기: 진짜로 시작한 경기의 값을, 바꾸지 않았을 때의 값에 댄다
  await press('go', 0); await until('career_prematch', 700); await shot('advice_' + note + '_next');
  const was = await page.evaluate(async () => { const M = await import('/src/career/match.js'), st = (await import('/src/ui/career.js')).careerState(window.__hk.ctx); const c = M.kickoff(M.setOption(st, 'difficulty', 0)).intent.config; return { ai: c.difficulty[1], opp: c.away.id, me: c.home.lineup.map((d) => d.stats), them: c.away.lineup.map((d) => d.stats) }; });
  await press('go', 0); await matchReady();
  const now = await page.evaluate(() => { const c = window.__hk.match.cfg, f = (t) => t.slots.map((x) => x.def.stats); return { ai: c.difficulty[1], opp: c.away.id, me: f(c.home), them: f(c.away) }; });
  await page.evaluate(() => window.__hk.ffwd(4)); await page.waitForTimeout(400); await shot('advice_' + note + '_match');
  const sum = (list) => list.slice(1).reduce((a, x) => a + ['speed', 'power', 'shot', 'pass', 'defense', 'tech'].reduce((b, k) => b + (x[k] || 0), 0), 0) / 24;       // 필드 넷의 평균 능력치
  const [a, b] = [sum(was.them), sum(now.them)];
  const LV = ['easy', 'normal', 'hard', 'legend'];
  ok(`${note}: 다음 경기의 상대가 ${want < 0 ? '약해진다' : '세진다'}`, was.opp === now.opp && (b - a) * want > 0.2, `${now.opp} 필드 넷의 평균 ${a.toFixed(2)} → ${b.toFixed(2)}`);
  ok(`${note}: 다음 경기의 AI 도 한 칸 ${want < 0 ? '내려간다' : '올라간다'}`, LV.indexOf(now.ai) - LV.indexOf(was.ai) === want, `${was.ai} → ${now.ai}`);
  ok(`${note}: 내 팀은 그대로`, JSON.stringify(was.me) === JSON.stringify(now.me));
}

const RUN = {
  async play() {
    await boot('screen=menu&seed=7');
    await until('menu');
    ok('메뉴에 도전 모드가 있다', (await focus('career')) >= 0);
    await page.waitForTimeout(300); await shot('menu');
    await key('Enter'); await until('career_slots'); await key('Enter'); await until('career_create'); await key('ArrowRight'); await key('Enter', 500); await key('Enter', 600); await key('Enter', 500);
    await key('Enter'); await sign(); await until('career_prematch', 700);
    await page.evaluate(() => { window.__sub = [...document.querySelectorAll('.k2-bar *, .k2-note, [class^=cr-]')].map((e) => e.childElementCount ? '' : e.textContent).find((t) => t.includes('운동장')) || ''; });
    await key('Enter', 0);
    const load = await page.waitForFunction(() => { const c = document.querySelectorAll('.k2-load-team .k2-mark-club'); return c.length === 2 ? [...document.querySelectorAll('.k2-load-team')].map((e) => e.textContent) : null; }, null, { timeout: 15000 }).then((h) => h.jsonValue()).catch(() => null);
    if (load) await shot('loading');
    ok('로딩 화면에 두 구단의 문장과 이름', !!load, load ? load.join(' : ') : '');
    const [pre, now] = await page.evaluate(() => [window.__sub, (document.querySelector('.k2-load-pitch') || {}).textContent]);
    ok('로딩 화면의 구장 이름이 경기 앞 화면과 같다', !!now && now.includes('학교 운동장') && !!pre && pre.includes(now.replace(/^.*?([가-힣]+동 학교 운동장).*$/, '$1')), `${pre} → ${now}`);
    await matchReady();
    await page.evaluate(() => window.__hk.ffwd(6)); await page.waitForTimeout(700); await shot('hud');
    const hud = await page.evaluate(() => {
      const faces = [...document.querySelectorAll('.hud-mini > img')].map((im) => { const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight; c.getContext('2d').drawImage(im, 0, 0); const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let h = 0; for (let i = 0; i < d.length; i += 16) h = (h * 31 + d[i] * 3 + d[i + 1] * 5 + d[i + 2]) | 0; return h; });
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
    const tabs = await page.evaluate(() => [...document.querySelectorAll('.k2-tab')].map((e) => e.textContent));
    ok("설정에 '저장' 탭이 있다", tabs.at(-1) === '저장', tabs.join(' '));
    await key('KeyQ', 400); await shot('settings');
    const on = await page.evaluate(() => { const l = [...document.querySelectorAll('.k2-set-list')].filter((x) => !x.hidden); return l.length === 1 ? l[0].innerText.replace(/\s+/g, ' ') : ''; });
    ok('저장하기 · 불러오기와 저장하는 곳, 칸 셋이 보인다', ['저장하기', '불러오기', '마지막 저장', '이 기기', '3번 칸'].every((x) => on.includes(x)), on);
    await focus('save.2'); await key('Enter'); await until('career_ask', 400); await shot('settings_slot');
    await key('Escape'); await until('settings', 700);
    ok('닫으면 같은 줄로 돌아온다', await page.evaluate(() => { const c = window.__hk.ctx.ui.cur; return c.items[c.focus].key === 'save.2'; }));
    await shot('settings_back');
    await key('KeyE', 300); await key('ArrowDown'); await key('ArrowDown');
    ok('다른 탭도 그대로 넘어간다', await page.evaluate(() => document.querySelector('.k2-tab.k2-on').textContent === '조작'));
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
  /** 미리 보기의 캔버스에서 그려진 자리를 잰다: 무대의 크기 정하기가 빠지면 64 px 로 남는다 (2026-12-24 에 합치다가 그랬다) */
  async shop() {
    await seat(0, (d) => { d.wallet.coin = 5000; return d; }, '&textzoom=1.3');
    const tap = async (k, rest) => { if ((await focus(k)) < 0) throw new Error('누를 것이 없다: ' + k); await key('Enter', rest); };
    await key('Enter'); await until('career_hub', 600); await tap('style', 0); await until('career_style', 2500);
    const figure = () => page.evaluate(() => {
      const c = document.querySelector('.cr-st-view canvas'); if (!c || !c.width) return null;
      const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let y0 = 1e9, y1 = -1, sum = 0;
      for (let y = 0; y < c.height; y += 2) for (let x = 0; x < c.width; x += 2) if (d[(y * c.width + x) * 4 + 3] > 200) { y0 = Math.min(y0, y); y1 = Math.max(y1, y); sum = (sum * 31 + x * 7 + y) % 1e9; }
      return { w: c.clientWidth, h: c.clientHeight, tall: Math.round(((y1 - y0) / c.height) * c.clientHeight), sum };
    });
    const a = await figure(); await page.waitForTimeout(400); const b = await figure();
    ok('shop: 미리 보기의 선수가 크다 (화면 높이의 3분의 1 넘게)', !!a && a.tall > 200 && a.w > 300, JSON.stringify(a));
    ok('shop: 선수가 움직인다', !!a && !!b && a.sum !== b.sum);
    await shot('shop');
    const id = await page.evaluate(async () => { const ST = await import('/src/career/style.js'), st = (await import('/src/ui/career.js')).careerState(window.__hk.ctx); const it = window.__hk.ctx.ui.cur.items.find((i) => i.key.startsWith('i.') && ST.canBuy(st, i.key.slice(2)).ok); return it && it.key; });
    const coin = (await state()).wallet.coin;
    await focus(id); await page.waitForTimeout(700); await tap('act', 700); await shot('shop_buy'); await key('Enter', 1600);
    const st = await state();
    ok('shop: 하나 사면 돈이 줄고 가진 것에 든다', st.wallet.coin < coin && st.style.own.includes(id.slice(2)), `${id.slice(2)} · ${coin} → ${st.wallet.coin}`);
    ok('shop: 산 뒤에도 선수가 그대로 크다', ((await figure()) || {}).tall > 150, JSON.stringify(await figure()));
    await shot('shop_after');
  },
  easier: () => advice(-1, { tier: 1, score: [0, 2], touch: true }),
  harder: () => advice(1, { tier: 0, score: [3, 0], touch: false }),
};

for (const p of parts) {
  const n = bad.length;
  await fresh(p === 'easier' || p === 'shop' ? { size: '1000x609', touch: true } : {});
  try { await RUN[p](); } catch (e) { ok(`${p}: 끝까지 돌았다`, false, String((e && e.message) || e).slice(0, 300)); await shot('fail_' + p).catch(() => {}); }
  ok(`${p}: 콘솔 오류 · 예외 · 못 찾은 파일 0`, bad.length === n, [...new Set(bad.slice(n))].slice(0, 6).join(' | '));
}
await browser.close();
await srv.close();
console.log(`${fail ? 'FAIL' : 'PASS'}  통과 ${pass} · 실패 ${fail}`);
process.exit(fail ? 1 : 0);
