// tools/career/hooked_proof.mjs — HOOKUP.md 의 토막을 모두 넣은 나무에서 진짜 게임으로 도전 모드를 돈다 (M · I · V · U 절의 증명). 담당 tools.
//   node tools/career/hooked_proof.mjs [play|quit|settings|sound …] [--root <폴더>] [--out .work/hooked]
// 토막이 없는 나무에서는 SKIP. 사본에서 해 보는 법:
//   사본을 만들고  node tools/career/hookup_check.mjs --root <사본> --apply  다음에  node tools/career/hooked_proof.mjs --root <사본>
// play      메뉴 → 도전 모드 → 빠른 시작 → 로딩 · HUD → 진짜 경기(끝까지 빨리 돌린다) → 기록
// quit      경기에서 일시정지 → 기권하기 → 기록 → 허브 · 탭 · 선택지(Q · E · Tab) → 메뉴
// settings  설정의 '저장' 탭: 저장하기 · 불러오기, 칸 셋, 칸의 창, 돌아오는 자리
// shop      스타일 상점: 미리 보기의 선수가 무대에 크게 서 있고, 물건마다 새로 움직이고, 하나 사서 쓰면 저장에 남는다 (소유자의 화면, 손가락, 글자 1.3배)
// sound     새 소리 다섯을 귀 없이 잰다 (길이 · 꼭대기 값)
// easier    권역에서 두 판 내리 지면 기록 화면에 감독님의 말씀과 '다음 경기는 조금 쉽게' 단추가 나오고, 한 번 누르면 저장에 남고, '되돌리기' 로 돌아가고,
//           다시 누르면 다음 경기의 상대가 조금 약해진다. AI 와 내 팀은 그대로다 (소유자의 화면 1000×609, 손가락, POLISH_SPEC 6.1)
// coach     진 까닭 한 줄과 '30초 해 보기': 과제가 우리 팀으로 열리고 같은 경기 기록으로 돌아온다. 까닭을 고르는 손과 과제 guard 가 없는 나무에서는 SKIP (POLISH_SPEC 7.2)
// harder    동네에서 두 골 넘는 차로 세 판 내리 이기면 '한 칸 올려 보자' 가 뜨고, 따르면 다음 경기의 AI 와 상대가 세진다 (1280×720, 자판)
// league    시험판 7 의 저장(권역 4라운드)을 브라우저 저장소에 그대로 두고 연다: 초대장 → 지금 가기 → 서명 → 기사 → 떡케이크 리그의 첫 경기 → 기록 → 껐다 켜기 (1000×609, 손가락)
// old       시험판 6 · 7 · 7.2 · 8 · 9 의 저장을 하나씩 옛 판이 쓴 그대로 두고 연다: 진짜 경기 하나(감아서) → 기록 → 껐다 켜기. 떡케이크의 저장은 골이야컵의 8강이다 (TOP_SPEC 15장)
//           --real 이면 경기를 감지 않고 손가락으로 끝까지 뛴다(5–8분). 없으면 20초쯤 뛰고 감는다. --zoom 1.3 글자 크기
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
const ZOOM = opt('--zoom', '');
const REAL = args.includes('--real'); if (REAL) args.splice(args.indexOf('--real'), 1);
const parts = args.length ? args : ['play', 'quit', 'settings', 'shop', 'sound', 'easier', 'harder', 'league', 'old'];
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
  for (let i = 0; i < 9; i++) {      // 시험판 11 의 소식 한 장(career_up)은 기다리는 화면 위에 뜬다: 단추 하나로 닫고 다시 기다린다
    await page.waitForFunction((n) => { const c = window.__hk.ctx.ui.cur; return c && (c.name === n || c.name === 'career_up'); }, want, { timeout: ms }).catch(async () => { throw new Error(`${want} 화면이 오지 않는다 (지금 ${await name()})`); });
    await page.waitForTimeout(rest); if (want === 'career_up' || (await name()) !== 'career_up') return;
    await page.keyboard.press('Enter'); await page.waitForTimeout(400);
  }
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
  for (let g = 0; s.club.tier < tier && g < Math.max(12, 4 * tier); g++) { s = await playSeason(s, 'good', R.hashRng('advice', tier, g)); s = T.acceptOffer(s, s.season.end.pick).state; }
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

