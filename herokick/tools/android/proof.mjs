// tools/android/proof.mjs — 만든 앱(APK)의 속을 책상에서 끝까지 돌려 본다 (docs/ANDROID.md). 담당 tools.
//   NODE_PATH=$(npm root -g) node tools/android/proof.mjs <apk> [묶음...] [--size 844x390|1000x755|all] [--zoom 1.3] [--shots <폴더>]
// APK 에서 게임 파일을 꺼내 앱과 같은 주소 · 같은 머리말로 주고(GameFiles.java 의 흉내), HKNative 를 같은 모양으로 놓는다. 저장의 사본은 진짜 SaveShelf.java 를 돌린다. 그 밖의 주소로 나가면 실패다.
//   shelf   SaveShelf.java: 어느 걸음에서 죽어도 (브라우저 없음)
//   walk    처음 켜기 → 오프닝 → 타이틀 → 메뉴 → 화면마다 뒤로 단추 → 게임 정보 · 저장하는 곳의 말
//   match   빠른 대전: 고르기에서 뒤로, 등장 · 경기 · 필살기 · 골에서 뒤로 = 일시정지, 가려지면 멈춤, 끊김 기록
//   save    도전 모드: 저장 파일 받기, 코드 복사, 불러오기, 새 기기에 넣기
//   carry   --carry 로 만든 APK 만: 담아 온 선수가 처음 한 번만 들어온다 (빈 칸에만, 지운 뒤에도 새 판에도 다시 오지 않는다)
//   kill    저장한 바로 뒤에 죽기: 웹 화면의 저장이 사라지거나 옛것이어도 되살아난다 · 못 적으면 알린다
// 진짜 기기의 몫(설치 · 화면 채우기 · 파일 창 · 앱 죽이기)은 여기서 볼 수 없다.

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import readline from 'node:readline';
import { createRequire } from 'node:module';
import { spawn, spawnSync } from 'node:child_process';

const HERE = import.meta.dirname, ROOT = path.join(HERE, '../..'), ORIGIN = 'https://appassets.androidplatform.net';
const args = process.argv.slice(2);
const opt = (name, def) => { const i = args.indexOf(name); return i < 0 ? def : args.splice(i, 2)[1]; };
const size = opt('--size', 'all'), zoom = opt('--zoom', ''), SHOTS = opt('--shots', ''), apk = args.shift();
if (!apk) { console.error('쓰는 법: node tools/android/proof.mjs <apk> [묶음...]'); process.exit(2); }
const SIZES = { '844x390': [844, 390, 3], '1000x609': [1000, 609, 2], '1000x755': [1000, 755, 2] };
const sizes = size === 'all' ? ['844x390', '1000x755'] : size.split(',');
const ALL = ['shelf', 'walk', 'match', 'save', 'kill'], want = args.length ? args : ALL;      // carry 는 적어야 돈다
const T7 = path.join(ROOT, 'tools/career/saves/file_t7.txt');
const VER = /PERF_APP = '([^']+)'/.exec(fs.readFileSync(path.join(ROOT, 'src/core/perfnote.js'), 'utf8'))[1];      // 이 나무의 판 번호: APK 의 끊김 기록과 같아야 한다

let pass = 0, fail = 0;
const ok = (name, good, info = '') => { if (good) pass++; else fail++; console.log(`${good ? 'PASS' : 'FAIL'}  ${name}${info === '' ? '' : '  ' + info}`); return good; };
const sleep = (ms) => new Promise((r) => { setTimeout(r, ms); });
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'pungun-proof-')), at = (...p) => path.join(tmp, ...p);
process.on('exit', () => fs.rmSync(tmp, { recursive: true, force: true }));
const sh = (cmd, a, o = {}) => { const r = spawnSync(cmd, a, { encoding: 'utf8', maxBuffer: 1 << 28, ...o }); if (r.error || r.status > 1) throw r.error || new Error(cmd + ': ' + r.stderr); return r.stdout; };

// ── 앱의 흉내 ─────────────────────────────────────────────────────────────────

