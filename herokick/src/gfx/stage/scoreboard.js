// src/gfx/stage/scoreboard.js — 전광판 화면 (ARCHITECTURE 12.2 · 13.5절). 담당 gfx-stage.
//# allFunctionsCalledOnLoad
// scoreboard 항목의 자리에 8 × 4.5 m 캔버스 판을 붙인다 (scoreboard.glb meta: 화면 가운데 [0, 6.35, 0.3], 법선 +Z).
// 점수 · 단계가 바뀔 때만 다시 그린다. 1초마다 바뀌는 시계는 작은 제 캔버스를 판 앞에 겹친다: 초마다 큰 판을 통째로 올리지 않는다.
// 글자는 숫자와 팀 약칭(라틴)만 — 한글 부분 글꼴에 없는 기호를 쓰지 않는다.

import * as THREE from '../three.js';
import { canvasTexture, renderer } from '../gltf.js';

const W = 512, H = 288;
const SCREEN = { centre: [0, 6.35, 0.31], size: [8, 4.5] };
const CLOCK = { w: 256, h: 64, y: 238 };                    // 시계 칸 (캔버스 px): 가운데가 (W/2, y)
const STRIPS = 3;                                           // 큰 판은 512 × 96 씩 나눠 올린다
const FONT = '"HK Title", "HK UI", sans-serif';

/** 경기 상태 → 전광판 글자. 순수 함수 */
export function boardText(match) {
  if (!match) return { home: 'HOME', away: 'AWAY', score: '0 - 0', clock: '00:00', c0: '#3A6FD8', c1: '#D84A3A', key: 'idle', board: 'idle' };
  const t = match.teams || [];
  const clock = match.clock || { ticks: 0, limit: 0 };
  const secs = clock.limit > 0 ? Math.max(0, Math.ceil((clock.limit - clock.ticks) / 60)) : Math.floor((clock.ticks || 0) / 60);
  const mm = String(Math.floor(secs / 60)).padStart(2, '0'), ss = String(secs % 60).padStart(2, '0');
  const s = match.score || [0, 0];
  const out = {
    home: (t[0] && t[0].short) || 'HOME',
    away: (t[1] && t[1].short) || 'AWAY',
    score: s[0] + ' - ' + s[1],
    clock: (match.period === 3 ? '+' : '') + mm + ':' + ss,
    c0: (t[0] && t[0].colors && t[0].colors.primary) || '#3A6FD8',
    c1: (t[1] && t[1].colors && t[1].colors.primary) || '#D84A3A',
    goal: match.phase === 'goal',
  };
  out.board = [out.home, out.away, out.score, out.c0, out.c1, out.goal].join('|');
  out.key = out.board + '|' + out.clock;
  return out;
}

/** cheap change key: score · clock seconds · period · goal phase (the board redraws only when it changes) */
function quickKey(m) {
  if (!m) return -2;
  const c = m.clock || { ticks: 0, limit: 0 }, s = m.score || [0, 0];
  const secs = c.limit > 0 ? Math.max(0, Math.ceil((c.limit - c.ticks) / 60)) : Math.floor((c.ticks || 0) / 60);
  return ((((s[0] | 0) * 64 + (s[1] | 0)) * 8192 + secs) * 4 + ((m.period | 0) & 3)) * 2 + (m.phase === 'goal' ? 1 : 0);
}

function draw(g, b, flash) {
  g.fillStyle = '#0B1426';
  g.fillRect(0, 0, W, H);
  g.fillStyle = '#16233D';
  g.fillRect(10, 10, W - 20, H - 20);
  g.fillStyle = b.c0; g.fillRect(24, 26, 140, 14);
  g.fillStyle = b.c1; g.fillRect(W - 164, 26, 140, 14);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = '#FFFFFF';
  g.font = '44px ' + FONT;
  g.fillText(b.home, 94, 78);
  g.fillText(b.away, W - 94, 78);
  g.fillStyle = flash ? '#FFE066' : '#FFFFFF';
  g.font = '112px ' + FONT;
  g.fillText(b.score, W / 2, 150);
}

function drawClock(g, b) {
  g.fillStyle = '#16233D';
  g.fillRect(0, 0, CLOCK.w, CLOCK.h);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = '#FFC94A';
  g.font = '56px ' + FONT;
  g.fillText(b.clock, CLOCK.w / 2, CLOCK.h / 2);
}

/**
 * 큰 판의 그림을 경기 중에 바꾸는 길: 새 그림을 뒤 그림에 세 토막으로 나눠 한 그림에 하나씩 올리고, 다 올라가면 앞뒤를 바꾼다.
 * 한 번에 올리면 그 그림 한 장이 늦어진다 (17.7절). 판에 나타나는 것은 두 그림(0.03초) 뒤다. 앞뒤의 자리(repeat · offset)는 하나를 같이 쓴다
 */
