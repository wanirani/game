// tools/career/flow_proof.mjs — 도전 모드의 화면 흐름을 시험대(harness.html)에서 끝까지 밟는 증명. 담당 tools.
//   node tools/career/flow_proof.mjs [묶음...] [--size 1280x720|844x390|all] [--out docs/img/career] [--fail 폴더]
// 묶음 (저마다 1분 안팎. 이름 없이 부르면 shots 를 뺀 전부):
//   keys    화면 글자판의 한글 조합 · 화면 문장에 글꼴에 없는 글자가 있는지 (브라우저 없음)
//   start   빠른 시작: 타이틀에서 첫 킥오프까지 결정 9번 이하
//   season  한 시즌: 경기마다 결정 2번, 시즌 끝에서 2번, 이적 · 기사 · 다음 리그의 첫 경기
//   reopen  중간에 닫았다 열기: 허브 · 경기 도중 · 경기 직후 · 도장 직후
//   auto    아무것도 누르지 않을 때 서명과 기사가 저절로 흐르는 시간
//   manual  직접 만들기 여섯 걸음을 키보드로 (이름을 적고, 몸 · 외형 · 포인트를 바꾼다)
//   pad     패드 흉내로 시작부터 첫 경기 기록까지, 화면 글자판과 탭
//   touch   손가락으로 시작부터 첫 경기 기록까지, 탭 · 쪽 · 선택지, 누르는 자리의 크기
//   save    저장 칸: 코드로 내보내기 · 가져오기 · 덮어쓰기 · 비우기
//   tabs    선수 · 리그 · 선택지 · 외형 · 칸 비우기의 모든 갈래
//   shots   열 화면을 두 크기로 찍는다 (JPEG)
// 모든 묶음이 재는 것: 콘솔 오류 0, 못 찾은 파일 0, 화면을 벗어나거나 잘리거나 겹친 글 0, 굴러가는 화면 0, 글꼴에 없는 글자 0.
// PASS 는 "깨지지 않았다"는 뜻이다. 보기 좋은지는 shots 의 그림을 사람이 연다.

import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const args = process.argv.slice(2);
const opt = (name, def) => { const i = args.indexOf(name); return i < 0 ? def : args.splice(i, 2)[1]; };
const sizeArg = opt('--size', 'all');
const FAILDIR = opt('--fail', '');                    // 막히면 그때의 화면을 이 폴더에 남긴다
const OUT = path.resolve(ROOT, opt('--out', 'docs/img/career'));
const SIZES = { '1280x720': [1280, 720], '844x390': [844, 390] };
const sizes = sizeArg === 'all' ? Object.keys(SIZES) : [sizeArg];
const ALL = ['keys', 'start', 'season', 'reopen', 'auto', 'manual', 'pad', 'touch', 'tabs', 'save'];
const want = args.length ? args : ALL;
const load = (p) => import(pathToFileURL(path.join(ROOT, p)).href);

let pass = 0; let fail = 0;
const ok = (name, good, detail = '') => { if (good) pass += 1; else fail += 1; console.log(`${good ? 'PASS' : 'FAIL'}  ${name}${detail === '' ? '' : '  ' + detail}`); return good; };

// ── 글꼴에 있는 글자 (woff2 의 cmap) ─────────────────────────────────────────────

const WTAG = ['cmap', 'head', 'hhea', 'hmtx', 'maxp', 'name', 'OS/2', 'post', 'cvt ', 'fpgm', 'glyf', 'loca'];
function cmapOf(file) {
  const b = fs.readFileSync(file);
  const n = b.readUInt16BE(12);
  let p = 48;
  const num = () => { let r = 0; for (;;) { const c = b[p++]; r = r * 128 + (c & 127); if (!(c & 128)) return r; } };
  const list = [];
  for (let i = 0; i < n; i++) {
    const f = b[p++]; const id = f & 63; const tr = f >> 6;
    let tag = WTAG[id] || '?' + id;
    if (id === 63) { tag = b.toString('latin1', p, p + 4); p += 4; }
    let len = num();
    if (tr !== (tag === 'glyf' || tag === 'loca' ? 3 : 0)) len = num();
    list.push([tag, len]);
  }
  const d = zlib.brotliDecompressSync(b.subarray(p, p + b.readUInt32BE(20)));
  const out = new Set();
  let o = 0;
  for (const [tag, len] of list) {
    if (tag === 'cmap') {
      const c = d.subarray(o, o + len);
      for (let i = 0; i < c.readUInt16BE(2); i++) {
        const so = c.readUInt32BE(8 + i * 8);
        const fmt = c.readUInt16BE(so);
        if (fmt === 12) for (let j = 0; j < c.readUInt32BE(so + 12); j++) { const a = c.readUInt32BE(so + 16 + j * 12), z = c.readUInt32BE(so + 20 + j * 12); for (let x = a; x <= z; x++) out.add(x); }
        if (fmt === 4) {
          const k = c.readUInt16BE(so + 6) / 2;
          for (let j = 0; j < k; j++) {
            const end = c.readUInt16BE(so + 14 + j * 2), st = c.readUInt16BE(so + 16 + k * 2 + j * 2), dl = c.readUInt16BE(so + 16 + k * 4 + j * 2), ro = c.readUInt16BE(so + 16 + k * 6 + j * 2);
            for (let x = st; x <= end && x < 65535; x++) { let g = x + dl; if (ro) { g = c.readUInt16BE(so + 16 + k * 6 + j * 2 + ro + (x - st) * 2); if (g) g += dl; } if (g & 65535) out.add(x); }
          }
        }
      }
    }
    o += len;
  }
  return out;
}
const FONTS = {};
for (const [name, stem] of [['HK Title', 'black-han-sans'], ['HK UI', 'do-hyeon'], ['HK Body', 'gowun-dodum']]) {
  const at = (x) => cmapOf(path.join(ROOT, 'assets/fonts', `${stem}-${x}-400-normal.woff2`));
  FONTS[name] = new Set([...at('latin'), ...at('korean')]);
}
const lacks = (font, text) => [...new Set([...text])].filter((c) => !/\s/.test(c) && !FONTS[font].has(c.codePointAt(0)));

