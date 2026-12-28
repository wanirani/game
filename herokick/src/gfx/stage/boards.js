// src/gfx/stage/boards.js — LED ribbon on the pitch-side fence tiles (STADIUM_SPEC 5.4). Owner gfx-stage (stadium show, lazy).
//# allFunctionsCalledOnLoad
// One mesh, 2 tris per fence tile (34 tiles → 68 tris), 1 draw call, 1 program, every pitch.
// Content: printed sponsor boards (our own invented firms, tools/stands/ads.mjs → assets/tex/stands/ads_led|cloth.webp), 6 m each, a new
// sponsor every 9 s; the ground's style decides what they are made of. Celebration layers
// are mixed on top by weights the director sets: chase · strobe (≤ 3 Hz) · gold · pulse · wave · ticker · flicker.
// The ticker is a 1024×64 canvas redrawn only when its text changes (event time, never per frame).
// A cup day holds gold and its own line under everything else (hold): the line steps back for a celebration or another text and then returns.
// Per-theme look: LED pixels (grass/ice/beach), moon light film, volcano ember letters, palace lit paper, dirt painted cloth, desert gilded letters.
// Clock: realT (so it keeps moving during cut-ins). No per-frame allocation.

import * as THREE from '../three.js';
import { BALANCE } from '../../data/index.js';
import { loadTexture } from '../gltf.js';

const STYLE = { grass: 0, ice: 0, beach: 0, moon: 1, volcano: 2, palace: 3, dirt: 4, desert: 5 };
const styleOf = (pitch) => (pitch.ads === 'cloth' ? 4 : pitch.ads ? 0 : STYLE[pitch.id] ?? 0);      // pitch.ads (a career ground, arena.js): 'cloth' hangs painted cloth whatever the pitch is, 'led' · 'town' · 'nation' are light walls
const SHEET = { cloth: 'ads_cloth', led: 'ads_led', town: 'ads_town', nation: 'ads_nation' };      // whose firms: the career sheets are one 1024×256 picture each, one per match
const RIBBON = { y0: 0.1, y1: 0.86, z: 0.192 };       // fence.glb: 4 × 1 m board, front face at local z 0.18 (index.kit.json bbox)
const TICK_W = 1024, TICK_H = 64, TICK_LEN = 12.2;    // canvas px; metres of ribbon one canvas covers (64 px ≈ 0.76 m)
export const LED_MODES = ['chase', 'strobe', 'gold', 'pulse', 'wave', 'ticker', 'flick'];
const M = { chase: 0, strobe: 1, gold: 2, pulse: 3, wave: 4, ticker: 5, flick: 6 };

const VERT = /* glsl */`
attribute vec4 aB;
varying vec4 vB;
varying float vFog;
void main() {
  vB = aB;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vFog = -mv.z;
  gl_Position = projectionMatrix * mv;
}`;

