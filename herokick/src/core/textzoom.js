// src/core/textzoom.js — 기기의 글자 크기 설정이 화면 짜임을 깨지 않게 한다 (ARCHITECTURE 17.5절). 담당 core.
//# allFunctionsCalledOnLoad
// 안드로이드의 앱 안 브라우저(WebView)는 시스템의 글자 크기를 CSS 의 모든 글자에 곱한다: 설정이 1.3 이면 20px 이 26px 로 그려진다.
// 단추 · 점수판 · 메뉴의 자리는 px 로 짜 둔 것이라 글자만 커지면 칸 밖으로 나온다. 게임의 글자 크기는 게임이 정한다(가장 작은 글자 13px).
//   1. 글자 하나를 그려 곱해진 비율(k)을 잰다. 1 이면 아무 일도 하지 않는다.
//   2. 스타일시트의 글자 크기를 k 로 나누고, em 으로 적은 다른 길이에는 k 를 곱한다(em 은 나눈 뒤의 크기를 따르므로). 나중에 오는 시트도 같다.
//   3. 스크립트가 글자 크기를 직접 적는 곳은 fz(px) 를 거친다.
// text-size-adjust 는 크롬의 글자 늘리기만 막고 이 곱하기는 막지 못한다.

import { breathe } from './slice.js';

let K = 1;
const done = new WeakMap();        // 시트 → 다 고친 때의 Promise

/** 지금의 비율 (1 = 곱하지 않는 기기) */
export const textZoom = () => K;
/** 스크립트로 적는 글자 크기: 화면에 px 로 그려지게 하려면 이 값을 적는다. getComputedStyle 로 읽은 크기는 이미 곱해진 뒤의 값이다 */
export const fz = (px) => (K === 1 ? px : px / K);

function measure() {
  const e = document.createElement('div');
  e.style.cssText = 'position:absolute;left:-9999px;top:0;visibility:hidden;white-space:nowrap;font:400 100px/1 sans-serif;-webkit-text-size-adjust:100%;text-size-adjust:100%';
  e.textContent = '가';
  (document.body || document.documentElement).appendChild(e);
  const px = parseFloat(getComputedStyle(e).fontSize) || 100, h = e.getBoundingClientRect().height || 100;
  e.remove();
  const k = Math.abs(px - 100) > Math.abs(h - 100) ? px / 100 : h / 100;
  return k > 0.4 && k < 4 && Math.abs(k - 1) > 0.02 ? Math.round(k * 1000) / 1000 : 1;
}

/** 괄호 · 따옴표 밖의 구분자로 나눈다 */
function split(text, seps) {
  const out = [];
  let depth = 0, q = '', from = 0;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '\\') i++; else if (c === q) q = ''; } else if (c === '"' || c === "'") q = c;
    else if (c === '(') depth++;
    else if (c === ')') depth--;
    else if (!depth && seps.includes(c)) { out.push(text.slice(from, i), c); from = i + 1; }
  }
  out.push(text.slice(from));
  return out;
}

const EM = /(?<![\w.#-])(-?\d*\.?\d+)em\b/g;
const SIZE = /^(\d*\.?\d+(px|vw|vh|vmin|vmax|rem)$|(calc|max|min|clamp|var)\()/;
const grow = (v) => v.replace(EM, `calc($1em * ${K})`);
/** 글자 크기 값 하나. em · % · inherit 만 있으면 부모를 따르므로 그대로 둔다 */
function size(v) {
  const rest = v.replace(EM, '');
  if (!/\d(px|vw|vh|vmin|vmax|rem)\b|var\(/.test(rest)) return v;
  return `calc((${grow(v)}) / ${K})`;
}

function restyle(style) {
  const css = style.cssText;
  if (!css || !(/font/.test(css) || /\dem\b/.test(css))) return;
  let hit = false;
  const out = split(css, ';').filter((x) => x !== ';' && x.trim()).map((d) => {
    const i = d.indexOf(':'), prop = d.slice(0, i).trim();
    let v = d.slice(i + 1).trim();
    if (i < 0 || prop === 'font-family' || v.includes('url(')) return d;
    const imp = /\s*!important$/.test(v) ? ' !important' : '';
    if (imp) v = v.replace(/\s*!important$/, '');
    let w = v;
    if (prop === 'font-size') w = size(v);
    else if (prop === 'font') {
      const parts = split(v, ' /'), at = parts.findIndex((x) => SIZE.test(x));
      if (at >= 0) { parts[at] = size(parts[at]); w = parts.join(''); }
    } else w = grow(v);
    if (w === v) return d;
    hit = true;
    return `${prop}: ${w}${imp}`;
  });
  if (hit) style.cssText = out.join('; ');
}

function walk(rules) {
  for (const r of rules) {
    if (r.style) restyle(r.style);
    if (r.cssRules) walk(r.cssRules);
  }
}

function sheet(s) {
  if (!s || done.has(s)) return;
  try { const rules = s.cssRules; done.set(s, Promise.resolve()); walk(rules); } catch { /* 읽을 수 없는 시트는 그대로 둔다 */ }
}

/** 달리는 중에 온 시트: 규칙 수백 줄을 토막 내어 고친다. 고치는 동안은 꺼 두어(그 시트를 쓰는 화면은 아직 없다) 규칙 하나마다 화면 전체의 스타일을 다시 셈하지 않는다 */
function sheetSoon(s) {
  if (!s) return Promise.resolve();
  if (done.has(s)) return done.get(s);
  const job = (async () => {
    try {
      const rules = s.cssRules;
      s.disabled = true;
      for (const r of rules) { walk([r]); await breathe(); }
    } catch { /* 읽을 수 없는 시트는 그대로 둔다 */ } finally { s.disabled = false; }
  })();
  done.set(s, job);
  return job;
}

/** 다 받은 link 의 시트를 고쳐 쓸 수 있게 된 때 → Promise (core/sheets.js 가 기다린다) */
export const zoomLink = (link) => (K === 1 ? Promise.resolve() : sheetSoon(link.sheet));

/** 만들어 붙이는 시트(adoptedStyleSheets)는 붙이기 전에 이것을 거친다 */
export function zoomSheet(s) { if (K !== 1) sheet(s); return s; }

/** 한 번, 첫 화면 앞에서. force = 시험할 때의 비율 */
export function installTextZoom(force) {
  if (typeof document === 'undefined' || !document.head) return 1;
  K = force > 0 ? force : measure();
  if (K === 1) return K;
  document.documentElement.dataset.textzoom = String(K);
  for (const s of document.styleSheets) sheet(s);
  new MutationObserver((list) => {
    for (const m of list) for (const n of m.addedNodes) {
      if (n.nodeName === 'STYLE') sheet(n.sheet);
      else if (n.nodeName === 'LINK' && n.rel === 'stylesheet') { if (n.sheet) sheet(n.sheet); else n.addEventListener('load', () => { sheetSoon(n.sheet); }, { once: true }); }
    }
  }).observe(document.head, { childList: true });
  return K;
}
