// src/gfx/stage/hazards.js — 해저드의 붙박이 모습 (ARCHITECTURE 12.2 · 13.5 · 20.11절). 담당 gfx-stage.
//# allFunctionsCalledOnLoad
// 석등(bumper) · 분출구(vent) · 밀물의 물결과 젖은 띠(tide) · 모래바람의 세기(gust). 운석 예고 원은 gfx-fx 의 몫이다.
// 상태(match.hazards)만 보고 모습을 맞추므로 resync 뒤에도 같다. 사건은 순간 번쩍임(석등 맞음)에만 쓴다.

import * as THREE from '../three.js';
import { flatMat } from '../flat.js';
import { BALANCE } from '../../data/index.js';
import { loadGLB } from '../gltf.js';
import { hdr, col } from './util.js';
import { shapeGeometry, palette } from './shapes.js';
import { resolveName, EMISSIVE_BOOST } from './props.js';

const F = BALANCE.field;
const VENT_IDLE_GLOW = 0.9;          // 쉬는 분출구는 은은하게 — 예고 · 분출 때만 밝힌다

const WATER_VERT = /* glsl */ `
varying vec2 vUv;
varying vec3 vWorld;
#include <fog_pars_vertex>
void main() {
  vUv = uv;
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorld = wp.xyz;
  vec4 mvPosition = viewMatrix * wp;
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;

const WATER_FRAG = /* glsl */ `
uniform float uTime, uReach, uWet, uWarn;
uniform vec3 uWater, uFoam, uWetColor;
varying vec2 vUv;
varying vec3 vWorld;
#include <fog_pars_fragment>
void main() {
  float y = vUv.y;                                     // 0 = far touchline, 1 = inner edge of the band
  float edge = uReach + sin(vWorld.x * 0.7 + uTime * 2.0) * 0.03 + sin(vWorld.x * 1.9 - uTime * 3.1) * 0.015;
  float water = 1.0 - smoothstep(edge - 0.04, edge, y);
  float foam = smoothstep(edge - 0.07, edge - 0.01, y) * water;
  float warn = uWarn * (1.0 - smoothstep(0.0, 0.12, y)) * (0.5 + 0.5 * sin(uTime * 6.0));
  vec3 c = mix(uWater, uFoam, foam);
  float a = water * 0.78 + foam * 0.2;
  float wet = uWet * (1.0 - smoothstep(0.85, 1.0, y));
  vec3 outc = mix(uWetColor, c, a);
  float outa = max(a, wet * 0.75);
  outc = mix(outc, uFoam, warn * 0.6);
  outa = max(outa, warn * 0.5);
  if (outa < 0.01) discard;
  gl_FragColor = vec4(outc, outa);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;

function buildTide(hz, look) {
  const zMin = hz.zone.zMin, zMax = hz.zone.zMax;
  const depth = zMax - zMin, len = F.halfLength * 2;
  const uniforms = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
    uTime: { value: 0 }, uReach: { value: 0 }, uWet: { value: 0 }, uWarn: { value: 0 },
    uWater: { value: col('#3FA9D6') }, uFoam: { value: col('#F4FBFF') }, uWetColor: { value: col(look.ground.colors[1]).multiplyScalar(0.3) },   // 비춘 모래보다 눈에 띄게 어둡게 (이 판은 조명을 받지 않는다)
  }]);
  const mat = new THREE.ShaderMaterial({ uniforms, vertexShader: WATER_VERT, fragmentShader: WATER_FRAG, transparent: true, depthWrite: false, fog: true });
  const geo = new THREE.PlaneGeometry(len, depth).rotateX(-Math.PI / 2);
  // uv.y: 0 = zMin (먼 쪽 터치라인) → 1 = zMax. rotateX(−π/2) 뒤 PlaneGeometry 의 v=1 이 −Z 이므로 뒤집는다
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i));
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(0, 0.022, (zMin + zMax) / 2);
  mesh.renderOrder = 3;
  mesh.name = 'tide';
  mesh.visible = false;
  mesh.userData.prewarm = true;     // 첫 밀물에 셰이더를 짜느라 멈칫하지 않게 stage.js 가 미리 짠다
  let wetTo = zMin;   // surfaceAt: the band is wet from zMin up to here (zMin = dry)
  return {
    object: mesh,
    /** 1 when (x, z) is in water or wet sand right now (STADIUM_SPEC 7.5) */
    wetAt(x, z) { return z >= zMin && z <= wetTo && Math.abs(x) <= len * 0.5 ? 1 : 0; },
    sync(h, t) {
      uniforms.uTime.value = t;
      const span = Math.max(1, (h.t || 0) + (h.next || 0));
      const k = (h.t || 0) / span;
      let reach = 0, wet = 0, warn = 0;
      if (h.stage === 'warn') warn = 1;
      else if (h.stage === 'active') reach = Math.sin(Math.PI * Math.min(1, k)) * 1.02;
      else if (h.stage === 'after') wet = 1 - k;
      uniforms.uReach.value = reach;
      uniforms.uWet.value = Math.max(0, wet);
      uniforms.uWarn.value = warn;
      mesh.visible = h.stage !== 'off' && (reach > 0.001 || wet > 0.001 || warn > 0);
      wetTo = reach > 0.05 ? zMin + depth * Math.min(1, reach) : wet > 0.05 ? zMax : zMin;
    },
  };
}

