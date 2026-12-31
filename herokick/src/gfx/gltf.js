// src/gfx/gltf.js — three 가 필요한 받기 도우미 (ARCHITECTURE 13.2절). 담당 gfx-stage.
//# allFunctionsCalledOnLoad
// 없는 에셋은 오류가 아니다: 모든 받기는 던지지 않고 null 을 준다. 같은 경로는 한 번만 풀고 부를 때마다 복제를 준다.
// 복제끼리 geometry · material · texture 를 나눠 쓴다 — 받은 쪽이 재질을 바꾸려면 먼저 material.clone() 한다.

import * as THREE from './three.js';
import { GLTFLoader, SkeletonUtils } from './three.js';
import { breathe } from '../core/slice.js';

/** three 가 그대로 읽는 확장 (13.2절). 이 밖의 것이 extensionsRequired 에 있으면 null. */
const SUPPORTED_REQUIRED = new Set(['KHR_mesh_quantization', 'EXT_texture_webp', 'KHR_materials_emissive_strength', 'KHR_texture_transform']);
const TEX_KEYS = ['map', 'emissiveMap', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'alphaMap', 'lightMap', 'bumpMap', 'specularMap', 'envMap'];
const TEX_DEFAULTS = Object.freeze({ srgb: true, repeat: false, flipY: false, mips: true, aniso: 4 });

const state = {
  ctx: null,
  loader: null,
  glb: new Map(),            // path → Promise<{ scene, animations } | null>  (원본. 밖으로는 복제만 나간다)
  tex: new Map(),            // path|opts → Promise<Texture | null>
  peeked: new Set(),         // 복제 없이 들여다보는 원본의 path (peekGLB): sweepGLB 가 건드리지 않는다
  refs: new Map(),           // 나눠 준 geometry · material · texture → 참조 수
};

function warn(msg) {
  const d = state.ctx && state.ctx.debug;
  if (d && typeof d.warn === 'function') d.warn('stage', msg);
  else console.warn('[hk:stage] ' + msg);
}

/** boot 가 Stage 를 만든 직후 한 번. ctx.assets 와 renderer 를 잡는다. */
export function initGltf(ctx) {
  state.ctx = ctx;
  if (!state.loader) state.loader = new GLTFLoader();
  return true;
}

export function renderer() { return state.ctx && state.ctx.stage ? state.ctx.stage.renderer : null; }
function quality() { return (state.ctx && state.ctx.quality) || null; }

/** GLB 머리말에서 JSON 조각을 읽어 extensionsRequired 를 본다. → 막는 확장 이름 | null */
export function blockingExtension(buffer) {
  try {
    const dv = new DataView(buffer);
    if (dv.byteLength < 20 || dv.getUint32(0, true) !== 0x46546C67) return null;   // 'glTF' 가 아니면 parseAsync 에 맡긴다
    const len = dv.getUint32(12, true);
    const text = new TextDecoder().decode(new Uint8Array(buffer, 20, Math.min(len, dv.byteLength - 20)));
    if (!text.includes('"extensionsRequired"')) return null;        // 거의 모든 파일이 여기서 끝난다: 큰 JSON 을 두 번 풀지 않는다
    const json = JSON.parse(text);
    for (const ext of json.extensionsRequired || []) if (!SUPPORTED_REQUIRED.has(ext)) return ext;
  } catch { /* 풀기에서 판정 */ }
  return null;
}

async function parseGLB(path) {
  if (!state.ctx || !state.ctx.assets) return null;
  const buf = await state.ctx.assets.buffer(path);
  if (!buf) return null;
  const ext = blockingExtension(buf);
  if (ext) { warn('GLB needs unsupported extension ' + ext + ': ' + path); return null; }
  try {
    if (!state.loader) state.loader = new GLTFLoader();
    await breathe();
    const gltf = await state.loader.parseAsync(buf, '');
    const scene = gltf.scene || (gltf.scenes && gltf.scenes[0]);
    if (!scene) { warn('GLB has no scene: ' + path); return null; }
    await breathe();
    scene.updateMatrixWorld(true);
    let skinned = false;
    scene.traverse((o) => { if (o.isSkinnedMesh) skinned = true; });
    if (state.ctx.assets.stow) state.ctx.assets.stow(path);          // 푼 것을 들고 있는 동안 받은 바이트는 힙에 두지 않는다
    return { scene, animations: gltf.animations || [], skinned };
  } catch (err) {
    warn('GLB parse failed: ' + path + ' (' + (err && err.message ? err.message : err) + ')');
    return null;
  }
}

