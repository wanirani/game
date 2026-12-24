// v2 touch controls (docs/v2/UI_API.md 3): a floating stick on the left and the five-button cluster on the right,
// plus "next target" above attack and a small pause button. The v1 pad (src/core/touchpad.js) is not used and not
// changed: this module draws its own DOM layer (#v2pad) and feeds the v1 input layer through input.touch.set / axis.
//
// (12-23: an eighth button, 'burst' = the great blow, action skill2: there only while the rules have it and Kael is played.)
//
// Cost: each button is one small canvas that is redrawn only when its state changes (press, cooldown step, icon).
// Presses and the stick move with CSS transforms only. No backdrop-filter, no CSS filters, no per-frame work.
import { gem, plate, plateWidth, sprite, makeCanvas, onAtlas, clamp, TAU, COL, FONTS } from './draw.js';
import { icon } from './icons.js';   // PIECE 2: the lantern on the skill button
import { createWheel, halfSun, faceOf, restFan, BUTTON } from './wheel.js';   // PIECE 4: two can be called

/** id, input action(s), base diameter (CSS px at k = 1), default icon, default label, offset from the attack centre (x to the left, y up) */
export const BUTTONS = [
  { id: 'attack', act: 'attack', d: 92, icon: 'attack', label: '공격', ox: 0, oy: 0, tier: 0, tint: 'ruby', iconK: 0.74 },
  { id: 'jump', act: 'jump', d: 66, icon: 'jump', label: '점프', ox: 96, oy: -8, tier: 0, iconK: 0.7 },
  { id: 'roll', act: 'dash,guard', d: 66, icon: 'roll', label: '구르기', ox: 72, oy: 70, tier: 1, iconK: 0.76 },
  { id: 'skill', act: 'skill1', d: 62, icon: 'hook', label: '등불', ox: 44, oy: 152, tier: 2, iconK: 0.74 },
  { id: 'bell', act: 'ult', d: 62, icon: 'bell', label: '종', ox: 162, oy: 54, tier: 1, iconK: 0.72 },
  { id: 'burst', act: 'skill2', d: 64, icon: 'burst', label: '필살기', ox: 130, oy: 134, tier: 2, iconK: 0.8 },   // ULT: over the bell, left of the skill (docs/v2/UI_API.md 11.4)
  { id: 'lock', act: 'lock', d: 46, icon: 'next', label: '다음 적', ox: -10, oy: 82, tier: 1, iconK: 0.74 },
  { id: 'pause', act: '', d: 46, icon: 'pause', label: '멈춤', corner: true, iconK: 0.62 },
];
/** the skill button is named for what a press does right now, like its picture: Sera's light, or the whip thrown at a ring in reach (12-24: it read 「솜씨」 for both, which told nobody anything). Both names are two letters wide */
export const SKILL_NAME = { call: '등불', hook: '걸기' };
/** PIECE 4: what the buttons are called while Bran is played (state.pad.attack.mode 'hammer'); the others keep their names */
const BRAN_NAME = { roll: '막기', skill: '버팀', bell: '교대' };
/** PIECE 4: beside a kneeling brother the button of the shield is the relief, whoever holds it (state.reliefNear) */
const RELIEF = '교대';
const MIN_D = 44, MARGIN = 20, HIT_PAD = 8, DEAD = 10, CD_STEPS = 40, MOON_STEPS = 30, HALO = 1.52;   // MOON_STEPS: the moon's arc (about one step a blow); HALO: the halo's reach in radii of the button
const THIN = 0.88;   // so much of the controls is gone while a great blow plays
const HOLD_PAD = 44;   // PIECE 4 (state.hold): so far round the held button a thumb still takes it
const FACE = { x: 0.6, y: 0.255, w: 0.44 };   // where a bust's face lies in its picture (shares of the picture)
const GOLD_PLATE = { rim: '#f6d88c', color: '#ffe9ae' };   // ULT: the name plate of a full moon
const LABEL_PX = { normal: 10.5, large: 12, xlarge: 13.5 };

/**
 * Pure layout. bounds = the safe rectangle in CSS px {l, t, r, b} (absolute edges), scale = touchScale setting.
 * Returns { k, buttons: [{id, cx, cy, d}], stick: {cx, cy, r, zone: {x, y, w, h}}, labelPx }.
 */
export function padLayout(bounds, scale = 1, textSize = 'normal', leftHanded = false) {
  const W = bounds.r - bounds.l, H = bounds.b - bounds.t;
  const k = clamp(Math.min(W, H) / 520, 0.8, 1) * clamp(scale, 0.8, 1.3);
  const labelPx = LABEL_PX[textSize] ?? LABEL_PX.normal, lh = labelPx * 1.5;
  const sz = (b) => Math.max(MIN_D, Math.round(b.d * k));
  const A = sz(BUTTONS[0]);
  const ax = bounds.r - MARGIN - A / 2, ay = bounds.b - MARGIN - lh * 0.75 - A / 2;
  const out = [];
  for (const b of BUTTONS) {
    const d = sz(b);
    if (b.corner) { out.push({ id: b.id, cx: bounds.r - 14 - d / 2, cy: bounds.t + 12 + d / 2, d }); continue; }
    // small buttons keep their gap when the 44 px floor makes them larger than the scaled size
    // and each tier above the bottom row moves up (and a little outward) by what a larger name plate needs
    const grow = (d - b.d * k) / 2, len = Math.hypot(b.ox, b.oy) || 1, more = Math.max(0, labelPx * 0.9 - 9 * k) * 1.5 * (b.tier || 0);
    const ox = b.ox * k + (b.ox / len) * grow + (b.ox > 20 ? more * 0.45 : 0), oy = b.oy * k + (b.oy / len) * grow + more;
    out.push({ id: b.id, cx: ax - ox, cy: ay - oy, d });
  }
  const sr = Math.round(66 * k);
  const stick = { cx: bounds.l + 30 + sr, cy: bounds.b - 30 - sr, r: sr, zone: { x: bounds.l, y: bounds.t + 64, w: W * 0.45, h: H - 64 } };
  if (leftHanded) {   // mirror the cluster and the stick; the pause button keeps its corner (the status block owns the top left)
    for (let i = 0; i < out.length; i++) if (!BUTTONS[i].corner) out[i].cx = bounds.l + bounds.r - out[i].cx;
    stick.cx = bounds.l + bounds.r - stick.cx; stick.zone.x = bounds.r - stick.zone.w;
  }
  return { k, labelPx, leftHanded, buttons: out, stick };
}

