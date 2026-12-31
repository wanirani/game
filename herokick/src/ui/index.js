// src/ui/index.js — UI: 화면 관리 · 로딩 · 오류 · 알림 띠 · HUD · 컷인 (ARCHITECTURE 12.6 · 13.4 · 20.8절). 담당 ui.
//# allFunctionsCalledOnLoad
// 화면의 내용은 screens/*.js, 화면 사이의 흐름은 flow.js 가 맡는다. 화면은 모두 screen({ k2: 'picture' | 'dense' | 'dialog', … }) 이고
// stagekit.js 가 그린다(docs/UI_KIT.md). 화면 바꾸기는 blades.js 가 한다. 둘 다 타이틀 뒤에 받는다(k2()).
// 타이틀 하나만 제 그림을 스스로 그린다(k2 없는 screen — 타이틀까지 받는 양에 한 벌이 들지 않게).
// 고르기 이동은 키보드 · 게임패드가 bus 'menu:nav', 마우스 · 터치가 포인터로 온다. 단추 소리는 bus 'ui:sfx' { name } 로 audio 에 맡긴다.
// 컷인 · 격돌 막대 · 타이밍 고리는 cutin.js, 초상은 portrait.js (13.4절), 터치 패드는 touch.js (12.6 · 20.12절).
// 경기 중의 하프타임 판 · 수련 과제 판은 HUD 의 생명 주기(begin · sync · end)를 따라 #hk-hud 에 붙는다 (matchhud.js 의 MatchHud).

import { again } from '../core/retry.js';
import { t as text } from './text.js';
import { el } from './dom.js';
import { Cutin } from './cutin.js';
import { runFlow, afterMatch, screenFn, modeModule } from './flow.js';

/** 파일을 받지 못해서 난 오류인가 (브라우저마다 다른 영어 줄) */
const isLost = (m) => /failed to fetch|dynamically imported|importing a module|loading (chunk|css)|networkerror|network error|load failed|http [45]\d\d|timed? ?out/i.test(String(m ?? ''));

export class UI {
  constructor(ctx) {
    this.ctx = ctx;
    this.cur = null;                 // 지금 떠 있는 화면 { name, el, items, focus, done, silent, back, overlay, k2, nav }
    this.pending = null;             // 흐름이 막 돌려준 경기 Intent (로딩 화면이 두 팀 · 경기장을 보여 준다)
    this.drill = null;               // 수련 경기의 세션 (screens/practice.js 의 drillSession) — 판을 그린다
    this.hud = null;                 // HUD (matchhud.js) — 경기나 실험실에 들어갈 때 loadHud() 가 만든다 (타이틀 예산)
    this._hud = null;
    this.cutin = new Cutin(ctx, this);
    this.touch = null;               // 터치 패드 (touch.js) — 경기에 들어갈 때 MatchHud.load 가 받는다 (타이틀 예산)
    this.errorEl = null;
    this._load = null;
    this._late = null;               // 한 벌이 오기 전에 눌린 타이틀: 메뉴가 뜰 때까지 남는다
    this._half = null;               // 하프타임 판. 경기를 여는 동안 안 보이게 지어 둔다
    this._halfOn = false;
    this.cp = null;                  // 골 장면에서 세리머니를 고르는 단추 (celepick.js) — 도전 모드의 경기에서만 MatchHud.load 가 받는다
    this.mission = null;             // 도전 모드 경기의 미션 세기 (misline.js missionSession) · 화면의 작은 칸 (createLine)
    this.ml = null;
    this.sk = null;                  // 새 화면의 한 벌 (stagekit.js) · 화면 바꾸기 (blades.js) — k2() 가 받는다
    this.bl = null;
    this._sk = null;
    this.ld = null;                  // 로딩 화면 · 하프타임 판의 모듈 (타이틀 뒤에 받는다)
    this.ht = null;
    if (ctx.bus) ctx.bus.on('menu:nav', (ev) => this._nav(ev && ev.dir));
    // 마우스가 가만히 있는데 새 화면의 칸이 그 밑에 깔리면 브라우저가 pointerenter 를 낸다 — 그것으로 고르면
    // 키보드로 고른 칸을 빼앗는다(경기 설정에서 Enter 가 "다음" 대신 그 줄을 바꾼다). 마지막 포인터 자리를 기억해 두고
    // 화면이 뜬 뒤 실제로 움직였을 때만 마우스로 고른다.
    this._ptr = null;
    if (typeof document !== 'undefined' && document.addEventListener) {
      const at = (ev) => { if (ev.pointerType === 'mouse') this._ptr = { x: ev.clientX, y: ev.clientY }; };
      document.addEventListener('pointermove', at, true);
      document.addEventListener('pointerdown', at, true);
    }
  }

