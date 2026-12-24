// v2 interface - the map (docs/v2/UI_API.md 10.6): a drawn sheet of the valley lying on a dark table, one night on each side of it - tonight in thick
// ink on burnt parchment under a candle, 1697 in a cleaner hand on pale paper with a ruled border. Beside it: where the story wants him, the bells
// (asleep, an empty post, awake) and the bell letters. Between awake bells he travels from here: the first press chooses, the second rings.
//   hud.openScreen('map', { onClose })      like every screen it rides on hud.modal 'pause' (the rules stand still); index.js sends the kind here
// The sheet's two sides, the table and the column are baked (the second side one tick after the first); a still frame is a veil, four drawImages and the
// few live marks. Nothing is allocated per frame (UI_API 7). What it shows comes from model.map(); the journey is model.travel(id).
import { glassPanel, chamfer, sprite, bakeText, fitText, measure, wrapLines, makeCanvas, clamp, COL, FONTS, gem, TAU } from './draw.js';
import { bakeIcon } from './icons.js';

const OPEN_T = 0.18, OUT_T = 0.12, TURN_T = 0.36;
const TXT = '#eef0fa', DIM = 'rgba(196,206,235,0.78)', GOLD = '#fff2d2', ZERO = { l: 0, t: 0, r: 0, b: 0 };
const INKS = {   // the two hands
  now: { ink: '#2b170c', soft: 'rgba(43,23,12,0.62)', halo: 'rgba(214,184,130,0.85)', lw: 1.75, wob: 1.5, here: '#8e1420', goal: '#7a4a06', ring: 'rgba(150,84,14,0.75)', far: 0.62, no: 0.5 },
  past: { ink: '#33304a', soft: 'rgba(51,48,74,0.6)', halo: 'rgba(240,232,212,0.9)', lw: 1.15, wob: 0.35, here: '#9a1c30', goal: '#7d5510', ring: 'rgba(150,112,36,0.7)', far: 0.62, no: 0.5 },
};
/** PIECE 2: where the pen puts a place whose true spot is taken (the hill lies behind the graveyard, on the way to the convent: between them its drawing would lie on both) */
const PUT = { rosehill: [126, -72] };
/** the wide sheet, once the third ring is known: the valley as it is, what lies beyond it drawn together (a smooth bend, then 2 : 5), so that the burnt ranch and the fort stand on the same sheet */
const far = (d) => 0.4 * d + 24 * (1 - Math.exp(-d / 40)), bendX = (x) => (x < -40 ? -40 - far(-40 - x) : x), bendY = (y) => (y < -150 ? -150 - far(-150 - y) : y);
/** a small seeded random: the sheet is the same drawing every time */
function rnd(seed) { let a = seed | 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// ───────────────────────── the drawing (bake time only) ─────────────────────────
/** one side of the sheet, w x h units, into c. at(x, y) -> the point of the picture; m = model.map() */
function paintSheet(c, w, h, era, m, o) {
  const K = INKS[era], now = era === 'now', R = rnd(now ? 1797 : 1697), q = o.q, P = o.at;
  const J = (a) => (R() - 0.5) * 2 * a;
  // ── the paper ──
  const edge = []; {   // its outline: torn and burnt tonight, cut straight in 1697
    const step = now ? 13 : 60, a = now ? 3.4 : 0.5, in0 = now ? 5 : 3;
    for (let x = in0; x < w - in0; x += step) edge.push([x, in0 + Math.abs(J(a))]); for (let y = in0; y < h - in0; y += step) edge.push([w - in0 - Math.abs(J(a)), y]);
    for (let x = w - in0; x > in0; x -= step) edge.push([x, h - in0 - Math.abs(J(a))]); for (let y = h - in0; y > in0; y -= step) edge.push([in0 + Math.abs(J(a)), y]);
  }
  const outline = () => { c.beginPath(); for (let i = 0; i < edge.length; i++) i ? c.lineTo(edge[i][0], edge[i][1]) : c.moveTo(edge[i][0], edge[i][1]); c.closePath(); };
  c.save(); c.shadowColor = 'rgba(0,0,0,0.75)'; c.shadowBlur = 14 * o.s; c.shadowOffsetY = 5 * o.s; outline(); c.fillStyle = now ? '#8a6a3e' : '#cbbb96'; c.fill(); c.restore();
  c.save(); outline(); c.clip();
  let g = c.createRadialGradient(w * 0.4, h * 0.5, 0, w * 0.45, h * 0.5, Math.hypot(w, h) * 0.6);
  if (now) { g.addColorStop(0, '#dcc08a'); g.addColorStop(0.45, '#c9a56b'); g.addColorStop(0.78, '#94703f'); g.addColorStop(1, '#4b3018'); }
  else { g.addColorStop(0, '#f5edd8'); g.addColorStop(0.6, '#ebdfc2'); g.addColorStop(1, '#cfbd95'); }
  c.fillStyle = g; c.fillRect(0, 0, w, h);
  for (let i = 0, n = now ? 70 : 34; i < n; i++) {   // the cloud of the paper
    const x = R() * w, y = R() * h, r = (0.04 + R() * 0.16) * w, dark = R() < 0.55, a = (now ? 0.07 : 0.035) * (0.4 + R());
    g = c.createRadialGradient(x, y, 0, x, y, r); const col = dark ? '70,40,14' : '255,240,205'; g.addColorStop(0, `rgba(${col},${a.toFixed(3)})`); g.addColorStop(1, `rgba(${col},0)`); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2);
  }
  c.lineCap = 'round';
  for (let i = 0, n = Math.round(w * h / (now ? 420 : 640)); i < n; i++) {   // its fibres
    const x = R() * w, y = R() * h, l = 2 + R() * 6, a = J(0.7); c.strokeStyle = R() < 0.5 ? `rgba(66,38,14,${now ? 0.13 : 0.06})` : `rgba(255,246,220,${now ? 0.11 : 0.16})`; c.lineWidth = 0.6; c.beginPath(); c.moveTo(x, y); c.lineTo(x + l, y + l * a); c.stroke();
  }
  for (const [x0, y0, x1, y1] of [[w / 3, 0, w / 3 + J(3), h], [w * 2 / 3, 0, w * 2 / 3 + J(3), h], [0, h / 2, w, h / 2 + J(3)]]) {   // the folds it was carried in
    const vx = y1 - y0 > x1 - x0, k = now ? 0.3 : 0.12;
    c.lineWidth = 1; c.strokeStyle = `rgba(50,28,10,${k})`; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke(); c.strokeStyle = `rgba(255,244,214,${k})`; c.beginPath(); c.moveTo(x0 + (vx ? 1.4 : 0), y0 + (vx ? 0 : 1.4)); c.lineTo(x1 + (vx ? 1.4 : 0), y1 + (vx ? 0 : 1.4)); c.stroke();
    g = vx ? c.createLinearGradient(x0, 0, x0 + w * 0.05, 0) : c.createLinearGradient(0, y0, 0, y0 + h * 0.05); g.addColorStop(0, `rgba(60,34,12,${k * 0.5})`); g.addColorStop(1, 'rgba(60,34,12,0)'); c.fillStyle = g; if (vx) c.fillRect(x0, 0, w * 0.05, h); else c.fillRect(0, y0, w, h * 0.05);
  }

  // ── the pen ──
  const lw = K.lw * o.s;
  /** a line through points, in the hand of that night: tonight thick and restless, drawn over once more; 1697 thin and sure */
  const line = (pts, k = 1, col = K.ink, close = false, fill = null) => {
    const pass = now && !fill ? 2 : 1;
    for (let p = 0; p < pass; p++) {
      const jw = K.wob * o.s * (p ? 1.2 : 0.7);
      c.beginPath(); for (let i = 0; i < pts.length; i++) { const x = pts[i][0] + J(jw * 0.5), y = pts[i][1] + J(jw * 0.5); i ? c.lineTo(x, y) : c.moveTo(x, y); } if (close) c.closePath();
      if (fill && !p) { c.fillStyle = fill; c.fill(); }
      c.lineJoin = 'round'; c.lineWidth = lw * k * (p ? 0.55 : 1); c.strokeStyle = col; if (p) c.globalAlpha *= 0.6; c.stroke(); if (p) c.globalAlpha /= 0.6;
    }
  };
  const curve = (pts, k, col, dash) => { c.beginPath(); c.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length - 1; i++) c.quadraticCurveTo(pts[i][0], pts[i][1], (pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2); const e = pts[pts.length - 1]; c.lineTo(e[0], e[1]); if (dash) c.setLineDash(dash); c.lineWidth = lw * k; c.strokeStyle = col; c.stroke(); if (dash) c.setLineDash([]); };
  const wash = (x, y, r, col, a) => { const G2 = c.createRadialGradient(x, y, 0, x, y, r); G2.addColorStop(0, `rgba(${col},${a})`); G2.addColorStop(0.7, `rgba(${col},${a * 0.6})`); G2.addColorStop(1, `rgba(${col},0)`); c.fillStyle = G2; c.fillRect(x - r, y - r, r * 2, r * 2); };
  const paper = now ? '#cfae76' : '#efe5cb';

  // ── the land: washes, the river, the hills, the woods ──
  const E = P(0, 0);
  if (now) { wash(E[0] + q * 0.2, E[1] - q * 0.3, q * 3.2, '150,34,16', 0.2); wash(w * 0.86, h * 0.9, w * 0.3, '30,16,6', 0.3); }
  else { wash(E[0], E[1] + q, q * 3.6, '120,140,70', 0.2); wash(...P(150, 60), q * 3.4, '110,136,84', 0.2); wash(...P(222, -120), q * 3, '150,120,150', 0.14); }
  const river = [P(-92, 96), P(-40, 128), P(30, 118), P(104, 160), P(170, 184), P(250, 150), P(340, 172)];
  curve(river, 11 * (now ? 1 : 1.3), now ? 'rgba(40,24,14,0.28)' : 'rgba(96,132,164,0.36)');
  c.save(); c.translate(0, -q * 0.13); curve(river, 0.9, K.soft); c.restore(); c.save(); c.translate(0, q * 0.13); curve(river, 0.9, K.soft); c.restore();
  for (let i = 0; i < 9; i++) { const t = i / 9, a = river[Math.floor(t * 6)], b = river[Math.floor(t * 6) + 1], f = t * 6 % 1, x = a[0] + (b[0] - a[0]) * f, y = a[1] + (b[1] - a[1]) * f; line([[x - q * 0.16, y + J(2)], [x + q * 0.16, y + J(2)]], 0.5, K.soft); }
  const hill = (x, y, s) => {   // a ridge as an engraver cuts it: a broken crest, the lit side left bare, the far side in long hatching
    const t = [[-1, 0], [-0.62, -0.46 - R() * 0.08], [-0.4, -0.6], [-0.12, -0.98 - R() * 0.08], [0.06, -0.84], [0.2, -0.88], [0.5, -0.52], [0.7, -0.42], [1.05, 0]].map(([a, b]) => [x + a * s, y + b * s]);
    c.beginPath(); for (let k = 0; k < t.length; k++) k ? c.lineTo(t[k][0], t[k][1]) : c.moveTo(t[k][0], t[k][1]); c.closePath(); const F = c.createLinearGradient(0, y - s, 0, y); F.addColorStop(0, paper); F.addColorStop(0.6, paper); F.addColorStop(1, now ? 'rgba(207,174,118,0)' : 'rgba(239,229,203,0)'); c.fillStyle = F; c.fill();
    c.lineJoin = 'round'; c.beginPath(); for (let k = 0; k < t.length; k++) k ? c.lineTo(t[k][0], t[k][1]) : c.moveTo(t[k][0], t[k][1]); c.lineWidth = lw * 0.95; c.strokeStyle = K.soft; c.stroke();
    line([[x - s * 0.12, y - s * 0.95], [x - s * 0.02, y - s * 0.62], [x - s * 0.16, y - s * 0.4], [x - s * 0.06, y - s * 0.14]], 0.7, K.soft);
    for (let i = 0; i < 9; i++) { const k = i / 9, hx = x + s * (0.0 + k * 0.82), top = -0.86 + k * 0.62, len = 0.5 - k * 0.32; line([[hx, y + s * (top + 0.06)], [hx + s * 0.07, y + s * (top + 0.06 + len)]], now ? 0.55 : 0.45, K.soft); }
    for (let i = 0; i < 3; i++) line([[x - s * (0.34 + i * 0.16), y - s * (0.56 - i * 0.12)], [x - s * (0.38 + i * 0.17), y - s * (0.4 - i * 0.11)]], 0.45, K.soft);
  };
  // ploughed fields by the village, reeds along the water, a rose of the winds
  for (const [fx, fy, a] of [[-62, 62, 0.1], [30, 72, -0.12], [-20, 92, 0.05]]) { const [x, y] = P(fx, fy); for (let i = 0; i < 6; i++) line([[x - q * 0.5 + i * q * 0.06, y + i * q * 0.09], [x + q * 0.5 + i * q * 0.06, y + i * q * 0.09 + a * q]], 0.5, K.soft); }
  for (let i = 0; i < 15; i++) { const u = (i + R() * 0.6) / 15 * 5.6, k = Math.floor(u), f = u - k, a = river[k], b = river[k + 1], up = i % 2 ? -1 : 1, x = a[0] + (b[0] - a[0]) * f, y = a[1] + (b[1] - a[1]) * f + up * q * 0.34; for (const d of [-0.16, -0.07, 0.03, 0.13]) line([[x + d * q * 0.3, y], [x + d * q * 0.55, y - q * 0.13], [x + d * q, y - q * (0.27 - Math.abs(d) * 0.5)]], 0.5, K.soft); }
  { const x = o.m + q * 0.95, y = h - o.m - q * 0.95, r = q * 0.62; c.beginPath(); c.arc(x, y, r * 0.72, 0, TAU); c.lineWidth = lw * 0.6; c.strokeStyle = K.soft; c.stroke();
    for (let i = 0; i < 8; i++) { const t = i / 8 * TAU - Math.PI / 2, l = i % 2 ? 0.66 : i ? 1 : 1.2, n = t + Math.PI / 2, wd = r * 0.13, ex = x + Math.cos(t) * r * l, ey = y + Math.sin(t) * r * l; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(t) * wd + Math.cos(n) * wd, y + Math.sin(t) * wd + Math.sin(n) * wd); c.lineTo(ex, ey); c.closePath(); c.fillStyle = i ? K.soft : K.here; c.fill(); c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(t) * wd - Math.cos(n) * wd, y + Math.sin(t) * wd - Math.sin(n) * wd); c.lineTo(ex, ey); c.closePath(); c.fillStyle = paper; c.fill(); c.lineWidth = lw * 0.5; c.strokeStyle = K.ink; c.stroke(); } }
  for (const [x, y, s] of [[-66, -92, 0.62], [-32, -112, 0.8], [8, -106, 0.7], [48, -120, 0.92], [92, -108, 0.74], [132, -92, 0.6], [290, -72, 0.7], [312, -44, 0.56], [286, 44, 0.6], [310, 64, 0.72], [-78, 34, 0.5], [170, -118, 0.52], [272, -148, 0.5], [306, -132, 0.66]]) hill(...P(x, y), q * s);
  const tree = (x, y, s) => {
    if (now) { line([[x, y], [x + J(1), y - s * 0.55], [x + J(2), y - s]], 0.9, K.soft); for (const [a, b, d] of [[0.42, -0.34, 0.8], [0.52, 0.36, 0.94], [0.72, -0.24, 1.02], [0.8, 0.2, 1.1]]) line([[x, y - s * a], [x + s * b, y - s * d]], 0.6, K.soft); }
    else {   // a full crown: five lobes, shaded on one side
      line([[x, y], [x, y - s * 0.4]], 1, K.soft); c.beginPath(); for (let i = 0; i <= 7; i++) { const t = i / 7 * TAU + 0.5, r = s * 0.34, ex = x + Math.cos(t) * r, ey = y - s * 0.68 + Math.sin(t) * r * 1.05; if (!i) c.moveTo(ex, ey); else { const m = t - TAU / 14; c.quadraticCurveTo(x + Math.cos(m) * r * 1.45, y - s * 0.68 + Math.sin(m) * r * 1.5, ex, ey); } } c.closePath();
      c.fillStyle = 'rgba(122,146,92,0.42)'; c.fill(); c.lineWidth = lw * 0.75; c.strokeStyle = K.soft; c.stroke(); for (let i = 0; i < 3; i++) line([[x + s * (0.04 + i * 0.09), y - s * (0.86 - i * 0.05)], [x + s * (0.0 + i * 0.1), y - s * (0.46 + i * 0.03)]], 0.45, K.soft); }
  };
  for (const [x, y, s] of [[60, -46, 0.5], [74, -56, 0.42], [88, -44, 0.52], [102, -58, 0.44], [46, -58, 0.4], [58, 74, 0.46], [72, 84, 0.52], [88, 78, 0.42], [196, 74, 0.5], [212, 86, 0.44], [228, 76, 0.54], [182, 88, 0.4], [-48, 78, 0.44], [160, -66, 0.46], [172, -56, 0.4], [244, 108, 0.42], [118, 92, 0.44], [132, 104, 0.5], [148, 96, 0.4], [30, -44, 0.4], [16, -58, 0.44], [116, -48, 0.4], [-62, -40, 0.44], [-76, -28, 0.38], [270, 14, 0.4], [282, 0, 0.44], [196, 128, 0.4], [40, 196, 0.42], [56, 206, 0.48], [152, 216, 0.44], [168, 208, 0.4], [226, 210, 0.46]]) tree(...P(x, y), q * s);

  if (m.wide) {   // PIECE 2: the land beyond the valley - bare heath, a dead wood, the ridge under the fort
    for (const [x, y, s] of [[-470, -60, 0.6], [-420, -330, 0.62], [-330, -360, 0.8], [-20, -330, 0.86], [40, -400, 0.62], [70, -260, 0.6], [-250, 60, 0.56], [-430, 110, 0.66], [180, -380, 0.7], [250, -320, 0.56]]) hill(...P(x, y), q * s);
    for (const [x, y, s] of [[-210, -120, 0.42], [-190, -90, 0.46], [-160, -130, 0.4], [-230, -250, 0.44], [-210, -270, 0.4], [-120, -200, 0.44], [-90, -230, 0.4], [-190, 10, 0.44], [-160, 26, 0.4], [100, -330, 0.42], [120, -300, 0.4]]) tree(...P(x, y), q * s);
  }

  // ── the reach of the bells: rings of sound ──
  const sx = P(1, 0)[0] - E[0], sy = P(0, 1)[1] - E[1];
  for (let i = 0; i < m.rings.length; i++) for (let j = 0; j < 3; j++) {
    const r = m.rings[i] * (1 - j * 0.045); c.beginPath(); if (m.wide) { for (let k = 0; k <= 120; k++) { const t = k / 120 * TAU, e = P(Math.cos(t) * r, Math.sin(t) * r); k ? c.lineTo(e[0], e[1]) : c.moveTo(e[0], e[1]); } } else c.ellipse(E[0], E[1], r * sx, r * sy, 0, 0, TAU); c.lineWidth = lw * (j ? 0.6 : 1.25); c.strokeStyle = K.ring; c.globalAlpha = j ? 0.5 - j * 0.14 : 1; if (j) c.setLineDash([5 * o.s, 4 * o.s]); c.stroke(); c.setLineDash([]); c.globalAlpha = 1;
  }

  // ── the roads ──
  const pl = {}; for (const p of m.places) pl[p.id] = p;
  for (const [a, b] of m.roads) {
    const A = pl[a], B = pl[b]; if (!A || !B) continue; const p0 = P(A.x, A.y), p1 = P(B.x, B.y), been = !B.far && B[era], dx = p1[0] - p0[0], dy = p1[1] - p0[1], bend = q * (0.35 + R() * 0.3);
    const pts = [p0, [p0[0] + dx * 0.34 - dy * 0.06, p0[1] + dy * 0.3 + bend * 0.7], [p0[0] + dx * 0.7, p0[1] + dy * 0.72 + bend * 0.3], p1];
    c.globalAlpha = been ? 0.95 : 0.42; if (been && !now) { curve(pts, 4.2, 'rgba(51,48,74,0.5)'); curve(pts, 2.6, paper); } else curve(pts, been ? 1.7 : 1.1, K.ink, been ? [8 * o.s, 5 * o.s] : [2 * o.s, 6 * o.s]); c.globalAlpha = 1;
  }

  // ── the places ──
  const house = (x, y, s, f) => {
    line([[x - s * 0.5, y], [x - s * 0.5, y - s * 0.5], [x + s * 0.5, y - s * 0.5], [x + s * 0.5, y]], 0.95, K.ink, true, paper);
    line([[x - s * 0.62, y - s * 0.46], [x - s * 0.24, y - s * 1.02], [x + s * 0.34, y - s * 1.02], [x + s * 0.62, y - s * 0.46]], 1, K.ink, true, now ? '#7c4a2c' : '#b5745a');
    c.fillStyle = f ? (now ? '#d8501c' : '#e8b64a') : K.ink; c.fillRect(x - s * 0.13, y - s * 0.36, s * 0.24, s * 0.22);
  };
  const smoke = (x, y, s) => { c.beginPath(); c.moveTo(x, y); c.bezierCurveTo(x + s * 0.4, y - s * 0.4, x - s * 0.3, y - s * 0.8, x + s * 0.2, y - s * 1.3); c.lineWidth = lw * (now ? 1.7 : 1); c.strokeStyle = now ? 'rgba(40,20,12,0.36)' : K.soft; c.stroke(); };
  const cross = (x, y, s) => { line([[x, y], [x, y - s]], 1, K.ink); line([[x - s * 0.3, y - s * 0.66], [x + s * 0.3, y - s * 0.66]], 1, K.ink); };
  const stone = (x, y, s) => { c.beginPath(); c.moveTo(x - s * 0.34, y); c.lineTo(x - s * 0.34, y - s * 0.56); c.quadraticCurveTo(x, y - s * 1.12, x + s * 0.34, y - s * 0.56); c.lineTo(x + s * 0.34, y); c.closePath(); c.fillStyle = now ? '#b9a07a' : '#dcd6cc'; c.fill(); c.lineWidth = lw; c.strokeStyle = K.ink; c.stroke(); };
  const ART = {
    // PIECE 2: the hill of the convent - the gorge with its bridge (whole in that night, broken off tonight), the wall of roses behind it
    hill(x, y) {
      const top = [[-1.1, 0.42], [-0.92, 0.02], [-0.62, -0.3], [-0.26, -0.36], [-0.2, 0.5]], rt = [[0.24, 0.5], [0.3, -0.4], [0.62, -0.5], [0.94, -0.12], [1.1, 0.42]];
      for (const s of [top, rt]) line(s.map(([a, b]) => [x + a * q, y + b * q]), 1.1, K.ink, true, now ? '#a5834f' : '#c8d0ac');
      for (let i = 0; i < 4; i++) { line([[x - q * (0.28 + i * 0.05), y - q * (0.2 - i * 0.16)], [x - q * (0.46 + i * 0.04), y - q * (0.1 - i * 0.16)]], 0.55, K.soft); line([[x + q * (0.32 + i * 0.02), y - q * (0.24 - i * 0.16)], [x + q * (0.5 + i * 0.03), y - q * (0.14 - i * 0.16)]], 0.55, K.soft); }
      const by = y - q * 0.36, span = now ? [[-0.42, -0.1], [0.16, 0.44]] : [[-0.42, 0.44]];
      for (const [a, b] of span) { line([[x + a * q, by], [x + b * q, by - (now ? -0.05 : 0.02) * q]], 1.8, K.ink); line([[x + a * q, by - q * 0.17], [x + b * q, by - q * (now ? 0.11 : 0.19)]], 0.9, K.ink); for (let u = a; u <= b + 1e-6; u += 0.13) line([[x + u * q, by], [x + u * q, by - q * 0.17]], 0.8, K.ink); }
      if (now) line([[x - q * 0.1, by + q * 0.05], [x - q * 0.03, by + q * 0.24]], 0.8, K.ink);
      line([[x + q * 0.5, y - q * 0.46], [x + q * 0.5, y - q * 0.74], [x + q * 1.0, y - q * 0.56], [x + q * 1.0, y - q * 0.12]], 1, K.ink, true, paper);
      for (const [a, b] of [[0.58, -0.6], [0.7, -0.5], [0.8, -0.58], [0.92, -0.4], [0.64, -0.44], [0.86, -0.3]]) { c.beginPath(); c.arc(x + a * q, y + b * q, q * 0.06, 0, TAU); c.fillStyle = now ? '#8e1420' : '#c86078'; c.fill(); }
    },
    // the ranch: a barn and its fence; tonight two walls and the ribs of the roof
    ranch(x, y) {
      if (now) { line([[x - q * 0.6, y + q * 0.4], [x - q * 0.6, y - q * 0.2], [x - q * 0.36, y - q * 0.12], [x - q * 0.3, y + q * 0.4]], 1.1, K.ink, true, '#6b4a2c'); line([[x + q * 0.24, y + q * 0.4], [x + q * 0.3, y - q * 0.05], [x + q * 0.52, y - q * 0.24], [x + q * 0.56, y + q * 0.4]], 1.1, K.ink, true, '#6b4a2c');
        for (const k of [-0.5, -0.2, 0.1, 0.4]) line([[x + k * q, y - q * 0.1], [x + (k * 0.4 + 0.02) * q, y - q * 0.74]], 1, K.ink); line([[x - q * 0.3, y - q * 0.7], [x + q * 0.24, y - q * 0.74]], 1.1, K.ink); smoke(x - q * 0.1, y - q * 0.7, q * 0.5); smoke(x + q * 0.3, y - q * 0.4, q * 0.36); }
      else { line([[x - q * 0.56, y + q * 0.4], [x - q * 0.56, y - q * 0.16], [x, y - q * 0.7], [x + q * 0.56, y - q * 0.16], [x + q * 0.56, y + q * 0.4]], 1.1, K.ink, true, '#c08a6a'); c.fillStyle = K.ink; c.fillRect(x - q * 0.16, y + q * 0.02, q * 0.32, q * 0.38); }
      for (let i = 0; i < 6; i++) { if (now && i === 2) continue; const u = -1.0 + i * 0.4; line([[x + u * q, y + q * 0.58], [x + u * q, y + q * 0.36]], 1, K.ink); if (i < 5 && !(now && i === 1)) line([[x + u * q, y + q * 0.46], [x + (u + 0.4) * q, y + q * 0.46]], 0.8, K.ink); }
    },
    // the fort: a keep on its rock, its battlements; tonight the wall is down on one side
    fort(x, y) {
      c.beginPath(); c.moveTo(x - q * 1.0, y + q * 0.5); c.quadraticCurveTo(x - q * 0.7, y - q * 0.02, x - q * 0.3, y); c.lineTo(x + q * 0.4, y); c.quadraticCurveTo(x + q * 0.8, y + q * 0.06, x + q * 1.0, y + q * 0.5); c.closePath(); c.fillStyle = now ? '#927247' : '#cfcbb6'; c.fill(); c.lineWidth = lw; c.strokeStyle = K.ink; c.stroke();
      const tower = (a, w, h, broken) => { const n = 5, p = [[a - w, 0.04], [a - w, -h]]; if (broken) p.push([a - w * 0.3, -h * 0.86], [a + w * 0.1, -h * 0.6], [a + w * 0.5, -h * 0.56], [a + w, -h * 0.3]); else for (let i = 0; i < n; i++) { const u = a - w + (i / n) * 2 * w, v = a - w + ((i + 1) / n) * 2 * w, z = i % 2 ? -h : -h - 0.12; p.push([u, z], [v, z]); } p.push([a + w, 0.04]); line(p.map(([u, v]) => [x + u * q, y + v * q]), 1.1, K.ink, true, paper); };
      tower(-0.42, 0.2, 0.62, now); tower(0.36, 0.17, 0.52, false); tower(-0.03, 0.26, 0.92, false); c.fillStyle = K.ink; c.fillRect(x - q * 0.1, y - q * 0.2, q * 0.14, q * 0.22); c.fillRect(x - q * 0.07, y - q * 0.66, q * 0.08, q * 0.16);
      for (let i = 0; i < 4; i++) line([[x + q * (-0.7 + i * 0.4), y + q * 0.16], [x + q * (-0.78 + i * 0.42), y + q * 0.42]], 0.5, K.soft);
    },
    town(x, y) {
      for (const [a, b, s, f] of [[-0.98, -0.1, 0.42, 1], [-0.56, -0.24, 0.4, 0], [-0.86, 0.36, 0.5, 0], [-0.36, 0.42, 0.48, 1], [0.94, 0.4, 0.44, 1]]) { house(x + a * q, y + b * q, s * q, f); if (f) smoke(x + (a + 0.12) * q, y + (b - s) * q, q * 0.42); }
      const bx = x + q * 0.3, by = y + q * 0.42;   // the church and its bell tower
      line([[bx - q * 0.1, by], [bx - q * 0.1, by - q * 0.6], [bx + q * 0.52, by - q * 0.6], [bx + q * 0.52, by]], 1.1, K.ink, true, paper); line([[bx - q * 0.12, by - q * 0.58], [bx + q * 0.04, by - q * 0.96], [bx + q * 0.44, by - q * 0.96], [bx + q * 0.58, by - q * 0.58]], 1.1, K.ink, true, now ? '#5d3a26' : '#8a7f9a');
      line([[bx - q * 0.4, by], [bx - q * 0.4, by - q * 1.0], [bx - q * 0.08, by - q * 1.0], [bx - q * 0.08, by]], 1.1, K.ink, true, paper); line([[bx - q * 0.46, by - q * 0.98], [bx - q * 0.24, by - q * 1.56], [bx - q * 0.02, by - q * 0.98]], 1.1, K.ink, true, now ? '#5d3a26' : '#8a7f9a'); cross(bx - q * 0.24, by - q * 1.54, q * 0.24);
      c.beginPath(); c.arc(bx - q * 0.24, by - q * 0.76, q * 0.09, 0, TAU); c.fillStyle = K.ink; c.fill(); for (let i = 0; i < 3; i++) { c.fillStyle = i === 1 && now ? '#d8501c' : K.ink; c.fillRect(bx + q * (0.02 + i * 0.16), by - q * 0.4, q * 0.07, q * 0.2); }
    },
    graves(x, y) {
      c.beginPath(); c.moveTo(x - q * 0.95, y + q * 0.42); c.quadraticCurveTo(x, y - q * 0.28, x + q * 0.95, y + q * 0.42); c.closePath(); c.fillStyle = now ? 'rgba(110,84,48,0.5)' : 'rgba(136,156,104,0.5)'; c.fill(); c.lineWidth = lw; c.strokeStyle = K.ink; c.stroke();
      stone(x - q * 0.5, y + q * 0.26, q * 0.4); stone(x - q * 0.06, y + q * 0.12, q * 0.46); stone(x + q * 0.36, y + q * 0.28, q * 0.36); cross(x + q * 0.68, y + q * 0.34, q * 0.4); cross(x - q * 0.28, y + q * 0.42, q * 0.32); tree(x - q * 0.78, y + q * 0.34, q * (now ? 0.95 : 0.78));
      if (now) for (let i = 0; i < 3; i++) curve([[x - q * 0.9, y + q * (0.3 + i * 0.13)], [x - q * 0.3, y + q * (0.22 + i * 0.13)], [x + q * 0.3, y + q * (0.36 + i * 0.13)], [x + q * 0.95, y + q * (0.26 + i * 0.13)]], 0.8, 'rgba(244,226,184,0.55)');   // the mist
    },
    crypt(x, y) {
      c.beginPath(); c.moveTo(x - q * 1.05, y + q * 0.44); c.bezierCurveTo(x - q * 0.92, y - q * 0.1, x - q * 0.62, y - q * 0.6, x, y - q * 0.64); c.bezierCurveTo(x + q * 0.62, y - q * 0.6, x + q * 0.92, y - q * 0.1, x + q * 1.05, y + q * 0.44); c.closePath(); c.fillStyle = now ? '#9a7a4c' : '#cfd0b4'; c.fill(); c.lineWidth = lw * 1.1; c.strokeStyle = K.ink; c.stroke();
      for (let i = 0; i < 5; i++) line([[x + q * (0.58 + i * 0.075), y - q * (0.32 - i * 0.12)], [x + q * (0.62 + i * 0.08), y + q * 0.38]], 0.5, K.soft); for (let i = 0; i < 3; i++) line([[x - q * (0.6 + i * 0.11), y + q * (0.02 + i * 0.1)], [x - q * (0.64 + i * 0.11), y + q * 0.36]], 0.45, K.soft);
      line([[x - q * 0.46, y + q * 0.42], [x - q * 0.46, y - q * 0.2], [x + q * 0.46, y - q * 0.2], [x + q * 0.46, y + q * 0.42]], 1.1, K.ink, true, paper); line([[x - q * 0.56, y - q * 0.18], [x, y - q * 0.56], [x + q * 0.56, y - q * 0.18]], 1.1, K.ink, true, paper);
      c.beginPath(); c.moveTo(x - q * 0.2, y + q * 0.42); c.lineTo(x - q * 0.2, y + q * 0.08); c.quadraticCurveTo(x, y - q * 0.2, x + q * 0.2, y + q * 0.08); c.lineTo(x + q * 0.2, y + q * 0.42); c.closePath(); c.fillStyle = K.ink; c.fill(); cross(x, y - q * 0.54, q * 0.26);
      for (const k of [-0.34, 0.34]) line([[x + q * k, y + q * 0.4], [x + q * k, y - q * 0.16]], 1.2, K.ink); line([[x - q * 0.6, y + q * 0.46], [x + q * 0.6, y + q * 0.46]], 1.4, K.ink);
    },
    abbey(x, y) {
      c.beginPath(); c.moveTo(x - q * 1.05, y + q * 0.62); c.lineTo(x - q * 0.7, y + q * 0.34); c.lineTo(x + q * 0.72, y + q * 0.34); c.lineTo(x + q * 1.08, y + q * 0.66); c.fillStyle = paper; c.fill(); c.lineWidth = lw; c.strokeStyle = K.ink; c.stroke(); for (let i = 0; i < 6; i++) line([[x + q * (-0.62 + i * 0.25), y + q * 0.38], [x + q * (-0.7 + i * 0.27), y + q * 0.6]], 0.7, K.soft);
      line([[x - q * 0.34, y + q * 0.34], [x - q * 0.34, y - q * 0.36], [x, y - q * 0.74], [x + q * 0.34, y - q * 0.36], [x + q * 0.34, y + q * 0.34]], 1.1, K.ink, true, paper);
      for (const k of [-1, 1]) { const a = x + k * q * 0.5; line([[a - q * 0.14, y + q * 0.34], [a - q * 0.14, y - q * 0.5], [a, y - q * 0.98], [a + q * 0.14, y - q * 0.5], [a + q * 0.14, y + q * 0.34]], 1.1, K.ink, true, paper); }
      c.beginPath(); c.arc(x, y - q * 0.2, q * 0.17, 0, TAU); c.fillStyle = now ? 'rgba(142,20,32,0.6)' : 'rgba(200,96,120,0.6)'; c.fill(); c.lineWidth = lw; c.stroke(); for (let i = 0; i < 4; i++) { const t = i * Math.PI / 4; line([[x - Math.cos(t) * q * 0.16, y - q * 0.2 - Math.sin(t) * q * 0.16], [x + Math.cos(t) * q * 0.16, y - q * 0.2 + Math.sin(t) * q * 0.16]], 0.6, K.ink); }
      c.fillStyle = K.ink; c.fillRect(x - q * 0.07, y + q * 0.12, q * 0.14, q * 0.22);
    },
    sluice(x, y) {
      for (const k of [-0.58, 0.58]) line([[x + q * (k - 0.13), y + q * 0.4], [x + q * (k - 0.13), y - q * 0.4], [x + q * (k + 0.13), y - q * 0.4], [x + q * (k + 0.13), y + q * 0.4]], 1.1, K.ink, true, paper);
      line([[x - q * 0.45, y + q * 0.34], [x - q * 0.45, y - q * 0.14], [x + q * 0.45, y - q * 0.14], [x + q * 0.45, y + q * 0.34]], 1.1, K.ink, true, now ? '#7a5a38' : '#c4a878'); for (let i = 1; i < 5; i++) line([[x - q * 0.45 + i * q * 0.18, y - q * 0.12], [x - q * 0.45 + i * q * 0.18, y + q * 0.32]], 0.8, K.ink);
      line([[x - q * 0.7, y - q * 0.42], [x + q * 0.7, y - q * 0.42]], 1.3, K.ink); c.beginPath(); c.arc(x, y - q * 0.42, q * 0.17, 0, TAU); c.lineWidth = lw * 1.3; c.strokeStyle = K.ink; c.stroke();
    },
  };
  const label = (str, x, y, size, col, weight = 800, fam = FONTS.title) => { c.font = `${weight} ${size}px ${fam}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.lineWidth = size * 0.36; c.strokeStyle = K.halo; c.strokeText(str, x, y); c.fillStyle = col; c.fillText(str, x, y); };
  const goal = m.goal && m.goal.era === era ? m.goal.place : null, here = m.era === era ? m.here : null, T = o.T;
  // PIECE 2 (S3): a name never lies on another name: under its place, else pushed to the side, else over it (the sheet of a phone is narrow)
  const NM = [...(m.house ? [slipAt(w, h, o)] : []), ...(o.keep ?? [])], wide = (str, z, fam) => { c.font = `800 ${z}px ${fam}`; return c.measureText(str).width + z * 0.5; };
  if (m.west) { const rw = measure(T.sub ?? '', o.tT, 800, FONTS.title) + o.tT * 2.2, rx = Math.max(o.m + q * 0.1, Math.min(w * 0.6 - rw / 2, w - o.m - q * 1.5 - rw)); NM.push([rx - q * 0.2, 0, rx + rw + q * 0.2, o.m + q * 0.1 + o.tT * 2.2]); }   // (the ribbon of the title)
  /** MEND2: a name also keeps off the drawing of another place (the graveyard's name stood on the wheel of the sluice) */
  const onArt = (p, x0, y0, x1, y1) => { let n = 0; for (const o2 of m.places) { if (o2 === p) continue; const [x, y] = P(o2.x, o2.y), ax = Math.min(x1, x + q * 0.6) - Math.max(x0, x - q * 0.6), ay = Math.min(y1, y + q * 0.42) - Math.max(y0, y - q * 0.62); if (ax > 0 && ay > 0) n += 0.6 + ax * ay / 160; } return n; };
  const spot = (p, x, y, st) => {
    const w2 = Math.max(wide(p.name, o.tN, FONTS.title), st ? wide(st, o.tS, FONTS.body) : 0) / 2, up = o.tN * 0.62, dn = o.tN * 0.62 + (st ? o.tS * 1.3 : 0), y1 = Math.min(y + q * 0.62 + o.tN * 0.62, h - o.m * 1.05 - o.tN * 0.62 - o.tS * 1.2), y2 = y - q * 0.95 - dn; let best = null, bc = 1e9;
    for (const v of [y1, y1 + o.tN * 0.7, y1 - o.tN * 0.7, y2]) for (const k of [0, -0.35, 0.35, -0.7, 0.7, -1, 1]) {
      const u = Math.min(w - o.m - w2, Math.max(o.m + w2, x + k * w2)); if (v - up < o.m || v + dn > h - o.m * 0.8) continue; let n = Math.abs(u - x) / w2 + (v === y1 ? 0 : v === y2 ? 1.6 : 0.5);
      for (const b of NM) { const ax = Math.min(u + w2, b[2]) - Math.max(u - w2, b[0]), ay = Math.min(v + dn, b[3]) - Math.max(v - up, b[1]); if (ax > 0 && ay > 0) n += 20 + ax * ay / 50; } n += onArt(p, u - w2, v - up, u + w2, v + dn); if (n < bc) { bc = n; best = [u, v]; }
    }
    for (const k of [-1, 1]) {   // beside its place
      const u = x + k * (w2 + q * 1.02), v = y + q * 0.22; if (u - w2 < o.m || u + w2 > w - o.m || v - up < o.m || v + dn > h - o.m * 0.8) continue; let n = 1.3;
      for (const b of NM) { const ax = Math.min(u + w2, b[2]) - Math.max(u - w2, b[0]), ay = Math.min(v + dn, b[3]) - Math.max(v - up, b[1]); if (ax > 0 && ay > 0) n += 20 + ax * ay / 50; } n += onArt(p, u - w2, v - up, u + w2, v + dn); if (n < bc) { bc = n; best = [u, v]; }
    }
    best ??= [x, y1]; NM.push([best[0] - w2, best[1] - up, best[0] + w2, best[1] + dn]); return best;
  };
  const names = [], after = (f) => (m.west ? names.push(f) : f());   // PIECE 4: with the west on it the sheet is full: first every drawing, then every name, so that no drawing lies on a name
  for (const p of m.places) {
    const [x, y] = P(p.x, p.y), been = !p.far && p[era]; if (m.house && y > slipAt(w, h, o)[1] - q * 0.2) continue;   // it lies under the slip
    c.globalAlpha = 0.9; g = c.createRadialGradient(x, y, q * 0.4, x, y, q * 1.25); g.addColorStop(0, paper); g.addColorStop(1, now ? 'rgba(207,174,118,0)' : 'rgba(239,229,203,0)'); c.fillStyle = g; c.fillRect(x - q * 1.3, y - q * 1.3, q * 2.6, q * 2.6);   // the pen lifts round a place: nothing runs through it
    c.globalAlpha = been ? 1 : p.far ? K.far : K.no; ART[p.art]?.(x, y); c.globalAlpha = 1;
    const st = p.id === here && p.id === goal ? T.here + ' · ' + T.goal : p.id === here ? T.here : p.id === goal ? T.goal : p.far ? T.far : '';
    after(() => { let [lx, ly] = spot(p, x, y, st); label(p.name, lx, ly, o.tN, been ? K.ink : K.soft); ly += o.tN * 0.62 + o.tS * 0.66;
    if (st) label(st, lx, ly, o.tS, p.id === here ? K.here : p.id === goal ? K.goal : K.soft, 700, FONTS.body); });
  }
  for (const f of names) f();
  if (T.reach) {   // the words run along the ring, letter by letter
    let str = T.reach; const r = m.rings[0], off = o.tS * (h < w ? -0.95 : 0.95), X = r * sx + off, Y = r * sy + off; let a = Math.max(h < w ? -1.35 : -1.12, -Math.asin(Math.min(1, (E[1] - o.m * 0.9 - o.tS * 0.75) / Y))); if (m.wide) a = h < w * 0.7 ? -1.62 : -1.76; c.font = `700 ${o.tS}px ${FONTS.title}`;
    if (m.west) {   // PIECE 4: the first stretch of the ring where the words lie on no name, no bell and no drawing
      const cost = (a0) => { let n = 0, t = a0; for (const ch of str) { const ds = Math.hypot(X * Math.sin(t), Y * Math.cos(t)), cw = c.measureText(ch).width * 1.12; t += cw * 0.5 / ds; const u = P((r + off / sx) * Math.cos(t), (r + off / sy) * Math.sin(t)), z = o.tS * 0.7; for (const b of NM) if (u[0] + z > b[0] && u[0] - z < b[2] && u[1] + z > b[1] && u[1] - z < b[3]) n += 3; for (const p of m.places) { const e = P(p.x, p.y); if (Math.abs(u[0] - e[0]) < q * 1.1 && Math.abs(u[1] - e[1]) < q * 0.9) n += 1; } if (u[0] < o.m * 1.6 || u[0] > w - o.m * 1.6 || u[1] < o.m * 1.6 || u[1] > h - o.m * 1.6) n += 9; t += cw * 0.5 / ds; } return n; };
      let bc = 1e9, ba = a; for (let d = -0.48; d < 1.12; d += 0.04) { const n = cost(a + d) + Math.abs(d) * 0.4; if (n < bc) { bc = n; ba = a + d; } } a = ba; if (bc >= 2.5) str = '';   // (no free stretch on a narrow sheet: the words have been read in the chapters before)
    } c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
    for (const ch of str) { const cw = c.measureText(ch).width * 1.12, ds = Math.hypot(X * Math.sin(a), Y * Math.cos(a)); a += cw * 0.5 / ds; c.save(); if (m.wide) { const u = P((r + off / sx) * Math.cos(a), (r + off / sy) * Math.sin(a)), v = P((r + off / sx) * Math.cos(a + 0.02), (r + off / sy) * Math.sin(a + 0.02)); c.translate(u[0], u[1]); c.rotate(Math.atan2(v[1] - u[1], v[0] - u[0])); } else { c.translate(E[0] + X * Math.cos(a), E[1] + Y * Math.sin(a)); c.rotate(Math.atan2(Y * Math.cos(a), -X * Math.sin(a))); } c.lineWidth = o.tS * 0.34; c.strokeStyle = K.halo; c.strokeText(ch, 0, 0); c.fillStyle = K.goal; c.fillText(ch, 0, 0); c.restore(); a += cw * 0.5 / ds; }
  }
  // what flies over the valley: bats tonight, birds in 1697
  for (const [bx, by, bs] of m.places.some((p) => p.id === 'rosehill') ? [[40, -168, 0.2], [54, -160, 0.15], [30, -154, 0.13], [-26, -96, 0.16], [-38, -104, 0.12]] : [[176, -96, 0.2], [188, -88, 0.15], [166, -82, 0.13], [22, -84, 0.16], [36, -92, 0.12]]) { const [x, y] = P(bx, by), r = q * bs; c.beginPath(); if (now) { c.moveTo(x - r, y - r * 0.3); c.quadraticCurveTo(x - r * 0.5, y - r * 0.5, x, y); c.quadraticCurveTo(x + r * 0.5, y - r * 0.5, x + r, y - r * 0.3); c.quadraticCurveTo(x + r * 0.6, y, x + r * 0.45, y + r * 0.3); c.lineTo(x, y + r * 0.35); c.lineTo(x - r * 0.45, y + r * 0.3); c.quadraticCurveTo(x - r * 0.6, y, x - r, y - r * 0.3); c.fillStyle = K.ink; c.fill(); } else { c.moveTo(x - r, y - r * 0.3); c.quadraticCurveTo(x - r * 0.4, y - r * 0.8, x, y); c.quadraticCurveTo(x + r * 0.4, y - r * 0.8, x + r, y - r * 0.3); c.lineWidth = lw * 0.9; c.strokeStyle = K.ink; c.stroke(); } }

  // ── the title in its ribbon, the moon of that night, the border ──
  const tw = measure(T.sub ?? '', o.tT, 800, FONTS.title), rw = tw + o.tT * 2.2, rx = m.west ? Math.max(o.m + q * 0.1, Math.min(w * 0.6 - rw / 2, w - o.m - q * 1.5 - rw)) : o.m + q * 0.1, ry = o.m + q * 0.1, rh = o.tT * 1.75;
  line([[rx - q * 0.12, ry + rh * 0.24], [rx + q * 0.2, ry + rh * 0.24], [rx + q * 0.2, ry + rh * 1.2], [rx - q * 0.12, ry + rh * 1.2], [rx + q * 0.03, ry + rh * 0.7]], 1, K.ink, true, now ? '#a47c46' : '#d9c79c'); line([[rx + rw + q * 0.12, ry + rh * 0.24], [rx + rw - q * 0.2, ry + rh * 0.24], [rx + rw - q * 0.2, ry + rh * 1.2], [rx + rw + q * 0.12, ry + rh * 1.2], [rx + rw - q * 0.03, ry + rh * 0.7]], 1, K.ink, true, now ? '#a47c46' : '#d9c79c');
  line([[rx, ry], [rx + rw, ry], [rx + rw, ry + rh], [rx, ry + rh]], 1.2, K.ink, true, now ? '#dcc28e' : '#f7f0dd');
  c.font = `800 ${o.tT}px ${FONTS.title}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = K.ink; c.fillText(T.sub ?? '', rx + rw / 2, ry + rh * 0.53);
  { const x = w - o.m - q * 0.62, y = o.m + q * 0.62, r = q * 0.4; wash(x, y, r * 2.1, now ? '150,16,20' : '255,250,226', now ? 0.4 : 0.8); c.beginPath(); c.arc(x, y, r, 0, TAU); c.fillStyle = now ? '#9c1c1e' : '#fbf6e2'; c.fill(); c.lineWidth = lw; c.strokeStyle = K.ink; c.stroke(); c.beginPath(); c.arc(x - r * 0.3, y - r * 0.15, r * 0.22, 0, TAU); c.moveTo(x + r * 0.5, y + r * 0.3); c.arc(x + r * 0.34, y + r * 0.3, r * 0.15, 0, TAU); c.lineWidth = lw * 0.6; c.strokeStyle = K.soft; c.stroke(); for (let i = 0; i < 16; i++) { const t = i / 16 * TAU, k = i % 2 ? 1.5 : 1.75; line([[x + Math.cos(t) * r * 1.24, y + Math.sin(t) * r * 1.24], [x + Math.cos(t) * r * k, y + Math.sin(t) * r * k]], 0.7, K.soft); } }
  if (m.house) house2(c, w, h, era, m, o, K, line, label, diamond2);
  if (!now) {   // the ruled border of 1697, a small knot in each corner
    const a = o.m * 0.52, b = o.m * 0.72; c.lineWidth = 1.5; c.strokeStyle = K.ink; c.strokeRect(a, a, w - a * 2, h - a * 2); c.lineWidth = 0.7; c.strokeRect(b, b, w - b * 2, h - b * 2);
    for (const [x, y] of [[a, a], [w - a, a], [a, h - a], [w - a, h - a]]) { c.save(); c.translate(x, y); c.rotate(Math.PI / 4); c.fillStyle = '#efe5cb'; c.fillRect(-4, -4, 8, 8); c.lineWidth = 1.2; c.strokeRect(-4, -4, 8, 8); c.restore(); }
  } else {   // tonight: the rim is burnt, one corner was bled on
    for (let i = 0; i < 9; i++) { const x = w * 0.93 + J(q * 0.9), y = h * 0.66 + J(q * 1.1), r = q * (0.03 + R() * 0.11); c.beginPath(); c.arc(x, y, r, 0, TAU); c.fillStyle = 'rgba(96,12,12,0.5)'; c.fill(); }
    for (let k = 0; k < 3; k++) { outline(); c.lineWidth = [26, 13, 5][k] * o.s; c.strokeStyle = ['rgba(40,20,6,0.2)', 'rgba(26,12,4,0.32)', 'rgba(10,5,2,0.6)'][k]; c.stroke(); }
  }
  c.restore();
}

