// src/ui/screens/settings.js — 설정 (ARCHITECTURE 11.4 · 12.6절, GDD 16.3). 담당 ui. 부품은 stagekit.js, 자리는 css/modes.css.
//# allFunctionsCalledOnLoad
// 고른 값은 곧바로 save.setSetting 으로 저장하고(주소 매개변수의 덮개는 그때 벗겨진다 — 16.1절) bus 'settings' 로 알린다:
// 음량은 audio 의 버스(mixer), 시점 · 카메라 거리는 camera, 그래픽은 stage, 터치 버튼은 touch 가 듣는다.
// 줄은 묶음 다섯(조작 · 화면 · 소리 · 경기 · 저장)의 이름표로 나눈다: Q · E, LB · RB, 누르기, 옆으로 밀기. 다섯 이하의 값은 다 펼친 칸, 퍼센트는 화살표.
// 고른 줄의 한 줄 설명은 왼쪽 아래에 나온다 — 조작 방식의 설명은 지금 손에 쥔 것(키보드 · 패드 · 터치)의 단추로 말한다(root 의 data-dev).
// "조작법 보기" 는 조작 묶음의, "게임 정보" 는 화면 묶음의 마지막 줄이다: 그 화면을 열고 돌아오면 다시 그 줄로. → 'back' | { to: 'career' }(저장을 불러왔다)

import { t, addText } from '../text.js';
import { SCHEMES } from '../../core/input.js';
import { BALANCE } from '../../data/index.js';
import { SET_TEXT } from '../../data/text_help.js';
import { RECV_ASSISTS, FLIGHT_SLOWS } from '../../data/enums.js';
import { el, anim } from '../stagekit.js';
import '../text_modes.js';

addText(SET_TEXT);

const VOLUME_STEPS = [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1];
const SHAKES = [0, 0.5, 1, 1.5];
const TOUCH_SIZES = [0.8, 0.9, 1, 1.1, 1.2, 1.3];
const TOUCH_ALPHA = [0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1];
const VIEWS = BALANCE.camera.viewOrder;

export function nearest(list, v) {
  let best = list[0], d = Infinity;
  for (const x of list) { const e = Math.abs(x - (Number(v) || 0)); if (e < d) { d = e; best = x; } }
  return best;
}

const pct = (v) => `${Math.round(v * 100)}%`;
const oneOf = (list, v, def) => (list.includes(v) ? v : def);

/** 묶음 → 줄 이름 (차례대로). 여기 없는 줄은 화면에 나오지 않으므로 줄을 더하면 반드시 한 묶음에 넣는다. 'help' · 'about' 은 다른 화면으로 가는 줄, 'fullscreen' 은 그럴 수 있는 터치 기기에만 나온다 (main.js 의 ctx.fullscreen) */
export const GROUPS = Object.freeze([
  ['control', ['scheme', 'autoSwitch', 'stickFrame', 'haptics', 'touchSize', 'touchOpacity', 'help']],
  ['screen', ['quality', 'perf', 'view', 'camera', 'shake', 'reduceFlash', 'introVideo', 'fullscreen', 'about']],      // [P] perf 끊김 기록: 태블릿에서 굴리지 않아도 보이는 둘째 줄
  ['sound', ['vol.music', 'vol.sfx', 'vol.crowd', 'vol.voice', 'crowdVoice', 'voiceSubtitle']],
  ['match', ['recvAssist', 'flightSlow', 'cutin', 'replay', 'radar', 'popupSize', 'commentary']],
]);
/** 다른 화면으로 가는 줄 → 그 줄의 글 */
const LINKS = { help: 'set.controls', about: 'set.about', perf: 'set.perf' };      // [P] perf
/** 묶음마다 오른쪽에 서는 영웅 */
const HEROES = { control: 'napoleon', screen: 'leonardo_da_vinci', sound: 'guan_yu', match: 'zhuge_liang', save: 'alexander' };

