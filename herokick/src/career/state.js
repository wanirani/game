// src/career/state.js — 커리어 문서 (CAREER_SPEC 13.6). 담당 career.
//# allFunctionsCalledOnLoad
// 문서는 평범한 JSON 객체다. 쓰고 읽는 일과 rev · updatedAt · sum 은 store.js 의 몫이다(여기는 0 · 0 · '' 로 둔다).
//
//   defaultDraft() · presetDraft(id) · randomDraft(seed)      만들기 화면의 초안
//   checkDraft(draft)   → { ok, errors: [{ step, code }] }
//   createCareer(draft, seed) → state (아직 구단이 없다. transfer.js 의 joinClub 으로 들어간다)
//   validateCareer(doc) → { ok, errors }     migrate(doc) → { ok, doc, from, code, fixed 고친 칸, opened 이번에 새로 열린 리그 }
// 저장 칸 요약(profile.slots)은 core/store_migrate.js 의 slotSummary 가 문서에서 만든다

import { CB, ATTRS, ROLES } from '../data/career/career_balance.js';
import { getNation } from '../data/career/nations.js';
import { getClub, getLeague, LEAGUES } from '../data/career/leagues.js';
import { initStreams, hashRng, hash, rand, randInt } from './rng.js';
import { zeros, clamp, draftAttrs, startAttrs, isLocked, checkPoints, recommendPoints, pointsFrom, weightRange, weightBase } from './attrs.js';
import { checkName, checkBackName, backName, genName, hasPool } from './names.js';
import { genLook } from './gen.js';
import { initLeagues, repairLeagues, roundCount, seasonOver } from './season.js';
import { _inviteNow } from './transfer.js';
import { freshQuest, repairQuest, repairOffer, renewOffer } from './quest.js';
import { okArticle } from './news.js';
import { freshStyle, repairStyle } from './style.js';
import { freshBook, repairBook } from './book.js';
import { freshGear, repairGear } from './gear.js';
import { freshAbil, repairAbil } from './ability.js';
import { freshSpon, freshTeach, repairTeach, repairSpon, repairCall } from './loop.js';

export const FORMAT = 'herokick-career';
export const VERSION = 2;
const C = CB.create;

const baseLook = () => ({ skin: 2, hair: 0, hairCol: 0, face: 0, beard: 0, boots: 0, acc: 0, cele: 0, voice: 1 });

export function defaultDraft() {
  return { nation: 'kor', name: '', nameEn: '', no: 10, role: 'FW', foot: 'R', h: 178, w: 72, look: baseLook(), pts: zeros() };
}

export const presetIds = () => C.presets.map((p) => p.id);

/** 빠른 시작: 프리셋 → 초안 (이름만 비어 있다) */
export function presetDraft(id) {
  const p = C.presets.find((x) => x.id === id);
  if (!p) return defaultDraft();
  return { ...defaultDraft(), role: p.role, foot: p.foot, h: p.h, w: p.w, no: C.no[p.role], look: { ...baseLook(), ...p.look }, pts: pointsFrom(p.pts) };
}

/** 그 나라의 이름 추천 (CA1 은 한국 풀만. 없으면 null) */
export function suggestName(nation, seed) {
  const n = getNation(nation);
  if (!n || !hasPool(n.pool)) return null;
  const x = genName(hashRng('suggest', seed), {});
  return { name: x.name, nameEn: x.nameEn };
}

/** 무작위 초안. 같은 seed 면 같은 선수 */
export function randomDraft(seed, nation = 'kor') {
  const r = hashRng('draft', seed);
  const d = defaultDraft();
  d.nation = nation;
  const open = ROLES.filter((x) => !C.closed.includes(x));
  d.role = open[Math.floor(rand(r) * open.length)];
  const R = C.random;
  d.foot = R.foot[Math.floor(rand(r) * R.foot.length)];
  d.h = randInt(r, ...(d.role === 'GK' ? R.hGK : R.h));
  d.w = clamp(Math.round(weightBase(d.h) + randInt(r, ...R.w)), ...weightRange(d.h));
  d.no = randInt(r, ...R.no);
  d.look = { ...baseLook(), ...genLook(r), face: 0, beard: 0 };
  d.pts = recommendPoints(d);
  const n = suggestName(nation, `${seed}.name`);
  if (n) { d.name = n.name; d.nameEn = n.nameEn; }
  return d;
}

