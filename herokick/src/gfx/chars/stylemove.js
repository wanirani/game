// src/gfx/chars/stylemove.js — 스타일 id 와 부분 → 동작 줄 (STYLE_SPEC 6.3). 담당 gfx-chars.
//# allFunctionsCalledOnLoad
// 자료는 두 표에 있다: stylecele.js 의 CELE (골 세리머니) · styleform.js 의 FORMS (슛 폼 · 드리블, { id: { 부분: 줄 } }).
//
//   styleMove(id, part, has) → 얼린 동작 줄 | null      null 이면 부른 쪽이 지금의 기본 동작을 쓴다
//     part 'cele' | 'shot.charge' | 'shot.firm' | 'shot.curl' | 'shot.knuckle' | 'shot.first' | 'drib.run' | 'drib.idle' | 'drib.feint'
//     has(name) → 그 클립이 지금 있는가 ('proc:' 절차 자세는 언제나 있으므로 묻지 않는다)
//   styleClips(style) → 경기 중에 미리 구울 클립 이름들       hasMove(id) → 진열대에 있는 id 의 동작이 있는가
//   endScene → 이긴 경기의 끝에 세리머니를 보여 주는가 (상점의 골키퍼 안내가 이것을 보고 글을 고른다)
// 이 파일은 data/career 를 들이지 않는다: 상점이 넘긴 id 만 안다.

import { CELE } from './stylecele.js';
import { FORMS } from './styleform.js';

const at = (table, id) => (typeof id === 'string' && Object.prototype.hasOwnProperty.call(table, id) ? table[id] : null);
const here = (clip, has) => clip.startsWith('proc:') || !has || has(clip);

export function styleMove(id, part, has) {
  if (part !== 'cele') { const f = at(FORMS, id); return (f && f[part]) || null; }
  const r = at(CELE, id);
  return !r || here(r.clip, has) ? r : r.alt;
}

export function styleClips(style) {
  const out = new Set();
  for (const id of (style && Array.isArray(style.cele) && style.cele) || []) {
    const r = at(CELE, id);
    if (r) for (const n of [r.clip, r.then, r.alt && r.alt.clip]) if (n && n !== 'hold' && n !== 'loop') out.add(n);
  }
  return [...out];
}

export const hasMove = (id) => !!(at(CELE, id) || at(FORMS, id));
export const endScene = true;
