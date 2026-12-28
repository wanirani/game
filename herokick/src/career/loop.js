// src/career/loop.js — 놀이 고리의 규칙: 후원금 · 수업 · 칭호 · 가장 가까운 목표 (docs/SHOP_SPEC.md 4.12 · 6.2 · 7.4–7.7 · 8장). 담당 career.
//# allFunctionsCalledOnLoad
// 표와 글자는 data/career/loop.js. 수업의 필요한 수처럼 기술의 값에도 쓰이는 셈은 ability.js 에 있다. 난수 흐름(state.rng)은 쓰지 않는다.
//
//   state.spon  = { id 상표 | '', since 계약한 시즌, got 첫 계약의 선물을 받았는가 }
//   state.teach = { on 듣는 수업 | '', n: { 수업: 센 수 (공 몰기는 초) }, done: [끝낸 수업], first: 다음에 끝낼 것이 첫 수업인가 }
//
//   고치는 함수는 모두 새 state 를 돌려준다: { ok, code, state }.  code 'off' 이 판에 없다 | 'unknown' | 'need' 레벨이 모자람 | 'have' 이미 배웠다 | 'using'
//   sponList(st)                      → 내 포지션에 제안하는 상표들 [{ id, gift, key, coin 한 번, half 반을 골 없이, play 걸치고 뛴 값, cap, txt 글 열쇠, pre 경기 앞의 글 열쇠, on }]. 레벨 3 앞에는 []
//   signSpon(st, id)                  → { …, gift 받은 물건 | '', coin 대신 받은 코인, set }
//   sponRate(id, role, W)             → { key, coin, half, play, cap, txt, pre } | null       경기 화면이 "후원금 +11" 을 띄울 때도 이 수를 쓴다
//   sponPay(ctx, mis, role, W)        → { coin, parts: [[까닭, 코인] …] }      ctx 는 킥오프 때 적은 경기 맥락이다. 저장을 보지 않는다
//   lessonList(st)                    → [{ id, abil, a 센 수, b 필요한 수, done, best }]        lessonNow(st) → { id, a, b } | null        setLesson(st, id)
//   nearest(st, report)               → { key, vars } | null           titleOf(st) → 글 열쇠 | null
//   repairTeach · repairSpon · repairCall(doc) → 고쳤는가 (제자리에서)
//   _teach (제자리에서) 는 match.js 만 부른다

import { CB } from '../data/career/career_balance.js';
import { SB } from '../data/career/season_balance.js';
import { clamp, isObj, no, yes } from './attrs.js';
import { SHIP, SPONSORS, SPON_RULE, LESSONS, TITLES, TEXT_LOOP, shipsSlot } from '../data/career/loop.js';
import { GEAR, SETS, gearOf, brandOf, gearName } from '../data/career/gear.js';
import { abilityOf } from '../data/abilities.js';
import { styleOf } from '../data/career/styles.js';
import { clone } from './growth.js';
import { owned, wantAll, needOf, setsOf, couponFor, _giveGear, _sets, COUNTS } from './gear.js';
import { PAY, isOpen, priceOf } from './style.js';
import { lessonOf, lessonNeed, lessonHave, lessonKey, lessonsFor, priceNow, ripe, _learn, _startLesson } from './ability.js';

const has = (st) => isObj(st) && isObj(st.me) && isObj(st.spon) && isObj(st.teach) && isObj(st.gear);
const wageOf = (st) => CB.tiers[isObj(st.club) ? st.club.tier : 0].W;

// ── 후원 (6.2) ────────────────────────────────────────────────────────────────

const sponOf = (id) => SPONSORS.find((x) => x.id === id) || null;

export function sponRate(id, role, W) {
  const x = sponOf(id), p = x && x.pay[role], R = SPON_RULE;
  if (!p) return null;
  return { key: p.key, coin: Math.round(p.mul * W), half: Math.round(p.half * W), play: Math.round(R.play * W), cap: Math.round(R.cap * W), txt: 'career.spon.pay.' + p.txt, pre: 'career.spon.pre.' + p.txt };
}

