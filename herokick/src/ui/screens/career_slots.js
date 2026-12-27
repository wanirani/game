// src/ui/screens/career_slots.js — 도전 모드의 문: 저장 칸 셋 (docs/CAREER_SPEC.md 13.5 · 14장). 담당 ui.
//# allFunctionsCalledOnLoad
// 칸마다 그 선수의 유니폼이 걸려 있다. 칸을 누르면 바로 들어간다.
// params = { slots: { 1: 요약 | null, … }, more: Promise<{ 1: { doc } , … }>(등 번호는 문서에만 있어 뒤에 온다), backend, focus, bad: { 1: err }, last: 마지막으로 저장한 때(초) }
// 저장하기와 불러오기가 결정 판 옆에 있고, 왼쪽 아래에 언제 어디에 저장됐는지 적는다. 저장되지 않는 곳(memory)이면 그 자리에서 파일을 받아 두라고 알린다.
// → { act: 'open' | 'new' | 'more'(그 칸의 저장 관리) | 'keep'(저장하기) | 'load'(불러오기), slot } | { act: 'back' }

import { t } from '../text.js';
import { el, tint, shirtOf, clubName } from './career_parts.js';
import { getClub } from '../../data/career/leagues.js';
import { roundCountOf } from '../career_view.js';
import { rareFont } from '../rarefont.js';
import { whenText } from './career_file.js';

export function playTime(min) {
  const m = Math.max(0, Math.round(min || 0));
  return m >= 60 ? t('career.slot.time', { h: Math.floor(m / 60), m: m % 60 }) : t('career.slot.time0', { m });
}
export const slotLine = (x) => (!x.season ? t('career.slot.noclub') : x.round >= roundCountOf(x.tier) ? t('career.slot.end', { season: x.season, lv: x.lv }) : t('career.slot.line', { season: x.season, round: x.round + 1, lv: x.lv }));

export default function careerSlots(ui, { slots = {}, bad = {}, more = null, backend = 'local', focus = 1, last = 0 } = {}) {
  let at = focus;
  const some = [1, 2, 3].some((n) => slots[n]);
  const manage = (kit, n = at) => { kit.close({ act: slots[n] || bad[n] ? 'more' : 'load', slot: n }); };
  return ui.screen({
    k2: 'dense', name: 'career_slots', cls: 'cr-slots', back: { act: 'back' }, focusKey: 's' + focus, onAlt: (kit) => manage(kit),
    build(s, kit) {
      kit.bg('dawn', 'low');
      const bar = kit.bar(t('career.title'), { note: t('career.slot.head') });
      if (backend === 'memory') el('span', 'cr-warn', bar.end(), t('career.save.memory.short'));
      const row = el('div', 'cr-slots-row', s);
      const g = kit.group(row, { axis: 'x', follow: true, hover: true, onPick: (i) => { at = i + 1; act.sfx = slots[at] || bad[at] ? 'ui_ok' : 'ui_start'; act.set({ label: say(at) }); tint(s, slots[at] ? getClub(slots[at].club) : null); } });
      const act = kit.act(t('career.slot.go'), { press: () => g.items[at - 1].press() });
      const sub = kit.subs([{ label: t('career.slot.more'), key: 'more', press: () => manage(kit) }, { label: t('career.load.title'), key: 'load', value: { act: 'load', slot: 0 } }, ...(some ? [{ label: t('career.keep.title'), key: 'keep', value: { act: 'keep', slot: 0 } }] : [])]);
      sub.items[0].el.classList.add('cr-keys-only');
      const note = el('div', 'cr-slots-note', s);
      if (backend === 'memory') el('p', 'cr-slots-temp', note, t(some ? 'career.memory.note' : 'career.memory.note0'));
      else { el('p', null, note, some && last ? t('career.slot.last', { when: whenText(last), at: t('career.save.at.' + backend) }) : t('career.slot.auto')); el('p', null, note, t('career.slot.note')); }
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
        m.addEventListener('click', (ev) => { ev.stopPropagation(); manage(kit, n); });
        kit.item(c, { group: g, key: 's' + n, press: () => ({ act: x || shut ? 'open' : 'new', slot: n }), sfx: x || shut ? 'ui_ok' : 'ui_start' });
      }
      if (more) more.then((all) => { if (kit.alive()) for (const n of [1, 2, 3]) { const d = all[n] && all[n].doc; if (shirts[n] && d && d.me) shirts[n].set({ no: d.me.no }); } }, () => {});
    },
  });
}
