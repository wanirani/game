// src/gfx/stage/jumbo.js — jumbotron modes on the scoreboard screen (STADIUM_SPEC 6.5). Owner gfx-stage (stadium show, lazy).
// Draws on scoreboard.js's 512×288 canvas through board.hook: goal · save · golden · half · full · clash · kickoff, and the
// title backdrop (the pitch's Korean name instead of HOME/AWAY). Score mode stays scoreboard.js's own drawing.
// Text: Korean only through the UI's text function (existing keys); font = the UI's computed family. Portraits portraits/<heroId>.webp
// only when the asset manifest lists them (assets.has === true, so dev runs make no 404 requests); else a Hangul-initial badge.
// Redraws: once per mode (and once more when a portrait arrives). The spring at the start moves only where the texture is read from. No per-frame allocation.

import * as THREE from '../three.js';
import { getHero, whoOf } from '../../data/index.js';

const W = 512, H = 288;
const POP = 1.2;
export const JUMBO_MODES = ['goal', 'save', 'golden', 'half', 'full', 'clash', 'kickoff'];

function heroName(id) { try { const h = getHero(id); return (h && (h.name || h.short)) || ''; } catch { return ''; } }
function hex(c) { return '#' + c.getHexString(THREE.SRGBColorSpace); }

/**
 * buildJumbo({ board, pitch, quality, text, assets }) → Jumbo | null (null when the pitch has no scoreboard screen)
 * Jumbo = { show(mode, data, sec), clear(), setMatch(match), backdrop(on), update(realT), active, mode }
 *   data = { team, name, heroId, key, vars, line2 } (event-time object; held until the next show)
 */
