// src/ui/flow.js — 메뉴 흐름 (ARCHITECTURE 1.10 · 12.6절, GDD 16.1). 담당 ui.
//# allFunctionsCalledOnLoad
// 타이틀 → 메인 메뉴 → 빠른 대전 | 관전: 내 팀 → 상대 팀(무작위 가능) → 경기장(무작위 가능) → 경기 설정 → VS → Intent{match}.
// 한 번 고른 사람의 빠른 대전은 VS 에서 시작한다(메뉴에서 두 번 누르면 킥오프). 바꿀 것이 있으면 그 화면의 작은 단추 넷으로 하나만 연다 (POLISH_SPEC 7.1).
// 컵 대회 · 드림팀 · 수련은 그 화면 모듈(screens/cup.js · dream.js · practice.js)이 자기 흐름을 가진다 — 처음 열 때 import() 로 받는다.
// 경기 뒤(after): 모드마다 결과 화면 → 다시 하기 | 메뉴, 컵이면 대진표로, 수련이면 과제 결과로. 뒤로 가기는 늘 앞 단계로 간다.

import { BALANCE, listTeams } from '../data/index.js';
import { makeRng, randPick } from '../core/rng.js';
import { cleanSetting } from '../core/save.js';
import { loadSheets } from '../core/sheets.js';
import { again } from '../core/retry.js';
import title from './screens/title.js';

/** 타이틀 뒤에 받는 화면 (타이틀까지 받는 양을 줄인다 — 17.4절): 모드 화면은 처음 열 때, 나머지는 warmScreens 가 미리 */
const LAZY = Object.freeze(Object.fromEntries(Object.entries({
  menu: () => import('./screens/menu.js'),
  vs: () => import('./screens/vs.js'),
  loading: () => import('./screens/loading.js'),
  halftime: () => import('./screens/halftime.js'),
  cup: () => import('./screens/cup.js'),
  dream: () => import('./screens/dream.js'),
  practice: () => import('./screens/practice.js'),
  career: () => import('./screens/career.js'),
  teamselect: () => import('./screens/teamselect.js'),
  pitchselect: () => import('./screens/pitchselect.js'),
  matchoptions: () => import('./screens/matchoptions.js'),
  result: () => import('./screens/result.js'),
  pause: () => import('./screens/pause.js'),
  help: () => import('./screens/help.js'),
  settings: () => import('./screens/settings.js'),
  about: () => import('./screens/about.js'),
  perf: () => import('./screens/perf.js'),      // [P] 끊김 기록
}).map(([name, load]) => [name, once(load)])));

/** 받은 모듈의 약속을 쥐고 있는다. import() 를 다시 부르면 브라우저가 딸린 모듈을 하나씩 다시 짚어, 바쁜 경기 화면에서는 여는 데 몇 프레임이 더 든다. 잠깐 끊긴 것은 두 번 더 해 보고(core/retry.js), 그래도 실패하면 다음에 다시 받는다 */
function once(load) {
  let job = null;
  return () => job || (job = again(load).catch((e) => { job = null; throw e; }));
}

/**
 * 화면 이름 → Promise<(ui, params) => Promise>. 모르는 이름은 title (타이틀까지의 길에 있는 화면은 그것 하나다).
 * 타이틀 말고는 메뉴의 스타일시트(core/sheets.js)와 새 화면의 한 벌(stagekit.js)까지 다 받은 뒤에 준다 — 맨 글자가 번쩍이지 않는다.
 */
export async function screenFn(name, ui) {
  if (name === 'title' || !LAZY[name]) return title;
  warmScreens(ui);
  const [mod] = await Promise.all([LAZY[name](), loadSheets('menu'), ui ? ui.k2() : null]);
  return mod.default;
}

let warmed = null;
/**
 * 메뉴 · 경기에서 쓸 화면과 스타일시트를 미리 받는다 (한 번). 타이틀이 누름을 받기 시작할 때 부른다 — 못 받은 것은 그 화면을 열 때 다시 받는다.
 * 차례: 메뉴의 스타일시트 · 한 벌 · 메인 메뉴와 그 그림(menupics.js 의 warmMain) → 나머지 화면 → 경기의 스타일시트와 이펙트 · 카메라 · HUD(scenes/late.js). 모드 화면과 다른 그림은 메인 메뉴가 뜬 뒤에 (warmMode · menupics.js 의 warmIdle)
 */
