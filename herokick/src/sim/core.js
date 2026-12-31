// src/sim/core.js — makeSim({ ai, specials }) (ARCHITECTURE 18.2절).
//# allFunctionsCalledOnLoad
//
// AI 와 필살기 구현을 주입받아 8장의 공개 API 를 만든다. sim-core 의 다른 파일은 ./ai/ · ./specials/ 를 들여오지 않고
// events.js 의 wire/modsOf 로 이 경기를 돌리는 주입 모듈을 찾는다. 같은 주입 객체가 여러 경기를 동시에 섬긴다 (8.3절 7번).

import { BALANCE } from '../data/index.js';
import { buildMatch, serialize, deserialize, hashMatch, summarize } from './match.js';
import { stepMatch } from './step.js';
import { neutralInput } from './input.js';
import { debugScenario } from './debug.js';

export const SIM_VERSION = 1;

const AI_FNS = ['initAI', 'thinkAI', 'aiClashMash', 'aiGkSpecial'];
const SPECIAL_FNS = ['initSpecials', 'specialKindFor', 'canUseSpecial', 'requestSpecial', 'commitSpecialRequests', 'interruptSpecial',
  'updateSpecials', 'onCineStart', 'onCineTick', 'onCineEnd', 'promptPress'];

function requireFns(name, mod, fns) {
  if (!mod || (typeof mod !== 'object' && typeof mod !== 'function')) throw new Error(`sim: ${name} missing`);
  for (const f of fns) if (typeof mod[f] !== 'function') throw new Error(`sim: ${name}.${f} missing`);
}

/** 주입 객체의 함수만 골라 얼린 사본 (모듈 이름공간이나 평범한 객체 모두 받는다). */
function pickFns(mod, fns) {
  const out = {};
  for (const f of fns) out[f] = mod[f];
  return Object.freeze(out);
}

/**
 * 대진표 · simtest 의 러너 (8.7절).
 * 계약과 다름: 시뮬레이션은 시계(performance · Date)를 읽을 수 없으므로(8.3절 2번) run 의 셋째 인자로 ms 시계 함수를 받는다.
 * 시계가 없으면 평균 60 µs/틱(17.3절)으로 어림해 min(maxTicks, round(budgetMs × 16)) 틱을 돈다.
 */
function makeRunner(sim, config) {
  const cfg = { ...(config || {}), headless: true, humans: [] };
  const match = sim.createMatch(cfg);
  return {
    match,
    run(budgetMs = 8, maxTicks = BALANCE.modes.cup.simTicksPerFrame, clock = null) {
      if (match.phase === 'ended') return true;
      const limit = Math.max(1, Math.floor(maxTicks));
      if (typeof clock === 'function') {
        const t0 = clock();
        for (let n = 0; n < limit && match.phase !== 'ended'; n++) {
          sim.step(match);
          if ((n & 7) === 7 && clock() - t0 >= budgetMs) break;
        }
      } else {
        const n = Math.min(limit, Math.max(1, Math.round(budgetMs * 16)));
        for (let i = 0; i < n && match.phase !== 'ended'; i++) sim.step(match);
      }
      return match.phase === 'ended';
    },
    summary() {
      return summarize(match);
    },
  };
}

export function makeSim({ ai, specials } = {}) {
  requireFns('ai', ai, AI_FNS);
  requireFns('specials', specials, SPECIAL_FNS);
  const mods = Object.freeze({ ai: pickFns(ai, AI_FNS), specials: pickFns(specials, SPECIAL_FNS) });
  const sim = {
    SIM_VERSION,
    createMatch: (config) => buildMatch(config, mods),
    step: (match, inputs = [], opts = {}) => stepMatch(match, inputs, opts, mods),
    neutralInput,
    serialize,
    deserialize,
    hashMatch,
    summarize,
    createRunner: null,
    debugScenario,
  };
  sim.createRunner = (config) => makeRunner(sim, config);
  return Object.freeze(sim);
}
