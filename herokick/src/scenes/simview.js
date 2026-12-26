// src/scenes/simview.js — 시뮬레이션 내려다보기 (ARCHITECTURE 16.2 · 18.4절). sim 담당들의 눈.
//# allFunctionsCalledOnLoad
// three 없이 2D 캔버스로 경기 하나를 돌려 그린다: 선수 원 · 방향 · 상태 이름, 공과 예측 궤적, 개체, 해저드, 사건 글줄.
//   ?scene=simview&seed=1&speed=4&dev=1   (&stub=ai,specials  &load=.work/simtest/fail-<seed>.json  &human=0)
// 경기는 cfg.debug = true 로 만든다 — step 이 던진 불변식 위반은 잡아서 멈추고 화면 · check() 에 남긴다.
// 되감기(',')는 처음부터 같은 입력으로 다시 돌린다(시뮬레이션은 결정적이다). 그래서 한 일(틱 · 시나리오)을 모두 적어 둔다.
// 조작판 · 화면의 글자는 만드는 사람용이라 한국어로 직접 쓴다 (16.2절의 예외). 한글 부분 글꼴에 없는 가운뎃점 · 화살표는 쓰지 않는다.

import { createLoop } from '../core/loop.js';
import { matchIntentFromParams, parseDoItem } from '../core/params.js';
import { BALANCE, getPitch } from '../data/index.js';
import { predictPath } from '../sim/physics.js';

const F = BALANCE.field;
const PLAYER_R = BALANCE.player.radius;
const KI_MAX = BALANCE.ki.max;
const STAMINA_MAX = BALANCE.player.stamina.max;
const HZ = 60;
const LOG_KEEP = 400;
const EVENT_RING = 600;
const PATH_TICKS = 150;
const PATH_EVERY = 3;
const SPEEDS = Object.freeze([0.25, 0.5, 1, 2, 4, 8]);
const UI_FONT = "'HK UI', 'Apple SD Gothic Neo', 'Malgun Gothic', 'Noto Sans KR', sans-serif";
const MONO_FONT = "ui-monospace, 'DejaVu Sans Mono', Menlo, Consolas, 'HK UI', monospace";

const PITCH_FILL = Object.freeze({
  grass: '#2f6b3a', dirt: '#7b5b3b', beach: '#cdb57e', moon: '#5c6170',
  ice: '#a9cfe0', volcano: '#3a2f2b', palace: '#8b8579', desert: '#c69c5e',
});
const LIGHT_PITCHES = new Set(['beach', 'ice', 'desert']);
const PERIOD_NAME = ['', '전반', '후반', '골든골'];
const PHASE_NAME = Object.freeze({ intro: '입장', kickoff: '킥오프', play: '경기 중', goal: '골', halftime: '하프타임', fulltime: '경기 종료', ended: '끝' });
const DOWN_STATES = new Set(['knockdown', 'getup', 'launched', 'out']);

// ── 순수 함수 ───────────────────────────────────────────────────────────────

/** 그릴 자리 w × h(CSS px)에서 경기장 · 머리띠 · 사건 글줄의 배치 → View */
export function layoutView(w, h) {
  const hudH = 46;
  const logW = w >= 900 ? Math.min(360, Math.round(w * 0.28)) : 0;
  const logH = logW ? 0 : Math.round(h * 0.28);
  const areaW = w - logW;
  const areaH = h - hudH - logH;
  const worldW = 2 * (F.halfLength + F.goal.depth + 1.2);
  const worldH = 2 * (F.halfWidth + 1.2);
  const s = Math.max(1, Math.min(areaW / worldW, areaH / worldH));
  const cx = areaW / 2;
  const cy = hudH + areaH / 2;
  return {
    w, h, hudH, logW, logH, s, cx, cy,
    log: logW ? { x: areaW, y: hudH, w: logW, h: h - hudH } : { x: 0, y: h - logH, w, h: logH },
  };
}

/** 월드 (x, z) → 화면 [px, py]. +z 가 화면 아래(중계 카메라 쪽) */
export function toScreen(v, x, z) { return [v.cx + x * v.s, v.cy + z * v.s]; }

/** 틱 → 'm:ss' */
export function clockText(ticks) {
  const sec = Math.max(0, Math.floor(ticks / HZ));
  return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
}

const BARE_KEYS = ['kind', 'stage', 'phase', 'cause', 'how', 'result', 'grade', 'reason'];
const NAMED_KEYS = ['by', 'to', 'attacker', 'victim', 'scorer', 'team', 'winner', 'cls', 'id', 'specialId'];

function fmtVal(v) {
  if (typeof v === 'number') return Number.isInteger(v) ? String(v) : v.toFixed(2);
  if (Array.isArray(v)) return v.map(fmtVal).join('-');
  return String(v);
}

/** 사건 하나 → 글줄 한 줄 (ASCII 만) */
export function eventText(ev) {
  const parts = [ev.type];
  for (const k of BARE_KEYS) if (ev[k] !== undefined && ev[k] !== null && typeof ev[k] !== 'object') parts.push(String(ev[k]));
  for (const k of NAMED_KEYS) if (ev[k] !== undefined && ev[k] !== null && ev[k] !== -1) parts.push(`${k}=${fmtVal(ev[k])}`);
  if (ev.oneTouch) parts.push('oneTouch');
  if (ev.perfect) parts.push('perfect');
  if (Array.isArray(ev.score)) parts.push(`[${ev.score[0]}:${ev.score[1]}]`);
  return parts.join(' ');
}

