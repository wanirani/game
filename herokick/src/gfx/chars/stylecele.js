// src/gfx/chars/stylecele.js — 스타일 상점의 골 세리머니 17개: id → 동작 줄 (그림 전용 자료). 담당 gfx-chars.
//# allFunctionsCalledOnLoad
// 이름 · 값 · 조건은 data/career/styles.js 에 있고 여기서는 모른다. stylemove.js 가 읽어 styleMove(id, 'cele', has) 로 내준다.
//
// 줄의 모양은 joy.js 의 joyRow. 몸은 모두 'joy2' 묶음의 클립이고(달려와 서는 길 · 미끄러지는 길 · 걷는 길은 joy.js 의 표), alt 는 그 묶음이 아직 오지 않은 동안의 절차 자세다.
//   clip   첫 동작        then  'hold' 끝 자세 그대로(숨만 쉰다) | 'loop' 계속 돈다 | 이어서 돌릴 클립
//   fade   앞 동작에서 섞여 들어오는 시간(초)        mates  곁에 온 동료 둘이 함께 하는 클립

import { joyRow } from './joy.js';

const row = (clip, then, alt, o = {}) => joyRow('joy_' + clip, then, { alt: joyRow('proc:st_' + alt[0], alt[1], { fade: 0.2 }), ...o });

export const CELE = Object.freeze({
  // 처음부터 가진 셋
  ce_fist: row('fist', 'hold', ['fist', 'hold']),
  ce_hop: row('hopin', 'joy_cheer_arms', ['hop', 'loop']),
  ce_clap: row('clap', 'hold', ['clap', 'hold']),
  // 상점에서 사는 것
  ce_punch: row('punch', 'hold', ['punch', 'loop']),
  ce_tea: row('tea', 'hold', ['tea', 'hold']),
  ce_photo: row('photo', 'hold', ['photo', 'hold']),
  ce_baby: row('baby', 'hold', ['baby', 'loop'], { mates: 'joy_cradle' }),
  ce_point: row('point', 'hold', ['point', 'hold']),
  ce_stroll: row('stroll', 'loop', ['wide', 'hold']),
  ce_ring: row('ring', 'hold', ['ring', 'hold']),
  ce_phone: row('phone', 'hold', ['phone', 'loop']),
  ce_slide: row('slide', 'hold', ['slide', 'hold']),
  ce_fold: row('fold', 'hold', ['fold', 'hold']),
  ce_wide: row('wide', 'hold', ['wide', 'hold']),
  ce_flip: row('flip', 'hold', ['punch', 'loop']),
  ce_spin: row('spin', 'hold', ['spin', 'hold']),
  ce_zen: row('zen', 'hold', ['zen', 'hold']),
});
