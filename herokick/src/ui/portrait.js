// src/ui/portrait.js — 그려 낸 초상과 영웅의 색 묶음 (ARCHITECTURE 13.4절). 담당 ui.
//# allFunctionsCalledOnLoad
// 그림 파일(portraits/<id>.webp)이 없거나 아직 오지 않았을 때 HUD 와 컷인의 작은 칸에 그린다: 팀 색 대각선 배경 · 원소 색 테두리 · 이름 첫 글자 ·
// 체형별 어깨 실루엣 · 역할 띠. 같은 영웅은 언제나 같은 그림이다(무작위 없음 — 이름에서 얻은 해시만 쓴다). 만든 선수(ext)는 사진관(ctx.portraits)이 덧그린다.

const KINDS = ['shot', 'dribble', 'defense', 'save', 'ultimate'];

function hashStr(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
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

/** canvas 에 영웅의 초상을 그린다. 같은 영웅은 언제나 같은 그림 */
export function drawPortrait(canvas, hero, team, elementColor) {
  const g = canvas.getContext('2d');
  if (!g) return;
  const W = canvas.width, H = canvas.height;
  const c1 = (team && team.colors && team.colors.primary) || '#555A66';
  const c2 = (team && team.colors && team.colors.secondary) || '#22252C';
  const grad = g.createLinearGradient(0, 0, W, H);
  grad.addColorStop(0, c1);
  grad.addColorStop(1, c2);
  g.fillStyle = grad;
  g.fillRect(0, 0, W, H);
  // 체형별 어깨 실루엣 (둥근 사다리꼴 + 머리 원)
  const build = (hero && hero.build) || 'normal';
  const sw = build === 'big' ? 0.86 : build === 'slim' ? 0.62 : 0.74;
  g.fillStyle = 'rgba(0,0,0,0.28)';
  g.beginPath();
  const top = H * 0.7, bot = H * 1.02;
  g.moveTo(W * (0.5 - sw * 0.32), top);
  g.lineTo(W * (0.5 + sw * 0.32), top);
  g.quadraticCurveTo(W * (0.5 + sw * 0.5), top + H * 0.04, W * (0.5 + sw * 0.55), bot);
  g.lineTo(W * (0.5 - sw * 0.55), bot);
  g.quadraticCurveTo(W * (0.5 - sw * 0.5), top + H * 0.04, W * (0.5 - sw * 0.32), top);
  g.fill();
  g.beginPath();
  g.arc(W * 0.5, H * 0.56, W * (build === 'big' ? 0.17 : 0.15), 0, Math.PI * 2);
  g.fill();
  // 가운데 이름 첫 글자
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
  // 아래 띠: 역할 약자 (role 이 빈 글자면 띠를 그리지 않는다 — HUD 의 작은 초상은 글자가 읽히지 않을 만큼 작다)
  if (hero && hero.role) {
    g.fillStyle = 'rgba(0,0,0,0.55)';
    g.fillRect(0, H * 0.8, W, H * 0.2);
    g.fillStyle = '#FFFFFF';
    g.font = `${Math.round(H * 0.15)}px 'HK UI', sans-serif`;
    g.fillText(hero.role, W * 0.5, H * 0.905);
  }
  // 원소 색 테두리 (그 영웅의 첫 필살기 원소)
  g.strokeStyle = elementColor || '#FFFFFF';
  g.lineWidth = Math.max(2, W * 0.06);
  g.strokeRect(g.lineWidth / 2, g.lineWidth / 2, W - g.lineWidth, H - g.lineWidth);
  // 같은 영웅이면 같은 결: 이름에서 얻은 사선 무늬 하나
  const h = hashStr((hero && hero.id) || name);
  g.strokeStyle = 'rgba(255,255,255,0.12)';
  g.lineWidth = W * 0.03;
  g.beginPath();
  const off = (h % 100) / 100;
  g.moveTo(W * off, 0);
  g.lineTo(W * (off - 0.6), H);
  g.stroke();
}

/** 캔버스에 그려 낸 초상 하나 (cutin_gauges.js 가 카드에 쓴다). size 는 CSS px */
export function portraitCanvas(ctx, heroId, size, team) {
  const c = document.createElement('canvas');
  c.className = 'ci-face-canvas';
  c.width = c.height = Math.max(16, Math.round((size || 96) * Math.min(2, typeof devicePixelRatio === 'number' ? devicePixelRatio : 1)));
  const look = heroLook(ctx && ctx.data, heroId, team);
  drawPortrait(c, faceOf(look, heroId), look.team, look.elementColor);
  if (look.hero && look.hero.ext && ctx.portraits) ctx.portraits.paint(c, look.hero, look.team);
  return c;
}
