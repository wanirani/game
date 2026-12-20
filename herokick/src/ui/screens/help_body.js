// src/ui/screens/help_body.js — 조작법 화면의 몸통 (FOOTBALL2 8.2 · 부록 B.5). 담당 ui (S5).
// screens/help.js 가 화면을 열 때 import() 로 받는다 — 타이틀까지의 길에는 없다(17.4절 1.2 MB 예산).
// 단추 표는 조작 방식(축구게임식 · WASD 이동식)마다 core/input.js 의 defaultBindings 에서 만든다 — 키보드 · 엑스박스 패드 · 터치 세 열.
// 그 아래 슛 종류 · 기술 두 칸, 안내 글.

import { t, tk, keyNamesOf, addText } from '../text.js';
import { defaultBindings } from '../../core/input.js';
import { keyCapName, PAD_GLYPHS } from '../keycaps.js';
import { HELP_TEXT } from '../../data/text_help.js';

addText(HELP_TEXT);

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

const SHOT_KEYS = ['help.shot.drive', 'help.shot.low', 'help.shot.curl', 'help.shot.chip', 'help.shot.knuckle', 'help.shot.aerial', 'help.shot.overhead', 'help.shot.diving'];

/** 그 방식의 키보드 이름: 첫 두 키 (방향키는 '방향키') */
export function kbName(scheme, act) {
  const keys = defaultBindings(scheme).keys;
  if (act === 'move') return scheme === 'football' ? t('help.key.arrows') : t('help.key.move');
  if (act === 'switch' && scheme === 'football') return [keyCapName(keys.a[0]), keyCapName(keys.mod2[0])].join(' / ');
  const codes = keys[act] || [];
  const names = [];
  for (const c of codes) { const n = keyCapName(c); if (n && !names.includes(n)) names.push(n); if (names.length >= 2) break; }
  return names.join(' / ') || '-';
}

/** 그 방식의 엑스박스 패드 이름 */
export function padName(scheme, act) {
  const pad = defaultBindings(scheme).pad;
  if (act === 'move') return t('help.key.pad.move');
  if (act === 'ult' && Array.isArray(pad.ultChord)) return pad.ultChord.map((i) => PAD_GLYPHS[i]).join(' + ');
  if (act === 'switch' && scheme === 'football') return [PAD_GLYPHS[pad.a], PAD_GLYPHS[pad.mod2]].join(' / ');
  const idx = pad[act];
  return Number.isInteger(idx) && PAD_GLYPHS[idx] ? PAD_GLYPHS[idx] : '-';
}

const touchName = (v) => (typeof v === 'string' ? v || '-' : t(v.key));
const rowKey = (k, scheme) => (typeof k === 'string' ? k : k[scheme]);

/** 표 · 슛 종류 · 기술 · 안내 글을 body 에 다시 그린다 (scheme: 보고 있는 방식, device: 'kb' | 'pad' | 'touch') */
export function paintHelp(kit, body, scheme, device) {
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
