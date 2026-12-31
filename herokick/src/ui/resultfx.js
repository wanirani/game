// src/ui/resultfx.js — 결과 화면의 박자와 아케이드 기록 (FEEL_SPEC F-38 3 · 4 · 5). 담당 ui-hud. screens/result.js 가 동적 import 로 부른다.
//# allFunctionsCalledOnLoad
//
// 순서: 큰 낱말이 1.6배에서 꽂히고(이김: 스팅어 · 짐: 낮은 북) → 점수가 한 골씩 '틱' → 최우수 선수가 오른쪽에서 '쿵' → 기록 줄이 14 ms 간격으로 들어오며 막대가 자란다 → 이 경기의 네 기록.
//   0.8초 안팎에 다 보인다. 아무 단추나 누르면 끝까지 건너뛴다(finish).
// 아케이드 기록 넷: 경기 중 ui/notices.js 가 센 ctx.arcade(최고 슛 속도 · 퍼펙트 슛 · 슈퍼 세이브 · 최장 연속 패스).
//   저장된 개인 최고(save 'arcade')를 넘으면 금색 '신기록!'. 사람이 한 경기에서만 고친다.
// 박자마다 bus 'result:beat' { stage } 를 낸다 (시험이 소리 로그와 맞춰 본다). 아직 나오지 않은 것은 rf-wait. 모양은 css/resultfx.css (머리말 rf-).

import { anim, px, stillMode, calmMode } from './stagekit.js';
import { t, addText } from './text.js';
import { RESULT_TEXT } from '../data/text_notices.js';

addText(RESULT_TEXT);

const T = Object.freeze({ count: 140, step: 90, countMax: 420, mvp: 300, rows: 380, rowGap: 14, grow: 300 });      // ms. 다 보이기까지 0.8초 안팎 (골이 많아도 1초)
const KEYS = ['speed', 'perfect', 'superSaves', 'chain'];
const LABEL = { speed: 'result.arcade.speed', perfect: 'result.arcade.perfect', superSaves: 'result.arcade.saves', chain: 'result.arcade.chain' };

function el(tag, cls, parent, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined && text !== null) e.textContent = text;
  if (parent) parent.appendChild(e);
  return e;
}

function linkCss() {
  if (typeof document === 'undefined' || document.getElementById('rf-style')) return;
  const l = document.createElement('link');
  l.id = 'rf-style';
  l.rel = 'stylesheet';
  l.href = 'css/resultfx.css';
  document.head.appendChild(l);
}

/** '신기록!' 은 이만큼은 해야 붙는다: 첫 경기의 패스 한 번까지 치켜세우면 말이 값을 잃는다. 그 밑의 값도 조용히 적어 둔다 */
const BEST_FROM = { speed: 90, perfect: 2, superSaves: 2, chain: 5 };

/** 이 경기의 기록과 개인 최고 → [{ key, value, best }] (best = 새 기록). 사람 경기면 개인 최고를 고쳐 저장 */
export function arcadeRows(ctx) {
  const a = ctx && ctx.arcade;
  if (!a) return [];
  const save = ctx.save;
  const old = (save && typeof save.get === 'function' && save.get('arcade', null)) || {};
  const rows = KEYS.map((k) => ({ key: k, value: a[k] | 0, best: !!a.human && (a[k] | 0) >= BEST_FROM[k] && (a[k] | 0) > (old[k] | 0) }));
  if (a.human && save && typeof save.update === 'function' && KEYS.some((k) => (a[k] | 0) > (old[k] | 0))) {
    save.update('arcade', (o) => {
      const n = { v: 1 };
      for (const k of KEYS) n[k] = Math.max((o && o[k]) | 0, a[k] | 0);
      return n;
    });
  }
  return rows;
}

/**
 * 결과 화면의 박자. opts = { kit, word(큰 낱말), nums([홈, 원정] 점수 요소), final [a, b], seat { nodes: [숨겼다 보일 요소], enter() }, rows [{ el, meters: [막대 요소] }],
 *   tail(맨 끝에 나오는 요소들), win (bool | null) } → { running(), finish() }
 */
