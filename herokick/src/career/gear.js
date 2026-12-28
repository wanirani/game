// src/career/gear.js — 꾸밈의 규칙: 사기 · 입기 · 선물 · 세트 · 내 차림과 상대의 차림 (docs/SHOP_SPEC.md 3 · 5 · 7.3 · 8장). 담당 career.
//# allFunctionsCalledOnLoad
// 물건과 값은 data/career/gear.js, 무엇이 이번 판에 나오는지는 data/career/loop.js 의 SHIP. 꾸밈은 모습만 바꾼다: sim 은 def.gear 를 읽지 않고, 여기 어느 함수도 난수 흐름(state.rng)을 쓰지 않는다.
//
//   state.gear = { own, wear, seen, fresh, open, want, sets, gift, first, n, last }
//     own    가진 물건의 id (산 차례). 이 판이 모르는 id 도 지우지 않는다: 보이지만 않는다      wear  자리 → id, '' 이면 비어 있음
//     seen   상대가 걸친 것을 경기에서 본 것      open  열렸다고 이미 알린 것
//     fresh  새로 열렸거나 받았고 아직 보지 않은 것: 물건과 기술의 id, 새로 열린 기술 칸은 'slot.drib' 처럼 적는다 (상점의 '새로' 표시는 이 목록 하나로 센다. 스타일만 state.style.fresh)
//     want   상점 전체의 목표 하나(물건이나 기술의 id). 스타일이 목표면 비어 있고 state.style.want 에 있다: 읽을 때는 wantAll
//     unasked 옛 판이 저절로 적어 둔 스타일 목표. style.want 가 이것과 같으면 목표가 없는 것으로 본다. 목표를 고르면 비운다
//     sets   상을 이미 받은 세트      gift  결과 화면에서 하나씩 알릴 선물      first  첫 모자를 골랐는가
//     n      커리어를 통틀어 센 수 (7.4: 칭호와 선물이 함께 쓴다)      last  지난 다섯 경기의 [코인, { 센 칸: 수 }] (가장 가까운 목표가 남은 경기 수를 어림한다)
//
//   고치는 함수는 모두 새 state 를 돌려준다: { ok, code, state }.  code 'off' 이 판에 없다 | 'unknown' | 'have' | 'need' 조건이 모자람 | 'coin' | 'gift' 파는 것이 아니다 | 'none' 가지지 않았다 | 'using' | 'place' 붙일 수 없는 자리
//   goodsList(st, slot)      → [{ id, name, desc, brand, price 낼 값, full 정가, state: 'worn'|'own'|'can'|'need'|'coin'|'gift', need: { kind, n, v, ok } | null, gift: [{ key, n, v }] | null, fresh, seen, at 걸친 자리들 }]
//   buyGear(st, id, cut, at)  산 것은 바로 걸친다. cut = 쓸 이용권의 자리(style.js priceOf 의 at). 없으면 가장 많이 깎이는 것, -1 이나 false 면 쓰지 않는다 → { …, cost, set: 이번에 모은 세트 }
//   wearGear(st, id, at) · offGear(st, at)      문신은 at 'tR' 'tL' 'tG' 'tN' 가운데 물건이 허락하는 자리. 한 번 산 문신은 여러 자리에 함께 붙일 수 있다
//   wantAny · sawAny(st, id)  물건 · 기술 · 스타일의 id 를 모두 받는다      pickFirst(st, id)  첫 손님의 모자
//   setsOf(st)               → [{ id, brand, kind: 's'|'l', items, have, need, coin, paid }]
//   gearDef(st)              → 선수 정의의 gear 칸(비어 있지 않은 자리만) | null
//   foeGear(st, clubId, ace) → 상대 다섯의 gear 칸, 없으면 null. hash('gear', 씨앗, 시즌, 구단) 만으로 고른다. ace = 에이스의 칸(없으면 여기서 찾는다)
//   owned(st, id)            → 물건 · 기술 · 신발 색(번호)을 가졌는가 (상을 줄 때도 이 하나로 본다)
//   countOwn(st)             → [가진 수, 모두]          wantAll(st) → 상점 전체의 목표 id 하나 | ''
//   repairGear(doc)          → 고쳤는가. 읽은 저장에 빠진 칸을 채운다 (제자리에서)
//   _giveGear · _gifts · _sets · _wares · _tally · _champ (제자리에서) 는 match.js · quest.js · loop.js · style.js 만 부른다

