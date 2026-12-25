// src/gfx/dissolve.js — 부드러운 화면 전환 (겹쳐 넘기기). 떠나는 그림 한 장을 3D 화면 바로 위(HUD 아래)에 얹고 천천히 걷는다.
// 골 장면에서만 쓴다: 넣은 선수가 멀 때 · 다시 보기로 · 킥오프나 종료 화면으로. 글자(HUD)는 그대로 있고 그림만 넘어간다.
// 지난 프레임의 그림은 화면에 낸 뒤 비워지므로(preserveDrawingBuffer 없음) 같은 자세로 한 번 더 그려서 그 자리에서 베낀다.
// 길이는 경기 틱으로 잰다 — 일시정지에는 멈춘다. 그림을 베낄 수 없으면 어두운 한 겹으로 짧게 지나간다.

const MAX_W = 1600;
const DARK = '#0b0806';

export class Dissolve {
  constructor(ctx) {
    this.ctx = ctx;
    this.cv = null;
    this.from = -1;
    this.len = 0;
    this.on = false;
    this._o = -1;
  }

  _canvas() {
    const root = this.ctx.dom && this.ctx.dom.fx2d;
    if (!root || typeof document === 'undefined') return null;
    if (!this.cv) {
      const c = this.cv = document.createElement('canvas');
      c.className = 'gv-dissolve';
      const s = c.style;
      s.position = 'absolute'; s.left = '0'; s.top = '0'; s.width = '100%'; s.height = '100%'; s.pointerEvents = 'none'; s.display = 'none';
      root.insertBefore(c, root.firstChild);
    }
    return this.cv;
  }

  /** 지금 그림을 베껴 얹고 tick 부터 len 틱에 걸쳐 걷는다. 새 자세가 장면에 놓이기 전에 부른다 */
  start(tick, len) {
    const c = this._canvas(), st = this.ctx.stage;
    if (!c || !(len > 0)) return false;
    const src = st && st.renderer && st.renderer.domElement;
    let ok = false;
    try {
      if (src && src.width > 0 && typeof st.render === 'function') {
        const k = Math.min(1, MAX_W / src.width);
        const w = Math.max(1, Math.round(src.width * k)), h = Math.max(1, Math.round(src.height * k));
        if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
        const g = c.getContext('2d', { alpha: false });
        const sm = st.renderer.shadowMap, auto = sm.autoUpdate;
        sm.autoUpdate = false;                       // 바로 앞 프레임과 같은 자세라 그림자 지도는 그대로 쓴다: 이 틱은 그림을 두 번 그리므로 한 번 몫을 덜어 준다
        try { st.render(); } finally { sm.autoUpdate = auto; }
        g.drawImage(src, 0, 0, w, h);
        ok = true;
      }
    } catch { ok = false; }
    if (!ok) {
      c.width = 2; c.height = 2;
      const g = c.getContext('2d');
      if (g) { g.fillStyle = DARK; g.fillRect(0, 0, 2, 2); }
    }
    this.on = true; this.from = tick; this.len = len; this._o = -1;
    c.style.display = 'block';
    this.step(tick);
    return true;
  }

  /** 프레임마다: tick(소수 포함)에 맞는 진하기 */
  step(tick) {
    if (!this.on) return;
    const u = (tick - this.from) / this.len;
    if (!(u < 1) || u < -1) { this.stop(); return; }
    const t = u < 0 ? 0 : u;
    const o = Math.round((1 - t * t * (3 - 2 * t)) * 100) / 100;
    if (o !== this._o) { this._o = o; this.cv.style.opacity = String(o); }
  }

  stop() {
    this.on = false;
    if (this.cv) { this.cv.style.display = 'none'; if (this.cv.width > 2) { this.cv.width = 2; this.cv.height = 2; } }   // 큰 그림을 붙들고 있지 않는다
  }

  dispose() { this.stop(); if (this.cv) { this.cv.remove(); this.cv = null; } }
}