function diamond2(c, x, y, r) { c.beginPath(); c.moveTo(x, y - r * 1.25); c.lineTo(x + r, y); c.lineTo(x, y + r * 1.25); c.lineTo(x - r, y); c.closePath(); c.fillStyle = '#f1c25a'; c.fill(); c.lineWidth = Math.max(1, r * 0.24); c.strokeStyle = 'rgba(40,20,4,0.9)'; c.stroke(); }
/** where that slip lies on a sheet of w x h units: left, top, right, bottom (the names of the places keep clear of it) */
function slipAt(w, h, o) { const x = o.m * 1.5, sw = w - x * 2, sh = Math.min(h * 0.33, Math.max(sw * 0.27, o.tS * 7.4)), y = h - o.m * (h < w * 0.7 ? 0.8 : 1.4) - sh; return [x, y, x + sw, y + sh]; }
/** PIECE 2: while he is in the convent a slip with the plan of the house lies on the lower end of the sheet: its rooms in a row, the bells of the rooms, where he stands, where the errand is */
function house2(c, w, h, era, m, o, K, line, label, mark) {
  const HOUSE = m.plan, convent = HOUSE.rooms[0][0] === 'court', now = era === 'now', [x0, y0, x1, y1] = slipAt(w, h, o), sw = x1 - x0, sh = y1 - y0, pad = o.tS * 0.9, tz = o.tS;
  c.save(); c.shadowColor = 'rgba(0,0,0,0.6)'; c.shadowBlur = 10 * o.s; c.shadowOffsetY = 4 * o.s; c.beginPath(); c.moveTo(x0, y0 + 3); c.lineTo(x0 + sw * 0.4, y0); c.lineTo(x0 + sw, y0 + 4); c.lineTo(x0 + sw - 2, y0 + sh); c.lineTo(x0 + 3, y0 + sh - 2); c.closePath(); c.fillStyle = now ? '#d9bd86' : '#f6eeda'; c.fill(); c.restore(); c.lineWidth = 1; c.strokeStyle = K.soft; c.stroke();
  const pl = m.places.find((p) => p.id === m.here), room = m.era === era ? m.section : null, goal = m.goal && m.goal.era === era && m.objective ? HOUSE.goal[m.objective] ?? null : null, top = y0 + tz * 1.75, kx = (sw - pad * 2) / HOUSE.w, ky = (y0 + sh - pad * 0.8 - top) / HOUSE.h, X = (v) => x0 + pad + v * kx, Y = (v) => top + v * ky;
  if (pl) { c.font = `800 ${tz}px ${FONTS.title}`; c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillStyle = K.ink; c.fillText(pl.name, x0 + pad, y0 + tz * 1.05); }
  for (const [id, x, y, rw, rh] of HOUSE.rooms) line([[X(x), Y(y)], [X(x + rw), Y(y)], [X(x + rw), Y(y + rh)], [X(x), Y(y + rh)]], 1.05, K.ink, true, id === room ? (now ? 'rgba(178,48,36,0.42)' : 'rgba(206,92,104,0.36)') : now ? 'rgba(120,84,44,0.22)' : 'rgba(150,146,180,0.16)');
  for (const [x, y] of HOUSE.doors) { const v = HOUSE.rooms.some((r) => y === r[2] || y === r[2] + r[4]), a = X(x), b = Y(y), g = tz * 0.42; c.beginPath(); if (v) { c.moveTo(a - g, b); c.lineTo(a + g, b); } else { c.moveTo(a, b - g); c.lineTo(a, b + g); } c.lineWidth = 4.2 * o.s; c.strokeStyle = now ? '#d9bd86' : '#f6eeda'; c.stroke(); }
  if (convent) { c.fillStyle = K.ink; for (let i = 0; i < 2; i++) for (let k = 0; k < 5; k++) { c.beginPath(); c.arc(X(1500 + k * 170), Y(i ? 2280 : 1080), 1.3 * o.s, 0, TAU); c.fill(); } }   // the pillars of the cloister, the mirrors of the corridor and of her room
  if (convent) for (const x of [2900, 3250, 4480, 4860]) line([[X(x), Y(1860)], [X(x + 170), Y(1860)]], 1.8, K.goal); if (convent) for (const x of [10290, 10540, 10790, 11040]) line([[X(x - 50), Y(2960)], [X(x + 90), Y(2960)]], 1.8, K.goal);
  for (const [, x, y] of HOUSE.bells) { const r = tz * 0.36; bellMark(c, X(x), Y(y), r, K.goal); } bellMark(c, X(HOUSE.anchor[0]), Y(HOUSE.anchor[1]), tz * 0.5, K.here);
  for (const [id, x, y, rw, rh] of HOUSE.rooms) {
    const str = m.house[id] ?? '', box = rw * kx - 4, two = str.indexOf(' ') > 0 && measure(str, tz * 0.94, 800, FONTS.title) > box, ls = two ? [str.slice(0, str.lastIndexOf(' ')), str.slice(str.lastIndexOf(' ') + 1)] : [str], cx = X(x + rw * (id === 'mirrors' ? 0.58 : 0.5)), cy = Y(y + rh * (id === 'furnace' ? 0.36 : id === 'boss' || id === 'cloister' ? 0.4 : id === 'mirrors' || id === 'chapel' ? 0.42 : 0.5)), z = Math.min(tz * 0.94, tz * 0.94 * box / Math.max(...ls.map((q) => measure(q, tz * 0.94, 800, FONTS.title))));
    for (let i = 0; i < ls.length; i++) label(ls[i], cx, cy + (i - (ls.length - 1) / 2) * z * 1.12, z, id === room ? K.here : K.ink);
    if (id === goal) mark(c, cx, Y(y) - tz * 0.1, tz * 0.46);
  }
}
/** a bell as the pen marks it on a plan */
function bellMark(c, x, y, r, col) { c.beginPath(); c.moveTo(x - r, y + r * 0.7); c.quadraticCurveTo(x - r * 0.6, y + r * 0.3, x - r * 0.55, y - r * 0.3); c.quadraticCurveTo(x - r * 0.4, y - r, x, y - r); c.quadraticCurveTo(x + r * 0.4, y - r, x + r * 0.55, y - r * 0.3); c.quadraticCurveTo(x + r * 0.6, y + r * 0.3, x + r, y + r * 0.7); c.closePath(); c.fillStyle = col; c.fill(); c.beginPath(); c.arc(x, y + r * 0.95, r * 0.26, 0, TAU); c.fill(); }