fs.mkdirSync(at('x')); fs.mkdirSync(at('cls'));
sh('jar', ['xf', path.resolve(apk), 'assets'], { cwd: at('x') });
const WWW = at('x', 'assets', 'www');
sh('javac', ['-encoding', 'UTF-8', '-d', at('cls'), path.join(HERE, 'ShelfProof.java'), path.join(HERE, 'java/kr/pungun/footkick/SaveShelf.java')]);
const JAVA = ['-Dstdout.encoding=UTF-8', '-cp', at('cls'), 'kr.pungun.footkick.ShelfProof'];
const TYPES = Object.fromEntries([...fs.readFileSync(path.join(HERE, 'java/kr/pungun/footkick/GameFiles.java'), 'utf8').split('String[] t = {')[1].split('};')[0].matchAll(/"([^"]+)", "([^"]+)"/g)].map((m) => [m[1], m[2]]));      // 진짜 표를 그대로 읽는다

const SAID = /name="saved_download">([^<]+)</.exec(fs.readFileSync(path.join(HERE, 'res/values/strings.xml'), 'utf8'))[1];

/** 저장의 사본(files/save)을 쥔 자바 하나 */
class Shelf {
  constructor(dir) { this.dir = dir; this.open(); }
  open() {
    this.p = spawn('java', [...JAVA, 'serve', this.dir], { stdio: ['pipe', 'pipe', 'ignore'] });
    this.wait = [];
    readline.createInterface({ input: this.p.stdout }).on('line', (l) => this.wait.shift()(l));
  }
  ask(...w) { return new Promise((r) => { this.wait.push(r); this.p.stdin.write(w.join(' ') + '\n'); }); }
  /** 앱이 갑자기 죽는다 */
  async kill() { const gone = new Promise((r) => { this.p.once('exit', r); }); this.p.kill('SIGKILL'); await gone; this.open(); }
  close() { this.p.kill(); }
}
const enc = (s) => Buffer.from(s, 'utf8').toString('base64'), dec = (s) => Buffer.from(s, 'base64').toString('utf8');

