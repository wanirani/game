// src/ui/career_art.js — 도전 모드의 그려 낸 그림: 선수 흉상 · 온몸 · 유니폼 · 구단 문장 · 서명 (docs/CAREER_SPEC.md 8.1 · 10.3 · 14장). 담당 ui.
// 3D 초상(src/gfx/portrait.js)이 생기기 전까지의 자리 그림이다. 같은 외형 값이면 언제나 같은 그림이다(무작위 없음).
// 색은 모두 데이터(src/data/career/look_paint.js · leagues.js)에서 오고 여기서는 섞기만 한다. 그림은 모두 SVG 라 어느 크기에서도 또렷하다.

import { SKIN_DRAWN as SKIN, HAIR, BOOTS, PAINT, CREST_ICONS, CREST_SHAPES } from '../data/career/look_paint.js';
import { getClub } from '../data/career/leagues.js';
import { buildOf } from '../career/attrs.js';
import { fz } from '../core/textzoom.js';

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
const dark = (c, k) => mix(c, PAINT.ink, k);
const light = (c, k) => mix(c, PAINT.white, k);
/** 밝기 0 … 1 */
export function luma(c) { const [r, g, b] = rgb(c); return (0.299 * r + 0.587 * g + 0.114 * b) / 255; }
/** 이 바탕에서 읽히는 쪽 */
export const inkOn = (bg, a = PAINT.white, b = PAINT.ink) => (Math.abs(luma(bg) - luma(a)) >= Math.abs(luma(bg) - luma(b)) ? a : b);

// ── 머리 (공통 자리: 가운데 x = 100, 정수리 y ≈ 30, 턱 y ≈ 134) ─────────────────────────────────
/** 얼굴 여섯: t 관자 · k 광대 · j 턱 옆 · c 턱 끝의 반 너비, y 턱 끝 높이, 눈썹 [두께, 기울기, 높이], 눈 [반 너비, 높이], 코 너비, 입 [반 너비, 휨, 두께] */
const FACES = [
  { t: 32.5, k: 33, j: 29, c: 13, y: 131, brow: [4.2, -1.5, 0], eye: [7.2, 4], nose: 6.5, mouth: [9.5, 2.6, 3.2] },
  { t: 33.5, k: 34.5, j: 32.5, c: 18, y: 131, brow: [5.4, 0.5, 1], eye: [7, 3.6], nose: 8, mouth: [10.5, 1.2, 3.4] },
  { t: 31, k: 31, j: 27, c: 12, y: 135, brow: [3.4, -2, -1], eye: [7.3, 3.4], nose: 6, mouth: [8.8, 1.8, 2.8] },
  { t: 33.5, k: 35, j: 31.5, c: 14, y: 128, brow: [3.8, -2.6, -1.5], eye: [7.2, 4.6], nose: 6.4, mouth: [9.2, 3.6, 3.4] },
  { t: 32.5, k: 33.5, j: 27.5, c: 11, y: 133, brow: [4.8, 2.4, 1.2], eye: [7.4, 3.7], nose: 7, mouth: [9.4, 1.6, 3] },
  { t: 34, k: 35.5, j: 32, c: 16, y: 130, brow: [4.4, -0.6, -0.5], eye: [7.4, 4.2], nose: 8.2, mouth: [11, 3.4, 3.8] },
];

function headPath(f) {
  const L = (x) => 100 - x, R = (x) => 100 + x;
  return `M${L(f.t)} 70C${L(f.t)} 44 ${L(18)} 33 100 33C${R(18)} 33 ${R(f.t)} 44 ${R(f.t)} 70`
    + `C${R(f.k + 0.6)} 80 ${R(f.k)} 88 ${R(f.k - 0.8)} 96C${R(f.k - 1.6)} 104 ${R(f.j + 1)} 109 ${R(f.j - 2)} 114`
    + `C${R(f.j - 7)} 121 ${R(f.c + 6)} ${f.y - 2} ${R(f.c)} ${f.y - 1}Q100 ${f.y + 1.4} ${L(f.c)} ${f.y - 1}`
    + `C${L(f.c + 6)} ${f.y - 2} ${L(f.j - 7)} 121 ${L(f.j - 2)} 114C${L(f.j + 1)} 109 ${L(f.k - 1.6)} 104 ${L(f.k - 0.8)} 96C${L(f.k)} 88 ${L(f.k + 0.6)} 80 ${L(f.t)} 70Z`;
}

