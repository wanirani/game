// src/ui/screens/help.js — 조작법 (ARCHITECTURE 1.10 · BRIEF 4장). 담당 ui.
// 메뉴 · 설정에서는 화면 하나, 일시정지에서는 경기 위에 덮개로 뜬다(params.overlay). 버튼 표 + 기술 안내. → 'back'

import { t, tk, keyDevice } from '../text.js';

/** [글자 열쇠, 키보드, 게임패드, 터치] — 키 이름 가운데 한글이 든 것은 text.js 의 열쇠. 터치 열은 화면 패드(ui/touch.js)의 단추 글자 */
export const HELP_ROWS = Object.freeze([
  ['help.move', { key: 'help.key.move' }, { key: 'help.key.pad.move' }, { key: 'help.key.touch.move' }],
  ['help.a', 'J', 'A', 'A'],
  ['help.b', 'K', 'X', 'B'],
  ['help.c', 'L / Space', 'B', 'C'],
  ['help.sprint', 'Shift', 'RT', { key: 'help.key.touch.sprint' }],
  ['help.switch', 'E / Q', 'LB', { key: 'help.key.touch.switch' }],
  ['help.s', 'U / I', 'Y', 'S'],
  ['help.ult', 'O', 'RB', { key: 'help.key.touch.ult' }],
  ['help.pause', 'Esc / P', 'Start', { key: 'help.key.touch.pause' }],
]);

const label = (v) => (typeof v === 'string' ? v : t(v.key));

export default function help(ui, params = {}) {
  return ui.screen({
    name: 'help',
    cls: 'ui-help' + (params.overlay ? ' ui-pause' : ''),
    title: t('help.title'),
    silent: !!params.silent,
    overlay: !!params.overlay,
    back: 'back',
    build: (panel, kit) => {
      const tb = kit.el('div', 'ui-table', panel);
      const head = kit.el('div', 'ui-trow ui-thead', tb);
      kit.el('span', 'ui-tcell ui-tcell-wide', head, '');
      kit.el('span', 'ui-tcell', head, t('help.keyboard'));
      kit.el('span', 'ui-tcell', head, t('help.pad'));
      kit.el('span', 'ui-tcell', head, t('help.touch'));
      for (const [k, kb, pad, touch] of HELP_ROWS) {
        const r = kit.el('div', 'ui-trow', tb);
        kit.el('span', 'ui-tcell ui-tcell-wide', r, t(k));
        kit.el('span', 'ui-tcell ui-key', r, label(kb));
        kit.el('span', 'ui-tcell ui-key', r, label(pad));
        kit.el('span', 'ui-tcell ui-key', r, label(touch));
      }
      // 안내 글의 단추 이름은 지금 쓰는 장치 기준 (터치로 연 사람에게는 화면 단추 글자)
      kit.el('div', 'ui-tip', panel, tk('help.tip', keyDevice(ui.ctx)));
    },
    rows: [{ kind: 'button', label: t(params.overlay ? 'help.close' : 'common.back'), value: 'back', main: true, sfx: 'ui_back' }],
  });
}
