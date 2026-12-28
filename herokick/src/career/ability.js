// src/career/ability.js — 기술의 규칙: 사기 · 고르기 · 단계 · 수업의 셈 · 첫 필살기 · 상대가 쓰는 기술 (docs/SHOP_SPEC.md 4.8–4.12 · 8장). 담당 career.
//# allFunctionsCalledOnLoad
// 기술의 수와 값은 data/abilities.js, 수업과 첫 필살기의 표는 data/career/loop.js. 여기 어느 함수도 난수 흐름(state.rng)을 쓰지 않는다: 고르는 일은 모두 hash 다.
//
//   state.me.abil = { own: { id: [단계 1 … 3, 성공한 횟수] }, wear: { shot, drib, play } 고른 기술의 id 또는 '', told: [열렸다고 알린 칸] }
//   state.me.sp   = { slots: { first: 필살기 id, at: 처음 고른 시즌, turn: 그 뒤에 바꾼 시즌 }, known: { 'c_shot_curve': 쓴 횟수 } }
//   state.teach   = { on 듣는 수업, n: { 수업: 센 수 }, done: [끝낸 수업], first: 아직 첫 수업인가 }      하는 일은 loop.js 에 있고, 값을 셈하는 데 쓰이는 것만 여기에 있다
//
//   고치는 함수는 모두 새 state 를 돌려준다: { ok, code, state }.  code 'off' 이 판에 없다 | 'unknown' | 'have' | 'need' 레벨이나 경기 수가 모자람 | 'coin' | 'none' 가지지 않았다 | 'using' | 'done' 이번 시즌에는 이미 바꾸었다
//   abilList(st, slot)       → [{ id, name, price, full, level, uses, state: 'worn'|'own'|'can'|'need'|'coin', need: { kind, n, v, ok }, lesson 수업 id | '' }]      price 는 수업으로 줄어든 값, full 은 정가
//   slotOpen(st, slot)       → 칸이 열렸는가 ('shot' 'drib' 'play' 'sp')
//   buyAbil(st, id)          산 것은 그 칸에 바로 고른다 → { …, cost }      wearAbil(st, slot, id)  id 가 '' 이면 빼 둔다
//   abilDef(st)              → { abil: [[id, 단계] …] | null, hand: 같은 모양 | null }      내 선수의 def.abil, 내 팀 필드 동료의 def.abilHand
//   foeAbil(st, clubId, ace) → 상대 다섯의 def.abil, 없으면 null. 내가 기술을 하나도 고르지 않았으면 모두 null: 그 경기는 기술이 없던 때와 한 틱도 다르지 않다
//   foeSp(st, clubId, ace)   → 떡케이크 리그부터 상대 에이스의 { specials, spPow } | null. 이름이 정해진 선수가 있으면 그의 것이고 칸은 spSeat (TOP_SPEC 6.5)
//   spChoices(st)            → [{ id, name, desc }] 셋        pickSp(st, id)        spDef(st) → { specials, spPow } | null (고르지 않았으면 맨 앞의 것을 빌려 준다)
//   lessonOf · lessonNeed · lessonHave · lessonsFor · lessonKey   수업의 셈
//   repairAbil(doc)          → 고쳤는가. 읽은 저장에 빠진 칸을 채운다 (제자리에서)
//   _learn · _grow · _slots · _styleGift · _startLesson (제자리에서) 는 match.js · loop.js · style.js 만 부른다

import { ABILITIES, AB_CATS, AB_HAND, AB_SLOT, AB_GROW, abilityOf, abilitiesOf } from '../data/abilities.js';
import { SHIP, LESSONS, LESSON_RULE, STYLE_GIFT, FIRST_SP, FOE_ABIL } from '../data/career/loop.js';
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
const SLOTS = Object.freeze([...AB_CATS, 'sp']);
const LEVELS = 3, USES_MAX = 99999;

export const freshAbil = () => ({ own: {}, wear: { shot: '', drib: '', play: '' }, told: [] });

// ── 칸과 목록 ─────────────────────────────────────────────────────────────────

/** 그 칸이 이번 판에 있는가 */
export const shipsCat = (slot) => (slot === 'sp' ? SHIP.special : ABILITIES.some((x) => x.cat === slot && ships(x.id)));
export const slotOpen = (st, slot) => Boolean(isObj(st) && isObj(st.me) && shipsCat(slot) && st.me.lv >= AB_SLOT[slot]);

const levelAt = (uses, at) => at.filter((n) => uses >= n).length;      // 0번부터 셈하므로 1 이상
const mine = (st, id) => own(st.me.abil.own, id);

