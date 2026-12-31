// tools/feelprobe/sim.mjs — feelprobe sim 모드 (FEEL_SPEC 4.2). AI 대 AI, 팀 8 × 경기장 8 순환, 보통 난이도.
// 바탕: .work/feel/pace_probe.mjs · pace_probe2.mjs. headless:false 라 컷인 · 격돌 · 골 연출이 실제 길이로 돈다.
// 읽기만 한다. 시뮬은 공개 입구(src/sim/index.js · src/data/index.js)로만 부른다.
// 경기는 worker_threads 로 나눠 돈다(--jobs, 기본 = 코어 수). 경기별 원자료를 모아 한 곳에서 계산한다.
import os from 'node:os';
import fs from 'node:fs';
import path from 'node:path';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { THRESHOLDS, ROOT, judge, q, mean, timeWeightedP50 } from './lib.mjs';

const SELF = fileURLToPath(import.meta.url);

// 축구 순간 / 필살 / 탈취 로 전역 정지를 가른다 (1.5절 T3b · T3c)
const FOOTBALL_CLS = new Set(['kick_shot', 'kick_perfect', 'volley', 'overhead', 'header_shot', 'gk_catch', 'gk_parry', 'gk_block', 'post', 'goal', 'tackle_clean', 'near_miss', 'kick_clear']);
const SPECIAL_CLS = new Set(['special_release', 'special_hit', 'clash']);
const STEAL_CLS = new Set(['steal', 'steal_light']);
const DOWN_STATES = new Set(['down', 'getup', 'launched', 'stagger', 'stun']);

async function loadModules() {
  const data = await import(pathToFileURL(path.join(ROOT, 'src/data/index.js')).href);
  const sim = await import(pathToFileURL(path.join(ROOT, 'src/sim/index.js')).href);
  await data.loadData();
  let tiers = null;
  const tp = process.env.FEELPROBE_TIERS || path.join(ROOT, 'src/ui/tiers.js'); // 시험용 덮어쓰기
  if (fs.existsSync(tp)) {
    try { tiers = await import(pathToFileURL(tp).href); } catch (e) { tiers = { error: e.message }; }
  }
  return { data, sim, tiers };
}

/** noticeTier 의 돌려준 값을 'T1'..'T4' 로 (모양을 모르니 너그럽게 받는다) */
function tierOf(fn, ev, ctx) {
  let r;
  try { r = fn(ev, ctx); } catch { return null; }
  if (r == null || r === false) return null;
  if (typeof r === 'object') r = r.tier ?? r.t ?? r.level ?? null;
  if (typeof r === 'number') return r >= 1 && r <= 4 ? 'T' + r : null;
  if (typeof r === 'string') { const m = /T?([1-4])/i.exec(r); return m ? 'T' + m[1] : null; }
  return null;
}

