// tools/feelprobe/flight.mjs — 날아가는 공이 화면에서 읽히는가 (PLAY3_SPEC 3.2 의 F5–F8 · F10 · F11 · F15, 그림에서 재는 F9). 담당 PRES.
//   node tools/feelprobe.mjs --only flight [--seeds 3] [--shot-seeds 5] [--part special,shot,play] [--ids a,b] [--root 다른 트리] [--size 1000x609]
//                                          [--f9 1 [--f9-ids a,b,c,d]]   ← 브라우저로 그림에서 잰다 (느리다)
//                                          [--f14 1 [--f14-ids a,b] [--f14-seeds 1]]   ← 수비 필살기 32 · 특수 세이브 8 의 충격 자리 (PRES-2, 브라우저. 팀 둘씩 네 쪽)
// 브라우저 없이 진짜 시뮬레이션 · 진짜 카메라(gfx/camera.js) · 진짜 공 크기(gfx/chars/ball.js fit) · 진짜 길(gfx/fx/flightpath.js)을
// 1실제 틱 = 1프레임(60 fps)으로 돌려 1280×720 화면에 투영한다. 읽기만 한다.
//
// 재는 법
//   비행 틱      발사부터 격돌(또는 골 · 죽음)까지 ball.sp.stage === 'fly' 이고 세계가 멈춰 있지 않은 틱 (발사 정지 10틱 · 끼어든 컷인은 뺀다)
//   화면 빠르기  앞 틱의 화면 자리(앞 틱의 카메라)에서 이 틱의 화면 자리(이 틱의 카메라)까지의 px
//   골문         쏘는 쪽 골문의 네 모서리가 모두 화면 안인 틱의 몫
//   카메라 바뀜  첫 비행 틱부터 격돌 · 골 · 죽은 틱 앞까지 director.shot 이 달라진 횟수 + 그동안 카메라의 자리가 0.5 m 넘게 움직였으면 1
//                (공을 따라 도는 카메라는 이름이 그대로여도 '한 자리에서 본다'가 아니다)
//   바닥 빠르기  골문 가운데(골라인 위의 점)가 한 틱에 화면에서 움직인 px — 옛 추적 카메라의 39 px 는 이쪽 값이다. detail 에만 적는다
//   F14          경기 화면(?auto=match)에서 필살기를 걸고, 닿은 틱(special impact · 세이브는 clash result)에 fx 의 고리 · 줄기 풀(rings · streak)로 들어간
//                모든 emit 의 자리를 적는다 (빗나간 판은 충격이 없으므로 다섯 판까지 다시 건다) — 어느 모듈이 그렸는지 가리지 않는다. 그 가운데 값(x · z 따로)과 sim 이 말하는 목표(맞은 상대 — 여럿이면 상대마다 제 몫으로 재어 가장 나쁜 값 — 의 선수 · 세이브는 공)의
//                거리. atCaster = 목표에서 1 m 밖이면서 시전자 1 m 안에 그려진 몫
//   길이 남은 틱 결과 사건 틱부터 줄의 진하기가 LINE_SEEN 이상인 마지막 틱까지
// 느린 비행은 sim 의 규칙('flight' 슬로)이다. 걸리지 않으면 notes 에 적는다.
import path from 'node:path';
import { register } from 'node:module';
import { pathToFileURL } from 'node:url';
import { ROOT, judge, custom, THRESHOLDS, q } from './lib.mjs';

let W = 1280, H = 720;                   // --size (관문은 1280×720 으로 잰다)
const DT = 1 / 60;
const LINE_SEEN = 0.12;                  // 이보다 옅은 줄은 남은 것으로 치지 않는다
const WAIT = 1500, AFTER = 130;          // 필살기 하나를 기다리는 틱 · 결과 뒤에 보는 틱
const R90 = Math.PI / 2;

/** node 에서 gfx 를 읽게 'three' 를 vendor 로 돌린다 */
function hookThree(root) {
  const V = pathToFileURL(path.join(root, 'vendor/three/')).href;
  register('data:text/javascript,' + encodeURIComponent(`const V=${JSON.stringify(V)};export async function resolve(s,c,n){if(s==='three')return{url:V+'three.module.js',shortCircuit:true};if(s.startsWith('three/addons/'))return{url:V+'addons/'+s.slice(13),shortCircuit:true};return n(s,c);}`));
}

/** 아무 이펙트도 그리지 않는 fx (길의 입자 · 임팩트가 부르는 곳) */
function nullFx() {
  const f = () => px;
  const px = new Proxy(f, { get: (t, k) => (k === Symbol.toPrimitive ? () => 0 : px), apply: () => 0, set: () => true });
  return { glow: px, streak: px, rings: px, dust: px, warp: px, decals: px, screen: px, n: () => 0, later() {}, bloom() {}, _cam: null };
}

async function setup(root) {
  hookThree(root);
  const imp = (rel) => import(pathToFileURL(path.join(root, rel)).href);
  const tryImp = async (rel) => { try { return await imp(rel); } catch (e) { return { missing: String(e && e.message) }; } };
  const data = await imp('src/data/index.js');
  await data.loadData();
  const T = await imp('vendor/three/three.module.js');
  return {
    data, THREE: T, B: data.BALANCE, sim: await imp('src/sim/index.js'), cam: await imp('src/gfx/camera.js'), params: await imp('src/core/params.js'),
    look: await tryImp('src/gfx/flightlook.js'), path: await tryImp('src/gfx/fx/flightpath.js'), ball: await tryImp('src/gfx/chars/ball.js'), way: await tryImp('src/gfx/camera/way.js'),
  };
}

