// src/gfx/chars/generic_paint.js — 일반 선수의 질감 한 장을 캔버스에 그린다 (docs/CAREER_SPEC.md 8.1 · 8.4). 담당 gfx-chars.
//   paintGeneric(g, uv, o)   g = 512×256 캔버스의 2D, uv = assets/chars/generic_uv.json (칸 · 글자 자리 · 눈코입 자리)
//   o = { look: normLook(…), kit: { primary, secondary, pattern 0–3, crest }, gk, number, name }
// 피부 · 머리 · 축구화 색과 구단 문장의 무늬는 도전 모드 화면(src/ui/career_art.js)이 쓰는 표 그대로다 — 화면의 그림과 경기의 몸이 같은 사람으로 보인다.
// 같은 값이면 언제나 같은 그림이다: 무작위도 시각도 쓰지 않는다. 얼굴 여섯은 피부 톤과 무관하게 고른다.
// 옷 주름과 턱 밑의 큰 그늘은 몸의 꼭짓점 색에 구워져 있다. 여기서는 색 · 선 · 옅은 붓 자국만 얹는다.

import { SKIN, HAIR, BOOTS, PAINT, CREST_ICONS, CREST_SHAPES } from '../../data/career/look_paint.js';

/** 등 번호와 이름의 글꼴 (경기 화면과 같은 제목 글꼴). 캔버스는 받지 않은 웹 글꼴로 그리지 못하므로 generic.js 가 먼저 받는다 */
export const SHIRT_FONT = '"HK Title", "Noto Sans KR", "Arial Black", sans-serif';

/**
 * 얼굴 여섯. 그림: brow [두께, 바깥 끝이 올라간 만큼, 아래로 내린 만큼], eye [반 너비, 반 높이, 바깥 끝이 올라간 만큼], nose 너비 배율, mouth [반 너비, 웃음, 아랫입술 두께].
 * 도형(generic.js 가 머리 꼭짓점에 쓴다): cheek · jaw = 너비 배율에 더하는 값, chin = 턱이 길어지는 m.  차례와 성격은 career_art.js 의 FACES 와 같다
 */
export const FACES = Object.freeze([
  { brow: [4.8, -0.6, 0], eye: [11, 5.5, 0.3], nose: 1, mouth: [16, 2.2, 5.6], cheek: 0, jaw: 0, chin: 0 },              // 순한
  { brow: [6.8, 0.6, 1.4], eye: [10.6, 4.9, 0], nose: 1.2, mouth: [17.6, 0.9, 5.6], cheek: 0.035, jaw: 0.10, chin: 0.001 },   // 듬직한
  { brow: [3.9, -1.4, -1.6], eye: [11.2, 4.7, 0.9], nose: 0.9, mouth: [14.6, 1.4, 4.8], cheek: -0.05, jaw: -0.07, chin: 0.009 },   // 갸름한
  { brow: [4.4, -2.2, -2.6], eye: [11.2, 6.4, -0.3], nose: 0.94, mouth: [15.6, 3.8, 5.4], cheek: 0.045, jaw: 0.02, chin: -0.008 },   // 앳된
  { brow: [5.6, 3.4, 1.6], eye: [11.4, 5.0, 1.5], nose: 1.04, mouth: [15.8, 0.5, 4.8], cheek: -0.01, jaw: -0.05, chin: 0.004 },    // 날카로운
  { brow: [5.4, -0.2, -0.4], eye: [11.5, 5.8, 0.5], nose: 1.2, mouth: [19, 3.6, 6.4], cheek: 0.05, jaw: 0.07, chin: -0.002 },     // 시원한
]);

/** 꾸밈 acc (8.6). 지금 만들기 화면은 0 만 준다. 1 머리띠 · 2 손목 밴드 · 3 긴 소매. 모르는 값은 0 으로 본다 */
export const ACC = Object.freeze({ headband: 1, wristband: 2, longSleeve: 3 });

