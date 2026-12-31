// src/core/sheets.js — 타이틀 뒤에 받는 스타일시트 (ARCHITECTURE 17.4절의 타이틀 예산). 담당 core.
//# allFunctionsCalledOnLoad
// index.html 은 타이틀이 쓰는 것(fonts · base · intro)만 건다. 나머지는 쓰는 화면 · 장면이 뜨기 전에 loadSheets(묶음) 을 기다린다:
//   'menu'   메뉴 화면 · 로딩 · 일시정지: ui/flow.js 의 screenFn. k2.css 가 한 벌(docs/UI_KIT.md), menu · match_menus · modes 는 그 위의 화면마다의 자리
//   'career' 도전 모드의 화면(ui/career.js) — 메뉴 묶음 위에. 영웅만 나오는 경기는 받지 않는다: 도전 모드의 경기는 이미 받은 뒤에 시작한다
//   'drill'  훈련장의 카드와 판(ui/screens/drill.js): 훈련장을 누를 때
//   'match'  경기의 HUD · 터치 패드 · 컷인 · 화면 이펙트 · 알림 · 결과 박자 (메뉴 묶음도 함께): scenes/match.js 와 그것을 쓰는 실험실
// 받는 때가 달라도 겹침의 차례(cascade)는 늘 ORDER 다: 새 link 는 뒤에 올 것들 앞에 끼운다. 다 받은 뒤에야 약속이 풀리므로 맨 글자가 번쩍이지 않는다.

import { zoomLink } from './textzoom.js';

/** 겹침의 차례. tools/check.mjs 가 이 목록 · index.html · css/** 가 서로 맞는지 본다 */
export const ORDER = Object.freeze([
  'css/fonts.css', 'css/base.css', 'css/fx2d.css', 'css/k2.css', 'css/hud.css', 'css/touch.css', 'css/cutin.css', 'css/intro.css',
  'css/hudhelp.css', 'css/notices.css', 'css/resultfx.css', 'css/menu.css', 'css/match_menus.css', 'css/modes.css', 'css/career.css', 'css/career_front.css', 'css/drill.css',
  'css/subtitle.css',
]);

export const GROUPS = Object.freeze({
  menu: Object.freeze(['css/k2.css', 'css/menu.css', 'css/match_menus.css', 'css/modes.css']),
  career: Object.freeze(['css/career.css', 'css/career_front.css']),
  drill: Object.freeze(['css/drill.css']),
  match: Object.freeze(['css/fx2d.css', 'css/k2.css', 'css/hud.css', 'css/touch.css', 'css/cutin.css', 'css/hudhelp.css', 'css/notices.css', 'css/resultfx.css',
    'css/menu.css', 'css/match_menus.css', 'css/modes.css', 'css/subtitle.css']),
});

/** 스스로 link 를 거는 모듈(ui/hudhelp.js · notices.js · resultfx.js)이 찾는 id — 이미 있으면 그쪽은 다시 걸지 않는다 */
const IDS = { 'css/hudhelp.css': 'hudhelp-style', 'css/notices.css': 'nt-style', 'css/resultfx.css': 'rf-style' };
const TIMEOUT_MS = 8000;       // 이만큼 기다려도 오지 않으면 화면을 막지 않고 넘어간다 (오면 그때 입혀진다)

const jobs = new Map();        // 경로 → Promise
const MORE = [600, 2000];      // 받지 못한 시트는 이만큼 쉬고 다시 건다 (두 번까지)

function rankOf(link) {
  const href = link.getAttribute('href') || '';
  const i = ORDER.findIndex((p) => href === p || href.endsWith('/' + p));
  return i < 0 ? Infinity : i;
}

function add(path) {
  const rank = ORDER.indexOf(path);
  const all = () => [...document.head.querySelectorAll('link[rel="stylesheet"]')];
  if (all().some((l) => rankOf(l) === rank)) return Promise.resolve();
  return new Promise((resolve) => {
    const timer = setTimeout(resolve, TIMEOUT_MS);
    const end = () => { clearTimeout(timer); resolve(); };
    const hang = (i) => {
      if (i && all().some((l) => rankOf(l) === rank)) { end(); return; }       // 쉬는 사이에 다른 곳이 걸었다
      const link = document.createElement('link');
      if (IDS[path]) link.id = IDS[path];
      link.rel = 'stylesheet';
      link.href = path;
      link.onload = () => { zoomLink(link).then(end); };
      link.onerror = () => {
        link.remove();
        if (i < MORE.length) { setTimeout(hang, MORE[i], i + 1); return; }
        console.warn('[hk:core] 스타일시트를 받지 못함:', path);
        jobs.delete(path);       // 다음 화면에서 다시 받아 본다
        end();
      };
      document.head.insertBefore(link, all().find((l) => rankOf(l) > rank) || null);
    };
    hang(0);
  });
}

/** 묶음의 스타일시트를 모두 받을 때까지 → Promise. 이미 받은 것은 다시 받지 않는다. 실패해도 던지지 않는다 */
export function loadSheets(group) {
  if (typeof document === 'undefined' || !document.head) return Promise.resolve();
  return Promise.all(GROUPS[group].map((path) => {
    if (!jobs.has(path)) jobs.set(path, add(path));
    return jobs.get(path);
  })).then(() => undefined);
}
