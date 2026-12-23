// src/ui/screens/career_slots.js — 도전 모드의 문: 저장 칸 셋 (docs/CAREER_SPEC.md 13.5 · 14장). 담당 ui.
// 칸마다 그 선수의 유니폼이 걸려 있다. 칸을 누르면 바로 들어간다.
// params = { slots: { 1: 요약 | null, … }, more: Promise<{ 1: { doc } , … }>(등 번호는 문서에만 있어 뒤에 온다), backend, focus, bad: { 1: err } }
// → { act: 'open' | 'new' | 'more'(그 칸의 저장 관리), slot } | { act: 'back' }

import { t } from '../text.js';
import { el, tint, shirtOf, clubName } from './career_parts.js';
import { getClub } from '../../data/career/leagues.js';
import { roundCountOf } from '../career_view.js';
import { rareFont } from '../rarefont.js';

export function playTime(min) {
  const m = Math.max(0, Math.round(min || 0));
  return m >= 60 ? t('career.slot.time', { h: Math.floor(m / 60), m: m % 60 }) : t('career.slot.time0', { m });
}
export const slotLine = (x) => (x.round >= roundCountOf(x.tier) ? t('career.slot.end', { season: x.season, lv: x.lv }) : t('career.slot.line', { season: x.season, round: x.round + 1, lv: x.lv }));

export default function careerSlots(ui, { slots = {}, bad = {}, more = null, backend = 'local', focus = 1 } = {}) {
  let at = focus;
  const manage = (kit) => { kit.close({ act: 'more', slot: at }); };
  return ui.screen({
    k2: 'dense', name: 'career_slots', cls: 'cr-slots', back: { act: 'back' }, focusKey: 's' + focus, onAlt: manage,
    build(s, kit) {
      kit.bg('dawn', 'low');
      const bar = kit.bar(t('career.title'), { note: t('career.slot.head') });
      if (backend === 'memory') el('span', 'cr-warn', bar.end(), t('career.save.memory'));
      const row = el('div', 'cr-slots-row', s);
      const g = kit.group(row, { axis: 'x', follow: true, hover: true, onPick: (i) => { at = i + 1; act.sfx = slots[at] || bad[at] ? 'ui_ok' : 'ui_start'; act.set({ label: say(at) }); tint(s, slots[at] ? getClub(slots[at].club) : null); } });
      const act = kit.act(t('career.slot.go'), { press: () => g.items[at - 1].press() });
      const sub = kit.subs([{ label: t('career.slot.more'), key: 'more', press: () => manage(kit) }]);
      sub.items[0].el.classList.add('cr-keys-only');
      el('p', 'cr-slots-note', s, t('career.slot.note'));
      const say = (n) => t(slots[n] ? 'career.slot.go' : bad[n] ? 'career.slot.bad.go' : 'career.slot.new');

      const shirts = {};
      for (const n of [1, 2, 3]) {
        const x = slots[n], shut = !x && bad[n];                        // 저장이 있는데 열리지 않는다. 빈 칸이 아니다
        const c = kit.enter(el('button', 'k2-item cr-slot' + (x ? '' : ' cr-slot-empty'), row), 'row');
        c.type = 'button';
        if (x) {
          const club = getClub(x.club);
          tint(c, club);
          shirts[n] = shirtOf(kit, c, { club, name: x.name, no: '', w: kit.phone ? 104 : 150 });
          rareFont(ui.ctx, x.name);
          el('b', 'k2-cut cr-slot-name', c, x.name);
          for (const y of [club ? clubName(club) : '', slotLine(x), playTime(x.playMin)]) el('span', 'k2-sm', c, y);
        } else {
          el('i', shut ? 'cr-slot-shut' : 'cr-plus', c);
          el('b', 'k2-cut cr-slot-name', c, t(shut ? 'career.slot.bad' : 'career.slot.new'));
          el('span', 'k2-sm', c, t(shut ? 'career.slot.bad.d' : 'career.desc'));
        }
        // 손가락은 칸마다의 '관리' 로 연다: 칸을 누르면 그 선수로 들어가므로 먼저 골라 둘 수가 없다
        const m = el('span', 'cr-slot-more', c, t(x || shut ? 'career.slot.manage' : 'career.slot.load'));
        m.setAttribute('role', 'button');
        m.addEventListener('pointerdown', (ev) => ev.stopPropagation());
        m.addEventListener('click', (ev) => { ev.stopPropagation(); kit.close({ act: 'more', slot: n }); });
        kit.item(c, { group: g, key: 's' + n, press: () => ({ act: x || shut ? 'open' : 'new', slot: n }), sfx: x || shut ? 'ui_ok' : 'ui_start' });
      }
      if (more) more.then((all) => { if (kit.alive()) for (const n of [1, 2, 3]) { const d = all[n] && all[n].doc; if (shirts[n] && d && d.me) shirts[n].set({ no: d.me.no }); } }, () => {});
    },
  });
}
