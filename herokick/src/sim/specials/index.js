// src/sim/specials/index.js — 첫날 자리 표시
import { FallbackSpecials } from '../fallback.js';
export const { initSpecials, specialKindFor, canUseSpecial, requestSpecial, commitSpecialRequests, interruptSpecial,
               updateSpecials, onCineStart, onCineTick, onCineEnd, promptPress } = FallbackSpecials;
