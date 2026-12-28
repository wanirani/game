// src/ui/career_art.js — 도전 모드의 그려 낸 그림: 유니폼 등판 · 구단 문장 · 서명 (docs/CAREER_SPEC.md 8.1 · 10.3 · 14장). 담당 ui.
//# allFunctionsCalledOnLoad
// 사람은 여기서 그리지 않는다: 외형을 고르는 화면에는 경기의 그 몸이 선다 (src/gfx/lookroom.js).
// 색은 모두 데이터(src/data/career/look_paint.js · leagues.js)에서 오고 여기서는 섞기만 한다. 그림은 모두 SVG 라 어느 크기에서도 또렷하다.

import { SKIN_DRAWN as SKIN, HAIR, BOOTS, PAINT, CREST_ICONS, CREST_SHAPES } from '../data/career/look_paint.js';
import { getClub } from '../data/career/leagues.js';
import { brandOf, gearOf, KIT_LOOK } from '../data/career/gear.js';
import { fz } from '../core/textzoom.js';
import { t } from './text.js';
import { breathe } from '../core/slice.js';

const NS = 'http://www.w3.org/2000/svg';
let serial = 0;                                    // 오려 내기(clipPath) id — 한 문서 안에서 겹치지 않게

/** SVG 조각 하나 */
export function s(tag, attrs, parent) {
  const e = document.createElementNS(NS, tag);
  for (const k of Object.keys(attrs || {})) if (attrs[k] !== undefined && attrs[k] !== null) e.setAttribute(k, attrs[k]);
  if (parent) parent.appendChild(e);
  return e;
}
const path = (d, fill, parent, more) => s('path', { d, fill, ...more }, parent);
const line = (d, stroke, w, parent, more) => s('path', { d, fill: 'none', stroke, 'stroke-width': w, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', ...more }, parent);

// ── 색 ───────────────────────────────────────────────────────────────────────
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const hex = (c) => '#' + c.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('');
/** 두 색 섞기 (k = 뒤 색의 몫) */
export function mix(a, b, k) { const A = rgb(a), B = rgb(b); return hex(A.map((v, i) => v + (B[i] - v) * k)); }
/** 밝기 0 … 1 */
export function luma(c) { const [r, g, b] = rgb(c); return (0.299 * r + 0.587 * g + 0.114 * b) / 255; }
/** 이 바탕에서 읽히는 쪽 */
export const inkOn = (bg, a = PAINT.white, b = PAINT.ink) => (Math.abs(luma(bg) - luma(a)) >= Math.abs(luma(bg) - luma(b)) ? a : b);

// ── 옷감 무늬 (0 민무늬 · 1 세로 줄 · 2 가로 줄 · 3 어깨띠) ──────────────────────────────────────
function cloth(g, clipD, kit, box, id) {
  const [c1, c2] = kit.colors;
  const clip = s('clipPath', { id }, g);
  path(clipD, PAINT.white, clip);
  path(clipD, c1, g);
  const b = s('g', { 'clip-path': `url(#${id})` }, g);
  const [x, y, w, h] = box;
  if (kit.pattern === 1) for (let i = 0; i < 4; i++) s('rect', { x: x + w * (0.09 + i * 0.25), y, width: w * 0.115, height: h, fill: c2 }, b);
  else if (kit.pattern === 2) for (let i = 0; i < 5; i++) s('rect', { x, y: y + h * (0.1 + i * 0.21), width: w, height: h * 0.1, fill: c2 }, b);
  else if (kit.pattern === 3) path(`M${x + w * 0.12} ${y}L${x + w * 0.36} ${y}L${x + w * 0.95} ${y + h}L${x + w * 0.69} ${y + h}Z`, c2, b);
  return b;
}

const NEUTRAL = Object.freeze({ colors: [PAINT.white, PAINT.ghost], pattern: 0 });
/** gear = 산 유니폼의 id (없으면 구단의 옷 그대로) */
export const kitOf = (club, gear = '') => (club ? { colors: club.colors, pattern: club.pattern, crest: club.crest, gear } : NEUTRAL);

// ── 유니폼 등판 (그림): 회색 천(assets/ui/menu/shirt.webp)에 구단의 색과 무늬를 입힌다. 화면의 것은 screens/career_parts.js 의 shirtOf ────────
const BODY = [[0.36, 0.015], [0.27, 0.075], [0.215, 0.2], [0.205, 0.42], [0.235, 0.6], [0.2, 0.8], [0.17, 1], [0.83, 1], [0.8, 0.8], [0.765, 0.6], [0.795, 0.42], [0.785, 0.2], [0.73, 0.075], [0.64, 0.015]];      // 어깨 솔기 안쪽의 몸판 (0 … 1)
const poly = (g, W, H, list) => { list.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x * W, y * H)); g.closePath(); };
/** 천의 밝기를 살려 색을 입힌다: 어두운 천이라 흰 옷이 잿빛이 되지 않게 색이 밝을수록 천을 먼저 밝힌다 */
function dye(m, color, W, H) {
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d');
  g.drawImage(m, 0, 0, W, H);
  const v = Math.round(24 + 46 * luma(color));
  g.globalCompositeOperation = 'color-dodge';
  g.fillStyle = `rgb(${v},${v},${v})`;
  g.fillRect(0, 0, W, H);
  g.globalCompositeOperation = 'multiply';
  g.fillStyle = color;
  g.fillRect(0, 0, W, H);
  return c;
}
/** 무늬의 길. 1 세로 줄 · 2 가로 줄 · 3 어깨띠. 줄은 몸을 따라 조금 휜다. 이름과 번호가 앉는 가운데는 비워 둔다(진짜 등판처럼 줄이 그 자리를 비켜 간다) */
function weave(g, pattern, W, H) {
  if (pattern === 1) for (const x of [0.2, 0.72]) { const w = 0.08, k = (x + w / 2 - 0.5) * 0.1; g.moveTo((x - k) * W, 0); g.lineTo((x + w - k) * W, 0); g.quadraticCurveTo((x + w - k * 0.2) * W, H * 0.55, (x + w + k * 0.6) * W, H); g.lineTo((x + k * 0.6) * W, H); g.quadraticCurveTo((x - k * 0.2) * W, H * 0.55, (x - k) * W, 0); }
  else if (pattern === 2) for (const i of [0, 3, 4]) { const y = (0.075 + i * 0.193) * H, h = 0.094 * H, d = 0.018 * H; g.moveTo(0.1 * W, y); g.quadraticCurveTo(W / 2, y + d, 0.9 * W, y); g.lineTo(0.9 * W, y + h); g.quadraticCurveTo(W / 2, y + h + d, 0.1 * W, y + h); }
  else if (pattern === 3) poly(g, W, H, [[0.2, 0.03], [0.385, 0], [0.86, 0.83], [0.86, 1.06]]);
}
/** 산 유니폼의 무늬를 등판에 (SHOP_SPEC 3.3. 몸에 칠하는 것은 gfx/chars/gear.js 의 shirtPanel): 몸판을 너비 112 의 눈금으로 보고 [둘째 색의 자리, 옮긴 색의 자리] 의 길을 만든다. 줄은 이름과 번호의 자리를 비켜 간다 */
function bought(id, W, H) {
  const u = (0.6 * W) / 112, h = H / u, A = new Path2D(), T = new Path2D();
  const put = (to, d, x, y, sx, sy = sx, turn = 0) => to.addPath(new Path2D(d), new DOMMatrix([u, 0, 0, u, 0.2 * W, 0]).translate(x, y).rotate(turn).scale(sx, sy).translate(-12, -12));
  const box = (to, x, y, w, k) => to.rect(0.2 * W + x * u, y * u, w * u, k * u);
  if (id === 'kt_pop') for (let i = 0; i < 38; i++) { const x = (41 * i) % 112, y = (67 * i) % h; if (x < 22 || x > 90 || y < 42 || y > 148) put(i % 3 ? T : A, brandOf('boot_c').logo.f, x, y, 1.12, 1.12, (((i * 73) % 100) / 100 - 0.5) * 52); }
  else if (id === 'kt_burst') put(T, brandOf('boot_b').logo.f, 56, h * 0.43, 5.5, 7.4);
  else if (id === 'kt_grid') {
    box(T, 0, 0, 13, h); box(T, 99, 0, 13, h);
    for (let i = 0; i * 10 < h; i++) { const l = i > 6 && i < 15 ? 12 : i % 5 ? 17 : 27; box(A, 0, 4 + i * 10, l, 3.4); box(A, 112 - l, 4 + i * 10, l, 3.4); }
  } else if (id === 'kt_half') { box(T, -12, 0, 68, h); box(A, 53.2, 0, 5.6, h * 0.16); box(A, 53.2, h * 0.64, 5.6, h); }
  else if (id === 'kt_lux') for (let r = 0; r * 13.4 < h; r++) for (let c = 0; c < 8; c++) put(T, brandOf('boot_f').logo.f, 7 + c * 14 + (r % 2 ? 7 : 0), 7 + r * 13.4, 0.54);
  return { A, T };
}

