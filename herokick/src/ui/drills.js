// src/ui/drills.js — 훈련장 여덟 종목의 규칙과 점수 (docs/GROW_SPEC.md 4장). 담당 ui.
//# allFunctionsCalledOnLoad
// 순수 함수: 장면은 sim.debugScenario 로만. 메달은 CB.hand 에.
// 한 판: lay → 'count' → 'live' → 날아가던 공 하나 → 'over'. 화면은 run 만 읽는다.

import { CB } from '../data/career/career_balance.js';
import { LEVEL } from '../career/state.js';
import { hash } from '../career/rng.js';
import { SLOT_ROLES } from '../career/gen.js';
import { BALANCE, getPitch } from '../data/index.js';
import { toss } from './practice.js';

const freeze = (o) => { for (const v of Object.values(o)) if (v && typeof v === 'object') freeze(v); return Object.freeze(o); };

const SEC = { d_aim: 30, d_slalom: 25, d_volley: 32, d_wall: 30, d_steal: 32, d_duel: 35, d_ring: 30, d_save: 30 };
export const DRILLS = freeze(Object.fromEntries(Object.entries(CB.hand.drills).map(([id, d]) => [id, { id, sec: SEC[id], ...d }])));
/** rush 두 배인 끝의 초, wait 결과 판이 단추를 안 받는 틱, count · again 준비, tail 끝난 뒤 공을 기다림 */
export const DRILL = freeze({ cap: CB.hand.cap, combo: [5, 25], rush: 8, wait: 25, count: 90, again: 48, tail: 80 });

export const drillList = (level = LEVEL) => Object.values(DRILLS).filter((d) => d.from <= level);
/** 저장의 난수 흐름은 쓰지 않는다 */
export const drillSeed = (state, id, no) => hash('drill', state.seed, state.season.n, state.season.round, id, no);

const F = BALANCE.field, GX = F.halfLength, GZ = F.goal.halfWidth, GY = F.goal.height;
const EAST = Math.PI / 2;
const far = (a, b, x, z) => Math.hypot(a - x, b - z);
/** at [z 의 쪽, 위인가] */
export const CELL = freeze({ z: GZ / 3, y: 1.2, at: [[-1, 0], [1, 0], [-1, 1], [1, 1]] });
/** 과녁 슛의 자리: 더 멀면 카메라가 가까운 기둥을 담지 않는다 (fit.goal 13 m) */
export const AIM = freeze({ from: 11.4 });
export const GATES = freeze({ half: 1.35, at: [[-12, 1.5], [-7, -4.5], [-2, 1.5], [3, -4.5], [8, 1.5], [13, -4.5]] });
/** 널은 모두 7 m, 화면의 위 · 왼쪽 · 오른쪽: 더 붙이면 화면대로 민 공이 옆 널로 간다. quick: 공이 발에 닿고 이 틱 안에 나간 패스는 바로 차기다 (손가락은 떼어야 찬다) */
export const WALL = freeze({ me: [-2, 4], half: 1.1, quick: 22, at: [[0.74, -2.44], [-7.12, -0.77], [4.58, 6.39]] });
const WAY = WALL.at.map(([x, z]) => [(x - WALL.me[0]) / 7, (z - WALL.me[1]) / 7]);
export const STEAL = freeze({ me: 0, line: -6, gold: 5, from: 12, next: 10 });
export const RING = freeze({ me: [-5, 5], r: 1.3, low: 1.05, rise: 0.48, at: [[-7.08, -6.82], [1.76, -9.5], [12.32, -5]] });

export const VOLLEY = freeze({ wing: [13.5, 11.5], me: [14.6, 0], y: 1.95, speed: 10.5, every: 200 });
/** hand: 필드 선수의 방어 */
export const SAVE = freeze({ toss: 24, hand: 6, at: [[-15, -7], [-12, -3], [-12, 3], [-15, 7]] });

const BENCH = [-13.5, -11.7, -9.9, -8.1, 3.6, 5.4, 7.2, 9];
const bench = (id) => ({ type: 'drive', player: id, x: BENCH[id < 5 ? id - 1 : id - 2], z: -(F.halfWidth - 0.7), yaw: 0 });
const post = (id, x, z, yaw, more) => ({ type: 'drive', player: id, x, z, yaw, ...more });
const free = (id) => ({ type: 'drive', player: id, off: true });
const at = (id, x, z, yaw = EAST) => ({ type: 'place', player: id, x, z, yaw, fresh: true });
const give = (id) => ({ type: 'give', player: id });
const stand = (id, x, z, yaw, more) => { put(at(id, x, z, yaw)); put(post(id, x, z, yaw, more)); };
const calm = (p) => p.state === 'idle' || p.state === 'move';

