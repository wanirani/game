// src/gfx/chars/actor.js — 영웅 모델 · 대역 인형으로 배우 하나를 세운다 (ARCHITECTURE 13.3절). 담당 gfx-chars.
//# allFunctionsCalledOnLoad
// 1) heroes/<id>.glb → 2) 스킨 메시와 필수 뼈 검사 (없으면 경고하고 대역 인형) → 3) 게임용 재질 · 외곽선 →
// 4) root(Group) 아래에 넣고 root.scale = 키 / 1.8. GLB 안의 애니메이션은 쓰지 않는다.

import * as THREE from '../three.js';
import { SkeletonUtils } from '../three.js';
import { loadGLB, disposeObject } from '../gltf.js';
import { ownDepth } from '../warmup.js';
import { buildPlaceholder, loadLooks } from './placeholder.js';
import { readRig, canonKeyMap, findSkinned } from './procanim.js';
import { Animator } from './animator.js';
import { again } from '../../core/retry.js';
import { createCharUniforms, makeCharMaterial, addOutline, applyGhost, makeBlobShadow, albedoLiftGain, ALBEDO_LIFT, restSphere } from './outline.js';
const _v = new THREE.Vector3();

/** 13.3절의 필수 뼈 (spine2 나 spine1 중 하나는 따로 본다) */
export const REQUIRED_BONES = Object.freeze(['hips', 'spine', 'head', 'armL', 'forearmL', 'armR', 'forearmR', 'uplegL', 'legL', 'footL', 'uplegR', 'legR', 'footR']);
export const HERO_HEIGHT = 1.8;
/** 영웅 GLB 의 그림: 가장자리 빛은 중립색으로 약하게, 팀 물들임은 옅게, 팀은 짙은 팀 색 외곽선으로 (대역 인형은 옷이 팀 색이라 먹색 외곽선).
 *  lineMax 흰색 · 노랑 팀의 외곽선도 옷보다 어둡게. fill 그늘을 채우는 빛의 세기(대역 인형은 fillDoll), fillNeutral 채움빛의 색을 흰색 쪽으로 */
export const HERO_LOOK = Object.freeze({ rim: 0.24, rimDoll: 0.17, neutral: 0.6, wash: 0.05, line: 0.2, lineMax: 0.055, lineDoll: 0.15, lineMaxDoll: 0.09, fill: 0.42, fillDoll: 0.3, fillNeutral: 0.6 });

/** 스킨 메시의 뼈대 → { missing: string[], bones: Map<정규 이름, Bone> } */
export function checkSkeleton(model) {
  const mesh = findSkinned(model);
  if (!mesh) return { missing: ['skinnedMesh'], bones: new Map() };
  const list = mesh.skeleton.bones;
  const key = canonKeyMap(list);
  const bones = new Map();
  for (const [k, i] of key) bones.set(k, list[i]);
  const missing = REQUIRED_BONES.filter((k) => !bones.has(k));
  if (!bones.has('spine2') && !bones.has('spine1')) missing.push('spine1|spine2');
  return { missing, bones };
}

export function triangleCount(model) {
  let n = 0;
  model.traverse((o) => {
    if (!o.isMesh || !o.geometry || o.name.endsWith('_outline')) return;
    const g = o.geometry;
    n += g.index ? g.index.count / 3 : g.attributes.position.count / 3;
  });
  return Math.round(n);
}

/**
 * 모델 하나: GLB 를 받아 검사하고, 안 되면 대역 인형. → { model, skinned, placeholder, bones, tris, reason }
 * opts = { placeholder: bool (강제), colors, slotRole, warn(msg) }
 */
