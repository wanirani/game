// src/ui/screens/help.js — 조작법 (ARCHITECTURE 1.10 · BRIEF 4장, FOOTBALL2 8.2 · 부록 B.5). 담당 ui. 부품은 stagekit.js, 자리는 css/modes.css.
//# allFunctionsCalledOnLoad
// 메뉴 · 설정에서는 화면 하나, 일시정지에서는 경기 위에 덮개로 뜬다(params.overlay · silent). params.page = 처음 펼 쪽. → 'back'
// 쪽 다섯(공격 · 수비 · 슛 종류 · 필살기 · 전환, 화면)을 이름표로 넘긴다: Q · E, LB · RB, 누르기, 옆으로 밀기. 처음 선 칸이 이름표라 좌우도 곧바로 쪽을 넘긴다.
// 처음에는 지금 손에 쥔 것의 단추를 보이고, 아래의 '보기' 로 다른 장치와 다른 조작 방식도 본다(설정은 바꾸지 않는다). 장치를 바꿔 쥐면 따라 바뀐다.
// '처음 안내 다시 보기': 설정 tips 를 비워 다음 경기에 첫 경기 안내를 다시 띄운다 (ui/hudhelp.js).

import { t } from '../text.js';
import { SCHEMES } from '../../core/input.js';
import { PAGES, paintPage } from './help_body.js';
import { el, anim } from '../stagekit.js';
import '../text_modes.js';

const DEVICES = ['touch', 'kb', 'pad'];
/** 쪽마다 오른쪽에 서는 영웅 */
const HEROES = { attack: 'alexander', defense: 'yi_sunsin', shots: 'jeanne_darc', special: 'guan_yu', switch: 'zhuge_liang' };

export default function help(ui, params = {}) {
  const ctx = ui.ctx;
  const own = ctx.input && SCHEMES.includes(ctx.input.scheme) ? ctx.input.scheme : 'football';
  const page = Math.max(0, Math.min(PAGES.length - 1, params.page | 0));
  return ui.screen({
    k2: 'dense', name: 'help', cls: 'k2-help', back: 'back', overlay: !!params.overlay, silent: !!params.silent, focusKey: 'tab' + page,
    build(s, kit) {
      kit.bg(params.overlay ? null : 'training', 'deep');
      if (params.overlay && ctx.dom) for (const n of [ctx.dom.hud, ctx.dom.touch]) if (n) { n.style.visibility = 'hidden'; kit.onClose(() => { n.style.visibility = ''; }); }      // 경기의 HUD 와 단추가 글 뒤로 비치지 않게
      const hero = kit.hero(() => (kit.phone ? 700 : 742), { size: 1.12, eye: 0.3, nudge: 20 });
      const bar = kit.bar(t('help.title'));
      let device = DEVICES.includes(s.dataset.dev) ? s.dataset.dev : 'kb', scheme = own, shown = -1;

      const sub = el('span', 'k2-help-sub', null);
      const body = el('div', 'k2-help-page', s);
      const tell = (key, good) => { sub.textContent = t(key); sub.classList.toggle('k2-help-good', !!good); };
      const paint = (i, quiet) => {
        const rows = paintPage(body, i, { device, scheme, bindings: scheme === own && ctx.input ? ctx.input.bindings : null });
        if (!quiet) rows.forEach((r, k) => kit.play(r, 'row', k));
        if (!sub.classList.contains('k2-help-good') || i !== shown) tell('help.sub.' + PAGES[i][0]);
        shown = i;
      };
      const tabs = kit.tabs(bar, PAGES.map(([id]) => t('help.tab.' + id)), page, (i, quiet) => { hero.set(HEROES[PAGES[i][0]], null, quiet); paint(i, quiet); });
      bar.appendChild(sub);

      // 보기: 장치 셋 · 조작 방식 둘(손가락에는 방식의 이름이 없다) · 처음 안내 다시 보기
      const foot = el('div', 'k2-help-foot', s);
      el('span', 'k2-sm', foot, t('help.viewScheme'));
      const cells = (cls, key, options, at, onChange) => {
        const n = el('div', 'k2-item k2-cells-solo ' + cls, foot);
        const it = kit.item(n, { key });
        kit.choice(it, { options, at, as: 'cells', onChange });
        return it;
      };
      const dev = cells('k2-help-dev', 'view', DEVICES.map((v) => ({ value: v, label: t('help.dev.' + v) })), DEVICES.indexOf(device), (v) => { device = v; schemes(); paint(tabs.at, false); });
      const sch = cells('k2-help-scheme', 'scheme', SCHEMES.map((v) => ({ value: v, label: t('set.scheme.' + v) })), SCHEMES.indexOf(scheme), (v) => { scheme = v; paint(tabs.at, false); });
      const schemes = () => {
        if (device === 'touch' && scheme !== own) { scheme = own; sch.choice.set(SCHEMES.indexOf(own), true); }
        sch.hidden = device === 'touch';
        sch.el.classList.toggle('k2-help-off', device === 'touch');
        SCHEMES.forEach((v, i) => { sch.choice.el.children[i].textContent = t('set.scheme.' + v + (v === 'classic' && device === 'pad' ? '.hand' : '')); });
      };
      kit.item(el('button', 'k2-sub k2-help-tips', foot, t('help.tips')), {
        key: 'tips', sfx: 'ui_ok',
        press: () => {
          if (ctx.save) for (const [k, v] of Object.entries(ctx.save.settings.tips)) if (v) ctx.save.setSetting('tips.' + k, k === 'games' ? 0 : false);      // 해낸 줄 · 안내가 나온 경기의 수까지 모두 처음으로
          if (ctx.save) ctx.save.setSetting('tips.again', true);
          tell('help.tips.done', true);
          anim(sub, [{ opacity: 0 }, { opacity: 1 }], { duration: 120, easing: 'linear' });
          return undefined;
        },
      });
      schemes();
      hero.set(HEROES[PAGES[page][0]], null, true);
      paint(page, true);
      [...body.children].forEach((r) => kit.enter(r, 'row'));
      kit.enter(foot, 'fade');

      let held = s.dataset.dev;                                    // 손에 쥔 것. 누를 때마다 같은 값이 다시 적히므로, 정말 바뀌었을 때만 따라간다
      const mo = new MutationObserver(() => {
        const d = s.dataset.dev;
        if (d === held || !DEVICES.includes(d)) return;
        held = d;
        if (d === device) return;
        device = d;
        dev.choice.set(DEVICES.indexOf(d), true);
        schemes();
        paint(tabs.at, true);
      });
      mo.observe(s, { attributes: true, attributeFilter: ['data-dev'] });
      kit.onClose(() => mo.disconnect());
    },
  });
}
