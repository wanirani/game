#!/usr/bin/env node
// tools/simtest/realism_probe.mjs — 팀 AI 의 "축구다움" 측정 (읽기만 한다 · 시뮬레이션을 바꾸지 않는다).
//
//   node tools/simtest/realism_probe.mjs [--matches 24] [--seed 1] [--half 120] [--sample 6]
//                                        [--json <파일>] [--snaps <폴더>] [--snap-matches 3] [--png] [--quiet]
//
// 화면 없는 AI 대 AI 경기를 팀 · 경기장 · 난이도를 돌려 가며 끝까지 돌리고, play 단계에서 sample 틱마다 두 팀을
// 공격(우리 공) · 수비(상대 공) · 흐른 공으로 나누어 잰다: 폭 · 깊이 · 가장 가까운 동료 · 공 5 m 안의 수 · 서 있음/걷기 ·
// 대형 자리(team.formSpot)에서의 거리 · 공으로 달려드는 수 · 패스 길 · 압박 · 골키퍼 자리. 사건으로는 패스(방향 · 길이 ·
// 결과) · 크로스 · 헤딩/발리 · 슛(거리 · 각) · 소유 사슬 · 자책골 · 격투(공에서 먼 싸움, 등 뒤 태클)를 센다.
// 끝에 "터무니없는 일" 검출기를 경기당 횟수로 낸다. --snaps 를 주면 고른 순간(공격 · 수비 · 전환 · 측면 · 최악의 뭉침)의
// 내려다본 그림(SVG → HTML, --png 면 Playwright 로 PNG)을 남긴다.
// 결정론: sim 을 그대로 돌리고 상태 · 사건 · team.js 의 역할 배열을 읽기만 한다.

import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { loadData, listTeams, listPitches, BALANCE } from '../../src/data/index.js';
import { lineX, midX, wideZ } from '../../src/data/fieldmap.js';
import * as sim from '../../src/sim/index.js';
import { formSpot, ROLE_OF, TX, TZ } from '../../src/sim/ai/team.js';
import { ROLE, PLAN } from '../../src/sim/ai/util.js';
const PLAN_NAMES = Object.keys(PLAN).sort((a, b) => PLAN[a] - PLAN[b]);

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const F = BALANCE.field;
const L = F.halfLength;
// 지표 구역의 경계 (44 × 28 기준 값을 지금 크기로, FOOTBALL2 1.3 — 기준 크기에선 숫자 그대로)
const ZN = {
  box: lineX(15), corner: lineX(17), crossTo: lineX(14), ownBox: lineX(-12), crossFrom: midX(8),
  z7: wideZ(7), z75: wideZ(7.5), z8: wideZ(8), touch: wideZ(11.5),
};
const W = F.halfWidth;
const THIRD = L - (2 * L) / 3;           // 7.33: 팀 좌표에서 상대 3분의 1 이 시작하는 x′ (우리 3분의 1 은 x′ < −7.33)
const ROLE_NAMES = Object.keys(ROLE).sort((a, b) => ROLE[a] - ROLE[b]);
const ROLE_SHORT = { FORM: 'F', CHASE: 'Ch', PRESS: 'Pr', COVER: 'Cv', MARK: 'Mk', SUPPORT: 'Sp', RUN: 'Rn', CARRY: 'Ca', RECEIVE: 'Rc', OUTLET: 'Ou', BOX: 'Bx', LAST: 'La', AIR: 'Ai', SECOND: 'Se' };
const DOWN = new Set(['down', 'knockdown', 'getup', 'launched', 'stagger', 'stun', 'out']);
const DIFFS = ['easy', 'normal', 'hard', 'legend'];
const DIFF_PAIRS = [['normal', 'normal'], ['easy', 'easy'], ['hard', 'hard'], ['legend', 'legend'], ['normal', 'hard'], ['easy', 'normal'], ['hard', 'legend'], ['legend', 'normal']];

// ── 인자 ───────────────────────────────────────────────────────────────────────

function parseArgs(argv) {
  const o = { matches: 24, seed: 1, half: 120, sample: 6, json: null, snaps: null, snapMatches: 3, png: false, quiet: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const v = () => argv[++i];
    switch (a) {
      case '--matches': o.matches = Number(v()); break;
      case '--seed': o.seed = Number(v()); break;
      case '--half': o.half = Number(v()); break;
      case '--sample': o.sample = Number(v()); break;
      case '--json': o.json = v(); break;
      case '--snaps': o.snaps = v(); break;
      case '--snap-matches': o.snapMatches = Number(v()); break;
      case '--png': o.png = true; break;
      case '--quiet': o.quiet = true; break;
      default: process.stderr.write(`realism_probe: 모르는 인자 ${a}\n`); process.exit(2);
    }
  }
  return o;
}

// ── 모으개 ─────────────────────────────────────────────────────────────────────

/** 이름별 합 · 수 · (원하면) 값 목록. */
class Acc {
  constructor() { this.m = new Map(); }
  add(k, v, keep = false) {
    let e = this.m.get(k);
    if (!e) { e = { s: 0, n: 0, v: keep ? [] : null }; this.m.set(k, e); }
    e.s += v; e.n += 1;
    if (e.v) e.v.push(v);
  }
  mean(k) { const e = this.m.get(k); return e && e.n ? e.s / e.n : NaN; }
  n(k) { const e = this.m.get(k); return e ? e.n : 0; }
  sum(k) { const e = this.m.get(k); return e ? e.s : 0; }
  pct(k, q) {
    const e = this.m.get(k);
    if (!e || !e.v || !e.v.length) return NaN;
    const a = e.v.slice().sort((x, y) => x - y);
    return a[Math.min(a.length - 1, Math.floor(q * a.length))];
  }
}

/** 이름별 셈. */
class Cnt {
  constructor() { this.m = new Map(); }
  inc(k, d = 1) { this.m.set(k, (this.m.get(k) || 0) + d); }
  get(k) { return this.m.get(k) || 0; }
}

function freshG() {
  return {
    S: { att: new Acc(), def: new Acc(), loose: new Acc(), all: new Acc() },   // 표본 지표 (팀 · 국면)
    byDiff: Object.fromEntries(DIFFS.map((d) => [d, new Acc()])),
    byTeam: new Map(),
    C: new Cnt(),            // 사건 셈 (경기 전체)
    E: new Acc(),            // 사건 값 (거리 · 각 · 사슬 길이 …)
    roles: { att: new Cnt(), def: new Cnt(), loose: new Cnt() },
    pressZone: new Acc(),    // 공 가진 선수 자리(3분의 1 × 측면/가운데)별 압박
    matches: [],
    ownGoals: [],
  };
}
let G = freshG();
/** realism suite (tools/simtest/realism.mjs) 가 쓰는 창구: 모으개를 비우고, 지금 모은 것을 읽는다. */
export function resetProbe() { G = freshG(); }
export function probeData() { return G; }
function teamAcc(id) { if (!G.byTeam.has(id)) G.byTeam.set(id, new Acc()); return G.byTeam.get(id); }

// ── 기하 ───────────────────────────────────────────────────────────────────────

const dirOf = (t) => (t === 0 ? 1 : -1);
const hyp = (dx, dz) => Math.sqrt(dx * dx + dz * dz);
const isField = (p) => !p.isGK && p.state !== 'out';
const SPOT = { x: 0, z: 0 };
const deg = (r) => (r * 180) / Math.PI;

function segDist(px, pz, ax, az, bx, bz) {
  const dx = bx - ax; const dz = bz - az;
  const l2 = dx * dx + dz * dz || 1e-9;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / l2));
  return hyp(px - (ax + dx * t), pz - (az + dz * t));
}

/** 공 가진 c 에서 q 로 가는 땅볼 길이 열려 있는가 (상대가 길에서 1.0 m 밖 · 받는 사람 2.5 m 앞까지만 본다). */
function laneOpen(match, c, q) {
  const d = hyp(q.x - c.x, q.z - c.z);
  for (const o of match.players) {
    if (o.team === c.team || o.state === 'out') continue;
    const along = ((o.x - c.x) * (q.x - c.x) + (o.z - c.z) * (q.z - c.z)) / (d || 1e-9);
    if (along < 0.5 || along > d - 0.5) continue;
    if (segDist(o.x, o.z, c.x, c.z, q.x, q.z) < 1.0) return false;
  }
  return true;
}

function zoneOf(xr) { return xr < -THIRD ? 'own' : xr > THIRD ? 'att' : 'mid'; }

// ── 경기 하나 ──────────────────────────────────────────────────────────────────

export function pairing(i, o, teams, pitches) {
  const n = teams.length;
  const home = teams[i % n];
  let away = teams[(3 * i + 1) % n];
  if (away === home) away = teams[(3 * i + 2) % n];
  const pitch = pitches[(5 * i + 2) % pitches.length];
  const difficulty = DIFF_PAIRS[(Math.floor(i / n) + i) % DIFF_PAIRS.length].slice();
  return { home, away, pitch, seed: o.seed + i, difficulty, halfSeconds: o.half, headless: true, humans: [], debug: false };
}

