// The picture that stands over the game's black loading screen when it is opened from the title (TITLE lane): the title's still, darkened, with
// a hairline and 「불러오는 중」. A plain element over the canvas: it needs nothing from the scene that is loading, takes no touches, and goes away by
// itself when that scene has its first picture - or is no longer there.
import { hair } from './pages.js';
import { FONTS } from '../ui/draw.js';

export function cover(game, still, text = '불러오는 중') {
  if (typeof document === 'undefined' || !game.canvas) return null;
  const R = game.canvas.getBoundingClientRect(), k = Math.min(2, globalThis.devicePixelRatio || 1), c = document.createElement('canvas'), W = game.viewW, H = game.viewH; c.id = 'v2-cover';
  c.width = Math.round(R.width * k); c.height = Math.round(R.height * k); Object.assign(c.style, { position: 'fixed', left: R.left + 'px', top: R.top + 'px', width: R.width + 'px', height: R.height + 'px', zIndex: 30, pointerEvents: 'none', opacity: '0', transition: 'opacity 0.28s linear' });
  const x = c.getContext('2d'); x.setTransform(c.width / W, 0, 0, c.height / H, 0, 0); x.fillStyle = '#05060f'; x.fillRect(0, 0, W, H);
  if (still) { x.globalAlpha = 0.42; still(x, W, H); x.globalAlpha = 1; }
  // (no place name here: the scene itself names the place when it stands - once)
  const y = H * 0.86; hair(x, W / 2, y, 320); x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `600 ${H > 600 ? 18 : 20}px ${FONTS.body}`; x.fillStyle = '#d5e4ff'; x.fillText(text, W / 2, y + 28);
  document.body.appendChild(c); requestAnimationFrame(() => { c.style.opacity = '1'; });
  const t0 = performance.now(); let gone = false, first = null;
  const timer = setInterval(() => {
    const s = game.top, t = performance.now() - t0, there = s && s.constructor && (s.ready !== undefined || s.err !== undefined); if (t > 700 && first === null && there) first = s;
    const done = t > 700 && ((s && s.ready === true) || s?.glError || s?.err || (first && s !== first && !there) || t > 30000);
    if (done && !gone) { gone = true; clearInterval(timer); c.style.transition = 'opacity 0.5s linear'; c.style.opacity = '0'; setTimeout(() => { c.remove(); c.width = 1; }, 560); }
  }, 60);
  return c;
}
