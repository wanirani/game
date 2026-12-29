// src/career/ability.js — 기술의 규칙: 사기 · 고르기 · 단계 · 수업의 셈 · 첫 필살기 · 상대가 쓰는 기술 (docs/SHOP_SPEC.md 4.8–4.12 · 8장). 담당 career.
//# allFunctionsCalledOnLoad
// 자세한 말: docs/career/WHY.md 1

import { ABILITIES, AB_CATS, AB_HAND, AB_SLOT, AB_GROW, abilityOf, abilitiesOf } from '../data/abilities.js';
import { SHIP, LESSONS, SP_LESSONS, LESSON_RULE, STYLE_GIFT, FIRST_SP, FOE_ABIL, SP_OPEN, SP_MASTER, SP_POW23, SP_KI3, SP_PRICE, SP_KINDS, SP_CRY, SP_CRIES } from '../data/career/loop.js';
import { ELEMENTS } from '../data/enums.js';
import { commonSpecial, parseCommonId } from '../data/playerdef.js';
import { hashRng, rand, shuffled } from './rng.js';
import { SLOT_ROLES, headOf } from './gen.js';
import { clone } from './growth.js';
import { needOf, starSlot } from './gear.js';
import { isObj, no, yes } from './attrs.js';

const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const has = (st) => isObj(st) && isObj(st.me) && isObj(st.me.abil) && isObj(st.gear);
const ships = (id) => SHIP.abil.includes(id);
const SP3 = SHIP.special && SHIP.sp3, THIRD = SP3 && SHIP.third;
const SLOTS = Object.freeze([...AB_CATS, 'sp', 'sp2', 'sp3']);      // 끝의 둘은 told · fresh 에만
const LEVELS = 3, USES_MAX = 99999;

export const freshAbil = () => ({ own: {}, wear: { shot: '', drib: '', play: '' }, told: [] });

// ── 칸과 목록 ──

/** 그 칸이 이번 판에 있는가 */
export const shipsCat = (slot) => (slot === 'sp' ? SHIP.special : slot === 'sp2' ? SP3 : slot === 'sp3' ? THIRD : ABILITIES.some((x) => x.cat === slot && ships(x.id)));
const slotLv = (slot) => (slot === 'sp2' ? SP_OPEN[1] : slot === 'sp3' ? SP_OPEN[2] : AB_SLOT[slot]);
export const slotOpen = (st, slot) => Boolean(isObj(st) && isObj(st.me) && shipsCat(slot) && st.me.lv >= slotLv(slot) && (st.me.role !== 'GK' || SHIP.gk || !/^sp\d$/.test(slot)));

const levelAt = (uses, at) => at.filter((n) => uses >= n).length;      // 0번부터 셈하므로 1 이상
const mine = (st, id) => own(st.me.abil.own, id);

// 수업: 값(배운 만큼 깎인다)과 loop.js 의 규칙이 함께 쓴다
const byAbil = new Map(LESSONS.map((x) => [x.abil, x]));
const byId = new Map([...LESSONS, ...SP_LESSONS].map((x) => [x.id, x]));
export const lessonOf = (id) => byId.get(id) || null;
export const lessonKey = (L, role) => (L.keyOf && L.keyOf[role]) || L.key;
/** 필요한 수: 첫 수업은 절반(올림) … (WHY tnhm) */
export const lessonNeed = (st, L) => { const n = L.n[st.me.role] || 0; return !L.sp && isObj(st.teach) && st.teach.first ? Math.ceil(n * LESSON_RULE.first) : n; };
export const lessonHave = (st, L) => (isObj(st.teach) ? Math.min(st.teach.n[L.id] || 0, lessonNeed(st, L)) : 0);
/** 그 기술을 다룰 때가 되었는가 … (WHY yvkk) */
export const ripe = (st, x) => { const n = needOf(st, x); return slotOpen(st, x.cat) && (!n || n.ok); };
/** 지난 경기들(두 경기부터)에서 한 번도 하지 않은 … (WHY eftd) */
const rare = (st, L) => (isObj(st.gear) && st.gear.last.length > 1 && !st.gear.last.some(([, c]) => c[lessonKey(L, st.me.role)] > 0) ? 1 : 0);
/** 열린 필살기 수업 (GROW_SPEC 3.3): 배운 종류가 연 칸보다 적을 때만 */
const spLessons = (st) => { const had = SP3 ? kindsOf(st) : []; return SP3 && had.length < spOpen(st) - 1 ? SP_LESSONS.filter((L) => L.n[st.me.role] && !had.includes(L.sp) && !st.teach.done.includes(L.id)).sort((a, b) => rare(st, a) - rare(st, b)) : []; };
/** 지금 들을 수 있는 수업을 권하는 차례로. 필살기 수업이 먼저 */
export function lessonsFor(st) {
  if (!SHIP.lessons || !has(st) || !isObj(st.teach)) return [];
  const best = LESSON_RULE.best[st.me.role] || [], rank = (L) => { const i = best.indexOf(L.id); return i < 0 ? best.length + LESSONS.indexOf(L) : i; };
  return spLessons(st).concat(LESSONS.filter((L) => L.n[st.me.role] && ships(L.abil) && !mine(st, L.abil) && !st.teach.done.includes(L.id) && ripe(st, abilityOf(L.abil))).sort((a, b) => rare(st, a) - rare(st, b) || rank(a) - rank(b)));
}

