// src/career/gen.js — 일반 선수와 선수단 (CAREER_SPEC 8.3 · 15.1). 담당 career.
//# allFunctionsCalledOnLoad
// WHY gqbf

import { CB } from '../data/career/career_balance.js';
import { FB } from '../data/career/foe_balance.js';
import { getClub, getLeague } from '../data/career/leagues.js';
import { styleOfClub } from '../data/career/club_style.js';
import { topClub } from '../data/career/clubs_top.js';
import { wpStar } from '../data/career/wordplay.js';
import { hashRng, rand, chance, weighted, gauss } from './rng.js';
import { ATTRS, attrIndex, clamp, ovrOf, foldStats, extOf, buildOf } from './attrs.js';
import { genName } from './names.js';
import { bodyOf } from './body.js';
import { PEOPLE } from '../data/career/people.js';

const G = CB.gen;
/** 다섯 칸의 포지션 (sim 의 GK · DF · MF · FW1 · FW2) */
export const SLOT_ROLES = Object.freeze(['GK', 'DF', 'MF', 'FW', 'FW']);
/** 내 선수가 들어가는 칸 */
export const MY_SLOT = Object.freeze({ GK: 0, DF: 1, MF: 2, FW: 3 });

const L = G.look;
/** 무작위 외형 (한국 선수의 무게. 어느 칸도 0 이 아니다) */
export function genLook(r) {
  return {
    skin: 1 + weighted(r, L.skin), hair: weighted(r, L.hair), hairCol: weighted(r, L.hairCol), face: weighted(r, L.face),
    beard: weighted(r, L.beard), boots: weighted(r, L.boots), acc: 0,
  };
}

/** 포지션 모양으로 흩고 종합 능력을 ovr 에 맞춘 능력치 13칸 */
export function genAttrs(r, role, ovr) {
  const mod = CB.create.role[role];
  const W = CB.ovr[role];
  const attr = ATTRS.map((id) => ovr + (mod[id] || 0) * G.shape + (rand(r) * 2 - 1) * G.spread);
  const low = ATTRS.map((id) => G.floor[id] || (id === 'keeper' && role === 'GK' ? G.keeperFloor : G.min));
  const fit = () => { for (let i = 0; i < attr.length; i++) attr[i] = clamp(attr[i], low[i], G.max); };
  fit();
  for (let k = 0; k < 6; k++) {                 // 바닥에 걸린 만큼을 다른 무게 능력치가 나눠 맞춘다
    const gap = ovr - ovrOf(attr, role);
    if (Math.abs(gap) < 0.05) break;
    for (const id of ATTRS) if (W[id]) attr[attrIndex(id)] += gap;
    fit();
  }
  if (role !== 'GK') attr[attrIndex('keeper')] = G.keeperOther;
  const F = G.foot;
  const strong = clamp(F.base + F.perOvr * ovr, F.min, F.max);
  const both = chance(r, F.both);
  const left = chance(r, F.left);
  const hi = both ? Math.max(F.min, strong - F.bothCut) : strong;
  const lo = both ? hi : strong - F.weak;
  attr[attrIndex('footR')] = left ? lo : hi;
  attr[attrIndex('footL')] = left ? hi : lo;
  return attr.map((v) => Math.round(v));
}

const NO_SP = () => ({ shot: null, dribble: null, defense: null, save: null, ultimate: null });

