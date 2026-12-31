// src/gfx/chars/generic_paint.js — 일반 선수의 질감 한 장을 캔버스에 그린다 (docs/CAREER_SPEC.md 8.1 · 8.4). 담당 gfx-chars.
//# allFunctionsCalledOnLoad
//   paintGeneric(g, uv, o)   g = 512×256 캔버스의 2D, uv = assets/chars/generic_uv.json (칸 · 글자 자리 · 눈코입 자리)
//   o = { look: normLook(…), kit: { primary, secondary, pattern 0–3, crest }, gk, number, name }
// 피부 · 머리 · 축구화 색과 구단 문장의 무늬는 도전 모드 화면(src/ui/career_art.js)이 쓰는 표 그대로다 — 화면의 그림과 경기의 몸이 같은 사람으로 보인다.
// 같은 값이면 언제나 같은 그림이다: 무작위도 시각도 쓰지 않는다. 얼굴 열은 피부 톤과 무관하게 고른다.
// 옷 주름과 턱 밑의 큰 그늘은 몸의 꼭짓점 색에 구워져 있다. 여기서는 색 · 선 · 옅은 붓 자국만 얹는다.

import { LOOK_PICK, NO_BAND } from '../../data/playerdef.js';
import { SKIN, HAIR, TINT, BOOTS, PAINT, CREST_ICONS, CREST_SHAPES } from '../../data/career/look_paint.js';

/** 등 번호와 이름의 글꼴 (경기 화면과 같은 제목 글꼴). 캔버스는 받지 않은 웹 글꼴로 그리지 못하므로 generic.js 가 먼저 받는다 */
export const SHIRT_FONT = '"HK Title", "Noto Sans KR", "Arial Black", sans-serif';


/**
 * 얼굴 열. 앞의 여섯은 순서도 값도 고치지 않는다: 있는 선수의 얼굴이 바뀐다. 그림: brow [두께, 바깥 끝이 올라간 만큼(음수 = 처진다), 아래로 내린 만큼], eye [반 너비, 반 높이, 바깥 끝이 올라간 만큼, 두 눈이 벌어진 px],
 * nose [너비 배율, 길어지는 m, 앞으로 나온 m], mouth [반 너비, 웃음(음수 = 다문 입), 아랫입술 두께].
 * 도형(generic.js 가 머리 꼭짓점에 쓴다): nose, cheek · jaw = 너비 배율에 더하는 값, chin = 턱이 길어지는 m.  차례와 성격은 career_art.js 의 FACES 와 같다.
 * 표정은 웃는 얼굴 다섯(0 · 3 · 5 · 6 · 9), 담담한 얼굴 넷(1 · 2 · 7 · 8), 벼르는 얼굴 하나(4)
 */
export const FACES = Object.freeze([
  { brow: [4.6, -2.0, -0.6], eye: [11, 5.6, -0.3, 0], nose: [1, 0, 0], mouth: [16.4, 3.2, 5.6], cheek: 0.01, jaw: 0.01, chin: 0 },                    // 순한
  { brow: [8.0, 0.4, 2.0], eye: [9.8, 4.7, -0.2, 0.8], nose: [1.34, 0.001, 0.001], mouth: [20, 0.3, 6.4], cheek: 0.05, jaw: 0.16, chin: 0.003 },      // 듬직한
  { brow: [3.2, -0.8, -2.0], eye: [11.4, 4.6, 1.6, -1.2], nose: [0.82, 0.005, 0.002], mouth: [13.4, 0.7, 4.2], cheek: -0.09, jaw: -0.13, chin: 0.013 },   // 갸름한
  { brow: [3.8, -3.6, -4.2], eye: [12.4, 7.4, -0.8, 1.6], nose: [0.86, -0.005, -0.002], mouth: [14.6, 4.6, 5.4], cheek: 0.07, jaw: -0.05, chin: -0.013 },  // 앳된
  { brow: [6.0, 5.4, 2.4], eye: [11.8, 4.4, 2.6, -1.4], nose: [1.04, 0.004, 0.003], mouth: [15.8, -0.9, 4.0], cheek: 0.02, jaw: -0.08, chin: 0.007 },     // 날카로운
  { brow: [5.6, -0.8, -1.4], eye: [11.6, 6.0, 0.4, 0.6], nose: [1.24, 0, 0], mouth: [21, 4.6, 7.0], cheek: 0.06, jaw: 0.09, chin: -0.003 },            // 시원한
  { brow: [5.2, -1.4, -1.0], eye: [11.6, 6.6, -0.4, 1.0], nose: [1.12, -0.003, 0], mouth: [17.6, 3.8, 6.2], cheek: 0.09, jaw: 0.10, chin: -0.010 },       // 둥근
  { brow: [5.0, -0.6, 0.6], eye: [10.6, 4.9, 0.6, -0.6], nose: [0.96, 0.007, 0.002], mouth: [15.2, 1.2, 4.8], cheek: -0.05, jaw: -0.04, chin: 0.016 },    // 긴
  { brow: [7.0, 1.6, 1.6], eye: [10.4, 4.9, 0.6, 0.2], nose: [1.16, 0.002, 0.003], mouth: [18.6, -0.2, 5.0], cheek: 0, jaw: 0.18, chin: 0.006 },          // 각진
  { brow: [6.2, -2.6, -1.8], eye: [10.8, 5.2, -1.2, 0.4], nose: [1.28, -0.002, 0.001], mouth: [20.4, 5.2, 6.6], cheek: 0.08, jaw: 0.02, chin: -0.006 },   // 순박한
]);

/** 얼굴의 작은 표시. 선수 id 로 고르고 피부 톤과는 상관이 없다 */
export const MARKS = Object.freeze({ none: 0, freckles: 1, mole: 2, eyeBags: 3, scar: 4, dimple: 5 });
/** 선수 정의 → 표시. 내가 만든 선수에게는 고르지 않은 것을 얹지 않는다. 새 표의 사람(career/gen.js 의 dress)은 칸이 아니라 그 사람의 것이다 */
export function markOf(def) {
  if (!def || !def.id || def.kind === 'custom') return 0;
  let h = 2166136261;
  for (const c of String(def.id) + (def.look && def.look.flip !== undefined ? def.nameEn : '')) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  h = (h ^ (h >>> 13)) >>> 0;
  return [0, 1, 0, 2, 3, 0, 4, 5, 0, 2, 3, 5][h % 12];
}

/** 꾸밈 acc (8.6). 지금 만들기 화면은 0 만 준다. 1 머리띠 · 2 손목 밴드 · 3 긴 소매. 모르는 값은 0 으로 본다 */
export const ACC = Object.freeze({ headband: 1, wristband: 2, longSleeve: 3 });
const STUBBLE = 3, LONG = 1, SHORT = 2;                          // beard 3 · sock 1 · 2

const int = (v, d, lo, hi) => { const n = Math.round(Number(v)); return Number.isFinite(n) && n >= lo && n <= hi ? n : d; };
const LOPSIDED = [0, 4, 5, 6, 7, 10, 11, 13, 14, 20, 21, 22, 23];                       // 좌우가 다른 머리 모양: 이것만 뒤집을 뜻이 있다
/** 외형 값 → 표에 있는 값만 남긴 사본. 빠진 칸 · 범위 밖은 기본값. brow 눈썹 · sock 양말 · tint 염색(0 = 머리 색 그대로) · flip 머리 모양을 거울로 (GROW_SPEC 6.8 · 6.10) */
export function normLook(look) {
  const l = look || {};
  const acc = int(l.acc, 0, 0, 3), hair = int(l.hair, 0, 0, LOOK_PICK.hair - 1);
  return {
    skin: int(l.skin, 2, 1, SKIN.length - 1), hair, hairCol: int(l.hairCol, 0, 0, HAIR.length - 1),
    face: int(l.face, 0, 0, LOOK_PICK.face - 1), beard: int(l.beard, 0, 0, LOOK_PICK.beard - 1), boots: int(l.boots, 0, 0, BOOTS.length - 1),
    acc: acc === ACC.headband && NO_BAND.includes(hair) ? 0 : acc,
    brow: int(l.brow, 0, 0, 2), sock: int(l.sock, 0, 0, 2), tint: int(l.tint, 0, 0, TINT.length - 1), flip: LOPSIDED.includes(hair) ? int(l.flip, 0, 0, 1) : 0,
  };
}