/** 한 경기를 보는 눈: 카메라 · 공 크기 · 길을 틱마다 함께 돌린다 */
class Eye {
  constructor(L, match) {
    const { THREE } = L;
    this.L = L; this.m = match;
    this.dir = new L.cam.CameraDirector({ params: { camview: 'diagonal' } });
    const c = this.dir.camera;
    c.aspect = W / H; c.updateProjectionMatrix();
    this.dir._wayMod = L.way;                    // 게임에서는 CameraDirector.load() 가 받는다
    this.dir.begin(match);
    this.dir.resync(match);
    this.pos = new THREE.Vector3(); this.v = new THREE.Vector3(); this.at = null;
    this.ball = null;
    if (L.ball.BallView && L.ball.BallView.prototype.fit) {
      const o = () => ({ position: new THREE.Vector3(), scale: new THREE.Vector3(1, 1, 1) });
      this.ball = Object.assign(Object.create(L.ball.BallView.prototype), {
        object: o(), caster: o(), center: new THREE.Vector3(), _camAt: new THREE.Vector3(), _camHas: false,
        k: 1, base: 1, speed: 0, shot: false, loft: false, special: false, back: false, low: false,
      });
    }
    this.path = L.path.FlightPath ? new L.path.FlightPath({ fx: nullFx(), quality: { name: 'high' } }) : null;
    if (this.path) this.path.setQuality({ name: 'high' });
  }

  events(evs) {
    for (const e of evs) { this.dir.onEvent(e, this.m); if (this.path) this.path.onEvent(e, this.m); if (this.ball && e.type === 'kick') this.ball.kicked(e); }
  }

  /** 이 틱의 화면 */
  frame() {
    const m = this.m, b = m.ball, c = this.dir.camera, prev = this.at;
    this.dir.sync(m, 1, { dt: DT, rawDt: DT, worldDt: DT * (m.time.vis ?? 1), alpha: 1 });
    c.updateMatrixWorld(true);
    this.pos.set(b.x, b.y, b.z);
    let k = 1;
    if (this.ball) { this.ball.read(b, this.pos); this.ball._place(); this.ball.fit(c, H, DT); k = this.ball.k; }
    if (this.path) { this.path.sync(m, 1, this.ball ? this.ball.object.position : this.pos); this.path.update(c, H, false); }
    const s = this.project(b.x, b.y, b.z);
    const d = c.position.distanceTo(this.pos);
    const px = 2 * this.L.B.ball.radius * (b.scale || 1) * k * (H / (2 * d * Math.tan((c.fov * Math.PI) / 360)));
    this.at = s;
    return { x: s.x, y: s.y, in: s.in, move: prev ? Math.hypot(s.x - prev.x, s.y - prev.y) : NaN, px, shot: this.dir.shot, info: this.path ? this.path.info() : [], fov: c.fov };
  }

  project(x, y, z) {
    const v = this.v.set(x, y, z), c = this.dir.camera;
    v.applyMatrix4(c.matrixWorldInverse);
    const front = v.z < 0;
    v.applyMatrix4(c.projectionMatrix);
    return { x: (v.x * 0.5 + 0.5) * W, y: (0.5 - v.y * 0.5) * H, front, in: front && Math.abs(v.x) <= 1 && Math.abs(v.y) <= 1 };
  }

  /** dir(+1|-1) 쪽 골문의 네 모서리가 모두 화면 안인가 */
  goal(dir) {
    const F = this.L.B.field, hw = F.goal.halfWidth, h = F.goal.height;
    for (const z of [-hw, hw]) for (const y of [0, h]) if (!this.project(F.halfLength * dir, y, z).in) return false;
    return true;
  }
}

function stepOnce(L, m, eye, inputs, before, log) {
  if (before) before(m);
  L.sim.step(m, inputs);
  if (log) for (const e of m.events) log.push(e);
  eye.events(m.events);
  return eye.frame();
}

/** 세계가 선 틱: 히트스톱 · 컷인 (비행 중에 골키퍼의 필살 선방 컷인이 끼어든 틱은 비행으로 세지 않는다) */
const frozen = (m) => m.time.hitStop > 0 || m.time.scale === 0 || !!(m.cine && m.cine.kind === 'cutin');

// ── 필살 슛 ─────────────────────────────────────────────────────────────────

