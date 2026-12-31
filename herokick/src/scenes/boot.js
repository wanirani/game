// src/scenes/boot.js — 타이틀까지 쓰는 렌더 · UI · 소리 모듈 넷을 "그때 받아" 만든다 (ARCHITECTURE 12.8 · 18.3절).
//# allFunctionsCalledOnLoad
// 경기와 실험실에서만 쓰는 이펙트 · 카메라 · HUD 는 late.js 가 타이틀 뒤에 만든다 (17.4절의 타이틀 예산): ctx.loadLate().
// 받지 못하면 ?dev=1 에서만 빈 구현(src/dev/nullmods.js)으로 대신하고 __hk.stubs 에 남긴다. 아니면 던져서 오류 화면.

import { again } from '../core/retry.js';

const SLOTS = [
  ['stage', '../gfx/stage.js', 'Stage'],
  ['chars', '../gfx/chars.js', 'Chars'],
  ['ui', '../ui/index.js', 'UI'],
  ['audio', '../audio/index.js', 'AudioSys'],
];

function stubList() {
  const hk = typeof window !== 'undefined' ? window.__hk : null;
  return hk && Array.isArray(hk.stubs) ? hk.stubs : [];
}

/** 모듈의 클래스 하나를 받는다. from = 글자 경로 또는 받는 함수 (scenes/late.js) */
export async function loadClass(ctx, key, from, name) {
  try {
    const Cls = (await again(() => (typeof from === 'function' ? from() : import(from))))[name];
    if (!Cls) throw new Error(name + ' not exported');
    return Cls;
  } catch (err) {
    if (!ctx.params.dev) throw err;
    console.warn('[hk:core] 빈 구현으로 대신함:', key, err);
    const stubs = stubList();
    if (!stubs.includes(key)) stubs.push(key);
    return (await import('../dev/nullmods.js')).NULLS[key];
  }
}

/** 진짜 Stage 가 섰을 때만 GLB 읽개를 붙인다 (13.1절). 빈 Stage 는 WebGL 이 없으므로 건너뛴다. */
async function initGltf(ctx) {
  const { isStub } = ctx.params.dev ? await import('../dev/nullmods.js') : { isStub: () => false };
  if (isStub(ctx.stage)) return;
  try {
    const mod = await again(() => import('../gfx/gltf.js'));
    if (typeof mod.initGltf === 'function') await mod.initGltf(ctx);
  } catch (err) {
    if (!ctx.params.dev) throw err;
    console.warn('[hk:core] GLB 읽개 없이 계속함:', err);
  }
}

export default {
  id: 'boot',
  async enter(ctx) {
    for (const [key, path, name] of SLOTS) {
      const Cls = await loadClass(ctx, key, path, name);
      ctx[key] = new Cls(ctx);
      if (key === 'stage') await initGltf(ctx);
    }
    ctx.loadLate = () => again(() => import('./late.js')).then((m) => m.loadLate(ctx));
    ctx.warmMatch = (o) => import('./warm.js').then((m) => m.warmMatch(ctx, o)).catch(() => {});
    return null;
  },
  async exit() {},
};
