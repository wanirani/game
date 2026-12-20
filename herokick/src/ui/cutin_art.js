// src/ui/cutin_art.js — 컷인의 그림: 찾는 차례 · 미리 받기 · 자리 표시 실루엣 · 붓 자국과 금박 무늬. 담당 ui.
// cutin_frame.js 만 쓴다. 경기 길에서만 받는다(cutin.js 의 import() — 타이틀까지 받는 양에 들지 않는다, 17.4절).
//
// 그림을 찾는 차례 (앞의 것이 있으면 그것):
//   cutins/<필살기 id>.webp → (궁극기만) cutins/<영웅 id>_ult.webp → cutins/<영웅 id>.webp
//   → portraits/<영웅 id>_full.webp → portraits/<영웅 id>.webp → 그려 낸 실루엣(팀 색 + 무기 붓 그림 + 낙관)
// 모든 받기는 ctx.assets 를 거친다: 목록(manifest)에 없는 파일은 네트워크에 가지 않고, urls 로 옮긴 주소를 따른다.
// 목록을 모르는 실행(manifest 없음)에서는 예전부터 찾던 두 자리(cutins/<영웅> · portraits/<영웅>)만 물어본다 — 404 를 늘리지 않는다.
// 바탕이 비치는 그림(오려 낸 영웅)은 띠 밖으로 튀어나오게(pop), 바탕이 찬 그림(초상)은 띠 안의 칸에 넣는다(panel).
// 받은 그림은 여기서 디코딩까지 끝낸 <img> 로 들고 있다가 컷인이 뜨는 틱에 그대로 붙인다 (기다리지 않는다).

import { heroLook } from './portrait.js';

/** 그림의 눈길 자리 [x, y] (0…1) — 좁은 띠가 이 둘레를 잘라 보여 준다. 그림마다 다르면 assets/cutins/focus.json { "<경로>": [x, y] } */
const FOCUS = { special: [0.7, 0.27], ult: [0.7, 0.27], hero: [0.7, 0.27], full: [0.5, 0.16], face: [0.5, 0.3], gen: [0.56, 0.26] };
const FOCUS_FILE = 'cutins/focus.json';
const POP_MIN = 0.12;                 // 표본의 이만큼이 비치면 오려 낸 그림
const byPath = new Map();             // 경로 → Promise<rec|null>.  rec = { el, ghost, pop, src, path, focus }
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
  if (!heroId) return out;
  if (specialId) add(`cutins/${specialId}.webp`, 'special', false);
  if (ultimate) add(`cutins/${heroId}_ult.webp`, 'ult', false);
  add(`cutins/${heroId}.webp`, 'hero', true);
  add(`portraits/${heroId}_full.webp`, 'full', false);
  add(`portraits/${heroId}.webp`, 'face', true);
  return out;
}

/** 그림에 비치는 곳이 넉넉한가 (오려 낸 영웅인가) — 16 × 16 으로 줄여 알파를 센다 */
function isCutout(img) {
  try {
    const c = mk('canvas');
    c.width = c.height = 16;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(img, 0, 0, 16, 16);
    const d = g.getImageData(0, 0, 16, 16).data;
    let clear = 0;
    for (let i = 3; i < d.length; i += 4) if (d[i] < 24) clear++;
    return clear / 256 >= POP_MIN;
  } catch { return false; }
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

function loadPath(ctx, path, src, withGhost) {
  if (byPath.has(path)) return byPath.get(path);
  const A = ctx && ctx.assets;
  const job = (async () => {
    if (!A || typeof A.image !== 'function') return null;
    const img = await A.image(path).catch(() => null);
    if (!img) return null;
    const pop = isCutout(img);
    const el = await decoded(img.src, 'ci-f-art');
    const ghost = pop && withGhost ? await decoded(img.src, 'ci-f-art ci-f-ghost') : null;
    const f = (focusMap && Array.isArray(focusMap[path]) && focusMap[path]) || FOCUS[src] || FOCUS.hero;
    return { el, ghost, pop, src, path, focus: f };
  })().then((rec) => { readyPath.set(path, rec); return rec; }, () => { readyPath.set(path, null); return null; });
  byPath.set(path, job);
  return job;
}

/**
 * 경기의 load: 두 팀 영웅의 필살기마다 쓸 그림을 받아 디코딩까지 끝낸다. 없는 영웅은 실루엣을 지금 그려 둔다.
 * opts = { ghost: 먹 그림자 겹을 만들 것인가(품질 mid 부터), teams: [팀0 색, 팀1 색] }
 */
export async function preloadArt(ctx, info, opts = {}) {
  const A = ctx && ctx.assets;
  const ids = [...new Set(((info && info.heroIds) || []).filter(Boolean))];
  if (A && focusMap === null) {
    focusMap = {};
    if (typeof A.has === 'function' && A.has(FOCUS_FILE) === true) { try { focusMap = (await A.json(FOCUS_FILE)) || {}; } catch { focusMap = {}; } }
  }
  const jobs = [];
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
      if (cands.length) jobs.push(chain(cands));
    }
  }
  await Promise.all(jobs);
}

