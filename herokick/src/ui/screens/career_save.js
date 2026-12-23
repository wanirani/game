// src/ui/screens/career_save.js — 도전 모드의 저장 칸 돌보기 (docs/CAREER_SPEC.md 13.3 · 13.4, 14장 '저장 대화 상자'). 담당 ui.
//   slotMenu(ui, store, n)   한 칸: 코드로 내보내기 · 코드로 가져오기 · 칸 비우기 → 바뀌었으면 true
//   saveTab(ui)              설정의 '저장' 탭이 쓰는 줄 { rows, keys, open(value) } | null (저장소가 아직 열리지 않았으면 null)
//   takeIn(ui, store, n)     코드의 선수를 그 칸에 넣기 → 넣었으면 true
//   ask · codeScreen · briefLine   저장이 막혔을 때의 창도 같은 것을 쓴다 (../career.js)
// 코드는 풀기만 해서는 쓰지 않는다. 차 있는 칸에 넣을 때는 두 선수를 보여 주고 한 번 더 묻는다.

import { t, addText } from '../text.js';
import { TEXT_SCREENS } from '../../data/career/text_screens.js';
import { TEXT_CAREER } from '../../data/career/text_career.js';
import { gameStore } from '../../core/store_wire.js';
import { slotSummary } from '../../core/store_migrate.js';
import { loadSheets } from '../../core/sheets.js';
import { toast } from '../toast.js';
import { dialog, el } from '../stagekit.js';

const idOf = (n) => 'career.' + n;
let P = null;                                      // 유니폼과 구단은 칸을 열 때만 받는다: 설정도 이 파일을 연다
const parts = async () => (P ||= Object.assign({}, ...await Promise.all([import('./career_parts.js'), import('./career_slots.js'), import('../../data/career/leagues.js'), import('../rarefont.js')])));
const WAIT_MS = 700;                               // 설정은 저장소를 이만큼만 기다린다. 늦으면 탭 없이 뜬다

export const briefLine = (b) => (b ? t('career.save.brief', { name: b.name || '', season: b.season || 1, lv: b.lv || 1 }) : t('career.slot.empty'));

/** 고를 것 몇 개로 묻는 창 → 고른 값. 방금 닫은 화면이 아직 떠 있으면 그 위에서 묻는다. rows = [[값, 글의 열쇠, 처음 고른 칸]]. 뒤로는 back 값(없으면 뒤로가 없다) */
export function ask(ui, { title, body, rows, back = null }) {
  if (ui.cur) ui._close(null);
  const held = ui.bl.hold();
  return dialog(ui, {
    name: 'career_ask', title, body, held, back, at: Math.max(0, rows.findIndex((r) => r[2])),
    cells: rows.map(([value, key]) => ({ label: t(key), value, key: value })),
  }).then((v) => { if (held) ui.bl.release('cut'); return v; });
}

/** 저장 화면의 틀: 책상 위의 종이처럼 조용한 바탕 */
const desk = (kit, title, note, slot) => { kit.bg('desk', 'deep'); const b = kit.bar(title, { note }); b.querySelector('.k2-back').classList.add('cr-back'); if (P) P.tint(kit.root, slot && slot.club ? P.getClub(slot.club) : null); return b; };

/** 코드를 글 상자에 보인다: 복사하기 · 뒤로 */
export function codeScreen(ui, text, sum = null) {
  return ui.screen({
    k2: 'dense', name: 'career_code', cls: 'cr-codes', back: 'close', focusKey: 'copy',
    build(s, kit) {
      desk(kit, t('career.save.code'), '', sum);
      el('p', 'cr-code-note', s, t('career.save.code.note'));
      const box = kit.enter(el('textarea', 'cr-code k2-noswipe', s), 'left');
      box.readOnly = true; box.value = text; box.tabIndex = -1;
      box.setAttribute('aria-label', t('career.save.code'));
      box.addEventListener('focus', () => box.select());
      const act = kit.act(t('career.save.copy'), {
        key: 'copy',
        press: () => {
          const ok = () => { act.set({ label: t('career.look.copied') }); toast(ui, t('career.save.copied'), 'good'); };
          box.select();
          try { navigator.clipboard.writeText(text).then(ok, () => box.focus()); } catch { box.focus(); }     // 막힌 곳에서는 고른 채로 둔다
        },
      });
      act.el.classList.add('cr-btn-main');
    },
  });
}

