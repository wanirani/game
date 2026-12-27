// src/gfx/fx/abilityfx.js — 도전 모드의 기술이 화면에 남기는 것: 기술마다 글자 하나 · 그림 하나 · 반응 하나 (docs/SHOP_SPEC.md 4.7). 담당 gfx-fx.
//# allFunctionsCalledOnLoad
//
// 사건 'ability' 만 듣는다. 무엇을 언제 내는지는 data/ability_show.js 의 표에 있고, 여기는 그리는 법이다.
//   글자   Screen2D.ono 의 한 칸. 뜬 동안(24틱) 다른 붓글씨는 뜨지 않는다 (feel.js flush 가 busy 를 본다)
//   그림   있는 묶음에만 얹는다: 공의 길과 같은 띠(flightpath.js) · 바람 줄(StreakPool) · 공중의 고리(RingPool) · 땅 자국(marks.js 의 아틀라스). 그리기 호출 · 셰이더 · 버퍼가 늘지 않는다
//   반응   맞은 쪽의 떨림과 밀려난 발의 먼지. 휘청 · 정지 · 느린 화면은 sim 이 이미 했다
//   화면   흔들림 · 툭 · 줌 · 진동은 feel.js 의 한 자리(P)에 합친다: 한 틱에 두 번 흔들지 않는다
// 세계 시간으로 흐른다. 프레임마다 만드는 객체는 없다.

import { BALANCE } from '../../data/index.js';
import { AB_SHOW, AB_WORD, abilityWord } from '../../data/ability_show.js';
import { abilityOf } from '../../data/abilities.js';
import { col } from './elements.js';
import { Trail } from './trails.js';

const TICK = 1 / BALANCE.tickRate;
const HEAD = 2.4, OVER = 0.8, BACK = 0.5, BACK_CH = 0.33;                // 글자의 자리: 머리 위(m) · 공중에서 맞힌 공보다 더 위(m) · 힘의 반대쪽으로 물림(m, 글자가 길수록 더: 내 선수의 화살표를 덮지 않는다)
const WIND = Object.freeze({ ticks: 30, sec: 0.5, w: 0.2, at: Object.freeze([[-0.26, 0.1], [0.26, 0.1], [0, 0.55]]) });      // 발 뒤의 바람 줄 셋 [옆, 높이]
const RING = Object.freeze({ grow: 5, out: 9, w: 0.32, seg: 14, arc: 0.72, spin: 0.21 });       // 발밑을 도는 두 획: 커지는 틱 · 사라지는 틱 · 폭 · 획의 길이(반 바퀴의 몫) · 도는 빠르기(rad/틱)
const FEET = Object.freeze({ ticks: 26, r0: 0.4, r1: 1.35, w: 0.3, seg: 28 });
const AIR = Object.freeze({ sec: 0.42, r0: 0.25, r1: 1.7 });
const LANE = Object.freeze({ w: 0.24, out: 10, max: 150 });
const GROUND = 0.035;
const INK = Object.freeze({ c: col('#14100C'), w: 1.8, a: 0.8 });         // 칠한 자국의 짙은 테: 폭의 배 · 진하기 (밝은 흙에서도 잔디에서도 꼴이 읽힌다)
const PAINT = { w: 0.2, px: 2.5, c1: null, c2: null, a: 1, solid: 1, edge: 0, pull: 0.07, flat: true };      // 자국 하나를 그릴 때마다 고쳐 쓴다
/** 번개의 꺾인 점 [옆, 앞] (길이 1). marks.js 의 자국과 같은 꼴이다 */
export const BOLT = Object.freeze([Object.freeze([0.16, 0]), Object.freeze([-0.2, 0.44]), Object.freeze([0.12, 0.5]), Object.freeze([-0.14, 1])]);
const BOLT_AT = Object.freeze({ len: 3.3, from: 0.7, w: 0.52, wide: Object.freeze([0.55, 1, 0.9, 0.05]), ticks: 22 });
const FAN = Object.freeze({ from: 0.95, len: 2.3, rays: 5, half: 0.78, ticks: 22, w: 0.32 });            // 미끄러진 발끝(from)에서 벌어진다: 누운 몸과 겹치지 않는다