export function resultBeats(ctx, opts) {
  linkCss();
  const { kit, word, nums, seat, rows = [], tail = [], win } = opts, U = kit.U;
  const au = ctx && ctx.audio, bus = ctx && ctx.bus;
  const play = (name, o) => { try { if (au && typeof au.play === 'function') au.play(name, o); } catch { /* 소리 없이 */ } };
  const beat = (stage) => { try { if (bus) bus.emit('result:beat', { stage }); } catch { /* 없음 */ } };
  const [fa, fb] = opts.final || [0, 0], goals = fa + fb;
  const hidden = [word, ...(seat ? seat.nodes : []), ...rows.map((r) => r.el), ...tail].filter(Boolean);
  let done = false, raf = 0, t0 = -1, k = 0;
  const setScore = (n) => { nums[0].textContent = String(Math.min(fa, n)); nums[1].textContent = String(Math.max(0, Math.min(fb, n - fa))); };      // 먼저 홈, 그다음 원정
  const show = (n) => n && n.classList.remove('rf-wait');

  // [언제(ms), 할 일]
  const line = [[0, () => {
    show(word);
    if (word) anim(word, [{ scale: 1.6, opacity: 0 }, { scale: 1, opacity: 1 }], { duration: 170 });
    if (win === true) { if (au && typeof au.stinger === 'function') au.stinger('goal', 1); play('ui_start'); } else if (win === false) play('hit_heavy', { pitch: 0.6 }); else play('ui_start');
    beat('stamp');
  }], [T.count, () => { beat('count'); if (!goals) play('count_tick'); }]];
  const step = goals ? Math.min(T.step, T.countMax / goals) : 0;
  for (let i = 1; i <= goals; i++) line.push([T.count + step * (i - 1), () => {
    setScore(i);
    anim(nums[i > fa ? 1 : 0], [{ scale: 1.35 }, { scale: 1 }], { duration: 120 });
    play('count_tick', { pitch: 1 + i * 0.06 });
  }]);
  line.push([T.mvp, () => {
    if (seat) { seat.nodes.forEach(show); seat.enter(); }
    if (win === true && !calmMode(ctx)) anim(kit.root, [{ translate: '0 0' }, { translate: `${px(5 * U)} 0` }, { translate: `${px(-3 * U)} 0` }, { translate: '0 0' }], { duration: 90, easing: 'linear' });
    play('hit_mid', { pitch: 0.8 });
    beat('mvp');
  }]);
  rows.forEach((r, i) => line.push([T.rows + i * T.rowGap, () => {
    show(r.el);
    anim(r.el, [{ translate: px(-70 * U), opacity: 0 }, { translate: '0px', opacity: 1 }], { duration: 170 });
    for (const m of r.meters) anim(m, [{ transform: 'scaleX(0)' }, {}], { duration: T.grow });
    if (!i) { beat('rows'); play('ui_move', { pitch: 1.5 }); }
  }]));
  const last = Math.max(T.rows + rows.length * T.rowGap, T.count + step * goals);
  line.push([last + 40, () => tail.forEach((n, i) => { show(n); anim(n, [{ translate: `0 ${px(26 * U)}`, opacity: 0 }, { translate: '0 0', opacity: 1 }], { duration: 170, delay: i * 30 }); })]);
  line.push([last + T.grow, () => finish()]);
  line.sort((a, b) => a[0] - b[0]);

  setScore(0);
  hidden.forEach((n) => n.classList.add('rf-wait'));
  const run = (now) => {
    if (done) return;
    if (t0 < 0) t0 = now;
    while (!done && k < line.length && now - t0 >= line[k][0]) line[k++][1]();
    if (!done) raf = requestAnimationFrame(run);
  };
  function finish() {
    if (done) return;
    done = true;
    cancelAnimationFrame(raf);
    // 건너뛰기: 움직임 없이 끝 모습으로
    for (const n of hidden) { n.classList.remove('rf-wait'); n.getAnimations().forEach((a) => a.finish()); }
    setScore(goals);
    beat('done');
  }
  kit.onClose(() => { done = true; cancelAnimationFrame(raf); });
  if (stillMode()) finish(); else raf = requestAnimationFrame(run);
  return { running: () => !done, finish };
}

/** 이 경기의 네 기록 한 줄 → 칸 요소들 */
export function buildArcade(parent, rows) {
  if (!rows.length) return [];
  const box = el('div', 'rf-arcade', parent);
  return rows.map((r) => {
    const c = el('div', 'rf-cell' + (r.best ? ' rf-best' : ''), box);
    el('b', 'k2-num', c, r.key === 'speed' ? (r.value > 0 ? t('result.arcade.kmh', { v: r.value }) : '-') : String(r.value));      // 슛이 없었다
    const n = el('span', null, c, t(LABEL[r.key]));
    if (r.best) el('em', null, n, t('result.best'));
    return c;
  });
}