// 수업: 값(배운 만큼 깎인다)과 loop.js 의 규칙이 함께 쓴다
const byAbil = new Map(LESSONS.map((x) => [x.abil, x]));
const byId = new Map(LESSONS.map((x) => [x.id, x]));
export const lessonOf = (id) => byId.get(id) || null;
export const lessonKey = (L, role) => (L.keyOf && L.keyOf[role]) || L.key;
/** 필요한 수. 첫 수업은 절반(올림). 그 포지션에게 없는 수업이면 0 */
export const lessonNeed = (st, L) => { const n = L.n[st.me.role] || 0; return isObj(st.teach) && st.teach.first ? Math.ceil(n * LESSON_RULE.first) : n; };
export const lessonHave = (st, L) => (isObj(st.teach) ? Math.min(st.teach.n[L.id] || 0, lessonNeed(st, L)) : 0);
/** 그 기술을 다룰 때가 되었는가: 칸이 열려 있고 레벨이나 경기 수의 조건을 채웠다. 사는 일과 듣는 일이 같은 조건을 본다 (5.4) */
export const ripe = (st, x) => { const n = needOf(st, x); return slotOpen(st, x.cat) && (!n || n.ok); };
/** 지난 경기들(두 경기부터)에서 한 번도 하지 않은 일이면 1: 그런 수업은 뒤로 미룬다. 좀처럼 하지 않는 일에 걸려 새 기술이 끊기지 않게 한다 (고르면 언제든 들을 수 있다) */
const rare = (st, L) => (isObj(st.gear) && st.gear.last.length > 1 && !st.gear.last.some(([, c]) => c[lessonKey(L, st.me.role)] > 0) ? 1 : 0);
/** 지금 들을 수 있는 수업을 권하는 차례로: 조건이 되고 내 포지션의 것이며 아직 그 기술이 없다 */
export function lessonsFor(st) {
  if (!SHIP.lessons || !has(st) || !isObj(st.teach)) return [];
  const best = LESSON_RULE.best[st.me.role] || [], rank = (L) => { const i = best.indexOf(L.id); return i < 0 ? best.length + LESSONS.indexOf(L) : i; };
  return LESSONS.filter((L) => L.n[st.me.role] && ships(L.abil) && !mine(st, L.abil) && !st.teach.done.includes(L.id) && ripe(st, abilityOf(L.abil))).sort((a, b) => rare(st, a) - rare(st, b) || rank(a) - rank(b));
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

// ── 하기 ──────────────────────────────────────────────────────────────────────

/** 기술을 넣는다 (제자리에서). pick: 'now' 바로 고른다 | 'empty' 칸이 비었을 때만 고른다. 그 기술의 수업을 듣고 있었으면 거둔다 → 새로 가졌는가 */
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

/** 듣는 수업이 없으면 권하는 것을 시작한다 → 시작한 수업의 id | '' */
export function _startLesson(s) {
  if (!isObj(s.teach) || s.teach.on) return '';
  const L = lessonsFor(s)[0];
  if (L) s.teach.on = L.id;
  return L ? L.id : '';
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

// ── 경기에 넣는 것 ────────────────────────────────────────────────────────────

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

// ── 첫 필살기 (4.10) ──────────────────────────────────────────────────────────

const baseOf = (id) => String(id).split('@')[0];
/** 필살기 id 하나와 힘 → 선수 정의에 얹을 { specials, spPow } */
const asDef = (id, pow) => { const { kind } = parseCommonId(id); return { specials: { [kind]: id }, spPow: { [kind]: pow } }; };
/** 이 커리어의 셋: 속성은 커리어의 씨앗이 정하고 셋이 서로 다르다 */
const spIds = (st) => { const el = shuffled(hashRng('sp1', st.seed), ELEMENTS); return FIRST_SP.of[st.me.role].map((base, i) => `${base}@${el[i]}`); };

export function spChoices(st) {
  if (!SHIP.special || !has(st) || !FIRST_SP.of[st.me.role]) return [];
  return spIds(st).map((id) => { const x = commonSpecial(id); return { id, name: x.name, desc: x.desc }; });
}
const spPicked = (st) => { const id = st.me.sp.slots.first; return id && parseCommonId(id) ? id : ''; };
/** 필살기의 단계 1 … 3 (쓴 횟수 0 · 5 · 15) */
export const spLevel = (st, id) => levelAt(st.me.sp.known[baseOf(id)] || 0, FIRST_SP.at);
/** 지금 바꿀 수 있는가: 고른 시즌에는 몇 번이든, 그다음부터는 한 시즌에 한 번 */
export const spFree = (st) => { const s = st.me.sp.slots; return !spPicked(st) || !st.season || s.at === st.season.n || s.turn !== st.season.n; };

export function pickSp(state, id) {
  if (!has(state) || !isObj(state.me.sp)) return no(state, 'unknown');
  if (!SHIP.special) return no(state, 'off');
  if (!FIRST_SP.of[state.me.role] || !spIds(state).includes(id)) return no(state, 'unknown');
  if (!slotOpen(state, 'sp')) return no(state, 'need');
  if (spPicked(state) === id) return no(state, 'using');
  if (!spFree(state)) return no(state, 'done');
  const s = clone(state), q = s.me.sp.slots, n = s.season ? s.season.n : 1, first = !spPicked(state);
  q.first = id;
  if (first) q.at = n; else if (q.at !== n) q.turn = n;
  s.gear.fresh = s.gear.fresh.filter((k) => k !== 'slot.sp');
  return yes(s);
}

export function spDef(st) {
  if (!has(st) || !isObj(st.me.sp) || !slotOpen(st, 'sp') || !FIRST_SP.of[st.me.role]) return null;
  const id = spPicked(st) || spIds(st)[0];
  return asDef(id, FIRST_SP.pow[spLevel(st, id) - 1]);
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

// ── 경기 뒤 (제자리에서) ──────────────────────────────────────────────────────

/** 성공한 횟수를 더하고 단계를 올린다. used = 킥오프 때 고른 기술 (경기 맥락), ab = 요약의 { id: 성공 }, sp = 킥오프 때의 필살기 id, spUsed = 쓴 횟수 → [[id, 새 단계] …] */
export function _grow(s, used, ab, sp = '', spUsed = 0) {
  const up = [];
  for (const id of Array.isArray(used) ? used : []) {
    const o = s.me.abil.own[id], n = isObj(ab) && Number.isFinite(ab[id]) ? Math.min(AB_GROW.perMatch, Math.max(0, Math.floor(ab[id]))) : 0;
    if (!o || !n) continue;
    o[1] = Math.min(USES_MAX, o[1] + n);
    const lv = Math.max(o[0], levelAt(o[1], AB_GROW.at));
    if (lv > o[0]) { o[0] = lv; up.push([id, lv]); }
  }
  if (sp && spUsed > 0 && parseCommonId(sp)) { const k = baseOf(sp); s.me.sp.known[k] = Math.min(USES_MAX, (s.me.sp.known[k] || 0) + spUsed); }
  return up;
}

/** 이번에 열린 칸 → ['drib' …]. 이 경기의 레벨 오름으로 열린 것만 말하고(from = 경기 전의 레벨), 전부터 열려 있던 것은 조용히 적어 둔다 */
export function _slots(s, from) {
  const a = s.me.abil, news = SLOTS.filter((c) => slotOpen(s, c) && !a.told.includes(c));
  a.told.push(...news);
  const open = news.filter((c) => from < AB_SLOT[c]);
  for (const c of open) if (!s.gear.fresh.includes('slot.' + c)) s.gear.fresh.push('slot.' + c);
  return open;
}

/** 스타일 '헛다리 짚기' 를 가진 저장에 번개 헛다리를 준다. 레벨이 모자라면 그 레벨이 되는 때에 (4.11) → 받은 기술 | '' */
export function _styleGift(s) {
  const x = abilityOf(STYLE_GIFT.abil);
  if (!has(s) || !ships(x.id) || mine(s, x.id) || !isObj(s.style) || !Array.isArray(s.style.own) || !s.style.own.includes(STYLE_GIFT.style) || !needOf(s, x).ok) return '';
  _learn(s, x.id);
  s.gear.fresh.push(x.id);
  return x.id;
}

// ── 저장 고치기 ────────────────────────────────────────────────────────────────

const AB_ID = /^ab_[a-z0-9]{2,16}$/, BASE_ID = /^c_[a-z]+_[a-z]+$/;
const count = (v) => (Number.isInteger(v) && v >= 0 ? Math.min(v, USES_MAX) : 0);
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/** 읽은 문서의 me.abil 과 me.sp 를 쓸 수 있게 만든다 (제자리에서) → 상한 것을 고쳤으면 true. 이 판이 모르는 기술은 지우지 않는다: 보이지 않고 경기에도 넣지 않는다 */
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
  const slots = { ...q }, okId = typeof q.first === 'string' && parseCommonId(q.first) && (d.me.role === 'GK') === (parseCommonId(q.first).kind === 'save');
  if (!okId) { bad = bad || q.first !== undefined; delete slots.first; delete slots.at; delete slots.turn; }
  else { if (!Number.isInteger(slots.at)) slots.at = 1; if (slots.turn !== undefined && !Number.isInteger(slots.turn)) delete slots.turn; }
  d.me.sp = { ...p, slots, known };
  if (isObj(d.gear)) _styleGift(d);
  return bad;
}
