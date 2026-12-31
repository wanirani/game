// src/core/scenes.js — 장면 전환 (ARCHITECTURE 11.8절).
//# allFunctionsCalledOnLoad
// 장면은 import('../scenes/' + id + '.js') 로 그때 받는다. go 는 지금 장면의 exit 를 기다린 뒤 enter 를 부르고, enter 의 값을 돌려준다.

import { again } from './retry.js';

export const SCENE_IDS = Object.freeze(['boot', 'menu', 'match', 'viewer', 'fxlab', 'stagelab', 'camlab', 'uilab', 'audiolab', 'simview']);

/** 이펙트 · 카메라 · HUD 없이 여는 장면. 나머지는 scenes/late.js 가 그 셋을 만든 뒤에 연다 */
const LIGHT = ['boot', 'menu'];

/** → { go(id, params) → Promise<result>, current } */
export function createScenes(ctx) {
  let current = null;        // { id, mod }
  let seq = 0;

  async function load(id) {
    const mod = await again(() => import('../scenes/' + id + '.js'));
    const scene = mod && mod.default;
    if (!scene || typeof scene.enter !== 'function') throw new Error('scenes: ' + id + '.js has no default scene');
    return scene;
  }

  async function go(id, params) {
    if (!SCENE_IDS.includes(id)) throw new Error('scenes: unknown scene ' + id);
    const my = ++seq;
    const [scene] = await Promise.all([load(id), LIGHT.includes(id) || !ctx.loadLate ? null : ctx.loadLate()]);
    if (current) {
      const prev = current;
      current = null;
      if (ctx.bus) ctx.bus.emit('scene', { id: prev.id, phase: 'exit' });
      try { if (typeof prev.mod.exit === 'function') await prev.mod.exit(ctx); } catch (err) {
        if (ctx.debug) ctx.debug.error('core', err); else console.error('[hk:core] scene exit:', err);
      }
    }
    if (my !== seq) return null;   // 그사이 다른 go 가 들어왔다
    current = { id, mod: scene };
    if (ctx.bus) ctx.bus.emit('scene', { id, phase: 'enter' });
    return scene.enter(ctx, params);
  }

  return {
    go,
    get current() { return current ? current.id : null; },
  };
}
