// tools/simtest/humanplay.mjs — 키보드를 쥔 "사람 대신" 검사 (PLAY3 진단). 사람이 방향키 · S · A · W · D 로 할 때 패스 · 슛 · 크로스 · 태클 · 수비 필살기가 되는가.
//
//   node tools/simtest/humanplay.mjs [--only PASS,RECV,SUPPORT,SHOT,TACKLE,LOCK,CROSS,DEF,IDLE,MATCH,ABIL] [--n N] [--seed S] [--json out.json]
//                                    [--root 다른 빌드 폴더] [--frame camera|world] [--view diagonal|broadcast|close]
//                                    [--diff easy|normal|hard|legend] [--half 60] [--cine] [--botw] [--fork] [--cross far]
//   node tools/simtest/humanplay.mjs --ladder easy.json,normal.json,hard.json,legend.json      (G-M11: 난이도마다 따로 돌린 MATCH 의 --json 을 모아 판정)
//
//   node tools/simtest/humanplay.mjs --pool a.json,b.json,c.json [--diff normal]      (씨앗을 달리해 돌린 MATCH 의 --json 을 모아 온 경기의 관문을 판정 — G-M6 은 200판 넘게 모은다)
//
//   --n 은 표본 배율 (1 = 기본, 0.2 = 빠르게 훑기). --root 는 다른 빌드(예: 시험판)의 src 를 읽는다. 관문이 하나라도 실패하면 종료 코드 1.
//   --diff 는 상대 난이도(모든 구역). --half · --cine · --botw 는 온 경기(MATCH · SUPPORT)에만: 전후반 길이(초), 컷인을 켠 채 돌림(처음 소개 · 다시 보기는 끔),
//   앞으로 줄 때 W(스루), 길이 막혔을 때 A(로빙)를 자주 누르는 봇. 넷 가운데 하나라도 바꾸면 MATCH 의 관문(보통 · 60초)은 판정하지 않고 값만 적는다.
//   '--half 120 --cine' 에서는 대신 명세 3.1 의 승점률 · 골 · 뺏긴 횟수 · 소유 수 · 시간 몫(G-M6–M9, F12)을 판정한다. 보통이 아니면 G-M7 만.
//   LOCK 은 TACKLE 의 한 부분(슬라이딩으로 공을 딴 직후 묶인 동안의 패스, G-P6)만 돌린다. '--cross far' 는 CROSS 의 골라인 13 m 줄(G-C6)만.
//   보통 · '--half 120 --cine' 의 MATCH 는 사람이 게이지를 떼는 순간마다 경기를 복사해 반 · 퍼펙트 · 톡으로 바꿔 차 보고 골 비율을 견준다(G-S7). --fork 는 다른 조건에서도 한다.
//   --setup 파일 은 경기 설정 · 사람 모형 · 판마다의 셈을 그 파일에서 받는다(도전 모드: tools/career/human_setup.mjs). 이때도 관문은 판정하지 않는다. 쓰지 않으면 아무것도 달라지지 않는다.
//   --only ABIL [--model plain|weak] : 드리블 기술 넷을 진짜 AI 수비 앞에서 쓴다 (docs/SHOP_SPEC.md 10.2 의 S). 완벽이나 좋음의 몫: 잘하는 사람(plain) 50%, 처음 하는 사람(weak) 25%.
//   그리고 같은 장면을 기술 없이 뛴 것과 견준다: 바뀐 단추를 누른다고 공을 더 잃거나 골이 줄지 않는다 (G-AB5 · G-AB6). 같은 틱의 같은 누름을 기술 ‖ 보통 스핀으로도 견준다 (G-AB7).
//   --try ability [--abil ab_phantom:1,ab_cannon:1,ab_cut:1] [--hand ab_phantom:1,ab_cannon:1] [--foe ab_step:1] : MATCH 를 기술을 고른 선수로 뛰고, 단추에 기술 이름이 떴을 때 상대가 다가오면
//   회피 단추를 누른다 (--setup tools/career/human_setup.mjs 와 함께). 드리블 기술의 성공이 경기마다 1–4번이고 완벽이 그 절반을 넘지 않는지 센다. 마주할 때마다 쓰는 사람은 --eager. --abil none = 기술 없이 같은 사람.
//   --style none|press|counter|short|long|body|trick : MATCH 의 상대에게 색깔을 입히고 판마다 버릇을 센다 (--json 을 clock_proof.mjs --judge 가 읽는다). --drama 0|1 : 골문 앞과 막판의 규칙을 모두 끄거나 켠다.
//   관문의 두 단: 실패(F)와 경고(W, 다음 목표). 경고는 종료 코드를 바꾸지 않는다.
//
// 입력 길: 가짜 keydown / keyup → 진짜 core/input.js(createInput, 배치 'football') → sample('kb') → 카메라 요로 돌림(scenes/match.js 와 같은 식) →
//   sim.step → sim/input.js. 정해진 명령을 sim 에 바로 넣지 않는다. 난수는 씨앗으로만 만든다 (Math.random · Date 없음).
// 사람 모형의 값은 HUMAN 한 곳에 있다. 상대 5명은 진짜 AI('normal'), 우리 팀의 나머지 4명도 진짜 AI. 실험 장면(lab)에서만 일부를 세워 둔다 — 표마다 적는다.
//
// 화면 기준: 기본 시점 '대각'은 카메라가 26° 돌아가 있다. 사람은 화면에서 본 방향에 가장 가까운 8방향을 누른다. rotateStick 이 있는 빌드는 그 방향이
//   그대로 가고(frame camera), 없는 빌드(시험판)는 경기장 좌표로 풀려 26° 어긋난다(frame world). 사람이 어긋남을 배워 고치는 것은 넣지 않았다.

import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { register } from 'node:module';
import { keeperHand } from './gk_hand.mjs';

const argv = process.argv.slice(2);
const argOf = (k, d = null) => { const i = argv.indexOf(`--${k}`); return i >= 0 && i + 1 < argv.length ? argv[i + 1] : d; };
const ROOT = resolve(argOf('root', join(dirname(fileURLToPath(import.meta.url)), '../..')));
const SCALE = Number(argOf('n', 1)) || 1;
const SEED = Number(argOf('seed', 20260)) | 0;
const ONLY = (argOf('only', '') || '').split(',').map((s) => s.trim().toUpperCase()).filter(Boolean);
const VIEW = argOf('view', 'diagonal');
const DIFF = argOf('diff', 'normal'); if (!['easy', 'normal', 'hard', 'legend'].includes(DIFF)) { console.error(`모르는 난이도: ${DIFF}`); process.exit(2); }
const HALF = Number(argOf('half', 60)); if (!(HALF >= 10 && HALF <= 600)) { console.error(`전후반 길이는 10–600초: ${argOf('half')}`); process.exit(2); }
const CROSS_FAR = argOf('cross') === 'far';                                // CROSS 에서 골라인 13 m 줄만 (조정할 때)
const CINE = argv.includes('--cine'); const BOTW = argv.includes('--botw');
const FORK = argv.includes('--fork') || (HALF === 120 && CINE && !BOTW && DIFF === 'normal');      // 슛의 값을 같은 순간에서 갈라 본다 (G-S7)
const LONG_COND = HALF === 120 && CINE && !BOTW;                           // 표 3.1 의 '전후반 120초 · 컷인 켬' 조건 (G-M6–M9 · M11)
const SETUP = argOf('setup') ? await import(pathToFileURL(resolve(argOf('setup'))).href) : null;   // { HUMAN?, config(half, autoSwitch), watch(m, evs), done(m) → 판의 셈, report([셈]) }
const BASE_COND = !SETUP && !argOf('style') && argOf('drama') === null && DIFF === 'normal' && HALF === 60 && !CINE && !BOTW;      // 표 3.1 의 '온 경기' 조건
const STYLE = argOf('style'); const DRAMA = argOf('drama');               // 상대의 색깔(POLISH_SPEC 3.5)과 골문 앞 · 막판의 규칙(2.1). 적지 않으면 게임의 처음 값 그대로다
if (DRAMA !== null && !['0', '1'].includes(DRAMA)) { console.error('--drama 는 0 이나 1 이다'); process.exit(2); }
const { styleWatch, STYLES } = await import('./clock_proof.mjs'); if (STYLE && STYLE !== 'none' && !STYLES.includes(STYLE)) { console.error(`모르는 색깔: ${STYLE}`); process.exit(2); }
const imp = (p) => import(pathToFileURL(join(ROOT, p)).href);

const D = await imp('src/data/index.js');
const { BALANCE } = D;
await D.loadData();
const { makeSim } = await imp('src/sim/core.js');
const realAI = await imp('src/sim/ai/index.js');
const specials = await imp('src/sim/specials/index.js');
const { createInput, rotateStick } = await imp('src/core/input.js');
const { createBus } = await imp('src/core/bus.js');
// 슛 게이지의 틱은 모두 BALANCE 에서 읽는다 (PLAY3 3.1). GC = 스위트 스폿 가운데
const GC = BALANCE.shot.sweet.centre; const { tapTo: TAP_TO, halfTo: HALF_TO } = BALANCE.shot.bands;
const GAUGE_LABEL = () => `게이지 ${GC}±${HUMAN.gaugeSd}`; const HALF_HOLD = [TAP_TO, HALF_TO - 5];
const FRAME = argOf('frame', typeof rotateStick === 'function' ? 'camera' : 'world');

// ── 사람 모형 ────────────────────────────────────────────────────────────────
export const HUMAN = Object.freeze({
  reaction: [12, 18],      // 새 상황을 보고 움직이기까지 (틱)
  tap: [4, 10],            // 톡 누름
  hold: [15, 40],          // 일부러 길게 누름
  through: [10, 40],       // 패스를 누른 뒤에도 같은 방향을 계속 누르는 시간 (조종이 넘어간 뒤부터 센다)
  gaugeSd: 3,              // 게이지를 떼는 때의 표준 편차 (틱)
  steerEvery: [7, 11],     // 방향키를 고쳐 누르는 간격
  headerSd: 6,             // 크로스를 보고 누르는 때의 표준 편차
  promptSd: 5,             // 골키퍼 "막아라" 고리를 맞추는 표준 편차
  try: '',                 // 일부러 자주 하는 동작 (도전 모드의 미션을 노리는 사람): thr 스루 · slide 슬라이딩 · barge 어깨치기 · curl 감아차기 · far 중거리 슛 · one 바로 패스. 비면 모형 그대로
  abilAt: [2.0, 3.4],      // 드리블 기술: 상대가 이만큼 다가와 보이면 누른다 (m, 사람마다 그때그때 다르다)
  go: '',                  // 풀어 가는 길 (문 K7): wide 옆 · mid 가운데 · far 멀리서 · near 가까이까지 · quick 뺏으면 바로 앞 · slow 돌려서 · hug 받는 순간에 붙기 · hang 물러서기. 비면 모형 그대로
  abilUse: 0.4,            // 상대를 마주할 때마다 기술을 쓰기로 마음먹는 몫 (나머지는 늘 하던 대로 패스나 슛). --eager 는 볼 때마다 (1)
  ...(argOf('model') === 'weak' ? { reaction: [20, 32], gaugeSd: 8, steerEvery: [12, 20], abilAt: [1.6, 4.2] } : {}),
  ...(argOf('try') ? { try: argOf('try') } : (argOf('only') || '').split(',').includes('ABIL') ? { try: 'ability' } : {}), ...(process.argv.includes('--eager') ? { abilUse: 1 } : {}),
  ...(SETUP && SETUP.HUMAN),
});
// 기술을 고른 선수 (--try ability): 도전 모드의 설정에 게임과 같은 칸(lineup 의 abil · abilHand)을 넣는다
const abilOf = (s) => (!s || s === 'none' ? null : s.split(',').map((x) => { const [id, lv] = x.split(':'); return [id, Number(lv || 1)]; }));
const { AB_HAND, abilityOf } = await imp('src/data/abilities.js');
const handOf = (list) => { const L = (list || []).filter(([id]) => AB_HAND.cats.includes(abilityOf(id).cat)).map(([id]) => [id, AB_HAND.level]); return L.length ? L : null; };      // 내가 움직이는 동료는 내가 고른 슛 · 드리블을 1단계로 (career/ability.js 의 abilDef 와 같은 규칙)
const MINE = abilOf(argOf('abil', 'ab_phantom:1,ab_cannon:1,ab_cut:1'));
const WEAR = HUMAN.try === 'ability' ? { mine: MINE, hand: argOf('hand') ? abilOf(argOf('hand')) : handOf(MINE), foe: abilOf(argOf('foe', 'none')) } : null;
function wear(cfg) {
  if (!WEAR || HUMAN.kit) return cfg;                              // kit: 설정 파일이 게임의 규칙으로 이미 실었다
  const c = JSON.parse(JSON.stringify(cfg)), my = c.options && Number.isInteger(c.options.mySlot) ? c.options.mySlot : 4;
  c.home.lineup.forEach((d, i) => { delete d.abil; delete d.abilHand; if (i === my && WEAR.mine) d.abil = WEAR.mine; else if (i > 0 && i !== my && WEAR.hand) d.abilHand = WEAR.hand; });
  if (argOf('sp')) { const d = c.home.lineup[my]; d.specials = { ...d.specials, shot: argOf('spid', 'c_shot_blast@fire') }; d.spPow = { shot: Number(argOf('sp')) }; }          // 배운 필살기 (4.10): --sp 62|66|70
  delete c.away.lineup[4].abil; if (WEAR.foe) c.away.lineup[4].abil = WEAR.foe;
  return c;
}

// ── 자질구레한 것 ────────────────────────────────────────────────────────────
const DEG = Math.PI / 180;
const hyp = Math.hypot;
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const FL = BALANCE.field.halfLength; const FW = BALANCE.field.halfWidth;
const GOAL_HALF = BALANCE.field.goal.halfWidth;
const mean = (a) => (a.length ? a.reduce((s, v) => s + v, 0) / a.length : NaN);
const quant = (a, f) => { if (!a.length) return NaN; const b = a.slice().sort((x, y) => x - y); return b[Math.min(b.length - 1, Math.floor(f * b.length))]; };
const pc = (a, b) => (b > 0 ? (100 * a) / b : NaN);
const f1 = (v) => (Number.isFinite(v) ? v.toFixed(1) : '-');
const p1 = (a, b) => (b > 0 ? `${((100 * a) / b).toFixed(0)}%` : '-');
function rngOf(seed) {
  let s = (seed >>> 0) || 1;
  const u = () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  return {
    u, f: (a, b) => a + (b - a) * u(), i: (a, b) => a + Math.floor(u() * (b - a + 1)), pick: (arr) => arr[Math.floor(u() * arr.length)],
    sign: () => (u() < 0.5 ? -1 : 1), g: () => { const a = Math.max(1e-9, u()); return Math.sqrt(-2 * Math.log(a)) * Math.cos(2 * Math.PI * u()); }, chance: (p) => u() < p,
  };
}
let seedSeq = 0;
const nextRng = () => rngOf(SEED * 7919 + (++seedSeq) * 104729);

// ── 진짜 장치 층 (가짜 window 에 붙인 createInput) ──────────────────────────
function deviceRig() {
  const listeners = new Map();
  globalThis.window = { addEventListener(t, fn) { listeners.set(t, fn); }, removeEventListener(t) { listeners.delete(t); } };
  Object.defineProperty(globalThis, 'navigator', { value: { getGamepads: () => [null, null, null, null], maxTouchPoints: 0 }, configurable: true, writable: true });
  globalThis.requestAnimationFrame = () => 1; globalThis.cancelAnimationFrame = () => {};
  const ctx = { bus: createBus(), settings: { haptics: false, controlScheme: 'football' }, params: {}, match: { cfg: { humans: [{ team: 0, device: 'kb' }] } }, loop: { running: true, paused: false }, save: null };
  const input = createInput(ctx);
  input.attach();
  return { input, key(code, down) { const fn = listeners.get(down ? 'keydown' : 'keyup'); if (fn) fn({ code, target: null, repeat: false, preventDefault() {} }); } };
}
const RIG = deviceRig();
const YAW_CAM = (BALANCE.camera.views[VIEW].yawDeg || 0) * DEG;
const camYaw = (m) => m.teams[0].dir * YAW_CAM;                         // 화면이 돌아간 각
const appliedYaw = (m) => (FRAME === 'camera' ? camYaw(m) : 0);          // 게임이 스틱에 넣어 주는 각
/** 세계 방향 psi(atan2(z, x))를 화면에서 보고 누르는 8방향 키 번호 */
const pickK = (m, psi) => ((Math.round((psi - camYaw(m)) / (Math.PI / 4)) % 8) + 8) % 8;
/** 키 번호가 실제로 만드는 세계 방향 */
const worldOf = (m, k) => wrap(k * Math.PI / 4 + appliedYaw(m));
const ARROWS = [['ArrowRight'], ['ArrowRight', 'ArrowDown'], ['ArrowDown'], ['ArrowDown', 'ArrowLeft'], ['ArrowLeft'], ['ArrowLeft', 'ArrowUp'], ['ArrowUp'], ['ArrowUp', 'ArrowRight']];
const ALL_ARROWS = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];

class Hands {
  constructor() { this.timers = new Map(); this.held = new Set(); this.k = -1; this.reset(); }
  reset() {
    for (const c of [...this.held]) this.set(c, false);
    this.timers.clear(); this.stick(-1); RIG.input.sample('kb');
    return this;
  }
  set(code, on) { if (on === this.held.has(code)) return; if (on) this.held.add(code); else this.held.delete(code); RIG.key(code, on); }
  stick(k) { this.k = k; const want = k < 0 ? [] : ARROWS[k]; for (const a of ALL_ARROWS) this.set(a, want.includes(a)); }
  press(code, ticks) { this.set(code, true); this.timers.set(code, ticks); }
  busy(code) { return this.held.has(code); }
  cmd(m) {
    const c = { ...RIG.input.sample('kb') };
    const yaw = appliedYaw(m);
    if (yaw && (c.mx || c.mz)) { const co = Math.cos(yaw), si = Math.sin(yaw); const mx = c.mx, mz = c.mz; c.mx = mx * co - mz * si; c.mz = mx * si + mz * co; }
    for (const [code, n] of [...this.timers]) { if (n <= 1) { this.timers.delete(code); this.set(code, false); } else this.timers.set(code, n - 1); }
    return c;
  }
}
const HANDS = new Hands();

// ── 경기 · 장면 ──────────────────────────────────────────────────────────────
const MODES = new WeakMap();   // 경기 → { idle:Set(서 있는 선수), drive:{id:{mx,mz}} 곧게 모는 선수, noPass:Set(AI 로 움직이되 차지 않는 선수) }
const LabAI = {
  initAI: realAI.initAI,
  thinkAI(m) {
    realAI.thinkAI(m);
    const md = MODES.get(m); if (!md) return;
    for (const p of m.players) {
      if (p.ctrl !== -1) continue;
      if (md.noPass && md.noPass.has(p.id)) { const q = p.cmd; q.a = false; q.b = false; q.s = false; q.ult = false; if (q.lob !== undefined) { q.lob = false; q.through = false; } if (q.passTo !== undefined) q.passTo = -1; }
      const dr = md.drive && md.drive[p.id];
      if (!dr && !(md.idle && md.idle.has(p.id))) continue;
      const c = p.cmd;
      c.mx = dr ? dr.mx : 0; c.mz = dr ? dr.mz : 0; c.a = false; c.b = false; c.c = false; c.s = false; c.ult = false; c.sprint = !!(dr && dr.sprint); c.switch = false; c.gk = null;
      if (c.lob !== undefined) { c.lob = false; c.through = false; c.mod1 = false; c.mod2 = false; c.shotMod = null; }
      if (c.passTo !== undefined) c.passTo = -1;
    }
  },
  aiClashMash: realAI.aiClashMash, aiGkSpecial: realAI.aiGkSpecial,
};
const SIM = makeSim({ ai: LabAI, specials });
const TEAMS = D.listTeams().map((t) => t.id);
const NEUTRAL = { mx: 0, mz: 0, a: false, b: false, c: false, s: false, ult: false, sprint: false, switch: false };

function newMatch(r, { home, away, autoSwitch = 'assist', half = 120, mode = null, cine = false } = {}) {
  const h = home || r.pick(TEAMS); let a = away || r.pick(TEAMS); while (a === h) a = r.pick(TEAMS);
  const cfg = SETUP ? { ...wear(SETUP.config(half, autoSwitch)), headless: !cine, debug: true } : { home: h, away: a, pitch: 'grass', seed: r.i(1, 2 ** 30), headless: !cine, debug: true, difficulty: DIFF, halfSeconds: half, humans: [{ team: 0, device: 'kb' }], options: cine ? { autoSwitch, cutin: 'full', intro: false, replay: 'off' } : { autoSwitch } };
  if (STYLE || DRAMA !== null) { const { foeStyle, ...o } = cfg.options; cfg.options = { ...o, ...(STYLE ? (STYLE === 'none' ? null : { foeStyle: STYLE }) : foeStyle ? { foeStyle } : null), ...(DRAMA !== null ? { drama: DRAMA === '1' } : null) }; }
  const m = SIM.createMatch(cfg);
  m.cfg.controlScheme = 'football';
  if (mode) MODES.set(m, mode);
  for (let i = 0; i < (cine ? 900 : 400) && m.phase !== 'play'; i++) SIM.step(m, [NEUTRAL]);
  return m;
}
/** 실험 장면: 선수 자리 [id, x, z, 세계 방향 psi], 공 주인. 조종 선수를 정한다 */
function stage(m, places, owner, ctrl) {
  HANDS.reset();
  for (const [id, x, z, psi] of places) SIM.debugScenario(m, { type: 'place', player: id, x, z, yaw: Math.PI / 2 - (psi || 0) });
  if (owner >= 0) SIM.debugScenario(m, { type: 'give', player: owner });
  setCtrl(m, ctrl);
  SIM.step(m, [NEUTRAL]);
  setCtrl(m, ctrl);
  m.protect = null;
}
function setCtrl(m, id) {
  const T = m.teams[0];
  if (T.ctrl === id) return;
  for (const p of m.players) if (p.team === 0 && p.ctrl !== -1) p.ctrl = -1;
  m.players[id].ctrl = T.human; T.ctrl = id;
}
function tick(m) { SIM.step(m, [HANDS.cmd(m)]); return m.events; }
const near = (m, id, x, z) => hyp(m.players[id].x - x, m.players[id].z - z);
const angTo = (p, x, z) => Math.atan2(z - p.z, x - p.x);
const facePsi = (p) => Math.PI / 2 - p.yaw;                      // yaw = atan2(x, z) → psi = atan2(z, x)
const nearestOpp = (m, p) => { let d = Infinity; for (const o of m.players) if (o.team !== p.team && o.state !== 'out') d = Math.min(d, hyp(o.x - p.x, o.z - p.z)); return d; };
const FREE = new Set(['idle', 'move']);
const DOWNS = new Set(['down', 'getup', 'launched', 'out']);
const inField = (x, z, mg = 1.2) => Math.abs(x) < FL - mg && Math.abs(z) < FW - mg;

// ── 보고 ─────────────────────────────────────────────────────────────────────
const OUT = { meta: { root: ROOT, frame: FRAME, view: VIEW, yawDeg: YAW_CAM / DEG, seed: SEED, scale: SCALE, diff: DIFF, half: HALF, cine: CINE, botw: BOTW, ...(STYLE ? { style: STYLE } : null), ...(DRAMA !== null ? { drama: Number(DRAMA) } : null), gauge: GC, human: HUMAN }, sections: {}, gates: [] };
const say = (s = '') => console.log(s);
const head = (s) => say(`\n■ ${s}`);
function save() { const f = argOf('json'); if (f) writeFileSync(f, JSON.stringify(OUT, null, 1)); }
/** dir '>=' · '<=' 또는 'in' (need = [아래, 위]). want = 다음 목표(W, 같은 모양) — 못 미치면 경고. need 가 null 이면 경고만 있는 항목 */
function gate(id, what, value, need, dir, n, guess = false, want = null) {
  const meets = (q) => Number.isFinite(value) && (dir === 'in' ? value >= q[0] && value <= q[1] : dir === '>=' ? value >= q : value <= q);
  const ok = need === null ? Number.isFinite(value) : meets(need);
  OUT.gates.push({ id, what, value: Number.isFinite(value) ? +value.toFixed(2) : null, need, dir, ok, n, guess, want, warn: ok && want !== null && !meets(want) });
}
const N = (base) => Math.max(8, Math.round(base * SCALE));

// ═════════════════════════════════════════════════════════════════════════════
// PASS · RECV
// ═════════════════════════════════════════════════════════════════════════════

/**
 * 패스 한 번. 뜻한 동료는 누른 방향에서 err° 벗어난 dist m 에 서 있다(그 45° 안에 다른 동료는 없다). 상대 하나가 opp m 옆 · 뒤에 있다.
 * live=false: 다른 선수는 서 있다. live=true: 뜻한 동료 · 상대 모두 진짜 AI.
 */
