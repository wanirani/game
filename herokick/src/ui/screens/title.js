// src/ui/screens/title.js — 첫 화면 (ARCHITECTURE 1.10). 담당 ui.
// 오락실처럼: 시작 문(아무 키 → 소리가 풀린다. 8초 두면 소리 없이 스스로) → 인트로 영상 → 로고 쾅 → 깜빡이는 안내 → 'menu'.
// 25초 가만히 두면 'attract' (메뉴 장면이 시연 경기를 튼다). 한 번 본 뒤에는 로고 쾅만 짧게.
// 연출(그림 · 소리 · 영상)은 ../intro.js — 문을 먼저 띄우고 그 뒤에서 import() 로 받는다. 못 받으면 글자뿐인 옛 타이틀.
// 주소에 시험 매개변수(auto · scene · demo · screen …)가 있으면 문 · 영상 · 등장 없이 다 보인 타이틀만 뜬다. intro=0|1|force 로 고른다.

import { t, keyDevice } from '../text.js';
import { el } from '../hud.js';

const S = { seen: false, n: 0, run: 0 };       // 이 세션: 타이틀을 봤는가 · 다음에 틀 영상 번호 · 지금 살아 있는 호출
const AUTO = ['auto', 'scene', 'demo', 'screen', 'mock', 'dev'];
const IDLE_MS = 25000;
let M = null;                                  // ../intro.js (한 번 받으면 다시 기다리지 않는다: 돌아올 때 빈 화면이 끼지 않게)

/** 이번에 무엇을 보여 줄지. cue = 'loop'(시연이 끝나 돌아왔다) | 'input'(시연 중에 눌렀다) | null */
export function plan(ctx, cue) {
  const P = ctx.params || {};
  const st = ctx.settings || {};
  const raw = P.raw ? P.raw.intro : undefined;
  const force = raw === 'force';
  const auto = AUTO.some((k) => P[k] !== undefined && P[k] !== false);
  const bare = !Object.keys(P).some((k) => k !== 'raw' && k !== 'warnings');
  const live = force || (!auto && (raw !== undefined ? P.intro !== false : bare));
  const still = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const first = !S.seen;
  return {
    live,                                             // 등장 연출 · 가만히 두면 시연
    still,                                            // 움직임 줄이기: 영상 · 흔들림 · 불티 없음
    soft: still || !!st.reduceFlash,                  // 번쩍임 줄이기: 부드러운 빛, 흔들림 없음
    gate: live && first,
    clip: live && !still && (force || st.introVideo !== false) && (first || force || cue === 'loop'),
  };
}

function plain(ui) {
  return ui.screen({
    name: 'title', cls: 'ui-title', title: t('title.name'), sub: t('title.sub'), back: null,
    rows: [{ kind: 'button', label: t('title.start'), value: 'menu', main: true, sfx: 'ui_start' }],
  });
}

export default async function title(ui) {
  const ctx = ui.ctx;
  const host = ctx.dom && ctx.dom.screens;
  const cue = ui.titleCue || null;
  ui.titleCue = null;
  if (!host || typeof document === 'undefined') return plain(ui);
  const my = ++S.run;
  const p = plan(ctx, cue);
  const stale = () => my !== S.run || !!ui.cur || !!ui._load;

  // 시작 문 · 영상의 바탕(검은 옻칠)은 모듈을 기다리지 않고 바로 띄운다
  let pre = null;
  let early = false;
  const onEarly = () => { early = true; };
  if (p.gate || p.clip) {
    for (const old of host.querySelectorAll('.ti-pre')) old.remove();
    pre = el('div', 'ti-pre', host);
    if (p.gate) {
      const d = keyDevice(ctx);
      const touch = d === 'kb' && (navigator.maxTouchPoints || 0) > 0 && matchMedia('(pointer: coarse)').matches;
      el('b', null, el('div', 'ti-gline', el('div', 'ti-gate', pre)), t('title.gate.' + (touch ? 'touch' : d)));
      window.addEventListener('keydown', onEarly, true);
      window.addEventListener('pointerdown', onEarly, true);
      ui._markReady();
    }
  }
  let I = M;
  if (!I) try { I = M = await import('../intro.js'); } catch (err) { if (ctx.debug && ctx.debug.error) ctx.debug.error('ui', err); }
  window.removeEventListener('keydown', onEarly, true);
  window.removeEventListener('pointerdown', onEarly, true);
  if (!I) {
    if (pre) pre.remove();
    return stale() ? new Promise(() => {}) : plain(ui);
  }

  const loading = I.preload(ctx);
  let roll = { from: 'cold', free: null };
  if (pre) roll = await I.preRoll(ctx, pre, p, S.n, early);
  else if (!loading.ready) await Promise.race([Promise.all([loading.font, loading.art]), I.later(p.live ? 500 : 3000)]);
  // 그사이 다른 화면이 떴으면(타이틀을 다시 불렀거나 장면이 바뀌었다) 이 호출은 끝나지 않은 채로 둔다 — 옛 흐름이 새 화면을 덮지 않게
  if (stale() || (pre && !pre.isConnected)) { if (roll.free) roll.free(); if (pre) pre.remove(); return new Promise(() => {}); }
  if (roll.from !== 'gate' && roll.from !== 'cold') S.n += 1;
  S.seen = true;

  let m = null;
  let off = null;
  let idle = 0;
  return ui.screen({
    name: 'title', cls: 'ui-title ti-root', back: null,
    build: (panel, kit) => {
      panel.remove();                // 글자 틀은 쓰지 않는다 — 화면 전체가 그림이다
      m = I.mount(ctx, kit.root, p);
      let armed = !p.live;
      let queued = false;
      let gone = false;
      const fire = () => {
        if (gone || !kit.alive()) return;
        gone = true;
        clearTimeout(idle);
        kit.sfx('ui_start');
        m.go();
        // 바로 닫지 않는다: 같은 누름(menu:nav 의 ok)이 새로 뜬 메뉴의 첫 칸까지 넘어가지 않게, 번쩍이는 동안 기다린다
        setTimeout(() => kit.close('menu'), p.live ? (p.soft ? 120 : 180) : 0);
      };
      off = I.anyInput(ctx, () => { if (armed) fire(); else queued = true; });
      if (!p.live) { m.settle(); return; }
      m.slam({ from: roll.from, pre, free: roll.free }).then(() => { armed = true; if (queued) fire(); });
      idle = setTimeout(() => { if (!gone && kit.alive()) { gone = true; kit.close('attract'); } }, IDLE_MS / I.pace(ctx));
    },
  }).then((v) => {
    clearTimeout(idle);
    if (off) off();
    if (m) m.dispose();
    if (pre) pre.remove();
    if (roll.free) roll.free();
    return v;
  });
}