/** a round plate with the bell on it: awake = gold and lit, asleep = dull iron, post = the empty yoke */
function paintBell(c, x, y, r, state) {
  const on = state === 'awake', g = c.createRadialGradient(x, y - r * 0.3, r * 0.1, x, y, r); g.addColorStop(0, on ? '#5a3c12' : '#3a3844'); g.addColorStop(1, on ? '#1e1206' : '#14131c');
  c.beginPath(); c.arc(x, y + r * 0.08, r * 1.06, 0, TAU); c.fillStyle = 'rgba(0,0,0,0.45)'; c.fill(); c.beginPath(); c.arc(x, y, r, 0, TAU); c.fillStyle = g; c.fill();
  c.lineWidth = r * 0.11; c.strokeStyle = on ? '#f1d48a' : '#8d8ca0'; c.stroke(); c.beginPath(); c.arc(x, y, r * 0.83, 0, TAU); c.lineWidth = r * 0.035; c.strokeStyle = on ? 'rgba(255,240,200,0.6)' : 'rgba(255,255,255,0.22)'; c.stroke();
  const col = on ? '#fbe3a4' : '#a9a8ba', dk = on ? '#a8752a' : '#5c5b6e', b = r * 0.5;
  c.lineCap = 'round'; c.lineWidth = r * 0.12; c.strokeStyle = col; c.beginPath(); c.moveTo(x - b, y - b * 0.98); c.lineTo(x + b, y - b * 0.98); c.stroke();
  if (state === 'post') { c.lineWidth = r * 0.1; c.beginPath(); c.moveTo(x + b * 0.7, y - b * 0.98); c.lineTo(x + b * 0.7, y + b * 1.15); c.stroke(); c.setLineDash([r * 0.12, r * 0.12]); c.lineWidth = r * 0.06; c.beginPath(); c.arc(x - b * 0.15, y - b * 0.1, b * 0.55, 0, TAU); c.stroke(); c.setLineDash([]); return; }
  const g2 = c.createLinearGradient(x - b, 0, x + b, 0); g2.addColorStop(0, dk); g2.addColorStop(0.4, col); g2.addColorStop(1, dk); const t = y - b * 0.84, m = y + b * 0.72;
  c.beginPath(); c.moveTo(x - b * 0.86, m); c.quadraticCurveTo(x - b * 0.55, m - b * 0.4, x - b * 0.48, t + b * 0.66); c.quadraticCurveTo(x - b * 0.44, t, x, t); c.quadraticCurveTo(x + b * 0.44, t, x + b * 0.48, t + b * 0.66); c.quadraticCurveTo(x + b * 0.55, m - b * 0.4, x + b * 0.86, m); c.closePath(); c.fillStyle = g2; c.fill();
  c.beginPath(); c.arc(x, m + b * 0.14, b * 0.17, 0, TAU); c.fillStyle = col; c.fill();
}

