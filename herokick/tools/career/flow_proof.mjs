// tools/career/flow_proof.mjs — 도전 모드의 화면 흐름을 시험대(harness.html)에서 끝까지 밟는 증명. 담당 tools.
//   node tools/career/flow_proof.mjs [묶음...] [--size 1280x720|844x390|1000x609|1000x755|all] [--out docs/img/career] [--fail 폴더] [--pics 폴더] [--zoom 1.3]
// 묶음 (저마다 1분 안팎. 이름 없이 부르면 shots 를 뺀 전부):
//   tries   상점의 '써 보기' 를 진짜 규칙으로: 기술 열둘과 첫 필살기 열둘이 30초 안에 나오는지 (브라우저 없음)
//   keys    화면 글자판의 한글 조합 · 화면 문장에 글꼴에 없는 글자가 있는지 (브라우저 없음)
//   start   빠른 시작: 타이틀에서 첫 킥오프까지 결정 10번 이하
//   season  한 시즌: 경기마다 결정 2번, 시즌 끝에서 4번, 이적 · 기사 · 다음 리그의 첫 경기
//   points  레벨이 오르면 '포인트 쓰기' 에 초점이 있고, 결정만 눌러도 나누고, 오른 값을 본 뒤 다음 경기로 간다. 빠른 시작은 자동으로 쓸지 한 번 묻는다
//   names   흔한 이름은 묻지 않고, 실제 선수와 같은 이름은 한 번만 묻는다. 시작한 뒤에 이름과 등 번호를 바꾼다
//   lost    요약(profile)이 사라지거나 깨져도, 선수 문서가 깨져도 칸이 비어 보이지 않는다
//   reopen  중간에 닫았다 열기: 허브 · 경기 도중 · 경기 직후 · 도장 직후
//   auto    누르지 않으면 서명도 기사도 넘어가지 않는다. 꾹 누르는 서명, 일찍 뗀 손, 급한 사람의 시간
//   manual  직접 만들기 여섯 걸음을 키보드로 (이름을 적고, 몸 · 외형 · 포인트를 바꾼다)
//   pad     패드 흉내로 시작부터 첫 경기 기록까지, 화면 글자판과 탭
//   touch   손가락으로 시작부터 첫 경기 기록까지, 탭 · 쪽 · 선택지, 누르는 자리의 크기
//   save    저장하기 · 불러오기: 저장 파일과 코드, 틀린 파일, 빈 칸 · 같은 선수 · 꽉 찬 칸, 되돌리기와 비우기
//   tabs    선수 · 리그 · 선택지 · 외형 · 칸 비우기의 모든 갈래
//   call    옛 저장(시험판 7, 권역 리그)을 연다: 새 리그 알림, 초대장과 두 답, 떡케이크 리그의 제안 · 서명 · 기사 · 첫 경기, 껐다 켜기
//   ladder  새 리그의 시즌 끝: 떡케이크에서 올라감 · 남음 · 내려감, 핫케이크의 우승과 목록의 모든 쪽
//   care    저장의 알림과 되살리기: 컵 · 메달의 알림은 한 번만 하나씩, 더 새로운 판의 저장은 읽기만, 규칙이 열지 못하는 저장은 시즌 시작의 사본으로
//   cup     골이야컵: 8강의 킥오프 뒤에 끄기, 이기고 지기, 이번 컵은 쉬기, 결승의 우승컵과 1면. 걸음마다 끄고 다시 열어 앞으로만 가는지
//   big     큰 경기의 둘레: 컵이 무엇인지와 상금, 다음 컵 상대와 다음 리그 경기, 맨 먼저 말하는 진출과 우승, 경기 앞의 걸린 것, 강해진 막대, 시즌 내내 보이는 약속
//   olds    (이름을 적어 부를 때만) 저장 견본 전부의 구단 · 리그 · 경기 앞 · 대진표 화면
//   skip    결과만 보기: 저장이 먼저, 끄고 열어도 같은 결과, 시즌에 두 번까지, 킥오프한 경기는 넘길 수 없다
//   award   시상식이 있는 시즌 끝과 없는 시즌 끝, 서명 앞에서 끄기
//   deal    계약의 약속과 카드: 고르고 꺼도 옛 팀이고 다시 펴면 같은 약속이다. 도장이 찍히면 고른 것이 저장되고, 다음 계약서에는 지난번 카드가 놓여 있다
//   days    말이 쌓이는 날(초대장 · 스페셜 · 감독님의 말씀 · 걸린 것 · 두 줄 이름)과 하늘 · 날씨가 다른 날마다 운동장과 경기 앞: 아무 말도 일정표를 덮지 않고, 문장 안에 글이 없는 열쇠가 없다
//   yard    훈련장으로 가는 길: 새 소식의 단추, 경기 뒤 구단 화면의 한 줄(받을 것이 남은 동안만). 그리고 1000x609 에서 진짜 게임(index.html)으로 한 종목을 끝내고,
//           기억이 아니라 이 기기의 저장소(localStorage)에 상이 적혔는지, 결과 화면에서 끄고 켜도 남는지, 같은 금을 두 번 주지 않는지
//   press   케이크 리그의 기자 회견: 답하기 전에 꺼도 계약은 남고, 답하면 기사에 적힌다 (OPEN_TIER 5 부터)
//   shop    상점: 처음 온 날의 모자, 첫 신발과 첫 문신을 사서 신고 붙이기(1분 안), 세 탭과 모든 자리, 후원 서명, 수업, 써 보기, 킥오프까지 두 번
//   reach   상점의 네 화면에서 키보드와 패드의 방향 · 어깨 단추 · Y 만으로 모든 칸에 닿는다
//   young   갓 시작한 선수의 상점(레벨 1): 잠긴 칸과 모자란 것이 말로 적힌다
//   news    경기 뒤의 크게 말하는 하나와 맨 아래 한 줄, 경기 앞의 두 줄 (그 경기 보고를 손으로 적어 넣는다)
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
const STRICT = args.includes('--strict') && args.splice(args.indexOf('--strict'), 1);      // 다른 묶음의 껍데기 때문에 건너뛴 것도 실패로 센다 (합친 뒤에는 언제나)
const PICS = opt('--pics', ''), ZOOM = opt('--zoom', '');                    // call · ladder 의 화면을 이 폴더에 남긴다. zoom = 기기의 글자 크기
const FAILDIR = opt('--fail', '');                    // 막히면 그때의 화면을 이 폴더에 남긴다
const OUT = path.resolve(ROOT, opt('--out', 'docs/img/career'));
const SIZES = { '1280x720': [1280, 720], '844x390': [844, 390], '1000x609': [1000, 609], '1000x755': [1000, 755] };      // 1000x609 · 1000x755 = 소유자의 접는 태블릿(접은 화면 · 펼친 화면)
const sizes = sizeArg === 'all' ? Object.keys(SIZES) : [sizeArg];
const ALL = ['keys', 'tries', 'start', 'season', 'points', 'names', 'lost', 'reopen', 'auto', 'manual', 'pad', 'touch', 'tabs', 'save', 'call', 'care', 'cup', 'big', 'days', 'yard', 'skip', 'award', 'deal', 'press', 'ladder', 'shop', 'reach', 'young', 'news'];
const want = args.length ? args : ALL;
const load = (p) => import(pathToFileURL(path.join(ROOT, p)).href);
const { OPEN_TIER } = await load('src/data/career/leagues.js');

let pass = 0; let fail = 0; let skipped = 0;
const ok = (name, good, detail = '') => { if (good) pass += 1; else fail += 1; console.log(`${good ? 'PASS' : 'FAIL'}  ${name}${detail === '' ? '' : '  ' + detail}`); return good; };
const skipOf = (name, why) => { if (STRICT) ok(name, false, why); else { skipped += 1; console.log(`SKIP  ${name}  ${why}`); } };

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
for (const [name, stem] of [['HK Title', 'cut-black'], ['HK UI', 'cut-text']]) {
  const at = (x) => cmapOf(path.join(ROOT, 'assets/fonts', `${stem}${x}.woff2`));
  FONTS[name] = new Set([...at(''), ...at('-more')]);      // -more = 이름의 드문 음절 (src/ui/rarefont.js)
}
const lacks = (font, text) => [...new Set([...text])].filter((c) => !/\s/.test(c) && !FONTS[font].has(c.codePointAt(0)));

// ── 브라우저 안에서 재는 것 ─────────────────────────────────────────────────────

/**
 * 기기의 글자 크기 설정을 흉내 낸다. 안드로이드의 앱 안 브라우저는 다 셈한 글자 크기에 k 를 곱해 그리고, em 으로 적은 다른 길이는 곱하기 전의 크기를 따른다.
 * core/textzoom.js 는 그 앞에서 k 로 나누어 둔다. 여기의 크롬은 곱하지 않으므로 재거나 찍는 동안만 글 마디를 k 배의 껍데기로 싼다: 고치지 않은 글자가 있으면 정말로 커진다. on = 싸기, 아니면 풀기.
 * 기기에서는 처음부터 이 크기로 짜이므로, 싸거나 푼 뒤에는 화면이 자리를 다시 재게 한다(resize): 그러지 않으면 자리가 모자랄 때 비키는 줄(구단 화면의 내 기록 …)이 작은 글자로 잰 채로 남는다
 */
function deviceZoom([k, on]) {
  if (!(k > 1)) return;
  for (const z of document.querySelectorAll('hk-z')) z.replaceWith(...z.childNodes);
  for (const i of document.querySelectorAll('input[data-z]')) { i.style.fontSize = i.dataset.z === '-' ? '' : i.dataset.z; delete i.dataset.z; }
  if (!on) { window.dispatchEvent(new Event('resize')); return; }
  const list = [], walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (walk.nextNode()) { const n = walk.currentNode, p = n.parentElement; if (p && n.textContent.trim() && !p.closest('svg, script, style, textarea, select, option')) list.push(n); }
  for (const n of list) { const z = document.createElement('hk-z'); z.style.fontSize = k * 100 + '%'; n.replaceWith(z); z.appendChild(n); }
  for (const i of document.querySelectorAll('input:not([type=file])')) { const v = parseFloat(getComputedStyle(i).fontSize) * k; i.dataset.z = i.style.fontSize || '-'; i.style.fontSize = v + 'px'; }
  window.dispatchEvent(new Event('resize'));
}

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
    const up = walk.currentNode.parentElement, p = up && up.tagName === 'HK-Z' ? up.parentElement : up;
    if (!s || !p || !p.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
    if (/^[a-z]+(\.[\w*]+)+$/i.test(s) || /(^|[^\w.])(career|[a-z]{2,}\.[a-z]\w*)\.[a-z]/i.test(s)) bad.push(`글이 없는 열쇠 "${s.slice(0, 40)}"`);
    const cs = getComputedStyle(p);
    add(cs.fontFamily.split(',')[0].replace(/["']/g, ''), s);
    if (p.closest('svg')) continue;
    if (cs.color === 'rgba(0, 0, 0, 0)') continue;
    const rg = document.createRange();
    rg.selectNodeContents(walk.currentNode);
    const rs = [...rg.getClientRects()].filter((r) => r.width > 0 && r.height > 0);
    if (!rs.length) continue;
    const r = { l: Math.min(...rs.map((x) => x.left)), r: Math.max(...rs.map((x) => x.right)), t: Math.min(...rs.map((x) => x.top)), b: Math.max(...rs.map((x) => x.bottom)) };
    const roll = p.closest('.k2-list-long, .dr-cards'), box = roll && roll.getBoundingClientRect();      // 굴러가는 목록: 지금 보이지 않는 줄은 재지 않는다 (그 줄은 굴려서 보일 때 잰다)
    if (box && ((r.t + r.b) / 2 < box.top || (r.t + r.b) / 2 > box.bottom)) continue;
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
  for (const i of root.querySelectorAll('input:not([type=file])')) { add(getComputedStyle(i).fontFamily.split(',')[0].replace(/["']/g, ''), i.value); if (i.scrollWidth > i.clientWidth + 2) bad.push(`적는 칸이 넘침 "${i.value}"`); }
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
    if (!n || !n.checkVisibility || !n.checkVisibility({ visibilityProperty: true, opacityProperty: true }) || n.classList.contains('k2-off')) continue;
    const q = n.getBoundingClientRect();
    if (!q.width) continue;
    const x = q.left + q.width / 2, y = q.top + q.height / 2, roll = n.closest('.k2-list-long'), box = roll && roll.getBoundingClientRect();
    if (box && (q.top < box.top - 2 || q.bottom > box.bottom + 2)) continue;      // 굴러가는 목록에서 지금 보이지 않는 줄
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
    await pg.addInitScript(() => { window.__toasts = []; window.__strikes = []; new MutationObserver((list) => { for (const m of list) for (const n of m.addedNodes) if (n.classList && n.classList.contains('cr-toast')) setTimeout(() => window.__toasts.push(n.textContent), 0); else if (n.classList && n.classList.contains('cr-strike')) setTimeout(() => window.__strikes.push(['em', 'b', 'span'].map((k) => (n.querySelector(k) || {}).textContent || '')), 0); }).observe(document, { childList: true, subtree: true }); });
    pg.on('console', (m) => { if (['error', 'warning'].includes(m.type())) this.bad.push(`콘솔 ${m.type()}: ${m.text().slice(0, 200)}`); });
    pg.on('pageerror', (e) => this.bad.push('예외 ' + String(e.stack || e).slice(0, 300)));
    pg.on('response', (r) => { if (r.status() >= 400) this.bad.push(`${r.status()} ${r.url()}`); });
    if (ZOOM && !/(^|&)textzoom=/.test(query)) query += '&textzoom=' + ZOOM;              // 글자를 키우고 재는 때에는 게임의 고치기도 늘 켠다 (앱에서처럼)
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
    // 시험판 11 의 소식 한 장(career_up)은 기다리는 화면 위에 뜬다: 글을 재고 단추 하나로 닫는다. 몇 장이 이어질 수 있다
    for (let i = 0; i < 9; i++) {
      try { await this.pg.waitForFunction((n) => window.__cr.ui.cur && (window.__cr.ui.cur.name === 'career_up' || (window.__cr.ui.cur.name === n && (n === 'match' || window.__cr.ui.cur.items.length > 0))), name, { timeout: 15000 }); } catch { throw new Error(`${this.tag}: ${name} 화면이 오지 않는다 (지금 ${await this.name()})`); }
      // 소식은 화면이 선 지 0.42초 뒤에 온다. 저장에 볼 소식(up.*)이 남은 판에서만 그만큼 기다려 본다
      const due = name !== 'career_up' && /^career_(hub|player|prematch)$/.test(name) && await this.pg.evaluate(() => { const s = window.__cr.state && window.__cr.state(); return !!s && !!s.gear && (s.gear.fresh.some((k) => k.startsWith('up.')) || (window.__cr.ui.cur.name === 'career_hub' && !s.gear.seen.includes('up.120'))); });      // 12.0 의 소식은 본 것을 gear.seen 에 적는다
      if (due) await this.pg.waitForFunction(() => window.__cr.ui.cur && window.__cr.ui.cur.name === 'career_up' && window.__cr.ui.cur.items.length > 0, null, { timeout: 900 }).catch(() => {}); else if (name !== 'career_up') await this.wait(120);
      if (name === 'career_up' || (await this.name()) !== 'career_up') break;
      await this.look('up' + i); await this.key('Enter'); await this.wait(260);
    }
    await this.wait(ms);
  }
  async key(k, n = 1, ms = 70) { for (let i = 0; i < n; i++) { await this.pg.keyboard.press(k); await this.wait(ms); } }
  async pad(b, n = 1) { for (let i = 0; i < n; i++) { await this.pg.evaluate((x) => window.__cr.pad(x), b); await this.wait(70); await this.pg.evaluate(() => window.__cr.pad(null)); await this.wait(70); } }
  /** 지금 화면의 큰 단추를 ms 동안 꾹 누른다 (결정 한 번으로 센다). how = 'pad' 면 패드로 */
  async hold(ms = 950, how = this.touch ? 'touch' : 'key') {
    if (how === 'key') { await this.pg.keyboard.down('Enter'); await this.wait(ms); await this.pg.keyboard.up('Enter'); }
    else if (how === 'pad') { await this.pg.evaluate(() => window.__cr.pad(0)); await this.wait(ms); await this.pg.evaluate(() => window.__cr.pad(null)); }
    else {
      const p = await this.pg.evaluate(() => { const b = window.__cr.ui.cur.el.querySelector('.cr-sign-ok, .cr-btn-main').getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2, id: 1 }; });
      const cdp = await this.ctx.newCDPSession(this.pg);
      this.taps += 1;
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [p] }); await this.wait(ms); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await cdp.detach();
    }
    await this.wait(60);
  }
  signed() { return this.pg.evaluate(() => !!window.__cr.ui.cur.el.querySelector('.cr-ink-done')); }
  /** 계약서에 꾹 눌러 서명하고 기사 앞까지. 결정 한 번 (기사로는 저절로 넘어간다) */
  async sign(each = async () => {}, how) { await this.until('career_sign', 900); await each('sign'); await this.hold(950, how); await this.wait(1100); await each('sign.hello'); await this.until('career_news', 700); }
  /** 고르기 줄 이름으로 초점을 옮긴다 */
  focus(key) { return this.pg.evaluate((k) => { const u = window.__cr.ui; const i = u.cur.items.findIndex((it) => it.key === k); if (i >= 0) u._focus(i, true); return i; }, key); }
  focused() { return this.pg.evaluate(() => { const u = window.__cr.ui; const it = u.cur.items[u.cur.focus]; return it ? it.key : null; }); }
  /** 경기 기록에서 다음으로. 초점이 '포인트 쓰기' 에 있으면 옆 단추로 옮긴다(옮기는 것은 결정이 아니다) → 옮겼는가 */
  async next() { const at = await this.focused(); if (at === 'spend') await this.focus('next'); await this.key('Enter'); return at === 'spend'; }
  /** 고르기 줄 이름으로 누른다: 손가락이면 그 칸의 가운데를, 글자판이면 초점을 옮겨 결정 → 있었는가 */
  async hit(key) {
    const p = await this.pg.evaluate((k) => { const it = window.__cr.ui.cur.items.find((x) => x.key === k); if (!it) return null; const b = it.el.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; }, key);
    if (!p) return false;
    if (this.touch) { this.taps += 1; await this.pg.touchscreen.tap(p[0], p[1]); await this.wait(120); } else { await this.focus(key); await this.key('Enter'); }
    return true;
  }
  async must(key) { if (!(await this.hit(key))) throw new Error(`${this.tag}: ${await this.name()} 에 칸이 없다 ${key} (${(await this.keys()).join(' ')})`); }
  keys() { return this.pg.evaluate(() => window.__cr.ui.cur.items.map((x) => x.key)); }
  /** 물음의 답을 누른다 (글자의 일부) */
  async answer(tx) {
    if (this.touch) return this.tapDialog(tx);
    const key = await this.pg.evaluate((x) => { const u = window.__cr.ui, i = u.cur.items.findIndex((it) => it.el.textContent.includes(x)); if (i >= 0) u._focus(i, true); return i; }, tx);
    if (key < 0) throw new Error(`${this.tag}: 답이 없다 ${tx}`);
    return this.key('Enter');
  }
  /** 바로 다음 경기의 결과를 정한다('W' 'L'): 결과 모델의 씨앗을 바꾸어 바라는 쪽이 나올 때까지 찾는다 */
  bend(want) {
    return this.pg.evaluate((w) => {
      window.__cr.hook = async (intent) => {
        const [B, R, M] = await Promise.all(['/tools/career/bot.mjs', '/src/career/rng.js', '/src/career/match.js'].map((p) => import(p))), pre = M.preview(window.__cr.stateOf(intent)), s0 = intent.config.seed;
        for (let i = 0; i < 3000; i++) { intent.config.seed = s0 + i; const x = B.playBot(intent, pre, 'normal', R.hashRng('bot', intent.config.seed)); if ((x.winner === 0 ? 'W' : x.winner === 1 ? 'L' : 'D') === w) return; }
      };
    }, want);
  }
  /** 지금 화면 위의 띠에 이 글이 있는가 / 뜰 때까지 기다린다 */
  /** 이 쪽에서 지금까지 떴던 띠의 글, 뜬 차례대로 */
  toasts() { return this.pg.evaluate(() => window.__toasts || []); }
  /** 이 쪽에서 지금까지 화면을 가로지른 띠 → [[위의 글, 큰 글, 작은 글] …] */
  strikes() { return this.pg.evaluate(() => window.__strikes || []); }
  // 띠는 2.5초만 선다. 11.1 은 소식이 두 장까지 이어져서, 장을 닫고 나면 띠가 이미 지나간 뒤다: 이 쪽에서 떴던 띠도 센다 ('조용하다' 는 확인은 그만큼 엄해진다)
  told(tx) { return this.pg.evaluate((x) => document.body.innerText.replace(/\s+/g, ' ').includes(x) || (window.__toasts || []).some((y) => y.replace(/\s+/g, ' ').includes(x)), tx); }
  async hears(tx, ms = 9000) { try { await this.pg.waitForFunction((x) => document.body.innerText.replace(/\s+/g, ' ').includes(x) || (window.__toasts || []).some((y) => y.replace(/\s+/g, ' ').includes(x)), tx, { timeout: ms, polling: 60 }); return true; } catch { return false; } }
  /** 저장소에 적힌 첫 칸의 문서 */
  async disk() { const x = await this.doc('career.1'), j = x ? JSON.parse(x) : null; return j && (j.doc || j); }      // 앉혀 놓은 저장은 봉투 없이 그대로다
  text() { return this.pg.evaluate(() => window.__cr.ui.cur.el.innerText); }
  doc(id, value) { return this.pg.evaluate(([i, v]) => { const k = 'herokick.doc.' + i; if (v === null) localStorage.removeItem(k); else if (v !== undefined) localStorage.setItem(k, v); return localStorage.getItem(k); }, [id, value]); }
  async tap(sel, text = null) {
    const p = await this.pg.evaluate(([s, tx]) => {
      const root = window.__cr.ui.cur.el;
      const n = [...root.querySelectorAll(s)].filter((x) => x.checkVisibility({ visibilityProperty: true }) && (!tx || x.textContent.includes(tx)))[0];
      if (!n) return null;
      if (n.closest('.k2-list-long')) n.scrollIntoView({ block: 'nearest' });      // 굴러가는 목록의 아래 줄: 손가락으로 굴린 것과 같다
      const r = n.getBoundingClientRect();
      return [r.left + r.width / 2, r.top + r.height / 2];
    }, [sel, text]);
    if (!p) throw new Error(`${this.tag}: 누를 것이 없다 ${sel} ${text || ''}`);
    this.taps += 1;
    await this.pg.touchscreen.tap(p[0], p[1]);
    await this.wait(80);
  }
  /** 물음의 '예' 를 손가락으로 */
  async tapDialog(tx = null) {
    const p = await this.pg.evaluate((x) => { const n = [...window.__cr.ui.cur.el.querySelectorAll('.k2-dlg .k2-cell')].filter((b) => (x ? b.textContent.includes(x) : true)).at(-1); if (!n) return null; const r = n.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2, n.textContent]; }, tx);
    if (!p) throw new Error(`${this.tag}: 물음이 없다`);
    this.taps += 1; await this.pg.touchscreen.tap(p[0], p[1]); await this.wait(80); return p[2];
  }
  /** 지금 화면을 잰다. 같은 이름표는 한 번만 */
  /** 화면을 가로지르는 큰 띠(크게 말하는 것 하나)가 지나갈 때까지. 그 1 ~ 2초 동안은 뒤의 글과 겹치는 것이 맞다 */
  calm() { return this.pg.waitForFunction(() => !document.querySelector('.cr-strike, [class*="cr-post-"] .cr-wait') && !document.getAnimations().some((a) => a.playState === 'running' && a.effect && a.effect.getComputedTiming().endTime < 5000), null, { timeout: 6000, polling: 100 }).catch(() => {}); }
  async look(label) {
    if (this.seen.has(label)) return;
    this.seen.add(label);
    await this.pg.evaluate(deviceZoom, [Number(ZOOM), true]);
    const r = await this.pg.evaluate(auditPage);
    this.screens.add(await this.name());
    for (const b of r.bad) this.bad.push(`[${label}] ${b}`);
    for (const [f, s] of Object.entries(r.chars)) { const m = FONTS[f] ? lacks(f, s) : ['(' + f + ')']; if (m.length) this.bad.push(`[${label}] ${f} 에 없는 글자 ${m.join(' ')}`); }
    await this.pg.evaluate(deviceZoom, [Number(ZOOM), false]);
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
  await r.until('menu', r.touch ? 450 : 100); await go('button');       // 손가락: 두 화면의 단추가 같은 자리다. 0.42초 안에 다시 누른 것은 두 번 두드린 것으로 보고 버린다 (blades.js echo)
  await r.until('career_slots'); await each('slots'); await go('.cr-slot');
  await r.until('career_create'); await each('create.start');
  if (!r.touch) await r.key('ArrowRight');
  await go('.cr-pre');
  await r.wait(450); await each('create.name'); await go('.cr-btn-main');
  await r.wait(600); await each('create.card'); await go('.cr-btn-main');
  await r.wait(450); await each('create.club'); await go('.cr-clubcard');
  await r.sign(each); await each('news0'); await go('.cr-btn-main');
  await r.until('career_prematch', 700); await each('prematch');
}

/** 저장 하나를 첫 칸에 앉힌다 (요약은 지운다: 게임이 문서를 보고 다시 적는다) */
async function seat(r, doc) {
  const { seal } = await load('src/core/store_code.js');
  await r.doc('profile', null); await r.doc('career.1', JSON.stringify(seal('career.1', doc, 1, 1, 1766700000))); await r.page();
}
const readSaves = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, 'tools/career/saves', f + '.json'), 'utf8'));
/** 훈련장의 상이 정말로 기기에 적히는가 (판정 SAVE-1): 경기 중에는 저장이 멈춰 있어, 기억만 보면 언제나 맞는 것처럼 보였다. 진짜 게임을 켜고 저장소를 읽는다 */
async function yardDisk(size) {
  await env();
  const GOLD = (await load('src/data/career/career_balance.js')).CB.hand.drills.d_aim.medal[2] + 10;      // 과녁 슛의 금을 막 넘긴 점수 (메달의 값은 다시 잴 때마다 바뀐다)
  const { seal } = await load('src/core/store_code.js'), { chromium } = createRequire(import.meta.url)('playwright'), [width, height] = SIZES[size], tag = `yard 진짜 게임 ${size}`, bad = [], base = srv.url.replace(/\/$/, '');
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] }), ctx = await b.newContext({ viewport: { width, height }, hasTouch: true, isMobile: true });
  let pg = null;
  const boot = async (q) => { if (pg) await pg.close(); pg = await ctx.newPage(); pg.on('console', (m) => { if (m.type() === 'error') bad.push(m.text().slice(0, 200)); }); pg.on('pageerror', (e) => bad.push(String(e.stack || e).slice(0, 300))); await pg.goto(`${base}/?quality=low&seed=7${ZOOM ? '&textzoom=' + ZOOM : ''}&${q}`); await pg.waitForFunction(() => window.__hk && document.documentElement.dataset.hk === 'ready', null, { timeout: 120000 }); };
  const until = async (name, rest = 700) => { await pg.waitForFunction((n) => { const c = window.__hk.ctx.ui.cur; return c && n.includes(c.name) && c.items.length; }, [].concat(name), { timeout: 240000 }); await pg.waitForTimeout(rest); return pg.evaluate(() => window.__hk.ctx.ui.cur.name); };
  const tap = async (sel, tx = '') => { const p = await pg.evaluate(([s, x]) => { const e = [...window.__hk.ctx.ui.cur.el.querySelectorAll(s)].filter((n) => n.checkVisibility() && n.textContent.includes(x)).at(x ? -1 : 0); if (!e) return null; const q = e.getBoundingClientRect(); return [q.left + q.width / 2, q.top + q.height / 2]; }, [sel, tx]); if (!p) throw new Error(`${tag}: 누를 것이 없다 ${sel} ${tx}`); await pg.touchscreen.tap(...p); await pg.waitForTimeout(500); };
  const small = (s) => s && JSON.stringify({ coin: s.wallet.coin, best: s.train.best, rec: s.train.rec, hand: s.train.hand, gauge: s.me.gauge, attr: s.me.attr });
  const disk = async () => small(await pg.evaluate(() => { const x = localStorage.getItem('herokick.doc.career.1'); return x ? JSON.parse(x).doc : null; })), mem = async () => small(await pg.evaluate(async () => { const s = (await import('/src/ui/career.js')).careerState(window.__hk.ctx); return s && JSON.parse(JSON.stringify(s)); }));
  const open = async () => { await boot('screen=career'); await until('career_slots', 900); await tap('.cr-slot'); return until(['career_hub', 'career_up'], 1200); };
  const play = async (score) => {
    await tap('.dr-card'); const run = (k, v) => pg.waitForFunction(([a, x]) => { const d = window.__hk.ctx.ui.drill; return d && d.run && d.run[a] === x; }, [k, v], { timeout: 240000 });
    await run('status', 'live'); await pg.evaluate((v) => { const r = window.__hk.ctx.ui.drill.run; r.score = v; r.left = 2; }, score); await run('status', 'over'); await until('drill_result', 1500);
  };
  try {
    await boot('screen=menu'); await until('menu');
    await pg.evaluate((x) => { localStorage.clear(); localStorage.setItem('herokick.doc.career.1', x); }, JSON.stringify({ v: 1, doc: seal('career.1', readSaves('t7').MF_mid, 1, 1, 1766700000) }));
    ok(`${tag}: 새 소식이 뜬다`, (await open()) === 'career_up');
    if (!(await pg.evaluate(() => window.__hk.ctx.ui.cur.items.some((i) => i.key === 'yard')))) { for (let i = 0; i < 3 && (await until(['career_hub', 'career_up'], 700)) === 'career_up'; i++) await tap('button', '확인'); await tap('.cr-tab', '선수'); ok(`${tag}: 선수 탭을 처음 열면 훈련장 소식이 뜬다`, (await until(['career_player', 'career_up'], 1200)) === 'career_up'); }      // 11.1: 구단 화면은 11.1 의 장이 먼저다 (GROW_SPEC 8.7)
    await tap('button', '훈련장 가기'); await until('career_drill', 900); const was = JSON.parse(await disk());
    await play(GOLD); const a = await disk(), m = await mem(), now = JSON.parse(a);
    ok(`${tag}: 결과 화면이 뜬 때 상이 이미 기기에 적혀 있다`, a === m && now.best.d_aim === 3 && now.coin === was.coin + 30 && now.hand === 30, `저장소 ${a}`); if (a !== m) console.log(`      기억   ${m}`);
    if (PICS) await pg.screenshot({ path: path.join(PICS, `yard_${size}_real_result.jpg`), type: 'jpeg', quality: 78 });
    ok(`${tag}: 결과 화면에서 끄고 켜도 그대로다`, (await open()) === 'career_hub' && (await disk()) === a && (await mem()) === a, `저장소 ${await disk()}`);
    ok(`${tag}: 다 받은 날의 구단 화면에는 훈련장 줄이 없다`, !(await pg.evaluate(() => window.__hk.ctx.ui.cur.items.some((i) => i.key === 'yard'))));
    await tap('.cr-tab', '선수'); await until(['career_player', 'career_up'], 900); await tap('button', '훈련장'); await until('career_drill', 900); await play(GOLD);
    ok(`${tag}: 같은 금은 두 번 주지 않는다`, (await disk()) === a, `저장소 ${await disk()}`);
    await tap('button', '훈련장으로'); await until('career_drill', 900); await play(GOLD + 50); const c = JSON.parse(await disk());
    ok(`${tag}: 새 기록은 다시 적힌다`, c.rec.d_aim === GOLD + 50 && c.coin === now.coin && (await disk()) === (await mem()), `저장소 ${await disk()}`);
    await tap('button', '훈련장으로'); await until('career_drill', 900); ok(`${tag}: 훈련장으로 돌아와도 기억과 저장소가 같다`, (await disk()) === (await mem()));
    ok(`${tag}: 콘솔 오류 0`, !bad.length, [...new Set(bad)].join(' | '));
  } finally { await b.close(); }
}
const picOf = (r, part, size) => async (name) => { if (!PICS) return; fs.mkdirSync(PICS, { recursive: true }); await r.pg.evaluate(deviceZoom, [Number(ZOOM), true]); await r.pg.screenshot({ path: path.join(PICS, `${part}_${size}${ZOOM ? 'z' : ''}_${name}.jpg`), type: 'jpeg', quality: 78 }); await r.pg.evaluate(deviceZoom, [Number(ZOOM), false]); };
/** 새 리그의 여러 때: 떡케이크의 도중 · 승격 · 잔류 · 강등, 핫케이크의 도중 · 우승 (결과 모델로 뛴다. 늘 같다) */
async function ladderDocs() {
  const [S, M, T, SE, R, GR, bot] = await Promise.all(['src/career/state.js', 'src/career/match.js', 'src/career/transfer.js', 'src/career/season.js', 'src/career/rng.js', 'src/career/growth.js', 'tools/career/bot.mjs'].map(load));
  const saves = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools/career/saves/t7.json'), 'utf8')), out = {};
  const year = (s, skill, r, stop = 99) => { while (!SE.seasonOver(s) && s.season.round < stop) { const pre = M.preview(s), k = M.kickoff(s); s = M.applySummary(k.state, bot.playBot(k.intent, pre, skill, r), k.intent.context.career).state; if (s.me.ap > 0) s = GR.spendAp(s, GR.recommendAp(s)).state; } return s; };
  const into = (s, tier) => T.acceptOffer(s, s.season.end.offers.findIndex((o) => o.tier === tier)).state;
  const t2 = into(S.migrate(saves.FW_end).doc, 2);
  out.t2_mid = year(t2, 'normal', R.hashRng('l', 1), 4);
  const find = (from, skill, want, key) => { for (let i = 0; i < 400; i++) { const s = year(from, skill, R.hashRng(key, i)); if (want(s.season.end, s)) return s; } throw new Error('no ' + key); };
  out.t2_up = find(t2, 'good', (e) => e.champ, 'up');
  out.t2_stay = find(t2, 'normal', (e) => e.rank === 4 && !e.offers.some((o) => o.tier > 2), 'stay');
  out.t2_down = find(t2, 'weak', (e, s) => e.rank === s.leagues[SE.myLeague(s).id].clubs.length, 'down');
  const t3 = into(out.t2_up, 3);
  out.t3_mid = year(t3, 'normal', R.hashRng('l', 2), 3);
  out.t3_champ = find(t3, 'good', (e) => e.champ, 'top');
  if (OPEN_TIER > 3) {                                              // 컵케이크 리그 (10.1): 한가운데 · 남음 · 내려감 · 우승
    const t4 = into(out.t3_champ, 4);
    out.t4_mid = year(t4, 'normal', R.hashRng('l', 3), 5);
    out.t4_stay = find(t4, 'normal', (e) => e.rank > 3 && e.rank < 8 && !e.offers.some((o) => o.tier !== 4), 'stay4');
    out.t4_down = find(t4, 'weak', (e, s) => e.rank === s.leagues[SE.myLeague(s).id].clubs.length, 'down4');
    out.t4_champ = find(t4, 'good', (e) => e.champ, 'top4');
  }
  if (OPEN_TIER > 4) {                                              // 케이크 리그 (10.2): 맨 위라 올라갈 곳이 없다
    const t5 = into(out.t4_champ, 5);
    out.t5_mid = year(t5, 'normal', R.hashRng('l', 4), 7);
    out.t5_stay = find(t5, 'normal', (e) => e.rank > 3 && e.rank < 8, 'stay5');
    out.t5_down = find(t5, 'weak', (e, s) => e.rank === s.leagues[SE.myLeague(s).id].clubs.length, 'down5');
    out.t5_champ = find(t5, 'good', (e) => e.champ, 'top5');
  }
  return out;
}