/** 초안 검사. step 은 만들기 화면의 걸음(1 … 6). 이름의 soft(실존 선수) 경고는 막지 않는다: 화면이 한 번 보여 준다 */
export function checkDraft(d) {
  const errors = [];
  const bad = (step, code) => errors.push({ step, code });
  if (!getNation(d.nation)) bad(1, 'nation');
  const n = checkName(d.name);
  if (!n.ok && !n.soft) bad(2, n.code);
  const b = checkBackName(d.nameEn);
  if (!b.ok && !b.soft) bad(2, b.code);
  if (!Number.isInteger(d.no) || d.no < 1 || d.no > 99) bad(2, 'no');
  if (!ROLES.includes(d.role)) bad(3, 'role');
  if (!C.foot[d.foot]) bad(3, 'foot');
  const okH = Number.isInteger(d.h) && d.h >= C.h[0] && d.h <= C.h[1];
  if (!okH) bad(4, 'height');
  else { const [lo, hi] = weightRange(d.h); if (!Number.isInteger(d.w) || d.w < lo || d.w > hi) bad(4, 'weight'); }
  const L = C.look;
  const k = d.look || {};
  const inRange = (v, n0, from = 0) => Number.isInteger(v) && v >= from && v < from + n0;
  if (!inRange(k.skin, L.skin[1], 1) || !inRange(k.hair, L.hair) || !inRange(k.hairCol, L.hairCol) || !inRange(k.boots, L.boots) || !inRange(k.face, L.face) || !inRange(k.beard, L.beard)) bad(5, 'look');
  if (!errors.length && !checkPoints(d).ok) bad(6, 'points');
  return { ok: errors.length === 0, errors };
}

/** 확인을 누른 초안 → 커리어 문서. 구단은 아직 없다 */
export function createCareer(draft, seed) {
  const chk = checkDraft(draft);
  if (!chk.ok) throw new Error('career: bad draft ' + JSON.stringify(chk.errors));
  const sd = hash('career', seed);
  const left = checkPoints(draft).left;
  return {
    fmt: FORMAT, v: VERSION, rev: 0, updatedAt: 0, sum: '', seed: sd, rng: initStreams(sd),
    opts: { difficulty: 0, lengthMul: 1, lock: false, autoAp: false },
    me: {
      name: checkName(draft.name).name, nameEn: checkBackName(draft.nameEn || backName(draft.name)).name, no: draft.no, nation: draft.nation, age: C.ageStart, role: draft.role, foot: draft.foot,
      h: draft.h, w: draft.w, look: { ...baseLook(), ...draft.look }, ownBoots: [draft.look.boots], rebuild: 0,
      attr: draftAttrs(draft), gauge: zeros(), apUsed: zeros(), lv: 1, xp: 0, bank: 0, ap: left, pop: 0, caps: 0, captain: false, freeReset: false,
      sp: { slots: {}, known: {} }, abil: freshAbil(),
    },
    club: null, season: null, leagues: initLeagues(sd), train: { chances: 0, last: CB.train.first[draft.role], paid: false },
    wallet: { coin: 0, ticket: 0, stamp: 0, token: 0, scroll: 0 }, scout: { count: 0, sinceHero: 0 }, heroes: [], mats: 0, masters: [], story: [],
    nt: { qual: [], called: false }, news: [], history: [], playMin: 0, style: freshStyle(), quest: freshQuest(), call: null,
    gear: freshGear(), spon: freshSpon(), teach: freshTeach(), book: freshBook(),
  };
}

// ── 읽기: 버전 올리기와 검사 (13.4 의 7) ─────────────────────────────────────

/**
 * 버전 v 의 문서를 v+1 로 올리는 함수들 (core/store_migrate.js 의 SCHEMA.career 와 나란하다).
 * 1 → 2 (2026-12-26): 떡케이크 · 핫케이크 리그와 초대장 칸(call). 빠진 리그를 넣는 셈은 규칙이 필요해 repair 의 맨 앞(repairLeagues)에서 한다: 여기서는 옮길 칸이 없다.
 */
export const MIGRATE = { 1: (d) => d };