/**
 * 받아 둔 것만으로 바로 고른다 → { el, ghost, pop, src, focus }. 없으면 실루엣 (colors = { primary, secondary }, atk = 영웅의 atkStyle).
 * 같은 그림은 같은 요소다 — 한 번에 한 자리에만 붙는다.
 */
export function artNow(ctx, heroId, specialId, ultimate, colors) {
  for (const c of artCandidates(ctx && ctx.assets, heroId, specialId, ultimate)) {
    const rec = readyPath.get(c.path);
    if (rec) return rec;
  }
  return silhouetteArt(ctx, heroId, colors);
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

/** 무기 붓 그림 (atkStyle 별). 가운데 (0, 0), 반지름 1 의 칸에 그린다 */
const WEAPON = {
  sword(g) {
    stroke(g, -0.78, 0.78, 0.95, -0.95, 0.13, 0.05);                  // 날
    stroke(g, -0.86, 0.5, -0.5, 0.86, 0.09, 0.8);                     // 코등이
    stroke(g, -0.72, 0.72, -1.0, 1.0, 0.1, 0.7);                      // 자루
  },
  heavy(g) {
    stroke(g, -0.95, 0.95, 0.62, -0.62, 0.1, 0.8);                    // 자루
    g.beginPath();                                                    // 초승달 날
    g.moveTo(0.3, -0.98); g.quadraticCurveTo(1.12, -1.0, 0.98, -0.2);
    g.quadraticCurveTo(0.72, -0.56, 0.42, -0.5); g.closePath(); g.fill();
    stroke(g, 0.52, -0.52, 0.86, -0.86, 0.16, 0.3);
  },
  magic(g) {
    for (let i = 0; i < 7; i++) {                                     // 부채 살
      const a = -Math.PI * 0.93 + (i / 6) * Math.PI * 0.86;
      stroke(g, 0, 0.72, Math.cos(a) * 1.02, 0.72 + Math.sin(a) * 1.5, 0.075, 0.5);
    }
    g.beginPath(); g.arc(0, 0.72, 1.12, -Math.PI * 0.95, -Math.PI * 0.05); g.arc(0, 0.72, 0.9, -Math.PI * 0.05, -Math.PI * 0.95, true); g.closePath(); g.fill();
  },
  fist(g) {
    for (let i = 0; i < 9; i++) {                                     // 터지는 획
      const a = (i / 9) * Math.PI * 2 + 0.3;
      stroke(g, Math.cos(a) * 0.42, Math.sin(a) * 0.42, Math.cos(a) * (0.9 + (i % 3) * 0.1), Math.sin(a) * (0.9 + (i % 3) * 0.1), 0.15, 0.05);
    }
    g.beginPath(); g.arc(0, 0, 0.3, 0, Math.PI * 2); g.fill();
  },
  kick(g) {
    g.beginPath();                                                    // 초승달 궤적
    g.arc(0.05, 0.1, 0.98, Math.PI * 0.08, Math.PI * 1.22);
    g.arc(0.28, 0.02, 0.86, Math.PI * 1.16, Math.PI * 0.14, true);
    g.closePath(); g.fill();
    g.beginPath(); g.arc(-0.66, -0.62, 0.2, 0, Math.PI * 2); g.fill();   // 공
  },
};

/** 자리 표시 실루엣 (바탕은 비친다): 금빛 붓 원 + 무기 + 먹빛 윗몸(팀 색 테) + 먹 튐 + 낙관(이름 첫 글자) */
export function drawSilhouette(canvas, hero, colors, atk) {
  const g = canvas.getContext && canvas.getContext('2d');
  if (!g) return;
  const W = canvas.width, H = canvas.height;
  const c1 = (colors && colors.primary) || '#B8862B';
  const c2 = (colors && colors.secondary) || '#22252C';
  const rnd = lcg(hashStr((hero && hero.id) || 'hero'));
  const build = (hero && hero.build) || 'normal';
  const bw = build === 'big' ? 1.14 : build === 'slim' ? 0.88 : 1;
  g.clearRect(0, 0, W, H);
  g.lineJoin = 'round';
  // 금빛 붓 원 (마른 붓: 끝이 갈라진다)
  const cx = W * 0.56, cy = H * 0.4, R = H * 0.4;
  g.strokeStyle = goldGrad(g, cx - R, cy - R, cx + R, cy + R);
  for (let i = 0; i < 9; i++) {
    g.globalAlpha = 0.16 + 0.1 * rnd();
    g.lineWidth = H * (0.008 + 0.02 * rnd());
    g.beginPath();
    g.arc(cx, cy, R * (0.93 + 0.012 * i), -Math.PI * (0.62 + 0.2 * rnd()), Math.PI * (0.92 + 0.3 * rnd()));
    g.stroke();
  }
  g.globalAlpha = 1;
  // 무기
  g.save();
  g.translate(W * 0.5, H * 0.43);
  g.scale(H * 0.4, H * 0.4);
  g.fillStyle = goldGrad(g, -1, -1, 1, 1);
  g.globalAlpha = 0.92;
  (WEAPON[atk] || WEAPON.fist)(g);
  g.restore();
  g.globalAlpha = 1;
  // 윗몸: 앞으로 기운 어깨 + 뻗은 팔
  const body = () => {
    g.beginPath();
    g.moveTo(W * 0.5, H * 0.345);
    g.quadraticCurveTo(W * (0.5 - 0.2 * bw), H * 0.36, W * (0.5 - 0.27 * bw), H * 0.47);    // 왼 어깨
    g.quadraticCurveTo(W * (0.5 - 0.42 * bw), H * 0.55, W * 0.02, H * 0.68);                 // 뻗은 팔
    g.lineTo(W * 0.05, H * 0.79);
    g.quadraticCurveTo(W * (0.5 - 0.3 * bw), H * 0.7, W * (0.5 - 0.2 * bw), H * 0.72);
    g.quadraticCurveTo(W * (0.5 - 0.26 * bw), H * 0.9, W * (0.5 - 0.3 * bw), H * 1.02);
    g.lineTo(W * (0.6 + 0.36 * bw), H * 1.02);
    g.quadraticCurveTo(W * (0.6 + 0.4 * bw), H * 0.62, W * (0.6 + 0.26 * bw), H * 0.44);     // 오른 어깨
    g.quadraticCurveTo(W * (0.6 + 0.16 * bw), H * 0.36, W * 0.64, H * 0.345);
    g.closePath();
  };
  const head = () => { g.beginPath(); g.ellipse(W * 0.565, H * 0.245, H * 0.092 * (build === 'big' ? 1.08 : 1), H * 0.112, -0.12, 0, Math.PI * 2); };
  const ink = g.createLinearGradient(0, H * 0.2, W * 0.4, H);
  ink.addColorStop(0, '#16161E'); ink.addColorStop(0.55, '#08080C'); ink.addColorStop(1, c2);
  g.shadowColor = c1; g.shadowBlur = H * 0.035;
  g.fillStyle = ink;
  body(); g.fill();
  head(); g.fill();
  g.shadowColor = 'transparent'; g.shadowBlur = 0;
  // 팀 색 테 (빛을 받는 쪽)
  g.save();
  body(); g.clip();
  g.strokeStyle = c1; g.lineWidth = H * 0.03; g.globalAlpha = 0.9;
  body(); g.stroke();
  g.restore();
  g.save();
  head(); g.clip();
  g.strokeStyle = c1; g.lineWidth = H * 0.024; g.globalAlpha = 0.9;
  head(); g.stroke();
  g.restore();
  // 머리띠 꼬리 (움직임)
  g.fillStyle = c1;
  stroke(g, W * 0.64, H * 0.2, W * 0.98, H * 0.1, H * 0.03, 0.1);
  stroke(g, W * 0.64, H * 0.23, W * 0.93, H * 0.22, H * 0.022, 0.1);
  // 마른 붓 결: 몸을 가르는 가는 틈
  g.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 26; i++) {
    g.globalAlpha = 0.18 + 0.3 * rnd();
    const y = H * (0.5 + 0.52 * rnd());
    const x = W * (0.05 + 0.75 * rnd());
    g.fillRect(x, y, W * (0.08 + 0.22 * rnd()), Math.max(1, H * 0.003 * (0.5 + rnd())));
  }
  g.globalCompositeOperation = 'source-over';
  g.globalAlpha = 1;
  // 먹 튐 · 금박 조각
  for (let i = 0; i < 22; i++) {
    const a = rnd() * Math.PI * 2, d = R * (0.75 + 0.5 * rnd());
    g.fillStyle = i % 3 === 0 ? GOLD[2] : '#0B0B10';
    g.globalAlpha = 0.5 + 0.5 * rnd();
    g.beginPath(); g.arc(cx + Math.cos(a) * d, cy + Math.sin(a) * d * 0.9, H * (0.003 + 0.009 * rnd()), 0, Math.PI * 2); g.fill();
  }
  g.globalAlpha = 1;
  // 낙관: 붉은 네모 도장에 이름 첫 글자
  const s = H * 0.13;
  g.save();
  g.translate(W * 0.83, H * 0.83);
  g.rotate(0.07);
  g.fillStyle = '#C8201E';
  g.fillRect(-s / 2, -s / 2, s, s);
  g.strokeStyle = 'rgba(255, 240, 210, 0.9)'; g.lineWidth = Math.max(1.5, s * 0.045);
  g.strokeRect(-s * 0.41, -s * 0.41, s * 0.82, s * 0.82);
  g.fillStyle = '#FFF4DC'; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
  g.font = `${Math.round(s * 0.74)}px 'HK Brush', 'HK Title', sans-serif`;
  g.fillText(String((hero && hero.name) || '?').charAt(0), 0, s * 0.27);
  g.restore();
}

