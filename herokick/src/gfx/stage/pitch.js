// src/gfx/stage/pitch.js — 바닥(절차 질감) · 선 · 바깥 땅 (ARCHITECTURE 12.2절). 담당 gfx-stage.
//# allFunctionsCalledOnLoad
// 질감은 경기장 판(−25…25 × −16…16 m)을 한 장의 캔버스로 그린다. 선은 따로 띠 기하라 어느 각도에서도 또렷하다.
// assets/tex/pitch/<id>.webp 가 있으면 그것을 바닥 질감으로 쓴다.

import * as THREE from '../three.js';
import { BALANCE } from '../../data/index.js';
import { loadTexture, canvasTexture } from '../gltf.js';
import { col, hdr, seeded, shadeHex, mixHex, createStripBuilder, makeCanvas, whiteDot } from './util.js';

const F = BALANCE.field;
export const PLATE = Object.freeze({ halfX: 25, halfZ: 16 });          // 질감 판의 반 크기 (m)
const LINE_W = 0.12;
const GLOW_LINES = new Set(['moon', 'volcano']);                    // 선이 빛나는 경기장 (HDR)
const ROUGH = { ice: 0.28, stone: 0.8, basalt: 0.75 };

// ── 질감 그리기 ───────────────────────────────────────────────────────────────

/** 캔버스 좌표 ↔ 경기장 좌표. 캔버스 위쪽 = −Z (먼 쪽) */
function mapper(w, h) {
  const sx = w / (PLATE.halfX * 2), sz = h / (PLATE.halfZ * 2);
  return {
    sx, sz,
    px: (x) => (x + PLATE.halfX) * sx,
    pz: (z) => (z + PLATE.halfZ) * sz,
  };
}

function inField(x, z) { return Math.abs(x) <= F.halfLength + 0.3 && Math.abs(z) <= F.halfWidth + 0.3; }

function speckle(g, w, h, rnd, n, size, colors, alpha) {
  g.globalAlpha = alpha;
  for (let i = 0; i < n; i++) {
    g.fillStyle = colors[(rnd() * colors.length) | 0];
    const s = size * (0.5 + rnd());
    g.fillRect(rnd() * w, rnd() * h, s, s);
  }
  g.globalAlpha = 1;
}

