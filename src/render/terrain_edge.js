// 지형 가장자리 (LOOK, 2026-12): 벽·바닥 덩어리의 윤곽·갓돌·밑동과 테마별 발판을 코드로 그린다 — tiles.js 가 청크를 구울 때만 부른다 (프레임 비용 0).
//
//   const E = new TerrainEdge(tr)       tr = TileRenderer (map · stage · style · isSolid 를 읽는다)
//   E.warm()                            방을 불러올 때: 음영 띠·그림자용 작은 캔버스를 미리 만든다 (도중에 새 캔버스·그라데이션 0)
//   E.body(ctx, r)                      벽 몸통 (스테이지 텍스처; 384 px 기둥마다 좌우를 바꿔 반복 티를 줄인다) + 튀어나온 돌
//   E.edges(ctx, r)                     깎인 윤곽 · 경사면 빛/그늘 · 갓돌 · 기둥 밑동 · 아래로 늘어진 것
//   E.ledges(ctx, r)                    한 방향 발판
//   E.shade(ctx, r, depth, open)        뒤 그림에 떨어지는 부드러운 그림자 + 벽 안쪽 깊이 (한 번에)
//   E.spikes(ctx, tx, ty)               가시 한 칸
//   r = 굽는 타일 범위 { x0, y0, x1, y1 } (끝 제외). ctx 는 세계 좌표로 옮겨 둔 상태.
//
// 규칙
//  · 충돌·딛는 선은 그대로다: 갓돌·발판의 밝은 윗선은 언제나 타일 윗선(y = ty·48)에 있다. 윤곽은 옆·아래로만 몇 px 깎이거나 튀어나온다.
//  · 모든 모양은 세계 좌표의 해시로 정한다 → 이웃 청크가 따로 구워도 이음매가 맞고, 벽이 부서져도 다시 굽지 않은 청크와 어긋나지 않는다.
//  · 숨은 비밀 벽(FAKE)은 isSolid 가 벽으로 답하므로 여느 벽과 똑같이 그려진다 (비밀이 새지 않는다).
//  · 저사양(tier low): 그림자 한 겹, 늘어진 것·이음새 없음.
import { TILE, game } from '../core/game.js';
import { T } from '../core/physics.js';
import { assets } from '../core/assets.js';
import { rgba, mix, hexToRgb, TAU } from '../core/math.js';

const S = TILE, CELL = 8 * TILE;   // 텍스처 한 주기 = 512 px × 0.75 = 8 타일
/** 0..1 해시 (세계 타일·칸 번호 → 늘 같은 값) */
export function eh(a, b, s = 0) {
  let n = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul(s | 0, 1274126177);
  n = Math.imul(n ^ (n >>> 13), 1103515245); n ^= n >>> 16;
  return (n >>> 0) / 4294967296;
}
const mod = (a, n) => ((a % n) + n) % n;

/**
 * 테마 → 모양. cap: 갓(윗면) · ledge: 발판 · prof: 옆·아래 윤곽 [종류, 한 토막 길이, 튀어나옴/깎임 px] · hang: 아래로 늘어진 것
 * trim: 갓·발판의 얇은 상감 줄 색 · joint: 큰 돌 이음새 · rim: 아래 가장자리에 비치는 빛 (균열·공허)
 */
const SPEC = {
  village:   { cap: 'beam',  ledge: 'plank', prof: ['block', 48, 3], hang: null },
  town:      { cap: 'turf',  ledge: 'plank', prof: ['rough', 11, 3], hang: 'root' },
  graveyard: { cap: 'turf',  ledge: 'slab',  prof: ['rough', 12, 3.4], hang: 'root', joint: 1 },
  gate:      { cap: 'stone', ledge: 'slab',  prof: ['block', 24, 2.4], hang: null },
  arena:     { cap: 'stone', ledge: 'slab',  prof: ['block', 24, 2.4], hang: null },
  hall:      { cap: 'stone', ledge: 'slab',  prof: ['block', 48, 2], hang: null, trim: '#c89a4a', joint: 1 },
  catacombs: { cap: 'bone',  ledge: 'bone',  prof: ['round', 17, 4], hang: null },
  library:   { cap: 'beam',  ledge: 'shelf', prof: ['block', 48, 1.6], hang: null, trim: '#a8803c' },
  alchemy:   { cap: 'stone', ledge: 'grate', prof: ['block', 24, 2.4], hang: 'drip', metal: '#a86a3c' },
  waterway:  { cap: 'stone', ledge: 'slab',  prof: ['block', 25, 2.6], hang: 'moss' },
  clock:     { cap: 'plate', ledge: 'grate', prof: ['block', 48, 1.2], hang: null, metal: '#c89a48' },
  spire:     { cap: 'snow',  ledge: 'ice',   prof: ['block', 24, 2.6], hang: 'icicle' },
  chapel:    { cap: 'stone', ledge: 'slab',  prof: ['block', 48, 2], hang: null, trim: '#c08a42', joint: 1 },
  throne:    { cap: 'stone', ledge: 'slab',  prof: ['block', 48, 2], hang: null, trim: '#d8a850', joint: 1 },
  abyss:     { cap: 'rock',  ledge: 'shard', prof: ['rough', 13, 4], hang: 'spur', rim: '#b04cff' },
  mirror:    { cap: 'stone', ledge: 'slab',  prof: ['block', 31, 2.2], hang: null, trim: '#c4d6ea' },
  forge:     { cap: 'plate', ledge: 'grate', prof: ['block', 48, 1.4], hang: null, metal: '#9a7460', hot: '#ff7a2a', lit: '#ffdcb4' },
  sunken:    { cap: 'stone', ledge: 'coral', prof: ['round', 16, 3.6], hang: 'weed' },
  sky:       { cap: 'stone', ledge: 'cloud', prof: ['block', 48, 2], hang: null, trim: '#d8ac50' },
  nightmare: { cap: 'flesh', ledge: 'flesh', prof: ['round', 22, 4], hang: 'sinew' },
  blight:    { cap: 'bark',  ledge: 'root',  prof: ['rough', 15, 4], hang: 'root' },
  void:      { cap: 'rock',  ledge: 'shard', prof: ['rough', 14, 4], hang: 'spur', rim: '#c4b4ff' },
};
// 결을 섞는 법: 숫자 = 이음매 격자(px) — 8 타일마다 격자의 배수만큼 밀어 쓴다 (경계가 돌 이음매에 놓인다) · 0 = 그대로 (해골·산호처럼 거울이 티 나는 것) · 없음 = 좌우 거울
const GRID = { 'tex/tex_castle_stone': 96, 'tex/tex_lab': 96, 'tex/tex_ice': 96, 'tex/tex_brass': 96, 'tex/tex_mirror': 128, 'tex/tex_sky_marble': 192, 'tex/tex_bone': 0, 'tex/tex_coral': 0 };
const FLIP_Y = new Set(['tex/tex_marble', 'tex/tex_blood_marble', 'tex/tex_void', 'tex/tex_abyss']);   // 위아래가 없는 결
const OVER = { stone: 4, turf: 5, beam: 5, bone: 5, plate: 3, snow: 5, rock: 4, flesh: 5, bark: 6 };   // 갓이 옆으로 나오는 폭
const CAP_H = { stone: 14, turf: 11, beam: 15, bone: 13, plate: 11, snow: 9, rock: 10, flesh: 12, bark: 12 };

let TINT_CV = null;

export class TerrainEdge {
  constructor(tr) {
    this.tr = tr;
    this.spec = SPEC[tr.stage.theme] ?? SPEC.gate;
    const st = tr.style;
    this.lit = this.spec.lit ?? mix(st.top, '#ffffff', 0.28);      // 딛는 선의 빛
    this.face = mix(st.base, st.top, 0.45);       // 갓·발판의 바탕 물감
    this.dark = mix(st.edge, '#000000', 0.35);
    this.edge = st.edge;
    this.tinted = [false, false]; this.tintP = [null, null];
    this.seed = eh(tr.stage.id?.charCodeAt?.(1) ?? 1, tr.stage.id?.charCodeAt?.(2) ?? 2, 77) * 1e5 | 0;
  }
  get low() { return game?.tier === 'low'; }

  // ───────────────────────── 미리 만들기 ─────────────────────────
  warm() {
    if (this.strips || typeof document === 'undefined') return;
    // 음영 띠: [0] 왼면 빛 (→ 옅어짐) · [1] 오른면 그늘 (← 짙음) · [2] 아랫면 그늘 (아래로 짙음) · [3] 갓 밑 그림자 (위에서 아래로 옅음)
    const c = document.createElement('canvas'); c.width = S * 6; c.height = S;
    const g = c.getContext('2d');
    const lin = (i, x0, y0, x1, y1, stops) => {
      const gr = g.createLinearGradient(i * S + x0, y0, i * S + x1, y1);
      for (const [p, col] of stops) gr.addColorStop(p, col);
      g.fillStyle = gr; g.fillRect(i * S, 0, S, S);
    };
    const L = this.lit, D = this.dark;
    lin(0, 0, 0, 22, 0, [[0, rgba(L, 0.2)], [0.35, rgba(L, 0.09)], [1, rgba(L, 0)]]);
    lin(1, S, 0, S - 26, 0, [[0, rgba(D, 0.62)], [0.4, rgba(D, 0.3)], [1, rgba(D, 0)]]);
    lin(2, 0, S, 0, S - 24, [[0, rgba(D, 0.72)], [0.45, rgba(D, 0.32)], [1, rgba(D, 0)]]);
    lin(3, 0, 0, 0, 15, [[0, rgba(D, 0.62)], [1, rgba(D, 0)]]);
    // [4]·[5] 벽 밑동 구석의 어둠 (왼 아래 · 오른 아래에서 둥글게)
    for (const [i, x] of [[4, 0], [5, S]]) { const gr = g.createRadialGradient(i * S + x, S, 0, i * S + x, S, 46); gr.addColorStop(0, rgba(D, 0.66)); gr.addColorStop(0.45, rgba(D, 0.3)); gr.addColorStop(1, rgba(D, 0)); g.fillStyle = gr; g.fillRect(i * S, 0, S, S); }
    this.strips = c;
    this.tintCv = TINT_CV ??= [0, 1].map(() => { const b = document.createElement('canvas'); b.width = b.height = 0; return b; });   // 페이지에 두 장뿐 (방이 바뀌면 다시 칠한다)
    const m = document.createElement('canvas'); m.width = m.height = (16 + 4) * 4;   // 그림자 본: 타일당 4 px, 둘레 2 칸
    this.shCtx = m.getContext('2d', { willReadFrequently: true });
  }

