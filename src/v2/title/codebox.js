// The text field of the save code (TITLE lane): a real <textarea> laid over the canvas, so that the phone's own copy and paste work on it.
// Same way as the 2D game's code screen (scenes/front/dialogs.js): clipboard first, the old copy command next, the finger last.
export class CodeBox {
  /** rect() -> { x, y, w, h } in the game's logical px; o: { value, readOnly, label, placeholder, onEnter } */
  constructor(game, rect, o) {
    this.game = game; this.rect = rect; this.ta = null; if (typeof document === 'undefined') return;
    const ta = (this.ta = document.createElement('textarea')); ta.value = o.value; ta.readOnly = !!o.readOnly; ta.spellcheck = false; ta.autocapitalize = 'off'; ta.placeholder = o.placeholder ?? ''; ta.setAttribute('aria-label', o.label);
    Object.assign(ta.style, { position: 'fixed', zIndex: 40, resize: 'none', boxSizing: 'border-box', padding: '10px 12px', background: 'rgba(5,7,20,0.96)', color: '#dfe9ff', border: '1px solid rgba(191,230,255,0.6)', borderRadius: '3px', font: '13px/1.45 ui-monospace, Menlo, Consolas, monospace', outline: 'none', wordBreak: 'break-all', touchAction: 'auto', userSelect: 'text', webkitUserSelect: 'text' });
    const key = (e) => { if (ta.readOnly && !(e.ctrlKey || e.metaKey)) return; e.stopPropagation(); if (e.type !== 'keydown' || e.isComposing) return; if (e.key === 'Escape') { e.preventDefault(); ta.blur(); } else if (e.key === 'Enter' && !ta.readOnly) { e.preventDefault(); o.onEnter?.(); } };
    ta.addEventListener('keydown', key); ta.addEventListener('keyup', key); ta.addEventListener('pointerdown', (e) => e.stopPropagation()); ta.addEventListener('touchmove', (e) => e.stopPropagation(), { passive: true });
    document.body.appendChild(ta); this.place();
  }
  get value() { return this.ta?.value ?? ''; }
  place() {
    const ta = this.ta, g = this.game, cv = g.canvas, r = this.rect?.(); if (!ta || !cv || !r) return;
    const R = cv.getBoundingClientRect(), kx = R.width / g.viewW, ky = R.height / g.viewH, s = ta.style, k = `${R.left}|${R.top}|${kx}|${ky}|${r.x}|${r.y}|${r.w}|${r.h}`; if (k === this._k) return; this._k = k;
    s.left = `${R.left + r.x * kx}px`; s.top = `${R.top + r.y * ky}px`; s.width = `${r.w * kx}px`; s.height = `${r.h * ky}px`;
  }
  hide(v) { if (this.ta) this.ta.style.display = v ? 'none' : 'block'; }
  async copy() {
    const v = this.value; try { await navigator.clipboard.writeText(v); return true; } catch { /* not allowed here */ }
    if (this.ta) { try { this.ta.focus(); this.ta.select(); return document.execCommand('copy'); } catch { /* none */ } } return false;
  }
  async paste() { try { const v = await navigator.clipboard.readText(); if (v && this.ta) { this.ta.value = v.trim(); return true; } } catch { /* not allowed here */ } this.ta?.focus(); return false; }
  close() { this.ta?.remove(); this.ta = null; }
}
