// src/ui/screens/settings.js — 설정 (ARCHITECTURE 11.4 · 12.6절, GDD 16.3). 담당 ui.
// 고른 값은 곧바로 save.setSetting 으로 저장하고(주소 매개변수의 덮개는 그때 벗겨진다 — 16.1절) bus 'settings' 로 알린다:
// 음량은 audio 의 버스(mixer), 시점 · 카메라 거리는 camera, 그래픽은 stage, 터치 버튼은 touch 가 듣는다.
// 줄 스물넷을 묶음 넷(조작 · 화면 · 소리 · 경기)의 탭으로 나눠 한 화면에 든다(tabs.js: Q / E · LB / RB · 탭 누르기 · 밀기). 좌우는 값을 바꾼다.
// 고른 줄의 한 줄 설명은 아래에 나온다. 언어는 한국어 하나. "조작법 보기" 는 조작법 화면을 열고 돌아오면 다시 설정으로. → 'back'

import { t, addText, keyDevice } from '../text.js';
import { VIEWS } from './pause.js';
import { SCHEMES } from '../../core/input.js';
import { SET_TEXT } from '../../data/text_help.js';
import { RECV_ASSISTS, FLIGHT_SLOWS } from '../../data/enums.js';
import { tabBar, tabScreen, slide } from './tabs.js';

addText(SET_TEXT);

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

/** 묶음 → 줄 이름 (차례대로). 여기 없는 줄은 화면에 나오지 않으므로 줄을 더하면 반드시 한 묶음에 넣는다 */
export const GROUPS = Object.freeze([
  ['control', ['scheme', 'autoSwitch', 'stickFrame', 'haptics', 'touchSize', 'touchOpacity']],
  ['screen', ['quality', 'view', 'camera', 'shake', 'reduceFlash', 'introVideo', 'lang']],
  ['sound', ['vol.music', 'vol.sfx', 'vol.crowd', 'vol.voice']],
  ['match', ['recvAssist', 'flightSlow', 'cutin', 'replay', 'radar', 'popupSize', 'commentary']],
]);

/** 줄 설명: 장치(kb · pad · touch)마다 다르면 그것을, 값마다 다르면 그것을, 아니면 줄의 설명을 */
function descOf(key, value, dev) {
  for (const k of [`set.desc.${key}.${value}.${dev}`, `set.desc.${key}.${value}`, `set.desc.${key}`]) { const s = t(k); if (s !== k) return s; }
  return '';
}