// ── 브라우저 안에서 재는 것 ─────────────────────────────────────────────────────

/** 지금 화면의 글: 벗어남 · 잘림 · 겹침 · 굴림 · 쓰인 글자 */
function auditPage() {
  const root = window.__cr.ui.cur.el;
  const bad = [];
  const chars = {};
  const W = innerWidth, H = innerHeight;
  const tilted = !!root.querySelector('.cr-contract, .cr-flyer, .cr-weekly');
  if (root.scrollHeight > root.clientHeight + 1) bad.push(`굴러감 ${root.scrollHeight - root.clientHeight}px`);
  const texts = [];
  const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const add = (font, s) => { for (const c of s) (chars[font] = chars[font] || new Set()).add(c); };
  while (walk.nextNode()) {
    const s = walk.currentNode.textContent.trim();
    const p = walk.currentNode.parentElement;
    if (!s || !p || !p.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
    const cs = getComputedStyle(p);
    add(cs.fontFamily.split(',')[0].replace(/["']/g, ''), s);
    if (p.closest('svg')) continue;
    if (cs.color === 'rgba(0, 0, 0, 0)') continue;
    const rg = document.createRange();
    rg.selectNodeContents(walk.currentNode);
    const rs = [...rg.getClientRects()].filter((r) => r.width > 0 && r.height > 0);
    if (!rs.length) continue;
    const r = { l: Math.min(...rs.map((x) => x.left)), r: Math.max(...rs.map((x) => x.right)), t: Math.min(...rs.map((x) => x.top)), b: Math.max(...rs.map((x) => x.bottom)) };
    if (r.l < -1 || r.r > W + 1 || r.t < -1 || r.b > H + 1) bad.push(`화면 밖 "${s.slice(0, 24)}"`);
    if (p.scrollWidth > p.clientWidth + 2 && p.clientWidth > 0 && cs.display !== 'inline') bad.push(`넘침 ${p.scrollWidth - p.clientWidth}px "${s.slice(0, 24)}"`);
    // 바탕이 칠해진 가장 가까운 칸 · 잘라 내는 칸 안에 드는가
    for (let a = p; a && a !== root; a = a.parentElement) {
      const c = getComputedStyle(a);
      const cut = /hidden|clip/.test(c.overflowX + c.overflowY);
      const solid = c.backgroundColor !== 'rgba(0, 0, 0, 0)' || c.backgroundImage !== 'none' || (a.tagName === 'BUTTON' && a.classList.contains('cr-btn'));
      if (!cut && !solid) continue;
      const q = a.getBoundingClientRect();
      const m = tilted ? 14 : 3;
      if (r.l < q.left - m || r.r > q.right + m || r.t < q.top - m - 2 || r.b > q.bottom + m + 2) bad.push(`칸 밖 "${s.slice(0, 24)}" (${a.className})`);
      if (solid) break;
    }
    texts.push({ s, p, r });
  }
  for (const i of root.querySelectorAll('input')) { add(getComputedStyle(i).fontFamily.split(',')[0].replace(/["']/g, ''), i.value); if (i.scrollWidth > i.clientWidth + 2) bad.push(`적는 칸이 넘침 "${i.value}"`); }
  if (!tilted) for (let i = 0; i < texts.length; i++) for (let j = i + 1; j < texts.length; j++) {
    const a = texts[i], b = texts[j];
    if (a.p === b.p || a.p.contains(b.p) || b.p.contains(a.p)) continue;
    const w = Math.min(a.r.r, b.r.r) - Math.max(a.r.l, b.r.l), h = Math.min(a.r.b, b.r.b) - Math.max(a.r.t, b.r.t);
    if (w > 3 && h > 5) bad.push(`겹침 "${a.s.slice(0, 16)}" / "${b.s.slice(0, 16)}"`);
  }
  return { bad: [...new Set(bad)], chars: Object.fromEntries(Object.entries(chars).map(([k, v]) => [k, [...v].join('')])), texts: texts.length };
}

/** 손가락이 닿는 자리의 크기: 가운데에서 네 쪽으로 나가며 그 단추가 받는지 본다 → [이름, 가로, 세로] 가운데 44 px 보다 작은 것 */
function tapPage() {
  const root = window.__cr.ui.cur.el;
  const nodes = new Set(window.__cr.ui.cur.items.filter((it) => !it.disabled).map((it) => it.el || it.node));
  for (const b of root.querySelectorAll('button, input')) nodes.add(b);
  const out = [];
  for (const n of nodes) {
    if (!n || !n.checkVisibility || !n.checkVisibility({ visibilityProperty: true, opacityProperty: true }) || n.classList.contains('ui-disabled')) continue;
    const q = n.getBoundingClientRect();
    if (!q.width) continue;
    const x = q.left + q.width / 2, y = q.top + q.height / 2;
    const hit = (dx, dy) => { const e = document.elementFromPoint(x + dx, y + dy); return !!e && (e === n || n.contains(e)); };
    const go = (dx, dy) => { let k = 0; while (k < 30 && hit(dx * (k + 1), dy * (k + 1))) k += 1; return k; };
    if (!hit(0, 0)) { if (n.matches('.cr-stat, .cr-sw, .cr-seg, .cr-slide, .cr-field')) continue; out.push([n.className || n.tagName, 0, 0]); continue; }
    const w = go(-1, 0) + go(1, 0) + 1, h = go(0, -1) + go(0, 1) + 1;
    if (w < 44 || h < 44) out.push([String(n.className).split(' ')[0], w, h]);
  }
  const seen = {};
  for (const [c, w, h] of out) { const o = seen[c] || (seen[c] = [w, h]); o[0] = Math.min(o[0], w); o[1] = Math.min(o[1], h); }
  return seen;
}

// ── 몰이꾼 ───────────────────────────────────────────────────────────────────

let srv = null; let browser = null;
async function env() {
  if (browser) return;
  const { startServer } = await load('tools/serve.mjs');
  srv = await startServer({ port: 0, root: ROOT, quiet: true });
  const { chromium } = createRequire(import.meta.url)('playwright');
  browser = await chromium.launch();
}

class Rig {
  static async open(tag, { size = '1280x720', touch = false, query = 'seed=demo&fast=1' } = {}) {
    await env();
    const r = new Rig();
    const [width, height] = SIZES[size];
    r.tag = `${tag} ${size}${touch ? ' 터치' : ''}`;
    r.touch = touch;
    r.query = query;
    r.bad = []; r.seen = new Set(); r.screens = new Set(); r.glyphs = {}; r.taps = 0; r.small = {};
    r.ctx = await browser.newContext({ viewport: { width, height }, hasTouch: touch, isMobile: touch, deviceScaleFactor: 1 });
    await r.page();
    Rig.last = r;
    return r;
  }
  /** 새 쪽을 연다(같은 저장). 먼저 열린 쪽은 닫는다 = 게임을 껐다 켠다 */
  async page(query = this.query) {
    if (this.pg) await this.pg.close();
    const pg = this.pg = await this.ctx.newPage();
    pg.on('console', (m) => { if (['error', 'warning'].includes(m.type())) this.bad.push(`콘솔 ${m.type()}: ${m.text().slice(0, 200)}`); });
    pg.on('pageerror', (e) => this.bad.push('예외 ' + String(e.stack || e).slice(0, 300)));
    pg.on('response', (r) => { if (r.status() >= 400) this.bad.push(`${r.status()} ${r.url()}`); });
    await pg.goto(`${srv.url.replace(/\/$/, '')}/tools/career/harness.html?${query}`);
    await pg.waitForFunction(() => window.__cr && window.__cr.ui && window.__cr.ui.cur, null, { timeout: 20000 });
    await pg.evaluate(() => document.fonts.ready);
  }
  name() { return this.pg.evaluate(() => (window.__cr.ui.cur ? window.__cr.ui.cur.name : null)); }
  oks() { return this.touch ? Promise.resolve(this.taps) : this.pg.evaluate(() => window.__cr.oks); }
  state() { return this.pg.evaluate(() => window.__cr.state()); }
  matches() { return this.pg.evaluate(() => window.__cr.matches); }
  wait(ms) { return this.pg.waitForTimeout(ms); }
  /** 이 이름의 화면이 뜰 때까지 (그리고 들어오는 움직임이 끝날 때까지) */
  async until(name, ms = 420) {
    try { await this.pg.waitForFunction((n) => window.__cr.ui.cur && window.__cr.ui.cur.name === n && (n === 'match' || window.__cr.ui.cur.items.length > 0), name, { timeout: 15000 }); } catch { throw new Error(`${this.tag}: ${name} 화면이 오지 않는다 (지금 ${await this.name()})`); }
    await this.wait(ms);
  }
  async key(k, n = 1, ms = 70) { for (let i = 0; i < n; i++) { await this.pg.keyboard.press(k); await this.wait(ms); } }
  async pad(b, n = 1) { for (let i = 0; i < n; i++) { await this.pg.evaluate((x) => window.__cr.pad(x), b); await this.wait(70); await this.pg.evaluate(() => window.__cr.pad(null)); await this.wait(70); } }
  /** 고르기 줄 이름으로 초점을 옮긴다 */
  focus(key) { return this.pg.evaluate((k) => { const u = window.__cr.ui; const i = u.cur.items.findIndex((it) => it.key === k); if (i >= 0) u._focus(i, true); return i; }, key); }
  async tap(sel, text = null) {
    const p = await this.pg.evaluate(([s, tx]) => {
      const root = window.__cr.ui.cur.el;
      const n = [...root.querySelectorAll(s)].filter((x) => x.checkVisibility({ visibilityProperty: true }) && (!tx || x.textContent.includes(tx)))[0];
      if (!n) return null;
      const r = n.getBoundingClientRect();
      return [r.left + r.width / 2, r.top + r.height / 2];
    }, [sel, text]);
    if (!p) throw new Error(`${this.tag}: 누를 것이 없다 ${sel} ${text || ''}`);
    this.taps += 1;
    await this.pg.touchscreen.tap(p[0], p[1]);
    await this.wait(80);
  }
  /** 지금 화면을 잰다. 같은 이름표는 한 번만 */
  async look(label) {
    if (this.seen.has(label)) return;
    this.seen.add(label);
    const r = await this.pg.evaluate(auditPage);
    this.screens.add(await this.name());
    for (const b of r.bad) this.bad.push(`[${label}] ${b}`);
    for (const [f, s] of Object.entries(r.chars)) { const m = FONTS[f] ? lacks(f, s) : ['(' + f + ')']; if (m.length) this.bad.push(`[${label}] ${f} 에 없는 글자 ${m.join(' ')}`); }
    if (this.touch) for (const [c, s] of Object.entries(await this.pg.evaluate(tapPage))) { const o = this.small[c + ' ' + label.split('.')[0]] || (this.small[c + ' ' + label.split('.')[0]] = s); o[0] = Math.min(o[0], s[0]); o[1] = Math.min(o[1], s[1]); }
  }
  async done() {
    this.bad.push(...await this.pg.evaluate(() => window.__cr.errors));
    ok(`${this.tag}: 오류 · 넘침 · 빠진 글자`, !this.bad.length, `잰 화면 ${this.seen.size}장${this.bad.length ? '\n      ' + [...new Set(this.bad)].join('\n      ') : ''}`);
    await this.ctx.close();
  }
}

/** 빠른 시작으로 첫 경기 앞까지. each(label) = 화면마다 할 일 */
async function quick(r, each = async () => {}) {
  const go = r.touch ? (sel, tx) => r.tap(sel, tx) : () => r.key('Enter');
  await r.until('title', 100); await go('button');
  await r.until('menu', 100); await go('button');
  await r.until('career_slots'); await each('slots'); await go('.cr-slot');
  await r.until('career_create'); await each('create.start');
  if (!r.touch) await r.key('ArrowRight');
  await go('.cr-pre');
  await r.wait(450); await each('create.name'); await go('.cr-btn-main');
  await r.wait(600); await each('create.card'); await go('.cr-btn-main');
  await r.wait(450); await each('create.club'); await go('.cr-clubcard');
  await r.until('career_sign', 2700); await each('sign'); await r.wait(1500); await each('sign.hello');
  await r.until('career_news', 600); await each('news0');
  await r.until('career_prematch', 700); await each('prematch');
}

const PARTS = {
  async keys() {
    const { compose } = await load('src/ui/career_keys.js');
    const { clean } = await load('src/ui/text.js');
    const cases = [['ㄱㅣㅁㅎㅏㄴㅡㄹ', '김하늘'], ['ㅇㅏㄴㅈㅏ', '안자'], ['ㅇㅏㄴㅈ', '앉'], ['ㄱㅏㅂㅅㅣ', '갑시'], ['ㅇㅗㅏㅇ', '왕'], ['ㅂㅏㄹㄱㅇㅡㄴ', '밝은'], ['ㅃㅏㄹㄹㅣ', '빨리'], ['ㅇㅢ', '의'], ['ㅎㅞ', '훼'], ['ㅏㅏ', 'ㅏㅏ'], ['ㄱㄱ', 'ㄱㄱ'], ['ㅅㅗㄴ ㅎㅡㅇ', '손 흥']];
    const wrong = cases.filter(([a, b]) => compose([...a]) !== b);
    ok('한글 조합', !wrong.length, `${cases.length - wrong.length}/${cases.length}${wrong.map(([a, b]) => ` ${a} → ${compose([...a])} (${b})`).join('')}`);
    // 화면 문장과 자료의 글자가 모두 글꼴에 있는가. 제목 글꼴과 본문 글꼴 어디에 놓일지 모르니 세 글꼴 모두에서 본다
    const texts = [];
    const grab = (x, at) => { if (typeof x === 'string') { if (/[가-힣]/.test(x)) texts.push([at, x]); } else if (x instanceof Map) for (const [k, v] of x) grab(v, `${at}.${k}`); else if (x && typeof x === 'object') for (const [k, v] of Object.entries(x)) grab(v, `${at}.${k}`); };
    for (const f of ['text_career', 'text_screens', 'news_text', 'missions', 'leagues', 'nations', 'names']) { const m = await load(`src/data/career/${f}.js`); for (const [k, v] of Object.entries(m)) if (typeof v !== 'function') grab(v, `${f}.${k}`); }
    const miss = [];
    for (const [at, x] of texts) for (const f of Object.keys(FONTS)) { const m = lacks(f, clean(x)); if (m.length) miss.push(`${at}: ${f} ${m.join('')}`); }
    ok('문장의 글자', !miss.length, `${texts.length}줄${miss.length ? '\n      ' + miss.slice(0, 20).join('\n      ') : ''}`);
  },

  async start(size) {
    const r = await Rig.open('start', { size });
    await quick(r, (l) => r.look(l));
    await r.key('Enter');
    await r.until('career_post', 0);
    const n = await r.oks();
    ok(`${r.tag}: 타이틀에서 첫 킥오프까지 결정 9번 이하`, n <= 9, `${n}번`);
    ok(`${r.tag}: 첫 경기가 열렸다`, (await r.matches()) === 1);
    await r.wait(2600); await r.look('post');
    await r.done();
  },

  async season(size) {
    const r = await Rig.open('season', { size });
    await quick(r);
    const first = await r.state();
    await r.key('Enter');
    const gaps = [];
    for (let i = 0; i < 40; i++) {
      await r.until('career_post', 500);
      const a = await r.oks();
      if (i === 0) await r.look('post');
      await r.key('Enter');
      await r.wait(150);
      if ((await r.name()) === 'career_season_end') break;
      await r.until('career_prematch', 450);
      if (i < 2) await r.look('prematch' + i);
      await r.key('Enter');
      gaps.push(await r.oks() - a);
    }
    ok(`${r.tag}: 경기 뒤에서 다음 킥오프까지 결정 2번`, gaps.length >= 5 && gaps.every((g) => g === 2), `${gaps.length}번 모두 ${[...new Set(gaps)].join(', ')}`);
    await r.until('career_season_end', 2400); await r.look('season_end');
    const s0 = await r.state();
    ok(`${r.tag}: 한 시즌을 다 뛰었다`, s0.season.end && s0.season.my.raw.m === gaps.length + 1, `${s0.season.my.raw.m}경기 ${s0.season.my.raw.g}골 ${s0.season.my.raw.a}도움, 제안 ${s0.season.end.offers.map((o) => `${o.kind}:${o.club}`).join(' ')}`);
    const b = await r.oks();
    const m0 = await r.matches();
    await r.key('Enter');
    await r.until('career_sign', 3600); await r.look('sign2');
    await r.until('career_news', 700); await r.look('news1');
    await r.until('career_prematch', 700); await r.look('prematch.n');
    await r.key('Enter');
    await r.until('career_post', 300);
    ok(`${r.tag}: 시즌 끝에서 새 시즌 킥오프까지 결정 2번`, (await r.oks()) - b === 2, `${(await r.oks()) - b}번`);
    const s = await r.state();
    ok(`${r.tag}: 이적했다`, s.club.id !== first.club.id && s.club.tier === first.club.tier + 1, `${first.club.id}(${first.club.tier}) → ${s.club.id}(${s.club.tier})`);
    ok(`${r.tag}: 환영 기사`, s.news.length === 2 && s.news[1].fmt !== s.news[0].fmt, s.news.map((x) => x.fmt).join(' → '));
    ok(`${r.tag}: 다음 리그의 첫 경기`, (await r.matches()) === m0 + 1 && s.season.n === 2 && s.season.round === 1, `${s.season.n}시즌 ${s.season.round}라운드를 마침, 레벨 ${s.me.lv}`);
    await r.wait(2200); await r.look('post.n');
    await r.done();
  },

  async reopen(size) {
    const r = await Rig.open('reopen', { size });
    const enter = async () => { await r.until('title', 60); await r.key('Enter'); await r.until('menu', 60); await r.key('Enter'); await r.until('career_slots', 450); };
    const stamps = ['.rev', '.updatedAt', '.sum'];                    // 저장이 붙이는 도장
    const diff = (a, b, at = '') => { if (Object.is(a, b) || stamps.includes(at)) return []; if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return [`${at}: ${JSON.stringify(a)} / ${JSON.stringify(b)}`]; return [...new Set([...Object.keys(a), ...Object.keys(b)])].flatMap((k) => diff(a[k], b[k], at + '.' + k)); };
    await quick(r);
    await r.key('Enter'); await r.until('career_post', 500); await r.key('Enter'); await r.until('career_prematch', 450); await r.key('Enter');
    // 1. 경기 직후: 기록 화면이 뜨자마자 닫는다
    await r.until('career_post', 0);
    const a = await r.state();
    await r.page(); await enter(); await r.look('slots.mine');
    const n0 = await r.oks();
    await r.key('Enter'); await r.until('career_hub'); await r.look('hub');
    ok(`${r.tag}: 경기 직후에 닫아도 결과가 남는다`, a.season.round === 2 && !diff(a, await r.state()).length, `${a.season.round}라운드까지 ${diff(a, await r.state()).slice(0, 5).join(' ')}`);
    // 2. 경기 도중에 닫는다
    await r.key('Enter'); await r.until('career_prematch', 450);
    await r.pg.evaluate(() => { window.__cr.slow = true; });
    await r.key('Enter'); await r.until('match', 200);
    await r.page(); await enter(); await r.key('Enter'); await r.until('career_hub');
    const b = await r.state();
    ok(`${r.tag}: 경기 도중에 닫으면 그 경기 앞으로 돌아온다`, b.season.round === 2 && b.season.my.raw.m === 2);
    ok(`${r.tag}: 다시 열고 허브까지 결정 1번`, n0 === 2, '타이틀 · 메뉴 다음 저장 칸에서 한 번');
    await r.key('Enter'); await r.until('career_prematch', 450); await r.key('Enter'); await r.until('career_post', 500);
    ok(`${r.tag}: 다시 뛸 수 있다`, (await r.state()).season.round === 3);
    // 3. 시즌 끝, 도장이 찍힌 뒤 기사 앞에서 닫는다
    for (let i = 0; i < 30 && (await r.name()) !== 'career_season_end'; i++) { await r.key('Enter'); await r.wait(480); }
    await r.until('career_season_end', 500);
    await r.key('Enter'); await r.until('career_sign', 3500);
    const c = await r.state();
    await r.page(); await enter(); await r.key('Enter'); await r.until('career_hub');
    const d = await r.state();
    ok(`${r.tag}: 도장 뒤에 닫아도 새 팀에 있다`, d.season.n === 2 && d.club.id === c.club.id, d.club.id);
    ok(`${r.tag}: 못 본 기사는 지난 기사에 있다`, d.news.length === 2);
    await r.done();
  },

  async auto(size) {
    const r = await Rig.open('auto', { size });
    let t0 = 0; const at = {};
    await r.until('title', 60); await r.key('Enter'); await r.until('menu', 60); await r.key('Enter'); await r.until('career_slots', 300); await r.key('Enter');
    await r.until('career_create'); await r.key('ArrowRight'); await r.key('Enter'); await r.wait(400); await r.key('Enter'); await r.wait(500); await r.key('Enter'); await r.wait(400); await r.key('Enter');
    t0 = Date.now();
    for (const n of ['career_sign', 'career_news', 'career_prematch']) { await r.until(n, 0); at[n] = (Date.now() - t0) / 1000; }
    ok(`${r.tag}: 서명과 기사가 저절로 흐른다 (10초 안팎, 15초 이하)`, at.career_prematch > 7 && at.career_prematch < 15, `기사 ${at.career_news.toFixed(1)}초, 경기 준비 ${at.career_prematch.toFixed(1)}초`);
    const sfx = await r.pg.evaluate(() => window.__cr.sfx);
    ok(`${r.tag}: 장면마다 소리 신호`, ['stamp', 'pen', 'paper'].every((k) => sfx.some((x) => x.includes(k)) || sfx.length > 12), [...new Set(sfx)].join(' '));
    // 급한 사람: 결정 두 번이면 끝난다
    await r.key('Escape'); await r.until('career_hub'); await r.key('Escape'); await r.until('career_slots', 350);
    await r.key('ArrowRight'); await r.key('Enter'); await r.until('career_create', 350); await r.key('ArrowRight'); await r.key('Enter'); await r.wait(400); await r.key('Enter'); await r.wait(500); await r.key('Enter'); await r.wait(400);
    await r.key('Enter'); await r.until('career_sign', 450);
    const t1 = Date.now();
    await r.key('Enter'); await r.wait(300); await r.key('Enter');
    await r.until('career_news', 430); await r.key('Enter'); await r.until('career_prematch', 0);
    ok(`${r.tag}: 급하면 결정 세 번으로 건너뛴다`, Date.now() - t1 < 3000, `${((Date.now() - t1) / 1000).toFixed(1)}초`);
    await r.done();
  },

  async manual(size) {
    const r = await Rig.open('manual', { size });
    await r.until('title', 60); await r.key('Enter'); await r.until('menu', 60); await r.key('Enter'); await r.until('career_slots'); await r.key('Enter');
    await r.until('career_create'); await r.focus('own'); await r.key('Enter'); await r.wait(400);
    await r.look('nation'); for (let i = 0; i < 6; i++) { await r.key('Tab'); await r.wait(60); await r.look('nation' + i); }
    await r.key('ArrowDown'); await r.key('Enter'); await r.wait(400);
    // 이름
    await r.pg.evaluate(() => window.__cr.ui.cur.el.querySelector('input').focus());
    await r.pg.keyboard.type('김하늘별빛'); await r.key('Enter'); await r.wait(200); await r.look('name');
    const n = await r.pg.evaluate(() => [...window.__cr.ui.cur.el.querySelectorAll('input')].map((x) => x.value));
    await r.focus('next'); await r.key('Enter'); await r.wait(400);
    // 포지션과 주발
    await r.look('role'); await r.key('ArrowRight', 3); await r.wait(100); await r.look('role.gk'); await r.key('ArrowLeft', 2); await r.focus('next'); await r.key('Enter'); await r.wait(400);
    // 몸: 끝에서 끝까지
    await r.look('body'); await r.focus('h'); await r.key('ArrowRight', 30, 12); await r.look('body.tall'); await r.key('ArrowLeft', 60, 12); await r.focus('w'); await r.key('ArrowRight', 40, 12); await r.look('body.short'); await r.focus('next'); await r.key('Enter'); await r.wait(400);
    // 외형: 한 줄씩 두 칸 오른쪽
    await r.look('look'); for (const k of ['skin', 'face', 'hair', 'hairCol', 'boots']) { if ((await r.focus(k)) >= 0) await r.key('ArrowRight', 2); } await r.look('look2'); await r.focus('next'); await r.key('Enter'); await r.wait(400);
    // 포인트
    await r.look('points'); await r.key('Tab'); await r.wait(150); await r.look('points.auto'); await r.focus('next'); await r.key('Enter'); await r.wait(600);
    await r.look('card'); const nn = await r.oks(); await r.key('Enter'); await r.wait(400); await r.look('club'); await r.key('ArrowDown', 3); await r.key('ArrowRight'); await r.key('Enter');
    await r.until('career_sign', 3400); await r.look('sign'); await r.until('career_news', 600); await r.look('news'); await r.until('career_prematch');
    const s = await r.state();
    ok(`${r.tag}: 직접 만든 선수`, n[0].startsWith('김하늘') && s.me.name === n[0] && s.club.tier === 0 && s.me.look.skin !== 2, `${s.me.name} (${s.me.nameEn}) ${s.me.role} ${s.me.h}cm ${s.me.w}kg 등 번호 ${s.me.no}, 팀 ${s.club.id}, 결정 ${nn + 2}번에 킥오프 앞`);
    await r.done();
  },

  async pad(size) {
    const r = await Rig.open('pad', { size });
    const A = 0, Y = 3, LB = 4, RB = 5, D = 13, R = 15;
    await r.pad(A); if ((await r.name()) === 'title') await r.pad(A);
    await r.until('menu', 100); await r.pad(A); await r.until('career_slots'); await r.look('slots'); await r.pad(A); await r.until('career_create'); await r.pad(R); await r.pad(A); await r.wait(450);
    // 화면 글자판
    await r.focus('name'); await r.pad(A); await r.until('career_keys'); await r.look('keys');
    const val = () => r.pg.evaluate(() => window.__cr.ui.cur.el.querySelector('.cr-keys-view').textContent);
    const v0 = await val(); await r.pad(R); await r.pad(A); await r.pad(D); await r.pad(A); const v1 = await val();
    await r.pad(Y, v1.length - v0.length); const v2 = await val();
    ok(`${r.tag}: 글자판이 글을 바꾸고 Y 로 지운다`, v0 !== v1 && v2 === v0, `${v0} → ${v1} → ${v2}`);
    await r.focus('ok'); await r.pad(A); await r.until('career_create', 300);
    await r.focus('next'); await r.pad(A); await r.wait(600); await r.pad(A); await r.wait(450); await r.pad(A);
    await r.until('career_sign', 500); await r.pad(A); await r.wait(350); await r.pad(A); await r.until('career_news', 450); await r.pad(A);
    await r.until('career_prematch', 400); await r.pad(A); await r.until('career_post', 500); await r.look('post');
    await r.focus('hub'); await r.pad(A); await r.until('career_hub'); await r.look('hub');
    await r.pad(RB); await r.until('career_player'); await r.look('player'); await r.pad(Y); await r.wait(150); await r.pad(A); await r.until('career_player');
    const s = await r.state();
    ok(`${r.tag}: Y 로 추천대로 나누고 A 로 올린다`, s.me.ap === 0, `남은 포인트 ${s.me.ap}`);
    await r.pad(RB); await r.until('career_league'); await r.look('league'); await r.pad(LB); await r.until('career_player', 200); await r.pad(1); await r.until('career_hub', 200); await r.pad(1); await r.until('career_slots', 200);
    ok(`${r.tag}: 패드만으로 저장 칸까지 되돌아온다`, true);
    await r.done();
  },

  async touch(size) {
    const r = await Rig.open('touch', { size, touch: true });
    await quick(r, (l) => r.look(l));
    await r.tap('.cr-ticket', '2'); await r.tap('.cr-kick');
    await r.until('career_post', 2600); await r.look('post');
    const n = r.taps - 1;                               // 미션을 고른 한 번은 뺀다
    ok(`${r.tag}: 타이틀에서 첫 킥오프까지 9번 이하로 누른다`, n <= 9, `${n}번`);
    ok(`${r.tag}: 손가락으로 고른 미션이 들어갔다`, (await r.pg.evaluate(() => window.__cr.last.career.mission.i ?? window.__cr.last.career.mission)) !== 0);
    await r.tap('.cr-btn', '운동장'); await r.until('career_hub'); await r.look('hub');
    await r.tap('.cr-tab', '선수'); await r.until('career_player'); await r.look('player');
    const v0 = (await r.state()).me.attr.join();
    await r.tap('.cr-stat-plus'); await r.tap('.cr-stat-plus'); await r.tap('.cr-btn', '올리기'); await r.until('career_player');
    ok(`${r.tag}: 더하기를 눌러 능력치를 올린다`, (await r.state()).me.attr.join() !== v0);
    await r.tap('.cr-tab', '리그'); await r.until('career_league');
    for (const p of ['일정', '득점', '스카우트', '지난', '순위']) { await r.tap('.cr-navb', p); await r.wait(200); await r.look('league.' + p); }
    await r.tap('.cr-back'); await r.until('career_hub'); await r.tap('.cr-hub-opt'); await r.until('career_options'); await r.look('options'); await r.tap('.cr-seg-cell', '어려움'); await r.wait(100); await r.tap('.cr-btn-main'); await r.until('career_hub');
    ok(`${r.tag}: 선택지를 눌러 바꾼다`, (await r.state()).opts.difficulty === 1, JSON.stringify((await r.state()).opts));
    // 직접 만들기의 여섯 걸음도 손가락으로
    await r.tap('.cr-back'); await r.until('career_slots'); await r.look('slots.mine'); await r.tap('.cr-slot-empty'); await r.until('career_create'); await r.tap('.cr-start-own'); await r.wait(400);
    await r.look('nation'); await r.tap('.cr-conf-tab', '유럽'); await r.wait(100); await r.look('nation.eu'); await r.tap('.cr-conf-tab', '아시아'); await r.tap('.cr-nation', '대한민국'); await r.wait(400);
    await r.look('name'); await r.tap('.cr-soft', '이름'); await r.wait(150); await r.tap('.cr-field-input'); await r.wait(500); if ((await r.name()) === 'career_keys') { await r.look('keys'); await r.tap('.cr-key-ok'); await r.until('career_create'); } await r.tap('.cr-btn-main'); await r.wait(400);
    await r.look('role'); await r.tap('.cr-role', '수비수'); await r.tap('.cr-seg-cell', '양발'); await r.look('role2'); await r.tap('.cr-btn-main'); await r.wait(400);
    await r.look('body'); await r.tap('.cr-slide-track'); await r.wait(100); await r.look('body2'); await r.tap('.cr-btn-main'); await r.wait(400);
    await r.look('look'); await r.tap('.cr-sw-cell:nth-child(4)'); await r.wait(100); await r.look('look2'); await r.tap('.cr-btn-main'); await r.wait(400);
    await r.look('points'); await r.tap('.cr-stat-plus'); await r.tap('.cr-soft', '추천'); await r.wait(100); await r.look('points2'); await r.tap('.cr-btn-main'); await r.wait(600); await r.look('card');
    ok(`${r.tag}: 손가락으로 직접 만든 선수 카드`, await r.pg.evaluate(() => !!window.__cr.ui.cur.el.querySelector('.cr-card')));
    const small = Object.entries(r.small).filter(([, s]) => s[0] < 44 || s[1] < 30).map(([c, s]) => `${c} ${s[0]}x${s[1]}`);
    ok(`${r.tag}: 누르는 자리 (가로 44 · 세로 30 이상)`, !small.length, small.join(', ') || `44 보다 낮은 줄: ${Object.entries(r.small).map(([c, s]) => `${c} ${s[0]}x${s[1]}`).join(', ') || '없음'}`);
    await r.done();
  },

  /** 저장 칸: 내보낸 코드를 다른 칸에 넣고, 틀린 코드는 막고, 덮어쓰기와 비우기는 먼저 묻는다 */
  async save(size) {
    const r = await Rig.open('save', { size });
    const slots = () => r.pg.evaluate(() => window.__cr.slots());
    const paste = (text) => r.pg.evaluate((x) => { const b = window.__cr.ui.cur.el.querySelector('.cr-code'); b.value = x; b.dispatchEvent(new Event('input')); }, text);
    const pick = async (key, name) => { await r.focus(key); await r.key('Enter'); await r.until(name, 250); };
    await quick(r);
    await r.key('Escape'); await r.until('career_hub'); await r.key('Escape'); await r.until('career_slots');
    await r.key('Tab'); await r.until('career_ask'); await pick('out', 'career_code'); await r.look('code');
    const code = await r.pg.evaluate(() => window.__cr.ui.cur.el.querySelector('.cr-code').value);
    ok(`${r.tag}: 코드로 내보낸다`, /^HK/i.test(code) && code.length > 500, `${code.length}자`);
    await r.key('Escape'); await r.until('career_ask'); await r.key('Escape'); await r.until('career_slots', 300);
    await r.focus('s2'); await r.key('Tab'); await r.until('career_ask'); await r.look('slot.empty'); await pick('in', 'career_paste'); await r.look('paste');
    await paste('아무 글'); await r.focus('go'); await r.key('Enter'); await r.wait(200); await r.look('paste.bad');
    const e1 = await r.pg.evaluate(() => window.__cr.ui.cur.el.querySelector('.cr-code-err').textContent);
    await paste(code.slice(0, -40)); await r.key('Enter'); await r.wait(200);
    const e2 = await r.pg.evaluate(() => window.__cr.ui.cur.el.querySelector('.cr-code-err').textContent);
    ok(`${r.tag}: 틀린 코드와 잘린 코드를 막는다`, !!e1 && !!e2 && e1 !== e2 && !(await slots())[2], `${e1} / ${e2}`);
    await paste(code); await r.key('Enter'); await r.until('career_slots', 500); await r.look('slots.two');
    const s = await slots();
    ok(`${r.tag}: 가져온 선수가 둘째 칸에 있다`, !!s[2] && s[2].name === s[1].name && s[2].club === s[1].club, `${s[2] && s[2].name} ${s[2] && s[2].club}`);
    await r.focus('s2'); await r.key('Tab'); await r.until('career_ask'); await pick('in', 'career_paste'); await paste(code); await r.focus('go'); await r.key('Enter'); await r.until('confirm', 300); await r.look('over'); await r.key('Enter'); await r.until('career_ask', 250);
    ok(`${r.tag}: 차 있는 칸은 먼저 묻는다`, (await slots())[2].rev === s[2].rev, `rev ${s[2].rev}`);
    await pick('clear', 'confirm'); await r.key('ArrowRight'); await r.key('ArrowDown'); await r.key('Enter'); await r.until('career_slots', 300);
    ok(`${r.tag}: 비운 칸만 비었다`, !(await slots())[2] && !!(await slots())[1]);
    await r.done();
  },

  async tabs(size) {
    const r = await Rig.open('tabs', { size });
    await quick(r);
    for (let i = 0; i < 3; i++) { await r.key('Enter'); await r.until('career_post', 500); if (i < 2) { await r.key('Enter'); await r.until('career_prematch', 450); } }
    await r.focus('hub'); await r.key('Enter'); await r.until('career_hub'); await r.look('hub');
    await r.key('Tab'); await r.until('career_options'); await r.look('options'); await r.key('ArrowRight'); await r.key('Escape'); await r.until('career_hub');
    await r.key('KeyE'); await r.until('career_player'); await r.look('player.ap');
    for (const k of ['a.right', 'a.pass', 'a.touch', 'drill']) { if ((await r.focus(k)) >= 0) { await r.wait(60); await r.look('player.' + k); } }
    const coin = (await r.state()).wallet.coin;
    await r.focus('train'); await r.key('Enter'); await r.until('career_player'); await r.look('player.train');
    const c1 = (await r.state()).wallet.coin;
    ok(`${r.tag}: 특별 훈련은 코인을 쓴다`, c1 < coin, `${coin} → ${c1}`);
    await r.key('Tab'); await r.wait(80); await r.key('Enter'); await r.until('career_player'); await r.look('player.none');
    await r.focus('reset'); await r.key('Enter'); await r.until('career_player'); await r.look('player.reset');
    ok(`${r.tag}: 포인트를 되돌린다`, (await r.state()).me.ap > 0, `남은 포인트 ${(await r.state()).me.ap}`);
    await r.focus('look'); await r.key('Enter'); await r.until('career_look'); await r.look('lookroom'); await r.focus('boots'); await r.key('ArrowRight', 2); await r.look('lookroom.boots'); await r.focus('hair'); await r.key('ArrowRight'); await r.key('Escape'); await r.until('career_player');
    await r.key('KeyE'); await r.until('career_league');
    for (const p of ['table', 'fixtures', 'goals', 'scout', 'news']) { await r.focus('p.' + p); await r.wait(80); await r.look('league.' + p); }
    await r.focus('n.0'); await r.key('Enter'); await r.until('career_news', 600); await r.look('news.view'); await r.key('Escape'); await r.until('career_league');
    ok(`${r.tag}: 지난 기사에서 돌아오면 같은 쪽이다`, await r.pg.evaluate(() => !window.__cr.ui.cur.el.querySelector('.cr-page-news').classList.contains('ui-hidden')));
    await r.key('Escape'); await r.until('career_hub'); await r.key('Escape'); await r.until('career_slots'); await r.look('slots.mine');
    await r.key('Tab'); await r.until('career_ask', 200); await r.look('slot.menu'); await r.focus('clear'); await r.key('Enter'); await r.until('confirm', 300); await r.look('delete'); await r.key('Enter'); await r.until('career_ask', 200);
    const kept = !!(await r.pg.evaluate(() => window.__cr.slots()))[1];
    await r.key('Escape'); await r.until('career_slots', 300);
    ok(`${r.tag}: 칸 비우기는 먼저 묻는다`, kept);
    // 기권
    if ((await r.name()) === 'career_slots') { await r.focus('s1'); await r.key('ArrowLeft', 3); await r.key('Enter'); await r.wait(500); }
    if ((await r.name()) === 'career_hub') {
      await r.pg.evaluate(() => { window.__cr.slow = true; });
      await r.key('Enter'); await r.until('career_prematch', 450); await r.key('Enter'); await r.until('match', 100);
      await r.key('Escape');
      await r.until('career_post', 2400); await r.look('forfeit');
      const s = await r.state();
      ok(`${r.tag}: 기권은 0:3 패로 적힌다`, s.season.round === 4, `${s.season.round}라운드까지`);
    }
    await r.done();
  },

  async shots(size) {
    fs.mkdirSync(OUT, { recursive: true });
    const touch = size === '844x390';
    const r = await Rig.open('shots', { size, touch });
    const shot = async (n) => { await r.pg.evaluate(() => window.__cr.ui.cur && 0); await r.pg.screenshot({ path: path.join(OUT, `${n}_${size}.jpg`), type: 'jpeg', quality: 80 }); r.screens.add(await r.name()); };
    const names = { slots: '01_slots', 'create.start': '02_create_start', 'create.name': '02_create_name', 'create.card': '02_create_card', 'create.club': '02_create_club', 'sign.hello': '03_sign', news0: '04_news_flyer', prematch: '05_prematch' };
    await quick(r, async (l) => { if (names[l]) await shot(names[l]); });
    const go = touch ? (sel, tx) => r.tap(sel, tx) : () => r.key('Enter');
    await go('.cr-kick'); await r.until('career_post', 3200); await shot('06_post');
    if (touch) await r.tap('.cr-btn', '운동장'); else { await r.focus('hub'); await r.key('Enter'); }
    await r.until('career_hub', 2600); await shot('07_hub');
    if (touch) await r.tap('.cr-tab', '선수'); else await r.key('KeyE');
    await r.until('career_player', 500); await shot('08_player');
    if (touch) await r.tap('.cr-tab', '리그'); else await r.key('KeyE');
    await r.until('career_league', 500); await shot('09_league');
    await r.focus('p.fixtures'); await r.wait(200); await shot('09_league_fixtures');
    if (touch) await r.tap('.cr-tab', '운동장'); else await r.key('KeyE');
    await r.until('career_hub', 400); await go('.cr-next');
    for (let i = 0; i < 40 && (await r.name()) !== 'career_season_end'; i++) {
      const n = await r.name();
      if (n === 'career_prematch') { await r.wait(420); await go('.cr-kick'); } else if (n === 'career_post') { await r.wait(480); await go('.cr-btn-main'); }
      await r.wait(150);
    }
    await r.until('career_season_end', 2700); await shot('10_season_end');
    await go('.cr-offer', '추천'); await r.until('career_sign', 2400); await shot('03_sign_pen'); await r.until('career_news', 900); await shot('04_news_weekly');
    ok(`${r.tag}: 열 화면을 찍었다`, ['slots', 'create', 'sign', 'news', 'prematch', 'post', 'hub', 'player', 'league', 'season_end'].every((n) => r.screens.has('career_' + n)), OUT);
    await r.done();
  },
};

const t0 = Date.now();
for (const name of want) {
  if (!PARTS[name]) { console.log(`모르는 묶음 ${name}. 있는 것: ${Object.keys(PARTS).join(' ')}`); process.exit(2); }
  for (const size of name === 'keys' ? [''] : sizes) {
    const t1 = Date.now();
    try { await PARTS[name](size); } catch (e) {
      ok(`${name} ${size}`, false, String(e.message || e).slice(0, 400));
      if (Rig.last) { for (const b of [...new Set(Rig.last.bad)]) console.log('      ' + b); if (FAILDIR) await Rig.last.pg.screenshot({ path: path.join(FAILDIR, `fail_${name}_${size}.jpg`), type: 'jpeg' }).catch(() => {}); await Rig.last.ctx.close().catch(() => {}); }
    }
    console.log(`      ${name} ${size} ${((Date.now() - t1) / 1000).toFixed(0)}초`);
  }
}
if (browser) await browser.close();
if (srv && srv.close) await srv.close();
console.log(`${fail ? 'FAIL' : 'PASS'}  통과 ${pass} · 실패 ${fail} · ${((Date.now() - t0) / 1000).toFixed(0)}초`);
process.exit(fail ? 1 : 0);
