// src/gfx/chars/gear.js — 꾸밈의 그림: 조각 붙이기 · 머리카락 누르기 · 칠하기 (docs/SHOP_SPEC.md 3.3–3.7). 담당 gfx-chars.
//# allFunctionsCalledOnLoad
//   loadGear() → Promise<{ 이름: 조각 } | null>     assets/chars/gear.glb. 차림(def.gear)에 조각이 드는 선수가 처음 나올 때 한 번만 받는다. 없으면 칠만 한다
//   fuseGear(parts, def, look, o) → { parts, press, drop, tune, cells, … } | null     generic.js 의 bodyGeometry 가 몸 하나로 합칠 것들
//   paintGear(g, cells, def, kit, layer, x) → 그 층을 대신 칠했는가     generic_paint.js 가 제 차례마다 층의 이름으로 부른다. layer 가 없으면 옷 위에 얹을 수 있는 것을 모두 칠한다
//   capAt(actor) → { id, node, top } | null       CapFly · BootFx 는 capfly.js 의 것을 여기서 다시 내보낸다
// 모자는 몸에 합친 조각이고 제 뼈 하나(HAT_BONE, 머리 뼈의 자식)를 가진다. 튀고 날아가는 것은 그 뼈의 행렬만 바꾼다: 그리기 호출 · 셰이더 · 버퍼가 하나도 늘지 않는다.
// 몸의 삼각형 차례는 [맨머리 머리카락 | 몸 + 모자 | 눌린 머리카락]: 쓰고 있으면 뒤의 둘, 벗겨지면 앞의 둘을 그린다 (setDrawRange).
// 물건 · 색 · 로고 · 문신의 자료는 data/career/gear.js 에 있다. 몸에는 로고만 놓고 글자를 쓰지 않는다. 신발에는 로고 하나뿐이고 나란한 줄 · 휘어진 갈고리를 그리지 않는다 (2.2)

import * as THREE from '../three.js';
import { peekGLB } from '../gltf.js';
import { gearOf, brandOf, HAT_MOVE, KIT_LOOK, TATTOOS, TATTOO_INK } from '../../data/career/gear.js';
import { mix, luma, far } from './generic_paint.js';
import { kitLook } from './kitlook.js';

export { CapFly, BootFx } from './capfly.js';
export { kitLook, kitLite } from './kitlook.js';

export const GEAR_GLB = 'chars/gear.glb';
/** 모자 뼈의 이름과 쉬는 자리 (모자 선의 가운데, 키 1.8 m 의 몸에서) */
export const HAT_BONE = 'Gear_Cap';
export const HAT_AT = Object.freeze([0, 1.7, -0.012]);
const BALL = 0.1;                        // popband 가 얹힌 공의 반지름 (gear_parts.py)
const W0 = '#ffffff', K0 = '#000000';

// ── 질감의 자리 ───────────────────────────────────────────────────────────────

/** gear_parts.py 가 조각에 적어 둔 자리 (512×256 의 픽셀) */
const SRC = Object.freeze({ hat: [408, 224, 64, 32], brim: [472, 224, 34, 16], spot: [506, 224, 6, 16], inn: [472, 240, 40, 16], ring: [484, 160, 28, 22] });
/** 골키퍼가 모자와 손목 고리를 함께 쓸 때: 장갑 칸을 비켜 남는 칸을 나눈다 */
const TIGHT = Object.freeze({ hat: [408, 224, 44, 32], brim: [452, 224, 24, 16], spot: [476, 224, 4, 16], inn: [452, 240, 28, 16], ring: [480, 224, 32, 32] });
/** 크게 보이는 한 사람(내 선수): 두 배로 그리고, 그림 아래에 모자의 자리를 넉넉히 붙인다 */
const FINE = Object.freeze({ hat: [0, 258, 232, 78], brim: [236, 258, 112, 38], spot: [352, 258, 22, 78], inn: [236, 300, 112, 36], ring: [378, 258, 90, 60] });
const FINE_SIZE = Object.freeze([512, 340]);
/** 짝짝이 양말: 왼쪽 짝을 따로 칠할 자리 (그때만 그림이 더 길다) */
const SOCK_L = Object.freeze([0, 340, 88, 96]), ODD_SIZE = Object.freeze([512, 436]);
/** 왼팔만 따로 칠할 때의 자리: 필드 선수는 장갑 칸이 비어 있다 */
export const ARM_L = Object.freeze([408, 160, 76, 64]);

const has = (gear, k) => (gear && gear[k] ? gearOf(gear[k]) : null);
/** 문신 셋과 한쪽 토시: 두 팔의 그림이 다른가 */
const armsDiffer = (gear, gk, long) => !gk && !long && !!(gear && (gear.tL !== gear.tR || (gear.ar && gearOf(gear.ar).left)));

// ── 받기 ──────────────────────────────────────────────────────────────────────

let promise = null, PARTS = null;
const flat = (a) => { const out = new Float32Array(a.count * 3); for (let i = 0; i < a.count; i++) { out[i * 3] = a.getX(i); out[i * 3 + 1] = a.getY(i); out[i * 3 + 2] = a.getZ(i); } return out; };

/** 조각들 { 이름: { n, pos, nor, morph, share, index } } (generic.js 의 unpack 과 같은 모양) | null */
export function loadGear() {
  if (!promise) {
    promise = (async () => {
      const glb = await peekGLB(GEAR_GLB), out = {};
      if (!glb || !glb.scene) return null;
      glb.scene.traverse((o) => {
        if (!o.isMesh) return;
        const a = o.geometry.attributes, m = o.geometry.morphAttributes, share = {}, morph = [];
        for (const k of ['uv', 'color', 'skinIndex', 'skinWeight']) share[k] = a[k];
        for (let i = 0; m.position && i < m.position.length; i++) morph.push({ pos: flat(m.position[i]), nor: flat(m.normal[i]) });
        out[o.name] = { n: a.position.count, pos: flat(a.position), nor: flat(a.normal), morph, share, index: o.geometry.index.array };
      });
      return (PARTS = out);
    })().catch((e) => { console.warn('[hk:chars] gear shapes unusable - paint only (' + (e && e.message ? e.message : e) + ')'); return null; })
      .then((ok) => { if (!ok) promise = null; return ok; });
  }
  return promise;
}
/** 이 차림에 도형 조각이 드는가 */
export const needsParts = (gear) => Object.values(gear || {}).some((id) => { const x = gearOf(id); return !!x && x.parts.length > 0; });
/** 이 차림에서 머리에 쓴 것 | null */
export const hatOf = (gear) => has(gear, 'hd');

// ── 붙이기 ────────────────────────────────────────────────────────────────────

/** 모자 선의 높이. z 는 앞뒤 (gear_parts.py 의 line_y) */
const lineY = (z) => HAT_MOVE.line[1] + (z - 0.104) * ((HAT_MOVE.line[1] - HAT_MOVE.line[0]) / 0.224);
/** 거꾸로 쓴 모자의 앞은 반달처럼 열려 있다: 그 안의 앞머리는 누르지 않는다 (cap_b 의 arch) */
const ARCH = [[0, 0.040], [22.5, 0.028], [45, 0]];
function arch(x, z) {
  const d = Math.abs(Math.atan2(x, z - HAT_AT[2])) * 180 / Math.PI;
  for (let i = 1; i < ARCH.length; i++) if (d < ARCH[i][0]) { const [a, h] = ARCH[i - 1], [b, k] = ARCH[i]; return h + (k - h) * (d - a) / (b - a); }
  return 0;
}
/** 모자마다의 밑둘레 (반너비 · 앞 · 뒤)와 꼭대기의 높이 */
const BASE = Object.freeze({ capA: [0.1, 0.121, 0.122, 1.85], capB: [0.1, 0.122, 0.121, 1.85], pot: [0.111, 0.128, 0.125, 1.85], straw: [0.103, 0.123, 0.124, 1.87], gat: [0.0985, 0.119, 0.12, 1.875], visor: [0.0955, 0.124, 0.12, 1.79], popband: [0.1, 0.12, 0.12, 1.87] });
/** 조각의 꼭대기 (m) */
const topOf = (p) => { let y = 0; for (let i = 1; i < p.pos.length; i += 3) y = Math.max(y, p.pos[i]); return y; };
const EXP = 2.25;                        // 밑둘레는 네모난 타원 (gear_parts.py 의 oval)
const spread = (x, z, b) => Math.pow(Math.pow(Math.abs(x) / b[0], EXP) + Math.pow(Math.abs(z - HAT_AT[2]) / (z >= HAT_AT[2] ? b[1] : b[2]), EXP), 1 / EXP);