const int = (v, d, lo, hi) => { const n = Math.round(Number(v)); return Number.isFinite(n) && n >= lo && n <= hi ? n : d; };
/** 외형 값 → 표에 있는 값만 남긴 사본. 빠진 칸 · 범위 밖은 기본값 */
export function normLook(look) {
  const l = look || {};
  const acc = int(l.acc, 0, 0, 3), hair = int(l.hair, 0, 0, 11);
  return {
    skin: int(l.skin, 2, 1, SKIN.length - 1), hair, hairCol: int(l.hairCol, 0, 0, HAIR.length - 1),
    face: int(l.face, 0, 0, FACES.length - 1), beard: int(l.beard, 0, 0, 2), boots: int(l.boots, 0, 0, BOOTS.length - 1),
    acc: acc === ACC.headband && hair === 10 ? 0 : acc,        // 땋은 머리 위에는 머리띠가 고르게 놓이지 않는다
  };
}

// ── 색 ───────────────────────────────────────────────────────────────────────
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const hex = (c) => '#' + c.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
export const mix = (a, b, t) => { const p = rgb(a), q = rgb(b); return hex(p.map((v, i) => v + (q[i] - v) * t)); };
export const luma = (h) => { const c = rgb(h); return (0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]) / 255; };
const far = (a, b) => { const p = rgb(a), q = rgb(b); return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); };
const fullHex = (c, d) => { const s = String(c || ''); return /^#[0-9a-f]{6}$/i.test(s) ? s : /^#[0-9a-f]{3}$/i.test(s) ? '#' + [...s.slice(1)].map((x) => x + x).join('') : d; };
const BLACK = '#000000', WHITE = PAINT.white;
/** 정수 → 0…1 (붓 자국을 흩는 데 쓴다. 늘 같은 값) */
const grain = (i) => { const x = Math.imul(i ^ (i >>> 15), 0x2C1B3C6D) >>> 0; return ((x ^ (x >>> 12)) >>> 0) % 1000 / 1000; };

/** 옷 한 벌의 색: 골키퍼는 윗옷과 바지를 맞바꾸고(placeholder.js kitColors 와 같다) 무늬가 없다. trim = 옷 위에서 보이는 둘째 색, ink = 번호 색 */
export function kitPaint(kit, gk) {
  const k = kit || {};
  const c1 = fullHex(k.primary, '#3A6FD8'), c2 = fullHex(k.secondary, '#F2F2F2');
  const P = gk ? c2 : c1, S = gk ? c1 : c2;
  const pattern = gk ? 0 : int(k.pattern, 0, 0, 3);
  const trim = far(P, S) > 60 ? S : (luma(P) > 0.5 ? mix(P, BLACK, 0.45) : mix(P, WHITE, 0.6));
  const ink = Math.abs(luma(S) - luma(P)) > 0.32 ? S : (luma(P) > 0.55 ? PAINT.ink : WHITE);
  return { P, S, trim, ink, pattern, crest: k.crest || null, c1, c2 };
}

export function paintGeneric(g, uv, o) {
  const L = uv.landmarks, look = o.look, K = kitPaint(o.kit, o.gk);
  const R = (k) => uv.regions[k].rect;
  const fill = (k, c) => { g.fillStyle = c; g.fillRect(...R(k)); };
  const grad = (k, stops) => { const [x, y, w, h] = R(k), l = g.createLinearGradient(0, y, 0, y + h); for (const [t, c] of stops) l.addColorStop(t, c); g.fillStyle = l; g.fillRect(x, y, w, h); };
  const clip = (k, fn) => { g.save(); g.beginPath(); g.rect(...R(k)); g.clip(); fn(...R(k)); g.restore(); };
  /** 가장자리가 스며드는 타원 붓 자국 (rot = 라디안) */
  const soft = (x, y, rx, ry, c, a, rot = 0) => {
    g.save(); g.translate(x, y); if (rot) g.rotate(rot); g.scale(rx, ry);
    const l = g.createRadialGradient(0, 0, 0, 0, 0, 1), p = rgb(c).join(',');
    l.addColorStop(0, `rgba(${p},${a})`); l.addColorStop(0.55, `rgba(${p},${a * 0.5})`); l.addColorStop(1, `rgba(${p},0)`);
    g.fillStyle = l; g.fillRect(-1, -1, 2, 2); g.restore();
  };
  const stroke = (c, w, a, fn) => { g.save(); g.globalAlpha = a; g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); fn(g); g.stroke(); g.restore(); };
  const shape = (c, a, fn) => { g.save(); g.globalAlpha = a; g.fillStyle = c; g.beginPath(); fn(g); g.closePath(); g.fill(); g.restore(); };

  const base = SKIN[look.skin], hair = HAIR[look.hairCol], deepSkin = look.skin >= 4;
  // 경기의 밝은 해와 톤 매핑이 밝은 살을 잿빛으로 날린다. 질감에서는 표의 색보다 붉고 짙게 두어 옆에 선 영웅의 살과 어울리게 한다
  const skin = deepSkin ? mix(base, '#8a4a2c', 0.10) : mix(base, '#c2683c', [0, 0.26, 0.34, 0.3][look.skin] ?? 0.3);
  const sh = mix(skin, deepSkin ? '#2a100a' : '#8a3a22', deepSkin ? 0.36 : 0.34);        // 그늘
  const dp = mix(skin, '#2a0c08', 0.66);                                                    // 가장 짙은 선
  const warm = mix(skin, '#d2452f', deepSkin ? 0.24 : 0.34);                                // 볼 · 코끝 · 귀 · 무릎
  const hi = mix(skin, '#fff0d8', deepSkin ? 0.22 : 0.34);

  g.clearRect(0, 0, uv.size[0], uv.size[1]);
  fill('spare', '#808080');
  for (const k of ['face', 'scalp', 'neck', 'ear', 'arm', 'hand', 'leg']) fill(k, skin);

  // ── 얼굴 ──
  const F = FACES[look.face];
  clip('face', (X, Y, W, H) => {
    const cx = X + W / 2, ey = L.eye_left[1], my = L.mouth[1], ny = L.nose_tip[1], hy = L.hairline[1];
    // 큰 면: 이마 · 콧등 · 광대는 밝게, 관자놀이 · 눈구멍 · 볼 밑은 짙게
    soft(cx, hy + 30, 44, 26, hi, 0.55);
    for (const s of [-1, 1]) {
      soft(cx + s * 62, ey + 6, 18, 60, sh, 0.55);
      soft(cx + s * 38, ny + 21, 20, 13, sh, 0.34, s * -0.5);
      soft(cx + s * 34, ey + 19, 17, 8, hi, 0.5, s * -0.25);
      soft(cx + s * 32, ny - 1, 18, 12, warm, 0.5);
      soft(cx + s * 25, ey - 4, 19, 11, sh, 0.62);
      soft(cx + s * 11, ey - 1, 7, 12, sh, 0.45);
    }
    soft(cx, Y + H, 62, 15, sh, 0.7);
    // 코: 한쪽 그늘과 코끝의 빛
    const nw = F.nose;
    soft(cx - 1, ny - 16, 5, 26, hi, 0.62);
    soft(cx + 8, ny - 10, 5, 22, sh, 0.42);
    soft(cx, ny + 1, 10 * nw, 9, warm, 0.45);
    soft(cx - 1.5, ny - 2, 4.6, 4.2, hi, 0.85);
    for (const s of [-1, 1]) {
      const n = s > 0 ? L.nostril_left : L.nostril_right, nx = cx + (n[0] - cx) * nw;
      soft(cx + s * 11.5 * nw, ny + 3, 4.2, 6.5, sh, 0.75);
      soft(nx, n[1], 3.9, 2.4, dp, 0.95);
    }
    soft(cx, ny + 11.5, 9 * nw, 3.4, sh, 0.7);
    // 면도 자국: 굵은 얼굴과 날카로운 얼굴에만 옅게
    if (!look.beard && (look.face === 1 || look.face === 4)) soft(cx, my + 10, 50, 26, mix(hair, skin, 0.35), 0.16);

    // 눈
    const iris = look.hairCol === 3 || look.hairCol === 4 ? '#6b4526' : '#35200f';
    const lash = mix(luma(hair) > 0.45 ? '#3a2416' : hair, '#120807', 0.7);
    for (const s of [-1, 1]) {
      const [ex, y0] = s > 0 ? L.eye_left : L.eye_right, [w, h, up] = F.eye;
      g.save(); g.translate(ex, y0); g.scale(s, 1);                      // 여기서부터 +x = 바깥
      const top = (q) => { q.moveTo(-w, 1.6); q.bezierCurveTo(-w * 0.55, -h * 1.05, w * 0.35, -h * 1.5, w, -up - 0.4); };
      const lid = (q) => { top(q); q.bezierCurveTo(w * 0.55, h * 0.95, -w * 0.45, h * 1.15, -w, 1.6); };
      g.save(); g.beginPath(); lid(g); g.clip();
      g.fillStyle = '#f4ece2'; g.fillRect(-w - 2, -h * 2, 2 * w + 4, h * 4);
      const r = Math.min(5.1, h * 0.93);
      g.fillStyle = mix(iris, BLACK, 0.45); g.beginPath(); g.arc(-0.3, -0.5, r, 0, 7); g.fill();
      g.fillStyle = iris; g.beginPath(); g.arc(-0.3, -0.2, r * 0.8, 0, 7); g.fill();
      g.fillStyle = mix(iris, '#ffc27a', 0.38); g.beginPath(); g.ellipse(-0.3, r * 0.42, r * 0.55, r * 0.34, 0, 0, 7); g.fill();
      g.fillStyle = '#080504'; g.beginPath(); g.arc(-0.3, -0.5, r * 0.45, 0, 7); g.fill();
      g.fillStyle = 'rgba(40,18,12,.42)'; g.fillRect(-w - 2, -h * 1.6, 2 * w + 4, h * 0.95);      // 윗눈꺼풀의 그늘
      g.restore();
      g.fillStyle = '#ffffff'; g.beginPath(); g.arc(s * -1.9 - 0.3, -2.1, 1.35, 0, 7); g.fill();   // 두 눈의 빛은 같은 쪽
      stroke(dp, 1.1, deepSkin ? 0.5 : 0.42, (q) => { q.moveTo(-w * 0.8, -h * 0.75); q.quadraticCurveTo(0, -h * 1.95, w * 1.02, -h * 0.72 - up); });   // 쌍꺼풀
      stroke(dp, 1, 0.4, (q) => { q.moveTo(-w * 0.55, h * 0.95); q.quadraticCurveTo(w * 0.25, h * 1.3, w * 0.95, h * 0.25); });
      stroke(lash, 2.3, 1, top);
      stroke(lash, 1.6, 0.9, (q) => { q.moveTo(w * 0.72, -h * 0.5 - up * 0.7); q.lineTo(w + 1.6, -up - 1.5); });
      g.restore();
      // 눈썹: 안쪽이 굵고 바깥으로 가늘어진다. 가는 결 몇 가닥
      const [bt, bs, by] = F.brow, [bx, b0] = s > 0 ? L.brow_left : L.brow_right;
      const col = luma(hair) > 0.5 ? mix(hair, '#4a2f1a', 0.5) : mix(hair, '#120a08', 0.25);
      g.save(); g.translate(bx, b0 + by); g.scale(s, 1);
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
    const lipLo = mix(skin, PAINT.lip, deepSkin ? 0.38 : 0.5), lipUp = mix(lipLo, '#5a1c1a', 0.3), line = mix(lipLo, '#22060a', 0.72);
    const cy = my - sm * 0.35, end = my - sm;                          // 입꼬리는 웃음만큼 올라간다
    soft(cx, my + th + 5.5, 13, 3.6, sh, 0.72);
    shape(lipUp, 0.95, (q) => { q.moveTo(cx - mw, end); q.quadraticCurveTo(cx - mw * 0.4, cy - 4, cx - 3, cy - 4.4); q.quadraticCurveTo(cx, cy - 3.1, cx + 3, cy - 4.4); q.quadraticCurveTo(cx + mw * 0.4, cy - 4, cx + mw, end); q.quadraticCurveTo(cx, cy + sm * 1.5 + 0.8, cx - mw, end); });
    shape(lipLo, 0.95, (q) => { q.moveTo(cx - mw * 0.93, end + 0.4); q.quadraticCurveTo(cx, cy + sm * 1.4, cx + mw * 0.93, end + 0.4); q.quadraticCurveTo(cx + mw * 0.45, cy + th + sm * 0.75, cx, cy + th + sm * 0.75); q.quadraticCurveTo(cx - mw * 0.45, cy + th + sm * 0.75, cx - mw * 0.93, end + 0.4); });
    soft(cx - 1, cy + th * 0.55 + sm * 0.6, mw * 0.5, 1.7, '#ffe6d6', deepSkin ? 0.22 : 0.4);
    stroke(line, 1.7, 0.95, (q) => { q.moveTo(cx - mw - 0.6, end - 0.3); q.quadraticCurveTo(cx - mw * 0.4, cy + sm * 0.95 + 0.4, cx, cy + sm * 0.7); q.quadraticCurveTo(cx + mw * 0.4, cy + sm * 0.95 + 0.4, cx + mw + 0.6, end - 0.3); });
    for (const s of [-1, 1]) soft(cx + s * (mw + 2.5), end + 0.5, 3.4, 4, sh, 0.7);
    if (sm > 3) for (const s of [-1, 1]) stroke(sh, 1.6, 0.4, (q) => { q.moveTo(cx + s * (mw + 3), ny + 6); q.quadraticCurveTo(cx + s * (mw + 8.5), my - 7, cx + s * (mw + 6.5), my + 2); });
    soft(cx, my + 21, 10, 5.5, hi, 0.4);

    // 수염 밑의 살: 도형의 가장자리가 살로 스미게 머리 색을 옅게 깐다
    if (look.beard) {
      const bc = mix(hair, skin, 0.22);
      if (look.beard === 1) {
        for (const s of [-1, 1]) { soft(cx + s * 44, my + 2, 15, 30, bc, 0.75, s * 0.35); soft(cx + s * 18, my + 1, 8, 14, bc, 0.7); soft(cx + s * 24, my + 22, 22, 13, bc, 0.9); }
        soft(cx, my + 24, 26, 12, bc, 0.95);
      }
      for (const s of [-1, 1]) soft(cx + s * 8, my - 9.5, 12, 4.6, bc, 0.9, s * 0.16);
    }
  });

  clip('ear', (x, y, w, h) => { soft(x + w * 0.5, y + h * 0.5, w * 0.7, h * 0.6, warm, 0.6); soft(x + w * 0.46, y + h * 0.4, 6.5, 9.5, dp, 0.55); });
  grad('neck', [[0, mix(skin, sh, 0.62)], [0.3, mix(skin, sh, 0.2)], [0.62, mix(skin, sh, 0.12)], [1, mix(skin, sh, 0.34)]]);
  clip('neck', (x, y, w, h) => { soft(x + w * 0.5, y + h * 0.7, 5, 14, hi, 0.3); });
  clip('scalp', (x, y, w, h) => { soft(x + w / 2, y, w * 0.6, h * 0.8, mix(hair, skin, 0.45), 0.5); });
  grad('arm', [[0, mix(skin, sh, 0.42)], [0.22, skin], [0.44, mix(skin, hi, 0.35)], [0.58, mix(skin, sh, 0.2)], [0.78, skin], [1, mix(skin, warm, 0.25)]]);
  grad('leg', [[0, mix(skin, sh, 0.5)], [0.32, skin], [0.5, mix(skin, hi, 0.4)], [0.6, mix(skin, warm, 0.5)], [0.72, mix(skin, sh, 0.25)], [1, mix(skin, sh, 0.42)]]);
  clip('hand', (x, y, w, h) => {
    const at = (b, i) => x + 2 + (b + 0.46 * i / 4) * (w - 4);
    for (const b of [0.02, 0.52]) {
      for (let i = 0; i < 4; i++) soft(at(b, i + 0.5), y + h * 0.48, 4.4, 3.4, warm, 0.5);
      for (let i = 1; i < 4; i++) stroke(dp, 1.2, 0.6, (q) => { q.moveTo(at(b, i), y + h * 0.54); q.lineTo(at(b, i), y + h); });
    }
    soft(x + w * 0.75, y + h * 0.28, 14, 8, warm, 0.35);
  });

  // ── 머리카락 ──
  const shaved = look.hair === 1;
  const hLo = mix(hair, luma(hair) > 0.6 ? '#6a5a50' : BLACK, luma(hair) > 0.6 ? 0.34 : 0.42), hHi = mix(hair, luma(hair) < 0.2 ? '#8a7468' : '#fff0d0', luma(hair) < 0.2 ? 0.30 : 0.36);
  for (const [k, n] of [['hair', 1], ['lock', 2], ['beard', 3]]) {
    grad(k, k === 'lock' ? [[0, mix(hair, hLo, 0.4)], [0.35, hair], [0.7, mix(hair, hHi, 0.35)], [1, mix(hair, hLo, 0.25)]]
      : k === 'beard' ? [[0, mix(hair, skin, 0.14)], [0.5, mix(hair, hLo, 0.2)], [1, mix(hair, hLo, 0.6)]]
        : [[0, mix(hair, hHi, 0.15)], [0.18, mix(hair, hHi, 0.42)], [0.34, hair], [1, mix(hair, hLo, 0.75)]]);
    clip(k, (x, y, w, h) => {
      for (let i = 0; i < w / 1.6; i++) {
        const a = grain(i * 7 + n * 131), b = grain(i * 13 + n * 57), c = grain(i * 29 + n * 11);
        const px = x + i * 1.6, dx = (b - 0.5) * 6, y0 = y + (c > 0.5 ? 0 : h * 0.3 * a), y1 = y + h * (0.55 + 0.45 * b);
        stroke(a > 0.56 ? hHi : hLo, 0.8 + b, 0.16 + 0.26 * c, (q) => { q.moveTo(px, y0); q.quadraticCurveTo(px + dx * 0.4, (y0 + y1) / 2, px + dx, y1); });
      }
    });
  }
  if (shaved) {
    grad('hair', [[0, mix(skin, hair, 0.42)], [0.7, mix(skin, hair, 0.55)], [1, mix(skin, hair, 0.34)]]);
    clip('hair', (x, y, w, h) => { for (let i = 0; i < 260; i++) { g.fillStyle = grain(i * 3) > 0.5 ? mix(hair, skin, 0.2) : mix(skin, hair, 0.3); g.globalAlpha = 0.3; g.fillRect(x + grain(i * 17) * w, y + grain(i * 31 + 5) * h, 1, 1.4); } });
  }

  // ── 경기복 ──
  const { P, S, trim, ink, pattern } = K;
  const lo = mix(P, luma(P) > 0.8 ? '#5a6478' : BLACK, luma(P) > 0.8 ? 0.42 : 0.4), lit = mix(P, WHITE, 0.3);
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
  /** 옷감의 붓 자국: 옆구리는 짙게, 가슴은 밝게, 겨드랑이에서 배로 흐르는 옅은 주름 */
  const drape = (x, y, w, h, seed) => {
    soft(x, y + h * 0.55, 20, h * 0.6, lo, 0.5); soft(x + w, y + h * 0.55, 20, h * 0.6, lo, 0.5);
    soft(x + w * 0.36, y + h * 0.3, 30, 26, lit, 0.4); soft(x + w * 0.66, y + h * 0.3, 26, 24, lit, 0.28);
    for (const m of [0, 1]) for (let i = 0; i < 3; i++) {
      const a = grain(seed + i * 5 + m), px = m ? x + w - 17 - i * 7 : x + 17 + i * 7, py = y + h * (0.5 + i * 0.15), r = (m ? -1 : 1) * (0.5 + a * 0.35);
      soft(px, py, 17 + a * 7, 2.6, lo, 0.55, r); soft(px, py - 3, 15 + a * 6, 2, lit, 0.4, r);
    }
    soft(x + w * 0.5, y + h * 0.86, w * 0.42, 5, lo, 0.32);
  };
  const panel = (k, seed) => {
    fill(k, P);
    clip(k, (x, y, w, h) => {
      weave(x, y, w, h, k === 'shirt_back');
      drape(x, y, w, h, seed);
      g.fillStyle = trim; g.fillRect(x, y + h - 6, w, 2.6);
      g.fillStyle = mix(P, BLACK, 0.28); g.fillRect(x, y + h - 3.2, w, 1);
      for (const s of [0, 1]) stroke(trim, 1.8, 0.85, (q) => { const e = s ? x + w - 3 : x + 3; q.moveTo(e, y + h * 0.44); q.lineTo(e, y + h - 6); });     // 옆선
    });
  };
  panel('shirt_front', 3); panel('shirt_back', 40);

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
  const A = uv.areas;
  clip('shirt_back', () => {
    // 무늬가 있으면 글자 밑에 옷 색 판을 깔아 읽히게 한다 (career_art.js shirt() 와 같다)
    if (pattern && (no || name)) { const [x, y, w] = A.name_back, b = A.number_back; g.fillStyle = P; g.beginPath(); g.roundRect(x - 1, y - 4, w + 2, b[1] + b[3] + 6 - y, 5); g.fill(); }
    if (name) { const [x, y, w, h] = A.name_back, nw = Math.min(w - 4, 12 + name.length * 7); letters([x + (w - nw) / 2, y - 1, nw, h], name, 1); }
    if (no) letters(no.length === 1 ? [A.number_back[0] + 11, A.number_back[1], A.number_back[2] - 22, A.number_back[3]] : A.number_back, no, 2.6);
  });
  clip('shirt_front', () => {
    if (!no) return;
    const [x, y, w, h] = A.number_front;
    if (pattern) { g.fillStyle = P; g.beginPath(); g.roundRect(x - 2, y - 2.5, w + 4, h + 5, 4); g.fill(); }
    letters(no.length === 1 ? [x + 4, y, w - 8, h] : A.number_front, no, 1.7);
  });
  if (K.crest) {                                                         // 가슴의 작은 구단 문장
    const [x, y, w, h] = A.crest_front, k = 0.158;
    clip('shirt_front', () => { g.translate(x + w / 2 - 50 * k, y + h / 2 - 56 * k); g.scale(k, k); paintCrest(g, { colors: [K.c1, K.c2], crest: K.crest }, P); });
  }
  fill('sleeve', P);
  clip('sleeve', (x, y, w, h) => {
    if (pattern === 2) { g.fillStyle = S; g.fillRect(x, y + h * 0.36, w, h * 0.24); }
    soft(x + w * 0.5, y + h * 0.3, 20, 16, lit, 0.45); soft(x, y + h * 0.6, 14, 26, lo, 0.6); soft(x + w, y + h * 0.6, 14, 26, lo, 0.6);
    soft(x + w * 0.3, y + h * 0.62, 18, 2.4, lo, 0.5, 0.3); soft(x + w * 0.68, y + h * 0.55, 16, 2.4, lo, 0.45, -0.35);
    g.fillStyle = trim; g.fillRect(x, y + h - 8, w, 5.4);
  });
  if (o.gk || look.acc === ACC.longSleeve) {                              // 긴 소매 (gk_sleeves 조각이 팔 칸을 쓴다)
    grad('arm', [[0, mix(P, lo, 0.35)], [0.3, P], [0.5, mix(P, lit, 0.4)], [0.62, mix(P, lo, 0.4)], [0.8, P], [1, mix(P, lo, 0.2)]]);
    clip('arm', (x, y, w, h) => { for (let i = 0; i < 4; i++) soft(x + w * (0.25 + 0.17 * i), y + h * (0.5 + 0.09 * (i % 2)), 13, 2.2, lo, 0.6, 0.3 * (i % 2 ? 1 : -1)); g.fillStyle = trim; g.fillRect(x, y + h - 7, w, 7); });
  } else if (look.acc === ACC.wristband) clip('arm', (x, y, w, h) => { g.fillStyle = trim; g.fillRect(x, y + h * 0.84, w, h * 0.13); g.fillStyle = mix(trim, BLACK, 0.25); g.fillRect(x, y + h * 0.955, w, 1.2); });
  fill('collar', trim); clip('collar', (x, y, w, h) => { g.fillStyle = mix(trim, BLACK, 0.25); g.fillRect(x, y + h - 2, w, 1.4); });
  fill('lining', mix(P, BLACK, 0.55));
  fill('headband', far(trim, hair) > 90 ? trim : WHITE); fill('tie', far(trim, hair) > 90 ? trim : '#c9372c');

  const s2 = far(S, P) > 60 ? P : trim, sLo = mix(S, luma(S) > 0.8 ? '#5a6478' : BLACK, luma(S) > 0.8 ? 0.4 : 0.38), sLit = mix(S, WHITE, 0.26);
  fill('shorts', S);
  clip('shorts', (x, y, w, h) => {
    soft(x + 4, y + h * 0.5, 17, 30, sLo, 0.6); soft(x + w - 4, y + h * 0.5, 17, 30, sLo, 0.6); soft(x + w * 0.24, y + h * 0.55, 18, 26, sLit, 0.5); soft(x + w * 0.76, y + h * 0.4, 18, 22, sLit, 0.4);
    for (let i = 0; i < 4; i++) soft(x + 10 + i * 34, y + h * (0.32 + 0.12 * (i % 2)), 15, 2.4, sLo, 0.55, 0.7 - 0.45 * i);
    g.fillStyle = s2; g.fillRect(x + w * 0.465, y, w * 0.07, h); g.fillRect(x, y + h - 4.6, w, 3);
    g.fillStyle = mix(S, BLACK, 0.22); g.fillRect(x, y + 7, w, 1.2);
  });
  fill('sock', P);
  clip('sock', (x, y, w, h) => {
    soft(x + w * 0.5, y + h * 0.42, 24, 34, lit, 0.4); soft(x, y + h * 0.6, 16, 50, lo, 0.6); soft(x + w, y + h * 0.6, 16, 50, lo, 0.6);
    for (let i = 0; i < w; i += 4) { g.fillStyle = mix(P, BLACK, 0.5); g.globalAlpha = 0.09; g.fillRect(x + i, y, 1.2, h); }
    g.globalAlpha = 1; g.fillStyle = trim; g.fillRect(x, y + 4, w, 8); g.fillRect(x, y + 15, w, 3);
    for (let i = 0; i < 3; i++) soft(x + w * (0.25 + i * 0.25), y + h * 0.9, 13, 2.2, lo, 0.7, 0.25 * (i - 1));
  });

  const B = BOOTS[look.boots], bd = luma(B) > 0.5 ? mix(B, '#1a1a22', 0.78) : mix(B, WHITE, 0.82), bLo = mix(B, luma(B) > 0.8 ? '#4a5468' : BLACK, 0.36);
  fill('boot', B);
  clip('boot', (x, y, w, h) => {
    const m = y + h / 2;
    soft(x + w * 0.86, m, 22, 20, mix(B, WHITE, 0.45), 0.55); soft(x + 6, m, 16, 34, bLo, 0.9);
    g.fillStyle = bLo; g.beginPath(); g.roundRect(x + w * 0.34, m - 6.5, w * 0.34, 13, 5); g.fill();
    for (let i = 0; i < 6; i++) stroke(bd, 1.8, 1, (q) => { const lx = x + w * (0.375 + i * 0.055); q.moveTo(lx, m - 5.6); q.lineTo(lx + (i % 2 ? 2 : -2), m + 5.6); });
    for (const s of [-1, 1]) {
      shape(bd, 1, (q) => { q.moveTo(x + w * 0.26, m + s * 27); q.lineTo(x + w * 0.34, m + s * 27); q.quadraticCurveTo(x + w * 0.46, m + s * 21, x + w * 0.60, m + s * 11); q.quadraticCurveTo(x + w * 0.42, m + s * 17, x + w * 0.26, m + s * 27); });
      stroke(bLo, 1.1, 0.8, (q) => { q.moveTo(x + w * 0.70, m + s * 5); q.quadraticCurveTo(x + w * 0.76, m + s * 17, x + w * 0.72, m + s * 28); });
      g.fillStyle = mix(bd, B, 0.35); g.fillRect(x, s > 0 ? y + h - 5 : y, w, 5);
    }
  });
  fill('sole', mix(bd, '#707880', 0.35));
  fill('glove', '#f1f1ec');
  clip('glove', (x, y, w, h) => {
    const gc = far(S, '#f1f1ec') > 90 ? S : far(P, '#f1f1ec') > 90 ? P : '#2a3040';
    g.fillStyle = gc; g.fillRect(x, y, w, h * 0.2); g.beginPath(); g.roundRect(x + 3, y + h * 0.27, w * 0.5 - 6, h * 0.25, 4); g.fill();
    g.fillStyle = '#c4c9d0'; g.fillRect(x + w * 0.5, y + h * 0.22, w * 0.5, h); g.fillStyle = mix(gc, BLACK, 0.4); g.fillRect(x, y + h * 0.19, w, 1.6);
    for (const b of [0.02, 0.52]) for (let i = 1; i < 4; i++) { const px = x + 2 + (b + 0.46 * i / 4) * (w - 4); stroke('#1c2030', 1.5, 0.6, (q) => { q.moveTo(px, y + h * 0.56); q.lineTo(px, y + h); }); }
  });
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