/** 자주 나서 글줄을 덮는 사건 */
export function isNoisy(ev) {
  return ev.type === 'step' || ev.type === 'ballBounce' || (ev.type === 'clock' && ev.kind === 'count');
}

export function eventColor(type) {
  switch (type) {
    case 'goal': case 'matchEnd': return '#ffd23f';
    case 'hit': case 'knockdown': case 'tackle': case 'steal': return '#ff7a6b';
    case 'pass': case 'passDone': case 'trap': return '#7fd6ff';
    case 'shot': case 'kick': case 'shotCharged': case 'curve': return '#ffb15c';
    case 'special': case 'summon': case 'clash': case 'clashMash': case 'duel': case 'gkPrompt': return '#d39bff';
    case 'save': case 'catch': case 'parry': case 'gkDive': return '#8ef0a7';
    case 'hazard': return '#5fe0d0';
    case 'dodge': case 'perfectDodge': return '#f5f58a';
    default: return '#c9d1d9';
  }
}

function isLightColor(hex) {
  const n = parseInt(String(hex).replace('#', ''), 16);
  if (!Number.isFinite(n)) return false;
  return 0.2126 * ((n >> 16) & 255) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255) > 150;
}

// ── 시뮬레이션 받기 (scenes/match.js 의 loadSim 과 같은 규칙) ─────────────────

async function fallbackSim(parts) {
  const [core, fb] = await Promise.all([import('../sim/core.js'), import('../sim/fallback.js')]);
  const ai = parts.includes('ai') ? fb.FallbackAI : await import('../sim/ai/index.js');
  const specials = parts.includes('specials') ? fb.FallbackSpecials : await import('../sim/specials/index.js');
  return core.makeSim({ ai, specials });
}

async function loadSim(ctx) {
  const p = ctx.params;
  if (p.stub && p.dev) return { sim: await fallbackSim(String(p.stub).split(',')), stub: String(p.stub) };
  try {
    return { sim: await import('../sim/index.js'), stub: null };
  } catch (err) {
    // sim-ai · sim-specials 의 파일이 아직 덜 되었어도 sim-core 는 볼 수 있어야 한다 — 첫날 대역으로 돌린다
    ctx.debug.warn('sim', 'simview: ../sim/index.js 를 받지 못해 대역 AI · 필살기로 돈다 — ' + String(err && err.message ? err.message : err));
    return { sim: await fallbackSim(['ai', 'specials']), stub: 'ai,specials' };
  }
}

async function fetchState(path) {
  if (typeof path !== 'string' || !path.startsWith('.work/') || path.split('/').includes('..')) {
    throw new Error('simview: load 는 .work/ 아래 경로만 된다 — ' + path);
  }
  const res = await fetch(path);
  if (!res.ok) throw new Error(`simview: ${path} 를 받지 못함 (${res.status})`);
  return res.text();
}

async function fontsReady() {
  if (typeof document === 'undefined' || !document.fonts || !document.fonts.load) return;
  const wait = new Promise((r) => setTimeout(r, 1500));
  await Promise.race([document.fonts.load(`16px ${UI_FONT}`, '경기 0123').catch(() => {}), wait]);
}

// ── 그리기 ───────────────────────────────────────────────────────────────────

function circle(g, x, y, r) { g.beginPath(); g.arc(x, y, Math.max(0.5, r), 0, Math.PI * 2); }

function drawPitch(g, v, match) {
  const id = match.cfg.pitch;
  const L = F.halfLength; const W = F.halfWidth;
  const [x0, y0] = toScreen(v, -L, -W);
  const [x1, y1] = toScreen(v, L, W);
  g.fillStyle = '#0d1117';
  g.fillRect(0, v.hudH, v.w - v.logW, v.h - v.hudH - v.logH);
  g.fillStyle = PITCH_FILL[id] || PITCH_FILL.grass;
  g.fillRect(x0, y0, x1 - x0, y1 - y0);
  // 잔디 줄무늬 비슷한 띠 — 거리를 눈으로 재기 쉽게 (4 m 마다)
  g.fillStyle = LIGHT_PITCHES.has(id) ? 'rgba(0,0,0,0.04)' : 'rgba(255,255,255,0.035)';
  for (let x = -L, i = 0; x < L; x += 4, i++) if (i % 2 === 0) g.fillRect(toScreen(v, x, 0)[0], y0, 4 * v.s, y1 - y0);

  const line = LIGHT_PITCHES.has(id) ? 'rgba(20,32,44,0.7)' : 'rgba(255,255,255,0.78)';
  g.strokeStyle = line;
  g.lineWidth = 2;
  g.strokeRect(x0, y0, x1 - x0, y1 - y0);
  const [mx] = toScreen(v, 0, 0);
  g.beginPath(); g.moveTo(mx, y0); g.lineTo(mx, y1); g.stroke();
  circle(g, mx, v.cy, F.centerCircleRadius * v.s); g.stroke();
  g.fillStyle = line; circle(g, mx, v.cy, 2.5); g.fill();

  const GA = F.goalArea; const G = F.goal;
  for (const side of [-1, 1]) {
    const [ax0, ay0] = toScreen(v, side * L, -GA.halfWidth);
    const [ax1, ay1] = toScreen(v, side * (L - GA.depth), GA.halfWidth);
    g.strokeStyle = line;
    g.strokeRect(Math.min(ax0, ax1), ay0, Math.abs(ax1 - ax0), ay1 - ay0);
    // 골문: 막는 팀의 색. x < 0 쪽은 team 0 이 막는다
    const team = match.teams[side < 0 ? 0 : 1];
    const [gx0, gy0] = toScreen(v, side * L, -G.halfWidth);
    const [gx1, gy1] = toScreen(v, side * (L + G.depth), G.halfWidth);
    g.fillStyle = 'rgba(255,255,255,0.18)';
    g.fillRect(Math.min(gx0, gx1), gy0, Math.abs(gx1 - gx0), gy1 - gy0);
    g.strokeStyle = team.colors.primary;
    g.lineWidth = 3;
    g.strokeRect(Math.min(gx0, gx1), gy0, Math.abs(gx1 - gx0), gy1 - gy0);
    g.lineWidth = 2;
  }
}

