#!/usr/bin/env node
// tools/motion_probe_sim.mjs — motion_probe.mjs 의 셈 쪽 (Node, 그림 없음): 로봇끼리의 진짜 경기를 돌려 공을 다루는 순간을 모두 적는다. 담당 tools.
//   matchConfig(i)          i 번째 경기의 설정 (짝수 = 도전 모드의 일반 선수, 홀수 = 영웅). 브라우저도 같은 설정으로 같은 경기를 연다
//   playAndLog(sim, cfg)    한 경기 → 순간의 목록 [{ kind, sub, tick, id, … }]
//   node tools/motion_probe_sim.mjs [--n 30] [--from 0] [--json 파일]     각도 띠와 한 경기의 번 수
// 각도 = 접촉 틱의 몸 방향(p.yaw)과 공이 떠나는 방향의 차 (도). 왼쪽 +.

import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const load = (p) => import(pathToFileURL(path.join(ROOT, p)).href);
const PI = Math.PI, DEG = 180 / PI;
const wrap = (a) => a - 2 * PI * Math.floor((a + PI) / (2 * PI));
export const BANDS = [0, 30, 60, 90, 135, 180.01];
export const bandOf = (deg) => { const a = Math.abs(deg); for (let i = 1; i < BANDS.length; i++) if (a < BANDS[i]) return i - 1; return BANDS.length - 2; };
export const BAND_NAME = ['0–30', '30–60', '60–90', '90–135', '135–180'];
const HERO_TEAMS = ['kor', 'fra', 'gre', 'eng', 'jpn', 'ita', 'chn', 'egy'];

let career = null;
/** i 번째 경기의 의도 { type, config, context }. 사람 없이 (humans 빈 칸) */
export async function matchIntent(i, half = 60) {
  if (i % 2 === 0) {
    if (!career) career = await Promise.all(['src/career/state.js', 'src/career/transfer.js', 'src/career/match.js', 'src/data/career/leagues.js'].map(load));
    const [S, T, M, L] = career, clubs = L.clubsOf('kr_l6'), role = ['striker', 'winger', 'passer', 'stopper'][(i / 2) % 4];
    const d = S.presetDraft(role); d.name = '나'; d.nameEn = 'ME';
    const it = M.kickoff(T.joinClub(S.createCareer(d, 'motion.' + i), clubs[(i / 2) % clubs.length]).state).intent;
    const config = { ...it.config, humans: [], halfSeconds: half, difficulty: ['normal', 'normal'], options: { ...it.config.options, intro: false, golden: false } };
    return { type: 'match', config, context: { mode: 'quick', cup: null, lesson: null, venue: it.context.venue } };
  }
  const k = (i - 1) / 2, home = HERO_TEAMS[k % 8], away = HERO_TEAMS[(k * 3 + 1 + Math.floor(k / 8)) % 8 === k % 8 ? (k + 1) % 8 : (k * 3 + 1 + Math.floor(k / 8)) % 8];
  return { type: 'match', config: { home, away, pitch: 'grass', halfSeconds: half, difficulty: ['normal', 'normal'], seed: 100 + i, humans: [], mode: 'quick', options: { hazards: false, golden: false, intro: false, cutin: 'short' } }, context: null };
}