export function createAbilityFx(fx, ctx, jitter) {
  const word = { on: false, text: '', color: '', frac: 0, x: 0, y: 0, z: 0 };
  const opts = { color: null, tier: 'A', rank: 9, frac: 0, life: AB_WORD.ticks * TICK, solo: true };
  const big = { on: false, S: null, x: 0, y: 0, z: 0, dx: 0, dz: 0 };       // 이 틱에 화면 전체로 낼 것
  const said = { by: -1, id: '', tick: -9999 };
  const shove = { dx: 0, dz: 0 };
  let until = -1;
  // 자국 하나씩: 새 기술이 앞의 것을 밀어낸다 (한 순간에 하나)
  const T = { kind: '', by: -1, t: 0, dur: 0, r: 1, x: 0, z: 0, ux: 0, uz: 1, c: null, live: false, trails: WIND.at.map(() => new Trail(44)) };

  const actorAt = (id, m) => { const a = ctx.chars && ctx.chars.actors && ctx.chars.actors[id]; return a && a.root ? a.root.position : m && m.players[id]; };

  /** 몸이 가는 쪽 (서 있으면 보는 쪽) → T.ux · T.uz */
  function heading(p) {
    const v = Math.hypot(p.vx || 0, p.vz || 0);
    if (v > 0.8) { T.ux = p.vx / v; T.uz = p.vz / v; } else { T.ux = Math.sin(p.yaw || 0); T.uz = Math.cos(p.yaw || 0); }
  }

  function trace(ev, S, A, p) {
    const kind = S.trace;
    if (kind === 'copy' || kind === 'ball') return;                            // 옅은 모습은 gfx/chars.js 가, 공의 자국은 flightpath.js 가 그린다
    const c = col(A.color);
    if (kind === 'air') {
      const b = fx.match && fx.match.ball, v = b ? Math.hypot(b.vx, b.vy, b.vz) : 0;
      fx.rings.emit(ev.x, b ? Math.max(0.6, b.y) : 1.9, ev.z, AIR.r0, AIR.r1, AIR.sec, c, 1.3, v > 1 ? b.vx / v : 0, v > 1 ? b.vy / v : 1, v > 1 ? b.vz / v : 0, true);
      return;
    }
    T.kind = kind; T.by = ev.by; T.t = 0; T.c = c; T.x = p.x; T.z = p.z; T.live = true;
    heading(p);
    T.dur = (kind === 'wind' ? WIND.ticks : kind === 'ring' ? (A.len || 26) + RING.out : kind === 'feet' ? FEET.ticks : kind === 'lane' ? LANE.max : BOLT_AT.ticks) * TICK;
    T.r = (A.ring || 1.5) * 0.9;
    if (kind === 'wind') for (const q of T.trails) { q.reset(); q.style(WIND.sec, WIND.w, c, c); }
    const M = fx.decals && fx.decals.impl;
    if (M && M.sign && (kind === 'bolt' || kind === 'fan')) { const f = kind === 'bolt' ? BOLT_AT.from : FAN.from; M.sign(kind, T.x + T.ux * f, T.z + T.uz * f, Math.atan2(T.ux, T.uz), kind === 'bolt' ? BOLT_AT.len : FAN.len); }
  }

  /** 사건 하나. quiet = 다시 보기: 자국만 남긴다 */
  function onEvent(ev, match, quiet) {
    const S = AB_SHOW[ev.id], A = abilityOf(ev.id), p = match && match.players ? match.players[ev.by] : null;
    if (!S || !A || !p) return;
    // 뺏는 기술의 자국은 뺏은 자리에, 나머지는 시작한 자리에
    const late = S.say === 'won';
    if (late ? (ev.stage === 'hit' || (ev.stage === 'end' && ev.ok && !(T.live && T.by === ev.by && T.kind === S.trace))) && !(said.id === ev.id && said.by === ev.by && match.tick - said.tick < AB_WORD.ticks) : ev.stage === 'start') trace(ev, S, A, p);
    if (ev.stage === 'end' && T.kind === 'lane' && T.by === ev.by && T.live) T.dur = Math.min(T.dur, T.t + LANE.out * TICK);
    if (quiet) return;
    const mine = match.teams[p.team].human >= 0 || !(match.teams[1 - p.team].human >= 0);
    if (ev.stage === 'hit' && ev.victim >= 0 && ev.grade !== 'plain' && S.react) {
      const v = match.players[ev.victim];
      if (v) { shove.dx = v.x - p.x; shove.dz = v.z - p.z; jitter(ev.victim, S.react, shove); }
      if (fx.wake) fx.wake.knock(ev.victim);
    }
    // 화면 전체: 슛 · 헤딩은 맞은 틱에, 나머지는 글자와 함께
    const W = abilityWord(ev, match), first = !(said.by === ev.by && said.id === ev.id && match.tick >= said.tick && match.tick - said.tick < AB_WORD.ticks * 2);
    if ((S.say === 'aim' || S.say === 'now') ? ev.stage === 'start' && mine : W && first) {
      const v = ev.victim >= 0 ? match.players[ev.victim] : null, b = match.ball;
      let dx = v ? v.x - p.x : b ? b.vx : 0, dz = v ? v.z - p.z : b ? b.vz : 0;
      const l = Math.hypot(dx, dz);
      dx = l > 1e-3 ? dx / l : 0; dz = l > 1e-3 ? dz / l : 0;
      big.on = true; big.S = S; big.x = p.x; big.y = 1; big.z = p.z; big.dx = dx; big.dz = dz;
    }
    if (!W || !first || !(ctx.ui && ctx.ui.hud)) return;
    said.by = ev.by; said.id = ev.id; said.tick = match.tick;
    const b = match.ball, to = S.say === 'done' && b && b.owner >= 0 ? match.players[b.owner] : null, q = to && to.team === p.team ? to : p;      // 이어진 패스의 글자는 받은 사람에게
    word.on = true; word.text = W.word; word.color = W.color; word.frac = ev.grade === 'good' ? AB_WORD.good : W.word.length < 3 ? AB_WORD.one : AB_WORD.size;
    const back = big.on ? (BACK + BACK_CH * W.word.length) * (word.frac / AB_WORD.size) : 0;
    word.x = q.x - big.dx * back; word.y = (q.y || 0) + HEAD + (S.trace === 'air' ? OVER : 0); word.z = q.z - big.dz * back;
  }

  /** feel.js flush 의 맨 앞: 이 틱의 화면 반응을 P 에 합치고 글자를 띄운다 */
  function flush(P) {
    if (big.on) {
      const S = big.S;
      big.on = false; big.S = null;
      if (!P.on) {
        P.on = true; P.cls = 'ability'; P.tier = 'B'; P.px = 0; P.sec = 0.18; P.x = big.x; P.y = big.y; P.z = big.z; P.defer = false;
        P.zoom = null; P.zoomDeg = 0; P.zoomOk = false; P.zoomHold = 0; P.ride = P.add = P.cine = P.free = false; P.kick = 0; P.kdx = big.dx; P.kdz = big.dz;
        P.flash = null; P.hap = 0; P.hapMine = true; P.hapStrong = false; P.ono = '';
      }
      P.px = Math.max(P.px, S.px || 0);
      P.kick = Math.max(P.kick, S.kick || 0);
      if (S.zoom && (!P.zoomOk || S.zoom[0] > 0)) { P.zoom = S.zoom; P.zoomDeg = S.zoom[0]; P.zoomOk = true; }
      if (S.hap && !(P.hap && TIER[P.tier] >= 2)) { P.hap = S.hap; P.hapCls = 'ability'; P.hapMine = true; P.tier = TIER[P.tier] >= 2 ? P.tier : 'A'; }
    }
    if (word.on) {
      word.on = false;
      opts.color = word.color; opts.frac = word.frac;
      fx.onomatopoeia(word.text, word, opts);
      until = fx.time + opts.life;
    }
    if (fx.time < until) P.ono = '';                                           // 한 순간에 글자는 하나
  }

  /** Fx.update 안, 띠와 고리를 올리기 앞 (ballfx.js draw 가 부른다): 시간을 보내고 바람 줄을 잇는다 */
  function draw(m, wtime, wdt) {
    if (!T.live) return;
    T.t += wdt;
    if (T.t >= T.dur) { T.live = false; T.kind = ''; return; }
    const at = actorAt(T.by, m);
    if (T.kind === 'wind') {
      const p = m.players[T.by], push = wdt > 0 && at && p;
      if (push) heading(p);
      for (let i = 0; i < 3; i++) {
        const q = T.trails[i], s = WIND.at[i][0], y = WIND.at[i][1];
        if (push && T.t < T.dur * 0.75) q.push(at.x + T.uz * s - T.ux * 0.3, y, at.z - T.ux * s - T.uz * 0.3, wtime);
        q.draw(fx.streak, fx._cam, wtime, NaN, NaN, NaN);
      }
    } else if (T.kind === 'ring' || T.kind === 'feet') {
      if (at) { T.x = at.x; T.z = at.z; }
    } else if (T.kind === 'lane') {
      const b = m.ball;
      if (b && T.dur === LANE.max * TICK && (b.mode !== 'free' || b.hidden)) T.dur = T.t + LANE.out * TICK;
      if (b && b.mode === 'free') { T.ux = fx.ballFx.bx; T.uz = fx.ballFx.bz; }
    }
  }

  /** 띠 R 의 점 k 를 자국의 자리에서 옆 s · 앞 f 미터에 놓는다 */
  function put(P, k, s, f, w, a) { P.x[k] = T.x + T.uz * s + T.ux * f; P.y[k] = GROUND; P.z[k] = T.z - T.ux * s + T.uz * f; P.w[k] = w; P.a[k] = a; P.m[k] = 0; }

  /** P 의 점 n 개를 테와 색 두 겹으로 */
  function stroke(R, n, w, a) {
    const o = PAINT;
    o.c1 = o.c2 = INK.c; o.w = w * INK.w; o.a = a * INK.a; o.pull = 0.06; R.strip(n, o);
    o.c1 = o.c2 = T.c; o.w = w; o.a = a; o.pull = 0.08; R.strip(n, o);
  }

  /**
   * 땅에 칠하는 자국. 빛을 더하면 밝은 흙바닥에서 하얗게 날아가므로, 바닥을 덮는 띠(flightpath.js 의 Ribbons)에 얹는다: 그리기 호출은 그대로다.
   * R = 띠 그리개, P = 그 점들. 공의 길을 그린 바로 뒤에 불린다
   */
  function paint(R, P) {
    if (!T.live) return;
    const u = T.t / T.dur, n = T.t / TICK, left = (T.dur - T.t) / TICK;
    if (T.kind === 'bolt') {
      const L = BOLT_AT.len, m = Math.min(BOLT.length, 2 + (n >> 1));             // 두 틱에 한 마디씩 뻗는다
      for (let i = 0; i < m; i++) put(P, i, BOLT[i][0] * L, BOLT_AT.from + BOLT[i][1] * L, BOLT_AT.wide[i], 1);
      stroke(R, m, BOLT_AT.w, 1 - u * u * u);
    } else if (T.kind === 'ring') {
      // 꼬리가 달린 두 획이 발밑을 돈다
      const r = T.r * Math.min(1, 0.4 + (0.6 * n) / RING.grow);
      for (let j = 0; j < 2; j++) {
        for (let i = 0; i < RING.seg; i++) { const v = i / (RING.seg - 1), a = n * RING.spin + (j + v * RING.arc) * Math.PI; put(P, i, Math.sin(a) * r, Math.cos(a) * r, 0.15 + 0.85 * v, 0.25 + 0.75 * v); }
        stroke(R, RING.seg, RING.w, Math.min(1, left / RING.out));
      }
    } else if (T.kind === 'feet') {
      const r = FEET.r0 + (FEET.r1 - FEET.r0) * (1 - (1 - u) * (1 - u));
      for (let i = 0; i <= FEET.seg; i++) { const a = (i / FEET.seg) * Math.PI * 2; put(P, i, Math.sin(a) * r, Math.cos(a) * r, 1, 1); }
      stroke(R, FEET.seg + 1, FEET.w * (1 - 0.6 * u), 1 - u * u);
    } else if (T.kind === 'fan') {
      const L = FAN.len * Math.min(1, 0.45 + u * 3);
      for (let i = 0; i < FAN.rays; i++) {
        const a = FAN.half * ((i / (FAN.rays - 1)) * 2 - 1), s = Math.sin(a), q = Math.cos(a), l = L * (i % 2 ? 0.78 : 1);
        put(P, 0, s * 0.3, FAN.from + q * 0.3, 0.35, 1); put(P, 1, s * l * 0.7, FAN.from + q * l * 0.7, 1, 1); put(P, 2, s * l, FAN.from + q * l, 0.1, 1);
        stroke(R, 3, FAN.w, 1 - u * u);
      }
    } else if (T.kind === 'lane' && n > 1) {
      P.x[0] = T.x; P.z[0] = T.z; P.x[1] = T.ux; P.z[1] = T.uz;
      P.y[0] = P.y[1] = GROUND; P.w[0] = 0.6; P.w[1] = 1; P.a[0] = P.a[1] = 1; P.m[0] = P.m[1] = 0;
      stroke(R, 2, LANE.w, T.dur < LANE.max * TICK ? Math.min(1, left / LANE.out) : 1);
    }
  }

  return {
    onEvent, flush, draw, paint,
    /** 골이 났다: '골!!' 이 설 자리를 비운다 */
    hush() { word.on = false; if (fx.time < until) { until = -1; if (fx.screen.hushSolo) fx.screen.hushSolo(); } },
    /** 기술의 글자가 떠 있는가 */
    get busy() { return fx.time < until; },
    /** 마지막으로 글자를 띄운 때 { by, id, tick } */
    said,
    /** 지금 남아 있는 자국의 이름 (검사 도구) */
    get trace() { return T.live ? T.kind : ''; },
    reset() { word.on = big.on = false; big.S = null; T.live = false; T.kind = ''; until = -1; said.by = -1; said.id = ''; said.tick = -9999; for (const q of T.trails) q.reset(); },
  };
}

const TIER = Object.freeze({ C: 0, B: 1, A: 2, S: 3 });
