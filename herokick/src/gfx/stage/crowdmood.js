// src/gfx/stage/crowdmood.js — crowd mood model (STADIUM_SPEC 4.5). Pure: numbers only, no three/DOM, no per-frame allocation.
// Fed by events + state; read by crowd.js / crowdfx.js and (later) audio through ctx.stage.crowdMood. Side 0 = team 0's fans.

import { BALANCE } from '../../data/index.js';

const L = BALANCE.field.halfLength;
const GOLD_FLOOR = [0.6, 0.7, 0.8, 0.9, 0.95];
const GOLD_HZ = [2.0, 2.2, 2.4, 2.6, 2.6];
const cl = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
const half = (v, dt, h) => v * Math.exp((-dt * Math.LN2) / h);
const ease = (v, to, dt, tau) => v + (to - v) * (1 - Math.exp(-dt / tau));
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

// key tables so per-frame code never builds strings
const K = (p) => [p + '0', p + '1'];
const ST = K('stand'), LE = K('lean'), CE = K('celebrate'), DE = K('despair'), CP = K('clap'), HY = K('hype'), AU = K('armsUp');
const GA = [['gasp0x', 'gasp0z', 'gasp0t', 'gasp0a'], ['gasp1x', 'gasp1z', 'gasp1t', 'gasp1a']];
const FIELDS = ['tension', 'tensionRaw', 'excite', 'hype0', 'hype1', 'stand0', 'stand1', 'standN', 'lean0', 'lean1',
  'celebrate0', 'celebrate1', 'despair0', 'despair1', 'armsUp0', 'armsUp1', 'clap0', 'clap1', 'flash', 'wavePos', 'waveK',
  'tifo', 'tifoGold', 'gasp0x', 'gasp0z', 'gasp0t', 'gasp0a', 'gasp1x', 'gasp1z', 'gasp1t', 'gasp1a', 'chant', 'beat', 't'];