/** 일반 선수 한 명 → PlayerDef (15.1). (WHY ejju) */
export function genPlayer(seed, { club = '', role, ovr, id = null, senior = 0, taken = null }) {
  const r = hashRng('gen', seed);
  const name = genName(r, { senior, taken: taken ? taken.names : null });
  const look = genLook(r);
  if (taken && taken.hairs) {                   // 같은 팀의 앞 선수와 머리 모양 · 색이 모두 같으면 다음 모양으로 (난수는 더 뽑지 않는다)
    const key = () => look.hair + '.' + look.hairCol;
    for (let i = 0; i < L.hair.length && taken.hairs.has(key()); i++) look.hair = (look.hair + 5) % L.hair.length;
    taken.hairs.add(key());
  }
  const H = G.height;
  const h = Math.round(clamp(H.mean[role] + gauss(r) * H.sd, CB.create.h[0], CB.create.h[1]));
  const build = Math.round(clamp(G.build.mean[role] + gauss(r) * G.build.sd, CB.create.build.min, CB.create.build.max) * 100) / 100;
  const style = G.styles[Math.floor(rand(r) * G.styles.length)];
  const voice = Math.floor(rand(r) * 3);
  const nos = G.numbers[role];
  let k = Math.floor(rand(r) * nos.length);
  while (taken && taken.nos.has(nos[k % nos.length]) && k < nos.length * 2) k += 1;
  const no = nos[k % nos.length];
  const attr = genAttrs(r, role, ovr);
  if (taken) { taken.names.add(name.name); taken.nos.add(no); }
  return {
    id: id || `gen.${seed}`, kind: 'generic', heroId: null, name: name.name, nameEn: name.nameEn, no, role, club,
    stats: foldStats(attr, role), ext: extOf(attr), height: h / 100, build, atkStyle: style, look,
    specials: NO_SP(), spPow: {}, cry: {}, voice, ult: false, grade: null, ovr: Math.round(ovrOf(attr, role)),
  };
}

/** 내 선수 → PlayerDef */
export function myDef(state) {
  const m = state.me, body = bodyOf(m);
  return {
    id: 'me', kind: 'custom', heroId: null, name: m.name, nameEn: m.nameEn, no: m.no, role: m.role, club: state.club ? state.club.id : '',
    stats: foldStats(m.attr, m.role, true), ext: extOf(m.attr), height: m.h / 100, build: buildOf(m.h, m.w), atkStyle: G.styles[0], look: { ...m.look },
    specials: NO_SP(), spPow: {}, cry: {}, voice: m.look.voice || 0, ult: false, grade: null, ovr: Math.round(ovrOf(m.attr, m.role)), ...(body ? { body } : null),
  };
}

/** 구단의 그 시즌 기본 세기: 단계의 OVR 범위 안 자리(base) + 시즌마다의 흔들림 */
export function clubOvr(state, clubId, leagueId) {
  const lid = leagueId || leagueOf(state, clubId);
  const lg = state.leagues[lid];
  const [lo, hi] = CB.tiers[getLeague(lid).tier].ovr;
  const c = getClub(clubId);
  return lo + (hi - lo) * c.base + (lg.drift[lg.clubs.indexOf(clubId)] || 0);
}

/** 그 구단이 지금 있는 리그 id */
export function leagueOf(state, clubId) {
  for (const lid of Object.keys(state.leagues)) if (state.leagues[lid].clubs.includes(clubId)) return lid;
  return null;
}

/** 도전 난이도가 상대 선수단의 종합 능력에 더하는 … (WHY ddva) */
export const boostOf = (state) => (isSoft(state) ? softOf(state).ovr : state.opts.difficulty * CB.opts.diffOvr);

/** 난이도의 네 칸: -1 쉬움 · 'soft' 조금 쉽게 … (WHY drnv) */
export const isSoft = (state) => state.opts.soft === true && state.opts.difficulty === 0;
/** '조금 쉽게' 가 이 단계의 상대에게 거는 값 { ovr 종합 능력, opp sim 능력치 } */
export const softOf = (state) => CB.opts.soft[Math.min(state.club ? state.club.tier : 0, CB.opts.soft.length - 1)];
export const diffOf = (state) => (isSoft(state) ? 'soft' : state.opts.difficulty);
export const DIFFS = [-1, 'soft', 0, 1];

// ── 이름이 정해진 선수와 몸의 모양 (TOP_SPEC 6.4 · 6.5) ──
const SEAT = { GK: 0, DF: 1, MF: 2, FW: 4 }, ASIDE = { DF: 2, MF: 1, FW: 4 };      // 서는 칸 · 내 구단에서 나와 포지션이 같으면 비켜 서는 칸
const TIP = { GK: 'keep', DF: 'wall', MF: 'pass', FW: 'finish' };      // career.star.tip.*
const BODY = { thin: 0.90, slim: 0.95, normal: 1, solid: 1.08, big: 1.15 };