  /** 이 포인터 사건이 화면이 뜬 뒤의 실제 움직임인가 (가만히 있는 마우스 밑에 칸이 깔린 것이 아닌가) */
  _moved(cur, ev) {
    if (cur.moved) return true;
    const o = cur.ptr0;
    if (!o || Math.abs(ev.clientX - o.x) > 2 || Math.abs(ev.clientY - o.y) > 2) cur.moved = true;
    return cur.moved;
  }

  t(key, vars) { return text(key, vars); }

  /** HUD 를 받아 만든다 → Promise<Hud> (한 번. scenes/late.js 가 타이틀 뒤에 부른다) */
  loadHud() {
    if (!this._hud) {
      this._hud = again(() => import('./matchhud.js')).then((m) => (this.hud = new m.MatchHud(this.ctx, this)));
      this._hud.catch(() => { this._hud = null; });
    }
    return this._hud;
  }

  // ── 흐름 (flow.js) ──

  async flow(start = 'title') { return this._remember(await runFlow(this, start)); }

  async after(summary, intent) { return this._remember(await afterMatch(this, summary, intent)); }

  _remember(intent) { this.pending = intent && intent.type === 'match' ? intent : null; return intent; }

  /** → Promise<값>. 화면 하나를 띄우고 닫힐 때 값을 준다. 모르는 화면은 첫 화면. 모드 화면은 처음에 받아 온다 */
  async show(screen, params) {
    this._close(null);
    const fn = await screenFn(screen, this);
    if (this.bl) await this.bl.started();        // 누름의 반응(칼날)이 먼저 나간 뒤에 짓는다
    this._close(null);
    return fn(this, params || {});
  }

  /** 새 화면의 한 벌을 받는다: 모듈 · 스타일시트 · 얼굴 자리 표 → Promise<stagekit> (한 번) */
  k2() {
    if (!this._sk) {
      this._sk = again(() => Promise.all([import('./stagekit.js'), import('./blades.js')])).then(async ([sk, b]) => {
        await sk.ready(this.ctx);
        this.bl = new b.Blades(this);
        return (this.sk = sk);
      });
      this._sk.catch(() => { this._sk = null; });
    }
    return this._sk;
  }

  /** 이 화면에서 쉬는 동안 다음 경기에 쓸 것을 하나씩 미리 받는다 (장면 쪽이 ctx 에 둔 일, scenes/warm.js). tier = 도전 모드의 리그 단계 */
  warmMatch(opts) { if (this.ctx.warmMatch) this.ctx.warmMatch(opts); }

  hide(screen) {
    if (this.cur && (!screen || this.cur.name === screen)) this._close(null);
  }

  /** 로딩 화면 (screens/loading.js). 메뉴 장면 · 경기 장면이 차례로 불러도 막대는 뒤로 가지 않는다 */
  loading(progress, label) {
    if (progress === null || progress === undefined) {
      if (this._load) { this._load.finish(); this._load = null; }
      return;
    }
    const host = this.ctx.dom && this.ctx.dom.screens;
    if (!host || typeof document === 'undefined') return;
    if (!this._load) {
      this._close(null);
      this._load = this.ld ? this._loadUp(host, label) : this._loadLater(host);
    }
    this._load.set(Number(progress) || 0, label);
  }

  _loadUp(host, label) {
    const v = this.ld.mountLoading(this, host, { intent: this.pending, label });
    if (v.el && this.bl && this.bl.st !== 'idle') this.bl.arrive(v.el, v.ready, v.show);
    return v;
  }

  /** 로딩 화면의 모듈이 아직 없다 (메뉴를 거치지 않고 바로 경기로 들어왔다): 받는 동안의 값은 마지막 것만 남긴다 */
  _loadLater(host) {
    let last = null, dead = false, v = null;
    again(() => import('./screens/loading.js')).then((m) => { this.ld = m; if (!dead) { v = this._loadUp(host, last && last[1]); if (last) v.set(...last); } }).catch(() => {});
    return { set(p, l) { last = [p, l || (last && last[1])]; if (v) v.set(p, l); }, finish() { dead = true; if (v) v.finish(); }, get progress() { return v ? v.progress : 0; } };
  }