  // ───────────────────────── 도우미 ─────────────────────────
  /** 방 위아래 바깥은 벽이 이어진 것으로 본다 (방 경계에는 가장자리를 그리지 않는다) */
  sol(tx, ty) { return ty < 0 || ty >= this.tr.map.h ? true : this.tr.isSolid(tx, ty); }
  one(tx, ty) {
    const m = this.tr.map;
    if (tx < 0 || ty < 0 || tx >= m.w || ty >= m.h) return false;
    const i = ty * m.w + tx;
    return m.tiles[i] === T.ONEWAY && !this.tr.phaseIdx.has(i) && !this.tr.sec.mask[i];
  }
  /** 지금 경로를 스테이지 텍스처로 칠한다 (세계 원점 정렬) + 물감 한 겹 */
  tex(ctx, pat, sc, tint, a, ox = 0, oy = 0) {
    if (pat) { pat.setTransform?.(new DOMMatrix().translateSelf(ox, oy).scaleSelf(sc, sc)); ctx.fillStyle = pat; ctx.fill(); ctx.fillStyle = rgba(tint, a); ctx.fill(); }
    else { ctx.fillStyle = tint; ctx.fill(); }
  }
  /** 윤곽의 어긋남 px (+ 튀어나옴, − 깎임): side 0 왼 · 1 오른 · 2 아래. k = 세계 좌표의 토막 번호 */
  off(side, line, k) {
    const [kind, , amp] = this.spec.prof;
    const h = eh(line * 4 + side, k, this.seed);
    if (kind === 'block') return h < 0.3 ? 0 : (h - 0.3) / 0.7 * amp * 1.5 - amp * 0.7;
    return h * amp * 1.5 - amp;
  }

  // ───────────────────────── 몸통 ─────────────────────────
  /** 벽 몸통용 패턴: 물감을 미리 입힌 텍스처 사본 (방을 불러올 때 만든 캔버스에 한 번 — 타일마다 두 번 칠하지 않는다). 사본을 못 만들면 원래 패턴 */
  wallPat(ctx, a) {
    const raw = a ? this.tr._bpat2 : this.tr._bpat1, t = this.tr.stage, img = raw && assets.get(a ? t.tex2 || t.tex : t.tex);
    this.tinted[a] = false;
    if (!img || !this.tintCv) return raw;
    const e = this.tintP[a];
    if (e?.img === img) { this.tinted[a] = true; return e.pat; }
    const c = this.tintCv[a]; c.width = img.width; c.height = img.height;
    const g = c.getContext('2d'); g.drawImage(img, 0, 0); g.fillStyle = rgba(this.tr.style.base, 0.42); g.fillRect(0, 0, c.width, c.height);
    const pat = ctx.createPattern(c, 'repeat');
    if (!pat) return raw;
    this.tintP[a] = { img, pat }; this.tinted[a] = true;
    return pat;
  }
  body(ctx, r) {
    this.warm();
    const { tr } = this, m = tr.map, st = tr.style;
    const pats = [this.wallPat(ctx, 0), this.wallPat(ctx, 1)], keys = [tr.stage.tex, tr.stage.tex2 || tr.stage.tex];
    const altAt = (tx, ty) => (m.alt[Math.min(m.h - 1, Math.max(0, ty)) * m.w + Math.min(m.w - 1, Math.max(0, tx))] ? 1 : 0);
    const prof = this.spec.prof, st0 = prof[1];
    for (let cy = Math.floor(r.y0 / 8); cy * 8 < r.y1; cy++) for (let cx = Math.floor(r.x0 / 8); cx * 8 < r.x1; cx++) {
      for (let a = 0; a < 2; a++) {
        ctx.beginPath();
        let any = false;
        for (let ty = Math.max(cy * 8, r.y0, 0); ty < Math.min(cy * 8 + 8, r.y1, m.h); ty++) {
          let run = -1;
          for (let tx = Math.max(cx * 8, r.x0, 0), e = Math.min(cx * 8 + 8, r.x1, m.w); tx <= e; tx++) {
            const on = tx < e && tr.isSolid(tx, ty) && altAt(tx, ty) === a;
            if (on && run < 0) run = tx;
            else if (!on && run >= 0) { ctx.rect(run * S, ty * S, (tx - run) * S, S); run = -1; any = true; }
          }
        }
        // 튀어나온 돌 (빈칸 쪽으로 몇 px): 같은 결로 한 번에
        for (let ty = Math.max(cy * 8, r.y0); ty < Math.min(cy * 8 + 8, r.y1, m.h); ty++) for (let tx = Math.max(cx * 8, r.x0); tx < Math.min(cx * 8 + 8, r.x1, m.w); tx++) {
          if (!tr.isSolid(tx, ty) || altAt(tx, ty) !== a) continue;
          for (let side = 0; side < 3; side++) {
            if (side === 0 ? this.sol(tx - 1, ty) : side === 1 ? this.sol(tx + 1, ty) : this.sol(tx, ty + 1)) continue;
            if ((tx === 0 && side === 0) || (tx === m.w - 1 && side === 1)) continue;
            const p0 = side === 2 ? tx * S : ty * S, line = side === 2 ? ty : tx;
            for (let k = Math.floor(p0 / st0); k * st0 < p0 + S; k++) {
              const o = this.off(side, line, k);
              if (o <= 0.4) continue;
              const u = Math.max(p0, k * st0), v = Math.min(p0 + S, k * st0 + st0);
              if (prof[0] === 'round') {
                const cu = (k + 0.5) * st0, rr = st0 * 0.56;
                if (cu < p0 || cu >= p0 + S) continue;
                if (side === 2) { ctx.moveTo(cu + rr, ty * S + S); ctx.ellipse(cu, ty * S + S, rr, o + 1.5, 0, 0, Math.PI); }
                else { const X = side ? tx * S + S : tx * S; ctx.moveTo(X, cu - rr); ctx.ellipse(X, cu, o + 1.5, rr, 0, -Math.PI / 2, Math.PI / 2, side === 0); }
                ctx.closePath();
              } else {
                const c = prof[0] === 'block' ? 1.2 : Math.min(4, (v - u) * 0.3);
                const X = side === 0 ? tx * S : side === 1 ? tx * S + S : 0, s = side === 0 ? -1 : 1;
                if (side === 2) { ctx.moveTo(u, ty * S + S); ctx.lineTo(u + c, ty * S + S + o); ctx.lineTo(v - c, ty * S + S + o); ctx.lineTo(v, ty * S + S); }
                else { ctx.moveTo(X, u); ctx.lineTo(X + s * o, u + c); ctx.lineTo(X + s * o, v - c); ctx.lineTo(X, v); }
                ctx.closePath();
              }
            }
          }
          any = true;
        }
        if (!any) continue;
        const pat = pats[a];
        if (pat) {
          // 기둥(세로 8 타일)마다 좌우를, 위아래가 없는 결은 줄마다 위아래도 바꾼다 — 거울로 맞닿은 자리는 같은 픽셀이라 이음매가 없다
          // 큰 돌 이음새가 있는 테마(joint)는 거울 대신 칸마다 다른 자리의 결을 쓴다 (경계는 이음새 줄이 덮는다 — 거울 무늬가 나비처럼 보이지 않게)
          const grid = GRID[keys[a]], shift = grid === undefined && !!this.jointed(a) && !this.low, q = shift ? 1 : grid || 0;
          const mir = grid === undefined && !shift, fx = mir && eh(cx, 3, this.seed) < 0.5, fy = mir && FLIP_Y.has(keys[a]) && eh(cy, 5, this.seed) < 0.5;
          const sx = q ? Math.floor(eh(cx, cy, 6) * CELL / q) * q : 0, sy = q ? Math.floor(eh(cx, cy, 7) * CELL / q) * q : 0;
          pat.setTransform?.(new DOMMatrix([fx ? -0.75 : 0.75, 0, 0, fy ? -0.75 : 0.75, (fx ? cx + 1 : cx) * CELL + sx, (fy ? cy + 1 : cy) * CELL + sy]));
          ctx.fillStyle = pat; ctx.fill();
          if (!this.tinted[a]) { ctx.fillStyle = rgba(st.base, 0.42); ctx.fill(); }
        } else { ctx.fillStyle = a ? mix(st.base, '#000000', 0.15) : st.base; ctx.fill(); }
      }
    }
    if (this.low) return;
    // 큰 돌 이음새 (결만 있는 텍스처: 대리석·묘지 돌)
    if (this.spec.joint) this.joints(ctx, r);
  }
  /** 큰 돌 이음새를 넣는 결인가 (흙은 아니다). a = 보조 텍스처 */
  jointed(a) { const t = this.tr.stage; return this.spec.joint && !/dirt|castle|wood/.test(a ? t.tex2 || t.tex : t.tex); }
  joints(ctx, r) {
    const tr = this.tr, m = tr.map;
    ctx.beginPath();
    const seg = [];
    for (let ty = Math.max(0, r.y0); ty < Math.min(m.h, r.y1); ty++) for (let tx = Math.max(0, r.x0); tx < Math.min(m.w, r.x1); tx++) {
      if (!tr.isSolid(tx, ty) || !this.jointed(m.alt[ty * m.w + tx])) continue;
      const x = tx * S, y = ty * S;
      if (ty % 2 === 0 && this.sol(tx, ty - 1)) seg.push(x, y + (eh(tx, ty, 21) - 0.5), x + S, y + (eh(tx + 1, ty, 21) - 0.5));
      const row = Math.floor(ty / 2), jx = mod(tx + (row % 2) * 2 + Math.floor(eh(row, 1, 22) * 4), 3 + Math.floor(eh(row, 2, 23) * 2));
      if ((jx === 0 || tx % 8 === 0) && this.sol(tx - 1, ty)) seg.push(x, y, x, y + S);
    }
    for (let i = 0; i < seg.length; i += 4) { ctx.moveTo(seg[i] + 1, seg[i + 1] + 1); ctx.lineTo(seg[i + 2] + 1, seg[i + 3] + 1); }
    ctx.strokeStyle = rgba(this.lit, 0.13); ctx.lineWidth = 1.2; ctx.stroke();
    ctx.beginPath();
    for (let i = 0; i < seg.length; i += 4) { ctx.moveTo(seg[i], seg[i + 1]); ctx.lineTo(seg[i + 2], seg[i + 3]); }
    ctx.strokeStyle = rgba(this.dark, 0.72); ctx.lineWidth = 1.8; ctx.stroke();
  }

