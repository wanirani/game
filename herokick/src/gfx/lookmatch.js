// src/gfx/lookmatch.js — '경기에서 보기': 상점의 방(lookroom.js)을 경기의 카메라 거리로 바꾼다 (docs/SHOP_SPEC.md 5.3 의 넷째). 담당 gfx-chars.
//# allFunctionsCalledOnLoad
//   const O = new Outdoor();  O.start(actor);  O.on(사건, toy);  O.after(worldDt, toy, 공의 자리);  O.lens(cam, 화면의 높이 몫, 가로 ÷ 세로, 그림의 높이 px);  O.stop();  O.dispose()
//   mateDefs(def) → 같은 유니폼을 입은 동료 넷의 정의
// 카메라의 거리 · 시야각 · 내려다보는 각은 경기의 기본 시점 그대로다: 산 뒤에 다르게 보이는 일이 없다. 캔버스가 화면의 절반이면 시야도 그만큼만 담아 선수의 크기가 경기와 같다.
// 처음 부를 때 한 번 받는 파일이다 (모자가 나는 것 · 신발의 조각은 경기의 그 코드가 그린다).

import * as THREE from './three.js';
import { BALANCE } from '../data/index.js';
import { CapFly } from './chars/capfly.js';
import { ParticlePool } from './fx/particles.js';
import { anchorOf } from './chars.js';

const DEG = Math.PI / 180, V = BALANCE.camera.views[BALANCE.modes.options.cameraView] || BALANCE.camera;
/** 경기의 카메라 거리 '보통' (m). 명세 5.3 */
export const OUT = Object.freeze({ dist: 25, pitch: V.pitchDeg, fov: V.fovDeg, y: 0.95 });
const STRIPE = 4, GREEN = ['#4a8f3c', '#569b45'];

/**
 * 경기장의 한쪽: 옆줄 · 광고판 · 난간 · 세 줄의 구경꾼. 네모와 상자를 한 덩이에 담아 한 번에 그린다. 두 띠(8 m)마다 똑같아서 잔디와 함께 되풀이해 옮겨도 끝이 보이지 않는다.
 * 그림 파일을 받지 않는다. 상점에서만 그리고 경기에는 쓰지 않는다
 */
