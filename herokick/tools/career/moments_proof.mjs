#!/usr/bin/env node
// tools/career/moments_proof.mjs — 큰 순간의 증명: 게임을 진짜 쪽(index.html)에서 열어 저장 → 화면 → 경기를 밟는다. 담당 tools (신문, 서명, 글 · 경기 화면).
//   node tools/career/moments_proof.mjs [end sign paper tip days golden cup] [--size 1000x609|1000x755|844x390] [--zoom 1.3] [--pics 폴더] [--root 나무]
//   end     시즌 끝: 제안 다섯 장의 이름과 값이 서로 겹치지도, 카드 밖으로 나가지도 않는다. 상을 받은 시즌에 같은 상을 두 이름으로 부르지 않는다
//   sign    서명: 세 구단을 이기는 약속은 그 구단의 이름을 말하고, 도전 약속의 별이 무엇인지 말한다
//   paper   컵에서 우승한 날의 1면: 숫자 칸이 리그와 골이야컵을 나누어 적는다. 그 시즌을 떠올리는 새 구단의 기사는 '골 1개' 를 말하지 않는다. 지킨 도전 약속의 별은 기록실에 있다
//   tip     너무 쉽다고 하신 날의 경기 앞: 한 번 누르면 다음 경기가 한 칸 어려워지고, 다시 누르면 되돌아온다
//   days    골이야컵의 세 날 모두 여는 띠(대진 · 단계와 구장 · 관중)로 시작하고, 리그의 날은 그렇지 않다. 관중은 리그 < 8강 · 4강 < 결승
//   golden  컵의 날이 비기면 '골든골!' 과 '먼저 넣으면 승리', 그 골도 '골든골!'. '경기 종료' 는 진짜 끝에만
//   cup     메인 메뉴의 컵에서도 golden 과 같다
// 비긴 후반은 점수를 끝나기 바로 앞에 1 대 1 로 적어서 만든다. 그다음은 손대지 않는다.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf(k); return i < 0 ? d : args.splice(i, 2)[1]; };
const ROOT = path.resolve(opt('--root', path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..'))), SIZE = opt('--size', '1000x609'), ZOOM = Number(opt('--zoom', '1')), PICS = opt('--pics', '');
const load = (f) => import(pathToFileURL(path.join(ROOT, f)).href), ALL = ['end', 'sign', 'paper', 'tip', 'days', 'golden', 'cup'], parts = args.length ? args : ALL;
if (parts.some((x) => !ALL.includes(x))) { console.error('모르는 묶음: ' + parts.join(' ')); process.exit(2); }
let good = 0, bad = 0;
const ok = (name, yes, more = '') => { if (yes) good += 1; else bad += 1; console.log(`${yes ? 'PASS' : 'FAIL'}  ${name}${more === '' ? '' : '  ' + (typeof more === 'string' ? more : JSON.stringify(more)).slice(0, 400)}`); };

// ── 저장 ─────────────────────────────────────────────────────────────────────────
/** 진짜 규칙으로 시즌을 뛰어 만든 저장들: league · day0 … day2 (컵의 날 앞) · end5 (제안 다섯) · mvp (발놀림도르) · v12 (세 구단의 약속이 나오는 제안) */
async function docs() {
  const G = Object.assign({}, ...(await Promise.all(['state', 'match', 'transfer', 'season', 'cup', 'rng'].map((f) => load(`src/career/${f}.js`)).concat(load('tools/career/bot.mjs')))).reverse()), out = {};
  await (await load('src/data/index.js')).loadData();
  const one = (s, skill, r, win) => { const pre = G.preview(s), k = G.kickoff(s); let x = null; for (let i = 0; i < 4000; i++) { x = G.playBot(k.intent, pre, skill, r); if (!win || x.winner === 0) break; } return G.applySummary(k.state, x, k.intent.context.career).state; };
  const T9 = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools/career/saves/t9.json'), 'utf8')), put = (k, v) => { out[k] = out[k] || v; };
  let s = G.migrate(T9.T2_r2).doc; const r = G.hashRng('moments');
  for (let i = 0; i < 14 && !G.seasonOver(s); i++) { const d = G.dayOf(s); put(d.kind === 'cup' ? 'day' + d.stage : 'league', s); s = one(s, 'normal', r, d.kind === 'cup'); if (d.kind === 'cup' && d.stage === 2) put('won', s); }
  put('moved', G.acceptOffer(s, 0).state);
  for (let i = 0; i < 400 && !(out.end5 && out.mvp && out.v12); i++) {
    let x = G.migrate(i % 2 ? T9.T2_r3 : T9.T2_r2).doc; const q = G.hashRng('moments', i); x.seed = (x.seed + i) >>> 0;
    while (!G.seasonOver(x)) x = one(x, 'good', q, false);
    const e = x.season.end; if (e.offers.length === 5) put('end5', x); if (e.mvp) { put('mvp', x); put('mvpNext', G.acceptOffer(x, e.pick).state); }
    e.offers.forEach((o, k) => { if (G.wishesOf(x, o).includes('V12')) put('v12', { ...x, at: k }); });
  }
  return out;
}

// ── 브라우저 ─────────────────────────────────────────────────────────────────────
const [width, height] = SIZE.split('x').map(Number), wait = (ms) => new Promise((r) => setTimeout(r, ms));
let srv, browser, page, seal, D, shots = 0;
async function open() {
  srv = await (await load('tools/serve.mjs')).startServer({ port: 0, root: ROOT, quiet: true });
  browser = await createRequire(import.meta.url)('playwright').chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
  page = await (await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1, hasTouch: true, isMobile: true })).newPage();
  page.setDefaultTimeout(180000);
  page.on('pageerror', (e) => ok('예외가 없다', false, String(e.stack || e))); page.on('response', (r) => { if (r.status() >= 400) ok('못 찾은 파일이 없다', false, r.url()); });
  seal = (await load('src/core/store_code.js')).seal;
}
const boot = async () => { await page.goto(`${srv.url.replace(/\/$/, '')}/?quality=low&screen=menu${ZOOM > 1 ? '&textzoom=' + ZOOM : ''}`, { waitUntil: 'load' }); await until('menu'); };
/** 화면이 선 때까지. 이름을 주면 그 화면 */
const until = async (name = '', rest = 700) => {
  for (;;) {      // 시험판 11 의 소식 한 장(career_up)은 기다리는 화면 위에 뜬다: 단추 하나로 닫고 다시 기다린다
    await page.waitForFunction((w) => { const c = window.__hk && window.__hk.ctx && window.__hk.ctx.ui && window.__hk.ctx.ui.cur; return c && c.items.length && (!w || c.name === w || c.name === 'career_up'); }, name); await wait(rest);
    const now = await page.evaluate(() => window.__hk.ctx.ui.cur.name); if (now !== 'career_up' || name === 'career_up') return now;
    await tap('ok', 900);
  }
};
const keys = () => page.evaluate(() => window.__hk.ctx.ui.cur.items.map((x) => x.key));
const tap = async (key, rest = 700) => { const p = await page.evaluate((k) => { const it = window.__hk.ctx.ui.cur.items.find((x) => x.key === k), e = it && (it.node || it.el); if (!e) return null; const b = e.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; }, key); if (!p) throw new Error('단추가 없다: ' + key); await page.touchscreen.tap(...p); await wait(rest); };
/** 안드로이드의 글자 크기 1.3 처럼 모든 글자를 k 배로 */
const grow = (k) => page.evaluate((z) => { for (const n of document.querySelectorAll('hk-z')) n.replaceWith(...n.childNodes); if (!(z > 1)) return; const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT), list = []; while (w.nextNode()) { const n = w.currentNode, p = n.parentElement; if (p && n.textContent.trim() && !p.closest('svg, script, style, textarea, select, option')) list.push(n); } for (const n of list) { const e = document.createElement('hk-z'); e.style.fontSize = z * 100 + '%'; n.replaceWith(e); e.appendChild(n); } }, k);
const pic = async (name) => { name = name.replace(/도전 모드의 컵/, 'career').replace(/메인 메뉴의 컵/, 'menu'); if (!PICS) return; fs.mkdirSync(PICS, { recursive: true }); await page.screenshot({ path: path.join(PICS, `${SIZE}_${String(++shots).padStart(2, '0')}_${name}.jpg`), type: 'jpeg', quality: 78 }); };
/** 저장을 넣고 그 선수의 구단 화면까지 */
async function seat(doc) {
  await boot(); await page.evaluate((x) => { localStorage.clear(); localStorage.setItem('herokick.doc.career.1', x); }, JSON.stringify(seal('career.1', doc, 1, 1, 1766700000))); await boot();
  await tap('career'); await until('career_slots');
  const p = await page.evaluate(() => { const b = document.querySelector('.cr-slot').getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; }); await page.touchscreen.tap(...p); await wait(900);
  return until('', 900);
}
async function toEnd(doc) { await seat(doc); if ((await keys()).includes('go')) await tap('go', 1200); for (let i = 0; i < 8 && (await until('', 1200)) !== 'career_season_end'; i++) { const k = await keys(); await tap(k.includes('next') ? 'next' : k.includes('ok') ? 'ok' : k[0], 1200); } await wait(3000); }