/** 머리카락을 모자 선에서 자르고 끝을 모자 안으로 당긴다 → 새 조각. 선 아래는 그대로 */
function press(p, base, open) {
  const top = (i) => { const x = p.pos[i * 3], z = p.pos[i * 3 + 2]; return lineY(z) + (open ? arch(x, z) : 0); };
  const above = new Uint8Array(p.n), index = [], pos = p.pos.slice(), nor = p.nor.slice();
  for (let i = 0; i < p.n; i++) above[i] = p.pos[i * 3 + 1] > top(i) ? 1 : 0;
  for (let t = 0; t < p.index.length; t += 3) { const a = p.index[t], b = p.index[t + 1], c = p.index[t + 2]; if (!(above[a] && above[b] && above[c])) index.push(a, b, c); }
  for (let i = 0; i < p.n; i++) {
    const y = p.pos[i * 3 + 1], x = p.pos[i * 3], z = p.pos[i * 3 + 2], L = top(i), k = spread(x, z, base) / (HAT_MOVE.inset * 0.965);      // 모자는 열여섯 모라 면의 가운데가 모서리보다 2% 안쪽이다
    if (above[i]) pos[i * 3 + 1] = Math.min(y, L + 0.004);
    // 선 가까이의 숱은 모자 밑으로 모인다: 선에서는 안쪽까지, 2.6 cm 아래에서는 그대로
    // 거꾸로 쓴 모자의 이마 끈은 모자 선에 있다: 앞머리도 그 자리에서는 끈 안쪽으로 지나간다
    const low = open ? Math.max(0, Math.min(1, 1 - (Math.abs(y - lineY(z)) - 0.014) / 0.016)) : 0;
    const near = Math.max(low, Math.min(1, 1 - (L - y) / 0.026));
    if (k > 1 && near > 0) { const s = 1 + (1 / k - 1) * near; pos[i * 3] = x * s; pos[i * 3 + 2] = HAT_AT[2] + (z - HAT_AT[2]) * s; }
  }
  return { ...p, pos, nor, index: Uint32Array.from(index) };
}

/** 머리카락과 머리의 겉이 방향 d 로 얼마나 나와 있는가 (O 에서) */
function reachOf(list, O, x, y, z, cos) {
  let r = 0;
  for (const p of list) for (let i = 0; i < p.n; i++) {
    const a = p.pos[i * 3] - O[0], b = p.pos[i * 3 + 1] - O[1], c = p.pos[i * 3 + 2] - O[2], l = Math.hypot(a, b, c), d = a * x + b * y + c * z;
    if (d > r && d > cos * l) r = d;
  }
  return r || BALL;
}

/** 팝콘 머리띠: 공 위에 적어 둔 높이를 그 선수의 머리카락 위로 옮긴다. 팝콘은 알마다 통째로 */
function layOnHair(p, hair, head) {
  const pos = p.pos.slice(), O = [0, 1.7, -0.012], list = [hair, head], uv = p.share.uv, band = new Map(), corn = new Map();
  const dir = (i) => { const x = pos[i * 3] - O[0], y = pos[i * 3 + 1] - O[1], z = pos[i * 3 + 2] - O[2], l = Math.hypot(x, y, z) || 1; return [x / l, y / l, z / l]; };
  for (let i = 0; i < p.n; i++) {
    const u = uv.getX(i) * 512, v = uv.getY(i) * 256, on = v > 200;      // 팝콘은 모자 칸, 띠는 머리띠 칸
    const key = on ? Math.floor((u - SRC.hat[0] - 1.2) / (SRC.hat[2] - 2.4) * 6) : Math.round(u * 4), box = on ? corn : band;
    if (!box.has(key)) box.set(key, []);
    box.get(key).push(i);
  }
  for (const [box, cos] of [[band, 0.982], [corn, 0.965]]) for (const ids of box.values()) {
    const m = [0, 0, 0];
    for (const i of ids) { const d = dir(i); m[0] += d[0]; m[1] += d[1]; m[2] += d[2]; }
    const l = Math.hypot(...m) || 1; m[0] /= l; m[1] /= l; m[2] /= l;
    const lift = Math.max(-0.004, reachOf(list, O, m[0], m[1], m[2], cos) - BALL);
    for (const i of ids) { const d = box === corn ? m : dir(i); for (let c = 0; c < 3; c++) pos[i * 3 + c] += d[c] * lift; }
  }
  return { ...p, pos };
}

/** 선캡: 띠가 지나는 높이에서 머리카락의 겉을 재어, 숱이 많으면 띠를 넓히고 그래도 넘치는 숱은 띠 안으로 모은다 */
function belt(p, hair) {
  const Y = 1.719, H = 0.034, wide = 0.012, pos = hair.pos.slice(), b = [0.0955, 0.124, 0.12];
  let most = 1;
  const I = hair.index;
  for (let t = 0; t < I.length; t += 3) for (let e = 0; e < 3; e++) {
    const a = I[t + e] * 3, c = I[t + (e + 1) % 3] * 3, y0 = pos[a + 1] - Y, y1 = pos[c + 1] - Y;
    if ((y0 > 0) === (y1 > 0)) continue;
    const k = y0 / (y0 - y1); most = Math.max(most, spread(pos[a] + (pos[c] - pos[a]) * k, pos[a + 2] + (pos[c + 2] - pos[a + 2]) * k, b));
  }
  const grow = Math.min(1 + wide / 0.1, most * 1.012);
  for (let i = 0; i < hair.n; i++) {
    const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2], s = spread(x, z, b) / (grow * 0.955), far = Math.max(0, Math.abs(y - Y) - H);
    const lim = 1 + far * 5;
    if (s > lim && far < 0.06) { pos[i * 3] = x * lim / s; pos[i * 3 + 2] = HAT_AT[2] + (z - HAT_AT[2]) * lim / s; }
  }
  const q = p.pos.slice();
  for (let i = 0; i < p.n; i++) { q[i * 3] *= grow; q[i * 3 + 2] = HAT_AT[2] + (q[i * 3 + 2] - HAT_AT[2]) * grow; }
  return [{ ...p, pos: q }, { ...hair, pos }];
}

/** 조각의 UV 를 이 선수의 자리로 옮기는 함수 (v 는 그림의 높이로 나눈다) */
function mover(cells, size) {
  const from = Object.entries(SRC);
  return (u, v) => {
    const x = u * 512, y = v * 256;
    for (const [k, r] of from) if (x >= r[0] && x <= r[0] + r[2] && y >= r[1] && y <= r[1] + r[3]) {
      const c = cells[k]; return [(c[0] + (x - r[0]) / r[2] * c[2]) / size[0], (c[1] + (y - r[1]) / r[3] * c[3]) / size[1]];
    }
    return [x / size[0], y / size[1]];
  };
}

const linear = (h) => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };

/**
 * 몸에 합칠 것들 → {
 *   parts   더 붙일 조각 [[이름, 조각, 머리에 붙는가]]
 *   hair    쓰고 있을 때의 머리카락 조각 (눌렀거나 띠로 모은 것), 없으면 그대로
 *   off     벗겨질 수 있는가: 참이면 맨머리의 머리카락도 함께 싣는다
 *   drop    빼는 조각의 이름들 (모자 밑의 머리띠)
 *   tune(이름, 배열들, v0, n)   합친 뒤 고칠 것: 왼팔의 UV · 짝짝이 색
 *   size    질감의 크기(512×256 의 픽셀로) · fine 두 배로 그리는가 · cells 모자의 자리들 · hat 물건 | null · armL 왼팔을 따로 칠하는가 }
 * parts = generic.js 의 조각들, look = normLook 을 거친 외형, o = { gk, long, hair 머리카락의 이름, room 더 실을 수 있는 삼각형 }
 */
