// src/gfx/stage/sky.js — 하늘 돔(그러데이션 · 해 · 구름 · 별 · 오로라 · 화산재) 과 바다 (ARCHITECTURE 12.2 · 13.5절). 담당 gfx-stage.
// 돔은 카메라를 따라다니고 안개를 받지 않는다. 해 원반은 HDR 이라 블룸에 걸린다.

import * as THREE from '../three.js';
import { col, hdr } from './util.js';

const SKY_RADIUS = 360;

const SKY_VERT = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = normalize(position);
  vec4 p = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * p;
  gl_Position.z = gl_Position.w * 0.99999;
}`;

const SKY_FRAG = /* glsl */ `
uniform vec3 uTop, uHorizon, uBottom, uSunDir, uSunColor, uCloudColor, uAurora0, uAurora1;
uniform float uTime, uStars, uClouds, uAurora, uAsh, uNight;
varying vec3 vDir;

float hash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float hash2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash2(i), hash2(i + vec2(1.0, 0.0)), u.x), mix(hash2(i + vec2(0.0, 1.0)), hash2(i + vec2(1.0, 1.0)), u.x), u.y);
}
float fbm(vec2 p) { float v = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { v += a * noise(p); p *= 2.03; a *= 0.5; } return v; }

void main() {
  vec3 d = normalize(vDir);
  float h = d.y;
  vec3 c = h > 0.0 ? mix(uHorizon, uTop, pow(clamp(h, 0.0, 1.0), 0.55)) : mix(uHorizon, uBottom, pow(clamp(-h * 3.0, 0.0, 1.0), 0.6));
  float sd = max(dot(d, normalize(uSunDir)), 0.0);
  c += uSunColor * (pow(sd, 8.0) * 0.12 + pow(sd, 64.0) * 0.35) * (1.0 - uNight * 0.7);
  c += uSunColor * smoothstep(0.9993, 0.99965, sd) * 6.0;
  if (uStars > 0.0 && h > 0.0) {
    vec3 cell = floor(d * 260.0);
    float s = hash(cell);
    float tw = 0.6 + 0.4 * sin(uTime * 2.0 + s * 40.0);
    c += vec3(step(0.9975, s) * tw * uStars * smoothstep(0.0, 0.25, h)) * 1.6;
  }
  if (uAurora > 0.0 && h > 0.05) {
    float band = sin(d.x * 6.0 + uTime * 0.15 + sin(d.z * 4.0 + uTime * 0.1) * 1.5);
    float a = smoothstep(0.1, 0.35, h) * smoothstep(0.75, 0.35, h) * (0.5 + 0.5 * band);
    float curtain = fbm(vec2(d.x * 8.0 + uTime * 0.05, h * 3.0));
    c += mix(uAurora0, uAurora1, smoothstep(0.2, 0.6, h)) * a * curtain * uAurora * 1.4;
  }
  if (uClouds > 0.0 && h > 0.0) {
    vec2 uv = d.xz / (h + 0.12) * 1.4 + vec2(uTime * 0.006, uTime * 0.002);
    float n = fbm(uv);
    float cov = smoothstep(1.0 - uClouds * 0.9, 1.05 - uClouds * 0.55, n) * smoothstep(0.0, 0.18, h);
    vec3 cc = uAsh > 0.5 ? mix(vec3(0.05, 0.03, 0.03), uCloudColor, smoothstep(0.55, 0.0, h) * 0.8) : uCloudColor * (0.85 + 0.3 * n);
    c = mix(c, cc, cov * (uAsh > 0.5 ? 0.9 : 0.8));
  }
  gl_FragColor = vec4(c, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

function skyUniforms(sky, night) {
  const s = sky.sun || { dir: [0, 1, 0], color: '#ffffff', intensity: 2 };
  const aur = sky.aurora;
  return {
    uTop: { value: col(sky.top) },
    uHorizon: { value: col(sky.horizon) },
    uBottom: { value: col(sky.bottom) },
    uSunDir: { value: new THREE.Vector3().fromArray(s.dir).normalize() },
    uSunColor: { value: col(s.color).multiplyScalar(Math.min(1.4, (s.intensity || 2) / 2.4)) },
    uCloudColor: { value: sky.ashClouds ? hdr('#FF6A2A', 0.9) : col('#FFFFFF').lerp(col(sky.horizon), 0.25) },
    uAurora0: { value: col(aur ? aur.colors[0] : '#4FFFB0') },
    uAurora1: { value: col(aur ? aur.colors[1] : '#7A6BFF') },
    uTime: { value: 0 },
    uStars: { value: sky.stars ? 1 : 0 },
    uClouds: { value: sky.clouds || 0 },
    uAurora: { value: aur ? aur.intensity : 0 },
    uAsh: { value: sky.ashClouds ? 1 : 0 },
    uNight: { value: night ? 1 : 0 },
  };
}

/** 밤 보기(stagelab 의 night): 하늘을 어둡게 식히고 별을 켠다 — 순수 함수, 새 sky 객체 */
export function nightSky(sky) {
  const dark = (hex, k, tint) => '#' + col(hex).lerp(col(tint), 0.6).multiplyScalar(k).getHexString();
  return {
    ...sky,
    top: dark(sky.top, 0.12, '#0A1030'),
    horizon: dark(sky.horizon, 0.22, '#1A2450'),
    bottom: dark(sky.bottom, 0.2, '#141A30'),
    sun: { ...sky.sun, color: '#BFD3FF', intensity: 1.2 },
    stars: true,
    clouds: (sky.clouds || 0) * 0.5,
  };
}

/** buildSky(look, night) → { mesh, uniforms, update(camera, t), dispose } */
export function buildSky(look, night = false) {
  const sky = night && !look.sky.stars ? nightSky(look.sky) : look.sky;
  const uniforms = skyUniforms(sky, night);
  const mat = new THREE.ShaderMaterial({
    uniforms, vertexShader: SKY_VERT, fragmentShader: SKY_FRAG,
    side: THREE.BackSide, depthWrite: false, depthTest: true, fog: false,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(SKY_RADIUS, 40, 20), mat);
  mesh.name = 'sky';
  mesh.frustumCulled = false;
  mesh.renderOrder = -10;
  return {
    mesh, uniforms,
    update(camera, t) {
      mesh.position.copy(camera.position);
      uniforms.uTime.value = t;
    },
  };
}

// ── 바다 (beach) ─────────────────────────────────────────────────────────────

const SEA_VERT = /* glsl */ `
varying vec3 vWorld;
#include <fog_pars_vertex>
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorld = wp.xyz;
  vec4 mvPosition = viewMatrix * wp;
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;

const SEA_FRAG = /* glsl */ `
uniform vec3 uDeep, uShallow, uFoam, uSky, uSunDir, uSunColor;
uniform float uTime, uShore;
varying vec3 vWorld;
#include <fog_pars_fragment>
float hash2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash2(i), hash2(i + vec2(1.0, 0.0)), u.x), mix(hash2(i + vec2(0.0, 1.0)), hash2(i + vec2(1.0, 1.0)), u.x), u.y);
}
void main() {
  float dist = uShore - vWorld.z;                                   // metres from the shore out to sea
  vec2 p = vWorld.xz * 0.15 + vec2(uTime * 0.05, uTime * 0.03);
  float n = noise(p) * 0.6 + noise(p * 2.7 - uTime * 0.04) * 0.4;
  vec3 c = mix(uShallow, uDeep, smoothstep(0.0, 18.0, dist));
  c = mix(c, uSky, 0.18 + 0.12 * n);
  vec3 vdir = normalize(cameraPosition - vWorld);
  vec3 nrm = normalize(vec3((n - 0.5) * 0.35, 1.0, (noise(p.yx * 1.7) - 0.5) * 0.35));
  vec3 hv = normalize(vdir + normalize(uSunDir));
  c += uSunColor * pow(max(dot(nrm, hv), 0.0), 90.0) * 2.5;
  float wave = sin(dist * 1.6 - uTime * 1.8 + n * 3.0);
  float foam = smoothstep(1.4, 0.0, dist) + smoothstep(0.92, 1.0, wave) * smoothstep(6.0, 0.5, dist) * 0.6;
  c = mix(c, uFoam, clamp(foam, 0.0, 1.0) * 0.8);
  gl_FragColor = vec4(c, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;

/** 해변의 바다: 물가 z = shoreZ 에서 −Z 로. → { group, update(t) } */
export function buildSea(look, shoreZ = -23) {
  // 계약과 다름: 13.5절은 바다를 "+Z 밖" 이라 하지만 layouts.json 의 배 · 등대 · 바위가 모두 −Z 에 있어 바다를 −Z 에 둔다
  const sun = look.sky.sun;
  const uniforms = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
    uDeep: { value: col('#0F4F8C') },
    uShallow: { value: col('#2FA3C7') },
    uFoam: { value: col('#F4FBFF') },
    uSky: { value: col(look.sky.horizon) },
    uSunDir: { value: new THREE.Vector3().fromArray(sun.dir).normalize() },
    uSunColor: { value: col(sun.color) },
    uTime: { value: 0 },
    uShore: { value: shoreZ },
  }]);
  const mat = new THREE.ShaderMaterial({ uniforms, vertexShader: SEA_VERT, fragmentShader: SEA_FRAG, fog: true });
  const depth = 420;
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(900, depth).rotateX(-Math.PI / 2), mat);
  sea.position.set(0, -0.015, shoreZ - depth / 2);
  sea.name = 'sea';
  const wetMat = new THREE.MeshStandardMaterial({ color: col(look.ground.outer).multiplyScalar(0.72), roughness: 0.55 });
  const wet = new THREE.Mesh(new THREE.PlaneGeometry(900, 5).rotateX(-Math.PI / 2), wetMat);
  wet.position.set(0, -0.03, shoreZ + 2.4);
  wet.receiveShadow = true;
  wet.name = 'wetSand';
  const group = new THREE.Group();
  group.name = 'seaGroup';
  group.add(sea, wet);
  return { group, update(t) { uniforms.uTime.value = t; } };
}