export function runMatch(cfg, o, snapOn) {
  const match = sim.createMatch(cfg);
  const S = o.sample;
  const MC = new Cnt();                   // 이 경기의 셈 (검출기 · 사건)
  const MA = new Acc();                   // 이 경기의 값
  const run = match.players.map(() => ({ idle: 0, far: 0, corner: 0, idleT: 0, farT: 0, still: 0 }));
  const hog = { id: -1, t: 0, counted: false };
  let playTicks = 0;
  let sinceKick = 0;
  let pass = null;                        // 결과를 기다리는 패스
  const passSeq = [];                     // 핑퐁 보기 (최근 패스의 [by, to])
  let chain = null;                       // { team, t0, passes, shots, how }
  let lastShot = [null, null];
  let lastCross = [null, null];
  let air = null;                         // D11: 떠 있는 크로스 { by, team, t, x, z } — 처음 닿은 사람을 가른다
  const loftedCross = [null, null];       // 띄운 크로스(pass kind 'cross')의 틱 · 90틱 안에 슛이 나왔는가
  const snaps = snapOn ? makeSnapper(match) : null;
  let pressWatch = null;                  // { team, t0 } 새 소유: 상대가 2.5 m 안에 들 때까지
  const touches = [];                     // 최근 공 닿음 (자책골 풀이)
  let lastParry = null;
  let corner = null;                      // { id, t0 } 공 가진 선수가 구석(x′>15, |z|>7)에 들어간 때

  function closeChain(endHow) {
    if (!chain) return;
    const len = match.simTick - chain.t0;
    G.E.add('chainTicks', len, true);
    G.E.add('chainPasses', chain.passes, true);
    G.C.inc(`chainEnd:${endHow}`);
    G.C.inc(`chainPassBin:${chain.passes >= 5 ? '5+' : chain.passes >= 3 ? '3-4' : String(chain.passes)}`);
    if (chain.shots > 0) G.C.inc('chainsWithShot');
    G.C.inc('chains');
    chain = null;
  }

  function resolvePass(res, tick) {
    if (!pass) return;
    G.C.inc(`passOut:${res}`);
    if (res === 'intercepted' && tick - pass.tick <= 30) { G.C.inc('passStraightToOpp'); MC.inc('passStraightToOpp'); }
    if (pass.cross) G.C.inc(`crossOut:${res}`);
    pass = null;
  }

  /** 크로스에 처음 닿은 사람 (PLAY3 3.3 의 D11): 5 m 안에서 상대 필드 선수 = 막힘, 그 뒤는 우리 필드 선수 · 골키퍼 · 상대 · 200틱 안에 아무도 없음. */
  function crossFirst(ev) {
    const late = match.simTick - air.t > 200;
    const id = ev.type === 'possession' ? ev.player : ev.type === 'ballBody' ? ev.victim : ev.type === 'kick' ? ev.by : ev.type === 'catch' || ev.type === 'parry' ? ev.by : -1;
    const q = id >= 0 ? match.players[id] : null;
    if (!q || (ev.type === 'kick' && id === air.by && match.simTick - air.t < 2)) { if (late) { G.C.inc('crossFirst:none'); air = null; } return; }
    const d = hyp(match.ball.x - air.x, match.ball.z - air.z);
    G.C.inc(`crossFirst:${q.isGK ? 'gk' : q.team !== air.team ? (d < 5 ? 'blocked' : 'opp') : id !== air.by ? 'mate' : 'self'}`);
    air = null;
  }

  function onEvents() {
    for (const ev of match.events) {
      if (ev.type === 'pass' && ev.kind === 'cross') { air = { by: ev.by, team: match.players[ev.by].team, t: match.simTick, x: ev.x, z: ev.z }; G.C.inc('crossFirst:n'); } else if (air) crossFirst(ev);
      switch (ev.type) {
        case 'kickoff': sinceKick = 0; closeChain('kickoff'); break;
        case 'pass': {
          const p = match.players[ev.by];
          const t = p.team; const dir = dirOf(t);
          if (pass) resolvePass('superseded', match.simTick);
          const xr = ev.x * dir; const txr = ev.tx * dir;
          const dx = (ev.tx - ev.x) * dir; const dz = ev.tz - ev.z;
          const len = hyp(dx, dz);
          const ang = deg(Math.atan2(Math.abs(dz), dx));     // 0 = 곧장 앞, 180 = 곧장 뒤
          const dirCat = len < 0.5 ? 'side' : ang < 50 ? 'fwd' : ang > 130 ? 'back' : 'side';
          const lenCat = len < 6 ? '<6' : len < 12 ? '6-12' : len < 20 ? '12-20' : '20+';
          G.C.inc('passes'); G.C.inc(`passKind:${ev.kind}`); G.C.inc(`passDir:${dirCat}`); G.C.inc(`passLen:${lenCat}`);
          if (!p.isGK) {
            let nd = 99; for (const op of match.players) if (op.team !== t && op.state !== 'out') nd = Math.min(nd, hyp(op.x - p.x, op.z - p.z));
            const pr = nd < 2.5 ? 'pressed' : 'free';
            G.C.inc(`passDirBy:${pr}:${dirCat}`); G.C.inc(`passBy:${pr}`);
            // 앞으로 열린 동료가 있었는데도 뒤/옆으로 줬는가
            if (dirCat !== 'fwd') {
              let fwdOpen = false;
              for (const q of match.players) {
                if (q.team !== t || q === p || !isField(q)) continue;
                const d = hyp(q.x - p.x, q.z - p.z);
                if (d < 4 || d > 20 || (q.x - p.x) * dir < 3) continue;
                let free = true; for (const op of match.players) if (op.team !== t && op.state !== 'out' && hyp(op.x - q.x, op.z - q.z) < 3) free = false;
                if (free && laneOpen(match, p, q)) fwdOpen = true;
              }
              if (fwdOpen) G.C.inc(`passNotFwdDespiteOpen:${pr}`);
            }
          }
          G.C.inc(`passZone:${zoneOf(xr)}`);
          G.E.add('passLen', len, true); G.E.add('passProgress', dx, true);
          if (ev.to < 0) { G.C.inc('passToNobody'); MC.inc('passToNobody'); }
          // 받을 사람 없는 AI 패스 (머리 걷어내기 · 헤딩 패스는 뺀다 — 일부러 비운 곳으로 보낸 공)
          if (ev.to < 0 && ev.kind !== 'headerPass' && p.ctrl === -1) { G.C.inc('passToNobodyAI'); MC.inc('passToNobodyAI'); }
          if (ev.kind === 'cross') { G.C.inc('loftedCrosses'); MC.inc('loftedCrosses'); loftedCross[t] = { tick: match.simTick, shot: false }; }
          if (p.ctrl === -1 && !p.isGK && ev.kind !== 'headerPass') G.C.inc('aiPasses');
          let marked = false;
          if (ev.to >= 0) {
            const q = match.players[ev.to];
            for (const op of match.players) if (op.team !== t && op.state !== 'out' && hyp(op.x - q.x, op.z - q.z) < 1.5) marked = true;
            if (q.isGK && ev.kind !== 'gkThrow') G.C.inc('passBackToGK');
          }
          if (marked) G.C.inc('passToMarked');
          if (xr < -THIRD && dirCat === 'back' && ev.kind !== 'gkThrow' && !(ev.to >= 0 && match.players[ev.to].isGK)) { G.C.inc('riskyBackPassOwnThird'); MC.inc('riskyBackPassOwnThird'); }
          const cross = xr >= ZN.crossFrom && Math.abs(ev.z) >= ZN.z7 && txr >= ZN.crossTo && Math.abs(ev.tz) <= ZN.z75 && ev.kind !== 'gkThrow';
          if (cross) { G.C.inc('crosses'); G.C.inc(`crossKind:${ev.kind}`); MC.inc('crosses'); lastCross[t] = match.simTick; }
          if (xr >= THIRD && Math.abs(ev.z) >= 7) G.C.inc('passesFromWideAttThird');
          if (xr >= THIRD) G.C.inc('passesFromAttThird');
          // 핑퐁: 같은 두 사람이 네 번 넘게 주고받음
          passSeq.push([ev.by, ev.to]);
          if (passSeq.length > 4) passSeq.shift();
          if (passSeq.length === 4) {
            const [a, b2, c, d] = passSeq;
            if (a[0] === c[0] && a[1] === c[1] && b2[0] === d[0] && b2[1] === d[1] && a[0] === b2[1] && a[1] === b2[0]) { MC.inc('pingPong4'); G.C.inc('pingPong4'); passSeq.length = 0; }
          }
          pass = { team: t, by: ev.by, to: ev.to, tick: match.simTick, cross };
          if (corner && corner.id === ev.by) { G.C.inc(`cornerOut:pass${cross ? '-cross' : ''}`); G.E.add('cornerTicks', match.simTick - corner.t0, true); corner = null; }
          if (snaps && cross) snaps.want('cross', 50);
          break;
        }
        case 'passDone':
          if (pass && pass.by === ev.by) resolvePass(ev.to === pass.to ? 'done' : 'otherMate', match.simTick);
          if (chain && match.players[ev.by].team === chain.team) chain.passes++;
          break;
        case 'possession': {
          if (pass) {
            if (ev.team !== pass.team) resolvePass('intercepted', match.simTick);
            else if (ev.player !== pass.to) resolvePass('otherMate', match.simTick);
          }
          if (corner && ev.player !== corner.id) { G.C.inc(ev.team !== match.players[corner.id].team ? 'cornerOut:lost' : 'cornerOut:mateTook'); G.E.add('cornerTicks', match.simTick - corner.t0, true); corner = null; }
          if (ev.prevTeam !== ev.team) {
            if (chain && chain.team !== ev.team) closeChain(ev.how);
            if (!chain) chain = { team: ev.team, t0: match.simTick, passes: 0, shots: 0 };
            G.C.inc(`gainHow:${ev.how}`);
            if (ev.how !== 'kickoff' && !match.players[ev.player].isGK) pressWatch = { team: ev.team, t0: match.simTick, player: ev.player };
            if (snaps && (ev.how === 'steal' || ev.how === 'intercept')) snaps.want('transition', 40);
          } else if (!chain) chain = { team: ev.team, t0: match.simTick, passes: 0, shots: 0 };
          break;
        }
        case 'shot': {
          const t = ev.team; const dir = dirOf(t);
          const xr = ev.x * dir;
          const d = hyp(L - xr, ev.z);
          const ang = deg(Math.atan2(Math.abs(ev.z), Math.max(0.01, L - xr)));
          G.C.inc('shots'); G.C.inc(`shotKind:${ev.kind}`);
          if (ev.onTarget) G.C.inc('shotsOnTarget');
          G.E.add('shotDist', d, true); G.E.add('shotAng', ang, true);
          G.C.inc(`shotDist:${d < 8 ? '<8' : d < 12 ? '8-12' : d < 16 ? '12-16' : d < 20 ? '16-20' : d < 28 ? '20-28' : '28+'}`);
          G.C.inc(`shotAng:${ang < 20 ? '<20' : ang < 40 ? '20-40' : ang < 60 ? '40-60' : '60+'}`);
          if (xr < 0) { G.C.inc('shotsOwnHalf'); MC.inc('shotsOwnHalf'); }
          if (d > 22 || ang > 65) { G.C.inc('shotsPoorPosition'); MC.inc('shotsPoorPosition'); }
          if (lastCross[t] != null && match.simTick - lastCross[t] <= 90) G.C.inc('shotsWithin90AfterCross');
          { const lc = loftedCross[t]; if (lc && !lc.shot && match.simTick - lc.tick <= 90) { lc.shot = true; G.C.inc('loftedCrossShots'); } }
          if (ev.kind === 'header' || ev.kind === 'volley' || ev.kind === 'overhead') { G.C.inc('aerialShots'); MC.inc('aerialShots'); }
          if (ev.kind === 'normal') {
            G.C.inc('normalShots');
            if (ev.onTarget) G.C.inc('normalShotsOnTarget');
            if (d >= 12) G.C.inc('normalShots12');
            if (xr < 0) { G.C.inc('normalShotsOwnHalf'); MC.inc('normalShotsOwnHalf'); }
          }
          lastShot[t] = { tick: match.simTick, d, ang, by: ev.by };
          if (corner && corner.id === ev.by) { G.C.inc('cornerOut:shot'); G.E.add('cornerTicks', match.simTick - corner.t0, true); corner = null; }
          if (chain && chain.team === t) chain.shots++;
          break;
        }
        case 'special': {
          if (ev.phase !== 'release' || (ev.kind !== 'shot' && ev.kind !== 'ultimate')) break;
          const dir = dirOf(ev.team);
          const xr = ev.x * dir; const d = hyp(L - xr, ev.z);
          G.C.inc('specialShots'); G.E.add('specialShotDist', d, true);
          if (xr < 0) { G.C.inc('specialShotsOwnHalf'); MC.inc('specialShotsOwnHalf'); }
          { const lc = loftedCross[ev.team]; if (lc && !lc.shot && match.simTick - lc.tick <= 90) { lc.shot = true; G.C.inc('loftedCrossShots'); } }
          lastShot[ev.team] = { tick: match.simTick, d, ang: deg(Math.atan2(Math.abs(ev.z), Math.max(0.01, L - xr))), by: ev.by, special: true };
          if (chain && chain.team === ev.team) chain.shots++;
          break;
        }
        case 'kick': {
          touches.push({ what: 'kick', by: ev.by, team: ev.team, kind: ev.kind + (ev.cls ? '/' + ev.cls : ''), x: ev.x, z: ev.z, tick: match.simTick });
          if (touches.length > 12) touches.splice(0, touches.length - 12);
          if (ev.cls === 'header') { G.C.inc('headers'); MC.inc('headers'); }
          if (ev.cls === 'volley') { G.C.inc('volleys'); MC.inc('volleys'); }
          if (ev.kind === 'clear') {
            G.C.inc('clears');
            const dir = dirOf(ev.team);
            if (ev.vx * dir < 0) G.C.inc('clearsBackward');
          }
          if (ev.kind === 'gkThrow' || ev.kind === 'gkPunt') G.C.inc(`gk:${ev.kind}`);
          // 자기 골문 쪽으로 빠르게: 자기 진영 3분의 1 에서 찬 공이 자기 골문 입을 향해 12 m/s 넘게
          {
            const dir = dirOf(ev.team);
            const xr = ev.x * dir; const vxr = ev.vx * dir;
            if (xr < -THIRD && vxr < -3 && ev.speed > 12 && ev.kind !== 'gkThrow' && ev.kind !== 'gkPunt') {
              const t = (-L - xr) / vxr;          // 골라인까지 (초)
              const zAt = ev.z + ev.vz * t;
              if (t > 0 && t < 2.5 && Math.abs(zAt) < F.goal.halfWidth + 0.5) { G.C.inc('kicksTowardOwnGoal'); MC.inc('kicksTowardOwnGoal'); }
            }
          }
          break;
        }
        case 'goal': {
          G.C.inc('goals'); MC.inc('goals');
          if (ev.own) {
            G.C.inc('ownGoals'); MC.inc('ownGoals');
            if (lastParry && lastParry.team !== ev.team && match.simTick - lastParry.tick <= 90) G.C.inc('ownGoalsWithin90AfterOwnGkParry');
            const tl = touches.slice(-4).map((x) => `${x.what}:${match.players[x.by] ? match.players[x.by].slot : '-'}(t${x.team})${x.kind ? '/' + x.kind : ''}@${x.x.toFixed(1)},${x.z.toFixed(1)} -${match.simTick - x.tick}t`).join(' > ');
            G.ownGoals.push(`seed ${cfg.seed} ${cfg.home}-${cfg.away} ${cfg.pitch} scoring team ${ev.team} (${match.teams[ev.team].id}): ${tl}`);
          }
          if (ev.special) G.C.inc('goalsSpecial');
          const ls = lastShot[ev.team];
          if (!ev.own && ls && match.simTick - ls.tick <= 240) { G.E.add(ls.special ? 'goalSpecialShotDist' : 'goalShotDist', ls.d, true); }
          if (chain && chain.team === ev.team) closeChain('goal'); else closeChain('conceded');
          resolvePass('goal', match.simTick);
          break;
        }
        case 'swing': {
          G.C.inc(`swing:${ev.kind}`);
          const p = match.players[ev.by];
          const b = match.ball;
          const dBall = hyp(b.x - p.x, b.z - p.z);
          if (ev.kind === 'slide' || ev.kind === 'barge') {
            // 공 가진 상대가 3.5 m 안이면: 겨냥 오차(휘두른 방향 대 공 방향)와 등 뒤에서인가
            if (b.mode === 'owned' && match.players[b.owner].team !== p.team && dBall < 3.5) {
              const c = match.players[b.owner];
              const ax = Math.atan2(ev.dx, ev.dz); const bx = Math.atan2(b.x - p.x, b.z - p.z);
              let e = Math.abs(ax - bx); if (e > Math.PI) e = 2 * Math.PI - e;
              G.E.add(`${ev.kind}AimErrDeg`, deg(e), true);
              const behind = Math.sin(c.yaw) * ev.dx + Math.cos(c.yaw) * ev.dz > 0.5;
              if (behind) G.C.inc(`${ev.kind}FromBehind`);
              G.C.inc(`${ev.kind}OnCarrier`);
            } else G.C.inc(`${ev.kind}NoCarrierNear`);
          }
          break;
        }
        case 'hit': {
          if (ev.source !== 'strike' && ev.source !== 'barge' && ev.source !== 'slide') break;
          const b = match.ball;
          const a = match.players[ev.attacker];
          if (hyp(b.x - a.x, b.z - a.z) > 6.5 && !ev.hadBall) { G.C.inc('hitsAwayFromBall'); MC.inc('hitsAwayFromBall'); }
          G.C.inc('hits');
          break;
        }
        case 'tackle': G.C.inc(`tackle:${ev.result}`); break;
        case 'ballBody': touches.push({ what: ev.block ? 'block' : 'body', by: ev.victim, team: match.players[ev.victim] ? match.players[ev.victim].team : -1, x: ev.x, z: ev.z, tick: match.simTick }); break;
        case 'parry': {
          touches.push({ what: 'parry', by: ev.gk, team: match.players[ev.gk].team, x: ev.x, z: ev.z, tick: match.simTick });
          const dir = dirOf(match.players[ev.gk].team);
          G.C.inc('parries');
          if (ev.vx * dir < 0) G.C.inc('parryTowardOwnGoal');
          lastParry = { tick: match.simTick, team: match.players[ev.gk].team, back: ev.vx * dir < 0 };
          break;
        }
        case 'catch': touches.push({ what: 'catch', by: ev.gk, team: match.players[ev.gk].team, x: ev.x, z: ev.z, tick: match.simTick }); break;
        case 'knockdown': G.C.inc('knockdowns'); break;
        case 'dropBall': G.C.inc('dropBalls'); MC.inc('dropBalls'); break;
        case 'save':
          G.C.inc('saves');
          // 손끝 스침(fingertip)도 parry 사건을 낸다 — 슛 방향을 조금 꺾어 골라인 밖으로 보내는 것이라 "뒤로 쳐냄" 셈에서 뺀다
          if (ev.kind === 'fingertip' && lastParry && lastParry.tick === match.simTick) { G.C.inc('fingertipParries'); if (lastParry.back) G.C.inc('fingertipBack'); }
          break;
        case 'steal': G.C.inc(`steal:${ev.how}`); break;
        default: break;
      }
    }
  }

  function sample() {
    const b = match.ball;
    const owner = (b.mode === 'owned' || b.mode === 'held') ? b.owner : -1;
    const ownerTeam = owner >= 0 ? match.players[owner].team : -1;
    let swarmAll = 0;
    for (const p of match.players) if (isField(p) && hyp(p.x - b.x, p.z - b.z) < 5) swarmAll++;
    if (swarmAll >= 6) { G.C.inc('swarm6Samples'); MC.inc('swarm6Samples'); }
    G.C.inc('samples');
    if (snaps) snaps.observe(swarmAll);
    if (pressWatch) {
      if (owner < 0 || ownerTeam !== pressWatch.team) pressWatch = null;
      else {
        const c = match.players[owner];
        let nd = 99; for (const o2 of match.players) if (o2.team !== c.team && o2.state !== 'out') nd = Math.min(nd, hyp(o2.x - c.x, o2.z - c.z));
        const dt = match.simTick - pressWatch.t0;
        if (nd < 2.5) { G.E.add('pressDelayTicks', dt, true); pressWatch = null; } else if (dt > 180) { G.C.inc('noPressIn3s'); MC.inc('noPressIn3s'); pressWatch = null; }
      }
    }
    for (let t = 0; t < 2; t++) {
      const dir = dirOf(t);
      const ph = ownerTeam === t ? 'att' : ownerTeam === 1 - t ? 'def' : 'loose';
      const attackFlag = ph === 'att' || (ph === 'loose' && b.lastTouchTeam === t);
      const A = G.S[ph]; const Aall = G.S.all;
      const diff = match.cfg.difficulty[t];
      const AD = G.byDiff[diff]; const AT = teamAcc(match.teams[t].id);
      const add = (k, v, keep = false) => { A.add(k, v, keep); Aall.add(k, v, keep); AD.add(`${ph}:${k}`, v); AT.add(`${ph}:${k}`, v); };
      const F4 = match.players.filter((p) => p.team === t && isField(p));
      if (F4.length < 2) continue;
      const bxr = b.x * dir;
      let zmin = 99; let zmax = -99; let xmin = 99; let xmax = -99; let cx = 0;
      let near5 = 0; let chasers = 0; let ahead = 0; let goalSide = 0; let goalSideD = 0; let overlap = 0;
      const ballGoalD = hyp(bxr + L, b.z);
      let nnSum = 0; let slotSum = 0; let slotFar = 0;
      let stand = 0; let walk = 0; let sprint = 0; let down = 0;
      for (const p of F4) {
        const xr = p.x * dir;
        zmin = Math.min(zmin, p.z); zmax = Math.max(zmax, p.z); xmin = Math.min(xmin, xr); xmax = Math.max(xmax, xr); cx += xr;
        const db = hyp(p.x - b.x, p.z - b.z);
        if (db < 5) near5++;
        if (xr > bxr + 1) ahead++;
        if (xr < bxr - 0.5) goalSide++;
        if (hyp(xr + L, p.z) < ballGoalD - 0.5) goalSideD++;
        let nn = 99;
        for (const q of F4) if (q !== p) nn = Math.min(nn, hyp(q.x - p.x, q.z - p.z));
        nnSum += nn;
        formSpot(p, b.x, b.z, attackFlag, SPOT);
        const sd = hyp(p.x - SPOT.x, p.z - SPOT.z);
        slotSum += sd;
        if (sd > 10) slotFar++;
        const role = ROLE_OF[p.id];
        G.roles[ph].inc(ROLE_NAMES[role] || String(role));
        if (DOWN.has(p.state)) down++;
        else if (p.speed < 0.5) stand++;
        else if (p.speed < 2.6) walk++;
        if (p.sprinting) sprint++;
        if (db > 2.5 && p.speed > 3.5 && !p.hasBall) {
          const c = ((b.x - p.x) * p.vx + (b.z - p.z) * p.vz) / (db * p.speed);
          if (c > 0.85) chasers++;
        }
        // 오래 서 있음(공에서 멀고 자리에서 먼데) · 자리에서 아주 멂 · 구석
        const r = run[p.id];
        const freeMove = p.state === 'idle' || p.state === 'move';
        if (freeMove && p.speed < 0.5 && sd > 6 && db > 6 && role !== ROLE.MARK) r.idle += S; else r.idle = 0;
        if (r.idle >= 180 && r.idle < 180 + S) { MC.inc('idleFarFromSlot3s'); G.C.inc('idleFarFromSlot3s'); }
        if (sd > 12 && role !== ROLE.PRESS && role !== ROLE.CHASE && role !== ROLE.CARRY && role !== ROLE.RECEIVE) r.far += S; else r.far = 0;
        if (r.far >= 180 && r.far < 180 + S) { MC.inc('outOfShape3s'); G.C.inc('outOfShape3s'); }
        // 같은 검출을 team.js 가 준 이번 틱의 자리(TX · TZ — 역할의 목표)로 (GAMEPLAY_SPEC §6.2 R23 · R24 "새 목표로 잰다")
        const td = hyp(p.x - TX[p.id], p.z - TZ[p.id]);
        if (freeMove && p.speed < 0.5 && td > 6 && db > 6) r.idleT += S; else r.idleT = 0;
        if (r.idleT >= 180 && r.idleT < 180 + S) { MC.inc('idleFarFromTarget3s'); G.C.inc('idleFarFromTarget3s'); }
        // D3 제자리 서 있기 (PLAY3 3.3): 역할의 자리에서 3 m 넘게 떨어진 채 3초 넘게 0.3 m/s 아래. 조종 선수는 뺀다
        if (freeMove && p.ctrl === -1 && !p.hasBall && p.speed < 0.3 && td > 3) r.still += S; else r.still = 0;
        if (r.still >= 180 && r.still < 180 + S) { MC.inc('standOffTarget3s'); G.C.inc('standOffTarget3s'); }
        if (td > 12 && role !== ROLE.PRESS && role !== ROLE.CHASE && role !== ROLE.CARRY && role !== ROLE.RECEIVE) r.farT += S; else r.farT = 0;
        if (r.farT >= 180 && r.farT < 180 + S) { MC.inc('outOfShapeT3s'); G.C.inc('outOfShapeT3s'); }
      }
      for (let i = 0; i < F4.length; i++) for (let j = i + 1; j < F4.length; j++) {
        const p = F4[i]; const q = F4[j];
        if (hyp(p.x - q.x, p.z - q.z) < 2 && hyp(p.x - b.x, p.z - b.z) > 5 && hyp(q.x - b.x, q.z - b.z) > 5) overlap++;
      }
      const n = F4.length;
      add('width', zmax - zmin, true);
      add('depth', xmax - xmin, true);
      add('centroidX', cx / n);
      add('centroidMinusBallX', cx / n - bxr);
      add('nearestMate', nnSum / n, true);
      add('near5', near5);
      add('near5ge3', near5 >= 3 ? 1 : 0);
      add('chasers', chasers);
      add('chasersGe3', chasers >= 3 ? 1 : 0);
      add('aheadOfBall', ahead);
      add('goalSide', goalSide);
      add('goalSideD', goalSideD);
      add('overlapPairs', overlap);
      add('slotDist', slotSum / n, true);
      add('slotFar10', slotFar / n);
      add('stand', stand / n);
      add('walk', walk / n);
      add('sprint', sprint / n);
      add('down', down / n);
      let stam = 0; let exh = 0; for (const p of F4) { stam += p.stamina; if (p.exhausted) exh++; }
      add('stamina', stam / n); add('exhausted', exh / n);
      if (ph === 'def' && owner >= 0) {
        const c = match.players[owner];
        const cxr = c.x * dir;
        let nd = 99; let w3 = 0; let w5 = 0;
        for (const p of F4) { const d = hyp(p.x - c.x, p.z - c.z); nd = Math.min(nd, d); if (d < 3) w3++; if (d < 5) w5++; }
        add('carrierNearestDef', nd, true);
        add('defWithin3', w3);
        add('defWithin5ge3', w5 >= 3 ? 1 : 0);
        const zone = `${zoneOf(-cxr)}${Math.abs(c.z) > 8 ? '-wide' : '-cent'}`;   // 상대 공: 우리 프레임의 3분의 1 (own = 우리 진영 깊은 곳)
        G.pressZone.add(`${zone}:near`, nd); G.pressZone.add(`${zone}:w3`, w3);
        if (bxr < 0) {
          add('noGoalSideInOwnHalf', goalSide === 0 ? 1 : 0);
          add('noGoalSideDInOwnHalf', goalSideD === 0 ? 1 : 0);
          const df = match.players[t * 5 + 1];
          if (df.state !== 'out') add('dfUpfieldInOwnHalf', df.x * dir > bxr + 3 ? 1 : 0);
          if (goalSideD === 0) { MC.inc('noGoalSideSamples'); G.C.inc('noGoalSideSamples'); }
        }
        if (bxr < -THIRD) {
          let inBox = 0;
          for (const p of F4) if (p.x * dir < ZN.ownBox && Math.abs(p.z) < ZN.z8) inBox++;
          add('boxEmptyBallInOwnThird', inBox === 0 ? 1 : 0);
          if (inBox === 0) { MC.inc('boxEmptySamples'); G.C.inc('boxEmptySamples'); }
        }
        // 상대 공일 때 대인: 우리 진영의 공 없는 상대가 4 m 넘게 비어 있는 비율
        let opp = 0; let free = 0;
        for (const o2 of match.players) {
          if (o2.team === t || !isField(o2) || o2.id === owner) continue;
          if (o2.x * dir > 4) continue;
          opp++;
          let m = 99; for (const p of F4) m = Math.min(m, hyp(p.x - o2.x, p.z - o2.z));
          if (m > 4) free++;
        }
        if (opp) add('unmarkedOppOwnHalf', free / opp);
      }
      if (ph === 'att' && owner >= 0 && !match.players[owner].isGK) {
        const c = match.players[owner];
        const cxr = c.x * dir;
        let opts = 0; let fwd = 0;
        for (const q of F4) {
          if (q === c) continue;
          const d = hyp(q.x - c.x, q.z - c.z);
          if (d < 4 || d > 20) continue;
          if (!laneOpen(match, c, q)) continue;
          opts++;
          if (q.x * dir > cxr + 1) fwd++;
        }
        add('passOptions', opts);
        add('passOptions0', opts === 0 ? 1 : 0);
        add('fwdOptions', fwd);
        add('carrierTouchline', Math.abs(c.z) > ZN.touch ? 1 : 0);
        add('carrierCorner', cxr > ZN.corner && Math.abs(c.z) > ZN.z7 ? 1 : 0);
        const vxr = c.vx * dir;
        add('carrierMovingBack', vxr < -1 ? 1 : 0);
        add('carrierMovingFwd', vxr > 1 ? 1 : 0);
        add('carrierZoneAtt', cxr > THIRD ? 1 : 0);
        add('carrierZoneOwn', cxr < -THIRD ? 1 : 0);
        // 받아 주기 · 남은 수비 · 상자 안 공격수 · 공 가진 선수의 계획
        let sup = null; let nearMate = 99; let rest = 0; let inBox = 0;
        for (const q of F4) {
          if (q === c) continue;
          const d = hyp(q.x - c.x, q.z - c.z);
          nearMate = Math.min(nearMate, d);
          if (ROLE_OF[q.id] === ROLE.SUPPORT) sup = q;
          if (q.x * dir < cxr - 5) rest++;
          if (q.x * dir > ZN.box && Math.abs(q.z) < ZN.z7) inBox++;
        }
        add('carrierNearestMate', nearMate, true);
        add('carrierMateUnder3', nearMate < 3 ? 1 : 0);
        if (sup) { add('supportDist', hyp(sup.x - c.x, sup.z - c.z), true); G.C.inc(`supportSlot:${sup.slot}`); }
        add('restDefenders', rest);
        add('restDefenders0', rest === 0 ? 1 : 0);
        if (cxr > THIRD) { add('attackersInBoxBallAttThird', inBox); add('noAttackerInBoxBallAttThird', inBox === 0 ? 1 : 0); }
        if (cxr > THIRD && Math.abs(c.z) > 7) { add('attackersInBoxBallWide', inBox); add('noAttackerInBoxBallWide', inBox === 0 ? 1 : 0); }
        G.C.inc(`carrierSlot:${zoneOf(cxr)}:${c.slot}`);
        if (cxr > ZN.box && Math.abs(c.z) > ZN.z7) { if (!corner || corner.id !== c.id) { corner = { id: c.id, t0: match.simTick }; G.C.inc('cornerEpisodes'); } }
        else if (corner && corner.id === c.id) { G.C.inc('cornerOut:dribbledOut'); G.E.add('cornerTicks', match.simTick - corner.t0, true); corner = null; }
        const df = match.players[t * 5 + 1];
        if (df.state !== 'out') { add('dfInAttThird', df.x * dir > THIRD ? 1 : 0); add('dfX', df.x * dir, true); }
        const r = run[c.id];
        if (cxr > ZN.corner && Math.abs(c.z) > ZN.z7) r.corner += S; else r.corner = 0;
        if (r.corner >= 120 && r.corner < 120 + S) { MC.inc('stuckInCorner2s'); G.C.inc('stuckInCorner2s'); }
        if (snaps) { if (cxr > THIRD) snaps.want('attack', 0, t); if (cxr > THIRD && Math.abs(c.z) > 9) snaps.want('wide', 0, t); }
      }
      if (ph === 'def' && snaps && owner >= 0 && match.players[owner].x * dir < -THIRD) snaps.want('defence', 0, t);
      // 골키퍼
      const gk = match.players[t * 5];
      if (gk.state !== 'out') {
        const gxr = gk.x * dir;
        const line = gxr + L;
        add('gkLine', line, true);
        A.add(`gkLine:${zoneOf(bxr)}`, line); Aall.add(`gkLine:${zoneOf(bxr)}`, line);
        const dBallGoal = hyp(bxr + L, b.z);
        if (dBallGoal < 25 && (gk.state === 'idle' || gk.state === 'move') && b.mode !== 'held') {
          const tb = Math.atan2(b.z * dir, bxr + L); const tg = Math.atan2(gk.z * dir, Math.max(0.05, line));
          const dg = hyp(line, gk.z);
          if (dg > 0.4) add('gkAngleErrDeg', deg(Math.abs(tb - tg)), true);
          // 공 – 골문 가운데 선에서 골키퍼까지 (m)
          add('gkOffLine', segDist(gxr, gk.z * dir, -L, 0, bxr, b.z * dir), true);
          const want = Math.max(1, Math.min(3, 1 + 0.06 * dBallGoal));
          add('gkArcErr', Math.abs(dg - want), true);
        }
        if (ph === 'def' && bxr < 0 && line > 8) { MC.inc('gkFarOffLine'); G.C.inc('gkFarOffLine'); }
        if (ph === 'def' && (line > F.goalArea.depth || Math.abs(gk.z) > F.goalArea.halfWidth)) add('gkOutsideAreaDef', 1); else if (ph === 'def') add('gkOutsideAreaDef', 0);
      }
    }
    // 공을 혼자 오래 몰기
    if (owner >= 0 && !match.players[owner].isGK) {
      if (hog.id === owner) hog.t += S; else { hog.id = owner; hog.t = 0; hog.counted = false; }
      if (hog.t >= 360 && !hog.counted) { hog.counted = true; MC.inc('hog6s'); G.C.inc('hog6s'); }
    } else hog.id = -1;
    // 공이 있는 곳
    if (owner >= 0) G.C.inc(`ballZone:${zoneOf(match.ball.x * dirOf(ownerTeam))}`);
  }

  while (match.phase !== 'ended') {
    sim.step(match, []);
    onEvents();
    if (match.phase === 'play') {
      playTicks++;
      sinceKick++;
      if (snaps) snaps.tick();
      if (sinceKick > 60 && playTicks % S === 0) sample();
    }
  }
  closeChain('end');
  if (snaps) snaps.finish();
  const perMin = playTicks / 3600;
  const s0 = match.teams[0].stats; const s1 = match.teams[1].stats;
  const rec = {
    seed: cfg.seed, home: cfg.home, away: cfg.away, pitch: cfg.pitch, diff: cfg.difficulty.join('/'), score: match.score.slice(),
    playMin: Number(perMin.toFixed(2)), counts: Object.fromEntries(MC.m), passPct: (s0.passes + s1.passes) ? (s0.passesDone + s1.passesDone) / (s0.passes + s1.passes) : 0,
  };
  G.matches.push(rec);
  G.E.add('playMin', perMin);
  return { rec, snaps: snaps ? snaps.frames : [] };
}

