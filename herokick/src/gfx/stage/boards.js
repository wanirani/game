// src/gfx/stage/boards.js — LED ribbon on the pitch-side fence tiles (STADIUM_SPEC 5.4). Owner gfx-stage (stadium show, lazy).
// One mesh, 2 tris per fence tile (34 tiles → 68 tris), 1 draw call, 1 program, every pitch.
// Content is procedural in the fragment shader (original abstract ad blocks, no logos or words), with celebration layers
// mixed on top by weights the director sets: chase · strobe (≤ 3 Hz) · gold · pulse · wave · ticker · flicker.
// The ticker is a 1024×64 canvas redrawn only when its text changes (event time, never per frame).
// Per-theme look: LED pixels (grass/ice/beach), moon holo, volcano runes, palace lantern paper, dirt painted cloth, desert gold glyphs.
// Clock: realT (so it keeps moving during cut-ins). No per-frame allocation.

import * as THREE from '../three.js';
import { BALANCE } from '../../data/index.js';

const STYLE = { grass: 0, ice: 0, beach: 0, moon: 1, volcano: 2, palace: 3, dirt: 4, desert: 5 };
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
uniform sampler2D uTick;
uniform vec3 fogColor;
uniform float fogNear, fogFar;
varying vec4 vB;                  // s (m along the ring), v (0 bottom … 1 top), world x, world z
varying float vFog;
float hh(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
vec3 hsv(float h, float s, float v) { vec3 k = clamp(abs(fract(h + vec3(0.0, 2.0, 1.0) / 3.0) * 6.0 - 3.0) - 1.0, 0.0, 1.0); return v * mix(vec3(1.0), k, s); }
vec3 palette(float i, float st) {
  float h = hh(vec2(i, 3.1));
  if (st < 0.5) return hsv(h, 0.78, 0.92);
  if (st < 1.5) return hsv(0.48 + 0.28 * h, 0.62, 0.9);
  if (st < 3.5) { float k = floor(h * 4.0); return k < 1.0 ? vec3(0.78, 0.12, 0.1) : k < 2.0 ? vec3(0.95, 0.68, 0.18) : k < 3.0 ? vec3(0.12, 0.5, 0.36) : vec3(0.14, 0.2, 0.5); }
  if (st < 4.5) { float k = floor(h * 4.0); return k < 1.0 ? vec3(0.72, 0.5, 0.2) : k < 2.0 ? vec3(0.2, 0.24, 0.44) : k < 3.0 ? vec3(0.62, 0.2, 0.16) : vec3(0.86, 0.8, 0.64); }
  return hsv(0.08 + 0.06 * h, 0.55, 0.85);
}
// one 4 m ad panel: original abstract designs (stripes · badge + bars · chevrons · wave · mosaic)
vec3 adPanel(float id, vec2 p, float st) {
  vec3 bg = palette(id * 7.0, st), fg = palette(id * 7.0 + 2.0, st), ac = st > 2.5 && st < 3.5 ? vec3(0.98, 0.93, 0.8) : vec3(0.96);
  float d = floor(fract(id * 13.7) * 5.0);
  if (d < 1.0) return mix(bg, fg, step(0.5, fract((p.x + p.y * 0.7) * 1.6 - uT * 0.22)));
  if (d < 2.0) {
    float r = length(p - vec2(0.6, 0.5));
    vec3 c = mix(bg, fg, step(r, 0.34));
    c = mix(c, ac, step(r, 0.2) * step(0.12, r));
    float l1 = 1.3 + 3.2 * fract(id * 5.3);
    c = mix(c, ac, step(1.15, p.x) * step(p.x, l1) * step(0.44, p.y) * step(p.y, 0.68));
    return mix(c, fg, step(1.15, p.x) * step(p.x, l1 * 0.7) * step(0.26, p.y) * step(p.y, 0.34));
  }
  if (d < 3.0) return mix(bg, fg, step(0.55, fract(p.x * 1.1 - abs(p.y - 0.5) * 1.3 - uT * 0.5)));
  if (d < 4.0) { float w = 0.5 + 0.2 * sin(p.x * 2.1 + uT * 0.7); return mix(mix(bg, fg, step(p.y, w)), ac, step(abs(p.y - w), 0.035)); }
  vec2 cl = floor(p * vec2(1.6, 3.0));
  float k = hh(cl + id);
  float tw = 0.85 + 0.15 * sin(uT * 1.3 + k * 9.0);
  return (k < 0.45 ? bg : k < 0.85 ? fg : ac) * tw;
}
// glyph strip (volcano runes / desert gold glyphs): stroke marks in 0.5 m cells
float glyph(vec2 q) {
  vec2 c = floor(q), f = fract(q) - 0.5;
  float a = hh(c), b = hh(c + 7.3), m = 0.0;
  m = max(m, step(abs(f.x - (a - 0.5) * 0.4), 0.05) * step(abs(f.y), 0.34));
  m = max(m, step(abs(f.y - (b - 0.5) * 0.5), 0.05) * step(abs(f.x), 0.28) * step(0.35, b));
  m = max(m, step(abs(f.x + f.y * (a > 0.5 ? 1.0 : -1.0)), 0.05) * step(length(f), 0.36) * step(0.6, a));
  m = max(m, (step(abs(length(f) - 0.22), 0.045)) * step(0.75, b));
  return m;
}
void main() {
  float s = vB.x, v = vB.y, xw = vB.z, st = uStyle;
  float camp = floor(uT / 9.0), ph = fract(uT / 9.0);
  float lx = fract(s / 4.0), pi = floor(s / 4.0);
  float c2 = camp + step(lx, smoothstep(0.9, 1.0, ph) * 1.05);   // wipe to the next campaign over the last 0.9 s
  vec2 p = vec2(lx * 5.3, v);
  vec3 col;
  float emi = 0.82;
  if (st > 1.5 && st < 2.5) {
    float g = glyph(vec2(s * 1.6 - uT * 0.15, v * 1.25 + 0.1));
    col = mix(vec3(0.05, 0.03, 0.03), vec3(1.0, 0.36, 0.08) * (0.75 + 0.25 * sin(uT * 2.0 + s * 0.7)), g);
  } else if (st > 4.5) {
    float g = glyph(vec2(s * 1.6 + 40.0, v * 1.25 + 0.1));
    col = mix(vec3(0.58, 0.42, 0.24), vec3(1.0, 0.78, 0.3) * (0.85 + 0.15 * sin(uT * 1.5 + s)), g);
    emi = 0.62;
  } else {
    col = adPanel(hh(vec2(pi, c2)), p, st);
  }
  // LED pixel structure, kept by every celebration layer (V6: the ultimate pulse used to wipe it into a flat white band)
  vec2 gq = fract(vec2(s * 34.0, v * 26.0)) - 0.5;
  float lm = st < 0.5 ? 0.5 + 0.7 * smoothstep(0.5, 0.2, length(gq)) : 0.78 + 0.22 * step(0.3, fract(s * 12.0)) * step(0.25, fract(v * 9.0));
  if (st < 0.5) { col *= lm; }
  else if (st < 1.5) { col = mix(col, vec3(0.35, 0.95, 1.0) * dot(col, vec3(0.33)), 0.45) * (0.8 + 0.2 * sin(v * 140.0 + uT * 7.0)); }
  else if (st > 2.5 && st < 3.5) { col = mix(vec3(0.97, 0.9, 0.74), col, 0.82) * (0.8 + 0.28 * sin(v * 3.1416)); emi = 0.72; }
  else if (st > 3.5 && st < 4.5) { col *= 0.86 + 0.14 * sin(s * 190.0) * sin(v * 150.0); emi = 0.55; }
  col *= emi * uDay;
  // celebration layers
  float soft = st > 2.5 && st < 4.5 ? 0.75 : 1.0;
  float band = fract((uDir == 0.0 ? -abs(xw) : uDir * xw) / 5.0 - uT * 2.4);
  vec3 cc = mix(uChaseC, xw * uSide < 0.0 ? uC0 : uC1, uBoth);
  vec3 chase = cc * (0.25 + 1.6 * smoothstep(0.0, 0.12, band) * smoothstep(0.6, 0.3, band));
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
    vec3 bgT = mix(vec3(0.03, 0.04, 0.07), uChaseC * 0.35, uKb.w);
    vec3 tc = mix(bgT, vec3(1.25, 1.18, 0.95), ta);
    if (st < 0.5) { vec2 g = fract(vec2(s * 34.0, v * 26.0)) - 0.5; tc *= 0.55 + 0.65 * smoothstep(0.5, 0.2, length(g)); }
    col = mix(col, tc * soft, uKb.y);
  }
  col = mix(col, vec3(1.3), uKb.z * step(0.5, fract(uT * 6.0)));
  col = mix(col, fogColor, smoothstep(fogNear, fogFar, vFog));
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}`;

/** fence world matrices → ribbon geometry (one quad per tile, s = metres along the ring in reading order from the pitch) */
function ribbonGeometry(fences) {
  const n = fences.length;
  const pos = new Float32Array(n * 12), b = new Float32Array(n * 16), idx = new Uint16Array(n * 6);
  const v = new THREE.Vector3();
  // ring = goal lines ±L and the board line ±(W + 0.5) (P6: from BALANCE.field — 44 × 28 gave 22 · 14.5 · 44 · 73 · 117)
  const L = BALANCE.field.halfLength, Wb = BALANCE.field.halfWidth + 0.5;
  const ringS = (x, z, side) => {
    // far side (z<0) → right end → near side → left end, so text reads left-to-right seen from the pitch
    if (side === 0) return x + L;
    if (side === 1) return 2 * L + (z + Wb);
    if (side === 2) return 2 * L + 2 * Wb + (L - x);
    return 4 * L + 2 * Wb + (Wb - z);
  };
  for (let i = 0; i < n; i++) {
    const m = fences[i], e = m.elements;
    const cx = e[12], cz = e[14];
    const side = Math.abs(cz) > Math.abs(cx) * 0.6 ? (cz < 0 ? 0 : 2) : (cx > 0 ? 1 : 3);
    const corners = [[-2, RIBBON.y0], [2, RIBBON.y0], [2, RIBBON.y1], [-2, RIBBON.y1]];
    for (let k = 0; k < 4; k++) {
      v.set(corners[k][0], corners[k][1], RIBBON.z).applyMatrix4(m);
      pos.set([v.x, v.y, v.z], (i * 4 + k) * 3);
      b.set([ringS(v.x, v.z, side), k < 2 ? 0 : 1, v.x, v.z], (i * 4 + k) * 4);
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

/**
 * buildBoards({ fences: Matrix4[], pitch, night }) → Boards | null
 * Boards = { mesh, tiles, setTeams(c0, c1), mode(name, sec, color, dir), off(name?), setTicker(text, color) → bool, update(realT, dt), info(), dispose() }
 *   mode: sec > 0 holds then fades · sec < 0 holds until off(name). color: THREE.Color (chase · pulse · ticker background) or null.
 */
export function buildBoards({ fences, pitch, night = false }) {
  if (!fences || !fences.length) return null;
  const geo = ribbonGeometry(fences);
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
    uT: { value: 0 }, uStyle: { value: STYLE[pitch.id] ?? 0 }, uDay: { value: night || pitch.look.sky.stars ? 1.0 : 0.82 }, uDir: { value: 0 }, uHz: { value: 2.5 }, uBoth: { value: 0 }, uSide: { value: 1 },
    uC0: { value: new THREE.Color('#2F62C8') }, uC1: { value: new THREE.Color('#C83A32') }, uChaseC: { value: new THREE.Color(1, 1, 1) }, uPulseC: { value: new THREE.Color(1, 1, 1) },
    uKa: { value: new THREE.Vector4() }, uKb: { value: new THREE.Vector4() }, uTick: { value: null },
  }]);
  uniforms.uTick.value = tick;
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
  let realT = 0, font = 'sans-serif';
  if (typeof document !== 'undefined' && document.body && typeof getComputedStyle === 'function') {
    try { font = getComputedStyle(document.body).fontFamily || font; } catch { /* keep */ }
  }
  const api = {
    mesh, tiles: fences.length,
    /** side: +1 paints team 0's colour on the −x half, −1 on the +x half (director passes −crowd.homeSign: team 0's section end) */
    setTeams(c0, c1, side = 1) { if (c0) uniforms.uC0.value.copy(c0); if (c1) uniforms.uC1.value.copy(c1); uniforms.uSide.value = side < 0 ? -1 : 1; },
    mode(name, sec, color = null, dir = 0) {
      const i = M[name];
      if (i === undefined) return;
      until[i] = sec < 0 ? 1e9 : realT + sec;
      if (name === 'chase') { if (color) uniforms.uChaseC.value.copy(color); uniforms.uBoth.value = color ? 0 : 1; uniforms.uDir.value = dir; }
      else if (name === 'pulse' && color) uniforms.uPulseC.value.copy(color);
      else if (name === 'ticker') { uniforms.uKb.value.w = color ? 1 : 0; if (color) uniforms.uChaseC.value.copy(color); }
      else if (name === 'strobe') uniforms.uHz.value = Math.min(3, dir || 2.5);   // R13: ≤ 3 Hz
    },
    off(name) { if (name === undefined) until.fill(-1); else if (M[name] !== undefined) until[M[name]] = -1; },
    /** redraw the ticker canvas (event time only). → false without a canvas */
    setTicker(text) {
      if (!g2) return false;
      g2.clearRect(0, 0, TICK_W, TICK_H);
      const str = String(text || '');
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
    },
    update(t, dt) {
      realT = t;
      uniforms.uT.value = t;
      for (let i = 0; i < 7; i++) {
        const on = realT < until[i] ? 1 : 0;
        k[i] += (on - k[i]) * Math.min(1, dt * (on ? 9 : 3.5));
        if (k[i] < 1e-3) k[i] = 0;
      }
      // strobe and ticker win over the slower layers when they overlap
      uniforms.uKa.value.set(k[0], k[1], k[2] * (1 - k[5]), k[3]);
      uniforms.uKb.value.set(k[4], k[5], k[6], uniforms.uKb.value.w);
    },
    info() { return { tiles: fences.length, modes: k.reduce((n, x) => n + (x > 0.01 ? 1 : 0), 0) }; },
    dispose() { geo.dispose(); mat.dispose(); tick.dispose(); },
  };
  return api;
}
