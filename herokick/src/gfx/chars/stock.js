// src/gfx/chars/stock.js — 이 경기에서 그 선수가 틀 수 있는 클립을 모두, 틀지 않는 것은 하나도 (17.7절). 담당 gfx-chars.
//# allFunctionsCalledOnLoad
// 막 뒤에서 이 목록대로 다 마련하므로 경기 중에는 클립을 풀거나 묶는 일이 없다. 이름은 고르는 표(animmap.js · airmap.js · kicks.js · party.js)에서 그대로 가져온다:
// 표에 동작을 더하면 여기에도 저절로 들어온다. 표 밖의 이름(줄 안에 적힌 것)만 아래에 적는다.
//   playOf(src, def, keeper, special) → 뛰는 동안의 이름들          emoteOf(src, match, id, who, styled) → 골 · 경기 앞뒤의 이름들
//   aimsOf(src, def, special) → 공에 맞추는 발동 동작들             빠뜨린 이름은 그때 만든다(예전처럼): 그림은 언제나 맞다
import { STRIKE_ANIM, LAUNCH_ANIM, GUARD_ANIM, DRIBBLE_ANIM, DEFENSE_ANIM, introClip } from './animmap.js';
import { AIR_CLIPS, KEEPER_CLIPS } from './airmap.js';
import { KICK_CLIPS } from './kicks.js';
import { habitOf, pairClips, partyClips, sideOf } from './party.js';

/** 누구나: 서기 · 걸음 · 뛰어오르기 · 맞고 넘어지고 일어나기 · 굳기 */
const EVERY = Object.freeze(['idle', 'ready', 'tired', 'walk', 'run', 'sprint', 'dribble', 'backpedal', 'strafe_l', 'strafe_r', 'run_stop', 'mv_ready_a', 'mv_ready_b', 'mv_ready_c', 'mv_brake_l', 'mv_brake_r', 'mv_cut_l', 'mv_cut_r', 'mv_spin_l', 'mv_spin_r',
  'fl_hop', 'jump', 'air', 'land', 'call_ball', 'fl_roll', 'fl_hit', 'fl_hit_l', 'fl_hit_r', 'hit_light', 'stumble', 'fl_back', 'fl_fwd', 'fl_drop', 'fl_up', 'trip', 'rise', 'roll', 'block', 'shocked', 'burn_hop', 'stun', 'sit_down', 'sit_idle']);
/** 걸음 섞임(motion.js 의 LOCO_SLOTS)과 chars.js 의 PREBAKE 에 더 있는 것 */
const MOVES = Object.freeze(['mv_walk', 'mv_run', 'mv_sprint', 'mv_drib', 'mv_side_l', 'mv_side_r', 'mv_back', 'mv_back_l', 'mv_back_r', 'mv_jog', 'chip', 'volley', 'volley_l', 'cheer']);
/** 새 묶음을 받지 못했을 때만: [이것이 없으면, 이것들] */
const OLD = Object.freeze([['fl_hop', ['hurdle']], ['fl_hit', ['stagger', 'stagger_r', 'hit_heavy']], ['fl_fwd', ['launched', 'blown_away']], ['fl_up', ['getup', 'knockdown']], ['mv_spin_l', ['spin_move', 'spin_move_l']], ['fl_roll', ['roll']], ['sh_charge', ['shoulder', 'shoulder_r']],
  ['sl_slide', ['slide_tackle', 'slide_tackle_l']], ['k_drive', ['pass', 'pass_l', 'shot', 'shot_l', 'chip']], ['hd_jump', ['header', 'volley', 'volley_l', 'sp_header', 'sp_scissor', 'overhead_kick']]]);
/** 골키퍼: 새 것(airmap.js 의 KEEPER_CLIPS) 밖에서 */
const KEEPER = Object.freeze(['gk_ready', 'gk_scoop', 'gk_scoop_run', 'gk_smother', 'gk_parry', 'block_hit', 'getup']);
const KEEPER_OLD = Object.freeze(['gk_tip', 'gk_catch_high', 'gk_dive_l', 'gk_dive_r', 'gk_throw', 'gk_long', 'carry', 'getup']);

const add = (S, src, n) => { if (n) { S.add(n); if (src.has(n + '_l')) S.add(n + '_l'); } };
/** 필살 돌파 · 수비의 표 한 줄에 든 클립들 */
function rowNames(S, r) { if (r) for (const c of Object.values(r)) for (const q of c.split ? c.split.slice(1) : [c]) if (q.clip) S.add(q.clip); }

