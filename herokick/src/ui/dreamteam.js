// src/ui/dreamteam.js — 드림팀 편성의 규칙 · 저장 (GDD 16.1, ARCHITECTURE 3.3 · 11.4절). 담당 ui (모드 로직).
//
// 화면이 없는 순수 로직이다. 화면(screens/dream.js)은 아래 함수로 편성을 고치고, 고칠 때마다 validateDream 으로 막을 이유를 보여 준다.
//
//   Dream (= ARCHITECTURE 3.3 의 CustomLineup)
//     { id: 'dream0'|'dream1'|'dream2', name, colors: { primary, secondary, accent }, captain: heroId|null,
//       lineup: [heroId|null ×5] }       칸 순서 GK · DF · MF · FW · FW. 편집 중에는 빈 칸(null)이 있을 수 있다
//
// 규칙 (GDD 16.1 · 3.3절): GK 칸에는 골키퍼 영웅만, 필드 칸에는 필드 영웅 누구나(칸이 역할을 정한다). 같은 영웅 둘은 안 된다.
// 주장은 꼭 한 명. 주장이 자기 나라에서도 주장이면 궁극기를 쓰고, 아니면 궁극기 없이 시작 기력 보너스만 받는다(시뮬레이션이 정한다).
// 저장은 herokick.dream.0 · .1 · .2 (값은 { v: 1, ...Dream }). 시뮬레이션에는 toTeam(dream) 을 createMatch 의 home · away 로 준다.
// 화면 글자는 text.js 의 'dream.*' 열쇠 — 막는 이유는 dreamErrorKey(err) 로 열쇠를 받는다.

import { getHero, getTeam, listHeroes, listTeams, resolveTeam, resolveKits } from '../data/index.js';
import { SLOTS } from '../data/enums.js';
import { t } from './text.js';

/** 저장 칸 수 (herokick.dream.0 … .2) */
export const DREAM_SLOTS = 3;
/** 팀 이름의 최대 글자 수 (화면의 점수판 약칭은 앞 세 글자) */
export const NAME_MAX = 10;

/** 고를 수 있는 유니폼 색 묶음 (그림 다듬기 때 바꿀 수 있는 데이터). 첫째가 기본값 */
export const DREAM_KITS = Object.freeze([
  Object.freeze({ primary: '#D4AF37', secondary: '#1B1B1F', accent: '#FFFFFF' }),
  Object.freeze({ primary: '#1E8C4E', secondary: '#F2F2F2', accent: '#F5CC14' }),
  Object.freeze({ primary: '#8E1B1B', secondary: '#F2E6C9', accent: '#1B1B1F' }),
  Object.freeze({ primary: '#20242C', secondary: '#E5283C', accent: '#F2F2F2' }),
  Object.freeze({ primary: '#F2F2F2', secondary: '#1C3F94', accent: '#E5283C' }),
  Object.freeze({ primary: '#3FB8F0', secondary: '#0B2545', accent: '#FFFFFF' }),
  Object.freeze({ primary: '#7A4CE0', secondary: '#F2C94C', accent: '#FFFFFF' }),
  Object.freeze({ primary: '#F28C28', secondary: '#20242C', accent: '#F7E08A' }),
]);

/** 막는 이유의 차례 (화면은 첫째 것을 크게 보여 준다) */
export const DREAM_ERRORS = Object.freeze(['empty', 'unknown', 'duplicate', 'gkSlot', 'twoGk', 'gkField', 'noCaptain', 'captain', 'name', 'colors']);

const HEX = /^#[0-9A-Fa-f]{6}$/;
// 팀 이름에 쓸 수 있는 글자: 한글 음절 · 영문 · 숫자 · 띄어쓰기 (번들 글꼴에 없는 기호가 점수판에 나오지 않게)
const NAME_OK = /^[가-힣A-Za-z0-9 ]+$/;
const NAME_STRIP = /[^가-힣A-Za-z0-9 ]/g;

/** 'dream.0' — 저장 열쇠 (save 가 'herokick.' 을 붙인다) */
export function dreamKey(slot) {
  return 'dream.' + slot;
}