// ── 그림 (고른 순간의 내려다본 모습) ────────────────────────────────────────────

function makeSnapper(match) {
  const TRAIL = 60; const EVERY = 3;
  const ring = [];             // [{ tick, pos: [[x,z]×10], ball: [x,z] }]
  const frames = [];
  const last = {};             // 종류별 마지막 찍은 틱
  let pending = null;          // { tag, at, team }
  let worst = { n: 0, frame: null };
  let k = 0;
  function frame(tag, team) {
    const b = match.ball;
    const owner = (b.mode === 'owned' || b.mode === 'held') ? b.owner : -1;
    const players = match.players.map((p) => {
      const attackFlag = owner >= 0 ? match.players[owner].team === p.team : b.lastTouchTeam === p.team;
      const s = p.isGK ? null : formSpot(p, b.x, b.z, attackFlag, { x: 0, z: 0 });
      return {
        id: p.id, team: p.team, slot: p.slot, x: p.x, z: p.z, yaw: p.yaw, state: p.state, sprint: p.sprinting, hasBall: p.hasBall,
        role: p.isGK ? 'GK' : (ROLE_SHORT[ROLE_NAMES[ROLE_OF[p.id]]] || '?'), spot: s ? [s.x, s.z] : null,
        trail: ring.map((r) => r.pos[p.id]),
      };
    });
    return {
      tag, team, tick: match.simTick, clock: match.clock.ticks, period: match.period, score: match.score.slice(),
      home: match.teams[0].id, away: match.teams[1].id, pitch: match.cfg.pitch, diff: match.cfg.difficulty.join('/'),
      ball: { x: b.x, z: b.z, y: b.y, mode: b.mode, owner, trail: ring.map((r) => r.ball) }, players,
    };
  }
  return {
    frames,
    tick() {
      k++;
      if (k % EVERY === 0) {
        ring.push({ pos: match.players.map((p) => [p.x, p.z]), ball: [match.ball.x, match.ball.z] });
        if (ring.length > TRAIL / EVERY) ring.shift();
      }
      if (pending && match.simTick >= pending.at) { frames.push(frame(pending.tag, pending.team)); last[pending.tag] = match.simTick; pending = null; }
    },
    want(tag, delay, team = -1) {
      if (pending || match.simTick < 1200) return;
      const lt = last[tag];
      const cnt = frames.filter((f) => f.tag === tag).length;
      if (cnt >= 2 || (lt != null && match.simTick - lt < 1800)) return;
      pending = { tag, at: match.simTick + delay, team };
    },
    observe(nNear) {
      if (match.simTick < 600) return;
      if (nNear > worst.n) { worst.n = nNear; worst.frame = frame(`worst-swarm(${nNear} within 5m)`, -1); }
    },
    finish() { if (worst.frame) frames.push(worst.frame); },
  };
}

