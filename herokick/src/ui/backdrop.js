// src/ui/backdrop.js — 타이틀 화면의 2D 배경 그림 (three.js 없이 canvas 한 장). 담당 touch-visual.
// 밤 경기장: 조명탑 빛줄기 · 관중석의 팀 색 점 · 원근 잔디(줄무늬 · 하프라인 · 센터 서클) · 양옆의 팀 색 사선 띠(8팀) ·
// 불티 · 가장자리 어둡게. 패널 뒤(가운데)는 글이 읽히게 살짝 어둡게 눌러 둔다.
// 그림은 크기가 바뀔 때만 다시 그린다 (애니메이션 없음 — 타이틀의 1.2 MB · 저사양 예산을 지킨다).
// 나중의 아트 패스가 바꾸기 쉽게 색 · 비율은 BACKDROP 표에 모았다.

/** 그림의 값 (비율은 화면 높이 h · 너비 w 기준) */
export const BACKDROP = Object.freeze({
  sky: ['#0B1226', '#070A14', '#04050A'],
  glow: 'rgba(255, 170, 70, 0.20)',
  horizon: 0.56,             // 관중석 아래 끝 = 잔디 위 끝 (h 비율)
  standTop: 0.30,            // 관중석 위 끝
  turf: ['#1E6B2E', '#17592A'],
  turfFar: '#0E2A16',
  line: 'rgba(240, 244, 255, 0.75)',
  stripes: 9,
  beams: Object.freeze([{ x: 0.08, tilt: 0.34 }, { x: 0.92, tilt: -0.34 }, { x: 0.28, tilt: 0.12 }, { x: 0.72, tilt: -0.12 }]),
  bands: Object.freeze({ width: 0.046, gap: 0.016, slant: 0.3, edge: 0.012, alpha: 0.72, fade: 0.11 }),
  crowdDots: 900,
  embers: 70,
  vignette: 0.72,
  panelShade: 0.42,
  maxPixels: 1600 * 900,     // 캔버스 해상도 한도 (큰 화면 · 고 DPR 에서도 가볍게)
});

/** 팀 색 묶음이 없을 때 (데이터를 아직 못 읽었을 때) 쓰는 8색 */
export const FALLBACK_TEAM_COLORS = Object.freeze([
  { primary: '#E5283C', secondary: '#1C3F94', accent: '#FFFFFF' },
  { primary: '#6647EA', secondary: '#F4F1EA', accent: '#F2B8D0' },
  { primary: '#F5CC14', secondary: '#C8201E', accent: '#1F1A17' },
  { primary: '#2866E8', secondary: '#FFFFFF', accent: '#F2C94C' },
  { primary: '#E83E9C', secondary: '#FFFFFF', accent: '#12224F' },
  { primary: '#B03AE0', secondary: '#F2C230', accent: '#FFFFFF' },
  { primary: '#18C4DC', secondary: '#FFFFFF', accent: '#0B3C8C' },
  { primary: '#F26D1C', secondary: '#1FB5A8', accent: '#F7E08A' },
]);

/** 같은 씨앗 → 같은 그림 */
function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

