#!/usr/bin/env node
// tools/simtest/range_cue.mjs — 슛 게이지 곁의 거리 표시가 규칙과 같은 말을 하는가 (12.1). 진짜 브라우저 · 진짜 손가락, 1분 안.
//
//   node tools/simtest/range_cue.mjs [--root 나무] [--jobs 3] [--quick | --all] [--json 파일]
//
// 화면 셋(1000x755 · 1000x609 · 844x390) × 글자 배율 둘(1 · 1.3) × 공격 방향 둘에서(보통은 엇갈려 여섯, --all 이면 열둘), 여러 자리에 서서 슛 단추와 필살기 단추를 누르고 있는 동안 한 틱마다 본다.
//   words    갈래의 글 = sim/range.js shotRange 가 지금 거리에서 말하는 갈래. 게이지가 서 있는 동안 늘 있다 (공이 그 자리를 지날 때만 비운다)
//   left     필살 슛의 % = 남은 힘. 공이 떠난 순간 sim 이 정한 값(wayLeft)과 10 %p 안
//   gold     금색 칸의 자리 = pf … pt + 1 (54틱의 막대에서 ±0.7 px). 멀어서 좁아졌으면 줄무늬가 금색 칸을 품고 더 넓다, 가까우면 없다
//   judge    칸의 첫 틱 · 끝 틱과 그 하나 밖에서 떼어 본다: 뗄 때 막대가 금색이었는가 = 퍼펙트로 판정됐는가
//   place    글자 13 px 이상(기기에서의 크기), 화면 안, 공 · 터치 단추 · 판을 가리지 않는다
//   cost     킥오프 뒤 새 칸을 만들지 않고, 게이지를 그리는 동안 자리를 재지 않으며, 글은 바뀔 때만 적는다

import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { writeFileSync } from 'node:fs';

const HERE = dirname(fileURLToPath(import.meta.url)), argv = process.argv.slice(2);
const opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 && i + 1 < argv.length ? argv[i + 1] : d; };
const ROOT = resolve(opt('root', join(HERE, '../..'))), JOBS = +opt('jobs', 3), QUICK = argv.includes('--quick'), T0 = Date.now();

function playwright() {
  for (const t of [join(ROOT, 'package.json'), '/opt/node-tools/node_modules/', import.meta.url]) { try { return createRequire(t)('playwright'); } catch { /* 다음 */ } }
  throw new Error('playwright 를 찾지 못함');
}

/** 가짜 시계: 그림 한 장이 언제나 1/60 초 */
const CLOCK = `(() => {
  const st = setTimeout.bind(window), R = { raf: requestAnimationFrame.bind(window), now: performance.now.bind(performance) };
  const F = window.__c = { on: false, t: 0, q: [] };
  window.requestAnimationFrame = (fn) => { if (F.on) return F.q.push(fn); return R.raf((t) => { if (F.on) F.q.push(fn); else fn(t); }); };
  performance.now = () => (F.on ? F.t : R.now());
  F.start = () => { F.t = R.now(); F.on = true; };
  F.adv = async (n) => { for (let i = 0; i < n; i++) { F.t += 1000 / 60; const q = F.q; F.q = []; for (const f of q) f(F.t); if (i % 8 === 7) await new Promise((r) => st(r, 0)); } await new Promise((r) => st(r, 0)); };
})();`;