/** 지금 뛰는 판: stepRun 이 틱마다 건다 */
let sim = null, m = null, run = null, M = null, b = null, me = null, my = -1;
const OUT = [];
const put = (sc) => { sim.debugScenario(m, sc); };
const gap = (x, z) => Math.hypot(me.x - x, me.z - z);
const reach = () => gap(b.x, b.z), pace = () => Math.hypot(b.vx, b.vz);
function good(kind, base, x, y, z, more = 0) {
  const add = Math.min(DRILL.combo[1], DRILL.combo[0] * run.streak);
  run.streak += 1; run.hits += 1;
  if (run.streak > run.best) run.best = run.streak;
  return pay(kind, base + more + add, x, y, z);
}
function pay(kind, pts, x, y, z) {
  const p = run.left <= DRILL.rush * 60 ? pts * 2 : pts;
  run.score = Math.min(CB.hand.max, run.score + p);
  OUT.push({ kind, pts: p, streak: run.streak, x, y, z });
  return p;
}
function miss(x, y, z) { const had = run.streak; run.streak = 0; OUT.push({ kind: 'miss', pts: 0, streak: had, x, y, z }); }

const pickOf = (n) => hash(m.cfg.seed, run.no, run.n++) % n;

const other = (n, was) => (was < 0 ? pickOf(n) : (was + 1 + pickOf(n - 1)) % n);
const ev = (type, by) => { for (const e of m.events) if (e.type === type && (by === undefined || e.by === by)) return e; return null; };
const CROSS = { y: 0, z: 0 };
function crossGoal() {
  if (!(b.x >= GX && b.px < GX) || b.tp) return null;
  const k = (GX - b.px) / (b.x - b.px);
  CROSS.y = b.py + (b.y - b.py) * k; CROSS.z = b.pz + (b.z - b.pz) * k;
  return Math.abs(CROSS.z) <= GZ && CROSS.y <= GY ? CROSS : null;
}
/** 공이 (ax, az) 에서 (ux, uz) 쪽 s m 의 면을 넘었나 */
const HIT = { off: 0, y: 0, x: 0, z: 0 };
function crossPlane(ax, az, ux, uz, s) {
  if (b.tp) return false;
  const s0 = (b.px - ax) * ux + (b.pz - az) * uz, s1 = (b.x - ax) * ux + (b.z - az) * uz;
  if (!(s0 < s && s1 >= s)) return false;
  const k = (s - s0) / (s1 - s0);
  HIT.x = b.px + (b.x - b.px) * k; HIT.z = b.pz + (b.z - b.pz) * k; HIT.y = b.py + (b.y - b.py) * k;
  HIT.off = -(HIT.x - ax) * uz + (HIT.z - az) * ux;
  return true;
}
const rollFor = (v, d) => Math.sqrt(v * v + 2 * getPitch(m.cfg.pitch).physics.slideDecel * d);

/** 화면은 n 이 바뀐 줄만 그린다 */
function look(name, i, on, x = 0, y = 0, z = 0, w = 0) {
  let r = null;
  for (const q of run.look) if (q.name === name && q.i === i) { r = q; break; }
  if (!r) { r = { name, i, on: false, x, y, z, w, n: 0 }; run.look.push(r); }
  r.on = on; r.x = x; r.y = y; r.z = z; r.w = w; r.n += 1;
}