export function sponList(st) {
  if (!SHIP.sponsor || !has(st) || st.me.lv < SPON_RULE.lv) return [];
  return SPONSORS.filter((x) => x.pay[st.me.role]).map((x) => ({ id: x.id, gift: x.gift, ...sponRate(x.id, st.me.role, wageOf(st)), on: st.spon.id === x.id }));
}

/** 계약한다. 첫 계약에만 그 상표의 팔 물건을 받아 바로 걸친다. 이미 가진 물건이면 대신 코인이다 */
export function signSpon(state, id) {
  if (!has(state) || !sponOf(id)) return no(state, 'unknown');
  if (!SHIP.sponsor) return no(state, 'off');
  if (!sponOf(id).pay[state.me.role]) return no(state, 'unknown');
  if (state.me.lv < SPON_RULE.lv) return no(state, 'need');
  if (state.spon.id === id) return no(state, 'using');
  const s = clone(state), x = sponOf(id), first = !s.spon.got;
  let gift = '', coin = 0;
  if (first) {
    if (shipsSlot('ar') && _giveGear(s, x.gift, { wear: true })) gift = x.gift;
    else { coin = Math.round(SPON_RULE.again * wageOf(s)); s.wallet.coin += coin; }
  }
  s.spon = { ...s.spon, id, since: s.season ? s.season.n : 1, got: true };
  return yes(s, { gift, coin, set: _sets(s) });
}

/** 경기 맥락에 적힌 후원으로 받는 코인. 그 상표의 물건을 걸치고 나갔을 때만, 한 경기의 상한까지 */
export function sponPay(ctx, mis, role, W) {
  const none = { coin: 0, parts: [] }, r = ctx && ctx.spon ? sponRate(ctx.spon, role, W) : null;
  if (!r || !isObj(mis) || !ctx.wear || !Array.isArray(ctx.wear.brand) || !ctx.wear.brand.includes(ctx.spon)) return none;
  const n = Number.isFinite(mis[r.key]) ? Math.max(0, mis[r.key]) : 0, clean = r.half ? SPON_RULE.half.filter((k) => mis[k] === 0).length : 0;
  const parts = [['play', r.play], [r.key, r.coin * n], ['half', r.half * clean]].filter((x) => x[1] > 0);
  return { coin: Math.min(r.cap, parts.reduce((a, x) => a + x[1], 0)), parts };
}

// ── 수업 (4.12) ───────────────────────────────────────────────────────────────

/** 화면에 적는 수: 공 몰기의 초도 내려서 정수로 */
const shown = (st, L) => ({ a: Math.floor(lessonHave(st, L)), b: lessonNeed(st, L) });

export function lessonList(st) {
  if (!has(st) || !SHIP.lessons) return [];
  const open = lessonsFor(st);
  const past = LESSONS.filter((L) => st.teach.done.includes(L.id) && SHIP.abil.includes(L.abil) && L.n[st.me.role]);
  return [...open.map((L, i) => ({ id: L.id, abil: L.abil, ...shown(st, L), done: false, best: i === 0 })), ...past.map((L) => ({ id: L.id, abil: L.abil, a: L.n[st.me.role], b: L.n[st.me.role], done: true, best: false }))];
}

export function lessonNow(st) {
  const L = has(st) && SHIP.lessons ? lessonOf(st.teach.on) : null;
  return L && L.n[st.me.role] && SHIP.abil.includes(L.abil) && !owned(st, L.abil) ? { id: L.id, ...shown(st, L) } : null;
}

export function setLesson(state, id) {
  const L = lessonOf(id);
  if (!has(state) || !L || !L.n[state.me.role]) return no(state, 'unknown');
  if (!SHIP.lessons || !SHIP.abil.includes(L.abil)) return no(state, 'off');
  if (state.teach.done.includes(id) || owned(state, L.abil)) return no(state, 'have');
  if (!ripe(state, abilityOf(L.abil))) return no(state, 'need');
  if (state.teach.on === id) return no(state, 'using');
  const s = clone(state);
  s.teach.on = id;
  return yes(s);
}

