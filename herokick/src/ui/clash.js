// src/ui/clash.js — 두 팀의 충돌: 화면을 비스듬히 가르는 흰 선, 양쪽의 밤 경기장과 주장, 그 옆의 흑백 아닌 한 색 동료들 (팀 고르기 · VS). 담당 ui. 모양은 css/match_menus.css 의 k2-clash-.
//# allFunctionsCalledOnLoad
//
//   const c = new Clash(kit, 부모, { mates, cap(주장 칸 너비 u), size, eye, off });
//   c.side(0 | 1, { face, captain, mates: [영웅 …], shirt }, 조용히);  c.hit();  c.lay();
//
// face = faceOf(팀) 이 준 { pair: [색, 글자색], night, wash }. wash 가 있으면(드림팀 · 구단 · 바꿔 입은 옷) 회색 밤 경기장과 얼굴을 그 색으로 물들인다.

import { el, px, anim, TAN, SLAB, onColor, crest, nightPath, duoPath, fetchPic, hasPic, calmMode } from './stagekit.js';
import { src } from './menupics.js';
import { fz } from '../core/textzoom.js';

const luma = (h) => { const v = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)); return v[0] * 0.3 + v[1] * 0.59 + v[2] * 0.11; };
const hex = (c) => typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c);
const gap = (a, b) => Math.hypot(...[1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16) - parseInt(b.slice(i, i + 2), 16)));
/** 흰 판과 검은 바탕 둘 다에서 보이는 색인가 */
const usable = (c) => hex(c) && luma(c) > 46 && luma(c) < 222;
const SILVER = '#d5d9e2';      // 흰 옷은 흰 판과 섞이지 않게 은빛으로
const FAR = 90;                // 두 팀의 색이 이보다 가까우면 드림팀이 다른 색을 쓴다

/** 팀 { id(나라 | null), colors } → 화면에 쓰는 모습. foe = 먼저 정한 상대의 모습, worn = 이 경기에서 바꿔 입은 옷의 색 */
export function faceOf({ id = null, colors = null }, { foe = null, worn = null } = {}) {
  if (!worn && id !== 'dream' && SLAB[id]) return { pair: SLAB[id], night: nightPath(id), wash: null };
  const all = colors ? [colors.primary, colors.secondary, colors.accent].filter(hex) : [];
  const list = worn ? [worn] : [...all.filter(usable), ...(all.some((x) => luma(x) >= 222) ? [SILVER] : [])];
  const c = list.find((x) => !foe || gap(x, foe.pair[0]) > FAR) || list[0] || (colors && hex(colors.primary) ? colors.primary : '#8e94a3');
  return { pair: [c, onColor(c)], night: nightPath('dream'), wash: washOf(c) };
}

/** 그림에 입히는 색. 노랑은 어두워지면 국방색이 되므로 그늘이 갈색으로 지는 호박색으로 옮긴다 */
function washOf(c) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
  if (!(r >= g && g > b && r - b > 60 && (g - b) / (r - b) > 0.55)) return c;
  return '#' + [r, b + (r - b) * 0.52, b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
}

/** 나라 팀은 id 로: 도는 경기의 cfg 에는 풀어 놓은 팀 객체가 들어 있다 */
export const plainId = (v) => (v && typeof v === 'object' && !v.custom && SLAB[v.id] ? v.id : v);

/** 경기 설정의 두 팀(나라 id · 드림팀 · 구단 | null = 무작위) → 두 팀의 모습. 원정이 색이 겹쳐 옷을 바꿔 입는 경기면 그 옷의 색으로 */
export function facesOf(data, pair) {
  const two = pair.map(plainId);
  const T = two.map((v) => { try { return v ? data.resolveTeam(v) : null; } catch { return v && v.colors ? v : null; } });      // 도는 경기의 cfg 는 이미 풀린 팀이다
  const id = two.map((v) => (typeof v === 'string' ? v : null));
  let worn = null;
  if (T[0] && T[1]) try { const k = data.resolveKits(...T); if (k[1].primary !== T[1].colors.primary) worn = k[1]; } catch { worn = null; }
  const a = faceOf({ id: id[0], colors: T[0] && T[0].colors });
  if (worn && id[1]) return [a, faceOf({ id: id[1] }, { worn: usable(worn.primary) ? worn.primary : SILVER })];
  return [a, faceOf({ id: id[1], colors: worn || (T[1] && T[1].colors) }, { foe: a })];
}