export async function buildModel(hero, opts = {}) {
  const warn = opts.warn || (() => {});
  let reason = opts.placeholder ? 'forced' : null;
  if (!opts.placeholder && hero && !hero.ext) {
    const glb = await loadGLB('heroes/' + hero.id + '.glb');
    if (glb && glb.scene) {
      const chk = checkSkeleton(glb.scene);
      if (chk.missing.length === 0) {
        const skinned = findSkinned(glb.scene);
        return { model: glb.scene, skinned, placeholder: false, bones: chk.bones, tris: triangleCount(glb.scene), reason: null, colors: opts.colors };
      }
      warn('hero ' + hero.id + ' skeleton is missing ' + chk.missing.join(',') + ' - using placeholder');
      disposeObject(glb.scene);
      reason = 'bones';
    } else reason = 'missing';
  }
  if (hero && hero.ext && !opts.placeholder) {      // 일반 선수의 몸 (generic.js 는 여기서 처음 들어온다). 못 만들면 아래의 대역 인형
    try {
      const body = await (await again(() => import('./generic.js'))).genericModel(hero, opts);
      if (body) return body;
    } catch (e) { warn('generic body failed - using placeholder: ' + (e && e.message ? e.message : e)); }
    reason = 'missing';
  }
  await loadLooks();
  const ph = buildPlaceholder(hero, opts.colors, opts.slotRole);
  return { model: ph.scene, skinned: ph.skinned, placeholder: true, bones: ph.bones, tris: triangleCount(ph.scene), reason, colors: opts.colors };
}

/** 등 · 허리 무기. 가장 낮은 화질에서는 받지도 않는다. 못 받으면 맨몸으로 뛴다 */
async function armLate(actor) { try { await (await again(() => import('./weapons.js'))).arm(actor); } catch { /* 맨몸 */ } }

/** 가장 낮은 화질: 영웅의 삼각형과 질감을 줄인다 (lite.js). 받지 못하면 그대로 그린다. 한 번 받은 뒤에는 그 자리에서 바꾼다 */
let liteMod = null;
async function thinLate(actor, q) {
  if (!liteMod) { try { liteMod = await again(() => import('./lite.js')); } catch { return; } }
  liteMod.lite(actor, actor.weaponOff, q.textureMaxSize);
}

/** 배우 하나. Chars 가 만들고, 경기 밖에서는 createActor 로 한 명씩 */
export class Actor {
  /**
   * built = buildModel 의 결과, src = createClipSource(lib, proc), opts = { id, hero, quality, lighting, warn, special }
   */
  constructor(built, src, opts = {}) {
    const hero = opts.hero || null;
    this.id = opts.id ?? -1;
    this.heroId = hero ? hero.id : 'unknown';
    this.hero = hero;
    this.placeholder = built.placeholder;
    this.generic = !!built.generic;      // 일반 선수의 몸 (generic.js)
    this.tall = built.tall || 1;         // 일반 선수의 키 차이를 그림에서만 조금 키운다 (casting.js tallOf)
    this.height = ((hero && hero.height) || HERO_HEIGHT) * this.tall;
    this.tris = built.tris;
    this.reason = built.reason;
    this.model = built.model;
    this.skinned = built.skinned;
    this.bones = built.bones;
    this.root = new THREE.Group();
    this.root.name = 'actor_' + this.heroId;
    this.root.add(this.model);
    this.root.scale.setScalar(this.height / HERO_HEIGHT);
    this.colors = built.colors || null;
    this.weapon = null;
    this.batch = null;                   // 경기의 묶음 (batch.js). 있으면 몸은 그쪽이 그린다
    this.late = [];                      // 뒤에서 오고 있는 것 (무기 · 줄인 몸): 막 뒤에서 기다린다 (settled)
    this.uniforms = createCharUniforms();
    this.materials = [];
    this._setupMaterials(opts.quality);
    this.blob = makeBlobShadow();
    this.root.add(this.blob);
    this.setQuality(opts.quality);
    if (opts.lighting) this.setLighting(opts.lighting);
    this.rig = readRig(this.model);
    this.animator = new Animator(this, src, { warn: opts.warn, special: opts.special });
    this.flashLeft = 0;
    this.flashFrames = 0;
    this.flashAlpha = 0;
    this.ghost = 1;
    this.rimBase = 0.35;
    this.colorsKey = opts.colorsKey || '';
    this.teamColor = null;
    this.lighting = null;
    this.st = null; this.ballView = null; this.topY = 0; this.offWay = false; this.veiled = false; this.cheering = false;      // chars.js 가 적는다
  }

