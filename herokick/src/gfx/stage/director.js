// src/gfx/stage/director.js — event spectacle cue sheets (STADIUM_SPEC 6). Owner gfx-stage (stadium show, lazy: arena.js imports it
//# allFunctionsCalledOnLoad
// with one literal dynamic import, so it is not title-path code).
// Owns what the ambience (ambient.js: lights, sky, theme extras) and the crowd (crowdfx.js: confetti, flares, flashes) do not:
//   fireworks shells in two height layers (peony · ring · willow, with a launch trail), gerb fountains on stand fronts,
//   the LED ribbon (boards.js) and the jumbotron (jumbo.js, grass) / LED ticker (every pitch) messages.
// Cue sheets: kickoff · goal (+ golden / own) · half · full-time finale · golden start + stages · ultimate / special cut-in ·
// clash · big save · post · combo / steal. A fixed 64-slot cue queue on two clocks: realT (LED, jumbotron) and worldT (bursts).
// Pure view: events + state only, seeded hashes at event time, no per-frame allocation. Particles go to the ambience pool
// (arena.show.bursts — 1 draw call, 1 program); without it the fireworks are skipped and the rest still runs.
// fix-stadium: shells, gerbs and the full-time finale sit over the celebrating section (each team's fans are behind the goal it
// attacks: crowd.homeSign), the conceding / losing end stays dark (V5); team colours from teamcolors.js (V2); the finale clears a
// running ticker and the kickoff ticker runs at the whistle (V7); cue arguments are Float64 so seeds never round (RV-12).

import * as THREE from '../three.js';
import { BALANCE, getHero, getSpecial, elementInfo, whoOf } from '../../data/index.js';
import { hashF } from './crowdmood.js';
import { buildBoards } from './boards.js';
import { buildJumbo } from './jumbo.js';
import { teamPalette } from './teamcolors.js';

const L = BALANCE.field.halfLength;
const Q = 64;
// cue ids
const C_SHELL = 1, C_GERB = 2, C_LED = 3, C_JUMBO = 4, C_TICK = 5;
const LED_ID = ['chase', 'strobe', 'gold', 'pulse', 'wave', 'ticker', 'flick'];
const JUMBO_ID = ['goal', 'save', 'golden', 'half', 'full', 'clash', 'kickoff'];
// per tier [low, mid, high, ultra]
const N = {
  goalShells: [4, 8, 12, 14], sparks: [24, 40, 64, 76], gerbs: [0, 3, 6, 8], gerbSparks: [0, 30, 40, 48],
  kickShells: [2, 4, 4, 6], finale: [4, 10, 20, 24], gerbBatches: 6,
};
const WHITE = new THREE.Color(1, 1, 1), GOLD = new THREE.Color('#FFC040'), SILVER = new THREE.Color('#DDE8FF');
const BIG_SAVE_TICKS = 120;

function tierOf(q) { const m = q.maxParticles || 1500; return m >= 4500 ? 3 : m >= 2500 ? 2 : m >= 1000 ? 1 : 0; }
const hz = (a, b, c) => hashF((a | 0) * 7919 + (b | 0), c | 0);

/**
 * buildDirector({ pitch, quality, night, show, props, crowd, board, text, assets }) → Director
 * Director = { group, boards, jumbo, bindRig(rig), setTeams(match), sync(match), onEvent(ev, match), update(dt, worldDt), reset(), info() }
 */
