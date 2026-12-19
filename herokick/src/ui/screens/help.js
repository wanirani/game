// src/ui/screens/help.js — 조작법 (ARCHITECTURE 1.10 · BRIEF 4장). 담당 ui.
// 메뉴 · 설정에서는 화면 하나, 일시정지에서는 경기 위에 덮개로 뜬다(params.overlay). 버튼 표 + 기술 안내. → 'back'

import { t } from '../text.js';

/** [글자 열쇠, 키보드, 게임패드] — 키 이름 가운데 한글이 든 것은 text.js 의 열쇠 */
export const HELP_ROWS = Object.freeze([
  ['help.move', { key: 'help.key.move' }, { key: 'help.key.pad.move' }],
  ['help.a', 'J', 'A'],
  ['help.b', 'K', 'X'],
  ['help.c', 'L / Space', 'B'],
  ['help.sprint', 'Shift', 'RT'],
  ['help.switch', 'E / Q', 'LB'],
  ['help.s', 'U / I', 'Y'],
  ['help.ult', 'O', 'RB'],
  ['help.pause', 'Esc / P', 'Start'],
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
      for (const [k, kb, pad] of HELP_ROWS) {
        const r = kit.el('div', 'ui-trow', tb);
        kit.el('span', 'ui-tcell ui-tcell-wide', r, t(k));
        kit.el('span', 'ui-tcell ui-key', r, label(kb));
        kit.el('span', 'ui-tcell ui-key', r, label(pad));
      }
      kit.el('div', 'ui-tip', panel, t('help.tip'));
    },
    rows: [{ kind: 'button', label: t(params.overlay ? 'help.close' : 'common.back'), value: 'back', main: true, sfx: 'ui_back' }],
  });
}
