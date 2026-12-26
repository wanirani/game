// src/ui/career_keys.js — 화면 글자판 (docs/CAREER_SPEC.md 14장의 ui-keys). 담당 ui.
//# allFunctionsCalledOnLoad
// 패드와 손가락으로 이름을 적는다. 한글 두벌식(낱자를 모아 음절로)과 영문. 키보드가 있으면 쓰지 않는다: 이름 칸에 바로 적는다.
// compose 는 순수 함수라 노드에서 그대로 시험한다 (tools/career/flow_proof.mjs keys).

import { t } from './text.js';
import { el, cue, tint, shirtOf } from './screens/career_parts.js';
import { rareFont } from './rarefont.js';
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
 * 글자판 화면 → Promise<적은 글 | null(취소)>. o = { value, title, note, max, latin(처음부터 영문), only: 'en'(대문자만), club(그 팀의 옷에 적힌다), no }
 */
export function keysScreen(ui, { value = '', title, note = '', max = 8, latin = false, only = null, club = null, no = '' }) {
  let base = value;                                // 이미 있던 글. 지우기는 여기서부터 한 글자씩
  let jamo = [], en = latin || only === 'en', shift = false, erase = () => {};
  const text = () => base + compose(jamo, charOk);
  return ui.screen({
    k2: 'dense', name: 'career_keys', cls: 'cr-keys', back: false, focusKey: 'k1.4',
    onAlt: () => erase(),
    build(s, kit) {
      kit.bg('locker').classList.add('cr-room');
      tint(s, club);
      kit.bar(title, { note }).querySelector('.k2-back').classList.add('cr-back');
      const f = el('div', 'cr-keys-field', s), view = el('b', 'k2-cut cr-keys-view', f);
      el('i', null, f);
      const sh = shirtOf(kit, el('div', 'cr-keys-shirt', s), { club, name: value, no, w: kit.phone ? 104 : 178 });
      const pad = el('div', 'cr-keys-pad', s), g = kit.group(pad, { axis: 'free' }), cells = [];
      const label = (c) => (en ? (only === 'en' || shift ? c : c.toLowerCase()) : shift && KO2[c] ? KO2[c] : c);
      const paint = () => {
        const v = text();
        view.textContent = v;
        sh.set({ name: v });
        rareFont(ui.ctx, v);
        for (const c of cells) { const k = (en ? EN : KO)[c.r][c.i]; c.it.el.textContent = k ? label(k) : ''; c.it.el.classList.toggle('cr-key-none', !k); c.it.hidden = !k; }
        up.el.classList.toggle('cr-key-on', shift);
        up.el.textContent = t(en ? 'career.keys.case' : 'career.keys.shift');
        up.hidden = only === 'en';                         // 대문자만 적는 칸에는 바꿀 것이 없다
        up.el.classList.toggle('cr-key-none', up.hidden);
      };
      const full = () => { cue(kit, 'bad'); kit.refuse(f); };
      const type = (c) => {
        const was = [...jamo];
        if (en || c === ' ') { base = text() + c; jamo = []; } else jamo.push(c);
        if ([...text().replace(/\s/g, '')].length > (max === 8 && en ? 12 : max)) { if (en || c === ' ') base = base.slice(0, -1); jamo = en || c === ' ' ? [] : was; full(); return; }
        if (shift) shift = false;
        paint();
      };
      erase = () => { if (jamo.length) jamo.pop(); else base = [...base].slice(0, -1).join(''); cue(kit, 'move'); paint(); };
      /** 글쇠 하나. 손가락은 닿는 순간 적힌다(두 엄지로 빠르게 쳐도 빠지지 않게), 패드 · 자판은 결정으로 */
      const key = (row, lab, cls, act, k) => {
        const b = el('button', 'cr-key ' + cls, row, lab);
        const it = kit.item(b, { group: g, key: k, press: () => { act(); }, sfx: '', manual: true });
        b.tabIndex = -1;
        b.addEventListener('pointerdown', (ev) => { if (ev.button > 0 || !kit.alive()) return; kit.focusOn(it, true); b.classList.add('cr-key-dn'); act(); });
        for (const e of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(e, () => b.classList.remove('cr-key-dn'));
        return it;
      };
      let up = null;
      KO.forEach((ko, r) => {
        const row = el('div', 'cr-keys-row', pad);
        if (r === 2) up = key(row, t('career.keys.shift'), 'cr-key-wide', () => { shift = !shift; cue(kit, 'tab'); paint(); }, 'shift');
        for (let i = 0; i < Math.max(ko.length, EN[r].length); i++) cells.push({ r, i, it: key(row, '', '', () => { const c = (en ? EN : KO)[r][i]; if (c) { cue(kit, 'move'); type(label(c)); } }, `k${r}.${i}`) });
        if (r === 2) key(row, t('career.keys.erase'), 'cr-key-wide', () => erase(), 'erase');
      });
      const last = el('div', 'cr-keys-row cr-keys-last', pad);
      if (only !== 'en') key(last, t('career.keys.lang'), 'cr-key-lang', () => { base = text(); jamo = []; en = !en; shift = false; cue(kit, 'tab'); paint(); }, 'lang');
      key(last, t('career.keys.space'), 'cr-key-space', () => { cue(kit, 'move'); type(' '); }, 'space');
      kit.act(t('common.ok'), { key: 'ok', press: () => ({ text: text().trim() }) }).el.classList.add('cr-btn-main', 'cr-key-ok');
      paint();
    },
  }).then((v) => (v && typeof v === 'object' ? v.text : null));
}
