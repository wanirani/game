// src/gfx/chars.js — 배우 열 명과 공 (ARCHITECTURE 12.3 · 13.3 · 14 · 15절). 담당 gfx-chars.
//# allFunctionsCalledOnLoad
// load: 클립 묶음(animlib) · 영웅 GLB(없으면 대역 인형) · 공 모델. 배우는 (영웅 · 유니폼 색 · 칸) 열쇠로 모아 두었다가
// 다음 경기에 다시 쓴다 (캐러셀이 경기를 자주 바꿔도 load 가 가볍다).
// sync: 상태만 읽어 자리 · 방향 · 자세(14장) · 공 · 표시를 맞춘다. 발동 동작의 높이 띄우기와 공에 발을 맞추는 미세 이동은 그림에서만.

import * as THREE from './three.js';
import { createAnimLib } from './animlib.js';
import { BALANCE } from '../data/index.js';
import { createProcAnim } from './chars/procanim.js';
import { createClipSource } from './chars/animator.js';
import { Actor, buildModel, triangleCount } from './chars/actor.js';
import { buildPlaceholder, plateLetter, preloadPlateFont, clarifyKits } from './chars/placeholder.js';
import { liftOf, GUARD_ANIM, LAUNCH_ANIM, introClip } from './chars/animmap.js';
import { airBake, airTrapped, airSaved, airPalm, AIR_OLD, THROW_LAG } from './chars/airmap.js';
import { partyClips, pairClips, habitOf, partyOf } from './chars/party.js';
import { LEG } from './chars/joy.js';
import { embrace } from './chars/embrace.js';
import { KICKS, KICK_CLIPS } from './chars/kicks.js';
import { Markers } from './chars/markers.js';
import { BallView } from './chars/ball.js';
import { BALL_LOOK } from './flightlook.js';
import { forgetGLB } from './gltf.js';
import { again } from '../core/retry.js';
import { hyp2, hyp3 } from '../core/math.js';
import { breathe } from '../core/slice.js';

const HERO_H = 1.8;
const ALIGN_MAX = 0.6;                 // 14.5절: 공에 발을 맞추는 이동의 한도 (m)
const ALIGN_BACK_TICKS = 10;           // release 뒤 되돌리는 틱
// 뿌리 돌림 · 기울임(animmap 의 LAUNCH_ROOT): 준비 동작의 진행(liftV)을 따라 이 구간에서 들어오고, release 뒤 이 틱 동안 되돈다
const ROOT_IN = Object.freeze([0.1, 0.8]);
const TILT_IN = Object.freeze([0.45, 1]);
const ROOT_BACK_TICKS = 18;
const FAR = 2.2;                                             // 화면 밖으로 이만큼(m) 벗어난 몸은 마무리를 쉰다 (_outside)
const BALL_SNAP = Object.freeze({ jump: 0.5, sec: 0.12, judged: 0.04, judgedSec: 0.55, thrownSec: 0.24 });   // 공 그림: 한 틱에 이보다 크게 튀면 이 시간 동안 따라간다 (sim 은 그대로)
const BALL_GHOST = 0.4;                  // 골키퍼를 덮은 거대한 공의 진하기 (_ballClear)
const BALL_VIS = BALANCE.ball.visual;                        // 가진 공은 ownedJump · ownedSec (FOOTBALL2 3.7 — sim 의 터치 · 받기가 튐을 없앴으므로 작게)
const POOL_KEEP_LOADS = 2;             // 이만큼의 load 동안 쓰이지 않은 배우는 치운다: 이 경기와 바로 앞 경기의 사람만 들고 있다
const WALK_SPEED = 1.5;                // 시간 정지의 걷기 (m/s, 그림 전용)
// 연출 카메라(필살기의 low · dolly 샷, 골망 카메라 …)가 선수 몸 바로 앞(수평 CAM_NEAR m 안, 머리 높이 아래)에 오면 그 선수를 그리지 않는다.
// 우연히 카메라 앞에 선 선수가 화면 절반을 덮어 4박자(BRIEF 5.1)가 안 보였다. 주인공(시전자 · 공 가진 선수 · 격돌의 둘 · 연출 중)은 빼고.
// 중계 카메라는 언제나 이보다 멀다. 샷의 주인공은 2.3 m 넘게 떨어져 있다 (20.10절 low 2.7 m · dolly 3 m).
const CAM_NEAR = 1.8;
const WAY_NEAR = 3.2;                  // 필살 슛의 카메라 앞에서는 이 거리까지: 등이나 모자가 차는 선수와 공을 덮지 않게 (한 번 걷으면 0.6 m 더 멀어질 때까지)
const VEIL = Object.freeze({ alpha: 0.22, body: 0.95, ball: 0.7, keep: 0.25, till: 18, out: 7, back: 4 });      // 준비 동작에서 차는 선수(body) · 발밑의 공(ball)을 이만큼(m) 안에서 가린 선수의 진하기. till = 발사 뒤 이 틱까지, out · back = 1초에 변하는 양
const CAM_NEAR_TOP = 0.5;              // 카메라가 키 + 이만큼보다 높으면 내려다보는 샷이라 가리지 않는다
// 낮은 fps 의 판정: 지난 프레임들의 평균(1/8 씩 따라감)이 lowFpsAt 아래로 내려가면 켜고, 이만큼 넘어서야 끈다 (경계에서 껐다 켰다 하지 않게)
const FPS_OFF = 40;
/** 크로스가 끝나는 사건 (낙하지점 고리를 거둔다) */
const CROSS_END = Object.freeze({ kick: 1, trap: 1, possession: 1, catch: 1, parry: 1, goal: 1, ballBounce: 1, ballBody: 1, ballWall: 1, phase: 1 });
const DEFAULT_KITS = [
  { primary: '#2F6FD6', secondary: '#F2F2F2', accent: '#FFD23F' },
  { primary: '#D63A2F', secondary: '#20242C', accent: '#F2F2F2' },
];
/** 경기 전에 미리 구워 둘 클립 (처음 트는 순간의 멈칫을 줄인다) */
const PREBAKE = ['idle', 'ready', 'gk_ready', 'run', 'sprint', 'walk', 'dribble', 'backpedal', 'strafe_l', 'strafe_r', 'run_stop',
  ...KICK_CLIPS, 'chip', 'jump', 'land', 'header', 'volley', 'punch1', 'punch2', 'punch3', 'kick_high',
  'slide_tackle', 'fl_roll', 'spin_move', 'fl_hit', 'fl_hit_l', 'fl_hit_r', 'hit_light', 'fl_back', 'fl_fwd', 'fl_drop', 'fl_up', 'stun', 'gk_dive_r', 'gk_dive_l',
  'gk_catch_high', 'carry', 'cheer', 'power_up', 'block_hit'].filter((n) => !AIR_OLD.has(n));      // 새 동작이 대신하는 것은 굽지 않는다