/** 저장소에 앉힐 글 (겉봉과 확인 값까지) */
async function careDocs() { const { seal } = await load('src/core/store_code.js'); return { sealed: (d) => JSON.stringify(seal('career.1', JSON.parse(JSON.stringify(d)), 1, 1, 1766700000)) }; }
const RULES = ['src/career/state.js', 'src/career/book.js', 'src/career/match.js', 'src/career/transfer.js', 'src/career/season.js', 'src/career/cup.js', 'src/career/stake.js', 'src/career/rng.js', 'tools/career/bot.mjs', 'src/data/career/leagues.js'];
/** 규칙과 결과 모델로 한 경기. beat = 이기거나(true) 지게(false) 고친다. 정하지 않으면 나온 대로 */
async function rules() {
  const G = Object.assign({}, ...(await Promise.all(RULES.map(load))).reverse());
  await (await load('src/data/index.js')).loadData();
  G.one = (s, skill, r, beat) => {
    const pre = G.preview(s), k = G.kickoff(s); let x = null;
    for (let i = 0; i < 4000; i++) { x = G.playBot(k.intent, pre, skill, r); if (beat === undefined || x.winner === (beat ? 0 : 1)) break; }
    return G.applySummary(k.state, x, k.intent.context.career).state;
  };
  return G;
}
const T9 = () => JSON.parse(fs.readFileSync(path.join(ROOT, 'tools/career/saves/t9.json'), 'utf8'));
/** 골이야컵의 두 때: 8강 앞과 결승 앞 (컵은 모두 이기고 리그는 나온 대로). 대진이 껍데기면 null */
async function cupDocs() {
  const G = await rules();
  let s = G.migrate(T9().T2_r2).doc;
  if (!s.season.cup) return null;
  const quarter = s, r = G.hashRng('flow.cup');
  for (let i = 0; i < 12; i++) { const d = G.dayOf(s); if (!d || (d.kind === 'cup' && d.stage === 2)) break; s = G.one(s, 'normal', r, d.kind === 'cup' ? true : undefined); }
  // 왼쪽 기둥이 가장 긴 컵의 날: 이번 시즌에 이미 진 상대를 컵에서 다시 만난다 (지난 기록 한 줄이 두 줄로 접힌다)
  let tight = null;
  for (let i = 0, best = 0; i < 40; i++) {
    const q = G.hashRng('flow.cup.tight', i); let x = quarter;
    for (let k = 0; k < 9 && !G.seasonOver(x); k++) {
      const d = G.dayOf(x); if (!d) break;
      if (d.kind === 'cup' && d.stage > 0) { const v = G.bookOf(x).vs(G.preview(x).opp), n = v ? (v.last.res === 'L' ? 60 : 20) + (['trick', 'counter'].includes(G.preview(x).foeStyle) ? 5 : 0) : 0; if (n > best) { best = n; tight = x; } }
      x = G.one(x, 'weak', q, d.kind === 'cup' ? true : undefined);
    }
  }
  return { quarter, final: s, tight };
}
/** 큰 경기의 둘레: 8강(우리 리그의 상대) · 결승(이기고 나면 마지막 라운드가 우승을 정한다) · 마지막 라운드의 말이 가장 긴 날과 잔류가 걸린 날 */
async function bigDocs() {
  const G = await rules(), quarter = G.migrate(T9().T2_r2).doc, out = { quarter, final: null, need: null, safe: null, sp: null }; let above = null;
  for (let i = 0; i < 400 && !(out.final && out.need && out.safe && out.sp); i++) {
    const r = G.hashRng('flow.big', i); let s = quarter;
    while (!G.seasonOver(s)) {
      const d = G.dayOf(s), k = G.stakeOf(s), was = s;
      if (d.kind === 'league' && k && k.id === 'title.need') out.need = out.need || s;
      if (d.kind === 'league' && k && k.id === 'safe') out.safe = out.safe || s;
      if (d.kind === 'league' && G.heavy(k) && s.quest.on) out.sp = out.sp || s;
      s = G.one(s, i % 3 ? 'normal' : 'weak', r, d.kind === 'cup' ? i % 3 > 0 : undefined);
      if (d.kind === 'cup' && d.stage === 2 && s.season.cup.end === 'win' && (G.stakeOf(s) || {}).id === 'title.win') { if (d.lid === G.myLeague(s).id) out.final = out.final || was; else above = above || was; }
    }
  }
  out.final = out.final || above;                                  // 우리 리그의 상대를 먼저. 컵케이크 리그가 열린 판에서는 이 시즌의 결승에 언제나 윗리그의 구단이 온다
  return out;
}
/**
 * 운동장과 경기 앞에 말이 쌓이는 날들 → [[이름, 저장]]. 리그마다 초대장(call) · 스페셜(sp) · 감독님의 말씀(tip) · 걸린 것(stake) · 이름이 두 줄인 상대(two)가 서로 다르게 겹치는 날을 하나씩,
 * 그리고 컵케이크 리그부터는 하늘 · 날씨 · 홈과 원정이 서로 다른 날을 하나씩. 결과 모델로 뛰어 찾는다. 늘 같다
 */
async function crowdDays() {
  const G = await rules(), out = new Map(), { clubLines } = await load('src/data/career/leagues.js'), T1 = Object.assign({}, ...['t101', 't102'].slice(0, Math.max(0, OPEN_TIER - 3)).map((f) => JSON.parse(fs.readFileSync(path.join(ROOT, `tools/career/saves/${f}.json`), 'utf8')))), from = { ...T1, ...T9() };      // 시험판 9 의 저장이 먼저: 새 리그가 열린 판에서 처음 여는 날이라 초대장이 온다
  const put = (s) => {
    const p = G.preview(s), t = s.club.tier, d = G.dayOf(s), v = p.stage || {}, seen = [s.call && 'call', p.special && 'sp', s.season.tip && 'tip', G.stakeOf(s) && 'stake'].filter(Boolean);
    const ids = [seen.length > 1 && `T${t}.${seen.join('+')}${clubLines(G.getClub(p.opp))[1] ? '.two' : ''}`, t > 3 && `T${t}.${[v.sky || 'day', v.air || 'clear', d.kind === 'cup' ? 'cup' + d.stage : p.home ? 'home' : 'away'].join('.')}`];
    for (const id of ids) if (id && !out.has(id)) out.set(id, s);
  };
  for (const k of ['T2_call', 'T2_r2', 'T3_r2', 'T3_r3', 'DF_T3', ...['T4_r0', 'T4_r3', 'T4_r5', 'DF_T4', 'GK_T4', 'T5_r0', 'T5_r2', 'T5_r5', 'T5_r8', 'DF_T5', 'GK_T5'].filter((x) => T1[x])]) for (let i = 0; i < 24; i++) {
    const r = G.hashRng('flow.crowd', k, i); let s = G.migrate(from[k]).doc;
    for (let n = 0; n < 16 && !G.seasonOver(s); n++) { put(s); s = G.one(s, i % 2 ? 'weak' : 'normal', r, G.dayOf(s).kind === 'cup' ? i % 4 > 0 : undefined); }
  }
  return [...out].sort(([a], [b]) => (a < b ? -1 : 1));
}
/** 시즌의 마지막 경기 앞: 이기면 상을 받는 저장과, 져서 상이 없는 저장. 상의 셈이 껍데기면 has 는 null */
async function awardDocs() {
  const G = await rules(), out = { has: null, none: null }, last = (s) => s.season.round === G.roundCount(s) - 1 && G.dayOf(s) && G.dayOf(s).kind === 'league';
  for (let i = 0; i < 60 && !(out.has && out.none); i++) {
    const r = G.hashRng('flow.award', i), good = i % 2 === 0;
    let s = G.migrate(T9().T2_r3).doc;
    while (!last(s) && !G.seasonOver(s)) s = G.one(s, good ? 'good' : 'weak', r);
    const e = G.one(s, 'normal', G.hashRng('flow.award.end', i), good).season.end;
    if ((e.awards || []).length && good) out.has = out.has || s; else if (!(e.awards || []).length && !good) out.none = out.none || s;
  }
  return out;
}
/** 이 단계의 제안을 든 시즌 끝 (press 는 케이크, deal 은 컵케이크나 핫케이크). 그 리그가 닫혀 있으면 null */
async function offerDoc(tier) {
  const G = await rules();
  if (G.OPEN_TIER < tier) return null;
  const r = G.hashRng('flow.press'); let s = G.migrate(T9().T3_end_champ).doc;
  for (let i = 0; i < 400; i++) {
    if (G.seasonOver(s)) { const o = s.season.end.offers, at = o.findIndex((x) => x.tier === tier); if (at >= 0) return s; const up = o.findIndex((x) => x.tier === Math.max(...o.map((y) => y.tier))); s = G.acceptOffer(s, up).state; }
    s = G.one(s, 'good', r, G.dayOf(s).kind === 'cup' ? undefined : true);
  }
  return null;
}

/** 상점을 볼 저장: 시험판 7 의 진짜 저장을 이 판으로 읽은 것. 소유자의 자리(권역 리그 · 레벨 11 · 644 코인)에 가깝게 */
async function shopDoc(name = 'FW_mid', more = null) {
  await (await load('src/data/index.js')).loadData();
  const S = await load('src/career/state.js'), d = S.migrate(JSON.parse(fs.readFileSync(path.join(ROOT, 'tools/career/saves/t7.json'), 'utf8'))[name]).doc;
  if (name === 'FW_mid') { d.me.lv = 11; d.wallet.coin = 644; }
  if (more) more(d);
  return d;
}
/** 메뉴 → 저장 칸 → 운동장 */
async function toHub(r) {
  const go = r.touch ? (sel) => r.tap(sel) : () => r.key('Enter');
  await r.until('title', 100); await go('button'); await r.until('menu', r.touch ? 450 : 100); await go('button');
  await r.until('career_slots'); await go('.cr-slot'); await r.until('career_hub', 700);
}
/** 누르거나(손가락) 초점을 옮겨 결정한다(글자판) */
const press = async (r, key, sel, tx = null) => { if (r.touch) return r.tap(sel, tx); const i = await r.focus(key); if (i < 0) throw new Error(`${r.tag}: 칸이 없다 ${key} (${(await r.pg.evaluate(() => window.__cr.ui.cur.items.map((x) => x.key))).join(' ')})`); return /^[schp]\./.test(key) ? r.wait(60) : r.key('Enter'); };      // 자리와 이름표는 초점이 오면 골라진다