export function fuseGear(parts, def, look, o = {}) {
  const gear = def && def.gear;
  if (!gear || !Object.keys(gear).length) return null;
  const G = PARTS || {}, hat = hatOf(gear), ar = has(gear, 'ar'), kt = has(gear, 'kt'), sk = has(gear, 'sk'), bt = has(gear, 'bt');
  const fine = def.kind === 'custom', ringed = !!ar && ar.parts.includes('rings');
  const odd = fine && !!sk && !!sk.left;
  const cells = fine ? FINE : o.gk && ringed && hat ? TIGHT : o.gk && ringed ? { ...SRC, ring: TIGHT.ring } : SRC, size = odd ? ODD_SIZE : fine ? FINE_SIZE : [512, 256];
  const out = { parts: [], hair: null, off: false, drop: [], cells, size, fine, hat: null, armL: armsDiffer(gear, o.gk, o.long), odd, tris: 0 };
  const put = (name, onHead) => { if (G[name]) { out.parts.push([name, G[name], onHead]); out.tris += G[name].index.length / 3; } return !!G[name]; };
  if (hat && hat.parts.every((n) => G[n])) {
    const name = hat.parts[0], base = BASE[name], hair = parts.get(o.hair);
    out.hat = { id: hat.id, part: name, top: Math.max(base[3], ...hat.parts.slice(1).map((n) => topOf(G[n]))) - 1.786 };      // 안테나의 끝까지
    out.drop.push('headband');
    if (name === 'popband') out.parts.push([name, layOnHair(G.popband, hair, parts.get('head')), true]);
    else if (name === 'visor') { const [v, h] = belt(G.visor, hair); out.parts.push([name, v, true]); out.hair = h; }
    else {
      for (const n of hat.parts) out.parts.push([n, G[n], true]);
      out.hair = press(hair, base, name === 'capB');
      out.off = true;
    }
  }
  if (ringed) put('rings', false);
  if (bt && bt.parts.includes('cuffs')) put('cuffs', false);
  if (kt && kt.parts.includes('collar') && (o.room ?? 1e9) >= (G.collar ? G.collar.index.length / 3 : 0)) out.collar = put('collar', false);
  const move = mover(cells, size), added = new Set(out.parts.map((x) => x[0]));
  const two = [[odd ? null : sk, 'socks'], [bt, 'boots'], [bt, 'cuffs']].filter(([x]) => x && x.left && typeof x.left === 'string').map(([x, n]) => [n, linear(x.left)]);
  out.tune = (name, A, v0, n) => {
    const uv = A.uv, pos = A.position, N = uv instanceof Uint16Array ? 65535 : uv instanceof Uint8Array ? 255 : 1, put = N === 1 ? (i, u, v) => { uv[i * 2] = u; uv[i * 2 + 1] = v; } : (i, u, v) => { uv[i * 2] = Math.round(u * N); uv[i * 2 + 1] = Math.round(v * N); };
    if (added.has(name)) for (let i = v0; i < v0 + n; i++) { const [u, v] = move(uv[i * 2] / N, uv[i * 2 + 1] / N); put(i, u, v); }
    else {
      const arm = out.armL && name === 'arms', left = odd && name === 'socks', r = [360, 44, 76, 68];
      for (let i = v0; i < v0 + n; i++) {
        let x = uv[i * 2] / N * 512, y = uv[i * 2 + 1] / N * 256;
        if (arm && pos[i * 3] > 0) { x = ARM_L[0] + (x - r[0]); y = ARM_L[1] + (y - r[1]) * (ARM_L[3] / r[3]); }
        if (left && pos[i * 3] > 0) { x += SOCK_L[0] - 128; y += SOCK_L[1] - 160; }
        put(i, x / size[0], y / size[1]);
      }
    }
    for (const [k, c] of two) if (k === name) { const C = A.color, real = C instanceof Float32Array; for (let i = v0; i < v0 + n; i++) if (pos[i * 3] > 0) for (let j = 0; j < 3; j++) { const w = C[i * 4 + j] * c[j]; C[i * 4 + j] = real ? w : Math.round(w); } }
  };
  return out;
}

// ── 칠하기 ────────────────────────────────────────────────────────────────────

const PATHS = new Map();
const P2 = (d) => { let p = PATHS.get(d); if (!p) PATHS.set(d, (p = new Path2D(d))); return p; };
const at = (g, fn) => { g.save(); fn(g); g.restore(); };
const inRect = (g, r, fn) => at(g, () => { g.beginPath(); g.rect(r[0], r[1], r[2], r[3]); g.clip(); fn(r[0], r[1], r[2], r[3]); });
const seeded = (i) => { const v = Math.sin(i * 127.1 + 3.7) * 43758.5453; return v - Math.floor(v); };

/** 상표의 로고 하나를 (x, y) 가운데로 (2.1). w × h 는 24×24 칸이 놓일 크기. ground = 파낸 자리의 색, turn = 도는 각 */
export function paintLogo(g, brandId, x, y, w, h, ink, ground, turn = 0) {
  const B = brandOf(brandId), L = B && B.logo;
  if (!L) return;
  at(g, () => {
    g.translate(x, y); if (turn) g.rotate(turn); g.scale(w / 24, h / 24); g.translate(-12, -12);
    g.lineJoin = 'round'; g.lineCap = 'round'; g.fillStyle = g.strokeStyle = ink || B.ink;
    if (L.f) g.fill(P2(L.f));
    if (L.s) { g.lineWidth = L.w || 2; g.stroke(P2(L.s)); }
    if (L.n) { g.lineWidth = 0.9; g.stroke(P2(L.n)); }
    if (L.p) g.fill(P2(L.p));
    if (L.cut) { g.fillStyle = ground || B.bg; g.fill(P2(L.cut)); }
    if (L.dot) { g.fillStyle = ink || B.ink; g.fill(P2(L.dot)); }
  });
}

/** 살의 색에 맞춘 문신의 색 [그림, 테두리] */
export function tattooInk(skin) {
  const l = luma(skin), ink = l > 0.42 ? TATTOO_INK.light : TATTOO_INK.dark;
  return [ink, mix(skin, W0, l > 0.42 ? 0.42 : 0.3)];
}
/** 문신 하나를 (x, y, w, h) 칸에 (3.4) */
export function paintTattoo(g, art, x, y, w, h, skin, soft = 1) {
  const T = TATTOOS[art];
  if (!T) return;
  const [ink, edge] = tattooInk(skin);
  at(g, () => {
    g.translate(x, y); g.scale(w / 38, h / 62); g.lineJoin = 'round'; g.lineCap = 'round';
    const line = (c, more) => { g.strokeStyle = g.fillStyle = c; if (T.s) { g.lineWidth = Math.max(TATTOO_INK.thin, T.w || 3) + more * 2; g.stroke(P2(T.s)); } if (T.f) { if (more) { g.lineWidth = more * 2; g.stroke(P2(T.f)); } else g.fill(P2(T.f)); } };
    g.globalAlpha = 0.75 * soft; line(edge, TATTOO_INK.edge);
    g.globalAlpha = 0.96 * soft; line(ink, 0);
    if (T.cut) { g.globalAlpha = 1; g.fillStyle = mix(skin, W0, 0.12); g.fill(P2(T.cut)); }
    if (T.dot) { g.fillStyle = ink; g.fill(P2(T.dot)); }
  });
}

/** 로고에 알맞은 색: 바탕에서 읽히는 쪽 */
const inkOn = (ground, a, b) => (Math.abs(luma(a) - luma(ground)) > 0.3 ? a : Math.abs(luma(b) - luma(ground)) > 0.3 ? b : luma(ground) > 0.55 ? '#1a1a22' : W0);

/** 등번호 · 이름 · 앞번호 · 뒷목의 상표가 놓이는 자리 (몸판의 112×160 에서). 줄은 이 자리를 비켜 간다 */
const KEEP = Object.freeze({ front: [[41, 60, 30, 29]], back: [[22, 13, 70, 91]] });

