// src/ui/screens/career_slots.js — 도전 모드의 문: 저장 칸 셋 (docs/CAREER_SPEC.md 13.5 · 14장). 담당 ui.
// params = { slots: { 1: 요약 | null, … }, looks: { 1: { look, kitClub, h, w } }, backend, focus, bad: { 1: err } } → { act: 'open' | 'new' | 'more'(그 칸의 저장 관리), slot } | null

import { t, keyDevice } from '../text.js';
import { el, frame, hints, navKeys, clubName, paintClub, soft } from '../kitx.js';
import { face, kitOf, crest, figure } from '../career_art.js';
import { getClub } from '../../data/career/leagues.js';
import { defaultDraft } from '../../career/state.js';
import { roundCountOf } from '../career_view.js';

export function playTime(min) {
  const m = Math.max(0, Math.round(min || 0));
  return m >= 60 ? t('career.slot.time', { h: Math.floor(m / 60), m: m % 60 }) : t('career.slot.time0', { m });
}

export default function careerSlots(ui, { slots = {}, looks = {}, bad = {}, backend = 'local', focus = 1 } = {}) {
  return ui.screen({
    name: 'career_slots', cls: 'cr-scr cr-slots', back: { act: 'back' }, focusKey: 's' + focus,
    build(panel, kit) {
      if (ui.kx && ui.kx.art) ui.kx.art(ui.ctx, kit.root, 'career');
      frame(ui, kit, { title: t('career.title'), sub: t('career.slot.head') });
      if (backend === 'memory') el('div', 'cr-warn', panel, t('career.save.memory'));
      const row = el('div', 'cr-slots-row', panel);
      let at = focus;
      for (const n of [1, 2, 3]) {
        const x = slots[n];
        const shut = !x && bad[n];                        // 저장이 있는데 열리지 않는다. 빈 칸이 아니다
        const c = el('button', 'cr-slot' + (x ? '' : ' cr-slot-empty'), row);
        c.type = 'button';
        el('span', 'cr-slot-n', c, String(n));
        const pic = el('div', 'cr-slot-pic', c);
        const box = el('div', 'cr-slot-text', c);
        if (x) {
          const club = getClub(x.club);
          paintClub(c, club);
          const k = looks[n];
          if (k) pic.appendChild(face(ui, k, club));
          if (club) pic.appendChild(crest(club, 'cr-slot-crest'));
          el('div', 'cr-slot-name', box, x.name);
          el('div', 'cr-slot-club', box, club ? clubName(club) : '');
          el('div', 'cr-slot-line', box, x.round >= roundCountOf(x.tier) ? t('career.slot.end', { season: x.season, lv: x.lv }) : t('career.slot.line', { season: x.season, round: x.round + 1, lv: x.lv }));
          el('div', 'cr-slot-time', box, playTime(x.playMin));
          el('div', 'cr-slot-go', c, t('career.slot.go'));
        } else {
          const d = defaultDraft();
          pic.appendChild(figure(d.look, kitOf(null), { ruler: false, cls: 'cr-ghost' }));
          el('div', 'cr-slot-name', box, t(shut ? 'career.slot.bad' : 'career.slot.empty'));
          el('div', 'cr-slot-club', box, t(shut ? 'career.slot.bad.d' : 'career.desc'));
          el('div', 'cr-slot-go', c, t(shut ? 'career.slot.bad.go' : 'career.slot.new'));
        }
        // 칸마다의 '관리': 손가락은 이것으로 바로 연다 (칸을 누르면 그 선수로 들어가므로)
        const m = el('span', 'cr-slot-more', c, t(x || shut ? 'career.slot.manage' : 'career.slot.load'));
        m.setAttribute('role', 'button');
        m.addEventListener('click', (ev) => { ev.stopPropagation(); kit.close({ act: 'more', slot: n }); });
        kit.item(c, { key: 's' + n, onFocus: () => { at = n; }, value: { act: x || shut ? 'open' : 'new', slot: n }, sfx: x || shut ? 'ui_ok' : 'ui_start' });
      }
      const foot = el('div', 'cr-foot cr-foot-clear', panel);
      el('div', 'cr-foot-note', foot, t('career.slot.note'));
      if (keyDevice(ui.ctx) !== 'touch') soft(ui, foot, 'alt', t('career.slot.more'));
      navKeys(ui, kit, { alt: () => kit.close({ act: 'more', slot: at }) });
      hints(ui, kit, [['alt', t('career.slot.more')]]);
    },
  });
}
