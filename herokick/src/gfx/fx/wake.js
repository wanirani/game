// src/gfx/fx/wake.js — 맞은 뒤의 몇 걸음: 밀려나는 몸의 발자국과 흙먼지, 임자가 바뀐 공의 팀 색 꼬리. 담당 gfx-fx.
//# allFunctionsCalledOnLoad
//
// 타격은 '맞은 틱'의 불꽃이 아니라 그 뒤에 몸이 얼마나 갔는지로 크기가 읽힌다. 여기는 sim 이 이미 정한 움직임을 땅에 적기만 한다:
//   knock(id)            맞은 선수를 잠깐 따라가며, 발이 땅에 있고 빠르게 밀리는 동안 먼지와 뜯긴 잔디를 내고 바닥에 끌린 자국을 남긴다
//   thread(color, sec)   뺏은 순간부터 공을 따라가는 팀 색 줄 — 공이 누구에게 갔는지 눈으로 따라간다
//   limb                 때리는 손 · 차는 발의 획: 골반보다 빠르게 움직이는 끝마디가 지나간 길 (사건 없이 상태에서 읽는다)
//   recoil(id, speed)    골키퍼가 센 공을 받고 뒤로 밀린다 — 그림의 자리만 (sim 의 자리 · 결과는 그대로), 공은 장갑에서 눌린다
// 값은 BALANCE.feel.wake. 세계 시간으로 흐른다(정지 · 느린 화면을 같이 탄다). 프레임마다 만드는 객체는 없다.

import * as THREE from '../three.js';
import { BALANCE } from '../../data/index.js';
import { SHAPE } from './particles.js';
import { brush, scatter, puff } from './elements.js';
import { Trail } from './trails.js';

const W = BALANCE.feel.wake || { slots: 4, sec: 0.9, minSpeed: 1.5, everySec: 0.05, puff: 1.6, blades: 1.2, threadW: 0.16 };

