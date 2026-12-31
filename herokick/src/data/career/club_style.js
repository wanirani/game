// src/data/career/club_style.js — 구단과 색깔의 짝 (POLISH_SPEC 6.3). 담당 career.
//# allFunctionsCalledOnLoad
// 자세한 말: docs/career/WHY.md 27

import { TOP_CLUBS } from './clubs_top.js';

export const CLUB_STYLE = Object.freeze({
  // 떡케이크 리그
  kr4_geoje: 'counter',      // 거저먹기
  kr4_jinju: 'press',        // 질주본능
  kr4_seogwipo: 'long',      // 서귤포
  kr4_yeoju: 'short',        // 여쭤봐요
  kr4_sejong: 'long',        // 새총 FC
  kr4_dangjin: 'trick',      // 당근이지
  kr4_jeongeup: 'short',     // 정답입니다
  kr4_goyang: 'body',        // 고향 앞으로
  // 핫케이크 리그
  kr3_yangpyeong: 'body',    // 양푼 비빔단
  kr3_gyeongju: 'short',     // 계주 선수단
  kr3_mokpo: 'long',         // 목표 FC
  kr3_pocheon: 'trick',      // 포춘쿠키
  kr3_siheung: 'press',      // 신흥강호
  kr3_pyeongtaek: 'counter', // 평생혜택
  kr3_chuncheon: 'press',    // 강력추천
  kr3_yeosu: 'counter',      // 여우야 뭐하니
  ...Object.fromEntries(TOP_CLUBS.map((c) => [c.id, c.style])),      // 컵케이크 · 케이크 리그: 구단의 표에 함께 적혀 있다
});

/** 구단의 색깔 | null */
export const styleOfClub = (id) => CLUB_STYLE[id] || null;