function silhouetteArt(ctx, heroId, colors) {
  const key = `${heroId}|${colors ? colors.primary : ''}|${colors ? colors.secondary : ''}`;
  let rec = genCache.get(key);
  if (rec) return rec;
  const look = heroLook(ctx && ctx.data, heroId, colors ? { colors } : null);
  const hero = look.hero ? { ...look.hero, id: heroId } : { id: heroId, name: '?' };
  const low = !!(ctx && ctx.quality && ctx.quality.name === 'low');
  const c = mk('canvas', 'ci-f-art ci-f-gen');
  c.width = low ? 400 : 560;
  c.height = low ? 450 : 630;
  drawSilhouette(c, hero, colors, hero.atkStyle);
  rec = { el: c, ghost: null, pop: true, src: 'gen', path: '', focus: FOCUS.gen };
  if (genCache.size > 24) genCache.clear();
  genCache.set(key, rec);
  return rec;
}

/** 그림이 없는 영웅의 실루엣을 미리 그려 둔다 (컷인이 뜨는 틱에 그리지 않게). teams = [색, 색], heroTeam(heroId) → 0|1 */
export function warmSilhouettes(ctx, heroIds, colorOf) {
  for (const heroId of new Set((heroIds || []).filter(Boolean))) {
    let has = false;
    let sps = null;
    try { sps = ctx.data.heroSpecials(heroId); } catch { sps = null; }
    for (const sp of sps ? Object.values(sps).filter(Boolean) : [null]) {
      const cands = artCandidates(ctx.assets, heroId, sp && sp.id, !!(sp && sp.kind === 'ultimate'));
      if (!cands.some((c) => readyPath.get(c.path))) has = true;
    }
    if (has) silhouetteArt(ctx, heroId, colorOf ? colorOf(heroId) : null);
  }
}

