// The pages of the title and of the settings overlay (TITLE lane): rows, saved places, scene choice, settings, code, questions.
// One panel at a time, baked into one canvas when something on it changes and drawn with one drawImage a frame (cut-glass look: ui/draw.js).
// Touch, keys and pad all go through one TapMenu (scenes/front/common.js): the press and the release must be on the same row.
import { input } from '../../core/input.js';
import { audio } from '../../core/audio.js';
import { saves } from '../../core/save.js';
import { hudSafe } from '../../render/hud_layout.js';
import { TapMenu } from '../../scenes/front/common.js';
import { storyOf, understands, pieceOf } from '../game/piece.js';   // PIECE 2: the same story object as the game's
import { FONTS, COL, clamp, chamfer, glassPanel, sprite, bakeText, fitText, measure, wrapLines, makeCanvas, loadAtlas, onAtlas } from '../ui/draw.js';
import { SAVE_KEYS, readSlot, slotState, writeSlot, clearSlot, setActiveSlot, activeSlot, emptySlot, lastSlot, encodeSave, decodeSave } from '../game/saveslots.js';
import * as SET from './settings.js';
import { CodeBox } from './codebox.js';
import { DIFFICULTY, DIFFICULTY_IDS, difficulty, setDifficulty } from '../play/difficulty.js';   // BALANCE: the choice of difficulty (new game: one step; settings in the game: a row)

export const NUM = ['첫째', '둘째', '셋째'];
const CH1 = ['ev_opening', 'ev_tower_enter', 'ev_past_wake', 'ev_return_first', 'ev_graveyard_enter', 'ev_keeper_greets', 'ev_oss_enter', 'ev_boss_rest'];   // the beats of the first page's cards, in their order
const NEWER = '더 새로운 판의 기록';   // PIECE 2: a saved game of a newer app, wherever its place would be named
const TEXT = storyOf().TEXT;
const NIGHT = { now: '오늘 밤 · 1797', past: '그 밤 · 1697' };
const WHY = { empty: '코드를 먼저 붙여 넣으세요.', foreign: '이 게임의 기록 코드가 아닙니다.', version: '더 새로운 판에서 만든 코드입니다. 앱을 새 판으로 바꾼 뒤 다시 해 보세요.', broken: '코드가 온전하지 않습니다. 처음부터 끝까지 다시 복사해 주세요.', device: '이 기기에서는 이 코드를 풀 수 없습니다.' };
const when = (s) => { const d = new Date(Number(s.t) || 0), h = d.getHours(); return Number(s.t) > 0 ? `${d.getMonth() + 1}월 ${d.getDate()}일 ${h < 12 ? '오전' : '오후'} ${h % 12 || 12}:${String(d.getMinutes()).padStart(2, '0')}` : ''; };
/** what a saved game says about itself: { place, night, time, date } (time '' for a save that never counted it) */
export function describe(s) {
  if (!understands(s)) return { place: NEWER, night: '', time: '', date: when(s), newer: true };
  const a = TEXT.areas[s.area], m = Number.isFinite(s.pt) ? Math.floor(s.pt / 60) : -1, d = new Date(Number(s.t) || 0), h = d.getHours();
  return { place: a?.name ?? '알 수 없는 곳', night: NIGHT[s.era === 'past' ? 'past' : 'now'], time: m < 0 ? '' : m < 1 ? '1분 안쪽' : m < 60 ? `${m}분` : `${Math.floor(m / 60)}시간 ${m % 60}분`,
    date: Number(s.t) > 0 ? `${d.getMonth() + 1}월 ${d.getDate()}일 ${h < 12 ? '오전' : '오후'} ${h % 12 || 12}:${String(d.getMinutes()).padStart(2, '0')}` : '' };
}
const line = (...a) => a.filter(Boolean).join('  ·  ');