/** 살 때의 값: 정가 × (1 - 절반 × 배운 몫), 10 단위 (4.11) */
export function priceNow(st, x) {
  const L = byAbil.get(x.id), n = L && SHIP.lessons ? lessonNeed(st, L) : 0;
  if (!n || mine(st, x.id)) return x.price;
  return Math.round((x.price * (1 - LESSON_RULE.cut * (lessonHave(st, L) / n))) / LESSON_RULE.step) * LESSON_RULE.step;
}

function shut(st, x) {
  if (mine(st, x.id)) return 'have';
  if (!ripe(st, x)) return 'need';
  return priceNow(st, x) > st.wallet.coin ? 'coin' : null;
}

export function abilList(st, slot) {
  if (!has(st) || !AB_CATS.includes(slot) || !shipsCat(slot)) return [];
  return abilitiesOf(slot).filter((x) => ships(x.id)).map((x) => {
    const o = mine(st, x.id) ? st.me.abil.own[x.id] : null, L = byAbil.get(x.id);
    return { id: x.id, name: x.name, price: priceNow(st, x), full: x.price, level: o ? o[0] : 0, uses: o ? o[1] : 0, state: o ? (st.me.abil.wear[slot] === x.id ? 'worn' : 'own') : shut(st, x) || 'can', need: needOf(st, x), lesson: L && SHIP.lessons && L.n[st.me.role] ? L.id : '' };
  });
}

/** 배운 기술의 수 → [가진 수, 모두] */
export const countAbil = (st) => { const all = ABILITIES.filter((x) => ships(x.id)); return [has(st) ? all.filter((x) => mine(st, x.id)).length : 0, all.length]; };

// ── 하기 ──

/** 기술을 넣는다 (제자리에서). (WHY dpjm) */
export function _learn(s, id, pick = 'empty') {
  const x = abilityOf(id), a = s.me.abil;
  if (!x || own(a.own, id)) return false;
  a.own[id] = [1, 0];
  if (pick === 'now' || !a.wear[x.cat]) a.wear[x.cat] = id;
  if (s.gear.want === id) s.gear.want = '';
  s.gear.fresh = s.gear.fresh.filter((k) => k !== id);
  const L = byAbil.get(id);
  if (L && isObj(s.teach) && s.teach.on === L.id) s.teach.on = '';
  return true;
}

/** 듣는 수업이 없으면 권하는 것을 시작한다 … (WHY dapu) */
export function _startLesson(s) {
  if (!isObj(s.teach)) return '';
  const on = lessonOf(s.teach.on);
  if (s.teach.on && !(on && on.sp && !spLessons(s).includes(on))) return '';
  const l = lessonsFor(s), L = l.filter((x) => x.sp).length > 1 ? l.find((x) => !x.sp) : l[0];      // 필살기 수업이 둘이면 사람이 고른다: 먼저 끝낸 것이 둘째 칸의 종류가 된다
  s.teach.on = L ? L.id : '';
  return s.teach.on;
}