const SIDE = -5.6, BOARD = ['#1f4fa8', '#f2f2ec', '#c8322d', '#f0c531'], CLOTH = ['#d9493a', '#e8e4da', '#3a66b8', '#f0c23a', '#5b6472', '#6fae5a', '#8a5aa8', '#e08a3c'], SKIN = ['#f0c4a0', '#d9a07a', '#b57a54'], HAIR = ['#241c1a', '#4a3324', '#2b2b33'];
function scenery() {
  const P = [], C = [], c = new THREE.Color();
  const quad = (a, b, d, e, hex, k = 1) => { c.set(hex).multiplyScalar(k); for (const v of [a, b, d, a, d, e]) { P.push(...v); C.push(c.r, c.g, c.b); } };
  /** 앞 · 위 · 오른쪽 옆만 있는 상자 (카메라는 앞의 위에서 본다) */
  const box = (x, y, z, w, h, d, hex, k = 1) => {
    const l = x - w / 2, r = x + w / 2, t = y + h, f = z + d / 2, q = z - d / 2;
    quad([l, y, f], [r, y, f], [r, t, f], [l, t, f], hex, k); quad([l, t, f], [r, t, f], [r, t, q], [l, t, q], hex, k * 1.25);
    quad([r, y, f], [r, y, q], [r, t, q], [r, t, f], hex, k * 0.72); quad([l, y, q], [l, y, f], [l, t, f], [l, t, q], hex, k * 0.72);
  };
  for (let s = -4; s < 4; s++) {
    const o = s * 2 * STRIPE;
    quad([o, 0, SIDE + 0.07], [o + 8, 0, SIDE + 0.07], [o + 8, 0, SIDE - 0.07], [o, 0, SIDE - 0.07], '#f4f6ee');                      // 옆줄
    quad([o, -0.004, SIDE - 1.5], [o + 8, -0.004, SIDE - 1.5], [o + 8, -0.004, SIDE - 9], [o, -0.004, SIDE - 9], '#8b8478', 0.7);      // 줄 밖의 바닥
    for (let i = 0; i < 4; i++) box(o + 1 + i * 2, 0, SIDE - 1.7, 1.94, 0.78, 0.12, BOARD[i], 0.86);
    for (let r = 0; r < 3; r++) {
      const z = SIDE - 2.9 - r * 0.95, y = r * 0.42;
      box(o + 4, y - 0.42, z, 8, 0.42, 0.95, '#6b6e76', 0.7);
      for (let i = 0; i < 12; i++) {
        const n = (i * 7 + r * 5) % 24;
        if (n === 3 || n === 11 || n === 20) continue;                                                                                   // 빈자리
        const x = o + 0.33 + i * 0.667 + ((n % 3) - 1) * 0.06, h = 1.05 + (n % 4) * 0.06;
        box(x, y, z, 0.42, h - 0.24, 0.26, CLOTH[(i * 3 + r * 5) % 8], 0.8); box(x, y + h - 0.24, z, 0.21, 0.2, 0.2, SKIN[n % 3], 0.95); box(x, y + h - 0.05, z - 0.02, 0.23, 0.08, 0.23, HAIR[(n >> 1) % 3]);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  return g;
}

/** 뒤따라 뛰는 넷의 자리 [앞, 옆] m */
export const WEDGE = Object.freeze([[-1.7, 1.7], [-1.7, -1.7], [-3.5, 3.1], [-3.5, -3.1]]);
/** 동료의 모습: 구단의 다른 사람들처럼 머리 · 피부 · 키가 저마다 다르다 */
export function mateDefs(def) {
  const L = def.look || {}, kt = def.gear && def.gear.kt;
  return WEDGE.map((_, i) => ({
    kind: 'generic', role: 'MF', club: def.club, no: [4, 7, 11, 2][i], nameEn: ['MIN', 'JUN', 'HO', 'SIK'][i], height: [1.76, 1.84, 1.72, 1.88][i], build: [0.9, 1, 1.12, 1][i],
    look: { skin: 1 + ((L.skin || 2) + i * 2) % 5, hair: ((L.hair || 0) + 3 + i * 2) % 10, hairCol: i % 3 ? 0 : 1, face: ((L.face || 0) + 1 + i) % 6, beard: i === 3 ? 1 : 0, boots: i % 4, acc: 0 },
    ...(kt ? { gear: { kt } } : {}),
  }));
}

export class Outdoor {
  constructor() {
    const n = 14, geo = new THREE.PlaneGeometry(n * STRIPE, 70, n, 1).toNonIndexed(), c = [], g = GREEN.map((h) => new THREE.Color(h));
    geo.rotateX(-Math.PI / 2);
    const x = geo.attributes.position;
    for (let i = 0; i < x.count; i += 3) { const m = (x.getX(i) + x.getX(i + 1) + x.getX(i + 2)) / 3, k = g[Math.floor(m / STRIPE + 100) % 2]; for (let j = 0; j < 3; j++) c.push(k.r, k.g, k.b); }
    geo.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
    geo.deleteAttribute('normal'); geo.deleteAttribute('uv');
    this.lawn = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true })); this.lawn.position.y = -0.012;
    this.side = new THREE.Mesh(scenery(), this.lawn.material);
    this.glow = new ParticlePool(160, { additive: true }); this.dust = new ParticlePool(160, { additive: false });
    this.root = new THREE.Group(); this.root.visible = false;
    this.root.add(this.lawn, this.side, this.dust.points, this.glow.points);
    this._t = new THREE.Vector3();
    this.stub = { actors: [], ctx: { fx: { glow: this.glow, dust: this.dust } }, ball: { position: new THREE.Vector3() }, getAnchor: (id, name, out) => (this.stub.actors[id] ? anchorOf(this.stub.actors[id], name, out, this._t) : out.set(0, 0, 0)) };
    this.fly = new CapFly(this.stub);
    this.todo = []; this.actor = null;
  }

  start(actor) {
    if (this.actor !== actor) { actor.id = 0; this.stub.actors[0] = actor; this.fly.begin({ cfg: { options: { mySlot: 0 } }, players: [] }); this.actor = actor; } else this.fly.reset();
    this.todo.length = 0; this.root.visible = true;
  }
  /** 선수를 갈아 끼웠다: 앞 사람의 모자를 놓는다 */
  drop() { this.actor = null; this.stub.actors.length = 0; this.fly.list.length = this.fly.hats.length = 0; }
  stop() { if (this.actor) this.fly.reset(); this.glow.clear(); this.dust.clear(); this.todo.length = 0; this.root.visible = false; }

  /** 사건은 몸이 그 틱의 자리를 잡은 다음에 듣는다 (after) */
  on(ev) { this.todo.push(ev); }
  after(dt, toy, ballAt) {
    this.stub.ball.position.copy(ballAt);
    for (const ev of this.todo) this.fly.on(ev, toy);
    this.todo.length = 0;
    this.fly.update(dt, toy);
    this.glow.update(dt, dt); this.dust.update(dt, dt);
    this.side.position.x = this.lawn.position.x = Math.round(toy.players[0].x / (2 * STRIPE)) * 2 * STRIPE;      // 같은 띠를 되풀이해 옮긴다: 끝이 보이지 않고 줄은 제자리다
  }

  /** part = 캔버스가 화면 높이에서 차지하는 몫 */
  lens(cam, part, aspect, h) {
    const p = OUT.pitch * DEG;
    cam.fov = 2 * Math.atan(Math.tan((OUT.fov / 2) * DEG) * part) / DEG; cam.aspect = aspect; cam.near = 5; cam.far = 80;
    cam.position.set(0, OUT.y + Math.sin(p) * OUT.dist, Math.cos(p) * OUT.dist); cam.lookAt(0, OUT.y, 0);
    cam.updateProjectionMatrix(); cam.updateMatrixWorld(true);
    this.glow.setScale(h, cam); this.dust.setScale(h, cam);
  }

  dispose() {
    this.fly.list.length = 0; this.root.removeFromParent();
    this.lawn.geometry.dispose(); this.side.geometry.dispose(); this.lawn.material.dispose(); this.glow.dispose(); this.dust.dispose();
  }
}
