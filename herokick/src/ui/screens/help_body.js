// src/ui/screens/help_body.js — 조작법 화면의 쪽 (FOOTBALL2 8.2 · 부록 B.5). 담당 ui (S5). screens/help.js 만 들여온다.
//# allFunctionsCalledOnLoad
// 한 쪽 = 이름 · 단추 · 한 줄 설명의 줄 일곱 · 여덟. 어느 크기에서나 굴리지 않고 한 화면에 든다 (자리는 css/modes.css 의 k2-help-).
// 단추 이름은 core/input.js 의 배치에서 만든다 — 지금 방식은 쓰고 있는 배치(ctx.input.bindings), 다른 방식은 defaultBindings.
// 그 방식 · 장치에 없는 단추를 쓰는 줄은 빠진다 (WASD 이동식 패드의 로빙 전용 단추).

import { t, addText } from '../text.js';
import { defaultBindings } from '../../core/input.js';
import { keyCapName, PAD_GLYPHS } from '../keycaps.js';
import { el } from '../hud.js';
import { HELP_TEXT } from '../../data/text_help.js';
import { HUD_TEXT } from '../../data/text_hud.js';

addText(HELP_TEXT);
addText(HUD_TEXT);        // 화면 단추의 이름 (hint.*)

/** 쪽 이름 → 줄 이름들 (글은 data/text_help.js 의 help.r · help.n · help.d) */
export const PAGES = Object.freeze([
  ['attack', ['move', 'run', 'pass', 'lob', 'through', 'shoot', 'spin', 'shield']],
  ['defense', ['switch', 'hit', 'barge', 'slide', 'dodge', 'counter', 'air']],
  ['shots', ['drive', 'low', 'curl', 'chip', 'knuckle', 'aerial', 'overhead', 'diving']],
  ['special', ['spShot', 'spDribble', 'spDefense', 'spSave', 'clash', 'ult', 'ki']],
  ['switch', ['auto', 'view', 'pause', 'gauge', 'stamina', 'ring', 'radar']],
]);

const uniq = (list) => list.filter((n, i) => n && list.indexOf(n) === i);

/** 배치 → { 이름: [단추 글자…] }. 없는 단추는 빈 배열. 둘 이상은 '어느 것이든' (궁극기의 패드 동시 누름만 '함께' — ULT_CHORD) */
export function capTable(scheme, device, bindings) {
  const fb = scheme === 'football';
  const b = bindings || defaultBindings(scheme);
  if (device === 'touch') {
    // 화면 단추에는 글자(A · B)가 없고 지금 하는 일의 이름만 있다 (ui/touch.js). 수비 때는 패스 · 슛 자리의 이름이 바뀐다
    const pass = [t('hint.pass')], shot = [t('hint.shoot')];
    return {
      MOVE: [t('help.cap.stick')], RUN: [t('touch.run')], RUN1: [t('touch.run')], A: pass, B: shot, C: [t('hint.dodge')], S: [t('hint.special')], ULT: [t('hud.ult')], LOB: pass, THR: pass,
      SW: [t('hud.switch')], HIT: [t('hint.strike')], SLIDE: [t(fb ? 'hint.slide' : 'hint.tackle')], CURL: shot, CHIP: shot, MASH: [t('hint.mash')], SPIN: [t('hint.spin')], VIEW: ['-'], PAUSE: ['-'],
    };
  }
  const pad = device === 'pad';
  const of = (act, n = 2) => {
    if (pad) { const g = PAD_GLYPHS[b.pad[act]]; return g ? [g] : []; }
    return uniq((b.keys[act] || []).map(keyCapName)).slice(0, n);
  };
  const one = (act) => of(act, 1);
  const chord = pad && Array.isArray(b.pad.ultChord) ? b.pad.ultChord.map((i) => PAD_GLYPHS[i]) : null;
  return {
    MOVE: pad ? [t('help.cap.stick')] : fb ? [t('help.cap.arrows')] : [t('help.cap.wasd'), t('help.cap.arrows')],
    RUN: of('sprint'), RUN1: one('sprint'), A: one('a'), B: one('b'), C: one('c'), S: one('s'),
    ULT: chord || one('ult'), CHORD: !!chord,
    LOB: one('lob'), THR: one('through'), VIEW: one('view'), PAUSE: one('pause'),
    SW: fb ? uniq([...one('a'), ...one('mod2')]) : of('switch'),
    HIT: fb ? one('b') : one('a'), SLIDE: fb ? one('lob') : one('b'),
    CURL: fb && !pad ? uniq([...one('c'), ...one('mod1')]) : one('c'),
    CHIP: fb ? uniq([...one('a'), ...one('mod2')]) : one('a'),
  };
}

/** 열쇠.<장치>.<방식> → .<장치> → .<방식> → 열쇠 가운데 처음 있는 글 */
function pick(key, device, scheme) {
  for (const k of [`${key}.${device}.${scheme}`, `${key}.${device}`, `${key}.${scheme}`, key]) { const s = t(k); if (s !== k) return s; }
  return '';
}

/** 글자 속 {이름} 을 단추 그림(k2-key)으로. 없는 단추가 나오면 false. 뒤의 조사는 단추에 붙는다 */
export function writeCaps(box, text, caps) {
  for (const part of text.split(/(\{\w+\})/)) {
    const m = /^\{(\w+)\}$/.exec(part);
    if (!m) { if (part) box.append(part); continue; }
    const names = caps[m[1]] || [];
    if (!names.length) return false;
    names.forEach((n, i) => {
      if (i && m[1] === 'ULT' && caps.CHORD) el('span', 'k2-help-plus', box, '+');
      el('span', 'k2-key', box, n);
    });
  }
  return true;
}

/** 쪽 하나를 box 에 다시 그린다. view = { scheme, device, bindings } → 줄 요소들 */
export function paintPage(box, index, view) {
  box.textContent = '';
  const { scheme, device } = view;
  const caps = capTable(scheme, device, view.bindings);
  const rows = [];
  for (const id of PAGES[index][1]) {
    const row = el('div', 'k2-help-row', box);
    const base = id === 'auto' ? 'switch' : id;
    el('b', null, row, pick('help.n.' + base, device, scheme));
    if (!writeCaps(el('span', 'k2-help-keys', row), pick('help.r.' + base, device, scheme), caps)) { row.remove(); continue; }
    writeCaps(el('span', 'k2-help-desc', row), pick('help.d.' + id, device, scheme), caps);
    rows.push(row);
  }
  return rows;
}
