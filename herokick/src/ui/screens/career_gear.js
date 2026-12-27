// src/ui/screens/career_gear.js — 상점의 꾸미기 탭과 후원 화면 (docs/SHOP_SPEC.md 5.3 · 5.5). 담당 ui.
//# allFunctionsCalledOnLoad
//
// 지금은 껍데기다(SHELL): 아무 화면도 이것을 열지 않는다. 불러도 그리지 않고 곧바로 운동장으로 돌아간다. 채우는 묶음은 U 이고, 다 채우면 SHELL 줄을 지운다.
// params = { state, save(state) } → 'back' | 'shop.abil' | 'shop.style'  (career_style.js 와 같은 모양)

export const SHELL = true;

export default async function careerGear(/* ui, { state, save } */) { return 'back'; }
