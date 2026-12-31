#!/usr/bin/env node
// tools/simtest/goal_scene_proof.mjs — 골 장면이 차분한가 (골이 먼저, 화면은 한 번만 바뀐다). 진짜 경기 화면을 틱마다 밟아 잰다. 1분쯤.
//   node tools/simtest/goal_scene_proof.mjs [--cases word,rest,hold,near,grip,press,mash,pad,golden,whistle,late,off,own,concede,beside,palace,sights,stand,party,special] [--grounds grass,ice,…] [--root <다른 트리>] [--size 1000x609] [--rows <파일>]
// 그림은 그리지 않는다(소프트웨어 렌더러가 느리다) — 카메라 자세 · 글자 칸 · 보기 전용 선수의 자리를 숫자로 읽는다. 눈으로 볼 그림은 tools/shot.mjs 로 찍는다.
//
// 재는 법 (0 = 공이 줄을 넘은 틱, 60틱 = 1초)
//   화면 바뀜      한 틱에 8° 넘게 돌거나 1.5 m 넘게 뛰었거나, 카메라의 샷 이름이 바뀐 틱. 같은 틱의 둘은 하나로 센다
//   보이는 공      화면 안이고, 기둥 · 가로대 · 광고판 · 사람에 가리지 않고, 글자 칸이 덮지 않은 틱 (다음 화면으로 넘어가기 전까지)
//   넣은 선수      샷이 goalCeleb 인 동안의 틱
//   글자의 색      (word) 구단 열여섯과 나라 여덟의 색으로 쓴 '골!!' 이 제 먹 테두리와 갈리는 밝기 비. 먹 테두리와 크림색 바깥 테가 바닥의 색과 상관없이 글자를 떼어 놓는다
//   글자가 덮는 몫  1부의 카메라가 다 다가선 뒤(60틱부터) '골!!' 의 글자 칸이 넣은 선수의 몸을 덮는 넓이의 몫
//   그물 속 공     (rest) 화면 없이 여덟 구장에서 잰다: 그물에 닿은 뒤 1부가 끝날 때까지 골라인에서 얼마나 깊이 있는가
//   앞을 막는 몫    (palace · sights) 화면 24×14칸의 광선 가운데 공까지 거리의 62% 안에서 경기장 소품에 닿는 칸의 몫
//   가까운 것       (sights) 같은 칸 가운데 소품 · 관중석 · 관중 어느 것에든 닿는 몫. 골문 뒤의 관중이 화면의 가에 서는 것은 좋지만 화면을 차지하면 안 된다
//   가린 골문       (sights) 골문과 그물 뒤쪽 42점으로 그은 선이 소품 · 관중석 · 관중에 닿는 수. 화면 안의 점만 센다. 경기장의 광고판(높이 1 m)은 따로 적는다
//   골 여덟 가지    (sights) 여덟 구장마다 넣은 골과 먹힌 골 × 골문 앞에서 찬 골과 멀리서 찬 골 × 카메라 쪽과 먼 쪽. 골 0.5 · 1 · 1.4초 뒤에 잰다
//   사라진 관중석   (stand) CPU 끼리의 진짜 경기 넷에서 골마다 처음 1.7초: 카메라가 골문 뒤 관중석에 들어가면 stands.js 가 그 단을 통째로 감춘다. 시험판 6 검토에서 54골 가운데 8골이 그랬다
//   훑기            (stand) 진짜 경기는 드문 골을 놓친다(재확인에서 100골에 하나쯤 남아 있었다). 그래서 보던 쪽 · 높이 · 거리 · 공의 자리를 바꿔 가며 카메라가 설 자리를 모두 구해 본다. 골문 뒤에서 50° 넘게 바깥에 서서 보던 화면은 그 관중석을 등지므로 뺀다
//   건너뛰기       진짜 입력(터치 · 키보드 · 패드 대역)으로 누른다. 'skip' 사건과 골 단계의 틱을 본다
// 끝 코드: FAIL 이 있으면 1, 준비 실패는 2.
import path from 'node:path';
import fs from 'node:fs';
import { createRequire, registerHooks } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : process.argv[i + 1]; };
const ROOT = path.resolve(arg('root', path.join(HERE, '../..')));
const [W, H] = arg('size', '1000x609').split('x').map(Number);
const ALL = ['word', 'rest', 'hold', 'near', 'grip', 'press', 'mash', 'pad', 'golden', 'whistle', 'late', 'off', 'own', 'concede', 'beside', 'palace', 'sights', 'stand', 'party', 'special'];
const want = arg('cases', ALL.join(',')).split(',');
const require = createRequire(import.meta.url);
let pw = null;
for (const p of ['playwright', '/opt/node-tools/node_modules/playwright']) { try { pw = require(p); break; } catch { /* 다음 */ } }
if (!pw) { console.error('Playwright 가 없습니다'); process.exit(2); }

const { loadData, BALANCE } = await import(pathToFileURL(path.join(ROOT, 'src/data/index.js')).href);
await loadData();
const F = BALANCE.field, G = BALANCE.match.goal, NET = G.netCamTicks, CELEB = G.celebrateTicks;
const { startServer } = await import(pathToFileURL(path.join(ROOT, 'tools/serve.mjs')).href);

let pass = 0, fail = 0;
const dump = {};
const sec = (t) => (t / 60).toFixed(2);
function check(ok, name, value) { if (ok) pass += 1; else fail += 1; console.log(`  ${ok ? 'PASS' : 'FAIL'}  ${name} — ${value}`); }

// ── 페이지에 심는 것 ───────────────────────────────────────────────────────────
/** 표준 배치 패드 하나 */
function padStub() {
  const st = { b: new Array(17).fill(0), ax: [0, 0, 0, 0] };
  const get = () => [{ id: 'test pad', index: 0, connected: true, mapping: 'standard', timestamp: performance.now(), axes: st.ax.slice(), buttons: st.b.map((v) => ({ pressed: v > 0, touched: v > 0, value: v })), vibrationActuator: null }, null, null, null];
  Object.defineProperty(Navigator.prototype, 'getGamepads', { value: get, configurable: true, writable: true });
  window.__pad = st;
}
/** 골마다 1부의 카메라가 갈 자리를 구해, 그 자리에서 골 뒤의 관중석이 감춰지는지 센다 (stand) */
async function sweep(L) {
  const at = (f) => import(new URL(f, location.href).href);
  const { onGoal } = await at('src/gfx/camera/goalseq.js'), { Vector3 } = await at('src/gfx/three.js');
  const st = window.__hk.ctx.stage.active.stands, cam = window.__hk.ctx.stage.camera.clone(), pos = new Vector3(), look = new Vector3(), STOP = {}, DEG = Math.PI / 180;
  const out = { n: 0, gone: 0, far: 0, ex: null };
  for (const side of [1, -1]) for (let lean = -50; lean <= 50; lean += 10) for (const down of [12, 20, 27, 34, 45]) for (const d of [9, 14, 20]) {
    const c = Math.cos(down * DEG), l = new Vector3(side * (L - 2), 0, 0);
    const p0 = new Vector3(l.x + side * Math.sin(lean * DEG) * c * d, Math.sin(down * DEG) * d, Math.cos(lean * DEG) * c * d);                 // lean + = 골라인 바깥에서 안을 본다
    if (Math.abs(p0.x) > L + 3) continue;
    for (const z of [-3, -1, 1, 3]) for (const y of [0.25, 1.6]) for (const vz of [-14, 0, 14]) for (const gk of [-1.2, 1.2]) {
      let w = null, fn = null;
      const match = { ball: { x: side * L, y, z, vx: side * 20, vy: 0, vz }, players: [{ id: 0, isGK: true, state: 'idle', team: 0, x: side * (L - 0.8), z: z + gk }] };
      const director = { _pose: { pos: p0, look: l }, _fovBase: 44, camera: cam, ctx: { stage: { active: null } }, _start(name, f, scene) { fn = f; w = scene; throw STOP; } };
      try { onGoal(director, { x: side * L, y, z }, match); } catch (e) { if (e !== STOP) throw e; }
      w.ball.set(side * (L + 2), 0.2, z);
      let off = 0;
      for (let k = 0; k <= 1; k += 0.125) {
        fn(k, w, pos, look);
        out.far = Math.max(out.far, Math.abs(pos.x));
        cam.position.copy(pos); cam.lookAt(look); cam.updateMatrixWorld(true); st.update(cam);
        if (st.info().hidden.includes(side > 0 ? 'endR' : 'endL')) off += 1;
      }
      out.n += 1;
      if (off) { out.gone += 1; if (!out.ex) out.ex = { side, lean, down, d, z, y, vz, gk, off }; }
    }
  }
  return out;
}
/** 틱마다 카메라 · 글자 · 선수를 읽는 눈 */
function eye() {
  const hk = window.__hk, ctx = hk.ctx, st = ctx.stage, cam = st.camera;
  st.render = () => {};
  const TEXT = '.hud-banner,.hud-combo,.hud-alert,[class*="hud-pop"]';
  const vis = (e) => { let o = 1; for (let n = e; n && n !== document.body; n = n.parentElement) { const c = getComputedStyle(n); if (c.display === 'none' || c.visibility === 'hidden') return 0; o *= Number(c.opacity); } return o; };
  const v = cam.position.clone(), d = cam.position.clone();
  const proj = (x, y, z) => { v.set(x, y, z).project(cam); return [(v.x * 0.5 + 0.5) * innerWidth, (0.5 - v.y * 0.5) * innerHeight, v.z]; };
  const party = { t: -1 };
  const cfx = st.active && st.active.crowdFx;
  if (cfx && cfx.onEvent) { const o = cfx.onEvent.bind(cfx); cfx.onEvent = (ev, m) => { if (ev.type === 'goal') party.t = hk.match.tick; return o(ev, m); }; }
  window.__eye = () => {
    const m = hk.match, c = ctx.camera, R = ctx.fx && ctx.fx.replay;
    const view = m.phase === 'goal' && R && R.goalView && R.goalView.view ? R.goalView.view.players : m.players;
    const texts = [];
    for (const e of document.querySelectorAll(TEXT)) {
      if (!e.textContent.trim() || (e.parentElement && e.parentElement.closest(TEXT)) || vis(e) < 0.1) continue;
      const r = e.getBoundingClientRect(); if (r.width < 4) continue;
      texts.push({ t: e.textContent.trim().replace(/\s+/g, ' ').slice(0, 30), r: [r.left, r.top, r.right, r.bottom].map(Math.round) });
    }
    const big = document.querySelector('.hud-banner-goal.hud-on .hud-banner-text');
    let word = null;
    if (big) { const g = document.createRange(); g.selectNodeContents(big); const r = g.getBoundingClientRect(); word = [r.left, r.top, r.right, r.bottom]; }
    cam.getWorldDirection(d);
    const b = m.ball, sc = m.goal ? view[c.goalPlan && c.goalPlan.star >= 0 ? c.goalPlan.star : m.goal.scorer] : null;
    return {
      tick: m.tick, ph: m.phase, pt: m.phaseTick, per: m.period, cur: c._cur ? c._cur.name : 'follow',
      pos: [cam.position.x, cam.position.y, cam.position.z], dir: [d.x, d.y, d.z], soft: !!(R && R.fade && R.fade.on),
      ball: [b.x, b.y, b.z], bs: proj(b.x, b.y, b.z), px: Math.abs(proj(b.x, b.y + 0.5, b.z)[1] - proj(b.x, b.y - 0.5, b.z)[1]),
      evs: m.events.map((e) => (e.type === 'whistle' ? 'whistle:' + e.kind : e.type === 'phase' ? 'phase:' + e.phase : e.type)),
      star: sc ? { id: sc.id, team: sc.team, state: sc.state, st: sc.stateTick, inv: !!sc.inv, head: proj(sc.x, 1.7, sc.z), feet: proj(sc.x, 0, sc.z) } : null,
      pl: m.phase === 'goal' ? view.map((p) => ({ id: p.id, team: p.team, x: p.x, z: p.z, s: proj(p.x, 1, p.z), out: p.state === 'out' })) : null,
      texts, word, party: party.t, left: m.clock.limit - m.clock.ticks, pads: !document.querySelector('.hk-goal'),
    };
  };
}