function svgFrame(f) {
  const s = 18; const pad = 30;
  const Wpx = (2 * L + 4) * s + 2 * pad; const Hpx = 2 * W * s + 2 * pad + 40;
  const X = (x) => pad + (x + L + 2) * s; const Z = (z) => pad + 40 + (z + W) * s;
  const col = ['#e0393e', '#2f6fdf'];
  let g = `<svg xmlns="http://www.w3.org/2000/svg" width="${Wpx}" height="${Hpx}" style="background:#235b2d;font-family:monospace">`;
  g += `<text x="${pad}" y="22" fill="#fff" font-size="15">${f.tag} | ${f.home}(red,+X) ${f.score[0]}-${f.score[1]} ${f.away}(blue,-X) | ${f.pitch} ${f.diff} | P${f.period} ${(f.clock / 60).toFixed(0)}s tick ${f.tick}</text>`;
  g += `<rect x="${X(-L)}" y="${Z(-W)}" width="${2 * L * s}" height="${2 * W * s}" fill="none" stroke="#fff" stroke-width="2"/>`;
  g += `<line x1="${X(0)}" y1="${Z(-W)}" x2="${X(0)}" y2="${Z(W)}" stroke="#fff"/><circle cx="${X(0)}" cy="${Z(0)}" r="${5 * s}" fill="none" stroke="#fff"/>`;
  for (const sx of [-1, 1]) {
    g += `<rect x="${sx < 0 ? X(-L) : X(L - F.goalArea.depth)}" y="${Z(-F.goalArea.halfWidth)}" width="${F.goalArea.depth * s}" height="${2 * F.goalArea.halfWidth * s}" fill="none" stroke="#fff" stroke-dasharray="4 3"/>`;
    g += `<line x1="${X(sx * THIRD)}" y1="${Z(-W)}" x2="${X(sx * THIRD)}" y2="${Z(W)}" stroke="#ffffff55" stroke-dasharray="2 6"/>`;
    g += `<rect x="${sx < 0 ? X(-L - 2) : X(L)}" y="${Z(-2.75)}" width="${2 * s}" height="${5.5 * s}" fill="#ffffff44" stroke="#fff"/>`;
  }
  for (const p of f.players) {
    const c = col[p.team];
    const pts = p.trail.map(([x, z]) => `${X(x).toFixed(1)},${Z(z).toFixed(1)}`).join(' ');
    if (pts) g += `<polyline points="${pts}" fill="none" stroke="${c}" stroke-opacity="0.5" stroke-width="2"/>`;
    if (p.spot) g += `<g stroke="${c}" stroke-width="2" opacity="0.8"><line x1="${X(p.spot[0]) - 5}" y1="${Z(p.spot[1]) - 5}" x2="${X(p.spot[0]) + 5}" y2="${Z(p.spot[1]) + 5}"/><line x1="${X(p.spot[0]) - 5}" y1="${Z(p.spot[1]) + 5}" x2="${X(p.spot[0]) + 5}" y2="${Z(p.spot[1]) - 5}"/><line x1="${X(p.spot[0])}" y1="${Z(p.spot[1])}" x2="${X(p.x)}" y2="${Z(p.z)}" stroke-dasharray="2 3" stroke-opacity="0.5"/></g>`;
    g += `<circle cx="${X(p.x)}" cy="${Z(p.z)}" r="${0.6 * s}" fill="${c}" stroke="${p.hasBall ? '#ff0' : '#000'}" stroke-width="${p.hasBall ? 3 : 1}"/>`;
    g += `<line x1="${X(p.x)}" y1="${Z(p.z)}" x2="${X(p.x + Math.sin(p.yaw) * 1.2)}" y2="${Z(p.z + Math.cos(p.yaw) * 1.2)}" stroke="#fff" stroke-width="2"/>`;
    g += `<text x="${X(p.x) + 12}" y="${Z(p.z) - 6}" fill="#fff" font-size="12">${p.slot}:${p.role}${p.state !== 'idle' && p.state !== 'move' ? ' ' + p.state : ''}${p.sprint ? '*' : ''}</text>`;
  }
  const bpts = f.ball.trail.map(([x, z]) => `${X(x).toFixed(1)},${Z(z).toFixed(1)}`).join(' ');
  if (bpts) g += `<polyline points="${bpts}" fill="none" stroke="#fff" stroke-opacity="0.8" stroke-width="1.5" stroke-dasharray="3 2"/>`;
  g += `<circle cx="${X(f.ball.x)}" cy="${Z(f.ball.z)}" r="${0.35 * s + Math.min(6, f.ball.y * 2)}" fill="#fff" stroke="#000"/>`;
  g += `<text x="${pad}" y="${Hpx - 6}" fill="#ddd" font-size="11">X = formation slot (team.formSpot), dashed = player to slot; trail = last 1 s; role: F form, Pr press, Cv cover, Mk mark, Sp support, Rn run, Ch chase, Rc receive, Ca carry; * sprint</text>`;
  return g + '</svg>';
}