function drawHazards(g, v, match, defs) {
  for (const h of match.hazards) if (h.stage !== 'off') drawHazard(g, v, h, defs ? defs[h.idx] : null);
}

function drawHazard(g, v, h, def) {
  const warn = h.stage === 'warn';
  const active = h.stage === 'active';
  switch (h.type) {
    case 'tide': {
      if (!def || h.stage === 'idle') return;
      const [x0, y0] = toScreen(v, -F.halfLength, def.zone.zMin);
      const [x1, y1] = toScreen(v, F.halfLength, def.zone.zMax);
      g.fillStyle = active ? 'rgba(60,140,230,0.45)' : h.stage === 'after' ? 'rgba(60,140,230,0.18)' : 'rgba(60,140,230,0.08)';
      g.fillRect(x0, y0, x1 - x0, y1 - y0);
      if (warn) { g.setLineDash([6, 4]); g.strokeStyle = '#3c8ce6'; g.lineWidth = 2; g.strokeRect(x0, y0, x1 - x0, y1 - y0); g.setLineDash([]); }
      return;
    }
    case 'meteor': case 'vent': {
      if (h.type === 'vent' && def) {
        for (const p of def.vents) { const [sx, sy] = toScreen(v, p.x, p.z); g.fillStyle = 'rgba(20,10,8,0.6)'; circle(g, sx, sy, def.radius * v.s * 0.5); g.fill(); }
      }
      if (!warn && !active) return;
      const [sx, sy] = toScreen(v, h.x, h.z);
      const col = h.type === 'meteor' ? '255,90,60' : '255,150,40';
      if (active) { g.fillStyle = `rgba(${col},0.55)`; circle(g, sx, sy, h.r * v.s); g.fill(); }
      g.setLineDash(warn ? [5, 4] : []);
      g.strokeStyle = `rgb(${col})`; g.lineWidth = 2; circle(g, sx, sy, h.r * v.s); g.stroke(); g.setLineDash([]);
      return;
    }
    case 'gust': {
      if (!warn && !active) return;
      const [cx, cy] = toScreen(v, 0, -F.halfWidth + 2.5);
      const len = 3.5 * v.s;
      g.strokeStyle = active ? '#f4e2b8' : 'rgba(244,226,184,0.5)';
      g.fillStyle = g.strokeStyle;
      g.lineWidth = 3;
      const ex = cx + h.dx * len; const ey = cy + h.dz * len;
      g.beginPath(); g.moveTo(cx - h.dx * len, cy - h.dz * len); g.lineTo(ex, ey); g.stroke();
      g.beginPath(); g.moveTo(ex + h.dx * 8, ey + h.dz * 8); g.lineTo(ex - h.dz * 7, ey + h.dx * 7); g.lineTo(ex + h.dz * 7, ey - h.dx * 7); g.closePath(); g.fill();
      return;
    }
    case 'bumper': {
      if (!def) return;
      for (const it of def.items) {
        const [sx, sy] = toScreen(v, it.x, it.z);
        g.fillStyle = '#d8d2c4'; circle(g, sx, sy, Math.max(4, def.radius * v.s)); g.fill();
        g.strokeStyle = '#4b463d'; g.lineWidth = 1.5; g.stroke();
      }
      return;
    }
    default:
      return;
  }
}

function drawEnts(g, v, match) {
  for (const e of match.ents) {
    const team = match.teams[e.team] || match.teams[0];
    const [sx, sy] = toScreen(v, e.x, e.z);
    const r = Math.max(5, (e.sx > 0 ? e.sx : 0.5) * v.s);
    g.globalAlpha = 0.55;
    g.fillStyle = team.colors.accent || '#ffffff';
    circle(g, sx, sy, r); g.fill();
    g.globalAlpha = 1;
    g.strokeStyle = team.colors.primary; g.lineWidth = 2; g.stroke();
    if (e.type === 'fissure' && e.data) {
      const [ax, ay] = toScreen(v, e.data.x0, e.data.z0);
      const [bx, by] = toScreen(v, e.data.x1, e.data.z1);
      g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx, by); g.stroke();
    }
    g.fillStyle = '#ffffff';
    g.font = `10px ${MONO_FONT}`;
    g.textAlign = 'center';
    g.fillText(e.type, sx, sy - r - 3);
  }
}

