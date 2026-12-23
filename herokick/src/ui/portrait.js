// src/ui/portrait.js — 초상과 컷인 그림 (ARCHITECTURE 13.4절). 담당 ui.
// 그림 파일(portraits/<id>.webp · cutins/<id>.webp · cutins/<id>_ult.webp)이 있으면 그것을, 없으면 캔버스에 그려 낸다.
// 그려 낸 그림은 모두 같은 규칙: 팀 색 대각선 배경 · 원소 색 테두리 · 이름 첫 글자 · 체형별 어깨 실루엣 · 역할 띠.
// 같은 영웅은 언제나 같은 그림이다(무작위 없음 — 이름에서 얻은 해시만 쓴다). 컷인의 글자(기술 이름 · 대사)는 DOM 이 맡고
// 그림에는 넣지 않는다 (cutin.js · css/cutin.css). 나중의 고품질 단계는 파일만 넣으면 이 차례가 그것을 먼저 쓴다.

const ROLE_SHORT = { GK: 'GK', DF: 'DF', MF: 'MF', FW: 'FW' };
const KINDS = ['shot', 'dribble', 'defense', 'save', 'ultimate'];
const imgCache = new Map();          // 'portraits/<id>.webp' → Promise<Image|null>
const imgReady = new Map();          // 받아 둔 것만: path → Image|null (컷인이 뜨는 틱에 기다리지 않고 고른다)

function hashStr(s) {
  let h = 2166136261;
  const str = String(s || '');
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

function mk(tag, cls, parent) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (parent) parent.appendChild(e);
  return e;
}

/** 영웅 id 또는 정의 → 캐시 열쇠 · 그릴 객체 */
export const idOf = (who) => (who && who.id) || who;
export const faceOf = (look, who) => (look.hero ? { ...look.hero, id: idOf(who) } : { id: idOf(who), name: '?' });

/** 영웅 · 팀 · 원소 색 묶음 (데이터가 없으면 빈 값). team 을 주면 그 색을 쓴다(드림팀은 소속이 아니라 뛰는 팀의 색) */
export function heroLook(data, heroId, team) {
  let hero = null, tm = team || null, element = null, elementColor = null;
  try { hero = data && data.getHero ? data.getHero(heroId) : null; } catch { hero = null; }
  if (!tm && hero && data && data.resolveTeam) { try { tm = data.resolveTeam(hero.team); } catch { tm = null; } }
  try {
    const sps = (data && data.heroSpecials && data.heroSpecials(heroId)) || {};
    const sp = KINDS.map((k) => sps[k]).find(Boolean) || null;
    if (sp && sp.element) { element = sp.element; elementColor = data.elementInfo(sp.element).primary; }
  } catch { elementColor = null; }
  return { hero, team: tm, element, elementColor };
}

function teamColors(team) {
  const c = team && team.colors;
  return { c1: (c && c.primary) || '#555A66', c2: (c && c.secondary) || '#22252C' };
}

/** 체형별 어깨 실루엣 (둥근 사다리꼴 + 머리 원). cx · base 는 그림의 가운데 · 바닥, s 는 크기 */
function silhouette(g, hero, cx, base, s, fill) {
  const build = (hero && hero.build) || 'normal';
  const sw = build === 'big' ? 0.86 : build === 'slim' ? 0.62 : 0.74;
  g.fillStyle = fill;
  g.beginPath();
  const top = base - s * 0.32;
  g.moveTo(cx - s * sw * 0.32, top);
  g.lineTo(cx + s * sw * 0.32, top);
  g.quadraticCurveTo(cx + s * sw * 0.5, top + s * 0.04, cx + s * sw * 0.55, base);
  g.lineTo(cx - s * sw * 0.55, base);
  g.quadraticCurveTo(cx - s * sw * 0.5, top + s * 0.04, cx - s * sw * 0.32, top);
  g.fill();
  g.beginPath();
  g.arc(cx, base - s * 0.46, s * (build === 'big' ? 0.17 : 0.15), 0, Math.PI * 2);
  g.fill();
}

