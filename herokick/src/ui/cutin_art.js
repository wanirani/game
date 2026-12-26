// src/ui/cutin_art.js — 컷인의 그림: 찾는 차례 · 미리 받기 · 자리 표시 실루엣 · 붓 자국과 금박 무늬. 담당 ui.
//# allFunctionsCalledOnLoad
// cutin_frame.js 만 쓴다. 경기 길에서만 받는다(cutin.js 의 import() — 타이틀까지 받는 양에 들지 않는다, 17.4절).
//
// 그림을 찾는 차례 (앞의 것이 있으면 그것):
//   cutins/<필살기 id>.webp → (궁극기만) cutins/<영웅 id>_ult.webp → cutins/<영웅 id>.webp
//   → portraits/<영웅 id>.webp → 그려 낸 실루엣(팀 색 + 무기 붓 그림 + 낙관)
// 모든 받기는 ctx.assets 를 거친다: 목록(manifest)에 없는 파일은 네트워크에 가지 않고, urls 로 옮긴 주소를 따른다.
// 목록을 모르는 실행(manifest 없음)에서는 예전부터 찾던 두 자리(cutins/<영웅> · portraits/<영웅>)만 물어본다 — 404 를 늘리지 않는다.
// 바탕이 비치는 그림(오려 낸 영웅)은 띠 밖으로 튀어나오게(pop), 바탕이 찬 그림(초상)은 띠 안의 칸에 넣는다(panel).
// 받은 그림은 여기서 디코딩까지 끝낸 <img> 로 들고 있다가 컷인이 뜨는 틱에 그대로 붙인다 (기다리지 않는다).

import { heroLook, faceOf, idOf } from './portrait.js';
import { breathe } from '../core/slice.js';

/** 그림의 눈길 자리 [x, y] (0…1) — 좁은 띠가 이 둘레를 잘라 보여 준다. 그림마다 다르면 assets/cutins/focus.json { "<경로>": [x, y, 오려 냄, 오른쪽 잘림, 아래 잘림] } — 뒤의 셋은 alphaShape 의 답을 미리 적은 것 (tools/cutin_shape.mjs) */
const FOCUS = { special: [0.7, 0.27], ult: [0.7, 0.27], hero: [0.7, 0.27], full: [0.5, 0.16], face: [0.5, 0.3], gen: [0.46, 0.26] };
const FOCUS_FILE = 'cutins/focus.json';
const POP_MIN = 0.12;                 // 표본의 이만큼이 비치면 오려 낸 그림
const byPath = new Map();             // 경로 → Promise<rec|null>.  rec = { el, ghost, pop, bleedR, bleedB, src, path, focus, w, h }
const readyPath = new Map();          // 경로 → rec|null (다 받은 것)
const genCache = new Map();           // 실루엣: 열쇠 → rec
let focusMap = null;
let texCache = null;

function mk(tag, cls) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  return e;
}

function lcg(seed) { let s = seed >>> 0; return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296); }

function hashStr(s) {
  let h = 2166136261;
  const str = String(s || '');
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

/** → [{ path, src }] 찾을 차례. 목록에 있는 것만 (모름 모드에서는 예전 두 자리만) */
export function artCandidates(assets, heroId, specialId, ultimate) {
  const out = [];
  const add = (path, src, legacy) => {
    const h = assets && typeof assets.has === 'function' ? assets.has(path) : false;
    if (h === true || (h === null && legacy)) out.push({ path, src });
  };
  if (!heroId || typeof heroId !== 'string') return out;
  if (specialId) add(`cutins/${specialId}.webp`, 'special', false);
  if (ultimate) add(`cutins/${heroId}_ult.webp`, 'ult', false);
  add(`cutins/${heroId}.webp`, 'hero', true);
  add(`portraits/${heroId}.webp`, 'face', true);
  return out;
}

/** 그림의 알파를 16 × 16 으로 줄여 본다 (표에 답이 없는 그림만: 경기를 여는 동안 본 스레드에서 그림을 한 번 더 푸는 일이다) → { pop: 비치는 곳이 넉넉하다(오려 낸 영웅), bleedR · bleedB: 오른쪽 · 아래 끝에서 잘린 그림 } */
export function alphaShape(img) {
  try {
    const c = mk('canvas');
    c.width = c.height = 16;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(img, 0, 0, 16, 16);
    const d = g.getImageData(0, 0, 16, 16).data;
    let clear = 0, right = 0, bottom = 0;
    for (let i = 0; i < 256; i++) if (d[i * 4 + 3] < 24) clear++;
    for (let i = 0; i < 16; i++) {
      if (d[(i * 16 + 15) * 4 + 3] > 60) right++;
      if (d[(15 * 16 + i) * 4 + 3] > 60) bottom++;
    }
    return { pop: clear / 256 >= POP_MIN, bleedR: right >= 4, bleedB: bottom >= 4 };
  } catch { return { pop: false, bleedR: true, bleedB: true }; }
}

async function decoded(src, cls) {
  const im = new Image();
  im.alt = '';
  im.decoding = 'sync';
  im.draggable = false;
  im.className = cls;
  im.src = src;
  try { if (typeof im.decode === 'function') await im.decode(); } catch { /* 붙을 때 디코딩된다 */ }
  return im;
}

/** 먹 그림자: 그림의 검은 실루엣을 작은 캔버스에 한 번 구워 둔다 (CSS 필터로 검게 하면 컷인 내내 그림마다 판을 하나 더 그린다) */
function inkGhost(img) {
  const w = img.naturalWidth || img.width || 1, h = img.naturalHeight || img.height || 1, k = Math.min(1, 384 / Math.max(w, h));
  const c = mk('canvas');
  c.className = 'ci-f-art ci-f-ghost';
  c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k));
  const g = c.getContext('2d');
  g.drawImage(img, 0, 0, c.width, c.height);
  g.globalCompositeOperation = 'source-in';
  g.fillStyle = '#000';
  g.fillRect(0, 0, c.width, c.height);
  return c;
}