function drawPlayer(g, v, match, p) {
  const T = match.teams[p.team];
  const [sx, sy] = toScreen(v, p.x, p.z);
  const r = Math.max(7, PLAYER_R * v.s * 1.15);
  const lift = Math.max(0, p.y) * v.s * 0.6;
  const y = sy - lift;
  const out = p.state === 'out';
  if (lift > 1) { g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.ellipse(sx, sy, r, r * 0.5, 0, 0, Math.PI * 2); g.fill(); }
  g.globalAlpha = out ? 0.35 : 1;
  if (match.ball.owner === p.id) { g.strokeStyle = '#ffd23f'; g.lineWidth = 3; circle(g, sx, y, r + 5); g.stroke(); }
  if (p.ctrl >= 0) { g.strokeStyle = '#ffffff'; g.lineWidth = 2; circle(g, sx, y, r + 9); g.stroke(); }
  if (p.invuln > 0 || p.inv) { g.setLineDash([3, 3]); g.strokeStyle = '#9be3ff'; g.lineWidth = 1.5; circle(g, sx, y, r + 2.5); g.stroke(); g.setLineDash([]); }
  g.fillStyle = T.colors.primary;
  circle(g, sx, y, r); g.fill();
  g.strokeStyle = T.colors.secondary; g.lineWidth = 2; g.stroke();
  if (DOWN_STATES.has(p.state) && !out) {
    g.strokeStyle = 'rgba(0,0,0,0.6)'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(sx - r * 0.6, y - r * 0.6); g.lineTo(sx + r * 0.6, y + r * 0.6); g.moveTo(sx + r * 0.6, y - r * 0.6); g.lineTo(sx - r * 0.6, y + r * 0.6); g.stroke();
  }
  // 바라보는 쪽 (yaw 0 = +z)
  const fx = Math.sin(p.yaw); const fz = Math.cos(p.yaw);
  g.strokeStyle = '#111111'; g.lineWidth = 2.5;
  g.beginPath(); g.moveTo(sx + fx * r * 0.3, y + fz * r * 0.3); g.lineTo(sx + fx * (r + 6), y + fz * (r + 6)); g.stroke();
  // 자리 글자
  g.fillStyle = isLightColor(T.colors.primary) ? '#111111' : '#ffffff';
  g.font = `bold ${Math.max(8, Math.round(r * 0.95))}px ${MONO_FONT}`;
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(p.isGK ? 'G' : String(p.id), sx, y + 0.5);
  g.textBaseline = 'alphabetic';
  // 상태 이름
  g.font = `10px ${MONO_FONT}`;
  const label = p.sub ? `${p.state}:${p.sub}` : p.state;
  const tw = g.measureText(label).width;
  g.fillStyle = 'rgba(0,0,0,0.55)';
  g.fillRect(sx - tw / 2 - 2, y - r - 16, tw + 4, 12);
  g.fillStyle = '#ffffff';
  g.fillText(label, sx, y - r - 7);
  // 기 · 체력
  const bw = r * 2 + 6;
  const bx = sx - bw / 2; const by = y + r + 4;
  g.fillStyle = 'rgba(0,0,0,0.6)'; g.fillRect(bx, by, bw, 7);
  g.fillStyle = p.ki >= KI_MAX ? '#ffd23f' : '#3fc8ff'; g.fillRect(bx + 1, by + 1, (bw - 2) * Math.min(1, p.ki / KI_MAX), 2.5);
  g.fillStyle = p.exhausted ? '#ff7a6b' : '#8ee37a'; g.fillRect(bx + 1, by + 4, (bw - 2) * Math.min(1, p.stamina / STAMINA_MAX), 2);
  g.globalAlpha = 1;
}

function drawBall(g, v, match, path, showPath) {
  const b = match.ball;
  if (showPath && b.mode === 'free') {
    const n = predictPath(match, PATH_TICKS, PATH_EVERY, path);
    for (let i = 0; i < n; i++) {
      const q = path[i];
      const [px, py] = toScreen(v, q.x, q.z);
      g.fillStyle = `rgba(255,255,255,${(0.7 * (1 - i / n)).toFixed(3)})`;
      circle(g, px, py - q.y * v.s * 0.6, 1.8); g.fill();
    }
  }
  const [sx, sy] = toScreen(v, b.x, b.z);
  const r = Math.max(4, 0.11 * (b.scale || 1) * v.s * 1.6);
  const lift = Math.max(0, b.y - 0.11) * v.s * 0.6;
  g.fillStyle = 'rgba(0,0,0,0.4)';
  g.beginPath(); g.ellipse(sx, sy, r, r * 0.55, 0, 0, Math.PI * 2); g.fill();
  if (lift > 1) { g.strokeStyle = 'rgba(255,255,255,0.35)'; g.lineWidth = 1; g.beginPath(); g.moveTo(sx, sy); g.lineTo(sx, sy - lift); g.stroke(); }
  g.fillStyle = b.mode === 'special' ? '#ff9de2' : '#ffffff';
  circle(g, sx, sy - lift, r); g.fill();
  g.strokeStyle = '#111111'; g.lineWidth = 1.5; g.stroke();
  if (b.y > 0.4) {
    g.fillStyle = '#ffffff'; g.font = `10px ${MONO_FONT}`; g.textAlign = 'left';
    g.fillText(`${b.y.toFixed(1)}m`, sx + r + 3, sy - lift - 2);
  }
}

