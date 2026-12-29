// src/career/style.js — 스타일 상점의 규칙 (사기 · 쓰기 · 열림 · 선물 · 저장 고치기). 담당 career.
//# allFunctionsCalledOnLoad
// 자세한 말: docs/career/WHY.md 18

import { CB } from '../data/career/career_balance.js';
import { STYLES, FREE, SHELVES, styleOf } from '../data/career/styles.js';
import { hash } from './rng.js';
import { MY_SLOT } from './gen.js';
import { clone } from './growth.js';
import { gearOf } from '../data/career/gear.js';
import { couponFor, owned, wantAll, _champ } from './gear.js';
import { _styleGift } from './ability.js';
import { isObj, no } from './attrs.js';

const ID = /^(ce|sh|dr)_[a-z]{2,16}$/;
const OWN_MAX = 60;
const COUNTERS = ['st', 'sv', 'air', 'mis', 'hat', 'champ'];
const COUNT_MAX = 99999;
const PAST_DEF = 0.6;                    // 시험판 6 에는 지난 시즌의 공 뺏기 · 선방이 남아 있지 않다: 한 경기에 이만큼 한 것으로 본다
const SHOWY = 600;                       // 동료와 상대가 쓰는 것은 이 값부터
export const PAY = 1.56;                        // 한 경기의 보통 수입 ÷ 기본 수당 (econ_sim 의 표: 어느 단계나 거의 같다)

const isFree = (id) => id === FREE.shot || id === FREE.drib || FREE.cele.includes(id);
const shelfOf = (id) => { const x = styleOf(id); return x ? x.shelf : null; };

export function freshStyle() {
  return {
    own: [], wear: { cele: FREE.cele.slice(), shot: FREE.shot, drib: FREE.drib }, seen: [], fresh: [], open: [], want: '',
    n: { st: 0, sv: 0, air: 0, mis: 0, hat: 0, champ: 0 },
  };
}

// ── 읽기 ──

export const ownsStyle = (st, id) => isFree(id) || st.style.own.includes(id);

/** 이번 시즌의 기록. (WHY vubk) */
const liveRaw = (st) => (st.season && !st.season.end && isObj(st.season.my) && isObj(st.season.my.raw) ? st.season.my.raw : null);
const cupOf = (st, k) => (isObj(st.book) && isObj(st.book.cup) && isObj(st.book.cup.raw) ? st.book.cup.raw[k] | 0 : 0);      // 컵에서 뛴 기록은 책에만 있다 (TOP_SPEC 3.6)
const past = (st, k) => st.history.reduce((a, h) => a + (h[k] | 0), cupOf(st, k));

export const goalsOf = (st) => { const r = liveRaw(st); return past(st, 'g') + (r ? r.g | 0 : 0); };
/** 뛴 경기 */
export const playedOf = (st) => { const r = liveRaw(st); return past(st, 'm') + (r ? r.m | 0 : 0); };
/** 활약: 골 + 도움. (WHY cdpn) */
export function deedOf(st) {
  const r = liveRaw(st);
  const k = { DF: 'st', GK: 'sv' }[st.me.role];
  return past(st, 'g') + past(st, 'a') + (r ? (r.g | 0) + (r.a | 0) : 0) + (k ? st.style.n[k] + cupOf(st, k) + (r ? r[k] | 0 : 0) : 0);
}

const VALUE = { lv: (st) => st.me.lv, pop: (st) => Math.floor(st.me.pop), deed: deedOf, m: playedOf };
/** 살 수 있는 조건 → { kind, n, v 지금 값, ok } | null (조건 없음) */
export function needOf(st, id) {
  const x = styleOf(id);
  if (!x || !x.need) return null;
  const [kind, n] = x.need;
  const v = VALUE[kind](st);
  return { kind, n, v, ok: v >= n };
}

/** 살 수 있게 열렸는가 (가진 것은 언제나 열려 있다) */
export function isOpen(st, id) {
  if (!styleOf(id)) return false;
  const need = needOf(st, id);
  return ownsStyle(st, id) || !need || need.ok;
}

/** 스페셜 미션에서 받은 이용권(state.quest.coupons)까지 … (WHY geus) */
export function priceOf(st, id) {
  const x = styleOf(id), y = x ? null : gearOf(id), full = (x || y || { price: 0 }).price;
  return (x ? ownsStyle(st, id) : owned(st, id)) ? { full, cut: 0, price: full, at: -1 } : couponFor(st, full);
}

