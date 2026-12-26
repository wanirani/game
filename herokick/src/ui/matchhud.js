// src/ui/matchhud.js — HUD 와 경기 위의 판을 잇는다 (ARCHITECTURE 12.6절). 담당 ui.
//# allFunctionsCalledOnLoad
// 타이틀 뒤에 받는다: ui/index.js 의 loadHud() (scenes/late.js 가 부른다).

import { Hud } from './hud.js';
import { again } from '../core/retry.js';
import { breathe } from '../core/slice.js';

/** HUD + 경기 위의 판(하프타임 · 수련 과제). 판은 ui 가 그리고, 생명 주기는 HUD 를 따른다 */
export class MatchHud extends Hud {
  async load(info) {
    const ui = this.ui;
    if (!ui.touch) {
      try {
        const { Touch } = await again(() => import('./touch.js'));
        if (!ui.touch) ui.touch = new Touch(ui.ctx, ui);
      } catch (err) { console.warn('[hk:ui] touch:', err); }
    }
    if (!ui.ht) ui.ht = await again(() => import('./screens/halftime.js')).catch(() => null);
    if (ui.cp) ui.cp.end();
    ui.cp = info && info.context && info.context.mode === 'career' ? await again(() => import('./celepick.js')).then((m) => m.createPick(ui), () => null) : null;      // 골 장면에서 고르는 세리머니: 도전 모드의 경기에서만
    if (ui.ml) ui.ml.end();
    ui.ml = info && info.context && info.context.mode === 'career' && ui.mission ? await again(() => import('./misline.js')).then((m) => m.createLine(ui), () => null) : null;      // 고른 미션과 스페셜 미션의 작은 칸
    return super.load(info);
  }
  begin(match) { super.begin(match); this.ui._overlaySync(match); }
  /** begin 뒤, 막이 걷히기 전 (scenes/match.js) */
  async ready(match) { await breathe(); this.ui._overlayReady(match); if (this.ui.cutin) await this.ui.cutin.ready(match); }
  resync(match) { super.resync(match); this.ui._overlaySync(match); }
  sync(match, alpha, frame) { super.sync(match, alpha, frame); this.ui._overlaySync(match); if (this.ui.touch) this.ui.touch.picture(); }
  onEvent(ev, match) { super.onEvent(ev, match); if (ev.type === 'skip' && this.ui.cp) this.ui.cp.skip(match); }
  end() { this.ui._overlayEnd(); super.end(); }
}