/** 줄 설명: 장치(kb · pad · touch)마다 다르면 그것을, 값마다 다르면 그것을, 아니면 줄의 설명을 */
function descOf(key, value, dev) {
  for (const k of [`set.desc.${key}.${value}.${dev}`, `set.desc.${key}.${value}`, `set.desc.${key}`]) { const s = t(k); if (s !== k) return s; }
  return '';
}

/** 줄 이름 → { label, options, value, save(값) } — 값은 지금 설정에서 읽는다 */
function specsOf(ctx) {
  const S = ctx.settings || {};
  const touch = S.touch || {};
  const set = (key, v) => { if (ctx.save) ctx.save.setSetting(key, v); };
  const pick = (key, values, value, save = key) => ({ label: t('set.' + key), value, options: values.map((v) => ({ value: v, label: t(`set.${key}.${v}`) })), save: (v) => set(save, v) });
  const steps = (key, list, value, save) => ({ label: t('set.' + key), value: nearest(list, value), options: list.map((v) => ({ value: v, label: pct(v) })), save: (v) => set(save, v), as: 'step' });
  const onOff = (key, value = S[key] !== false) => ({ label: t('set.' + key), value, options: [{ value: true, label: t('common.on') }, { value: false, label: t('common.off') }], save: (v) => set(key, v) });
  const vol = (key) => steps(key, VOLUME_STEPS, S.volume ? S.volume[key] : 1, 'volume.' + key);
  return {
    // 조작 방식 (FOOTBALL2 부록 B.5): 고르면 곧바로 키보드 · 패드 배치가 바뀐다 (core/input.js 가 bus 'settings' 를 듣는다)
    scheme: pick('scheme', SCHEMES, oneOf(SCHEMES, S.controlScheme, SCHEMES[0]), 'controlScheme'),
    autoSwitch: pick('autoSwitch', ['always', 'assist', 'off'], S.autoSwitch === 'on' ? 'always' : (S.autoSwitch || 'assist')),
    // 스틱 기준 (FOOTBALL2 8.1): 화면 = 대각 · 가까이 시점에서도 스틱 위가 화면 위 (scenes/match.js 가 돌린다)
    stickFrame: pick('stickFrame', ['camera', 'world'], S.stickFrame === 'world' ? 'world' : 'camera'),
    haptics: onOff('haptics'),
    touchSize: steps('touchSize', TOUCH_SIZES, touch.size ?? 1, 'touch.size'),
    touchOpacity: steps('touchOpacity', TOUCH_ALPHA, touch.opacity ?? 0.7, 'touch.opacity'),
    quality: pick('quality', ['auto', 'low', 'mid', 'high', 'ultra'], S.quality || 'auto'),
    view: pick('view', VIEWS, oneOf(VIEWS, S.cameraView, 'diagonal'), 'cameraView'),
    camera: pick('camera', ['near', 'normal', 'far'], oneOf(['near', 'normal', 'far'], S.camera, 'normal')),
    shake: pick('shake', SHAKES, nearest(SHAKES, S.shakeScale ?? 1), 'shakeScale'),
    reduceFlash: onOff('reduceFlash'),
    introVideo: onOff('introVideo'),
    // 저장하는 설정이 아니다: 지금 전체 화면인지를 보이고, 고르면 곧바로 바꾼다. 거절되면 다음에 열 때 '끔' 으로 보인다
    ...(ctx.fullscreen ? { fullscreen: { ...onOff('fullscreen', ctx.fullscreen.on), save: (v) => ctx.fullscreen.set(v) } } : {}),
    'vol.music': vol('music'), 'vol.sfx': vol('sfx'), 'vol.crowd': vol('crowd'), 'vol.voice': vol('voice'),
    crowdVoice: onOff('crowdVoice'),                       // 관중석의 말 · 구호 (audio/stands.js)
    voiceSubtitle: onOff('voiceSubtitle'),                 // 영웅의 녹음 대사 밑에 뜨는 글 (ui/subtitle.js)
    // 받기 도움 (PLAY3 2.1) · 필살 슛 보여 주기 (PLAY3 2.7): 다음 경기부터 (경기 설정 options 로 간다)
    recvAssist: pick('recvAssist', RECV_ASSISTS, oneOf(RECV_ASSISTS, S.recvAssist, 'full')),
    flightSlow: pick('flightSlow', FLIGHT_SLOWS, oneOf(FLIGHT_SLOWS, S.flightSlow, 'normal')),
    cutin: pick('cutin', ['full', 'short', 'off'], S.cutin || 'full'),
    replay: pick('replay', ['goal', 'goalSave', 'off'], oneOf(['off', 'goal', 'goalSave'], S.replay, 'goal')),
    radar: onOff('radar'),
    popupSize: pick('popupSize', ['small', 'normal', 'big'], oneOf(['small', 'normal', 'big'], S.popupSize, 'normal')),
    commentary: onOff('commentary', S.commentary === true),
  };
}