/** 두 번 두드린 손가락: 낀 필살기와 기술은 빠지지 않는다. 비우기는 따로 선 작은 단추로만, 포인트를 되돌리는 것은 한 번 물은 뒤에만 한다 */
async function twice(r, pic) {
  const A = await load('src/career/ability.js'), { getSpecial } = await load('src/data/index.js'), { SHIP } = await load('src/data/career/loop.js');
  const LAST = SHIP.third ? 'third' : 'second', row = `.cr-st-row:nth-child(${SHIP.third ? 3 : 2})`, SLOT = [['first', 'at'], ['second', 'at2'], ['third', 'at3']].slice(0, SHIP.third ? 3 : 2);      // 끝 칸: 셋째를 잠근 판에서는 둘째
  const doc = await shopDoc('FW_mid', (d) => {
    d.gear.first = true; d.gear.fresh = []; d.me.lv = 30; d.me.freeReset = true; d.teach.done = SHIP.third ? ['T21', 'T23'] : ['T21'];
    d.me.sp = { slots: {}, known: {} };
    for (const [slot, at] of SLOT) { const { id } = A.spChoices(d, slot)[0]; d.me.sp.slots[slot] = id; d.me.sp.slots[at] = 1; d.me.sp.known[id.split('@')[0]] = slot === LAST ? 29 : 6; }      // 이 저장이 배울 수 있는 것으로
    d.me.abil.own.ab_step = [1, 0]; d.me.abil.wear.drib = 'ab_step';
  });
  const main = () => r.pg.evaluate(() => { const b = window.__cr.ui.cur.main || window.__cr.ui.cur.items.find((x) => x.key === 'act'), q = b.el.getBoundingClientRect(); return { x: q.left + q.width / 2, y: q.top + q.height / 2, tx: b.el.innerText.trim(), off: !!b.disabled }; });
  const two = async (gap) => { const p = await main(); await r.pg.touchscreen.tap(p.x, p.y); await r.wait(gap); await r.pg.touchscreen.tap(p.x, p.y); await r.wait(500); };
  const third = async () => (await r.state()).me.sp.slots[LAST] || '', abil = async () => { await r.tap('.cr-ab-cells .cr-st-slot', '필살기'); await r.wait(200); };
  await seat(r, doc); await toHub(r); await r.tap('.cr-hub-shop'); await r.until('career_gear', 500); await r.tap('.cr-tab', '기술'); await r.until('career_abil', 500); await abil();
  const kept = [];
  for (const gap of [160, 800]) { if (!(await r.keys()).includes('i.' + LAST)) { await r.tap('.cr-back'); await r.wait(250); } await r.tap(row); await r.wait(150); await two(gap); kept.push(await third()); }
  const at = await main();
  ok(`${r.tag}: '다른 필살기 보기' 를 두 번 두드려도 칸이 비지 않는다`, kept.every((x) => x === doc.me.sp.slots[LAST]) && at.off && at.tx === '쓰는 중', `${kept.join(' ')} / ${at.tx}`);
  await r.look('twice.worn'); await pic('14_worn'); await r.tap('.k2-sub', '이 칸 비우기'); await r.wait(300);
  ok(`${r.tag}: 비우기는 따로 선 작은 단추가 한다. 배운 것은 잊지 않는다`, (await third()) === '' && (await r.state()).me.sp.known[doc.me.sp.slots[LAST].split('@')[0]] === 29);
  await r.tap(row); await r.wait(100); await r.tap('.cr-btn-main'); await r.wait(300); await r.tap('.cr-st-row', getSpecial(doc.me.sp.slots[LAST]).name); await r.wait(150); await two(160);
  ok(`${r.tag}: '이 필살기로' 를 두 번 두드려도 낀 채로 있다`, (await third()) === doc.me.sp.slots[LAST], (await main()).tx);
  await r.tap('.cr-ab-cells .cr-st-slot', '드리블'); await r.wait(200); await r.tap('.k2-sub', '빼 두기'); await r.wait(200); const bare = (await r.state()).me.abil.wear.drib; await two(160);
  ok(`${r.tag}: 기술도 빼는 단추가 따로 서고, '고르기' 를 두 번 두드려도 낀 채로 있다`, !bare && (await r.state()).me.abil.wear.drib === 'ab_step', (await main()).tx);
  // 되돌려받기는 무료여도 먼저 묻는다
  await r.tap('.cr-back'); await r.until('career_hub', 500); await r.tap('.cr-tab', '선수'); await r.until('career_player', 500);
  const s0 = await r.state(), n = s0.me.apUsed.reduce((a, b) => a + b, 0); await r.tap('.k2-sub', '되돌려받기'); await r.until('confirm', 300); await r.look('twice.ask'); await pic('15_back');
  ok(`${r.tag}: 되돌려받기는 몇 개가 돌아오는지 말하고 먼저 묻는다`, (await r.text()).includes(`포인트 ${n}개`) && (await r.state()).me.ap === s0.me.ap);
  await r.tapDialog('다음에'); await r.until('career_player', 300); const s1 = await r.state(); await r.tap('.k2-sub', '되돌려받기'); await r.until('confirm', 300); await r.tapDialog('되돌려받기'); await r.until('career_player', 500);
  ok(`${r.tag}: 그만두면 그대로이고, 답한 뒤에만 모두 돌아온다`, s1.me.ap === s0.me.ap && (await r.state()).me.ap === s0.me.ap + n, `${n}개`);
  // 29번 쓴 필살기를 한 번 더 쓴 경기: 4단계가 되고, 결과 화면이 내 구호를 알린다
  await r.pg.evaluate((k) => { window.__kind = k; }, getSpecial(doc.me.sp.slots[LAST]).kind);
  await r.pg.evaluate(() => { let v = null; Object.defineProperty(window.__cr, 'last', { get: () => v, set: (x) => { x.summary.spBy = { [window.__kind]: 1 }; v = x; } }); });
  await r.tap('.cr-back'); await r.until('career_hub', 700); await r.tap('.cr-next'); await r.until('career_prematch', 700); await r.tap('.cr-kick'); await r.until('career_post', 2600); await r.look('twice.post'); await pic('16_cry');
  ok(`${r.tag}: 필살기가 4단계에 오른 경기의 결과 화면이 내 구호를 알린다`, (await r.text()).replace(/\s+/g, ' ').includes(`${getSpecial(doc.me.sp.slots[LAST]).name} 필살기가 4단계가 되었습니다. 기술 화면에서 내 구호를 골라 보세요.`));
  // 수업을 마치고 받을 필살기: 0.6초 사이로 세 번 두드려도 고르기 전에 첫 줄의 것을 받지 않는다. 기다렸다가 고르면 바로 받는다
  const gift = structuredClone(doc), kind = doc.me.sp.slots[LAST].split('@')[0]; delete gift.me.sp.slots[LAST]; delete gift.me.sp.slots[SLOT.at(-1)[1]]; delete gift.me.sp.known[kind];
  await seat(r, gift); await toHub(r); const card = (await r.text()).includes('필살기 고르기'); await r.tap('.cr-hub-shop'); await r.until('career_abil', 500);
  ok(`${r.tag}: 받을 필살기가 있으면 상점 카드가 '필살기 고르기' 라고 말하고 바로 그 칸을 연다`, card && (await main()).tx === '고르기', `${card} ${(await main()).tx}`); await abil();
  await r.tap(row); await r.wait(150); const pick = await main(); for (let i = 0; i < 3; i++) { await r.pg.touchscreen.tap(pick.x, pick.y); await r.wait(600); }
  const free = await third(), there = await main(); await r.look('twice.gift'); await pic('17_gift'); await r.tap('.cr-st-row:nth-child(2)'); await r.wait(100); await r.tap('.cr-btn-main'); await r.wait(300);
  ok(`${r.tag}: 받을 필살기는 세 번 두드려도 저절로 골라지지 않고, 줄을 고르면 바로 받는다`, pick.tx === '고르기' && free === '' && there.tx === '이 필살기로' && (await third()) === A.spChoices(gift, LAST)[1].id, `${pick.tx} → ${there.tx} → ${free || '비어 있음'} → ${await third()}`);
}