function runSpecial(L, id, seed, before) {
  const p = L.params.parseParams(`scene=fxlab&special=${id}&seed=${seed}`);
  const cfg = L.params.matchIntentFromParams({ ...p, human: 'none' }, {}, null).config;
  const m = L.sim.createMatch(cfg);
  if (!L.sim.debugScenario(m, { type: 'special', id })) return { id, seed, fail: 'debugScenario' };
  // 씨앗마다 다른 자리에서: 14 m 한가운데 · 10 m 옆 · 18 m 옆 (scenario 가 세운 주인을 다시 옮긴다)
  const spot = [null, [10, 5], [18, -6], [12, -8], [16, 8]][(seed - 1) % 5], who = m.players.find((q) => q.heroId === L.data.getSpecial(id).hero);
  if (spot && who) L.sim.debugScenario(m, { type: 'place', player: who.id, x: (L.B.field.halfLength - spot[0]) * m.teams[who.team].dir, z: spot[1] });
  const eye = new Eye(L, m);
  const r = { id, seed, move: [], px: [], goal: 0, n: 0, hidden: 0, shots: [], real: 0, archetype: null, element: null, result: null, after: null, camPath: 0, jump: 0, ground: [], goalNear: 0, nNear: 0, clashGoal: 0, clashN: 0, off: 0, cut: [], scale: [] };
  let flying = false, clashed = false, done = -1, last = null, sgn = 1, cam0 = null, g0 = null;
  for (let i = 0; i < WAIT; i++) {
    const f = stepOnce(L, m, eye, [], before, null);
    const b = m.ball, sp = b.sp, mine = sp && sp.id === id;
    if (mine && sp.stage === 'clash') clashed = true;
    if (done < 0 && !clashed && mine && sp.stage === 'fly' && b.mode === 'special') {
      r.archetype = sp.archetype; r.element = sp.element; sgn = m.teams[sp.team].dir;
      r.real += 1;
      if (!frozen(m)) {
        const near = L.B.field.halfLength - b.x * sgn <= 5;
        if (flying && Number.isFinite(f.move) && !b.hidden) r.move.push(f.move);
        r.n += 1;
        if (b.hidden) r.hidden += 1; else { r.px.push(f.px); if (!f.in) r.off += 1; }
        const cp = eye.dir.camera.position, gp = eye.project(L.B.field.halfLength * sgn, 0, 0);
        if (cam0) { const go = Math.hypot(cp.x - cam0.x, cp.y - cam0.y, cp.z - cam0.z); r.camPath += go; if (go > 0.6) r.jump += 1; if (g0.front && gp.front) r.ground.push(Math.hypot(gp.x - g0.x, gp.y - g0.y)); }
        cam0 = { x: cp.x, y: cp.y, z: cp.z }; g0 = gp;
        const g = eye.goal(sgn);
        if (g) r.goal += 1;
        if (near) { r.nNear += 1; if (g) r.goalNear += 1; }
        if (last !== null && f.shot !== last) r.cut.push(last + '>' + f.shot + '@' + r.n);
        last = f.shot; r.shots.includes(f.shot) || r.shots.push(f.shot);
        r.scale.push(m.time.scale);
        flying = true;
      }
    } else if (flying) {
      if (mine && sp.stage === 'clash') { r.clashN += 1; if (eye.goal(sgn)) r.clashGoal += 1; }
      const P = f.info.find((o) => o.key === 'special' && o.end >= 0);
      if (done < 0 && !mine) { done = i; r.result = m.phase === 'goal' ? 'goal' : b.mode; }
      if (P && P.line >= LINE_SEEN) r.after = m.tick - P.end;
      if (done >= 0 && i - done > AFTER) break;
    }
  }
  if (!flying) r.fail = 'no flight';
  return r;
}

// ── 보통 슛 ─────────────────────────────────────────────────────────────────

const clearOpp = (GL) => ({ 5: [GL - 1, 0, -R90], 6: [-18, -12, -R90], 7: [-18, 12, -R90], 8: [-20, -8, -R90], 9: [-20, 8, -R90] });
const SHOTS = [
  { name: 'half', dist: [16, 22], hold: (S) => Math.round((S.bands.tapTo + S.bands.halfTo) / 2) },
  { name: 'full', dist: [16, 22], hold: (S) => S.overchargeTicks - 1, want: 'full' },
  { name: 'perfect', dist: [16, 22], hold: null, want: 'perfect' },
  { name: 'header', dist: [8, 12], ball: [-6, 2.0, 12, 4.2], want: 'air' },
  { name: 'volley', dist: [8, 12], ball: [-6, 1.4, 12, 3.4], want: 'air' },
];