/** 진 뒤에 권하는 '조금 쉽게' 한 칸 (POLISH_SPEC 6.1): 경기는 진짜로 흐르고 점수만 정한다 */
async function offer({ tier, score }) {
  const T = (await mod('src/data/career/text_career.js')).TEXT_CAREER, tap = async (k, rest = 300) => {
    const at = await page.evaluate((x) => { const it = window.__hk.ctx.ui.cur.items.find((i) => i.key === x), n = it && (it.node || it.el); if (!n) return null; const b = n.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; }, k);
    if (!at) throw new Error('누를 것이 없다: ' + k);
    await page.touchscreen.tap(...at); await page.waitForTimeout(rest);
  };
  const said = () => page.evaluate(() => [...document.querySelectorAll('.cr-tip-t')].filter((n) => n.checkVisibility({ visibilityProperty: true })).map((n) => n.textContent)), has2 = (k) => page.evaluate((x) => window.__hk.ctx.ui.cur.items.some((i) => i.key === x), k);
  const force = (sc) => page.evaluate(async (v) => { const hk = window.__hk; for (let i = 0; i < 40 && !['fulltime', 'end', 'over'].includes(hk.match.phase); i++) { hk.match.score[0] = v[0]; hk.match.score[1] = v[1]; await hk.ffwd(8); } hk.resume(); }, sc);
  await seat(tier); await key('Enter'); await until('career_hub', 600);
  for (let n = 1; n <= 2; n++) {
    if ((await name()) === 'career_hub') { await tap('go', 0); await until('career_prematch', 700); }
    // 동네에서 막 올라온 선수다: 새 리그의 첫 경기 앞에는 '새 무대' 의 말과 단추가 있고 (6.1), 둘째 경기 앞에는 없다
    if (n === 1) { const w = await said(); ok('easier: 새 리그의 첫 경기 앞에 한 번 권한다', (await has2('tip')) && w.includes(T['career.tip.stage']), JSON.stringify(w)); await shot('easier_stage'); }
    else ok('easier: 둘째 경기 앞에는 단추가 없다', !(await has2('tip')));
    await tap('go', 0); await matchReady(); await force(score); await until('career_post', 3200, 60000);
    if (n === 1) { ok('easier: 한 판 진 뒤에는 단추가 없다', !(await has2('tip'))); await tap('next', 0); await until('career_prematch', 500); }
  }
  ok('easier: 두 판을 진 기록 화면에 감독님의 말씀과 단추가 있다', (await has2('tip')) && (await said()).includes(T['career.note.easier']), JSON.stringify(await said()));
  await shot('easier_post');
  await tap('tip', 700); const a = (await state()).opts; await shot('easier_on');
  ok('easier: 한 번 누르면 바로 남는다', a.soft === true && a.difficulty === 0 && (await said()).includes(T['career.tip.done']), JSON.stringify(a));
  await tap('tip', 700); const b = (await state()).opts;
  ok("easier: '되돌리기' 로 돌아간다", b.soft === undefined && b.difficulty === 0, JSON.stringify(b));
  await tap('tip', 700); await tap('next', 0); await until('career_prematch', 900); await shot('easier_pre');
  const was = await page.evaluate(async () => { const M = await import('/src/career/match.js'), st = (await import('/src/ui/career.js')).careerState(window.__hk.ctx), c = M.kickoff(M.setOption(st, 'level', 0)).intent.config; return { ai: c.difficulty[1], opp: c.away.id, me: c.home.lineup.map((d) => d.stats), them: c.away.lineup.map((d) => d.stats) }; });
  await tap('go', 0); await matchReady();
  const now = await page.evaluate(() => { const c = window.__hk.match.cfg; return { ai: c.difficulty[1], opp: c.away.id, me: c.home.slots.map((x) => x.def.stats), them: c.away.slots.map((x) => x.def.stats) }; });
  const sum = (l) => l.slice(1).reduce((x, y) => x + ['speed', 'power', 'shot', 'pass', 'defense', 'tech'].reduce((m, k) => m + (y[k] || 0), 0), 0) / 24, v = [sum(was.them), sum(now.them)];
  ok('easier: 다음 경기의 상대가 조금 약해진다', was.opp === now.opp && v[1] < v[0] - 0.1, `${now.opp} 필드 넷의 평균 ${v[0].toFixed(2)} → ${v[1].toFixed(2)}`);
  ok('easier: AI 와 내 팀은 그대로', JSON.stringify([was.ai, was.me]) === JSON.stringify([now.ai, now.me]), JSON.stringify(now.ai));
  await force([3, 0]); await until('career_post', 2600, 60000); await shot('easier_won');
  ok('easier: 이기면 권하지 않고, 고른 칸은 그대로다', !(await has2('tip')) && (await state()).opts.soft === true);
}

