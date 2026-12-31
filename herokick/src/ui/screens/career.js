// src/ui/screens/career.js — 도전 모드의 문 (flow.js 의 LAZY 표가 이것 하나만 받는다). 담당 ui. 흐름은 ../career.js, 화면은 career_*.js.
//# allFunctionsCalledOnLoad
import { runCareer } from '../career.js';
export { runCareer, afterCareer, afterTry, afterYard } from '../career.js';
/** 화면 실험실의 screen=career: 저장 칸부터 시작하는 흐름 그대로 */
export default (ui) => runCareer(ui);
