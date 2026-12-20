// src/ui/screens/help.js — 조작법 (ARCHITECTURE 1.10 · BRIEF 4장, FOOTBALL2 8.2 · 부록 B.5). 담당 ui (S5).
// 메뉴 · 설정에서는 화면 하나, 일시정지에서는 경기 위에 덮개로 뜬다(params.overlay). → 'back'
// 단추 표는 조작 방식(축구게임식 · WASD 이동식)마다 core/input.js 의 defaultBindings 에서 만든다 — 키보드 · 엑스박스 패드 · 터치 세 열.
// 처음에는 지금 방식을 보이고 '보기' 줄로 다른 방식의 표를 볼 수 있다(설정은 바꾸지 않는다). 그 아래 슛 종류 · 기술 · 안내 글,
// '처음 안내 다시 보기' (설정 tips 를 비워 다음 경기에 첫 경기 안내를 다시 띄운다 — ui/hudhelp.js).

import { t, tk, keyDevice, keyNamesOf } from '../text.js';
import { defaultBindings, keyCapName, PAD_GLYPHS, SCHEMES } from '../../core/input.js';

/** [글자 열쇠(방식별이면 { football, classic }), 논리 행동(배치에서 이름을 읽는다), 터치 글자 또는 { key }] */
const ROWS = Object.freeze([
  ['help.move', 'move', { key: 'help.key.touch.move' }],
  ['help.sprint', 'sprint', { key: 'help.key.touch.run' }],
  [{ football: 'help.f.a', classic: 'help.a' }, 'a', 'A'],
  [{ football: 'help.f.lob', classic: 'help.lob' }, 'lob', { key: 'help.key.touch.lob' }],
  ['help.through', 'through', { key: 'help.key.touch.through' }],
  [{ football: 'help.f.b', classic: 'help.b' }, 'b', 'B'],
  ['help.c', 'c', 'C'],
  ['help.s', 's', 'S'],
  ['help.ult', 'ult', { key: 'help.key.touch.ult' }],
  [{ football: 'help.f.switch', classic: 'help.switch' }, 'switch', { key: 'help.key.touch.switch' }],
  ['help.view', 'view', ''],
  ['help.pause', 'pause', { key: 'help.key.touch.pause' }],
]);

/** 예전 이름 (다른 화면 · 시험이 읽을 수 있게): WASD 이동식의 [글자, 키보드, 패드, 터치] */
export const HELP_ROWS = Object.freeze(ROWS.map(([k, act, touch]) => [typeof k === 'string' ? k : k.classic, kbName('classic', act), padName('classic', act), touch]));

const SHOT_KEYS = ['help.shot.drive', 'help.shot.low', 'help.shot.curl', 'help.shot.chip', 'help.shot.knuckle', 'help.shot.aerial', 'help.shot.overhead', 'help.shot.diving'];

/** 그 방식의 키보드 이름: 첫 두 키 (방향키는 '방향키') */
function kbName(scheme, act) {
  const keys = defaultBindings(scheme).keys;
  if (act === 'move') return scheme === 'football' ? t('help.key.arrows') : t('help.key.move');
  if (act === 'switch' && scheme === 'football') return [keyCapName(keys.a[0]), keyCapName(keys.mod2[0])].join(' / ');
  const codes = keys[act] || [];
  const names = [];
  for (const c of codes) { const n = keyCapName(c); if (n && !names.includes(n)) names.push(n); if (names.length >= 2) break; }
  return names.join(' / ') || '-';
}

/** 그 방식의 엑스박스 패드 이름 */
function padName(scheme, act) {
  const pad = defaultBindings(scheme).pad;
  if (act === 'move') return t('help.key.pad.move');
  if (act === 'ult' && Array.isArray(pad.ultChord)) return pad.ultChord.map((i) => PAD_GLYPHS[i]).join(' + ');
  if (act === 'switch' && scheme === 'football') return [PAD_GLYPHS[pad.a], PAD_GLYPHS[pad.mod2]].join(' / ');
  const idx = pad[act];
  return Number.isInteger(idx) && PAD_GLYPHS[idx] ? PAD_GLYPHS[idx] : '-';
}