  /** 벽 면의 큰 얼룩 0..0.2: 세계 좌표의 부드러운 잡음 (tiles.depthMap 의 타일당 1 px 어둠 지도에 더한다 → 같은 돌이 이어져 보이지 않게, 굽는 비용 0) */
  stain(tx, ty) {
    const u = tx / 3.4, v = ty / 2.6, i = Math.floor(u), j = Math.floor(v), f = u - i, g = v - j, sm = (t) => t * t * (3 - 2 * t);
    const h = (a, b) => eh(a, b, this.seed + 9), x = sm(f), y = sm(g);
    const n = (h(i, j) * (1 - x) + h(i + 1, j) * x) * (1 - y) + (h(i, j + 1) * (1 - x) + h(i + 1, j + 1) * x) * y;
    return Math.max(0, n - 0.35) * 0.42;
  }

  // ───────────────────────── 윤곽 ─────────────────────────
  edges(ctx, r) {
    const tr = this.tr, m = tr.map, sp = this.spec, [kind, st] = sp.prof, low = this.low;
    this.warm();
    const L = [], R = [], B = [], tops = [];
    for (let ty = Math.max(0, r.y0 - 1); ty < Math.min(m.h, r.y1 + 1); ty++) for (let tx = Math.max(0, r.x0 - 1); tx < Math.min(m.w, r.x1 + 1); tx++) {
      if (!tr.isSolid(tx, ty)) continue;
      if (!this.sol(tx, ty - 1)) tops.push(tx, ty);
      if (tx > 0 && !this.sol(tx - 1, ty)) L.push(tx, ty);
      if (tx < m.w - 1 && !this.sol(tx + 1, ty)) R.push(tx, ty);
      if (!this.sol(tx, ty + 1)) B.push(tx, ty);
    }
    // 면의 빛과 그늘 (벽 픽셀에만)
    ctx.save(); ctx.globalCompositeOperation = 'source-atop';
    const P = this.strips;
    for (let i = 0; i < L.length; i += 2) ctx.drawImage(P, 0, 0, 22, S, L[i] * S, L[i + 1] * S, 22, S);
    for (let i = 0; i < R.length; i += 2) ctx.drawImage(P, S * 2 - 26, 0, 26, S, R[i] * S + S - 26, R[i + 1] * S, 26, S);
    for (let i = 0; i < B.length; i += 2) ctx.drawImage(P, S * 2, S - 24, S, 24, B[i] * S, B[i + 1] * S + S - 24, S, 24);
    // 벽이 바닥과 만나는 안쪽 구석: 벽 면의 아래 구석을 둥글게 어둡게 — 덩어리가 땅에 박혀 보이게
    for (const [A, d] of [[L, -1], [R, 1]]) for (let i = 0; i < A.length; i += 2) {
      const tx = A[i], ty = A[i + 1];
      if (this.sol(tx + d, ty + 1) && ty + 1 < m.h) ctx.drawImage(P, S * (d < 0 ? 4 : 5), 0, S, S, tx * S, ty * S, S, S);
    }
    ctx.restore();
    // 깎인 자리 (뒤 그림이 비친다)
    ctx.save(); ctx.globalCompositeOperation = 'destination-out'; ctx.fillStyle = '#000'; ctx.beginPath();
    const cut = (side, tx, ty) => {
      const p0 = side === 2 ? tx * S : ty * S, line = side === 2 ? ty : tx;
      for (let k = Math.floor(p0 / st); k * st < p0 + S; k++) {
        const o = this.off(side, line, k), u = Math.max(p0, k * st), v = Math.min(p0 + S, (k + 1) * st);
        // 토막 사이의 홈
        const nk = k * st;
        if (nk > p0 && kind !== 'round') { const d = kind === 'block' ? 2.4 : 3; if (side === 2) { ctx.moveTo(nk - 2, ty * S + S + 1); ctx.lineTo(nk, ty * S + S - d); ctx.lineTo(nk + 2, ty * S + S + 1); } else { const X = side ? tx * S + S : tx * S, s = side ? 1 : -1; ctx.moveTo(X + s, nk - 2); ctx.lineTo(X - s * d, nk); ctx.lineTo(X + s, nk + 2); } ctx.closePath(); }
        if (o >= -0.4) continue;
        const c = kind === 'block' ? 1.4 : Math.min(5, (v - u) * 0.4), q = -o;
        if (side === 2) { const Y = ty * S + S; ctx.moveTo(u, Y + 1); ctx.lineTo(u + c, Y - q); ctx.lineTo(v - c, Y - q); ctx.lineTo(v, Y + 1); }
        else { const X = side ? tx * S + S : tx * S, s = side ? 1 : -1; ctx.moveTo(X + s, u); ctx.lineTo(X - s * q, u + c); ctx.lineTo(X - s * q, v - c); ctx.lineTo(X + s, v); }
        ctx.closePath();
      }
    };
    for (let i = 0; i < L.length; i += 2) cut(0, L[i], L[i + 1]);
    for (let i = 0; i < R.length; i += 2) cut(1, R[i], R[i + 1]);
    for (let i = 0; i < B.length; i += 2) cut(2, B[i], B[i + 1]);
    // 아래 모서리의 이 빠진 자리
    for (let i = 0; i < B.length; i += 2) {
      const tx = B[i], ty = B[i + 1], Y = ty * S + S;
      if (tx > 0 && !this.sol(tx - 1, ty)) { const q = 5 + eh(tx, ty, 31) * 7; ctx.moveTo(tx * S - 6, Y + 6); ctx.lineTo(tx * S - 6, Y - q); ctx.lineTo(tx * S + 1, Y - q * 0.8); ctx.lineTo(tx * S + q * 0.45, Y - q * 0.35); ctx.lineTo(tx * S + q, Y + 6); ctx.closePath(); }
      if (tx < m.w - 1 && !this.sol(tx + 1, ty)) { const q = 5 + eh(tx, ty, 32) * 8, X = tx * S + S; ctx.moveTo(X + 6, Y + 6); ctx.lineTo(X + 6, Y - q); ctx.lineTo(X - 1, Y - q * 0.8); ctx.lineTo(X - q * 0.45, Y - q * 0.35); ctx.lineTo(X - q, Y + 6); ctx.closePath(); }
    }
    ctx.fill(); ctx.restore();
    // 모서리 선: 왼쪽은 빛, 오른쪽·아래는 어둠 — 윤곽을 따라 (한 경로에 모아 한 번씩)
    const line = (A, side) => {
      ctx.beginPath();
      for (let i = 0; i < A.length; i += 2) {
        const tx = A[i], ty = A[i + 1], p0 = side === 2 ? tx * S : ty * S, ln = side === 2 ? ty : tx;
        let first = true;
        for (let k = Math.floor(p0 / st); k * st < p0 + S; k++) {
          const o = kind === 'round' ? Math.max(-1, this.off(side, ln, k) * 0.6) : this.off(side, ln, k), u = Math.max(p0, k * st), v = Math.min(p0 + S, (k + 1) * st), c = Math.min(3, (v - u) * 0.3);
          const X = side === 2 ? 0 : side ? tx * S + S + o - 1 : tx * S - o + 1, Y = ty * S + S + o - 1;
          if (side === 2) { first ? ctx.moveTo(u, Y) : ctx.lineTo(u + c, Y); ctx.lineTo(v - c, Y); }
          else { first ? ctx.moveTo(X, u) : ctx.lineTo(X, u + c); ctx.lineTo(X, v - c); }
          first = false;
        }
      }
    };
    ctx.lineJoin = 'round';
    line(R, 1); ctx.strokeStyle = rgba(this.dark, 0.85); ctx.lineWidth = 2.4; ctx.stroke();
    line(B, 2); ctx.strokeStyle = rgba(sp.rim ?? this.dark, sp.rim ? 0.45 : 0.9); ctx.lineWidth = sp.rim ? 1.6 : 2.6; ctx.stroke();
    line(L, 0); ctx.strokeStyle = rgba(this.dark, 0.7); ctx.lineWidth = 2.6; ctx.stroke();
    ctx.save(); ctx.translate(1.6, 0); ctx.strokeStyle = rgba(this.lit, 0.34); ctx.lineWidth = 1.2; ctx.stroke(); ctx.restore();
    if (!low && sp.hang) for (let i = 0; i < B.length; i += 2) this.hang(ctx, B[i], B[i + 1]);
    this.feet(ctx, L, R);
    this.caps(ctx, tops);
  }