function loadPath(ctx, path, src, withGhost) {
  if (byPath.has(path)) return byPath.get(path);
  const A = ctx && ctx.assets;
  const job = (async () => {
    if (!A || typeof A.image !== 'function') return null;
    const img = await A.image(path).catch(() => null);
    if (!img) return null;
    const at = focusMap && Array.isArray(focusMap[path]) ? focusMap[path] : null;
    const sh = at && at.length >= 5 ? { pop: !!at[2], bleedR: !!at[3], bleedB: !!at[4] } : alphaShape(img);
    const el = await decoded(img.src, 'ci-f-art');
    await breathe();
    const ghost = sh.pop && withGhost ? inkGhost(img) : null;
    const f = at || FOCUS[src] || FOCUS.hero;
    return { el, ghost, pop: sh.pop, bleedR: sh.bleedR, bleedB: sh.bleedB, src, path, focus: f, w: img.naturalWidth || img.width || 16, h: img.naturalHeight || img.height || 9 };
  })().then((rec) => { readyPath.set(path, rec); return rec; }, () => { readyPath.set(path, null); return null; });
  byPath.set(path, job);
  return job;
}

/**
 * 경기의 load: 두 팀 영웅의 필살기마다 쓸 그림을 받아 디코딩까지 끝낸다. 없는 영웅은 실루엣을 지금 그려 둔다.
 * opts = { ghost: 먹 그림자 겹을 만들 것인가(품질 mid 부터), teams: [팀0 색, 팀1 색] }
 * 궁극기 그림(cutins/<영웅>_ult.webp)은 받지 않고 나중에 받을 것으로 돌려준다 → [{ heroId, get() }]. 부르는 쪽이 기력이 차 갈 때 get() 을 부른다 (cutin_frame.js). 늦으면 그 영웅의 그림이 대신 선다
 */
export async function preloadArt(ctx, info, opts = {}) {
  const A = ctx && ctx.assets;
  const ids = [...new Set(((info && info.heroIds) || []).filter(Boolean))];
  if (A && focusMap === null) {
    focusMap = {};
    if (typeof A.has === 'function' && A.has(FOCUS_FILE) === true) { try { focusMap = (await A.json(FOCUS_FILE)) || {}; } catch { focusMap = {}; } }
  }
  const jobs = [], late = [];
  for (const heroId of ids) {
    let sps = null;
    try { sps = ctx.data.heroSpecials(heroId); } catch { sps = null; }
    const list = sps ? Object.values(sps).filter(Boolean) : [];
    const seen = new Set();
    const chain = async (cands) => {
      for (const c of cands) { if (await loadPath(ctx, c.path, c.src, !!opts.ghost)) return; }
    };
    for (const sp of list.length ? list : [null]) {
      const cands = artCandidates(A, heroId, sp && sp.id, !!(sp && sp.kind === 'ultimate')).filter((c) => !seen.has(c.path));
      for (const c of cands) seen.add(c.path);
      const ult = cands.findIndex((c) => c.src === 'ult');
      if (ult >= 0) { const [c] = cands.splice(ult, 1); if (!byPath.has(c.path)) late.push({ heroId, get: () => loadPath(ctx, c.path, c.src, !!opts.ghost) }); }
      if (cands.length) jobs.push(chain(cands));
    }
  }
  await Promise.all(jobs);
  return late;
}

/**
 * 받아 둔 것만으로 바로 고른다 → { el, ghost, pop, bleedR, bleedB, src, focus, w, h }. 없으면 실루엣 (colors = { primary, secondary }).
 * 같은 그림은 같은 요소다 — 한 번에 한 자리에만 붙는다.
 */
