// src/ui/screens/career_file.js — 저장하기와 불러오기의 화면 (docs/CAREER_SPEC.md 13.8). 담당 ui. 파일의 모양과 놓는 규칙은 core/store_file.js, 쓰기는 core/store_wire.js 다.
//# allFunctionsCalledOnLoad
//   keepFile(ui, box, { slot, doc, err })     저장하기: 지금 쓰고(쓰인 것을 보고서야 '저장했습니다'), 저장 파일을 내준다. 파일을 만들 수 없으면 코드를 복사하는 화면이 저절로 뜬다
//   loadFile(ui, box, { slot })               불러오기: 파일 고르기 · 코드 붙여 넣기 → 무엇이 들어 있고 어떻게 되는지 → 넣기 → { n } | null(아무것도 바뀌지 않았다)
//   ask · desk · parts · briefLine · whenText   저장 칸 돌보기(career_save.js)와 막혔을 때의 창(../career.js)도 같은 것을 쓴다
// 파일을 받는 길: 앱 안에서는 호스트의 내려받기(claude.use('downloads'))를 미리 물어 두고 누른 그 자리에서 부른다. 그 밖에서는 내려받기 링크다. 이때는 받았는지 알 길이 없어 확인해 달라고 말한다.

import { t } from '../text.js';
import { slotSummary } from '../../core/store_migrate.js';
import { decodeText } from '../../core/store_code.js';
import { FILE_MAX, packSave, readSave, textOf, fileName, planLoad, pickPlace, keepPicks } from '../../core/store_file.js';
import { toast } from '../toast.js';
import { dialog, el, anim } from '../stagekit.js';

let P = null;                                      // 유니폼과 구단은 쓸 때만 받는다: 설정도 이 파일을 연다
export const parts = async () => (P ||= Object.assign({}, ...await Promise.all([import('./career_parts.js'), import('./career_slots.js'), import('../../data/career/leagues.js'), import('../rarefont.js')])));

export const briefLine = (b) => (b ? t('career.save.brief', { name: b.name || '', season: b.season || 1, lv: b.lv || 1 }) : t('career.slot.empty'));

const clock = (d) => { const h = d.getHours(), m = d.getMinutes(); return t(m ? 'career.when.hm' : 'career.when.h', { ap: t(h < 12 ? 'career.when.am' : 'career.when.pm'), h: h % 12 || 12, m }); };
/** 초 → '오늘 오후 3시 12분'. full = 언제 읽어도 되게 날짜까지 (저장 파일의 첫머리) */
export function whenText(sec, full = false, now = new Date()) {
  if (!sec) return t('career.when.none');
  const d = new Date(sec * 1000), day = (x) => Math.round(new Date(x.getFullYear(), x.getMonth(), x.getDate()) / 864e5);
  const ago = day(now) - day(d), at = { y: d.getFullYear(), mo: d.getMonth() + 1, d: d.getDate(), time: clock(d) };
  if (full) return t('career.when.full', at);
  return t(ago === 0 ? 'career.when.today' : ago === 1 ? 'career.when.yesterday' : at.y === now.getFullYear() ? 'career.when.day' : 'career.when.full', at);
}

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
export const desk = (kit, title, note, slot) => { kit.bg('desk', 'deep'); const b = kit.bar(title, { note }); b.querySelector('.k2-back').classList.add('cr-back'); if (P) P.tint(kit.root, slot && slot.club ? P.getClub(slot.club) : null); return b; };

/** 한 선수: 유니폼과 이름, 구단 · 시즌 · 뛴 시간. w = 유니폼의 폭(u) */
export function person(kit, parent, sum, no, w, more = []) {
  const club = P.getClub(sum.club);
  P.shirtOf(kit, parent, { club, name: sum.name, no: no ?? '', w });
  const tx = el('div', 'cr-care-tx', parent);
  el('b', 'k2-cut', tx, sum.name);
  P.rareFont(kit.ctx, sum.name);
  for (const y of [club ? P.clubName(club) : '', P.slotLine(sum), P.playTime(sum.playMin), ...more]) if (y) el('span', null, tx, y);
  return tx;
}

