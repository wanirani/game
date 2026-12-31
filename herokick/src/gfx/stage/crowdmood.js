// src/gfx/stage/crowdmood.js — crowd mood model (STADIUM_SPEC 4.5). Pure: numbers only, no three/DOM, no per-frame allocation.
//# allFunctionsCalledOnLoad
// Fed by events + state; read by crowd.js / crowdfx.js and (later) audio through ctx.stage.crowdMood. Side 0 = team 0's fans.

import { BALANCE } from '../../data/index.js';

const L = BALANCE.field.halfLength;
const GOLD_FLOOR = [0.6, 0.7, 0.8, 0.9, 0.95];
const GOLD_HZ = [2.0, 2.2, 2.4, 2.6, 2.6];
const cl = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
/** Seeded hash of two ints → [0,1) (shared with crowd.js / crowdfx.js) */
export const hashF = (a, b) => { let h = (a * 374761393 + b * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

/** Same formula as audio/crowd.js tensionOf */
export function tensionOf(m) {
  if (!m || !m.ball) return 0;
  if (m.phase !== 'play') return m.phase === 'goal' ? 1 : 0.1;
  const b = m.ball;
  const near = cl(1 - (L - Math.abs(b.x)) / 12);
  const special = m.cine || b.mode === 'special' || m.clash ? 1 : 0;
  return Math.max(near * 0.8, b.shot || b.sp ? 0.6 : 0, special, m.period === 3 ? 0.25 : 0);
}

// key tables (event-time code only)
const K = (p) => [p + '0', p + '1'];
const CE = K('celebrate'), DE = K('despair'), HY = K('hype');
const FIELDS = ['tension', 'tensionRaw', 'excite', 'hype0', 'hype1', 'stand0', 'stand1', 'standN', 'lean0', 'lean1',
  'celebrate0', 'celebrate1', 'despair0', 'despair1', 'armsUp0', 'armsUp1', 'clap0', 'clap1', 'flash', 'wavePos', 'waveK',
  'tifo', 'tifoGold', 'gasp0x', 'gasp0z', 'gasp0t', 'gasp0a', 'gasp1x', 'gasp1z', 'gasp1t', 'gasp1a', 'gasp0k', 'gasp1k', 'phones', 'goalT', 'chant', 'beat', 't'];
// private numeric state: one Float64Array (closure `let` doubles and keyed stores box a HeapNumber per write)
const IMP0 = 0, IMP1 = 1, HOLD0 = 2, HOLD1 = 3, DHOLD0 = 4, DHOLD1 = 5, FLOOR = 6, FLOORT = 7, LULL = 8, QUIET = 9,
  WAVET = 10, WAVECOOL = 11, TIFOTO = 12, PHONET = 13;

export function createCrowdMood(seed = 1) {
  // every public field declared up front: a fast object with in-place double fields, so per-frame writes allocate nothing
  const o = {
    ringLen: 188.5, beatHz: 2, version: 1,
    tension: 0, tensionRaw: 0, excite: 0, hype0: 0, hype1: 0, stand0: 0, stand1: 0, standN: 0, lean0: 0, lean1: 0,
    celebrate0: 0, celebrate1: 0, despair0: 0, despair1: 0, armsUp0: 0, armsUp1: 0, clap0: 0, clap1: 0, flash: 0, wavePos: 0, waveK: 0,
    tifo: 0, tifoGold: 0, gasp0x: 0, gasp0z: 0, gasp0t: 0, gasp0a: 0, gasp1x: 0, gasp1z: 0, gasp1t: 0, gasp1a: 0,
    // gasp?k 1 = a near miss (hands on the head), 0 = a blow (they rise) · phones 0…1 at a special · goalT = t of the last goal
    gasp0k: 0, gasp1k: 0, phones: 0, goalT: 0, chant: 0, beat: 0, t: 0,
    reset: null, onEvent: null, update: null, startWave: null, gasp: null,
  };
  const P = new Float64Array(14);
  let waveN = 0, gasN = 0, golden = -1, phase = '';
  const team = (m, id) => (m && m.players && m.players[id] ? m.players[id].team : -1);
  function poke() { P[QUIET] = 0; }
  function gasp(x, z, a, k) {
    // a blow does not wipe out the "oh no" of a near miss that is still going on
    let one = gasN++ & 1;
    if (!k && (one ? o.gasp1k > 0 && o.t - o.gasp1t < 1.6 : o.gasp0k > 0 && o.t - o.gasp0t < 1.6)) one ^= 1;
    if (one) { o.gasp1x = x || 0; o.gasp1z = z || 0; o.gasp1t = o.t; o.gasp1a = a; o.gasp1k = k ? 1 : 0; }
    else { o.gasp0x = x || 0; o.gasp0z = z || 0; o.gasp0t = o.t; o.gasp0a = a; o.gasp0k = k ? 1 : 0; }
    poke();
  }
  function setFloor(v, sec) { if (v >= P[FLOOR] || P[FLOORT] <= 0) { P[FLOOR] = v; P[FLOORT] = sec; } }
  function imp(t, v) { if (t === 0) P[IMP0] = Math.min(1, P[IMP0] + v); else if (t === 1) P[IMP1] = Math.min(1, P[IMP1] + v); poke(); }
  function cele(t, v, sec) { if (t < 0 || t > 1) return; o[CE[t]] = Math.max(o[CE[t]], v); P[HOLD0 + t] = Math.max(P[HOLD0 + t], sec); }
  function desp(t, v, sec) { if (t < 0 || t > 1) return; o[DE[t]] = Math.max(o[DE[t]], v); P[DHOLD0 + t] = Math.max(P[DHOLD0 + t], sec); }
  function hype(t, v) { if (t === 0 || t === 1) o[HY[t]] = Math.min(1, o[HY[t]] + v); }
  function fulltime(m, winner) {
    if (winner === 0 || winner === 1) { o.goalT = o.t; cele(winner, 1, 8); desp(1 - winner, 0.6, 6); o.flash = 1; } else { o.clap0 = o.clap1 = 1; }
  }

  o.reset = function reset(m) {
    for (const k of FIELDS) o[k] = 0;
    P.fill(0);
    P[WAVECOOL] = 20; waveN = 0; golden = -1;
    phase = m ? m.phase : '';
    o.goalT = -99; o.gasp0t = o.gasp1t = -9;
    if (phase === 'intro') o.tifo = P[TIFOTO] = 1;
    if (m && m.period === 3) golden = 0;
    o.beatHz = 2;
    o.version++;
  };

  o.onEvent = function onEvent(ev, m) {
    const x = ev.x, z = ev.z;
    switch (ev.type) {
      case 'phase':
        phase = ev.phase;
        if (ev.phase === 'intro') P[TIFOTO] = 1;
        if (ev.phase === 'halftime' || ev.phase === 'fulltime') { P[TIFOTO] = 0; o.waveK = 0; }
        break;
      case 'whistle':
        if (ev.kind === 'kickoff') { P[TIFOTO] = 0; o.clap0 = o.clap1 = 1; setFloor(0.3, 2); }
        else if (ev.kind === 'half') o.clap0 = o.clap1 = 1;
        else if (ev.kind === 'full' && m && m.score) fulltime(m, m.score[0] > m.score[1] ? 0 : m.score[1] > m.score[0] ? 1 : -1);
        break;
      case 'kickoff': o.clap0 = o.clap1 = Math.max(o.clap0, 1); break;
      case 'matchEnd': fulltime(m, ev.winner); break;
      case 'shot': imp(ev.team, ev.onTarget ? 0.9 : 0.6); o.excite = Math.min(1, o.excite + 0.4); setFloor(0.75, 1.2); break;
      case 'ballPost': { gasp(x, z, 1, 1); const s = m && m.ball ? m.ball.lastTouchTeam : -1; desp(s, 0.4, 1.5); break; }
      case 'nearMiss': gasp(x, z, 1, 1); break;
      case 'save': {   // catch/parry follow on the same tick: react once
        const d = team(m, ev.gk);
        if (d < 0) break;
        imp(d, 0.5); cele(d, 0.35, 1.2); desp(1 - d, 0.35, 1.2);
        if (ev.special) o.flash = Math.max(o.flash, 0.4);
        break;
      }
      case 'goal': {
        const t = ev.team;
        o[DE[t]] = 0; P[DHOLD0 + t] = 0; o[CE[1 - t]] = 0; P[HOLD0 + 1 - t] = 0;     // a save or the post just before the goal: that mood is over (the scoring side never holds its head)
        cele(t, 1, ev.golden ? 10 : 0); desp(1 - t, 1, ev.golden ? 10 : 0); o.goalT = o.t;
        o.flash = o.excite = o.tension = 1; imp(t, 1);
        break;
      }
      case 'special':
        if (ev.phase === 'cutin') {
          setFloor(1, 1.5); o.tension = 1; imp(0, 0.8); imp(1, 0.8); imp(ev.team, 1);
          o.flash = Math.max(o.flash, ev.ultimate ? 1 : 0.6); P[PHONET] = ev.ultimate ? 5 : 3.5;
        } else if (ev.phase === 'release') gasp(x, z, ev.ultimate ? 1 : 0.8);
        else if (ev.phase === 'impact') { gasp(x, z, 0.9); o.excite = Math.min(1, o.excite + 0.3); }
        break;
      case 'hit':
        if (ev.cls === 'special_hit') gasp(x, z, 0.7); else if (ev.cls === 'heavy' || ev.cls === 'counter') { gasp(x, z, 0.8); o.excite = Math.min(1, o.excite + 0.2); }
        break;
      case 'knockdown': gasp(x, z, 0.3); break;
      case 'perfectDodge': gasp(x, z, 0.3); o.excite = Math.min(1, o.excite + 0.2); break;
      case 'clash':
        if (ev.stage === 'start') { P[IMP0] = P[IMP1] = 0.9; setFloor(1, 2.5); o.tension = 1; poke(); }
        else if (ev.stage === 'result') {
          const s = team(m, ev.shooter);
          cele(ev.result === 'goal' ? s : s >= 0 ? 1 - s : -1, 0.7, 2); gasp(x, z, 1);
        }
        break;
      case 'combo': if (ev.count >= 3) hype(team(m, ev.by), 0.15); break;
      case 'steal': hype(team(m, ev.by), 0.2); break;
      case 'clock': if (ev.kind === 'count') { setFloor(0.6, 1.2); o.clap0 = Math.max(o.clap0, 0.6); o.clap1 = Math.max(o.clap1, 0.6); } break;
      case 'golden':
        golden = cl(ev.stage | 0, 0, 4); o.beatHz = GOLD_HZ[golden];
        if (golden === 0) { P[TIFOTO] = 1; o.tifoGold = 1; }
        poke();
        break;
      case 'hazard': if (ev.stage === 'start') gasp(x, z, ev.kind === 'meteor' ? 0.8 : 0.4); break;
      default: break;
    }
  };

  /**
   * dt = crowd clock (0 in time-stop). m = match or null (title backdrop driver).
   * Written flat on purpose: no helper calls and no Math.max/min on doubles. V8's mid tier (Maglev, where a once-per-frame
   * function stays for minutes) boxes every double passed to or returned from a call that it does not inline.
   */
  o.update = function update(dt, m) {
    if (!(dt > 0)) return;
    const t = o.t + dt;
    o.t = t;
    let raw;
    const b = m ? m.ball : null;
    if (!m) raw = 0.3 + 0.08 * Math.sin(t * 0.7) * Math.sin(t * 0.23 + seed);
    else {
      // = tensionOf(m), inlined
      if (!b) raw = 0;
      else if (m.phase !== 'play') raw = m.phase === 'goal' ? 1 : 0.1;
      else {
        const ax = b.x < 0 ? -b.x : b.x;
        let near = 1 - (L - ax) / 12;
        near = near < 0 ? 0 : near > 1 ? 1 : near;
        raw = near * 0.8;
        if ((b.shot || b.sp) && raw < 0.6) raw = 0.6;
        if (m.cine || b.mode === 'special' || m.clash) raw = 1;
        if (m.period === 3 && raw < 0.25) raw = 0.25;
      }
      if (m.cine && m.cine.kind === 'cutin' && o.flash < 0.15) o.flash = 0.15;
      if (golden >= 0 && m.period === 3) { const g = GOLD_FLOOR[golden]; if (raw < g) raw = g; }
    }
    if (P[FLOORT] > 0) { P[FLOORT] -= dt; const f = P[FLOOR]; if (raw < f) raw = f; }
    o.tensionRaw = raw;
    let ten = o.tension;
    ten += (raw - ten) * (1 - Math.exp(-dt / (raw > ten ? 0.35 : 2.5)));
    o.tension = ten;
    // half-life factors for this frame
    const k12 = Math.exp((-dt * Math.LN2) / 1.2), k15 = Math.exp((-dt * Math.LN2) / 1.5), k20 = Math.exp((-dt * Math.LN2) / 2.0);
    const k25 = Math.exp((-dt * Math.LN2) / 2.5), k6 = Math.exp((-dt * Math.LN2) / 6);
    // side stand targets from the ball near each attacked goal
    const play = !!b && m.phase === 'play';
    const tm = m ? m.teams : null;
    let own = -1;
    if (play) own = b.owner >= 0 ? team(m, b.owner) : b.shot ? b.shot.team : b.lastTouchTeam;
    P[IMP0] *= k15; P[IMP1] *= k15;
    const inGoal = !!m && m.phase === 'goal';
    let st0 = 0, st1 = 0, hy0 = 0, hy1 = 0;
    {   // side 0
      const dir = play && tm && tm[0] ? tm[0].dir || 1 : 0;
      let ch = 0;
      if (play) { ch = 1 - (L - dir * b.x) / 14; ch = ch < 0 ? 0 : ch > 1 ? 1 : ch; }
      if (own !== 0) ch *= 0.4;
      const ip = P[IMP0];
      let target = 0.12 + 0.9 * ch + ip; target = target < 0 ? 0 : target > 1 ? 1 : target;
      let st = o.stand0;
      st += (target - st) * (1 - Math.exp(-dt / (target > st ? 0.25 : 1.0)));
      let le = 0.6 * ten + 0.4 * ch; le = le < 0 ? 0 : le > 1 ? 1 : le;
      if (!inGoal) { P[HOLD0] -= dt; P[DHOLD0] -= dt; }
      let c = o.celebrate0, d = o.despair0;
      if (P[HOLD0] <= 0 && !(inGoal && c > 0.9)) c *= k20;
      if (P[DHOLD0] <= 0 && !(inGoal && d > 0.9)) d *= k25;
      const cp = o.clap0 * k15;
      hy0 = o.hype0 * k6;
      let au = c; const ip8 = ip * 0.8, hy5 = hy0 * 0.5;
      if (ip8 > au) au = ip8;
      if (hy5 > au) au = hy5;
      au = au < 0 ? 0 : au > 1 ? 1 : au;
      if (c > 0.2 && c > st) st = c;
      if (d > 0.3 && 1 - d < st) st = 1 - d;
      st0 = st;
      o.stand0 = st; o.lean0 = le; o.celebrate0 = c; o.despair0 = d; o.clap0 = cp; o.hype0 = hy0; o.armsUp0 = au;
    }
    {   // side 1
      const dir = play && tm && tm[1] ? tm[1].dir || -1 : 0;
      let ch = 0;
      if (play) { ch = 1 - (L - dir * b.x) / 14; ch = ch < 0 ? 0 : ch > 1 ? 1 : ch; }
      if (own !== 1) ch *= 0.4;
      const ip = P[IMP1];
      let target = 0.12 + 0.9 * ch + ip; target = target < 0 ? 0 : target > 1 ? 1 : target;
      let st = o.stand1;
      st += (target - st) * (1 - Math.exp(-dt / (target > st ? 0.25 : 1.0)));
      let le = 0.6 * ten + 0.4 * ch; le = le < 0 ? 0 : le > 1 ? 1 : le;
      if (!inGoal) { P[HOLD1] -= dt; P[DHOLD1] -= dt; }
      let c = o.celebrate1, d = o.despair1;
      if (P[HOLD1] <= 0 && !(inGoal && c > 0.9)) c *= k20;
      if (P[DHOLD1] <= 0 && !(inGoal && d > 0.9)) d *= k25;
      const cp = o.clap1 * k15;
      hy1 = o.hype1 * k6;
      let au = c; const ip8 = ip * 0.8, hy5 = hy1 * 0.5;
      if (ip8 > au) au = ip8;
      if (hy5 > au) au = hy5;
      au = au < 0 ? 0 : au > 1 ? 1 : au;
      if (c > 0.2 && c > st) st = c;
      if (d > 0.3 && 1 - d < st) st = 1 - d;
      st1 = st;
      o.stand1 = st; o.lean1 = le; o.celebrate1 = c; o.despair1 = d; o.clap1 = cp; o.hype1 = hy1; o.armsUp1 = au;
    }
    o.standN = (st0 > st1 ? st0 : st1) * 0.6;
    o.excite *= k12;
    const fl = o.flash - 0.6 * dt;
    o.flash = fl > 0 ? fl : 0;
    if (P[PHONET] > 0) P[PHONET] -= dt;
    const phTo = P[PHONET] > 0 ? 1 : 0;
    let phn = o.phones;
    phn += (phTo - phn) * (1 - Math.exp(-dt / (phTo > phn ? 0.18 : 0.9)));
    o.phones = phn;
    const tifoTo = P[TIFOTO];
    let tf = o.tifo;
    tf += (tifoTo - tf) * (1 - Math.exp(-dt / (tifoTo > tf ? 0.35 : 0.5)));
    o.tifo = tf;
    if (tf < 0.01 && tifoTo === 0) o.tifoGold = 0;
    let chT = hy0 > hy1 ? hy0 : hy1;
    if (ten > 0.5 && chT < 0.6) chT = 0.6;
    let chn = o.chant;
    chn += (chT - chn) * (1 - Math.exp(-dt / 0.8));
    o.chant = chn;
    o.beat = (o.beat + dt * o.beatHz) % 1;
    // Mexican wave: after a long lull, 14 m/s around the compacted seat ring, 2 laps or 25 s
    P[QUIET] += dt;
    P[LULL] = ten < 0.2 ? P[LULL] + dt : 0;
    if (P[WAVET] > 0) {
      P[WAVET] -= dt;
      o.wavePos = (o.wavePos + 14 * dt) % o.ringLen;
      let wk = o.waveK;
      if (P[WAVET] > 1 && ten <= 0.5) { wk += dt * 2; if (wk > 1) wk = 1; } else { wk -= dt * 2; if (wk < 0) wk = 0; }
      o.waveK = wk;
      if (ten > 0.5 && P[WAVET] > 0.5) P[WAVET] = 0.5;
      if (P[WAVET] <= 0) { o.waveK = 0; P[WAVECOOL] = m ? 40 : 45; }
    } else {
      P[WAVECOOL] -= dt;
      const ok = m ? play && P[LULL] > 12 && P[QUIET] > 12 : true;
      if (ok && P[WAVECOOL] <= 0) startWave();
    }
  };

  /** Lab / title helper: force a wave now (also the lull trigger: event-like, rare) */
  function startWave() { P[WAVET] = Math.min(25, (2 * o.ringLen) / 14); P[WAVECOOL] = 0; o.wavePos = hashF(seed, waveN++) * o.ringLen; }
  o.startWave = startWave;
  o.gasp = gasp;
  // Every number field starts as a mutable double: the first write of a fresh field (a Smi→double change, or the first
  // re-write of a field V8 still treats as constant) would otherwise deoptimise every compiled reader, and a function that
  // runs once per frame then sits for ~10 s in the baseline tier, boxing every double it touches.
  for (let i = 0; i < FIELDS.length; i++) { const k = FIELDS[i]; o[k] = 0.5; o[k] = 0; }
  o.ringLen = 0.5; o.ringLen = 188.5; o.beatHz = 0.5; o.beatHz = 2;
  o.reset(null);
  return o;
}