function runShot(L, def, dist, seed) {
  const { sim, B } = L, GL = B.field.halfLength;
  const N = sim.neutralInput();
  const m = sim.createMatch({ home: 'kor', away: 'fra', pitch: 'grass', seed, headless: false, debug: true, humans: [{ team: 0, device: 'script' }], options: { hazards: false, autoSwitch: 'off', replay: 'off' } });
  for (let i = 0; i < 900 && m.phase !== 'play'; i++) sim.step(m, [N]);
  const ME = m.teams[0].ctrl;
  const z = [0, 3, -3, 5, -5][(seed - 1) % 5] * (def.ball ? 0.4 : 1);
  const spots = { ...clearOpp(GL), 1: [-14, -6, R90], 2: [-14, 2, R90], 3: [-14, -10, R90], 4: [-14, 8, R90], [ME]: [GL - dist, z, Math.atan2(dist, -z)] };
  for (const [pid, s] of Object.entries(spots)) sim.debugScenario(m, { type: 'place', player: Number(pid), x: s[0], z: s[1], yaw: s[2] });
  if (def.ball) sim.debugScenario(m, { type: 'ball', x: GL - dist + def.ball[0], y: def.ball[1], z, vx: def.ball[2], vy: def.ball[3], vz: 0 });
  else sim.debugScenario(m, { type: 'give', player: ME });
  const eye = new Eye(L, m);
  const r = { name: def.name, dist, seed, move: [], fast: [], rows: [], key: null, kind: null, result: null, after: 0, end: -1, then: [] };
  const p = m.players[ME], log = [];
  let hold = 0, kick = -1;
  const S = B.shot;
  for (let i = 0; i < 420; i++) {
    const cmd = sim.neutralInput();
    if (def.ball) cmd.b = i >= 8 && i < 12;
    else if (kick < 0) {
      if (i >= 4) {
        const need = def.hold ? def.hold(S) : p.state === 'charge' && p.pt > 0 ? Math.round((p.pf + p.pt) / 2) : 999;
        if (hold < need) { cmd.b = true; hold += 1; }
      }
    }
    log.length = 0;
    const f = stepOnce(L, m, eye, [cmd], null, log);
    const K = log.find((e) => e.type === 'kick' && e.by === ME);
    if (K && kick < 0) { kick = i; r.kind = K.kind; r.key = L.look.lookKey ? L.look.lookKey(K) : K.band || K.kind; }
    if (kick >= 0) {
      const P = f.info.find((o) => o.key === r.key && o.t0 >= 0 && o.key !== 'bounce');
      const b = m.ball, v = Math.hypot(b.vx || 0, b.vy || 0, b.vz || 0);
      const ended = r.end >= 0 || (P ? P.end >= 0 : false) || log.some((e) => e.type === 'goal' || e.type === 'catch' || e.type === 'parry' || e.type === 'ballWall' || e.type === 'ballPost' || e.type === 'ballBody');
      if (!ended) {
        if (!frozen(m) && i > kick) { if (Number.isFinite(f.move)) r.move.push(f.move); if (v >= 20) r.fast.push(f.px); }
        r.rows.push({ px: f.px, trail: P ? P.trailPx : 0, line: P ? P.line : 0, in: f.in });
      } else if (r.end < 0) { r.end = m.tick; r.result = (log.find((e) => ['goal', 'catch', 'parry', 'ballWall', 'ballPost', 'ballBody'].includes(e.type)) || {}).type || 'stop'; }
      if (r.end >= 0 && P && P.line >= LINE_SEEN) r.after = m.tick - r.end;
      if (r.end >= 0) for (const e of log) if (['kick', 'ballPost', 'ballBody', 'parry', 'goal', 'phase', 'catch', 'ballWall'].includes(e.type)) r.then.push(`${m.tick - r.end}:${e.type}${e.kind ? '/' + e.kind : ''}${e.phase ? '/' + e.phase : ''}`);
      if (r.end >= 0 && m.tick - r.end > AFTER) break;
    }
  }
  if (kick < 0) r.fail = 'no kick';
  else if (def.want && L.look.lookKey && r.key !== def.want) r.fail = 'kick was ' + r.key;
  return r;
}

const at = (rows, u) => rows[Math.min(rows.length - 1, Math.max(0, Math.round(rows.length * u)))];

// ── 평소의 공 (AI 경기) ──────────────────────────────────────────────────────

function runPlay(L, seed, sec) {
  const m = L.sim.createMatch({ home: 'kor', away: 'fra', pitch: 'grass', seed, headless: true, halfSeconds: 90, humans: [{ team: 0, device: 'script' }], options: { replay: 'off' } });
  const eye = new Eye(L, m), N = L.sim.neutralInput(), px = [], fast = [];
  for (let i = 0, n = 0; i < 20000 && n < sec * 60; i++) {
    const f = stepOnce(L, m, eye, [N], null, null);
    if (m.phase !== 'play' || m.ball.mode === 'special' || (m.cine && m.cine.kind)) continue;
    n += 1;
    const b = m.ball, v = b.mode === 'free' ? Math.hypot(b.vx || 0, b.vy || 0, b.vz || 0) : 0;
    if (v >= 20) fast.push(f.px); else px.push(f.px);
  }
  return { px, fast };
}

/** 필살 슛 32종 + 궁극기 8종의 id */
function specialIds(data) {
  const out = new Set();
  for (const h of data.listHeroes()) for (const id of Object.values(h.specials || {})) {
    if (typeof id !== 'string') continue;
    const s = data.getSpecial(id);
    if (s && (s.kind === 'shot' || s.kind === 'ultimate')) out.add(id);
  }
  return [...out];
}

// ── F9: 그림에서 — 공이 이펙트에 가렸는가 ──────────────────────────────────────

const F9_IDS = ['iceni_wildfire', 'great_wave', 'issus_lightning', 'excalibur_flash'];
const F9 = { ticks: 40, patch: 9, diff: 60, flash: 0.45, ball: 12, seen: 0.3, word: 0.5 };

/**
 * 실험실(fxlab)에서 필살 슛을 쏘고, 발사 뒤 ticks 틱마다 같은 틱을 두 번 그린다: 있는 그대로(A)와 이펙트 · 길을 끈 것(B).
 * 공 자리 9 × 9 px 의 색이 채널마다 평균 diff 넘게 다르거나, 화면 번쩍임(DOM)의 진하기가 flash 를 넘으면 '가려진 틱'.
 * 어느 점이 정말 공인지는 공을 끈 그림(C)과 B 를 견줘 찾는다: 그런 점이 seen 보다 적으면 선수의 몸이 공을 가린 틱이라 이펙트 탓으로 세지 않고
 * 따로 센다(body). 견주는 색은 공의 점에서만 잰다. 이 구분을 하지 않은 옛 셈(9 × 9 px 전부)도 raw 로 함께 낸다.
 * 의성어 · 문구(DOM)가 공 자리를 덮은 틱도 가려진 틱이다. 공이 화면 밖이거나 숨은(사라짐) 틱은 세지 않는다.
 */
