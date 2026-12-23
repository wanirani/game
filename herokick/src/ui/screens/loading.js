// src/ui/screens/loading.js — 로딩 화면 (ARCHITECTURE 12.6 의 loading(progress, label)). 담당 ui.
// 두 팀 · 경기장(곧 열 경기 Intent 가 있으면) · 막대 · 퍼센트 · 조작 팁. 막대는 진짜 진행에서 온다:
// 메뉴 장면이 주는 값(시뮬레이션 모듈을 받는 동안) → 경기 장면의 load 동안 ctx.assets.progress 의 받은 수 / 요청한 수.
// 값이 앞보다 작게 오면(다음 단계의 0) 거기서부터 남은 몫을 채운다 — 막대는 뒤로 가지 않는다.

import { t, tk, keyDevice, clean as cleanText } from '../text.js';
import { el } from '../hud.js';
import { sidesOf } from './vs.js';

const TIPS = 6;
let tipTurn = Math.floor(Math.random() * TIPS);

function build(ui, root, params) {
  const K = ui.kx;     // 그림 놓기 (kitart.js) — 메뉴를 거치지 않고 바로 경기로 들어오면 없다: 글자와 CSS 판만으로 뜬다
  const cfg = params.intent && params.intent.config;
  // 경기 앞의 입장 그림 (영웅의 순간). 메뉴 장면의 로딩에는 사선 무늬만
  const at = cfg && params.intent.context && params.intent.context.venue;
  if (K) K.art(ui.ctx, root, !cfg ? '' : at && at.name ? 'career' : 'hero_walkout');
  const panel = el('div', 'ui-panel', root);
  if (cfg) {
    const data = ui.ctx.data;
    const line = el('div', 'ui-load-match', panel);
    const sides = sidesOf(data, cfg);
    for (const [i, side] of [cfg.home, cfg.away].entries()) {
      const info = sides[i];
      const chip = el('span', 'ui-load-team', line, info.name);
      chip.style.borderColor = info.colors.primary;
      if (!(ui.clubArt && side && ui.clubArt.crest(side.id, chip)) && K) chip.prepend(K.crest(ui.ctx, typeof side === 'string' ? side : null, info.colors, null));
      if (i === 0) el('span', 'ui-matchup-vs', line, 'VS');
    }
    let pitch = '';
    const ground = params.intent.context && params.intent.context.venue;     // 도전 모드의 구장 이름
    try { pitch = (ground && ground.name) || cleanText(data.getPitch(cfg.pitch).name); } catch { pitch = ''; }
    if (pitch) el('div', 'ui-load-pitch', panel, t('vs.pitch', { name: pitch }));
  }
  const label = el('div', 'ui-loading-label', panel, params.label || t('loading.match'));
  const barRow = el('div', 'ui-load-row', panel);
  const fill = el('div', 'ui-bar-fill', el('div', 'ui-bar ui-load-bar', barRow));
  const pct = el('span', 'ui-load-pct', barRow, t('loading.percent', { n: 0 }));
  el('div', 'ui-tip ui-load-tip', panel, tk('loading.tip.' + (tipTurn++ % TIPS), keyDevice(ui.ctx)));
  return { label, fill, pct };
}

/**
 * 로딩 화면을 붙인다 → { set(progress, label), finish() }. params = { intent, label }.
 * ui.loading 이 부른다. 진행: 주어진 값과 그 단계가 시작된 뒤 ctx.assets.progress 의 비율 가운데 큰 것.
 */
export function mountLoading(ui, host, params = {}) {
  const root = el('div', 'ui-screen ui-loadscreen', host);
  root.dataset.screen = 'loading';
  const v = build(ui, root, params);
  const assets = ui.ctx.assets && ui.ctx.assets.progress;
  const st = { given: 0, floor: 0, shown: 0, done0: 0, total0: 0, raf: 0, live: true };
  const snap = () => { st.done0 = assets ? assets.done : 0; st.total0 = assets ? assets.total : 0; };
  snap();
  const paint = () => {
    v.fill.style.transform = `scaleX(${st.shown.toFixed(3)})`;
    v.pct.textContent = t('loading.percent', { n: Math.round(st.shown * 100) });
  };
  const advance = () => {
    let frac = st.given;
    if (assets) {
      const total = assets.total - st.total0;
      if (total > 0) frac = Math.max(frac, (assets.done - st.done0) / total);
    }
    st.shown = Math.max(st.shown, Math.min(0.99, st.floor + (1 - st.floor) * Math.min(1, frac)));
    paint();
  };
  const loop = () => { if (!st.live) return; advance(); st.raf = requestAnimationFrame(loop); };
  if (typeof requestAnimationFrame === 'function') st.raf = requestAnimationFrame(loop);
  paint();
  return {
    set(progress, label) {
      const p = Math.max(0, Math.min(1, progress));
      if (p < st.given) { st.floor = st.shown; snap(); }      // 다음 단계가 0 부터 다시 셈
      st.given = p;
      if (label) v.label.textContent = label;
      advance();
    },
    finish() {
      st.live = false;
      if (st.raf && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(st.raf);
      st.shown = 1;
      paint();
      root.remove();
    },
    get progress() { return st.shown; },
  };
}

/** ui.show('loading', { intent, progress }) — uilab · 스크린샷용 (닫히지 않는다: 다른 화면이 열리면 사라진다) */
export default function loading(ui, params = {}) {
  return ui.screen({
    name: 'loading',
    cls: 'ui-loadscreen',
    back: null,
    build: (panel, kit) => {
      kit.root.removeChild(panel);
      const v = build(ui, kit.root, params);
      const p = Math.max(0, Math.min(1, params.progress ?? 0.45));
      v.fill.style.transform = `scaleX(${p.toFixed(3)})`;
      v.pct.textContent = t('loading.percent', { n: Math.round(p * 100) });
    },
  });
}