export function artNow(ctx, heroId, specialId, ultimate, colors, mirror = false) {
  for (const c of artCandidates(ctx && ctx.assets, heroId, specialId, ultimate)) {
    const rec = readyPath.get(c.path);
    if (rec) return rec;
  }
  const body = heroId && heroId.ext && ctx.portraits && ctx.portraits.cutNow(heroId, specialId, colors && { colors }, mirror);
  return body || silhouetteArt(ctx, heroId, colors, mirror);
}

// ── 자리 표시 실루엣 ─────────────────────────────────────────────────────────

const GOLD = ['#6E4D14', '#C99A2E', '#F6DC8A', '#FFF4C2', '#B8862B'];

function goldGrad(g, x0, y0, x1, y1) {
  const gr = g.createLinearGradient(x0, y0, x1, y1);
  gr.addColorStop(0, GOLD[0]); gr.addColorStop(0.3, GOLD[1]); gr.addColorStop(0.52, GOLD[3]); gr.addColorStop(0.7, GOLD[2]); gr.addColorStop(1, GOLD[4]);
  return gr;
}

/** 끝이 가늘어지는 붓 획 하나 (a → b, 굵기 w) */
function stroke(g, ax, ay, bx, by, w, taper = 0.25) {
  const dx = bx - ax, dy = by - ay;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len, ny = dx / len;
  g.beginPath();
  g.moveTo(ax + nx * w * 0.5, ay + ny * w * 0.5);
  g.quadraticCurveTo((ax + bx) / 2 + nx * w * 0.62, (ay + by) / 2 + ny * w * 0.62, bx + nx * w * taper * 0.5, by + ny * w * taper * 0.5);
  g.lineTo(bx - nx * w * taper * 0.5, by - ny * w * taper * 0.5);
  g.quadraticCurveTo((ax + bx) / 2 - nx * w * 0.5, (ay + by) / 2 - ny * w * 0.5, ax - nx * w * 0.5, ay - ny * w * 0.5);
  g.closePath();
  g.fill();
}

/** 무기 붓 그림 (atkStyle 별). 가운데 (0, 0), 반지름 1 의 칸에 그린다. gold = 바탕 금빛, hi = 달아오른 속 빛 */
const WEAPON = {
  sword(g, gold, hi) {
    g.fillStyle = gold;
    stroke(g, -0.58, 0.58, 1.0, -1.0, 0.19, 0.02);                    // 날
    stroke(g, -0.84, 0.36, -0.36, 0.84, 0.13, 0.9);                   // 코등이
    stroke(g, -0.6, 0.6, -1.0, 1.0, 0.14, 0.8);                       // 자루
    g.fillStyle = hi;
    stroke(g, -0.46, 0.46, 0.9, -0.9, 0.055, 0.02);
  },
  heavy(g, gold, hi) {
    g.fillStyle = gold;
    stroke(g, -1.0, 1.0, 0.5, -0.5, 0.12, 0.85);                      // 자루
    g.beginPath();                                                    // 초승달 날
    g.moveTo(0.2, -0.6); g.quadraticCurveTo(0.46, -1.22, 1.04, -1.04);
    g.quadraticCurveTo(1.16, -0.36, 0.6, -0.1);
    g.quadraticCurveTo(0.72, -0.5, 0.2, -0.6); g.closePath(); g.fill();
    stroke(g, 0.3, -0.3, 0.52, -0.52, 0.26, 0.8);                     // 날 받침
    g.fillStyle = hi;
    stroke(g, 0.56, -0.74, 1.0, -1.0, 0.06, 0.1);
    stroke(g, 0.98, -0.9, 0.72, -0.24, 0.045, 0.1);
  },
  magic(g, gold, hi) {
    g.fillStyle = gold;
    for (let i = 0; i < 7; i++) {                                     // 부채 살
      const a = -Math.PI * 0.93 + (i / 6) * Math.PI * 0.86;
      stroke(g, 0, 0.78, Math.cos(a) * 1.0, 0.78 + Math.sin(a) * 1.52, 0.11, 0.5);
    }
    g.beginPath(); g.arc(0, 0.78, 1.2, -Math.PI * 0.95, -Math.PI * 0.05); g.arc(0, 0.78, 0.86, -Math.PI * 0.05, -Math.PI * 0.95, true); g.closePath(); g.fill();
    g.fillStyle = hi;
    g.beginPath(); g.arc(0, 0.78, 1.2, -Math.PI * 0.93, -Math.PI * 0.07); g.arc(0, 0.78, 1.13, -Math.PI * 0.07, -Math.PI * 0.93, true); g.closePath(); g.fill();
  },
  fist(g, gold, hi) {
    g.fillStyle = gold;
    for (let i = 0; i < 9; i++) {                                     // 터지는 획
      const a = (i / 9) * Math.PI * 2 + 0.3;
      stroke(g, Math.cos(a) * 0.3, Math.sin(a) * 0.3, Math.cos(a) * (0.86 + (i % 3) * 0.12), Math.sin(a) * (0.86 + (i % 3) * 0.12), 0.26, 0.03);
    }
    g.beginPath(); g.arc(0, 0, 0.4, 0, Math.PI * 2); g.fill();
    g.fillStyle = hi;
    g.beginPath(); g.arc(0, 0, 0.2, 0, Math.PI * 2); g.fill();
  },
  kick(g, gold, hi) {
    g.fillStyle = gold;
    g.beginPath();                                                    // 초승달 궤적
    g.arc(0.05, 0.1, 1.0, Math.PI * 0.06, Math.PI * 1.24);
    g.arc(0.32, 0.0, 0.84, Math.PI * 1.16, Math.PI * 0.14, true);
    g.closePath(); g.fill();
    g.beginPath(); g.arc(-0.64, -0.62, 0.24, 0, Math.PI * 2); g.fill();  // 공
    g.fillStyle = hi;
    g.beginPath(); g.arc(0.05, 0.1, 0.97, Math.PI * 0.3, Math.PI * 1.1); g.arc(0.09, 0.08, 0.93, Math.PI * 1.1, Math.PI * 0.3, true); g.closePath(); g.fill();
    g.beginPath(); g.arc(-0.68, -0.66, 0.09, 0, Math.PI * 2); g.fill();
  },
};

