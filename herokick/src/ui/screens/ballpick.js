// src/ui/screens/ballpick.js — '경기 공' 고르기 줄 (FOOTBALL2 6.3, P4). 경기 설정(matchoptions) · 수련 화면이 쓴다.
//# allFunctionsCalledOnLoad
// 경기 설정 화면은 import() 로 받는다 — 공 도감(src/data/balls.js)과 이 줄을 타이틀까지의 양(17.4절 1.2 MB)에 넣지 않으려고.
// 화살표로 넘기고 줄 이름 옆에 공의 그림. 설명은 화면이 onFocus(공) 으로 받아 제 자리에 적는다 (줄을 고를 때와 공을 바꿀 때).
// 고르면 holder.ball 과 설정 'ball'(save.setSetting) 에 넣는다. 경기 설정은 holder 가 pick, 수련은 그 화면의 prefs.

import { t, clean, addText } from '../text.js';
import { listBalls, getBall, hasBall, ballIcon, BALL_DEFAULT } from '../../data/balls.js';
import { BALL_TEXT } from '../../data/text_ball.js';

addText(BALL_TEXT);

/** 처음 보여 줄 공: holder.ball → 설정 'ball' → 기본 공 (모르는 id 는 건너뛴다 — 옛 저장값) */
export function initialBall(ctx, holder) {
  if (holder && hasBall(holder.ball)) return holder.ball;
  const s = ctx && ctx.settings ? ctx.settings.ball : null;
  return hasBall(s) ? s : BALL_DEFAULT;
}

/** list(kit.list 의 묶음)에 '경기 공' 고르기 줄을 더한다 → 고른 공 id. 그림의 크기는 css 의 k2-ball-icon */
export function ballRow(kit, list, ui, holder, onFocus) {
  const { ctx } = ui, balls = listBalls();
  holder.ball = initialBall(ctx, holder);
  const tell = () => { if (onFocus) onFocus(getBall(holder.ball)); };
  const it = kit.row(list, {
    key: 'ball', label: t('opt.ball'), onFocus: tell,
    choice: {
      as: 'step', at: balls.findIndex((b) => b.id === holder.ball), options: balls.map((b) => ({ value: b.id, label: clean(b.name) })),
      onChange: (v) => { holder.ball = v; if (ctx.save) ctx.save.setSetting('ball', v); kit.setPic(icon, ballIcon(v)); tell(); },
    },
  });
  const icon = kit.pic(it.el, ballIcon(holder.ball), 'k2-ball-icon');
  it.el.insertBefore(icon, it.choice.el);
  return holder.ball;
}