function passTrial(r, { key = 'KeyS', press = 6, err = 0, dist = 10, opp = 99, live = false, hold = 20, after = 'release', second = 0, home, away, runUp = 10, natural = false, turn = 0, face = null } = {}) {
  const kicker = r.i(1, 4); let meant = r.i(1, 4); while (meant === kicker) meant = r.i(1, 4);
  const mode = { idle: new Set(live ? [] : [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]) };
  const m = newMatch(r, { mode, home, away });
  let k = 0, psi = 0, x = 0, z = 0, rx = 0, rz = 0, dirW = 0;
  for (let i = 0; i < 400; i++) {
    if (natural) { psi = r.f(-Math.PI, Math.PI); k = pickK(m, psi); dirW = worldOf(m, k); } else { do { k = r.i(0, 7); dirW = worldOf(m, k); } while (face && !face(Math.abs(dirW) / DEG)); psi = dirW + err * DEG * r.sign(); }   // natural: 화면에서 본 방향에 가장 가까운 8방향
    x = r.f(-14, 14); z = r.f(-9, 9);
    const adv = runUp * 0.075;
    rx = x + Math.cos(dirW) * adv + Math.cos(psi) * dist; rz = z + Math.sin(dirW) * adv + Math.sin(psi) * dist;
    if (inField(rx, rz, 2.5)) break;
  }
  const pl = [[kicker, x, z, dirW], [meant, rx, rz, dirW + Math.PI], [0, -FL + 1.2, 0, 0], [5, FL - 1.2, 0, Math.PI]];
  // 남은 동료 둘은 누른 방향의 뒤쪽
  const rest = [1, 2, 3, 4].filter((i) => i !== kicker && i !== meant);
  rest.forEach((id, i) => { const a = dirW + Math.PI + (i ? 0.7 : -0.7); pl.push([id, clamp(x + Math.cos(a) * 9, -FL + 2, FL - 2), clamp(z + Math.sin(a) * 9, -FW + 1, FW - 1), dirW]); });
  // 상대: 하나는 opp m 옆/뒤, 나머지는 길에서 먼 곳
  let first = true;
  for (let id = 6; id <= 9; id++) {
    if (first && opp < 90) { const a = dirW + r.sign() * r.f(75, 160) * DEG; pl.push([id, clamp(x + Math.cos(a) * opp, -FL + 1, FL - 1), clamp(z + Math.sin(a) * opp, -FW + 0.6, FW - 0.6), a + Math.PI]); first = false; continue; }
    const s = Math.sin(dirW) * -1, c = Math.cos(dirW); const off = (id % 2 ? 1 : -1) * r.f(8, 12);
    pl.push([id, clamp(x + s * off + c * 3, -FL + 1, FL - 1), clamp(z + c * off, -FW + 0.6, FW - 0.6), Math.PI]);
  }
  stage(m, pl, kicker, kicker);
  HANDS.stick(k);
  for (let i = 0; i < runUp; i++) { tick(m); if (!m.players[kicker].hasBall) return { out: 'lostBefore' }; }
  const kp = m.players[kicker];
  HANDS.press(key, press);
  const R = { out: null, kind: null, to: -2, minD: Infinity, errDeg: Math.abs(wrap(dirW - psi)) / DEG };
  let tk = -1; let r0 = null;
  for (let t = 1; t <= 330; t++) {
    const ev = tick(m);
    for (const e of ev) {
      if (e.type === 'pass' && tk < 0 && e.by === kicker) { tk = t; R.kind = e.kind; R.to = e.to; R.toIsMeant = e.to === meant; R.speed = e.speed; R.kickAt = t; R.len = hyp(e.tx - e.x, e.tz - e.z); const q = m.players[meant]; r0 = { x: q.x, z: q.z, bx: e.x, bz: e.z }; }
      if (e.type === 'switchPlayer' && tk >= 0 && R.switchAt === undefined && e.to === meant) R.switchAt = t - tk;
      if (e.type === 'possession' && tk >= 0 && t > tk && !R.out) {
        R.recvBy = e.player; R.recvT = t - tk; R.how = e.how;
        R.out = e.player === meant ? 'meant' : e.player === kicker ? 'self' : m.players[e.player].team === 0 ? 'mate' : 'opp';
      }
      if (e.type === 'possession' && tk < 0 && m.players[e.player].team === 1) return { ...R, out: 'stolenBeforeKick' };
      if (e.type === 'loose' && tk < 0) R.looseBefore = true;
    }
    if (tk >= 0) {
      const q = m.players[meant];
      const d = hyp(q.x - m.ball.x, q.z - m.ball.z); if (d < R.minD) R.minD = d;
      if (t - tk === Math.min(30, 330)) { const ux = Math.cos(dirW), uz = Math.sin(dirW); R.away = (q.x - r0.x) * ux + (q.z - r0.z) * uz; }
      const s = t - tk;
      if (R.out) {
        if (R.out === 'meant' && second) return actAfter(m, meant, R, second, r);
        if (R.out === 'meant' && turn) return turnAfter(m, meant, R);
        return finishPass(R);
      }
      if (turn && s === 15) HANDS.stick((HANDS.k + r.sign() * (turn / 45) + 8) % 8);                     // 찬 뒤 15틱에 방향키를 돌려 계속 누름 (G-R3)
      if (s === hold) { if (after === 'release') HANDS.stick(-1); }
      if (s >= hold && after === 'toBall' && (s - hold) % 8 === 0) { const c = m.players[m.teams[0].ctrl]; HANDS.stick(pickK(m, angTo(c, m.ball.x, m.ball.z))); }
      if (s >= hold && after === 'goal' && (s - hold) % 8 === 0) { const c = m.players[m.teams[0].ctrl]; HANDS.stick(pickK(m, angTo(c, FL, 0))); }
      if (s > 240) break;
    } else if (t > 70) return { ...R, out: kp.hasBall ? 'noPass' : 'lostBefore' };
    if (m.phase !== 'play') break;
  }
  return finishPass(R);
}
function finishPass(R) { if (!R.out) R.out = R.minD < 2.5 ? 'past' : 'space'; return R; }
/** 받은 뒤 20틱: 누르고 있는 방향의 30° 안으로 움직이고 있는가 (G-R3) */
function turnAfter(m, id, R) {
  for (let t = 0; t < 20; t++) tick(m);
  const q = m.players[id]; const want = worldOf(m, HANDS.k);
  R.turned = q.speed > 1 && Math.abs(wrap(Math.atan2(q.vz, q.vx) - want)) <= 30 * DEG;
  return R;
}
/**
 * 동료 둘 가운데 스틱에 가까운 쪽을 고르는가 (G-P3). 열린 동료 둘이 차는 선수에게서 sep° 벌어져 8–12 m 에 서 있고, 스틱은 한쪽에서 err° 어긋난다.
 * 뜻한 동료 = 누르는 틱에 스틱과의 각이 작은 쪽. 두 각의 차이가 1° 안이면 버린다(어느 쪽도 답이 아니다).
 */
function twoMatesTrial(r, { sep = 45, err = 0 } = {}) {
  const ids = [1, 2, 3, 4]; const kicker = ids.splice(r.i(0, 3), 1)[0]; const a = ids.splice(r.i(0, 2), 1)[0]; const b = ids.splice(r.i(0, 1), 1)[0]; const last = ids[0];
  const m = newMatch(r, { mode: { idle: new Set([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]) } });
  const da = r.f(8, 12), db = r.f(8, 12), s1 = r.sign(), s2 = r.sign(); let k = 0, dirW = 0, x = 0, z = 0; const P = [];
  for (let i = 0; i < 400; i++) {
    k = r.i(0, 7); dirW = worldOf(m, k); x = r.f(-12, 12); z = r.f(-7, 7); P.length = 0;
    const kx = x + Math.cos(dirW) * 0.75, kz = z + Math.sin(dirW) * 0.75; const pa = dirW + s1 * err * DEG, pb = pa + s2 * sep * DEG;
    P.push([a, kx + Math.cos(pa) * da, kz + Math.sin(pa) * da], [b, kx + Math.cos(pb) * db, kz + Math.sin(pb) * db]);
    if (P.every((q) => inField(q[1], q[2], 1.5))) break;
  }
  const back = dirW + Math.PI;
  const pl = [[kicker, x, z, dirW], ...P.map((q) => [...q, dirW + Math.PI]), [last, clamp(x + Math.cos(back) * 9, -FL + 2, FL - 2), clamp(z + Math.sin(back) * 9, -FW + 1, FW - 1), dirW], [0, -FL + 1.2, 0, 0], [5, FL - 1.2, 0, Math.PI]];
  for (let id = 6; id <= 9; id++) pl.push([id, clamp(x + Math.cos(back + (id - 7.5) * 0.35) * 14, -FL + 1, FL - 1), clamp(z + Math.sin(back + (id - 7.5) * 0.35) * 14, -FW + 0.6, FW - 0.6), dirW]);
  stage(m, pl, kicker, kicker); HANDS.stick(k);
  for (let i = 0; i < 10; i++) tick(m);
  const p = m.players[kicker]; if (!p.hasBall) return null;
  const off = (id) => Math.abs(wrap(angTo(p, m.players[id].x, m.players[id].z) - dirW)) / DEG;
  const oa = off(a), ob = off(b); if (Math.abs(oa - ob) < 1) return null;
  HANDS.press('KeyS', r.i(...HUMAN.tap));
  for (let t = 1; t <= 70; t++) for (const e of tick(m)) if (e.type === 'pass' && e.by === kicker) return { ok: e.to === (oa < ob ? a : b), to: e.to, gap: Math.abs(oa - ob) };
  return null;
}
/** 받은 뒤: 바로 S 를 눌러 다음 패스가 나가기까지 */
function actAfter(m, id, R, how, r) {
  const mates = m.players.filter((q) => q.team === 0 && !q.isGK && q.id !== id);
  const t0 = mates.sort((a, b) => hyp(a.x - m.players[id].x, a.z - m.players[id].z) - hyp(b.x - m.players[id].x, b.z - m.players[id].z))[0];
  HANDS.stick(pickK(m, angTo(m.players[id], t0.x, t0.z)));
  const wait = how === 'react' ? r.i(...HUMAN.reaction) : 0;
  for (let t = 1; t <= 120; t++) {
    if (t === wait + 1) HANDS.press('KeyS', 4);
    for (const e of tick(m)) if (e.type === 'pass' && e.by === id) { R.next = t - wait; return R; }
  }
  return R;
}
function sumPass(rows) {
  const v = rows.filter((x) => x.out !== 'lostBefore' && x.out !== 'noPass' && x.out !== 'stolenBeforeKick');
  const c = (f) => v.filter(f).length;
  return {
    n: rows.length, kicked: v.length, stolenBefore: rows.length - v.length, toMeant: c((x) => x.toIsMeant), done: c((x) => x.out === 'meant'), mate: c((x) => x.out === 'mate' || x.out === 'self'),
    opp: c((x) => x.out === 'opp'), past: c((x) => x.out === 'past'), space: c((x) => x.out === 'space'), firm: c((x) => x.kind === 'firm'), ground: c((x) => x.kind === 'ground'),
    kinds: v.reduce((o, x) => { o[x.kind] = (o[x.kind] || 0) + 1; return o; }, {}), recvT: quant(v.filter((x) => x.out === 'meant').map((x) => x.recvT), 0.5), recvT90: quant(v.filter((x) => x.out === 'meant').map((x) => x.recvT), 0.9),
    speed: mean(v.map((x) => x.speed)), errDeg: mean(v.map((x) => x.errDeg)), away: mean(v.map((x) => x.away).filter(Number.isFinite)), kickAt: quant(v.map((x) => x.kickAt), 0.5), quick: c((x) => x.out === 'meant' && x.recvT <= 90),
  };
}
function runPass(n, o) {
  const rows = [];
  for (let i = 0; i < n; i++) { const r = nextRng(); const oo = {}; for (const k of Object.keys(o)) oo[k] = typeof o[k] === 'function' ? o[k](r) : o[k]; const x = passTrial(r, oo); rows.push(x); }
  return rows;
}

const passRowText = (s) => `어긋남 ${f1(s.errDeg)}° · 뜻한 동료 겨냥 ${p1(s.toMeant, s.kicked).padStart(4)} · 뜻한 동료가 잡음 ${p1(s.done, s.kicked).padStart(4)} · 다른 동료/나 ${p1(s.mate, s.kicked).padStart(4)} · 상대 ${p1(s.opp, s.kicked).padStart(4)} · 지나침 ${p1(s.past, s.kicked).padStart(4)} · 빈 곳 ${p1(s.space, s.kicked).padStart(4)} · 받기까지 p50 ${s.recvT}틱 · 종류 ${Object.entries(s.kinds).map(([k, v]) => `${k} ${v}`).join(' ')} (n ${s.kicked}, 차기 전 뺏김 ${s.stolenBefore})`;

function secPASS() {
  const S = {}; OUT.sections.PASS = S;
  head('PASS — 짧은 땅볼 패스 (S), 사람 대신이 8방향으로');
  const dist = (r) => r.f(6, 18); const hold = (r) => r.i(...HUMAN.through);
  const block = (name, title, list, n, mk) => { S[name] = []; say(`  · ${title}`); for (const v of list) { const s = sumPass(runPass(n, mk(v))); s.key = v; S[name].push(s); say(`    ${String(v).padStart(6)}  ${passRowText(s)}`); } save(); };
  block('press', '누른 길이(틱) — 겨냥 오차 0–22°, 6–18 m, 상대 없음, 받는 쪽 가만히, 뒤로 10–40틱 더 누름', [2, 4, 6, 8, 10, 11, 12, 14, 18, 24], N(150), (v) => ({ press: v, err: (r) => r.f(0, 22), dist, hold }));
  block('err', '누른 방향과 동료 사이 각(°) — 톡 4–10틱', [0, 10, 22, 35, 45], N(300), (v) => ({ press: (r) => r.i(...HUMAN.tap), err: v, dist, hold }));
  block('dist', '거리(m) — 오차 0–22°', [6, 9, 12, 15, 18], N(240), (v) => ({ press: (r) => r.i(...HUMAN.tap), err: (r) => r.f(0, 22), dist: v, hold }));
  block('natural', '화면에서 본 방향에 가장 가까운 8방향을 누름 (동료는 아무 방향) — 상대 없음·손 뗌 / 모두 AI·3 m·공 쪽으로 고침', ['빈곳', 'AI 3m'], N(400), (v) => ({ press: (r) => r.i(...HUMAN.tap), natural: true, dist, hold, ...(v === '빈곳' ? {} : { live: true, opp: 3, after: 'toBall' }) }));
  block('pressureBall', '압박(m) — 모두 AI, 10–40틱 더 누른 뒤 공 쪽으로 방향키를 고침', [1.5, 3, 6], N(300), (v) => ({ press: (r) => r.i(...HUMAN.tap), err: (r) => r.f(0, 22), dist, hold, live: true, opp: v, after: 'toBall' }));
  block('pressure', '압박(m) — 모두 AI, 10–40틱 더 누른 뒤 손을 뗌, 오차 0–22°, 6–18 m', [1.5, 3, 6], N(300), (v) => ({ press: (r) => r.i(...HUMAN.tap), err: (r) => r.f(0, 22), dist, hold, live: true, opp: v }));
  head('PASS — 스루 패스 (W) · 센 패스 (S 길게)');
  block('through', '스루 W 톡: 각(°), 모두 AI', [0, 22, 45], N(200), (v) => ({ key: 'KeyW', press: (r) => r.i(...HUMAN.tap), err: v, dist, hold, live: true, opp: 5 }));
  block('throughStill', '스루 W 톡: 각(°), 받는 쪽 가만히 · 상대 없음', [0, 22], N(200), (v) => ({ key: 'KeyW', press: (r) => r.i(...HUMAN.tap), err: v, dist, hold }));
  block('firm', '센 패스 S 15–40틱: 각(°), 모두 AI', [0, 22, 45], N(200), (v) => ({ press: (r) => r.i(...HUMAN.hold), err: v, dist, hold, live: true, opp: 5 }));
  block('lob', '로빙 A 톡 · 길게(틱), 모두 AI, 10–22 m', [6, 15, 27], N(200), (v) => ({ key: 'KeyA', press: v, err: (r) => r.f(0, 22), dist: (r) => r.f(10, 22), hold, live: true, opp: 4 }));
  const tap = S.err.find((x) => x.key === 22);
  gate('G-P1', '짧은 패스가 뜻한 동료를 겨냥 (22° 오차)', pc(tap.toMeant, tap.kicked), 85, '>=', tap.kicked);
  const pr = S.pressureBall.find((x) => x.key === 3);
  gate('G-P2', '압박 3 m, 10–40틱 더 누른 뒤 공 쪽으로 고친 사람의 짧은 패스를 뜻한 동료가 잡음', pc(pr.done, pr.kicked), 80, '>=', pr.kicked);
  say('  · 열린 동료 둘(8–12 m)이 벌어진 각(°) — 스틱 오차 0–22°, 스틱에 가까운 동료를 고름'); S.two = [];
  for (const sep of [30, 45, 60]) { const v = []; for (let i = 0; i < N(200); i++) { const r = nextRng(); const x = twoMatesTrial(r, { sep, err: r.f(0, 22) }); if (x) v.push(x); } const ok = v.filter((x) => x.ok).length; S.two.push({ key: sep, n: v.length, ok }); say(`    ${String(sep).padStart(6)}  고름 ${f1(pc(ok, v.length))}% (n ${v.length}) · 틀린 것의 두 각 차이 ${v.filter((x) => !x.ok).map((x) => f1(x.gap)).slice(0, 8).join(' ') || '-'}`); }
  const two = S.two.reduce((o, x) => ({ ok: o.ok + x.ok, n: o.n + x.n }), { ok: 0, n: 0 });
  gate('G-P3', '열린 동료 둘 가운데 스틱에 가까운 쪽을 고름 (30 · 45 · 60°, 오차 22° 이하)', pc(two.ok, two.n), 90, '>=', two.n);
  say('  · 스루 W 톡의 종류 — 스틱이 공격 쪽 · 옆 · 뒤, 동료가 스틱에서 0 · 30 · 60°'); S.thruKind = [];
  const FACE = [['공격 쪽', (d) => d <= 60], ['옆', (d) => d > 60 && d < 120], ['뒤', (d) => d >= 120]];
  for (const [nm, face] of FACE) for (const err of [0, 30, 60]) { const s = sumPass(runPass(N(100), { key: 'KeyW', press: (r) => r.i(...HUMAN.tap), err, dist: (r) => r.f(6, 16), hold: 10, face: () => face })); s.key = `${nm} ${err}°`; S.thruKind.push(s); say(`    ${s.key.padEnd(9)} ${Object.entries(s.kinds).map(([k, v]) => `${k} ${v}`).join(' ')} · 뜻한 동료 ${f1(pc(s.toMeant, s.kicked))}% (n ${s.kicked})`); }
  const th = S.thruKind.reduce((o, s) => ({ t: o.t + (s.kinds.through || 0), n: o.n + s.kicked }), { t: 0, n: 0 });
  gate('G-P5', 'W 톡 누름이 스루로 나감 (0 · 30 · 60°, 스틱 세 방향)', pc(th.t, th.n), 90, '>=', th.n);
}

function secRECV() {
  const S = {}; OUT.sections.RECV = S;
  head('RECV — 조종이 받는 선수로 넘어간 뒤에도 같은 방향을 계속 누를 때');
  const run = (name, title, list, n, mk) => {
    S[name] = []; say(`  · ${title}`);
    for (const v of list) { const rows = runPass(n, mk(v)); const s = sumPass(rows); s.key = v; S[name].push(s); say(`    ${String(v).padStart(9)}  90틱 안에 잡음 ${p1(s.quick, s.kicked).padStart(4)} · 끝내 잡음 ${p1(s.done, s.kicked).padStart(4)} · 상대 ${p1(s.opp, s.kicked).padStart(4)} · 지나침 ${p1(s.past, s.kicked).padStart(4)} · 받기까지 p50 ${s.recvT} p90 ${s.recvT90}틱 · 30틱 동안 공에서 달아난 거리 ${f1(s.away)} m (n ${s.kicked})`); }
    save();
  };
  const base = { press: (r) => r.i(...HUMAN.tap), dist: (r) => r.f(6, 18) };
  const holds = [0, 10, 20, 40, 80];
  run('hold0', '상대 없음 · 오차 0–10° · 그 뒤 손 뗌', holds, N(240), (v) => ({ ...base, err: (r) => r.f(0, 10), hold: v }));
  run('hold22', '상대 없음 · 오차 15–22° · 그 뒤 손 뗌', holds, N(240), (v) => ({ ...base, err: (r) => r.f(15, 22), hold: v }));
  run('live', '모두 진짜 AI · 상대 3 m · 오차 0–22° · 그 뒤 손 뗌', holds, N(300), (v) => ({ ...base, err: (r) => r.f(0, 22), hold: v, live: true, opp: 3 }));
  run('after', '모두 진짜 AI · 20틱 더 누른 뒤의 행동', ['release', 'toBall', 'goal', 'keep'], N(300), (v) => ({ ...base, err: (r) => r.f(0, 22), hold: 20, after: v, live: true, opp: 3 }));
  // 받은 뒤 다시 찰 수 있을 때까지
  const next = [];
  for (let i = 0; i < N(240); i++) { const r = nextRng(); const x = passTrial(r, { press: r.i(4, 8), err: r.f(0, 10), dist: r.f(6, 16), hold: 10, second: 'now' }); if (x.next) next.push(x); }
  S.act = { n: next.length, switchAt: quant(next.map((x) => x.switchAt).filter(Number.isFinite), 0.5), recv: quant(next.map((x) => x.recvT), 0.5), next: quant(next.map((x) => x.next), 0.5), next90: quant(next.map((x) => x.next), 0.9) };
  say(`  · 넘어가는 때: 찬 뒤 ${S.act.switchAt}틱 · 공을 잡기까지 p50 ${S.act.recv}틱 · 잡은 틱에 S 를 4틱 눌러 다음 패스가 나가기까지 p50 ${S.act.next} p90 ${S.act.next90}틱 (n ${S.act.n})`);
  const g = S.live.find((x) => x.key === 20);
  gate('G-R1', '20틱 더 눌러도 뜻한 동료가 잡음 (모두 AI, 3 m 압박)', pc(g.done, g.kicked), 85, '>=', g.kicked);
  const g0 = S.hold0.find((x) => x.key === 40);
  gate('G-R2', '40틱 더 눌러도 90틱 안에 잡음 (상대 없음)', pc(g0.quick, g0.kicked), 90, '>=', g0.kicked);
  say('  · 찬 뒤 15틱에 45° 돌려 계속 누름 — 받음 / 잡고 20틱 뒤 그 방향 30° 안으로 움직임'); S.turn = [];
  for (const [nm, o] of [['상대 없음', {}], ['모두 AI · 상대 3 m', { live: true, opp: 3 }]]) { const rows = runPass(N(240), { ...base, err: (r) => r.f(0, 22), hold: 999, after: 'keep', turn: 45, ...o }); const s = sumPass(rows); const got = rows.filter((x) => x.out === 'meant'); s.turned = got.filter((x) => x.turned).length; s.key = nm; S.turn.push(s); say(`    ${nm.padEnd(14)} 받음 ${f1(pc(s.done, s.kicked))}% (n ${s.kicked}) · 그 방향으로 ${f1(pc(s.turned, got.length))}% (n ${got.length})`); }
  const worst = (f) => S.turn.reduce((o, s) => (f(s) < f(o) ? s : o));
  const ta = worst((s) => pc(s.done, s.kicked)), tb = worst((s) => pc(s.turned, s.done));
  gate('G-R3', `찬 뒤 15틱에 45° 돌려 눌러도 받음 (두 장면 가운데 낮은 쪽: ${ta.key})`, pc(ta.done, ta.kicked), 90, '>=', ta.kicked);
  gate('G-R3b', `잡고 20틱 뒤 누르는 방향 30° 안으로 움직임 (낮은 쪽: ${tb.key})`, pc(tb.turned, tb.done), 85, '>=', tb.done);
  save();
}

// ═════════════════════════════════════════════════════════════════════════════
// SHOT
// ═════════════════════════════════════════════════════════════════════════════

/** 슛 한 번. 골까지 dist m, 골 정면에서 ang°. 가까운 상대가 opp m — front 면 골 쪽(±30°)에서 막아서고, 아니면 옆 · 뒤에서 쫓아온다. 모두 진짜 AI */
function shotTrial(r, { dist = 14, ang = 0, hold = GC, opp = 5, front = false, stick = 'goal', runUp = 12, sprint = false } = {}) {
  const m = newMatch(r);
  const sh = r.pick([3, 4]); const side = r.sign();
  const gx = FL - dist * Math.cos(ang * DEG); const gz = side * dist * Math.sin(ang * DEG) + (ang === 0 ? r.f(-1.5, 1.5) : 0);
  const psi = Math.atan2(-gz, FL - gx);
  let k = pickK(m, psi);
  if (stick === 'corner') k = pickK(m, Math.atan2(r.sign() * 2 - gz, FL - gx));
  if (typeof stick === 'number') { k = 0; }
  const w = typeof stick === 'number' ? psi + stick * DEG * r.sign() : worldOf(m, k);
  const back = runUp * 0.075; const sx = clamp(gx - Math.cos(w) * back, -FL, FL - 1); const sz = clamp(gz - Math.sin(w) * back, -FW + 0.6, FW - 0.6);
  const near1 = psi + r.pick([Math.PI * 0.55, -Math.PI * 0.55, Math.PI * 0.9]) + r.f(-0.3, 0.3);
  const a1 = front ? psi + r.f(-0.5, 0.5) : near1;
  const pl = [[sh, sx, sz, w], [0, -FL + 1.2, 0, 0], [5, FL - 1.1, clamp(gz * 0.25, -2, 2), psi + Math.PI],
    [6, clamp(gx + Math.cos(a1) * opp, -FL, FL - 1.5), clamp(gz + Math.sin(a1) * opp, -FW + 0.6, FW - 0.6), a1 + Math.PI],
    [7, FL - 5, clamp(gz * 0.35 + r.f(4, 6.5) * r.sign(), -FW + 1, FW - 1), Math.PI], [8, clamp(gx - 5, -FL, FL), clamp(gz - 5 * side, -FW + 1, FW - 1), Math.PI], [9, 2, -6, Math.PI],
    [sh === 3 ? 4 : 3, clamp(gx - 2, -FL, FL - 3), clamp(-gz - side * 6, -FW + 1, FW - 1), 0], [2, gx - 8, 0, 0], [1, -4, 0, 0]];
  stage(m, pl, sh, sh);
  const rawStick = typeof stick === 'number';
  const st = () => { if (stick === 'none') HANDS.stick(-1); else if (!rawStick) HANDS.stick(k); };
  const step = () => { if (!rawStick) return tick(m); const c = HANDS.cmd(m); c.mx = Math.cos(w); c.mz = Math.sin(w); SIM.step(m, [c]); return m.events; };
  st(); if (stick === 'none') HANDS.stick(k);
  if (sprint) HANDS.set('KeyE', true);
  for (let i = 0; i < runUp; i++) { step(); if (!m.players[sh].hasBall) return { out: 'lostBefore' }; }
  if (stick === 'none') HANDS.stick(-1);
  HANDS.press('KeyD', Math.max(1, Math.round(hold)));
  const R = { out: null, hold };
  let ts = -1; let blocked = false; let gkTouch = false; let stopped = 0;
  for (let t = 1; t <= 300; t++) {
    const ev = step();
    if (m.time && m.time.hitStop > 0) stopped++;
    for (const e of ev) {
      if (e.type === 'shot' && e.by === sh && ts < 0) { ts = t; R.shotAt = t; R.kind = e.kind; R.band = e.band; R.grade = e.grade; R.on = e.onTarget; R.speed = e.power || (m.ball.shot && m.ball.shot.speed); R.tz = e.tz; R.style = e.style; R.fromX = e.x; R.fromZ = e.z; R.rayZ = e.z + Math.tan(w) * (FL - e.x); }
      if (ts < 0 && e.type === 'possession' && m.players[e.player].team === 1) return { ...R, out: 'stolen', at: t };
      if (ts < 0 && e.type === 'loose') { R.looseAt = t; }
      if (ts < 0) continue;
      if (e.type === 'goal') { R.out = e.team === 0 ? (blocked || gkTouch ? 'goal' : 'goal') : 'off'; R.flight = t - ts; return R; }
      if (e.type === 'save' || e.type === 'parry' || e.type === 'catch') { gkTouch = true; if (!R.first) R.first = 'saved'; if (!R.flight) R.flight = t - ts; }
      if (e.type === 'ballBody' && m.players[e.victim].team === 1 && !R.first) { R.first = m.players[e.victim].isGK ? 'saved' : 'blocked'; blocked = true; }
      if (e.type === 'possession' && t > ts) { if (!R.first) R.first = m.players[e.player].isGK && m.players[e.player].team === 1 ? (R.on ? 'saved' : 'off') : m.players[e.player].team === 1 ? 'blocked' : 'off'; R.out = R.first; return R; }
    }
    if (ts < 0 && t > hold + 60) return { ...R, out: m.players[sh].hasBall ? 'noShot' : 'stolen' };
    if (ts >= 0 && t - ts > 150) break;
  }
  R.out = R.first || 'off';
  return R;
}
function sumShot(rows) {
  const v = rows.filter((x) => x.out !== 'lostBefore'); const kicked = v.filter((x) => x.shotAt);
  const c = (f) => kicked.filter(f).length;
  return { n: v.length, kicked: kicked.length, stolen: v.filter((x) => x.out === 'stolen').length, goal: c((x) => x.out === 'goal'), saved: c((x) => x.out === 'saved'), blocked: c((x) => x.out === 'blocked'), off: c((x) => x.out === 'off'),
    onFlag: c((x) => x.on), perfect: c((x) => x.band === 'perfect'), over: c((x) => x.band === 'over'), shotAt: quant(kicked.map((x) => x.shotAt), 0.5), flight: quant(kicked.map((x) => x.flight).filter(Number.isFinite), 0.5), speed: mean(kicked.map((x) => x.speed).filter(Number.isFinite)), bands: kicked.reduce((o, x) => { o[x.band] = (o[x.band] || 0) + 1; return o; }, {}) };
}
const shotText = (s) => `유효 ${p1(s.goal + s.saved, s.kicked).padStart(4)} (찬 순간 예측 ${p1(s.onFlag, s.kicked)}) · 골 ${p1(s.goal, s.kicked).padStart(4)} · 막힘(골키퍼) ${p1(s.saved, s.kicked).padStart(4)} · 몸에 막힘 ${p1(s.blocked, s.kicked).padStart(4)} · 빗나감 ${p1(s.off, s.kicked).padStart(4)} · 차기 전 뺏김 ${p1(s.stolen, s.n).padStart(4)} · 누름→발 ${s.shotAt}틱 · ${Object.entries(s.bands).map(([k, v]) => `${k} ${v}`).join(' ')} (n ${s.n})`;
function runShot(n, o) { const rows = []; for (let i = 0; i < n; i++) { const r = nextRng(); const oo = {}; for (const k of Object.keys(o)) oo[k] = typeof o[k] === 'function' ? o[k](r) : o[k]; rows.push(shotTrial(r, oo)); } return rows; }