/** 몸판의 무늬 (3.3). 그렸으면 글자 밑에 깔 판의 색, 판이 필요 없으면 'none', 그리지 않았으면 false. back 이면 그림을 좌우로 뒤집는다 */
function shirtPanel(g, id, C, x, y, w, h, back) {
  if (C.lite) return false;
  g.fillStyle = C.G; g.fillRect(x, y, w, h);
  at(g, () => {
    if (back) { g.translate(2 * x + w, 0); g.scale(-1, 1); }
    const clear = (fn) => at(g, () => { g.beginPath(); g.rect(x, y, w, h); for (const [a, b, c, d] of KEEP[back ? 'back' : 'front']) g.rect(x + (back ? w - a - c : a), y + b, c, d); g.clip('evenodd'); fn(); });
    if (id === 'kt_pop') {
      const f = P2(brandOf('boot_c').logo.f);
      for (let i = 0; i < 26; i++) {
        const cx = x + (41 * i) % 112, cy = y + (67 * i) % 160, k = 1.08, big = i % 3 === 0;
        for (const dx of cx < x + 14 ? [0, 112] : cx > x + 98 ? [0, -112] : [0]) at(g, () => { g.translate(cx + dx, cy); g.rotate((seeded(i) - 0.5) * 0.9); g.scale(k, k); g.translate(-12, -12); g.fillStyle = big ? C.A : C.T; g.fill(f); });
      }
    } else if (id === 'kt_burst') {
      const f = P2(brandOf('boot_b').logo.f), star = (fn) => at(g, () => { g.translate(x + w / 2, y + 70); g.scale(5.3, 6.3); g.translate(-12, -12); g.lineJoin = 'miter'; fn(); });
      star(() => { g.fillStyle = C.T; g.fill(f); });
      clear(() => star(() => { g.strokeStyle = C.A; g.lineWidth = 0.84; g.stroke(f); }));
    } else if (id === 'kt_grid') {
      g.fillStyle = C.T; g.fillRect(x, y, 13, h); g.fillRect(x + w - 13, y, 13, h);
      g.fillStyle = C.A;
      for (let i = 0; i < 16; i++) { const l = i % 5 === 0 ? 34 : 19; g.fillRect(x, y + 4 + i * 10, l, 3.4); g.fillRect(x + w - l, y + 4 + i * 10, l, 3.4); }
    } else if (id === 'kt_half') {
      g.fillStyle = C.T; g.fillRect(x + w / 2, y, w / 2, h);
      clear(() => { g.fillStyle = C.A; g.fillRect(x + w / 2 - 2.8, y, 5.6, h); });
    } else if (id === 'kt_lux') {
      const f = P2(brandOf('boot_f').logo.f);
      g.fillStyle = C.T;
      for (let r = 0; r < 12; r++) for (let c = 0; c < 8; c++) at(g, () => { g.translate(x + 7 + c * 14 + (r % 2 ? 7 : 0), y + 7 + r * 13.4); g.scale(0.52, 0.52); g.translate(-12, -12); g.fill(f); });
    }
  });
  return id === 'kt_burst' || id === 'kt_half' ? 'none' : C.G;
}

/** 팔뚝에 끼는 것들. r = 팔의 칸 */
function armBand(g, ar, r, wrist) {
  const B = brandOf(ar.brand), [x, y, w, h] = r, Y = (v) => y + h * v;
  const band = (v0, v1, c) => { g.fillStyle = c; g.fillRect(x, Y(v0), w, Y(v1) - Y(v0)); };
  const shade = (v0, v1) => {                       // 천의 둥근 그늘과 위아래의 접힌 단
    const l = g.createLinearGradient(x, 0, x + w, 0); l.addColorStop(0, 'rgba(0,0,0,.34)'); l.addColorStop(0.22, 'rgba(0,0,0,0)'); l.addColorStop(0.46, 'rgba(255,255,255,.16)'); l.addColorStop(0.7, 'rgba(0,0,0,.04)'); l.addColorStop(1, 'rgba(0,0,0,.34)');
    g.fillStyle = l; g.fillRect(x, Y(v0), w, Y(v1) - Y(v0));
    g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(x, Y(v0), w, 0.9); g.fillRect(x, Y(v1) - 1, w, 1);
  };
  inRect(g, r, () => {
    if (ar.id === 'ar_towel') { band(0.8, 1, '#f3f1ea'); band(0.87, 0.93, B.bg); shade(0.8, 1); }
    else if (ar.id === 'ar_flower') {
      const v0 = 0.5, v1 = wrist, cl = '#2456a8'; band(v0, v1, cl);
      const petals = ['#ff7fa6', '#ffd34d', '#ffffff'];
      for (let i = 0; i < 15; i++) {
        const cx = x + ((i * 0.31 + 0.06) % 1) * w, cy = Y(v0 + 0.035 + (Math.floor(i / 3) + (i % 3) * 0.33) / 5 * (v1 - v0) * 0.98), c = petals[i % 3], s = 1.35;
        g.fillStyle = '#4fae5a'; g.beginPath(); g.ellipse(cx + 4.4, cy + 2.4, 2.6, 1.1, 0.6, 0, 7); g.fill();
        g.fillStyle = c; for (let k = 0; k < 5; k++) { const a = k * 1.2566 + i; g.beginPath(); g.ellipse(cx + Math.cos(a) * 2.6 * s, cy + Math.sin(a) * 1.85 * s, 1.95 * s, 1.4 * s, a, 0, 7); g.fill(); }
        g.fillStyle = c === '#ffd34d' ? '#e2553a' : '#ffcf3a'; g.beginPath(); g.ellipse(cx, cy, 1.6 * s, 1.15 * s, 0, 0, 7); g.fill();
      }
      shade(v0, v1); g.fillStyle = '#ff7fa6'; g.fillRect(x, Y(v0), w, 1.8); g.fillRect(x, Y(v1) - 2.4, w, 1.8);
    } else if (ar.id === 'ar_black') {
      band(0.1, wrist, B.bg); shade(0.1, wrist); g.fillStyle = mix(B.bg, W0, 0.28); g.fillRect(x, Y(wrist) - 3, w, 1.2); g.fillRect(x, Y(0.24), w, 1.2);
      paintLogo(g, ar.brand, x + w * 0.5, Y(0.6), 22, 15, B.ink, B.bg);
    } else if (ar.id === 'ar_guard') {
      band(0.55, wrist, B.bg); shade(0.55, wrist);
      g.fillStyle = '#ffffff'; g.fillRect(x, Y(0.575), w, 1.7); g.fillRect(x, Y(wrist) - 3.4, w, 1.7);
      paintLogo(g, ar.brand, x + w * 0.5, Y((0.55 + wrist) / 2), 24, 16.5, '#ffffff', B.bg);
    } else if (ar.id === 'ar_lab') {
      band(0.52, wrist, B.bg); g.strokeStyle = B.ink; g.lineWidth = 1.25; g.lineJoin = 'round';
      const R = 5.4, dx = R * 1.732, dy = R * 1.5 * 0.68;
      for (let r2 = 0; r2 < 8; r2++) for (let c = -1; c < 9; c++) { const cx = x + c * dx + (r2 % 2 ? dx / 2 : 0), cy = Y(0.53) + r2 * dy; g.beginPath(); for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3 + Math.PI / 6; g[k ? 'lineTo' : 'moveTo'](cx + Math.cos(a) * R, cy + Math.sin(a) * R * 0.68); } g.closePath(); if (seeded(r2 * 9 + c) > 0.72) { g.fillStyle = mix(B.bg, B.ink, 0.62); g.fill(); } g.stroke(); }
      shade(0.52, wrist); g.fillStyle = B.ink; g.fillRect(x, Y(0.52), w, 1.6); g.fillRect(x, Y(wrist) - 2, w, 1.6);
    } else if (ar.id === 'ar_scale') {
      const v0 = 0.42; band(v0, 0.86, '#8c2a10');
      for (let r2 = 0; r2 < 8; r2++) for (let c = -1; c < 8; c++) {
        const cx = x + c * 10.4 + (r2 % 2 ? 5.2 : 0) + 3, cy = Y(v0) + r2 * 4.1;
        g.fillStyle = r2 % 3 === 1 ? '#ff8a2a' : '#ff5a1f'; g.beginPath(); g.moveTo(cx - 5.6, cy); g.quadraticCurveTo(cx - 5, cy + 5.4, cx, cy + 6.8); g.quadraticCurveTo(cx + 5, cy + 5.4, cx + 5.6, cy); g.closePath(); g.fill(); g.strokeStyle = '#5c1606'; g.lineWidth = 0.8; g.stroke();
        g.fillStyle = 'rgba(255,214,110,.85)'; g.beginPath(); g.ellipse(cx, cy + 2, 1.5, 0.9, 0, 0, 7); g.fill();
      }
      shade(v0, 0.86); g.fillStyle = '#ffd34d'; g.fillRect(x, Y(v0), w, 1.8);
    } else if (ar.id === 'ar_lux') {
      const v0 = 0.5; band(v0, wrist, B.bg); g.strokeStyle = '#c9a24a'; g.lineWidth = 1.05;
      for (let i = -6; i < 14; i++) { g.beginPath(); g.moveTo(x + i * 9, Y(v0)); g.lineTo(x + i * 9 + 24, Y(0.84)); g.stroke(); g.beginPath(); g.moveTo(x + i * 9 + 24, Y(v0)); g.lineTo(x + i * 9, Y(0.84)); g.stroke(); }
      shade(v0, wrist); g.fillStyle = '#c9a24a'; g.fillRect(x, Y(v0), w, 2.2);
    }
  });
}

