// src/data/index.js — 데이터 창구 (ARCHITECTURE 3장).
//# allFunctionsCalledOnLoad
// roster.json · balance.js · pitches.js 는 누구도 직접 읽지 않고 여기를 거친다.
// loadData() 를 한 번 기다린 뒤로는 모든 조회가 동기 함수다. 돌려주는 객체는 깊게 얼려 둔다.

import { BALANCE } from './balance.js';
import { PITCHES, PITCH_DEFAULT } from './pitches.js';
import { SLOTS } from './enums.js';

export { BALANCE } from './balance.js';
export { PITCHES, PITCH_DEFAULT } from './pitches.js';
// 검사(validate.js 의 validateData)는 여기서 내보내지 않는다: 쓰는 것은 도구(tools/check.mjs · tools/simtest.mjs)뿐인데 36.9 KB 를 타이틀까지 끌고 온다. 도구가 그 파일을 바로 부른다

// ── 얼리기 ────────────────────────────────────────────────────────────────────

function deepFreeze(value) {
  if (value === null || typeof value !== 'object' || Object.isFrozen(value)) return value;
  Object.freeze(value);
  for (const key of Object.keys(value)) deepFreeze(value[key]);
  return value;
}

deepFreeze(BALANCE);
deepFreeze(PITCHES);

// ── 칸의 역할 (3.3절: 칸이 역할을 정한다) ─────────────────────────────────────

const SLOT_ROLE = Object.freeze({ GK: 'GK', DF: 'DF', MF: 'MF', FW1: 'FW', FW2: 'FW' });
const HEX_COLOR = /^#[0-9A-Fa-f]{6}$/;

// ── 경기장 (roster 와 무관하므로 바로 만들어 둔다) ────────────────────────────

const PHYSICS_ALIASES = ['gravity', 'ballFriction', 'ballBounce', 'airDrag', 'traction', 'moveScale', 'jumpScale'];
const LOOK_ALIASES = ['sky', 'ground', 'props', 'crowd'];

function flattenPitch(p) {
  const flat = { ...p };
  const physics = p.physics || {};
  const look = p.look || {};
  for (const k of PHYSICS_ALIASES) flat[k] = physics[k];
  for (const k of LOOK_ALIASES) flat[k] = look[k];
  return deepFreeze(flat);
}

const PITCH_LIST = deepFreeze(PITCHES.map(flattenPitch));
const PITCH_BY_ID = new Map(PITCH_LIST.map((p) => [p.id, p]));

// ── 읽은 상태 ─────────────────────────────────────────────────────────────────

let loadPromise = null;
let db = null;          // buildDb() 의 결과
let source = null;      // { roster, rawText, bom } — validateData 가 원문 검사에 쓴다

function rosterUrl() { return new URL('./roster.json', import.meta.url); }

async function readRosterText() {
  const url = rosterUrl();
  if (typeof window === 'undefined') {
    // node (또는 window 가 없는 실행기). node:fs 가 없으면 아래 fetch 로 넘어간다.
    let fs = null;
    try { fs = await import('node:fs/promises'); } catch (e) { if (typeof fetch !== 'function') throw e; }
    if (fs) return fs.readFile(url, 'utf8');
  }
  const res = await fetch(url);
  if (!res.ok) throw new Error(`data: roster.json ${res.status}`);
  return res.text();
}

function parseRoster(text) {
  let bom = false;
  let body = text;
  if (body.charCodeAt(0) === 0xFEFF) { bom = true; body = body.slice(1); }
  let roster;
  try { roster = JSON.parse(body); } catch (e) { throw new Error(`data: roster.json 을 읽지 못함 — ${e.message}`); }
  return { roster, rawText: text, bom };
}

function indexById(kind, list) {
  if (!Array.isArray(list)) throw new Error(`data: roster.${kind} 가 배열이 아님`);
  const map = new Map();
  for (const item of list) if (item && typeof item.id === 'string' && !map.has(item.id)) map.set(item.id, item);
  return map;
}