function secSHOT() {
  const S = {}; OUT.sections.SHOT = S;
  const relHuman = (r) => GC + r.g() * HUMAN.gaugeSd; const S0 = BALANCE.shot; const GL = GAUGE_LABEL(); const HL = `반 ${HALF_HOLD[0]}–${HALF_HOLD[1]}`; const halfHold = (r) => r.i(...HALF_HOLD);
  const holds = [...new Set([4, 10, TAP_TO, TAP_TO + 5, HALF_TO - 5, HALF_TO + 1, GC - 3, GC, GC + 3, S0.chargeMaxTicks + 2, S0.overchargeTicks, S0.overchargeTicks + 6, S0.autoReleaseTicks + 4])].sort((a, b) => a - b);
  head('SHOT — 게이지 길이(틱)별: 정면 14 m, 앞은 열림, 상대가 5 m 옆 · 뒤에서 쫓아옴, 자연스러운 8방향');
  S.hold = []; for (const h of holds) { const s = sumShot(runShot(N(200), { hold: h })); s.key = h; S.hold.push(s); say(`    ${String(h).padStart(3)}  ${shotText(s)}`); } save();
  head('SHOT — 상대 하나가 골 쪽 5 m 에서 막아설 때 (정면 14 m)');
  S.front = [];
  for (const [nm, h] of [['톡 4–10', (r) => r.i(4, 10)], [HL, halfHold], [GL, relHuman]]) { const s = sumShot(runShot(N(300), { hold: h, front: true })); s.key = nm; S.front.push(s); say(`    ${nm.padEnd(12)} ${shotText(s)}`); } save();
  head(`SHOT — 자리 격자: 사람처럼 뗌(${GC} ± ${HUMAN.gaugeSd}틱) / 급하게 톡(4–10틱), 앞은 열림, 상대 5 m 옆 · 뒤`);
  S.grid = [];      // 관문 G-S2 · G-S6 의 두 줄(정면 8 · 14 m 게이지)은 세 배로 모은다: 300번이면 씨앗에 따라 7%p 까지 벌어진다 (N7)
  for (const [nm, ang] of [['정면', 0], ['반측면 25°', 25], ['측면 45°', 45]]) for (const d of [8, 14, 20]) for (const mode of ['게이지', '톡']) {
    const s = sumShot(runShot(N(ang === 0 && d < 20 && mode === '게이지' ? 600 : 200), { dist: d, ang, hold: mode === '게이지' ? relHuman : (r) => r.i(...HUMAN.tap) })); s.key = `${nm} ${d}m ${mode}`; S.grid.push(s); say(`    ${s.key.padEnd(18)} ${shotText(s)}`);
  } save();
  head('SHOT — 가벼운 압박: 상대 2 m (옆 · 뒤), 정면 14 m');
  S.press = [];
  for (const [nm, h] of [['톡 4–10', (r) => r.i(4, 10)], [HL, halfHold], [GL, relHuman]]) { const s = sumShot(runShot(N(300), { hold: h, opp: 2 })); s.key = nm; S.press.push(s); say(`    ${nm.padEnd(12)} ${shotText(s)}`); } save();
  head(`SHOT — 스틱: 방향 없음 / 골대 구석 쪽 / 골문에서 벗어난 각 (정면 14 m, ${GL})`);
  S.stick = [];
  for (const [nm, v] of [['자연 8방향', 'goal'], ['방향 없음', 'none'], ['구석 쪽', 'corner'], ['0°', 0], ['22°', 22], ['45°', 45], ['67°', 67], ['90°', 90], ['120°', 120]]) {
    const rows = runShot(N(200), { hold: relHuman, stick: v }); const s = sumShot(rows); s.key = nm;
    s.targetInGoal = pc(rows.filter((x) => Number.isFinite(x.tz) && Math.abs(x.tz) <= GOAL_HALF).length, rows.filter((x) => Number.isFinite(x.tz)).length);
    S.stick.push(s); say(`    ${nm.padEnd(10)} 겨냥점이 골문 안 ${f1(s.targetInGoal)}% · ${shotText(s)}`);
  } save();
  // 스위트 스폿 폭: 선수마다 누른 길이를 훑어 band 가 perfect 인 틱을 센다
  head('SHOT — 정확한 구간의 폭(틱)과 사람이 맞히는 비율');
  const widths = [];
  for (let i = 0; i < Math.max(6, Math.round(12 * SCALE)); i++) {
    const seed = SEED * 31 + i * 977; const per = [];
    for (let h = GC - 11; h <= GC + 13; h++) { const x = shotTrial(rngOf(seed), { hold: h, opp: 6 }); if (x.shotAt && x.band === 'perfect') per.push(h); }
    if (per.length) widths.push({ n: per.length, from: Math.min(...per), to: Math.max(...per) });
  }
  const hs = S.grid.filter((s) => s.key.endsWith('게이지'));
  S.sweet = { widths, mean: mean(widths.map((w) => w.n)), from: quant(widths.map((w) => w.from), 0.5), to: quant(widths.map((w) => w.to), 0.5), humanHit: pc(hs.reduce((a, s) => a + s.perfect, 0), hs.reduce((a, s) => a + s.kicked, 0)) };
  say(`    폭 평균 ${f1(S.sweet.mean)}틱 (${S.sweet.from}–${S.sweet.to}틱, 선수 ${widths.length}명) · ${GC} ± ${HUMAN.gaugeSd}틱으로 떼는 사람이 맞히는 비율 ${f1(S.sweet.humanHit)}%`);
  const g = S.grid.find((s) => s.key === '정면 14m 게이지');
  gate('G-S1', '정면 14 m, 사람이 뗀 슛의 유효 비율', pc(g.goal + g.saved, g.kicked), 60, '>=', g.kicked);
  gate('G-S2', '정면 14 m, 사람이 뗀 슛의 골 비율', pc(g.goal, g.kicked), [35, 65], 'in', g.kicked);
  const tp = S.grid.filter((q) => /(정면|반측면).*(8m|14m) 톡/.test(q.key)).reduce((a, q) => ({ g: a.g + q.goal, n: a.n + q.kicked }), { g: 0, n: 0 }); gate('G-S4', '정면 · 반측면 8 · 14 m 에서 톡 찬 슛의 골 비율', pc(tp.g, tp.n), 10, '>=', tp.n);
  const nr = S.grid.find((q) => q.key === '정면 8m 게이지'); gate('G-S5', '정면 8 m 에서 게이지 슛을 차기 전에 뺏김', pc(nr.stolen, nr.n), 20, '<=', nr.n);
  gate('G-S6', '정면 8 m 에서 사람이 뗀 게이지 슛의 골 비율', pc(nr.goal, nr.kicked), [50, 90], 'in', nr.kicked);
  const t = S.press[2]; gate('G-S3', '2 m 압박에서 게이지 슛을 차기 전에 뺏김', pc(t.stolen, t.n), 15, '<=', t.n);
  save();
}

// ═════════════════════════════════════════════════════════════════════════════
// TACKLE
// ═════════════════════════════════════════════════════════════════════════════

/**
 * 태클 한 번. 사람 수비가 8방향으로 공 가진 상대에게 달려가 거리 at m 에서 key 를 누른다. mode 'drive' = 상대가 곧게 몬다(다른 상대는 멀리 서 있음),
 * 'ai' = 진짜 AI 5명. 공이 흐르면 사람은 12–18틱 뒤 공을 쫓고, 뺏긴 상대도 AI 로 되찾으러 온다.
 * 'ai' 의 공격수는 누르기 전까지는 차지 않는다(그냥 두면 거의 늘 닿기 전에 패스한다 — MATCH 에서 따로 센다). side = 상대가 보는 쪽에서 본 접근 방향. kOff = 누르는 순간 방향키를 한 칸 틀리게.
 */
function tackleTrial(r, { key = 'KeyA', at = 1.5, side = 'front', mode = 'drive', kOff = 0, sprintKey = false, protect = 0, still = false } = {}) {
  const me = r.i(1, 4); const c = r.i(6, 9);
  const md = { idle: new Set(mode === 'drive' ? [0, 1, 2, 3, 4, 5, 6, 7, 8, 9] : [0, 1, 2, 3, 4]), drive: {}, noPass: new Set(mode === 'ai' ? [c] : []) };
  const m = newMatch(r, { mode: md, autoSwitch: 'off' });
  let chaseAt = -1;
  const phi = mode === 'drive' ? r.f(-Math.PI, Math.PI) : Math.PI + r.f(-0.5, 0.5);
  if (mode === 'drive' && !still) md.drive[c] = { mx: Math.cos(phi), mz: Math.sin(phi) };
  const cx = r.f(-5, 5); const cz = r.f(-4, 4);
  const rel = side === 'front' ? r.f(-25, 25) : side === 'side' ? r.sign() * r.f(65, 115) : 180 + r.f(-25, 25);
  const a = phi + rel * DEG; const d0 = side === 'behind' ? at + 1.6 : at + 3.2;
  const lead = side === 'front' ? 0 : 0.6;
  const pl = [[c, cx, cz, phi], [me, cx + Math.cos(phi) * lead + Math.cos(a) * d0, cz + Math.sin(phi) * lead + Math.sin(a) * d0, a + Math.PI], [0, -FL + 1.2, 0, 0], [5, FL - 1.2, 0, Math.PI]];
  let i0 = 0;
  for (const id of [1, 2, 3, 4]) if (id !== me) { pl.push([id, -FL + 3 + i0, -FW + 1.5, 0]); i0++; }
  i0 = 0;
  for (const id of [6, 7, 8, 9]) if (id !== c) { if (mode === 'drive') pl.push([id, FL - 3 - i0, FW - 1.5, Math.PI]); else pl.push([id, clamp(cx + [-7, -2, 6][i0], -FL + 2, FL - 2), clamp(cz + [6, -8, 1][i0], -FW + 1, FW - 1), Math.PI]); i0++; }
  stage(m, pl, c, me);
  const run = side === 'behind' || sprintKey;
  let tp = -1; const R = { out: null }; let nextSteer = 0;
  for (let t = 1; t <= 200; t++) {
    const p = m.players[me], q = m.players[c];
    if (tp < 0) {
      if (!q.hasBall) return { out: 'gone' };
      const d = hyp(p.x - q.x, p.z - q.z); const dir = angTo(p, q.x + q.vx * 0.12, q.z + q.vz * 0.12);
      if (t >= nextSteer) { HANDS.stick(pickK(m, dir)); nextSteer = t + r.i(3, 6); }
      HANDS.set('KeyE', run && d > 2.2);
      if (d <= at) {
        if (kOff) HANDS.stick((HANDS.k + (r.sign() * kOff) + 8) % 8);
        HANDS.set('KeyE', sprintKey && key === 'KeyD');
        if (protect) q.protect = protect;                                // 받기 보호를 억지로 넣은 실험
        tp = t; R.d = d; R.err = Math.abs(wrap(worldOf(m, HANDS.k) - angTo(p, q.x, q.z))) / DEG; R.side = Math.abs(wrap(facePsi(q) - angTo(q, p.x, p.z))) / DEG; R.protect = q.protect > 0; R.shield = q.shield ? 1 : 0; R.cspd = q.speed;
        HANDS.press(key, r.i(...HUMAN.tap));
        md.noPass.clear();                                             // 이제부터 공격수는 AI 마음대로 (패스로 피할 수 있다)
      } else if (t > 130) return { out: 'noReach' };
    } else if (chaseAt >= 0 && t >= chaseAt && (t - chaseAt) % 6 === 0) { HANDS.stick(pickK(m, angTo(p, m.ball.x + m.ball.vx * 0.15, m.ball.z + m.ball.vz * 0.15))); HANDS.set('KeyE', true); }   // 흐른 공 쫓기
    const ev = tick(m);
    if (tp < 0) continue;
    const s = t - tp;
    if (R.freeAt === undefined && s > 3 && FREE.has(p.state)) R.freeAt = s;
    if (p.state !== 'idle' && p.state !== 'move' && !R.act) R.act = p.state;
    for (const e of ev) {
      if (e.type === 'hit' && e.attacker === me && e.victim === c) R.hit = true;
      if (e.type === 'tackle' && e.by === me) R.tackle = e.result;
      if (e.type === 'loose' || e.type === 'steal') { if (!R.stripped) { chaseAt = t + r.i(...HUMAN.reaction); if (mode === 'drive') { delete md.drive[c]; md.idle.delete(c); } } R.stripped = true; }   // 흐른 뒤에는 뺏긴 상대도 진짜 AI 로 되찾으러 온다
      if (e.type === 'whiff' && (e.by === me || e.player === me)) R.whiff = true;
      if (e.type === 'pass' && e.by === c && !R.stripped) R.passed = true;
      if (e.type === 'possession' && !R.out) { R.out = m.players[e.player].team === 0 ? 'won' : e.player === c ? 'recovered' : R.passed ? 'passed' : 'lostToMate'; R.wonAt = s; R.how = e.how; }
    }
    if (R.out && (R.freeAt !== undefined || s > 100)) break;
    if (s > 120) break;
  }
  if (!R.out) R.out = m.players[c].hasBall ? 'kept' : R.passed ? 'passed' : R.stripped ? 'loose' : 'kept';
  return R;
}
function sumTackle(rows) {
  const v = rows.filter((x) => Number.isFinite(x.d)); const c = (f) => v.filter(f).length; const miss = v.filter((x) => !x.stripped && Number.isFinite(x.freeAt));
  return { n: v.length, won: c((x) => x.out === 'won'), stripped: c((x) => x.stripped), kept: c((x) => x.out === 'kept' || x.out === 'recovered'), passed: c((x) => x.passed), loose: c((x) => x.out === 'loose'), sideP50: quant(v.map((x) => x.side).filter(Number.isFinite), 0.5), missFree: quant(miss.map((x) => x.freeAt), 0.5), wonAt: quant(v.filter((x) => x.out === 'won').map((x) => x.wonAt), 0.5), gone: rows.filter((x) => x.out === 'gone').length, noReach: rows.filter((x) => x.out === 'noReach').length };
}
const tackleText = (s) => `따냄 ${p1(s.won, s.n).padStart(4)} · 공은 떨어뜨림 ${p1(s.stripped, s.n).padStart(4)} · 그대로 가짐/되찾음 ${p1(s.kept, s.n).padStart(4)} · 흘러서 2초 안에 임자 없음 ${p1(s.loose, s.n).padStart(4)} · 누른 순간 상대 몸 방향에서 ${f1(s.sideP50)}° · 빗나간 뒤 다시 움직이기까지 ${Number.isFinite(s.missFree) ? s.missFree : '-'}틱 · 따낸 경우 ${Number.isFinite(s.wonAt) ? s.wonAt : '-'}틱 뒤 (n ${s.n}${s.noReach ? `, 못 닿음 ${s.noReach}` : ''})`;
function runTackle(n, o) { const rows = []; for (let i = 0; i < n; i++) { const r = nextRng(); const oo = {}; for (const k of Object.keys(o)) oo[k] = typeof o[k] === 'function' ? o[k](r) : o[k]; rows.push(tackleTrial(r, oo)); } return rows; }

/** 누르지 않고 붙어 있기만: 접촉 1초당 자동으로 뺏는 비율 */
function passiveTrial(r, { mode = 'drive', reverse = false } = {}) {
  const me = r.i(1, 4); const c = r.i(6, 9); const md = { idle: new Set([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]), drive: {} };
  const m = newMatch(r, { mode: md, autoSwitch: 'off' });
  const carrier = reverse ? me : c, other = reverse ? c : me; const phi = r.f(-Math.PI, Math.PI); const x = r.f(-6, 6), z = r.f(-4, 4);
  if (!reverse && mode === 'drive') md.drive[c] = { mx: Math.cos(phi) * 0.8, mz: Math.sin(phi) * 0.8 };
  const a = phi + (mode === 'drive' ? r.sign() * r.f(0, 70) : r.f(-180, 180)) * DEG;
  const pl = [[carrier, x, z, phi], [other, x + Math.cos(a) * 1.4, z + Math.sin(a) * 1.4, a + Math.PI]];
  for (const id of [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]) if (id !== me && id !== c) pl.push([id, id < 5 ? -FL + 1.5 + id * 0.8 : FL - 1.5 - (id - 5) * 0.8, id < 5 ? -FW + 1.2 : FW - 1.2, 0]);
  stage(m, pl, carrier, me);
  const phiK = pickK(m, phi);
  let contact = 0;
  for (let t = 1; t <= 240; t++) {
    const p = m.players[me], q = m.players[c];
    if (reverse) { HANDS.stick(mode === 'drive' ? phiK : -1); const b = angTo(q, p.x, p.z); md.drive[c] = { mx: Math.cos(b), mz: Math.sin(b), sprint: mode === 'drive' }; } else if (t % 5 === 1) HANDS.stick(pickK(m, angTo(p, q.x, q.z)));
    if (hyp(p.x - q.x, p.z - q.z) < 1.2) contact++;
    for (const e of tick(m)) { if (e.type === 'steal') return { contact, stolen: true, how: e.how }; if (e.type === 'possession' && m.players[e.player].team !== m.players[carrier].team) return { contact, stolen: true, how: e.how }; if (e.type === 'loose') return { contact, stolen: true, how: 'loose' }; }
    if (!m.players[carrier].hasBall) return { contact, stolen: false };
  }
  return { contact, stolen: false };
}

/**
 * 슬라이딩으로 공을 딴 직후 몸이 묶인 동안의 패스 (G-P6). 곧게 모는 상대를 앞 · 옆에서 슬라이딩으로 따고(다른 선수는 서 있음, 동료 둘은 8–12 m), 딴 뒤 delay 틱에
 * 동료 쪽을 누르며 key 를 톡 누른다. stickOff = 단추를 떼면서 방향키도 놓는다. then = 그 뒤 12틱에 다른 단추(생각이 바뀐 사람).
 * 결과: 'pass' · 'none'(누른 것이 사라짐) · 'robbed' · 'shot' — free = 몸이 풀린 틱, kickAt = 풀린 뒤 몇 틱에 찼나, toward = 누른 방향과 공이 나간 방향의 각.
 */
function lockTrial(r, { key = 'KeyS', delay = 0, stickOff = false, then = null } = {}) {
  const me = r.i(1, 4); const c = r.i(6, 9); const md = { idle: new Set([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]), drive: {} }; const m = newMatch(r, { mode: md, autoSwitch: 'off' });
  const phi = r.f(-Math.PI, Math.PI); md.drive[c] = { mx: Math.cos(phi), mz: Math.sin(phi) }; const cx = r.f(-5, 5), cz = r.f(-3, 3);
  const a = phi + (r.chance(0.5) ? r.f(-25, 25) : r.sign() * r.f(65, 115)) * DEG; const at = r.f(1, 1.9); const d0 = at + 2.6;
  const pl = [[c, cx, cz, phi], [me, cx + Math.cos(a) * d0, cz + Math.sin(a) * d0, a + Math.PI], [0, -FL + 1.2, 0, 0], [5, FL - 1.2, 0, Math.PI]];
  const mates = [1, 2, 3, 4].filter((i) => i !== me); const base = r.f(-Math.PI, Math.PI); mates.forEach((id, i) => { const b = base + (i * 2 * Math.PI) / 3; const d = r.f(8, 11); pl.push([id, clamp(cx + Math.cos(b) * d, -FL + 2, FL - 2), clamp(cz + Math.sin(b) * d, -FW + 1.2, FW - 1.2), b + Math.PI]); });
  [6, 7, 8, 9].filter((i) => i !== c).forEach((id, i) => pl.push([id, FL - 3 - i, FW - 1.5, Math.PI]));
  stage(m, pl, c, me); let won = -1; let tp = -1; const R = { out: null }; let next = 0; const p = m.players[me]; const q = m.players[c];
  for (let t = 1; t <= 260; t++) {
    if (tp < 0) { if (!q.hasBall) return { out: 'gone' }; if (t >= next) { HANDS.stick(pickK(m, angTo(p, q.x + q.vx * 0.12, q.z + q.vz * 0.12))); next = t + r.i(3, 6); } if (hyp(p.x - q.x, p.z - q.z) <= at) { tp = t; HANDS.press('KeyA', r.i(...HUMAN.tap)); } else if (t > 130) return { out: 'gone' }; }
    else if (won < 0 && t - tp > 70) return { out: 'notWon' };
    if (won >= 0) {
      const s = t - won;
      if (s === delay + 1) { const to = mates.map((id) => m.players[id]).sort((x, y) => hyp(x.x - p.x, x.z - p.z) - hyp(y.x - p.x, y.z - p.z))[0]; const k = pickK(m, angTo(p, to.x, to.z)); HANDS.stick(k); R.dir = worldOf(m, k); const n = r.i(...HUMAN.tap); HANDS.press(key, n); R.locked = !FREE.has(p.state); R.up = s + n; }
      if (stickOff && s === R.up) HANDS.stick(-1);
      if (then && s === delay + 13) HANDS.press(then, r.i(...HUMAN.tap));
      if (R.free === undefined && s > 0 && FREE.has(p.state)) R.free = s;
    }
    for (const e of tick(m)) {
      if (won < 0 && e.type === 'steal' && e.by === me && e.how === 'slide') { won = t; HANDS.reset(); delete md.drive[c]; }
      else if (won < 0 && e.type === 'possession' && e.player !== c && e.player !== me) return { out: 'notWon' };
      if (won < 0) continue;
      if (e.type === 'pass' && e.by === me) { R.out = 'pass'; R.kind = e.kind; R.kickAt = t - won - (R.free || t - won); R.toward = Math.abs(wrap(Math.atan2(e.tz - e.z, e.tx - e.x) - R.dir)) / DEG; return R; }
      if (e.type === 'shot' && e.by === me) { R.out = 'shot'; return R; }
      if (e.type === 'kick' && e.by === me && e.kind === 'clear') { R.out = then === 'KeyD' ? 'shot' : 'pass'; return R; }
      if (t > won && ((e.type === 'possession' && m.players[e.player].team === 1) || e.type === 'loose')) { R.out = 'robbed'; return R; }
    }
    if (won >= 0 && t - won > delay + 110) break;
  }
  R.out = R.out || (won < 0 ? 'notWon' : 'none'); return R;
}
/** 슬라이딩으로 딴 직후의 패스 (G-P6): 단추 셋 × 묶인 동안의 이른 · 늦은 누름, 방향키를 놓음, 생각이 바뀜 */
function lockRows(S) {
  head('TACKLE — 슬라이딩으로 공을 딴 직후(몸이 묶인 동안)에 누른 패스');
  S.lock = []; const all = [];
  for (const [nm, key] of [['패스 S', 'KeyS'], ['로빙 A', 'KeyA'], ['스루 W', 'KeyW']]) for (const [dn, a, b] of [['0–12틱', 0, 12], ['13–30틱', 13, 30]]) for (const off of [false, true]) {
    const rows = []; for (let i = 0; i < N(60); i++) { const r = nextRng(); rows.push(lockTrial(r, { key, delay: r.i(a, b), stickOff: off })); }
    const v = rows.filter((x) => x.out !== 'gone' && x.out !== 'notWon' && x.locked); const c = (o) => v.filter((x) => x.out === o).length; const s = { key: `${nm} ${dn}${off ? ' 방향키도 놓음' : ''}`, n: v.length, pass: c('pass'), none: c('none'), robbed: c('robbed'), kickAt: quant(v.filter((x) => x.out === 'pass').map((x) => x.kickAt), 0.5), toward: quant(v.map((x) => x.toward).filter(Number.isFinite), 0.5) };
    S.lock.push(s); all.push(...v); say(`    ${s.key.padEnd(24)} 패스가 됨 ${p1(s.pass, s.n).padStart(4)} · 사라짐 ${p1(s.none, s.n).padStart(4)} · 그 전에 뺏김 ${p1(s.robbed, s.n).padStart(4)} · 풀린 뒤 ${s.kickAt}틱에 참 · 누른 쪽과 ${f1(s.toward)}° (n ${s.n})`);
  }
  const ch = []; for (let i = 0; i < N(120); i++) { const r = nextRng(); ch.push(lockTrial(r, { key: r.pick(['KeyS', 'KeyW']), delay: r.i(0, 12), then: 'KeyD' })); }
  const cv = ch.filter((x) => x.out !== 'gone' && x.out !== 'notWon' && x.locked); S.lockChange = { n: cv.length, pass: cv.filter((x) => x.out === 'pass').length };
  say(`    패스를 누른 뒤 묶인 동안 슛 단추로 바꾼 사람: 원하지 않는 패스 ${p1(S.lockChange.pass, cv.length)} (n ${cv.length})`);
  gate('G-P6', '슬라이딩으로 딴 직후 묶인 동안 누른 패스(셋 모두)가 패스가 됨', pc(all.filter((x) => x.out === 'pass').length, all.length), 80, '>=', all.length);
  gate('G-P6n', '그 뒤 슛 단추로 바꿨는데 패스가 나감', pc(S.lockChange.pass, cv.length), 2, '<=', cv.length); save();
}