/** 페이지 안의 도구 */
const TOOLS = async () => {
  const hk = window.__hk, X = await import('/src/sim/range.js'), L = 24, help = hk.ctx.ui.hud.help, W = (window.__w = { spy: 0, made: 0, texts: 0, X });
  const at = (p) => Math.hypot((p.team ? -L : L) - p.x, p.z);
  // 게이지를 그리는 동안의 자리 재기
  let inside = 0;
  const charge = help._charge; help._charge = function (...a) { inside++; try { return charge.apply(this, a); } finally { inside--; } };
  const gb = Element.prototype.getBoundingClientRect; Element.prototype.getBoundingClientRect = function () { if (inside) W.spy++; return gb.call(this); };
  for (const [C, k] of [[HTMLElement, 'offsetWidth'], [HTMLElement, 'offsetHeight'], [Element, 'clientWidth'], [Element, 'clientHeight']]) { const d = Object.getOwnPropertyDescriptor(C.prototype, k); Object.defineProperty(C.prototype, k, { ...d, get() { if (inside) W.spy++; return d.get.call(this); } }); }
  new MutationObserver((list) => { for (const r of list) { for (const n of r.addedNodes) { if (n.nodeType === 1 && /hud-(range|charge)/.test(n.className)) W.made++; if (n.nodeType === 3 && r.target.className === 'hud-range-t') W.texts++; } } }).observe(help.root, { childList: true, subtree: true });
  const box = (e) => { if (!e) return null; const r = gb.call(e); return r.width > 0 ? { x0: r.left, y0: r.top, x1: r.right, y1: r.bottom } : null; };
  W.see = (id) => {
    const m = hk.match, p = m.players[id], a = p.act || {}, r = box(help.rangeEl), sp = p.sub === 'special', d = at(p);
    const o = { tick: m.tick, t: p.stateTick, st: p.state === 'charge' ? p.sub : p.state, d, text: help.rangeText.textContent, box: r, bar: box(help.chargeEl), zone: box(help.chargeZone), ghost: box(help.chargeGhost), gold: help.chargeFill.classList.contains('hud-perfect'), pf: a.perfectFrom, pt: a.perfectTo, max: a.max, cine: !!m.cine, req: a.requested, cut: help.gauge.cut };
    if (p.state === 'charge') { const R = X.shotRange(p, sp ? Math.max(0, d - help.range.lead) : d, false); o.want = R.zone; o.left = R.left; o.near = X.shotRange(p, d - 0.3).zone + X.shotRange(p, d + 0.3).zone; }
    if (r) { const hit = (z) => Math.min(r.x1, z.x1) - Math.max(r.x0, z.x0) > 1 && Math.min(r.y1, z.y1) - Math.max(r.y0, z.y0) > 1; o.over = help.zones.filter(hit).length; const B = help.ballBox; o.ball = B.on && hit(B); o.out = r.x0 < 0 || r.y0 < 0 || r.x1 > innerWidth || r.y1 > innerHeight; o.fs = parseFloat(getComputedStyle(help.rangeText).fontSize); }
    else { const B = help.ballBox; o.ball = false; o.fs = 0; o.hidBall = B.on; }
    return o;
  };
  W.stage = ({ H, d, z, ki }) => {
    const m = hk.match, sg = H ? -1 : 1, c = m.teams[H].ctrl, me = c % 5 === 0 ? H * 5 + 2 : c, x = sg * (L - Math.sqrt(Math.max(0, d * d - z * z))), yaw = sg * Math.PI / 2, S = (o) => hk.scenario(o);
    if (me !== c) S({ type: 'ctrl', player: me });
    const far = [[0, -12], [-6, 12], [-9, -9], [-12, 10]]; let k = 0, j = 0;
    for (let i = 0; i < 10; i++) { if (i === me) continue; const mine = Math.floor(i / 5) === H; if (i % 5 === 0) S({ type: 'place', player: i, x: (mine ? -1 : 1) * sg * 22.6, z: 0, yaw: mine ? yaw : -yaw, fresh: true }); else if (mine) S({ type: 'place', player: i, x: -sg * (8 + 3 * j++), z: -10 + 6 * j, yaw, fresh: true }); else S({ type: 'place', player: i, x: sg * far[k][0], z: far[k++][1], yaw: -yaw, fresh: true }); }
    S({ type: 'place', player: me, x, z, yaw, fresh: true }); S({ type: 'give', player: me }); S({ type: 'ki', value: ki ? 3 : 0, team: H });
    return me;
  };
  W.hold = async (id, n, stop) => { const out = []; for (let i = 0; i < n; i++) { await window.__c.adv(1); const o = W.see(id); out.push(o); if (stop !== undefined && o.st === 'shot' && o.t >= stop - 1e-6) break; if (i > 6 && o.st !== 'shot' && o.st !== 'special') break; } return out; };
};

