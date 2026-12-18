// src/ui/screens/pause.js — 일시정지 메뉴 (ARCHITECTURE 12.8 · 20.8절). 담당 ui.
// → 'resume' | 'restart' | 'quit'. 단추 소리를 내지 않는다(20.8절). 조작법은 경기 위의 덮개로 보여 주고 다시 이 메뉴로.

import { t } from '../text.js';

export default async function pause(ui) {
  for (;;) {
    const v = await ui.screen({
      name: 'pause',
      cls: 'ui-pause',
      title: t('pause.title'),
      silent: true,
      back: 'resume',
      rows: [
        { kind: 'button', label: t('pause.resume'), value: 'resume', main: true },
        { kind: 'button', label: t('pause.restart'), value: 'restart' },
        { kind: 'button', label: t('pause.help'), value: 'help' },
        { kind: 'button', label: t('pause.quit'), value: 'quit' },
      ],
    });
    if (v !== 'help') return v || 'resume';
    await ui.show('help', { overlay: true, silent: true });
  }
}