export function buyAbil(state, id) {
  const x = abilityOf(id);
  if (!has(state) || !x) return no(state, 'unknown');
  if (!ships(id)) return no(state, 'off');
  const why = shut(state, x);
  if (why) return no(state, why);
  const s = clone(state), cost = priceNow(state, x), had = isObj(s.teach) && s.teach.on;
  s.wallet.coin -= cost;
  _learn(s, id, 'now');
  if (had) _startLesson(s);                                              // 듣던 수업의 기술을 샀으면 다음 수업으로
  return yes(s, { cost });
}

export function wearAbil(state, slot, id) {
  if (!has(state) || !AB_CATS.includes(slot)) return no(state, 'unknown');
  const x = id ? abilityOf(id) : null;
  if (id && (!x || x.cat !== slot)) return no(state, 'unknown');
  if (id && !ships(id)) return no(state, 'off');
  if (id && !mine(state, id)) return no(state, 'none');
  if (id && !slotOpen(state, slot)) return no(state, 'need');
  if (state.me.abil.wear[slot] === (id || '')) return no(state, 'using');
  const s = clone(state);
  s.me.abil.wear[slot] = id || '';
  return yes(s);
}

// ── 경기에 넣는 것 ──

export function abilDef(st) {
  if (!has(st)) return { abil: null, hand: null };
  const a = st.me.abil, list = AB_CATS.filter((c) => slotOpen(st, c) && ships(a.wear[c]) && mine(st, a.wear[c])).map((c) => [a.wear[c], Math.max(1, Math.min(LEVELS, a.own[a.wear[c]][0]))]);
  const hand = list.filter(([id]) => AB_HAND.cats.includes(abilityOf(id).cat)).map(([id]) => [id, AB_HAND.level]);
  return { abil: list.length ? list : null, hand: hand.length ? hand : null };
}

const foeRow = (st) => FOE_ABIL[Math.min(st.club.tier, FOE_ABIL.length - 1)];

export function foeAbil(st, clubId, ace = 0) {
  const out = [null, null, null, null, null];
  if (!clubId || !isObj(st.season) || !isObj(st.club) || !abilDef(st).abil) return out;
  const T = foeRow(st), r = hashRng('abil', st.seed, st.season.n, clubId);
  const pick = (list) => { const k = rand(r); return list.length ? list[Math.floor(k * list.length)] : null; };
  const from = (cats, level) => { const x = pick(ABILITIES.filter((y) => ships(y.id) && cats.includes(y.cat) && y.price <= T.max)); return x ? [x.id, level] : null; };
  const top = ace || starSlot(st, clubId), who = headOf(st, clubId), star = who ? who.slot : top;
  const list = who ? who.abil.map((id) => [id, T.level]) : T.ace.map((cats) => from(cats, T.level)).filter(Boolean);
  if (list.length) out[star] = list;
  const rest = shuffled(r, [1, 2, 3, 4].filter((i) => i !== star));       // 골키퍼에게는 주지 않는다
  if (star !== top) rest.unshift(...rest.splice(rest.indexOf(top), 1));    // 알린 에이스도 하나는 쓴다
  for (let k = 0; k < T.more[0]; k++) { const x = from(AB_CATS, T.more[1]); if (x) out[rest[k]] = [x]; }
  return out;
}

// ── 필살기: 첫 필살기 (4.10) 와 세 칸 (GROW_SPEC 3장) ──