/** 경기 맥락에 적을 것 → { id, abil, key 세는 칸, need, have } | null */
export function lessonCtx(st) {
  const x = lessonNow(st), L = x && lessonOf(x.id);
  return x ? { id: x.id, abil: L.abil, key: lessonKey(L, st.me.role), need: x.b, have: x.a } : null;
}

/** 이 경기에서 센 것을 더한다 → { id, abil, a, b, add, done 배운 기술 | '', next 이어서 듣는 수업 | '' } | null. 맥락의 수업이 저장의 것과 같을 때만 */
export function _teach(s, ctx, mis) {
  const T = s.teach, L = ctx && ctx.teach ? lessonOf(ctx.teach.id) : null;
  if (!SHIP.lessons || !L || T.on !== L.id || !L.n[s.me.role] || !isObj(mis)) return null;
  const key = lessonKey(L, s.me.role), v = Number.isFinite(mis[key]) ? Math.max(0, mis[key]) : 0, add = key === 'ball' ? Math.round(v / 6) / 10 : v;      // 공을 가진 시간은 틱으로 온다: 초로, 소수 한 자리까지
  const b = lessonNeed(s, L), was = lessonHave(s, L), now = Math.min(b, Math.round((was + add) * 10) / 10);
  T.n[L.id] = now;
  const out = { id: L.id, abil: L.abil, a: Math.floor(now), b, add: Math.floor(now) - Math.floor(was), done: '', next: '' };
  if (now < b) return out;
  T.on = '';
  T.done.push(L.id);
  T.first = false;
  out.done = _learn(s, L.abil) ? L.abil : '';
  out.next = _startLesson(s);
  return out;
}

// ── 칭호 (7.5) ────────────────────────────────────────────────────────────────

const bookVal = { cup: (b) => (b.cup || {}).w, stars: (b) => (b.stars || []).length, unbeaten: (b) => (b.top || {}).unbeaten, double: (b) => (b.top || {}).double };      // 책에서 세는 칭호 (TOP_SPEC 5.5)
const titleVal = (st, key) => (key === 'teach' ? st.teach.done.length : key === 'set' ? st.gear.sets.filter((x) => x.endsWith('.l')).length : bookVal[key] ? bookVal[key](st.book || {}) || 0 : st.gear.n[key] || 0);
/** 이룬 것 가운데 표의 가장 아래에 있는 하나 */
export function titleOf(st) {
  if (!SHIP.titles || !has(st)) return null;
  const x = TITLES.filter((t) => titleVal(st, t.key) >= t.n).pop();
  return x ? 'career.title.' + x.id : null;
}

// ── 가장 가까운 목표 (7.7) ────────────────────────────────────────────────────

/** 기록이 없을 때 한 경기에 하는 만큼: 4.12 의 표(필요한 수 ÷ 처음 하는 사람의 경기 수)와 잰 기록에서. [공격수, 미드필더, 수비수, 골키퍼] */
const RATE = { beat: [3.4, 2.5, 0.8, 0.1], 'sh.on': [1.7, 1.2, 0.3, 0], st: [0.9, 2, 1, 0.2], ball: [12, 12, 6, 6], 'sh.curl': [1, 1, 0.3, 0], 'sh.air': [0.6, 0.5, 0.3, 0], head: [0.6, 0.5, 0.5, 0], 'p.key': [1.3, 1, 0.4, 0.3], 'beat.spin': [0.8, 0.8, 0.4, 0], 'st.slide': [0.4, 0.5, 0.5, 0], 'sh.far': [0.8, 0.8, 0.3, 0], g: [1.2, 0.6, 0.2, 0], a: [0.5, 0.6, 0.3, 0.1], kd: [1, 1.2, 1.4, 0.2], sv: [0, 0, 0, 3] };
const ROLE_AT = { FW: 0, MF: 1, DF: 2, GK: 3 };
/** 지난 경기에 적어 둘 칸: 수업이 세는 것과 선물이 세는 것 */
export const REMEMBER = Object.freeze([...new Set([...LESSONS.flatMap((L) => [L.key, ...Object.values(L.keyOf || {})]), 'g', 'a', 'kd', 'sv'])]);

