// src/ui/screens/pitchselect.js — 경기장 고르기 (ARCHITECTURE 1.10 · 3.2절, GDD 15 · 16.1). 담당 ui.
// 여덟 경기장(과 무작위)의 그림 카드와 고른 경기장의 큰 그림 · 설명 · 플레이 팁. params = { pick, n, total }.
// pick.pitch 를 그 자리에서 고친다. → 'next' | '' (뒤로). 경기 시간 · 난이도 같은 설정은 다음 화면(matchoptions).
// 화면의 몸통은 타이틀 뒤에 받는 screens/bodies.js 의 pitchScreen 이다 (ui.kx). 이 파일에는 다른 화면도 쓰는 것만 남긴다.

import { t } from '../text.js';
import { teamInfo } from './teamselect.js';

export function halfLabel(s) {
  return s % 60 === 0 ? t('opt.halfValue', { m: s / 60 }) : t('opt.halfSec', { s });
}

/** 두 팀 이름 띠 ("대한민국 VS 프랑스") — 고르기 값(나라 · 드림팀 · 무작위) 그대로 받는다 */
export function matchupEl(kit, parent, ui, home, away, dreams) {
  const vs = kit.el('div', 'ui-matchup', parent);
  for (const [i, v] of [home, away].entries()) {
    const info = teamInfo(ui.ctx.data, v, dreams);
    const chip = kit.el('span', 'ui-chip', vs, info.name);
    if (info.colors) chip.style.borderColor = info.colors.primary;
    if (ui.kx) chip.prepend(ui.kx.crest(ui.ctx, info.kind === 'nation' ? info.value : null, info.colors, null));
    if (i === 0) kit.el('span', 'ui-matchup-vs', vs, 'VS');
  }
  return vs;
}

export default function pitchselect(ui, params = {}) { return ui.kx.pitchScreen(ui, params); }