  /** 한두 칸 폭의 기둥인가: 양옆이 트였고 위아래로 이어진다 → { a, b } (타일 왼·오른 끝) */
  pillarAt(tx, ty) {
    if (this.sol(tx - 1, ty) && !this.sol(tx + 1, ty)) tx--;
    const b = this.sol(tx + 1, ty) ? tx + 1 : tx;
    if (this.sol(tx - 1, ty) || this.sol(b + 1, ty)) return null;
    return { a: tx, b };
  }
  /** 벽이 바닥에 닿는 곳: 기둥은 받침돌, 넓은 벽은 구석의 부스러기 */
  feet(ctx, L, R) {
    const m = this.tr.map, kind = this.spec.cap;
    const built = kind === 'stone' || kind === 'plate' || kind === 'beam';
    for (const [A, d] of [[L, -1], [R, 1]]) for (let i = 0; i < A.length; i += 2) {
      const tx = A[i], ty = A[i + 1];
      if (ty + 1 >= m.h || !this.sol(tx + d, ty + 1) || !this.sol(tx, ty + 1)) continue;
      const Y = ty * S + S, X = d < 0 ? tx * S : tx * S + S;
      const pil = this.pillarAt(tx, ty);
      if (built && pil && this.sol(tx, ty - 1)) {
        if (d > 0) continue;   // 받침은 왼쪽 끝에서 한 번
        const x0 = pil.a * S - 7, x1 = pil.b * S + S + 7;
        if (!this.sol(pil.b + 1, ty + 1)) continue;
        this.slabPiece(ctx, x0, x1, Y - 13, 13, tx, ty, 1);
        this.slabPiece(ctx, x0 + 4, x1 - 4, Y - 20, 7, tx, ty + 1, 0.7);
        continue;
      }
      if (this.low) continue;
      // 구석에 쌓인 부스러기 (결 그대로, 바닥 선 위로 3–9 px)
      const n = 2 + Math.floor(eh(tx, ty, 41 + d) * 3);
      ctx.beginPath();
      for (let k = 0; k < n; k++) {
        const w = 5 + eh(tx * 7 + k, ty, 43 + d) * 8, h = 4 + eh(tx * 7 + k, ty, 44 + d) * (7 - k), cx = X + d * (2 + k * 7 + eh(tx * 7 + k, ty, 45) * 3);
        ctx.moveTo(cx - w / 2, Y + 1); ctx.lineTo(cx - w * 0.42, Y - h * 0.6); ctx.lineTo(cx - w * 0.1, Y - h); ctx.lineTo(cx + w * 0.34, Y - h * 0.75); ctx.lineTo(cx + w / 2, Y + 1); ctx.closePath();
      }
      this.tex(ctx, this.tr._bpat1, 0.5, this.face, 0.35);
      ctx.strokeStyle = rgba(this.dark, 0.75); ctx.lineWidth = 1; ctx.stroke();
    }
  }
  /** 다듬은 돌판 하나 (받침·갓) */
  slabPiece(ctx, x0, x1, y, h, a, b, lit = 1) {
    ctx.beginPath(); ctx.moveTo(x0 + 1.5, y); ctx.lineTo(x1 - 1.5, y); ctx.lineTo(x1, y + 2); ctx.lineTo(x1 - eh(a, b, 51) * 2, y + h); ctx.lineTo(x0 + eh(a, b, 52) * 2, y + h); ctx.lineTo(x0, y + 2); ctx.closePath();
    this.tex(ctx, this.tr._bpat1, 0.5, this.face, 0.42, eh(a, b, 53) * 200, 0);
    ctx.fillStyle = rgba(this.dark, 0.35); ctx.fillRect(x0 + 1, y + h * 0.6, x1 - x0 - 2, h * 0.4);
    ctx.fillStyle = rgba(this.dark, 0.3); ctx.fillRect(x1 - (x1 - x0) * 0.22, y + 1, (x1 - x0) * 0.22 - 1, h - 1);
    ctx.fillStyle = rgba(this.lit, 0.55 * lit); ctx.fillRect(x0 + 1.5, y, x1 - x0 - 3, 1.6);
    ctx.strokeStyle = rgba(this.dark, 0.85); ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(x0, y + 2); ctx.lineTo(x0 + 0.6, y + h - 0.6); ctx.lineTo(x1 - 0.6, y + h - 0.6); ctx.lineTo(x1, y + 2); ctx.stroke();
  }

  // ───────────────────────── 갓 (윗면) ─────────────────────────
  caps(ctx, tops) {
    // 한 줄로 이어진 윗면마다
    for (let i = 0; i < tops.length;) {
      const ty = tops[i + 1]; let a = tops[i], b = a; i += 2;
      while (i < tops.length && tops[i + 1] === ty && tops[i] === b + 1) { b = tops[i]; i += 2; }
      const endL = a > 0 && !this.sol(a - 1, ty), endR = b < this.tr.map.w - 1 && !this.sol(b + 1, ty);
      this.cap(ctx, a, b, ty, endL, endR);
    }
  }
  cap(ctx, a, b, ty, endL, endR) {
    const kind = this.spec.cap, y = ty * S, H = CAP_H[kind], over = OVER[kind];
    const pil = endL && endR && b - a < 2 && this.sol(a, ty + 1) ? 3 : 0;   // 외기둥은 갓이 더 넓다
    const x0 = a * S - (endL ? over + pil : 0), x1 = b * S + S + (endR ? over + pil : 0);
    // 갓 밑 그림자 (벽 면에)
    ctx.save(); ctx.globalCompositeOperation = 'source-atop';
    ctx.drawImage(this.strips, S * 3, 0, S, 15, a * S, y + H - 1, (b - a + 1) * S, 15);
    ctx.restore();
    const col = this.tr._bpat1;
    switch (kind) {
      case 'stone': this.stones(ctx, x0, x1, y, H, ty, 62, 22, endL, endR); break;
      case 'beam': this.boards(ctx, x0, x1, y, H, ty, 190, endL, endR); break;
      case 'plate': {
        ctx.beginPath(); ctx.rect(x0, y, x1 - x0, H);
        this.tex(ctx, col, 0.75, this.face, 0.4);
        this.bandLight(ctx, x0, x1, y, H);
        ctx.fillStyle = rgba(this.dark, 0.8); ctx.beginPath();
        for (let k = Math.ceil((x0 + 4) / 24); k * 24 < x1 - 3; k++) { ctx.moveTo(k * 24 + 2, y + 6.5); ctx.arc(k * 24, y + 6.5, 2.4, 0, TAU); }
        ctx.fill(); ctx.fillStyle = rgba(this.lit, 0.8); ctx.beginPath();
        for (let k = Math.ceil((x0 + 4) / 24); k * 24 < x1 - 3; k++) { ctx.moveTo(k * 24 + 1, y + 5.8); ctx.arc(k * 24 - 0.4, y + 5.8, 1.4, 0, TAU); }
        ctx.fill();
        ctx.fillStyle = rgba(this.dark, 0.85); for (let k = Math.ceil(x0 / 144); k * 144 < x1; k++) ctx.fillRect(k * 144 - 1 + 12, y + 1, 1.6, H - 1);
        break;
      }
      default: this.soft(ctx, kind, x0, x1, y, H, ty, endL, endR);
    }
    this.walkLine(ctx, x0 + (endL ? 2 : 0), x1 - (endR ? 2 : 0), y);
  }
  /** 딛는 선: 어느 테마든 같은 자리(타일 윗선)의 밝은 두 줄 */
  walkLine(ctx, x0, x1, y, a = 1) {
    ctx.fillStyle = rgba(this.lit, 0.78 * a); ctx.fillRect(x0, y, x1 - x0, 1.6);
    ctx.fillStyle = rgba(this.lit, 0.26 * a); ctx.fillRect(x0, y + 1.6, x1 - x0, 2.4);
  }
  bandLight(ctx, x0, x1, y, H) {
    ctx.fillStyle = rgba(this.lit, 0.12); ctx.fillRect(x0, y, x1 - x0, H * 0.45);
    ctx.fillStyle = rgba(this.dark, 0.34); ctx.fillRect(x0, y + H * 0.62, x1 - x0, H * 0.38);
    ctx.fillStyle = rgba(this.dark, 0.9); ctx.fillRect(x0, y + H - 1.6, x1 - x0, 1.8);
  }
  /** 갓돌 한 줄: 폭이 다른 돌들. 이음매는 세계 좌표의 해시 → 청크·부서진 벽과 무관하게 같은 자리 */
  stones(ctx, x0, x1, y, H, ty, W, jit, endL, endR) {
    const J = (k) => k * W + (eh(k, ty, 61) - 0.5) * jit * 2;
    const cuts = [];
    for (let k = Math.floor(x0 / W) - 1; k * W < x1 + W; k++) { const j = J(k); if (j > x0 + 14 && j < x1 - 14) cuts.push(j); }
    cuts.push(x1);
    ctx.beginPath();
    let u = x0; const st = [];
    for (let i = 0; i < cuts.length; i++) {
      const v = cuts[i], id = Math.round(v / 7), h = H - 1 + (eh(id, ty, 62) - 0.5) * 5;
      const c1 = 1 + eh(id, ty, 63) * 3, c2 = 1 + eh(id, ty, 64) * 4, e0 = i === 0 && endL, e1 = i === cuts.length - 1 && endR;
      const g0 = e0 ? 0 : i === 0 ? 0 : 0.8, g1 = e1 ? 0 : i === cuts.length - 1 ? 0 : 0.8;
      ctx.moveTo(u + g0 + (e0 ? 2 : 0.6), y); ctx.lineTo(v - g1 - (e1 ? 2 : 0.6), y);
      ctx.lineTo(v - g1, y + 2.5); ctx.lineTo(v - g1 - (e1 ? c2 * 0.5 : 0), y + h - c2); ctx.lineTo(v - g1 - c2, y + h);
      ctx.lineTo(u + g0 + c1, y + h); ctx.lineTo(u + g0 + (e0 ? c1 * 0.5 : 0), y + h - c1); ctx.lineTo(u + g0, y + 2.5); ctx.closePath();
      st.push(u + g0, v - g1, h, id); u = v;
    }
    this.tex(ctx, this.tr._bpat1, 0.6, this.face, 0.46);
    ctx.strokeStyle = rgba(this.dark, 0.8); ctx.lineWidth = 1.3; ctx.stroke();
    for (let i = 0; i < st.length; i += 4) {
      const [p, q, h, id] = [st[i], st[i + 1], st[i + 2], st[i + 3]], t = eh(id, ty, 66);
      ctx.fillStyle = t < 0.5 ? rgba(this.dark, 0.05 + t * 0.3) : rgba(this.lit, (t - 0.5) * 0.2); ctx.fillRect(p + 1, y + 1, q - p - 2, h - 2);   // 돌마다 다른 밝기
      ctx.fillStyle = rgba(this.dark, 0.32); ctx.fillRect(p + 2, y + h * 0.62, q - p - 4, h * 0.36);
      ctx.fillStyle = rgba(this.lit, 0.3); ctx.fillRect(p + 1, y + 2, 1.2, h * 0.6);
    }
    if (this.spec.trim) {
      ctx.fillStyle = rgba(this.dark, 0.6); ctx.fillRect(x0 + 3, y + H * 0.5, x1 - x0 - 6, 2.4);
      ctx.fillStyle = rgba(this.spec.trim, 0.72); ctx.fillRect(x0 + 3, y + H * 0.5, x1 - x0 - 6, 1.3);
    }
  }
  /** 나무 보: 긴 널 몇 장 + 못 + 끝 단면 */
  boards(ctx, x0, x1, y, H, ty, W, endL, endR) {
    ctx.beginPath(); ctx.rect(x0, y, x1 - x0, H - 1);
    const t = this.tr.stage, wood = !/wood/.test(t.tex) && /wood/.test(t.tex2 ?? '') ? this.tr._bpat2 : this.tr._bpat1;
    this.tex(ctx, wood, 0.5, this.face, 0.42, eh(ty, 7, 73) * 300, y - 12);
    this.bandLight(ctx, x0, x1, y, H);
    for (let k = Math.floor(x0 / W); k * W < x1; k++) {
      const j = k * W + eh(k, ty, 71) * W * 0.6;
      if (j < x0 + 18 || j > x1 - 18) continue;
      ctx.fillStyle = rgba(this.dark, 0.9); ctx.fillRect(j - 1, y + 1, 2, H - 1);
      ctx.fillStyle = rgba(this.lit, 0.3); ctx.fillRect(j + 1, y + 2, 1.2, H - 4);
      ctx.fillStyle = rgba(this.dark, 0.95); ctx.fillRect(j - 7, y + 5, 2, 2); ctx.fillRect(j + 6, y + 6, 2, 2);
    }
    for (const [on, x, d] of [[endL, x0, 1], [endR, x1, -1]]) if (on) this.endGrain(ctx, x, y, d, H, ty);
  }
  endGrain(ctx, x, y, d, H, ty) {
    const X = d > 0 ? x : x - 7;
    ctx.fillStyle = mix(this.face, '#d8a870', 0.34); ctx.fillRect(X, y + 0.5, 7, H - 1.5);
    ctx.strokeStyle = rgba(this.dark, 0.55); ctx.lineWidth = 1; ctx.beginPath();
    ctx.ellipse(X + 3.5, y + H * 0.5, 2.4, H * 0.32, 0, 0, TAU); ctx.moveTo(X + 3.5, y + H * 0.35); ctx.lineTo(X + 3.5 + (eh(ty, Math.round(x), 72) - 0.5) * 3, y + H * 0.7); ctx.stroke();
    ctx.fillStyle = rgba(this.dark, 0.85); ctx.fillRect(d > 0 ? X + 7 : X - 1, y + 1, 1.2, H - 2);
    ctx.fillStyle = rgba(this.dark, 0.25); ctx.fillRect(X, y + H * 0.55, 7, H * 0.4);
  }
  /** 손으로 다듬지 않은 갓: 잔디·눈·뼈·바위·살·나무껍질 — 아래 가장자리가 들쭉날쭉한 띠 */
  soft(ctx, kind, x0, x1, y, H, ty, endL, endR) {
    const step = kind === 'turf' ? 7 : kind === 'snow' ? 13 : kind === 'bone' ? 15 : 11;
    const dep = (k) => H * (0.55 + eh(k, ty, 81) * 0.75);
    ctx.beginPath();
    ctx.moveTo(x0 + (endL ? 3 : 0), y); ctx.lineTo(x1 - (endR ? 3 : 0), y);
    if (endR) { ctx.quadraticCurveTo(x1 + 1, y + 1, x1, y + 6); ctx.lineTo(x1 - 2, y + H * 0.9); } else ctx.lineTo(x1, y + dep(Math.floor(x1 / step)));
    for (let k = Math.floor((x1 - 1) / step); k * step > x0 + 2; k--) {
      const x = k * step, d = dep(k);
      if (x > x1 - 2) continue;
      if (kind === 'turf' || kind === 'rock' || kind === 'bark') { ctx.lineTo(x + step * 0.3, y + d); ctx.lineTo(x, y + d * (kind === 'turf' ? 0.45 : 0.7)); }
      else ctx.quadraticCurveTo(x + step * 0.5, y + d * 1.35, x, y + d * 0.72);
    }
    if (endL) { ctx.lineTo(x0 + 2, y + H * 0.9); ctx.lineTo(x0, y + 6); ctx.quadraticCurveTo(x0 - 1, y + 1, x0 + 3, y); } else ctx.lineTo(x0, y + dep(Math.floor(x0 / step)));
    ctx.closePath();
    const P = this.tr._bpat1;
    if (kind === 'turf') {
      ctx.fillStyle = mix(this.tr.style.top, '#1c2a16', 0.42); ctx.fill();
      ctx.strokeStyle = rgba('#0c140a', 0.7); ctx.lineWidth = 1.2; ctx.stroke();
      ctx.fillStyle = rgba(this.lit, 0.2); ctx.fillRect(x0 + 3, y + 1, x1 - x0 - 6, 4);
      // 잎 끝: 띠 안의 밝은 줄 + 띠 위로 솟은 풀
      ctx.beginPath();
      for (let k = Math.ceil(x0 / 5); k * 5 < x1; k++) { const h = eh(k, ty, 82); ctx.moveTo(k * 5, y + 2 + h * 3); ctx.lineTo(k * 5 + (h - 0.5) * 5, y + 5 + h * 6); }
      ctx.strokeStyle = rgba(this.lit, 0.24); ctx.lineWidth = 1.1; ctx.stroke();
      ctx.beginPath();
      for (let k = Math.ceil((x0 + 2) / 6); k * 6 < x1 - 2; k++) { const h = eh(k, ty, 83); if (h > 0.62) continue; const L = 3 + h * 9, w = (eh(k, ty, 84) - 0.5) * 7; ctx.moveTo(k * 6 - 1.2, y + 1); ctx.quadraticCurveTo(k * 6 + w * 0.2, y - L * 0.6, k * 6 + w, y - L); ctx.quadraticCurveTo(k * 6 + w * 0.5, y - L * 0.4, k * 6 + 1.4, y + 1); }
      ctx.fillStyle = mix(this.tr.style.top, '#26381c', 0.3); ctx.fill();
      return;
    }
    if (kind === 'snow') {
      ctx.fillStyle = '#c9deee'; ctx.fill();
      ctx.strokeStyle = 'rgba(60,96,130,0.55)'; ctx.lineWidth = 1.2; ctx.stroke();
      ctx.fillStyle = 'rgba(250,253,255,0.8)'; ctx.fillRect(x0 + 3, y, x1 - x0 - 6, 3.4);
      ctx.beginPath(); for (let k = Math.ceil((x0 + 8) / 34); k * 34 < x1 - 8; k++) { const h = eh(k, ty, 85); ctx.moveTo(k * 34 - 13, y + 1); ctx.quadraticCurveTo(k * 34, y - 2 - h * 3, k * 34 + 13, y + 1); }
      ctx.fillStyle = '#e6f2fb'; ctx.fill();
      return;
    }
    const tint = kind === 'bone' ? '#b8a884' : this.face;
    this.tex(ctx, P, kind === 'bone' ? 0.42 : 0.55, tint, kind === 'bone' ? 0.25 : 0.4);
    ctx.strokeStyle = rgba(this.dark, 0.85); ctx.lineWidth = 1.5; ctx.stroke();
    ctx.fillStyle = rgba(this.lit, 0.16); ctx.fillRect(x0 + 2, y + 1, x1 - x0 - 4, H * 0.4);
    if (this.spec.rim) { ctx.fillStyle = rgba(this.spec.rim, 0.3); ctx.fillRect(x0 + 2, y, x1 - x0 - 4, 3); }
  }

