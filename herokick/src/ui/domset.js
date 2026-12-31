// src/ui/domset.js — 경기 화면의 DOM 을 값이 바뀔 때만 고치는 도우미 (HUD · 안내 · 알림 · 컷인 · 터치 패드가 함께 쓴다). 담당 ui.
//# allFunctionsCalledOnLoad
// 한 그림에 백 번 넘게 불린다: 열쇠 글자를 이어 붙이지 않고(칸마다 표 하나), 자리는 글자로 만들기 전에 수로 견준다.

const bag = (e) => e.__bag || (e.__bag = new Map());

export function setText(e, v) {
  if (e.__v === v) return;
  e.__v = v;
  const s = v === undefined || v === null ? '' : String(v);
  if (e.__t !== s) { e.__t = s; e.textContent = s; }
}

export function setStyle(e, prop, v) {
  const h = bag(e);
  if (h.get(prop) !== v) { h.set(prop, v); e.style[prop] = v; }
}

export function setVar(e, name, v) {
  const h = bag(e);
  if (h.get(name) !== v) { h.set(name, v); e.style.setProperty(name, v); }
}

export function toggle(e, cls, on) {
  const h = bag(e);
  if (h.get(cls) !== on) { h.set(cls, on); e.classList.toggle(cls, on); }
}

/** 클래스를 다른 길로 바꾼 뒤 표에만 적는다 (on = undefined 면 모르는 것으로) */
export function mark(e, cls, on) { bag(e).set(cls, on); }

/** toggle · mark 로 적힌 클래스가 켜져 있는가 (DOM 에 묻지 않는다) */
export const isOn = (e, cls) => e.__bag !== undefined && e.__bag.get(cls) === true;

let R = 2;
/** 화면의 화소 비 (HUD 가 자리를 잴 때마다 알려 준다) */
export function setRatio(v) { R = v > 0 ? v : 1; }

/** 자리: translate(x, y) + tail. 화면의 한 화소에 맞춰(제 층을 가진 글자가 흐려지지 않게) 그대로면 글자도 만들지 않는다. 이 칸의 transform 은 이 함수만 고친다 */
export function moveTo(e, x, y, tail = '') {
  x = Math.round(x * R); y = Math.round(y * R);
  if (e.__x === x && e.__y === y && e.__e === tail && e.__r === R) return;
  e.__x = x; e.__y = y; e.__e = tail; e.__r = R;
  e.style.transform = 'translate(' + (x / R).toFixed(2) + 'px, ' + (y / R).toFixed(2) + 'px)' + tail;
}

const KI = ['', 'hud-k1', 'hud-k2', 'hud-k3'];
/** 기력 칸 셋 0–3 (한 칸에 steps 걸음): 다 찬 칸의 수는 반(칸을 넘을 때만 바뀐다), 차오르는 한 칸은 안의 b 의 변형 */
export function kiTo(e, v, steps) {
  v = Math.round(v * steps);
  if (e.__f === v) return;
  e.__f = v;
  const n = Math.floor(v / steps);
  for (let k = 1; k < 4; k++) toggle(e, KI[k], n === k);
  scaleTo(e.firstChild, v / steps - n, steps);
}

/** 가로 막대의 길이 0–1: 1/steps 칸으로 맞춘다 (화면의 한 화소보다 잘게 고치지 않는다) */
export function scaleTo(e, f, steps = 100) {
  f = Math.round(f * steps);
  if (e.__f === f) return;
  e.__f = f;
  e.style.transform = `scaleX(${f / steps})`;
}