/** 구단의 등판을 칠한 캔버스. kit = kitOf(구단, 산 유니폼), m = 회색 천 그림. 큰 그림을 여러 번 겹쳐 칠하는 일이라 한 겹마다 자리를 내준다 */
export async function dressShirt(kit, m) {
  const W = m.naturalWidth || m.width, H = m.naturalHeight || m.height;
  const [c1, c2] = kit.colors;
  const out = dye(m, c1, W, H), g = out.getContext('2d');
  await breathe(0);
  const two = dye(m, c2, W, H);
  await breathe(0);
  const lay = (paths) => { g.save(); for (const f of paths) { g.beginPath(); f(g); g.clip(); } g.globalCompositeOperation = 'source-over'; g.drawImage(two, 0, 0); g.restore(); };
  g.globalCompositeOperation = 'source-over';
  const own = kit.gear && kit.gear !== 'kt_polo' ? bought(kit.gear, W, H) : null;      // 산 무늬는 몸판에서 구단의 무늬를 대신한다
  if (own) {
    const tone = dye(m, luma(c1) > 0.8 ? mix(c1, c2, 0.26) : mix(c1, luma(c1) < 0.5 ? PAINT.white : '#000000', luma(c1) < 0.5 ? 0.24 : 0.2), W, H);
    await breathe(0);
    for (const [path2, cloth2] of [[own.T, tone], [own.A, two]]) { g.save(); g.beginPath(); poly(g, W, H, BODY); g.clip(); g.clip(path2); g.drawImage(cloth2, 0, 0); g.restore(); }
    if (kit.gear === 'kt_burst') { g.save(); g.beginPath(); poly(g, W, H, BODY); g.clip(); g.beginPath(); g.rect(0, 0, W, H); g.rect(W * 0.31, H * 0.19, W * 0.38, H * 0.45); g.clip('evenodd'); g.lineWidth = W * 0.008; g.strokeStyle = c2; g.stroke(own.T); g.restore(); }
  } else if (kit.pattern) lay([(p) => poly(p, W, H, BODY), (p) => weave(p, kit.pattern, W, H)]);
  await breathe(0);
  // 목깃과 소매 끝은 둘째 색
  lay([(p) => { p.moveTo(W * 0.35, 0); p.quadraticCurveTo(W * 0.36, H * 0.028, W * 0.5, H * 0.034); p.quadraticCurveTo(W * 0.64, H * 0.028, W * 0.65, 0); p.closePath(); }]);
  if (kit.gear === 'kt_polo') {                                                      // 접어 내린 깃
    g.save(); g.shadowColor = 'rgba(0,0,0,.45)'; g.shadowBlur = 9; g.shadowOffsetY = 5; g.fillStyle = c2; g.beginPath(); poly(g, W, H, [[0.335, 0], [0.3, 0.052], [0.5, 0.083], [0.7, 0.052], [0.665, 0]]); g.fill(); g.restore();
    lay([(p) => poly(p, W, H, [[0.335, 0], [0.3, 0.052], [0.5, 0.083], [0.7, 0.052], [0.665, 0]])]);
  } else if (kit.gear === 'kt_lux') { g.save(); g.beginPath(); g.moveTo(W * 0.35, 0); g.quadraticCurveTo(W * 0.36, H * 0.028, W * 0.5, H * 0.034); g.quadraticCurveTo(W * 0.64, H * 0.028, W * 0.65, 0); g.lineWidth = 9; g.strokeStyle = KIT_LOOK.gold; g.stroke(); g.restore(); }
  if (kit.gear) {                                                                    // 목 아래의 작은 상표
    const mark = brandOf(gearOf(kit.gear).brand).logo, k = (0.062 * W) / 24;
    g.save(); g.translate(W / 2 - 12 * k, H * (kit.gear === 'kt_polo' ? 0.098 : 0.055)); g.scale(k, k); g.lineJoin = g.lineCap = 'round'; g.fillStyle = g.strokeStyle = kit.gear === 'kt_polo' && kit.pattern === 2 ? c1 : kit.gear === 'kt_lux' && Math.abs(luma(KIT_LOOK.gold) - luma(c1)) > 0.22 ? KIT_LOOK.gold : shirtInk(kit).ink;
    if (mark.f) g.fill(new Path2D(mark.f));
    if (mark.s) { g.lineWidth = mark.w || 2; g.stroke(new Path2D(mark.s)); }
    if (mark.n) { g.lineWidth = 0.9; g.stroke(new Path2D(mark.n)); }
    if (mark.p) g.fill(new Path2D(mark.p));
    if (mark.cut) { g.fillStyle = c1; g.fill(new Path2D(mark.cut)); }
    if (mark.dot) { g.fillStyle = g.strokeStyle; g.fill(new Path2D(mark.dot)); }
    g.restore();
  }
  for (const f of [(x) => x, (x) => 1 - x]) lay([(p) => poly(p, W, H, [[f(-0.02), 0.372], [f(0.212), 0.42], [f(0.212), 0.46], [f(-0.02), 0.41]])]);
  g.globalCompositeOperation = 'destination-in';
  g.drawImage(m, 0, 0, W, H);
  return out;
}
/** 등판의 글자색과 그 둘레 색 */
export const shirtInk = (kit) => { const [c1, c2] = kit.colors; const ink = Math.abs(luma(c2) - luma(c1)) > 0.42 && kit.pattern !== 3 ? c2 : luma(c1) > 0.6 ? '#0b0c10' : '#ffffff'; return { ink, edge: c1 }; };