/** 진 까닭 한 줄과 '30초 해 보기' (POLISH_SPEC 7.2 · 7.5): 누르면 우리 팀으로 그 과제가 열리고, 끝나면 같은 경기 기록으로 돌아온다. 저장은 그대로다 */
async function coach() {
  const tap = async (k) => {
    const at = await page.evaluate((x) => { const it = window.__hk.ctx.ui.cur.items.find((i) => i.key === x), n = it && (it.node || it.el); if (!n) return null; const b = n.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; }, k);
    if (!at) throw new Error('누를 것이 없다: ' + k);
    await page.touchscreen.tap(...at);
  };
  const line = () => page.evaluate(() => { const n = document.querySelector('.cr-foot-l'); return n ? n.textContent : ''; }), score = () => page.evaluate(() => { const n = document.querySelector('.cr-score'); return n ? n.textContent : ''; });
  await seat(1); await key('Enter'); await until('career_hub', 600);
  await tap('go'); await until('career_prematch', 700); await tap('go'); await matchReady();
  await page.evaluate(async () => { const hk = window.__hk; for (let i = 0; i < 40 && !['fulltime', 'end', 'over'].includes(hk.match.phase); i++) { hk.match.score[0] = 0; hk.match.score[1] = 1; await hk.ffwd(8); } hk.resume(); });
  await until('career_post', 5000, 60000); await shot('coach_post');
  if (!(await page.evaluate(() => window.__hk.ctx.ui.cur.items.some((i) => i.key === 'try')))) { console.log(`SKIP  coach: 단추가 없다 (ui/coach.js 가 까닭을 고르고 과제 guard 가 들어온 나무에서 돈다). 지금의 글: ${await line()}`); return; }
  const was = { text: await line(), score: await score(), save: JSON.stringify(await state()) };
  await tap('try'); await matchReady();
  const m = await page.evaluate(() => { const hk = window.__hk, c = hk.match.cfg; return { mode: c.mode, home: c.home.id, slot: c.options.mySlot, style: c.options.foeStyle ?? null, drill: hk.ctx.ui.drill && hk.ctx.ui.drill.lesson }; });
  ok('coach: 그 과제가 우리 팀으로 열린다. 상대의 색깔은 없다', m.mode === 'practice' && m.home === JSON.parse(was.save).club.id && m.slot >= 0 && m.style === null && !!m.drill, JSON.stringify(m));
  await page.waitForTimeout(900); await shot('coach_drill');
  await page.evaluate(async () => { const hk = window.__hk; for (let i = 0; i < 30 && hk.match && hk.ctx.ui.drill && hk.ctx.ui.drill.run.status === 'running'; i++) await hk.ffwd(6); hk.resume(); });
  await until('career_post', 1500, 60000); await shot('coach_back');
  ok('coach: 끝나면 같은 경기 기록으로 돌아온다', (await line()) === was.text && (await score()) === was.score, JSON.stringify([await line(), await score()]));
  ok('coach: 저장은 한 글자도 달라지지 않았다', JSON.stringify(await state()) === was.save);
  await tap('next'); await until('career_prematch', 500); ok('coach: 거기서 다음 경기로 간다', (await name()) === 'career_prematch');
}

// ── 새 리그의 첫날 저녁 ───────────────────────────────────────────────────────