/** 카메라와 공 사이에 선 경기장 소품: 화면 칸의 몫 · 지금 감춘 소품의 수 (그리기를 끈 채로도 재도록 행렬을 손수 맞춘다) */
async function front(mouth = null) {
  const T = await import('three'), hk = window.__hk, st = hk.ctx.stage, cam = st.camera, b = hk.match.ball, props = st.active.placed;
  cam.updateMatrixWorld(true);
  const rc = new T.Raycaster(), m = new T.Matrix4(), meshes = [], D = cam.position.distanceTo(new T.Vector3(b.x, b.y, b.z));
  let gone = 0, all = 0, hit = 0, near = 0;
  for (const [id, rec] of props) {
    for (let i = 0; i < rec.mats.length && rec.meshes.length; i++) { rec.meshes[0].getMatrixAt(i, m); all += 1; if (Math.abs(m.determinant()) < 1e-9) gone += 1; }
    if (!/^(goal|fence|cornerflag)$/.test(id)) for (const ms of rec.meshes) { ms.updateWorldMatrix(true, false); ms.boundingSphere = null; meshes.push(ms); }
  }
  // 둘레의 관중석(stands.js)도 막을 수 있다: 지금 카메라에서 보이는 면만 센다 (앞을 막는 면은 stands.update 가 감춘다)
  const S = st.active.stands;
  if (S) { S.update(cam, st.active.crowd); S.group.updateMatrixWorld(true); S.group.traverseVisible((o) => { if (o.isMesh) meshes.push(o); }); }
  // 관중은 셰이더가 그린 판이라 광선에 걸리지 않는다: 보이는 묶음의 사람을 폭 0.6 · 키 1.5 m 의 상자로 센다 (가까운 사람만)
  const crowd = st.active.crowd, on = new Set();
  if (crowd && crowd.group) for (const o of crowd.group.children) { const k = /^crowd:people:(\d+)/.exec(o.name); if (k && o.visible) on.add(Number(k[1])); }
  const folk = ((crowd && crowd.seats) || []).filter((s) => (!on.size || on.has(s.chunk)) && Math.hypot(s.wx - cam.position.x, s.wy - cam.position.y, s.wz - cam.position.z) < D * 0.62 + 1)
    .map((s) => new T.Box3(new T.Vector3(s.wx - 0.3, s.wy - 0.45, s.wz - 0.3), new T.Vector3(s.wx + 0.3, s.wy + 1.05, s.wz + 0.3)));
  const at = new T.Vector3(), what = {}, stand = new Set();
  if (S) S.group.traverse((o) => stand.add(o));
  for (let i = 0; i < 24; i++) for (let j = 0; j < 14; j++) {
    rc.setFromCamera(new T.Vector2((i + 0.5) / 12 - 1, 1 - (j + 0.5) / 7), cam);
    const h = rc.intersectObjects(meshes, false)[0];
    const f = folk.find((q) => rc.ray.intersectBox(q, at) && at.distanceTo(cam.position) < D * 0.62), g = h && h.distance < D * 0.62;
    if (g && !stand.has(h.object)) hit += 1;
    if (g || f) { near += 1; const n = g ? h.object.name || (h.object.parent && h.object.parent.name) || 'prop' : 'people'; what[n] = (what[n] || 0) + 1; }
  }
  let shut = 0, seen = 0, board = 0;
  if (mouth) {
    const s = Math.sign(b.x) || 1, fence = (props.get('fence') || { meshes: [] }).meshes, p = new T.Vector3();
    for (const back of [false, true]) for (let i = 0; i < 7; i++) for (let j = 0; j < 3; j++) {
      at.set(s * (mouth.L + (back ? mouth.d - 0.1 : 0.3)), 0.3 + (j / 2) * (mouth.h - (back ? 0.9 : 0.5)), (i / 3 - 1) * (mouth.w - 0.2));
      const far = at.distanceTo(cam.position) - 0.15, v = at.clone().project(cam);
      if (v.z > 1 || Math.abs(v.x) > 1 || Math.abs(v.y) > 1) continue;
      seen += 1;
      rc.set(cam.position, at.clone().sub(cam.position).normalize());
      const h = rc.intersectObjects(meshes, false)[0], f = folk.some((q) => rc.ray.intersectBox(q, p) && p.distanceTo(cam.position) < far);
      if ((h && h.distance < far) || f) { shut += 1; what['골문 앞: ' + (h && h.distance < far ? h.object.name || (h.object.parent && h.object.parent.name) || 'prop' : 'people')] = 1; } else {
        const w = rc.intersectObjects(fence, false)[0];
        if (w && w.distance < far) board += 1;
      }
    }
  }
  return { cover: hit / 336, near: near / 336, gone, all, shut, seen, board, what, veil: st.active.veil ? st.active.veil.ids : [] };
}

// ── 장면 ───────────────────────────────────────────────────────────────────────
const L = F.halfLength - 2, R90 = Math.PI / 2;
const srv = await startServer({ port: 0, quiet: true, root: ROOT });
const browser = await pw.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const errors = [];
const KEY = { a: 'KeyS', b: 'KeyD' };

