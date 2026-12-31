// src/gfx/stage/sky.js — 하늘 돔과 바다 (ARCHITECTURE 12.2 · 13.5절, STADIUM_SPEC 5.3). 담당 gfx-stage.
//# allFunctionsCalledOnLoad
// Dome follows the camera, no fog. Every pitch gets the same uniforms (one program): dark, gold, lightning bolts,
// shooting stars, eruption glow, aurora surge and the Fable sky band (tex/sky/<id>.webp; 1x1 dummy when absent).

import * as THREE from '../three.js';
import { loadTexture } from '../gltf.js';
import { col, hdr, whiteDot } from './util.js';

const SKY_RADIUS = 360;

const SKY_VERT = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = normalize(position);
  vec4 p = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * p;
  gl_Position.z = gl_Position.w * 0.99999;
}`;

// uFx = (dark, gold, auroraK, erupt) · uBolt[i] = (az, el, age, seed) · uStar[i] = (az0, el0, az1, el1), uStarT = ages
// uBandP = (on, horizonV, sunOn, night). Angles: az = atan(x, -z) (0 = far side −Z), el = asin(y).
const SKY_FRAG = /* glsl */ `
uniform vec3 uTop, uHorizon, uBottom, uSunDir, uSunColor, uCloudColor, uAurora0, uAurora1;
uniform float uTime, uStars, uClouds, uAurora, uAsh, uNight;
uniform vec4 uFx, uBolt[2], uStar[2], uAurT, uBandP;
uniform vec2 uStarT, uErupt;
uniform vec4 uFog;                    // the live fog colour and how much of it lies on the horizon
uniform sampler2D uBand;
varying vec3 vDir;

float hash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float hash2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash2(i), hash2(i + vec2(1.0, 0.0)), u.x), mix(hash2(i + vec2(0.0, 1.0)), hash2(i + vec2(1.0, 1.0)), u.x), u.y);
}
float fbm(vec2 p) { float v = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { v += a * noise(p); p *= 2.03; a *= 0.5; } return v; }
float segD(vec2 p, vec2 a, vec2 b) { vec2 pa = p - a, ba = b - a; return length(pa - ba * clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0.0, 1.0)); }