/**
 * 자리 표시 실루엣 (바탕은 비친다). 왼쪽을 노려보는 먹빛 윗몸: 금빛 붓 원 · 앞으로 겨눈 금빛 무기 · 팀 색 머리띠 · 견갑 · 띠,
 * 번뜩이는 눈, 낙관(이름 첫 글자). mirror = 칸이 뒤집혀 놓인다 → 낙관의 글자만 미리 뒤집어 그린다
 */
export function drawSilhouette(canvas, hero, colors, atk, mirror = false) {
  const g = canvas.getContext && canvas.getContext('2d');
  if (!g) return;
  const W = canvas.width, H = canvas.height;
  const D = H * 0.889;                 // 그림의 기준 폭 (가로 자리는 모두 이 폭의 비율). 그 오른쪽은 먼 어깨 · 날리는 띠 꼬리의 자리
  const c1 = (colors && colors.primary) || '#B8862B';
  const c2 = (colors && colors.secondary) || '#22252C';
  const rnd = lcg(hashStr((hero && hero.id) || 'hero'));
  const build = (hero && hero.build) || 'normal';
  const bw = build === 'big' ? 1.1 : build === 'slim' ? 0.9 : 1;
  const HI = '#FFF8DC';
  g.clearRect(0, 0, W, H);
  g.lineJoin = 'round'; g.lineCap = 'round';
  const hx = D * 0.575, hy = H * 0.255, r = H * 0.098 * (build === 'big' ? 1.06 : build === 'slim' ? 0.96 : 1);
  // 금빛 붓 원 (마른 붓: 끝이 갈라진다)
  const cx = D * 0.56, cy = H * 0.31, R = H * 0.295;
  g.strokeStyle = goldGrad(g, cx - R, cy - R, cx + R, cy + R);
  for (let i = 0; i < 12; i++) {
    g.globalAlpha = 0.2 + 0.16 * rnd();
    g.lineWidth = H * (0.008 + 0.024 * rnd());
    g.beginPath();
    g.arc(cx, cy, R * (0.9 + 0.014 * i), -Math.PI * (0.5 + 0.2 * rnd()), Math.PI * (1.0 + 0.28 * rnd()));
    g.stroke();
  }
  g.globalAlpha = 1;
  // 무기: 얼굴 앞 빈 자리에, 노려보는 쪽으로 겨눈다
  g.save();
  g.translate(D * 0.27, H * 0.25);
  g.scale(-H * 0.235, H * 0.235);
  g.shadowColor = 'rgba(0, 0, 0, 0.85)'; g.shadowBlur = H * 0.02;
  (WEAPON[atk] || WEAPON.fist)(g, goldGrad(g, -1, -1, 1, 1), HI);
  g.restore();
  // 윗몸 · 머리 · 흩날리는 머리칼
  const sx = Math.max(0.03, 0.5 - 0.44 * bw);
  const body = () => {
    g.beginPath();
    g.moveTo(D * 0.5, H * 0.335);
    g.quadraticCurveTo(D * 0.46, H * 0.4, D * (0.5 - 0.22 * bw), H * 0.42);
    g.quadraticCurveTo(D * (sx + 0.02), H * 0.44, D * sx, H * 0.6);
    g.quadraticCurveTo(D * (sx - 0.01), H * 0.8, D * (sx + 0.08), H * 1.02);
    g.lineTo(D * 1.1, H * 1.02);
    g.quadraticCurveTo(D * 1.15, H * 0.8, D * 1.1, H * 0.58);
    g.quadraticCurveTo(D * 1.06, H * 0.42, D * 0.82, H * 0.4);
    g.quadraticCurveTo(D * 0.7, H * 0.39, D * 0.66, H * 0.33);
    g.closePath();
  };
  const head = () => {                                               // 왼쪽을 보는 옆얼굴 (머리 가운데 기준, 단위 r)
    g.beginPath();
    g.moveTo(-0.2, -1.02);
    g.bezierCurveTo(0.55, -1.12, 1.08, -0.6, 1.02, 0.05);
    g.bezierCurveTo(1.0, 0.5, 0.8, 0.8, 0.55, 0.98);
    g.lineTo(0.5, 1.5); g.lineTo(-0.2, 1.5);
    g.lineTo(-0.16, 1.26);
    g.quadraticCurveTo(-0.44, 1.36, -0.72, 1.2);
    g.quadraticCurveTo(-0.9, 1.1, -0.86, 0.8);
    g.lineTo(-0.97, 0.62); g.lineTo(-0.9, 0.5);
    g.lineTo(-1.16, 0.3);
    g.lineTo(-0.97, -0.12);
    g.quadraticCurveTo(-1.0, -0.72, -0.2, -1.02);
    g.closePath();
  };
  const tiltHead = () => { g.translate(hx, hy); g.rotate(-0.14); g.scale(r, r); };
  const ink = g.createLinearGradient(0, H * 0.1, D * 0.5, H);
  ink.addColorStop(0, '#1C1C26'); ink.addColorStop(0.5, '#0A0A0F'); ink.addColorStop(1, '#050508');
  g.fillStyle = ink;
  g.shadowColor = c1; g.shadowBlur = H * 0.04;
  for (let i = 0; i < 7; i++) {                                      // 머리칼: 뒤로 날린다
    const a = -0.5 - 0.9 * (i / 6);
    const ox = hx + r * (0.72 * Math.cos(a) + 0.12), oy = hy + r * 0.8 * Math.sin(a);
    const len = r * (1.15 + 0.75 * rnd());
    stroke(g, ox, oy, ox + len * (0.86 + 0.1 * rnd()), oy - len * (0.16 + 0.42 * (i / 6)), r * (0.5 - 0.03 * i), 0.04);
  }
  body(); g.fill();
  g.save(); tiltHead(); head(); g.fill(); g.restore();
  g.shadowColor = 'transparent'; g.shadowBlur = 0;
  // 띠: 먼 어깨에서 앞 옆구리로
  g.save();
  body(); g.clip();
  g.fillStyle = c1;
  g.beginPath(); g.moveTo(D * 0.76, H * 0.38); g.lineTo(D * 0.93, H * 0.4); g.lineTo(D * 0.42, H * 1.02); g.lineTo(D * 0.22, H * 1.02); g.closePath(); g.fill();
  g.strokeStyle = GOLD[2]; g.lineWidth = Math.max(1.5, H * 0.006); g.globalAlpha = 0.9;
  g.beginPath(); g.moveTo(D * 0.775, H * 0.38); g.lineTo(D * 0.245, H * 1.02); g.moveTo(D * 0.915, H * 0.4); g.lineTo(D * 0.4, H * 1.02); g.stroke();
  g.globalAlpha = 1;
  // 깃: 목 아래 V
  g.fillStyle = c2;
  g.beginPath(); g.moveTo(D * 0.5, H * 0.345); g.lineTo(D * 0.585, H * 0.5); g.lineTo(D * 0.665, H * 0.34); g.closePath(); g.fill();
  g.fillStyle = '#F3E9D2';
  stroke(g, D * 0.495, H * 0.34, D * 0.585, H * 0.51, H * 0.026, 0.5);
  stroke(g, D * 0.67, H * 0.335, D * 0.585, H * 0.51, H * 0.026, 0.5);
  // 빛을 받는 쪽(앞)의 팀 색 테
  const rim = g.createLinearGradient(D * sx, 0, D * 0.6, 0);
  rim.addColorStop(0, c1); rim.addColorStop(1, 'rgba(0, 0, 0, 0)');
  g.strokeStyle = rim; g.lineWidth = H * 0.028; g.globalAlpha = 0.95;
  body(); g.stroke();
  g.restore();
  // 견갑: 앞 어깨를 덮는 팀 색 판 석 장 (아래 판일수록 좁고 어둡다)
  const px = D * (sx + 0.165), py = H * 0.495;
  for (let i = 2; i >= 0; i--) {
    const rx = D * (0.175 - 0.02 * i) * bw, ry = H * (0.082 - 0.006 * i);
    g.save();
    g.translate(px - D * 0.02 * i, py + H * 0.05 * i);
    g.rotate(-0.42);
    const plate = () => { g.beginPath(); g.ellipse(0, 0, rx, ry, 0, Math.PI * 0.97, Math.PI * 2.03); g.quadraticCurveTo(0, ry * 0.95, -rx, ry * 0.1); g.closePath(); };
    const pg = g.createLinearGradient(0, -ry, 0, ry * 0.7);
    pg.addColorStop(0, c1); pg.addColorStop(0.6, c1); pg.addColorStop(1, '#0A0A0F');
    g.fillStyle = pg;
    g.shadowColor = 'rgba(0, 0, 0, 0.75)'; g.shadowBlur = H * 0.014;
    plate(); g.fill();
    g.shadowColor = 'transparent'; g.shadowBlur = 0;
    if (i > 0) { g.fillStyle = `rgba(0, 0, 0, ${0.22 * i})`; plate(); g.fill(); }
    g.fillStyle = 'rgba(255, 255, 255, 0.22)';
    g.beginPath(); g.ellipse(-rx * 0.2, -ry * 0.1, rx * 0.62, ry * 0.7, 0, Math.PI * 1.08, Math.PI * 1.7); g.ellipse(-rx * 0.2, 0, rx * 0.6, ry * 0.6, 0, Math.PI * 1.7, Math.PI * 1.08, true); g.closePath(); g.fill();
    g.strokeStyle = goldGrad(g, -rx, 0, rx, 0); g.lineWidth = Math.max(1.5, H * 0.007);
    g.beginPath(); g.ellipse(0, 0, rx, ry, 0, Math.PI * 1.0, Math.PI * 2.0); g.stroke();
    g.restore();
  }
  // 머리띠 + 매듭 꼬리 (움직임)
  g.fillStyle = c1;
  g.strokeStyle = 'rgba(0, 0, 0, 0.55)'; g.lineWidth = 1;
  stroke(g, hx + r * 0.9, hy - r * 0.34, D * 1.2, H * 0.05, r * 0.36, 0.08);
  stroke(g, hx + r * 0.9, hy - r * 0.22, D * 1.12, H * 0.2, r * 0.28, 0.08);
  g.save();
  tiltHead();
  head(); g.clip();
  g.beginPath(); g.moveTo(-1.1, -0.74); g.lineTo(1.1, -0.34); g.lineTo(1.1, -0.04); g.lineTo(-1.1, -0.44); g.closePath(); g.fill();
  g.fillStyle = 'rgba(255, 255, 255, 0.35)';
  g.beginPath(); g.moveTo(-1.1, -0.74); g.lineTo(1.1, -0.34); g.lineTo(1.1, -0.27); g.lineTo(-1.1, -0.67); g.closePath(); g.fill();
  // 앞얼굴에 닿는 빛
  const fl = g.createLinearGradient(-1.2, 0, 0.1, 0);
  fl.addColorStop(0, c1); fl.addColorStop(1, 'rgba(0, 0, 0, 0)');
  g.strokeStyle = fl; g.lineWidth = 0.16; g.globalAlpha = 0.9;
  head(); g.stroke();
  g.restore();
  g.fillStyle = c1;
  g.beginPath(); g.arc(hx + r * 0.98, hy - r * 0.3, r * 0.2, 0, Math.PI * 2); g.fill();
  // 눈: 번뜩임 + 뒤로 끌리는 빛
  g.save();
  tiltHead();
  g.fillStyle = HI; g.globalAlpha = 0.5;
  stroke(g, -0.34, -0.1, 1.5, -0.74, 0.1, 0.02);
  g.globalAlpha = 1;
  g.shadowColor = c1; g.shadowBlur = H * 0.03;
  g.beginPath(); g.moveTo(-0.9, 0.1); g.lineTo(-0.2, -0.2); g.lineTo(-0.27, 0.07); g.quadraticCurveTo(-0.58, 0.2, -0.9, 0.1); g.closePath();
  g.fill(); g.fill();
  g.restore();
  // 마른 붓 결: 몸 아래쪽을 가르는 가는 틈
  g.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 18; i++) {
    g.globalAlpha = 0.16 + 0.26 * rnd();
    g.fillRect(D * (0.08 + 0.8 * rnd()), H * (0.66 + 0.36 * rnd()), D * (0.08 + 0.2 * rnd()), Math.max(1, H * 0.003 * (0.5 + rnd())));
  }
  g.globalCompositeOperation = 'source-over';
  // 금박 조각 · 팀 색 튐
  for (let i = 0; i < 26; i++) {
    const a = rnd() * Math.PI * 2, d = R * (0.86 + 0.5 * rnd());
    g.fillStyle = i % 3 === 0 ? c1 : GOLD[2 + (i & 1)];
    g.globalAlpha = 0.45 + 0.5 * rnd();
    g.beginPath(); g.arc(cx + Math.cos(a) * d, cy + Math.sin(a) * d * 0.9, H * (0.003 + 0.008 * rnd()), 0, Math.PI * 2); g.fill();
  }
  g.globalAlpha = 1;
  // 낙관: 붉은 네모 도장에 이름 첫 글자
  const s = H * 0.105;
  g.save();
  g.translate(D * 0.93, H * 0.315);
  g.rotate(0.07);
  g.fillStyle = '#C8201E';
  g.shadowColor = 'rgba(0, 0, 0, 0.6)'; g.shadowBlur = H * 0.01;
  g.fillRect(-s / 2, -s / 2, s, s);
  g.shadowColor = 'transparent'; g.shadowBlur = 0;
  g.strokeStyle = 'rgba(255, 240, 210, 0.9)'; g.lineWidth = Math.max(1.5, s * 0.045);
  g.strokeRect(-s * 0.41, -s * 0.41, s * 0.82, s * 0.82);
  if (mirror) g.scale(-1, 1);
  g.fillStyle = '#FFF4DC'; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
  // 붓 글꼴은 이미 받아 둔 때만 (캔버스가 글꼴을 부르면 없는 실행에서 404 가 난다)
  const brush = typeof document !== 'undefined' && !!document.fonts && typeof document.fonts.check === 'function' && document.fonts.check("20px 'HK Brush'");
  g.font = `${Math.round(s * 0.74)}px ${brush ? "'HK Brush', " : ''}'HK Title', sans-serif`;
  g.fillText(String((hero && hero.name) || '?').charAt(0), 0, s * 0.27);
  g.restore();
}