// ── 경기 ─────────────────────────────────────────────────────────────────────────
const ready = () => page.waitForFunction(() => { try { return !!window.__hk.match && !!window.__hk.summary() && !!window.__hk.ctx.loop.running; } catch { return false; } });
/** n 틱을 걷고, 그동안 화면 한가운데에 선 큰 글자를 차례로 (글자 · 작은 줄 · 그때의 때) */
const walk = (n, stop = '') => page.evaluate(async ([max, src]) => {
  const hk = window.__hk, f = src ? new Function('m', 'return ' + src) : null, out = [], box = document.querySelector('.hud-banner');
  for (let i = 0; i < max; i += 6) {
    await hk.step(6); const m = hk.match; if (!m) break;
    if (box.classList.contains('hud-on')) { const w = box.querySelector('.hud-banner-text').textContent, e = [...box.children].find((x) => x !== box.querySelector('.hud-banner-text') && !x.classList.contains('hud-hidden') && x.textContent), last = out[out.length - 1]; if (!last || last.w !== w || last.phase !== m.phase) out.push({ w, sub: e ? e.textContent : '', phase: m.phase, period: m.period }); }
    if (f && f(m)) break;
  }
  const m = hk.match; return { out, phase: m && m.phase, period: m && m.period, score: m && [...m.score] };
}, [n, stop]);
/** 후반의 끝까지 빨리 가서 1 대 1 로 만들고, 골든골이 끝날 때까지 큰 글자를 모은다 */
async function golden(what) {
  await page.evaluate(async () => { const hk = window.__hk; for (let i = 0; i < 90; i++) { await hk.stepUntil((m) => m.period === 2 && m.phase === 'play' && m.clock.limit - m.clock.ticks < 60, 300); const m = hk.match; if (m.period === 2 && m.phase === 'play' && m.clock.limit - m.clock.ticks < 60) break; } hk.match.score[0] = hk.match.score[1] = 1; });
  const a = await walk(900, 'm.period === 3'), b = await walk(30); await pic(what + '_start'); const c = await walk(400, 'm.phase === "play"'), start = [...a.out, ...b.out, ...c.out];
  ok(`${what}: 골든골이 시작될 때 '골든골!' 과 '먼저 넣으면 승리' 가 선다`, a.period === 3 && start.some((x) => x.w === '골든골!' && x.sub === '먼저 넣으면 승리'), start);
  ok(`${what}: 그때 '경기 종료' 라고 하지 않는다`, !start.some((x) => x.w === '경기 종료'), start);
  await page.evaluate(async () => { const hk = window.__hk; for (let i = 0; i < 60; i++) { if (hk.match.phase !== 'play' && hk.match.phase !== 'kickoff') break; await hk.stepUntil((m) => m.phase !== 'play' && m.phase !== 'kickoff', 300); } });
  const d = await walk(60); await pic(what + '_goal'); const e = await walk(1500, 'm.phase === "fulltime"'), f = await walk(30); await pic(what + '_over'); const last = [...d.out, ...e.out, ...f.out], judged = await page.evaluate(() => !!(window.__hk.match && window.__hk.match.golden.judged));
  ok(`${what}: 승부를 가른 골의 큰 글자는 '골든골!' (우리의 자책골이면 그 말), 끝에는 '경기 종료'`, (judged || ['골든골!', '자책골'].some((w) => last.some((x) => x.w === w))) && !last.some((x) => x.w === '골!!') && last[last.length - 1].w === '경기 종료', [judged, last]);
}

