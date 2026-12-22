// src/ui/screens/help_body.js — 조작법 화면의 쪽 (FOOTBALL2 8.2 · 부록 B.5). 담당 ui (S5). screens/help.js 만 들여온다.
// 한 쪽 = 이름 · 단추(칩) · 한 줄 설명의 줄 일곱 · 여덟. 1280 x 720 과 844 x 390 에서 굴리지 않고 한 화면에 든다.
// 단추 이름은 core/input.js 의 배치에서 만든다 — 지금 방식은 쓰고 있는 배치(ctx.input.bindings), 다른 방식은 defaultBindings.
// 그 방식 · 장치에 없는 단추를 쓰는 줄은 빠진다 (WASD 이동식 패드의 로빙 전용 단추, 축구게임식 터치의 슬라이딩).

import { t, addText } from '../text.js';
import { defaultBindings } from '../../core/input.js';
import { keyCapName, PAD_GLYPHS } from '../keycaps.js';
import { HELP_TEXT } from '../../data/text_help.js';

addText(HELP_TEXT);

/** 쪽 이름 → 줄 이름들 (글은 data/text_help.js 의 help.r · help.n · help.d) */
export const PAGES = Object.freeze([
  ['attack', ['move', 'run', 'pass', 'lob', 'through', 'shoot', 'spin', 'shield']],
  ['defense', ['switch', 'hit', 'barge', 'slide', 'dodge', 'counter', 'air']],
  ['shots', ['drive', 'low', 'curl', 'chip', 'knuckle', 'aerial', 'overhead', 'diving']],
  ['special', ['spShot', 'spDribble', 'spDefense', 'spSave', 'clash', 'ult', 'ki']],
  ['switch', ['auto', 'view', 'pause', 'gauge', 'stamina', 'ring', 'radar']],
]);

const uniq = (list) => list.filter((n, i) => n && list.indexOf(n) === i);

/** 배치 → { 이름: [칩 글자…] }. 없는 단추는 빈 배열. 칩 둘 이상은 '어느 것이든' (궁극기의 패드 동시 누름만 '함께' — ULT_CHORD) */
export function capTable(scheme, device, bindings) {
  const fb = scheme === 'football';
  const b = bindings || defaultBindings(scheme);
  if (device === 'touch') {
    return {
      MOVE: [t('help.cap.stick')], RUN: [t('touch.run')], RUN1: [t('touch.run')], A: ['A'], B: ['B'], C: ['C'], S: ['S'], ULT: ['O'], LOB: ['A'], THR: ['A'],
      SW: [t('hud.switch')], HIT: [fb ? 'B' : 'A'], SLIDE: fb ? [] : ['B'], CURL: ['B'], CHIP: ['B'], VIEW: ['-'], PAUSE: ['-'],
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

/** 글자 속 {이름} 을 단추 칩으로. 없는 단추가 나오면 false */
function write(kit, box, text, caps, pad) {
  for (const part of text.split(/(\{\w+\})/)) {
    const m = /^\{(\w+)\}$/.exec(part);
    if (!m) { if (part.trim()) kit.el('span', 'ui-htxt', box, part.trim()); continue; }
    const names = caps[m[1]] || [];
    if (!names.length) return false;
    names.forEach((n, i) => {
      if (i && m[1] === 'ULT' && caps.CHORD) kit.el('span', 'ui-htxt', box, '+');
      kit.el('span', 'ui-cap' + (pad && /^[ABXY]$/.test(n) ? ' ui-cap-pad ui-cap-' + n.toLowerCase() : ''), box, n);
    });
  }
  return true;
}

/** 쪽 하나를 box 에 다시 그린다. view = { scheme, device, bindings } */
export function paintPage(kit, box, index, view) {
  box.textContent = '';
  const { scheme, device } = view;
  const caps = capTable(scheme, device, view.bindings);
  const pad = device === 'pad';
  for (const id of PAGES[index][1]) {
    const row = kit.el('div', 'ui-hrow', box);
    const base = id === 'auto' ? 'switch' : id;
    kit.el('span', 'ui-hname', row, pick('help.n.' + base, device, scheme));
    if (!write(kit, kit.el('span', 'ui-hkeys', row), pick('help.r.' + base, device, scheme), caps, pad)) { row.remove(); continue; }
    write(kit, kit.el('span', 'ui-hdesc', row), pick('help.d.' + id, device, scheme), caps, pad);
  }
}