const FIELD = ['shot', 'dribble', 'defense'], AT = { first: 'sp', second: 'sp2', third: 'sp3' };
const baseOf = (id) => String(id).split('@')[0], kindOf = (id) => (parseCommonId(id) || { kind: '' }).kind;
const three = (st) => FIRST_SP.of[st.me.role], firstKind = (st) => three(st)[0].split('_')[1], isThree = (st, id) => three(st).includes(baseOf(id));
const asDef = (id, pow) => ({ specials: { [kindOf(id)]: id }, spPow: { [kindOf(id)]: pow } });
/** 그 종류의 다섯 (수업의 셋, 코인의 둘). (WHY rmxf) */
function poolOf(st, kind) {
  const el = shuffled(hashRng('sp1', st.seed), ELEMENTS), n = FIELD.filter((k) => k !== firstKind(st)).indexOf(kind);
  return [...SP_KINDS[kind].learn, ...SP_KINDS[kind].shop].map((base, i) => `${base}@${el[n < 0 || kind === 'save' ? i : n ? 8 + (i % 2) : 5 + (i % 3)]}`);
}
const spIds = (st) => poolOf(st, firstKind(st)).slice(0, 3);
const spOpen = (st) => SP_OPEN.filter((lv, i) => (i < 2 || THIRD) && st.me.lv >= lv).length;
const knows = (st, id) => own(st.me.sp.known, baseOf(id)) || Object.keys(AT).some((k) => baseOf(st.me.sp.slots[k] || '') === baseOf(id));
/** 둘째와 셋째의 종류들 */
function kindsOf(st) {
  const q = st.me.sp.slots, done = isObj(st.teach) ? st.teach.done.map((id) => lessonOf(id) || {}).filter((L) => L.sp && L.n[st.me.role]).map((L) => L.sp) : [];
  return st.me.role === 'GK' ? [] : [...new Set([...done, kindOf(q.second), kindOf(q.third)])].filter((k) => FIELD.includes(k) && k !== firstKind(st)).slice(0, Math.max(0, spOpen(st) - 1));
}
const otherOf = (st, slot) => kindOf(st.me.sp.slots[slot === 'third' ? 'second' : 'third']);
/** 그 칸의 종류 | '': 낀 것. 비었거나 겹치면 남은 종류 */
function slotKind(st, slot) {
  const mine = kindOf(st.me.sp.slots[slot]), other = otherOf(st, slot), all = kindsOf(st);
  return all.includes(mine) && mine !== other ? mine : all.filter((k) => k !== other)[slot === 'third' && !all.includes(other) ? 1 : 0] || '';
}

const spPicked = (st) => { const id = st.me.sp.slots.first; return id && parseCommonId(id) ? id : ''; };
/** 처음 셋 가운데 고른 것 | ''. 산 것을 낀 동안에는 slots.base */
const homeOf = (st) => { const id = spPicked(st); return id && !isThree(st, id) ? st.me.sp.slots.base || '' : id; };
/** 필살기의 단계 1 … 3 (쓴 횟수 0 · 5 · 15) */
export const spLevel = (st, id) => levelAt(st.me.sp.known[baseOf(id)] || 0, FIRST_SP.at);
/** 경기에 나가는 종류들 → 'shot.dribble' 처럼 (career.sp.where.* 의 열쇠). 하나뿐이면 점이 없다 */
export const spWhere = (st) => FIELD.filter((k) => (spDef(st) || { specials: {} }).specials[k]).join('.');
/** 다 익혔을 때의 힘. 첫째 칸의 종류와 나머지가 다르다 */
export const spTop = (st, id) => (kindOf(id) === firstKind(st) ? FIRST_SP.pow : SP_POW23)[2];
/** 숙련 1 … 5. 힘은 spLevel 이 정한다 */
export const spMaster = (st, id) => levelAt(st.me.sp.known[baseOf(id)] || 0, SP_MASTER);
/** 아직 쓰지 않았는가 */
export const spNew = (st, id) => { const n = st.me.sp.known[baseOf(id)] || 0; return n === 0 || (n === 1 && !isThree(st, id)); };
/** 처음 셋 사이의 바꾸기: 고른 시즌에는 몇 번이든, 그다음은 시즌에 한 번 */
export const spFree = (st) => { const s = st.me.sp.slots; return !spPicked(st) || !st.season || s.at === st.season.n || s.turn !== st.season.n; };

/** 배울 차례인데 고르지 않은 종류들. 골키퍼는 칸 대신 세이브가 는다 */
export function spPend(st) {
  if (!SP3 || !has(st) || !isObj(st.me.sp) || !three(st)) return [];
  const had = (kind) => poolOf(st, kind).filter((id) => knows(st, id)).length;
  return st.me.role === 'GK' ? (slotOpen(st, 'sp2') && had('save') < spOpen(st) ? ['save'] : []) : kindsOf(st).filter((k) => !had(k));
}

