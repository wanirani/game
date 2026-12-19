// src/ui/screens/teamselect.js — 팀 고르기 (ARCHITECTURE 1.10 · 3.2절, GDD 16.1). 담당 ui.
// 여덟 나라 카드(팀 색) + 저장한 드림팀 카드 + (상대 팀이면) 무작위 카드, 고른 팀의 다섯 영웅 명단.
// params = { side: 0|1, watch, value, taken, dreams: [Dream|null ×3], random, n, total } → 팀 값('kor' · 'dream0' · 'random') | '' (뒤로).
// 키보드 · 게임패드는 방향으로 카드를 옮기고 정하기로 고른다. 마우스는 누르면 바로, 터치는 첫 누름에 명단을 보고 두 번째 누름에 고른다.

import { t, clean as cleanText } from '../text.js';

const ROLE_ORDER = ['GK', 'DF', 'MF', 'FW', 'FW'];

export function titleKeyFor(side, watch) {
  if (watch) return side === 1 ? 'team.titleWatchAway' : 'team.titleWatchHome';
  return side === 1 ? 'team.titleAway' : 'team.titleHome';
}

/**
 * 고르기 값 → 화면용 팀 { kind: 'nation'|'dream'|'random', value, name, sub, colors, lineup, captain, motto }.
 * value 는 나라 id · 'dreamN' · 'random' 또는 CustomLineup 객체(경기 config 의 home · away).
 */
export function teamInfo(data, value, dreams) {
  if (value === 'random') return { kind: 'random', value, name: t('team.random'), sub: '?', colors: null, lineup: [], captain: null, motto: '' };
  let dream = value && typeof value === 'object' ? value : null;
  const m = /^dream([0-2])$/.exec(typeof value === 'string' ? value : '');
  if (m && dreams) dream = dreams[Number(m[1])] || null;
  if (dream) {
    return { kind: 'dream', value, name: cleanText(dream.name), sub: t('team.dreamTag'), colors: dream.colors, lineup: dream.lineup.slice(), captain: dream.captain, motto: '' };
  }
  let team = null;
  try { team = data.getTeam(value); } catch { team = data.listTeams()[0]; }
  return { kind: 'nation', value: team.id, name: cleanText(team.name), sub: team.id.toUpperCase(), colors: team.colors, lineup: team.lineup.slice(), captain: team.captain, motto: team.motto || '', nameEn: team.nameEn };
}

/** 팀의 다섯 영웅 [{ hero, role, captain }] — 칸 순서(GK DF MF FW FW) */
export function lineupOf(data, team) {
  return (team.lineup || []).map((id, i) => {
    let hero = null;
    try { hero = data.getHero(id); } catch { hero = { id, name: id, role: ROLE_ORDER[i], title: '' }; }
    return { hero, role: ROLE_ORDER[i] || hero.role, captain: id === team.captain };
  });
}

/** 카드 위의 팀 색 띠 */
export function bandBackground(c) {
  if (!c) return '';
  return `linear-gradient(90deg, ${c.primary} 0 68%, ${c.secondary} 68% 88%, ${c.accent} 88% 100%)`;
}

export function renderRoster(kit, box, ui, info, takenLabel) {
  const data = ui.ctx.data;
  box.textContent = '';
  const c = info.colors || {};
  const head = kit.el('div', 'ui-detail-head', box);
  head.style.borderLeftColor = c.primary || '#888';
  kit.el('span', 'ui-detail-name', head, info.name);
  kit.el('span', 'ui-detail-en', head, info.kind === 'nation' ? (info.nameEn || info.sub) : info.sub);
  if (takenLabel) kit.el('span', 'ui-tag', head, takenLabel);
  if (info.kind === 'random') { kit.el('div', 'ui-detail-desc', box, t('team.randomDesc')); return; }
  if (info.motto) kit.el('div', 'ui-detail-motto', box, t('team.motto', { motto: cleanText(info.motto) }));
  kit.el('div', 'ui-detail-label', box, t('team.lineup'));
  const list = kit.el('div', 'ui-roster', box);
  for (const { hero, role, captain } of lineupOf(data, info)) {
    const row = kit.el('div', 'ui-roster-row', list);
    row.appendChild(ui.portrait(hero.id, 40, { colors: c }));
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
  const side = params.side === 1 ? 1 : 0;
  const taken = params.taken || null;
  const takenLabel = t(params.watch ? 'team.home' : 'team.you');
  const dreams = params.dreams || [];
  const choices = data.listTeams().map((x) => x.id);
  dreams.forEach((d, i) => { if (d) choices.push('dream' + i); });
  if (params.random) choices.push('random');
  const infos = choices.map((v) => teamInfo(data, v, dreams));
  let current = infos.find((x) => x.value === params.value && x.value !== taken) || infos.find((x) => x.value !== taken);
  let shownTaken = false;
  const spec = {
    name: 'teamselect',
    cls: 'ui-wide ui-pick',
    step: params.n ? t('pick.step', { n: params.n, total: params.total || params.n }) : null,
    title: params.title || t(titleKeyFor(side, params.watch)),
    back: '',
  };
  spec.build = (panel, kit) => {
    const cols = kit.el('div', 'ui-cols', panel);
    const grid = kit.el('div', 'ui-grid ui-grid-4', cols);
    const detail = kit.el('div', 'ui-detail', cols);
    let msg = null;   // 이미 고른 팀을 보고 있을 때의 알림 (결정이 아무 일도 하지 않는 까닭)
    const say = (on) => { if (msg) msg.textContent = on ? t('team.taken') : ''; };
    for (const info of infos) {
      const card = kit.el('div', 'ui-card ui-team-card' + (info.kind !== 'nation' ? ' ui-card-extra' : ''), grid);
      const band = kit.el('div', 'ui-card-band' + (info.kind === 'random' ? ' ui-swatch-random' : ''), card);
      if (info.colors) band.style.background = bandBackground(info.colors);
      kit.el('div', 'ui-card-name', card, info.name);
      kit.el('div', 'ui-card-sub', card, info.sub);
      const isTaken = info.value === taken;
      if (isTaken) kit.el('div', 'ui-tag ui-card-tag', card, takenLabel);
      const i = kit.item(card, {
        key: info.value, value: info.value, disabled: isTaken, focusable: true, tapFirst: true, sfx: 'ui_ok',
        onFocus: () => {
          shownTaken = isTaken;
          if (!isTaken) current = info;
          for (const c of grid.children) c.classList.toggle('ui-picked', c === card && !isTaken);
          renderRoster(kit, detail, ui, info, isTaken ? takenLabel : null);
          say(isTaken);
        },
      });
      if (current && info.value === current.value) spec.focus = i;
    }
    const buttons = kit.el('div', 'ui-btnrow', panel);
    kit.row(buttons, { kind: 'button', label: t('common.back'), value: '', sfx: 'ui_back' });
    kit.row(buttons, {
      kind: 'button', label: t('pick.select'), cls: 'ui-btn-go',
      onActivate: () => {
        if (current && !shownTaken) return current.value;
        say(true);
        kit.sfx('ui_back');
        return undefined;
      },
    });
    msg = kit.el('div', 'ui-note ui-pick-msg', panel, '');
    if (current) renderRoster(kit, detail, ui, current, null);
  };
  return ui.screen(spec);
}