/** 손목 고리 (수건 · 용 비늘 · 금실). 0 → 1 이 팔을 한 바퀴 */
function ringCell(g, ar, r) {
  const B = brandOf(ar.brand), [x, y, w, h] = r;
  const base = ar.id === 'ar_towel' ? '#f6f3ea' : ar.id === 'ar_scale' ? '#ffb52e' : B.bg, line = ar.id === 'ar_towel' ? B.bg : ar.id === 'ar_scale' ? '#8c2a10' : '#c9a24a';
  inRect(g, r, () => {
    g.fillStyle = base; g.fillRect(x, y, w, h);
    for (let i = 0; i < 90; i++) { g.fillStyle = seeded(i) > 0.5 ? 'rgba(255,255,255,.35)' : 'rgba(0,0,0,.10)'; g.fillRect(x + seeded(i * 3) * w, y + seeded(i * 7) * h, w / 40, h / 14); }
    g.fillStyle = line; g.fillRect(x, y + h * 0.34, w, h * 0.32);
    if (ar.id === 'ar_scale') { g.fillStyle = base; for (let i = 0; i < 8; i++) { g.beginPath(); g.moveTo(x + w * i / 8, y + h * 0.34); g.lineTo(x + w * (i + 0.5) / 8, y + h * 0.62); g.lineTo(x + w * (i + 1) / 8, y + h * 0.34); g.fill(); } }
    g.fillStyle = 'rgba(0,0,0,.22)'; g.fillRect(x, y + h * 0.86, w, h * 0.14);
  });
}

function sock(g, sk, r, K, x) {
  const [X, Y, W, H] = r, B = brandOf(sk.brand);
  if (sk.id === 'sk_half') {
    const cut = sk.bare, l = g.createLinearGradient(0, Y, 0, Y + H * cut);
    l.addColorStop(0, mix(x.skin, x.sh, 0.1)); l.addColorStop(0.5, x.skin); l.addColorStop(1, mix(x.skin, x.sh, 0.35));
    g.fillStyle = l; g.fillRect(X, Y, W, H * cut);
    x.soft(X + W * 0.25, Y + H * 0.24, 6, 22, x.hi, 0.5); x.soft(X + W * 0.75, Y + H * 0.2, 16, 22, x.sh, 0.4);
    // 접힌 주름 셋: 양말이 발목 위에 뭉쳐 있다
    for (let i = 0; i < 3; i++) { const y0 = Y + H * (cut - 0.01 + i * 0.085); g.fillStyle = i ? mix(K.P, i % 2 ? K0 : W0, 0.13) : K.trim; g.fillRect(X, y0, W, H * 0.085); g.fillStyle = 'rgba(255,255,255,.3)'; g.fillRect(X, y0 + 0.8, W, 1.5); g.fillStyle = 'rgba(0,0,0,.42)'; g.fillRect(X, y0 + H * 0.085 - 1.5, W, 1.6); }
    paintLogo(g, sk.brand, X + W * 0.5, Y + H * 0.88, 13, 10, inkOn(K.P, B.ink, B.bg), K.P);
  } else if (sk.id === 'sk_odd') {
    // 색이 다른 두 짝 (왼쪽에는 노란 물이 든다: 꼭짓점 색). 굵은 단 둘과 팝콘 한 알
    g.fillStyle = K.trim; for (const v of [0.34, 0.5, 0.66]) g.fillRect(X, Y + H * v, W, H * 0.03);
    paintLogo(g, sk.brand, X + W * 0.5, Y + H * 0.23, 14, 10, inkOn(K.P, B.bg, B.ink), K.P);
  } else if (sk.id === 'sk_dot') {
    const [d, n] = sk.dots; g.fillStyle = luma(K.P) > 0.62 ? '#7fae12' : sk.ink;
    for (let i = 0; i < n; i++) { const c = i % 6, q = Math.floor(i / 6); g.beginPath(); g.ellipse(X + W * ((c + (q % 2 ? 0.75 : 0.25)) / 6), Y + H * (0.29 + q * 0.17), d * 0.86, d * 0.62, 0, 0, 7); g.fill(); }
  } else if (sk.id === 'sk_fire') {
    const [n, up] = sk.flame, tongue = (cx, half, y1, c) => { g.fillStyle = c; g.beginPath(); g.moveTo(cx - half, Y + H); g.bezierCurveTo(cx - half * 1.2, Y + H * 0.8, cx - half * 0.1, y1 + H * 0.16, cx + half * 0.25, y1); g.bezierCurveTo(cx + half * 0.3, y1 + H * 0.18, cx + half * 1.35, Y + H * 0.8, cx + half, Y + H); g.closePath(); g.fill(); };
    for (const [c, k, wd] of [[sk.ink, 1, 1.12], ['#ffb52e', 0.66, 0.66], ['#fff1b8', 0.36, 0.34]]) { for (let i = -1; i <= n; i++) tongue(X + W * (i + 0.5) / n, W / n / 2 * wd, Y + H * (1 - (up + 0.17) * k * (i % 2 ? 0.8 : 1)), c); if (c === sk.ink) { g.fillStyle = c; g.fillRect(X, Y + H * 0.93, W, H * 0.07); } }
  }
}

