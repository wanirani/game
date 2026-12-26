// src/ui/subtitle.js — 영웅 대사의 한글 자막 (ARCHITECTURE 13.6절). 담당 audio.
//# allFunctionsCalledOnLoad
//
// 녹음된 대사(열 영웅의 외침 · 골 · 맞는 소리와 필살기, 모두 40줄)가 나오는 동안 아래 가운데에 '이름 대사' 한 줄을 낸다.
// 언제 · 무엇을: 소리 층의 bus 'voice:line' { heroId, kind, specialId, text, at, end } — at · end 는 오디오 시계의 초라서 소리와 같이 멈추고 같이 간다.
// 합성 기합은 말이 아니므로 자막이 없다. 겹치면 필살기 · 골 → 외침 → 맞는 소리의 차례로 하나만, 그것이 끝나면 남은 것을.
// 자리: 스틱과 단추 사이, 카드 · 레이더의 위. 판 · 알림(컷인 · 골 장면에서는 서 있는 공도)과 겹치면 한 줄씩 올라가고, 공이 지나는 동안은 비친다.
// 끄기: 설정 voiceSubtitle (기본 켬). 모양은 css/subtitle.css 의 .hk-sub 하나.

const HOLD = 0.25;            // 초 — 말이 끝난 뒤 남는 동안
const SHORTEST = 1;           // 초 — 아주 짧은 말도 읽을 만큼
const PLACE_EVERY = 12;       // 프레임 — 자리를 다시 보는 사이
const STEP = 38;              // 720 기준 px — 겹치면 이만큼씩 위로
const STEPS = 4;
const NOTICES = '.hud-banner.hud-on .hud-banner-text, .nt-comm.nt-on, .nt-pop.nt-on, .hud-nametag:not(.hud-hidden), .hud-tip:not(.hud-hidden)';   // hudhelp 의 zones 에 없는 알림과 이름표 (card · radar · 단추 · nt-sp · nt-alert · nt-chain 은 거기 있다)

const rankOf = (l) => (l.specialId || l.kind === 'goal' ? 2 : l.kind === 'shout' ? 1 : 0);
const hits = (a, b, pad) => a.x0 < b.x1 + pad && a.x1 > b.x0 - pad && a.y0 < b.y1 + pad && a.y1 > b.y0 - pad;

export class Subtitle {
  constructor(ctx) {
    this.ctx = ctx;
    this.lines = [];
    this.now = null;          // 지금 보이는 줄
    this.box = null;
    this.rect = { x0: 0, y0: 0, x1: 0, y1: 0 };
    this.age = 0;
    this.scene = false;
    this.off = null;
  }

  async load() {
    const host = this.ctx.dom && this.ctx.dom.hud;
    if (this.box || !host || typeof document === 'undefined') return;
    const el = (tag, parent) => parent.appendChild(document.createElement(tag));
    this.box = el('div', host);
    this.box.className = 'hk-sub';
    this.name = el('b', this.box);
    this.text = el('span', this.box);
    this.off = this.ctx.bus ? this.ctx.bus.on('voice:line', (l) => this._add(l)) : null;
  }

  begin() { this._clear(); }
  resync() { this._clear(); }
  sync(match) { this.scene = !!match && (!!match.cine || match.phase === 'goal'); }      // 컷인 · 골 장면: 공이 화면에 서 있다

  end() {
    this._clear();
    if (this.off) this.off();
    if (this.box) this.box.remove();
    this.off = this.box = null;
  }

  _clear() { this.lines.length = 0; this._show(null); }

  _add(l) {
    if (!l || !l.text || (this.ctx.settings && this.ctx.settings.voiceSubtitle === false)) return;
    const till = Math.max(l.end + HOLD, l.at + SHORTEST);
    this.lines = this.lines.filter((o) => o.player !== l.player);          // 한 사람은 한 번에 한마디
    this.lines.push({ player: l.player, heroId: l.heroId, text: l.text, rank: rankOf(l), at: l.at, till });
  }

  update() {
    if (!this.box || (!this.lines.length && !this.now)) return;
    const ac = this.ctx.audio && this.ctx.audio.ac;
    const t = ac ? ac.currentTime : Infinity;
    let best = null;
    for (let i = this.lines.length - 1; i >= 0; i--) {
      const l = this.lines[i];
      if (t >= l.till) { this.lines.splice(i, 1); continue; }
      if (t >= l.at && (!best || l.rank > best.rank)) best = l;             // 뒤에서부터 본다: 같은 자리면 새것
    }
    if (best !== this.now) this._show(best);
    if (!this.now) return;
    if (this.age++ % PLACE_EVERY === 0) this._place();
    const help = this.ctx.ui && this.ctx.ui.hud && this.ctx.ui.hud.help;
    const B = help && help.ballBox;
    this._class('hk-sub-ball', !!(B && B.on && hits(this.rect, B, 6)));
  }

  _show(l) {
    this.now = l;
    this.age = 0;
    this.row = 0;
    if (!this.box) return;
    if (l) {
      let name = '';
      try { name = this.ctx.data.getHero(l.heroId).name; } catch { /* 이름 없이 */ }
      this.name.textContent = name ? name + ' ' : '';
      this.text.textContent = l.text;
    }
    this._class('hk-sub-on', !!l);
  }

  _class(c, on) { if (this[c] !== on) { this[c] = on; this.box.classList.toggle(c, on); } }

  /** 판 · 단추 · 알림과 겹치지 않는 가장 낮은 줄에 놓는다. 한 대사가 나오는 동안에는 올라가기만 한다 (오르내리지 않게) */
  _place() {
    const host = this.ctx.dom.hud, o = host.getBoundingClientRect(), r = this.box.getBoundingClientRect();
    const box = (e) => { const q = e.getBoundingClientRect(); return { x0: q.left - o.left, y0: q.top - o.top, x1: q.right - o.left, y1: q.bottom - o.top }; };
    const help = this.ctx.ui && this.ctx.ui.hud && this.ctx.ui.hud.help;
    const zones = [...((help && help.zones) || []), ...[...host.querySelectorAll(NOTICES)].map(box)];
    if (this.scene && help && help.ballBox && help.ballBox.on) { const b = help.ballBox; zones.push({ x0: b.x0 - 14, y0: b.y0 - 14, x1: b.x1 + 14, y1: b.y1 + 14 }); }
    const u = o.height / 720, was = this.up || 0;
    const R = this.rect, y0 = r.top - o.top + was, h = r.height;
    R.x0 = r.left - o.left; R.x1 = r.right - o.left;
    const put = (k) => { R.y0 = y0 - k * STEP * u; R.y1 = R.y0 + h; return !zones.some((z) => hits(R, z, 3 * u)); };
    let k = this.row;
    while (k < STEPS && !put(k)) k++;
    if (!put(k)) put(k = this.row);          // 빈 줄이 없으면 있던 자리에
    this.row = k;
    const up = k * STEP * u;
    if (up !== was) { this.up = up; this.box.style.setProperty('--sub-up', Math.round(up) + 'px'); }
  }
}
