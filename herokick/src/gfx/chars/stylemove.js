// src/gfx/chars/stylemove.js — 스타일 id 와 부분 → 동작 (자리만 잡아 둔 파일. 동작 담당이 통째로 바꾼다).
//
//   styleMove(id, part, has) → 얼린 동작 줄 | null      null 이면 부른 쪽이 지금의 기본 동작을 쓴다
//     part 'cele' | 'shot.charge' | 'shot.firm' | 'shot.curl' | 'shot.knuckle' | 'shot.first' | 'drib.run' | 'drib.idle' | 'drib.feint'
//     has(name) → 그 클립이 지금 있는가
//   styleClips(style) → 경기 중에 미리 구울 클립 이름들       hasMove(id) → 진열대에 있는 id 의 동작이 있는가
//   endScene → 이긴 경기의 끝에 세리머니를 보여 주는가 (상점의 골키퍼 안내가 이것을 보고 글을 고른다)
// 이 파일은 data/career 를 들이지 않는다: 상점이 넘긴 id 만 안다.

export const styleMove = () => null;
export const styleClips = () => [];
export const hasMove = () => true;
export const endScene = false;