/** 손가락으로 뛴다: 왼손은 스틱을 잡고 공이나 골대 쪽으로 밀고, 오른손은 공이 있으면 슛 · 패스, 없으면 태클을 누른다. until(형편) 이 참이 될 때까지 */
async function fingers(stop, ms) {
  const cdp = await page.context().newCDPSession(page), t0 = Date.now();
  const say = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
  const { width, height } = page.viewportSize(), home = { x: Math.round(width * 0.13), y: Math.round(height * 0.72), id: 1 };
  let left = false, tapped = 0, n = 0;
  while (Date.now() - t0 < ms) {
    const at = await page.evaluate(() => {
      const hk = window.__hk, m = hk.match; if (!m) return { gone: true };
      const b = m.ball, me = m.players.find((p) => p.team === 0 && p.ctrl >= 0) || m.players[3], own = m.players.find((p) => p.id === b.owner);
      const mine = !!own && own.team === 0, to = mine ? { x: 25, z: 0 } : b;
      const btn = (k) => { const e = document.querySelector('.tp-btn-' + k); if (!e || !e.checkVisibility()) return null; const r = e.getBoundingClientRect(); return r.width > 20 ? [r.left + r.width / 2, r.top + r.height / 2] : null; };
      return { phase: m.phase, mine, dx: to.x - me.x, dz: to.z - me.z, near: 25 - me.x < 14, shoot: btn('b'), pass: btn('a'), tackle: btn('a'), score: [...m.score] };
    }).catch(() => ({ gone: true }));
    if (stop(at)) break;
    if (at.gone || at.phase !== 'play') { if (left) { await say('touchEnd', []); left = false; } await page.waitForTimeout(250); continue; }
    const len = Math.hypot(at.dx, at.dz) || 1, pt = { x: Math.round(home.x + (at.dx / len) * 46), y: Math.round(home.y + (at.dz / len) * 46), id: 1 };
    if (!left) { await say('touchStart', [home]); left = true; }
    await say('touchMove', [pt]);
    const hit = at.mine ? (at.near && n % 3 === 0 ? at.shoot : n % 7 === 6 ? at.pass : null) : n % 4 === 0 ? at.tackle : null;
    if (hit) { const q = { x: hit[0], y: hit[1], id: 2 }; await say('touchStart', [pt, q]); await page.waitForTimeout(hit === at.shoot ? 420 : 90); await say('touchEnd', [pt]); tapped += 1; }
    n += 1; await page.waitForTimeout(110);
  }
  if (left) await say('touchEnd', []).catch(() => {});
  await cdp.detach().catch(() => {});
  return { steps: n, tapped };
}

