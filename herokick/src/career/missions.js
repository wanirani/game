// src/career/missions.js — 경기 미션 뽑기와 판정 (CAREER_SPEC 6.5). 담당 career.
//# allFunctionsCalledOnLoad
//
//   offerMissions({ seed, season, round, role, tier, past, off, on, weak })  이번 라운드의 셋 [쉬움, 보통, 도전]. 난수 흐름을 쓰지 않는다: 같은 값이면 늘 같은 셋. on = 이어지고 있는 스페셜의 줄: 같은 일을 시키지 않는다
//   swapFor(ids, i, { seed, season, round, role, tier, past, off })  i 번째 칸을 바꿀 미션 하나 | null
//   isMine(미션 줄)                  내 선수가 하는 일이 들어 있는가 (아니면 팀의 결과로만 정해진다)
//   okMissions(ids, role) · levelOf(id, role) · isHard(id, role)
//   missionInfo(id, role, half)      화면에 보일 것 → { id, key 긴 말, short 짧은 말, how 하는 법 | null, n, level, hard, show, run 이어진 패스의 칸 | null, star 상대 에이스를 말하는 미션인가 }
//   statusOf(goal, view)             세는 값으로 본 지금 → { have, need, hold, state }      goal = goalOf(미션 줄, 포지션, 반 길이) — 스페셜(quest.js)도 같은 것을 쓴다
//   judgeMission(id, view)           경기가 끝난 뒤 → { id, done, have, need }
//
// past = 지난 라운드들의 셋(뒤가 바로 앞 라운드), off = 바꿔서 버린 [id, 몇 라운드 전]. 뽑힌 셋은 저장에 적히므로(match.js) 다시 열어도 그대로다.

import { MATCH_MISSIONS, MISSION_SCALE, MISSION_SKIP } from '../data/career/missions.js';
import { hashRng, shuffled } from './rng.js';

const BY = new Map(MATCH_MISSIONS.map((m) => [m.id, m]));
const NEW = MATCH_MISSIONS.filter((m) => !m.old);
/** 같은 미션이 돌아오지 않는 라운드 수: 넷이 되면 넷, 안 되면 셋 */
export const WINDOW = [4, 3];

const scaleOf = (half) => MISSION_SCALE.find((s) => half <= s[0])[1];
const fits = (m, role) => (m.old ? !m.by || Boolean(m.by[role]) : Boolean(m.at[role]));
/** 이 리그 단계에서 빼기로 한 줄인가 (그 리그에서 너무 쉽거나 너무 어려운 것) */
export const skipped = (id, role, tier) => tier < (BY.get(id) || {}).from || Boolean(((MISSION_SKIP[tier] || {})[role] || []).includes(id));
const poolOf = (role, level, tier) => NEW.filter((m) => fits(m, role) && m.at[role][0] === level && !skipped(m.id, role, tier));

/** 무엇을 시키는가: 세는 칸들. 두 줄이 하나라도 같으면 같은 일이다 (스페셜과 고른 미션이 겹치지 않게) */
export const asksOf = (m) => (!m ? [] : [...(m.need || []).map((x) => x[0]), ...(m.sum ? [m.sum[0]] : []), ...(m.most ? [m.most[0]] : []), ...(m.gap ? ['gap'] : [])]);
export const missionAsks = (id) => asksOf(BY.get(id));

/** 내 선수가 하는 일인가, 우리 팀이 하는 일인가 */
export const isMine = (m) => (m.need || []).some(([k]) => !/^[to]\./.test(k));
/** 필드 선수의 셋 가운데 팀의 결과로만 정해지는 것은 많아야 하나: 고르는 재미는 내 손으로 할 일에서 나온다 (골키퍼는 할 일이 적어 빼 둔다) */
const extraTeam = (list, role) => (role === 'GK' ? 0 : Math.max(0, list.filter((m) => !isMine(m)).length - 1));

/** 이 라운드에 뽑을 수 있는 것: 창 안에 나온 것과 바꿔서 버린 것을 뺀다. 버린 것은 모자랄 때만 돌아온다 */
function freeOf(role, level, tier, past, off, taken, windows = WINDOW) {
  for (const soft of [3, 1, 0]) {
    for (const w of windows) {
      const shut = new Set([...past.slice(-w).flat(), ...off.filter((x) => x[1] <= soft).map((x) => x[0]), ...taken]);
      const list = poolOf(role, level, tier).filter((m) => !shut.has(m.id));
      if (list.length) return list;
    }
  }
  return [];
}

/**
 * 셋을 고른다: 쉬움 · 보통 · 도전에서 하나씩. 차례는 섞되 규칙이 먼저다 — 셋의 kind 가 서로 다르고, 같은 칸의 kind 가 앞 라운드와 다르고,
 * 앞 라운드에 있던 kind 는 되도록 피하고, 필드 선수는 셋 가운데 둘이 내 선수가 하는 일이다. 규칙을 가장 잘 지키는 조합 가운데 섞은 차례의 첫째를 준다.
 */
