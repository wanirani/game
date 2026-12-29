// src/core/store_migrate.js — 문서 버전 올리기와 지금 저장(save.js)에서 옮기기 (docs/CAREER_SPEC.md 13.4 의 7 · 13.7). 담당 core.
//# allFunctionsCalledOnLoad
//
// save.js 의 열쇠는 읽기만 한다. 지우지도 고치지도 않는다. 옮긴 뒤에도 타이틀은 save.js 를 동기로 읽는다.

import { fmtOf, isObj, plain } from './store_code.js';

/**
 * 문서 종류마다 지금 버전 v 와 한 칸 올리는 함수 steps[옛 버전](doc) → 새 doc. 모양을 바꿀 때 여기에 더한다.
 * level = 이 앱이 아는 가장 높은 '단계'. 문서의 need(없으면 1)가 이보다 크면 버전이 같아도 'newer' 다 (TOP_SPEC 15.4). career/state.js 의 LEVEL 과 언제나 같다: 10.x 에서는 OPEN_TIER − 2 이고, 그 뒤로는 보낸 차례대로 1씩 올린다
 */
export const SCHEMA = {
  profile: { v: 1, steps: {} },
  career: { v: 3, level: 4, steps: { 1: (d) => d, 2: (d) => d } },      // 2: 떡케이크 · 핫케이크 리그가 열린 저장. 3: 컵 · 결과만 보기 · 약속의 칸. 빠진 리그와 칸은 career/state.js 의 migrate 가 넣는다: 여기는 규칙을 모르고, 여기를 먼저 지난 문서는 v 가 이미 3 이다
  league: { v: 1, steps: {} },
  cup: { v: 1, steps: {} },
  worldcup: { v: 1, steps: {} },
  edit: { v: 1, steps: {} },
  perf: { v: 1, steps: {} },             // [P] 끊김의 기록 (core/perfnote.js). DOC_IDS 에 없다: 저장 파일에 담지 않는다. 옛 판은 모르는 문서가 든 파일을 통째로 돌려보낸다
};

/** 문서를 지금 버전까지 차례로 올린다 → { doc, from, err }. err: 'newer' 게임보다 새 문서(그대로 돌려준다) · 'migrate' 올릴 수 없음 */
export function migrateDoc(kind, doc, schema = SCHEMA) {
  const S = schema[kind];
  const from = doc.v;
  if (from > S.v || (S.level && (doc.need || 1) > S.level)) return { doc, from, err: 'newer' };
  let cur = doc;
  for (let v = from; v < S.v; v++) {
    const step = S.steps[v];
    if (typeof step !== 'function') return { doc, from, err: 'migrate' };
    try { cur = { ...step(plain(cur)), v: v + 1 }; } catch { return { doc, from, err: 'migrate' }; }
  }
  return { doc: cur, from, err: null };
}

// ── save.js → 문서 (13.7) ─────────────────────────────────────────────────────

/** 같은 이름의 칸으로 옮기는 열쇠. arcade(개인 최고 기록)와 cup(하던 컵)은 13.7 의 표에 없지만 지금 게임이 쓰고 있어 같이 옮긴다 */
export const PROFILE_KEYS = Object.freeze(['last', 'records', 'practice', 'autoTier', 'arcade', 'cup']);
export const EMPTY_SLOTS = Object.freeze({ 1: null, 2: null, 3: null });

/** 빈 profile 의 내용 (겉봉은 store.js 가 씌운다) */
export function emptyProfile() {
  return { settings: null, last: null, records: null, practice: null, autoTier: null, arcade: null, cup: null, dream: [null, null, null], slots: { ...EMPTY_SLOTS } };
}

