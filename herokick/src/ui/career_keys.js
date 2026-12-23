// src/ui/career_keys.js — 화면 글자판 (docs/CAREER_SPEC.md 14장의 ui-keys). 담당 ui.
// 패드와 손가락으로 이름을 적는다. 한글 두벌식(낱자를 모아 음절로)과 영문. 키보드가 있으면 쓰지 않는다: 이름 칸에 바로 적는다.
// compose 는 순수 함수라 노드에서 그대로 시험한다 (tools/career/flow_proof.mjs keys).

import { el } from './hud.js';
import { t } from './text.js';
import { cue, navKeys, hints } from './kitx.js';
import { charOk } from '../career/names.js';

const LEAD = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';
const VOW = 'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ';
const TAIL = ['', 'ㄱ', 'ㄲ', 'ㄳ', 'ㄴ', 'ㄵ', 'ㄶ', 'ㄷ', 'ㄹ', 'ㄺ', 'ㄻ', 'ㄼ', 'ㄽ', 'ㄾ', 'ㄿ', 'ㅀ', 'ㅁ', 'ㅂ', 'ㅄ', 'ㅅ', 'ㅆ', 'ㅇ', 'ㅈ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ'];
const JOIN = {
  ㅗㅏ: 'ㅘ', ㅗㅐ: 'ㅙ', ㅗㅣ: 'ㅚ', ㅜㅓ: 'ㅝ', ㅜㅔ: 'ㅞ', ㅜㅣ: 'ㅟ', ㅡㅣ: 'ㅢ', ㅏㅣ: 'ㅐ', ㅓㅣ: 'ㅔ', ㅑㅣ: 'ㅒ', ㅕㅣ: 'ㅖ',
  ㄱㅅ: 'ㄳ', ㄴㅈ: 'ㄵ', ㄴㅎ: 'ㄶ', ㄹㄱ: 'ㄺ', ㄹㅁ: 'ㄻ', ㄹㅂ: 'ㄼ', ㄹㅅ: 'ㄽ', ㄹㅌ: 'ㄾ', ㄹㅍ: 'ㄿ', ㄹㅎ: 'ㅀ', ㅂㅅ: 'ㅄ',
};
const SPLIT = Object.fromEntries(Object.entries(JOIN).map(([k, v]) => [v, [k[0], k[1]]]));
const syl = (l, v, tl) => String.fromCharCode(0xac00 + LEAD.indexOf(l) * 588 + VOW.indexOf(v) * 28 + TAIL.indexOf(tl));
const isV = (c) => VOW.includes(c);
const isC = (c) => LEAD.includes(c);

/** 낱자 목록 → 글자. 낱자가 아닌 것(빈칸 · 영문)은 그대로. fits(글자) = 쓸 수 있는 음절인가: 겹받침이 쓸 수 없는 글자(갌 …)를 만들면 붙이지 않고 다음 글자로 넘긴다 */
export function compose(list, fits = null) {
  let out = '';
  let l = '', v = '', tl = '';
  const flush = () => {
    if (l && v) out += syl(l, v, tl);
    else out += l + v;
    l = ''; v = ''; tl = '';
  };
  for (const c of list) {
    if (isV(c)) {
      if (tl) {                                    // 받침이 다음 글자의 첫소리로 넘어간다 (겹받침이면 뒤 것만)
        const two = SPLIT[tl];
        const next = two ? two[1] : tl;
        tl = two ? two[0] : '';
        flush();
        l = next; v = c;
      } else if (v && JOIN[v + c]) v = JOIN[v + c];
      else if (l && !v) v = c;
      else { flush(); v = c; }
    } else if (isC(c)) {
      if (!l && !v) l = c;
      else if (l && v && !tl && TAIL.includes(c)) tl = c;
      else if (tl && JOIN[tl + c] && (!fits || fits(syl(l, v, JOIN[tl + c])))) tl = JOIN[tl + c];
      else { flush(); l = c; }
    } else { flush(); out += c; }
  }
  flush();
  return out;
}