function secTACKLE() {
  const S = {}; OUT.sections.TACKLE = S;
  const KEYS = [['슬라이딩 A', 'KeyA', false], ['타격 D', 'KeyD', false], ['어깨(E+D)', 'KeyD', true]];
  head('TACKLE — 누른 거리별 (곧게 모는 상대, 다른 선수는 멀리 서 있음, 앞 · 옆 · 뒤 고르게, 자연스러운 8방향)');
  S.dist = [];
  for (const [nm, key, sp] of KEYS) for (const at of [1.0, 1.5, 2.0, 2.5, 3.0]) { const s = sumTackle(runTackle(N(210), { key, at, sprintKey: sp, side: (r) => r.pick(['front', 'side', 'behind']) })); s.key = `${nm} ${at}m`; S.dist.push(s); say(`    ${s.key.padEnd(15)} ${tackleText(s)}`); } save();
  head('TACKLE — 접근 방향별 (1.0–2.2 m)');
  S.side = [];
  for (const [nm, key, sp] of KEYS) for (const side of ['front', 'side', 'behind']) { const s = sumTackle(runTackle(N(210), { key, sprintKey: sp, side, at: (r) => r.f(1.0, 2.2) })); s.key = `${nm} ${{ front: '앞', side: '옆', behind: '뒤' }[side]}`; S.side.push(s); say(`    ${s.key.padEnd(15)} ${tackleText(s)}`); } save();
  head('TACKLE — 겨냥 오차별 (누른 순간 방향키와 상대 사이의 실제 각, 1.0–2.2 m, 앞 · 옆 · 뒤)');
  S.err = [];
  for (const [nm, key, sp] of KEYS) {
    const all = [...runTackle(N(400), { key, sprintKey: sp, side: (r) => r.pick(['front', 'side', 'behind']), at: (r) => r.f(1.0, 2.2) }), ...runTackle(N(500), { key, sprintKey: sp, side: (r) => r.pick(['front', 'side', 'behind']), at: (r) => r.f(1.0, 2.2), kOff: 1 })];
    for (const [lab, a, b] of [['0–8°', 0, 8], ['8–22°', 8, 22.5], ['22–38°', 22.5, 38], ['38–52°', 38, 52], ['52°+', 52, 999]]) { const s = sumTackle(all.filter((x) => x.err >= a && x.err < b)); s.key = `${nm} ${lab}`; S.err.push(s); say(`    ${s.key.padEnd(17)} ${tackleText(s)}`); }
  } save();
  head('TACKLE — 진짜 AI 공격수에게 (상대 5명 AI, 우리 동료는 멀리 서 있음)');
  S.ai = [];
  for (const [nm, key, sp] of KEYS) { const rows = runTackle(N(400), { key, sprintKey: sp, mode: 'ai', side: (r) => r.pick(['front', 'side', 'behind']), at: (r) => r.f(1.0, 2.2) }); const s = sumTackle(rows); s.key = nm; S.ai.push(s); say(`    ${nm.padEnd(10)} ${tackleText(s)} · 누른 뒤 상대가 패스해 버림 ${p1(s.passed, s.n)} · 닿기 전에 이미 패스 ${s.gone}/${s.gone + s.n + s.noReach}`); }
  save();
  head('TACKLE — 받기 보호 30틱을 넣은 상대 / 서서 등진 상대(방패) 에게 (1.0–2.0 m)');
  S.protect = [];
  for (const [nm, key, sp] of KEYS) for (const [lab, o] of [['보호 없음 · 앞옆', { side: (r) => r.pick(['front', 'side']) }], ['받기 보호 · 앞', { side: 'front', protect: 30 }], ['받기 보호 · 옆', { side: 'side', protect: 30 }], ['서서 등짐', { side: 'behind', still: true }], ['서서 마주봄', { side: 'front', still: true }]]) { const s = sumTackle(runTackle(N(150), { key, sprintKey: sp, at: (r) => r.f(1.0, 2.0), ...o })); s.key = `${nm} ${lab}`; S.protect.push(s); say(`    ${s.key.padEnd(22)} ${tackleText(s)}`); }
  save();
  head('TACKLE — 단추 없이 붙어 있기만');
  S.passive = [];
  for (const [nm, o] of [['상대가 몰고 있음 · 내가 붙음', { mode: 'drive' }], ['상대가 서 있음 · 내가 붙음', { mode: 'still' }], ['내가 몰고 있음 · 상대가 붙음', { mode: 'drive', reverse: true }], ['내가 서 있음 · 상대가 붙음', { mode: 'still', reverse: true }]]) {
    let ct = 0, st = 0; const n = N(240); const how = {};
    for (let i = 0; i < n; i++) { const x = passiveTrial(nextRng(), o); ct += x.contact; if (x.stolen) { st++; how[x.how] = (how[x.how] || 0) + 1; } }
    const s = { key: nm, n, seconds: ct / 60, stolen: st, perSec: (100 * st) / (ct / 60), how }; S.passive.push(s); say(`    ${nm.padEnd(18)} 접촉 ${f1(s.seconds)}초에 ${st}번 → 1초당 ${f1(s.perSec)}% (${Object.entries(how).map(([k, v]) => `${k} ${v}`).join(' ')})`);
  }
  const aimed = [...runTackle(N(300), { key: 'KeyA', side: (r) => r.pick(['front', 'side']), at: (r) => r.f(0.9, 2) }), ...runTackle(N(300), { key: 'KeyD', side: (r) => r.pick(['front', 'side']), at: (r) => r.f(0.9, 2) })].filter((x) => x.err <= 30);
  const g = sumTackle(aimed); S.aimed = g;
  gate('G-T1', '겨냥한 태클(2 m · 30° 안, 앞 · 옆)이 공을 따냄', pc(g.won, g.n), 80, '>=', g.n);
  const ra = S.ai.reduce((a, q) => ({ w: a.w + q.won, n: a.n + q.n }), { w: 0, n: 0 }); gate('G-T3', '진짜 AI 공격수에게 닿는 거리(1.0–2.2 m)에서 누른 태클 셋이 공을 따냄', pc(ra.w, ra.n), 65, '>=', ra.n);
  gate('G-T2', '단추 없이 붙어 있기만 해서 내 공을 뺏기는 비율(접촉 1초당)', S.passive[2].perSec, 3, '<=', S.passive[2].n);
  lockRows(S);
  const bh = sumTackle(runTackle(N(500), { key: 'KeyA', side: 'behind', at: (r) => r.f(1.0, 2.2) })); S.behind = bh; gate('G-T4', '뒤에서 건 슬라이딩이 공을 따냄 (1.0–2.2 m)', pc(bh.won, bh.n), [45, 85], 'in', bh.n);
  save();
}

// ═════════════════════════════════════════════════════════════════════════════
// CROSS
// ═════════════════════════════════════════════════════════════════════════════

const AERIAL = new Set(['header', 'volley', 'overhead', 'diving', 'scissor']);
/**
 * 크로스 한 번. 우리 날개가 옆줄 근처를 몰고 올라가 x 에서 A 를 누른다. 나머지 9명은 모두 진짜 AI (자연스러운 자리에서 시작해 1초쯤 함께 뛴 뒤).
 * 찬 틱의 상태를 저장해 두고 (1) 아무것도 안 누른 경우 → 만나는 때를 찾고 (2) 그때 ±w 틱에 D 를 누른 경우를 따로 돌린다.
 */
function crossTrial(r, { x = 15, side = 1, hold = 6, stick = 'goal', windows = [3, 6, 10], marker = 'front', sweep = null, timed = false } = {}) {
  const m = newMatch(r); const me = side > 0 ? 4 : 3; const mate = side > 0 ? 3 : 4; const z = side * r.f(10.2, 12.2);
  stage(m, [[me, x - 5, z, 0], [mate, x - 4 + r.f(-2, 2), -side * r.f(3, 6), 0], [2, x - 9, r.f(-3, 3), 0], [1, x - 16, 0, 0], [0, -FL + 1.2, 0, 0], [5, FL - 1.2, side * 0.8, Math.PI],
    [6, clamp(x + 1, 0, 19), side * r.f(6, 8), Math.PI], [7, 18, r.f(-1.5, 1.5), Math.PI], [8, 15, -side * r.f(2, 4), Math.PI], [9, 11, r.f(-3, 3), Math.PI]], me, me);
  // 크로스하는 사람 앞의 수비: front = 상자 쪽 앞을 막음 · side = 뒤에서 쫓아옴 · none = 상대가 아무도 없음(골키퍼만)
  if (marker !== 'front') { const q = m.players[6]; q.x = q.px = x - 7; q.z = q.pz = side * r.f(8, 10); }
  if (marker === 'none') { const md = MODES.get(m) || {}; md.idle = new Set([6, 7, 8, 9]); MODES.set(m, md); for (const i of [6, 7, 8, 9]) { const q = m.players[i]; q.x = q.px = -18; q.z = q.pz = (i - 7.5) * 3; } }
  HANDS.stick(pickK(m, 0));
  const p = m.players[me];
  for (let t = 0; t < 110 && p.x < x; t++) { if (t % 9 === 0) { const drift = p.z * side > 12.5 ? -0.5 * side : 0; HANDS.stick(pickK(m, drift)); } tick(m); if (!p.hasBall) return { out: 'lostBefore' }; }
  const tgt = stick === 'goal' ? angTo(p, FL, 0) : stick === 'box' ? angTo(p, 17.5, 0) : 0;
  HANDS.stick(pickK(m, tgt)); HANDS.press('KeyA', hold);
  let ev = null;
  for (let t = 1; t <= 60 && !ev; t++) { for (const e of tick(m)) if (e.type === 'pass' && e.by === me) { ev = e; } if (!ev && !p.hasBall && t > 3 && !m.events.some((e) => e.type === 'kick')) return { out: 'lostBefore' }; }
  if (!ev) return { out: 'noKick' };
  const L = { kind: ev.kind, to: ev.to, tx: ev.tx, tz: ev.tz * side, fx: ev.x, fz: ev.z * side };
  const box = (q) => q.x >= FL - 9 && Math.abs(q.z) <= 7.5;
  L.inBox = m.players.filter((q) => q.team === 0 && !q.isGK && q.id !== me && box(q)).length;
  L.runs = m.players.filter((q) => q.team === 0 && !q.isGK && q.id !== me && box(q) && q.speed > 2.5 && q.vx > 0.5).length;
  L.oppBox = m.players.filter((q) => q.team === 1 && !q.isGK && box(q)).length;
  const keepK = HANDS.k; const through = r.i(8, 20);
  L.switched = m.teams[0].ctrl !== me;                               // 찬 틱에 조종이 받을 선수로 넘어갔나
  const snap = SIM.serialize(m);
  // 사람이 하는 것: 잠깐 더 누르고 손을 뗀다. pressAt = 찬 뒤 몇 틱에 D
  const mode0 = MODES.get(m);
  const play = (pressAt, collect, steer = false) => {
    const w = SIM.deserialize(snap); if (mode0) MODES.set(w, mode0); HANDS.reset(); let nextSteer = through + r.i(...HUMAN.reaction); HANDS.stick(keepK);
    const R = { swing: false, attempt: null }; let ground = -1; let best = null; let touched = false;
    for (let t = 1; t <= 200; t++) {
      if (t === through) HANDS.stick(-1);
      if (steer && t >= nextSteer && !R.attempt && !HANDS.busy()) { nextSteer = t + r.i(...HUMAN.steerEvery); const b = w.ball; const c = w.players[w.teams[0].ctrl]; if (b.mode === 'free' && c.id !== me) { const g = 20; const T = Math.max(0, (b.vy + Math.sqrt(Math.max(0, b.vy * b.vy + 2 * g * Math.max(0, b.y - 1.6)))) / g); const lx = b.x + b.vx * T * 0.93, lz = b.z + b.vz * T * 0.93; HANDS.stick(hyp(lx - c.x, lz - c.z) < 0.5 ? -1 : pickK(w, angTo(c, lx, lz))); } }
      if (pressAt === t) HANDS.press('KeyD', 6);
      if (pressAt === 'hint' && !R.pressed) { const h = w.teams[0].hint; if (h && (h.b === 'header' || h.b === 'volley')) { if (R.seen === undefined) R.seen = t + r.i(...HUMAN.reaction); if (t >= R.seen) { HANDS.press('KeyD', 6); R.pressed = t; } } }
      const evs = tick(w); const c = w.players[w.teams[0].ctrl]; const b = w.ball;
      for (const e of evs) {
        if (e.type === 'switchPlayer' && R.switchAt === undefined) { R.switchAt = t; R.ctrl = e.to; }
        if (e.type === 'shot' && e.team === 0 && AERIAL.has(e.kind) && !R.attempt) { R.attempt = e.kind; R.on = e.onTarget; R.byCtrl = e.by === w.teams[0].ctrl; }
        if (e.type === 'swing' && w.players[e.by !== undefined ? e.by : e.attacker] && w.players[e.by !== undefined ? e.by : e.attacker].team === 0) R.swing = true;
        if (e.type === 'goal') { R.goal = e.team === 0; R.end = t; return R; }
        if ((e.type === 'possession' || e.type === 'ballBody' || e.type === 'kick' || e.type === 'catch' || e.type === 'parry') && !touched && t > 2) { touched = true; const id = e.player !== undefined ? e.player : e.victim !== undefined ? e.victim : e.by !== undefined ? e.by : e.gk; const q = w.players[id]; if (q && id !== me) { R.first = q.team === 0 ? 'mate' : q.isGK ? 'gk' : 'opp'; R.firstAt = t; R.firstHow = e.type === 'possession' ? e.how : e.type === 'kick' ? e.kind : e.type; R.firstY = b.y; R.fx = b.x; R.fz = b.z * side; } }
      }
      if (collect && !touched && ground < 0) {
        if (b.y > R.apex || R.apex === undefined) R.apex = b.y;
        if (c.id !== me && b.mode === 'free' && !b.grounded && b.y >= 0.4 && b.y <= 2.5) { const d = hyp(b.x - c.x, b.z - c.z); if (!best || d < best.d - 1e-6) best = { t, d, y: b.y }; }
        if (Math.abs(b.z) < 3 && R.midY === undefined) R.midY = b.y;
        if (b.grounded || b.y < 0.25) { ground = t; R.groundAt = t; R.gx = b.x; R.gz = b.z * side; let md = 99, od = 99; for (const q of w.players) { if (q.id === me || q.isGK) continue; const d = hyp(q.x - b.x, q.z - b.z); if (q.team === 0) md = Math.min(md, d); else od = Math.min(od, d); } R.mateD = md; R.oppD = od; }
      }
      if (R.attempt && !R.at) R.at = t;
      if (R.at && t - R.at > 110) break;
      if (!R.attempt && touched && t - R.firstAt > 40) break;
    }
    R.best = best; return R;
  };
  const dry = play(-1, true); L.dry = dry; L.out = 'ok'; L.press = {};
  // 준비(arm)가 되는 4 m 안을 지나간다
  if (dry.best && dry.best.d <= 4) { L.ideal = Math.max(1, dry.best.t - Math.round(BALANCE.aerial.windowTicks / 2)); for (const w of windows) L.press[w] = play(Math.max(1, L.ideal + r.i(-w, w)), false); }
  else for (const w of windows) L.press[w] = null;
  // 도착 8–16틱 전 / 25–40틱 전 (G-C2 · G-C4). 도착 = 아무것도 안 눌렀을 때 공이 조종 선수에게 가장 가까이(4 m 안) 지나는 틱, 그 전에 남이 먼저 건드렸으면 그 틱, 아무도 못 닿았으면 땅에 닿는 틱
  const arrive = dry.best && dry.best.d <= 4 ? dry.best.t : dry.firstAt || dry.groundAt;
  if (timed) for (const [k, a, b] of [['good', 8, 16], ['early', 25, 40]]) { const lead = r.i(a, b); L.press[k] = arrive ? play(Math.max(1, arrive - lead), false) : null; }
  L.hint = play('hint', false);
  if (sweep) { L.sweep = {}; L.steerHint = play('hint', false, true); if (arrive) { for (const k of sweep) { L.sweep[k] = play(Math.max(1, arrive - k), false); L.sweep[`s${k}`] = play(Math.max(1, arrive - k), false, true); } } }
  return L;
}
function sumCross(rows) {
  const v = rows.filter((x) => x.out === 'ok'); const c = (f) => v.filter(f).length; const wins = {};
  for (const w of [3, 6, 10, 'good', 'early']) { wins[w] = { attempt: c((x) => x.press[w] && x.press[w].attempt), goal: c((x) => x.press[w] && x.press[w].goal), swing: c((x) => x.press[w] && x.press[w].swing && !x.press[w].attempt) }; }
  return { n: rows.length, kicked: v.length, lost: rows.filter((x) => x.out === 'lostBefore').length, noKick: rows.filter((x) => x.out === 'noKick').length, cross: c((x) => x.kind === 'cross'), kinds: v.reduce((o, x) => { o[x.kind] = (o[x.kind] || 0) + 1; return o; }, {}), hasTo: c((x) => x.to >= 0),
    inBox: mean(v.map((x) => x.inBox)), box0: c((x) => x.inBox === 0), runs: mean(v.map((x) => x.runs)), oppBox: mean(v.map((x) => x.oppBox)),
    firstMate: c((x) => x.dry.first === 'mate'), firstOpp: c((x) => x.dry.first === 'opp'), firstGk: c((x) => x.dry.first === 'gk'), nobody: c((x) => !x.dry.first), reach: c((x) => x.ideal !== undefined),
    flight: quant(v.map((x) => x.dry.firstAt || x.dry.groundAt).filter(Number.isFinite), 0.5), apex: mean(v.map((x) => x.dry.apex).filter(Number.isFinite)), midY: quant(v.map((x) => x.dry.midY).filter(Number.isFinite), 0.5), switchAt: quant(v.map((x) => x.dry.switchAt).filter(Number.isFinite), 0.5), switched: c((x) => x.switched),
    mateD: quant(v.map((x) => x.dry.mateD).filter(Number.isFinite), 0.5), wins, hintAttempt: c((x) => x.hint.attempt), hintGoal: c((x) => x.hint.goal), hintSwing: c((x) => x.hint.swing && !x.hint.attempt), dryMeet: quant(v.map((x) => x.dry.best && x.dry.best.d).filter(Number.isFinite), 0.5) };
}
/** 마무리의 갈래: { 동작: { n, goal } }. pick(row) = 한 번 돌린 결과 (attempt · goal) */
const finishKinds = (rows, pick) => rows.reduce((o, x) => { const q = pick(x); if (q && q.attempt) { const z = o[q.attempt] || (o[q.attempt] = { n: 0, goal: 0 }); z.n++; if (q.goal) z.goal++; } return o; }, {});
const FIN_NAME = { header: '헤딩', volley: '발리', diving: '다이빙', overhead: '오버헤드', scissor: '가위차기' };
const finishText = (k) => Object.entries(k).sort((a, b) => b[1].n - a[1].n).map(([a, z]) => `${FIN_NAME[a] || a} ${z.n}(골 ${z.goal})`).join(' ') || '없음';
const crossText = (s) => `크로스가 됨 ${p1(s.cross, s.kicked)} · 상자 안 동료 ${f1(s.inBox)}명(0명 ${p1(s.box0, s.kicked)}) 달려듦 ${f1(s.runs)} · 처음 닿은 사람 동료 ${p1(s.firstMate, s.kicked)} 상대 ${p1(s.firstOpp, s.kicked)} 골키퍼 ${p1(s.firstGk, s.kicked)} 없음 ${p1(s.nobody, s.kicked)} · 날아간 시간 ${s.flight}틱 · 가운데 높이 ${f1(s.midY)} m · 조종 선수가 닿을 만함 ${p1(s.reach, s.kicked)} · 가장 가까이 지날 때 ${f1(s.dryMeet)} m · 헤딩/발리(±6) ${p1(s.wins[6].attempt, s.kicked)} · 골(±6) ${p1(s.wins[6].goal, s.kicked)} · 헛주먹(±6) ${p1(s.wins[6].swing, s.kicked)} (n ${s.kicked}, 차기 전 뺏김 ${s.lost})`;
function secCROSS() {
  const S = {}; OUT.sections.CROSS = S;
  head('CROSS — 옆줄에서 올려 헤딩까지 (모두 진짜 AI). 골라인까지 거리 × 스틱 × 누른 길이, 양쪽 측면 섞음');
  S.rows = []; const every = [];
  for (const [dn, x] of [['깊음(골라인 4 m)', FL - 4], ['중간(8 m)', FL - 8], ['얕음(13 m)', FL - 13]]) if (!CROSS_FAR || dn.startsWith('얕음')) for (const [sn, st] of [['골대 쪽', 'goal'], ['상자 쪽', 'box'], ['줄 따라', 'line']]) for (const [hn, h] of [['톡', (r) => r.i(4, 10)], ['길게', (r) => r.i(18, 30)]]) {
    const rows = []; for (let i = 0; i < N(120); i++) { const r = nextRng(); rows.push(crossTrial(r, { x, side: i % 2 ? 1 : -1, hold: h(r), stick: st, windows: [6], timed: dn !== '얕음(13 m)' && st !== 'line' })); }
    const s = sumCross(rows); s.key = `${dn} ${sn} ${hn}`; S.rows.push(s); every.push(...rows.map((q) => ({ ...q, key: s.key }))); say(`    ${s.key}\n        ${crossText(s)}`);
  } save();
  // 골라인 13 m (얕은 자리)와 그 자리에서 터치라인을 따라 달리며 A — 4 · 8 m 의 평균에 묻히지 않게 따로 판정한다 (G-C6)
  S.far = {};
  for (const [k, kn, f] of [['aim', '골대 · 상자 쪽', (x) => /얕음.*(골대|상자)/.test(x.key)], ['line', '줄 따라', (x) => /얕음.*줄 따라/.test(x.key)]]) {
    const s = S.far[k] = sumCross(every.filter(f)); const tap = sumCross(every.filter((x) => f(x) && x.key.endsWith('톡')));
    say(`    [13 m ${kn}] 크로스가 됨 ${p1(s.cross, s.kicked)} (톡 ${p1(tap.cross, tap.kicked)}) · 우리 편이 먼저 ${p1(s.firstMate, s.kicked)} (톡 ${p1(tap.firstMate, tap.kicked)}) · 상대가 먼저 ${p1(s.firstOpp, s.kicked)} · 찬 틱에 상자 안에 동료가 없음 ${p1(s.box0, s.kicked)} (n ${s.kicked})`);
    gate(`G-C6 크로스 ${k === 'aim' ? '상자' : '줄'}`, `골라인 13 m 에서 A (${kn}) 가 크로스가 됨`, pc(s.cross, s.kicked), 80, '>=', s.kicked);
    gate(`G-C6 받음 ${k === 'aim' ? '상자' : '줄'}`, `골라인 13 m 에서 올린 공(${kn})을 우리 편이 처음 만짐`, pc(s.firstMate, s.kicked), 50, '>=', s.kicked);
  }
  if (CROSS_FAR) { save(); return; }
  const all = sumCross(every); S.all = all; say(`    [모두]\n        ${crossText(all)}`);
  say(`    안내("헤딩")를 보고 12–18틱 뒤 누르면: 시도 ${p1(all.hintAttempt, all.kicked)} · 골 ${p1(all.hintGoal, all.kicked)} · 헛주먹 ${p1(all.hintSwing, all.kicked)}. 찬 순간 조종이 받을 선수로 넘어감 ${p1(all.switched, all.kicked)}`);
  const natRows = every.filter((x) => /(깊음|중간).*(골대|상자)/.test(x.key || '')); const natural = sumCross(natRows); S.natural = natural;
  // 짧게(4–10틱) · 길게(18–30틱) 를 나눠 본다 (깊은 · 중간 크로스, 골대 · 상자 쪽)
  S.byHold = {}; say('    [깊은 · 중간, 골대 · 상자 쪽을 짧게 / 길게로 나눔]');
  for (const [nm, key] of [['짧게', '톡'], ['길게', '길게']]) {
    const rows = natRows.filter((x) => x.key.endsWith(key)); const s = sumCross(rows); const v = rows.filter((x) => x.out === 'ok'); s.oppHow = v.reduce((o, x) => { if (x.dry.first === 'opp') o[x.dry.firstHow] = (o[x.dry.firstHow] || 0) + 1; return o; }, {}); s.finish = { w6: finishKinds(v, (x) => x.press[6]), hint: finishKinds(v, (x) => x.hint) }; S.byHold[nm] = s;
    say(`        ${nm}: 우리 편이 먼저 ${p1(s.firstMate, s.kicked)} (상대가 먼저일 때 ${Object.entries(s.oppHow).map(([a, q]) => `${a} ${q}`).join(' ') || '-'}) · 도착 10틱 전 ±6틱에 D → 헤딩/발리 ${p1(s.wins[6].attempt, s.kicked)} 골 ${p1(s.wins[6].goal, s.kicked)} (${finishText(s.finish.w6)}) · 안내를 보고 → ${p1(s.hintAttempt, s.kicked)} 골 ${p1(s.hintGoal, s.kicked)} (${finishText(s.finish.hint)}) (n ${s.kicked})`);
  }
  // 도착 8–16틱 전 · 25–40틱 전에 누른 크로스의 헤딩 · 골과 동작의 갈래 (G-C2 · G-C4), 터치라인을 따라 달리며 A (G-C5)
  S.timed = {}; say('    [도착 몇 틱 전에 D 를 눌렀나 — 깊은 · 중간, 골대 · 상자 쪽]');
  for (const [k, kn] of [['good', '8–16틱 전'], ['early', '25–40틱 전']]) {
    const T = S.timed[k] = {}; for (const [nm, f] of [['짧게', (x) => x.key.endsWith('톡')], ['길게', (x) => x.key.endsWith('길게')], ['합계', () => true]]) { const v = natRows.filter((x) => x.out === 'ok' && f(x)); T[nm] = { n: v.length, attempt: pc(v.filter((x) => x.press[k] && x.press[k].attempt).length, v.length), goal: pc(v.filter((x) => x.press[k] && x.press[k].goal).length, v.length), finish: finishKinds(v, (x) => x.press[k]) }; }
    say(`        ${kn}: ${Object.entries(T).map(([nm, q]) => `${nm} 헤딩/발리 ${f1(q.attempt)}% 골 ${f1(q.goal)}% (n ${q.n})`).join(' · ')} — ${finishText(T['합계'].finish)}`);
  }
  const lineRows = every.filter((x) => /(깊음|중간).*줄 따라/.test(x.key || '')); const line = S.line = sumCross(lineRows);
  say(`    [줄을 따라 달리며 A (4 · 8 m)] 크로스가 됨 ${p1(line.cross, line.kicked)} · 우리 편이 먼저 ${p1(line.firstMate, line.kicked)} (n ${line.kicked})`);
  // 앞을 막는 수비와 누르는 때를 나눠 본다 (중간 깊이, 골대 쪽)
  S.split = [];
  for (const [mn, mk] of [['앞을 막는 수비', 'front'], ['뒤에서 쫓는 수비', 'side'], ['상대 없음(골키퍼만)', 'none']]) for (const [hn, h] of [['톡', (r) => r.i(4, 10)], ['길게', (r) => r.i(18, 30)]]) {
    const rows = []; const SW = [5, 10, 20, 30, 40]; for (let i = 0; i < N(120); i++) { const r = nextRng(); rows.push(crossTrial(r, { x: FL - 8, side: i % 2 ? 1 : -1, hold: h(r), stick: 'goal', marker: mk, windows: [6], sweep: SW })); }
    const s = sumCross(rows); s.key = `${mn} · ${hn}`; const v = rows.filter((x) => x.out === 'ok'); const at = (f) => pc(v.filter((x) => { const q = f(x); return q && q.attempt; }).length, v.length); const gl = (f) => pc(v.filter((x) => { const q = f(x); return q && q.goal; }).length, v.length);
    s.sweep = {}; for (const k of SW) s.sweep[k] = { still: at((x) => x.sweep && x.sweep[k]), steer: at((x) => x.sweep && x.sweep[`s${k}`]), goal: gl((x) => x.sweep && x.sweep[`s${k}`]) }; s.steerHint = at((x) => x.steerHint); s.steerGoal = gl((x) => x.steerHint); s.hintOnly = at((x) => x.hint); s.finish = Object.fromEntries(SW.map((k) => [k, finishKinds(v, (x) => x.sweep && x.sweep[`s${k}`])])); S.split.push(s);
    say(`    [${s.key}] 처음 닿은 사람 동료 ${p1(s.firstMate, s.kicked)} 상대 ${p1(s.firstOpp, s.kicked)} 골키퍼 ${p1(s.firstGk, s.kicked)} 없음 ${p1(s.nobody, s.kicked)} · 조종 선수와 가장 가까울 때 ${f1(s.dryMeet)} m (n ${s.kicked})\n        도착 몇 틱 전에 D 를 누르면 헤딩 · 발리가 나가나 (가만히 / 공 쪽으로 움직임): ${SW.map((k) => `${k}틱 전 ${f1(s.sweep[k].still)}/${f1(s.sweep[k].steer)}%`).join(' · ')} · 안내를 보고 누름 ${f1(s.hintOnly)}/${f1(s.steerHint)}% (골 ${f1(s.steerGoal)}%)\n        마무리의 갈래(공 쪽으로 움직임): ${SW.map((k) => `${k}틱 전 ${finishText(s.finish[k])}`).join(' · ')}`);
  }
  save();
  // 떨어지는 곳 지도: 처음 닿거나 땅에 닿은 점. 3 m 칸, 크로스한 쪽을 +z 로 접음
  const map = {}; for (const x of every) if (x.out === 'ok' && x.kind === 'cross') { const gx = x.dry.fx ?? x.dry.gx, gz = x.dry.fz ?? x.dry.gz; if (Number.isFinite(gx)) { const k = `${clamp(Math.floor((FL - gx) / 3), 0, 5)},${clamp(Math.floor((gz + 15) / 3), 0, 9)}`; map[k] = (map[k] || 0) + 1; } }
  S.map = map; const tot = Object.values(map).reduce((a, b) => a + b, 0);
  say(`    크로스가 처음 닿은 곳 지도 (% · n ${tot}). 줄 = 골라인에서 0–3 · 3–6 … m, 칸 = 반대쪽 옆줄 → 올린 쪽 옆줄, 골문은 가운데 두 칸`);
  for (let a = 0; a < 6; a++) say(`      ${String(a * 3).padStart(2)}–${String(a * 3 + 3).padStart(2)} m  ${Array.from({ length: 10 }, (_, b) => String(Math.round(pc(map[`${a},${b}`] || 0, tot))).padStart(4)).join('')}`);
  // 코너킥 · 프리킥이 있는가
  S.setPieces = { corner: false, freeKick: false, note: '경기장이 벽으로 둘러싸여 공이 나가지 않고 반칙도 없다 — 코너킥 · 프리킥 자체가 없다' };
  const sh = S.byHold['짧게'], lo = S.byHold['길게']; const G8 = S.timed.good, G25 = S.timed.early;
  gate('G-C1 짧게', '깊은 · 중간 크로스(골대 · 상자 쪽, A 4–10틱)를 우리 편이 처음 만짐', pc(sh.firstMate, sh.kicked), 55, '>=', sh.kicked);
  gate('G-C1 길게', '깊은 · 중간 크로스(골대 · 상자 쪽, A 18–30틱)를 우리 편이 처음 만짐', pc(lo.firstMate, lo.kicked), 65, '>=', lo.kicked);
  gate('G-C2 짧게', '공이 닿기 8–16틱 전에 D 를 눌러 헤딩 · 발리가 나감', G8['짧게'].attempt, 60, '>=', G8['짧게'].n);
  gate('G-C2 길게', '공이 닿기 8–16틱 전에 D 를 눌러 헤딩 · 발리가 나감', G8['길게'].attempt, 75, '>=', G8['길게'].n);
  gate('G-C3 짧게', '「헤딩」 안내를 보고 12–18틱 뒤 누른 사람의 헤딩 · 발리', pc(sh.hintAttempt, sh.kicked), 65, '>=', sh.kicked);
  gate('G-C3 길게', '「헤딩」 안내를 보고 12–18틱 뒤 누른 사람의 헤딩 · 발리', pc(lo.hintAttempt, lo.kicked), 75, '>=', lo.kicked);
  gate('G-C4 짧게', '크로스의 골: 8–16틱 전에 누름', G8['짧게'].goal, 25, '>=', G8['짧게'].n);
  gate('G-C4 길게', '크로스의 골: 8–16틱 전에 누름', G8['길게'].goal, 20, '>=', G8['길게'].n);
  gate('G-C4 합계', '크로스의 골: 8–16틱 전에 누름, 짧게 · 길게 합계', G8['합계'].goal, 60, '<=', G8['합계'].n);
  gate('G-C4 때', '크로스의 골: 8–16틱 전 − 25–40틱 전 (%p)', G8['합계'].goal - G25['합계'].goal, -3, '>=', G8['합계'].n);
  gate('G-C5 크로스', '터치라인을 따라 달리며 A (4 · 8 m) 가 크로스가 됨', pc(line.cross, line.kicked), 90, '>=', line.kicked);
  gate('G-C5 받음', '그 크로스를 우리 편이 처음 만짐', pc(line.firstMate, line.kicked), 50, '>=', line.kicked);
  { const F = G8['합계'].finish; const all8 = Object.values(F).reduce((a, q) => a + q.n, 0); const oh = pc((F.overhead || { n: 0 }).n, all8); if (oh > 10) say(`    경고: 오버헤드가 ${f1(oh)}% 로 10% 를 넘는다`); }
  save();
}