const CODE_ERR = { empty: 'format', format: 'format', newer: 'newer', cut: 'cut', sum: 'cut', shape: 'cut' };

/** 코드를 붙여 넣는 창 → 도전 모드의 문서 | null */
function pasteScreen(ui, store) {
  return ui.screen({
    k2: 'dense', name: 'career_paste', cls: 'cr-codes', back: { doc: null }, focusKey: 'code',
    build(s, kit) {
      desk(kit, t('career.save.in'), '');
      el('p', 'cr-code-note', s, t('career.save.in.note'));
      const wrap = kit.enter(el('div', 'cr-code-wrap', s), 'left');
      const box = el('textarea', 'cr-code k2-noswipe', wrap);
      box.tabIndex = -1; box.spellcheck = false;
      box.setAttribute('aria-label', t('career.save.in'));
      kit.item(wrap, { key: 'code', press: () => { box.focus(); } });
      const note = el('p', 'cr-code-err', s);
      const take = async () => {
        const { migrate } = await import('../../career/state.js');          // 규칙 묶음은 쓸 때만 받는다: 설정도 이 파일을 연다
        const got = await store.importText(box.value);
        const m = got.ok && got.docId.startsWith('career.') ? migrate(got.doc) : null;
        if (!kit.alive()) return;
        if (m && m.ok) kit.close({ doc: m.doc });
        else { note.textContent = t('career.save.err.' + (got.ok ? (m ? 'cut' : 'format') : CODE_ERR[got.err] || 'cut')); kit.sfx('ui_error'); kit.refuse(wrap); }
      };
      const go = kit.act(t('career.save.in.go'), { key: 'go', press: () => { take(); } });
      go.el.classList.add('cr-btn-main');
      box.addEventListener('input', () => { note.textContent = ''; });
      box.addEventListener('keydown', (ev) => {                       // 글 상자에서 나오는 길
        if (ev.key !== 'Escape' && ev.key !== 'Tab') return;
        ev.preventDefault(); ev.stopPropagation();
        box.blur(); kit.focusOn(go);
      });
    },
  }).then((v) => (v ? v.doc : null));
}

const fail = (ui, err) => toast(ui, t('career.save.' + (['space', 'nolocal', 'newer'].includes(err) ? err : 'write')), 'bad');

/** 코드의 선수를 n번 칸에 넣는다 → 넣었으면 true */
export async function takeIn(ui, store, n) {
  const doc = await pasteScreen(ui, store);
  if (!doc) return false;
  const id = idOf(n);
  const mine = (await store.survey())[n].sum;
  if (mine) {
    const yes = await ui.confirm({
      title: t('career.save.in.over', { n }), body: `${t('career.save.in.now')}: ${briefLine(mine)} / ${t('career.save.in.new')}: ${briefLine(slotSummary(doc))}`,
      yes: t('career.save.in.swap'), no: t('career.slot.delete.no'),
    });
    if (!yes) return false;
  }
  let r = await store.read(id);                                       // 읽은 칸에만 쓸 수 있다
  if (!r.ok && (r.err === 'broken' || r.err === 'migrate')) { await store.remove(id); r = await store.read(id); }
  if (r.ok) r = await store.write(id, doc);
  if (!r.ok) { fail(ui, r.err); return false; }
  toast(ui, t('career.save.in.done', { name: doc.me.name, n }), 'good');
  return true;
}