const FRAG = /* glsl */`
uniform float uT, uStyle, uDay, uDir, uHz, uBoth, uSide;
uniform vec3 uC0, uC1, uChaseC, uPulseC;
uniform vec4 uKa, uKb;            // chase strobe gold pulse · wave ticker flick tickerBgMix
uniform sampler2D uTick, uAds;
uniform float uHas;
uniform vec3 fogColor;
uniform float fogNear, fogFar;
varying vec4 vB;                  // s (m along the ring), v (0 bottom … 1 top), world x, board coordinate (1 = one 6 m board)
varying float vFog;
float hh(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
// one 6 m sponsor board of the printed sheet (2 x 4 boards, assets/tex/stands/ads_*.webp): rgb = print, a = ink (0.5 ground, 1 letters)
vec4 adBoard(float board, float fx, float v, vec4 grad) {
  float k = mod(board, 8.0), cx = mod(k, 2.0), ry = floor(k * 0.5);
  vec2 uv = vec2((cx + clamp(fx, 0.003, 0.997)) * 0.5, (ry + clamp(1.0 - v, 0.02, 0.98)) * 0.25);
  return textureGrad(uAds, uv, grad.xy, grad.zw);
}
void main() {
  float s = vB.x, v = vB.y, xw = vB.z, st = uStyle;
  float camp = floor(uT / 9.0), ph = fract(uT / 9.0);
  float pn = floor(vB.w), lx = vB.w - pn;
  float wipe = smoothstep(0.9, 1.0, ph) * 1.05, c2 = camp + step(lx, wipe);          // wipe to the next sponsor over the last 0.9 s
  vec4 gr = vec4(dFdx(vB.w) * 0.5, -dFdx(v) * 0.25, dFdy(vB.w) * 0.5, -dFdy(v) * 0.25);
  vec4 ad = mix(vec4(0.03, 0.045, 0.08, 0.5), adBoard(pn * 3.0 + c2 * 5.0, lx, v, gr), uHas);
  float A = st > 4.5 || (st > 1.5 && st < 2.5) ? ad.r : ad.a;                            // cut and gilded letters: the sheet holds the ink alone
  float ink = smoothstep(0.62, 0.9, A), seam = smoothstep(0.0, 0.012, lx) * smoothstep(1.0, 0.988, lx);
  float px = max(fwidth(s), fwidth(v) * 0.76);                                          // metres per screen pixel: fine structure fades before it can shimmer
  vec3 col;
  float lm = 1.0;
  if (st < 0.5) {                                                                      // LED wall
    float dots = 0.55 + 0.75 * smoothstep(0.5, 0.18, length(fract(vec2(s * 40.0, v * 30.0)) - 0.5));
    lm = mix(dots, 0.93, smoothstep(0.004, 0.012, px));
    float sh = fract(s * 0.021 - uT * 0.17 + v * 0.02);
    col = min(ad.rgb * (1.06 + 0.4 * smoothstep(0.94, 0.97, sh) * smoothstep(1.0, 0.97, sh)), vec3(1.02)) * lm;
    col = mix(col, vec3(0.75, 0.9, 1.0), 0.8 * smoothstep(0.03, 0.0, abs(lx - wipe)) * step(0.9, ph));
  } else if (st < 1.5) {                                                               // moon: light film in front of a dark plate
    float g = dot(ad.rgb, vec3(0.35, 0.5, 0.15));
    lm = mix(0.86 + 0.14 * sin(v * 120.0 + uT * 7.0), 0.93, smoothstep(0.003, 0.01, px));
    col = (mix(ad.rgb, vec3(0.25, 0.85, 1.0) * (0.12 + g), 0.55) + vec3(0.3, 0.9, 1.0) * 0.10 * smoothstep(0.08, 0.0, min(v, 1.0 - v))) * lm;
  } else if (st < 2.5) {                                                               // volcano: letters cut in basalt, embers behind them
    float n = hh(floor(vec2(s * 9.0, v * 7.0))) * 0.35 + hh(floor(vec2(s * 23.0, v * 17.0))) * 0.2;
    float heat = 0.75 + 0.25 * sin(uT * 2.0 + s * 0.7 + n * 5.0);
    col = mix(vec3(0.045, 0.036, 0.04) * (0.8 + n), mix(vec3(1.0, 0.2, 0.03), vec3(1.0, 0.62, 0.16), clamp(v * 0.9 + n * 0.4, 0.0, 1.0)) * heat * 1.15, ink);
    col += vec3(0.5, 0.09, 0.01) * smoothstep(0.55, 0.8, A) * (1.0 - ink) * heat;
  } else if (st < 3.5) {                                                               // palace: lit paper in a wooden frame
    col = ad.rgb * vec3(1.0, 0.95, 0.85) * (0.78 + 0.3 * sin(v * 3.1416));
  } else if (st < 4.5) {                                                               // market: painted cloth, a slack weave
    float fold = sin(s * 5.2 + sin(s * 1.7) * 2.0) * 0.5 + 0.5;
    lm = mix(0.9 + 0.1 * sin(s * 190.0) * sin(v * 150.0), 0.95, smoothstep(0.002, 0.008, px));
    col = ad.rgb * (0.70 + 0.16 * fold + 0.10 * v) * lm;
  } else {                                                                             // desert: gilded letters on deep blue glaze, sandstone edge
    float n = hh(floor(vec2(s * 6.0, v * 5.0))) * 0.10 + hh(floor(vec2(s * 31.0, v * 23.0))) * 0.06;
    float shine = 0.85 + 0.4 * pow(0.5 + 0.5 * sin(s * 1.4 - uT * 0.9), 6.0), edge = smoothstep(0.10, 0.07, min(v, 1.0 - v));
    col = mix(vec3(0.03, 0.12, 0.22) * (0.8 + 2.2 * n), vec3(0.62, 0.42, 0.2) * (0.8 + n), edge);
    col = mix(col, vec3(1.0, 0.72, 0.25) * shine, ink);
  }
  col *= mix(0.25, 1.0, seam) * uDay;
  // celebration layers
  float soft = st > 2.5 && st < 4.5 ? 0.75 : 1.0;
  float band = fract((uDir == 0.0 ? -abs(xw) : uDir * xw) / 5.0 - uT * 2.4);
  vec3 cc = mix(uChaseC, xw * uSide < 0.0 ? uC0 : uC1, uBoth);
  vec3 chase = cc * (0.18 + 0.66 * smoothstep(0.0, 0.12, band) * smoothstep(0.6, 0.3, band));
  col = mix(col, chase * soft, uKa.x);
  float sp = step(0.5, fract(uT * uHz + step(0.0, xw * uSide) * 0.5));
  col = mix(col, mix(uC0, uC1, sp) * 1.2 * soft, uKa.y);
  vec3 gold = vec3(1.0, 0.7, 0.2) * (0.8 + 0.5 * pow(0.5 + 0.5 * sin(s * 2.6 - uT * 4.0), 4.0));
  col = mix(col, gold * soft, uKa.z);
  // ultimate / special pulse: the element hue normalised (no clip to white), a ripple running round the ring and chevrons, on
  // the LED pixels; peak ≈ 0.95 with the dot gain, 10 % of the ad still showing through (V6)
  float pu = 0.5 + 0.5 * sin(uT * 7.5 - s * 0.32);
  vec3 pc = uPulseC / max(max(uPulseC.r, max(uPulseC.g, uPulseC.b)), 1e-3);
  pc = clamp(mix(vec3(dot(pc, vec3(0.3333))), pc, 1.25), 0.0, 1.0);
  float chev = 0.62 + 0.38 * step(0.5, fract(s * 0.6 - abs(v - 0.5) * 0.9 - uT * 2.6));
  col = mix(col, pc * (0.22 + 0.58 * pu * pu) * chev * lm * soft, uKa.w * 0.9);
  col = mix(col, mix(uC0, uC1, 0.5 + 0.5 * sin(s * 0.45 - uT * 3.0)) * soft, uKb.x);
  if (uKb.y > 0.001) {
    float ta = texture2D(uTick, vec2((s - uT * 3.5) / ${TICK_LEN.toFixed(1)}, v)).a;
    float cup = step(1.5, uKb.w);                                // cup day: navy letters on gold
    vec3 bgT = mix(mix(vec3(0.03, 0.04, 0.07), uChaseC * 0.35, min(uKb.w, 1.0)), gold * 0.8, cup);
    vec3 tc = mix(bgT, mix(vec3(0.92, 0.88, 0.74), vec3(0.02, 0.05, 0.14), cup), ta);              // below the bloom threshold
    if (st < 0.5) tc *= lm;
    col = mix(col, tc * soft, uKb.y);
  }
  col = mix(col, vec3(0.9), uKb.z * step(0.5, fract(uT * 6.0)));
  col = mix(col, fogColor, smoothstep(fogNear, fogFar, vFog));
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}`;