async function runF9(o, notes) {
  const { createRequire } = await import('node:module');
  const { startServer } = await import('../serve.mjs');
  let pw; try { pw = createRequire(import.meta.url)('playwright'); } catch { pw = createRequire('/opt/node22/lib/node_modules/')('playwright'); }
  const srv = await startServer({ port: o.port || 0, quiet: true });
  const browser = await pw.chromium.launch();
  const out = [], ids = o.f9Ids || F9_IDS;
  try {
    for (const id of ids) {
      const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1 }), page = await ctx.newPage();
      await page.goto(srv.url + `?scene=fxlab&special=${id}&seed=1&quality=${o.f9Quality || 'high'}`);
      await page.evaluate(() => window.__hk.ready);
      const r = await page.evaluate(async ({ id, F }) => {
        const hk = window.__hk, used = await hk.stepUntil((m, evs) => evs.some((e) => e.type === 'special' && e.phase === 'release' && e.id === id), 1500);
        if (used < 0) return { fail: 'no release' };
        const st = hk.stage, cam = st.camera, gl = st.renderer.domElement, k = st.size.pr, cv = document.createElement('canvas');
        cv.width = cv.height = F.patch;
        const g = cv.getContext('2d', { willReadFrequently: true }), v = cam.position.clone(), rows = [];
        const grab = (sx, sy) => { g.clearRect(0, 0, F.patch, F.patch); g.drawImage(gl, sx * k - F.patch / 2, sy * k - F.patch / 2, F.patch, F.patch, 0, 0, F.patch, F.patch); return g.getImageData(0, 0, F.patch, F.patch).data; };
        const hide = (on) => { st.groups.fx.visible = !on; };
        for (let i = 1; i <= F.ticks; i++) {
          hk.loop.stepOnce(1);
          const m = hk.match, b = m.ball;
          if (!b.sp || b.sp.stage === 'clash') break;
          v.copy(hk.chars.ball.position).project(cam);
          const sx = (v.x * 0.5 + 0.5) * st.size.w, sy = (0.5 - v.y * 0.5) * st.size.h;
          if (b.hidden || Math.abs(v.x) > 1 || Math.abs(v.y) > 1) { rows.push({ i, skip: true }); continue; }
          const A = grab(sx, sy);
          hide(true); hk.loop.stepOnce(0);
          const B = grab(sx, sy);
          hk.chars.ball.visible = false; hk.loop.stepOnce(0);
          const C = grab(sx, sy);
          hk.chars.ball.visible = true; hide(false);
          let on = 0, dm = 0;
          for (let j = 0; j < A.length; j += 4) {
            if (Math.abs(B[j] - C[j]) + Math.abs(B[j + 1] - C[j + 1]) + Math.abs(B[j + 2] - C[j + 2]) < F.ball * 3) continue;
            on += 1; dm += (Math.abs(A[j] - B[j]) + Math.abs(A[j + 1] - B[j + 1]) + Math.abs(A[j + 2] - B[j + 2])) / 3;
          }
          const word = [...document.querySelectorAll('.fx2d-ono')].some((e) => {
            const c = getComputedStyle(e); if (c.display === 'none' || Number(c.opacity) < F.word || !e.textContent) return false;
            const q = e.getBoundingClientRect(); return sx > q.left && sx < q.right && sy > q.top && sy < q.bottom;
          });
          let d = 0; for (let j = 0; j < A.length; j += 4) d += Math.abs(A[j] - B[j]) + Math.abs(A[j + 1] - B[j + 1]) + Math.abs(A[j + 2] - B[j + 2]);
          d /= (A.length / 4) * 3;
          const f = hk.fx.screen && hk.fx.screen.flashEl, vis = f && getComputedStyle(f).display !== 'none', fl = vis && !/edge/.test(f.className) ? Number(getComputedStyle(f).opacity) : 0;
          rows.push({ i, d: Math.round(d), ball: +(on / (A.length / 4)).toFixed(2), db: on ? Math.round(dm / on) : 0, word, fl: +fl.toFixed(2), hs: m.time.hitStop });
        }
        return { rows };
      }, { id, F: F9 });
      if (r.fail) notes.push('F9 ' + id + ': ' + r.fail);
      else {
        const seen = r.rows.filter((x) => !x.skip), body = seen.filter((x) => x.ball < F9.seen && x.fl <= F9.flash && !x.word);
        const hid = seen.filter((x) => x.fl > F9.flash || x.word || (x.ball >= F9.seen && x.db > F9.diff)), raw = seen.filter((x) => x.d > F9.diff || x.fl > F9.flash);
        out.push({ id, hidden: hid.length, n: seen.length, at: hid.map((x) => x.i), word: hid.filter((x) => x.word).length, body: body.length, raw: raw.length, rows: r.rows });
      }
      await ctx.close();
    }
  } finally { await browser.close(); if (srv.close) await srv.close(); }
  return out;
}

// ── F14 (브라우저): 수비 필살기 · 특수 세이브의 충격이 목표에 그려지는가 ─────────────────