/** 그려 낸 초상 (13.4절). hero = { id, name, role, build }, team = { colors } */
export function drawPortrait(canvas, hero, team, elementColor) {
  const g = canvas.getContext && canvas.getContext('2d');
  if (!g) return;
  const W = canvas.width, H = canvas.height;
  const { c1, c2 } = teamColors(team);
  const grad = g.createLinearGradient(0, 0, W, H);
  grad.addColorStop(0, c1);
  grad.addColorStop(1, c2);
  g.fillStyle = grad;
  g.fillRect(0, 0, W, H);
  silhouette(g, hero, W * 0.5, H * 1.02, H, 'rgba(0,0,0,0.28)');
  const name = (hero && hero.name) || '?';
  g.fillStyle = '#FFFFFF';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = `${Math.round(H * 0.55)}px 'HK Title', sans-serif`;
  g.shadowColor = 'rgba(0,0,0,0.45)';
  g.shadowBlur = H * 0.04;
  g.shadowOffsetY = H * 0.02;
  g.fillText(name.charAt(0), W * 0.5, H * 0.44);
  g.shadowColor = 'transparent';
  g.fillStyle = 'rgba(0,0,0,0.55)';
  g.fillRect(0, H * 0.8, W, H * 0.2);
  g.fillStyle = '#FFFFFF';
  g.font = `${Math.round(H * 0.15)}px 'HK UI', sans-serif`;
  g.fillText(ROLE_SHORT[hero && hero.role] || '', W * 0.5, H * 0.905);
  g.strokeStyle = elementColor || '#FFFFFF';
  g.lineWidth = Math.max(2, W * 0.06);
  g.strokeRect(g.lineWidth / 2, g.lineWidth / 2, W - g.lineWidth, H - g.lineWidth);
  const h = hashStr((hero && hero.id) || name);
  g.strokeStyle = 'rgba(255,255,255,0.12)';
  g.lineWidth = W * 0.03;
  g.beginPath();
  const off = (h % 100) / 100;
  g.moveTo(W * off, 0);
  g.lineTo(W * (off - 0.6), H);
  g.stroke();
}

/**
 * 그려 낸 컷인 (13.4절): 원소 색 방사형 속도선 배경 + 오른쪽에 초상과 같은 실루엣을 크게 + 큰 첫 글자. 왼쪽은 기술 이름 자리(비움).
 * special = { element, fx:{color,color2} } (색은 fx.color 가 먼저). 그림에 글자는 첫 글자 하나뿐이다.
 */
export function drawCutin(canvas, hero, team, special, elementInfo) {
  const g = canvas.getContext && canvas.getContext('2d');
  if (!g) return;
  const W = canvas.width, H = canvas.height;
  const { c1: t1, c2: t2 } = teamColors(team);
  const fx = (special && special.fx) || {};
  const e1 = fx.color || (elementInfo && elementInfo.primary) || '#FFFFFF';
  const e2 = fx.color2 || (elementInfo && elementInfo.secondary) || t1;
  const bg = g.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#0B0C12');
  bg.addColorStop(0.55, t2);
  bg.addColorStop(1, t1);
  g.fillStyle = bg;
  g.fillRect(0, 0, W, H);
  // 방사형 속도선: 오른쪽 1/3 의 얼굴 자리에서 퍼진다. 줄의 각 · 굵기는 영웅 해시로 고정
  const cx = W * 0.72, cy = H * 0.45;
  const seed = hashStr((hero && hero.id) || '');
  const N = 56;
  for (let i = 0; i < N; i++) {
    const r = ((seed >>> (i % 24)) & 7) / 7;
    const a = (i / N) * Math.PI * 2 + r * 0.05;
    const w = 0.012 + 0.03 * r;
    g.fillStyle = i % 3 === 0 ? e2 : e1;
    g.globalAlpha = 0.18 + 0.32 * r;
    g.beginPath();
    g.moveTo(cx + Math.cos(a) * H * 0.18, cy + Math.sin(a) * H * 0.18);
    g.lineTo(cx + Math.cos(a - w) * W * 1.2, cy + Math.sin(a - w) * W * 1.2);
    g.lineTo(cx + Math.cos(a + w) * W * 1.2, cy + Math.sin(a + w) * W * 1.2);
    g.closePath();
    g.fill();
  }
  g.globalAlpha = 1;
  const glow = g.createRadialGradient(cx, cy, 0, cx, cy, H * 0.6);
  glow.addColorStop(0, 'rgba(255,255,255,0.55)');
  glow.addColorStop(0.35, e1);
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  g.globalAlpha = 0.55;
  g.fillStyle = glow;
  g.fillRect(0, 0, W, H);
  g.globalAlpha = 1;
  // 실루엣 + 첫 글자
  silhouette(g, hero, cx, H * 1.04, H * 1.05, 'rgba(6,6,10,0.82)');
  const name = (hero && hero.name) || '?';
  g.fillStyle = '#FFFFFF';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = `${Math.round(H * 0.34)}px 'HK Title', sans-serif`;
  g.shadowColor = e1;
  g.shadowBlur = H * 0.05;
  g.fillText(name.charAt(0), cx, H * 0.5);
  g.shadowColor = 'transparent';
  // 왼쪽 글자 자리를 어둡게 (DOM 글자가 읽히게)
  const left = g.createLinearGradient(0, 0, W * 0.6, 0);
  left.addColorStop(0, 'rgba(0,0,0,0.65)');
  left.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = left;
  g.fillRect(0, 0, W * 0.6, H);
}

function loadImage(ctx, path) {
  if (!ctx || !ctx.assets || typeof ctx.assets.image !== 'function') return Promise.resolve(null);
  if (!imgCache.has(path)) {
    imgCache.set(path, ctx.assets.image(path).catch(() => null).then((img) => { imgReady.set(path, img || null); return img || null; }));
  }
  return imgCache.get(path);
}