function retain(obj) {
  obj.traverse((o) => {
    if (o.geometry) addRef(o.geometry);
    const mats = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
    for (const m of mats) {
      addRef(m);
      for (const k of TEX_KEYS) if (m[k] && m[k].isTexture) addRef(m[k]);
    }
  });
}

function addRef(r) { state.refs.set(r, (state.refs.get(r) || 0) + 1); }

/** 원본의 약속. 받지 못한 것은 쥐고 있지 않는다: 다음에 부르면 다시 받는다 (몰아치지 않게 막는 일은 core/assets.js 가 한다) */
function sourceOf(path) {
  let p = state.glb.get(path);
  if (!p) {
    state.glb.set(path, p = parseGLB(path));
    p.then((src) => { if (!src && state.glb.get(path) === p) state.glb.delete(path); }, () => {});
  }
  return p;
}

/** → { scene, animations } | null.  path 는 assets/ 아래 상대 경로. 부를 때마다 scene 의 복제. */
export async function loadGLB(path) {
  const p = sourceOf(path), src = await p;
  if (!src) return null;
  if (state.glb.get(path) !== p) return loadGLB(path);          // 기다리는 사이에 forgetGLB 가 내려놓았다
  const scene = src.skinned ? SkeletonUtils.clone(src.scene) : src.scene.clone(true);
  retain(scene);
  return { scene, animations: src.animations };
}

/**
 * 나눠 준 복제가 하나도 남지 않은 원본을 내려놓는다 (영웅 한 명 = 도형과 1536² 질감, 약 14 MB). 받은 바이트는 assets 가 Blob 으로 맡아 두므로(stow) 다시 부르면 풀기만 한다.
 * 부르는 쪽이 모든 복제를 disposeObject 로 치운 뒤에 부른다
 */
export async function forgetGLB(path) {
  const p = state.glb.get(path), src = p && await p;
  if (!src || state.peeked.has(path) || state.glb.get(path) !== p) return false;
  let busy = false;
  const own = new Set();
  src.scene.traverse((o) => {
    if (o.geometry) { own.add(o.geometry); if (state.refs.has(o.geometry)) busy = true; }
    for (const m of Array.isArray(o.material) ? o.material : o.material ? [o.material] : []) {
      own.add(m);                                               // 배우가 제 재질로 바꿔 입은 원본 재질은 참조 수가 줄지 않는다: 도형으로만 판정한다
      for (const k of TEX_KEYS) if (m[k] && m[k].isTexture) own.add(m[k]);
    }
  });
  if (busy) return false;
  state.glb.delete(path);
  for (const r of own) {
    state.refs.delete(r);
    r.dispose();
    const im = r.isTexture && ((r.userData && r.userData.full) || r.image);
    if (im && typeof im.close === 'function') im.close();       // 풀어 둔 그림(ImageBitmap)은 쓰레기 치우기를 기다리지 않고 바로 놓는다
  }
  return true;
}

/** 쓰는 곳이 남지 않은 원본을 모두 내려놓는다 (경기장을 치운 뒤: 그 경기장에만 서던 소품) */
export function sweepGLB() { for (const path of [...state.glb.keys()]) if (!state.peeked.has(path)) forgetGLB(path).catch(() => {}); }

/** 원본을 복제 없이 본다 (경계 상자 · 메시 목록을 읽을 때). 고치지 않는다. */
export async function peekGLB(path) {
  state.peeked.add(path);
  return sourceOf(path);
}

function makeCanvas(w, h) {
  if (typeof document !== 'undefined') {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    return c;
  }
  return typeof OffscreenCanvas === 'function' ? new OffscreenCanvas(w, h) : null;
}

