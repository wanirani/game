// src/ui/screens/about.js — 게임 정보: 버전 · 지어낸 이름 · 그림과 소리를 만든 방법 · 저장하는 곳 · 번쩍임 · 빌려 쓴 것의 사용 허락. 담당 ui. 부품은 stagekit.js, 자리는 css/modes.css.
//# allFunctionsCalledOnLoad
// 설정의 '화면' 묶음 마지막 줄에서 연다. 글 한 장이라 굴려서 읽는다: 손가락 · 휠 · 위아래 글쇠. → 'back'
// 저장 문장은 계정 저장이 열려 있을 때와 이 기기에만 남을 때 모두 참이어야 한다. 지금 어느 쪽인지는 설정의 '저장' 묶음이 말한다.

import { t } from '../text.js';
import { el } from '../stagekit.js';
import '../text_modes.js';

const PARTS = [['names', 2], ['made', 1], ['save', 3], ['flash', 1], ['free', 3]];       // [묶음, 문단 수]

export default function about(ui, params = {}) {
  let page = null;
  const roll = (dir) => { page.scrollBy({ top: (dir === 'down' ? 0.6 : -0.6) * page.clientHeight, behavior: 'smooth' }); };
  return ui.screen({
    k2: 'dense', name: 'about', cls: 'k2-about', back: 'back', overlay: !!params.overlay, silent: !!params.silent,
    onNav(dir) { if (dir !== 'up' && dir !== 'down') return false; roll(dir); return true; },
    build(s, kit) {
      kit.bg(params.overlay ? null : 'night', 'deep');
      kit.bar(t('about.title'), { note: t('about.ver') });
      page = kit.enter(el('div', 'k2-about-page k2-noswipe', s), 'left');
      for (const [id, n] of PARTS) {
        el('b', 'k2-hd', page, t(`about.${id}`));
        for (let i = 1; i <= n; i++) el('p', '', page, t(`about.${id}.${i}`));
      }
      kit.act(t('common.back'), { value: 'back', sfx: 'ui_back' });
    },
  });
}
