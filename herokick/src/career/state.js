// src/career/state.js — 커리어 문서 (CAREER_SPEC 13.6). 담당 career.
//# allFunctionsCalledOnLoad
// 자세한 말: docs/career/WHY.md 17

import { CB, ATTRS, ROLES } from '../data/career/career_balance.js';
import { getNation } from '../data/career/nations.js';
import { getClub, getLeague, LEAGUES } from '../data/career/leagues.js';
import { SB } from '../data/career/season_balance.js';
import { initStreams, hashRng, hash, rand, randInt } from './rng.js';
import { zeros, clamp, draftAttrs, startAttrs, isLocked, checkPoints, recommendPoints, pointsFrom, fitPoints, weightRange, weightBase, isObj } from './attrs.js';
import { checkName, checkBackName, backName, genName, hasPool } from './names.js';
import { genLook } from './gen.js';
import { SHIP, SP_OPEN, SP_CRY } from '../data/career/loop.js';
import { PEOPLE } from '../data/career/people.js';
import { parseCommonId, LOOK_RANGE, LOOK_PICK } from '../data/playerdef.js';
import { initLeagues, repairLeagues, roundCount, seasonOver, myLeague, calendar, gamesOf, _planSeason } from './season.js';
import { addResult, emptyRow } from './table.js';
import { _inviteNow } from './transfer.js';
import { _drawCup, repairCup } from './cup.js';
import { freshQuest, repairQuest, repairOffer, renewOffer } from './quest.js';
import { okArticle, mendArticle } from './news.js';
import { freshStyle, repairStyle } from './style.js';
import { freshBook, repairBook } from './book.js';
import { freshGear, repairGear } from './gear.js';
import { freshAbil, repairAbil } from './ability.js';
import { freshSpon, freshTeach, repairTeach, repairSpon, repairCall } from './loop.js';

export const FORMAT = 'herokick-career';
export const VERSION = 3;
/** 이 판이 아는 가장 높은 단계: core/store_migrate.js 의 … (WHY qgjh) */
export const LEVEL = 5;
export const CARDS = ['pay', 'grow', 'fame'];
const C = CB.create;

/** 시험판 11 의 외형 칸 (GROW_SPEC 9.2): 눈썹 · 염색 · 양말. LEVEL 4 부터 저장에 적는다 */
const LOOK11 = Object.freeze({ brow: 0, tint: 0, sock: 0 });
const baseLook = () => ({ skin: 2, hair: 0, hairCol: 0, face: 0, beard: 0, boots: 0, acc: 0, cele: 0, voice: 1, ...(LEVEL >= 4 ? LOOK11 : null) });

export function defaultDraft() {
  return { nation: 'kor', name: '', nameEn: '', no: 10, role: 'FW', foot: 'R', h: 178, w: 72, look: baseLook(), pts: zeros(), ...(SHIP.body ? { t2: true } : null) };      // t2 = 1.5배 체격표로 센다 (attrs.js)
}

export const presetIds = () => C.presets.map((p) => p.id);

/** 빠른 시작: 프리셋 → 초안 (이름만 비어 있다) */
export function presetDraft(id) {
  const p = C.presets.find((x) => x.id === id);
  if (!p) return defaultDraft();
  const d = { ...defaultDraft(), role: p.role, foot: p.foot, h: p.h, w: p.w, no: C.no[p.role], look: { ...baseLook(), ...p.look } };
  return { ...d, pts: fitPoints(d, pointsFrom(p.pts)) };
}

/** 그 나라의 이름 추천 (CA1 은 한국 풀만. 없으면 null) */
export function suggestName(nation, seed) {
  const n = getNation(nation);
  if (!n || !hasPool(n.pool)) return null;
  const x = genName(hashRng('suggest', seed), { pack: n.pool, wide: true });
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
  if (SHIP.names) d.look.face = randInt(r, 0, C.look.face - 1);       // 맨 끝에서 한 번 더 뽑는다: 앞의 값이 밀리지 않는다 (GROW_SPEC 6.10)
  return d;
}

/** 초안 검사. step 은 만들기 화면의 걸음(1 … 6). (WHY qsbe) */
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
  if (!inRange(k.skin, L.skin[1], 1) || !inRange(k.hair, LOOK_PICK.hair) || !inRange(k.hairCol, L.hairCol) || !inRange(k.boots, L.boots) || !inRange(k.face, LOOK_PICK.face) || !inRange(k.beard, LOOK_PICK.beard)
    || ['acc', 'brow', 'sock', 'tint'].some((x) => k[x] !== undefined && !inRange(k[x], L[x]))) bad(5, 'look');
  if (!errors.length && !checkPoints(d).ok) bad(6, 'points');
  return { ok: errors.length === 0, errors };
}

