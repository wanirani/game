// v2 canvas HUD (docs/v2/UI_API.md 1, 2, 6): candles, resonance cells, night badge, moon cell, lock-on ring, boss bar,
// brush damage numbers and callouts, banners, toasts, button prompts. Drawn into the game canvas by hud.draw(ctx, state).
//
// Cost rules: every static piece is baked once into an offscreen canvas (re-baked only when the scale, the text size or
// a string changes) and blitted with drawImage; text is never laid out per frame; nothing is allocated per frame.
import { sprite, spriteUp, spriteAspect, glassPanel, gem, plate, bakeText, fitText, makeCanvas, measure, wrapLines, chamfer, clamp, TAU, COL, FONTS, atlas, onAtlas } from './draw.js';
import { halfSun } from './wheel.js';
import { bakeIcon } from './icons.js';   // SCREENS: the draught beside the candles, the guide candle's line
/** where a thing stands in the picture, `a` of the way between two ticks (a jump of more than 250 px is a move of place, not a motion) */
const mid = (p, c, a) => p === undefined || p !== p || Math.abs(c - p) > 250 ? c : p + (c - p) * a;

const P = { x: 0, y: 0, w: 0 };
/** PIECE 2: rooms with a bright picture behind the words (area -> sections; true = all of them) */
const BRIGHT = { convent_now: ['chapel', 'boss'], convent_past: ['chapel', 'boss'], forge_past: true };   // (PIECE 4: the forge at work, copper and orange; its sections when they have names)
const TEXT_K = { normal: 1, large: 1.15, xlarge: 1.3 }, TEXT_MIN = { normal: 9.5, large: 12, xlarge: 13.5 };
const NO = new Int8Array(40);   // the numbers' order, the newest first: the newest stands beside the bar, the older ones give way upward
const NB = new Float32Array(50 * 5);   // MEND2: where this picture's numbers stand (x, y, half width, half height, on): two foes in one place said "23" on top of "23"
/** a number that would lie on another one goes a line higher, and stays there (n.lift) */
function clear(i, n, x, y, w, h) {
  if (!(n.lift >= 0)) n.lift = 0; y -= n.lift;
  for (let pass = 0; pass < 3; pass++) for (let j = 0; j < NUM_SLOTS + CALL_SLOTS; j++) { const o = j * 5; if (NB[o + 4] === 0 || Math.abs(NB[o] - x) >= NB[o + 2] + w || Math.abs(NB[o + 1] - y) >= NB[o + 3] + h || n.lift > 160) continue; const d = y - (NB[o + 1] - NB[o + 3] - h) + 1; n.lift += d; y -= d; }
  const o = i * 5; NB[o] = x; NB[o + 1] = y; NB[o + 2] = w; NB[o + 3] = h; NB[o + 4] = 1; return y;
}
/** MEND3: what the HUD keeps of a foe (e._hd, made once a foe): 0-2 the top of his drawn head seen from his feet (x, y, z of the world) · 3 the clock of the last picture · 4 the life the small bar still shows pale, 5 how long it waits · 6-9 his body in the picture (x0, y0, x1, y1) */
const HD = 12;   // (10 how far a hidden one shows through, 11 is he hidden: game/index.js _foeHid)
/** the top of his head as he is drawn in this picture (he bends, he floats): e.h is a box of the rules and stood a third of a body over him. bx, by, bz = his place in this picture */
function headOf(e, bx, by, bz, t) {
  let H = e._hd; if (H === undefined) { H = e._hd = new Float32Array(HD); H[4] = 1; H[3] = -9; }
  const a = e._a3, dt = t - H[3]; let ox = 0, oy = (e.h ?? 80) * 1.04, oz = 0;
  if (a && a.vis && a.rig) { const j = a.rig.key.get('head'), M = a.M, w = a.rig.world; if (j !== undefined && M[15] === 1) { const o = j * 16 + 12, x = w[o], y = w[o + 1], z = w[o + 2]; ox = M[0] * x + M[4] * y + M[8] * z; oy = M[1] * x + M[5] * y + M[9] * z + (M[13] - by) + a.height * 0.14; oz = M[2] * x + M[6] * y + M[10] * z; } }
  const k = dt > 0.2 || dt < 0 ? 1 : 1 - Math.exp(-dt * 14); H[0] += (ox - H[0]) * k; H[1] += (oy - H[1]) * k; H[2] += (oz - H[2]) * k; H[3] = t; return H;
}
/** how much of the box (middle x, y, halves w, h) lies over the body whose box in the picture is H[6..9] */
const over = (H, x, y, w, h) => { const a = Math.min(x + w, H[8]) - Math.max(x - w, H[6]), b = Math.min(y + h, H[9]) - Math.max(y - h, H[7]); return a > 0 && b > 0 ? a * b : 0; };
const NUM_SLOTS = 40, CALL_SLOTS = 10, TOAST_SLOTS = 3, PROMPT_SLOTS = 4;
const KEY_NAMES = { Space: 'Space', ShiftLeft: 'Shift', ShiftRight: 'Shift', ControlLeft: 'Ctrl', Enter: 'Enter', Escape: 'Esc', Tab: 'Tab' };
const PAD_NAMES = ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'Back', 'Start'];
const LESSON_GUARD = { bran_guard: 1, bran_ram: 1, chain_hook: 1 };   // PIECE 4: three lessons of the roll's button that speak of the guard
const LESSON_SPRITE = { 'first.hurt': 'candle', 'first.heal': 'candle', 'first.mote': 'cell' };   // what he is told about when there is nothing to press
const LESSON_ICON = { sera_staff: 'staff', sera_light: 'lantern', call: 'lantern', thorn: 'lantern', mirror_light: 'lantern', candle_light: 'lantern', 'first.call': 'lantern', bride_glass: 'lantern', bride_bind: 'lantern',
  fog_part: 'lantern', bran_call: 'shield_sun', relief: 'shield_sun', sun_mark: 'shield_sun', wheel: 'shield_sun', clasp: 'shield_sun', 'first.bran': 'shield_sun', 'first.wheel': 'shield_sun', white_heat: 'hammer', bran_push: 'hammer', let_go: 'firepot' };   // PIECE 4: what the button shows while the lesson speaks of it   // (12-24: the lessons of the light showed the whip's hook)
const PROMPT_ICON = { attack: 'attack', jump: 'jump', dash: 'roll', guard: 'guard', skill1: 'hook', ult: 'bell', lock: 'next', interact: 'interact', confirm: 'interact', menu: 'pause', skill2: 'burst' };