// ── 구단 문장 ──────────────────────────────────────────────────────────────────
function crestInto(g, club, id) {
  const [c1, c2] = club.colors;
  const d = CREST_SHAPES[(club.crest && club.crest.shape) || 0];
  const f = cloth(g, d, { colors: [c1, c2], pattern: club.pattern }, [0, 0, 100, 112], `crc${id}`);
  path('M50 0L100 0L100 112L50 112Z', PAINT.ink, f, { opacity: 0.12 });
  // 무늬 위의 문양은 옷 색 원판에 얹는다
  if (club.pattern) s('circle', { cx: 50, cy: 54, r: 31, fill: c1 }, g);
  const ink = Math.abs(luma(c1) - luma(c2)) > 0.3 ? c2 : inkOn(c1);
  const icon = CREST_ICONS[club.crest && club.crest.icon];
  if (icon) {
    const k = s('g', { transform: 'translate(23 27) scale(2.25)' }, g);
    if (icon.f) path(icon.f, ink, k);
    if (icon.s) line(icon.s, ink, icon.w || 2, k);
    if (icon.cut) path(icon.cut, c1, k);
  }
  s('path', { d, fill: 'none', stroke: ink, 'stroke-width': 5, 'stroke-linejoin': 'round' }, g);
  s('path', { d, fill: 'none', stroke: PAINT.ink, 'stroke-width': 1.6, 'stroke-linejoin': 'round', transform: 'translate(50 56) scale(1.05) translate(-50 -56)' }, g);
}
export function crest(club, cls = '') {
  const svg = s('svg', { viewBox: '-4 -4 108 120', class: 'cr-art-crest ' + cls, 'aria-hidden': 'true' });
  if (club) crestInto(svg, club, ++serial);
  return svg;
}
/**
 * 골이야컵의 문장 (TOP_SPEC 8.7): 두 손잡이는 번쩍 든 두 팔, 몸통은 입을 벌려 외치는 축구공, 아래에 이름 리본. 금 · 짙은 남색 · 흰색 셋뿐이다.
 * 대진표 · 경기 전 · 기사 · 기록실이 함께 쓴다. small = 일정 띠와 점수판처럼 작은 자리: 읽히지 않는 리본의 글을 빼고 굵게
 */