async function runF14(o, L, notes) {
  const { createRequire } = await import('node:module');
  const { startServer } = await import('../serve.mjs');
  let pw; try { pw = createRequire(import.meta.url)('playwright'); } catch { pw = createRequire('/opt/node22/lib/node_modules/')('playwright'); }
  const teams = L.data.listTeams().map((t) => t.id), srv = await startServer({ port: o.port || 0, quiet: true }), browser = await pw.chromium.launch(), out = [];
  try {
    for (let seed = 1; seed <= (o.f14Seeds || 1); seed++) for (let i = 0; i < teams.length; i += 2) {
      const ctx = await browser.newContext({ viewport: { width: 640, height: 360 }, deviceScaleFactor: 1 }), page = await ctx.newPage();
      page.on('pageerror', (e) => notes.push('F14 화면 오류: ' + e.message.slice(0, 160)));
      await page.goto(srv.url + `?auto=match&human=none&home=${teams[i]}&away=${teams[i + 1]}&seed=${seed}&quality=${o.f14Quality || 'mid'}`);
      await page.evaluate(() => window.__hk.ready);
      const rows = await page.evaluate(async ({ want, seed }) => {
        const hk = window.__hk, fx = hk.fx, buf = [], out = [];
        hk.loop.stop();
        for (const k of ['rings', 'streak']) { const p = fx[k], e0 = p.emit; p.emit = function (x, y, z, ...a) { buf.push([x, z]); return e0.call(this, x, y, z, ...a); }; }
        const mid = (v) => { const s = v.slice().sort((a, b) => a - b), h = s.length >> 1; return s.length % 2 ? s[h] : (s[h - 1] + s[h]) / 2; };
        const ids = hk.match.players.flatMap((p) => ['defense', 'save'].map((k) => p.d.sp[k]).filter(Boolean)).filter((id) => !want || want.includes(id));
        for (const id of ids) {
          let row = null;
          for (let go = 1; go <= 5 && (!row || row.fail); go++) {                 // 빗나간 판에는 충격이 없다 — 닿을 때까지 다시 건다 (몇 번째인지 적는다)
            await hk.stepUntil((m) => m.phase === 'play' && !m.cine && !m.clash && !m.spx.live.length, 1500);
            if (go > 1) await hk.stepUntil(() => false, 40 * go);
            hk.scenario({ type: 'ki', value: 0 }); hk.scenario({ type: 'special', id });
            let r = null, res = null; buf.length = 0;
            await hk.stepUntil((m, evs) => {
              const re = evs.find((e) => e.type === 'specialResult' && e.id === id);
              const im = evs.find((e) => (e.type === 'special' && e.id === id && e.kind !== 'save' && e.phase === 'impact' && ((e.what === 'player' && e.victims && e.victims.length) || e.what === 'ball')) || (e.type === 'clash' && e.stage === 'result' && e.saveId === id)) || (re && re.ok ? re : null);
              // 벽이 패스를 되받아친 결과(block, y = 1)는 튄 지 72틱 뒤에 와서 닿은 틱이 아니다 — 재지 않고 다시 건다
              if (im && !r && !(im.type === 'specialResult' && im.result === 'block' && im.y === 1)) {
                const save = im.type === 'clash' || im.kind === 'save', vic = im.type === 'specialResult' ? im.victim : im.victims && im.victims[0];
                const onBall = save || im.what === 'ball' || im.result === 'block' || im.result === 'weaken' || !(vic >= 0), t = onBall ? m.ball : m.players[vic], c = m.players[im.type === 'clash' ? im.gk : im.by];
                const near = (p, q) => Math.hypot(p[0] - q.x, p[1] - q.z);
                // 한 틱에 여럿이 맞으면 그린 것을 가장 가까운 상대의 몫으로 나누고, 상대마다 재어 가장 나쁜 값을 쓴다 (하나라도 제 몫이 없으면 null).
                // 섞어서 첫 상대와 견주면 두 사람 사이의 거리가 나온다. 상대가 하나면 전과 같은 값이다
                const off = (list, q) => (list.length ? Math.hypot(mid(list.map((p) => p[0])) - q.x, mid(list.map((p) => p[1])) - q.z) : null);
                const hitIds = onBall ? [] : [...new Set(evs.filter((e) => e.type === 'special' && e.id === id && e.phase === 'impact' && e.what === 'player').flatMap((e) => e.victims || []).concat(vic))];
                const T = onBall ? [m.ball] : hitIds.map((i) => m.players[i]), share = T.map(() => []);
                for (const p of buf) { let k = 0; T.forEach((q, i) => { if (near(p, q) < near(p, T[k])) k = i; }); share[k].push(p); }
                const each = T.map((q, i) => off(share[i], q)), d = each.some((v) => v === null) ? null : +Math.max(...each).toFixed(2), mixed = T.length > 1 && buf.length ? +off(buf, t).toFixed(2) : undefined;
                r = { id, seed, go, kind: save ? 'save' : im.archetype || '', on: onBall ? 'ball' : 'player', n: buf.length, d, hits: T.length, mixed,
                  atCaster: buf.length ? +(buf.filter((p) => near(p, t) > 1 && near(p, c) < 1).length / buf.length).toFixed(2) : 0, gap: +Math.hypot(t.x - c.x, t.z - c.z).toFixed(1) };
              }
              if (re && !res) res = re.result;
              buf.length = 0;
              return !!res;
            }, 900);
            row = { ...(r || { id, seed, go, fail: '닿은 틱이 없음' }), result: res };
          }
          out.push(row);
        }
        return out;
      }, { want: o.f14Ids || null, seed });
      for (const r of rows) out.push(r);
      await ctx.close();
    }
  } finally { await browser.close(); if (srv.close) await srv.close(); }
  return out;
}

