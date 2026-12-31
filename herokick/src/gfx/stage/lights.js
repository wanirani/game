// src/gfx/stage/lights.js — 경기장의 빛 · 안개 (ARCHITECTURE 12.2절의 lighting). 담당 gfx-stage.
//# allFunctionsCalledOnLoad
// 빛의 짜임(반구광 + 해 + 역광)은 경기장이 바뀌어도 같다 — 셰이더 프로그램을 다시 만들지 않게 값만 바꾼다.
// LIGHT_TUNE: 경기장 분위기 색(pitches.js 의 look)이 유니폼을 삼키는 곳만 빛을 손본다 (낮 경기 기준, 밤은 아래 night 규칙).

import * as THREE from '../three.js';
import { col } from './util.js';

/** pitches.js 의 세기 → three 의 물리 단위로 옮기는 배율 (r155 이후 빛은 π 로 나뉜다) */
export const LIGHT_K = Object.freeze({ sun: 1.15, ambient: 1.9, rim: 0.45 });
const SHADOW_HALF = { x: 34, z: 26 };

/**
 * 경기장별 가독성 보정 (pitch id → 값). 색은 neutral 쪽으로 섞고(0 = 그대로, 1 = neutral), 세기는 곱한다.
 * volcano: 주황 해 + 붉은 반구광이 붉은 · 주황 유니폼을 지워 버려서 빛을 중성 쪽으로 돌리고 밝힌다.
 * 분위기(붉은 하늘 · 안개 · 용암 빛)는 하늘 · 바닥 · 역광이 그대로 맡는다.
 */
export const LIGHT_TUNE = Object.freeze({
  volcano: Object.freeze({
    sun: 0.6, sunNeutral: '#FFF4E6', sunScale: 1.3,
    ambient: 0.65, ambientSkyNeutral: '#B4B0BC', ambientGroundNeutral: '#8C7C72', ambientScale: 1.45,
    rimScale: 0.8, fogNear: 1.35,
  }),
});

/** 빛 값 v 에 LIGHT_TUNE 한 줄을 얹는다 (제자리). 순수 함수에 가깝다: v 만 바꾼다 */
export function tuneLight(v, t) {
  if (!t) return v;
  if (t.sun) v.sunColor.lerp(col(t.sunNeutral || '#FFFFFF'), t.sun);
  if (t.sunScale) v.sunIntensity *= t.sunScale;
  if (t.ambient) {
    v.ambientSky.lerp(col(t.ambientSkyNeutral || '#B0B0B0'), t.ambient);
    v.ambientGround.lerp(col(t.ambientGroundNeutral || '#808080'), t.ambient);
  }
  if (t.ambientScale) v.ambientIntensity *= t.ambientScale;
  if (t.rimScale) v.rimIntensity *= t.rimScale;
  if (t.fogNear) v.fogNear *= t.fogNear;
  return v;
}

