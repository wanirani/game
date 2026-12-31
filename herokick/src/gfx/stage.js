// src/gfx/stage.js — 렌더러 · 장면 · 카메라 · 경기장 · 후처리 · 품질 (ARCHITECTURE 12.2 · 17.1 · 17.2절). 담당 gfx-stage.
//# allFunctionsCalledOnLoad
// 경기장은 stage/arena.js 가 조립하고, 여기서는 캐시 · 켜고 끄기 · 사건 배달 · 품질 · 그리기를 맡는다.

import * as THREE from './three.js';
import { BALANCE, PITCH_DEFAULT } from '../data/index.js';
import { resolveQuality, createAutoQuality, readEnv, gpuHash, savedAuto, AUTO_RULE, TIERS } from './quality.js';      // [P]
import { createPost } from './post.js';
import { disposeObject, sweepGLB } from './gltf.js';
import { placeAll } from './matrix.js';
import { fastDraw } from './fastdraw.js';
import { dropUnseen } from './unseen.js';
import { createLightRig } from './stage/lights.js';
import { buildArena, nightKey } from './stage/arena.js';
import { loadCatalog, LAYOUTS_PATH } from './stage/props.js';
import { buildProxies } from './stage/proxies.js';
import { textureBytes } from './stage/util.js';
import { again } from '../core/retry.js';
import { calmMode } from '../core/calm.js';

const EXPOSURE = 1.0;
const MAX_CACHED = 1;                       // 새 경기장과 켜져 있는(바로 앞) 경기장 말고 더 들고 있는 곳 + 1: 두 곳만 든다 (한 곳이 질감 약 12 MB)
const AUTO_WARMUP_SEC = 2;
const BEAT_TRY = 3;                         // [P] 느린 박자에서 고르게 간 경기가 이만큼 이어지면 빠른 박자를 다시 해 본다
const OTHER_MODULES = ['chars', 'fx', 'camera', 'hud', 'audio'];

function warn(ctx, msg) {
  if (ctx.debug && typeof ctx.debug.warn === 'function') ctx.debug.warn('stage', msg);
}

function errText(err) { return err && err.message ? err.message : String(err); }

/** 카메라의 첫 자리: 중계 시점(GDD 12.1)의 정지 모습 */
function placeDefaultCamera(cam) {
  const c = BALANCE.camera;
  const pitch = (c.pitchDeg * Math.PI) / 180;
  cam.position.set(0, Math.sin(pitch) * c.distance, Math.cos(pitch) * c.distance);
  cam.lookAt(0, 0, 0);
}