export function createCrowdMood(seed = 1) {
  const o = { ringLen: 188.5, beatHz: 2, version: 1 };
  // private state (closure numbers; nothing allocated after creation)
  let imp0 = 0, imp1 = 0, hold0 = 0, hold1 = 0, dhold0 = 0, dhold1 = 0, floor = 0, floorT = 0;
  let lull = 0, quiet = 0, waveT = 0, waveCool = 20, waveN = 0, tifoTo = 0, gasN = 0, golden = -1, phase = '';
  const team = (m, id) => (m && m.players && m.players[id] ? m.players[id].team : -1);
  function poke() { quiet = 0; }
  function gasp(x, z, a) {
    const k = GA[gasN++ & 1];
    o[k[0]] = x || 0; o[k[1]] = z || 0; o[k[2]] = o.t; o[k[3]] = a;
    poke();
  }
  function setFloor(v, sec) { if (v >= floor || floorT <= 0) { floor = v; floorT = sec; } }
  function imp(t, v) { if (t === 0) imp0 = Math.min(1, imp0 + v); else if (t === 1) imp1 = Math.min(1, imp1 + v); poke(); }
  function cele(t, v, sec) { if (t < 0 || t > 1) return; o[CE[t]] = Math.max(o[CE[t]], v); if (t) hold1 = Math.max(hold1, sec); else hold0 = Math.max(hold0, sec); }
  function desp(t, v, sec) { if (t < 0 || t > 1) return; o[DE[t]] = Math.max(o[DE[t]], v); if (t) dhold1 = Math.max(dhold1, sec); else dhold0 = Math.max(dhold0, sec); }
  function hype(t, v) { if (t === 0 || t === 1) o[HY[t]] = Math.min(1, o[HY[t]] + v); }
  function fulltime(m, winner) {
    if (winner === 0 || winner === 1) { cele(winner, 1, 8); desp(1 - winner, 0.6, 6); o.flash = 1; } else { o.clap0 = o.clap1 = 1; }
  }

  o.reset = function reset(m) {
    for (const k of FIELDS) o[k] = 0;
    imp0 = imp1 = hold0 = hold1 = dhold0 = dhold1 = floor = floorT = lull = quiet = waveT = 0;
    waveCool = 20; waveN = 0; tifoTo = 0; golden = -1;
    phase = m ? m.phase : '';
    if (phase === 'intro') o.tifo = tifoTo = 1;
    if (m && m.period === 3) golden = 0;
    o.beatHz = 2;
    o.version++;
  };

  o.onEvent = function onEvent(ev, m) {
    const x = ev.x, z = ev.z;
    switch (ev.type) {
      case 'phase':
        phase = ev.phase;
        if (ev.phase === 'intro') tifoTo = 1;
        if (ev.phase === 'halftime' || ev.phase === 'fulltime') { tifoTo = 0; o.waveK = 0; }
        break;
      case 'whistle':
        if (ev.kind === 'kickoff') { tifoTo = 0; o.clap0 = o.clap1 = 1; setFloor(0.3, 2); }
        else if (ev.kind === 'half') o.clap0 = o.clap1 = 1;
        else if (ev.kind === 'full' && m && m.score) fulltime(m, m.score[0] > m.score[1] ? 0 : m.score[1] > m.score[0] ? 1 : -1);
        break;
      case 'kickoff': o.clap0 = o.clap1 = Math.max(o.clap0, 1); break;
      case 'matchEnd': fulltime(m, ev.winner); break;
      case 'shot': imp(ev.team, ev.onTarget ? 0.9 : 0.6); o.excite = Math.min(1, o.excite + 0.4); setFloor(0.75, 1.2); break;
      case 'ballPost': { gasp(x, z, 0.8); const s = m && m.ball ? m.ball.lastTouchTeam : -1; desp(s, 0.4, 1.5); break; }
      case 'save': {   // catch/parry follow on the same tick: react once
        const d = team(m, ev.gk);
        if (d < 0) break;
        imp(d, 0.5); cele(d, 0.35, 1.2); desp(1 - d, 0.35, 1.2);
        if (ev.special) o.flash = Math.max(o.flash, 0.4);
        break;
      }
      case 'goal': {
        const t = ev.team;
        cele(t, 1, ev.golden ? 10 : 0); desp(1 - t, 1, ev.golden ? 10 : 0);
        o.flash = o.excite = o.tension = 1; imp(t, 1);
        break;
      }
      case 'special':
        if (ev.phase === 'cutin') {
          setFloor(1, 1.5); o.tension = 1; imp(0, 0.8); imp(1, 0.8); imp(ev.team, 1);
          o.flash = Math.max(o.flash, ev.ultimate ? 1 : 0.6);
        } else if (ev.phase === 'release') gasp(x, z, ev.ultimate ? 1 : 0.6);
        else if (ev.phase === 'impact') { gasp(x, z, 0.5); o.excite = Math.min(1, o.excite + 0.3); }
        break;
      case 'hit':
        if (ev.cls === 'special_hit') gasp(x, z, 0.7); else if (ev.cls === 'heavy' || ev.cls === 'counter') gasp(x, z, 0.5);
        break;
      case 'knockdown': gasp(x, z, 0.3); break;
      case 'perfectDodge': gasp(x, z, 0.3); o.excite = Math.min(1, o.excite + 0.2); break;
      case 'clash':
        if (ev.stage === 'start') { imp0 = imp1 = 0.9; setFloor(1, 2.5); o.tension = 1; poke(); }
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
        if (golden === 0) { tifoTo = 1; o.tifoGold = 1; }
        poke();
        break;
      case 'hazard': if (ev.stage === 'start') gasp(x, z, ev.kind === 'meteor' ? 0.8 : 0.4); break;
      default: break;
    }
  };

  /** dt = crowd clock (0 in time-stop). m = match or null (title backdrop driver) */
  o.update = function update(dt, m) {
    if (!(dt > 0)) return;
    o.t += dt;
    let raw;
    if (!m) raw = 0.3 + 0.08 * Math.sin(o.t * 0.7) * Math.sin(o.t * 0.23 + seed);
    else {
      raw = tensionOf(m);
      if (m.cine && m.cine.kind === 'cutin') o.flash = Math.max(o.flash, 0.15);
      if (golden >= 0 && m.period === 3) raw = Math.max(raw, GOLD_FLOOR[golden]);
    }
    if (floorT > 0) { floorT -= dt; raw = Math.max(raw, floor); }
    o.tensionRaw = raw;
    o.tension = ease(o.tension, raw, dt, raw > o.tension ? 0.35 : 2.5);
    // side stand targets from the ball near each attacked goal
    const b = m && m.ball;
    const play = !!b && m.phase === 'play';
    let own = -1;
    if (play) own = b.owner >= 0 ? team(m, b.owner) : b.shot ? b.shot.team : b.lastTouchTeam;
    imp0 = half(imp0, dt, 1.5); imp1 = half(imp1, dt, 1.5);
    for (let t = 0; t < 2; t++) {
      const dir = play && m.teams && m.teams[t] ? m.teams[t].dir || (t ? -1 : 1) : 0;
      let ch = play ? cl(1 - (L - dir * b.x) / 14) : 0;
      if (t !== own) ch *= 0.4;
      const ip = t ? imp1 : imp0;
      const target = cl(0.12 + 0.9 * ch + ip);
      const sk = ST[t], ck = CE[t], dk = DE[t];
      o[sk] = ease(o[sk], target, dt, target > o[sk] ? 0.25 : 1.0);
      o[LE[t]] = cl(0.6 * o.tension + 0.4 * ch);
      const inGoal = m && m.phase === 'goal';
      if (t) { hold1 -= inGoal ? 0 : dt; dhold1 -= inGoal ? 0 : dt; } else { hold0 -= inGoal ? 0 : dt; dhold0 -= inGoal ? 0 : dt; }
      if ((t ? hold1 : hold0) <= 0 && !(inGoal && o[ck] > 0.9)) o[ck] = half(o[ck], dt, 2.0);
      if ((t ? dhold1 : dhold0) <= 0 && !(inGoal && o[dk] > 0.9)) o[dk] = half(o[dk], dt, 2.5);
      o[CP[t]] = half(o[CP[t]], dt, 1.5);
      o[HY[t]] = half(o[HY[t]], dt, 6);
      o[AU[t]] = cl(Math.max(o[ck], ip * 0.8, o[HY[t]] * 0.5));
      if (o[ck] > 0.2) o[sk] = Math.max(o[sk], o[ck]);
      if (o[dk] > 0.3) o[sk] = Math.min(o[sk], 1 - o[dk]);
    }
    o.standN = Math.max(o.stand0, o.stand1) * 0.6;
    o.excite = half(o.excite, dt, 1.2);
    o.flash = Math.max(0, o.flash - 0.6 * dt);
    o.tifo = ease(o.tifo, tifoTo, dt, tifoTo > o.tifo ? 0.35 : 0.5);
    if (o.tifo < 0.01 && tifoTo === 0) o.tifoGold = 0;
    o.chant = ease(o.chant, Math.max(o.hype0, o.hype1, o.tension > 0.5 ? 0.6 : 0), dt, 0.8);
    o.beat = (o.beat + dt * o.beatHz) % 1;
    // Mexican wave: after a long lull, 14 m/s around the compacted seat ring, 2 laps or 25 s
    quiet += dt;
    lull = o.tension < 0.2 ? lull + dt : 0;
    if (waveT > 0) {
      waveT -= dt;
      o.wavePos = (o.wavePos + 14 * dt) % o.ringLen;
      o.waveK = waveT > 1 && o.tension <= 0.5 ? Math.min(1, o.waveK + dt * 2) : Math.max(0, o.waveK - dt * 2);
      if (o.tension > 0.5) waveT = Math.min(waveT, 0.5);
      if (waveT <= 0) { o.waveK = 0; waveCool = m ? 40 : 45; }
    } else {
      waveCool -= dt;
      const ok = m ? play && lull > 12 && quiet > 12 : true;
      if (ok && waveCool <= 0) { waveT = Math.min(25, (2 * o.ringLen) / 14); o.wavePos = hashF(seed, waveN++) * o.ringLen; }
    }
  };

  /** Lab / title helper: force a wave now */
  o.startWave = function startWave() { waveT = Math.min(25, (2 * o.ringLen) / 14); waveCool = 0; o.wavePos = hashF(seed, waveN++) * o.ringLen; };
  o.gasp = gasp;
  o.reset(null);
  return o;
}