// ═════════════════════════════════════════════════════════════════════════════
// DEF — 수비 필살기 32 · 필살 세이브 8
// ═════════════════════════════════════════════════════════════════════════════

const allSpecials = () => { const j = JSON.parse(readFileSync(join(ROOT, 'src/data/roster.json'), 'utf8')); return Array.isArray(j.specials) ? j.specials : Object.values(j.specials); };
const OUT_STATES = new Set(['launched', 'down', 'getup', 'stun', 'stagger']);

/** 수비 필살기 한 번 (press=false 면 같은 장면에서 누르지 않은 대조군). 상대 5명 · 우리 4명 모두 AI. 공 가진 상대는 우리 골문 쪽으로 몬다 */
function defTrial(seed, sp, { dist = 4, side = 'front', press = true } = {}) {
  const r = rngOf(seed);
  const team = TEAMS.find((t) => D.resolveTeam(t).slots.some((s) => s.heroId === sp.hero));
  const idx = D.resolveTeam(team).slots.findIndex((s) => s.heroId === sp.hero);
  const md = { noPass: new Set() }; const m = newMatch(r, { home: team, mode: md, autoSwitch: 'off' });
  const c = r.i(6, 9); md.noPass.add(c);
  const cx = r.f(-7, 3), cz = r.f(-5, 5); const phi = Math.PI + r.f(-0.4, 0.4);
  const rel = side === 'front' ? r.f(-25, 25) : side === 'side' ? r.sign() * r.f(65, 115) : 180 + r.f(-25, 25); const a = phi + rel * DEG;
  const lead = 12 * 0.075; const d0 = dist;
  const pl = [[c, cx - Math.cos(phi) * lead, cz - Math.sin(phi) * lead, phi], [idx, cx + Math.cos(a) * d0, cz + Math.sin(a) * d0, a + Math.PI], [0, -FL + 1.2, 0, 0], [5, FL - 1.2, 0, Math.PI]];
  let i = 0; for (const id of [1, 2, 3, 4]) if (id !== idx) { pl.push([id, clamp(cx + [-9, -6, -7][i], -FL + 2, FL - 2), clamp([0, -8, 8][i], -FW + 1, FW - 1), 0]); i++; }
  i = 0; for (const id of [6, 7, 8, 9]) if (id !== c) { pl.push([id, clamp(cx + [-5, -4, 6][i], -FL + 2, FL - 2), clamp(cz + [7, -7, 0][i], -FW + 1, FW - 1), Math.PI]); i++; }
  stage(m, pl, c, idx);
  for (const p of m.players) p.ki = 0; m.players[idx].ki = 1.5;
  const p = m.players[idx], q = m.players[c];
  for (let t = 0; t < 12; t++) { tick(m); m.players[idx].ki = 1.5; }
  if (!q.hasBall) return { out: 'gone' };
  const R = { out: 'ok', d: hyp(p.x - q.x, p.z - q.z), effect: 0, hitN: 0 };
  HANDS.stick(pickK(m, angTo(p, q.x, q.z)));
  if (press) HANDS.press('Space', r.i(...HUMAN.tap));
  let tRel = -1; const outT = {}; let clock = 0; let cine = 0;
  let steer = r.i(...HUMAN.reaction);
  for (let t = 1; t <= 520; t++) {
    const inCine = !!m.cine;
    if (!inCine && clock >= 6 && FREE.has(p.state) && --steer <= 0) { steer = r.i(...HUMAN.steerEvery); HANDS.stick(pickK(m, angTo(p, m.ball.x + m.ball.vx * 0.2, m.ball.z + m.ball.vz * 0.2))); HANDS.set('KeyE', true); }   // 그 뒤 공을 쫓는다 (대조군도 같다)
    const ev = tick(m); if (inCine) cine++; else clock++;
    if (clock === 20) md.noPass.clear();
    for (const e of ev) {
      if (e.type === 'specialDenied' && e.by === idx) { R.denied = e.reason; }
      if (e.type === 'special' && e.by === idx) { if (e.phase === 'cutin' || e.phase === 'windup') R.started = true; if (e.phase === 'release') { tRel = clock; } if (e.phase === 'end') { R.endHow = e.how || e.result; R.endAt = clock; } }
      if (e.type === 'possession' && R.lostAt === undefined && m.players[e.player].team === 0) { R.lostAt = clock; R.how = e.how; R.by = e.player === idx ? 'caster' : 'mate'; }
      if (e.type === 'loose' && R.looseAt === undefined) R.looseAt = clock;
      if (e.type === 'goal') R.goal = e.team;
    }
    if (!inCine) for (const o of m.players) if (o.team === 1 && !o.isGK && OUT_STATES.has(o.state)) outT[o.id] = (outT[o.id] || 0) + 1;
    if (clock === 150) R.own150 = m.ball.owner >= 0 ? m.players[m.ball.owner].team : -1;
    if (clock >= 210 || m.phase !== 'play') break;
  }
  R.cine = cine; R.rel = tRel; R.won = R.lostAt !== undefined && R.lostAt <= 150; R.carrierOut = outT[c] || 0; R.hitN = Object.keys(outT).length; R.outMax = Math.max(0, ...Object.values(outT)); R.keep = R.own150 === 0;
  return R;
}
function secDEF() {
  const S = {}; OUT.sections.DEF = S;
  const list = allSpecials(); const defs = list.filter((x) => x.kind === 'defense'); const saves = list.filter((x) => x.kind === 'save');
  head(`DEF — 수비 필살기 ${defs.length}개: 기력을 채워 두고 AI 드리블러에게 Space (거리 2 · 4 · 6 · 8 m × 앞 · 옆 · 뒤)`);
  S.each = [];
  const per = Math.max(1, Math.round(4 * SCALE)); const arch = {}; const byDist = {}; const bySide = {};
  for (const sp of defs) {
    const rows = [], ctl = [];
    for (const dist of [2, 4, 6, 8]) for (const side of ['front', 'side', 'behind']) for (let k = 0; k < per; k++) {
      const seed = SEED * 13 + sp.id.length * 7717 + dist * 131 + side.length * 977 + k * 40503 + defs.indexOf(sp) * 15485863;
      const x = defTrial(seed, sp, { dist, side }); const y = defTrial(seed, sp, { dist, side, press: false });
      if (x.out === 'ok') { rows.push(x); ctl.push(y); for (const [o, key] of [[arch, sp.archetype], [byDist, dist], [bySide, side]]) { (o[key] || (o[key] = { x: [], y: [] })).x.push(x); o[key].y.push(y); } }
    }
    const s = sumDef(rows, ctl); Object.assign(s, { id: sp.id, name: sp.name, arch: sp.archetype, power: sp.power }); S.each.push(s);
    say(`    ${(sp.name + ' ' + sp.archetype).padEnd(22)} ${defText(s)}`);
  }
  S.arch = Object.entries(arch).map(([k, v]) => ({ key: k, ...sumDef(v.x, v.y) })); S.byDist = Object.entries(byDist).map(([k, v]) => ({ key: k, ...sumDef(v.x, v.y) })); S.bySide = Object.entries(bySide).map(([k, v]) => ({ key: k, ...sumDef(v.x, v.y) }));
  for (const [nm, rows] of [['종류별', S.arch], ['거리별', S.byDist], ['방향별', S.bySide]]) { say(`  · ${nm}`); for (const s of rows) say(`    ${String(s.key).padEnd(8)} ${defText(s)}`); }
  save();
  // 필살 세이브: 우리 골키퍼 8명. 상대 주장이 필살 슛 / 상대 공격수가 일반 강슛(풀 충전)
  head(`DEF — 필살 세이브 ${saves.length}개: 사람 팀 골키퍼 (기력을 채워 둠)`);
  S.saves = [];
  const nS = Math.max(4, Math.round(16 * SCALE));
  for (const kind of ['special', 'normal']) for (const how of ['none', 'human', 'exact']) {
    const A = { key: `${kind === 'special' ? '상대 필살 슛' : '상대 일반 강슛'} · ${{ none: '안 누름', human: '사람(±5틱)', exact: '딱 맞춤' }[how]}`, n: 0, prompt: 0, fired: 0, goal: 0, grades: {}, window: [] };
    for (const sv of saves) for (let i = 0; i < nS / 2; i++) { const x = saveTrial(SEED * 17 + i * 7919 + saves.indexOf(sv) * 104729, sv, kind, how); if (!x) continue; A.n++; if (x.prompt) A.prompt++; if (x.fired) A.fired++; if (x.goal) A.goal++; if (x.grade) A.grades[x.grade] = (A.grades[x.grade] || 0) + 1; if (x.window) A.window.push(x.window); }
    A.win = quant(A.window, 0.5); S.saves.push(A);
    say(`    ${A.key.padEnd(24)} 고리가 뜸 ${p1(A.prompt, A.n)} · 필살 세이브 발동 ${p1(A.fired, A.n)} · 골 먹힘 ${p1(A.goal, A.n)} · 고리가 뜨고 맞출 때까지 p50 ${A.win}틱 · ${Object.entries(A.grades).map(([k, v]) => `${k} ${v}`).join(' ')} (n ${A.n})`);
  }
  const tot = S.each.reduce((a, e) => ({ n: a.n + e.n, won: a.won + e.won, ctl: a.ctl + e.ctl }), { n: 0, won: 0, ctl: 0 }); S.total = tot;
  gate('G-D1', '수비 필살기를 쓰면 2.5초 안에 우리 공이 됨', pc(tot.won, tot.n), 75, '>=', tot.n, true);
  gate('G-D2', '누르지 않았을 때보다 늘어난 몫(%p)', pc(tot.won, tot.n) - pc(tot.ctl, tot.n), 45, '>=', tot.n, true);
  const low = S.arch.map((a) => ({ k: a.key, v: pc(a.won, a.n) - pc(a.ctl, a.n), n: a.n })).sort((a, b) => a.v - b.v)[0]; gate('G-D3', `가장 약한 종류(${low.k})가 누르지 않았을 때보다 늘린 몫(%p)`, low.v, 40, '>=', low.n, true);
  const weak = S.each.filter((e) => e.n < 24 || pc(e.won, e.n) < 60); const worst = S.each.map((e) => ({ id: e.id, v: pc(e.won, e.n), n: e.n })).sort((a, b) => a.v - b.v)[0];
  gate('G-D4', `수비 필살기 하나하나가 60% 이상 (가장 낮은 것 ${worst.id} ${worst.v.toFixed(0)}%${weak.length ? `, 못 미친 것 ${weak.map((e) => `${e.id} ${pc(e.won, e.n)}%/${e.n}번`).join(' · ')}` : ''})`, S.each.length - weak.length, S.each.length, '>=', worst.n, true);
  const hs = S.saves[1]; gate('G-K1', '상대 필살 슛에 사람(±5틱)이 눌렀을 때 골을 먹힘', pc(hs.goal, hs.n), 45, '<=', hs.n, true);
  save();
}
function sumDef(x, y) {
  const c = (f) => x.filter(f).length;
  return { n: x.length, started: c((q) => q.started), won: c((q) => q.won), ctl: y.filter((q) => q.won).length, keep: c((q) => q.keep), caster: c((q) => q.won && q.by === 'caster'), carrierHit: c((q) => q.carrierOut >= 15), carrierOut: mean(x.filter((q) => q.carrierOut >= 15).map((q) => q.carrierOut)), hitN: mean(x.map((q) => q.hitN)), wonAt: quant(x.filter((q) => q.won).map((q) => q.lostAt), 0.5), cine: quant(x.map((q) => q.cine), 0.5), denied: x.reduce((o, q) => { if (q.denied) o[q.denied] = (o[q.denied] || 0) + 1; return o; }, {}) };
}
const defText = (s) => `발동 ${p1(s.started, s.n).padStart(4)} · 2.5초 안에 우리 공 ${p1(s.won, s.n).padStart(4)} (안 누르면 ${p1(s.ctl, s.n).padStart(4)}) · 공 가진 상대가 쓰러짐/묶임 ${p1(s.carrierHit, s.n).padStart(4)} ${f1(s.carrierOut)}틱 · 맞은 상대 ${f1(s.hitN)}명 · 우리 공까지 p50 ${s.wonAt}틱${Object.keys(s.denied).length ? ` · 거절 ${JSON.stringify(s.denied)}` : ''} (n ${s.n})`;

function saveTrial(seed, sv, kind, how) {
  const r = rngOf(seed); const team = TEAMS.find((t) => D.resolveTeam(t).slots.some((s) => s.heroId === sv.hero));
  const m = newMatch(r, { home: team }); const gk = m.players[0];
  if (!gk.d.sp || gk.d.sp.save !== sv.id) return null;
  const sh = r.pick([8, 9]); const x = -FL + r.f(11, 15), z = r.f(-4, 4);
  stage(m, [[0, -FL + 1.1, z * 0.25, 0], [1, x + 6, 5, Math.PI], [2, x + 7, -5, Math.PI], [3, 5, 6, 0], [4, 5, -6, 0], [sh, x, z, Math.PI], [5, FL - 1.2, 0, Math.PI], [6, 8, 0, Math.PI], [7, 6, 8, Math.PI], [sh === 8 ? 9 : 8, 6, -8, Math.PI]], sh, 2);
  for (const p of m.players) p.ki = 0; gk.ki = 1.6;
  if (kind === 'special') { const id = m.players[sh].d.sp.shot; if (!id) return null; SIM.debugScenario(m, { type: 'special', id }); } else SIM.debugScenario(m, { type: 'shot', player: sh, charge: GC });
  const R = {}; let pressAt = -1; let shown = -1;
  for (let t = 1; t <= 420; t++) {
    if (m.prompt && m.prompt.team === 0 && m.prompt.pressed < 0) {
      if (shown < 0) { shown = t; R.prompt = true; R.window = m.prompt.ideal - m.simTick; R.err = Math.round(r.g() * HUMAN.promptSd); R.react = r.i(...HUMAN.reaction); }
      const rem = m.prompt.ideal - m.simTick;
      if (how === 'exact' && rem <= 1 && pressAt < 0) { HANDS.press('Space', 4); pressAt = t; }
      if (how === 'human' && pressAt < 0 && t - shown >= R.react && rem <= 1 - R.err) { HANDS.press('Space', 6); pressAt = t; }
    }
    gk.ki = Math.max(gk.ki, R.fired ? 0 : 1.6);
    for (const e of tick(m)) {
      if (e.type === 'gkPrompt' && e.stage === 'press') R.grade = e.grade;
      if (e.type === 'special' && e.by === 0 && (e.phase === 'cutin' || e.phase === 'windup')) R.fired = true;
      if (e.type === 'goal') { R.goal = e.team === 1; return R; }
      if (e.type === 'possession' && t > 20 && m.players[e.player].team === 0) return R;
      if (e.type === 'shot') R.shot = true;
    }
  }
  return R;
}

// ═════════════════════════════════════════════════════════════════════════════
// MATCH · SUPPORT — 온 경기를 사람 대신이 한다
// ═════════════════════════════════════════════════════════════════════════════

