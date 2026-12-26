// src/ui/screens/career_save.js — 도전 모드의 저장 칸 돌보기 (docs/CAREER_SPEC.md 13.3 · 13.4 · 13.8, 14장 '저장 대화 상자'). 담당 ui.
//# allFunctionsCalledOnLoad
//   slotMenu(ui, box, n)     한 칸: 저장하기 · 불러오기 · 불러오기 전으로 되돌리기 · 칸 비우기 → 바뀌었으면 true
//   saveTab(ui)              설정의 '저장' 탭이 쓰는 줄 { rows, keys, open(value) } | null (저장소가 아직 열리지 않았으면 null)
//   loaded.slot              방금 불러온 선수의 칸: 도전 모드를 열면 그 칸에 선다 (../career.js 가 읽고 비운다)
// 저장하기와 불러오기의 화면은 career_file.js 에 있다.

import { t, addText } from '../text.js';
import { TEXT_SCREENS } from '../../data/career/text_screens.js';
import { TEXT_CAREER, TEXT_LOOK } from '../../data/career/text_career.js';
import { gameStore } from '../../core/store_wire.js';
import { slotSummary } from '../../core/store_migrate.js';
import { loadSheets } from '../../core/sheets.js';
import { toast } from '../toast.js';
import { el } from '../stagekit.js';
import { parts, desk, person, briefLine, whenText, keepFile, loadFile, askHost } from './career_file.js';

export { ask, briefLine, keepFile, loadFile, whenText } from './career_file.js';

const idOf = (n) => 'career.' + n;
let P = null;                                      // 구단과 유니폼의 말 (parts())
const WAIT_MS = 700;                               // 설정은 저장소를 이만큼만 기다린다. 늦으면 탭 없이 뜬다
const soon = (p, ms = WAIT_MS) => Promise.race([p, new Promise((done) => { setTimeout(done, ms, null); })]);

export const loaded = { slot: 0 };

const fail = (ui, err, n) => toast(ui, err === 'conflict' || err === 'choose' ? t('career.care.' + err, { n }) : t('career.save.' + (['space', 'nolocal', 'newer'].includes(err) ? err : 'write')), 'bad');

/** 무엇이 무엇으로 바뀌는가. 같은 선수의 두 기록이면 시즌과 라운드로, 그것도 같으면 저장한 때로 가린다 */
function undoText(now, old) {
  const a = now ? P.slotLine(now) : '', b = P.slotLine(old);
  const say = !now ? t('career.undo.bad', { old: old.name, b }) : now.name !== old.name ? t('career.undo.body', { now: now.name, a, old: old.name, b })
    : a !== b ? t('career.undo.same', { a, b }) : t('career.undo.when', { b: whenText(old.updatedAt) });
  return `${say} ${t('career.undo.again')}`;
}

/** 한 칸의 관리 화면: 왼쪽에 그 선수, 오른쪽에 할 일 → 'keep' | 'load' | 'undo' | 'clear' | 'back' */
function careScreen(ui, n, { sum: x, err, doc }, old, focus) {
  return ui.screen({
    k2: 'dense', name: 'career_ask', cls: 'cr-care', back: 'back', focusKey: focus || (x ? 'keep' : 'load'), onAlt: (kit) => kit.close('back', 'back'),
    build(s, kit) {
      desk(kit, t('career.slot.more'), t('career.save.slot', { n }), x);
      const L = kit.enter(el('div', 'cr-care-me', s), 'left');
      if (x) person(kit, L, x, doc && doc.me ? doc.me.no : null, kit.phone ? 150 : 200, [x.updatedAt ? t('career.load.at', { when: whenText(x.updatedAt) }) : '']);
      else {
        el('i', err ? 'cr-slot-shut' : 'cr-plus', L);
        const tx = el('div', 'cr-care-tx', L);
        el('b', 'k2-cut', tx, t(err ? 'career.slot.bad' : 'career.slot.empty'));
        if (err) el('span', null, tx, t('career.slot.bad.d'));
      }
      const list = kit.list('cr-care-list', { go: true });
      const row = (key, label, note) => { const it = kit.row(list, { key, label: t(label), value: key }); el('span', 'k2-sm cr-care-note', it.el, note); return it; };
      if (x) row('keep', 'career.keep.title', t('career.care.keep'));
      row('load', 'career.load.title', t('career.care.load'));
      if (old) row('undo', 'career.undo', briefLine(slotSummary(old)));
      if (x || err) row('clear', 'career.save.clear', t('career.look.clear.d'));
      const at = list.items.findIndex((i) => i.key === focus);
      list.choose(Math.max(0, at), true);
    },
  });
}

