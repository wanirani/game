// src/ui/screens/title.js — 첫 화면 (ARCHITECTURE 1.10). 담당 ui.
// 이름 · 부제 · "시작하기" 하나. 뒤 그림은 ui 가 같이 쓰는 2D 경기장(backdrop.js). → 'menu'. 뒤로 가기는 없다.
// 아래 글자("화면을 누르세요")대로 단추 밖 아무 곳이나 눌러도(마우스 · 터치) 메뉴로 간다.

import { t } from '../text.js';

export default function title(ui) {
  return ui.screen({
    name: 'title',
    cls: 'ui-title',
    title: t('title.name'),
    sub: t('title.sub'),
    foot: t('title.press'),
    back: null,
    build: (panel, kit) => {
      kit.root.addEventListener('click', (ev) => {
        if (ev.button !== undefined && ev.button !== 0) return;
        if (!kit.alive()) return;          // 단추가 먼저 받았으면 이미 닫혔다
        kit.sfx('ui_start');
        kit.close('menu');
      });
    },
    rows: [{ kind: 'button', label: t('title.start'), value: 'menu', main: true, sfx: 'ui_start' }],
  });
}