function blotches(g, w, h, rnd, n, rMin, rMax, colors, alpha) {
  for (let i = 0; i < n; i++) {
    const x = rnd() * w, y = rnd() * h, r = rMin + rnd() * (rMax - rMin);
    const grad = g.createRadialGradient(x, y, 0, x, y, r);
    const c = colors[(rnd() * colors.length) | 0];
    grad.addColorStop(0, c);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    g.globalAlpha = alpha;
    g.fillStyle = grad;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  g.globalAlpha = 1;
}

/** 경기장 밖(펜스 너머)을 바깥 색으로 덮는다 */
function apron(g, m, outer) {
  g.fillStyle = outer;
  const x0 = m.px(-(F.halfLength + 0.35)), x1 = m.px(F.halfLength + 0.35);
  const z0 = m.pz(-(F.halfWidth + 0.35)), z1 = m.pz(F.halfWidth + 0.35);
  const W = m.px(PLATE.halfX), H = m.pz(PLATE.halfZ);
  g.fillRect(0, 0, W, z0);
  g.fillRect(0, z1, W, H - z1);
  g.fillRect(0, z0, x0, z1 - z0);
  g.fillRect(x1, z0, W - x1, z1 - z0);
}

const PAINTERS = {
  grass(g, w, h, m, gr, rnd) {
    const n = Math.max(2, gr.stripes || 10);
    const L = F.halfLength * 2;
    g.fillStyle = gr.colors[1];                                      // 골라인과 펜스 사이의 0.35 m 도 잔디다 (비워 두면 골문 앞에 흑백 띠가 비친다)
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < n; i++) {
      g.fillStyle = gr.colors[i % 2];
      const x0 = m.px(-F.halfLength + (L * i) / n), x1 = m.px(-F.halfLength + (L * (i + 1)) / n);
      g.fillRect(x0, 0, x1 - x0 + 1, h);
    }
    // 가로 결 (아주 옅게)
    g.globalAlpha = 0.06;
    for (let k = 0; k < 8; k++) {
      g.fillStyle = k % 2 ? '#ffffff' : '#000000';
      const z0 = m.pz(-F.halfWidth + (F.halfWidth * 2 * k) / 8);
      g.fillRect(0, z0, w, m.sz * (F.halfWidth * 2) / 8);
    }
    g.globalAlpha = 1;
    speckle(g, w, h, rnd, w * 6, Math.max(1, w / 700), [shadeHex(gr.colors[0], 1.25), shadeHex(gr.colors[1], 0.75), '#6CC46A'], 0.35);
  },
  dirt(g, w, h, m, gr, rnd) {
    g.fillStyle = gr.colors[0];
    g.fillRect(0, 0, w, h);
    blotches(g, w, h, rnd, 70, w * 0.02, w * 0.08, [gr.colors[1], shadeHex(gr.colors[0], 1.15)], 0.45);
    // 바퀴 자국
    g.strokeStyle = shadeHex(gr.colors[1], 0.8);
    g.lineWidth = Math.max(1, m.sx * 0.12);
    g.globalAlpha = 0.25;
    for (let k = 0; k < 3; k++) {
      const z = m.pz(-10 + rnd() * 20), amp = m.sz * (1 + rnd() * 2);
      for (const off of [0, m.sz * 1.1]) {
        g.beginPath();
        for (let x = 0; x <= w; x += 8) g.lineTo(x, z + off + Math.sin(x / (w * 0.15) + k) * amp);
        g.stroke();
      }
    }
    g.globalAlpha = 1;
    // 발자국 · 잔돌
    speckle(g, w, h, rnd, 900, Math.max(1.5, m.sx * 0.12), [shadeHex(gr.colors[1], 0.7), '#7A5A34'], 0.35);
    speckle(g, w, h, rnd, 1400, Math.max(1, m.sx * 0.06), ['#D9C2A0', '#6E6458', '#8F8172'], 0.7);
  },
  sand(g, w, h, m, gr, rnd) {
    g.fillStyle = gr.colors[0];
    g.fillRect(0, 0, w, h);
    blotches(g, w, h, rnd, 50, w * 0.03, w * 0.1, [gr.colors[1]], 0.35);
    g.lineWidth = Math.max(1, m.sz * 0.08);
    for (let k = 0; k < 90; k++) {
      const z = rnd() * h, ph = rnd() * 6.28, amp = m.sz * (0.2 + rnd() * 0.4);
      g.strokeStyle = k % 2 ? shadeHex(gr.colors[1], 0.92) : shadeHex(gr.colors[0], 1.08);
      g.globalAlpha = 0.35;
      g.beginPath();
      for (let x = 0; x <= w; x += 6) g.lineTo(x, z + Math.sin(x / (m.sx * 2.2) + ph) * amp);
      g.stroke();
    }
    g.globalAlpha = 1;
    speckle(g, w, h, rnd, w * 4, 1, ['#FFF6D8', shadeHex(gr.colors[1], 0.8)], 0.4);
  },
  dune(g, w, h, m, gr, rnd) {
    PAINTERS.sand(g, w, h, m, gr, rnd);
    blotches(g, w, h, rnd, 12, w * 0.05, w * 0.12, ['#9C8A6A'], 0.18);   // 반쯤 묻힌 돌판
  },
  regolith(g, w, h, m, gr, rnd) {
    g.fillStyle = gr.colors[0];
    g.fillRect(0, 0, w, h);
    blotches(g, w, h, rnd, 80, w * 0.02, w * 0.07, [gr.colors[1], shadeHex(gr.colors[0], 1.12)], 0.4);
    for (let k = 0; k < 46; k++) {
      const x = rnd() * w, y = rnd() * h, r = m.sx * (0.4 + rnd() * rnd() * 3.2);
      g.globalAlpha = 0.35;
      g.fillStyle = shadeHex(gr.colors[1], 0.8);
      g.beginPath(); g.ellipse(x, y, r, r * 0.9, 0, 0, Math.PI * 2); g.fill();
      g.globalAlpha = 0.45;
      g.strokeStyle = shadeHex(gr.colors[0], 1.3);
      g.lineWidth = Math.max(1, r * 0.18);
      g.beginPath(); g.ellipse(x, y, r, r * 0.9, 0, Math.PI * 0.9, Math.PI * 1.9); g.stroke();
    }
    g.globalAlpha = 1;
    speckle(g, w, h, rnd, w * 5, 1, ['#B8BAC4', '#666873'], 0.45);
  },
  ice(g, w, h, m, gr, rnd) {
    const grad = g.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, gr.colors[0]);
    grad.addColorStop(0.5, gr.colors[1]);
    grad.addColorStop(1, gr.colors[0]);
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);
    blotches(g, w, h, rnd, 40, w * 0.03, w * 0.1, ['#FFFFFF', shadeHex(gr.colors[1], 0.85)], 0.25);
    // 스케이트 자국
    g.strokeStyle = '#FFFFFF';
    for (let k = 0; k < 60; k++) {
      g.globalAlpha = 0.18 + rnd() * 0.2;
      g.lineWidth = Math.max(1, m.sx * 0.03);
      const x = rnd() * w, y = rnd() * h, r = m.sx * (3 + rnd() * 10), a = rnd() * 6.28;
      g.beginPath(); g.arc(x, y, r, a, a + 0.4 + rnd() * 0.8); g.stroke();
    }
    // 금
    for (let k = 0; k < 26; k++) {
      let x = rnd() * w, y = rnd() * h, a = rnd() * 6.28;
      g.globalAlpha = 0.45;
      g.lineWidth = Math.max(1, m.sx * 0.025);
      g.strokeStyle = k % 3 ? '#FFFFFF' : shadeHex(gr.colors[1], 0.7);
      g.beginPath(); g.moveTo(x, y);
      for (let s = 0; s < 6; s++) { a += (rnd() - 0.5) * 1.4; x += Math.cos(a) * m.sx * 0.8; y += Math.sin(a) * m.sx * 0.8; g.lineTo(x, y); }
      g.stroke();
    }
    g.globalAlpha = 1;
  },
  basalt(g, w, h, m, gr, rnd, emit) {
    g.fillStyle = shadeHex(gr.colors[1], 0.6);
    g.fillRect(0, 0, w, h);
    const R = m.sx * 1.25;                              // 육각 판 반지름 (m → px)
    const dx = R * Math.sqrt(3), dy = R * 1.5;
    const hexPath = (gg, cx, cy, r) => {
      gg.beginPath();
      for (let k = 0; k < 6; k++) { const a = Math.PI / 6 + (k * Math.PI) / 3; gg.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); }
      gg.closePath();
    };
    if (emit) { emit.fillStyle = '#000000'; emit.fillRect(0, 0, w, h); }
    for (let row = -1, y = 0; y < h + R; row++, y = row * dy) {
      for (let x = (row % 2 ? dx / 2 : 0) - dx; x < w + dx; x += dx) {
        g.fillStyle = rnd() < 0.5 ? gr.colors[0] : gr.colors[1];
        hexPath(g, x, y, R * 0.93);
        g.fill();
        if (emit && rnd() < 0.12) {
          emit.strokeStyle = rnd() < 0.5 ? '#FF7A2A' : '#FF3D10';
          emit.lineWidth = Math.max(1, R * 0.05);
          emit.globalAlpha = 0.45 + rnd() * 0.35;
          hexPath(emit, x, y, R * 0.99);
          emit.stroke();
        }
      }
    }
    if (emit) emit.globalAlpha = 1;
    speckle(g, w, h, rnd, w * 3, 1, ['#55484F', '#1E191C'], 0.5);
  },
  stone(g, w, h, m, gr, rnd) {
    g.fillStyle = shadeHex(gr.colors[1], 0.7);
    g.fillRect(0, 0, w, h);
    const rowH = m.sz * 1.1, gap = Math.max(1, m.sx * 0.06);
    for (let y = 0; y < h; y += rowH) {
      let x = -rnd() * m.sx;
      while (x < w) {
        const pw = m.sx * (0.9 + rnd() * 1.4);
        const base = rnd() < 0.5 ? gr.colors[0] : gr.colors[1];
        g.fillStyle = shadeHex(base, 0.9 + rnd() * 0.2);
        g.fillRect(x + gap, y + gap, pw - gap * 2, rowH - gap * 2);
        x += pw;
      }
    }
    speckle(g, w, h, rnd, 700, Math.max(1, m.sx * 0.1), ['#6F8A4E', '#5C7A43'], 0.35);   // 이음새 이끼
    speckle(g, w, h, rnd, w * 3, 1, ['#D8D2C4', '#857F72'], 0.35);
  },
};

