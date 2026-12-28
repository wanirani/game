// src/gfx/stage/weather.js — 날씨 입자 (pitch.look.weather · 17.1절 weatherScale). 담당 gfx-stage.
//# allFunctionsCalledOnLoad
// 입자 하나 = 점 하나. 자리는 셰이더가 시간으로 계산해 상자 안을 감아 돈다 — 프레임마다 CPU 일이 없다.
// 세계 시간(frame.worldDt)으로 흐르므로 시간 정지 · 히트스톱에 함께 멈춘다. 모래바람(gust)이 불면 빨라지고 짙어진다.
// fix-stadium V3 · V9: 공보다 크게 보이는 입자가 없다 — 화면 크기 상한(maxPx, 720p 기준 px, 해상도에 비례), 카메라 앞 near~far m 은
// 서서히 사라지고, 경기 높이(2.4 m 아래)의 입자는 옅어진다. 꽃잎은 원이 아니라 돌고 뒤집히는 꽃잎 모양(shape 1)이다.

import * as THREE from '../three.js';
import { col, hdr, seeded } from './util.js';

/** 종류별 모양. count 는 weatherScale 1 일 때, vel 은 m/s, size 는 m */
export const WEATHER = Object.freeze({
  clear: null,
  vacuum: null,
  dusty: { count: 380, color: '#D9B985', alpha: 0.35, size: 0.09, vel: [0.6, 0.05, 0.2], sway: 0.25, box: [56, 6, 36] },
  sea_breeze: { count: 220, color: '#FFFFFF', alpha: 0.4, size: 0.06, vel: [1.2, 0.1, 0.4], sway: 0.3, box: [56, 7, 36] },
  snow: { count: 1500, color: '#FFFFFF', alpha: 0.75, size: 0.07, vel: [0.25, -1.1, 0.1], sway: 0.5, box: [60, 16, 40], maxPx: 5, near: [5, 11], band: 0.45 },
  embers: { count: 420, color: '#FF7A2A', alpha: 0.9, size: 0.08, vel: [0.1, 1.2, 0.05], sway: 0.6, box: [60, 12, 40], glow: 3.0 },
  petals: { count: 320, color: '#FFB7C9', alpha: 0.95, size: 0.17, vel: [0.5, -0.55, 0.15], sway: 0.9, box: [56, 12, 36], maxPx: 14, near: [3.5, 8], band: 0.7, shape: 1 },
  heat_haze: { count: 260, color: '#F4DDA4', alpha: 0.3, size: 0.07, vel: [0.4, 0.15, 0.1], sway: 0.35, box: [56, 5, 36] },
  motes: { count: 160, color: '#D8DEEE', alpha: 0.55, size: 0.06, vel: [0.08, 0.03, 0.05], sway: 0.5, box: [56, 6, 36] },   // moon dust (stage show, no gravity)
});

/** 도전 모드의 큰 구장: 라운드가 고르는 날씨 (venues.js stageOf 의 air). 보이기만 하고 경기는 그대로다 */
export const AIR = Object.freeze({
  petals: { ...WEATHER.petals, count: 160 },
  motes: WEATHER.motes,
  leaves: { ...WEATHER.petals, count: 160, color: '#D98A3A', color2: '#B5562B', shape: 2 },
  snow: { ...WEATHER.snow, count: 750 },
  drizzle: { count: 700, color: '#C9D8F0', alpha: 0.35, size: 0.05, vel: [0.3, -7, 0.1], sway: 0.05, box: [60, 14, 40], maxPx: 3, near: [5, 11] },
});

const VERT = /* glsl */ `
attribute vec4 aSeed;
uniform float uTime, uSize, uScale, uSway, uMaxPx, uBand;
uniform vec2 uNear;
uniform vec3 uVel, uBox, uCenter, uGust;
varying float vAlpha, vKind;       // vKind: which of the two colours
varying vec3 vRot;                 // petal: cos, sin of the spin, flip (edge-on 0.2 … face-on 1)
#include <fog_pars_vertex>
void main() {
  vec3 v = uVel + uGust;
  vec3 p = fract(aSeed.xyz + (v * uTime) / uBox) - 0.5;
  p *= uBox;
  float ph = aSeed.w * 6.2831;
  p.x += sin(uTime * 1.3 + ph) * uSway;
  p.z += cos(uTime * 1.1 + ph * 1.7) * uSway;
  vec3 world = uCenter + p;
  world.y = p.y + uBox.y * 0.5 + 0.05;
  vec4 mvPosition = viewMatrix * vec4(world, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  float px = uSize * uScale / max(0.5, -mvPosition.z) * (0.6 + aSeed.w * 0.8);
  gl_PointSize = min(px, uMaxPx * uScale / 989.0);        // 989 = uScale at 720p / fov 40
  vec3 q = abs(p / uBox) * 2.0;
  vAlpha = 1.0 - smoothstep(0.75, 1.0, max(q.x, max(q.y, q.z)));
  vAlpha *= smoothstep(uNear.x, uNear.y, -mvPosition.z);   // nothing drifts across the lens
  vAlpha *= mix(uBand, 1.0, smoothstep(1.2, 2.6, world.y)); // softer where the ball and players are
  float sp = uTime * (1.2 + aSeed.y * 2.4) + ph * 3.0;
  vRot = vec3(cos(sp), sin(sp), 0.2 + 0.8 * abs(cos(uTime * (1.6 + aSeed.x * 2.2) + ph)));
  vKind = step(0.5, fract(aSeed.w * 7.0));
  #include <fog_vertex>
}`;

