// src/dev/nullmods.js — 렌더 모듈 여섯의 빈 구현 (ARCHITECTURE 18.3절).
// ?dev=1 일 때 boot 가 진짜 모듈을 받지 못한 자리에만 들어간다. src/sim/** 은 들여오지 않는다.

import * as THREE from '../gfx/three.js';
import { BALANCE, getPitch } from '../data/index.js';
import { matchIntentFromParams } from '../core/params.js';

const ZERO_INFO = Object.freeze({ drawCalls: 0, triangles: 0, textures: 0, geometries: 0, programs: 0 });

/** 12.1절의 생명 주기를 모두 빈 함수로 (load 는 바로 풀리는 Promise). */
export class NullModule {
  constructor(ctx) { this.ctx = ctx; }
  load() { return Promise.resolve(); }
  begin() {}
  resync() {}
  onEvent() {}
  sync() {}
  update() {}
  end() {}
  dispose() {}
  setQuality() {}
  resize() {}
}

// ── NullStage: WebGL 없이 #hk-canvas 에 2D 로 위에서 본 경기장 ─────────────────

const F = BALANCE.field;
const VIEW_X = F.halfLength + F.goal.depth + 1.5;    // 그리는 범위의 반 (m)
const VIEW_Z = F.halfWidth + 1.5;
const ENT_COLORS = { wall: '#9ad0ff', saveWall: '#c8b48a', shock: '#ffd060', pull: '#c080ff', freeze: '#a0f0ff', clone: '#ffffff',
  decoy: '#bbbbbb', mount: '#d09050', splitBall: '#ffffff', fissure: '#ff8040', sweeper: '#ff6060', summonProp: '#f0c040' };
const HAZARD_COLORS = { meteor: '#ff7040', vent: '#ff4020', tide: '#60b0ff', gust: '#f0d890' };

const lerp = (a, b, t) => a + (b - a) * t;

export class NullStage extends NullModule {
  constructor(ctx) {
    super(ctx);
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(BALANCE.camera.fovDeg, 16 / 9, 0.3, 400);
    this.camera.position.set(0, 14, 18);
    this.camera.lookAt(0, 0, 0);
    this.groups = { world: new THREE.Group(), chars: new THREE.Group(), fx: new THREE.Group(), markers: new THREE.Group() };
    for (const g of Object.values(this.groups)) this.scene.add(g);
    this.lighting = {
      sunDir: new THREE.Vector3(-0.45, 0.62, -0.64).normalize(), sunColor: new THREE.Color('#fff1d6'), sunIntensity: 2.6,
      ambientSky: new THREE.Color('#9cc4ff'), ambientGround: new THREE.Color('#4e7a3a'), ambientIntensity: 0.75,
      rimColor: new THREE.Color('#ffd9a0'), rimIntensity: 1.1, fogColor: new THREE.Color('#ffd9a8'),
    };
    this.renderer = null;
    this.match = null;
    this.alpha = 1;
    this.look = null;
    this.recent = [];
    this.g2d = null;
    this.size = { w: 0, h: 0, dpr: 1 };
    this._v = new THREE.Vector3();
  }

  load(info) {
    this.look = info && info.pitch ? info.pitch.look : null;
    return Promise.resolve();
  }

  begin(match) { this.match = match; this.recent.length = 0; this.lookFor(match); }
  resync(match) { this.match = match; this.lookFor(match); }
  end() { this.match = null; }
  sync(match, alpha) { this.match = match; this.alpha = alpha; }

  onEvent(ev) {
    this.recent.push(ev.type + (ev.phase ? ':' + ev.phase : ev.stage !== undefined ? ':' + ev.stage : ev.kind ? ':' + ev.kind : ''));
    if (this.recent.length > 6) this.recent.shift();
  }

  lookFor(match) {
    try { this.look = getPitch(match.cfg.pitch).look; } catch { /* 앞의 것 그대로 */ }
  }

  setGrade() {}
  setBackdrop() {}
  info() { return { ...ZERO_INFO }; }

  resize(w, h) {
    this.camera.aspect = w > 0 && h > 0 ? w / h : 16 / 9;
    this.camera.updateProjectionMatrix();
  }

  /** v{x,y,z} → out{x,y} (CSS 픽셀, #hk-root 기준). 카메라 앞이고 화면 안이면 true. */
  worldToScreen(v, out) {
    const root = this.ctx.dom && this.ctx.dom.root;
    const w = root ? root.clientWidth : 1280;
    const h = root ? root.clientHeight : 720;
    this.camera.updateMatrixWorld();
    const p = this._v.set(v.x, v.y, v.z).project(this.camera);
    out.x = (p.x * 0.5 + 0.5) * w;
    out.y = (-p.y * 0.5 + 0.5) * h;
    return p.z > -1 && p.z < 1 && p.x >= -1 && p.x <= 1 && p.y >= -1 && p.y <= 1;
  }

