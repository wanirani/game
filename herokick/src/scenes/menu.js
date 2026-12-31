// src/scenes/menu.js — 메뉴 장면 (ARCHITECTURE 11.8 · 16.1절).
//# allFunctionsCalledOnLoad
// ui.flow() 가 준 Intent 가 경기면 scenes.go('match', intent) → 끝나면 ui.after(summary, intent) 로 다음 Intent
// (summary 가 null 이면 일시정지의 "메뉴로" — 모드마다 돌아갈 곳은 ui 가 정한다: 대진표 · 수련 목록 · 메뉴).
// ?demo=1 이면 흐름을 건너뛰고 AI 대 AI 관전 경기를 끝없이 잇는다. 아무 키나 화면을 누르면 ui.flow('title') 로.
// 타이틀을 가만히 두면(Intent 'attract') 같은 관전 경기를 "시연 중" 띠와 함께 40초쯤 틀고 타이틀(인트로)로 돌아간다 — 오락실의 시연 화면.
// ctx.loadSim: 컵의 다른 경기(화면 없는 시뮬레이션)에 ui 가 쓰는 시뮬레이션 모듈. ui 는 src/sim 을 들여올 수 없고(2.2절),
// 타이틀까지 받는 양(17.4절)에 시뮬레이션이 들지 않게 장면이 글자 그대로의 import() 로 준다. 경기를 열기 전에 미리 받아
// 로딩 막대의 앞부분(0 … 0.3)으로 보여 준다 — 경기 장면의 import 는 그때 이미 받은 모듈을 쓴다.

import { matchIntentFromParams, warnParam } from '../core/params.js';
import { makeRng, randPick } from '../core/rng.js';
import { loadSheets } from '../core/sheets.js';
import { breathe } from '../core/slice.js';
import { again } from '../core/retry.js';

const NOT_STARTABLE = ['vs', 'loading', 'pause', 'halftime', 'result'];
const ATTRACT_MS = 40000;  // 시연 경기를 보여 주는 시간 (경기가 실제로 도는 동안만 센다)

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

/** 시뮬레이션 모듈 (한 번 받으면 같은 것) */
function provideSim(ctx) {
  if (!ctx.loadSim) {
    let p = null;
    ctx.loadSim = () => {
      if (!p) p = again(() => import('../sim/index.js')).catch((err) => { p = null; throw err; });
      return p;
    };
  }
}

/** 경기를 열기 전: 로딩 화면을 띄우고 시뮬레이션 모듈을 미리 받는다 (실패하면 경기 장면이 다시 받으며 오류를 낸다) */
async function prepareMatch(ctx) {
  if (ctx.params.mock) return;
  await loadSheets('menu');       // 타이틀에서 바로 시연으로 오면 로딩 화면의 스타일시트가 아직 없을 수 있다 (core/sheets.js)
  ctx.ui.loading(0.02, ctx.ui.t('loading.match'));
  try { await ctx.loadSim(); } catch { /* 경기 장면이 같은 import 로 다시 받는다 */ }
  ctx.ui.loading(0.3, ctx.ui.t('loading.match'));
}

/**
 * 시연: 관전 경기를 잇고, 그 위의 띠 · 깜빡이는 안내 · 누름 · 시간 재기는 ui/intro.js 의 attract() 가 맡는다.
 * 눌리면('input') 바로, ATTRACT_MS 가 지나면('loop') 인트로부터 다시 — ui.titleCue 로 타이틀에 알리고 메뉴 장면을 다시 연다.
 */
async function runAttract(ctx, my) {
  const back = (cue) => {
    ctx.ui.titleCue = cue || null;
    ctx.scenes.go('menu', { screen: 'title', noDemo: true }).catch((err) => ctx.debug.fatal('core', err));
  };
  let intro = null;
  try { intro = await import('../ui/intro.js'); } catch { /* 연출을 못 받으면 타이틀로 돌아간다 */ }
  if (my !== token) return;
  if (!intro) { back(); return; }
  await intro.attract(ctx, {
    ms: ATTRACT_MS,
    alive: () => my === token,
    back,
    match: async (i, over) => {
      await prepareMatch(ctx);
      return my !== token || over() ? null : ctx.scenes.go('match', demoIntent(ctx, i));
    },
  });
}

async function runFlow(ctx, my, arg) {
  let intent;
  if (arg && arg.after) intent = await ctx.ui.after(arg.after.summary, arg.after.intent);
  else intent = await ctx.ui.flow(startScreen(ctx, arg));
  while (my === token && intent) {
    if (intent.type === 'match') {
      ctx.bus.emit('match', { phase: 'prepare', intent });       // 시작을 누른 때부터 화면의 노래가 잦아든다 (audio/index.js). 타이틀의 시연은 알리지 않는다: 노래가 이어진다
      await prepareMatch(ctx);
      if (my !== token) return null;
      const summary = await ctx.scenes.go('match', intent);
      await breathe(0);                                          // 경기를 치우는 일과 결과를 셈하는 일은 다른 토막에서
      if (my !== token) return null;
      intent = await ctx.ui.after(summary || null, intent);      // null = 일시정지 메뉴의 "메뉴로"
    } else if (intent.type === 'menu') {
      intent = await ctx.ui.flow('menu');
    } else if (intent.type === 'attract') {
      await runAttract(ctx, my);
      return null;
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
    provideSim(ctx);
    const demo = ctx.params.demo && !(arg && arg.noDemo) && !(arg && arg.after);
    return demo ? runDemo(ctx, my) : runFlow(ctx, my, arg);
  },
  async exit() {},
};
