// src/scenes/late.js — 경기와 실험실에서만 쓰는 모듈 셋(이펙트 · 카메라 · HUD)을 타이틀 뒤에 받아 만든다 (ARCHITECTURE 12.8 · 17.4절).
//# allFunctionsCalledOnLoad
// 타이틀과 메뉴는 이 셋 없이 돈다: 그동안 ctx.fx · ctx.camera · ctx.ui.hud 는 null 이다 (쓰는 쪽은 모두 있는지 보고 쓴다).
// 메뉴가 미리 부르고(ui/flow.js 의 warmScreens), 메뉴가 아닌 장면은 core/scenes.js 가 기다린 뒤에 연다.

import { loadClass } from './boot.js';

let job = null;

async function make(ctx) {
  const [Fx, Camera] = await Promise.all([
    loadClass(ctx, 'fx', () => import('../gfx/fx/index.js'), 'Fx'),
    loadClass(ctx, 'camera', () => import('../gfx/camera.js'), 'CameraDirector'),
    ctx.ui && ctx.ui.loadHud ? ctx.ui.loadHud() : null,
  ]);
  if (!ctx.fx) ctx.fx = new Fx(ctx);
  if (!ctx.camera) ctx.camera = new Camera(ctx);
  const w = window.innerWidth, h = window.innerHeight, dpr = window.devicePixelRatio || 1;      // 그동안의 'resize' 를 듣지 못했다
  for (const m of [ctx.fx, ctx.camera, ctx.ui && ctx.ui.hud]) if (m) m.resize(w, h, dpr);
}

/** → Promise. 한 번만 만든다. 받지 못하면 다음에 다시 받는다 */
export function loadLate(ctx) {
  if (!job) { job = make(ctx); job.catch(() => { job = null; }); }
  return job;
}