  _setupMaterials(quality) {
    const meshes = [];
    this.model.traverse((o) => { if (o.isMesh) meshes.push(o); });
    for (const m of meshes) {
      const src = Array.isArray(m.material) ? m.material[0] : m.material;
      // 영웅 GLB: 어두운 질감을 경기 거리에서 읽히게 들어올린다 (대역 인형은 꼭짓점 색이 이미 밝은 유니폼 색)
      if (!this.placeholder && src && src.map && this.uniforms.uAlbedoGain.value === 1) {
        this.uniforms.uAlbedoGain.value = albedoLiftGain(src.map);
        this.uniforms.uSat.value = ALBEDO_LIFT.sat;
      }
      m.material = makeCharMaterial(src, this.uniforms);
      this.materials.push(m.material);
      if (m.isSkinnedMesh) { m.frustumCulled = false; m.boundingSphere = restSphere(m.geometry); }
      if (this.placeholder && src && src !== m.material && src.dispose) src.dispose();
    }
    this.outline = null;
    if (quality && quality.outline && this.skinned) this._addOutline();
  }

  _addOutline() {
    this.outline = addOutline(this.skinned, this.model, this.uniforms, this.generic);
    if (this.generic) this.outline.material.userData.uThick.value *= 0.65;
    this._lineColor();
    this.materials.push(this.outline.material);
  }

  /** 영웅 GLB 의 외곽선: 팀 색을 어둡게 */
  _lineColor() {
    if (!this.outline || (this.placeholder && !this.generic) || !this.teamColor) return;
    const c = this.outline.material.color.copy(this.teamColor).multiplyScalar(this.generic ? HERO_LOOK.lineDoll : HERO_LOOK.line);
    const l = 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
    const top = this.generic ? HERO_LOOK.lineMaxDoll : HERO_LOOK.lineMax;
    if (l > top) c.multiplyScalar(top / l);
  }

  setQuality(q) {
    if (!q) return;
    const shadows = !!q.shadows;
    this.model.traverse((o) => { if (o.isMesh && !o.name.endsWith('_outline')) ownDepth(o).castShadow = shadows; });
    this.blob.visible = !shadows || !!q.flatShadows;
    if (q.outline && !this.outline && this.skinned) this._addOutline();
    if (this.outline) this.outline.visible = !!q.outline;
    this.weaponOff = q.name === 'low';
    // 묶여 있는 동안(batch.js)은 몸을 바꾸지 않는다: 경기 한가운데에 도형과 질감을 다시 올리지 않게. 다음 경기의 begin 이 다시 묻는다
    if (!this.placeholder && !this.batch && this.weaponOff !== !!this.thin) { this.thin = this.weaponOff; this.late.push(thinLate(this, q)); }
    if (!this.weaponOff && !this.armed) { this.armed = true; this.late.push(armLate(this)); }
  }

  /** 무기와 줄인 몸이 다 왔을 때 */
  settled() { const l = this.late; this.late = []; return Promise.all(l); }

  setLighting(l) {
    if (!l) return;
    this.lighting = l;
    if (l.rimColor) this.uniforms.uRimColor.value.copy(l.rimColor);
    this.rimBase = 0.25 + 0.25 * Math.min(2, l.rimIntensity ?? 1);
    if (!this.placeholder || this.generic) {
      this.uniforms.uRimColor.value.lerp(new THREE.Color(1, 1, 1), HERO_LOOK.neutral);
      this.rimBase = this.generic ? HERO_LOOK.rimDoll : HERO_LOOK.rim;
    }
    this.uniforms.uRim.value = this.rimBase;
    this.uniforms.uFill.value = this.placeholder ? HERO_LOOK.fillDoll : HERO_LOOK.fill;
    if (l.sunColor) this.uniforms.uFillColor.value.copy(l.sunColor).lerp(new THREE.Color(1, 1, 1), HERO_LOOK.fillNeutral);
  }

  /** 경기마다: 팀 색 (resolveKits 를 거친 colors) */
  setTeamColor(colors) {
    const c = colors && colors.primary;
    this.colors = colors;
    if (this.weapon) this.weapon.tint(colors);
    this.teamColor = c ? new THREE.Color(c) : null;
    if (this.teamColor) this.uniforms.uTeam.value.copy(this.teamColor);
    this.uniforms.uTeamAmount.value = !this.placeholder && this.teamColor ? HERO_LOOK.wash : 0;
    this._lineColor();
  }

  flash(color, alpha, frames) {
    this.uniforms.uFlashColor.value.set(color ?? 0xffffff);
    this.flashAlpha = alpha ?? 0.8;
    this.flashFrames = Math.max(1, frames ?? 4);
    this.flashLeft = this.flashFrames;
    this.uniforms.uFlash.value = this.flashAlpha;
  }