/** 지금 살 수 있는가 → { ok, code, miss 모자란 코인 } */
export function canBuy(st, id) {
  const x = styleOf(id);
  if (!x) return { ok: false, code: 'unknown', miss: 0 };
  if (ownsStyle(st, id)) return { ok: false, code: 'have', miss: 0 };
  const miss = Math.max(0, priceOf(st, id).price - st.wallet.coin);
  if (!isOpen(st, id)) return { ok: false, code: 'need', miss };
  return miss ? { ok: false, code: 'coin', miss } : { ok: true, code: null, miss: 0 };
}

/** 모자란 코인이 보통 몇 경기면 모이는가 */
export function gamesFor(st, coins) {
  const tier = st.club ? st.club.tier : 0;
  return Math.ceil(coins / (CB.tiers[tier].W * PAY));
}

/** 허브의 작은 글 · 경기 뒤의 알림: 목표까지 … (WHY zebh) */
export function wantOf(st) {
  const id = wantAll(st);
  if (!id || !styleOf(id) || ownsStyle(st, id)) return null;
  const c = canBuy(st, id);
  return { id, left: c.miss, ready: c.ok, open: isOpen(st, id) };
}

/** 쓰는 중인가 → 세리머니는 자리 0 … 2, 나머지는 0. 쓰지 않으면 -1 */
export function wornAt(st, id) {
  const w = st.style.wear;
  const s = shelfOf(id);
  return s === 'cele' ? w.cele.indexOf(id) : s && w[s] === id ? 0 : -1;
}

// ── 하기 ──


/** 가진 것을 쓴다. 세리머니는 slot(0 … 2) 자리에 … (WHY yyxg) */
export function wearStyle(state, id, slot = 0) {
  const x = styleOf(id);
  if (!x) return no(state, 'unknown');
  if (!ownsStyle(state, id)) return no(state, 'none');
  const at = wornAt(state, id);
  const i = Number.isInteger(slot) && slot >= 0 && slot < 3 ? slot : 0;
  if (x.shelf === 'cele' ? at === i : at === 0) return no(state, 'using');
  const s = clone(state);
  put(s, x, i, at);
  return { ok: true, code: null, state: s };
}

function put(s, x, slot, at) {
  const w = s.style.wear;
  if (x.shelf !== 'cele') { w[x.shelf] = x.id; return; }
  if (at >= 0) w.cele[at] = w.cele[slot];
  w.cele[slot] = x.id;
}

/** 산다: 코인을 빼는 일과 넣는 일이 한 번에 되고 … (WHY auca) */
export function buyStyle(state, id, slot = 0) {
  const can = canBuy(state, id);
  if (!can.ok) return no(state, can.code);
  const x = styleOf(id);
  const s = clone(state);
  const pay = priceOf(state, id);
  s.wallet.coin -= pay.price;
  if (pay.at >= 0) s.quest.coupons.splice(pay.at, 1);
  gain(s, id);
  put(s, x, Number.isInteger(slot) && slot >= 0 && slot < 3 ? slot : 0, -1);
  return { ok: true, code: null, state: s, cost: pay.price, abil: _styleGift(s) };      // abil: 이 스타일과 함께 받은 기술 | ''
}

function gain(s, id) {
  s.style.own.push(id);
  if (s.style.want === id) s.style.want = '';
  s.style.fresh = s.style.fresh.filter((k) => k !== id);
}

/** 목표로 삼는다. 이미 목표거나 가진 것이면 아무 … (WHY qzww) */
export function wantStyle(state, id) {
  if (!styleOf(id)) return no(state, 'unknown');
  if (ownsStyle(state, id)) return no(state, 'have');
  if (wantAll(state) === id) return no(state, 'using');
  const s = clone(state);
  s.style.want = id;
  if (s.gear) { s.gear.want = ''; s.gear.unasked = ''; }
  return { ok: true, code: null, state: s };
}

/** '새로 열림' 표시를 지운다 (그 줄을 보았다) */
export function sawStyle(state, id) {
  if (!state.style.fresh.includes(id)) return no(state, 'none');
  const s = clone(state);
  s.style.fresh = s.style.fresh.filter((k) => k !== id);
  return { ok: true, code: null, state: s };
}

