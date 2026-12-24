// v2 ui - THE WHEEL OF THE CALL (piece 4, lane CALL): who shall come? While the skill button is held and two can be called, two half discs open round the thumb: Sera above it, Bran on the side of the screen's middle.
// The rules own the time and the choice (src/v2/play/ally.js, sim.wheel); this draws it and says where the thumb is. One small canvas of its own, painted when something changes, never per frame; it opens by the compositor.
//   face (made once by the scene, game/allyshow.js; the pad hands it on as state.pad.skill.call):
//     { n, ids: ['sera', 'bran'], who, other, up, left (indices), rest: Float64Array (share of the rest that is left, 0 = ready), able: Uint8Array, free, on, moved, choice (-1 = the middle), pick (written here: undefined | -1 | index) }
//   createWheel({ mount, dpr }) -> { set(face), at(cx, cy, bounds, labelPx, left), down(x, y), move(x, y), up(), tick(shown), portraits(map), metrics(), release() }
import { plate, clamp, TAU, COL, FONTS } from './draw.js';
import { icon } from './icons.js';

/** px (CSS): the free middle, the outer edge (a half disc is 78 deep), where the thumb begins to choose · degrees each disc is open, from the line between the two */
export const DISC = { hole: 34, r: 112, dead: 24, open: 97, gap: 2.5 };
export const NAME = { sera: '세라', bran: '브란' };
/** what the button of a call is called: what the one on it brings (screens.callers of the sheet; the lessons say 「등불」 and 「방패」) */
export const BUTTON = { sera: '등불', bran: '방패' };
const FACE = { x: 0.6, y: 0.255, w: 0.44 }, RAD = Math.PI / 180, PAD = 14;

/** Bran's sign until his bust is there: a pale gold half sun, risen over a line, on cobalt. It fills a circle of radius q round (x, y) */
export function halfSun(ctx, x, y, q, ground = true) {
  if (ground) { const g = ctx.createRadialGradient(x, y - q * 0.4, q * 0.1, x, y, q); g.addColorStop(0, '#3c68cf'); g.addColorStop(0.6, '#1c3a90'); g.addColorStop(1, '#0b1a4c'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, q, 0, TAU); ctx.fill(); }
  const by = y + q * 0.3, r = q * 0.36, e = ctx.createLinearGradient(0, y - q * 0.8, 0, by); e.addColorStop(0, '#fffbe6'); e.addColorStop(1, '#ecc775');
  ctx.fillStyle = e; ctx.strokeStyle = e; ctx.beginPath(); ctx.arc(x, by, r, Math.PI, TAU); ctx.closePath(); ctx.fill();
  for (let i = 0; i < 7; i++) { const a = -Math.PI + (i + 0.5) * Math.PI / 7, c = Math.cos(a), s = Math.sin(a), l = i % 2 === 1 ? 0.86 : 0.74, w = q * 0.075; ctx.beginPath(); ctx.moveTo(x + c * r * 1.24 - s * w, by + s * r * 1.24 + c * w); ctx.lineTo(x + c * q * l, by + s * q * l); ctx.lineTo(x + c * r * 1.24 + s * w, by + s * r * 1.24 - c * w); ctx.closePath(); ctx.fill(); }
  ctx.lineWidth = Math.max(1, q * 0.085); ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x - q * 0.66, by + q * 0.14); ctx.lineTo(x + q * 0.66, by + q * 0.14); ctx.stroke(); ctx.beginPath(); ctx.moveTo(x - q * 0.36, by + q * 0.34); ctx.lineTo(x + q * 0.36, by + q * 0.34); ctx.stroke(); ctx.lineCap = 'butt';
}
/** the round face of one who can be called: the bust, else the sign (the lantern, the half sun) */
export function faceOf(ctx, id, im, x, y, q, rim = COL.gold, dim = false) {
  ctx.beginPath(); ctx.arc(x, y, q + 1.6, 0, TAU); ctx.fillStyle = 'rgba(4,5,16,0.86)'; ctx.fill(); const a = ctx.globalAlpha; if (dim) ctx.globalAlpha = a * 0.5;
  if (im && im.complete && im.naturalWidth) {
    ctx.save(); ctx.beginPath(); ctx.arc(x, y, q, 0, TAU); ctx.clip(); ctx.fillStyle = id === 'bran' ? '#1c3a90' : '#1b2142'; ctx.fillRect(x - q, y - q, q * 2, q * 2);
    const s = im.naturalWidth * FACE.w, k = q * 2 / s; ctx.drawImage(im, im.naturalWidth * FACE.x - s / 2, im.naturalHeight * FACE.y - s / 2, s, s, x - q, y - q, s * k, s * k); ctx.restore();
  } else if (id === 'bran') halfSun(ctx, x, y, q);
  else { ctx.fillStyle = '#1b2142'; ctx.beginPath(); ctx.arc(x, y, q, 0, TAU); ctx.fill(); if (id === 'sera') icon(ctx, 'lantern', x, y, q * 1.5); }
  ctx.globalAlpha = a; ctx.beginPath(); ctx.arc(x, y, q, 0, TAU); ctx.lineWidth = Math.max(1.2, q * 0.08); ctx.strokeStyle = rim; ctx.stroke();
}
/** what is left of a rest, as a dark fan over a round face (k = 1 just begun .. 0 over) */
export function restFan(ctx, x, y, q, k) {
  if (!(k > 0)) return; const a0 = -TAU / 4, a1 = a0 + TAU * (1 - clamp(k, 0, 1)); ctx.fillStyle = 'rgba(4,6,16,0.66)'; ctx.beginPath(); ctx.moveTo(x, y); ctx.arc(x, y, q, a1, a0 + TAU); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(235,242,255,0.85)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a1) * q, y + Math.sin(a1) * q); ctx.stroke();
}