/** 확인을 누른 초안 → 커리어 문서. 구단은 아직 없다 */
export function createCareer(draft, seed, now = 0) {
  const chk = checkDraft(draft);
  if (!chk.ok) throw new Error('career: bad draft ' + JSON.stringify(chk.errors));
  const sd = hash('career', seed);
  const left = checkPoints(draft).left;
  return {
    fmt: FORMAT, v: VERSION, need: LEVEL, rev: 0, updatedAt: 0, sum: '', seed: sd, rng: initStreams(sd),
    opts: { difficulty: 0, lengthMul: 1, lock: false, autoAp: false },
    me: {
      name: checkName(draft.name).name, nameEn: checkBackName(draft.nameEn || backName(draft.name)).name, no: draft.no, nation: draft.nation, age: C.ageStart, role: draft.role, foot: draft.foot,
      h: draft.h, w: draft.w, look: { ...baseLook(), ...draft.look }, ownBoots: [draft.look.boots], rebuild: 0,
      attr: draftAttrs(draft), gauge: zeros(), apUsed: zeros(), lv: 1, xp: 0, bank: 0, ap: left, pop: 0, caps: 0, captain: false, freeReset: false,
      sp: { slots: {}, known: {} }, abil: freshAbil(), ...(LEVEL >= 5 ? { rebuild: 2, body: { at: null } } : null),      // 11.1 부터 만든 선수: 새 식만 쓰고 몸을 다시 정하지 않는다
    },
    club: null, season: null, leagues: initLeagues(sd), train: { chances: 0, last: CB.train.first[draft.role], paid: false, best: {}, medal: {}, from: Number.isInteger(now) && now > 0 ? now : 0, ...(LEVEL >= 4 ? { rec: {}, hand: 0 } : null) }, ...(SHIP.names ? { names: PEOPLE.v } : null),
    wallet: { coin: 0, ticket: 0, stamp: 0, token: 0, scroll: 0 }, scout: { count: 0, sinceHero: 0 }, heroes: [], mats: 0, masters: [], story: [],
    nt: { qual: [], called: false }, news: [], history: [], playMin: 0, style: freshStyle(), quest: freshQuest(), call: null,
    gear: freshGear(), spon: freshSpon(), teach: freshTeach(), book: freshBook(),
  };
}

// ── 읽기: 버전 올리기와 검사 (13.4 의 7) ──

/** 버전 v 의 문서를 v+1 로 올리는 함수들 … (WHY rqhn) */
export const MIGRATE = { 1: (d) => d, 2: (d) => d };

/** 버전 3 의 빈 칸 (제자리에서). (WHY vewz) */
function _fillV3(d) {
  d.need = Math.max(Number.isInteger(d.need) && d.need > 0 ? d.need : 1, LEVEL);
  const put = (o, k, v) => { if (o[k] === undefined) o[k] = v; };
  if (isObj(d.train)) { put(d.train, 'best', {}); put(d.train, 'medal', {}); put(d.train, 'from', 0); }
  if (isObj(d.season)) { put(d.season, 'skips', []); put(d.season, 'wish', null); put(d.season, 'fine', 0); put(d.season, 'plan', null); }
  if (isObj(d.club) && d.club.card !== null && !CARDS.includes(d.club.card)) d.club.card = null;
  if (isObj(d.club)) for (const [k, v] of [['loyal', 0], ['years', 1], ['since', 1]]) if (!Number.isInteger(d.club[k]) || d.club[k] < v) d.club[k] = v;      // loyal 이 상하면 시즌 끝의 계약금이 수가 아니게 되어 그 저장이 다시 열리지 않았다
}

/** 시험판 11 의 빈 칸 (제자리에서, GROW_SPEC 9.4). (WHY gbnk) */
export function _fillV11(d, was, level = LEVEL) {
  if (!isObj(d.me)) return;
  const put = (o, k, v) => { if (o[k] === undefined) o[k] = v; };
  if (level >= 4 && was < 4) {
    if (isObj(d.me.look)) for (const k of Object.keys(LOOK11)) put(d.me.look, k, 0);
    if (isObj(d.train)) { put(d.train, 'rec', {}); put(d.train, 'hand', 0); }
  }
  if (level >= 5 && was < 5) {
    if (nums(d.me.attr, ATTRS.length)) put(d.me, 'body', { at: d.me.attr.slice() });
    if (d.me.rebuild === 0 || d.me.rebuild === undefined) d.me.rebuild = 1;
  }
}

