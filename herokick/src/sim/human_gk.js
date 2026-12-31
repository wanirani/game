// src/sim/human_gk.js — 골키퍼를 내 손으로 (GROW_SPEC 5장). 담당 라.
//# allFunctionsCalledOnLoad
//
//   keeperTurn(match, team)   step.js 가 틱마다 routeInputs 바로 뒤에 한 번 부른다 (멈춘 틱에도). 언제 골키퍼를 넘겨받고 언제 돌려주는가 (5.2), 예고와 고리와 짧은 느림 (5.5)
//   driveKeeper(match, p)     ai/index.js 가 thinkGK 바로 뒤에 부른다: 조종 중인 골키퍼 p 의 cmd 에 사람의 손을 덮어쓴다 (5.3 · 5.4). → 이 틱에 손이 움직였는가
//   eatHeld · keeperHand      input.js 가 부른다: 넘어온 틱에 누르고 있던 단추를 뗄 때까지 삼키고, 골키퍼를 쥔 동안의 스틱과 단추를 적어 둔다
//   handThrown · handSaved    keeper.js 가 부른다: 던진 공이 손을 떠났다 · 등급이 붙은 손으로 막았다
//
// match.core.mineGK 가 참인 경기(options.keeper: 골키퍼 커리어와 종목 d_save)에서만 일한다. 그 밖의 경기에는 이 열쇠도 없고 한 틱도 달라지지 않는다.
// 손을 대지 않으면 지금의 AI 가 막는다: thinkGK 는 늘 먼저 돌고, 스틱은 자리만 옮긴다. AI 가 스스로 몸을 던지기로 한 틱은 스틱을 밀고 있어도 그대로 던진다.
// 연습(d_save)에서는 처음부터 끝까지 골키퍼를 쥔다.
//
// 화면에 알리는 칸 match.core.gate (match.js 가 만든다. sim 의 규칙은 이 칸을 읽지 않는다, 5.5):
//   turn 골키퍼로 넘어온 횟수 (늘어난 틱에 'duel' 소리, 첫 세 번은 banner.gk.turn)     warn 슛을 모으는 상대의 번호 (-1 없음) · warnK 모은 만큼 0 … 1 (머리 위의 붉은 느낌표)
//   ring 1 이면 (x, y, z) 가 골문의 닿을 자리 · k 는 1 에서 0 으로: 0 이 몸을 던질 가장 좋은 때 (닫히는 고리)     say 마지막 손의 말 'perfect' | 'early' | 'late' | 'start' (banner.gk.*) · sayAt 그 틱
// 손의 기록 match.core.gkh (여기서 만든다. 수 · 글 · 불린뿐): on 쥐고 있나 · why 까닭 · n 센 것 { dive 던짐 · fine 딱 맞은 때 · start 내 손에서 시작된 골 · out 나가서 덮침 } (career/counter.js 가 읽는다)
// 난수는 새로 뽑지 않는다.

import { BALANCE } from '../data/index.js';
import { clamp, hyp2 } from '../core/math.js';
import { requestSlow, SLOW_TAG } from './time.js';
import { predictPath } from './physics.js';
import { standing } from './drama.js';
import { shotOnGoal } from './keeper.js';
import { switchControl, clearPlayerInput, BITS } from './input.js';
import { claimRank, modeOf } from './switching.js';

const GK = BALANCE.gk;
const F = BALANCE.field;
const PL = BALANCE.player;
const IN = BALANCE.input;
const L = F.halfLength;