import { GEAR, SETS, FIRST_GIFT, FOE_GEAR, FOE_NEVER, WEAR_KEYS, TATTOO_KEYS, gearOf, gearIn } from '../data/career/gear.js';
import { SHIP, shipsSlot } from '../data/career/loop.js';
import { abilityOf } from '../data/abilities.js';
import { FREE, styleOf } from '../data/career/styles.js';
import { hashRng, rand } from './rng.js';
import { CB } from '../data/career/career_balance.js';
import { squadOf, boostOf, isSoft } from './gen.js';
import { clone } from './growth.js';

/** 누적해서 세는 칸 (7.4) */
export const COUNTS = Object.freeze(['g', 'a', 'm', 'st', 'kd', 'sv', 'mvp', 'champ', 'hat', 'mis']);
const ID = /^[a-z]{2,8}[._][A-Za-z0-9_]{1,24}$/;
const LIST_MAX = 200, COUNT_MAX = 99999, LAST = 5;
const OLD_WANT = 'ce_punch';               // 이 칸이 없던 판은 모든 저장에 이 스타일을 목표로 적어 두었다. 고른 것이 아니므로 목표로 치지 않는다: 적힌 값은 그대로 두고 unasked 에 적는다

const isObj = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const has = (st) => isObj(st) && isObj(st.gear) && isObj(st.me);
const no = (state, code) => ({ ok: false, code, state });
const yes = (state, more = {}) => ({ ok: true, code: null, state, ...more });
const drop = (list, id) => list.filter((x) => x !== id);
/** 그 자리가 이번 판에 나오는가. 문신 네 자리는 'tt' 하나로 연다 */
const ships = (x) => Boolean(x && shipsSlot(x.slot));
const slotAt = (k) => (TATTOO_KEYS.includes(k) ? 'tt' : k);
/** 이 물건이 들어갈 수 있는 칸들 */
const placesOf = (x) => (x.slot === 'tt' ? x.at : [x.slot]);

export function freshGear() {
  return {
    own: [], wear: Object.fromEntries(WEAR_KEYS.map((k) => [k, ''])), seen: [], fresh: [], open: [], want: '', unasked: '', sets: [], gift: [], first: false,
    n: Object.fromEntries(COUNTS.map((k) => [k, 0])), last: [],
  };
}

// ── 읽기 ──────────────────────────────────────────────────────────────────────

const liveRaw = (st) => (isObj(st.season) && !st.season.end && isObj(st.season.my) && isObj(st.season.my.raw) ? st.season.my.raw : null);
const past = (st, k) => (Array.isArray(st.history) ? st.history : []).reduce((a, h) => a + ((h && h[k]) | 0), 0);
/** 뛴 경기 (style.js 의 playedOf 와 같은 셈) */
const played = (st) => { const r = liveRaw(st); return past(st, 'm') + (r ? r.m | 0 : 0); };
const VALUE = { lv: (st) => st.me.lv, pop: (st) => Math.floor(st.me.pop), m: played };

/** 물건이나 기술을 살 수 있는 조건 → { kind, n, v 지금 값, ok } | null (조건 없음) */
export function needOf(st, x) {
  if (!x || !x.need || !VALUE[x.need[0]]) return null;
  const [kind, n] = x.need, v = VALUE[kind](st);
  return { kind, n, v, ok: v >= n };
}