/** 업데이트 소식 (8.7): 옮긴 저장의 gear.fresh 에 up.* 를 … (WHY mxwq) */
export function _newsV11(d, was, level = LEVEL) {
  if (!isObj(d.gear) || !Array.isArray(d.gear.fresh)) return;
  const say = (id) => { if (!d.gear.fresh.includes(id)) d.gear.fresh.push(id); };
  if (level >= 4 && was < 4) say('up.110');
  if (level >= 5 && was < 5) { say('up.111'); say('up.rebuild'); if (d.me.role !== 'GK' && d.me.lv >= SP_OPEN[1]) say(SHIP.third && d.me.lv >= SP_OPEN[2] ? 'up.sp3' : 'up.sp2'); }
  if (SHIP.gk && level >= 5 && d.me.role === 'GK' && was < level) say('up.gk');
}

/** 시험판 11 의 칸이 상했을 때 (9.3, 제자리에서) … (WHY wmek) */
export function _mendV11(d, level = LEVEL) {
  const out = [], m = d.me, tr = d.train, inSet = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi, mend = (o, k, ok, v, name) => { if (!ok) { o[k] = v; out.push(name); } };
  if (level < 4 || !isObj(m)) return out;
  if (isObj(m.look)) for (const k of [...Object.keys(LOOK11), 'beard', 'acc']) mend(m.look, k, inSet(m.look[k], ...LOOK_RANGE[k]), 0, 'me.look.' + k);
  if (isObj(tr)) {
    if (!isObj(tr.rec) || !Object.values(tr.rec).every((v) => inSet(v, 0, CB.hand.max))) { tr.rec = Object.fromEntries(Object.entries(isObj(tr.rec) ? tr.rec : {}).filter(([, v]) => inSet(v, 0, CB.hand.max))); out.push('train.rec'); }
    if (tr.hand === undefined) tr.hand = 0;
    mend(tr, 'hand', inSet(tr.hand, 0, CB.hand.cap), CB.hand.cap, 'train.hand');      // 상을 두 번 주지 않는 쪽
  }
  if (d.names !== undefined) mend(d, 'names', inSet(d.names, 0, 9), 0, 'names');
  if (level < 5) return out;
  if (nums(m.attr, ATTRS.length)) mend(m, 'body', isObj(m.body) && (m.body.at === null || (nums(m.body.at, ATTRS.length) && m.body.at.every((v) => inSet(v, 1, 99)))), { at: m.attr.slice() }, 'me.body');      // 지우면 갑자기 새 몸이 된다: 지금의 능력치로 다시 뜬다
  mend(m, 'rebuild', inSet(m.rebuild, 0, 2), 2, 'me.rebuild');
  if (isObj(m.sp)) {
    if (m.sp.cry !== undefined) mend(m.sp, 'cry', inSet(m.sp.cry, 0, SP_CRY), 0, 'me.sp.cry');
    const q = m.sp.slots, okId = (id) => { const c = parseCommonId(id); return !!c && c.kind !== 'ultimate' && (m.role === 'GK') === (c.kind === 'save'); };      // 이름의 모양만 본다: 저장은 자료(loadData)보다 먼저 열리기도 한다
    if (isObj(q)) for (const [k, at] of [['second', 'at2'], ['third', 'at3']]) if (q[k] !== undefined && !okId(q[k])) { delete q[k]; delete q[at]; out.push('me.sp.' + k); }
  }
  return out;
}

/** 컵이 없던 판의 저장에 골이야컵을 넣는다 … (WHY uejw) */
function _cupNow(d) {
  const s = d.season, C = SB.cup;
  if (!s || s.cup !== undefined) return null;
  s.cup = null;
  if (d.club.tier < C.from || d.club.tier > C.to) return null;
  const n = roundCount(d), k = s.round + (s.tries > 0 ? 1 : 0), days = C.days[n], due = !days || s.end ? null : k < days[1] - 1 ? days : n === 7 ? C.late[k] : null;
  if (!due) return 'cup.next';
  _drawCup(d, due);
  return d.season.cup ? 'cup' : null;
}