/** 한 틱의 사건 → 순간. mem = 선수마다의 기억 (상태에 들어온 틱) */
export function readTick(m, mem, out) {
  for (const p of m.players) {
    const s = mem[p.id] || (mem[p.id] = {});
    if (p.act && p.act !== s.act) { s.act = p.act; s.t0 = m.tick; s.st = p.state; s.v0 = p.speed; s.from = s.prev; }
    if (s.state !== p.state || (p.stateTick === 0 && s.lastTick > 0)) {
      const base = { tick: m.tick, id: p.id, who: p.heroId || (p.def && p.def.id) || '', spd: +(p.speed || 0).toFixed(2), prev: s.state || '' };
      if (p.state === 'gkDive') out.push({ kind: 'gkDive', sub: p.sub, h: p.act && p.act.h, ...base, len: p.stateLen, punch: !!(p.act && p.act.punch), y: m.ball.y });
      else if (['strike', 'barge', 'slide', 'dodge', 'spin', 'gkHold', 'special', 'stagger', 'launched', 'down', 'stun', 'charge'].includes(p.state)) out.push({ kind: p.state, sub: p.sub, ...base, len: p.stateLen, ab: p.act && p.act.ab, launch: p.act && p.act.launch, windup: p.act && p.act.windup });
      s.prev = s.state; s.state = p.state; s.since = m.tick;
    }
    s.lastTick = p.stateTick;
    // 걸음의 갈래 (animmap.js 의 locoClip 과 같은 셈): 24틱 넘게 이어진 옆걸음 · 뒷걸음의 가운데를 적는다
    const hv = Math.hypot(p.vx || 0, p.vz || 0), rel = hv > 0.3 && hv < 4.5 && p.state === 'move' && !(p.cutback > 0) ? Math.abs(wrap(Math.atan2(p.vx, p.vz) - p.yaw)) * DEG : 0, g = rel > 120 ? 'back' : rel > 60 ? 'side' : '';
    if (g !== s.gait) { if (s.gait && m.tick - s.gt >= 24) out.push({ kind: 'loco', sub: s.gait, tick: (m.tick + s.gt) >> 1, id: p.id, who: p.heroId || '', gk: !!p.isGK, len: m.tick - s.gt, spd: +hv.toFixed(2) }); s.gait = g; s.gt = m.tick; }
  }
  for (const e of m.events) {
    if (e.type === 'kick') {
      const p = m.players[e.by], s = mem[e.by] || {}, a = p.act || {};
      const hz = Math.hypot(e.vx, e.vz), out0 = Math.atan2(e.vx, e.vz), dx = e.x - p.x, dz = e.z - p.z, c = Math.cos(p.yaw), n = Math.sin(p.yaw);
      const ang = hz > 0.5 ? wrap(out0 - p.yaw) * DEG : 0;
      out.push({ kind: p.state === 'aerial' ? 'aerial' : p.state === 'special' ? 'spKick' : 'kick', sub: p.state === 'aerial' ? p.sub : e.kind, st: p.state + ':' + p.sub, style: (m.ball.shot && m.ball.shot.by === p.id && m.ball.shot.style) || a.style || null, tick: m.tick, id: p.id, who: p.heroId || '',
        t0: s.t0, contact: a.contact, len: p.stateLen, ang: +ang.toFixed(1), foot: e.foot, spd0: +(s.v0 || 0).toFixed(2), vx: e.vx, vy: e.vy, vz: e.vz, speed: +e.speed.toFixed(1), y: +e.y.toFixed(2), py: +(p.y || 0).toFixed(2),
        bx: +(dx * c - dz * n).toFixed(2), bz: +(dx * n + dz * c).toFixed(2), oneTouch: !!a.oneTouch, cross: !!a.cross, wy: +(m.ball.wy || 0).toFixed(1), band: e.band, from: s.from, h: p.height || (p.def && p.def.height), gk: !!p.isGK });
    } else if (e.type === 'trap') {
      const p = m.players[e.by], dx = e.x - p.x, dz = e.z - p.z, c = Math.cos(p.yaw), n = Math.sin(p.yaw);
      out.push({ kind: 'trap', sub: e.kind, tick: m.tick, id: p.id, who: p.heroId || '', y: +e.y.toFixed(2), speed: +e.speed.toFixed(1), spd: +p.speed.toFixed(2), bx: +(dx * c - dz * n).toFixed(2), bz: +(dx * n + dz * c).toFixed(2) });
    } else if (e.type === 'touch') {
      const p = m.players[e.by], dx = e.x - p.x, dz = e.z - p.z, c = Math.cos(p.yaw), n = Math.sin(p.yaw);
      out.push({ kind: 'touch', sub: e.sprint ? 'sprint' : 'run', tick: m.tick, id: p.id, who: p.heroId || '', spd: +p.speed.toFixed(2), bx: +(dx * c - dz * n).toFixed(2), bz: +(dx * n + dz * c).toFixed(2) });
    } else if (e.type === 'save') out.push({ kind: 'save', sub: e.kind, tick: m.tick, id: e.gk, who: '', y: +(e.y || 0).toFixed(2) });
    else if (e.type === 'goal') out.push({ kind: 'goal', sub: '', tick: m.tick, id: e.scorer ?? e.by, who: '' });
    else if (e.type === 'whiff') out.push({ kind: 'whiff', sub: e.kind, tick: m.tick, id: e.by, who: '' });
    else if (e.type === 'cutback') out.push({ kind: 'cutback', sub: '', tick: m.tick, id: e.by, who: '' });
    else if (e.type === 'curve') out.push({ kind: 'curve', sub: '', tick: m.tick, id: e.by, side: e.side, who: '' });
  }
}

