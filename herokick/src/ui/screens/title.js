// src/ui/screens/title.js — 첫 화면 (ARCHITECTURE 1.10). 담당 ui.
// 이름 · 부제 · "시작하기" 하나. 뒤 그림은 ui 가 같이 쓰는 2D 경기장(backdrop.js). → 'menu'. 뒤로 가기는 없다.

import { t } from '../text.js';

export default function title(ui) {
  return ui.screen({
    name: 'title',
    cls: 'ui-title',
    title: t('title.name'),
    sub: t('title.sub'),
    foot: t('title.press'),
    back: null,
    rows: [{ kind: 'button', label: t('title.start'), value: 'menu', main: true, sfx: 'ui_start' }],
  });
}