/** 말 한 줄을 바꿔 적는다. 바뀐 것이 눈에 띄게 살짝 떠오른다 */
function say(node, text, tone = '') {
  for (const x of ['good', 'bad']) node.classList.toggle('cr-say-' + x, x === tone);
  if (node.textContent === text) return;
  node.textContent = text;
  if (text) anim(node, [{ opacity: 0 }, { opacity: 1 }], { duration: 120, easing: 'linear' });
}

// ── 저장하기 ──────────────────────────────────────────────────────────────────

let host = null;                                   // 앱의 내려받기: { state: 'none'(앱 밖) | 'asking' | 'ready' | 'no', api, wait }
/** 앱에게 내려받기를 미리 물어 둔다. 기다리지 않는다. 안 된다던 것은 다음에 다시 묻는다 */
export function askHost() {
  if (host && host.state !== 'no') return host;
  const app = globalThis.HK_HOST, c = globalThis.claude;
  if (app && app.save) return (host = { state: 'ready', api: app, wait: Promise.resolve() });      // 설치하는 앱: 진짜 이름과 넣은 곳을 말해 준다
  if (!c || typeof c.use !== 'function') return (host = { state: 'none', api: null, wait: Promise.resolve() });
  const h = host = { state: 'asking', api: null, wait: null };
  h.wait = Promise.resolve().then(() => c.use('downloads')).then((d) => { h.api = d; h.state = d && typeof d.save === 'function' ? 'ready' : 'no'; }, () => { h.state = 'no'; });
  return h;
}
const HOST_MS = 1200, SAVE_MS = 8000, REST_MS = 1000;      // 누른 뒤 앱의 답을 기다리는 시간 · 파일을 건넨 뒤 대답이 없다고 보는 시간 · 받은 뒤 단추가 쉬는 시간(급히 두 번 눌러도 파일은 하나)
const HOST_NO = ['rate_limited', 'host_unavailable', 'unavailable', 'not_granted'];

function linkSave(name, text) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url; a.download = name; a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);      // 안드로이드의 내려받기는 늦게 읽어 가기도 한다
}

/** 저장 파일의 글: 사람이 읽는 몇 줄과 코드들. 파일에 정말 든 선수만 센다: 칸 요약은 지금 읽히지 않는 선수도 알고 있다 */
async function fileOf(box, extra) {
  await box.store.survey();
  const codes = await box.pack(extra);
  const docs = [], who = [], miss = { read: [], shut: [] };      // miss = 담지 못한 칸: 지금 읽히지 않는 것 · 깨져서 열리지 않는 것
  const lines = [t('career.file.head'), t('career.file.when', { when: whenText(Math.floor(Date.now() / 1000), true) })];
  for (const n of [1, 2, 3]) {
    const id = 'career.' + n, code = codes.find((x) => x.startsWith(`HK1.${id}.`)), doc = code ? decodeText(code).doc : null, x = doc ? slotSummary(doc) : null, at = box.store.state(id);
    docs.push(doc); who.push(x);
    if (x) { const c = P.getClub(x.club); lines.push(`${t('career.save.slot', { n })}: ${x.name}, ${c ? P.clubName(c) + ', ' : ''}${P.slotLine(x)}`); } else if (at.state === 'blocked') {
      (at.err === 'broken' || at.err === 'migrate' ? miss.shut : miss.read).push(n);
      lines.push(`${t('career.save.slot', { n })}: ${t('career.file.miss')}`);
    }
  }
  lines.push(t('career.file.keep'));
  return { text: packSave(lines, codes), who, docs, miss };
}