export class Pages {
  /** host: { title: bool, onPlay(slot, fresh), onBench(), onClose(), scenes() -> list | null, more: the later pages of 「장면 고르기」 [{ label, list() -> cards | null }] (left out in a game of chapter 1), thumbs(page) -> image | null } */
  constructor(game, host) {
    this.game = game; this.host = host; this.page = ''; this.stack = []; this.items = []; this.menu = new TapMenu(0); this.t = 0; this.key = ''; this.c = null; this.R = { x: 0, y: 0, w: 1, h: 1 }; this.ask = null; this.box = null; this.busy = false; this.rev = 0; this.say = ''; this.sayT = 0; this.sayBad = false; this.big = pieceOf() >= 2;
    loadAtlas('assets/v2/ui/gem/', pieceOf() >= 4); onAtlas(() => { this.rev++; });
  }
  release() { this.box?.close(); this.box = null; if (this.c) { this.c.width = this.c.height = 1; this.c = null; } }
  resize() { this.rev++; this.box?.place(); }
  // ───────── moving between pages ─────────
  open(page, o = {}) { if (this.page) this.stack.push([this.page, this.menu.index, this.arg]); this._to(page, o.index ?? 0, o.arg ?? null); }
  back() {
    if (this.page === 'ask') this.box?.hide(false); else { this.box?.close(); this.box = null; }   // (a question over the code page: the field comes back with the page)
    const p = this.stack.pop();
    if (!p) { this.host.onClose?.(); return; }
    this._to(p[0], p[1], p[2]);
  }
  home(index = 0) { this.box?.close(); this.box = null; this.stack.length = 0; this._to('main', index, null); }
  _to(page, index, arg) { const first = this.page === ''; this.page = page; this.arg = arg; this.t = 0; this._at = performance.now(); this.rev++; this.menu = new TapMenu(0, { index: 0 }); this._want = index;
    if (first) this.menu.age = 1;   // the first list of all has no list before it whose second tap could fall on it: armed at once (the guard counts ticks, and while the living picture loads a quarter of a second of ticks lasted more than a second: a tap was lost)
    this.say = ''; this.layout(); }
  note(t, bad = false) { this.say = t; this.sayT = 4.5; this.sayBad = bad; this.rev++; audio.sfx(bad ? 'menu_cancel' : 'item'); }
  // ───────── measures ─────────
  _m() {
    const g = this.game, S = hudSafe(g), W = g.viewW, H = g.viewH, css = Math.max(0.3, (g.canvas?.getBoundingClientRect?.().width || W) / W), M = this.M ?? (this.M = {});
    M.W = W; M.H = H; M.css = css; M.l = S.l || 0; M.r = S.r || 0; M.t = S.t || 0; M.b = S.b || 0; M.s = g.scale || 1; M.tall = H > 600; return M;
  }
  /** letters: n logical px, never under 12.5 css px */
  _ts(n) { return Math.max(n, 12.5 / this.M.css); }
  _touch(min = 48) { return (this.big ? Math.max(57, min) : min) / this.M.css; }   // (PIECE 2: every target at least 56 css px)
  // ───────── what is on the page ─────────
  layout() {
    const M = this._m(); this.items = []; this.R = { x: 0, y: 0, w: 10, h: 10 };
    this['_' + this.page]?.(M);
    this.menu.count = this.items.length; this.menu.cols = this.items.cols ?? 1;
    if (this._want !== null && this._want !== undefined) { this.menu.index = clamp(this._want, 0, Math.max(0, this.items.length - 1)); this._want = null; }
    this.menu.index = clamp(this.menu.index, 0, Math.max(0, this.items.length - 1));
    this.menu.clearHits(); for (let i = 0; i < this.items.length; i++) this.menu.hit(i, this.items[i]);
  }
  add(o) { this.items.push(o); return o; }
  /** the title's own rows: a column on the left third, under the lettering */
  _main(M) {
    const last = lastSlot(), sv = last >= 0 ? readSlot(last) : null, x = M.l + (M.tall ? 40 : 44), w = Math.min(M.tall ? 316 : 372, (M.W - M.l - M.r) * 0.36), top = M.t + (M.tall ? 212 : 164), bot = M.H - M.b - (M.tall ? 48 : 22);
    const n = sv ? 4 : 4, gap = M.tall ? 10 : 6, contH = sv ? (M.tall ? 96 : 84) : 0, room = bot - top - contH - gap * (n - (sv ? 0 : 1)), h = clamp(room / n, Math.min(this._touch(44), room / n), M.tall ? 68 : 84);
    if (sv && !M.tall) { this._mainLow(M, x, w, top, bot, sv, last); return; }
    let y = Math.max(top, bot - (contH + (sv ? gap : 0) + h * n + gap * (n - 1)));
    if (sv) { const d = describe(sv); this.add({ id: 'cont', x, y, w, h: contH, label: '이어하기', sub: line(d.place, d.night), sub2: line(d.time, d.date), big: true, on: () => this.host.onPlay(last, false) }); y += contH + gap; }
    for (const [id, label, on] of [['new', '새로 시작', () => this.newGame()], ['scenes', '장면 고르기', () => this.open('scenes')], ['saves', '기록 보관', () => this.open('saves')], ['settings', '설정', () => this.open('settings')]]) { this.add({ id, x, y, w, h, label, on }); y += h + gap; }
    this.R = { x: x - 14, y: this.items[0].y - 14, w: w + 28, h: y - this.items[0].y + 28 }; if (this.say) { this.R.w = M.W - M.r - this.R.x; this.R.h = M.H - M.b - this.R.y; }   // (a note stands at the foot of the free side: the baked picture must reach there)
  }
  /** PIECE 2 (S3): a phone lying down, with a game to go on with: the card above, the four rows under it two by two - every one at least 54 css px high (five in one column were 41) */
  _mainLow(M, x, w, top, bot, sv, last) {
    const gap = 8, contH = 84, h = Math.min(Math.max(54 / M.css, 78), (bot - top - contH - gap * 2) / 2), w2 = (w - gap) / 2, y0 = Math.max(top, bot - contH - gap * 2 - h * 2), d = describe(sv);
    this.add({ id: 'cont', x, y: y0, w, h: contH, label: '이어하기', sub: line(d.place, d.night), sub2: line(d.time, d.date), big: true, on: () => this.host.onPlay(last, false) });
    [['new', '새로 시작', () => this.newGame()], ['scenes', '장면 고르기', () => this.open('scenes')], ['saves', '기록 보관', () => this.open('saves')], ['settings', '설정', () => this.open('settings')]].forEach(([id, label, on], i) => this.add({ id, x: x + (i % 2) * (w2 + gap), y: y0 + contH + gap + (i >> 1) * (h + gap), w: w2, h, label, on, half: true }));
    this.R = { x: x - 14, y: y0 - 14, w: w + 28, h: contH + gap * 2 + h * 2 + 28 }; if (this.say) { this.R.w = M.W - M.r - this.R.x; this.R.h = M.H - M.b - this.R.y; }
  }
  _panel(M, w, h, title) {
    w = Math.min(w, M.W - M.l - M.r - 20); h = Math.min(h, M.H - M.t - M.b - 12);
    const x = M.l + (M.W - M.l - M.r - w) / 2, y = M.t + (M.H - M.t - M.b - h) / 2; this.R = { x, y, w, h, panel: true, title }; return this.R;
  }
  _saves(M) {
    const P = this._panel(M, M.tall ? 900 : 1040, M.tall ? 660 : 528, '기록 보관'), p = M.tall ? 22 : 18, head = M.tall ? 74 : 52, foot = this._touch(46), x = P.x + p, w = P.w - p * 2, gap = M.tall ? 12 : 8;
    const ch = (P.h - head - foot - p - gap * 3) / 3, bh = Math.max(this._touch(44), M.tall ? 58 : 0); P.cards = [];
    for (let i = 0; i < 3; i++) {
      const y = P.y + head + i * (ch + gap), st = slotState(i), s = st === 'save' ? readSlot(i) : null; P.cards.push({ i, x, y, w, h: ch, st, d: s ? describe(s) : null, used: s && lastSlot() === i });
      const B = st === 'save' ? [['play', '이어하기', () => this.host.onPlay(i, false)], ['out', '코드 내보내기', () => this.codeOut(i)], ['in', '코드 가져오기', () => this.codeIn(i)], ['del', '지우기', () => this.erase(i)]]
        : st === 'other' ? [['in', '코드 가져오기', () => this.codeIn(i)], ['del', '지우기', () => this.erase(i)]] : [['new', '새로 시작', () => this.pickDiff(() => this.host.onPlay(i, true))], ['in', '코드 가져오기', () => this.codeIn(i)]];
      const bx = M.tall ? x + 14 : x + w * 0.36, bw = (x + w - 14 - bx - 8 * 3) / 4, by = M.tall ? y + ch - bh - 12 : y + (ch - Math.min(bh, ch - 12)) / 2, h = Math.min(bh, ch - 12);
      B.forEach(([id, label, on], k) => this.add({ id: id + i, x: bx + k * (bw + 8), y: by, w: bw, h, label, on, btn: true, first: id === 'play' }));
    }
    this._backRow(P, foot, p); this.items.cols = 0;
  }
  _backRow(P, foot, p, label = '돌아가기') { this.add({ id: 'back', x: P.x + P.w / 2 - 110, y: P.y + P.h - foot - p * 0.55, w: 220, h: foot, label, on: () => { audio.sfx('menu_cancel'); this.back(); }, btn: true, quiet: true }); }
  _scenes(M) {
    if (this.host.more) return this._scenesMore(M);
    const L = this.host.scenes?.() ?? null, P = this._panel(M, M.tall ? 900 : 1080, M.tall ? 690 : 530, '장면 고르기'), p = M.tall ? 22 : 16, head = M.tall ? 74 : 50, foot = this._touch(44), cols = M.tall ? 3 : 5, rows = M.tall ? 3 : 2, gap = M.tall ? 12 : 9;
    if (L) { const cw = (P.w - p * 2 - gap * (cols - 1)) / cols, ch = (P.h - head - foot - p - gap * rows) / rows; L.forEach((s, i) => this.add({ id: 'scene_' + s.id, x: P.x + p + (i % cols) * (cw + gap), y: P.y + head + Math.floor(i / cols) * (ch + gap), w: cw, h: ch, scene: s, cell: i, on: () => this.playScene(s) })); }
    this._backRow(P, foot, p); this.items.cols = L ? cols : 1;
  }
  /** PIECE 2: the page is several pages, one for each chapter after the first three. A card of a later page opens once its beat was reached in one of the three places; the first card of every page is always open, so that a new chapter can be begun by who has not finished the one before. The first page is always there, the others once they have cards. */
  _scenesMore(M) {
    const more = this.host.more; if (this.part === undefined) { this.part = 0; for (let k = more.length; k > 0 && this.part === 0; k--) if (more[k - 1].list()?.some((s) => this.reached(s))) this.part = k; }
    const part = this.part, L = (part ? more[part - 1].list() : this.host.scenes?.()) ?? null, P = this._panel(M, M.tall ? 900 : 1080, M.tall ? 704 : 536, '장면 고르기'), p = M.tall ? 22 : 16, head = M.tall ? 74 : 50, foot = this._touch(57), cols = M.tall ? 3 : 5, rows = M.tall ? 3 : 2, gap = M.tall ? 12 : 9;
    if (L) { const cw = (P.w - p * 2 - gap * (cols - 1)) / cols, ch = (P.h - head - foot - p - gap * rows) / rows, n4 = part && cols === 5 && L.length <= 8; L.forEach((s, i) => { const k = n4 ? 4 : cols, x0 = n4 ? (cw + gap) / 2 : 0, open = !part || i === 0 || this.reached(s); this.add({ id: 'scene_' + s.id, x: P.x + p + x0 + (i % k) * (cw + gap), y: P.y + head + Math.floor(i / k) * (ch + gap), w: cw, h: ch, scene: s, cell: i, part, shut: !open, on: () => (open ? this.playScene(s) : this.note('아직 닿지 않은 장면입니다.', true)) }); }); }
    const y = P.y + P.h - foot - p * 0.55, w = Math.min(210, (P.w - p * 2 - 24) / 4);
    [['서막~3장', 0], ...more.map((q, i) => [q.label, i + 1]).filter(([, k]) => k === 1 || more[k - 1].list()?.length > 0)].forEach(([label, k], at) => this.add({ id: 'part' + k, x: P.x + p + at * (w + 10), y, w, h: foot, label, btn: true, tab: true, chosen: part === k, first: part === k, on: () => { this.part = k; this.say = ''; this.sayT = 0; this.menu.age = 0; this._at = performance.now(); this.rev++; } }));
    this.add({ id: 'back', x: P.x + P.w - p - w, y, w, h: foot, label: '돌아가기', on: () => { audio.sfx('menu_cancel'); this.back(); }, btn: true, quiet: true });
    P.head2 = !L; this.items.cols = 0;
  }
  /** was the beat of this card reached in one of the three places? */
  reached(s) { for (let i = 0; i < SAVE_KEYS.length; i++) { const d = readSlot(i)?.story?.done; if (Array.isArray(d) && d.includes(s.after)) return true; } return false; }
  _settings(M) {
    const g = this.game, s = g.settings ?? {}, inGame = !this.host.title, pct = (v) => (v > 0.001 ? Math.round(v * 100) + '%' : '끔');
    const vib = s.vibration === false || s.vibeLevel === 'off' ? 'off' : s.vibeLevel ?? 'mid';
    const rows = [
      { id: 'music', label: '음악', bar: s.musicVol ?? 0.6, val: pct(s.musicVol ?? 0.6), set: (v) => { s.musicVol = v; } }, { id: 'sfx', label: '효과음과 종소리', bar: s.sfxVol ?? 0.8, val: pct(s.sfxVol ?? 0.8), set: (v) => { s.sfxVol = v; } },
      { id: 'vibe', label: '진동', opts: [['off', '끔'], ['low', '약하게'], ['mid', '보통'], ['high', '세게']], cur: vib, set: (v) => { s.vibeLevel = v; s.vibration = v !== 'off'; if (v !== 'off') { try { navigator.vibrate?.({ low: 20, mid: 40, high: 64 }[v]); } catch { /* none */ } } } },
      { id: 'shake', label: '화면 흔들림', opts: [[0, '없음'], [0.5, '절반'], [1, '그대로']], cur: SET.shake(g), set: (v) => { s.screenShake = v; if (v > 0) s.reduceMotion = false; } },
      { id: 'bright', label: '화면 밝기', hint: inGame ? '' : '이야기 안에서 바뀝니다', opts: [[0, '보통'], [1, '밝게'], [2, '더 밝게']], cur: SET.bright(), set: (v) => SET.setBright(v), own: true },
      { id: 'quality', label: '그림 품질', hint: inGame ? '게임을 다시 열 때 바뀝니다' : '', opts: [['auto', '자동'], ['high', '높게'], ['light', '가볍게']], cur: SET.quality(), set: (v) => SET.setQuality(v), own: true },
      { id: 'talk', label: '대사 글자', opts: [['normal', '보통'], ['large', '크게']], cur: SET.talkSize(), set: (v) => SET.setTalkSize(v), own: true },
    ];
    if (inGame) rows.push({ id: 'diff', label: '난이도', hint: '다음 공격부터 바뀝니다', opts: DIFFICULTY_IDS.map((q) => [q, DIFFICULTY[q].name]), cur: difficulty().id, set: (v) => setDifficulty(v), own: true });
    rows.push({ id: 'pad', label: '단추 모양', opts: [[true, '새 단추'], [false, '옛 단추']], cur: SET.newButtons(), set: (v) => SET.setNewButtons(v), own: true, ask: (v, yes) => this._askPad(v, yes) });   // MEND2: also in the game, behind a question
    const two = !M.tall, nr = two ? Math.ceil(rows.length / 2) : rows.length, head = M.tall ? 74 : 48, foot = this._touch(two ? 54 : 44), p = M.tall ? 24 : 14, rh = clamp((M.H - M.t - M.b - 12 - head - foot - p * 1.6) / nr, 30, M.tall ? 66 : 88), P = this._panel(M, two ? 1080 : 780, head + foot + p * 1.6 + rh * nr, '설정');   // PIECE 2 (S3): lying down the rows stand in two columns: in one they were 33 css px high
    P.rows = [];
    rows.forEach((r, i) => {
      const w = two ? (P.w - p * 2 - 20) / 2 : P.w - p * 2, y = P.y + head + (i % nr) * rh, x = P.x + p + (i >= nr ? w + 20 : 0), cx = x + w * 0.34, cw = w * 0.66; P.rows.push({ ...r, x, y, w, h: rh, cx, cw });
      this.add({ id: r.id, x, y: y + 2, w, h: rh - 4, on: () => this._setAt(r, cx, cw), row: r, setting: true });
    });
    const f = P.y + P.h - foot - p * 0.55, w2 = 220;
    if (!inGame) { this.add({ id: 'bench', x: P.x + P.w / 2 - w2 - 8, y: f, w: w2, h: foot, label: '성능 진단', btn: true, quiet: true, on: () => { audio.sfx('menu_ok'); this.host.onBench?.(); } }); this.add({ id: 'back', x: P.x + P.w / 2 + 8, y: f, w: w2, h: foot, label: '돌아가기', btn: true, quiet: true, on: () => { audio.sfx('menu_cancel'); this.back(); } }); }
    else this._backRow(P, foot, p);
    this.items.cols = 1;
  }
  /** a press on a settings row: the part of the row under the finger, or (key, pad) the next value */
  _setAt(r, cx, cw) {
    const x = input.pointer.x, tap = input.pointer.tapped;
    if (r.bar !== undefined) { const v = tap && x >= cx - 12 ? clamp(Math.round((x - (cx + 12)) / (cw - 104) * 10) / 10, 0, 1) : tap ? null : (r.bar >= 0.999 ? 0 : clamp(Math.round(r.bar * 10 + 1) / 10, 0, 1)); if (v !== null) this._set(r, v); return; }
    const n = r.opts.length; let k = r.opts.findIndex((q) => q[0] === r.cur);
    if (tap && x >= cx) k = clamp(Math.floor((x - cx) / (cw / n)), 0, n - 1); else k = (k + 1) % n;
    this._set(r, r.opts[k][0]);
  }
  _set(r, v, sure = false) {
    if (r.ask && v !== r.cur && !sure) { r.ask(v, () => this._set(r, v, true)); return; }
    const g = this.game; r.set(v);
    if (!r.own) { try { saves.saveSettings(g.settings); } catch { /* storage */ } audio.setVolumes(g.settings.musicVol, g.settings.sfxVol); }
    audio.sfx(r.id === 'sfx' ? 'coin' : 'menu_move'); this.host.onSetting?.(r.id, v); this.rev++;
  }
  _nudge(d) {
    const it = this.items[this.menu.index], r = it?.row; if (!r) return;
    if (r.bar !== undefined) { this._set(r, clamp(Math.round(r.bar * 10 + d) / 10, 0, 1)); return; }
    const k = r.opts.findIndex((q) => q[0] === r.cur), n = clamp(k + d, 0, r.opts.length - 1); if (n !== k) this._set(r, r.opts[n][0]);
  }
  /** MEND2: old or new buttons: what changes is said first. In the game a yes closes the settings: he plays on with the other buttons */
  _askPad(v, yes) {
    const go = () => { yes(); if (this.host.title) this.back(); else { this.stack.length = 0; this.back(); } };
    this.question(v ? '새 단추로 바꿀까요?' : '옛 단추로 바꿀까요?', v ? ['화면의 단추와 촛불이 새 모양으로 바뀝니다.', '지도, 연대기, 가방도 열 수 있습니다.'] : ['화면의 단추와 촛불이 처음 판의 모양으로 바뀝니다.', '옛 단추에서는 지도, 연대기, 가방, 가게를 열 수 없습니다.', this.host.title ? '설정에서 언제든 되돌릴 수 있습니다.' : '멈춤 화면에서 언제든 되돌릴 수 있습니다.'], [['그대로 둔다', () => this.back()], [v ? '새 단추로 바꾼다' : '옛 단추로 바꾼다', go]]);
  }
  /** a question: { title, text, rows: [[label, fn, danger]] } - the first row is the safe one */
  _ask(M) {
    const A = this.arg, ts = this._ts(M.tall ? 20 : 19), w = Math.min(620, M.W - 60), L = []; for (const q of A.text) for (const l of wrapLines(q, w - 64, ts, 600)) L.push(l);
    const rh = Math.max(this._touch(48), 54), head = A.title ? 66 : 26, P = this._panel(M, w, head + L.length * ts * 1.5 + 22 + A.rows.length * (rh + 8) + 18, A.title ?? ''); P.lines = L; P.ts = ts; P.head = head;
    let y = P.y + P.h - 18 - A.rows.length * (rh + 8) + 8; for (const [label, on, danger] of A.rows) { this.add({ id: label, x: P.x + 32, y, w: P.w - 64, h: rh, label, on, btn: true, danger }); y += rh + 8; }
  }
  _code(M) {
    const A = this.arg, P = this._panel(M, 700, M.tall ? 440 : 400, A.out ? '코드 내보내기' : '코드 가져오기'), p = 26, foot = this._touch(48), ts = this._ts(17);
    P.lines = wrapLines(A.out ? `${NUM[A.slot]} 자리의 기록입니다. 이 글을 복사해 두면 다른 기기에서도 이어 할 수 있습니다.` : `보관해 둔 코드를 붙여 넣으세요. ${NUM[A.slot]} 자리에 들어갑니다.`, P.w - p * 2, ts, 500); P.ts = ts; P.head = 70;
    const ty = P.y + 70 + P.lines.length * ts * 1.45 + 8, by = P.y + P.h - foot - 20, B = A.out ? [['copy', '복사하기', () => this._copy()], ['back', '닫기', () => { audio.sfx('menu_cancel'); this.back(); }]] : [['paste', '붙여넣기', () => this._paste()], ['get', '가져오기', () => this._take()], ['back', '그만두기', () => { audio.sfx('menu_cancel'); this.back(); }]];
    const bw = (P.w - p * 2 - 12 * (B.length - 1)) / B.length; B.forEach(([id, label, on], i) => this.add({ id, x: P.x + p + i * (bw + 12), y: by, w: bw, h: foot, label, on, btn: true }));
    this.items.cols = 0; const sayH = this._ts(16) * 1.6; P.sayY = by - sayH * 0.55; this.boxR = { x: P.x + p, y: ty, w: P.w - p * 2, h: Math.max(40, by - sayH - 6 - ty) };
    this.box?.place();
  }
  // ───────── what the rows do ─────────
  question(title, text, rows) { this.open('ask', { arg: { title, text, rows } }); }
  _what(i) { const s = readSlot(i); if (!s) return '읽을 수 없는 기록'; if (!understands(s)) return NEWER; const d = describe(s); return `${d.place}, ${d.night}${d.time ? `, ${d.time} 동안 한 기록` : d.date ? `, ${d.date}의 기록` : ''}`; }
  /** 새로 시작: into an empty place; when there is none, which one to give up - and what would be lost with it */
  newGame() { this.pickDiff(() => this._newGame()); }
  /** BALANCE: how hard - three rows with a sentence each, then on */
  pickDiff(then) { this.open('diff', { arg: { then }, index: 1 }); }
  _diff(M) {
    const rh = Math.max(M.tall ? 92 : 80, this.big ? this._touch() : 0), foot = this._touch(46), head = M.tall ? 80 : 56, p = M.tall ? 26 : 18, P = this._panel(M, 640, head + (rh + 10) * 3 + foot + p * 1.6, '난이도'); let y = P.y + head;
    for (const id of DIFFICULTY_IDS) { const d = DIFFICULTY[id]; this.add({ id: 'diff_' + id, x: P.x + p, y, w: P.w - p * 2, h: rh, label: d.name, line: d.line, btn: true, first: true, on: () => { setDifficulty(id); this.arg.then(); } }); y += rh + 10; }
    this._backRow(P, foot, p); this.items.cols = 1;
  }
  _newGame() { const e = emptySlot(); if (e >= 0) this.host.onPlay(e, true); else this.pickPlace('새로 시작', '빈자리가 없습니다. 어느 기록을 지우고 새로 시작할까요?', (i) => this.host.onPlay(i, true)); }
  pickPlace(title, text, fn) {
    this.question(title, [text], [['그만둔다', () => this.back()], ...SAVE_KEYS.map((k, i) => [`${NUM[i]} 자리 — ${this._short(i)}`, () => this.question('기록을 지웁니다', [`${NUM[i]} 자리의 기록이 사라집니다.`, this._what(i) + '.', '되돌릴 수 없습니다.'], [['그만둔다', () => this.back()], ['지우고 시작한다', () => fn(i), true]])])]);
  }
  _short(i) { const s = readSlot(i); if (!s) return '읽을 수 없는 기록'; if (!understands(s)) return NEWER; const d = describe(s); return line(d.place, d.night, d.time || d.date); }
  erase(i) { this.question('지우기', [`${NUM[i]} 자리의 기록을 지울까요?`, this._what(i) + '.', '되돌릴 수 없습니다.'], [['그만둔다', () => this.back()], ['지운다', () => { clearSlot(i); this.back(); this.note(`${NUM[i]} 자리를 비웠습니다.`); }, true]]); }
  playScene(s) { this.pickDiff(() => this._playScene(s)); }   // a scene asks how hard it shall be, as a new game does
  _playScene(s) {
    const own = s.save ? { ...s.save, ch: { ...(s.save.ch ?? {}), diff: difficulty().id } } : null;   // (the save carries the choice: chapter.js load)
    const go = (i) => { if (!s.save) { this.host.onPlay(i, true); return; } if (!writeSlot(i, { ...own, t: Date.now() })) { this.back(); this.note('기기의 저장 공간이 모자라 장면을 열지 못했습니다.', true); return; } this.host.onPlay(i, false); };
    const e = emptySlot(); if (e >= 0) go(e); else this.pickPlace('장면 고르기', `「${s.name}」 장면을 넣을 빈자리가 없습니다. 어느 기록을 지울까요?`, go);
  }
  async codeOut(i) {
    if (this.busy) return; this.busy = true; const s = readSlot(i); let c = ''; try { c = s ? await encodeSave(s) : ''; } catch { c = ''; } this.busy = false;
    if (!c) { this.note('이 기록은 코드로 만들 수 없습니다.', true); return; }
    this.open('code', { arg: { out: true, slot: i } }); this.box = new CodeBox(this.game, () => this.boxR, { value: c, readOnly: true, label: '기록 코드' });
  }
  codeIn(i) { this.open('code', { arg: { out: false, slot: i }, index: 0 }); this.box = new CodeBox(this.game, () => this.boxR, { value: '', readOnly: false, label: '기록 코드 넣는 칸', placeholder: '여기에 코드를 붙여 넣으세요', onEnter: () => this._take() }); }
  async _copy() { const b = this.box; if (!b) return; const ok = await b.copy(); if (this.box === b) this.note(ok ? '코드를 복사했습니다.' : '저절로 복사하지 못했습니다. 글을 길게 눌러 직접 복사하세요.', !ok); }
  async _paste() { const b = this.box; if (!b) return; const ok = await b.paste(); if (this.box === b) this.note(ok ? '붙여 넣었습니다. 「가져오기」를 누르세요.' : '칸을 길게 눌러 직접 붙여 넣으세요.', !ok); }
  async _take() {
    const b = this.box, i = this.arg?.slot; if (!b || this.busy) return; this.busy = true; const r = await decodeSave(b.value); this.busy = false; if (this.box !== b) return;
    if (!r.save) { this.note(WHY[r.why] ?? WHY.broken, true); return; }
    if (!TEXT.areas[r.save.area]) { this.note(WHY.version, true); return; }
    const put = () => { const ok = writeSlot(i, r.save); while (this.page !== 'saves' && this.stack.length) this.back(); this.note(ok ? `${NUM[i]} 자리에 기록을 가져왔습니다.` : '기기의 저장 공간이 모자라 가져오지 못했습니다.', !ok); };
    if (slotState(i) === 'empty') { put(); return; }
    b.hide(true); this.question('코드 가져오기', [`${NUM[i]} 자리에 있던 기록이 사라집니다.`, this._what(i) + '.', '그래도 가져올까요?'], [['그만둔다', () => this.back()], ['가져온다', put, true]]);
  }
  // ───────── each tick ─────────
  update(dt) {
    this.t += dt; if (this.sayT > 0 && (this.sayT -= dt) <= 0) { this.say = ''; this.rev++; }
    this.box?.place(); if (this.busy) return;
    const m = this.menu, it = this.items[m.index]; { const real = (performance.now() - this._at) / 1000; if (m.age < real) m.age = real; }   // (the guard against the second tap of a double tap counts the clock on the wall, not the ticks: on a slow phone a quarter of a second of ticks lasted a second and more, and a tap was lost)
    if (it?.setting && !input.pointer.tapped) { if (input.pressed('left')) { this._nudge(-1); return; } if (input.pressed('right')) { this._nudge(1); return; } }
    if (this.host.slow?.()) m.repeat = 0.4;   // while the living picture loads or crosses a frame can be long: one short press must stay one step (no key repeat then)
    let r;
    if (this.items.cols === 0) r = this._free(dt); else r = m.update(dt);
    if (m.moved) audio.sfx('menu_move');
    if (r === 'confirm') { const q = this.items[m.index]; if (q) { if (q.id !== 'back' && !q.setting) audio.sfx('menu_ok'); q.on(); } }
    else if ((r === 'cancel' || input.pressed('menu')) && (this.page !== 'main')) { audio.sfx('menu_cancel'); const last = this.arg?.rows?.[0]; if (this.page === 'ask' && last) last[1](); else this.back(); }
  }
  /** keys on a page whose buttons do not stand in a grid: the nearest one in that direction (touch stays with the TapMenu) */
  _free(dt) {
    const m = this.menu, D = [['up', 0, -1], ['down', 0, 1], ['left', -1, 0], ['right', 1, 0]]; m.moved = false;
    for (const [a, dx, dy] of D) {
      if (!input.pressed(a)) continue; const o = this.items[m.index], ox = o.x + o.w / 2, oy = o.y + o.h / 2; let best = -1, bd = 1e9;
      this.items.forEach((q, i) => { const x = q.x + q.w / 2 - ox, y = q.y + q.h / 2 - oy, f = x * dx + y * dy, s = Math.abs(x * dy) + Math.abs(y * dx); if (i === m.index || f < 4 || (dx && s > 20)) return; const d = f + s * 0.6; if (d < bd) { bd = d; best = i; } });
      if (best >= 0) { m.index = best; m.moved = true; } return null;
    }
    const i = m.index, r = m.update(dt); if (r === null && !input.pointer.tapped && m.index !== i) { m.index = i; m.moved = false; } return r;
  }
  // ───────── drawing ─────────
  draw(ctx, alpha = 1) {
    const g = this.game, M = this._m(), k = `${this.page}|${this.rev}|${this.menu.index}|${M.W}|${M.H}|${M.s}|${M.l}|${M.t}|${M.r}|${M.b}`;
    if (k !== this.key) { this.layout(); this.key = `${this.page}|${this.rev}|${this.menu.index}|${M.W}|${M.H}|${M.s}|${M.l}|${M.t}|${M.r}|${M.b}`; this._bake(M); }
    const a = clamp(this.t / 0.2, 0, 1) * alpha, R = this.R, e = 1 - (1 - a) * (1 - a);
    if (R.panel) { ctx.globalAlpha = a * 0.5; ctx.fillStyle = '#04050c'; ctx.fillRect(0, 0, g.viewW, g.viewH); }
    if (a <= 0.003) return; ctx.globalAlpha = a; ctx.drawImage(this.c, R.x - 12 - (R.panel ? 0 : (1 - e) * 26), R.y - 12 + (R.panel ? (1 - e) * 10 : 0), this.c.width / this.sc, this.c.height / this.sc); ctx.globalAlpha = 1;
  }
  _text(c, str, x, y, size, o = {}) {
    const f = fitText(str, size, o.max ?? 0, o.weight ?? 700, o.family ?? FONTS.body); c.font = `${o.weight ?? 700} ${f.size}px ${o.family ?? FONTS.body}`; c.textAlign = o.align ?? 'left'; c.textBaseline = 'middle'; c.lineJoin = 'round';
    c.lineWidth = o.lw ?? 3; c.strokeStyle = 'rgba(4,5,14,0.82)'; c.strokeText(f.str, x, y); c.fillStyle = o.color ?? COL.silver; c.fillText(f.str, x, y); c.textBaseline = 'alphabetic';
  }
  _bake(M) {
    const R = this.R, s = (this.sc = Math.min(M.s, 3)), cw = Math.ceil((R.w + 24) * s), ch = Math.ceil((R.h + 24) * s);
    if (!this.c) this.c = makeCanvas(cw, ch); else if (this.c.width !== cw || this.c.height !== ch) { this.c.width = cw; this.c.height = ch; }
    const c = this.c.getContext('2d'); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, cw, ch); c.setTransform(s, 0, 0, s, (12 - R.x) * s, (12 - R.y) * s);
    if (R.panel) {
      if (!this.host.title) { chamfer(c, R.x, R.y, R.w, R.h, 16); c.fillStyle = 'rgba(7,9,22,0.74)'; c.fill(); }   // MEND2: over the game the candles behind it do not show through the words
      glassPanel(c, R.x, R.y, R.w, R.h, { cut: 16, dense: this.host.title ? 0.82 : 0.92 });
      for (let i = 0; i < 4; i++) { c.save(); c.translate(R.x + (i % 2 ? R.w - 3 : 3), R.y + (i > 1 ? R.h - 3 : 3)); c.scale(i % 2 ? -1 : 1, i > 1 ? -1 : 1); sprite(c, 'orn_corner', 22, 22, 44, 44); c.restore(); }
      if (R.title) { const b = bakeText(R.title, s, { size: M.tall ? 28 : 24, family: FONTS.title, weight: 800, fill: ['#ffffff', '#c3d3f6'], lw: 3.5, stroke: 'rgba(6,6,18,0.86)' }), ty = R.y + (M.tall ? 34 : 25); c.drawImage(b.c, R.x + R.w / 2 - b.w / 2, ty - b.h / 2, b.w, b.h); hair(c, R.x + R.w / 2, ty + (M.tall ? 24 : 19), Math.min(300, R.w * 0.42)); }
    }
    if (R.lines) R.lines.forEach((l, i) => this._text(c, l, R.x + R.w / 2, R.y + R.head + R.ts * (0.7 + i * 1.48), R.ts, { align: 'center', weight: 600, max: R.w - 40 }));
    if (this.page === 'saves') this._bakeCards(c, M);
    if (this.page === 'settings') this._bakeSettings(c, M);
    if (this.page === 'scenes' && (this.items.length < 2 || R.head2)) this._text(c, '장면을 불러오는 중입니다.', R.x + R.w / 2, R.y + R.h / 2, this._ts(18), { align: 'center' });
    this.items.forEach((it, i) => { if (!it.setting) this._bakeItem(c, it, i === this.menu.index, M); });
    if (this.say) {
      const ts = this._ts(16), col = this.sayBad ? '#ffb9c0' : COL.ice, back = this.page === 'saves' ? this.items.find((i) => i.id === 'back') : null, two = this.page === 'scenes' && this.items.find((i) => i.id === 'part1'), main = this.page === 'main', room = back ? back.x - R.x - 34 : main ? R.w - this.items[0].w - 44 : 0, w0 = measure(this.say, ts, 700) + 36;
      if (R.sayY) this._text(c, this.say, R.x + R.w / 2, R.sayY, ts, { align: 'center', max: R.w - 40, color: col });
      else {   // the places' page keeps its note in the free corner beside 돌아가기 (in two lines when it is long): over the first card's edge it hid the card's frame
        const cut = (back || main) && w0 > Math.min(room, 420) ? (main && this.say.indexOf('. ') > 0 ? this.say.indexOf('. ') + 1 : this.say.lastIndexOf(' ', Math.ceil(this.say.length * 0.56))) : -1, L = cut > 0 ? [this.say.slice(0, cut), this.say.slice(cut + 1)] : [this.say], w = Math.max(...L.map((l) => measure(l, ts, 700))) + 36, h = ts * (0.35 + 1.35 * L.length);
        const cx = back ? R.x + 22 + room / 2 : main ? R.x + R.w - 16 - room / 2 : two ? R.x + R.w - 24 - w / 2 : R.x + R.w / 2, cy = two ? R.y + (M.tall ? 37 : 26) : back ? back.y + back.h / 2 : main ? M.H - M.b - 26 - h / 2 : R.y + (M.tall ? 60 : 44) + ts * 0.88;
        chamfer(c, cx - w / 2, cy - h / 2, w, h, 7); c.fillStyle = 'rgba(8,10,26,0.94)'; c.fill(); c.lineWidth = 1.2; c.strokeStyle = this.sayBad ? COL.ruby : COL.ice; c.stroke(); L.forEach((l, i) => this._text(c, l, cx, cy + (i - (L.length - 1) / 2) * ts * 1.35, ts, { align: 'center', max: back || main ? room - 12 : R.w - 40, color: col })); } }   // (VERIFY1: on the first page a note stands at the foot of the free side: on the card of 이어 하기 it hid the card and was cut at its width - 'put a newer app on' was the half that was missing)
  }
  _bakeItem(c, it, sel, M) {
    const { x, y, w, h } = it, touch = input.mode === 'touch', on = sel && (!touch || it.id === 'cont' || !this.R.panel);
    if (it.scene) { this._bakeScene(c, it, on, M); return; }
    if (it.btn) {
      glassPanel(c, x, y, w, h, { cut: 8, shadow: false, dense: on ? 0.42 : it.quiet ? 0.2 : 0.3, accent: on ? 'gold' : null }); chamfer(c, x, y, w, h, 8); c.lineWidth = on || it.chosen ? 1.8 : 1.1; c.strokeStyle = on || it.chosen ? COL.gold : it.danger ? 'rgba(226,54,78,0.85)' : 'rgba(191,214,255,0.42)'; c.stroke();
      if (it.line) this._text(c, it.line, x + w / 2, y + h * 0.7, this._ts(16), { align: 'center', max: w - 24, weight: 600, color: COL.ice, lw: 2.6 });
      this._text(c, it.label, x + w / 2, y + h * (it.line ? 0.34 : 0.5) + 1, this._ts(it.line ? 22 : 17), { align: 'center', max: w - 14, color: on ? '#fff3d4' : it.danger ? '#ffc2c9' : it.first ? '#ffffff' : COL.silver }); return;
    }
    // a row of the title: dark glass that thins out towards the picture, a hairline under it, a cut stone in front of the chosen one
    chamfer(c, x, y, w, h, 10); const g = c.createLinearGradient(x, 0, x + w, 0), d = on ? 0.86 : 0.66; g.addColorStop(0, `rgba(10,13,32,${d})`); g.addColorStop(0.62, `rgba(12,16,38,${d * 0.82})`); g.addColorStop(1, 'rgba(12,16,38,0.16)'); c.fillStyle = g; c.fill();
    const e = c.createLinearGradient(x, 0, x + w, 0); e.addColorStop(0, on ? 'rgba(241,212,138,0.95)' : 'rgba(205,222,255,0.6)'); e.addColorStop(1, on ? 'rgba(241,212,138,0.1)' : 'rgba(205,222,255,0.04)'); c.strokeStyle = e; c.lineWidth = on ? 1.8 : 1.1; c.stroke();
    const gx = x + (it.half ? 19 : 26), gy = it.big ? y + h * (M.tall ? 0.27 : 0.23) : y + h / 2; stone(c, gx, gy, on ? 7.5 : 5.5, on);
    const ts = this._ts(it.big ? 25 : 22), tx = x + (it.half ? 34 : 46); this._text(c, it.label, tx, gy + 1, ts, { family: FONTS.title, weight: 800, max: w - (it.half ? 42 : 60), color: on ? '#fff3d4' : '#f4f7ff' });
    if (it.big) { this._text(c, it.sub, tx, y + h * (M.tall ? 0.58 : 0.54), this._ts(15.5), { weight: 700, max: w - 56, color: COL.ice, lw: 2.6 }); this._text(c, it.sub2, tx, y + h * (M.tall ? 0.82 : 0.83), this._ts(14), { weight: 600, max: w - 56, color: COL.silverDim, lw: 2.6 }); }
  }
  /** PIECE 2: the picture of a saved place: the last card of 「장면 고르기」 its story has reached (null = none) -> [image, cell] */
  _picOf(i) {
    const s = readSlot(i), d = s?.story?.done; const more = this.host.more; if (!more || !Array.isArray(d) || !understands(s)) return null; let k = -1;
    for (let part = more.length; part > 0; part--) { (more[part - 1].list() ?? []).forEach((q, n) => { if (d.includes(q.after)) k = n; }); if (k >= 0) { const im = this.host.thumbs(part); return im ? [im, k] : null; } }
    k = 0; CH1.forEach((e, n) => { if (d.includes(e)) k = n; }); if (s.story.flags?.elise_home) k = 8; const im = this.host.thumbs(0); return im ? [im, k] : null;
  }
  _bakeCards(c, M) {
    for (const q of this.R.cards) {
      glassPanel(c, q.x, q.y, q.w, q.h, { cut: 10, shadow: false, dense: 0.22 }); const pic = this._picOf(q.i); if (pic) this._pic(c, q, pic); const x = q.x + 18, tall = M.tall, iw = tall ? q.w - 36 : q.w * 0.36 - 26, y1 = q.y + (tall ? 25 : q.h * 0.25);
      this._text(c, `${NUM[q.i]} 자리`, x, y1, this._ts(tall ? 20 : 18), { family: FONTS.title, weight: 800, color: q.used ? COL.gold : '#ffffff' });
      if (q.used) this._text(c, '마지막으로 한 기록', q.x + (tall ? q.w - 18 : q.w * 0.36 - 8), y1, this._ts(13), { align: 'right', color: COL.gold, weight: 600 });
      if (!q.d) { this._text(c, q.st === 'other' ? '읽을 수 없는 기록' : '비어 있습니다', x, tall ? q.y + 56 : q.y + q.h * 0.6, this._ts(16), { color: COL.silverDim, weight: 600, max: iw }); continue; }
      if (tall) { this._text(c, line(q.d.place, q.d.night), x, q.y + 56, this._ts(18), { color: COL.ice, max: iw * 0.6 }); this._text(c, line(q.d.time, q.d.date), q.x + q.w - 18, q.y + 56, this._ts(15.5), { align: 'right', color: COL.silverDim, weight: 600, max: iw * 0.42 }); }
      else { this._text(c, line(q.d.place, q.d.night), x, q.y + q.h * 0.53, this._ts(16), { color: COL.ice, max: iw }); this._text(c, line(q.d.time, q.d.date), x, q.y + q.h * 0.79, this._ts(14), { color: COL.silverDim, weight: 600, max: iw }); }
    }
  }
  /** …behind the right half of its card (tall) or behind its words (wide), melting into the glass */
  _pic(c, q, [im, k]) {
    const cw = im.width / 3, ch = im.height / 3, tall = this.M.tall, w = tall ? q.w * 0.5 : q.w * 0.36, h = q.h - 2, x = tall ? q.x + q.w - w - 1 : q.x + 1, y = q.y + 1, z = Math.max(w / cw, h / ch), sw = w / z, sh = h / z, t = this._t ?? (this._t = makeCanvas(1, 1)), s = this.sc; t.width = Math.ceil(w * s); t.height = Math.ceil(h * s); const a = t.getContext('2d');
    a.drawImage(im, (k % 3) * cw + (cw - sw) / 2, Math.floor(k / 3) * ch + (ch - sh) * 0.45, sw, sh, 0, 0, t.width, t.height); a.globalCompositeOperation = 'destination-in'; const g = a.createLinearGradient(0, 0, t.width, 0); g.addColorStop(0, `rgba(0,0,0,${tall ? 0 : 0.42})`); g.addColorStop(tall ? 0.5 : 0.6, `rgba(0,0,0,${tall ? 0.5 : 0.42})`); g.addColorStop(1, `rgba(0,0,0,${tall ? 0.6 : 0})`); a.fillStyle = g; a.fillRect(0, 0, t.width, t.height);
    c.save(); chamfer(c, q.x + 1, q.y + 1, q.w - 2, q.h - 2, 10); c.clip(); c.drawImage(t, x, y, w, h); c.restore(); t.width = t.height = 1;
  }
  _bakeSettings(c, M) {
    this.R.rows.forEach((r, i) => {
      const sel = i === this.menu.index && input.mode !== 'touch', my = r.y + r.h / 2; if (sel) { chamfer(c, r.x, r.y + 2, r.w, r.h - 4, 8); c.fillStyle = 'rgba(241,212,138,0.12)'; c.fill(); c.lineWidth = 1.4; c.strokeStyle = COL.gold; c.stroke(); }
      this._text(c, r.label, r.x + 12, r.hint ? my - r.h * 0.16 : my, this._ts(18), { max: r.w * 0.34 - 18 }); if (r.hint) this._text(c, r.hint, r.x + 12, my + r.h * 0.27, this._ts(12.5), { max: r.w * 0.34 - 14, color: COL.silverDim, weight: 500, lw: 2 });
      if (r.y > this.R.rows[0].y + 1) { c.fillStyle = 'rgba(191,214,255,0.12)'; c.fillRect(r.x + 8, r.y, r.w - 16, 1); }
      if (r.bar !== undefined) {
        const x = r.cx + 12, w = r.cw - 104, k = clamp(r.bar, 0, 1); c.fillStyle = 'rgba(4,6,18,0.8)'; chamfer(c, x, my - 6, w, 12, 4); c.fill(); c.lineWidth = 1; c.strokeStyle = 'rgba(191,214,255,0.4)'; c.stroke();
        if (k > 0.001) { const g = c.createLinearGradient(x, 0, x + w, 0); g.addColorStop(0, '#5f7fc4'); g.addColorStop(1, COL.ice); c.fillStyle = g; chamfer(c, x + 1.5, my - 4.5, Math.max(4, (w - 3) * k), 9, 3); c.fill(); } stone(c, x + w * k, my, 11, true); this._text(c, r.val, r.x + r.w - 12, my, this._ts(16), { align: 'right', color: COL.ice });
      } else {
        const n = r.opts.length, bw = r.cw / n, bh = Math.min(r.h - 10, 48); r.opts.forEach((o, j) => { const x = r.cx + j * bw + 3, on = o[0] === r.cur; chamfer(c, x, my - bh / 2, bw - 6, bh, 7); c.fillStyle = on ? 'rgba(70,98,168,0.72)' : 'rgba(6,8,22,0.6)'; c.fill(); c.lineWidth = on ? 1.7 : 1; c.strokeStyle = on ? COL.ice : 'rgba(191,214,255,0.24)'; c.stroke(); this._text(c, o[1], x + (bw - 6) / 2, my + 1, this._ts(16), { align: 'center', max: bw - 14, color: on ? '#ffffff' : COL.silverDim }); });
      }
    });
  }
  _bakeScene(c, it, on, M) {
    if (it.shut) { this._bakeShut(c, it, on); return; }
    const { x, y, w, h, scene: s } = it, im = this.host.thumbs?.(it.part | 0), th = h - (M.tall ? 56 : 62); c.save(); chamfer(c, x, y, w, h, 9); c.clip(); c.fillStyle = 'rgba(8,10,26,0.92)'; c.fillRect(x, y, w, h);
    if (im && im.width) { const cw = im.width / 3, ch = im.height / 3, k = Math.max(w / cw, th / ch), sw = w / k, sh = th / k; c.drawImage(im, (it.cell % 3) * cw + (cw - sw) / 2, Math.floor(it.cell / 3) * ch + (ch - sh) * 0.45, sw, sh, x, y, w, th); }
    const g = c.createLinearGradient(0, y + th - 26, 0, y + th); g.addColorStop(0, 'rgba(8,10,26,0)'); g.addColorStop(1, 'rgba(8,10,26,0.92)'); c.fillStyle = g; c.fillRect(x, y + th - 26, w, 26.5); c.restore();
    chamfer(c, x, y, w, h, 9); c.lineWidth = on ? 2 : 1.1; c.strokeStyle = on ? COL.gold : s.era === 'past' ? 'rgba(150,190,255,0.6)' : 'rgba(226,120,120,0.5)'; c.stroke();
    this._text(c, s.name, x + 12, y + th + (h - th) * 0.26, this._ts(M.tall ? 18.5 : 17), { family: FONTS.title, weight: 800, max: w - 22, color: on ? '#fff3d4' : '#ffffff' });
    this._text(c, line(s.era === 'past' ? '그 밤' : '오늘 밤', s.min ? `${s.min}분쯤` : '처음'), x + 12, y + th + (h - th) * 0.72, this._ts(14), { weight: 600, max: w - 22, color: s.era === 'past' ? COL.ice : '#ffc9b8' });
  }
  /** a card whose beat was not reached yet: dark glass, a shut lock, no name and no picture */
  _bakeShut(c, it, on) {
    const { x, y, w, h } = it, cx = x + w / 2, cy = y + h * 0.42, r = Math.min(w, h) * 0.11; chamfer(c, x, y, w, h, 9); c.fillStyle = 'rgba(8,10,26,0.72)'; c.fill(); c.lineWidth = on ? 1.8 : 1; c.strokeStyle = on ? COL.gold : 'rgba(191,214,255,0.24)'; c.stroke();
    c.lineWidth = Math.max(1.6, r * 0.2); c.strokeStyle = 'rgba(191,214,255,0.5)'; c.beginPath(); c.arc(cx, cy - r * 0.5, r * 0.62, Math.PI, 0); c.lineTo(cx + r * 0.62, cy); c.moveTo(cx - r * 0.62, cy - r * 0.5); c.lineTo(cx - r * 0.62, cy); c.stroke(); chamfer(c, cx - r, cy, r * 2, r * 1.5, r * 0.25); c.fillStyle = 'rgba(191,214,255,0.34)'; c.fill();
    this._text(c, '아직 닿지 않은 장면', cx, y + h * 0.78, this._ts(14), { align: 'center', weight: 600, max: w - 16, color: COL.silverDim });
  }
  info() { const M = this.M; return { page: this.page, index: this.menu.index, css: M?.css, panel: { ...this.R, rows: undefined, cards: undefined }, say: this.say, items: this.items.map((i) => ({ id: i.id, x: i.x, y: i.y, w: i.w, h: i.h, label: i.label ?? i.row?.label ?? i.scene?.name })) }; }
}
/** a small cut stone (a lozenge with a lit half) */
export function stone(c, x, y, r, lit) {
  c.beginPath(); c.moveTo(x, y - r); c.lineTo(x + r * 0.72, y); c.lineTo(x, y + r); c.lineTo(x - r * 0.72, y); c.closePath(); c.fillStyle = lit ? '#f7e3b0' : '#a9c4ef'; c.fill(); c.lineWidth = 1.2; c.strokeStyle = 'rgba(4,5,14,0.8)'; c.stroke();
  c.beginPath(); c.moveTo(x, y - r * 0.82); c.lineTo(x, y + r * 0.82); c.lineTo(x - r * 0.58, y); c.closePath(); c.fillStyle = 'rgba(255,255,255,0.62)'; c.fill();
}
/** the hairline ornament: two fading lines and a small stone between them */
export function hair(c, x, y, w, a = 1) {
  const h = w / 2, g = c.createLinearGradient(x - h, 0, x + h, 0); g.addColorStop(0, 'rgba(191,214,255,0)'); g.addColorStop(0.42, `rgba(222,234,255,${0.85 * a})`); g.addColorStop(0.58, `rgba(222,234,255,${0.85 * a})`); g.addColorStop(1, 'rgba(191,214,255,0)');
  c.fillStyle = g; c.fillRect(x - h, y - 0.6, h - 13, 1.2); c.fillRect(x + 13, y - 0.6, h - 13, 1.2); c.fillRect(x - h * 0.62, y + 3, h * 0.62 - 20, 0.8); c.fillRect(x + 20, y + 3, h * 0.62 - 20, 0.8); stone(c, x, y + 0.5, 6.5, false);
}