/** 누가 나와도 쓰는 것과 그 두 팀의 것: 메뉴에서 쉬는 동안 미리 마련한다 (chars/idle.js). names = 축하 묶음의 이름들 */
export function aheadOf(src, names, squads, special) {
  const S = new Set([...EVERY, ...MOVES, ...KICK_CLIPS, ...AIR_CLIPS.map((q) => q[0]).filter((n) => n[0] !== 'f'), ...KEEPER_CLIPS, ...KEEPER, ...names.filter((n) => /^joy_(sad|hug|five|cheer|arrive|part|open|run|keeper|gk_down)/.test(n))]);
  for (let i = 0; i < 10; i++) for (const lead of [false, true]) S.add(introClip(i, lead));
  for (const list of squads || []) list.forEach((d, i) => { for (const n of [...playOf(src, d, i === 0, special), ...partyClips(d.id, null, i === 0)]) S.add(n); });
  return [...S].filter((n) => n.startsWith('proc:') || src.has(n));
}

export function playOf(src, def, keeper, special) {
  const S = new Set(EVERY), style = STRIKE_ANIM[(def && def.atkStyle) || 'fist'] || STRIKE_ANIM.fist;
  for (const [n, old] of OLD) if (!src.has(n)) for (const c of old) S.add(c);
  for (const v of Object.values(style)) add(S, src, Array.isArray(v) ? (src.has(v[0]) ? v[0] : v[1]) : v);
  if (keeper) { for (const n of KEEPER_CLIPS) S.add(n); for (const n of KEEPER) S.add(n); if (!KEEPER_CLIPS.every(src.has)) for (const n of KEEPER_OLD) S.add(n); }
  for (const q of Object.values((def && def.specials) || {})) {
    const sp = typeof q === 'string' ? special(q) : q, ch = (sp && sp.choreo) || {}; if (!sp) continue;
    const L = LAUNCH_ANIM[ch.launch], G = GUARD_ANIM[ch.guard];
    S.add(sp.kind === 'ultimate' ? 'roar' : 'power_up'); if (sp.kind === 'ultimate') S.add('cast_big');
    if (L) { const on = src.has(L.main), pre = on ? L.pre : L.fallback[0]; S.add(on ? L.main : L.fallback[1]); if (pre) S.add(pre.clip); } else if (sp.kind === 'shot' || sp.kind === 'ultimate') S.add('shot');
    if (sp.kind === 'save') { if (G) { S.add(G.clip); if (G.end) S.add(G.end); if (G.after === 'carry') S.add('carry'); } else S.add('gk_catch_high'); }
    if (sp.kind === 'dribble') rowNames(S, DRIBBLE_ANIM[sp.archetype]);
    if (sp.kind === 'defense') rowNames(S, DEFENSE_ANIM[sp.archetype]);
  }
  return S;
}

/** 공에 발을 맞추는 발동 동작 [클립, 사건]: 닿는 자리를 이 몸에서 미리 잰다 (chars.js 의 _align) */
export function aimsOf(src, def, special) {
  const out = [];
  for (const q of Object.values((def && def.specials) || {})) { const sp = typeof q === 'string' ? special(q) : q, L = sp && sp.choreo && LAUNCH_ANIM[sp.choreo.launch]; if (L) out.push([src.pick(src.has(L.main) ? L.main : L.fallback[1]), L.ev]); }
  return out;
}

export function emoteOf(src, match, id, who, styled) {
  const S = new Set(['idle', 'ready']), p = match.players[id], h = habitOf(match, id), t0 = id < 5 ? 0 : 5;
  for (const k of [false, true]) { const c = introClip(id, k); if (src.has(c)) S.add(c); else if (k) S.add('wave'); }
  for (const n of [...partyClips(who, h, p.isGK), ...pairClips(match, id), ...styled(id), 'joy_part', 'joy_part_l']) S.add(n);
  if (p.isGK) for (const c of ['joy_gk_down', 'joy_gk_down2']) S.add(c + sideOf(who));
  else for (let i = t0 + 1; i < t0 + 5; i++) if (i !== id && match.players[i] && styled(i).some((n) => n.startsWith('joy_cradle'))) S.add('joy_cradle' + h.side);      // 동료의 세리머니를 곁에서 함께
  if (![...S].every((n) => n.startsWith('proc:') || src.has(n) || src.has(n.replace(/_l$/, '')))) for (const n of ['celebrate_backflip', 'flex', 'cheer', 'celebrate_slide', 'proc:st_fist', 'proc:st_punch', 'proc:st_wide', 'proc:st_point', 'proc:mt_arms']) S.add(n);      // 축하 묶음을 받지 못했다
  return S;
}

/** 뛰는 동안 윗몸에만 거는 것 */
export const UPPER = Object.freeze(['call_ball', 'hit_light', 'tr_chest', 'mv_ready_a', 'mv_ready_b']);      // 뒤의 둘은 골 뒤에 기다리며 걸을 때 (animmap.js waitRow)
export const KEEPER_UPPER = Object.freeze(['gk_set', 'gk_ready', 'gk_chest', 'gk_high', 'gk_fist', 'gk_tips']);