/** slot · doc = 지금 하고 있는 선수(허브에서). err = 방금 막힌 저장(다시 쓰지 않고 파일만 내준다) */
export async function keepFile(ui, box, { slot = 0, doc = null, err = null } = {}) {
  await parts();
  askHost();
  const { store } = box;
  const id = slot && doc ? 'career.' + slot : null;
  let made = null;                                 // { text, name, who, res }
  const work = (async () => {
    const res = err ? { ok: false, err } : await box.saveNow(id, doc);
    const f = await fileOf(box, id && !res.ok ? { [id]: doc } : {});
    const n = slot && f.who[slot - 1] ? slot : [1, 2, 3].filter((k) => f.who[k - 1]).sort((a, b) => f.who[b - 1].updatedAt - f.who[a - 1].updatedAt)[0] || 0;
    made = { ...f, n, res, name: fileName(t('career.file.name'), n ? f.who[n - 1].name : '', new Date()) };
    return made;
  })();
  work.catch((e) => console.warn('[hk:ui] keep: ' + (e && e.message)));
  for (let first = true; ; first = false) {
    const v = await keepScreen(ui, { store, work, first });
    if (!v || v.act !== 'copy' || !made) return;
    await codeScreen(ui, made.text, made.n ? made.who[made.n - 1] : null, v.why);
  }
}

function keepScreen(ui, { store, work, first }) {
  return ui.screen({
    k2: 'dense', name: 'career_keep', cls: 'cr-keep', back: 'back', focusKey: 'file',
    build(s, kit) {
      const temp = store.backend === 'memory';
      desk(kit, t('career.keep.title'), '');
      const me = kit.enter(el('div', 'cr-care-me', s), 'left');
      const box = kit.enter(el('div', 'cr-keep-r', s), 'right');
      const head = el('b', 'k2-cut cr-keep-h', box, t('career.keep.ing'));
      head.setAttribute('role', 'status');
      const lead = el('p', 'cr-keep-lead', box, '');
      const facts = el('div', 'cr-keep-facts', box);
      const fact = (key) => { const r = el('div', 'cr-pf', facts); el('span', null, r, t(key)); return el('b', null, r, ''); };
      const when = fact('career.keep.when'), at = fact('career.save.at'), has = fact('career.keep.has');
      at.textContent = t('career.save.at.' + store.backend);
      el('p', 'cr-keep-why', box, t('career.keep.why'));
      const note = el('p', 'cr-say', box, '');
      note.setAttribute('role', 'status');
      const label = el('b', 'cr-keep-name', box, '');                 // 파일의 이름: 줄 가운데서 끊기지 않게 따로 적는다
      const tell = (key, tone, name = '') => { say(note, key ? t('career.keep.' + key) : '', tone); label.textContent = name; };
      let got = null, busy = false;

      const act = kit.act(t('career.keep.file'), { key: 'file', wide: true, disabled: true, sfx: 'ui_ok', press: () => { give(); } });
      act.el.classList.add('cr-btn-main');
      const subs = kit.subs([{ label: t('career.keep.copy'), key: 'copy', disabled: true, press: () => ({ act: 'copy', why: '' }) }]);
      const lock = (on) => { busy = on; act.set({ label: t(on ? 'career.keep.giving' : 'career.keep.file') }); };
      const rest = () => { lock(true); kit.after(REST_MS, () => lock(false)); };

      function give() {
        if (busy || !got) return;
        const h = askHost();
        if (h.state === 'none') {
          try { linkSave(got.name, got.text); tell('sent', 'good', got.name); rest(); } catch { kit.close({ act: 'copy', why: 'nofile' }); }
          return;
        }
        if (h.state === 'ready') { hand(h.api); return; }
        lock(true);                                                 // 아직 답이 없다: 조금만 기다려 보고, 안 되면 코드로
        Promise.race([h.wait, new Promise((r) => { setTimeout(r, HOST_MS); })]).then(() => {
          if (!kit.alive()) return;
          lock(false);
          if (h.state === 'ready') hand(h.api); else kit.close({ act: 'copy', why: 'nofile' });
        });
      }
      /** 앱에 파일을 건넨다. 사람이 그만두면(declined) 아무 말도 하지 않는다 */
      function hand(api, name = got.name) {
        lock(true);
        tell('');
        let over = false;
        const off = api.asks ? () => {} : kit.after(SAVE_MS, () => { over = true; lock(false); tell('slow', 'bad'); });
        let p;
        try { p = Promise.resolve(api.save({ filename: name, data: got.text })); } catch (e) { p = Promise.reject(e); }
        p.then((r) => { off(); if (kit.alive()) { rest(); tell('got', 'good', (r && r.name) || name); if (r && r.said) say(note, r.said, 'good'); kit.sfx('ui_ok'); } }, (e) => {
          off();
          if (!kit.alive()) return;
          const code = e && e.code;
          lock(false);
          if (code === 'declined' || over) return;
          const plain = fileName('herokick_save', '', new Date());
          if (!HOST_NO.includes(code) && name !== plain) { hand(api, plain); return; }      // 한글 이름을 받지 않는 앱
          kit.close({ act: 'copy', why: 'nofile' });
        });
      }

      work.then((x) => {
        if (!kit.alive()) return;
        got = x;
        const { res, who, n, miss } = x, short = miss.read.length > 0;
        const sum = n ? who[n - 1] : null;
        if (sum) { const d = x.docs[n - 1]; person(kit, me, sum, d.me ? d.me.no : null, kit.phone ? 130 : 190); P.tint(kit.root, P.getClub(sum.club)); } else el('i', 'cr-plus cr-keep-none', me);
        head.textContent = t(temp ? 'career.keep.temp' : !res.ok ? 'career.keep.no' : short ? 'career.keep.miss' : 'career.keep.ok');
        head.classList.toggle('cr-keep-bad', temp || !res.ok || short);
        const slots = (list) => ({ n: list.join('번, ') });
        lead.textContent = [
          temp ? t('career.keep.temp.d') : !res.ok ? t('career.keep.no.d') : short ? '' : t('career.keep.auto'),
          short ? t('career.keep.miss.d', slots(miss.read)) : '', miss.shut.length ? t('career.keep.shut.d', slots(miss.shut)) : '',
        ].filter(Boolean).join(' ');
        if (temp) when.parentElement.remove(); else when.textContent = whenText(store.savedAt());
        const count = who.filter(Boolean).length;
        has.textContent = count ? t('career.keep.has.n', { n: count }) : t('career.keep.has.0');
        act.set({ disabled: false });
        subs.items[0].disabled = false; subs.items[0].el.classList.remove('k2-off');
        if (first && res.ok && !temp && !short) kit.sfx('ui_ok');
      }, () => { if (kit.alive()) { head.textContent = t('career.keep.no'); lead.textContent = t('career.keep.no.d'); } });
    },
  });
}