// ── 붓 자국 · 금박 무늬 (한 번 그려 CSS 변수로 쓴다) ─────────────────────────

/** 마른 붓으로 그은 한 획: 흰색(마스크용). 왼쪽에서 시작해 오른쪽 끝이 갈라진다 */
function inkStroke(w, h, seed) {
  const c = mk('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  const rnd = lcg(seed);
  g.fillStyle = '#fff';
  const N = Math.round(h * 0.9);
  for (let i = 0; i < N; i++) {
    const y = (i + 0.5) * (h / N);
    const edge = Math.abs(y / h - 0.5) * 2;                 // 0 가운데 … 1 가장자리
    const dry = edge * edge;
    const x0 = w * (0.005 + 0.05 * dry * rnd());
    const x1 = w * (1 - (0.01 + 0.22 * dry * rnd() + 0.05 * rnd() * rnd()));
    g.globalAlpha = 1 - 0.55 * dry * rnd();
    g.fillRect(x0, y - 0.6, x1 - x0, h / N + 1.2);
    if (rnd() < 0.3 + 0.5 * dry) {                          // 갈라진 틈
      g.globalCompositeOperation = 'destination-out';
      g.globalAlpha = 0.5 + 0.5 * rnd();
      const gx = w * (0.15 + 0.8 * rnd());
      g.fillRect(gx, y - 0.4, w * (0.03 + 0.2 * rnd() * (0.3 + dry)), h / N + 0.8);
      g.globalCompositeOperation = 'source-over';
    }
  }
  g.globalAlpha = 1;
  return c;
}

/** 흩날린 금박 조각 (가로로 이어 붙는다) */
function goldFlecks(w, h, seed) {
  const c = mk('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  const rnd = lcg(seed);
  for (let i = 0; i < 90; i++) {
    const x = rnd() * w, y0 = rnd();
    const y = (y0 < 0.5 ? y0 * y0 * 2 : 1 - (1 - y0) * (1 - y0) * 2) * h;      // 위아래 가장자리에 몰린다
    const s = 1.5 + rnd() * rnd() * 11;
    g.fillStyle = GOLD[1 + Math.floor(rnd() * 3)];
    g.globalAlpha = 0.35 + 0.65 * rnd();
    for (const ox of [0, -w, w]) {
      g.save();
      g.translate(x + ox, y);
      g.rotate(rnd() * Math.PI);
      g.beginPath();
      g.moveTo(-s, -s * 0.6); g.lineTo(s * 0.7, -s); g.lineTo(s, s * 0.5); g.lineTo(-s * 0.5, s * 0.9);
      g.closePath(); g.fill();
      g.restore();
    }
  }
  return c;
}

/** → { ink, fleck } CSS url(…) 글자 (data:). 한 번만 그린다 */
export function textures() {
  if (texCache) return texCache;
  const url = (c) => { try { return `url("${c.toDataURL('image/png')}")`; } catch { return 'none'; } };
  texCache = { ink: url(inkStroke(768, 96, 7)), fleck: url(goldFlecks(384, 128, 11)) };
  return texCache;
}