/** 이름이 정해진 선수 → clubs_top.js 의 star 에 { slot … (WHY efbn) */
export function headOf(state, clubId) {
  const c = topClub(clubId), x = c && c.star, same = x && state.club && state.club.id === clubId && state.me.role === x.role;
  if (!x || (same && x.role === 'GK')) return null;
  return { tip: TIP[x.role], ...(x.id ? wpStar(x.id) : null), ...x, slot: (same ? ASIDE : SEAT)[x.role] };
}

/** 다섯 칸에 더하는 세기(합 0): 별의 덤 | 색깔의 … (WHY bhcy) */
function leanOf(state, clubId, tier, head) {
  const S = FB.star, by = tier < S.tier - 1 ? null : head && tier >= S.tier ? SLOT_ROLES.map((_, i) => (i === head.slot ? S.up : S.rest)) : FB.shape[styleOfClub(clubId)];
  if (!by || !state.club || state.club.id !== clubId) return by;
  const me = MY_SLOT[state.me.role];
  return by.map((v, i) => (i === me ? 0 : v + by[me] / 4));
}

/** 한 칸에 정해진 사람을 세운다. (WHY ujcq) */
function seat(list, x) {
  const was = list[x.slot];
  for (const d of list) { if (d.no === x.no) d.no = was.no; if (d.name === x.name) { d.name = was.name; d.nameEn = was.nameEn; } }
  list[x.slot] = { ...was, name: x.name, nameEn: x.back, no: x.no, height: x.h / 100, build: BODY[x.body] };
  return list;
}

// ── 새 표의 사람 (GROW_SPEC 6장) ──
const seasonOf = (state) => (state.season ? state.season.n : 1);
/** 그 시즌의 이 구단 { tier, mine 내가 뛰었는가 }. (WHY grgy) */
function yearOf(state, clubId, n) {
  if (state.club && state.club.id === clubId && n === seasonOf(state)) return { tier: state.club.tier, mine: true };
  const h = (state.history || []).find((x) => x.s === n && x.club === clubId);
  return h ? { tier: h.tier, mine: true } : { tier: getLeague(getClub(clubId).league).tier, mine: false };
}
/** 비어 있는 다음 칸: from 에서 step 씩 */
const free = (from, step, n, used) => { let k = from; for (let i = 0; i < n && used.has(k); i++) k = (k + step) % n; return k; };

/** 온 사람 하나의 생김새와 몸 (6.8). (WHY ztjc) */
function arrive(seed, role, { pack, tier, mark, others, was, no }) {
  const r = hashRng('face', ...seed), W = PEOPLE.look[pack === 'ko' && tier < 2 ? 'senior' : pack], A = PEOPLE.all, H = G.height, B = G.build, nos = G.numbers[role];
  const look = {
    skin: 1 + weighted(r, W.skin), hair: weighted(r, W.hair), hairCol: weighted(r, W.hairCol), face: weighted(r, A.face), beard: weighted(r, W.beard),
    boots: weighted(r, L.boots), acc: weighted(r, A.acc), brow: weighted(r, A.brow), sock: weighted(r, A.sock), flip: chance(r, 0.5) ? 1 : 0,
  };
  const h = Math.round(clamp(H.mean[role] + gauss(r) * H.sd, CB.create.h[0], CB.create.h[1])) / 100, build = Math.round(clamp(B.mean[role] + gauss(r) * B.sd, CB.create.build.min, CB.create.build.max) * 100) / 100;
  const past = was ? [...others, was] : others, hairs = new Set(past.map((x) => x.look.hair)), M = PEOPLE.mark, first = Math.floor(rand(r) * M.length), pick = Math.floor(rand(r) * nos.length);
  if (mark) Object.assign(look, M.map((_, i) => M[(first + i) % M.length]).find((x) => !hairs.has(x.hair)));
  look.hair = free(look.hair, 5, W.hair.length, hairs);
  look.face = free(look.face, 3, A.face.length, new Set(past.map((x) => x.look.face)));
  if (look.hair === 10 && look.acc === 1) look.acc = 2; // 땋은 머리에는 머리띠가 없다
  return { pack, tier, seed, role, look, h, build, no: nos[free(pick, 1, nos.length, new Set([...nos.keys()].filter((i) => no.has(nos[i]) || others.some((x) => x.no === nos[i]))))] };
}