// 5장의 숫자 (모두 제안)
export const HAND = Object.freeze({
  charge: 20, lone: 14, loneOut: 16, lane: 1.6,      // 넘겨받는 거리 (m): 모으는 상대 · 1대1 (놓아 주는 거리) · 1대1 을 막는 길의 너비
  mine: 3,                                           // 내 동료가 그 상대의 이 거리 안에 있으면 빼앗지 않는다 (m)
  after: 30, quiet: 45, stick: 12, swallow: 10,      // 슛이 끝나고 돌아오기까지 · 돌아온 뒤 슛만 다시 받는 동안 · 스틱을 버리는 동안 · 잡은 뒤 던지기 단추를 버리는 동안 (틱)
  grade: [4, 9, 15], lead: 2, minBody: 6,            // 완벽 · 좋음 · 아슬아슬 (틱). 가장 좋은 때 = 공이 닿는 틱 - 몸이 가는 틱 - lead
  reach: { perfect: 1.15, good: 1.07, ok: 1, miss: 1 }, catchUp: 1.2, softBall: 0.6,        // softBall: 아슬아슬해도 이만큼 느린 공은 안는다 (잡을 수 있는 빠르기의 몫)
  ringFrom: 4, look: 6, tilt: 0.38, near: 0.6,       // 고리가 뜨는 틱 · 닿을 자리를 다시 셈하는 틱 · 옆으로 기운 스틱 · 이 안의 공에는 반대쪽이 없다 (m)
  slowDist: 16, slow: 0.5, slowTicks: 16, slowGap: 300,
  out: 9, start: 600, quick: 60, last: 1200, aimCos: 0.5,                                      // 나가는 끝 (골라인에서 m) · 공격의 시작으로 치는 틱 · 빠른 역습 (틱) · 마지막 20초 (틱) · 스틱이 가리키는 동료 (60° 안)
  full: 34, toss: 24, guess: 1.9,          // 다 모은 막대 · 연습에서 공을 받고 차기까지 (틱) · 반대쪽이나 미리 던지는 거리 (m)
});

const SOG = { by: -1, t: 0, z: 0, y: 0, speed: 0 };
const RISK = { why: '', by: -1 };
const PATH = [];

const dirOf = (team) => (team === 0 ? 1 : -1);

/** 이 경기의 골키퍼를 사람이 넘겨받는가. */
export const mineGK = (match) => match.core.mineGK === true;

/** 손의 기록 (첫 틱에 한 번 만든다). */
export function handOf(match) {
  const c = match.core;
  return c.gkh || (c.gkh = {
    on: false, why: '', by: -1, risk: '', back: -1, quiet: -9999, left: '', wait: -9999, eat: 0,
    mx: 0, mz: 0, a: false, b: 0,                                                                  // 스틱 · 나가기를 누르고 있나 · 몸 던지기의 선입력 (틱)
    sh: -1, eta: 0, z: 0, y: 0, need: 0, span: 1, tick: -1, age: 0, gx: 0, gy: 0, gz: 0,           // 보고 있는 슛: 찬 틱 · 닿기까지 · 닿을 자리 · 몸에 드는 틱 …
    slowT: -9999, gr: '', off: 0, wrong: false, grAt: -9999, to: -1, thr: -9999, had: -1, hadAt: 0, score: -1,
    n: { dive: 0, fine: 0, start: 0, out: 0 },
  });
}

// ── 누가 위험한가 (5.2) ─────────────────────────────────────────────────────────

/** 슛을 모으거나 차는 중인가. 칩슛은 킥의 이름이 다르고 act.done 이 처음부터 서 있다 (shoot.startShotKick) */
function shooting(o) {
  if (o.state === 'charge') return o.sub === 'shot' || o.sub === 'special';
  if (o.state !== 'kick' || !o.act) return false;
  return o.sub === 'chip' ? o.act.fired === false : (o.sub === 'shot' || o.sub === 'special') && !o.act.done;
}

/** 공 가진 상대 c 와 골문 사이에 우리 필드 동료가 없는가. 옆 lane m 까지 막아선 것으로 본다 */
function alone(match, team, c) {
  const gx = -L * dirOf(team);
  const dx = gx - c.x; const dz = -c.z; const d = hyp2(dx, dz) || 1e-6;
  for (let i = team * 5 + 1; i < team * 5 + 5; i++) { const q = match.players[i];
    if (!standing(q)) continue;
    const qx = q.x - c.x; const qz = q.z - c.z;
    const along = (qx * dx + qz * dz) / d;
    if (along >= 0 && along <= d && Math.abs(qx * dz - qz * dx) / d < HAND.lane) return false;
  }
  return true;
}

