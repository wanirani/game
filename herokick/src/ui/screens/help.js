// src/ui/screens/help.js — 조작법 (ARCHITECTURE 1.10 · BRIEF 4장, FOOTBALL2 8.2 · 부록 B.5). 담당 ui (S5).
// 메뉴 · 설정에서는 화면 하나, 일시정지에서는 경기 위에 덮개로 뜬다(params.overlay). → 'back'
// 몸통(두 방식의 단추 표 · 슛 종류 · 기술 · 안내 글)은 screens/help_body.js — 화면을 열 때 import() 로 받는다(타이틀 예산).
// 처음에는 지금 방식을 보이고 '보기' 줄로 다른 방식의 표를 볼 수 있다(설정은 바꾸지 않는다).
// '처음 안내 다시 보기': 설정 tips 를 비워 다음 경기에 첫 경기 안내를 다시 띄운다 (ui/hudhelp.js).

import { t, keyDevice } from '../text.js';
import { SCHEMES } from '../../core/input.js';

export default function help(ui, params = {}) {
  const ctx = ui.ctx;
  const device = keyDevice(ctx);
  let scheme = ctx.input && SCHEMES.includes(ctx.input.scheme) ? ctx.input.scheme : 'football';
  let body = null;
  let kitRef = null;
  let status = null;
  let mod = null;

  function paint() {
    if (!body || !kitRef) return;
    if (mod) { mod.paintHelp(kitRef, body, scheme, device); return; }
    import('./help_body.js').then((m) => { mod = m; if (body && body.isConnected !== false) mod.paintHelp(kitRef, body, scheme, device); })
      .catch((err) => console.warn('[hk:ui] help body:', err));
  }

  return ui.screen({
    name: 'help',
    cls: 'ui-help' + (params.overlay ? ' ui-pause' : ''),
    title: t('help.title'),
    silent: !!params.silent,
    overlay: !!params.overlay,
    back: 'back',
    build: (panel, kit) => {
      kitRef = kit;
      body = kit.el('div', 'ui-help-body', panel);
      paint();
      status = kit.el('div', 'ui-tip', panel, '');
    },
    rows: [
      {
        kind: 'choice', key: 'scheme', label: t('help.viewScheme'), value: scheme,
        options: SCHEMES.map((v) => ({ value: v, label: t('set.scheme.' + v) })),
        onChange: (v) => { scheme = v; paint(); },
      },
      {
        kind: 'button', key: 'tips', label: t('help.tips'), value: 'tips',
        onActivate: () => {
          if (ctx.save) { ctx.save.setSetting('tips.intro', false); ctx.save.setSetting('tips.gauge', false); }
          if (status) status.textContent = t('help.tips.done');
          return undefined;
        },
      },
      { kind: 'button', label: t(params.overlay ? 'help.close' : 'common.back'), value: 'back', main: true, sfx: 'ui_back' },
    ],
  });
}