/** 이용권 한 장이 깎아 주는 코인: 값이 max 를 넘는 물건은 max 만큼만 깎는다 */
const cutOf = (c, price) => Math.round((Math.min(c.max, price) * c.off) / 100);
const NONE = Object.freeze({ price: 0, at: -1 });
/** 그 자리의 이용권 하나를 쓴 값. 없는 자리면 정가 */
const withCoupon = (st, full, i) => { const c = isObj(st.quest) && Array.isArray(st.quest.coupons) && full > 0 ? st.quest.coupons[i] : null; return c ? { price: full - cutOf(c, full), at: i } : { ...NONE, price: full }; };
/** 가진 이용권 가운데 가장 많이 깎이는 것(같으면 작은 것부터)까지 넣은 값 → { full, cut 깎인 코인, price 낼 코인, at 쓸 이용권의 자리 | -1 }. 물건과 스타일이 함께 쓴다 */
export function couponFor(st, full) {
  const list = full > 0 && isObj(st.quest) && Array.isArray(st.quest.coupons) ? st.quest.coupons : [];
  let at = -1;
  list.forEach((c, i) => { const d = at < 0 ? 1 : cutOf(c, full) - cutOf(list[at], full); if (d > 0 || (d === 0 && c.max < list[at].max)) at = i; });
  const cut = at < 0 ? 0 : cutOf(list[at], full);
  return { full, cut, price: full - cut, at };
}

/** 물건 · 기술 · 신발 색(번호)을 가졌는가 */
export function owned(st, id) {
  if (!isObj(st)) return false;
  if (Number.isInteger(id)) return isObj(st.me) && Array.isArray(st.me.ownBoots) && st.me.ownBoots.includes(id);
  if (abilityOf(id)) return isObj(st.me) && isObj(st.me.abil) && Object.prototype.hasOwnProperty.call(st.me.abil.own, id);
  return has(st) && st.gear.own.includes(id);
}

const wornAt = (st, id) => WEAR_KEYS.filter((k) => st.gear.wear[k] === id);
const isOpen = (st, x) => { const n = needOf(st, x); return !n || n.ok; };

/** 지금 살 수 있는가 → null | 'have' | 'gift' | 'need' | 'coin' */
function shut(st, x, price) {
  if (owned(st, x.id)) return 'have';
  if (!x.price) return 'gift';
  if (!isOpen(st, x)) return 'need';
  return price > st.wallet.coin ? 'coin' : null;
}

export function goodsList(st, slot) {
  if (!has(st) || !shipsSlot(slot)) return [];
  return gearIn(slot).map((x) => {
    const mine = owned(st, x.id), at = mine ? wornAt(st, x.id) : [], p = mine ? { full: x.price, price: x.price } : couponFor(st, x.price), why = shut(st, x, p.price);
    const g = st.gear, gift = x.gift ? x.gift.map(([key, n]) => ({ key, n, v: g.n[key] || 0 })) : null;
    return { id: x.id, name: x.name, desc: x.desc, brand: x.brand, price: p.price, full: p.full, state: at.length ? 'worn' : mine ? 'own' : why || 'can', need: needOf(st, x), gift, fresh: g.fresh.includes(x.id), seen: !mine && g.seen.includes(x.id), at };
  });
}

export function setsOf(st) {
  if (!has(st) || !SHIP.sets) return [];
  return SETS.map((x) => ({ id: x.id, brand: x.brand, kind: x.kind, items: x.items, have: x.items.filter((id) => owned(st, id)).length, need: x.items.length, coin: x.coin, paid: st.gear.sets.includes(x.id) }));
}

export function countOwn(st) {
  const all = GEAR.filter(ships);
  return [has(st) ? all.filter((x) => owned(st, x.id)).length : 0, all.length];
}

/** 아직 가지지 않은 목표만. 물건과 기술이 먼저, 없으면 스타일 */
export function wantAll(st) {
  if (!isObj(st)) return '';
  const w = has(st) ? st.gear.want : '';
  if (w && (gearOf(w) || abilityOf(w)) && !owned(st, w)) return w;
  const s = isObj(st.style) ? st.style.want : '';
  return s && styleOf(s) && !hasStyle(st, s) && !(has(st) && st.gear.unasked === s) ? s : '';
}
const hasStyle = (st, id) => id === FREE.shot || id === FREE.drib || FREE.cele.includes(id) || st.style.own.includes(id);

// ── 하기 ──────────────────────────────────────────────────────────────────────

/** 문신을 어디에 붙일까: 비어 있는 첫 자리, 없으면 첫 자리. 골키퍼는 긴 소매를 입으므로 다리와 목이 먼저다 */
function placeFor(st, x) {
  const all = placesOf(x), list = x.slot === 'tt' && st.me.role === 'GK' ? [...all.filter((k) => k === 'tG' || k === 'tN'), ...all.filter((k) => k === 'tR' || k === 'tL')] : all;
  return list.find((k) => !st.gear.wear[k]) || list[0];
}