/** 그 칸에 낄 수 있는 것 [{ id, name, desc }]. (WHY aakm) */
export function spChoices(st, slot = 'first') {
  if (!SHIP.special || !has(st) || !three(st) || !AT[slot]) return [];
  const row = (id) => { const x = commonSpecial(id); return { id, name: x.name, desc: x.desc }; }, first = slot === 'first', kind = first ? firstKind(st) : SP3 ? slotKind(st, slot) : '';
  if (!kind) return [];
  if (first && !slotOpen(st, 'sp2')) return spIds(st).map(row);
  const pend = spPend(st).includes(kind), how = (id, i) => ((!first || i > 2 || kind === 'save') && knows(st, id) ? 'have' : pend ? 'pick' : first && i < 3 ? 'free' : 'coin');
  const list = poolOf(st, kind).map((id, i) => ({ ...row(id), how: how(id, i), price: how(id, i) === 'coin' ? SP_PRICE : 0, best: SP_KINDS[kind].best[st.me.role] === baseOf(id) }));
  const rank = (x) => (x.how === 'coin' ? 3 : x.how !== 'pick' ? 0 : x.best ? 1 : 2);
  return (pend && !first ? list.slice(0, 3) : list).sort((a, b) => rank(a) - rank(b));
}

/** turn = 처음 셋 사이의 바꾸기로 센다 */
function _wearSp(s, slot, id, turn = false) {
  const q = s.me.sp.slots, n = s.season ? s.season.n : 1, home = homeOf(s);
  s.gear.fresh = s.gear.fresh.filter((k) => k !== 'slot.' + AT[slot]);
  if (slot === 'first') {
    if (!home) q.at = n; else if (turn && q.at !== n) q.turn = n;
    if (isThree(s, id)) delete q.base; else if (home) q.base = home;
  } else q[slot === 'second' ? 'at2' : 'at3'] = n;
  q[slot] = id;
}

/** 고른다. 배울 차례(spPend)면 여기서 배우고 … (WHY fjfx) */
export function pickSp(state, id, slot = 'first') {
  if (!has(state) || !isObj(state.me.sp)) return no(state, 'unknown');
  const first = slot === 'first', kind = kindOf(id), gk = state.me.role === 'GK';
  if (!SHIP.special || !AT[slot] || (!first && (!shipsCat(AT[slot]) || gk))) return no(state, 'off');
  const i = three(state) && SP_KINDS[kind] ? poolOf(state, kind).indexOf(id) : -1;
  if (first ? i < 0 || kind !== firstKind(state) || (i > 2 && !SP3) : id !== '' && i < 0) return no(state, 'unknown');
  if (!slotOpen(state, AT[slot])) return no(state, 'need');
  if ((first ? spPicked(state) : state.me.sp.slots[slot] || '') === id) return no(state, 'using');
  const s = clone(state), had = knows(state, id), learn = i < 3 && !had && spPend(state).includes(kind);
  if (!id) { delete s.me.sp.slots[slot]; delete s.me.sp.slots[slot === 'second' ? 'at2' : 'at3']; return yes(s); }
  if (!first && slotKind(state, slot) !== kind) return no(state, [firstKind(state), otherOf(state, slot)].includes(kind) ? 'same' : 'locked');
  const old = first && i < 3 && !learn && !(had && gk && slotOpen(state, 'sp2')), turn = old && homeOf(state) !== '' && homeOf(state) !== id;
  if (turn && !spFree(state)) return no(state, 'done');
  if (!old && !had && !learn) return no(state, 'none');
  if (learn) s.me.sp.known[baseOf(id)] = 1;
  _wearSp(s, slot, id, turn);
  return yes(s);
}

