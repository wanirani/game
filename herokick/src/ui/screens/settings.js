// src/ui/screens/settings.js — 설정 (ARCHITECTURE 11.4 · 12.6절). 담당 ui.
// 고른 값은 곧바로 save.setSetting 으로 저장한다(주소 매개변수의 덮개는 그때 벗겨진다 — 16.1절). → 'back'

import { t } from '../text.js';

const VOLUME_STEPS = [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1];

export function nearest(list, v) {
  let best = list[0], d = Infinity;
  for (const x of list) { const e = Math.abs(x - (Number(v) || 0)); if (e < d) { d = e; best = x; } }
  return best;
}

export default function settings(ui) {
  const ctx = ui.ctx;
  const S = ctx.settings || {};
  const set = (key, v) => { if (ctx.save) ctx.save.setSetting(key, v); };
  const opts = (prefix, values) => values.map((v) => ({ value: v, label: t(`${prefix}.${v}`) }));
  const vol = (key) => ({
    kind: 'choice', label: t('set.' + key), value: nearest(VOLUME_STEPS, S.volume ? S.volume[key] : 1),
    options: VOLUME_STEPS.map((v) => ({ value: v, label: `${Math.round(v * 100)}%` })), onChange: (v) => set('volume.' + key, v),
  });
  const onOff = (key) => ({
    kind: 'choice', label: t('set.' + key), value: S[key] !== false,
    options: [{ value: true, label: t('common.on') }, { value: false, label: t('common.off') }], onChange: (v) => set(key, v),
  });
  return ui.screen({
    name: 'settings',
    cls: 'ui-settings',
    title: t('set.title'),
    back: 'back',
    focus: 0,
    rows: [
      { kind: 'choice', label: t('set.cutin'), value: S.cutin || 'full', options: opts('set.cutin', ['full', 'short', 'off']), onChange: (v) => set('cutin', v) },
      { kind: 'choice', label: t('set.shake'), value: nearest([0, 0.5, 1], S.shakeScale ?? 1), options: opts('set.shake', [0, 0.5, 1]), onChange: (v) => set('shakeScale', v) },
      { kind: 'choice', label: t('set.quality'), value: S.quality || 'auto', options: opts('set.quality', ['auto', 'low', 'mid', 'high', 'ultra']), onChange: (v) => set('quality', v) },
      vol('music'), vol('sfx'), vol('crowd'), vol('voice'),
      { kind: 'choice', label: t('set.autoSwitch'), value: S.autoSwitch === 'on' ? 'always' : (S.autoSwitch || 'assist'), options: opts('set.autoSwitch', ['always', 'assist', 'off']), onChange: (v) => set('autoSwitch', v) },
      onOff('radar'), onOff('haptics'),
      { kind: 'button', label: t('common.back'), value: 'back', sfx: 'ui_back' },
    ],
  });
}