/** 넣는다 (제자리에서). wear: true 면 바로 걸친다, 'empty' 면 그 자리가 비었을 때만. tell: true 면 다음 결과 화면이 알린다 → 새로 가졌는가 */
export function _giveGear(s, id, { wear: put = false, at = '', tell = false } = {}) {
  const x = gearOf(id), g = s.gear, wear = put === 'empty' ? x && placesOf(x).every((k) => !g.wear[k]) : put;
  if (!x || g.own.includes(id)) return false;
  g.own.push(id);
  g.fresh = drop(g.fresh, id);
  if (g.want === id) g.want = '';
  if (x.need && !g.open.includes(id)) g.open.push(id);
  if (wear) g.wear[at || placeFor(s, x)] = id; else g.fresh.push(id);
  if (tell) g.gift.push(id);
  return true;
}

/** 산다: 코인을 빼는 일과 넣는 일이 한 번에 되고, 산 것은 바로 걸친다. 안 되면 state 를 그대로 돌려준다 */
export function buyGear(state, id, cut = true, at = '') {
  const x = gearOf(id);
  if (!has(state) || !x) return no(state, 'unknown');
  if (!ships(x)) return no(state, 'off');
  if (at && !placesOf(x).includes(at)) return no(state, 'place');
  const p = cut === false || Number.isInteger(cut) ? withCoupon(state, x.price, cut === false ? -1 : cut) : couponFor(state, x.price), why = shut(state, x, p.price);
  if (why) return no(state, why);
  const s = clone(state);
  s.wallet.coin -= p.price;
  if (p.at >= 0) s.quest.coupons.splice(p.at, 1);
  _giveGear(s, id, { wear: true, at });
  return yes(s, { cost: p.price, set: _sets(s) });
}

export function wearGear(state, id, at = '') {
  const x = gearOf(id);
  if (!has(state) || !x) return no(state, 'unknown');
  if (!ships(x)) return no(state, 'off');
  if (!owned(state, id)) return no(state, 'none');
  if (at && !placesOf(x).includes(at)) return no(state, 'place');
  const k = at || placeFor(state, x);
  if (state.gear.wear[k] === id || (!at && wornAt(state, id).length)) return no(state, 'using');
  const s = clone(state);
  s.gear.wear[k] = id;
  s.gear.fresh = drop(s.gear.fresh, id);
  return yes(s);
}

export function offGear(state, at) {
  if (!has(state) || !WEAR_KEYS.includes(at)) return no(state, 'unknown');
  if (!state.gear.wear[at]) return no(state, 'none');
  const s = clone(state);
  s.gear.wear[at] = '';
  return yes(s);
}

/** 목표는 상점을 통틀어 하나다: 새로 삼으면 다른 쪽을 비운다 */
export function wantAny(state, id) {
  if (!has(state)) return no(state, 'unknown');
  const x = gearOf(id), a = abilityOf(id), y = !x && !a && isObj(state.style) ? styleOf(id) : null;
  if (!x && !a && !y) return no(state, 'unknown');
  if (x ? !ships(x) : a ? !SHIP.abil.includes(id) : false) return no(state, 'off');
  if (y ? hasStyle(state, id) : owned(state, id)) return no(state, 'have');
  if (x && !x.price) return no(state, 'gift');
  if (wantAll(state) === id) return no(state, 'using');
  const s = clone(state);
  s.gear.want = y ? '' : id; s.gear.unasked = '';
  if (isObj(s.style)) s.style.want = y ? id : '';
  return yes(s);
}

/** '새로' 표시를 지운다 (그 줄을 보았다). 새로 열린 기술 칸은 'slot.drib' 처럼 */
export function sawAny(state, id) {
  if (!has(state)) return no(state, 'unknown');
  const where = [(s) => s.gear, (s) => s.style].filter((f) => isObj(f(state)) && Array.isArray(f(state).fresh) && f(state).fresh.includes(id));
  if (!where.length) return no(state, 'none');
  const s = clone(state);
  for (const f of where) f(s).fresh = drop(f(s).fresh, id);
  return yes(s);
}