/** 한 칸의 관리 화면: 왼쪽에 그 선수, 오른쪽에 할 일 → 'out' | 'in' | 'clear' | 'back' */
function careScreen(ui, n, x, err, no) {
  return ui.screen({
    k2: 'dense', name: 'career_ask', cls: 'cr-care', back: 'back', focusKey: x ? 'out' : 'in', onAlt: (kit) => kit.close('back', 'back'),
    build(s, kit) {
      desk(kit, t('career.slot.more'), t('career.save.slot', { n }), x);
      const L = kit.enter(el('div', 'cr-care-me', s), 'left');
      const club = x && P.getClub(x.club);
      if (x) P.shirtOf(kit, L, { club, name: x.name, no: no ?? '', w: kit.phone ? 150 : 200 });
      else el('i', err ? 'cr-slot-shut' : 'cr-plus', L);
      const tx = el('div', 'cr-care-tx', L);
      el('b', 'k2-cut', tx, x ? x.name : t(err ? 'career.slot.bad' : 'career.slot.empty'));
      if (x) { P.rareFont(ui.ctx, x.name); for (const y of [club ? P.clubName(club) : '', P.slotLine(x), P.playTime(x.playMin)]) el('span', null, tx, y); } else if (err) el('span', null, tx, t('career.slot.bad.d'));
      const list = kit.list('cr-care-list', { go: true });
      const row = (key, label, note) => { const it = kit.row(list, { key, label: t(label), value: key }); if (note) el('span', 'k2-sm cr-care-note', it.el, t(note)); };
      if (x) row('out', 'career.save.code', 'career.look.out.d');
      row('in', 'career.save.in', x ? 'career.look.over.d' : 'career.look.in.d');
      if (x || err) row('clear', 'career.save.clear', 'career.look.clear.d');
      list.choose(0, true);
    },
  });
}

export async function slotMenu(ui, store, n) {
  const id = idOf(n);
  await parts();
  for (;;) {
    const { sum: x, err, doc } = (await store.survey())[n];
    const v = await careScreen(ui, n, x, err, doc && doc.me ? doc.me.no : null);
    if (v === 'out') {
      const r = await store.read(id);
      const code = store.exportText(id);
      if (code) await codeScreen(ui, code, x); else fail(ui, r.err);
    } else if (v === 'in') {
      if (await takeIn(ui, store, n)) return true;
    } else if (v === 'clear') {
      const yes = await ui.confirm({ title: t('career.slot.delete'), body: x ? t('career.slot.delete.body', { name: x.name }) : t('career.save.clear.body'), yes: t('career.slot.delete.yes'), no: t('career.slot.delete.no') });
      if (!yes) continue;
      let r = await store.read(id);
      r = await store.remove(id);
      if (r.ok) return true;
      fail(ui, r.err);
    } else return false;
  }
}

/** 설정의 '저장' 탭. 줄은 설정이 그리고, 고른 값은 open 이 받는다 */
export async function saveTab(ui) {
  addText(TEXT_CAREER);
  addText(TEXT_SCREENS);
  const box = await Promise.race([gameStore(ui.ctx), new Promise((done) => { setTimeout(done, WAIT_MS, null); })]);
  if (!box) return null;
  await loadSheets('career');
  const { store } = box;
  const seen = await Promise.race([store.survey(), new Promise((done) => { setTimeout(done, WAIT_MS, null); })]);
  const slots = seen ? { 1: seen[1].sum, 2: seen[2].sum, 3: seen[3].sum } : store.slots();
  const at = { kind: 'choice', key: 'saveAt', label: t('career.save.at'), value: 1, options: [{ value: 1, label: t('career.save.at.' + store.backend) }], onChange: () => {} };
  const rows = [at, ...[1, 2, 3].map((n) => ({ kind: 'button', key: 'save.' + n, cls: 'cr-set-slot', label: `${t('career.save.slot', { n })}: ${briefLine(slots[n])}`, value: 'save.' + n }))];
  return {
    rows,
    keys: rows.map((r) => r.key),
    /** 이 탭의 값이면 그 칸을 열고 true */
    async open(v) {
      if (typeof v !== 'string' || !v.startsWith('save.')) return false;
      await slotMenu(ui, store, Number(v.slice(5)));
      return true;
    },
  };
}
