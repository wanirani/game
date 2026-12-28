// src/ui/text_hud.js — 경기 HUD · 터치 단추 · 알림에서 새로 쓰는 글. 담당 ui. 화면 모듈이 맨 위에서 import '../text_hud.js' 하면 들어간다 (docs/UI_KIT.md 7장).
//# allFunctionsCalledOnLoad
// 이미 있는 열쇠의 글을 바꾸려면 그 열쇠가 있는 표를 고친다 (같은 열쇠를 두 곳에 두지 않는다).
// 화면 단추에는 글자(A · B)가 없고 하는 일의 이름만 있다. 그래서 터치 안내는 단추에 적힌 그 낱말로 부른다.

import { addText } from './text.js';
import { TEXT_ABIL } from '../data/abilities.js';

const NEW = {
  'hud.chain': '연속 패스',                    // 지도 위: 큰 숫자 + 이 낱말
  'banner.prompt.touch': '필살기로 막아라!',      // 골키퍼 타이밍 (터치)
  'banner.prompt.bare.touch': '맨손으로 막아라!', // 기력이 없는 골키퍼의 고리 (터치)
};

addText(NEW);
addText(TEXT_ABIL);                            // 회피 단추의 기술 이름표 'hint.ab.<기술>' (data/abilities.js 의 tag)

const AB = Object.create(null);
/** 회피 단추가 기술일 때의 이름표의 열쇠 (그림마다 묻는 자리라 글을 새로 잇지 않는다) */
export const hintAb = (id) => AB[id] || (AB[id] = 'hint.ab.' + id);