const RULES = {
  d_aim: {
    lay() {
      M.spot = pickOf(3);
      this.pick();
      stand(5, GX - 0.9, M.gk, -EAST);
      this.aim(true);
    },
    spot() { const z = [0, -4, 4][M.spot % 3]; return [GX - AIM.from - (z ? 0 : 0.6), z]; },
    // 곧게 민 슛은 경기의 규칙대로 골키퍼의 반대쪽 구석으로 간다: 빛나는 칸의 반대쪽에 세운다
    pick() { M.lit = other(4, M.lit); M.gk = CELL.at[M.lit][0] * -4.7; },
    aim(first) {
      const [x, z] = this.spot(), c = CELL.at[M.lit];
      M.fly = 0; M.wait = 0; M.idle = 0; M.run = false;
      look('cell', 0, true, GX, c[1] ? 1.8 : 0.6, c[0] * CELL.z * 2);
      put(free(my)); if (!first) put(post(my, 0, 0, 0, { slow: 0.12 }));
      if (first || gap(x, z) > 0.6) put(at(my, x, z));
      put(give(my));
    },
    live() { put(post(my, 0, 0, 0, { slow: 0.12 })); },
    tick() {
      if (M.wait > 0) {
        const [x, z] = this.spot();
        if (!M.run && calm(me)) { M.run = true; if (gap(x, z) > 0.6) put(post(my, x, z, EAST, { speed: 12 })); }
        M.wait -= 1;
        if (M.wait === 0 && run.left > 0) this.aim(false);
        return;
      }
      if (!M.fly) {
        const s = ev('shot', my);
        if (s) { M.fly = 1; M.gold = s.perfect === true; M.spot += 1; run.air = true; return; }
        M.idle = b.owner === my ? 0 : M.idle + 1;
        if (M.idle > 40) { miss(b.x, b.y, b.z); this.next(1); }
        return;
      }
      M.fly += 1;
      if (M.fly === 14) { const [x, z] = this.spot(); if (calm(me)) { M.run = true; put(post(my, x, z, EAST, { speed: 12 })); } }
      const g = crossGoal();
      if (g) {
        const c = CELL.at[M.lit], up = g.y > CELL.y ? 1 : 0, col = g.z > CELL.z ? 1 : g.z < -CELL.z ? -1 : 0;
        if (col === c[0] && up === c[1]) good(M.gold ? 'center' : 'ok', 30, GX, g.y, g.z, M.gold ? 10 : 0);
        else { run.streak = 0; pay('small', col ? 10 : 5, GX, g.y, g.z); }
        this.next(20);
      } else if (M.fly > 75 || (M.fly > 8 && b.vx < 1) || b.x > GX + 0.5) { miss(Math.min(b.x, GX), b.y, b.z); this.next(14); }
    },
    next(n) { run.air = false; M.wait = n; if (M.fly < 14) M.run = false; look('cell', 0, false); this.pick(); put(post(5, GX - 0.9, M.gk, -EAST, { speed: 12 })); },
  },

  d_slalom: {
    lay() {
      GATES.at.forEach(([x, z], i) => look('gate', i, true, x, 0, z));
      put(at(my, -17, -1.5)); put(give(my));
      for (const i of [0, 1]) { const [x, z] = GATES.at[i ? 5 : 2]; stand(run.pals[i], x - 1.6, z, -EAST, { amp: 1.7, every: 150 - i * 20, phase: i * 1.5 }); }
      this.lit();
    },
    lit() { const [x, z] = GATES.at[M.g]; look('lit', 0, true, x, 0, z); },
    tick() {
      const t = run.t;
      if (ev('cutback', my)) { const [x, z] = GATES.at[M.g]; if (gap(x, z) < 3.4) M.cut = t; }
      if (ev('dodge', my)) for (const q of run.pals) if (gap(m.players[q].x, m.players[q].z) < 3) M.duck = t;
      const mine = b.owner === my;
      M.lost = mine || (b.mode === 'free' && reach() < 2.6 && pace() < 9) ? 0 : M.lost + 1;
      if (M.lost === 40) { miss(me.x, 1, me.z); M.lost = 0; if (calm(me)) put(give(my)); return; }
      const [gx, gz] = GATES.at[M.g];
      if (b.tp || (b.x - gx) * (b.px - gx) > 0 || b.x === b.px) return;
      const k = (gx - b.px) / (b.x - b.px), z = b.pz + (b.z - b.pz) * k, off = Math.abs(z - gz);
      if (off <= GATES.half) {
        const duck = t - M.duck < 70, cut = t - M.cut < 50;
        good(duck ? 'past' : 'ok', 20, gx, 1.2, gz, (cut ? 10 : 0) + (duck ? 20 : 0));
        look('shake', M.g, true, gx, 0, gz);
        M.duck = M.cut = -99;
      } else miss(gx, 1, z);
      if (M.g + M.dir < 0 || M.g + M.dir > 5) M.dir = -M.dir;
      M.g += M.dir;
      this.lit();
    },
  },

  d_wall: {
    lay() {
      WALL.at.forEach(([x, z], i) => {
        const [ux, uz] = WAY[i];
        look('board', i, true, x, 0, z, Math.atan2(ux, uz));
        stand(run.pals[i], x + ux * 1.3, z + uz * 1.3, Math.atan2(-ux, -uz));
      });
      put(at(my, ...WALL.me)); this.serve();
    },
    live() { put(post(my, ...WALL.me, 0, { slow: 0.14, pull: 3 })); },
    serve() { M.fly = M.back = M.wait = M.soon = 0; this.lit(); put(give(my)); },
    lit() { M.lit = other(3, M.lit); const [x, z] = WALL.at[M.lit]; look('litboard', 0, true, x, 0, z, Math.atan2(...WAY[M.lit])); },
    tick() {
      const kick = ev('pass', my);
      if (kick) { M.fly = 1; M.first = kick.oneTouch === true || run.t - M.at <= WALL.quick + M.soon; M.at = -99; M.back = M.soon = 0; run.air = true; return; }
      const [x, z] = WALL.me;
      if (M.fly) {
        M.fly += 1;
        for (let i = 0; i < 3; i++) {
          const [ux, uz] = WAY[i];
          if (!crossPlane(x, z, ux, uz, 6.88) || Math.abs(HIT.off) > WALL.half || HIT.y > 1.6) continue;
          M.fly = 0; M.back = 1; run.air = false;
          if (i === M.lit) { good(M.first ? 'first' : 'ok', M.first ? 20 : 10, HIT.x, 1.1, HIT.z); look('bang', i, true, HIT.x, 0.5, HIT.z); this.lit(); } else miss(HIT.x, 1, HIT.z);
          const v = Math.min(14, 9 + Math.floor(run.streak / 5)), hd = gap(x, z), w = hd > 1.4 ? 1.4 / hd : 1;
          const tx = me.x + (x - me.x) * w, tz = me.z + (z - me.z) * w, dx = tx - HIT.x, dz = tz - HIT.z, l = Math.hypot(dx, dz) || 1, v0 = Math.max(v, rollFor(6.5, l));
          put({ type: 'ball', x: HIT.x - ux * 0.2, y: 0.11, z: HIT.z - uz * 0.2, vx: dx / l * v0, vy: 0, vz: dz / l * v0, pass: { kind: 'ground', from: run.pals[i], to: my, tx, tz, ticks: l / v0 * 60 } });
          return;
        }
        if (M.fly > 70 || far(b.x, b.z, x, z) > 9.5) { run.air = false; miss(b.x, 0.6, b.z); M.wait = 16; M.fly = 0; }
        return;
      }
      if (b.owner === my) { if (M.back) M.at = run.t; M.back = 0; return; }
      M.back += 1;
      if (m.core.pl[my].otA > 0) M.soon = 18;      // 일찍 눌렀다: 다시 누를 틈
      if (M.back > 26 && b.mode === 'free' && reach() > 1.4 && (b.x - me.x) * b.vx + (b.z - me.z) * b.vz > 0) M.back += 6;
      if (M.back > 120) { miss(me.x, 1, me.z); M.wait = 12; M.back = 0; }
    },
  },

  d_steal: {
    lay() {
      M.foe = -1;
      look('line', 0, true, STEAL.line, 0, 0);
      put(at(my, STEAL.me, 0));
      this.send();
    },
    send() {
      const was = M.foe;
      M.foe = 6 + M.k % 4; M.won = 0; M.loose = 0; M.wait = 0;
      if (was >= 0) put(bench(was));
      M.z = [-1, 0, 1][pickOf(3)] * 3.2;
      put({ type: 'ki', team: 1, value: 0 });
      put(at(M.foe, M.k ? STEAL.next : STEAL.from, M.z, -EAST)); put(give(M.foe));
      M.k += 1;
      if (M.k > 1) this.start();
    },
    start() { const n = Math.min(10, M.k - 1); put(post(M.foe, STEAL.line - 3, M.z * -0.25, NaN, { speed: 4.2 + n * 0.2, amp: 0.5 + n * 0.2, every: 106 - n * 2.5, grow: 50, phase: pickOf(2) * Math.PI })); },
    live() { this.start(); },
    tick() {
      const foe = m.players[M.foe], idle = calm(me);
      if (M.home === 1 && idle) { M.home = 2; M.back = 0; if (gap(STEAL.me, 0) > 1.5) put(post(my, STEAL.me, 0, EAST, { speed: 10.5 })); }
      if (M.home === 2 && (++M.back > 70 || gap(STEAL.me, 0) < 0.8)) { M.home = 0; put(free(my)); }
      if (M.wait > 0) { M.wait -= 1; if (M.wait === 0 && run.left > 0) this.send(); return; }
      for (const e of m.events) if ((e.type === 'tackle' && e.by === my && e.how === 'barge' && (e.result === 'clean' || e.result === 'ball')) || (e.type === 'hit' && e.attacker === my && e.down)) M.barge = run.t;
      if (M.won) {
        M.won += 1;
        if (b.owner === M.foe || (b.owner !== my && reach() > 3.5)) { this.end(12); return; }
        if (b.owner === my && me.x >= M.gold) { pay('dash', 20, M.gold, 1.4, me.z); this.end(16); } else if (M.won > 120) this.end(10);
        return;
      }
      if (b.owner === my) {
        good('ok', 30, me.x, 1.6, me.z, run.t - M.barge < 60 ? 10 : 0);
        M.won = 1; M.gold = Math.min(GX - 2, me.x + STEAL.gold); look('goldline', 0, true, M.gold, 0, 0);
        // 서 있으면 공을 도로 가져간다
        put(post(M.foe, foe.x - 7, me.z + (foe.z < me.z ? -3 : 3), NaN, { speed: 5 }));
        return;
      }
      if (b.owner !== M.foe) {
        M.loose += 1;
        if (M.loose === 1) put(post(M.foe, foe.x, foe.z, NaN));
        if (M.loose > 110) this.end(10);
        return;
      }
      if (foe.x < STEAL.line) { miss(STEAL.line, 1, foe.z); this.end(12); }
    },
    end(n) { M.wait = n; M.home = 1; look('goldline', 0, false, M.gold, 0, 0); },
  },

  d_duel: {
    easy: true,
    cfg: { dummy: null },
    lay() { this.serve(); },
    serve() {
      M.left = 300; M.shot = null; M.wait = 0; M.lost = 0; M.past = false; M.k += 1; run.air = false;
      const z = [-4, 0, 4][pickOf(3)];
      put(free(my)); put(at(5, GX - 1.4, 0, -EAST)); put(at(my, 6.5, z)); put(give(my));
      if (M.k === 1) put(post(5, GX - 1.4, 0, -EAST));
      run.short = 1;
    },
    live() { put(free(5)); },
    tick() {
      const gk = m.players[5];
      if (!M.shot || run.left > 0) M.left -= 1;
      run.short = Math.max(0, M.left / 300);
      const s = ev('shot', my);
      if (s) { M.shot = { chip: s.style === 'chip', at: run.t, past: b.x > gk.x - 0.3 || gk.state === 'down' || gk.state === 'getup' }; run.air = true; }
      if (!M.shot && b.owner === my && b.x > gk.x + 0.2 && gk.x > GX - 12) M.past = true;
      const g = crossGoal();
      if (g) {
        const over = !!M.shot && M.shot.chip, past = M.past || (!!M.shot && M.shot.past);
        good(over ? 'over' : past ? 'past' : 'ok', over || past ? 40 : 20, GX, Math.max(1, g.y), g.z, Math.round(M.left / 15));
        this.end(28); return;
      }
      const caught = b.owner === 5 || b.mode === 'held' || ev('catch') || ev('save') || ev('parry');
      if (caught) { miss(b.x, 1, b.z); this.end(30); return; }
      if (M.shot && (run.t - M.shot.at > 90 || (run.t - M.shot.at > 10 && b.vx < 0.5))) { miss(Math.min(GX, b.x), 1, b.z); this.end(20); return; }
      if (!M.shot) { M.lost = b.owner === my || reach() < 3 ? 0 : M.lost + 1; if (M.lost > 40 || M.left <= 0) { miss(me.x, 1.4, me.z); this.end(14); } }
    },
    end(n) { run.air = false; M.wait = n; run.short = 0; },
  },

  d_ring: {
    lay() {
      const [x, z] = RING.me;
      RING.at.forEach(([px, pz], i) => stand(run.pals[i], px, pz, Math.atan2(x - px, z - pz), { trap: true }));
      put(at(my, x, z)); this.serve();
    },
    live() { put(post(my, ...RING.me, 0, { slow: 0.12, pull: 3 })); M.since = run.t; },
    serve() {
      const o = run.laid ? me : { x: RING.me[0], z: RING.me[1] };
      M.to = other(3, M.to); const h = pickOf(2); M.same = h === M.high ? M.same + 1 : 0; M.high = M.same > 1 ? 1 - h : h; if (M.same > 1) M.same = 0;
      M.fly = 0; M.wait = 0; M.idle = 0; M.since = run.t;
      const [px, pz] = RING.at[M.to], d = far(px, pz, o.x, o.z), top = M.high ? lobTop(d) : { s: Math.min(5.5, d * 0.42), y: RING.low };
      M.ux = (px - o.x) / d; M.uz = (pz - o.z) / d; M.ax = o.x; M.az = o.z; M.s = top.s; M.y = top.y;
      const spot = [o.x + M.ux * M.s, M.y, o.z + M.uz * M.s, Math.atan2(M.ux, M.uz)];
      look('ring', 0, true, ...spot); look('ringhigh', 0, !!M.high, ...spot);
      look('who', 0, true, px, 0, pz);
      put(give(my));
      if (run.left <= (DRILLS.d_ring.sec - 15) * 60) {
        const side = pickOf(2) ? 1 : -1, a = 2 + pickOf(3) * 0.3, fx = o.x + Math.cos(a) * 6.5, fz = o.z + side * Math.sin(a) * 6.5;
        put(at(6, fx, fz, Math.atan2(o.x - fx, o.z - fz))); put(post(6, o.x, o.z, NaN, { speed: 2 })); M.foe = 1;
      }
    },
    tick() {
      if (!M.fly) {
        const k = ev('pass', my);
        if (k) { M.fly = 1; M.quick = Math.max(0, 20 - Math.round((run.t - M.since) / 5)); run.air = true; if (M.foe) put(post(6, m.players[6].x, m.players[6].z, NaN)); return; }
        M.idle = b.owner === my ? 0 : M.idle + 1;
        const got = M.foe && far(m.players[6].x, m.players[6].z, me.x, me.z) < 1.15;
        if (M.idle > 40 || got) { miss(me.x, 1.4, me.z); this.end(got ? 10 : 1); }
        return;
      }
      M.fly += 1;
      if (crossPlane(M.ax, M.az, M.ux, M.uz, M.s)) {
        const r = Math.hypot(HIT.off, HIT.y - M.y) / (RING.r + 0.08);
        if (r <= 1) good(r < 0.33 ? 'center' : 'ok', 5, HIT.x, M.y, HIT.z, M.quick + Math.round(30 - 30 * r)); else miss(HIT.x, HIT.y, HIT.z);
        this.end(22);
      } else if (M.fly > 60 || ev('passDone')) { miss(b.x, 1, b.z); this.end(4); }
    },
    end(n) { run.air = false; M.wait = n; M.fly = 0; look('ring', 0, false); look('who', 0, false); },
  },

  d_volley: {
    cfg: { dummy: null },
    lay() {
      M.side = pickOf(2) ? 1 : -1;
      for (const s of [-1, 1]) stand(run.pals[s < 0 ? 0 : 1], VOLLEY.wing[0], s * VOLLEY.wing[1], s < 0 ? 0 : Math.PI);
      put(at(5, GX - 1.2, 0, -EAST)); put(at(my, ...VOLLEY.me)); put(this.tee());
    },
    by: () => run.pals[M.side < 0 ? 0 : 1],
    tee: () => ({ type: 'ball', x: VOLLEY.wing[0] + 0.3, y: 0.11, z: M.side * (VOLLEY.wing[1] - 1) }),
    live() { put(free(5)); M.wait = 24; },
    tick() {
      const idle = calm(me);
      if (M.wait > 0) {
        if (M.home && idle) { M.home = 0; if (gap(...VOLLEY.me) > 1) put(post(my, ...VOLLEY.me, EAST, { speed: 9 })); }
        M.wait -= 1;
        if (M.wait === 8 && run.left > 0) put({ type: 'emote', player: this.by(), swing: 8 });
        if (M.wait > 0 || run.left <= 0) return;
        if (!idle) { M.wait = 1; return; }
        const id = this.by(), q = m.players[id], up = Math.min(8, M.k), to = { x: GX - 6.6 + pickOf(3) * 0.8, z: (pickOf(3) - 1) * (1.4 + up * 0.15) }, d = far(to.x, to.z, q.x, q.z);
        const c = toss(m, { x: q.x + (to.x - q.x) / d * 0.7, y: 0.3, z: q.z + (to.z - q.z) / d * 0.7 }, to, VOLLEY.y, VOLLEY.speed + up * 0.4);
        put(free(my)); put({ ...c, pass: { kind: 'cross', from: id, to: my, tx: to.x, tz: to.z, ty: VOLLEY.y, ticks: c.ticks } });
        M.fly = 1; M.k += 1; M.due = c.ticks; M.shot = null; run.air = true;
        return;
      }
      M.fly += 1;
      const s = ev('shot', my);
      if (s) M.shot = { at: M.fly, fine: s.perfect === true, wild: s.kind === 'diving' || s.kind === 'overhead' || s.kind === 'scissor' };
      const g = crossGoal();
      if (g) { const S = M.shot || {}; good(S.fine ? 'hit' : S.wild ? 'wild' : 'ok', 30, GX, Math.max(1, g.y), g.z, (S.fine ? 20 : 0) + (S.wild ? 10 : 0)); this.end(40); return; }
      if (M.shot && (ev('save') || ev('catch') || ev('parry'))) { pay('small', 10, b.x, Math.max(1, b.y), b.z); this.end(40); return; }
      if (M.shot ? M.fly - M.shot.at > 70 || (M.fly - M.shot.at > 8 && b.vx < 0.5) : b.owner >= 0 || M.fly > M.due + 45) { miss(b.x, 1, b.z); this.end(24); }
    },
    end(n) { run.air = false; M.side = -M.side; M.home = 1; M.wait = Math.max(n, VOLLEY.every - M.k * 5 - M.fly); M.fly = 0; put(this.tee()); },
  },

  d_save: {
    easy: true,
    lay() {
      SAVE.at.forEach(([x, z], i) => stand(6 + i, x, z, Math.atan2(-GX - x, -z)));
      put(at(0, -GX + 0.9, 0)); put(give(6));
    },
    live() { this.serve(); },
    serve() {
      const i = other(4, M.by), c = pickOf(5);
      M.by = i; M.k += 1; M.toss = SAVE.toss; M.fly = 0; M.done = false;
      M.tz = c < 4 ? (c % 2 ? 1 : -1) * (1.8 + 0.15 * pickOf(5)) : (pickOf(3) - 1) * 0.6;
      M.pow = 0.8 + 0.025 * pickOf(5);      // 약하면 가만히 서 있어도 막힌다
      M.gap = Math.round(180 - Math.min(1, (M.k - 1) / 9) * 48);
      put(give(6 + i));
    },
    tick() {
      if (M.toss > 0) { M.toss -= 1; if (M.toss === 0) { put({ type: 'shot', player: 6 + M.by, charge: M.pow, tz: M.tz }); run.air = true; } return; }
      M.fly += 1;
      const s = ev('save'), g = b.x <= -GX && b.px > -GX && !b.tp, held = ev('catch');
      if (s || held) {
        const G = m.core.gate, fine = !!G && G.say === 'perfect' && m.tick - G.sayAt < 30;
        good(held ? 'hold' : fine ? 'hit' : 'ok', held ? 30 : 20, me.x, Math.max(1, b.y), b.z, (fine ? 10 : 0) + (Math.abs(M.tz) > 1.3 ? 10 : 0));
        this.end();
      } else if (g || M.fly > 150 || (M.fly > 60 && b.grounded && pace() < 1.5)) { if (g && Math.abs(b.z) < GZ && b.y < GY) miss(-GX, 1, b.z); this.end(); }
    },
    end() { run.air = false; M.wait = Math.max(40, M.gap - SAVE.toss - M.fly); },
  },
};