async function writeSnaps(dir, frames, png) {
  mkdirSync(dir, { recursive: true });
  const names = [];
  frames.forEach((f, i) => {
    const name = `snap_${String(i).padStart(2, '0')}_${f.home}-${f.away}_${f.tag.replace(/[^a-z0-9]+/gi, '_')}`;
    writeFileSync(join(dir, `${name}.svg`), svgFrame(f));
    names.push(name);
  });
  writeFileSync(join(dir, 'index.html'), `<!doctype html><meta charset="utf-8"><body style="background:#111">${frames.map((f) => `<div>${svgFrame(f)}</div>`).join('\n')}</body>`);
  if (!png) return names;
  let chromium;
  try { chromium = createRequire(import.meta.url)('playwright').chromium; } catch { process.stdout.write('playwright 없음 — PNG 는 건너뜀\n'); return names; }
  const br = await chromium.launch();
  const page = await br.newPage({ deviceScaleFactor: 1, viewport: { width: 900, height: 620 } });
  for (let i = 0; i < names.length; i++) {
    await page.setContent(`<!doctype html><body style="margin:0;background:#111">${svgFrame(frames[i])}</body>`);
    await page.locator('svg').screenshot({ path: join(dir, `${names[i]}.png`) });
  }
  await br.close();
  return names;
}