void main() {
  vec3 d = normalize(vDir);
  float h = d.y, az = atan(d.x, -d.z), el = asin(clamp(h, -1.0, 1.0));
  float dk = 1.0 - uFx.x, g = uFx.y;
  vec3 top = mix(uTop, vec3(0.042, 0.013, 0.0024), g), hor = mix(uHorizon, vec3(1.0, 0.43, 0.05), g * 0.8);
  vec3 c = h > 0.0 ? mix(hor, top, pow(clamp(h, 0.0, 1.0), 0.55)) : mix(hor, uBottom, pow(clamp(-h * 3.0, 0.0, 1.0), 0.6));
  float sd = max(dot(d, normalize(uSunDir)), 0.0), sun = dk * uBandP.z;
  c += uSunColor * (pow(sd, 8.0) * 0.12 + pow(sd, 64.0) * 0.35) * (1.0 - uNight * 0.7) * sun;
  c += uSunColor * smoothstep(0.9993, 0.99965, sd) * 6.0 * sun;
  float ba = 0.0;
  if (uBandP.x > 0.0) {
    float m = step(1.5708, abs(az));
    vec2 uv = vec2(mix(az, sign(az) * 3.14159 - az, m) / 3.14159 + 0.5, uBandP.y + el / 1.3456);
    vec4 b = texture2D(uBand, uv);
    ba = b.a * mix(1.0, 0.6, m) * smoothstep(1.0, 0.82, uv.y) * smoothstep(-0.1, -0.052, el);
    vec3 bc = mix(b.rgb, hor, 0.35 * (1.0 - smoothstep(0.0, 0.22, abs(el))));   // horizon haze so the picture sits in the fog
    c = mix(c, bc * mix(1.0, 0.25, uBandP.w) * mix(vec3(1.0), vec3(1.0, 0.7, 0.4), g * 0.5), ba);
  }
  if (uStars > 0.0 && h > 0.0) {
    vec3 cell = floor(d * 260.0);
    float s = hash(cell);
    float tw = 0.6 + 0.4 * sin(uTime * 2.0 + s * 40.0);
    c += vec3(step(0.9975, s) * tw * uStars * smoothstep(0.0, 0.25, h)) * 1.6 * (1.0 - step(0.5, ba));
  }
  if (uAurora > 0.0 && h > 0.05) {
    float band = sin(d.x * 6.0 + uTime * 0.15 + sin(d.z * 4.0 + uTime * 0.1) * 1.5);
    float a = smoothstep(0.1, 0.35, h) * smoothstep(0.75, 0.35, h) * (0.5 + 0.5 * band);
    float curtain = fbm(vec2(d.x * 8.0 + uTime * 0.05, h * 3.0));
    c += mix(mix(uAurora0, uAurora1, smoothstep(0.2, 0.6, h)), uAurT.rgb, uAurT.w) * a * curtain * uAurora * uFx.z * 1.4;
  }
  if (uClouds > 0.0 && h > 0.0) {
    vec2 uv = d.xz / (h + 0.12) * 1.4 + vec2(uTime * (uAsh > 0.5 ? 0.03 : 0.006), uTime * 0.002);
    float n = fbm(uv);
    float cov = smoothstep(1.0 - uClouds * 0.9, 1.05 - uClouds * 0.55, n) * smoothstep(0.0, 0.18, h) * (1.0 - ba);
    vec3 cc = uAsh > 0.5 ? mix(vec3(0.05, 0.03, 0.03), uCloudColor * (1.0 + uFx.w), smoothstep(0.55, 0.0, h) * 0.8) : uCloudColor * (0.85 + 0.3 * n);
    c = mix(c, cc, cov * (uAsh > 0.5 ? 0.9 : 0.8) * mix(1.0, 0.4, uFx.x));
  }
  if (uFx.w > 0.0) {
    float da = az - uErupt.x;
    c += vec3(1.0, 0.33, 0.08) * uFx.w * 2.5 * exp(-da * da * 40.0) * exp(-abs(el - uErupt.y) * 5.0) * smoothstep(-0.02, 0.06, el);
  }
  c *= 1.0 - 0.75 * uFx.x;
  c = mix(c, uFog.rgb, uFog.w * mix(1.0, 0.85, uFx.x) * (1.0 - smoothstep(0.0, 0.1, el)));   // the open ground ends in the fog colour: without this the horizon was a hard cream band
  for (int i = 0; i < 2; i++) {
    vec4 B = uBolt[i];
    if (B.z >= 0.0 && B.z < 0.45) {
      float on = B.z < 0.08 ? 1.0 : B.z < 0.13 ? 0.0 : step(0.5, fract(B.z * 17.0 + B.w)) * (1.0 - (B.z - 0.13) / 0.32);
      float bot = max(B.y - 0.3, 0.02), tp = B.y + 0.35, u = clamp((el - bot) / (tp - bot), 0.0, 1.0);
      float off = 0.035 * sin(u * 23.0 + B.w * 7.0) + 0.018 * sin(u * 57.0 + B.w * 13.0) + 0.008 * sin(u * 131.0 + B.w * 3.0);
      float w = abs(az - B.x - off) * cos(el) + step(tp, el) + step(el, bot);
      c += (vec3(0.8, 0.85, 1.0) * 6.0 * smoothstep(0.006, 0.0, w) + vec3(0.45, 0.5, 0.8) * exp(-w * 40.0) * 0.8 + vec3(0.12, 0.13, 0.2) * smoothstep(-0.05, 0.3, h)) * on;
    }
    float st = uStarT[i];
    if (st >= 0.0 && st < 0.6) {
      float k = st / 0.6;
      vec2 hd = mix(uStar[i].xy, uStar[i].zw, k), tl = mix(uStar[i].xy, uStar[i].zw, max(k - 0.25, 0.0)), p = vec2(az, el);
      float along = clamp(dot(p - tl, hd - tl) / max(dot(hd - tl, hd - tl), 1e-6), 0.0, 1.0);
      c += vec3(0.9, 0.95, 1.0) * 3.0 * smoothstep(0.004, 0.0, segD(p, tl, hd)) * along * sin(3.14159 * k);
    }
  }
  gl_FragColor = vec4(c, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

let dummy = null;
/** 1x1 transparent texture bound when the Fable band is absent (same program either way, R9) */
function dummyTex() {
  if (!dummy) { dummy = new THREE.DataTexture(new Uint8Array(4), 1, 1); dummy.needsUpdate = true; }
  return dummy;
}

function skyUniforms(sky, night, band) {
  const s = sky.sun || { dir: [0, 1, 0], color: '#ffffff', intensity: 2 };
  const aur = sky.aurora;
  const v = (x, y, z, w) => ({ value: new THREE.Vector4(x, y, z, w) });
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
    uFx: v(0, 0, 1, 0),
    uFog: v(0, 0, 0, 0),
    uBolt: { value: [new THREE.Vector4(0, 0, -1, 0), new THREE.Vector4(0, 0, -1, 0)] },
    uStar: { value: [new THREE.Vector4(), new THREE.Vector4()] },
    uStarT: { value: new THREE.Vector2(-1, -1) },
    uErupt: { value: new THREE.Vector2() },
    uAurT: v(1, 1, 1, 0),
    uBand: { value: dummyTex() },
    uBandP: v(0, band && band.horizonV != null ? band.horizonV : 0.32, band && band.sun === false ? 0 : 1, night ? 1 : 0),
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

const OPEN = ['grass', 'dirt'];      // grounds that run out into a bare plain where no stand closes the view
/** 조명을 켠 저녁의 하늘: 관중석 뒤가 도시의 불빛으로 옅게 푸르다 */
const LIT = { top: '#0B1436', horizon: '#2C4384', bottom: '#141C38', clouds: 0 };
/** 노을 경기의 하늘 (컵케이크 리그부터): 별도 하늘 그림의 띠도 없다 */
const DUSK = { top: '#2B3A6B', horizon: '#F2A25C', bottom: '#5A4A5E', clouds: 0.5 };
/** buildSky(look, night) → { mesh, uniforms, update(camera, t), loadBand(pitchId) → Promise<bool> } */
export function buildSky(look, night = false) {
  const dusk = night === 'dusk';
  const sky = !night || look.sky.stars ? look.sky : dusk ? { ...look.sky, ...DUSK } : night === 'lit' ? { ...nightSky(look.sky), ...LIT } : nightSky(look.sky);
  const uniforms = skyUniforms(sky, night && !dusk, look.skyBand);
  const mat = new THREE.ShaderMaterial({
    uniforms, vertexShader: SKY_VERT, fragmentShader: SKY_FRAG,
    side: THREE.BackSide, depthWrite: false, depthTest: true, fog: false,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(SKY_RADIUS, 40, 20), mat);
  mesh.name = 'sky';
  uniforms.uFog.value.w = look.ground && OPEN.includes(look.ground.type) ? 0.92 : 0;
  mesh.frustumCulled = false;
  mesh.renderOrder = 0.6;   // after everything solid (0) and the stands (0.5): the sky shader is the dearest full-screen one and only the pixels left over pay for it
  return {
    mesh, uniforms,
    update(camera, t) {
      mesh.position.copy(camera.position);
      uniforms.uTime.value = t;
      const fog = uniforms.uFog.value, on = fog.w > 0;
      let scene = mesh.parent;
      while (on && scene && !scene.fog) scene = scene.parent;
      if (on && scene) { const c = scene.fog.color; fog.x = c.r; fog.y = c.g; fog.z = c.b; }
    },
    /** Fable band reader: loadTexture skips the request when the manifest lists the file as absent */
    async loadBand(id) {
      const tex = await loadTexture('tex/sky/' + id + '.webp', { srgb: true, flipY: true, aniso: 1 });
      if (!tex) return false;
      uniforms.uBand.value = tex;
      uniforms.uBandP.value.x = 1;
      return true;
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

// Crests travel shoreward at 1.6 m/s (wavelength 11.2 m = 7 s), whiten near the shore and run up the sand
// as a foam sheet (sea plane starts 2.6 m up the beach; dry pixels are discarded). uSet > 1 = big wave set.
const SEA_FRAG = /* glsl */ `
uniform vec3 uDeep, uShallow, uFoam, uSky, uSunDir, uSunColor;
uniform float uTime, uShore, uSet;
varying vec3 vWorld;
#include <fog_pars_fragment>
float hash2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash2(i), hash2(i + vec2(1.0, 0.0)), u.x), mix(hash2(i + vec2(0.0, 1.0)), hash2(i + vec2(1.0, 1.0)), u.x), u.y);
}
void main() {
  float dist = uShore - vWorld.z;
  vec2 p = vWorld.xz * 0.15 + vec2(uTime * 0.05, uTime * 0.03);
  float n = noise(p) * 0.6 + noise(p * 2.7 - uTime * 0.04) * 0.4;
  float a = fract(uTime / 7.0), run = -2.4 * sin(3.14159 * min(a * 1.6, 1.0)) * min(uSet, 1.3);
  if (dist < 0.0 && dist < run + n * 0.5) discard;
  vec3 c = mix(uShallow, uDeep, smoothstep(0.0, 18.0, dist));
  c = mix(c, uSky, 0.18 + 0.12 * n);
  vec3 vdir = normalize(cameraPosition - vWorld);
  vec3 nrm = normalize(vec3((n - 0.5) * 0.35, 1.0, (noise(p.yx * 1.7) - 0.5) * 0.35));
  vec3 hv = normalize(vdir + normalize(uSunDir));
  c += uSunColor * min(pow(max(dot(nrm, hv), 0.0), 400.0) * 1.6, 1.1);   // D10: glitter path, no blob
  float w = fract((dist + uTime * 1.6) / 11.2);
  float crest = smoothstep(0.8, 0.96, w) * smoothstep(1.0, 0.97, w) * smoothstep(34.0, 18.0, dist) * (0.3 + 0.7 * smoothstep(7.0, 0.5, dist));
  float foam = smoothstep(1.4, 0.0, dist) + crest * uSet * (0.55 + 0.9 * n) + smoothstep(0.92, 1.0, sin(dist * 1.6 - uTime * 1.8 + n * 3.0)) * smoothstep(6.0, 0.5, dist) * 0.3;
  c = mix(c, uFoam, clamp(foam, 0.0, 1.0) * 0.85);
  if (dist < 0.0) c = mix(uFoam, uShallow, 0.25 + 0.3 * n) * (0.8 + 0.25 * smoothstep(run + 0.8, run, dist));
  gl_FragColor = vec4(c, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  // V12: the sea keeps its colour to the horizon — scene fog starts later, ends far beyond fogFar and never fully covers it
  // (with the plain fog the far sea went to a flat peach/white band in the full-time wide shot and the rocks floated in it)
  #ifdef USE_FOG
    gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, smoothstep(fogNear * 1.5, fogFar * 2.6, vFogDepth) * 0.72);
  #endif
}`;

/** 해변의 바다: 물가 z = shoreZ 에서 −Z 로. → { group, uniforms, update(t) } */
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
    uSet: { value: 1 },
  }]);
  const mat = new THREE.ShaderMaterial({ uniforms, vertexShader: SEA_VERT, fragmentShader: SEA_FRAG, fog: true });
  const depth = 420, up = 2.6;
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(900, depth + up).rotateX(-Math.PI / 2), mat);
  sea.position.set(0, -0.015, shoreZ + up - (depth + up) / 2);
  sea.name = 'sea';
  const wetMat = new THREE.MeshStandardMaterial({ map: whiteDot(), color: col(look.ground.outer).multiplyScalar(0.72), roughness: 0.55 });
  const wet = new THREE.Mesh(new THREE.PlaneGeometry(900, 5).rotateX(-Math.PI / 2), wetMat);
  wet.position.set(0, -0.03, shoreZ + 2.4);
  wet.receiveShadow = true;
  wet.name = 'wetSand';
  const group = new THREE.Group();
  group.name = 'seaGroup';
  group.add(sea, wet);
  return { group, uniforms, update(t) { uniforms.uTime.value = t; } };
}