export function warmScreens(ui) {
  if (warmed || typeof document === 'undefined') return;
  warmed = Promise.all([loadSheets('menu'), LAZY.menu(), LAZY.loading(), ui ? ui.k2() : null, ui ? import('./menupics.js').then((m) => { m.warmMain(ui.ctx); }) : null])
    .then(([, , load]) => { if (ui) ui.ld = load; return Promise.all(['teamselect', 'pitchselect', 'matchoptions', 'vs', 'settings', 'help', 'pause', 'result', 'halftime'].map((n) => LAZY[n]())); })
    .then(() => Promise.all([loadSheets('match'), ui && ui.ctx.loadLate ? ui.ctx.loadLate() : null]))
    .catch(() => { warmed = null; });
}

/** 메인 메뉴의 한 줄(menu.js 의 모드 이름)로 들어갈 때 필요한 모듈을 미리 받는다: 그 줄을 고른 순간, 그리고 메뉴에서 쉬는 동안 하나씩 — 처음 들어갈 때 칼날이 기다리지 않게 */
export const warmMode = (id) => (['cup', 'dream', 'practice', 'career'].includes(id) ? LAZY[id]().catch(() => {}) : Promise.resolve());

/** 모드 화면 모듈 (runCup · afterCup · runDream · runPractice · afterPractice …). ui 를 주면 스타일시트와 새 화면의 한 벌까지 받은 뒤에 준다 (주소로 바로 연 화면) */
export async function modeModule(name, ui = null) {
  if (!ui) return LAZY[name]();
  warmScreens(ui);
  return (await Promise.all([LAZY[name](), loadSheets('menu'), ui.k2()]))[0];
}

export const HALF_OPTIONS = Object.freeze((BALANCE.match.halfOptions || [60, 120, 180]).slice());
export const DIFFICULTIES = Object.freeze(Object.keys(BALANCE.ai.difficulty));

/** 사람이 쓰는 장치: 주소의 device(시험용) → 마지막으로 만진 장치(터치면 'touch'). 'kb' 는 게임패드도 함께 읽는다 */
export function humanDevice(ctx) {
  if (ctx.params && ctx.params.device) return ctx.params.device;
  return ctx.input && ctx.input.lastDevice === 'touch' ? 'touch' : 'kb';
}

/**
 * 설정에서 경기 설정으로 가는 값(8.1절의 options.cutin · autoSwitch · replay · recvAssist · flightSlow). 저장소나 주소에서 온 값이
 * 틀려도(모르는 글자) 경기를 막지 않게 기본값으로 바꾼다 → { cutin, autoSwitch, replay, saveReplay, recvAssist, flightSlow }
 */
export function matchPrefs(settings) {
  const S = settings || {};
  const opt = BALANCE.modes.options;
  const replay = cleanSetting('replay', S.replay) || 'goal';
  return {
    cutin: cleanSetting('cutin', S.cutin) || opt.cutin,
    autoSwitch: cleanSetting('autoSwitch', S.autoSwitch) || opt.autoSwitch,
    replay,                                    // 다시 보기 (FEEL F-12). 'off' 면 골 뒤의 다시보기 창(150틱)도 없다
    saveReplay: replay === 'goalSave',         // 슈퍼세이브 뒤에도 (sim 의 창 — specials/saveview.js, 그림 — gfx/replay.js)
    recvAssist: cleanSetting('recvAssist', S.recvAssist) || opt.recvAssist,     // 받기 도움 (PLAY3 2.1)
    flightSlow: cleanSetting('flightSlow', S.flightSlow) || opt.flightSlow,     // 필살 슛 보여 주기 (PLAY3 2.7)
  };
}

/** 컵 · 드림팀 · 수련이 만든 Intent 에도 '다시 보기 · 받기 도움 · 필살 슛 보여 주기' 설정을 넣는다 (그쪽이 정했으면 그대로) */
function withReplay(ui, intent) {
  const c = intent && intent.type === 'match' && intent.config;
  if (!c) return intent;
  const { replay, saveReplay, recvAssist, flightSlow } = matchPrefs(ui.ctx.settings);
  return { ...intent, config: { ...c, options: { replay, saveReplay, recvAssist, flightSlow, ...c.options } } };
}

