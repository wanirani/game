// src/ui/dom.js — 칸 하나를 만드는 도우미. 담당 ui.
//# allFunctionsCalledOnLoad
// 타이틀까지의 길(17.4절)에 HUD 전체가 딸려 오지 않게 이 한 함수만 따로 둔다. hud.js 도 같은 이름으로 다시 내준다.

export function el(tag, cls, parent, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined && text !== null) e.textContent = text;
  if (parent) parent.appendChild(e);
  return e;
}