const touchName = (v) => (typeof v === 'string' ? v || '-' : t(v.key));
const rowKey = (k, scheme) => (typeof k === 'string' ? k : k[scheme]);

export default function help(ui, params = {}) {
  const ctx = ui.ctx;
  const device = keyDevice(ctx);
  let scheme = ctx.input && SCHEMES.includes(ctx.input.scheme) ? ctx.input.scheme : 'football';
  let body = null;
  let kitRef = null;
  let status = null;

  /** 표 · 슛 종류 · 기술 · 안내 글을 다시 그린다 (보기 방식이 바뀔 때) */
  function paint() {
    if (!body || !kitRef) return;
    const kit = kitRef;
    body.textContent = '';
    const tb = kit.el('div', 'ui-table', body);
    const head = kit.el('div', 'ui-trow ui-thead', tb);
    kit.el('span', 'ui-tcell ui-tcell-wide', head, t('help.scheme', { name: t('set.scheme.' + scheme) }));
    kit.el('span', 'ui-tcell', head, t('help.keyboard'));
    kit.el('span', 'ui-tcell', head, t('help.pad'));
    kit.el('span', 'ui-tcell', head, t('help.touch'));
    for (const [k, act, touch] of ROWS) {
      const r = kit.el('div', 'ui-trow', tb);
      kit.el('span', 'ui-tcell ui-tcell-wide', r, t(rowKey(k, scheme)));
      kit.el('span', 'ui-tcell ui-key', r, kbName(scheme, act));
      kit.el('span', 'ui-tcell ui-key', r, padName(scheme, act));
      kit.el('span', 'ui-tcell ui-key', r, touchName(touch));
    }
    // 슛 종류 · 기술: 단추 이름은 지금 장치 + 보고 있는 방식 (터치면 화면 단추와 밀기)
    const names = keyNamesOf(scheme, device);
    const fill = (key) => t(key, names);
    const cols = kit.el('div', 'ui-cols', body);
    const shots = kit.el('div', 'ui-table', cols);
    kit.el('div', 'ui-trow ui-thead', shots, t('help.shots'));
    for (const key of SHOT_KEYS) {
      const touchKey = device === 'touch' && (key === 'help.shot.curl' || key === 'help.shot.chip') ? key + '.touch' : key;
      kit.el('div', 'ui-trow', shots, fill(touchKey));
    }
    const skills = kit.el('div', 'ui-table', cols);
    kit.el('div', 'ui-trow ui-thead', skills, t('help.skills'));
    const fb = scheme === 'football';
    for (const key of [fb ? 'help.barge.football' : 'help.barge', fb ? 'help.slide.football' : 'help.slide', 'help.shield', 'help.sprintTip', fb ? 'help.def' : 'help.switchTip']) {
      kit.el('div', 'ui-trow', skills, fill(key));
    }
    kit.el('div', 'ui-tip', body, device === 'touch' ? tk('help.tip', 'touch') : fill(fb ? 'help.tip.football' : 'help.tip'));
  }

  return ui.screen({
    name: 'help',
    cls: 'ui-help' + (params.overlay ? ' ui-pause' : ''),
    title: t('help.title'),
    silent: !!params.silent,
    overlay: !!params.overlay,
    back: 'back',
    build: (panel, kit) => {
      kitRef = kit;
      body = kit.el('div', 'ui-help-body', panel);
      paint();
      status = kit.el('div', 'ui-tip', panel, '');
    },
    rows: [
      {
        kind: 'choice', key: 'scheme', label: t('help.viewScheme'), value: scheme,
        options: SCHEMES.map((v) => ({ value: v, label: t('set.scheme.' + v) })),
        onChange: (v) => { scheme = v; paint(); },
      },
      {
        kind: 'button', key: 'tips', label: t('help.tips'), value: 'tips',
        onActivate: () => {
          if (ctx.save) { ctx.save.setSetting('tips.intro', false); ctx.save.setSetting('tips.gauge', false); }
          if (status) status.textContent = t('help.tips.done');
          return undefined;
        },
      },
      { kind: 'button', label: t(params.overlay ? 'help.close' : 'common.back'), value: 'back', main: true, sfx: 'ui_back' },
    ],
  });
}