/** → { ok, doc, from, code: null | 'format' | 'newer' | 'broken' … (WHY cjyc) */
export function migrate(doc) {
  if (!doc || typeof doc !== 'object' || doc.fmt !== FORMAT || !Number.isInteger(doc.v)) return { ok: false, doc, from: 0, code: 'format' };
  if (doc.v > VERSION || (doc.need || 1) > LEVEL) return { ok: false, doc, from: doc.v, code: 'newer' };
  let d = JSON.parse(JSON.stringify(doc));
  for (let v = doc.v; v < VERSION; v++) { d = MIGRATE[v] ? MIGRATE[v](d) : d; d.v = v + 1; }
  const was = Number.isInteger(d.need) && d.need > 0 ? d.need : 1;
  let opened = [], fixed = [], chk, note = null;
  try { // 던지면 저장 화면 전체가 멈춘다 (K13)
    const year = isObj(d.season) && repairYear(d);            // 번호와 리그가 맨 먼저: 아래가 모두 읽는다
    opened = repairLeagues(d);
    _fillV3(d);
    _fillV11(d, was);
    fixed = [...(year ? ['season.n'] : []), ...repair(d)];
    _newsV11(d, was);
    chk = validateCareer(d);
  } catch (e) { chk = { ok: false, errors: ['throw ' + e.message] }; }
  if (chk.ok) { // 대진 · 차례 · 초대장은 검사를 지난 문서에만. 여기서 막혀도 저장은 열린다
    const add = (what, fn, undo) => { try { return fn(); } catch (e) { undo(); chk.errors.push(`${what} ${e.message}`); return null; } }, end = d.season && d.season.end && JSON.stringify(d.season.end), { call } = d;
    if (d.season && d.season.plan === undefined) add('plan', () => _planSeason(d), () => { d.season.plan = null; }); // 상한 차례만. 빠진 칸은 _fillV3 이 채웠다
    note = add('cup', () => _cupNow(d), () => { d.season.cup = null; });
    if (opened.length) add('call', () => _inviteNow(d, opened), () => { d.call = call; if (end) d.season.end = JSON.parse(end); });      // 새 리그가 열리기 전에 이미 조건을 채운 선수 (7.1 의 A · B)
  }
  return { ok: chk.ok, doc: d, from: doc.v, code: chk.ok ? null : 'broken', errors: chk.errors, fixed, opened, note };
}

/** 곁가지 칸이 이상하면 저장을 물리치지 않고 처음 … (WHY egwu) */
function repair(d) {
  const fixed = [];
  // 단계는 구단이 있는 리그가 정한다: 새 리그가 열린 날의 제안에서 어긋난 저장이 있다 (transfer.js 의 _reseat)
  if (isObj(d.club) && isObj(d.season) && isObj(d.leagues)) { const l = LEAGUES.find((x) => isObj(d.leagues[x.id]) && Array.isArray(d.leagues[x.id].clubs) && d.leagues[x.id].clubs.includes(d.club.id)); if (l && d.club.tier !== l.tier) { d.club.tier = l.tier; fixed.push('club.tier'); } }
  if (isObj(d.me) && ROLES.includes(d.me.role)) {
    const tr = isObj(d.train) ? d.train : {};
    const ok = CB.train.drills.some((x) => x.id === tr.last) && Number.isInteger(tr.chances) && tr.chances >= 0 && tr.chances <= CB.train.stack && typeof tr.paid === 'boolean';
    if (!ok) {
      d.train = {
        ...tr, chances: Number.isInteger(tr.chances) ? clamp(tr.chances, 0, CB.train.stack) : 0, last: CB.train.drills.some((x) => x.id === tr.last) ? tr.last : CB.train.first[d.me.role], paid: tr.paid === true,
      };
      fixed.push('train');
    }
    for (const k of ['best', 'medal']) if (!okGrades(d.train[k])) { d.train[k] = Object.fromEntries(Object.entries(isObj(d.train[k]) ? d.train[k] : {}).filter(([, v]) => okGrade(v))); fixed.push('train.' + k); }
    if (!(Number.isInteger(d.train.from) && d.train.from >= 0)) { d.train.from = 0; fixed.push('train.from'); }
    if (nums(d.me.attr, ATTRS.length) && nums(d.me.apUsed, ATTRS.length) && Number.isFinite(d.me.ap)) {      // 지금은 닫힌 능력치에 쓴 포인트는 돌려준다
      const start = startAttrs(d.me);
      let back = 0;
      for (let i = 0; i < ATTRS.length; i++) if (isLocked(i) && d.me.attr[i] > start[i]) { back += d.me.attr[i] - start[i]; d.me.attr[i] = start[i]; d.me.apUsed[i] = 0; }
      if (back) { d.me.ap += back; fixed.push('me.attr'); }
    }
  }
  if (isObj(d.season)) for (const k of repairPlay(d)) fixed.push('season.' + k); // 책과 스타일이 읽는다: 그 앞에
  if (repairCup(d)) fixed.push('season.cup');
  if (isObj(d.season)) for (const k of repairSide(d.season)) fixed.push('season.' + k);      // 시계(clockOf)가 skips 를 읽는다: 스페셜을 고치기 앞에
  const before7 = d.quest === undefined;                         // 시험판 6 까지의 저장에는 이 칸이 없다: 조용히 채우고, 아직 뛰지 않은 라운드면 새 미션을 바로 준다
  if (repairQuest(d)) fixed.push('quest');
  if (isObj(d.season) && isObj(d.me) && ROLES.includes(d.me.role) && isObj(d.quest)) {
    if (repairOffer(d)) fixed.push('season.missions');
    else if (before7) renewOffer(d);
  }
  if (Array.isArray(d.history) && !d.history.every(isObj)) { d.history = d.history.filter(isObj); fixed.push('history'); }
  if (Array.isArray(d.news)) {
    const old = d.news.length, n = isObj(d.season) && int(d.season.n) ? d.season.n : 1;
    d.news = d.news.filter(okArticle);
    if (d.news.map((a) => mendArticle(a, n)).includes(true) || d.news.length < old) fixed.push('news');
  }
  if (repairStyle(d)) fixed.push('style');
  // 상점 (SHOP_SPEC 8.3): 없는 칸은 채우고 … (WHY pgsw)
  for (const [k, mend] of [['gear', repairGear], ['abil', repairAbil], ['teach', repairTeach], ['spon', repairSpon], ['call', repairCall], ['book', repairBook]]) if (mend(d)) fixed.push(k);
  fixed.push(..._mendV11(d));
  return fixed;
}

