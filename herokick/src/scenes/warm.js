// src/scenes/warm.js — 메뉴에서 쉬는 동안 다음 경기에 쓸 것을 하나씩 미리 받는다 (ARCHITECTURE 12.8절). 경기를 누른 뒤에 기다리는 시간이 그만큼 준다.
//# allFunctionsCalledOnLoad
//   warmMatch(ctx, { tier, special, squads })   tier = 도전 모드의 리그 단계 (0 동네 …). 없으면 영웅들의 경기. special = 내 선수가 필살기를 쓰는 도전 모드의 경기.
//   squads = 다음 경기의 두 팀 [[선수 정의 다섯], [다섯]]: 그 사람들의 얼굴과 동작을 미리 마련한다 (chars/idle.js)
// 두 줄로, 하나를 받고 풀 때마다 GAP 만큼 쉬며 받고, 경기가 시작되면 멈춘다 (남은 것은 경기의 load 가 받는다: 받은 약속을 같이 쓰므로 두 번 받지 않는다).
// 여기서 받은 것은 모두 경기가 스스로도 받는 것이다 — 실패해도, 부르지 않아도 경기는 그대로다.

const GAP = 40;
const rest = (ms) => new Promise((ok) => { setTimeout(ok, ms); });
const pack = (n) => 'audio/pack/' + n + '.mp3';
const done = new Set();
let line = null, wants = [];

/** 셈하는 일은 그림 사이에 남는 틈에만: gap(ms) 은 ms 넘게 남은 틈에 true, 경기를 열기 시작했으면 false */
function idle(ctx) {
  const n = ctx.chars && ctx.chars.loads; let hole = null;
  return async (ms = 4) => {
    while (!ctx.match && !(ctx.chars && ctx.chars.loads !== n)) {
      if (hole && hole.timeRemaining() >= ms) return true;
      hole = await new Promise((go) => { if (typeof requestIdleCallback === 'function') requestIdleCallback(go); else setTimeout(() => { const t = performance.now() + 9; go({ timeRemaining: () => t - performance.now() }); }, GAP); });
    }
    return false;
  };
}
const ahead = (ctx, squads) => () => { if (ctx.chars && ctx.chars.ahead) return ctx.chars.ahead(idle(ctx), squads); };

/** 모두의 경기: 모듈은 작은 것부터 하나씩 (한꺼번에 읽어 들이면 메뉴가 멈칫한다) */
const common = (ctx) => [
  () => import('../sim/actions.js'), () => import('../sim/ai/index.js'), () => import('../sim/specials/index.js'), () => import('../sim/index.js'), () => import('./match.js'),
  () => import('../gfx/chars/motion.js'), () => ctx.chars && ctx.chars.ensureLib && ctx.chars.ensureLib(),
  () => import('../gfx/fx/feel.js'), () => import('../gfx/fx/shotfx.js'), () => import('../gfx/fx/ents.js'), () => import('../gfx/fx/defensefx.js'), () => import('../gfx/replay.js'),
  () => import('../ui/notices.js'), () => import('../ui/hudhelp.js'), () => import('../ui/touch.js'),
  () => import('../audio/matchfx.js'), () => import('../audio/stands.js'), () => import('../gfx/fx/marks.js').then((m) => { m.atlasAhead(idle(ctx)); }),
  () => ctx.assets.json('props/layouts.json'), () => ctx.assets.buffer(pack('sfx_play')),
];

const career = (ctx, tier) => [
  () => ctx.assets.buffer('chars/generic.glb'), () => ctx.assets.buffer('chars/men/men.bin'), () => import('../gfx/stage/venue.js'), () => import('../ui/misline.js'),
  ...(tier <= 1 ? [() => ctx.assets.buffer(pack('town')), () => ctx.assets.buffer(pack('calls'))] : [() => ctx.assets.buffer(pack('calls')), () => ctx.assets.buffer(pack('support'))]),
  () => ctx.assets.buffer('tex/crowd/fans.webp').then(() => ctx.assets.stow('tex/crowd/fans.webp')),
];

const hero = (ctx) => [() => ctx.assets.buffer(pack('sfx_special')), () => ctx.assets.buffer(pack('crowd_l')), () => ctx.assets.buffer(pack('support')), () => ctx.assets.buffer('tex/crowd/fans.webp').then(() => ctx.assets.stow('tex/crowd/fans.webp'))];

/** 다 받으면 끝나는 약속. 몇 번을 불러도 같은 두 줄로만 받는다 */
export function warmMatch(ctx, { tier = null, special = false, squads = null } = {}) {
  if (!ctx || !ctx.assets) return Promise.resolve();
  const key = tier === null ? 'hero' : tier <= 1 ? 'town' : 'league';
  for (const [k, list] of [['common', () => common(ctx)], [key, () => (tier === null ? [...hero(ctx), ahead(ctx, null)] : career(ctx, tier))], ...(squads ? [[squads.flat().map((d) => d.id).join(), () => [ahead(ctx, squads)]]] : []), ...(special ? [['special', () => [() => ctx.assets.buffer(pack('sfx_special'))]]] : [])]) if (!done.has(k)) { done.add(k); wants.push(...list()); }
  if (!line) {
    const one = async () => {
      while (wants.length && !ctx.match) {
        try { await wants.shift()(); } catch { /* 경기가 다시 받는다 */ }
        await rest(GAP);
      }
    };
    line = Promise.all([one(), one()]).then(() => { wants = []; line = null; });
  }
  return line;
}