async function league() {
  const doc = JSON.parse(fs.readFileSync(path.join(HERE, 'tools/career/saves/t7.json'), 'utf8')).FW_mid, { seal } = await mod('src/core/store_code.js');
  const tail = ZOOM ? '&textzoom=' + ZOOM : '', at = (n) => shot(`league_${page.viewportSize().width}x${page.viewportSize().height}_${n}`);
  const tap = async (sel, text = null, rest = 300) => {
    const p = await page.evaluate(([s, tx]) => { const n = [...window.__hk.ctx.ui.cur.el.querySelectorAll(s)].filter((x) => x.checkVisibility({ visibilityProperty: true }) && (!tx || x.textContent.includes(tx)))[0]; if (!n) return null; const r = n.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, [sel, text]);
    if (!p) throw new Error(`누를 것이 없다 ${sel} ${text || ''} (화면 ${await name()})`);
    await page.touchscreen.tap(...p); await page.waitForTimeout(rest);
  };
  await boot('screen=menu&seed=7' + tail); await until('menu');
  await page.evaluate((x) => { localStorage.setItem('herokick.doc.career.1', x); localStorage.removeItem('herokick.doc.profile'); }, JSON.stringify(seal('career.1', doc, 1, 1, 1766700000)));      // 옛 판이 쓴 그대로 (판 번호 1)
  await boot('screen=career&seed=7' + tail); await until('career_slots', 700); await at('00_slots');
  await tap('.cr-slot'); await until('career_hub', 900); await at('01_hub');
  ok('league: 옛 저장을 열면 허브에 초대장이 보인다', /초대장이 왔습니다/.test(await page.evaluate(() => window.__hk.ctx.ui.cur.el.innerText)));
  await tap('.cr-call'); await until('career_call', 700); await at('02_call');
  await tap('.cr-answer', '지금 시즌을'); await tap('.cr-btn-main'); await until('career_season_end', 2800); await at('03_end');
  const s1 = await state(), i = s1.season.end.offers.findIndex((o) => o.tier === 2);
  ok('league: 떡케이크 리그의 제안이 있다', i >= 0);
  if (i !== s1.season.end.pick) { await page.evaluate((k) => { window.__hk.ctx.ui.cur.el.querySelectorAll('.cr-offer')[k].dataset.want = '1'; }, i); await tap('.cr-offer[data-want]'); }
  await tap('.cr-btn-main'); await until('career_sign', 1500); await at('04_sign');
  const b = await page.evaluate(() => { const r = window.__hk.ctx.ui.cur.el.querySelector('.cr-sign-ok').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, id: 1 }; });
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [b] }); await page.waitForTimeout(1100); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await cdp.detach();
  await until('career_news', 900); await at('05_news');
  await tap('.cr-btn-main'); await until('career_prematch', 900); await at('06_prematch');
  const s2 = await state();
  ok('league: 새 구단의 첫 경기 앞이다', s2.club.tier === 2 && s2.season.round === 0);
  await tap('.cr-kick', null, 200); await matchReady(); await at('07_kickoff');
  const v = await page.evaluate(() => { const hk = window.__hk, a = hk.ctx.stage.active; return { key: a.key, night: a.night, crowd: a.stats.crowd, names: hk.match.cfg ? [hk.match.cfg.home.name, hk.match.cfg.away.name] : [] }; });
  ok('league: 시민 운동장에서 뛰고 관중이 300명을 넘는다', /v2\./.test(v.key) && v.crowd >= 300, JSON.stringify(v));
  let shots = 0; const t0 = Date.now();
  const done = (x) => x.gone || ['fulltime', 'end', 'over'].includes(x.phase);
  if (REAL) {
    for (let k = 0; k < 30; k++) { let over = false; const r = await fingers((x) => (over = done(x)), 20000); shots += r.tapped; if (k < 14) await at('08_play' + String(k).padStart(2, '0')); if (over) break; }
  } else {
    shots = (await fingers(done, 20000)).tapped; await at('08_play');
    await page.evaluate(async () => { const hk = window.__hk; for (let k = 0; k < 60 && !['fulltime', 'end', 'over'].includes(hk.match.phase); k++) await hk.ffwd(8); hk.resume(); });
  }
  await until('career_post', 3500, 60000); await at('09_post');
  const s3 = await state();
  ok(`league: 종료 휘슬까지 뛰고 기록이 남는다${REAL ? ' (감지 않고 손가락으로)' : ''}`, s3.season.results.length === 1 && s3.season.round === 1, `${s3.season.results.join(' ')} · 누른 횟수 ${shots} · ${Math.round((Date.now() - t0) / 1000)}초`);
  await tap('.cr-sub', '운동장으로').catch(async () => { await focus('hub'); await key('Enter'); }); await until('career_hub', 900); await at('10_hub');
  for (const n of [1, 2]) {
    await boot('screen=career&seed=7' + tail); await until('career_slots', 700); if (n === 1) await at('11_slots');
    await tap('.cr-slot'); await until('career_hub', 900);
    const s = await state();
    ok(`league: ${n}번째로 다시 켜도 그대로다`, s.club.tier === 2 && s.season.round === 1 && s.season.results.join() === s3.season.results.join() && s.wallet.coin === s3.wallet.coin && !s.call);
  }
  await at('12_again');
}