  /** 렌더 프레임마다 (번쩍임이 줄어든다) */
  stepFlash() {
    if (this.weapon) this.weapon.tick(this);
    if (this.blob.visible && this.rig && this.rig.bones.hips) {                            // 그림자는 몸(골반) 밑에: 미끄러지거나 구르는 동작은 자리에서 멀어진다
      const o = this.rig.bones.hips.bone; _v.copy(o.position); for (let q = o.parent; q && q !== this.root; q = q.parent) _v.applyMatrix4(q.matrix);
      this.blob.position.x = _v.x; this.blob.position.z = _v.z;
    }
    if (this.flashLeft <= 0) { this.uniforms.uFlash.value = 0; return; }
    this.flashLeft -= 1;
    this.uniforms.uFlash.value = this.flashAlpha * (this.flashLeft / this.flashFrames);
  }

  setTint(color, amount) {
    if (color == null) { this.uniforms.uTintAmount.value = 0; return; }
    this.uniforms.uTint.value.set(color);
    this.uniforms.uTintAmount.value = Math.max(0, Math.min(1, amount ?? 0.6));
  }

  setGhost(alpha) {
    this.ghost = alpha;
    applyGhost(this.materials, this.uniforms, alpha);
  }

  /** 무적 깜박임 (15 Hz) */
  setInvBlink(on, now) {
    const blink = on && Math.floor(now * 15) % 2 === 0;
    this.uniforms.uRim.value = on ? (blink ? this.rimBase * (this.generic ? 8 : 5.7) : this.rimBase * 0.5) : this.rimBase;
  }

  /** 경기 밖에서 직접 튼다 (VS · 결과 · 보기 장면). opts = { loop, speed, fade, t } */
  play(name, opts = {}) { return this.animator.play(name, opts); }

  /** 한 클립의 t 초 자세 (섞지 않음) */
  pose(name, t) { const a = this.animator.pose(name, t); this.root.updateMatrixWorld(true); return a; }

  /** 경기 밖 프레임 */
  update(dt) { this.animator.tick(dt); this.stepFlash(); }

  /** 지금 자세를 굳힌 복제 (잔상 · 분신). 받은 쪽이 치운다 */
  ghostClone() {
    const g = new THREE.Group();
    g.name = 'ghost_' + this.heroId;
    const clone = SkeletonUtils.clone(this.model);
    const outline = [];
    clone.visible = true;
    clone.traverse((o) => {
      o.layers.mask = 1;
      if (o.isMesh && o.name.endsWith('_outline')) outline.push(o);
      else if (o.isMesh) {
        const u = createCharUniforms();
        u.uRimColor.value.copy(this.uniforms.uRimColor.value);
        u.uAlbedoGain.value = this.uniforms.uAlbedoGain.value;
        u.uSat.value = this.uniforms.uSat.value;
        u.uFill.value = this.uniforms.uFill.value;
        u.uFillColor.value.copy(this.uniforms.uFillColor.value);
        u.uTeam.value.copy(this.uniforms.uTeam.value);
        u.uTeamAmount.value = this.uniforms.uTeamAmount.value;
        o.material = makeCharMaterial(o.material, u);
        o.material.transparent = true;
        o.material.depthWrite = false;
        o.frustumCulled = false;
      }
    });
    for (const o of outline) o.parent.remove(o);
    g.add(clone);
    this.root.updateMatrixWorld(true);
    this.root.matrixWorld.decompose(g.position, g.quaternion, g.scale);
    return g;
  }

  dispose() {
    this.dead = true;
    if (this.weapon) { this.weapon.removeFromParent(); this.weapon.material.dispose(); }   // 도형은 선수끼리 나눠 쓴다
    this.animator.dispose();
    if (this.blob && this.blob.parent) this.blob.parent.remove(this.blob);
    if (this.outline && this.outline.parent) { this.outline.parent.remove(this.outline); this.outline.material.dispose(); }
    if (this.root.parent) this.root.parent.remove(this.root);
    if (this.skinned && this.skinned.skeleton) this.skinned.skeleton.dispose();      // 뼈 질감: 치우지 않으면 경기마다 열 장씩 남는다
    disposeObject(this.model);
  }
}