/** d m 의 로빙이 꼭대기 조금 앞(RING.rise)에서 지나는 { s, y }: 꼭대기는 작은 화면에서 점수판에 가린다 */
function lobTop(d) {
  const L = BALANCE.pass.lob, ph = getPitch(m.cfg.pitch).physics, a = d >= L.flatFromDist ? L.angleMin : L.angle;
  const v = Math.min(L.speedMax, (1 + L.dragCompPerDist * ph.airDrag * d) * Math.sqrt(ph.gravity * d / Math.sin(2 * a)));
  let vh = v * Math.cos(a), vy = v * Math.sin(a), s = 0, y = 0.11;
  const top = vy * RING.rise;
  while (vy > top) { const k = ph.airDrag * Math.hypot(vh, vy) / 60; vh -= vh * k; vy -= vy * k + ph.gravity / 60; s += vh / 60; y += vy / 60; }
  return { s, y };
}

/** 종목의 경기 → Intent. base = { config, venue }, back = { me, career, slot } 돌아갈 저장 */
export function yardIntent(state, id, no, { config, venue, back }) {
  const R = RULES[id], opts = { ...config.options, autoSwitch: 'assist', intro: false };
  // 내 자리: 막기는 칸 0, 골키퍼의 필드 종목은 공격수의 칸
  const mine = opts.mySlot | 0, seat = id === 'd_save' ? 0 : mine || 3, line = [...config.home.lineup];
  delete opts.keeper;
  if (seat !== mine) { let me = line[mine]; if (id === 'd_save') { me = { ...me, stats: { ...me.stats, defense: SAVE.hand } }; delete me.body; } line[mine] = { ...line[seat], role: SLOT_ROLES[mine] }; me = { ...me, specials: {}, role: SLOT_ROLES[seat] }; delete me.spPow; line[seat] = me; opts.mySlot = seat; }
  let away = config.away;
  if (id === 'd_save') { opts.keeper = true; away = { ...away, lineup: away.lineup.map((q) => ({ ...q, stats: { ...q.stats, shot: 10 } })) }; }      // 겨눈 데로 찬다
  const c = { ...config, away, home: { ...config.home, lineup: line }, seed: drillSeed(state, id, no), mode: 'practice', difficulty: ['normal', 'normal'], practice: { infiniteKi: false, dummy: 'still', noClock: true, noGoal: true, ...(R && R.cfg) }, options: opts };
  return { type: 'match', config: c, context: { mode: 'practice', cup: null, lesson: null, venue, back, drill: { id, no } } };
}