/** 사람 대신: 12–18틱 늦은 화면을 보고 8방향키와 단추를 누른다 */
class Player {
  constructor(m, r, log, { through = null } = {}) { this.m = m; this.r = r; this.log = log; this.hist = []; this.sit = ''; this.readyAt = 0; this.steerAt = 0; this.busyTill = 0; this.passAt = -99; this.throughN = through; this.cool = 0; this.swAt = 0; this.heldSince = 0; this.patience = 90; this.crossAt = -999; this.prompt = null; }
  see() { const h = this.hist; return h[Math.max(0, h.length - 1 - this.lag)]; }
  tick() {
    const { m, r } = this; const T = m.teams[0]; const now = m.tick; const b = m.ball;
    this.hist.push({ p: m.players.map((q) => ({ x: q.x, z: q.z, vx: q.vx, vz: q.vz, out: q.state === 'out', down: DOWNS.has(q.state) })), b: { x: b.x, y: b.y, z: b.z, vx: b.vx, vz: b.vz, own: b.mode === 'owned' || b.mode === 'held' ? b.owner : -1 }, ab: T.hint && T.hint.c === 'ab' ? T.hint.ab : '' });
    if (this.hist.length > 24) this.hist.shift();
    if (this.lag === undefined) this.lag = r.i(...HUMAN.reaction);
    if (m.clash) { const h = m.teams[0].hint; if (h && now % 8 === 0) { if (h.a === 'mash') HANDS.press('KeyS', 3); if (h.s === 'mash') HANDS.press('Space', 3); } return; }
    // 골키퍼 "막아라" 고리
    if (m.prompt && m.prompt.team === 0 && m.prompt.pressed < 0) {
      if (!this.prompt || this.prompt.start !== m.prompt.start) { this.prompt = { start: m.prompt.start, from: now + r.i(...HUMAN.reaction), err: Math.round(r.g() * HUMAN.promptSd), done: false }; this.log.prompts++; }
      if (!this.prompt.done && now >= this.prompt.from && m.prompt.ideal - m.simTick <= 1 - this.prompt.err) { HANDS.press('Space', 5); this.prompt.done = true; }
      return;
    }
    if (m.cine || m.phase !== 'play') return;
    const me = m.players[T.ctrl]; if (!me) return;
    const gk = m.players[0];
    if (gk.state === 'gkHold') { if (gk.stateTick > 35 && now % 30 === 0) { HANDS.stick(pickK(m, T.dir > 0 ? 0 : Math.PI)); HANDS.press('KeyS', r.i(...HUMAN.tap)); } return; }
    const own = b.mode === 'owned' || b.mode === 'held' ? m.players[b.owner] : null;
    const sit = `${me.id}|${me.hasBall ? 'ball' : own ? (own.team === 0 ? 'mate' : 'opp') : 'free'}`;
    if (sit !== this.sit) {
      const was = this.sit; this.sit = sit; this.readyAt = now + r.i(...HUMAN.reaction); this.steerAt = 0; this.lag = r.i(...HUMAN.reaction);
      if (me.hasBall) { this.heldSince = now; this.patience = r.i(50, 150); }
      if (was) for (const c of ['KeyE']) if (!me.hasBall) HANDS.set(c, false);
    }
    // 패스를 누른 뒤에는 같은 방향을 더 누르고 있다
    if (now < this.passAt + this.throughLen) return;
    if (now < this.readyAt || now < this.busyTill) return;
    const s = this.see(); if (!s) return;
    if (me.hasBall) this.attack(me, s, now); else if (own && own.team === 1) this.defend(me, own, s, now); else if (own) this.support(me, s, now); else this.loose(me, s, now);
  }
  kick(key, ticks, k) { HANDS.stick(k); HANDS.press(key, ticks); this.busyTill = this.m.tick + ticks + 14; }
  attack(me, s, now) {
    const { m, r } = this; const d = m.teams[0].dir; const gx = FL * d; const mx = me.x, mz = me.z;
    const dG = hyp(gx - mx, mz); const aG = Math.atan2(-mz, gx - mx); const off = Math.abs(wrap(aG - (d > 0 ? 0 : Math.PI)));
    let press = 99, ahead = 99; for (let i = 5; i < 10; i++) { const o = s.p[i]; if (o.out || o.down) continue; const q = hyp(o.x - mx, o.z - mz); press = Math.min(press, q); if (i > 5 && Math.abs(wrap(Math.atan2(o.z - mz, o.x - mx) - aG)) < 0.35 && q < ahead) ahead = q; }
    const held = now - this.heldSince; const hint = m.teams[0].hint; const go = HUMAN.go, side = go === 'wide' ? 1 : go === 'mid' ? -1 : 0, ahd = go === 'quick' ? 1 : go === 'slow' && held < 110 ? -1 : 0;
    if (hint && hint.ult && dG < 26 && r.chance(0.5)) { this.log.useTry.ultimate++; this.kick('KeyR', r.i(...HUMAN.tap), pickK(m, aG)); return; }
    if (hint && hint.s === 'spShot' && dG < 22 && off < 1.0) { this.log.useTry.shot++; this.kick('Space', r.i(...HUMAN.tap), pickK(m, aG)); return; }
    if (HUMAN.try === 'ability' && hint && hint.c === 'ab') {
      // 단추에 기술 이름이 떠 있다: 치고 달리기는 열린 자리에서 (이름표가 새로 뜰 때마다 한 번 정한다) 쓰고 공을 따라 그대로 달린다. 나머지는 마주 온 상대가 가까워 보일 때 누른다. 스틱은 가던 쪽 그대로. 이름표도 상대처럼 늦게(lag) 본다
      if (hint.ab === 'ab_burst') { if (this.abAt === undefined || now - this.abSeen > 45) { this.abAt = now + r.i(0, 16); this.abGo = this.always || r.chance(HUMAN.abilUse); } this.abSeen = now;
        if (this.abGo && s.ab && HANDS.k >= 0 && dG > 9 && now >= this.abAt) { this.abAt = undefined; this.log.abTry += 1; HANDS.press('KeyC', r.i(...HUMAN.tap)); this.busyTill = now + 34; return; } } else {
        const w = HANDS.k >= 0 ? worldOf(m, HANDS.k) : aG; let front = 99; for (let i = 6; i < 10; i++) { const o = s.p[i]; if (!o.out && !o.down && Math.abs(wrap(Math.atan2(o.z - mz, o.x - mx) - w)) < 1.1) front = Math.min(front, hyp(o.x - mx, o.z - mz)); }
        if (this.abAt === undefined || now - this.abSeen > 45) { this.abAt = r.f(...HUMAN.abilAt); this.abGo = this.always || r.chance(HUMAN.abilUse); }          // 이름표가 새로 뜰 때마다 한 번 정한다
        this.abSeen = now;
        if (this.abGo && front <= this.abAt) { this.abAt = undefined; this.log.abTry += 1; HANDS.press('KeyC', r.i(...HUMAN.tap)); this.busyTill = now + 24; return; }
      }
    }
    if (hint && hint.s === 'spDribble' && press < 3.5 && r.chance(0.5)) { this.log.useTry.dribble++; this.kick('Space', r.i(...HUMAN.tap), pickK(m, aG)); return; }
    if ((HUMAN.try === 'far' || go === 'far') && dG >= 12.5 && dG < 18 && off < 1.0 && (ahead > 3 || press > 1.5) && r.chance(0.7)) { const k = pickK(m, aG); this.log.shotTry.push({ dG, press, n: GC }); this.log.fork = { k, dG, press, ahead }; this.kick('KeyD', Math.max(3, Math.round(GC + r.g() * HUMAN.gaugeSd)), k); return; }
    if (dG < (go === 'near' ? 9 : 17) && off < 0.95 && (ahead > 3 || dG < 10) && r.chance(dG < 12 ? 0.9 : 0.45)) {
      const want = press < 2 ? r.i(8, 24) : GC + r.g() * HUMAN.gaugeSd; const n = Math.max(3, Math.round(want));
      this.log.shotTry.push({ dG, press, n }); const k = pickK(m, aG); this.log.fork = { k, dG, press, ahead }; this.kick('KeyD', n, k); if (HUMAN.try === 'curl' && n >= 12) HANDS.press('KeyZ', n + 6); return;
    }
    const xf = mx * d;
    if (xf >= FL - 14 && Math.abs(mz) >= 7.5 && (xf >= FL - 7 || press < 3 || r.chance(0.25))) { this.log.crossTry++; this.crossAt = now; this.crossErr = r.g() * HUMAN.headerSd; this.crossDone = false; const cl = r.chance(0.5); this.log.crossLong = !cl; this.kick('KeyA', cl ? r.i(...HUMAN.tap) : r.i(...HUMAN.hold), pickK(m, aG)); this.passAt = now; this.throughLen = r.i(12, 24); return; }
    if (press < 2.5 || held > this.patience * (go === 'quick' || go === 'wide' ? 0.3 : 1)) {
      // 화면에서 가장 좋아 보이는 동료: 열림 + 앞으로 + 거리
      let best = null, bs = -9;
      for (let i = 1; i < 5; i++) {
        if (i === me.id) continue; const q = s.p[i]; if (q.out || q.down) continue; const dx = q.x - mx, dz = q.z - mz, dd = hyp(dx, dz); if (dd < 4 || dd > 20) continue;
        let lane = 99; for (let j = 6; j < 10; j++) { const o = s.p[j]; const u = clamp(((o.x - mx) * dx + (o.z - mz) * dz) / (dd * dd), 0.1, 1); lane = Math.min(lane, hyp(mx + dx * u - o.x, mz + dz * u - o.z)); }
        const sc = Math.min(lane, 3) * 0.5 + (dx * d) * 0.1 - Math.abs(dd - 10) * 0.05 + r.f(0, 0.5) + side * Math.abs(q.z) * 0.07 + ahd * dx * d * 0.12; if (sc > bs) { bs = sc; best = { i, dd, dx, dz, lane }; }
      }
      if (best) {
        const u = r.u(); const key = best.lane < (BOTW ? 2 : 1.2) && best.dd > 9 && u < 0.4 ? 'KeyA' : (best.dx * d > 5 && u > (BOTW ? 0.4 : 0.82)) || (HUMAN.try === 'thr' && best.dx * d > 2 && u > 0.2) ? 'KeyW' : 'KeyS'; const long = key === 'KeyS' && best.dd > 13 && r.chance(0.3);
        const k = pickK(m, Math.atan2(best.dz, best.dx)); const n = long ? r.i(...HUMAN.hold) : key === 'KeyA' ? r.i(6, 24) : r.i(...HUMAN.tap);
        this.log.want = { t: now, to: best.i, d: best.dd, press, err: Math.abs(wrap(worldOf(m, k) - Math.atan2(best.dz, best.dx))) / DEG, key, lane: best.lane, by: me.id };
        this.kick(key, n, k); this.passAt = now; this.throughLen = n + 4 + (this.throughN === null ? r.i(...HUMAN.through) : this.throughN); return;
      }
    }
    if (now >= this.steerAt) {
      // 몰기: 골 쪽 8방향 가운데 상대가 없는 쪽
      this.steerAt = now + r.i(...HUMAN.steerEvery); let bk = 0, bv = -99; for (let k = 0; k < 8; k++) { const w = worldOf(m, k); const nx = mx + Math.cos(w) * 3, nz = mz + Math.sin(w) * 3; let v = Math.cos(wrap(w - aG)) * 1.2 - (inField(nx, nz, 1) ? 0 : 3) + (mx * d < FL - 12 ? side * Math.min(1, Math.abs(nz) / 9) : 0) * 1.4 + ahd * Math.cos(wrap(w - aG)) * 1.4; for (let j = 6; j < 10; j++) { const o = s.p[j]; const q = hyp(o.x - nx, o.z - nz); if (q < 3) v -= (3 - q) * 0.6; } if (v > bv) { bv = v; bk = k; } }
      HANDS.stick(bk); HANDS.set('KeyE', press > 4 && r.chance(0.6));
    }
  }
  toward(me, x, z, sprint) { const { m, r } = this; if (m.tick < this.steerAt) return; this.steerAt = m.tick + r.i(...HUMAN.steerEvery); if (hyp(x - me.x, z - me.z) < 0.4) HANDS.stick(-1); else HANDS.stick(pickK(m, angTo(me, x, z))); HANDS.set('KeyE', sprint); }
  defend(me, own, s, now) {
    const { m, r, log } = this; const c = s.p[own.id]; const d = hyp(own.x - me.x, own.z - me.z); const hint = m.teams[0].hint;
    if (d > 7 && now > this.swAt && FREE.has(me.state)) { let md = d; for (let i = 1; i < 5; i++) if (i !== me.id) md = Math.min(md, hyp(own.x - m.players[i].x, own.z - m.players[i].z)); if (md < d - 2.5) { HANDS.press('KeyQ', 4); this.swAt = now + 45; log.switches++; return; } }
    if (hint && hint.s === 'spDefense' && d < 6.5 && r.chance(0.12)) { log.useTry.defense++; HANDS.stick(pickK(m, angTo(me, c.x, c.z))); HANDS.press('Space', r.i(...HUMAN.tap)); this.busyTill = now + 20; return; }
    if (HUMAN.try === 'block' && c.x * m.teams[0].dir < -FL + 17) { const gx = -FL * m.teams[0].dir, q = Math.max(1, hyp(gx - c.x, c.z)); this.toward(me, c.x + ((gx - c.x) / q) * 1.7, c.z * (1 - 1.7 / q), d > 4); return; }      // 뺏으러 가지 않고 공과 골문 사이에 선다
    if (HUMAN.go === 'hang' && d > 1.6) { const gx = -FL * m.teams[0].dir, q = Math.max(1, hyp(gx - c.x, c.z)); this.toward(me, c.x + ((gx - c.x) / q) * 4, c.z * (1 - 4 / q), d > 6); return; }
    const trig = this.trig || (this.trig = HUMAN.go === 'hug' ? r.f(2.0, 2.9) : r.f(1.2, 2.5));
    if (d <= trig && now >= this.cool && FREE.has(me.state) && !own.isGK) {
      this.trig = null; const slide = HUMAN.try === 'slide' ? r.chance(0.9) : HUMAN.try === 'barge' ? r.chance(0.1) : r.chance(0.5); if (HUMAN.try === 'barge' && !slide) HANDS.set('KeyE', true); HANDS.stick(pickK(m, angTo(me, c.x + c.vx * 0.15, c.z + c.vz * 0.15))); HANDS.press(slide ? 'KeyA' : 'KeyD', r.i(...HUMAN.tap)); this.cool = now + r.i(35, 60); this.busyTill = now + 12;
      log.tackles.push({ t: now, st: m.simTick, key: slide ? 'A' : 'D', d, err: Math.abs(wrap(worldOf(m, HANDS.k) - angTo(me, own.x, own.z))) / DEG, side: Math.abs(wrap(facePsi(own) - angTo(own, me.x, me.z))) / DEG, protect: own.protect > 0, c: own.id, me: me.id, out: null }); return;
    }
    this.toward(me, c.x + c.vx * 0.3, c.z + c.vz * 0.3, d > (HUMAN.go === 'hug' ? 1.2 : 3));
  }
  support(me, s) { this.toward(me, s.b.x + 8 * this.m.teams[0].dir, me.z, false); }
  loose(me, s, now) {
    const { m } = this; const b = m.ball;
    // 내가 올린 크로스가 날아온다 → 만날 때쯤 D
    if (now - this.crossAt < 170 && !b.grounded && b.y > 0.5 && !this.crossDone) {
      const dd = hyp(b.x - me.x, b.z - me.z); const v = hyp(b.vx, b.vz); const eta = v > 0.5 ? (dd / v) * 60 : 99; const h = m.teams[0].hint;
      if (h && (h.b === 'header' || h.b === 'volley') && eta <= 12 + this.crossErr) { HANDS.press('KeyD', 6); this.crossDone = true; this.log.headerPress++; this.busyTill = now + 20; return; }
      return;
    }
    if (HUMAN.try === 'one' && m.teams[0].hint && b.mode === 'free') {      // 동료의 패스가 닿기 직전에 다시 패스하거나, 골문 앞이면 바로 슛 (바로 패스 · 바로 슛)
      const r = this.r;
      const dd = hyp(b.x - me.x, b.z - me.z), v = hyp(b.vx, b.vz), eta = v > 0.5 ? (dd / v) * 60 : 99;
      if (eta <= 9 && b.y < 1 && b.lastTouch >= 0 && b.lastTouch < 5 && b.lastTouch !== me.id) { const gx = FL * m.teams[0].dir, dG = hyp(gx - me.x, me.z); if (dG < 15) { this.kick('KeyD', r.i(8, 20), pickK(m, angTo(me, gx, 0))); this.busyTill = now + 20; return; } let bi = -1, bd = 99; for (let i = 1; i < 5; i++) if (i !== me.id) { const q = s.p[i], w = hyp(q.x - me.x, q.z - me.z); if (w > 4 && w < bd) { bd = w; bi = i; } } if (bi > 0) { this.kick('KeyS', r.i(...HUMAN.tap), pickK(m, angTo(me, s.p[bi].x, s.p[bi].z))); this.busyTill = now + 20; return; } }
    }
    this.toward(me, s.b.x + s.b.vx * 0.35, s.b.z + s.b.vz * 0.35, hyp(s.b.x - me.x, s.b.z - me.z) > 3);
  }
}

function newLog() { return { abTry: 0, want: null, passes: [], shotTry: [], crossTry: 0, headerPress: 0, tackles: [], switches: 0, prompts: 0, useTry: { shot: 0, dribble: 0, defense: 0, ultimate: 0 } }; }

/**
 * 같은 순간에서 갈라 본 슛의 값 (G-S7): 봇이 게이지를 누르기로 한 틱의 경기를 베껴, 같은 방향으로 hold 틱 누른 결과만 끝까지 본다. 봇은 붙은 상대가 있을 때만
 * 짧게 누르므로(want) 온 경기의 단계별 골 비율은 자리가 서로 다르다 — 갈라 보면 자리 · 수비 · 골키퍼가 같다. 결과 = 'goal' · 'gk' · 'body' · 'off' · 'lost'(차기 전).
 * 'goal' 은 다른 선수가 공을 갖기 전에 들어간 골. through = 뚫고 지나간 몸의 수.
 */
const FORK_HOLD = { perfect: GC, half: Math.round((TAP_TO + HALF_TO) / 2) + 1, tap: 6 };
function forkShot(json, k, hold) {
  const w = SIM.deserialize(json); const me = w.teams[0].ctrl; const a = worldOf(w, k); const R = { out: 'off', band: null, through: 0 }; let at = -1;
  for (let t = 1; t <= 420; t++) {
    const c = { ...NEUTRAL }; if (at < 0) { c.mx = Math.cos(a); c.mz = Math.sin(a); c.b = t <= hold; }
    SIM.step(w, [c]);
    for (const e of w.events) {
      if (at < 0) {
        if (e.type === 'shot' && e.by === me) { at = t; R.band = e.band; R.dist = e.dist; }
        else if ((e.type === 'possession' && w.players[e.player].team === 1) || e.type === 'loose') { R.out = 'lost'; return R; }
        continue;
      }
      if (e.type === 'shotThrough') R.through++;
      if (e.type === 'goal') { R.out = e.team === 0 ? 'goal' : 'off'; return R; }
      if (e.type === 'catch' || e.type === 'parry' || e.type === 'save') R.first = R.first || 'gk';
      if (e.type === 'ballBody') R.first = R.first || (w.players[e.victim].isGK ? 'gk' : 'body');
      if (e.type === 'kick' || e.type === 'possession') { const id = e.type === 'kick' ? e.by : e.player; R.out = R.first || (w.players[id].isGK ? 'gk' : w.players[id].team === 1 ? 'body' : 'off'); return R; }
    }
    if (at < 0 && t > hold + 90) { R.out = 'lost'; return R; }
    if (at >= 0 && t - at > 150) break;
  }
  R.out = R.first || 'off'; return R;
}

/** 한 경기. camera = 세 시점의 카메라를 함께 돌려 받을 동료가 화면 안인지 본다 */
function playMatch(r, { half = HALF, through = null, cams = null, home, away, idle = false, fork = false } = {}) {
  HANDS.reset();
  const m = newMatch(r, { half, home, away, cine: CINE }); const log = newLog(); const H = new Player(m, r, log, { through });
  const KH = m.core.mineGK ? keeperHand(m, HANDS, r, argOf('model') || 'plain') : null;       // 골키퍼를 내 손으로 모는 경기 (GROW_SPEC 5장): 골키퍼를 잡은 틱은 이 손이 맡는다
  const A = { spGoal: [0, 0], pass: [], poss: [[], []], own: [0, 0], play: 0, shots: [[], []], goals: [0, 0], crosses: [], specials: [{}, {}], sup: { n: 0, one: 0, two: 0, marked: 0, dist: 0, pickable: 0 }, cam: {}, def: { ticks: 0, avail: 0, now: 0, ki: 0, near: 0, nearAvail: 0 }, rob: { ticks: 0, why: {} }, time: { all: 0, cine: 0, stop: 0, slow: 0, tags: {} }, atk: { ticks: 0, avail: 0 }, winBack: [], lose: {}, denied: {}, saves: 0, gkFire: 0, taken: { pressedByAI: 0 }, fork: [], through: [0, 0], ab: [], perf: [0, 0], beat: [0, 0], last: 0 };
  const SW = STYLE ? styleWatch(1) : null;
  if (cams) for (const v of Object.keys(cams)) { cams[v].resync(m); A.cam[v] = { n: 0, intended: 0, any: 0, all: 0 }; }
  let seg = null; let pend = null; let oppSince = -1; let play = 0; let cause = null;
  const endSeg = () => { if (seg) A.poss[seg.team].push({ dur: play - seg.start, passes: seg.passes }); seg = null; };
  const done = (o) => { if (pend) { pend.out = o; A.pass.push(pend); pend = null; } };
  for (let n = 0; n < 60 * (half * 2 + (CINE ? 700 : 240)) && m.phase !== 'ended'; n++) {
    const ctrl0 = m.teams[0].ctrl; const had = m.players[ctrl0] && m.players[ctrl0].hasBall;
    const st0 = m.phase === 'play' && !m.cine; if (!idle && !(KH && KH())) H.tick();
    if (log.fork) { if (fork) { const json = SIM.serialize(m); const o = { dG: log.fork.dG, press: log.fork.press, ahead: log.fork.ahead }; for (const [b, h] of Object.entries(FORK_HOLD)) o[b] = forkShot(json, log.fork.k, h); A.fork.push(o); } log.fork = null; }
    const evs = tick(m); if (SETUP) SETUP.watch(m, evs); if (SW) SW.watch(m, evs);
    // 우리가 공을 잃게 한 사건 (우리 선수가 당한 것만). steal 은 possession 뒤에 나오므로 같은 틱의 사건을 먼저 훑는다
    for (const e of evs) { const w = lossCause(e, m); if (w && (!cause || cause.t !== play || CAUSE_RANK[w[0]] < CAUSE_RANK[cause.k])) cause = { k: w[0], why: w.join(':'), t: play }; }
    if (had && st0) {
      A.rob.ticks++;
      if (!m.players[ctrl0].hasBall && m.ball.mode !== 'held' && !evs.some((e) => (e.type === 'kick' || e.type === 'pass' || e.type === 'shot') && e.by === ctrl0)) { const w = cause && cause.t === play ? cause.why : null; if (w) A.rob.why[w] = (A.rob.why[w] || 0) + 1; else A.rob.other = (A.rob.other || 0) + 1; }
    }
    { const Q = A.time; Q.all++; if (m.cine) Q.cine++; else if (m.time.hitStop > 0) Q.stop++; else if (m.time.scale < 1) { Q.slow++; for (const z of m.time.slows) if (z.scale <= m.time.scale + 1e-6) Q.tags[z.tag] = (Q.tags[z.tag] || 0) + 1; } }
    if (cams && m.phase === 'play') for (const v of Object.keys(cams)) cams[v].sync(m, 1, { dt: 1 / 60 });
    for (const e of evs) {
      switch (e.type) {
        case 'pass': { const p = m.players[e.by]; if (pend) done('void'); const w = log.want; const human = p.team === 0 && p.id === ctrl0; const len = hyp(e.tx - e.x, e.tz - e.z);
          pend = { team: p.team, by: p.id, to: e.to, kind: e.kind, len, human, t: play }; if (human && w && w.by === e.by && m.tick - w.t < 60) { pend.want = w.to; pend.wd = w.d; pend.err = w.err; pend.press = w.press; pend.key = w.key; pend.lane = w.lane; log.want = null; }
          if (e.kind === 'cross') A.crosses.push({ team: p.team, human, t: play, met: null, long: human ? !!log.crossLong : null }); break; }
        case 'shot': { A.shots[e.team].push({ kind: e.kind, on: e.onTarget, band: e.band, human: e.by === ctrl0, dist: e.dist, by: e.by }); if (pend) done('void'); const c = A.crosses[A.crosses.length - 1]; if (c && c.team === e.team && AERIAL.has(e.kind) && play - c.t < 200 && !c.met) { c.met = e.kind; c.shot = A.shots[e.team][A.shots[e.team].length - 1]; } break; }
        case 'goal': A.goals[e.team]++; if (e.special) A.spGoal[e.team]++; done('void'); endSeg(); if (!e.special) { const c = A.shots[e.team][A.shots[e.team].length - 1]; if (c && !c.goal) c.goal = true; } break;
        case 'special': if (e.phase === 'cutin' || (e.phase === 'windup' && !m.cine)) { const p = m.players[e.by]; const o = A.specials[p.team]; const key = `${e.id}@${e.by}`; const mine = e.by === ctrl0 ? '사람 ' : p.team === 0 ? '동료 ' : ''; if (o._last !== key || play - (o._t || -999) > 200) { o[mine + e.kind] = (o[mine + e.kind] || 0) + 1; o._last = key; o._t = play; } } break;
        case 'ability': if (e.stage === 'end') A.ab.push({ id: e.id, team: m.players[e.by].team, hum: e.hum, grade: e.grade, ok: e.ok, by: e.by }); break;
        case 'tackle': if (e.perfect && e.result === 'clean') { if (e.by === ctrl0) A.perf[0]++; else if (e.victim === ctrl0) A.perf[1]++; } break;
        case 'beat': A.beat[0]++; if (e.real !== false) A.beat[1]++; break;
        case 'clock': if (e.kind === 'last') A.last++; break;
        case 'shotThrough': A.through[m.players[e.by].team]++; break;
        case 'specialDenied': if (m.players[e.by].team === 0) A.denied[e.reason] = (A.denied[e.reason] || 0) + 1; break;
        case 'possession': {
          const p = m.players[e.player]; const restart = e.how === 'kickoff' || e.how === 'drop';
          if (pend) { if (restart) done('void'); else if (p.team === pend.team) { if (p.id === pend.by) done('self'); else { if (seg && seg.team === p.team) seg.passes++; done(pend.want !== undefined && p.id !== pend.want ? 'mate' : 'ok'); } } else done(e.how === 'intercept' ? 'intercept' : 'opp'); }
          for (const t of log.tackles) if (t.out === null && m.simTick - t.st <= 100) t.out = p.team === 0 ? 'won' : p.id === t.c ? 'kept' : 'oppMate';
          if (restart) { endSeg(); seg = { team: p.team, start: play, passes: 0 }; oppSince = p.team === 1 ? play : -1; break; }
          if (!seg || seg.team !== p.team) {
            if (seg && seg.team === 0 && p.team === 1) { const how = cause && play - cause.t <= 120 ? cause.why : e.how; A.lose[how] = (A.lose[how] || 0) + 1; }
            if (p.team === 0 && oppSince >= 0) A.winBack.push(play - oppSince);
            oppSince = p.team === 1 ? play : -1; endSeg(); seg = { team: p.team, start: play, passes: 0 };
          }
          cause = null; break; }
        case 'save': case 'catch': case 'parry': if (m.players[e.gk] && m.players[e.gk].team === 0) { A.saves++; if (e.kind === 'special') A.gkFire++; } break;
        default: break;
      }
    }
    if (m.phase !== 'play') continue;
    play++;
    const b = m.ball; const own = (b.mode === 'owned' || b.mode === 'held') && b.owner >= 0 ? m.players[b.owner] : null; if (own) A.own[own.team]++;
    const me = m.players[m.teams[0].ctrl]; const h = m.teams[0].hint;
    if (own && own.team === 1 && !m.cine && me) { A.def.ticks++; const av = h && (h.s === 'spDefense' || h.dWhy === 'range'); if (av) A.def.avail++; if (h && h.s === 'spDefense') A.def.now++; if (hyp(own.x - me.x, own.z - me.z) <= 11) { A.def.near++; if (av) A.def.nearAvail++; } if (me.ki >= 1) A.def.ki++; }
    if (me && me.hasBall && !m.cine) { A.atk.ticks++; if (h && (h.s === 'spShot' || h.s === 'spDribble')) A.atk.avail++; }
    if (me && me.hasBall && !m.cine && play % 5 === 0) supportAt(m, me, A, cams);
  }
  endSeg(); A.play = play; A.log = log; A.score = m.score.slice(); if (SW) A.sty = SW.done(m); if (SETUP) A.extra = SETUP.done(m); return A;
}
/** 우리 선수가 공을 잃게 한 사건이면 [갈래, 이름], 아니면 null. 상대에게서 우리가 딴 공(자기 뺏기)은 까닭이 아니다 */
const CAUSE_RANK = { steal: 0, hit: 1, tackle: 2, loose: 3 };
function lossCause(e, m) {
  const ours = (id) => id >= 0 && m.players[id].team === 0;
  if (e.type === 'steal' && ours(e.from)) return ['steal', e.how];
  if (e.type === 'hit' && e.hadBall && ours(e.victim)) return ['hit', e.source];
  if (e.type === 'tackle' && e.result !== 'whiff' && ours(e.victim)) return ['tackle', e.result];
  if (e.type === 'loose' && e.cause === 'special' && ours(e.by)) return ['loose', 'special'];
  return null;
}
function supportAt(m, me, A, cams) {
  const S = A.sup; S.n++; let open = 0, near1 = 99, marked = 0, mates = 0, pickable = 0; const psiOpen = []; let intended = null, iv = -1; let score = -99;
  for (const q of m.players) {
    if (q.team !== 0 || q.id === me.id || q.isGK || DOWNS.has(q.state)) continue; mates++;
    const dx = q.x - me.x, dz = q.z - me.z, dd = hyp(dx, dz); near1 = Math.min(near1, dd);
    let lane = 99, mk = 99; for (const o of m.players) { if (o.team !== 1 || DOWNS.has(o.state)) continue; const u = clamp(((o.x - me.x) * dx + (o.z - me.z) * dz) / Math.max(0.01, dd * dd), 0, 1); if (u > 0.02) lane = Math.min(lane, hyp(me.x + dx * u - o.x, me.z + dz * u - o.z)); mk = Math.min(mk, hyp(o.x - q.x, o.z - q.z)); }
    if (mk < 2) marked++;
    const err = Math.abs(wrap(worldOf(m, pickK(m, Math.atan2(dz, dx))) - Math.atan2(dz, dx))) / DEG;
    if (lane >= 1.5 && dd <= 20 && dd >= 3 && err <= 55) { open++; psiOpen.push([q.id, Math.atan2(dz, dx)]); }
    const sc = Math.min(lane, 4) * 0.5 + dx * m.teams[0].dir * 0.05 - Math.abs(dd - 10) * 0.05; if (dd <= 24 && sc > score) { score = sc; intended = q; }
  }
  // 그 동료에게 가장 가까운 8방향을 누르면 그 방향에서 그 동료가 가장 가까운가
  for (const [id, a] of psiOpen) { const w = worldOf(m, pickK(m, a)); let bi = -1, be = 9; for (const q of m.players) { if (q.team !== 0 || q.id === me.id || q.isGK) continue; const e = Math.abs(wrap(w - Math.atan2(q.z - me.z, q.x - me.x))); if (e < be) { be = e; bi = q.id; } } if (bi === id) pickable++; }
  if (open >= 1) S.one++; if (open >= 2) S.two++; if (mates > 0 && marked === mates) S.marked++; if (pickable >= 1) S.pickable++; S.dist += near1;
  if (cams && intended) for (const v of Object.keys(cams)) {
    const c = cams[v].camera; const C = A.cam[v]; const vis = (q) => { const p = project(c, q.x, 0.9, q.z); return Math.abs(p[0]) <= 0.98 && p[1] <= 0.95 && p[1] >= -0.98 && p[2] < 1; };
    const ms = m.players.filter((q) => q.team === 0 && q.id !== me.id && !q.isGK); const seen = ms.filter(vis).length; C.n++; if (vis(intended)) C.intended++; if (seen >= 1) C.any++; if (seen === ms.length) C.all++;
  }
}
/** three 의 행렬 그대로 화면 좌표 [-1, 1] */
function project(cam, x, y, z) { const e = cam.matrixWorldInverse.elements, p = cam.projectionMatrix.elements; const vx = e[0] * x + e[4] * y + e[8] * z + e[12], vy = e[1] * x + e[5] * y + e[9] * z + e[13], vz = e[2] * x + e[6] * y + e[10] * z + e[14]; const w = p[3] * vx + p[7] * vy + p[11] * vz + p[15]; return w <= 0 ? [9, 9, 9] : [(p[0] * vx + p[4] * vy + p[8] * vz + p[12]) / w, (p[1] * vx + p[5] * vy + p[9] * vz + p[13]) / w, (p[2] * vx + p[6] * vy + p[10] * vz + p[14]) / w]; }