// ── 출력 ───────────────────────────────────────────────────────────────────────

const f2 = (v, n = 2) => (Number.isFinite(v) ? v.toFixed(n) : '-');
const pc = (v) => (Number.isFinite(v) ? `${(v * 100).toFixed(1)}%` : '-');

export function report(o) {
  const out = [];
  const P = (s = '') => out.push(s);
  const nM = G.matches.length;
  const C = G.C; const E = G.E; const S = G.S;
  const per = (k) => f2(C.get(k) / nM, 2);
  P(`realism_probe  matches=${nM} half=${o.half}s sample=${o.sample}t  (play ${f2(E.mean('playMin'), 2)} min/match)`);
  P('');
  P('== A. 표본 지표 (필드 4명, 팀 좌표; att = 우리 공, def = 상대 공, loose = 흐른 공) ==');
  const rows = [
    ['width (m, max z - min z)', 'width', 2], ['  p10 / p90', 'width', 'p'], ['depth (m, x\' span)', 'depth', 2], ['  p10 / p90', 'depth', 'p'],
    ['centroid x\' (m)', 'centroidX', 2], ['centroid - ball x\' (m)', 'centroidMinusBallX', 2],
    ['nearest teammate (m)', 'nearestMate', 2], ['  p10 / p90', 'nearestMate', 'p'],
    ['own players <5 m of ball', 'near5', 2], ['  share >=3 within 5 m', 'near5ge3', '%'],
    ['running at ball (>3.5 m/s, cos>.85)', 'chasers', 2], ['  share >=3 chasing', 'chasersGe3', '%'],
    ['ahead of ball (x\' > ball+1)', 'aheadOfBall', 2], ['goal-side of ball (x\')', 'goalSide', 2], ['goal-side (nearer own goal than ball)', 'goalSideD', 2],
    ['teammate pairs <2 m (away from ball)', 'overlapPairs', 3],
    ['dist from formation slot (m)', 'slotDist', 2], ['  p90', 'slotDist', 'p90'], ['  share >10 m from slot', 'slotFar10', '%'],
    ['standing (<0.5 m/s)', 'stand', '%'], ['walking (0.5-2.6 m/s)', 'walk', '%'], ['sprinting', 'sprint', '%'], ['down/stunned/staggered', 'down', '%'],
  ];
  const cell = (A, k, mode) => {
    if (mode === '%') return pc(A.mean(k));
    if (mode === 'p') return `${f2(A.pct(k, 0.1), 1)} / ${f2(A.pct(k, 0.9), 1)}`;
    if (mode === 'p90') return f2(A.pct(k, 0.9), 1);
    return f2(A.mean(k), mode);
  };
  P(`${'metric'.padEnd(40)}${'att'.padStart(13)}${'def'.padStart(13)}${'loose'.padStart(13)}${'all'.padStart(13)}`);
  for (const [label, k, mode] of rows) P(`${label.padEnd(40)}${cell(S.att, k, mode).padStart(13)}${cell(S.def, k, mode).padStart(13)}${cell(S.loose, k, mode).padStart(13)}${cell(S.all, k, mode).padStart(13)}`);
  P(`samples per phase: att ${S.att.n('width')} def ${S.def.n('width')} loose ${S.loose.n('width')}`);
  P('');
  P('-- attack only (우리 공, 공 가진 선수가 필드 선수일 때) --');
  P(`open pass options 4-20 m (lane clear 1 m): ${f2(S.att.mean('passOptions'))}  · none: ${pc(S.att.mean('passOptions0'))}  · forward options: ${f2(S.att.mean('fwdOptions'))}`);
  P(`carrier moving forward ${pc(S.att.mean('carrierMovingFwd'))} · backward ${pc(S.att.mean('carrierMovingBack'))} · by touchline (|z|>11.5) ${pc(S.att.mean('carrierTouchline'))} · in corner ${pc(S.att.mean('carrierCorner'))}`);
  P(`carrier in own third ${pc(S.att.mean('carrierZoneOwn'))} · in attacking third ${pc(S.att.mean('carrierZoneAtt'))}`);
  P(`nearest teammate to carrier (m): p50 ${f2(S.att.pct('carrierNearestMate', 0.5), 1)} · under 3 m ${pc(S.att.mean('carrierMateUnder3'))} · SUPPORT-role distance p10/p50/p90 ${f2(S.att.pct('supportDist', 0.1), 1)}/${f2(S.att.pct('supportDist', 0.5), 1)}/${f2(S.att.pct('supportDist', 0.9), 1)} (GDD 11.2: 7 m)`);
  P(`SUPPORT role taken by: ${['DF', 'MF', 'FW1', 'FW2'].map((k) => `${k} ${pc(C.get(`supportSlot:${k}`) / (C.get('supportSlot:DF') + C.get('supportSlot:MF') + C.get('supportSlot:FW1') + C.get('supportSlot:FW2')))}`).join(' · ')}`);
  P(`rest defence (outfielders >5 m behind the ball): ${f2(S.att.mean('restDefenders'))} · none ${pc(S.att.mean('restDefenders0'))} · DF in attacking third ${pc(S.att.mean('dfInAttThird'))} · DF x' p50/p90 ${f2(S.att.pct('dfX', 0.5), 1)}/${f2(S.att.pct('dfX', 0.9), 1)}`);
  P(`attackers in box (x'>15,|z|<7) with ball in att third: ${f2(S.att.mean('attackersInBoxBallAttThird'))} (none ${pc(S.att.mean('noAttackerInBoxBallAttThird'))}) · with ball wide in att third: ${f2(S.att.mean('attackersInBoxBallWide'))} (none ${pc(S.att.mean('noAttackerInBoxBallWide'))})`);
  { const zs = ['own', 'mid', 'att']; P('carrier by slot and zone: ' + zs.map((z) => { const tot = ['DF', 'MF', 'FW1', 'FW2'].reduce((a, k) => a + C.get(`carrierSlot:${z}:${k}`), 0); return `${z}: ` + ['DF', 'MF', 'FW1', 'FW2'].map((k) => `${k} ${pc(C.get(`carrierSlot:${z}:${k}`) / tot)}`).join(' '); }).join(' | ')); }
  { const keys = [...C.m.keys()].filter((k) => k.startsWith('cornerOut:')).sort(); const tot = keys.reduce((a, k) => a + C.get(k), 0); P(`corner episodes (carrier enters x'>15,|z|>7): ${per('cornerEpisodes')}/match · outcome ${keys.map((k) => `${k.slice(10)} ${pc(C.get(k) / tot)}`).join(' · ')} · time in corner p50 ${f2(G.E.pct('cornerTicks', 0.5) / 60, 1)} s p90 ${f2(G.E.pct('cornerTicks', 0.9) / 60, 1)} s`); }
  P(`stamina mean ${f2(S.all.mean('stamina'), 1)} · exhausted ${pc(S.all.mean('exhausted'))}`);
  P('-- defence only (상대 공) --');
  P(`nearest defender to carrier (m): mean ${f2(S.def.mean('carrierNearestDef'))} · p10 ${f2(S.def.pct('carrierNearestDef', 0.1))} · p50 ${f2(S.def.pct('carrierNearestDef', 0.5))} · p90 ${f2(S.def.pct('carrierNearestDef', 0.9))}`);
  P(`defenders within 3 m of carrier ${f2(S.def.mean('defWithin3'))} · >=3 defenders within 5 m ${pc(S.def.mean('defWithin5ge3'))}`);
  P(`nobody goal-side (ball in own half): by x' ${pc(S.def.mean('noGoalSideInOwnHalf'))} · by distance to own goal ${pc(S.def.mean('noGoalSideDInOwnHalf'))} · DF upfield of ball by 3 m (ball in own half) ${pc(S.def.mean('dfUpfieldInOwnHalf'))}`);
  P(`box empty (ball in own third, no outfielder in x'<-12,|z|<8) ${pc(S.def.mean('boxEmptyBallInOwnThird'))} · opponents in our half unmarked >4 m ${pc(S.def.mean('unmarkedOppOwnHalf'))}`);
  P('pressure by carrier zone (zone in defending team frame: own = 우리 진영 깊은 곳) — nearest defender m / defenders within 3 m:');
  P('  ' + ['own-cent', 'own-wide', 'mid-cent', 'mid-wide', 'att-cent', 'att-wide'].map((z) => `${z} ${f2(G.pressZone.mean(`${z}:near`), 1)}/${f2(G.pressZone.mean(`${z}:w3`), 2)} (n${G.pressZone.n(`${z}:near`)})`).join(' · '));
  P(`press reaction: ticks from possession won until an opponent is within 2.5 m: p50 ${f2(G.E.pct('pressDelayTicks', 0.5), 0)} · p90 ${f2(G.E.pct('pressDelayTicks', 0.9), 0)} (n${G.E.n('pressDelayTicks')}) · not pressed within 3 s ${per('noPressIn3s')}/match`);
  P('-- goalkeeper --');
  P(`GK distance from own goal line (m): all ${f2(S.all.mean('gkLine'))} · ball in GK's own third ${f2(S.all.mean('gkLine:own'))} · mid ${f2(S.all.mean('gkLine:mid'))} · far third ${f2(S.all.mean('gkLine:att'))}`);
  P(`GK angle error vs ball-goal line (deg, ball <25 m): mean ${f2(S.all.mean('gkAngleErrDeg'), 1)} · p90 ${f2(S.all.pct('gkAngleErrDeg', 0.9), 1)} · off ball-goal line (m) mean ${f2(S.all.mean('gkOffLine'))} p90 ${f2(S.all.pct('gkOffLine', 0.9))} · |arc r - GDD r| ${f2(S.all.mean('gkArcErr'))}`);
  P(`GK outside goal area while defending ${pc(S.def.mean('gkOutsideAreaDef'))} · >8 m off line with opponent ball in our half: ${per('gkFarOffLine')} samples/match`);
  P('');
  P('== B. 역할 분포 (team.js ROLE_OF, 필드 선수 표본) ==');
  for (const ph of ['att', 'def', 'loose']) {
    const R = G.roles[ph]; let tot = 0; for (const v of R.m.values()) tot += v;
    P(`${ph.padEnd(6)} ` + ROLE_NAMES.filter((r) => R.get(r)).map((r) => `${r} ${pc(R.get(r) / tot)}`).join(' · '));
  }
  P('');
  P('== C. 사건 (경기당) ==');
  const passes = C.get('passes');
  P(`goals ${per('goals')} (own ${per('ownGoals')}, special ${per('goalsSpecial')}) · shots ${per('shots')} (on target ${pc(C.get('shotsOnTarget') / C.get('shots'))}) · special shots ${per('specialShots')} · saves ${per('saves')}`);
  P(`passes ${per('passes')} · done ${pc(C.get('passOut:done') / passes)} · intercepted ${pc(C.get('passOut:intercepted') / passes)} · to other mate ${pc(C.get('passOut:otherMate') / passes)} · superseded/goal ${pc((C.get('passOut:superseded') + C.get('passOut:goal')) / passes)}`);
  P(`  kinds: ${[...C.m.keys()].filter((k) => k.startsWith('passKind:')).map((k) => `${k.slice(9)} ${pc(C.get(k) / passes)}`).join(' · ')}`);
  P(`  direction: fwd ${pc(C.get('passDir:fwd') / passes)} · side ${pc(C.get('passDir:side') / passes)} · back ${pc(C.get('passDir:back') / passes)} · mean progress ${f2(E.mean('passProgress'))} m`);
  P(`  when passer free (no opp <2.5 m): ${['fwd', 'side', 'back'].map((d) => `${d} ${pc(C.get(`passDirBy:free:${d}`) / C.get('passBy:free'))}`).join(' ')} (n${C.get('passBy:free')}) · when pressed: ${['fwd', 'side', 'back'].map((d) => `${d} ${pc(C.get(`passDirBy:pressed:${d}`) / C.get('passBy:pressed'))}`).join(' ')} (n${C.get('passBy:pressed')}) · non-forward pass although a free forward mate (4-20 m, 3 m clear, lane open) existed: free ${pc(C.get('passNotFwdDespiteOpen:free') / C.get('passBy:free'))} pressed ${pc(C.get('passNotFwdDespiteOpen:pressed') / C.get('passBy:pressed'))}`);
  P(`  length: <6 ${pc(C.get('passLen:<6') / passes)} · 6-12 ${pc(C.get('passLen:6-12') / passes)} · 12-20 ${pc(C.get('passLen:12-20') / passes)} · 20+ ${pc(C.get('passLen:20+') / passes)} · mean ${f2(E.mean('passLen'))} m · p90 ${f2(E.pct('passLen', 0.9), 1)}`);
  P(`  from zone: own third ${pc(C.get('passZone:own') / passes)} · middle ${pc(C.get('passZone:mid') / passes)} · att third ${pc(C.get('passZone:att') / passes)}`);
  P(`  to receiver marked <1.5 m ${pc(C.get('passToMarked') / passes)} · back to GK ${per('passBackToGK')}/match · straight to opponent (intercepted <=30 t) ${per('passStraightToOpp')}/match · to nobody ${per('passToNobody')}/match`);
  P(`crosses (from |z|>=7, x'>=8 into x'>=14, |z|<=7.5) ${per('crosses')}/match [${[...C.m.keys()].filter((k) => k.startsWith('crossKind:')).map((k) => `${k.slice(10)} ${C.get(k)}`).join(', ') || 'none'}] · outcomes ${[...C.m.keys()].filter((k) => k.startsWith('crossOut:')).map((k) => `${k.slice(9)} ${C.get(k)}`).join(', ') || '-'} · passes from wide att-third ${per('passesFromWideAttThird')}/match (of ${per('passesFromAttThird')} from att third)`);
  P(`lofted crosses ${per('loftedCrosses')}/match · shot within 90 t ${pc(C.get('loftedCrossShots') / C.get('loftedCrosses'))} · aerial shots ${per('aerialShots')}/match · normal shots ${per('normalShots')} (on target ${pc(C.get('normalShotsOnTarget') / C.get('normalShots'))}, >=12 m ${pc(C.get('normalShots12') / C.get('normalShots'))})`);
  P(`headers ${per('headers')}/match · volleys ${per('volleys')}/match · shot kinds ${[...C.m.keys()].filter((k) => k.startsWith('shotKind:')).map((k) => `${k.slice(9)} ${C.get(k)}`).join(', ')} · shots <=90 t after a cross ${C.get('shotsWithin90AfterCross')}`);
  P(`shot distance (m): mean ${f2(E.mean('shotDist'))} · p10 ${f2(E.pct('shotDist', 0.1), 1)} · p50 ${f2(E.pct('shotDist', 0.5), 1)} · p90 ${f2(E.pct('shotDist', 0.9), 1)} · bins ${['<8', '8-12', '12-16', '16-20', '20-28', '28+'].map((b) => `${b}:${pc(C.get(`shotDist:${b}`) / C.get('shots'))}`).join(' ')}`);
  P(`shot angle from goal axis (deg): mean ${f2(E.mean('shotAng'), 1)} · bins ${['<20', '20-40', '40-60', '60+'].map((b) => `${b}:${pc(C.get(`shotAng:${b}`) / C.get('shots'))}`).join(' ')} · goal-shot dist mean ${f2(E.mean('goalShotDist'), 1)} (n${E.n('goalShotDist')}) · special shot dist ${f2(E.mean('specialShotDist'), 1)}`);
  P(`sensible shots (<=14 m and <=45°): ${pc(E.m.get('shotDist').v.filter((d, i) => d <= 14 && E.m.get('shotAng').v[i] <= 45).length / C.get('shots'))}`);
  P(`clears ${per('clears')}/match (backward ${C.get('clearsBackward')}) · GK throw ${per('gk:gkThrow')} punt ${per('gk:gkPunt')} /match`);
  P(`possession chains ${per('chains')}/match · passes per chain mean ${f2(E.mean('chainPasses'))} · bins ${['0', '1', '2', '3-4', '5+'].map((b) => `${b}:${pc(C.get(`chainPassBin:${b}`) / C.get('chains'))}`).join(' ')} · duration p50 ${f2(E.pct('chainTicks', 0.5) / 60, 1)} s p90 ${f2(E.pct('chainTicks', 0.9) / 60, 1)} s · chains with a shot ${pc(C.get('chainsWithShot') / C.get('chains'))}`);
  P(`  chain ended by: ${[...C.m.keys()].filter((k) => k.startsWith('chainEnd:')).sort().map((k) => `${k.slice(9)} ${pc(C.get(k) / C.get('chains'))}`).join(' · ')}`);
  P(`  possession won by: ${[...C.m.keys()].filter((k) => k.startsWith('gainHow:')).sort().map((k) => `${k.slice(8)} ${per(k)}`).join(' · ')}`);
  P(`combat: swings ${[...C.m.keys()].filter((k) => k.startsWith('swing:')).sort().map((k) => `${k.slice(6)} ${per(k)}`).join(' · ')} · hits ${per('hits')} · knockdowns ${per('knockdowns')} · tackle results ${['clean', 'ball', 'player', 'whiff'].map((k) => `${k} ${per(`tackle:${k}`)}`).join(' ')}`);
  P(`  slide on carrier ${per('slideOnCarrier')}/match (aim err mean ${f2(E.mean('slideAimErrDeg'), 1)}°, p90 ${f2(E.pct('slideAimErrDeg', 0.9), 1)}°; from behind ${C.get('slideFromBehind')}) · slide without carrier near ${per('slideNoCarrierNear')}`);
  P(`  barge on carrier ${per('bargeOnCarrier')}/match (aim err mean ${f2(E.mean('bargeAimErrDeg'), 1)}°; from behind ${C.get('bargeFromBehind')}) · barge without carrier near ${per('bargeNoCarrierNear')}`);
  P(`  steals by how: ${[...C.m.keys()].filter((k) => k.startsWith('steal:')).sort().map((k) => `${k.slice(6)} ${per(k)}`).join(' · ')}`);
  P(`ball zone while owned (owner frame): own third ${pc(C.get('ballZone:own') / (C.get('ballZone:own') + C.get('ballZone:mid') + C.get('ballZone:att')))} · middle ${pc(C.get('ballZone:mid') / (C.get('ballZone:own') + C.get('ballZone:mid') + C.get('ballZone:att')))} · att third ${pc(C.get('ballZone:att') / (C.get('ballZone:own') + C.get('ballZone:mid') + C.get('ballZone:att')))}`);
  P('');
  P('== D. 터무니없는 일 검출기 (경기당, 두 팀 합) ==');
  const absurd = [
    ['shotsOwnHalf', 'normal shots from own half'], ['specialShotsOwnHalf', 'special shots from own half'], ['shotsPoorPosition', 'shots >22 m or angle >65°'],
    ['passToNobody', 'passes with no receiver'], ['passStraightToOpp', 'passes intercepted within 30 ticks'], ['riskyBackPassOwnThird', 'backward passes in own third (not to GK)'],
    ['pingPong4', 'A-B-A-B ping-pong (4 passes)'], ['ownGoals', 'own goals'], ['kicksTowardOwnGoal', 'kicks from own third heading at own goal mouth (>12 m/s)'],
    ['swarm6Samples', 'samples with >=6 outfielders within 5 m of ball'], ['idleFarFromSlot3s', 'player standing 3 s, >6 m from slot & ball (not marking)'],
    ['outOfShape3s', 'player >12 m from slot for 3 s (not press/chase/carry)'], ['noGoalSideSamples', 'samples: opp ball in our half, no outfielder goal-side'],
    ['boxEmptySamples', 'samples: opp ball in our third, nobody in box'], ['gkFarOffLine', 'samples: GK >8 m off line, opp ball in our half'], ['noPressIn3s', 'possessions where no opponent got within 2.5 m in 3 s'],
    ['stuckInCorner2s', 'carrier stuck in corner 2 s'], ['hog6s', 'one carrier holding ball >6 s'], ['hitsAwayFromBall', 'strikes/barges/slides landing >6.5 m from ball (GDD 11.5)'],
    ['dropBalls', 'stall drop-balls'],
    ['passToNobodyAI', 'AI passes with no receiver (not header clearances)'], ['idleFarFromTarget3s', 'player standing 3 s, >6 m from role target & ball'], ['standOffTarget3s', 'player still (<0.3 m/s) 3 s, >3 m from role target (D3)'],
    ['outOfShapeT3s', 'player >12 m from role target for 3 s (not press/chase/carry)'], ['loftedCrosses', 'lofted crosses (pass kind cross)'],
    ['aerialShots', 'header + volley + overhead shots'],
  ];
  for (const [k, label] of absurd) P(`${label.padEnd(66)}${per(k).padStart(8)}`);
  P('');
  P(`-- own goals (last touches before the goal) — parries ${per('parries')}/match, sent toward own goal line ${pc(C.get('parryTowardOwnGoal') / C.get('parries'))}; own goals <=90 t after own GK parry ${C.get('ownGoalsWithin90AfterOwnGkParry')}/${C.get('ownGoals')} --`);
  for (const s of G.ownGoals) P('  ' + s);
  P('');
  P('== E. 난이도별 (팀이 그 난이도일 때) ==');
  P(`${'diff'.padEnd(8)}${'att width'.padStart(10)}${'def width'.padStart(10)}${'att depth'.padStart(10)}${'def depth'.padStart(10)}${'def near5'.padStart(10)}${'def chase'.padStart(10)}${'slot att'.padStart(10)}${'slot def'.padStart(10)}${'stand'.padStart(8)}${'carrDef m'.padStart(10)}`);
  for (const d of DIFFS) {
    const A = G.byDiff[d];
    if (!A.n('att:width')) continue;
    P(`${d.padEnd(8)}${f2(A.mean('att:width'), 1).padStart(10)}${f2(A.mean('def:width'), 1).padStart(10)}${f2(A.mean('att:depth'), 1).padStart(10)}${f2(A.mean('def:depth'), 1).padStart(10)}${f2(A.mean('def:near5')).padStart(10)}${f2(A.mean('def:chasers')).padStart(10)}${f2(A.mean('att:slotDist'), 1).padStart(10)}${f2(A.mean('def:slotDist'), 1).padStart(10)}${pc((A.mean('att:stand') + A.mean('def:stand')) / 2).padStart(8)}${f2(A.mean('def:carrierNearestDef')).padStart(10)}`);
  }
  P('');
  P('== F. 나라별 ==');
  P(`${'team'.padEnd(6)}${'att width'.padStart(10)}${'def width'.padStart(10)}${'att depth'.padStart(10)}${'def depth'.padStart(10)}${'att near5'.padStart(10)}${'def near5'.padStart(10)}${'slot att'.padStart(10)}${'slot def'.padStart(10)}`);
  for (const [id, A] of [...G.byTeam.entries()].sort()) {
    P(`${id.padEnd(6)}${f2(A.mean('att:width'), 1).padStart(10)}${f2(A.mean('def:width'), 1).padStart(10)}${f2(A.mean('att:depth'), 1).padStart(10)}${f2(A.mean('def:depth'), 1).padStart(10)}${f2(A.mean('att:near5')).padStart(10)}${f2(A.mean('def:near5')).padStart(10)}${f2(A.mean('att:slotDist'), 1).padStart(10)}${f2(A.mean('def:slotDist'), 1).padStart(10)}`);
  }
  P('');
  P('== G. 경기별 ==');
  for (const r of G.matches) P(`seed ${String(r.seed).padStart(3)} ${r.home}-${r.away} ${r.pitch.padEnd(8)} ${r.diff.padEnd(14)} ${r.score.join(':')}  pass ${pc(r.passPct)}  ${Object.entries(r.counts).filter(([k]) => !k.endsWith('Samples') && k !== 'goals').map(([k, v]) => `${k}=${v}`).join(' ')}`);
  return out.join('\n');
}

