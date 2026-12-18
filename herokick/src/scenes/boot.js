// src/scenes/boot.js — 렌더 · UI · 소리 모듈 여섯을 "그때 받아" 만든다 (ARCHITECTURE 12.8 · 18.3절).
// 받지 못하면 ?dev=1 에서만 빈 구현(src/dev/nullmods.js)으로 대신하고 __hk.stubs 에 남긴다. 아니면 던져서 오류 화면.

const SLOTS = [
  ['stage', '../gfx/stage.js', 'Stage'],
  ['chars', '../gfx/chars.js', 'Chars'],
  ['fx', '../gfx/fx/index.js', 'Fx'],
  ['camera', '../gfx/camera.js', 'CameraDirector'],
  ['ui', '../ui/index.js', 'UI'],
  ['audio', '../audio/index.js', 'AudioSys'],
];

function stubList() {
  const hk = typeof window !== 'undefined' ? window.__hk : null;
  return hk && Array.isArray(hk.stubs) ? hk.stubs : [];
}

async function loadClass(ctx, key, path, name) {
  try {
    const Cls = (await import(path))[name];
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
    const mod = await import('../gfx/gltf.js');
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
    return null;
  },
  async exit() {},
};
