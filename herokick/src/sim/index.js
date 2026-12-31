// src/sim/index.js — 이 내용으로 고정
//# allFunctionsCalledOnLoad
import { makeSim } from './core.js';
import * as ai from './ai/index.js';
import * as specials from './specials/index.js';
export const { SIM_VERSION, createMatch, step, neutralInput, serialize, deserialize,
               hashMatch, summarize, createRunner, debugScenario } = makeSim({ ai, specials });