/** 코드를 글 상자에 보인다: 복사하기 · 뒤로. why 'nofile' = 파일을 만들 수 없어 저절로 온 것 */
export function codeScreen(ui, text, sum = null, why = '') {
  return ui.screen({
    k2: 'dense', name: 'career_code', cls: 'cr-codes', back: 'close', focusKey: 'copy',
    build(s, kit) {
      desk(kit, t('career.keep.copy'), '', sum);
      el('p', 'cr-code-note' + (why ? ' cr-code-why' : ''), s, t(why ? 'career.keep.nofile' : 'career.save.code.note'));
      const box = kit.enter(el('textarea', 'cr-code k2-noswipe', s), 'left');
      box.readOnly = true; box.value = text; box.tabIndex = -1;
      box.setAttribute('aria-label', t('career.keep.copy'));
      box.addEventListener('focus', () => box.select());
      const act = kit.act(t('career.save.copy'), {
        key: 'copy',
        press: () => {
          const ok = () => { act.set({ label: t('career.look.copied') }); toast(ui, t('career.save.copied'), 'good'); };
          const hand = () => { box.focus(); toast(ui, t('career.save.copy.hand'), 'bad'); };                // 막힌 곳에서는 고른 채로 둔다
          box.focus({ preventScroll: true }); box.select();
          let done = false;
          try { done = document.execCommand('copy'); } catch { /* 아래 길로 */ }      // 액자(iframe) 안에서는 clipboard 가 막혀 있어도 이 길은 열려 있다
          if (done) { box.blur(); ok(); return; }                                    // 글 상자가 글쇠를 쥐고 있으면 뒤로가 듣지 않는다
          try { navigator.clipboard.writeText(text).then(ok, hand); } catch { hand(); }
        },
      });
      act.el.classList.add('cr-btn-main');
    },
  });
}