// ── 색 ───────────────────────────────────────────────────────────────────────
/** 경기의 밝은 해와 톤 매핑이 밝은 살을 잿빛으로 날린다. 질감에서는 표의 색보다 붉고 짙게 두어 옆에 선 영웅의 살과 어울리게 한다 */
const skinOf = (n) => mix(SKIN[n], ['', '#c2683c', '#c2683c', '#c2683c', '#a85c34', '#9c5a36'][n], [0, 0.26, 0.34, 0.3, 0.18, 0.22][n]);
/** 살빛 · 본디 머리색 · 염색을 얹은 머리색: 두상(men.js)도 같은 색을 쓴다 */
export const tones = (look, man) => ({ skin: skinOf(look.skin), own: (man && man.root) || HAIR[man && man.own !== null ? man.own : look.hairCol], hair: TINT[look.tint] || (man && man.top) || HAIR[look.hairCol], tint: look.tint > 0 });
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const hex = (c) => '#' + c.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
export const mix = (a, b, t) => { const p = rgb(a), q = rgb(b); return hex(p.map((v, i) => v + (q[i] - v) * t)); };
export const luma = (h) => { const c = rgb(h); return (0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]) / 255; };
export const far = (a, b) => { const p = rgb(a), q = rgb(b); return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); };
const fullHex = (c, d) => { const s = String(c || ''); return /^#[0-9a-f]{6}$/i.test(s) ? s : /^#[0-9a-f]{3}$/i.test(s) ? '#' + [...s.slice(1)].map((x) => x + x).join('') : d; };
const BLACK = '#000000', WHITE = PAINT.white;
/** 정수 → 0…1 (붓 자국을 흩는 데 쓴다. 늘 같은 값) */
const grain = (i) => { const x = Math.imul(i ^ (i >>> 15), 0x2C1B3C6D) >>> 0; return ((x ^ (x >>> 12)) >>> 0) % 1000 / 1000; };

/** 천의 색: 흰 천은 #E6E7EA 까지, 밝은 색은 밝기에 따라 그만큼씩 낮춘다. 한낮의 해가 닿아도 천이 하얗게 타거나 빛이 번지지 않는다 */
const cloth = (c) => { const x = Math.max(0, Math.min(1, (luma(c) - 0.55) / 0.4)), t = x * x * (3 - 2 * x), p = rgb(c); return hex([0.902, 0.906, 0.918].map((k, i) => p[i] * (1 - (1 - k) * t))); };

/** 옷 한 벌의 색. 골키퍼는 무늬가 없다: kit.keeper(data/index.js 가 고른 골키퍼 색)가 있으면 그 색의 한 벌, 없으면 윗옷과 바지를 맞바꾼다(placeholder.js kitColors 와 같다). trim = 옷 위에서 보이는 둘째 색, ink = 번호 색 */
export function kitPaint(kit, gk) {
  const k = kit || {};
  const r1 = fullHex(k.primary, '#3A6FD8'), r2 = fullHex(k.secondary, '#F2F2F2'), c1 = cloth(r1), c2 = cloth(r2);
  const o0 = gk ? fullHex(k.keeper, null) : null, own = o0 && cloth(o0);
  const P = own || (gk ? c2 : c1), S = own ? keeperShorts(own) : gk ? c1 : c2;
  const pattern = gk ? 0 : int(k.pattern, 0, 0, 3);
  const trim = far(P, S) > 60 ? S : (luma(P) > 0.5 ? mix(P, BLACK, 0.45) : mix(P, WHITE, 0.6));
  const ink = !own && Math.abs(luma(S) - luma(P)) > 0.32 ? S : (luma(P) > 0.55 ? PAINT.ink : WHITE);
  return { P, S, trim, ink, pattern, crest: k.crest || null, c1: r1, c2: r2 };
}

/** 골키퍼 윗옷에 맞는 바지: 같은 색을 어둡게, 검은 옷이면 밝은 회색 */
export const keeperShorts = (c) => (luma(c) < 0.22 ? mix(c, WHITE, 0.55) : mix(c, '#141824', 0.62));

// 같은 옷의 바탕(천 · 무늬 · 주름, 글자와 살 없이)은 한 번만 칠해 두고 얹는다: 한 경기의 몸 열이 옷 네 벌을 나눠 입는다
const CLOTH = new Map(), CLOTHS = 6; let clothTimer = 0;
function clothOf(key, w, h, scale, paint) {
  let c = CLOTH.get(key);
  if (!c) {
    c = document.createElement('canvas'); c.width = w * scale; c.height = h * scale; const q = c.getContext('2d'); q.scale(scale, scale); paint(q);
    CLOTH.set(key, c); if (CLOTH.size > CLOTHS) CLOTH.delete(CLOTH.keys().next().value);
    clearTimeout(clothTimer); clothTimer = setTimeout(() => CLOTH.clear(), 8000);
  }
  return c;
}

export function paintGeneric(g, uv, o) {
  const L = uv.landmarks, look = o.look, K = kitPaint(o.kit, o.gk);
  const R = (k) => (Array.isArray(k) ? k : uv.regions[k].rect);
  const fill = (k, c) => { if (gone.includes(k)) return; g.fillStyle = c; g.fillRect(...R(k)); };
  const grad = (k, stops) => { if (gone.includes(k)) return; const [x, y, w, h] = R(k), l = g.createLinearGradient(0, y, 0, y + h); for (const [t, c] of stops) l.addColorStop(t, c); g.fillStyle = l; g.fillRect(x, y, w, h); };
  const gone = o.man ? ['face', 'ear', 'neck', 'scalp', 'hair', 'lock', 'beard'] : [];       // 새 두상(men.js)을 쓰는 몸: 옛 머리의 칸은 칠하지 않는다
  const clip = (k, fn) => { if (gone.includes(k)) return; g.save(); g.beginPath(); g.rect(...R(k)); g.clip(); fn(...R(k)); g.restore(); };
  /** 가장자리가 스며드는 타원 붓 자국 (rot = 라디안) */
  const soft = (x, y, rx, ry, c, a, rot = 0) => {
    g.save(); g.translate(x, y); if (rot) g.rotate(rot); g.scale(rx, ry);
    const l = g.createRadialGradient(0, 0, 0, 0, 0, 1), p = rgb(c).join(',');
    l.addColorStop(0, `rgba(${p},${a})`); l.addColorStop(0.55, `rgba(${p},${a * 0.5})`); l.addColorStop(1, `rgba(${p},0)`);
    g.fillStyle = l; g.fillRect(-1, -1, 2, 2); g.restore();
  };
  const stroke = (c, w, a, fn) => { g.save(); g.globalAlpha = a; g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); fn(g); g.stroke(); g.restore(); };
  const shape = (c, a, fn) => { g.save(); g.globalAlpha = a; g.fillStyle = c; g.beginPath(); fn(g); g.closePath(); g.fill(); g.restore(); };

  const own = HAIR[look.hairCol], hair = TINT[look.tint] || own, deepSkin = look.skin >= 4;
  const skin = skinOf(look.skin);
  const beardCol = mix(own, luma(own) < 0.25 ? '#8a6a56' : skin, 0.27);                      // 수염은 머리보다 한 단 밝다. 수염과 눈썹은 염색하지 않는다
  const sh = mix(skin, deepSkin ? '#33130c' : '#8a3a22', look.skin === 5 ? 0.33 : deepSkin ? 0.40 : 0.34);        // 그늘
  const dp = mix(skin, deepSkin ? '#1c0705' : '#2a0c08', deepSkin ? 0.80 : 0.66);           // 가장 짙은 선
  const warm = mix(skin, deepSkin ? '#c24a30' : '#d2452f', deepSkin ? 0.30 : 0.34);         // 볼 · 코끝 · 귀 · 무릎
  const hi = mix(skin, deepSkin ? '#ffcf9c' : '#fff0d8', look.skin === 5 ? 0.42 : deepSkin ? 0.36 : 0.34);           // 빛을 받는 면. 짙은 살은 붉은 금빛으로 밝혀야 멀리서도 생김새가 읽힌다
  const stubbled = [1, 3, 10, 11].includes(look.hair);                                       // 옆이나 온 머리를 민 조각: 머리 바탕이 까슬한 두피다
  // 꾸밈 (gear.js): 제 차례에 층의 이름으로 부른다. o.gear = null | (층, 값들) → 그 층을 대신 칠했는가
  const tools = { man: !!o.man, skin, sh, hi, soft, long: o.gk || look.acc === ACC.longSleeve, gk: o.gk }, put = (layer, x) => !!o.gear && o.gear(layer, x ? { ...tools, ...x } : tools, K);
  const armL = o.armL || null, side = armL ? ['arm', armL] : ['arm'];                  // 왼팔을 따로 칠하면 팔의 자리가 둘이다
  g.clearRect(0, 0, uv.size[0], uv.size[1]);
  fill('spare', '#808080');
  for (const k of ['face', 'scalp', 'neck', 'ear', 'arm', 'hand', 'leg']) fill(k, skin);

  // ── 얼굴 ──
  const F = FACES[look.face];
  clip('face', (X, Y, W, H) => {
    const cx = X + W / 2, ey = L.eye_left[1], my = L.mouth[1], ny = L.nose_tip[1], hy = L.hairline[1];
    // 큰 면: 이마 · 콧등 · 광대는 밝게, 관자놀이 · 눈구멍 · 볼 밑은 짙게
    const lift = deepSkin ? 1.55 : 1;                                    // 짙은 살은 밝은 면을 더 밝혀 생김새를 세운다
    soft(cx, hy + 30, 44, 26, hi, 0.55 * lift);
    for (const s of [-1, 1]) {
      soft(cx + s * 62, ey + 6, 18, 60, sh, 0.55);
      soft(cx + s * 38, ny + 21, 20, 13, sh, 0.34, s * -0.5);
      soft(cx + s * 34, ey + 19, 18, 9, hi, 0.5 * lift, s * -0.25);
      if (deepSkin) { soft(cx + s * 27, ey - 23, 18, 7, hi, 0.4); soft(cx + s * 17, my + 12, 12, 8, hi, 0.3); }
      soft(cx + s * 32, ny - 1, 18, 12, warm, 0.5);
      soft(cx + s * 25, ey - 4, 19, 11, sh, 0.62);
      soft(cx + s * 11, ey - 1, 7, 12, sh, 0.45);
    }
    // 턱 밑: 턱선을 따라 목의 그늘과 같은 짙기로 내려간다. 질감에서 턱선은 가운데가 낮고 귀 쪽이 높다
    for (const s of [-1, 1]) for (const [dx, y0, a] of [[6, 146, 0.5], [18, 145, 0.5], [31, 141, 0.5], [44, 137, 0.42], [57, 136, 0.42], [67, 135, 0.4]]) soft(cx + s * dx, Y + y0, 13, 9, sh, a);
    // 코: 한쪽 그늘과 코끝의 빛
    const nw = F.nose[0], side = deepSkin ? mix(sh, '#7a2c1c', 0.45) : sh;
    soft(cx - 1, ny - 16, 4.4 + 0.8 * nw, 26, hi, 0.62 * (deepSkin ? 1.4 : 1));
    soft(cx + 7 + nw, ny - 10, 5, 22, side, 0.46);
    soft(cx, ny + 1, 10 * nw, 9, warm, 0.45);
    soft(cx - 1.5, ny - 2, 4.6 * Math.sqrt(nw), 4.2, hi, 0.9);
    for (const s of [-1, 1]) {
      const n = s > 0 ? L.nostril_left : L.nostril_right, nx = cx + (n[0] - cx) * nw;
      soft(cx + s * 11.5 * nw, ny + 3, 4.2, 6.5, side, 0.78);
      soft(nx, n[1], 3.9, 2.4, dp, 0.95);
    }
    soft(cx, ny + 11.5, 9 * nw, 3.4, sh, 0.7);
    if (deepSkin) soft(cx, my - 10, 9, 4, hi, 0.45);
    // 면도 자국: 굵은 얼굴과 날카로운 얼굴에만 옅게
    if (!look.beard && (look.face === 1 || look.face === 4)) soft(cx, my + 10, 50, 26, mix(own, skin, 0.35), 0.16);
    if (o.mark === MARKS.eyeBags) for (const s of [-1, 1]) { soft(cx + s * 25, ey + 12, 13, 5, mix(sh, '#6a3a4a', 0.3), 0.62, s * 0.12); stroke(dp, 1, 0.3, (q) => { q.moveTo(cx + s * 16, ey + 13.5); q.quadraticCurveTo(cx + s * 25, ey + 18, cx + s * 36, ey + 13); }); }
    if (o.mark === MARKS.freckles) for (let i = 0; i < 26; i++) { const s = i % 2 ? 1 : -1, a = grain(i * 11 + 3), b = grain(i * 23 + 9); g.globalAlpha = 0.36 + 0.3 * grain(i * 5); g.fillStyle = mix(skin, deepSkin ? '#2a0f08' : '#8a4422', 0.62); g.beginPath(); g.arc(cx + s * (5 + a * 38), ey + 17 + b * 16 + a * 3, 0.9 + 0.5 * a, 0, 7); g.fill(); }
    g.globalAlpha = 1;

    // 수염 밑의 살: 입술보다 먼저 깐다 — 수염 조각의 안쪽 끝이 살로 스미고, 입술은 그 위에 둥글게 남는다
    if (look.beard === STUBBLE) {                                        // 까칠한 수염: 조각 없이 칠로만. 턱선과 입가에 옅은 바탕과 짧은 털
      const bc = mix(own, skin, luma(own) > 0.5 ? 0.2 : 0.42);
      for (const s of [-1, 1]) { soft(cx + s * 52, my - 8, 15, 34, bc, 0.6, s * 0.3); soft(cx + s * 30, my + 14, 30, 22, bc, 0.66); soft(cx + s * 10, my - 10, 18, 7, bc, 0.62, s * 0.2); }
      soft(cx, my + 24, 34, 16, bc, 0.66);
      for (let i = 0; i < 260; i++) {
        const a = (grain(i * 19 + 7) - 0.5) * 2, b = grain(i * 37 + 1), x = a * 60, y = -13 + b * 47;
        if (Math.abs(x) < 24 && y > -6 && y < 13 || y < 0 && Math.abs(x) > 24 && Math.abs(x) < 42) continue;                // 입술과 볼은 비운다
        g.globalAlpha = 0.3 + 0.25 * grain(i * 5); g.fillStyle = mix(own, skin, luma(own) > 0.5 ? 0 : 0.12); g.fillRect(cx + x, my + y, 1.1, 1.7);
      }
      g.globalAlpha = 1;
    } else if (look.beard) {
      const bc = mix(beardCol, skin, look.beard === 1 ? 0.16 : 0.1);
      if (look.beard === 1) {
        for (const s of [-1, 1]) { soft(cx + s * 41, my - 15, 32, 11, bc, 0.72, s * -0.5); soft(cx + s * 46, my - 6, 15, 38, bc, 0.9, s * 0.3); soft(cx + s * 30, my + 4, 20, 26, bc, 0.95); soft(cx + s * 24, my + 20, 28, 18, bc, 1); }
        soft(cx, my + 24, 34, 17, bc, 1); soft(cx, my + 6, 36, 25, bc, 0.9);
        for (let i = 0; i < 130; i++) { const a = grain(i * 19 + 7), b = grain(i * 37 + 1); g.globalAlpha = 0.22; g.fillStyle = b > 0.45 ? mix(own, skin, 0.15) : mix(skin, own, 0.25); g.fillRect(cx + (a - 0.5) * 108, my - 16 + b * 50, 1, 2.2); }
        g.globalAlpha = 1;
      }
      for (const s of [-1, 1]) soft(cx + s * 9, my - 10, 17, 6.4, bc, 1, s * 0.2);
    }

    // 눈
    const iris = look.hairCol === 3 || look.hairCol === 4 ? '#6b4526' : '#35200f';
    const lash = mix(luma(own) > 0.45 ? '#3a2416' : own, '#120807', 0.7);
    for (const s of [-1, 1]) {
      const [ex, y0] = s > 0 ? L.eye_left : L.eye_right, [w0, h, up, wide] = F.eye, w = w0 * (deepSkin ? 0.95 : 1);
      g.save(); g.translate(ex + s * wide, y0); g.scale(s, 1);           // 여기서부터 +x = 바깥
      const top = (q) => { q.moveTo(-w, 1.6); q.bezierCurveTo(-w * 0.55, -h * 1.05, w * 0.35, -h * 1.5, w, -up - 0.4); };
      const lid = (q) => { top(q); q.bezierCurveTo(w * 0.55, h * 0.95, -w * 0.45, h * 1.15, -w, 1.6); };
      g.save(); g.beginPath(); lid(g); g.clip();
      g.fillStyle = ['', '#efe5da', '#ede1d4', '#e6d8c9', '#d9c6b4', '#cdb9a6'][look.skin]; g.fillRect(-w - 2, -h * 2, 2 * w + 4, h * 4);     // 흰자는 살빛을 따라 가라앉힌다
      soft(-w, 0.6, 4, 4, '#a4584a', 0.5); soft(w, 0, 5, 5, sh, 0.5);
      const r = Math.min(5.1, h * 0.93);
      g.fillStyle = mix(iris, BLACK, 0.45); g.beginPath(); g.arc(-0.3, -0.5, r, 0, 7); g.fill();
      g.fillStyle = iris; g.beginPath(); g.arc(-0.3, -0.2, r * 0.8, 0, 7); g.fill();
      g.fillStyle = mix(iris, '#ffc27a', 0.38); g.beginPath(); g.ellipse(-0.3, r * 0.42, r * 0.55, r * 0.34, 0, 0, 7); g.fill();
      g.fillStyle = '#080504'; g.beginPath(); g.arc(-0.3, -0.5, r * 0.45, 0, 7); g.fill();
      g.fillStyle = 'rgba(40,18,12,.42)'; g.fillRect(-w - 2, -h * 1.6, 2 * w + 4, h * 0.95);      // 윗눈꺼풀의 그늘
      g.restore();
      g.fillStyle = deepSkin ? '#f2e6da' : '#ffffff'; g.beginPath(); g.arc(s * -1.9 - 0.3, -2.1, deepSkin ? 1.15 : 1.35, 0, 7); g.fill();   // 두 눈의 빛은 같은 쪽
      stroke(dp, 1.1, deepSkin ? 0.5 : 0.42, (q) => { q.moveTo(-w * 0.8, -h * 0.75); q.quadraticCurveTo(0, -h * 1.95, w * 1.02, -h * 0.72 - up); });   // 쌍꺼풀
      stroke(dp, 1, 0.4, (q) => { q.moveTo(-w * 0.55, h * 0.95); q.quadraticCurveTo(w * 0.25, h * 1.3, w * 0.95, h * 0.25); });
      stroke(lash, 2.3, 1, top);
      stroke(lash, 1.6, 0.9, (q) => { q.moveTo(w * 0.72, -h * 0.5 - up * 0.7); q.lineTo(w + 1.6, -up - 1.5); });
      g.restore();
      // 눈썹: 안쪽이 굵고 바깥으로 가늘어진다. 가는 결 몇 가닥
      const [b1, bs, by] = F.brow, bt = look.brow === 1 ? b1 * 1.25 + 2.2 : look.brow === 2 ? b1 * 0.45 + 0.7 : b1, [bx, b0] = s > 0 ? L.brow_left : L.brow_right;
      const col = luma(own) > 0.5 ? mix(own, '#4a2f1a', 0.5) : mix(own, '#120a08', deepSkin ? 0.6 : 0.25);
      if (deepSkin) soft(bx + s * F.eye[3], b0 + by - 7, 17, 5, hi, 0.5);
      g.save(); g.translate(bx + s * F.eye[3], b0 + by); g.scale(s, 1);
      const yi = bs * 0.45, yo = -bs * 0.75;                             // 안쪽 끝 · 바깥 끝의 높이
      shape(col, 0.93, (q) => {
        q.moveTo(-12.6, yi + 0.4); q.quadraticCurveTo(-11.8, yi - bt * 0.45, -8, yi - bt * 0.55);
        q.quadraticCurveTo(3, (yi + yo) / 2 - bt * 0.95 - 1.2, 13.4, yo + 1.4);
        q.quadraticCurveTo(4, (yi + yo) / 2 + bt * 0.1, -7, yi + bt * 0.5); q.quadraticCurveTo(-12, yi + bt * 0.55, -12.6, yi + 0.4);
      });
      for (let i = 0; i < 6; i++) { const x = -10.5 + i * 2.6; stroke(mix(col, skin, 0.45), 0.7, 0.5, (q) => { q.moveTo(x, yi + bt * 0.3 - i * 0.45); q.lineTo(x + 2, yi - bt * 0.45 - i * 0.5); }); }
      g.restore();
    }

    // 입: 가운데 선 → 윗입술(짙게) → 아랫입술(밝게)
    const [mw, sm, th] = F.mouth;
    const lipLo = deepSkin ? mix(skin, '#c8604e', 0.52) : mix(skin, PAINT.lip, 0.5), lipUp = mix(lipLo, '#5a1c1a', deepSkin ? 0.42 : 0.3), line = mix(lipLo, '#22060a', deepSkin ? 0.82 : 0.72);
    const cy = my - sm * 0.35, end = my - sm;                          // 입꼬리는 웃음만큼 올라간다
    soft(cx, my + th + 5.5, 13, 3.6, sh, 0.72);
    shape(lipUp, 0.95, (q) => { q.moveTo(cx - mw, end); q.quadraticCurveTo(cx - mw * 0.4, cy - 4, cx - 3, cy - 4.4); q.quadraticCurveTo(cx, cy - 3.1, cx + 3, cy - 4.4); q.quadraticCurveTo(cx + mw * 0.4, cy - 4, cx + mw, end); q.quadraticCurveTo(cx, cy + sm * 1.5 + 0.8, cx - mw, end); });
    shape(lipLo, 0.95, (q) => { q.moveTo(cx - mw * 0.93, end + 0.4); q.quadraticCurveTo(cx, cy + sm * 1.4, cx + mw * 0.93, end + 0.4); q.quadraticCurveTo(cx + mw * 0.45, cy + th + sm * 0.75, cx, cy + th + sm * 0.75); q.quadraticCurveTo(cx - mw * 0.45, cy + th + sm * 0.75, cx - mw * 0.93, end + 0.4); });
    soft(cx - 1, cy + th * 0.55 + sm * 0.6, mw * 0.5, 1.9, '#ffe0cc', deepSkin ? 0.36 : 0.4);
    stroke(line, 1.7, 0.95, (q) => { q.moveTo(cx - mw - 0.6, end - 0.3); q.quadraticCurveTo(cx - mw * 0.4, cy + sm * 0.95 + 0.4, cx, cy + sm * 0.7); q.quadraticCurveTo(cx + mw * 0.4, cy + sm * 0.95 + 0.4, cx + mw + 0.6, end - 0.3); });
    for (const s of [-1, 1]) soft(cx + s * (mw + 2.5), end + 0.5, 3.4, 4, sh, 0.7);
    if (sm > 4) shape('#efe6da', 0.9, (q) => { q.moveTo(cx - mw * 0.62, end + sm * 0.62); q.quadraticCurveTo(cx, cy + sm * 0.30, cx + mw * 0.62, end + sm * 0.62); q.quadraticCurveTo(cx, cy + sm * 1.75, cx - mw * 0.62, end + sm * 0.62); });     // 활짝 웃는 얼굴은 이가 조금 보인다
    if (sm > 3) for (const s of [-1, 1]) stroke(sh, 1.6, 0.4, (q) => { q.moveTo(cx + s * (mw + 3), ny + 6); q.quadraticCurveTo(cx + s * (mw + 8.5), my - 7, cx + s * (mw + 6.5), my + 2); });
    if (look.beard !== 1) soft(cx, my + 21, 10, 5.5, hi, 0.4 * lift);

    if (o.mark === MARKS.mole) { const s = grain(o.number * 7 + 1) > 0.5 ? 1 : -1; g.fillStyle = mix(dp, skin, 0.12); g.beginPath(); g.arc(cx + s * 27, my - 9, 1.9, 0, 7); g.fill(); }
    if (o.mark === MARKS.scar) { const s = grain(o.number * 5 + 2) > 0.5 ? 1 : -1; stroke(mix(skin, deepSkin ? '#e0a080' : '#fff0e6', 0.5), 1.9, 0.85, (q) => { q.moveTo(cx + s * 34, L.brow_left[1] - 9); q.lineTo(cx + s * 38, L.brow_left[1] + 7); }); stroke(sh, 0.9, 0.7, (q) => { q.moveTo(cx + s * 35.4, L.brow_left[1] - 9); q.lineTo(cx + s * 39.4, L.brow_left[1] + 7); }); }
    if (o.mark === MARKS.dimple && !look.beard) for (const s of [-1, 1]) soft(cx + s * (mw + 9), my - 3, 2.6, 5.5, sh, 0.85, s * -0.2);
  });

  clip('ear', (x, y, w, h) => { soft(x + w * 0.5, y + h * 0.5, w * 0.7, h * 0.6, warm, 0.6); soft(x + w * 0.46, y + h * 0.4, 6.5, 9.5, dp, 0.55); });
  grad('neck', [[0, mix(skin, sh, 0.5)], [0.16, mix(skin, sh, 0.52)], [0.42, mix(skin, sh, 0.2)], [0.66, mix(skin, sh, 0.12)], [1, mix(skin, sh, 0.34)]]);
  // 뒷목의 까슬한 자리: 머리 조각의 끝이 살로 스민다. 목 칸에서 뒤통수의 가운데는 14/16 자리, 두피 칸에서는 한가운데다
  const nape = mix(hair, skin, look.hair === 1 ? 0.62 : 0.42), long = look.hair === 8;
  clip('neck', (x, y, w, h) => {
    soft(x + w * 0.375, y + h * 0.7, 5, 14, hi, 0.3);
    if (!long) soft(x + w * 0.875, y, w * 0.13, h * 0.42, nape, 0.6);
  });
  clip('scalp', (x, y, w, h) => { soft(x + w / 2, y, w * 0.6, h * 0.8, mix(hair, skin, 0.45), 0.5); if (!long) soft(x + w / 2, y + h, w * 0.46, h * 0.95, nape, 0.9); });
  for (const k of side) grad(k, [[0, mix(skin, sh, 0.42)], [0.22, skin], [0.44, mix(skin, hi, 0.35)], [0.58, mix(skin, sh, 0.2)], [0.78, skin], [1, mix(skin, warm, 0.25)]]);
  // 다리: 칸의 x 는 안쪽(0) → 앞(0.25) → 바깥(0.5) → 뒤(0.75) → 안쪽, y 의 0.52 가 무릎뼈. 무릎은 띠를 두르지 않고 앞에만 넓고 부드럽게 붉힌다
  grad('leg', [[0, mix(skin, sh, 0.5)], [0.26, mix(skin, sh, 0.06)], [0.78, mix(skin, sh, 0.08)], [1, mix(skin, sh, 0.4)]]);
  clip('leg', (x, y, w, h) => {
    const fx = x + 2 + (w - 4) * 0.25, bx = x + 2 + (w - 4) * 0.75, ky = y + 2 + (h - 4) * 0.52;
    soft(bx, y + h * 0.5, 17, 40, sh, 0.32); soft(bx, ky - 1, 8, 8, sh, 0.34);                    // 뒤쪽의 그늘과 오금
    soft(fx, y + h * 0.24, 10, 17, hi, 0.42);                                                    // 허벅지 앞
    soft(fx, ky - 2, 14, 19, warm, 0.36);                                                        // 무릎의 붉은 기운
    soft(fx, ky + 7.5, 7.5, 3.6, sh, 0.5);                                                       // 무릎뼈 아래
    soft(fx - 0.5, ky - 1, 5.6, 6.4, hi, 0.62);                                                  // 무릎뼈
    for (const s of [-1, 1]) stroke(mix(sh, dp, 0.2), 1.5, 0.3, (q) => { q.moveTo(fx + s * 6.6, ky - 5); q.quadraticCurveTo(fx + s * 7.6, ky + 2, fx + s * 3.6, ky + 6.4); });
    soft(fx, y + h * 0.88, 4.5, 11, hi, 0.4);                                                    // 정강이
  });
  clip('hand', (x, y, w, h) => {
    const at = (b, i) => x + 2 + (b + 0.46 * i / 4) * (w - 4);
    for (const b of [0.02, 0.52]) {
      for (let i = 0; i < 4; i++) soft(at(b, i + 0.5), y + h * 0.48, 4.4, 3.4, warm, 0.5);
      for (let i = 1; i < 4; i++) stroke(dp, 1.2, 0.6, (q) => { q.moveTo(at(b, i), y + h * 0.54); q.lineTo(at(b, i), y + h); });
    }
    soft(x + w * 0.75, y + h * 0.28, 14, 8, warm, 0.35);
  });
  put('skin');                                                            // 문신은 살 다음, 옷보다 먼저

  // ── 머리카락 ──
  const hLo = mix(hair, luma(hair) > 0.6 ? '#6a5a50' : BLACK, luma(hair) > 0.6 ? 0.34 : 0.42), hHi = mix(hair, luma(hair) < 0.2 ? '#9a8272' : '#fff0d0', luma(hair) < 0.2 ? 0.36 : 0.36);
  if (!o.man) for (const [k, n] of [['hair', 1], ['lock', 2], ['beard', 3]]) {
    grad(k, k === 'lock' ? [[0, mix(hair, hLo, 0.4)], [0.35, hair], [0.7, mix(hair, hHi, 0.35)], [1, mix(hair, hLo, 0.25)]]
      : k === 'beard' ? [[0, mix(beardCol, skin, 0.66)], [0.2, mix(beardCol, skin, 0.5)], [0.46, mix(beardCol, skin, 0.2)], [0.8, beardCol], [1, mix(beardCol, hLo, 0.35)]]
        : [[0, mix(hair, hHi, 0.15)], [0.18, mix(hair, hHi, 0.42)], [0.34, hair], [1, mix(hair, hLo, 0.75)]]);
    clip(k, (x, y, w, h) => {
      const up = k === 'beard' ? mix(beardCol, WHITE, 0.16) : hHi, down = k === 'beard' ? mix(beardCol, hLo, 0.6) : hLo;
      for (let i = 0; i < w / 1.6; i++) {
        const a = grain(i * 7 + n * 131), b = grain(i * 13 + n * 57), c = grain(i * 29 + n * 11);
        const px = x + i * 1.6, dx = (b - 0.5) * 6, y0 = y + (c > 0.5 ? 0 : h * 0.3 * a), y1 = y + h * (0.55 + 0.45 * b);
        stroke(a > 0.56 ? up : down, 0.8 + b, 0.16 + 0.26 * c, (q) => { q.moveTo(px, y0); q.quadraticCurveTo(px + dx * 0.4, (y0 + y1) / 2, px + dx, y1); });
      }
      // 넓은 결 몇 가닥: 멀리서도 뒤통수가 새까만 알로 보이지 않는다
      if (k === 'lock') for (const [u, ww, a] of [[0.10, 5, 0.3], [0.26, 6, 0.4], [0.47, 5, 0.34], [0.66, 6.5, 0.4], [0.88, 5, 0.32]]) {
        const px = x + w * u;
        stroke(hHi, ww, a * 0.45, (q) => { q.moveTo(px, y + h * 0.12); q.quadraticCurveTo(px + 3, y + h * 0.5, px, y + h * 0.9); });
        stroke(hHi, ww * 0.4, a, (q) => { q.moveTo(px - 0.6, y + h * 0.16); q.quadraticCurveTo(px + 2.4, y + h * 0.5, px - 0.8, y + h * 0.82); });
        stroke(hLo, 1.3, 0.5, (q) => { q.moveTo(px + ww * 0.6, y + h * 0.05); q.quadraticCurveTo(px + ww * 0.6 + 3, y + h * 0.5, px + ww * 0.55, y + h * 0.96); });
      }
      if (k === 'hair') for (const [u, ww, v1, a] of [[0.08, 6, 0.62, 0.42], [0.31, 7, 0.78, 0.36], [0.55, 6.5, 0.7, 0.4], [0.72, 5, 0.9, 0.3], [0.93, 7.5, 0.82, 0.42]]) {
        const px = x + w * u;
        stroke(hHi, ww, a * 0.5, (q) => { q.moveTo(px, y + 3); q.quadraticCurveTo(px + 3, y + h * v1 * 0.5, px - 1, y + h * v1); });
        stroke(hHi, ww * 0.42, a, (q) => { q.moveTo(px - 0.8, y + 4); q.quadraticCurveTo(px + 2.4, y + h * v1 * 0.5, px - 1.6, y + h * v1 * 0.9); });
        stroke(hLo, 1.4, 0.55, (q) => { q.moveTo(px + ww * 0.62, y + 2); q.quadraticCurveTo(px + ww * 0.62 + 3, y + h * v1 * 0.55, px + ww * 0.6 - 1, y + h * v1 * 1.05); });
      }
    });
  }
  // 'hair' 칸: x = 이마(0) → 옆(0.55) → 뒤통수(1), y = 정수리(0) → 머리선(0.92 아래)
  if (stubbled) {                                                         // 민 머리와 민 옆: 두피에 까슬한 점, 머리선으로 갈수록 살
    const t = look.hair === 1 ? 0.44 : 0.62, top = mix(skin, hair, t), low = mix(skin, hair, t * 0.82);
    grad('hair', [[0, mix(top, hi, 0.10)], [0.6, top], [0.76, low], [0.94, mix(skin, hair, 0.05)], [1, skin]]);
    clip('hair', (x, y, w, h) => {
      for (let i = 0; i < 300; i++) { const v = grain(i * 31 + 5) * 0.92; g.fillStyle = grain(i * 3) > 0.4 ? mix(hair, skin, 0.15) : mix(skin, hair, 0.25); g.globalAlpha = 0.16 * (1 - Math.max(0, (v - 0.6) / 0.34)); g.fillRect(x + grain(i * 17) * w, y + v * h, 1, 1.5); }
      g.globalAlpha = 1;
      for (const [u, r] of [[0.28, 6], [0.39, 7]]) soft(x + w * u, y + h * 0.88, r, h * 0.13, skin, 0.7);                  // 관자놀이에서 머리선이 끊어진다
    });
  } else clip('hair', (x, y, w, h) => {
    const crop = look.hair === 2, body = crop ? 0.46 : look.hair === 4 ? 0.7 : look.hair === 0 ? 0.76 : 0.84;                          // 스포츠 머리는 귀 위부터 바싹 깎아 올린다
    if (look.hair === 5 || look.hair === 8 || look.hair === 9) return;                       // 바가지와 긴 머리, 곱슬 둥근 머리는 끝이 도톰하게 잘린다 (곱슬은 u 가 머리 둘레를 한 바퀴 돌아, 옆을 깎으면 한쪽에만 살빛이 돈다)
    for (let i = 0; i < 22; i++) {                                         // 이마 쪽 넷째 칸까지는 그대로 두고 옆과 뒤만 스민다
      const u = 0.36 + i * 0.03, k = Math.min(1, (u - 0.34) / 0.1), l = g.createLinearGradient(0, y + h * body, 0, y + h * 0.95), c = rgb(mix(skin, hair, crop ? 0.34 : 0.4)).join(',');
      l.addColorStop(0, `rgba(${c},0)`); l.addColorStop(crop ? 0.55 : 0.7, `rgba(${c},${(crop ? 0.72 : 0.5) * k})`); l.addColorStop(1, `rgba(${rgb(mix(skin, hair, 0.22)).join(',')},${0.92 * k})`);
      g.fillStyle = l; g.fillRect(x + w * u, y, w * 0.031, h);
    }
    if (crop) for (let i = 0; i < 150; i++) { const v = 0.5 + 0.42 * grain(i * 31 + 5); g.globalAlpha = 0.34; g.fillStyle = mix(hair, skin, 0.1); g.fillRect(x + w * (0.38 + 0.6 * grain(i * 17)), y + v * h, 1, 1.6); }
    g.globalAlpha = 1;
  });

  // ── 경기복 ──
  const { P, S, trim, ink, pattern } = K;
  const lo = mix(P, luma(P) > 0.8 ? '#5a6478' : BLACK, luma(P) > 0.8 ? 0.42 : 0.4), lit = mix(P, WHITE, luma(P) > 0.8 ? 0.12 : 0.3), sun = luma(P) > 0.8 ? 0.45 : 1;     // sun: 밝은 천에는 흰빛을 덜 얹는다
  /** 무늬: career_art.js cloth() 와 같은 비율 (세로 줄 넷 · 가로 줄 다섯 · 어깨띠). x, w = 옷판의 자리, y, h = 무늬의 높이 */
  const weave = (x, y, w, h, back) => {
    g.fillStyle = S;
    if (pattern === 1) for (let i = 0; i < 4; i++) g.fillRect(x + w * (0.0675 + i * 0.25), y, w * 0.115, h);
    else if (pattern === 2) for (let i = 0; i < 5; i++) g.fillRect(x, y + h * (0.1 + i * 0.19), w, h * 0.095);
    else if (pattern === 3) {
      const X = (t) => (back ? x + w - w * t : x + w * t);
      g.beginPath(); g.moveTo(X(0.08), y); g.lineTo(X(0.34), y); g.lineTo(X(1.0), y + h * 0.94); g.lineTo(X(0.74), y + h * 0.94); g.closePath(); g.fill();
    }
  };
  const fLo = luma(P) > 0.8 ? '#4a5878' : '#0a0a16', fA = luma(P) > 0.8 ? 1 : 0.8;          // 주름은 색이 없는 그늘과 빛이다: 무늬가 있는 옷에서 바탕색이 줄무늬를 긁지 않게
  /** 주름 하나: 두 점을 잇는 가늘고 긴 잎. 한쪽은 그늘, 바로 옆은 빛 (n = 휜 만큼, wd = 가운데 너비) */
  const fold = (x0, y0, x1, y1, n, wd, a = 1) => {
    const mx = (x0 + x1) / 2, my = (y0 + y1) / 2, l = Math.hypot(x1 - x0, y1 - y0) || 1, nx = -(y1 - y0) / l, ny = (x1 - x0) / l;
    const leaf = (c, al, d, w2) => shape(c, al, (q) => { q.moveTo(x0 + nx * d, y0 + ny * d); q.quadraticCurveTo(mx + nx * (n + d + w2), my + ny * (n + d + w2), x1 + nx * d, y1 + ny * d); q.quadraticCurveTo(mx + nx * (n + d - w2), my + ny * (n + d - w2), x0 + nx * d, y0 + ny * d); });
    soft(mx + nx * n * 0.5, my + ny * n * 0.5, l * 0.55, wd * 2.2, fLo, 0.17 * a * fA, Math.atan2(y1 - y0, x1 - x0));
    leaf(fLo, 0.2 * a * fA, 0, wd); leaf(WHITE, 0.2 * a * sun, -wd * 1.15, wd * 0.6);
  };
  /** 옷감: 옆구리는 짙게, 가슴은 밝게. 겨드랑이 → 가슴, 허리, 등허리에 주름이 진다. s = -1 이면 그림을 좌우로 뒤집는다 */
  const drape = (x, y, w, h, back) => {
    soft(x, y + h * 0.55, 22, h * 0.6, fLo, 0.36 * fA); soft(x + w, y + h * 0.55, 22, h * 0.6, fLo, 0.36 * fA);
    if (back) { for (const m of [0.27, 0.73]) soft(x + w * m, y + h * 0.26, 24, 22, WHITE, 0.17 * sun); soft(x + w * 0.5, y + h * 0.42, 7, 46, fLo, 0.22); soft(x + w * 0.5, y + h * 0.72, 34, 13, fLo, 0.18); }
    else { soft(x + w * 0.32, y + h * 0.29, 24, 20, WHITE, 0.22 * sun); soft(x + w * 0.68, y + h * 0.29, 22, 18, WHITE, 0.17 * sun); soft(x + w * 0.5, y + h * 0.32, 8, 15, fLo, 0.09); for (const m of [-1, 1]) soft(x + w * (0.5 + m * 0.24), y + h * 0.415, 18, 6, fLo, 0.17, m * -0.2); }      // 가운데 골과 가슴 밑이 만나면 흰 옷에 십자가 보인다
    const X = (t, s) => (s ? x + w * (1 - t) : x + w * t), Y = (t) => y + h * t;
    for (const s of [0, 1]) {
      const g1 = s ? -1 : 1;
      fold(X(0.03, s), Y(0.36), X(0.30, s), Y(0.25), 3 * g1, 2.2); fold(X(0.03, s), Y(0.40), X(0.25, s), Y(0.37), 3 * g1, 1.8, 0.85);
      fold(X(0.03, s), Y(0.44), X(0.20, s), Y(0.53), -3 * g1, 1.8, 0.8);
      fold(X(0.04, s), Y(0.67), X(0.36, s), Y(0.735), 4 * g1, 2.4); fold(X(0.05, s), Y(0.75), X(0.28, s), Y(0.775), 3 * g1, 1.9, 0.85);
      fold(X(0.10, s), Y(0.93), X(0.22, s), Y(0.80), 2 * g1, 1.8, 0.7);
    }
    if (back) { fold(X(0.34, 0), Y(0.735), X(0.66, 0), Y(0.735), 5, 2.4, 0.9); fold(X(0.38, 0), Y(0.795), X(0.60, 0), Y(0.785), 4, 1.8, 0.75); }
    else { fold(X(0.40, 0), Y(0.80), X(0.55, 0), Y(0.94), 3, 1.9, 0.7); fold(X(0.62, 0), Y(0.93), X(0.68, 0), Y(0.79), 3, 1.7, 0.6); }
    soft(x + w * 0.5, y + (back ? 2 : h * 0.07), 26, back ? 7 : 9, fLo, luma(P) > 0.8 ? 0.24 : 0.42);                      // 옷깃 밑의 그늘 (흰 옷에서는 얼룩으로 보여 옅게)
    soft(x + w * 0.5, y + h * 0.95, w * 0.5, 7, fLo, 0.24);
    for (const s of [0, 1]) for (const [t, v, a] of [[0.0, 0.31, 0.5], [0.015, 0.25, 0.42], [0.05, 0.18, 0.26]]) soft(X(t, s), Y(v), 9, 11, fLo, a * fA);     // 진동 둘레: 소매가 붙는 솔기의 그늘. 겨드랑이가 가장 짙다
  };
  let bought = false;                                                     // 산 무늬가 몸판을 맡았다: 구단의 무늬는 소매로 간다. 값은 글자 밑에 깔 판의 색 ('none' = 판이 없어도 읽힌다)
  const panel = (k) => {
    fill(k, P);
    clip(k, (x, y, w, h) => {
      const own = put('panel', { x, y, w, h, back: k === 'shirt_back' });
      bought = own || bought;
      if (!own) weave(x, y, w, h, k === 'shirt_back');
      drape(x, y, w, h, k === 'shirt_back');
      g.fillStyle = trim; g.fillRect(x, y + h - 6, w, 2.6);
      g.fillStyle = mix(P, BLACK, 0.28); g.fillRect(x, y + h - 3.2, w, 1);
      for (const s of [0, 1]) stroke(trim, 1.8, 0.85, (q) => { const e = s ? x + w - 3 : x + 3; q.moveTo(e, y + h * 0.44); q.lineTo(e, y + h - 6); });     // 옆선
    });
  };
  const sleeves = () => clip('sleeve', (x, y, w, h) => {
    if (bought && (pattern === 1 || pattern === 3)) weave(x, y, w, h * 1.4, false);
    if (pattern === 2) { g.fillStyle = S; g.fillRect(x, y + h * 0.36, w, h * 0.24); }
    soft(x + w * 0.5, y + h * 0.3, 20, 16, lit, 0.45); soft(x, y + h * 0.6, 14, 26, lo, 0.6); soft(x + w, y + h * 0.6, 14, 26, lo, 0.6);
    fold(x + w * 0.05, y + h * 0.40, x + w * 0.36, y + h * 0.62, 3, 1.8, 0.9); fold(x + w * 0.95, y + h * 0.36, x + w * 0.62, y + h * 0.60, -3, 1.8, 0.85); fold(x + w * 0.40, y + h * 0.74, x + w * 0.62, y + h * 0.70, 2, 1.4, 0.6);
    for (const e of [0, 1]) for (const [t, v, a] of [[0.0, 0.0, 0.62], [0.12, 0.02, 0.5], [0.24, 0.03, 0.3]]) soft(x + w * (e ? 1 - t : t), y + h * v, 11, 12, fLo, a * fA);     // 솔기 쪽: 겨드랑이의 그늘이 몸판에서 소매로 이어진다
    g.fillStyle = trim; g.fillRect(x, y + h - 8, w, 5.4);
  });
  const s2 = far(S, P) > 60 ? P : trim, sLo = mix(S, luma(S) > 0.8 ? '#5a6478' : BLACK, luma(S) > 0.8 ? 0.4 : 0.38), sLit = mix(S, WHITE, luma(S) > 0.8 ? 0.12 : 0.26);
  const shorts = () => {
    fill('shorts', S);
    clip('shorts', (x, y, w, h) => {
      soft(x + 4, y + h * 0.5, 17, 30, sLo, 0.6); soft(x + w - 4, y + h * 0.5, 17, 30, sLo, 0.6); soft(x + w * 0.24, y + h * 0.55, 18, 26, sLit, 0.5); soft(x + w * 0.76, y + h * 0.4, 18, 22, sLit, 0.4);
      const crease = (x0, y0, x1, y1, n, wd) => { soft(x + w * (x0 + x1) / 2, y + h * (y0 + y1) / 2, 14, 4, sLo, 0.4, Math.atan2((y1 - y0) * h, (x1 - x0) * w)); shape(sLo, 0.55, (q) => { q.moveTo(x + w * x0, y + h * y0); q.quadraticCurveTo(x + w * (x0 + x1) / 2 + wd, y + h * (y0 + y1) / 2 + n + wd, x + w * x1, y + h * y1); q.quadraticCurveTo(x + w * (x0 + x1) / 2 - wd, y + h * (y0 + y1) / 2 + n - wd, x + w * x0, y + h * y0); }); };
      crease(0.03, 0.50, 0.22, 0.30, -3, 1.6); crease(0.04, 0.62, 0.20, 0.52, 2, 1.4); crease(0.30, 0.20, 0.34, 0.86, 3, 1.5); crease(0.97, 0.52, 0.78, 0.40, -3, 1.6); crease(0.96, 0.66, 0.80, 0.62, 2, 1.4); crease(0.66, 0.24, 0.62, 0.84, -3, 1.5);
      soft(x + w * 0.5, y + 4, w * 0.5, 8, sLo, 0.6);                        // 윗옷 밑단의 그늘
      g.fillStyle = s2; g.fillRect(x + w * 0.465, y, w * 0.07, h); g.fillRect(x, y + h - 4.6, w, 3);
      g.fillStyle = mix(S, BLACK, 0.22); g.fillRect(x, y + 7, w, 1.2);
    });
  };
  const sock = () => {
    fill('sock', P);
    clip('sock', (x, y, w, h) => {
      soft(x + w * 0.5, y + h * 0.42, 24, 34, lit, 0.4); soft(x, y + h * 0.6, 16, 50, lo, 0.6); soft(x + w, y + h * 0.6, 16, 50, lo, 0.6);
      for (let i = 0; i < w; i += 4) { g.fillStyle = mix(P, BLACK, 0.5); g.globalAlpha = 0.09; g.fillRect(x + i, y, 1.2, h); }
      g.globalAlpha = 1; g.fillStyle = trim; g.fillRect(x, y + 4, w, 8); g.fillRect(x, y + 15, w, 3);
      for (let i = 0; i < 3; i++) soft(x + w * (0.25 + i * 0.25), y + h * 0.9, 13, 2.2, lo, 0.7, 0.25 * (i - 1));
    });
  };
  const cloth = () => { panel('shirt_front'); panel('shirt_back'); fill('sleeve', P); sleeves(); shorts(); sock(); };
  if (o.gear || typeof document === 'undefined') cloth();                 // 꾸민 사람의 옷은 저만의 것이다
  else g.drawImage(clothOf([P, S, trim, pattern, o.scale || 1].join(), ...uv.size, o.scale || 1, (q) => { const back = g; g = q; cloth(); g = back; }), 0, 0, ...uv.size);

  const edge = luma(ink) > luma(P) ? mix(P, BLACK, 0.5) : mix(P, WHITE, 0.65);
  /** 칸에 꼭 맞는 글자: 너비와 높이를 재서 맞춘다 */
  const letters = (box, s, lw) => {
    const [x, y, w, h] = box;
    g.save();
    g.font = `400 100px ${SHIRT_FONT}`; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    const m = g.measureText(s), asc = m.actualBoundingBoxAscent || 72, desc = m.actualBoundingBoxDescent || 0;
    const k = (h - lw) / (asc + desc), kx = Math.min(k * 1.04, (w - lw) / Math.max(1, m.width));
    g.translate(x + w / 2, y + h / 2 + (asc - desc) * k / 2); g.scale(kx, k);
    g.lineJoin = 'round'; g.lineWidth = (lw * 2) / ((kx + k) / 2); g.strokeStyle = edge;
    g.strokeText(s, 0, 0); g.fillStyle = ink; g.fillText(s, 0, 0);
    g.restore();
  };
  const no = o.number || o.number === 0 ? String(o.number) : '', name = String(o.name || '').toUpperCase().slice(0, 12);
  const A = uv.areas, plate = bought ? (bought === 'none' ? null : bought) : pattern ? P : null;
  clip('shirt_back', () => {
    // 무늬가 있으면 글자 밑에 옷 색 판을 깔아 읽히게 한다 (career_art.js shirt() 와 같다)
    if (plate && (no || name)) { const [x, y, w] = A.name_back, b = A.number_back; g.fillStyle = plate; g.beginPath(); g.roundRect(x - 1, y - 4, w + 2, b[1] + b[3] + 6 - y, 5); g.fill(); }
    if (name) { const [x, y, w, h] = A.name_back, nw = Math.min(w - 4, 12 + name.length * 7); letters([x + (w - nw) / 2, y - 1, nw, h], name, 1); }
    if (no) letters(no.length === 1 ? [A.number_back[0] + 11, A.number_back[1], A.number_back[2] - 22, A.number_back[3]] : A.number_back, no, 2.6);
  });
  clip('shirt_front', () => {
    if (!no) return;
    const [x, y, w, h] = A.number_front;
    if (plate) { g.fillStyle = plate; g.beginPath(); g.roundRect(x - 2, y - 2.5, w + 4, h + 5, 4); g.fill(); }
    letters(no.length === 1 ? [x + 4, y, w - 8, h] : A.number_front, no, 1.7);
  });
  if (K.crest) {                                                         // 가슴의 작은 구단 문장
    const [x, y, w, h] = A.crest_front, k = 0.158;
    clip('shirt_front', () => { g.translate(x + w / 2 - 50 * k, y + h / 2 - 56 * k); g.scale(k, k); paintCrest(g, { colors: [K.c1, K.c2], crest: K.crest }, P); });
  }
  if (o.cupStar) {                                                       // 지난 시즌에 컵을 든 구단: 문장 위의 금색 별 하나 (지름 26, TOP_SPEC 5.6)
    const [x, y, w] = A.crest_front, cx = x + w / 2, cy = y - 11;
    clip('shirt_front', () => { for (const [q, c, r] of [[15, '#3a2404', 0.58], [10.6, '#ffd23f', 0.47]]) { g.fillStyle = c; g.beginPath(); for (let i = 0; i < 10; i++) { const a = (i / 5 - 0.5) * Math.PI, d = i % 2 ? q * r : q; g.lineTo(cx + Math.cos(a) * d, cy + Math.sin(a) * d); } g.closePath(); g.fill(); } });
  }
  if (o.gear) for (const k of ['shirt_front', 'shirt_back']) clip(k, () => put('logo', { back: k === 'shirt_back' }));
  if (o.gk || look.acc === ACC.longSleeve) {                              // 긴 소매 (gk_sleeves 조각이 팔 칸을 쓴다)
    grad('arm', [[0, mix(P, lo, 0.35)], [0.3, P], [0.5, mix(P, lit, 0.4)], [0.62, mix(P, lo, 0.4)], [0.8, P], [1, mix(P, lo, 0.2)]]);
    clip('arm', (x, y, w, h) => { for (let i = 0; i < 4; i++) soft(x + w * (0.25 + 0.17 * i), y + h * (0.5 + 0.09 * (i % 2)), 13, 2.2, lo, 0.6, 0.3 * (i % 2 ? 1 : -1)); g.fillStyle = trim; g.fillRect(x, y + h - 7, w, 7); });
  } else if (look.acc === ACC.wristband) for (const k of side) clip(k, (x, y, w, h) => { g.fillStyle = trim; g.fillRect(x, y + h * 0.84, w, h * 0.13); g.fillStyle = mix(trim, BLACK, 0.25); g.fillRect(x, y + h * 0.955, w, 1.2); });
  put('arm');
  fill('collar', trim); clip('collar', (x, y, w, h) => { g.fillStyle = mix(trim, BLACK, 0.25); g.fillRect(x, y + h - 2, w, 1.4); });
  put('collar');
  fill('lining', mix(P, BLACK, 0.55)); clip('lining', (x, y, w, h) => { g.fillStyle = mix(S, BLACK, 0.55); g.fillRect(x + w / 2, y, w / 2, h); });      // 왼쪽 반은 윗옷, 오른쪽 반은 바지의 안감
  fill('headband', far(trim, hair) > 90 ? trim : WHITE); fill('tie', far(trim, hair) > 90 ? trim : '#c9372c');

  if (look.sock) clip('sock', (x, y, w, h) => {
    if (look.sock === SHORT) {                                             // 짧은 양말: 위는 정강이의 살, 발목 위에 단
      const c = y + h * 0.56, l = g.createLinearGradient(0, y, 0, c); l.addColorStop(0, mix(skin, sh, 0.1)); l.addColorStop(1, mix(skin, sh, 0.3));
      g.fillStyle = l; g.fillRect(x, y, w, c - y);
      soft(x + 2 + (w - 4) * 0.25, y + h * 0.27, 6, 24, hi, 0.45); soft(x + 2 + (w - 4) * 0.75, y + h * 0.25, 17, 26, sh, 0.4);
      g.fillStyle = trim; g.fillRect(x, c, w, 7); g.fillStyle = mix(P, BLACK, 0.4); g.fillRect(x, c + 7, w, 1.2);
    } else if (look.sock === LONG) { g.fillStyle = P; g.fillRect(x, y, w, 19); soft(x + w * 0.5, y + 10, 24, 14, lit, 0.35); }      // 긴 양말: 단은 무릎 위로 올라간다
  });
  if (look.sock === LONG) clip('leg', (x, y, w, h) => {
    const c = y + h * 0.36;
    g.fillStyle = P; g.fillRect(x, c, w, h); soft(x + w * 0.25, y + h * 0.62, 12, 15, lit, 0.4); soft(x + w * 0.75, y + h * 0.7, 16, 20, lo, 0.5);
    g.fillStyle = trim; g.fillRect(x, c, w, 6); g.fillRect(x, c + 8.5, w, 2.2);
  });
  put('sock');

  if (!put('boot')) {
    const B = BOOTS[look.boots], bd = luma(B) > 0.5 ? mix(B, '#1a1a22', 0.78) : mix(B, WHITE, 0.82), bLo = mix(B, luma(B) > 0.8 ? '#4a5468' : BLACK, 0.36);
    const two = luma(B) > 0.8 ? '#2b3140' : luma(B) < 0.12 ? '#f2b61c' : mix(B, BLACK, 0.62), knit = mix(B, luma(B) > 0.5 ? BLACK : WHITE, 0.12);
    fill('boot', B);
    clip('boot', (x, y, w, h) => {
      const m = y + h / 2;
      g.fillStyle = two; g.fillRect(x, y, w * 0.30, h); g.beginPath(); g.moveTo(x + w * 0.30, y); g.lineTo(x + w * 0.44, y); g.lineTo(x + w * 0.30, m); g.lineTo(x + w * 0.44, y + h); g.lineTo(x + w * 0.30, y + h); g.fill();      // 뒤축과 목은 다른 색: 요즘 축구화의 두 가지 색
      soft(x + 6, m, 13, 34, mix(two, BLACK, 0.5), 0.8);
      g.globalAlpha = 0.55; for (let i = 0; i < 7; i++) stroke(knit, 1.2, 0.8, (q) => { const lx = x + w * (0.70 + i * 0.036); q.moveTo(lx, m - 26); q.quadraticCurveTo(lx + 5, m, lx, m + 26); }); g.globalAlpha = 1;      // 발등과 앞코의 짠 결
      g.fillStyle = bLo; g.beginPath(); g.roundRect(x + w * 0.35, m - 5, w * 0.31, 10, 4); g.fill();
      for (let i = 0; i < 6; i++) stroke(bd, 1.5, 1, (q) => { const lx = x + w * (0.38 + i * 0.05); q.moveTo(lx, m - 4.6); q.lineTo(lx + (i % 2 ? 2 : -2), m + 4.6); });
      soft(x + w * 0.80, m, 20, 7, mix(B, WHITE, 0.55), 0.55); for (const s of [-1, 1]) { soft(x + w * 0.62, m + s * 17, 30, 3.4, mix(B, WHITE, 0.6), 0.45); soft(x + w * 0.70, m + s * 29, 40, 5, bLo, 0.75); }
    });
    fill('sole', luma(B) > 0.8 || luma(B) < 0.12 ? '#b9bec6' : mix(two, '#b9bec6', 0.25));
  }
  if (!o.gear || o.gk) fill('glove', '#e6e7e6');                          // 꾸민 필드 선수는 장갑 칸을 왼팔과 손목 고리가 쓴다
  if (!o.gear || o.gk) clip('glove', (x, y, w, h) => {
    const gc = far(S, '#f1f1ec') > 90 ? S : far(P, '#f1f1ec') > 90 ? P : '#2a3040';
    g.fillStyle = gc; g.fillRect(x, y, w, h * 0.2); g.beginPath(); g.roundRect(x + 3, y + h * 0.27, w * 0.5 - 6, h * 0.25, 4); g.fill();
    g.fillStyle = '#c4c9d0'; g.fillRect(x + w * 0.5, y + h * 0.22, w * 0.5, h); g.fillStyle = mix(gc, BLACK, 0.4); g.fillRect(x, y + h * 0.19, w, 1.6);
    for (const b of [0.02, 0.52]) for (let i = 1; i < 4; i++) { const px = x + 2 + (b + 0.46 * i / 4) * (w - 4); stroke('#1c2030', 1.5, 0.6, (q) => { q.moveTo(px, y + h * 0.56); q.lineTo(px, y + h); }); }
  });
  put('hat');
}