export function cupMark(cls = '', small = false) {
  const gold = '#E8B93C', navy = '#14233F', white = '#FFFFFF', svg = s('svg', { viewBox: small ? '4 2 92 92' : '0 0 100 112', class: 'cr-art-cup ' + cls, 'aria-hidden': 'true' });
  const arms = 'M29 50Q12 44 15 20M71 50Q88 44 85 20', foot = 'M43 70H57L59 80H69V89H31V80H41Z';
  line(arms, navy, 15, svg);
  path(foot, navy, svg, { stroke: navy, 'stroke-width': 7, 'stroke-linejoin': 'round' });
  for (const x of [15, 85]) s('circle', { cx: x, cy: 15, r: 10.5, fill: navy }, svg);
  s('circle', { cx: 50, cy: 48, r: 29.5, fill: navy }, svg);
  line(arms, gold, 8, svg);
  path(foot, gold, svg);
  for (const x of [15, 85]) s('circle', { cx: x, cy: 15, r: 7, fill: gold }, svg);
  s('circle', { cx: 50, cy: 48, r: 25.5, fill: gold }, svg);
  // 축구공의 조각: 이마의 오각형과 두 볼, 거기서 나가는 이음매
  path('M50 23L58 29L55 38H45L42 29ZM25 45L31 42L36 48L33 56L27 57ZM75 45L69 42L64 48L67 56L73 57Z', navy, svg);
  line('M45 38L38 43M55 38L62 43', navy, 2.6, svg);
  s('ellipse', { cx: 42.5, cy: 46.5, rx: 3.4, ry: 4.4, fill: white }, svg); s('ellipse', { cx: 57.5, cy: 46.5, rx: 3.4, ry: 4.4, fill: white }, svg);
  s('circle', { cx: 43, cy: 47.4, r: 2, fill: navy }, svg); s('circle', { cx: 57, cy: 47.4, r: 2, fill: navy }, svg);
  path('M38 54Q50 50 62 54Q62 70 50 71Q38 70 38 54Z', navy, svg);
  path('M41 55.500Q50 52.500 59 55.500L58 59H42Z', white, svg);
  if (small) return svg;
  path('M2 90L16 87V103L2 109L8 99ZM98 90L84 87V103L98 109L92 99Z', gold, svg, { stroke: navy, 'stroke-width': 2.5, 'stroke-linejoin': 'round' });
  path('M12 85Q50 93 88 85V103Q50 111 12 103Z', white, svg, { stroke: navy, 'stroke-width': 3, 'stroke-linejoin': 'round' });
  s('text', { x: 50, y: 103.5, 'text-anchor': 'middle', fill: navy, class: 'k2-cut', 'font-size': fz(15) }, svg).textContent = t('career.cup.name');
  return svg;
}