  canvas2d() {
    const canvas = this.ctx.dom && this.ctx.dom.canvas;
    if (!canvas) return null;
    const dpr = Math.min(2, (typeof devicePixelRatio === 'number' && devicePixelRatio) || 1);
    const w = Math.max(1, Math.round(canvas.clientWidth * dpr));
    const h = Math.max(1, Math.round(canvas.clientHeight * dpr));
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    if (!this.g2d) this.g2d = canvas.getContext('2d');
    this.size.w = w; this.size.h = h; this.size.dpr = dpr;
    return this.g2d;
  }

  render() {
    const g = this.canvas2d();
    if (!g) return;
    const { w, h, dpr } = this.size;
    const look = this.look;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = look ? look.ground.outer : '#2a7a3c';
    g.fillRect(0, 0, w, h);
    const scale = Math.min(w / (VIEW_X * 2), h / (VIEW_Z * 2)) * 0.96;
    g.setTransform(scale, 0, 0, scale, w / 2, h / 2);   // 화면 오른쪽 = +X, 화면 위 = −Z (2.3절)
    drawPitch(g, look);
    const m = this.match;
    if (m) {
      drawHazards(g, m);
      drawEnts(g, m);
      drawPlayers(g, m, this.alpha);
      drawBall(g, m, this.alpha);
    }
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (m) drawLabels(g, m, this.recent, w / dpr);
  }
}

function drawPitch(g, look) {
  const colors = look ? look.ground.colors : ['#3fa34d', '#2f8f45'];
  const stripes = look && look.ground.stripes ? look.ground.stripes : 8;
  const L = F.halfLength, W = F.halfWidth;
  const sw = (L * 2) / stripes;
  for (let i = 0; i < stripes; i++) {
    g.fillStyle = colors[i % colors.length];
    g.fillRect(-L + i * sw, -W, sw + 0.01, W * 2);
  }
  g.strokeStyle = look ? look.lineColor : '#ffffff';
  g.lineWidth = 0.15;
  g.strokeRect(-L, -W, L * 2, W * 2);
  line(g, 0, -W, 0, W);
  g.beginPath(); g.arc(0, 0, F.centerCircleRadius, 0, Math.PI * 2); g.stroke();
  for (const s of [-1, 1]) {
    g.strokeRect(s > 0 ? L - F.goalArea.depth : -L, -F.goalArea.halfWidth, F.goalArea.depth, F.goalArea.halfWidth * 2);
    g.fillStyle = 'rgba(255,255,255,0.35)';
    g.fillRect(s > 0 ? L : -L - F.goal.depth, -F.goal.halfWidth, F.goal.depth, F.goal.halfWidth * 2);
    g.strokeRect(s > 0 ? L : -L - F.goal.depth, -F.goal.halfWidth, F.goal.depth, F.goal.halfWidth * 2);
  }
}

function line(g, x0, y0, x1, y1) { g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); }

function drawHazards(g, m) {
  for (const hz of m.hazards) {
    if (hz.stage !== 'warn' && hz.stage !== 'active') continue;
    const color = HAZARD_COLORS[hz.type];
    if (!color) continue;
    g.strokeStyle = color;
    g.fillStyle = hz.stage === 'warn' ? 'rgba(255,255,255,0.12)' : color + '66';
    g.lineWidth = 0.18;
    if (hz.r > 0) {
      g.beginPath(); g.arc(hz.x, hz.z, hz.r, 0, Math.PI * 2); g.fill(); g.stroke();
    } else if (hz.dx || hz.dz) {
      for (let i = -2; i <= 2; i++) {
        const ox = hz.dz * i * 4, oz = hz.dx * i * 4;
        line(g, ox - hz.dx * 3, oz - hz.dz * 3, ox + hz.dx * 3, oz + hz.dz * 3);
      }
    }
  }
}

function drawEnts(g, m) {
  for (const e of m.ents) {
    const color = ENT_COLORS[e.type] || '#ffe080';
    g.strokeStyle = color;
    g.fillStyle = color + '55';
    g.lineWidth = 0.12;
    if (e.type === 'fissure' && e.data) { g.lineWidth = 0.3; line(g, e.data.x0, e.data.z0, e.data.x1, e.data.z1); continue; }
    const r = Math.max(0.35, Math.min(6, e.type === 'shock' ? e.sx : Math.max(e.sx, e.sz) * 0.5));
    g.beginPath(); g.arc(e.x, e.z, r, 0, Math.PI * 2); g.fill(); g.stroke();
  }
}