/** 골 하나: 사람이 차고(또는 자책골) 끝까지 밟는다. script(g) → 그 틱 앞에 할 입력들. rows[].g = 골 뒤 틱 */
async function goal({ device, scene = 'normal', replay = 'goal', script = {}, holdAfter = false, max = 620, plant = null }) {
  const touch = device === 'touch';
  const context = await browser.newContext({ viewport: { width: W, height: H }, isMobile: touch, hasTouch: touch, locale: 'ko-KR', bypassCSP: true });
  const page = await context.newPage();
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(String(e.message)));
  if (device === 'pad0') await page.addInitScript(padStub);
  await page.goto(`${srv.url.replace(/\/$/, '')}/index.html?scene=match&human=0&home=kor&away=fra&pitch=${scene === 'palace' ? 'palace' : 'grass'}&seed=7&hazards=0&cutin=full&camview=diagonal&quality=low&replay=${replay}&tips=0&intro=0&mute=1&device=${device}`, { waitUntil: 'load' });
  await page.waitForFunction(() => document.documentElement.dataset.hk === 'ready' && window.__hk && window.__hk.match, null, { timeout: 60000 });
  await page.evaluate(() => window.__hk.loop.setPaused(true));
  await page.addStyleTag({ content: '*{transition:none !important;animation:none !important}' });        // 틱을 빨리 밟으므로 벽시계로 흐르는 전환 · 등장 동작은 끝난 모양으로 본다
  await page.evaluate(eye);
  const until = (src) => page.evaluate((s) => window.__hk.stepUntil(new Function('m', 'return ' + s), 2400), src);
  await until('m.phase === "play"');
  if (scene === 'golden') { await page.evaluate(() => window.__hk.scenario({ type: 'phase', phase: 'golden' })); await until('m.period === 3 && m.phase === "play"'); }
  if (scene === 'whistle' || scene === 'late') { await page.evaluate(() => window.__hk.scenario({ type: 'clock', secondsLeft: 0 })); await until('m.period === 2 && m.phase === "play"'); }
  const h = await page.evaluate(() => window.__hk.match.teams[0].ctrl);
  const spots = [[14, -7], [9, 6], [6, -2], [0, 4]], at = { 5: [L - 1.5, -2, -R90], 6: [L - 7, -4, -R90], 7: [L - 6, 5.2, -R90], 8: [6, -8, -R90], 9: [4, 8, -R90], [h]: scene === 'own' ? [L - 9, 1.2, R90] : [L - 9, 2, R90] };
  for (let i = 1, k = 0; i < 5; i++) if (i !== h) { const s = spots[k++]; at[i] = [s[0], s[1], R90]; }
  if (scene === 'concede' || scene === 'beside' || scene === 'palace') Object.assign(at, { 0: [-L - 1, 3.4, R90], 1: [-10, -5, R90], 2: [-12, 5, R90], 3: [-9, -3, R90], 4: [2, 4, R90], 5: [L + 1, 0, -R90], 6: [-L + 7, -1.5, -R90], 7: [-8, 6, -R90], 8: [2, -8, -R90], 9: [8, 2, -R90] });
  const free = scene === 'own' ? { x: 17, y: 0.4, z: 0.5, vx: 17, vy: 1.2, vz: 1.2, by: 7 } : scene === 'concede' || scene === 'beside' || scene === 'palace' ? { x: -14, y: 0.3, z: -1.5, vx: -19, vy: 2.2, vz: 1.6, by: 6 } : null;      // 이미 날아가는 공
  if (scene === 'beside') { at[6] = [-17, -1.8, -R90]; Object.assign(free, { x: -18.6, z: -1.2, vz: -0.4 }); }       // 골문 가까이서 넣고 그 자리에 선 선수: 화면의 오른쪽 위
  if (scene === 'palace') { at[6] = [-L + 7, -3.5, -R90]; at[0] = [-L + 5, 6, R90]; Object.assign(free, { z: 0, vz: 0 }); }                                                  // 골문 한가운데로: 궁궐의 큰 깃발이 카메라 앞에 서는 자리
  if (scene === 'near') { at[h] = [21.5, -1.6, R90]; at[5] = [22.5, -3, -R90]; }
  await page.evaluate(({ at, h, scene, free }) => {
    const hk = window.__hk;
    for (const [id, s] of Object.entries(at)) hk.scenario({ type: 'place', player: +id, x: s[0], z: s[1], yaw: s[2] });
    if (!free) hk.scenario({ type: 'give', player: h });
    if (scene === 'whistle' || scene === 'late') hk.scenario({ type: 'clock', secondsLeft: scene === 'late' ? 1.5 : 1 });
  }, { at, h, scene, free });
  await page.evaluate(() => window.__hk.step(1));
  if (plant) await page.evaluate(({ id, x, z }) => {                                     // 소품 하나를 카메라의 길에 옮겨 세운다
    const rec = window.__hk.ctx.stage.active.placed.get(id), m = rec.mats[0];
    m.elements[12] = x; m.elements[14] = z;
    for (const ms of rec.meshes) { ms.setMatrixAt(0, m); ms.instanceMatrix.needsUpdate = true; }
  }, plant);
  if (free) await page.evaluate((f) => { window.__hk.scenario({ type: 'ball', ...f }); const b = window.__hk.match.ball; b.lastTouch = f.by; b.lastTouchTeam = f.by < 5 ? 0 : 1; }, free);

  // 손: 스틱과 단추 (터치는 진짜 손가락, 패드는 대역)
  const cdp = touch ? await context.newCDPSession(page) : null, fingers = new Map();
  const P = touch ? await page.evaluate(() => { const t = window.__hk.ctx.ui.touch; t.rectsDirty = true; const i = t.info().buttons; return { a: i.a, b: i.b }; }) : null;
  const pt = (id, x, y) => ({ id, x: Math.round(x), y: Math.round(y), radiusX: 8, radiusY: 8, force: 1 });
  const put = async (id, x, y, type) => { fingers.set(id, pt(id, x, y)); await cdp.send('Input.dispatchTouchEvent', { type, touchPoints: [...fingers.values()] }); };
  const lift = async (id) => { const f = fingers.get(id); if (!f) return; fingers.delete(id); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: fingers.size ? [f] : [] }); };
  const act = {
    page,
    async down(k) { if (touch) await put(2, P[k].x, P[k].y, 'touchStart'); else if (device === 'kb') await page.keyboard.down(KEY[k]); else await pad((s, i) => { s.b[i] = 1; }, k === 'a' ? 0 : 1); },
    async up(k) { if (touch) await lift(2); else if (device === 'kb') await page.keyboard.up(KEY[k]); else await pad((s, i) => { s.b[i] = 0; }, k === 'a' ? 0 : 1); },
    async stick() { if (touch) { await put(1, 150, H * 0.68, 'touchStart'); await put(1, 210, H * 0.68 + 12, 'touchMove'); } else if (device === 'kb') await page.keyboard.down('ArrowRight'); else await pad((s) => { s.ax[0] = 0.98; s.ax[1] = 0.2; }); },
    async unstick() { if (touch) await lift(1); else if (device === 'kb') await page.keyboard.up('ArrowRight'); else await pad((s) => { s.ax[0] = 0; s.ax[1] = 0; }); },
  };
  // 패드는 화면 프레임마다 훑으므로 두 프레임을 기다린다
  const pad = (fn, i) => page.evaluate(async ([src, n]) => { new Function('s', 'i', `(${src})(s, i)`)(window.__pad, n); await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); }, [fn.toString(), i]);
  const step = (n) => page.evaluate(async (k) => { const o = []; for (let i = 0; i < k; i++) { await window.__hk.step(1); if (!window.__hk.match) { o.push(null); break; } const r = window.__eye(); o.push(r); if (r.evs.includes('goal')) break; } return o; }, n);

  // 필살 골: 동료가 먼저 슛을 하나 하고(다시 보기가 그 자리를 기억한다), 그 뒤 공격수가 필살 슛으로 넣는다. 나머지는 길을 비운다
  if (scene === 'special') {
    const clear = () => page.evaluate(() => { const hk = window.__hk; for (const p of hk.match.players) if (p.d.sp.shot !== 'cheomseongdae_meteor') hk.scenario({ type: 'place', player: p.id, x: p.id === 0 ? -22 : -4 - p.id, z: p.id % 2 ? 9 : -9, yaw: 0 }); });
    await page.evaluate(() => { const hk = window.__hk, q = hk.match.players.find((p) => p.team === 0 && !p.isGK && p.d.sp.shot !== 'cheomseongdae_meteor').id; hk.scenario({ type: 'place', player: q, x: -3, z: 7, yaw: Math.PI / 2 }); hk.scenario({ type: 'give', player: q }); hk.scenario({ type: 'shot', player: q, charge: 0.1 }); });
    await until('m.events.some((e) => e.type === "kick")');
    await clear();
    await page.evaluate(() => window.__hk.scenario({ type: 'special', id: 'cheomseongdae_meteor' }));
    await page.evaluate(() => window.__hk.step(1));
    await clear();
  }
  const rows = [];
  let zero = -1;
  await act.stick();
  const kicks = free || scene === 'special' ? {} : { 3: 'down', [scene === 'near' ? 9 : 34]: 'up', ...(holdAfter ? { 44: 'down' } : {}) };
  const wait = scene === 'special' ? 420 : 240;                                         // 필살 슛은 컷인 48 + 준비 + 길 92 + 만남을 다 보여 주고 들어간다 (PLAY3 2.7)
  for (let t = 0; t < wait && zero < 0; t++) {
    if (kicks[t]) await act[kicks[t]]('b');
    for (const r of await step(1)) { r.g = -1; rows.push(r); if (r.evs.includes('goal')) { r.g = 0; zero = r.tick; } }
  }
  if (zero < 0) { await context.close(); return null; }
  const marks = Object.keys(script).map(Number).sort((a, b) => a - b);
  let g = 0, end = false;
  while (g < max && !end) {
    if (script[g + 1]) await script[g + 1](act);
    const next = marks.find((x) => x > g + 1) ?? Infinity;
    const got = await step(Math.max(1, Math.min(40, next - g - 1, max - g)));
    if (!got.length) break;
    for (const r of got) { g += 1; if (!r) { rows.gone = g; end = true; break; } r.g = g; rows.push(r); if (r.ph === 'play' && scene !== 'golden' && scene !== 'whistle' && scene !== 'late') { end = true; break; } }
  }
  await context.close();
  return rows;
}

// ── 재기 ───────────────────────────────────────────────────────────────────────
const deg = (a, b) => (Math.acos(Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]))) * 180) / Math.PI;
const yawOf = (d) => Math.atan2(d[0], d[2]);