/** RISK 에 지금의 까닭: hold 골키퍼가 공을 듦 · shot 슛이 골문으로 옴 · charge 모으는 상대 · one 1대1 · '' */
function riskOf(match, team, gk, h) {
  const b = match.ball; const gx = -L * dirOf(team);
  RISK.why = ''; RISK.by = -1;
  if (gk.hasBall && b.mode === 'held') { RISK.why = 'hold'; return; }
  if (b.mode === 'special') { if (b.sp && b.sp.by >= 0 && match.players[b.sp.by].team !== team) { RISK.why = 'shot'; RISK.by = b.sp.by; } return; }
  const s = b.shot;
  if (b.mode === 'free' && s && s.team !== team) {                             // 쥐고 있던 상대가 찬 슛은 빗나가도 골문 쪽으로 가는 동안 지켜본다
    if ((b.vx * dirOf(team) < -2 && (h.sh === s.tick || (h.why === 'charge' && h.by === s.by))) || shotOnGoal(match, team, SOG, true)) { RISK.why = 'shot'; RISK.by = s.by; return; }
  }
  if (b.mode !== 'owned' || b.owner < 0) return;
  const c = match.players[b.owner];
  if (c.team === team) return;
  const d = hyp2(c.x - gx, c.z);
  if (shooting(c) && d <= HAND.charge) { RISK.why = 'charge'; RISK.by = c.id; return; }
  if (!c.isGK && d <= (h.why === 'one' ? HAND.loneOut : HAND.lone) && alone(match, team, c)) { RISK.why = 'one'; RISK.by = c.id; }
}

const FIGHT = { slide: 1, barge: 1, strike: 1 };

/** 지금 잡고 있는 동료가 뺏으려는 참인가: 그러면 슛이 발을 떠날 때까지 넘기지 않는다 */
function busyMate(match, T, by) {
  const q = T.ctrl >= 0 ? match.players[T.ctrl] : null;
  if (!q) return false;
  if (FIGHT[q.state]) return true;
  const c = by >= 0 ? match.players[by] : null;
  return !!c && hyp2(q.x - c.x, q.z - c.z) < HAND.mine;
}

// ── 넘겨받기와 돌려주기 (5.2) ────────────────────────────────────────────────────

const RANK = [];
const heldBits = (match, team) => match.core.hprev[match.teams[team].human];

/** 골키퍼를 쥔 첫 틱: 누르고 있던 단추는 뗄 때까지, 스틱은 한 번 놓거나 stick 틱이 지날 때까지 버린다 */
function taken(match, team, gk, h, g) {
  clearPlayerInput(match, gk);
  h.on = true; h.back = -1; h.left = '';
  h.eat = heldBits(match, team); h.wait = match.simTick + HAND.stick;
  h.mx = 0; h.mz = 0; h.a = false; h.b = 0; h.to = -1;
  g.turn += 1;
}

function letGo(match, h) {
  h.on = false; h.why = ''; h.back = -1; h.quiet = match.simTick + HAND.quiet; h.to = -1;
  h.mx = 0; h.mz = 0; h.a = false; h.b = 0;
}

/** 동료에게 돌려준다. id 가 없으면 공에 가장 먼저 닿는 동료 */
function giveBack(match, team, h, id, why) {
  const to = id >= 0 && match.players[id].state !== 'out' ? id : claimRank(match, team, RANK) ? RANK[0].id : -1;
  if (to < 0) return;
  h.eat = heldBits(match, team);
  if (switchControl(match, team, to, true, why)) letGo(match, h);
}