function sumMatches(L) {
  const all = L.flatMap((a) => a.pass).filter((p) => p.out !== 'void'); const hp = all.filter((p) => p.human && p.want !== undefined); const isShort = (p) => (p.kind === 'ground' || p.kind === 'firm') && p.wd < 14; const rate = (a, o) => pc(a.filter((p) => o.includes(p.out)).length, a.length);
  const mins = L.reduce((a, x) => a + x.play, 0) / 3600; const shots = L.flatMap((a) => a.shots[0]); const os = L.flatMap((a) => a.shots[1]); const pos = L.flatMap((a) => a.poss[0]); const long = pos.filter((p) => p.dur >= 60); const cr = L.flatMap((a) => a.crosses).filter((c) => c.team === 0); const tk = L.flatMap((a) => a.log.tackles);
  const sp = (t) => L.reduce((o, a) => { for (const [k, v] of Object.entries(a.specials[t])) if (k[0] !== '_') o[k] = (o[k] || 0) + v; return o; }, {}); const sumK = (f) => L.reduce((o, a) => { for (const [k, v] of Object.entries(f(a))) o[k] = (o[k] || 0) + v; return o; }, {});
  const own = [0, 1].map((t) => L.reduce((a, x) => a + x.own[t], 0)); const by = (arr, f) => { const o = {}; for (const p of arr) { const k = f(p); if (!o[k]) o[k] = []; o[k].push(p); } return Object.fromEntries(Object.entries(o).map(([k, v]) => [k, { n: v.length, meant: rate(v, ['ok']), team: rate(v, ['ok', 'mate']), opp: rate(v, ['opp', 'intercept']) }])); };
  const won = (f) => { const a = tk.filter(f); return { n: a.length, won: pc(a.filter((t) => t.out === 'won').length, a.length), kept: pc(a.filter((t) => t.out === null || t.out === 'kept').length, a.length), oppMate: pc(a.filter((t) => t.out === 'oppMate').length, a.length) }; };
  return {
    matches: L.length, minutes: mins, points: pc(L.reduce((a, x) => a + (x.score[0] > x.score[1] ? 1 : x.score[0] === x.score[1] ? 0.5 : 0), 0), L.length), scores: L.map((x) => x.score.join(':')), turn: (pos.length + L.flatMap((a) => a.poss[1]).length) / mins,
    rob: { minutes: L.reduce((a, x) => a + x.rob.ticks, 0) / 3600, why: sumK((a) => a.rob.why), other: L.reduce((a, x) => a + (x.rob.other || 0), 0) }, time: { ...['all', 'cine', 'stop', 'slow'].reduce((o, k) => { o[k] = L.reduce((a, x) => a + x.time[k], 0) / 60 / L.length; return o; }, {}), tags: sumK((a) => a.time.tags) },
    finish: shots.filter((s) => AERIAL.has(s.kind)).reduce((o, s) => { const z = o[s.kind] || (o[s.kind] = { n: 0, goal: 0 }); z.n++; if (s.goal) z.goal++; return o; }, {}), crossHold: Object.fromEntries([['짧게', false], ['길게', true]].map(([k, l]) => { const a = cr.filter((c) => c.human && c.long === l); return [k, { n: a.length, met: pc(a.filter((c) => c.met).length, a.length), goal: a.filter((c) => c.shot && c.shot.goal).length }]; })), byKey: by(hp, (p) => p.key.slice(3)), aimedS: pc(hp.filter((p) => p.key === 'KeyS' && p.to === p.want).length, hp.filter((p) => p.key === 'KeyS').length), aimedN: hp.filter((p) => p.key === 'KeyS').length, defNear: pc(L.reduce((a, x) => a + x.def.near, 0), L.reduce((a, x) => a + x.def.ticks, 0)), defNearAvail: pc(L.reduce((a, x) => a + x.def.nearAvail, 0), L.reduce((a, x) => a + x.def.ticks, 0)),
    human: { n: hp.length, meant: rate(hp, ['ok']), team: rate(hp, ['ok', 'mate']), opp: rate(hp, ['opp', 'intercept']), self: rate(hp, ['self']) }, short: { n: hp.filter(isShort).length, meant: rate(hp.filter(isShort), ['ok']), team: rate(hp.filter(isShort), ['ok', 'mate']) }, aimedRight: pc(hp.filter((p) => p.to === p.want).length, hp.length),
    byKind: by(hp, (p) => p.kind), byErr: by(hp.filter(isShort), (p) => (p.err < 8 ? '0–8°' : p.err < 16 ? '8–16°' : p.err < 23 ? '16–23°' : p.err < 35 ? '23–35°' : '35°+')), byPress: by(hp.filter(isShort), (p) => (p.press < 2 ? '<2 m' : p.press < 4 ? '2–4 m' : '4 m+')), byDist: by(hp.filter(isShort), (p) => (p.wd < 8 ? '4–8 m' : p.wd < 11 ? '8–11 m' : '11–14 m')),
    byLane: by(hp.filter(isShort), (p) => (p.lane < 1 ? '0–1 m' : p.lane < 2 ? '1–2 m' : '2 m+')), byPick: by(hp.filter(isShort), (p) => (p.to === p.want ? '뜻한 동료로 감' : '다른 동료로 감')),
    mate: rate(all.filter((p) => p.team === 0 && !p.human), ['ok', 'mate']), ai: rate(all.filter((p) => p.team === 1), ['ok', 'mate']), aiN: all.filter((p) => p.team === 1).length,
    passPerPoss: mean(pos.map((p) => p.passes)), three: pc(pos.filter((p) => p.passes >= 3).length, pos.length), threeLong: pc(long.filter((p) => p.passes >= 3).length, long.length), possN: pos.length, possSec: quant(pos.map((p) => p.dur / 60), 0.5), possSecOpp: quant(L.flatMap((a) => a.poss[1]).map((p) => p.dur / 60), 0.5), aiThree: pc(L.flatMap((a) => a.poss[1]).filter((p) => p.passes >= 3).length, L.flatMap((a) => a.poss[1]).length), possession: pc(own[0], own[0] + own[1]),
    shotsPer: shots.length / L.length, onPer: shots.filter((s) => s.on).length / L.length, shotBands: shots.filter((s) => s.human).reduce((o, s) => { o[s.band || s.kind] = (o[s.band || s.kind] || 0) + 1; return o; }, {}), shotGoalByBand: shots.filter((s) => s.human && s.goal).reduce((o, s) => { o[s.band || s.kind] = (o[s.band || s.kind] || 0) + 1; return o; }, {}), shotTry: L.reduce((a, x) => a + x.log.shotTry.length, 0) / L.length, humanShots: shots.filter((s) => s.human).length / L.length, oppShots: os.length / L.length, oppOn: os.filter((s) => s.on).length / L.length,
    goals: [0, 1].map((t) => L.reduce((a, x) => a + x.goals[t], 0) / L.length), crosses: cr.length / L.length, crossMet: pc(cr.filter((c) => c.met).length, cr.length), crossN: cr.length,
    tackle: won(() => true), tackleA: won((t) => t.key === 'A'), tackleD: won((t) => t.key === 'D'), tackleAimed: won((t) => t.d <= 2 && t.err <= 30), tackleFront: won((t) => t.side <= 60), tackleSide: won((t) => t.side > 60 && t.side <= 120), tackleBack: won((t) => t.side > 120), tackleProt: won((t) => t.protect), tacklePerMin: tk.length / mins, winBack: quant(L.flatMap((a) => a.winBack).map((x) => x / 60), 0.5), winBack90: quant(L.flatMap((a) => a.winBack).map((x) => x / 60), 0.9),
    lose: sumK((a) => a.lose), specials: [sp(0), sp(1)], specialTry: sumK((a) => a.log.useTry), denied: sumK((a) => a.denied), defAvail: pc(L.reduce((a, x) => a + x.def.avail, 0), L.reduce((a, x) => a + x.def.ticks, 0)), defNow: pc(L.reduce((a, x) => a + x.def.now, 0), L.reduce((a, x) => a + x.def.ticks, 0)), defKi: pc(L.reduce((a, x) => a + x.def.ki, 0), L.reduce((a, x) => a + x.def.ticks, 0)), atkAvail: pc(L.reduce((a, x) => a + x.atk.avail, 0), L.reduce((a, x) => a + x.atk.ticks, 0)), prompts: L.reduce((a, x) => a + x.log.prompts, 0) / L.length, gkFire: L.reduce((a, x) => a + x.gkFire, 0) / L.length, headerPress: L.reduce((a, x) => a + x.log.headerPress, 0),
    sup: (() => { const q = L.reduce((o, a) => { for (const k of Object.keys(o)) o[k] += a.sup[k]; return o; }, { n: 0, one: 0, two: 0, marked: 0, dist: 0, pickable: 0 }); return { n: q.n, one: pc(q.one, q.n), two: pc(q.two, q.n), marked: pc(q.marked, q.n), pickable: pc(q.pickable, q.n), dist: q.dist / q.n }; })(),
  };
}
function printMatch(s) {
  const kv = (o, f) => Object.entries(o).sort().map(([k, v]) => `${k} ${f ? f(v) : v}`).join(' · ');
  say(`    사람 패스 ${s.human.n}번: 뜻한 동료가 잡음 ${f1(s.human.meant)}% · 우리 편이 잡음 ${f1(s.human.team)}% · 상대에게 ${f1(s.human.opp)}% · 뜻한 동료를 게임이 골라 줌 ${f1(s.aimedRight)}% (S 만 ${f1(s.aimedS)}%, n ${s.aimedN}) · 승점률 ${f1(s.points)}% (${s.scores.join(' ')})`);
  say(`    짧은 땅볼(14 m 미만) ${s.short.n}번: 뜻한 동료 ${f1(s.short.meant)}% · 우리 편 ${f1(s.short.team)}%   (비교: 우리 AI 동료의 패스 ${f1(s.mate)}% · 상대 AI ${f1(s.ai)}%)`);
  const row = (v) => `뜻한 ${f1(v.meant)}% 우리 ${f1(v.team)}% (n ${v.n})`; say(`      종류: ${kv(s.byKind, row)}`); say(`      누른 단추: ${kv(s.byKey, row)}`); say(`      방향 어긋남: ${kv(s.byErr, row)}`); say(`      압박: ${kv(s.byPress, row)}`); say(`      거리: ${kv(s.byDist, row)}`); say(`      길과 상대 사이: ${kv(s.byLane, row)}`); say(`      게임이 고른 동료: ${kv(s.byPick, row)}`);
  say(`    소유 ${s.possN}번: 패스 ${f1(s.passPerPoss)}번/소유 · 3번 이상 이어짐 ${f1(s.three)}% (1초 넘는 소유만 ${f1(s.threeLong)}%, 상대 AI ${f1(s.aiThree)}%) · 지속 p50 ${f1(s.possSec)}초 (상대 ${f1(s.possSecOpp)}초) · 점유 ${f1(s.possession)}%`);
  say(`    경기당(전후반 ${(s.minutes / s.matches).toFixed(1)}분): 슛 ${f1(s.shotsPer)} (사람 ${f1(s.humanShots)}, 시도 ${f1(s.shotTry)}) 유효 ${f1(s.onPer)} · 상대 슛 ${f1(s.oppShots)} 유효 ${f1(s.oppOn)} · 골 ${f1(s.goals[0])} : ${f1(s.goals[1])} · 사람 슛 단계 ${kv(s.shotBands)} → 골 ${kv(s.shotGoalByBand)}`);
  say(`    크로스 ${f1(s.crosses)}번/경기, 헤딩 · 발리로 이어짐 ${f1(s.crossMet)}% (n ${s.crossN}) · 사람이 올린 것 ${kv(s.crossHold, (v) => `이어짐 ${f1(v.met)}% 골 ${v.goal} (n ${v.n})`)} · 공중 마무리 ${finishText(s.finish)}`);
  const tr = (t) => `따냄 ${f1(t.won)}% 그대로 ${f1(t.kept)}% 다른 상대에게 ${f1(t.oppMate)}% (n ${t.n})`;
  say(`    태클 ${f1(s.tacklePerMin)}번/분: 모두 ${tr(s.tackle)} · 슬라이딩 ${tr(s.tackleA)} · 타격 ${tr(s.tackleD)}`); say(`      2 m · 30° 안 ${tr(s.tackleAimed)} · 앞 ${tr(s.tackleFront)} · 옆 ${tr(s.tackleSide)} · 뒤 ${tr(s.tackleBack)} · 받기 보호 중 ${tr(s.tackleProt)}`);
  say(`      공 되찾기까지 p50 ${f1(s.winBack)}초 p90 ${f1(s.winBack90)}초 · 소유 바뀜 ${f1(s.turn)}/분 · 우리가 잃은 까닭 ${kv(s.lose)}`);
  { const k = Object.values(s.rob.why).reduce((a, b) => a + b, 0); const sp = Object.entries(s.rob.why).filter(([w]) => /special/.test(w)).reduce((a, [, v]) => a + v, 0); say(`    사람이 몰다가 뺏김 ${k}번 / 모는 시간 ${f1(s.rob.minutes)}분 = 1분에 ${(k / s.rob.minutes).toFixed(2)}번 (그 가운데 필살기 ${(sp / s.rob.minutes).toFixed(2)}) · 까닭 ${kv(s.rob.why)} · 그 밖에 놓침 ${s.rob.other}`); }
  { const T = s.time; say(`    시간 몫: 한 판 ${f1(T.all)}초 가운데 컷인 ${f1(T.cine)} · 정지 ${f1(T.stop)} · 느린 화면 ${f1(T.slow)}초 = ${f1(pc(T.cine + T.stop + T.slow, T.all))}%${CINE ? '' : ' (컷인 끔)'} · 느린 화면의 이름(틱 합) ${kv(T.tags)}`); }
  say(`    필살기: 우리 ${kv(s.specials[0])} · 상대 ${kv(s.specials[1])} (${s.matches}경기 합) · 사람이 안내를 보고 누른 것 ${kv(s.specialTry)} · 수비 시간 중 수비 필살기를 쓸 수 있는 몫 ${f1(s.defAvail)}% (거리까지 맞는 몫 ${f1(s.defNow)}%, 상대가 11 m 안인 시간 ${f1(s.defNear)}%, 둘 다 ${f1(s.defNearAvail)}%) · 공 가진 동안 슛/돌파 필살기 ${f1(s.atkAvail)}% · 거절 ${kv(s.denied)} · 세이브 고리 ${f1(s.prompts)}번/경기`);
  say(`    받아 줄 동료(공 가진 동안 ${s.sup.n}번 봄): 열린 동료 1명 이상 ${f1(s.sup.one)}% · 2명 이상 ${f1(s.sup.two)}% · 8방향으로 고를 수 있는 열린 동료 ${f1(s.sup.pickable)}% · 가장 가까운 동료 ${f1(s.sup.dist)} m · 모두 붙잡힘 ${f1(s.sup.marked)}%`);
}
function secMATCH() {
  const S = {}; OUT.sections.MATCH = S; const n = Math.max(4, Math.round(60 * SCALE));
  head(`MATCH — 온 경기 ${n}판 (전후반 ${HALF}초${CINE ? ' · 컷인 켬' : ''}${BOTW ? ' · 스루 · 로빙을 자주 누르는 봇' : ''}), 사람 대신 = 팀 0, 상대 AI ${DIFF}`);
  const L = []; for (let i = 0; i < n; i++) L.push(playMatch(nextRng(), { fork: FORK })); S.all = sumMatches(L); S.per = L.map(perMatch); printMatch(S.all); if (SETUP) { S.extra = L.map((a) => a.extra); SETUP.report(S.extra); } if (WEAR) abilGates(S, L); save();
  if (BOTW && DIFF === 'normal') for (const [id, kind, nm, need] of [['G-M10', 'through', '스루', 60], ['G-M10b', 'lob', '로빙', 55]]) { const v = S.all.byKind[kind]; gate(id, `온 경기 ${nm}를 우리 편이 받음 (목표 ${need + 15})`, v ? v.team : NaN, need, '>=', v ? v.n : 0); }
  if (LONG_COND) longGates(S.per);
  else if (!BASE_COND) say('    조건을 바꿔 돌렸다: MATCH 관문(보통 · 전후반 60초)은 판정하지 않는다');
  if (!BASE_COND) return;
  // 패스를 누른 뒤 손을 바로 떼는 사람 · 오래 누르는 사람
  S.through = []; const n2 = Math.max(4, Math.round(30 * SCALE));
  for (const th of [0, 20, 40]) { const q = []; for (let i = 0; i < n2; i++) q.push(playMatch(nextRng(), { through: th })); const s = sumMatches(q); s.key = th; S.through.push(s); say(`    패스 뒤 ${String(th).padStart(2)}틱 더 누르는 사람(${n2}판): 짧은 패스 뜻한 동료 ${f1(s.short.meant)}% · 우리 편 ${f1(s.short.team)}% (n ${s.short.n}) · 3번 이상 ${f1(s.three)}% · 점유 ${f1(s.possession)}% · 골 ${f1(s.goals[0])} : ${f1(s.goals[1])}`); }
  const a = S.all;
  const G = (id, what, v, need, dir, n, want) => gate(id, what, v, need, dir, n, false, want === undefined ? null : want);
  G('G-M1', '온 경기 사람의 짧은 패스가 우리 편에게', a.short.team, 85, '>=', a.short.n); G('G-M1b', '온 경기 사람의 짧은 패스를 뜻한 동료가 잡음', a.short.meant, 70, '>=', a.short.n, 75); G('G-P4', '온 경기에서 뜻한 동료를 게임이 골라 줌', a.aimedRight, 82, '>=', a.human.n);
  G('G-M2', '3번 이상 이어진 소유(1초 넘는 소유)', a.threeLong, 24, '>=', a.possN, 30); G('G-M3', '2 m · 30° 안에서 누른 태클이 공을 따냄', a.tackleAimed.won, 60, '>=', a.tackleAimed.n);
  G('G-M4', '공 되찾기까지 가운데 값(초)', a.winBack, 4, '<=', a.matches); G('G-M5', '수비 시간 중 수비 필살기를 쓸 수 있는 몫(거리 때문인 거부는 셈)', a.defAvail, 20, '>=', a.matches, 25); save();
}
/** 판마다 남기는 날 값 (--json 의 sections.MATCH.per). 여러 씨앗의 파일을 --pool 로 모아 관문을 다시 판정한다 */
function perMatch(a) {
  const bands = {}; for (const x of a.shots[0]) if (x.human && x.band) { const z = bands[x.band] || (bands[x.band] = [0, 0]); z[0]++; if (x.goal) z[1]++; }
  return { score: a.score, goals: a.goals, play: a.play, rob: a.rob.ticks, why: a.rob.why, poss: [a.poss[0].length, a.poss[1].length], time: { all: a.time.all, cine: a.time.cine, stop: a.time.stop, slow: a.time.slow }, bands, through: a.through, spGoal: a.spGoal, foe: a.shots[1].map((x) => [x.band || x.kind, +x.dist.toFixed(1), x.goal ? 1 : 0]), fork: a.fork.map((o) => ({ dG: +o.dG.toFixed(1), press: +Math.min(99, o.press).toFixed(1), ...Object.fromEntries(Object.keys(FORK_HOLD).map((k) => [k, o[k].out])) })), shots: [a.shots[0].length, a.shots[1].length], human: a.shots[0].filter((x) => x.human).length, perf: a.perf, beat: a.beat, last: a.last, ...(a.sty ? { sty: a.sty } : null) };
}
const FORK_NAME = { perfect: '퍼펙트', half: '반', tap: '톡' };
/** 긴 조건의 관문을 판마다의 날 값에서 판정한다 (한 번 돌린 것 · 모은 것 같은 식) */
function poolStats(P) {
  const sum = (f) => P.reduce((a, x) => a + f(x), 0); const why = P.reduce((o, x) => { for (const [k, v] of Object.entries(x.why)) o[k] = (o[k] || 0) + v; return o; }, {});
  const share = P.map((x) => pc(x.time.cine + x.time.stop + x.time.slow, x.time.all)); const F = P.flatMap((x) => x.fork || []);
  const bands = P.reduce((o, x) => { for (const [k, v] of Object.entries(x.bands || {})) { const z = o[k] || (o[k] = [0, 0]); z[0] += v[0]; z[1] += v[1]; } return o; }, {});
  const foe = P.flatMap((x) => x.foe || []).reduce((o, x) => { const z = o[x[0]] || (o[x[0]] = [0, 0, 0]); z[0]++; z[1] += x[2]; z[2] += x[1]; return o; }, {});
  const val = (L, k) => pc(L.filter((o) => o[k] === 'goal').length, L.length); const split = (k) => F.reduce((o, x) => { o[x[k]] = (o[x[k]] || 0) + 1; return o; }, {});
  return { matches: P.length, points: pc(sum((x) => (x.score[0] > x.score[1] ? 1 : x.score[0] === x.score[1] ? 0.5 : 0)), P.length), goals: [0, 1].map((t) => sum((x) => x.goals[t]) / P.length), turn: sum((x) => x.poss[0] + x.poss[1]) / (sum((x) => x.play) / 3600),
    rob: { minutes: sum((x) => x.rob) / 3600, why }, share: pc(sum((x) => x.time.cine + x.time.stop + x.time.slow), sum((x) => x.time.all)), share90: quant(share, 0.9), shareMax: Math.max(...share), bands, foe, spGoal: [0, 1].map((t) => sum((x) => (x.spGoal ? x.spGoal[t] : 0)) / P.length), through: [0, 1].map((t) => sum((x) => (x.through ? x.through[t] : 0)) / P.length),
    fork: { n: F.length, val: Object.fromEntries(Object.keys(FORK_HOLD).map((k) => [k, val(F, k)])), near: Object.fromEntries(Object.keys(FORK_HOLD).map((k) => [k, val(F.filter((o) => o.press < 2), k)])), out: Object.fromEntries(Object.keys(FORK_HOLD).map((k) => [k, split(k)])) } };
}
function printPool(q) {
  const T = Object.entries(q.bands).map(([k, v]) => `${k} ${f1(pc(v[1], v[0]))}% (n ${v[0]})`).join(' · ');
  say(`    [${q.matches}판] 승점률 ${f1(q.points)}% · 골 ${f1(q.goals[0])} : ${f1(q.goals[1])} · 온 경기 사람 슛의 단계별 골 ${T} · 수비를 뚫은 퍼펙트 슛 ${f1(q.through[0])} : ${f1(q.through[1])}번/경기`);
  if (q.fork.n) say(`    같은 순간에서 갈라 본 슛 ${q.fork.n}번: ${Object.keys(FORK_HOLD).map((k) => `${FORK_NAME[k]}(${FORK_HOLD[k]}틱) 골 ${f1(q.fork.val[k])}% · 상대가 2 m 안이면 ${f1(q.fork.near[k])}% [${Object.entries(q.fork.out[k]).sort().map(([a, v]) => `${a} ${v}`).join(' ')}]`).join(' / ')}`);
  say(`    컴퓨터의 슛 (경기당 · 평균 거리 · 골): ${Object.entries(q.foe).sort((a, b) => b[1][0] - a[1][0]).map(([k, v]) => `${k} ${f1(v[0] / q.matches)} · ${f1(v[2] / v[0])} m · ${f1(pc(v[1], v[0]))}%`).join(' | ')} · 필살 골 ${f1(q.spGoal[0])} : ${f1(q.spGoal[1])}`);
  say(`    컷인 · 정지 · 느린 화면의 몫: 평균 ${f1(q.share)}% · 판마다 90% 값 ${f1(q.share90)}% · 가장 큰 판 ${f1(q.shareMax)}%`);
}
/** 전후반 120초 · 컷인 켬 (명세 3.1): 모는 1분당 뺏긴 횟수는 난이도마다, 나머지는 보통에서만 */
const ROB_MAX = { easy: 3.4, normal: 3.4, hard: 7.5, legend: 10.9 }; const TREE_TURN = 12.7;      // TREE_TURN = 이 도구로 잰 PLAY3 전 트리의 두 팀 소유 수/분
function longGates(P) {
  const a = poolStats(P); printPool(a);
  const G = (id, what, v, need, dir, n, want) => gate(id, what, v, need, dir, n, false, want === undefined ? null : want); const w = Object.entries(a.rob.why);
  G('G-M7', `사람이 모는 1분당 뺏긴 횟수 (${DIFF})`, w.reduce((x, [, v]) => x + v, 0) / a.rob.minutes, ROB_MAX[DIFF], '<=', a.matches);
  if (DIFF !== 'normal') return;
  G('G-M8', '그 가운데 상대 필살기에 뺏긴 횟수', w.filter(([k]) => /special/.test(k)).reduce((x, [, v]) => x + v, 0) / a.rob.minutes, 0.4, '<=', a.matches);
  G('G-M6', '사람 봇의 승점률 (200판 넘게 모아 판정한다)', a.points, [40, 82], 'in', a.matches, [45, 70]); G('G-M6h', '경기당 사람 팀의 골', a.goals[0], [2, 4.5], 'in', a.matches); G('G-M6c', '경기당 컴퓨터의 골', a.goals[1], [1.5, 3.5], 'in', a.matches);
  G('G-M9', '두 팀 소유 수/분', a.turn, TREE_TURN + 1.5, '<=', a.matches); G('F12', '컷인 · 정지 · 느린 화면의 시간 몫', a.share, 23, '<=', a.matches, 20);
  G('F12p', '컷인 · 정지 · 느린 화면의 시간 몫, 판마다의 90% 값', a.share90, null, '<=', a.matches, 26);
  if (a.fork.n) G('G-S7', '온 경기의 같은 순간에서 퍼펙트 슛의 골 비율 ÷ 반 누름의 골 비율', a.fork.val.perfect / Math.max(0.01, a.fork.val.half), 1.4, '>=', a.fork.n);
  // 실제로 찬 슛의 비율은 고른 자리가 섞이고 반 누름이 적어, 반 누름이 200번 모였을 때만 판정한다
  const [bp, bh] = [a.bands.perfect || [0, 0], a.bands.half || [0, 0]]; const ob = pc(bp[1], bp[0]) / Math.max(0.01, pc(bh[1], bh[0]));
  G('G-S7b', `온 경기에서 실제로 찬 퍼펙트 슛의 골 비율 ÷ 반 단계 슛의 골 비율${bh[0] < 200 ? ' (반 단계 200번이 안 되어 값만)' : ''}`, ob, bh[0] < 200 ? null : 1.4, '>=', bp[0] + bh[0], bh[0] < 200 ? 1.4 : undefined);
}
/** 기술을 고른 사람의 온 경기: 드리블 기술의 성공은 경기마다 1–4번, 완벽은 그 절반까지 (SHOP_SPEC 10.4) */
const TRICKS = ['ab_phantom', 'ab_step', 'ab_burst', 'ab_roulette'];
function abilGates(S, L) {
  const all = L.flatMap((a) => a.ab), mine = all.filter((e) => e.hum && TRICKS.includes(e.id)), won = mine.filter((e) => e.ok), n = L.length; const by = {};
  for (const e of all) { const k = `${e.hum ? '사람' : e.team ? '상대' : '동료'} ${e.id}`; const q = by[k] || (by[k] = { n: 0, ok: 0, perfect: 0, good: 0, plain: 0 }); q.n++; if (e.ok) q.ok++; if (e.grade) q[e.grade]++; }
  S.ability = { by, perMatch: won.length / n, perfect: pc(won.filter((e) => e.grade === 'perfect').length, won.length) };
  for (const [k, q] of Object.entries(by)) say(`    ${k}: 경기마다 ${f1(q.n / n)}번, 성공 ${f1(q.ok / n)}번${q.perfect + q.good + q.plain ? ` (완벽 ${q.perfect} · 좋음 ${q.good} · 보통 ${q.plain})` : ''}`);
  const run = mine.filter((e) => e.id === 'ab_burst'); if (run.length >= 30) gate('G-AB4', '온 경기에서 치고 달리기의 공을 다시 잡은 몫', pc(run.filter((e) => e.ok).length, run.length), 60, '>=', run.length);
  if (WEAR.mine && mine.length) { gate('G-AB2', '드리블 기술의 성공 (경기마다)', won.length / n, [1, 4], 'in', n); if (!run.length) gate('G-AB3', '성공 가운데 완벽의 몫', S.ability.perfect, 50, '<=', won.length); }
}

