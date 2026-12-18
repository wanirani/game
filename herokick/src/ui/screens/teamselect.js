// src/ui/screens/teamselect.js — 팀 고르기 (ARCHITECTURE 1.10 · 3.2절). 담당 ui.
// 여덟 나라 카드(팀 색) + 고른 팀의 다섯 영웅 명단. params = { side: 0|1, watch, value, taken, n, total }.
// → 팀 id | '' (뒤로). 키보드 · 게임패드는 방향으로 카드를 옮기고 정하기로 고른다. 마우스는 누르면 바로,
// 터치는 첫 누름에 명단을 보고 두 번째 누름(또는 결정 단추)에 고른다.

import { t } from '../text.js';
import { portraitEl, cleanText } from '../hud.js';

const ROLE_ORDER = ['GK', 'DF', 'MF', 'FW', 'FW'];

export function titleKeyFor(side, watch) {
  if (watch) return side === 1 ? 'team.titleWatchAway' : 'team.titleWatchHome';
  return side === 1 ? 'team.titleAway' : 'team.titleHome';
}

/** 팀의 다섯 영웅 [{ hero, role, captain }] — 칸 순서(GK DF MF FW FW) */
export function lineupOf(data, team) {
  return (team.lineup || []).map((id, i) => {
    let hero = null;
    try { hero = data.getHero(id); } catch { hero = { id, name: id, role: ROLE_ORDER[i], title: '' }; }
    return { hero, role: ROLE_ORDER[i] || hero.role, captain: id === team.captain };
  });
}

function renderDetail(kit, box, data, team, takenLabel) {
  box.textContent = '';
  const c = team.colors || {};
  const head = kit.el('div', 'ui-detail-head', box);
  head.style.borderLeftColor = c.primary || '#888';
  kit.el('span', 'ui-detail-name', head, cleanText(team.name));
  kit.el('span', 'ui-detail-en', head, team.nameEn || team.id.toUpperCase());
  if (takenLabel) kit.el('span', 'ui-tag', head, takenLabel);
  if (team.motto) kit.el('div', 'ui-detail-motto', box, t('team.motto', { motto: cleanText(team.motto) }));
  kit.el('div', 'ui-detail-label', box, t('team.lineup'));
  const list = kit.el('div', 'ui-roster', box);
  for (const { hero, role, captain } of lineupOf(data, team)) {
    const row = kit.el('div', 'ui-roster-row', list);
    row.appendChild(portraitEl(data, hero.id, 40, team));
    const col = kit.el('div', 'ui-roster-text', row);
    kit.el('div', 'ui-roster-name', col, cleanText(hero.name));
    if (hero.title) kit.el('div', 'ui-roster-title', col, cleanText(hero.title));
    const tags = kit.el('div', 'ui-roster-tags', row);
    if (captain) kit.el('span', 'ui-tag ui-tag-captain', tags, t('team.captain'));
    const rt = kit.el('span', 'ui-tag ui-tag-role', tags, t('role.' + role));
    rt.style.borderColor = c.primary || '';
  }
}

export default function teamselect(ui, params = {}) {
  const data = ui.ctx.data;
  const teams = data.listTeams();
  const side = params.side === 1 ? 1 : 0;
  const taken = params.taken || null;
  const takenLabel = t(params.watch ? 'team.home' : 'team.you');
  let current = teams.find((x) => x.id === params.value && x.id !== taken) || teams.find((x) => x.id !== taken);
  let shownTaken = false;
  const spec = {
    name: 'teamselect',
    cls: 'ui-wide ui-pick',
    step: params.n ? t('pick.step', { n: params.n, total: params.total || params.n }) : null,
    title: t(titleKeyFor(side, params.watch)),
    back: '',
  };
  spec.build = (panel, kit) => {
    const cols = kit.el('div', 'ui-cols', panel);
    const grid = kit.el('div', 'ui-grid ui-grid-4', cols);
    const detail = kit.el('div', 'ui-detail', cols);
    for (const team of teams) {
      const c = team.colors || {};
      const card = kit.el('div', 'ui-card ui-team-card', grid);
      const band = kit.el('div', 'ui-card-band', card);
      band.style.background = `linear-gradient(90deg, ${c.primary} 0 68%, ${c.secondary} 68% 88%, ${c.accent} 88% 100%)`;
      kit.el('div', 'ui-card-name', card, cleanText(team.name));
      kit.el('div', 'ui-card-sub', card, team.id.toUpperCase());
      const isTaken = team.id === taken;
      if (isTaken) kit.el('div', 'ui-tag ui-card-tag', card, takenLabel);
      const i = kit.item(card, {
        value: team.id, disabled: isTaken, focusable: true, tapFirst: true, sfx: 'ui_ok',
        onFocus: () => {
          shownTaken = isTaken;
          if (!isTaken) current = team;
          for (const el of grid.children) el.classList.toggle('ui-picked', el === card && !isTaken);
          renderDetail(kit, detail, data, team, isTaken ? takenLabel : null);
        },
      });
      if (current && team.id === current.id) spec.focus = i;
    }
    const buttons = kit.el('div', 'ui-btnrow', panel);
    kit.row(buttons, { kind: 'button', label: t('common.back'), value: '', sfx: 'ui_back' });
    kit.row(buttons, { kind: 'button', label: t('pick.select'), cls: 'ui-btn-go', onActivate: () => (current && !shownTaken ? current.id : undefined) });
    if (current) renderDetail(kit, detail, data, current, null);
  };
  return ui.screen(spec);
}
