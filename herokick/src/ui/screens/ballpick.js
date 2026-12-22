// src/ui/screens/ballpick.js — '경기 공' 고르기 줄 (FOOTBALL2 6.3, P4). 경기 설정(matchoptions) · 수련 화면이 쓴다.
// 경기 설정 화면은 import() 로 받는다 — 공 도감(src/data/balls.js)과 이 줄을 타이틀까지의 양(17.4절 1.2 MB)에 넣지 않으려고.
// 줄 아래에 고른 공의 그림(64 px, ballIcon) · 이름 · 설명 한 줄 · '다음 경기부터' 알림을 그린다 (kit.row 에 그림 칸이 없어서).
// 고르면 holder.ball 과 설정 'ball'(save.setSetting) 에 넣는다. 경기 설정은 holder 가 pick, 수련은 그 화면의 prefs.

import { t, clean, addText } from '../text.js';
import { listBalls, getBall, hasBall, ballIcon, BALL_DEFAULT } from '../../data/balls.js';
import { BALL_TEXT } from '../../data/text_ball.js';

addText(BALL_TEXT);

const ICON_PX = 64;
const ICON_PX_SMALL = 28;                 // compact (수련 화면): 그림은 줄 이름 앞에, 알림 줄은 키 큰 화면에서만 (휴대폰에서 시작 단추가 접히지 않게)
const NOTE_MIN_H = 600;                   // compact 일 때 알림 줄을 그리는 가장 낮은 창 높이 (CSS px)

/** 처음 보여 줄 공: holder.ball → 설정 'ball' → 기본 공 (모르는 id 는 건너뛴다 — 옛 저장값) */
export function initialBall(ctx, holder) {
  if (holder && hasBall(holder.ball)) return holder.ball;
  const s = ctx && ctx.settings ? ctx.settings.ball : null;
  return hasBall(s) ? s : BALL_DEFAULT;
}

/**
 * list 에 '경기 공' 고르기 줄을 더하고 그 아래 미리보기를 그린다. onFocus = 줄에 초점이 올 때 (설명 칸 바꾸기 등).
 * compact = 설명 글 없이 줄 이름 앞의 작은 그림 (알림은 창이 NOTE_MIN_H 이상일 때만). → 고른 공 id
 */
export function ballRow(kit, list, ui, holder, onFocus, compact = false) {
  const px = compact ? ICON_PX_SMALL : ICON_PX;
  const ctx = ui.ctx;
  holder.ball = initialBall(ctx, holder);
  kit.row(list, {
    kind: 'choice', key: 'ball', label: t('opt.ball'), value: holder.ball,
    options: listBalls().map((b) => ({ value: b.id, label: clean(b.name) })),
    onChange: (v) => { holder.ball = v; if (ctx.save) ctx.save.setSetting('ball', v); paint(v); },
    onFocus,
  });
  const label = compact && list.lastElementChild ? list.lastElementChild.querySelector('.ui-row-label') : null;
  const showNote = !compact || (typeof window !== 'undefined' && window.innerHeight >= NOTE_MIN_H);
  const box = !compact || showNote ? kit.el('div', 'ui-ball-pick', list) : null;
  if (box) box.style.cssText = 'display:flex;align-items:center;gap:12px;margin:2px 0 6px;';
  const a = ctx.assets;
  const host = label || box;
  const img = host && a && typeof a.url === 'function' ? kit.el('img', 'ui-ball-icon', null) : null;
  if (img) {
    img.alt = ''; img.draggable = false; img.width = px; img.height = px;
    img.style.cssText = `width:${px}px;height:${px}px;flex:none;` + (label ? 'vertical-align:middle;margin-right:8px;' : '');
    img.addEventListener('error', () => { img.style.visibility = 'hidden'; });
    host.insertBefore(img, host.firstChild);
  }
  const words = box ? kit.el('div', 'ui-ball-words', box) : null;
  if (words) words.style.cssText = 'display:flex;flex-direction:column;gap:2px;min-width:0;';
  const desc = compact || !words ? null : kit.el('div', 'ui-ball-desc', words);
  // '다음 경기부터'는 수련 화면에만: 경기 설정에서 고른 공은 바로 이 경기에 쓰인다
  const note = words && compact ? kit.el('div', 'ui-ball-note', words, t('opt.ball.next')) : null;
  if (note) note.style.opacity = '0.7';
  function paint(id) {
    const b = getBall(id);
    if (desc) desc.textContent = clean(b.desc);
    if (img) {
      const path = ballIcon(b.id);
      const known = typeof a.has !== 'function' || a.has(path) !== false;
      img.style.visibility = known ? 'visible' : 'hidden';
      if (known) img.src = a.url(path);
    }
  }
  paint(holder.ball);
  return holder.ball;
}
