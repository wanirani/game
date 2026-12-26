// src/ui/sides.js — 경기 설정의 두 팀 → 화면에 쓸 이름 · 색 · 다섯 영웅. VS · 로딩 · 경기장 고르기가 같이 쓴다. 담당 ui.
//# allFunctionsCalledOnLoad

import { clean as cleanText } from './text.js';

/** config 의 home · away (나라 id 또는 CustomLineup) → { name, colors, lineup, captain } */
export function sideOf(data, side) {
  try {
    const r = data.resolveTeam(side);
    const lineup = r.slots.map((s) => s.def || s.heroId);
    const lead = lineup.find((m) => m.kind === 'custom') || lineup.find((m) => (m.id || m) === r.captain) || (r.slots.some((s) => s.def) ? lineup[3] : null);
    return { name: cleanText(r.name), colors: r.colors, lineup, captain: lead };
  } catch {
    return { name: String(side && side.name ? side.name : side), colors: { primary: '#888', secondary: '#444', accent: '#fff' }, lineup: [], captain: null };
  }
}

/** 경기 설정의 [홈, 원정]. 구단끼리면 경기에서 실제로 입는 옷으로 */
export function sidesOf(data, cfg) {
  const two = [cfg.home, cfg.away].map((s) => ({ ...sideOf(data, s), club: s && typeof s === 'object' ? s.id : null }));
  if (two.every((x) => x.lineup.some((m) => m && m.club))) {
    try { data.resolveKits(data.resolveTeam(cfg.home), data.resolveTeam(cfg.away)).forEach((c, i) => { two[i].colors = c; }); } catch { /* 첫째 옷 그대로 */ }
  }
  return two;
}