export function playAndLog(sim, config, maxTicks = 60 * 60 * 6) {
  const m = sim.createMatch({ controlScheme: 'football', ...config, options: { recvAssist: 'full', flightSlow: 'normal', ...config.options } });
  const mem = [], out = [];
  while (m.phase !== 'ended' && m.phase !== 'result' && m.tick < maxTicks) { sim.step(m, []); readTick(m, mem, out); if (m.phase === 'fulltime' && m.phaseTick > 60) break; }
  return { out, ticks: m.tick, score: m.teams.map((t) => t.score) };
}

export async function stats(n = 30, from = 0, half = 60) {
  const D = await load('src/data/index.js');
  if (D.loadData) await D.loadData(async (f) => JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data', f), 'utf8'))).catch(() => {});
  const sim = await load('src/sim/index.js');
  const all = [];
  for (let i = from; i < from + n; i++) {
    const it = await matchIntent(i, half);
    const r = playAndLog(sim, it.config);
    for (const x of r.out) { x.m = i; all.push(x); }
    process.stderr.write(`\r  경기 ${i - from + 1}/${n} (${r.ticks} 틱, ${r.score.join(':')})      `);
  }
  process.stderr.write('\n');
  return all;
}

/** 같은 일을 브라우저 안에서: 두 엔진의 수학 함수가 마지막 자리에서 달라 Node 의 경기와 브라우저의 경기는 몇 초 뒤 갈라진다 → 찍을 순간은 브라우저에서 찾는다 */
export async function statsIn(page, n = 30, from = 0, half = 60) {
  const code = `const PI = Math.PI, DEG = 180 / PI; const wrap = ${wrap.toString()}; ${readTick.toString()}; ${playAndLog.toString()}; window.__mpPlay = async (cfg) => playAndLog(await import('/src/sim/index.js'), cfg).out;`;
  await page.evaluate((c) => { new Function(c)(); }, code);
  const all = [];
  for (let i = from; i < from + n; i++) { const it = await matchIntent(i, half); for (const x of await page.evaluate((c) => window.__mpPlay(c), it.config)) { x.m = i; all.push(x); } if (i % 10 === 9) process.stderr.write(`\r  경기 ${i + 1 - from}/${n} `); }
  process.stderr.write('\n'); return all;
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : process.argv[i + 1]; };
  const N = Number(arg('n', 30)), all = await stats(N, Number(arg('from', 0)), Number(arg('half', 60)));
  if (arg('json', '')) fs.writeFileSync(arg('json'), JSON.stringify(all));
  const cnt = {};
  for (const x of all) { const k = x.kind + ':' + (x.sub ?? '') + (x.style ? '/' + x.style : '') + (x.oneTouch ? ' 원터치' : '') + (x.cross ? ' 크로스' : ''); cnt[k] = (cnt[k] || 0) + 1; }
  console.log('한 경기의 번 수 (경기 ' + N + '판)'); for (const [k, v] of Object.entries(cnt).sort((a, b) => b[1] - a[1])) console.log('  ' + k.padEnd(34) + (v / N).toFixed(2));
  const T = {};
  for (const x of all) if (x.kind === 'kick' || x.kind === 'aerial') {
    const g = x.kind === 'aerial' ? '공중 ' + x.sub : x.sub === 'shot' ? '슛 ' + (x.style || '') : '패스 ' + x.sub, r = T[g] || (T[g] = { n: 0, b: [0, 0, 0, 0, 0], L: [0, 0, 0, 0, 0] });
    r.n++; const b = bandOf(x.ang); r.b[b]++; if (x.foot === 'L') r.L[b]++;
  }
  console.log('\n몸 방향과 공의 방향의 각 (%, 괄호 = 왼발의 몫)'); for (const [k, r] of Object.entries(T).sort((a, b) => b[1].n - a[1].n)) console.log('  ' + k.padEnd(20) + String(r.n).padStart(5) + '  ' + r.b.map((v, i) => `${BAND_NAME[i]}: ${(100 * v / r.n).toFixed(0)}% (${v ? (100 * r.L[i] / v).toFixed(0) : 0})`).join('  '));
}