function paintGround(look, size) {
  const gr = look.ground;
  const w = size, h = Math.round((size * PLATE.halfZ) / PLATE.halfX);
  const m = mapper(w, h);
  const rnd = seeded('ground:' + gr.type);
  const painter = PAINTERS[gr.type] || PAINTERS.dirt;
  const emitCanvas = gr.type === 'basalt' ? makeCanvas(w, h) : null;
  const tex = canvasTexture(w, h, (g) => {
    painter(g, w, h, m, gr, rnd, emitCanvas ? emitCanvas.getContext('2d') : null);
    g.globalAlpha = 0.85;
    apron(g, m, mixHex(gr.outer, gr.colors[1], 0.25));
    g.globalAlpha = 1;
  }, { srgb: true, flipY: true, aniso: 8 });
  let emissive = null;
  if (emitCanvas) {
    const eg = emitCanvas.getContext('2d');
    eg.globalAlpha = 1;
    apron(eg, m, '#000000');
    emissive = canvasTexture(w, h, (g) => g.drawImage(emitCanvas, 0, 0), { srgb: true, flipY: true, aniso: 4 });
  }
  return { tex, emissive };
}

/** 바깥 땅의 반복 질감 (256², 잔무늬) */
function paintOuter(look) {
  const rnd = seeded('outer:' + look.ground.type);
  const tex = canvasTexture(256, 256, (g, w, h) => {
    g.fillStyle = look.ground.outer;
    g.fillRect(0, 0, w, h);
    blotches(g, w, h, rnd, 18, 20, 60, [shadeHex(look.ground.outer, 1.12), shadeHex(look.ground.outer, 0.88)], 0.35);
    speckle(g, w, h, rnd, 900, 1.5, [shadeHex(look.ground.outer, 1.25), shadeHex(look.ground.outer, 0.75)], 0.35);
  }, { srgb: true, repeat: true, aniso: 4 });
  tex.repeat.set(70, 70);
  return tex;
}