function boot(g, bt, r, sole, x) {
  const [X, Y, W, H] = r, m = Y + H / 2, B = brandOf(bt.brand), c = bt.color, dark = luma(c) < 0.3, lace = bt.lace === false ? null : bt.lace || (luma(c) > 0.6 ? mix(c, '#1a1a22', 0.72) : '#f4f1e8'), low = mix(c, luma(c) > 0.8 ? '#6b5a3a' : K0, 0.38), ink = bt.logo || inkOn(c, B.ink, B.bg);
  inRect(g, r, () => {
    g.fillStyle = c; g.fillRect(X, Y, W, H);
    x.soft(X + W * 0.86, m, 24, 22, mix(c, W0, dark ? 0.3 : 0.5), 0.6); x.soft(X + 5, m, 15, 34, low, 0.9);
    for (const s of [-1, 1]) x.soft(X + W * 0.55, m + s * 17, 40, 4, mix(c, W0, 0.45), 0.4);
    if (bt.id === 'bt_gomu') {                       // 고무신: 끈도 혀도 없이 발등이 파인 한 덩이. 테두리만 도톰하다
      g.fillStyle = '#3a3a42'; g.beginPath(); g.ellipse(X + W * 0.36, m, W * 0.24, 15, 0, 0, 7); g.fill(); g.fillStyle = '#0c0c10'; g.beginPath(); g.ellipse(X + W * 0.355, m, W * 0.215, 12.4, 0, 0, 7); g.fill();
      x.soft(X + W * 0.74, m, 16, 9, '#8b8b98', 0.8); g.fillStyle = '#f4f1e8'; g.beginPath(); g.ellipse(X + W * 0.92, m, 4.6, 6, 0, 0, 7); g.fill();
    } else if (bt.id === 'bt_rain') {                // 장화: 매끈한 고무, 발등의 빛, 앞코의 덧댐
      x.soft(X + W * 0.62, m - 8, 34, 5, W0, 0.85); x.soft(X + W * 0.62, m + 10, 30, 4, W0, 0.4);
      g.fillStyle = mix(c, '#b36b00', 0.45); g.fillRect(X + W * 0.86, Y, 2.4, H); g.fillRect(X + W * 0.08, Y, 2, H);
    } else {
      g.fillStyle = low; g.beginPath(); g.roundRect(X + W * 0.34, m - 7, W * 0.34, 14, 5); g.fill();
      if (lace) for (let i = 0; i < 6; i++) { const lx = X + W * (0.375 + i * 0.055); g.strokeStyle = lace; g.lineWidth = 2.1; g.lineCap = 'round'; g.beginPath(); g.moveTo(lx, m - 6); g.lineTo(lx + (i % 2 ? 2 : -2), m + 6); g.stroke(); }
    }
    if (bt.id === 'bt_gold' || bt.id === 'bt_lux') for (const [px, a] of [[0.74, 0.95], [0.5, 0.6], [0.16, 0.7]]) { x.soft(X + W * px, m - 17, 10, 5, W0, a); x.soft(X + W * px, m + 17, 10, 5, W0, a); }
    if (bt.mark === 'windows') {                     // 버스의 창문 넷: 네모난 창틀 안의 밝은 유리
      for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const wx = X + W * (0.40 + i * 0.125), wy = m + s * 19 - 4.6; g.fillStyle = bt.ink; g.beginPath(); g.roundRect(wx, wy, W * 0.095, 9.2, 2); g.fill(); g.fillStyle = '#9fd4f2'; g.fillRect(wx + 2, wy + 2, W * 0.095 - 4, 5.2); }
      g.fillStyle = '#ffd34d'; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(X + W * 0.955, m + s * 11, 4, 3.6, 0, 0, 7); g.fill(); }
    } else if (bt.mark === 'popcorn') {
      const f = P2(B.logo.f); for (let i = 0; i < 9; i++) at(g, () => { const s = i % 2 ? 1 : -1; g.translate(X + W * (0.60 + (i * 0.17) % 0.38), m + s * (8 + (i * 5) % 16)); g.rotate(i); g.scale(0.55, 0.42); g.translate(-12, -12); g.fillStyle = i % 3 ? bt.ink : '#ffe39a'; g.fill(f); });
    } else if (bt.mark === 'teeth') {                // 앞코에서 웃는 하마: 넓은 입과 앞니 둘
      g.fillStyle = '#7a2a34'; g.beginPath(); g.roundRect(X + W * 0.83, m - 20, W * 0.12, 40, 6); g.fill(); g.fillStyle = B.ink; for (const s of [-1, 1]) { g.beginPath(); g.roundRect(X + W * 0.845, m + s * 6.4 - 5, W * 0.085, 10, 2); g.fill(); }
      for (const s of [-1, 1]) { g.fillStyle = W0; g.beginPath(); g.ellipse(X + W * 0.765, m + s * 8, 4.4, 4.4, 0, 0, 7); g.fill(); g.fillStyle = '#0a0a0e'; g.beginPath(); g.ellipse(X + W * 0.772, m + s * 8, 2, 2.2, 0, 0, 7); g.fill(); }
    } else if (bt.mark === 'rim') { g.fillStyle = bt.ink; for (const s of [-1, 1]) g.fillRect(X, s > 0 ? Y + H - 6 : Y + 3, W, 2.6); g.fillRect(X + W * 0.795, m - 22, 2, 44); }
    else if (bt.id !== 'bt_gomu' && bt.id !== 'bt_rain') { g.fillStyle = mix(c, luma(c) > 0.5 ? K0 : W0, 0.2); g.fillRect(X + W * 0.82, m - 24, W * 0.12, 48); }
    // 로고 하나: 바깥 옆면. 위가 끈 쪽이라 반 바퀴 돌린다. 가로는 신발 길이만큼 늘어난 자리라 넓게 그린다
    paintLogo(g, bt.brand, X + W * (bt.mark === 'windows' ? 0.16 : 0.44), Y + 12.6, bt.mark === 'windows' ? 27 : 31, bt.mark === 'windows' ? 12.6 : 14.4, ink, c, Math.PI);
  });
  g.fillStyle = bt.id === 'bt_lux' ? '#c9a24a' : bt.id === 'bt_gold' ? '#fff3c4' : bt.id === 'bt_lab' ? bt.lace : bt.id === 'bt_nice' || bt.id === 'bt_bus' || bt.id === 'bt_pop' ? '#f7f4ec' : bt.id === 'bt_gomu' ? '#0e0e12' : mix(c, K0, 0.45);
  g.fillRect(...sole);
}

