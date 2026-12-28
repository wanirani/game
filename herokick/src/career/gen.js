// src/career/gen.js — 일반 선수와 선수단 (CAREER_SPEC 8.3 · 15.1). 담당 career.
//# allFunctionsCalledOnLoad
// 선수단은 저장하지 않는다: hash(커리어 시드, 구단 id, 시즌, 칸) 으로 언제나 똑같이 다시 만든다.

import { CB } from '../data/career/career_balance.js';
import { getClub, getLeague } from '../data/career/leagues.js';
import { hashRng, rand, chance, weighted, gauss } from './rng.js';
import { ATTRS, attrIndex, clamp, ovrOf, foldStats, extOf, buildOf } from './attrs.js';
import { genName } from './names.js';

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

/** 일반 선수 한 명 → PlayerDef (15.1). seed 는 씨앗(숫자나 글자), taken 은 이미 쓴 이름 · 번호 { names: Set, nos: Set } */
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
  const m = state.me;
  return {
    id: 'me', kind: 'custom', heroId: null, name: m.name, nameEn: m.nameEn, no: m.no, role: m.role, club: state.club ? state.club.id : '',
    stats: foldStats(m.attr, m.role, true), ext: extOf(m.attr), height: m.h / 100, build: buildOf(m.h, m.w), atkStyle: G.styles[0], look: { ...m.look },
    specials: NO_SP(), spPow: {}, cry: {}, voice: m.look.voice || 0, ult: false, grade: null, ovr: Math.round(ovrOf(m.attr, m.role)),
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

/** 도전 난이도가 상대 선수단의 종합 능력에 더하는 값 (squadOf 의 boost). 경기에 넣는 선수단(match.js)과 에이스를 고르는 선수단(gear.js 의 starSlot)이 함께 쓴다: 둘이 다르면 에이스로 알리는 선수와 가장 센 선수가 갈린다 */
export const boostOf = (state) => (isSoft(state) ? softOf(state).ovr : state.opts.difficulty * CB.opts.diffOvr);

/** 난이도의 네 칸: -1 쉬움 · 'soft' 조금 쉽게 · 0 보통 · 1 어려움. 저장에는 difficulty 0 에 soft: true 로 적는다: 그 칸을 모르는 옛 판은 '보통' 으로 읽는다 */
export const isSoft = (state) => state.opts.soft === true && state.opts.difficulty === 0;
/** '조금 쉽게' 가 이 단계의 상대에게 거는 값 { ovr 종합 능력, opp sim 능력치 } */
export const softOf = (state) => CB.opts.soft[Math.min(state.club ? state.club.tier : 0, CB.opts.soft.length - 1)];
export const diffOf = (state) => (isSoft(state) ? 'soft' : state.opts.difficulty);
export const DIFFS = [-1, 'soft', 0, 1];

/**
 * 구단의 일반 선수 다섯 (칸 순서). boost = 도전 난이도의 OVR 더하기.
 * 이름 · 얼굴 · 번호는 boost 와 상관없이 같다(난수를 뽑는 차례가 같다).
 */
export function squadOf(state, clubId, boost = 0) {
  const lid = leagueOf(state, clubId);
  const base = clubOvr(state, clubId, lid) + boost;
  const tier = getLeague(lid).tier;
  const key = [state.seed, clubId, state.season ? state.season.n : 1];
  const r = hashRng('squad', ...key);
  const off = SLOT_ROLES.map(() => (rand(r) * 2 - 1) * G.slot);
  const mid = off.reduce((a, b) => a + b, 0) / off.length;
  const taken = { names: new Set(state.me ? [state.me.name] : []), nos: new Set(), hairs: new Set() };
  return SLOT_ROLES.map((role, i) => genPlayer([...key, i].join('.'), {
    club: clubId, role, ovr: base + off[i] - mid, id: `${clubId}.${i}`, senior: G.senior[tier] || 0, taken,
  }));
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
