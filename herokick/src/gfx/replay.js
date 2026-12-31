// src/gfx/replay.js — 골 장면의 토막 나누기(그물 → 넣은 선수 → 다시 보기) + 다시 보기 (FEEL_SPEC F-12) + 점수 꼬리표. 담당 feel-build 그림 줄기.
//# allFunctionsCalledOnLoad
//
// 읽기 전용이다: 경기(sim)의 값을 하나도 고치지 않는다. 틱마다 그림에 쓰는 상태(선수 · 공 · 개체)를 고리 버퍼에 베껴 두고,
// 골 단계의 다시 보기 창(phaseTick ≥ netCam + celebrate, 길이 match.goal.replayTicks) 동안 그 버퍼로 만든 '보기 전용 경기'를
// chars · fx · camera 에만 준다 (HUD · 소리 · 경기장은 진짜 경기를 그대로 본다). 그 앞의 두 토막은 goalview.js 가 같은 길로 준다.
// 골의 다시 보기는 각도 하나로 킥부터 그물까지 끊지 않고 튼다. 토막이 바뀔 때의 겹쳐 넘기기(dissolve.js)도 여기서 건다.
// 재생 위치는 match.phaseTick 의 순수 함수다 — 건너뛰기 · 일시정지 · 결정성은 sim 이 정한 그대로 따라온다.
// 창이 0 이거나(설정 '끔' · headless) 버퍼에 골이 없으면 다시 보기는 하지 않는다.
// 슈퍼세이브도 같은 틀로 튼다: sim 이 연 연출 정지(match.cine.kind 'replay' — specials/saveview.js, 설정 '골과 선방')의 cine.t 가 재생 위치다.
//   각도 A 는 슈터 뒤, 각도 B 는 골키퍼 앞에서 낮게 — 손이 공에 닿는 틱에서 멈춘다.
//
// 장면 연결 (scenes/match.js 의 두 줄):  tick 끝 → ctx.fx.replayTick(match)   ·   frame 앞 → ctx.fx.replayView(match, frame)
// 그 줄이 없어도 돈다: Fx.sync 가 틱이 바뀐 것을 보고 대신 담는다 (한 프레임에 여러 틱이 돌면 사이 틱은 빠진다).

import { BALANCE } from '../data/index.js';
import { Trail } from './fx/trails.js';
import { GoalView } from './goalview.js';
import { EndView } from './endview.js';
import { Dissolve } from './dissolve.js';
import { zoomSheet } from '../core/textzoom.js';
import { Shell, STAGED } from './shell.js';

const TICK = 1 / (BALANCE.tickRate || 60);
const MG = (BALANCE.match && BALANCE.match.goal) || {};
const NET = MG.netCamTicks ?? 104;
const CELEB = MG.celebrateTicks ?? 160;
const SKIP_AFTER = MG.partSkipAfter ?? 40;
const FEEL = BALANCE.feel || {};
const RP = FEEL.replay || {};
const GS = FEEL.goalSeq || {};
const DISSOLVE = (GS.change && GS.change.dissolveTicks) || 22;   // 겹쳐 넘기는 길이 (틱)
// 골의 다시 보기: 각도 하나로 킥부터 그물까지 이어서 본다
const O = RP.one || { lead: 24, leadSpeed: 0.85, flightTicks: 84, speedMin: 0.3, speedMax: 1.2, freeze: 8, afterSpeed: 0.35, afterTicks: 36, back: 5.6, sides: [2.4], heights: [2.7], ends: [1.7], endBack: 7.4, fov: 42 };
const BIG = { back: 10, endBack: 11, heights: [3.8, 4.8] };      // 공을 키우는 필살 슛의 다시 보기 (공의 배율이 3 을 넘을 때 — _sceneOne)
const A = RP.a || { before: 30, after: 10, speed: 0.6, back: 4.8, side: 1.4, height: 1.0, fov: 44, specialLead: 10 };
const B = RP.b || { before: 12, speed: 0.35, freeze: 12, behind: 2.6, side: 1.9, height: 1.35, fov: 40 };
// 선방의 각도 B: 골키퍼의 앞쪽 옆에서 낮게 올려다본다 (m, 골라인에서 out 만큼 앞). lead 는 선방 앞 몇 프레임부터인가
const S = { lead: 16, kickLead: 10, kickAfter: 12, out: 7.2, side: 3.4, height: 0.95, fov: 42 };
const RING = Math.max(120, RP.ringTicks || 330);
const REC_AFTER = RP.recordAfter ?? 46;
const OUT_TICKS = RP.outTicks ?? 8;