export async function slotMenu(ui, box, n) {
  const { store } = box, id = idOf(n);
  P = await parts();
  for (let focus = null; ;) {
    const seen = (await store.survey())[n], { sum: x, err } = seen;
    const old = await soon(store.oldOf(id), 1500);
    const v = focus = await careScreen(ui, n, seen, old, focus);
    if (v === 'keep') await keepFile(ui, box, { slot: n });
    else if (v === 'load') {
      const r = await loadFile(ui, box, { slot: n });
      if (r) { loaded.slot = r.n || n; return true; }
    } else if (v === 'undo') {
      const yes = await ui.confirm({ title: t('career.undo.ask', { n }), body: undoText(x, slotSummary(old)), yes: t('career.undo.yes'), no: t('career.slot.delete.no') });
      if (!yes) continue;
      const r = await store.replace(id, old);
      if (!r.ok) { fail(ui, r.err, n); continue; }
      toast(ui, t('career.undo.done', { name: old.me.name }), 'good');
      return true;
    } else if (v === 'clear') {
      const yes = await ui.confirm({ title: t('career.slot.delete'), body: x ? t('career.slot.delete.body', { name: x.name }) : t('career.save.clear.body'), yes: t('career.slot.delete.yes'), no: t('career.slot.delete.no') });
      if (!yes) continue;
      let r = await store.read(id);
      r = await store.remove(id);
      if (r.ok) return true;
      fail(ui, r.err, n);
    } else return false;
  }
}

/** 설정의 '저장' 탭. 줄은 설정이 그리고, 고른 값은 open 이 받는다 */
export async function saveTab(ui) {
  addText(TEXT_CAREER);
  addText(TEXT_SCREENS);
  addText(TEXT_LOOK);
  askHost();                                         // 파일을 내줄 수 있는지 미리 물어 둔다. 기다리지 않는다
  const box = await soon(gameStore(ui.ctx));
  if (!box) return null;
  await loadSheets('career');
  const { store } = box;
  const seen = await soon(store.survey());
  const slots = seen ? { 1: seen[1].sum, 2: seen[2].sum, 3: seen[3].sum } : store.slots();
  const fact = (key, label, text) => ({ kind: 'choice', key, label: t(label), value: 1, options: [{ value: 1, label: text }], onChange: () => {} });
  const go = (key, label, note, cls = '') => ({ kind: 'button', key, cls, label: `${label}: ${note}`, value: key });
  const temp = store.backend === 'memory';
  const rows = [
    go('save.keep', t('career.keep.title'), t('career.set.keep')), go('save.load', t('career.load.title'), t('career.set.load')),
    ...[1, 2, 3].map((n) => go('save.' + n, t('career.save.slot', { n }), briefLine(slots[n]), 'cr-set-slot')),
    fact('saveLast', 'career.set.last', temp ? t('career.save.at.memory') : whenText(store.savedAt())), fact('saveAt', 'career.save.at', t('career.save.at.' + store.backend)),
  ];
  return {
    rows,
    keys: rows.map((r) => r.key),
    /** 이 탭의 값이면 그 일을 하고 true. 불러왔으면 { to: 'career' }: 도전 모드의 칸 화면으로 간다 */
    async open(v) {
      if (typeof v !== 'string' || !v.startsWith('save.')) return false;
      if (v === 'save.keep') { await keepFile(ui, box); return true; }
      if (v === 'save.load') {
        const r = await loadFile(ui, box);
        if (!r) return true;
        loaded.slot = r.n;
        return r.n ? { to: 'career' } : true;
      }
      loaded.slot = 0;
      await slotMenu(ui, box, Number(v.slice(5)));
      return loaded.slot ? { to: 'career' } : true;
    },
  };
}