/** 구단 문장 하나를 100×112 자리에 그린다 (career_art.js crestInto 와 같은 표). club = { colors: [c1, c2], crest: { shape, icon } }, cloth = 깔린 옷 색 */
export function paintCrest(g, club, cloth) {
  const [c1, c2] = club.colors, d = new Path2D(CREST_SHAPES[(club.crest && club.crest.shape) || 0] || CREST_SHAPES[0]);
  const body = far(c2, cloth || c1) > 60 ? c2 : c1, ink = body === c2 ? (Math.abs(luma(c1) - luma(c2)) > 0.25 ? c1 : luma(c2) > 0.5 ? PAINT.ink : WHITE) : (luma(c1) > 0.5 ? PAINT.ink : WHITE);
  g.save(); g.lineJoin = 'round'; g.lineCap = 'round';
  g.lineWidth = 16; g.strokeStyle = luma(cloth || c1) > 0.5 ? PAINT.ink : WHITE; g.stroke(d);
  g.fillStyle = body; g.fill(d);
  const icon = CREST_ICONS[club.crest && club.crest.icon];
  if (icon) {
    g.translate(17, 21); g.scale(2.75, 2.75);
    if (icon.f) { g.fillStyle = ink; g.fill(new Path2D(icon.f)); }
    if (icon.s) { g.strokeStyle = ink; g.lineWidth = (icon.w || 2) * 1.15; g.stroke(new Path2D(icon.s)); }
    if (icon.cut) { g.fillStyle = body; g.fill(new Path2D(icon.cut)); }
  }
  g.restore();
}
