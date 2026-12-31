// src/ui/screens/loading.js — 로딩 화면 (ARCHITECTURE 12.6 의 loading(progress, label)). 담당 ui.
//# allFunctionsCalledOnLoad
// 경기장으로 나가는 통로. 왼쪽 위에 두 팀(곧 열 경기 Intent 가 있으면), 왼쪽 아래에 경기장 이름과 조작 팁, 오른쪽 아래에 큰 퍼센트, 맨 아래 가장자리에 막대.
// 막대는 진짜 진행에서 온다: 메뉴 장면이 주는 값(시뮬레이션 모듈을 받는 동안) → 경기 장면의 load 동안 ctx.assets.progress 의 받은 수 / 요청한 수.
// 값이 앞보다 작게 오면(다음 단계의 0) 거기서부터 남은 몫을 채운다 — 막대는 뒤로 가지 않는다.

import { t, tk, keyDevice, clean as cleanText } from '../text.js';
import { el, px, anim, fetchPic } from '../stagekit.js';
import { groundPath, src } from '../menupics.js';
import { facesOf, markOf } from '../clash.js';
import { sidesOf } from '../sides.js';
import { nameParts } from './teamselect.js';
import '../text_front.js';

const TIPS = 6, PLAIN = 3;             // 앞의 셋은 누구의 경기에나 맞는다. 나머지는 필살기 · 궁극기 · 달 경기장 이야기라 도전 모드에서는 쓰지 않는다
const FILES = 0.8;                   // 막대에서 파일 받기의 몫. 나머지는 장면이 알려 주는 준비(짓기 · 그림 칩에 올리기)의 몫이다
const PIC_MS = 120;                  // 통로 그림을 기다리는 가장 긴 시간. 늦으면 어둠에서 시작해 나중에 들어온다
let tipTurn = Math.floor(Math.random() * TIPS);

/** root 에 내용을 놓는다 → { label, pct, set(0~1), ready, show(how) } */
function build(ui, root, params) {
  const { ctx } = ui, cfg = params.intent && params.intent.config;
  const venue = cfg && params.intent.context && params.intent.context.venue;               // 도전 모드의 구장 이름
  const path = groundPath(venue && venue.name && !venue.tier ? 'town' : 'tunnel'), url = src(ctx, path);
  const bg = el('div', 'k2-bg k2-load-bg', root);
  const late = url ? fetchPic(ctx, path).then(() => { bg.style.backgroundImage = `url("${url}")`; }, () => {}) : Promise.resolve();
  let pair = null, pitch = '';
  if (cfg) {
    const two = [cfg.home, cfg.away], sides = sidesOf(ctx.data, cfg), faces = facesOf(ctx.data, two);
    root.style.setProperty('--c', faces[0].pair[0]);
    pair = el('div', 'k2-pair k2-load-pair', root);
    two.forEach((v, i) => {
      const d = el('div', 'k2-pair-team k2-load-team', pair);
      markOf(ui, el('span', 'k2-pair-mark', d), v, faces[i]);
      el('b', 'k2-cut', d, nameParts(sides[i].name)[0]);
      if (!i) el('span', 'k2-pair-vs k2-cut', pair, 'VS');
    });
    try { pitch = (venue && venue.name) || cleanText(ctx.data.getPitch(cfg.pitch).name); } catch { pitch = ''; }
  }
  const low = el('div', 'k2-load-low', root), words = params.label || t('loading.match');
  const big = el('b', 'k2-cut k2-load-pitch', low, pitch || words);
  const plain = params.intent && params.intent.context && params.intent.context.mode === 'career';
  el('p', 'k2-load-tip', low, tk('loading.tip.' + (tipTurn++ % (plain ? PLAIN : TIPS)), keyDevice(ctx)));
  const right = el('div', 'k2-load-pct', root), label = pitch ? el('span', null, right, words) : big;
  const num = el('b', 'k2-num', right), pct = el('span', null, num);
  el('small', null, num, '%');
  const bar = el('div', 'k2-load-bar', root), fill = el('i', null, bar);
  el('i', null, fill);
  return {
    label,
    set(p) { fill.style.transform = `translateX(${((p - 1) * 100).toFixed(2)}%)`; pct.textContent = String(Math.round(p * 100)); },
    ready: Promise.race([late, new Promise((r) => { setTimeout(r, PIC_MS); })]),
    show(how) {
      if (how === 'cut') return;
      const U = root.clientHeight / 609;
      for (const [n, x] of [[pair, -120], [low, -200], [right, 200]]) if (n) anim(n, [{ translate: px(x * U), opacity: 0 }, { translate: '0px', opacity: 1 }], { duration: 190 });
      anim(bg, [{ scale: 1 }, { scale: 1.07 }], { duration: 9000, easing: 'linear', fill: 'both' });        // 통로를 걸어 나간다
    },
  };
}

/**
 * 로딩 화면을 붙인다 → { set(progress, label), finish() }. params = { intent, label }.
 * ui.loading 이 부른다. 진행: 주어진 값과 그 단계가 시작된 뒤 ctx.assets.progress 의 비율 가운데 큰 것.
 */
export function mountLoading(ui, host, params = {}) {
  const root = el('div', 'ui-screen k2 k2-load', host);
  root.dataset.screen = 'loading';
  const v = build(ui, root, params);
  const assets = ui.ctx.assets && ui.ctx.assets.progress;
  const st = { given: 0, floor: 0, shown: 0, done0: 0, total0: 0, raf: 0, live: true };
  const snap = () => { st.done0 = assets ? assets.done : 0; st.total0 = assets ? assets.total : 0; };
  snap();
  const paint = () => v.set(st.shown);
  const advance = () => {
    let frac = st.given;
    if (assets) {
      const total = assets.total - st.total0;
      if (total > 0) frac = Math.max(frac, FILES * (assets.done - st.done0) / total);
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
    el: root,                         // index.js 의 loading() 이 앞 화면과 갈아 끼울 때 쓴다
    ready: v.ready,                   // 칼날이 이 화면을 열어 보이기 전에 기다리는 그림
    show: v.show,
  };
}

/** ui.show('loading', { intent, progress }) — uilab · 스크린샷용 (닫히지 않는다: 다른 화면이 열리면 사라진다) */
export default function loading(ui, params = {}) {
  return ui.screen({
    k2: 'picture', name: 'loading', cls: 'k2-load', back: null,
    build: (s, kit) => {
      const v = build(ui, s, params);
      kit.waitFor(v.ready);
      v.set(Math.max(0, Math.min(1, params.progress ?? 0.45)));
    },
  });
}
