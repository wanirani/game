// src/gfx/stage/teamcolors.js — one team palette for every stadium reader (crowd sections, tifo, confetti, smoke, fireworks, LED).
//# allFunctionsCalledOnLoad
// Owner gfx-stage (stadium show, lazy: imported by crowd.js / crowdfx.js / director.js only).
// V2: two kits are "close" by perceptual distance and hue (OKLab), not by an RGB sum. When the primaries are close, the side whose
// best alternative (secondary / accent) separates most from the other primary wears it as its main colour; a team's secondary or
// accent that is close to the other side's main colour is dropped from its section (KOR red never shows in the CHN end).
// Whites stay white (light, low saturation) instead of being clamped to mid-grey. Event-free: called once per match (allocates).

import * as THREE from '../three.js';

const DEFAULT_COLORS = [{ primary: '#2F62C8', secondary: '#F2F2F2', accent: '#F4C431' }, { primary: '#C83A32', secondary: '#202020', accent: '#F2F2F2' }];

/** linear sRGB (THREE.Color) → OKLab [L, a, b] */
export function oklab(c, out = [0, 0, 0]) {
  const l = Math.cbrt(0.4122214708 * c.r + 0.5363325363 * c.g + 0.0514459929 * c.b);
  const m = Math.cbrt(0.2119034982 * c.r + 0.6806995451 * c.g + 0.1073969566 * c.b);
  const s = Math.cbrt(0.0883024619 * c.r + 0.2817188376 * c.g + 0.6299787005 * c.b);
  out[0] = 0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s;
  out[1] = 1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s;
  out[2] = 0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s;
  return out;
}
const chroma = (k) => Math.hypot(k[1], k[2]);
/** perceptual distance of two colours (OKLab ΔE) */
export function colorDist(a, b) { const p = oklab(a), q = oklab(b); return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); }

/**
 * Two (stand-clamped) kit colours read as the same supporter colour from the stands: ΔE < 0.12, hue within 30° and ΔE < 0.3,
 * or hue within 60° and ΔE < 0.22 — red/pink, indigo/purple, blue/purple, cyan/blue, yellow/orange are close; red/purple
 * (66°) and red/yellow are not. Greys and whites compare by ΔE only.
 */
export function closeColors(a, b) {
  const p = oklab(a), q = oklab(b);
  const dE = Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
  if (chroma(p) < 0.06 || chroma(q) < 0.06) return dE < 0.18;
  let dh = Math.abs(Math.atan2(p[2], p[1]) - Math.atan2(q[2], q[1])) * 180 / Math.PI;
  if (dh > 180) dh = 360 - dh;
  return dE < 0.12 || (dh < 30 && dE < 0.3) || (dh < 60 && dE < 0.22);
}

const _hsl = { h: 0, s: 0, l: 0 };
/** stand colour: S ≤ 0.75, lightness floor 0.14; ceiling 0.62 for saturated colours rising to 0.8 for whites (linear HSL) */
export function standColor(hex, out = new THREE.Color()) {
  out.set(hex || '#888888').getHSL(_hsl);
  const top = 0.62 + 0.18 * Math.max(0, 1 - _hsl.s * 2.5);
  return out.setHSL(_hsl.h, Math.min(_hsl.s, 0.75), Math.min(top, Math.max(0.14, _hsl.l)));
}

/** score of a colour c as the main colour against the other side's main o: separation (capped) + a little for saturation */
function score(c, o) { if (closeColors(c, o)) return -1; return Math.min(colorDist(c, o), 0.45) + 0.25 * chroma(oklab(c)); }

/**
 * teamPalette(match) → { main: [Color, Color], second: [Color, Color], third: [Color, Color], hex: [[pri, sec, acc] × 2], swapped: -1|0|1 }
 * Colours are stand-clamped linear THREE.Colors. main = the section colour, second = scarves / tifo B, third = accent shirts.
 * match null → the title backdrop defaults (blue vs red).
 */
export function teamPalette(match) {
  const T = match && match.teams;
  const kit = [0, 1].map((t) => (T && T[t] && T[t].colors) || DEFAULT_COLORS[t]);
  const raw = kit.map((k) => [k.primary, k.secondary || k.primary, k.accent || k.secondary || k.primary].map((h) => standColor(h)));
  const main = [raw[0][0], raw[1][0]];
  let swapped = -1;
  if (closeColors(main[0], main[1])) {
    // best alternative of each side against the other side's primary; the away side swaps unless home has the clearly better option
    const alt = [0, 1].map((t) => {
      let best = null, bs = -1;
      for (const c of [raw[t][1], raw[t][2]]) { const s = score(c, raw[1 - t][0]); if (s > bs) { bs = s; best = c; } }
      return { c: best, s: bs };
    });
    swapped = alt[1].s >= 0.3 || alt[1].s >= alt[0].s ? 1 : 0;
    if (alt[swapped].s > 0) main[swapped] = alt[swapped].c;
    else {                                            // neither kit has a usable alternative: white or charcoal, whichever is further
      const w = standColor('#F2F2F2'), k = standColor('#26272B');
      main[swapped] = colorDist(w, main[1 - swapped]) > colorDist(k, main[1 - swapped]) ? w : k;
    }
  }
  // second / third: the side's other kit colours, minus any that read like the opponent's main colour or repeat this side's main
  const second = [], third = [];
  for (let t = 0; t < 2; t++) {
    const o = main[1 - t], own = main[t];
    const ok = (c) => !closeColors(c, o) && colorDist(c, own) > 0.04;
    const cand = [raw[t][0], raw[t][1], raw[t][2]].filter(ok);
    second[t] = (cand[0] || own).clone();
    third[t] = (cand[1] || cand[0] || own).clone();
  }
  // a colour both sides would wear (KOR's navy second and ENG's navy accent once ENG is in white) blurs the two halves: the away
  // side drops it and wears its main colour there instead
  for (const arr of [second, third]) {
    if (closeColors(arr[1], second[0]) || closeColors(arr[1], third[0]) || closeColors(arr[1], main[0])) arr[1] = main[1].clone();
  }
  return { main: main.map((c) => c.clone()), second, third, hex: kit.map((k) => [k.primary, k.secondary, k.accent]), swapped };
}