/** 상점에 처음 들어온 손님: 모자 셋 가운데 하나와 번개 문신. 받자마자 걸친다. 이미 산 모자는 고를 수 없고, 셋을 다 가졌으면 문신만 받는다 */
export function pickFirst(state, id) {
  if (!has(state) || !FIRST_GIFT.pick.includes(id)) return no(state, 'unknown');
  if (!SHIP.hats) return no(state, 'off');
  if (state.gear.first || (owned(state, id) && !FIRST_GIFT.pick.every((x) => owned(state, x)))) return no(state, 'have');
  const s = clone(state);
  s.gear.first = true;
  const got = [];
  if (_giveGear(s, id, { wear: true })) got.push(id);
  const bolt = gearOf(FIRST_GIFT.also);
  if (ships(bolt)) { const at = s.me.role === 'GK' || s.gear.wear[FIRST_GIFT.at] ? '' : FIRST_GIFT.at; if (_giveGear(s, bolt.id, { wear: true, at })) got.push(bolt.id); }
  return yes(s, { got, set: _sets(s) });
}

// ── 경기와 시즌 뒤 (제자리에서) ────────────────────────────────────────────────

/** 이 경기에서 센 것을 누적에 더한다. raw = 시즌 기록에 더한 그 수 */
export function _tally(s, raw, { mvp = false, mis = false } = {}) {
  const n = s.gear.n;
  n.m += 1;
  for (const k of ['g', 'a', 'st', 'kd', 'sv']) n[k] += raw ? raw[k] | 0 : 0;
  if (mvp) n.mvp += 1;
  if (mis) n.mis += 1;
  if (raw && (raw.g | 0) >= 3) n.hat += 1;
}
/** 시즌에서 우승했다 (style.js 의 noteSeason 이 부른다) */
export function _champ(s) { if (isObj(s.gear)) s.gear.n.champ += 1; }

/** 지난 다섯 경기의 코인과 센 수를 적어 둔다: 0 인 칸은 적지 않는다 */
export function _remember(s, coin, mis, keys) {
  const c = {};
  for (const k of keys) if (mis && mis[k] > 0) c[k] = mis[k];
  s.gear.last = [...s.gear.last, [coin, c]].slice(-LAST);
}

/** 조건을 채운 선물을 모두 넣는다 → 이번에 받은 id 들. 알리는 일은 결과 화면이 한 번에 하나씩 한다 (state.gear.gift) */
export function _gifts(s) {
  const got = GEAR.filter((x) => x.gift && ships(x) && !owned(s, x.id) && x.gift.some(([k, n]) => COUNTS.includes(k) && s.gear.n[k] >= n)).map((x) => x.id);
  for (const id of got) _giveGear(s, id, { tell: true });
  return got;
}
/** 결과 화면이 알릴 선물 하나를 꺼낸다 → [id] | [] */
export function _tellGift(s) {
  const list = s.gear.gift.filter((id) => gearOf(id)), id = list.shift();
  s.gear.gift = list;
  return id ? [id] : [];
}

/** 새로 모은 세트의 상을 준다 → [{ id, brand, kind, coin }]. 한 번 준 세트는 다시 주지 않는다 */
export function _sets(s) {
  if (!SHIP.sets) return [];
  const out = SETS.filter((x) => !s.gear.sets.includes(x.id) && x.items.every((id) => owned(s, id)));
  for (const x of out) { s.gear.sets.push(x.id); s.wallet.coin += x.coin; }
  return out.map(({ id, brand, kind, coin }) => ({ id, brand, kind, coin }));
}

/** 새로 열린 물건(한 번만 알린다)과 오늘 상대가 걸친 물건 하나 → { open: [id], seen: [id] } */
export function _wares(s, summary) {
  const g = s.gear;
  const open = GEAR.filter((x) => x.need && ships(x) && !g.open.includes(x.id) && isOpen(s, x)).map((x) => x.id);
  g.open.push(...open);
  const news = open.filter((id) => !owned(s, id));
  g.fresh.push(...news.filter((id) => !g.fresh.includes(id)));
  const foes = ((summary && summary.players) || []).filter((p) => p && p.team === 1 && p.def && isObj(p.def.gear)).flatMap((p) => WEAR_KEYS.map((k) => p.def.gear[k])).filter((id) => gearOf(id) && !owned(s, id));
  const seen = [foes.find((id) => !g.seen.includes(id)) || foes[0]].filter(Boolean);      // 처음 보는 것이 먼저다
  for (const id of foes) if (!g.seen.includes(id)) g.seen.push(id);
  return { open: news, seen };
}