let browser = null;
/** 기기 하나: 저장(웹 화면의 것과 앱의 것) · 다운로드 폴더 · 깔린 앱 */
class Phone {
  constructor(tag, box) { Object.assign(this, { tag, box, bad: [], files: {}, ranges: 0, shown: 0, quits: 0, full: false, shelf: new Shelf(fs.mkdtempSync(at('phone-'))) }); }
  async start({ keep = true, state = keep ? this.state : undefined } = {}) {
    if (!browser) { const { chromium } = createRequire(import.meta.url)('playwright'); browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }); }
    if (this.ctx) await this.ctx.close();
    const [width, height, deviceScaleFactor] = SIZES[this.box];
    this.shown = 0;
    this.ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor, hasTouch: true, isMobile: true, storageState: state, serviceWorkers: 'block', locale: 'ko-KR' });
    await this.ctx.route('**/*', (r) => this.serve(r));
    await this.ctx.addInitScript(() => {
      if (location.origin !== 'https://appassets.androidplatform.net') return;
      const ask = (m) => (...a) => { const x = new XMLHttpRequest(); x.open('POST', '/__app/' + m, false); x.send(JSON.stringify(a)); return JSON.parse(x.responseText).v; };
      Object.defineProperty(Document.prototype, 'fullscreenEnabled', { value: false });      // 앱의 웹 화면에는 전체 화면을 청하는 길이 없다: 이미 전체 화면이다
      window.HKNative = Object.fromEntries(['version', 'saves', 'saveRead', 'saveWrite', 'saveDrop', 'asks', 'saveFile', 'shown', 'typing', 'quit'].map((m) => [m, ask(m)]));
    });
    const pg = this.pg = await this.ctx.newPage();
    pg.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GPU stall|GL Driver Message/.test(m.text())) this.bad.push(`콘솔 ${m.type()}: ${m.text().slice(0, 240)}`); });
    pg.on('pageerror', (e) => this.bad.push('예외 ' + String(e.stack || e).slice(0, 300)));
    this.t0 = Date.now();
    await pg.goto(ORIGIN + '/' + (zoom ? '?textzoom=' + zoom : ''), { waitUntil: 'commit' });
  }
  /** GameFiles.java 와 같은 답 */
  async serve(route) {
    const rq = route.request(), u = new URL(rq.url());
    if (u.protocol === 'blob:' || u.protocol === 'data:') return route.fallback();
    if (u.origin !== ORIGIN) { this.bad.push('바깥 주소: ' + rq.url().slice(0, 120)); return route.fulfill({ status: 403, body: '' }); }
    if (u.pathname.startsWith('/__app/')) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ v: await this.native(u.pathname.slice(7), JSON.parse(rq.postData())) }) });
    const p = u.pathname === '/' ? '/index.html' : decodeURIComponent(u.pathname), file = path.join(WWW, p), headers = { 'Cache-Control': 'no-cache', 'X-Content-Type-Options': 'nosniff' };
    if (!file.startsWith(WWW + '/') || !fs.existsSync(file) || !fs.statSync(file).isFile()) { this.bad.push('없는 파일: ' + p); return route.fulfill({ status: 404, headers, body: '' }); }
    let body = fs.readFileSync(file), status = 200;
    const type = TYPES[p.slice(p.lastIndexOf('.') + 1)] || 'application/octet-stream', m = /^bytes=(\d+)-(\d*)$/.exec(rq.headers().range || '');
    headers['Accept-Ranges'] = 'bytes';
    if (m) { const from = +m[1], to = m[2] ? Math.min(+m[2], body.length - 1) : body.length - 1; headers['Content-Range'] = `bytes ${from}-${to}/${body.length}`; body = body.subarray(from, to + 1); status = 206; this.ranges++; }
    return route.fulfill({ status, headers, contentType: /^text|json$|xml$/.test(type) ? type + '; charset=utf-8' : type, body });
  }
  async native(m, a) {
    const s = this.shelf;
    if (m === 'version') return VER;
    if (m === 'saves') return dec((await s.ask('I')).slice(1));
    if (m === 'saveRead') { const v = await s.ask('R', enc(a[0])); return v === '-' ? null : dec(v.slice(1)); }
    if (m === 'saveWrite') return this.full ? 0 : +(await s.ask('W', a[2], enc(a[0]), enc(a[1])));
    if (m === 'saveDrop') return this.full ? 0 : +(await s.ask('D', a[1], enc(a[0])));
    if (m === 'asks') return false;
    if (m === 'shown') { if (!this.shown) this.shown = Date.now() - this.t0; return null; }
    if (m === 'quit') { this.quits++; return null; }
    if (m === 'saveFile') {
      const [id, name, text] = a, stem = name.replace(/\.txt$/, ''); let real = name;
      for (let k = 1; real in this.files; k++) real = `${stem} (${k}).txt`;
      this.files[real] = text;
      setTimeout(() => this.pg.evaluate(([i, n, said]) => { HK_HOST.done(i, n, said, 'unavailable'); }, [id, real, SAID]), 120);
    }
    return null;
  }
  /** 웹 화면의 저장을 지금 모습대로 적어 둔다 (다음에 켤 때 쓴다) */
  async keep() { return (this.state = await this.ctx.storageState()); }
  async close() { this.shelf.close(); if (this.ctx) await this.ctx.close(); this.ctx = null; }

  // 화면 다루기: 모두 손가락으로
  cur() { return this.pg.evaluate(() => { const c = window.__hk && __hk.ctx && __hk.ctx.ui && __hk.ctx.ui.cur; return c ? c.name : null; }); }
  async until(name, ms = 60000) {
    const names = [].concat(name), t = Date.now();
    for (;;) {
      const c = await this.cur().catch(() => undefined); if (Date.now() - t > ms) throw new Error(`${names.join('|')} 화면이 오지 않는다 (지금 ${c})`);
      if (c === 'career_up' && !names.includes(c)) { await this.tap('ok'); await sleep(400); continue; }                                  // 시험판 11 의 소식 한 장: 닫고 다시 기다린다
      if (names.includes(c)) { await sleep(c === 'career_hub' ? 900 : 350); if (c !== 'career_hub' || (await this.cur()) !== 'career_up') return c; continue; }      // 소식은 구단 화면이 선 지 0.42초 뒤에 온다
      await sleep(100);
    }
  }
  items() { return this.pg.evaluate(() => __hk.ctx.ui.cur.items.map((i) => ({ key: i.key, off: !!i.disabled, text: ((i.el || i.node || {}).textContent || '').trim().slice(0, 30) }))); }
  /** 열쇠나 글로 찾은 단추를 누른다 */
  async tap(what) {
    const p = await this.pg.evaluate((w) => {
      const all = __hk.ctx.ui.cur.items.filter((i) => !i.disabled), el = (i) => i.el || i.node;
      const it = all.find((i) => i.key === w) || all.find((i) => el(i) && el(i).textContent.includes(w));
      const n = it ? el(it) : [...document.querySelectorAll('#hk-root button')].reverse().find((b) => b.checkVisibility() && b.textContent.includes(w));
      if (!n) return null;
      n.scrollIntoView({ block: 'nearest', behavior: 'instant' });      // 끌어 올려야 보이는 줄
      const q = n.getBoundingClientRect();
      return [q.left + q.width / 2, q.top + q.height / 2];
    }, what);
    if (!p) throw new Error(`'${what}' 이(가) 없다: ${await this.cur()} ${JSON.stringify(await this.items())}`);
    await this.pg.touchscreen.tap(...p);
  }
  /** 기기의 뒤로 단추 (MainActivity.back) → 게임이 맡았는가 */
  back() { return this.pg.evaluate(() => !!(window.HK_HOST && HK_HOST.back && HK_HOST.back())); }
  async shot(name) { if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await this.pg.screenshot({ path: path.join(SHOTS, `${this.box}_${name}.png`) }); } }
  /** 켜서 메뉴까지 */
  async menu(o) { await this.start(o); await this.pass(); }
  /** 오프닝을 넘기고 타이틀을 지나 메뉴로 */
  async pass() {
    for (let t = Date.now(); Date.now() - t < 120000; await sleep(700)) {
      if ((await this.cur().catch(() => null)) === 'menu') { await sleep(500); return; }
      await this.pg.touchscreen.tap(SIZES[this.box][0] / 2, SIZES[this.box][1] * 0.6);
    }
    throw new Error('메뉴가 오지 않는다');
  }
  clean(name) { const list = [...new Set(this.bad)]; this.bad = []; return ok(`${this.tag} ${this.box} ${name}: 오류 0`, !list.length, list.slice(0, 6).join(' / ')); }
}