  /** 되돌릴 수 없는 오류. 모양은 css/base.css 의 .hk-error — 메뉴의 스타일시트가 오기 전에도 뜬다 */
  error(message) {
    const host = (this.ctx.dom && this.ctx.dom.system) || (typeof document !== 'undefined' ? document.body : null);
    if (!host) return;
    if (this.errorEl) this.errorEl.remove();
    const veil = el('div', 'hk-overlay hk-fault', host);
    const box = el('div', 'hk-error', veil);
    // 영어 줄과 안쪽 주소는 사람에게 보이지 않는다: 받지 못한 것이면 인터넷을 살피라고 하고, 자세한 글은 콘솔에만 남는다 (core/debug.js fatal)
    const lost = isLost(message);
    el('b', null, box, text(lost ? 'error.lost.title' : 'error.title'));
    el('p', null, box, text(lost ? 'error.lost.body' : 'error.body'));
    const b = el('button', 'hk-overlay-button', box, text('error.reload'));
    b.type = 'button';
    b.addEventListener('click', () => location.reload());
    this.errorEl = veil;
  }

  /** → 'resume' | 'restart' | 'quit'. 단추 소리를 내지 않는다 (20.8절) */
  pauseMenu() { const d = this.drill, over = d && d.menu ? d.menu() : null; return over || this.show('pause', { drill: d }); }      // 끝난 훈련 판의 일시정지는 그 결과 판이다 (screens/drill.js)

  banner(textValue, opts = {}) { if (this.hud) this.hud.banner(textValue, { color: opts.color, ticks: opts.ticks, rank: opts.rank || 'normal', sub: opts.sub }); }

  /**
   * 경기 장면의 고리 (src/scenes/match.js 가 경기를 만들 때 부른다) → { begin(match), step(match), ended(match), dispose() } | null.
   * 수련(context.mode 'practice')은 과제 진행(practice.js 의 drillTick · freeTick)을, 도전 모드('career')는 미션 세기(misline.js)를 매 sim.step 뒤에 돌린다.
   * 고리에 summary(요약) 가 있으면 경기의 요약이 그것을 거쳐 나온다.
   */
  async matchHook(intent, sim) {
    const mode = intent && intent.context && intent.context.mode;
    this.mission = null;
    if (mode === 'career') return again(() => import('./misline.js')).then((m) => m.missionSession(this, intent), (err) => { console.warn('[hk:ui] missions:', err); return null; });
    if (mode !== 'practice') return null;
    if (intent.context.drill) return again(() => import('./screens/drill.js')).then((m) => m.yardSession(this, intent, sim));      // 훈련장 (GROW_SPEC 4.10)
    const mod = await modeModule('practice');
    return mod.drillSession(this, intent, sim);
  }

  /** 예 | 아니요 묻기 → Promise<bool>. 기본으로 고르는 것은 "아니요"(실수로 지우지 않게) */
  confirm({ title, body, yes, no, overlay = false }) { return this.k2().then((sk) => sk.confirm(this, { title, body, yes, no, overlay })); }

  // ── 경기 위의 판 (MatchHud 가 부른다) ──

  _overlaySync(match) {
    const host = this.ctx.dom && this.ctx.dom.hud;
    if (!host || !match || typeof document === 'undefined') return;
    if (match.phase === 'halftime') {
      if (!this._half && this.ht) this._half = this.ht.mountHalftime(this, host, match);
      if (this._half) { this._half.update(match); this._halfOn = true; }
    } else if (this._half && this._halfOn) { this._half.remove(); this._half = null; this._halfOn = false; }
    if (this.cp) this.cp.sync(match);
    if (this.ml) this.ml.sync(match, this.hud);
    if (this.drill && this.drill.paint) this.drill.paint(match, host);
  }

  /** 로딩 막 뒤에서: 하프타임 판을 안 보이게 지어 둔다 (screens/halftime.js) */
  _overlayReady(match) {
    const host = this.ctx.dom && this.ctx.dom.hud;
    if (host && match && this.ht && !this._half && match.period === 1 && !this.drill) this._half = this.ht.mountHalftime(this, host, match);
  }