function watchScore(match, team, h, g) {
  const sum = match.score[team] * 100 + match.score[1 - team];
  if (h.score < 0) h.score = sum;
  if (sum === h.score) return;
  const ours = match.score[team] * 100 > h.score - (h.score % 100);
  h.score = sum;
  if (ours) { if (match.simTick - h.thr <= HAND.start) { h.n.start += 1; g.say = 'start'; g.sayAt = match.tick; } }
  else if (h.gr && h.gr !== 'perfect' && !h.wrong && match.simTick - h.grAt <= 90) { g.say = h.off < 0 ? 'early' : 'late'; g.sayAt = match.tick; }
  h.thr = -9999;
}

export function keeperTurn(match, team) {
  if (!mineGK(match) || match.teams[team].human < 0) return;
  const h = handOf(match); const g = match.core.gate; const T = match.teams[team];
  const gk = match.players[team * 5]; const now = match.simTick;
  watchScore(match, team, h, g);
  if (match.phase !== 'play' || gk.state === 'out') { if (h.on) letGo(match, h); h.sh = -1; h.risk = ''; g.ring = 0; g.warn = -1; g.warnK = 0; return; }
  const b = match.ball; const own = b.owner >= 0 ? match.players[b.owner] : null;
  if (own && own.team !== team) h.thr = -9999;                                 // 공격이 끊겼다
  if (b.owner !== h.had) { h.had = b.owner; h.hadAt = now; }
  const always = match.cfg.mode === 'practice';                                // 종목 d_save: 끝까지 골키퍼
  const manual = modeOf(match) === 'manual' && !always;
  riskOf(match, team, gk, h);
  h.risk = RISK.why;
  // 손으로 바꿨다: 놓았으면 그 위험이 끝날 때까지 저절로 되돌리지 않고, 골키퍼를 골랐으면 여기서 쥔다
  if (h.on && T.ctrl !== gk.id) { const why = h.why; letGo(match, h); if (T.swAt === now) h.left = why; }
  else if (!h.on && T.ctrl === gk.id) { taken(match, team, gk, h, g); h.why = 'button'; }
  if (h.left && (RISK.why === '' || (RISK.why === 'hold' && h.left !== 'hold'))) h.left = '';
  if (!match.cine) {
    const why = RISK.why;
    if (!h.on) {
      const again = now < h.quiet && why !== 'shot' && why !== 'hold';
      if (always || (why && !manual && !h.left && !again && !((why === 'charge' || why === 'one') && busyMate(match, T, RISK.by)))) {
        if (T.ctrl === gk.id || switchControl(match, team, gk.id, true, 'defence')) { taken(match, team, gk, h, g); h.why = why; h.by = RISK.by; }
      }
    } else if (h.to >= 0) {                                                    // 던진 공이 손을 떠났다: 받는 동료를 그대로 이어 잡는다
      const to = h.to; h.to = -1;
      if (!manual && !always) { giveBack(match, team, h, to, 'pass'); T.swHoldUntil = now + 60; T.swCd = Math.max(T.swCd, 30); }
    } else if (why) { h.why = why; h.by = RISK.by; h.back = -1; }
    else if (!always && !manual && !gk.hasBall) {
      if (h.why === 'button') { if (b.x * dirOf(team) > 0) giveBack(match, team, h, -1, 'defence'); }       // 단추로 고른 골키퍼는 공이 하프라인을 넘어가면 놓는다
      else if (h.why === 'shot') { if (h.back < 0) h.back = now + HAND.after; else if (now >= h.back) giveBack(match, team, h, -1, 'defence'); }
      else giveBack(match, team, h, -1, 'defence');
    }
  }
  watchShooter(match, team, h, g, always);
  watchShot(match, team, gk, h, g);
}

// ── 공이 오는 것을 보기 (5.5) ───────────────────────────────────────────────────