/** 머리 모양 여섯. back = 머리 뒤, top = 얼굴 위에 얹는 것, shine = 빛 줄기 */
const HAIRS = [
  { // 짧은 머리: 옆 가르마
    top: 'M64 78C60 50 70 26 101 24C132 23 142 48 136 79C134 74 133 68 130 62C118 62 101 58 88 48C84 56 74 60 70 64C67 68 66 73 64 78Z',
    shine: 'M92 32C104 28 118 31 126 42',
  },
  { // 빡빡머리: 두피에 붙은 그늘
    top: 'M66 70C64 44 78 31 100 31C122 31 136 44 134 70C132 60 128 53 122 50C114 47 86 47 78 50C72 53 68 60 66 70Z', thin: 0.55,
  },
  { // 스포츠 머리: 짧은 옆, 위로 납작
    top: 'M65 77C62 60 63 50 67 42C70 32 84 25 101 25C118 25 131 31 134 42C138 51 138 62 135 77C134 70 132 62 129 57C122 52 112 50 100 50C88 50 78 52 71 57C68 62 66 70 65 77Z',
    fade: 'M65 77C63 64 63 56 66 48L71 57C68 62 66 70 65 77Z M135 77C137 64 137 56 134 48L129 57C132 62 134 70 135 77Z',
    shine: 'M82 34C94 29 110 29 122 35',
  },
  { // 가운데 솟은 머리
    under: 'M66 72C64 46 78 32 100 32C122 32 136 46 134 72C131 60 127 54 121 51C113 48 87 48 79 51C73 54 69 60 66 72Z',
    top: 'M82 52C80 36 78 22 86 12C90 15 92 17 94 20C96 13 101 8 108 6C108 11 109 14 111 18C115 15 119 15 122 17C119 26 121 40 118 52C108 48 92 48 82 52Z',
    shine: 'M92 26C91 34 91 40 92 45 M106 20C105 30 106 38 107 45',
  },
  { // 뾰족 세운 머리
    top: 'M64 78C60 62 60 50 64 40L58 34L70 33L66 20L80 26L82 11L94 21L103 7L111 21L124 13L125 27L138 23L133 36L143 38L136 47C139 56 139 66 136 78C134 70 132 63 128 58L118 61L113 53L102 61L93 53L84 62L74 56C69 62 66 70 64 78Z',
    shine: 'M84 28C88 32 90 36 91 41 M112 28C110 33 109 37 109 42',
  },
  { // 바가지 머리
    back: 'M62 92C56 50 70 24 100 24C130 24 144 50 138 92L128 94L72 94Z',
    top: 'M61 92C56 48 70 23 101 23C131 23 144 48 139 92L132 90C133 84 133 79 132 74C122 78 112 71 108 72C98 77 84 75 69 73C67 79 67 84 68 90Z',
    shine: 'M76 44C86 34 110 32 124 42',
  },
  { // 묶은 머리: 매끈하게 넘겨 뒤에서 묶었다
    back: 'M128 46C146 40 158 58 155 84C153 104 147 116 138 122C141 104 140 88 130 74Z',
    top: 'M65 75C60 48 74 26 100 26C126 26 140 48 135 75C133 63 127 54 119 50C108 45 92 45 81 50C73 54 67 63 65 75Z',
    shine: 'M80 42C90 32 110 31 122 41 M88 46C94 40 104 39 111 43',
  },
  { // 올림 머리: 정수리에 동그랗게 말아 올렸다
    back: 'M82 18C82 5 90 -2 100 -2C110 -2 118 5 118 18C118 28 110 34 100 34C90 34 82 28 82 18Z',
    top: 'M65 75C60 48 74 26 100 26C126 26 140 48 135 75C133 63 127 54 119 50C108 45 92 45 81 50C73 54 67 63 65 75Z',
    shine: 'M80 42C90 32 110 31 122 41 M91 14C95 9 104 8 109 13',
  },
  { // 긴 머리: 가운데 가르마, 어깨까지
    back: 'M61 80C56 44 74 23 100 23C126 23 144 44 139 80C143 106 147 128 143 152C134 157 125 154 121 148L121 108L79 108L79 148C75 154 66 157 57 152C53 128 57 106 61 80Z',
    top: 'M62 94C55 50 72 23 100 23C128 23 145 50 138 94C135 78 130 66 120 56C112 50 103 47 100 39C97 47 88 50 80 56C70 66 65 78 62 94Z',
    shine: 'M74 48C80 38 88 32 95 30 M126 48C121 40 114 34 107 31',
  },
  { // 곱슬 둥근 머리
    back: 'M58 90C46 84 42 68 48 56C44 40 54 24 68 20C76 6 94 3 102 6C116 1 132 9 136 21C151 27 158 42 153 56C160 70 154 85 142 90Z',
    top: 'M61 82C52 72 53 54 61 45C63 30 78 21 90 24C100 17 117 20 124 28C139 31 148 48 141 62C143 70 141 77 139 82C136 71 132 63 126 59C118 62 112 55 104 57C94 60 86 55 77 61C70 65 64 73 61 82Z',
    shine: 'M74 40C78 34 84 31 90 31 M104 28C111 27 118 29 122 34',
  },
  { // 땋은 머리: 앞에서 뒤로 촘촘한 줄, 목 뒤로 짧은 끝
    back: 'M70 98C64 112 62 126 66 142L73 142C75 126 76 112 79 102Z M130 98C136 112 138 126 134 142L127 142C125 126 124 112 121 102Z M62 88C56 102 55 114 58 128L64 128C65 114 67 102 71 94Z M138 88C144 102 145 114 142 128L136 128C135 114 133 102 129 94Z',
    top: 'M66 71C64 44 78 30 100 30C122 30 136 44 134 71C132 61 128 54 122 51C114 48 86 48 78 51C72 54 68 61 66 71Z', thin: 0.45,
    rows: 'M69 62C68 48 76 37 88 32 M79 50C80 42 86 35 94 31 M90 47C91 40 95 34 99 30 M100 47C101 40 102 34 103 30 M110 47C110 40 108 34 106 31 M121 50C121 42 116 36 110 32 M131 62C132 49 125 38 114 33',
  },
  { // 옆을 민 긴 머리: 위를 한쪽으로 넘겼다
    under: 'M66 72C64 46 78 32 100 32C122 32 136 46 134 72C131 60 127 54 121 51C113 48 87 48 79 51C73 54 69 60 66 72Z',
    top: 'M72 56C64 40 76 18 104 18C128 18 142 34 138 60C134 52 128 48 118 48C104 49 90 50 83 58C80 62 75 61 72 56Z',
    shine: 'M80 40C90 28 110 25 126 35 M86 48C96 40 110 38 122 42',
  },
];

