// src/gfx/chars/lite.js — 가장 낮은 화질의 영웅 (PLAY3 PRES-4). 담당 PRES.
//# allFunctionsCalledOnLoad
// 영웅 GLB 는 삼각형 13,800개에 1536 px 질감이라 열 명이면 13만 8천 개 · 126 MB 다. 낮은 화질의 몫(경기 한 화면 15만 개 · 54 MB)을 영웅만으로 다 쓴다.
//   삼각형: 한 칸(CELL)에 모인 꼭짓점을 한 자리로 묶고 납작해진 삼각형을 뺀다. 얼굴은 칸을 반으로 줄여 덜 깎는다
//   질감: GLB 안의 그림은 gltf.js 의 fitImage 를 지나지 않는다. 여기서 textureMaxSize 로 줄인다
// 화질이 오르면 원래 꼭짓점과 그림으로 되돌린다. actor.js 가 낮은 화질에서만 import() 로 받는다.

import * as THREE from '../three.js';

const CELL = 1 / 62;          // 키에 견준 칸 (1.8 m 이면 약 3 cm)
const HEAD = 0.8;             // 이 높이 위(얼굴 · 머리)는 칸을 반으로
const UV = 20;                // 질감 자리가 이만큼으로 나눈 칸을 넘어가면 다른 꼭짓점으로 본다 (옷 무늬가 밀리지 않게)

const done = new WeakMap();   // geometry → { full, thin } — 둘 다 { index, position, skinIndex, skinWeight }
const SWAP = ['position', 'skinIndex', 'skinWeight'];

/** 한 칸의 꼭짓점은 모두 그 칸의 첫 꼭짓점 자리 · 뼈로 간다. 질감의 이음매에서 갈라진 꼭짓점도 같은 자리로 가므로 옷에 구멍이 나지 않는다 */
function thinOf(g) {
  const p = g.attributes.position, uv = g.attributes.uv, idx = g.index, n = p.count;
  g.computeBoundingBox();
  const b = g.boundingBox, sx = b.max.x - b.min.x, sy = b.max.y - b.min.y, sz = b.max.z - b.min.z;
  const H = Math.max(sx, sy, sz), up = H === sy ? 1 : H === sz ? 2 : 0, cell = H * CELL;
  const spots = new Map(), at = new Map(), spot = new Uint32Array(n), to = new Uint32Array(n);
  for (let i = 0; i < n; i++) {
    const x = p.getX(i) - b.min.x, y = p.getY(i) - b.min.y, z = p.getZ(i) - b.min.z;
    const head = (up === 1 ? y : up === 2 ? z : x) > H * HEAD, c = head ? cell / 2 : cell;
    const k = ((Math.round(x / c) * 256 + Math.round(y / c)) * 256 + Math.round(z / c)) * 2 + (head ? 1 : 0);      // 칸은 0..124 이므로 자리마다 8비트. 글자 열쇠보다 네 배 빠르다
    if (!spots.has(k)) spots.set(k, i);
    spot[i] = spots.get(k);
    const q = uv ? (k * 1024 + Math.floor(uv.getX(i) * UV) + 512) * 1024 + Math.floor(uv.getY(i) * UV) + 512 : k;      // 질감 자리 −25..25 까지
    if (!at.has(q)) at.set(q, i);
    to[i] = at.get(q);
  }
  const out = [];
  for (let i = 0; i < idx.count; i += 3) {
    const a = idx.getX(i), c = idx.getX(i + 1), d = idx.getX(i + 2);
    if (spot[a] !== spot[c] && spot[c] !== spot[d] && spot[a] !== spot[d]) out.push(to[a], to[c], to[d]);
  }
  const thin = { index: new THREE.BufferAttribute(n > 65535 ? new Uint32Array(out) : new Uint16Array(out), 1) };
  for (const name of SWAP) {
    const src = g.attributes[name];
    if (!src) continue;
    const k = src.itemSize, arr = name === 'skinIndex' ? new Uint16Array(n * k) : new Float32Array(n * k);
    if (src.isBufferAttribute && !src.normalized) { const from = src.array; for (let i = 0; i < n; i++) for (let c = 0, o = spot[i] * k; c < k; c++) arr[i * k + c] = from[o + c]; }
    else for (let i = 0; i < n; i++) for (let c = 0; c < k; c++) arr[i * k + c] = src.getComponent(spot[i], c);
    thin[name] = new THREE.BufferAttribute(arr, k);
  }
  return thin;
}

function wear(g, look) {
  g.setIndex(look.index);
  for (const name of SWAP) if (look[name]) g.setAttribute(name, look[name]);
}

/** 질감의 긴 변을 max px 까지 줄인다. max 0 = 원래 크기로 (소환물도 쓴다: fx/summons.js) */
export function fitMap(tex, max) {
  const full = tex.userData.full || tex.image;
  if (!full || !full.width) return;
  const big = Math.max(full.width, full.height), want = max && big > max ? max : big;
  if (Math.max(tex.image.width, tex.image.height) === want) return;
  let img = full;
  if (want < big) {
    const s = want / big, c = document.createElement('canvas');
    c.width = Math.round(full.width * s); c.height = Math.round(full.height * s);
    c.getContext('2d').drawImage(full, 0, 0, c.width, c.height);
    img = c;
  }
  tex.userData.full = full;
  tex.dispose();                                  // 크기가 바뀌면 GPU 의 자리를 새로 잡아야 한다
  tex.image = img;
  tex.needsUpdate = true;
}

/** actor 를 낮은 화질의 모습으로 (on) · 원래대로 (off) */
export function lite(actor, on, max) {
  if (actor.placeholder) return;
  actor.model.traverse((o) => {
    if (!o.isMesh || o.name.endsWith('_outline') || !o.geometry.index) return;
    const g = o.geometry;
    let d = done.get(g);
    if (!d) {
      if (!on) return;
      d = { full: { index: g.index }, thin: thinOf(g) };
      for (const name of SWAP) d.full[name] = g.attributes[name];
      done.set(g, d);
    }
    wear(g, on ? d.thin : d.full);
    const m = o.material;
    if (m && m.map) fitMap(m.map, on ? max : 0);
  });
}