/** 옛 저장 다섯: 열기 → 경기 앞 → 진짜 경기 → 기록 → 다시 켜기. 킥오프해 둔 저장(…_kickoff)은 그 경기를 다시 한다 */
async function old() {
  const { seal } = await mod('src/core/store_code.js'), tail = '&textzoom=' + (ZOOM || 1.3);
  const tap = async (k, rest = 300) => {
    const at = await page.evaluate((x) => { const it = window.__hk.ctx.ui.cur.items.find((i) => i.key === x); if (!it) return null; const b = it.el.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; }, k);
    if (!at) throw new Error(`누를 것이 없다: ${k} (${await name()})`);
    await page.touchscreen.tap(...at); await page.waitForTimeout(rest);
  };
  const enter = async () => { await boot('screen=career&seed=7' + tail); await until('career_slots', 700); const p = await page.evaluate(() => { const b = window.__hk.ctx.ui.cur.el.querySelector('.cr-slot').getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; }); await page.touchscreen.tap(...p); };
  for (const [file, key] of [['t6', 'FW_kickoff'], ['t7', 'FW_mid'], ['t72', 'MF_round3'], ['t8', 'FW_tier3'], ['t9', 'T2_r2'], ['t9', 'GK_T2']]) {
    const doc = JSON.parse(fs.readFileSync(path.join(HERE, 'tools/career/saves', file + '.json'), 'utf8'))[key], tag = `old: ${file} ${key}`;
    if (!doc) { ok(tag + ' 표본이 있다', false); continue; }
    await boot('screen=menu&seed=7' + tail); await until('menu');
    await page.evaluate((x) => { localStorage.clear(); localStorage.setItem('herokick.doc.career.1', x); }, JSON.stringify(seal('career.1', doc, 1, 1, 1766700000)));
    await enter(); await until('career_hub', 900);
    const s0 = await state(), cup = await page.evaluate(async () => { const C = await import('/src/career/cup.js'), d = C.dayOf((await import('/src/ui/career.js')).careerState(window.__hk.ctx)); return d && d.kind === 'cup' ? d.stage : -1; });
    ok(`${tag}: 그 선수로 열린다`, s0.me.name === doc.me.name && s0.v === 3 && JSON.stringify(s0.wallet) === JSON.stringify(doc.wallet) && JSON.stringify(s0.season.results) === JSON.stringify(doc.season.results), `${s0.me.name} · ${s0.season.n}시즌 ${s0.season.round}라운드${cup < 0 ? '' : ' · 컵의 날'}`);
    await shot(`old_${file}_${key}_1hub`);
    await tap('go', 0); await until('career_prematch', 700); await tap('go', 0); await matchReady();
    const last = await page.evaluate(async () => { const hk = window.__hk; for (let i = 0; i < 90 && !['fulltime', 'end', 'over'].includes(hk.match.phase); i++) await hk.ffwd(8); const v = [hk.match.phase, hk.match.period, [...hk.match.score]]; hk.resume(); return v; });
    await until('career_post', 3500, 60000); await shot(`old_${file}_${key}_2post`);
    const s1 = await state(), moved = cup < 0 ? s1.season.round === s0.season.round + 1 : s1.season.cup.my.length === s0.season.cup.my.length + 1 && s1.season.round === s0.season.round;
    ok(`${tag}: 진짜 경기의 결과가 적혔다`, moved, `${JSON.stringify(last)} → ${cup < 0 ? s1.season.results.at(-1) : s1.season.cup.my.at(-1)}`);
    await enter(); await until('career_hub', 700);
    const s2 = await state(), bare = (d) => JSON.stringify({ ...d, rev: 0, updatedAt: 0, sum: '', gear: { ...d.gear, seen: ((d.gear && d.gear.seen) || []).filter((k) => k !== 'up.120') } });      // 소식이 석 장인 옛 저장은 12.0 의 장을 다음 운동장에서 본다: 본 표시는 견주지 않는다
    ok(`${tag}: 껐다 켜도 글자까지 같다`, bare(s1) === bare(s2));
  }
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
    await key('Enter'); await until('career_hub', 600); await tap('shop', 0); await until('career_gear', 900); await focus('tab2'); await until('career_style', 2500);      // 이름표는 초점이 닿으면 열린다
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
  easier: () => offer({ tier: 1, score: [0, 2] }),
  coach,
  harder: () => advice(1, { tier: 0, score: [3, 0], touch: false }),
  league,
  old,
};

for (const p of parts) {
  const n = bad.length;
  await fresh(['easier', 'coach', 'shop', 'league', 'old'].includes(p) ? { size: '1000x609', touch: true } : {});
  try { await RUN[p](); } catch (e) { ok(`${p}: 끝까지 돌았다`, false, String((e && e.message) || e).slice(0, 300)); await shot('fail_' + p).catch(() => {}); }
  ok(`${p}: 콘솔 오류 · 예외 · 못 찾은 파일 0`, bad.length === n, [...new Set(bad.slice(n))].slice(0, 6).join(' | '));
}
await browser.close();
await srv.close();
console.log(`${fail ? 'FAIL' : 'PASS'}  통과 ${pass} · 실패 ${fail}`);
process.exit(fail ? 1 : 0);