// 선수 · 공에서 깊이 베끼는 칸 (틱마다 모양이 바뀌는 작은 객체). 그 밖의 객체 칸(d · stats · rec · ai …)은 참조만 든다 — 그림은 읽기만 한다
const DEEP = Object.freeze({ act: 2, shot: 1, sp: 2, pass: 1, wob: 1 });
const NUM = Symbol('num'), ONE = [null];
// 다시 보기에서 다시 내는 사건 (불꽃 · 먼지 · 공 찌그러짐 · 그물). 화면 전체 반응 · 소리 · HUD 는 내지 않는다
const FX_EVENTS = Object.freeze({ kick: 1, ballBounce: 1, ballPost: 1, net: 1, goal: 1, catch: 1, parry: 1, save: 1, hit: 1, step: 1, land: 1, jump: 1, swing: 1, tackle: 1, touch: 1, trap: 1, steal: 1, cutback: 1 });
const CHAR_EVENTS = Object.freeze({ kick: 1, ballBounce: 1, touch: 1, trap: 1 });
const NET_EVENTS = Object.freeze({ net: 1, goal: 1, ballPost: 1 });
const EMPTY = Object.freeze([]);

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const smooth = (k) => { const t = clamp(k, 0, 1); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;

/**
 * v 를 베낀 것. 객체 칸은 depth 가 남은 만큼 깊이 (0 이면 참조만). 지난 바퀴에 베껴 둔 것 d 가 같은 이름의 칸을 가졌으면 그것을 고쳐 쓰고, 아니면 통째로 베낀다:
 * 빈 객체에 칸을 하나씩 달면 엔진이 느린 사전으로 바꾸고, 틱마다 새로 만들면 다섯 초를 산 쓰레기가 쌓인다
 */
function copy(d, v, depth) {
  if (d === null || d === undefined) return whole(v, depth);
  let n = 0;
  for (const k in d) n++;                                                                  // eslint-disable-line no-unused-vars
  for (const k in v) {
    if (!(k in d)) return whole(v, depth);
    n--;
    const x = v[k];
    if (typeof x !== 'object' || x === null || depth <= 0) { d[k] = x; continue; }
    const old = d[k];
    if (!Array.isArray(x)) { d[k] = copy(old && !Array.isArray(old) ? old : null, x, depth - 1); continue; }
    if (!Array.isArray(old)) { d[k] = x.slice(); continue; }
    old.length = x.length;
    for (let i = 0; i < x.length; i++) old[i] = x[i];
  }
  return n === 0 ? d : whole(v, depth);
}
/** 통째로 베낀 새것 */
function whole(v, depth) {
  const d = { ...v };
  if (depth > 0) for (const k in d) { const x = d[k]; if (typeof x === 'object' && x !== null) d[k] = Array.isArray(x) ? x.slice() : whole(x, depth - 1); }
  return d;
}

// 모양이 같은 것들(선수 열 명 · 공 하나)을 틱마다 베껴 두는 자리. 이름표(Shape)는 온 고리가 하나를 같이 쓰고, 칸(Shelf)마다 수는 이어진 배열에
// 그 밖의 값은 참조로 담는다. 틱마다 이름 일흔 개짜리 객체 열하나를 새 객체에 베끼던 것이 이 일의 거의 전부였다. 객체로 되돌리는 것은 볼 때뿐이다.
class Shape {
  constructor() { this.keys = []; this.deep = []; this.rows = []; }
  /** i 째 것의 이름 차례가 외워 둔 것과 다르다: 다시 적는다. names 이름의 차례 · at 그 이름의 칸 번호 · miss 이것에는 없는 칸 */
  look(i, src) {
    const r = this.rows[i] = { names: [], at: [], miss: [] };
    for (const k in src) { let j = this.keys.indexOf(k); if (j < 0) { j = this.keys.push(k) - 1; this.deep.push(DEEP[k] || 0); } r.names.push(k); r.at.push(j); }
    this.rest(i);
  }
  rest(i) { const r = this.rows[i]; r.miss.length = 0; for (let j = 0; j < this.keys.length; j++) if (!r.at.includes(j)) r.miss.push(j); }
}

/** 소수 배열에서 읽은 정수를 정수로: 그대로 적으면 산 선수의 번호 칸까지 소수 칸이 된다 (모양이 하나이므로) */
const intOf = (v) => { const i = v | 0; return i === v && (i !== 0 || 1 / v > 0) ? i : v; };

class Shelf {
  constructor(shape, n) { this.shape = shape; this.n = n; this.cap = 0; this.K = 0; this.objs = null; this.fresh = false; this.like = null; }

  /** 같은 모양의 것들을 담는다 (list 의 앞 n 개) */
  put(list) {
    const shape = this.shape, n = this.n, rows = shape.rows;
    // 이름을 훑으며 그 자리에서 읽는다 (이름표로 칸을 하나씩 찾아 읽는 것보다 싸다). 이름의 차례가 외운 것과 다르면 다시 외우고 처음부터
    for (let again = true; again;) {
      again = false;
      for (let i = 0; i < n; i++) if (rows[i] === undefined || !this._row(i, list[i])) {
        const had = shape.keys.length;
        shape.look(i, list[i]);
        if (shape.keys.length !== had) for (let k = 0; k < rows.length; k++) if (rows[k] !== undefined) shape.rest(k);
        again = true;
      }
    }
    this.K = shape.keys.length;
    this.fresh = false; this.like = list;
  }
  /** i 째 것을 적는다. 이름의 차례가 외운 것과 다르면 거짓 */
  _row(i, src) {
    const shape = this.shape, R = shape.rows[i], names = R.names, at = R.at, deep = shape.deep, K = shape.keys.length, all = names.length;
    if (K > this.cap) { this.cap = K + 8; this.num = new Float64Array(this.cap * this.n); this.ref = new Array(this.cap * this.n).fill(NUM); this.pool = []; }
    const num = this.num, ref = this.ref, base = i * this.cap;
    let q = 0;
    for (const k in src) {
      if (q >= all || names[q] !== k) return false;
      const j = at[q++], o = base + j, v = src[k];
      if (typeof v === 'number') { num[o] = v; if (ref[o] !== NUM) ref[o] = NUM; continue; }
      const to = deep[j] > 0 && v !== null && typeof v === 'object' ? (Array.isArray(v) ? v.slice() : (this.pool[o] = copy(this.pool[o], v, deep[j] - 1))) : v;
      if (ref[o] !== to) ref[o] = to;
    }
    if (q !== all) return false;
    for (let m = 0; m < R.miss.length; m++) ref[base + R.miss[m]] = undefined;
    return true;
  }

  /** 이름 → 칸 번호. 다시 보기의 각도를 고를 때는 프레임 백 장을 객체로 되돌리지 않고 이 자리만 읽는다 */
  col(name) { return this.shape.keys.indexOf(name); }

  /** 담은 것을 객체로 (한 번 만든 객체를 다음 바퀴에 돌려 쓴다) */
  get list() {
    if (this.fresh) return this.objs;
    this.fresh = true;
    if (!this.objs) this.objs = Array.from({ length: this.n }, (_, i) => ({ ...this.like[i] }));       // 산 선수와 같은 모양으로 (그림의 코드가 둘을 같은 길로 읽는다)
    const keys = this.shape.keys, { num, ref, cap, K } = this;
    for (let i = 0; i < this.n; i++) { const d = this.objs[i]; for (let j = 0, o = i * cap; j < K; j++, o++) d[keys[j]] = ref[o] === NUM ? intOf(num[o]) : ref[o]; }
    return this.objs;
  }
}

/** 고리의 한 칸 */
class Frame {
  constructor(men, ball, n) { this.tick = 0; this.sim = 0; this.wt = 0; this.evs = []; this.ents = []; this.nEnts = 0; this.men = new Shelf(men, n); this.one = new Shelf(ball, 1); }
  put(match) { this.men.put(match.players); ONE[0] = match.ball; this.one.put(ONE); }
  get players() { return this.men.list; }
  get ball() { return this.one.list[0]; }
}

// 큰 순간의 겉모양 (클래스 머리말 rp- 다시 보기 · mm- 박자). 이 모듈과 함께 경기 장면에서 처음 받는다 — 타이틀의 받기에 들지 않게.
//  ① 다시 보기의 위아래 먹색 띠, '다시 보기', 아래 한 줄(넣은 선수의 흰 판 · 슛 종류 · 빠르기). HUD 의 '득점' 판과 한 벌이다 (크기와 색의 변수는 css/k2.css 의 k2-vars)
//  ② 점수 꼬리표와 점수판 숫자의 뜀 (F-12 ⑤, F-38 ②). 결과 화면의 박자(F-38 ③)는 ui/resultfx.js 의 몫이다 — 여기서 걸지 않는다
// 띠의 높이(--rp-h) · 꼬리표의 크기(--rp-s)는 아래 코드가 준다. 열림(0…1)은 띠 둘에 바로 적는다(_bars): 뿌리의 변수로 두면 여닫는 그림마다 안의 글자까지 열두 칸을 다시 맞춘다.
// 페이지의 CSP(style-src 'self')는 <style> 을 막는다 → 만들어 붙이는 시트(adoptedStyleSheets)로 넣는다. 못 쓰는 브라우저는 띠 없이 다시 보기만 돈다.
const CSS = `
.rp-root{position:absolute;inset:0;pointer-events:none;overflow:hidden;color:#fff;font-family:var(--cut);letter-spacing:-.02em;white-space:nowrap}
.rp-bar{position:absolute;left:0;width:100%;height:0;background:#0b0c10;display:flex;align-items:center;overflow:hidden}
.rp-top{top:0}
.rp-bot{bottom:0;justify-content:center}
.rp-label{margin-left:var(--edge);display:flex;align-items:baseline;gap:.7em;font-size:max(15px, calc(24 * var(--u)))}
.rp-label-t{font-weight:400}
.rp-angle{color:#c9ced8;font-style:normal;font-size:max(13px, .68em)}
.rp-info{display:flex;align-items:center;gap:calc(18 * var(--u));font-size:max(14px, calc(21 * var(--u)))}
.rp-who{padding:calc(3 * var(--u)) calc(14 * var(--u)) calc(4 * var(--u)) calc(12 * var(--u));background:#fff;color:#0b0c10;border-right:calc(7 * var(--u)) solid var(--rp-c, #434958);line-height:1.15}
.rp-kmh{font-feature-settings:"tnum"}
.rp-skip{position:absolute;right:var(--edger);color:#c9ced8;font-family:var(--txt);font-size:max(13px, calc(14 * var(--u)));letter-spacing:-.01em;opacity:0;transition:opacity .2s}
.rp-skip.rp-on{opacity:1}
.rp-tag{position:absolute;left:21%;top:17%;transform:translate(-50%,-50%) scale(var(--rp-s,1));padding:calc(3 * var(--u)) calc(18 * var(--u)) calc(6 * var(--u)) calc(16 * var(--u));background:#fff;color:#0b0c10;border-right:calc(9 * var(--u)) solid var(--rp-c, #434958);font-size:max(26px, calc(50 * var(--u)));line-height:1.1;display:none}
#hk-hud,#hk-touch{transition:opacity .25s}
.hk-goal #hk-touch{opacity:0 !important}
.hk-replaying #hk-hud,.hk-replaying #hk-touch{opacity:0 !important}
@keyframes mm-pulse { 0% { transform: scale(1); } 16% { transform: scale(1.5); } 100% { transform: scale(1); } }
.hk-pulse-0 .hud-side-home + .hud-goals,
.hk-pulse-1 .hud-mid + .hud-goals { animation: mm-pulse .5s cubic-bezier(.2,.9,.3,1) 2; }
`;
let sheetOn = null;                    // null = 아직 · true = 붙음 · false = 못 붙임
function adoptSheet() {
  if (sheetOn !== null) return sheetOn;
  sheetOn = false;
  try {
    if (typeof CSSStyleSheet === 'function' && typeof document !== 'undefined' && 'adoptedStyleSheets' in document) {
      const sh = new CSSStyleSheet();
      sh.replaceSync(CSS);
      document.adoptedStyleSheets = [...document.adoptedStyleSheets, zoomSheet(sh)];
      sheetOn = true;
    }
  } catch { sheetOn = false; }
  return sheetOn;
}

function el(parent, cls, tag = 'div') {
  const e = document.createElement(tag);
  e.className = cls;
  parent.appendChild(e);
  return e;
}

export class Replay {
  constructor(ctx, fx) {
    this.ctx = ctx;
    this.fx = fx;
    this.frames = null;
    this.abs = 0;                 // 지금까지 담은 프레임 수 (고리 자리 = abs % RING)
    this.lastSim = -1;
    this.lastTick = -1;
    this.segAbs = 0;              // 이번 플레이 구간의 첫 프레임
    this.wt = 0;                  // 쌓인 세계 시간 (틱)
    this.mark = { kick: -1, kickBy: -1, kind: '', style: '', band: '', grade: '', special: null, spBy: -1, rel: -1, goal: -1, net: -1, goalTick: -1, speed: 0 };
    this.mode = '';               // '' | 'celeb' | 'replay'
    this.ghost = null;
    this.ghostTime = { hitStop: 0, scale: 1, vis: 1, slows: EMPTY, heavySlowCd: 0 };
    this.ghostTeams = null;
    this.shells = [];
    this.out = { match: null, alpha: 1 };
    this.cam = { pos: { x: 0, y: 5, z: 10 }, look: { x: 0, y: 1, z: 0 }, fov: 40 };
    this.plan = { a0: -1, a1: -1, aLen: 0, b0: -1, bLen: 0, netW: 0, total: 0, hit: -1, gk: -1, seg: '', cursor: -1, idx: -1, one: undefined, netAbs: undefined, wGoal: undefined, last: undefined, kick: undefined, cost: undefined };
    this.sa = { sx: 0, sz: 0, fx: 1, fz: 0, lx: 0, lz: 1, wKick: 0 };     // 각도 A 의 장면 값
    this.sb = { side: 1, bz: 0, cz: 0 };                                   // 각도 B
    this.path = new Trail(128);
    this.pathOn = false;
    this.pathNow = 0;
    this.so = { sx: 0, sz: 0, ex: 0, ez: 0, fx: 1, fz: 0, lx: 0, lz: 1, D: 1, wKick: 0, side: 2.4, h: 2.7, end: NaN, h2: NaN, back: O.back, endBack: O.endBack, keep: undefined, fly: undefined };   // 골의 각도 하나
    this.cols = null;
    this.warp = new Float64Array(400);                                     // 재생 틱 → 세계 시간 (골의 다시 보기)
    this.goalView = new GoalView(ctx);
    this.endView = new EndView(ctx, fx);                                   // 이긴 경기의 끝
    this.fade = new Dissolve(ctx);
    this.part = '';               // 골 장면의 지금 토막: '' | 'net' | 'celeb' | 'replay'
    this.tag = { from: -1, until: -1, shown: false };
    this.trailed = [false, false];  // 이 팀이 뒤진 적이 있는가 ('역전!' 은 뒤지던 팀이 앞설 때만)
    this.pulse = { until: -1 };   // 점수판 숫자의 뜀 (뿌리의 hk-pulse-0 | hk-pulse-1 — 위의 CSS)
    this.dom = null;
    this.hintOn = false;
    this._k = -1;
    this._resync = false;
    this._buildDom();
  }

  // ── 화면 (위아래 띠 · 꼬리표) ───────────────────────────────────────────

  _buildDom() {
    const root = this.ctx.dom && this.ctx.dom.fx2d;
    if (!root || typeof document === 'undefined') return;
    if (!adoptSheet()) return;                                           // 모양 없이 글자만 흩어지느니 띠를 내지 않는다
    const d = {};
    d.root = el(root, 'rp-root k2-vars');
    d.root.style.setProperty('--rp-h', `${((RP.barsFrac ?? 0.08) * 100).toFixed(1)}%`);
    d.top = el(d.root, 'rp-bar rp-top');
    d.label = el(d.top, 'rp-label');
    d.labelText = el(d.label, 'rp-label-t', 'b');
    d.angle = el(d.label, 'rp-angle', 'em');
    d.bot = el(d.root, 'rp-bar rp-bot');
    d.info = el(d.bot, 'rp-info');
    d.who = el(d.info, 'rp-who', 'span');
    d.type = el(d.info, 'rp-type', 'span');
    d.kmh = el(d.info, 'rp-kmh', 'span');
    d.skip = el(d.bot, 'rp-skip');
    d.tag = el(d.root, 'rp-tag');
    this.dom = d;
    this._bars(0);
  }

  _t(key, vars) {
    const ui = this.ctx.ui;
    const s = ui && typeof ui.t === 'function' ? ui.t(key, vars) : key;
    return s === key ? '' : s;
  }

  _bars(k) {
    const d = this.dom;
    if (!d) return;
    const v = Math.round(clamp(k, 0, 1) * 100) / 100;
    if (v === this._k) return;
    this._k = v;
    d.top.style.height = d.bot.style.height = `calc(var(--rp-h, 8%) * ${v})`;
    const on = v > 0;
    if (d.top.__on !== on) { d.top.__on = on; d.top.style.display = on ? 'flex' : 'none'; d.bot.style.display = on ? 'flex' : 'none'; }
  }

  /** 골 장면과 경기 끝에는 터치 단추를 걷는다 (넘기기는 화면 아무 데나 — 보이지 않아도 손가락은 받는다) */
  _pad(hide) {
    if (this._padOff === !!hide) return;
    this._padOff = !!hide;
    const r = this.ctx.dom && this.ctx.dom.root;
    if (r && r.classList) r.classList.toggle('hk-goal', !!hide);
  }

  _hud(hide) {
    const r = this.ctx.dom && this.ctx.dom.root;
    if (r && r.classList) r.classList.toggle('hk-replaying', !!hide);
  }

  // ── 경기 ────────────────────────────────────────────────────────────────

  begin(match) {
    this._leave(match, true);
    this.part = ''; this.fade.stop(); this.goalView.reset(); this.endView.reset(); this._pad(false);
    this.abs = 0; this.lastSim = -1; this.lastTick = -1; this.segAbs = 0; this.wt = 0;
    this._clearMarks();
    this.tag.from = -1; this.tag.until = -1; this.tag.shown = false;
    if (this.dom) this.dom.tag.style.display = 'none';
    const sc0 = match && Array.isArray(match.score) ? match.score : null;
    this.trailed[0] = !!sc0 && sc0[0] < sc0[1]; this.trailed[1] = !!sc0 && sc0[1] < sc0[0];
    if (!this.frames && match && match.players) {
      // 고리 버퍼를 미리 채워 둔다 (경기 중에 객체를 만들지 않게)
      this.frames = [];
      const men = new Shape(), ball = new Shape();
      for (let i = 0; i < RING; i++) {
        const f = new Frame(men, ball, match.players.length);
        f.put(match);
        this.frames.push(f);
      }
    }
    this.fade.ready();                                                    // 겹쳐 넘길 질감과 셰이더를 막 뒤에서
  }

  end() {
    this._leave(null, true);
    this.part = ''; this.fade.stop(); this.goalView.reset(); this.endView.reset(); this._pad(false);
    this.frames = null;
  }

  _clearMarks() {
    const m = this.mark;
    m.kick = -1; m.kickBy = -1; m.kind = ''; m.style = ''; m.band = ''; m.grade = ''; m.special = null; m.spBy = -1; m.rel = -1; m.goal = -1; m.net = -1; m.goalTick = -1; m.speed = 0; m.shot = 0;
  }

  /** 다시 보기가 켜져 있는가 (설정 replay: 'off' | 'goal' | 'goalSave') */
  enabled() {
    const s = this.ctx.settings;
    return !(s && s.replay === 'off');
  }

  /** 틱 하나를 담는다 (장면의 tick 끝 — 사건이 나간 뒤). 같은 틱은 한 번만 */
  record(match) {
    if (!match || match === this.ghost || !this.frames || match.tick === this.lastTick) return;
    this.lastTick = match.tick;
    const ph = match.phase;
    const evs = match.events || EMPTY;
    if (ph !== 'play' && !(ph === 'goal' && match.phaseTick <= REC_AFTER)) {
      if (ph !== 'goal') { this.segAbs = this.abs; if (this.mark.goal >= 0 && ph !== 'goal') this._clearMarks(); }
      return;
    }
    let f;
    if (match.simTick !== this.lastSim || this.abs === 0) {
      // 세계가 한 걸음 움직였다 → 새 프레임
      this.lastSim = match.simTick;
      f = this.frames[this.abs % RING];
      this.abs += 1;
      this.wt += match.time ? match.time.vis || 0 : 1;
      f.tick = match.tick; f.sim = match.simTick; f.wt = this.wt;
      f.evs.length = 0;
      f.put(match);
      const es = match.ents || EMPTY;
      f.nEnts = es.length;
      for (let i = 0; i < es.length; i++) f.ents[i] = copy(f.ents[i], es[i], 2);
      if (f.ents.length > es.length && f.ents.length > 12) f.ents.length = es.length;
    } else f = this.frames[(this.abs - 1) % RING];        // 멈춘 틱의 사건은 마지막 프레임에 붙인다
    const at = this.abs - 1;
    const m = this.mark;
    for (let i = 0; i < evs.length; i++) {
      const ev = evs[i];
      f.evs.push(ev);
      switch (ev.type) {
        case 'kick':
          if (ev.kind === 'shot' || ev.cls === 'volley' || ev.cls === 'overhead' || ev.cls === 'header_shot' || ev.cls === 'kick_perfect') {
            m.kick = at; m.shot = ev.speed > 0 ? ev.speed : 0; m.kickBy = typeof ev.by === 'number' ? ev.by : -1; m.band = ev.band || ''; m.grade = ev.cls === 'kick_perfect' ? 'perfect' : '';
            if (m.rel < at - 90 || m.kickBy !== m.spBy) this._dropSpecial();       // 흘러나온 공을 다른 선수가 다시 찼다: 앞의 필살 슛은 이 골의 이름이 아니다
          }
          break;
        case 'shot':
          m.kick = at; if (ev.speed > 0) m.shot = ev.speed; m.kickBy = typeof ev.by === 'number' ? ev.by : m.kickBy; m.kind = ev.kind || ''; m.style = ev.style || '';
          if (m.kickBy !== m.spBy) this._dropSpecial();
          if (ev.grade === 'perfect' || ev.band === 'perfect') m.grade = 'perfect';
          break;
        case 'special':
          if (ev.phase === 'release' && (ev.kind === 'shot' || ev.ultimate)) { m.rel = at; m.special = ev.id || ev.specialId || null; m.spBy = typeof ev.by === 'number' ? ev.by : -1; }
          break;
        case 'goal': m.goal = at; m.goalTick = match.tick; m.net = -1; m.speed = ev.speed > 0 ? ev.speed : 0; break;
        case 'net': if (m.goal >= 0 && m.net < 0) m.net = at; break;
        default: break;
      }
    }
  }

  _dropSpecial() { const m = this.mark; m.rel = -1; m.special = null; m.spBy = -1; }

  /** 진짜 사건 (Fx.onEvent 가 넘긴다): 골의 점수 꼬리표 */
  onEvent(ev, match) {
    if (!ev || match === this.ghost) return;
    if (ev.type === 'goal') { this._pulse(match, ev.team === 1 ? 1 : 0, ev.team === 1 ? 0 : 1); this._scoreTag(ev, match); }
    else if (ev.type === 'phase' && ev.phase === 'fulltime') this._pulse(match, 1, 1);      // 풀타임 휘슬: 두 점수 다 (F-38 ②)
  }

  _scoreTag(ev, match) {
    const d = this.dom;
    if (!d || !match || !Array.isArray(ev.score || match.score)) return;
    const sc = ev.score || match.score;
    const t = ev.team === 1 ? 1 : 0;
    const mine = sc[t], other = sc[1 - t];
    let key = '';
    const T = this.trailed;
    if (mine === other) key = 'notice.equal';                             // 따라붙었다 (뒤지던 팀이다 — T[t] 는 그대로)
    else if (mine > other) {
      if (mine === other + 1 && T[t]) key = 'notice.lead';                // 뒤지던 팀이 뒤집었다 (0:0 의 첫 골 · 앞서던 팀의 추가골은 그냥 골)
      T[t] = false; T[1 - t] = true;
    } else T[t] = true;
    if (!key && ev.rebound) key = 'notice.rebound';                      // 튀어나온 공을 넣은 골 (POLISH_SPEC 4.1): 동점 · 역전의 말이 먼저다
    if (!key) return;
    const text = this._t(key);
    if (!text) return;
    d.tag.textContent = text;
    this._side(match, t);
    this.tag.at = ((GS.scoreTag && GS.scoreTag.from) ?? 48);              // 넣은 선수에게 넘어가 '골!!' 이 물러난 뒤 (NET 기준 틱 — 건너뛰어도 토막을 따라간다)
    this.tag.from = match.tick;
    this.tag.until = match.tick + NET + CELEB + 4;
    this.tag.shown = false;
  }

  /** 점수판 숫자를 뛰게 한다 (away · home 중 켤 쪽). 1초 뒤 _stepTag 가 걷는다 */
  _pulse(match, away, home) {
    const r = this.ctx.dom && this.ctx.dom.root;
    if (!r || !r.classList || !match) return;
    r.classList.remove('hk-pulse-0', 'hk-pulse-1');
    void r.offsetWidth;                                                  // 같은 쪽이 이어 넣어도 다시 뛴다
    if (home) r.classList.add('hk-pulse-0');
    if (away) r.classList.add('hk-pulse-1');
    this.pulse.until = match.tick + 64;
  }

  _stepTag(match) {
    const g = this.tag, d = this.dom;
    if (this.pulse.until >= 0 && match.tick >= this.pulse.until) {
      this.pulse.until = -1;
      const r = this.ctx.dom && this.ctx.dom.root;
      if (r && r.classList) r.classList.remove('hk-pulse-0', 'hk-pulse-1');
    }
    if (!d || g.until < 0) return;
    const t = match.tick;
    const pt = match.phase === 'goal' ? match.phaseTick - NET - (g.at | 0) : -1;
    const on = pt >= 0 && pt < ((GS.scoreTag && GS.scoreTag.ticks) || 90) && match.phaseTick < NET + CELEB && this.mode !== 'replay';
    if (on !== g.shown) { g.shown = on; d.tag.style.display = on ? 'block' : 'none'; }
    if (on) {
      const u = pt / 8;
      const s = u < 1 ? 1.5 - 0.5 * smooth(u) : 1;
      d.tag.style.setProperty('--rp-s', s.toFixed(3));
    } else if (t >= g.until || match.phase !== 'goal') g.until = -1;
  }

  // ── 보기 전용 경기 (프레임 앞) ──────────────────────────────────────────

  /** → { match, alpha } (chars · fx · camera 가 이번 프레임에 볼 경기) 또는 null (진짜 경기 그대로) */
  view(match, frame) {
    if (!match || match === this.ghost) return null;
    this._stepTag(match);
    const g = match.goal, c = match.cine;
    if (c && c.kind === 'replay' && match.phase === 'play') {
      if (this.mode !== 'replay' && !this._plan(match, c.len | 0, c)) return null;
      const alpha = frame && typeof frame.alpha === 'number' ? frame.alpha : 1;
      return this._replay(match, frame, clamp(c.t - 1 + alpha, 0, this.plan.total), this.plan.total);
    }
    const alpha = frame && typeof frame.alpha === 'number' ? frame.alpha : 1;
    const now = match.tick + alpha;
    if (match.phase !== 'goal' || !g) {
      if (this.part) {
        // 골 장면이 끝났다 → 킥오프 대형 · 종료 화면으로 겹쳐 넘긴다. 지난 그림을 먼저 베끼고 나서 자리를 되돌린다
        this.fade.start(now, DISSOLVE);
        this.part = '';
        this._leave(match, true);
        this.goalView.reset();
        if (this.ctx.chars && this.ctx.chars.resync) this.ctx.chars.resync(match);
      } else if (this.mode) this._leave(match, true);
      const over = match.phase === 'fulltime' || match.phase === 'ended', E = this.endView, at = now + E.wait;
      this._pad(over);                                                     // 경기가 끝났다: 단추는 쓸 데가 없다
      const out = over ? E.frame(match, frame, () => { this.goalView.reset(); this.fade.start(at, DISSOLVE); }) : null;
      this.fade.step(at);
      return out;
    }
    const pt = match.phaseTick;
    const rt = g.replayTicks | 0;
    const t0 = NET + CELEB;
    const inReplay = rt > 0 && pt >= t0 && pt < t0 + rt + 2;
    const plan = this.ctx.camera && this.ctx.camera.goalPlan;
    this.endView.saw(match, plan ? plan.star : g.scorer);
    const play = inReplay && (this.mode === 'replay' || this.part !== 'replay') && (this.mode === 'replay' || this._plan(match, rt));
    if (play && this.part !== 'replay') this.fade.start(now, DISSOLVE);      // 틀 기록이 없으면 넣은 선수의 그림이 그대로 이어진다
    else if (this.part === 'net' && pt >= NET && plan && plan.far) this.fade.start(now, DISSOLVE);
    this.fade.step(now);
    if (!this.part) this._pad(true);
    if (play) {
      this.part = 'replay';
      return this._replay(match, frame, Math.max(0, pt - 1 + alpha - t0), rt);
    }
    if (this.mode === 'replay') this._leave(match, false);
    const was = this.part;
    this.part = inReplay ? 'replay' : pt < NET ? 'net' : 'celeb';
    const arena = this.ctx.stage && this.ctx.stage.active, gc = pt >= NET && arena ? arena.goalCam : null;   // 도전 모드 구장의 골 장면 (stage/venuecam.js)
    const chars = this.ctx.chars;
    if (plan) plan.move = chars && chars.celeMove ? chars.celeMove(match, plan.star) : null;      // 넣은 선수의 산 세리머니: 자리 · 방향 · 동료가 이것을 본다 (stage/venuecam.js · goalview.js)
    const out = (gc && gc.view(match, frame, pt, plan)) || this.goalView.frame(match, frame);
    if (was === 'net' && this.part === 'celeb' && out && plan && this.fx.goalPaper) {
      const s = out.match.players[plan.star], team = match.teams && match.teams[g.team];
      this.fx.goalPaper(s.x, s.z, plan.yaw, team && team.colors ? team.colors.primary : null);
    }
    return out;
  }

  _leave(match, hard) {
    const was = this.mode;
    this.mode = '';
    if (was === 'replay') {
      this._bars(0);
      this._hud(false);
      this.pathOn = false;
      const fx = this.fx, ctx = this.ctx;
      if (fx.feel && fx.feel.setQuiet) fx.feel.setQuiet(false);
      if (fx.ballFx) fx.ballFx.reset();
      if (match && ctx.chars && ctx.chars.resync) ctx.chars.resync(match);
      if (ctx.camera && ctx.camera.undrive) ctx.camera.undrive(0, match);
      if (this.dom) this.dom.skip.classList.remove('rp-on');
      this.hintOn = false;
    }
    if (hard) { this.tag.until = -1; if (this.dom && this.tag.shown) { this.tag.shown = false; this.dom.tag.style.display = 'none'; } }
  }

  // ── 다시 보기 ───────────────────────────────────────────────────────────

  _frame(abs) { return this.frames[((abs % RING) + RING) % RING]; }

  /** 그 틱을 담은 프레임 (없으면 −1) */
  _absOf(tick, oldest) {
    for (let i = this.abs - 1; i >= oldest; i--) if (this._frame(i).tick <= tick) return i;
    return -1;
  }

  /** 창 길이 rt 안의 편집을 짠다. 버퍼에 골(save = 선방의 연출 정지면 그 선방)이 없으면 false */
  _plan(match, rt, save = null) {
    const m = this.mark, P = this.plan;
    P.one = false;
    if (!this.enabled() || !this.frames || rt <= 0) return false;
    if (!save && (m.goal < 0 || match.tick - m.goalTick > NET + CELEB + rt + 4)) return false;
    const oldest = Math.max(this.segAbs, this.abs - RING + 2);
    const last = this.abs - 1;
    const hit = save ? this._absOf(save.data ? save.data.tick : -1, oldest) : m.goal;
    if (hit < 0 || hit - 4 < oldest) return false;
    P.hit = hit; P.gk = save ? save.by : -1;
    if (!save) return this._planOne(match, rt, oldest, last, hit);
    // 각도 B: 골(선방) −before 부터, 느리게. 그물(손)에 닿는 프레임에서 freeze 틱 멈춘다
    const b0 = Math.max(oldest, hit - (save ? S.lead : B.before));
    const wGoal = this._frame(hit).wt;
    const netAbs = save ? hit : m.net > m.goal ? Math.min(m.net, last) : Math.min(last, m.goal + 4);
    // 각도 A: 킥 −before → +after (필살 슛은 발동 −specialLead 부터). 킥이 버퍼에 없으면 A 를 건너뛴다
    let a0 = -1, a1 = -1;
    const k = m.rel >= oldest && m.rel <= hit ? m.rel : m.kick;
    if (k >= oldest && k < hit && hit - k <= (A.maxGap ?? 200)) {    // 한참 전의 킥(튕겨 나온 공을 밀어 넣은 골 …)은 A 를 건너뛴다
      const lead = save ? S.kickLead : k === m.rel ? A.specialLead ?? 10 : A.before;
      a0 = Math.max(oldest, k - lead);
      a1 = Math.min(hit - 1, k + (save ? S.kickAfter : A.after + (k === m.rel ? 20 : 0)));
      if (a1 - a0 < 8) { a0 = -1; a1 = -1; }
    }
    const aLen = a0 >= 0 ? Math.round((this._frame(a1).wt - this._frame(a0).wt) / A.speed) : 0;
    P.a0 = a0; P.a1 = a1; P.aLen = Math.min(aLen, Math.max(0, rt - (save ? 64 : 40)));
    P.b0 = b0; P.bLen = rt - P.aLen; P.netW = this._frame(netAbs).wt; P.netAbs = netAbs;
    P.wGoal = wGoal; P.last = last;
    P.total = rt; P.seg = ''; P.cursor = -1; P.idx = -1; P.kick = k;
    this._sceneA(match);
    this._sceneB(match);
    this._enter(match);
    return true;
  }

  /** 골: 킥 조금 앞부터 그물까지 끊지 않고. 공이 나는 동안을 flightTicks 에 맞춰 늘이거나 줄이고(눈이 따라갈 빠르기), 그물에서 잠깐 멈춘 뒤 느리게 흘린다 */
  _planOne(match, rt, oldest, last, hit) {
    const m = this.mark, P = this.plan;
    const k0 = m.rel >= oldest && m.rel <= hit ? m.rel : m.kick;
    const known = k0 >= oldest && k0 < hit && hit - k0 <= (O.maxGap ?? 150);
    if (!known) {                                                       // 찬 기록이 없는 골(몸에 맞고 들어간 공 · 밀어 넣기): 공이 순간 이동한 자리(재개 · 떨구기) 앞은 보이지 않는다
      for (let i = hit; i > Math.max(oldest, hit - 90); i--) {
        const p = this._frame(i).ball, q = this._frame(i - 1).ball;
        if (Math.hypot(p.x - q.x, p.z - q.z) > 1.2) { oldest = i; break; }
      }
    }
    const kick = known ? k0 : Math.max(oldest, hit - 40);
    const netAbs = m.net > m.goal ? Math.min(m.net, last) : Math.min(last, m.goal + 4);
    const wK = this._frame(kick).wt, wN = this._frame(netAbs).wt, wL = this._frame(last).wt;
    const flight = Math.max(1, wN - wK);
    const vf = clamp(flight / O.flightTicks, O.speedMin, O.speedMax);
    const nf = flight / vf;
    // 남는 시간은 킥 앞을 더 길게: 킥으로 이어지는 드리블 · 패스가 보인다
    const nl = Math.max(O.lead / O.leadSpeed, rt - nf - O.freeze - O.afterTicks);
    const w0 = Math.max(this._frame(oldest).wt, wK - nl * O.leadSpeed);
    const lead = (wK - w0) / O.leadSpeed;
    let w = w0;
    const n = Math.min(this.warp.length - 1, rt + 2);
    let stop = O.freeze;
    for (let u = 0; u <= n; u++) {
      this.warp[u] = w;
      let v = O.leadSpeed + (vf - O.leadSpeed) * smooth((u - lead + 5) / 10);       // 킥을 앞뒤로 10틱에 걸쳐 빠르기를 바꾼다
      if (w >= wN - 1e-6) { if (stop > 0) { stop -= 1; v = 0; } else v = O.afterSpeed; } else if (w + v > wN) v = wN - w;
      w = Math.min(wL, w + v);
    }
    P.one = true; P.a0 = Math.max(oldest, this._absAt(w0, oldest)); P.a1 = last; P.aLen = rt; P.b0 = P.a0; P.bLen = 0;
    P.netW = wN; P.netAbs = netAbs; P.wGoal = this._frame(hit).wt; P.last = last;
    P.total = rt; P.seg = ''; P.cursor = -1; P.idx = -1; P.kick = kick;
    this._sceneOne(match);
    this._enter(match);
    return true;
  }

  /** 세계 시간 w 를 담은 프레임 */
  _absAt(w, oldest) {
    let i = this.abs - 1;
    while (i > oldest && this._frame(i).wt > w) i -= 1;
    return i;
  }

  /** 카메라의 길: 슈터의 뒤 조금 위에서 떠나 공을 따라 골문 앞까지. 옆으로는 경기장 안쪽으로 비켜 선다 */
  _sceneOne() {
    const P = this.plan, s = this.so, F = BALANCE.field;
    const m = this.mark, fk = this._frame(P.kick);
    // 떠나는 자리는 이 골을 만든 선수의 뒤. 필살기에서 시작하면 그것을 쓴 선수다 (kickBy 는 앞서 슛한 다른 선수일 수 있다 — 그 뒤에서 떠나면 놓는 순간 카메라가 튄다)
    const by = P.kick === m.rel ? m.spBy : P.kick === m.kick ? m.kickBy : -1;
    const sp = (by >= 0 && fk.players[by]) || fk.ball;
    const e = this._frame(P.hit).ball;
    s.sx = sp.x; s.sz = sp.z; s.ex = e.x; s.ez = clamp(e.z, -F.goal.halfWidth, F.goal.halfWidth);
    let dx = s.ex - s.sx, dz = s.ez - s.sz;
    let l = Math.hypot(dx, dz);
    const gs = Math.sign(e.x) || 1;
    if (l < 1.5) { dx = gs; dz = 0; l = Math.max(l, 1); }
    // 골라인과 나란한 각에서 온 슛은 골문 쪽으로 조금 튼다: 뒤에서 보아도 그물 안이 보이게
    let fx = dx / Math.hypot(dx, dz), fz = dz / Math.hypot(dx, dz);
    if (fx * gs < 0.5) { fx = gs * 0.5; fz = (Math.sign(fz) || 1) * Math.sqrt(0.75); }
    s.fx = fx; s.fz = fz; s.D = l;
    let lx = fz, lz = -fx;
    const inside = s.sz >= 0 ? -1 : 1;
    if (Math.sign(lz || inside) !== inside) { lx = -lx; lz = -lz; }
    s.lx = lx; s.lz = lz;
    s.wKick = fk.wt; s.keep = O.keep || 0; s.fly = this._frame(P.netAbs).wt - fk.wt;
    // 공을 키우는 필살 슛(거인 슛, 지름 2.2 m): 더 뒤에서, 더 높이 본다. 그대로면 공이 화면의 셋째를 덮어 골문도 골키퍼도 보이지 않는다
    let size = 1;
    const big = fk.one.col('scale');
    if (big >= 0) for (let i = P.kick; i <= P.hit; i += 2) size = Math.max(size, this._frame(i).one.num[big] || 1);
    s.back = size > 3 ? BIG.back : O.back; s.endBack = size > 3 ? BIG.endBack : O.endBack;
    const high = size > 3 ? BIG.heights : O.heights;
    // 떠나는 자리(킥이 잘 보이는 쪽) → 서는 자리(그물 속 공이 골키퍼 · 기둥에 가리지 않는 쪽)를 차례로 고른다. 사이는 끊지 않고 한 번에 옮겨 간다
    const from = Math.max(P.a0, P.kick - 8);
    s.end = NaN; s.h2 = NaN;
    this._pick(O.sides, high, from, Math.min(P.last, P.netAbs), by, false);
    this._pick(O.ends, high, Math.round(lerp(P.kick, P.hit, 0.6)), P.last, -1, true);
    this._pick(O.sides, high, from, Math.min(P.last, P.netAbs), by, false);      // 서는 자리가 정해졌다: 떠나는 자리를 한 번 더 — 같은 값이면 덜 도는 쪽
  }

  /** 후보 자리마다 공이 사람 · 기둥에 가리는 프레임을 세어 가장 잘 보이는 자리를 고른다. end = 서는 자리를 고르는 차례 (떠나는 자리에서 멀수록 조금 비싸다) */
  _pick(sides, heights, from, to, by, end) {
    const P = this.plan, s = this.so, n = 16, side0 = s.side, h0 = s.h;
    let best = Infinity, bs = sides[0], bh = heights[0];
    const M0 = this._frame(from).men;
    this.cols = { id: M0.col('id'), x: M0.col('x'), y: M0.col('y'), z: M0.col('z'), state: M0.col('state') };
    const B0 = this._frame(from).one, X = B0.col('x'), Y = B0.col('y'), Z = B0.col('z');
    for (let hi = 0; hi < heights.length; hi++) {
      for (let si = 0; si < sides.length; si++) {
        let cost;
        if (end) { s.end = sides[si]; s.h2 = heights[hi]; cost = Math.abs(s.end - side0) * 0.16 + Math.abs(s.h2 - h0) * 0.3; }
        else { s.side = sides[si]; s.h = heights[hi]; cost = si * 0.12 + hi * 0.35 + (Number.isFinite(s.end) ? Math.abs(s.side - s.end) * 0.16 + Math.abs(s.h - s.h2) * 0.3 : 0); }
        // 값은 더해지기만 한다: 지금까지의 가장 나은 자리보다 커지면 거기서 그만 센다 (고르는 자리는 끝까지 센 것과 같다)
        for (let i = 0; i <= n && cost < best; i++) {
          const f = this._frame(Math.round(from + ((to - from) * i) / n)), b = f.one.num;
          this._camOne(f.wt, b[X], b[Y], b[Z]);
          cost += this._hidden(f, b[X], b[Y], b[Z], f.wt < s.wKick ? by : -1);
          if (f.wt <= s.wKick + 2 && by >= 0 && by < f.men.n) cost += this._hidden(f, f.men.num[by * f.men.cap + this.cols.x], 1.1, f.men.num[by * f.men.cap + this.cols.z], by) * 0.8;       // 차는 순간의 슈터도 보여야 한다
        }
        if (end && cost < best) {                                           // 공이 그물에 닿는 때와 멎는 때는 따로 무겁게: 마지막 그림에서 골키퍼 · 기둥이 공을 덮지 않게
          for (let i = 0; i <= 2; i++) {
            const f = this._frame(Math.round(lerp(Math.min(P.netAbs, P.last), P.last, i / 2))), b = f.one.num;
            this._camOne(f.wt, b[X], b[Y], b[Z]);
            cost += this._hidden(f, b[X], b[Y], b[Z], -1) * (O.restWeight ?? 4);
          }
        }
        if (Math.abs(this.cam.pos.z) > BALANCE.field.halfWidth + 1.5) cost += 3;
        if (cost < best - 1e-6) { best = cost; bs = sides[si]; bh = heights[hi]; }
      }
    }
    if (end) { s.end = bs; s.h2 = bh; s.side = side0; s.h = h0; } else { s.side = bs; s.h = bh; }
    P.cost = best;
  }

  /** 다시 보기 카메라에서 점 (x, y, z) 가 사람 몸 · 골대 기둥 · 광고판에 가리는가 (1) · 렌즈 바로 앞에 사람이 있는가 (0.5). own 은 세지 않는다 */
  _hidden(f, x, h, z, own) {
    const F = BALANCE.field, c = this.cam.pos, dx = x - c.x, dz = z - c.z, L2 = dx * dx + dz * dz || 1, L = Math.sqrt(L2);
    let n = 0;
    if (Math.abs(x) > F.halfLength && Math.abs(c.x) < F.halfLength) {       // 골라인을 넘은 공: 시선이 골문 안쪽으로 지나야 그물 속이 보인다
      const k = (Math.sign(x) * F.halfLength - c.x) / dx, zc = c.z + dz * k, yc = c.y + ((h || 0) - c.y) * k;
      if (Math.abs(zc) > F.goal.halfWidth - 0.12 && (Math.abs(zc) < F.goal.halfWidth + 0.2 || yc < 1.15)) return 1;
    }
    const { num, ref, cap, n: men } = f.men, K = this.cols;
    for (let i = 0, o = 0; i < men; i++, o += cap) {
      if (num[o + K.id] === own || ref[o + K.state] === 'out') continue;
      const px = num[o + K.x] - c.x, pz = num[o + K.z] - c.z, t = (px * dx + pz * dz) / L2;
      if (t < 0.02 || t > 1 - 0.2 / L) continue;
      const off = Math.abs(px * dz - pz * dx) / L;
      if (off > 0.5) continue;
      const y = c.y + ((h || 0) - c.y) * t;                             // 그 사람 자리에서 시선의 높이
      if (y < (num[o + K.y] || 0) + 1.8) return 1;
      if (t * L < 1.2) n = 0.5;
    }
    return n;
  }

  _camOne(w, bx, by, bz) {
    const c = this.cam, s = this.so, F = BALANCE.field;
    // 공이 슈터에게서 골문까지 간 몫. 부드럽게 떠나 부드럽게 선다
    const along = ((bx - s.sx) * s.fx + (bz - s.sz) * s.fz);
    // 찬 뒤 keep 틱까지는 슈터의 뒤에 남는다: 다리가 어떻게 빠지는지(슛 폼)가 보인 다음에 공을 따라간다
    const k = w < s.wKick ? 0 : smooth(clamp(along / Math.max(2, s.D), 0, 1)) * smooth((w - s.wKick - s.keep + 6) / Math.max(18, s.fly - s.keep + 14));
    const lead = clamp((w - s.wKick) / 24, -1, 0);                       // 킥 앞: 조금 더 뒤에서 다가온다
    const back = lerp(s.back - lead * 1.2, s.endBack, k);
    const ox = lerp(s.sx, s.ex, k), oz = lerp(s.sz, s.ez, k);
    const sd = lerp(s.side, Number.isFinite(s.end) ? s.end : s.side * 0.7, k);
    c.pos.x = ox - s.fx * back + s.lx * sd;
    c.pos.z = clamp(oz - s.fz * back + s.lz * sd, -F.halfWidth - 2.5, F.halfWidth + 2.5);
    c.pos.y = lerp(s.h, Number.isFinite(s.h2) ? s.h2 : s.h, k);
    // 보는 점: 킥 앞에는 슈터와 골문 사이, 찬 뒤에는 공과 골문 사이
    const e = smooth((w - s.wKick + 4) / 12);
    const hx = lerp(s.sx, s.ex, 0.35), hz = lerp(s.sz, s.ez, 0.35);
    const tx = lerp(bx, s.ex, 0.35), tz = lerp(bz, s.ez, 0.35);
    c.look.x = lerp(hx, tx, e); c.look.z = lerp(hz, tz, e);
    c.look.y = lerp(1.0, clamp(lerp(by, 1.1, 0.4), 0.5, 3.2), e);
    c.fov = O.fov;
  }

  _sceneA(match) {
    const P = this.plan, s = this.sa, m = this.mark;
    if (P.a0 < 0) return;
    const F = BALANCE.field;
    const fk = this._frame(P.kick);
    const by = m.kickBy >= 0 ? m.kickBy : (match.goal ? match.goal.scorer : -1);
    const sp = fk.players[by] || fk.ball;
    s.sx = sp.x; s.sz = sp.z;
    // 공이 떠난 방향 (킥 뒤 몇 걸음의 공 속도). 없으면 골문 쪽
    const fa = this._frame(Math.min(P.a1, P.kick + 3));
    let dx = fa.ball.vx || 0, dz = fa.ball.vz || 0;
    if (Math.hypot(dx, dz) < 3) { const g = this._frame(P.hit).ball; dx = g.x - sp.x; dz = g.z - sp.z; }
    const l = Math.hypot(dx, dz) || 1;
    s.fx = dx / l; s.fz = dz / l;
    // 옆으로 비켜 서는 쪽: 경기장 안쪽 (가까운 옆줄의 반대)
    let lx = s.fz, lz = -s.fx;
    const inside = sp.z >= 0 ? -1 : 1;
    if (Math.sign(lz || inside) !== inside) { lx = -lx; lz = -lz; }
    if (Math.abs(sp.z + lz * A.side - s.fz * A.back) > F.halfWidth + 3) { lx = -lx; lz = -lz; }
    s.lx = lx; s.lz = lz;
    s.wKick = fk.wt;
  }

  _sceneB(match) {
    const s = this.sb;
    const g = this._frame(this.plan.hit).ball;
    s.side = g.x >= 0 ? 1 : -1;
    s.bz = clamp(g.z, -BALANCE.field.goal.halfWidth, BALANCE.field.goal.halfWidth);
    s.cz = s.bz * 0.35 + (s.bz >= 0 ? -1 : 1) * B.side;
  }

  _enter(match) {
    const ctx = this.ctx, fx = this.fx;
    this.mode = 'replay';
    const put = (src, more, own) => { const h = new Shell(src, more); this.shells.push(h); return h.wear(own); };
    this.shells = [];                                                     // 진짜 경기를 원형으로 쓰지 않는다 (shell.js)
    this.ghostTeams = match.teams.map((t) => put(t, null, { ctrl: -1 }));
    const g = this.ghost = put(match, STAGED, { teams: this.ghostTeams, time: this.ghostTime, cine: null, clash: null, prompt: null, events: EMPTY, phase: 'play' });
    g.goalTick = this.mark.goalTick;                                      // sim 은 골 뒤에 stateTick 을 멈춰 둔다: 동료의 환호는 이 시계로 돈다 (chars/animmap.js mateRow)
    g.goalScene = !!this.plan.one;                                        // 발밑의 고리 · 이름표를 걷는다 (chars/markers.js)
    if (fx.feel && fx.feel.setQuiet) fx.feel.setQuiet(true);
    if (ctx.camera && ctx.camera.drive) ctx.camera.drive(this.cam, 'replay');
    this._hud(true);
    this._labels(match);
    this.pathOn = false;
    this.hintOn = false;
    if (this.dom && this.tag.shown) { this.tag.shown = false; this.dom.tag.style.display = 'none'; }
  }

  _labels(match) {
    const d = this.dom;
    if (!d) return;
    const m = this.mark, g = match.goal || {}, gk = this.plan.gk;
    d.labelText.textContent = this._t('replay.label');
    let who = '';
    const sc = match.players[gk >= 0 ? gk : g.scorer];
    if (sc) { try { who = this.ctx.data.getHero(this.ctx.data.whoOf(match, sc)).name; } catch { who = ''; } }
    let type = '';
    const sid = m.special && (m.spBy < 0 || m.spBy === g.scorer) ? m.special : m.special ? null : this._ownSpecial(g.special, sc);
    if (gk >= 0) type = this._t('banner.superSave');
    else if (g.own) type = this._t('replay.type.own');
    else if (sid) {
      try { type = this.ctx.data.getSpecial(sid).name || ''; } catch { type = ''; }
      if (!type) type = this._t('replay.type.special');
    } else {
      const key = (m.kind && m.kind !== 'normal' && TYPE_KEYS[m.kind]) || (m.style && TYPE_KEYS[m.style]) || (m.grade === 'perfect' ? 'replay.type.perfect' : 'replay.type.normal');
      type = this._t(key);
    }
    // 빠르기는 찬 순간의 값이다 (플레이의 팝업 · 결과 화면과 같은 수). 찬 기록이 없는 골은 줄을 넘을 때의 값
    const kicked = this.plan.kick === m.kick && !g.own ? m.shot : 0;
    const kmh = Math.round((gk >= 0 ? this._shotSpeed() : kicked || m.speed || g.speed || 0) * 3.6);
    d.who.textContent = who;
    d.who.style.display = who ? '' : 'none';
    d.type.textContent = type;
    d.type.style.display = type ? '' : 'none';
    d.kmh.textContent = kmh > 0 ? this._t('replay.kmh', { v: kmh }) : '';
    d.kmh.style.display = kmh > 0 ? '' : 'none';
    if (sc) this._side(match, sc.team);
    const by = this.ctx.input && this.ctx.input.lastDevice;
    d.skip.textContent = this._t(by === 'touch' ? 'replay.skipTouch' : 'replay.skip');
  }

  /** 이름 판과 꼬리표 끝의 구단 색 */
  _side(match, t) {
    const T = match.teams && match.teams[t], c = T && T.colors && T.colors.primary;
    this.dom.root.style.setProperty('--rp-c', c || '#434958');
  }

  /** 골에 적힌 필살기가 넣은 선수의 것이면 그 id */
  _ownSpecial(id, sc) {
    if (!id || !sc) return null;
    try { return this.ctx.data.getSpecial(id).hero === sc.heroId ? id : null; } catch { return null; }
  }

  /** 막은 슛의 빠르기: 선방 바로 앞 몇 프레임에서 가장 빠른 값 */
  _shotSpeed() {
    let v = 0;
    for (let i = this.plan.b0; i < this.plan.hit; i++) { const b = this._frame(i).ball; v = Math.max(v, Math.hypot(b.vx || 0, b.vy || 0, b.vz || 0)); }
    return v;
  }

  _replay(match, frame, u, rt) {
    const P = this.plan, g = this.ghost;
    for (let i = 0; i < this.shells.length; i++) this.shells[i].renew();
    const dt = frame && frame.dt > 0 ? frame.dt : 0;
    // 띠: 들어오고 (barsInSec) 끝에서 걷힌다
    const kin = clamp((u * TICK) / (RP.barsInSec || 0.15), 0, 1);
    const kout = clamp((rt - u) / OUT_TICKS, 0, 1);
    this._bars(Math.min(smooth(kin), smooth(kout)));
    if (!this.hintOn && u >= SKIP_AFTER && this.dom) { this.hintOn = true; this.dom.skip.classList.add('rp-on'); }
    // 어느 각도의 어느 세계 시간인가
    let seg, w, speed;
    if (P.one) {
      seg = 'O';
      const n = Math.min(this.warp.length - 2, Math.floor(u));
      speed = this.warp[n + 1] - this.warp[n];
      w = this.warp[n] + speed * clamp(u - n, 0, 1);
      if (!this.pathOn && P.seg === 'O' && w >= P.netW - 1e-6) this._buildPath();
    } else if (u < P.aLen) {
      seg = 'A'; speed = A.speed;
      w = this._frame(P.a0).wt + u * A.speed;
    } else {
      seg = 'B';
      const ub = u - P.aLen;
      const w0 = this._frame(P.b0).wt;
      const toNet = Math.max(0, (P.netW - w0) / B.speed);               // 그물 접촉까지의 재생 틱
      if (ub < toNet) { w = w0 + ub * B.speed; speed = B.speed; }
      else if (ub < toNet + B.freeze) { w = P.netW; speed = 0; }
      else { w = P.netW + (ub - toNet - B.freeze) * B.speed; speed = B.speed; }
      if (!this.pathOn && ub >= toNet) this._buildPath();
    }
    const lo = seg === 'B' ? P.b0 : P.a0;
    const hi = seg === 'A' ? P.a1 : P.last;
    if (seg !== P.seg) {
      // 각도가 바뀐다: 끊어 들어간다
      P.seg = seg; P.cursor = lo; P.idx = lo;
      this.pathOn = false;
      if (this.fx.ballFx) this.fx.ballFx.reset();
      if (this.dom) this.dom.angle.textContent = seg === 'O' ? '' : seg === 'A' ? '1' : '2';
      this._resync = true;
    }
    // w 가 놓인 두 프레임 (cursor 는 앞으로만 간다)
    let i = P.cursor;
    while (i < hi && this._frame(i + 1).wt <= w) i += 1;
    P.cursor = i;
    const f0 = this._frame(i), f1 = this._frame(Math.min(hi, i + 1));
    const span = f1.wt - f0.wt;
    const a = i >= hi ? 1 : span > 1e-6 ? clamp((w - f0.wt) / span, 0, 1) : 1;
    const cur = i >= hi ? f0 : f1;                                       // 그 프레임의 px · py · pz 가 앞 프레임의 자리다
    g.players = cur.players; g.ball = cur.ball;
    if (cur.ents.length !== cur.nEnts) cur.ents.length = cur.nEnts;
    g.ents = cur.ents;
    g.tick = cur.tick; g.simTick = cur.sim;
    this.ghostTime.scale = speed; this.ghostTime.vis = speed;
    if (frame) frame.worldDt = dt * speed;
    if (this._resync) {
      this._resync = false;
      if (this.ctx.chars && this.ctx.chars.resync) this.ctx.chars.resync(g);
    }
    // 지나온 프레임의 사건을 다시 낸다 (불꽃 · 먼지 · 그물 — 조용한 모드)
    const upto = i >= hi ? hi : i + 1;
    while (P.idx < upto) {
      P.idx += 1;
      const evs = this._frame(P.idx).evs;
      for (let k = 0; k < evs.length; k++) this._emit(evs[k], g);
    }
    this._camera(seg, w, cur, f0, a);
    this.out.match = g;
    this.out.alpha = a;
    return this.out;
  }

  _emit(ev, g) {
    const t = ev.type, ctx = this.ctx;
    try {
      if (FX_EVENTS[t]) this.fx.onEvent(ev, g);
      if (CHAR_EVENTS[t] && ctx.chars) ctx.chars.onEvent(ev, g);
      if (NET_EVENTS[t]) {
        const st = ctx.stage && ctx.stage.active && ctx.stage.active.goals;
        if (st) { if (t === 'net') st.onNet(ev); else if (t === 'goal') st.onGoal(ev); else st.onPost(ev); }
      }
    } catch { /* 다시 보기의 곁가지 — 빠져도 된다 */ }
  }

  _camera(seg, w, cur, f0, a) {
    const c = this.cam, b = cur.ball;
    const bx = lerp(b.px ?? b.x, b.x, a), by = lerp(b.py ?? b.y, b.y, a), bz = lerp(b.pz ?? b.z, b.z, a);
    if (seg === 'O') this._camOne(w, bx, by, bz);
    else if (seg === 'A') {
      // 슈터 뒤 낮게 (1.0 m): 차기 전에는 슈터의 등과 골문, 찬 뒤에는 날아가는 공을 따라 고개를 든다
      const s = this.sa, P = this.plan;
      const k = clamp((w - this._frame(P.a0).wt) / Math.max(1, this._frame(P.a1).wt - this._frame(P.a0).wt), 0, 1);
      const push = 0.9 * smooth(k);
      c.pos.x = s.sx - s.fx * (A.back - push) + s.lx * A.side;
      c.pos.z = s.sz - s.fz * (A.back - push) + s.lz * A.side;
      c.pos.y = A.height;
      const e = smooth((w - s.wKick + 2) / 10);
      const hx = s.sx + s.fx * 2.4, hz = s.sz + s.fz * 2.4;
      c.look.x = lerp(hx, bx, e); c.look.y = lerp(1.25, Math.max(0.6, by), e); c.look.z = lerp(hz, bz, e);
      c.fov = A.fov;
    } else if (this.plan.gk >= 0) {
      // 골키퍼 앞쪽 옆에서 낮게: 몸을 던지는 골키퍼와 손에 닿는 공, 뒤로 골문이 보인다
      const s = this.sb, F = BALANCE.field, P = this.plan, gk = cur.players[P.gk] || b;
      const k = clamp((w - this._frame(P.b0).wt) / Math.max(1, P.netW - this._frame(P.b0).wt), 0, 1);
      const gx = lerp(gk.px ?? gk.x, gk.x, a), gz = lerp(gk.pz ?? gk.z, gk.z, a), out = s.bz >= 0 ? -1 : 1;
      c.pos.x = s.side * (F.halfLength - S.out + 0.9 * smooth(k));
      c.pos.y = S.height;
      c.pos.z = s.bz * 0.5 + out * S.side;
      c.look.x = lerp(gx, bx, 0.35); c.look.y = clamp(lerp(1.1, by, 0.4), 0.6, 2.2); c.look.z = lerp(gz, bz, 0.5);
      c.fov = S.fov;
    } else {
      // 골문 뒤 반대 각: 그물 너머로 날아오는 공과 몸을 던지는 골키퍼. 공을 따라가며 조금 다가선다
      const s = this.sb, F = BALANCE.field, P = this.plan;
      const k = clamp((w - this._frame(P.b0).wt) / Math.max(1, P.netW - this._frame(P.b0).wt + 6), 0, 1);
      c.pos.x = s.side * (F.halfLength + F.goal.depth + B.behind - 0.5 * smooth(k));
      c.pos.y = B.height;
      c.pos.z = s.cz;
      const mx = s.side * (F.halfLength - 2.2);
      const tr = B.track ?? 0.8;
      c.look.x = lerp(mx, bx, tr); c.look.y = lerp(1.0, clamp(by, 0.2, 2.6), tr); c.look.z = lerp(s.bz * 0.5, bz, tr);
      c.fov = B.fov;
    }
  }

  /** 공 궤적 선: 킥(없으면 B 의 첫 프레임)부터 그물 접촉까지의 공 자리 */
  _buildPath() {
    const P = this.plan, T = this.path;
    this.pathOn = true;
    const from = P.kick >= P.b0 - 200 && P.kick >= 0 && P.kick >= Math.max(this.segAbs, this.abs - RING + 2) ? P.kick : P.b0;
    const to = P.netAbs;
    const C = RP.path || { width: 0.1, color: '#FFD23C' };
    T.reset();
    T.style(1e9, C.width, C.color, C.color, false, 0);
    const n = Math.max(1, to - from);
    const step = Math.max(1, Math.ceil(n / (T.n - 2)));
    let t = 0;
    for (let i = from; i <= to; i += step) { const b = this._frame(i).ball; t += 1; T.push(b.x, b.y, b.z, t); }
    const e = this._frame(to).ball;
    T.push(e.x, e.y, e.z, t + 1);
    this.pathNow = t + 1;
  }

  /** Fx.update 안 (띠 조각을 올리기 앞): 공 궤적 선 */
  draw(fx) {
    if (this.mode !== 'replay' || !this.pathOn) return;
    this.path.draw(fx.streak, fx._cam, this.pathNow, NaN, NaN, NaN);
  }
}

const TYPE_KEYS = Object.freeze({
  header: 'replay.type.header', diving: 'replay.type.diving', overhead: 'replay.type.overhead', volley: 'replay.type.volley', scissor: 'replay.type.scissor',
  curl: 'replay.type.curl', knuckle: 'replay.type.knuckle', chip: 'replay.type.chip', low: 'replay.type.low',
});