  // ───────────────────────── 아래로 늘어진 것 ─────────────────────────
  hang(ctx, tx, ty) {
    const kind = this.spec.hang, h = eh(tx, ty, 91), Y = ty * S + S - 2;
    if (h > (kind === 'icicle' ? 0.7 : kind === 'spur' ? 0.6 : 0.42)) return;
    const n = 1 + Math.floor(eh(tx, ty, 92) * (kind === 'icicle' ? 4 : 3));
    for (let k = 0; k < n; k++) {
      const x = tx * S + 6 + eh(tx, ty, 93 + k) * 36, L = 6 + eh(tx, ty, 97 + k) * (kind === 'root' || kind === 'weed' || kind === 'moss' ? 22 : 13), w = (eh(tx, ty, 101 + k) - 0.5) * 10;
      if (kind === 'icicle' || kind === 'spur') {
        const ww = 2.4 + L * 0.14;
        ctx.beginPath(); ctx.moveTo(x - ww, Y); ctx.lineTo(x + (kind === 'spur' ? w * 0.3 : 0), Y + L); ctx.lineTo(x + ww, Y); ctx.closePath();
        if (kind === 'icicle') { ctx.fillStyle = 'rgba(158,204,230,0.72)'; ctx.fill(); ctx.fillStyle = 'rgba(240,250,255,0.75)'; ctx.fillRect(x - ww * 0.4, Y, 1, L * 0.55); }
        else { ctx.fillStyle = mix(this.tr.style.base, this.edge, 0.4); ctx.fill(); ctx.strokeStyle = rgba(this.spec.rim, 0.35); ctx.lineWidth = 1; ctx.stroke(); }
      } else {
        const col = kind === 'root' ? mix('#2a2016', this.edge, 0.35) : kind === 'moss' ? '#24382c' : kind === 'weed' ? '#1e5a50' : kind === 'sinew' ? '#6a2236' : '#4e8a52';
        ctx.strokeStyle = rgba(col, kind === 'drip' ? 0.6 : 0.95); ctx.lineWidth = kind === 'drip' ? 2.4 : 1.8; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(x, Y); if (kind === 'drip') ctx.lineTo(x, Y + L * 0.7); else ctx.bezierCurveTo(x + w, Y + L * 0.35, x - w * 0.6, Y + L * 0.7, x + w * 0.5, Y + L); ctx.stroke();
        if (kind === 'root' && L > 14) { ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x + w * 0.2, Y + L * 0.45); ctx.lineTo(x + w * 0.2 + 5, Y + L * 0.7); ctx.stroke(); }
        ctx.lineCap = 'butt';
      }
    }
  }

  // ───────────────────────── 발판 ─────────────────────────
  ledges(ctx, r) {
    const m = this.tr.map, up = this.spec.ledge === 'grate' ? 7 : 1;
    this.warm();
    for (let ty = Math.max(0, r.y0 - 1); ty < Math.min(m.h, r.y1 + up); ty++) {
      for (let tx = Math.max(0, r.x0 - 2); tx < Math.min(m.w, r.x1 + 2); tx++) {
        if (!this.one(tx, ty)) continue;
        let a = tx, b = tx;
        while (b + 1 < Math.min(m.w, r.x1 + 2) && this.one(b + 1, ty)) b++;
        // 청크 밖으로 이어지는 발판은 끝이 아니다
        const contL = this.one(a - 1, ty), contR = this.one(b + 1, ty);
        const wallL = !contL && this.sol(a - 1, ty), wallR = !contR && this.sol(b + 1, ty);
        this.ledge(ctx, a, b, ty, !contL && !wallL, !contR && !wallR, wallL, wallR, r);
        tx = b;
      }
    }
  }
  ledge(ctx, a, b, ty, endL, endR, wallL, wallR, r) {
    const kind = this.spec.ledge, y = ty * S, X0 = a * S, X1 = b * S + S, P = this.tr._bpat1, D = this.dark, L = this.lit;
    const o = kind === 'grate' ? 2 : 4, x0 = X0 - (endL ? o : 0), x1 = X1 + (endR ? o : 0);
    if (kind === 'grate' && ty >= r.y1 + 1) { this.chains(ctx, a, b, ty, endL, endR); return; }
    // 받침이 놓이는 칸: 두 칸마다 + 끝 칸
    const props = [];
    for (let tx = a; tx <= b; tx++) { const e0 = tx === a && endL, e1 = tx === b && endR; if (e0 || e1 || mod(tx + Math.floor(eh(ty, 5, 110) * 3), 3) === 0) props.push(e0 && !e1 ? X0 + 13 : e1 && !e0 ? X1 - 13 : tx * S + 24); }
    switch (kind) {
      case 'plank': case 'shelf': {
        const H = kind === 'shelf' ? 13 : 14;
        for (const x of props) this.bracket(ctx, x, y + H - 2, kind === 'shelf');
        this.boards(ctx, x0, x1, y, H, ty, 128, endL, endR);
        if (kind === 'shelf') { ctx.fillStyle = rgba(D, 0.7); ctx.fillRect(x0 + 1, y + H - 1, x1 - x0 - 2, 3); ctx.fillStyle = rgba(this.spec.trim, 0.5); ctx.fillRect(x0 + 2, y + 7, x1 - x0 - 4, 1.2); }
        else for (const x of props) if (eh(Math.round(x), ty, 111) < 0.6) {   // 쇠띠
          ctx.fillStyle = '#17151a'; ctx.fillRect(x - 4, y - 0.5, 8, H + 1); ctx.fillStyle = 'rgba(170,170,190,0.35)'; ctx.fillRect(x - 4, y, 8, 1.4); ctx.fillRect(x - 4, y, 1, H);
          ctx.fillStyle = 'rgba(190,190,205,0.6)'; ctx.fillRect(x - 1, y + 5, 2, 2);
        }
        break;
      }
      case 'slab': case 'coral': case 'cloud': {
        const H = 15;
        if (kind === 'cloud') this.puffs(ctx, x0, x1, y + H - 2, ty);
        else for (const x of props) this.corbel(ctx, x, y + H - 2, ty);
        this.stones(ctx, x0, x1, y, H, ty, 74, 20, endL, endR);
        if (kind === 'coral') this.bumps(ctx, x0, x1, y + H - 1, ty);
        if (!this.low && this.spec.hang === 'root' || this.spec.hang === 'moss') this.mossDrip(ctx, x0, x1, y + 2, H, ty);
        break;
      }
      case 'grate': this.grate(ctx, x0, x1, y, a, b, ty, endL, endR, props); break;
      case 'ice': {
        for (let k = Math.ceil((x0 + 3) / 13); k * 13 < x1 - 3; k++) {
          const h = eh(k, ty, 113); if (h > 0.68) continue;
          const l = 5 + h * 22, w = 2.6 + l * 0.12;
          ctx.beginPath(); ctx.moveTo(k * 13 - w, y + 11); ctx.lineTo(k * 13 + 0.5, y + 12 + l); ctx.lineTo(k * 13 + w, y + 11); ctx.closePath();
          ctx.fillStyle = 'rgba(140,194,224,0.8)'; ctx.fill(); ctx.fillStyle = 'rgba(240,250,255,0.8)'; ctx.fillRect(k * 13 - w * 0.4, y + 11, 1, l * 0.6);
        }
        this.stones(ctx, x0, x1, y, 14, ty, 66, 20, endL, endR);
        this.soft(ctx, 'snow', x0 - 1, x1 + 1, y, 7, ty, endL, endR);
        break;
      }
      case 'bone': {
        for (const x of props) this.skull(ctx, x, y + 17, 7, eh(Math.round(x), ty, 114));
        this.bones(ctx, x0 + 3, x1 - 3, y + 11.5, 3.2, ty, 1, 0.55);
        this.bones(ctx, x0, x1, y + 4.6, 4.6, ty, 0, 1);
        break;
      }
      case 'flesh': case 'root': case 'shard': this.organic(ctx, kind, x0, x1, y, ty, endL, endR); break;
    }
    void P; void L;
    // 벽에 물린 자리의 그늘
    ctx.fillStyle = rgba(D, 0.45); if (wallL) ctx.fillRect(X0, y + 2, 5, 12); if (wallR) ctx.fillRect(X1 - 5, y + 2, 5, 12);
    this.walkLine(ctx, x0 + (endL ? 1.5 : 0), x1 - (endR ? 1.5 : 0), y, 1.12);
  }
  /** 나무 받침: 도리 끝 + 빗대 */
  bracket(ctx, x, y, fine) {
    ctx.fillStyle = mix(this.tr.style.base, this.edge, 0.25); ctx.strokeStyle = rgba(this.dark, 0.9); ctx.lineWidth = 1.2;
    ctx.beginPath();
    if (fine) { ctx.moveTo(x - 7, y); ctx.lineTo(x + 7, y); ctx.quadraticCurveTo(x + 5, y + 9, x + 1, y + 12); ctx.quadraticCurveTo(x - 1, y + 15, x - 3, y + 11); ctx.quadraticCurveTo(x - 6, y + 6, x - 7, y); }
    else { ctx.rect(x - 6, y, 12, 11); }
    ctx.closePath(); ctx.fill(); ctx.stroke();
    if (!fine) { ctx.fillStyle = mix(this.face, '#c89a64', 0.25); ctx.fillRect(x - 4.5, y + 3, 9, 6.6); ctx.strokeStyle = rgba(this.dark, 0.6); ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(x, y + 6.2, 2.6, 2, 0, 0, TAU); ctx.stroke(); }
    ctx.fillStyle = rgba(this.dark, 0.5); ctx.fillRect(x - 6, y, 12, 3);
  }
  /** 돌 까치발: 두 단으로 좁아지는 받침 */
  corbel(ctx, x, y, ty) {
    const w = 11 + eh(Math.round(x), ty, 115) * 3;
    ctx.beginPath();
    ctx.moveTo(x - w, y); ctx.lineTo(x + w, y); ctx.lineTo(x + w - 1, y + 6); ctx.lineTo(x + w * 0.62, y + 8); ctx.lineTo(x + w * 0.5, y + 15); ctx.quadraticCurveTo(x, y + 20, x - w * 0.5, y + 15); ctx.lineTo(x - w * 0.62, y + 8); ctx.lineTo(x - w + 1, y + 6); ctx.closePath();
    this.tex(ctx, this.tr._bpat1, 0.5, mix(this.tr.style.base, this.face, 0.4), 0.45);
    ctx.fillStyle = rgba(this.dark, 0.5); ctx.fillRect(x - w, y, w * 2, 4);
    ctx.fillStyle = rgba(this.dark, 0.4); ctx.fillRect(x + w * 0.1, y + 4, w * 0.42, 12);
    ctx.fillStyle = rgba(this.lit, 0.25); ctx.fillRect(x - w * 0.5, y + 8, 1.4, 7);
    ctx.strokeStyle = rgba(this.dark, 0.9); ctx.lineWidth = 1.2; ctx.stroke();
  }
  mossDrip(ctx, x0, x1, y, H, ty) {
    ctx.beginPath();
    for (let k = Math.ceil((x0 + 6) / 38); k * 38 < x1 - 6; k++) {
      const h = eh(k, ty, 116); if (h > 0.6) continue;
      const w = 7 + h * 16, l = 5 + eh(k, ty, 117) * H;
      ctx.moveTo(k * 38 - w, y - 1.5); ctx.quadraticCurveTo(k * 38 - w * 0.7, y + l * 0.5, k * 38 - w * 0.3, y + l * 0.55); ctx.quadraticCurveTo(k * 38, y + l * 1.3, k * 38 + w * 0.3, y + l * 0.5); ctx.quadraticCurveTo(k * 38 + w * 0.8, y + l * 0.6, k * 38 + w, y - 1.5); ctx.closePath();
    }
    const c = this.spec.hang === 'moss' ? '#2c5a52' : mix(this.tr.style.top, '#22361a', 0.35);
    ctx.fillStyle = rgba(c, 0.88); ctx.fill(); ctx.strokeStyle = rgba(this.dark, 0.35); ctx.lineWidth = 1; ctx.stroke();
  }
  /** 물속 돌판 밑의 산호·따개비 */
  bumps(ctx, x0, x1, y, ty) {
    for (let k = Math.ceil((x0 + 5) / 9); k * 9 < x1 - 4; k++) {
      const h = eh(k, ty, 118); if (h > 0.72) continue;
      const rr = 2.4 + h * 4.4, c = ['#6a8a86', '#c07a86', '#9a8a48', '#4a9a94'][Math.floor(eh(k, ty, 119) * 4)];
      ctx.fillStyle = mix(c, this.edge, 0.48); ctx.beginPath(); ctx.arc(k * 9, y + rr * 0.3, rr, 0, TAU); ctx.fill();
      ctx.fillStyle = rgba('#e8fff8', 0.25); ctx.beginPath(); ctx.arc(k * 9 - rr * 0.3, y - rr * 0.1, rr * 0.4, 0, TAU); ctx.fill();
    }
  }
  /** 하늘 정원: 돌판을 떠받치는 구름 */
  puffs(ctx, x0, x1, y, ty) {
    for (let pass = 0; pass < 2; pass++) {
      ctx.beginPath();
      for (let k = Math.ceil((x0 + 8) / 21); k * 21 < x1 - 6; k++) {
        const rr = 8 + eh(k, ty, 121) * 8, x = k * 21, yy = y + eh(k, ty, 122) * 5 - pass * 3;
        ctx.moveTo(x + rr, yy); ctx.ellipse(x, yy, rr * 1.25, rr * (pass ? 0.55 : 0.8), 0, 0, TAU);
      }
      ctx.fillStyle = pass ? 'rgba(238,240,250,0.62)' : 'rgba(150,160,190,0.5)'; ctx.fill();
    }
  }
  /** 쇠 격자 발판: 위아래 테 + 빗살 (사이로 뒤가 비친다) + 매단 사슬 또는 버팀대 */
  grate(ctx, x0, x1, y, a, b, ty, endL, endR, props) {
    const M = this.spec.metal, hot = this.spec.hot, hi = mix(M, '#ffffff', 0.4), lo = mix(M, '#000000', 0.62);
    const hung = this.chains(ctx, a, b, ty, endL, endR);
    ctx.fillStyle = rgba('#050407', 0.74); ctx.fillRect(x0 + 1, y + 3, x1 - x0 - 2, 11);
    ctx.beginPath();
    for (let k = Math.floor(x0 / 12); k * 12 < x1; k++) { const x = k * 12; if (x < x0 || x + 12 > x1) continue; ctx.moveTo(x, y + 13); ctx.lineTo(x + 6, y + 4); ctx.lineTo(x + 12, y + 13); }
    ctx.strokeStyle = lo; ctx.lineWidth = 3.4; ctx.stroke(); ctx.strokeStyle = mix(M, '#000000', 0.2); ctx.lineWidth = 1.7; ctx.stroke();
    ctx.fillStyle = lo; ctx.fillRect(x0, y + 12, x1 - x0, 4.4); ctx.fillStyle = mix(M, '#000000', 0.3); ctx.fillRect(x0, y + 12.4, x1 - x0, 1.8);
    if (hot) { ctx.fillStyle = rgba(hot, 0.4); ctx.fillRect(x0 + 2, y + 15, x1 - x0 - 4, 1.4); }
    ctx.fillStyle = mix(M, '#000000', 0.28); ctx.fillRect(x0, y, x1 - x0, 5); ctx.fillStyle = lo; ctx.fillRect(x0, y + 4.6, x1 - x0, 1.2);
    ctx.fillStyle = hi; ctx.fillRect(x0, y, x1 - x0, 1.6);
    for (const x of props) {
      ctx.fillStyle = lo; ctx.fillRect(x - 5, y - 0.4, 10, 17.4); ctx.fillStyle = mix(M, '#000000', 0.12); ctx.fillRect(x - 4, y + 1, 8, 15);
      ctx.fillStyle = hi; ctx.fillRect(x - 4, y + 1, 1.2, 15); ctx.fillStyle = lo; ctx.beginPath(); ctx.arc(x, y + 9, 2.2, 0, TAU); ctx.fill(); ctx.fillStyle = hi; ctx.fillRect(x - 1, y + 7.6, 1.6, 1.6);
      if (!hung) { ctx.fillStyle = lo; ctx.beginPath(); ctx.moveTo(x - 5, y + 17); ctx.lineTo(x + 5, y + 17); ctx.lineTo(x + 1.5, y + 27); ctx.lineTo(x - 1.5, y + 27); ctx.closePath(); ctx.fill(); }
    }
  }
  /** 격자 발판을 매단 사슬: 트인 끝마다 위로 7 칸 안에 천장·벽·발판이 있어야 매단다 (한쪽만 매달린 발판은 없다 → false = 버팀대) */
  chains(ctx, a, b, ty, endL, endR) {
    if (this._mover) return false;
    const m = this.tr.map, C = [];
    let A = a, B = b;
    while (this.one(A - 1, ty)) A--;
    while (B < m.w - 1 && this.one(B + 1, ty)) B++;
    for (const [tx, side] of [[A, -1], [B, 1]]) {
      if (this.sol(tx + side, ty)) continue;   // 벽에 물린 끝
      let t = ty - 1; while (t > ty - 8 && t >= 0 && !this.sol(tx, t) && !this.one(tx, t)) t--;
      if (t <= ty - 8 || t < 0) return false;
      C.push(side < 0 ? tx * S + 13 : tx * S + S - 13, this.one(tx, t) && !this.sol(tx, t) ? t * S + 15 : t * S + S - 3);
    }
    void endL; void endR;
    const y1 = ty * S;
    for (let i = 0; i < C.length; i += 2) {
      const x = C[i], y0 = C[i + 1];
      if (x < a * S - 4 || x > b * S + S + 4) continue;   // 이 조각 밖 (다른 청크가 그린다)
      ctx.lineWidth = 2.2; ctx.strokeStyle = mix(this.spec.metal, '#000000', 0.68);
      ctx.beginPath();
      for (let y = y0, k = 0; y < y1 - 3; y += 8, k++) { if (k % 2) { ctx.moveTo(x, y); ctx.lineTo(x, Math.min(y1, y + 9)); } else { ctx.moveTo(x + 2.6, y + 4.5); ctx.ellipse(x, y + 4.5, 2.6, 5, 0, 0, TAU); } }
      ctx.stroke();
      ctx.lineWidth = 0.9; ctx.strokeStyle = rgba(mix(this.spec.metal, '#ffffff', 0.15), 0.6);
      ctx.beginPath(); for (let y = y0; y < y1 - 3; y += 16) { ctx.moveTo(x - 2, y + 7); ctx.lineTo(x - 2, y + 2); } ctx.stroke();
    }
    return C.length > 0;
  }
  /**
   * 움직이는·무너지는 발판(world.drawPlatform)을 테마 발판과 같은 모양으로. 폭이 타일의 배수일 때만 그리고 true (아니면 false → 옛 그림).
   * 매 프레임 불러도 되게 그라데이션·캔버스를 만들지 않는다. p = { x, y, w, h }
   */
  mover(ctx, p, crumble = false) {
    const n = Math.round(p.w / S);
    if (!this.strips || n < 1 || Math.abs(p.w - n * S) > 1) return false;
    const seed = this.seed; this._mover = true; this.seed = seed + 5;
    ctx.save(); ctx.translate(p.x, p.y);
    try {
      this.ledge(ctx, 0, n - 1, 0, true, true, false, false, { y1: 9 });
      if (crumble) { ctx.strokeStyle = 'rgba(0,0,0,0.72)'; ctx.lineWidth = 1.6; ctx.beginPath(); for (let k = 0; k < n; k++) { const x = k * S; ctx.moveTo(x + 13, 0); ctx.lineTo(x + 18, 6); ctx.lineTo(x + 15, 14); ctx.moveTo(x + 34, 0); ctx.lineTo(x + 29, 7); ctx.lineTo(x + 32, 14); } ctx.stroke(); }
    } finally { ctx.restore(); this._mover = false; this.seed = seed; }
    return true;
  }
  /** 긴 뼈 한 줄 */
  bones(ctx, x0, x1, y, rr, ty, row, lit) {
    const W = 72, J = (k) => k * W + (eh(k, ty * 2 + row, 131) - 0.5) * 34 + row * 30, C = [];
    for (let k = Math.floor(x0 / W) - 1; k * W < x1 + W; k++) { const j = J(k); if (j > x0 + 20 && j < x1 - 20) C.push(j); }
    C.push(x1);
    const col = mix('#c8ba96', this.edge, lit > 0.9 ? 0.12 : 0.5);
    let u = x0;
    ctx.beginPath();
    for (const v of C) {
      const t = (eh(Math.round(v), ty, 132) - 0.5) * 1.4, k = rr * 0.72;
      ctx.moveTo(u + rr, y - k * 0.8); ctx.lineTo(v - rr, y - k * 0.8 + t); ctx.lineTo(v - rr, y + k * 0.8 + t); ctx.lineTo(u + rr, y + k * 0.8); ctx.closePath();
      for (const [cx, s] of [[u + rr * 0.9, 0], [v - rr * 0.9, t]]) for (const d of [-1, 1]) { ctx.moveTo(cx + rr * 0.85, y + d * rr * 0.5 + s); ctx.arc(cx, y + d * rr * 0.5 + s, rr * 0.72, 0, TAU); }
      u = v;
    }
    ctx.strokeStyle = rgba('#140e06', 0.9); ctx.lineWidth = 2; ctx.stroke(); ctx.fillStyle = col; ctx.fill();
    ctx.fillStyle = rgba('#fff4d8', 0.28 * lit); ctx.fillRect(x0 + 4, y - rr * 0.5, x1 - x0 - 8, 1.3);
    ctx.fillStyle = rgba('#1a1006', 0.3); ctx.fillRect(x0 + 4, y + rr * 0.25, x1 - x0 - 8, 1.6);
  }
  skull(ctx, x, y, rr, h) {
    ctx.save(); ctx.translate(x, y + 3); ctx.rotate((h - 0.5) * 0.4);
    ctx.fillStyle = mix('#b8aa86', this.edge, 0.22); ctx.strokeStyle = 'rgba(16,10,4,0.95)'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.arc(0, 0, rr, Math.PI * 0.82, Math.PI * 0.18); ctx.lineTo(rr * 0.5, rr * 1.15); ctx.lineTo(-rr * 0.5, rr * 1.15); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#120a04'; ctx.beginPath(); ctx.ellipse(-rr * 0.38, 0.6, 1.9, 2.2, 0, 0, TAU); ctx.ellipse(rr * 0.38, 0.6, 1.9, 2.2, 0, 0, TAU); ctx.fill(); ctx.fillRect(-0.7, rr * 0.45, 1.4, 2);
    ctx.fillStyle = 'rgba(255,244,214,0.3)'; ctx.beginPath(); ctx.ellipse(-rr * 0.3, -rr * 0.5, rr * 0.4, rr * 0.22, -0.5, 0, TAU); ctx.fill();
    ctx.restore();
  }
  /** 살·뿌리·바위 조각: 윗선은 곧고 아래는 제멋대로 */
  organic(ctx, kind, x0, x1, y, ty, endL, endR) {
    const step = kind === 'shard' ? 34 : kind === 'root' ? 24 : 26, base = kind === 'shard' ? 17 : 10, amp = kind === 'shard' ? 15 : 7;
    const dep = (k) => base + eh(k, ty, 141) * amp;
    const under = () => {
      for (let k = Math.floor((x1 - 2) / step); k * step > x0 + 3; k--) {
        const x = k * step, d = dep(k), e = Math.min(1, Math.min(x1 - x, x - x0) / 30);
        const f = (endL && x - x0 < 30) || (endR && x1 - x < 30) ? 0.45 + 0.55 * e : 1;
        if (kind === 'shard') { ctx.lineTo(x + step * 0.7, y + (12 + eh(k, ty, 144) * 4) * f); ctx.lineTo(x + step * (0.3 + eh(k, ty, 145) * 0.25), y + d * f); ctx.lineTo(x, y + (11 + eh(k, ty, 142) * 5) * f); }
        else ctx.quadraticCurveTo(x + step * 0.5, y + d * 1.4 * f, x, y + d * 0.75 * f);
      }
    };
    ctx.beginPath(); ctx.moveTo(x0 + 1, y); ctx.lineTo(x1 - 1, y);
    if (endR) { ctx.lineTo(x1 + 1, y + 3); ctx.lineTo(x1 - 5, y + 8); } else ctx.lineTo(x1, y + dep(Math.floor(x1 / step)) * 0.8);
    under();
    if (endL) { ctx.lineTo(x0 + 5, y + 8); ctx.lineTo(x0 - 1, y + 3); } else ctx.lineTo(x0, y + dep(Math.floor(x0 / step)) * 0.8);
    ctx.closePath();
    this.tex(ctx, this.tr._bpat1, 0.55, this.face, kind === 'root' ? 0.3 : 0.36);
    ctx.save(); ctx.clip();
    ctx.fillStyle = rgba(this.lit, 0.14); ctx.fillRect(x0, y, x1 - x0, 5);
    ctx.fillStyle = rgba(this.dark, 0.4); ctx.fillRect(x0, y + 9, x1 - x0, 24);
    ctx.restore();
    const rim = this.spec.rim;
    if (rim) { ctx.strokeStyle = rgba(this.dark, 0.8); ctx.lineWidth = 3; ctx.stroke(); }
    ctx.strokeStyle = rim ? rgba(rim, 0.34) : rgba(this.dark, 0.9); ctx.lineWidth = rim ? 1.1 : 1.6; ctx.stroke();
    if (this.low) return;
    for (let k = Math.ceil((x0 + 10) / 41); k * 41 < x1 - 10; k++) {
      const h = eh(k, ty, 143), x = k * 41 + h * 10;
      if (kind === 'root') {
        if (h < 0.45) { ctx.fillStyle = 'rgba(206,196,158,0.92)'; for (let q = 0; q < 2; q++) { ctx.beginPath(); ctx.ellipse(x + q * 6, y + 9 + q * 3, 6 - q * 1.5, 2.6, 0, Math.PI, 0); ctx.fill(); } ctx.fillStyle = 'rgba(40,30,14,0.6)'; ctx.fillRect(x - 5, y + 9, 10, 1.2); }
        else { ctx.strokeStyle = mix('#2a2216', this.edge, 0.3); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x, y + 11); ctx.bezierCurveTo(x + 6, y + 18, x - 5, y + 22, x + 2, y + 24 + h * 8); ctx.stroke(); }
      } else if (kind === 'flesh') {
        ctx.strokeStyle = 'rgba(28,8,14,0.85)'; ctx.lineWidth = 1.3; ctx.beginPath(); for (let q = 0; q < 4; q++) { ctx.moveTo(x + q * 5, y + 5); ctx.lineTo(x + q * 5 + 1, y + 11); } ctx.moveTo(x - 2, y + 8); ctx.lineTo(x + 18, y + 8); ctx.stroke();
        if (h < 0.4) { ctx.strokeStyle = '#5a1c30'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x, y + 12); ctx.quadraticCurveTo(x + 3, y + 20, x, y + 22 + h * 14); ctx.stroke(); }
      } else if (h < 0.2) { ctx.fillStyle = rgba(rim, 0.5); ctx.beginPath(); ctx.moveTo(x, y + 26 + h * 10); ctx.lineTo(x + 2.6, y + 31 + h * 10); ctx.lineTo(x, y + 37 + h * 10); ctx.lineTo(x - 2.6, y + 31 + h * 10); ctx.closePath(); ctx.fill(); }
    }
  }

  /** 가시 한 칸: 뒤쪽 어두운 줄 + 앞쪽 밝은 줄 (높이는 예전과 같은 26 px 안팎 — 판정 그대로) */
  spikes(ctx, tx, ty) {
    const x = tx * S, Y = ty * S + S;
    const tip = (k) => 24 + eh(tx * 4 + k, ty, 151) * 5;
    ctx.fillStyle = '#34343e'; ctx.beginPath();
    for (let k = 0; k < 4; k++) { const c = x + k * 12 + 12; if (k === 3) continue; ctx.moveTo(c - 5, Y); ctx.lineTo(c, Y - tip(k) + 6); ctx.lineTo(c + 5, Y); }
    ctx.fill();
    for (let k = 0; k < 4; k++) {
      const c = x + k * 12 + 6, h = tip(k), l = (eh(tx * 4 + k, ty, 152) - 0.5) * 3;
      ctx.fillStyle = '#9fa0ae'; ctx.beginPath(); ctx.moveTo(c - 5.6, Y); ctx.lineTo(c + l, Y - h); ctx.lineTo(c + 0.6, Y); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#54545f'; ctx.beginPath(); ctx.moveTo(c + 0.4, Y); ctx.lineTo(c + l, Y - h); ctx.lineTo(c + 5.6, Y); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(8,6,12,0.8)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(c - 5.8, Y); ctx.lineTo(c + l, Y - h - 0.5); ctx.lineTo(c + 5.8, Y); ctx.stroke();
      ctx.strokeStyle = 'rgba(245,246,255,0.75)'; ctx.beginPath(); ctx.moveTo(c - 2.6, Y - h * 0.45); ctx.lineTo(c + l - 0.4, Y - h + 1.5); ctx.stroke();
    }
    ctx.fillStyle = '#2c2a34'; ctx.fillRect(x, Y - 5, S, 5); ctx.fillStyle = 'rgba(200,200,220,0.28)'; ctx.fillRect(x, Y - 5, S, 1.2);
    ctx.fillStyle = '#14121a'; ctx.fillRect(x + 11, Y - 3, 2, 2); ctx.fillRect(x + 35, Y - 3, 2, 2);
  }

  // ───────────────────────── 뒤 그림에 떨어지는 그림자 + 벽 안쪽 깊이 ─────────────────────────
  /**
   * 빈칸에는 벽·발판의 그림자(오른쪽 아래로 세 겹 번짐), 벽 칸에는 깊이 음영(depth: 타일당 1 px 알파맵, 둘레 1 칸)을 타일당 4 px 짜리
   * 배열에서 섞어 작은 캔버스 하나로 만들고 청크에 한 번만 늘여 칠한다 (큰 캔버스에 겹마다 깔면 굽는 시간의 절반이 그림자였다). 몸통 다음 · 윤곽 앞에 부른다.
   */
  shade(ctx, r, depth, open) {
    this.warm();
    const q = this.shCtx, tr = this.tr, m = tr.map; if (!q) return;
    const k = 4, N = q.canvas.width, n = N / k, x0 = r.x0 - 2, y0 = r.y0 - 2;
    const M = (this._shM ??= new Float32Array(N * N)), F = (this._shF ??= new Float32Array(N * N)), img = (this._shI ??= q.createImageData(N, N)), D = img.data, D32 = (this._sh32 ??= new Uint32Array(D.buffer));
    M.fill(0);
    let any = false;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const tx = x0 + i, ty = y0 + j;
      if (tx < 0 || tx >= m.w || ty < 0 || ty >= m.h) continue;
      const wall = tr.isSolid(tx, ty);
      if (!wall && !this.one(tx, ty)) continue;
      any = true;
      for (let b = 0; b < (wall ? k : 2); b++) { const o = (j * k + b) * N + i * k; M.fill(wall ? 2 : b ? 0.4 : 1, o, o + k); }   // 2 = 벽 (그 칸에는 깊이 음영을 넣는다)
    }
    if (!any) return;
    const a = (open ? 0.17 : 0.27) * (this.low ? 1.6 : 1), OFF = this.low ? [[0.6, 0.75]] : [[0.25, 0.34], [0.75, 1], [1.42, 1.92]];   // 벗어남 (작은 px = 12 세계 px)
    const c = hexToRgb(mix(this.edge, '#000000', 0.6)), rgb = (Math.round(c[2]) << 16) | (Math.round(c[1]) << 8) | Math.round(c[0]);
    // 벗어남이 정수 px 이 아니므로 네 점을 고정 무게로 섞는다 (겹마다 무게가 같다). 청크에 쓰이는 안쪽(둘레 1 px 포함)만 계산한다
    const e0 = 2 * k - 1, e1 = N - e0, W = OFF.map(([dx, dy]) => { const i = Math.ceil(dx), j = Math.ceil(dy), f = i - dx, g = j - dy; return [-(j * N + i), (1 - f) * (1 - g), f * (1 - g), (1 - f) * g, f * g]; });
    for (let l = 0; l < W.length; l++) {
      const [o, p, qx, qy, qq] = W[l];
      for (let y = e0; y < e1; y++) for (let x = e0, t = y * N + e0; x < e1; x++, t++) {
        if (M[t] > 1.5) continue;
        const u = t + o, v = M[u] > 1 ? 1 : M[u], v1 = M[u + 1] > 1 ? 1 : M[u + 1], v2 = M[u + N] > 1 ? 1 : M[u + N], v3 = M[u + N + 1] > 1 ? 1 : M[u + N + 1];
        const sum = v * p + v1 * qx + v2 * qy + v3 * qq;
        F[t] = l ? F[t] * (1 - a * sum) : 1 - a * sum;
      }
    }
    let X0 = N, X1 = 0, Y0 = N, Y1 = 0;   // 칠할 것이 있는 범위만 늘여 붙인다
    for (let y = e0; y < e1; y++) for (let x = e0, t = y * N + e0; x < e1; x++, t++) {
      let v = 0;
      if (M[t] > 1.5) {
        if (depth) {   // 타일 가운데끼리 부드럽게 이은 깊이 (depth 의 원점 = 한 칸 안쪽)
          const n1 = depth.n, u = Math.max(0, Math.min(n1 - 1.001, (x + 0.5) / k - 1.5)), w = Math.max(0, Math.min(n1 - 1.001, (y + 0.5) / k - 1.5)), i = u | 0, j = w | 0, f = u - i, g = w - j, A = depth.a, o = j * n1 + i;
          v = (A[o] * (1 - f) + A[o + 1] * f) * (1 - g) + (A[o + n1] * (1 - f) + A[o + n1 + 1] * f) * g;
        }
      } else v = 1 - F[t];
      if (v > 0.002) { if (x < X0) X0 = x; if (x > X1) X1 = x; if (y < Y0) Y0 = y; if (y > Y1) Y1 = y; }
      D32[t] = (((v * 255 + 0.5) | 0) << 24) | rgb;
    }
    q.putImageData(img, 0, 0);
    ctx.imageSmoothingEnabled = true;
    if (X1 < X0) return;
    X0 = Math.max(e0, X0 - 1); Y0 = Math.max(e0, Y0 - 1); X1 = Math.min(e1, X1 + 2); Y1 = Math.min(e1, Y1 + 2);   // 둘레 1 px 까지 (이음매에서 보간이 끊기지 않게)
    const u = S / k;
    ctx.drawImage(q.canvas, X0, Y0, X1 - X0, Y1 - Y0, r.x0 * S + (X0 - 2 * k) * u, r.y0 * S + (Y0 - 2 * k) * u, (X1 - X0) * u, (Y1 - Y0) * u);
  }
}