/** 코인으로 배워 바로 낀다 → + cost. code … (WHY dbwt) */
export function buySp(state, id) {
  if (!SP3) return no(state, 'off');
  const kind = String(id).split('_')[1], list = has(state) && isObj(state.me.sp) && three(state) && SP_KINDS[kind] && (kind === 'save') === (state.me.role === 'GK') ? poolOf(state, kind) : [], x = list.find((y) => y === id || baseOf(y) === id);
  if (!x) return no(state, 'unknown');
  if (isThree(state, x) || knows(state, x)) return no(state, 'have');
  const slot = Object.keys(AT).find((k) => (k === 'first' ? firstKind(state) : slotKind(state, k)) === kind);
  if (!slotOpen(state, 'sp2') || !slot || spPend(state).includes(kind)) return no(state, 'locked');
  if (state.wallet.coin < SP_PRICE) return no(state, 'coin');
  const s = clone(state);
  s.wallet.coin -= SP_PRICE;
  s.me.sp.known[baseOf(x)] = 1;
  _wearSp(s, slot, x);
  return yes(s, { cost: SP_PRICE });
}

/** 구호: 0 정해진 대사 … 12. 숙련 4 인 필살기가 있어야 한다. code: 'off' | 'unknown' | 'need' | 'using' */
export function pickCry(state, n) {
  if (!SP3) return no(state, 'off');
  if (!has(state) || !isObj(state.me.sp) || !Number.isInteger(n) || n < 0 || n > SP_CRY) return no(state, 'unknown');
  if (n && !Object.keys(state.me.sp.known).some((k) => spMaster(state, k) > 3)) return no(state, 'need');
  if ((state.me.sp.cry || 0) === n) return no(state, 'using');
  const s = clone(state);
  s.me.sp.cry = n;
  return yes(s);
}

/** 낀 필살기 → { specials, spPow, kiMul?, cry? } | null … (WHY hfkb) */
export function spDef(st) {
  if (!has(st) || !isObj(st.me.sp) || !slotOpen(st, 'sp') || !three(st)) return null;
  const q = st.me.sp.slots, id = spPicked(st) || spIds(st)[0], out = asDef(id, FIRST_SP.pow[spLevel(st, id) - 1]), cry = {};
  if (!SP3) return out;
  for (const k of st.me.role === 'GK' ? [] : ['second', 'third']) {
    const kind = kindOf(q[k]);
    if (FIELD.includes(kind) && !out.specials[kind] && slotOpen(st, AT[k])) { out.specials[kind] = q[k]; out.spPow[kind] = SP_POW23[spLevel(st, q[k]) - 1]; }
  }
  if (Object.keys(out.specials).length > 2) out.kiMul = SP_KI3;
  for (const [kind, x] of Object.entries(out.specials)) if (st.me.sp.cry && spMaster(st, x) > 3) cry[kind] = SP_CRIES[st.me.sp.cry - 1];
  return Object.keys(cry).length ? { ...out, cry } : out;
}

export const spSeat = (st, clubId, ace = 0) => (headOf(st, clubId) || { slot: ace }).slot;

export function foeSp(st, clubId, ace = 0) {
  if (!SHIP.special || !clubId || !isObj(st.season) || !isObj(st.club) || !abilDef(st).abil || !foeRow(st).sp) return null;
  const who = headOf(st, clubId);
  if (who) return asDef(who.sp, FIRST_SP.pow[foeRow(st).level - 2]);
  const of = FIRST_SP.of[SLOT_ROLES[ace || starSlot(st, clubId)]], r = hashRng('foesp', st.seed, st.season.n, clubId);
  const base = of[Math.floor(rand(r) * of.length)], el = ELEMENTS[Math.floor(rand(r) * ELEMENTS.length)];
  return asDef(`${base}@${el}`, FIRST_SP.pow[foeRow(st).level - 2]);      // 상대의 단계 2 는 내 1단계의 힘으로 본다: 처음 만나는 필살기다
}

// ── 경기 뒤 (제자리에서) ──

/** 성공한 횟수를 더하고 단계를 올린다. (WHY ejzq) */
export function _grow(s, used, ab, sp = '', spUsed = 0, spBy = null) {
  const up = [];
  for (const id of Array.isArray(used) ? used : []) {
    const o = s.me.abil.own[id], n = isObj(ab) && Number.isFinite(ab[id]) ? Math.min(AB_GROW.perMatch, Math.max(0, Math.floor(ab[id]))) : 0;
    if (!o || !n) continue;
    o[1] = Math.min(USES_MAX, o[1] + n);
    const lv = Math.max(o[0], levelAt(o[1], AB_GROW.at));
    if (lv > o[0]) { o[0] = lv; up.push([id, lv]); }
  }
  for (const id of Array.isArray(sp) ? sp : [sp]) {
    const c = id && parseCommonId(id), n = c && isObj(spBy) ? count(spBy[c.kind]) : c && !Array.isArray(sp) ? spUsed : 0;
    if (n > 0) { const k = baseOf(id); s.me.sp.known[k] = Math.min(USES_MAX, (s.me.sp.known[k] || 0) + n); }
  }
  return up;
}