/** 지금 저장 → profile 의 내용. 없는 열쇠는 null */
export function profileFromSave(save) {
  const out = emptyProfile();
  const read = (key) => { const v = save.get(key, null); return isObj(v) ? plain(v) : null; };
  out.settings = isObj(save.settings) ? plain(save.settings) : read('settings');
  for (const k of PROFILE_KEYS) out[k] = read(k);
  if (out.cup && out.cup.kind !== 'none' && !cupFromSave(save)) out.cup = null;            // 깨진 컵은 보내지 않는다. 그만둔 표시(kind 'none')는 보낸다
  out.dream = [0, 1, 2].map((i) => read('dream.' + i));
  return out;
}

/** 지금의 컵 → 'cup' 문서의 내용. 대진 모양은 { size, set, … 지금 칸 그대로 }. 컵이 없거나 깨졌으면 null */
export function cupFromSave(save) {
  const c = save.get('cup', null);
  if (!isObj(c) || c.kind !== 'cup' || !Array.isArray(c.teams) || c.teams.length !== 8 || !Array.isArray(c.rounds) || !Number.isInteger(c.round)) return null;
  const { v, ...rest } = plain(c);
  return { bracket: { size: rest.teams.length, set: 'heroes', ...rest } };
}

/** 'cup' 문서 → 지금 tournament.js 가 읽는 Cup. cupFromSave 의 반대 */
export function cupToLegacy(doc) {
  const { size, set, ...rest } = plain(doc.bracket);
  return size === 8 && set === 'heroes' ? { v: 1, ...rest } : null;
}

/** 저장된 설정 가운데 지금 설정과 다른 것 → [[열쇠, 값]]. 그대로 save.setSetting(열쇠, 값) 에 넣는다 ('volume.music' 꼴) */
export function settingsDiff(stored, current) {
  const out = [];
  if (!isObj(stored) || !isObj(current)) return out;
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  for (const k of Object.keys(current)) {
    if (k === 'v' || !(k in stored)) continue;
    const nested = isObj(current[k]) && k !== 'keys' && k !== 'pad';
    if (!nested) { if (!same(stored[k], current[k])) out.push([k, stored[k]]); continue; }
    if (!isObj(stored[k])) continue;
    for (const kk of Object.keys(current[k])) if (kk in stored[k] && !same(stored[k][kk], current[k][kk])) out.push([k + '.' + kk, stored[k][kk]]);
  }
  return out;
}

// ── 칸 요약 (13.2) ────────────────────────────────────────────────────────────

/** 커리어 문서 → 칸 요약 { rev, updatedAt, name, club, tier, season, round, lv, playMin, look, h, w }. 칸 화면은 이것만으로 그린다 */
export function slotSummary(doc) {
  const at = (o, k) => (isObj(o) && o[k] != null ? o[k] : null);
  return {
    rev: doc.rev, updatedAt: doc.updatedAt, name: at(doc.me, 'name'), club: at(doc.club, 'id'), tier: at(doc.club, 'tier'),
    season: at(doc.season, 'n'), round: at(doc.season, 'round'), lv: at(doc.me, 'lv'), playMin: Math.round(doc.playMin || 0),
    look: isObj(doc.me) && isObj(doc.me.look) ? { ...doc.me.look } : null, h: at(doc.me, 'h'), w: at(doc.me, 'w'),
  };
}

/** 칸을 그리기에 모자람이 없는 요약인가. 아니면(없음 · 옛 모양 · 엉뚱한 것) 커리어 문서를 직접 본다 */
export function goodSummary(s) {
  return isObj(s) && typeof s.name === 'string' && s.name !== '' && typeof s.club === 'string'
    && ['rev', 'tier', 'season', 'round', 'lv', 'playMin', 'h', 'w'].every((k) => Number.isInteger(s[k]))
    && isObj(s.look) && Object.values(s.look).every((v) => Number.isInteger(v));
}

/** 고르기 대화 상자의 한 줄 (13.4 의 5 · 10). 커리어는 칸 요약, 나머지는 rev 와 때만 */
export function briefOf(doc) {
  if (!doc) return null;
  return doc.fmt === fmtOf('career.1') ? slotSummary(doc) : { rev: doc.rev, updatedAt: doc.updatedAt };
}