/** look(·night(true 밤 보기 · 'lit' 조명을 켠 저녁 · 'dusk' 노을) · 경기장 id) → 빛 값. 순수 함수 */
export function lightValues(look, night = false, pitchId = null) {
  const s = look.sky.sun;
  // 비추는 방향은 look.key 가 정한다: 하늘의 해는 대개 먼 쪽(-Z)에 떠 있어 그대로 비추면 카메라가 보는 앞면이 모두 그늘이다
  const key = look.key || s;
  const dir = new THREE.Vector3().fromArray(key.dir).normalize();
  const v = {
    sunDir: dir,
    sunColor: col(s.color).lerp(col(look.lightColor), 0.35),
    sunIntensity: (key.intensity || s.intensity) * LIGHT_K.sun,
    ambientSky: col(look.ambient.sky),
    ambientGround: col(look.ambient.ground),
    ambientIntensity: look.ambient.intensity * LIGHT_K.ambient,
    rimColor: col(look.rim.color),
    rimIntensity: look.rim.intensity * LIGHT_K.rim,
    fogColor: col(look.fog.color),
    fogNear: look.fog.near,
    fogFar: look.fog.far,
  };
  if (!night && pitchId && LIGHT_TUNE[pitchId]) tuneLight(v, LIGHT_TUNE[pitchId]);
  if (night === 'lit' && !look.sky.stars) {
    // 조명을 켠 저녁 경기 (핫케이크 리그부터): 하늘과 관중석 뒤는 밤이고, 잔디와 선수는 낮만큼 밝다. 셰이더 · 빛의 수는 낮과 같고 값만 다르다
    v.sunColor = col('#F3F7FF');
    v.sunIntensity *= 0.86;
    v.ambientSky = v.ambientSky.clone().lerp(col('#7F93D6'), 0.7);
    v.ambientGround = v.ambientGround.clone().multiplyScalar(0.75);
    v.ambientIntensity *= 0.68;
    v.rimColor = col('#D6E6FF');
    v.rimIntensity *= 1.35;
    v.fogColor = v.fogColor.clone().lerp(col('#0B1030'), 0.86);
  } else if (night === 'dusk') {
    // 노을 경기 (컵케이크 리그부터, 구단이 고른다): 해가 낮게 물들고 그늘은 보랏빛이다. 빛의 수와 셰이더는 낮과 같다
    if (!look.sky.stars) {
      v.sunColor = col('#FFD9A8');
      v.sunIntensity *= 1.05;
      v.ambientSky = v.ambientSky.clone().lerp(col('#B79AC8'), 0.4);
      v.ambientGround = v.ambientGround.clone().multiplyScalar(0.85);
      v.ambientIntensity *= 0.92;
      v.rimColor = col('#FFC48A');
      v.rimIntensity *= 1.25;
      v.fogColor = v.fogColor.clone().lerp(col('#C98F7A'), 0.5);
    }
  } else if (night && !look.sky.stars) {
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

const GOLD = col('#FFC870'), AMBER = col('#7A4A12');

/** createLightRig(scene) → { lighting, mod, apply(look, night, pitchId), cue(name, a, b), tick(dt), setShadows(q), follow(x, z), setFogScale(k), objects }
 *  mod/cue/tick: stadium light modulation on real time (STADIUM_SPEC 5.1). The light count never changes (R5). */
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
  // mod: read by the stage show (dimH, strobe, flash, gold). st: cue timers
  const mod = { dimH: 1, dimS: 1, strobe: 0, flash: 0, flashCol: new THREE.Color(1, 1, 1), gold: 0 };
  const st = { dimT: 1, hold: 0, sT: -1, fT: -1, fA: 0, goldT: 0, quiet: true };

  function place() {
    sun.target.position.copy(focus);
    sun.position.copy(focus).addScaledVector(lighting.sunDir, 70);
    rim.target.position.copy(focus);
    rim.position.set(focus.x - lighting.sunDir.x * 40, 30, focus.z - 50);
  }

  return {
    lighting, mod,
    objects: { hemi, sun, rim },
    /** cue('dim', k, holdSec | -1 = until 'undim') · ('undim') · ('strobe') · ('flash', a, Color) · ('gold', level) · ('reset'). No allocation. */
    cue(name, a = 0, b = 0) {
      switch (name) {
        case 'dim': st.dimT = a; st.hold = b; break;
        case 'undim': st.dimT = 1; st.hold = 0; break;
        case 'strobe': st.sT = 0; break;
        case 'flash':
          if (st.fT < 0 || a >= mod.flash) { st.fT = 0; st.fA = a; if (b && b.isColor) mod.flashCol.copy(b); else mod.flashCol.setRGB(1, 1, 1); }
          break;
        case 'gold': st.goldT = a; break;
        case 'reset': st.dimT = 1; st.hold = 0; st.sT = st.fT = -1; st.goldT = 0; mod.dimH = mod.dimS = 1; mod.strobe = mod.flash = mod.gold = 0; break;
        default: break;
      }
    },
    /** real-time step: dims, the goal strobe (3 pulses at 3 Hz, R13), flashes, the golden grade */
    tick(dt) {
      if (st.hold > 0 && (st.hold -= dt) <= 0) st.dimT = 1;
      const d = st.dimT - mod.dimH;
      mod.dimH += Math.sign(d) * Math.min(Math.abs(d), dt * (d < 0 ? 2.6 : 1.1));
      mod.dimS = 0.2 + 0.8 * mod.dimH;
      if (st.sT >= 0) {
        const t = (st.sT += dt);
        mod.strobe = t < 1 ? ((t % 0.334) < 0.11 ? 1 : 0.2) : Math.max(0, 0.6 - (t - 1) * 0.5);
        if (t > 2.2) { st.sT = -1; mod.strobe = 0; }
      }
      if (st.fT >= 0) {
        const t = (st.fT += dt);
        mod.flash = st.fA * (t < 0.04 ? t / 0.04 : Math.max(0, 1 - (t - 0.04) / 0.35));
        if (t > 0.4) { st.fT = -1; mod.flash = 0; }
      }
      mod.gold += (st.goldT - mod.gold) * Math.min(1, dt / 0.7);
      const s = mod.strobe, f = mod.flash, g = mod.gold < 1e-3 && st.goldT === 0 ? 0 : mod.gold, dh = mod.dimH;
      const quiet = dh === 1 && s === 0 && f === 0 && g === 0;
      if (quiet && st.quiet) return;
      st.quiet = quiet;
      const L = lighting;
      hemi.intensity = L.ambientIntensity * dh * (1 + 0.25 * s);
      hemi.color.copy(L.ambientSky).lerp(mod.flashCol, 0.6 * f).lerp(GOLD, 0.45 * g);
      hemi.groundColor.copy(L.ambientGround).lerp(GOLD, 0.25 * g);
      sun.intensity = L.sunIntensity * mod.dimS * (1 + 0.35 * s + 0.4 * f);
      sun.color.copy(L.sunColor).lerp(GOLD, 0.5 * g);
      rim.intensity = L.rimIntensity * (1 + 1.2 * (1 - dh));
      scene.fog.color.copy(L.fogColor).multiplyScalar(0.55 + 0.45 * dh).lerp(AMBER, 0.3 * g);
    },
    apply(look, night = false, pitchId = null) {
      const v = lightValues(look, night, pitchId);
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
      this.cue('reset');
      st.quiet = true;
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
    /** 그림자를 그리지 않고 비추기만 (경기 중의 자동 조절): 빛의 수가 그대로라 셰이더를 다시 짜지 않는다 */
    setFlat(on) { sun.shadow.intensity = on ? 0 : 1; },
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