export function offerMissions({ seed = 0, season = 1, round = 0, role = 'FW', tier = 0, past = [], off = [], on = null, weak = null } = {}) {
  const r = hashRng('missions', seed, season, round);
  const lists = [1, 2, 3].map((lv) => shuffled(r, freeOf(role, lv, tier, past, off, [])));
  const last = (past[past.length - 1] || []).map((id) => (BY.get(id) || {}).kind);
  const busy = asksOf(on);
  let best = null, low = Infinity;
  for (const a of lists[0]) for (const b of lists[1]) for (const c of lists[2]) {
    const three = [a, b, c];
    const cost = (4 - new Set(three.map((m) => m.kind)).size - 1) * 100
      + three.reduce((n, m, i) => n + (m.kind === last[i] ? 40 : last.includes(m.kind) ? 6 : 0), 0) + extraTeam(three, role) * 90
      + (busy.length ? three.filter((m) => asksOf(m).some((k) => busy.includes(k))).length * 35 : 0) + (weak && !three.some((m) => weak.includes(m.id)) ? 1 : 0);      // weak = 빈 곳에 맞는 줄들 (MISSION_WEAK)
    if (cost < low) { low = cost; best = three; }
  }
  return best.map((m) => m.id);
}

/**
 * 한 라운드에 한 번, 고른 칸을 같은 수준의 다른 놀이로 바꾼다.
 * 한 칸을 라운드마다 바꾸면 네 라운드 안에 안 나온 것이 팀의 일뿐일 때가 있다. 그때는 세 라운드까지만 보고 내 손으로 할 일을 찾는다
 */
export function swapFor(ids, i, { seed = 0, season = 1, round = 0, role = 'FW', tier = 0, past = [], off = [], on = null } = {}) {
  if (!Array.isArray(ids) || !BY.has(ids[i]) || BY.get(ids[i]).old) return null;
  const level = levelOf(ids[i], role);
  const kinds = ids.map((id) => BY.get(id).kind), busy = asksOf(on);
  const team = (m) => extraTeam(ids.map((id, j) => (j === i ? m : BY.get(id))), role);
  const pick = (windows) => {
    let best = null, low = Infinity;
    for (const m of shuffled(hashRng('swap', seed, season, round, i), freeOf(role, level, tier, past, off, ids, windows))) {
      const cost = (kinds.some((k, j) => j !== i && k === m.kind) ? 10 : 0) + (m.kind === kinds[i] ? 5 : 0) + team(m) * 25 + (asksOf(m).some((k) => busy.includes(k)) ? 8 : 0);
      if (cost < low) { low = cost; best = m; }
    }
    return best;
  };
  const best = pick(WINDOW), near = best && team(best) ? pick(WINDOW.slice(1)) : null;
  const m = near && !team(near) ? near : best;
  return m ? m.id : null;
}

/** 저장된 셋이 쓸 만한가: 아는 미션이고 이 포지션이 할 수 있다. 시험판 6 까지의 셋은 가운데가 도전이다. 새 셋의 수준은 보지 않는다: 뒷 판이 수준을 고쳐도 하던 라운드는 그대로다 */
export function okMissions(ids, role) {
  if (!Array.isArray(ids) || ids.length !== 3 || new Set(ids).size !== 3 || !ids.every((id) => BY.has(id) && fits(BY.get(id), role))) return false;
  const old = ids.filter((id) => BY.get(id).old).length;
  if (old) return old === 3 && ids.every((id, i) => Boolean(BY.get(id).hard) === (i === 1));
  return true;
}
export const knownMission = (id) => BY.has(id);
/** 시험판 6 까지의 미션인가 (M..) */
export const oldMission = (id) => Boolean((BY.get(id) || {}).old);
export const kindOf = (id) => (BY.get(id) || {}).kind || null;
/** 1 쉬움 · 2 보통 · 3 도전 */
export function levelOf(id, role) { const m = BY.get(id); return !m ? 0 : m.old ? (m.hard ? 3 : 1) : m.at[role] ? m.at[role][0] : 0; }
export const isHard = (id, role) => levelOf(id, role) === 3;

// ── 세기 ──────────────────────────────────────────────────────────────────────

/** 긴 경기에서 다른 일이 되는 줄인가 (표의 wide) */
export const isWide = (m, half) => Boolean(m && m.wide && scaleOf(half) > 1);
/** 긴 경기의 횟수: 표에 적은 것(at 의 셋째 칸 = 1.5배, long)이 먼저고, 없으면 scale 의 셈 */
const grow = (m, n, role, half) => {
  const by = scaleOf(half), at = m.at && m.at[role];
  if (m.long && by > 1) return m.long[by < 2 ? 0 : 1];
  const many = (Array.isArray(m.scale) ? m.scale.includes(role) : m.scale) ? Math.ceil(n * by) : n;
  return by > 1 && at && at[2] ? (by < 2 ? at[2] : Math.max(at[2], many)) : many;
};

/**
 * 미션 한 줄 → 셀 것 { need: [[칸, 횟수] …], most: [칸, 한도] | null, win, even, gap, n: 화면의 숫자 } | null (이 포지션의 것이 아니다)
 * 표의 '=' 는 n 이다. 스페셜(quest.js)도 같은 칸을 써서 여기로 온다
 */