// ── 선 ───────────────────────────────────────────────────────────────────────

/** 경기장 선의 띠 기하 (한 번의 그리기) */
export function lineGeometry() {
  const L = F.halfLength, W = F.halfWidth, w = LINE_W;
  const b = createStripBuilder(0.012);
  b.segment(-L - w / 2, -W, L + w / 2, -W, w);
  b.segment(-L - w / 2, W, L + w / 2, W, w);
  b.segment(-L, -W, -L, W, w);
  b.segment(L, -W, L, W, w);
  b.segment(0, -W, 0, W, w);
  b.arc(0, 0, F.centerCircleRadius, 0, Math.PI * 2, w, 72);
  b.disc(0, 0, 0.16);
  const ga = F.goalArea;
  const small = { depth: 2.5, halfWidth: 3.75 };
  const spot = 5;
  for (const s of [-1, 1]) {
    const gx = s * L, fx = s * (L - ga.depth), sx = s * (L - small.depth);
    b.segment(fx, -ga.halfWidth, fx, ga.halfWidth, w);
    b.segment(gx, -ga.halfWidth, fx, -ga.halfWidth, w);
    b.segment(gx, ga.halfWidth, fx, ga.halfWidth, w);
    b.segment(sx, -small.halfWidth, sx, small.halfWidth, w);
    b.segment(gx, -small.halfWidth, sx, -small.halfWidth, w);
    b.segment(gx, small.halfWidth, sx, small.halfWidth, w);
    const px = s * (L - spot);
    b.disc(px, 0, 0.12);
    const r = 3.2, a = Math.acos(Math.min(1, (ga.depth - spot) / r));   // 골 지역 밖으로 나온 반원
    if (s > 0) b.arc(px, 0, r, Math.PI - a, Math.PI + a, w, 40);
    else b.arc(px, 0, r, -a, a, w, 40);
    for (const sz of [-1, 1]) {                                       // 코너 호
      const cz = sz * W;
      const a0 = s > 0 ? (sz > 0 ? Math.PI : Math.PI / 2) : (sz > 0 ? Math.PI * 1.5 : 0);
      b.arc(gx, cz, 0.8, a0, a0 + Math.PI / 2, w, 12);
    }
  }
  return b.geometry();
}