const KO = ['ㅂㅈㄷㄱㅅㅛㅕㅑㅐㅔ', 'ㅁㄴㅇㄹㅎㅗㅓㅏㅣ', 'ㅋㅌㅊㅍㅠㅜㅡ'];
const KO2 = { ㅂ: 'ㅃ', ㅈ: 'ㅉ', ㄷ: 'ㄸ', ㄱ: 'ㄲ', ㅅ: 'ㅆ', ㅐ: 'ㅒ', ㅔ: 'ㅖ' };
const EN = ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'];

/**
 * 글자판 화면 → Promise<적은 글 | null(취소)>. o = { value, title, max, latin(처음부터 영문), only: 'en'(대문자만) }
 */
export function keysScreen(ui, { value = '', title, max = 8, latin = false, only = null }) {
  let base = value;                                // 이미 있던 글. 지우기는 여기서부터 한 글자씩
  let jamo = [];
  let en = latin || only === 'en';
  let shift = false;
  const text = () => base + compose(jamo, charOk);
  return ui.screen({
    name: 'career_keys',
    cls: 'cr-scr cr-keys cr-soft-in',
    back: false,
    build(panel, kit) {
      const box = el('div', 'cr-plate cr-keys-box', panel);
      const head = el('div', 'cr-keys-head', box);
      el('span', 'cr-keys-title', head, title);
      const view = el('span', 'cr-keys-view', head);
      const pad = el('div', 'cr-keys-pad', box);
      const cells = [];
      const label = (c) => (en ? (only === 'en' || shift ? c : c.toLowerCase()) : shift && KO2[c] ? KO2[c] : c);
      const paint = () => { view.textContent = text(); for (const c of cells) c.node.textContent = label((en ? EN : KO)[c.r][c.i] || ''); for (const c of cells) c.node.classList.toggle('cr-key-none', !((en ? EN : KO)[c.r][c.i])); };
      const type = (c) => {
        const was = [...jamo];
        if (en || c === ' ') { base = text() + c; jamo = []; } else jamo.push(c);
        if ([...text().replace(/\s/g, '')].length > (max === 8 && en ? 12 : max)) { if (en || c === ' ') base = base.slice(0, -1); jamo = en || c === ' ' ? [] : was; cue(ui, 'bad'); return; }
        if (shift) shift = false;
        cue(ui, 'move');
        paint();
      };
      const erase = () => { if (jamo.length) jamo.pop(); else base = [...base].slice(0, -1).join(''); cue(ui, 'move'); paint(); };
      KO.forEach((rowKo, r) => {
        const row = el('div', 'cr-keys-row', pad);
        const n = Math.max(rowKo.length, EN[r].length);
        if (r === 2) fn(row, t('career.keys.shift'), 'cr-key-wide', () => { shift = !shift; paint(); }, 'shift');
        for (let i = 0; i < n; i++) {
          const b = el('button', 'cr-key', row);
          b.type = 'button';
          cells.push({ node: b, r, i });
          kit.item(b, { key: `k${r}.${i}`, main: r === 1 && i === 4, onActivate: () => { const c = (en ? EN : KO)[r][i]; if (c) type(label(c)); return undefined; } });
        }
        if (r === 2) fn(row, t('career.keys.erase'), 'cr-key-wide', erase, 'erase');
      });
      const last = el('div', 'cr-keys-row', pad);
      if (only !== 'en') fn(last, t('career.keys.lang'), 'cr-key-wide', () => { base = text(); jamo = []; en = !en; shift = false; paint(); }, 'lang');
      fn(last, t('career.keys.space'), 'cr-key-space', () => type(' '), 'space');
      const cancel = el('button', 'cr-key cr-key-wide', last, t('common.back'));
      cancel.type = 'button';
      kit.item(cancel, { key: 'cancel', value: false, sfx: 'ui_back' });
      const ok = el('button', 'cr-key cr-key-wide cr-key-ok', last, t('common.ok'));
      ok.type = 'button';
      kit.item(ok, { key: 'ok', onActivate: () => ({ text: text().trim() }) });
      function fn(row, lab, cls, act, key) {
        const b = el('button', 'cr-key ' + cls, row, lab);
        b.type = 'button';
        kit.item(b, { key, onActivate: () => { act(); return undefined; } });
      }
      navKeys(ui, kit, { alt: erase });
      hints(ui, kit, [['alt', t('career.keys.erase')]]);
      paint();
    },
  }).then((v) => (v && typeof v === 'object' ? v.text : null));
}