function buildDb(roster) {
  if (roster === null || typeof roster !== 'object') throw new Error('data: roster 가 객체가 아님');
  deepFreeze(roster);
  const teams = indexById('teams', roster.teams);
  const heroes = indexById('heroes', roster.heroes);
  const specials = indexById('specials', roster.specials);
  const summons = indexById('summons', roster.summons);
  const heroSp = new Map();
  for (const h of roster.heroes) {
    const ids = h.specials || {};
    heroSp.set(h.id, Object.freeze({
      shot: specials.get(ids.shot) || null,
      dribble: specials.get(ids.dribble) || null,
      defense: specials.get(ids.defense) || null,
      save: specials.get(ids.save) || null,
      ultimate: specials.get(ids.ultimate) || null,
    }));
  }
  return {
    roster,
    teamList: Object.freeze(roster.teams.slice()),
    teams, heroes, specials, summons, heroSp,
    heroLists: new Map(),     // listHeroes 의 거름 결과 캐시
    resolved: new Map(),      // 나라 팀의 ResolvedTeam 캐시
  };
}

/**
 * 로스터를 한 번 읽는다. 다시 부르면 같은 Promise. opts.roster 로 이미 읽은 객체(또는 JSON 글)를 줄 수 있다(테스트).
 * 실패하면 Promise 를 버려 다음 호출이 다시 시도한다.
 */
export function loadData(opts = {}) {
  if (loadPromise) return loadPromise;
  loadPromise = (async () => {
    let src;
    if (opts && opts.roster != null) {
      const given = opts.roster;
      src = typeof given === 'string' ? parseRoster(given) : parseRoster(JSON.stringify(given));
    } else {
      src = parseRoster(await readRosterText());
    }
    db = buildDb(src.roster);
    source = src;
    return true;
  })();
  loadPromise.catch(() => { loadPromise = null; db = null; source = null; });
  return loadPromise;
}

/** loadData() 가 끝났는가. */
export function dataReady() { return db !== null; }

/** validate.js 가 쓰는 원문 정보. loadData() 전이면 null. */
export function rosterSource() { return source; }

// ── 조회 ──────────────────────────────────────────────────────────────────────

function need() {
  if (db === null) throw new Error('data: loadData() first');
  return db;
}

function lookup(map, kind, id) {
  const v = map.get(id);
  if (v === undefined) throw new Error(`data: unknown ${kind} ${id}`);
  return v;
}

/** 팀 목록 (roster 순서 = 화면 순서). */
export function listTeams() { return need().teamList; }

export function getTeam(id) { return lookup(need().teams, 'team', id); }

/** filter = { team?, role? }. 결과는 roster 순서. 같은 거름은 같은 배열을 돌려준다. */
export function listHeroes(filter) {
  const d = need();
  const team = filter && filter.team != null ? filter.team : null;
  const role = filter && filter.role != null ? filter.role : null;
  const key = `${team === null ? '*' : team}|${role === null ? '*' : role}`;
  let list = d.heroLists.get(key);
  if (!list) {
    list = Object.freeze(d.roster.heroes.filter((h) => (team === null || h.team === team) && (role === null || h.role === role)));
    d.heroLists.set(key, list);
  }
  return list;
}

// 영웅 id 자리에 선수 정의도 온다 (playerdef.js. 공용 필살기 표와 골키퍼의 색도 거기서 건다)
const isDef = (v) => v !== null && typeof v === 'object';
let common = null, keeper = null;
export function linkSpecials(fn, keeperFn) { common = fn; keeper = keeperFn; }

export function getHero(id) { return isDef(id) ? id : lookup(need().heroes, 'hero', id); }

export function getSpecial(id) { return need().specials.get(id) || (common && common(id)) || lookup(need().specials, 'special', id); }

/** → { shot, dribble, defense, save, ultimate } 각각 Special | null */
export function heroSpecials(id) {
  if (!isDef(id)) return lookup(need().heroSp, 'hero', id);
  return Object.fromEntries(Object.entries(id.specials).map(([k, sp]) => [k, sp && getSpecial(sp)]));
}

/** 경기의 그 선수: 영웅은 id, 아니면 정의 */
export function whoOf(match, p) { return p.heroId || match.cfg[p.id < 5 ? 'home' : 'away'].slots[p.id % 5].def; }

export function getSummon(id) { return lookup(need().summons, 'summon', id); }

export function listPitches() { need(); return PITCH_LIST; }