/** 도전 모드의 저장 칸 (career_save.js 의 saveTab) → { rows, open(값) } | null. 그 묶음을 고를 때에만 받는다: 설정은 기다리지 않고 뜬다 */
const openSaves = (ui) => import('./career_save.js').then((m) => m.saveTab(ui)).catch(() => null);

export default async function settings(ui, params = {}) {
  const ctx = ui.ctx;
  // 경기를 멈추고 연 설정에는 저장 칸을 두지 않는다 (경기 중에는 저장소가 쉰다)
  const groups = ctx.match ? GROUPS : [...GROUPS, ['save', []]];
  let tab = params.tab | 0;
  if (tab < 0 || tab >= groups.length) tab = 0;
  let focusKey = null;                                             // 돌아왔을 때 설 줄
  for (;;) {
    let saves = groups[tab][0] === 'save' ? await openSaves(ui) : null;
    const v = await screen(ui, params, { groups, tab, focusKey, saves, onTab: (i) => { tab = i; }, onSaves: (s) => { saves = s; } });
    const r = saves && !LINKS[v] ? await saves.open(v) : null;
    if (r && r.to) return r;                                       // 불러왔다: 그 선수가 있는 곳으로
    if (r) { focusKey = v; continue; }
    if (!LINKS[v]) return 'back';
    focusKey = v;
    await ui.show(v, params.overlay ? { overlay: true, silent: params.silent } : {});
  }
}