/** 머리 하나를 g 에 그린다 */
function drawHead(g, look, id) {
  const f = FACES[(look.face || 0) % FACES.length];
  const skin = SKIN[look.skin] || SKIN[2];
  const hair = HAIR[look.hairCol] || HAIR[0];
  const deep = look.skin >= 4;                                  // 어두운 피부는 그늘을 조금 덜 짙게
  const shade = mix(skin, mix(skin, PAINT.blush, 0.5), 0.5);
  const low = dark(shade, deep ? 0.34 : 0.17);
  const glow = light(skin, deep ? 0.12 : 0.3);
  const h = HAIRS[(look.hair || 0) % HAIRS.length];
  const hairLow = dark(hair, 0.34);
  const hairGlow = light(hair, luma(hair) < 0.25 ? 0.2 : 0.34);
  const d = headPath(f);

  if (h.back) path(h.back, hairLow, g);
  // 귀
  for (const m of [-1, 1]) {
    const x = 100 + m * (f.k + 0.6);
    s('ellipse', { cx: x, cy: 90, rx: 5, ry: 9.5, fill: m > 0 ? low : skin, transform: `rotate(${m * -8} ${x} 90)` }, g);
    line(`M${x + m} 85.5C${x + m * 2.8} 89 ${x + m * 2} 93 ${x} 94.5`, m > 0 ? dark(low, 0.2) : low, 1.6, g);
  }
  // 얼굴 + 한쪽 그늘
  const clip = s('clipPath', { id: `crh${id}` }, g);
  path(d, PAINT.white, clip);
  path(d, skin, g);
  const inside = s('g', { 'clip-path': `url(#crh${id})` }, g);
  path(`M150 30L112 40C124 62 125 92 113 ${f.y - 8}C108 ${f.y - 2} 104 ${f.y} 98 ${f.y + 6}L150 150Z`, low, inside, { opacity: 0.75 });
  path('M60 62C66 56 80 52 100 52C120 52 134 56 140 62L140 40L60 40Z', low, inside, { opacity: 0.55 });
  s('ellipse', { cx: 79, cy: 101, rx: 8.5, ry: 5.5, fill: PAINT.blush, opacity: deep ? 0.08 : 0.12 }, inside);
  s('ellipse', { cx: 121, cy: 101, rx: 8.5, ry: 5.5, fill: PAINT.blush, opacity: deep ? 0.06 : 0.09 }, inside);
  path(`M74 92C73 84 75 76 80 71C78 80 78 87 80 95Z`, glow, inside, { opacity: 0.5 });
  // 수염
  const beardCol = mix(hair, skin, 0.34);
  if (look.beard === 1) {
    path(`M${100 - f.k} 96C${100 - f.j} 114 ${100 - f.c - 4} ${f.y + 4} 100 ${f.y + 4}C${100 + f.c + 4} ${f.y + 4} ${100 + f.j} 114 ${100 + f.k} 96C${100 + f.j - 6} 108 114 108 109 109C104 107 96 107 91 109C86 108 ${100 - f.j + 6} 108 ${100 - f.k} 96Z`, beardCol, inside, { opacity: 0.62 });
  }
  // 코
  const nx = f.nose;
  path(`M101 78C104 86 106 93 ${100 + nx} 100C104 104 98 104.5 ${100 - nx + 1} 101C97 101.5 101 100 101 95Z`, low, g, { opacity: 0.8 });
  line(`M${100 - nx + 0.5} 100.500C${100 - 2} 103.8 ${100 + 3} 103.8 ${100 + nx} 100`, dark(low, 0.28), 1.5, g, { opacity: 0.7 });
  // 눈썹 · 눈
  const [bt, bs, by] = f.brow;
  const [ew, eh] = f.eye;
  const browCol = luma(hair) > 0.62 ? dark(hair, 0.35) : dark(hair, 0.12);
  for (const m of [-1, 1]) {
    const cx = 100 + m * 15.4;
    const X = (dx) => cx + m * dx;
    path(`M${X(-7)} ${74.5 + by - bs * 0.8}C${X(-3)} ${71.5 + by - bs * 0.3} ${X(5)} ${70 + by} ${X(10)} ${74 + by - bs}C${X(4)} ${72.5 + by + bt * 0.5} ${X(-2)} ${73.6 + by - bs * 0.4 + bt * 0.7} ${X(-6.6)} ${74.2 + by - bs * 0.8 + bt}Q${X(-8.6)} ${74.5 + by - bs * 0.8 + bt * 0.5} ${X(-7)} ${74.5 + by - bs * 0.8}Z`, browCol, g);
    path(`M${X(-ew)} ${86.5}C${X(-ew * 0.5)} ${86.5 - eh * 1.25} ${X(ew * 0.55)} ${86.5 - eh * 1.3} ${X(ew)} ${85.5}C${X(ew * 0.5)} ${86 + eh * 0.85} ${X(-ew * 0.5)} ${87 + eh * 0.8} ${X(-ew)} ${86.5}Z`, PAINT.eye, g);
    s('circle', { cx: cx + 0.6, cy: 85.7, r: Math.min(3.5, eh * 0.86), fill: PAINT.iris }, g);
    s('circle', { cx: cx + 1.7, cy: 84.3, r: 1.05, fill: PAINT.eye }, g);
    line(`M${X(-ew)} ${86.2}C${X(-ew * 0.5)} ${86 - eh * 1.3} ${X(ew * 0.55)} ${86 - eh * 1.35} ${X(ew + 0.8)} ${84.8}`, dark(look.skin >= 4 ? PAINT.iris : hair, 0.3), 2, g);
  }
  // 콧수염 · 입
  const [mw, mb, mt] = f.mouth;
  const my = 114 + (f.y - 133) * 0.35;
  if (look.beard) path(`M${100 - mw - 1} ${my - 1.5}C${100 - mw * 0.5} ${my - 8} ${97} ${my - 6.5} 100 ${my - 5}C${103} ${my - 6.5} ${100 + mw * 0.5} ${my - 8} ${100 + mw + 1} ${my - 1.5}C${100 + mw * 0.4} ${my - 4} ${100 - mw * 0.4} ${my - 4} ${100 - mw - 1} ${my - 1.5}Z`, look.beard === 2 ? dark(hair, 0.08) : beardCol, g);
  const lip = mix(shade, PAINT.lip, deep ? 0.42 : 0.55);
  line(`M${100 - mw} ${my}Q100 ${my + mb * 1.5} ${100 + mw} ${my - 0.4}`, mix(low, PAINT.mouth, 0.65), 2.2, g);
  line(`M${100 - mw * 0.5} ${my + mb + 1.6}Q100 ${my + mb + 1.6 + mt * 0.7} ${100 + mw * 0.5} ${my + mb + 1.4}`, lip, 2, g, { opacity: 0.75 });
  // 머리카락
  if (h.under) path(h.under, mix(hair, skin, 0.5), g);
  if (h.fade) path(h.top, hair, g); else path(h.top, h.thin ? mix(hair, skin, 1 - h.thin) : hair, g);
  if (h.fade) path(h.fade, mix(hair, skin, 0.42), g);
  if (h.rows) line(h.rows, hair, 4.6, g);
  const hc = s('clipPath', { id: `crk${id}` }, g);
  path(h.top, PAINT.white, hc);
  path('M118 0L160 0L160 110L122 110C132 78 130 44 114 20Z', h.thin ? low : hairLow, s('g', { 'clip-path': `url(#crk${id})`, opacity: h.thin ? 0.5 : 0.85 }, g));
  if (h.shine) line(h.shine, hairGlow, 3.4, g, { opacity: 0.6 });
}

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
export const kitOf = (club) => (club ? { colors: club.colors, pattern: club.pattern, crest: club.crest } : NEUTRAL);