/** 경기 시드: 메뉴에서 연 경기는 그때의 시계로 (같은 시드 → 같은 경기는 시험이 주소의 seed 로 본다) */
export function freshSeed() { return (Date.now() % 2147483647) >>> 0; }

/** 아직 고른 적이 없는 사람의 첫 경기: 쉬움, 전후반 1분씩. 한 번 고르면 그 뒤로는 고른 것이 앞선다 (규칙의 기본값은 balance.js 그대로다) */
export const FIRST = Object.freeze({ diff: 'easy', half: 60 });

/** 지난번에 고른 것(save 'last')을 데이터에 맞게 거른 고르기 */
export function initialPick(data, last) {
  const teams = data.listTeams().map((x) => x.id);
  const pitches = data.listPitches().map((x) => x.id);
  const q = BALANCE.modes.quick;
  const opt = BALANCE.modes.options;
  const l = last || {};
  const teamOk = (v) => teams.includes(v) || /^dream[0-2]$/.test(v);
  const pick = {
    home: teamOk(l.home) ? l.home : (teams.includes('kor') ? 'kor' : teams[0]),
    away: teamOk(l.away) || l.away === 'random' ? l.away : (teams.includes('fra') ? 'fra' : teams[1]),
    pitch: l.pitch === 'random' || pitches.includes(l.pitch) ? l.pitch : (pitches.includes(q.defaultPitch) ? q.defaultPitch : pitches[0]),
    half: HALF_OPTIONS.includes(l.half) ? l.half : FIRST.half,
    diff: DIFFICULTIES.includes(l.diff) ? l.diff : FIRST.diff,
    hazards: typeof l.hazards === 'boolean' ? l.hazards : opt.hazards !== false,
    kiSpeed: l.kiSpeed === 'fast' ? 'fast' : 'normal',
    kiFull: typeof l.kiFull === 'boolean' ? l.kiFull : !!opt.kiStartFull,
    watch: false,
  };
  if (pick.home === pick.away) pick.away = teams.find((id) => id !== pick.home);
  return pick;
}

/**
 * save 'last' = 지난번에 고른 것(home · away · pitch …) + mode(마지막으로 한 모드) + why(바로 전에 보인 코치의 까닭). 바꾸는 칸만 고쳐 적고 나머지는 그대로 옮긴다:
 * 새 객체로 적으면 다른 쪽이 적은 칸이 한 경기 뒤에 사라진다
 */
export const keepLast = (save, more) => (save ? save.update('last', (old) => ({ ...(old && typeof old === 'object' ? old : null), ...more })) : false);
const lastOf = (save) => { const l = save ? save.get('last', null) : null; return l && typeof l === 'object' ? l : {}; };

/** 'dreamN' → N | -1 */
export function dreamSlotOf(value) {
  const m = /^dream([0-2])$/.exec(String(value || ''));
  return m ? Number(m[1]) : -1;
}

/**
 * 고르기 → 8.1절의 config 를 담은 Intent. 무작위 팀 · 경기장은 시드로 정한다(같은 시드 → 같은 상대 · 경기장).
 * dream = dreamteam.js 모듈 (드림팀을 고르지 않았으면 null 이어도 된다). 메뉴에서 연 경기는 입장(intro)을 보여 준다.
 */