async function placeModels(id, catalog, positions, scale, fallbackShape, fallbackSize, look, boost = EMISSIVE_BOOST) {
  const entry = catalog.get(id);
  const out = [];
  for (const p of positions) {
    const holder = new THREE.Group();
    holder.position.set(p.x, p.y || 0, p.z);
    holder.rotation.y = p.ry || 0;
    const glb = entry ? await loadGLB(entry.path) : null;
    const mats = [];
    if (glb) {
      glb.scene.scale.setScalar(scale);
      glb.scene.traverse((o) => {
        if (!o.isMesh) return;
        o.castShadow = true; o.receiveShadow = true;
        if (!o.material || !o.material.emissive) return;
        o.material = o.material.clone();
        const e = o.material.emissive;
        if (e.r + e.g + e.b > 0.01) o.material.emissiveIntensity = boost;
        mats.push(o.material);
      });
      holder.add(glb.scene);
    } else {
      const geo = shapeGeometry(fallbackShape, palette(look));
      const s = fallbackSize;
      const body = new THREE.Mesh(geo.body, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, emissive: new THREE.Color(0, 0, 0) }));
      body.scale.set(s[0], s[1], s[2]);
      body.castShadow = true;
      holder.add(body);
      mats.push(body.material);
      if (geo.glow) {
        const glow = new THREE.Mesh(geo.glow, new THREE.MeshStandardMaterial({ vertexColors: true, emissive: col(fallbackShape === 'pool' ? '#FF6A2A' : look.lightColor), emissiveIntensity: 2 }));
        glow.scale.copy(body.scale);
        holder.add(glow);
        mats.push(glow.material);
      }
    }
    for (const m of mats) m.userData.hkBase = m.emissiveIntensity || 0;
    out.push({ holder, mats, flash: 0 });
  }
  return out;
}

function setGlow(item, k, color) {
  for (const m of item.mats) {
    if (!m.emissive) continue;
    if (color && m.userData.hkBase === 0) m.emissive.copy(color);
    m.emissiveIntensity = m.userData.hkBase + k;
  }
}

async function buildBumper(hz, pitch, catalog) {
  const id = resolveName(pitch.id, hz.prop || 'stone_lantern', catalog)[0];
  const entry = catalog.get(id);
  const scale = entry && entry.size ? (2 * hz.radius) / entry.size[0] : 1;
  const items = await placeModels(id, catalog, hz.items, scale, 'lantern', [2 * hz.radius, hz.height, 2 * hz.radius], pitch.look);
  const group = new THREE.Group();
  group.name = 'bumpers';
  for (const it of items) group.add(it.holder);
  const flashColor = hdr('#FFD27A', 1);
  return {
    object: group,
    sync(h) { group.visible = h.stage !== 'off'; },
    onEvent(ev) {
      if (ev.stage !== 'hit') return;
      let best = items[0], bd = Infinity;
      hz.items.forEach((p, i) => { const d = Math.hypot(p.x - (ev.x || 0), p.z - (ev.z || 0)); if (d < bd) { bd = d; best = items[i]; } });
      if (best) best.flash = 1;
    },
    update(dt) {
      for (let i = 0; i < items.length; i++) {
        const it = items[i];
        if (it.flash <= 0) continue;
        it.flash = Math.max(0, it.flash - dt * 2.5);
        setGlow(it, it.flash * 4, flashColor);
      }
    },
  };
}