/** → { ok, doc, from, code: null | 'format' | 'newer' | 'broken', opened: 이번에 새로 열린 리그 id 들 }. 새 버전의 문서는 고치지 않고 'newer' 를 돌려준다(읽기만) */
export function migrate(doc) {
  if (!doc || typeof doc !== 'object' || doc.fmt !== FORMAT || !Number.isInteger(doc.v)) return { ok: false, doc, from: 0, code: 'format' };
  if (doc.v > VERSION) return { ok: false, doc, from: doc.v, code: 'newer' };
  let d = JSON.parse(JSON.stringify(doc));
  for (let v = doc.v; v < VERSION; v++) { d = MIGRATE[v] ? MIGRATE[v](d) : d; d.v = v + 1; }
  const opened = repairLeagues(d);                            // 맨 먼저: 아래의 고치기와 검사가 모두 리그를 읽는다
  const fixed = repair(d);
  const chk = validateCareer(d);
  if (chk.ok && opened.length) _inviteNow(d, opened);                 // 새 리그가 열리기 전에 이미 조건을 채운 선수 (7.1 의 A · B). 온전한 문서에만
  return { ok: chk.ok, doc: d, from: doc.v, code: chk.ok ? null : 'broken', errors: chk.errors, fixed, opened };
}

/** 곁가지 칸이 이상하면 저장을 물리치지 않고 처음 값으로 되돌린다: 훈련 종목 · 이번 라운드의 미션 · 스페셜 · 기사 · 스타일. 닫힌 능력치에 쓴 포인트는 돌려준다. → 고친 칸의 이름들 (제자리에서 고친다) */
function repair(d) {
  const fixed = [];
  if (isObj(d.me) && ROLES.includes(d.me.role)) {
    const tr = isObj(d.train) ? d.train : {};
    const ok = CB.train.drills.some((x) => x.id === tr.last) && Number.isInteger(tr.chances) && tr.chances >= 0 && tr.chances <= CB.train.stack && typeof tr.paid === 'boolean';
    if (!ok) {
      d.train = {
        chances: Number.isInteger(tr.chances) ? clamp(tr.chances, 0, CB.train.stack) : 0, last: CB.train.drills.some((x) => x.id === tr.last) ? tr.last : CB.train.first[d.me.role], paid: tr.paid === true,
      };
      fixed.push('train');
    }
    if (nums(d.me.attr, ATTRS.length) && nums(d.me.apUsed, ATTRS.length) && Number.isFinite(d.me.ap)) {      // 지금은 닫힌 능력치에 쓴 포인트는 돌려준다
      const start = startAttrs(d.me);
      let back = 0;
      for (let i = 0; i < ATTRS.length; i++) if (isLocked(i) && d.me.attr[i] > start[i]) { back += d.me.attr[i] - start[i]; d.me.attr[i] = start[i]; d.me.apUsed[i] = 0; }
      if (back) { d.me.ap += back; fixed.push('me.attr'); }
    }
  }
  const before7 = d.quest === undefined;                         // 시험판 6 까지의 저장에는 이 칸이 없다: 조용히 채우고, 아직 뛰지 않은 라운드면 새 미션을 바로 준다
  if (repairQuest(d)) fixed.push('quest');
  if (isObj(d.season) && isObj(d.me) && ROLES.includes(d.me.role) && isObj(d.quest)) {
    if (repairOffer(d)) fixed.push('season.missions');
    else if (before7) renewOffer(d);
  }
  if (Array.isArray(d.news) && !d.news.every(okArticle)) { d.news = d.news.filter(okArticle); fixed.push('news'); }
  if (repairStyle(d)) fixed.push('style');
  // 상점 · 기술 · 수업 · 후원 (SHOP_SPEC 8.3): 없는 칸은 조용히 채우고, 상한 칸은 읽을 수 있는 것만 남긴다. 스타일 뒤에 한다: 지난 시즌에 센 수와 '헛다리 짚기' 를 본다
  for (const [k, mend] of [['gear', repairGear], ['abil', repairAbil], ['teach', repairTeach], ['spon', repairSpon], ['call', repairCall], ['book', repairBook]]) if (mend(d)) fixed.push(k);
  return fixed;
}

const isObj = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const nums = (a, n) => Array.isArray(a) && a.length === n && a.every((v) => Number.isFinite(v));