// ── 묶음 ─────────────────────────────────────────────────────────────────────

const parts = {
  async walk(box) {
    const ph = new Phone('walk', box), T = (n, g, i) => ok(`walk ${box} ${n}`, g, i);
    await ph.start();
    await ph.until('title', 90000);
    T('첫 그림이 나오면 앱의 제목 그림을 걷는다', ph.shown > 0 && ph.shown < 15000, `${ph.shown} ms`);
    T('타이틀의 뒤로는 앱이 맡는다 (두 번 누르면 끝)', (await ph.back()) === false && (await ph.cur()) === 'title');
    await ph.pass();
    await ph.shot('menu');
    // 화면마다 들어갔다가 뒤로 단추로 메뉴까지. 메뉴에서 게임이 스스로 끝나는 일은 없다
    for (const key of ['quick', 'career', 'cup', 'dream', 'practice', 'watch', 'settings', 'help']) {
      await ph.tap(key);
      const t = Date.now(); let on = 'menu';
      while (((on = await ph.cur()) === 'menu' || !on) && Date.now() - t < 30000) await sleep(150);
      await sleep(600);
      const taken = await ph.back(); let n = 1;
      for (; n < 5 && (await sleep(1200), await ph.cur()) !== 'menu'; n++) await ph.back();
      T(`${key} 에서 뒤로`, taken && (await ph.cur()) === 'menu', `${on} → menu, ${n}번`);
    }
    await ph.back(); await sleep(900);
    const ask = await ph.pg.evaluate(() => document.querySelector('#hk-root').innerText);
    await ph.shot('quit');
    T("메뉴에서 뒤로: '게임을 끝낼까요?'", /게임을 끝낼까요\?/.test(ask) && ph.quits === 0);
    await ph.back(); await sleep(900);
    T('한 번 더 뒤로는 그만두기다 (끝나지 않는다)', !/게임을 끝낼까요\?/.test(await ph.pg.evaluate(() => document.querySelector('#hk-root').innerText)) && ph.quits === 0 && (await ph.cur()) === 'menu');
    await ph.back(); await sleep(900); await ph.tap('계속하기'); await sleep(700);
    const stay = ph.quits;
    await ph.back(); await sleep(900); await ph.tap('끝내기'); await sleep(700);
    T('계속하기는 남고 끝내기는 끝난다', stay === 0 && ph.quits === 1);
    // 앱에서만 다른 말
    await ph.tap('settings'); await ph.until('settings'); await ph.tap('tab1'); await sleep(700);
    const rows = (await ph.items()).map((i) => i.key);
    T("'전체 화면' 줄이 없다 (늘 전체 화면이다)", !rows.includes('fullscreen'), rows.join(' '));
    await ph.tap('about'); await ph.until('about'); await ph.shot('about');
    const about = await ph.pg.evaluate(() => document.querySelector('#hk-screens').innerText);
    T('게임 정보의 말', about.includes(`버전 ${VER}, 안드로이드에 설치한 게임`) && /게임을 지우면 기록도 지워집니다/.test(about) && !/내 계정|브라우저|인터넷/.test(about));
    await ph.back(); await ph.until('settings'); await ph.tap('perf'); await ph.until('perf');
    await ph.shot('perf');
    await ph.back(); await sleep(700);
    // 길게 눌러 고르기 · 끌어서 새로 고침 (웹뷰에는 길게 누른 차림표가 없다. 글을 쓰는 칸에서만 붙여 넣기가 뜬다)
    T('글이 골라지지 않고 화면이 튕기지 않는다', await ph.pg.evaluate(() => getComputedStyle(document.querySelector('#hk-root')).userSelect === 'none' && [document.documentElement, document.body].some((n) => getComputedStyle(n).overscrollBehaviorY === 'none') && [...document.querySelectorAll('#hk-root *')].every((n) => n.matches('input, textarea') || getComputedStyle(n).userSelect === 'none')));
    T('밖으로 나가는 길이 막혀 있다', await ph.pg.evaluate(async () => { for (const u of ['https://example.com/', 'http://127.0.0.1/']) { try { await fetch(u); return false; } catch { /* 막혔다 */ } } return true; }));
    ph.bad = ph.bad.filter((b) => !/example\.com|127\.0\.0\.1|Content Security Policy/.test(b));      // 방금 일부러 낸 것
    ph.clean('끝까지');
    await ph.close();
  },

  async match(box) {
    const ph = new Phone('match', box), T = (n, g, i) => ok(`match ${box} ${n}`, g, i);
    await ph.menu();
    await ph.tap('quick');
    const seen = [];
    for (let i = 0; i < 12; i++) {
      await sleep(1500);
      const c = await ph.cur();
      if (!c) break;
      seen.push(c);
      if (c === 'pitchselect' && !seen.back) { seen.back = true; await ph.back(); await sleep(1500); T('경기장 고르기에서 뒤로는 앞 화면이다', (await ph.cur()) === 'teamselect'); continue; }
      await ph.tap(c === 'vs' ? 'go' : 'act').catch(() => {});
    }
    const match = () => ph.pg.evaluate(() => { const m = __hk.ctx.match; return { scene: __hk.ctx.scenes.current, tick: m ? m.tick : 0, phase: m && m.phase, cur: __hk.ctx.ui.cur && __hk.ctx.ui.cur.name }; });
    const wait = async (f, ms = 120000) => { for (const t = Date.now(); Date.now() - t < ms; await sleep(400)) { const m = await match(); if (f(m)) return m; } throw new Error('기다리던 때가 오지 않는다 ' + JSON.stringify(await match())); };
    const stop = async (when) => {
      const at = await match(), taken = await ph.back();
      const p = await wait((m) => m.cur === 'pause', 15000).catch(() => null);
      const t1 = p ? (await sleep(600), await match()) : null, t2 = p ? (await sleep(900), await match()) : null;
      T(`${when} 뒤로 = 일시정지`, taken && !!p && t1.tick === t2.tick, `${at.phase} tick ${at.tick}`);
      if (when === '등장할 때') await ph.shot('pause');
      await ph.back();
      const r = await wait((m) => m.cur === null && m.scene === 'match', 15000).catch(() => null);
      T(`${when} 한 번 더 뒤로 = 계속`, !!r);
      return r;
    };
    const order = (o) => ph.pg.evaluate(async (x) => { const m = __hk.ctx.match, { debugScenario } = await import('/src/sim/debug.js'); if (x.type === 'special') x.id = m.players.find((p) => p.team === 0 && p.d.sp.shot).d.sp.shot; return debugScenario(m, x); }, o);
    await wait((m) => m.scene === 'match' && m.tick > 5 && !m.cur);
    await stop('등장할 때');
    await wait((m) => m.phase === 'play' && m.tick > 60, 240000);
    await ph.shot('match');
    await stop('경기 중에');
    // 필살기의 컷인과 골 장면
    T('필살기를 시킨다', await order({ type: 'special' }));
    await sleep(900); await stop('필살기 장면에서');
    T('골을 시킨다', await order({ type: 'goal', team: 0 }));
    await sleep(1500); await stop('골 장면에서');
    // 일시정지 → 설정 → 뒤로 → 뒤로: 한 겹씩
    await ph.back(); await ph.until('pause'); await ph.tap('settings'); await ph.until('settings');
    await ph.back(); T('설정에서 뒤로는 일시정지다', (await ph.until(['pause'], 8000)) === 'pause');
    // 창이 가려졌다 돌아오면 멈춰 있다
    await ph.back(); await wait((m) => !m.cur);
    await ph.pg.evaluate(() => { Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true }); Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
    await sleep(900);
    const h1 = await match(); await sleep(1200); const h2 = await match(), snd = await ph.pg.evaluate(() => { const a = __hk.ctx.audio; return a && a.ac ? a.ac.state : 'none'; });
    await ph.pg.evaluate(() => { delete document.visibilityState; delete document.hidden; document.dispatchEvent(new Event('visibilitychange')); });
    await sleep(900);
    T('가려지면 경기가 서고 소리가 잔다', h1.tick === h2.tick && snd !== 'running', `${snd}, 돌아온 뒤 ${(await match()).cur}`);
    // 조금 더 두었다가 메뉴로 나와 끊김 기록 (15초 · 그림 200장보다 짧은 경기는 적지 않는다)
    if ((await match()).cur === 'pause') await ph.back();
    const f0 = await ph.pg.evaluate(() => __hk.ctx.loop.frameNo);
    for (const t = Date.now(); Date.now() - t < 90000 && (Date.now() - t < 15000 || (await ph.pg.evaluate(() => __hk.ctx.loop.frameNo)) - f0 < 240);) await sleep(1000);
    await ph.back(); await ph.until('pause');
    await ph.tap('quit'); await ph.until('menu', 30000).catch(async () => { await ph.pass(); });
    const note = () => ph.pg.evaluate(() => Object.keys(localStorage).filter((k) => k.includes('perf')).map((k) => localStorage.getItem(k)).join());
    let perf = ''; for (const t = Date.now(); !perf && Date.now() - t < 20000; await sleep(500)) perf = await note();
    await ph.tap('settings'); await ph.until('settings'); await ph.tap('tab1'); await sleep(700); await ph.tap('perf'); await ph.until('perf'); await sleep(900); await ph.shot('perf');
    T('끊김 기록이 앱의 것이라고 적는다', perf.includes(VER + ' android'), (/"app":"[^"]*"/.exec(perf) || ['없다'])[0]);
    T('경기에서 앱이 끝난 일이 없다', ph.quits === 0);
    ph.clean('경기');
    await ph.close();
  },

  async save(box) {
    const ph = new Phone('save', box), T = (n, g, i) => ok(`save ${box} ${n}`, g, i);
    const names = () => ph.pg.evaluate(() => [1, 2, 3].map((n) => { const v = localStorage.getItem('herokick.doc.career.' + n); return v ? JSON.parse(v).doc.me.name : null; }));
    const tab = async () => { await ph.tap('settings'); await ph.until('settings'); await ph.tap('tab4'); await sleep(900); };
    const pick = async (how) => { const [fc] = await Promise.all([ph.pg.waitForEvent('filechooser'), ph.tap('file')]); await fc.setFiles(how); };
    await ph.menu();
    const carried = (await names()).filter(Boolean).length;
    await tab(); await ph.shot('tab');
    // 아닌 파일과 진짜 파일
    await ph.tap('save.load'); await ph.until('career_load'); await sleep(500);
    fs.writeFileSync(at('no.txt'), '장보기: 우유, 달걀');
    await pick(at('no.txt')); await sleep(900);
    T('저장 파일이 아니면 까닭을 말한다', (await ph.cur()) === 'career_load' && (await ph.pg.evaluate(() => document.querySelector('.cr-load-say').textContent)).length > 5, await ph.pg.evaluate(() => document.querySelector('.cr-load-say').textContent));
    await pick(T7); await ph.until('career_place'); await sleep(700); await ph.shot('place');
    await ph.tap('go'); await ph.until('career_slots'); await sleep(900); await ph.shot('slots');
    const got = await names();
    T('저장 파일의 선수 셋이 칸에 든다', got.filter(Boolean).length === 3, got.join(', ') + (carried ? ` (담아 온 것 ${carried})` : ''));
    // 저장 파일 받기 두 번: 진짜 이름을 읽어 준다
    await ph.tap('keep'); await ph.until('career_keep'); await sleep(900);
    const said = async () => { await sleep(700); return ph.pg.evaluate(() => document.querySelector('.cr-keep-r').innerText); };
    await ph.tap('file'); const s1 = await said(); await ph.shot('keep'); await sleep(1300); await ph.tap('file'); const s2 = await said();
    const [f1, f2] = Object.keys(ph.files);
    T('저장 파일 받기: 넣은 곳과 진짜 이름', s1.includes(SAID) && s1.includes(f1) && s2.includes(f2) && / \(1\)\.txt$/.test(f2), `${f1} / ${f2}`);
    T("'저장하는 곳' 과 까닭의 말", /이 기기/.test(s1) && /게임을 새 버전으로 바꿔도/.test(s1));
    await sleep(1300); await ph.tap('copy'); await ph.until('career_code'); await sleep(600); await ph.tap('copy'); await sleep(700);
    T('코드로 복사하기', /복사했습니다/.test((await ph.items())[0].text));
    await ph.shot('code');
    for (const next of ['career_keep', 'career_slots']) { await ph.back(); await ph.until(next, 8000); }
    // 허브까지, 그리고 뒤로
    await ph.tap('act'); await ph.until('career_hub', 60000); await sleep(900); await ph.shot('hub');
    await ph.back(); await ph.until(['career_slots', 'menu'], 8000); for (let i = 0; i < 3 && (await ph.cur()) !== 'menu'; i++) { await ph.back(); await sleep(1000); }
    T('허브에서 뒤로 메뉴까지', (await ph.cur()) === 'menu' && ph.quits === 0);
    // 받은 파일을 새 기기에 넣는다. 웹 판이 만든 파일(T7)도 위에서 들어갔다
    fs.writeFileSync(at('mine.txt'), ph.files[f1]);
    ph.clean('저장');
    const no = new Phone('save', box);
    await no.menu(); await no.tap('settings'); await no.until('settings'); await no.tap('tab4'); await sleep(900); await no.tap('save.load'); await no.until('career_load'); await sleep(500);
    const [fc] = await Promise.all([no.pg.waitForEvent('filechooser'), no.tap('file')]); await fc.setFiles(at('mine.txt'));
    await no.until('career_place'); await sleep(700); await no.tap('go'); await no.until('career_slots'); await sleep(700);
    const there = await no.pg.evaluate(() => [1, 2, 3].map((n) => { const v = localStorage.getItem('herokick.doc.career.' + n); return v ? JSON.parse(v).doc.me.name : null; }));
    T('받은 파일이 새 기기에서 열린다', JSON.stringify(there) === JSON.stringify(got), there.join(', '));
    no.clean('새 기기');
    await no.close(); await ph.close();
  },

  async carry(box) {
    const ph = new Phone('carry', box), T = (n, g, i) => ok(`carry ${box} ${n}`, g, i);
    const names = () => ph.pg.evaluate(() => [1, 2, 3].map((n) => { const v = localStorage.getItem('herokick.doc.career.' + n); return v ? JSON.parse(v).doc.me.name : null; }));
    await ph.menu(); await sleep(1500);
    const first = await names();
    T('처음 켜면 담아 온 선수가 들어온다', first.some(Boolean), first.join(', '));
    await ph.pg.evaluate(() => localStorage.removeItem('herokick.doc.career.1'));
    await ph.menu(); await sleep(1500);
    T('지운 선수는 다시 켜도 오지 않는다', (await names())[0] === null);
    await ph.start({ keep: false }); await ph.pass(); await sleep(1500);
    const third = await names();
    T('웹 화면의 저장이 사라져도 지운 선수는 오지 않고 나머지는 남는다', third[0] === null && third[1] === first[1] && third[2] === first[2], third.join(', '));
    ph.clean('담아 온 저장');
    await ph.close();
  },

  async kill(box) {
    const ph = new Phone('kill', box), T = (n, g, i) => ok(`kill ${box} ${n}`, g, i);
    const read = (k) => ph.pg.evaluate((x) => localStorage.getItem(x), k), put = (k, v) => ph.pg.evaluate(([a, b]) => { try { localStorage.setItem(a, b); return 'ok'; } catch (e) { return e.name; } }, [k, v]);
    const up = () => ph.pg.waitForFunction(() => window.__hk && __hk.ctx && __hk.ctx.ui && window.HK_HOST && HK_HOST.back, null, { timeout: 60000 });
    await ph.start(); await up();
    const doc = JSON.stringify({ v: 1, doc: { trial: '가나다'.repeat(9000) } });
    T('적힌다', (await put('herokick.a', doc)) === 'ok' && (await put('herokick.a', doc + '1')) === 'ok' && (await read('herokick.a')) === doc + '1');
    const early = await ph.keep();
    await put('herokick.a', doc + '2'); await put('herokick.b', '나'); await ph.shelf.kill();
    // ① 웹 화면의 저장이 통째로 사라졌다
    await ph.start({ keep: false }); await up();
    T('웹 화면의 저장이 사라져도 되살아난다', (await read('herokick.a')) === doc + '2' && (await read('herokick.b')) === '나');
    // ② 웹 화면의 저장이 몇 초 옛것이다
    await ph.start({ state: early }); await up();
    T('웹 화면의 저장이 옛것이면 새것으로', (await read('herokick.a')) === doc + '2' && (await read('herokick.b')) === '나');
    // ③ 지운 것이 되살아나지 않는다
    await ph.pg.evaluate(() => localStorage.removeItem('herokick.b'));
    await ph.start({ state: early }); await up();
    T('지운 것은 지운 채로', (await read('herokick.b')) === null);
    // ④ 앱의 사본이 없거나 옛것이면 웹 화면의 것을 지키고 사본을 채운다
    await put('herokick.a', doc + '4'); const late = await ph.keep(), old = fs.mkdtempSync(at('old-'));
    ph.shelf.close(); ph.shelf = new Shelf(old);
    await ph.start({ state: late }); await up();
    T('사본이 없어도 웹 화면의 것이 그대로다', (await read('herokick.a')) === doc + '4' && dec((await ph.shelf.ask('R', enc('herokick.a'))).slice(1)) === doc + '4');
    // ⑤ 저장소가 꽉 찼다: 못 적었다고 알리고 앞의 것이 남는다
    ph.full = true;
    const e = await put('herokick.a', '새것');
    T('사본을 못 적으면 저장도 못 한 것이다', e === 'QuotaExceededError' && (await read('herokick.a')) === doc + '4', e);
    ph.full = false;
    T('다시 적힌다', (await put('herokick.a', '새것')) === 'ok');
    ph.clean('죽이기');
    await ph.close();
  },
};

// ── 돌리기 ───────────────────────────────────────────────────────────────────

if (want.includes('shelf')) { const o = sh('java', [...JAVA, 'test', at('shelf')]).trim(); console.log(o); if (/FAIL/.test(o)) fail++; else pass++; }
for (const box of sizes) for (const name of want) {
  if (name === 'shelf') continue;
  try { await parts[name](box); } catch (e) { ok(`${name} ${box}`, false, String(e.stack || e).split('\n').slice(0, 4).join(' ')); }
}
if (browser) await browser.close();
console.log(`${fail ? 'FAIL' : 'PASS'}  ${pass}/${pass + fail}`);
process.exit(fail ? 1 : 0);
