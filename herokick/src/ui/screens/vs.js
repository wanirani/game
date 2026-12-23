// src/ui/screens/vs.js — VS 화면 (GDD 16.1 "옵션 → VS → 경기"). 담당 ui.
// 팀 색 두 쪽 위에 두 팀의 문장 · 이름 · 주장 흉상 · 다섯 영웅, 아래에 경기장 · 난이도 · 경기 시간. 잠시 뒤 저절로 시작한다.
// params = { intent, auto = true, n, total } → 'go' | '' (뒤로: 경기 설정으로)
// 화면의 몸통은 타이틀 뒤에 받는 screens/bodies.js 의 vsScreen 이다 (ui.kx). 이 파일에는 로딩 화면도 쓰는 sideOf 만 남긴다.

import { clean as cleanText } from '../text.js';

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

export default function vs(ui, params = {}) { return ui.kx.vsScreen(ui, params); }