const RUN = {
  async end() {
    await toEnd(D.end5); await grow(ZOOM);
    const rows = await page.evaluate(() => [...document.querySelectorAll('.cr-offer')].map((c) => { const box = c.getBoundingClientRect(), edge = parseFloat(getComputedStyle(c).paddingRight) - 1; return { n: c.querySelectorAll('.cr-pf').length, out: [...c.querySelectorAll('.cr-pf')].filter((r) => { const a = document.createRange(), b = document.createRange(); a.selectNodeContents(r.firstChild); b.selectNodeContents(r.lastChild); const x = a.getBoundingClientRect(), y = b.getBoundingClientRect(); return y.right > box.right - edge + 0.5 || y.bottom > box.bottom || (x.right > y.left - 2 && x.bottom > y.top + 3); }).map((r) => r.textContent) }; }));
    await pic('end5'); ok('제안 다섯 장: 이름과 값이 겹치지 않고 카드 안에 있다', rows.length === 5 && rows.every((r) => r.n >= 3 && !r.out.length), rows);
    await toEnd(D.mvp); const text = await page.evaluate(() => window.__hk.ctx.ui.cur.el.innerText); await pic('mvp'); ok('상을 받은 시즌: 발놀림도르만 말하고 시즌 최우수 선수라고 또 적지 않는다', text.includes('발놀림도르') && !text.includes('시즌 최우수'), text.replace(/\s+/g, ' '));
    await seat(D.mvpNext); await tap('tab1', 900); await until('career_player', 300); await tap('book', 900); await until('career_book', 900); await grow(ZOOM); await pic('mvp_book');
    const b = await page.evaluate(() => ({ line: document.querySelector('.cr-book-t').innerText.replace(/\s+/g, ' '), prize: [...document.querySelectorAll('.cr-book-r .cr-book-best')][1].innerText.replace(/\s+/g, ' '), named: (document.querySelector('.cr-book-awards') || { innerText: '' }).innerText })), n = D.mvpNext.book.seasons.filter((x) => x.mvp).length - D.mvpNext.book.awards.best_player.length;
    ok('기록실도 그 상을 한 이름으로만 적는다: 시즌의 줄과 상의 칸', b.line.includes('발놀림도르') && !b.line.includes('시즌 최우수') && b.named.includes('발놀림도르') && (n > 0 ? new RegExp(`${n} ?시즌 최우수|시즌 최우수 선수 ?${n}`).test(b.prize) : !b.prize.includes('시즌 최우수')), b);
  },
  async sign() {
    await toEnd(D.v12); await tap('o' + D.v12.at, 500); await tap('go', 1500); await until('career_sign', 2000); await grow(ZOOM); await pic('sign');
    const text = await page.evaluate(() => [...document.querySelectorAll('.cr-wish')].map((x) => x.innerText.replace(/\s+/g, ' ')).join(' / '));
    ok('세 구단을 이기는 약속은 이름을 말한다', /\S, .+ 모두 이기기/.test(text) && !text.includes('지난 시즌'), text); ok('도전 약속의 별이 무엇인지 말한다', text.includes('기록실의 금색 별'), text);
  },
  async paper() {
    const read = async (doc, name) => {
      await seat(doc); await tap((await keys()).includes('news') ? 'news' : 'paper', 900);      // 운동장의 '지난 기사', 훈련장 줄이 그 자리에 선 날에는 같은 기사를 여는 신문
      await until('career_news', 4500); await grow(ZOOM); await pic(name); return page.evaluate(() => { const e = window.__hk.ctx.ui.cur.el, W = innerWidth; return { text: e.innerText.replace(/\s+/g, ' '), box: [...e.querySelectorAll('.cr-n3-box .cr-pf')].map((x) => x.innerText.replace(/\s+/g, ' ')), out: [...e.querySelectorAll('.cr-n3-box .cr-pf > *')].filter((x) => { const r = document.createRange(); r.selectNodeContents(x); const b = r.getBoundingClientRect(), p = x.closest('.cr-n3-box').getBoundingClientRect(); return b.right > p.right + 1 || b.right > W; }).map((x) => x.textContent) }; });
    };
    const a = await read(D.won, 'paper_cup'); ok('컵 우승의 1면: 리그와 컵의 경기와 골을 나누어 적는다', a.box.some((x) => /리그 \d+경기/.test(x)) && a.box.some((x) => /골이야컵 3경기/.test(x)) && !a.out.length, a);
    const b = await read(D.moved, 'paper_new'); ok("새 구단의 기사: 우승을 먼저 떠올리고 '1개' 짜리 장면은 말하지 않는다", !/(골|선방|수비) 1[개번]/.test(b.text), b.text);
    // 지킨 도전 약속의 별은 기록실의 그 시즌 줄에 있다
    const kept = structuredClone(D.moved); kept.book.seasons[kept.book.seasons.length - 1].wish = 1;
    await seat(kept); await tap('tab1', 900); await until('career_player', 300); await tap('book', 900);
    await until('career_book', 900); await grow(ZOOM); await pic('book');
    const w = await page.evaluate(() => [...document.querySelectorAll('.cr-book-t')].map((m) => { const x = m.querySelector('.cr-star'), b = x && x.getBoundingClientRect(), p = m.parentElement.getBoundingClientRect(); return { text: m.innerText.replace(/\s+/g, ' '), star: !!b && b.width > 8 && b.right <= p.right && b.bottom <= p.bottom + 1 }; }));
    const under = await page.evaluate(() => { const b = document.querySelector('.cr-btn-main').getBoundingClientRect(); return [...document.querySelectorAll('.cr-book-r *')].filter((x) => !x.children.length && x.textContent.trim()).filter((x) => { const r = x.getBoundingClientRect(); return r.right > b.left + b.height * 0.3 && r.bottom > b.top; }).map((x) => x.textContent); });
    ok('기록실의 오른쪽 칸이 결정 단추 밑으로 들어가지 않는다', !under.length, under);
    ok('지킨 도전 약속의 별이 그 시즌의 줄에 보인다', w.filter((x) => x.star).length === 1 && w[0].star && w[0].text.includes('지킨 도전 약속'), w);
  },
  async tip() {
    await seat({ ...D.league, season: { ...D.league.season, tip: 'harder', advisedUp: true } }); await tap('go', 900); await until('career_prematch', 1500);
    const see = () => page.evaluate(async () => { const c = window.__hk.ctx.ui.cur, st = (await import('/src/ui/career.js')).careerState(window.__hk.ctx), b = c.el.querySelector('.cr-soft'); return { d: st.opts.difficulty, soft: st.opts.soft || false, say: [...c.el.querySelectorAll('.cr-tip-t')].map((x) => x.textContent).join(), b: b ? b.textContent : '' }; });
    const a = await see(); await grow(ZOOM); await pic('tip'); await grow(1); await tap('tip', 700); const b = await see(); await pic('tip_on'); await tap('tip', 700); const c = await see();
    ok("'한 칸 어렵게' 가 경기 앞에 서고 한 번에 바뀐다", a.b === '다음 경기는 한 칸 어렵게' && a.d === 0 && b.d === 1 && b.say.includes('강해집니다'), [a, b]); ok('다시 누르면 되돌아온다', c.d === a.d && c.b === a.b, c);
  },
  async days() {
    const crowd = [];
    for (const k of ['league', 'day0', 'day1', 'day2']) {
      await seat(D[k]); await tap('go', 900); await until('career_prematch'); await tap('go', 200); await ready();
      const x = await page.evaluate(async () => { const hk = window.__hk; await hk.step(80); const b = document.querySelector('.hud-board'); return { phase: hk.match.phase, on: !!b && !b.classList.contains('hud-hidden') && b.getBoundingClientRect().height > 0, text: b ? b.innerText.replace(/\s+/g, ' ') : '' }; });
      await pic(k); const n = Number((x.text.match(/관중 ([\d,]+)명/) || [0, '0'])[1].replace(/,/g, ''));
      if (k === 'league') { ok('리그의 날은 바로 킥오프다', !x.on && x.phase !== 'intro', x); continue; }
      crowd.push(n); ok(`${['8강', '4강', '결승'][Number(k[3])]}: 여는 띠에 대진과 단계와 관중이 선다`, x.phase === 'intro' && x.on && x.text.includes('VS') && x.text.includes(`골이야컵 ${['8강', '4강', '결승'][Number(k[3])]}`) && n > 0, x);
    }
    ok('결승의 관중이 가장 많다', crowd[2] > crowd[0] && crowd[2] > crowd[1], crowd);
  },
  async golden() { await seat(D.day1); await tap('go', 900); await until('career_prematch'); await tap('go', 200); await ready(); await golden('도전 모드의 컵'); },
  async cup() {
    await boot(); await tap('cup', 900); const seen = [];
    // 팀 고르기 → 대회의 조건 → 대진표 → 킥오프: 초점이 놓인 큰 단추를 그대로 누른다
    for (let i = 0; i < 12 && !(await page.evaluate(() => !!window.__hk.match)); i++) { const c = await page.evaluate(() => { const c = window.__hk.ctx.ui.cur; return c && c.name !== 'loading' ? c.name + ' ' + c.items.map((x) => x.key).join(',') : ''; }); if (c) { seen.push(c.slice(0, 120)); await page.keyboard.press('Enter'); } await wait(2500); }
    if (!(await page.evaluate(() => !!window.__hk.match))) throw new Error('경기까지 가지 못했다: ' + seen.join(' > '));
    await ready(); await golden('메인 메뉴의 컵');
  },
};
D = await docs(); await open();
try { for (const p of parts) { console.log(`\n[${p} ${SIZE}${ZOOM > 1 ? ' 글자 ' + ZOOM : ''}]`); await RUN[p](); } } catch (e) { ok('끝까지 밟는다', false, String(e.stack || e)); await pic('stop').catch(() => {}); }
await browser.close(); console.log(`\nmoments_proof  ${bad ? 'FAIL' : 'PASS'}  ${good} passed, ${bad} failed`); process.exit(bad ? 1 : 0);