export function createPad(game, opts = {}) {
  const input = opts.input ?? game.input;
  const mount = opts.mount ?? document.getElementById('app') ?? document.body;
  const root = document.createElement('div');
  root.id = 'v2pad'; root.setAttribute('aria-hidden', 'true');
  root.style.cssText = 'position:fixed;left:0;top:0;right:0;bottom:0;z-index:12;pointer-events:none;touch-action:none;display:none;contain:layout style;user-select:none;-webkit-user-select:none;';
  mount.appendChild(root);

  const dpr = () => Math.min(window.devicePixelRatio || 1, 3);
  // ULT: the halo of the full moon, under the buttons: its own small canvas, painted once per layout; it breathes by the compositor (transform and opacity), nothing is painted while it does
  const haloBox = document.createElement('div'), haloCv = document.createElement('canvas'), HL = { on: false, an: null, R: 0 };
  haloBox.className = 'v2halo'; haloBox.style.cssText = 'position:absolute;left:0;top:0;display:none;will-change:opacity;'; haloCv.style.cssText = 'display:block;will-change:transform,opacity;'; haloBox.appendChild(haloCv); root.appendChild(haloBox);
  const B = BUTTONS.map((def) => {
    const cv = document.createElement('canvas');
    cv.className = 'v2b'; cv.dataset.id = def.id;
    cv.style.cssText = 'position:absolute;left:0;top:0;will-change:transform;transform-origin:50% 42%;transition:transform 70ms ease-out;';
    root.appendChild(cv);
    return { id: def.id, def, sent: '', cv, ctx: cv.getContext('2d'), cx: 0, cy: 0, d: 0, pad: 0, cw: 0, ch: 0, lw: 0, down: false, ptr: -1, t0: 0, n0: 0, cd: 0, charge: 0, disabled: false, none: false, gone: def.id === 'burst', k: 0, full: false, icon: def.icon, label: def.label, who: null, level: 1, im: null, dirty: true };
  });
  const byId = Object.fromEntries(B.map((b) => [b.id, b]));
  byId.burst.cv.style.display = 'none';   // it starts gone, and visible() only follows a change: a save loaded while Sera is played kept a dead button on the screen
  const mk = (cls) => { const c = document.createElement('canvas'); c.className = cls; c.style.cssText = 'position:absolute;left:0;top:0;will-change:transform,opacity;'; root.appendChild(c); return c; };
  const baseCv = mk('v2s-base'), knobCv = mk('v2s-knob');
  const S = { tickN: 0, shown: false, want: true, modal: false, L: null, bounds: { l: 0, t: 0, r: 0, b: 0 }, textSize: 'normal', repaints: 0, layoutN: 0,
    stick: { ptr: -1, ox: 0, oy: 0, x: 0, y: 0, live: false, kept: false, cx: 0, cy: 0, dir: [false, false, false, false] }, lastAlive: 0, idle: 0 };
  // THUMB (12-24): a finger that stays on the glass while the pad is away (a talk, a panel, a camera cut). It used to be dead afterwards until it was lifted and put down again.
  //   held = it held the stick before: it gets it back with the middle where it was, he walks on. Otherwise it came down meanwhile (a page of a talk turned with the left thumb):
  //   he stands, and the stick is its own once it moves. Every lift is seen while the pad is away as well, so nobody walks by himself.
  const AW = { ptr: -1, x: 0, y: 0, ox: 0, oy: 0, held: false, wait: false };
  // PIECE 4 (docs: wheel.js): F = what the scene says of those who can be called (state.pad.skill.call; n > 1 or Bran alone), IM = their busts, C2 = what of it is painted on the button now
  const wheel = createWheel({ mount, dpr }), IM = {}, C2 = { who: null, other: null, cd: 0, able: false, free: false }; let F = null, HID = false, BR = false, REL = false;
  // PIECE 4: the button that is held (state.hold = { k, word }): HO = that object or null, H = what of it is painted; FG = the last finger that came down and is still on the glass (it may lie on the button before the scene hands it over)
  let HO = null, RING = null; const H = { k: 0, word: '', slip: false, seen: false, ring: '' }, FG = { ptr: -1, x: 0, y: 0 }, held = (b) => HO !== null && b.id === 'attack', gone = (b) => b.gone || ((S.cut || HO !== null) && b.id !== 'pause' && !held(b));
  const several = (b) => b.id === 'skill' && b.icon === 'call' && F !== null && F.n > 0;

  function readBounds() {
    const r = game.canvasRect ?? { x: 0, y: 0, w: window.innerWidth, h: window.innerHeight };
    const ins = game.safeCss ?? { l: 0, t: 0, r: 0, b: 0 };
    const b = S.bounds;
    b.l = Math.max(r.x, ins.l); b.t = Math.max(r.y, ins.t);
    b.r = Math.min(r.x + r.w, window.innerWidth - ins.r); b.b = Math.min(r.y + r.h, window.innerHeight - ins.b);
    return b;
  }

  function layout() {
    const st = game.settings ?? {};
    S.textSize = st.textSize ?? 'normal';
    const L = (S.L = padLayout(readBounds(), Number(st.touchScale) || 1, S.textSize, !!st.touchLeftHanded));
    const s = dpr();
    const m = makeCanvas(2, 2).getContext('2d');
    for (const b of B) {
      const p = L.buttons.find((q) => q.id === b.id);
      b.cx = p.cx; b.cy = p.cy; b.d = p.d;
      b.lw = plateWidth(m, b.label, L.labelPx);
      b.pad = 9;
      b.cw = Math.max(b.d, b.lw) + b.pad * 2; b.ch = b.d + b.pad * 2 + L.labelPx * 0.95;
      b.cv.width = Math.ceil(b.cw * s); b.cv.height = Math.ceil(b.ch * s);
      b.cv.style.width = b.cw + 'px'; b.cv.style.height = b.ch + 'px';
      place(b); b.dirty = true;
    }
    // stick: base ring and knob, drawn once per layout
    const R = L.stick.r, bw = R * 2 + 16, kw = R * 0.92 + 12;
    baseCv.width = Math.ceil(bw * s); baseCv.height = Math.ceil(bw * s); baseCv.style.width = baseCv.style.height = bw + 'px';
    knobCv.width = Math.ceil(kw * s); knobCv.height = Math.ceil(kw * s); knobCv.style.width = knobCv.style.height = kw + 'px';
    drawStickBase(baseCv.getContext('2d'), bw, R, s); drawKnob(knobCv.getContext('2d'), kw, R * 0.46, s);
    S.stick.ox = L.stick.cx; S.stick.oy = L.stick.cy; S.stick.x = 0; S.stick.y = 0; AW.held = false;
    // opacity goes on each small canvas, not on the full-screen root (a group opacity would cost a screen-sized surface)
    S.op = clamp(Number(st.touchOpacity ?? 0.95) + 0.05, 0.4, 1);
    for (const b of B) b.cv.style.opacity = S.back ? '0' : String(S.op * seenK());
    baseCv.style.opacity = ''; moveStick();
    halo(true);
    S.layoutN++;
    paint();
  }
  function place(b, dx = 0, dy = 0) { b.cv.style.transform = `translate3d(${(b.cx - b.cw / 2 + dx).toFixed(1)}px,${(b.cy - b.d / 2 - b.pad + dy).toFixed(1)}px,0) scale(${held(b) ? (b.down ? 1.06 : 1.12) : b.down ? 0.94 : 1})`; }
  // ───── ULT: the button of the great blow ─────
  /** who is on the screen: a cut leaves only the pause button; a button that is gone (Sera is played, the switch is off) is not there at all */
  function visible(b) { const d = gone(b) ? 'none' : ''; if (b.cv.style.display !== d) b.cv.style.display = d; }
  /** the halo stands behind the button while the moon is full. redo = a new layout: painted again at its size */
  function halo(redo) {
    const b = byId.burst, on = !!S.L && b.full && !b.gone && !S.cut && HO === null;
    if (redo && S.L) {
      const s = dpr(), r = b.d / 2, R = r * HALO, w = R * 2, c = haloCv.getContext('2d'); HL.R = R;
      haloCv.width = haloCv.height = Math.ceil(w * s); haloCv.style.width = haloCv.style.height = haloBox.style.width = haloBox.style.height = w + 'px';
      haloBox.style.transform = `translate3d(${(b.cx - R).toFixed(1)}px,${(b.cy - R).toFixed(1)}px,0)`;
      c.setTransform(s, 0, 0, s, 0, 0); c.clearRect(0, 0, w, w);
      const g = c.createRadialGradient(R, R, r * 0.8, R, R, R); g.addColorStop(0, 'rgba(255,226,150,0)'); g.addColorStop(0.24, 'rgba(255,232,172,0.95)'); g.addColorStop(0.42, 'rgba(255,214,130,0.5)'); g.addColorStop(0.7, 'rgba(206,222,255,0.2)'); g.addColorStop(1, 'rgba(190,212,255,0)');
      c.fillStyle = g; c.fillRect(0, 0, w, w);
      c.strokeStyle = 'rgba(255,244,214,0.75)'; c.lineCap = 'round';   // short rays between the rim and the edge of the light: twelve, as the marks of a dial
      for (let i = 0; i < 12; i++) { const a = i * TAU / 12, q = i % 3 === 0 ? 1.36 : 1.24, x = Math.cos(a), y = Math.sin(a); c.lineWidth = i % 3 === 0 ? 1.6 : 1.1; c.beginPath(); c.moveTo(R + x * r * 1.1, R + y * r * 1.1); c.lineTo(R + x * r * q, R + y * r * q); c.stroke(); }
      haloBox.style.opacity = b.cv.style.opacity;
    }
    if (on === HL.on) return; HL.on = on; haloBox.style.display = on ? '' : 'none';
    if (on) { if (HL.an) HL.an.play(); else if (haloCv.animate) { try { HL.an = haloCv.animate([{ transform: 'scale(0.93)', opacity: 0.55 }, { transform: 'scale(1.07)', opacity: 1 }], { duration: 1150, direction: 'alternate', iterations: Infinity, easing: 'ease-in-out' }); } catch { HL.an = null; } } } else if (HL.an) HL.an.pause();
  }
  function moveStick() {
    const st = S.stick, L = S.L, bw = L.stick.r * 2 + 16, kw = L.stick.r * 0.92 + 12;
    const tr = S.veil > 0 || S.thin > 0 ? 'none' : st.live ? 'opacity 240ms ease-out' : 'transform 120ms ease-out, opacity 240ms ease-out';   // the knob eases home, but follows the finger without lag (opacity: the controls stepping back for a bell crossing)
    if (knobCv.style.transition !== tr) { knobCv.style.transition = tr; baseCv.style.transition = tr; }
    baseCv.style.transform = `translate3d(${(st.ox - bw / 2).toFixed(1)}px,${(st.oy - bw / 2).toFixed(1)}px,0)`;
    knobCv.style.transform = `translate3d(${(st.ox + st.x - kw / 2).toFixed(1)}px,${(st.oy + st.y - kw / 2).toFixed(1)}px,0)`;
    const bk = S.back ? 0 : seenK(), o = String((st.live ? 1 : 0.66) * (S.op ?? 1) * bk);
    if (baseCv.style.opacity !== o) { baseCv.style.opacity = o; knobCv.style.opacity = String((st.live ? 1 : 0.8) * (S.op ?? 1) * bk); }
  }

  function drawStickBase(ctx, w, R, s) {
    ctx.setTransform(s, 0, 0, s, 0, 0); ctx.clearRect(0, 0, w, w);
    const c = w / 2;
    let g = ctx.createRadialGradient(c, c, R * 0.2, c, c, R);
    g.addColorStop(0, 'rgba(14,18,40,0.05)'); g.addColorStop(0.8, 'rgba(10,12,30,0.16)'); g.addColorStop(1, 'rgba(4,5,16,0.40)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(c, c, R, 0, TAU); ctx.fill();
    g = ctx.createRadialGradient(c, c - R, R * 0.1, c, c - R * 0.6, R);
    g.addColorStop(0, 'rgba(255,255,255,0.16)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.save(); ctx.beginPath(); ctx.arc(c, c, R, 0, TAU); ctx.clip(); ctx.fillStyle = g; ctx.fillRect(c - R, c - R, 2 * R, R); ctx.restore();
    ctx.lineWidth = 1.4; ctx.strokeStyle = 'rgba(232,238,255,0.72)'; ctx.beginPath(); ctx.arc(c, c, R - 0.7, 0, TAU); ctx.stroke();
    ctx.lineWidth = 0.8; ctx.strokeStyle = 'rgba(255,255,255,0.18)'; ctx.beginPath(); ctx.arc(c, c, R - 5, 0, TAU); ctx.stroke();
    ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(2,3,10,0.55)'; ctx.beginPath(); ctx.arc(c, c, R + 0.6, 0, TAU); ctx.stroke();
    // four thorn tips (the same motif as the lock-on ring) and fine ticks
    ctx.fillStyle = 'rgba(238,242,255,0.86)';
    for (let i = 0; i < 4; i++) {
      const a = i * TAU / 4 - TAU / 4, cs = Math.cos(a), sn = Math.sin(a), t = R * 0.2;
      ctx.beginPath(); ctx.moveTo(c + cs * (R - t), c + sn * (R - t));
      ctx.lineTo(c + cs * (R - 2) - sn * t * 0.34, c + sn * (R - 2) + cs * t * 0.34); ctx.lineTo(c + cs * (R + 5), c + sn * (R + 5));
      ctx.lineTo(c + cs * (R - 2) + sn * t * 0.34, c + sn * (R - 2) - cs * t * 0.34); ctx.closePath(); ctx.fill();
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.26)'; ctx.lineWidth = 1; ctx.beginPath();
    for (let i = 0; i < 24; i++) { if (i % 6 === 0) continue; const a = i * TAU / 24; ctx.moveTo(c + Math.cos(a) * (R - 5), c + Math.sin(a) * (R - 5)); ctx.lineTo(c + Math.cos(a) * (R - 1.5), c + Math.sin(a) * (R - 1.5)); }
    ctx.stroke();
  }
  function drawKnob(ctx, w, r, s) {
    ctx.setTransform(s, 0, 0, s, 0, 0); ctx.clearRect(0, 0, w, w);
    const c = w / 2;
    gem(ctx, c, c, r, { facets: 10 });
    // the red crescent (kept from the ink direction)
    ctx.save(); ctx.beginPath(); ctx.arc(c, c, r * 0.56, 0, TAU); ctx.arc(c + r * 0.2, c - r * 0.12, r * 0.47, 0, TAU, true);
    const g = ctx.createLinearGradient(c - r * 0.5, c - r * 0.5, c + r * 0.4, c + r * 0.5);
    g.addColorStop(0, '#ff7a8c'); g.addColorStop(1, COL.rubyDeep);
    ctx.fillStyle = g; ctx.fill('evenodd'); ctx.restore();
  }

  function drawButton(b) {
    const s = dpr(), ctx = b.ctx, L = S.L;
    ctx.setTransform(s, 0, 0, s, 0, 0); ctx.clearRect(0, 0, b.cw, b.ch);
    const cx = b.cw / 2, cy = b.pad + b.d / 2, r = b.d / 2;
    const moon = b.id === 'burst', hd = held(b), pot = hd && H.word !== '', relief = REL && b.id === 'skill' && (BR || (several(b) && C2.who === 'bran')), sun = several(b) && C2.who === 'bran', warm = pot || relief || (sun && C2.free && !b.disabled);
    gem(ctx, cx, cy, r, { pressed: b.down && !b.disabled, disabled: b.disabled || b.none, tint: pot ? null : b.def.tint, held: b.charge > 0 });
    if (moon) { if (BR) sunFace(ctx, b, cx, cy, r); else moonFace(ctx, b, cx, cy, r); } if (warm) goldFace(ctx, cx, cy, r); if (hd && !pot) heat(ctx, cx, cy, r, H.k);
    ctx.globalAlpha = b.disabled || b.none ? 0.34 : moon && !b.full ? 0.4 : 1;
    if (pot) icon(ctx, 'firepot', cx, cy + r * 0.12, b.d * 0.7);   // (its word stands on the upper rim: the thumb that holds it lies over the lower one)
   
    else if (relief) halfSun(ctx, cx, cy + r * 0.12, r * 0.84, false);   // PIECE 4: the relief: the sign of the order, large
    else if (sun) icon(ctx, 'shield_sun', cx - r * 0.1, cy + r * 0.05, b.d * 0.66);   // PIECE 4: what he brings is his shield, as hers is the lantern
    else if (b.id === 'skill' && b.icon === 'call' && b.who === 'sera') { const g = b.d * 0.62; icon(ctx, 'lantern', cx - r * 0.1, cy + r * 0.06, g); }   // PIECE 2: what he calls is her lantern
    else if (b.icon === 'hammer') icon(ctx, 'hammer', cx, cy, b.d * 0.7); else if (b.icon === 'plant') icon(ctx, 'shield_sun', cx, cy, b.d * 0.7);   // PIECE 4: Bran's
    else if (b.icon === 'staff') icon(ctx, 'staff', cx, cy, b.d * 0.66);   // she strikes with her staff, not with his whip
    else if (!(moon && BR)) sprite(ctx, b.icon, cx, cy - r * 0.02, b.d * b.def.iconK, b.d * b.def.iconK);
    ctx.globalAlpha = 1;
    if (b.cd > 0) {   // cooldown: a dark fan that sweeps away clockwise, with a bright leading edge
      const a0 = -TAU / 4, a1 = a0 + TAU * (1 - b.cd);
      ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, r - 1.5, 0, TAU); ctx.clip();
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.arc(cx, cy, r, a1, a0 + TAU); ctx.closePath();
      ctx.fillStyle = 'rgba(4,6,16,0.62)'; ctx.fill();
      ctx.strokeStyle = 'rgba(235,242,255,0.9)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a1) * r, cy + Math.sin(a1) * r); ctx.stroke();
      ctx.restore();
    }
    if (b.charge > 0) {   // charge: a gold arc filling the rim
      ctx.lineCap = 'round'; ctx.lineWidth = Math.max(2.4, r * 0.1); ctx.strokeStyle = COL.gold;
      ctx.beginPath(); ctx.arc(cx, cy, r - ctx.lineWidth * 0.5, -TAU / 4, -TAU / 4 + TAU * clamp(b.charge, 0, 1)); ctx.stroke(); ctx.lineCap = 'butt';
    }
    if (b.id === 'skill' && b.icon === 'call' && b.who !== null && !relief) bust(ctx, b, cx, cy, r);
    if (several(b) && C2.other !== null) { const q = r * 0.3, x = cx - r * 0.72, y = cy - r * 0.66; ctx.globalAlpha = b.disabled ? 0.45 : 1; faceOf(ctx, C2.other, IM[C2.other] ?? null, x, y, q, C2.able ? 'rgba(226,234,255,0.9)' : 'rgba(150,160,190,0.7)', !C2.able); restFan(ctx, x, y, q, C2.cd); ctx.globalAlpha = 1; }   // PIECE 4: there is another, and how far his rest is
    if (hd && !pot && H.k > 0) { const lw = Math.max(3, r * 0.12), a0 = -TAU / 4; ctx.lineWidth = lw; ctx.lineCap = 'round'; ctx.strokeStyle = H.slip ? '#ff8a72' : COL.gold; ctx.beginPath(); ctx.arc(cx, cy, r - lw * 0.5, a0, a0 + TAU * H.k); ctx.stroke(); ctx.lineCap = 'butt'; }   // PIECE 4: how far the hold has come
    plate(ctx, pot ? H.word : relief ? RELIEF : b.label, cx, pot ? b.pad + L.labelPx * 0.3 : b.pad + b.d + L.labelPx * 0.12, pot ? L.labelPx * 1.15 : L.labelPx, (moon && b.full) || warm ? GOLD_PLATE : { alpha: b.disabled || b.none ? 0.5 : moon ? 0.72 : 1 });
    b.dirty = false; S.repaints++;
  }
  /** PIECE 4: a button that is worth more just now (the relief, the free call at a half sun, the fire-pot): the glass is warm from inside and the rim is gold - the same two as the full moon's */
  function goldFace(ctx, cx, cy, r) {
    const lw = Math.max(2.6, r * 0.115), g = ctx.createRadialGradient(cx, cy, r * 0.1, cx, cy, r); g.addColorStop(0, 'rgba(255,214,140,0.42)'); g.addColorStop(0.62, 'rgba(214,120,48,0.26)'); g.addColorStop(1, 'rgba(96,36,10,0.5)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, r - 1, 0, TAU); ctx.fill();
    const e = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r); e.addColorStop(0, '#fffbe8'); e.addColorStop(0.35, '#f3cf78'); e.addColorStop(0.6, '#fff0bd'); e.addColorStop(1, '#c08a32');
    ctx.lineWidth = lw; ctx.strokeStyle = e; ctx.beginPath(); ctx.arc(cx, cy, r - lw * 0.5, 0, TAU); ctx.stroke();
  }
  /** PIECE 4: the whip that is held grows hot: a glow that rises in the glass from below to the share k */
  function heat(ctx, cx, cy, r, k) {
    if (!(k > 0)) return; const y = cy + r - 2 * r * k; ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, r - 2, 0, TAU); ctx.clip();
    const g = ctx.createLinearGradient(0, y, 0, cy + r); g.addColorStop(0, 'rgba(255,190,96,0.62)'); g.addColorStop(0.5, 'rgba(226,84,46,0.5)'); g.addColorStop(1, 'rgba(142,18,38,0.55)'); ctx.fillStyle = g; ctx.fillRect(cx - r, y, r * 2, cy + r - y);
    ctx.fillStyle = 'rgba(255,240,206,0.85)'; ctx.fillRect(cx - r, y - 0.8, r * 2, 1.6); ctx.restore();
  }
  /** ULT: under the emblem - full: a warm light from inside; around it the rim: a silver arc that grows with the moon from the bottom up both sides, or a ring of gold */
  function moonFace(ctx, b, cx, cy, r) {
    const lw = Math.max(2.6, r * 0.115), q = r - lw * 0.5;
    if (b.full) {
      const g = ctx.createRadialGradient(cx, cy, r * 0.1, cx, cy, r); g.addColorStop(0, 'rgba(255,240,196,0.5)'); g.addColorStop(0.62, 'rgba(238,190,96,0.3)'); g.addColorStop(1, 'rgba(120,70,16,0.42)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, r - 1, 0, TAU); ctx.fill();
      const e = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r); e.addColorStop(0, '#fffbe8'); e.addColorStop(0.35, '#f3cf78'); e.addColorStop(0.6, '#fff0bd'); e.addColorStop(1, '#c08a32');
      ctx.lineWidth = lw * 1.1; ctx.strokeStyle = e; ctx.beginPath(); ctx.arc(cx, cy, q, 0, TAU); ctx.stroke();
      ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(60,32,4,0.7)'; ctx.beginPath(); ctx.arc(cx, cy, r - lw * 1.2, 0, TAU); ctx.stroke();
      return;
    }
    ctx.lineWidth = lw; ctx.strokeStyle = 'rgba(6,8,22,0.62)'; ctx.beginPath(); ctx.arc(cx, cy, q, 0, TAU); ctx.stroke();   // the way still to go
    if (b.k > 0) { const a = Math.PI * b.k; ctx.lineCap = 'round'; ctx.lineWidth = lw * 0.86; const e = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r); e.addColorStop(0, '#ffffff'); e.addColorStop(0.38, '#b9c8ee'); e.addColorStop(0.56, '#f6f9ff'); e.addColorStop(1, '#8fa2d6'); ctx.strokeStyle = e; ctx.beginPath(); ctx.arc(cx, cy, q, TAU / 4 - a, TAU / 4 + a); ctx.stroke(); ctx.lineCap = 'butt'; }
  }
  /** PIECE 4: Bran's great blow: the half sun and five rays in the glass, one lit for each charge he has met; five = full */
  function sunFace(ctx, b, cx, cy, r) {
    const n = b.full ? 5 : Math.floor(b.k * 5 + 1e-3), y = cy + r * 0.3, lw = Math.max(2, r * 0.13);
    if (b.full) goldFace(ctx, cx, cy, r);
    ctx.lineCap = 'round';
    for (let i = 0; i < 5; i++) {
      const a = Math.PI + (i + 0.5) * Math.PI / 5, c = Math.cos(a), q = Math.sin(a), x0 = cx + c * r * 0.44, y0 = y + q * r * 0.44, x1 = cx + c * r * 0.8, y1 = y + q * r * (0.8 + 0.12 * Math.abs(q)), on = i < n;
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.lineWidth = lw + 2.4; ctx.strokeStyle = 'rgba(5,6,18,0.85)'; ctx.stroke(); ctx.lineWidth = lw; ctx.strokeStyle = on ? '#ffd676' : 'rgba(140,152,190,0.55)'; ctx.stroke(); if (on) { ctx.lineWidth = lw * 0.36; ctx.strokeStyle = '#fffbe6'; ctx.stroke(); }
    }
    ctx.beginPath(); ctx.arc(cx, y, r * 0.3, Math.PI, TAU); ctx.closePath(); const g = ctx.createLinearGradient(0, y - r * 0.3, 0, y); if (n > 0) { g.addColorStop(0, '#fffbe6'); g.addColorStop(1, '#ecb860'); } else { g.addColorStop(0, '#aeb8d8'); g.addColorStop(1, '#6b7698'); } ctx.fillStyle = g; ctx.fill();
    ctx.lineWidth = Math.max(1.6, r * 0.08); ctx.strokeStyle = n > 0 ? '#ecc775' : '#8d97b8'; ctx.beginPath(); ctx.moveTo(cx - r * 0.52, y + r * 0.14); ctx.lineTo(cx + r * 0.52, y + r * 0.14); ctx.moveTo(cx - r * 0.28, y + r * 0.32); ctx.lineTo(cx + r * 0.28, y + r * 0.32); ctx.stroke(); ctx.lineCap = 'butt';
  }
  /** PIECE 2: who answers - her round bust at the button's upper right with one pip for each step of her light, all of it inside the button's own circle of touch */
  function bust(ctx, b, cx, cy, r) {
    const q = r * 0.41, x = cx + r * 0.6, y = cy - r * 0.6, im = b.im, dim = b.disabled ? 0.45 : 1;
    ctx.globalAlpha = dim; ctx.beginPath(); ctx.arc(x, y, q + 1.6, 0, TAU); ctx.fillStyle = 'rgba(4,5,16,0.86)'; ctx.fill();
    ctx.save(); ctx.beginPath(); ctx.arc(x, y, q, 0, TAU); ctx.clip(); ctx.fillStyle = '#1b2142'; ctx.fillRect(x - q, y - q, q * 2, q * 2);
    if (b.who === 'bran' && !(im && im.complete && im.naturalWidth)) halfSun(ctx, x, y, q);
    if (im && im.complete && im.naturalWidth) { const s = im.naturalWidth * FACE.w, k = q * 2 / s; ctx.drawImage(im, im.naturalWidth * FACE.x - s / 2, im.naturalHeight * FACE.y - s / 2, s, s, x - q, y - q, s * k, s * k); }
    ctx.restore(); ctx.beginPath(); ctx.arc(x, y, q, 0, TAU); ctx.lineWidth = 1.5; ctx.strokeStyle = COL.gold; ctx.stroke();
    for (let i = 0; i < 3 && b.who !== 'bran'; i++) {   // (the pips are the steps of her light) the pips lie on the rim's lower side: gold = she has it
      const a = Math.PI * 0.5 + (1 - i) * 0.62, px = x + Math.cos(a) * (q + 1), py = y + Math.sin(a) * (q + 1), e = q * 0.27; ctx.beginPath(); ctx.moveTo(px, py - e * 1.3); ctx.lineTo(px + e, py); ctx.lineTo(px, py + e * 1.3); ctx.lineTo(px - e, py); ctx.closePath();
      ctx.fillStyle = i < b.level ? '#ffe08a' : 'rgba(20,24,48,0.95)'; ctx.fill(); ctx.lineWidth = 0.9; ctx.strokeStyle = i < b.level ? 'rgba(50,26,4,0.95)' : 'rgba(214,224,250,0.6)'; ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
  // PIECE 4: a ring round the held button, by the compositor alone. It closes on it = put the thumb here and hold; it opens away from it = let go. None while the whip is held well
  function placeRing() { if (RING === null || !S.L) return; const b = byId.attack, w = b.d; RING.el.style.width = RING.el.style.height = w + 'px'; RING.el.style.transform = `translate3d(${(b.cx - w / 2).toFixed(1)}px,${(b.cy - w / 2).toFixed(1)}px,0)`; }
  function ring(way) {
    if (H.ring === way && RING !== null) return; H.ring = way;
    if (RING === null) { if (way === '') return; const el = document.createElement('div'), q = document.createElement('div'); el.className = 'v2ring'; el.style.cssText = 'position:absolute;left:0;top:0;pointer-events:none;'; q.style.cssText = 'width:100%;height:100%;box-sizing:border-box;border-radius:50%;border:3px solid #ffe3a1;box-shadow:0 0 8px rgba(255,190,96,.8);opacity:0;will-change:transform,opacity;'; el.appendChild(q); root.appendChild(el); RING = { el, q, an: null }; placeRing(); }
    if (RING.an) { RING.an.cancel(); RING.an = null; } RING.el.style.display = way === '' ? 'none' : ''; if (way === '' || !RING.q.animate) return;
    try { RING.an = RING.q.animate(way === 'in' ? [{ transform: 'scale(1.75)', opacity: 0 }, { opacity: 0.95, offset: 0.35 }, { transform: 'scale(1.02)', opacity: 0.9 }] : [{ transform: 'scale(1)', opacity: 0.95 }, { transform: 'scale(1.9)', opacity: 0 }], { duration: way === 'in' ? 900 : 1100, iterations: Infinity, easing: 'ease-out' }); } catch { RING.an = null; }
  }
  /** once a tick while it is held: it trembles when the whip slips (he has let go too early), a little as well while it is held near the end */
  function holdTick() {
    const b = byId.attack, pot = H.word !== '', q = pot ? 0 : H.slip ? 3 : H.k > 0.5 && b.down ? 0.9 : 0; ring(pot ? (b.down ? 'out' : '') : b.down ? '' : 'in');
    if (q > 0) place(b, Math.sin(S.tickN * 2.3) * q, Math.cos(S.tickN * 3.1) * q * 0.7); else if (H.still !== b.down) place(b); H.still = q > 0 ? null : b.down;
  }
  function paint() { for (let i = 0; i < B.length; i++) if (B[i].dirty) drawButton(B[i]); }

  // ───── input ─────
  const acts = (b) => {
    if (b.id === 'roll' && opts.rollGuard === 'split') return (input._touchVec?.mag ?? 0) > 0.25 || S.stick.live && Math.hypot(S.stick.x, S.stick.y) > S.L.stick.r * 0.3 ? 'dash' : 'guard';
    return b.def.act;
  };
  function press(b, on, ptr, cancel) {
    if (b.down === on) return;
    b.down = on; b.ptr = on ? ptr : -1; b.dirty = true; place(b); if (!on && b.id === 'skill') wheel.up(cancel);
    if (b.disabled) { if (on) { try { opts.onDisabledPress?.(b.id); } catch (e) { console.error(e); } } return; }   // a button that cannot be used yet still answers: the scene says why
    if (on) {
      b.t0 = performance.now(); b.n0 = S.tickN; b.sent = acts(b);
      if (b.sent) input.touch.set(b.sent, true);
      try { opts.onPress?.(b.id); } catch (e) { console.error(e); }
    } else {
      if (b.sent) {
        input.touch.set(b.sent, false);
        if (!cancel && (performance.now() - b.t0 < 34 || S.tickN === b.n0)) input.touch.tap(b.sent);   // a very short tap, or one that began and ended between two game steps (a frame hitch), still reaches one game step
      }
      b.sent = '';
      if (b.id === 'pause' && !cancel) { try { opts.onPause?.(); } catch (e) { console.error(e); } }
    }
  }
  function hit(x, y) {
    let best = null, bd = 1e9;
    for (const b of B) { if (gone(b)) continue; const d = Math.hypot(x - b.cx, y - b.cy) - b.d / 2; if (d <= (held(b) ? HOLD_PAD : HIT_PAD) && d < bd) { bd = d; best = b; } }   // (STORY: during a cut only the pause button is there)
    return best;
  }
  function stickSet(dx, dy) {
    const st = S.stick, R = S.L.stick.r, len = Math.hypot(dx, dy);
    if (len > R * 1.4) { const k = (len - R * 1.4) / len; st.ox += dx * k; st.oy += dy * k; dx -= dx * k; dy -= dy * k; }   // the base follows
    const l2 = Math.hypot(dx, dy), c = l2 > R ? R / l2 : 1;
    st.x = dx * c; st.y = dy * c;
    if (l2 <= DEAD) input.touch.axis(0, 0, false); else input.touch.axis(dx / R, dy / R, false);
    const vx = l2 <= DEAD ? 0 : dx / R, vy = l2 <= DEAD ? 0 : dy / R, D = st.dir;
    dirSet(0, 'left', vx < (D[0] ? -0.35 : -0.45)); dirSet(1, 'right', vx > (D[1] ? 0.35 : 0.45));
    dirSet(2, 'up', vy < (D[2] ? -0.35 : -0.45)); dirSet(3, 'down', vy > (D[3] ? 0.35 : 0.45));
    moveStick();
  }
  function dirSet(i, name, on) { const D = S.stick.dir; if (D[i] !== on) { D[i] = on; input.touch.set(name, on); } }
  function stickEnd(keep) {
    const st = S.stick; if (st.ptr < 0 && !st.live) return;
    if (keep && st.ptr >= 0) { AW.ptr = st.ptr; AW.x = st.cx; AW.y = st.cy; AW.ox = st.ox; AW.oy = st.oy; AW.held = AW.wait = true; }
    st.ptr = -1; st.live = false; st.kept = false; st.x = 0; st.y = 0; st.ox = S.L.stick.cx; st.oy = S.L.stick.cy;
    input.touch.axis(0, 0, false); for (let i = 0; i < 4; i++) dirSet(i, ['left', 'right', 'up', 'down'][i], false);
    moveStick();
  }
  function releaseAll(keep) { for (const b of B) press(b, false, -1, true); stickEnd(keep); paint(); }
  const inZone = (x, y) => { const z = S.L.stick.zone; return x >= z.x && x <= z.x + z.w && y >= z.y && y <= z.y + z.h; };
  /** the stick goes to finger `ptr` with its middle at ox, oy */
  function stickTo(ptr, ox, oy, x, y, kept) { const st = S.stick; st.ptr = ptr; st.live = true; st.kept = kept; st.ox = ox; st.oy = oy; st.cx = x; st.cy = y; stickSet(x - ox, y - oy); }
  const midX = (x) => clamp(x, S.bounds.l + S.L.stick.r + 6, S.bounds.r - S.L.stick.r - 6), midY = (y) => clamp(y, S.bounds.t + S.L.stick.r + 6, S.bounds.b - S.L.stick.r - 6);
  /** a finger comes down while the pad is away: remembered when it lies where the stick is taken */
  function away(e) { if (AW.ptr >= 0 || !S.L || e.pointerType === 'mouse' || opts.claims?.(e) || !inZone(e.clientX, e.clientY)) return; AW.ptr = e.pointerId; AW.x = e.clientX; AW.y = e.clientY; AW.held = false; AW.wait = true; }
  /** the pad is back (every tick, while a finger waits) */
  function back() {
    AW.wait = false; if (S.stick.ptr >= 0) { AW.ptr = -1; return; }
    if (AW.held) { const p = AW.ptr; AW.ptr = -1; stickTo(p, AW.ox, AW.oy, AW.x, AW.y, true); } else { AW.ox = AW.x; AW.oy = AW.y; }
  }

  const usable = (e) => S.shown && !S.back && !opts.isModal?.() && (e.pointerType !== 'mouse' || opts.mouse) && !opts.claims?.(e);
  const claim = (e) => { e.stopPropagation(); if (e.cancelable) e.preventDefault(); };
  function onDown(e) {
    if (e.pointerType !== 'mouse') { FG.ptr = e.pointerId; FG.x = e.clientX; FG.y = e.clientY; }
    if (!usable(e)) { away(e); return; }
    const x = e.clientX, y = e.clientY, b = hit(x, y);
    if (b) { claim(e); if (several(b)) wheel.down(x, y); press(b, true, e.pointerId); paint(); return; }
    if (S.cut || HO !== null) { away(e); return; }
    if ((S.stick.ptr < 0 || S.stick.kept) && inZone(x, y)) { claim(e); AW.ptr = -1; stickTo(e.pointerId, midX(x), midY(y), x, y, false); }   // (kept: a finger that was only given the stick back and has not stirred since gives way to a new one)
  }
  function onMove(e) {
    const st = S.stick; if (e.pointerId === FG.ptr) { FG.x = e.clientX; FG.y = e.clientY; }
    if (e.pointerId === st.ptr) { claim(e); st.cx = e.clientX; st.cy = e.clientY; st.kept = false; stickSet(e.clientX - st.ox, e.clientY - st.oy); return; }
    if (e.pointerId === AW.ptr) {
      AW.x = e.clientX; AW.y = e.clientY;
      if (!AW.wait && st.ptr < 0 && S.shown && !S.cut && !S.back && !opts.isModal?.() && Math.hypot(AW.x - AW.ox, AW.y - AW.oy) > DEAD) { claim(e); AW.ptr = -1; stickTo(e.pointerId, midX(AW.ox), midY(AW.oy), AW.x, AW.y, false); }
      return;
    }
    for (const b of B) if (b.down && b.ptr === e.pointerId) {
      claim(e); if (held(b)) return; if (several(b)) { wheel.move(e.clientX, e.clientY); return; }   // PIECE 4: this thumb chooses, it does not slide on to another button
      const n = hit(e.clientX, e.clientY);
      if (n && n !== b && !n.down && n.id !== 'pause' && b.id !== 'pause') { press(b, false, -1, true); if (several(n)) wheel.down(e.clientX, e.clientY); press(n, true, e.pointerId); paint(); }
      return;
    }
  }
  function onUp(e) {
    const st = S.stick; if (e.pointerId === AW.ptr) AW.ptr = -1; if (e.pointerId === FG.ptr) FG.ptr = -1;
    if (e.pointerId === st.ptr) { claim(e); stickEnd(); return; }
    for (const b of B) if (b.down && b.ptr === e.pointerId) { claim(e); press(b, false, -1, e.type === 'pointercancel'); paint(); return; }
  }
  const LO = { capture: true, passive: false };
  window.addEventListener('pointerdown', onDown, LO); window.addEventListener('pointermove', onMove, LO);
  window.addEventListener('pointerup', onUp, LO); window.addEventListener('pointercancel', onUp, LO);
  const onBlur = () => { releaseAll(); AW.ptr = FG.ptr = -1; }, onResize = () => { if (S.L) layout(); };
  window.addEventListener('blur', onBlur); window.addEventListener('resize', onResize);
  // if the scene stops calling the HUD (another scene on top, a crash), the pad must not stay on screen.
  // Counted in timer ticks without a HUD call, not in wall time: one long frame (a hitch blocks the timer as well) or a
  // slow stretch of frames must not hide the pad and drop a held stick or button.
  const watchdog = setInterval(() => { if (S.shown && ++S.idle >= 4) show(false); }, 250);

  /** how much of the controls is drawn: the veil of the scene, and a great blow */
  function seenK() { return (1 - (S.veil ?? 0)) * (1 - (S.thin ?? 0)); }
  function shade() {
    const o = String(S.op * seenK()); for (const b of B) { b.cv.style.transition = 'none'; b.cv.style.opacity = o; }
    haloBox.style.transition = 'none'; haloBox.style.opacity = o; moveStick();
  }
  function show(v) {
    if (S.shown === v) return;
    S.shown = v; root.style.display = v ? 'block' : 'none';
    if (!v) { releaseAll(true); if (AW.ptr >= 0) AW.wait = true; } else { if (!S.L) layout(); paint(); }
  }
  onAtlas(() => { for (const b of B) b.dirty = true; if (S.shown) paint(); });

  return {
    el: root,
    get shown() { return S.shown; },
    layout,
    /** Called every tick by the HUD: visibility follows the input mode and the modal state; repaints only what changed. */
    tick(modal, pad, story) {
      S.lastAlive = performance.now(); S.idle = 0; S.tickN++;
      const mode = opts.forceShow ? 'touch' : (input.mode ?? 'touch');
      this.hold(modal ? null : story?.hold ?? null); this.relief(story?.reliefNear === true);
      show(S.want && !modal && mode === 'touch');
      if (pad && pad.skill) this.face(pad.skill.call ?? null, modal, mode);
      if (!S.shown) return;
      if (HO !== null) holdTick(); if (AW.wait && AW.ptr >= 0 && !S.cut && !S.back && HO === null) back();
      const st = game.settings;
      if (st && (st.textSize ?? 'normal') !== S.textSize) layout();
      if (pad) this.setState(pad);
      paint();
    },
    /** PIECE 4: state.hold - one button of the whole pad is left, the one that is held; null = all is as before */
    hold(h) {
      if (h === null && HO === null) return; const b = byId.attack;
      if ((h === null) !== (HO === null)) {
        HO = h; H.k = 0; H.word = ''; H.slip = false; H.seen = false; ring(''); for (const q of B) { if (q !== b && q.id !== 'pause') press(q, false, -1, true); visible(q); } if (h !== null) stickEnd(true); else { press(b, false, -1, true); if (AW.ptr >= 0) AW.wait = true; } if (S.L) { place(b); placeRing(); }
        const d = S.cut || h !== null ? 'none' : ''; baseCv.style.display = d; knobCv.style.display = d; halo(false); b.dirty = true;
        if (h !== null && S.L && FG.ptr >= 0 && !b.down && hit(FG.x, FG.y) === b) { S.shown = true; root.style.display = 'block'; press(b, true, FG.ptr); H.seen = true; }   // (a thumb that lies there already has it)
      }
      HO = h; if (h === null) return; const k = Math.ceil(clamp(h.k || 0, 0, 1) * CD_STEPS) / CD_STEPS, w = h.word || ''; if (b.down) H.seen = true;
      const slip = w === '' && H.seen && !b.down; if (k !== H.k || w !== H.word || slip !== H.slip) { H.k = k; H.word = w; if (slip !== H.slip) { H.slip = slip; if (S.L) place(b); } b.dirty = true; }
    },
    /** PIECE 4: state.reliefNear - a brother kneels beside him */
    relief(on) { if (on !== REL) { REL = on; byId.skill.dirty = true; } },
    alive() { S.lastAlive = performance.now(); S.idle = 0; },
    /** partial: { skill: {mode, cd, disabled, label}, bell: {mode, charge, disabled}, roll: {...}, attack, jump, lock } */
    setState(p) {
      const bran = p.attack ? p.attack.mode === 'hammer' : BR; if (bran !== BR) { BR = bran; byId.burst.dirty = true; for (const id in BRAN_NAME) { const b = byId[id], nm = bran ? BRAN_NAME[id] : b.def.label; if (nm !== b.label) { b.label = nm; if (S.L) b.lw = plateWidth(b.ctx, nm, S.L.labelPx); } b.dirty = true; } }   // PIECE 4: another man, other names
      for (const id in p) {
        const b = byId[id], v = p[id]; if (!b || !v) continue;
        if (id === 'burst') {   // ULT: v = { gone, k 0..1, full }
          const gone = !!v.gone, full = !gone && !!v.full, q = full ? 1 : Math.floor(clamp(v.k || 0, 0, 1) * MOON_STEPS + 1e-6) / MOON_STEPS;
          if (gone !== b.gone) { if (gone && b.down) press(b, false, -1, true); b.gone = gone; visible(b); b.dirty = true; }
          if (q !== b.k || full !== b.full) { b.k = q; b.full = full; b.dirty = true; }
          if (HL.on !== (full && !S.cut && HO === null)) halo(false);
          continue;
        }
        const cd = v.cd > 0 ? Math.ceil(clamp(v.cd, 0, 1) * CD_STEPS) / CD_STEPS : 0;
        const ch = v.charge > 0 ? Math.ceil(clamp(v.charge, 0, 1) * CD_STEPS) / CD_STEPS : 0;
        const dis = !!v.disabled, none = !!v.none;   // PIECE 2: none = the one who is played has nothing for this place (Sera: no bell). Drawn greyed, but the press goes to the rules as ever: her kit answers with noBell (src/v2/play/heroes.js)
        let icon = b.def.icon;
        if (id === 'skill' && v.mode === 'call') icon = 'call'; else if (id === 'bell' && v.mode === 'long') icon = 'bell_long'; else if (id === 'roll' && v.mode === 'guard') icon = 'guard'; else if (id === 'attack' && v.mode === 'staff') icon = 'staff'; else if (id === 'attack' && v.mode === 'hammer') icon = 'hammer'; if (BR) { if (id === 'skill') icon = 'plant'; else if (id === 'roll') icon = 'guard'; }
        if (id === 'skill' && !BR) { const nm = icon === 'hook' ? SKILL_NAME.hook : F !== null && F.n > 0 ? BUTTON[C2.who] ?? SKILL_NAME.call : SKILL_NAME.call; if (nm !== b.label) { b.label = nm; if (S.L) b.lw = plateWidth(b.ctx, nm, S.L.labelPx); b.dirty = true; } }
        if (cd !== b.cd || ch !== b.charge || dis !== b.disabled || none !== b.none || icon !== b.icon) {
          if (dis && !b.disabled && b.down) press(b, false, -1, true);
          b.cd = cd; b.charge = ch; b.disabled = dis; b.none = none; b.icon = icon; b.dirty = true;
        }
      }
    },
    /** PIECE 4: who can be called, whom a press calls now, how the other one's rest stands (wheel.js: face) - looked at every tick, painted when it changes; and the discs */
    face(f, modal, mode) {
      if (f !== null && !(f.n > 0)) f = null; const b = byId.skill; if (F !== f) { F = f; wheel.set(f); b.dirty = true; if (f === null) C2.who = C2.other = null; }
      if (f !== null) {
        const w = f.ids[f.who], o = f.other >= 0 ? f.ids[f.other] : null, cd = o === null ? 0 : Math.ceil(clamp(f.rest[f.other], 0, 1) * 20) / 20, able = o !== null && f.able[f.other] === 1;
        if (w !== C2.who || o !== C2.other || cd !== C2.cd || able !== C2.able || f.free !== C2.free) { C2.free = f.free; C2.who = w; C2.other = o; C2.cd = cd; C2.able = able; b.dirty = true; }
        if (b.who !== w && b.who !== null) { b.who = w; b.im = IM[w] ?? null; b.dirty = true; }
        if (f.on) { if (!S.L) layout(); f.mirror = S.L.leftHanded; const q = byId.pause; wheel.at(b.cx, b.cy, S.bounds, S.L.labelPx, S.L.leftHanded, q.cx - q.d / 2, q.cy + q.d / 2 + S.L.labelPx); }
      }
      wheel.tick(!modal && !S.cut && !S.back, mode !== 'touch'); if (HID !== wheel.on) { HID = wheel.on; b.cv.style.visibility = HID ? 'hidden' : ''; }   // (the button does not show through the discs)
    },
    /** PIECE 2: who answers the call (model.called(): { id, level, portrait } or null) - looked at every tick, painted when it changes */
    caller(c, base) {
      if (F !== null) {   // PIECE 4: the busts of all of them (a file is called like the one it shows, unless the tables say otherwise); whose is on the button is said by face()
        const b = byId.skill, lv = c ? c.level : 1;
        for (let i = 0; i < F.n; i++) { const id = F.ids[i]; if (IM[id] !== undefined) continue; const im = (IM[id] = new Image()); im.decoding = 'async'; im.addEventListener('load', () => { b.dirty = true; if (S.shown && S.L) paint(); wheel.portraits(IM); }, { once: true }); im.src = base + (c?.all?.find((q) => q.id === id)?.portrait ?? id) + '.webp'; }
        if (b.who === null || b.level !== lv) { b.level = lv; b.who = F.ids[F.who]; b.im = IM[b.who]; b.dirty = true; } return;
      }
      const b = byId.skill, id = c ? c.id : null, lv = c ? c.level : 1; if (b.who === id && b.level === lv) return;
      if (b.who !== id) { b.im = null; if (c && c.portrait) { const im = (b.im = new Image()); im.decoding = 'async'; im.addEventListener('load', () => { if (b.im === im) { b.dirty = true; if (S.shown && S.L) paint(); } }, { once: true }); im.src = base + c.portrait + '.webp'; } }
      b.who = id; b.level = lv; b.dirty = true;
    },
    setWanted(v) { S.want = !!v; },
    /** STORY (state.cut, UI_API 2): a camera cut or a lockInput step of the story holds the hero - the stick and every button but 「멈춤」 leave the screen and take no
     *  touch; the pause button stays where it is and works (a player can stop and leave from the first second, by touch as by key). Held buttons and the stick are let go. */
    setCut(v) {
      v = !!v; if (!!S.cut === v) return; S.cut = v;
      if (v) { for (const b of B) if (b.id !== 'pause' && !held(b)) press(b, false, -1, true); stickEnd(true); if (AW.ptr >= 0) AW.wait = true; }
      const d = v || HO !== null ? 'none' : '';
      for (const b of B) visible(b);
      halo(false);
      baseCv.style.display = d; knobCv.style.display = d;
      if (S.shown) paint();
    },
    /** CROSSING (state.cross.back, src/v2/game/crossing.js): the controls step back - the buttons and the stick fade out and take no new touch - and come
     *  back. Held buttons are let go; a finger that already holds the stick keeps it, so the hero walks on when the controls return. */
    setBack(v) {
      v = !!v; if (!!S.back === v) return; S.back = v;
      if (!S.L) return;
      if (v) { for (const b of B) press(b, false, -1, true); paint(); }
      for (const b of B) { b.cv.style.transition = 'opacity 240ms ease-out'; b.cv.style.opacity = v ? '0' : String(S.op * seenK()); }
      haloBox.style.transition = 'opacity 240ms ease-out'; haloBox.style.opacity = v ? '0' : String(S.op * seenK());
      // SCREENS (11-19): the pause button is gone at once, not faded - the scene takes no pause while a crossing runs, and a button that cannot answer is not drawn
      // (a crossing inside a story cut used to leave it on screen, alone and deaf, while it faded). It comes back with the others, fading in, when it works again.
      if (v) { const pb = byId.pause; pb.cv.style.transition = 'none'; pb.cv.style.opacity = '0'; }
      moveStick();
    },
    /** the scene's own veil (a door to another place, a load): the controls go dark and come back with the picture. 0 = all there .. 1 = not drawn. Called every frame, works only when it changes
     *  (they stood bright over the black 「불러오는 중…」: the tick that hides them does not run while a place is built) */
    veil(k) {
      k = !(k > 0.01) ? 0 : k > 0.99 ? 1 : Math.round(k * 50) / 50; if ((S.veil ?? 0) === k) return; S.veil = k; if (!S.L) return;
      root.style.visibility = k === 1 ? 'hidden' : ''; if (S.back) return;
      shade();
    },
    /** HAND (24 December): while a great blow plays (state.thin 0..1, game/ultshow.js) the controls are only a breath over the picture - the seven men of light stood under the five buttons - and are back before the hands are free.
     *  Nothing else changes: a held button stays held, every press is taken and kept by the rules as ever. */
    thin(k) { k = !(k > 0.01) ? 0 : (Math.round(Math.min(1, k) * 25) / 25) * THIN; if (S.thin === k) return; S.thin = k; if (S.L && !S.back) shade(); },
    /** SCREENS: where button i stands (CSS px), written into `out` - nothing is made (the cards and the book chip place themselves by it every tick) */
    at(i, out) { const b = B[i]; if (!S.L || !b || b.gone) return false; out[0] = b.cx; out[1] = b.cy; out[2] = b.d; return true; },   // out = a Float64Array(3): cx, cy, d
    idAt(i) { return B[i] ? B[i].id : ''; },
    get count() { return B.length; }, get cut() { return !!S.cut; }, get back() { return !!S.back; },
    /** QA: geometry in CSS px. */
    metrics() {
      return {
        k: S.L?.k, labelPx: S.L?.labelPx, bounds: { ...S.bounds }, shown: S.shown, back: !!S.back, cut: !!S.cut, seen: +seenK().toFixed(3), repaints: S.repaints,
        buttons: B.filter((b) => !b.gone).map((b) => ({ id: b.id, ...(b.id === 'burst' ? { k: b.k, full: b.full, halo: HL.on, haloR: HL.R } : null), cx: b.cx, cy: b.cy, d: b.d, label: b.label, labelW: b.lw, labelRect: { x: b.cx - b.lw / 2, y: b.cy + b.d / 2 + (S.L?.labelPx ?? 0) * 0.12 - (S.L?.labelPx ?? 0) * 0.75, w: b.lw, h: (S.L?.labelPx ?? 0) * 1.5 }, down: b.down, cd: b.cd, disabled: b.disabled, none: b.none, icon: b.icon })),
        stick: S.L ? { ...S.L.stick, live: S.stick.live } : null, wheel: wheel.metrics(), call: F !== null ? { who: C2.who, other: C2.other, free: C2.free } : null, relief: REL, hold: HO !== null ? { k: H.k, word: H.word, slip: H.slip, down: byId.attack.down, ring: H.ring } : null,
      };
    },
    release() {
      clearInterval(watchdog);
      window.removeEventListener('pointerdown', onDown, LO); window.removeEventListener('pointermove', onMove, LO);
      window.removeEventListener('pointerup', onUp, LO); window.removeEventListener('pointercancel', onUp, LO);
      window.removeEventListener('blur', onBlur); window.removeEventListener('resize', onResize);
      try { releaseAll(); } catch { /* released before the first layout (the scene was left while loading): nothing was pressed or painted */ }
      wheel.release(); root.remove();   // always: a throw above used to leave #v2pad and its nine canvases in the page (INTEGRATE-VERIFY)
      for (const b of B) { b.cv.width = 1; b.cv.height = 1; }
      if (HL.an) { try { HL.an.cancel(); } catch { /* gone */ } } if (RING?.an) { try { RING.an.cancel(); } catch { /* gone */ } } haloCv.width = haloCv.height = 1;
      baseCv.width = baseCv.height = knobCv.width = knobCv.height = 1;
    },
  };
}