// ── 서명: 한 획으로 긋는 낱자 (한글 자모 24 + 겹낱자). 칸 0 … 10 ─────────────────────────────────────
const C = {
  ㄱ: 'M1 2H9Q8 6 5 10', ㄴ: 'M2 1Q1 6 2 8Q5 9 9 7', ㄷ: 'M9 2H2Q1 5 2 8Q5 9 9 8', ㄹ: 'M1 1.500H8Q8 4 7 4.500H2Q1 7 2 8.500Q5 9 9 8', ㅁ: 'M2 2H8Q9 5 8 8.500H2Q1 5 2 2', ㅂ: 'M2 1V8.500H8V1M2 5H8',
  ㅅ: 'M5 1Q4 6 1 9M5 4Q6 7 9 9', ㅇ: 'M5 1.500C1 1.5 1 8.5 5 8.500C9 8.5 9 1.5 5 1.5', ㅈ: 'M1 2H9Q6 5 1 9M5 5Q7 7 9 9', ㅊ: 'M4 0H6M1 3H9Q6 5 1 9.500M5 6Q7 8 9 9.5', ㅋ: 'M1 2H9Q8 6 5 10M2 5.500H7.5', ㅌ: 'M9 1.500H2V8.500Q5 9 9 8.500M2 5H8', ㅍ: 'M1 2H9M3.5 2V8M6.5 2V8M1 8.500H9', ㅎ: 'M4 0H6M1 2.500H9M5 4.500C2 4.5 2 9.5 5 9.500C8 9.5 8 4.5 5 4.5',
};
const V = {
  ㅏ: 'M4 0V10M4 5H8', ㅑ: 'M4 0V10M4 3.500H8M4 6.500H8', ㅓ: 'M6 0V10M1 5H6', ㅕ: 'M6 0V10M1 3.500H6M1 6.500H6', ㅣ: 'M5 0V10', ㅐ: 'M2 0V10M2 5H6M7 0V10', ㅔ: 'M5 0V10M0 5H5M8 0V10', ㅒ: 'M2 0V10M2 3.500H6M2 6.500H6M7 0V10', ㅖ: 'M5 0V10M0 3.500H5M0 6.500H5M8 0V10',
  ㅗ: 'M5 1V7M0 7.500H10', ㅛ: 'M3 1V7M7 1V7M0 7.500H10', ㅜ: 'M0 3H10M5 3V10', ㅠ: 'M0 3H10M3 3V9M7 3V9', ㅡ: 'M0 5Q5 4 10 5',
};
export const LEAD = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';
export const VOW = 'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ';
export const TAIL = ['', 'ㄱ', 'ㄲ', 'ㄳ', 'ㄴ', 'ㄵ', 'ㄶ', 'ㄷ', 'ㄹ', 'ㄺ', 'ㄻ', 'ㄼ', 'ㄽ', 'ㄾ', 'ㄿ', 'ㅀ', 'ㅁ', 'ㅂ', 'ㅄ', 'ㅅ', 'ㅆ', 'ㅇ', 'ㅈ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ'];
const PAIR = { ㄲ: 'ㄱㄱ', ㄸ: 'ㄷㄷ', ㅃ: 'ㅂㅂ', ㅆ: 'ㅅㅅ', ㅉ: 'ㅈㅈ', ㄳ: 'ㄱㅅ', ㄵ: 'ㄴㅈ', ㄶ: 'ㄴㅎ', ㄺ: 'ㄹㄱ', ㄻ: 'ㄹㅁ', ㄼ: 'ㄹㅂ', ㄽ: 'ㄹㅅ', ㄾ: 'ㄹㅌ', ㄿ: 'ㄹㅍ', ㅀ: 'ㄹㅎ', ㅄ: 'ㅂㅅ' };
const WIDE = { ㅘ: 'ㅗㅏ', ㅙ: 'ㅗㅐ', ㅚ: 'ㅗㅣ', ㅝ: 'ㅜㅓ', ㅞ: 'ㅜㅔ', ㅟ: 'ㅜㅣ', ㅢ: 'ㅡㅣ' };

