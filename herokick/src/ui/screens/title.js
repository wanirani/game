// src/ui/screens/title.js — 첫 화면 (ARCHITECTURE 1.10). 담당 ui.
// → 'quick' | 'watch' | 'settings' | 'help'. 뒤로 가기는 없다.

import { t } from '../text.js';
import { mountBackdrop, backdropColors } from '../backdrop.js';

export default function title(ui) {
  return ui.screen({
    name: 'title',
    cls: 'ui-title',
    title: t('title.name'),
    sub: t('title.sub'),
    foot: t('title.hint'),
    back: null,
    // 배경: 팀 색의 2D 경기장 그림 (three.js 없이 — 타이틀 예산 1.2 MB)
    build: (panel) => { mountBackdrop(panel.parentElement, backdropColors(ui.ctx && ui.ctx.data)); },
    rows: [
      { kind: 'button', label: t('title.quick'), value: 'quick', main: true, sfx: 'ui_ok' },
      { kind: 'button', label: t('title.watch'), value: 'watch' },
      { kind: 'button', label: t('title.settings'), value: 'settings' },
      { kind: 'button', label: t('title.help'), value: 'help' },
    ],
  });
}
