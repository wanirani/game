// src/ui/resultfx.js — 결과 화면의 박자와 아케이드 기록 (FEEL_SPEC F-38 3 · 4 · 5). 담당 ui-hud. screens/result.js 가 동적 import 로 부른다.
//
// 순서 (balance_hud.js result, 틱): 제목 도장 1.4 → 1배 + 소리(이김: 스팅어 · 짐: 낮은 북) 0–20 → 점수를 0 부터 한 칸씩, 칸마다 '틱' 20–60
//   → 최우수 선수 카드가 옆에서 들어오며 '쿵' 60–80 → 기록 줄이 4틱 간격으로 80–150. 아무 단추나 누르면 끝까지 건너뛴다(finish).
// 아케이드 기록 4줄: 경기 중 ui/notices.js 가 센 ctx.arcade(최고 슛 속도 · 퍼펙트 슛 · 슈퍼 세이브 · 최장 연속 패스).
//   저장된 개인 최고(save 'arcade')를 넘으면 금색 '신기록!'. 사람이 한 경기에서만 고친다.
// 박자마다 bus 'result:beat' { stage } 를 낸다 (시험이 소리 로그와 맞춰 본다). 모양은 css/resultfx.css (머리말 rf-).

import { BALANCE_HUD } from '../data/balance_hud.js';
import { t, addText } from './text.js';
import { RESULT_TEXT } from '../data/text_notices.js';

addText(RESULT_TEXT);

const R = BALANCE_HUD.result;
const SEC = 1 / 60;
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

/** 이 경기의 기록과 개인 최고 → [{ key, value, best }] (best = 새 기록). 사람 경기면 개인 최고를 고쳐 저장 */
export function arcadeRows(ctx) {
  const a = ctx && ctx.arcade;
  if (!a) return [];
  const save = ctx.save;
  const old = (save && typeof save.get === 'function' && save.get('arcade', null)) || {};
  const rows = KEYS.map((k) => ({ key: k, value: a[k] | 0, best: !!a.human && (a[k] | 0) > 0 && (a[k] | 0) > (old[k] | 0) }));
  if (a.human && save && typeof save.update === 'function' && rows.some((r) => r.best)) {
    save.update('arcade', (o) => {
      const n = { v: 1 };
      for (const k of KEYS) n[k] = Math.max((o && o[k]) | 0, a[k] | 0);
      return n;
    });
  }
  return rows;
}

/**
 * 결과 화면의 박자. opts = { head (제목 요소), score (점수 요소), final [a, b], mvp (요소 | null), rows (요소들), win (bool | null),
 *   host (화면), sealText, plate (점수판) — 도장 }
 * → { running(), finish() }
 */
