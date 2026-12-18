// src/scenes/menu.js — 메뉴 장면 (ARCHITECTURE 11.8 · 16.1절).
// ui.flow() 가 준 Intent 가 경기면 scenes.go('match', intent) → 끝나면 ui.after(summary, intent) 로 다음 Intent.
// ?demo=1 이면 흐름을 건너뛰고 AI 대 AI 관전 경기를 끝없이 잇는다. 아무 키나 화면을 누르면 ui.flow('title') 로.

import { matchIntentFromParams, warnParam } from '../core/params.js';
import { makeRng, randPick } from '../core/rng.js';

const NOT_STARTABLE = ['vs', 'loading', 'pause', 'halftime', 'result'];

let token = 0;            // 지금 살아 있는 메뉴 흐름의 번호. 다시 들어오면 옛 흐름은 스스로 멈춘다

function startScreen(ctx, arg) {
  const screen = (arg && arg.screen) || ctx.params.screen || 'title';
  if (!NOT_STARTABLE.includes(screen)) return screen;
  warnParam([], 'screen', screen, 'screen');
  return 'title';
}

/** demo 의 i 번째 경기: 시드 seed + i, 팀 둘과 경기장은 makeRng(seed + i, 'demo') (16.1절) */
export function demoIntent(ctx, i) {
  const seed = (Number(ctx.params.seed) || 0) + i;
  const rng = makeRng(seed, 'demo');
  const teams = ctx.data.listTeams();
  const home = randPick(rng, teams).id;
  const rest = teams.filter((t) => t.id !== home);
  const away = randPick(rng, rest).id;
  const pitch = randPick(rng, ctx.data.listPitches()).id;
  const p = { ...ctx.params, home, away, pitch, seed, human: 'none', mode: 'demo', special: undefined, do: undefined };
  return matchIntentFromParams(p, ctx.settings, ctx.save);
}

/** 관전 중 아무 키 · 누름 → 메뉴를 title 부터 다시 연다. → 듣기를 푸는 함수 */
function listenInterrupt(ctx) {
  if (typeof window === 'undefined') return () => {};
  const onAny = (ev) => {
    if (ev.type === 'keydown' && (ev.code === 'Backquote' || ev.altKey || ev.ctrlKey || ev.metaKey)) return;   // 디버그 키는 빼고
    off();
    ctx.scenes.go('menu', { screen: 'title', noDemo: true }).catch((err) => ctx.debug.fatal('core', err));
  };
  const off = () => {
    window.removeEventListener('keydown', onAny, true);
    window.removeEventListener('pointerdown', onAny, true);
  };
  window.addEventListener('keydown', onAny, true);
  window.addEventListener('pointerdown', onAny, true);
  return off;
}

async function runDemo(ctx, my) {
  const off = listenInterrupt(ctx);
  try {
    for (let i = 0; my === token; i++) {
      const summary = await ctx.scenes.go('match', demoIntent(ctx, i));
      if (my !== token || summary === null) return null;
    }
  } finally {
    off();
  }
  return null;
}

async function runFlow(ctx, my, arg) {
  let intent;
  if (arg && arg.after) intent = await ctx.ui.after(arg.after.summary, arg.after.intent);
  else intent = await ctx.ui.flow(startScreen(ctx, arg));
  while (my === token && intent) {
    if (intent.type === 'match') {
      const summary = await ctx.scenes.go('match', intent);
      if (my !== token) return null;
      intent = summary ? await ctx.ui.after(summary, intent) : await ctx.ui.flow('title');   // null = 일시정지 메뉴의 나가기
    } else if (intent.type === 'menu') {
      intent = await ctx.ui.flow('title');
    } else {
      return null;     // 'quit'
    }
  }
  return null;
}

export default {
  id: 'menu',
  async enter(ctx, arg) {
    const my = ++token;
    const demo = ctx.params.demo && !(arg && arg.noDemo) && !(arg && arg.after);
    return demo ? runDemo(ctx, my) : runFlow(ctx, my, arg);
  },
  async exit() {},
};