export class Stage {
  constructor(ctx) {
    this.ctx = ctx;
    const canvas = ctx.dom && ctx.dom.canvas ? ctx.dom.canvas : undefined;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, stencil: false, powerPreference: 'high-performance' });
    const r = this.renderer;
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = EXPOSURE;
    r.info.autoReset = false;
    r.shadowMap.type = THREE.PCFShadowMap;
    r.setClearColor(0x000000, 1);
    this.fast = fastDraw(r);                         // 다시 그리는 것은 짧은 길로 (fastdraw.js)

    this.scene = new THREE.Scene();
    this.scene.name = 'hk-scene';
    this.scene.matrixWorldAutoUpdate = false;        // 행렬은 matrix.js 의 placeAll 이 (render)
    this.camera = new THREE.PerspectiveCamera(BALANCE.camera.fovDeg, 16 / 9, 0.3, 400);
    placeDefaultCamera(this.camera);
    this.groups = { world: new THREE.Group(), chars: new THREE.Group(), fx: new THREE.Group(), markers: new THREE.Group() };
    for (const [name, g] of Object.entries(this.groups)) { g.name = name; this.scene.add(g); }
    this.rig = createLightRig(this.scene);
    this.lighting = this.rig.lighting;

    this.env = readEnv(r, ctx.save);
    this._qualityName = (ctx.settings && ctx.settings.quality) || 'auto';
    ctx.quality = resolveQuality(this._qualityName, r, this.env);
    this.auto = null;
    this.size = { w: 1280, h: 720, dpr: 1, pr: 1 };
    this.box = { w: 0, h: 0 };
    this.post = createPost({ renderer: r, scene: this.scene, camera: this.camera, quality: ctx.quality, fx2d: ctx.dom ? ctx.dom.fx2d : null });
    this._applyRendererQuality(ctx.quality);
    this._initAuto();                       // 후처리가 선 뒤에: 저장된 계단(빛 번짐 끄기 · 해상도)을 바로 입힌다
    if (typeof window !== 'undefined') this.resize(window.innerWidth, window.innerHeight, window.devicePixelRatio || 1);

    this._uncull = null; this.over = null;             // over: 장면이 바뀌는 그림 (dissolve.js)
    this._arenas = new Map();               // key → Promise<Arena>
    this._short = new Set();                // 짓는 동안 파일을 받지 못한 경기장의 key
    this._assets = null;
    this.active = null;
    this._loaded = null;
    this.match = null;
    this.night = false;
    this._info = { drawCalls: 0, triangles: 0, textures: 0, geometries: 0, programs: 0 };
    this._lost = false;
    this._matchTime = 0;
    this._beat = undefined; this._pace = null;      // [P] 지난 경기가 머문 박자 · 지금 루프의 박자
    this._proxies = null;
    this._center = new THREE.Vector3();
    this._v = new THREE.Vector3();
    this._offs = [];
    this._text = (k, v) => (ctx.ui && typeof ctx.ui.t === 'function' ? ctx.ui.t(k, v) : '');   // Korean text for the jumbotron / LED ticker (existing keys only)
    this._wireBus();
    this._wireContext(canvas);
  }

  // ── 품질 ──────────────────────────────────────────────────────────────────

  _initAuto() {
    const q = this.ctx.quality;
    const was = savedAuto(this.env.saved, this.env.gpu, !!this.env.touch) || {};      // [P] 지난 실행이 남긴 것: 버거웠던 단계 · 마지막 한 걸음 · 박자
    this.auto = q.auto ? createAutoQuality({
      initial: q.name, touch: !!this.env.touch, step: was.step, fell: was.fell, falls: was.falls, good: was.good,      // [P]
    }) : null;
    this._applyStep();
  }

  /** [P] 자동 화질의 마지막 한 걸음 (17.1절). 경기와 경기 사이에만 불린다. 아무것도 새로 짓지 않는다 */
  _applyStep() {
    const old = this.ctx.quality, step = this.auto ? this.auto.step : '';
    if (!this.auto || old.step === step) return;
    const q = resolveQuality('auto', this.renderer, { ...this.env, tier: old.name, step });
    this.ctx.quality = q;
    this._cut(q);
    if (q.renderScale !== old.renderScale) this.resize(this.size.w, this.size.h, this.size.dpr);
    if (this.ctx.fx && this.ctx.fx.setQuality) this.ctx.fx.setQuality(q);
  }

  _cut(q) {
    this.post.setBloomOff(!!q.bloomOff);      // [P] 그림자를 발밑 그늘로 바꾸는 계단은 없앴다
  }

  _applyRendererQuality(q) {
    const r = this.renderer;
    r.shadowMap.enabled = !!q.shadows;
    this.rig.setShadows(q);
    this.post.rebuild(q);
    this._cut(q);
    this.resize(this.size.w, this.size.h, this.size.dpr);
  }

  /** 단계를 바꾼다 (17.1절): ctx.quality 를 새 객체로 → bus 'quality' → 여섯 모듈의 setQuality. 자동 조절은 경기를 불러올 때만 여기로 온다 */
  _applyQuality(name, autoState = null) {
    const env = { ...this.env };
    if (autoState) { env.tier = autoState.tier; env.step = autoState.step; }
    const q = resolveQuality(name, this.renderer, env);
    this.ctx.quality = q;
    this._applyRendererQuality(q);
    this._rebuildForQuality();
    if (this.ctx.bus) this.ctx.bus.emit('quality', q);
    for (const key of OTHER_MODULES) {
      const m = key === 'hud' ? this.ctx.ui && this.ctx.ui.hud : this.ctx[key];
      if (m && typeof m.setQuality === 'function') {
        try { m.setQuality(q); } catch (err) { warn(this.ctx, key + '.setQuality failed: ' + errText(err)); }
      }
    }
    return q;
  }

  /** 설정 · __hk.setQuality 로 이름이 바뀌었다 */
  setQualityName(name) {
    if (name !== 'auto' && !TIERS.includes(name)) return this.ctx.quality;
    this._qualityName = name;
    const q = this._applyQuality(name);
    this._initAuto();
    return q;
  }

  setQuality() { /* Stage 는 _applyQuality 에서 스스로 맞춘다 (12.1절의 빈 메서드) */ }

  _rebuildForQuality() {
    // 경기 사이(불러오는 중)라면 서 있는 경기장은 곧 치워진다: 다시 짓지 않고 모두 내려놓는다
    if (!this.match && this.active) this._activate(null);
    const keep = this.active;
    for (const [key, p] of this._arenas) {
      if (keep && key === keep.key) continue;
      p.then((a) => { if (a && a !== this.active) a.dispose(); }, () => {});
    }
    this._arenas.clear();
    if (keep) {
      const pitch = keep.pitch, night = keep.night;
      // RV-01: the rebuilt arena keeps the live crowd mood object (tension, celebrate / despair, wave survive the swap) and gets
      // the same teams as begin() gave the old one (sections, ultras, tifo, confetti palette, LED / jumbotron team codes)
      this._arenaFor(pitch, night, keep.crowdMood, keep.venue, keep.ground).then((a) => {
        if (this.active !== keep) return;
        this._activate(a);
        keep.dispose();
        this._teamsTo(a, this.match, true);
        a.bill(this._words);
        a.sync(this.match);
        this._precompile = true;           // the new materials compile on the next frame, not on the next goal camera (settings changed in the pause menu)
      }, (err) => warn(this.ctx, 'arena rebuild failed: ' + errText(err)));
    }
  }

  /** teams of match (null = title backdrop) → arena. keepMood: a mid-match rebuild must not reset the shared crowd mood */
  _teamsTo(a, match, keepMood = false) {
    const t = match && match.teams;
    a.setTeams(t && t[0] && t[0].colors ? t[0].colors.primary : null, t && t[1] && t[1].colors ? t[1].colors.primary : null, match || null, keepMood);
  }

  // ── 경기장 캐시 ──────────────────────────────────────────────────────────

  _assetsReady() {
    if (!this._assets) {
      const a = this.ctx.assets, before = a ? a.givenUp : 0;
      this._assets = Promise.all([
        a ? loadCatalog(a) : new Map(),
        a ? a.json(LAYOUTS_PATH) : null,
      ]).then(([catalog, layouts]) => ({ catalog, layouts }), () => ({ catalog: new Map(), layouts: null }))
        .then((r) => { if (a && a.givenUp !== before) this._assets = null; return r; });       // 끊겨서 빠진 것이 있다: 다음에 다시 받는다
    }
    return this._assets;
  }

  _arenaFor(pitch, night = false, mood = null, venue = null, ground = null) {
    const key = pitch.id + nightKey(night) + (venue ? ':' + venue.key : '') + (ground ? ':' + ground.key : '');
    // 파일을 잃은 채로 지은 경기장은 다시 짓는다. 서 있는 것은 새 것이 들어설 때 _activate 가 치운다
    if (this._short.has(key) && this._arenas.has(key)) {
      this._arenas.get(key).then((a) => { if (a && a !== this.active) a.dispose(); else if (a) a.short = true; }, () => {});
      this._arenas.delete(key);
    }
    if (!this._arenas.has(key)) {
      this._short.delete(key);
      const A = this.ctx.assets, before = A ? A.givenUp : 0;
      const p = this._assetsReady().then(({ catalog, layouts }) => buildArena({ pitch, catalog, layouts, quality: this.ctx.quality, night, assets: this.ctx.assets, text: this._text, mood, venue, ground, calm: () => calmMode(this.ctx) }));
      this._arenas.set(key, p);
      p.then(() => { if (A && A.givenUp !== before) this._short.add(key); }, () => this._arenas.delete(key));
      this._trimCache(key);
    }
    return this._arenas.get(key);
  }

  _trimCache(fresh) {
    const keys = Array.from(this._arenas.keys()).filter((k) => k !== fresh && (!this.active || k !== this.active.key));
    while (keys.length > MAX_CACHED - 1) {
      const k = keys.shift();
      const p = this._arenas.get(k);
      this._arenas.delete(k);
      p.then((a) => { if (a && a !== this.active) { a.dispose(); sweepGLB(); } }, () => {});
    }
  }

  _activate(arena) {
    if (this.active === arena) return;
    const old = this.active;
    if (old) this.groups.world.remove(old.root);
    this.active = arena;
    if (old && old.short) old.dispose();
    if (!arena) return;
    this.groups.world.add(arena.root);
    this.rig.apply(arena.pitch.look, arena.night, arena.pitch.id);
    if (arena.bindRig) arena.bindRig(this.rig);
    this.renderer.setClearColor(this.lighting.fogColor, 1);
    arena.setViewport(this.size.h * this.size.pr, this.camera.fov);
  }

  _pitchOf(info) {
    if (info && info.pitch && info.pitch.look) return info.pitch;
    const d = this.ctx.data;
    try { return d.getPitch(info && typeof info.pitch === 'string' ? info.pitch : PITCH_DEFAULT); } catch { return d.getPitch(PITCH_DEFAULT); }
  }

  // ── 생명 주기 (12.1절) ───────────────────────────────────────────────────

  async load(info) {
    if (this._restep) { this._restep = false; this._applyStep(); }      // [P] 마지막 한 걸음 (settle): 로딩 화면 뒤에서
    if (this._retier) { this._retier = false; const m = this.auto && this.auto.memory; if (m) this._applyQuality('auto', m); }      // 다음 경기의 단계 (settle): 다른 모듈의 load 보다 먼저
    try {
      const pitch = this._pitchOf(info);
      this.context = (info && info.context) || null;                     // 이 경기의 맥락 (chars/markers.js 가 상대의 별을 읽는다)
      const V = info && info.context && info.context.venue ? await again(() => import('./stage/venue.js')) : null, venue = V ? V.resolveVenue(info.context) : null;
      this._words = V && !venue ? (boards) => V.ledVoice(boards, info.context, this._text) : null;      // 전광 띠가 하는 말은 경기마다 다르다: 지어 둔 경기장에 담지 않는다
      this._loaded = await this._arenaFor(pitch, venue ? false : this.night || (V ? V.skyOf(info.context) : false), null, venue, V && !venue ? V.groundPlan(info.context) : null);
    } catch (err) {
      warn(this.ctx, 'load failed: ' + errText(err));
      this._loaded = null;
    }
  }

  begin(match) {
    this.match = match;
    this._matchTime = 0;
    this._box();
    if (this._loaded) this._activate(this._loaded);
    if (this.active) {
      this.active.reset();
      this._teamsTo(this.active, match);
      this.active.bill(this._words);
      this.active.sync(match);
    }
    this._ensureProxies();
    if (this.auto) this.auto.reset();
    this._precompile = !!this.active;   // R6: materials never yet in view (scoreboard, far props) compile now, not on a goal camera
  }

  resync(match) {
    this.match = match;
    if (this.active) this.active.sync(match);
  }

  onEvent(ev, match) {
    if (this.active) this.active.onEvent(ev, match);
  }

  sync(match, alpha) {
    this.match = match;
    if (this.active) this.active.sync(match);
    if (this._proxies) this._proxies.sync(match, alpha);
  }

  update(dt, frame) {
    const f = frame || { dt, worldDt: dt, rawDt: dt, paused: false };
    const cam = this.ctx.camera;
    const target = cam && cam.target && cam.target.isVector3 ? cam.target : this._center;
    if (this.active) {
      this.active.update(dt, f.worldDt ?? dt, this.camera, target, this.match);
      this.rig.follow(target.x, target.z);
      const a = this.active;
      if (a._fogBoost === undefined) { const g = a.pitch.hazards.find((h) => h.type === 'gust'); a._fogBoost = g ? g.fogBoost || 0 : 0; }   // looked up once, not per frame
      this.rig.setFogScale(1 - a._fogBoost * a.gust.k);
    }
    this.rig.tick(dt);   // stadium light cues (dim · strobe · flash · gold) on real time, so they move during cut-ins
    this.post.update(dt);
    this._autoStep(f);
  }

  _autoStep(f) {
    const a = this.auto;
    const m = this.match;
    if (!a || !m || f.paused || f.silent || !(f.rawDt > 0)) return;   // silent: __hk.stepUntil 의 그리지 않는 틱
    this._matchTime += f.rawDt;
    // 컷인이 뜬 동안은 세지 않는다: 그때 무거운 것은 화면을 덮은 그림이라 3D 의 해상도를 줄여도 가벼워지지 않고, 경기가 이어질 때 흐리기만 하다
    const card = m.cine && m.cine.len > 0 && m.cine.kind !== 'replay';
    if (this._matchTime >= AUTO_WARMUP_SEC && !card) a.sample(f.rawDt * 1000, f);      // [P] 재기만 한다: 경기 중에는 그림을 줄이지 않는다
    if (f.pace) this._pace = f.pace;      // [P] 늦을 때 내려가는 것은 루프의 박자다 (core/loop.js)
  }

  /** [P] 이 경기가 머문 박자를 다음 경기에 넘긴다. 늦은 그림이 거의 없던 경기가 BEAT_TRY 번 이어지면 빠른 박자를 다시 해 본다 */
  _keepBeat() {
    const m = this._pace && this._pace.memory;
    this._pace = null;
    if (!m) return;
    const was = this._beat;
    this._beat = m.fps ? { fps: m.fps, work: m.work, clean: m.clean ? (was && was.fps === m.fps ? was.clean + 1 : 1) : 0 } : null;
  }

  /** [P] createLoop 에 넘길 것 (scenes/match.js) */
  get beat() {
    if (this._beat === undefined) { const s = savedAuto(this.env.saved, this.env.gpu, !!this.env.touch), b = s && s.beat; this._beat = b && b.fps > 0 ? { fps: +b.fps, work: +b.work || 0, clean: b.clean | 0 } : null; }
    const b = this._beat;
    return b ? { from: b.fps, fromWork: b.clean >= BEAT_TRY ? 0 : b.work } : null;
  }

  end() {
    if (this.auto && this.match) {
      const now = this.auto.settle();
      if (now === 'tier') this._retier = true; else if (now) this._restep = true;      // [P]
      this._keepBeat();      // [P]
      if (this.ctx.save) this.ctx.save.set('autoTier', { v: 1, rule: AUTO_RULE, at: Date.now(), ...this.auto.memory, beat: this._beat, gpu: gpuHash(this.env.gpu) });
    }
    if (this.active) this.active.reset();
    this.match = null;
    if (this._proxies) this._proxies.sync(null);
  }

  dispose() {
    for (const off of this._offs) off();
    this._offs = [];
    for (const p of this._arenas.values()) p.then((a) => a && a.dispose(), () => {});
    this._arenas.clear();
    if (this.active) { this.active.dispose(); this.active = null; }
    if (this._proxies) { disposeObject(this._proxies.group); this._proxies = null; }
    this.post.dispose();
    this.renderer.dispose();
  }

  resize(w, h, dpr) {
    const q = this.ctx.quality;
    // [P] 해상도의 계단: 후처리가 있으면 화면과 표적은 그대로 두고 표적의 한 부분에만 그린다 (post.setScale). 바꾸는 순간에 새로 잡는 메모리가 없다. low 는 화면에 바로 그리므로 화면을 줄인다
    const full = Math.min(dpr || 1, q.pixelRatio || 1), k = q.renderScale || 1, part = !!this.post.composer, pr = full * k, real = part ? full : pr;
    this.size = { w: Math.max(1, w | 0), h: Math.max(1, h | 0), dpr: dpr || 1, pr };
    const c = this.renderer.domElement, same = c.width === Math.floor(this.size.w * real) && c.height === Math.floor(this.size.h * real) && this.renderer.getPixelRatio() === real;
    if (!same) { this.renderer.setPixelRatio(real); this.renderer.setSize(this.size.w, this.size.h, false); }
    this.camera.aspect = this.size.w / this.size.h;
    this.camera.updateProjectionMatrix();
    this.post.setSize(this.size.w, this.size.h, real);
    this.post.setScale(part ? k : 1);
    if (this.active) this.active.setViewport(this.size.h * pr, this.camera.fov);
    this._box();
  }

  /** 캔버스가 화면에서 차지하는 크기 (CSS px) */
  _box() { const c = this.renderer.domElement; this.box.w = c.clientWidth || 0; this.box.h = c.clientHeight || 0; }

  // ── 그리기 ────────────────────────────────────────────────────────────────

  /** object 의 재질을 처음 그리기 전에 짜 둔다 (끊김 방지) */
  precompile(object) {
    if (this._lost) return;
    try { this.post.compile(object); } catch { /* 처음 그릴 때 만든다 */ }
  }

  render() {
    if (this._lost) return;
    const r = this.renderer;
    // first frame after begin draws every visible arena object once, culling off, so materials that are never in the opening
    // view (scoreboard screen, far props) get their programs now instead of on a goal camera. Hidden objects are left alone.
    let uncull = null;
    if (this._precompile && this.active) {
      this._precompile = false;
      uncull = this._uncull || (this._uncull = []);
      uncull.length = 0;
      this.active.root.traverseVisible((o) => { if ((o.isMesh || o.isPoints || o.isLine || o.isSprite) && o.frustumCulled) { o.frustumCulled = false; uncull.push(o); } });
      // hidden until their first use (userData.prewarm)
      this.scene.traverse((o) => { if (o.userData.prewarm) this.precompile(o); });
    }
    r.info.reset();
    const sc = this.scene, all = sc.children;
    const L = placeAll(sc);
    sc.children = uncull || (this.ctx.settings && this.ctx.settings.safeDraw) ? L : dropUnseen(L, this.camera);            // 그리는 동안만: 그릴 것만 한 줄로 (matrix.js), 안 보일 것은 빼고 (unseen.js)
    const quick = !(this.ctx.settings && this.ctx.settings.safeDraw);         // 끄는 단추: 설정의 끊김 기록 (ui/screens/perf.js)
    if (quick) this.fast.begin(sc, this.rig.objects.sun);
    try { this.post.render(); } finally { sc.children = all; if (quick) this.fast.end(); }
    if (this.over) this.over.paint(r);      // 겹쳐 넘기는 지난 그림 (dissolve.js)
    if (uncull) { for (let i = 0; i < uncull.length; i++) uncull[i].frustumCulled = true; uncull.length = 0; }
    this._info.drawCalls = r.info.render.calls;
    this._info.triangles = r.info.render.triangles;
    this._info.textures = r.info.memory.textures;
    this._info.geometries = r.info.memory.geometries;
    this._info.programs = r.info.programs ? r.info.programs.length : 0;
  }

  /** v{x,y,z} → out{x,y} (CSS px, #hk-root 기준). 카메라 앞이고 화면 안이면 true */
  worldToScreen(v, out) {
    const p = this._v.set(v.x, v.y, v.z);
    this.camera.updateMatrixWorld();
    p.applyMatrix4(this.camera.matrixWorldInverse);
    const front = p.z < 0;
    p.applyMatrix4(this.camera.projectionMatrix);
    const w = this.box.w || this.size.w, h = this.box.h || this.size.h;      // 크기가 바뀔 때 재 둔 값: 그릴 때마다 읽으면 그때마다 화면의 배치를 다시 계산한다
    out.x = (p.x * 0.5 + 0.5) * w;
    out.y = (-p.y * 0.5 + 0.5) * h;
    return front && p.x >= -1 && p.x <= 1 && p.y >= -1 && p.y <= 1;
  }

  setGrade(grade, seconds = 0) { this.post.setGrade(grade, seconds); }

  /** (덤) 블룸 세기 배율을 seconds 에 걸쳐 바꾼다 — 필살기 연출용 */
  setBloom(scale, seconds = 0) { this.post.setBloom(scale, seconds); }

  /** 경기 없이 경기장만 세운다 (메뉴 · 실험실의 배경). null 이면 치운다. → Promise<Arena|null> */
  async setBackdrop(pitchId) {
    if (pitchId === null || pitchId === undefined) { this._activate(null); return null; }
    try {
      const arena = await this._arenaFor(this._pitchOf({ pitch: pitchId }), this.night);
      this._activate(arena);
      arena.reset();
      arena.setTeams(null, null);
      arena.sync(this.match);
      return arena;
    } catch (err) {
      warn(this.ctx, 'setBackdrop failed: ' + errText(err));
      return null;
    }
  }

  /** (덤) 밤 조명 — stagelab 의 item 'night'. 다음 load · setBackdrop 부터 */
  setNight(on) { this.night = !!on; }

  info() {
    const mem = this._memory();
    const st = this.active ? this.active.stats : null;
    return { ...this._info, textureMB: mem.textureMB, geometryMB: mem.geometryMB,
      stadium: st ? this._stadiumInfo(st) : null };
  }

  /** live stadium counters for stadium_check / stagelab (STADIUM_SPEC 8.5) — read-only, not per frame */
  _stadiumInfo(st) {
    const A = this.active, show = A.show, dir = A.director, fx = this.ctx.fx;
    return {
      seats: st.crowd, fans: st.fans, cards: st.cards, flashPts: st.flashPts, crowdFx: A.crowdFx ? A.crowdFx.alive : 0,
      show: show && show.info ? show.info() : null,
      burstsAlive: show && show.bursts && show.bursts.alive ? show.bursts.alive() : 0,
      director: dir ? dir.info() : null,
      marks: fx && fx.decals ? fx.decals.count : (this._labMarks ? this._labMarks.alive : 0),
    };
  }

  /** pitch surface under (x, z) for fx kick-up and marks (STADIUM_SPEC 7.5): 0 theme · 1 WET (beach tide band) · 2 SOFT */
  surfaceAt(x, z) { return this.active && this.active.surfaceAt ? this.active.surfaceAt(x, z) : 0; }

  /** crowd mood (STADIUM_SPEC 4.5) of the active arena — read-only numbers for audio / UI. null without an arena */
  get crowdMood() { return this.active ? this.active.crowdMood : null; }

  /**
   * fix-stadium V1 (for the camera team): where team t's supporters sit — out.set(x, y, z) at the centre of the section behind the
   * goal that team attacks (its goals, shells and confetti go off there). → out, or null without a crowd (moon, volcano, desert).
   * Event / cue time only; no allocation.
   */
  crowdFocus(t, out) {
    const c = this.active && this.active.crowd;
    if (!c || !c.seats || !c.seats.length) return null;
    const ul = c.ultras && c.ultras[t] && c.ultras[t].length ? c.ultras[t] : null;
    if (!ul) return out.set((t === 0 ? 1 : -1) * (c.homeSign || 1) * 31, 3.5, 0);
    let x = 0, y = 0, z = 0;
    for (let i = 0; i < ul.length; i++) { const s = c.seats[ul[i]]; x += s.wx; y += s.wy; z += s.wz; }
    return out.set(x / ul.length, y / ul.length, z / ul.length);
  }

  /** 질감 · 기하 메모리 추정 (17.2절): 질감 w × h × 4 × (밉맵 4/3), 기하 = BufferAttribute 바이트 */
  _memory() {
    const tex = new Set(), geo = new Set();
    this.scene.traverse((o) => {
      if (o.geometry) geo.add(o.geometry);
      const mats = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
      for (const m of mats) {
        for (const k of ['map', 'emissiveMap', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'alphaMap']) if (m[k] && m[k].isTexture) tex.add(m[k]);
        if (m.uniforms) for (const u of Object.values(m.uniforms)) if (u && u.value && u.value.isTexture) tex.add(u.value);
      }
    });
    let tb = 0, gb = 0;
    for (const t of tex) tb += textureBytes(t);
    const own = new Set();                 // 여러 도형이 나눠 쓰는 배열은 칩에도 하나다: 한 번만 센다
    for (const g of geo) {
      for (const a of Object.values(g.attributes)) if (a.array) own.add(a.array);
      if (g.index && g.index.array) own.add(g.index.array);
    }
    for (const a of own) gb += a.byteLength;
    const q = this.ctx.quality;
    if (q.shadows) tb += (q.shadowMapSize || 0) ** 2 * 4;
    const rt = this.size.w * this.size.h * this.size.pr * this.size.pr;
    if (this.post.composer) tb += rt * (8 * (q.post.msaa ? 2 : 1) + 4 + 4) + (q.post.bloom > 0 ? rt * 8 * 0.7 * 0.25 : 0);      // [P] 장면(넓은 색 + 깊이) · 마무리 · 빛 번짐의 작은 그림들
    return { textureMB: Math.round((tb / 1048576) * 10) / 10, geometryMB: Math.round((gb / 1048576) * 100) / 100 };
  }

  // ── 붙이는 일 ─────────────────────────────────────────────────────────────

  _wireBus() {
    const bus = this.ctx.bus;
    if (!bus) return;
    this._offs.push(bus.on('settings', (ev) => {
      if (ev && ev.key === 'quality' && ev.value !== this._qualityName) this.setQualityName(ev.value);
    }));
  }

  /** 컨텍스트를 되찾으면 렌더 타깃 · 후처리를 다시 만든다 (17.5절).
   *  계약과 다름: 12.2절은 Stage 가 bus 'context' 를 내라 하지만 core 의 main.js 가 이미 {lost:true/false} 를 내고 모듈을 resync 하므로 겹쳐 내지 않는다. */
  _wireContext(canvas) {
    if (!canvas || !canvas.addEventListener) return;
    // RV-08: render targets made on the old context are dropped while it is lost (delete* on a lost context is a silent no-op),
    // so nothing old is deleted on the restored context ("object does not belong to this context" + INVALID_OPERATION before).
    // three rebuilds programs / buffers / textures by itself; the shadow map is recreated on the next shadow pass.
    const lost = () => {
      this._lost = true;
      this.post.dispose();
      const sh = this.rig.objects.sun.shadow;
      if (sh && sh.map) { sh.map.dispose(); sh.map = null; }
    };
    const restored = () => {
      this._lost = false;
      this.post.rebuild(this.ctx.quality);
      this.resize(this.size.w, this.size.h, this.size.dpr);
    };
    canvas.addEventListener('webglcontextlost', lost);
    canvas.addEventListener('webglcontextrestored', restored);
    this._offs.push(() => { canvas.removeEventListener('webglcontextlost', lost); canvas.removeEventListener('webglcontextrestored', restored); });
  }

  /** ?dev=1 에서 Chars 가 빈 구현이면 캡슐 대역을 세운다 (검수용) */
  _ensureProxies() {
    if (this._proxies || !this.ctx.params || !this.ctx.params.dev) return;
    const hk = typeof window !== 'undefined' ? window.__hk : null;
    if (!hk || !Array.isArray(hk.stubs) || !hk.stubs.includes('chars')) return;
    this._proxies = buildProxies();
    this.groups.chars.add(this._proxies.group);
  }
}