/** 문서가 규칙 모듈이 다룰 수 있는 모양인가 */
export function validateCareer(d) {
  const errors = [];
  const need = (ok, what) => { if (!ok) errors.push(what); };
  need(isObj(d) && d.fmt === FORMAT && d.v === VERSION, 'fmt');
  if (errors.length) return { ok: false, errors };
  need(Number.isInteger(d.seed), 'seed');
  need(isObj(d.rng) && ['gen', 'sim', 'shop', 'offer', 'news'].every((k) => Number.isInteger(d.rng[k])), 'rng');
  const m = d.me;
  need(isObj(m) && typeof m.name === 'string' && m.name.length > 0 && ROLES.includes(m.role) && isObj(m.look) && Array.isArray(m.ownBoots), 'me');
  if (isObj(m)) {
    for (const k of ['attr', 'gauge', 'apUsed']) need(nums(m[k], ATTRS.length), `me.${k}`);
    need(Number.isInteger(m.lv) && m.lv >= 1 && m.lv <= CB.xp.maxLv, 'me.lv');
    need(['xp', 'bank', 'ap', 'pop'].every((k) => Number.isFinite(m[k]) && m[k] >= 0), 'me.xp');
    need(!!getNation(m.nation), 'me.nation');
  }
  need(isObj(d.opts) && isObj(d.train) && isObj(d.wallet) && Number.isFinite(d.wallet.coin) && d.wallet.coin >= 0, 'wallet');
  need(Array.isArray(d.news) && Array.isArray(d.history), 'news');
  need(isObj(d.leagues) && LEAGUES.every((l) => isObj(d.leagues[l.id])), 'leagues');
  if (isObj(d.leagues)) {
    const seen = new Set();
    for (const lid of Object.keys(d.leagues)) {
      const lg = d.leagues[lid];
      need(!!getLeague(lid) && isObj(lg) && Array.isArray(lg.clubs) && nums(lg.drift, lg.clubs.length) && Array.isArray(lg.last), `leagues.${lid}`);
      for (const c of (isObj(lg) && lg.clubs) || []) { need(!!getClub(c) && !seen.has(c), `club ${c}`); seen.add(c); }
    }
  }
  need((d.club === null) === (d.season === null), 'club');
  if (isObj(d.club) && isObj(d.season) && !errors.length) {
    const s = d.season;
    need(!!getClub(d.club.id) && Number.isInteger(d.club.tier) && !!CB.tiers[d.club.tier] && Number.isFinite(d.club.wage), 'club.id');
    need(Number.isInteger(s.n) && Number.isInteger(s.round) && s.round >= 0 && Number.isInteger(s.tries), 'season.n');
    need(isObj(s.tables) && isObj(s.scores) && isObj(s.my) && Array.isArray(s.results) && isObj(s.missions), 'season');
    for (const lid of Object.keys(d.leagues)) {
      const n = d.leagues[lid].clubs.length;
      need(Array.isArray((s.tables || {})[lid]) && s.tables[lid].length === n && s.tables[lid].every((row) => nums(row, 5)), `season.tables.${lid}`);
      need(Array.isArray((s.scores || {})[lid]), `season.scores.${lid}`);
    }
    if (!errors.length) { need(s.round <= roundCount(d), 'season.round'); need(!seasonOver(d) || isObj(s.end), 'season.end'); }
  }
  return { ok: errors.length === 0, errors };
}

/** 이름을 고칠 수 있는 때인가 (3.1): 마지막 경기 뒤부터 다음 시즌의 첫 경기 앞까지 */
export const nameOpen = (state) => !state.season || !!state.season.end || state.season.round === 0;

/** 이름과 유니폼 이름을 고친다 → { ok, code: null | 'closed' | 이름 검사의 code, state }. 실존 선수와 같다는 알림(soft)은 화면이 물었으니 막지 않는다 */
export function setName(state, name, nameEn) {
  if (!nameOpen(state)) return { ok: false, code: 'closed', state };
  const a = checkName(name);
  if (!a.ok && !a.soft) return { ok: false, code: a.code, state };
  const b = checkBackName(nameEn || backName(a.name));
  if (!b.ok && !b.soft) return { ok: false, code: b.code, state };
  const s = JSON.parse(JSON.stringify(state));
  s.me.name = a.name;
  s.me.nameEn = b.name;
  return { ok: true, code: null, state: s };
}

/** 외형을 고친다 (축구화 색은 growth.js 의 buyBoots) */
export function setLook(state, look) {
  const s = JSON.parse(JSON.stringify(state));
  for (const k of Object.keys(baseLook())) if (k !== 'boots' && Number.isInteger(look[k])) s.me.look[k] = look[k];
  return s;
}