function isSlot(slot) {
  return Number.isInteger(slot) && slot >= 0 && slot < DREAM_SLOTS;
}

function heroOrNull(id) {
  if (typeof id !== 'string') return null;
  try { return getHero(id); } catch { return null; }
}

/** 이름 다듬기: 쓸 수 없는 글자를 빼고, 띄어쓰기를 하나로, 앞뒤 공백을 지우고 NAME_MAX 글자로 자른다 */
export function sanitizeName(name) {
  const s = String(name == null ? '' : name).replace(NAME_STRIP, '').replace(/\s+/g, ' ').trim();
  return Array.from(s).slice(0, NAME_MAX).join('').trim();
}

/**
 * 새 편성. 기본은 나라 팀 하나(opts.base, 기본 'kor')의 다섯 명과 주장으로 채워 바로 쓸 수 있다.
 * opts = { base?: teamId, name?: string, colors?: {primary,secondary,accent} }
 */
export function newDream(slot, opts = {}) {
  const s = isSlot(slot) ? slot : 0;
  let base;
  try { base = getTeam(opts.base || 'kor'); } catch { base = listTeams()[0]; }
  const kit = opts.colors || DREAM_KITS[s % DREAM_KITS.length];
  return {
    id: 'dream' + s,
    name: sanitizeName(opts.name !== undefined ? opts.name : t('dream.defaultName', { n: s + 1 })) || 'DREAM' + (s + 1),
    colors: { primary: kit.primary, secondary: kit.secondary, accent: kit.accent },
    captain: base.captain,
    lineup: base.lineup.slice(),
  };
}

/**
 * 편성 검사 → { ok, errors: [{ code, slot, heroId }] }.  code 는 DREAM_ERRORS 중 하나, slot 은 칸 번호(0…4) 또는 −1.
 * 겹치는 이유는 모두 적는다(화면이 칸마다 빨간 표시를 할 수 있게). ok 이면 toTeam(dream) 을 시뮬레이션이 받는다.
 */
export function validateDream(dream) {
  const errors = [];
  const add = (code, slot = -1, heroId = null) => errors.push({ code, slot, heroId });
  const d = dream && typeof dream === 'object' ? dream : {};
  const lineup = Array.isArray(d.lineup) ? d.lineup : [];

  const seen = new Map();
  let gkCount = 0;
  const gkFieldSlots = [];
  for (let i = 0; i < SLOTS.length; i++) {
    const id = lineup[i];
    if (id === null || id === undefined || id === '') { add('empty', i); continue; }
    const hero = heroOrNull(id);
    if (!hero) { add('unknown', i, String(id)); continue; }
    if (seen.has(id)) add('duplicate', i, id);
    else seen.set(id, i);
    if (hero.role === 'GK') gkCount += 1;
    if (i === 0 && hero.role !== 'GK') add('gkSlot', 0, id);
    if (i > 0 && hero.role === 'GK') gkFieldSlots.push(i);
  }
  if (lineup.length > SLOTS.length) add('unknown', SLOTS.length, null);
  // 골키퍼 영웅이 필드 칸에: GK 칸에도 골키퍼가 있으면 "골키퍼 둘", 아니면 "필드 칸의 골키퍼"
  const gkInGkSlot = heroOrNull(lineup[0]) && heroOrNull(lineup[0]).role === 'GK';
  for (const i of gkFieldSlots) add(gkInGkSlot && gkCount >= 2 ? 'twoGk' : 'gkField', i, lineup[i]);

  const cap = d.captain === undefined || d.captain === '' ? null : d.captain;
  if (cap === null) add('noCaptain');
  else if (!seen.has(cap)) add('captain', -1, String(cap));

  const name = typeof d.name === 'string' ? d.name : '';
  if (name.trim().length === 0 || Array.from(name).length > NAME_MAX || !NAME_OK.test(name) || name !== name.trim()) add('name');

  const c = d.colors;
  if (!c || typeof c !== 'object' || !HEX.test(c.primary || '') || !HEX.test(c.secondary || '') || !HEX.test(c.accent || '')) add('colors');

  if (errors.length === 0) {
    // 마지막 확인: 시뮬레이션이 쓰는 풀기(3.3절)가 같은 편성을 받는가
    try { resolveTeam(toTeam(d)); } catch { add('unknown'); }
  }
  errors.sort((a, b) => DREAM_ERRORS.indexOf(a.code) - DREAM_ERRORS.indexOf(b.code) || a.slot - b.slot);
  return { ok: errors.length === 0, errors };
}