export function buildJumbo({ board, pitch, quality, text, assets }) {
  if (!board || !board.active) return null;
  let font = 'sans-serif';
  if (typeof document !== 'undefined' && document.body && typeof getComputedStyle === 'function') {
    try { font = getComputedStyle(document.body).fontFamily || font; } catch { /* keep */ }
  }
  const T = (k, v) => { try { return (text && text(k, v)) || ''; } catch { return ''; } };
  const c0 = new THREE.Color('#2F62C8'), c1 = new THREE.Color('#C83A32'), gold = new THREE.Color('#FFC040');
  const portraits = new Map();          // heroId → Image | null
  const base = board.mat.color.clone();
  let mode = '', data = null, t0 = 0, until = 0, lastDraw = -1, realT = 0, calmed = true, match = null, back = false, dirty = false;

  let faces = null;                     // portrait.js: 일반 선수의 찍어 둔 초상
  function portrait(id) {
    if (id && id.ext) {
      if (!faces) import('../portrait.js').then((f) => { faces = f; dirty = true; }, () => {});
      return faces && faces.faceNow(id);
    }
    if (!id || !assets || typeof assets.has !== 'function') return null;
    if (portraits.has(id)) return portraits.get(id);
    const path = 'portraits/' + id + '.webp';
    portraits.set(id, null);
    if (assets.has(path) === true) assets.image(path).then((img) => { portraits.set(id, img || null); dirty = true; }, () => {});
    return null;
  }

  function badge(g, x, y, r, col, name, id) {
    const img = portrait(id);
    g.save();
    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.closePath();
    g.fillStyle = col; g.fill();
    if (img) { g.clip(); g.drawImage(img, x - r, y - r, r * 2, r * 2); }
    else if (name) {
      g.fillStyle = '#FFFFFF';
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = 'bold ' + Math.round(r * 1.1) + 'px ' + font;
      g.fillText(name.charAt(0), x, y + r * 0.06);
    }
    g.restore();
    g.lineWidth = 6; g.strokeStyle = '#FFFFFF';
    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.stroke();
  }

  function scoreBar(g, y) {
    const t = match && match.teams, s = match && match.score;
    g.fillStyle = 'rgba(0,0,0,0.55)'; g.fillRect(0, y, W, H - y);
    g.fillStyle = hex(c0); g.fillRect(16, y + 12, 10, H - y - 24);
    g.fillStyle = hex(c1); g.fillRect(W - 26, y + 12, 10, H - y - 24);
    g.fillStyle = '#FFFFFF'; g.textBaseline = 'middle';
    g.font = 'bold 34px ' + font;
    g.textAlign = 'left'; g.fillText((t && t[0] && t[0].short) || '', 38, y + (H - y) / 2);
    g.textAlign = 'right'; g.fillText((t && t[1] && t[1].short) || '', W - 38, y + (H - y) / 2);
    g.textAlign = 'center'; g.font = 'bold 40px ' + font;
    g.fillText((s ? s[0] : 0) + ' : ' + (s ? s[1] : 0), W / 2, y + (H - y) / 2);
  }

  function fitText(g, str, maxW, px, weight = 'bold ') {
    g.font = weight + px + 'px ' + font;
    const w = g.measureText(str).width;
    if (w > maxW) g.font = weight + Math.max(14, Math.floor(px * maxW / w)) + 'px ' + font;
  }

  /** the whole picture springs out of the middle: only the place the texture is read from moves, the picture itself is drawn and uploaded once */
  function spring(age) {
    const pop = Math.min(1, age / 0.35), z = 1 / (1 + 0.35 * (1 - pop) * (1 - pop));
    board.tex.repeat.set(z, z); board.tex.offset.set((1 - z) / 2, (1 - z) / 2);
  }

  function draw() {
    const g = board.ctx2d;
    if (!g) return;
    const d = data || {};
    const tc = d.team === 1 ? c1 : d.team === 0 ? c0 : gold;
    g.setTransform(1, 0, 0, 1, 0, 0);
    // backdrop: team colour sweep, gold for golden/full
    const grd = g.createLinearGradient(0, 0, W, H);
    if (mode === 'golden') { grd.addColorStop(0, '#5A3A08'); grd.addColorStop(1, '#C88A1C'); }
    else if (mode === 'clash') { grd.addColorStop(0, hex(c0)); grd.addColorStop(0.5, '#111622'); grd.addColorStop(1, hex(c1)); }
    else { grd.addColorStop(0, '#0B1426'); grd.addColorStop(1, hex(tc)); }
    g.fillStyle = grd; g.fillRect(0, 0, W, H);
    g.fillStyle = 'rgba(255,255,255,0.08)';
    for (let i = 0; i < 9; i++) g.fillRect(((i * 64 + POP * 160) % (W + 64)) - 64, 0, 22, H);
    const big = T(d.key, d.vars);
    const portraitMode = mode === 'goal' || mode === 'save';
    const tx = portraitMode ? 336 : W / 2;
    if (portraitMode) badge(g, 92, 112, 70, hex(tc), d.name || '', d.heroId);
    g.save();
    g.translate(tx, portraitMode ? 92 : 104);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    fitText(g, big, portraitMode ? 300 : 470, mode === 'goal' ? 92 : 70);
    g.lineWidth = 8; g.strokeStyle = 'rgba(0,0,0,0.75)'; g.strokeText(big, 0, 0);
    g.fillStyle = mode === 'golden' || mode === 'full' ? '#FFE27A' : '#FFFFFF';
    g.fillText(big, 0, 0);
    g.restore();
    const line2 = d.line2 || '';
    if (line2) {
      g.textAlign = 'center'; g.textBaseline = 'middle';
      fitText(g, line2, portraitMode ? 300 : 470, 36);
      g.fillStyle = '#FFF2C0';
      g.fillText(line2, tx, portraitMode ? 166 : 174);
    }
    scoreBar(g, 214);
    board.tex.needsUpdate = true;
  }

  function drawBackdrop() {
    const g = board.ctx2d;
    if (!g) return;
    g.setTransform(1, 0, 0, 1, 0, 0);
    const grd = g.createLinearGradient(0, 0, 0, H);
    grd.addColorStop(0, '#13203A'); grd.addColorStop(1, '#0A1020');
    g.fillStyle = grd; g.fillRect(0, 0, W, H);
    g.fillStyle = '#FFC94A'; g.fillRect(40, 70, W - 80, 6); g.fillRect(40, 212, W - 80, 6);
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#FFFFFF';
    fitText(g, pitch.name || '', W - 80, 62);
    g.fillText(pitch.name || '', W / 2, 144);
    board.tex.needsUpdate = true;
  }

  const api = {
    get active() { return !!mode || back; },
    get mode() { return mode; },
    setMatch(m) {
      match = m;
      const t = m && m.teams;
      if (t && t[0] && t[0].colors) c0.set(t[0].colors.primary);
      if (t && t[1] && t[1].colors) c1.set(t[1].colors.primary);
      if (t && m.players) for (const p of m.players) portrait(p.heroId || whoOf(m, p));     // preload (only when listed)
    },
    /** title / lab backdrop: the pitch name instead of HOME/AWAY */
    backdrop(on) { back = !!on; if (back && !mode) drawBackdrop(); if (!back && !mode) board.invalidate(); },
    show(m, d, sec) {
      if (d && d.heroId === undefined && d.name === undefined) d.name = '';
      if (d && d.heroId && !d.name) d.name = heroName(d.heroId);
      mode = m; data = d || null; t0 = realT; until = sec < 0 ? 1e9 : realT + sec; lastDraw = -1;
    },
    clear() { mode = ''; data = null; board.mat.color.copy(base); spring(1); board.invalidate(); if (back) drawBackdrop(); },
    /** board.hook: true while a mode owns the screen */
    hook(m) {
      if (m) match = m;
      if (!mode) return back;
      return true;
    },
    update(t) {
      realT = t;
      if (!mode) return;
      if (realT >= until) { api.clear(); return; }
      const age = realT - t0;
      if (lastDraw < 0 || dirty) { draw(); lastDraw = realT; dirty = false; }
      if (age < POP + 0.1) {
        spring(age);
        const p = 1 + 0.3 * Math.max(0, 1 - age / POP) * (0.5 + 0.5 * Math.sin(age * 18));
        board.mat.color.copy(base).multiplyScalar(p);
        calmed = false;
      } else if (!calmed) { calmed = true; board.mat.color.copy(base); }
    },
  };
  return api;
}