/** 모자의 겉 · 챙 · 안쪽 · 덧그림. R = 자리 넷 (x 0.5 가 앞 한가운데, y 0 이 꼭대기) */
function hatCells(g, hat, R) {
  const B = brandOf(hat.brand), [x, y, w, h] = R.hat, bk = w / 64, vk = h / 32;
  const X = (u) => x + w * u, Y = (v) => y + h * v, box = (r, c) => { g.fillStyle = c; g.fillRect(r[0] - 1, r[1] - 1, r[2] + 2, r[3] + 2); };
  const down = (r, a, b) => { const l = g.createLinearGradient(0, r[1], 0, r[1] + r[3]); l.addColorStop(0, a); l.addColorStop(1, b); g.fillStyle = l; g.fillRect(r[0] - 1, r[1] - 1, r[2] + 2, r[3] + 2); };
  // 천 모자: 여섯 쪽을 박은 솔기, 이마의 큰 로고
  const cloth = (c, brim, ink, stitch, size = 1, tall = 1) => {
    down(R.hat, mix(c, W0, 0.16), mix(c, K0, 0.10)); down(R.brim, mix(brim, W0, 0.14), mix(brim, K0, 0.08)); box(R.inn, mix(c, K0, 0.42)); box(R.spot, ink);
    at(g, () => {
      g.lineWidth = 0.55 * bk; for (const u of [0.17, 0.33, 0.5, 0.67, 0.83]) { if (u === 0.5) continue; g.strokeStyle = 'rgba(0,0,0,.26)'; g.beginPath(); g.moveTo(X(u), Y(0)); g.lineTo(X(u), Y(0.93)); g.stroke(); g.strokeStyle = 'rgba(255,255,255,.2)'; g.beginPath(); g.moveTo(X(u) + 0.8 * bk, Y(0.05)); g.lineTo(X(u) + 0.8 * bk, Y(0.93)); g.stroke(); }
      g.fillStyle = 'rgba(0,0,0,.2)'; g.fillRect(x, Y(0.92), w, h * 0.08);
      const [bx, by, bw, bh] = R.brim; g.strokeStyle = stitch; g.lineWidth = 0.4 * bk; g.setLineDash([1.4 * bk, 0.8 * bk]); for (const v of [0.3, 0.55, 0.8]) { g.beginPath(); g.moveTo(bx, by + bh * v); g.lineTo(bx + bw, by + bh * v); g.stroke(); }
    });
    if (ink) paintLogo(g, hat.brand, X(0.5), Y(0.62), 13.6 * bk * size, 20.5 * vk * size * tall, ink, c);
  };
  const id = hat.id;
  if (id === 'hd_rear') cloth(B.bg, mix(B.bg, K0, 0.12), B.ink, 'rgba(255,233,168,.55)');
  else if (id === 'hd_nice') cloth(B.bg, mix(B.bg, K0, 0.06), W0, 'rgba(255,255,255,.65)', 1.06);
  else if (id === 'hd_lab') { cloth(mix(B.bg, '#2a5f8f', 0.25), B.ink, B.ink, 'rgba(23,50,77,.5)'); const s = R.spot; g.fillStyle = '#c9d3dc'; g.fillRect(s[0] - 1, s[1] - 1, s[2] + 2, s[3] * 0.5 + 1); g.fillStyle = B.ink; g.fillRect(s[0] - 1, s[1] + s[3] * 0.5, s[2] + 2, s[3] * 0.5 + 1); }
  else if (id === 'hd_back') { cloth('#24242d', '#24242d', B.ink, 'rgba(244,241,232,.4)', 1.12, 0.66); const [ix, iy, iw, ih] = R.inn; g.fillStyle = '#4b4b58'; g.fillRect(ix, iy + ih * 0.64, iw, ih * 0.36); }
  else if (id === 'hd_lux') {
    cloth(B.bg, '#e6d9bd', null, 'rgba(201,162,74,.9)');
    at(g, () => { g.strokeStyle = '#c9a24a'; g.lineWidth = 0.8 * bk; for (const u of [0.17, 0.33, 0.67, 0.83]) { g.beginPath(); g.moveTo(X(u), Y(0)); g.lineTo(X(u), Y(0.93)); g.stroke(); } g.fillStyle = '#c9a24a'; g.fillRect(x, Y(0.88), w, h * 0.06); const b = R.brim; g.fillRect(b[0], b[1] + b[3] * 0.84, b[2], b[3] * 0.16 + 1); });
    paintLogo(g, hat.brand, X(0.5), Y(0.57), 14 * bk, 19.5 * vk, '#9a6f1c', B.bg);
  } else if (id === 'hd_visor') {
    box(R.hat, B.bg); g.fillStyle = B.ink; g.fillRect(x, Y(0.15), w, h * 0.1); g.fillRect(x, Y(0.75), w, h * 0.1);
    paintLogo(g, hat.brand, X(0.5), Y(0.5), 9.6 * bk, 17 * vk, B.ink, B.bg);
    down(R.brim, mix(B.bg, '#7fd0ff', 0.34), mix(B.bg, '#0b2c55', 0.2)); const b = R.brim; g.fillStyle = 'rgba(255,255,255,.34)'; g.beginPath(); g.moveTo(b[0] + b[2] * 0.16, b[1]); g.lineTo(b[0] + b[2] * 0.34, b[1]); g.lineTo(b[0] + b[2] * 0.26, b[1] + b[3]); g.lineTo(b[0] + b[2] * 0.02, b[1] + b[3]); g.fill(); g.fillStyle = B.ink; g.fillRect(b[0], b[1] + b[3] * 0.88, b[2], b[3] * 0.12 + 1);
    box(R.inn, '#123a63');
  } else if (id === 'hd_pot') {                       // 노란 양은: 세로로 흐르는 빛, 바닥의 둥근 물결, 그을린 밑
    const c = '#e3b64a', b = R.brim; box(R.hat, c); box(R.brim, c); box(R.spot, '#b98a2a'); box(R.inn, '#8a6a2a');
    for (const [u, ww, k, a] of [[0.42, 0.05, W0, 0.75], [0.12, 0.05, W0, 0.5], [0.78, 0.045, W0, 0.6], [0.60, 0.09, '#8a5a12', 0.32], [0.27, 0.08, '#8a5a12', 0.32], [0.95, 0.08, '#8a5a12', 0.32]]) { const l = g.createLinearGradient(X(u - ww), 0, X(u + ww), 0), q = k === W0 ? '255,250,225' : '110,70,14'; l.addColorStop(0, `rgba(${q},0)`); l.addColorStop(0.5, `rgba(${q},${a})`); l.addColorStop(1, `rgba(${q},0)`); g.fillStyle = l; g.fillRect(X(u - ww), Y(0.27), w * ww * 2, h * 0.66); }
    for (const [v, a] of [[0.03, 0.3], [0.09, 0.42], [0.15, 0.3], [0.21, 0.5]]) { g.fillStyle = `rgba(120,78,18,${a})`; g.fillRect(x, Y(v), w, h * 0.022); g.fillStyle = 'rgba(255,248,214,.5)'; g.fillRect(x, Y(v + 0.024), w, h * 0.014); }
    g.fillStyle = '#c08c26'; g.fillRect(x, Y(0.88), w, h * 0.13); g.fillStyle = 'rgba(255,248,214,.8)'; g.fillRect(x, Y(0.9), w, h * 0.03); void b;
  } else if (id === 'hd_straw') {
    const c = '#e6c274', b = R.brim, n = Math.round(h / 1.9), lines = (r, m) => { for (let i = 0; i < m; i++) { g.fillStyle = i % 2 ? 'rgba(140,92,26,.42)' : 'rgba(255,242,196,.5)'; g.fillRect(r[0], r[1] + r[3] * i / m, r[2], r[3] / m * 0.62); } };
    box(R.hat, c); box(R.brim, c); box(R.inn, '#a87c38'); lines(R.hat, n); lines(R.brim, Math.round(b[3] / 1.8)); lines(R.inn, 6);
    at(g, () => { g.strokeStyle = 'rgba(120,76,20,.30)'; g.lineWidth = 0.42 * bk; for (let i = 0; i < 40; i++) { g.beginPath(); g.moveTo(X(i / 40), Y(0)); g.lineTo(X((i + 0.7) / 40), Y(1)); g.stroke(); g.beginPath(); g.moveTo(b[0] + b[2] * i / 40, b[1]); g.lineTo(b[0] + b[2] * (i + 0.5) / 40, b[1] + b[3]); g.stroke(); } });
    g.fillStyle = B.bg; g.fillRect(x, Y(0.68), w, h * 0.27); g.fillStyle = B.ink; g.fillRect(x, Y(0.70), w, h * 0.03); g.fillRect(x, Y(0.90), w, h * 0.03);
    paintLogo(g, hat.brand, X(0.5), Y(0.815), 5.4 * bk, 6.4 * vk, B.ink, B.bg);
    g.fillStyle = 'rgba(110,70,20,.7)'; g.fillRect(b[0], b[1] + b[3] * 0.93, b[2], b[3] * 0.08 + 1);
  } else if (id === 'hd_pop') {
    box(R.hat, '#fff3cf');
    for (let i = 0; i < 6; i++) { const cx = X((i + 0.5) / 6); for (const [dx, dy, r2, c] of [[0, 0.5, 5.4, '#fffaf0'], [-2.6, 0.32, 2.6, '#ffe08a'], [2.4, 0.66, 2.8, '#ffcf5a'], [2.2, 0.28, 2, '#ffffff'], [-2, 0.72, 1.8, '#f2b43c']]) { const l = g.createRadialGradient(cx + dx * bk, Y(dy), 0, cx + dx * bk, Y(dy), r2 * bk); l.addColorStop(0, c); l.addColorStop(1, c + '00'); g.fillStyle = l; g.fillRect(cx - w / 12, y, w / 6, h); } }
  } else if (id === 'hd_gat') {                       // 말총의 결: 검고 옅게 비치는 듯한 그물 결, 이마의 짙은 띠, 호박 구슬
    const c = '#1b1a20', b = R.brim; box(R.hat, c); box(R.brim, '#201f26'); box(R.inn, '#0f0e12');
    at(g, () => { g.strokeStyle = 'rgba(190,188,205,.26)'; g.lineWidth = 0.3 * bk; for (let i = 0; i < 64; i++) { g.beginPath(); g.moveTo(X(i / 64), Y(0.14)); g.lineTo(X(i / 64), Y(0.76)); g.stroke(); g.beginPath(); g.moveTo(b[0] + b[2] * i / 64, b[1]); g.lineTo(b[0] + b[2] * i / 64, b[1] + b[3]); g.stroke(); } for (let i = 0; i < 7; i++) { g.beginPath(); g.moveTo(x, Y(0.16 + i * 0.09)); g.lineTo(x + w, Y(0.16 + i * 0.09)); g.stroke(); } });
    g.fillStyle = 'rgba(200,200,220,.55)'; g.fillRect(b[0], b[1] + b[3] * 0.9, b[2], b[3] * 0.1 + 1); g.fillStyle = '#0c0b10'; g.fillRect(x, Y(0.68), w, h * 0.32); g.fillStyle = 'rgba(205,200,220,.35)'; g.fillRect(x, Y(0.80), w, h * 0.02);
    const s = R.spot, k = 7; for (let i = 0; i < k; i++) { g.fillStyle = i % 3 === 1 ? '#2f8f6a' : '#e58a2a'; g.fillRect(s[0] - 1, s[1] + s[3] * i / k, s[2] + 2, s[3] / k); g.fillStyle = 'rgba(255,240,200,.8)'; g.fillRect(s[0] - 1, s[1] + s[3] * (i + 0.15) / k, s[2] + 2, s[3] / k * 0.25); }
  }
}

/**
 * 몸의 질감에 차림을 칠한다. g = 512×256 의 픽셀로 맞춘 붓, cells = generic_uv.json, def = 선수 정의(gear), kit = generic_paint.js 의 kitPaint 결과.
 * layer (generic_paint.js 의 차례):  'skin' 문신  'panel' 몸판의 무늬(그렸으면 글자 밑의 판의 색 또는 'none')  'logo' 가슴과 등의 상표  'collar' 깃  'arm' 팔  'sock'  'boot'(대신 칠했으면 참)  'hat'
 */
