// tools/blender/generic_view/paint.js — assets/chars/generic_uv.json 의 자리에 얼굴 · 머리 · 경기복 · 번호를 그리는 본보기. 게임은 읽지 않는다.
//   paint(g, uv, o)   g = 512×256 캔버스의 2D, uv = generic_uv.json, o = { look: { skin 1–5, hair 0–11, hairCol 0–7, boots 0–5, beard 0–2, band, stubble }, kit: { primary, secondary, accent }, pattern 0–3, number, name, role }
import { SKIN, HAIR, BOOTS } from '../../../src/data/career/look_paint.js';
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const hex = (c) => '#' + c.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
export const mix = (a, b, t) => { const p = rgb(a), q = rgb(b); return hex(p.map((v, i) => v + (q[i] - v) * t)); };
const lum = (h) => { const c = rgb(h); return (0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]) / 255; };
export function paint(g, uv, o) {
  const R = (k) => uv.regions[k].rect, L = uv.landmarks;
  const fill = (k, c) => { g.fillStyle = c; g.fillRect(...R(k)); };
  const grad = (k, stops) => { const [x, y, w, h] = R(k), l = g.createLinearGradient(0, y, 0, y + h); stops.forEach(([t, c]) => l.addColorStop(t, c)); g.fillStyle = l; g.fillRect(x, y, w, h); };
  const clip = (k, fn) => { g.save(); g.beginPath(); g.rect(...R(k)); g.clip(); fn(...R(k)); g.restore(); };
  const soft = (x, y, rx, ry, c, a) => { g.save(); g.translate(x, y); g.scale(rx, ry); const l = g.createRadialGradient(0, 0, 0, 0, 0, 1); const p = rgb(c).join(','); l.addColorStop(0, `rgba(${p},${a})`); l.addColorStop(1, `rgba(${p},0)`); g.fillStyle = l; g.fillRect(-1, -1, 2, 2); g.restore(); };
  const skin = SKIN[o.look.skin], hair = HAIR[o.look.hairCol], dk = mix(skin, '#5a1e10', 0.38), deep = mix(skin, '#2a0c08', 0.62), warm = mix(skin, '#d2452f', 0.34), hi = mix(skin, '#fff1dc', 0.28);
  g.clearRect(0, 0, 512, 256);
  fill('spare', '#808080');
  for (const k of ['face', 'scalp', 'neck', 'ear', 'arm', 'hand', 'leg']) fill(k, skin);
  // face
  clip('face', (X, Y, W, H) => {
    const cx = X + W / 2, [, ey] = L.eye_left, [, my] = L.mouth, [, ny] = L.nose_tip, [, hy] = L.hairline;
    soft(cx, hy + 34, 40, 22, hi, 0.45); soft(cx, ny - 10, 6, 22, hi, 0.5);
    for (const s of [-1, 1]) {
      soft(cx + s * 31, ny + 2, 17, 13, warm, 0.42); soft(cx + s * 25, ey - 5, 17, 9, dk, 0.42); soft(cx + s * 10, ny + 4, 5, 6, dk, 0.45); soft(cx + s * 56, my + 2, 14, 28, dk, 0.22);
      const [ex] = s > 0 ? L.eye_left : L.eye_right, w = L.eye_width / 2, h = L.eye_height / 2;
      g.save(); g.translate(ex, ey); g.scale(s, 1);
      const shape = () => { g.beginPath(); g.moveTo(-w, 1.2); g.quadraticCurveTo(-w * 0.35, -h * 1.45, w * 0.35, -h * 0.95); g.quadraticCurveTo(w * 0.85, -h * 0.5, w, -0.3); g.quadraticCurveTo(w * 0.3, h * 1.25, -w * 0.4, h * 0.95); g.closePath(); };
      shape(); g.fillStyle = '#f3ece4'; g.fill(); g.save(); g.clip();
      g.fillStyle = o.look.iris || '#3a2415'; g.beginPath(); g.arc(-0.4, -0.4, 4.1, 0, 7); g.fill(); g.fillStyle = '#0c0806'; g.beginPath(); g.arc(-0.4, -0.4, 2.2, 0, 7); g.fill();
      g.fillStyle = 'rgba(30,12,8,.4)'; g.fillRect(-w, -h * 1.5, 2 * w, 2.4); g.fillStyle = '#fff'; g.fillRect(0.2, -2.6, 1.7, 1.7); g.restore();
      g.lineCap = 'round'; g.strokeStyle = mix(hair, '#140a08', 0.75); g.lineWidth = 1.9; g.beginPath(); g.moveTo(-w, 1.2); g.quadraticCurveTo(-w * 0.35, -h * 1.45, w * 0.35, -h * 0.95); g.quadraticCurveTo(w * 0.85, -h * 0.5, w + 1, -0.6); g.stroke();
      g.strokeStyle = deep; g.globalAlpha = 0.45; g.lineWidth = 0.9; g.beginPath(); g.moveTo(-w * 0.6, h * 1.0); g.quadraticCurveTo(w * 0.3, h * 1.5, w, 0.6); g.stroke(); g.beginPath(); g.moveTo(-w * 0.8, -h * 1.0); g.quadraticCurveTo(0, -h * 2.3, w, -h * 1.0); g.stroke(); g.restore();
      const [bx, by] = s > 0 ? L.brow_left : L.brow_right; g.save(); g.translate(bx, by); g.scale(s, 1); g.fillStyle = mix(hair, '#1a0f0a', lum(hair) > 0.5 ? 0.35 : 0.15); g.globalAlpha = 0.92; g.beginPath(); g.moveTo(-12.5, 2.6); g.quadraticCurveTo(-3, -2.6, 6, -2.6); g.lineTo(13, 1.6); g.quadraticCurveTo(4, 0.6, -12, 5.6); g.closePath(); g.fill(); g.restore();
      const [nx, nyy] = s > 0 ? L.nostril_left : L.nostril_right; soft(nx, nyy, 3.6, 2.2, deep, 0.85);
    }
    const mw = L.mouth_width / 2, lip = mix(skin, '#a03028', 0.42);
    g.fillStyle = lip; g.beginPath(); g.moveTo(cx - mw, my); g.quadraticCurveTo(cx - 5, my - 4.6, cx, my - 3); g.quadraticCurveTo(cx + 5, my - 4.6, cx + mw, my); g.quadraticCurveTo(cx, my + 8.6, cx - mw, my); g.fill();
    g.strokeStyle = mix(lip, '#2a0808', 0.65); g.lineWidth = 1.4; g.beginPath(); g.moveTo(cx - mw - 1, my - 0.4); g.quadraticCurveTo(cx - 4, my + 1.4, cx, my + 0.4); g.quadraticCurveTo(cx + 4, my + 1.4, cx + mw + 1, my - 0.4); g.stroke();
    soft(cx, my + 4, 7, 2, '#ffffff', 0.16); soft(cx, my + 10, 13, 3.4, dk, 0.5); soft(cx, Y + H, 60, 12, dk, 0.5);
    if (o.look.stubble) soft(cx, my + 8, 46, 24, hair, 0.24);
    if (o.look.beard === 1) { g.save(); g.globalCompositeOperation = 'source-over'; for (const [x, y, r] of [[-15, -6, 9], [15, -6, 9], [0, -13, 13], [-14, 7, 9], [14, 7, 9], [0, 13, 13]]) soft(cx + x, my + y, r, 7, mix(hair, skin, 0.25), 0.8); g.restore(); }
  });
  clip('ear', (x, y, w, h) => { soft(x + w * 0.45, y + h * 0.35, 7, 9, dk, 0.8); });
  grad('neck', [[0, dk], [0.45, mix(skin, dk, 0.35)], [1, mix(skin, dk, 0.5)]]);
  grad('arm', [[0, mix(skin, dk, 0.3)], [0.4, skin], [0.72, mix(skin, hi, 0.4)], [1, skin]]); grad('leg', [[0, mix(skin, dk, 0.4)], [0.4, skin], [0.56, mix(skin, warm, 0.35)], [0.7, skin], [1, mix(skin, dk, 0.35)]]);
  clip('hand', (x, y, w, h) => {
    for (let i = 1; i < 4; i++) { g.strokeStyle = deep; g.globalAlpha = 0.55; g.lineWidth = 1.1; for (const b of [0.02, 0.52]) { const px = x + 2 + (b + 0.46 * i / 4) * (w - 4); g.beginPath(); g.moveTo(px, y + h * 0.52); g.lineTo(px, y + h); g.stroke(); } }
    g.globalAlpha = 1; for (let i = 0; i < 4; i++) soft(x + 2 + (0.02 + 0.46 * (i + 0.5) / 4) * (w - 4), y + h * 0.48, 4, 3, warm, 0.35);
  });
  // hair
  for (const k of ['hair', 'lock', 'beard']) {
    grad(k, [[0, mix(hair, '#ffffff', 0.10)], [0.35, hair], [1, mix(hair, '#000000', k === 'lock' ? 0.12 : 0.32)]]);
    clip(k, (x, y, w, h) => { for (let i = 0; i < w / 2; i++) { const s = ((i * 37) % 17) / 17; g.fillStyle = s > 0.5 ? mix(hair, '#ffffff', 0.13) : mix(hair, '#000000', 0.28); g.globalAlpha = 0.18 + 0.22 * ((i * 53 % 11) / 11); g.fillRect(x + i * 2, y, 1 + (i % 2), h); } });
  }
  if (o.look.hair === 1) fill('hair', mix(skin, hair, 0.55));
  fill('tie', o.accent2 || '#c9372c'); fill('headband', '#f2f2f2');
  // kit
  const gk = o.role === 'GK', K = gk ? { primary: o.kit.secondary, secondary: o.kit.primary, accent: o.kit.accent } : o.kit, P = K.primary, S2 = K.secondary, A = K.accent, pat = gk ? 0 : o.pattern | 0;
  const cloth = (k) => { fill(k, P); clip(k, (x, y, w, h) => {
    g.fillStyle = S2; if (pat === 1) for (let i = -3; i <= 3; i++) g.fillRect(x + w / 2 + i * 26 - 6.5, y, 13, h);
    if (pat === 2) for (let i = 0; i < 6; i++) g.fillRect(x, y + 20 + i * 28, w, 14);
    if (pat === 3) { g.beginPath(); const f = k === 'shirt_back' ? -1 : 1; g.moveTo(x + w / 2 - f * w * 0.42, y); g.lineTo(x + w / 2 - f * w * 0.16, y); g.lineTo(x + w / 2 + f * w * 0.5, y + h * 0.86); g.lineTo(x + w / 2 + f * w * 0.5, y + h * 1.1); g.lineTo(x + w / 2 + f * w * 0.42, y + h * 1.1); g.closePath(); g.fill(); }
    g.fillStyle = A; g.fillRect(x, y + h - 5, w, 2.5);
    soft(x + 8, y + h * 0.5, 10, 60, '#000000', 0.18); soft(x + w - 8, y + h * 0.5, 10, 60, '#000000', 0.18); soft(x + w / 2, y + h * 0.3, 46, 30, '#ffffff', 0.10);
    g.strokeStyle = 'rgba(0,0,0,.16)'; g.lineWidth = 2; for (const [a, b, c, d] of [[8, 128, 34, 118], [w - 8, 122, w - 36, 114], [10, 104, 26, 108], [w - 10, 100, w - 24, 105]]) { g.beginPath(); g.moveTo(x + a, y + b); g.quadraticCurveTo(x + (a + c) / 2, y + Math.max(b, d) + 3, x + c, y + d); g.stroke(); }
  }); };
  cloth('shirt_front'); cloth('shirt_back');
  const ink = (() => { const c = [A, S2, '#ffffff', '#16181d']; const d = (q) => { const a = rgb(q), b = rgb(P); return Math.hypot(...a.map((v, i) => v - b[i])); }; return c.find((q) => d(q) > 170) || (lum(P) > 0.5 ? '#16181d' : '#ffffff'); })();
  const text = (box, s, sz) => { const [x, y, w, h] = box; g.save(); g.font = `900 ${sz || h * 1.18}px "Noto Sans KR", Arial Black, Arial, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; const m = g.measureText(s).width, k = Math.min(1, w / m); g.translate(x + w / 2, y + h / 2 + 1); g.scale(k, 1); g.lineJoin = 'round'; g.lineWidth = h > 20 ? 5 : 2.4; g.strokeStyle = lum(ink) > 0.5 ? mix(P, '#000000', 0.45) : mix(P, '#ffffff', 0.6); g.strokeText(s, 0, 0); g.fillStyle = ink; g.fillText(s, 0, 0); g.restore(); };
  if (o.number) { text(uv.areas.number_back, String(o.number)); text(uv.areas.number_front, String(o.number)); }
  if (o.name) text(uv.areas.name_back, o.name);
  { const [x, y, w, h] = uv.areas.crest_front; g.fillStyle = A; g.beginPath(); g.moveTo(x, y); g.lineTo(x + w, y); g.lineTo(x + w, y + h * 0.55); g.quadraticCurveTo(x + w * 0.9, y + h * 0.9, x + w / 2, y + h); g.quadraticCurveTo(x + w * 0.1, y + h * 0.9, x, y + h * 0.55); g.fill(); g.strokeStyle = mix(P, '#000000', 0.5); g.lineWidth = 1; g.stroke(); }
  fill('sleeve', P); clip('sleeve', (x, y, w, h) => { if (pat === 2) { g.fillStyle = S2; g.fillRect(x, y + 14, w, 12); } g.fillStyle = A; g.fillRect(x, y + h - 8, w, 5); });
  if (gk) { fill('arm', P); clip('arm', (x, y, w, h) => { g.fillStyle = mix(P, '#000000', 0.16); g.fillRect(x + w * 0.42, y, w * 0.18, h); g.fillStyle = A; g.fillRect(x, y + h - 7, w, 7); }); }
  fill('collar', A); fill('lining', mix(P, '#000000', 0.55));
  fill('shorts', S2); clip('shorts', (x, y, w, h) => { g.fillStyle = A; g.fillRect(x + w * 0.47, y, 6, h); g.fillRect(x, y + h - 4, w, 2.5); soft(x + 6, y + 30, 14, 22, '#000000', 0.14); });
  fill('sock', P); clip('sock', (x, y, w, h) => { g.fillStyle = A; g.fillRect(x, y + 5, w, 6); g.fillStyle = S2; g.fillRect(x, y + 14, w, 3); g.strokeStyle = 'rgba(0,0,0,.14)'; g.lineWidth = 1; for (let i = 0; i < w; i += 5) { g.beginPath(); g.moveTo(x + i, y + h * 0.84); g.lineTo(x + i, y + h); g.stroke(); } });
  const B = BOOTS[o.look.boots], bd = lum(B) > 0.5 ? mix(B, '#1a1a22', 0.75) : mix(B, '#ffffff', 0.8);
  fill('boot', B); clip('boot', (x, y, w, h) => {
    const m = y + h / 2; g.fillStyle = mix(B, '#000000', 0.25); g.fillRect(x, y, 14, h); g.fillStyle = mix(B, '#ffffff', 0.12); g.fillRect(x + w * 0.72, y, w * 0.3, h);
    g.fillStyle = mix(B, '#000000', 0.35); g.fillRect(x + w * 0.36, m - 6, w * 0.33, 12); g.strokeStyle = bd; g.lineWidth = 2; for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(x + w * (0.385 + i * 0.055), m - 6); g.lineTo(x + w * (0.385 + i * 0.055), m + 6); g.stroke(); }
    for (const s of [-1, 1]) { g.fillStyle = bd; g.beginPath(); g.moveTo(x + w * 0.30, m + s * 27); g.lineTo(x + w * 0.37, m + s * 27); g.lineTo(x + w * 0.56, m + s * 12); g.lineTo(x + w * 0.52, m + s * 12); g.fill(); g.fillStyle = mix(bd, '#888888', 0.25); g.fillRect(x, m + s * 32 - (s > 0 ? 7 : 0), w, 7); }
  });
  fill('sole', mix(bd, '#888888', 0.3)); fill('glove', '#f4f4f0');
  clip('glove', (x, y, w, h) => { g.fillStyle = A; g.fillRect(x, y, w, h * 0.2); g.fillStyle = mix('#f4f4f0', K.secondary, 0.75); g.fillRect(x, y + h * 0.3, w * 0.5, h * 0.24); g.fillStyle = '#c9ccd2'; g.fillRect(x + w * 0.5, y + h * 0.24, w * 0.5, h); g.strokeStyle = 'rgba(20,20,30,.55)'; g.lineWidth = 1.5; for (const b of [0.02, 0.52]) for (let i = 1; i < 4; i++) { const px = x + 2 + (b + 0.46 * i / 4) * (w - 4); g.beginPath(); g.moveTo(px, y + h * 0.56); g.lineTo(px, y + h); g.stroke(); } });
}