function screen(ui, params, st) {
  const ctx = ui.ctx;
  const { groups } = st;
  return ui.screen({
    k2: 'dense', name: 'settings', cls: 'k2-settings', back: 'back', overlay: !!params.overlay, silent: !!params.silent,
    build(s, kit) {
      kit.bg(params.overlay ? null : 'night', 'deep');
      if (params.overlay && ctx.dom) for (const n of [ctx.dom.hud, ctx.dom.touch]) if (n) { n.style.visibility = 'hidden'; kit.onClose(() => { n.style.visibility = ''; }); }      // 경기의 HUD 와 단추가 글 뒤로 비치지 않게
      const hero = kit.hero(() => (kit.phone ? 612 : 616), { size: 1.2, eye: 0.32, nudge: 6 });
      const bar = kit.bar(t('set.title'));
      const list = kit.list('k2-set-list', { onPick: (i, it) => describe(it) });
      const desc = el('p', 'k2-set-desc', s);
      let specs = {}, saves = st.saves, asked = false, cells = null;
      const dev = () => s.dataset.dev;
      const schemeLabel = (v) => t('set.scheme.' + v + (v === 'classic' && dev() !== 'kb' ? '.hand' : ''));      // 손가락 · 패드에는 WASD 가 없다

      function describe(it) {
        let text = it && it.key && !it.disabled ? descOf(it.key, specs[it.key] ? specs[it.key].value : '', dev()) : '';
        if (it && it.key === 'scheme') text = text.replace(/([A-Z]) (?=[가-힣])/g, '$1\u00a0');      // 단추와 그 일이 두 줄로 갈라지지 않게
        if (desc.textContent === text) return;
        desc.textContent = text;
        anim(desc, [{ opacity: 0 }, { opacity: 1 }], { duration: 90, easing: 'linear' });
      }

      /** 다른 화면 · 창으로 가는 줄: 고르면 하얗고 끝에 화살표가 있다 */
      function goRow(key, label, end, opts = {}) {
        const it = kit.row(list, { label, end, key, value: key, ...opts });
        it.el.classList.add('k2-set-go');
        el('i', 'k2-chev k2-chev-r', it.el);
        return it;
      }

      function row(key) {
        if (key === 'perf' && ctx.match) return;                     // [P] 경기 중에는 저장소가 쉰다: 메뉴의 설정에서만 본다
        if (LINKS[key]) { goRow(key, t(LINKS[key]), ''); return; }
        const sp = specs[key];
        if (!sp) return;
        const at = Math.max(0, sp.options.findIndex((o) => o.value === sp.value));
        const many = sp.options.length > 1;                        // 고를 것이 하나뿐인 줄은 글로만 보인다
        const it = kit.row(list, {
          key, label: sp.label, end: many ? '' : sp.options[at].label,
          choice: many ? { options: sp.options, at, as: sp.as, onChange: (v) => { sp.value = v; sp.save(v); describe(it); } } : null,
        });
        if (key === 'scheme') { cells = it.choice.el.children; relabel(); }
      }
      function relabel() { if (cells) SCHEMES.forEach((v, i) => { cells[i].textContent = schemeLabel(v); }); }

      function saveRows() {
        if (!saves) {
          kit.row(list, { key: 'save.wait', label: t('loading.boot'), disabled: true });
          if (!asked) ask();
          return;
        }
        for (const r of saves.rows) {
          if (r.kind === 'choice') { kit.row(list, { key: r.key, label: r.label, end: (r.options.find((o) => o.value === r.value) || r.options[0]).label }); continue; }
          const cut = r.label.indexOf(': ');                       // '1번 칸: 최범준, 1시즌 …' → 이름과 내용
          goRow(r.key, cut > 0 ? r.label.slice(0, cut) : r.label, cut > 0 ? r.label.slice(cut + 2) : (r.note || ''), { value: r.value });
        }
      }
      /** 저장소가 늦다: 이 화면에 있는 동안 다시 본다 */
      function ask() {
        asked = true;
        openSaves(ui).then((x) => {
          asked = false;
          if (!kit.live) return;
          if (!x) { kit.after(500, () => { if (!saves && !asked) ask(); }); return; }
          saves = x;
          st.onSaves(x);
          if (groups[tabs.at][0] === 'save') fill(tabs.at, true);
        });
      }

      function fill(i, quiet, key) {
        const [id, keys] = groups[i];
        const mine = !kit.at || kit.at.g === list;
        list.clear();
        cells = null;
        specs = specsOf(ctx);
        hero.set(HEROES[id], null, quiet);
        if (id === 'save') saveRows(); else keys.forEach(row);
        const k = Math.max(0, list.items.findIndex((x) => x.key === key));
        if (mine) kit.focusOn(list.items[k], true); else list.mark(k, true);
      }

      const tabs = kit.tabs(bar, groups.map(([id]) => t(id === 'save' ? 'dream.save' : 'set.tab.' + id)), st.tab, (i, quiet) => { st.onTab(i); fill(i, quiet); });
      kit.enter(desc, 'fade');
      fill(st.tab, true, st.focusKey);
      // 손에 쥔 것이 바뀌면 조작 방식의 이름과 설명도 그것의 단추로 바뀐다
      const mo = new MutationObserver(() => { relabel(); describe(list.items[list.at]); });
      mo.observe(s, { attributes: true, attributeFilter: ['data-dev'] });
      kit.onClose(() => mo.disconnect());
    },
  });
}