export function buildDirector({ pitch, quality, night = false, show = null, props, crowd = null, board = null, text = null, assets = null, calm = () => false }) {
  const tier = tierOf(quality);
  const group = new THREE.Group();
  group.name = 'stageDirector';
  const placed = (props && props.placed) || new Map();
  const fences = (placed.get('fence') || { mats: [] }).mats;
  const boards = buildBoards({ fences, pitch, night, assets, extra: (props && props.anchors && props.anchors.led) || [] });
  if (boards) group.add(boards.mesh);
  const jumbo = buildJumbo({ board, pitch, quality, text, assets });
  if (jumbo && board) board.hook = jumbo.hook;
  const bursts = show && show.bursts ? show.bursts : null;
  const T = (k, v) => { try { return (text && text(k, v)) || ''; } catch { return ''; } };

  // ── anchors (world) ──
  const stands = (props && props.anchors && props.anchors.stand) || [];
  const v3 = new THREE.Vector3();
  const A = (props && props.anchors) || {};             // stands.js hands over the real roof edges and parapets
  const roofs = A.roofs && A.roofs.length ? A.roofs : A.standMeta && A.standMeta.arena ? [] : stands.map((m) => { v3.set(0, 7.6, -1.2).applyMatrix4(m); return [v3.x, v3.y, v3.z]; });
  const fronts = A.fronts && A.fronts.length ? A.fronts.slice() : [];
  if (!fronts.length) for (const m of stands) for (const lx of [-3.2, 3.2]) { v3.set(lx, 1.25, 2.4).applyMatrix4(m); fronts.push([v3.x, v3.y, v3.z]); }
  if (!fronts.length) for (const sx of [-1, 1]) for (const z of [-7, 7]) fronts.push([sx * (L + 1.3), 0.9, z]);

  // ── state ──
  let rig = null, m = null, realT = 0, worldT = 0, warm = 0;
  const team = [new THREE.Color('#2F62C8'), new THREE.Color('#C83A32')], team2 = [new THREE.Color('#FFFFFF'), new THREE.Color('#FFFFFF')];
  const qt = new Float64Array(Q), qid = new Int8Array(Q), qw = new Uint8Array(Q), qa = new Float64Array(Q * 4);
  const ca = new THREE.Color(), cb = new THREE.Color(), cEl = new THREE.Color();
  const S = { lastShotTick: -9999, lastShotTeam: -1, finale: false, golden: false, clash: false, cutinEnd: 0, shells: 0, tickers: 0 };
  const elemCache = new Map();

  function later(sec, world, cue, a0 = 0, a1 = 0, a2 = 0, a3 = 0) {
    for (let i = 0; i < Q; i++) {
      if (qid[i]) continue;
      qid[i] = cue; qw[i] = world ? 1 : 0; qt[i] = (world ? worldT : realT) + sec;
      qa[i * 4] = a0; qa[i * 4 + 1] = a1; qa[i * 4 + 2] = a2; qa[i * 4 + 3] = a3;
      return true;
    }
    return false;
  }
  const tickerText = ['', '', '', ''];                // event-time strings, referenced by slot from the queue
  function ticker(sec, str, colSel, delay = 0) {
    if (!boards || !str) return;
    const k = S.tickers++ & 3;
    tickerText[k] = str;
    later(delay, false, C_TICK, k, sec, colSel);
  }
  /** drop queued cues of one kind (a goal replaces a pending kickoff/half ticker) */
  function cancel(cue) { for (let i = 0; i < Q; i++) if (qid[i] === cue) qid[i] = 0; }
  function led(name, sec, colSel = -1, dir = 0, delay = 0) { if (boards) later(delay, false, C_LED, LED_ID.indexOf(name), sec, colSel, dir); }
  function colorOf(sel, out) {
    if (sel === 0 || sel === 1) return out.copy(team[sel]);
    if (sel === 2) return out.copy(GOLD);
    if (sel === 3) return out.copy(WHITE);
    if (sel === 4) return out.copy(cEl);
    return null;
  }
  /** lift a kit colour so it reads as light: keep the hue, push the max channel to 1 */
  function bright(c) { const mx = Math.max(c.r, c.g, c.b, 1e-3); return c.multiplyScalar(1 / mx).lerp(WHITE, 0.12); }
  function elemColor(sid, el) {
    const key = sid || el || '';
    let c = elemCache.get(key);
    if (!c) {
      let h = null;
      try { const sp = sid ? getSpecial(sid) : null; h = sp && sp.fx && sp.fx.color; if (!h) h = elementInfo(el || (sp && sp.element)).primary; } catch { h = null; }
      c = new THREE.Color(h || '#FFFFFF');
      elemCache.set(key, c);
    }
    return c;
  }
  function score() { const s = m && m.score; return s ? s[0] + ' : ' + s[1] : ''; }
  function shortOf(t) { const tm = m && m.teams && m.teams[t]; return (tm && (tm.short || tm.name)) || ''; }
  function nameOf(pid) {
    const p = m && m.players && pid >= 0 ? m.players[pid] : null;
    if (!p) return { name: '', heroId: null };
    let n = '';
    try { const h = getHero(whoOf(m, p)); n = (h && h.name) || ''; if (n && h.no) n += ' ' + h.no; } catch { n = ''; }
    return { name: n, heroId: whoOf(m, p) };
  }

  // ── fireworks ──
  /** one shell: layer 0 = low (10–14 m), 1 = high (22–32 m); sx = end (−1/+1, 0 = whole stadium); colour code: team 0/1, 2 gold mix, 3 golden */
  function shell(layer, sx, ctm, seed) {
    if (!bursts) return;
    const h1 = hashF(seed, 1), h2 = hashF(seed, 2), h3 = hashF(seed, 3), h4 = hashF(seed, 4), hc = hashF(seed, 5);
    let x, z, y0;
    const useRoof = roofs.length && h4 < 0.7;
    if (useRoof) {
      // stand roofs nearest the chosen end
      let best = 0, bd = 1e9;
      for (let i = 0; i < roofs.length; i++) { const d = Math.abs(roofs[i][0] - sx * 24) + hashF(seed, 10 + i) * 18; if (d < bd) { bd = d; best = i; } }
      x = roofs[best][0] + (h1 - 0.5) * 8; z = roofs[best][2] + (h2 - 0.5) * 3; y0 = roofs[best][1];
    } else if (h4 < 0.85 || !sx) { x = (sx || (h1 < 0.5 ? -1 : 1)) * (6 + h1 * 22); z = -19 - h2 * 6; y0 = 1.2; }
    else { x = sx * (L + 5 + h1 * 4); z = (h2 - 0.5) * 20; y0 = 1.2; }
    const H = layer ? 22 + 10 * h3 : 10 + 4 * h3;
    let base = ctm;
    if (ctm === 2 || ctm === 3) base = -1;
    // colours: primary 40 · secondary 30 · gold 20 · white 10 (golden: 60% gold)
    const goldShare = ctm === 3 ? 0.6 : 0.2;
    if (base < 0) { if (hc < goldShare) ca.copy(GOLD); else if (hc < goldShare + 0.25) ca.copy(WHITE); else bright(ca.copy(team[hc < 0.8 ? 0 : 1])); }
    else if (ctm === 3 || hc < 0.4) bright(ca.copy(team[base]));
    else if (hc < 0.7) bright(ca.copy(team2[base]));
    else if (hc < 0.9) ca.copy(GOLD);
    else ca.copy(WHITE);
    cb.copy(ca).lerp(WHITE, 0.45);
    const kind = hashF(seed, 6);
    const n = N.sparks[tier];
    const recipe = kind < 0.5 ? 'peony' : kind < 0.8 ? 'ring' : 'willow';
    if (recipe === 'willow') ca.lerp(GOLD, 0.5);
    bursts.emit(recipe, x, y0, z, n, ca, cb, H - y0);
    S.shells++;
  }
  function shellVolley(count, t0, span, sx, ctm, seedBase, highShare = 0.5) {
    for (let i = 0; i < count; i++) {
      const layer = tier === 0 ? 0 : hashF(seedBase, 50 + i) < highShare ? 1 : 0;
      later(t0 + (count > 1 ? (span * i) / (count - 1) : 0), true, C_SHELL, layer, sx, ctm, seedBase * 31 + i);
    }
  }
  function gerbs(t0, sx, ctm, seedBase) {
    const n = N.gerbs[tier];
    if (!n || !bursts) return;
    // fronts nearest the end, n of them
    for (let i = 0; i < n; i++) {
      const fi = Math.floor(hashF(seedBase, 70 + i) * fronts.length);
      let best = fi;
      if (sx) { let bd = 1e9; for (let j = 0; j < fronts.length; j++) { const d = Math.abs(fronts[j][0] - sx * 26) + hashF(seedBase + i, j) * 30; if (d < bd) { bd = d; best = j; } } }
      for (let b = 0; b < N.gerbBatches; b++) later(t0 + b * 0.2, true, C_GERB, best, ctm, i, seedBase + b);
    }
  }
  function gerbBatch(fi, ctm, i) {
    const f = fronts[fi | 0];
    if (!f || !bursts) return;
    if (ctm === 0 || ctm === 1) bright(ca.copy(team[ctm])).lerp(WHITE, 0.3); else ca.copy(GOLD);
    bursts.emit('gerb', f[0], f[1], f[2], Math.ceil(N.gerbSparks[tier] / N.gerbBatches), ca, WHITE, 1);
  }

  // ── cue sheets ──
  function goal(ev) {
    const t = ev.team === 1 ? 1 : 0;
    const sx = Math.sign(ev.x || 0) || (m && m.teams && m.teams[t] ? m.teams[t].dir || 1 : 1);
    const seed = ((ev.tick ?? (m ? m.simTick : 0)) | 0) * 13 + t;
    const golden = !!ev.golden || (m && m.period === 3);
    const sc = nameOf(ev.scorer);
    cancel(C_TICK);
    if (boards) boards.off('ticker');   // a stale kickoff ticker must not show through the chase
    led('chase', 2, t, sx);
    const key = ev.own ? 'banner.ownGoal' : golden ? 'banner.golden.0' : 'banner.goal', big = T(key);
    const who = sc.name ? (ev.own ? sc.name : T('banner.scorer', { name: sc.name })) : '';
    ticker(4, big + (who ? '  ' + who : '') + '   ' + shortOf(0) + ' ' + score() + ' ' + shortOf(1), t, 2);
    if (jumbo) { pendingJumbo(0, { team: t, key, name: sc.name, heroId: sc.heroId, line2: who }); later(0.05, false, C_JUMBO, 0, 6, t, 0); }
    const count = Math.round(N.goalShells[tier] * (golden ? 1.5 : 1));
    shellVolley(count, 0.3, golden ? 2.2 : 1.6, sx, golden ? 3 : t, seed);
    gerbs(0.4, sx, t, seed);
  }
  const jumboData = [null, null, null, null, null, null, null];
  function pendingJumbo(mode, d) { jumboData[mode] = d; }
  /** end (−1/+1) of side t's section: behind the goal it attacks (crowd.js homeSign; without a crowd, the team's dir) */
  function endOf(t) {
    if (crowd && crowd.homeSign) return t === 0 ? crowd.homeSign : -crowd.homeSign;
    const tm = m && m.teams && m.teams[t];
    return tm && tm.dir ? Math.sign(tm.dir) : (t ? -1 : 1);
  }
  function finale(winner, seed) {
    if (S.finale) return;
    S.finale = true;
    const won = winner === 0 || winner === 1;
    const n = N.finale[tier], we = won ? endOf(winner) : 0;
    for (let i = 0; i < n; i++) {
      const layer = tier === 0 ? 0 : i % 2;
      const sx = won ? we : i % 2 ? 1 : -1;            // V5: a win fills the sky over the winners' end only
      const ctm = won ? (hashF(seed, 90 + i) < 0.75 ? winner : 2) : 2;
      later(0.4 + (5.6 * i) / Math.max(1, n - 1), true, C_SHELL, layer, sx, ctm, seed * 17 + i);
    }
    if (won) { gerbs(0.6, we, winner, seed + 3); led('chase', 3, winner, 0); }
    else led('wave', 3);
    // V7: a goal / golden ticker still queued or running must not show over the full-time line
    cancel(C_TICK);
    if (boards) boards.off('ticker');
    const line = T('banner.full') + '   ' + shortOf(0) + ' ' + score() + ' ' + shortOf(1) + (won ? '   ' + shortOf(winner) + ' ' + T('result.win') : '');
    if (boards) boards.setTicker(line);                // the fading old ribbon already carries the full-time line
    ticker(8, line, won ? winner : 2, 0.8);
    if (jumbo) {
      pendingJumbo(4, { team: winner === 0 || winner === 1 ? winner : -1, key: 'banner.full', line2: winner === 0 || winner === 1 ? shortOf(winner) + ' ' + T('result.win') : score() });
      later(0.05, false, C_JUMBO, 4, -1, 0, 0);
    }
  }
  function bigSave(ev, special) {
    const gk = m && m.players && ev.gk >= 0 ? m.players[ev.gk] : null;
    const t = gk ? gk.team : (S.lastShotTeam >= 0 ? 1 - S.lastShotTeam : 0);
    const key = special ? 'hint.gkSave' : ev.kind === 'parry' || ev.kind === 'fingertip' ? 'banner.parry' : 'banner.catch';
    led('pulse', 1, t);
    if (rig) rig.cue('flash', 0.4, team[t]);
    if (jumbo) { const nm = nameOf(ev.gk); pendingJumbo(1, { team: t, key, name: nm.name, heroId: nm.heroId, line2: nm.name }); later(0, false, C_JUMBO, 1, 2, 0, 0); }
    else ticker(2.5, T(key), t);
    if (special && tier >= 2) shellVolley(2, 0.2, 0.4, Math.sign(ev.x || 0), t, ((ev.tick ?? 0) | 0) * 7 + 5, 1);
  }

  const api = {
    group, boards, jumbo,
    bindRig(r) { rig = r; },
    setTeams(match) {
      m = match || null;
      const P = teamPalette(match);
      for (let t = 0; t < 2; t++) { team[t].copy(P.main[t]); team2[t].copy(P.second[t]); }
      // the LED halves wear the colour of the section behind them (team 0 on its end: −homeSign in boards' convention)
      if (boards) boards.setTeams(team[0], team[1], -endOf(0));
      if (jumbo) { jumbo.setMatch(match); jumbo.backdrop(!match); }
      warm = 0;
    },
    sync(match) { if (match) m = match; },
    onEvent(ev, match) {
      if (match) m = match;
      switch (ev.type) {
        case 'goal': goal(ev); break;
        case 'kickoff': {
          const p = ev.period == null ? 1 : ev.period;
          S.finale = false;
          led('chase', 2, -1, 0);
          if (p === 1 || p === 3) {
            ticker(2.4, T('banner.kickoff'), -1, 0.2);      // V7: at the whistle, gone before the first attack
            const n = N.kickShells[tier], seed = ((ev.tick ?? 0) | 0) * 3 + 1;
            for (let i = 0; i < n; i++) later(0.2 + i * 0.25, true, C_SHELL, 0, endOf(i % 2), i % 2, seed + i);   // each end in its own team's colours
            if (jumbo) { pendingJumbo(6, { team: -1, key: 'banner.kickoff' }); later(0, false, C_JUMBO, 6, 2, 0, 0); }
          }
          break;
        }
        case 'whistle':
          if (ev.kind === 'half') {
            ticker(6, T('banner.half') + '   ' + shortOf(0) + ' ' + score() + ' ' + shortOf(1), 3, 0.3);
            if (jumbo) { pendingJumbo(3, { team: -1, key: 'banner.half', line2: shortOf(0) + ' ' + score() + ' ' + shortOf(1) }); later(0.05, false, C_JUMBO, 3, 8, 0, 0); }
          } else if (ev.kind === 'full' && m && m.score && (m.period !== 3 || (m.golden && m.golden.judged))) {      // 비겨서 골든골로 이어지는 휘슬은 끝이 아니다
            const s = m.score;
            finale(s[0] > s[1] ? 0 : s[1] > s[0] ? 1 : -1, ((ev.tick ?? 0) | 0) + 11);
          }
          break;
        case 'matchEnd': finale(ev.winner === 0 || ev.winner === 1 ? ev.winner : -1, ((ev.tick ?? 0) | 0) + 11); break;
        case 'golden': {
          const st = Math.min(4, ev.stage | 0);
          S.golden = true;
          led('gold', -1);
          if (!st) cancel(C_TICK);                     // the golden banner replaces a pending full-time line
          ticker(st ? 3 : 4, T('banner.golden.' + st), 2, st ? 0 : 0.6);
          if (jumbo) { pendingJumbo(2, { team: -1, key: 'banner.golden.' + st }); later(st ? 0 : 0.6, false, C_JUMBO, 2, 3, 0, 0); }
          if (st === 0) { const seed = ((ev.tick ?? 0) | 0) + 77; later(0.8, true, C_SHELL, tier ? 1 : 0, -1, 3, seed); later(1.1, true, C_SHELL, tier ? 1 : 0, 1, 3, seed + 1); }
          break;
        }
        case 'phase':
          if (ev.phase === 'intro' || ev.phase === 'ended' || ev.phase === 'halftime') { if (boards) boards.off('gold'); S.golden = false; }
          // full time reached without a play-phase whistle (e.g. ended from kickoff / a forced phase): same finale, once
          if (ev.phase === 'fulltime' && m && m.score) { const s = m.score; finale(s[0] > s[1] ? 0 : s[1] > s[0] ? 1 : -1, ((ev.tick ?? 0) | 0) + 11); }
          break;
        case 'special':
          if (ev.phase === 'cutin') {
            cEl.copy(elemColor(ev.id, ev.element));
            led('pulse', ev.ultimate ? 3.5 : 1.5, 4);
          } else if (ev.phase === 'end' && boards) boards.off('pulse');
          break;
        case 'clash':
          if (ev.stage === 'start') { S.clash = true; led(calm() ? 'pulse' : 'strobe', 10, -1, calm() ? undefined : 2.5); if (jumbo) { pendingJumbo(5, { team: -1, key: 'banner.clash' }); later(0, false, C_JUMBO, 5, 10, 0, 0); } }
          else if (ev.stage === 'result') {
            S.clash = false;
            if (boards) { boards.off('strobe'); boards.off('pulse'); }
            const sh = m && m.players && ev.shooter >= 0 ? m.players[ev.shooter] : null;
            const st = sh ? sh.team : 0;
            const win = ev.result === 'goal' ? st : 1 - st;
            led('chase', 1.5, win, 0);
            if (jumbo && jumbo.mode === 'clash') jumbo.clear();
          }
          break;
        case 'shot': if (ev.onTarget) { S.lastShotTick = ev.tick | 0; S.lastShotTeam = ev.team; } break;
        case 'save': {
          // save follows catch/parry in the same tick for every goal-bound ball: special save, or a save within 2 s of an on-target shot
          const sp = ev.kind === 'special' || !!ev.special;
          if (sp || (ev.tick | 0) - S.lastShotTick <= BIG_SAVE_TICKS) { S.lastShotTick = -9999; bigSave(ev, sp); }
          break;
        }
        case 'ballPost': led('flick', 0.3); break;
        case 'combo': if ((ev.count | 0) >= 5) { const p = m && m.players && m.players[ev.by]; led('pulse', 0.4, p ? p.team : 3); } break;
        case 'steal': { const p = m && m.players && m.players[ev.by]; led('pulse', 0.4, p ? p.team : 3); break; }
        default: break;
      }
    },
    update(dt, worldDt) {
      realT += dt || 0;
      worldT += worldDt || 0;
      warm++;
      for (let i = 0; i < Q; i++) {
        if (!qid[i] || (qw[i] ? worldT : realT) < qt[i]) continue;
        const c = qid[i], o = i * 4;
        qid[i] = 0;
        switch (c) {
          case C_SHELL: shell(qa[o], qa[o + 1], qa[o + 2], qa[o + 3]); break;
          case C_GERB: gerbBatch(qa[o], qa[o + 1], qa[o + 2]); break;
          case C_LED: if (boards) boards.mode(LED_ID[qa[o]], qa[o + 1], colorOf(qa[o + 2], ca), qa[o + 3]); break;
          case C_TICK: if (boards) { boards.setTicker(tickerText[qa[o]]); boards.mode('ticker', qa[o + 1], colorOf(qa[o + 2], cb)); } break;
          case C_JUMBO: if (jumbo) jumbo.show(JUMBO_ID[qa[o]], jumboData[qa[o]], qa[o + 1]); break;
          default: break;
        }
      }
      if (boards) boards.update(realT, dt || 0);
      if (jumbo) jumbo.update(realT);
    },
    reset() {
      qid.fill(0);
      S.finale = false; S.golden = false; S.clash = false; S.lastShotTick = -9999;
      if (boards) boards.off();
      if (jumbo) jumbo.clear();
    },
    info() { return { ledTiles: boards ? boards.tiles : 0, jumbo: !!jumbo, shells: S.shells, queued: qid.reduce((n, x) => n + (x ? 1 : 0), 0) }; },
    dispose() { if (boards) boards.dispose(); if (board) board.hook = null; },
  };
  return api;
}