/** 경기 하나: 원자료 기록 (JSON 으로 옮길 수 있게) */
function runMatch(mods, i, o) {
  const { data, sim, tiers } = mods;
  const B = data.BALANCE;
  const L = B.field.halfLength; const GW = B.field.goal.halfWidth; const GH = B.field.goal.height;
  const classes = (B.feel && B.feel.classes) || {};
  const teams = data.listTeams().map((t) => t.id);
  const pitches = data.listPitches().map((p) => p.id);
  const home = teams[i % teams.length];
  let away = teams[(3 * i + 1) % teams.length]; if (away === home) away = teams[(3 * i + 2) % teams.length];
  const pitch = pitches[i % pitches.length];
  const d = o.diff;
  const m = sim.createMatch({ home, away, pitch, seed: o.seed + i, difficulty: [d, d], halfSeconds: o.half, headless: false, humans: [], options: { cutin: o.cutin, intro: false } });
  const noticeFn = tiers && typeof tiers.noticeTier === 'function' ? tiers.noticeTier : null;

  const M = {
    i, home, away, pitch, d, real: 0, play: 0, flow: 0, kickoffTicks: 0, cine: {}, hs: 0, slow: 0,
    hsCause: { football: 0, special: 0, steal: 0, other: 0 }, hsCls: {},
    runs: [], interrupts: 0, longCutins: 0,
    sp: [], // 필살 발동 기록 { kind, first, sToRel }
    resol: [], // { duel, judgeToEnd, loss }
    clashToEnd: [], kickoffSpecials: 0, goalToKick: [],
    shots: 0, shotDistKnown: true, long16: 0, onT: 0, saves: 0, posts: 0, near: 0, nearEvents: 0, perfectNormal: 0, overheads: 0,
    goals: 0, spGoals: 0, spShots: 0, spShotGoals: 0, noShotRuns: [], golden: false,
    poss: 0, chains: 0, chains3: 0, oneTwo: 0, oneTwoEvents: 0, e2e: 0, kd: 0, kdRecover: [], beat: 0, beatSeen: false,
    regainShot: [], notices: { T1: 0, T2: 0, T3: 0, T4: 0, R: 0 }, eventsSeen: {},
  };
  let run = 0; let stop = null; let stopLen = 0;
  let prevHs = 0; let hsCause = 'other'; let hsClsName = null;
  let prevTickCls = [];
  let regain = null; let chain = null; const passLog = [];
  let curShot = null; let playSinceShot = 0; let longestNoShot = 0;
  const pendingS = new Map(); // `${by}:${id}` → { tick, kind }
  const firstOf = new Map();
  const seenRid = new Set();
  let lastKickoffWhistle = -1e9;
  let lastGoalTick = null;
  const downWatch = new Map(); // victim → knockdown tick
  // 필살 해결 추적: 발동 뒤 결과 사건 → 1× 로 돌아올 때까지
  let resol = null; // { startTick (S), duel, judgeTick, lossTicks, open }
  let clashOpen = null;
  let guard = 0;

  while (m.phase !== 'ended' && guard++ < 600000) {
    sim.step(m, []);
    M.real++;
    const t = m.tick;
    const isPlay = m.phase === 'play';
    const oneX = isPlay && !m.cine && m.time.hitStop === 0 && !(m.time.scale < 1);
    if (m.phase === 'kickoff') M.kickoffTicks++;
    // S 누름: 새 필살 기록(match.spx.live 의 새 rid)이 보인 틱. 사건이 아니라 상태를 읽는다(읽기만).
    if (m.spx && Array.isArray(m.spx.live)) {
      M.spxSeen = true;
      for (const R of m.spx.live) if (!seenRid.has(R.rid)) { seenRid.add(R.rid); pendingS.set(R.by + ':' + R.id, { tick: t, kind: R.kind, loss: 0 }); }
    }
    // 이 틱의 cls 사건
    const tickCls = [];
    for (const ev of m.events) if (ev.cls) tickCls.push(ev);
    // 전역 정지 원인: hitStop 이 새로 오르거나 늘면 이번·지난 틱의 전역 cls 중 정지가 가장 긴 것
    if (m.time.hitStop > 0 && m.time.hitStop >= prevHs) {
      let best = null; let bestHs = -1;
      for (const ev of [...tickCls, ...prevTickCls]) {
        const c = classes[ev.cls]; if (!c) continue;
        const hsv = Array.isArray(c.hitStop) ? c.hitStop[1] : c.hitStop || 0;
        const glob = c.scope === 'global' || ev.cls === 'goal' || ev.cls === 'clash';
        if (glob && hsv >= bestHs) { best = ev; bestHs = hsv; }
      }
      const cls = best ? (best.cls === 'kick_shot' && best.kind === 'clear' ? 'kick_clear' : best.cls) : null;
      hsClsName = cls || '?';
      hsCause = !cls ? 'other' : FOOTBALL_CLS.has(cls) ? 'football' : SPECIAL_CLS.has(cls) ? 'special' : STEAL_CLS.has(cls) ? 'steal' : 'other';
    }
    prevHs = m.time.hitStop;
    prevTickCls = tickCls;

    if (isPlay) {
      M.play++;
      if (m.cine) M.cine[m.cine.kind] = (M.cine[m.cine.kind] || 0) + 1;
      else if (m.time.hitStop > 0) { M.hs++; M.hsCause[hsCause]++; M.hsCls[hsClsName] = (M.hsCls[hsClsName] || 0) + 1; }
      else if (m.time.scale < 1) M.slow++;
      else M.flow++;
    }
    // 끊김 구간 (pace_probe2): play 1× 가 아닌 틱이 6f 이상 이어지면 끊김. 킥오프·골은 항상 끊김.
    {
      let k = null;
      if (!isPlay) k = m.phase;
      else if (m.cine) k = 'cine_' + m.cine.kind;
      else if (m.time.hitStop > 0) k = 'hitstop';
      else if (m.time.scale < 0.95) k = 'slow';
      if (k === null) {
        if (stop) {
          if (stopLen >= 6 || stop === 'kickoff' || stop === 'goal') { if (run > 0) M.runs.push(run); run = 0; if (stopLen >= 6) M.interrupts++; }
          stop = null; stopLen = 0;
        }
        run++;
      } else { if (stop && stop !== k && !(stop.startsWith('cine') && k.startsWith('cine'))) { /* 이어진 끊김 */ } stop = k; stopLen++; }
    }
    if (!oneX) for (const ps of pendingS.values()) ps.loss++;
    if (oneX) { playSinceShot++; if (playSinceShot > longestNoShot) longestNoShot = playSinceShot; }

    // 아까운 슛 (골라인 평면을 지난 점)
    if (curShot && isPlay) {
      const b = m.ball; const dir = curShot.team === 0 ? 1 : -1;
      if (b.x * dir >= L - 0.3 && !curShot.done) {
        curShot.done = true;
        if (!curShot.goal && !curShot.saved && !curShot.post) {
          const az = Math.abs(b.z); const y = b.y;
          if (az < GW + 1.5 && y < GH + 0.9 && !(az < GW && y < GH)) M.near++;
        }
      }
      if (t - curShot.tick > 150) curShot = null;
    }

    // 필살 해결 추적
    if (resol && resol.open) {
      if (!oneX) resol.lossTicks++;
      if (resol.judgeTick != null && (oneX || !isPlay)) {
        M.resol.push({ duel: resol.duel, judgeToEnd: t - resol.judgeTick, loss: resol.lossTicks });
        resol.open = false; resol = null;
      } else if (t - resol.startTick > 900) { resol.open = false; resol = null; }
    }
    if (clashOpen && clashOpen.result && (oneX || !isPlay)) { M.clashToEnd.push(t - clashOpen.start); clashOpen = null; }
    else if (clashOpen && t - clashOpen.start > 900) clashOpen = null;

    // 넉다운 회복
    for (const [vid, kt] of downWatch) {
      const p = m.players[vid];
      if (!p || !DOWN_STATES.has(p.state)) { M.kdRecover.push(t - kt); downWatch.delete(vid); }
      else if (t - kt > 1200) downWatch.delete(vid);
    }

    for (const ev of m.events) {
      M.eventsSeen[ev.type] = (M.eventsSeen[ev.type] || 0) + 1;
      if (noticeFn) {
        // 필살기 결과 글자(side 'result', PLAY3 2.8 이 필살기마다 하나씩 요구한다)는 자리도 뜻도 배너와 달라 제 줄(N5)로 센다. N1 · N4 의 기준은 그대로다
        let seat = null;
        const tr = tierOf((e, c) => { const r = noticeFn(e, c); seat = r && r.side; return r; }, ev, { match: m, humanTeam: -1, human: false });
        if (tr) { if (seat === 'result') M.notices.R++; else M.notices[tr]++; }
      }
      switch (ev.type) {
        case 'whistle': if (ev.kind === 'kickoff') { lastKickoffWhistle = t; if (lastGoalTick != null) { M.goalToKick.push(t - lastGoalTick); lastGoalTick = null; } } break;
        case 'kickoff':
          regain = { team: ev.team, tick: t, kickoff: true }; chain = null; playSinceShot = 0;
          break;
        case 'shot': {
          M.shots++; if (ev.onTarget) M.onT++;
          if (typeof ev.dist === 'number') { if (ev.dist >= 16) M.long16++; } else M.shotDistKnown = false;
          if (ev.perfect && (ev.kind === 'normal' || ev.kind == null)) M.perfectNormal++;
          if (ev.kind === 'overhead') M.overheads++;
          if (regain && regain.team === ev.team) { if (!regain.kickoff) M.regainShot.push((t - regain.tick) / 60); regain = null; }
          curShot = { team: ev.team, tick: t, goal: false, saved: false, post: false, done: false };
          M.noShotRuns.push(playSinceShot); playSinceShot = 0;
          break; }
        case 'nearMiss': M.nearEvents++; if (curShot) curShot.done = true; break;
        case 'special': {
          const key = ev.by + ':' + ev.id;
          if (ev.phase === 'queued' && !pendingS.has(key)) pendingS.set(key, { tick: t, kind: ev.kind, loss: 0 });
          if (ev.phase === 'cutin') { firstOf.set(key, !!ev.first); if ((ev.len || 0) >= 20) M.longCutins++; }
          if (ev.phase === 'release') {
            const s = pendingS.get(key);
            const first = firstOf.has(key) ? firstOf.get(key) : null;
            M.sp.push({ kind: ev.kind, first, sToRel: s ? t - s.tick : null });
            pendingS.delete(key);
            if (ev.kind !== 'save' && t - lastKickoffWhistle <= 180) M.kickoffSpecials++;
            if (ev.kind === 'shot' || ev.kind === 'ultimate') {
              M.spShots++;
              M.noShotRuns.push(playSinceShot); playSinceShot = 0;
              if (regain && regain.team === ev.team) { if (!regain.kickoff) M.regainShot.push((t - regain.tick) / 60); regain = null; }
              resol = { startTick: s ? s.tick : t, duel: false, judgeTick: null, lossTicks: s ? s.loss : 0, open: true, team: ev.team };
              curShot = { team: ev.team, tick: t, goal: false, saved: false, post: false, done: false, special: true };
            }
          }
          break; }
        case 'clash':
          if (ev.stage === 'start') { clashOpen = { start: t, result: false }; if (resol && resol.judgeTick == null) { resol.duel = !!ev.saveId; resol.judgeTick = t; } }
          if (ev.stage === 'result' && clashOpen) clashOpen.result = true;
          break;
        case 'save': M.saves++; if (curShot) curShot.saved = true; if (resol && resol.judgeTick == null) resol.judgeTick = t; break;
        case 'catch': case 'parry': if (resol && resol.judgeTick == null) resol.judgeTick = t; break;
        case 'ballPost': M.posts++; if (curShot) curShot.post = true; if (resol && resol.judgeTick == null) resol.judgeTick = t; break;
        case 'goal':
          M.goals++; if (ev.special) M.spGoals++;
          if (curShot) { curShot.goal = true; if (curShot.special) M.spShotGoals++; }
          if (resol && resol.judgeTick == null) resol.judgeTick = t;
          lastGoalTick = t;
          break;
        case 'possession': {
          let changed = false;
          if (ev.how !== 'kickoff' && ev.prevTeam != null && ev.prevTeam !== -1 && ev.team !== ev.prevTeam) changed = true;
          else if (ev.how !== 'kickoff' && ev.prevTeam === -1 && m.ball.lastTouchTeam !== ev.team && (!regain || regain.team !== ev.team)) changed = true;
          if (changed) {
            M.poss++;
            const pl = m.players[ev.player]; const dir = ev.team === 0 ? 1 : -1;
            regain = { team: ev.team, tick: t, x: pl ? pl.x * dir : 0 };
          }
          if (!chain || chain.team !== ev.team) { if (chain) { M.chains++; if (chain.passes >= 3) M.chains3++; } chain = { team: ev.team, passes: 0 }; }
          break; }
        case 'passDone': {
          const p = m.players[ev.by];
          if (chain && p && chain.team === p.team) chain.passes++;
          if (p) passLog.push({ by: ev.by, to: ev.to, tick: t, team: p.team, byX: p.x * (p.team === 0 ? 1 : -1) });
          while (passLog.length > 4) passLog.shift();
          const n = passLog.length;
          if (n >= 2) {
            const a = passLog[n - 2]; const c = passLog[n - 1];
            if (a.team === c.team && a.by === c.to && a.to === c.by && c.tick - a.tick <= 120) {
              const ret = m.players[c.to]; const xNow = ret.x * (ret.team === 0 ? 1 : -1);
              if (xNow - a.byX >= 3) M.oneTwo++;
            }
          }
          break; }
        case 'oneTwo': M.oneTwoEvents++; break;
        case 'beat': if (ev.real !== false) M.beat++; M.beatSeen = true; break;      // P7 은 화면과 소리가 말하는 제침만 센다 (POLISH_SPEC 3.4)
        case 'knockdown': M.kd++; downWatch.set(ev.victim, t); break;
        default: break;
      }
    }
    // 끝에서 끝 전환: 자기 3분의 1에서 되찾고 10초 안에 상대 3분의 1
    if (regain && !regain.kickoff && !regain.e2eDone && regain.x < -L / 3 && isPlay) {
      const dir = regain.team === 0 ? 1 : -1;
      if (m.ball.x * dir > L / 3 && m.ball.lastTouchTeam === regain.team) { if (t - regain.tick <= 600) M.e2e++; regain.e2eDone = true; }
    }
  }
  if (run > 0) M.runs.push(run);
  if (chain) { M.chains++; if (chain.passes >= 3) M.chains3++; }
  M.noShotRuns.push(playSinceShot);
  M.longestNoShot = longestNoShot;
  M.score = m.score.slice();
  M.golden = !!(m.result && m.result.golden);
  M.hasNotice = !!noticeFn;
  return M;
}