export function createWake(fx) {
  const rows = [];
  for (let i = 0; i < W.slots; i++) rows.push({ id: -1, left: 0, next: 0, mark: false });
  const line = { on: false, t: 0, sec: 0, tr: new Trail(28) };
  const o = { dx: 0, dy: 0, dz: 0, scale: 1, world: true };      // 세계 시간: 정지 동안 먼지도 선다
  // 획: 두 사람까지, 손발 넷. 매 프레임 끝마디의 자리와 골반을 견준다
  const LIMBS = ['handL', 'handR', 'footL', 'footR'];
  const arcs = [0, 1].map(() => ({ id: -1, t: 0, w: 0, c: '', st: -1, tr: LIMBS.map(() => new Trail(20)), px: new Float64Array(4), py: new Float64Array(4), pz: new Float64Array(4), hx: 0, hz: 0 }));
  const v3 = new THREE.Vector3();
  const back = { id: -1, t: 0, d: 0, dx: 0, dz: 0 };
  let bvx = 0, bvz = 0;       // 공의 마지막 빠르기 (잡히기 앞)

  function widthOf(p) {
    const L = W.limb, a = p.act || {};
    if (p.state === 'strike') return a.counter ? L.counter : L[p.sub] || 0;
    if (p.state === 'kick') return a.band ? L.shot[a.band] || 0 : 0;
    if (p.state === 'aerial') return p.sub === 'volley' || p.sub === 'overhead' || p.sub === 'scissor' ? L.shot.full : 0;
    return 0;
  }

  function limbs(wdt, m, cam, now) {
    const actors = fx.ctx.chars && fx.ctx.chars.actors;
    if (!actors || !W.limb) return;
    if (wdt > 0) for (const p of m.players) {
      const w = widthOf(p);
      if (!w) continue;
      let q = arcs.find((x) => x.id === p.id);
      if (!q) { q = arcs.find((x) => x.id < 0); if (!q) continue; q.id = p.id; q.st = -1; for (const t of q.tr) t.reset(); }
      const act = actors[p.id], B = act && act.bones;
      const hips = B && B.get ? B.get('hips') : null;
      if (!hips) continue;
      q.t = now;
      const gold = p.state === 'kick' && p.act.band === 'perfect', c = gold ? '#FFD23C' : p.state === 'strike' ? '#FFE3B0' : '#FFFFFF';
      hips.getWorldPosition(v3);
      const hx = v3.x, hz = v3.z, first = q.st < 0;
      for (let i = 0; i < 4; i++) {
        const b = B.get(LIMBS[i]);
        if (!b) continue;
        b.getWorldPosition(v3);
        const rx = v3.x - hx, rz = v3.z - hz;
        const s = first ? 0 : Math.hypot(rx - q.px[i], v3.y - q.py[i], rz - q.pz[i]) / wdt;
        q.px[i] = rx; q.py[i] = v3.y; q.pz[i] = rz;
        if (s > W.limb.from && s < 60) { q.tr[i].style(W.limb.len, w * Math.min(1, s / 12), c, c, false, 0); q.tr[i].push(v3.x, v3.y, v3.z, now); }
      }
      q.st = 1;
    }
    for (const q of arcs) {
      if (q.id < 0) continue;
      for (const t of q.tr) t.draw(fx.streak, cam, now, NaN, 0, 0);
      if (now - q.t > W.limb.len) q.id = -1;
    }
  }

  /**
   * 연타 격돌: 앞선 쪽으로 골키퍼와 공이 조금씩 밀린다 (그림만 — 결과는 sim 이 연타 수로 정한다).
   * 판정이 나도 밀린 자리를 한 프레임에 되돌리지 않는다: 가장 눈여겨보는 순간에 공이 0.25 m 튀었다. SWAY_OUT 의 빠르기로 천천히 푼다
   */
  const SWAY_OUT = 6;
  let sway = 0, swayGk = -1;
  function lean(rdt, m) {
    const c = m.clash, live = !!(c && c.stage === 'struggle'), chars = fx.ctx.chars;
    if (live) swayGk = c.gk;
    sway += ((live ? c.bar || 0 : 0) - sway) * Math.min(1, rdt * (live ? 14 : SWAY_OUT));
    if (swayGk < 0 || !W.struggle) return;
    if (Math.abs(sway) < 0.01) { if (!live) { sway = 0; swayGk = -1; } return; }
    const a = chars && chars.actors && chars.actors[swayGk], gk = m.players[swayGk];
    if (!a || !a.root || !gk) return;
    const d = -m.teams[gk.team].dir * sway * W.struggle;      // + = 쏜 쪽이 앞선다 → 골문 쪽으로
    a.root.position.x += d;
    if (chars.ball) chars.ball.position.x += d;
  }

  /** 밀려난 골키퍼: 화면 자리만 옮긴다. 공을 안고 있으면 공도 함께 */
  function push(wdt, m) {
    if (back.id < 0) return;
    const R = W.recoil, chars = fx.ctx.chars, p = m.players[back.id], a = chars && chars.actors && chars.actors[back.id];
    back.t += wdt;
    if (!p || !a || !a.root || back.t > R.out + R.back) { back.id = -1; return; }
    const u = back.t < R.out ? 1 - (1 - back.t / R.out) ** 2 : 1 - (back.t - R.out) / R.back;
    const k = back.d * (back.t < R.out ? u : u * u * (3 - 2 * u));
    a.root.position.x += back.dx * k; a.root.position.z += back.dz * k;
    if (m.ball.owner === back.id && chars.ball) { chars.ball.position.x += back.dx * k; chars.ball.position.z += back.dz * k; }
    if (wdt > 0 && back.t < R.out && a.root.position.y < 0.2) {
      o.dx = back.dx; o.dz = back.dz;
      puff(fx, a.root.position.x, a.root.position.z, 1.5, fx.earthHex, 0.5, 1.6, 0.24, 0.8, 0.45, o);
    }
  }

  return {
    knock(id, k = 1) {
      if (!(id >= 0)) return;
      let r = rows[0];
      for (const q of rows) { if (q.id === id || q.id < 0) { r = q; break; } if (q.left < r.left) r = q; }
      r.id = id; r.left = W.sec * k; r.next = 0; r.mark = false;
    },
    thread(color, sec) {
      line.on = true; line.t = 0; line.sec = sec || 0.22;
      line.tr.reset(); line.tr.style(0.3, W.threadW, color, '#FFFFFF', false, 0);
    },
    recoil(id, speed, ev) {
      const R = W.recoil;
      if (!R || !(id >= 0) || !(speed >= R.from)) return;
      const n = Math.hypot(bvx, bvz);
      if (n < 1) return;
      const u = Math.min(1, (speed - R.from) / (R.to - R.from));
      back.id = id; back.t = 0; back.dx = bvx / n; back.dz = bvz / n; back.d = R.dist[0] + (R.dist[1] - R.dist[0]) * u;
      const view = fx.ctx.chars && fx.ctx.chars.ballView;
      if (view && view.hitSquash) view.hitSquash('glove', { vx: bvx, vy: 0, vz: bvz });
      fx.decals.skid(id, ev.x, ev.z, back.dx, back.dz);
    },
    reset() { for (const r of rows) r.id = -1; line.on = false; for (const q of arcs) q.id = -1; back.id = -1; sway = 0; swayGk = -1; },
    update(wdt, m, alpha, cam, now, rdt = wdt) {
      if (m) {
        if (m.ball.mode === 'free' || m.ball.mode === 'special') { if (Math.hypot(m.ball.vx, m.ball.vz) > 4) { bvx = m.ball.vx; bvz = m.ball.vz; } }
        limbs(wdt, m, cam, now); push(wdt, m); lean(rdt, m);
      }
      if (!m || !(wdt > 0)) { if (line.on && m) line.tr.draw(fx.streak, cam, now, NaN, 0, 0); return; }
      for (const r of rows) {
        if (r.id < 0) continue;
        r.left -= wdt;
        const p = m.players[r.id];
        if (!p || r.left <= 0) { r.id = -1; continue; }
        const v = Math.hypot(p.vx, p.vz);
        if (p.y > 0.12 || v < W.minSpeed || (p.state !== 'stagger' && p.state !== 'down' && p.state !== 'launched' && p.state !== 'stunned')) continue;
        if (!r.mark) { r.mark = true; fx.decals.skid(r.id, p.x, p.z, p.vx / v, p.vz / v); }
        r.next -= wdt;
        if (r.next > 0) continue;
        r.next = W.everySec;
        const k = Math.min(1.4, v / 5);
        o.dx = p.vx / v; o.dz = p.vz / v;
        puff(fx, p.x + o.dx * 0.2, p.z + o.dz * 0.2, W.puff * k, fx.earthHex, 0.5, 1.9 * k, 0.24, 0.6 * k + 0.25, 0.45, o);
        brush(fx.dust, '#4A2F1A', 0.95, 0.5, 0.2, 0.1, SHAPE.shard, 0.8, -14, true, true, 1);
        scatter(fx.dust, fx.n(W.blades * k), p.x + o.dx * 0.25, 0.08, p.z + o.dz * 0.25, 1.5, 3.2 + v * 0.4, o, 0.6, 1.8);
      }
      if (line.on) {
        line.t += wdt;
        const b = m.ball;
        if (line.t <= line.sec) {
          const px = b.px ?? b.x, py = b.py ?? b.y, pz = b.pz ?? b.z;
          line.tr.push(px + (b.x - px) * alpha, py + (b.y - py) * alpha, pz + (b.z - pz) * alpha, now);
        } else if (line.t > line.sec + 0.3) line.on = false;
        line.tr.draw(fx.streak, cam, now, NaN, 0, 0);
      }
    },
  };
}
