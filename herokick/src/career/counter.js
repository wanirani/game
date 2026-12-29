// src/career/counter.js — 경기 미션을 세는 곳 (CAREER_SPEC 6.5). 담당 career.
//# allFunctionsCalledOnLoad
// 자세한 말: docs/career/WHY.md 4

import { MISSION_RULE as R } from '../data/career/missions.js';
import { SHIP } from '../data/career/loop.js';

const TICKS = 60;
const FIELD = ['sh', 'sh.on', 'sh.air', 'sh.head', 'sh.perf', 'sh.curl', 'sh.far', 'sh.one', 'sh.low',
  'g', 'g.air', 'g.head', 'g.perf', 'g.curl', 'g.far', 'g.one', 'g.h1', 'g.h2', 'g.first', 'g.answer', 'g.late',
  'a', 'a.cross', 'a.thr', 'a.h1', 'p', 'p.try', 'p.thr', 'p.cross', 'p.long', 'p.one', 'p.key', 'p.run', 'p.h1', 'p.onetwo',
  'st', 'st.cut', 'st.slide', 'st.barge', 'st.strike', 'st.high', 'st.h1', 'st.h2', 'st.star', 'st.goal', 'st.out', 'kd', 'kd.h1', 'beat', 'beat.spin', 'dodge', 'head', 'cap', 'block', 'combo',
  'sv', 'sv.catch', 'sv.h1', 'sv.h2', 'sv.super', 'ball', 'line', 'sv.lone', 'sv.twice', 'g.re', 'near', 'near.over', 'near.tap', 'near.press', 'near.far', 'near.late'];
const TEAM = ['t.g', 't.g.h1', 't.g.h2', 't.g.first', 't.g.answer', 't.g.late', 't.g.air', 't.g.pass', 't.men', 't.a', 't.sh', 't.p', 't.run', 't.st', 't.kd', 't.cap', 't.lead1', 't.behind', 't.poss', 't.best', 't.st.star', 't.line', 't.g.re', 't.g.last', 't.g.last.h1',
  'o.g', 'o.g.h1', 'o.g.h2', 'o.g.late', 'o.sh', 'o.sh.h1', 'o.sh.on', 'o.star.sh', 'o.star.g', 'o.g.re', 'o.g.last', 'o.g.last.h1'];
const HAND = SHIP.gk ? ['sv.fine', 'sv.out', 'sv.start'] : [];          // 골키퍼의 손 (GROW_SPEC 5.8): 딱 맞는 때에 던진 몸 · 나가서 덮침 · 내 손에서 시작된 골. sim 의 human_gk.js 가 센다
export const KEYS = Object.freeze([...FIELD, ...TEAM, ...HAND]);

export function newCounter({ slot, half, star = -1 }) {
  const n = {};
  for (const k of KEYS) n[k] = 0;
  return { slot, half, star, tick: -1, n, shot: null, pass: null, last: null, chain: 0, mine: 0, men: 0, period: 1, base: 0, clock: 0, down: -1, stole: -1, out: false, kind: '', shots: 0, seen: 0, ab: {}, sp: 0, spBy: { shot: 0, dribble: 0, defense: 0, save: 0 } };
}

/** 경기 시계(초)로 지금: 앞 반의 길이까지 더한다. 멈춘 시계는 세지 않는다 */
const now = (c) => c.base + c.clock;
const add = (c, k, on = true) => { if (on) c.n[k] += 1; };
const top = (c, k, v) => { if (v > c.n[k]) c.n[k] = v; };