/** 공을 가리는 것이 있는가: 기둥 · 가로대 · 그물 옆틀 · 광고판 · 사람 (카메라에서 공까지의 선) */
function hidden(r) {
  const [cx, cy, cz] = r.pos, [bx, by, bz] = r.ball, dx = bx - cx, dy = by - cy, dz = bz - cz, D = Math.hypot(dx, dz) || 1, s = Math.sign(bx) || 1;
  const gw = F.goal.halfWidth, gh = F.goal.height, dp = F.goal.depth ?? 2;
  const k = (s * F.halfLength - cx) / dx;
  if (k > 0 && k < 0.999) {
    const z = cz + dz * k, y = cy + dy * k;
    if (Math.abs(Math.abs(z) - gw) < 0.13 && y < gh) return 'post';
    if (Math.abs(z) < gw && Math.abs(y - gh) < 0.13) return 'bar';
    if (Math.abs(z) > gw + 0.1 && y < 0.95) return 'board';
  }
  const kz = ((cz > 0 ? 1 : -1) * gw - cz) / dz, x = (cx + dx * kz) * s - F.halfLength;
  if (kz > 0 && kz < 0.999 && x > 0 && x < dp && Math.abs(cy + dy * kz - gh) < 0.13) return 'side';
  const kb = (s * (F.halfLength + dp + 0.04) - cx) / dx;                                  // 골문 뒤에서 볼 때: 뒤 가운데 기둥 · 구석 기둥 · 뒤 가로대
  if (kb > 0 && kb < 0.999) {
    const z = Math.abs(cz + dz * kb), y = cy + dy * kb;
    if (y < gh && (z < 0.1 || Math.abs(z - gw - 0.1) < 0.12)) return 'back post';
    if (z < gw && Math.abs(y - gh) < 0.13) return 'back bar';
  }
  for (const p of r.pl || []) {
    if (p.out) continue;
    const t = ((p.x - cx) * dx + (p.z - cz) * dz) / (D * D);
    if (t > 0.02 && t < 1 && Math.abs((p.x - cx) * dz - (p.z - cz) * dx) / D < 0.33 && cy + dy * t < 1.75) return 'p' + p.id;
  }
  return '';
}
const covers = (r, x, y, m = 6) => r.texts.some((t) => x > t.r[0] - m && x < t.r[2] + m && y > t.r[1] - m && y < t.r[3] + m);
const inside = (s, m = 0) => s[2] < 1 && s[0] >= m && s[0] <= W - m && s[1] >= m && s[1] <= H - m;

function measure(rows) {
  const z = rows.findIndex((r) => r.g === 0), changes = [];
  for (let i = z; i < rows.length; i++) {
    const a = rows[i - 1], b = rows[i];
    const cut = deg(a.dir, b.dir) > 8 || Math.hypot(a.pos[0] - b.pos[0], a.pos[1] - b.pos[1], a.pos[2] - b.pos[2]) > 1.5;
    if (cut || (a.cur !== b.cur && b.g > 0)) changes.push({ g: b.g, to: b.cur, cut, soft: b.soft });
  }
  const A = rows.slice(z), first = (f) => { const r = A.find(f); return r ? r.g : -1; };
  const M = { changes, A, gone: rows.gone || -1 };       // gone = 경기 장면이 결과로 넘어간 틱
  M.net = first((r) => r.evs.includes('net'));
  M.celebAt = first((r) => r.cur === 'goalCeleb');
  M.replayAt = first((r) => r.cur === 'replay');
  M.kickoffAt = first((r) => r.ph === 'kickoff');
  M.playAt = first((r) => r.ph === 'play');
  M.celeb = A.filter((r) => r.cur === 'goalCeleb').length;
  M.replay = A.filter((r) => r.cur === 'replay').length;
  // 1부: 다음 화면으로 넘어가기 전까지
  const one = A.slice(0, Math.max(1, changes.length && changes[0].g > 0 ? changes[0].g : NET));
  M.seen = one.filter((r) => inside(r.bs, 8) && !hidden(r) && !covers(r, r.bs[0], r.bs[1])).length;
  M.seenNet = one.filter((r) => r.g >= M.net && inside(r.bs, 8) && !hidden(r) && !covers(r, r.bs[0], r.bs[1])).length;
  M.turn = Math.max(...one.map((r) => { const d = yawOf(r.dir) - yawOf(rows[z - 1].dir); return Math.abs((Math.atan2(Math.sin(d), Math.cos(d)) * 180) / Math.PI); }));
  M.px = Math.min(...one.filter((r) => r.g >= 36).map((r) => r.px * 2 * (BALANCE.ball.radius ?? 0.11)), Infinity);
  // 공이 든 그물을 보는 동안 화면 안에서 가장 많이 움직인 사람 (m) — 넣은 선수는 뺀다
  const p0 = A.find((r) => r.g === 40), p1 = one[one.length - 1];
  M.cross = p0 && p0.pl && p1.pl ? Math.max(0, ...p1.pl.filter((p) => !p.out && !(p1.star && p.id === p1.star.id) && (inside(p.s) || inside(p0.pl[p.id].s))).map((p) => Math.hypot(p.x - p0.pl[p.id].x, p.z - p0.pl[p.id].z))) : 0;
  M.goalText = first((r) => r.texts.some((t) => t.t.startsWith('골!!')));
  M.texts = Math.max(...A.filter((r) => r.g < NET + CELEB).map((r) => r.texts.length));
  // 글자가 넣은 선수의 몸(폭 0.9 m · 키 1.9 m)을 덮는 몫
  M.cover = Math.max(0, ...one.filter((r) => r.g >= 60 && r.word && r.star && r.star.feet[2] < 1).map((r) => {
    const [fx, fy] = r.star.feet, h = (fy - r.star.head[1]) / 1.7, x = (fx + r.star.head[0]) / 2, w = r.word, top = fy - h * 1.9;
    return (Math.max(0, Math.min(w[2], x + h * 0.45) - Math.max(w[0], x - h * 0.45)) * Math.max(0, Math.min(w[3], fy) - Math.max(w[1], top))) / (h * h * 0.9 * 1.9);
  }));
  M.party = A.find((r) => r.party >= 0) ? A.find((r) => r.party >= 0).g : -1;
  M.skips = A.filter((r) => r.evs.includes('skip')).map((r) => r.g);
  const calm = A.filter((r) => r.cur === 'goalCeleb' && r.g >= M.celebAt + 48);            // 옮겨 가기가 끝난 뒤
  M.face = calm.filter((r) => inside(r.star.head) && !covers(r, r.star.head[0], r.star.head[1], 0)).length / (calm.length || 1);
  M.foes = Math.max(0, ...calm.map((r) => r.pl.filter((p) => p.team !== r.star.team && !p.out && inside(p.s) && Math.hypot(p.x - r.pos[0], p.z - r.pos[2]) < 11).length));
  M.blink = A.some((r) => r.ph === 'goal' && r.star && r.star.inv && r.cur === 'goalCeleb');
  M.anim = calm.length ? calm[calm.length - 1].star.st - calm[0].star.st : 0;
  M.order = A.map((r) => r.cur).filter((c, i, a) => c !== a[i - 1]);
  return M;
}

const R = {};
const list = (M) => M.changes.map((c) => `${sec(c.g)}초 ${c.to}${c.cut ? (c.soft ? ' 겹침' : ' 끊김') : ' 이동'}`).join(' · ') || '없음';
async function run(name, title, o, judge) {
  if (!want.includes(name)) return;
  const t = Date.now(), rows = await goal(o);
  console.log(`\n[${name}] ${title}`);
  if (!rows) { check(false, '골이 들어간다', '골 없음'); return; }
  const M = R[name] = measure(rows);
  dump[name] = rows;
  judge(M);
  console.log(`        ${((Date.now() - t) / 1000).toFixed(1)}초 걸림 · 화면 ${M.order.join(' → ')}`);
}

/** 어느 골이든 같은 차례 */
function calm(M, { replay = true } = {}) {
  const early = M.changes.filter((c) => c.g < 84).length, before = M.changes.filter((c) => c.g < (replay ? M.replayAt : M.kickoffAt)).length;
  check(early === 0, '처음 1.4초의 화면 바뀜 0', `${early}번 (${list(M)})`);
  check(before === 1, `${replay ? '다시 보기' : '킥오프'} 앞까지 화면 바뀜 1`, `${before}번`);
  check(M.changes.filter((c) => c.g > 0 && c.g <= NET + CELEB + 2).every((c) => c.soft || !c.cut), '끊기는 화면 없음 (이동 · 겹침만)', list(M));
  check(M.turn < 45, '보던 쪽을 지킨다 (1부에서 돈 각 < 45°)', `${M.turn.toFixed(0)}°`);
  check(M.seen >= 72, '골라인을 넘은 공이 보이는 시간 ≥ 1.2초', `${sec(M.seen)}초 (그물에 닿은 ${sec(M.net)}초 뒤로는 ${sec(M.seenNet)}초) · 공 ${M.px.toFixed(0)}px`);
  check(M.celeb >= 150, '넣은 선수 ≥ 2.5초', `${sec(M.celeb)}초`);
}