export function goalOf(m, role, half) {
  if (isWide(m, half)) m = { ...m, ...m.wide };
  if (!m || (m.old || m.at ? !fits(m, role) : false)) return null;
  const lines = m.old ? [m.team || (m.by && m.by[role])].filter(Boolean) : m.need || [];
  const base = m.old ? (lines.length ? lines[0][1] : m.gap || 0) : m.at ? m.at[role][1] || 1 : m.n || 1;
  const n = grow(m, base, role, half);
  const most = m.most ? [m.most[0], m.old || (m.long && lines.length) ? m.most[1] : grow(m, m.most[1], role, half)] : null;
  return {
    need: lines.map(([k, v]) => [k, v === '=' || m.old ? n : v]), most, win: m.win === true, even: m.even === true, gap: m.gap === '=' ? n : m.gap || 0,
    n: most && most[1] && !lines.length ? most[1] : n,
  };
}

const sum = (mis, k) => k.split('+').reduce((a, x) => a + (mis[x] || 0), 0);
/** 전반이 끝나면 정해지는 칸 */
const early = (k) => /\.h1$|^t\.lead1$/.test(k);

/**
 * 지금까지의 수로 본 형편. view = { mis: 칸 → 수(counter.js), period 1 | 2 | 3, over: 경기가 끝났는가 }
 * → { have, need, hold: 끝나야 정해지는 것인가, state: 'run' 하는 중 | 'ok' 이대로 끝나면 성공 | 'done' | 'fail' }
 * have · need 는 셀 것이 하나면 그 횟수, 여럿이면 채운 가짓수, 막는 미션이면 지금까지 내준 수와 한도, 골 차면 지금의 골 차
 */
export function statusOf(g, { mis, period = 1, over = false }) {
  const got = g.need.map(([k, v]) => sum(mis, k) >= v);
  const full = got.every(Boolean);
  const by = (mis['t.g'] || 0) - (mis['o.g'] || 0);
  const score = g.gap ? by >= g.gap : g.win ? by > 0 : g.even ? by >= 0 : true;
  const held = !g.most || sum(mis, g.most[0]) <= g.most[1];
  const past = period > 1 || over;
  const hold = Boolean((g.most && !(early(g.most[0]) && past)) || g.win || g.even || g.gap);      // 전반만 막으면 되는 것은 후반이 시작되면 정해졌다
  const lost = !held || (!full && past && g.need.some(([k], i) => !got[i] && early(k)));
  const good = full && score && held;
  let have, need;
  if (g.need.length === 1) [have, need] = [sum(mis, g.need[0][0]), g.need[0][1]];
  else if (g.need.length) [have, need] = [got.filter(Boolean).length, got.length];
  else if (g.gap) [have, need] = [by, g.gap];
  else if (g.most) [have, need] = [sum(mis, g.most[0]), g.most[1]];
  else [have, need] = [good ? 1 : 0, 1];
  return { have, need, hold, state: lost ? 'fail' : over ? (good ? 'done' : 'fail') : good ? (hold ? 'ok' : 'done') : 'run' };
}
/** 화면이 횟수를 보일 것인가('count' 헤딩 1/2 · 'most' 내준 슛 1/2) 형편만 말할 것인가('state') */
export const showOf = (g) => (g.need.length ? (g.need.length === 1 && g.need[0][1] === 1 && (g.win || g.most) ? 'state' : 'count') : g.most && g.most[1] > 0 && !g.win ? 'most' : 'state');
/** '이어 가기' 하나만 세는 줄이면 그 칸: 화면은 가장 길게 이은 수가 아니라 지금 이어지고 있는 수를 크게 보인다 (counter.js 의 liveOf) */
export const runOf = (g) => (g.need.length === 1 && /^[tp]\.run$/.test(g.need[0][0]) ? g.need[0][0] : null);

export function missionInfo(id, role, half) {
  const m = BY.get(id);
  const g = goalOf(m, role, half);
  if (!g) return null;
  const key = m.old ? `career.mission.${id}.${m.by ? role : 'team'}` : `career.mission.${m.txt || id}${isWide(m, half) ? '.l' : ''}`;
  return { id, key, short: `${key}.s`, how: m.how ? `${key}.h` : null, n: g.n, level: levelOf(id, role), hard: isHard(id, role), show: showOf(g), run: runOf(g), star: asksOf(m).some((k) => k.includes('star')) };
}

/** 경기 중의 형편 (경기 화면 · 일시정지 판). 모르는 미션이면 null */
export function missionStatus(id, { role, half, mis, period, over }) {
  const g = goalOf(BY.get(id), role, half);
  return g ? statusOf(g, { mis, period, over }) : null;
}

/** 경기가 끝난 뒤의 판정 → { id, done, have, need } */
export function judgeMission(id, { role, half, mis }) {
  const s = missionStatus(id, { role, half, mis, period: 2, over: true });
  return s ? { id, done: s.state === 'done', have: s.have, need: s.need } : { id, done: false, have: 0, need: 0 };
}