export function createMapView(env) {
  const L = env.hud.layout, px = env.hud.px, tsz = env.hud.tsz, rd = Math.round;
  const S = { open: false, o: null, m: null, side: 0, epoch: -1, rev: -1, vw: 0, vh: 0, sel: -1, why: '', page: 0, lf: 0, ln: 0, last: null };   // side: 0 tonight · 1 that night
  const A = new Float64Array(8), T0 = 0, OUT = 1, ARM = 2, TURN = 3, SHAKE = 4, KEY = 5, WHY = 6; const G = { B: 56 };
  const deskP = pc(), headP = pc(), closeP = pc(), colP = pc(), pinP = pc(), starP = pc(), glowP = pc(), flameP = pc(), bellP = { awake: pc(), asleep: pc(), post: pc() }, side = [pc(), pc()];
  let rows = [], tabs = [], back = null, next = null, lettersIn = false, D = { on: false, id: -1 }, bakeMs = 0;
  function pc() { return { c: null, w: 0, h: 0, ok: false }; }
  const model = () => (env.model ? env.model() : null), TX = () => model()?.T ?? {};
  const sound = (n) => { try { model()?.sound?.(n); } catch { /* no audio */ } };
  function cv(p, w, h, s) { const cw = Math.max(1, Math.ceil(w * s)), ch = Math.max(1, Math.ceil(h * s)); if (!p.c) p.c = makeCanvas(cw, ch); else if (p.c.width !== cw || p.c.height !== ch) { p.c.width = cw; p.c.height = ch; } p.w = w; p.h = h; p.ok = true; const c = p.c.getContext('2d'); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, cw, ch); c.setTransform(s, 0, 0, s, 0, 0); return c; }
  const text = (c, str, x, y, size, col, weight = 500, family = FONTS.body, align = 'left') => { c.font = `${weight} ${size}px ${family}`; c.textAlign = align; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.lineWidth = Math.max(2, size * 0.17); c.strokeStyle = 'rgba(4,4,12,0.8)'; c.strokeText(str, x, y); c.fillStyle = col; c.fillText(str, x, y); };
  const era = () => (S.side ? 'past' : 'now');

  // ───────────────────────── layout ─────────────────────────
  function layout(s) {
    const M = model(), sf = s.safe ?? ZERO, m = px(12); S.epoch = L.epoch; S.rev = M ? M.rev : 0; S.vw = s.viewW; S.vh = s.viewH; S.m = M ? M.map() : null; if (!S.m) return;
    S.m.section = s.section?.id === 'stairdown' ? 'furnace' : s.section?.id ?? null; for (const p of S.m.places) if (PUT[p.id]) { p.x = PUT[p.id][0]; p.y = PUT[p.id][1]; }   // PIECE 2
    G.B = Math.ceil(Math.max(56 / L.css, px(44))); G.x0 = Math.ceil(sf.l + m); G.x1 = Math.floor(s.viewW - sf.r - m); G.y0 = Math.ceil(sf.t + px(8)); G.y1 = Math.floor(s.viewH - sf.b - px(8));
    const wMax = rd(px(1240)); if (G.x1 - G.x0 > wMax) { const c = rd((G.x0 + G.x1) / 2); G.x0 = c - (wMax >> 1); G.x1 = G.x0 + wMax; }
    G.w = G.x1 - G.x0; G.h = G.y1 - G.y0; G.hh = Math.max(G.B, rd(px(54))); G.cut = rd(px(16)); G.in = rd(px(10)); G.cw = G.B; G.cx = G.x1 - G.B - rd(px(4)); G.cy = G.y0 + ((G.hh - G.B) >> 1) + rd(px(2));
    const top = G.y0 + G.hh + rd(px(6)), hIn = G.y1 - G.in - top; G.colW = rd(clamp(G.w * 0.36, px(230), px(400))); G.sx = G.x0 + G.in; G.sy = top; G.sw = G.w - G.in * 3 - G.colW; G.sh = hIn; G.lx = G.sx + G.sw + G.in; G.ly = top; G.lh = hIn;
    // the picture: the great bell a fifth in from the left, the convent above, the sluice below - wide on a phone, tall on the Fold
    G.kx = G.sw * 0.6 / 238; G.ky = G.sh * 0.6 / 294; G.ox = G.sw * 0.21; G.oy = G.sh * 0.225 + 134 * G.ky; G.q = Math.min(G.sw * 0.088, G.sh * 0.1, px(56));
    G.wide = S.m.wide; if (G.wide) { G.kx = G.sw * 0.68 / 418; G.ky = G.sh * 0.64 / 442; G.ox = G.sw * 0.155 + 180 * G.kx; G.oy = G.sh * 0.19 + 282 * G.ky; if (G.sh < G.sw * 0.7) { G.ky *= 0.95; G.oy = G.sh * 0.235 + 282 * G.ky; } G.q = Math.min(G.sw * 0.074, G.sh * 0.082, px(50)); }   // PIECE 2: the third ring
    G.rs = Math.min(L.s, 2.6);
    tabs = []; if (S.m.night) { const tw = rd(Math.min(px(172), (G.cx - G.x0) * 0.27)), gap = rd(px(6)); for (let i = 0; i < 2; i++) tabs.push({ x: G.cx - gap - (2 - i) * (tw + gap) + gap, y: G.cy, w: tw, h: G.B }); }
    side[0].ok = side[1].ok = false; G.hb = null; bakeDesk(); bakeMarks(); bakeCol(); bakeHead(); bakeSide(S.side);
  }
  const at = (x, y) => (G.wide ? [G.ox + bendX(x) * G.kx, G.oy + bendY(y) * G.ky] : [G.ox + x * G.kx, G.oy + y * G.ky]);
  function bakeSide(i) {
    const t0 = performance.now(), c = cv(side[i], G.sw, G.sh, G.rs), T = TX().map ?? {};
    paintSheet(c, G.sw, G.sh, i ? 'past' : 'now', S.m, { q: G.q, at, s: Math.max(0.8, px(1)), m: px(16), tN: tsz(15.5, L.tmin + 2.6), tS: tsz(12.5, L.tmin + 1.2), tT: tsz(17, L.tmin + 4), T, keep: (G.marks ?? []).map((b) => [b.x - G.mr, b.y - G.mr, b.x + G.mr, b.y + G.mr]).concat(S.m.west && G.pin ? [[G.pin.x - G.mr, G.pin.y - G.mr * 2.6, G.pin.x + G.mr, G.pin.y]] : []) });
    bakeMs = performance.now() - t0;
  }
  /** the table the sheet lies on: dark boards under a candle, the frame of every screen round it */
  function bakeDesk() {
    const w = G.w, h = G.h, c = cv(deskP, w, h, Math.min(G.rs, 1.5)), R = rnd(9), bh = px(74);
    c.save(); chamfer(c, 1, 1, w - 2, h - 2, G.cut); c.clip(); c.fillStyle = '#160d09'; c.fillRect(0, 0, w, h);
    for (let y = 0, i = 0; y < h; y += bh, i++) {
      const v = 0.6 + R() * 0.5, g = c.createLinearGradient(0, y, 0, y + bh); g.addColorStop(0, `rgba(${rd(66 * v)},${rd(40 * v)},${rd(24 * v)},0.95)`); g.addColorStop(1, `rgba(${rd(38 * v)},${rd(22 * v)},${rd(14 * v)},0.95)`); c.fillStyle = g; c.fillRect(0, y, w, bh - 1.5);
      for (let k = 0; k < 26; k++) { const yy = y + R() * bh, xx = R() * w, l = w * (0.1 + R() * 0.4); c.strokeStyle = R() < 0.6 ? 'rgba(10,5,2,0.32)' : 'rgba(160,104,60,0.12)'; c.lineWidth = 0.8 + R(); c.beginPath(); c.moveTo(xx, yy); c.bezierCurveTo(xx + l * 0.3, yy + (R() - 0.5) * 7, xx + l * 0.6, yy + (R() - 0.5) * 7, xx + l, yy); c.stroke(); }
    }
    let g = c.createRadialGradient(w * 0.2, h * 0.7, 0, w * 0.3, h * 0.6, w * 0.8); g.addColorStop(0, 'rgba(255,170,80,0.22)'); g.addColorStop(0.5, 'rgba(120,60,20,0.05)'); g.addColorStop(1, 'rgba(0,0,0,0.62)'); c.fillStyle = g; c.fillRect(0, 0, w, h);
    g = c.createLinearGradient(0, 0, 0, G.hh + px(10)); g.addColorStop(0, 'rgba(6,7,18,0.94)'); g.addColorStop(0.86, 'rgba(6,7,18,0.86)'); g.addColorStop(1, 'rgba(6,7,18,0)'); c.fillStyle = g; c.fillRect(0, 0, w, G.hh + px(10));
    c.restore();
    chamfer(c, 1, 1, w - 2, h - 2, G.cut); c.lineWidth = 1.4; c.strokeStyle = 'rgba(214,224,250,0.7)'; c.stroke(); chamfer(c, 4, 4, w - 8, h - 8, G.cut - 2); c.lineWidth = 0.8; c.strokeStyle = 'rgba(241,212,138,0.28)'; c.stroke();
    const B = G.B, cc = cv(closeP, B, B, L.s), r = Math.min(B * 0.42, px(23)); gem(cc, B / 2, B / 2, r, { facets: 10 }); const ib = bakeIcon('close', r * 1.5, L.s); cc.drawImage(ib.c, B / 2 - ib.w / 2, B / 2 - ib.w / 2, ib.w, ib.w);
  }
  function bakeHead() {
    const T = TX(), c = cv(headP, G.w, G.hh + px(8), L.s), ic = G.hh * 0.72, tx = px(16) + ic + px(8), ts = tsz(23, L.tmin + 7), ib = bakeIcon('map', ic, L.s);
    c.drawImage(ib.c, px(14) + ic / 2 - ib.w / 2, G.hh / 2 - ib.w / 2 + px(2), ib.w, ib.w);
    const tb = bakeText(T.map?.title ?? '지도', L.s, { size: ts, family: FONTS.title, weight: 800, fill: ['#ffffff', '#cdd5f3'], lw: 3.5, stroke: 'rgba(6,6,18,0.86)' }); c.drawImage(tb.c, tx - tb.w * 0.06, G.hh / 2 - tb.h / 2 + px(2), tb.w, tb.h);
    for (let i = 0; i < tabs.length; i++) {   // the two sides of the sheet
      const t = tabs[i], on = i === S.side, x = t.x - G.x0, y = t.y - G.y0 + px(4), h = t.h - px(8), lab = i ? T.chronicle?.past ?? '1697' : T.chronicle?.now ?? '1797', col = i ? '#ffd9de' : COL.silver;
      glassPanel(c, x, y, t.w, h, { cut: px(8), dense: on ? 0.7 : 0.2, accent: on ? 'gold' : null, shadow: false }); if (on) { chamfer(c, x, y, t.w, h, px(8)); c.lineWidth = 1.8; c.strokeStyle = COL.gold; c.stroke(); }
      const ih = h * 0.72; sprite(c, i ? 'night_past' : 'night_now', x + px(6) + ih / 2, y + h / 2, ih, ih); const goal = S.m.goal && (S.m.goal.era === 'past') === !!i && !on, room = t.w - ih - px(16) - (goal ? px(14) : 0), f = fitText(lab, tsz(13.5, L.tmin + 2), room, 800, FONTS.title, 0.6); c.globalAlpha = on ? 1 : 0.8; text(c, f.str, x + px(10) + ih, y + h / 2 + 1, f.size, col, 800, FONTS.title); c.globalAlpha = 1;
      if (goal) diamond(c, x + t.w - px(12), y + h / 2, px(5.5));   // the story wants him on the other side
    }
    if (G.hb) { const r = G.hb, x = r.x - G.x0, y = r.y - G.y0 + px(4), h = r.h - px(8), ib2 = bakeIcon('letter', h * 0.7, L.s), LT = S.m.letters; glassPanel(c, x, y, r.w, h, { cut: px(8), dense: 0.4, accent: LT.some((l) => l.isNew) ? 'gold' : null, shadow: false }); c.drawImage(ib2.c, x + px(8), y + h / 2 - ib2.w / 2, ib2.w, ib2.w); const f = fitText((T.letters?.title ?? '') + ' ' + LT.length, tsz(14.5, L.tmin + 2.4), r.w - px(22) - ib2.w, 800, FONTS.title, 0.7); text(c, f.str, x + px(14) + ib2.w, y + h / 2 + 1, f.size, '#fff3d4', 800, FONTS.title); }   // PIECE 4: six bells on a low screen: the letters' button stands beside the title
  }
  function diamond(c, x, y, r) { c.beginPath(); c.moveTo(x, y - r * 1.25); c.lineTo(x + r, y); c.lineTo(x, y + r * 1.25); c.lineTo(x - r, y); c.closePath(); const g = c.createLinearGradient(0, y - r, 0, y + r); g.addColorStop(0, '#fff4cf'); g.addColorStop(1, '#c98f2e'); c.fillStyle = g; c.fill(); c.lineWidth = Math.max(1, r * 0.2); c.strokeStyle = 'rgba(40,20,4,0.9)'; c.stroke(); c.beginPath(); c.moveTo(x, y - r * 0.7); c.lineTo(x + r * 0.5, y); c.lineTo(x, y + r * 0.7); c.lineTo(x - r * 0.5, y); c.closePath(); c.lineWidth = 0.8; c.strokeStyle = 'rgba(255,255,255,0.75)'; c.stroke(); }
  function bakeMarks() {
    const r = G.mr = Math.max(px(17), 13 / L.css), s = L.s; for (const k in bellP) { const c = cv(bellP[k], r * 2.4, r * 2.4, s); paintBell(c, r * 1.2, r * 1.2, r, k); }
    { const w = r * 2, h = r * 2.6, c = cv(pinP, w, h, s), x = w / 2, by = h - r * 0.42, cw = r * 0.27, ct = by - r * 1.05;   // where he is: his candle, standing on the sheet in a small brass dish (the flame is drawn live)
      c.save(); c.fillStyle = 'rgba(20,8,2,0.45)'; c.filter = 'none'; c.beginPath(); c.ellipse(x + r * 0.1, by + r * 0.14, r * 0.8, r * 0.25, 0, 0, TAU); c.fill(); c.restore();
      const br = c.createLinearGradient(x - r * 0.7, 0, x + r * 0.7, 0); br.addColorStop(0, '#6d4312'); br.addColorStop(0.3, '#f3cf7d'); br.addColorStop(0.55, '#b27a28'); br.addColorStop(1, '#4b2b0a');
      c.beginPath(); c.ellipse(x, by, r * 0.7, r * 0.24, 0, 0, TAU); c.fillStyle = br; c.fill(); c.lineWidth = 1.1; c.strokeStyle = '#3a1f08'; c.stroke(); c.beginPath(); c.ellipse(x, by - r * 0.05, r * 0.5, r * 0.14, 0, 0, TAU); c.fillStyle = 'rgba(40,20,4,0.55)'; c.fill();
      const wx = c.createLinearGradient(x - cw, 0, x + cw, 0); wx.addColorStop(0, '#c99a72'); wx.addColorStop(0.35, '#fff4dc'); wx.addColorStop(0.7, '#e9cfa2'); wx.addColorStop(1, '#8a5c38');
      c.beginPath(); c.moveTo(x - cw, ct + r * 0.06); c.lineTo(x - cw, by - r * 0.04); c.quadraticCurveTo(x, by + r * 0.1, x + cw, by - r * 0.04); c.lineTo(x + cw, ct); c.quadraticCurveTo(x, ct + r * 0.14, x - cw, ct + r * 0.06); c.closePath(); c.fillStyle = wx; c.fill(); c.lineWidth = 1; c.strokeStyle = 'rgba(58,28,8,0.85)'; c.stroke();
      c.beginPath(); c.moveTo(x + cw * 0.35, ct + r * 0.06); c.lineTo(x + cw * 0.3, ct + r * 0.5); c.quadraticCurveTo(x + cw * 0.62, ct + r * 0.66, x + cw * 0.86, ct + r * 0.46); c.lineTo(x + cw, ct); c.closePath(); c.fillStyle = 'rgba(255,248,226,0.85)'; c.fill();
      c.beginPath(); c.moveTo(x, ct + r * 0.06); c.lineTo(x + r * 0.02, ct - r * 0.14); c.lineWidth = 1.6; c.strokeStyle = '#2a1408'; c.stroke(); pinP.top = h - (ct - r * 0.08); }
    { const w = r * 0.7, h = r * 1.15, c = cv(flameP, w, h, s), x = w / 2, g = c.createLinearGradient(0, h, 0, 0); g.addColorStop(0, '#ff9a2e'); g.addColorStop(0.35, '#ffe08a'); g.addColorStop(0.7, '#ffc04a'); g.addColorStop(1, 'rgba(255,120,30,0.55)');
      c.beginPath(); c.moveTo(x, 1); c.bezierCurveTo(x + w * 0.1, h * 0.36, x + w * 0.42, h * 0.5, x + w * 0.34, h * 0.8); c.quadraticCurveTo(x + w * 0.2, h - 1, x, h - 1); c.quadraticCurveTo(x - w * 0.2, h - 1, x - w * 0.34, h * 0.8); c.bezierCurveTo(x - w * 0.42, h * 0.5, x - w * 0.1, h * 0.36, x, 1); c.closePath(); c.fillStyle = g; c.fill(); c.beginPath(); c.ellipse(x, h * 0.74, w * 0.15, h * 0.18, 0, 0, TAU); c.fillStyle = 'rgba(255,255,240,0.95)'; c.fill(); }
    { const w = r * 1.5, c = cv(starP, w, w * 1.2, s); diamond(c, w / 2, w * 0.6, w * 0.34); }
    { const c = cv(glowP, 64, 64, 1), g = c.createRadialGradient(32, 32, 2, 32, 32, 32); g.addColorStop(0, 'rgba(255,196,96,0.9)'); g.addColorStop(0.4, 'rgba(255,150,50,0.4)'); g.addColorStop(1, 'rgba(255,120,30,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); }
    // where the live marks stand on the sheet: the bell over its place, the pin at its left, the gold mark at its right
    const P = {}; for (const p of S.m.places) P[p.id] = at(p.x, p.y);
    G.marks = S.m.bells.map((b) => { const p = P[b.place], road = b.id !== 'big_bell'; if (b.id === 'hill_bell') return { b, x: rd(p[0] - G.q * 0.72), y: rd(p[1] - G.q * 0.62 - r * 0.5) }; if (b.id === 'bridge_bell') return { b, x: rd(p[0] + G.q * 0.62), y: rd(p[1] - G.q * 0.9 - r * 0.5) }; if (road && (S.m.bells.length > 3 || P.rosehill) && G.sh < G.sw * 0.7) return { b, x: rd(p[0] + G.q * (G.wide ? -1.35 : 1.3)), y: rd(p[1] + G.q * (G.wide ? 0.14 : -0.02)) }; return { b, x: rd(p[0] + (road ? G.q * 0.5 : G.q * 0.08)), y: rd(p[1] - G.q * (road ? 0.62 : 1.45) - r * (road ? 0.5 : 0.35)) }; });
    G.pin = S.m.here && P[S.m.here] ? { x: rd(P[S.m.here][0] - G.q * (G.marks.some((k) => k.b.id === 'hill_bell' && k.b.place === S.m.here) ? 1.72 : 0.98)), y: rd(P[S.m.here][1] - G.q * 0.18) } : null; G.star = S.m.goal && P[S.m.goal.place] ? { x: rd(P[S.m.goal.place][0] + G.q * 1.12), y: rd(P[S.m.goal.place][1] - G.q * 0.5) } : null;
    if (S.m.west && G.pin && S.m.here === 'fort') { const f = P.fort; G.pin.x = rd(f[0] + G.q * 1.5); if (G.star && S.m.goal.place === 'fort') G.star.x = rd(f[0] + G.q * 2.35); }   // PIECE 4: left of the fort stands the name of the pass
    if (S.m.west && S.m.house) { const top = slipAt(G.sw, G.sh, slipO())[1] - G.mr * 0.8; for (const k of G.marks) if (k.y > top) k.y = rd(top); }   // PIECE 4: a bell whose place lies under the slip hangs on its rim, off the plan
  }
  const slipO = () => ({ s: Math.max(0.8, px(1)), m: px(16), tS: tsz(12.5, L.tmin + 1.2) });
  const hintNow = () => {
    const H = TX().map?.hint ?? {}, m = S.m; if (S.why) return S.why === 'room' ? m.room : H[S.why] ?? '';
    if (era() !== m.era) return H.night ?? ''; if (!m.awake) return H.none ?? ''; const b = S.sel >= 0 ? m.bells[S.sel] : null;
    return b ? (b.go === 'ok' ? H.again : b.go === 'room' ? m.room : H[b.go]) ?? '' : m.at ? (m.bells.some((q) => q.go === 'ok') ? H.pick : H.here) ?? '' : m.room || (H.nobell ?? '');
  };
  /** the column: where the story wants him, the bells, one line of help, the letters */
  function bakeCol() {
    const T = TX(), TM = T.map ?? {}, w = G.colW, h = G.lh, c = cv(colP, w, h, L.s), tN = tsz(16, L.tmin + 3.2), tB = tsz(13.5, L.tmin + 2), tS = tsz(12.5, L.tmin + 1.2), p = px(12), iw = w - p * 2, lh = tB * 1.45; rows = []; back = null; next = null; G.hb = null;
    glassPanel(c, 2, 2, w - 4, h - 4, { cut: px(10), dense: 0.86, shadow: false });
    let y = p * 0.9; const LT = S.m.letters, head = (str, extra) => { text(c, str, p, y + tS * 0.75, tS, COL.gold, 800, FONTS.title); const x = p + measure(str, tS, 800, FONTS.title) + px(8); if (extra) text(c, fitText(extra, tS * 0.94, w - x - p, 600).str, x, y + tS * 0.78, tS * 0.94, DIM, 600); else { c.fillStyle = 'rgba(241,212,138,0.4)'; c.fillRect(x, y + tS * 0.75, Math.max(0, w - p - x), 1); } y += tS * 1.65; };
    const letters = (withText) => { head(T.letters?.title ?? '', withText ? T.letters?.from ?? '' : ''); const from = withText ? S.lf : 0, end = h - p - G.B - px(2); S.ln = 0; for (let li = from; li < LT.length; li++) { const l = LT[li], ll = wrapLines(l.text, iw - px(24), tB, 500); if (withText && li > from && y + tN * 1.7 + ll.length * lh > end) { S.ln = li; break; }   // PIECE 4: more letters than the column holds: they lie in pages
      c.save(); chamfer(c, p, y, iw, tN * 1.7 + ll.length * lh, px(7)); const gp = c.createLinearGradient(0, y, 0, y + tN * 1.7 + ll.length * lh); gp.addColorStop(0, '#efe2c0'); gp.addColorStop(1, '#c9ae7a'); c.fillStyle = gp; c.fill(); c.lineWidth = 1.2; c.strokeStyle = 'rgba(70,42,14,0.8)'; c.stroke(); c.restore();
      const inkT = (str, y1, z, wt, fam) => { c.font = `${wt} ${z}px ${fam}`; c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillStyle = '#2b170c'; c.fillText(str, p + px(12), y1); }; inkT(l.title, y + tN * 0.88, tN * 0.95, 800, FONTS.title); for (let i = 0; i < ll.length; i++) inkT(ll[i], y + tN * 1.45 + lh * (i + 0.5) - lh * 0.1, tB, 600, FONTS.body); y += tN * 1.7 + ll.length * lh + px(6); } };
    if (S.page === 1 && LT.length) {
      letters(true); const more = S.ln > 0 || S.lf > 0, bw = more ? rd((iw - px(6)) * 0.62) : iw; back = { x: G.lx + p, y: G.ly + h - p - G.B, w: bw, h: G.B }; next = more ? { x: G.lx + p + bw + px(6), y: back.y, w: iw - bw - px(6), h: G.B } : null;
      glassPanel(c, p, h - p - G.B + 2, bw, G.B - 4, { cut: px(8), dense: 0.4, shadow: false }); text(c, TM.title ?? '', p + bw / 2, h - p - G.B / 2, tN, COL.silver, 800, FONTS.title, 'center');
      if (next) { const x = next.x - G.lx, q = px(6), ax = x + next.w / 2, ay = h - p - G.B / 2; glassPanel(c, x, h - p - G.B + 2, next.w, G.B - 4, { cut: px(8), dense: 0.4, accent: 'gold', shadow: false }); c.beginPath(); c.moveTo(ax - q * 0.7, ay - q * 1.4); c.lineTo(ax + q * 0.7, ay); c.lineTo(ax - q * 0.7, ay + q * 1.4); c.lineWidth = 2.4; c.strokeStyle = COL.gold; c.stroke(); }
      return; }
    if (S.m.rest) { const gl = wrapLines(S.m.rest, iw, tN * 0.98, 700); for (let i = 0; i < gl.length; i++) text(c, gl[i], p, y + tN * (0.72 + i * 1.4), tN * 0.98, '#fff6e0', 700); y += gl.length * tN * 1.4 + px(12); }   // MEND2: the chapter's story is told: nothing to go to, one sentence says so
    if (S.m.goal && S.m.goal.text) { head(TM.goal ?? ''); const gl = wrapLines(S.m.goal.text, iw - px(26), tN * 0.98, 700); diamond(c, p + px(9), y + tN * 0.72, px(6.5)); for (let i = 0; i < gl.length; i++) text(c, gl[i], p + px(24), y + tN * (0.72 + i * 1.4), tN * 0.98, '#fff6e0', 700); y += gl.length * tN * 1.4 + px(12); }
    head(TM.bells ?? '');
    const two = S.m.bells.length > 2 && y + S.m.bells.length * (G.B + px(5)) + lh * 1.2 + px(14) + (LT.length ? G.B : 0) > h - p * 0.7, y00 = y, w2 = (iw - px(6)) / 2, full = two && LT.length > 0 && S.m.bells.length > 5, RH = full ? Math.ceil(Math.max(56 / L.css, Math.min(G.B, (h - p * 0.7 - y - tB * 3.2) / Math.ceil(S.m.bells.length / 2) - px(5)))) : G.B, RG = full ? px(1.5) : px(5);   // (full, PIECE 4: a third row of bells: the rows are as low as a finger allows, the letters' button goes up beside the title)   // PIECE 2: four bells on a low screen stand two by two, the name in two lines
    if (two) { for (let i = 0; i < S.m.bells.length; i++) {
      const b = S.m.bells[i], sel = i === S.sel, rh = RH, x = p + (i % 2) * (w2 + px(6)), y1 = y00 + (i >> 1) * (rh + RG), go = b.go === 'ok' && era() === S.m.era, here = b.go === 'here' && era() === S.m.era; rows.push({ i, id: b.id, x: G.lx + x, y: G.ly + y1, w: w2, h: rh });
      glassPanel(c, x, y1 + 2, w2, rh - 5, { cut: px(8), dense: sel ? 0.6 : 0.3, accent: sel || go ? 'gold' : null, shadow: false }); if (sel) { chamfer(c, x, y1 + 2, w2, rh - 5, px(8)); c.lineWidth = 2; c.strokeStyle = COL.gold; c.stroke(); }
      const mr = Math.min(rh * 0.25, px(15)), tx = x + px(12) + mr * 2, room = w2 - px(16) - mr * 2, k0 = b.name.lastIndexOf(' '), k = b.name.length - k0 < 3 ? b.name.lastIndexOf(' ', k0 - 1) : k0, z = Math.min(tS * 1.04, rh * 0.25), st = here ? TM.here ?? '' : b.mine ? TM.mine ?? '' : TM.state?.[b.state] ?? '', col = b.state === 'awake' ? '#fff3d4' : COL.silverDim; paintBell(c, x + px(7) + mr, y1 + rh / 2, mr, b.state);
      for (const [q, v] of [[k > 0 ? b.name.slice(0, k) : b.name, 0.25], [k > 0 ? b.name.slice(k + 1) : '', 0.5]]) { const f = fitText(q, z, room, 800, FONTS.title, 0.8); text(c, f.str, tx, y1 + rh * v, f.size, col, 800, FONTS.title); } const f2 = fitText(st, tS * 0.96, room, 600, FONTS.body, 0.8); text(c, f2.str, tx, y1 + rh * 0.77, f2.size, here ? '#ffb7bf' : b.state === 'awake' ? COL.gold : DIM, 600);
    } y = y00 + Math.ceil(S.m.bells.length / 2) * (RH + RG); }
    else for (let i = 0; i < S.m.bells.length; i++) {
      const b = S.m.bells[i], sel = i === S.sel, rh = G.B, go = b.go === 'ok' && era() === S.m.era, r = { i, id: b.id, x: G.lx + p, y: G.ly + y, w: iw, h: rh }; rows.push(r);
      glassPanel(c, p, y + 2, iw, rh - 5, { cut: px(8), dense: sel ? 0.6 : 0.3, accent: sel || go ? 'gold' : null, shadow: false }); if (sel) { chamfer(c, p, y + 2, iw, rh - 5, px(8)); c.lineWidth = 2; c.strokeStyle = COL.gold; c.stroke(); }
      const mr = Math.min(rh * 0.36, px(20)); paintBell(c, p + px(8) + mr, y + rh / 2, mr, b.state);
      const tx = p + px(16) + mr * 2, st = b.go === 'here' && era() === S.m.era ? TM.here ?? '' : TM.state?.[b.state] ?? '', sub = b.mine ? st + ' · ' + (TM.mine ?? '') : st, room = iw - (tx - p) - px(8) - (go ? px(20) : 0), f = fitText(b.name, tN, room, 800, FONTS.title, 0.7);
      text(c, f.str, tx, y + rh * 0.34, f.size, b.state === 'awake' ? '#fff3d4' : COL.silverDim, 800, FONTS.title); const f2 = fitText(sub, tS, room, 600, FONTS.body, 0.8); text(c, f2.str, tx, y + rh * 0.7, f2.size, b.go === 'here' && era() === S.m.era ? '#ffb7bf' : b.state === 'awake' ? COL.gold : DIM, 600);
      if (go) { const q = px(5), ax = p + iw - px(14), ay = y + rh / 2; c.beginPath(); c.moveTo(ax - q, ay - q * 1.5); c.lineTo(ax + q, ay); c.lineTo(ax - q, ay + q * 1.5); c.lineWidth = 2.2; c.strokeStyle = COL.gold; c.stroke(); }
      y += rh + px(5);
    }
    // (MEND2: an odd number of bells leaves half a row free: the letters stand there and the line of help has the foot to itself)
    y += full ? 0 : px(4); const cell = two && LT.length > 0 && S.m.bells.length % 2 === 1, foot = h - p * 0.7 - (LT.length && !cell && !full ? G.B + px(4) : 0) - y, hs = hintNow(); let hz = tB, hl = wrapLines(hs, iw, hz, 600); while (hl.length * hz * 1.45 > foot && hz > tB * 0.82) { hz *= 0.97; hl = wrapLines(hs, iw, hz, 600); } const again = S.sel >= 0 && !S.why && S.m.bells[S.sel]?.go === 'ok'; for (let i = 0; i < hl.length; i++) text(c, hl[i], p, y + hz * 1.45 * (i + 0.5), hz, S.why ? '#ffb0bc' : again ? COL.gold : TXT, 600); y += hl.length * hz * 1.45 + px(10);   // (MEND2: the line of help is set smaller before it runs under the letters)
    if (!LT.length && h - y > px(150)) { const r = Math.min((h - y) * 0.36, w * 0.3), by = y + (h - y) * 0.5; c.save(); c.globalAlpha = 0.2; for (let i = 0; i < 4; i++) { c.beginPath(); c.arc(w / 2, by, r * (0.62 + i * 0.16), 0, TAU); c.lineWidth = 1.4 - i * 0.25; c.strokeStyle = COL.gold; c.stroke(); } c.globalAlpha = 0.26; paintBell(c, w / 2, by, r * 0.5, 'awake'); c.restore(); }   // (nothing more to say: the great bell, cut into the glass)
    // the letters: written out when the column has room for them, else one row that turns the column over
    lettersIn = false; if (full) { const tx = G.x0 + px(16) + G.hh * 0.72 + px(8) + measure(TM.title ?? '', tsz(23, L.tmin + 7), 800, FONTS.title) + px(20), r = (tabs[0] ? tabs[0].x : G.cx) - px(8); back = G.hb = { x: rd(Math.max(tx, r - px(190))), y: G.cy, w: rd(Math.min(px(190), r - tx)), h: G.B }; }
    else if (LT.length) {
      let need = tS * 1.65; for (const l of LT) need += tN * 1.7 + wrapLines(l.text, iw - px(24), tB, 500).length * lh + px(6);
      if (y + need < h - p * 0.6) { letters(true); lettersIn = true; }
      else { const by = cell ? y00 + (S.m.bells.length >> 1) * (G.B + px(5)) : Math.min(y, h - p * 0.7 - G.B), bx = cell ? p + w2 + px(6) : p, bw = cell ? w2 : iw; back = { x: G.lx + bx, y: G.ly + by, w: bw, h: G.B }; glassPanel(c, bx, by + 2, bw, G.B - 4, { cut: px(8), dense: 0.4, accent: LT.some((l) => l.isNew) ? 'gold' : null, shadow: false }); const ib = bakeIcon('letter', G.B * 0.62, L.s); c.drawImage(ib.c, bx + px(8), by + G.B / 2 - ib.w / 2, ib.w, ib.w); const f = fitText((T.letters?.title ?? '') + ' ' + LT.length, tN, bw - px(24) - ib.w, 800, FONTS.title, 0.7); text(c, f.str, bx + px(16) + ib.w, by + G.B / 2, f.size, '#fff3d4', 800, FONTS.title); }
    }
  }

  // ───────────────────────── open / close / press ─────────────────────────
  function show(o, s) {
    const M = model(); if (!M || !M.map || !s || s.cross || s.loading || s.message) return false; const m = M.map(); if (!m) return false;
    S.open = true; S.o = o ?? null; S.sel = -1; S.why = ''; S.page = 0; S.lf = 0; S.side = m.era === 'past' ? 1 : 0; A.fill(0); D.on = false; layout(s); sound('ui.open'); return true;
  }
  function shut(quiet) {
    if (!S.open) return; const o = S.o; S.open = false; S.o = null; A[OUT] = OUT_T; D.on = false; if (lettersIn) model()?.lettersSeen?.();
    if (!quiet) { sound('ui.close'); try { o?.onClose?.(); } catch (e) { console.error('[v2ui] map onClose', e); } }
  }
  function turn(i) { if (i === S.side || !tabs.length || A[TURN] > 0) return; S.side = i; S.sel = -1; S.why = ''; A[TURN] = TURN_T; if (!side[i].ok) bakeSide(i); bakeHead(); bakeCol(); sound('ui.tab'); }
  /** a bell was pressed (a row, its mark on the sheet, or by key): the first press chooses, the second rings and he is on his way */
  function press(i) {
    const b = S.m.bells[i]; if (!b) return;
    if (era() !== S.m.era) { S.why = 'night'; A[WHY] = 3; sound('ui.deny'); bakeCol(); return; }
    if (S.sel !== i) { S.sel = i; S.why = b.go === 'ok' ? '' : b.go; A[WHY] = 3.5; A[ARM] = 0; sound(b.go === 'ok' ? 'ui.move' : 'ui.deny'); if (b.go !== 'ok') A[SHAKE] = 0.25; bakeCol(); return; }
    if (A[ARM] < 0.12) return;   // (the same press, doubled by a bounce)
    const r = b.go === 'ok' ? model().travel(b.id) : b.go; S.last = { id: b.id, r };
    if (r === 'ok') { shut(true); return; }
    S.why = r; A[WHY] = 3.5; A[SHAKE] = 0.25; sound('ui.deny'); bakeCol();
  }
  const inR = (x, y, r) => !!r && x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
  function tap(x, y) {
    if (x >= G.cx && x <= G.cx + G.cw && y >= G.cy && y <= G.cy + G.cw) { shut(false); return; }
    for (let i = 0; i < tabs.length; i++) if (inR(x, y, tabs[i])) { turn(i); return; }
    for (const r of rows) if (inR(x, y, r)) { press(r.i); return; }
    if (S.page && inR(x, y, next)) { S.lf = S.ln; sound('ui.tab'); bakeCol(); return; }
    if (inR(x, y, back)) { S.page = S.page ? 0 : 1; S.lf = 0; if (S.page) model()?.lettersSeen?.(); sound('ui.tab'); bakeCol(); return; }
    const hr = Math.max(28 / L.css, G.mr); let best = -1, bd = hr * hr; for (let i = 0; i < G.marks.length; i++) { const k = G.marks[i], dx = x - G.sx - k.x, dy = y - G.sy - k.y, d = dx * dx + dy * dy; if (d < bd) { bd = d; best = i; } } if (best >= 0) { press(best); return; }
    if (S.sel >= 0 || S.why) { S.sel = -1; S.why = ''; bakeCol(); }
  }
  function free() { for (const p of [deskP, headP, colP, side[0], side[1]]) if (p.c) { p.c.width = 1; p.c.height = 1; p.ok = false; } S.epoch = -1; }

  return {
    get open() { return S.open ? 'map' : null; }, show, close() { shut(false); },
    down(x, y, id) { if (!S.open || A[T0] < 0.05) return; D.on = true; D.id = id; D.x = x; D.y = y; },
    move(x, y, id) { if (D.on && id === D.id && Math.hypot(x - D.x, y - D.y) > 22 / L.css) { const dx = x - D.x, dy = y - D.y; D.on = false; if (Math.abs(dx) > Math.abs(dy) * 1.4 && D.x < G.lx) turn(S.side ? 0 : 1); } },   // (a swipe across the sheet turns it over)
    up(x, y, id, cancel) { if (!D.on || id !== D.id) return; D.on = false; if (!cancel && S.open) tap(D.x, D.y); },
    update(dt, s) {
      if (A[OUT] > 0) { A[OUT] = Math.max(0, A[OUT] - dt); if (A[OUT] <= 0 && !S.open) free(); }
      if (!S.open) return; const M = model(); if (!M) { shut(false); return; }
      if (S.epoch !== L.epoch || S.rev !== M.rev || S.vw !== s.viewW || S.vh !== s.viewH) { layout(s); if (!S.m) { shut(false); return; } }
      A[T0] += dt; A[ARM] += dt; A[KEY] += dt; if (A[TURN] > 0) A[TURN] = Math.max(0, A[TURN] - dt); if (A[SHAKE] > 0) A[SHAKE] = Math.max(0, A[SHAKE] - dt);
      if (S.why && (A[WHY] -= dt) <= 0) { S.why = ''; if (S.sel >= 0 && S.m.bells[S.sel]?.go !== 'ok') S.sel = -1; bakeCol(); }
      if (A[T0] > OPEN_T + 0.05 && tabs.length && !side[S.side ? 0 : 1].ok) bakeSide(S.side ? 0 : 1);   // the other side, once this one lies there
      const inp = env.input; if (!inp || !inp.pressed || A[KEY] < 0.12) return; const n = S.m.bells.length;
      if (inp.pressed('up') || inp.pressed('down')) { if (n) { const d = inp.pressed('down') ? 1 : -1, i = S.sel < 0 ? (d > 0 ? 0 : n - 1) : (S.sel + d + n) % n; press(i); } }
      else if (inp.pressed('left') || inp.pressed('right')) turn(inp.pressed('right') ? 1 : 0);
      else if (inp.pressed('confirm') || inp.pressed('attack')) { if (S.sel < 0) { const i = S.m.bells.findIndex((b) => b.go === 'ok'); press(i < 0 ? 0 : i); } else { A[ARM] = 1; press(S.sel); } }
      else if (inp.pressed('cancel') || inp.pressed('menu')) { if (S.page) { S.page = 0; S.lf = 0; bakeCol(); } else shut(false); }
    },
    draw(ctx, s) {
      if (!S.open && A[OUT] <= 0) return; if (S.open && (S.epoch !== L.epoch || S.vw !== s.viewW || S.vh !== s.viewH)) layout(s); if (!deskP.ok || !S.m) return;
      const a = S.open ? clamp(A[T0] / OPEN_T, 0, 1) : A[OUT] / OUT_T, rise = S.open && a < 1 ? rd((1 - a) * G.in) : 0, t = A[T0];
      ctx.globalAlpha = 0.84 * a; ctx.fillStyle = '#04050c'; ctx.fillRect(0, 0, s.viewW, s.viewH); ctx.globalAlpha = a;
      ctx.drawImage(deskP.c, G.x0, G.y0 + rise, deskP.w, deskP.h); ctx.drawImage(headP.c, G.x0, G.y0 + rise, headP.w, headP.h); ctx.drawImage(closeP.c, G.cx, G.cy + rise, closeP.w, closeP.h);
      const shx = A[SHAKE] > 0 ? rd(Math.sin(A[SHAKE] * 60) * px(4) * (A[SHAKE] / 0.25)) : 0; ctx.drawImage(colP.c, G.lx + shx, G.ly + rise, colP.w, colP.h);
      // the sheet; while it is turned over it stands on its edge and the other side comes round
      const k = A[TURN] > 0 ? 1 - A[TURN] / TURN_T : 1, half = k < 0.5, i = half ? 1 - S.side : S.side, sc = k >= 1 ? 1 : Math.max(0.02, Math.abs(Math.cos(k * Math.PI))), P = side[i], sy = G.sy + rise;
      if (P.ok) { if (sc < 1) { const w = P.w * sc; ctx.drawImage(P.c, G.sx + (P.w - w) / 2, sy - (1 - sc) * px(6), w, P.h + (1 - sc) * px(12)); } else ctx.drawImage(P.c, G.sx, sy, P.w, P.h); }
      const ma = k < 1 ? clamp((k - 0.8) * 5, 0, 1) : 1;
      if (!S.side) { const f = 0.13 + 0.035 * Math.sin(t * 7.3) * Math.sin(t * 3.1) + 0.02 * Math.sin(t * 17); ctx.globalAlpha = a * f * sc; const gw = G.sw * 1.1; ctx.drawImage(glowP.c, G.sx - gw * 0.4, sy + G.sh * 0.68 - gw / 2, gw, gw); }   // the candle by the sheet
      if (ma > 0) {
        for (let j = 0; j < G.marks.length; j++) {
          const K = G.marks[j], x = G.sx + K.x, y = sy + K.y, b = bellP[K.b.state], on = K.b.state === 'awake';
          if (on) for (let q = 0; q < 2; q++) { const u = (t * 0.45 + q * 0.5 + j * 0.3) % 1; ctx.globalAlpha = a * ma * (1 - u) * 0.75; ctx.beginPath(); ctx.arc(x, y, G.mr * (1 + u * 1.5), 0, TAU); ctx.lineWidth = 2 * (1 - u) + 0.6; ctx.strokeStyle = S.side ? '#a5781e' : '#ffd98a'; ctx.stroke(); }   // an awake bell sounds on
          ctx.globalAlpha = a * ma; ctx.drawImage(b.c, x - b.w / 2, y - b.h / 2, b.w, b.h);
          if (j === S.sel) { ctx.beginPath(); ctx.arc(x, y, G.mr * 1.22 + Math.sin(t * 6) * 1.5, 0, TAU); ctx.lineWidth = 2.4; ctx.strokeStyle = '#fff2c8'; ctx.stroke(); }
        }
        if (G.star && (S.m.goal.era === 'past') === !!S.side) { const u = (t * 0.7) % 1, x = G.sx + G.star.x, y = sy + G.star.y; ctx.globalAlpha = a * ma * (1 - u) * 0.8; ctx.beginPath(); ctx.arc(x, y, G.mr * (0.5 + u * 0.9), 0, TAU); ctx.lineWidth = 1.8; ctx.strokeStyle = '#c98f2e'; ctx.stroke(); ctx.globalAlpha = a * ma; ctx.drawImage(starP.c, x - starP.w / 2, y - starP.h / 2, starP.w, starP.h); }
        if (G.pin && (S.m.era === 'past') === !!S.side) { const x = G.sx + G.pin.x, y = sy + G.pin.y, f = Math.sin(t * 11) * 0.05 + Math.sin(t * 23.7) * 0.04, fw = flameP.w * (1 - f), fh = flameP.h * (1 + f * 1.6), fy = y - pinP.top, gw = G.mr * (6.4 + f * 6); ctx.globalAlpha = a * ma * 0.8; ctx.drawImage(glowP.c, x - gw / 2, fy - gw / 2, gw, gw); ctx.globalAlpha = a * ma; ctx.drawImage(pinP.c, x - pinP.w / 2, y - pinP.h, pinP.w, pinP.h); ctx.drawImage(flameP.c, x - fw / 2 + Math.sin(t * 5) * 0.6, fy - fh, fw, fh); }
      }
      ctx.globalAlpha = 1;
    },
    /** QA: geometry in logical px */
    info() {
      if (!S.open) return null; const m = S.m;
      return { kind: 'map', t: A[T0], frame: { x: G.x0, y: G.y0, w: G.w, h: G.h }, close: { x: G.cx, y: G.cy, w: G.cw, h: G.cw }, sheet: { x: G.sx, y: G.sy, w: G.sw, h: G.sh }, column: { x: G.lx, y: G.ly, w: G.colW, h: G.lh }, side: era(), turning: A[TURN] > 0, tabs: tabs.map((q) => ({ ...q })), sel: S.sel, why: S.why, hint: hintNow(), page: S.page, letters: m.letters.map((l) => l.id), lettersIn, back: back ? { ...back } : null, next: next ? { ...next } : null,
        rows: rows.map((r) => ({ ...r, state: m.bells[r.i].state, go: m.bells[r.i].go })), marks: G.marks.map((k) => ({ id: k.b.id, x: G.sx + k.x, y: G.sy + k.y, r: G.mr })), pin: G.pin && m.era === era() ? { x: G.sx + G.pin.x, y: G.sy + G.pin.y } : null, goal: m.goal ? { ...m.goal, x: G.star ? G.sx + G.star.x : null, y: G.star ? G.sy + G.star.y : null } : null, places: m.places.map((p) => ({ id: p.id, far: p.far, now: p.now, past: p.past })), here: m.here, at: m.at, era: m.era, bakeMs, last: S.last, B: G.B };
    },
    release() { free(); for (const p of [closeP, pinP, starP, glowP, flameP, bellP.awake, bellP.asleep, bellP.post]) if (p.c) { p.c.width = 1; p.c.height = 1; p.c = null; } S.open = false; },
  };
}