// ── 불러오기 ──────────────────────────────────────────────────────────────────

/** 글을 읽는다. 선수의 문서는 게임의 지금 판까지 올려 본다 */
async function readText(text) {
  const { migrate } = await import('../../career/state.js');          // 규칙 묶음은 쓸 때만 받는다: 설정도 이 파일을 연다
  const got = readSave(text, { career: migrate });
  return { ...got, gone: got.ok && got.lost ? goneOf(text, got) : [] };
}

/** 파일에 있었는데 읽지 못한 선수들 → [이름 | '']. 첫머리의 줄('1번 칸: 이름, …')과, 코드가 깨진 칸의 번호로 안다 */
function goneOf(text, { slots, torn }) {
  const names = [1, 2, 3].map((n) => (new RegExp(t('career.save.slot', { n }) + ': ([^,\\n]{1,20}),').exec(text) || [])[1] || '');
  return [1, 2, 3].filter((n) => !slots.includes(n) && (names[n - 1] || torn.includes(n))).map((n) => names[n - 1].trim());
}

export async function loadFile(ui, box, { slot = 0 } = {}) {
  await parts();
  const { migrate } = await import('../../career/state.js');
  const look = (x) => { if (!x.doc) return x; const m = migrate(x.doc); return m.ok && x.err !== 'newer' ? { ...x, doc: m.doc } : { ...x, doc: null, err: m.ok || m.code === 'newer' ? 'newer' : 'broken' }; };
  const all = [];                                                     // 지금까지 들어간 선수 (가운데서 막혀 나가도 그 칸은 바뀌었다)
  const at = () => (all.find((d) => d.n === slot) || all[0]).n;
  let focus = 'file';
  for (;;) {
    let v = await openScreen(ui, focus);
    if (!v || v.act === 'back') return all.length ? { n: at() } : null;
    const way = v.act;
    if (way === 'paste') { focus = 'paste'; v = await pasteScreen(ui); if (!v || !v.file) continue; } else focus = 'file';
    const { file } = v, seen = await box.store.survey(), plan = box.gain(file.docs.profile);
    for (const n of [1, 2, 3]) seen[n] = look(seen[n]);
    let rows = planLoad(file.careers, seen, { prefer: slot }), said = '', done = [], r;
    while ((r = await placeScreen(ui, box, { file, rows, plan, seen, said, way, into: done.map((d) => d.n) })) && !r.ok) {
      // 가운데서 막혔다: 들어간 칸과 막힌 칸을 지금 모습대로 다시 놓고, 남은 선수만 다시 넣게 한다
      done = done.concat(r.done); all.push(...r.done);
      for (const x of rows) if (x.done) seen[x.done.n] = { doc: x.doc, sum: x.sum, err: null };
      if (r.at && !['write', 'space', 'timeout'].includes(r.err)) { const x = await box.store.read('career.' + r.at); seen[r.at] = look({ doc: x.doc || null, sum: x.doc ? slotSummary(x.doc) : seen[r.at].sum, err: x.err || null }); }
      said = failText(r, rows);
      rows = keepPicks(planLoad(file.careers, seen, { prefer: slot }), rows, r.err === 'conflict' ? r.at : 0);
    }
    if (!r) continue;                                                 // 뒤로: 다른 파일을 고를 수 있다
    done = done.concat(r.done); all.push(...r.done);
    if (done.length) toast(ui, done.length > 1 ? t('career.load.done.n', { n: done.length }) : t('career.load.done', done[0]), 'good');
    else toast(ui, t(plan.gained.length ? 'career.load.done.rec' : 'career.load.done.none'), plan.gained.length ? 'good' : '');
    return { n: all.length ? at() : (rows.find((x) => x.at) || { at: 0 }).at };
  }
}

