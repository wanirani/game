// src/ui/screens/title.js — 첫 화면 (ARCHITECTURE 1.10). 담당 ui.
//# allFunctionsCalledOnLoad
// 오락실처럼: 시작 문(아무 키 → 소리가 풀린다. 8초 두면 스스로) → 인트로 영상 → 로고 쾅 → 깜빡이는 안내 → 'menu' | 가만히 두면 'attract'.
// 여기는 무엇을 보여 줄지 정하고 문만 바로 띄운다. 나머지(영상 · 등장 · 누름)는 ../intro.js 의 title() — import() 로 받는다(17.4절).
// 못 받으면 글자뿐인 타이틀(plain). 주소에 시험 매개변수(auto · scene · demo · screen …)가 있으면 문 · 영상 · 등장 없이
// 다 보인 타이틀만 뜬다. intro=0|1|force 로 고른다.

import { t, keyDevice } from '../text.js';
import { el } from '../dom.js';

const S = { seen: false, n: 0, run: 0 };       // 이 세션: 타이틀을 봤는가 · 다음에 틀 영상 번호 · 지금 살아 있는 호출
const AUTO = ['auto', 'scene', 'demo', 'screen', 'mock', 'dev'];
let M = null;                                  // ../intro.js (한 번 받으면 다시 기다리지 않는다)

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

/** 등장 모듈을 받지 못했을 때의 타이틀: 글자뿐이다. 모양은 css/intro.css 의 ti-plain (타이틀이 이미 받은 것) */
function plain(ui) {
  return ui.screen({
    name: 'title', cls: 'ti-root ti-plain ti-live', back: null,
    build(root, kit) {
      const go = () => { if (!kit.alive()) return; kit.sfx('ui_start'); kit.close('menu'); };
      el('b', 'ti-name', root, t('title.name'));
      el('p', null, root, t('title.sub'));
      el('b', null, el('div', 'ti-go', root), t('title.start'));
      root.addEventListener('click', go);
      kit.nav((dir) => { if (dir === 'ok') go(); });
    },
  });
}

/** params.onReady() = 누름을 받기 시작할 때 부른다 (flow.js 가 메뉴 · 경기의 화면과 스타일시트를 미리 받는다) */
export default async function title(ui, params = {}) {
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
  const onEarly = (ev) => { if (!ev.repeat && !(ev.ctrlKey || ev.altKey || ev.metaKey)) early = true; };      // 앞 화면(새로 고침)에서 누른 채인 글쇠는 누름이 아니다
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
  if (I) return I.title(ui, p, pre, early, S, stale, params.onReady);
  if (pre) pre.remove();
  return stale() ? new Promise(() => {}) : plain(ui);
}