// ── 경기에 넣는 것 ────────────────────────────────────────────────────────────

export function gearDef(st) {
  if (!has(st)) return null;
  const out = {};
  for (const k of WEAR_KEYS) { const x = gearOf(st.gear.wear[k]); if (x && ships(x)) out[k] = x.id; }
  return Object.keys(out).length ? out : null;
}

/** 상대 에이스의 칸: 필드 선수 가운데 종합 능력이 가장 높은 선수 (같으면 앞 칸). 경기 앞 화면(match.js 의 preview)과 같은 선수단에서 고른다.
 *  '조금 쉽게' 는 보통의 선수단에서 고른다: 세기만 낮췄는데 반올림 때문에 에이스가 다른 사람으로 바뀌지 않게 (100번에 3번쯤, 종합 능력 1 – 2 의 차이) */
export const starOf = (squad) => squad.reduce((best, d, i) => (i && (!best || d.ovr > squad[best].ovr) ? i : best), 0);
export const starSlot = (st, clubId) => starOf(squadOf(st, clubId, isSoft(st) ? 0 : boostOf(st)));

export function foeGear(st, clubId, ace = 0) {
  const out = [null, null, null, null, null];
  if (!has(st) || !isObj(st.season) || !isObj(st.club) || !clubId) return out;
  const T = FOE_GEAR[Math.min(st.club.tier, FOE_GEAR.length - 1)], r = hashRng('gear', st.seed, st.season.n, clubId);
  const pick = (list) => list[Math.floor(rand(r) * list.length)];
  const star = ace || starSlot(st, clubId);
  const put = (i, slot) => {
    const list = gearIn(slot).filter((x) => ships(x) && !FOE_NEVER.includes(x.id) && (slot === 'tt' || T.brands.includes(x.brand)));
    const n = rand(r), m = rand(r);                                      // 뽑는 수는 늘 둘: 무엇이 빠져도 뒤의 것이 달라지지 않는다
    if (!list.length) return;
    let k = Math.floor(n * list.length);
    if (slot === 'hd' && list[k].id === st.gear.wear.hd) k = (k + 1) % list.length;      // 내 모자와 같은 것은 쓰지 않는다
    const x = list[k], at = i ? placesOf(x) : placesOf(x).filter((q) => q !== 'tR' && q !== 'tL');      // 골키퍼의 팔 문신은 소매에 가려진다
    if (at.length) out[i] = { ...out[i], [at[Math.floor(m * at.length)]]: x.id };
  };
  for (const slot of T.ace) put(star, Array.isArray(slot) ? pick(slot) : slot);
  const rest = [0, 1, 2, 3, 4].filter((i) => i !== star);
  for (let k = 0; k < T.more; k++) {
    const i = rest.splice(Math.floor(rand(r) * rest.length), 1)[0], slots = ['hd', 'ar', 'sk', 'tt', 'bt'];
    for (let j = 0; j < T.each; j++) put(i, slots.splice(Math.floor(rand(r) * slots.length), 1)[0]);
  }
  return out;
}

// ── 저장 고치기 ────────────────────────────────────────────────────────────────

const ids = (v) => (Array.isArray(v) ? [...new Set(v.filter((x) => typeof x === 'string' && ID.test(x)))].slice(0, LIST_MAX) : []);
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const count = (v) => (Number.isInteger(v) && v >= 0 ? Math.min(v, COUNT_MAX) : 0);