/** 막힌 까닭. 앞의 선수들이 이미 들어갔으면 누가 들어갔고 누가 남았는지부터 */
function failText({ err, at, done }, rows) {
  const names = (list) => list.map((x) => x.sum.name).join(', ');
  const key = ['space', 'conflict', 'choose', 'newer'].includes(err) ? err : 'write', left = rows.filter((x) => !x.done && x.options[x.pick].to);
  if (!done.length) return t('career.load.fail.' + key, { n: at });
  return `${t('career.load.part', { list: names(rows.filter((x) => x.done)) })} ${t((key === 'write' || key === 'space' ? 'career.load.part.' : 'career.load.fail.') + key, { n: at, list: names(left) })}`;
}

/** 파일을 고를까, 코드를 붙여 넣을까 → { act: 'file', file } | { act: 'paste' } | 'back' */
function openScreen(ui, focus) {
  return ui.screen({
    k2: 'dense', name: 'career_load', cls: 'cr-care cr-load', back: { act: 'back' }, focusKey: focus,
    build(s, kit) {
      desk(kit, t('career.load.title'), '');
      const me = kit.enter(el('div', 'cr-care-me', s), 'left');
      const tx = el('div', 'cr-care-tx', me);
      el('b', 'k2-cut', tx, t('career.load.head'));
      el('span', null, tx, t('career.load.how'));
      const input = el('input', 'cr-file', s);                        // accept 를 두지 않는다: 안드로이드가 저장 파일을 흐리게 막기도 한다
      input.type = 'file'; input.tabIndex = -1;
      input.setAttribute('aria-label', t('career.load.file'));
      const list = kit.list('cr-care-list', { go: true });
      const row = (key, label, note, press) => { const it = kit.row(list, { key, label: t(label), press, sfx: 'ui_ok' }); el('span', 'k2-sm cr-care-note', it.el, t(note)); return it; };
      let busy = false;
      row('file', 'career.load.file', 'career.load.file.d', () => {
        if (busy) return undefined;
        if (navigator.userActivation && !navigator.userActivation.isActive) { say(note, t('career.load.touch'), 'bad'); return false; }      // 게임패드로는 브라우저가 파일 창을 열어 주지 않는다
        input.value = '';                                             // 같은 파일을 다시 골라도 알 수 있게
        input.click();
        return undefined;
      });
      row('paste', 'career.load.paste', 'career.load.paste.d', () => ({ act: 'paste' }));
      const note = el('p', 'cr-say cr-load-say', list.el, '');        // 줄들의 바로 아래: 줄의 높이가 달라져도 겹치지 않는다
      note.setAttribute('role', 'alert');
      list.choose(focus === 'paste' ? 1 : 0, true);
      const bad = (key) => { busy = false; say(note, t('career.load.err.' + key), 'bad'); kit.sfx('ui_error'); kit.refuse(list.items[0].el); };
      input.addEventListener('change', async () => {
        const f = input.files && input.files[0];
        if (!f || busy) return;                                       // 고르지 않고 닫았다
        if (f.size > FILE_MAX) { bad('big'); return; }
        busy = true;
        say(note, t('career.load.reading'));
        let text = null;
        try { text = textOf(await f.arrayBuffer()); } catch { /* 아래에서 말한다 */ }
        const got = text === null ? null : await readText(text).catch(() => null);
        if (!kit.alive()) return;
        if (!got) bad('read'); else if (!got.ok) bad(got.err); else { say(note, ''); kit.close({ act: 'file', file: got }); }
      });
    },
  });
}

