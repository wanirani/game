// src/ui/screens/teamselect.js — 팀 고르기 (ARCHITECTURE 1.10 · 3.2절, GDD 16.1). 담당 ui.
// 두 팀을 나란히 놓고(주장 흉상 · 국기 · 문장 · 이름 · 별, 가운데 능력치 견주기), 아래의 문장 띠에서 좌우로 팀을 바꾼다.
// params = { side: 0|1, watch, value, taken, dreams: [Dream|null ×3], random, n, total } → 팀 값('kor' · 'dream0' · 'random') | '' (뒤로).
// 화면의 몸통은 타이틀 뒤에 받는 screens/bodies.js 의 teamScreen 이다 (ui.kx). 이 파일에는 다른 화면도 쓰는 팀 값 풀이만 남긴다.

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

export default function teamselect(ui, params = {}) { return ui.kx.teamScreen(ui, params); }