// ── 워커 ───────────────────────────────────────────────────────────────────
if (!isMainThread && workerData && workerData.feelprobeSim) {
  const mods = await loadModules();
  for (const i of workerData.list) {
    const M = runMatch(mods, i, workerData.o);
    parentPort.postMessage({ M });
  }
  parentPort.postMessage({ done: true });
}

/** sim 모드를 돌려 { metrics, detail, notes, seconds } */
export async function runSim(opts = {}) {
  const o = { matches: 24, seed: 1, half: 120, cutin: 'full', diff: 'normal', jobs: Math.max(1, Math.min(os.cpus().length, 4)), ...opts };
  const t0 = Date.now();
  const list = Array.from({ length: o.matches }, (_, i) => i);
  const per = [];
  const jobs = Math.max(1, Math.min(o.jobs, o.matches));
  const tiersPath = process.env.FEELPROBE_TIERS || path.join(ROOT, 'src/ui/tiers.js');
  await new Promise((resolve, reject) => {
    let left = jobs;
    for (let j = 0; j < jobs; j++) {
      const mine = list.filter((i) => i % jobs === j);
      const w = new Worker(SELF, { workerData: { feelprobeSim: true, list: mine, o } });
      w.on('message', (msg) => {
        if (msg.M) {
          per.push(msg.M);
          const M = msg.M;
          if (!o.quiet) process.stdout.write(`  sim #${M.i} ${M.home}-${M.away} ${M.pitch} ${M.score.join(':')}${M.golden ? ' GG' : ''} 실 ${(M.real / 60).toFixed(0)}s 흐름 ${(M.flow / 60).toFixed(0)}s\n`);
        }
        if (msg.done && --left === 0) resolve();
      });
      w.on('error', reject);
    }
  });
  per.sort((a, b) => a.i - b.i);
  const res = aggregate(per, o, fs.existsSync(tiersPath));
  res.seconds = (Date.now() - t0) / 1000;
  res.options = o;
  return res;
}