const T0 = Date.now();
// '골!!' 은 어느 구단의 색이어도 읽힌다: 채움(팀 색) → 먹 테두리 → 크림색 바깥 테. 바닥의 색은 바깥 테까지만 닿는다
if (want.includes('word')) {
  console.log("\n[word] '골!!' 의 색 (구단 16 · 나라 8)");
  const D = await import(pathToFileURL(path.join(ROOT, 'src/data/index.js')).href), C = await import(pathToFileURL(path.join(ROOT, 'src/data/career/leagues.js')).href);
  const { litColor = (c) => c } = await import(pathToFileURL(path.join(ROOT, 'src/ui/hud.js')).href);
  const css = fs.readFileSync(path.join(ROOT, 'css/hud.css'), 'utf8');
  const lum = (hex) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
  const em = (re) => { const m = re.exec(css); return m ? { w: Number(m[1]), c: m[2] } : { w: 0, c: '#000000' }; };
  const ink = em(/\.hud-banner-goal \.hud-banner-text \{[^}]*-webkit-text-stroke: ([\d.]+)em (#[0-9a-f]{6})/), rim = em(/\.hud-banner-goal \.hud-banner-text::before \{[^}]*-webkit-text-stroke: ([\d.]+)em (#[0-9a-f]{6})/);
  const all = [...['kr_l6', 'kr_l5'].flatMap((l) => C.clubsOf(l).map((id) => [id, C.getClub(id).colors[0]])), ...D.listTeams().map((t) => [t.id, t.colors.primary])];
  const least = all.map(([id, c]) => [ratio(litColor(c), ink.c), id]).sort((a, b) => a[0] - b[0])[0];
  check(all.length === 24 && least[0] >= 4, '채움과 먹 테두리의 밝기 비 ≥ 4', `가장 낮은 색 ${least[1]} ${least[0].toFixed(1)} · 색 ${all.length}가지`);
  // 테두리는 글자 선의 안팎으로 반씩 나가므로 밖으로 보이는 폭은 반이다
  check(ink.w / 2 >= 0.04 && (rim.w - ink.w) / 2 >= 0.04 && ratio(ink.c, rim.c) >= 12, '먹 테두리와 바깥 테가 각각 글자 크기의 4% 이상', `먹 ${(ink.w * 50).toFixed(1)}% · 바깥 테 ${((rim.w - ink.w) * 50).toFixed(1)}% · 둘의 밝기 비 ${ratio(ink.c, rim.c).toFixed(1)}`);
}
// 그물 속 공은 굴러 나오지 않는다: 여덟 구장 × 슛 12가지 (화면 있는 경기의 시뮬레이션만 — 브라우저 없이)
if (want.includes('rest')) {
  console.log('\n[rest] 그물에 닿은 공이 골문 안에 남는다 (여덟 구장)');
  const sim = await import(pathToFileURL(path.join(ROOT, 'src/sim/index.js')).href);
  const none = [sim.neutralInput(), sim.neutralInput()];
  for (const pitch of ['grass', 'ice', 'volcano', 'beach', 'moon', 'palace', 'desert', 'dirt']) {
    let least = Infinity, n = 0, goals = 0;
    for (const speed of [9, 18, 27, 36]) for (const [z, vz, y] of [[0, 0, 0.3], [-1.2, 1.5, 1.4], [1.5, -5, 0.8]]) {
      const m = sim.createMatch({ home: 'kor', away: 'fra', pitch, seed: 31, headless: false, humans: [], options: { hazards: false } });
      while (m.phase !== 'play') sim.step(m, none);
      const b = m.ball, s = F.halfLength - 0.5;
      for (const p of m.players) p.x = p.px = -10 - p.id * 0.8;                 // 길을 비운다
      Object.assign(b, { mode: 'free', owner: -1, x: s, y, z, px: s, py: y, pz: z, vx: speed, vy: 1, vz, wx: 0, wy: 0, wz: 0, grounded: false, rolling: false, shot: null, pass: null, lastTouch: 2, lastTouchTeam: 0 });
      n += 1;
      for (let t = 0; t < 90 && m.phase !== 'goal'; t++) sim.step(m, none);
      if (m.phase !== 'goal') continue;
      goals += 1;
      let hit = false;
      while (m.phase === 'goal' && m.phaseTick < NET) {
        sim.step(m, none);
        if (m.events.some((e) => e.type === 'net')) hit = true;
        if (hit) least = Math.min(least, Math.abs(b.x) - F.halfLength);
      }
    }
    check(goals === n && least >= 0.6, `${pitch}: 골라인에서 0.6 m 안쪽`, `가장 얕은 자리 ${least.toFixed(2)} m · 골 ${goals}/${n}`);
  }
}
await run('hold', '터치 · 찬 뒤 슛 단추와 스틱을 계속 누르고 있다', { device: 'touch', holdAfter: true }, (M) => {
  calm(M);
  check(M.skips.length === 0, '누르고 있는 손가락은 넘기지 않는다', `넘김 ${M.skips.length}번`);
  check(M.goalText >= 24 && M.goalText <= 34, "'골!!' 은 0.4–0.57초", `${sec(M.goalText)}초`);
  check(M.texts <= 2, '한꺼번에 뜬 글자 ≤ 2', `${M.texts}`);
  check(M.party >= NET, '축포는 넣은 선수에게 넘어갈 때부터', `${sec(M.party)}초`);
  check(M.face >= 0.95 && M.foes === 0 && !M.blink, '얼굴이 보이고, 상대가 곁에 없고, 깜빡이지 않는다', `얼굴 ${(M.face * 100).toFixed(0)}% · 상대 ${M.foes}명 · 깜빡임 ${M.blink ? '있음' : '없음'}`);
  check(M.anim > 60, '축하 동작이 흐른다', `상태 시계 ${M.anim.toFixed(0)}틱`);
  check(M.replay >= 150 && M.changes.filter((c) => c.g > M.replayAt && c.g < M.kickoffAt).length === 0, '다시 보기 2.5초 이상, 각도 하나', `${sec(M.replay)}초`);
  check(M.playAt > 0 && M.playAt <= 540, '줄 → 다음 킥오프 ≤ 9초', `${sec(M.playAt)}초`);
});
await run('near', '골문 앞에서 밀어 넣은 골 (넣은 선수가 이미 화면 안)', { device: 'kb', scene: 'near', max: 290 }, (M) => {
  const c = M.changes[0], go = M.A.filter((r) => r.g >= M.celebAt && r.g < M.celebAt + 60);
  check(M.changes.filter((x) => x.g < M.replayAt).length === 1 && c.g >= 84 && !c.cut, '한 번, 끊지 않고 천천히 옮겨 간다', list(M));
  check(go.every((r) => inside(r.star.head)), '옮겨 가는 동안 넣은 선수를 놓치지 않는다', `${go.filter((r) => inside(r.star.head)).length}/${go.length}틱`);
  check(M.seen >= 72 && M.celeb >= 150, '공 ≥ 1.2초 · 넣은 선수 ≥ 2.5초', `${sec(M.seen)}초 · ${sec(M.celeb)}초`);
});
await run('grip', '터치 · 골을 보고 엄지를 뗐다가 스틱에 다시 얹는다', { device: 'touch', max: 280, script: { 14: (a) => a.unstick(), 28: (a) => a.stick(), 120: (a) => a.unstick(), 150: (a) => a.stick() } }, (M) => {
  check(M.skips.length === 0 && M.celeb >= 150, '스틱을 다시 잡아도 넘어가지 않는다', `넘김 ${M.skips.length}번 · 넣은 선수 ${sec(M.celeb)}초`);
});
const tap = (k, at) => ({ [at]: (a) => a.down(k), [at + 4]: (a) => a.up(k) });
await run('press', '키보드 · 새로 누르기: 0.7초(이르다) · 1.5초 · 2.8초(축하가 막 시작했다) · 3.5초 · 4.5초', { device: 'kb', max: 390, script: { 20: (a) => a.unstick(), ...tap('a', 42), ...tap('a', 90), ...tap('a', 168), ...tap('a', 212), ...tap('a', 272) } }, (M) => {
  check(M.skips.length === 3 && M.skips[0] >= 75 && M.skips[1] >= 200, '이른 둘은 듣지 않고, 나머지 셋만 듣는다', M.skips.map(sec).join(' · ') + '초');
  check(M.celebAt - M.skips[0] <= 2 && M.replayAt - M.skips[1] <= 2 && M.kickoffAt - M.skips[2] <= 2 && M.celebAt > 0 && M.replayAt > M.celebAt && M.kickoffAt > M.replayAt, '한 번에 한 토막씩', `넣은 선수 ${sec(M.celebAt)} → 다시 보기 ${sec(M.replayAt)} → 킥오프 ${sec(M.kickoffAt)}초`);
});
const mash = {};
for (let t = 12; t < 300; t += 11) { mash[t] = (a) => a.down('b'); mash[t + 5] = (a) => a.up('b'); }
await run('mash', '터치 · 넣은 뒤에도 슛 단추를 0.18초마다 두드린다', { device: 'touch', max: 340, script: mash }, (M) => {
  check(M.skips.length > 0 && M.skips[0] >= 75, '골은 1.25초까지 그대로 보인다', `첫 넘김 ${sec(M.skips[0] ?? -1)}초`);
  check(M.celeb >= 100, '두드려도 넣은 선수는 1.6초 넘게', `${sec(M.celeb)}초`);
  check(M.changes.filter((c) => c.g > 0).every((c) => c.soft || !c.cut), '끊기는 화면 없음', list(M));
});
await run('pad', '패드 · 단추를 3.3초 누르고 있다가 떼고 새로 누른다', { device: 'pad0', holdAfter: true, max: 270, script: { 198: (a) => a.up('b'), 210: (a) => a.down('b'), 216: (a) => a.up('b') } }, (M) => {
  check(M.skips.length === 1 && M.skips[0] >= 209, '누르고 있는 동안은 넘기지 않고 새로 누르면 넘긴다', `넘김 ${M.skips.map(sec).join(' · ')}초`);
  check(M.replayAt - M.skips[0] <= 2 && M.replayAt > 0, '다음 토막(다시 보기)으로', `${sec(M.replayAt)}초`);
});
const last = (M) => {
  calm(M);
  const full = M.A.find((r) => r.evs.includes('phase:fulltime')), bye = M.A.find((r) => r.texts.some((t) => t.t.includes('경기 종료')));
  const seq = [M.celebAt, M.replayAt, full ? full.g : -1, M.gone];
  check(seq.every((g, i) => g > 0 && (i === 0 || g > seq[i - 1])), '넣은 선수 → 다시 보기 → 종료 → 결과', seq.map(sec).join(' → ') + '초');
  check(!bye || bye.g > M.replayAt, "축하가 끝나기 전에 '경기 종료' 가 뜨지 않는다", bye ? `${sec(bye.g)}초` : '글자 없음');
  return full;
};
await run('golden', '골든골', { device: 'touch', scene: 'golden', holdAfter: true }, (M) => {
  const full = last(M), after = full ? M.A.filter((r) => r.ph === 'fulltime') : [];
  const said = after.filter((r) => r.texts.some((t) => t.t.includes('경기 종료') && t.t.includes('승리'))).length;
  check(said >= 40, "축하가 끝나면 '경기 종료' 와 이긴 팀이 뜬다", `${sec(said)}초`);
  check(after.length > 0 && after.every((r) => !r.pads), '끝난 화면에 터치 단추가 돌아오지 않는다', `${after.filter((r) => r.pads).length}틱`);
});
await run('whistle', '종료 직전의 골', { device: 'touch', scene: 'whistle', holdAfter: true }, (M) => {
  last(M);
  check(M.kickoffAt < 0 || M.A.filter((r) => r.ph === 'kickoff').length <= 3, '킥오프 대형을 보여 주지 않고 끝난다', `${M.A.filter((r) => r.ph === 'kickoff').length}틱`);
});
await run('late', '종료 1초 안쪽의 골 (시간이 조금 남았다)', { device: 'touch', scene: 'late', holdAfter: true }, (M) => {
  check(M.A[0].left > 0 && M.A[0].left < 60, '골이 난 때 남은 시간 0–1초', `${sec(M.A[0].left)}초`);
  last(M);
  check(M.A.filter((r) => r.ph === 'kickoff').length <= 3, '킥오프 대형을 보여 주지 않고 끝난다', `${M.A.filter((r) => r.ph === 'kickoff').length}틱`);
});
await run('off', '다시 보기 끔', { device: 'touch', replay: 'off', holdAfter: true }, (M) => {
  calm(M, { replay: false });
  check(M.replayAt < 0 && M.playAt > 0 && M.playAt <= 330, '줄 → 다음 킥오프 ≤ 5.5초', `${sec(M.playAt)}초`);
});
await run('own', '자책골', { device: 'touch', scene: 'own', max: 280 }, (M) => {
  const one = M.changes.filter((c) => c.g < 84).length;
  check(one === 0 && M.changes.filter((c) => c.g < NET + CELEB - 2).length === 1, '화면 바뀜 0 → 1', list(M));
  check(M.seen >= 72, '공이 보이는 시간 ≥ 1.2초', `${sec(M.seen)}초`);
  const s = M.A.find((r) => r.cur === 'goalCeleb');
  check(s && s.star && s.star.team === 0, '축하 화면은 점수를 얻은 팀의 선수', s && s.star ? `팀 ${s.star.team} 선수 ${s.star.id}` : '없음');
  check(M.cross < 1.6, '골을 보는 동안 화면을 가로질러 달리는 사람 없음', `가장 많이 움직인 사람 ${M.cross.toFixed(1)}m`);
});
await run('concede', '먹힌 골 (카메라가 골문 뒤쪽)', { device: 'touch', scene: 'concede', max: 280 }, (M) => {
  check(M.changes.filter((c) => c.g < 84).length === 0 && M.changes.filter((c) => c.g < NET + CELEB - 2).length === 1, '화면 바뀜 0 → 1', list(M));
  check(M.turn < 45, '보던 쪽을 지킨다 (< 45°)', `${M.turn.toFixed(0)}°`);
  check(M.seen >= 72, '공이 뒤 기둥에 가리지 않고 보이는 시간 ≥ 1.2초', `${sec(M.seen)}초`);
  check(M.face >= 0.95 && M.foes === 0, '얼굴이 보이고 상대가 곁에 없다', `얼굴 ${(M.face * 100).toFixed(0)}% · 상대 ${M.foes}명`);
  check(M.cross < 1.6, '골을 보는 동안 화면을 가로질러 달리는 사람 없음', `가장 많이 움직인 사람 ${M.cross.toFixed(1)}m`);
});
await run('beside', "먹힌 골, 넣은 선수가 '골!!' 이 설 자리에 있다", { device: 'touch', scene: 'beside', max: 110 }, (M) => {
  check(M.goalText > 0 && M.cover <= 0.12, "'골!!' 이 넣은 선수를 비켜선다 (덮는 몫 ≤ 12%)", `${(M.cover * 100).toFixed(0)}%`);
  check(M.seen >= 72, '비켜서도 공을 덮지 않는다 (보이는 시간 ≥ 1.2초)', `${sec(M.seen)}초`);
});
const sight = {};
await run('palace', '궁궐 돌마당에서 먹힌 골 (큰 깃발 하나를 카메라 앞에 옮겨 세운다)', { device: 'touch', scene: 'palace', max: 200, plant: { id: 'palace_banner', x: -27.9, z: 5 }, script: { 60: async (a) => { sight.net = await a.page.evaluate(front); }, 190: async (a) => { sight.after = await a.page.evaluate(front); } } }, (M) => {
  check(sight.net && sight.net.cover <= 0.05, '공이 든 그물을 볼 때 소품이 앞을 막지 않는다 (화면의 ≤ 5%)', `${(sight.net.cover * 100).toFixed(0)}% · 감춘 것 ${sight.net.veil.join(', ') || '없음'}`);
  check(sight.net.gone > 0 && sight.after && sight.after.gone === 0, '감춘 소품은 넣은 선수의 화면에서 모두 제자리에 있다', `${sight.net.gone} → ${sight.after ? sight.after.gone : '?'} (모두 ${sight.net.all})`);
  check(M.seen >= 72, '공이 보이는 시간 ≥ 1.2초', `${sec(M.seen)}초`);
});
// 진짜 골 여덟 가지 × 여덟 구장: 골을 보는 동안 카메라와 그물 사이에 아무것도 없다
if (want.includes('sights')) {
  const grounds = arg('grounds', 'grass,ice,volcano,beach,moon,palace,desert,dirt').split(','), human = Number(arg('human', '0'));
  console.log(`\n[sights] 골을 보는 동안 카메라와 골문 사이가 비어 있다 (${human ? '손님' : '안방'} 팀을 조종)`);
  const mouth = { L: F.halfLength, w: F.goal.halfWidth, h: F.goal.height, d: F.goal.depth };
  for (const pitch of grounds) {
    const context = await browser.newContext({ viewport: { width: W, height: H }, isMobile: true, hasTouch: true, locale: 'ko-KR', bypassCSP: true }), page = await context.newPage();
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('pageerror', (e) => errors.push(String(e.message)));
    await page.goto(`${srv.url.replace(/\/$/, '')}/index.html?scene=match&human=${human}&home=kor&away=fra&pitch=${pitch}&seed=7&hazards=0&cutin=full&camview=diagonal&quality=mid&replay=off&tips=0&intro=0&mute=1&device=touch`, { waitUntil: 'load' });
    await page.waitForFunction(() => document.documentElement.dataset.hk === 'ready' && window.__hk && window.__hk.match, null, { timeout: 90000 });
    await page.evaluate(() => window.__hk.loop.setPaused(true));
    await page.addStyleTag({ content: '*{transition:none !important;animation:none !important}' });
    await page.evaluate(eye);
    let worst = { cover: 0, shut: 0, near: 0, board: 0 }, least = Infinity, leastBy = '', frame = 0, goals = 0, gone = 0, back = 0, all = 0, bad = [];
    for (const mine of [true, false]) for (const near of [true, false]) for (const side of [1, -1]) {
      all += 1;
      const by = mine === (human === 0) ? 0 : 1, s = by === 0 ? 1 : -1;                    // 전반: 안방 팀이 오른쪽 골문으로 찬다
      await page.evaluate(() => window.__hk.stepUntil((m) => m.phase === 'play', 2400));
      const z0 = side * (near ? 1.4 : 5), x0 = F.halfLength - (near ? 3 : 12), speed = near ? 16 : 24, vz = (side * 1.1 - z0) / ((F.halfLength - x0) / speed);
      const res = await page.evaluate(async ({ by, s, x0, z0, speed, vz, near }) => {
        const hk = window.__hk, who = by * 5 + 3, keep = (1 - by) * 5;
        for (const p of hk.match.players) hk.scenario({ type: 'place', player: p.id, x: p.id === who ? s * (x0 - 1) : p.id === keep ? -s * 12 : -s * (2 + p.id), z: p.id === who ? z0 : p.id === keep ? (z0 > 0 ? -5 : 5) : p.id % 2 ? 8 : -8, yaw: s > 0 ? Math.PI / 2 : -Math.PI / 2 });
        await hk.step(1);
        // 카메라가 그쪽을 보고 있도록 공을 먼저 그 자리에 세워 둔다
        const spot = hk.match.players.map((p) => [p.id, p.x, p.z, p.yaw]);
        for (let i = 0; i < 45; i++) { for (const [player, x, z, yaw] of spot) hk.scenario({ type: 'place', player, x, z, yaw }); hk.scenario({ type: 'ball', x: s * x0, y: 0.11, z: z0, vx: 0, vy: 0, vz: 0 }); await hk.step(1); if (hk.match.phase !== 'play') return { why: hk.match.phase }; }
        hk.scenario({ type: 'ball', x: s * x0, y: 0.3, z: z0, vx: s * speed, vy: near ? 1.2 : 3, vz });
        const b = hk.match.ball; b.lastTouch = who; b.lastTouchTeam = by;
        for (let i = 0; i < 90 && hk.match.phase !== 'goal'; i++) await hk.step(1);
        return { why: hk.match.phase, team: hk.match.goal ? hk.match.goal.team : -1 };
      }, { by, s, x0, z0, speed, vz, near });
      const tag = `${mine ? '넣은' : '먹힌'} 골 · ${near ? '골문 앞' : '멀리'} · ${side > 0 ? '카메라 쪽' : '먼 쪽'}`;
      if (res.why !== 'goal' || res.team !== by) { bad.push(`${tag}: 골 없음 (${res.why})`); continue; }
      goals += 1;
      const rows = [];
      const step = (n) => page.evaluate(async (k) => { const o = []; for (let i = 0; i < k; i++) { await window.__hk.step(1); o.push(window.__eye()); } return o; }, n);
      for (const n of [30, 30, 24]) {
        rows.push(...await step(n));
        const f = await page.evaluate(`(${front.toString()})(${JSON.stringify(mouth)})`);
        gone = Math.max(gone, f.gone);
        for (const k of Object.keys(worst)) worst[k] = Math.max(worst[k], f[k]);
        if (f.cover > 0.05 || f.shut > 0 || f.near > 0.25) bad.push(`${tag} ${rows.length}틱: 앞 ${(f.cover * 100).toFixed(0)}% · 가까운 것 ${(f.near * 100).toFixed(0)}% · 가린 골문 ${f.shut}/${f.seen} ${JSON.stringify(f.what)}`);
      }
      const why = rows.map((r) => (!inside(r.bs, 8) ? '화면 밖' : hidden(r) || (covers(r, r.bs[0], r.bs[1]) ? '글자' : '')));
      frame = Math.max(frame, why.filter((w) => /post|bar|side/.test(w)).length);                       // 골대의 가는 기둥 뒤를 지나는 틱은 따로 적는다
      const clear = why.filter((w) => !w || /post|bar|side/.test(w)).length;
      if (clear < least) { least = clear; const n = {}; for (const w of why) if (w) n[w] = (n[w] || 0) + 1; leastBy = `${tag} ${JSON.stringify(n)}`; }
      await step(110);
      back = Math.max(back, (await page.evaluate(front)).gone);
    }
    await context.close();
    check(goals === all && worst.cover <= 0.05 && worst.shut === 0 && worst.near <= 0.25, `${pitch}: 가린 골문 0, 앞을 막는 소품 ≤ 5%, 가까운 것 모두 ≤ 25%`, `${worst.shut} · ${(worst.cover * 100).toFixed(1)}% · ${(worst.near * 100).toFixed(1)}% · 광고판이 가린 점 ${worst.board} · 골 ${goals}/${all}${gone ? ` · 감춘 소품 ${gone}` : ''}${bad.length ? '\n        ' + bad.join('\n        ') : ''}`);
    check(goals === all && least >= 72 && back === 0, `${pitch}: 처음 1.4초 가운데 1.2초 넘게 공이 화면 안에 있고 골대 말고는 아무것도 가리지 않는다. 감춘 소품은 돌아온다`, `${sec(least)}초 (${leastBy}) · 골대 기둥에 걸린 가장 긴 시간 ${sec(frame)}초 · 남은 것 ${back}`);
  }
}
// 골을 보는 동안 골문 뒤의 관중석이 사라지지 않는다: 사라지던 씨앗 그대로 (모두 왼쪽 골: grass 2 · dirt 2 는 검토, grass 8 의 셋째 골 · ice 13 의 첫 골은 재확인)
if (want.includes('stand')) {
  console.log('\n[stand] 골을 보는 동안 골문 뒤의 관중석이 그대로 서 있다');
  for (const [pitch, seed, least] of [['grass', 2, 3], ['dirt', 2, 3], ['grass', 8, 3], ['ice', 13, 2]]) {
    let goals = 0, left = 0, gone = 0, swept = null, games = 0;
    const bad = [];
    // 골이 적은 경기면 다음 씨앗(+100)의 경기에서 마저 센다: 볼 골의 수는 그대로다
    for (; games < 4 && (games === 0 || goals < least || left < 1); games++) {
    const context = await browser.newContext({ viewport: { width: W, height: H }, locale: 'ko-KR', bypassCSP: true }), page = await context.newPage();
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('pageerror', (e) => errors.push(String(e.message)));
    await page.goto(`${srv.url.replace(/\/$/, '')}/index.html?scene=match&human=none&home=kor&away=fra&pitch=${pitch}&seed=${seed + games * 100}&hazards=0&cutin=off&quality=low&replay=off&tips=0&intro=0&mute=1`, { waitUntil: 'load' });
    await page.waitForFunction(() => document.documentElement.dataset.hk === 'ready' && window.__hk && window.__hk.match, null, { timeout: 90000 });
    await page.evaluate(() => { window.__hk.loop.setPaused(true); window.__hk.ctx.stage.render = () => {}; });
    for (let g = 0; g < 4; g++) {
      const r = await page.evaluate(async () => {
        const hk = window.__hk;
        const over = (m) => !m || m.phase === 'ended' || m.phase === 'fulltime';
        for (let k = 0; k < 4 && !over(hk.match) && hk.match.phase !== 'goal'; k++) await hk.stepUntil((m) => over(m) || m.phase === 'goal', 6000);      // 첫 골이 늦게 나는 씨앗도 끝까지 본다
        const m = hk.match;
        if (!m || m.phase !== 'goal') return null;
        const side = m.ball.x > 0 ? 'endR' : 'endL', st = hk.ctx.stage.active.stands;
        let off = 0;
        for (let i = 0; i < 20; i++) { await hk.step(5); if (st.info().hidden.includes(side)) off += 1; }
        const o = { side, off };
        await hk.stepUntil((x) => over(x) || x.phase === 'play', 900);
        return o;
      });
      if (!r) break;
      goals += 1;
      if (r.side === 'endL') left += 1;
      if (r.off) { gone += 1; bad.push(`${g + 1}번째 골 ${r.side} ${r.off}/20`); }
    }
    swept = swept || await page.evaluate(sweep, F.halfLength);
    await context.close();
    }
    check(goals >= least && left >= 1 && gone === 0, `${pitch} ${seed}: 골마다 처음 1.7초 내내 보인다`, `골 ${goals} (왼쪽 ${left}, 경기 ${games}) · 사라진 골 ${gone}${bad.length ? ' · ' + bad.join(' / ') : ''}`);
    check(swept.n > 10000 && swept.gone === 0, `${pitch} ${seed}: 어느 쪽에서 보던 골이든 카메라가 끝 관중석에 들지 않는다`, `훑은 골 ${swept.n} · 사라진 골 ${swept.gone} · 가장 먼 눈 |x| ${swept.far.toFixed(2)} m${swept.ex ? ' · ' + JSON.stringify(swept.ex) : ''}`);
  }
}
// 넣은 선수의 축하 (브라우저 없이). ① 영웅이 정한다: 같은 영웅은 언제나 같은 축하, 주장 여덟은 혼자만 쓰는 것, 한 나라의 다섯은 서로 다르다 (chars/party.js).
// ② 축하 묶음을 아직 못 받았으면 예전 규칙: 한 경기에서 바로 앞 골과 같은 것이 나오지 않고, 다를 때는 sim 이 고른 것 그대로다
if (want.includes('party')) {
  console.log('\n[party] 축하는 영웅이 정한다. 축하 묶음이 없으면 이어진 골의 축하가 서로 다르다');
  const A = await import(pathToFileURL(path.join(ROOT, 'src/gfx/chars/animmap.js')).href);
  const { airInit } = await import(pathToFileURL(path.join(ROOT, 'src/gfx/chars/airmap.js')).href);
  const show = (who, has) => (match, k, lead = true) => { const v = { s: 200, who, has, dur: () => 4, speed: () => 1, memo: {} }; airInit(v); const o = A.resolveAnim({ id: 3, state: 'emote', sub: 'celebrate' + k, act: { lead }, ki: 0 }, match, v); return o.clip; };
  const D = await import(pathToFileURL(path.join(ROOT, 'src/data/index.js')).href);
  await D.loadData();
  const nations = D.listTeams().filter((t) => !t.custom).map((t) => D.resolveTeam(t.id)), clipOf = {};
  let fickle = 0;
  for (const t of nations) for (const s of t.slots) {
    const f = show(s.heroId, () => true), all = [];
    for (let g = 0; g < 12; g++) { const m = { goal: { tick: g }, rng: {} }; all.push(f(g % 2 ? Object.create(m) : m, 1 + (g % 4))); }
    clipOf[s.heroId] = all[0]; if (new Set(all).size !== 1) fickle += 1;
  }
  const names = Object.keys(clipOf), capt = nations.map((t) => t.captain);
  const shared = capt.filter((c) => names.some((n) => n !== c && clipOf[n] === clipOf[c]));
  const dull = nations.filter((t) => new Set(t.slots.map((s) => clipOf[s.heroId])).size !== t.slots.length).map((t) => t.id);
  check(names.length === 40 && capt.length === 8 && fickle === 0, '영웅마다 언제나 같은 축하', `영웅 ${names.length} · 바뀌는 영웅 ${fickle}`);
  check(shared.length === 0, '주장 여덟은 저마다 혼자만의 축하', shared.join(' ') || capt.map((c) => clipOf[c]).join(' '));
  check(dull.length === 0, '한 나라의 다섯은 서로 다른 축하', dull.join(' ') || `가짓수 ${new Set(Object.values(clipOf)).size}`);
  const shown = show(undefined, () => false);
  const own = [1, 2, 3, 4].map((k) => shown({ goal: { tick: k }, rng: {} }, k));
  let same = 0, moved = 0, wobble = 0, n = 0;
  for (let seed = 1; seed <= 50; seed++) {
    const m = { goal: null, rng: {} };
    let q = seed * 7919, last = '';
    for (let g = 0; g < 8; g++) {
      q = (Math.imul(q, 1103515245) + 12345) >>> 0;
      const k = 1 + ((q >>> 16) % 4);
      m.goal = { tick: g * 1000 };
      const shell = Object.create(m);                                              // 게임처럼: 골 장면은 골마다 새 껍데기로 그린다 (gfx/goalview.js)
      const a = shown(g % 2 ? shell : m, k);
      for (let t = 0; t < 4; t++) if (shown(t % 2 ? shell : m, k) !== a) wobble += 1;   // 한 골 안에서는 바뀌지 않는다
      m.goal = null; shown(m, k);                                                  // 골 장면이 끝난 틱
      n += 1; if (a === last) same += 1; if (a !== own[k - 1] && own[k - 1] !== last) moved += 1;
      last = a;
    }
  }
  check(new Set(own).size === 4 && same === 0 && moved === 0 && wobble === 0, '400골에서 이어진 같은 축하 0', `같은 것 ${same} · 까닭 없이 바뀐 것 ${moved} · 도중에 바뀐 것 ${wobble} · 골 ${n} · 가짓수 ${new Set(own).size}`);
  // 걷거나 미끄러지는 산 세리머니 (stylecele.js 의 travel · slide): 두 골 장면이 같은 길을 가고, 주인공은 화면을 벗어나지 않고, 동료와 몸이 겹치지 않는다 (POLISH_SPEC 4.5)
  const url = (f) => pathToFileURL(path.join(ROOT, f)).href, at = (f) => import(url(f));
  registerHooks({ resolve: (q, c, next) => (q === 'three' ? { url: url('vendor/three/three.module.js'), shortCircuit: true } : q.startsWith('three/addons/') ? { url: url('vendor/three/addons/' + q.slice(13)), shortCircuit: true } : next(q, c)) });
  const { GoalView } = await at('src/gfx/goalview.js'), { goalPlan } = await at('src/gfx/goalplan.js'), { CELE } = await at('src/gfx/chars/stylecele.js'), { createGoalStage } = await at('src/gfx/stage/venuecam.js'), S = await at('src/sim/index.js');
  const m = S.createMatch({ home: 'kor', away: 'fra', pitch: 'grass', seed: 5, headless: true, humans: [] });
  for (let i = 0; i < 600; i++) S.step(m, []);
  const R = {};
  for (const [name, half] of [['1000x609', 0.518], ['1000x755', 0.418], ['844x390', 0.682]]) for (const cele of ['ce_stroll', 'ce_slide']) for (const where of ['stadium', 'venue']) {
    const r = R[`${where} ${cele} ${name}`] = { way: 0, off: 0, near: 9, step: 0, legs: 1 };
    for (let g = 0; g < 12; g++) {
      const star = 1 + (g % 4), x = 13 + (g % 3) * 3, z = -7 + g * 1.3;
      m.players.forEach((p, k) => { p.x = p.px = k === star ? x : x - 4 - ((k * 3 + g) % 9); p.z = p.pz = k === star ? z : -8 + ((k * 5 + g * 2) % 16); p.yaw = p.pyaw = g * 0.5; p.state = 'emote'; p.sub = 'celebrate1'; p.act = { lead: k === star }; });
      m.goal = { tick: 5000 + g, team: 0, scorer: star, own: false, x: F.halfLength, y: 0.5, z: 1 };
      const plan = goalPlan(m, m.goal, { x: 0.44, z: -0.9 }, null, { half, isFar: () => g % 2 === 0 });
      plan.tick = m.goal.tick; plan.move = CELE[cele];
      const V = where === 'stadium' ? new GoalView({ camera: { goalPlan: plan } }) : createGoalStage([[30, 0, 3], [0, 20, 1]]);
      let q0 = null, sx = 0, sz = 0, fx = 0, fz = 0;
      for (let pt = 1; pt <= NET + CELEB; pt++) {
        m.phaseTick = pt;
        if (where === 'venue' && pt < NET) continue;
        const out = where === 'stadium' ? V.frame(m, { alpha: 1 }) : V.view(m, { alpha: 1 }, pt, plan), q = out.match.players[star];
        if (pt < NET) continue;
        if (!q0) { q0 = [q.x, q.z]; const C = where === 'stadium' ? [plan.x, plan.z, plan.yaw] : [V.shot.C.x, V.shot.C.z, Math.atan2(V.shot.f.x, V.shot.f.z)]; [sx, sz] = C; fx = C[2]; r.last = [q.x, q.z]; }
        const k = (pt - NET) / CELEB, a = fx + ((10 * Math.PI) / 180) * (k - 0.35) * (V.shot ? V.shot.arc : 1), D = 4.6 * (1.05 - 0.08 * k), dx = q.x - sx, dz = q.z - sz;
        const fwd = D - (dx * Math.sin(a) + dz * Math.cos(a)), lat = dx * Math.cos(a) - dz * Math.sin(a);
        r.off = Math.max(r.off, Math.abs(lat) / (fwd * half));
        const st = Math.hypot(q.x - r.last[0], q.z - r.last[1]); r.step = Math.max(r.step, st); r.last = [q.x, q.z];
        if (CELE[cele].travel && Math.abs(q.speed / 60 - st) > 0.004) r.legs = 0;
        r.way = Math.max(r.way, Math.hypot(q.x - q0[0], q.z - q0[1]));
        for (const o of out.match.players) if (o.id !== star && o.team === m.players[star].team && !o.isGK && pt > NET + 24) r.near = Math.min(r.near, Math.hypot(o.x - q.x, o.z - q.z));
      }
    }
    const lim = where === 'stadium' ? 0.86 : 1;
    check(r.way > 1.2 && r.off <= lim && r.step < 0.12 && r.legs === 1 && r.near >= 0.9, `${where === 'stadium' ? '경기장' : '동네 구장'} ${cele} ${name}: 걸어가고, 화면 안이고, 동료와 떨어져 있다`, `간 거리 ${r.way.toFixed(2)} m · 화면 절반의 ${(r.off * 100).toFixed(0)}% · 동료와 ${r.near.toFixed(2)} m · 한 틱 ${(r.step * 100).toFixed(1)} cm${r.legs ? '' : ' · 다리의 빠르기가 다름'}`);
  }
}
await run('special', '앞서 다른 동료가 슛한 뒤, 필살 슛으로 넣은 골의 다시 보기', { device: 'touch', scene: 'special', max: 440 }, (M) => {
  const r = M.A.filter((x) => x.cur === 'replay'), far = Math.max(0, ...r.slice(1).map((b, i) => Math.hypot(b.pos[0] - r[i].pos[0], b.pos[1] - r[i].pos[1], b.pos[2] - r[i].pos[2])));
  check(r.length >= 150 && far <= 1, '다시 보기의 카메라가 튀지 않는다 (한 틱에 1 m 이하)', `가장 큰 걸음 ${far.toFixed(2)} m · ${sec(r.length)}초`);
  check(M.changes.filter((c) => c.g > M.replayAt && c.to === 'replay').length === 0, '각도 하나로 끝까지', list(M));
});
console.log('');
check(errors.length === 0, '콘솔 오류 0', errors.slice(0, 3).join(' | ') || '0');
if (arg('rows', '')) fs.writeFileSync(arg('rows'), JSON.stringify(dump));
await browser.close();
await srv.close();
console.log(`\ngoal_scene_proof  ${fail ? 'FAIL' : 'PASS'}  ${pass} 통과 · ${fail} 실패  (${((Date.now() - T0) / 1000).toFixed(0)}초)`);
process.exit(fail ? 1 : 0);