/** 한 음절 → 놓을 획 [길, x, y, 너비, 높이] (칸 40 × 48) */
function strokesOf(ch) {
  const n = ch.charCodeAt(0) - 0xac00;
  if (n < 0 || n > 11171) return null;
  const l = LEAD[Math.floor(n / 588)], v = VOW[Math.floor((n % 588) / 28)], tl = TAIL[n % 28];
  const out = [];
  const con = (c, x, y, w, h) => { const p = PAIR[c]; if (p) { out.push([C[p[0]], x, y, w * 0.46, h], [C[p[1]], x + w * 0.52, y, w * 0.46, h]); } else out.push([C[c], x, y, w, h]); };
  const H = tl ? 27 : 44;
  const [vh, vv] = WIDE[v] ? [WIDE[v][0], WIDE[v][1]] : 'ㅗㅛㅜㅠㅡ'.includes(v) ? [v, null] : [null, v];
  if (!vh) { con(l, 1, 4, 18, H * 0.76); out.push([V[vv], 21, 0, 15, H]); }
  else if (!vv) { con(l, 7, 0, 24, H * 0.5); out.push([V[vh], 1, H * 0.54, 36, H * 0.46]); }
  else { con(l, 2, 0, 18, H * 0.48); out.push([V[vh], 0, H * 0.52, 23, H * 0.44], [V[vv], 24, 0, 13, H]); }
  if (tl) con(tl, 9, 30, 24, 17);
  return out;
}

