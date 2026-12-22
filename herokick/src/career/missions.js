// src/career/missions.js — 경기 미션 뽑기와 판정 (CAREER_SPEC 6.5). 담당 career.

import { MATCH_MISSIONS, MISSION_SCALE } from '../data/career/missions.js';

const BY = new Map(MATCH_MISSIONS.map((m) => [m.id, m]));

const scaleOf = (half) => MISSION_SCALE.find((s) => half <= s[0])[1];

/** 이번 라운드에 나올 미션 셋의 id. CA1 은 늘 M01 · M02 · M03 */
export function offerMissions() { return MATCH_MISSIONS.slice(0, 3).map((m) => m.id); }

/** '도전' 미션인가 (코인이 더 많다) */
export const isHard = (id) => Boolean(BY.get(id) && BY.get(id).hard);

/** 화면에 보일 것 → { id, key: 글자 열쇠, n } */
export function missionInfo(id, role, half) {
  const m = BY.get(id);
  if (!m) return null;
  if (m.team) return { id, key: `career.mission.${id}.team`, n: m.team.maxConc };
  const c = m.by[role];
  return { id, key: `career.mission.${id}.${role}`, n: c.scale ? Math.ceil(c.n * scaleOf(half)) : c.n };
}

/**
 * 판정. rec = 내 선수의 실제 횟수 { g a sh p st kd sv } (바꾸지 않은 값), res 'W' | 'D' | 'L', conc = 내 팀 실점, half = 반 길이(초)
 * → { id, done, have, need }
 */
export function judgeMission(id, { role, half, rec, res, conc }) {
  const m = BY.get(id);
  if (!m) return { id, done: false, have: 0, need: 0 };
  if (m.team) return { id, done: res === 'W' && conc <= m.team.maxConc, have: conc, need: m.team.maxConc };
  const info = missionInfo(id, role, half);
  const have = { g: rec.g, a: rec.a, ga: rec.g + rec.a, sh: rec.sh, steal: rec.st + rec.kd, sv: rec.sv, p: rec.p }[m.by[role].stat] || 0;
  return { id, done: have >= info.n, have, need: info.n };
}