export function createCanvasHud(game, opts = {}) {
  const input = opts.input ?? game.input;
  const L = { s: 0, hs: 1, css: 1, tk: 1, tmin: 9.5, textSize: 'normal', epoch: 1, vw: 0, vh: 0 };   // layout numbers shared by every piece
  const T = { t: 0, hurt: 0, lit: -1, litShown: 0, max: 5, res: 0, bossShown: 1, bossK: 1.5, bossHold: 0.5, bossHit: 0.5, bossId: '', lockId: null, lockPulse: 0, secId: null, areaId: null, areaName: null, areaWait: 0, flashLow: 0, veil: false, talk: false, crowd: false, bv: 1, moonK: 0, lk: false, lkCr: -1, lkHit: 0.5, clOn: false, clA: 0.5, clB: 0.5, clK: 0.5, bright: 0, brWant: 0, brA: null, brS: null, dimB: 0 };
  const phase = new Float32Array(16), smoke = new Float32Array(16);
  for (let i = 0; i < 16; i++) phase[i] = (i * 2.399) % TAU;

  // ───── baked pieces (each: { c, w, h, key }) ─────
  const mkPiece = () => ({ c: null, w: 0, h: 0, key: '' });
  const badge = { now: mkPiece(), past: mkPiece() }, shelves = {}, moonP = mkPiece(), bossP = mkPiece(), bossFill = mkPiece(), secP = mkPiece(), objP = mkPiece();
  const bannerP = mkPiece(), bandP = mkPiece(), promptRow = mkPiece(), msgP = mkPiece(), msg2P = mkPiece(), loadP = mkPiece(), dbgP = mkPiece(), resLabel = mkPiece();
  const nums = []; for (let i = 0; i < NUM_SLOTS; i++) nums.push({ c: null, w: 0, h: 0, str: null, color: null, big: false, ep: 0 });
  const calls = []; for (let i = 0; i < CALL_SLOTS; i++) calls.push({ c: null, w: 0, h: 0, on: false, t: 0, x: 0, y: 0, z: 0, kind: '', dur: 1 });
  const toasts = []; for (let i = 0; i < TOAST_SLOTS; i++) toasts.push({ c: null, w: 0, h: 0, on: false, t: 0, dur: 2.6, y: 0, text: '', icon: null, kind: '', img: null, rx: 0, ry: 0 });
  const wprompts = []; for (let i = 0; i < PROMPT_SLOTS; i++) wprompts.push({ c: null, w: 0, h: 0, key: '' });
  const banner = { on: false, kind: '', t: 0, dur: 2.8, title: '', sub: '' }, BR = { x: 0, y: 0, w: 0, h: 0 };
  const icons = new Map();   // toast icon URL -> Image
  const taps = { n: 0, rect: new Float32Array(8 * 4), ref: [null, null, null, null, null, null, null, null] }, rowX = new Float32Array(8), rowW = new Float32Array(8);   // prompt chips that can be tapped (touch)
  const tapAdd = (p, x, y, w, h) => { if (taps.n >= 8) return; const i = taps.n++ * 4; taps.rect[i] = x; taps.rect[i + 1] = y; taps.rect[i + 2] = w; taps.rect[i + 3] = h; taps.ref[taps.n - 1] = p; };

  const px = (v) => v * L.hs;                                           // HUD graphics size (logical px)
  const tsz = (base, min = L.tmin) => Math.max(base * L.hs * L.tk, min / L.css);   // text size with the setting and the CSS-px floor
  function ctxOf(p, w, h) {
    const cw = Math.ceil(w * L.s), ch = Math.ceil(h * L.s);
    if (!p.c) p.c = makeCanvas(cw, ch); else if (p.c.width !== cw || p.c.height !== ch) { p.c.width = cw; p.c.height = ch; }
    p.w = w; p.h = h;
    const c = p.c.getContext('2d'); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, cw, ch); c.setTransform(L.s, 0, 0, L.s, 0, 0);
    return c;
  }
  const blit = (ctx, p, x, y) => { if (p.c) ctx.drawImage(p.c, x, y, p.w, p.h); };

  function metrics(s) {
    const css = game.cssScale ?? opts.cssScale ?? 1, st = game.settings ?? {};
    const sc = Math.min(3, Math.max(1, Math.round((s.scale ?? 1) * 4) / 4));
    const ts = st.textSize ?? 'normal';
    if (sc !== L.s || css !== L.css || ts !== L.textSize || s.viewW !== L.vw || s.viewH !== L.vh) {
      L.s = sc; L.css = css; L.textSize = ts; L.tk = TEXT_K[ts] ?? 1; L.tmin = TEXT_MIN[ts] ?? 9.5; L.vw = s.viewW; L.vh = s.viewH;
      L.hs = clamp(0.8 / css, 1, 1.3);
      L.epoch++;
    }
  }
  // has this piece been baked for these values at this epoch? (plain comparisons: no strings are built per frame)
  const stale = (p, a, b, c) => { if (p.ep === L.epoch && p.ka === a && p.kb === b && p.kc === c) return false; p.ep = L.epoch; p.ka = a; p.kb = b; p.kc = c; return true; };

  // night badge: a small gem with the emblem and a name plate
  function bakeBadge(which) {
    const p = badge[which]; if (!stale(p, which)) return p;
    const r = px(27), ts = tsz(11), label = which === 'past' ? (opts.labels?.past ?? '그 밤') : (opts.labels?.now ?? '오늘 밤');
    const w = Math.max(r * 2 + 16, measure(label, ts) + ts * 1.1 + 8), h = r * 2 + 12 + ts * 1.3;
    const c = ctxOf(p, w, h);
    gem(c, w / 2, r + 6, r, { tint: which === 'past' ? 'ruby' : null, facets: 12 });
    sprite(c, which === 'past' ? 'night_past' : 'night_now', w / 2, r + 6, r * 1.8, r * 1.8);
    plate(c, label, w / 2, r * 2 + 6 + ts * 0.5, ts, { rim: which === 'past' ? 'rgba(255,120,140,0.7)' : undefined, color: which === 'past' ? '#ffd9de' : COL.silver });
    return p;
  }
  // CROSSING: the year that runs in the corner of the night badge - ten digits baked once, so nothing is laid out or allocated while it counts
  const yearP = mkPiece();
  function bakeYear() {
    if (!stale(yearP, 1)) return yearP;
    const ts = tsz(15, L.tmin + 3), dw = Math.ceil(measure('0', ts, 800)) + 2, h = Math.ceil(ts * 1.5);
    const c = ctxOf(yearP, dw * 10 + 4, h);
    c.font = `800 ${ts}px ${FONTS.body}`; c.textBaseline = 'middle'; c.textAlign = 'center'; c.lineWidth = 3.5; c.strokeStyle = 'rgba(4,4,12,0.9)'; c.lineJoin = 'round'; c.fillStyle = '#fff2d2';
    for (let i = 0; i < 10; i++) { const x = 2 + dw * i + dw / 2, d = String.fromCharCode(48 + i); c.strokeText(d, x, h / 2 + 1); c.fillText(d, x, h / 2 + 1); }
    c.textBaseline = 'alphabetic'; c.textAlign = 'left';
    yearP.dw = dw;
    return yearP;
  }
  /** CROSSING (state.cross, written by src/v2/game/crossing.js): everything but the night badge steps back (k 1 -> 0) and returns; the badge beats with the
   *  bell's rings, shows the year running in its corner (the long form) and turns over to the other night with a small ceremony (turn 0 -> 1). */
  function drawCross(ctx, s) {
    const X = s.cross, sf = s.safe ?? ZERO, x0 = sf.l + px(10), y0 = sf.t + px(8), r = px(27);
    if (X.k > 0.004 && X.k < 0.996) { ctx.globalCompositeOperation = 'destination-in'; ctx.globalAlpha = X.k; ctx.fillStyle = '#000'; ctx.fillRect(0, 0, s.viewW, s.viewH); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; }
    const tn = X.turn, flip = tn > 0 && tn < 1, past = (tn >= 0.5 ? X.to : X.from) === 'past', bd = bakeBadge(past ? 'past' : 'now');
    const cx = x0 + bd.w / 2, gy = y0 + r + 6, pop = 1 + 0.06 * X.beat + (flip ? 0.2 * Math.sin(tn * Math.PI) : 0), sx = flip ? Math.max(0.05, Math.abs(Math.cos(tn * Math.PI))) : 1;
    if (flip || X.beat > 0.01) {   // light around the gem: a thin ring on every beat of the passage, a wide one when it turns
      ctx.globalAlpha = flip ? (1 - tn) * 0.9 : X.beat * 0.55; ctx.strokeStyle = past ? '#ffb9a4' : '#bcd6ff'; ctx.lineWidth = px(flip ? 2.6 : 1.8);
      ctx.beginPath(); ctx.arc(cx, gy, r * (flip ? 1.05 + tn * 1.4 : 1.04 + (1 - X.beat) * 0.45), 0, TAU); ctx.stroke(); ctx.globalAlpha = 1;
    }
    // the gem turns (squeezed about its upright axis); the name plate under it does not turn, it changes over
    const gh = r * 2 + 10, gs = Math.min(bd.c.height, Math.ceil(gh * L.s));
    ctx.save(); ctx.translate(cx, gy); ctx.scale(pop * sx, pop); ctx.drawImage(bd.c, 0, 0, bd.c.width, gs, -bd.w / 2, -(r + 6), bd.w, gs / L.s); ctx.restore();
    if (flip) ctx.globalAlpha = Math.max(0, Math.min(1, tn >= 0.5 ? (tn - 0.5) * 2 : 1 - tn * 2));   // the old name fades out before the half turn, the new one in after it
    ctx.drawImage(bd.c, 0, gs, bd.c.width, bd.c.height - gs, x0, y0 + gs / L.s, bd.w, bd.h - gs / L.s); ctx.globalAlpha = 1;
    if (flip) {   // six sparks thrown off the turning gem
      ctx.fillStyle = '#fff6d8'; ctx.globalAlpha = 1 - tn;
      for (let i = 0; i < 6; i++) { const a = i * TAU / 6 + 0.5, rr = r * (0.95 + tn * 1.7), q = px(2.6) * (1 - tn * 0.5), qx = cx + Math.cos(a) * rr, qy = gy + Math.sin(a) * rr; ctx.beginPath(); ctx.moveTo(qx, qy - q * 1.6); ctx.lineTo(qx + q, qy); ctx.lineTo(qx, qy + q * 1.6); ctx.lineTo(qx - q, qy); ctx.closePath(); ctx.fill(); }
      ctx.globalAlpha = 1;
    }
    if (X.year > 0 && tn < 1) {   // the year, on a small dark chip at the gem's lower right
      const yp = bakeYear(), dw = yp.dw, y = X.year | 0, bx = cx + r * 0.42, by = gy + r * 0.3;
      ctx.globalAlpha = 1 - tn;
      ctx.fillStyle = 'rgba(6,6,16,0.78)'; ctx.fillRect(bx - 3, by + yp.h * 0.1, dw * 4 + 6, yp.h * 0.8);
      ctx.fillStyle = past ? 'rgba(255,120,140,0.7)' : 'rgba(170,200,255,0.7)'; ctx.fillRect(bx - 3, by + yp.h * 0.9 - 1, dw * 4 + 6, 1);
      for (let i = 0; i < 4; i++) { const d = i === 0 ? ((y / 1000) | 0) % 10 : i === 1 ? ((y / 100) | 0) % 10 : i === 2 ? ((y / 10) | 0) % 10 : y % 10; ctx.drawImage(yp.c, (2 + dw * d) * L.s, 0, dw * L.s, yp.c.height, bx + dw * i, by, dw, yp.h); }
      ctx.globalAlpha = 1;
    }
  }
  // the altar ledge the candles stand on
  function bakeShelf(n, step) {
    const shelf = shelves[n] ?? (shelves[n] = mkPiece());
    if (!stale(shelf, n, step)) return shelf;
    const w = (n - 1) * step + px(36), h = px(10);
    const c = ctxOf(shelf, w + 4, h + 6);
    glassPanel(c, 2, 2, w, h, { cut: px(3.5), shadow: false, top: 'rgba(40,46,80,0.50)', bot: 'rgba(8,9,22,0.62)' });
    return shelf;
  }
  /** ULT: the lesson says 「the moon is full」, so the one moon on the screen shows just that: it grows with the gauge while he has the great blow. Without it (Sera, an older build of the rules) the story's phase, as before */
  const moonPhase = (s) => { const b = s.pad?.burst; return b && !b.gone ? b.k : s.moon?.phase ?? 0; };
  function bakeMoon(ph) {
    const q = Math.round(clamp(ph, 0, 1) * 24);
    if (!stale(moonP, q)) return moonP;
    const r = px(13), w = r * 2 + 8, c = ctxOf(moonP, w, w), cx = w / 2;
    c.save(); c.beginPath(); c.arc(cx, cx, r, 0, TAU); c.clip();
    sprite(c, 'moon', cx, cx, r * 2.06, r * 2.06);
    // the dark side: an offset disc of night blue
    c.globalCompositeOperation = 'source-atop'; c.fillStyle = 'rgba(6,8,22,0.86)';
    c.beginPath(); c.arc(cx - (q / 24) * r * 2.3, cx, r * 1.08, 0, TAU); c.fill();
    c.restore();
    c.lineWidth = 1.1; c.strokeStyle = 'rgba(230,236,255,0.7)'; c.beginPath(); c.arc(cx, cx, r, 0, TAU); c.stroke();
    c.lineWidth = 0.8; c.strokeStyle = 'rgba(2,3,10,0.55)'; c.beginPath(); c.arc(cx, cx, r + 1, 0, TAU); c.stroke();
    return moonP;
  }
  /** ULT: the moon of the status block breathes with the button while the moon of the gauge is full: one baked glow behind it, larger and smaller, brighter and dimmer (the period of pad.js halo) */
  const glowP = mkPiece();
  function drawGlow(ctx, cx, cy) {
    if (stale(glowP, 1)) { const r = px(27), c = ctxOf(glowP, r * 2, r * 2), g = c.createRadialGradient(r, r, r * 0.36, r, r, r); g.addColorStop(0, 'rgba(255,240,196,0.95)'); g.addColorStop(0.3, 'rgba(255,218,136,0.55)'); g.addColorStop(0.62, 'rgba(206,220,255,0.2)'); g.addColorStop(1, 'rgba(200,216,255,0)'); c.fillStyle = g; c.fillRect(0, 0, r * 2, r * 2); }
    const b = 0.5 + 0.5 * Math.sin(T.t * 2.732), k = 0.86 + 0.22 * b, w = glowP.w * k; ctx.globalAlpha = T.moonK * (0.55 + 0.45 * b); ctx.drawImage(glowP.c, cx - w / 2, cy - w / 2, w, w); ctx.globalAlpha = 1;
  }
  function bossW() { return Math.max(px(150), Math.min(px(400), L.vw * 0.44, 2 * (L.vw / 2 - (T.statusR || 0) - px(14)) - (T.lk ? px(48) : 0))); }   // (T.lk: the captain's lock stands before the bar's left end)
  function bakeBoss(b) {
    const BT = b.look && opts.model ? opts.model()?.bossText ?? null : null, face = BT ? (b.look === 2 ? BT.elsebeth_old : BT.elsebeth) : null;   // PIECE 2: the bride has two faces, each with its name and its line; while she strikes the line is the stroke's name
    const CT = b.lock && opts.model ? opts.model()?.bossText?.gareth ?? null : null, own = CT ? CT.sub ?? '' : '';   // PIECE 4: the captain: his own line stands beside his name, while he strikes the stroke's name (the act is told by the three marks, not by words)
    const name0 = face ? face.name : b.name, sub0 = CT ? (b.sub && b.sub !== '둘째 막' ? b.sub : own) : b.sub || (face ? face.sub : b.sub);
    if (!stale(bossP, name0, sub0, Math.round(bossW()) + (T.bright > 0.5 ? 0.5 : 0))) return bossP;
    const name = String(name0 ?? ''), sub = String(sub0 ?? '');
    const bw = bossW(), ts = tsz(17, L.tmin + 2), crestH = px(34), barH = px(13), w = bw + 24, h = crestH + ts * 1.5 + barH + px(14);
    const c = ctxOf(bossP, w, h);
    if (T.bright > 0.5) { const g = c.createLinearGradient(0, 0, w, 0); g.addColorStop(0, 'rgba(5,6,16,0)'); g.addColorStop(0.2, 'rgba(5,6,16,0.6)'); g.addColorStop(0.8, 'rgba(5,6,16,0.6)'); g.addColorStop(1, 'rgba(5,6,16,0)'); c.fillStyle = g; c.fillRect(0, 0, w, h); feather(c, w, h); }   // PIECE 2: before the red moon and the lit windows
    sprite(c, 'orn_boss', w / 2, crestH / 2 + 1, px(150), crestH);
    // a long name is shrunk, then cut, to the bar width; the sub line sits right of the name only where it fits
    const fn = fitText(name, ts, bw - ts * 0.9, 800, FONTS.title), nameStr = fn.str, nameTs = fn.size;
    const nm = bakeText(nameStr, L.s, { size: nameTs, family: FONTS.title, weight: 800, fill: ['#ffffff', '#cfd6f2'], lw: 3, stroke: 'rgba(8,6,18,0.86)' });
    const need = b.lock && (own || sub) ? measure(own || sub, tsz(11), 600) + 10 : 0, off = need > w / 2 - nm.w / 2 - 12 ? Math.min(need / 2, w / 2 - nm.w / 2 - 12) : 0;   // PIECE 4: the captain's line is long: name and line stand in the middle together, no word is cut, and the name stays where it is while the line changes
    c.drawImage(nm.c, w / 2 - nm.w / 2 - off, crestH - px(4) + (ts - nameTs) * 0.75, nm.w, nm.h);
    const subRoom = w / 2 - nm.w / 2 + 4 - 16 + off;
    if (sub && subRoom >= px(44) && !(b.lock && measure(sub, tsz(11) * 0.72, 600) > subRoom)) { const fs = fitText(sub, tsz(11), subRoom, 600), sb = bakeText(fs.str, L.s, { size: fs.size, weight: 600, fill: COL.silverDim, lw: 2.4 }); c.drawImage(sb.c, w / 2 + nm.w / 2 - 4 - off, crestH - px(4) + (ts - nameTs) * 0.75 + (nm.h - sb.h) / 2 + 2, sb.w, sb.h); }
    const by = crestH + ts * 1.5 - px(2);
    glassPanel(c, 12, by, bw, barH, { cut: px(4), top: 'rgba(30,10,20,0.62)', bot: 'rgba(8,4,12,0.74)' });
    bossP.barX = 12; bossP.barY = by; bossP.barW = bw; bossP.barH = barH; bossP.nameL = w / 2 - nm.w / 2 + 4 - off; bossP.nameY = crestH - px(4) + nm.h / 2 + (ts - nameTs) * 0.75;
    // the fill strip (ruby with a bright upper edge) and the pale chip strip, drawn once
    const f = ctxOf(bossFill, bw, barH * 2);
    let g = f.createLinearGradient(0, 0, 0, barH);
    g.addColorStop(0, '#ff8a9a'); g.addColorStop(0.28, '#e2364e'); g.addColorStop(1, '#7c0f22');
    f.fillStyle = g; f.fillRect(0, 0, bw, barH);
    f.fillStyle = 'rgba(255,255,255,0.35)'; f.fillRect(0, 1, bw, Math.max(1, barH * 0.14));
    g = f.createLinearGradient(0, barH, 0, barH * 2); g.addColorStop(0, '#fff3d6'); g.addColorStop(1, '#c9b48a');
    f.fillStyle = g; f.fillRect(0, barH, bw, barH);
    return bossP;
  }
  /** PIECE 2: the four mirrors of the bride, left of her name: one pane dark, one with the lantern in it (state.boss.mirrors = [lit, all]). Two pieces, baked once */
  const glassP = [mkPiece(), mkPiece()];
  function bakeGlass(lit) {
    const p = glassP[lit]; if (!stale(p, lit)) return p;
    const w = px(12), h = px(20), c = ctxOf(p, w + 6, h + 6), arch = (q) => { const r = w / 2 - q; c.beginPath(); c.moveTo(3 + q, 3 + h - q); c.lineTo(3 + q, 3 + q + r); c.arc(3 + w / 2, 3 + q + r, r, Math.PI, 0); c.lineTo(3 + w - q, 3 + h - q); c.closePath(); };
    if (lit) { c.shadowColor = 'rgba(255,196,96,0.95)'; c.shadowBlur = 4 * L.s; }
    arch(0); const g = c.createLinearGradient(0, 3, 0, 3 + h); g.addColorStop(0, lit ? '#fffbe6' : 'rgba(40,46,78,0.92)'); g.addColorStop(1, lit ? '#f0a23c' : 'rgba(8,9,22,0.94)'); c.fillStyle = g; c.fill(); c.shadowBlur = 0;
    c.lineWidth = 3; c.strokeStyle = 'rgba(4,5,14,0.9)'; c.stroke(); arch(0.4); c.lineWidth = 1.4; c.strokeStyle = lit ? '#fff3d0' : 'rgba(206,216,246,0.78)'; c.stroke();
    if (!lit) { c.beginPath(); c.moveTo(3 + w * 0.3, 3 + h * 0.62); c.lineTo(3 + w * 0.66, 3 + h * 0.3); c.lineWidth = 1; c.strokeStyle = 'rgba(255,255,255,0.3)'; c.stroke(); }
    return p;
  }
  // PIECE 4: THE CAPTAIN'S LOCK, before the left end of his bar (state.boss.lock = { at, cracks }, state.boss.clasp 0..1 = how long his collar still stands open). Shut: a square of black iron, with one crack more for each
  // blow at the stop, six in all; open: its plate hangs aside and the fire of his collar shines out. Eight small pictures, each baked once
  const lockP = []; for (let i = 0; i < 8; i++) lockP.push(mkPiece());
  const CRACK = [[-0.1, -0.2, -0.36, -0.52, -0.3, -0.92], [0.12, -0.16, 0.42, -0.4, 0.94, -0.46], [-0.14, 0.16, -0.5, 0.3, -0.92, 0.22], [0.1, 0.24, 0.24, 0.58, 0.12, 0.94], [-0.16, -0.04, -0.52, -0.16, -0.94, -0.5], [0.16, 0.1, 0.56, 0.3, 0.92, 0.72]];
  function bakeLock(i) {   // i = 0..6 cracks, 7 = open
    const p = lockP[i]; if (!stale(p, i)) return p; const q = px(12.5), w = q * 2 + px(20), c = ctxOf(p, w, w), open = i === 7; c.translate(w / 2, w / 2); c.lineJoin = 'round'; c.lineCap = 'round';
    const box = (r) => chamfer(c, -r, -r, r * 2, r * 2, r * 0.3);
    if (open) { const g = c.createRadialGradient(0, 0, q * 0.2, 0, 0, w / 2); g.addColorStop(0, 'rgba(255,190,90,0.95)'); g.addColorStop(0.5, 'rgba(255,120,40,0.45)'); g.addColorStop(1, 'rgba(255,90,20,0)'); c.fillStyle = g; c.fillRect(-w / 2, -w / 2, w, w); }
    box(q); let g = c.createLinearGradient(0, -q, 0, q); if (open) { g.addColorStop(0, '#fff6cf'); g.addColorStop(0.45, '#ffb648'); g.addColorStop(1, '#e2502a'); } else { g.addColorStop(0, '#4a5068'); g.addColorStop(0.5, '#23273a'); g.addColorStop(1, '#0e101c'); }
    c.lineWidth = px(4.4); c.strokeStyle = 'rgba(4,5,14,0.92)'; c.stroke(); c.fillStyle = g; c.fill(); c.lineWidth = px(1.7); c.strokeStyle = open ? '#fff0c0' : '#cdd6f4'; c.stroke();
    if (open) {   // the plate, sprung off its hinge to the left and up
      c.save(); c.translate(-q * 0.95, -q * 0.8); c.rotate(-0.5); c.beginPath(); c.rect(-q * 0.34, -q * 0.2, q * 0.62, q * 1.7); g = c.createLinearGradient(-q * 0.34, 0, q * 0.3, 0); g.addColorStop(0, '#8d97ba'); g.addColorStop(1, '#2a2f46'); c.lineWidth = px(3.4); c.strokeStyle = 'rgba(4,5,14,0.92)'; c.stroke(); c.fillStyle = g; c.fill(); c.lineWidth = px(1.2); c.strokeStyle = '#e6ecff'; c.stroke(); c.restore(); return p;
    }
    for (let k = 0; k < 4; k++) { c.beginPath(); c.arc((k & 1 ? 1 : -1) * q * 0.68, (k & 2 ? 1 : -1) * q * 0.68, px(1.2), 0, TAU); c.fillStyle = '#aeb8da'; c.fill(); }
    if (i > 0) { c.save(); box(q - px(0.6)); c.clip(); for (let pass = 0; pass < 2; pass++) for (let k = 0; k < i; k++) { const r = CRACK[k]; c.beginPath(); c.moveTo(r[0] * q, r[1] * q); c.lineTo(r[2] * q, r[3] * q); c.lineTo(r[4] * q, r[5] * q); c.lineWidth = px(pass === 0 ? 3.2 : 1.4); c.strokeStyle = pass === 0 ? 'rgba(255,96,30,0.75)' : '#ffe6a8'; c.stroke(); } c.restore(); }
    c.beginPath(); c.arc(0, -q * 0.14, q * 0.24, 0, TAU); c.moveTo(-q * 0.11, 0); c.lineTo(q * 0.11, 0); c.lineTo(q * 0.18, q * 0.46); c.lineTo(-q * 0.18, q * 0.46); c.closePath(); c.fillStyle = i >= 4 ? '#ffb45c' : '#05060e'; c.fill(); c.lineWidth = px(0.9); c.strokeStyle = 'rgba(226,234,255,0.6)'; c.stroke();
    return p;
  }
  /** PIECE 4: seven marks for the seven strokes of the anvil (state.strokes, while he is in the forge): a small shield, embers in it = he still stands at his post, grey = he is relieved. Two pictures */
  const strokeP = [mkPiece(), mkPiece()], SK = { n: 0, was: new Uint8Array(7), t: new Float32Array(7) };
  function bakeStroke(on) {
    const p = strokeP[on]; if (!stale(p, on)) return p; const w = px(13.5), h = px(17), m = px(4), c = ctxOf(p, w + m * 2, h + m * 2); c.translate(m, m); c.lineJoin = 'round';
    const sh = () => { c.beginPath(); c.moveTo(0, h * 0.08); c.quadraticCurveTo(w / 2, -h * 0.08, w, h * 0.08); c.lineTo(w, h * 0.56); c.quadraticCurveTo(w * 0.9, h * 0.84, w / 2, h); c.quadraticCurveTo(w * 0.1, h * 0.84, 0, h * 0.56); c.closePath(); };
    if (on) { c.shadowColor = 'rgba(255,120,40,0.95)'; c.shadowBlur = 4 * L.s; } sh(); c.lineWidth = px(2.6); c.strokeStyle = 'rgba(5,6,16,0.92)'; c.stroke(); c.shadowBlur = 0;
    const g = c.createLinearGradient(0, 0, 0, h); if (on) { g.addColorStop(0, '#ffe08a'); g.addColorStop(0.45, '#ff8a3a'); g.addColorStop(1, '#c22a22'); } else { g.addColorStop(0, '#737b96'); g.addColorStop(1, '#3c4258'); } c.fillStyle = g; c.fill(); c.lineWidth = px(0.9); c.strokeStyle = on ? '#fff0c8' : 'rgba(196,204,228,0.7)'; c.stroke();
    return p;
  }
  /** PIECE 2: the cell that is still growing: its rim, filled with gold to the part he has of it (hero.resoMax 3.4 -> 0.4) */
  const growP = mkPiece();
  function bakeGrow(part, h) {
    const q = Math.round(part * 20); if (!stale(growP, q, Math.round(h * 4))) return growP;
    const w = Math.ceil(h * spriteAspect('cell_empty')) + 4, c = ctxOf(growP, w, h + 4), y = 2 + h * (1 - 0.08 - 0.84 * q / 20);
    spriteUp(c, 'cell_empty', w / 2, h + 2, h); c.globalCompositeOperation = 'source-atop'; c.fillStyle = 'rgba(150,168,214,0.8)'; c.fillRect(0, 0, w, h + 4);
    const g = c.createLinearGradient(0, y, 0, h + 2); g.addColorStop(0, 'rgba(255,226,150,0.92)'); g.addColorStop(1, 'rgba(206,140,52,0.8)'); c.fillStyle = g; c.fillRect(0, y, w, h + 4 - y); c.globalCompositeOperation = 'destination-out'; spriteUp(c, 'cell_empty', w / 2, h * 0.86 + 2, h * 0.68); spriteUp(c, 'cell_empty', w / 2, h * 0.84 + 2, h * 0.64);   // only the rim stays: a cell to come is never read as a full one
    c.globalCompositeOperation = 'source-over'; return growP;
  }
  /** PIECE 2 (VERIFY3: 069, 070): one soft dark ground under the whole status block where the picture behind it is bright - the lit rose window, the red moon. Which rooms those are is a table (BRIGHT), not a look at the pixels: reading them back would stall the picture */
  const dimP = mkPiece();
  function feather(c, w, h) { c.globalCompositeOperation = 'destination-in'; const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(0,0,0,0.35)'); g.addColorStop(0.2, 'rgba(0,0,0,1)'); g.addColorStop(0.72, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, w, h); c.globalCompositeOperation = 'source-over'; }
  function bakeDim() {
    if (!stale(dimP, 1)) return dimP;
    const c = ctxOf(dimP, 96, 48), g = c.createLinearGradient(0, 0, 96, 0); g.addColorStop(0, 'rgba(5,6,16,0.74)'); g.addColorStop(0.66, 'rgba(5,6,16,0.7)'); g.addColorStop(1, 'rgba(5,6,16,0)'); c.fillStyle = g; c.fillRect(0, 0, 96, 48); feather(c, 96, 48); return dimP;
  }
  /** MAP (verify1, 9): a baked line on its own soft dark ground - it reads over fire, lit windows and pale walls. The ground is feathered away to the right and above and below; text t is blitted at (padX, 0) */
  const GRD = { x: 10 };
  function onGround(p, t, k = 1) {
    const pad = GRD.x = Math.round(px(9)), w = t.w + pad + px(30), h = t.h, c = ctxOf(p, w, h);
    let g = c.createLinearGradient(0, 0, w, 0); g.addColorStop(0, 'rgba(5,6,16,0)'); g.addColorStop(pad / w, `rgba(5,6,16,${0.7 * k})`); g.addColorStop(clamp((t.w + pad * 0.6) / w, 0.3, 0.9), `rgba(5,6,16,${0.62 * k})`); g.addColorStop(1, 'rgba(5,6,16,0)'); c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.globalCompositeOperation = 'destination-in'; g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.24, 'rgba(0,0,0,1)'); g.addColorStop(0.76, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, w, h); c.globalCompositeOperation = 'source-over';
    c.drawImage(t.c, pad, 0, t.w, t.h); return p;
  }
  function bakeSection(label, left, maxW) {
    if (!stale(secP, label, left, Math.round(maxW))) return secP;
    const full = left > 0 ? label + ' · ' + (opts.labels?.left ?? '남은 적') + ' ' + left : label;
    const ft = fitText(full, tsz(12.5), Math.max(px(40), maxW - 12), 600, FONTS.body, 0.85), str = ft.str;
    const t = bakeText(str, L.s, { size: ft.size, weight: 600, fill: left > 0 ? '#ffd9de' : COL.silver, lw: 2.8, stroke: 'rgba(6,6,16,0.86)' }, secP.t);
    secP.t = t; onGround(secP, t, 0.85);
    return secP;
  }
  /** the objective line under the resonance cells (state.objective, one short gold line; '' = none) */
  function bakeObjective(text, maxW) {
    if (!stale(objP, text, Math.round(maxW), 0)) return objP;
    const ft = fitText(text, tsz(13), Math.max(px(60), maxW - 12), 700, FONTS.body, 0.8);
    const t = bakeText(ft.str, L.s, { size: ft.size, weight: 700, fill: ['#fff2c8', COL.gold], lw: 2.8, stroke: 'rgba(8,6,16,0.86)' }, objP.t);
    objP.t = t; onGround(objP, t);
    return objP;
  }
  /** the screen while a place is built (state.loadTo { name, era }): the emblem of the night he goes to, the name of the place over an ornament, and the word that it is being loaded */
  function bakeLoad(name, era, word) {
    const past = era === 'past', r = px(40), room = (T.availW || L.vw) - px(36), ft = fitText(name, tsz(30, L.tmin + 6), room, 800, FONTS.title, 0.6), divW = px(280), divH = divW * (64 / 480), ts = tsz(13);
    const title = bakeText(ft.str, L.s, { size: ft.size, family: FONTS.title, weight: 800, fill: past ? ['#fff4ea', '#f0c9b4'] : ['#ffffff', '#cdd5f3'], lw: 4, stroke: 'rgba(4,4,12,0.9)' }), sub = bakeText(word, L.s, { size: ts, weight: 500, fill: '#a9a3bf' });
    const w = Math.max(title.w, divW, px(420)), cy = px(150), top = cy + r + px(16), h = Math.max(cy * 2, top + title.h + divH + sub.h * 1.6 + 8), c = ctxOf(loadP, w, h);
    const g = c.createRadialGradient(w / 2, cy, 2, w / 2, cy, px(149)); g.addColorStop(0, past ? 'rgba(150,44,52,0.42)' : 'rgba(66,92,176,0.42)'); g.addColorStop(0.5, past ? 'rgba(110,30,40,0.13)' : 'rgba(44,62,130,0.13)'); g.addColorStop(1, 'rgba(8,6,17,0)'); c.fillStyle = g; c.fillRect(0, 0, w, h);
    gem(c, w / 2, cy, r, { tint: past ? 'ruby' : null, facets: 12 }); sprite(c, past ? 'night_past' : 'night_now', w / 2, cy, r * 1.8, r * 1.8);
    let y = top; c.drawImage(title.c, w / 2 - title.w / 2, y, title.w, title.h); y += title.h * 0.84;
    c.save(); c.translate(w / 2, y + divH / 2); c.scale(1, -1); sprite(c, 'orn_div', 0, 0, divW, divH); c.restore(); y += divH * 0.96;
    c.drawImage(sub.c, w / 2 - sub.w / 2, y, sub.w, sub.h);
    return loadP;
  }
  function bakeBanner() {
    const b = banner, big = b.kind === 'area' || b.kind === 'clear', night = b.kind === 'night', dead = b.kind === 'dead', low = L.vh < 600, twin = (big || night) && !low;   // MEND2: on a low screen one ornament, under the name, and a smaller name: the card stays in the top third, off the hero
    const ts = tsz(night ? (low ? 34 : 40) : big ? (low ? 29 : 34) : dead ? 32 : 24, L.tmin + 6), divW = px(night ? (low ? 250 : 330) : big ? (low ? 230 : 300) : 210), divH = divW * (64 / 480);
    const room = (T.availW || L.vw) - px(36);   // long titles shrink, then are cut, to the safe width
    const ft = fitText(b.title, ts, room - ts, night ? 700 : dead ? 900 : 800, night ? FONTS.brush : FONTS.title, 0.6), tstr = ft.str, tsF = ft.size;
    const fsub = b.sub ? fitText(b.sub, tsz(14, L.tmin + 1), room - 20, 600) : null, substr = fsub ? fsub.str : '', subTs = fsub ? fsub.size : 0;
    const title = bakeText(tstr, L.s, night
      ? { size: tsF, family: FONTS.brush, weight: 700, fill: ['#fff6e0', '#ffc9a0'], lw: 4, stroke: 'rgba(20,4,10,0.9)', glow: 'rgba(226,54,78,0.55)', glowBlur: 9 }
      : dead ? { size: tsF, family: FONTS.title, weight: 900, fill: ['#ffd0d6', '#ff5a72'], lw: 4, stroke: 'rgba(16,2,8,0.9)' }
      : { size: tsF, family: FONTS.title, weight: 800, fill: ['#ffffff', '#cdd5f3'], lw: 4, stroke: 'rgba(6,6,18,0.86)' });
    const sub = substr ? bakeText(substr, L.s, { size: subTs, weight: 600, fill: '#eef3ff', lw: 3, stroke: 'rgba(5,6,16,0.9)' }) : null, pad = px(26);
    const w = Math.max(title.w, divW, sub ? sub.w + pad * 2 : 0) + 8, h = divH * (twin ? 2 : 1) + title.h * 0.86 + (sub ? sub.h * 0.8 : 0) + 6;
    const c = ctxOf(bannerP, w, h);
    let y = 2;
    if (twin) { sprite(c, 'orn_div', w / 2, y + divH / 2, divW, divH); y += divH * 0.82; }
    c.drawImage(title.c, w / 2 - title.w / 2, y - title.h * 0.07, title.w, title.h); y += title.h * 0.80;
    if (sub) {   // MEND2: the second line on its own dark ground, feathered at both ends
      const gw = sub.w + pad * 2, gx = w / 2 - gw / 2, gs = c.createLinearGradient(gx, 0, gx + gw, 0); gs.addColorStop(0, 'rgba(5,6,16,0)'); gs.addColorStop(0.2, 'rgba(5,6,16,0.66)'); gs.addColorStop(0.8, 'rgba(5,6,16,0.66)'); gs.addColorStop(1, 'rgba(5,6,16,0)'); c.fillStyle = gs; c.fillRect(gx, y + sub.h * 0.04, gw, sub.h * 0.72);
      c.drawImage(sub.c, w / 2 - sub.w / 2, y - sub.h * 0.1, sub.w, sub.h); y += sub.h * 0.72; }
    c.save(); c.translate(w / 2, y + divH / 2); if (big || night) c.scale(1, -1); sprite(c, 'orn_div', 0, 0, divW, divH); c.restore();
    if (!bandP.c || stale(bandP, 1)) {   // the soft dark band behind big banners: a 1 px wide gradient, stretched when drawn
      const k = ctxOf(bandP, 1, 64), g = k.createLinearGradient(0, 0, 0, 64);
      g.addColorStop(0, 'rgba(4,4,12,0)'); g.addColorStop(0.32, 'rgba(4,4,12,0.56)'); g.addColorStop(0.68, 'rgba(4,4,12,0.56)'); g.addColorStop(1, 'rgba(4,4,12,0)');
      k.fillStyle = g; k.fillRect(0, 0, 4, 64);   // (over the edge: at a scale of 2.7 the last pixel was covered by a part only, and stretched over the screen that was a hard upright edge)
    }
  }
  function bakeToast(o) {
    const ft = fitText(o.text, tsz(13.5, L.tmin + 1.5), Math.min(L.vw * 0.36, px(330)), 600, FONTS.body, 0.85), text = ft.str, ts = ft.size;   // a toast never grows into the fight
    const ih = px(26), tw = measure(text, ts, 600), w = tw + ih + px(34), h = px(34);
    const c = ctxOf(o, w + 6, h + 8);
    glassPanel(c, 3, 3, w, h, { cut: px(7), dense: 0.8, accent: o.kind === 'warn' ? 'ruby' : o.kind === 'item' ? 'gold' : null });
    const ix = 3 + px(9) + ih / 2, iy = 3 + h / 2;
    if (o.img && o.img.complete && o.img.naturalWidth) c.drawImage(o.img, ix - ih / 2, iy - ih / 2, ih, ih);
    else sprite(c, typeof o.icon === 'string' && !o.img ? o.icon : 'pouch', ix, iy, ih, ih);
    c.font = `600 ${ts}px ${FONTS.body}`; c.textBaseline = 'middle'; c.textAlign = 'left';
    c.lineWidth = 3; c.strokeStyle = 'rgba(4,4,12,0.85)'; c.lineJoin = 'round'; c.strokeText(text, ix + ih / 2 + px(8), iy + 1);
    c.fillStyle = o.kind === 'item' ? '#fff2d2' : '#ffffff'; c.fillText(text, ix + ih / 2 + px(8), iy + 1);
    c.textBaseline = 'alphabetic';
  }
  // coins (state.coins — BREAK lane): a small glass chip with the pouch and the count, under the status block where the toasts start. It slides in when
  // the count changes, counts up quickly, stays a few seconds and fades (the pause panel always shows the count: dialog.js).
  const coinP = mkPiece(), CN = { last: -1, shown: 0, t: 99, a: 0 };
  function bakeCoins(n) {
    if (!stale(coinP, n)) return coinP;
    const ts = tsz(14.5, L.tmin + 2.5), str = String(n), ih = px(23), tw = measure(str, ts, 700), w = tw + ih + px(27), h = px(30);
    const c = ctxOf(coinP, w + 6, h + 8);
    glassPanel(c, 3, 3, w, h, { cut: px(7), dense: 0.75, accent: 'gold' });
    const ix = 3 + px(9) + ih / 2, iy = 3 + h / 2;
    sprite(c, 'pouch', ix, iy, ih, ih);
    c.font = `700 ${ts}px ${FONTS.body}`; c.textBaseline = 'middle'; c.textAlign = 'left'; c.lineWidth = 3; c.strokeStyle = 'rgba(4,4,12,0.85)'; c.lineJoin = 'round';
    c.strokeText(str, ix + ih / 2 + px(6), iy + 1); c.fillStyle = '#fff2d2'; c.fillText(str, ix + ih / 2 + px(6), iy + 1);
    c.textBaseline = 'alphabetic';
    return coinP;
  }
  // SCREENS (11-19): the draughts the hero carries (Rook's holy water - model.draughts), a small bottle and its count right of the candles; and the line of the
  // guide candle under the objective (model.guideLine()). Both are baked when their value changes and cost one drawImage a frame.
  const drP = mkPiece(), guideP = mkPiece();
  function bakeDraught(n) {
    if (!stale(drP, n)) return drP;
    const ts = tsz(13.5, L.tmin + 2), ih = px(27), str = '×' + n, tw = measure(str, ts, 800), w = ih + tw + px(6), h = px(34);
    const c = ctxOf(drP, w + 4, h);
    const b = bakeIcon('draught', ih, L.s); c.drawImage(b.c, 2 + ih / 2 - b.w / 2, h / 2 - b.w / 2, b.w, b.w);
    c.font = `800 ${ts}px ${FONTS.body}`; c.textBaseline = 'middle'; c.textAlign = 'left'; c.lineWidth = 3; c.strokeStyle = 'rgba(4,4,12,0.85)'; c.lineJoin = 'round';
    c.strokeText(str, 2 + ih + px(1), h / 2 + px(4)); c.fillStyle = '#dff0ff'; c.fillText(str, 2 + ih + px(1), h / 2 + px(4)); c.textBaseline = 'alphabetic';
    return drP;
  }
  function bakeGuide(text, maxW) {
    if (!stale(guideP, text, Math.round(maxW), 0)) return guideP;
    const ih = px(17), ft = fitText(text, tsz(12.5), Math.max(px(60), maxW - ih - 12), 700, FONTS.body, 0.8), tw = measure(ft.str, ft.size, 700), h = Math.max(ih, ft.size * 1.5) + 4, w = ih + px(4) + tw + 8;
    const c = ctxOf(guideP, w + px(24), h); { const g = c.createLinearGradient(0, 0, w + px(24), 0); g.addColorStop(0, 'rgba(5,6,16,0.5)'); g.addColorStop(0.75, 'rgba(5,6,16,0.46)'); g.addColorStop(1, 'rgba(5,6,16,0)'); c.fillStyle = g; c.fillRect(0, h * 0.12, w + px(24), h * 0.76); }
    const b = bakeIcon('guide', ih, L.s); c.drawImage(b.c, ih / 2 - b.w / 2, h / 2 - b.w / 2, b.w, b.w);
    c.font = `700 ${ft.size}px ${FONTS.body}`; c.textBaseline = 'middle'; c.textAlign = 'left'; c.lineWidth = 2.8; c.strokeStyle = 'rgba(8,6,16,0.86)'; c.lineJoin = 'round';
    c.strokeText(ft.str, ih + px(4), h / 2 + 1); c.fillStyle = '#ffe9b8'; c.fillText(ft.str, ih + px(4), h / 2 + 1); c.textBaseline = 'alphabetic';
    return guideP;
  }
  // one prompt chip: [key cap | action icon] label
  function promptW(p, ts) { return measure(p.label ?? '', ts, 600) + px(18) + px(26); }
  function drawPrompt(c, p, x, y, ts, mode) {
    const h = px(28), w = promptW(p, ts);
    glassPanel(c, x, y, w, h, { cut: px(6), dense: 0.45 });
    const ix = x + px(8) + px(11), iy = y + h / 2;
    if (mode === 'touch') sprite(c, p.icon ?? PROMPT_ICON[p.action] ?? 'interact', ix, iy, px(23), px(23));
    else {
      const name = keyName(p.action, mode), ks = Math.max(9, ts * 0.86), kw = Math.max(px(20), measure(name, ks, 800) + 8);
      chamfer(c, ix - kw / 2, iy - px(10), kw, px(20), px(4)); c.fillStyle = 'rgba(236,241,255,0.92)'; c.fill();
      c.font = `800 ${ks}px ${FONTS.body}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#0b0d1c'; c.fillText(name, ix, iy + 0.5);
    }
    c.font = `600 ${ts}px ${FONTS.body}`; c.textAlign = 'left'; c.textBaseline = 'middle';
    c.lineWidth = 2.4; c.lineJoin = 'round'; c.strokeStyle = 'rgba(4,4,12,0.7)'; c.strokeText(p.label ?? '', x + px(8) + px(26), iy + 1);
    c.fillStyle = COL.silver; c.fillText(p.label ?? '', x + px(8) + px(26), iy + 1); c.textBaseline = 'alphabetic';
    return w;
  }
  function keyName(action, mode) {
    try {
      if (opts.keyLabel) { const v = opts.keyLabel(action, mode); if (v) return v; }
      if (mode === 'pad') { const b = input?.bindings?.pad?.[action]?.[0]; return typeof b === 'number' ? (PAD_NAMES[b] ?? 'B' + b) : String(b ?? '?'); }
      const code = input?.bindings?.key?.[action]?.[0] ?? '';
      return KEY_NAMES[code] ?? String(code).replace(/^Key|^Digit|^Arrow|^Numpad/, '') ?? '?';
    } catch { return '?'; }
  }
  const promptSig = [];
  function bakePrompts(s, mode) {
    const list = s.prompts; let n = 0, changed = promptRow.ep !== L.epoch || promptRow.mode !== mode;
    if (list) for (let i = 0; i < list.length; i++) { const p = list[i]; if (p.x != null) continue; if (promptSig[n * 2] !== p.action || promptSig[n * 2 + 1] !== p.label) { changed = true; promptSig[n * 2] = p.action; promptSig[n * 2 + 1] = p.label; } n++; }
    if (promptRow.n !== n) changed = true;
    if (!changed) return;
    promptRow.ep = L.epoch; promptRow.mode = mode; promptRow.n = n;
    if (!n) { promptRow.w = 0; return; }
    const ts = tsz(13, L.tmin + 1), gap = px(8); let w = 6;
    for (let i = 0; i < list.length; i++) if (list[i].x == null) w += promptW(list[i], ts) + gap;
    const c = ctxOf(promptRow, w, px(28) + 10); let x = 3;
    for (let i = 0, k = 0; i < list.length; i++) if (list[i].x == null) { const cw = drawPrompt(c, list[i], x, 4, ts, mode); if (k < 8) { rowX[k] = x; rowW[k] = cw; k++; } x += cw + gap; }
  }
  function bakeWorldPrompt(slot, p, mode) {
    if (!stale(slot, mode, p.action, p.label)) return;
    const ts = tsz(13, L.tmin + 1), w = promptW(p, ts), c = ctxOf(slot, w + 8, px(28) + 10);
    drawPrompt(c, p, 4, 4, ts, mode);
  }
  const NUM_STYLE = { size: 0, family: FONTS.brush, weight: 700, fill: null, lw: 0, stroke: 'rgba(10,6,18,0.92)', glow: null, glowBlur: 7, swoosh: null }, NUM_FILL = ['#fff', '#fff'];
  function bakeNumber(slot, n) {
    slot.str = n.str; slot.color = n.color; slot.big = !!n.big; slot.ep = L.epoch;
    const big = !!n.big, col = n.color || '#fff', white = col === '#fff' || col === '#ffffff' || col === 'white';
    // MEND2: his blows are white to gold (a strong one larger and brighter gold), red is only what he loses himself; a word (game/index.js WORD) is small and cold
    const o = NUM_STYLE, word = col === 'word', red = col === '#ff7060', gold = col === '#ffd870'; o.size = word ? tsz(23, L.tmin + 4) : tsz(big ? 47 : gold ? 38 : 33, L.tmin + 6); o.lw = big ? 5.5 : 4.5; o.stroke = red ? 'rgba(26,2,8,0.94)' : word ? 'rgba(6,12,26,0.92)' : 'rgba(26,13,4,0.94)';
    NUM_FILL[0] = word ? '#f2f9ff' : red ? '#ff9c92' : big ? '#fffbe6' : gold ? '#fff3c4' : white ? '#ffffff' : col; NUM_FILL[1] = word ? '#9cc8ea' : red ? '#f0303f' : big ? '#ffb41e' : gold ? '#ffc64a' : white ? '#ffe3a6' : col; o.fill = NUM_FILL;
    o.glow = big ? 'rgba(255,176,48,0.55)' : word ? 'rgba(120,190,240,0.5)' : null; o.swoosh = null;
    bakeText(String(n.str), L.s, o, slot);
  }
  const CALL_STYLE = {
    parry: { fill: ['#fffbe8', '#f1d48a'], glow: 'rgba(241,212,138,0.55)', swoosh: 'rgba(241,212,138,0.75)' },
    guard: { fill: ['#ffffff', '#bcd0ff'], glow: null, swoosh: 'rgba(170,196,255,0.6)' },
    break: { fill: ['#fff0f2', '#ff5a72'], glow: 'rgba(226,54,78,0.6)', swoosh: 'rgba(226,54,78,0.8)' },
    info: { fill: ['#ffffff', '#d6ddf7'], glow: null, swoosh: null },
  };

  // the lesson of a control (12-23): name, picture and one or two lines in the free middle above the stick and the buttons. As a notice of 2.6 s it was gone before a new
  // player had read it: now it stays until it could be read AND the thing was done once (storyhost.js _lessonTick), LESSON_MAX s at most; its clock stands while a talk, a film or a panel is up
  const LESSON_MAX = 18, lessonP = mkPiece(), LS = { on: false, hold: false, n: 0, t: 0, out: 0, min: 3, max: 18, id: '', text: '', label: '', action: null, done: false, met: false, next: null, x: 0, y: 0, w: 0, h: 0 };
  function lesson(text, o = {}) {
    if (LS.on && !LS.out && LS.t < LS.min && LS.id !== o.id) { LS.next = { text, o, done: false }; return; }   // the one before it is read first
    LS.on = true; LS.n++; LS.met = false; LS.t = 0; LS.out = 0; LS.done = false; LS.next = null; LS.id = o.id ?? ''; LS.label = o.label ?? ''; LS.text = String(text); { const q = `「${LS.label}」 — `; if (LS.label && LS.text.startsWith(q)) LS.text = LS.text.slice(q.length); }   // (the name stands above the line already)
    LS.action = o.action ?? null; LS.min = 2.4 + LS.text.length * 0.07; LS.max = o.told === true ? LS.min + 1 : LS.action !== null || LS.id === 'move' ? LESSON_MAX : LS.min + 4;   // (a line with nothing to do is only read; told = said once at the moment it matters: it goes when it could be read, without the mark of a thing done)
  }
  /** now = it goes at once, read or not (ULT: the great blow has begun, nothing lies over it) */
  function lessonDone(id, now) { if (LS.next) { if (LS.next.o.id === id) { if (now) LS.next = null; else LS.next.done = true; } } else if (LS.on && LS.id === id) { LS.done = true; if (now && !LS.out) LS.out = 1e-6; } }
  /** MEND 3: gone in this very moment, shown or waiting (it has lost its sense: she is sent, the one it spoke to is no longer played). No id = whatever is there */
  function lessonDrop(id) { const q = LS.next; if (q !== null && (id === undefined || q.o.id === id)) LS.next = null; if (LS.on && (id === undefined || LS.id === id)) { const n = LS.next; LS.on = false; LS.next = null; if (n !== null) { lesson(n.text, n.o); LS.done = n.done; } } }
  function lessonTick(dt, war) {
    LS.t += dt;
    // MEND3: in a fight a lesson does not stand through a whole exchange: it goes 1.5 s after it could be read, that of the deflect as soon as he has done it once
    const blow = LS.id === 'parry' || LS.id === 'guard'; if (!LS.out && war && LS.action !== null && (LS.t > LS.min + (blow ? 1.5 : 5) || (blow && LS.done && LS.t > 2.2))) { LS.out = 1e-6; return; }
    if (!LS.out) { if (LS.t > LS.max || (LS.t > LS.min && (LS.done || LS.next !== null))) LS.out = 1e-6; return; }
    if ((LS.out += dt) < 0.45) return;
    const q = LS.next; LS.on = false; LS.next = null; if (q !== null) { lesson(q.text, q.o); LS.done = q.done; }
  }
  function bakeLesson(room, mode) {
    if (!stale(lessonP, LS.n * 2 + (LS.done ? 1 : 0), mode, Math.round(room))) return lessonP;
    const ls = tsz(14.5, L.tmin + 2), ih = px(38), tx = 3 + px(11) + ih + px(11), maxW = room - tx - px(16); let ts = tsz(15, L.tmin + 2.5), lines = wrapLines(LS.text, maxW, ts, 600);
    for (let i = 0; i < 6 && lines.length > 2; i++) { ts *= 0.94; lines = wrapLines(LS.text, maxW, ts, 600); }
    if (lines.length === 2) for (let k = 0.94; k > 0.5 && measure(lines[1], ts, 600) < measure(lines[0], ts, 600) * 0.6; k -= 0.06) { const q = wrapLines(LS.text, maxW * k, ts, 600); if (q.length > 2) break; lines = q; }   // ULT: no single word left alone on the second line
    let tw = LS.label ? measure(LS.label, ls, 800, FONTS.title) + px(30) : 0; for (const q of lines) tw = Math.max(tw, measure(q, ts, 600));
    const lh = ts * 1.42, top = LS.label ? ls * 1.5 : 0, w = tx + tw + px(16), h = Math.max(ih + px(14), px(8) + top + lines.length * lh + px(8)), c = ctxOf(lessonP, w + 6, h + 8), iy = 3 + h / 2, ix = 3 + px(11) + ih / 2;
    glassPanel(c, 3, 3, w, h, { cut: px(9), dense: 0.86, accent: 'gold' });
    if (LS.id === 'move') {   // the stick as it lies on the screen: a ring, its knob pushed to the right, four points
      const r = ih * 0.36; c.lineWidth = px(1.6); c.strokeStyle = 'rgba(214,224,255,0.85)'; c.beginPath(); c.arc(ix, iy, r, 0, TAU); c.stroke(); c.fillStyle = 'rgba(214,224,255,0.9)';
      for (let i = 0; i < 4; i++) { const u = Math.cos(i * TAU / 4), v = Math.sin(i * TAU / 4), q = r + px(5.4), e = px(3); c.beginPath(); c.moveTo(ix + u * q, iy + v * q); c.lineTo(ix + u * (q - e) - v * e, iy + v * (q - e) + u * e); c.lineTo(ix + u * (q - e) + v * e, iy + v * (q - e) - u * e); c.closePath(); c.fill(); }
      const g = c.createRadialGradient(ix + r * 0.3, iy - r * 0.2, 0, ix + r * 0.42, iy, r * 0.62); g.addColorStop(0, '#ff9aa8'); g.addColorStop(1, '#a01c34'); c.fillStyle = g; c.beginPath(); c.arc(ix + r * 0.42, iy, r * 0.56, 0, TAU); c.fill(); c.lineWidth = px(1); c.strokeStyle = 'rgba(255,228,232,0.8)'; c.stroke();
    } else if (mode === 'touch' && LS.id === 'dawn_wall') halfSun(c, ix, iy, ih * 0.5);   // PIECE 4: the half sun of Bran's great blow, as on its button (shield_sun is the picture of his 「버팀」)
    else if (mode === 'touch' && LESSON_ICON[LS.id] !== undefined) { const b = bakeIcon(LESSON_ICON[LS.id], ih * 0.94, L.s); c.drawImage(b.c, ix - b.w / 2, iy - b.w / 2, b.w, b.w); }   // PIECE 2: her buttons show her things
    else if (mode === 'touch' || !LS.action) sprite(c, LESSON_GUARD[LS.id] === 1 ? 'guard' : LS.action ? PROMPT_ICON[LS.action] ?? 'interact' : LESSON_SPRITE[LS.id] ?? 'bell', ix, iy, ih, ih);
    else {
      const name = keyName(LS.action, mode), ks = Math.max(10, ts), kw = Math.max(px(26), measure(name, ks, 800) + 10);
      chamfer(c, ix - kw / 2, iy - px(13), kw, px(26), px(5)); c.fillStyle = 'rgba(236,241,255,0.92)'; c.fill(); c.font = `800 ${ks}px ${FONTS.body}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#0b0d1c'; c.fillText(name, ix, iy + 0.5);
    }
    c.textBaseline = 'middle'; c.textAlign = 'left'; c.lineJoin = 'round'; let y = 3 + (h - top - lines.length * lh) / 2;
    if (LS.label) {
      c.font = `800 ${ls}px ${FONTS.title}`; c.lineWidth = 3; c.strokeStyle = 'rgba(4,4,12,0.85)'; c.strokeText(LS.label, tx, y + top * 0.48); c.fillStyle = '#ffe3a1'; c.fillText(LS.label, tx, y + top * 0.48);
      if (LS.done) { const mx = tx + measure(LS.label, ls, 800, FONTS.title) + px(9), my = y + top * 0.48, r = px(4.6); c.beginPath(); c.moveTo(mx, my); c.lineTo(mx + r, my + r); c.lineTo(mx + r * 2.9, my - r * 1.2); c.lineWidth = px(3.4); c.stroke(); c.lineWidth = px(2); c.strokeStyle = '#ffe3a1'; c.stroke(); }
      y += top;
    }
    c.font = `600 ${ts}px ${FONTS.body}`; for (const q of lines) { c.lineWidth = 3; c.strokeStyle = 'rgba(4,4,12,0.85)'; c.strokeText(q, tx, y + lh / 2); c.fillStyle = '#ffffff'; c.fillText(q, tx, y + lh / 2); y += lh; }
    c.textBaseline = 'alphabetic'; return lessonP;
  }

  // ULT: the name of the great blow, 1.1 s in the lettering of the names of places, low in the left third (pad.js button 'burst', docs/v2/UI_API.md 11.4). Baked once at the start of the blow, then one drawImage a frame
  const BLOW_T = 1.1, blowP = mkPiece(), BW = { on: false, t: 0, str: '', x: 0, y: 0, k: 1, set: false }, WARM = '만월의 종';
  function blow(str) { BW.on = true; BW.t = 0; BW.str = String(str ?? ''); BW.set = false; }
  function bakeBlow(str) {
    const ts = tsz(L.vh < 600 ? 40 : 48, L.tmin + 10); if (!stale(blowP, str, Math.round(ts * 4))) return blowP;
    const t = bakeText(str, L.s, { size: ts, family: FONTS.title, weight: 800, fill: ['#ffffff', '#c3d2fb'], lw: 5, stroke: 'rgba(6,8,24,0.86)', glow: 'rgba(158,186,255,0.6)', glowBlur: 11 }), dw = t.w * 0.94, dh = dw * (64 / 480), w = t.w + 8, h = t.h * 0.86 + dh, c = ctxOf(blowP, w, h);
    c.drawImage(t.c, 4, 0, t.w, t.h); c.save(); c.translate(w / 2, t.h * 0.8 + dh / 2); c.scale(1, -1); sprite(c, 'orn_div', 0, 0, dw, dh); c.restore(); return blowP;
  }
  function drawBlow(ctx, vw, vh, sf) {
    const p = bakeBlow(BW.str), t = BW.t; if (!p.c) return;
    if (!BW.set) {   // where it stands is said once, at its beginning: left of him with room for the camera that goes in to him; a hero at the left side of the picture gets it on his other hand
      BW.set = true; const x0 = sf.l + px(26), hero = HB[2] > HB[0], third = vw * 0.36, k = Math.min(1, (third - x0) / p.w); BW.k = k; BW.x = x0; BW.y = vh * (vh < 600 ? 0.545 : 0.64) - p.h * k / 2;
      if (hero && HB[0] < x0 + p.w * k + px(8)) BW.x = Math.min(vw - sf.r - p.w * k - px(40), Math.max(HB[2] + px(60), vw * 0.52)), BW.y = vh * 0.3;
    }
    const a = clamp(Math.min(t / 0.12, (BLOW_T - t) / 0.3), 0, 1), e = 1 - (1 - clamp(t / 0.22, 0, 1)) ** 3, k = BW.k * (1 + 0.1 * (1 - e)), dx = (e - 1) * px(34) + t * px(9);
    ctx.globalAlpha = a; ctx.drawImage(p.c, BW.x + dx, BW.y - p.h * (k - BW.k) / 2, p.w * k, p.h * k); ctx.globalAlpha = 1;
  }
  // ───── events ─────
  function setBanner(kind, title, sub, auto) {   // auto = the test area's own 'done' banner (update below); a 'clear' banner asked through the API is the story's closing banner (MAGIC 6b, UI_API 10.10)
    banner.on = true; banner.kind = kind; banner.t = 0; banner.sub = sub ?? ''; banner.auto = auto === true;
    banner.title = title ?? (kind === 'night' ? (opts.labels?.nightChanged ?? '오늘 밤이 달라졌다') : '');
    banner.dur = kind === 'night' ? 3.6 : kind === 'area' ? 3.2 : kind === 'dead' ? 1e9 : kind === 'clear' ? (auto === true ? 1e9 : 1.6) : 2.6;   // the story's closing banner stands for the 1.6 s before the ending card (src/v2/game/chapter.js END_CARD) and is gone when the card opens
    banner.dirty = true;
  }
  function addToast(text, o = {}) {
    let slot = toasts.find((q) => !q.on);
    if (!slot) { slot = toasts[0]; for (const q of toasts) if (q.t > slot.t) slot = q; }
    slot.on = true; slot.t = 0; slot.dur = o.time ?? 2.6; slot.text = String(text); slot.kind = o.kind ?? 'info'; slot.icon = o.icon ?? (slot.kind === 'item' ? 'pouch' : slot.kind === 'warn' ? 'candle_dead' : 'bell'); slot.img = null; slot.dirty = true; slot.y = -1;
    if (typeof o.icon === 'string' && /[./]/.test(o.icon)) {   // an image URL (item art): bake again when it arrives
      let im = icons.get(o.icon);
      if (!im) { im = new Image(); im.src = o.icon; icons.set(o.icon, im); }
      slot.img = im; if (!im.complete) im.addEventListener('load', () => { if (slot.img === im) slot.dirty = true; }, { once: true });
    }
  }
  function addCallout(x, y, z, text, kind = 'info', big = false) {
    let slot = calls.find((q) => !q.on); if (!slot) { slot = calls[0]; for (const q of calls) if (q.t > slot.t) slot = q; }
    slot.on = true; slot.t = 0; slot.x = x; slot.y = y; slot.z = z; slot.kind = kind; slot.dur = kind === 'num' ? 0.8 : 1.15;
    if (kind === 'num') { NUMTMP.str = text; NUMTMP.color = '#fff'; NUMTMP.big = big; bakeNumber(slot, NUMTMP); }
    else { const st = CALL_STYLE[kind] ?? CALL_STYLE.info; bakeText(String(text), L.s || 2, { size: tsz(31, L.tmin + 5), family: FONTS.brush, weight: 700, fill: st.fill, lw: 4, stroke: 'rgba(10,6,18,0.92)', glow: st.glow, glowBlur: 7, swoosh: st.swoosh }, slot); }
  }
  const NUMTMP = { str: '', color: '#fff', big: false };
  onAtlas(() => { L.epoch++; });

  // ───── per tick ─────
  function update(dt, s) {
    metrics(s);
    T.t += dt;
    const hero = s.hero ?? {}, hpMax = s.heroHpMax || 1;
    const max = clamp(Math.round(s.candles?.max ?? s.candleMax ?? 5), 3, 16);
    const lit = s.candles ? s.candles.lit : clamp((hero.hp ?? hpMax) / hpMax, 0, 1) * max;
    if (T.lit < 0) { T.lit = lit; T.litShown = lit; }
    if (lit < T.lit - 1e-3) { T.hurt = 0.7; for (let i = Math.ceil(lit); i < Math.ceil(T.lit) && i < 16; i++) smoke[i] = 0.9; }
    T.lit = lit; T.max = max;
    T.litShown += (lit - T.litShown) * Math.min(1, dt * 9);
    T.hurt = Math.max(0, T.hurt - dt);
    for (let i = 0; i < 16; i++) if (smoke[i] > 0) smoke[i] = Math.max(0, smoke[i] - dt);
    const rv = s.resonance ? s.resonance.value : 0; T.res += (rv - T.res) * Math.min(1, dt * 8);
    { const n = s.coins | 0;   // the purse: no pop for the count the game starts with; a change shows the chip and the number runs up to it
      if (CN.last < 0) { CN.last = n; CN.shown = n; } else if (n !== CN.last) { if (n < CN.shown) CN.shown = n; CN.last = n; CN.t = 0; }
      if (CN.shown < n) CN.shown = Math.min(n, CN.shown + Math.max(dt * 24, (n - CN.shown) * dt * 9));
      CN.t += dt; const want = CN.t < 3.6 ? 1 : 0; CN.a += (want - CN.a) * Math.min(1, dt * (want ? 14 : 2.6)); if (CN.a < 0.004) CN.a = 0; }
    const b = s.boss;
    if (b) { const k = clamp(b.hp / (b.hpMax || 1), 0, 1); if (T.bossId !== b.name) { T.bossId = b.name; T.bossShown = k; } if (k < T.bossK - 1e-5) { T.bossHold = 0.45; T.bossHit = 1; } T.bossK = k; T.bossHit = Math.max(0, T.bossHit - dt * 4);   // MEND3: the lost piece stands pale for half a second, then it drains (it was going from the first moment: a blow of two in a hundred was a hair for a few pictures, nobody saw it)
      if (k > T.bossShown) T.bossShown = k; else if ((T.bossHold -= dt) <= 0) T.bossShown = Math.max(k, T.bossShown - Math.max(0.05, (T.bossShown - k) * 3) * dt); } else T.bossId = '';
    {   // PIECE 4: the captain's lock: a new crack (or a blow on the open collar's shutting) shakes it; what an opening has won is remembered until the next one
      const lk = b ? b.lock ?? null : null, on = lk !== null; if (on !== T.lk) { T.lk = on; T.lkCr = on ? lk.cracks | 0 : -1; T.lkHit = 0; T.clOn = false; T.clA = T.clB = 0; }
      if (on) { const cr = lk.cracks | 0, op = b.clasp > 0; if (cr > T.lkCr) T.lkHit = 1; T.lkCr = cr; T.clK = T.bossK; if (op !== T.clOn) { T.clOn = op; T.lkHit = 1; if (op) T.clA = T.clB = T.clK; } if (op) T.clB = T.clK; } if (T.lkHit > 0) T.lkHit = Math.max(0, T.lkHit - dt * 3.4);
    }
    {   // PIECE 4: the strokes: a number (how many are left) or seven marks (1 = he still stands)
      const q = s.strokes, arr = q !== null && typeof q === 'object', n = arr ? 7 : typeof q === 'number' && q >= 0 ? 7 : 0; if (n !== SK.n) { SK.n = n; for (let i = 0; i < 7; i++) { SK.t[i] = 0; SK.was[i] = n === 0 ? 0 : arr ? (q[i] ? 1 : 0) : i < 7 - q ? 0 : 1; } }
      if (n > 0) for (let i = 0; i < 7; i++) { const v = arr ? (q[i] ? 1 : 0) : i < 7 - q ? 0 : 1; if (v !== SK.was[i]) { SK.was[i] = v; SK.t[i] = 1; } else if (SK.t[i] > 0) SK.t[i] = Math.max(0, SK.t[i] - dt * 0.7); }
    }
    { const E = s.enemies; if (E) for (let i = 0; i < E.length; i++) { const H = E[i]._hd; if (H === undefined) continue; const f = clamp(E[i].hp / E[i].hpMax, 0, 1); if (H[4] > f + 0.001) { if ((H[5] += dt) > 0.3) H[4] = Math.max(f, H[4] - dt * 1.2); } else { H[4] = f; H[5] = 0; } } }
    const lk = hero.lock ?? null; if (lk !== T.lockId) { T.lockId = lk; T.lockPulse = 0.28; } T.lockPulse = Math.max(0, T.lockPulse - dt);
    // names appear by themselves when the place changes
    const aid = s.area?.id ?? null, sid = s.section?.id ?? null;
    if (aid !== T.brA || sid !== T.brS) { T.brA = aid; T.brS = sid; const B = BRIGHT[aid]; T.brWant = B !== undefined && (B === true || B.indexOf(sid) >= 0) ? 1 : 0; }
    if (T.bright !== T.brWant) { T.bright += (T.brWant - T.bright) * Math.min(1, dt * 4); if (Math.abs(T.brWant - T.bright) < 0.01) T.bright = T.brWant; }
    if (!s.loading && !s.message) {
      const keep = banner.on && banner.kind === 'night';   // the night banner is never replaced by a place name
      // STORY2 (11-19): the place name never sits over a scene. It is not shown at all on arriving in the other night of the same place (same name: the night badge, the
      // year stamp and the night banner say it); otherwise it waits while the story holds the hero (state.story / state.cut) and comes up when the story lets go - or
      // is dropped when the scene lasts longer than five seconds (the place has been looked at all that time; the story's own banner had the stage).
      if (aid !== T.areaId) { const twin = !!s.area?.name && s.area.name === T.areaName; if (!twin && banner.on && (banner.kind === 'area' || banner.kind === 'section')) banner.on = false; T.areaId = aid; T.secId = sid; T.areaName = s.area?.name ?? null; T.areaWait = s.area?.name && !twin ? 1e-4 : 0; }
      if (T.areaWait > 0) {
        if (s.story || s.cut) { if ((T.areaWait += dt) > 5) T.areaWait = 0; }
        else { T.areaWait = 0; if (!keep && !(banner.on && banner.kind === 'area')) setBanner('area', s.area.name, s.section?.label && s.section.label !== s.area.name ? s.section.label : ''); }
      }
      else if (sid !== T.secId) {   // MEND2: he walks on while the area's card is up: its second line says the same place as the line at the top left
        T.secId = sid; const lab = s.section?.label;
        if (lab && !keep) { if (banner.on && banner.kind === 'area' && banner.t < banner.dur - 0.9) { const sub = lab !== s.area?.name ? lab : ''; if (sub !== banner.sub) { banner.sub = sub; banner.dirty = true; } } else setBanner('section', lab); }
      }
    }
    if (s.done && !(banner.on && banner.kind === 'clear')) setBanner('clear', s.doneTitle ?? opts.labels?.clear ?? '시범 구간 끝', s.doneSub ?? opts.labels?.clearSub ?? '공격 단추를 누르면 처음부터 다시 시작합니다', true);
    else if (!s.done && banner.on && banner.kind === 'clear' && banner.auto) banner.on = false;
    if (hero.dead && !(banner.on && banner.kind === 'dead')) setBanner('dead', opts.labels?.dead ?? '촛불이 꺼졌다');
    else if (!hero.dead && banner.on && banner.kind === 'dead') banner.on = false;
    // POLISH (11-19): while the pause panel or one of its screens is up (T.veil, set by the glue) no banner is drawn and its clock stands - it does not run out unseen
    const held = T.talk && banner.on && (banner.kind === 'night' || banner.kind === 'area');   // (VERIFY1: the name of the night lay over the first page of talk after a bell: it waits, clock stopped, until the talk is over)
    const film = s.film === true, drop = film && banner.on && (banner.kind === 'area' || banner.kind === 'section'); T.film = film;   // PIECE 4 (VERIFY 3, U9): a film has the picture for itself: the name of the place goes, the notices wait
    BP[3] = clamp(BP[3] + (T.hush || held || drop || (T.crowd && banner.on) ? -dt / 0.15 : dt / 0.3), 0, 1); if (drop && BP[3] <= 0) banner.on = false;
    // behind a long pause; when the panel closes the banner comes back over a third of a second and goes on for the rest of its time
    if (T.veil) T.bv = 0; else if (T.bv < 1) T.bv = Math.min(1, T.bv + dt / 0.32);
    if (banner.on && !T.veil && !held) { banner.t += dt; if (banner.t >= banner.dur) banner.on = false; }
    if (LS.on && LS.action === 'lock' && !LS.done) { if (s.left > 0) LS.met = true; else if (LS.met) { LS.done = true; LS.met = false; } }   // the lesson 「다음 적」 is over when the fight is
    if (LS.on && (!LS.hold || (s.great && LS.out > 0)) && !T.veil && !(banner.on && banner.kind === 'dead')) lessonTick(dt, s.left > 0);   // (s.great: while the great blow lasts no lesson lies over it, its clock stands; one that was going away goes)
    if (BW.on && !T.veil && (BW.t += dt) >= BLOW_T) BW.on = false;
    { const f = s.pad?.burst?.full === true; T.moonK = f ? Math.min(1, T.moonK + dt * 5) : Math.max(0, T.moonK - dt * 4); }   // ULT
    if (!film) for (let i = 0; i < TOAST_SLOTS; i++) { const o = toasts[i]; if (o.on) { o.t += dt; if (o.t >= o.dur) o.on = false; } }
    for (let i = 0; i < CALL_SLOTS; i++) { const o = calls[i]; if (o.on) { o.t += dt; if (o.t >= o.dur) o.on = false; } }
  }

  // ───── MAP (verify1, 9): one rule of places for the words of the play screen ─────
  // A banner never lies on a button prompt, the objective, a notice or the boss bar: every frame the boxes drawn are noted (keepOff) and the next frame's banner takes the
  // free place nearest to its own - higher first, clear of the hero as well, then a little smaller, then under them - and glides there. While a choice is asked (hush) it steps aside entirely.
  const OB = new Float64Array(4 * 24), HB = new Float64Array(4), BP = new Float64Array(5); let OBN = 0; BP[0] = -1; BP[2] = 1; BP[3] = 1;   // BP: its y, the clock of the last frame, its scale, its share of alpha, the place it goes to
  function keepOff(x, y, w, h) { if (OBN < 24) { const i = OBN++ * 4; OB[i] = x; OB[i + 1] = y; OB[i + 2] = x + w; OB[i + 3] = y + h; } }
  function clash(x0, x1, y, h, g, hero) { let hit = 0; if (hero && HB[0] < x1 && HB[2] > x0) hit = Math.max(0, Math.min(HB[3], y + h / 2) - Math.max(HB[1], y - h / 2)); for (let i = 0; i < OBN; i++) { const q = i * 4; if (OB[q] >= x1 || OB[q + 2] <= x0) continue; const o = Math.min(OB[q + 3] + g, y + h / 2) - Math.max(OB[q + 1] - g, y - h / 2); if (o > hit) hit = o; } return hit; }
  /** a number or a called word that would rise into the standing banner stays under it (y = the middle of the word) */
  function offBanner(x, y, w, h) { return banner.on && !T.veil && BP[3] > 0.05 && banner.t > 0.05 && x + w / 2 > BR.x && x - w / 2 < BR.x + BR.w && y + h / 2 > BR.y && y - h / 2 < BR.y + BR.h ? BR.y + BR.h + h / 2 + 2 : y; }
  function placeBanner(vw, vh, sf, want) {
    const g = px(5), dt = clamp(T.t - BP[1], 0, 0.1), fresh = BP[0] < 0 || T.t - BP[1] > 0.25 || banner.t < 0.05; BP[1] = T.t;
    let y = want, k = 1;
    // MEND2. 0..2: at its own place or higher, a little smaller each time · 3: small, under his feet · 4: nothing is free: it steps aside. It never lies on the hero.
    let crowd = false;
    for (let pass = 0; pass < 5; pass++) {
      if (pass === 4) { crowd = true; break; }
      k = pass === 0 ? 1 : pass === 1 ? 0.8 : 0.66; const h = bannerP.h * k, w = bannerP.w * k, x0 = vw / 2 - w / 2, x1 = vw / 2 + w / 2, lo = pass === 3 ? HB[3] + h / 2 : sf.t + h / 2 + 2, hi = pass < 3 ? want : vh * 0.8; y = Math.max(lo, want); if (pass === 3 && lo > hi) continue;
      if (clash(x0, x1, y, h, g, true) <= 0) break;
      let best = -1, bd = 1e9;
      for (let i = -2; i < OBN * 2; i++) { const q = (i >> 1) * 4, c = i === -2 ? HB[3] + h / 2 + 1 : i < 0 ? HB[1] - h / 2 - 1 : i & 1 ? OB[q + 3] + g + h / 2 + 0.5 : OB[q + 1] - g - h / 2 - 0.5; if (c < lo || c > hi) continue; const d = Math.abs(c - want); if (d < bd && clash(x0, x1, c, h, g, true) <= 0) { bd = d; best = c; } }
      if (best >= 0) { y = best; break; }
    }
    T.crowd = crowd && banner.kind !== 'dead'; if (T.crowd && !fresh) return BP[0];
    BP[4] = y; if (fresh) { BP[0] = y; BP[2] = k; } else { const e = 1 - Math.exp(-dt * 11); BP[0] += (y - BP[0]) * e; BP[2] += (k - BP[2]) * e; }
    return BP[0];
  }

  // ───── per frame ─────
  function draw(ctx, s) {
    if (!L.s) metrics(s);
    const vw = s.viewW, vh = s.viewH, sf = s.safe ?? ZERO, hero = s.hero ?? ZERO;
    if (s.message) {   // loading / error: the only opaque screen
      ctx.fillStyle = '#080611'; ctx.fillRect(0, 0, vw, vh);
      const to = s.loading && !s.message2 && atlas.ready ? s.loadTo ?? null : null;
      if (to !== null && to.name) { if (stale(loadP, to.name, to.era, s.message)) bakeLoad(to.name, to.era, String(s.message)); blit(ctx, loadP, vw / 2 - loadP.w / 2, vh * 0.42 - px(150)); }
      else {
      if (stale(msgP, s.message)) { const t = bakeText(String(s.message), L.s, { size: tsz(21), family: FONTS.title, weight: 700, fill: '#e8e2f4' }, msgP.t); msgP.t = t; msgP.c = t.c; msgP.w = t.w; msgP.h = t.h; }
      blit(ctx, msgP, vw / 2 - msgP.w / 2, vh / 2 - msgP.h / 2 - 10);
      if (s.message2) { if (stale(msg2P, s.message2)) { const t = bakeText(String(s.message2), L.s, { size: tsz(13.5), weight: 500, fill: '#b3adc6' }, msg2P.t); msg2P.t = t; msg2P.c = t.c; msg2P.w = t.w; msg2P.h = t.h; } blit(ctx, msg2P, vw / 2 - msg2P.w / 2, vh / 2 + 12); }
      }
      // behind the loading screen: bake the static pieces now, so the first frame of play does not pay for them
      if (atlas.ready && T.warm !== L.epoch) { T.warm = L.epoch; bakeBadge('now'); bakeBadge('past'); bakeShelf(T.max > 8 ? Math.ceil(T.max / 2) : T.max, px(25)); bakeMoon(moonPhase(s)); if (s.pad?.burst && !s.pad.burst.gone) bakeBlow(WARM); }
      return;
    }
    const mode = opts.forceMode ?? input?.mode ?? 'touch';
    taps.n = 0; T.availW = vw - sf.l - sf.r;
    if (s.cross && s.cross.k <= 0.004) { if (atlas.ready) drawCross(ctx, s); return; }   // CROSSING: only the night badge is left on the picture
    // 1) world-anchored: enemy bars, lock ring, numbers, callouts, prompts
    const E = s.enemies, A = s.alpha ?? 1; let target = null;   // A: how far the picture stands between two ticks: bars and the lock ring move in every picture, with the body they belong to
    let fly = false; if (s.numbers) for (let i = 0; i < s.numbers.length; i++) if (s.numbers[i].on !== false) { fly = true; break; }   // (the place of every body in the picture is asked only while a number looks for its own)
    if (E) for (let i = 0; i < E.length; i++) {   // MEND3: the bar sits just over his head as he is drawn; a boss has the big one at the top and no small one
      const e = E[i]; if (e.dead || e.state === 'dead') continue;
      if (hero.lock != null && e.id === hero.lock) target = e;
      if (e.hid || !e.active || (e._a3 && !e._a3.vis)) { if (e._hd !== undefined) e._hd[8] = e._hd[6] = -9999; continue; }
      if (!fly && e !== target && e._hd !== undefined && (e.hp >= e.hpMax || e.def?.boss)) { e._hd[4] = clamp(e.hp / e.hpMax, 0, 1); continue; }
      const bx = mid(e._px, e.x, A), by = mid(e._py, e.y, A), bz = mid(e._pz, e.z, A), H = headOf(e, bx, by, bz, T.t);
      s.project(bx, by, bz, P); if (P.w <= 1) { H[8] = H[6] = -9999; continue; } const fy = P.y;
      s.project(bx + H[0], by + H[1], bz + H[2], P); const k = clamp(880 / P.w, 0.5, 1.4), hw = Math.max(11 * k, (fy - P.y) * 0.2); H[6] = P.x - hw; H[8] = P.x + hw; H[7] = P.y; H[9] = Math.max(fy, P.y + 20);
      const f = clamp(e.hp / e.hpMax, 0, 1); if (f > H[4]) H[4] = f; if (e.hp >= e.hpMax || e.def?.boss) continue;
      const w = 44 * k, hg = 4.5 * k, x = P.x - w / 2, y = P.y - 7 * k - hg;
      ctx.fillStyle = 'rgba(4,5,14,0.72)'; ctx.fillRect(x - 1.5, y - 1.5, w + 3, hg + 3);
      if (H[4] > f) { ctx.fillStyle = '#ffe9c4'; ctx.fillRect(x, y, w * H[4], hg); }
      ctx.fillStyle = '#e2364e'; ctx.fillRect(x, y, w * f, hg);
      ctx.fillStyle = 'rgba(255,255,255,0.32)'; ctx.fillRect(x, y, w * f, hg * 0.34);
      ctx.fillStyle = 'rgba(232,238,255,0.8)'; ctx.fillRect(x - 1.5, y - 1.5, w + 3, 0.8);
    }
    if (target && atlas.img) {
      const tx = mid(target._px, target.x, A), ty = mid(target._py, target.y, A), tz = mid(target._pz, target.z, A);
      s.project(tx, ty + (target.h ?? 80) * 0.52, tz, P);
      if (P.w > 1) {
        const k = clamp(880 / P.w, 0.5, 1.5), pulse = 1 + (T.lockPulse / 0.28) * 0.7, d = Math.max(48, (target.h ?? 80) * 0.95) * k * pulse;
        ctx.save(); ctx.translate(P.x, P.y); ctx.rotate(T.t * 0.7); ctx.globalAlpha = 0.92 - (T.lockPulse / 0.28) * 0.4;
        sprite(ctx, 'lock', 0, 0, d, d); ctx.restore(); ctx.globalAlpha = 1;
        const TH = target._hd; if (TH !== undefined) s.project(tx + TH[0], ty + TH[1], tz + TH[2], P); else s.project(tx, ty + (target.h ?? 80), tz, P);
        if (P.w > 1) { const q = 5 * k, by = P.y - (target.hp < target.hpMax && !target.def?.boss ? 21 : 13) * k + Math.sin(T.t * 5) * 1.5; ctx.fillStyle = '#ff5a72'; ctx.beginPath(); ctx.moveTo(P.x, by + q * 1.5); ctx.lineTo(P.x + q, by); ctx.lineTo(P.x, by - q * 1.1); ctx.lineTo(P.x - q, by); ctx.closePath(); ctx.fill(); ctx.strokeStyle = 'rgba(255,240,244,0.9)'; ctx.lineWidth = 1; ctx.stroke(); }
      }
    }
    const N = s.numbers;
    for (let i = 0; i < CALL_SLOTS; i++) { const o = calls[i], q = (NUM_SLOTS + i) * 5; NB[q + 4] = 0; if (!o.on) continue; s.project(o.x, o.y + o.t * 46, o.z, P); if (P.w <= 1) continue; const ck = clamp(880 / P.w, 0.7, 1.4); NB[q] = P.x; NB[q + 1] = P.y; NB[q + 2] = o.w * ck * 0.42; NB[q + 3] = o.h * ck * 0.3; NB[q + 4] = 1; }   // (a word over the hero keeps its place, a number steps over it: 「튕겨냄」 had a 2 stuck to its end)
    let nc = 0; if (N) for (let i = 0; i < N.length && i < NUM_SLOTS; i++) { NB[i * 5 + 4] = 0; if (N[i].on === false) continue; let k = nc++; while (k > 0 && N[NO[k - 1]].t > N[i].t) { NO[k] = NO[k - 1]; k--; } NO[k] = i; }
    for (let oi = 0; oi < nc; oi++) {
      const i = NO[oi];
      const n = N[i], e = n.e ?? null, dur = n.color === 'word' ? 1.1 : 0.8; if (n.on === false || n.str == null || n.t >= dur) continue;
      const slot = nums[i];
      if (slot.str !== n.str || slot.color !== n.color || slot.big !== !!n.big || slot.ep !== L.epoch) bakeNumber(slot, n);
      const live = e !== null && !e.dead && e.state !== 'dead', H = e !== null ? e._hd : undefined;
      if (live && H !== undefined) { n.x = mid(e._px, e.x, A) + H[0]; n.y = mid(e._py, e.y, A) + H[1]; n.z = mid(e._pz, e.z, A) + H[2]; }   // (the top of the struck head; when he falls it stays where the head was)
      s.project(n.x, n.y + (e !== null ? 0 : n.t * 70), n.z, P); if (P.w <= 1) continue;
      const nk = clamp(880 / P.w, 0.6, 1.5), w2 = slot.w * nk * 0.4, h2 = slot.h * nk * 0.29;
      if (e !== null) {   // MEND3: at the struck body: beside his head on the side away from the hero, rising a little; where another foe, the hero or a word is in the way, over the head, on the other side, at last on his own breast. The place is chosen once and kept
        const word = n.color === 'word', up = P.y - (e.def?.boss ? 22 : 30) * nk, bh = H !== undefined ? clamp(H[9] - H[7], 40, 260) : 90 * nk, bw = H !== undefined ? clamp((H[8] - H[6]) / 2, 9, 60) : 18 * nk, q = 1 - (1 - n.t / dur) * (1 - n.t / dur), hw = w2 + 4;
        if (word) { const ny = clear(i, n, clamp(P.x, hw, vw - hw), up - h2, w2, h2); drawPop(ctx, slot, clamp(P.x, hw, vw - hw), offBanner(P.x, ny, slot.w * nk, slot.h * nk), nk, n.t, dur, 3); continue; }
        if (n.at < 0) { let best = 1e9; for (let c = 0; c < 4; c++) { const x = c === 1 ? P.x : c === 3 ? P.x + n.side * bw * 0.4 : P.x + (c === 2 ? -n.side : n.side) * (bw + w2 + 2), y = c === 1 ? up - h2 : c === 3 ? P.y + bh * 0.42 : P.y + bh * 0.1; let v = c * 30; for (let g = 0; g < N.length; g++) if (N[g].on !== false && N[g].e === e && N[g].color === 'word' && c === 1) v += 1e4; for (let g = 0; g < E.length; g++) { const o = E[g]; if (o !== e && !o.dead && o.state !== 'dead' && o._hd !== undefined && T.t - o._hd[3] < 0.1 /* (kept as a 32-bit number: never equal to the clock) */) v += over(o._hd, x + (x - P.x) * 0.15, y - 8 * nk, w2 + 9 * nk, h2 + 8 * nk) * (o.def?.boss ? 3 : 1); } if (HB[2] > HB[0]) { const a = Math.min(x + w2, HB[2]) - Math.max(x - w2, HB[0]), b = Math.min(y + h2, HB[3]) - Math.max(y - h2, HB[1]); if (a > 0 && b > 0) v += a * b; } if (x < hw || x > vw - hw) v += 1e4; if (v < best) { best = v; n.at = c; } } }
        const c = n.at, nx = clamp(c === 1 ? P.x : c === 3 ? P.x + n.side * bw * 0.4 : P.x + (c === 2 ? -n.side : n.side) * (bw + w2 + 2 + 6 * nk * q), hw, vw - hw), ny = clear(i, n, nx, (c === 1 ? up - h2 : c === 3 ? P.y + bh * 0.42 : P.y + bh * 0.1) - 15 * nk * q, w2, h2); if (n.lift > h2 * 3.2 && n.t < dur - 0.16) n.t = dur - 0.16;   // (pushed up by two later ones it goes: they climbed the wall in a column)
        drawPop(ctx, slot, nx, offBanner(nx, ny, slot.w * nk, slot.h * nk), n.up ? nk * 0.86 : nk, n.t, dur, i);
        continue;
      }
      { const nx = P.x + (((i * 53) % 5) - 2) * 5 * nk, ny = clear(i, n, nx, P.y, w2, h2); drawPop(ctx, slot, nx, offBanner(nx, ny, slot.w * nk, slot.h * nk), nk, n.t, 0.8, i); }
    }
    for (let i = 0; i < CALL_SLOTS; i++) {
      const o = calls[i]; if (!o.on) continue;
      s.project(o.x, o.y + o.t * 46, o.z, P); if (P.w <= 1) continue;
      const ck = clamp(880 / P.w, 0.7, 1.4); drawPop(ctx, o, P.x, offBanner(P.x, P.y, o.w * ck, o.h * ck), ck, o.t, o.dur, i + 3);
    }
    ctx.globalAlpha = 1;

    // the banner goes under the status block and the toasts (its soft dark band spans the screen)
    if (banner.on && !T.veil) {
      if (banner.dirty || bannerP.key2 !== L.epoch) { bakeBanner(); banner.dirty = false; bannerP.key2 = L.epoch; }
      const hold = banner.dur > 1e8 || (banner.kind === 'clear' && !banner.auto), a = clamp(hold ? banner.t / 0.5 : Math.min(banner.t / 0.4, (banner.dur - banner.t) / 0.8), 0, 1) * T.bv * BP[3];
      const big = banner.kind !== 'section', cy = placeBanner(vw, vh, sf, banner.kind === 'section' ? sf.t + vh * 0.2 : vh * (vh < 600 ? 0.25 : banner.kind === 'night' ? 0.36 : 0.33)), bk = BP[2];
      ctx.globalAlpha = a;
      if (big && bandP.c) ctx.drawImage(bandP.c, 0, 0, 1, bandP.c.height, 0, cy - bannerP.h * bk * 0.85, vw, bannerP.h * bk * 1.7);
      const rise = (1 - clamp(banner.t / 0.5, 0, 1)) * px(10);
      const bw = bannerP.w * bk, bh = bannerP.h * bk; ctx.drawImage(bannerP.c, vw / 2 - bw / 2, cy - bh / 2 + rise, bw, bh);
      ctx.globalAlpha = 1; BR.x = vw / 2 - bw / 2; BR.y = cy - bh / 2; BR.w = bw; BR.h = bh;   // (QA: where the banner's own box is - the cards keep clear of it)
    }
    // (the button prompts stand on top of the banner's dark band, and the banner keeps off them: placeBanner)
    OBN = 0; HB[0] = HB[2] = 0; if (hero.x != null) { s.project(hero.x, (hero.y ?? 0) + 92, hero.z, P); if (P.w > 1) { const hw = 26 * clamp(880 / P.w, 0.5, 1.6); HB[0] = P.x - hw; HB[2] = P.x + hw; HB[1] = P.y - px(7); s.project(hero.x, hero.y ?? 0, hero.z, P); HB[3] = P.y; } }
    const PR = s.prompts;
    if (PR && !T.veil && !s.great) { let j = 0; for (let i = 0; i < PR.length && j < PROMPT_SLOTS; i++) { const p = PR[i]; if (p.x == null) continue; const slot = wprompts[j++]; bakeWorldPrompt(slot, p, mode); s.project(p.x, p.y ?? 0, p.z ?? 0, P); if (P.w > 1) { const wx = clamp(P.x - slot.w / 2, sf.l + 4, vw - sf.r - slot.w - 4), wy = P.y - slot.h - 8; blit(ctx, slot, wx, wy + Math.sin(T.t * 3) * 2); keepOff(wx, wy - 2, slot.w, slot.h + 4); tapAdd(p, wx, wy, slot.w, slot.h); } } }
    // 2) top left: night badge, candles on their ledge, resonance cells, moon cell, place name
    const x0 = sf.l + px(10), y0 = sf.t + px(8);
    const which = (s.night ?? s.area?.era) === 'past' ? 'past' : 'now';
    if (!T.veil && T.dimB > 0) { const dp = bakeDim(); ctx.globalAlpha = 0.52 + 0.48 * T.bright;   // MEND2: always there, soft; full in the bright rooms
      if (dp.c) ctx.drawImage(dp.c, 0, 0, dp.w * L.s, dp.h * L.s, 0, 0, Math.min(vw * 0.5, sf.l + T.dimW), T.dimB); ctx.globalAlpha = 1; }
    const bd = bakeBadge(which); if (!s.cross) blit(ctx, bd, x0, y0);   // (CROSSING: drawCross draws the badge while a crossing runs)
    // candles: one row up to eight; more stand on two altar tiers (the back tier is drawn first, half a step aside)
    const max = T.max, per = max > 8 ? Math.ceil(max / 2) : max, two = max > per, step = px(25), ch = px(43);
    const cx0 = x0 + bd.w + px(14), baseY = y0 + px(62) + (two ? px(20) : 0);   // (MEND2: the flames keep clear of the upper edge)
    const litN = T.litShown, hurtK = Math.max(T.hurt / 0.7, T.lit <= 1.05 ? 0.38 : 0);   // the last candle gutters
    T.statusR = cx0 + (per - 1) * step + px(20) + (two ? step / 2 : 0);
    if (two) { const sh2 = bakeShelf(max - per, step); blit(ctx, sh2, cx0 + step / 2 - px(18) - 2, baseY - px(24) - px(4.5)); for (let i = per; i < max; i++) candle(ctx, i, cx0 + step / 2 + (i - per) * step, baseY - px(24), ch * 0.92, litN, hurtK); }
    const sh = bakeShelf(per, step); blit(ctx, sh, cx0 - px(18) - 2, baseY - px(4.5));
    for (let i = 0; i < per; i++) candle(ctx, i, cx0 + i * step, baseY, ch, litN, hurtK);
    const MD = opts.model ? opts.model() : null;
    { const dr = MD ? MD.dr | 0 : 0;   // SCREENS: the draughts carried, right of the candles (the boss bar keeps clear of it through T.statusR)
      if (dr > 0) { const dp = bakeDraught(dr); blit(ctx, dp, T.statusR - px(8), baseY - dp.h + px(3)); T.drR = T.drR ?? { x: 0, y: 0, w: 0, h: 0, n: 0 }; T.drR.x = T.statusR - px(8); T.drR.y = baseY - dp.h + px(3); T.drR.w = dp.w; T.drR.h = dp.h; T.drR.n = dr; T.statusR += dp.w - px(6); }
      else if (T.drR) T.drR.n = 0; }
    // resonance cells
    const bran = s.pad?.attack?.mode === 'hammer';   // PIECE 4: Bran has no cells and no moon: his gauge is the sun on the button of the great blow
    const grown = s.resonance?.max ?? hero.resoMax ?? s.resonance?.cells ?? 3, cells = bran ? 0 : clamp(Math.floor(grown + 1e-6), 3, 5), part = !bran && cells < 5 ? grown - cells : 0, gy = baseY + px(39), cellH = px(32), cstep = px(18), full = T.res >= cells - 0.02;
    for (let i = 0; i < cells; i++) {
      const cx = cx0 + px(2) + i * cstep, f = clamp(T.res - i, 0, 1);
      spriteUp(ctx, 'cell_empty', cx, gy, cellH);
      if (f > 0.02) spriteUp(ctx, 'cell', cx, gy, cellH, f);
      if (f >= 0.98 && full) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.25 + 0.25 * Math.sin(T.t * 6 + i); spriteUp(ctx, 'cell', cx, gy, cellH); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; }
    }
    if (part > 0.02) { const gp = bakeGrow(part, cellH); blit(ctx, gp, cx0 + px(2) + cells * cstep - gp.w / 2, gy - cellH - 2); }   // PIECE 2: the rim of one more
    let rx = cx0 + (part > 0.02 ? cells + 1 : cells) * cstep + px(4);
    if (s.moon && !bran) { const mp = bakeMoon(moonPhase(s)); if (T.moonK > 0) drawGlow(ctx, rx + mp.w / 2, gy - cellH / 2); blit(ctx, mp, rx, gy - cellH / 2 - mp.h / 2); rx += mp.w + px(4); }
    if (s.section?.label && !T.veil) {   // the place name stays left of the boss bar (or of the screen centre) however long it is
      const secMax = (s.boss ? vw / 2 - bossW() / 2 + px(60) : vw * 0.5) - rx;   // (MEND2: it stands under the boss's bar, so its end may go a little way below it: no cut words)
      const sp = bakeSection(s.section.label, s.boss ? 0 : s.left ?? (s.section.id === 'yard' && !s.done ? (s.yardLeft | 0) : 0), secMax); blit(ctx, sp, rx - Math.round(px(9)), gy - cellH / 2 - sp.h / 2); keepOff(rx, gy - cellH / 2 - sp.h / 2, sp.t.w, sp.h);
    }

    // 2b) the objective of the story (state.objective): one gold line under the cells, a small mark in front of it
    let objH = 0;
    if (s.objective && !T.veil) {   // MAP: nothing of the play screen's words shows through the pause panel or a screen
      const op = bakeObjective(String(s.objective), vw * 0.46 - cx0), oy = gy + px(5);
      blit(ctx, op, cx0 + px(11) - Math.round(px(9)), oy);
      ctx.fillStyle = COL.gold; ctx.beginPath(); ctx.moveTo(cx0 + px(4), oy + op.h / 2 - px(4)); ctx.lineTo(cx0 + px(8), oy + op.h / 2); ctx.lineTo(cx0 + px(4), oy + op.h / 2 + px(4)); ctx.lineTo(cx0, oy + op.h / 2); ctx.closePath(); ctx.fill();
      objH = op.h + px(4); if (!T.objR) T.objR = { x: 0, y: 0, w: 0, h: 0 }; T.objR.x = cx0; T.objR.y = oy; T.objR.w = op.t.w + px(11); T.objR.h = op.h; T.objOn = true; keepOff(T.objR.x, oy, T.objR.w, op.h);
    } else T.objOn = false;
    { const gl = MD && !T.veil ? MD.guideLine() : '';   // SCREENS: the guide candle - where the nearest blank can be filled, one small line under the objective
      if (gl) { const gp = bakeGuide(gl, vw * 0.46 - cx0), gy2 = gy + px(5) + objH; blit(ctx, gp, cx0, gy2); objH += gp.h + px(2); if (!T.guideR) T.guideR = { x: 0, y: 0, w: 0, h: 0 }; T.guideR.x = cx0; T.guideR.y = gy2; T.guideR.w = gp.w; T.guideR.h = gp.h; T.guideOn = true; } else T.guideOn = false; }

    if (SK.n > 0 && !T.veil) {   // PIECE 4: under the objective, no word and no number; the one who has just been relieved goes grey in a short light, the captain's stands last and a little larger
      const p1 = bakeStroke(1), p0 = bakeStroke(0), st = px(18.5), sy = gy + px(6) + objH; let sx = cx0 + px(1);
      for (let i = 0; i < 7; i++) { const p = SK.was[i] === 1 ? p1 : p0, k = i === 6 ? 1.22 : 1, w = p.w * k, h = p.h * k, x = sx + (i === 6 ? px(5) : 0) - px(4), y = sy + (p.h - h) / 2 - px(4); ctx.drawImage(p.c, x, y, w, h); if (SK.t[i] > 0) { ctx.globalAlpha = SK.t[i]; ctx.drawImage(p1.c, x, y, w, h); ctx.globalCompositeOperation = 'lighter'; ctx.drawImage(p1.c, x - w * 0.25, y - h * 0.25, w * 1.5, h * 1.5); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; } sx += st; }
      if (!T.skR) T.skR = { x: 0, y: 0, w: 0, h: 0 }; T.skR.x = cx0; T.skR.y = sy; T.skR.w = st * 7 + px(5); T.skR.h = px(19); keepOff(T.skR.x, sy, T.skR.w, T.skR.h); objH += px(24);
    }

    T.dimB = gy + px(18) + objH; T.dimW = Math.max(T.statusR, T.objOn ? T.objR.x + T.objR.w : 0, secP.t ? rx + secP.t.w : 0) - sf.l + px(90);
    // 3) toasts under the status block
    let ty = Math.max(y0 + bd.h + px(52), gy + px(8) + objH);
    if (CN.a > 0) {   // the coin chip takes the first place of the toast column (toasts move down under it: nothing is ever covered)
      const cp = bakeCoins(Math.floor(CN.shown + 1e-6)), k = Math.min(1, CN.a), cx = x0 - 3 - (1 - k) * px(26);
      ctx.globalAlpha = k; blit(ctx, cp, cx, ty); ctx.globalAlpha = 1; T.coinR = T.coinR ?? { x: 0, y: 0, w: 0, h: 0, a: 0, n: 0 }; T.coinR.x = cx; T.coinR.y = ty; T.coinR.w = cp.w; T.coinR.h = cp.h; T.coinR.a = k; T.coinR.n = Math.floor(CN.shown + 1e-6); keepOff(cx, ty, cp.w, cp.h);
      ty += cp.h + px(2);
    } else if (T.coinR) T.coinR.a = 0;
    if (T.film !== true) for (let i = 0; i < TOAST_SLOTS; i++) {
      const o = toasts[i]; if (!o.on) continue;
      if (o.dirty || o.ep !== L.epoch) { bakeToast(o); o.dirty = false; o.ep = L.epoch; }
      const a = clamp(Math.min(o.t / 0.22, (o.dur - o.t) / 0.4), 0, 1), slide = (1 - clamp(o.t / 0.22, 0, 1)) * -px(26);
      ctx.globalAlpha = a; blit(ctx, o, x0 - 3 + slide, ty); ctx.globalAlpha = 1; o.rx = x0 - 3; o.ry = ty; keepOff(x0 - 3, ty, o.w, o.h); ty += o.h + px(2);
    }

    // 4) top centre: boss, or the banner
    const b = s.boss;
    if (b) {
      const bp = bakeBoss(b), bx = vw / 2 - bp.w / 2, by = sf.t + px(4);
      keepOff(bx, by, bp.w, bp.h);
      blit(ctx, bp, bx, by);
      const k = clamp(b.hp / (b.hpMax || 1), 0, 1), fx = bx + bp.barX + 1.5, fy = by + bp.barY + 1.5, fw = bp.barW - 3, fh = bp.barH - 3, S = L.s;
      if (T.bossShown > k) ctx.drawImage(bossFill.c, 0, bp.barH * S, fw * T.bossShown * S, fh * S, fx, fy, fw * T.bossShown, fh);
      if (k > 0) ctx.drawImage(bossFill.c, 0, 0, fw * k * S, fh * S, fx, fy, fw * k, fh);
      if (T.lk) {   // PIECE 4: the red mark of what the last opening won, and the iron pin at the stop he cannot be brought past while his collar has not opened
        if (T.clA - T.clB > 0.002) { ctx.fillStyle = '#5c1a10'; ctx.fillRect(fx + fw * T.clB, fy, fw * (T.clA - T.clB), fh); ctx.fillStyle = '#ff7a3c'; ctx.fillRect(fx + fw * T.clB, fy + fh - px(2.4), fw * (T.clA - T.clB), px(2.4)); ctx.fillRect(fx + fw * T.clA - px(1), fy, px(1.6), fh); }
        const at = b.lock.at; if (at > 0) { const pxx = fx + fw * at, hot = k <= at + 0.004; ctx.fillStyle = 'rgba(4,5,14,0.95)'; ctx.fillRect(pxx - px(2.4), fy - px(4), px(4.8), fh + px(8)); ctx.fillStyle = hot ? '#ffd27a' : '#c3cdf0'; ctx.fillRect(pxx - px(1.1), fy - px(3), px(2.2), fh + px(6)); }
      }
      if (T.bossHit > 0.01) { ctx.globalAlpha = 0.55 * T.bossHit; ctx.fillStyle = '#fff4de'; ctx.fillRect(fx, fy, fw * k, fh); ctx.globalAlpha = 1; }
      if (T.lk) {   // PIECE 4: the lock itself; while it is open a thin bright line under the bar says how long
        const lp = bakeLock(T.clOn ? 7 : clamp(T.lkCr, 0, 6)), sh = T.lkHit > 0 ? Math.sin(T.t * 74) * px(3.4) * T.lkHit : 0, z = 1 + 0.22 * T.lkHit, lw = lp.w * z, lx = fx - px(19), ly = fy + fh / 2; ctx.drawImage(lp.c, lx - lw / 2 + sh, ly - lw / 2, lw, lw);
        if (T.clOn) { const w = fw * clamp(b.clasp, 0, 1), y = fy + fh + px(3.4); ctx.fillStyle = 'rgba(4,5,14,0.7)'; ctx.fillRect(fx - 1, y - 1, fw + 2, px(3.6) + 2); ctx.fillStyle = '#ffb040'; ctx.fillRect(fx, y, w, px(3.6)); ctx.fillStyle = '#fffbe4'; ctx.fillRect(fx, y + px(0.8), w, px(1.6)); }
      } else if (b.stagger > 0) { ctx.fillStyle = COL.gold; ctx.fillRect(fx, fy + fh + 2.5, fw * clamp(b.stagger, 0, 1), px(2.2)); }
      if (b.mirrors) {   // PIECE 2: her four mirrors, the lit ones first
        const n = b.mirrors[1], lit = b.mirrors[0], q0 = bakeGlass(0), q1 = bakeGlass(1), st = px(15), k = Math.min(1, (bp.nameL - 14) / (n * st)), gx = bx + bp.nameL - n * st * k - px(2), gy3 = by + bp.nameY;
        for (let i = 0; i < n; i++) { const q = i < lit ? q1 : q0; ctx.drawImage(q.c, gx + i * st * k, gy3 - q.h * k / 2, q.w * k, q.h * k); }
      } else if (b.phase || b.part > 0) {   // acts of the fight: two small diamonds right of the bar, lit up to the act the boss is in (state.boss.phase 1｜2)
        const ps = px(4.2), py = fy + fh * 0.5;
        const parts = b.part > 0 ? 3 : 2, at = b.part > 0 ? b.part : b.phase;   // (PIECE 4: the captain has three)
        for (let i = 0; i < parts; i++) { const cx = fx + fw + px(10) + i * px(11); ctx.beginPath(); ctx.moveTo(cx, py - ps); ctx.lineTo(cx + ps, py); ctx.lineTo(cx, py + ps); ctx.lineTo(cx - ps, py); ctx.closePath(); ctx.fillStyle = i < at ? COL.gold : 'rgba(10,8,20,0.7)'; ctx.fill(); ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.stroke(); }
      }
    }
    // 5) bottom centre: button prompts
    bakePrompts(s, mode);
    const taught = LS.on && !LS.hold && LS.out === 0 && promptRow.n === 1 && LS.action !== null && LS.action !== 'confirm' && promptSig[0] === LS.action;   // the lesson shows the same button already
    if (promptRow.n > 0 && promptRow.c && !T.veil && !taught && !s.great) {   // (s.great: nothing lies over the great blow)
      // a row wider than the free middle (between the stick and the buttons on touch) is drawn smaller, never under them
      const room = mode === 'touch' ? vw * 0.46 : vw - sf.l - sf.r - px(24), pk = promptRow.w > room ? room / promptRow.w : 1;
      const bx = vw / 2 - promptRow.w * pk / 2, by = vh - sf.b - promptRow.h * pk - px(mode === 'touch' ? 8 : 14);
      ctx.drawImage(promptRow.c, bx, by, promptRow.w * pk, promptRow.h * pk);
      if (PR) for (let i = 0, k = 0; i < PR.length && k < 8; i++) if (PR[i].x == null) { tapAdd(PR[i], bx + rowX[k] * pk, by + 4 * pk, rowW[k] * pk, px(28) * pk); k++; }
    }
    if (LS.on && !LS.hold && !T.veil && !(banner.on && banner.kind === 'dead')) {   // the lesson stands above the prompts
      const room = mode === 'touch' ? vw * 0.46 : Math.min(vw * 0.6, px(620)), lp = bakeLesson(room, mode), k = Math.min(1, room / lp.w), a = LS.out ? clamp(1 - LS.out / 0.45, 0, 1) : clamp(LS.t / 0.25, 0, 1);
      const low = promptRow.n > 0 && !taught ? promptRow.h * Math.min(1, room / Math.max(1, promptRow.w)) + px(mode === 'touch' ? 10 : 16) : px(mode === 'touch' ? 10 : 16);
      LS.w = lp.w * k; LS.h = lp.h * k; LS.x = vw / 2 - LS.w / 2; LS.y = vh - sf.b - low - LS.h + (LS.out ? 0 : (1 - a) * px(12));
      ctx.globalAlpha = a; ctx.drawImage(lp.c, LS.x, LS.y, LS.w, LS.h); ctx.globalAlpha = 1; keepOff(LS.x, LS.y, LS.w, LS.h);
    }
    if (BW.on && !T.veil) drawBlow(ctx, vw, vh, sf);
    if (s.debug && s.debugLine) {
      if ((T.dbgN = (T.dbgN ?? 0) - 1) <= 0) { T.dbgN = 30; const t = bakeText(String(s.debugLine()), L.s, { size: 11, weight: 500, fill: 'rgba(225,228,245,0.7)', lw: 2 }, dbgP.t); dbgP.t = t; dbgP.c = t.c; dbgP.w = t.w; dbgP.h = t.h; }
      blit(ctx, dbgP, vw / 2 - dbgP.w / 2, vh - sf.b - dbgP.h + 2);
    }
    if (s.cross && atlas.ready) drawCross(ctx, s);   // CROSSING: the rest fades by cross.k, the badge stays and turns over
  }
  function candle(ctx, i, cx, baseY, ch, litN, hurtK) {
    const f = clamp(litN - i, 0, 1);
    if (f > 0.02) {
      spriteUp(ctx, 'candle', cx, baseY, ch);
      const fl = 1 + 0.07 * Math.sin(T.t * 11 + phase[i]) + 0.05 * Math.sin(T.t * 23.7 + phase[i] * 2) + hurtK * 0.35 * Math.sin(T.t * 47 + phase[i] * 3);
      const fh = ch * 0.6 * (0.55 + 0.45 * f) * fl, sway = hurtK * px(2.2) * Math.sin(T.t * 31 + phase[i]);
      ctx.globalAlpha = clamp(0.86 + 0.14 * Math.sin(T.t * 17 + phase[i]) - hurtK * 0.25 * (0.5 + 0.5 * Math.sin(T.t * 53 + i)), 0.3, 1);
      spriteUp(ctx, 'flame', cx + sway, baseY - ch * 0.80, fh);
      ctx.globalAlpha = 1;
    } else {
      spriteUp(ctx, 'candle_dead', cx, baseY, ch);
      const sm = smoke[i];
      if (sm > 0) { const k = 1 - sm / 0.9; ctx.globalAlpha = (1 - k) * 0.55; ctx.fillStyle = '#c9cfe6'; ctx.beginPath(); ctx.arc(cx + Math.sin(k * 7 + i) * px(3), baseY - ch - k * px(16), px(2 + k * 4), 0, TAU); ctx.fill(); ctx.globalAlpha = 1; }
    }
  }
  // a baked word that pops, rises (the caller moves it) and fades; tilt differs per slot so numbers do not line up
  function drawPop(ctx, slot, x, y, k, t, dur, i) {
    if (!slot.c) return;
    const sc = k * (t < 0.12 ? 1.55 - (t / 0.12) * 0.55 : 1), w = slot.w * sc, h = slot.h * sc;
    ctx.save(); ctx.translate(x, y); ctx.rotate((((i * 37) % 7) - 3) * 0.035);
    ctx.globalAlpha = clamp((dur - t) / 0.25, 0, 1);
    ctx.drawImage(slot.c, -w / 2, -h / 2, w, h);
    ctx.restore();
  }

  return {
    update, banner: setBanner, toast: addToast, callout: addCallout, lesson, lessonDone, lessonDrop, lessonOn: () => LS.on, blow, wait(on) { LS.hold = on; },
    draw,
    /** POLISH: the pause panel or one of its screens is up (index.js says so before every update and draw) - the banner is not drawn and its clock stands */
    veil(on) { T.veil = !!on; },
    /** MAP: a choice is being asked: no banner over or under its cards (it fades; its clock runs on) */
    hush(on) { T.hush = !!on; },
    /** a talk is open: the names of the night and of a place wait for its end */
    talk(on) { T.talk = !!on; },
    number(x, y, z, str, o) { addCallout(x, y, z, String(str), 'num', !!o?.big); },
    resize() { L.epoch++; L.s = 0; },
    /** touch: the prompt chip under a logical point (hit area grown to 44 CSS px), or null */
    promptAt(x, y) {
      for (let k = 0; k < taps.n; k++) {
        const i = k * 4, h = taps.rect[i + 3], g = Math.max(0, (44 / L.css - h) / 2);
        if (x >= taps.rect[i] - 6 && x <= taps.rect[i] + taps.rect[i + 2] + 6 && y >= taps.rect[i + 1] - g && y <= taps.rect[i + 1] + h + g) return taps.ref[k];
      }
      return null;
    },
    promptRects() { const o = []; for (let k = 0; k < taps.n; k++) o.push({ action: taps.ref[k]?.action, x: taps.rect[k * 4], y: taps.rect[k * 4 + 1], w: taps.rect[k * 4 + 2], h: taps.rect[k * 4 + 3] }); return o; },
    layout: L, px, tsz,
    info() { return { blow: BW.on && !T.veil ? { str: BW.str, t: BW.t, x: BW.x, y: BW.y, w: blowP.w * BW.k, h: blowP.h * BW.k, hero: [HB[0], HB[1], HB[2], HB[3]] } : null, lesson: LS.on ? { id: LS.id, text: LS.text, label: LS.label, t: LS.t, min: LS.min, done: LS.done, shown: !LS.hold && !T.veil, box: { x: LS.x, y: LS.y, w: LS.w, h: LS.h } } : null, scale: L.s, hs: L.hs, textSize: L.textSize, epoch: L.epoch, banner: banner.on ? banner.kind : null, bannerTitle: banner.on ? banner.title : '', bannerShown: banner.on && !T.veil, bannerT: banner.on ? banner.t : 0, bannerBox: banner.on && !T.veil ? { x: BR.x, y: BR.y, w: BR.w, h: BR.h, a: BP[3], k: BP[2], to: BP[4] } : null, boxes: Array.from({ length: OBN }, (_, i) => ({ x: OB[i * 4], y: OB[i * 4 + 1], w: OB[i * 4 + 2] - OB[i * 4], h: OB[i * 4 + 3] - OB[i * 4 + 1] })), toasts: toasts.filter((q) => q.on).length, lit: T.lit, max: T.max, coins: T.coinR && T.coinR.a > 0 ? { ...T.coinR } : null, bannerRect: banner.on ? { ...BR } : null, toastRects: toasts.filter((q) => q.on).map((q) => ({ x: q.rx, y: q.ry, w: q.w, h: q.h })), objective: T.objOn && T.objR ? { ...T.objR } : null, guide: T.guideOn && T.guideR ? { ...T.guideR } : null, draughts: T.drR && T.drR.n > 0 ? { ...T.drR } : null, strokes: SK.n > 0 && T.skR ? { ...T.skR, on: Array.from(SK.was) } : null, lock: T.lk ? { cracks: T.lkCr, open: T.clOn, won: T.clA - T.clB } : null, statusR: T.statusR }; },
    release() { for (const p of [badge.now, badge.past, yearP, ...Object.values(shelves), moonP, bossP, bossFill, bannerP, bandP, promptRow, msgP, msg2P, loadP, dbgP, drP, guideP, lessonP, blowP, glowP, ...glassP, ...lockP, ...strokeP, growP, dimP, ...nums, ...calls, ...toasts, ...wprompts]) if (p.c) { p.c.width = 1; p.c.height = 1; p.c = null; } icons.clear(); },
  };
}
const ZERO = { l: 0, t: 0, r: 0, b: 0 };