/** 한 경기의 평균. key '' 이면 코인 */
function rateOf(st, key) {
  const list = st.gear.last, sum = list.reduce((a, x) => a + (key ? x[1][key] || 0 : x[0]), 0);
  if (list.length && sum > 0) return key === 'ball' ? sum / list.length / 60 : sum / list.length;
  return key ? (RATE[key] || [0, 0, 0, 0])[ROLE_AT[st.me.role]] : wageOf(st) * PAY;
}
const what = (key) => TEXT_LOOP['career.near.what.' + key];

export function nearest(st, report = null) {
  if (!SHIP.nearest || !has(st)) return null;
  const list = [];
  const push = (left, rate, make) => { if (left > 0 && rate > 0) { const n = Math.max(1, Math.ceil(left / rate - 1e-9)); list.push({ n, ...make(n) }); } };
  const now = lessonNow(st);
  if (now) {
    const L = lessonOf(now.id), key = lessonKey(L, st.me.role), n = Math.ceil(now.b - lessonHave(st, L) - 1e-9), ball = key === 'ball' ? '.ball' : '';
    const base = { title: TEXT_LOOP[`career.teach.${L.id}.t`], what: what(key), n, ability: abilityOf(L.abil).name };
    push(n, rateOf(st, key), (k) => ({ key: (k === 1 ? 'career.near.last' : 'career.near.teach') + ball, vars: base }));
  }
  const w = wantAll(st), x = w && (gearOf(w) || abilityOf(w)), y = w && !x ? styleOf(w) : null;
  if (x || y) {
    const need = x && needOf(st, x), left = (abilityOf(w) ? priceNow(st, x) : priceOf(st, w).price) - st.wallet.coin;
    if (y ? isOpen(st, w) : !need || need.ok) push(left, rateOf(st, ''), (k) => ({ key: k === 1 ? 'career.near.want.one' : 'career.near.want', vars: { item: gearOf(w) ? gearName(x) : (x || y).name, n: left } }));
  }
  const got = report && report.coin ? report.coin.total : 0;                 // 세트의 마지막 하나를 벌써 살 수 있던 사람에게는 되풀이하지 않는다: 이번 경기로 살 수 있게 된 때 한 번만 말한다
  for (const s of setsOf(st)) {
    if (s.kind !== 's' || s.paid || s.need - s.have !== 1) continue;
    const y = gearOf(s.items.find((id) => !owned(st, id))), need = needOf(st, y);
    if (y.price && (!need || need.ok) && shipsSlot(y.slot)) { const left = couponFor(st, y.price).price - st.wallet.coin; push(left > 0 ? left : left + got > 0 ? 1 : 0, rateOf(st, ''), () => ({ key: 'career.near.set', vars: { brand: brandOf(s.brand).name } })); }
  }
  for (const y of GEAR) {
    if (!y.gift || !shipsSlot(y.slot) || owned(st, y.id)) continue;
    for (const [key, n] of y.gift) if (COUNTS.includes(key) && what(key)) push(n - st.gear.n[key], rateOf(st, key), () => ({ key: 'career.near.gift', vars: { what: what(key), n: n - st.gear.n[key], item: gearName(y) } }));
  }
  if (!list.length) return null;
  const best = list.reduce((a, b) => (b.n < a.n ? b : a));               // 같으면 앞의 것: 수업, 목표, 세트, 선물의 차례
  return { key: best.key, vars: best.vars };
}