function drawPlayers(g, m, alpha) {
  for (const p of m.players) {
    const t = m.teams[p.team];
    const x = p.tp ? p.x : lerp(p.px, p.x, alpha);
    const z = p.tp ? p.z : lerp(p.pz, p.z, alpha);
    const r = 0.55 + Math.min(1.5, p.y) * 0.15;
    const down = p.state === 'down' || p.state === 'launched' || p.state === 'out';
    g.globalAlpha = p.state === 'out' ? 0.35 : 1;
    g.fillStyle = 'rgba(0,0,0,0.3)';
    g.beginPath(); g.ellipse(x + 0.12, z + 0.12, r, down ? r * 0.55 : r, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = p.isGK ? t.colors.accent : t.colors.primary;
    g.strokeStyle = t.colors.secondary;
    g.lineWidth = 0.14;
    g.beginPath(); g.ellipse(x, z, r, down ? r * 0.55 : r, 0, 0, Math.PI * 2); g.fill(); g.stroke();
    g.strokeStyle = '#ffffff';
    g.lineWidth = 0.1;
    line(g, x, z, x + Math.sin(p.yaw) * r * 1.4, z + Math.cos(p.yaw) * r * 1.4);
    if (t.ctrl === p.id || p.hasBall || p.state === 'special') {
      g.strokeStyle = p.state === 'special' ? '#ffe040' : t.ctrl === p.id ? '#ffffff' : '#ffd24a';
      g.lineWidth = 0.12;
      g.beginPath(); g.arc(x, z, r + 0.3, 0, Math.PI * 2); g.stroke();
    }
    g.globalAlpha = 1;
  }
}

function drawBall(g, m, alpha) {
  const b = m.ball;
  const x = b.tp ? b.x : lerp(b.px, b.x, alpha);
  const z = b.tp ? b.z : lerp(b.pz, b.z, alpha);
  const y = b.tp ? b.y : lerp(b.py, b.y, alpha);
  const r = Math.max(0.28, b.r * b.scale * 2.4);
  g.fillStyle = 'rgba(0,0,0,0.35)';
  g.beginPath(); g.arc(x, z, r, 0, Math.PI * 2); g.fill();
  const lift = Math.min(3, y * 0.25);
  if (b.hidden) {
    g.strokeStyle = 'rgba(255,255,255,0.6)';
    g.lineWidth = 0.08;
    g.beginPath(); g.arc(x, z - lift, r * 1.4, 0, Math.PI * 2); g.stroke();
    return;
  }
  g.fillStyle = b.mode === 'special' ? '#ffe040' : '#ffffff';
  g.strokeStyle = '#202020';
  g.lineWidth = 0.06;
  g.beginPath(); g.arc(x, z - lift, r, 0, Math.PI * 2); g.fill(); g.stroke();
}

function pad2(n) { return n < 10 ? '0' + n : String(n); }

function drawLabels(g, m, recent, w) {
  const secs = Math.max(0, Math.ceil(((m.clock.limit || 0) - m.clock.ticks) / 60));
  const clock = m.clock.limit ? pad2(Math.floor(secs / 60)) + ':' + pad2(secs % 60) : '+' + Math.floor(m.clock.ticks / 60);
  const t0 = m.teams[0], t1 = m.teams[1];
  g.font = '600 20px "HK UI", sans-serif';
  g.textBaseline = 'top';
  g.textAlign = 'center';
  const text = t0.short + '  ' + m.score[0] + ' - ' + m.score[1] + '  ' + t1.short + '   ' + clock;
  const tw = g.measureText(text).width + 32;
  g.fillStyle = 'rgba(10,12,20,0.72)';
  g.fillRect(w / 2 - tw / 2, 8, tw, 32);
  g.fillStyle = '#ffffff';
  g.fillText(text, w / 2, 14);
  g.font = '14px "HK UI", sans-serif';
  g.textAlign = 'left';
  g.fillStyle = 'rgba(255,255,255,0.85)';
  const info = 'phase ' + m.phase + '  tick ' + m.tick + (m.cine ? '  cine ' + m.cine.kind + ' ' + m.cine.t + '/' + m.cine.len : '');
  g.fillText(info, 12, 48);
  recent.forEach((s, i) => g.fillText(s, 12, 68 + i * 17));
}

// ── NullChars ────────────────────────────────────────────────────────────────

const ANCHOR_H = { root: 0, hips: 0.95, chest: 1.35, head: 1.65, top: 1.85, handL: 1.1, handR: 1.1, footL: 0.05, footR: 0.05 };
const ANCHOR_SIDE = { handL: 0.35, handR: -0.35, footL: 0.15, footR: -0.15 };   // +X 가 캐릭터의 왼쪽 (2.3절)

export class NullChars extends NullModule {
  constructor(ctx) {
    super(ctx);
    this.actors = [];
    this.ball = new THREE.Object3D();
    this.match = null;
  }
  begin(match) { this.match = match; }
  resync(match) { this.match = match; }
  sync(match) {
    this.match = match;
    const b = match.ball;
    this.ball.position.set(b.x, b.y, b.z);
  }
  end() { this.match = null; }

  /** → out (Vector3, 세계 좌표). id 가 'ball' 이면 공의 중심. */
  getAnchor(id, name, out) {
    const target = out || new THREE.Vector3();
    const m = this.match || this.ctx.match;
    if (!m) return target.set(0, 0, 0);
    if (id === 'ball') return target.set(m.ball.x, m.ball.y, m.ball.z);
    const p = m.players[id];
    if (!p) return target.set(0, 0, 0);
    const side = ANCHOR_SIDE[name] || 0;
    const h = ANCHOR_H[name] ?? 0;
    // 옆 방향: 보는 방향 (sin yaw, cos yaw) 의 왼쪽 = (cos yaw, −sin yaw)
    return target.set(p.x + Math.cos(p.yaw) * side, p.y + h, p.z - Math.sin(p.yaw) * side);
  }
  getBone() { return null; }
  flash() {}
  setTint() {}
  setGhost() {}
  ghostOf() { return new THREE.Object3D(); }
  playCine() {}
  stopCine() {}
  async createActor(heroId) {
    return { id: -1, heroId, root: new THREE.Object3D(), placeholder: true, height: 1.8, play() {}, pose() {}, dispose() {} };
  }
}

// ── NullFx ───────────────────────────────────────────────────────────────────

export class NullFx extends NullModule {
  spawn() { return 0; }
  stop() {}
  flash() {}
  speedLines() {}
  letterbox() {}
  onomatopoeia() {}
  presets() { return []; }
  count() { return { particles: 0, emitters: 0, trails: 0, decals: 0 }; }
}

// ── NullCamera ───────────────────────────────────────────────────────────────

export class NullCamera extends NullModule {
  constructor(ctx) {
    super(ctx);
    this.target = new THREE.Vector3();
    this.shot = 'broadcast';
    this.mode = 'broadcast';
  }
  sync(match) {
    const cam = this.ctx.stage && this.ctx.stage.camera;
    const b = match.ball;
    this.target.set(b.x, b.y, b.z);
    if (!cam) return;
    cam.position.set(b.x, b.y + 14, b.z + 18);
    cam.lookAt(this.target);
  }
  shake() {}
  setPreset() {}
  setMode(mode) { this.mode = mode || 'broadcast'; }
  cut() {}
}

// ── NullUI ───────────────────────────────────────────────────────────────────

export class NullUI {
  constructor(ctx) {
    this.ctx = ctx;
    this.hud = new NullModule(ctx);
    this.cutin = { show() {}, hide() {} };
    this.touch = { setVisible() {}, relayout() {} };
  }
  t(key, vars) { return vars === undefined ? String(key) : String(key) + ' ' + JSON.stringify(vars); }
  async flow() { return matchIntentFromParams(this.ctx.params, this.ctx.settings, this.ctx.save); }
  async after() { return { type: 'menu' }; }
  show() { return Promise.resolve(null); }
  hide() {}
  loading() {}
  banner() {}
  error(msg) {
    const host = this.ctx.dom && this.ctx.dom.system;
    if (!host) return;
    let box = host.querySelector('.hk-error');
    if (!box) { box = document.createElement('div'); box.className = 'hk-error'; host.appendChild(box); }
    box.textContent = String(msg);
  }
  async pauseMenu() { return 'resume'; }
  portrait() { return document.createElement('div'); }
}

// ── NullAudio ────────────────────────────────────────────────────────────────

export class NullAudio extends NullModule {
  constructor(ctx) {
    super(ctx);
    this.unlocked = false;
  }
  unlock() { return true; }
  play() { return null; }
  music() {}
  ambience() {}
  duck() {}
  setVolumes() {}
  setMuted() {}
  suspend() {}
  resume() {}
  names() { return []; }
}

export const NULLS = { stage: NullStage, chars: NullChars, fx: NullFx, camera: NullCamera, ui: NullUI, audio: NullAudio };

/** → bool.  mod instanceof NullModule || mod instanceof NullUI */
export function isStub(mod) { return mod instanceof NullModule || mod instanceof NullUI; }