/** 막는 이유 → text.js 의 열쇠 ('dream.err.duplicate' …). 화면은 ui.t(key, { slot: SLOTS[err.slot] }) 로 쓴다 */
export function dreamErrorKey(err) {
  return 'dream.err.' + (err && DREAM_ERRORS.includes(err.code) ? err.code : 'unknown');
}

/**
 * 그 칸에 그 영웅을 놓을 수 있는가 → { ok, code }.  화면의 후보 목록이 흐리게 그릴 것을 고른다.
 * 이미 다른 칸에 있는 영웅은 ok — setSlot 이 두 칸을 맞바꾼다.
 */
export function canPlace(dream, slotIndex, heroId) {
  const hero = heroOrNull(heroId);
  if (!hero || !Number.isInteger(slotIndex) || slotIndex < 0 || slotIndex >= SLOTS.length) return { ok: false, code: 'unknown' };
  if (slotIndex === 0 && hero.role !== 'GK') return { ok: false, code: 'gkSlot' };
  if (slotIndex > 0 && hero.role === 'GK') return { ok: false, code: 'gkField' };
  const at = dream && Array.isArray(dream.lineup) ? dream.lineup.indexOf(heroId) : -1;
  if (at >= 0 && at !== slotIndex) {
    // 맞바꿀 때 상대 영웅이 이 영웅의 옛 칸에 갈 수 있어야 한다 (GK ↔ 필드는 안 됨)
    const other = heroOrNull(dream.lineup[slotIndex]);
    if (other && ((at === 0) !== (other.role === 'GK'))) return { ok: false, code: at === 0 ? 'gkSlot' : 'gkField' };
  }
  return { ok: true, code: 'ok' };
}

/** 그 칸의 후보 영웅 → [{ hero, ok, code, at }] (at = 이미 놓인 칸 번호, 없으면 −1). GK 칸은 골키퍼만, 필드 칸은 필드 영웅만 */
export function slotCandidates(dream, slotIndex) {
  const heroes = slotIndex === 0 ? listHeroes({ role: 'GK' }) : listHeroes().filter((h) => h.role !== 'GK');
  const lineup = dream && Array.isArray(dream.lineup) ? dream.lineup : [];
  return heroes.map((hero) => {
    const r = canPlace(dream, slotIndex, hero.id);
    return { hero, ok: r.ok, code: r.code, at: lineup.indexOf(hero.id) };
  });
}

/** 칸에 영웅을 놓은 새 편성. 그 영웅이 다른 칸에 있었으면 두 칸을 맞바꾼다. 놓을 수 없으면 그대로 돌려준다. heroId = null 이면 칸을 비운다 */
export function setSlot(dream, slotIndex, heroId) {
  const next = { ...dream, colors: { ...dream.colors }, lineup: dream.lineup.slice() };
  if (heroId === null) {
    if (next.captain === next.lineup[slotIndex]) next.captain = null;
    next.lineup[slotIndex] = null;
    return next;
  }
  if (!canPlace(dream, slotIndex, heroId).ok) return next;
  const at = next.lineup.indexOf(heroId);
  const prev = next.lineup[slotIndex];
  if (at >= 0 && at !== slotIndex) next.lineup[at] = prev === undefined ? null : prev;
  else if (prev && prev !== heroId && next.captain === prev) next.captain = null;   // 빠진 영웅이 주장이었으면 주장도 빈다
  next.lineup[slotIndex] = heroId;
  return next;
}