async function page(browser, url, size, zoom, H, say) {
  const [w, h] = size.split('x').map(Number), ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, hasTouch: true, isMobile: true }), pg = await ctx.newPage(), name = `${size} 글자 ${zoom} ${H ? '왼쪽' : '오른쪽'}으로`;
  const bad = [], ok = (v, what, more) => { say.n++; if (!v) bad.push(`${name} ${what} ${more === undefined ? '' : JSON.stringify(more)}`); return v; };
  pg.on('pageerror', (e) => bad.push(name + ' 오류 ' + String(e).slice(0, 200)));
  await pg.addInitScript(CLOCK);
  await pg.goto(`${url}/?auto=match&human=${H}&device=touch&touch=1&home=kor&away=fra&seed=11&half=300&tips=0&pitch=grass&quality=low&mute=1&textzoom=${zoom}`, { waitUntil: 'load', timeout: 60000 });
  await pg.waitForFunction(() => window.__hk && window.__hk.readyState === 'ready' && window.__hk.match, null, { timeout: 90000 });
  await pg.evaluate(() => { window.__hk.ctx.stage.post.render = () => {}; window.__c.start(); });
  await pg.evaluate(TOOLS);
  const cdp = await ctx.newCDPSession(pg), adv = (n) => pg.evaluate((n) => window.__c.adv(n), n), phase = () => pg.evaluate(() => window.__hk.match.phase);
  const btn = (k) => pg.evaluate((k) => { const r = window.__hk.ctx.ui.touch.btn[k].el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, id: 1, radiusX: 8, radiusY: 8, force: 1 }; }, k);
  const down = async (k) => cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [await btn(k)] }), up = () => cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  const calm = () => pg.evaluate(() => { const m = window.__hk.match; return m.phase === 'play' && !m.cine && m.ball.mode !== 'special' && !(m.spx && m.spx.live.length); });
  const ready = async (n) => { for (let i = 0; i < 160; i++) { if (await calm()) { await adv(n); if (await calm()) return; } await adv(12); } };      // 방금 찬 공이 골이 되면 다시 기다린다
  const stage = async (a) => { const id = await pg.evaluate((a) => window.__w.stage(a), a); await adv(24); return id; };
  const WORD = { near: '가까워요', middle: '중거리', far: '멀어요' };

  // 보통 슛: 여러 자리에서 누르고 있는 동안
  const spots = QUICK ? [[12, 0], [23, 0]] : [[11, 6], [15, -8], [19, 0], [21.5, 9], [26, -6]];
  for (const [d, z] of spots) {
    await ready(6); const id = await stage({ H, d, z, ki: 0 }); await pg.evaluate(() => { window.__w.texts = 0; });
    await down('b'); const S = (await pg.evaluate(([id]) => window.__w.hold(id, 30), [id])).filter((o) => o.st === 'shot'); await up();
    if (!ok(S.length > 15, `${d} m 에서 게이지가 서지 않음`, S.length)) continue;
    let hid = 0;
    for (const o of S) {
      if (!o.box) { hid++; continue; }
      ok(o.text === WORD[o.want] || o.near !== o.want + o.want, `${d} m 의 글`, [o.text, o.want, o.d]); seen(o);
      ok(o.fs * zoom >= 12.99, '글자 크기', o.fs * zoom); ok(!o.over && !o.out && !o.ball, `${d} m 의 자리`, [o.over, o.out, o.ball, o.box, o.t]);
    }
    ok(hid <= 3, `${d} m 에서 표시가 빠진 틱`, hid);
    const o = S[S.length - 1], bw = o.bar.x1 - o.bar.x0, g0 = o.bar.x0 + bw * o.pf / 54, g1 = o.bar.x0 + bw * (o.pt + 1) / 54;
    ok(o.max === 54 && Math.abs(o.zone.x0 - g0) < 0.7 && Math.abs(o.zone.x1 - g1) < 0.7, `${d} m 의 금색 칸`, [o.zone, g0, g1]);
    ok(o.zone.x1 - o.zone.x0 >= 15, '금색 칸의 폭', o.zone.x1 - o.zone.x0);
    ok(o.cut > 0 ? o.ghost && o.ghost.x0 <= o.zone.x0 + 0.1 && o.ghost.x1 >= o.zone.x1 - 0.1 && o.ghost.x1 - o.ghost.x0 > o.zone.x1 - o.zone.x0 + 1 : !o.ghost, `${d} m 의 줄무늬`, [o.cut, o.ghost, o.zone]);
    ok(d < 17 ? o.cut === 0 : d > 21 ? o.cut > 0 : true, `${d} m 의 좁아짐`, o.cut);
    const words = await pg.evaluate(() => window.__w.texts); ok(words <= 2, '글을 다시 적은 수', words);
  }
  // 판정: 칸의 양 끝과 그 하나 밖에서 뗀다
  for (const [d, off] of QUICK ? [[23, 0]] : zoom > 1 ? [[12, 0], [12, 2]] : [[23, 0], [23, 1], [23, 2], [23, 3], [12, 1], [12, 3]]) {
    await ready(6); const id = await stage({ H, d, z: 0, ki: 0 }); await down('b');
    const a = await pg.evaluate((id) => window.__w.hold(id, 14), id), s = a.find((o) => o.st === 'shot'); if (!ok(!!s, '판정: 게이지가 서지 않음')) { await up(); continue; }
    const want = [s.pf - 1, s.pf, s.pt, s.pt + 1][off], b = await pg.evaluate(([id, t]) => window.__w.hold(id, 50, t), [id, want]), last = b[b.length - 1]; await up();
    const e = await pg.evaluate(async ([id, t0]) => { const f = () => window.__hk.events.filter((e) => e.type === 'shot' && e.by === id && e.tick >= t0).pop(); for (let i = 0; i < 60 && !f(); i++) await window.__c.adv(1); const e = f(); return e ? { grade: e.grade, t: e.t, pf: e.pf, pt: e.pt } : null; }, [id, last.tick]);
    const good = off === 1 || off === 2;
    ok(e && last.t === want && last.gold === good && (e.grade === 'perfect') === good && e.pf === s.pf && e.pt === s.pt, `${d} m 판정`, { want, last: [last.t, last.gold], e }); judged.push([d, want, s.pf, s.pt, e && e.grade]);
  }
  // 필살 슛
  for (const [d, z, n] of QUICK ? [[21, 0, 12]] : [[13, 5, 20], [19, -7, 20], [22.5, 4, 24], [24.5, -9, 4]]) {
    await ready(80); const id = await stage({ H, d, z, ki: 1 }); await down('s');
    const S = (await pg.evaluate(([id, n]) => window.__w.hold(id, n), [id, n])).filter((o) => o.st === 'special' && !o.cine); await up();
    if (!ok(S.length > 0, `필살 ${d} m: 모으지 않음`)) continue;
    let say = null;
    for (const o of S) { if (!o.box) continue; const g = /^(\S+) 힘 (\d+)%$/.exec(o.text); if (!ok(!!g, '필살의 글', o.text)) break; say = +g[2]; ok(g[1] === WORD[o.want] || o.near !== o.want + o.want, `필살 ${d} m 의 갈래`, [o.text, o.want]); ok(Math.abs(say - o.left * 100) <= 7, `필살 ${d} m 의 %`, [say, o.left]); ok(o.fs * zoom >= 12.99 && !o.over && !o.out && !o.ball, `필살 ${d} m 의 자리`, [o.fs, o.over, o.out, o.ball, o.box]); }
    ok(say !== null, `필살 ${d} m 에서 표시가 없음`);
    const way = await pg.evaluate(async (id) => { for (let i = 0; i < 260; i++) { await window.__c.adv(1); const l = window.__hk.match.spx.live.find((x) => x.by === id && x.data && x.data.wayLeft !== undefined); if (l) return l.data.wayLeft; } return null; }, id);
    if (ok(way !== null, `필살 ${d} m: 쏘지 않음`)) { ok(Math.abs(way * 100 - say) <= 10.01, `필살 ${d} m 의 진짜 남은 힘`, [say, way]); gaps.push([d, say, +(way * 100).toFixed(1)]); }
  }
  const W = await pg.evaluate(() => ({ spy: window.__w.spy, made: window.__w.made })); ok(W.spy === 0, '게이지를 그리는 동안 자리를 잰 수', W.spy); ok(W.made === 0, '킥오프 뒤에 만든 칸', W.made);
  await ctx.close();
  return { name, bad };
}