/** 팀의 문장을 부모에 그린다: 나라 문장 · 구단 문장 · 드림팀의 방패 · 무작위의 물음표. v = 나라 id | 팀 객체 | null */
export function markOf(ui, parent, team, face) {
  const v = plainId(team);
  if (typeof v === 'string') return crest(ui.ctx, parent, v);
  if (!v) return el('b', 'k2-cut k2-mark-q', parent, '?');
  if (ui.clubArt && ui.clubArt.crest(v.id, parent, 'k2-mark-club')) return parent.firstChild;
  const m = crest(ui.ctx, parent, null);
  return dreamMark(m, face);
}

/** 드림팀의 방패를 그 팀의 색으로 (별은 그 위에서 읽히는 색) */
export function dreamMark(node, face) { node.style.setProperty('--dm', face.pair[0]); node.style.setProperty('--dm-on', face.pair[1]); return node; }

/** 한 줄 글자가 max(px)보다 길면 들어갈 만큼만 줄인다 (min px 까지) */
export function fitText(node, max, min = 13) {
  node.style.fontSize = '';
  const w = node.scrollWidth, f = parseFloat(getComputedStyle(node).fontSize);
  if (w > max && w > 0) node.style.fontSize = px(fz(Math.max(min, (f * max) / w * 0.995)));
}

export class Clash {
  constructor(kit, parent, o) {
    this.kit = kit;
    this.o = { mates: false, cap: 226, size: 1.7, eye: 0.4, off: 0, ...o };
    this.el = el('div', 'k2-clash', parent);
    const slab = (cls) => { const b = el('div', 'k2-bl ' + cls, this.el); return { el: b, in: el('div', 'k2-in', b) }; };
    this.half = [0, 1].map((i) => { const h = slab('k2-clash-half k2-clash-' + i); h.paint = el('div', 'k2-clash-paint', h.in); return h; });
    this.mates = [[], []];
    this.capt = [0, 1].map((i) => { const c = slab('k2-clash-capt k2-clash-' + i); c.img = el('img', null, c.in); c.img.alt = ''; c.img.draggable = false; return c; });
    this.seam = el('div', 'k2-bl k2-clash-seam', this.el);
    this.flash = el('div', 'k2-bl k2-clash-flash', this.el);
    this.who = [null, null];
  }

  /** 흰 선의 왼쪽 아래 끝 (px): 화면 가운데를 조금 아래에서 지난다 */
  at() { return this.kit.W * 0.5 - TAN * this.tall() * 0.56; }
  /** 판의 높이. 화면의 크기가 그대로면 한 번만 잰다: 고칠 때마다 읽으면 그때마다 배치를 다시 계산한다 */
  tall() {
    const { W, H, U } = this.kit, k = `${W} ${H} ${U}`;
    if (this._k !== k || !this._h) { this._k = k; this._h = this.el.offsetHeight; }
    return this._h;
  }
  get capW() { return this.o.mates ? this.o.cap * this.kit.U : this.kit.W * 0.62; }

  _mate(i, k) {
    const have = this.mates[i][k];
    if (have) return have;
    const b = el('div', 'k2-bl k2-clash-mate k2-clash-' + i, null), inn = el('div', 'k2-in', b), img = el('img', null, inn);
    img.alt = ''; img.draggable = false;
    const m = { el: b, img, wash: el('div', 'k2-clash-wash', inn), path: '' };
    this.el.insertBefore(b, this.capt[0].el);
    this.mates[i].push(m);
    return m;
  }

  /** 얼굴 한 장. 아직 받지 못했으면 앞의 얼굴이 어둡게 남아 있다가 오면 바뀐다 (앞이 없으면 빈 칸) */
  _face(m, path) {
    if (m.path === path) return;
    m.path = path;
    const put = () => { m.img.src = src(this.kit.ctx, path); m.img.style.opacity = m.img.style.filter = ''; };
    if (!this.kit.alive()) { this.kit.waitFor(fetchPic(this.kit.ctx, path)); put(); return; }
    if (hasPic(path)) { put(); return; }
    if (m.img.getAttribute('src') && m.img.style.opacity !== '0') m.img.style.filter = 'brightness(.35)'; else m.img.style.opacity = '0';
    fetchPic(this.kit.ctx, path).then(() => { if (m.path === path) { put(); anim(m.img, [{ opacity: 0 }, { opacity: 1 }], { duration: 120, easing: 'linear' }); } });
  }