function aggregate(per, o, tiersExists) {
  const T = THRESHOLDS.sim;
  const N = per.length;
  const S = (k) => per.reduce((s, M) => s + (M[k] || 0), 0);
  const all = (k) => per.flatMap((M) => M[k]);
  const realMin = S('real') / 3600; const flowMin = S('flow') / 3600; const play = S('play');
  const cine = {}; for (const M of per) for (const [k, v] of Object.entries(M.cine)) cine[k] = (cine[k] || 0) + v;
  const cineAll = Object.values(cine).reduce((s, v) => s + v, 0);
  const cause = { football: 0, special: 0, steal: 0, other: 0 }; for (const M of per) for (const k in cause) cause[k] += M.hsCause[k];
  const hsCls = {}; for (const M of per) for (const [k, v] of Object.entries(M.hsCls)) hsCls[k] = (hsCls[k] || 0) + v;
  const seen = {}; for (const M of per) for (const [k, v] of Object.entries(M.eventsSeen)) seen[k] = (seen[k] || 0) + v;
  const metrics = [];
  const J = (id, v, extra) => metrics.push(judge(id, T[id], v, extra));

  J('T1', (S('hs') + cineAll + S('slow')) / play);
  J('T2', (cine.cutin || 0) / realMin);
  J('T3', S('hs') / realMin);
  J('T3b', S('hs') ? cause.football / S('hs') : null);
  J('T3c', cause.steal / realMin);
  J('T4', S('slow') / realMin);
  J('T5', S('interrupts') / flowMin);
  J('T6', timeWeightedP50(all('runs')) / 60);
  J('T7', S('longCutins') / N);
  const sp = all('sp');
  const spSel = (kind, first) => sp.filter((x) => x.kind === kind && x.first === first && x.sToRel != null).map((x) => x.sToRel);
  const queuedSeen = sp.some((x) => x.sToRel != null);
  const naQ = queuedSeen ? undefined : "match.spx.live 또는 special{phase:'queued'}";
  J('T8a_first', q(spSel('shot', true), 0.9), { na: naQ, n: spSel('shot', true).length });
  J('T8a_repeat', q(spSel('shot', false), 0.9), { na: naQ, n: spSel('shot', false).length });
  J('T8b_first', q(spSel('ultimate', true), 0.9), { na: naQ, n: spSel('ultimate', true).length });
  J('T8b_repeat', q(spSel('ultimate', false), 0.9), { na: naQ, n: spSel('ultimate', false).length });
  const rs = all('resol');
  const rNo = rs.filter((r) => !r.duel); const rDu = rs.filter((r) => r.duel);
  J('T8c_nosave', q(rNo.map((r) => r.judgeToEnd), 0.9), { n: rNo.length, note: '판정면 = 필살 슛 뒤 첫 격돌 시작(saveId 없음)·골·세이브·골대 틱' });
  J('T8c_duel', q(rDu.map((r) => r.judgeToEnd), 0.9), { n: rDu.length, note: '판정면 = 필살 세이브(saveId) 격돌 시작' });
  J('T8d', q(all('clashToEnd'), 0.9), { n: all('clashToEnd').length });
  J('T8e_nosave', q(rNo.map((r) => r.loss), 0.9), { n: rNo.length, note: 'S 부터 결과 정지 끝까지 1× 가 아닌 실틱' });
  J('T8e_duel', q(rDu.map((r) => r.loss), 0.9), { n: rDu.length });
  J('T9', S('kickoffSpecials'));
  J('T10', S('kickoffTicks') / 60 / realMin);
  const g2k = q(all('goalToKick'), 0.5);
  J('T11_on', null, { na: 'createMatch 옵션 replay (리플레이 없음)' });
  J('T11_off', g2k, { n: all('goalToKick').length, note: '지금 빌드는 리플레이가 없어 끔 기준' });

  J('C1', S('shots') / flowMin, { note: '일반 슛 사건만. 필살 슛 ' + (S('spShots') / flowMin).toFixed(2) + '/흐름분 별도' });
  J('C2', S('shots') ? S('onT') / S('shots') : null);
  const nearN = S('nearEvents') > 0 ? S('nearEvents') : S('near');
  J('C3', (nearN + S('posts')) / N, { note: `아까운 슛 ${(nearN / N).toFixed(2)} (${S('nearEvents') > 0 ? 'nearMiss 사건' : '골라인 평면 기하'}) + 골대 ${(S('posts') / N).toFixed(2)}` });
  J('C4', per.every((M) => M.shotDistKnown) ? S('long16') / N : null, { needs: 'shot.dist' });
  J('C5', S('saves') / flowMin);
  J('C6', S('perfectNormal') / N);
  J('C7', S('overheads') / N);
  J('C8_goals', S('goals') / N);
  J('C8_spShare', S('goals') ? S('spGoals') / S('goals') : null);
  J('C9', S('spShots') ? S('spGoals') / S('spShots') : null, { note: 'goal.special 이 있는 골 ÷ 필살 슛·궁극기 발동' });
  J('C10', q(per.map((M) => M.longestNoShot / 60), 0.9));
  J('C11', per.filter((M) => M.golden).length / N);
  J('P1', S('poss') / flowMin);
  J('P2', S('chains') ? S('chains3') / S('chains') : null);
  J('P3', (S('oneTwoEvents') > 0 ? S('oneTwoEvents') : S('oneTwo')) / N, { note: S('oneTwoEvents') > 0 ? 'oneTwo 사건' : '패스 뒤 2초 안에 3 m 이상 전진하며 다시 받음' });
  J('P4', S('e2e') / flowMin);
  J('P5_rate', S('kd') / realMin);
  J('P5_recover', mean(all('kdRecover')), { n: all('kdRecover').length });
  J('P7', per.some((M) => M.beatSeen) ? S('beat') / N : null, { na: per.some((M) => M.beatSeen) ? undefined : 'beat 사건' });
  J('regainShot', q(all('regainShot'), 0.5));
  const hasN = per.some((M) => M.hasNotice);
  const naN = hasN ? undefined : tiersExists ? 'src/ui/tiers.js 의 noticeTier 함수' : 'src/ui/tiers.js (F-16)';
  const nt = { T1: 0, T2: 0, T3: 0, T4: 0, R: 0 }; for (const M of per) for (const k in nt) nt[k] += M.notices[k];
  J('N1', (nt.T1 + nt.T2) / flowMin, { na: naN });
  J('N2', nt.T3 / flowMin, { na: naN });
  J('N3', nt.T4 / flowMin, { na: naN });
  J('N4', (nt.T1 + nt.T2 + nt.T3 + nt.T4) / flowMin, { na: naN });
  J('N5', nt.R / flowMin, { na: naN, note: `결과 글자까지 더하면 T1+T2 ${((nt.T1 + nt.T2 + nt.R) / flowMin).toFixed(2)} · 합계 ${((nt.T1 + nt.T2 + nt.T3 + nt.T4 + nt.R) / flowMin).toFixed(2)}` });

  const detail = {
    matches: N, realMinPerMatch: realMin / N, flowMinPerMatch: flowMin / N, playMinPerMatch: play / 3600 / N,
    cineTicksPerRealMin: Object.fromEntries(Object.entries(cine).map(([k, v]) => [k, +(v / realMin).toFixed(1)])),
    hsCausePerRealMin: Object.fromEntries(Object.entries(cause).map(([k, v]) => [k, +(v / realMin).toFixed(1)])),
    hsByClsPerRealMin: Object.fromEntries(Object.entries(hsCls).sort((a, b) => b[1] - a[1]).map(([k, v]) => [k, +(v / realMin).toFixed(1)])),
    specials: { releases: sp.length, perMatch: sp.length / N, spShotsPerMatch: S('spShots') / N, resolutions: rs.length, duels: rDu.length },
    goals: S('goals') / N, shots: S('shots') / N, saves: S('saves') / N,
    goalToKickoff: { n: all('goalToKick').length, p50: q(all('goalToKick'), 0.5), p90: q(all('goalToKick'), 0.9) },
    eventTypesSeen: seen,
    perMatch: per.map((M) => ({ i: M.i, home: M.home, away: M.away, pitch: M.pitch, score: M.score, golden: M.golden, realSec: +(M.real / 60).toFixed(1), flowSec: +(M.flow / 60).toFixed(1), shots: M.shots, spShots: M.spShots, goals: M.goals })),
  };
  const notes = [];
  if (!seen.nearMiss) notes.push('nearMiss 사건 없음 → 아까운 슛은 골라인 평면 기하로 셈 (골대 밖 1.5 m · 크로스바 위 0.9 m 안)');
  if (!seen.oneTwo) notes.push('oneTwo 사건 없음 → 원투는 패스 기록으로 셈');
  if (!seen.edge) notes.push('edge 사건 없음 → T8c 판정면은 결과 사건 틱');
  return { metrics, detail, notes };
}