// ── 경기와 시즌 뒤 (제자리에서) ──

/** 조건을 채운 선물을 넣는다 → 이번에 받은 id 들. 이미 가졌으면 아무 일도 없다 */
export function giveGifts(s) {
  const got = [];
  for (const x of STYLES) {
    if (!x.gift || ownsStyle(s, x.id) || s.style.n[x.gift[0]] < x.gift[1]) continue;
    gain(s, x.id);
    if (!s.style.open.includes(x.id)) s.style.open.push(x.id);
    got.push(x.id);
  }
  return got;
}

/** 새로 열린 것 → id 들. 한 번 알린 것은 다시 알리지 않는다 */
function openNew(s) {
  const out = STYLES.filter((x) => x.need && !s.style.open.includes(x.id) && isOpen(s, x.id)).map((x) => x.id);
  s.style.open.push(...out);
  s.style.fresh.push(...out.filter((id) => !ownsStyle(s, id) && !s.style.fresh.includes(id)));
  return out.filter((id) => !ownsStyle(s, id));
}

/** 이 경기에서 다른 선수가 실제로 보여 준 스타일 … (WHY qjct) */
function seenIn(summary) {
  const cele = [], other = [];
  for (const p of (summary && summary.players) || []) {
    const st = p.def && p.def.style;
    if (!st || p.def.id === 'me') continue;
    const r = p.rec || {};
    if ((r.goals | 0) >= 1) cele.push(...st.cele);
    if ((r.shots | 0) >= 1) other.push(st.shot);
    if ((r.passes | 0) + (r.shots | 0) >= 1) other.push(st.drib);
  }
  return [...new Set([...cele, ...other])].filter((id) => styleOf(id) && !isFree(id));
}

/** 경기를 넣은 뒤 한 번 … (WHY zuux) */
export function noteMatch(s, report, summary) {
  const n = s.style.n;
  const goals = (report.goals || []).filter((g) => !g.assist);
  n.air += goals.filter((g) => g.kind === 'header' || g.kind === 'volley').length;
  if (report.mission && report.mission.done) n.mis += 1;
  if (report.rec && report.rec.g >= 3) n.hat += 1;
  const gift = giveGifts(s);
  const open = openNew(s);
  const shown = seenIn(summary).slice(0, 2);
  for (const id of shown) if (!s.style.seen.includes(id)) s.style.seen.push(id);
  report.style = { gift, open, seen: shown };
}

/** 시즌이 닫힐 때 (transfer.js 의 _closeSeason, history 에 적기 바로 앞) */
export function noteSeason(s, champ, raw) {
  const n = s.style.n;
  n.st += raw.st | 0;
  n.sv += raw.sv | 0;
  if (champ) { n.champ += 1; _champ(s); }
}

// ── 경기에 넣는 것 ──

/** 내 선수의 def.style. turn = 경기 전 통산 골: 세리머니 셋이 경기를 넘어 차례로 나온다 */
export function styleDefOf(st) {
  const w = st.style.wear;
  return { cele: w.cele.slice(), shot: w.shot, drib: w.drib, turn: goalsOf(st) };
}

/** 스타일을 쓰는 다른 선수들 → [{ club, slot, style }]. (WHY hqmw) */
export function starsOf(st) {
  if (!st.club || !st.season) return [];
  const lid = Object.keys(st.leagues).find((l) => st.leagues[l].clubs.includes(st.club.id));
  if (!lid) return [];
  const h = (...p) => hash('style', st.seed, st.season.n, ...p) >>> 0;
  const clubs = st.leagues[lid].clubs.filter((c) => c !== st.club.id).sort((a, b) => h(a) - h(b) || (a < b ? -1 : 1)).slice(0, 4);
  const left = STYLES.filter((x) => x.shelf === 'cele' && x.price >= SHOWY).map((x) => x.id);
  const moves = STYLES.filter((x) => x.shelf !== 'cele' && x.price >= SHOWY);
  return [st.club.id, ...clubs].map((club) => {
    const slots = [2, 3, 4].filter((i) => club !== st.club.id || i !== MY_SLOT[st.me.role]);
    const slot = slots[h(club, 'slot') % slots.length];
    const cele = left.splice(h(club, 'cele') % left.length, 1)[0];
    const m = moves[h(club, 'move') % moves.length];
    return { club, slot, style: { cele: [cele], shot: m.shelf === 'shot' ? m.id : FREE.shot, drib: m.shelf === 'drib' ? m.id : FREE.drib, turn: 0 } };
  });
}