/** 획 길을 칸에 맞춰 옮긴다 (M · H · V · L · Q · C 큰 글자만) */
function place(d, x, y, w, h) {
  const X = (v) => (x + (v * w) / 10).toFixed(1), Y = (v) => (y + (v * h) / 10).toFixed(1);
  let out = '', px = 0, py = 0;
  for (const [, c, a] of d.matchAll(/([MHVLQC])([^MHVLQC]*)/g)) {
    const n = (a.match(/-?[\d.]+/g) || []).map(Number);
    if (c === 'H') { px = n[0]; out += `L${X(px)} ${Y(py)}`; continue; }
    if (c === 'V') { py = n[0]; out += `L${X(px)} ${Y(py)}`; continue; }
    out += c;
    for (let i = 0; i < n.length; i += 2) { px = n[i]; py = n[i + 1]; out += (i ? ' ' : '') + X(px) + ' ' + Y(py); }
  }
  return out;
}

/**
 * 이름을 펜으로 쓴 서명 → { svg, strokes: [길이 있는 <path>], text(영문이면 true) }. 획마다 pathLength 1 이라 CSS 로 차례차례 긋는다.
 * 한글 이름은 획 글자, 그 밖의 이름은 기운 글자를 왼쪽부터 드러낸다.
 */
export function signature(name) {
  const chars = [...String(name || '')].slice(0, 12);
  const han = chars.length > 0 && chars.every((c) => c === ' ' || strokesOf(c));
  const w = han ? Math.max(120, chars.length * 40 + 24) : 230;
  const svg = s('svg', { viewBox: `-6 -8 ${w + 12} 74`, class: 'cr-art-sign', 'aria-hidden': 'true' });
  const strokes = [];
  if (han) {
    const g = s('g', { transform: 'skewX(-9)' }, svg);
    let x = 8;
    chars.forEach((ch, i) => {
      if (ch === ' ') { x += 18; return; }
      const dy = [2, -2, 1, -1][i % 4];                              // 손으로 쓴 것처럼 줄이 조금 오르내린다
      for (const [d, sx, sy, sw, sh] of strokesOf(ch)) strokes.push(line(place(d, x + sx, dy + sy, sw, sh), PAINT.ink, 3.2, g, { pathLength: 1, class: 'cr-stroke' }));
      x += 38;
    });
  } else {
    const t = s('text', { x: 6, y: 38, 'font-size': fz(Math.min(40, 330 / Math.max(6, chars.length))), fill: PAINT.ink, class: 'cr-sign-latin', textLength: undefined }, svg);
    t.textContent = chars.join('');
    strokes.push(t);
  }
  strokes.push(line(`M4 56C${w * 0.3} 50 ${w * 0.6} 60 ${w - 6} 50C${w - 30} 60 ${w * 0.5} 66 ${w * 0.4} 60`, PAINT.ink, 2.6, svg, { pathLength: 1, class: 'cr-stroke' }));
  return { svg, strokes, text: !han };
}

/** 색 견본에 쓰는 색 */
export const swatch = { skin: (i) => SKIN[i], hairCol: (i) => HAIR[i], boots: (i) => BOOTS[i] };
export { PAINT };

/**
 * 경기 쪽(로딩 화면 · HUD)이 구단의 문장을 그리는 이음매. career.js 가 ui.clubArt 로 건다 (docs/career/HOOKUP.md U절). 얼굴은 언제나 경기의 그 몸이다 (ctx.portraits)
 */
export const clubArt = Object.freeze({
  /** 구단 id → 문장을 부모의 맨 앞에 단다. 구단이 아니면 거짓. cls = 크기를 정하는 클래스 (로딩의 작은 문장, VS 의 큰 문장 cr-vsbig-crest) */
  crest(id, parent, cls = 'cr-load-crest') {
    const c = getClub(id);
    if (c) parent.prepend(crest(c, cls));
    return !!c;
  },
});