/** short 짧은 막대 0…1, air 날아가는 공이 있다 */
export function newRun(id, no = 0, again = false) {
  return { id, no, score: 0, streak: 0, best: 0, hits: 0, left: DRILLS[id].sec * 60, status: 'count', wait: again ? DRILL.again : DRILL.count, t: 0, n: 0, tail: 0, me: -1, pals: [], laid: false, air: false, short: 0, look: [], mem: { k: 0, fly: 0, wait: 0, idle: 0, lost: 0, home: 0, foe: 0, high: 0, same: 0, won: 0, back: 0, dir: 1, g: 0, lit: -1, to: -1, by: -1, cut: -99, at: -99, duck: -99, barge: -99 } };
}

function lay() {
  const slot = m.cfg.options.mySlot;
  my = run.me = Number.isInteger(slot) ? slot : m.teams[0].ctrl; me = m.players[my];
  run.pals = [1, 2, 3, 4].filter((i) => i !== my);
  for (let i = 1; i < 10; i++) if (i !== my && i !== 5) { const o = bench(i); put(at(i, o.x, o.z, 0)); put(o); }
  if (my !== 0) stand(0, -GX + 1.5, 0, EAST);
  stand(5, GX - 1.5, 0, -EAST);
  RULES[run.id].lay();
  put({ type: 'drive', player: my, hold: true });
  run.laid = true;
}

