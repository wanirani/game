// src/ui/screens/pause.js — 일시정지 메뉴 (ARCHITECTURE 12.8 · 20.8절). 담당 ui.
// → 'resume' | 'restart' | 'quit'. 단추 소리를 내지 않는다(20.8절). 시점(대각 · 중계 · 가까이)은 여기서도 바꾼다(곧바로 저장).
// 조작법은 경기 위의 덮개로 보여 주고 다시 이 메뉴로.
// 컵 대회의 사람 경기: "처음부터" 는 없고(지는 경기를 다시 하지 않게), "메뉴로" 는 기권패라 한 번 묻는다 (tournament.js 의 규칙).

import { t } from '../text.js';

export const VIEWS = Object.freeze(['diagonal', 'broadcast', 'close']);

/** 지금 경기가 사람이 하는 컵 경기인가 */
function cupMatch(ctx) {
  const cfg = ctx.match && ctx.match.cfg;
  return !!cfg && (cfg.mode === 'cup' || cfg.mode === 'career') && Array.isArray(cfg.humans) && cfg.humans.length > 0;
}

export default async function pause(ui) {
  const ctx = ui.ctx;
  const cup = cupMatch(ctx);
  for (;;) {
    const S = ctx.settings || {};
    const view = VIEWS.includes(S.cameraView) ? S.cameraView : 'diagonal';
    const v = await ui.screen({
      name: 'pause',
      cls: 'ui-pause',
      title: t('pause.title'),
      silent: true,
      overlay: true,
      back: 'resume',
      rows: [
        { kind: 'button', label: t('pause.resume'), value: 'resume', main: true },
        ...(cup ? [] : [{ kind: 'button', label: t('pause.restart'), value: 'restart' }]),
        {
          kind: 'choice', label: t('pause.view'), value: view, options: VIEWS.map((x) => ({ value: x, label: t('set.view.' + x) })),
          onChange: (x) => { if (ctx.save) ctx.save.setSetting('cameraView', x); },
        },
        { kind: 'button', label: t('pause.help'), value: 'help' },
        { kind: 'button', label: t(cup ? (ctx.match.cfg.mode === 'career' ? 'career.forfeit' : 'pause.forfeit') : 'pause.quit'), value: 'quit' },
      ],
    });
    if (v === 'quit' && cup) {
      const yes = await ui.confirm({ title: t('pause.forfeitAsk'), body: t(ctx.match.cfg.mode === 'career' ? 'pause.forfeitBodyCareer' : 'pause.forfeitBody'), yes: t('pause.forfeitYes'), no: t('pause.forfeitNo'), overlay: true });
      if (!yes) continue;
      return 'quit';
    }
    if (v !== 'help') return v || 'resume';
    await ui.show('help', { overlay: true, silent: true });
  }
}