/** 느낌표: 골문 앞에서 슛을 모으는 상대. 연습에서는 공을 받은 상대가 곧 찬다 */
function watchShooter(match, team, h, g, always) {
  const c = match.ball.mode === 'owned' && match.ball.owner >= 0 ? match.players[match.ball.owner] : null;
  let k = 0;
  if (c && c.team !== team) {
    if (shooting(c)) { if (always || hyp2(c.x + L * dirOf(team), c.z) <= HAND.charge) k = c.state === 'kick' ? 1 : clamp(c.stateTick / HAND.full, 0.05, 1); }
    else if (always && !c.isGK) k = clamp((match.simTick - h.hadAt) / HAND.toss, 0.05, 1);
  }
  g.warn = k > 0 ? c.id : -1; g.warnK = k;
}

/** 공이 골키퍼의 면(x)에 닿는 틱과 자리, 골라인을 지나는 자리를 h 에. 휘는 공도 진짜 길로 본다 */
function look(match, gk, h) {
  const b = match.ball; const n = predictPath(match, 120, 3, PATH);
  const gx = -L * dirOf(gk.team); const s = b.x > gx ? 1 : -1;
  let x = b.x; let y = b.y; let z = b.z; let t = 0; let met = false;
  h.gz = 99;                                                                    // 골문을 지나지 않는 공(판에 맞고 튀는 공): 고리가 없다
  if ((b.x - gk.x) * s <= 0) { h.eta = 0; h.y = b.y; h.z = b.z; met = true; }
  for (let i = 0; i < n; i++) { const q = PATH[i];
    if (!met && (q.x - gk.x) * s <= 0) { const u = (x - gk.x) / (x - q.x); h.eta = t + (q.t - t) * u; h.y = y + (q.y - y) * u; h.z = z + (q.z - z) * u; met = true; }
    if ((q.x - gx) * s <= 0) { const u = (x - gx) / (x - q.x); h.gx = gx; h.gy = y + (q.y - y) * u; h.gz = z + (q.z - z) * u; break; }
    x = q.x; y = q.y; z = q.z; t = q.t;
  }
  if (!met) { h.eta = 120; h.y = y; h.z = z; }
}

const bodyTicks = (gk, from, z) => Math.max(HAND.minBody, (Math.abs(z - from) / gk.d.diveSpeed) * 60);

function gradeOf(off) {
  const a = Math.abs(off); const G = HAND.grade;
  return a <= G[0] ? 'perfect' : a <= G[1] ? 'good' : a <= G[2] ? 'ok' : 'miss';
}

/** 몸 던지기의 등급을 정한다. early = 이미 날아간 틱, side = 던진 쪽 (0 없음) */
function judge(match, gk, h, early, side, from) {
  const dz = h.z - from;
  h.off = h.need - h.eta - early;
  h.wrong = side !== 0 && Math.abs(dz) > HAND.near && side * dz < 0;
  h.gr = h.wrong ? 'miss' : gradeOf(h.off);
  h.grAt = match.simTick;
  if (h.gr === 'perfect') h.n.fine += 1;
  return h.gr;
}