export function resultBeats(ctx, opts) {
  linkCss();
  const au = ctx && ctx.audio;
  const bus = ctx && ctx.bus;
  const play = (name, o) => { try { if (au && typeof au.play === 'function') au.play(name, o); } catch { /* 소리 없이 */ } };
  const beat = (stage) => { try { if (bus) bus.emit('result:beat', { stage }); } catch { /* 없음 */ } };
  const st = R.stamp || [0, 20], cn = R.count || [20, 60], mv = R.mvp || [60, 80], rw = R.rows || [80, 150];
  const gap = R.rowGapTicks ?? 4;
  const [fa, fb] = opts.final || [0, 0];
  const total = Math.max(1, fa + fb);
  let done = false, raf = 0, t0 = -1, shown = 0, mvpIn = false, rowsIn = 0, stamped = false, counted = false;
  const rows = opts.rows || [];
  if (opts.head) { opts.head.classList.add('rf-head'); opts.head.style.setProperty('--rf-from', String(R.stampFrom ?? 1.4)); }
  // 큰 도장 (화면 높이 10%): 점수판과 기록 칸의 오른쪽 바깥, 판 가장자리에 붉은 인장으로 찍힌다
  const seal = opts.host && opts.sealText ? el('div', 'rf-seal rf-wait' + (opts.win === false ? ' rf-lose' : ''), opts.host, opts.sealText) : null;
  if (seal) {
    seal.style.setProperty('--rf-from', String(R.stampFrom ?? 1.4));
    place();
    window.addEventListener('resize', onResize);
  }
  if (opts.score) opts.score.textContent = '0 : 0';
  if (opts.mvp) opts.mvp.classList.add('rf-wait');
  for (const r of rows) r.classList.add('rf-wait');

  /** 도장 자리: 가로는 점수판(opts.plate) 오른쪽 끝 바깥 — 숫자가 오지 않는 자리 — 이고 창이 좁으면 창 안으로 당긴다. 세로는 최우수 선수 줄의 가운데 */
  function place() {
    const plate = opts.plate;
    const panel = plate && plate.offsetParent;
    if (!seal || !panel) return;
    const row = opts.mvp || plate;
    const gap = seal.offsetHeight * 0.22;                 // 8도 기운 도장이 옆으로 더 차지하는 만큼
    const x = Math.min(panel.offsetLeft + plate.offsetLeft + plate.offsetWidth + gap, opts.host.clientWidth - seal.offsetWidth - gap);
    seal.style.left = `${Math.round(x)}px`;
    seal.style.top = `${Math.round(panel.offsetTop + row.offsetTop + (row.offsetHeight - seal.offsetHeight) / 2)}px`;
  }
  function onResize() { if (seal.isConnected) place(); else window.removeEventListener('resize', onResize); }
  const setScore = (n) => {
    // 한 칸씩: 먼저 홈 점수, 그다음 원정 점수
    const a = Math.min(fa, n), b = Math.max(0, Math.min(fb, n - fa));
    if (opts.score) opts.score.textContent = `${a} : ${b}`;
  };
  const step = (now) => {
    if (done) return;
    if (t0 < 0) t0 = now;
    const tick = (now - t0) / 1000 / SEC;
    if (!stamped && tick >= st[0]) {
      stamped = true;
      opts.head && opts.head.classList.add('rf-stamp');
      if (seal) { place(); seal.classList.remove('rf-wait'); seal.classList.add('rf-stamp'); }
      if (opts.win === true) { if (au && typeof au.stinger === 'function') au.stinger('goal', 1); play('ui_start'); }
      else if (opts.win === false) play('hit_heavy', { pitch: 0.6 });
      else play('ui_start');
      beat('stamp');
    }
    if (tick >= cn[0]) {
      if (!counted) { counted = true; beat('count'); if (fa + fb === 0) play('count_tick'); }
      const want = Math.min(total, Math.floor(((tick - cn[0]) / Math.max(1, cn[1] - cn[0])) * total) + 1);
      while (shown < want && shown < fa + fb) { shown++; setScore(shown); play('count_tick', { pitch: 1 + shown * 0.06 }); }
    }
    if (!mvpIn && tick >= mv[0]) {
      mvpIn = true;
      if (opts.mvp) { opts.mvp.classList.remove('rf-wait'); opts.mvp.classList.add('rf-slide'); }
      play('hit_mid', { pitch: 0.8 });
      beat('mvp');
    }
    while (rowsIn < rows.length && tick >= rw[0] + rowsIn * gap) {
      rows[rowsIn].classList.remove('rf-wait');
      rows[rowsIn].classList.add('rf-in');
      if (rowsIn === 0) { beat('rows'); play('ui_move', { pitch: 1.5 }); }
      rowsIn++;
    }
    if (tick >= rw[1] && rowsIn >= rows.length) { finish(); return; }
    raf = requestAnimationFrame(step);
  };
  function finish() {
    if (done) return;
    done = true;
    if (raf) cancelAnimationFrame(raf);
    // 건너뛰기: 움직임 없이 끝 모습으로
    if (opts.head) opts.head.classList.remove('rf-head');
    if (seal) { place(); seal.classList.remove('rf-wait', 'rf-stamp'); }
    setScore(fa + fb);
    if (opts.mvp) opts.mvp.classList.remove('rf-wait', 'rf-slide');
    for (const r of rows) r.classList.remove('rf-wait', 'rf-in');
    beat('done');
  }
  raf = requestAnimationFrame(step);
  return { running: () => !done, finish };
}

/** 아케이드 기록 4칸 (2 × 2, 폰은 한 줄) → 칸 요소들 */
export function buildArcade(panel, rows) {
  if (!rows.length) return [];
  const box = el('div', 'rf-arcade', panel);
  const out = [];
  for (const r of rows) {
    const c = el('div', 'rf-cell' + (r.best ? ' rf-best' : ''), box);
    el('span', 'rf-label', c, t(LABEL[r.key]));
    if (r.best) el('span', 'rf-new', c, t('result.best'));     // 숫자 앞에 (폰에서는 칸 오른쪽 아래)
    el('span', 'rf-value', c, r.key === 'speed' ? t('result.arcade.kmh', { v: r.value }) : String(r.value));
    out.push(c);
  }
  return out;
}