/** 축하 · 아쉬움의 클립 묶음 */
const PARTY_GROUP = 'joy2';
/** prepare 없이 시작한 경기(실험실)에서만: 축하 묶음을 받기 시작하는 때(경기 시작 뒤 ms)와 한 사람씩 굽는 틈(ms) */
const PARTY_LATE = Object.freeze({ ms: 1500, gap: 60 });
/** 묶기 전에 무기 · 줄인 몸을 기다리는 시간 (ms). 넘기면 그것만 따로 그린다 */
const LATE_WAIT = 4000;
/** 스타일 상점의 동작 표 (chars/stylemove.js). 경기와 상점에서만 쓰므로 늦게 읽는다 (_loadMotion) */
let STYLE = null;
/** 이 경기에서 틀 수 있는 클립의 목록 (chars/stock.js). STYLE 과 같은 때에 읽는다 */
let STOCK = null;
/** 축하 묶음의 클립을 몸에 맞추는 옷 (chars/joywear.js). 같은 때에 읽는다 */
let WEAR = null;
/** 산 세리머니가 시작하는 골 장면의 틱. 이 뒤에 고른 것은 받지 않는다 */
const CELE_AT = (BALANCE.match.goal.netCamTicks ?? 104) + 24;
/** 이 경기에서 그 선수가 쓰는 스타일 (상점의 { cele, shot, drib, turn }) | null */
function wearOf(match, id) { const c = match.cfg && match.cfg[id < 5 ? 'home' : 'away'], s = c && c.slots && c.slots[id % 5]; return (s && s.def && s.def.style) || null; }

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
/** 공에 발 맞추기를 비운다 (평행 이동 · 뿌리 돌림 · 기울임 · release 때의 값) */
function clearAlign(al) {
  al.x = al.y = al.z = 0;
  al.yaw = 0; al.tilt = 0; al.ax = 0; al.az = 0;
  al.rx = undefined; al.ryaw = 0; al.rtilt = 0;
}
const lerp = (a, b, t) => a + (b - a) * t;
const smoothstep = (a, b, x) => { const t = clamp((x - a) / ((b - a) || 1e-6), 0, 1); return t * t * (3 - 2 * t); };
function lerpAngle(a, b, t) {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2; else if (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}
const colorsKey = (c) => (c ? [c.primary, c.secondary, c.accent].join('/') : '-');

/** ctx.assets 위에 animlib 이 쓰는 fetch 모양을 씌운다 ({ ok, status, json(), arrayBuffer() }) */
function assetsFetch(assets) {
  return async (url) => {
    const isJson = /\.json$/i.test(url);
    const data = assets ? await (isJson ? assets.json(url) : assets.buffer(url)) : null;
    return { ok: data != null, status: data != null ? 200 : 404, json: async () => data, arrayBuffer: async () => data };
  };
}

const FACE_WAIT_MS = 6000;             // 읽어 들이는 화면에서 초상 열 장을 기다리는 한도. 넘기면 찍히는 대로 채운다

/**
 * 일반 선수의 초상 · 컷인으로 가는 문 (ctx.portraits). portrait.js 는 `ext` 를 가진 선수를 처음 그릴 때에만 들어온다
 * paint(canvas, def, team, then): 찍어 둔 것이면 바로 그리고 참. 아니면 거짓을 주고, 찍는 대로 덮어 그린 뒤 then 을 한 번 부른다
 * hold() → 놓는 함수: 경기를 읽는 동안 then 을 준 그림(HUD 의 얼굴)은 이 경기의 배우가 설 때까지 기다린다. 동작을 굽는 시간이 길어 HUD 가 먼저 물으면 사진만 찍을 몸을 열 개 더 만들었다
 */
function portraitDoor(ctx) {
  let P = null, wait = null, held = null;
  const open = () => (wait = wait || again(() => import('./portrait.js')).then((m) => (P = m.createPortraits(ctx)), () => (wait = null)));
  return {
    open,
    paint(canvas, def, team, then) {
      if (P && P.paintNow(canvas, def, team)) return true;
      Promise.all([open(), then ? held : null]).then(([p]) => p && p.paint(canvas, def, team)).then((done) => { if (done && then) then(); });
      return false;
    },
    hold() { let go = null; const mine = held = new Promise((r) => { go = r; }); return () => { if (held === mine) held = null; go(); }; },
    cutNow: (def, special, team, mirror) => (P ? P.cutNow(def, special, team, mirror) : null),
    faceNow: (def, team) => (P ? P.faceNow(def, team) : null),
    still: (def, what, wanted) => open().then((p) => p && p.still(def, what, wanted)),     // 커리어 화면의 큰 사진 → { href, box } | null
    stillNow: (def, what) => (P ? P.stillNow(def, what) : null),
    lookRoom: () => import('./lookroom.js').then((m) => m.openLookRoom(ctx)),     // 외형을 고르는 화면과 스타일 상점의 선수 → { el, show, turn, fling, close } (lookroom.js)
    warmLookRoom: () => import('./lookroom.js').then((m) => m.warmLookRoom(ctx)),
    get endScene() { return !!STYLE && STYLE.endScene; },                                    // 이긴 경기의 끝에 산 세리머니를 하는가 (chars/stylemove.js). 상점의 골키퍼 안내가 읽는다
  };
}

export class Chars {
  constructor(ctx) {
    this.ctx = ctx;
    if (!this.forcePlaceholder()) ctx.portraits = portraitDoor(ctx);
    this.actors = [];
    this.ballView = new BallView(ctx);
    this._stop = 0;
    this.ball = this.ballView.object;
    this.markers = new Markers(ctx);
    this.proc = createProcAnim(THREE);
    this.lib = null;
    this.libPromise = null;
    this.src = createClipSource(null, this.proc);
    this.pool = [];                    // { key, actor, used: load 번호, busy }
    this.prepared = [];                // load 가 이 경기에 마련한 배우 (선수 번호 순)
    this.loads = 0;
    this.celeSel = null;               // 골 장면에서 고른 세리머니 { goal, pid, id }
    this.celeNow = { goal: null, row: null };
    this.celeOn = null;
    this.free = new Set();             // createActor 로 만든 경기 밖 배우
    this.match = null;
    this.kits = null;                  // 이 경기에서 실제로 입힌 두 팀 색 [홈, 원정] (resolveKits → clarifyKits). HUD · 컷인이 같은 색을 쓴다
    this.info = null;
    this.time = 0;
    this.resyncNext = false;
    this.batch = null;                 // 경기의 배우 묶음 (chars/batch.js)
    this.cines = new Map();            // id → { kind: 'api'|'cutin'|'clash'|'timestop', sim, moveTo, x, z, dist }
    this.ballPos = new THREE.Vector3();
    this.gravity = BALANCE.ball.gravityStd || 20;
    this._v = new THREE.Vector3();
    this._v2 = new THREE.Vector3();
    this._v3 = new THREE.Vector3();
    this._q = new THREE.Quaternion();
    this._axis = new THREE.Vector3();
    this.ballSnap = { has: false, resync: false, mode: '', by: 0, sec: BALL_SNAP.sec, palm: false, target: new THREE.Vector3(), off: new THREE.Vector3() };
    this.wide = true;      // 화면 밖을 가리지 않는다: sync 없이 _syncActor 만 부르는 곳(lookroom 의 초상)은 늘 이 값이다
    this.ballHold = { on: false, u: 0.5, t: 0, t0: 0, x: 0.5, y: 0.5, z: 0.5, bx: 0.5, by: 0.5, bz: 0.5, lx: 0.5, lz: 0.5, px: 0.5, py: 0.5, pz: 0.5, sx: 0.5, sy: 0.5, sz: 0.5, who: -1 };      // 찬 공을 발에 붙드는 두세 틱 (_kickHold)
    this.ballBend = new THREE.Vector3();                                                               // 이마로 휘어 오는 거리 (_steerBall)
    this._camPos = new THREE.Vector3();
    this._camOk = false;
    this._local = new THREE.Vector3();
    this._m = new THREE.Matrix4();
    this._q = new THREE.Quaternion();
    this._e = new THREE.Euler();
    this._pos = (id) => { const a = this.actors[id]; return a ? a.root.position : this._v3.set(0, 0, 0); };
    this._top = (id) => { const a = this.actors[id]; return a ? a.topY : HERO_H + 0.25; };
    this.path = null;                  // 공이 간 길 (fx/flightpath.js — 경기 그림에서만 읽는다)
    this._dtAvg = 1 / 60;
    this._special = (id) => { try { return id ? this.ctx.data.getSpecial(id) : null; } catch { return null; } };
  }

  // ───────────────────────── 받기 ─────────────────────────

  warn(msg) {
    const d = this.ctx.debug;
    if (d && d.warn) d.warn('chars', msg);
    else console.warn('[hk:chars] ' + msg);
  }

  /** 클립 묶음은 앱에 한 번만 받는다. 실패하면 그 경기는 절차 자세만 쓰고(경고 한 번) 다음 경기에 다시 받는다 */
  ensureLib() {
    if (!this.libPromise) {
      this._loadMotion();
      this.libPromise = (async () => {
        try {
          const lib = createAnimLib(THREE, { base: 'assets/clips/', fetch: assetsFetch(this.ctx.assets), breathe });
          await lib.init();
          await lib.load(lib.index.groups.map((g) => g.g).filter((g) => g !== PARTY_GROUP));   // 축하 묶음은 따로 (loadParty): 초상 · 상점은 이것 없이 연다
          return lib;
        } catch (e) {
          this.warn('clip library unavailable - procedural poses only (' + (e && e.message ? e.message : e) + ')');
          return null;
        }
      })().then(async (lib) => {
        await this._loadMotion();
        this.lib = lib && WEAR ? WEAR(lib) : lib;
        if (lib) this.src = createClipSource(lib, this.proc); else this.libPromise = null;       // 다음 경기에 다시 받아 본다
        return lib;
      });
    }
    return this.libPromise;
  }

  /** 축하 묶음: 메뉴에서 쉬는 동안(scenes/warm.js), 늦어도 막 뒤에서 받는다. 실패하면 그 경기는 예전 축하 그대로 (경고 한 번) */
  loadParty() {
    const lib = this.lib;
    if (!lib || !lib.index.groups.some((g) => g.g === PARTY_GROUP)) return Promise.resolve(false);
    if (!this.partyPromise) this.partyPromise = lib.load([PARTY_GROUP]).then(() => true, (e) => { this.warn('party clips unavailable (' + (e && e.message ? e.message : e) + ')'); this.partyPromise = null; return false; });
    return this.partyPromise;
  }

  /** 메뉴에서 쉬는 동안 (scenes/warm.js): 축하 묶음까지 받고, 다음 경기의 동작과 얼굴을 gap 의 틈에 조금씩 마련한다 (chars/idle.js). 하는 동안의 약속은 this.resting */
  async ahead(gap, squads = null) {
    if (await this.ensureLib() && await this.loadParty()) this.resting = import('./chars/idle.js').then((m) => m.ahead(this, gap, squads)).catch(() => {});      // 못 해도 막 뒤에서 다 한다
  }

  /** 이 경기의 배우가 축하 때 쓸 것을 하나씩 굽는다 (한 걸음에 하나) */
  * _partyJobs(match, actors) {
    for (let pI = 0, pS = match.players; pI < pS.length; pI++) { const p = pS[pI];
      const a = actors[p.id], h = habitOf(match, p.id);
      if (!a) continue;
      for (const n of [...partyClips(a.heroId, h, p.isGK), ...pairClips(match, p.id), ...(STYLE ? STYLE.styleClips(wearOf(match, p.id)) : [])]) yield a.animator._action(this.src.pick(n), 0);
      for (const k of ['cup', 'cam']) if (a.rig && a.rig[k] && this.ctx.stage && this.ctx.stage.precompile) yield this.ctx.stage.precompile(a.rig[k]);      // 손에 드는 것(찻잔 · 사진기)의 재질도 미리
    }
  }

  /** 이 경기에서 그 배우가 틀 수 있는 나머지를 하나씩 마련한다 (chars/stock.js). 섞는 차례는 처음 틀 때 정한다 (animator.js 의 spare) */
  * _stockJobs(match, actors) {
    const src = this.src, styled = (i) => (STYLE ? STYLE.styleClips(wearOf(match, i)) : []);
    for (const p of match.players) {
      const a = actors[p.id], an = a && a.animator;
      if (!an || !an.mo) continue;
      const def = this.hero(this.ctx.data.whoOf(match, p)), emotes = STOCK.emoteOf(src, match, p.id, a.heroId, styled);
      for (const n of STOCK.playOf(src, def, p.isGK, this._special)) yield an._action(src.pick(n), 0, true);
      for (const [n, ev] of STOCK.aimsOf(src, def, this._special)) if (!n.startsWith('proc:')) this.lib.pointOn(a.model, n, ev);
      for (const n of emotes) yield an._action(src.pick(n), 0, true);
      for (const n of [...STOCK.UPPER, ...(p.isGK ? STOCK.KEEPER_UPPER : []), ...emotes]) an._upperAction(src.pick(n), true);
      yield a;
    }
  }

  /** 막 뒤에서 (scenes/match.js): 이 경기의 클립을 여기서 다 마련한다. 축하 묶음은 올 때까지 기다린다 (assets.js 가 멎은 요청을 끊고 다시 받으므로 끝이 있다): 경기 중에는 무엇도 굽지 않는다 */
  async prepare(match) {
    this.partyFor = match;
    await this.loadParty();
    if (!this.lib) return;
    try {
      for (const job of this._partyJobs(match, this.prepared)) { void job; await breathe(); }
      if (STOCK) for (const job of this._stockJobs(match, this.prepared)) { void job; await breathe(); }
    } catch (e) { this.warn('clips not baked early (' + (e && e.message ? e.message : e) + ')'); }
    this.lib.rest(this.prepared.every((a) => a && a.generic));
  }

  /** 막 뒤에서, begin 뒤에 (scenes/match.js): 열 사람을 한 번에 그리게 잇고, 걸음을 걸어 둔다 */
  async ready() {
    const list = this.actors || [];
    await this._weave(list);
    if (this.actors !== list) return;
    for (const a of list) {
      const mo = a && a.animator && a.animator.mo;
      if (!mo || !mo.warm) continue;
      for (const job of mo.warm()) { void job; await breathe(); if (this.actors !== list) return; }
    }
  }

  /** 배우 묶음 (chars/batch.js, 17.7절): 몸 · 외곽선 · 무기 · 그림자를 저마다 그리지 않는다. 받지 못하면 예전처럼 한 사람씩 */
  async _weave(list) {
    const g = this.ctx.stage && this.ctx.stage.groups, p = this.ctx.params;
    if (!g || !list.length || (p && p.batch === 'off')) return;
    try {
      const late = Promise.all(list.map((a) => (a && a.settled ? a.settled() : null)));
      await Promise.race([late, new Promise((r) => { setTimeout(r, LATE_WAIT); })]);
      if (!this.batch) { const m = await again(() => import('./chars/batch.js')); this.batch = this.batch || new m.CharBatch(); }
      if (this.actors !== list) return;
      g.chars.add(this.batch);                                  // 배우들 다음에: 그리기 직전의 순회가 이 차례로 부른다
      await this.batch.build(list, !!(this.ctx.quality && this.ctx.quality.shadows), breathe);
      if (this.actors !== list) this.batch.release();
    } catch (e) { if (this.batch) this.batch.release(); this.warn('actors drawn one by one (' + (e && e.message ? e.message : e) + ')'); }
  }

  /** prepare 없이 시작한 경기(실험실): 필살기 · 골 장면이 아닌 때에 하나씩 */
  _partySoon() {
    clearTimeout(this._partyT);
    if (this.partyFor === this.match) return;
    const m = this.match, jobs = this._partyJobs(m, this.actors);
    const bake = () => {
      if (this.match !== m) return;
      const quiet = !m.cine && !(m.ball && m.ball.sp) && (m.phase === 'play' || m.phase === 'kickoff');
      if (quiet && jobs.next().done) return;
      this._partyT = setTimeout(bake, PARTY_LATE.gap);
    };
    this._partyT = setTimeout(() => { this.loadParty().then((ok) => { if (ok) bake(); }); }, PARTY_LATE.ms);
  }

  /** 동작 층 (motion.js, 14.8절)은 경기 그림에서만 — 늦게 읽는다. 실패하면 옛 두 층 섞기 그대로 (경고 한 번) */
  _loadMotion() {
    if (!this.moPromise) {
      const fail = () => { this.moPromise = null; };              // 다음 경기에 다시 받아 본다
      const motion = again(() => import('./chars/motion.js')).then(
        (m) => { this.Motion = m.Motion; },
        (e) => { fail(); this.warn('motion layer unavailable - old 2-layer blend (' + (e && e.message ? e.message : e) + ')'); },
      );
      const cheers = again(() => Promise.all([import('./chars/stylemove.js'), import('./chars/joywear.js'), import('./chars/stock.js')])).then(          // 세리머니의 표와 몸 (joywear.js 가 procparty.js 를 들인다)
        ([m, w, s]) => { STYLE = m; WEAR = w.wearJoy; STOCK = s; },
        (e) => { fail(); this.warn('cheers unavailable - old cheer pose (' + (e && e.message ? e.message : e) + ')'); },
      );
      this.moPromise = Promise.all([motion, cheers]);
    }
    return this.moPromise;
  }

  /** 공이 간 길(꼬리 · 지나간 줄 · 원소 자국)은 경기 그림에서만 — 늦게 읽는다. 실패하면 길 없이 (경고 한 번) */
  _loadPath() {
    if (!this.pathPromise) {
      this.pathPromise = again(() => import('./fx/flightpath.js')).then(
        (m) => { this.path = new m.FlightPath(this.ctx); this.markers.setCross(new m.CrossMark()); this._pathOn(); },
        (e) => { this.pathPromise = null; this.warn('flight paths unavailable (' + (e && e.message ? e.message : e) + ')'); },
      );
    }
    return this.pathPromise;
  }

  /** 튀고 날아가는 모자 · 신발의 조각(chars/capfly.js)은 차림이 있는 선수가 뛸 때만. 실패하면 모자가 머리에 붙어 있을 뿐이다 (경고 한 번) */
  _loadCaps() {
    if (!this.capsPromise) {
      this.capsPromise = again(() => import('./chars/capfly.js')).then(
        (m) => { this.caps = new m.CapFly(this); if (this.match) this.caps.begin(this.match); },
        (e) => { this.capsPromise = null; this.warn('hats do not fly (' + (e && e.message ? e.message : e) + ')'); },
      );
    }
    return this.capsPromise;
  }

  /** 길을 장면에 붙인다 (경기 중에만) */
  _pathOn() {
    const g = this.ctx.stage && this.ctx.stage.groups;
    if (!this.path || !this.match || !g) return;
    this.path.attach(g.fx || g.chars);
    this.path.setQuality(this.ctx.quality || {});
    this.path.reset();
  }

  /** 배우의 애니메이터에 동작 층을 붙인다 (이미 있으면 그대로) */
  _motion(actor) {
    const an = actor && actor.animator;
    if (this.Motion && an && !an.mo) an.mo = new this.Motion(an, { quality: this.ctx.quality || {} });
    return actor;
  }

  hero(id) { try { return this.ctx.data.getHero(id); } catch { return null; } }

  forcePlaceholder() { const p = this.ctx.params; return !!(p && (p.ph === true || p.ph === 1 || p.ph === '1')); }

  _kits(info) {
    try { if (info && info.home && info.away) return clarifyKits(this.ctx.data.resolveKits(info.home, info.away)); } catch { /* 기본 색 */ }
    return DEFAULT_KITS;
  }

  async load(info) {
    const free = this.ctx.portraits ? this.ctx.portraits.hold() : null;
    try {
      this.info = info || null;
      this.loads += 1;
      if (info && info.pitch && info.pitch.gravity) this.gravity = info.pitch.gravity;
      await this.ensureLib();
      this.loadParty();                                         // 아직이면 다른 것과 함께 받는다 (prepare 가 기다린다)
      const ids = (info && (info.who || info.heroIds)) || [];
      const kits = this._kits(info);
      const heroes = ids.map((id) => this.hero(id));
      await preloadPlateFont(heroes.map(plateLetter).join(''));
      const elements = new Set();
      for (const s of (info && info.specials) || []) if (s && s.element && (s.kind === 'shot' || s.kind === 'ultimate' || !s.kind)) elements.add(s.element);
      this.ballView.pitch = (info && info.pitch) || null;
      const ballP = Promise.all([this.ballView.load([...elements]), this._loadPath(), heroes.some((h) => h && h.gear) ? this._loadCaps() : null]);
      for (const e of this.pool) e.busy = false;
      this._evict(new Set(ids.map((x) => (x && x.id) || x)));      // 새 사람을 들이기 전에 먼저 치운다
      this.prepared = await Promise.all(ids.map((id, i) => this._acquire(heroes[i] || { id }, kits[i < 5 ? 0 : 1], i % 5 === 0 ? 'GK' : 'FIELD', i)));
      await ballP;
      await this._prebake(this.prepared, heroes);
      await this._airBake(this.prepared, heroes);
      this._evict();
      const list = this.prepared, men = list.map((actor, i) => ({ actor, def: heroes[i], colors: kits[i < 5 ? 0 : 1], role: i % 5 === 0 ? 'GK' : 'FIELD', team: i < 5 ? 0 : 1 }));
      if (this.ctx.portraits && men.some((m) => m.actor && m.actor.generic)) {
        const P = await this.ctx.portraits.open();
        if (P) { const shots = P.warm(men, () => this.prepared === list); free(); await Promise.race([shots, new Promise((r) => { setTimeout(r, FACE_WAIT_MS); })]); }
      }
    } catch (e) {
      this.warn('load failed: ' + (e && e.message ? e.message : e));
    } finally { if (free) free(); }
  }

  _poolKey(hero, colors, role, ph) { return (hero && hero.id) + (hero && hero.ext ? JSON.stringify([hero.look, hero.build]) : '') + '|' + (ph ? 'ph|' + colorsKey(colors) + '|' + role : 'glb'); }

  /** 열쇠가 맞는 쉬는 배우를 꺼내거나 새로 만든다 */
  async _acquire(hero, colors, role, id) {
    const ph = this.forcePlaceholder();
    const body = hero && hero.ext && !ph ? '|3d' + JSON.stringify([hero.no, hero.nameEn, hero.club, role === 'GK' ? colors.keeper : 0, ...(hero.gear ? [hero.gear] : [])]) : '';
    const keyPh = this._poolKey(hero, colors, role, true) + body, keyGlb = this._poolKey(hero, colors, role, false);
    const take = (k) => this.pool.find((e) => !e.busy && !e.lost && e.key === k && e.actor.animator.src === this.src);
    let e = (!ph && take(keyGlb)) || take(keyPh);
    if (!e) {
      await breathe();
      const built = await buildModel(hero, { placeholder: ph, assets: this.ctx.assets, colors, slotRole: role, warn: (m) => this.warn(m) });
      await breathe();
      const actor = this._makeActor(built, hero, colors, id);
      // lost = 몸을 받지 못해 인형이 섰다: 다음 경기에는 이 인형을 다시 쓰지 않고 몸을 새로 받는다
      e = { key: built.placeholder ? keyPh : keyGlb, actor, used: this.loads, busy: false, lost: built.reason === 'missing' && this.ctx.assets.mode === 'manifest' && (!!hero.ext || this.ctx.assets.has('heroes/' + hero.id + '.glb')) };
      this.pool.push(e);
    }
    e.busy = true;
    e.used = this.loads;
    return e.actor;
  }

  _makeActor(built, hero, colors, id) {
    return this._motion(new Actor(built, this.src, {
      id, hero, quality: this.ctx.quality || {}, lighting: this.ctx.stage && this.ctx.stage.lighting,
      warn: (m) => this.warn(m), special: this._special, colorsKey: colorsKey(colors),
    }));
  }

  /** begin 이 load 없이 불렸을 때: 대역 인형을 바로 (기다리지 않는다) */
  _placeholderNow(hero, colors, role, id) {
    const ph = buildPlaceholder(hero, colors, role);
    const built = { model: ph.scene, skinned: ph.skinned, placeholder: true, bones: ph.bones, tris: triangleCount(ph.scene), reason: 'late' };
    const actor = this._makeActor(built, hero, colors, id);
    this.pool.push({ key: this._poolKey(hero, colors, role, true), actor, used: this.loads, busy: true });
    return actor;
  }

  async _prebake(actors, defs) {
    if (!this.lib) return;
    for (let i = 0; i < actors.length; i++) { const a = actors[i]; if (!a) continue;
      const own = STOCK && KICK_CLIPS.every(this.src.has) ? STOCK.playOf(this.src, defs[i], i % 5 === 0, this._special) : null;      // 그 선수가 틀 일이 없는 것(남의 때리기 · 필드 선수의 골키퍼 동작)은 뺀다
      for (const n of PREBAKE) if (!own || own.has(n) || KICK_CLIPS.includes(n)) { a.animator._action(this.src.pick(n), 0); await breathe(); } else if (a.animator.mo) a.animator.mo.mix.hold(this.src.pick(n) + '#0');
      if (i < 10) for (let k = 0; k < 2; k++) { const n = introClip(i, k > 0); if (this.src.has(n)) a.animator._action(this.src.pick(n), 0); }
      const mo = a.animator.mo; if (mo) for (const k of Object.values(KICKS)) { mo.ct.learn(this.src.pick(k.r), k.surf, true); mo.ct.learn(this.src.pick(k.l), k.surf, false); }      // 닿는 자리도 이 몸에서 미리 잰다
    }
  }

  /** 헤딩 · 발리 · 태클 · 골키퍼의 클립 (airmap.js). 필살 발동의 큰 동작은 그 선수가 가진 것만 */
  async _airBake(actors, defs) {
    if (!this.lib) return;
    for (let i = 0; i < actors.length; i++) {
      if (!actors[i]) continue;
      const fx = new Set();
      for (const q of Object.values((defs[i] && defs[i].specials) || {})) { const sp = typeof q === 'string' ? this._special(q) : q, L = sp && sp.choreo && LAUNCH_ANIM[sp.choreo.launch]; if (L) fx.add(L.main); }
      for (const n of airBake(actors[i].animator, this.src, i % 5 === 0, fx)) { void n; await breathe(); }
    }
  }

  _evict(wanted = null) {
    const keep = [], gone = new Set();
    for (const e of this.pool) {
      if (!e.busy && this.loads - e.used >= (e.actor.generic || e.lost ? 1 : POOL_KEEP_LOADS) && (e.lost || !(wanted && wanted.has(e.actor.heroId)))) { e.actor.dispose(); if (!e.actor.placeholder) gone.add(e.actor); }
      else keep.push(e);
    }
    this.pool = keep;
    // 영웅은 저마다 제 도형 · 질감 · 구운 클립이 있다: 그 사람이 하나도 남지 않으면 원본까지 내려놓는다 (다시 나오면 받아 둔 바이트를 풀기만 한다)
    for (const a of gone) {
      if (keep.some((e) => e.actor.heroId === a.heroId)) continue;
      if (a.generic) { this.manRig = { sig: a.rig.sig }; continue; }                 // 일반 선수는 모두 한 뼈대다: 다음 경기의 일반 선수가 구운 클립을 그대로 쓴다
      if (this.lib && this.lib.forget) this.lib.forget(a.model);
      this.proc.forget(a.rig);
      forgetGLB('heroes/' + a.heroId + '.glb').catch(() => {});
    }
    if (!wanted && this.manRig && !keep.some((e) => e.actor.generic)) { if (this.lib) this.lib.forget(this.manRig); this.proc.forget(this.manRig); this.manRig = null; }      // 일반 선수가 없는 경기: 그때 내려놓는다
  }

  // ───────────────────────── 경기 ─────────────────────────

  begin(match) {
    this.end();
    this.match = match;
    const stage = this.ctx.stage;
    const parent = stage && stage.groups ? stage.groups.chars : null;
    const q = this.ctx.quality || {};
    const names = [];
    const tc = (i) => (match.teams[i] && match.teams[i].colors) || DEFAULT_KITS[i];
    const kits = clarifyKits([tc(0), tc(1)]);
    this.kits = [Object.freeze({ ...kits[0] }), Object.freeze({ ...kits[1] })];
    this.actors = match.players.map((p) => {
      let a = this.prepared[p.id];
      const hero = this.hero(this.ctx.data.whoOf(match, p)) || { id: p.heroId };
      if (!a || a.heroId !== hero.id) {
        a = this._placeholderNow(hero, kits[p.team] || DEFAULT_KITS[p.team], p.isGK ? 'GK' : 'FIELD', p.id);
      }
      a.id = p.id;
      a.height = p.d && p.d.height || hero && hero.height ? ((p.d && p.d.height) || hero.height) * (a.tall || 1) : a.height;
      a.root.scale.setScalar(a.height / HERO_H);
      a.animator.reset();
      a.st = (hero && hero.style) || null; a.ballView = this.ballView;       // 스타일 상점 (도전 모드의 선수 정의 def.style). 배우는 경기마다 다시 쓰므로 없으면 꼭 비운다 · 그려진 공의 크기 (공 밟기)
      clearAlign(a.animator.align);
      a.setTint(null);
      if (a.ghost !== 1) a.setGhost(1);
      a.setQuality(q);
      this._motion(a);
      if (a.animator.mo) a.animator.mo.setQuality(q);
      a.setTeamColor(match.teams[p.team] && match.teams[p.team].colors);
      if (stage && stage.lighting) a.setLighting(stage.lighting);
      a.root.visible = true;
      a.topY = a.height + 0.25;
      if (parent) parent.add(a.root);
      names[p.id] = hero && hero.name ? hero.name : p.heroId;
      return a;
    });
    this.prepared = [];
    this._veilCold = true;
    for (let aI = 0, aS = this.actors; aI < aS.length; aI++) { const a = aS[aI]; a.hatTop = this._hatTop(a); LEG[a.id] = ((a.rig ? a.rig.hipY : 1.05) / 1.05) * a.root.scale.y; }      // 다리의 길이: 축하하러 달리는 길의 보폭
    if (this.caps) this.caps.begin(match);
    this.markers.begin(match, names);
    this.ballView.attach(parent, stage && stage.groups ? stage.groups.markers : null);
    this.ballView.setQuality(q);
    this.ball.visible = true;
    this.ballSnap.has = false; this.ballHold.on = false;
    this.ballSnap.off.set(0, 0, 0);
    this.resyncNext = true;
    this.ballView.reset();
    this._loadPath();
    this._pathOn();
    this._partySoon();
  }

  // ── 골 세리머니 (STYLE_SPEC 6.4). 그림에만 쓴다: 시뮬레이션은 모른다 ──

  /** 골 장면의 단추(ui/celepick.js)로 고른 것. 이미 시작했으면(CELE_AT) 넘긴다. 다음 골에는 남지 않는다 */
  pickCele(pid, id) {
    const m = this.match;
    if (m && m.phase === 'goal' && m.goal && m.phaseTick < CELE_AT) this.celeSel = { goal: m.goal, pid, id };
  }

  /** 그 선수가 지금 골에서 할 세리머니의 id: 고른 것, 없으면 쓰고 있는 셋을 골마다 차례로. 스타일이 없으면 null */
  celeOf(pid) {
    const m = this.match, p = m && m.players[pid], sel = this.celeSel;
    if (!p) return null;
    if (sel && sel.goal === m.goal && sel.pid === pid) return sel.id;
    const st = wearOf(m, pid), c = st && st.cele, n = Array.isArray(c) ? c.length : 0;
    return n ? c[((((st.turn | 0) + p.rec.goals - 1) % n) + n) % n] : null;
  }

  /** 넣은 선수 id 의 축하 줄: 상점의 세리머니(stylecele.js), 없으면 그 선수의 것(party.js) | null (자책골 · 묶음이 아직 오지 않았을 때). 시작한 뒤에는 그 골이 끝날 때까지 같은 줄이다 (늦게 온 클립이 하던 동작을 바꾸지 않게) */
  celeMove(match, id) {
    const g = match.phase === 'goal' ? match.goal : null, c = this.celeNow;
    if (!g || g.own || g.scorer !== id) return null;
    if (c.goal !== g || match.phaseTick < CELE_AT) { this.match = match; c.goal = g; c.row = (STYLE && STYLE.styleMove(this.celeOf(id), 'cele', this.src.has)) || this._ownRow(id); }
    return c.row;
  }

  _ownRow(id) { const a = this.actors[id], r = a && partyOf(a.heroId); return r && this.src.has(r.clip) ? r : null; }

  resync(match) {
    this.match = match;
    if (this.path) this.path.reset();
    this.ballView.reset();
    if (this.markers.cross) this.markers.cross.clear();
    this.cines.clear();
    for (let aI = 0, aS = this.actors; aI < aS.length; aI++) { const a = aS[aI]; a.animator.reset(); clearAlign(a.animator.align); }
    if (this.caps) this.caps.reset();
    this.ballSnap.resync = true;
    this.resyncNext = true;
  }

  onEvent(ev, match) {
    if (!ev || !this.actors.length) return;
    if (this.path) this.path.onEvent(ev, match);
    if (CROSS_END[ev.type]) this.markers.crossStop();
    if (this.caps) this.caps.on(ev, match);
    switch (ev.type) {
      case 'kick': this.ballView.hitSquash('kick', ev); this._kickHold(ev, match); break;
      case 'ballBounce': this.ballView.hitSquash('bounce', ev); break;
      case 'touch': this.ballView.spinSnap(); break;
      case 'trap': this.ballView.spinSnap(); { const a = this.actors[ev.by]; if (a && !airTrapped(a.animator, match.players[ev.by], ev, match.ball) && ev.kind === 'chest') a.animator.chestTrap(); } break;
      case 'save': if (this.actors[ev.gk]) airSaved(this.actors[ev.gk].animator, ev, match); break;
      case 'switchPlayer': if (ev.to != null && ev.to >= 0) this.markers.showName(ev.to, match); break;
      case 'gauge': if (ev.bar && !ev.spent && ev.player != null) this.markers.gaugeFlash(ev.player); break;
      case 'crossAim': this.markers.crossAim(ev, match); this.ballView.noLanding = true; break;
      case 'special': this._onSpecial(ev, match); break;
      case 'clash': this._onClash(ev, match); break;
      case 'ability': if (ev.id === 'ab_phantom' && ev.stage === 'start' && this.batch) this.batch.phantom(this.actors[ev.by]); else if (ev.id === 'ab_cut' && ev.stage === 'hit' && this.actors[ev.victim] && this.actors[ev.victim].animator.mo) this.actors[ev.victim].animator.mo.rue = 0.7; break;      // 떠난 자리의 옅은 모습 (SHOP_SPEC 4.7)
      default: break;
    }
  }

  /** 14.5절 (다): 컷인 정지 동안 시전자가 기를 모은다. windup · end 에 풀린다 */
  _onSpecial(ev, match) {
    const a = this.actors[ev.by];
    if (!a) return;
    if (ev.phase === 'cutin') {
      a.animator.setCine(ev.ultimate || ev.kind === 'ultimate' ? 'roar' : 'power_up', { loop: false, speed: 1, fade: 0.1 });
      this.cines.set(ev.by, { kind: 'cutin', sim: match.simTick });
    } else if (ev.phase === 'windup' || ev.phase === 'end') this._release(ev.by);
  }

  /** 격돌: 연타 격돌이면 골키퍼가 방어 동작의 이벤트 자세로 버틴다 */
  _onClash(ev, match) {
    const gk = ev.gk;
    const a = this.actors[gk];
    if (!a) return;
    if (ev.stage === 'start' && ev.struggle) {
      const p = match.players[gk];
      const G = p && p.act && GUARD_ANIM[p.act.guard];
      const clip = G ? G.clip : 'block';
      const ev2 = G ? G.ev : 'hit';
      const at = ev2 === 'grab' ? (this.src.tOf(clip, 'grab') || 0.6 * this.src.dur(clip)) : this.src.tOf(clip, ev2);
      a.animator.setCine(clip, { hold: at, fade: 0.1, overlay: 'strain', ovW: 0.5 });
      this.cines.set(gk, { kind: 'clash', sim: match.simTick });
    } else if (ev.stage === 'result') this._release(gk);
  }

  _release(id) {
    const a = this.actors[id];
    if (a) a.animator.clearCine();
    this.cines.delete(id);
  }

  /** 정지가 끝났는데 남은 연기를 푼다 · 격돌의 떨림 세기 · 시간 정지의 걷기 */
  _cineFrame(match) {
    const cine = match.cine;
    for (const [id, c] of this.cines) {
      const keep =
        c.kind === 'cutin' ? !!cine && cine.kind === 'cutin' && cine.by === id :
        c.kind === 'clash' ? !!cine && cine.kind === 'clash' :
        c.kind === 'timestop' ? !!cine && cine.kind === 'timestop' :
        match.simTick === c.sim;
      if (!keep) { this._release(id); continue; }
      if (c.kind === 'clash' && match.clash) {
        const push = clamp(0.35 + 0.65 * Math.max(0, match.clash.bar ?? 0), 0, 1);
        const a = this.actors[id];
        if (a && a.animator.cine) a.animator.cine.ovW = push;
      }
    }
    if (cine && cine.kind === 'timestop' && cine.by >= 0 && this.actors[cine.by]) this._timestopWalk(cine, match);
  }

  /** 14.5절 (다): 골키퍼가 그림에서만 from → to 로 걸어가 공을 집는다 */
  _timestopWalk(cine, match) {
    const id = cine.by, a = this.actors[id], d = cine.data || {};
    const from = d.from || { x: d.fromX, z: d.fromZ };
    const to = d.to || { x: d.toX, z: d.toZ };
    if (!Number.isFinite(from.x) || !Number.isFinite(to.x)) return;
    let c = this.cines.get(id);
    if (!c || c.kind !== 'timestop') { c = { kind: 'timestop', sim: match.simTick, x: from.x, z: from.z, yaw: 0, dist: 0 }; this.cines.set(id, c); }
    const k = clamp(cine.t / Math.max(1, cine.len), 0, 1);
    const dx = to.x - from.x, dz = to.z - from.z, L = hyp2(dx, dz);
    const reach = Math.min(0.45, L);
    const walkL = Math.max(0, L - reach);
    const w = smoothstep(0, 0.7, k);
    const ux = L > 1e-4 ? dx / L : 0, uz = L > 1e-4 ? dz / L : 1;
    c.x = from.x + ux * walkL * w;
    c.z = from.z + uz * walkL * w;
    c.yaw = Math.atan2(ux, uz);
    if (k < 0.7) {
      const D = this.src.dur('walk');
      const m = this.src.meta(this.src.pick('walk'));
      const cycleM = (m && m.travel ? Math.abs(m.travel) : WALK_SPEED * D) || 1;
      const t = ((walkL * w) / cycleM) * D;
      a.animator.setCineHold('walk', ((t % D) + D) % D);
    } else {
      const grab = this.src.tOf('open_door', 'grab') || 0.6 * this.src.dur('open_door');
      a.animator.setCineHold('open_door', grab * smoothstep(0.7, 1, k));
    }
  }

  sync(match, alpha, frame) {
    if (!match || !this.actors.length) return;
    this.match = match;
    const resync = this.resyncNext;
    this.resyncNext = false;
    const f = frame || { dt: 0, worldDt: 0 };
    const b = match.ball;
    const B = this.ballPos.set(lerp(b.px ?? b.x, b.x, alpha), lerp(b.py ?? b.y, b.y, alpha), lerp(b.pz ?? b.z, b.z, alpha));
    this._cineFrame(match);
    const lead = match.phase === 'goal' && match.goal ? this.actors[match.goal.scorer] : null;       // 산 세리머니는 넣은 선수의 view 에 적는다 (animmap 의 emoteRow)
    if (this.celeOn && this.celeOn !== lead) this.celeOn.animator.view.cele = null;
    if ((this.celeOn = lead)) lead.animator.view.cele = this.celeMove(match, match.goal.scorer);
    const cam = this.ctx.stage && this.ctx.stage.camera;
    this._camOk = !!cam;
    if (cam) cam.getWorldPosition(this._camPos);
    this.wide = !cam || this.all || match.phase !== 'play'; if (!this.wide) this._cone(cam);
    for (let pI = 0, pS = match.players; pI < pS.length; pI++) { const p = pS[pI];
      const a = this.actors[p.id];
      if (a) this._syncActor(a, p, match, f, alpha, B, resync);
    }
    if (match.phase === 'goal') this._hugs(match);
    if (this.caps) this.caps.update(f.worldDt, match);
    if (this.batch && f.worldDt > 0) this.batch.fade(f.worldDt * BALANCE.tickRate);
    if (f.rawDt > 0 || f.dt > 0) this._dtAvg += ((f.rawDt > 0 ? f.rawDt : f.dt) - this._dtAvg) / 8;
    const fps = 1 / Math.max(1e-3, this._dtAvg);
    this.ballView.low = this.ballView.low ? fps < FPS_OFF : fps <= BALL_LOOK.lowFpsAt;
    this._syncBall(match, f, B, alpha);
    if (this.path) this.path.sync(match, alpha, this.ball.position);
    this.markers.sync(match, f, this._pos, this._top);
  }

  /** 골 장면에서 안는 두 동료: 둘 다 자세를 잡은 뒤에 손을 서로의 등에 얹는다 (embrace.js) */
  _hugs(match) {
    let p0 = null;
    for (let pI = 0, pS = match.players; pI < pS.length; pI++) { const p = pS[pI];
      if (p.cheer !== 'hug' && p.cheer !== 'part') continue;
      if (!p0) { p0 = p; continue; }
      const a = this.actors[p0.id], b = this.actors[p.id];
      if (a && b && a.animator.mo && b.animator.mo && a.root.visible && b.root.visible) embrace(a.animator.mo, b.animator.mo, p0, p);
      return;
    }
  }

  _syncActor(a, p, match, frame, alpha, B, resync) {
    const anim = a.animator, root = a.root, mo0 = anim.mo;
    const c = this.cines.get(p.id);
    const tp = p.tp || resync;
    let x = tp ? p.x : lerp(p.px, p.x, alpha);
    let z = tp ? p.z : lerp(p.pz, p.z, alpha);
    const y = tp ? p.y : lerp(p.py, p.y, alpha);
    let yaw = tp ? p.yaw : lerpAngle(p.pyaw, p.yaw, alpha);
    if (c && c.kind === 'timestop') { x = c.x; z = c.z; yaw = c.yaw; }
    else if (c && c.kind === 'api' && c.moveTo) {
      const step = WALK_SPEED * (frame.dt || 0);
      const dx = c.moveTo.x - c.x, dz = c.moveTo.z - c.z, L = hyp2(dx, dz);
      if (L > 1e-3) { const s = Math.min(1, step / L); c.x += dx * s; c.z += dz * s; c.yaw = Math.atan2(dx, dz); }
      x = c.x; z = c.z; yaw = c.yaw ?? yaw;
    }
    if (mo0) mo0.far = !this.wide && this._outside(x, y, z);
    // 동작 층: 보이는 방향 = sim 방향을 따라가는 용수철 (연출이 자리를 정하는 동안은 그대로 따른다), 몸 기울임
    const mo = anim.mo;
    if (mo) yaw = mo.yaw(p, yaw, frame, tp || !!c, alpha, match);
    // 1) 지난 프레임의 높이 · 방향으로 뿌리를 놓고 (덧입힘이 세계 자리를 쓴다)
    root.position.set(x, y + anim.lift, z);
    this._setRootTurn(root, yaw + anim.yawOffset, anim.align);
    if (mo) mo.lean(root);
    if (root.hkRig) root.hkRig.one(0); else root.updateMatrixWorld(true);      // 뿌리만: 뼈는 곧 새 자세를 받고, 자리를 묻는 곳은 그때 사슬을 셈한다
    this._local.copy(B);
    root.worldToLocal(this._local);
    // 2) 자세
    const spec = anim.sync(p, match, frame, alpha, this._local, B, resync);
    // 3) 이번 프레임의 높이 · 방향 · 공에 발 맞추기
    root.position.set(x, y + anim.lift, z);
    this._align(a, p, spec, B, x, y, z, yaw);
    this._setRootTurn(root, yaw + anim.yawOffset, anim.align);
    if (mo) mo.lean(root);
    root.position.x += anim.align.x;
    root.position.y += anim.align.y;
    root.position.z += anim.align.z;
    root.visible = !anim.hidden && !this._blocksCamera(a, p, match, x, z);
    this._veil(a, p, match, x, z, frame.dt || 0);
    a.cheering = match.phase === 'goal' || match.phase === 'fulltime';
    a.setInvBlink(!!p.inv && !(a.generic && (p.state === 'emote' || match.phase === 'goal')), this.time);
    if (mo && root.visible) { if (mo.far) mo.skip(); else mo.post(); }
    root.updateMatrixWorld(true);
    a.topY = this._headTop(a);
  }

  // ── 화면 밖의 선수 ── 경기 중에 화면에서 FAR m 넘게 벗어난 몸에는 마무리(땅과 공에 발 맞추기 · 시선 · 튐 막이)를 하지 않는다. 자세와 그림자는 그대로다.
  // 지난 그림의 카메라로 먼저 가리고, 이번 카메라가 자리를 잡은 뒤(update)에 다시 본다: 화면이 확 옮겨 간 첫 그림에도 마무리한 몸이 나온다. this.all = 모두 하기 (재는 도구)
  _cone(cam) { const t = Math.tan((cam.fov * Math.PI) / 360); this._tv = t; this._th = t * cam.aspect; this._mv = FAR * Math.sqrt(1 + t * t); this._mh = FAR * Math.sqrt(1 + this._th * this._th); this._cm = cam.matrixWorld.elements; }
  _outside(x, y, z) {
    const m = this._cm, dx = x - m[12], dy = y + 0.9 - m[13], dz = z - m[14], d = -(dx * m[8] + dy * m[9] + dz * m[10]);
    return d < -FAR || Math.abs(dx * m[0] + dy * m[1] + dz * m[2]) > d * this._th + this._mh || Math.abs(dx * m[4] + dy * m[5] + dz * m[6]) > d * this._tv + this._mv;
  }
  _late(cam) {
    let on = false;
    for (let aI = 0, aS = this.actors; aI < aS.length; aI++) { const a = aS[aI];
      const mo = a && a.animator.mo; if (!mo || !mo.far || !a.root.visible) continue;
      if (!on) { on = true; cam.updateWorldMatrix(true, false); this._cone(cam); }
      const r = a.root.position; if (!this._outside(r.x, r.y, r.z)) { mo.far = false; mo.post(); a.root.updateMatrixWorld(true); }
    }
  }

  /**
   * 필살 슛의 준비 동작에서 차는 선수나 발밑의 공 앞에 선 선수는 비친다: 붙어 막던 상대의 등이 '누가 어떻게 차나' 를 통째로 가렸다.
   * 낮은 화질(테두리 없음)에서는 비치는 대신 그리지 않는다: 비치는 몸은 셰이더가 하나 더 든다 (해변 34개가 한도).
   */
  _veil(a, p, match, x, z, dt) {
    const w = this.ctx.camera ? this.ctx.camera.way : null, c = this._camPos, plain = this._plain();
    let want = 1;
    if (w && w.age < VEIL.till && w.res < 0 && this._camOk && p.id !== w.by && !p.isGK && p.state !== 'special') {
      const k = match.players[w.by], B = this.ball.position, more = a.ghost < 1 || a.veiled ? VEIL.keep : 0;
      for (let i = 0; i < 2; i++) {
        const tx = (i ? B.x : k.x) - c.x, tz = (i ? B.z : k.z) - c.z, L = hyp2(tx, tz) || 1;
        const t = ((x - c.x) * tx + (z - c.z) * tz) / L;
        if (t > 0.3 && t < L - 0.1 && Math.abs((x - c.x) * tz - (z - c.z) * tx) / t < (i ? VEIL.ball : VEIL.body) + more) want = VEIL.alpha;
      }
    }
    a.veiled = plain && want < 1;
    if (plain) { if (a.veiled) a.root.visible = false; want = 1; if (a.ghost !== 1) a.setGhost(1); }
    if (a.ghost === want) return;
    a.setGhost(want < 1 ? Math.max(want, a.ghost - dt * VEIL.out) : Math.min(1, a.ghost + dt * VEIL.back));
  }

  _plain() { return !!this.ctx.quality && this.ctx.quality.outline === false; }

  /** 비치는 몸 · 팬텀의 옅은 모습의 셰이더를 첫 그림 때 미리 짠다: 처음 나올 때 멈칫하지 않게. 필살기가 없는 경기(도전 모드의 낮은 리그)는 비치는 몸을 쓰지 않는다 */
  _warmVeil(stage) {
    this._veilCold = false;
    const men = this.match.players.map((p) => this.hero(this.ctx.data.whoOf(this.match, p)));
    if (this.batch) { const L = this.actors.filter((_, i) => men[i] && Array.isArray(men[i].abil) && men[i].abil.some((x) => (x && x[0]) === 'ab_phantom')); if (L.length) this.batch.warmPhantom(stage, L); }
    if (!stage.precompile || this._plain() || (this.match.cfg.options.mySlot !== undefined && !men.some((h) => h && h.specials && Object.values(h.specials).some(Boolean)))) return;
    if (this.batch) this.batch.warmVeil(stage);
    const seen = new Set();
    for (let aI = 0, aS = this.actors; aI < aS.length; aI++) { const a = aS[aI];
      if (a.batch) continue;
      const kind = a.generic ? 1 : a.placeholder ? 2 : 0;
      if (seen.has(kind)) continue;
      seen.add(kind);
      a.setGhost(0.5); stage.precompile(a.root); a.setGhost(1);
    }
  }

  /** 지난 프레임의 카메라가 이 선수 몸 바로 앞에 있고 이 선수가 장면의 주인공이 아니면 true (CAM_NEAR) */
  _blocksCamera(a, p, match, x, z) {
    if (!this._camOk) return false;
    const c = this._camPos, dx = x - c.x, dz = z - c.z;
    const w = this.ctx.camera ? this.ctx.camera.way : null;
    if (w && w.res < 0 && p.id !== w.by && !p.isGK && p.state !== 'special') {
      const r = WAY_NEAR + (a.offWay ? 0.6 : 0);
      a.offWay = dx * dx + dz * dz < r * r;
      if (a.offWay) return true;
    } else if (!w) a.offWay = false;
    if (c.y > a.height + CAM_NEAR_TOP) return false;
    if (dx * dx + dz * dz > CAM_NEAR * CAM_NEAR) return false;
    if (p.state === 'special' || p.id === match.ball.owner || this.cines.has(p.id)) return false;
    const cl = match.clash;
    return !(cl && (p.id === cl.shooter || p.id === cl.gk));
  }

  /** 뿌리의 방향: Y 축으로 yaw + 맞추기 돌림, 그 위에 맞추기 기울임(수평 축 (ax, 0, az) 둘레로 tilt) */
  _setRootTurn(root, yaw, al) {
    const e = root.rotation, h = (yaw + (al.yaw || 0)) * 0.5, q = root.quaternion;      // rotation.set 과 같은 값: 세로축 하나만 도는 회전은 두 수면 된다
    e._x = 0; e._y = h * 2; e._z = 0; q._x = 0; q._y = Math.sin(h); q._z = 0; q._w = Math.cos(h);
    if (al.tilt) {
      this._q.setFromAxisAngle(this._axis.set(al.ax, 0, al.az), al.tilt);
      root.quaternion.premultiply(this._q);
    }
  }

  /** 뿌리의 오일러 y. 몸 기울임(motion.js 의 lean)은 사원수에만 적으므로 물을 때 맞춘다 */
  _rootYaw(a) { const mo = a.animator.mo; if (mo && mo.leant) a.root.rotation.setFromQuaternion(a.root.quaternion, undefined, false); return a.root.rotation.y; }

  /**
   * 14.5절: 발동 동작의 접촉 순간 그 부위가 공에 닿도록 그림의 뿌리를 맞춘다 (그림 전용).
   * ① 클립마다 정한 뿌리 돌림(animmap 의 LAUNCH_ROOT.yaw)을 준비 동작을 따라 들인다 — 접촉점의 수평 방위가 공의 방위로 간다.
   * ② tilt 가 있는 클립은 접촉 부위의 높이가 공 높이가 되도록 몸을 공 쪽으로 기울인다(최대 tilt).
   * ③ 남는 차를 평행 이동으로 메운다(한도 ALIGN_MAX). release 뒤에는 ①② 를 ROOT_BACK_TICKS, ③ 을 ALIGN_BACK_TICKS 동안 되돌린다.
   */
  _align(a, p, spec, B, x, y, z, yaw) {
    const al = a.animator.align;
    const actual = a.animator.cur.name;
    const R = spec.root || null;
    if (spec.align === 'pre' && spec.ev && this.lib && actual && !actual.startsWith('proc:')) {
      if (al.clip !== actual || al.ev !== spec.ev) {
        al.clip = actual; al.ev = spec.ev;
        try { al.pt = this.lib.pointOn(a.model, actual, spec.ev); } catch { al.pt = null; }
      }
      if (!al.pt || !al.pt.p) { clearAlign(al); return; }
      const m = this.src.meta(actual);
      const tEv = this.src.tOfActual(actual, spec.ev);
      const lift = liftOf(spec, tEv, m, tEv);
      const sc = a.height / HERO_H;
      const ry = R ? R.yaw * smoothstep(ROOT_IN[0], ROOT_IN[1], spec.liftV) : 0;
      const ang = yaw + spec.yawOffset + ry;
      const px = al.pt.p.x * sc, py = al.pt.p.y * sc, pz = al.pt.p.z * sc;
      const cos = Math.cos(ang), sin = Math.sin(ang);
      let dx = px * cos + pz * sin, dz = -px * sin + pz * cos;     // 뿌리에서 접촉점까지 (세계, 수평)
      let h = py;                                                     // 뿌리(띄운 높이 y + lift)에서 접촉점까지
      let tilt = 0, ax = 0, az = 0;
      if (R && R.tilt > 0) {
        const r = hyp2(dx, dz);
        const want = B.y - y - lift;                                  // 접촉점이 가야 할 높이 (뿌리 기준)
        if (r > 1e-3 && want < h) {
          // h·cos φ − r·sin φ = want 를 푼다 (몸이 공 쪽으로 φ 만큼 기울면 접촉점은 내려가고 밖으로 나간다)
          const k = hyp2(h, r);
          const phi = Math.acos(clamp(want / k, -1, 1)) - Math.atan2(r, h);
          tilt = clamp(phi, 0, R.tilt) * smoothstep(TILT_IN[0], TILT_IN[1], spec.liftV);
          if (tilt > 0) {
            const ux = dx / r, uz = dz / r;
            const r2 = r * Math.cos(tilt) + h * Math.sin(tilt);
            h = h * Math.cos(tilt) - r * Math.sin(tilt);
            dx = ux * r2; dz = uz * r2;
            ax = uz; az = -ux;                                        // 위 × 방위 = 그 방위로 기우는 축
          }
        }
      }
      const cx = x + dx, cy = y + lift + h, cz = z + dz;
      const w = smoothstep(0.5, 1, spec.liftV);
      let ox = (B.x - cx) * w, oy = (B.y - cy) * w, oz = (B.z - cz) * w;
      const L = hyp3(ox, oy, oz);
      if (L > ALIGN_MAX) {
        const k = ALIGN_MAX / L; ox *= k; oy *= k; oz *= k;
        if (!al.warned) { al.warned = true; this.warn('align: ' + actual + ' contact is ' + L.toFixed(2) + ' m from the ball (clipped to 0.6)'); }
      }
      al.x = ox; al.y = oy; al.z = oz;
      al.rx = ox; al.ry = oy; al.rz = oz;
      al.yaw = ry; al.tilt = tilt; al.ax = ax; al.az = az;
      al.ryaw = ry; al.rtilt = tilt;
      return;
    }
    if (spec.align === 'post' && al.rx !== undefined) {
      const k = clamp(1 - (spec.s || 0) / ALIGN_BACK_TICKS, 0, 1);
      al.x = al.rx * k; al.y = al.ry * k; al.z = al.rz * k;
      const kr = 1 - smoothstep(0, 1, (spec.s || 0) / ROOT_BACK_TICKS);
      al.yaw = (al.ryaw || 0) * kr; al.tilt = (al.rtilt || 0) * kr;
      return;
    }
    clearAlign(al);
  }

  _headTop(a) {
    const head = a.rig && a.rig.bones.head;
    if (!head) return a.root.position.y + a.height + 0.1;
    return head.bone.matrixWorld.elements[13] + (0.25 + (a.hatTop || 0)) * (a.height / HERO_H);      // 부르는 곳이 방금 모든 마디를 셈했다
  }

  /** 모자가 머리 위로 더 나온 높이 (m): 이름표가 모자를 덮지 않게 */
  _hatTop(a) { const h = a.skinned && a.skinned.geometry.userData.hat; return h ? h.top : 0; }

  /**
   * 공 그림의 짧은 따라가기 (sim 은 그대로). 가진 공이 급히 도는 선수의 발 앞으로 옮겨 가거나 골키퍼가 잡아 손으로 붙을 때
   * 공 자리가 한 틱에 1.4 - 1.7 m 튀었다. 그 튐(날아가는 속도로 설명되지 않는 몫)을 덧셈 offset 으로 지우고 BALL_SNAP.sec 동안
   * 0 으로 줄인다. 순간 이동(b.tp) · resync · 4 m 넘는 튐(장면 바꿈)은 그대로 붙인다.
   */
  /** 찬 순간: sim 의 공은 그 틱에 벌써 0.3–0.5 m 날아가 있다. 그림의 공은 발 · 이마에 닿은 자리에 두고(정지 화면 동안 그대로) 다음 2틱에 걸쳐 따라잡는다 */
  _kickHold(ev, match) {
    const H = this.ballHold, b = match.ball, a = this.actors[ev.by], G = this.ballBend;
    if (a && a.animator.mo) a.animator.mo.ct.hit(ev, match.tick);
    if (!Number.isFinite(ev.x)) return;
    const q = match.players[ev.by]; if (q && q.sub === 'gkThrow') return;      // 손에서 떠나는 공은 _smoothBall 이 손 높이부터 잇는다
    H.on = true; H.u = 0; H.x = ev.x; H.y = ev.y === undefined ? b.y : ev.y; H.z = ev.z; H.bx = H.lx = b.x; H.by = b.y; H.bz = H.lz = b.z; H.px = this.ball.position.x; H.py = this.ball.position.y; H.pz = this.ball.position.z; H.t = H.t0 = match.tick; H.sx = H.sy = H.sz = 0; H.who = ev.by; G.set(0, 0, 0);
  }
  _holdBall(match, pos, alpha) {
    const H = this.ballHold, b = match.ball;
    if (!H.on) return;
    if (b.tp || (b.mode !== 'free' && b.mode !== 'special') || match.tick - H.t0 > 40) { H.on = false; return; }
    if (H.u === 0 && b.x === H.bx && b.z === H.bz) {
      // 다리가 모자란 만큼(한 번에 차는 먼 공 · 손에서 떨군 공)은 공이 발로 조금 더 온다
      const a = this.actors[H.who], c = a && a.animator.mo ? a.animator.mo.ct : null, L = c && (c.on || c.held) ? Math.sqrt(c.vx * c.vx + c.vy * c.vy + c.vz * c.vz) : 0, m = L > 0.012 ? Math.min(c.pull, L - 0.012) / L : 0;
      if (m > 0) { H.sx = c.vx * m; H.sy = c.vy * m; H.sz = c.vz * m; }
      const k = match.tick === H.t0 ? alpha : 1;
      if ((H.x - H.px) ** 2 + (H.y - H.py) ** 2 + (H.z - H.pz) ** 2 > 1) H.on = false; else pos.set(H.px + (H.x + H.sx - H.px) * k, H.py + (H.y + H.sy - H.py) * k, H.pz + (H.z + H.sz - H.pz) * k);
      H.t = match.tick;
      return;
    }
    if (match.tick !== H.t) { H.u += H.u > 0 ? (match.tick - H.t) * Math.max(b.ts, b.x !== H.lx || b.z !== H.lz ? 0.4 : 0) : 1; H.t = match.tick; H.lx = b.x; H.lz = b.z; }      // 세계가 다시 멈추면 공도 그 자리에
    const u = H.u - 1 + alpha, q = u / 2.2, w = q >= 1 ? 0 : 1 - q * q * (3 - 2 * q), n = Math.max(2.2, 12 * Math.sqrt(H.sx * H.sx + H.sy * H.sy + H.sz * H.sz)), v = u >= n ? 0 : 1 - smoothstep(0, 1, u / n);      // 멀리 끌어온 공일수록 천천히 제 길로 (꺾여 보이지 않게)
    if (w <= 0 && v <= 0) { H.on = false; return; }
    pos.x += (H.x - H.bx) * w + H.sx * v; pos.y += (H.y - H.by) * w + H.sy * v; pos.z += (H.z - H.bz) * w + H.sz * v;
  }

  /** 머리 · 발리로 맞출 공: 보이는 몸이 못 가는 만큼은 닿기 전 여섯 틱에 걸쳐 그려지는 공이 이마 · 발등 쪽으로 휘어 온다 (contact.js 의 ox · oy · oz). 닿으면 _holdBall 이 잇는다 */
  _steerBall(match, pos, ticks) {
    if (this.ballHold.on && !this.ballHold.u) return;                          // 막 맞아 멈춰 있는 공
    const G = this.ballBend, free = match.ball.mode === 'free'; let c = null, near = 1e9;
    if (free) for (let i = 0; i < 10; i++) { const a = this.actors[i], t = a && a.animator.mo ? a.animator.mo.ct : null; if (t && t.on && !t.got && t.ow > 0 && t.fly && t.ev - t.s < near) { near = t.ev - t.s; c = t; } }
    else if (match.ball.owner >= 0) {      // 발로 떨어뜨려 차는 공 (펀트 · 가슴 높이의 패스)
      const a = this.actors[match.ball.owner], t = a && a.animator.mo ? a.animator.mo.ct : null;
      if (t && t.on && t.fall > 0 && !t.got && t.ow > 0) { G.set(0, 0, 0); pos.lerp(this._v3.set(t.cx + t.ox, t.cy + t.oy, t.cz + t.oz), t.ow); return; }
    }
    if (!c && !G.x && !G.z && !G.y) return;
    const x = (c ? c.ox * c.ow : 0) - G.x, y = (c ? c.oy * c.ow : 0) - G.y, z = (c ? c.oz * c.ow : 0) - G.z, L = Math.sqrt(x * x + y * y + z * z), k = !free ? 1 : L > 1e-4 ? Math.min(1, (c ? 0.24 : 0.06) * ticks / L) : 0;      // 임자가 바뀌어도 한 틱에 이만큼만
    G.x += x * k; G.y += y * k; G.z += z * k;
    pos.add(G);
  }

  _smoothBall(b, pos, frame) {
    const S = this.ballSnap;
    const realDt = (frame && frame.dt) || 0;                                     // 따라가기는 실제 시간으로 (멈춤 · 슬로 중에도 풀린다)
    const dt = frame && Number.isFinite(frame.worldDt) ? frame.worldDt : realDt;  // 공이 날아간 몫은 장면 시간으로
    const fresh = !S.has || b.tp || S.resync;
    S.resync = false;
    if (!fresh) {
      const jump = this._v3.subVectors(pos, S.target);
      const L = jump.length();
      const speed = hyp3(b.vx || 0, b.vy || 0, b.vz || 0);
      // 가진 공 · 잡은 공, 그리고 손에서 떠나는 첫 틱만 (슛 · 필살기 발사 자리는 그대로: 발이 공에 닿는 맞춤이 깨지지 않게)
      const thrown = S.mode === 'held' && b.mode === 'free' && !S.palm && !this.ballHold.on, held = b.mode === 'owned' || b.mode === 'held' || thrown;
      // 가진 공은 sim 이 터치마다 굴리므로(틱당 물리가 아닌 이동 ≤ 0.15 m) 그보다 큰 튐만, 더 짧게 메운다
      const owned = b.mode === 'owned';
      // 만남의 판정: 붙들려 있던 공이 골키퍼 손 · 골문 쪽으로 옮겨진다. 멈춘 12틱 동안 미끄러지듯 옮겨 어디로 갔는지 눈이 따라간다
      if (S.clash && !(b.sp && b.sp.stage === 'clash') && L < 4 && L > BALL_SNAP.judged) { S.off.sub(jump); S.sec = BALL_SNAP.judgedSec; }
      else if (thrown && L < 4 && L > 0.1) { S.off.copy(S.target).sub(pos); S.sec = BALL_SNAP.thrownSec; }      // 던진 공은 손 높이에서 땅으로 내려앉는다
      else if (L < 4 && L > (owned ? BALL_VIS.ownedJump : BALL_SNAP.jump) + speed * dt && held) { S.off.sub(jump); S.sec = owned ? BALL_VIS.ownedSec : BALL_SNAP.sec; }
      else if (L >= 4) S.off.set(0, 0, 0);
    } else S.off.set(0, 0, 0);
    S.target.copy(pos);
    S.mode = S.palm ? 'held' : b.mode;
    S.clash = !!(b.sp && b.sp.stage === 'clash');
    S.has = true;
    if (S.off.lengthSq() > 1e-8) {
      if (realDt > 0) S.off.multiplyScalar(Math.exp(-realDt / ((S.sec || BALL_SNAP.sec) / 3)));
      if (S.off.lengthSq() < 1e-6) S.off.set(0, 0, 0);
      pos.add(S.off);
    }
  }

  /** 던지는 손에 든 공: 안고 있던 가운데서 두 틱에 걸쳐 오른손 바닥으로 */
  _palm(id, pos, s) {
    const a = this.actors[id], c = a && a.animator.mo ? a.animator.mo.ct : null;
    if (!c || !c.palm(pos)) { this.getAnchor(id, 'handR', pos); return; }
    if (s < 3) { this.getAnchor(id, 'handL', this._v); this.getAnchor(id, 'handR', this._v3); this._v.lerp(this._v3, 0.5); pos.lerp(this._v, 1 - s / 3); }
  }

  _syncBall(match, frame, B, alpha = 1) {
    const b = match.ball;
    const pos = this._v2.copy(B);
    if (b.mode === 'held' && b.owner >= 0 && this.actors[b.owner]) {
      this.ballSnap.by = b.owner;
      const hp = match.players[b.owner];
      if (hp && hp.state === 'kick' && hp.sub === 'gkThrow') this._palm(b.owner, pos, hp.stateTick);
      else {
        const hw = this.actors[b.owner].animator.lastSpec.hand || 0;       // 던지려고 들어 올리면 오른손으로 (animmap 의 gkHoldRow)
        this.getAnchor(b.owner, 'handL', pos);
        this.getAnchor(b.owner, 'handR', this._v);
        pos.lerp(this._v, 0.5 + 0.5 * hw);
      }
    }
    const q = b.mode === 'free' && this.ballSnap.mode === 'held' ? match.players[this.ballSnap.by] : null;
    this.ballSnap.palm = !!q && q.state === 'kick' && q.sub === 'gkThrow' && q.act.done && q.stateTick < q.act.contact + THROW_LAG && hyp2(b.x - q.x, b.z - q.z) < 2.2;      // 던진 공은 팔이 앞으로 다 뻗을 때까지 손바닥에
    if (this.ballSnap.palm) this._palm(q.id, pos, 9);
    this._holdBall(match, pos, alpha);
    this._steerBall(match, pos, frame && Number.isFinite(frame.worldDt) ? frame.worldDt * 60 : 1);
    this._smoothBall(b, pos, frame);
    airPalm(this, match, pos, this._v);
    this._bigStop(match, pos, frame.dt || 0);
    const element = b.mode === 'special' && b.sp ? b.sp.element : null;
    let elementColor = null;
    if (element) { const info = BALANCE.fx.elements[element]; elementColor = info ? info.glow || info.primary : null; }
    const pitch = this.info && this.info.pitch;
    this.ballView.sync(pos, b, element, frame, { elementColor, gravity: this.gravity, airDrag: pitch ? pitch.airDrag : undefined, phys: match.core ? match.core.ballPhys : null, visible: match.phase !== 'ended' });
    this.ball.updateMatrixWorld(true);
  }

  /** 거대한 공의 만남: 공의 가운데가 아니라 겉이 골키퍼의 손에 닿게 그림만 물린다 (그대로 두면 골키퍼가 공 속에 들어가 보이지 않는다) */
  _bigStop(m, pos, dt) {
    const C = this.ctx.camera, w = C ? C.way : null, b = m.ball, k = b.scale || 1;
    let want = 0;
    if (w && m.clash && m.clash.stage !== 'result' && b.sp && k > 2) {
      const g = m.players[m.clash.gk];
      if (g) want = Math.max(0, BALANCE.ball.radius * k + 0.5 - ((g.x - pos.x) * w.fx + (g.z - pos.z) * w.fz));
    }
    this._stop = want + ((this._stop || 0) - want) * Math.exp(-dt * 9);
    if (!w || this._stop < 0.01) { this._stop = 0; return; }
    pos.x -= w.fx * this._stop; pos.z -= w.fz * this._stop;
  }

  /** 필살 슛의 카메라에서 공을 맨 앞에 그릴 때인가: 나는 동안은 앞을 지나는 선수, 만남 내내, 결과에서는 골문에 들기 전과 카메라를 보고 선 골키퍼의 품 */
  _ballBehind(c) {
    const C = this.ctx.camera, w = C ? C.way : null, m = this.match, b = m.ball;
    if (!w || !b || b.hidden) return false;
    const B = this.ball.position;
    if (w.age < 0) { const p = m.players[w.by]; return !!p && !m.cine && B.y < 0.8 && hyp2(p.x - B.x, p.z - B.z) < 1.3; }      // 준비 동작: 차는 선수의 다리 뒤에 있는 발밑의 공
    if (w.age < 18 && !m.clash) return true;                                                  // 막 떠난 공: 찬 선수의 팔다리에 가리지 않는다
    const dx = B.x - c.x, dz = B.z - c.z, L2 = dx * dx + dz * dz || 1, L = Math.sqrt(L2);
    if (m.clash && m.clash.stage !== 'result') return true;                                  // 만남의 주인공: 벽 · 문 · 방패 같은 세이브의 모습보다 앞에 그린다
    if (w.res >= 0) {
      if (w.res >= 90) return false;
      const k = b.mode === 'held' ? m.players[b.owner] : null;
      return k ? (Math.sin(k.yaw) * dx + Math.cos(k.yaw) * dz) / L < -0.25 : !!b.sp || Math.abs(b.x) < BALANCE.field.halfLength;
    }
    if (!b.sp || b.sp.stage !== 'fly') return false;
    for (const e of m.ents) if (e.type === 'sweeper') return true;                            // 뒤쫓는 독수리 · 용 · 검은 비치면서도 깊이를 적는다: 공이 그 모양대로 잘려 사라지지 않게
    for (let pI = 0, pS = m.players; pI < pS.length; pI++) { const p = pS[pI];
      if (p.state === 'out') continue;
      const t = ((p.x - c.x) * dx + (p.z - c.z) * dz) / L2;
      if (t > 0.02 && t < 1 - 0.15 / L && Math.abs((p.x - c.x) * dz - (p.z - c.z) * dx) / L < 0.55 && c.y + (B.y - c.y) * t < (p.y || 0) + 1.95) return true;
    }
    return false;
  }

  /** 거대한 공의 진하기: 골키퍼가 공 바로 뒤에 있으면 비친다 (누가 막고 있는지 보이게). 보통 크기의 공은 늘 1 */
  _ballClear(c) {
    const C = this.ctx.camera, w = C ? C.way : null, m = this.match, k = this.ballView.base, b = m.ball;
    if (!w || w.age < 0 || k < 3 || !b.sp) return 1;
    const g = this.actors[(1 - m.players[b.sp.by].team) * 5], B = this.ball.position;
    if (!g) return 1;
    const G = g.root.position, ax = B.x - c.x, ay = B.y - c.y, az = B.z - c.z, bx = G.x - c.x, by = G.y + 1 - c.y, bz = G.z - c.z;
    const a = hyp3(ax, ay, az) || 1, q = hyp3(bx, by, bz) || 1;
    if (q < a - 0.5) return 1;
    return Math.acos(Math.min(1, (ax * bx + ay * by + az * bz) / (a * q))) < Math.atan2(BALANCE.ball.radius * k + 0.2, a) ? BALL_GHOST : 1;
  }

  update(dt) {
    const d = dt || 0;
    this.time += d;
    for (const a of this.actors) a.stepFlash();
    this.markers.update(d);
    this.ballView.update(d);
    // 카메라는 sync 에서 자리를 잡았다 (모듈 차례: sync 모두 → update 모두) — 공의 크기와 띠는 그 뒤에 맞춘다
    const st = this.ctx.stage, cam = st && st.camera, H = st && st.size ? st.size.h : 720;
    if (cam && this.match) {
      if (!this.wide) this._late(cam);
      if (this._veilCold) this._warmVeil(st);
      this.ballView.fit(cam, H, d);
      this.ballView.ghost(this._ballClear(cam.position), d);
      this.ballView.seeThrough(this.ballView.alpha === 1 && this._ballBehind(cam.position));
      this.ballView.rim = !!(this.ctx.camera && this.ctx.camera.way && this.ctx.camera.way.age >= 0);
      if (this.path) this.path.update(cam, H, this.ballView.low);
    }
    for (const a of this.free) if (!a.manual) a.update(d);
  }

  end() {
    clearTimeout(this._partyT);
    if (this.celeOn) this.celeOn.animator.view.cele = null;
    this.celeOn = this.celeSel = this.celeNow.goal = this.celeNow.row = null;
    this.markers.end();
    if (this.path) this.path.reset();
    if (this.caps) this.caps.dispose();
    if (this.batch) { this.batch.release(); this.batch.removeFromParent(); }
    for (let aI = 0, aS = this.actors; aI < aS.length; aI++) { const a = aS[aI];
      a.animator.clearCine();
      if (a.root.parent) a.root.parent.remove(a.root);
      const e = this.pool.find((x) => x.actor === a);
      if (e) e.busy = false;
    }
    this.actors = [];
    this.cines.clear();
    if (this.ball.parent) this.ball.parent.remove(this.ball);
    if (this.ballView.markers.parent) this.ballView.markers.parent.remove(this.ballView.markers);
    this.match = null;
    this.kits = null;
  }

  dispose() {
    this.end();
    if (this.batch) { this.batch.dispose(); this.batch = null; }
    for (const e of this.pool) e.actor.dispose();
    this.pool = [];
    this.prepared = [];
    for (const a of [...this.free]) a.dispose();
    this.free.clear();
    this.markers.dispose();
    this.ballView.dispose();
    if (this.path) { this.path.dispose(); this.path = null; this.pathPromise = null; }
  }

  setQuality(q) {
    this._veilCold = true;
    for (const e of this.pool) { e.actor.setQuality(q); if (e.actor.animator.mo) e.actor.animator.mo.setQuality(q); }
    for (const a of this.free) { a.setQuality(q); if (a.animator.mo) a.animator.mo.setQuality(q); }
    if (this.batch) this.batch.setShadows(!!q.shadows);
    this.ballView.setQuality(q);
    if (this.path) this.path.setQuality(q);
  }

  /** 그림자를 발밑 그늘로 (경기 중의 자동 조절, 17.1절) */
  setFlatShadows(on) {
    const plain = !(this.ctx.quality && this.ctx.quality.shadows);
    for (const e of this.pool) e.actor.blob.visible = on || plain;
    this.ballView.shadowsOn = !(on || plain);
  }

  resize() {}

  // ───────────────────────── 다른 모듈이 부르는 것 ─────────────────────────

  _actorOf(id) { return typeof id === 'number' ? this.actors[id] || null : null; }

  getAnchor(id, name, out) {
    const o = out || new THREE.Vector3();
    if (id === 'ball') return this.ball.getWorldPosition(o);
    const a = this._actorOf(id);
    if (!a) return o.set(0, 0, 0);
    return anchorOf(a, name, o, this._v3);
  }

  getBone(id, key) {
    const a = this._actorOf(id);
    const b = a && a.rig && a.rig.bones[key];
    return b ? b.bone : null;
  }

  flash(id, color, alpha, frames) {
    if (id === 'ball') { this.ballView.flash(color, alpha, frames); return; }
    const a = this._actorOf(id);
    if (a) a.flash(color, alpha, frames);
  }

  /** 공 도감(src/data/balls.js)의 공으로 바로 바꾼다 (보기 · 개발용 — 그림을 받고 셰이더를 새로 만든다). → Promise<실제로 쓰는 id> (그림이 없으면 'classic'). 설정 'ball' 은 다음 경기의 load 에서 */
  setBallDesign(id) { return this.ballView.setDesign(id); }

  get ballDesign() { return this.ballView.designId; }

  setTint(id, color, amount) { const a = this._actorOf(id); if (a) a.setTint(color, amount); }

  setGhost(id, alpha) { const a = this._actorOf(id); if (a) a.setGhost(alpha); }

  ghostOf(id) {
    const a = this._actorOf(id);
    return a ? a.ghostClone() : new THREE.Group();
  }

  /** 연출 정지 중의 연기 (실험실 · 경기 밖 연출용). 세계가 다시 움직이면 (simTick 이 오르면) 저절로 풀린다 */
  playCine(id, clip, opts = {}) {
    const a = this._actorOf(id);
    if (!a) return;
    a.animator.setCine(clip, { loop: !!opts.loop, speed: opts.speed ?? 1, fade: opts.fade ?? 0.1 });
    const m = this.match || this.ctx.match;
    a.root.getWorldPosition(this._v);
    this.cines.set(id, { kind: 'api', sim: m ? m.simTick : 0, moveTo: opts.moveTo || null, x: this._v.x, z: this._v.z, yaw: this._rootYaw(a) });
  }

  stopCine(id) { this._release(id); }

  /** 경기 밖의 배우 한 명 (보기 장면 · VS · 결과). Chars.update 가 흘린다 (actor.manual = true 면 부르는 쪽이 actor.update(dt)) */
  async createActor(heroId, opts = {}) {
    await this.ensureLib();
    const hero = this.hero(heroId) || { id: heroId };
    let colors = opts.colors || null;
    if (!colors) { try { colors = this.ctx.data.getTeam(hero.team).colors; } catch { colors = DEFAULT_KITS[0]; } }
    const built = await buildModel(hero, { placeholder: !!opts.placeholder, assets: this.ctx.assets, colors, slotRole: opts.slotRole || (hero.role === 'GK' ? 'GK' : 'FIELD'), warn: (m) => this.warn(m) });
    const actor = this._makeActor(built, hero, colors, -1);
    const dispose = actor.dispose.bind(actor);
    actor.dispose = () => { this.free.delete(actor); dispose(); };
    this.free.add(actor);
    actor.play('idle', { loop: true });
    actor.update(0);
    return actor;
  }
}

/** 배우의 이름 붙은 점 (세계). foot = 발과 발끝의 가운데, top = 머리 + 0.25 × 키 비율 */
export function anchorOf(a, name, out, tmp) {
  const bones = a.rig ? a.rig.bones : {};
  const at = (k) => { const b = bones[k]; if (!b) return false; b.bone.getWorldPosition(out); return true; };
  switch (name) {
    case 'hips': if (at('hips')) return out; break;
    case 'chest': if (at('spine2') || at('spine1') || at('spine')) return out; break;
    case 'head': if (at('head')) return out; break;
    case 'top': if (at('head')) { out.y += 0.25 * (a.height / HERO_H); return out; } break;
    case 'handL': if (at('handL') || at('forearmL')) return out; break;
    case 'handR': if (at('handR') || at('forearmR')) return out; break;
    case 'footL': case 'footR': {
      const s = name.slice(-1);
      if (!at('foot' + s)) break;
      const toe = bones['toe' + s];
      if (toe) { toe.bone.getWorldPosition(tmp); out.add(tmp).multiplyScalar(0.5); }
      return out;
    }
    default: break;
  }
  return a.root.getWorldPosition(out);
}