async function buildVents(hz, pitch, catalog) {
  const positions = hz.vents.map((v, i) => ({ x: v.x, y: 0.012, z: v.z, ry: i * 1.3 }));   // layouts.json 의 hazard 줄과 같은 높이 · 돌림
  const entry = catalog.get('volcano_vent');
  const scale = entry && entry.size ? (2 * hz.radius) / entry.size[0] : 1;
  const items = await placeModels('volcano_vent', catalog, positions, scale, 'pool', [2 * hz.radius, 0.2, 2 * hz.radius], pitch.look, VENT_IDLE_GLOW);
  const group = new THREE.Group();
  group.name = 'vents';
  const glowColor = hdr('#FF5A1F', 1);
  const columnMat = flatMat({ color: hdr('#FF8A3C', 2.4), opacity: 0.85, blending: THREE.AdditiveBlending });      // 바닥 표시들과 같은 셰이더 (flat.js)
  const columnGeo = new THREE.CylinderGeometry(hz.radius * 0.55, hz.radius * 0.9, 1, 14, 1, true).translate(0, 0.5, 0);
  for (const it of items) {
    group.add(it.holder);
    const col = new THREE.Mesh(columnGeo, columnMat);
    col.visible = false;
    col.userData.prewarm = true;      // 첫 분출에 셰이더를 짜느라 멈칫하지 않게 stage.js 가 미리 짠다
    col.renderOrder = 4;
    it.holder.add(col);
    it.column = col;
  }
  let time = 0, warm = 3;      // 메뉴 뒤의 경기장처럼 begin() 을 거치지 않는 곳에서도 첫 몇 장에 (1 cm 높이로) 그려 짜 둔다
  return {
    object: group,
    sync(h) {
      group.visible = h.stage !== 'off';
      const n = Number.isInteger(h.n) ? h.n : -1;
      items.forEach((it, i) => {
        const on = i === n;
        let glow = 0, height = 0;
        if (on && h.stage === 'warn') glow = 1.5 + 1.5 * (0.5 + 0.5 * Math.sin(time * 12));
        if (on && h.stage === 'active') {
          const span = Math.max(1, (h.t || 0) + (h.next || 0));
          const k = Math.min(1, (h.t || 0) / span);
          glow = 5;
          height = 9 * Math.sin(Math.PI * Math.min(1, k * 1.15));
        }
        setGlow(it, glow, glowColor);
        it.column.visible = height > 0.05 || warm > 0;
        const w = 1 + 0.15 * Math.sin(time * 30);
        it.column.scale.set(w, Math.max(0.01, height), w);
      });
    },
    onEvent() {},
    update(dt) { time += dt; if (warm > 0) warm--; },
  };
}

/**
 * buildHazards(pitch, catalog) → Promise<Hazards>
 * Hazards = { group, sync(match, t), onEvent(ev), update(dt), gust: { k, dx, dz }, setFixedLook(type, stage) }
 */
export async function buildHazards(pitch, catalog) {
  const group = new THREE.Group();
  group.name = 'hazards';
  const parts = [];
  const gust = { k: 0, dx: 0, dz: 0 };
  for (let i = 0; i < pitch.hazards.length; i++) {
    const hz = pitch.hazards[i];
    let part = null;
    if (hz.type === 'bumper') part = await buildBumper(hz, pitch, catalog);
    else if (hz.type === 'vent') part = await buildVents(hz, pitch, catalog);
    else if (hz.type === 'tide') part = buildTide(hz, pitch.look);
    else if (hz.type === 'gust') {
      part = {
        object: null,
        sync(h) {
          const target = h.stage === 'active' ? 1 : h.stage === 'warn' ? 0.25 : 0;
          gust.k += (target - gust.k) * 0.08;
          if (h.dx || h.dz) { gust.dx = h.dx; gust.dz = h.dz; }
        },
      };
    }
    if (!part) continue;
    part.idx = i;
    part.type = hz.type;
    if (part.object) group.add(part.object);
    parts.push(part);
  }
  const fixed = new Map();   // 실험실의 붙박이 보기: idx → Hazard 모양
  return {
    group, gust,
    /** match.hazards 의 단계로 모습을 맞춘다 (실험실이 고정한 모양이 있으면 그것, 경기가 없으면 'idle') */
    sync(match, t) {
      for (let i = 0; i < parts.length; i++) {
        const p = parts[i];
        const h = fixed.get(p.idx) || (match && match.hazards && match.hazards[p.idx]) || { type: p.type, stage: 'idle', t: 0, next: 0, n: -1 };
        p.sync(h, t);
      }
    },
    onEvent(ev) {
      for (let i = 0; i < parts.length; i++) { const p = parts[i]; if (p.onEvent && (ev.idx === p.idx || ev.kind === p.type)) p.onEvent(ev); }
    },
    update(dt) { for (let i = 0; i < parts.length; i++) if (parts[i].update) parts[i].update(dt); },   // indexed: for…of allocates an iterator in the mid tier
    /** surface kind at (x, z): 0 = theme, 1 = WET (tide band in water or wet) — for fx marks / kick-up */
    surfaceAt(x, z) { for (let i = 0; i < parts.length; i++) if (parts[i].wetAt && parts[i].wetAt(x, z)) return 1; return 0; },
    /** stagelab: 해저드 하나의 모양을 고정한다 (h = Hazard 모양 | null 이면 풀기) */
    setFixed(idx, h) { if (h) fixed.set(idx, h); else fixed.delete(idx); },
    types() { return parts.map((p) => ({ idx: p.idx, type: p.type })); },
  };
}
