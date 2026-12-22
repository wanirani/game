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
import { careerSheet, toast } from '../kitx.js';

const idOf = (n) => 'career.' + n;
const WAIT_MS = 700;                               // 설정은 저장소를 이만큼만 기다린다. 늦으면 탭 없이 뜬다

export const briefLine = (b) => (b ? t('career.save.brief', { name: b.name || '', season: b.season || 1, lv: b.lv || 1 }) : t('career.slot.empty'));

/** 단추 몇 개로 묻는 창 → 고른 값. 뒤로는 back 값(없으면 뒤로가 없다) */
export function ask(ui, { title, body, rows, back = null }) {
  return ui.screen({
    name: 'career_ask', cls: 'ui-confirm cr-ask', title, sub: body, back,
    rows: rows.map(([value, key, main, danger], i) => ({ kind: 'button', key: value, label: t(key), value, main: !!main || (i === 0 && !rows.some((r) => r[2])), cls: danger ? 'ui-btn-danger' : '' })),
  });
}

/** 코드를 글 상자에 보인다: 복사하기 · 닫기 */
export function codeScreen(ui, text) {
  return ui.screen({
    name: 'career_code', cls: 'ui-confirm cr-ask', title: t('career.save.code'), sub: t('career.save.code.note'), back: 'close',
    build(panel, kit) {
      const box = kit.el('textarea', 'cr-code', panel);
      box.readOnly = true; box.value = text; box.tabIndex = -1;
      box.setAttribute('aria-label', t('career.save.code'));
      box.addEventListener('focus', () => box.select());
      const row = kit.el('div', 'ui-btnrow ui-btnrow-center', panel);
      kit.row(row, {
        kind: 'button', key: 'copy', main: true, label: t('career.save.copy'),
        onActivate: () => {
          const ok = () => toast(ui, t('career.save.copied'), 'good');
          box.select();
          try { navigator.clipboard.writeText(text).then(ok, () => box.focus()); } catch { box.focus(); }     // 막힌 곳에서는 고른 채로 둔다
          return undefined;
        },
      });
      kit.row(row, { kind: 'button', key: 'close', label: t('common.back'), value: 'close', sfx: 'ui_back' });
    },
  });
}

const CODE_ERR = { empty: 'format', format: 'format', newer: 'newer', cut: 'cut', sum: 'cut', shape: 'cut' };

/** 코드를 붙여 넣는 창 → 도전 모드의 문서 | null */
function pasteScreen(ui, store) {
  return ui.screen({
    name: 'career_paste', cls: 'ui-confirm cr-ask', title: t('career.save.in'), sub: t('career.save.in.note'), back: { doc: null }, focusKey: 'code',
    build(panel, kit) {
      const wrap = kit.el('div', 'cr-code-wrap', panel);
      const box = kit.el('textarea', 'cr-code', wrap);
      box.tabIndex = -1; box.spellcheck = false;
      box.setAttribute('aria-label', t('career.save.in'));
      kit.item(wrap, { key: 'code', onActivate: () => { box.focus(); } });
      const note = kit.el('div', 'cr-code-err', panel);
      const row = kit.el('div', 'ui-btnrow ui-btnrow-center', panel);
      const take = async () => {
        const { migrate } = await import('../../career/state.js');          // 규칙 묶음은 쓸 때만 받는다: 설정도 이 파일을 연다
        const got = await store.importText(box.value);
        const m = got.ok && got.docId.startsWith('career.') ? migrate(got.doc) : null;
        if (!kit.alive()) return;
        if (m && m.ok) kit.close({ doc: m.doc });
        else { note.textContent = t('career.save.err.' + (got.ok ? (m ? 'cut' : 'format') : CODE_ERR[got.err] || 'cut')); kit.sfx('ui_error'); }
      };
      const go = kit.row(row, { kind: 'button', key: 'go', main: true, label: t('career.save.in.go'), onActivate: () => { take(); } });
      kit.row(row, { kind: 'button', key: 'close', label: t('common.back'), value: { doc: null }, sfx: 'ui_back' });
      box.addEventListener('input', () => { note.textContent = ''; });
      box.addEventListener('keydown', (ev) => {                       // 글 상자에서 나오는 길
        if (ev.key !== 'Escape' && ev.key !== 'Tab') return;
        ev.preventDefault(); ev.stopPropagation();
        box.blur(); kit.focus(go);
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

export async function slotMenu(ui, store, n) {
  const id = idOf(n);
  for (;;) {
    const { sum: x, err } = (await store.survey())[n];
    const rows = [['in', 'career.save.in']];
    if (x) { rows.unshift(['out', 'career.save.code', true]); rows.push(['clear', 'career.save.clear', false, true]); } else if (err) rows.push(['clear', 'career.save.clear', false, true]);
    rows.push(['back', 'common.back']);
    const v = await ask(ui, { title: t('career.save.slot', { n }), body: x || !err ? briefLine(x) : t('career.slot.bad'), rows, back: 'back' });
    if (v === 'out') {
      const r = await store.read(id);
      const code = store.exportText(id);
      if (code) await codeScreen(ui, code); else fail(ui, r.err);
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
  await careerSheet();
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