/** 선수 흉상 → <svg>. look = 외형 값, kit = kitOf(구단), opts = { build, bg(문장 색 바탕), cls } */
export function bust(look, kit = NEUTRAL, opts = {}) {
  const id = ++serial;
  const svg = s('svg', { viewBox: '0 0 200 220', class: 'cr-art-bust ' + (opts.cls || ''), 'aria-hidden': 'true' });
  const b = opts.build || 1;
  const skin = SKIN[look.skin] || SKIN[2];
  const shade = dark(mix(skin, PAINT.blush, 0.25), look.skin >= 4 ? 0.34 : 0.2);
  const [c1, c2] = kit.colors;
  const nw = 20.5 + (b - 1) * 26;                                  // 목 · 어깨의 반 너비는 몸 너비를 따른다
  const sw = 76 + (b - 1) * 62;
  const L = (x) => 100 - x, R = (x) => 100 + x;
  // 목
  path(`M${L(nw)} 108L${L(nw + 2)} 150Q100 176 ${R(nw + 2)} 150L${R(nw)} 108Z`, skin, svg);
  path(`M${L(nw)} 116C${L(10)} 137 ${R(10)} 139 ${R(nw)} 122L${R(nw + 2)} 152Q${R(12)} 166 ${R(4)} 168C${R(8)} 154 ${L(6)} 142 ${L(nw)} 129Z`, shade, svg, { opacity: 0.85 });
  path(`M${L(nw + 6)} 140L100 176L${R(nw + 6)} 140Z`, skin, svg);
  path(`M${R(2)} 158L100 176L${R(nw + 6)} 140Z`, shade, svg, { opacity: 0.6 });
  // 몸통 · 옷깃
  const body = `M${L(nw + 5)} 142C${L(nw + 24)} 151 ${L(sw - 8)} 154 ${L(sw)} 178C${L(sw + 4)} 192 ${L(sw + 6)} 208 ${L(sw + 7)} 224L${R(sw + 7)} 224C${R(sw + 6)} 208 ${R(sw + 4)} 192 ${R(sw)} 178C${R(sw - 8)} 154 ${R(nw + 24)} 151 ${R(nw + 5)} 142L100 174Z`;
  const f = cloth(svg, body, kit, [L(sw), 140, sw * 2, 86], `crb${id}`);
  path(`M${R(24)} 138C${R(44)} 170 ${R(46)} 204 ${R(38)} 226L${R(sw + 12)} 226L${R(sw)} 138Z`, PAINT.ink, f, { opacity: 0.17 });
  line(`M${L(sw - 18)} 178C${L(sw - 23)} 196 ${L(sw - 23)} 212 ${L(sw - 21)} 224 M${R(sw - 18)} 178C${R(sw - 23)} 196 ${R(sw - 23)} 212 ${R(sw - 21)} 224`, PAINT.ink, 2, f, { opacity: 0.22 });
  line(`M${L(nw + 5)} 142L100 174L${R(nw + 5)} 142`, luma(c2) > 0.93 && luma(c1) > 0.9 ? PAINT.ghost : c2, 6.5, svg);
  line(`M${L(nw + 9)} 143L100 179L${R(nw + 9)} 143`, PAINT.ink, 1.4, svg, { opacity: 0.25 });
  if (kit.crest) {
    const g = s('g', { transform: `translate(${R(sw * 0.34)} 182) scale(.2)` }, svg);
    crestInto(g, { colors: [c2, c1], pattern: 0, crest: kit.crest }, id + 'm');
  }
  drawHead(s('g', { transform: opts.tilt ? `rotate(${opts.tilt} 100 134)` : undefined }, svg), look, id);
  return svg;
}