/** 3.3절의 평평한 별칭(gravity … jumpScale, sky ground props crowd)이 붙은 경기장. */
export function getPitch(id) { need(); return lookup(PITCH_BY_ID, 'pitch', id); }

export function getDifficulty(id) {
  need();
  const table = BALANCE.ai.difficulty;
  if (!Object.prototype.hasOwnProperty.call(table, id)) throw new Error(`data: unknown difficulty ${id}`);
  return table[id];
}

/** → { name, primary, secondary, glow, motif, sound } */
export function elementInfo(element) {
  need();
  const table = BALANCE.fx.elements;
  if (!Object.prototype.hasOwnProperty.call(table, element)) throw new Error(`data: unknown element ${element}`);
  return table[element];
}

// 계약과 다름: 3.1절은 loadData() 전의 모든 조회가 던진다고 적었지만, statLerp 는 데이터를 읽지 않는 순수 계산이라 던지지 않는다.
/** range 가 [a, b] 면 a + (b − a)·(stat − 1)/9, 숫자면 그대로. stat 은 1…10 (자르지 않는다). */
export function statLerp(range, stat) {
  if (Array.isArray(range)) return range[0] + (range[1] - range[0]) * (stat - 1) / 9;
  return range;
}

// ── 팀 풀기 (3.3절) ───────────────────────────────────────────────────────────

function slotsOf(lineup) {
  return SLOTS.map((slot, i) => {
    const m = lineup[i];
    const at = { slot, role: SLOT_ROLE[slot] };
    return isDef(m) ? { ...at, heroId: m.heroId, def: JSON.parse(JSON.stringify(m)) } : { ...at, heroId: m };
  });
}

function ultimateOf(captainId, lineup = []) {
  if (captainId === null) return null;
  const def = lineup.find((m) => m.id === captainId);
  if (def) return (def.ult && def.specials.ultimate) || null;
  const hero = getHero(captainId);
  const nation = need().teams.get(hero.team);
  if (!nation || nation.captain !== captainId) return null;
  const ult = hero.specials && hero.specials.ultimate;
  return ult && need().specials.has(ult) ? ult : null;
}

function resolveNational(id) {
  const d = need();
  let rt = d.resolved.get(id);
  if (!rt) {
    const t = getTeam(id);
    rt = deepFreeze({
      id: t.id,
      name: t.name,
      short: t.id.toUpperCase(),
      colors: { ...t.colors },
      homePitch: t.homePitch,
      custom: false,
      captain: t.captain,
      ultimate: ultimateOf(t.captain),
      slots: slotsOf(t.lineup),
    });
    d.resolved.set(id, rt);
  }
  return rt;
}

function checkColors(colors) {
  if (colors === null || typeof colors !== 'object') throw new Error('data: dream colors 가 없음');
  for (const k of ['primary', 'secondary', 'accent']) {
    if (!HEX_COLOR.test(colors[k] || '')) throw new Error(`data: dream colors.${k} 가 #RRGGBB 가 아님`);
  }
}

function checkCustomLineup(c) {
  if (typeof c.id !== 'string' || c.id.length === 0) throw new Error('data: dream id 가 없음');
  if (typeof c.name !== 'string' || c.name.trim().length === 0) throw new Error(`data: dream ${c.id} 의 이름이 없음`);
  checkColors(c.colors);
  if (!Array.isArray(c.lineup) || c.lineup.length !== SLOTS.length) throw new Error(`data: dream ${c.id} 의 lineup 은 5명이어야 함`);
  const seen = new Set();
  c.lineup.forEach((m, i) => {
    const heroId = isDef(m) ? m.id : m;
    if (isDef(m) ? !m.stats || !m.specials : !need().heroes.has(heroId)) throw new Error(`data: unknown hero ${heroId}`);
    if (seen.has(heroId)) throw new Error(`data: dream ${c.id} 에 같은 영웅이 둘: ${heroId}`);
    seen.add(heroId);
    const role = getHero(m).role;
    if (i === 0 && role !== 'GK') throw new Error(`data: dream ${c.id} 의 GK 칸에는 골키퍼만: ${heroId}`);
    if (i > 0 && role === 'GK') throw new Error(`data: dream ${c.id} 의 필드 칸(${SLOTS[i]})에 골키퍼: ${heroId}`);
  });
  const captain = c.captain == null ? null : c.captain;
  if (captain !== null && !seen.has(captain)) throw new Error(`data: dream ${c.id} 의 주장 ${captain} 이 lineup 에 없음`);
  return captain;
}