export function buildQuickIntent(ctx, pick, seed, dream) {
  const rng = makeRng(seed, 'quick.pick');
  const nations = ctx.data.listTeams().map((x) => x.id);
  const side = (v, other) => {
    if (v === 'random') return randPick(rng, nations.filter((id) => id !== other));
    const slot = dreamSlotOf(v);
    if (slot >= 0 && dream) {
      const d = dream.loadDream(ctx.save, slot);
      if (d) return dream.toTeam(d);
      return nations[0];
    }
    return v;
  };
  const home = side(pick.home, null);
  const away = side(pick.away, typeof home === 'string' ? home : null);
  const pitches = ctx.data.listPitches().map((x) => x.id);
  const pitch = pick.pitch === 'random' ? randPick(rng, pitches) : pick.pitch;
  const prefs = matchPrefs(ctx.settings);
  const config = {
    home, away, pitch, ball: pick.ball || (ctx.settings || {}).ball,
    halfSeconds: pick.half,
    difficulty: pick.diff,
    seed: seed >>> 0,
    humans: pick.watch ? [] : [{ team: 0, device: humanDevice(ctx) }],
    mode: 'quick',
    options: {
      hazards: !!pick.hazards,
      kiSpeed: pick.kiSpeed === 'fast' ? 'fast' : 'normal',
      kiStartFull: !!pick.kiFull,
      cutin: prefs.cutin,
      autoSwitch: prefs.autoSwitch,
      replay: prefs.replay,
      saveReplay: prefs.saveReplay,
      recvAssist: prefs.recvAssist,
      flightSlow: prefs.flightSlow,
      golden: true,
      intro: true,
    },
    practice: null,
    headless: false,
    debug: false,
  };
  return { type: 'match', config, context: { mode: 'quick', cup: null, lesson: null, watch: !!pick.watch } };
}

/** 대결 화면의 작은 단추 하나 (내 팀 · 상대 · 경기장 · 설정): 그 화면만 열고 pick 을 고친다 → 바꾸었는가. 뒤로 나오면 그대로다 */
async function changeOne(ui, pick, what, dreams) {
  if (what === 'team') {
    const v = await ui.show('teamselect', { side: 0, watch: pick.watch, value: pick.home, dreams });
    if (!v) return false;
    if (v === pick.away) pick.away = pick.home;                            // 지금 상대인 팀을 골랐다: 두 팀이 자리를 바꾼다
    pick.home = v;
    return true;
  }
  if (what === 'foe') {
    const v = await ui.show('teamselect', { side: 1, watch: pick.watch, value: pick.away, taken: pick.home, dreams, random: true });
    if (v) pick.away = v;
    return !!v;
  }
  const draft = { ...pick };
  if (await ui.show(what === 'pitch' ? 'pitchselect' : 'matchoptions', { pick: draft, dreams, alone: true }) !== 'next') return false;
  Object.assign(pick, draft);
  return true;
}

/**
 * 빠른 대전 | 관전의 고르기: 팀 둘 → 경기장 → 경기 설정 → VS. 뒤로 가면 앞 단계, 첫 단계에서 뒤로 가면 null.
 * startStep: 0 내 팀 · 1 상대 팀 · 2 경기장 · 3 경기 설정 · 4 VS. preset = 고르기의 일부를 미리 정한 것(드림팀 화면의 { home: 'dream0' })
 * 4 에서 시작하면(지난번에 고른 것 그대로) VS 는 저절로 시작하지 않고, 뒤로 가면 메뉴다. 다섯 화면을 지나 온 때에는 5초 뒤에 저절로 시작한다.
 */
export async function pickMatch(ui, watch, startStep = 0, preset = null) {
  const ctx = ui.ctx;
  const dream = await again(() => import('./dreamteam.js'));
  const dreams = dream.listDreams(ctx.save);
  const pick = initialPick(ctx.data, lastOf(ctx.save));
  pick.watch = !!watch;
  if (preset) Object.assign(pick, preset);
  for (const k of ['home', 'away']) if (dreamSlotOf(pick[k]) >= 0 && !dreams[dreamSlotOf(pick[k])]) pick[k] = k === 'home' ? 'kor' : 'fra';
  if (pick.home === pick.away) pick.away = 'random';
  const total = 5, direct = startStep === 4;
  let step = startStep, seed = null, calm = direct;
  for (;;) {
    if (step === 0) {
      const v = await ui.show('teamselect', { side: 0, watch: pick.watch, value: pick.home, dreams, n: 1, total });
      if (!v) return null;
      if (preset && startStep > 0) startStep = 0;
      pick.home = v;
      if (pick.away === v) pick.away = 'random';
      step = 1;
    } else if (step === 1) {
      const v = await ui.show('teamselect', { side: 1, watch: pick.watch, value: pick.away, taken: pick.home, dreams, random: true, n: 2, total });
      if (!v) { if (preset && startStep === 1) return null; step = 0; continue; }
      pick.away = v;
      step = 2;
    } else if (step === 2) {
      const v = await ui.show('pitchselect', { pick, dreams, n: 3, total });
      if (v !== 'next') { step = 1; continue; }
      step = 3;
    } else if (step === 3) {
      const v = await ui.show('matchoptions', { pick, dreams, n: 4, total });
      if (v !== 'next') { step = 2; continue; }
      step = 4;
    } else {
      if (seed === null) seed = freshSeed();
      const intent = buildQuickIntent(ctx, pick, seed, dream);
      const v = await ui.show('vs', { intent, chips: true, auto: !calm, ...(direct ? null : { n: 5, total }) });
      if (v === 'team' || v === 'foe' || v === 'pitch' || v === 'opts') {
        calm = true;                                                       // 바꾸려고 들어간 사람을 재촉하지 않는다
        // 무작위 상대 · 경기장은 하나를 바꾸는 동안 그대로 있고, 무작위를 다시 고르면 새로 뽑는다
        if (await changeOne(ui, pick, v, dreams) && ((v === 'foe' && pick.away === 'random') || (v === 'pitch' && pick.pitch === 'random'))) seed = null;
        continue;
      }
      if (v !== 'go') { if (direct) return null; seed = null; step = 3; continue; }
      keepLast(ctx.save, { home: pick.home, away: pick.away, pitch: pick.pitch, half: pick.half, diff: pick.diff, hazards: pick.hazards, kiSpeed: pick.kiSpeed, kiFull: pick.kiFull, ball: pick.ball, mode: pick.watch ? 'watch' : 'quick' });
      return intent;
    }
  }
}