function teamBadge(g, x, y, team, alignRight) {
  g.font = `22px ${UI_FONT}`;
  g.textAlign = alignRight ? 'right' : 'left';
  const name = team.short || team.id;
  const w = g.measureText(name).width;
  const sw = 16;
  const swatchX = alignRight ? x - w - sw - 8 : x;
  g.fillStyle = team.colors.primary; g.fillRect(swatchX, y - 16, sw, 18);
  g.strokeStyle = team.colors.secondary; g.lineWidth = 2; g.strokeRect(swatchX, y - 16, sw, 18);
  g.fillStyle = '#e6edf3';
  g.fillText(name, alignRight ? x : x + sw + 8, y);
}

function drawHud(g, v, match, s) {
  g.fillStyle = '#161b22';
  g.fillRect(0, 0, v.w, v.hudH);
  g.fillStyle = '#30363d'; g.fillRect(0, v.hudH - 1, v.w, 1);
  const y = 31;
  const mid = (v.w - v.logW) / 2;
  teamBadge(g, mid - 52, y, match.teams[0], true);
  teamBadge(g, mid + 52, y, match.teams[1], false);
  g.font = `28px ${UI_FONT}`; g.textAlign = 'center'; g.fillStyle = '#ffffff';
  g.fillText(`${match.score[0]} : ${match.score[1]}`, mid, y + 2);

  g.textAlign = 'left'; g.font = `18px ${UI_FONT}`; g.fillStyle = '#e6edf3';
  const per = PERIOD_NAME[match.period] || `P${match.period}`;
  const clock = match.period === 3 ? clockText(match.golden.ticks) : `${clockText(match.clock.ticks)} / ${clockText(match.clock.limit)}`;
  g.fillText(`${per}  ${clock}`, 14, 20);
  g.font = `14px ${UI_FONT}`; g.fillStyle = '#9da7b3';
  const gold = match.period === 3 ? `  골든 ${match.golden.stage}단계` : '';
  g.fillText(`${PHASE_NAME[match.phase] || match.phase}${gold}`, 14, 39);

  const right = v.logW ? v.w - v.logW - 12 : v.w - 12;
  g.textAlign = 'right'; g.font = `13px ${MONO_FONT}`; g.fillStyle = '#9da7b3';
  const t = match.time;
  const cine = match.cine ? `${match.cine.kind} ${match.cine.t}/${match.cine.len}` : '-';
  const paused = s.loop && s.loop.paused ? '  멈춤' : '';
  g.fillText(`tick ${match.tick}  sim ${match.simTick}  seed ${match.cfg.seed}  x${s.loop ? s.loop.speed : 1}${paused}`, right, 18);
  g.fillText(`scale ${t.scale.toFixed(2)}  hitStop ${t.hitStop}  cine ${cine}`, right, 36);
}

function drawLog(g, v, s) {
  const L = v.log;
  g.fillStyle = 'rgba(13,17,23,0.94)';
  g.fillRect(L.x, L.y, L.w, L.h);
  g.fillStyle = '#30363d'; g.fillRect(L.x, L.y, 1, L.h);
  g.font = `14px ${UI_FONT}`; g.textAlign = 'left'; g.fillStyle = '#e6edf3';
  g.fillText(s.showNoisy ? '사건 (전부)' : '사건', L.x + 10, L.y + 20);
  const lineH = 15;
  const top = L.y + 30;
  const rows = Math.max(0, Math.floor((L.h - 36) / lineH));
  const list = s.log;
  const start = Math.max(0, list.length - rows);
  g.font = `11px ${MONO_FONT}`;
  for (let i = start, k = 0; i < list.length; i++, k++) {
    const e = list[i];
    g.fillStyle = '#6e7681';
    g.fillText(String(e.tick).padStart(5, ' '), L.x + 8, top + k * lineH + 11);
    g.fillStyle = e.color;
    g.fillText(e.text, L.x + 52, top + k * lineH + 11, L.w - 58);
  }
}

function drawBanner(g, v, text, color) {
  const w = Math.min(v.w - v.logW - 40, 760);
  const x = (v.w - v.logW - w) / 2;
  const y = v.hudH + 14;
  g.fillStyle = 'rgba(0,0,0,0.72)';
  g.fillRect(x, y, w, 34);
  g.strokeStyle = color; g.lineWidth = 2; g.strokeRect(x, y, w, 34);
  g.fillStyle = color; g.font = `17px ${UI_FONT}`; g.textAlign = 'center';
  g.fillText(text, x + w / 2, y + 23, w - 16);
}