// ── 저장 고치기 ────────────────────────────────────────────────────────────────

const T_ID = /^T\d{2,3}$/;
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
export const freshSpon = () => ({ id: '', since: 0, got: false });
export const freshTeach = () => ({ on: '', n: {}, done: [], first: true });

/** 이 판이 모르는 수업의 센 수는 지우지 않는다 */
export function repairTeach(d) {
  if (!isObj(d)) return false;
  if (d.teach === undefined) { d.teach = freshTeach(); return false; }
  const o = isObj(d.teach) ? d.teach : {}, n = {};
  for (const [id, v] of Object.entries(isObj(o.n) ? o.n : {})) if (T_ID.test(id) && Number.isFinite(v) && v >= 0) n[id] = Math.min(9999, v);
  const done = Array.isArray(o.done) ? [...new Set(o.done.filter((id) => typeof id === 'string' && T_ID.test(id)))] : [];
  const next = { on: typeof o.on === 'string' && (T_ID.test(o.on) || o.on === '') && !done.includes(o.on) ? o.on : '', n, done, first: typeof o.first === 'boolean' ? o.first : !done.length };
  const bad = Object.keys(next).some((k) => !same(o[k], next[k]));
  d.teach = { ...o, ...next };
  return bad;
}

export function repairSpon(d) {
  if (!isObj(d)) return false;
  if (d.spon === undefined) { d.spon = freshSpon(); return false; }
  const o = isObj(d.spon) ? d.spon : {}, id = typeof o.id === 'string' && /^(boot_[a-z]{1,8})?$/.test(o.id) ? o.id : '';
  const next = { id, since: Number.isInteger(o.since) && o.since >= 0 ? o.since : 0, got: o.got === true || id !== '' };
  const bad = Object.keys(next).some((k) => !same(o[k], next[k]));
  d.spon = { ...o, ...next };
  return bad;
}

/** 윗리그의 초대장 { tier, from } | null */
export function repairCall(d) {
  if (!isObj(d)) return false;
  if (d.call === undefined) { d.call = null; return false; }
  const c = d.call;
  if (c === null || (isObj(c) && Number.isInteger(c.tier) && Boolean(CB.tiers[c.tier]) && Number.isInteger(c.from) && c.from >= 1)) return false;
  d.call = null;
  return true;
}

/** 메달의 상금을 준다 → { state, n 이번에 준 메달 수, coin }. records = { 연습 과제 id: { m: 메달 0 없음 … 3 금(ui/practice.js 의 medalOf), at: [동, 은, 금] 그 메달 이상을 마지막으로 딴 때(밀리초, 없으면 0) } }: ui/career.js 가 기록에서 만들어 넘긴다. 저장을 열 때와 연습장에서 돌아올 때 부른다 (S-20, TOP_SPEC 13.5). 메달이 오른 과제마다 그 차이를 한 번만 준다 */
export function settleMedals(state, records) {
  const T = state.train || {}, had = isObj(T.medal) ? T.medal : {}, from = T.from > 0 ? T.from : 0, pay = [SB.medal.bronze, SB.medal.silver, SB.medal.gold], medal = { ...had };
  let n = 0, coin = 0;
  for (const [id, r] of Object.entries(isObj(records) ? records : {})) {
    let top = isObj(r) && Number.isInteger(r.m) ? clamp(r.m, 0, 3) : 0;
    while (top && from > 0 && !(Array.isArray(r.at) && r.at[top - 1] > from)) top -= 1;      // 새 저장: 만든 뒤에 딴 메달만
    const was = Number.isInteger(had[id]) ? had[id] : 0;
    if (top <= was) continue;
    medal[id] = top;
    n += 1;
    for (let k = was; k < top; k++) coin += pay[k];
  }
  if (!n) return { state, n, coin };
  const s = clone(state);
  s.train.medal = medal;
  s.wallet.coin += coin;
  return { state: s, n, coin };
}