export default async function settings(ui, params = {}) {
  const ctx = ui.ctx;
  let focusKey = 'scheme';
  let tab = params && params.tab ? params.tab | 0 : 0;
  if (tab) focusKey = GROUPS[tab][1][0];
  for (;;) {
    // 도전 모드의 저장 칸은 그 탭을 고를 때 받는다: 설정은 기다리지 않고 뜬다. 경기를 멈추고 연 설정에는 두지 않는다 (경기 중에는 저장소가 쉰다)
    const groups = ctx.match ? GROUPS : [...GROUPS, ['save', ['save.wait']]];
    if (tab >= groups.length) { tab = 0; focusKey = 'scheme'; }
    const openSaves = () => import('./career_save.js').then((m) => m.saveTab(ui)).catch(() => null);
    let saves = tab === GROUPS.length ? await openSaves() : null;
    const S = ctx.settings || {};
    const set = (key, v) => { if (ctx.save) ctx.save.setSetting(key, v); };
    const opts = (prefix, values) => values.map((v) => ({ value: v, label: t(`${prefix}.${v}`) }));
    const oneOf = (list, v, def) => (list.includes(v) ? v : def);
    const onOff = (key, v = S[key] !== false) => row(key, t('set.' + key), v,
      [{ value: true, label: t('common.on') }, { value: false, label: t('common.off') }], (x) => set(key, x));
    const vol = (key) => row('vol.' + key, t('set.' + key), nearest(VOLUME_STEPS, S.volume ? S.volume[key] : 1),
      VOLUME_STEPS.map((v) => ({ value: v, label: pct(v) })), (v) => set('volume.' + key, v));
    const steps = (key, list, v, save) => row(key, t('set.' + key), nearest(list, v), list.map((x) => ({ value: x, label: pct(x) })), (x) => set(save, x));
    const pick = (key, values, v, save = key) => row(key, t('set.' + key), v, opts('set.' + key, values), (x) => set(save, x));
    const now = {};                     // 줄 이름 → 지금 값 (설명을 고르는 데 쓴다)
    let bar = null;
    let descEl = null;
    let said = null;                    // 지금 설명하는 줄. 장치가 바뀌면(패드를 집거나 화면을 만지면) 그 줄을 다시 적는다
    const describe = (key) => { said = key; if (descEl) descEl.textContent = key ? descOf(key, now[key], keyDevice(ctx)) : ''; };
    const row = (key, label, value, options, save) => {
      now[key] = value;
      return {
        kind: 'choice', key, label, value, options,
        onChange: (v) => { now[key] = v; save(v); describe(key); if (gauge[key]) gauge[key](v); },
        onFocus: () => { if (bar) bar.leave(); describe(key); },
      };
    };
    const gauge = {};
    const touch = S.touch || {};
    const rows = [
      // 조작 방식 (FOOTBALL2 부록 B.5): 고르면 곧바로 키보드 · 패드 배치가 바뀐다 (core/input.js 가 bus 'settings' 를 듣는다)
      row('scheme', t('set.scheme'), oneOf(SCHEMES, S.controlScheme, SCHEMES[0]), SCHEMES.map((v) => ({ value: v, label: t('set.scheme.' + v + (v === 'classic' && keyDevice(ctx) !== 'kb' ? '.hand' : '')) })), (x) => set('controlScheme', x)),
      pick('autoSwitch', ['always', 'assist', 'off'], S.autoSwitch === 'on' ? 'always' : (S.autoSwitch || 'assist')),
      // 스틱 기준 (FOOTBALL2 8.1): 화면 = 대각 · 가까이 시점에서도 스틱 위가 화면 위 (scenes/match.js 가 돌린다)
      pick('stickFrame', ['camera', 'world'], S.stickFrame === 'world' ? 'world' : 'camera'),
      onOff('haptics'),
      steps('touchSize', TOUCH_SIZES, touch.size ?? 1, 'touch.size'),
      steps('touchOpacity', TOUCH_ALPHA, touch.opacity ?? 0.7, 'touch.opacity'),
      pick('quality', ['auto', 'low', 'mid', 'high', 'ultra'], S.quality || 'auto'),
      pick('view', VIEWS, oneOf(VIEWS, S.cameraView, 'diagonal'), 'cameraView'),
      pick('camera', ['near', 'normal', 'far'], oneOf(['near', 'normal', 'far'], S.camera, 'normal')),
      pick('shake', SHAKES, nearest(SHAKES, S.shakeScale ?? 1), 'shakeScale'),
      onOff('reduceFlash'),
      onOff('introVideo'),
      row('lang', t('set.lang'), 'ko', [{ value: 'ko', label: t('set.lang.ko') }], () => {}),
      vol('music'), vol('sfx'), vol('crowd'), vol('voice'),
      // 받기 도움 (PLAY3 2.1) · 필살 슛 보여 주기 (PLAY3 2.7): 다음 경기부터 (경기 설정 options 로 간다)
      pick('recvAssist', RECV_ASSISTS, oneOf(RECV_ASSISTS, S.recvAssist, 'full')),
      pick('flightSlow', FLIGHT_SLOWS, oneOf(FLIGHT_SLOWS, S.flightSlow, 'normal')),
      pick('cutin', ['full', 'short', 'off'], S.cutin || 'full'),
      pick('replay', ['goal', 'goalSave', 'off'], oneOf(['off', 'goal', 'goalSave'], S.replay, 'goal')),
      onOff('radar'),
      pick('popupSize', ['small', 'normal', 'big'], oneOf(['small', 'normal', 'big'], S.popupSize, 'normal')),
      onOff('commentary', S.commentary === true),
      { kind: 'button', key: 'save.wait', label: t('loading.boot'), disabled: true, onFocus: () => { if (bar) bar.leave(); describe(null); } },
    ];
    const byKey = new Map(rows.map((r) => [r.key, r]));
    const v = await tabScreen(ui, {
      name: 'settings',
      cls: 'ui-wide ui-settings',
      title: t('set.title'),
      back: 'back',
      focusKey,
      build: (panel, kit) => {
        const lists = [];
        const first = [];
        const showTab = (i) => lists.forEach((l, k) => { l.hidden = k !== i; });
        bar = tabBar(ui, kit, {
          tabs: groups.map(([id]) => ({ id, label: t(id === 'save' ? 'dream.save' : 'set.tab.' + id) })),
          index: tab,
          hint: t('set.turnTab'),
          onStrip: () => describe(null),
          onDevice: () => describe(said),
          onTab: (i, dir, onStrip) => {
            tab = i;
            showTab(i);
            slide(lists[i], dir);
            if (!onStrip && kit.focused() !== foot && kit.focused() !== foot + 1) kit.focus(first[i]);     // 가려진 줄에 머물면 위아래가 움직이지 않는다
            if (i === GROUPS.length) fillSaves();
          },
        });
        if (groups.length > GROUPS.length) for (const b of panel.querySelectorAll('.ui-tab')) b.style.minWidth = 'calc(82 * var(--u))';     // 다섯이 넷의 너비에 든다
        for (const [, keys] of groups) {
          const list = kit.el('div', 'ui-list ui-set-list', panel);
          keys.forEach((key, n) => {
            const i = kit.row(list, byKey.get(key));
            if (!n) first.push(i);
            if (key.startsWith('vol.')) {
              const g = kit.el('span', 'ui-sb', null);
              list.lastChild.insertBefore(g, list.lastChild.lastChild);
              gauge[key] = (x) => g.style.setProperty('--v', String(Math.round(x * 10)));
              gauge[key](now[key]);
            }
          });
          lists.push(list);
        }
        const at = GROUPS.length;
        const put = () => {
          const here = kit.focused() === first[at];
          lists[at].textContent = '';
          saves.rows.forEach((r, n) => { const i = kit.row(lists[at], { ...r, onFocus: () => { if (bar) bar.leave(); describe(r.key); } }); if (!n) first[at] = i; });
          if (here) kit.focus(first[at]);
        };
        let asked = false;
        const fillSaves = () => {
          if (saves || asked) return;
          asked = true;
          openSaves().then((s) => {
            asked = false;
            if (!kit.alive()) return;
            if (s) { saves = s; put(); } else setTimeout(() => { if (kit.alive()) fillSaves(); }, 500);     // 저장소가 늦다: 이 화면에 있는 동안 다시 본다
          });
        };
        if (saves) put(); else if (tab === at) fillSaves();
        descEl = kit.el('div', 'ui-set-desc', panel, '');
        const buttons = kit.el('div', 'ui-btnrow ui-btnrow-center', panel);
        const off = () => { if (bar) bar.leave(); describe(null); };
        const foot = kit.row(buttons, { kind: 'button', key: 'help', label: t('set.controls'), value: 'help', onFocus: off });
        kit.row(buttons, { kind: 'button', key: 'back', label: t('common.back'), value: 'back', sfx: 'ui_back', onFocus: off });
        showTab(tab);
      },
    }, () => bar);
    if (saves && await saves.open(v)) { focusKey = v; continue; }
    if (v !== 'help') return 'back';
    focusKey = 'help';
    await ui.show('help');
  }
}