function silhouetteArt(ctx, heroId, colors, mirror) {
  const key = `${idOf(heroId)}|${colors ? colors.primary : ''}|${colors ? colors.secondary : ''}|${mirror ? 1 : 0}`;
  let rec = genCache.get(key);
  if (rec) return rec;
  const look = heroLook(ctx && ctx.data, heroId, colors ? { colors } : null);
  const hero = faceOf(look, heroId);
  const low = !!(ctx && ctx.quality && ctx.quality.name === 'low');
  const c = mk('canvas', 'ci-f-art ci-f-gen');
  c.width = low ? 500 : 700;
  c.height = low ? 450 : 630;
  drawSilhouette(c, hero, colors, hero.atkStyle, !!mirror);
  rec = { el: c, ghost: null, pop: true, bleedR: false, bleedB: true, src: 'gen', path: '', focus: FOCUS.gen, w: c.width, h: c.height };
  if (genCache.size > 24) genCache.clear();
  genCache.set(key, rec);
  return rec;
}

/** 받은 그림이 하나도 없는 영웅의 실루엣을 미리 그려 둔다 (컷인이 뜨는 틱에 그리지 않게). → 그렸으면 true */
export function warmSilhouette(ctx, heroId, colors, mirror = false) {
  if (!heroId || (heroId.ext && ctx.portraits && ctx.portraits.faceNow(heroId))) return false;
  for (const c of artCandidates(ctx && ctx.assets, heroId, null, false)) if (readyPath.get(c.path)) return false;
  const key = `${idOf(heroId)}|${colors ? colors.primary : ''}|${colors ? colors.secondary : ''}|${mirror ? 1 : 0}`;
  if (genCache.has(key)) return false;
  silhouetteArt(ctx, heroId, colors, mirror);
  return true;
}

