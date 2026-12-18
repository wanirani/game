// src/ui/flow.js — 메뉴 흐름 (ARCHITECTURE 1.10 · 12.6절). 담당 ui.
// 타이틀 → 빠른 대전 | 관전 → 팀 고르기(나 · 상대) → 경기장 고르기(경기 시간 · 난이도) → Intent{match}.
// 경기 뒤: 결과 화면 → 다시 하기(같은 설정, 시드만 다음) | 메뉴로. 뒤로 가기는 앞 단계로 돌아간다.
// 기본판: 대회 · 드림팀 · 연습(cup · dream · practice)과 VS · 하프타임 화면은 아직 없다 — 그 이름으로 열면 타이틀로 간다.

import { matchIntentFromParams } from '../core/params.js';
import { BALANCE } from '../data/index.js';
import title from './screens/title.js';
import teamselect from './screens/teamselect.js';
import pitchselect from './screens/pitchselect.js';
import result from './screens/result.js';
import pause from './screens/pause.js';
import help from './screens/help.js';
import settings from './screens/settings.js';

/** ui.show(name) 가 부르는 화면들. 모르는 이름은 title */
export const SCREENS = Object.freeze({ title, menu: title, teamselect, pitchselect, matchoptions: pitchselect, result, pause, help, settings });

export const HALF_OPTIONS = Object.freeze((BALANCE.match.halfOptions || [60, 120, 180]).slice());
export const DIFFICULTIES = Object.freeze(Object.keys(BALANCE.ai.difficulty));

/** 지난번에 고른 것(save 'last')을 데이터에 맞게 거른 고르기 */
export function initialPick(data, last) {
  const teams = data.listTeams().map((x) => x.id);
  const pitches = data.listPitches().map((x) => x.id);
  const q = BALANCE.modes.quick;
  const l = last || {};
  const pick = {
    home: teams.includes(l.home) ? l.home : (teams.includes('kor') ? 'kor' : teams[0]),
    away: teams.includes(l.away) ? l.away : (teams.includes('fra') ? 'fra' : teams[1]),
    pitch: l.pitch === 'random' || pitches.includes(l.pitch) ? l.pitch : (pitches.includes(q.defaultPitch) ? q.defaultPitch : pitches[0]),
    half: HALF_OPTIONS.includes(l.half) ? l.half : q.defaultHalfSeconds,
    diff: DIFFICULTIES.includes(l.diff) ? l.diff : q.defaultDifficulty,
  };
  if (pick.home === pick.away) pick.away = teams.find((id) => id !== pick.home);
  return pick;
}

/** 고르기 → 8.1절의 config 를 담은 Intent. 메뉴에서 연 경기는 입장(intro)을 보여 준다 */
export function intentFor(ctx, pick, watch, seed) {
  const params = {
    home: pick.home, away: pick.away, pitch: pick.pitch, half: pick.half, diff: pick.diff, seed,
    human: watch ? 'none' : '0', mode: 'quick', intro: true,
  };
  if (ctx.params && ctx.params.device) params.device = ctx.params.device;
  const intent = matchIntentFromParams(params, ctx.settings, ctx.save);
  return { ...intent, context: { mode: 'quick', cup: null, lesson: null, watch: !!watch } };
}

function freshSeed() { return (Date.now() % 2147483647) >>> 0; }

/** 팀 둘 → 경기장. 뒤로 가면 앞 단계, 첫 단계에서 뒤로 가면 null */
export async function pickMatch(ui, watch, startStep = 0) {
  const ctx = ui.ctx;
  const pick = initialPick(ctx.data, ctx.save ? ctx.save.get('last', null) : null);
  let step = startStep;
  for (;;) {
    if (step === 0) {
      const v = await ui.show('teamselect', { side: 0, watch, value: pick.home, n: 1, total: 3 });
      if (!v) return null;
      pick.home = v;
      if (pick.away === v) pick.away = ctx.data.listTeams().find((x) => x.id !== v).id;
      step = 1;
    } else if (step === 1) {
      const v = await ui.show('teamselect', { side: 1, watch, value: pick.away, taken: pick.home, n: 2, total: 3 });
      if (!v) { step = 0; continue; }
      pick.away = v;
      step = 2;
    } else {
      const v = await ui.show('pitchselect', { pick, watch, n: 3, total: 3 });
      if (v !== 'start') { step = 1; continue; }
      if (ctx.save) ctx.save.set('last', { ...pick });
      return intentFor(ctx, pick, watch, freshSeed());
    }
  }
}

/** ui.flow(start) → Intent. start 는 16.1절의 screen 이름 */
export async function runFlow(ui, start = 'title') {
  ui.loading(null);
  let next = start || 'title';
  for (let guard = 0; guard < 10000; guard++) {
    if (next === 'quick' || next === 'watch' || next === 'teamselect') {
      const intent = await pickMatch(ui, next === 'watch', 0);
      if (intent) return intent;
      next = 'title';
    } else if (next === 'pitchselect' || next === 'matchoptions') {
      const intent = await pickMatch(ui, false, 2);
      if (intent) return intent;
      next = 'title';
    } else if (next === 'settings' || next === 'help') {
      await ui.show(next);
      next = 'title';
    } else {
      next = (await ui.show('title')) || 'title';
    }
  }
  return { type: 'menu' };
}

/** ui.after(summary, intent) → Intent. 결과 화면 → 다시 하기 | 메뉴 */
export async function afterMatch(ui, summary, intent) {
  if (!summary) return runFlow(ui, 'title');
  const choice = await ui.show('result', { summary, intent });
  if (choice === 'again' && intent && intent.config) {
    const config = { ...intent.config, seed: ((intent.config.seed | 0) + 1) >>> 0 };
    return { type: 'match', config, context: intent.context || { mode: config.mode, cup: null, lesson: null } };
  }
  return runFlow(ui, 'title');
}
