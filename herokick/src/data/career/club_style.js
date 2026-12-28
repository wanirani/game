// src/data/career/club_style.js — 구단과 색깔의 짝 (POLISH_SPEC 6.3). 담당 career.
//# allFunctionsCalledOnLoad
// 색깔 = 컴퓨터가 모는 상대 팀의 버릇: press 들이대기 · counter 잠그고 역습 · short 짧은 패스 · long 먼 슛 · body 몸싸움 · trick 재주꾼 (enums.js 의 FOE_STYLES).
// 숫자는 sim 의 것(balance_ai.js)이고 여기는 짝만 있다. 경기 앞의 한 줄은 text_screens.js 의 'career.foe.<색깔>'. 한 리그 안에 같은 색깔은 둘까지다.
// 동네와 권역의 구단은 색깔이 없다: 첫 두 무대는 지금 그대로다. 표에 없는 구단은 null 이고, 경기 설정에 options.foeStyle 을 넣지 않는 것과 같다.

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