/** 매 sim.step 뒤에 → 그 틱의 일들 [{ kind, pts, streak, x, y, z }] (다음 부름까지만) */
export function stepRun(r, match, engine) {
  OUT.length = 0;
  if (r.status === 'over' || match.phase !== 'play') return OUT;
  sim = engine; m = match; run = r; M = r.mem; b = m.ball; my = r.me; me = m.players[my];
  const first = !r.laid;
  if (first) lay();
  if (m.teams[0].ctrl !== my) put({ type: 'ctrl', player: my });
  if (first) return OUT;
  const R = RULES[r.id];
  r.t += 1;
  if (r.status === 'count') {
    r.wait -= 1;
    if (r.wait <= 0) { r.status = 'live'; put(free(my)); if (R.live) R.live(); }
    return OUT;
  }
  if (r.left > 0) r.left -= 1;
  // serve 의 쉬는 틱 (easy 가 아니면 내가 일어선 뒤에)
  if (r.left > 0 || r.air) if (R.serve && M.wait > 0) { M.wait -= 1; if (M.wait === 0 && r.left > 0) { if (R.easy || calm(me)) R.serve(); else M.wait = 1; } } else R.tick();
  if (r.left <= 0) { r.tail += 1; if (!r.air || r.tail > DRILL.tail) r.status = 'over'; }
  return OUT;
}