function drawAll(g, v, match, s) {
  drawPitch(g, v, match);
  drawHazards(g, v, match, s.hazardDefs);
  drawEnts(g, v, match);
  const order = match.players.slice().sort((a, b) => a.z - b.z || a.id - b.id);
  for (const p of order) drawPlayer(g, v, match, p);
  drawBall(g, v, match, s.path, s.showPath);
  drawHud(g, v, match, s);
  drawLog(g, v, s);
  if (s.violations.length) {
    const f = s.violations[0];
    drawBanner(g, v, `불변식 위반 (틱 ${f.tick}): ${f.msg}`, '#ff6b6b');
  } else if (match.phase === 'ended') {
    drawBanner(g, v, `경기 끝  ${match.teams[0].short} ${match.score[0]} : ${match.score[1]} ${match.teams[1].short}`, '#ffd23f');
  }
}

// ── 장면 ─────────────────────────────────────────────────────────────────────

let session = null;

function createSession(ctx) {
  const p = ctx.params;
  const s = {
    sim: null, stub: null, origin: null, match: null, history: [], log: [], ring: [], violations: [],
    path: [], hazardDefs: [], showPath: true, showNoisy: false, loop: null, panel: null, offs: [], done: false,
    canvas: null, g: null, prevCanvas: null, prevVis: '', view: null, firstFrame: false,
  };
  let resolveDone = null;
  const promise = new Promise((r) => { resolveDone = r; });

  // ── 캔버스 ──
  // 계약과 다름: 16.2절은 simview 가 "2D 캔버스" 에 그린다고만 한다. #hk-canvas 는 boot 에서 Stage 가 WebGL 문맥을 이미 잡아서
  // 2D 문맥을 얻을 수 없다. 그래서 장면 동안 제 2D 캔버스를 #hk-canvas 위에 두고 ctx.dom.canvas 를 그것으로 바꿔
  // (__hk.capture · __hk.shot.stats 가 이것을 읽게) 떠날 때 되돌린다.
  function mountCanvas() {
    const root = ctx.dom.root || document.body;
    const c = document.createElement('canvas');
    c.id = 'hk-simview';
    c.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;z-index:1;';
    const old = ctx.dom.canvas;
    if (old && old.parentNode === root) root.insertBefore(c, old.nextSibling); else root.appendChild(c);
    s.prevCanvas = old || null;
    if (old) { s.prevVis = old.style.visibility; old.style.visibility = 'hidden'; }
    ctx.dom.canvas = c;
    s.canvas = c;
    s.g = c.getContext('2d');
  }

  function unmountCanvas() {
    if (!s.canvas) return;
    if (ctx.dom.canvas === s.canvas) ctx.dom.canvas = s.prevCanvas;
    if (s.prevCanvas) s.prevCanvas.style.visibility = s.prevVis;
    s.canvas.remove();
    s.canvas = null;
  }

  function fit() {
    const c = s.canvas;
    const w = Math.max(320, c.clientWidth || window.innerWidth);
    const h = Math.max(240, c.clientHeight || window.innerHeight);
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const pw = Math.round(w * dpr); const ph = Math.round(h * dpr);
    if (c.width !== pw || c.height !== ph) { c.width = pw; c.height = ph; }
    if (!s.view || s.view.w !== w || s.view.h !== h) s.view = layoutView(w, h);
    s.g.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function draw() {
    if (!s.canvas || !s.match) return;
    fit();
    drawAll(s.g, s.view, s.match, s);
  }

  // ── 경기 몰기 ──
  function addEvents(evs) {
    for (const ev of evs) {
      s.ring.push(ev);
      if (!s.showNoisy && isNoisy(ev)) continue;
      s.log.push({ tick: s.match.tick, text: eventText(ev), color: eventColor(ev.type) });
    }
    if (s.ring.length > EVENT_RING) s.ring.splice(0, s.ring.length - EVENT_RING);
    if (s.log.length > LOG_KEEP) s.log.splice(0, s.log.length - LOG_KEEP);
  }

  function sampleInputs() {
    const humans = s.match.cfg.humans || [];
    return humans.map((h) => ctx.input.sample(h.device));
  }

  /** 한 일 하나를 한다. 불변식 위반(던짐)은 잡아 멈추고 false */
  function apply(entry, record) {
    try {
      if (entry.sc) s.sim.debugScenario(s.match, entry.sc);
      else s.sim.step(s.match, entry.inputs, entry.skip ? { skipCine: true } : undefined);
    } catch (err) {
      const msg = String(err && err.message ? err.message : err);
      s.violations.push({ tick: s.match.tick, msg });
      ctx.debug.warn('sim', 'simview: ' + msg, { tick: s.match.tick, seed: s.match.cfg.seed });
      if (s.loop) s.loop.setPaused(true);
      updatePanel();
      return false;
    }
    if (record) s.history.push(entry);
    return true;
  }

  function stepOne(skip) {
    if (!s.match || s.match.phase === 'ended' || s.violations.length) return false;
    const entry = { inputs: sampleInputs(), skip: !!skip };
    if (!apply(entry, true)) return false;
    addEvents(s.match.events);
    return true;
  }

  function rebuild() {
    s.match = s.origin.state ? s.sim.deserialize(s.origin.state) : s.sim.createMatch(s.origin.config);
    ctx.match = s.match;
    s.violations = [];
    s.log = [];
    s.ring = [];
  }

  /** 처음부터 history 의 앞 n 개를 다시 한다 (사건 글줄은 마지막 것들만 남는다) */
  function replayTo(n) {
    const keep = s.history.slice(0, Math.max(0, n));
    rebuild();
    s.history = [];
    for (const e of keep) {
      if (!apply(e, true)) break;
      addEvents(s.match.events);
    }
  }

  function backOne() {
    let n = s.history.length - 1;
    while (n > 0 && s.history[n - 1].sc) n -= 1;      // 시나리오는 그 앞 틱과 한 덩어리로 되감는다
    replayTo(n);
    draw();
  }

  function seekTicks(target) {
    const want = Math.max(0, Math.round(target));
    const steps = s.history.filter((e) => !e.sc).length;
    if (want < steps) {
      let k = 0; let n = 0;
      while (n < s.history.length && k < want) { if (!s.history[n].sc) k += 1; n += 1; }
      replayTo(n);
    } else {
      for (let i = steps; i < want; i++) if (!stepOne(false)) break;
    }
    draw();
  }

  function restart(seed) {
    if (s.origin.config && seed !== undefined) s.origin = { config: { ...s.origin.config, seed: Number(seed) } };
    s.history = [];
    rebuild();
    if (s.loop) s.loop.setPaused(false);
    updatePanel();
    draw();
  }

  // ── 루프 ──
  function tick() {
    if (s.done) return;
    stepOne(false);
  }

  function frame() {
    if (s.done) return;
    draw();
    if (!s.firstFrame) { s.firstFrame = true; ctx.debug.markReady('lab'); }
  }

  // ── 조작판 · 키 ──
  function updatePanel() {
    if (!s.panel || !s.match) return;
    s.panel.set('pause', !!(s.loop && s.loop.paused));
    s.panel.set('info', `틱 ${s.match.tick}  해시 ${s.sim.hashMatch(s.match)}  위반 ${s.violations.length}`);
  }

  function setSpeed(k) {
    if (!s.loop) return;
    s.loop.setSpeed(k);
    if (s.panel) s.panel.set('speed', String(s.loop.speed));
  }

  function nudgeSpeed(dir) {
    const cur = s.loop ? s.loop.speed : 1;
    let i = SPEEDS.findIndex((x) => x >= cur - 1e-6);
    if (i < 0) i = SPEEDS.length - 1;
    setSpeed(SPEEDS[Math.max(0, Math.min(SPEEDS.length - 1, i + dir))]);
  }

  function togglePause(on) {
    if (!s.loop) return;
    s.loop.setPaused(on === undefined ? !s.loop.paused : !!on);
    updatePanel();
    draw();
  }

  function onKey(e) {
    if (e.repeat && e.key !== ',' && e.key !== '.') return;
    switch (e.key) {
      case ' ': togglePause(); e.preventDefault(); break;
      case '.': if (s.loop && s.loop.paused) { stepOne(false); draw(); updatePanel(); } break;
      case ',': if (s.loop && s.loop.paused) { backOne(); updatePanel(); } break;
      case '[': nudgeSpeed(-1); break;
      case ']': nudgeSpeed(1); break;
      case 'r': case 'R': restart(); break;
      case 'Escape': ctx.scenes.go('menu').catch((err) => ctx.debug.error('core', err)); break;
      default: break;
    }
  }

  function makePanel() {
    if (!ctx.debug || typeof ctx.debug.panel !== 'function') return null;
    return ctx.debug.panel('simview', {
      title: '시뮬레이션 보기' + (s.stub ? ` (대역 ${s.stub})` : ''),
      rows: [
        { id: 'pause', label: '멈춤', kind: 'toggle', value: false, onChange: (v) => togglePause(!!v) },
        { id: 'speed', label: '배속', kind: 'select', value: String(s.loop ? s.loop.speed : 1), options: SPEEDS.map((x) => ({ value: String(x), label: 'x' + x })), onChange: (v) => setSpeed(Number(v)) },
        { id: 'fwd', label: '한 틱 앞', kind: 'button', onChange: () => { togglePause(true); stepOne(false); draw(); updatePanel(); } },
        { id: 'back', label: '한 틱 뒤', kind: 'button', onChange: () => { togglePause(true); backOne(); updatePanel(); } },
        { id: 'restart', label: '처음부터', kind: 'button', onChange: () => restart() },
        { id: 'path', label: '공 예측 궤적', kind: 'toggle', value: s.showPath, onChange: (v) => { s.showPath = !!v; draw(); } },
        { id: 'noisy', label: '자잘한 사건도', kind: 'toggle', value: s.showNoisy, onChange: (v) => { s.showNoisy = !!v; draw(); } },
        { id: 'info', label: '정보', kind: 'text', value: '' },
      ],
    });
  }

  // ── Lab (16.2절) 과 __hk 의 경기 API (16.3절) ──
  const lab = {
    id: 'simview',
    items() { return []; },
    current: null,
    async show() { draw(); },
    pause(on) { togglePause(!!on); },
    seek(seconds) { seekTicks(Number(seconds) * HZ); },
    async check() {
      const m = s.match;
      const finite = m.players.every((q) => Number.isFinite(q.x) && Number.isFinite(q.z) && Number.isFinite(q.y))
        && Number.isFinite(m.ball.x) && Number.isFinite(m.ball.y) && Number.isFinite(m.ball.z);
      const items = [
        { name: 'invariants', ok: s.violations.length === 0, value: s.violations.length, limit: 0, skipped: !m.cfg.debug, note: s.violations.length ? `틱 ${s.violations[0].tick}: ${s.violations[0].msg}` : (m.cfg.debug ? '' : 'cfg.debug 가 꺼진 상태를 불러옴') },
        { name: 'finite', ok: finite, value: finite ? 0 : 1, limit: 0, skipped: false, note: '선수 · 공 좌표가 유한한가' },
        { name: 'ticks', ok: true, value: m.tick, limit: null, skipped: true, note: '정보만' },
      ];
      return { ok: items.every((it) => it.skipped || it.ok), items };
    },
    get match() { return s.match; },
    get violations() { return s.violations.slice(); },
  };

  function registerApi() {
    const api = {
      async step(n = 1) {
        s.loop.setPaused(true);
        for (let i = 0; i < Math.max(0, Math.floor(n)); i++) if (!stepOne(false)) break;
        draw(); updatePanel();
        return { tick: s.match.tick, simTick: s.match.simTick, phase: s.match.phase };
      },
      async stepUntil(pred, maxTicks = 1800) {
        s.loop.setPaused(true);
        let used = -1;
        for (let i = 1; i <= maxTicks; i++) {
          if (!stepOne(false)) break;
          if (pred(s.match, s.match.events)) { used = i; break; }
        }
        draw(); updatePanel();
        return used;
      },
      async ffwd(seconds) {
        s.loop.setPaused(true);
        const n = Math.round(Number(seconds) * HZ);
        for (let i = 0; i < n; i++) if (!stepOne(true)) break;
        draw(); updatePanel();
        return s.sim.hashMatch(s.match);
      },
      scenario(sc) {
        const list = sc && typeof sc === 'object' ? [sc] : String(sc || '').split(';').map((x) => parseDoItem(x)).filter(Boolean);
        let ok = list.length > 0;
        for (const one of list) {
          const entry = { sc: one };
          if (!apply(entry, true)) { ok = false; break; }
          addEvents(s.match.events);
        }
        draw();
        return ok;
      },
      resume() { togglePause(false); },
      hash() { return s.sim.hashMatch(s.match); },
      summary() { return s.sim.summarize(s.match); },
      restart(seed) { restart(seed); return Promise.resolve(); },
    };
    for (const [name, fn] of Object.entries(api)) ctx.debug.register(name, () => fn);
    ctx.debug.register('events', s.ring);
    ctx.debug.register('lab', lab);
    ctx.debug.register('simview', lab);
  }

  async function run() {
    const loaded = await loadSim(ctx);
    s.sim = loaded.sim; s.stub = loaded.stub;
    if (p.load) {
      s.origin = { state: await fetchState(p.load) };
    } else {
      const intent = matchIntentFromParams({ ...p, human: p.human ?? 'none' }, ctx.settings, ctx.save);
      s.origin = { config: { ...intent.config, debug: true } };
    }
    rebuild();
    s.hazardDefs = getPitch(s.match.cfg.pitch).hazards;
    await fontsReady();
    if (s.done) return promise;
    mountCanvas();
    for (const d of p.do ?? []) api0Scenario(d);
    window.addEventListener('keydown', onKey);
    s.offs.push(() => window.removeEventListener('keydown', onKey));
    const onResize = () => { if (s.loop && s.loop.paused) draw(); };
    window.addEventListener('resize', onResize);
    s.offs.push(() => window.removeEventListener('resize', onResize));
    s.loop = createLoop({ tick, frame, fps: p.fps ?? 60, onError(err) { ctx.debug.fatal('sim', err); } });
    ctx.loop = s.loop;
    s.loop.setSpeed(p.speed ?? 1);
    s.panel = makePanel();
    registerApi();
    if (p.freeze || p.load) s.loop.setPaused(true);
    s.loop.start();
    updatePanel();
    return promise;
  }

  function api0Scenario(d) {
    if (apply({ sc: d }, true)) addEvents(s.match.events);
  }

  function close() {
    if (s.done) return;
    s.done = true;
    if (s.loop) { s.loop.dispose(); if (ctx.loop === s.loop) ctx.loop = null; }
    for (const off of s.offs) off();
    s.offs = [];
    if (s.panel) { s.panel.remove(); s.panel = null; }
    unmountCanvas();
    if (ctx.match === s.match) ctx.match = null;
    resolveDone(null);
  }

  return { run, close };
}

export default {
  id: 'simview',
  async enter(ctx) {
    const mine = createSession(ctx);
    session = mine;
    return mine.run();
  },
  async exit() {
    if (session) session.close();
    session = null;
  },
};