/** ui.flow(start) → Intent. start 는 16.1절의 screen 이름 (흐름이 시작할 수 없는 화면은 메뉴 장면이 title 로 바꾼다) */
export async function runFlow(ui, start = 'title') {
  ui.loading(null);
  let next = start || 'title';
  let last = lastOf(ui.ctx.save).mode || 'quick';                          // 메뉴는 마지막으로 한 모드에 선다. 이 자리에서 다녀온 화면이 있으면 그것이 앞선다
  for (let guard = 0; guard < 100000; guard++) {
    if (next !== 'menu' && next !== 'title') last = next;
    if (next === 'quick' || next === 'watch' || next === 'teamselect') {
      // 한 번이라도 고른 사람의 빠른 대전은 지난번의 두 팀으로 대결 화면에서 바로
      const intent = await pickMatch(ui, next === 'watch', next === 'quick' && lastOf(ui.ctx.save).home ? 4 : 0);
      if (intent) return intent;
      next = 'menu';
    } else if (next === 'pitchselect' || next === 'matchoptions' || next === 'vs') {
      const intent = await pickMatch(ui, false, next === 'pitchselect' ? 2 : next === 'matchoptions' ? 3 : 4);
      if (intent) return intent;
      next = 'menu';
    } else if (next === 'cup' || next === 'dream' || next === 'practice' || next === 'career') {
      const mod = await modeModule(next, ui);
      const run = next === 'cup' ? mod.runCup : next === 'dream' ? mod.runDream : next === 'career' ? mod.runCareer : mod.runPractice;
      const intent = await run(ui);
      if (intent) { keepLast(ui.ctx.save, { mode: next }); return withReplay(ui, intent); }
      next = 'menu';
    } else if (next === 'settings' || next === 'help') {
      const r = await ui.show(next);
      next = (r && r.to) || 'menu';                                        // 설정에서 저장을 불러왔으면 도전 모드의 칸 화면으로
    } else if (next === 'menu') {
      next = await ui.show('menu', { focus: last });
      if (!next) { next = 'menu'; await new Promise((r) => setTimeout(r, 60)); }      // 고르지 않고 닫혔다(다른 장면이 화면을 걷어 갔다): 쉬지 않고 되묻으면 쪽이 멎는다
    } else {
      // 타이틀을 가만히 두면 'attract': 메뉴 장면이 시연 경기를 틀고, 끝나면 타이틀을 다시 연다 (scenes/menu.js)
      const picked = await ui.show('title', { onReady: () => warmScreens(ui) });
      again(() => import('../core/store_wire.js')).then((m) => m.gameStore(ui.ctx)).catch(() => {});   // 설정과 기록을 저장소에 잇는다
      if (picked === 'attract') return { type: 'attract' };
      next = 'menu';
    }
  }
  return { type: 'menu' };
}