export function feed(c, match) {
  if (match.tick === c.tick) return;
  c.tick = match.tick;
  if (match.period !== c.period) { c.base += c.clock; c.period = match.period; }
  c.clock = match.clock.ticks;
  for (const e of match.events) { const f = ON[e.type]; if (f) f(c, e, match); }
  if (match.ball.shot === null) c.shot = null;                          // 막혔거나 굴러가다 선 공은 더는 그 슛이 아니다 (sim 의 골 기록과 같은 규칙)
  if (SHIP.gk && match.core && match.core.gkh) { const h = match.core.gkh.n; c.n['sv.fine'] = h.fine; c.n['sv.out'] = h.out; c.n['sv.start'] = h.start; }
  const me = match.players[c.slot];
  if (match.phase === 'play' && me.hasBall) c.n.ball += 1;
  // 슛의 수는 sim 의 기록 그대로다: 필살 슛 … (WHY amga)
  const extra = me.rec.shots - c.shots - c.seen;
  if (extra > 0) c.n['sh.on'] += extra;
  c.shots = me.rec.shots; c.seen = 0; c.n.sh = c.shots;
  c.n['t.sh'] = match.teams[0].stats.shots; c.n['o.sh'] = match.teams[1].stats.shots; c.n['o.sh.on'] = match.teams[1].stats.onTarget;
  if (c.period === 1) c.n['o.sh.h1'] = c.n['o.sh'];
  if (c.star >= 0) c.n['o.star.sh'] = match.players[c.star].rec.shots;
  c.n['p.try'] = me.rec.passes;                                           // 이어지지 않은 것까지 찬 패스 (시험판 6 까지의 미션이 세던 수)
  const a = match.teams[0].stats.possessionTicks, b = match.teams[1].stats.possessionTicks;
  c.n['t.poss'] = a + b ? Math.floor((100 * a) / (a + b)) : 0;
}

