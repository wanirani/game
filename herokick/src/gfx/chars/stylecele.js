// src/gfx/chars/stylecele.js — 스타일 상점의 골 세리머니 17개: id → 동작 줄 (그림 전용 자료). 담당 gfx-chars.
// 이름 · 값 · 조건은 data/career/styles.js 에 있고 여기서는 모른다. stylemove.js 가 읽어 styleMove(id, 'cele', has) 로 내준다.
//
// 줄 = { clip, then, n, fade, yaw, travel, look, mates, alt }
//   clip   첫 동작 ('proc:' 은 절차 자세 procanim.js, 나머지는 assets/clips)      n  몇 번 되풀이하고 넘어가는가
//   then   'hold' 끝 자세 그대로(숨만 쉰다) | 'loop' 계속 돈다 | 이어서 돌릴 클립
//   fade   앞 동작에서 섞여 들어오는 시간(초)
//   yaw    몸이 보는 쪽에 더하는 각(도, + = 화면 오른쪽)       travel  앞으로 걸어가는 빠르기(m/s)       look  머리를 카메라 쪽으로 돌리는 각(도)
//   mates  곁에 온 동료 둘이 함께 하는 클립                    alt     첫 클립을 아직 못 받았을 때의 줄

const row = (clip, then, fade, o = {}) => Object.freeze({ clip, then, n: 1, fade, yaw: 0, travel: 0, look: 0, mates: null, alt: null, ...o });

export const CELE = Object.freeze({
  // 처음부터 가진 셋
  ce_fist: row('proc:st_fist', 'hold', 0.18),
  ce_hop: row('party_hop', 'proc:mt_arms', 0.20, { n: 2, alt: row('proc:mt_arms', 'loop', 0.20) }),
  ce_clap: row('party_clap', 'proc:mt_clap', 0.20, { alt: row('proc:mt_clap', 'loop', 0.20) }),
  // 상점에서 사는 것
  ce_punch: row('proc:st_punch', 'loop', 0.15),
  ce_tea: row('proc:st_tea', 'hold', 0.25),
  ce_photo: row('proc:st_photo', 'hold', 0.22),
  ce_baby: row('proc:st_baby', 'loop', 0.25, { mates: 'proc:st_baby' }),
  ce_point: row('proc:st_point', 'hold', 0.25),
  ce_stroll: row('walk', 'loop', 0.30, { yaw: 52, travel: 0.70, look: 35 }),     // 다리는 걸음 섞임 (animmap 의 celeRow · stage/venuecam.js 가 자리를 옮긴다)
  ce_ring: row('proc:st_ring', 'hold', 0.25),
  ce_phone: row('proc:st_phone', 'loop', 0.20),
  ce_slide: row('proc:st_slide', 'hold', 0.12, { yaw: 32 }),
  ce_fold: row('proc:st_fold', 'hold', 0.30),
  ce_wide: row('proc:st_wide', 'hold', 0.30),
  ce_flip: row('celebrate_backflip', 'proc:mt_arms', 0.12, { alt: row('proc:st_punch', 'loop', 0.15) }),
  ce_spin: row('proc:st_spin', 'hold', 0.15),
  ce_zen: row('proc:st_zen', 'hold', 0.25),
});