// ── 경기 뒤 ───────────────────────────────────────────────────────────────────

/** 사람 혼자 한 경기면 그 사람의 팀 0 | 1. 관전 · 두 사람이면 -1 */
export const soloTeam = (cfg) => { const h = (cfg && cfg.humans) || []; return h.length === 1 ? h[0].team : -1; };

/** 상대 쪽의 난이도 0 ~ 3 (balance.js ai.difficulty 의 차례). 컵은 [홈, 원정] 둘을 준다 */
const levelOf = (cfg, foe) => Math.max(0, DIFFICULTIES.indexOf(Array.isArray(cfg.difficulty) ? cfg.difficulty[foe] : cfg.difficulty));

/**
 * 전적: herokick.records 의 나라 팀 승 · 패 (빠른 대전 · 컵. 관전 · 수련 · 드림팀은 세지 않는다).
 * 두 쪽이 모두 여덟 나라면 이긴 상대도 적는다: beat = { 상대 나라: 이겨 본 가장 높은 난이도 0 ~ 3 } (POLISH_SPEC 7.4). 같은 칸의 다른 값은 그대로 옮긴다
 */
export function recordResult(save, summary, intent) {
  const cfg = intent && intent.config;
  const mode = (intent && intent.context && intent.context.mode) || (cfg && cfg.mode);
  if (!save || !summary || !cfg || (mode !== 'quick' && mode !== 'cup')) return false;
  const team = soloTeam(cfg);
  if (team < 0 || summary.winner === -1) return false;
  const side = team === 0 ? cfg.home : cfg.away, foe = team === 0 ? cfg.away : cfg.home;
  if (typeof side !== 'string') return false;
  const won = summary.winner === team, ids = listTeams().map((x) => x.id);
  return save.update('records', (old) => {
    const teams = old && old.teams && typeof old.teams === 'object' ? { ...old.teams } : {};
    const cur = teams[side] && typeof teams[side] === 'object' ? teams[side] : {};
    const row = { ...cur, w: (cur.w | 0) + (won ? 1 : 0), l: (cur.l | 0) + (won ? 0 : 1), cups: cur.cups | 0 };
    if (won && ids.includes(side) && ids.includes(foe)) {
      const beat = cur.beat && typeof cur.beat === 'object' ? cur.beat : {}, lv = levelOf(cfg, 1 - team);
      row.beat = { ...beat, [foe]: Math.max(lv, Number.isInteger(beat[foe]) ? beat[foe] : 0) };
    }
    teams[side] = row;
    return { v: 1, teams };
  });
}

/** 다음 상대: 아직 못 이긴 나라 가운데 하나, 다 이겼으면 남은 나라 가운데 하나 (씨앗으로). 내 팀과 방금 만난 상대는 빼고, 여덟 나라 밖으로 나가지 않는다 */
export function nextFoe(save, cfg, seed) {
  const me = Math.max(0, soloTeam(cfg)), mine = me ? cfg.away : cfg.home, met = me ? cfg.home : cfg.away;
  const rec = save ? save.get('records', null) : null, row = rec && rec.teams && typeof mine === 'string' ? rec.teams[mine] : null, beat = (row && row.beat) || {};
  const all = listTeams().map((x) => x.id).filter((id) => id !== mine && id !== met), fresh = all.filter((id) => !(id in beat));
  return randPick(makeRng(seed >>> 0, 'quick.next'), fresh.length ? fresh : all);
}

/** 코치의 한마디: 사람 혼자 한 경기에서 졌을 때만 { text, drill, key }. 같은 까닭이 잇달아 나오지 않게 key 를 last.why 에 적는다 (이기면 지운다) */
export async function coachOf(ui, summary, intent) {
  const save = ui.ctx.save, me = soloTeam(intent && intent.config);
  if (me < 0 || !summary || summary.winner < 0) return null;
  const was = lastOf(save).why || '';
  if (summary.winner === me) { if (was) keepLast(save, { why: '' }); return null; }
  const m = await again(() => import('./coach.js')).catch(() => null);
  const line = m ? m.coachLine(summary, me, false, { last: was, mem: m.SAID }) : null;
  if (line) keepLast(save, { why: line.key });
  return line;
}