function watchShot(match, team, gk, h, g) {
  const b = match.ball; const s = b.shot;
  const live = b.mode === 'free' && !!s && s.team !== team && h.risk === 'shot';
  if (!live) { h.sh = -1; g.ring = 0; return; }
  if (h.sh !== s.tick) {                                                       // 막 찼다: 가장 좋은 때는 이 틱의 자리로 정하고 흔들지 않는다
    h.sh = s.tick; h.tick = match.simTick; h.age = 0;
    look(match, gk, h);
    const a = gk.state === 'gkDive' ? gk.act : null; const from = a ? a.sz : gk.z;
    h.need = bodyTicks(gk, from, h.z) + HAND.lead;
    h.span = Math.max(8, h.eta - h.need);
    if (a && a.hand === 'wait') { a.hand = judge(match, gk, h, gk.stateTick, Math.sign(a.tz - a.sz), a.sz); if (!h.wrong) { a.tz = clamp(h.z, -F.goal.halfWidth, F.goal.halfWidth); a.ty = h.y; } }
    // 짧은 느림 (5.5 의 3): 한 슛에 예고의 느림은 하나 (shot.pre)
    if (h.on && !s.pre && s.onTarget && s.dist <= HAND.slowDist && match.simTick - h.slowT >= HAND.slowGap) {
      requestSlow(match, HAND.slow, HAND.slowTicks, SLOW_TAG.gkHand, -1);
      s.pre = 'gkHand'; h.slowT = match.simTick;
    }
  } else if (h.tick !== match.simTick) {
    h.tick = match.simTick; h.age += 1; h.eta -= b.ts;
    if (h.age % HAND.look === 0) look(match, gk, h);
  }
  const inside = Math.abs(h.gz) <= F.goal.halfWidth + 0.3 && h.gy <= F.goal.height + 0.3;
  g.ring = h.on && inside && h.age >= HAND.ringFrom && h.eta > -2 ? 1 : 0;
  if (g.ring) { g.x = h.gx; g.y = h.gy; g.z = h.gz; g.k = clamp((h.eta - h.need) / h.span, 0, 1); }
}

// ── 손가락이 하는 일 (5.3 · 5.4) ─────────────────────────────────────────────────

const NAMES = ['a', 'b', 'c', 's', 'ult', 'sprint', 'switch', 'lob', 'through', 'mod1', 'mod2'];          // input.js 의 BITS 와 같은 이름
/** 넘어온 틱에 누르고 있던 단추는 뗄 때까지 없는 것으로 본다. → 고친 비트 */
export function eatHeld(match, cmd, bits) {
  const h = match.core.gkh;
  if (!h || !h.eat) return bits;
  h.eat &= bits;
  for (let i = 0; i < NAMES.length; i++) if (h.eat & BITS[NAMES[i]]) cmd[NAMES[i]] = false;
  return bits & ~h.eat;
}

/** 골키퍼를 쥔 틱의 스틱과 단추. pressed = 새로 눌린 비트 */
export function keeperHand(match, cmd, bits, pressed) {
  const h = handOf(match);
  if (h.wait >= 0 && (hyp2(cmd.mx, cmd.mz) < IN.aimNeutral || match.simTick >= h.wait)) h.wait = -1;
  h.mx = h.wait < 0 ? cmd.mx : 0; h.mz = h.wait < 0 ? cmd.mz : 0;
  h.a = (bits & BITS.a) !== 0;
  if (pressed & BITS.b) h.b = IN.bufferTicks;
}

function dive(match, gk, h) {
  const b = match.ball; const m = hyp2(h.mx, h.mz);
  const side = m >= IN.aimNeutral && Math.abs(h.mz) >= HAND.tilt * m ? Math.sign(h.mz) : 0;
  h.b = 0; h.n.dive += 1;
  if (h.sh >= 0 && b.shot) {
    look(match, gk, h);
    const hand = judge(match, gk, h, 0, side, gk.z);
    gk.cmd.gk = { act: 'dive', y: h.y, z: h.wrong ? gk.z + side * HAND.guess : h.z, hand };
    return;
  }
  // 아직 차지 않았다: 스틱 쪽, 아니면 차려는 사람의 몸이 향한 쪽으로 미리 던진다. 등급은 찬 틱에 정한다
  const c = b.owner >= 0 && match.players[b.owner].team !== gk.team ? match.players[b.owner] : null;
  let z = gk.z + side * HAND.guess;
  if (!side && c) { const fx = Math.sin(c.yaw); z = Math.abs(fx) > 0.2 ? clamp(c.z + (Math.cos(c.yaw) / fx) * (gk.x - c.x), -HAND.guess, HAND.guess) : gk.z; }
  gk.cmd.gk = { act: 'dive', y: 0.7, z, hand: 'wait' };
}

