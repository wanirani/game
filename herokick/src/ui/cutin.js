// src/ui/cutin.js — 필살기 컷인 · 격돌 막대 · 골키퍼 타이밍 고리의 문 (ARCHITECTURE 12.6 · 13.4 · 20.8절, FEEL_SPEC F-02). 담당 ui.
//# allFunctionsCalledOnLoad
// 타이틀까지 받는 길(17.4절)에는 이 얇은 문만 있다. 그리는 쪽은 경기의 load 가 import() 로 받는다:
//   cutin_frame.js  — 겹으로 쌓은 컷인의 틀 (비스듬한 옻칠 띠 · 금박 테 · 붓 자국 · 영웅 그림 · 붓글씨 · 장면으로 넘겨주기)
//   cutin_art.js    — 그림을 찾는 차례 · 미리 받기 · 자리 표시 실루엣 · 무늬
//   cutin_gauges.js — 격돌 막대 · 타이밍 고리
// 모양은 css/cutin.css (머리말 ci-), 박자 · 세기는 BALANCE.feel.cutin.
// 틀이 오기 전(받는 중 · 받지 못함)에는 ownsGauges 가 거짓이라 hud.js 가 자기의 단순한 고리 · 막대를 그린다.
import { again } from '../core/retry.js';

export class Cutin {
  constructor(ctx, ui) {
    this.ctx = ctx;
    this.ui = ui;
    this.impl = null;                // CutinFrame
    this.job = null;
    this.pending = null;             // 틀이 오기 전에 뜬 컷인 { ev, match }
    this.ownsGauges = false;         // hud.js 는 이것이 참이면 자기의 고리 · 막대를 숨긴다
  }

  _get() {
    if (this.impl) return Promise.resolve(this.impl);
    if (!this.job) {
      this.job = again(() => import('./cutin_frame.js')).then((M) => {
        if (!this.impl) this.impl = new M.CutinFrame(this.ctx, this.ui);
        return this.impl;
      }).catch((err) => {
        this.job = null;
        if (this.ctx.debug && this.ctx.debug.warn) this.ctx.debug.warn('ui', 'cutin: ' + (err && err.message ? err.message : err));
        return null;
      });
    }
    return this.job;
  }

  /** 막 뒤에서: 이름들의 글자 크기를 미리 잰다 */
  async prepare(match) { if (this.impl) { try { await this.impl.prepare(match); } catch { /* 뜰 때 잰다 */ } } }

  /** 막 뒤에서, begin 다음: 그림이 없는 선수의 실루엣 */
  async ready(match) { if (this.impl && this.ownsGauges) { try { await this.impl.ready(match); } catch { /* 뜰 때 그린다 */ } } }

  /** 경기의 load(info): 틀을 받고, 두 팀의 컷인 그림 · 붓 글꼴을 미리 받는다 (13.4절) */
  async load(info) {
    const impl = await this._get();
    if (!impl) return;
    try { await impl.load(info); } catch { /* 그려 낸 그림으로 간다 */ }
    this.ownsGauges = true;
    const p = this.pending;
    this.pending = null;
    if (p && p.match && p.match.cine && p.match.cine.len > 0 && (p.ev.split > 0 ? p.match.cine.kind !== 'cutin' : p.match.cine.kind === 'cutin' && (!p.match.cine.specialId || p.match.cine.specialId === p.ev.id))) impl.show(p.ev, p.match);
  }

  /** 12.6절: hud.onEvent 가 special{cutin} 과 두 필살기의 만남(data/cutin_rule.js splitCard)에 부른다 */
  show(ev, match) {
    if (this.impl && this.ownsGauges) { this.impl.show(ev, match); return; }
    this.pending = { ev, match };
    this.load({ heroIds: match && match.players ? match.players.map((q) => q.heroId) : [] });
  }

  /** hud.sync 가 매 프레임 부른다 */
  sync(match, alpha = 1) {
    if (this.impl && this.ownsGauges) this.impl.sync(match, alpha);
  }

  hide() {
    this.pending = null;
    if (this.impl) this.impl.hide();
  }

  /** 경기가 끝날 때 (hud.end) — 고리 · 막대까지 */
  reset() {
    this.pending = null;
    if (this.impl) this.impl.reset();
  }

  dispose() {
    this.pending = null;
    if (this.impl) this.impl.dispose();
  }
}