/** fence world matrices → ribbon geometry (one quad per tile, s = metres along the ring in reading order from the pitch) */
function ribbonGeometry(fences, extra) {
  const n = fences.length + extra.length;
  const pos = new Float32Array(n * 12), b = new Float32Array(n * 16), idx = new Uint16Array(n * 6);
  const v = new THREE.Vector3();
  // ring = goal lines ±L and the board line ±(W + 0.5) (P6: from BALANCE.field — 44 × 28 gave 22 · 14.5 · 44 · 73 · 117)
  const L = BALANCE.field.halfLength, Wb = BALANCE.field.halfWidth + 0.5;
  let gate = 1e9, endZ = 0;                               // the goal mouth and the far edge of the end tiles
  for (const m of fences) { const e = m.elements; if (Math.abs(e[14]) > Math.abs(e[12]) * 0.6) continue; const hw = 2 * Math.hypot(e[0], e[1], e[2]); gate = Math.min(gate, Math.abs(e[14]) - hw); endZ = Math.max(endZ, Math.abs(e[14]) + hw); }
  const endW = Math.max(1, endZ - gate);
  const ringS = (x, z, side) => {
    // far side (z<0) → right end → near side → left end, so text reads left-to-right seen from the pitch
    if (side === 0) return x + L;
    if (side === 1) return 2 * L + (z + Wb);
    if (side === 2) return 2 * L + 2 * Wb + (L - x);
    return 4 * L + 2 * Wb + (Wb - z);
  };
  for (let i = 0; i < extra.length; i++) {               // second level: 4 m strips on the front of an upper tier (stands.js anchors.led)
    const q = extra[i], j = fences.length + i, o = [0, 0, 0];
    [[-2, 0], [2, 0], [2, 1], [-2, 1]].forEach(([dx, dv], k) => {
      q.frame.pos(q.x + dx, q.y - 0.38 + dv * 0.76, q.z, o);
      pos.set(o, (j * 4 + k) * 3);
      b.set([q.x + dx + 200, dv, o[0], (q.x + dx) / 6 + 40 + (q.off || 0)], (j * 4 + k) * 4);
    });
    idx.set([j * 4, j * 4 + 1, j * 4 + 2, j * 4, j * 4 + 2, j * 4 + 3], j * 6);
  }
  for (let i = 0; i < fences.length; i++) {
    const m = fences[i], e = m.elements;
    const cx = e[12], cz = e[14];
    const side = Math.abs(cz) > Math.abs(cx) * 0.6 ? (cz < 0 ? 0 : 2) : (cx > 0 ? 1 : 3);
    const corners = [[-2, RIBBON.y0], [2, RIBBON.y0], [2, RIBBON.y1], [-2, RIBBON.y1]];
    for (let k = 0; k < 4; k++) {
      v.set(corners[k][0], corners[k][1], RIBBON.z).applyMatrix4(m);
      pos.set([v.x, v.y, v.z], (i * 4 + k) * 3);
      // whole 6 m boards: 8 on a long side, 2 on each piece beside a goal (whose tiles are a little short, so the boards are too)
      const seg = side & 1 ? (cz * (side === 1 ? 1 : -1) < 0 ? 2 - (Math.abs(v.z) - gate) / endW * 2 : 2 + (Math.abs(v.z) - gate) / endW * 2) : (side === 0 ? v.x + L : L - v.x) / 6;
      b.set([ringS(v.x, v.z, side), k < 2 ? 0 : 1, v.x, seg + [0, 8, 12, 20][side]], (i * 4 + k) * 4);
    }
    // face the pitch: local +Z is the pitch side, so (0,1,2) (0,2,3) is front-facing for the quad above
    idx.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3], i * 6);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aB', new THREE.BufferAttribute(b, 4));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  g.computeBoundingSphere();
  return g;
}