/** 새 표의 이름과 생김새 (6.2 · 6.4): 다섯에 name … (WHY btdz) */
export function dress(list, { state, clubId, v, head = null }) {
  const F = PEOPLE.foreign, club = [state.seed, clubId], roll = (...k) => rand(hashRng(...k)), me = state.me ? MY_SLOT[state.me.role] : -1, ours = Boolean(state.club) && state.club.id === clubId;
  // 세 시즌씩 머무는 셋은 서로 다른 해에 떠난다: 한 해에 셋보다 많이 바뀌지 않는다
  const late = PEOPLE.stay.map((n, i) => Math.floor(roll('stay', ...club, i) * n)), step = roll('step', ...club) < 0.5 ? 1 : 2;
  late[2] = (late[1] + step) % 3; late[4] = (late[2] + step) % 3;
  const spots = [1, 2, 3, 4].filter((i) => !(ours && i === me)), mark = head && head.slot ? head.slot : spots[Math.floor(roll('mark', ...club) * spots.length)];
  const far = Math.floor(roll('guest', ...club) * 5), five = []; // 다른 나라의 선수는 구단마다 정해진 칸에만 온다: 한 팀의 위끝을 넘지 않는다
  for (let n = 1; n <= seasonOf(state); n++) {
    const at = yearOf(state, clubId, n), no = new Set([head ? head.no : 0, at.mine ? state.me.no : 0]);
    for (let i = 0; i < 5; i++) {
      const star = head && head.slot === i, nth = star ? 0 : Math.floor((n - 1 + late[i]) / PEOPLE.stay[i]), was = five[i];
      if (was && was.nth === nth) {
        if (!no.has(was.no)) continue; // 내 번호를 달고 있던 동료는 비켜 준다
        const nos = G.numbers[was.role]; was.no = nos.find((x) => !no.has(x) && !five.some((d) => d && d.no === x)) || was.no; continue;
      }
      const seed = [...club, star ? 'star' : i, nth], t = at.tier, most = F.most[t] || 0, guest = v >= 2 && !star && (i - far + 5) % 5 < most && roll('guest', ...seed) < (F.share[t] * 5) / most;
      const pack = guest ? Object.keys(F.by)[weighted(hashRng('pack', ...seed), Object.values(F.by))] : 'ko';
      five[i] = { nth, ...arrive(seed, SLOT_ROLES[i], { pack, tier: t, mark: i === mark, others: five.filter((d, k) => d && k !== i), was, no }) };
    }
  }
  return list.map((d, i) => {
    const x = five[i], n = genName(hashRng('name', ...x.seed), { senior: G.senior[x.tier] || 0, taken: state.me ? new Set([state.me.name.replace(/ /g, '')]) : null, pack: x.pack, part: i + 5 * (x.nth % 2) });
    return { ...d, name: n.name, nameEn: n.nameEn, no: x.no, look: x.look, height: x.h, build: x.build };
  });
}

/** 구단의 일반 선수 다섯 (칸 순서). (WHY cycq) */
export function squadOf(state, clubId, boost = 0) {
  const lid = leagueOf(state, clubId);
  const base = clubOvr(state, clubId, lid) + boost;
  const tier = getLeague(lid).tier;
  const key = [state.seed, clubId, state.season ? state.season.n : 1];
  const r = hashRng('squad', ...key);
  const off = SLOT_ROLES.map(() => (rand(r) * 2 - 1) * G.slot);
  const mid = off.reduce((a, b) => a + b, 0) / off.length;
  const taken = { names: new Set(state.me ? [state.me.name] : []), nos: new Set(), hairs: new Set() };
  const head = headOf(state, clubId), lean = leanOf(state, clubId, tier, head);
  const list = SLOT_ROLES.map((role, i) => genPlayer([...key, i].join('.'), {
    club: clubId, role, ovr: base + off[i] - mid + (lean ? lean[i] : 0), id: `${clubId}.${i}`, senior: G.senior[tier] || 0, taken,
  }));
  const five = state.names >= 1 ? dress(list, { state, clubId, v: Math.min(state.names, PEOPLE.v), head }) : list; // names 는 season.js 의 _rollOver 가 적는다
  return head ? seat(five, head) : five;
}