/** 컷인 그림 고르기의 차례 (13.4절) */
function cutinPaths(heroId, ultimate) {
  const paths = [];
  if (typeof heroId !== 'string') return paths;
  if (ultimate) paths.push(`cutins/${heroId}_ult.webp`);
  paths.push(`cutins/${heroId}.webp`, `portraits/${heroId}.webp`);
  return paths;
}

function artFrom(img, path) {
  const im = mk('img', path.startsWith('portraits/') ? 'ci-art ci-art-portrait' : 'ci-art');
  im.alt = '';
  im.src = img.src;
  return { el: im, generated: false };
}

function generatedArt(ctx, heroId, ultimate, special, team) {
  const c = mk('canvas', 'ci-art ci-art-gen');
  c.width = ultimate ? 1280 : 960;
  c.height = ultimate ? 720 : 360;
  const look = heroLook(ctx && ctx.data, heroId, team);
  let info = null;
  try { info = special && ctx.data.elementInfo(special.element); } catch { info = null; }
  drawCutin(c, faceOf(look, heroId), look.team, special, info);
  return { el: c, generated: true };
}

/** 받아 둔 그림만으로 바로 고른다 (컷인이 뜨는 틱 — 기다리지 않는다). 아직 안 받은 그림은 그려 낸 것 */
export function cutinImageNow(ctx, heroId, ultimate, special, team) {
  for (const p of cutinPaths(heroId, ultimate)) {
    const img = imgReady.get(p);
    if (img) return artFrom(img, p);
  }
  return generatedArt(ctx, heroId, ultimate, special, team);
}

function pxOf(size) {
  const dpr = typeof devicePixelRatio === 'number' ? devicePixelRatio : 1;
  return Math.max(16, Math.round((size || 96) * Math.min(2, dpr)));
}

/** → div.ui-portrait (정사각). 그림 파일이 오면 그려 낸 캔버스를 그것으로 갈아 끼운다 */
export function portraitEl(ctx, heroId, size, team, role) {
  const box = mk('div', 'ui-portrait');
  box.style.setProperty('--ui-size', String(size || 64));
  const c = mk('canvas', 'ui-portrait-canvas', box);
  c.width = c.height = pxOf(size);
  const look = heroLook(ctx && ctx.data, heroId, team);
  // role: 띠의 역할을 칸의 역할로 (드림팀에서 MF 영웅을 FW 칸에 넣으면 FW). 없으면 영웅의 본래 역할
  const hero = faceOf(look, heroId);
  if (role) hero.role = role;
  drawPortrait(c, hero, look.team, look.elementColor);
  if (hero.ext && ctx.portraits) ctx.portraits.paint(c, look.hero, look.team);
  if (typeof heroId !== 'string') return box;
  loadImage(ctx, `portraits/${heroId}.webp`).then((img) => {
    if (!img) return;
    const im = mk('img', 'ui-portrait-img');
    im.alt = '';
    im.src = img.src;
    c.replaceWith(im);
  });
  return box;
}

/** 캔버스에 그려 낸 초상 하나 (cutin.js 가 카드에 쓴다) */
export function portraitCanvas(ctx, heroId, size, team) {
  const c = mk('canvas', 'ci-face-canvas');
  c.width = c.height = pxOf(size);
  const look = heroLook(ctx && ctx.data, heroId, team);
  drawPortrait(c, faceOf(look, heroId), look.team, look.elementColor);
  if (look.hero && look.hero.ext && ctx.portraits) ctx.portraits.paint(c, look.hero, look.team);
  return c;
}

/**
 * → { el, generated }. 궁극기는 cutins/<id>_ult.webp → 일반 컷인의 차례. 일반: cutins/<id>.webp → portraits/<id>.webp(크게) → drawCutin.
 * special · team 은 그려 낼 때의 색. 그림을 받으면 같은 heroId 로 캐시된 Image 를 쓴다.
 */
export async function cutinImage(ctx, heroId, ultimate, special, team) {
  for (const p of cutinPaths(heroId, ultimate)) {
    const img = await loadImage(ctx, p);
    if (img) return artFrom(img, p);
  }
  return generatedArt(ctx, heroId, ultimate, special, team);
}

/** 경기의 load(info): 열 명의 초상과 컷인 그림을 미리 받아 둔다(디코딩까지 — assets.image 가 decode 를 기다린다) */
export async function preloadPortraits(ctx, heroIds, withUltimate = true) {
  const ids = [...new Set((heroIds || []).filter(Boolean))];
  const jobs = [];
  for (const id of ids) {
    jobs.push(loadImage(ctx, `portraits/${id}.webp`), loadImage(ctx, `cutins/${id}.webp`));
    if (withUltimate) jobs.push(loadImage(ctx, `cutins/${id}_ult.webp`));
  }
  await Promise.all(jobs);
}