const ON = {
  shot(c, e, m) {
    const me = e.by === c.slot, ours = e.team === 0;
    const air = e.kind !== 'normal';
    const x = { by: e.by, air, head: e.kind === 'header' || e.kind === 'diving', perf: e.grade === 'perfect', curl: e.style === 'curl', low: e.style === 'low', far: e.dist >= R.far, one: air || m.core.kickOne === true, on: false, cross: false };
    c.shot = x;
    if (me) {
      c.seen += 1;
      add(c, 'sh.air', x.air); add(c, 'sh.head', x.head); add(c, 'sh.perf', x.perf); add(c, 'sh.curl', x.curl); add(c, 'sh.far', x.far); add(c, 'sh.one', x.one); add(c, 'sh.low', x.low);
      if (e.onTarget) onTarget(c);
    }
    const p = c.pass;                                                   // 크로스를 받지 않고 바로 슛으로 이었다
    if (ours && !me && p && p.by === c.slot) { met(c, p, false); add(c, 'p.key'); x.cross = p.kind === 'cross'; } else if (ours && !me && c.last && c.last.by === c.slot && c.last.to === e.by) add(c, 'p.key');
    c.pass = null; c.last = null;
  },
  nearMiss: near, ballPost: near,
  lineClear(c, e) { if (e.team === 0) { c.n['t.line'] += 1; add(c, 'line', e.by === c.slot); } },
  curve(c, e) { if (c.shot && c.shot.by === e.by && !c.shot.curl) { c.shot.curl = true; add(c, 'sh.curl', e.by === c.slot); } },
  save(c, e) {
    if (e.by === c.slot && c.shot && c.shot.by === c.slot) onTarget(c);
    if (e.gk !== c.slot) return;
    c.n.sv += 1;
    add(c, 'sv.catch', e.kind === 'catch' || e.kind === 'smother'); add(c, c.period === 1 ? 'sv.h1' : 'sv.h2', c.period < 3); add(c, 'sv.super', e.super === true);
    add(c, 'sv.lone', e.lone === true); add(c, 'sv.twice', e.twice === true);
  },
  pass(c, e) { c.pass = { by: e.by, kind: e.kind, one: e.oneTouch === true, team: e.by < 5 ? 0 : 1 }; },
  passDone(c, e) {
    const ours = e.by < 5;
    if (!ours) return;
    c.n['t.p'] += 1; c.chain += 1; top(c, 't.run', c.chain);
    c.last = { by: e.by, to: e.to };
    if (e.by === c.slot) { c.mine += 1; top(c, 'p.run', c.mine); met(c, { kind: e.kind, one: e.oneTouch, long: e.long }, true); }
  },
  oneTwo(c, e) { add(c, 'p.onetwo', e.a === c.slot || e.b === c.slot); },
  possession(c, e) {
    c.pass = null;
    if (e.team !== 0 || e.how === 'kickoff') { c.chain = 0; c.mine = 0; }
    if (e.team !== 0 || !c.last || c.last.to !== e.player) c.last = null;
    if (e.team !== 0) { c.stole = -1; c.out = false; }
  },
  ballBody(c, e) {
    if (e.block && e.victim === c.slot && e.by >= 5) c.n.block += 1;
    if (e.victim >= 5) c.pass = null;
  },
  steal(c, e) {
    if (e.by < 5) { c.n['t.st'] += 1; add(c, 't.st.star', c.star >= 0 && e.from === c.star); }
    if (e.by !== c.slot) return;
    c.n.st += 1; c.stole = now(c); c.out = true;
    add(c, 'st.cut', e.how === 'intercept'); add(c, 'st.slide', e.how === 'slide'); add(c, 'st.barge', e.how === 'barge'); add(c, 'st.strike', e.how === 'strike' || e.how === 'poke' || e.how === 'contest' || e.how === 'counter');
    add(c, 'st.high', e.x > 0); add(c, c.period === 1 ? 'st.h1' : 'st.h2', c.period < 3); add(c, 'st.star', c.star >= 0 && e.from === c.star);
  },
  knockdown(c, e, m) {
    if (e.by < 0 || e.by > 4 || e.victim < 5) return;
    const cap = capped(m, e.victim);
    c.n['t.kd'] += 1; add(c, 't.cap', cap);
    if (e.by !== c.slot) return;
    add(c, 'cap', cap);
    if (e.cause !== 'special') { c.n.kd += 1; add(c, 'kd.h1', c.period === 1); }
  },
  beat(c, e) { if (e.by !== c.slot) return; c.n.beat += 1; add(c, 'beat.spin', e.how === 'spin' || e.how === 'dodge'); },
  kick(c, e) { add(c, 'head', e.by === c.slot && e.foot === 'head'); },
  ability(c, e) { if (e.stage === 'end' && e.ok && e.hum && e.by < 5) c.ab[e.id] = (c.ab[e.id] || 0) + 1; },
  specialResult(c, e) { if (e.by === c.slot) { c.sp += 1; if (c.spBy[e.kind] !== undefined) c.spBy[e.kind] += 1; } },                // 필살기 하나에 정확히 한 번 나는 사건이다
  perfectDodge(c, e) { add(c, 'dodge', e.by === c.slot); },
  combo(c, e) { if (e.by === c.slot) top(c, 'combo', e.count); },
  goal(c, e, m) {
    const at = now(c), h1 = c.period === 1, reg = c.period < 3, left = m.clock.limit - m.clock.ticks, late = c.period === 2 && left <= R.late * TICKS, last = reg && left <= 0;
    const log = m.core.goals[m.core.goals.length - 1];
    if (e.team === 0) {
      const n = c.n, first = m.score[0] + m.score[1] === 1, answer = c.down >= 0 && at - c.down <= R.answer * TICKS;
      n['t.g'] += 1; add(c, h1 ? 't.g.h1' : 't.g.h2', reg); add(c, 't.g.first', first); add(c, 't.g.answer', answer); add(c, 't.g.late', late); add(c, 't.g.last', last); add(c, 't.g.last.h1', last && h1); add(c, 't.g.re', !!e.rebound);
      add(c, 't.g.pass', !e.own && c.chain >= R.chain); add(c, 't.a', e.assist >= 0);
      const air = log.kind === 'header' || log.kind === 'volley';
      add(c, 't.g.air', air);
      if (!e.own && e.scorer >= 0 && e.scorer < 5) { if (!((c.men >> e.scorer) & 1)) { c.men |= 1 << e.scorer; n['t.men'] += 1; } }
      if (!e.own && e.scorer === c.slot) {
        const s = c.shot && c.shot.by === c.slot ? c.shot : null;
        if (s) onTarget(c);                                               // 슛 기록 없이 밀어 넣은 골은 feed 가 유효 슛 하나로 센다
        n.g += 1; add(c, 'g.air', air); add(c, 'g.head', log.kind === 'header'); add(c, 'g.one', log.kind !== 'normal' && log.kind !== 'special');
        if (s) { add(c, 'g.perf', s.perf); add(c, 'g.curl', s.curl); add(c, 'g.far', s.far); }
        add(c, h1 ? 'g.h1' : 'g.h2', reg); add(c, 'g.first', first); add(c, 'g.answer', answer); add(c, 'g.late', late); add(c, 'g.re', !!e.rebound);
      }
      if (e.assist === c.slot) { n.a += 1; add(c, 'a.cross', c.kind === 'cross'); add(c, 'a.thr', c.kind === 'through'); add(c, 'a.h1', h1); } else if (!e.own && c.shot && c.shot.cross && c.shot.by === e.scorer) n['a.cross'] += 1;      // 크로스를 바로 머리나 발에 댄 골은 sim 의 도움에 들지 않지만 내 크로스가 만든 골이다
      add(c, 'st.goal', c.stole >= 0 && at - c.stole <= R.quick * TICKS);
      c.down = -1;
    } else {
      c.n['o.g'] += 1; add(c, h1 ? 'o.g.h1' : 'o.g.h2', reg); add(c, 'o.g.late', late); add(c, 'o.g.last', last); add(c, 'o.g.last.h1', last && h1); add(c, 'o.g.re', !!e.rebound); add(c, 'o.star.g', !e.own && e.scorer >= 0 && e.scorer === c.star);
      c.down = at;
    }
    const d = m.score[0] - m.score[1];
    if (d < 0) c.n['t.behind'] = 1;
    top(c, 't.best', d);
    c.chain = 0; c.mine = 0; c.pass = null; c.last = null; c.stole = -1; c.out = false;
  },
  phase(c, e, m) {
    if (e.phase === 'halftime') c.n['t.lead1'] = Math.sign(m.score[0] - m.score[1]);
    if (e.phase !== 'play') { c.pass = null; c.last = null; c.chain = 0; c.mine = 0; c.stole = -1; c.out = false; }
  },
};

