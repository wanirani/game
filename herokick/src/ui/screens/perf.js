// src/ui/screens/perf.js — 끊김 기록: 최근 여섯 경기가 얼마나 매끄러웠나를 쉬운 말로, 그리고 그 기록을 글로 복사하는 단추. 담당 core (기록은 core/perfnote.js).
//# allFunctionsCalledOnLoad
// 설정의 '화면' 묶음에서 연다. 모양은 게임 정보(about.js)와 같은 글 한 장이다. → 'back'

import { t } from '../text.js';
import { el } from '../stagekit.js';
import { readPerf, perfText } from '../../core/perfnote.js';
import '../text_modes.js';

/** 1분에 늦은 그림이 이만큼 안이고 오래 멈춘 적이 없으면 매끄럽다 · 이만큼 안이면 가끔 */
const GOOD = 3, SOME = 12, LONG_MS = 150;

/** 기록 하나 → 'good' | 'some' | 'bad'. 순수 함수 */
export function gradeOf(r) {
  const perMin = (r.late || 0) / Math.max(0.5, (r.sec || 0) / 60);
  return perMin <= GOOD && !(r.worst > LONG_MS) ? 'good' : perMin <= SOME ? 'some' : 'bad';
}

/** 기록 하나 → [제목, 문장들]. 순수 함수 */
export function tellOf(r) {
  const mode = ['quick', 'cup', 'practice', 'career', 'demo'].includes(r.mode) ? r.mode : 'quick';
  const head = `${t('perf.mode.' + mode)}, ${t('perf.time', { m: Math.floor((r.sec || 0) / 60), s: (r.sec || 0) % 60 })}: ${t('perf.' + gradeOf(r))}`;
  return [head, `${t('perf.fps', { n: Math.round((r.n || 0) / Math.max(1, r.sec || 0)) })} ${r.late ? t('perf.late', { n: r.late, s: (r.worst / 1000).toFixed(2) }) : t('perf.late.none')}`];
}

export default function perf(ui, params = {}) {
  let page = null;
  const roll = (dir) => { page.scrollBy({ top: (dir === 'down' ? 0.6 : -0.6) * page.clientHeight, behavior: 'smooth' }); };
  return ui.screen({
    k2: 'dense', name: 'perf', cls: 'k2-about', back: 'back', overlay: !!params.overlay, silent: !!params.silent,
    onNav(dir) { if (dir !== 'up' && dir !== 'down') return false; roll(dir); return true; },
    build(s, kit) {
      kit.bg(params.overlay ? null : 'night', 'deep');
      kit.bar(t('perf.title'));
      page = kit.enter(el('div', 'k2-about-page k2-noswipe', s), 'left');
      const wait = el('p', '', page, t('perf.wait'));
      let list = [], box = null;
      const act = kit.act(t('perf.copy'), { key: 'copy', disabled: true, press: copy });
      // 안전 스위치: 기기에서 그림이 깨지면 예전 방식으로 그린다 (gfx/stage.js 가 그림마다 settings.safeDraw 를 본다)
      const safe = () => !!(ui.ctx.settings && ui.ctx.settings.safeDraw), name = () => t(safe() ? 'perf.safe.on' : 'perf.safe.off');
      const foot = kit.subs([{ label: name(), key: 'safe', press: () => {
        if (ui.ctx.save) ui.ctx.save.setSetting('safeDraw', !safe());
        foot.items[0].el.textContent = name();
      } }]);
      el('p', '', page, t('perf.safe.what'));

      readPerf(ui.ctx).then((got) => {
        if (!kit.live) return;
        list = got;
        if (!list.length) { wait.textContent = t('perf.none'); return; }
        wait.textContent = t('perf.what');
        for (const r of list.slice().reverse()) { const [head, text] = tellOf(r); el('b', 'k2-hd', page, head); el('p', '', page, text); }
        act.set({ disabled: false });
        kit.focusOn(act, true);
      });

      function copy() {
        if (!list.length) return;
        const text = perfText(list);
        const ok = () => { act.set({ label: t('perf.copied') }); };
        // 막힌 곳에서는 글 상자를 보여 손으로 고르게 한다
        const hand = () => { box.style.cssText = 'display:block;width:100%;height:9em;margin:0 0 12px;font:12px/1.4 monospace;user-select:text'; wait.textContent = t('perf.hand'); page.scrollTop = 0; box.focus(); box.select(); };
        if (!box) { box = document.createElement('textarea'); box.readOnly = true; box.tabIndex = -1; page.insertBefore(box, page.children[1] || null); }
        box.style.cssText = 'position:absolute;left:0;top:0;width:1px;height:1px;opacity:0'; box.value = text;
        box.focus({ preventScroll: true }); box.select();
        let done = false;
        try { done = document.execCommand('copy'); } catch { /* 아래 길로 */ }      // 액자(iframe) 안에서는 clipboard 가 막혀 있어도 이 길은 열려 있다
        if (done) { box.blur(); ok(); return; }
        try { navigator.clipboard.writeText(text).then(() => { box.blur(); ok(); }, hand); } catch { hand(); }
      }
    },
  });
}