export function paintGear(g, cells, def, kit, layer, x = {}) {
  const gear = def && def.gear;
  if (!gear) return false;
  const rect = (k) => cells.regions[k].rect, F = x.fuse || null, kt = has(gear, 'kt');
  switch (layer) {
    case 'skin': {
      const arm = (k, r) => { const t = has(gear, k); if (t) paintTattoo(g, t.art, r[0] + r[2] * 0.5 - 21.5, r[1] + r[3] * 0.2, 43, r[3] * 0.72, x.skin); };
      const [ax, ay, aw, ah] = rect('arm');
      if (!x.long) {
        if (F && F.armL) { inRect(g, ARM_L, () => arm('tL', ARM_L)); inRect(g, [ax, ay, aw, ah], () => arm('tR', [ax, ay, aw, ah])); } else inRect(g, [ax, ay, aw, ah], () => arm('tR', [ax, ay, aw, ah]));
      }
      const leg = has(gear, 'tG'), neck = has(gear, 'tN'), [lx, ly, lw] = rect('leg'), [nx, ny, nw, nh] = rect('neck');
      if (leg) paintTattoo(g, leg.art, lx + lw * 0.4 - 13, ly + 14.5, 26, 37, x.skin);
      if (neck) for (const u of [0.13, 0.62]) paintTattoo(g, neck.art, nx + nw * u - 6.5, ny + nh * 0.12, 13, nh * 0.74, x.skin);
      return true;
    }
    case 'panel': {
      const C = kt && kitLook(kt.id, kit.P, kit.trim);
      return !!C && kt.id !== 'kt_polo' && shirtPanel(g, kt.id, C, x.x, x.y, x.w, x.h, x.back);
    }
    case 'logo': {
      if (!kt) return false;
      const B = brandOf(kt.brand), [fx, fy] = rect('shirt_front'), [bx, by, bw] = rect('shirt_back'), S = KIT_LOOK.logo, ink = kt.id === 'kt_lux' ? inkOn(kit.P, KIT_LOOK.gold, '#6e4f12') : inkOn(kit.P, kit.ink, B.ink);
      const L = kitLook(kt.id, kit.P, kit.trim), pad = (x0, y0, r0, r1) => { g.fillStyle = L.G; g.beginPath(); g.ellipse(x0, y0, r0, r1, 0, 0, 7); g.fill(); };
      if (!L.lite && (kt.id === 'kt_pop' || kt.id === 'kt_lux')) { pad(fx + 37, fy + 47, 11.5, 11); pad(bx + bw / 2, by + 21, 8, 7); }      // 무늬가 상표를 가리지 않게
      paintLogo(g, kt.brand, fx + 37, fy + 47, S.chest, S.chest, ink, kit.P); paintLogo(g, kt.brand, bx + bw / 2, by + 21, S.back * 1.15, S.back * 1.15, ink, kit.P);
      if (kt.id === 'kt_polo') {                      // 앞의 단추 줄. 깃 조각이 없으면 깃도 칠한다
        const cx = fx + 56, C = kitLook('kt_polo', kit.P, kit.trim);
        g.fillStyle = C.A; g.beginPath(); g.moveTo(cx - 7.5, fy + 5); g.lineTo(cx + 7.5, fy + 5); g.lineTo(cx + 2.6, fy + 19); g.lineTo(cx + 2.6, fy + 43); g.lineTo(cx - 2.6, fy + 43); g.lineTo(cx - 2.6, fy + 19); g.fill();
        g.fillStyle = inkOn(C.A, kit.P, W0); for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(cx, fy + 22 + i * 8, 1.35, 0, 7); g.fill(); }
        if (!(F && F.collar)) for (const s of [-1, 1]) { g.fillStyle = C.A; g.beginPath(); g.moveTo(cx + s * 4, fy + 4); g.lineTo(cx + s * 22, fy + 3); g.lineTo(cx + s * 19, fy + 15); g.closePath(); g.fill(); g.fillStyle = 'rgba(0,0,0,.3)'; g.beginPath(); g.moveTo(cx + s * 4, fy + 4); g.lineTo(cx + s * 19, fy + 15); g.lineTo(cx + s * 18.4, fy + 16.4); g.closePath(); g.fill(); }
      }
      return true;
    }
    case 'collar': {
      if (!kt) return false;
      const [cx, cy, cw, ch] = rect('collar');
      if (kt.id === 'kt_lux') { g.fillStyle = KIT_LOOK.gold; g.fillRect(cx, cy, cw, ch); g.fillStyle = '#fff0bd'; g.fillRect(cx, cy + ch * 0.3, cw, 1.4); g.fillStyle = '#7d5c1c'; g.fillRect(cx, cy + ch - 1.6, cw, 1.6); }
      else if (kt.id === 'kt_polo') { g.fillStyle = kit.trim; g.fillRect(cx, cy, cw, ch); g.fillStyle = mix(kit.trim, luma(kit.trim) > 0.5 ? K0 : W0, 0.24); g.fillRect(cx, cy + ch * 0.72, cw, ch * 0.12); }
      return true;
    }
    case 'arm': {
      const ar = has(gear, 'ar');
      if (!ar) return false;
      const wrist = 0.97;
      if (!(ar.left && F && F.armL)) armBand(g, ar, rect('arm'), wrist);
      if (F && F.armL) armBand(g, ar, ARM_L, wrist);
      return true;
    }
    case 'sock': {
      const sk = has(gear, 'sk'), bt = has(gear, 'bt'), r = rect('sock');
      if (sk) inRect(g, r, () => sock(g, sk, r, kit, x));
      if (sk && F && F.odd) {                          // 왼쪽 짝: 노란 양말. 결과 그늘은 오른쪽 짝의 그림을 얇게 얹어 그대로 쓴다
        const c = far(kit.P, sk.left) > 90 ? sk.left : '#6a4fc0', [X, Y, W, H] = SOCK_L, m = g.getTransform().a, b = far(kit.trim, c) > 90 ? kit.trim : kit.P;
        inRect(g, SOCK_L, () => {
          g.fillStyle = c; g.fillRect(X, Y, W, H);
          at(g, () => { g.globalCompositeOperation = 'multiply'; g.globalAlpha = 0.55; g.filter = 'grayscale(1) brightness(2.1)'; g.drawImage(g.canvas, r[0] * m, r[1] * m, r[2] * m, r[3] * m, X, Y, W, H); });
          g.fillStyle = b; g.fillRect(X, Y + 3, W, 9); for (const v of [0.34, 0.5, 0.66]) g.fillRect(X, Y + H * v, W, H * 0.075);
          paintLogo(g, sk.brand, X + W * 0.5, Y + H * 0.23, 14, 10, inkOn(c, brandOf(sk.brand).bg, brandOf(sk.brand).ink), c);
        });
      }
      if (bt && bt.id === 'bt_rain' && F && F.parts.some((p) => p[0] === 'cuffs')) inRect(g, r, (X, Y, W, H) => { const c = bt.color; g.fillStyle = c; g.fillRect(X, Y + H * 0.63, W, H * 0.37); g.fillStyle = mix(c, '#b36b00', 0.5); g.fillRect(X, Y + H * 0.63, W, 5); x.soft(X + W * 0.32, Y + H * 0.82, 5, 14, W0, 0.9); x.soft(X + W * 0.75, Y + H * 0.82, 14, 16, '#a86a00', 0.4); paintLogo(g, bt.brand, X + W * 0.5, Y + H * 0.79, 15, 11, '#ffffff', c); });
      return true;
    }
    case 'boot': { const bt = has(gear, 'bt'); if (!bt) return false; boot(g, bt, rect('boot'), rect('sole'), x); return true; }
    case 'hat': {
      const ar = has(gear, 'ar'), hat = hatOf(gear);
      if (F && F.fine) { g.fillStyle = '#808080'; g.fillRect(0, 256, 512, 84); }
      if (hat && F && F.hat) hatCells(g, hat, F.cells);
      if (hat && hat.id === 'hd_pop') { const [hx, hy, hw, hh] = rect('headband'), B = brandOf(hat.brand); g.fillStyle = B.bg; g.fillRect(hx, hy, hw, hh); g.fillStyle = '#ffffff'; for (let i = 0; i < 12; i++) g.fillRect(hx + hw * i / 12, hy + 1.6, hw / 24, hh - 3.2); }
      if (ar && ar.parts.includes('rings') && F) ringCell(g, ar, F.cells.ring);
      return true;
    }
    default: {                                       // 층 없이: 다 칠한 몸 위에 얹을 수 있는 것만 (그림 도구용)
      let did = false;
      for (const l of ['logo', 'collar', 'arm', 'hat']) did = paintGear(g, cells, def, kit, l, x) || did;
      return did;
    }
  }
}

/** 그 배우가 가진 모자 → { id, node 모자의 뼈, top 머리 위로 더 나온 높이(m) } | null */
export const capAt = (actor) => { const h = actor && actor.skinned && actor.skinned.geometry.userData.hat; return h ? { id: h.id, node: h.node, top: h.top } : null; };
/** 쓰고 있는 그림과 벗겨진 그림을 바꾼다: 그리는 구간만 옮긴다 */
export function showCap(actor, on) {
  const g = actor.skinned.geometry, h = g.userData.hat;
  if (!h || !h.off) return;
  const r = on ? h.worn : h.bare;
  if (g.drawRange.start !== r[0] || g.drawRange.count !== r[1]) g.setDrawRange(r[0], r[1]);
}
