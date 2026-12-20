// src/ui/screens/settings.js — 설정 (ARCHITECTURE 11.4 · 12.6절, GDD 16.3). 담당 ui.
// 고른 값은 곧바로 save.setSetting 으로 저장하고(주소 매개변수의 덮개는 그때 벗겨진다 — 16.1절) bus 'settings' 로 알린다:
// 음량은 audio 의 버스(mixer), 시점 · 카메라 거리는 camera, 그래픽은 stage, 터치 버튼은 touch 가 듣는다.
// 언어는 한국어 하나. "조작법 보기" 는 조작법 화면을 열고 돌아오면 다시 설정으로. → 'back'

import { t } from '../text.js';
import { VIEWS } from './pause.js';
import { SCHEMES } from '../../core/input.js';

const VOLUME_STEPS = [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1];
const SHAKES = [0, 0.5, 1, 1.5];
const TOUCH_SIZES = [0.8, 0.9, 1, 1.1, 1.2, 1.3];
const TOUCH_ALPHA = [0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1];

export function nearest(list, v) {
  let best = list[0], d = Infinity;
  for (const x of list) { const e = Math.abs(x - (Number(v) || 0)); if (e < d) { d = e; best = x; } }
  return best;
}

const pct = (v) => `${Math.round(v * 100)}%`;
const DESC = { scheme: 'set.desc.scheme', autoSwitch: 'set.desc.autoSwitch', stickFrame: 'set.desc.stickFrame' };

export default async function settings(ui) {
  const ctx = ui.ctx;
  let focusKey = 'scheme';
  for (;;) {
    const S = ctx.settings || {};
    const set = (key, v) => { if (ctx.save) ctx.save.setSetting(key, v); };
    const opts = (prefix, values) => values.map((v) => ({ value: v, label: t(`${prefix}.${v}`) }));
    let descEl = null;
    // 설명이 있는 줄(조작 방식 · 선수 전환 · 스틱 기준)에 머물면 아래에 한 줄 설명을 보인다
    const describe = (key) => () => { if (descEl) descEl.textContent = DESC[key] ? t(DESC[key]) : ''; };
    const choice = (key, label, value, options, onChange) => ({ kind: 'choice', key, label, value, options, onChange, onFocus: describe(key) });
    const vol = (key) => choice('vol.' + key, t('set.' + key), nearest(VOLUME_STEPS, S.volume ? S.volume[key] : 1),
      VOLUME_STEPS.map((v) => ({ value: v, label: pct(v) })), (v) => set('volume.' + key, v));
    const onOff = (key) => choice(key, t('set.' + key), S[key] !== false,
      [{ value: true, label: t('common.on') }, { value: false, label: t('common.off') }], (v) => set(key, v));
    const touch = S.touch || {};
    const left = [
      // 조작 방식 (FOOTBALL2 부록 B.5): 고르면 곧바로 키보드 · 패드 배치가 바뀐다 (core/input.js 가 bus 'settings' 를 듣는다)
      choice('scheme', t('set.scheme'), SCHEMES.includes(S.controlScheme) ? S.controlScheme : SCHEMES[0], opts('set.scheme', SCHEMES), (v) => set('controlScheme', v)),
      choice('cutin', t('set.cutin'), S.cutin || 'full', opts('set.cutin', ['full', 'short', 'off']), (v) => set('cutin', v)),
      choice('shake', t('set.shake'), nearest(SHAKES, S.shakeScale ?? 1), opts('set.shake', SHAKES), (v) => set('shakeScale', v)),
      choice('quality', t('set.quality'), S.quality || 'auto', opts('set.quality', ['auto', 'low', 'mid', 'high', 'ultra']), (v) => set('quality', v)),
      choice('view', t('set.view'), VIEWS.includes(S.cameraView) ? S.cameraView : 'diagonal', opts('set.view', VIEWS), (v) => set('cameraView', v)),
      // 스틱 기준 (FOOTBALL2 8.1): 화면 = 대각 · 가까이 시점에서도 스틱 위가 화면 위 (scenes/match.js 가 돌린다)
      choice('stickFrame', t('set.stickFrame'), S.stickFrame === 'world' ? 'world' : 'camera', opts('set.stickFrame', ['camera', 'world']), (v) => set('stickFrame', v)),
      choice('camera', t('set.camera'), ['near', 'normal', 'far'].includes(S.camera) ? S.camera : 'normal', opts('set.camera', ['near', 'normal', 'far']), (v) => set('camera', v)),
      choice('autoSwitch', t('set.autoSwitch'), S.autoSwitch === 'on' ? 'always' : (S.autoSwitch || 'assist'), opts('set.autoSwitch', ['always', 'assist', 'off']), (v) => set('autoSwitch', v)),
      onOff('radar'),
      onOff('haptics'),
      choice('popupSize', t('set.popupSize'), ['small', 'normal', 'big'].includes(S.popupSize) ? S.popupSize : 'normal', opts('set.popupSize', ['small', 'normal', 'big']), (v) => set('popupSize', v)),
    ];
    const right = [
      vol('music'), vol('sfx'), vol('crowd'), vol('voice'),
      choice('touchSize', t('set.touchSize'), nearest(TOUCH_SIZES, touch.size ?? 1), TOUCH_SIZES.map((v) => ({ value: v, label: pct(v) })), (v) => set('touch.size', v)),
      choice('touchOpacity', t('set.touchOpacity'), nearest(TOUCH_ALPHA, touch.opacity ?? 0.7), TOUCH_ALPHA.map((v) => ({ value: v, label: pct(v) })), (v) => set('touch.opacity', v)),
      choice('lang', t('set.lang'), 'ko', [{ value: 'ko', label: t('set.lang.ko') }], null),
      onOff('introVideo'),
      onOff('reduceFlash'),
      choice('replay', t('set.replay'), ['off', 'goal', 'goalSave'].includes(S.replay) ? S.replay : 'goal', opts('set.replay', ['goal', 'goalSave', 'off']), (v) => set('replay', v)),
      choice('commentary', t('set.commentary'), S.commentary === true, [{ value: true, label: t('common.on') }, { value: false, label: t('common.off') }], (v) => set('commentary', v)),
    ];
    const v = await ui.screen({
      name: 'settings',
      cls: 'ui-wide ui-settings',
      title: t('set.title'),
      back: 'back',
      focusKey,
      build: (panel, kit) => {
        const cols = kit.el('div', 'ui-cols ui-set-cols', panel);
        for (const rows of [left, right]) {
          const list = kit.el('div', 'ui-list ui-set-list', cols);
          for (const r of rows) kit.row(list, r);
        }
        descEl = kit.el('div', 'ui-tip ui-set-desc', panel, '');
        const buttons = kit.el('div', 'ui-btnrow ui-btnrow-center', panel);
        kit.row(buttons, { kind: 'button', key: 'help', label: t('set.controls'), value: 'help' });
        kit.row(buttons, { kind: 'button', key: 'back', label: t('common.back'), value: 'back', sfx: 'ui_back' });
      },
    });
    if (v !== 'help') return 'back';
    focusKey = 'help';
    await ui.show('help');
  }
}