// ── 본체 ───────────────────────────────────────────────────────────────────────

async function main() {
  const o = parseArgs(process.argv.slice(2));
  resetProbe();
  await loadData();
  const teams = listTeams().map((t) => t.id);
  const pitches = listPitches().map((p) => p.id);
  const allFrames = [];
  const t0 = Date.now();
  for (let i = 0; i < o.matches; i++) {
    const cfg = pairing(i, o, teams, pitches);
    const snapOn = !!o.snaps && i < o.snapMatches;
    const r = runMatch(cfg, o, snapOn);
    if (!o.quiet) process.stdout.write(`  match ${i + 1}/${o.matches} ${cfg.home}-${cfg.away} ${cfg.pitch} ${cfg.difficulty.join('/')} ${r.rec.score.join(':')}\n`);
    allFrames.push(...r.snaps);
  }
  const text = report(o);
  process.stdout.write(text + '\n');
  process.stdout.write(`(${((Date.now() - t0) / 1000).toFixed(1)} s)\n`);
  if (o.json) {
    const dump = { args: process.argv.slice(2), counts: Object.fromEntries(G.C.m), matches: G.matches };
    for (const ph of ['att', 'def', 'loose', 'all']) dump[ph] = Object.fromEntries([...G.S[ph].m.entries()].map(([k, e]) => [k, e.n ? e.s / e.n : null]));
    mkdirSync(dirname(resolve(o.json)), { recursive: true });
    writeFileSync(o.json, JSON.stringify(dump, null, 1));
  }
  if (o.snaps && allFrames.length) {
    const dir = resolve(ROOT, o.snaps);
    const names = await writeSnaps(dir, allFrames, o.png);
    process.stdout.write(`snaps: ${names.length} → ${dir}\n`);
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
