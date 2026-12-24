// v2title - the first screen of the 3D app (TITLE lane). index.html?scene=v2title in the development tree.
//   At once: a still of the church square (webp, rendered from the very scene and camera that follow; tools/v2/title_stills.mjs), the lettering, the rows.
//   A moment later: the living scene (live.js, the game's own renderer) fades in over it - Kael at the foot of the steps, the bell, the crossing, 1697.
//   No WebGL2, a weak device, "less motion", quality 「가볍게」: the still stays, everything else is the same.
//   Rows and pages: pages.js. Three saved places: game/saveslots.js. Leaving for the game goes under a cover (cover.js) instead of a black screen.
import { Scene } from '../../core/game.js';
import { audio } from '../../core/audio.js';
import { hudSafe } from '../../render/hud_layout.js';
import { APP_3D } from '../../core/build_target.js';
import { storyOf, understands, NEWER_SAVE, pieceOf } from '../game/piece.js';   // PIECE 2: the same story object as the game's
import { FONTS, clamp, bakeText, makeCanvas } from '../ui/draw.js';
import { readPerf } from '../game/perf.js';
import { readSlot, setActiveSlot, clearSlot, lastSlot } from '../game/saveslots.js';
import { Pages, hair } from './pages.js';
import { cover } from './cover.js';
import { quality } from './settings.js';

const TEXT = storyOf().TEXT;
const DIR = 'assets/v2/portraits/title/';   // (a folder the 3D build ships: tools/deploy/v2_ship.txt)
const F0 = { tall: 880 * (1 + 220 / 540 * 0.3), wide: 880 };
const img = {};   // kept for the visit: going back to the title shows it in the first frame
const load = (name) => img[name] ?? (img[name] = (() => { const im = new Image(); im.decoding = 'async'; im.src = DIR + name; im.ok = false; im.onload = () => { im.ok = true; }; return im; })());
/** the pages of 「장면 고르기」 after the first, one a chapter: from which piece on, its two files, its tab, the beat that begins the chapter and its name in TEXT.chapters. A page whose list is empty does not show */
const MORE = [{ piece: 2, file: 'scenes2', label: '4장', open: 'ev4_open', strip: 'ch4' }, { piece: 4, file: 'scenes4', label: '5장', open: 'ev6_open', strip: 'ch5' }].filter((q) => pieceOf() >= q.piece).map((q) => ({ ...q, asked: null, cards: null, list() { return this.cards; } }));
/** PIECE 4: the game he goes on with has begun chapter 5: its painting (tools/v2/gen4/paint/title_ch5.webp, mirrored: the knight stands beside the rows, not behind them) is the title's picture, and the square of Eshville does not come up behind it */
const PAINT = MORE.some((q) => q.piece === 4) ? 'ev6_open' : null;
const paint = () => { if (PAINT === null) return false; const i = lastSlot(), d = i >= 0 ? readSlot(i)?.story?.done : null; return Array.isArray(d) && d.includes(PAINT); };
const stillOf = (tall) => `${paint.on ? 'still5' : 'still'}_${tall ? 'tall' : 'wide'}.webp`; paint.on = false;
let scenesP = null, scenes = null;