// ── 유니폼 한 벌 (뒤: 이름과 등 번호, 앞: 문장) ─────────────────────────────────────────────
const SHIRT = 'M72 14C84 24 116 24 128 14L158 26C172 32 182 48 192 70L164 84L152 68L154 190Q100 200 46 190L48 68L36 84L8 70C18 48 28 32 42 26Z';
/** kit, { name(등 이름), no, back(뒷면) } → <svg> */
export function shirt(kit, { name = '', no = '', back = true, hands = 0 } = {}) {
  const id = ++serial;
  const svg = s('svg', { viewBox: '0 0 200 206', class: 'cr-art-shirt', 'aria-hidden': 'true' });
  const [c1, c2] = kit.colors;
  const f = cloth(svg, SHIRT, kit, [30, 10, 140, 188], `crs${id}`);
  path('M128 10C140 60 142 130 134 200L200 200L200 10Z', PAINT.ink, f, { opacity: 0.13 });
  line('M48 68L46 110 M152 68L154 110 M42 27L48 68 M158 27L152 68', PAINT.ink, 1.6, f, { opacity: 0.28 });
  line('M72 14C84 25 116 25 128 14', c2, 6, svg);
  line('M10 71L36 84 M190 71L164 84', c2, 5, svg);
  if (back) {
    // 무늬가 있으면 글자 밑에 옷 색 판을 깔아 읽히게 한다
    if (kit.pattern) path('M62 48H138V160H62Z', c1, f);
    const ink = inkOn(c1, luma(c2) > 0.5 === luma(c1) > 0.5 ? PAINT.white : c2);
    const size = Math.min(19, 118 / Math.max(4, name.length) * 1.5);
    const t1 = s('text', { x: 100, y: 62, 'text-anchor': 'middle', 'font-size': fz(size), fill: ink, class: 'cr-art-back', ...(name.length > 7 ? { textLength: 96, lengthAdjust: 'spacingAndGlyphs' } : null) }, svg);      // 긴 이름은 소매 솔기 사이에 맞춘다
    t1.textContent = name;
    const t2 = s('text', { x: 100, y: 142, 'text-anchor': 'middle', 'font-size': fz(78), fill: ink, class: 'cr-art-no' }, svg);
    t2.textContent = String(no);
  } else if (kit.crest) {
    crestInto(s('g', { transform: 'translate(112 54) scale(.26)' }, svg), { colors: [c2, c1], pattern: 0, crest: kit.crest }, id + 'm');
  }
  // 어깨를 잡아 들어 보이는 두 손 (hands = 피부 톤)
  if (hands) for (const m of [-1, 1]) {
    const X = (d) => 100 + m * d;
    const sk = SKIN[hands] || SKIN[2];
    path(`M${X(60)} 34C${X(66)} 30 ${X(72)} 26 ${X(72)} 16C${X(72)} 6 ${X(64)} 2 ${X(56)} 4C${X(48)} 6 ${X(45)} 14 ${X(47)} 24Z`, sk, svg);
    for (let k = 0; k < 4; k++) s('rect', { x: X(m < 0 ? 47 + k * 6 + 6.4 : 47 + k * 6), y: 17 + k * 2.4, width: 6.4, height: 17, rx: 3.2, fill: k % 2 ? dark(sk, 0.08) : sk }, svg);
  }
  return svg;
}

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
/** 구단의 등판을 칠한 캔버스 → { canvas, plain: 글자가 앉을 자리가 민무늬인가 }. kit = kitOf(구단), m = 회색 천 그림 */
export function dressShirt(kit, m) {
  const W = m.naturalWidth || m.width, H = m.naturalHeight || m.height;
  const [c1, c2] = kit.colors;
  const out = dye(m, c1, W, H), g = out.getContext('2d');
  const two = dye(m, c2, W, H);
  const lay = (paths) => { g.save(); for (const f of paths) { g.beginPath(); f(g); g.clip(); } g.globalCompositeOperation = 'source-over'; g.drawImage(two, 0, 0); g.restore(); };
  g.globalCompositeOperation = 'source-over';
  if (kit.pattern) lay([(p) => poly(p, W, H, BODY), (p) => weave(p, kit.pattern, W, H)]);
  // 목깃과 소매 끝은 둘째 색
  lay([(p) => { p.moveTo(W * 0.35, 0); p.quadraticCurveTo(W * 0.36, H * 0.028, W * 0.5, H * 0.034); p.quadraticCurveTo(W * 0.64, H * 0.028, W * 0.65, 0); p.closePath(); }]);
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

// ── 온몸 (만들기 화면): 키에 맞춰 커지고, 몸 너비에 맞춰 넓어진다. 땅은 y = 400, 1 cm = 1.86 ──────────────
const CM = 1.86;
/** look, kit, { h(cm), build } → <svg>. 옆에 키 눈금이 있다 */
export function figure(look, kit, { h = 178, build = 1, ruler = true, cls = '' } = {}) {
  const id = ++serial;
  const svg = s('svg', { viewBox: '0 0 240 420', class: 'cr-art-fig ' + cls, 'aria-hidden': 'true' });
  const skin = SKIN[look.skin] || SKIN[2];
  const low = dark(mix(skin, PAINT.blush, 0.25), look.skin >= 4 ? 0.34 : 0.2);
  const [c1, c2] = kit.colors;
  const boot = BOOTS[look.boots] || BOOTS[0];
  if (ruler) {
    const g = s('g', { opacity: 0.85 }, svg);
    for (let cm = 100; cm <= 200; cm += 10) {
      const y = 400 - cm * CM;
      line(`M${cm % 50 ? 226 : 214} ${y}H236`, PAINT.white, cm % 50 ? 1.5 : 2.6, g);
      if (cm >= 160 && cm % 20 === 0) { const x = s('text', { x: 209, y: y + 5, 'text-anchor': 'end', fill: PAINT.white, class: 'cr-art-tick' }, g); x.textContent = String(cm); }
    }
    line('M236 26V400', PAINT.white, 2, g);
    line(`M52 ${400 - h * CM}H168`, PAINT.white, 1.5, g).setAttribute('class', 'cr-art-mark');       // 지금의 키
  }
  s('ellipse', { cx: 104, cy: 402, rx: 62 * build, ry: 9, fill: PAINT.ink, opacity: 0.3 }, svg);
  const k = (h * CM) / 360;                                        // 몸은 360 단위로 그리고 키만큼 늘인다
  const g = s('g', { class: 'cr-art-body', transform: `translate(104 400) scale(${k}) translate(-104 -400)` }, svg);
  const w = build;
  const X = (dx) => 104 + dx * w;
  const top = 40;                                                  // 정수리 y (360 단위의 꼭대기)
  // 다리 · 양말 · 축구화
  for (const m of [-1, 1]) {
    const c = m < 0 ? skin : low;
    path(`M${X(m * 4)} 238C${X(m * 6)} 280 ${X(m * 13)} 300 ${X(m * 15)} 336L${X(m * 17)} 372H${X(m * 31)}L${X(m * 34)} 334C${X(m * 37)} 300 ${X(m * 38)} 270 ${X(m * 36)} 236Z`, c, g);
    path(`M${X(m * 13)} 318C${X(m * 14)} 340 ${X(m * 16)} 360 ${X(m * 16.5)} 382H${X(m * 31.5)}C${X(m * 32)} 362 ${X(m * 36)} 340 ${X(m * 36)} 318Z`, m < 0 ? c1 : dark(c1, 0.16), g);
    path(`M${X(m * 13)} 318H${X(m * 36)}V326H${X(m * 13.4)}Z`, c2, g);
    path(`M${X(m * 15)} 378C${X(m * 14)} 386 ${X(m * 13)} 392 ${X(m * 13)} 398H${X(m * 45)}C${X(m * 46)} 390 ${X(m * 40)} 386 ${X(m * 32.5)} 378Z`, m < 0 ? boot : dark(boot, 0.2), g);
    line(`M${X(m * 13)} 398.5H${X(m * 45)}`, dark(boot, 0.55), 3, g);
    line(`M${X(m * 22)} 384L${X(m * 31)} 387`, inkOn(boot), 1.8, g, { opacity: 0.8 });
  }
  // 반바지
  path(`M${X(-34)} 208C${X(-37)} 236 ${X(-40)} 258 ${X(-41)} 276C${X(-26)} 282 ${X(-12)} 282 ${X(-3)} 278L${X(0)} 254L${X(3)} 278C${X(12)} 282 ${X(26)} 282 ${X(41)} 276C${X(40)} 258 ${X(37)} 236 ${X(34)} 208Z`, PAINT.short, g);
  line(`M${X(-37)} 226C${X(-39)} 246 ${X(-40)} 260 ${X(-40)} 274 M${X(37)} 226C${X(39)} 246 ${X(40)} 260 ${X(40)} 274`, c2, 3, g);
  // 왼팔: 공을 옆구리에 낀다. 오른팔: 허리에 손. 윗몸은 목이 보이도록 조금 내려 놓는다
  const up = s('g', { transform: 'translate(0 9)' }, g);
  line(`M${X(-42)} 118C${X(-56)} 140 ${X(-62)} 156 ${X(-62)} 172C${X(-60)} 188 ${X(-54)} 196 ${X(-44)} 200`, skin, 15 * Math.sqrt(w), up);
  line(`M${X(42)} 118C${X(60)} 140 ${X(66)} 156 ${X(62)} 168C${X(56)} 184 ${X(46)} 194 ${X(36)} 200`, low, 15 * Math.sqrt(w), up);
  // 몸통
  const torso = `M${X(-13)} 96C${X(-30)} 99 ${X(-46)} 102 ${X(-50)} 118L${X(-61)} 146L${X(-43)} 156L${X(-37)} 142C${X(-35)} 172 ${X(-36)} 196 ${X(-36)} 216Q${X(0)} 224 ${X(36)} 216C${X(36)} 196 ${X(35)} 172 ${X(37)} 142L${X(43)} 156L${X(61)} 146L${X(50)} 118C${X(46)} 102 ${X(30)} 99 ${X(13)} 96L${X(0)} 112Z`;
  path(`M${X(-15)} 92L${X(0)} 115L${X(15)} 92Z`, low, up);
  const f = cloth(up, torso, kit, [X(-40), 96, 80 * w, 124], `crf${id}`);
  path(`M${X(14)} 96C${X(24)} 130 ${X(24)} 180 ${X(16)} 224L${X(64)} 224L${X(64)} 96Z`, PAINT.ink, f, { opacity: 0.16 });
  line(`M${X(-13)} 96L${X(0)} 113L${X(13)} 96`, c2, 4, up);
  line(`M${X(-61)} 146L${X(-43)} 156 M${X(61)} 146L${X(43)} 156`, c2, 3.4, up);
  // 공
  const bx = X(-50) - 4;
  s('circle', { cx: bx, cy: 196, r: 21, fill: PAINT.white, stroke: PAINT.ink, 'stroke-width': 1.6 }, up);
  path(`M${bx} 187L${bx + 8} 193L${bx + 5} 202H${bx - 5}L${bx - 8} 193Z M${bx - 20} 190L${bx - 14} 184L${bx - 12} 178L${bx - 17} 183Z M${bx + 20} 190L${bx + 14} 184L${bx + 12} 178L${bx + 17} 183Z M${bx - 12} 212L${bx - 6} 210H${bx + 6}L${bx + 12} 212L${bx} 217Z`, PAINT.short, up);
  line(`M${X(-44)} 184C${X(-40)} 190 ${X(-40)} 200 ${X(-46)} 206`, skin, 11, up);
  // 머리 (흉상의 머리를 그대로 줄여 쓴다: 정수리 24 → top)
  const hs = 0.51;
  const hg = s('g', { transform: `translate(${104 - 100 * hs} ${top - 24 * hs}) scale(${hs})` }, null);
  path(`M${100 - 16 * (0.6 + w * 0.4)} 112L${100 - 19} 158Q100 170 119 158L${100 + 16 * (0.6 + w * 0.4)} 112Z`, low, hg);
  drawHead(hg, look, id + 'f');
  g.appendChild(hg);
  return svg;
}

// ── 경기의 그 몸 ──────────────────────────────────────────────────────────────────
/** 사진을 그려 낸 그림의 자리에 앉힌다 (온몸은 키 180 의 사진 한 장을 키에 맞춰 늘인다) */
function seat(svg, shot, h) {
  const old = svg.querySelector('.cr-art-body');
  if (old) old.remove(); else svg.textContent = '';
  const [x, y, w, high] = shot.box;
  s('image', { class: 'cr-art-body cr-art-shot', href: shot.href, x, y, width: w, height: high, transform: old ? `translate(104 400) scale(${h / 180}) translate(-104 -400)` : null }, svg);
}
function live(ui, svg, p, club, what, build, prev) {
  const P = ui && ui.ctx && ui.ctx.portraits;
  if (!P || !P.still || !p.look) return svg;
  const h = p.h || Math.round((p.height || 1.8) * 100);
  const def = p.ext ? p : { id: 'me', kind: 'custom', ext: {}, look: p.look, build, height: h / 100, role: p.role || 'FW', no: p.no, name: p.name, nameEn: p.nameEn, club: club ? club.id : '' };
  const now = P.stillNow(def, what);
  if (now) { seat(svg, now, h); return svg; }
  const was = prev && prev.querySelector('.cr-art-shot');                // 고르는 동안에는 앞의 사진을 새 사진이 될 때까지 둔다 (그린 그림과 번갈아 깜박이지 않게)
  if (was) seat(svg, { href: was.getAttribute('href'), box: ['x', 'y', 'width', 'height'].map((k) => was.getAttribute(k)) }, h);
  const wait = () => svg.classList.remove('cr-art-wait');
  svg.classList.add('cr-art-wait');                                     // 사진이 오기 전에는 비워 둔다: 납작한 그림이 먼저 비쳤다 바뀌지 않게. 사진이 끝내 없으면 그림을 보인다
  setTimeout(wait, 2500);
  P.still(def, what, () => svg.isConnected).then((shot) => { if (shot) seat(svg, shot, h); wait(); }, wait);
  return svg;
}
const buildFor = (p) => p.build || buildOf(p.h, p.w);
/** 선수의 흉상: 경기의 그 몸으로. p = { look, h, w, role, no, name, nameEn } 또는 PlayerDef, club = 구단 | null, prev = 앞에 있던 흉상 */
export function face(ui, p, club, { prev = null } = {}) { const b = buildFor(p); return live(ui, bust(p.look, kitOf(club), { build: b }), p, club, 'bust', b, prev); }
/** 선수의 온몸. opts = { ruler, prev: 앞에 있던 그림 } */
export function person(ui, p, club, { ruler = true, prev = null } = {}) { const b = buildFor(p); return live(ui, figure(p.look, kitOf(club), { h: p.h, build: b, ruler }), p, club, 'body', b, prev); }

// ── 서명: 한 획으로 긋는 낱자 (한글 자모 24 + 겹낱자). 칸 0 … 10 ─────────────────────────────────────
const C = {
  ㄱ: 'M1 2H9Q8 6 5 10', ㄴ: 'M2 1Q1 6 2 8Q5 9 9 7', ㄷ: 'M9 2H2Q1 5 2 8Q5 9 9 8', ㄹ: 'M1 1.500H8Q8 4 7 4.500H2Q1 7 2 8.500Q5 9 9 8', ㅁ: 'M2 2H8Q9 5 8 8.500H2Q1 5 2 2', ㅂ: 'M2 1V8.500H8V1M2 5H8',
  ㅅ: 'M5 1Q4 6 1 9M5 4Q6 7 9 9', ㅇ: 'M5 1.500C1 1.5 1 8.5 5 8.500C9 8.5 9 1.5 5 1.5', ㅈ: 'M1 2H9Q6 5 1 9M5 5Q7 7 9 9', ㅊ: 'M4 0H6M1 3H9Q6 5 1 9.500M5 6Q7 8 9 9.5', ㅋ: 'M1 2H9Q8 6 5 10M2 5.500H7.5', ㅌ: 'M9 1.500H2V8.500Q5 9 9 8.500M2 5H8', ㅍ: 'M1 2H9M3.5 2V8M6.5 2V8M1 8.500H9', ㅎ: 'M4 0H6M1 2.500H9M5 4.500C2 4.5 2 9.5 5 9.500C8 9.5 8 4.5 5 4.5',
};
const V = {
  ㅏ: 'M4 0V10M4 5H8', ㅑ: 'M4 0V10M4 3.500H8M4 6.500H8', ㅓ: 'M6 0V10M1 5H6', ㅕ: 'M6 0V10M1 3.500H6M1 6.500H6', ㅣ: 'M5 0V10', ㅐ: 'M2 0V10M2 5H6M7 0V10', ㅔ: 'M5 0V10M0 5H5M8 0V10', ㅒ: 'M2 0V10M2 3.500H6M2 6.500H6M7 0V10', ㅖ: 'M5 0V10M0 3.500H5M0 6.500H5M8 0V10',
  ㅗ: 'M5 1V7M0 7.500H10', ㅛ: 'M3 1V7M7 1V7M0 7.500H10', ㅜ: 'M0 3H10M5 3V10', ㅠ: 'M0 3H10M3 3V9M7 3V9', ㅡ: 'M0 5Q5 4 10 5',
};
const LEAD = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';
const VOW = 'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ';
const TAIL = ['', 'ㄱ', 'ㄲ', 'ㄳ', 'ㄴ', 'ㄵ', 'ㄶ', 'ㄷ', 'ㄹ', 'ㄺ', 'ㄻ', 'ㄼ', 'ㄽ', 'ㄾ', 'ㄿ', 'ㅀ', 'ㅁ', 'ㅂ', 'ㅄ', 'ㅅ', 'ㅆ', 'ㅇ', 'ㅈ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ'];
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
 * 경기 쪽(로딩 화면 · HUD)이 구단의 문장과 일반 선수의 얼굴을 그리는 이음매. career.js 가 ui.clubArt 로 건다 (docs/career/HOOKUP.md U절).
 * HUD 의 얼굴 칸은 캔버스라 SVG 를 바로 그리지 못한다: 킥오프 때 열 사람의 흉상을 그림으로 구워 두고(warm) 칸에 옮겨 그린다(paint).
 */
const faces = new Map();                           // 선수 id → 구운 흉상
export const clubArt = Object.freeze({
  /** 구단 id → 문장을 부모의 맨 앞에 단다. 구단이 아니면 거짓. cls = 크기를 정하는 클래스 (로딩의 작은 문장, VS 의 큰 문장 cr-vsbig-crest) */
  crest(id, parent, cls = 'cr-load-crest') {
    const c = getClub(id);
    if (c) parent.prepend(crest(c, cls));
    return !!c;
  },
  /** 경기 설정의 열 사람. 앞 경기의 것은 버린다 → Promise (실패한 얼굴은 빠질 뿐이다) */
  warm(config) {
    faces.clear();
    const jobs = [];
    for (const side of [config.home, config.away]) {
      const kit = kitOf(getClub(side.id));
      for (const def of side.lineup) {
        if (!def.look) continue;
        const svg = bust(def.look, kit, { build: def.build });
        svg.setAttribute('width', '240');
        svg.setAttribute('height', '264');
        const im = new Image();
        im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(svg));
        jobs.push(im.decode().then(() => faces.set(def.id, im), () => {}));
      }
    }
    return Promise.all(jobs);
  },
  /** 정의의 얼굴을 캔버스에 그린다 (팀 색 바탕 + 흉상 + 테). 구워 둔 것이 없으면 아무것도 하지 않는다 */
  paint(canvas, def, team) {
    const im = def && faces.get(def.id);
    const g = im && canvas.getContext('2d');
    if (!g) return;
    const { width: W, height: H } = canvas;
    const c = (team && team.colors) || {};
    const c1 = c.primary || PAINT.ghost;
    g.fillStyle = mix(c1, luma(c1) > 0.6 ? PAINT.ink : PAINT.white, 0.35);     // 옷과 바탕이 같은 색이 되지 않게
    g.fillRect(0, 0, W, H);
    g.drawImage(im, W * -0.05, H * 0.02, W * 1.1, W * 1.21);
    g.strokeStyle = c1;
    g.lineWidth = Math.max(2, W * 0.05);
    g.strokeRect(g.lineWidth / 2, g.lineWidth / 2, W - g.lineWidth, H - g.lineWidth);
  },
});
