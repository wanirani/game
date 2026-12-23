// src/career/missions.js — 경기 미션 뽑기와 판정 (CAREER_SPEC 6.5). 담당 career.

import { MATCH_MISSIONS, MISSION_SCALE } from '../data/career/missions.js';

const BY = new Map(MATCH_MISSIONS.map((m) => [m.id, m]));

const scaleOf = (half) => MISSION_SCALE.find((s) => half <= s[0])[1];

const fits = (m, role) => Boolean(m.team || (m.by && m.by[role]));

/**
 * 이번 라운드(0부터)에 나올 미션 셋의 id: [포지션 기본, 도전, 쉬운 것]. 난수 없이 라운드로만 정한다.
 * 첫 칸은 늘 M01 이다: 미리 골라져 있는 칸이라 단계의 숫자(평판 · 경험치)를 이것으로 쟀다. 첫 라운드는 M01 · M02 · M03
 */
export function offerMissions(round = 0, role = 'FW') {
  const rest = MATCH_MISSIONS.filter((m) => m.id !== 'M01' && fits(m, role));
  const hard = rest.filter((m) => m.hard), easy = rest.filter((m) => !m.hard);
  return ['M01', hard[round % hard.length].id, easy[(round + Math.floor(round / 3)) % easy.length].id];      // 뒤의 둘이 늘 같은 짝으로 나오지 않게 셋마다 한 칸 민다
}
/** 저장된 셋이 쓸 만한가: 아는 미션이고, 이 포지션이 할 수 있고, 가운데가 도전 */
export const okMissions = (ids, role) => Array.isArray(ids) && ids.length === 3 && ids.every((id, i) => BY.has(id) && fits(BY.get(id), role) && isHard(id) === (i === 1));

/** '도전' 미션인가 (코인이 더 많다) */
export const isHard = (id) => Boolean(BY.get(id) && BY.get(id).hard);

/** 화면에 보일 것 → { id, key: 글자 열쇠, n } */
export function missionInfo(id, role, half) {
  const m = BY.get(id);
  if (!m) return null;
  if (m.team) return { id, key: `career.mission.${id}.team`, n: m.team.maxConc ?? m.team.by ?? m.team.goals };
  const c = m.by[role];
  return { id, key: `career.mission.${id}.${role}`, n: c.scale ? Math.ceil(c.n * scaleOf(half)) : c.n };
}

/**
 * 판정. rec = 내 선수의 실제 횟수 { g a sh p st kd sv } (바꾸지 않은 값), res 'W' | 'D' | 'L', goals · conc = 내 팀의 득점 · 실점, half = 반 길이(초)
 * → { id, done, have, need }
 */
export function judgeMission(id, { role, half, rec, res, goals, conc }) {
  const m = BY.get(id);
  if (!m) return { id, done: false, have: 0, need: 0 };
  if (m.team) {
    const { win, maxConc, by, goals: want } = m.team;
    const [have, need, ok] = maxConc !== undefined ? [conc, maxConc, conc <= maxConc] : by ? [goals - conc, by, goals - conc >= by] : [goals, want, goals >= want];
    return { id, done: (!win || res === 'W') && ok, have, need };
  }
  const info = missionInfo(id, role, half);
  const have = { g: rec.g, a: rec.a, ga: rec.g + rec.a, sh: rec.sh, steal: rec.st + rec.kd, sv: rec.sv, p: rec.p }[m.by[role].stat] || 0;
  return { id, done: have >= info.n, have, need: info.n };
}