/** the letters of a sponsor sheet alone (its alpha) in one channel: a quarter of the memory */
async function inkTexture(assets, sheet) {
  const img = await assets.image(sheet);
  if (!img || typeof document === 'undefined') return null;
  const cv = document.createElement('canvas'), w = cv.width = img.width, h = cv.height = img.height, g = cv.getContext('2d', { willReadFrequently: true });
  g.drawImage(img, 0, 0);
  const src = g.getImageData(0, 0, w, h).data, ink = new Uint8Array(w * h);
  for (let i = 0; i < ink.length; i++) ink[i] = src[i * 4 + 3];
  const t = new THREE.DataTexture(ink, w, h, THREE.RedFormat);
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}

/**
 * buildBoards({ fences: Matrix4[], pitch, night }) → Boards | null
 * Boards = { mesh, tiles, setTeams(c0, c1), mode(name, sec, color, dir), off(name?), setTicker(text, color) → bool, update(realT, dt), info(), dispose() }
 *   led: a light wall · hold(text | null): what it says when nobody else speaks (gold) · words(text) → text: another wording for the ticker · say(text, sec, team −1|0|1)
 *   mode: sec > 0 holds then fades · sec < 0 holds until off(name). color: THREE.Color (chase · pulse · ticker background) or null.
 */