  side(i, who, quiet = false) {
    this.who[i] = who;
    const { kit } = this, { W, U } = kit, { face } = who;
    const root = kit.root, sh = this.tall(), seam = this.at(), K = TAN;
    root.style.setProperty('--c' + i, face.pair[0]);
    root.style.setProperty('--on' + i, face.pair[1]);
    this.seam.style.setProperty('--x', px(seam));
    this.flash.style.setProperty('--x', px(seam));
    this.flash.style.width = px(W);

    const h = this.half[i];
    h.el.style.setProperty('--x', px(i ? seam : -K * sh));
    h.el.style.width = px(i ? W - seam + 4 : seam + K * sh);
    const night = src(kit.ctx, face.night);
    h.paint.style.width = px((i ? W - seam : seam + K * sh) + K * sh + 6);
    h.paint.style.backgroundPosition = `${i ? 30 : 60}% 40%`;
    h.paint.classList.toggle('k2-clash-washed', !!face.wash);
    h.paint.style.backgroundImage = (face.wash ? `linear-gradient(${face.wash}, ${face.wash})` + (night ? ', ' : '') : '') + (night ? `url("${night}")` : '');
    if (!kit.alive()) kit.waitFor(fetchPic(kit.ctx, face.night));

    const cap = who.captain || who.shirt ? this.capW : 0;
    const list = this.o.mates ? who.mates || [] : [];
    const w = list.length ? (i ? W - seam - K * sh * 0.58 - cap : seam + K * sh * 0.58 - cap) / list.length : 0;
    list.forEach((id, k) => {
      const m = this._mate(i, k), x = i ? seam + cap + k * w : seam - cap - (list.length - k) * w;
      const g = sh * 1.26, gy = 0.42 * sh, ex = !i && !k ? K * sh : 0, xr = i && k === list.length - 1 ? K * sh : 0;      // 바깥 끝의 칸은 화면 밖까지
      m.el.hidden = false;
      m.el.style.setProperty('--x', px(x - ex));
      m.el.style.width = px(w + ex + xr + 1);
      m.wash.hidden = !face.wash || !!who.crowd;
      m.wash.style.background = face.wash || '';
      Object.assign(m.img.style, { width: px(g), height: px(g), top: px(gy - 0.34 * g), left: px(ex + K * (sh - gy) + w / 2 - 0.5 * g) });
      this._face(m, duoPath(id));
      if (!quiet) this._mateIn(i, m, k);
    });
    this.mates[i].slice(list.length).forEach((m) => { m.el.hidden = true; });

    const c = this.capt[i], B = 34 * U, cy = this.o.eye * sh, bent = K * (sh - cy);
    c.el.hidden = !cap;
    if (cap) {
      c.el.style.setProperty('--x', px(i ? seam : seam - cap - B));
      c.el.style.width = px(cap + B);
      const mid = this.o.mates ? (i ? cap * 0.5 : B + cap * 0.47) : (i ? 1 : -1) * this.o.off * U + (i ? (W - seam - bent) / 2 : cap + B - (seam + bent) / 2);
      c.img.hidden = !who.captain;
      if (who.captain) kit.seat(c.img, who.captain, this.o.size * sh, bent + mid, cy, !i);
      if (who.shirt) this._shirt(i, who.shirt, bent + mid, sh);
      if (!quiet) this._captIn(i);
    }
    if (c.shirt) c.shirt.el.hidden = !who.shirt;
  }

  /** 얼굴 그림이 없는 선수(도전 모드): 그 구단의 등판 */
  _shirt(i, s, x, sh) {
    const c = this.capt[i], w = (sh * 0.66) / this.kit.U;
    if (!c.shirt) c.shirt = this.kit.shirt(c.in, { ...s, w }); else c.shirt.set({ ...s, w });
    Object.assign(c.shirt.el.style, { position: 'absolute', left: px(x - (w * this.kit.U) / 2), top: px(sh * 0.12) });
  }

  _mateIn(i, m, k) { anim(m.el, [{ translate: px((i ? 90 : -90) * this.kit.U), opacity: 0 }, { translate: '0px', opacity: 1 }], { duration: 190, delay: 24 + 20 * k }); }
  _captIn(i, far = 170) { const c = this.capt[i]; anim(c.img.hidden && c.shirt ? c.shirt.el : c.img, [{ translate: px((i ? far : -far) * this.kit.U), opacity: 0 }, { translate: '0px', opacity: 1 }], { duration: 220 }); }

  /** 화면이 열릴 때: 두 쪽이 양옆에서 들어온다 */
  enter(far) { for (const i of [0, 1]) if (this.who[i]) { this._captIn(i, far); this.mates[i].forEach((m, k) => { if (!m.el.hidden) this._mateIn(i, m, i ? k : this.mates[i].length - 1 - k); }); } }

  lay() { this._h = 0; for (const i of [0, 1]) if (this.who[i]) this.side(i, this.who[i], true); }

  /** 부딪치는 순간: 흰 선에서 번쩍 */
  hit() { if (!calmMode(this.kit.ctx)) anim(this.flash, [{ opacity: 1 }, { opacity: 0 }], { duration: 160, easing: 'ease-out' }); }
}
