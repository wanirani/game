// src/ui/screens/menu.js — 메인 메뉴 (GDD 16.1 의 모드 차례). 담당 ui.
// 빠른 대전 · 컵 대회(이어 하기) · 드림팀 · 수련 · 관전 · 설정 · 조작법 · 타이틀로. → 고른 이름 | 'title' (뒤로)
// 화면의 몸통(목록 · 그림 · 내 기록)은 타이틀 뒤에 받는 screens/bodies.js 의 menuScreen 이다 (ui.kx — index.js 의 show()).

export default function menu(ui, params = {}) { return ui.kx.menuScreen(ui, params); }