export default class V2Title extends Scene {
  constructor(game) { super(game); this.glUnder = true; this.hidePad = true; this.hideToasts = true; this.everyFrame = false; this.exitOnBack = APP_3D; this.live = null; this.liveK = 0; this.pages = null; }
  /** the still for this shape of screen */
  static preload(game) { paint.on = paint(); const im = load(stillOf(game.viewH > 600)); return im.decode ? im.decode().catch(() => null) : Promise.resolve(); }
  enter(params) {
    this.game.v2home = 'v2title';   // (who opened the game: leaving it comes back here)
    this.t = 0; this.liveK = 0; this.live = null; this.liveErr = null; this.left = false; this.letters = null;
    this.pages = new Pages(this.game, {
      title: true, slow: () => this.canLive && (!this.live?.ready || !!this.live.cx?.on), onPlay: (slot, fresh) => this.play(slot, fresh), onBench: () => this.leave('v2bench', {}), onClose: () => this.pages.home(), scenes: () => scenes, ...(MORE.length ? { more: MORE } : null), thumbs: (part) => { const im = load((part ? MORE[part - 1].file : 'scenes') + '.webp'); if (!im.ok && !im._w) { im._w = true; im.addEventListener('load', () => { if (this.pages) this.pages.rev++; }); } return im.ok ? im : null; },
      onSetting: (id) => { if (id === 'quality' && quality() === 'light') this._drop(); },
    });
    this.pages.home(0); if (params?.page === 'saves' || params?.page === 'scenes' || params?.page === 'settings') this.pages.open(params.page);
    if (params?.note) this.pages.note(String(params.note), true);   // PIECE 2: why the game sent him back here
    if (!scenesP) scenesP = fetch(DIR + 'scenes.json').then((r) => (r.ok ? r.json() : null)).then((o) => { scenes = Array.isArray(o?.scenes) ? o.scenes : []; if (this.pages) this.pages.rev++; }).catch(() => { scenesP = null; });
    for (const q of MORE) if (!q.asked) q.asked = fetch(DIR + q.file + '.json').then((r) => (r.ok ? r.json() : null)).then((o) => { q.cards = Array.isArray(o?.scenes) ? o.scenes : []; if (this.pages) { if (this.pages.page === 'scenes') this.pages.part = undefined; this.pages.rev++; } }).catch(() => { q.asked = null; });
    V2Title.preload(this.game); try { audio.music('church', { fade: 2.5 }); } catch { /* no audio */ }   // (heard from the first touch on: the browser lets sound out only then)
    const p = readPerf(); this.canLive = quality() !== 'light' && p.tier !== 'low' && !this.game.settings?.reduceMotion && !((globalThis.navigator?.deviceMemory ?? 8) <= 2) && !/[?&]still=1/.test(globalThis.location?.search ?? '') && !paint.on;
    this._startAt = 0.45;
  }
  exit() { this._drop(); this.pages?.release(); this.pages = null; for (const k of ['a', 'b']) if (this.letters?.[k]?.c) this.letters[k].c.width = 1; this.letters = null; this.shade = null; }
  _drop() { const L = this.live; this.live = null; this.liveK = 0; this.everyFrame = false; if (L) { try { L.exit(); } catch (e) { console.warn('[title] live', e); } } this.canLive = false; }
  resize() { this.pages?.resize(); this.letters = null; this.shade = null; this.live?.resize(); if (this.live) this.live.view = this.game.viewH > 600 ? 'tall' : 'wide'; V2Title.preload(this.game); }
  async _start() {
    try {
      const [m, g] = await Promise.all([import('./live.js'), import('../game/index.js')]); this.game.register('v2g', g.default);   // (the game itself is here now: opening it needs no waiting scene)
      if (this.left || this.game.top !== this || !this.canLive) return;
      const L = new m.default(this.game, this); L.view = this.game.viewH > 600 ? 'tall' : 'wide'; this.live = L; L.enter(); if (!L.glr || !L.glr.webgl2) this._drop();
    } catch (e) { this.liveErr = String(e?.message ?? e); console.warn('[title] the living picture is off:', this.liveErr); this._drop(); }
  }
  /** play a place. fresh = a new game in it (whatever was there has been asked about) */
  play(slot, fresh) {
    if (this.left) return; const s = fresh ? null : readSlot(slot); if (!fresh && !s) { this.pages.note('이 기록은 열 수 없습니다.', true); return; }
    if (s && !understands(s)) { this.pages.note(NEWER_SAVE.join(' '), true); return; }   // PIECE 2: a newer app's save is shown and left alone
    setActiveSlot(slot); if (fresh) clearSlot(slot);
    this.leave('v2g', fresh ? { fresh: true } : {}, true);
  }
  leave(id, params, cov) {
    this.left = true; this.canLive = false; if (cov) cover(this.game, (x, W, H) => this._still(x, W, H));
    this.game.go(id, params, { fade: true, fadeTime: 0.3 });
  }
  update(dt) {
    this.t += dt; if (this.canLive && this._startAt > 0 && this.t > this._startAt) { this._startAt = 0; this._start(); }
    if (!this.left) this.pages.update(dt);
    this.exitOnBack = APP_3D && this.pages?.page === 'main';
    const L = this.live; if (!L) return;
    if (L.glError || L.glr?.lost) { this._drop(); return; }
    L.want = L.ready || this.liveK > 0; L.update(dt);
    if (this.live && (L.ready || L.cx?.on)) this.liveK = Math.min(1, this.liveK + dt / 1.1); if (this.liveK > 0) this.everyFrame = L.everyFrame;
  }
  /** the still, at the size the living picture will have */
  _still(ctx, W, H) {
    const v = H > 600 ? 'tall' : 'wide', im = load(stillOf(v === 'tall')); if (!im.ok) return false;
    if (paint.on) { const k = Math.max(W / im.width, H / im.height); ctx.drawImage(im, (W - im.width * k) / 2, (H - im.height * k) / 2, im.width * k, im.height * k); return true; }
    const base = v === 'tall' ? 760 : 540, F = 880 * (1 + Math.max(0, H - 540) / 540 * 0.3), h0 = im.height, k = Math.max(F / F0[v] * base / h0, W / im.width, H / h0); ctx.drawImage(im, (W - im.width * k) / 2, (H - h0 * k) / 2, im.width * k, h0 * k); return true;
  }
  render(ctx) {
    const g = this.game, W = g.viewW, H = g.viewH, L = this.live; let c = ctx, k = this.liveK;
    if (L && k > 0) { try { L.render(ctx); } catch (e) { console.warn('[title] live draw', e); this._drop(); k = 0; } if (this.live && L.mode === 'layer' && L.layer.hctx) c = L.layer.hctx; }
    k = k * k * (3 - 2 * k);
    if (k < 1) { c.globalAlpha = 1 - k; c.fillStyle = '#07060d'; c.fillRect(0, 0, W, H); this._still(c, W, H); c.globalAlpha = 1; }
    const m = this.pages?.page === 'main'; this.lk = clamp((this.lk ?? 1) + (m ? 0.09 : -0.12), 0, 1); this._letters(c, W, H, this.lk); if (this.pages && this.pages.page) this.pages.draw(c, 1);
  }
  /** the dark that carries the letters and rows, the lettering, its hairline and the chapter's name - baked once, two drawImage a frame */
  _letters(c, W, H, lk = 1) {
    const g = this.game, s = g.scale || 1; let q = this.letters; const S = hudSafe(g), tall = H > 600, x = (S.l || 0) + (tall ? 40 : 44), y = (S.t || 0) + (tall ? 36 : 0), sz = tall ? 66 : 58;
    if (!this.shade) { const d = (this.shade = makeCanvas(64, 64)), a = d.getContext('2d'), gx = a.createLinearGradient(0, 0, 64, 0); gx.addColorStop(0, 'rgba(4,5,16,0.86)'); gx.addColorStop(0.3, 'rgba(4,5,16,0.6)'); gx.addColorStop(0.62, 'rgba(4,5,16,0)'); a.fillStyle = gx; a.fillRect(0, 0, 64, 64); const gy = a.createLinearGradient(0, 0, 0, 64); gy.addColorStop(0, 'rgba(4,5,16,0.5)'); gy.addColorStop(0.3, 'rgba(4,5,16,0)'); gy.addColorStop(0.86, 'rgba(4,5,16,0)'); gy.addColorStop(1, 'rgba(4,5,16,0.55)'); a.fillStyle = gy; a.fillRect(0, 0, 64, 64); }
    c.drawImage(this.shade, 0, 0, W, H);
    if (!q) {
      const a = bakeText('블러드 녹턴', s, { size: sz, family: FONTS.title, weight: 800, fill: ['#ffffff', '#a9c6f2'], lw: 4.5, stroke: 'rgba(5,7,22,0.9)', glow: 'rgba(140,186,255,0.55)', glowBlur: 16 }), b = makeCanvas(420 * s, 60 * s), t = b.getContext('2d'); t.setTransform(s, 0, 0, s, 0, 0);
      hair(t, 150, 12, 300); t.font = `600 ${tall ? 19 : 19}px ${FONTS.title}`; t.textAlign = 'center'; t.textBaseline = 'middle'; t.lineJoin = 'round'; t.lineWidth = 3; t.strokeStyle = 'rgba(5,7,22,0.85)'; const ch = this._chapter(); t.strokeText(ch, 150, 38); t.fillStyle = '#d5e4ff'; t.fillText(ch, 150, 38);
      q = this.letters = { a, b, s };
    }
    const u = clamp((this.t - 0.05) / 0.7, 0, 1) * lk, w = q.a.w, cx = x - 12 + w / 2; if (u <= 0.003) return; c.globalAlpha = u; c.drawImage(q.a.c, x - 24, y, w, q.a.h); c.drawImage(q.b, cx - 150 - 8, y + q.a.h * 0.8, q.b.width / q.s, q.b.height / q.s); c.globalAlpha = 1;
  }
  /** the chapter's name under the lettering: the first one, or the last of the later chapters that the game he goes on with has begun */
  _chapter() { const C = TEXT.chapters; if (MORE.length) { const i = lastSlot(), d = i >= 0 ? readSlot(i)?.story?.done : null; if (Array.isArray(d)) for (let k = MORE.length - 1; k >= 0; k--) if (d.includes(MORE[k].open) && C[MORE[k].strip]) return C[MORE[k].strip].title; } return C.ch1.title; }
  info() { return { t: this.t, liveK: this.liveK, live: !!this.live, ready: !!this.live?.ready, err: this.liveErr, still: !!img[stillOf(this.game.viewH > 600)]?.ok, paint: paint.on, pages: this.pages?.info() ?? null }; }
}

/** the settings page over the paused game (pause panel -> 설정) */
export class V2Settings extends Scene {
  constructor(game) { super(game); this.opaque = false; this.hidePad = true; this.hideToasts = true; }
  enter(params) { this.done = params?.onClose; this.pages = new Pages(this.game, { title: false, onClose: () => { if (this.game.top === this) this.game.pop(); }, onSetting: params?.onSetting }); this.pages._to('settings', 0, null); }
  exit() { this.pages?.release(); this.pages = null; try { this.done?.(); } catch (e) { console.error('[settings]', e); } }
  resize() { this.pages?.resize(); }
  update(dt) { this.pages.update(dt); }
  render(ctx) { this.pages?.draw(ctx, 1); }
}