/** ABIL 의 자리: 내 공격수가 공을 몰고, 수비 하나가 마주 오거나(run 이면 옆 · 뒤에서 쫓거나), 뒤에 둘, 멀리 하나 */
function abilStage(r, c, run) {
  const m = SIM.createMatch({ ...c, seed: r.i(1, 2 ** 30), headless: true, debug: true, humans: [{ team: 0, device: 'kb' }], controlScheme: 'football', options: { ...c.options, mySlot: 4, autoSwitch: 'off' } });
  for (let i = 0; i < 2000 && m.phase !== 'play'; i++) SIM.step(m, [NEUTRAL]);
  const x = r.f(-6, 5), z = r.f(-5, 5), d = run ? r.f(2.8, 4.5) : r.f(6, 9), a = run ? r.f(1.2, 2.6) * (r.chance(0.5) ? 1 : -1) : r.f(-0.25, 0.25), aG = Math.atan2(-z, FL - x);
  stage(m, [[4, x, z, aG], [7, x + Math.cos(aG + a) * d, z + Math.sin(aG + a) * d, run ? aG : aG + Math.PI], [6, Math.min(FL - 4, x + d + r.f(5, 8)), clamp(z - r.f(3, 7), -FW + 1, FW - 1), Math.PI], [8, Math.min(FL - 4, x + d + r.f(5, 8)), clamp(z + r.f(3, 7), -FW + 1, FW - 1), Math.PI], [9, x - 9, -z, 0],
    [0, -FL + 1.2, 0, 0], [5, FL - 1.2, 0, Math.PI], [1, x - 8, 0, 0], [2, clamp(x - 2, -FL + 2, FL - 2), clamp(z + 9, -FW + 1, FW - 1), 0], [3, clamp(x - 2, -FL + 2, FL - 2), clamp(z - 9, -FW + 1, FW - 1), 0]], 4, 4);
  m.core.pl[4].abCd = 0;
  return m;
}

/**
 * 드리블 기술을 진짜 AI 수비 앞에서 (10.2 의 S). 내 공격수가 공을 몰고 골문 쪽으로 가고, 수비 하나가 6–9 m 앞에서 다가온다. 뒤에 둘, 멀리 하나. 사람 대신이 늘 하던 대로 뛰다가
 * 단추에 기술 이름이 뜨고 상대가 가까워 보이면 회피 단추를 누른다. id 가 없으면 같은 장면을 기술 없이 (견줄 것).
 */
async function abilTrial(r, cfg, id, lv) {
  HANDS.reset();
  const c = JSON.parse(JSON.stringify(cfg)); c.home.lineup[4].abil = id ? [[id, lv]] : undefined; if (!id) delete c.home.lineup[4].abil;
  const m = abilStage(r, c, id === 'ab_burst');                                        // 치고 달리기는 앞이 빈 자리의 기술: 수비가 옆이나 뒤에서 따라붙는다
  const log = newLog(), H = new Player(m, r, log, {}); H.patience = 300; H.readyAt = 0; H.always = true; HANDS.stick(pickK(m, Math.atan2(-m.players[4].z, FL - m.players[4].x)));
  const R = { grade: '', ok: false, used: false, label: false, end: '', keep: false }; let done = -1;
  for (let t = 0; t < 330; t++) {
    H.patience = 300; H.tick(); const evs = tick(m);
    if (m.teams[0].hint.c === 'ab') R.label = true;
    for (const e of evs) { if (e.type === 'ability' && e.by === 4 && e.stage === 'end' && !R.used) { R.used = true; R.grade = e.grade; R.ok = e.ok; done = t; } if (e.type === 'goal') R.end = e.team === 0 ? 'goal' : 'lost'; if ((e.type === 'pass' || e.type === 'shot') && e.by === 4 && !R.used) R.end = R.end || e.type; }
    if (!m.players[4].hasBall && m.ball.mode === 'owned' && m.players[m.ball.owner].team === 1) { R.end = R.end || 'lost'; }
    if (R.end && !R.used) break;
    if (R.used && t - done >= 60) break;
    if (m.phase !== 'play') break;
  }
  const o = m.ball.mode === 'owned' ? m.players[m.ball.owner] : null; R.keep = !!R.end && R.end !== 'lost' ? true : o ? o.team === 0 : m.ball.lastTouchTeam === 0;
  return R;
}
/**
 * 바뀐 단추를 늘 누르는 사람이 손해를 보지 않는가 (G-AB5 · G-AB6). 같은 씨앗의 같은 장면을 기술과 함께, 기술 없이 뛰고 1.5초 뒤 우리 공인가 · 6초 안에 골이 났는가를 견준다.
 * run = 수비가 옆 · 뒤에서 쫓아온다, 아니면 앞에서 마주 온다.
 */
async function abilPair(seed, cfg, id, run) {
  HANDS.reset(); const r = rngOf(seed);
  const c = JSON.parse(JSON.stringify(cfg)); delete c.home.lineup[4].abil; if (id) c.home.lineup[4].abil = [[id, 1]];
  const m = abilStage(r, c, run); const H = new Player(m, r, newLog(), {}); H.readyAt = 0; H.always = true; HANDS.stick(pickK(m, Math.atan2(-m.players[4].z, FL - m.players[4].x)));
  const R = { used: false, keep: false, goal: false };
  for (let t = 0; t <= 360; t++) {
    H.tick(); const evs = tick(m);
    for (const e of evs) { if (e.type === 'ability' && e.hum && e.stage === 'end' && e.id === id) R.used = true; if (e.type === 'goal' && e.team === 0) { R.goal = true; if (t < 90) R.keep = true; } }
    if (t === 90) { const o = m.ball.mode === 'owned' || m.ball.mode === 'held' ? m.players[m.ball.owner].team : m.ball.lastTouchTeam; R.keep = R.keep || o === 0; }
    if (m.phase !== 'play') break;
  }
  return R;
}
/**
 * 같은 누름, 다른 단추 (G-AB7): 기술이 나가는 그 틱까지 똑같은 경기를 두 번 뛴다. 한 번은 기술, 한 번은 (누르는 순간 기술을 빼서) 오늘의 보통 스핀. 누른 뒤 0.9초는 둘 다 골문 쪽으로
 * 계속 달리고(치고 달리기는 스틱을 그대로 둔다: 공을 따라 달린다) 그 뒤는 하던 대로. lost = 누른 뒤 1.5초 안에 상대가 공을 만짐, goal = 누른 뒤 6초 안의 골.
 */
async function abilVersus(seed, cfg, id, spin) {
  HANDS.reset(); const r = rngOf(seed), run = id === 'ab_burst';
  const c = JSON.parse(JSON.stringify(cfg)); c.home.lineup[4].abil = [[id, 1]];
  const m = abilStage(r, c, run), me = m.players[4], aim = () => pickK(m, Math.atan2(-me.z, FL - me.x)); const H = new Player(m, r, newLog(), {}); H.readyAt = 0; H.always = true; HANDS.stick(aim());
  const R = { at: -1, lost: false, goal: false };
  for (let t = 0; t <= (R.at < 0 ? 330 : R.at + 360); t++) {
    const n0 = H.log.abTry; H.tick();
    if (R.at < 0 && H.log.abTry > n0) { R.at = t; H.busyTill = m.tick + 54; if (spin) me.d.ab = null; }
    if (R.at >= 0 && !run && t > R.at && t <= R.at + 54) HANDS.stick(aim());
    for (const e of tick(m)) if (e.type === 'goal' && e.team === 0 && R.at >= 0) R.goal = true;
    if (R.at >= 0 && t <= R.at + 90 && !R.goal && (m.ball.mode === 'owned' || m.ball.mode === 'held' ? m.players[m.ball.owner].team : m.ball.lastTouchTeam) === 1) R.lost = true;
    if (m.phase !== 'play') break;
  }
  return R;
}
async function secABIL() {
  const S = {}; OUT.sections.ABIL = S; const n = Math.max(20, Math.round(120 * SCALE)); const weak = HUMAN.reaction[0] >= 20; const { careerConfig } = await imp('tools/career/ability_same.mjs');
  head(`ABIL — 드리블 기술을 진짜 AI 수비 앞에서 (${n}번씩, ${weak ? '처음 하는 사람' : '잘하는 사람'}: 상대가 ${HUMAN.abilAt.join('–')} m 로 보이면 누름. 치고 달리기는 이름표가 보이면)`);
  const cfgs = []; for (let i = 0; i < 6; i++) cfgs.push(await careerConfig(ROOT, i % 2, i, 120));
  let used = 0, good = 0;
  for (const id of ['ab_phantom', 'ab_step', 'ab_roulette', 'ab_burst']) {
    const L = []; for (let i = 0; i < n; i++) L.push(await abilTrial(rngOf(SEED * 7919 + 9e6 + i * 104729), cfgs[i % 6], id, 1));
    const u = L.filter((q) => q.used), g = (k) => u.filter((q) => q.grade === k).length;
    S[id] = { n, label: L.filter((q) => q.label).length, used: u.length, perfect: g('perfect'), good: g('good'), plain: g('plain'), ok: u.filter((q) => q.ok).length, keep: pc(u.filter((q) => q.keep).length, u.length) };
    const q = S[id]; if (id !== 'ab_burst') { used += q.used; good += q.perfect + q.good; }
    say(`    ${id.padEnd(12)} 이름표가 뜸 ${p1(q.label, n)} · 씀 ${p1(q.used, n)} · ${id === 'ab_burst' ? `다시 잡음 ${p1(q.ok, q.used)}` : `완벽 ${p1(q.perfect, q.used)} 좋음 ${p1(q.good, q.used)} 보통 ${p1(q.plain, q.used)}`} · 1초 뒤에도 우리 공 ${f1(q.keep)}%`);
    if (id === 'ab_burst') gate('G-AB4', '옆 · 뒤에서 쫓길 때 치고 달리기의 공을 다시 잡은 몫', pc(q.ok, q.used), weak ? 50 : 70, '>=', q.used);
    else gate(`G-AB1 ${id}`, `${weak ? '처음 하는 사람' : '잘하는 사람'}이 쓴 것 가운데 완벽이나 좋음`, pc(q.perfect + q.good, q.used), weak ? 25 : 50, '>=', q.used);
  }
  S.all = pc(good, used);
  // 짝 견주기: 단추가 바뀌면 늘 누르는 사람 ‖ 기술이 없는 같은 사람
  const N = Math.round(n * 1.5), none = {}; let g1 = 0, g0 = 0;
  for (const run of [false, true]) { none[run] = []; for (let i = 0; i < N; i++) none[run].push(await abilPair(SEED * 7919 + 9e6 + i * 104729, cfgs[i % 6], null, run)); }
  for (const id of ['ab_phantom', 'ab_step', 'ab_roulette', 'ab_burst']) for (const run of [false, true]) {
    const L = []; for (let i = 0; i < N; i++) L.push(await abilPair(SEED * 7919 + 9e6 + i * 104729, cfgs[i % 6], id, run));
    const k1 = pc(L.filter((q) => q.keep).length, N), k0 = pc(none[run].filter((q) => q.keep).length, N), a = L.filter((q) => q.goal).length, b = none[run].filter((q) => q.goal).length; g1 += a; g0 += b;
    say(`    ${id.padEnd(12)} ${run ? '쫓길 때  ' : '마주 올 때'}  씀 ${p1(L.filter((q) => q.used).length, N)} · 1.5초 뒤 우리 공 ${f1(k0)} → ${f1(k1)}% · 6초 안의 골 ${p1(b, N)} → ${p1(a, N)}`);
    gate(`G-AB5 ${id} ${run ? '쫓김' : '마주'}`, '바뀐 단추를 늘 누르는 사람이 1.5초 뒤에 공을 가진 몫 (기술 없는 같은 사람과의 차이, 점)', k1 - k0, -12, '>=', N);
  }
  gate('G-AB6', '같은 장면의 골: 기술을 늘 쓰는 사람 ÷ 기술이 없는 사람', g1 / Math.max(1, g0), 0.95, '>=', N * 8);
  // 같은 누름을 기술 ‖ 보통 스핀으로: 제친 뒤 계속 달리는 사람에게 길이 열리는가
  for (const id of ['ab_phantom', 'ab_step', 'ab_roulette', 'ab_burst']) {
    const A = [], B = []; for (let i = 0; i < N; i++) { const sd = SEED * 7919 + 9e6 + i * 104729, x = await abilVersus(sd, cfgs[i % 6], id, false); if (x.at < 0) continue; A.push(x); B.push(await abilVersus(sd, cfgs[i % 6], id, true)); }
    const n1 = A.length, of = (L, k) => pc(L.filter((q) => q[k]).length, n1), la = of(A, 'lost'), lb = of(B, 'lost'), ga = of(A, 'goal'), gb = of(B, 'goal');
    S[id].versus = { n: n1, lost: [la, lb], goal: [ga, gb] };
    say(`    ${id.padEnd(12)} 같은 누름 ${n1}번: 기술 ‖ 보통 스핀 · 1.5초 안에 뺏김 ${f1(la)} ‖ ${f1(lb)}% · 6초 안의 골 ${f1(ga)} ‖ ${f1(gb)}%`);
    gate(`G-AB7 ${id}`, '같은 누름의 골: 기술 ÷ 보통 스핀', ga / Math.max(0.1, gb), id === 'ab_burst' ? 0.95 : 1.2, '>=', n1);
    if (id !== 'ab_burst') gate(`G-AB7 ${id} 뺏김`, '같은 누름에 1.5초 안에 뺏긴 몫: 기술 ÷ 보통 스핀', la / Math.max(0.1, lb), 0.7, '<=', n1);
  }
  save();
}

/** G-I1: 단추를 하나도 누르지 않는 사람 팀이 공을 얼마나 오래 지키는가 (소유 길이, 초) */
function secIDLE() {
  const S = {}; OUT.sections.IDLE = S; const n = Math.max(3, Math.round(12 * SCALE));
  head(`IDLE — 아무것도 누르지 않는 팀 (${n}판, 전후반 120초, 상대 AI ${DIFF})`);
  const L = []; for (let i = 0; i < n; i++) L.push(playMatch(nextRng(), { half: 120, idle: true }));
  const d = L.flatMap((a) => a.poss[0]).map((p) => p.dur / 60); S.n = d.length; S.p50 = quant(d, 0.5); S.p90 = quant(d, 0.9);
  say(`    공을 잃기까지 가운데 ${f1(S.p50)}초 · 90% ${f1(S.p90)}초 (n ${S.n}) · 점유 ${f1(pc(L.reduce((a, x) => a + x.own[0], 0), L.reduce((a, x) => a + x.own[0] + x.own[1], 0)))}%`);
  gate('G-I1', '가만히 선 팀이 뺏길 때까지, 가운데 값(초)', S.p50, 6, '<=', S.n); gate('G-I1b', '가만히 선 팀이 뺏길 때까지, 90% 값(초)', S.p90, 12, '<=', S.n); save();
}
async function secSUPPORT() {
  const S = {}; OUT.sections.SUPPORT = S; const n = Math.max(3, Math.round(12 * SCALE));
  head(`SUPPORT — 사람이 공을 가졌을 때 받아 줄 동료와 화면 (${n}판, 5틱마다 봄, 1280×720 세 시점)`);
  let cams = null;
  try {
    const V = pathToFileURL(join(ROOT, 'vendor/three/')).href;
    register('data:text/javascript,' + encodeURIComponent(`const V=${JSON.stringify(V)};export async function resolve(s,c,n){if(s==='three')return{url:V+'three.module.js',shortCircuit:true};if(s.startsWith('three/addons/'))return{url:V+'addons/'+s.slice(13),shortCircuit:true};return n(s,c);}`));
    const C = await imp('src/gfx/camera.js'); cams = {};
    for (const v of ['diagonal', 'broadcast', 'close']) { cams[v] = new C.CameraDirector({ params: { camview: v } }); cams[v].camera.aspect = 1280 / 720; cams[v].camera.updateProjectionMatrix(); }
  } catch (e) { S.cameraError = String(e && e.message); say(`    카메라를 node 에서 못 돌림: ${S.cameraError}`); cams = null; }
  const L = []; for (let i = 0; i < n; i++) L.push(playMatch(nextRng(), { cams })); const s = sumMatches(L); S.sup = s.sup;
  say(`    열린 동료 1명 이상 ${f1(s.sup.one)}% · 2명 이상 ${f1(s.sup.two)}% · 누른 8방향으로 그 동료가 뽑힘 ${f1(s.sup.pickable)}% · 가장 가까운 동료 ${f1(s.sup.dist)} m · 모두 붙잡힘(2 m 안) ${f1(s.sup.marked)}% (표본 ${s.sup.n})`);
  S.cam = {}; if (cams) for (const v of Object.keys(cams)) { const q = L.reduce((o, a) => { for (const k of ['n', 'intended', 'any', 'all']) o[k] += a.cam[v][k]; return o; }, { n: 0, intended: 0, any: 0, all: 0 }); S.cam[v] = { n: q.n, intended: pc(q.intended, q.n), any: pc(q.any, q.n), all: pc(q.all, q.n) }; say(`    ${v.padEnd(10)} 가장 좋은 받을 동료가 화면 안 ${f1(S.cam[v].intended)}% · 동료 한 명이라도 ${f1(S.cam[v].any)}% · 셋 다 ${f1(S.cam[v].all)}% (n ${q.n})`); }
  gate('G-V1', '가장 좋은 받을 동료가 기본(대각) 화면 안', S.cam.diagonal ? S.cam.diagonal.intended : NaN, 80, '>=', s.sup.n, false, 85); gate('G-V2', '열린 동료가 한 명 이상 있는 시간', s.sup.one, 76, '>=', s.sup.n, false, 80); gate('G-V3', '열린 동료가 두 명 이상 있는 시간', s.sup.two, null, '>=', s.sup.n, false, 45); save();
}

/** 관문 표를 쓰고 끝낸다 (하나라도 실패하면 1) */
function verdict() {
  const lim = (g, q) => (g.dir === 'in' ? `${q[0]}–${q[1]}` : `${g.dir} ${q}`);
  head('관문');
  for (const g of OUT.gates) say(`    ${!g.ok ? '실패' : g.warn ? '경고' : '통과'}  ${g.id}  ${g.what}: ${g.value === null ? '못 잼' : g.value} (${g.need === null ? '경고만' : lim(g, g.need)}${g.want !== null ? `, 목표 ${lim(g, g.want)}` : ''}, n ${g.n})${g.guess ? ' [어림 문턱]' : ''}`);
  save();
  process.exit(OUT.gates.some((g) => !g.ok) ? 1 : 0);
}

// ── 돌리기 ───────────────────────────────────────────────────────────────────
function secLOCK() { const S = {}; OUT.sections.LOCK = S; lockRows(S); }
const SECTIONS = { PASS: secPASS, RECV: secRECV, SUPPORT: secSUPPORT, SHOT: secSHOT, TACKLE: secTACKLE, CROSS: secCROSS, DEF: secDEF, MATCH: secMATCH, IDLE: secIDLE, LOCK: secLOCK, ABIL: secABIL };
if (argOf('ladder')) {
  const F = argOf('ladder').split(',').map((f) => { const o = JSON.parse(readFileSync(f, 'utf8')); const a = o.sections.MATCH.all; return { diff: o.meta.diff, points: a.points, n: a.matches, goals: a.goals }; });
  const O = ['easy', 'normal', 'hard', 'legend'].map((d) => F.find((x) => x.diff === d)); if (O.some((x) => !x)) { console.error('--ladder: 네 난이도의 파일이 모두 있어야 한다'); process.exit(2); }
  for (const x of O) say(`    ${x.diff.padEnd(7)} 승점률 ${f1(x.points)}% · 골 ${f1(x.goals[0])} : ${f1(x.goals[1])} (${x.n}판)`);
  gate('G-M11', '이웃한 두 난이도의 승점률 차이 가운데 가장 작은 것(쉬움 > 보통 > 어려움 > 전설)', Math.min(...[0, 1, 2].map((i) => O[i].points - O[i + 1].points)), 10, '>=', Math.min(...O.map((x) => x.n)));
  verdict();
}
if (argOf('pool')) {
  // 여러 씨앗으로 돌린 '--only MATCH --half 120 --cine' 의 파일을 모아 긴 조건의 관문을 판정한다
  const F = argOf('pool').split(',').map((f) => JSON.parse(readFileSync(f, 'utf8'))); const odd = F.find((o) => o.meta.diff !== DIFF || o.meta.half !== 120 || !o.meta.cine || o.meta.botw || !(o.sections.MATCH && o.sections.MATCH.per));
  if (odd) { console.error(`--pool: --diff ${DIFF} · --half 120 --cine 로 돌린 MATCH 파일만 모은다`); process.exit(2); }
  const seeds = F.map((o) => o.meta.seed); if (new Set(seeds).size !== seeds.length) { console.error('--pool: 같은 씨앗이 두 번 들어 있다'); process.exit(2); }
  head(`MATCH 모음 — 씨앗 ${seeds.join(' · ')}, 상대 ${DIFF}`); longGates(F.flatMap((o) => o.sections.MATCH.per)); verdict();
}
const bad = ONLY.filter((k) => !SECTIONS[k]);
if (bad.length) { console.error(`모르는 구역: ${bad.join(', ')} (${Object.keys(SECTIONS).join(', ')})`); process.exit(2); }
say(`사람 대신 검사 — ${ROOT}\n스틱 기준 ${FRAME} (화면 요 ${f1(YAW_CAM / DEG)}°, 시점 ${VIEW}) · 씨앗 ${SEED} · 표본 배율 ${SCALE} · 상대 ${DIFF} · 게이지 가운데 ${GC}틱 · 사람 모형 ${JSON.stringify(HUMAN)}`);
for (const k of (ONLY.length ? ONLY : Object.keys(SECTIONS).filter((k) => k !== 'LOCK' && k !== 'ABIL'))) { seedSeq = Object.keys(SECTIONS).indexOf(k) * 1e6; const t = performance.now(); await SECTIONS[k](); OUT.sections[k].seconds = (performance.now() - t) / 1000; say(`  (${k} ${OUT.sections[k].seconds.toFixed(0)}초)`); save(); }
verdict();