const okGrade = (v) => Number.isInteger(v) && v >= 1 && v <= 3;
const okGrades = (x) => isObj(x) && Object.values(x).every(okGrade);
const WISH = /^V\d{2}$/;
/** 시즌의 곁가지 칸 (15.2): 상했으면 처음 값으로 … (WHY mhkm) */
function repairSide(s) {
  const out = [], mend = (k, ok, v) => { if (!ok) { s[k] = v; out.push(k); } };
  mend('skips', Array.isArray(s.skips) && s.skips.every((k, i) => Number.isInteger(k) && k >= 0 && k < s.round && s.skips.indexOf(k) === i), []);
  mend('wish', s.wish === null || (isObj(s.wish) && Array.isArray(s.wish.show) && s.wish.show.every((x) => WISH.test(x)) && WISH.test(s.wish.pick)), null);
  mend('fine', Number.isInteger(s.fine) && s.fine >= 0 && s.fine <= 15, 0);
  mend('plan', s.plan === null || (Array.isArray(s.plan) && s.plan.length > 0 && s.plan.every((p) => Number.isInteger(p)) && new Set(s.plan.map((p) => (p < 0 ? -p - 1 : p))).size === s.plan.length && s.plan.every((p) => (p < 0 ? -p - 1 : p) < s.plan.length)), undefined);
  return out;
}
const int = (v) => Number.isInteger(v) && v >= 0;
/** 한 경기의 골과 한 시즌의 수가 이보다 크면 상한 … (WHY btte) */
const GOALS = 99, SUM = 999;
const okYear = (n) => int(n) && n > 0 && n < 1000;
/** 상한 시즌의 번호(gen.js 가 1 부터 센다)는 끝난 시즌들의 다음으로 */
function repairYear(d) {
  if (okYear(d.season.n)) return false;
  d.season.n = Math.max(0, ...(Array.isArray(d.history) ? d.history : []).map((h) => isObj(h) && h.s).filter(okYear)) + (isObj(d.season.end) ? 0 : 1) || 1;
  return true;
}
const MY = ['m', 'g', 'a', 'p', 'st', 'kd', 'sv', 'cl', 'conc', 'mvp', 'rateSum', 'done'], RAW = MY.slice(0, 7);
/** 이번 시즌의 기록이 상했으면 읽을 수 있는 것만 … (WHY hasf) */
function repairPlay(d) {
  const s = d.season, n = roundCount(d), mine = myLeague(d).id, out = [], mend = (k, ok, v) => { if (!ok) { s[k] = v(); out.push(k); } };
  if (isObj(s.end) && s.round !== n) { s.round = n; out.push('round'); }       // 시즌은 마지막 라운드 뒤에만 끝난다
  if (!int(s.round) || s.round > n) return out;
  const sane = (v) => Number.isFinite(v) && v >= 0 && v <= 99999, sums = (x, keys) => Object.fromEntries(keys.map((k) => [k, sane(isObj(x) && x[k]) ? x[k] : 0])), full = (x, keys) => isObj(x) && keys.every((k) => sane(x[k])), rows = (x) => (Array.isArray(x) ? x : []);
  mend('my', full(s.my, MY) && full(s.my.raw, RAW), () => ({ ...s.my, ...sums(s.my, MY), raw: sums(isObj(s.my) && s.my.raw, RAW) }));
  mend('mates', Array.isArray(s.mates) && s.mates.length === 5 && s.mates.every((x) => nums(x, 2)), () => [0, 1, 2, 3, 4].map((i) => (nums(rows(s.mates)[i], 2) ? s.mates[i] : [0, 0])));
  const okLog = (x) => isObj(x) && int(x.r) && !!getClub(x.opp) && Number.isFinite(x.rate);
  mend('log', Array.isArray(s.log) && s.log.every(okLog), () => rows(s.log).filter(okLog));
  if (isObj(s.scores)) for (const lid of Object.keys(d.leagues)) {
    const size = d.leagues[lid].clubs.length, len = size * (lid === mine ? s.round : Math.floor((s.round * (size - 1)) / n)), flat = rows(s.scores[lid]), fine = (v) => int(v) && v <= GOALS;
    if (flat.length !== len || !flat.every(fine)) { s.scores[lid] = Array.from({ length: len }, (_, i) => (fine(flat[i]) ? flat[i] : 0)); out.push('scores.' + lid); }
    const T = isObj(s.tables) ? rows(s.tables[lid]) : [];
    if (T.length === size && T.every((row) => nums(row, 5)) && !T.every((row) => row.every((v) => int(v) && v <= SUM))) {      // 순위표의 수가 상했으면 결과에서 다시 센다
      const sum = T.map(emptyRow);
      for (const g of gamesOf(d, lid)) addResult(sum, ...g);
      s.tables[lid] = sum;
      out.push('tables.' + lid);
    }
  }
  const okRes = (x) => /^[WDL]\d+-\d+$/.test(x), res = (k) => { const f = calendar(d)[k].find((x) => x.mine), [a, b] = f.home === d.club.id ? f.score : [f.score[1], f.score[0]]; return `${a > b ? 'W' : a < b ? 'L' : 'D'}${a}-${b}`; };
  mend('results', Array.isArray(s.results) && s.results.length === s.round && s.results.every(okRes), () => Array.from({ length: s.round }, (_, k) => (okRes(rows(s.results)[k]) ? s.results[k] : res(k))));
  if (isObj(s.end)) {
    const e = s.end, ok = rows(e.offers).filter((o) => isObj(o) && getClub(o.club) && CB.tiers[o.tier] && Number.isFinite(o.wage) && Number.isFinite(o.fee));
    if (ok.length !== rows(e.offers).length || !int(e.pick) || e.pick >= ok.length) { e.offers = ok; e.pick = 0; out.push('end'); }
  }
  return out;
}
const nums = (a, n) => Array.isArray(a) && a.length === n && a.every((v) => Number.isFinite(v));

/** 문서가 규칙 모듈이 다룰 수 있는 모양인가. (WHY tydy) */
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
      for (const c of isObj(lg) && Array.isArray(lg.clubs) ? lg.clubs : []) { need(!!getClub(c) && !seen.has(c), `club ${c}`); seen.add(c); }
    }
  }
  need(d.club === null ? d.season === null : isObj(d.club) && isObj(d.season), 'club');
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
    if (!errors.length) { need(s.round <= roundCount(d), 'season.round'); need(s.end ? isObj(s.end) && Array.isArray(s.end.offers) && s.end.offers.length > 0 : !seasonOver(d), 'season.end'); }
  }
  return { ok: errors.length === 0, errors };
}

/** 이름을 고칠 수 있는 때인가 (3.1) … (WHY umzh) */
export const nameOpen = (state) => !state.season || !!state.season.end || state.season.round === 0;

/** 이름과 유니폼 이름을 고친다 → { ok, code … (WHY hukp) */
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
  for (const k of Object.keys({ ...baseLook(), ...LOOK11 })) if (k !== 'boots' && Number.isInteger(look[k])) s.me.look[k] = look[k];
  return s;
}