/** 이번에 열린 칸 → ['drib' …]. (WHY tpsy) */
export function _slots(s, from) {
  const a = s.me.abil, news = SLOTS.filter((c) => slotOpen(s, c) && !a.told.includes(c));
  a.told.push(...news);
  const open = news.filter((c) => from < slotLv(c));
  for (const c of open) if (!s.gear.fresh.includes('slot.' + c)) s.gear.fresh.push('slot.' + c);
  return open;
}

/** 스타일 '헛다리 짚기' 를 가진 저장에 번개 … (WHY byda) */
export function _styleGift(s) {
  const x = abilityOf(STYLE_GIFT.abil);
  if (!has(s) || !ships(x.id) || mine(s, x.id) || !isObj(s.style) || !Array.isArray(s.style.own) || !s.style.own.includes(STYLE_GIFT.style) || !needOf(s, x).ok) return '';
  _learn(s, x.id);
  s.gear.fresh.push(x.id);
  return x.id;
}

// ── 저장 고치기 ──

const AB_ID = /^ab_[a-z0-9]{2,16}$/, BASE_ID = /^c_[a-z]+_[a-z]+$/;
const count = (v) => (Number.isInteger(v) && v >= 0 ? Math.min(v, USES_MAX) : 0);
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/** 읽은 문서의 me.abil 과 me.sp 를 쓸 수 있게 만든다 … (WHY kknm) */
export function repairAbil(d) {
  if (!isObj(d) || !isObj(d.me)) return false;
  let bad = false;
  if (d.me.abil === undefined) d.me.abil = freshAbil();
  else {
    const o = isObj(d.me.abil) ? d.me.abil : {}, owns = {}, w = isObj(o.wear) ? o.wear : {}, wear = {};
    for (const [id, v] of Object.entries(isObj(o.own) ? o.own : {})) if (AB_ID.test(id)) { const uses = Array.isArray(v) ? count(v[1]) : 0; owns[id] = [Array.isArray(v) && Number.isInteger(v[0]) ? Math.max(1, Math.min(LEVELS, v[0])) : levelAt(uses, AB_GROW.at), uses]; }
    for (const c of AB_CATS) { const x = abilityOf(w[c]); wear[c] = typeof w[c] === 'string' && own(owns, w[c]) && (!x || (x.cat === c && d.me.lv >= AB_SLOT[c])) ? w[c] : ''; }
    const told = Array.isArray(o.told) ? [...new Set(o.told.filter((c) => SLOTS.includes(c)))] : [];
    bad = !isObj(d.me.abil) || !same(o.own, owns) || !same(AB_CATS.map((c) => w[c]), AB_CATS.map((c) => wear[c]));
    d.me.abil = { ...o, own: owns, wear, told };
  }
  const p = isObj(d.me.sp) ? d.me.sp : {}, q = isObj(p.slots) ? p.slots : {}, known = {};
  for (const [id, v] of Object.entries(isObj(p.known) ? p.known : {})) if (BASE_ID.test(id) && count(v)) known[id] = count(v);
  const slots = { ...q }, okId = (id) => Boolean(three(d)) && kindOf(id) === firstKind(d);
  if (!okId(q.first)) { bad = bad || q.first !== undefined; delete slots.first; delete slots.at; delete slots.turn; delete slots.base; }
  else { if (!Number.isInteger(slots.at)) slots.at = 1; if (slots.turn !== undefined && !Number.isInteger(slots.turn)) delete slots.turn; if (slots.base !== undefined && !okId(slots.base)) delete slots.base; }
  d.me.sp = { ...p, slots, known };
  if (isObj(d.gear)) _styleGift(d);
  return bad;
}