const PARTS = {
  async shop(size) {
    const touch = size !== '1280x720', r = await Rig.open('shop', { size, touch, query: 'fast=1' + (ZOOM ? '&textzoom=' + ZOOM : '') }), pic = picOf(r, 'shop', size);
    const main = () => press(r, 'act', '.cr-btn-main'), slot = (k, tx) => press(r, 's.' + k, '.cr-gr-slot', tx), tab = (tx, i) => (touch ? r.tap('.cr-tab', tx) : r.key(i > 0 ? 'e' : 'q')), yes = async () => { await r.wait(420); await r.look('ask.' + (yes.n = (yes.n | 0) + 1)); await pic('ask' + yes.n); if (touch) await r.tapDialog(); else { await r.focus('yes'); await r.key('Enter'); } await r.wait(320); };
    await seat(r, await shopDoc()); await toHub(r); await r.look('hub'); await pic('01_hub');
    ok(`${r.tag}: 운동장의 상점 카드에 '모자 선물이 있습니다'`, /상점\s*모자 선물이 있습니다/.test(await r.text()));
    // 첫 신발과 첫 문신: 운동장에서 상점을 누른 때부터 잰다
    const t1 = Date.now(), k0 = r.taps + (await r.oks());
    await press(r, 'shop', '.cr-hub-shop'); await r.until('career_gear', 500); await r.look('first'); await pic('02_first');
    await main(); await r.wait(500); await r.look('first.got'); await pic('03_got');
    ok(`${r.tag}: 처음 온 손님의 모자를 받아 쓰고 번개 문신을 붙였다`, await r.pg.evaluate(() => { const g = window.__cr.state().gear; return g.first && !!g.wear.hd && g.wear.tR === 'tt_bolt'; }));
    await slot('bt', '신발'); await r.wait(250); await r.look('bt'); await pic('04_bt');
    const c0 = (await r.state()).wallet.coin, label = await r.pg.evaluate(() => window.__cr.ui.cur.el.querySelector('.cr-btn-main').innerText.trim());
    ok(`${r.tag}: 누르기 전에 값이 단추에 적혀 있다`, /^[\d,]+ 코인으로 구입$/.test(label), label);
    await main(); await yes(); const s1 = await r.state();
    ok(`${r.tag}: 신발을 사서 바로 신었다`, !!s1.gear.wear.bt && c0 - s1.wallet.coin === Number(label.replace(/\D/g, '')), `${s1.gear.wear.bt} ${c0} → ${s1.wallet.coin}`);
    await slot('tt', '문신'); await r.wait(250); await r.look('tt'); if (!touch) await r.key('ArrowRight', 2); await pic('05_tt');
    if (touch) await r.tap('.cr-st-row', '구름'); else await r.focus('i.tt_cloud');
    await r.wait(150); if (touch) await r.tap('.cr-st-slot', '왼팔'); else { await r.focus('p.tL'); await r.wait(80); }
    await r.wait(150); await main(); await yes(); const s2 = await r.state(), sec = (Date.now() - t1) / 1000;
    ok(`${r.tag}: 문신을 사서 고른 자리(왼팔)에 붙였다`, s2.gear.wear.tL === 'tt_cloud', JSON.stringify(s2.gear.wear));
    ok(`${r.tag}: 첫 신발과 첫 문신까지 1분 안`, sec < 60, `${sec.toFixed(1)}초, 누름 ${r.taps + (await r.oks()) - k0}번`);
    for (const [k, tx] of [['hd', '머리'], ['kt', '유니폼'], ['ar', '팔'], ['sk', '양말'], ['tt', '문신']]) {
      await slot(k, tx); await r.wait(180); await r.look('gear.' + k);
      const n = await r.pg.evaluate(() => window.__cr.ui.cur.items.filter((i) => i.key.startsWith('i.')).length);
      for (let i = 0; i < n; i++) { await r.pg.evaluate((j) => { const u = window.__cr.ui.cur, l = u.items.filter((x) => x.key.startsWith('i.'))[j]; window.__cr.ui._focus(u.items.indexOf(l), true); }, i); await r.wait(30); await r.look(`gear.${k}.${i}`); }
      await r.wait(60); if (k === 'kt' || k === 'hd') await pic('06_' + k);
    }
    // 기술
    await tab('기술', 1); await r.until('career_abil', 500); await r.look('abil'); await pic('07_abil');
    for (const [c, tx] of [['drib', '드리블'], ['play', '플레이'], ['sp', '필살기'], ['shot', '슛']]) {
      await press(r, 'c.' + c, '.cr-ab-cells .cr-st-slot', tx); await r.wait(200);
      const n = await r.pg.evaluate(() => window.__cr.ui.cur.items.filter((i) => i.key.startsWith('i.')).length);
      for (let i = 0; i < n; i++) { await r.pg.evaluate((j) => { const u = window.__cr.ui.cur, l = u.items.filter((x) => x.key.startsWith('i.'))[j]; window.__cr.ui._focus(u.items.indexOf(l), true); }, i); await r.wait(40); await r.look(`abil.${c}.${i}`); if (i === 0) await pic('08_' + c); }
    }
    await press(r, 'c.sp', '.cr-ab-cells .cr-st-slot', '필살기'); await r.wait(150); await main(); await r.wait(250);
    ok(`${r.tag}: 첫 필살기를 골랐다`, !!(await r.state()).me.sp.slots.first, JSON.stringify((await r.state()).me.sp));
    await press(r, 'teach', '.cr-ab-swap'); await r.wait(250); await r.look('teach'); await pic('09_teach'); await main(); await r.wait(300); await r.look('teach.on'); await pic('10_on');
    ok(`${r.tag}: 수업을 듣기 시작했다`, !!(await r.state()).teach.on, (await r.state()).teach.on);
    // 써 보기: 저장은 그대로이고 그 기술로 돌아온다
    const before = JSON.stringify(await r.state()); await press(r, 'try', '.k2-sub', '써 보기'); await r.pg.waitForFunction(() => window.__cr.trials === 1, null, { timeout: 9000 }); await r.until('career_abil', 500);
    const it = await r.pg.evaluate(() => { const x = window.__cr.lastTry, c = x.config, m = c.home.lineup[c.options.mySlot]; return { mode: c.mode, lesson: x.context.lesson, abil: m.abil || null, sp: m.specials || null }; });
    ok(`${r.tag}: 써 보기는 그 기술만 가진 수련 경기이고 저장은 그대로다`, it.mode === 'practice' && it.lesson === 'abil' && !!(it.abil || it.sp) && JSON.stringify(await r.state()) === before, JSON.stringify(it));
    // 후원
    await tab('꾸미기', -1); await r.until('career_gear', 500); await press(r, 'spon', '.cr-gr-spon, .cr-st-row', touch ? '후원' : null).catch(async () => press(r, 'i.spon', '.cr-st-row', '후원')); await r.until('career_spon', 600); await r.look('spon'); await pic('11_spon');
    for (let i = 0; i < 4; i++) { if (touch) await r.pg.evaluate((j) => window.__cr.ui.cur.items.filter((x) => x.key.startsWith('i.'))[j].el.dataset.n = j, i).then(() => r.tap(`[data-n="${i}"]`)); else if (i) await r.key('ArrowDown'); await r.wait(120); await r.look('spon.' + i); }
    await r.hold(1000, touch ? 'touch' : 'key'); await r.wait(500); await pic('12_signed'); await r.wait(950); await r.look('spon.done'); await r.until('career_gear', 500);
    const s3 = await r.state(); ok(`${r.tag}: 꾹 눌러 후원 계약을 하고 선물을 받아 찼다`, !!s3.spon.id && !!s3.gear.wear.ar, `${s3.spon.id} ${s3.gear.wear.ar}`);
    await r.look('gear.spon');
    // 스타일, 그리고 킥오프까지
    await tab('스타일', -1); await r.until('career_style', 500); await r.look('style'); await pic('13_style');
    for (const [k, tx] of [['shot', '슛 폼'], ['drib', '드리블'], ['cele', '세리머니']]) { await press(r, 'h.' + k, '.cr-st-shelf', tx); await r.wait(200); await r.look('style.' + k); }
    if (touch) await r.tap('.cr-back'); else await r.key('Escape');
    await r.until('career_hub', 700); await r.look('hub.after'); await pic('14_hub');
    const n0 = touch ? r.taps : await r.oks(), m0 = await r.matches();
    await press(r, 'go', '.cr-next'); await r.until('career_prematch', 800); await r.look('pre'); await pic('15_pre');
    await press(r, 'go', '.cr-kick'); await r.pg.waitForFunction((m) => window.__cr.matches > m, m0, { timeout: 9000 });
    ok(`${r.tag}: 운동장에서 킥오프까지 두 번`, (touch ? r.taps : await r.oks()) - n0 === 2, `${(touch ? r.taps : await r.oks()) - n0}번`);
    const cfg = await r.pg.evaluate(() => { const c = window.__cr.last.intent.config, m = c.home.lineup[c.options.mySlot]; return { gear: m.gear || null, sp: m.specials || null }; });
    ok(`${r.tag}: 산 것을 걸치고 필살기를 가진 채로 경기에 나간다`, !!cfg.gear && !!cfg.gear.bt && cfg.gear.tL === 'tt_cloud' && !!cfg.sp, JSON.stringify(cfg));
    await r.until('career_post', 2600); await r.look('post'); await pic('16_post');
    await r.page(); await toHub(r); await press(r, 'shop', '.cr-hub-shop'); await r.wait(900);
    ok(`${r.tag}: 껐다 켜도 산 것이 그대로다`, JSON.stringify((await r.state()).gear.wear) === JSON.stringify(s3.gear.wear));
    if (touch) { const small = Object.entries(r.small).filter(([, s]) => s[0] < 44 || s[1] < 44).map(([c, s]) => `${c} ${s[0]}x${s[1]}`); ok(`${r.tag}: 누르는 자리 44 x 44 이상`, !small.length, small.join(', ')); }
    if (touch) await twice(r, pic);
    await r.done();
  },
  async reach(size) {
    if (size !== '1280x720' && sizes.length > 1) return;   // 두 분쯤 걸린다: 온 묶음에서는 글자판과 패드의 크기 하나만. --size 로 다른 크기를 주면 거기서도 잰다 (칸의 자리가 달라 초점의 길도 다르다)
    const doc = await shopDoc('FW_mid', (d) => { d.gear.first = true; d.me.sp.slots.first = 'c_shot_curve'; });
    for (const how of (process.env.HOW || 'key,pad').split(',')) {
      const r = await Rig.open('reach.' + how, { size, query: 'fast=1' });
      const K = how === 'key' ? { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight', alt: 'Tab', ok: 'Enter', prev: 'q', next: 'e' } : { up: 12, down: 13, left: 14, right: 15, alt: 3, ok: 0, prev: 4, next: 5 };
      const go = (d) => (how === 'key' ? r.pg.keyboard.press(K[d]).then(() => r.wait(24)) : r.pg.evaluate(async (b) => { const f = () => new Promise((q) => requestAnimationFrame(() => setTimeout(q, 0))); window.__cr.pad(b); await f(); await f(); await f(); window.__cr.pad(null); await f(); await f(); await f(); }, K[d]));      // 패드는 그림마다 읽는다: 밀리초가 아니라 그림을 센다 (느린 기계에서 누름이 빠지지 않게)
      await seat(r, doc); await toHub(r);
      if (how === 'pad') { await r.pg.evaluate(() => window.__cr.pad(null)); await r.wait(300); }      // 패드가 처음 보인 그림의 누름은 게임이 버린다: 먼저 빈손으로 이어 준다
      /** 지금 화면의 칸 → [닿아야 할 것]. 꺼진 칸은 뺀다 */
      const keys = () => r.pg.evaluate(() => window.__cr.ui.cur.items.filter((x) => !x.disabled && !x.hidden && x.el.checkVisibility({ visibilityProperty: true })).map((x) => x.key));
      /** 아래 · 위 · 오른쪽 · 왼쪽을 고루 눌러 닿은 칸을 적는다. 새 칸을 만나면 거기서 다시 네 쪽으로 (가까운 것부터) */
      const roam = async (name, max = 170) => {
        const seen = new Set([await r.focused()]);
        for (let i = 0; i < 8 && !/^tab/.test(await r.focused()); i++) { await go('up'); seen.add(await r.focused()); }
        const plan = ['down', 'down', 'down', 'down', 'down', 'down', 'down', 'down', 'down', 'right', 'right', 'right', 'right', 'down', 'right', 'up', 'left', 'left', 'left', 'left', 'left', 'down', 'down', 'down', 'down', 'down', 'down', 'down', 'right', 'up', 'up', 'up', 'left', 'up', 'up', 'up', 'right', 'alt', 'up', 'up'];
        for (let i = 0; i < max; i++) { await go(plan[i % plan.length]); if (/^tab/.test(await r.focused())) await go('down'); seen.add(await r.focused()); if ((await r.name()) !== name) throw new Error(`${name}: 방향 단추가 화면을 떠났다 (${i}번째)`); }
        return seen;
      };
      const lacking = (all, seen) => all.filter((k) => !seen.has(k) && k !== 'back' && !/^(tab|k2)/.test(k));
      await r.focus('shop'); await go('ok'); for (let i = 0; i < 20 && (await r.name()) === 'career_hub'; i++) await r.wait(100); await r.wait(400); for (let i = 0; i < 2 && (await r.name()) !== 'career_gear'; i++) { await go('prev'); await r.wait(400); } await r.until('career_gear', 500);
      const seenG = new Set(), allG = new Set();
      for (const k of ['hd', 'kt', 'ar', 'tt', 'sk', 'bt']) {
        for (let i = 0; i < 9 && (await r.focused()).slice(0, 2) !== 's.' && (await r.focused()) !== 'spon'; i++) await go('left');
        for (let i = 0; i < 9; i++) {                       // 찾는 자리가 있는 쪽으로 간다. 낮은 화면에는 맨 아래에 후원 칸이 없어 내려가기만 해서는 돌아오지 못한다
          const f = await r.focused(), row = ['s.hd', 's.kt', 's.ar', 's.tt', 's.sk', 's.bt', 'spon'], d = row.indexOf('s.' + k) - row.indexOf(f);
          if (!d) break;
          await go(row.includes(f) ? (d > 0 ? 'down' : 'up') : 'left');
        }
        if ((await r.focused()) !== 's.' + k) { ok(`${r.tag}: 자리 ${k} 에 닿는다`, false, await r.focused()); continue; }
        seenG.add('s.' + k); await go('right');
        for (const q of await keys()) allG.add(q);
        const n = (await keys()).filter((q) => q.startsWith('i.')).length;
        for (let i = 0; i < n; i++) { seenG.add(await r.focused()); await go('down'); }
        if (k === 'tt') { for (let i = 0; i < 9 && !(await r.focused()).startsWith('i.'); i++) await go('left'); await go('right'); for (let i = 0; i < 4; i++) { seenG.add(await r.focused()); await go('right'); } await go('down'); seenG.add(await r.focused()); for (let i = 0; i < 5; i++) await go('left'); }
        for (let i = 0; i < 3; i++) { await go('right'); seenG.add(await r.focused()); await go('down'); seenG.add(await r.focused()); }
        for (let i = 0; i < 6; i++) { await go('left'); seenG.add(await r.focused()); }
        for (let i = 0; i < 8; i++) { await go('down'); seenG.add(await r.focused()); }
      }
      const missG = lacking([...allG], seenG); ok(`${r.tag}: 꾸미기의 모든 칸에 닿는다`, !missG.length, missG.join(' ') || `${allG.size}칸`);
      await go('next'); await r.until('career_abil', 400);
      let all = new Set(await keys()), seen = await roam('career_abil'); for (const q of await keys()) all.add(q);
      for (const c of ['shot', 'drib', 'play', 'sp']) { for (let i = 0; i < 4 && !(await r.focused()).startsWith('c.'); i++) await go('left'); for (let i = 0; i < 9 && !(await r.focused()).startsWith('c.'); i++) await go('up'); for (let i = 0; i < 5 && (await r.focused()) !== 'c.' + c; i++) await go('right'); seen.add(await r.focused()); const l = (await keys()).filter((q) => q.startsWith('i.')); l.forEach((q) => all.add(q)); for (let i = 0; i <= l.length; i++) { await go('down'); seen.add(await r.focused()); } }
      const missA = lacking([...all], seen); ok(`${r.tag}: 기술의 모든 칸에 닿는다`, !missA.length, missA.join(' ') || `${all.size}칸`);
      await go('next'); await r.until('career_style', 400);
      all = new Set(await keys()); seen = await roam('career_style'); for (const q of await keys()) all.add(q);
      for (const c of ['cele', 'shot', 'drib']) { for (let i = 0; i < 24 && !(await r.focused()).startsWith('h.'); i++) await go('up'); for (let i = 0; i < 4 && (await r.focused()) !== 'h.' + c; i++) await go('right'); seen.add(await r.focused()); const l = (await keys()).filter((q) => q.startsWith('i.')); l.forEach((q) => all.add(q)); for (let i = 0; i <= l.length; i++) { await go('down'); seen.add(await r.focused()); } if (c === 'cele') { for (let i = 0; i < 6 && !(await r.focused()).startsWith('s.'); i++) await go('left'); for (let i = 0; i < 3; i++) { seen.add(await r.focused()); await go('right'); } } }
      const missS = lacking([...all], seen); ok(`${r.tag}: 스타일의 모든 칸에 닿는다`, !missS.length, missS.join(' ') || `${all.size}칸`);
      await go('prev'); await r.until('career_abil', 400); await go('prev'); await r.until('career_gear', 400); await r.focus('spon'); await go('ok'); await r.until('career_spon', 500);
      all = new Set(await keys()); seen = await roam('career_spon', 40); const missP = lacking([...all], seen); ok(`${r.tag}: 후원의 모든 칸에 닿는다`, !missP.length, missP.join(' ') || `${all.size}칸`);
      await r.done();
    }
  },
  async young(size) {
    const touch = size !== '1280x720', r = await Rig.open('young', { size, touch, query: 'seed=demo&fast=1' + (ZOOM ? '&textzoom=' + ZOOM : '') }), pic = picOf(r, 'young', size);
    const [S, T] = await Promise.all(['src/career/state.js', 'src/career/transfer.js'].map(load)), d = S.presetDraft('striker');
    d.name = '가온'; d.nameEn = 'GAON';
    await seat(r, T.joinClub(S.createCareer(d, 'young'), 'kr6_guwol').state); await toHub(r); await r.look('hub'); await pic('01_hub');
    await press(r, 'shop', '.cr-hub-shop'); await r.until('career_gear', 500); await r.look('first'); await press(r, 'act', '.cr-btn-main'); await r.wait(900); await r.look('gear'); await pic('02_gear');
    if (touch) await r.tap('.cr-tab', '기술'); else await r.key('e'); await r.until('career_abil', 600); await r.look('abil'); await pic('03_abil');
    ok(`${r.tag}: 잠긴 칸에 언제 열리는지 적혀 있다`, /레벨 3부터 새 수업을/.test(await r.text()) && /필살기\s*레벨 5부터/.test(await r.text()));
    for (const [c, tx] of [['play', '플레이'], ['sp', '필살기']]) { await press(r, 'c.' + c, '.cr-ab-cells .cr-st-slot', tx); await r.wait(250); await r.look('abil.' + c); await pic('04_' + c); }
    if (touch) await r.tap('.cr-tab', '스타일'); else await r.key('e'); await r.until('career_style', 600); await r.look('style'); await pic('05_style');
    await r.done();
  },
  async news(size) {
    const touch = size !== '1280x720', q = 'fast=1' + (ZOOM ? '&textzoom=' + ZOOM : ''), [S, M, L, A, G, bot, R] = await Promise.all(['src/career/state.js', 'src/career/match.js', 'src/career/loop.js', 'src/career/ability.js', 'src/career/gear.js', 'tools/career/bot.mjs', 'src/career/rng.js'].map(load));
    const base = await shopDoc('FW_mid', (d) => { d.gear.first = true; });
    // 운동장의 부름: 초대장도 스페셜도 없는 날에 하나씩
    const calm = (d) => { d.call = null; if (d.season.tip) d.season.tip = null; d.quest.next = 9999; d.quest.on = null; return d; };
    const cases = { spon: calm(structuredClone(base)) };
    cases.sp = L.signSpon(structuredClone(cases.spon), 'boot_b').state; cases.slot = A.pickSp(cases.sp, A.spChoices(cases.sp)[0].id).state; cases.slot.gear.fresh = ['slot.drib'];
    cases.teach = L.setLesson({ ...structuredClone(cases.slot), gear: { ...cases.slot.gear, fresh: [] } }, 'T01').state;
    const want = { spon: '후원 제안이 왔습니다', sp: '필살기를 배울 때가 되었습니다', slot: '새 칸이 열렸습니다: 드리블', teach: '사라지는 공 수업 0 / 10' };
    const r = await Rig.open('news', { size, touch, query: q }), pic = picOf(r, 'news', size);
    for (const k of Object.keys(cases)) {
      await seat(r, cases[k]); await toHub(r); await r.look('hub.' + k); await pic('hub_' + k);
      const special = /스페셜/.test(await r.text());
      ok(`${r.tag}: 운동장이 부른다 (${k})`, special || (await r.text()).includes(want[k]), special ? '오늘은 스페셜 경기' : want[k]);
      if (!special && k !== 'teach') { await press(r, 'todo', '.cr-todo'); await r.until(k === 'spon' ? 'career_spon' : 'career_abil', 400); }
    }
    // 경기 뒤: 크게 말하는 것은 하나. 진짜 경기의 보고에 소식만 손으로 적어 화면에 준다 (화면은 받은 보고를 그대로 그린다)
    const D = await shopDoc('FW_mid', (d) => { d.gear.first = true; d.spon = { id: 'boot_b', since: 2, got: true }; d.gear.own.push('hd_nice'); d.gear.wear.hd = 'hd_nice'; });
    const pre = M.preview(D), k0 = M.kickoff(D), x0 = M.applySummary(k0.state, bot.playBot(k0.intent, pre, 'good', R.hashRng('news', 4)), k0.intent.context.career);
    ok(`${r.tag}: 진짜 보고에 새 칸이 있다`, ['gear', 'abil', 'teach', 'spon'].every((k) => k in x0.report), Object.keys(x0.report).join(' '));
    const none = { gear: { gift: [], open: [], seen: [], set: [] }, abil: { up: [], open: [] }, teach: null, title: null, special: null, style: { gift: [], open: [], seen: [] } };
    const done = { id: 'T01', abil: 'ab_phantom', a: 10, b: 10, add: 4, done: 'ab_phantom' }, full = [{ brand: 'boot_b', kind: 'l', coin: 150 }];
    const LONGEST = [...fs.readFileSync(path.join(ROOT, 'src/ui/text_coach.js'), 'utf8').matchAll(/'coach\.[a-z0-9.]+': '([^']+)'/g)].map((m) => m[1]).sort((a, b) => b.length - a.length)[0];
    const LONGSP = 'c_shot_ground@dark';      // 그림자 땅 가르기 슛: 이름이 가장 긴 필살기
    const says = {
      learn: [{ teach: done, abil: { up: [], open: ['drib'] } }, '팬텀 드리블'],
      open: [{ abil: { up: [], open: ['sp'] }, gear: { gift: ['hd_gat'], open: [], seen: [], set: [] } }, '필살기'],
      gift: [{ gear: { gift: ['hd_gat'], open: [], seen: [], set: full } }, '선비의 갓'],
      set: [{ gear: { gift: [], open: [], seen: [], set: full } }, '나이슛'],
      quiet: [{ teach: { ...done, a: 7, add: 3, done: '' } }, ''],
      up: [{ abil: { up: [['ab_phantom', 2]], open: [] } }, ''],
      // 진 날에 기술을 배웠다: 진 까닭 한 줄과 '30초 해 보기', 그 아래 단추 넷(운동장 · 기술 보기 · 포인트 · 다음)이 함께 선다
      lost: [{ teach: done, abil: { up: [], open: ['drib'] } }, '팬텀 드리블', { ap: 3, coach: LONGEST }],
      // 업데이트 전에 시작한 저장: 넘은 숫자 옆의 말은 '신기록' 이 아니라 '시즌 최고' 다
      old: [{}, '', { ap: 0, coach: LONGEST, late: true }],
      // 필살기가 새 단계에 오른 날: 이름이 가장 긴 것으로, 단추 셋 옆에서. 진 날이라 감독이 할 말이 있어도 새 단계를 먼저 말한다
      sp: [{ teach: done }, '팬텀 드리블', { ap: 3, rise: [LONGSP, 3], coach: LONGEST }], cry: [{ teach: done }, '팬텀 드리블', { ap: 3, rise: [LONGSP, 4], coach: LONGEST }],
      real: [null, null],
    };
    await seat(r, cases.teach); await toHub(r); await press(r, 'go', '.cr-next'); await r.until('career_prematch', 700); await r.look('pre'); await pic('pre');
    const list = Object.entries(says).map(([k, [more, , on]]) => { const y = structuredClone(x0.report); if (more) { Object.assign(y, structuredClone(none), structuredClone(more)); y.xp.levels = []; } if (on) { y.res = 'L'; y.score = [0, 2]; y.notes = []; if (on.late) y.fresh = ['rt', 'g', 'a', 'p']; } return [k, y, on || null]; });
    await r.pg.evaluate(([state, reps]) => { window.__cr.hook = async () => { const m = await import('/src/ui/screens/career_post.js'); for (const [k, report, on] of reps) { window.__cr.at = k; await m.default(window.__cr.ui, on ? { state: { ...state, me: { ...state.me, ap: on.ap }, ...(on.late ? { book: { ...state.book, late: true } } : {}) }, report, rise: on.rise || null, coach: on.coach ? () => ({ text: on.coach, drill: 'guard' }) : null } : { state, report }); } window.__cr.at = 'end'; await (await import('/src/ui/screens/career_book.js')).default(window.__cr.ui, { state: { ...state, book: { ...state.book, late: true } } }); }; }, [x0.state, list]);
    await press(r, 'go', '.cr-kick');
    for (const [k, [, big]] of Object.entries(says)) {
      await r.pg.waitForFunction((x) => window.__cr.at === x && window.__cr.ui.cur && window.__cr.ui.cur.name === 'career_post', k, { timeout: 9000 });
      const strikes = [], t1 = Date.now(); let shot = false;
      while (Date.now() - t1 < 5600) { const s = await r.pg.evaluate(() => [...window.__cr.ui.cur.el.querySelectorAll('.cr-strike b')].map((n) => n.textContent)); for (const y of s) if (!strikes.includes(y)) strikes.push(y); if (s.length && !shot) { shot = true; await r.wait(240); await pic('post_' + k + '_big'); } await r.wait(60); }
      await r.look('post.' + k); await pic('post_' + k);
      if (k === 'sp' || k === 'cry') { const x = await r.text(); ok(`${r.tag}: 필살기가 새 단계에 오르면 맨 아래 줄이 말한다 (${k})`, x.replace(/\s+/g, ' ').includes(k === 'cry' ? '기술 화면에서 내 구호를 골라 보세요.' : '이제 3단계입니다.')); }
      if (k === 'lost') { const gap = await r.pg.evaluate(() => { const s = window.__cr.ui.cur.el, a = s.querySelector('.cr-foot-l .cr-soft'), b = s.querySelector('.k2-subs > .k2-sub'); return a && b ? Math.round(b.getBoundingClientRect().left - a.getBoundingClientRect().right) : -999; }); ok(`${r.tag}: 진 날의 '30초 해 보기' 와 곁 단추 셋이 겹치지 않는다`, gap >= 0, `사이 ${gap}px`); }
      if (k === 'old') { const w = await r.pg.evaluate(() => [...window.__cr.ui.cur.el.querySelectorAll('.cr-fig-new i')].map((n) => n.textContent)); ok(`${r.tag}: 옛 저장에서는 '시즌 최고' 라고 한다`, w.length >= 3 && w.every((x) => x === '시즌 최고'), w.join()); }
      if (big !== null) ok(`${r.tag}: 크게 말하는 것은 ${big ? '하나' : '없다'} (${k})`, big ? strikes.length === 1 && strikes[0].includes(big) : strikes.length === 0, strikes.join(' | '));
      else ok(`${r.tag}: 진짜 보고에서도 크게 말하는 것은 많아야 하나`, strikes.length <= 1, strikes.join(' | '));
      await press(r, 'next', '.cr-btn-main');
    }
    await r.until('career_book', 700); await r.look('book'); await pic('book'); ok(`${r.tag}: 옛 저장의 기록장은 옛 기록이 일부뿐이라고 적는다`, /업데이트 전 기록은 일부뿐입니다/.test(await r.text()));
    await r.done();
  },
  async keys() {
    const { compose } = await load('src/ui/career_keys.js');
    const { clean } = await load('src/ui/text.js');
    const cases = [['ㄱㅣㅁㅎㅏㄴㅡㄹ', '김하늘'], ['ㅇㅏㄴㅈㅏ', '안자'], ['ㅇㅏㄴㅈ', '앉'], ['ㄱㅏㅂㅅㅣ', '갑시'], ['ㅇㅗㅏㅇ', '왕'], ['ㅂㅏㄹㄱㅇㅡㄴ', '밝은'], ['ㅃㅏㄹㄹㅣ', '빨리'], ['ㅇㅢ', '의'], ['ㅎㅞ', '훼'], ['ㅏㅏ', 'ㅏㅏ'], ['ㄱㄱ', 'ㄱㄱ'], ['ㅅㅗㄴ ㅎㅡㅇ', '손 흥']];
    const wrong = cases.filter(([a, b]) => compose([...a]) !== b);
    ok('한글 조합', !wrong.length, `${cases.length - wrong.length}/${cases.length}${wrong.map(([a, b]) => ` ${a} → ${compose([...a])} (${b})`).join('')}`);
    // 화면 문장과 자료의 글자가 모두 글꼴에 있는가. 제목 글꼴과 본문 글꼴 어디에 놓일지 모르니 세 글꼴 모두에서 본다
    const texts = [];
    const grab = (x, at) => { if (typeof x === 'string') { if (/[가-힣]/.test(x)) texts.push([at, x]); } else if (x instanceof Map) for (const [k, v] of x) grab(v, `${at}.${k}`); else if (x && typeof x === 'object') for (const [k, v] of Object.entries(x)) grab(v, `${at}.${k}`); };
    for (const f of ['text_career', 'text_missions', 'text_screens', 'news_text', 'missions', 'leagues', 'nations', 'names']) { const m = await load(`src/data/career/${f}.js`); for (const [k, v] of Object.entries(m)) if (typeof v !== 'function') grab(v, `${f}.${k}`); }
    for (const f of ['src/data/career/gear.js', 'src/data/career/loop.js', 'src/data/abilities.js', 'src/ui/text_shop.js']) for (const [k, v] of Object.entries(await load(f))) if (typeof v !== 'function') grab(v, `${f.split('/').pop()}.${k}`);
    // 상점의 '써 보기': 수련 경기의 판에 뜨는 글이 모두 있는가 (빠지면 열쇠가 그대로 보인다)
    const all = Object.assign({}, ...await Promise.all([['src/data/career/loop.js', 'TEXT_LOOP'], ['src/ui/text_shop.js', 'TEXT_SHOP']].map(async ([f, k]) => (await load(f))[k]))), { ABILITIES } = await load('src/data/abilities.js'), K = (await load('src/ui/practice.js')).drillKeys('abil');
    const none = [K.name, ...Object.values(K.goals), 'practice.count.plain', 'practice.trialDone', ...['shot', 'dribble', 'defense', 'save'].flatMap((x) => ['h', 'k'].map((d) => `career.sp.how.${x}.${d}`)), ...ABILITIES.flatMap((x) => ['h', 'k'].map((d) => `career.abil.how.${x.id}.${d}`))].filter((k) => !all[k]);
    ok('써 보기의 글', !none.length, none.join(' '));
    const miss = [];
    for (const [at, x] of texts) for (const f of Object.keys(FONTS)) { const m = lacks(f, clean(x)); if (m.length) miss.push(`${at}: ${f} ${m.join('')}`); }
    ok('문장의 글자', !miss.length, `${texts.length}줄${miss.length ? '\n      ' + miss.slice(0, 20).join('\n      ') : ''}`);
  },

  /** 상점의 '써 보기' 를 진짜 규칙으로 돌린다 (브라우저 없음): 기술 열둘과 네 포지션의 첫 필살기 열둘이 모두 30초 안에 한 번은 나오고, 판이 통과로 끝난다.
   *  손은 화면의 한 줄(이렇게 쓰세요)이 시키는 것만 한다. */
  async tries() {
    const D = await load('src/data/index.js'); await D.loadData();
    const sim = await load('src/sim/index.js'), P = await load('src/ui/practice.js'), M = await load('src/career/match.js'), S = await load('src/career/state.js'), AB = await load('src/career/ability.js');
    const { ABILITIES } = await load('src/data/abilities.js'), { FIRST_SP, LESSONS } = await load('src/data/career/loop.js'), { checkMatch } = await load('tools/schema.mjs');
    const saves = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools/career/saves/t7.json'), 'utf8')), out = [], bad = [];
    const hand = (id, me, m, T) => {
      const c = sim.neutralInput(), h = m.teams[0].hint, b = m.ball, foe = m.players[T.mem.victim], to = (x, z, k = 1) => { const dx = x - me.x, dz = z - me.z, d = Math.hypot(dx, dz) || 1; c.mx = (dx / d) * k; c.mz = (dz / d) * k; return d; };
      const odd = m.simTick % 2 === 0, gauge = me.state === 'charge' && me.sub === 'shot';
      if (m.phase !== 'play' || T.stage !== 'live' || T.since < 2) return c;
      if (/^c_(shot|dribble)/.test(id)) { if (me.hasBall || me.state === 'charge') { c.mx = 1; c.s = odd && me.state !== 'charge'; } } else if (id.startsWith('c_defense')) { if (foe) to(foe.x, foe.z); c.s = odd; }
      else if (id.startsWith('c_save')) { const pr = m.prompt; c.s = pr && pr.team === 0 ? pr.pressed < 0 && pr.ideal - m.simTick <= 1 : false; }
      else if (['ab_phantom', 'ab_step', 'ab_burst', 'ab_roulette'].includes(id)) { if (id === 'ab_burst') { c.mx = 1; c.sprint = true; } if (me.hasBall) { if (id === 'ab_step') to(foe.x, foe.z, 0.7); else if (id === 'ab_roulette') c.mx = 1; c.c = h.c === 'ab' && odd; } }
      else if (['ab_cannon', 'ab_knuckle', 'ab_long', 'ab_banana'].includes(id)) { if (gauge || me.hasBall) { const sweet = gauge && me.stateTick >= me.pf + 1; if (id !== 'ab_banana') to(26, 0); c.b = !sweet || id === 'ab_banana'; c.c = sweet && id === 'ab_banana'; } }
      else if (id === 'ab_cut') { if (b.mode === 'free' && T.since > 12) { const v = Math.hypot(b.vx, b.vz) || 1, k = ((me.x - b.x) * b.vx + (me.z - b.z) * b.vz) / v; if (to(b.x + (b.vx / v) * k, b.z + (b.vz / v) * k) < 0.4) { c.mx = 0; c.mz = 0; } } }
      else if (id === 'ab_clean') { const d = to(foe.x, foe.z); if (d < 3.6 && foe.hasBall) c[P.groundButtons(m).slide] = odd; }
      else if (id === 'ab_through') { const q = m.players.filter((x) => x.team === 0 && !x.isGK && x !== me).sort((x, y) => y.x - x.x)[0]; if (me.hasBall) { to(q.x, q.z); c.through = T.since > 12 && odd; } }
      else if (id === 'ab_head') { if (h.hd >= 0 && h.hd <= (h.hdLo + h.hdHi) / 2) c.b = odd; }
      return c;
    };
    const roleOf = (id) => (id.startsWith('c_') ? Object.keys(FIRST_SP.of).find((r) => FIRST_SP.of[r].some((x) => id.startsWith(x))) : /cut|clean/.test(id) ? 'MF' : 'FW');
    const doc = (role) => S.migrate(structuredClone(saves[role === 'DF' ? 'DF_title' : role + '_mid'])).doc;
    const list = [...ABILITIES.map((x) => x.id), ...Object.keys(FIRST_SP.of).flatMap((r) => AB.spChoices(doc(r)).map((x) => x.id))];
    for (const id of list) {
      try {
        const st = doc(roleOf(id)), k = M.kickoff(st, { device: 'touch', intro: false }), it = P.trialIntent(id, k.intent.config, { career: st.seed, slot: 1, venue: '', pow: FIRST_SP.pow[2] });
        const m = sim.createMatch({ ...it.config, debug: true }), T = P.createDrillRun('abil', { home: it.config.home, scheme: 'football', device: 'touch', trial: it.context.trial }); let n = 0, wrong = 0;
        for (; T.status === 'running' && n < 6000; n++) { const id0 = m.teams[0].ctrl; sim.step(m, [id0 >= 0 ? hand(id, m.players[id0], m, T) : sim.neutralInput()]); P.drillTick(T, m, sim); if (n % 300 === 0) wrong += checkMatch(m).filter((x) => !/spPow — 얼린 객체/.test(x)).length; }      // 도전 모드의 선수 정의는 자료를 그대로 가리킨다 (모든 도전 경기가 같다)
       
        const use = P.drillProgress(T).goals[0].shown; out.push(`${id.split('@')[0].slice(id.startsWith('ab_') ? 3 : 2)} ${use}`);
        if (T.status !== 'passed' || wrong || !(use > 0)) bad.push(`${id}: ${T.status} ${use}번 · 장면 ${T.served} · 모양 ${wrong}`);
      } catch (e) { bad.push(`${id}: ${String(e.message).slice(0, 160)}`); }
    }
    ok('써 보기: 모든 기술과 첫 필살기가 진짜 경기에서 30초 안에 나온다', !bad.length && list.length === 24 && LESSONS.length > 0, `${out.join(' · ')}${bad.length ? '\n      ' + bad.join('\n      ') : ''}`);
  },

  async start(size) {
    const r = await Rig.open('start', { size });
    await quick(r, (l) => r.look(l));
    await r.key('Enter');
    await r.until('career_post', 0);
    const n = await r.oks();
    ok(`${r.tag}: 타이틀에서 첫 킥오프까지 결정 10번 이하`, n <= 10, `${n}번`);      // 9 → 10: 서명은 사람이 하고(M4) 기사는 사람이 넘긴다(M5). 두 번이 늘었다
    ok(`${r.tag}: 첫 경기가 열렸다`, (await r.matches()) === 1);
    await r.wait(2600); await r.look('post');
    await r.done();
  },

  async season(size) {
    const r = await Rig.open('season', { size });
    await quick(r);
    const first = await r.state();
    await r.key('Enter');
    const gaps = []; let asked = 0;
    for (let i = 0; i < 40; i++) {
      await r.until('career_post', 500);
      const a = await r.oks();
      if (i === 0) await r.look('post');
      if (await r.next()) asked += 1;
      await r.wait(150);
      if ((await r.name()) === 'career_season_end') break;
      await r.until('career_prematch', 450);
      if (i < 2) await r.look('prematch' + i);
      await r.key('Enter');
      gaps.push(await r.oks() - a);
    }
    ok(`${r.tag}: 경기 뒤에서 다음 킥오프까지 결정 2번`, gaps.length >= 5 && gaps.every((g) => g === 2), `${gaps.length}번 모두 ${[...new Set(gaps)].join(', ')}. 초점이 포인트 쓰기에 있던 것 ${asked}번`);
    await r.until('career_season_end', 2400); await r.look('season_end');
    if (size === '1280x720') ok(`${r.tag}: 시즌 뒤에는 포인트 쓰기를 앞세우지 않는다`, (await r.focused()) !== 'spend');
    const s0 = await r.state();
    ok(`${r.tag}: 한 시즌을 다 뛰었다`, s0.season.end && s0.season.my.raw.m === gaps.length + 1, `${s0.season.my.raw.m}경기 ${s0.season.my.raw.g}골 ${s0.season.my.raw.a}도움, 제안 ${s0.season.end.offers.map((o) => `${o.kind}:${o.club}`).join(' ')}`);
    const b = await r.oks();
    const m0 = await r.matches();
    await r.key('Enter');
    await r.until('career_sign', 900); await r.look('sign2'); await r.hold(); await r.wait(1100); await r.look('sign2.hello');
    const league = { 0: '조기축구', 1: '권역 리그' };
    const cap = await r.text(); const picked = s0.season.end.offers[s0.season.end.pick];
    ok(`${r.tag}: 계약서의 리그가 옮겨 가는 단계다`, cap.includes(league[picked.tier]) && !cap.includes(league[1 - picked.tier]), `${picked.kind} ${picked.club} → ${league[picked.tier]}`);
    await r.until('career_news', 700); await r.look('news1'); await r.key('Enter');
    await r.until('career_prematch', 700); await r.look('prematch.n');
    await r.key('Enter');
    await r.until('career_post', 300);
    ok(`${r.tag}: 시즌 끝에서 새 시즌 킥오프까지 결정 4번`, (await r.oks()) - b === 4, `${(await r.oks()) - b}번`);
    const s = await r.state();
    ok(`${r.tag}: 이적했다`, s.club.id !== first.club.id && s.club.tier === first.club.tier + 1, `${first.club.id}(${first.club.tier}) → ${s.club.id}(${s.club.tier})`);
    const hello = s.news.filter((x) => x.kind !== 'special');          // 스페셜 미션을 해낸 날의 기사는 빼고 센다 (6.5)
    ok(`${r.tag}: 환영 기사`, hello.length === 2 && hello[1].fmt !== hello[0].fmt, s.news.map((x) => `${x.fmt} ${x.kind}`).join(' → '));
    ok(`${r.tag}: 다음 리그의 첫 경기`, (await r.matches()) === m0 + 1 && s.season.n === 2 && s.season.round === 1, `${s.season.n}시즌 ${s.season.round}라운드를 마침, 레벨 ${s.me.lv}`);
    await r.wait(2200); await r.look('post.n');
    await r.done();
  },

  /** 결정만 눌러서: 첫 레벨이 오른 기록 화면 → 포인트 쓰기 → (한 번만 묻는다) → 추천대로 나눠 올리기 → 다음 경기 */
  async points(size) {
    const r = await Rig.open('points', { size });
    await quick(r); await r.key('Enter'); await r.until('career_post', 2700);
    const s0 = await r.state();
    ok(`${r.tag}: 첫 레벨이 오르면 포인트 쓰기에 초점이 있다`, s0.me.lv > 1 && s0.me.ap > 0 && (await r.focused()) === 'spend', `레벨 ${s0.me.lv}, 포인트 ${s0.me.ap}`);
    await r.look('post.spend');
    await r.key('Enter'); await r.until('career_ask', 300); await r.look('ask.auto');
    await r.key('Enter'); await r.until('career_player', 450); await r.look('player.spend');
    const grown = await r.pg.evaluate(async () => (await import('/src/data/career/loop.js')).SHIP.body);      // 헤딩과 지구력이 열린 판
    ok(`${r.tag}: 초점은 지금 쓰이는 능력치에 있다`, /^a\./.test(await r.focused()) && (grown || !/heading|stamina/.test(await r.focused())), await r.focused());
    const row = await r.pg.evaluate(() => window.__cr.ui.cur.items.map((x) => x.key).filter((k) => /^a\./.test(k)));
    ok(`${r.tag}: 아직 올릴 수 없는 줄이 끝에 있다`, grown || row.slice(-2).join() === 'a.heading,a.stamina', row.slice(-4).join(' '));      // 발은 이제 경기에 쓰인다(S-4)
    const shut = await r.pg.evaluate(() => [...window.__cr.ui.cur.el.querySelectorAll('.cr-stat-locked')].map((x) => [x.querySelectorAll('button').length, !!x.querySelector('.cr-tag')]));
    ok(`${r.tag}: 잠긴 줄에는 단추가 없고 꼬리표가 있다`, shut.length === (grown ? 0 : 2) && shut.every(([n, tag]) => n === 0 && tag), JSON.stringify(shut));
    await r.key('Tab'); await r.wait(120); if ((await r.focused()) !== 'spend') await r.focus('spend'); await r.key('Enter');
    await r.until('career_player', 700); await r.look('player.told');
    ok(`${r.tag}: 올린 뒤에는 그 자리에 남아 오른 값을 보여 준다`, (await r.pg.evaluate(() => { const n = window.__cr.ui.cur.el.querySelectorAll('.cr-gains-r').length; return n > 0 && n < 7; })) && (await r.focused()) === 'onward', await r.focused());
    await r.key('Enter'); await r.until('career_prematch', 500); await r.look('prematch.up');
    const s1 = await r.state();
    ok(`${r.tag}: 다 쓰고 한 번 더 누르면 다음 경기 앞이다`, s1.me.ap === 0 && s1.me.apUsed.reduce((a, b) => a + b, 0) === s0.me.ap, `쓴 포인트 ${s1.me.apUsed.reduce((a, b) => a + b, 0)}`);
    // 다음에 쌓였을 때는 묻지 않는다
    let again = 0;
    for (let i = 0; i < 6 && !again; i++) { await r.key('Enter'); await r.until('career_post', 500); if ((await r.state()).season.end) break; if ((await r.state()).me.ap > 0) { await r.focus('spend'); await r.key('Enter'); await r.wait(500); again = (await r.name()) === 'career_player' ? 1 : -1; } else { await r.next(); await r.until('career_prematch', 450); } }
    ok(`${r.tag}: 자동으로 쓸지는 한 번만 묻는다`, again === 1, await r.name());
    await r.done();
    // 맡기기
    const q = await Rig.open('points.auto', { size, query: 'seed=auto7&fast=1' });
    await quick(q); await q.key('Enter'); await q.until('career_post', 900);
    if ((await q.state()).me.ap > 0) {
      await q.focus('spend'); await q.key('Enter'); await q.until('career_ask', 300); await q.focus('auto'); await q.key('Enter'); await q.until('career_prematch', 500);
      const s = await q.state();
      ok(`${q.tag}: 맡기면 나누고 바로 다음 경기 앞이다`, s.opts.autoAp === true && s.me.ap === 0 && s.me.apUsed.some((v) => v > 0), `쓴 포인트 ${s.me.apUsed.reduce((a, b) => a + b, 0)}`);
      await q.key('Enter'); await q.until('career_post', 2600); await q.look('post.auto');      // 레벨이 오르는 한 획이 지나간 뒤에 잰다
      ok(`${q.tag}: 그 뒤로는 저절로 쓰고 단추가 없다`, (await q.state()).me.ap === 0 && !(await q.pg.evaluate(() => window.__cr.ui.cur.items.some((x) => x.key === 'spend'))));
    }
    await q.done();
  },

  /** 이름 걸음의 물음 (R04) 과 시작한 뒤의 이름 · 등 번호 (R06) */
  async names(size) {
    const r = await Rig.open('names', { size });
    await r.until('title', 60); await r.key('Enter'); await r.until('menu', 60); await r.key('Enter'); await r.until('career_slots'); await r.key('Enter');
    await r.until('career_create'); await r.focus('own'); await r.key('Enter'); await r.wait(400); await r.key('ArrowDown'); await r.key('Enter'); await r.wait(400);
    const step = () => r.pg.evaluate(() => { const e = window.__cr.ui.cur.el; return { name: !!e.querySelector('.cr-field-name'), note: (e.querySelector('.cr-field-msg') || {}).textContent, next: [...e.querySelectorAll('.cr-btn-main')].map((x) => x.textContent).join(), fam: !!e.querySelector('.cr-btn-small:not([hidden])') }; });
    const type = async (sel, text) => { await r.pg.evaluate((q) => { const i = window.__cr.ui.cur.el.querySelector(q); i.focus(); i.select(); }, sel); await r.key('Backspace'); await r.pg.keyboard.type(text); await r.key('Enter'); await r.wait(200); };
    const ask = [];
    for (const n of ['민재', '강인', '이서연', '김아침햇살']) {                 // 흔한 이름: 묻지 않고 지나간다
      await type('.cr-field-name input', n); await r.look('name.' + n); await r.focus('next'); await r.key('Enter'); await r.wait(400);
      if ((await step()).name) ask.push(n); else { await r.key('Escape'); await r.wait(400); }
    }
    ok(`${r.tag}: 흔한 이름은 막지도 묻지도 않는다`, !ask.length, ask.join(' '));
    await type('.cr-field-name input', 'MESSI'); await r.focus('next'); await r.key('Enter'); await r.wait(250);
    const a = await step(); await r.look('name.real');
    ok(`${r.tag}: 아주 유명한 이름은 한 번 묻는다`, a.name && a.next.includes('그래도'), `${a.note} / ${a.next}`);
    await r.key('Enter'); await r.wait(450);
    ok(`${r.tag}: 그래도 쓰기 한 번으로 지나간다`, !(await step()).name); await r.key('Escape'); await r.wait(400);
    await type('.cr-field-name input', '김한결'); await type('.cr-field-back input', 'MESSI'); await r.focus('next'); await r.key('Enter'); await r.wait(250);
    const b = await step(); await r.look('name.back');
    ok(`${r.tag}: 유니폼 이름만 같으면 성으로 바꾸기를 준다`, b.name && b.fam && /유니폼/.test(b.note), b.note);
    await r.focus('family'); await r.key('Enter'); await r.wait(200);
    const v = await r.pg.evaluate(() => window.__cr.ui.cur.el.querySelector('.cr-field-back input').value);
    ok(`${r.tag}: 단추 한 번에 성으로 바뀐다`, v === 'KIM' && (await r.focused()) === 'next', v);
    await r.key('Enter'); await r.wait(400); ok(`${r.tag}: 그대로 다음 걸음으로 간다`, !(await step()).name);
    await r.done();

    const q = await Rig.open('names.later', { size });
    await quick(q); await q.key('Escape'); await q.until('career_hub'); await q.look('hub.new'); await q.key('KeyE'); await q.until('career_player');
    // 훈련장이 선 판에서는 이름표가 외형 방에 있다 (GROW_SPEC 4.13)
    const edit = async () => { if ((await q.focus('name')) < 0) { await q.focus('look'); await q.key('Enter'); await q.until('career_look', 450); await q.focus('name'); } await q.key('Enter'); await q.until('career_create', 450); };
    const home = async () => { await q.wait(300); if ((await q.name()) === 'career_look') await q.key('Escape'); await q.until('career_player', 300); };
    await edit(); await q.look('rename');
    const s0 = await q.state();
    await q.pg.evaluate(() => { const i = window.__cr.ui.cur.el.querySelector('.cr-field-name input'); i.focus(); i.select(); }); await q.key('Backspace'); await q.pg.keyboard.type('도담'); await q.key('Enter'); await q.wait(150);
    await q.focus('no'); await q.key('ArrowRight', 3); await q.focus('next'); await q.key('Enter'); await home();
    const s1 = await q.state();
    ok(`${q.tag}: 첫 경기 앞에서는 이름과 등 번호를 함께 바꾼다`, s1.me.name === '도담' && s1.me.nameEn === 'DODAM' && s1.me.no !== s0.me.no, `${s0.me.name} ${s0.me.no} → ${s1.me.name} ${s1.me.no}`);
    await q.key('Escape'); await q.until('career_hub'); await q.key('Enter'); await q.until('career_prematch', 450); await q.key('Enter'); await q.until('career_post', 500); await q.focus('hub'); await q.key('Enter'); await q.until('career_hub'); await q.key('KeyE'); await q.until('career_player');
    await edit(); await q.look('rename.shut'); await q.focus('no'); await q.key('ArrowLeft', 2); await q.focus('next'); await q.key('Enter'); await home();
    const s2 = await q.state();
    ok(`${q.tag}: 시즌 도중에는 등 번호만 바꾼다`, s2.me.name === '도담' && s2.me.no !== s1.me.no, `${s1.me.no} → ${s2.me.no}`);
    await q.done();
  },

  /** R01 · R15: 요약이나 문서가 깨진 저장 */
  async lost(size) {
    const r = await Rig.open('lost', { size });
    const enter = async () => { await r.until('title', 60); await r.key('Enter'); await r.until('menu', 60); await r.key('Enter'); await r.until('career_slots', 500); };
    await quick(r); await r.key('Enter'); await r.until('career_post', 500);
    const me = await r.state(); const prof = await r.doc('profile'); const doc = await r.doc('career.1');
    ok(`${r.tag}: 저장 문서 둘을 찾았다`, !!prof && !!doc);
    for (const [what, v] of [['없어진 요약', null], ['잘린 요약', prof.slice(0, 200)], ['엉뚱한 요약', '{"a":1}']]) {
      await r.doc('profile', v); await r.page(); await enter(); await r.look('slots.' + what);
      const shown = (await r.text()).includes(me.me.name);
      await r.key('Enter'); await r.until('career_hub');
      const s = await r.state();
      ok(`${r.tag}: ${what} - 칸에 선수가 보이고 그대로 이어진다`, shown && s.me.name === me.me.name && s.season.round === 1 && s.seed === me.seed);
      await r.key('Escape'); await r.until('career_slots');
    }
    ok(`${r.tag}: 요약을 다시 적어 둔다`, (await r.doc('profile')).includes(me.me.name));
    // 문서가 깨지고 백업이 있다: 백업에서 살린다. 백업도 없다: 세 갈래를 준다
    await r.doc('career.1', doc.slice(0, 900)); await r.page(); await enter(); await r.look('slots.cut'); await r.key('Enter'); await r.wait(900);
    const back = await r.name();
    ok(`${r.tag}: 첫 시즌에 깨져도 백업에서 살린다`, back === 'career_hub' && (await r.state()).me.name === me.me.name, `${back} ${back === 'career_hub' ? (await r.state()).season.round + '라운드' : ''}`);
    const keys = await r.pg.evaluate(() => Object.keys(localStorage).filter((k) => /career\.1/.test(k)));
    await r.pg.evaluate((d) => { for (const k of Object.keys(localStorage)) if (/career\.1/.test(k)) localStorage.setItem(k, d); }, doc.slice(0, 900));
    await r.page(); await enter(); await r.look('slots.bad');
    const bad = await r.text(); await r.key('Enter'); await r.until('career_ask', 400); await r.look('ask.bad');
    const rows = await r.pg.evaluate(() => window.__cr.ui.cur.items.map((x) => x.key));
    ok(`${r.tag}: 못 읽는 칸은 비어 보이지 않고 불러오기를 준다`, !/^\s*$/.test(bad) && rows.includes('in'), `${keys.join(' ')} / ${rows.join(' ')}`);
    await r.pg.evaluate(() => { window.__cr.errors.length = 0; }); r.bad = r.bad.filter((x) => !/콘솔 warning: \[hk/.test(x));      // 깨진 저장을 알리는 줄은 나와야 맞다
    await r.done();
  },

  async reopen(size) {
    const r = await Rig.open('reopen', { size });
    const enter = async () => { await r.until('title', 60); await r.key('Enter'); await r.until('menu', 60); await r.key('Enter'); await r.until('career_slots', 450); };
    const stamps = ['.rev', '.updatedAt', '.sum'];                    // 저장이 붙이는 도장
    const diff = (a, b, at = '') => { if (Object.is(a, b) || stamps.includes(at)) return []; if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return [`${at}: ${JSON.stringify(a)} / ${JSON.stringify(b)}`]; return [...new Set([...Object.keys(a), ...Object.keys(b)])].flatMap((k) => diff(a[k], b[k], at + '.' + k)); };
    await quick(r);
    await r.key('Enter'); await r.until('career_post', 500); await r.next(); await r.until('career_prematch', 450); await r.key('Enter');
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
    for (let i = 0; i < 30 && (await r.name()) !== 'career_season_end'; i++) { if ((await r.name()) === 'career_post') await r.next(); else await r.key('Enter'); await r.wait(480); }
    await r.until('career_season_end', 500);
    await r.key('Enter'); await r.until('career_sign', 900); await r.hold(); await r.wait(300);
    const c = await r.state();
    await r.page(); await enter(); await r.key('Enter'); await r.until('career_hub');
    const d = await r.state();
    ok(`${r.tag}: 도장 뒤에 닫아도 새 팀에 있다`, d.season.n === 2 && d.club.id === c.club.id, d.club.id);
    ok(`${r.tag}: 못 본 기사는 지난 기사에 있다`, d.news.filter((x) => x.kind !== 'special').length === 2 && d.news[d.news.length - 1].kind !== 'special', d.news.map((x) => x.kind).join(' · '));          // 스페셜을 해낸 날의 기사가 사이에 끼기도 한다 (6.5)
    await r.done();
  },

  async auto(size) {
    const r = await Rig.open('auto', { size });
    let t0 = 0; const at = {};
    await r.until('title', 60); await r.key('Enter'); await r.until('menu', 60); await r.key('Enter'); await r.until('career_slots', 300); await r.key('Enter');
    await r.until('career_create'); await r.key('ArrowRight'); await r.key('Enter'); await r.wait(400); await r.key('Enter'); await r.wait(500); await r.key('Enter'); await r.wait(400); await r.key('Enter');
    t0 = Date.now();
    // 서명은 사람이 한다: 기다려도, 짧게 눌러도, 일찍 떼도 도장이 찍히지 않는다
    await r.until('career_sign', 5000);
    ok(`${r.tag}: 누르지 않으면 서명하지 않는다`, (await r.name()) === 'career_sign' && !(await r.signed()) && !((await r.state()) || {}).club, `${((Date.now() - t0) / 1000).toFixed(1)}초`);
    await r.key('Enter'); await r.wait(200); await r.look('sign.tip'); const tip = !(await r.signed());
    await r.hold(450); await r.wait(500); const early = !(await r.signed());
    ok(`${r.tag}: 짧게 누르거나 일찍 떼면 서명이 되지 않는다`, tip && early && (await r.name()) === 'career_sign');
    await r.hold(950); at.sign = await r.signed(); t0 = Date.now(); await r.until('career_news', 0); at.news = (Date.now() - t0) / 1000;
    ok(`${r.tag}: 0.8초 꾹 누르면 서명이 되고 기사로 간다`, at.sign && at.news < 4, `도장 뒤 ${at.news.toFixed(1)}초`);
    await r.wait(6000);
    ok(`${r.tag}: 기사는 누를 때까지 남는다`, (await r.name()) === 'career_news');
    await r.key('Enter'); await r.until('career_prematch', 300);
    const sfx = await r.pg.evaluate(() => window.__cr.sfx);
    ok(`${r.tag}: 장면마다 소리 신호`, ['stamp', 'pen', 'paper'].every((k) => sfx.some((x) => x.includes(k)) || sfx.length > 12), [...new Set(sfx)].join(' '));
    // 급한 사람: 서명 · 기사 보기 · 경기 준비. 꾹 누르는 0.8초와 잘못 누름을 막는 0.7초 · 0.6초가 들어 있어도 3초 안이다
    await r.key('Escape'); await r.until('career_hub'); await r.key('Escape'); await r.until('career_slots', 350);
    await r.key('ArrowRight'); await r.key('Enter'); await r.until('career_create', 350); await r.key('ArrowRight'); await r.key('Enter'); await r.wait(400); await r.key('Enter'); await r.wait(500); await r.key('Enter'); await r.wait(400);
    await r.key('Enter'); await r.until('career_sign', 450);
    const t1 = Date.now();
    await r.hold(850); await r.wait(750); const t2 = Date.now(); await r.key('Enter');
    await r.until('career_news', 0); const quick = Date.now() - t2;
    ok(`${r.tag}: 도장 뒤의 [기사 보기]는 누르면 바로 간다`, quick < 900, `${(quick / 1000).toFixed(1)}초`);   // 2026-12-23: 단추가 죽어 있어 2초 뒤에 저절로만 넘어갔다
    await r.wait(650); await r.key('Enter'); await r.until('career_prematch', 0);
    ok(`${r.tag}: 급하면 결정 세 번, 3초 안에 지나간다`, Date.now() - t1 < 3000, `${((Date.now() - t1) / 1000).toFixed(1)}초`);
    await r.done();
  },

  async manual(size) {
    const r = await Rig.open('manual', { size });
    await r.until('title', 60); await r.key('Enter'); await r.until('menu', 60); await r.key('Enter'); await r.until('career_slots'); await r.key('Enter');
    await r.until('career_create'); await r.focus('own'); await r.key('Enter'); await r.wait(400);
    await r.look('nation'); for (let i = 0; i < 6; i++) { await r.key('Tab'); await r.wait(60); await r.look('nation' + i); }
    await r.key('ArrowDown'); await r.focus('n.kor'); await r.key('Enter'); await r.wait(400);
    // 이름
    const given = await r.pg.evaluate(() => [...window.__cr.ui.cur.el.querySelectorAll('input')].map((x) => x.value));
    ok(`${r.tag}: 이름 칸은 비어 있지 않고 초점이 이름에 있다`, /^[가-힣]{2,5}$/.test(given[0]) && /^[A-Z]+$/.test(given[1]) && (await r.focused()) === 'name', given.join(' '));
    await r.key('Enter'); await r.wait(100); await r.pg.keyboard.type('김아침햇살'); await r.key('Enter'); await r.wait(200); await r.look('name');
    // 등 번호: 길게 누르면 10씩 (자판은 되풀이 입력, 단추는 누르고 있기)
    await r.focus('no'); const no = () => r.pg.evaluate(() => Number(window.__cr.ui.cur.el.querySelector('.cr-numpick-v').textContent));
    const n0 = await no(); await r.pg.keyboard.down('ArrowRight'); for (let i = 0; i < 90 && (await no()) < 70; i++) { await r.wait(30); await r.pg.keyboard.down('ArrowRight'); } await r.pg.keyboard.up('ArrowRight'); const n1 = await no();
    const box = await r.pg.evaluate(() => { const b = window.__cr.ui.cur.el.querySelector('.cr-numpick .cr-stat-minus').getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height / 2]; });
    await r.pg.mouse.move(...box); await r.pg.mouse.down(); await r.wait(1700); await r.pg.mouse.up(); await r.wait(80); const n2 = await no();
    await r.pg.mouse.click(...box); const n3 = await no(); await r.wait(200); await r.look('name.no');
    ok(`${r.tag}: 등 번호는 길게 누르면 10씩 가고, 한 번 누르면 하나씩 간다`, n0 < 12 && n1 >= 70 && n1 <= 99 && n2 <= n1 - 20 && n3 === (n2 === 1 ? 99 : n2 - 1), `${n0} → ${n1} → ${n2} → ${n3}`);
    const n = await r.pg.evaluate(() => [...window.__cr.ui.cur.el.querySelectorAll('input')].map((x) => x.value));
    await r.focus('next'); await r.key('Enter'); await r.wait(400);
    // 포지션과 주발
    await r.look('role'); await r.key('ArrowRight', 3); await r.wait(100); await r.look('role.end');
    ok(`${r.tag}: 골키퍼는 아직 고를 수 없다`, (await r.focused()) !== 'r.GK' && /준비 중/.test(await r.pg.evaluate(() => window.__cr.ui.cur.el.querySelector('.cr-role-shut').textContent)), await r.focused());
    await r.focus('r.MF'); await r.key('Enter'); await r.wait(200); const f0 = await r.focused(); await r.key('ArrowLeft'); await r.wait(80); const f1 = await r.focused(); await r.key('Enter'); await r.wait(400);
    ok(`${r.tag}: 포지션을 정하면 주발로 가고, 주발을 정하면 다음 걸음이다`, /^f\./.test(f0) && /^f\./.test(f1) && f0 !== f1 && await r.pg.evaluate(() => !window.__cr.ui.cur.el.querySelector('.cr-role')), `${f0} → ${f1}`);
    // 몸: 끝에서 끝까지
    await r.look('body'); await r.focus('h'); await r.key('ArrowRight', 30, 12); await r.look('body.tall'); await r.key('ArrowLeft', 60, 12); await r.focus('w'); await r.key('ArrowRight', 40, 12); await r.look('body.short'); await r.focus('next'); await r.key('Enter'); await r.wait(400);
    // 외형: 한 줄씩 두 칸 오른쪽
    await r.look('look'); for (const k of ['skin', 'face', 'hair', 'hairCol', 'boots']) { if ((await r.focus(k)) >= 0) await r.key('ArrowRight', 2); } await r.look('look2'); await r.focus('next'); await r.key('Enter'); await r.wait(400);
    // 포인트
    await r.look('points'); await r.key('Tab'); await r.wait(150); await r.look('points.auto'); await r.focus('next'); await r.key('Enter'); await r.wait(600);
    await r.look('card'); const nn = await r.oks(); await r.key('Enter'); await r.wait(400); await r.look('club'); await r.key('ArrowDown', 3); await r.key('ArrowRight'); await r.key('Enter');
    await r.sign((l) => r.look(l)); await r.look('news'); await r.key('Enter'); await r.until('career_prematch');
    const s = await r.state();
    ok(`${r.tag}: 직접 만든 선수`, n[0].startsWith('김아침') && s.me.name === n[0] && s.club.tier === 0 && s.me.look.skin !== 2, `${s.me.name} (${s.me.nameEn}) ${s.me.role} ${s.me.h}cm ${s.me.w}kg 등 번호 ${s.me.no}, 팀 ${s.club.id}, 결정 ${nn + 2}번에 킥오프 앞`);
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
    await r.sign(undefined, 'pad'); await r.pad(A);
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
    await r.tap('.cr-ticket:nth-child(2)'); await r.tap('.cr-kick');      // 미션은 라운드마다 다르다: 글자가 아니라 자리로 고른다
    await r.until('career_post', 2600); await r.look('post');
    const n = r.taps - 1;                               // 미션을 고른 한 번은 뺀다
    ok(`${r.tag}: 타이틀에서 첫 킥오프까지 10번 이하로 누른다`, n <= 10, `${n}번`);
    ok(`${r.tag}: 손가락으로 고른 미션이 들어갔다`, (await r.pg.evaluate(() => window.__cr.last.career.mission.i ?? window.__cr.last.career.mission)) !== 0);
    await r.tap('.cr-btn', '운동장'); await r.until('career_hub'); await r.look('hub');
    await r.tap('.cr-tab', '선수'); await r.until('career_player'); await r.look('player');
    const v0 = (await r.state()).me.attr.join();
    await r.tap('.cr-stat-plus'); await r.tap('.cr-stat-plus'); await r.tap('.cr-btn', '올리기'); await r.until('career_player');
    ok(`${r.tag}: 더하기를 눌러 능력치를 올린다`, (await r.state()).me.attr.join() !== v0);
    await r.tap('.cr-tobook'); await r.until('career_book', 500); await r.look('book'); await r.tap('.cr-btn-main'); await r.until('career_player');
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

  /** 저장하기로 받은 파일과 코드를 다시 불러온다. 틀린 것은 막고, 있던 선수는 말없이 바뀌지 않고, 바뀐 것은 되돌릴 수 있다 */
  async save(size) {
    const C = await load('src/core/store_code.js'), F = await load('src/core/store_file.js');
    const r = await Rig.open('save', { size });
    const slots = () => r.pg.evaluate(() => window.__cr.slots());
    const say = (sel) => r.pg.evaluate((q) => window.__cr.ui.cur.el.querySelector(q).textContent, sel);
    const paste = (text) => r.pg.evaluate((x) => { const b = window.__cr.ui.cur.el.querySelector('.cr-code'); b.value = x; b.dispatchEvent(new Event('input')); }, text);
    const pick = async (key, name) => { await r.focus(key); await r.key('Enter'); await r.until(name, 350); };
    /** '파일 고르기' 에서 결정을 누르고, 뜬 파일 창에 이 글을 준다 */
    const give = async (text) => {
      const wait = r.pg.waitForEvent('filechooser', { timeout: 5000 });
      await r.focus('file'); await r.key('Enter');
      await (await wait).setFiles({ name: '풍운축구_저장.txt', mimeType: 'text/plain', buffer: Buffer.from(text, 'utf8') });
    };
    const file = (...list) => F.packSave(['풍운축구 저장 파일입니다.'], list.map(([n, d]) => C.encodeText('career.' + n, C.seal('career.' + n, d, 1, 3, Math.floor(Date.now() / 1000)))));
    await quick(r);
    await r.key('Escape'); await r.until('career_hub');
    ok(`${r.tag}: 운동장에 저장하기가 보인다`, (await r.text()).includes('저장하기'));
    await pick('keep', 'career_keep'); await r.wait(500); await r.look('keep');
    const got = r.pg.waitForEvent('download', { timeout: 5000 });
    await r.key('Enter');
    const dl = await got, text = fs.readFileSync(await dl.path(), 'utf8');
    await r.wait(200); await r.look('keep.sent');
    const mine = F.readSave(text);
    ok(`${r.tag}: 저장 파일을 받는다`, text.startsWith('풍운축구 저장 파일입니다.') && mine.ok && !mine.lost && mine.careers.length === 1 && !!mine.docs.profile, `${dl.suggestedFilename()} ${text.length}자`);
    await pick('copy', 'career_code'); await r.look('code');
    ok(`${r.tag}: 코드로 복사하는 글은 파일과 같다`, (await r.pg.evaluate(() => window.__cr.ui.cur.el.querySelector('.cr-code').value)) === text);
    await r.key('Escape'); await r.until('career_keep'); await r.key('Escape'); await r.until('career_hub'); await r.key('Escape'); await r.until('career_slots');
    // 틀린 것은 막고 아무것도 바꾸지 않는다
    const s0 = JSON.stringify(await slots()), me = mine.careers[0].doc, errs = [];
    await pick('load', 'career_load'); await r.look('load');
    for (const x of ['', '아무 글', text.slice(0, 300), text.replaceAll('HK1.', 'HK2.')]) { await give(x); await r.wait(250); errs.push(await say('.cr-load-say')); await r.look('load.bad' + errs.length); }
    ok(`${r.tag}: 빈 파일 · 남의 파일 · 잘린 파일 · 더 새 판의 파일을 저마다 다른 말로 막는다`, new Set(errs).size === 4 && errs.every(Boolean) && JSON.stringify(await slots()) === s0, errs.join(' / '));
    await pick('paste', 'career_paste'); await r.look('paste');
    await paste('아무 글'); await r.focus('go'); await r.key('Enter'); await r.wait(200); const e1 = await say('.cr-code-err'); await r.look('paste.bad');
    await paste(text.slice(0, 300)); await r.key('Enter'); await r.wait(200); const e2 = await say('.cr-code-err');
    ok(`${r.tag}: 틀린 코드와 잘린 코드를 막는다`, !!e1 && !!e2 && e1 !== e2, `${e1} / ${e2}`);
    // 같은 것을 그대로 붙이면 바뀌지 않는다
    await paste(text); await r.key('Enter'); await r.until('career_place'); await r.look('place.equal'); await r.key('Escape'); await r.until('career_load');
    ok(`${r.tag}: 뒤로 가면 파일을 다시 고를 수 있다`, JSON.stringify(await slots()) === s0);
    // 다른 선수는 빈 칸에, 같은 선수는 나란히 놓고 더 나아간 쪽을
    const other = (k, name) => ({ ...structuredClone(me), seed: 777000 + k, me: { ...me.me, name } }), more = structuredClone(me); more.playMin += 40;
    await give(file([1, more], [2, other(2, '박도윤')])); await r.until('career_place'); await r.look('place.two');
    ok(`${r.tag}: 같은 선수는 나란히 보이고 더 나아간 쪽이 골라져 있다`, (await say('.cr-in-c.k2-on')).includes('더 많이 진행한 기록'));
    await r.key('Enter'); await r.until('career_slots', 600); await r.look('slots.two');
    let s = await slots();
    ok(`${r.tag}: 저마다 제 칸에 들어가고 그 선수에 서 있다`, s[2] && s[2].name === '박도윤' && Math.round(s[1].playMin) === Math.round(more.playMin) && (await r.focused()) === 's1', `${s[1].playMin}분, ${s[2] && s[2].name}`);
    await r.key('Tab'); await r.until('career_ask'); await r.look('care.undo');
    await pick('undo', 'confirm'); await r.look('undo'); await r.key('ArrowRight'); await r.key('ArrowDown'); await r.key('Enter'); await r.until('career_slots', 500);
    s = await slots();
    ok(`${r.tag}: 불러오기 전으로 되돌린다`, Math.round(s[1].playMin) === Math.round(me.playMin) && s[2].name === '박도윤');
    // 꽉 차면 칸을 고르게 하고, 고르기 전에는 아무것도 하지 않는다
    await pick('load', 'career_load'); await give(file([1, other(3, '이서준')])); await r.until('career_place'); await r.key('Enter'); await r.until('career_slots', 500);
    await pick('load', 'career_load'); await give(file([1, other(4, '최지호')])); await r.until('career_place'); await r.look('place.full');
    const label = await say('.k2-act, .cr-btn-main');
    await r.focus('p0.swap3'); await r.wait(120); await r.look('place.swap'); await r.focus('go'); await r.key('Enter'); await r.until('career_slots', 500);
    s = await slots();
    ok(`${r.tag}: 빈 칸이 없으면 고른 칸과만 바꾼다`, !label.includes('불러오기') && s[3].name === '최지호' && s[2].name === '박도윤' && s[1].name === me.me.name, `고르기 전의 단추 ${label}`);
    await r.key('Tab'); await r.until('career_ask'); await pick('clear', 'confirm'); await r.look('clear'); await r.key('ArrowRight'); await r.key('ArrowDown'); await r.key('Enter'); await r.until('career_slots', 300);
    s = await slots();
    ok(`${r.tag}: 비운 칸만 비었다`, !s[3] && !!s[2] && !!s[1]);
    await r.done();
  },

  async tabs(size) {
    const r = await Rig.open('tabs', { size });
    await quick(r);
    for (let i = 0; i < 3; i++) { await r.key('Enter'); await r.until('career_post', 500); if (i < 2) { await r.next(); await r.until('career_prematch', 450); } }
    await r.focus('hub'); await r.key('Enter'); await r.until('career_hub'); await r.look('hub');
    await r.key('Tab'); await r.until('career_options'); await r.look('options'); await r.key('ArrowRight'); await r.key('Escape'); await r.until('career_hub');
    await r.key('KeyE'); await r.until('career_player'); await r.look('player.ap');
    for (const k of ['a.footR', 'a.pass', 'a.touch', 'reset', 'name', 'drill']) { if ((await r.focus(k)) >= 0) { await r.wait(60); await r.look('player.' + k); } }
    await r.focus('book'); await r.key('Enter'); await r.until('career_book', 500); await r.look('book');
    ok(`${r.tag}: 기록장의 다섯 숫자가 이번 시즌의 경기에서 나온다`, await r.pg.evaluate(() => { const c = window.__cr.ui.cur.el; return c.querySelectorAll('.cr-fig').length >= 5; }));
    await r.key('Escape'); await r.until('career_player');
    const coin = (await r.state()).wallet.coin;
    await r.focus('train'); await r.key('Enter'); await r.until('career_player'); await r.look('player.train');
    const c1 = (await r.state()).wallet.coin;
    ok(`${r.tag}: 특별 훈련은 코인을 쓴다`, c1 < coin, `${coin} → ${c1}`);
    await r.key('Tab'); await r.wait(80); await r.key('Enter'); await r.until('career_player', 1100); await r.look('player.none');      // 0.56초에 종합 숫자가 한 번 커졌다 돌아온다(앞 판과 같다): 멈춘 뒤에 잰다
    await r.focus('reset'); await r.key('Enter'); await r.until('confirm', 300); await r.look('ask.reset'); await r.focus('yes'); await r.key('Enter'); await r.until('career_player'); await r.look('player.reset');
    ok(`${r.tag}: 포인트를 되돌린다`, (await r.state()).me.ap > 0, `남은 포인트 ${(await r.state()).me.ap}`);
    await r.focus('look'); await r.key('Enter'); await r.until('career_look'); await r.look('lookroom'); await r.focus('boots'); await r.key('ArrowRight', 2); await r.look('lookroom.boots'); await r.focus('hair'); await r.key('ArrowRight'); await r.key('Escape'); await r.until('career_player');
    await r.key('KeyE'); await r.until('career_league');
    for (const p of ['table', 'fixtures', 'goals', 'scout', 'news']) { await r.focus('p.' + p); await r.wait(80); await r.look('league.' + p); }
    await r.focus('n.0'); await r.key('Enter'); await r.until('career_news', 600); await r.look('news.view'); await r.key('Escape'); await r.until('career_league');
    ok(`${r.tag}: 지난 기사에서 돌아오면 같은 쪽이다`, await r.pg.evaluate(() => !window.__cr.ui.cur.el.querySelector('.cr-page-news').hidden));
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

  async call(size) {
    const touch = size !== '1280x720', r = await Rig.open('call', { size, touch, query: 'fast=1' + (ZOOM ? '&textzoom=' + ZOOM : '') });
    const go = (sel, tx) => (touch ? r.tap(sel, tx) : r.key('Enter')), pic = picOf(r, 'call', size);
    const old = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools/career/saves/t7.json'), 'utf8')).FW_mid;
    await seat(r, old);
    const enter = async () => { await r.until('title', 100); await go('button'); await r.until('menu', touch ? 450 : 100); await go('button'); await r.until('career_slots', 500); await go('.cr-slot'); await r.until('career_hub', 700); };
    const told = () => r.told('새 리그가 열렸습니다');
    await enter(); await r.look('hub.call'); await pic('01_hub');
    ok(`${r.tag}: 옛 저장을 열면 새 리그를 알리고 초대장이 보인다`, await told() && /초대장이 왔습니다/.test(await r.text()));
    const s0 = await r.state();
    if (!touch) await r.focus('call');
    await go('.cr-call'); await r.until('career_call', 600); await r.look('call'); await pic('02_window');
    ok(`${r.tag}: 골라져 있는 답은 '남은 경기를 다 뛰기'`, (await r.focused()) === 'stay');
    await go('.cr-btn-main'); await r.until('career_hub', 500);
    ok(`${r.tag}: 다 뛰기를 고르면 아무것도 바뀌지 않고 초대장은 남는다`, JSON.stringify(await r.state()) === JSON.stringify(s0) && /초대장이 왔습니다/.test(await r.text()));
    await r.wait(300); await r.page(); await enter();
    ok(`${r.tag}: 껐다 켜면 알림은 다시 나오지 않고 초대장은 그대로다`, !(await told()) && /초대장이 왔습니다/.test(await r.text()) && JSON.stringify((await r.state()).leagues) === JSON.stringify(s0.leagues));
    if (!touch) await r.focus('call');
    await go('.cr-call'); await r.until('career_call', 600);
    if (touch) { await r.tap('.cr-answer', '지금 시즌을'); await r.wait(200); } else await r.key('ArrowDown');
    ok(`${r.tag}: 한 번 누르면 고르기만 한다`, (await r.name()) === 'career_call' && (await r.focused()) === 'now'); await pic('03_now');
    await go('.cr-btn-main'); await r.until('career_season_end', 900); await pic('04_told'); await r.wait(1700); await r.look('call.end'); await pic('05_end');
    const s1 = await r.state(), n = s0.season ? s1.season.results.length - s0.season.round : 0;
    ok(`${r.tag}: 지금 가기: 남은 ${n}경기가 끝나고 떡케이크 리그의 제안이 있다`, n > 0 && s1.season.end.offers.some((o) => o.tier === 2) && s1.wallet.coin >= s0.wallet.coin + n * s0.club.wage && s1.me.xp === s0.me.xp, s1.season.end.offers.map((o) => o.kind + o.tier).join(' '));
    const at = s1.season.end.offers.findIndex((o) => o.tier === 2);
    if (touch) { if (at !== s1.season.end.pick) { await r.pg.evaluate((i) => { const b = window.__cr.ui.cur.el.querySelectorAll('.cr-offer')[i]; b.dataset.want = '1'; }, at); await r.tap('.cr-offer[data-want]'); } await r.tap('.cr-btn-main'); } else { await r.focus('o' + at); await r.key('Enter'); }
    await r.sign(async (l) => { await r.look('call.' + l); await pic(l === 'sign' ? '06_sign' : '07_hello'); });
    await r.look('call.news'); await pic('08_news');
    if (touch) await r.tap('.cr-btn-main'); else await r.key('Enter');
    await r.until('career_prematch', 900); await r.look('call.prematch'); await pic('09_prematch');
    const cupSay = '골이야컵에 나갑니다! 여덟 구단이 세 번의 단판으로 겨룹니다.', flat = async () => (await r.text()).replace(/\s+/g, ' ');
    const s2 = await r.state();
    ok(`${r.tag}: 떡케이크 리그의 새 시즌이다`, s2.club.tier === 2 && s2.season.round === 0 && !s2.call);
    if (touch) await r.tap('.cr-kick'); else await r.key('Enter');
    await r.until('career_post', 2700); await r.look('call.post'); await pic('10_post');
    if (touch) await r.tap('.cr-sub', '운동장으로').catch(() => r.focus('hub')); else await r.focus('hub');
    if ((await r.name()) === 'career_post') await r.key('Enter');
    await r.until('career_hub', 600); await r.look('call.hub2'); await pic('11_hub_t2');
    ok(`${r.tag}: 초대로 온 선수도 처음 보는 운동장에서 컵이 무엇인지 읽는다`, (await flat()).includes(cupSay));
    await r.wait(300); await r.page(); await enter(); await r.look('call.again');
    const s3 = await r.state();
    ok(`${r.tag}: 다시 켜도 떡케이크 리그의 둘째 경기 앞이다`, s3.club.tier === 2 && s3.season.round === 1 && !(await told()));
    await r.done();
  },

  async care(size) {
    const { sealed } = await careDocs(), touch = size !== '1280x720', query = 'fast=1&seed=care' + (ZOOM ? '&textzoom=' + ZOOM : ''), t9 = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools/career/saves/t9.json'), 'utf8'));
    const gold = { v: 1, drills: Object.fromEntries(['move', 'combo', 'cross', 'guard'].map((id) => [id, { done: true, bestSec: 0.5, clears: 1 }])) };
    const slots = async (r) => { await r.until('title', 100); await r.hit('go'); await r.until('menu', touch ? 450 : 100); await r.hit('career'); await r.until('career_slots', 500); }, first = (r) => (touch ? r.tap('.cr-slot') : r.key('Enter'));
    // 1. 시험판 9 의 떡케이크 저장 + 옛 연습 메달: 알림이 하나씩 이어지고, 저장은 이미 되어 있고, 다시 켜면 조용하다
    {
      const r = await Rig.open('care.tell', { size, touch, query }), pic = picOf(r, 'care', size);
      await r.pg.evaluate((x) => localStorage.setItem('herokick.practice', JSON.stringify(x)), gold);
      await seat(r, t9.T2_r2); await slots(r); await first(r); await r.until('career_hub', 200);
      const s = await r.state(), cup = !!s.season.cup;
      if (!cup) skipOf(`${r.tag}: 컵의 알림`, '대진이 아직 껍데기다 (가)');
      else {
        ok(`${r.tag}: 골이야컵에 나간다고 알린다`, await r.pg.waitForFunction(() => window.__toasts.some((x) => x.includes('골이야컵에 나갑니다')), null, { timeout: 9000 }).then(() => true, () => false)); await pic('01_cup');
        ok(`${r.tag}: 알리기 전에 저장했다`, JSON.stringify((await r.disk()).season.cup) === JSON.stringify(s.season.cup));
      }
      if (!Object.keys(s.train.medal).length) skipOf(`${r.tag}: 메달의 알림`, 'settleMedals 가 아직 껍데기다 (가)');
      else {
        const got = await r.pg.waitForFunction(() => window.__toasts.some((x) => x.includes('메달')), null, { timeout: 9000 }).then(() => true, () => false), T = await r.toasts(), at = (x) => T.findIndex((y) => y.includes(x));
        ok(`${r.tag}: 메달의 상금은 그다음에 하나씩 알린다`, got && at('메달') > at('골이야컵') && T.filter((x) => x.includes('메달')).length === 1, T.join(' / ')); await pic('02_medal'); await r.look('hub.told');
        ok(`${r.tag}: 넷의 금메달 값이 들어왔다`, s.wallet.coin > t9.T2_r2.wallet.coin && (await r.disk()).wallet.coin === s.wallet.coin, `${t9.T2_r2.wallet.coin} → ${s.wallet.coin}`);
      }
      await r.wait(300); await r.page(); await slots(r); await first(r); await r.until('career_hub', 3200); await r.wait(2700);
      const z = await r.state();
      ok(`${r.tag}: 다시 켜면 알리지도, 또 주지도 않는다 (컵이 무엇인지는 첫 컵까지 운동장에 남는다)`, !(await r.toasts()).length && (!cup || await r.told('골이야컵에 나갑니다! 여덟 구단이 세 번의 단판으로 겨룹니다.')) && z.wallet.coin === s.wallet.coin && JSON.stringify(z.season.cup) === JSON.stringify(s.season.cup));
      await r.done();
    }
    // 2. 컵의 날이 다 지난 저장: 다음 시즌부터 나간다고 한 번만
    {
      const r = await Rig.open('care.next', { size, touch, query });
      await seat(r, t9.T2_r5); await slots(r); await first(r); await r.until('career_hub', 200);
      ok(`${r.tag}: 다음 시즌부터 나간다고 알린다`, await r.hears('다음 시즌부터') && (await r.disk()).season.cup === null);
      await r.page(); await slots(r); await first(r); await r.until('career_hub', 900);
      ok(`${r.tag}: 다시 켜면 조용하다`, !(await r.told('다음 시즌부터')));
      await r.done();
    }
    // 3. 이 앱이 모르는 리그가 든 저장 (15.4): 깨졌다고 하지 않고, 한 번만 말하고, 건드리지 않는다
    {
      const r = await Rig.open('care.newer', { size, touch, query }), pic = picOf(r, 'care', size), raw = sealed({ ...t9.T2_r2, v: 3, need: 9 });
      await r.doc('profile', null); await r.doc('career.1', raw); await r.page(); await slots(r); await r.look('slots.newer'); await pic('03_newer_slot');
      await first(r); await r.until('career_ask', 300); await r.look('newer'); await pic('04_newer');
      ok(`${r.tag}: 더 새로운 버전이라고 말한다`, /더 새로운 버전/.test(await r.text()) && !/깨져/.test(await r.text()));
      await r.hit('ok'); await r.until('career_slots', 500);
      ok(`${r.tag}: 한 번만 말하고 칸으로 돌아온다. 저장은 글자까지 그대로다`, (await r.name()) === 'career_slots' && (await r.doc('career.1')) === raw);
      await r.done();
    }
    // 1.5 의 셋째 줄: 다른 할 일이 없는 날에는 못 딴 연습 메달을 권하고, 누르면 그 과제로 가고, 돌아오면 그 자리다
    {
      const G = await rules(), A = await load('src/career/ability.js'), r = await Rig.open('care.drill', { size, touch, query });
      let d = G.migrate(t9.T2_r5).doc; const c = A.spChoices(d)[0], q = A.pickSp(d, c && c.id ? c.id : c);
      d = JSON.parse(JSON.stringify(q.ok ? q.state : d)); d.spon = { ...d.spon, id: 'boot_b', since: d.season.n }; d.gear.fresh = []; d.teach.on = '';
      await seat(r, d); await toHub(r);
      const x = await r.pg.evaluate(() => { const it = window.__cr.ui.cur.items.find((i) => i.key === 'todo'); return it && it.value && it.value.act === 'drill' ? it.value.id : ''; }), before = JSON.stringify((await r.state()).season);
      if (!q.ok || !x) skipOf(`${r.tag}: 못 딴 메달을 권한다`, '허브가 아직 권하지 않는다 (라)');
      else {
        await r.look('hub.drill'); await r.hit('todo'); await r.until('practice', 500);
        ok(`${r.tag}: 누르면 연습장이 그 과제에 서서 열린다`, (await r.name()) === 'practice' && x === (await r.focused()), `${x} / ${await r.focused()}`);
        await r.key('Escape'); await r.until('career_hub', 700);
        ok(`${r.tag}: 돌아오면 하던 자리 그대로다`, (await r.name()) === 'career_hub' && JSON.stringify((await r.state()).season) === before);
      }
      await r.done();
    }
    // 4. 확인 값은 맞는데 규칙이 열지 못하는 저장: 시즌 시작의 사본으로. 사본도 없으면 지우지 않고 할 일을 묻는다
    {
      const r = await Rig.open('care.salvage', { size, touch, query }), pic = picOf(r, 'care', size), bad = { ...t9.T2_r4, me: { ...t9.T2_r4.me, attr: [1, 2] } };
      await r.doc('profile', null); await r.doc('career.1', sealed(bad)); await r.doc('career.1.bak', sealed(t9.T2_r0)); await r.page(); await slots(r);
      await first(r); await r.until('career_hub', 200);
      ok(`${r.tag}: 시즌 시작의 사본으로 열리고 그렇다고 알린다`, (await r.state()).season.round === 0 && (await r.state()).me.name === t9.T2_r0.me.name && await r.hears('저장')); await pic('05_salvaged');
      ok(`${r.tag}: 상한 것은 따로 남아 있다`, ((await r.doc('career.1.broken')) || '').length > 1000);
      await r.page(); await slots(r); await first(r); await r.until('career_hub', 700);
      ok(`${r.tag}: 다시 켜도 그대로 열린다`, (await r.state()).season.round === 0);
      const raw = sealed(bad);
      await r.doc('career.1.bak', null); await r.doc('career.1.broken', null); await r.doc('profile', null); await r.doc('career.1', raw); await r.page(); await slots(r); await first(r); await r.until('career_ask', 300);
      await r.look('broken'); await pic('06_broken');
      const keys = await r.keys();
      ok(`${r.tag}: 사본이 없으면 저장 파일 · 비우기 · 내보내기 · 나중에를 묻는다`, ['in', 'clear', 'keep', 'later'].filter((k) => !keys.includes(k)).length === 0, keys.join(' '));
      await r.hit('later'); await r.until('career_slots', 500);
      ok(`${r.tag}: 저장이 실패했다고 말하지 않는다`, !(await r.told('저장하지 못했습니다')));
      ok(`${r.tag}: 나중에를 고르면 저장은 글자까지 그대로다`, (await r.doc('career.1')) === raw);
      await r.pg.evaluate(() => { window.__cr.errors.length = 0; }); r.bad = r.bad.filter((x) => !/콘솔 warning: \[hk/.test(x));      // 상한 저장을 알리는 줄은 나와야 맞다
      await r.done();
    }
  },

  async cup(size) {
    const touch = size !== '1280x720', query = 'fast=1' + (ZOOM ? '&textzoom=' + ZOOM : ''), D = await cupDocs();
    if (!D) return skipOf('cup ' + size, '대진이 아직 껍데기다 (가)');
    const at = async (name, doc) => { const r = await Rig.open('cup.' + name, { size, touch, query }); await seat(r, doc); await toHub(r); return r; };
    const again = async (r) => { await r.page(); await toHub(r); return r.state(); };
    const bare = (s) => JSON.stringify({ ...s, rev: 0, updatedAt: 0, sum: 0, gear: { ...s.gear, seen: s.gear.seen.filter((k) => k !== 'up.120') } }), same = (a, b) => bare(a) === bare(b);      // 옛 저장은 소식이 석 장이라 12.0 의 장은 다음에 온 운동장에서 본다 (한 번에 두 장): 본 표시는 견주지 않는다
    // 1. 8강: 킥오프한 뒤에 끄면 그 경기 앞으로 돌아오고, 쉬기는 없어진다. 이기면 다음은 리그의 경기다
    {
      const r = await at('quarter', D.quarter), pic = picOf(r, 'cup', size), s0 = await r.state();
      await r.look('hub.cup'); await pic('01_hub');
      await r.must('go'); await r.until('career_prematch', 900); await r.look('cup.prematch'); await pic('02_prematch');
      ok(`${r.tag}: 컵의 날의 경기 앞: 쉬기와 대진표가 있고 미션은 고르지 않는다`, (await r.keys()).includes('rest') && (await r.keys()).includes('board') && !(await r.keys()).includes('skip'), (await r.keys()).join(' '));
      await r.must('board'); await r.until('career_cup', 700); await r.look('cup.board'); await pic('03_board'); await r.must('ok'); await r.until('career_prematch', 900);
      await r.pg.evaluate(() => { window.__cr.slow = true; });
      await r.must('go'); await r.until('match', 200);
      const s1 = await again(r);
      ok(`${r.tag}: 킥오프한 뒤에 끄면 그 경기 앞으로 돌아온다`, s1.season.cup.tries === 1 && s1.season.cup.at === 0 && s1.season.round === s0.season.round && s1.season.cup.field.join() === s0.season.cup.field.join());
      await r.must('go'); await r.until('career_prematch', 900);
      ok(`${r.tag}: 킥오프한 컵은 쉴 수 없다`, !(await r.keys()).includes('rest'), (await r.keys()).join(' '));
      await r.bend('W'); await r.must('go'); await r.until('career_post', 0);
      const s2 = await r.state(), s3 = await again(r);
      ok(`${r.tag}: 이긴 직후에 꺼도 결과가 남는다`, s2.season.cup.at === 1 && s2.season.round === s0.season.round && same(s2, s3), JSON.stringify(s3.season.cup.my));
      await r.must('go'); await r.until('career_prematch', 900);
      ok(`${r.tag}: 다음 날은 리그의 경기다`, !(await r.keys()).includes('board') && (await r.keys()).includes('m0'), (await r.keys()).join(' '));
      await r.must('go'); await r.until('career_post', 2700); await r.calm(); await r.look('cup.after.league');
      ok(`${r.tag}: 리그의 라운드가 하나 지났다`, (await r.state()).season.round === s0.season.round + 1);
      await r.done();
    }
    // 1-1. 진 적이 있는 상대를 컵에서 다시 만난 날: 왼쪽 기둥의 글이 가장 길다. 막대가 아래의 한 줄에 닿지 않는다
    if (D.tight) {
      const r = await at('tight', D.tight), pic = picOf(r, 'cup', size);
      await r.must('go'); await r.until('career_prematch', 900); await r.look('cup.tight'); await pic('02_tight');
      const gap = await r.pg.evaluate(() => { const s = window.__cr.ui.cur.el, a = [...s.querySelectorAll('.cr-cmp-r')].pop(), b = s.querySelector('.cr-pre-say'); return Math.round(b.getBoundingClientRect().top - a.getBoundingClientRect().bottom); });
      ok(`${r.tag}: 진 적이 있는 상대와 컵에서 만난 날에도 막대가 아래의 한 줄에 닿지 않는다`, gap >= 0 && await r.pg.evaluate(() => !!document.querySelector('.cr-pre-vs')), gap + 'px');
      await r.done();
    }
    // 2. 지면 컵은 끝나고 리그는 이어진다
    {
      const r = await at('lose', D.quarter), pic = picOf(r, 'cup', size), s0 = await r.state();
      await r.must('go'); await r.until('career_prematch', 900); await r.bend('L'); await r.must('go'); await r.until('career_post', 2700); await r.calm(); await r.look('cup.lost'); await pic('04_lost');
      const s1 = await r.state();
      ok(`${r.tag}: 지면 컵만 끝난다`, s1.season.cup.end === 'out' && s1.season.round === s0.season.round && same(s1, await again(r)));
      await r.look('hub.out');
      ok(`${r.tag}: 다음은 리그의 경기다`, await (async () => { await r.must('go'); await r.until('career_prematch', 900); return !(await r.keys()).includes('board'); })());
      await r.done();
    }
    // 3. 이번 컵은 쉬기: 한 번 더 묻고, 저장한 뒤 운동장으로. 되돌릴 수 없다
    {
      const r = await at('rest', D.quarter), pic = picOf(r, 'cup', size);
      await r.must('go'); await r.until('career_prematch', 900); await r.must('rest'); await r.wait(500); await r.look('cup.rest.ask'); await pic('05_rest');
      ok(`${r.tag}: 물을 때까지는 아무것도 바뀌지 않는다`, (await r.disk()).season.cup.end === null);
      await r.answer('쉬겠습니다'); await r.until('career_hub', 100);
      ok(`${r.tag}: 쉬기로 했고 이미 저장되어 있다`, (await r.disk()).season.cup.end === 'rest' && (await again(r)).season.cup.end === 'rest');
      await r.must('go'); await r.until('career_prematch', 900);
      ok(`${r.tag}: 그 뒤로는 리그의 경기다`, !(await r.keys()).includes('board') && !(await r.keys()).includes('rest'));
      await r.done();
    }
    // 4. 결승: 우승컵과 1면은 저장한 뒤다. 그 사이에 꺼도 우승과 상금은 한 번이고, 기사는 신문에 있다
    for (const cut of [false, true]) {
      const r = await at(cut ? 'final.cut' : 'final', D.final), pic = picOf(r, 'cup', size), s0 = await r.state();
      await r.must('go'); await r.until('career_prematch', 900); await r.look('cup.final'); if (!cut) await pic('06_final');
      await r.bend('W'); await r.must('go'); await r.until('career_post', 2700); await r.calm(); await r.look('cup.final.post'); if (!cut) await pic('07_final_post');
      const s1 = await r.state();
      ok(`${r.tag}: 기록이 뜰 때 이미 저장되어 있다`, s1.season.cup.end === 'win' && s1.wallet.coin > s0.wallet.coin && same(s1, await r.disk()), `${s0.wallet.coin} → ${s1.wallet.coin}`);
      if ((await r.keys()).includes('hub')) await r.must('hub'); else await r.must('next');
      if (cut) {
        await r.until('career_cup_win', 200);
        const s2 = await again(r);
        ok(`${r.tag}: 우승컵 장면에서 꺼도 우승은 한 번이다`, same(s1, s2) && s2.news.filter((a) => a.kind === 'cupwin').length === 1 && (s2.book.cup.w || 0) === (s0.book.cup.w || 0) + 1, JSON.stringify(s2.book.cup));
      } else {
        await r.until('career_cup_win', 1800); await r.look('cup.win'); await pic('08_win'); await r.must('next');
        await r.until('career_news', 1500); await r.look('cup.paper'); await pic('09_paper');
        await r.must('ok');
        await r.wait(900); if ((await r.name()) === 'career_up') await r.until('career_hub', 200);
        ok(`${r.tag}: 우승컵 → 1면 → 운동장`, ['career_hub', 'career_prematch'].includes(await r.name()) && same(s1, await r.state()), await r.name());
      }
      await r.done();
    }
  },

  /** 말이 쌓이는 날의 운동장과 경기 앞: 어느 말도 일정표를 덮지 않고, 운동장에 못 보인 감독님의 말씀은 경기 앞에 있고, 하늘과 날씨의 말에 열쇠가 비치지 않는다 */
  async days(size) {
    const touch = size !== '1280x720', query = 'fast=1' + (ZOOM ? '&textzoom=' + ZOOM : ''), all = await crowdDays(), has = (x) => all.some(([k]) => k.includes(x));
    ok(`days ${size}: 견본이 있다`, all.length > 20 && has('sp+tip') && (OPEN_TIER < 4 || (has('call+sp+tip') && has('call+tip') && has('.lit.') && has('.snow.'))), `${all.length}날  ${all.map(([k]) => k).join(' ')}`);
    const r = await Rig.open('days', { size, touch, query }), pic = picOf(r, 'days', size);
    for (const [k, s] of all) {
      await seat(r, s); await toHub(r); await r.look(k); await pic(k + '_1');
      const x = await r.pg.evaluate(() => { const e = window.__cr.ui.cur.el, a = e.querySelector('.cr-aim'), c = e.querySelector('.cr-cal'); return a && c ? [...a.querySelectorAll('*')].reduce((n, y) => Math.max(n, y.checkVisibility() ? y.getBoundingClientRect().bottom : 0), 0) - c.getBoundingClientRect().top : null; });
      if (x === null || x > 0.5) ok(`${r.tag}: ${k} 말이 일정표 위에서 끝난다`, false, String(x));
      await r.must('go'); await r.until('career_prematch', 900); await r.look(k + '.pre'); await pic(k + '_2');
      if (s.season.tip && !(await r.keys()).includes('tip')) ok(`${r.tag}: ${k} 감독님의 말씀의 단추가 경기 앞에 있다`, false);
    }
    await r.done();
  },

  async yard(size) {
    const touch = size !== '1280x720', query = 'fast=1' + (ZOOM ? '&textzoom=' + ZOOM : ''), G = await rules(), { CB } = await load('src/data/career/career_balance.js'), old = readSaves('t10');
    // 1. 옛 저장의 새 소식: 단추 하나로 훈련장에 가고, 뒤로 가면 구단 화면이고, 소식은 다시 뜨지 않는다
    const r = await Rig.open('yard', { size, touch, query }), pic = picOf(r, 'yard', size), row = async () => (await r.keys()).includes('yard');
    const go = touch ? (sel) => r.tap(sel) : () => r.key('Enter');
    await seat(r, old.MF_season2); await r.until('title', 100); await go('button'); await r.until('menu', touch ? 450 : 100); await go('button'); await r.until('career_slots'); await go('.cr-slot'); await r.until('career_up', 700); await r.look('yard.news'); await pic('01_news');
    ok(`${r.tag}: 새 소식의 처음 초점은 확인이다`, (await r.focused()) === 'ok');
    // 11.1: 구단 화면은 11.1 의 장이 먼저이고, 훈련장 이야기와 그 단추는 선수 탭을 처음 열 때다 (GROW_SPEC 8.7)
    const late = !(await r.keys()).includes('yard'), tab = async () => { if (touch) await r.tap('.cr-tab', '선수'); else { await r.focus('go'); await r.key('KeyE'); } };
    if (late) { await r.must('ok'); await r.until('career_hub', 700); await tab(); await r.until('career_up', 700); await r.look('yard.news.me'); await pic('01_news_me'); ok(`${r.tag}: 선수 탭의 소식도 처음 초점은 확인이다`, (await r.focused()) === 'ok'); }
    await r.must('yard'); await r.until('career_drill', 900); await r.look('yard.cards'); await pic('02_cards');
    // 여덟 종목은 휴대폰에서 한 줄에 셋이고 손가락으로 민다 (GROW_SPEC 8장): 끝까지 밀면 마지막 줄이 다 보인다
    const low = await r.pg.evaluate(() => { const b = window.__cr.ui.cur.el.querySelector('.dr-cards'), n = b.scrollHeight - b.clientHeight; b.scrollTop = n; const q = b.lastElementChild.getBoundingClientRect(), w = b.getBoundingClientRect(); return { n, all: b.children.length, in: q.top >= w.top - 1 && q.bottom <= w.bottom + 1 }; });
    ok(`${r.tag}: 훈련 카드 여덟이 모두 보이거나 밀어서 보인다`, low.all === 8 && low.in && (size === '844x390' || low.n <= 1), JSON.stringify(low)); await r.wait(150); await r.look('yard.cards.end'); if (low.n > 1) await pic('02_cards_end');
    await r.key('Escape'); if (late) { await r.until('career_player', 700); await r.key('Escape'); } await r.until('career_hub', 700); { const ks = await r.keys(); ok(`${r.tag}: 훈련장 줄이 지난 기사의 자리에 서고, 그 기사는 신문이 연다`, ks.includes('yard') && !ks.includes('news') && ks.includes('paper'), ks.join()); }
    ok(`${r.tag}: 뒤로 가면 구단 화면이고 소식은 지워졌다`, (await r.name()) === 'career_hub' && !(await r.state()).gear.fresh.includes('up.110') && await row());
    await pic('03_hub'); await r.look('yard.hub'); await r.must('yard'); await r.until('career_drill', 700); ok(`${r.tag}: 구단 화면에서 한 번 눌러 훈련장이다`, (await r.name()) === 'career_drill');
    // 2. 다 받은 뒤와 첫 경기 앞에는 그 줄이 없다
    const s = JSON.parse(JSON.stringify(await r.state())); s.train.hand = CB.hand.cap; await seat(r, s); await toHub(r); ok(`${r.tag}: 이번 몫을 다 받으면 그 줄이 없다`, !(await row()));
    s.train.hand = CB.hand.cap - 10; await seat(r, s); await toHub(r); ok(`${r.tag}: 남았으면 있다`, await row());
    if (touch) await r.tap('.cr-tab', '선수'); else { await r.focus('go'); await r.key('KeyE'); }
    await r.until('career_player', 700); if (touch && await r.pg.evaluate(() => !!window.__cr.ui.cur.el.querySelector('.cr-stat-locked'))) await r.tap('.cr-stat-locked'); await r.wait(300); await r.look('yard.me'); await pic('04_me');
    const T0 = Object.values(readSaves('t9')).map((x) => G.migrate(x).doc).find((x) => x && x.season && x.club && !x.season.round && !x.history.length); if (T0) { await seat(r, T0); await toHub(r); ok(`${r.tag}: 첫 경기 앞에는 없다`, !(await row())); }
    await r.done();
    if (size === '1000x609') await yardDisk(size);
  },

  /** 소유자가 보는 차례대로: 옛 저장을 시즌 가운데에 열고, 8강 · 결승을 이기고, '다음 경기로' 만 눌러 우승이 걸린 마지막 라운드까지 간다. 글의 숫자와 구단은 규칙에서 다시 세어 견준다 */
  async big(size) {
    const touch = size !== '1280x720', query = 'fast=1' + (ZOOM ? '&textzoom=' + ZOOM : ''), G = await rules(), D = await bigDocs(), { CB } = await load('src/data/career/career_balance.js'), { TEXT_CUP } = await load('src/data/career/text_cup.js'), { fill } = await load('src/career/news.js'), { teamBars } = await load('src/career/attrs.js');
    const say = (k, v = {}) => fill(TEXT_CUP[k], v).replace(/\{(\w+)\}/g, (_, x) => v[x]), prize = (s) => say('career.cup.prize', { n: String(Math.round(G.cupWinOf(s.club.tier) * CB.tiers[s.club.tier].W)) }), stake = (s) => { const k = G.stakeOf(s); return say('career.stake.' + k.id, k.vars); };
    const at = async (name, doc) => { const r = await Rig.open('big.' + name, { size, touch, query }); await seat(r, doc); await toHub(r); return r; }, flat = async (r) => (await r.text()).replace(/\s+/g, ' ');
    const marks = (r) => r.pg.evaluate(() => [...window.__cr.ui.cur.el.querySelectorAll('.cr-cmp-foe')].map((n) => n.textContent)), ko = (r) => r.pg.evaluate(() => (window.__cr.ui.cur.el.querySelector('.cr-pre-ko') || {}).textContent || '');
    const rose = (s) => { const p = G.preview(s), own = !p.cup || p.cup.lid === G.myLeague(s).id, was = teamBars(G.oppSquad(s, p.opp)); return ['attack', 'defense', 'speed', 'tech', 'special'].filter((k) => p.bars[0][k] || p.bars[1][k]).map((k) => (own && p.bars[1][k] > was[k] ? '+' + (p.bars[1][k] - was[k]) : '')); };      // 우리 리그의 상대만 견준다: 윗리그의 구단은 리그에서 만난 적이 없다
    const what = TEXT_CUP['career.cup.about'], next = (s) => { const n = s.season.round; return say('career.post.next.league', { n: n + 1, club: G.clubName(G.getClub(G.fixtureAt(s, n).opp)) }); };
    ok(`big ${size}: 견줄 저장이 모두 있다`, D.final && D.need && D.safe && D.sp, Object.keys(D).filter((k) => !D[k]).join());
    // 1. 옛 저장을 시즌 가운데에 연다: 컵이 무엇인지 운동장에 적혀 있고, 대진표에 상금이 있다. 약속은 구단 화면과 리그 탭에 있다
    {
      const old = T9().T2_r3, s = G.migrate(old).doc, r = await at('old', old), pic = picOf(r, 'big', size);
      ok(`${r.tag}: 시즌 가운데에 연 옛 저장도 컵이 무엇인지 읽는다`, (await flat(r)).includes(what), what); await r.look('big.old'); await pic('01_old');
      if (touch) await r.tap('.cr-tab', '리그'); else { await r.focus('go'); await r.key('KeyE', 2, 500); }
      await r.until('career_league', 600); await r.must('p.fixtures'); await r.wait(250); await r.must('board'); await r.until('career_cup', 700);
      ok(`${r.tag}: 대진표에 컵의 말과 상금이 있다`, (await flat(r)).includes(what + ' ' + prize(s)), prize(s)); await r.look('big.board'); await pic('02_board');
      await r.done();
    }
    // 감독님의 말씀과 컵 스페셜이 함께 있는 날의 전화: 구단 화면에 자리가 없어 컵의 말은 바로 다음의 경기 앞에만 있다
    {
      const s = structuredClone(G.migrate(T9().T3_r3).doc); s.call = null;        // 초대장이 없는 날. 초대장이 있는 날은 아래의 big.call
      const r = await at('tip', s), pic = picOf(r, 'big', size), hub = await flat(r); await r.look('big.tip'); await pic('02_tip');
      await r.must('go'); await r.until('career_prematch', 900); const pre = await flat(r); await r.look('big.tip.pre'); await pic('02_tip_pre');
      ok(`${r.tag}: 말씀과 스페셜이 겹친 날에도 컵이 무엇인지 읽는다`, pre.includes(what) && hub.includes(what) === (size !== '844x390')); await r.done();
    }
    // 새 시즌의 첫날: 신문이 아직 없어도 상점의 판이 두 줄인 약속을 가리지 않는다
    {
      const s = structuredClone(G.migrate(T9().T2_r0).doc); s.season.wish = { pick: 'V12', show: ['V12'] };
      const r = await at('wish.new', s), pic = picOf(r, 'big', size); await r.look('big.hub.new'); await pic('03_hub_new');
      const x = await r.pg.evaluate(() => { const e = window.__cr.ui.cur.el, w = e.querySelector('.cr-wishrow'), c = e.querySelector('.cr-hub-shop').getBoundingClientRect(); if (!w || !w.checkVisibility()) return null; let over = 0; for (const b of w.querySelectorAll('p > *')) { const g = document.createRange(); g.selectNodeContents(b); for (const q of g.getClientRects()) if (q.left < c.right - 1 && q.right > c.left + 1 && q.top < c.bottom - 1 && q.bottom > c.top + 1) over++; } return { over, paper: !!e.querySelector('.cr-hub-paper') }; });
      ok(`${r.tag}: 첫날에도 상점의 판이 약속의 글을 가리지 않는다`, size === '844x390' ? x === null : !!x && !x.over, JSON.stringify(x)); await r.done();
    }
    // 세 모양(가는 중 · 지켰다 · 못 지켰다)과, 신문의 제목이 두 줄인 날. 신문은 단추를 건드리지 않는다
    const states = new Set();
    for (const [id, doc] of [['V02', D.quarter], ['V01', D.quarter], ['V12', D.quarter], ['V11', D.quarter], ['V09', D.final]]) {
      const s = structuredClone(doc); s.season.wish = { pick: id, show: [id] };
      const w = G.wishOf(s), r = await at('wish.' + id, s), pic = picOf(r, 'big', size), seen = async () => r.pg.evaluate(() => { const e = window.__cr.ui.cur.el.querySelector('.cr-wishrow'); return e && e.checkVisibility() ? e.innerText.replace(/\s+/g, ' ') : ''; });
      states.add(w.state);
      // 기기의 글자 크기로 잰다 (글을 바꾸고 → 키우고 → 자리를 다시 짜고 → 잰다)
      const room = []; for (const twice of [0, 1, 0]) {
        await r.pg.evaluate((two) => { const b = window.__cr.ui.cur.el.querySelector('.cr-hub-paper > b'); if (!b) return; const was = b.dataset.was || (b.dataset.was = b.textContent); b.textContent = two ? `${was} ${was}` : was; window.dispatchEvent(new Event('resize')); }, twice);
        await r.pg.evaluate(deviceZoom, [Number(ZOOM), true]);
        const n = await r.pg.evaluate(() => { const e = window.__cr.ui.cur.el, p = e.querySelector('.cr-hub-paper'); return p && Math.round(e.querySelector('.cr-next').getBoundingClientRect().top - p.getBoundingClientRect().bottom); }); if (n !== null) room.push(n);
        await r.pg.evaluate(deviceZoom, [Number(ZOOM), false]);
      }
      ok(`${r.tag}: 신문이 단추 위에서 끝난다 (제목이 두 줄이어도)`, room.every((x) => x >= 0), room.join());
      const hub = await seen(); await r.look('big.hub.' + id); await pic('03_hub_' + id);
      if (touch) await r.tap('.cr-tab', '리그'); else { await r.focus('go'); await r.key('KeyE', 2, 500); }
      await r.until('career_league', 600); const tab = await seen(); await r.look('big.league.' + id); await pic('04_league_' + id);
      const far = id === 'V01' ? `${w.now}위` : `${Math.min(w.now, w.need)}/${w.need}`;
      ok(`${r.tag}: 약속과 진행과 상이 리그 탭에 있다`, tab.includes(far) && (w.state === 'on' ? /지키면 [\d,]+ 코인/.test(tab) : tab.includes(TEXT_CUP[w.state === 'ok' ? 'career.wish.done' : 'career.wish.lost'])) && tab.startsWith('약속'), tab);
      ok(`${r.tag}: 구단 화면에도 있다 (자리가 있는 화면)`, size === '844x390' ? !hub : hub === tab, hub);
      await r.done();
    }
    ok(`big ${size}: 약속의 세 모양을 모두 보았다`, states.size === 3, [...states].join());
    // 2. 8강: 강해진 막대가 표시되고, 이기면 4강 진출이 맨 먼저다. 다음 컵의 상대와 다음 리그의 경기가 따로 적힌다
    {
      const s0 = D.quarter, r = await at('quarter', s0), pic = picOf(r, 'big', size), up = rose(s0);
      await r.must('go'); await r.until('career_prematch', 900); const tx = await flat(r);
      ok(`${r.tag}: 리그의 상대가 컵의 날에 강해진 만큼이 막대마다 적힌다`, up.some(Boolean) && (await marks(r)).join() === up.join() && tx.includes(TEXT_CUP['career.cup.say.3']), up.join(' '));
      ok(`${r.tag}: '다음 경기로' 만 눌러 온 선수도 첫 컵의 경기 앞에서 컵이 무엇인지 읽는다`, tx.includes(what));
      ok(`${r.tag}: 같은 리그의 구단에게 '큰 구단' 이라고 하지 않는다`, !tx.includes(TEXT_CUP['career.cup.say.0'])); { const tree = await r.pg.evaluate(() => { const e = window.__cr.ui.cur.el.querySelector('.cr-cupday-say > .cr-tree'); return !!e && e.checkVisibility(); }); ok(`${r.tag}: 네모난 화면의 빈자리에만 작은 대진표가 있다`, tree === (size === '1000x755'), String(tree)); } await r.look('big.quarter'); await pic('05_quarter');
      await r.bend('W'); await r.must('go'); await r.until('career_post', 1250); await pic('06_band'); await r.wait(2600); await r.calm();
      const s = await r.state(), b = G.cupBoard(s).cols[1].find((x) => x.home === s.club.id || x.away === s.club.id), foe = say('career.cup.foe', { round: '4강', club: G.clubName(G.getClub(b.home === s.club.id ? b.away : b.home)) }), hit = await r.strikes(), post = await flat(r);
      ok(`${r.tag}: 크게 말하는 것은 4강 진출 하나다`, hit.length === 1 && hit[0][1] === '4강 진출!' && hit[0][2] === foe, JSON.stringify(hit));
      ok(`${r.tag}: 다음 컵의 상대와 다음 리그의 경기를 따로 말한다`, post.includes(foe) && post.includes(next(s)) && !post.includes('다음에는'), foe + ' / ' + next(s)); await r.look('big.post'); await pic('07_post');
      await r.done();
    }
    // 3. 결승에서 이기고 '다음 경기로' 만 누른다: 마지막 라운드에 무엇이 걸렸는지 결과 화면과 경기 앞에 모두 있고, 우승하면 우승이 맨 먼저다
    {
      const r = await at('final', D.final), pic = picOf(r, 'big', size);
      await r.must('go'); await r.until('career_prematch', 900);
      ok(`${r.tag}: 결승 앞에 상금이 있다`, (await flat(r)).includes(prize(D.final)) && (await marks(r)).join() === rose(D.final).join() && !(await flat(r)).includes(what), prize(D.final)); await r.look('big.final'); await pic('08_final');
      await r.bend('W'); await r.must('go'); await r.until('career_post', 1250); await pic('09_band'); await r.wait(2600); await r.calm();
      const s = await r.state(), hit = await r.strikes(), post = await flat(r);
      ok(`${r.tag}: 크게 말하는 것은 컵 우승 하나다`, hit.length === 1 && hit[0][1] === '골이야컵 우승!', JSON.stringify(hit));
      ok(`${r.tag}: 결승의 다음 날에 리그의 마지막 라운드와 걸린 것을 말한다`, post.includes(next(s)) && post.includes(stake(s)), `${next(s)} ${stake(s)}`); await r.look('big.final.post'); await pic('10_post');
      { const x = structuredClone(s), y = await at('told', x); ok(`${y.tag}: 컵을 뛰어 본 선수에게는 컵이 무엇인지 다시 말하지 않는다`, !(await flat(y)).includes(what)); await y.done(); }
      await r.must('next'); await r.until('career_cup_win', 1800); await r.must('next'); await r.until('career_news', 1500); await r.must('ok'); await r.until('career_prematch', 900);
      ok(`${r.tag}: 마지막 라운드의 경기 앞에 걸린 것이 있다`, (await ko(r)) === stake(s), await ko(r)); await r.look('big.last'); await pic('11_last');
      await r.bend('W'); await r.must('go'); await r.until('career_post', 950); await pic('12_band'); await r.wait(2600); await r.calm();
      const all = await r.strikes();
      ok(`${r.tag}: 우승을 정한 경기의 뒤에는 우승이 맨 먼저다`, (await r.state()).season.end.champ && all.length === 2 && all[1][1] === '우승!', JSON.stringify(all)); await r.look('big.champ'); await pic('13_champ');
      await r.done();
    }
    // 4. 마지막 라운드의 긴 말과 잔류, 스페셜이 걸린 날의 자리
    for (const k of ['need', 'safe', 'sp']) { const r = await at(k, D[k]), pic = picOf(r, 'big', size); await r.must('go'); await r.until('career_prematch', 900); ok(`${r.tag}: 경기 앞에 걸린 것이 있다`, (await ko(r)) === stake(D[k]), await ko(r)); await r.look('big.' + k); await pic('14_' + k); await r.done(); }
    // 5. 단판에서 진 날에는 받은 물건을 크게 말하지 않고 아래에 적는다. 골든골로 이긴 날에는 그 말이 위에 선다 (소식만 손으로 적은 보고)
    {
      const play = (win, seed) => { const q = G.hashRng('flow.big.rep', seed), pre = G.preview(D.quarter), k = G.kickoff(D.quarter); for (;;) { const x = G.playBot(k.intent, pre, 'normal', q); if (x.winner === (win ? 0 : 1)) return G.applySummary(k.state, x, k.intent.context.career); } };
      const gift = { gift: ['hd_gat'], open: [], seen: [], set: [] }, L = play(false, 1), W = play(true, 2);
      for (const x of [L, W]) Object.assign(x.report, { gear: gift, teach: null, special: null, abil: { up: [], open: [] } }), x.report.xp.levels = [];
      W.report.cup.how = 'golden';
      const r = await at('gift', D.quarter), pic = picOf(r, 'big', size);
      const list = [['lost', L], ['golden', W]];
      await r.pg.evaluate((reps) => { window.__cr.hook = async () => { const m = await import('/src/ui/screens/career_post.js'); for (const [k, x] of reps) { window.__strikes.length = 0; window.__cr.at = k; await m.default(window.__cr.ui, { state: x.state, report: x.report }); } window.__cr.hook = null; }; }, list);
      await r.must('go'); await r.until('career_prematch', 900); await r.must('go');
      for (const [k] of list) {
        await r.pg.waitForFunction((n) => window.__cr.at === n && window.__cr.ui.cur && window.__cr.ui.cur.name === 'career_post', k, { timeout: 9000 }); await r.wait(4200); await r.calm();
        const hit = await r.strikes(), foot = await r.pg.evaluate(() => window.__cr.ui.cur.el.querySelector('.cr-foot-l').textContent);
        ok(`${r.tag}: ${k === 'lost' ? '진 날에는 띠가 없고' : '골든골로 이긴 날의 띠와'} 선물은 아래에 적힌다`, (k === 'lost' ? !hit.length : hit.length === 1 && hit[0][0] === '골든골!' && hit[0][1] === '4강 진출!') && foot.includes('선비의 갓'), JSON.stringify(hit) + ' ' + foot); await r.look('big.' + k); await pic('15_' + k);
        await r.must('next'); await r.wait(500);
      }
      await r.done();
    }
  },

  /** 옛 저장의 견본을 모두 열어 구단 · 리그 · 경기 앞 · 대진표를 하나씩 그린다. 4분쯤 걸려 ALL 에는 없다: 이름을 적어 부른다 */
  async olds(size) {
    const G = await rules(), r = await Rig.open('olds', { size, touch: size !== '1280x720', query: 'fast=1' + (ZOOM ? '&textzoom=' + ZOOM : '') }), bad = [], got = {};
    const dir = path.join(ROOT, 'tools/career/saves'), list = [];
    for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.json'))) { const j = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')); for (const [k, d] of Object.entries(j.me ? { one: j } : j)) { const x = d && (d.me ? d : d.doc); if (!x || !x.me) continue; const m = G.migrate(structuredClone(x)); if (!m.doc) { bad.push(f + ':' + k + ' ' + m.code); continue; } if (m.doc.club && m.doc.season) list.push([f + ':' + k, m.doc]); } }
    const only = opt('--old', ''), pic = picOf(r, 'olds', size); if (only) list.splice(0, list.length, ...list.filter(([k]) => k.includes(only)));      // --old T4_ready5 = 이름에 이 글이 든 저장만
    await seat(r, T9().T2_r2); await toHub(r);
    await r.pg.evaluate((docs) => { window.__cr.hook = async () => { const S = {}; for (const f of ['hub', 'league', 'prematch', 'cup']) S[f] = await import('/src/ui/screens/career_' + f + '.js');
      for (const [k, doc] of docs) for (const [f, fn, a] of [['hub', S.hub.default, { memory: {} }], ['league', S.league.default, {}], ...(doc.season.end ? [] : [['prematch', S.prematch.default, { level: (n) => doc }]]), ...(doc.season.cup ? [['cup', S.cup.careerCup || S.cup.default, {}]] : [])]) { window.__cr.at = k + ' ' + f; try { await fn(window.__cr.ui, { state: structuredClone(doc), ...a }); } catch (e) { (window.__cr.oldErr = window.__cr.oldErr || []).push(k + ' ' + f + ' ' + e.message); } }
      window.__cr.at = 'end'; await new Promise(() => {}); }; }, list);
    await r.must('go'); await r.until('career_prematch', 900); await r.must('go');
    let last = '', n = 0; const t0 = Date.now();
    while (Date.now() - t0 < Math.max(900000, list.length * 5000)) {      // 표본이 늘면 시간도 는다
      await r.pg.waitForFunction((x) => window.__cr.at === 'end' || (window.__cr.at && window.__cr.at !== x && window.__cr.ui.cur && window.__cr.ui.cur.name === 'career_' + window.__cr.at.split(' ').pop()), last, { timeout: 15000 }).catch(async (e) => { throw new Error(`멈춤: ${last} 다음 ${await r.pg.evaluate(() => window.__cr.at + ' | 화면 ' + (window.__cr.ui.cur && window.__cr.ui.cur.name) + ' | ' + (window.__cr.oldErr || []).join(' ; '))} (${n}장)`); });
      const at = await r.pg.evaluate(() => window.__cr.at); if (at === 'end') break; last = at; n += 1; const f = at.split(' ').pop(); got[f] = (got[f] || 0) + 1;
      await r.wait(260); await r.look(at); if (only) await pic(at.replace(/[^\w.]+/g, '_'));
      const x = await r.pg.evaluate(() => { const e = window.__cr.ui.cur.el, tx = e.innerText; return { bad: /undefined|NaN|career\.[a-z]+\.|\{\w+\}/.test(tx) ? tx.slice(0, 200) : '', wish: !!e.querySelector('.cr-wishrow'), ko: (e.querySelector('.cr-pre-ko') || {}).textContent || '', cup: tx.replace(/\s+/g, ' ').includes('여덟 구단이 세 번의') }; });
      if (x.bad) bad.push(at + ' ' + x.bad); for (const k of ['wish', 'ko', 'cup']) if (x[k]) got[f + '.' + k] = (got[f + '.' + k] || 0) + 1;
      for (let z = 0; z < 6; z++) { await r.hit(f === 'cup' ? 'ok' : 'go'); await r.wait(260); if ((await r.pg.evaluate(() => window.__cr.at)) !== at) break; if (z === 1) got['again.' + f] = (got['again.' + f] || 0) + 1; }
    }
    const err = await r.pg.evaluate(() => window.__cr.oldErr || []);
    ok(`olds ${size}: 저장 ${list.length}벌의 화면 ${n}장`, !bad.length && !err.length && got.hub === list.length && got.league === list.length, JSON.stringify(got) + bad.concat(err).slice(0, 12).map((x) => '\n      ' + x).join('')); await r.done();
  },

  async skip(size) {
    const touch = size !== '1280x720', query = 'fast=1' + (ZOOM ? '&textzoom=' + ZOOM : ''), t9 = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools/career/saves/t9.json'), 'utf8'));
    const r = await Rig.open('skip', { size, touch, query }), pic = picOf(r, 'skip', size), pre = async () => { await r.must('go'); await r.until('career_prematch', 900); };
    await seat(r, t9.T2_r0); await toHub(r); await pre();
    if (!(await r.keys()).includes('skip')) { await r.ctx.close(); return skipOf('skip ' + size, '결과만 보기의 단추나 규칙이 아직 없다 (가 · 라)'); }
    await r.look('skip.prematch'); await pic('01_prematch');
    const s0 = await r.state();
    await r.must('skip'); await r.wait(500); await r.look('skip.ask'); await pic('02_ask');
    ok(`${r.tag}: 물을 때까지는 아무것도 바뀌지 않는다`, (await r.disk()).season.round === s0.season.round);
    await r.answer('결과 보기'); await r.until('career_skip', 0);
    const s1 = await r.state();
    ok(`${r.tag}: 결과가 보일 때 이미 저장되어 있다`, s1.season.round === s0.season.round + 1 && s1.season.skips.length === 1 && (await r.disk()).season.round === s1.season.round, s1.season.results.at(-1));
    await r.wait(900); await r.look('skip.done'); await pic('03_done');
    await r.page(); await toHub(r);
    const s2 = await r.state();
    ok(`${r.tag}: 결과가 마음에 들지 않아 꺼도 같은 결과다`, JSON.stringify([s2.season.results, s2.season.tables, s2.wallet, s2.season.skips]) === JSON.stringify([s1.season.results, s1.season.tables, s1.wallet, s1.season.skips]));
    // 킥오프한 경기는 넘길 수 없다
    await pre(); await r.pg.evaluate(() => { window.__cr.slow = true; }); await r.must('go'); await r.until('match', 200); await r.page(); await toHub(r); await pre();
    ok(`${r.tag}: 킥오프한 경기는 결과만 볼 수 없다`, !(await r.keys()).includes('skip') && (await r.state()).season.tries === 1, (await r.keys()).join(' '));
    await r.done();
    // 한 시즌에 두 번까지: 처음부터 되는 대로 넘기고, 안 되는 날에는 뛰어서 마지막 두 라운드까지 간다
    const w = await Rig.open('skip.twice', { size, touch, query });
    await seat(w, t9.T2_r0); await toHub(w);
    const did = [], late = [];
    for (let i = 0; i < 9; i++) {
      const s = await w.state(), was = s.season.skips.length;
      if ((await w.name()) !== 'career_hub' || s.season.round >= 6) break;
      await w.must('go'); await w.until('career_prematch', 700);
      const k = await w.keys();
      if (s.season.round >= 5 || k.includes('board')) late.push(k.includes('skip'));
      if (k.includes('skip')) { did.push(s.season.round); await w.must('skip'); await w.wait(450); await w.answer('결과 보기'); await w.until('career_skip', 700); await w.must('next'); await w.until('career_hub', 700); if ((await w.state()).season.skips.length !== was + 1) break; continue; }
      await w.bend('L'); await w.must('go'); await w.until('career_post', 2600); await w.hit('hub'); await w.until('career_hub', 500);
    }
    ok(`${w.tag}: 한 시즌에 두 번까지만이다`, did.join() === '0,1' && (await w.state()).season.skips.length === 2, `${did.map((x) => x + 1).join(' · ')}라운드`);
    ok(`${w.tag}: 컵의 날과 마지막 두 라운드에는 단추가 없다`, late.length >= 2 && !late.includes(true) && (await w.state()).season.round === 6, late.join(' '));
    await w.done();
    const q = await Rig.open('skip.last', { size, touch, query });
    await seat(q, t9.T2_r5); await toHub(q); await q.must('go'); await q.until('career_prematch', 700);
    ok(`${q.tag}: 두 번이 남아 있어도 마지막 두 라운드는 뛴다`, !(await q.keys()).includes('skip') && (await q.state()).season.skips.length === 0, (await q.keys()).join(' '));
    await q.done();
  },

  async award(size) {
    const touch = size !== '1280x720', query = 'fast=1' + (ZOOM ? '&textzoom=' + ZOOM : ''), D = await awardDocs();
    if (!D.has) skipOf('award ' + size, '상을 뽑는 셈이 아직 껍데기다 (가)');
    for (const [name, doc] of Object.entries(D).filter(([, d]) => d)) {
      const r = await Rig.open('award.' + name, { size, touch, query }), pic = picOf(r, 'award', size), prize = name === 'has';
      await seat(r, doc); await toHub(r); await r.must('go'); await r.until('career_prematch', 900); await r.bend(prize ? 'W' : 'L'); await r.must('go'); await r.until('career_post', 0);
      const s0 = await r.state();
      ok(`${r.tag}: 마지막 경기의 기록이 뜰 때 시즌 끝까지 저장되어 있다`, !!s0.season.end && JSON.stringify((await r.disk()).season.end) === JSON.stringify(s0.season.end), JSON.stringify(s0.season.end.awards));
      await r.wait(2700);
      const toEnd = async () => { for (let i = 0; i < 12 && !/career_(awards|season_end)/.test(await r.name()); i++) { const k = await r.keys(); await r.hit(['next', 'go', 'ok'].find((x) => k.includes(x)) || k[0]); await r.wait(900); } };
      await toEnd();
      if (prize) { ok(`${r.tag}: 상을 받은 시즌은 시상식이 먼저다`, (await r.name()) === 'career_awards', await r.name()); await r.wait(1500); await r.look('award'); await pic('01_award'); }
      else ok(`${r.tag}: 상이 없으면 시상식도 없다`, (await r.name()) === 'career_season_end', await r.name());
      await r.page(); await toHub(r);
      ok(`${r.tag}: 시상식 앞에서 꺼도 시즌 끝은 그대로다`, JSON.stringify((await r.state()).season.end) === JSON.stringify(s0.season.end) && (await r.state()).wallet.coin === s0.wallet.coin);
      await toEnd(); if ((await r.name()) === 'career_awards') { await r.wait(700); await r.hit('next'); }
      await r.until('career_season_end', 2700); await r.look('award.end'); await pic(prize ? '02_end' : '03_end_none');
      // 서명 앞: 계약서를 펴고 끈다 → 아직 옛 팀이고 제안은 그대로다
      const go = async () => { await r.wait(400); await r.must('o' + s0.season.end.pick); await r.wait(300); if ((await r.name()) === 'career_season_end') await r.must('go'); await r.until('career_sign', 900); };
      await go(); await r.look('award.sign'); await pic(prize ? '04_sign' : '05_sign');
      await r.page(); await toHub(r);
      const s1 = await r.state();
      ok(`${r.tag}: 서명 앞에서 꺼도 옛 팀의 시즌 끝이고 제안은 그대로다`, s1.club.id === s0.club.id && s1.season.n === s0.season.n && JSON.stringify(s1.season.end.offers) === JSON.stringify(s0.season.end.offers));
      await toEnd(); if ((await r.name()) === 'career_awards') { await r.wait(700); await r.hit('next'); }
      await r.until('career_season_end', 2700); await go(); await r.hold(950); await r.wait(500);
      const s2 = await r.disk();
      ok(`${r.tag}: 도장이 찍히면 바로 저장된다`, s2.season.n === s0.season.n + 1 && !s2.season.end);
      await r.page(); await toHub(r);
      ok(`${r.tag}: 도장 뒤에 끄면 새 시즌에 있다`, (await r.state()).season.n === s0.season.n + 1 && (await r.state()).club.id === s2.club.id);
      await r.done();
    }
  },

  async deal(size) {
    const touch = size !== '1280x720', query = 'fast=1' + (ZOOM ? '&textzoom=' + ZOOM : ''), top = (await rules()).OPEN_TIER >= 4 ? 4 : 3, doc = await offerDoc(top);
    if (!doc) return skipOf('deal ' + size, '제안이 없다');
    const r = await Rig.open('deal', { size, touch, query }), pic = picOf(r, 'deal', size), at = doc.season.end.offers.findIndex((o) => o.tier === top), old = doc.club.id;
    const paper = async (i) => {
      await r.must('go');
      for (let k = 0; k < 12 && (await r.name()) !== 'career_season_end'; k++) { await r.wait(900); if ((await r.name()) === 'career_season_end') break; const ks = await r.keys(); await r.hit(['next', 'ok'].find((x) => ks.includes(x)) || ks[0]); }
      await r.until('career_season_end', 2700); await r.must('o' + i); await r.wait(300); if ((await r.name()) === 'career_season_end') await r.must('go'); await r.until('career_sign', 1200);
      return (await r.pg.evaluate(() => [...window.__cr.ui.cur.el.querySelectorAll('.cr-wish-one')].map((x) => x.textContent))).join(' / ');
    };
    const page = async (k) => { if ((await r.keys()).includes('page.' + k) && await r.pg.evaluate((x) => { const n = window.__cr.ui.cur.items.find((y) => y.key === 'page.' + x); return n.el.checkVisibility({ visibilityProperty: true }); }, k)) { await r.must('page.' + k); await r.wait(200); } };
    await seat(r, doc); await toHub(r);
    const w1 = await paper(at), keys = await r.keys(), cards = keys.includes('card0');
    if (!keys.includes('wish0')) { await r.ctx.close(); return skipOf('deal ' + size, '약속의 칸이 아직 없다 (가 · 마)'); }
    ok(`${r.tag}: 약속은 셋이고 카드는 컵케이크부터다`, keys.filter((k) => /^wish/.test(k || '')).length === 3 && cards === (top >= 4), keys.join(' '));
    await r.look('deal.sign'); await pic('01_sign');
    if (cards) { await r.must('card2'); await r.wait(200); await r.look('deal.card'); await pic('02_card'); }
    await page('wish'); await r.must('wish2'); await r.wait(200); await r.look('deal.wish'); await pic('03_wish');
    await r.page(); await toHub(r);
    ok(`${r.tag}: 고르기만 하고 끄면 옛 팀이고 제안도 그대로다`, (await r.state()).club.id === old && JSON.stringify((await r.state()).season.end) === JSON.stringify((await r.disk()).season.end) && JSON.stringify((await r.state()).season.end.offers) === JSON.stringify(doc.season.end.offers));
    ok(`${r.tag}: 다시 펴도 같은 약속 셋이다`, (await paper(at)) === w1 && !!w1, w1);
    if (cards) { await r.must('card2'); await r.wait(150); }
    await page('wish'); await r.must('wish1'); await r.wait(200); await r.hold(950); await r.wait(500);
    const s1 = await r.disk(), W = s1.season.wish;
    ok(`${r.tag}: 도장이 찍히면 고른 약속과 카드가 저장된다`, s1.season.n === doc.season.n + 1 && s1.club.tier === top && !!W && W.show.length === 3 && W.pick === W.show[1] && s1.club.card === (cards ? 'fame' : null), `${JSON.stringify(W)} ${s1.club.card}`);
    await r.page(); await toHub(r);
    const s2 = await r.state();
    ok(`${r.tag}: 다시 켜도 그대로다`, JSON.stringify([s2.season.wish, s2.club, s2.wallet]) === JSON.stringify([s1.season.wish, s1.club, s1.wallet])); await r.look('deal.hub'); await pic('04_hub');
    if (cards) {
      const G = await rules(), q = G.hashRng('flow.deal'); let s = G.migrate(s1).doc;
      while (!G.seasonOver(s)) s = G.one(s, 'good', q, true);
      const i = s.season.end.offers.findIndex((o) => o.tier >= 4);
      if (i >= 0) { await seat(r, s); await toHub(r); await paper(i); ok(`${r.tag}: 다음 계약서에는 지난번 카드가 놓여 있다`, await r.pg.evaluate(() => [...window.__cr.ui.cur.el.querySelectorAll('.cr-card-one')].findIndex((x) => x.classList.contains('k2-on')) === 2)); await pic('05_prev'); }
    }
    await r.done();
  },

  async press(size) {
    const touch = size !== '1280x720', query = 'fast=1' + (ZOOM ? '&textzoom=' + ZOOM : ''), doc = await offerDoc(5);
    if (!doc) return skipOf('press ' + size, '케이크 리그가 아직 열리지 않았다 (OPEN_TIER 5 부터)');
    for (const cut of [true, false]) {
      const r = await Rig.open(cut ? 'press.cut' : 'press', { size, touch, query }), pic = picOf(r, 'press', size);
      await seat(r, doc); await toHub(r); await r.must('go');
      for (let i = 0; i < 12 && (await r.name()) !== 'career_season_end'; i++) { await r.wait(900); if ((await r.name()) === 'career_season_end') break; const k = await r.keys(); await r.hit(['next', 'ok'].find((x) => k.includes(x)) || k[0]); }
      await r.until('career_season_end', 2700);
      const at = doc.season.end.offers.findIndex((o) => o.tier === 5);
      await r.must('o' + at); await r.wait(300); if ((await r.name()) === 'career_season_end') await r.must('go');
      await r.until('career_sign', 1200); await r.look('press.sign'); if (!cut) await pic('01_sign');
      await r.hold(950); await r.wait(500);
      const s1 = await r.disk();
      ok(`${r.tag}: 도장이 찍히면 질문 앞에서 이미 저장되어 있다`, s1.club.tier === 5 && s1.season.n === doc.season.n + 1);
      if (cut) {
        await r.wait(900); await r.page(); await toHub(r);
        const s2 = await r.state();
        ok(`${r.tag}: 답하기 전에 꺼도 계약과 기사가 남는다`, s2.club.id === s1.club.id && s2.news.at(-1).s === s2.season.n, s2.news.at(-1).kind);
      } else {
        for (let i = 0; i < 20 && !(await r.keys()).includes('say0'); i++) await r.wait(400);
        await r.look('press.ask'); await pic('02_ask');
        const k = (await r.keys()).filter((x) => /^say[012]$/.test(x || ''));
        if (ok(`${r.tag}: 기자가 묻고 세 답이 있다`, k.length === 3, (await r.keys()).join(' '))) {
          await r.must('say1'); await r.wait(300);
          if ((await r.name()) === 'career_sign') { const act = (await r.keys()).includes('ok'); if (act) await r.must('ok'); else await r.key('Enter'); }
          await r.until('career_news', 1500); await r.look('press.news'); await pic('03_news');
        }
        const d = await r.disk();
        ok(`${r.tag}: 답이 그 기사에 적혀 저장된다`, d.news.at(-1).slots.say === 1, JSON.stringify(d.news.at(-1).slots));
      }
      await r.done();
    }
  },

  async ladder(size) {
    const touch = size !== '1280x720', pg = await ladderDocs();
    for (const [name, doc] of Object.entries(pg)) {
      const r = await Rig.open('ladder.' + name, { size, touch, query: 'fast=1' + (ZOOM ? '&textzoom=' + ZOOM : '') }), pic = picOf(r, 'ladder', size), go = (sel, tx) => (touch ? r.tap(sel, tx) : r.key('Enter'));
      await seat(r, doc);
      await r.until('title', 100); await go('button'); await r.until('menu', touch ? 450 : 100); await go('button'); await r.until('career_slots', 500); await go('.cr-slot'); await r.until('career_hub', 700);
      await r.look(name + '.hub'); await pic(name + '_hub');
      if (doc.season.end) {
        await go('.cr-next');
        await r.wait(900);
        if ((await r.name()) === 'career_news') { await r.look(name + '.news'); await pic(name + '_news'); if (touch) await r.tap('.cr-btn-main'); else await r.key('Enter'); }
        await r.wait(600);
        if ((await r.name()) === 'career_awards') { await r.wait(900); await r.look(name + '.awards'); await pic(name + '_awards'); await r.hit('next'); }
        await r.until('career_season_end', 2700); await r.look(name + '.end'); await pic(name + '_end');
        { const x = await r.text(), wait = /그 위의 리그는 준비하고 있습니다/.test(x), last = OPEN_TIER < 5 && name.startsWith(`t${OPEN_TIER}_`); ok(`${r.tag}: 시즌 끝의 글`, wait === last, `그 위의 리그 ${wait ? '준비' : '제안'}`); }      // 지금 가장 높은 리그에서만: 남든 내려가든 그 위는 준비하고 있다
      } else {
        await r.focus('go'); await r.key('KeyE'); await r.until('career_player', 500); await r.look(name + '.player'); await r.key('KeyE'); await r.until('career_league', 500);
        // 기사가 일곱을 넘으면 굴리는 목록이라 맨 아래 줄이 반만 보인다: 그때는 재지 않고 그림만 남긴다
        for (const p of ['table', 'fixtures', 'goals', 'scout', 'news']) if ((await r.focus('p.' + p)) >= 0) { await r.wait(120); if (p !== 'news' || doc.news.length < 7) await r.look(`${name}.league.${p}`); await pic(`${name}_league_${p}`); }
      }
      await r.done();
    }
  },

  async shots(size) {
    fs.mkdirSync(OUT, { recursive: true });
    const touch = size !== '1280x720';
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
      if (n === 'career_prematch') { await r.wait(420); await go('.cr-kick'); } else if (n === 'career_post') { await r.wait(480); if (touch) await r.tap('.cr-btn-main'); else await r.next(); }
      await r.wait(150);
    }
    await r.until('career_season_end', 2700); await shot('10_season_end');
    await go('.cr-offer', '추천'); await r.until('career_sign', 900); await r.hold(); await r.wait(1100); await shot('03_sign_pen'); await r.until('career_news', 900); await shot('04_news_weekly');
    // 새 시즌 첫 경기 앞: 권역 리그의 허브와 이름 · 등 번호 바꾸기
    await r.key('Enter'); await r.until('career_prematch', 600); await shot('05_prematch_region');
    await r.key('Escape'); await r.until('career_hub', 500); await shot('07_hub_region'); await r.key('KeyE'); await r.until('career_player', 400);
    if ((await r.focus('name')) < 0) { await r.focus('look'); await r.key('Enter'); await r.until('career_look', 400); await r.focus('name'); }
    await r.key('Enter'); await r.until('career_create', 500); await shot('08_player_rename');
    // 저장 칸으로 돌아와 선수가 있는 칸
    await r.key('Escape'); await r.wait(300); if ((await r.name()) === 'career_look') await r.key('Escape'); await r.until('career_player', 400); await r.key('Escape'); await r.until('career_hub', 400); await r.key('Escape'); await r.until('career_slots', 500); await shot('01_slots_player');
    ok(`${r.tag}: 열 화면을 찍었다`, ['slots', 'create', 'sign', 'news', 'prematch', 'post', 'hub', 'player', 'league', 'season_end'].every((n) => r.screens.has('career_' + n)), OUT);
    await r.done();
  },
};

const t0 = Date.now();
for (const name of want) {
  if (!PARTS[name]) { console.log(`모르는 묶음 ${name}. 있는 것: ${Object.keys(PARTS).join(' ')}`); process.exit(2); }
  for (const size of name === 'keys' || name === 'tries' ? [''] : sizes) {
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
console.log(`${fail ? 'FAIL' : 'PASS'}  통과 ${pass} · 실패 ${fail}${skipped ? ` · 건너뜀 ${skipped}` : ''} · ${((Date.now() - t0) / 1000).toFixed(0)}초`);
process.exit(fail ? 1 : 0);