export function buildBoards({ fences, pitch, night = false, extra = [], assets = null }) {
  if (!fences || !fences.length) return null;
  const geo = ribbonGeometry(fences, extra);
  let cnv = null, g2 = null;
  if (typeof document !== 'undefined') {
    cnv = document.createElement('canvas');
    cnv.width = TICK_W; cnv.height = TICK_H;
    g2 = cnv.getContext('2d');
  }
  const tick = cnv ? new THREE.CanvasTexture(cnv) : new THREE.DataTexture(new Uint8Array(4), 1, 1);
  tick.wrapS = THREE.RepeatWrapping;
  tick.generateMipmaps = false;
  tick.minFilter = THREE.LinearFilter;
  tick.magFilter = THREE.LinearFilter;
  tick.needsUpdate = true;
  const uniforms = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
    uT: { value: 0 }, uStyle: { value: styleOf(pitch) }, uDay: { value: night === 'dusk' ? 0.92 : night || pitch.look.sky.stars ? 1.0 : 0.82 }, uDir: { value: 0 }, uHz: { value: 2.5 }, uBoth: { value: 0 }, uSide: { value: 1 },
    uC0: { value: new THREE.Color('#2F62C8') }, uC1: { value: new THREE.Color('#C83A32') }, uChaseC: { value: new THREE.Color(1, 1, 1) }, uPulseC: { value: new THREE.Color(1, 1, 1) },
    uKa: { value: new THREE.Vector4() }, uKb: { value: new THREE.Vector4() }, uTick: { value: null }, uAds: { value: null }, uHas: { value: 0 },
  }]);
  uniforms.uTick.value = tick;
  const blank = new THREE.DataTexture(new Uint8Array([10, 14, 24, 128]), 1, 1);
  blank.needsUpdate = true;
  uniforms.uAds.value = blank;
  const sheet = 'tex/stands/' + (SHEET[pitch.ads] || (styleOf(pitch) > 2 ? 'ads_cloth' : 'ads_led')) + '.webp';
  const letters = uniforms.uStyle.value === 2 || uniforms.uStyle.value === 5;
  const ready = assets && assets.has && assets.has(sheet) !== false
    ? (letters ? inkTexture(assets, sheet) : loadTexture(sheet, { srgb: true, mips: true, aniso: 4 })).then((t) => { if (t) { uniforms.uAds.value = t; uniforms.uHas.value = 1; } }, () => {}) : Promise.resolve();
  const mat = new THREE.ShaderMaterial({
    uniforms, vertexShader: VERT, fragmentShader: FRAG, fog: true, toneMapped: false,
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'stage:ledRibbon';
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  mesh.renderOrder = 1;
  const k = new Float32Array(7), until = new Float32Array(7).fill(-1);
  let realT = 0, font = 'sans-serif', held = null, drawn = '', tint = 0;
  if (typeof document !== 'undefined' && document.body && typeof getComputedStyle === 'function') {
    try { font = getComputedStyle(document.body).fontFamily || font; } catch { /* keep */ }
  }
  function draw(text) {
    if (!g2) return false;
    g2.clearRect(0, 0, TICK_W, TICK_H);
    const str = drawn = String(text || '');
    let px = 46;
    g2.font = 'bold ' + px + 'px ' + font;
    const w = g2.measureText(str).width;
    if (w > TICK_W - 40) { px = Math.max(20, Math.floor(px * (TICK_W - 40) / w)); g2.font = 'bold ' + px + 'px ' + font; }
    g2.textBaseline = 'middle';
    g2.textAlign = 'center';
    g2.lineWidth = 6;
    g2.strokeStyle = 'rgba(0,0,0,0.9)';
    g2.fillStyle = '#FFFFFF';
    // short messages repeat across the canvas (whole copies, so the wrap stays seamless) — the ribbon never shows long gaps
    const tw = g2.measureText(str).width + px * 1.6;
    const copies = Math.max(1, Math.min(6, Math.floor(TICK_W / Math.max(1, tw))));
    for (let c = 0; c < copies; c++) {
      const x = (c + 0.5) * (TICK_W / copies);
      g2.strokeText(str, x, TICK_H / 2 + 2);
      g2.fillText(str, x, TICK_H / 2 + 2);
    }
    tick.needsUpdate = true;
    return true;
  }
  const api = {
    mesh, tiles: fences.length, ready, led: styleOf(pitch) === 0, words: null,
    get now() { return realT; },
    /** something is shown over the boards, or about to be */
    get busy() { for (let i = 0; i < 7; i++) if (realT < until[i] || k[i] > 0.02) return true; return false; },
    hold(text) { held = text || null; },
    say(text, sec, team = -1) { if (draw(text)) api.mode('ticker', sec, team < 0 ? null : team ? uniforms.uC1.value : uniforms.uC0.value); },
    /** side: +1 paints team 0's colour on the −x half, −1 on the +x half (director passes −crowd.homeSign: team 0's section end) */
    setTeams(c0, c1, side = 1) { if (c0) uniforms.uC0.value.copy(c0); if (c1) uniforms.uC1.value.copy(c1); uniforms.uSide.value = side < 0 ? -1 : 1; },
    mode(name, sec, color = null, dir = 0) {
      const i = M[name];
      if (i === undefined) return;
      until[i] = sec < 0 ? 1e9 : realT + sec;
      if (name === 'chase') { if (color) uniforms.uChaseC.value.copy(color); uniforms.uBoth.value = color ? 0 : 1; uniforms.uDir.value = dir; }
      else if (name === 'pulse' && color) uniforms.uPulseC.value.copy(color);
      else if (name === 'ticker') { tint = color ? 1 : 0; if (color) uniforms.uChaseC.value.copy(color); }
      else if (name === 'strobe') uniforms.uHz.value = Math.min(3, dir || 2.5);   // R13: ≤ 3 Hz
    },
    off(name) { if (name === undefined) until.fill(-1); else if (M[name] !== undefined) until[M[name]] = -1; },
    /** redraw the ticker canvas (event time only). → false without a canvas */
    setTicker(text) { return draw(api.words ? api.words(String(text || '')) : text); },
    update(t, dt) {
      realT = t;
      uniforms.uT.value = t;
      const talk = realT < until[5];
      if (held && !talk && drawn !== held && k[5] < 0.02) draw(held);
      const mine = held !== null && drawn === held;             // the ribbon shows the day's own line
      for (let i = 0; i < 7; i++) {
        const on = realT < until[i] || (held !== null && (i === 2 || (i === 5 && mine))) ? 1 : 0;
        k[i] += (on - k[i]) * Math.min(1, dt * (on ? 9 : 3.5));
        if (k[i] < 1e-3) k[i] = 0;
      }
      // strobe and ticker win over the slower layers when they overlap
      const step = held === null ? 1 : 1 - Math.max(k[0], k[1], k[3], k[4]), line = mine ? k[5] * step : k[5];      // the day's gold steps back for a celebration
      uniforms.uKa.value.set(k[0], k[1], k[2] * (1 - line) * step, k[3]);
      uniforms.uKb.value.set(k[4], line, k[6], mine ? 2 : tint);
    },
    info() { return { tiles: fences.length, modes: k.reduce((n, x) => n + (x > 0.01 ? 1 : 0), 0) }; },
    dispose() { geo.dispose(); mat.dispose(); tick.dispose(); blank.dispose(); },
  };
  return api;
}