function resolveCustom(c) {
  const captain = checkCustomLineup(c);
  return deepFreeze({
    id: c.id,
    name: c.name,
    short: c.short || Array.from(c.name.replace(/\s+/g, '')).slice(0, 3).join(''),   // 이름의 앞 세 글자 (띄어쓰기는 세지 않는다)
    colors: { primary: c.colors.primary, secondary: c.colors.secondary, accent: c.colors.accent },
    homePitch: null,
    custom: true,
    captain,
    ultimate: ultimateOf(captain, c.lineup),
    slots: slotsOf(c.lineup),
  });
}

/** 'kor' 같은 나라 팀 id 또는 CustomLineup → ResolvedTeam. 규칙 위반은 Error. */
export function resolveTeam(side) {
  need();
  if (typeof side === 'string') return resolveNational(side);
  if (side !== null && typeof side === 'object') return resolveCustom(side);
  throw new Error(`data: unknown team ${side}`);
}

// ── 유니폼 색 (3.3절) ─────────────────────────────────────────────────────────

const KIT_MIN_DIST = 0.173;             // 일본(남보라)과 이탈리아(보라)가 0.172 라 원정이 둘째 옷을 입는다. 다음으로 가까운 한국과 이집트는 0.175
const KIT_LIGHT = '#F2F2F2';
const KIT_DARK = '#20242C';
const CLUB_MIN_DIST = 0.27;             // 일반 구단끼리의 윗옷. 0.21 에서는 연두(신림동)와 풀빛(범어동), 귤빛(둔산동)과 벽돌빛(치평동)이 한눈에 갈리지 않았다. 영웅 팀이 낀 경기는 위의 값이다

function hexRgb01(hex) {
  const n = parseInt(String(hex).slice(1, 7), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

/** 두 색의 RGB 거리 (0…1 로 정규화한 유클리드 거리 ÷ √3). */
export function kitDistance(a, b) {
  const p = hexRgb01(a);
  const q = hexRgb01(b);
  const dr = p[0] - q[0], dg = p[1] - q[1], db2 = p[2] - q[2];
  return Math.sqrt(dr * dr + dg * dg + db2 * db2) / Math.sqrt(3);
}

/** ResolvedTeam 둘 → [colors0, colors1]. 주색이 비슷하면 원정이 보조색을, 그래도 비슷하면 흰색 또는 짙은 색을 입는다. */
export function resolveKits(home, away) {
  const h = { ...home.colors };
  let a = { ...away.colors };
  const min = isClub(home) && isClub(away) ? CLUB_MIN_DIST : KIT_MIN_DIST;
  if (kitDistance(h.primary, a.primary) < min) {
    a = { ...a, primary: a.secondary, secondary: a.primary };
    if (kitDistance(h.primary, a.primary) < min) {
      const light = kitDistance(h.primary, KIT_LIGHT);
      const dark = kitDistance(h.primary, KIT_DARK);
      a.primary = light >= dark ? KIT_LIGHT : KIT_DARK;
    }
  }
  const plain = (t) => !!t.slots && !!t.slots[0].def && t.slots[0].def.kind !== 'hero';      // 일반 골키퍼인가
  if (plain(home)) h.keeper = keeperColor(home.id, [h.primary, a.primary], [h.secondary, a.secondary]);
  if (plain(away)) a.keeper = keeperColor(away.id, [h.primary, a.primary, h.keeper], [h.secondary, a.secondary]);
  return [Object.freeze(h), Object.freeze(a)];
}
const isClub = (t) => !!t.slots && t.slots.some((s) => s.def && s.def.club);

/** 일반 골키퍼의 옷 (playerdef.js 의 keeperColor. 일반 선수가 있는 경기에는 늘 들어와 있다) */
export function keeperColor(clubId, avoid, trims) { return keeper ? keeper(clubId, avoid, trims) : null; }
