// src/ui/screens/teamselect.js — 팀 고르기 (ARCHITECTURE 1.10 · 3.2절, GDD 16.1). 담당 ui.
// 두 팀을 나란히 놓는다: 왼쪽 = 먼저 고르는 쪽, 오른쪽 = 상대(아직 고르지 않았으면 물음표). 한쪽마다 주장 흉상 · 국기 · 문장 · 이름 · 별,
// 가운데에 다섯 영웅의 평균으로 낸 능력치 여섯 줄(등 맞대어 견줌)과 고르는 팀의 다섯 영웅. 아래에 문장 띠: 여덟 나라 + 저장한 드림팀 + (상대 팀이면) 무작위.
// params = { side: 0|1, watch, value, taken, dreams: [Dream|null ×3], random, n, total } → 팀 값('kor' · 'dream0' · 'random') | '' (뒤로).
// 키보드 · 게임패드는 좌우로 띠의 팀을 바꾸고 정하기로 고른다. 마우스는 누르면 바로, 터치는 첫 누름에 그 팀을 보고 두 번째 누름에 고른다.
// 그림(문장 · 국기 · 흉상 틀)과 견주기는 ui.kx (kitart.js) 가 놓는다 — 없으면 글자와 CSS 판만으로 뜬다.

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

export default function teamselect(ui, params = {}) {
  const data = ui.ctx.data;
  const K = ui.kx;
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
    cls: 'ui-wide ui-pick ui-teams',
    step: params.n ? t('pick.step', { n: params.n, total: params.total || params.n }) : null,
    title: params.title || t(titleKeyFor(side, params.watch)),
    back: '',
  };
  spec.build = (panel, kit) => {
    const stage = kit.el('div', 'ui-ts', panel);
    const boxes = [kit.el('div', 'ui-ts-side', stage), null];
    const mid = kit.el('div', 'ui-ts-mid', stage);
    boxes[1] = kit.el('div', 'ui-ts-side ui-ts-right', stage);
    const cmp = kit.el('div', 'ui-cmp', mid);
    const five = kit.el('div', 'ui-lineup', mid);
    // 이미 고른 쪽(상대 팀을 고를 때의 내 팀)은 왼쪽에 서 있고, 지금 고르는 쪽이 띠를 따라 바뀐다
    const other = taken ? teamInfo(data, taken, dreams) : null;
    const mine = taken ? 1 : 0;
    let msg = null;   // 이미 고른 팀을 보고 있을 때의 알림 (결정이 아무 일도 하지 않는 까닭)
    const say = (on) => { if (msg) msg.textContent = on ? t('team.taken') : ''; };
    const paint = (info, isTaken) => {
      const c = info.colors || {};
      five.textContent = '';
      if (!K) { kit.el('div', 'ui-ts-name', boxes[mine], info.name); return; }
      const s = [null, null];
      s[mine] = K.teamSide(ui, boxes[mine], info, isTaken ? takenLabel : null);
      s[1 - mine] = K.teamSide(ui, boxes[1 - mine], other, other ? takenLabel : null);
      const oc = (other && other.colors && other.colors.primary) || undefined;
      K.compare(cmp, s[0], s[1], mine === 0 ? c.primary : oc, mine === 1 ? c.primary : oc);
      if (info.kind === 'random') kit.el('div', 'ui-detail-desc', five, t('team.randomDesc'));
      else K.lineup(ui, five, lineupOf(data, info), c);
    };
    const strip = kit.el('div', 'ui-strip', panel);
    for (const info of infos) {
      const chip = kit.el('div', 'ui-card ui-strip-chip' + (info.kind !== 'nation' ? ' ui-card-extra' : ''), strip);
      if (K) K.crest(ui.ctx, info.kind === 'nation' ? info.value : null, info.colors, chip);
      kit.el('div', 'ui-card-name', chip, info.name);
      const isTaken = info.value === taken;
      if (isTaken) kit.el('div', 'ui-tag ui-card-tag', chip, takenLabel);
      const i = kit.item(chip, {
        key: info.value, value: info.value, disabled: isTaken, focusable: true, tapFirst: true, sfx: 'ui_ok',
        onFocus: () => {
          shownTaken = isTaken;
          if (!isTaken) current = info;
          for (const c of strip.children) c.classList.toggle('ui-picked', c === chip && !isTaken);
          boxes[mine].textContent = '';
          paint(info, isTaken);
          say(isTaken);
        },
      });
      if (current && info.value === current.value) spec.focus = i;
    }
    const buttons = kit.el('div', 'ui-btnrow', panel);
    msg = kit.el('div', 'ui-note ui-pick-msg', buttons, '');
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
    if (current) paint(current, false);
  };
  return ui.screen(spec);
}
