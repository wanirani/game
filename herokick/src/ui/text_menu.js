// src/ui/text_menu.js — 메인 메뉴와 새 화면의 한 벌에서 새로 쓰는 글. 담당 ui. 화면 모듈이 맨 위에서 import '../text_menu.js' 하면 들어간다 (docs/UI_KIT.md 7장).
//# allFunctionsCalledOnLoad
// 이미 있는 열쇠의 글을 바꾸려면 그 열쇠가 있는 표를 고친다 (같은 열쇠를 두 곳에 두지 않는다).

import { addText } from './text.js';

const NEW = {
  'menu.short.quick': '두 팀과 경기장을 골라 바로 시작합니다.',
  'menu.short.career': '내 선수를 만들어 동네\u00a0축구부터 올라갑니다.',
  'menu.short.cup': '여덟 나라의 단판 승부입니다.',
  'menu.short.cupNow': '{team}, {round}부터 이어 합니다.',
  'menu.short.cupDone': '끝난 대회의 대진표를 봅니다.',
  'menu.short.dream': '영웅 다섯을 골라 내 팀을 만듭니다.',
  'menu.short.practice': '과제 열두 개로 조작을 배웁니다.',
  'menu.short.watch': '두 팀을 골라 경기를 구경합니다.',
  'menu.short.settings': '소리와 화면, 조작을 바꿉니다.',
  'menu.short.help': '단추마다 하는 일을 봅니다.',
  'menu.short.title': '첫 화면으로 돌아갑니다.',
  'menu.first.quick': '처음이라면 여기서 한 판 해 보세요. 쉬움으로 시작합니다.',
  'menu.first.career': '내 선수를 만들어 동네 리그부터 시작합니다.',
  'menu.rec.season': '{n}시즌 {round}라운드',
  'menu.rec.seasonEnd': '{n}시즌 끝',
  'menu.rec.round': '{round} 진행 중',
  'menu.rec.of': '{n} / {total}',
};

addText(NEW);