// ── 조립 ─────────────────────────────────────────────────────────────────────

/**
 * buildPitch(pitch, quality) → { group, ground, lines, outer, dispose() }  (질감 파일이 있으면 load 가 갈아 끼운다)
 */
export async function buildPitch(pitch, quality) {
  const look = pitch.look;
  const group = new THREE.Group();
  group.name = 'pitch';
  const size = Math.max(512, Math.min(1536, quality.textureMaxSize || 1024));
  const painted = paintGround(look, size);
  const file = await loadTexture('tex/pitch/' + pitch.id + '.webp', { srgb: true, flipY: true, aniso: 8 });
  const mat = new THREE.MeshStandardMaterial({
    map: file || painted.tex,
    roughness: ROUGH[look.ground.type] ?? 0.95,
    metalness: 0,
  });
  if (file) painted.tex.dispose();
  if (painted.emissive) {
    mat.emissiveMap = painted.emissive;
    mat.emissive = hdr('#FF5A1F', 1);
    mat.emissiveIntensity = 1.5;   // 선(HDR) · 분출구보다 어둡게 — 공과 선이 먼저 읽히게
  }
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(PLATE.halfX * 2, PLATE.halfZ * 2).rotateX(-Math.PI / 2), mat);
  ground.receiveShadow = true;
  ground.name = 'ground';
  group.add(ground);

  const glow = GLOW_LINES.has(pitch.id);
  const lineMat = glow
    ? new THREE.MeshBasicMaterial({ color: hdr(look.lineColor, 1.7), toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })
    : new THREE.MeshStandardMaterial({ map: whiteDot(), color: col(look.lineColor), roughness: 0.85, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const lines = new THREE.Mesh(lineGeometry(), lineMat);
  lines.receiveShadow = !glow;
  lines.name = 'lines';
  lines.renderOrder = 1;
  group.add(lines);

  const outerMat = new THREE.MeshStandardMaterial({ map: paintOuter(look), roughness: 1, metalness: 0 });
  const outer = new THREE.Mesh(new THREE.PlaneGeometry(800, 800).rotateX(-Math.PI / 2), outerMat);
  outer.position.y = -0.04;
  outer.receiveShadow = true;
  outer.name = 'outerGround';
  group.add(outer);

  return { group, ground, lines, outer, glow };
}