const FRAG = /* glsl */ `
uniform vec3 uColor, uColor2;
uniform float uAlpha, uShape;
varying float vAlpha, vKind;
varying vec3 vRot;
#include <fog_pars_fragment>
void main() {
  vec2 c = gl_PointCoord - 0.5;
  if (uShape > 0.5) {
    // petal: a spinning teardrop with a notched tip, foreshortened by its flip; deeper at the base, pale at the tip
    vec2 r = vec2(vRot.x * c.x - vRot.y * c.y, vRot.y * c.x + vRot.x * c.y);
    r.x /= max(vRot.z, 0.2);
    float w = 0.17 + 0.13 * smoothstep(-0.45, 0.2, r.y);
    float e = length(vec2(r.x / w, (r.y + 0.03) / 0.44));
    float notch = smoothstep(0.06, 0.02, abs(r.x)) * smoothstep(0.26, 0.36, r.y);
    float a = smoothstep(1.0, 0.82, e) * (1.0 - notch);
    if (a < 0.02) discard;
    vec3 hue = mix(uColor, uColor2, vKind);
    vec3 pc = mix(hue * 0.82, mix(hue, vec3(1.0), uShape > 1.5 ? 0.1 : 0.55), smoothstep(-0.4, 0.35, r.y)) * (0.75 + 0.25 * vRot.z);
    gl_FragColor = vec4(pc, uAlpha * vAlpha * a);
  } else {
  float d = dot(c, c);
  if (d > 0.25) discard;
  gl_FragColor = vec4(uColor, uAlpha * vAlpha * smoothstep(0.25, 0.05, d));
  }
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;

/** buildWeather(look, quality, air) → { points|null, update(worldDt, center, gust), setViewport(h, fovDeg), setScale(k), gust(k, sec, dx, dz), tint(Color|null, k) }
 *  gust(): a show gust on world time (snow squall, ember storm) on top of the hazard gust. tint(): lerp the colour (volcano ash fall). */
export function buildWeather(look, quality, air = null) {
  const def = AIR[air] || WEATHER[look.weather];
  if (!def) return { points: null, update() {}, setViewport() {}, setScale() {}, gust() {}, tint() {} };
  const max = def.count;
  const rnd = seeded('weather:' + (AIR[air] ? air : look.weather));
  const seeds = new Float32Array(max * 4);
  for (let i = 0; i < seeds.length; i++) seeds[i] = rnd();
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(max * 3), 3));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 4));
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
  const uniforms = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
    uTime: { value: 0 }, uSize: { value: def.size }, uScale: { value: 600 }, uSway: { value: def.sway },
    uMaxPx: { value: def.maxPx || 7 }, uBand: { value: def.band ?? 0.85 }, uShape: { value: def.shape || 0 },
    uNear: { value: new THREE.Vector2().fromArray(def.near || [2.5, 6]) },
    uVel: { value: new THREE.Vector3().fromArray(def.vel) }, uBox: { value: new THREE.Vector3().fromArray(def.box) },
    uCenter: { value: new THREE.Vector3() }, uGust: { value: new THREE.Vector3() },
    uColor: { value: def.glow ? hdr(def.color, def.glow) : col(def.color) }, uColor2: { value: col(def.color2 || def.color) }, uAlpha: { value: def.alpha },
  }]);
  const mat = new THREE.ShaderMaterial({
    uniforms, vertexShader: VERT, fragmentShader: FRAG, fog: true, transparent: true, depthWrite: false,
    blending: def.glow ? THREE.AdditiveBlending : THREE.NormalBlending, toneMapped: !def.glow,
  });
  const points = new THREE.Points(geo, mat);
  points.name = 'weather';
  points.frustumCulled = false;
  points.renderOrder = 5;
  let scale = quality.weatherScale ?? 1;
  geo.setDrawRange(0, Math.round(max * scale));
  if (!def.color2) uniforms.uColor2.value = uniforms.uColor.value;      // one colour: tint() moves both
  const base = uniforms.uColor.value.clone();
  const sg = { k: 0, t: 0, sec: 0, dx: 1, dz: 0.3 };            // show gust: peak k, age, length, direction
  return {
    points,
    /** center: 카메라가 보는 점. gust = { k: 0…1, dx, dz } | null */
    update(worldDt, center, gust) {
      uniforms.uTime.value += worldDt || 0;
      uniforms.uCenter.value.set(center.x, 0, center.z);
      let k = gust ? gust.k : 0, dx = gust ? gust.dx : 0, dz = gust ? gust.dz : 0;
      if (sg.sec > 0) {
        sg.t += worldDt || 0;
        const e = sg.k * Math.max(0, Math.min(1, sg.t / 0.4, (sg.sec - sg.t) / 0.8));
        if (e > k) { k = e; dx = sg.dx; dz = sg.dz; }
        if (sg.t >= sg.sec) sg.sec = 0;
      }
      uniforms.uGust.value.set(dx * 14 * k, 0, dz * 14 * k);
      uniforms.uAlpha.value = def.alpha * (1 + k * 1.2);
      geo.setDrawRange(0, Math.round(max * Math.min(1, scale * (1 + k))));
    },
    gust(k, sec, dx = 1, dz = 0.3) { sg.k = k; sg.t = 0; sg.sec = sec; const l = Math.hypot(dx, dz) || 1; sg.dx = dx / l; sg.dz = dz / l; },
    tint(c, k) { uniforms.uColor.value.copy(base); if (c && k > 0) uniforms.uColor.value.lerp(c, Math.min(1, k)); },
    setViewport(heightPx, fovDeg) { uniforms.uScale.value = heightPx / (2 * Math.tan((fovDeg * Math.PI) / 360)); },
    setScale(k) { scale = k; geo.setDrawRange(0, Math.round(max * scale)); },
  };
}
