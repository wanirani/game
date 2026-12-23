// v2 interface - the ending card of the first release (CHAPTER lane; docs/v2/UI_API.md, docs/v2/ENGINE_API.md 12.4).
//   hud.showEnd({ title, head, sub, home, far: [a, b], cont, hint, onDone, choices })      hud.tapEnd(x, y) -> true when the card was closed by it
//   TITLE: choices = [[label, fn], ...] are rows at the foot of the card in place of the hint (the first one is chosen when it comes up): a tap must be ON a row;
//   tapEnd() without a place (keyboard, pad) takes the chosen row, tapEnd('row', i) takes row i. moveEnd(d) = the row before / after.
// The game's picture stays behind a dark veil. On it: the title, the bell-sound circle growing by one ring until it reaches the two places that
// lie beyond the village (GDD 9.2 cut scene 8 - as far as it can be shown before the valley map exists), "to be continued", and the hint.
// It is drawn straight into the game canvas while it is open (a few lines of text and a handful of rings a frame; the fight is over).
import { clamp, chamfer, measure, COL, FONTS, TAU } from './draw.js';

const T_VEIL = 1.0, T_TITLE = 0.5, T_RING0 = 1.5, T_RING1 = 4.4, T_CONT = 4.9, READY = 5.6;   // seconds since the card came up
const ease = (k) => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };

export function createEndCard(env) {
  const px = env.hud.px, tsz = env.hud.tsz;
  const E = { open: false, t: 0, o: null, done: false, sel: 0, R: [], W: { size: 0, o: null, home: 0, a: 0, b: 0 } };
  function line(ctx, str, x, y, size, o = {}) {
    if (!str) return;
    ctx.font = `${o.weight ?? 700} ${size}px ${o.family ?? FONTS.body}`; ctx.textAlign = o.align ?? 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
    ctx.globalAlpha = clamp(o.a ?? 1, 0, 1);
    ctx.lineWidth = Math.max(2, size * 0.16); ctx.strokeStyle = 'rgba(4,5,12,0.9)'; ctx.strokeText(str, x, y);
    ctx.fillStyle = o.color ?? COL.silver; ctx.fillText(str, x, y);
    ctx.globalAlpha = 1;
  }
  /** a small bell: the village the sound starts from */
  function bell(ctx, x, y, r, a) {
    ctx.globalAlpha = a; ctx.fillStyle = COL.gold; ctx.strokeStyle = 'rgba(4,5,12,0.9)'; ctx.lineWidth = Math.max(1.5, r * 0.14);
    ctx.beginPath(); ctx.moveTo(x - r, y + r * 0.62); ctx.quadraticCurveTo(x - r * 0.62, y + r * 0.2, x - r * 0.56, y - r * 0.3); ctx.quadraticCurveTo(x - r * 0.5, y - r, x, y - r);
    ctx.quadraticCurveTo(x + r * 0.5, y - r, x + r * 0.56, y - r * 0.3); ctx.quadraticCurveTo(x + r * 0.62, y + r * 0.2, x + r, y + r * 0.62); ctx.closePath(); ctx.stroke(); ctx.fill();
    ctx.beginPath(); ctx.arc(x, y + r * 0.86, r * 0.2, 0, TAU); ctx.stroke(); ctx.fill();
    ctx.globalAlpha = 1;
  }
  function ring(ctx, x, y, r, sq, a, w, col, dash) {
    if (a <= 0.004 || r <= 0) return;
    ctx.globalAlpha = clamp(a, 0, 1); ctx.strokeStyle = col; ctx.lineWidth = w; if (dash) ctx.setLineDash(dash);
    ctx.beginPath(); ctx.ellipse(x, y, r, r * sq, 0, 0, TAU); ctx.stroke();
    if (dash) ctx.setLineDash([]); ctx.globalAlpha = 1;
  }
  const AN = [-0.62, 2.62];   // where the two places lie on the circle: up to the right, down to the left
  const farX = (cx, r, i) => cx + Math.cos(AN[i]) * r + px(i ? -11 : 11), farY = (gy, r, sq, i) => gy + Math.sin(AN[i]) * r * sq + px(i ? 13 : -13);
  /** a gap of the size of a name in the path that clips the rings */
  function hole(ctx, x, y, w, size) { if (w > 0) ctx.rect(x - size * 0.45, y - size * 0.8, w + size * 0.9, size * 1.6); }
  return {
    get open() { return E.open; },
    show(o) { E.open = true; E.t = 0; E.o = o || {}; E.done = false; E.sel = 0; E.R.length = 0; },
    close() { E.open = false; E.o = null; },
    update(dt) { if (E.open) E.t += dt; },
    /** a tap or the confirm key: once the circle has grown the card is done (onDone, once) */
    move(d) { const n = E.o?.choices?.length ?? 0; if (E.open && n) E.sel = (E.sel + d + n) % n; },
    tap(x, y) {
      if (!E.open || E.done || E.t < READY) return false;
      const C = E.o?.choices ?? null; let f = E.o && E.o.onDone;
      if (C && C.length) {
        let i = E.sel; if (x === 'row') i = y; else if (typeof x === 'number') i = E.R.findIndex((r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h);
        if (!C[i]) return false; E.sel = i; f = C[i][1];
      }
      E.done = true;
      try { if (f) f(); } catch (e) { console.error('[v2ui] ending card', e); }
      return true;
    },
    draw(ctx, s) {
      if (!E.open) return;
      const o = E.o, t = E.t, vw = s.viewW, vh = s.viewH, sf = s.safe ?? { l: 0, t: 0, r: 0, b: 0 }, cx = vw / 2;
      ctx.save();
      ctx.globalAlpha = 0.8 * ease(t / T_VEIL); ctx.fillStyle = '#04050c'; ctx.fillRect(0, 0, vw, vh); ctx.globalAlpha = 1;
      const top = sf.t + vh * 0.06, foot = o.choices?.length ? Math.max(px(50), ((env.model()?.ringsHeard?.() | 0) > 1 ? 57 : 50) / env.hud.layout.css) : 0, low = vh - sf.b - vh * 0.05, bot = foot ? low - foot + px(4) : low, H = bot - top;
      // the title
      const ta = ease((t - T_TITLE) / 0.9), ts = tsz(46), ty = top + H * 0.1 + (1 - ta) * px(8);
      line(ctx, o.title, cx, ty, ts, { weight: 800, family: FONTS.title, color: COL.gold, a: ta });
      { const w = px(150) * ta; ctx.globalAlpha = 0.7 * ta; ctx.fillStyle = COL.goldDeep; ctx.fillRect(cx - w, ty + ts * 0.74, w * 2, Math.max(1, px(1.5))); ctx.globalAlpha = 1; }
      line(ctx, o.head, cx, ty + ts * 1.32, tsz(17), { weight: 600, color: COL.silver, a: ease((t - T_TITLE - 0.5) / 0.9) });
      // the bell-sound circle: the ring that was, the new ring growing out to the places it now reaches, and what still lies beyond
      // (laid out from both ends, so that nothing meets on a low screen: title and head above, "to be continued" and the hint below, the circle and its line in the room between)
      const sq = 0.5, contY = bot - px(38), subS = tsz(15.5), g0 = top + H * 0.1 + ts * 1.32 + tsz(17) * 0.5 + px(14), g1 = contY - tsz(18) * 0.5 - px(22) - subS - px(14);
      const gy = (g0 + g1) / 2, r1 = Math.max(px(36), Math.min(vw * 0.3, (g1 - g0) / 2 / sq)), r0 = r1 * 0.5, ga = ease((t - 1.0) / 0.8), k = ease((t - T_RING0) / (T_RING1 - T_RING0)), r = r0 + (r1 - r0) * k;
      const kOut = Math.max(1.2, Math.min(1.9, (contY - tsz(18) * 0.5 - px(6) - gy) / (r1 * sq)));   // the outermost ring ends above "to be continued"
      // the names of the two places stand OUTSIDE the circle, beside their mark on it; every ring is left open where a name stands (a line through a name reads as struck out)
      const far = Array.isArray(o.far) ? o.far : [], ns = tsz(14.5), W = E.W; if (W.size !== ns || W.o !== o) { W.size = ns; W.o = o; W.home = measure(o.home ?? '', ns); W.a = measure(far[0] ?? '', ns); W.b = measure(far[1] ?? '', ns); }
      ctx.save(); ctx.beginPath(); ctx.rect(0, 0, vw, vh); hole(ctx, cx - W.home / 2, gy + px(24), W.home, ns);
      for (let i = 0; i < far.length && i < 2; i++) hole(ctx, i ? farX(cx, r1, 1) - W.b : farX(cx, r1, 0), farY(gy, r1, sq, i), i ? W.b : W.a, ns);
      ctx.clip('evenodd');
      ring(ctx, cx, gy, r1 * Math.min(1.42, (1 + kOut) / 2), sq, 0.16 * ga, px(1.2), COL.silverDim, [px(3), px(7)]);
      ring(ctx, cx, gy, r1 * kOut, sq, 0.1 * ga, px(1.2), COL.silverDim, [px(3), px(9)]);
      ring(ctx, cx, gy, r0, sq, 0.55 * ga, px(1.6), COL.goldDeep); if ((env.model()?.ringsHeard?.() | 0) > 1) ring(ctx, cx, gy, r0 * 0.56, sq, 0.42 * ga, px(1.4), COL.goldDeep);   // (PIECE 2: the ring of the first ending stands inside)
      if (k > 0) { ring(ctx, cx, gy, r, sq, 0.22 * ga, px(9), COL.gold); ring(ctx, cx, gy, r, sq, 0.95 * ga, px(2.4), COL.gold); }
      for (let i = 1; i <= 2; i++) { const q = (t * 0.45 + i * 0.5) % 1; ring(ctx, cx, gy, r * q, sq, 0.3 * ga * (1 - q), px(1.2), COL.gold); }   // the sound itself, running out from the bell
      ctx.restore();
      bell(ctx, cx, gy - px(4), px(11), ga);
      line(ctx, o.home, cx, gy + px(24), tsz(14.5), { weight: 700, color: COL.silver, a: ga });
      for (let i = 0; i < far.length && i < 2; i++) {
        const an = AN[i], x = cx + Math.cos(an) * r1, y = gy + Math.sin(an) * r1 * sq, lit = ease((r - r1 * 0.94) / (r1 * 0.06)), a = ga * (0.3 + 0.7 * lit), d = px(5) * (1 + 0.5 * lit);
        ctx.globalAlpha = a; ctx.fillStyle = lit > 0.5 ? COL.gold : COL.silverDim; ctx.strokeStyle = 'rgba(4,5,12,0.9)'; ctx.lineWidth = px(3); ctx.beginPath(); ctx.moveTo(x, y - d); ctx.lineTo(x + d, y); ctx.lineTo(x, y + d); ctx.lineTo(x - d, y); ctx.closePath(); ctx.stroke(); ctx.fill(); ctx.globalAlpha = 1;
        line(ctx, far[i], farX(cx, r1, i), farY(gy, r1, sq, i), ns, { weight: 700, align: i ? 'right' : 'left', color: lit > 0.5 ? COL.silver : COL.silverDim, a });
      }
      line(ctx, o.sub, cx, gy + r1 * sq + px(14) + subS * 0.5, subS, { weight: 600, color: COL.gold, a: ease((t - T_RING1 + 0.4) / 0.8) });   // right under the circle
      // to be continued · the hint
      line(ctx, o.cont, cx, contY, tsz(18), { weight: 700, family: FONTS.title, color: COL.silver, a: ease((t - T_CONT) / 0.8) });
      if (foot) {   // TITLE: the choice
        const n = o.choices.length, a = ease((t - READY + 0.3) / 0.5), w = Math.min(px(300), (vw - sf.l - sf.r - px(40)) / n - px(14)), y = low - foot; E.R.length = n;
        for (let i = 0; i < n; i++) {
          const x = cx + (i - n / 2) * (w + px(14)) + px(7), on = i === E.sel, r = E.R[i] ?? (E.R[i] = { x: 0, y: 0, w: 0, h: 0 }); r.x = x; r.y = y; r.w = w; r.h = foot; if (a <= 0) continue;
          ctx.globalAlpha = a; chamfer(ctx, x, y, w, foot, px(9)); ctx.fillStyle = on ? 'rgba(38,48,92,0.92)' : 'rgba(12,16,38,0.86)'; ctx.fill(); ctx.lineWidth = on ? 2 : 1.2; ctx.strokeStyle = on ? COL.gold : 'rgba(191,214,255,0.45)'; ctx.stroke(); ctx.globalAlpha = 1;
          line(ctx, o.choices[i][0], x + w / 2, y + foot / 2 + 1, tsz(16.5), { weight: 700, color: on ? '#fff3d4' : COL.silver, a });
        }
      } else if (t >= READY) line(ctx, o.hint, cx, bot - px(8), tsz(12.5), { weight: 500, color: COL.silverDim, a: 0.55 + 0.35 * Math.sin((t - READY) * 3) });
      ctx.restore();
    },
    info() { return { open: E.open, t: E.t, ready: E.open && E.t >= READY, done: E.done, sel: E.sel, rows: E.o?.choices ? E.R.map((r, i) => ({ ...r, label: E.o.choices[i]?.[0] })) : null }; },
    release() { E.open = false; E.o = null; },
  };
}