/**
 * 코치의 '30초 해 보기' (POLISH_SPEC 7.5) → 짧은 과제의 Intent. 방금 뛴 팀으로 방금 만난 상대에게 해 보고, 끝나면 떠나온 결과 화면으로 돌아온다(backToResult).
 * 전적도 과제의 기록도 다시 적지 않는다. 과제를 받지 못하면 그 화면을 다시 연다
 */
export async function tryDrill(ui, summary, intent, coach) {
  const P = await again(() => import('./practice.js')).catch(() => null), back = { summary, intent, coach }, cfg = intent.config, me = soloTeam(cfg);
  if (!P) return backToResult(ui, back);
  const it = P.drillIntent(coach.drill, { home: me ? cfg.away : cfg.home, away: me ? cfg.home : cfg.away, device: humanDevice(ui.ctx), cutin: matchPrefs(ui.ctx.settings).cutin, ball: cfg.ball, short: true });
  it.context.back = back;
  return withReplay(ui, it);
}

/** 이미 적은 경기의 결과 화면을 다시 연다. back = { summary, intent, coach } */
export async function backToResult(ui, { summary, intent, coach }) {
  if (intent.context && intent.context.cup) return (await modeModule('cup', ui)).afterCup(ui, summary, intent, { coach });
  return quickResult(ui, summary, intent, coach, true);
}

/** 빠른 대전의 결과 화면과 그다음: 한 판 더 · 다음 상대 · 한 칸 쉽게 · 한 칸 어렵게 · 메뉴 → Intent */
async function quickResult(ui, summary, intent, coach, plainly = false) {
  const save = ui.ctx.save, choice = await ui.show('result', { summary, intent, coach, plainly });
  const cfg = intent && intent.config, context = (intent && intent.context) || { mode: 'quick', cup: null, lesson: null };
  if (!cfg) return runFlow(ui, 'menu');
  const seed = ((cfg.seed | 0) + 1) >>> 0;
  // 한 판 더 (F-38): 입장 없이 바로 킥오프. 한 칸 바꿔 다시도 같은 경기다: 난이도만 바뀌고 그 값이 last 에 남는다
  const same = (over) => ({ type: 'match', config: { ...cfg, seed, options: { ...cfg.options, intro: false }, ...over }, context });
  if (choice === 'try') return tryDrill(ui, summary, intent, coach);
  if (choice === 'again') return same(null);
  if (choice === 'easier' || choice === 'harder') {
    const k = levelOf(cfg, 1 - Math.max(0, soloTeam(cfg))) + (choice === 'easier' ? -1 : 1), difficulty = DIFFICULTIES[Math.min(DIFFICULTIES.length - 1, Math.max(0, k))];
    keepLast(save, { diff: difficulty });
    return same({ difficulty });
  }
  if (choice === 'next') {
    const foe = nextFoe(save, cfg, seed), side = soloTeam(cfg) === 1 ? 'home' : 'away';
    keepLast(save, { [side]: foe });
    return same({ [side]: foe, options: { ...cfg.options, intro: true } });      // 처음 보는 상대다: 입장부터
  }
  return runFlow(ui, 'menu');
}

/** ui.after(summary, intent) → Intent. summary = null 이면 일시정지의 "메뉴로" 로 나온 것 */
export async function afterMatch(ui, summary, intent) {
  const mode = (intent && intent.context && intent.context.mode) || (intent && intent.config && intent.config.mode) || 'quick';
  if (summary) recordResult(ui.ctx.save, summary, intent);
  if (mode === 'cup' && intent.context && intent.context.cup) return withReplay(ui, await (await modeModule('cup', ui)).afterCup(ui, summary, intent));
  if (mode === 'practice' && intent.context && intent.context.drill) return withReplay(ui, await (await modeModule('career', ui)).afterYard(ui, intent));      // 훈련장: 도전 모드의 그 자리로 (GROW_SPEC 4.10)
  if (mode === 'practice') return withReplay(ui, await (await modeModule('practice', ui)).afterPractice(ui, summary, intent));
  if (mode === 'career') return withReplay(ui, await (await modeModule('career', ui)).afterCareer(ui, summary, intent));
  if (!summary) return runFlow(ui, 'menu');
  return quickResult(ui, summary, intent, await coachOf(ui, summary, intent));
}