export function createWheel({ mount, dpr }) {
  const cv = document.createElement('canvas'), ctx = cv.getContext('2d'), size = (DISC.r + PAD) * 2; cv.className = 'v2wheel'; cv.setAttribute('aria-hidden', 'true');
  cv.style.cssText = 'position:fixed;left:0;top:0;z-index:13;pointer-events:none;display:none;opacity:0;transform-origin:50% 50%;will-change:transform,opacity;'; mount.appendChild(cv);
  const S = { on: false, cx: 0, cy: 0, x: 0, y: 0, px: 0, py: 0, held: false, left: false, labelPx: 10.5, sig: -1, face: null, im: null, s: 0, paints: 0, keys: false }, sign = () => (S.left ? 1 : -1);
  function disc(i, up, face) {   // up: the one above; else the one toward the middle of the screen
    const id = face.ids[i], sel = face.choice === i, can = face.able[i] === 1, c = DISC.r + PAD, m = sign(), line = up ? -90 + m * 45 : -90 + m * 45, a0 = (line - m * DISC.gap) * RAD, a1 = (line - m * DISC.open) * RAD, b0 = (line + m * DISC.gap) * RAD, b1 = (line + m * DISC.open) * RAD;
    const f = up ? a0 : b0, t = up ? a1 : b1, cw = t > f, R = DISC.r + (sel ? 7 : 0), H = DISC.hole; ctx.beginPath(); ctx.arc(c, c, R, f, t, !cw); ctx.arc(c, c, H, t, f, cw); ctx.closePath();
    const g = ctx.createRadialGradient(c, c, H, c, c, R);
    if (sel && id === 'bran') { g.addColorStop(0, 'rgba(24,44,110,0.94)'); g.addColorStop(1, 'rgba(58,104,214,0.94)'); } else if (sel) { g.addColorStop(0, 'rgba(92,52,14,0.94)'); g.addColorStop(1, 'rgba(208,138,48,0.94)'); } else { g.addColorStop(0, 'rgba(8,10,24,0.9)'); g.addColorStop(1, 'rgba(30,36,66,0.88)'); }
    ctx.fillStyle = g; ctx.fill(); ctx.lineJoin = 'round'; ctx.lineWidth = sel ? 2.6 : 1.3; ctx.strokeStyle = sel ? '#ffe6a4' : 'rgba(224,232,255,0.7)'; ctx.stroke();
    if (sel) { ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(255,246,214,0.5)'; ctx.beginPath(); ctx.arc(c, c, R - 5, f + (cw ? 0.05 : -0.05), t - (cw ? 0.05 : -0.05), !cw); ctx.stroke(); }
    const mid = (f + t) / 2, x = c + Math.cos(mid) * 76, y = c + Math.sin(mid) * 76 - (up ? 5 : 9), q = sel ? 25 : 23; faceOf(ctx, id, S.im?.[id] ?? null, x, y, q, sel ? '#ffe6a4' : can ? COL.gold : 'rgba(170,180,210,0.6)', !can); restFan(ctx, x, y, q, face.rest[i]);
    plate(ctx, NAME[id] ?? id, x, y + q + S.labelPx * 0.72, Math.max(12, S.labelPx * 1.15), sel ? { rim: '#ffe6a4', color: '#fff3cf' } : { alpha: can ? 1 : 0.55 });
  }
  function paint(face) {
    const s = dpr(); if (S.s !== s) { S.s = s; cv.width = cv.height = Math.ceil(size * s); cv.style.width = cv.style.height = size + 'px'; }
    ctx.setTransform(s, 0, 0, s, 0, 0); ctx.clearRect(0, 0, size, size); const c = size / 2;
    const g = ctx.createRadialGradient(c, c, DISC.hole, c, c, c); g.addColorStop(0, 'rgba(3,4,12,0.34)'); g.addColorStop(0.8, 'rgba(3,4,12,0.26)'); g.addColorStop(1, 'rgba(3,4,12,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(c, c, c, 0, TAU); ctx.fill();
    const up = face.up, lf = face.left; if (face.choice === up) { disc(lf, false, face); disc(up, true, face); } else { disc(up, true, face); disc(lf, false, face); }
    const off = face.choice < 0; ctx.beginPath(); ctx.arc(c, c, DISC.hole - 5, 0, TAU); ctx.fillStyle = off ? 'rgba(96,18,34,0.92)' : 'rgba(8,10,24,0.66)'; ctx.fill(); ctx.lineWidth = off ? 2 : 1; ctx.strokeStyle = off ? '#ffb3bf' : 'rgba(224,232,255,0.45)'; ctx.stroke();
    ctx.font = `700 ${Math.max(12, S.labelPx * 1.1)}px ${FONTS.body}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = off ? '#ffe3e8' : 'rgba(226,232,252,0.82)'; ctx.fillText('취소', c, c + 0.5); if (S.keys) { ctx.font = `700 12px ${FONTS.body}`; ctx.fillStyle = 'rgba(235,240,255,0.85)'; ctx.fillText('↑', c, c - 19); ctx.fillText(S.left ? '→' : '←', c + sign() * 22, c); } /* (the arrows of a keyboard) */ ctx.textBaseline = 'alphabetic'; S.paints++;
  }
  const put = (k) => { cv.style.transform = `translate3d(${(S.cx - size / 2).toFixed(1)}px,${(S.cy - size / 2).toFixed(1)}px,0) scale(${k})`; };
  function show(v) {
    if (S.on === v) return; S.on = v; if (v) { cv.style.display = ''; cv.style.transition = 'none'; put(0.72); void cv.offsetWidth; cv.style.transition = 'transform 110ms cubic-bezier(.2,.9,.3,1.25), opacity 80ms linear'; put(1); cv.style.opacity = '1'; }
    else { cv.style.transition = 'transform 90ms ease-in, opacity 90ms linear'; put(0.86); cv.style.opacity = '0'; }
  }
  cv.addEventListener('transitionend', () => { if (!S.on) cv.style.display = 'none'; });
  return {
    get on() { return S.on; },
    set(face) { S.face = face; },
    portraits(map) { S.im = map; S.sig = -1; },
    /** the middle of the discs: the button's, moved in as far as the screen's edge asks for; (kx, ky) = the lower left corner of the pause button with its name: the upper disc ends below it (a low screen) */
    at(cx, cy, b, labelPx, left, kx = 1e5, ky = 0) {
      const e = DISC.r + 9, side = DISC.r * Math.sin((DISC.open - 45) * RAD) + 14;   // (how far a disc reaches past the middle toward the near edge and down)
      const x = left ? clamp(cx, b.l + side, b.r - e) : clamp(cx, b.l + e, b.r - side), u = kx - x, m = DISC.r + 10, y0 = clamp(cy, b.t + e, b.b - side), y = u < m && y0 - ky < m ? clamp(Math.max(y0, ky + Math.sqrt(m * m - Math.max(0, u) * Math.max(0, u))), b.t + e, b.b - side) : y0; if (x === S.cx && y === S.cy && S.labelPx === labelPx && S.left === !!left) return; S.cx = x; S.cy = y; S.labelPx = labelPx; S.left = !!left; S.sig = -1; if (S.on) put(1);
    },
    down(x, y) { S.px = x; S.py = y; S.x = x; S.y = y; S.held = true; if (S.face) S.face.pick = undefined; },
    /** the thumb: which disc does it point at? Above the line between the two = the one above; far enough from where it came down, else the middle */
    move(x, y) {
      S.x = x; S.y = y; const f = S.face; if (!S.held || !f) return; const dx = (x - S.px) * sign(), dy = S.py - y, d = Math.hypot(dx, dy);   // dx: toward the middle of the screen, dy: up
      if (d < DISC.dead) { if (f.pick !== undefined || f.moved) f.pick = -1; return; }
      f.pick = dy >= dx ? (dy > -d * 0.12 && (dx > -d * 0.8) ? f.up : -1) : dx > -d * 0.12 && dy > -d * 0.8 ? f.left : -1;
    },
    up(cancel) { if (cancel && S.held && S.face && S.face.on) S.face.pick = -1; S.held = false; },   // (the glass took the thumb away - a notification, the window left, the pause: nobody is called and the cell comes back)
    /** once a tick */
    tick(shown, keys) {
      const f = S.face, v = !!f && f.on && shown; if (v) { const sig = (f.choice + 2) + f.up * 8 + f.left * 32 + (keys ? 128 : 0) + (f.able[0] + f.able[1] * 2) * 256 + Math.ceil(f.rest[0] * 20) * 1024 + Math.ceil(f.rest[1] * 20) * 32768; if (sig !== S.sig) { S.sig = sig; S.keys = !!keys; paint(f); } } show(v);
    },
    metrics() { return { on: S.on, cx: S.cx, cy: S.cy, r: DISC.r, hole: DISC.hole, left: S.left, paints: S.paints, thumb: { x: S.x, y: S.y, px: S.px, py: S.py, held: S.held }, box: { l: S.left ? S.cx - DISC.r * Math.sin((DISC.open - 45) * RAD) : S.cx - DISC.r, r: S.left ? S.cx + DISC.r : S.cx + DISC.r * Math.sin((DISC.open - 45) * RAD), t: S.cy - DISC.r, b: S.cy + DISC.r * Math.sin((DISC.open - 45) * RAD) } }; },
    release() { cv.remove(); cv.width = cv.height = 1; },
  };
}