  _overlayEnd() {
    if (this._half) { this._half.remove(); this._half = null; this._halfOn = false; }
    if (this.cp) this.cp.end();
    if (this.ml) this.ml.end();
    if (this.drill && this.drill.unpaint) this.drill.unpaint();
  }

  // ── 화면 틀 ──

  /**
   * 화면 하나를 그린다 → Promise<닫힐 때의 값>. spec.k2 가 있으면 stagekit.js 의 mount 가 그린다(칸 · 고르기 · 뒤로 · 덮개까지, 쓰는 법은 docs/UI_KIT.md).
   * 없으면 빈 화면 하나다 — 타이틀만 쓴다: spec = { name, cls, back, build(root, kit) }, kit = { root, close(값), sfx(이름), alive(), nav(fn(dir)) }.
   */
  screen(spec) {
    const up = (sk) => { const p = sk.mount(this, spec); if (this._late) { this._late.remove(); this._late = null; } return p; };
    if (spec.k2) return this.bl && this.bl.st !== 'armed' && !this._late ? this.sk.mount(this, spec) : this.k2().then((sk) => this.bl.started().then(() => up(sk)));      // 막 닫은 화면의 칼날이 먼저 나간 뒤에
    const host = this.ctx.dom && this.ctx.dom.screens;
    if (!host || typeof document === 'undefined') return Promise.resolve(spec.back ?? null);
    if (this._load) { this._load.finish(); this._load = null; }
    const root = el('div', 'ui-screen ' + (spec.cls || ''), host);
    root.dataset.screen = spec.name || '';
    const cur = { name: spec.name, el: root, items: [], focus: -1, silent: false, back: spec.back, overlay: false, done: null, nav: null };
    spec.build(root, {
      root,
      close: (value) => { if (this.cur === cur) this._close(value); },
      sfx: (name) => { if (this.cur === cur) this._sfx(name); },
      alive: () => this.cur === cur,
      nav: (fn) => { cur.nav = fn; },
    });
    if (this.bl && this.bl.st !== 'idle') this.bl.arrive(root);
    return new Promise((resolve) => { cur.done = resolve; this.cur = cur; this._markReady(); });
  }

  /** 계약과 다름: 메뉴 화면의 markReady 를 누가 부르는지 계약에 없다(17.5절은 타이틀의 data-hk="ready" 를 잰다).
   *  화면을 그린 ui 가 글꼴을 받고 두 프레임 뒤에 부른다. 일시정지 메뉴(silent)는 부르지 않는다. */
  _markReady() {
    const dbg = this.ctx.debug;
    if (!dbg || typeof dbg.markReady !== 'function' || typeof requestAnimationFrame !== 'function') return;
    // document.fonts.ready 를 묻는 순간 화면의 스타일과 자리를 모두 셈한다: 새 화면이 뜬 그 자리가 아니라 첫 그림의 차례에 묻는다
    requestAnimationFrame(() => {
      const fonts = typeof document !== 'undefined' && document.fonts ? document.fonts.ready : Promise.resolve();
      fonts.then(() => requestAnimationFrame(() => dbg.markReady('ui')));
    });
  }

  _sfx(name) { if (this.cur && !this.cur.silent && this.ctx.bus) this.ctx.bus.emit('ui:sfx', { name }); }

  /** i 번째 칸을 고른다 (시험 도구가 부른다. 화면은 stagekit.js 의 묶음으로 움직인다) */
  _focus(i, quiet) { const c = this.cur; if (c && c.k2 && c.items[i] && i !== c.focus) c.k2.focusOn(c.items[i], quiet); }

  _close(value) {
    const c = this.cur;
    if (!c) return;
    this.cur = null;
    if (c.leave) c.leave(value);                                    // 칼날이 덮을 때까지 남는다
    else if (value === 'menu') { if (this.bl) this.bl.leave(c.el, { how: 'go', soft: true }); else this._late = c.el; }      // 타이틀 → 메뉴
    else c.el.remove();
    if (c.done) c.done(value);
  }

  _nav(dir) {
    if (this.bl && this.bl.keep(dir)) return;                        // 화면이 바뀌는 동안의 누름은 하나만 남겨 둔다
    const c = this.cur;
    if (c && dir && c.nav) c.nav(dir);
  }
}
