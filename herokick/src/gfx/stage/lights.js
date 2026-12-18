// src/gfx/stage/lights.js — 경기장의 빛 · 안개 (ARCHITECTURE 12.2절의 lighting). 담당 gfx-stage.
// 빛의 짜임(반구광 + 해 + 역광)은 경기장이 바뀌어도 같다 — 셰이더 프로그램을 다시 만들지 않게 값만 바꾼다.

import * as THREE from '../three.js';
import { col } from './util.js';

/** pitches.js 의 세기 → three 의 물리 단위로 옮기는 배율 (r155 이후 빛은 π 로 나뉜다) */
export const LIGHT_K = Object.freeze({ sun: 1.15, ambient: 1.9, rim: 0.45 });
const SHADOW_HALF = { x: 34, z: 26 };

/** look(·night) → 빛 값. 순수 함수 */
export function lightValues(look, night = false) {
  const s = look.sky.sun;
  const dir = new THREE.Vector3().fromArray(s.dir).normalize();
  if (dir.y < 0.25) { dir.y = 0.25; dir.normalize(); }               // 해가 낮아도 그림자가 경기장을 덮지 않게
  const v = {
    sunDir: dir,
    sunColor: col(s.color).lerp(col(look.lightColor), 0.35),
    sunIntensity: s.intensity * LIGHT_K.sun,
    ambientSky: col(look.ambient.sky),
    ambientGround: col(look.ambient.ground),
    ambientIntensity: look.ambient.intensity * LIGHT_K.ambient,
    rimColor: col(look.rim.color),
    rimIntensity: look.rim.intensity * LIGHT_K.rim,
    fogColor: col(look.fog.color),
    fogNear: look.fog.near,
    fogFar: look.fog.far,
  };
  if (night && !look.sky.stars) {
    v.sunColor = col('#BFD3FF');
    v.sunIntensity *= 0.32;
    v.ambientSky = col('#3A4C88');
    v.ambientGround = v.ambientGround.clone().multiplyScalar(0.4);
    v.ambientIntensity *= 0.55;
    v.rimColor = col('#9FC4FF');
    v.fogColor = v.fogColor.clone().lerp(col('#0B1030'), 0.8);
  }
  return v;
}

/** createLightRig(scene) → { lighting, apply(look, night), setShadows(q), follow(x, z), setFogScale(k), objects } */
export function createLightRig(scene) {
  const hemi = new THREE.HemisphereLight(0xffffff, 0x444444, 1);
  const sun = new THREE.DirectionalLight(0xffffff, 2);
  const rim = new THREE.DirectionalLight(0xffffff, 0.5);
  hemi.name = 'hemi'; sun.name = 'sun'; rim.name = 'rim';
  sun.shadow.camera.left = -SHADOW_HALF.x;
  sun.shadow.camera.right = SHADOW_HALF.x;
  sun.shadow.camera.top = SHADOW_HALF.z;
  sun.shadow.camera.bottom = -SHADOW_HALF.z;
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 160;
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.03;
  scene.add(hemi, sun, sun.target, rim, rim.target);
  scene.fog = new THREE.Fog(0xffffff, 60, 200);

  const lighting = {
    sunDir: new THREE.Vector3(0, 1, 0), sunColor: new THREE.Color(), sunIntensity: 1,
    ambientSky: new THREE.Color(), ambientGround: new THREE.Color(), ambientIntensity: 1,
    rimColor: new THREE.Color(), rimIntensity: 1, fogColor: new THREE.Color(),
  };
  const fog = { near: 60, far: 200, scale: 1 };
  const focus = new THREE.Vector3();

  function place() {
    sun.target.position.copy(focus);
    sun.position.copy(focus).addScaledVector(lighting.sunDir, 70);
    rim.target.position.copy(focus);
    rim.position.set(focus.x - lighting.sunDir.x * 40, 30, focus.z - 50);
  }

  return {
    lighting,
    objects: { hemi, sun, rim },
    apply(look, night = false) {
      const v = lightValues(look, night);
      lighting.sunDir.copy(v.sunDir);
      lighting.sunColor.copy(v.sunColor);
      lighting.sunIntensity = v.sunIntensity;
      lighting.ambientSky.copy(v.ambientSky);
      lighting.ambientGround.copy(v.ambientGround);
      lighting.ambientIntensity = v.ambientIntensity;
      lighting.rimColor.copy(v.rimColor);
      lighting.rimIntensity = v.rimIntensity;
      lighting.fogColor.copy(v.fogColor);
      hemi.color.copy(v.ambientSky);
      hemi.groundColor.copy(v.ambientGround);
      hemi.intensity = v.ambientIntensity;
      sun.color.copy(v.sunColor);
      sun.intensity = v.sunIntensity;
      rim.color.copy(v.rimColor);
      rim.intensity = v.rimIntensity;
      fog.near = v.fogNear;
      fog.far = v.fogFar;
      scene.fog.color.copy(v.fogColor);
      this.setFogScale(fog.scale);
      place();
    },
    /** 품질의 그림자 (17.1절). PCFSoftShadowMap 은 r187 에서 없어져 PCF + radius 로 무르게 한다 */
    setShadows(q) {
      sun.castShadow = !!q.shadows;
      if (!q.shadows) return;
      const size = q.shadowMapSize || 1024;
      if (sun.shadow.mapSize.x !== size) {
        sun.shadow.mapSize.set(size, size);
        if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
      }
      sun.shadow.radius = q.shadowType === 'pcfsoft' ? 3 : 1.5;
    },
    /** 그림자 상자를 카메라가 보는 곳으로 (경기장 밖으로는 조금만) */
    follow(x, z) {
      focus.set(Math.max(-10, Math.min(10, x)), 0, Math.max(-6, Math.min(6, z)));
      place();
    },
    /** 모래바람의 안개 (far 를 k 배) */
    setFogScale(k) {
      fog.scale = k;
      scene.fog.near = fog.near * Math.min(1, 0.4 + 0.6 * k);
      scene.fog.far = fog.far * k;
    },
  };
}
