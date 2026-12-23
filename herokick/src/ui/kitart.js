// src/ui/kitart.js — 스포츠풍 메뉴의 그림 놓기와 팀 견주기 (docs/FABLE_PLAN.md 2.2 "메뉴 스킨 결정: 스포츠풍"). 담당 ui.
// 타이틀 뒤 첫 화면을 열 때 index.js 의 show() 가 import() 로 받아 ui.kx 에 둔다 — 타이틀까지 받는 양에 들지 않는다.
// 그림은 매니페스트에 있을 때만 그 화면에서 요청한다. 없거나 못 받으면 CSS 로 그린 판(css/kit.css · ui.css)이 그대로 남는다.
// 규칙: 패널은 스포츠(CSS), 영웅은 금박 — 금박 틀(frame_hero)은 주장 흉상에만 쓴다.

import { el } from './hud.js';
import { t, keyDevice, clean } from './text.js';

export const STATS = ['speed', 'power', 'shot', 'pass', 'defense', 'tech'];

/** 그림 하나 → <img> | null (매니페스트에 없으면 요청하지 않는다). 다 받으면 보이고(부모에 ui-got), 못 받으면 사라진다 */
export function img(ctx, path, cls, parent) {
  const a = ctx && ctx.assets;
  if (!a || typeof a.has !== 'function' || a.has(path) !== true) return null;
  const im = el('img', 'ui-img ui-img-wait ' + cls, parent);
  im.alt = '';
  im.draggable = false;
  im.decoding = 'async';
  im.addEventListener('load', () => { im.classList.remove('ui-img-wait'); if (im.parentNode) im.parentNode.classList.add('ui-got'); });
  im.addEventListener('error', () => im.remove());
  im.src = a.url(path);
  return im;
}

/** 화면 오른쪽의 큰 그림 (ui/bg_<key>.webp). 한 화면에 하나 — 다시 부르면 새 그림을 다 받은 뒤 바꿔 끼운다. key 가 없으면 사선 무늬만 */
export function art(ctx, root, key) {
  let box = root.querySelector(':scope > .ui-art');
  if (!box) { box = el('div', 'ui-art', null); root.insertBefore(box, root.firstChild); }
  if (box.dataset.key === (key || '')) return box;
  box.dataset.key = key || '';
  const old = [...box.children];
  const drop = () => { for (const o of old) o.remove(); };
  const im = key ? img(ctx, `ui/bg_${key}.webp`, 'ui-art-img', box) : null;
  if (im) im.addEventListener('load', drop); else drop();
  return box;
}

/** 팀 문장. 나라(id 세 글자)면 금테 문장 그림, 그림이 없거나 드림팀이면 팀 색 원판, 색도 없으면 물음표 */
export function crest(ctx, id, colors, parent, big) {
  const box = el('span', 'ui-crest' + (big ? ' ui-crest-big' : ''), parent);
  if (colors && colors.primary) {
    box.style.setProperty('--c1', colors.primary);
    box.style.setProperty('--c2', colors.secondary || colors.primary);
  } else box.classList.add('ui-crest-none');
  if (typeof id === 'string' && /^[a-z]{3}$/.test(id)) img(ctx, `ui/emblem_${id}${big ? '' : '_s'}.webp`, 'ui-crest-img', box);
  return box;
}

export function flag(ctx, id, parent) { return img(ctx, `ui/flag_${id}.webp`, 'ui-flag', parent); }

/** 원소 메달 (28-48 px). 그림이 없으면 그 원소 색의 점 */
export function elem(ctx, name, parent) {
  const box = el('span', 'ui-elem', parent);
  let info = null;
  try { info = ctx.data.elementInfo(name); } catch { info = null; }
  if (info) { box.style.setProperty('--c1', info.primary); box.title = clean(info.name); }
  img(ctx, `ui/icon_${name}.webp`, 'ui-elem-img', box);
  return box;
}

/** 다섯 영웅의 능력치 평균 → { speed … tech, all } (0-10) | null */
export function teamStats(data, lineup) {
  const out = { all: 0 };
  let n = 0;
  for (const k of STATS) out[k] = 0;
  for (const id of lineup || []) {
    let h = null;
    try { h = data.getHero(id); } catch { h = null; }
    if (!h || !h.stats) continue;
    n += 1;
    for (const k of STATS) out[k] += Number(h.stats[k]) || 0;
  }
  if (!n) return null;
  for (const k of STATS) { out[k] /= n; out.all += out[k] / STATS.length; }
  return out;
}

/** 별 다섯 (v = 0-5, 반 개 단위) */
export function stars(parent, v) {
  const s = el('span', 'ui-stars', parent);
  s.style.setProperty('--v', String(v));
  return s;
}

/** 전신 그림이 화면 왼쪽을 보고 선 주장 */
const LOOKS_LEFT = Object.freeze(['julius_caesar', 'alexander']);

/**
 * 주장 흉상 칸: 팀 색 판 + 그림 창 + 금박 틀(frame_hero 의 창 [16,28,325,408] / 342x512 — 자리는 CSS).
 * 창에는 전신 그림(portraits/<id>_full.webp)이 있으면 그것을 머리 쪽에 맞춰 채우고, 없으면 초상(그림 또는 그려 낸 것)을 넣는다.
 * left = 화면 왼쪽에 서는 편: 왼쪽을 보게 그린 주장은 그림을 뒤집어 상대를 보게 한다.
 */