function hexA(hex, a) {
  const n = parseInt(String(hex).replace('#', ''), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
}

/** 캔버스 g 의 w × h 에 그림 전체를 그린다. colors = [{ primary, secondary, accent }] (8개 권장). 순수 그리기 */
export function paintBackdrop(g, w, h, colors) {
  const B = BACKDROP;
  const teams = colors && colors.length ? colors : FALLBACK_TEAM_COLORS;
  const R = rng(20261218);
  const hy = h * B.horizon, sy = h * B.standTop;

  // 하늘
  let gr = g.createLinearGradient(0, 0, 0, h);
  gr.addColorStop(0, B.sky[0]); gr.addColorStop(0.55, B.sky[1]); gr.addColorStop(1, B.sky[2]);
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
  gr = g.createRadialGradient(w * 0.5, sy, 0, w * 0.5, sy, w * 0.55);
  gr.addColorStop(0, B.glow); gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr; g.fillRect(0, 0, w, h);

  // 관중석 (아래로 넓어지는 그릇) + 팀 색 관중 점
  g.beginPath();
  g.moveTo(-w * 0.05, hy); g.quadraticCurveTo(w * 0.5, sy - h * 0.08, w * 1.05, hy);
  g.lineTo(w * 1.05, hy + 2); g.lineTo(-w * 0.05, hy + 2); g.closePath();
  gr = g.createLinearGradient(0, sy, 0, hy);
  gr.addColorStop(0, '#141a2c'); gr.addColorStop(1, '#0a0d18');
  g.fillStyle = gr; g.fill();
  g.save(); g.clip();
  for (let i = 0; i < B.crowdDots; i++) {
    const x = R() * w, y = sy - h * 0.06 + R() * (hy - sy + h * 0.06);
    const c = teams[Math.floor(R() * teams.length)];
    const pick = R();
    g.fillStyle = hexA(pick < 0.6 ? c.primary : pick < 0.85 ? c.secondary : c.accent, 0.35 + R() * 0.4);
    const s = Math.max(1, h * (0.003 + 0.004 * ((y - sy) / (hy - sy))));
    g.fillRect(x, y, s, s);
  }
  // 관중석의 층 줄
  g.strokeStyle = 'rgba(255,255,255,0.05)'; g.lineWidth = Math.max(1, h * 0.002);
  for (let k = 1; k < 5; k++) {
    const y = sy + ((hy - sy) * k) / 5;
    g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke();
  }
  g.restore();

  // 잔디 (원근 사다리꼴, 줄무늬)
  const farL = w * 0.18, farR = w * 0.82, nearL = -w * 0.6, nearR = w * 1.6;
  const at = (t) => hy + (h - hy) * t * t;            // 원근: 가까울수록 줄 간격이 넓다
  for (let i = 0; i < B.stripes; i++) {
    const t0 = i / B.stripes, t1 = (i + 1) / B.stripes;
    const y0 = at(t0), y1 = at(t1);
    const l0 = farL + (nearL - farL) * ((y0 - hy) / (h - hy)), r0 = farR + (nearR - farR) * ((y0 - hy) / (h - hy));
    const l1 = farL + (nearL - farL) * ((y1 - hy) / (h - hy)), r1 = farR + (nearR - farR) * ((y1 - hy) / (h - hy));
    g.beginPath(); g.moveTo(l0, y0); g.lineTo(r0, y0); g.lineTo(r1, y1); g.lineTo(l1, y1); g.closePath();
    g.fillStyle = B.turf[i % 2]; g.fill();
  }
  gr = g.createLinearGradient(0, hy, 0, hy + (h - hy) * 0.45);
  gr.addColorStop(0, B.turfFar); gr.addColorStop(1, 'rgba(14,42,22,0)');
  g.fillStyle = gr; g.fillRect(0, hy, w, h - hy);
  // 선: 하프라인 · 센터 서클 · 터치라인
  g.strokeStyle = B.line; g.lineWidth = Math.max(1.5, h * 0.004);
  g.beginPath(); g.moveTo(w * 0.5, hy); g.lineTo(w * 0.5, h); g.stroke();
  g.beginPath(); g.ellipse(w * 0.5, hy + (h - hy) * 0.5, w * 0.2, (h - hy) * 0.22, 0, 0, Math.PI * 2); g.stroke();
  g.beginPath(); g.moveTo(farL + w * 0.02, hy + 1); g.lineTo(nearL * 0.35, h); g.moveTo(farR - w * 0.02, hy + 1); g.lineTo(w - nearL * 0.35, h); g.stroke();

  // 조명탑 빛줄기 (더하기 합성)
  g.save();
  g.globalCompositeOperation = 'lighter';
  for (const b of B.beams) {
    const x0 = w * b.x, y0 = h * 0.06;
    const x1 = x0 + w * b.tilt, y1 = hy + (h - hy) * 0.35;
    const spread = w * 0.11;
    gr = g.createLinearGradient(x0, y0, x1, y1);
    gr.addColorStop(0, 'rgba(255, 244, 220, 0.20)'); gr.addColorStop(1, 'rgba(255, 244, 220, 0)');
    g.fillStyle = gr;
    g.beginPath(); g.moveTo(x0 - w * 0.006, y0); g.lineTo(x0 + w * 0.006, y0); g.lineTo(x1 + spread, y1); g.lineTo(x1 - spread, y1); g.closePath(); g.fill();
    gr = g.createRadialGradient(x0, y0, 0, x0, y0, h * 0.05);
    gr.addColorStop(0, 'rgba(255,255,240,0.95)'); gr.addColorStop(0.4, 'rgba(255,236,200,0.35)'); gr.addColorStop(1, 'rgba(255,236,200,0)');
    g.fillStyle = gr; g.fillRect(x0 - h * 0.05, y0 - h * 0.05, h * 0.1, h * 0.1);
  }
  g.restore();

  // 양옆의 팀 색 사선 띠 (왼쪽 4팀 · 오른쪽 4팀) — 격투 게임의 VS 화면 느낌
  const bw = w * B.bands.width, gap = w * B.bands.gap, slant = h * B.bands.slant, edge = Math.max(2, w * B.bands.edge * 0.35);
  const half = Math.ceil(teams.length / 2);
  for (let i = 0; i < teams.length; i++) {
    const left = i < half, k = left ? i : i - half;
    const x = left ? -bw * 0.4 + k * (bw + gap) : w + bw * 0.4 - (k + 1) * (bw + gap);
    const dx = left ? -slant : slant;
    const c = teams[i];
    g.save();
    g.globalAlpha = Math.max(0.2, B.bands.alpha - k * B.bands.fade);
    g.beginPath(); g.moveTo(x + dx * 0.5, -h * 0.02); g.lineTo(x + bw + dx * 0.5, -h * 0.02); g.lineTo(x + bw - dx * 0.5, h * 1.02); g.lineTo(x - dx * 0.5, h * 1.02); g.closePath();
    gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, hexA(c.primary, 0.95)); gr.addColorStop(0.6, hexA(c.primary, 0.7)); gr.addColorStop(1, hexA(c.primary, 0.12));
    g.fillStyle = gr; g.fill();
    g.strokeStyle = hexA(c.secondary, 0.9); g.lineWidth = edge; g.stroke();
    g.restore();
  }

  // 불티
  g.save();
  g.globalCompositeOperation = 'lighter';
  for (let i = 0; i < B.embers; i++) {
    const x = R() * w, y = R() * h * 0.9, r = Math.max(0.8, h * (0.0015 + R() * 0.003));
    g.fillStyle = `rgba(255, ${150 + Math.floor(R() * 80)}, 80, ${0.25 + R() * 0.5})`;
    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  }
  g.restore();

  // 패널 뒤를 눌러 글을 읽히게 · 가장자리 어둡게
  gr = g.createRadialGradient(w * 0.5, h * 0.5, 0, w * 0.5, h * 0.5, Math.min(w, h) * 0.62);
  gr.addColorStop(0, `rgba(4, 6, 12, ${B.panelShade})`); gr.addColorStop(1, 'rgba(4, 6, 12, 0)');
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
  gr = g.createRadialGradient(w * 0.5, h * 0.5, Math.min(w, h) * 0.45, w * 0.5, h * 0.5, Math.hypot(w, h) * 0.62);
  gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, `rgba(0,0,0,${B.vignette})`);
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
}