const judged = [], gaps = [], put = {}; let words = 0;
function seen(o) { words++; put[o.text] = (put[o.text] || 0) + 1; }
const { startServer } = await import(pathToFileURL(join(ROOT, 'tools/serve.mjs')).href), srv = await startServer({ port: 0, root: ROOT, quiet: true }), url = srv.url.replace(/\/$/, '');
const browser = await playwright().chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--mute-audio'] });
const cells = [];
const SIZES = ['1000x755', '1000x609', '844x390'];
if (QUICK) cells.push(['1000x609', 1, 0], ['1000x609', 1, 1]);
else for (const size of SIZES) for (const z of [1, 1.3]) for (const H of [0, 1]) if (argv.includes('--all') || (SIZES.indexOf(size) + (z > 1) + H) % 2 === 0) cells.push([size, z, H]);
const say = { n: 0 }, res = []; let at = 0;
await Promise.all(Array.from({ length: Math.min(JOBS, cells.length) }, async () => { while (at < cells.length) { const c = cells[at++]; try { res.push(await page(browser, url, ...c, say)); } catch (e) { res.push({ name: c.join(' '), bad: [c.join(' ') + ' 멈춤 ' + String(e).slice(0, 300)] }); } } }));
await browser.close(); await srv.close();
const bad = res.flatMap((r) => r.bad);
for (const b of bad.slice(0, 40)) console.log('FAIL  ' + b);
console.log(`화면 ${res.length} · 물음 ${say.n} · 어긋남 ${bad.length} · 본 틱 ${words} ${JSON.stringify(put)}`);
console.log('판정 [거리, 뗀 틱, pf, pt, 등급]: ' + JSON.stringify(judged));
console.log('필살 [거리, 화면 %, 진짜 %]: ' + JSON.stringify(gaps));
if (opt('json')) writeFileSync(opt('json'), JSON.stringify({ bad, judged, gaps, put, asked: say.n }, null, 1));
console.log(`${bad.length ? 'range_cue FAIL' : 'range_cue PASS'} (${((Date.now() - T0) / 1000).toFixed(0)}초)`);
process.exit(bad.length ? 1 : 0);
