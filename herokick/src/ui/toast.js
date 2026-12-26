// src/ui/toast.js — 도전 모드에서 화면이 바뀌어도 남는 것: 위 띠의 빈 곳에 내려오는 알림과 저장 표시. 담당 ui. 모양은 css/career.css 의 .cr-layer.
//# allFunctionsCalledOnLoad

import { el } from './hud.js';
import { t } from './text.js';

function layer(ui) {
  const host = ui.ctx.dom && ui.ctx.dom.screens;
  if (!host) return null;
  let box = host.querySelector(':scope > .cr-layer');
  if (!box) {
    box = el('div', 'cr-layer', host);
    const list = el('div', 'cr-toasts', box);
    list.setAttribute('role', 'status');
    el('div', 'cr-save', box);
  } else if (box.nextElementSibling) host.appendChild(box);           // 늘 맨 위
  return box;
}

const TOAST_MS = 2500;
/** 위에서 내려오는 알림 띠. 누름을 받지 않고 화면을 막지 않는다. 한 번에 셋까지 */
export function toast(ui, text, tone = '') {
  const box = layer(ui);
  if (!box || !text) return;
  const list = box.firstChild;
  while (list.children.length >= 3) list.firstChild.remove();
  const n = el('div', 'cr-toast' + (tone ? ' cr-toast-' + tone : ''), list);
  el('span', 'cr-toast-text', n, text);
  setTimeout(() => n.remove(), TOAST_MS);
}

/** 오른쪽 위의 저장 표시: 저장하는 중 0.8초, 막히면 붉게 남는다 */
export function saveSign(ui, status) {
  const box = layer(ui);
  if (!box) return;
  const n = box.lastChild;
  clearTimeout(n.timer);
  n.className = 'cr-save cr-save-' + status;
  n.textContent = status === 'blocked' ? t('career.save.blocked') : status === 'saving' ? t('career.save.ing') : status === 'saved' ? t('career.save.done') : '';
  if (status === 'saved' || status === 'saving') n.timer = setTimeout(() => { n.className = 'cr-save'; n.textContent = ''; }, 800);
}
/** 도전 모드를 나갈 때 두 가지를 치운다 */
export function clearLayer(ui) { const host = ui.ctx.dom && ui.ctx.dom.screens; const box = host && host.querySelector(':scope > .cr-layer'); if (box) box.remove(); }