// ── 붓 자국 · 금박 무늬 (한 번 그려 CSS 변수로 쓴다) ─────────────────────────

/** 마른 붓으로 그은 한 획: 흰색(마스크용). 왼쪽에서 시작해 오른쪽 끝이 손가락처럼 갈라지고, 위아래 가장자리는 말라서 끊긴다 */
function inkStroke(w, h, seed) {
  const c = mk('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  const rnd = lcg(seed);
  const fing = [];
  for (let i = 0; i <= 14; i++) fing.push(rnd());
  const tip = (v) => { const f = v * 14, i = Math.min(13, Math.floor(f)), k = f - i; return fing[i] + (fing[i + 1] - fing[i]) * (k * k * (3 - 2 * k)); };
  const N = Math.round(h / 1.5);
  const th = h / N + 0.7;
  g.fillStyle = '#fff';
  for (let i = 0; i < N; i++) {
    const v = (i + 0.5) / N, y = v * h;
    const edge = Math.abs(v - 0.5) * 2;                     // 0 가운데 … 1 가장자리
    const dry = edge * edge * edge;
    if (edge > 0.9 && rnd() < (edge - 0.9) * 7) continue;   // 가장자리의 털은 드문드문
    const x0 = w * (0.006 + 0.07 * dry + 0.06 * dry * rnd());
    const x1 = w * (0.985 - 0.3 * tip(v) * (0.4 + 0.6 * edge) - 0.07 * rnd() * rnd() - 0.2 * dry);
    g.globalCompositeOperation = 'source-over';
    g.globalAlpha = 1;
    g.fillRect(x0, y - th / 2, x1 - x0, th);
    g.globalCompositeOperation = 'destination-out';
    const gaps = Math.floor(rnd() * (2 + 6 * dry));
    for (let k = 0; k < gaps; k++) {                        // 마른 틈: 꼬리 쪽 · 가장자리일수록 많다
      g.globalAlpha = 0.55 + 0.45 * rnd();
      const gx = x0 + (x1 - x0) * (0.3 + 0.7 * Math.sqrt(rnd()));
      g.fillRect(gx, y - th / 2, w * (0.008 + 0.08 * rnd() * (0.25 + edge)), th);
    }
  }
  g.globalCompositeOperation = 'source-over';
  g.globalAlpha = 1;
  return c;
}

/** 흩날린 금박: 위아래 테 가까이에 몰린 잔 조각과 가루 (가로로 이어 붙는다) */
function goldFlecks(w, h, seed) {
  const c = mk('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  const rnd = lcg(seed);
  const yOf = () => { const r = rnd(), k = Math.pow(rnd(), 2.4) * 0.34; return (r < 0.5 ? k : 1 - k) * h; };
  for (let i = 0; i < 150; i++) {                           // 가루
    g.fillStyle = GOLD[1 + Math.floor(rnd() * 3)];
    g.globalAlpha = 0.3 + 0.6 * rnd();
    const x = rnd() * w, y = i % 4 === 0 ? rnd() * h : yOf(), s = 0.5 + rnd() * 1.1;
    g.fillRect(x, y, s, s);
  }
  for (let i = 0; i < 46; i++) {                            // 조각
    const x = rnd() * w, y = yOf();
    const s = 1.2 + rnd() * rnd() * 4.6;
    g.fillStyle = GOLD[1 + Math.floor(rnd() * 3)];
    g.globalAlpha = 0.45 + 0.55 * rnd();
    const rot = rnd() * Math.PI, sq = 0.5 + 0.5 * rnd();
    for (const ox of [0, -w, w]) {
      g.save();
      g.translate(x + ox, y);
      g.rotate(rot);
      g.beginPath();
      g.moveTo(-s, -s * sq); g.lineTo(s * 0.7, -s); g.lineTo(s, s * sq * 0.8); g.lineTo(-s * 0.4, s * 0.9);
      g.closePath(); g.fill();
      g.restore();
    }
  }
  g.globalAlpha = 1;
  return c;
}

/**
 * 흐르는 속도선 한 장: 금빛 가는 줄과 필살기 색의 굵은 줄이 끊겨 있고, 끊긴 자리가 줄마다 어긋난다. 가로로 되풀이되어 한 마디(span)만큼 옮기면 이어진다.
 * 작은 캔버스에 그려 CSS 가 늘인다 (판 한 장 = 1 ~ 2 MB). wide = 칸 전체의 폭, span = 한 마디 (둘 다 화면 폭의 배수), tall = 높이(720 기준 px), asp = 화면의 가로세로비
 */
export function streaks(c, { color, wide, span, tall, asp }) {
  const key = [color, tall, asp.toFixed(2)].join();
  if (c.__key === key) return;
  c.__key = key;
  const g = c.getContext('2d'), kx = c.width / wide, ky = c.height / tall;
  g.clearRect(0, 0, c.width, c.height);
  const slant = 1.6 / 720 / asp;                      // 높이 1 px 마다 가로로 밀리는 거리 (화면 폭의 배수): 줄마다, 줄의 두 끝도 비스듬하다
  const dash = (x, y, len, th) => {
    const d = slant * th * kx, X = x * kx, Y = y * ky;
    g.beginPath(); g.moveTo(X, Y); g.lineTo(X + len * kx, Y); g.lineTo(X + len * kx - d, Y + th * ky); g.lineTo(X - d, Y + th * ky); g.closePath(); g.fill();
  };
  for (const [fill, from, th, gap] of [[color, 41, 5, 109], ['rgba(255, 244, 194, 0.7)', 23, 2, 67]]) {
    g.fillStyle = fill;
    for (let y = from; y < tall; y += gap) {
      for (let x = ((-slant * y) % span); x < wide + span; x += span) { dash(x, y, 0.32 * span, th); dash(x + 0.5 * span, y, 0.1 * span, th); }
    }
  }
}

/** → { ink, fleck } CSS url(…) 글자 (data:). 한 번만 그린다 */
export function textures() {
  if (texCache) return texCache;
  const url = (c) => { try { return `url("${c.toDataURL('image/png')}")`; } catch { return 'none'; } };
  texCache = { ink: url(inkStroke(1024, 192, 7)), fleck: url(goldFlecks(512, 128, 11)) };
  return texCache;
}
