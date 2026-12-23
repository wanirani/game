// src/ui/screens/help.js — 조작법 (ARCHITECTURE 1.10 · BRIEF 4장, FOOTBALL2 8.2 · 부록 B.5). 담당 ui (S5).
// 메뉴 · 설정에서는 화면 하나, 일시정지에서는 경기 위에 덮개로 뜬다(params.overlay). → 'back'
// 쪽 다섯(공격 · 수비 · 슛 종류 · 필살기 · 전환, 화면)을 탭으로 넘긴다(tabs.js). 처음 고른 칸이 탭 줄이라 좌우가 곧바로 쪽을 넘긴다.
// 처음에는 지금 쓰는 장치와 방식의 단추를 보이고, '보기' 줄로 다른 장치 · 방식도 본다(설정은 바꾸지 않는다). 장치를 바꿔 쥐면 따라 바뀐다.
// '처음 안내 다시 보기': 설정 tips 를 비워 다음 경기에 첫 경기 안내를 다시 띄운다 (ui/hudhelp.js).

import { t, keyDevice } from '../text.js';
import { SCHEMES } from '../../core/input.js';
import { PAGES, paintPage } from './help_body.js';
import { tabBar, tabScreen, pageDots, slide } from './tabs.js';

export default function help(ui, params = {}) {
  const ctx = ui.ctx;
  const own = ctx.input && SCHEMES.includes(ctx.input.scheme) ? ctx.input.scheme : 'football';
  const other = SCHEMES.find((s) => s !== own);
  const VIEWS = [];
  for (const device of ['kb', 'pad']) for (const scheme of [own, other]) VIEWS.push({ device, scheme });
  VIEWS.push({ device: 'touch', scheme: own });
  const find = (device) => Math.max(0, VIEWS.findIndex((v) => v.device === device));
  let view = find(keyDevice(ctx));
  let bar = null;
  let paint = () => {};
  let show = () => {};

  return tabScreen(ui, {
    name: 'help',
    cls: 'ui-help' + (params.overlay ? ' ui-pause' : ''),
    title: t('help.title'),
    silent: !!params.silent,
    overlay: !!params.overlay,
    back: 'back',
    focusKey: 'tabs',
    build: (panel, kit) => {
      bar = tabBar(ui, kit, {
        tabs: PAGES.map(([id]) => ({ id, label: t('help.tab.' + id) })),
        index: params.page | 0,
        hint: t('help.turnPage'),
        onTab: (i, dir) => paint(dir),
        onDevice: (d) => { view = find(d); show(); },
      });
      const top = kit.el('div', 'ui-pagetop', panel);
      const sub = kit.el('span', 'ui-pagesub', top);
      const dots = pageDots(kit, top, PAGES.length);
      const page = kit.el('div', 'ui-hpage', panel);
      const row = kit.el('div', 'ui-btnrow ui-help-foot', panel);
      const leave = () => bar.leave();
      const pick = viewRow(kit, row, () => VIEWS[view], (dir) => { view = (view + dir + VIEWS.length) % VIEWS.length; show(); }, leave);
      kit.row(row, {
        kind: 'button', key: 'tips', label: t('help.tips'), value: 'tips', onFocus: leave,
        onActivate: () => {
          if (ctx.save) { ctx.save.setSetting('tips.intro', false); ctx.save.setSetting('tips.gauge', false); }
          sub.textContent = t('help.tips.done');
          sub.classList.add('ui-ok');
          return undefined;
        },
      });
      kit.row(row, { kind: 'button', key: 'back', label: t(params.overlay ? 'help.close' : 'common.back'), value: 'back', sfx: 'ui_back', onFocus: leave });
      paint = (dir) => {
        const i = bar.index;
        sub.textContent = t('help.sub.' + PAGES[i][0]);
        sub.classList.remove('ui-ok');
        dots.set(i);
        const v = VIEWS[view];
        paintPage(kit, page, i, { ...v, bindings: v.scheme === own && ctx.input ? ctx.input.bindings : null });
        slide(page, dir);
      };
      show = () => { pick(); paint(0); };
      paint(0);
    },
  }, () => bar);
}

/** '보기' 줄: 좌우로 장치 · 방식을 고른다 (줄의 모양은 index.js 의 choice 와 같다. 장치가 바뀌면 밖에서 값을 바꿔야 해서 따로 만든다) → 다시 쓰기 */
function viewRow(kit, parent, get, change, onFocus) {
  const box = kit.el('div', 'ui-row ui-choice ui-help-view', parent);
  kit.el('span', 'ui-row-label', box, t('help.viewScheme'));
  const ctl = kit.el('span', 'ui-row-ctl', box);
  const left = kit.el('button', 'ui-arrow', ctl, '<');
  const val = kit.el('span', 'ui-row-value', ctl);
  const right = kit.el('button', 'ui-arrow', ctl, '>');
  const show = () => {
    const v = get();
    val.textContent = t('help.device.' + v.device) + (v.device === 'touch' ? '' : ', ' + t('set.scheme.' + v.scheme + (v.device === 'pad' && v.scheme === 'classic' ? '.hand' : '')));
  };
  const step = (dir) => { change(dir); kit.sfx('ui_move'); };
  const i = kit.item(box, { key: 'view', change: step, onFocus });
  for (const [b, dir] of [[left, -1], [right, 1]]) {
    b.type = 'button';
    b.addEventListener('click', (ev) => { ev.stopPropagation(); kit.focus(i); step(dir); });
  }
  show();
  return show;
}