/** 주장을 정한 새 편성 (편성 안의 영웅만. 아니면 그대로) */
export function setCaptain(dream, heroId) {
  if (!dream.lineup.includes(heroId)) return { ...dream };
  return { ...dream, captain: heroId };
}

/** 이름 · 색을 바꾼 새 편성 (이름은 sanitizeName 을 거친다) */
export function setLook(dream, { name, colors } = {}) {
  const next = { ...dream, colors: { ...dream.colors } };
  if (name !== undefined) next.name = sanitizeName(name);
  if (colors) next.colors = { primary: colors.primary, secondary: colors.secondary, accent: colors.accent };
  return next;
}

/**
 * 주장의 혜택 → { captain, ultimate: specialId|null, nationalCaptain: bool }.
 * 자기 나라에서도 주장인 영웅이면 그 궁극기, 아니면 null (궁극기 없이 시작 기력 보너스만 — GDD 16.1).
 */
export function captainPerk(dream) {
  const cap = dream && dream.captain;
  const hero = heroOrNull(cap);
  if (!hero) return { captain: null, ultimate: null, nationalCaptain: false };
  let national = false;
  try { national = getTeam(hero.team).captain === hero.id; } catch { national = false; }
  const ult = national && hero.specials ? hero.specials.ultimate || null : null;
  return { captain: hero.id, ultimate: ult, nationalCaptain: national };
}

/** 시뮬레이션이 받는 팀 (createMatch 의 home · away 에 그대로). 저장의 v 같은 덧칸은 뺀다 */
export function toTeam(dream) {
  return {
    id: dream.id,
    name: dream.name,
    colors: { primary: dream.colors.primary, secondary: dream.colors.secondary, accent: dream.colors.accent },
    captain: dream.captain === undefined ? null : dream.captain,
    lineup: dream.lineup.slice(0, SLOTS.length),
  };
}

/** 두 팀(나라 id 또는 Dream)이 경기에서 입을 색 [홈, 원정] — resolveKits(3.3절)를 그대로 쓴다. 편성 화면의 미리 보기용 */
export function previewKits(home, away) {
  const side = (x) => (typeof x === 'string' ? x : toTeam(x));
  return resolveKits(resolveTeam(side(home)), resolveTeam(side(away)));
}

// ── 저장 (herokick.dream.N) ────────────────────────────────────────────────────

/** 저장된 편성 하나 → Dream | null (없거나 규칙에 어긋나면 null) */
export function loadDream(save, slot) {
  if (!save || !isSlot(slot)) return null;
  const v = save.get(dreamKey(slot), null);
  if (!v) return null;
  const dream = { id: 'dream' + slot, name: v.name, colors: v.colors ? { ...v.colors } : null, captain: v.captain ?? null, lineup: Array.isArray(v.lineup) ? v.lineup.slice() : [] };
  return validateDream(dream).ok ? dream : null;
}

/** 세 칸 모두 → [Dream|null ×3] */
export function listDreams(save) {
  const out = [];
  for (let i = 0; i < DREAM_SLOTS; i++) out.push(loadDream(save, i));
  return out;
}

/** 저장 → { ok, errors, dream }. 규칙에 어긋나면 저장하지 않고 이유를 돌려준다. id 는 칸 번호로 맞춘다 */
export function saveDream(save, slot, dream) {
  if (!isSlot(slot)) return { ok: false, errors: [{ code: 'unknown', slot: -1, heroId: null }], dream: null };
  const d = { ...toTeam({ ...dream, colors: dream && dream.colors ? dream.colors : {}, lineup: dream && Array.isArray(dream.lineup) ? dream.lineup : [] }), id: 'dream' + slot };
  const check = validateDream(d);
  if (!check.ok) return { ok: false, errors: check.errors, dream: null };
  const stored = save ? save.set(dreamKey(slot), { v: 1, ...d }) : false;
  return { ok: true, errors: [], dream: d, persisted: !!stored };
}

/** 그 칸을 지운다 → bool */
export function deleteDream(save, slot) {
  if (!save || !isSlot(slot)) return false;
  return save.remove(dreamKey(slot));
}