/** 공으로 달려 나간다. 골라인에서 out m 까지, 손이 닿으면 덮친다 */
function rushOut(match, gk, h) {
  const b = match.ball; const d = dirOf(gk.team); const cmd = gk.cmd;
  const near = hyp2(b.x - gk.x, b.z - gk.z);
  if (near <= GK.rush.smotherRange + PL.radius && b.y < 1 && (b.mode === 'owned' || b.mode === 'free')) { cmd.gk = { act: 'smother', out: true }; return; }
  let tx = b.x + b.vx * 0.15; const tz = b.z + b.vz * 0.15;
  if ((tx + L * d) * d > HAND.out) tx = (HAND.out - L) * d;
  const dx = tx - gk.x; const dz = tz - gk.z; const n = hyp2(dx, dz);
  cmd.mx = 0; cmd.mz = 0; cmd.sprint = false;
  if (n > 0.1) { cmd.mx = dx / n; cmd.mz = dz / n; cmd.sprint = n > 1.5 && !gk.exhausted; }
}

/** → 이 틱에 사람의 손이 골키퍼를 움직였는가. cmd 에는 thinkGK 가 정한 것이 이미 들어 있다 */
export function driveKeeper(match, p) {
  if (!mineGK(match) || !p.isGK || p.ctrl < 0) return false;
  const h = handOf(match); const b = match.ball; const cmd = p.cmd;
  if (!h.on) return false;
  const press = h.b > 0;
  if (press) h.b -= 1;
  // 골키퍼가 스스로 이미 몸을 날렸다: 누른 때가 좋으면 등급을 얹고, 아니면 그 몸을 그대로 둔다 (가만히 있는 것보다 나빠지지 않는다). 한 번만 누를 수 있다
  if (p.state === 'gkDive') {
    if (!press || !p.act || p.act.hand || h.sh < 0 || !b.shot) return false;
    look(match, p, h);
    h.b = 0; h.n.dive += 1;
    const hand = judge(match, p, h, 0, 0, p.act.sz);
    if (hand === 'perfect' || hand === 'good') { p.act.hand = hand; p.act.tz = clamp(h.z, -F.goal.halfWidth, F.goal.halfWidth); } else p.act.hand = 'own';          // 늦거나 일러도 AI 가 던진 몸은 그대로다
    return true;
  }
  if ((p.state !== 'idle' && p.state !== 'move') || b.mode === 'special' || p.hasBall) return false;
  if (press) { dive(match, p, h); return true; }
  if (cmd.gk) return false;
  if (h.a) { rushOut(match, p, h); return true; }
  const m = hyp2(h.mx, h.mz);
  if (m < IN.aimNeutral) return false;
  const d = dirOf(p.team);
  cmd.mx = h.mx; cmd.mz = h.mz; cmd.sprint = false;
  if ((p.x + L * d) * d > HAND.out && cmd.mx * d > 0) cmd.mx = 0;
  if (Math.abs(p.z) > F.goalArea.halfWidth && cmd.mz * p.z > 0) cmd.mz = 0;
  cmd.gk = { act: 'shuffle' };
  return true;
}

// ── keeper.js 가 알리는 것 ──────────────────────────────────────────────────────

/** 손으로 던지거나 찬 공이 떠났다. (tx, tz) 는 떨어질 자리 */
export function handThrown(match, gk, a, tx, tz) {
  const h = handOf(match);
  if (!h.on) return;
  if (a.mine) h.thr = match.simTick;
  let to = a.to;
  if (to < 0) { let bd = Infinity; for (let i = gk.team * 5 + 1; i < gk.team * 5 + 5; i++) { const q = match.players[i]; const d = standing(q) ? hyp2(q.x - tx, q.z - tz) : Infinity; if (d < bd) { bd = d; to = i; } } }
  h.to = to;
}

export function handSaved(match, hand) {
  if (hand !== 'perfect') return;
  const g = match.core.gate; g.say = 'perfect'; g.sayAt = match.tick;
}
