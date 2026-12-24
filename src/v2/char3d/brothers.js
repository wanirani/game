// v2 char3d — THE SIX BROTHERS (PIECE 4, BODIES2): one body (ember_knight), a thing each. Pure data, no imports: the rules, the scenes, the area files and Node tools read this one table. docs/v2/PIECE4.md 5.2, 5.3 · docs/v2/ANIM_LIBRARY.md 19
//   R, L     what is in the right and on the left hand (assets/v2/char3d/<id>.glb; null = nothing)
//   hold     how: 'pole' both hands on a shaft · 'shield' the left arm carries it · 'one' one hand (char3d/holds.js, oath.js)
//   idle, walk, turn   the clips he stands and goes with; turn = how fast he turns (degrees a second; the others: 540)
//   moves    name -> [clip, speed, wind-up s, strike s, recover s, reach px, ...]: { clip, speed, windup, strike, recover, reach }. The strike second of the clip is clip.meta.strike[0] / speed = windup: nothing has to be warped at 보통
//            step = px he goes forward by himself during the strike (the clip leans and lunges by about half of it)
//   chain    the order of his blows when he strikes more than once ("then" = the pause before the next wind-up, s)
// In a scene: cast.actor('ember_knight', null, { who: 'rolf' }) or, for a body out of the pool, cast.arm(actor, 'rolf'). The things are loaded with cast.load([{ model: 'ember_knight', who: ['rolf', 'ian'] }], ...).
const M = (clip, windup, strike, recover, reach, more) => Object.freeze({ clip, speed: 1, windup, strike, recover, reach, ...more });
export const BROTHERS = Object.freeze({
  rolf: { name: '롤프', R: 'w_watch_halberd', L: null, hold: 'pole', idle: 'idle_combat', walk: 'walk', turn: 90, moves: { blow: M('pole_thrust', 0.6, 0.12, 0.9, 150, { step: 34 }), chop: M('pole_chop', 0.6, 0.12, 0.9, 130, { step: 16 }) }, chain: ['blow'] },
  ian: { name: '이안', R: 'w_scale_blade', L: null, hold: 'one', idle: 'idle_combat', walk: 'walk', turn: 540, moves: { blow: M('blade_a', 0.6, 0.12, 0.9, 100, { step: 10 }), blow2: M('blade_b', 0.34, 0.12, 0.9, 100, { step: 22 }) }, chain: ['blow', 'blow2'], then: 0.1 },
  dit: { name: '디트', R: null, L: 'w_scale_shield', hold: 'shield', idle: 'idle_combat', walk: 'guard_walk', turn: 220, moves: { push: M('dit_push', 0.45, 0.12, 0.6, 70, { step: 24 }), blow: M('mad_a', 0.6, 0.12, 0.9, 100, { step: 20 }), blow2: M('mad_b', 0.4, 0.12, 0.9, 100, { step: 20 }) }, chain: ['blow', 'blow2', 'blow'], then: 0.05 },
  bern: { name: '베른', R: 'w_coal_shovel', L: null, hold: 'pole', idle: 'idle_combat', walk: 'walk', turn: 540, moves: { coals: M('coal_fling', 0.7, 0.1, 0.8, 420, { marks: 2, r: 60 }), blow: M('pole_chop', 0.6, 0.12, 0.9, 100, { step: 12 }) }, chain: ['coals'] },
  loren: { name: '로렌', R: 'w_long_spear', L: null, hold: 'pole', idle: 'idle_combat', walk: 'walk', turn: 540, moves: { run: M('spear_charge', 0.7, 0.5, 0.9, 380, { speedPx: 520, charge: true }), blow: M('pole_thrust', 0.6, 0.12, 0.9, 150, { step: 34 }) }, chain: ['run'] },
  markus: { name: '마커스', R: 'w_flanged_mace', L: null, hold: 'one', idle: 'idle_combat', walk: 'walk', turn: 300, moves: { blow: M('mace_a', 0.6, 0.14, 0.9, 100, { step: 18 }), blow2: M('mace_b', 0.6, 0.14, 0.9, 100, { step: 18 }), blow3: M('mace_c', 0.8, 0.16, 0.9, 100, { step: 14 }) }, chain: ['blow', 'blow2', 'blow3'], then: 0.25 },
});
/** the order in which the hunter meets them; the flags are p4_<id>_sent */
export const BROTHER_IDS = Object.freeze(['rolf', 'ian', 'dit', 'bern', 'loren', 'markus']);
/** the clips every one of them has: struck on black iron (0.3 s, half a step back and the plates shake) · on his knees · relieved · up again · the empty iron that shakes */
export const BROTHER_CLIPS = Object.freeze({ iron: 'rattle_hit', kneel: 'relieve', relieved: 'relieved', up: 'rise_again', shake: 'rattle' });