/** 두 선수단의 정의에 style 칸을 얹은 새 배열 [우리, 상대]. 정의의 나머지는 그대로다 */
export function dressSquads(st, mine, opp, oppId) {
  const me = MY_SLOT[st.me.role];
  const stars = starsOf(st);
  const put1 = (list, club) => { const x = stars.find((s) => s.club === club); return x ? list.map((d, i) => (i === x.slot ? { ...d, style: x.style } : d)) : list; };
  return [put1(mine, st.club.id).map((d, i) => (i === me ? { ...d, style: styleDefOf(st) } : d)), put1(opp, oppId)];
}

// ── 저장 고치기 ──

const ids = (v, max) => (Array.isArray(v) ? [...new Set(v.filter((x) => typeof x === 'string' && ID.test(x)))].slice(0, max) : []);
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/** 읽은 문서의 style 칸을 쓸 수 있게 만든다 … (WHY zace) */
export function repairStyle(d) {
  if (!isObj(d.me) || !Array.isArray(d.history)) return false;
  if (d.style === undefined) { d.style = upgrade(d); return false; }
  if (!isObj(d.style)) { d.style = freshStyle(); return true; }
  const o = d.style;
  const F = freshStyle();
  const own = ids(o.own, OWN_MAX).filter((id) => !isFree(id));
  const has = (id, shelf) => typeof id === 'string' && shelfOf(id) === shelf && (isFree(id) || own.includes(id));
  const w = isObj(o.wear) ? o.wear : {};
  const cele = [];
  for (let i = 0; i < 3; i++) {
    const id = Array.isArray(w.cele) ? w.cele[i] : null;
    cele.push(has(id, 'cele') && !cele.includes(id) ? id : null);
  }
  for (let i = 0; i < 3; i++) if (!cele[i]) cele[i] = FREE.cele.find((id) => !cele.includes(id));
  const n = {};
  for (const k of COUNTERS) { const v = isObj(o.n) ? o.n[k] : 0; n[k] = Number.isInteger(v) && v >= 0 && v <= COUNT_MAX ? v : 0; }
  const want = typeof o.want === 'string' && styleOf(o.want) && !isFree(o.want) && !own.includes(o.want) ? o.want : '';
  const next = {
    own, wear: { cele, shot: has(w.shot, 'shot') ? w.shot : F.wear.shot, drib: has(w.drib, 'drib') ? w.drib : F.wear.drib },
    seen: ids(o.seen, OWN_MAX), fresh: ids(o.fresh, OWN_MAX).filter((id) => !own.includes(id)), open: ids(o.open, OWN_MAX), want, n,
  };
  const pick = (x) => ({ own: x.own, wear: isObj(x.wear) ? { cele: x.wear.cele, shot: x.wear.shot, drib: x.wear.drib } : x.wear, seen: x.seen, fresh: x.fresh, open: x.open, want: x.want, n: isObj(x.n) ? COUNTERS.map((k) => x.n[k]) : x.n });
  const bad = !same(pick(o), pick(next));
  d.style = next;
  return bad;
}

/** 시험판 6 의 저장: 코인은 그대로 두고 … (WHY egkt) */
function upgrade(d) {
  const s = freshStyle();
  const m = d.history.reduce((a, h) => a + ((h && h.m) | 0), 0);
  if (d.me.role === 'DF') s.n.st = Math.ceil(m * PAST_DEF);
  if (d.me.role === 'GK') s.n.sv = Math.ceil(m * PAST_DEF);
  const my = isObj(d.season) && isObj(d.season.my) ? d.season.my : null;
  if (my && Number.isInteger(my.done) && my.done > 0) s.n.mis = my.done;
  s.n.champ = d.history.filter((h) => h && h.rank === 1).length;
  const doc = { me: d.me, history: d.history, season: d.season, style: s };
  try {
    giveGifts(doc);
    openNew(doc);
  } catch { return freshStyle(); }                          // 다른 칸이 깨진 저장: 그 판단은 validateCareer 가 한다
  return s;
}

/** 진열대의 물건 (값의 차례 그대로) */
export const shelfList = (shelf) => STYLES.filter((x) => x.shelf === shelf);
export { SHELVES };