export function bust(ui, heroId, colors, parent, left = false) {
  const box = el('div', 'ui-bust' + (heroId ? '' : ' ui-bust-none') + (left && LOOKS_LEFT.includes(heroId) ? ' ui-bust-turn' : ''), parent);
  if (colors && colors.primary) box.style.setProperty('--c1', colors.primary);
  const win = el('div', 'ui-bust-win', box);
  if (heroId && (typeof heroId !== 'string' || !img(ui.ctx, `portraits/${heroId}_full.webp`, 'ui-bust-img', win))) win.appendChild(ui.portrait(heroId, 160, { colors }));
  img(ui.ctx, 'ui/frame_hero.webp', 'ui-bust-frame', box);
  return box;
}

function bar(row, s, k, color, left, win) {
  const v = s ? s[k] : 0;
  const num = el('span', 'ui-sb-num' + (left ? ' ui-cmp-l' : '') + (win ? ' ui-cmp-win' : ''), null, s ? v.toFixed(1) : '?');
  const b = el('span', 'ui-sb' + (left ? ' ui-sb-l' : ''), null);
  b.style.setProperty('--v', v.toFixed(2));
  if (color) b.style.setProperty('--c', color);
  row.append(...(left ? [num, b] : [b, num]));
}

/** 능력치 여섯 줄을 등 맞대어 견준다. a · b = teamStats 의 값 (모르는 쪽은 null → 빈 막대와 물음표), ca · cb = 채움 색 */
export function compare(parent, a, b, ca, cb) {
  parent.textContent = '';
  for (const k of STATS) {
    const row = el('div', 'ui-cmp-row', parent);
    const d = a && b ? a[k] - b[k] : 0;
    bar(row, a, k, ca, true, d > 0.05);
    el('span', 'ui-cmp-name', row, t('hero.stat.' + k));
    bar(row, b, k, cb, false, d < -0.05);
  }
}

/** 팀 고르기의 한쪽 판: 주장 흉상 · 국기 · 문장 · 이름 · 별. info = teamselect.js 의 teamInfo 값 | null (아직 고르지 않은 쪽), left = 왼쪽 판 → 능력치 평균 */
export function teamSide(ui, box, info, tag, left) {
  const data = ui.ctx.data;
  const c = (info && info.colors) || null;
  const nation = info && info.kind === 'nation' ? info.value : null;
  box.textContent = '';
  box.classList.toggle('ui-ts-none', !c);
  box.style.setProperty('--c1', c ? c.primary : '');
  const top = el('div', 'ui-ts-top', box);
  bust(ui, info && info.captain, c, top, left);
  const id = el('div', 'ui-ts-id', top);
  if (nation) flag(ui.ctx, nation, id);
  crest(ui.ctx, nation, c, id, true);
  if (info && info.captain) {
    let cap = info.captain;
    try { cap = clean(data.getHero(info.captain).name); } catch { cap = info.captain; }
    el('span', 'ui-tag ui-tag-captain', id, t('team.captain'));
    el('div', 'ui-ts-cap', id, cap);
  }
  const name = el('div', 'ui-ts-name' + (info && info.name.length > 6 ? ' ui-ts-long' : ''), box, info ? info.name : t('opt.away'));
  if (tag) el('span', 'ui-tag', name, tag);
  const s = info ? teamStats(data, info.lineup) : null;
  const rate = el('div', 'ui-ts-rate', box);
  if (s) stars(rate, Math.round(s.all) / 2);
  if (info) el('span', 'ui-ts-en', rate, info.kind === 'nation' ? (info.nameEn || info.sub) : info.sub);
  return s;
}

/** 다섯 영웅 한 줄 (초상 · 역할 · 이름). rows = teamselect.js 의 lineupOf 값 */
export function lineup(ui, box, rows, colors) {
  box.textContent = '';
  for (const { hero, role, captain } of rows) {
    const cell = el('div', 'ui-lu' + (captain ? ' ui-lu-cap' : ''), box);
    cell.appendChild(ui.portrait(hero.id, 52, { colors }, role));
    el('span', 'ui-tag ui-tag-role', cell, t('role.' + role));
    el('div', 'ui-lu-name', cell, clean(hero.name));
  }
}

/** 화면 아래의 단추 안내 띠 (이동 · 바꾸기 · 결정 · 뒤로). 터치로 하는 사람에게는 그리지 않는다 */
export function hint(ui, root, cur) {
  const dev = keyDevice(ui.ctx);
  if (dev === 'touch') return null;
  const pad = dev === 'pad';
  const box = el('div', 'ui-hint' + (pad ? ' ui-hint-pad' : ''), root);
  const add = (caps, label) => {
    const it = el('span', 'ui-hint-item', box);
    for (const c of caps) el('span', 'ui-cap' + (c === '' ? ' ui-cap-dir' : pad && /^[A-Z]$/.test(c) ? ' ui-cap-pad' : ''), it, c);
    el('span', 'ui-hint-label', it, label);
  };
  add([''], t('nav.move'));
  if (cur.items.some((it) => it.change)) add(['<', '>'], t('nav.change'));
  add([pad ? 'A' : 'Enter'], t('pick.select'));
  if (cur.back !== null && cur.back !== undefined) add([pad ? 'B' : 'Esc'], t('nav.back'));
  return box;
}