/** 코드를 붙여 넣는 창 → { file } | null */
function pasteScreen(ui) {
  return ui.screen({
    k2: 'dense', name: 'career_paste', cls: 'cr-codes', back: { file: null }, focusKey: 'code',
    build(s, kit) {
      desk(kit, t('career.load.paste'), '');
      el('p', 'cr-code-note', s, t('career.save.in.note'));
      const wrap = kit.enter(el('div', 'cr-code-wrap', s), 'left');
      const box = el('textarea', 'cr-code k2-noswipe', wrap);
      box.tabIndex = -1; box.spellcheck = false;
      box.setAttribute('aria-label', t('career.load.paste'));
      kit.item(wrap, { key: 'code', press: () => { box.focus(); } });
      const note = el('p', 'cr-code-err', s);
      note.setAttribute('role', 'alert');
      const take = async () => {
        const got = box.value.length > FILE_MAX ? { ok: false, err: 'big' } : await readText(box.value).catch(() => ({ ok: false, err: 'cut' }));
        if (!kit.alive()) return;
        if (got.ok) { kit.close({ file: got }); return; }
        note.textContent = t('career.paste.err.' + got.err);
        kit.refuse(wrap);
      };
      const go = kit.act(t('career.paste.go'), { key: 'go', press: () => { take(); } });
      go.el.classList.add('cr-btn-main');
      box.addEventListener('input', () => { note.textContent = ''; });
      box.addEventListener('keydown', (ev) => {                       // 글 상자에서 나오는 길
        if (ev.key !== 'Escape' && ev.key !== 'Tab') return;
        ev.preventDefault(); ev.stopPropagation();
        box.blur(); kit.focusOn(go);
      });
    },
  });
}