function applyTexOpts(tex, o) {
  if (o.srgb) tex.colorSpace = THREE.SRGBColorSpace;
  else tex.colorSpace = THREE.NoColorSpace;
  tex.flipY = !!o.flipY;
  if (o.repeat) { tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping; }
  tex.generateMipmaps = o.mips !== false;
  tex.minFilter = o.mips !== false ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  const r = renderer();
  const gpuMax = r ? r.capabilities.getMaxAnisotropy() : 1;
  const q = quality();
  const qMax = q && q.anisotropy ? q.anisotropy : 16;
  tex.anisotropy = Math.max(1, Math.min(o.aniso || 1, gpuMax, qMax));
  tex.needsUpdate = true;
  return tex;
}

/** 큰 그림을 textureMaxSize 로 줄인다 (17.1절). */
function fitImage(img, cap = Infinity) {
  const q = quality();
  const max = Math.min(cap, q && q.textureMaxSize ? q.textureMaxSize : 2048);
  const w = img.naturalWidth || img.width, h = img.naturalHeight || img.height;
  if (!(w > max || h > max)) return img;
  const s = max / Math.max(w, h);
  const c = makeCanvas(Math.max(1, Math.round(w * s)), Math.max(1, Math.round(h * s)));
  if (!c) return img;
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  return c;
}

/** → THREE.Texture | null.  opts = { srgb: true, repeat: false, flipY: false, mips: true, aniso: 4, max: 긴 변의 상한 px (없으면 품질의 textureMaxSize 만) } */
export async function loadTexture(path, opts = {}) {
  const o = { ...TEX_DEFAULTS, ...opts };
  const key = path + '|' + (o.srgb ? 1 : 0) + (o.repeat ? 1 : 0) + (o.flipY ? 1 : 0) + (o.mips ? 1 : 0) + o.aniso + (o.max ? 'm' + o.max : '');
  if (!state.tex.has(key)) {
    state.tex.set(key, (async () => {
      if (!state.ctx || !state.ctx.assets) return null;
      const img = await state.ctx.assets.image(path);
      if (!img) return null;
      try {
        return applyTexOpts(new THREE.Texture(fitImage(img, o.max || Infinity)), o);
      } catch (err) {
        warn('texture failed: ' + path + ' (' + (err && err.message ? err.message : err) + ')');
        return null;
      }
    })());
  }
  const p = state.tex.get(key), tex = await p;
  if (tex) addRef(tex); else if (state.tex.get(key) === p) state.tex.delete(key);
  return tex;
}

/** → THREE.CanvasTexture.  draw(ctx2d, w, h). 대역 질감을 그리는 공용 도우미. opts 는 loadTexture 와 같다 */
export function canvasTexture(w, h, draw, opts = {}) {
  const o = { ...TEX_DEFAULTS, ...opts };
  const c = makeCanvas(Math.max(1, w | 0), Math.max(1, h | 0));
  if (c && typeof draw === 'function') draw(c.getContext('2d'), c.width, c.height);
  const tex = new THREE.CanvasTexture(c);
  return applyTexOpts(tex, o);
}

function release(r) {
  const n = state.refs.get(r);
  if (n === undefined) { r.dispose(); return; }
  if (n <= 1) { state.refs.delete(r); r.dispose(); return; }
  state.refs.set(r, n - 1);
}

/** obj 아래의 geometry · material · texture 를 치운다. 캐시가 나눠 준 것은 참조 수가 0 이 될 때. */
export function disposeObject(obj) {
  if (!obj) return;
  const seen = new Set();
  obj.traverse((o) => {
    if (o.geometry && !seen.has(o.geometry)) { seen.add(o.geometry); release(o.geometry); }
    if (o.isInstancedMesh && typeof o.dispose === 'function' && !seen.has(o)) { seen.add(o); o.dispose(); }
    const mats = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
    for (const m of mats) {
      if (seen.has(m)) continue;
      seen.add(m);
      for (const k of TEX_KEYS) {
        const t = m[k];
        if (t && t.isTexture && !seen.has(t)) { seen.add(t); release(t); }
      }
      if (m.uniforms) {
        for (const u of Object.values(m.uniforms)) {
          const t = u && u.value;
          if (t && t.isTexture && !seen.has(t)) { seen.add(t); release(t); }
        }
      }
      release(m);
    }
  });
  if (obj.parent) obj.parent.remove(obj);
}