/** 읽은 문서의 gear 칸을 쓸 수 있게 만든다 (제자리에서) → 상한 것을 고쳤으면 true. 칸이 아예 없는 것(시험판 7 까지)은 상한 것이 아니다 */
export function repairGear(d) {
  if (!isObj(d) || !isObj(d.me) || !Array.isArray(d.history)) return false;
  if (d.gear === undefined) { d.gear = upgrade(d); if (isObj(d.style) && d.style.want === OLD_WANT) d.gear.unasked = OLD_WANT; return false; }
  if (!isObj(d.gear)) { d.gear = { ...upgrade(d), gift: [] }; return true; }
  const o = d.gear, F = freshGear(), own = ids(o.own), w = isObj(o.wear) ? o.wear : {}, n = isObj(o.n) ? o.n : {};
  const wear = {};
  for (const k of WEAR_KEYS) { const x = gearOf(w[k]); wear[k] = typeof w[k] === 'string' && own.includes(w[k]) && (!x || placesOf(x).includes(k)) ? w[k] : ''; }      // 이 판이 모르는 물건은 걸친 채로 둔다: 그리지만 않는다
  const last = Array.isArray(o.last) ? o.last.filter((x) => Array.isArray(x) && Number.isFinite(x[0]) && isObj(x[1])).slice(-LAST).map((x) => [x[0], Object.fromEntries(Object.entries(x[1]).filter((y) => Number.isFinite(y[1]) && y[1] > 0))]) : [];
  const next = {
    own, wear, seen: ids(o.seen), fresh: ids(o.fresh), open: ids(o.open), want: typeof o.want === 'string' && ID.test(o.want) && !own.includes(o.want) ? o.want : '', unasked: typeof o.unasked === 'string' && ID.test(o.unasked) ? o.unasked : '',
    sets: Array.isArray(o.sets) ? [...new Set(o.sets.filter((x) => typeof x === 'string' && /^[a-z_]{2,12}\.[sl]$/.test(x)))] : [], gift: ids(o.gift).filter((id) => own.includes(id)), first: o.first === true,
    n: Object.fromEntries(COUNTS.map((k) => [k, count(n[k])])), last,
  };
  const quiet = (k) => o[k] === undefined && !['own', 'wear', 'n', 'sets', 'first'].includes(k);
  const bad = Object.keys(F).some((k) => !quiet(k) && !same(k === 'wear' ? WEAR_KEYS.map((x) => w[x]) : k === 'n' ? COUNTS.map((x) => n[x]) : o[k], k === 'wear' ? WEAR_KEYS.map((x) => wear[x]) : k === 'n' ? COUNTS.map((x) => next.n[x]) : next[k]));
  d.gear = { ...o, ...next };                                            // 뒷 판이 더한 칸은 그대로 둔다
  return bad;
}

/**
 * 이 칸이 없던 저장: 남아 있는 기록에서 센다 (7.4). 이미 열려 있는 물건은 알린 것으로 적어 상점이 '새로' 로 가득하지 않게 하고,
 * 이미 조건을 넘은 선물은 바로 넣되 경기 뒤의 화면에서 하나씩 알린다. 코인은 그대로다
 */
function upgrade(d) {
  const g = freshGear(), n = g.n, r = liveRaw(d), y = isObj(d.style) && isObj(d.style.n) ? d.style.n : {};
  n.g = past(d, 'g') + (r ? r.g | 0 : 0);
  n.a = past(d, 'a') + (r ? r.a | 0 : 0);
  n.m = past(d, 'm') + (r ? r.m | 0 : 0);
  n.champ = d.history.filter((h) => h && h.rank === 1).length;
  n.st = count(y.st) + (r ? r.st | 0 : 0);                                // 닫힌 시즌의 공 뺏기와 선방은 스타일 상점이 세어 두었다
  n.sv = count(y.sv) + (r ? r.sv | 0 : 0);
  n.kd = r ? r.kd | 0 : 0;
  n.mvp = past(d, 'mvp') + (isObj(d.season) && !d.season.end && isObj(d.season.my) ? d.season.my.mvp | 0 : 0);
  n.mis = count(y.mis);
  n.hat = count(y.hat);
  const doc = { me: d.me, history: d.history, season: d.season, wallet: { coin: 0 }, gear: g };
  try {
    g.open = GEAR.filter((x) => x.need && isOpen(doc, x)).map((x) => x.id);
    _gifts(doc);
  } catch { return freshGear(); }                                         // 다른 칸이 깨진 저장: 그 판단은 validateCareer 가 한다
  return g;
}