/** 에이스 효과 0 … 1: 내 종합 능력이 이 리그의 가운데보다 얼마나 높은가 (CB.ace) */
export function aceOf(state) {
  const [lo, hi] = CB.tiers[state.club.tier].ovr;
  return clamp((ovrOf(state.me.attr, state.me.role) - (lo + hi) / 2 - CB.ace.from) / (CB.ace.full - CB.ace.from), 0, 1);
}

/** 내 팀 다섯: 내 포지션 칸에 내 선수, 나머지 넷은 에이스 효과를 받는다 */
export function mySquad(state) {
  const ace = aceOf(state);
  const list = squadOf(state, state.club.id).map((d) => ({ ...d, stats: Object.fromEntries(Object.entries(d.stats).map(([k, v]) => [k, Math.round(clamp(v + ace * (CB.ace.by[k] || 0), 1, 10) * 100) / 100])) }));
  const slot = MY_SLOT[state.me.role];
  const mate = list.find((d, i) => i !== slot && d.no === state.me.no);
  if (mate) mate.no = list[slot].no;             // 내 번호는 내가 고른 대로 간다. 같은 번호를 달던 동료는 내가 밀어낸 선수의 번호를 받는다
  list[slot] = myDef(state);
  return list;
}

/** 다섯 선수의 포지션 OVR 평균 (5.3) */
export function teamOvr(defs) { return defs.reduce((s, d) => s + d.ovr, 0) / defs.length; }

// ── 섞은 세기와 별 (TOP_SPEC 6.1 · 6.5) ── (WHY zxeh)
function shareOf(state, clubId, mid) {
  const { base } = getClub(clubId), rank = state.leagues[leagueOf(state, clubId)].clubs.filter((id) => getClub(id).base > base).length;
  return ((FB.mixBy[state.club.tier] || []).find((x) => rank < x[0]) || [0, mid])[1];
}

/** 컵 상대의 띠와 섞는 몫 (3.3 · 6.1) → { band, mix }. 재어서 따로 둔 단계(FB.cup.own)가 먼저다 */
export function cupForce(tier, stage) {
  const o = FB.cup.own[tier];
  return { cut: Boolean(o && stage < o.cut), band: (o || FB.cup).band[stage], mix: o ? o.mix[stage] : (CB.tiers[tier].mix || 0) + FB.cup.mix[stage] };
}

/** 섞을 어려움 줄의 몫 → [동료, 상대의 전반 … (WHY adfa) */
export function mixOf(state, clubId, day) {
  const mid = CB.tiers[state.club.tier].mix || 0, cup = day && day.kind === 'cup', foe = cup ? cupForce(state.club.tier, day.stage).mix : 0, hard = state.opts.difficulty;
  if (!(mid + foe > 0)) return null;
  const by = (v) => { const x = hard < 0 ? 0 : (v + (hard > 0 ? FB.hardAdd : 0)) * (isSoft(state) ? FB.softMul : 1); return clamp(Math.round(x / FB.step + 1e-9) / Math.round(1 / FB.step), 0, 1); };
  const D = FB.doze, out = !cup && clubId === D.club ? [mid, D.first, by(D.second)] : [mid, ...Array(2).fill(by(cup ? foe : shareOf(state, clubId, mid)))];
  return out.some((v) => v > 0) ? out : null;
}

/** 이 구단의 별 → { slot 0 … 4, name, no, role, abil, sp … (WHY ugmv) */
export function starOf(state, clubId) {
  const lid = leagueOf(state, clubId), x = lid && getLeague(lid).tier >= FB.star.tier ? headOf(state, clubId) : null;
  return x && { slot: x.slot, name: x.name, no: x.no, role: x.role, abil: [...x.abil], sp: x.sp, tip: x.tip };
}