/** 파일에 든 선수마다 한 줄: 왼쪽에 그 선수, 오른쪽에 갈 곳. 고를 것이 있으면 나란히 놓고 하얀 칸이 고른 것이다 → { done } | null */
/** said = 방금 막힌 까닭 (한 칸도 못 바꿨거나, 몇 명만 들어갔다). into = 이미 들어간 칸들. way = 'file' | 'paste' */
function placeScreen(ui, box, { file, rows, plan, seen, said, into, way }) {
  let busy = false, act = null;
  const { gone } = file;
  return ui.screen({
    k2: 'dense', name: 'career_place', cls: `cr-in cr-in-n${rows.length}`, back: null, focusKey: 'go',
    onBack: () => (busy ? undefined : 0),
    shown: (how, kit) => { if (said) kit.refuse(act.el); },
    build(s, kit) {
      const last = Math.max(0, ...rows.map((r) => r.doc.updatedAt || 0), (file.docs.profile && file.docs.profile.updatedAt) || 0);
      desk(kit, t('career.load.title'), last ? t('career.load.note', { when: whenText(last) }) : '', rows[0] && rows[0].sum);
      const wrap = el('div', 'cr-in-rows', s);
      const groups = [];
      const w = kit.phone ? [150, 84, 66][rows.length - 1] : [200, 118, 90][rows.length - 1];
      const span = (sum, doc) => `${P.playTime(sum.playMin)}, ${t('career.load.at', { when: whenText(doc.updatedAt) })}`;
      const cell = (parent, top, big, lines, tag) => {
        const c = el('button', 'k2-item cr-in-c', parent);
        c.type = 'button';
        el('span', 'k2-sm', c, top);
        el('b', null, c, big);
        for (const x of lines) if (x) el('span', 'k2-sm', c, x);
        if (tag) el('i', 'cr-in-tag', c, tag);
        return c;
      };
      rows.forEach((r, i) => {
        const line = kit.enter(el('div', 'cr-in-row', wrap), 'row');
        P.tint(line, P.getClub(r.sum.club));
        person(kit, el('div', 'cr-in-me', line), r.sum, r.doc.me && r.doc.me.no, w, [r.doc.updatedAt ? t('career.load.at', { when: whenText(r.doc.updatedAt) }) : '']);
        const R = el('div', 'cr-in-r', line);
        const one = r.options.length === 1;
        el('p', 'cr-in-q', R, t('career.load.q.' + (r.state === 'same' && r.options[0].kind === 'mend' ? 'mend' : r.state === 'equal' && into.includes(r.at) ? 'done' : r.state), { n: r.at }));
        const line2 = el('div', 'cr-in-cs' + (one ? ' cr-in-one' : ''), R);
        if (one) { if (r.state === 'full') el('b', null, line2, t('career.load.skip')); return; }
        const g = groups[i] = kit.group(line2, { axis: 'x', follow: true, hover: false, onPick: (k) => { pickPlace(rows, i, k); rows.forEach((q, j) => { if (j !== i && groups[j]) groups[j].mark(q.pick, true); }); tell(); } });
        for (const o of r.options) {
          const x = o.to ? seen[o.to] : r.at ? seen[r.at] : null, sum = x && x.sum;
          const c = o.kind === 'skip' ? cell(line2, '', t('career.load.skip'), [])
            : o.kind === 'file' ? cell(line2, t('career.load.side.file'), P.slotLine(r.sum), [span(r.sum, r.doc)], o.ahead ? t('career.load.ahead') : '')
              : o.kind === 'here' ? cell(line2, t('career.load.side.here', { n: r.at }), P.slotLine(sum), [span(sum, x.doc)], o.ahead ? t('career.load.ahead') : '')
                : o.kind === 'mend' ? cell(line2, t('career.save.slot', { n: o.to }), t('career.load.mend'), [t('career.slot.bad')])
                  : cell(line2, t('career.load.swap', { n: o.to }), sum.name, [t('career.load.mini', { season: sum.season, lv: sum.lv })]);
          kit.item(c, { group: g, key: `p${i}.${o.kind}${o.to || ''}` });
        }
      });
      if (!rows.length) el('p', 'cr-in-none', wrap, file.lost ? `${t('career.load.torn.' + way, { who: t(gone[0] ? 'career.load.torn.who' : 'career.load.torn.any', { list: gone.filter(Boolean).join(', ') }) })} ${t('career.load.again.' + way)}` : t('career.load.none'));
      const lost = !rows.length ? '' : !gone.length ? t('career.load.lost') : `${t(gone.every(Boolean) ? 'career.load.torn.some' : 'career.load.torn.n', { list: gone.join(', '), n: gone.length })} ${t('career.load.again.' + way)}`;
      const foot = el('div', 'cr-in-foot', s);
      const note = el('p', 'cr-say' + (said ? ' cr-say-bad' : ''), foot, said);
      note.setAttribute('role', 'status');
      const undo = el('p', null, foot, '');
      for (const [on, text, tone] of [
        [file.lost && lost, lost, 'bad'], [file.more, t('career.load.more'), 'bad'],
        [plan.gained.length, t('career.load.gain', { list: plan.gained.map((k) => t('career.load.gain.' + k)).join(', ') }), ''], [plan.left, t('career.load.left', { n: plan.left }), ''],
      ]) if (on) el('p', tone ? 'cr-say-' + tone : null, foot, text);

      act = kit.act('', { key: 'go', press: () => { go(); } });
      act.el.classList.add('cr-btn-main');
      const tos = () => rows.map((r) => r.options[r.pick]);
      function tell() {
        const put = tos().some((o) => o.to);
        act.set({ label: t(put ? 'career.load.go' : plan.gained.length ? 'career.load.go.rec' : 'career.load.ok') });
        undo.textContent = tos().some((o) => o.kind === 'file' || o.kind === 'swap') ? t('career.load.undo') : '';
      }
      async function go() {
        if (busy) return;
        busy = true;
        act.set({ label: t('career.load.ing'), disabled: true });
        const r = await box.bring(rows, file, plan).catch((e) => { console.warn('[hk:ui] load: ' + (e && e.message)); return { ok: false, err: 'write', at: 0, done: rows.filter((x) => x.done).map((x) => x.done) }; });
        busy = false;
        kit.close(r, r.ok ? 'go' : 'cut');
      }
      rows.forEach((r, i) => { if (groups[i]) groups[i].choose(r.pick, true); });
      tell();
    },
  }).then((v) => v || null);
}