function twoSided(mat, front) {
  const back = front.clone(), cv = typeof document !== 'undefined' ? document.createElement('canvas') : null, h = H / STRIPS, at = new THREE.Vector2();
  if (!cv) return { push() { front.needsUpdate = true; }, tick() {} };
  cv.width = W; cv.height = h;
  const g = cv.getContext('2d'), strip = new THREE.CanvasTexture(cv);
  let shown = front, spare = back, step = -1;
  back.repeat = front.repeat; back.offset = front.offset; back.needsUpdate = true;
  mat.userData.maps = [front, back];                         // 둘 다 막 뒤에서 자리를 잡는다 (warmup.js)
  mat.addEventListener('dispose', () => { front.dispose(); back.dispose(); });
  return {
    push() { step = 0; },
    tick() {
      if (step < 0) return;
      const r = renderer();
      if (!r) return;
      g.drawImage(front.image, 0, step * h, W, h, 0, 0, W, h);
      r.copyTextureToTexture(strip, spare, null, at.set(0, H - (step + 1) * h));
      if (++step < STRIPS) return;
      step = -1; mat.map = spare; spare = shown; shown = mat.map;
    },
  };
}

/** buildScoreboard(anchors: Matrix4[]) → { group, sync(match), dispose } — 화면 판은 자리마다 하나 */
export function buildScoreboard(anchors) {
  const group = new THREE.Group();
  group.name = 'scoreboardScreens';
  let last = '', lastBoard = '', lastQ = -1, lastM = null;
  let ctx2d = null, clock2d = null;
  const tex = canvasTexture(W, H, (g) => { ctx2d = g; draw(g, boardText(null), false); }, { srgb: true, flipY: true, mips: false, aniso: 2 });
  const mat = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false, color: new THREE.Color(1.15, 1.15, 1.15), fog: false }), sides = twoSided(mat, tex);
  const geo = new THREE.PlaneGeometry(SCREEN.size[0], SCREEN.size[1]);
  const clockTex = canvasTexture(CLOCK.w, CLOCK.h, (g) => { clock2d = g; drawClock(g, boardText(null)); }, { srgb: true, flipY: true, mips: false, aniso: 2 });
  const clockMat = new THREE.MeshBasicMaterial({ map: clockTex, toneMapped: false, color: mat.color, fog: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const clockGeo = new THREE.PlaneGeometry(SCREEN.size[0] * CLOCK.w / W, SCREEN.size[1] * CLOCK.h / H).translate(0, (0.5 - CLOCK.y / H) * SCREEN.size[1], 0.01);
  const clocks = [];
  for (const m of anchors) {
    const plane = new THREE.Mesh(geo, mat);
    plane.position.fromArray(SCREEN.centre);
    const face = new THREE.Mesh(clockGeo, clockMat);
    face.name = 'scoreboardClock';
    plane.add(face);
    clocks.push(face);
    const holder = new THREE.Group();
    holder.matrixAutoUpdate = false;
    holder.matrix.copy(m);
    holder.add(plane);
    group.add(holder);
  }
  const redraw = (b) => {
    if (ctx2d && b.board !== lastBoard) { lastBoard = b.board; draw(ctx2d, b, b.goal); sides.push(); }
    if (clock2d) { drawClock(clock2d, b); clockTex.needsUpdate = true; }
  };
  const showClock = (on) => { for (let i = 0; i < clocks.length; i++) clocks[i].visible = on; };
  if (anchors.length && typeof document !== 'undefined' && document.fonts && document.fonts.load) {
    document.fonts.load('56px "HK Title"').then(() => { last = lastBoard = ''; }, () => {});
  }
  const show = (match) => {
    if (api.hook && api.hook(match)) { last = lastBoard = ''; showClock(false); return; }
    showClock(true);
    const qk = quickKey(match);                    // numbers only: no string building on frames where nothing changed
    if (last && qk === lastQ && match === lastM) return;
    lastQ = qk; lastM = match;
    const b = boardText(match);
    if (b.key === last) return;
    last = b.key;
    redraw(b);
  };
  const api = {
    group, tex, mat,
    /** 캔버스에 새로 그렸다: 다음 그림들에 나눠 올린다 */
    push: sides.push,
    /** the 512×288 canvas context (null without a document) — the stadium show's jumbotron draws on it, then calls push() */
    get ctx2d() { return ctx2d; },
    active: anchors.length > 0,
    /** set by the stadium show: hook(match) → true when it drew this frame's board itself (jumbotron modes) */
    hook: null,
    /** forget the last drawn key so the next sync redraws the score */
    invalidate() { last = lastBoard = ''; },
    sync(match) {
      if (!anchors.length) return;
      show(match);
      sides.tick();
    },
  };
  return api;
}