/** 사람이 찬 슛이 까닭 있게 밀려났다 (nearMiss · ballPost 의 why. 한 슛에 하나만 온다) */
function near(c, e) { if (e.why && e.mine === true) { c.n.near += 1; add(c, 'near.' + e.why); } }

/** 상대 id 가 모자를 쓰고 나왔는가 (선수 정의의 gear.hd) */
function capped(m, id) {
  const s = m.cfg.away.slots[id - 5], g = s && s.def && s.def.gear;
  return !!(g && g.hd);
}

/** 내 패스가 이어졌다. held = 동료가 공을 잡았다 */
function met(c, p, held) {
  const n = c.n;
  if (held) { n.p += 1; add(c, 'p.h1', c.period === 1); add(c, 'p.one', p.one === true); add(c, 'p.long', p.long === true); }
  add(c, 'p.thr', p.kind === 'through'); add(c, 'p.cross', p.kind === 'cross');
  c.kind = p.kind;
  if (c.out) { n['st.out'] += 1; c.out = false; }                          // 내가 뺏은 공이 우리 것인 채로 내 패스까지 갔다
}
function onTarget(c) { if (c.shot && !c.shot.on) { c.shot.on = true; c.n['sh.on'] += 1; } }

export const countsAt = (c) => ({ ...c.n });
export const abAt = (c) => ({ ...c.ab });
export const spAt = (c) => c.sp;
export const spByAt = (c) => ({ ...c.spBy });
export const liveOf = (c, k) => (k === 't.run' ? c.chain : k === 'p.run' ? c.mine : null);

/** 센 것이 없는 요약: 기록과 골 목록에서 아는 것만 채운다 (결과 모델의 봇, 시험의 가짜 요약) */
export function countsFrom(summary, slot) {
  const n = {};
  for (const k of KEYS) n[k] = 0;
  const rec = ((summary.players || []).find((p) => p.id === slot) || {}).rec || {};
  Object.assign(n, { sh: rec.shots | 0, g: rec.goals | 0, a: rec.assists | 0, p: rec.passes | 0, 'p.try': rec.passes | 0, st: rec.steals | 0, kd: rec.knockdowns | 0, sv: rec.saves | 0, dodge: rec.perfectDodges | 0 });
  n['t.g'] = summary.score[0]; n['o.g'] = summary.score[1];
  if (summary.teams) { n['t.sh'] = summary.teams[0].shots | 0; n['o.sh'] = summary.teams[1].shots | 0; }
  for (const g of summary.goals || []) {
    const air = g.kind === 'header' || g.kind === 'volley', reg = !(g.half > 2);
    if (g.team === 0) {
      add({ n }, g.half === 1 ? 't.g.h1' : 't.g.h2', reg); add({ n }, 't.g.air', air);
      if (g.by === slot) { add({ n }, 'g.air', air); add({ n }, 'g.head', g.kind === 'header'); add({ n }, 'g.one', g.kind !== 'normal' && g.kind !== 'special'); add({ n }, g.half === 1 ? 'g.h1' : 'g.h2', reg); }
    } else add({ n }, g.half === 1 ? 'o.g.h1' : 'o.g.h2', reg);
  }
  return n;
}