// ── 모으기 ───────────────────────────────────────────────────────────────────

export async function runFlight(o = {}) {
  const t0 = Date.now(), root = path.resolve(o.root || ROOT), say = o.quiet ? () => {} : (s) => console.log('  ' + s);
  const L = await setup(root);
  if (o.size) { [W, H] = String(o.size).split('x').map(Number); }
  const parts = o.part || ['special', 'shot', 'play'];
  const notes = [], detail = {}, metrics = [], own = (THRESHOLDS.flight.screens || {})[`${W}x${H}`] || {}, TH = { ...THRESHOLDS.flight };
  // 화면의 모양마다 한도가 따로다 (O-20): 카메라의 세로 화각이 같아 공의 px 는 화면의 높이를, 골문이 화면 안인 몫은 너비를 따라간다
  for (const id of Object.keys(own)) if (Array.isArray(own[id])) TH[id] = { ...TH[id], pass: own[id] };
  if (!L.look.FLIGHT_CAM) notes.push('이 트리에는 flightlook.js 가 없다 — 공은 진짜 크기, 길 · 꼬리 폭은 재지 않았다');
  const ids = o.ids || specialIds(L.data);

  if (parts.includes('special')) {
    // sim 이 느린 비행을 스스로 거는가
    const probe = L.sim.createMatch(L.params.matchIntentFromParams({ ...L.params.parseParams('scene=fxlab&special=' + ids[0] + '&seed=1'), human: 'none' }, {}, null).config);
    L.sim.debugScenario(probe, { type: 'special', id: ids[0] });
    let simSlow = false;
    for (let i = 0; i < 700 && !simSlow; i++) { L.sim.step(probe, []); simSlow = probe.time.slows.some((s) => s.tag === 'flight'); }
    notes.push('느린 비행: ' + (simSlow ? 'sim 의 규칙' : '없음'));
    const list = [];
    for (const id of ids) {
      const line = [];
      for (let s = 1; s <= (o.seeds || 3); s++) {
        const r = runSpecial(L, id, s);
        list.push(r); line.push(r.fail || `${r.n}틱 ${q(r.move, 0.5).toFixed(1)}px 공${q(r.px, 0.5)?.toFixed(0)}/${Math.min(...r.px).toFixed(0)} 골문${Math.round((100 * r.goal) / r.n)}% 길${r.after ?? 0} ${r.cut.join(' ')}`);
      }
      say(id.padEnd(26) + line.join(' | '));
    }
    const ok = list.filter((r) => !r.fail), bad = list.filter((r) => r.fail);
    if (bad.length) notes.push('비행이 없던 필살기: ' + bad.map((r) => `${r.id}#${r.seed}(${r.fail})`).join(', '));
    const move = ok.flatMap((r) => r.move), px = ok.flatMap((r) => r.px), n = ok.reduce((a, r) => a + r.n, 0), sum = (k) => ok.reduce((a, r) => a + r[k], 0);
    const S = { sample: `${ok.length}번 · 비행 ${n}틱` };
    metrics.push(judge('F5', TH.F5, q(move, 0.5), S));
    metrics.push(judge('F6', TH.F6, sum('goal') / n, S));
    // 2026-12-25: 카메라 하나가 공을 따라간다(gfx/camera/way.js). 서 있는가가 아니라 끊기는가만 센다: 샷이 바뀐 횟수 + 한 틱에 0.6 m 넘게 뛴 횟수
    metrics.push(judge('F7', TH.F7, Math.max(...ok.map((r) => r.cut.length + r.jump)), S));
    metrics.push(judge('F8_sp', TH.F8_sp, q(px, 0.5), S));
    metrics.push(judge('F8_min', TH.F8_min, px.reduce((a, v) => Math.min(a, v), Infinity), S));
    metrics.push(judge('F10', TH.F10, Math.min(...ok.map((r) => r.after ?? 0)), S));
    detail.special = {
      movePerShotMedian: ok.map((r) => ({ id: r.id, seed: r.seed, move: +q(r.move, 0.5).toFixed(1), p90: +q(r.move, 0.9).toFixed(1), n: r.n, real: r.real })),
      realTicks: { p50: q(ok.map((r) => r.real), 0.5), min: Math.min(...ok.map((r) => r.real)), max: Math.max(...ok.map((r) => r.real)) },
      worstGoal: ok.slice().sort((a, b) => a.goal / a.n - b.goal / b.n).slice(0, 6).map((r) => `${r.id}#${r.seed} ${Math.round((100 * r.goal) / r.n)}% ${r.archetype}`),
      camPathM: { p50: q(ok.map((r) => r.camPath), 0.5), max: Math.max(...ok.map((r) => r.camPath)) }, groundPxPerFrame: { p50: q(ok.flatMap((r) => r.ground), 0.5), p90: q(ok.flatMap((r) => r.ground), 0.9) },
      last5m: { ticks: sum('nNear'), goalInView: sum('goalNear') / Math.max(1, sum('nNear')) }, clashGoalInView: sum('clashGoal') / Math.max(1, sum('clashN')),
      offScreenTicks: sum('off'), hiddenTicks: sum('hidden'), cuts: ok.filter((r) => r.cut.length).map((r) => `${r.id}#${r.seed} ${r.cut.join(' ')}`),
    };
  }

  if (parts.includes('shot')) {
    const list = [];
    for (const def of SHOTS) for (const d of def.dist) for (let s = 1; s <= (o.shotSeeds || 5); s++) list.push(runShot(L, def, d, s));
    const ok = list.filter((r) => !r.fail && r.rows.length > 2), bad = list.filter((r) => !ok.includes(r));
    if (bad.length) notes.push('빼놓은 보통 슛: ' + bad.map((r) => `${r.name} ${r.dist}m #${r.seed}(${r.fail || '너무 짧음'})`).join(', '));
    const p16 = ok.filter((r) => r.name === 'perfect' && r.dist === 16), rows = [];
    metrics.push(judge('F11', TH.F11, q(p16.flatMap((r) => r.move), 0.5), { sample: `${p16.length}번 · ${p16.reduce((a, r) => a + r.move.length, 0)}틱` }));
    const fast = ok.flatMap((r) => r.fast);
    detail.shotFast = fast;
    for (const def of SHOTS) for (const d of def.dist) {
      const g = ok.filter((r) => r.name === def.name && r.dist === d);
      if (!g.length) continue;
      const pick = (f) => [0.25, 0.5, 0.75].map((u) => Math.min(...g.map((r) => at(r.rows, u)[f])));
      rows.push({ shot: def.name, dist: d, n: g.length, ballPx: pick('px').map((v) => +v.toFixed(1)), trailPx: pick('trail').map((v) => +v.toFixed(1)), after: Math.min(...g.map((r) => r.after)), move: +q(g.flatMap((r) => r.move), 0.5).toFixed(1), ticks: q(g.map((r) => r.rows.length), 0.5), results: g.map((r) => r.result).join(','), key: g[0].key });
      const R = rows[rows.length - 1];
      say(`${def.name.padEnd(8)} ${d} m  공 ${R.ballPx.join('/')} px  꼬리 ${R.trailPx.join('/')} px  결과 뒤 길 ${R.after}틱  화면 ${R.move} px/f  ${R.ticks}틱  ${R.results}`);
      for (const r of g) if (r.after < 45) say(`   #${r.seed} 길 ${r.after}틱: ${r.then.join(' ')}`);
    }
    detail.shots = rows;
    const S = { sample: `${ok.length}번 (갈래 ${rows.length}개마다의 가장 작은 값)` };
    metrics.push(judge('F15_ball', TH.F15_ball, Math.min(...rows.flatMap((r) => r.ballPx)), S));
    metrics.push(judge('F15_trail', TH.F15_trail, Math.min(...rows.flatMap((r) => r.trailPx)), S));
    metrics.push(judge('F15_path', TH.F15_path, Math.min(...rows.map((r) => r.after)), S));
  }

  if (parts.includes('play')) {
    const g = [1, 2].map((s) => runPlay(L, s, o.playSec || 60)), px = g.flatMap((r) => r.px), fast = g.flatMap((r) => r.fast).concat(detail.shotFast || []);
    metrics.push(judge('F8_fast', TH.F8_fast, q(fast, 0.5), { sample: `${fast.length}틱` }));
    metrics.push(judge('F8_play', TH.F8_play, q(px, 0.5), { sample: `${px.length}틱` }));
  }
  delete detail.shotFast;
  if (o.f9) {
    const f9 = await runF9(o, notes);
    detail.f9 = f9;
    for (const r of f9) say(`F9 ${r.id.padEnd(22)} 가려진 틱 ${r.hidden}/${r.n} (글자 ${r.word})  몸에 가림 ${r.body} · 옛 셈 ${r.raw}  ${r.at.join(',')}`);
    metrics.push(judge('F9', TH.F9, f9.length ? Math.max(...f9.map((r) => r.hidden)) : null, { sample: f9.map((r) => r.id).join(',') }));
  } else if (parts.includes('special')) metrics.push(custom('F9', '발사 뒤 공이 효과에 가려진 틱', null, '≤4', 'n/a — needs --f9 1 (브라우저)'));
  if (o.f14) {
    const f14 = await runF14(o, L, notes), ok = f14.filter((r) => r.d !== undefined && r.d !== null), max = 1.0;
    detail.f14 = f14;
    for (const r of f14) say(`F14 ${r.id.padEnd(24)}#${r.seed} ${r.fail || `${r.kind} → ${r.on === 'ball' ? '공' : '선수'} 거리 ${r.d} m (시전자까지 ${r.gap} m · 시전자 자리에 그린 몫 ${r.atCaster} · emit ${r.n}${r.hits > 1 ? ` · 맞은 상대 ${r.hits}명, 섞어 재면 ${r.mixed}` : ''})`} → ${r.result}${r.go > 1 ? ` (${r.go}번째 판)` : ''}`);
    const worst = ok.length ? Math.max(...ok.map((r) => r.d)) : null, over = ok.filter((r) => r.d > max), kinds = new Set(ok.map((r) => r.id)).size;
    metrics.push(custom('F14', '수비 필살기 · 특수 세이브: 충격이 그려진 자리와 목표의 거리 (가장 먼 것)', worst, '≤1.0 m', worst !== null && !over.length && ok.length === f14.length ? 'PASS' : 'FAIL', { sample: `${kinds}종 ${ok.length}/${f14.length}번` + (over.length ? ' · 넘음 ' + over.map((r) => r.id).join(',') : '') }));
  }
  return { metrics, detail, notes, seconds: (Date.now() - t0) / 1000 };
}