/** data(ctx.data) → 8팀의 색. 못 읽으면 FALLBACK_TEAM_COLORS */
export function backdropColors(data) {
  try {
    const list = data && typeof data.listTeams === 'function' ? data.listTeams() : null;
    const out = (list || []).map((t) => t && t.colors).filter((c) => c && c.primary);
    return out.length ? out : FALLBACK_TEAM_COLORS;
  } catch { return FALLBACK_TEAM_COLORS; }
}

/**
 * host(화면의 뿌리 요소) 맨 앞에 배경 캔버스를 붙인다 → { canvas, redraw(), dispose() }.
 * 크기가 바뀌면 다시 그리고, 화면이 닫혀 문서에서 빠지면 스스로 관찰을 멈춘다.
 */
export function mountBackdrop(host, colors) {
  if (!host || typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.className = 'ui-backdrop';
  canvas.dataset.hkBackdrop = '1';
  canvas.setAttribute('aria-hidden', 'true');
  host.insertBefore(canvas, host.firstChild);
  let lastKey = '';
  const redraw = () => {
    const cw = canvas.clientWidth || host.clientWidth || 1280, ch = canvas.clientHeight || host.clientHeight || 720;
    const dpr = typeof devicePixelRatio === 'number' ? Math.min(2, devicePixelRatio) : 1;
    const k = Math.min(dpr, Math.sqrt(BACKDROP.maxPixels / Math.max(1, cw * ch)));
    const w = Math.max(16, Math.round(cw * k)), h = Math.max(9, Math.round(ch * k));
    const key = w + 'x' + h;
    if (key === lastKey) return;
    lastKey = key;
    canvas.width = w; canvas.height = h;
    const g = canvas.getContext('2d');
    if (g) paintBackdrop(g, w, h, colors);
  };
  let ro = null, due = 0;
  // 알림 안에서 캔버스의 크기를 바꾸면 배치가 다시 흔들려 브라우저가 'ResizeObserver loop' 알림을 낸다 (터치로 첫 화면을 열 때 두 번) → 다음 프레임에
  const onResize = () => { if (!due) due = requestAnimationFrame(() => { due = 0; if (canvas.isConnected) redraw(); else dispose(); }); };
  if (typeof ResizeObserver === 'function') { ro = new ResizeObserver(onResize); ro.observe(canvas); } else if (typeof window !== 'undefined') window.addEventListener('resize', onResize);
  function dispose() {
    if (ro) { ro.disconnect(); ro = null; } else if (typeof window !== 'undefined') window.removeEventListener('resize', onResize);
  }
  redraw();
  return { canvas, redraw, dispose };
}
