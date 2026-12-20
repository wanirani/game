// src/ui/screens/vs.js — VS 화면 (GDD 16.1 "옵션 → VS → 경기"). 담당 ui.
// 팀 색 두 쪽 위에 두 팀의 문장 · 이름 · 주장 흉상 · 다섯 영웅, 아래에 경기장 · 난이도 · 경기 시간. 잠시 뒤 저절로 시작한다.
// params = { intent, auto = true, n, total } → 'go' | '' (뒤로: 경기 설정으로)
// 화면의 몸통은 타이틀 뒤에 받는 screens/bodies.js 의 vsScreen 이다 (ui.kx). 이 파일에는 로딩 화면도 쓰는 sideOf 만 남긴다.

import { clean as cleanText } from '../text.js';

/** config 의 home · away (나라 id 또는 CustomLineup) → { name, colors, lineup, captain } */
export function sideOf(data, side) {
  try {
    const r = data.resolveTeam(side);
    return { name: cleanText(r.name), colors: r.colors, lineup: r.slots.map((s) => s.heroId), captain: r.captain };
  } catch {
    return { name: String(side && side.name ? side.name : side), colors: { primary: '#888', secondary: '#444', accent: '#fff' }, lineup: [], captain: null };
  }
}

export default function vs(ui, params = {}) { return ui.kx.vsScreen(ui, params); }
