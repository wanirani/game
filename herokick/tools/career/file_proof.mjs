#!/usr/bin/env node
// tools/career/file_proof.mjs — 저장 파일(src/core/store_file.js)의 증명 (docs/CAREER_SPEC.md 13.8 · 15.5). 담당 tools.
//   node tools/career/file_proof.mjs             전부 (몇 초)
//   node tools/career/file_proof.mjs place       묶음 하나: format · damage · newer · place · merge · store · broken · versions
//   node tools/career/file_proof.mjs --make t9   지금 판으로 표본 saves/file_t9.txt 를 만든다 (시험판을 올릴 때마다 한 번)
// broken 은 바꾸는 가운데 어느 걸음에서 끊겨도 선수가 하나도 사라지지 않는지 본다: 이 기기의 저장과 계정 저장에서, 쓰기를 하나씩 뒤로 물려 가며 끊는다.
// versions 는 옛 판의 저장 파일을 열어, 적혀 있던 값이 하나도 빠지거나 바뀌지 않았는지 본다. 표본은 한 번 만들면 고치지 않는다:
// 여기서 실패하면 표본이 아니라 게임(store_migrate.js 의 SCHEMA · career/state.js 의 MIGRATE · repair)을 고친다. 표본의 선수는 모두 지어낸 사람이다.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { openStore } from '../../src/core/store.js';
import { gameStore } from '../../src/core/store_wire.js';
import { carry } from '../../src/core/store_carry.js';
import { createSave, defaultSettings } from '../../src/core/save.js';
import { createBus } from '../../src/core/bus.js';
import { seal, encodeText, canonical, sumOf } from '../../src/core/store_code.js';
import { SCHEMA, slotSummary, profileFromSave } from '../../src/core/store_migrate.js';
import { FILE_MAX, packSave, readSave, textOf, fileName, planLoad, pickPlace, keepPicks, ahead, sameDoc, samePlayer, mergeProfile, applyProfile } from '../../src/core/store_file.js';
import * as ST from '../../src/career/state.js';
import { swaps } from '../../src/career/season.js';
import { getLeague } from '../../src/data/career/leagues.js';
import { recordDrill, loadPracticeRecords, medalOf, getDrill } from '../../src/ui/practice.js';

const DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), 'saves');
const T6 = JSON.parse(fs.readFileSync(path.join(DIR, 't6.json'), 'utf8'));
const { migrate } = ST;
let pass = 0, fail = 0;
function check(name, ok, info = '') {
  if (ok) pass += 1; else fail += 1;
  if (!ok || process.argv.includes('-v')) console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${info ? ': ' + info : ''}`);
}
const same = (a, b) => canonical(JSON.parse(JSON.stringify(a))) === canonical(JSON.parse(JSON.stringify(b)));
const AT = 1798761600;
/** 표본 → 지금 판의 문서 (겉봉까지). fix(d) 로 고친다 */
const doc = (name, fix = null, at = AT) => { const d = migrate(T6[name]).doc; if (fix) fix(d); return seal('career.1', d, 1, 5, at); };
const further = (d) => { d.season.round += 1; d.playMin += 7; };
const drill = (done, bestSec, clears) => ({ done, bestSec, clears });
const PROFILE = {
  settings: { ...defaultSettings(), cameraView: 'close', tips: { intro: true, gauge: true, view: false } }, last: { v: 1, home: 'korea', away: 'france' },
  records: { v: 1, teams: { korea: { w: 9, l: 2, cups: 1 }, brazil: { w: 1, l: 1, cups: 0 } } }, practice: { v: 1, drills: { pass: drill(true, 21.4, 3), lob: drill(false, null, 0) } },
  autoTier: { v: 1, tier: 'high', gpu: 'aa' }, arcade: { v: 1, speed: 101, perfect: 4, superSaves: 2, chain: 3 }, cup: null,
  dream: [{ v: 1, name: '온 세상 팀', colors: ['#112233', '#ffffff'], captain: 'yi_sun_sin', lineup: ['a', 'b', 'c', 'd', 'e'] }, null, null], migratedFrom: 1,
};
const profile = (fix = null) => { const p = structuredClone(PROFILE); if (fix) fix(p); return seal('profile', p, 1, 3, AT); };
const HEAD = ['풍운축구 저장 파일입니다.', '저장한 때: 2026년 12월 25일', '1번 칸: 지어낸 사람', '아래 코드는 고치지 말아 주세요.'];
const pack = (docs) => packSave(HEAD, Object.entries(docs).map(([id, d]) => encodeText(id, d)));
const read = (text, o = {}) => readSave(text, { career: migrate, ...o });

function memStorage(init = {}) {
  const m = new Map(Object.entries(init));
  return { m, full: false, stop: null, getItem(k) { return m.has(k) ? m.get(k) : null; }, setItem(k, v) { if (this.full || (this.stop && this.stop(k))) throw new Error('QuotaExceededError'); m.set(k, String(v)); }, removeItem(k) { if (this.stop && this.stop(k)) return; m.delete(k); } };
}
/** 한 기기의 게임: 저장소와 save.js 가 한 localStorage 를 쓴다. ls = null 이면 저장이 막힌 창 · claude = 계정 저장이 있는 앱 */
async function device(ls = memStorage(), claude = null, more = {}) {
  const bus = createBus(), ctx = { bus, save: createSave({ storage: ls, bus }) };
  const box = await gameStore(ctx, { claude, storage: ls, ...more });
  return { ctx, box, store: box.store, save: ctx.save, ls };
}
/** 계정 저장 흉내. stop(문서 id) 가 참이면 쓰기가 막힌다 · noGet 이면 읽기가 · land 면 쓰고도 답이 없다 */
function account() {
  const m = new Map(), h = { m, stop: null, noGet: null, land: null };
  const id = (path) => path.split('/').pop();
  const db = { doc: (path) => ({
    get: async () => { if (h.noGet && h.noGet(id(path))) throw { code: 'permission_denied' }; const v = m.get(id(path)); return { exists: v !== undefined, data: () => (v === undefined ? undefined : JSON.parse(v)), metadata: { fromCache: false } }; },
    set: async (v) => { if (h.stop && h.stop(id(path))) throw { code: 'write_failed' }; m.set(id(path), JSON.stringify(v)); if (h.land && h.land(id(path))) await new Promise(() => {}); },
  }) };
  return Object.assign(h, { use: async (n) => (n === 'db' ? db : n === 'user' ? { id: async () => 'u-1' } : null) });
}
const named = (key, name, seed) => { const d = migrate(T6[key]).doc; d.seed = seed; d.me.name = name; return d; };
/** 칸에서 닿을 수 있는 이름들: 그 칸에 있거나, 되돌리기로 돌아온다 */
const reach = async (store, n) => { const now = (await store.read('career.' + n)).doc, old = await store.oldOf('career.' + n); return [now && now.me.name, old && old.me.name]; };
async function survey(store) { const s = await store.survey(); for (const n of [1, 2, 3]) if (s[n].doc) s[n] = { ...s[n], doc: migrate(s[n].doc).doc }; return s; }
const empty = () => ({ 1: { doc: null, sum: null, err: null }, 2: { doc: null, sum: null, err: null }, 3: { doc: null, sum: null, err: null } });
const slotOf = (d) => ({ doc: d, sum: slotSummary(d), err: null });
const seenOf = (o) => ({ ...empty(), ...Object.fromEntries(Object.entries(o).map(([n, d]) => [n, slotOf(d)])) });
const toOf = (r) => r.options[r.pick].to;

const quiet = console.warn;
console.warn = () => {};

const parts = {
  format() {
    const A = doc('FW_season2'), B = doc('DF_round3'), P = profile();
    const text = pack({ 'career.1': A, 'career.3': B, profile: P });
    const lines = text.split('\n');
    check('format: 첫 줄은 사람이 읽는 말, 코드는 한 줄에 하나, 끝표가 있다', lines[0] === HEAD[0] && lines.filter((x) => x.startsWith('HK1.')).length === 4 && /^HK1\.end\./.test(lines.filter(Boolean).at(-1)), `${text.length} 자`);
    const r = read(text);
    check('format: 담은 것이 그대로 나온다', r.ok && !r.lost && r.careers.length === 2 && sameDoc(r.careers[0].doc, A) && r.careers[0].slot === 1 && sameDoc(r.careers[1].doc, B) && r.careers[1].slot === 3 && sameDoc(r.docs.profile, P));
    for (const [name, t] of [['CRLF', text.replace(/\n/g, '\r\n')], ['BOM', '\uFEFF' + text], ['줄바꿈이 76자마다', text.replace(/(\S{76})/g, '$1\n')], ['한 줄로 붙음', text.replace(/\n/g, ' ')], ['빈칸 없이 붙음', text.replace(/\n/g, '')], ['앞뒤에 다른 말', '이거야\n' + text + '\n고마워'], ['인용 부호', text.replace(/^/gm, '> ')]]) {
      const x = read(t);
      check(`format: 옮기다 모양이 바뀌어도 읽는다 (${name})`, x.ok && !x.lost && x.careers.length === 2 && !!x.docs.profile, JSON.stringify([x.err, x.lost]));
    }
    const u16 = new Uint8Array(2 + text.length * 2); u16[0] = 0xff; u16[1] = 0xfe; for (let i = 0; i < text.length; i++) { const c = text.charCodeAt(i); u16[2 + i * 2] = c & 255; u16[3 + i * 2] = c >> 8; }
    check('format: 메모장이 UTF-16 으로 다시 저장해도 읽는다', read(textOf(u16)).careers.length === 2 && read(textOf(new TextEncoder().encode(text))).careers.length === 2);
    const one = read(encodeText('career.2', A));
    check('format: 옛 코드 한 줄도 읽는다', one.ok && !one.lost && one.careers[0].slot === 2 && sameDoc(one.careers[0].doc, A));
    const two = read(encodeText('career.1', A) + '\n' + encodeText('career.2', B));
    check('format: 옛 코드 두 줄도 읽는다 (끝표를 바라지 않는다)', two.ok && !two.lost && two.careers.length === 2);
    const j = read(JSON.stringify(A, null, 2)), jj = read(JSON.stringify({ 'career.2': A, 'career.3': B, profile: P }));
    check('format: 내보낸 JSON 하나 · 여럿', j.ok && sameDoc(j.careers[0].doc, A) && jj.ok && jj.careers.map((c) => c.slot).join() === '2,3' && !!jj.docs.profile, JSON.stringify([j.err, jj.err]));
    const codes = read(JSON.stringify([encodeText('career.1', A), encodeText('career.2', B)]));
    check('format: 코드의 목록(JSON)도 읽는다', codes.ok && codes.careers.length === 2);
    const twice = read(text + '\n' + text);
    check('format: 같은 글을 두 번 붙여도 선수는 하나씩', twice.ok && !twice.lost && twice.careers.length === 2);
    const both = read(encodeText('career.1', A) + '\n' + encodeText('career.2', doc('FW_season2', further)));
    check('format: 같은 선수가 둘이면 더 나아간 쪽', both.careers.length === 1 && both.careers[0].doc.season.round === A.season.round + 1);
    const D = new Date(2026, 11, 25, 9, 5);
    check('format: 파일 이름', fileName('풍운축구_저장', '김혜성', D) === '풍운축구_저장_김혜성_2026-12-25.txt' && fileName('풍운축구_저장', '', D) === '풍운축구_저장_2026-12-25.txt');
    const odd = fileName('풍운축구_저장', '../a:b*?"<>|\\c\u0000 d' + '가'.repeat(80), D);
    check('format: 이름의 못 쓰는 글자를 빼고 60자 안', /^[\p{L}\p{N}_.-]+$/u.test(odd) && !odd.includes('..') && [...odd].length <= 60 && odd.endsWith('_2026-12-25.txt'), odd);
    check('format: 파일은 상한보다 훨씬 작다', new TextEncoder().encode(pack({ 'career.1': A, 'career.2': B, 'career.3': doc('MF_seasonend'), profile: P })).length < FILE_MAX / 10);
  },

  damage() {
    const A = doc('FW_season2'), B = doc('DF_round3'), P = profile(), text = pack({ 'career.1': A, 'career.2': B, profile: P });
    check('damage: 빈 글 · 남의 글 · 남의 JSON · 게임 파일의 앞머리', read('').err === 'empty' && read(' \n\uFEFF ').err === 'empty' && read(null).err === 'empty' && read('안녕하세요').err === 'foreign' && read('{"a":1}').err === 'foreign' && read('<!DOCTYPE html><html lang="ko">').err === 'foreign' && read('\u0000\u0001PK').err === 'foreign');
    let silent = 0, bad = 0, whole = 0;
    for (let k = 1; k < text.length - 1; k += 97) { const r = read(text.slice(0, k)); if (r.ok && !r.lost) silent++; if (r.careers.some((c) => !sameDoc(c.doc, A) && !sameDoc(c.doc, B))) bad++; if (r.ok && r.lost) whole++; }
    check('damage: 어디서 잘려도 모르고 지나가지 않는다', silent === 0 && bad === 0 && whole > 0, `모르고 지나감 ${silent}, 성한 것만 보임 ${whole}`);
    const L = text.split('\n'), at = L.findIndex((x) => x.startsWith('HK1.career.2'));
    const gone = read(L.filter((_, i) => i !== at).join('\n'));
    check('damage: 줄 하나가 통째로 빠지면 안다', gone.ok && gone.lost === 1 && gone.careers.length === 1);
    let caught = 0; const N = 300, from = text.indexOf('HK1.career.1') + 13, to = text.indexOf('HK1.career.2') - 2;
    for (let i = 0; i < N; i++) { const k = from + Math.floor((to - from) * i / N), c = text[k] === 'A' ? 'B' : 'A', r = read(text.slice(0, k) + c + text.slice(k + 1)); if (r.lost && r.careers.length === 1 && sameDoc(r.careers[0].doc, B)) caught++; }
    check('damage: 한 글자가 바뀐 선수는 빼고 나머지만', caught === N, `${caught}/${N}`);
    const t1 = read(L.map((x, i) => (i === at ? x.slice(0, 90) + '#' + x.slice(91) : x)).join('\n')), t2 = read(text.slice(0, text.indexOf('HK1.career.1') + 200)), t3 = read(text);
    check('damage: 어느 칸의 선수가 깨졌는지 안다', t1.lost === 1 && same([t1.slots, t1.torn], [[1], [2]]) && t2.ok && !t2.careers.length && same([t2.slots, t2.torn], [[], [1]]) && same([t3.slots, t3.torn], [[1, 2], []]), JSON.stringify([t1.lost, t1.slots, t1.torn, t2.slots, t2.torn]));
    const none = read(L.map((x) => (x.startsWith('HK1.') ? x.slice(0, 40) : x)).join('\n'));
    check('damage: 성한 것이 없으면 깨졌다고 말한다', !none.ok && none.err === 'cut' && !none.careers.length, JSON.stringify(none.err));
    check('damage: 잘린 JSON', read(JSON.stringify(A).slice(0, 900)).err === 'cut');
    const evil = read(encodeText('career.1', seal('career.1', { seed: 5, me: { name: 'x' } }, 1, 1, AT)));
    check('damage: 확인 값이 맞아도 모양이 틀리면 받지 않는다', !evil.ok && evil.err === 'cut');
    const proto = read(JSON.stringify(A).replace('{', '{"__proto__":{"bad":1},'));
    check('damage: 물려받는 칸을 건드리는 열쇠는 버린다', ({}).bad === undefined && proto.careers.every((c) => c.doc.bad === undefined));
  },

  newer() {
    const A = doc('FW_season2'), P = profile();
    const v9 = { ...A, v: 9 }; v9.sum = sumOf(v9);
    const p9 = { ...P, v: 9 }; p9.sum = sumOf(p9);
    check('newer: 더 새 판의 선수', read(pack({ 'career.1': v9, profile: P })).err === 'newer');
    check('newer: 설정만 더 새 판이어도 통째로 받지 않는다', read(pack({ 'career.1': A, profile: p9 })).err === 'newer');
    check('newer: 더 새 판의 코드 모양(HK2)', read(encodeText('career.1', A).replace('HK1', 'HK2')).err === 'newer');
    const body = Buffer.from(JSON.stringify({ fmt: 'herokick-style', v: 1 })).toString('base64url');
    const strange = encodeText('style', { fmt: 'herokick-style', v: 1 });
    check('newer: 모르는 문서가 들어 있는 파일', body.length > 0 && read(packSave(HEAD, [encodeText('career.1', A), strange])).err === 'newer');
    check('newer: JSON 으로도', read(JSON.stringify(v9)).err === 'newer');
    const r = read(pack({ 'career.1': v9 }));
    check('newer: 아무것도 내놓지 않는다', !r.ok && !r.careers.length && !Object.keys(r.docs).length);
  },

  place() {
    const A = doc('FW_season2'), A2 = doc('FW_season2', further), B = doc('DF_round3'), C = doc('MF_season2'), D = doc('GK' in T6 ? 'GK' : 'MF_season2', (d) => { d.seed = 'other.1'; d.me.name = '다른이'; });
    const f = (...list) => list.map(([slot, d]) => ({ slot, doc: d }));
    let r = planLoad(f([2, A]), empty());
    check('place: 빈 칸이면 파일에 있던 번호로', r[0].state === 'empty' && toOf(r[0]) === 2);
    r = planLoad(f([2, A]), empty(), { prefer: 3 });
    check('place: 빈 칸에서 불러오면 그 칸에', toOf(r[0]) === 3);
    r = planLoad(f([1, A]), seenOf({ 1: B }));
    check('place: 그 번호가 차 있으면 가장 앞의 빈 칸에', r[0].state === 'empty' && toOf(r[0]) === 2);
    r = planLoad(f([1, A], [2, B], [3, C]), seenOf({ 2: D }), { prefer: 2 });
    check('place: 여럿이면 겹치지 않게', new Set(r.map(toOf).filter(Boolean)).size === r.filter((x) => toOf(x)).length && !r.some((x) => toOf(x) === 2) && r.filter((x) => x.state === 'full').length === 1, r.map((x) => x.state + toOf(x)).join());
    r = planLoad(f([1, A2]), seenOf({ 3: A, 1: B }));
    check('place: 같은 선수가 있으면 그 칸에, 더 나아간 파일을 골라 둔다', r[0].state === 'same' && r[0].at === 3 && toOf(r[0]) === 3 && r[0].options[0].ahead && !r[0].options[1].ahead);
    r = planLoad(f([1, A]), seenOf({ 3: A2 }));
    check('place: 지금 것이 더 나아갔으면 그대로 두기를 골라 둔다', r[0].state === 'same' && toOf(r[0]) === 0 && r[0].options[1].ahead && r[0].options[0].to === 3);
    const later = doc('FW_season2', (d) => { d.wallet.coin += 1; }, AT + 60), draw = doc('FW_season2', (d) => { d.wallet.coin += 1; }, AT);
    check('place: 진행이 같으면 나중에 저장한 쪽, 그것도 같으면 지금 것', toOf(planLoad(f([1, later]), seenOf({ 1: A }))[0]) === 1 && toOf(planLoad(f([1, draw]), seenOf({ 1: A }))[0]) === 0);
    r = planLoad(f([1, doc('FW_season2', null, AT + 999)]), seenOf({ 2: A }));
    check('place: 똑같은 기록이면 아무 데도 쓰지 않는다', r[0].state === 'equal' && r[0].at === 2 && toOf(r[0]) === 0 && r[0].options.length === 1);
    const all = seenOf({ 1: A, 2: B, 3: D });
    r = planLoad(f([1, C]), all);
    check('place: 모두 차 있으면 고르게 하고, 미리 고르지 않는다', r[0].state === 'full' && r[0].options.map((o) => o.kind + o.to).join() === 'swap1,swap2,swap3,skip0' && toOf(r[0]) === 0);
    const E = doc('MF_season2', (d) => { d.seed = 'e.1'; }), two = planLoad(f([1, C], [2, E]), all);
    pickPlace(two, 0, 1); pickPlace(two, 1, 1);
    check('place: 두 선수가 한 칸을 고를 수 없다', toOf(two[0]) === 0 && toOf(two[1]) === 2);
    r = planLoad(f([1, C], [2, B]), all);
    check('place: 파일에 있는 선수의 칸은 다른 선수에게 내주지 않는다', r[1].state === 'equal' && r[0].options.every((o) => o.to !== 2));
    const torn = { ...all, 2: { doc: null, sum: slotSummary(B), err: 'broken' } };
    r = planLoad(f([1, B]), torn);
    check('place: 깨진 칸의 그 선수는 그 칸을 되살린다', r[0].state === 'same' && r[0].options[0].kind === 'mend' && toOf(r[0]) === 2);
    r = planLoad(f([1, C]), torn);
    check('place: 빈 칸이 없고 깨진 칸이 있으면 그 칸을 골라 둔다', r[0].state === 'full' && r[0].options[r[0].pick].kind === 'mend' && toOf(r[0]) === 2);
    r = planLoad(f([1, C]), { ...all, 1: { doc: null, sum: null, err: 'timeout' }, 3: { doc: null, sum: null, err: 'newer' } });
    check('place: 지금 읽을 수 없는 칸 · 더 새 판의 칸은 고를 수 없다', r[0].options.map((o) => o.to).join() === '2,0');
    check('place: 앞섬은 시즌 → 라운드 → 시간 → 레벨 → 때', ahead(doc('FW_season2'), doc('FW_round3')) > 0 && ahead(A2, A) > 0 && ahead(later, A) > 0 && ahead(A, A) === 0 && samePlayer(A, A2) && !samePlayer(A, B));
  },

  merge() {
    const D = defaultSettings(), save = createSave({ storage: memStorage(), bus: createBus() }), cur = () => profileFromSave(save);
    let m = mergeProfile(cur(), PROFILE, D);
    check('merge: 새 기기에는 모두 들어온다', ['records', 'practice', 'arcade', 'dream', 'settings'].every((k) => m.gained.includes(k)) && m.settings.some(([k, v]) => k === 'cameraView' && v === 'close') && !m.set.some(([k]) => k === 'autoTier'), m.gained.join());
    applyProfile(save, m);
    check('merge: 넣은 것이 그대로 읽힌다', same(save.get('records'), PROFILE.records) && same(save.get('practice'), PROFILE.practice) && same(save.get('arcade'), PROFILE.arcade) && same(save.get('dream.0'), PROFILE.dream[0]) && save.settings.cameraView === 'close' && save.settings.tips.intro === true && same(save.get('last'), PROFILE.last));
    m = mergeProfile(cur(), PROFILE, D);
    check('merge: 두 번 불러오면 바뀌는 것이 없다', !m.set.length && !m.settings.length && !m.gained.length, JSON.stringify(m));
    save.set('records', { v: 1, teams: { korea: { w: 12, l: 30, cups: 0 }, brazil: { w: 1, l: 5, cups: 0 }, france: { w: 2, l: 0, cups: 0 } } });
    save.set('practice', { v: 1, drills: { pass: drill(true, 18.2, 1), lob: drill(true, 30, 1) } });
    save.set('arcade', { v: 1, speed: 90, perfect: 9 });
    save.setSetting('volume.music', 0.3); save.setSetting('cameraView', 'broadcast');
    m = mergeProfile(cur(), PROFILE, D); applyProfile(save, m);
    const t = save.get('records').teams, p = save.get('practice').drills;
    check('merge: 전적은 승과 우승이 많은 쪽', same(t.korea, { w: 12, l: 30, cups: 1 }) && same(t.brazil, { w: 1, l: 1, cups: 0 }) && same(t.france, { w: 2, l: 0, cups: 0 }), JSON.stringify(t));
    check('merge: 연습은 빠른 시간 · 많은 횟수 · 해낸 것', same(p.pass, drill(true, 18.2, 3)) && same(p.lob, drill(true, 30, 1)), JSON.stringify(p));
    // 메달을 딴 때 (TOP_SPEC 13.5): 이번 통과의 메달까지만 적고, 다시 금으로 통과하면 금의 때도 바뀐다. 합칠 때는 늦은 쪽
    const lim = getDrill('combo').limitSec, run = (k) => ({ drill: 'combo', status: 'passed', ticks: Math.round(lim * k * 60) }), box = createSave({ storage: memStorage(), bus: createBus() }), at = () => loadPracticeRecords(box).combo.at.join();
    box.set('practice', { v: 1, drills: { combo: drill(true, lim * 0.2, 3), cross: { done: true, bestSec: 9, clears: 1, at: ['x', -3, 5] } } });
    check('medal: 때가 없는 옛 기록은 0 이고 메달은 그대로다', at() === '0,0,0' && medalOf('combo', loadPracticeRecords(box).combo) === 3 && loadPracticeRecords(box).cross.at.join() === '0,0,5');
    recordDrill(box, run(0.9), 100); const bronze = at(); recordDrill(box, run(0.5), 200); const silver = at(); recordDrill(box, run(0.3), 300); const gold = at(); recordDrill(box, run(0.95), 400);
    check('medal: 이번 통과의 메달까지만 때를 적는다', [bronze, silver, gold, at()].join(' ') === '100,0,0 200,200,0 300,300,300 400,300,300', [bronze, silver, gold, at()].join(' '));
    recordDrill(box, { ...run(0.1), short: true }, 900); recordDrill(box, { ...run(0.1), status: 'failed' }, 900);
    check('medal: 30초 해 보기와 실패는 적지 않는다', at() === '400,300,300');
    m = mergeProfile(profileFromSave(box), { ...PROFILE, practice: { v: 1, drills: { combo: { ...drill(true, 30, 1), at: [50, 900, 0] }, guard: { ...drill(true, 9, 1), at: [7, 0, 0] } } } }, D); applyProfile(box, m);
    check('medal: 불러오면 늦은 때가 남는다', at() === '400,900,300' && loadPracticeRecords(box).guard.at.join() === '7,0,0', at());
    check('merge: 최고 기록은 큰 쪽', same(save.get('arcade'), { v: 1, speed: 101, perfect: 9, superSaves: 2, chain: 3 }));
    check('merge: 여기서 바꾼 설정은 건드리지 않는다', save.settings.cameraView === 'broadcast' && save.settings.volume.music === 0.3);
    const deck = (n) => ({ ...PROFILE.dream[0], name: n });
    save.set('dream.0', deck('내 팀'));
    m = mergeProfile(cur(), PROFILE, D); applyProfile(save, m);
    check('merge: 드림팀은 빈자리에', save.get('dream.0').name === '내 팀' && same(save.get('dream.1'), PROFILE.dream[0]) && m.left === 0);
    save.set('dream.2', deck('셋째'));
    m = mergeProfile(cur(), { ...PROFILE, dream: [deck('넷째'), null, deck('셋째')] }, D);
    check('merge: 빈자리가 없으면 넣지 않고 몇 개인지 말한다', m.left === 1 && !m.set.some(([k]) => k.startsWith('dream')));
    save.set('cup', { v: 1, kind: 'none' });
    m = mergeProfile(cur(), { ...PROFILE, cup: { v: 1, kind: 'cup', teams: Array(8).fill('x'), rounds: [], round: 0 } }, D);
    check('merge: 여기서 그만둔 컵을 되살리지 않는다', !m.set.some(([k]) => k === 'cup'));
    check('merge: 이상한 것이 와도 던지지 않는다', [null, 3, {}, { records: 5, practice: { drills: [] }, dream: 'x', settings: null }, { records: { teams: { a: 1 } }, practice: { drills: { a: null } }, dream: [1, {}] }].every((x) => { try { mergeProfile(cur(), x, D); return true; } catch { return false; } }));
  },

  async store() {
    // 한 기기에서 저장 → 다른 기기에서 불러오기
    const a = await device();
    await a.store.survey();
    await a.store.write('career.1', migrate(T6.FW_season2).doc); await a.store.write('career.2', migrate(T6.DF_round3).doc);
    applyProfile(a.save, mergeProfile(profileFromSave(a.save), PROFILE, defaultSettings()));
    const st = migrate(T6.FW_season2).doc; st.wallet.coin += 11;
    const w = await a.box.saveNow('career.1', st);
    check('store: 저장하기가 정말로 쓴다', w.ok && JSON.parse(a.ls.m.get('herokick.doc.career.1')).doc.wallet.coin === st.wallet.coin && JSON.parse(a.ls.m.get('herokick.doc.profile')).doc.records.teams.korea.w === 9 && a.store.savedAt('career.1') > 0);
    const text = packSave(HEAD, await a.box.pack());
    const got = read(text);
    check('store: 파일에 모든 칸과 기록이 있다', got.ok && !got.lost && got.careers.length === 2 && sameDoc(got.careers[0].doc, migrate(st).doc) && got.docs.profile.records.teams.korea.w === 9 && got.docs.profile.settings.cameraView === 'close');
    for (const [name, ls] of [['새 기기', memStorage()], ['저장이 막힌 창', null]]) {
      const b = await device(ls), rows = planLoad(got.careers, await survey(b.store)), r = await b.box.bring(rows, got, b.box.gain(got.docs.profile));
      const seen = await survey(b.store);
      check(`store: ${name}에서 불러오면 그대로 이어진다`, r.ok && r.done.length === 2 && sameDoc(seen[1].doc, got.careers[0].doc) && sameDoc(seen[2].doc, got.careers[1].doc) && b.save.settings.cameraView === 'close' && b.store.slots()[1].name === st.me.name, JSON.stringify(r));
      const again = planLoad(got.careers, seen);
      check(`store: ${name}에서 두 번 불러오면 바뀌는 것이 없다`, again.every((x) => x.state === 'equal') && !b.box.gain(got.docs.profile).gained.length);
    }
    // 되돌리기
    const c = await device();
    await c.store.survey();
    const now = migrate(T6.MF_season2).doc, C = migrate(T6.FW_season2).doc;
    await c.store.write('career.1', now);
    let r = await c.store.replace('career.1', C);
    check('store: 바뀐 칸의 선수가 남아 있다', r.ok && r.kept && sameDoc(migrate(await c.store.oldOf('career.1')).doc, migrate((await survey(c.store))[1].doc.me.name === C.me.name ? seal('career.1', now, 1, 1, 1) : C).doc) && (await c.store.oldOf('career.1')).me.name === now.me.name);
    check('store: 백업(.bak)은 새 선수의 것이다', JSON.parse(c.ls.m.get('herokick.doc.career.1.bak')).doc.me.name === C.me.name);
    r = await c.store.replace('career.1', await c.store.oldOf('career.1'));
    check('store: 되돌리면 그 선수가 돌아오고, 다시 바꿀 수도 있다', r.ok && (await c.store.read('career.1')).doc.me.name === now.me.name && (await c.store.oldOf('career.1')).me.name === C.me.name);
    const d2 = await device(c.ls);
    check('store: 창을 닫았다 열어도 되돌릴 수 있다', (await d2.store.oldOf('career.1')).me.name === C.me.name);
    await d2.store.read('career.1'); await d2.store.remove('career.1');
    check('store: 칸을 비우면 남겨 둔 것도 지운다', !(await d2.store.oldOf('career.1')) && !c.ls.m.has('herokick.doc.career.1.bak'));
    // 자리가 없다 · 경기 중
    const e = await device(); await e.store.survey(); await e.store.write('career.1', now); e.ls.full = true;
    r = await e.store.replace('career.1', C);
    check('store: 있던 선수를 남기지 못하면 바꾸지 않는다', !r.ok && r.err === 'space'); e.ls.full = false;
    check('store: 그때 칸은 그대로다', (await e.store.read('career.1')).doc.me.name === now.me.name);
    e.ls.full = true; const no = await e.box.saveNow('career.1', now); e.ls.full = false;
    check('store: 쓰지 못했으면 저장했다고 하지 않는다', !no.ok && no.err === 'space');
    e.store.hold(true); r = await e.store.replace('career.1', C); const k = await e.box.saveNow('career.1', now); e.store.hold(false);
    check('store: 경기 중에는 저장도 불러오기도 하지 않는다', r.err === 'match' && !k.ok && k.err === 'match');
    // 깨진 칸
    const ls = memStorage({ 'herokick.doc.career.1': '{"v":1,"doc":{"fmt":"herokick-career","v":1,"rev":3' }), g = await device(ls);
    const s1 = (await survey(g.store))[1];
    r = await g.store.replace('career.1', C);
    check('store: 깨진 칸에도 넣을 수 있고 원본은 남는다', s1.err === 'broken' && r.ok && (await g.store.read('career.1')).doc.me.name === C.me.name && ls.m.has('herokick.doc.career.1.broken'));
    // 쓰지 못한 것까지 파일에
    const h = await device(); await h.store.survey(); await h.store.write('career.1', now); const newer = migrate(T6.MF_season2).doc; further(newer);
    const f = read(packSave(HEAD, await h.box.pack({ 'career.1': newer })));
    check('store: 쓰지 못한 진행도 파일에는 담긴다', f.careers[0].doc.season.round === newer.season.round);
    // 파일에 담아 온 저장 (한 파일 게임)
    globalThis.localStorage = memStorage();
    const q = await device(), code = encodeText('career.1', seal('career.1', now, 1, 1, AT));
    await q.store.survey(); await q.store.write('career.2', newer);
    check('store: 담아 온 저장보다 더 뛴 선수가 있으면 넣지 않는다', !(await carry(q.store, [code])).length && !(await q.store.read('career.1')).doc);
    globalThis.localStorage = memStorage();
    const q2 = await device(); const x = await carry(q2.store, [code]);
    check('store: 담아 온 저장은 빈 칸에 한 번만', x.length === 1 && x[0].n === 1 && !(await carry(q2.store, [code])).length);
    delete globalThis.localStorage;
  },

  async broken() {
    const N = [1, 2, 3], was = (n) => '원래' + n, inc = (n) => '파일' + n;
    const file = read(pack(Object.fromEntries(N.map((n) => ['career.' + n, seal('career.' + n, named(['FW_round3', 'MF_round3', 'DF_round3'][n - 1], inc(n), 200 + n), 1, 5, AT)]))));
    const pickAll = (rows) => { rows.forEach((r, i) => pickPlace(rows, i, i)); return rows; };
    /** 세 칸이 찬 기기. db = 계정 저장이 있는 앱 */
    const full = async (db) => { const h = db ? account() : null, d = await device(memStorage(), h, db ? { readMs: 60 } : {}); await d.store.survey(); for (const n of N) await d.store.write('career.' + n, named(['FW_season2', 'MF_season2', 'DF_season2'][n - 1], was(n), 100 + n)); await d.store.flush(); return { ...d, h, back: h || d.ls, key: (id) => (h ? id : 'herokick.doc.' + id) }; };
    for (const db of [false, true]) {
      const T = db ? '계정 저장' : '이 기기의 저장';
      // 세 선수를 넣다가 두 번째에서 막히고, 같은 단추를 다시 누른다
      for (const again of ['같은 계획으로', '다시 놓아 보고']) {
        const d = await full(db); let seen = await survey(d.store), rows = pickAll(planLoad(file.careers, seen));
        d.back.stop = (k) => k === d.key('career.2');
        const a = await d.box.bring(rows, file, null); d.back.stop = null;
        if (again === '다시 놓아 보고') {
          seen[1] = slotOf(rows[0].doc); const old = rows; rows = keepPicks(planLoad(file.careers, seen), rows);
          check(`broken: ${T}: 막힌 뒤 다시 놓아 보면 들어간 칸은 그대로 두고 나머지의 고른 것은 남는다`, rows[0].state === 'equal' && toOf(rows[0]) === 0 && toOf(rows[1]) === 2 && toOf(rows[2]) === 3);
          const moved = keepPicks(planLoad(file.careers, seen), old, 2);
          check(`broken: ${T}: 다른 창이 바꾼 칸은 다시 고르게 한다`, toOf(moved[1]) === 0 && toOf(moved[2]) === 3);
        }
        const mid = [await reach(d.store, 1), await reach(d.store, 2)];
        const b = await d.box.bring(rows, file, null), end = await Promise.all(N.map((n) => reach(d.store, n)));
        check(`broken: ${T}: 두 번째 선수에서 막히면 첫 선수만 들어가 있다 (${again})`, !a.ok && a.at === 2 && a.done.length === 1 && same(mid, [[inc(1), was(1)], [was(2), null]]), JSON.stringify([a, mid]));
        check(`broken: ${T}: 다시 누르면 남은 선수만 넣고, 세 칸 모두 원래 선수로 되돌릴 수 있다 (${again})`, b.ok && same(end, N.map((n) => [inc(n), was(n)])), JSON.stringify(end));
      }
      // 똑같은 것을 또 넣어도 되돌릴 선수를 덮지 않는다
      { const d = await full(db); await d.store.replace('career.1', file.careers[0].doc); const r = await d.store.replace('career.1', file.careers[0].doc); check(`broken: ${T}: 이미 있는 것을 또 넣으면 아무것도 쓰지 않는다`, r.ok && r.same && same(await reach(d.store, 1), [inc(1), was(1)])); }
      // 되돌리기의 본 쓰기만 막힌다 → 다시 열어 본다 → 다시 누른다
      { const d = await full(db); await d.store.replace('career.1', file.careers[0].doc);
        d.back.stop = (k) => k === d.key('career.1'); const r = await d.store.replace('career.1', await d.store.oldOf('career.1')); d.back.stop = null;
        const here = await reach(d.store, 1), e = await device(d.ls, d.h), later = await reach(e.store, 1), other = db ? await reach((await device(memStorage(), d.h)).store, 1) : later;
        check(`broken: ${T}: 되돌리다 막혀도 칸은 그대로고 불러오기 전의 선수가 남아 있다`, !r.ok && [here, later, other].every((x) => same(x, [inc(1), was(1)])), JSON.stringify([r.err, here, later, other]));
        const x = await e.store.replace('career.1', await e.store.oldOf('career.1')); check(`broken: ${T}: 다시 누르면 돌아온다`, x.ok && same(await reach(e.store, 1), [was(1), inc(1)])); }
      // 그 사이 다른 창이 그 칸으로 경기를 했다
      { const d = await full(db); await d.store.replace('career.1', file.careers[0].doc); const old = await d.store.oldOf('career.1');
        const w2 = await device(db ? memStorage() : d.ls, d.h), on = (await w2.store.read('career.1')).doc; further(on); await w2.store.write('career.1', on);
        const r = await d.store.replace('career.1', old), cur = (await d.store.read('career.1')).doc;
        check(`broken: ${T}: 다른 창이 쓴 칸은 건드리지 않고, 새 기록과 되돌릴 선수가 모두 남는다`, !r.ok && r.err === 'conflict' && cur.season.round === on.season.round && same(await reach(d.store, 1), [inc(1), was(1)]), JSON.stringify([r, await reach(d.store, 1)]));
        const x = await d.store.replace('career.1', old); check(`broken: ${T}: 보고 나서 다시 누르면 된다`, x.ok && same(await reach(d.store, 1), [was(1), inc(1)])); }
      // 쓰기를 k 번만 하고 창이 꺼진다: 불러오기에서도 되돌리기에서도 어느 걸음에서든 그 칸의 선수와 되돌릴 선수가 남는다
      for (const undo of [false, true]) {
        const lost = []; let cuts = 0;
        for (let k = 0; k < 14; k++) {
          const d = await full(db); if (undo) await d.store.replace('career.1', file.careers[0].doc);
          const [now, before] = await reach(d.store, 1); await d.store.flush();
          let left = k; const cut = () => (left > 0 ? (left--, false) : true); d.ls.stop = cut; if (d.h) d.h.stop = cut;
          const r = await d.store.replace('career.1', undo ? await d.store.oldOf('career.1') : file.careers[0].doc); await d.store.flush();
          d.ls.stop = null; if (d.h) d.h.stop = null;
          if (!r.ok) cuts++;
          const e = await device(d.ls, d.h), got = await reach(e.store, 1);
          if (!got.includes(now) || (undo && !got.includes(before)) || (r.ok && got[0] === now)) lost.push([k, r.ok, got]);
        }
        check(`broken: ${T}: ${undo ? '되돌리기' : '불러오기'}가 어느 쓰기에서 끊겨도 잃는 선수가 없다`, !lost.length && cuts > 0 && cuts < 14, JSON.stringify([cuts, lost]));
      }
    }
    // 계정: 썼는데 답이 오지 않았다 → 다시 누름 · 다시 열기
    for (const again of [true, false]) {
      const d = await full(true); await d.store.replace('career.1', file.careers[0].doc);
      d.h.land = (id) => id === 'career.1'; const r = await d.store.replace('career.1', await d.store.oldOf('career.1')); d.h.land = null;
      const e = again ? d : await device(d.ls, d.h); if (again) await e.store.replace('career.1', named('FW_season2', was(1), 101)); const got = await reach(e.store, 1);
      check(`broken: 답을 못 받은 되돌리기가 실은 들어갔어도 두 선수가 모두 있다 (${again ? '다시 누름' : '다시 열기'})`, r.err === 'timeout' && same(got, [was(1), inc(1)]), JSON.stringify([r.err, got]));
    }
    // 되돌리기가 막힌 뒤 하던 선수로 더 뛰었다: 되돌릴 선수는 여전히 불러오기 전의 선수다
    { const d = await full(true); await d.store.replace('career.1', file.careers[0].doc); d.h.stop = (id) => id === 'career.1'; await d.store.replace('career.1', await d.store.oldOf('career.1')); d.h.stop = null;
      const on = (await d.store.read('career.1')).doc; further(on); await d.store.write('career.1', on); check('broken: 막힌 뒤 더 뛰어도 되돌릴 선수는 그대로다', same(await reach(d.store, 1), [inc(1), was(1)])); }
    // 깨진 칸에 넣다가 막히면 깨진 칸 그대로다
    { const ls = memStorage({ 'herokick.doc.career.1': '{"v":1,"doc":{"fmt":"herokick-career","v":1,"rev":3' }), g = await device(ls); await survey(g.store); ls.stop = (k) => k === 'herokick.doc.career.1'; const r = await g.store.replace('career.1', file.careers[0].doc); ls.stop = null;
      const st = g.store.state('career.1'); check('broken: 깨진 칸에 넣다가 막히면 빈 칸이 되지 않는다', !r.ok && st.state === 'blocked' && st.err === 'broken' && ls.m.has('herokick.doc.career.1') && ls.m.has('herokick.doc.career.1.broken')); }
    // 담을 때 한 칸이 읽히지 않으면 한 번 더 읽어 보고, 그래도 안 되면 그 줄이 없다
    { const d = await full(true), at = (list) => list.filter((x) => x.startsWith('HK1.career.')).map((x) => x[11]).join(''); let n = 0;
      const e = await device(memStorage(), d.h); d.h.noGet = (id) => id === 'career.2' && ++n === 1; await e.store.survey(); const a = at(await e.box.pack());
      const f = await device(memStorage(), d.h); d.h.noGet = (id) => id === 'career.2'; await f.store.survey(); const b = at(await f.box.pack()); d.h.noGet = null;
      check('broken: 읽히지 않는 칸은 파일에 없고, 막힌 칸으로 남아 있다', a === '123' && b === '13' && f.store.state('career.2').err === 'read', JSON.stringify([a, b])); }
  },

  async versions() {
    check('versions: 두 사슬이 나란하다 (store_migrate.js 의 career 와 career/state.js)', SCHEMA.career.v === ST.VERSION, `${SCHEMA.career.v} · ${ST.VERSION}`);
    for (const [k, S] of Object.entries(SCHEMA)) check(`versions: ${k} 의 1판부터 ${S.v}판까지 올리는 함수가 모두 있다`, Array.from({ length: S.v - 1 }, (_, i) => S.steps[i + 1]).every((f) => typeof f === 'function'));
    const files = fs.readdirSync(DIR).filter((x) => /^file_.*\.txt$/.test(x)).sort();
    check('versions: 시험판 6 · 7 · 8 · 9 · 10 의 저장 파일이 있다', ['file_t6.txt', 'file_t7.txt', 'file_t8.txt', 'file_t9.txt', 'file_t90.txt', 'file_t10.txt'].every((f) => files.includes(f)), files.join());
    for (const f of files) {
      const text = fs.readFileSync(path.join(DIR, f), 'utf8'), tag = 'versions: ' + f;
      // 게임의 코드를 쓰지 않고 적힌 그대로 꺼낸다
      const raw = [...text.matchAll(/^HK1\.((?:career\.\d)|profile)\.([\w-]+)\.[0-9a-f]{8}$/gm)].map((m) => [m[1], JSON.parse(Buffer.from(m[2], 'base64url').toString('utf8'))]);
      const r = read(text);
      check(`${tag} 이 열린다`, r.ok && !r.lost && r.careers.length === raw.filter(([id]) => id !== 'profile').length, JSON.stringify([r.err, r.lost]));
      if (!r.ok) continue;
      const b = await device(), plan = b.box.gain(r.docs.profile), w = await b.box.bring(planLoad(r.careers, await survey(b.store)), r, plan), seen = await survey(b.store);
      check(`${tag} 을 빈 기기에 넣는다`, w.ok && w.done.length === r.careers.length);
      /** 옛 문서의 잎(값) 하나하나가 새 문서의 같은 자리에 같은 값으로 있는가. 겉봉은 뺀다 */
      const lost = (a, c, at = '') => (a && typeof a === 'object' ? Object.keys(a).flatMap((k) => (at === '' && ['v', 'rev', 'updatedAt', 'sum', 'fmt', 'slots'].includes(k) ? [] : lost(a[k], c == null ? undefined : c[k], at + '.' + k))) : Object.is(a, c) ? [] : [at]);
      // 새 리그가 열린 판: 아는 리그의 수(need)가 오르고, 시즌이 끝난 화면의 제안 가운데 그 리그로 자리를 바꿔 갈 구단의 것만 다른 구단이 대신한다 (transfer.js 의 _reseat)
      const moved = (d, b) => { const o = (d.season && d.season.end && d.season.end.offers) || [], go = o.length ? swaps(b).flatMap((m) => [[m.up, m.to], [m.down, m.from]]) : []; return o.flatMap((x, i) => (go.some(([c, l]) => c === x.club && getLeague(l).tier !== x.tier) ? ['id', 'club', 'rank'].map((k) => `.season.end.offers.${i}.${k}`) : [])); };
      for (const [id, d] of raw) {
        if (id === 'profile') {
          const p = profileFromSave(b.save), out = lost({ ...d, autoTier: null, migratedFrom: undefined }, { ...p, autoTier: null, migratedFrom: undefined });
          check(`${tag} profile: 기록 · 드림팀 · 연습 · 설정이 모두 그대로`, !out.length, out.slice(0, 6).join());
          continue;
        }
        // 시험판 6 의 저장이 아직 뛰지 않은 라운드에 있으면 미션 셋만 새것으로 바뀐다 (CAREER_SPEC 6.5 저장, compat_proof 가 본다). 그 세 값 말고는 하나도 달라지면 안 된다. 11.1 부터는 몸을 다시 정할 권리(me.rebuild)도 0 에서 1 이 된다 (GROW_SPEC 9.4). 아는 단계(need)는 이 앱의 단계로 오른다
        const turn = d.quest === undefined && d.season && !d.season.end && d.season.tries === 0;
        const n = Number(id.slice(-1)), all = lost(d, seen[n].doc).filter((at) => !(at === '.need' && d.need < ST.LEVEL && seen[n].doc.need === ST.LEVEL) && !(moved(d, seen[n].doc).includes(at))).filter((at) => !(ST.LEVEL >= 5 && at === '.me.rebuild')), out = turn ? all.filter((at) => !/^\.season\.missions\.(match\.[012]|pick)$/.test(at)) : all;
        check(`${tag} ${id} (${d.me.name}): 적힌 값 ${JSON.stringify(d).length} 자가 ${turn ? '이번 라운드의 미션 셋 말고는 ' : ''}모두 그대로`, !out.length && (!turn || seen[n].doc.season.missions.match.every((x) => /^N/.test(x))), out.slice(0, 6).join());
        check(`${tag} ${id}: 규칙에 맞는 선수다`, ST.validateCareer(seen[n].doc).ok);
      }
    }
    // 앞날의 저장 (15.5): 시험판 11 · 12 의 칸도 파일과 코드를 지나 글자까지 그대로다 (바로 연 것과 견준다: 새 리그가 열린 판에서는 그 리그의 칸만 더해진다)
    for (const [k, d] of ['next.json', 'next2.json'].flatMap((f) => Object.entries(JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8'))))) {
      const r = readSave(pack({ 'career.1': seal('career.1', d, 1, 7, AT) }), { schema: SCHEMA, career: ST.migrate });
      check(`versions: 앞날의 저장 ${k} 이 파일을 지나도 그대로`, r.ok && !r.lost && same({ ...r.careers[0].doc, rev: d.rev, updatedAt: d.updatedAt, sum: d.sum }, ST.migrate(d).doc), JSON.stringify([r.err, r.lost]));
    }
    // 시험판 11 의 칸을 모두 채운 저장 (GROW_SPEC 9장): 파일과 코드를 지나도 글자까지 같고, 다시 열어도 고칠 것이 없다. SHIP_ALL=grow 로 돌리면 그 판의 규칙으로 본다
    for (const [k, d0] of Object.entries(JSON.parse(fs.readFileSync(path.join(DIR, 'next2.json'), 'utf8')))) {
      const d = migrate(d0).doc; Object.assign(d.train, { hand: 30, rec: { d_aim: 9999, d_wall: 0 } }); Object.assign(d.me.look, { brow: 2, tint: 3, sock: 1, beard: 3, acc: 9 }); d.me.sp.cry = 12; if (ST.LEVEL >= 5) d.me.body = { at: d.me.attr.slice() };
      const r = read(pack({ 'career.2': seal('career.2', d, 1, 7, AT) })), x = r.ok && r.careers[0].doc, b = await device(), w = x && await b.box.bring(planLoad(r.careers, await survey(b.store)), r, null), y = w && w.ok && (await survey(b.store))[2];
      check(`versions: 새 칸을 모두 채운 저장 ${k} 이 파일과 빈 기기를 지나도 그대로`, x && [x, y && y.doc].every((z) => z && same({ ...z, rev: 0, updatedAt: 0, sum: '' }, { ...d, rev: 0, updatedAt: 0, sum: '' })) && !migrate(x).fixed.length, JSON.stringify([r.err, r.lost, w && w.err, y && y.err]));
    }
    // 앞의 앱은 이 판의 파일을 통째로 돌려보낸다: 다른 칸의 옛 저장이 함께 있어도 그렇다 (9.5)
    for (let level = 1; level < SCHEMA.career.level; level++) {
      const S1 = { ...SCHEMA, career: { ...SCHEMA.career, level } }, now = doc('FW_season2'), old = { ...T6.DF_round3 };
      check(`versions: 단계 ${level} 의 앱은 이 판의 파일을 newer 로 돌려보낸다`, readSave(pack({ 'career.1': now, 'career.2': seal('career.2', old, 1, 5, AT) }), { schema: S1 }).err === 'newer');
    }
    // 단계가 낮은 앱 (TOP_SPEC 15.4): 버전이 같아도 모르는 리그가 든 파일은 통째로 돌려보낸다. 저장을 쓰는 판은 언제나 제 단계를 적는다
    const now3 = readSave(fs.readFileSync(path.join(DIR, 'file_t9.txt'), 'utf8'), { schema: SCHEMA, career: ST.migrate });
    check('versions: 올린 저장에 단계(need)가 적힌다', now3.ok && now3.careers.every((c) => c.doc.v === SCHEMA.career.v && c.doc.need === SCHEMA.career.level && ST.LEVEL === SCHEMA.career.level));
    const high = { ...now3.careers[0].doc, need: SCHEMA.career.level + 1 }; high.sum = sumOf(high);
    const topped = pack({ 'career.1': high });
    check('versions: 단계가 높은 파일은 newer', read(topped).err === 'newer', String(read(topped).err));
    check('versions: 단계를 아는 앱에서는 같은 파일이 열린다', readSave(topped, { schema: { ...SCHEMA, career: { ...SCHEMA.career, level: SCHEMA.career.level + 1 } } }).ok);
    // 뒷날의 판: 사슬이 한 칸 늘어도 옛 파일이 올라온다
    const V = SCHEMA.career.v, S2 = { ...SCHEMA, career: { v: V + 1, steps: { ...SCHEMA.career.steps, [V]: (d) => ({ ...d, extra: 1 }) } }, profile: { v: 2, steps: { 1: (d) => ({ ...d, more: 1 }) } } };
    const up = readSave(fs.readFileSync(path.join(DIR, 'file_t7.txt'), 'utf8'), { schema: S2 });
    check('versions: 다음 판에서 모양이 바뀌어도 사슬을 타고 올라온다', up.ok && up.careers.every((c) => c.doc.v === V + 1 && c.doc.extra === 1) && up.docs.profile.v === 2 && up.docs.profile.more === 1);
  },
};

if (process.argv.includes('--make')) {
  const name = process.argv[process.argv.indexOf('--make') + 1], file = path.join(DIR, `file_${name}.txt`);
  if (fs.existsSync(file)) { console.log(file, '이미 있다. 표본은 고치지 않는다'); process.exit(1); }
  const e = (id, d) => encodeText(id, seal(id, d, 1, 7, AT));
  // 시험판 6 에는 저장 파일이 없었다: 그 판이 만든 문서(t6.json)를 그 판의 '코드로 내보내기' 그대로 두 줄. 그 뒤로는 저장하기가 만드는 파일의 모양이다
  if (name === 't6') fs.writeFileSync(file, e('career.1', T6.FW_season2) + '\n' + e('career.2', T6.DF_round3) + '\n');
  else {
    const a = await device();
    await a.store.survey();
    // 시험판 9 부터는 그 판의 표본(saves/<이름>.json)에서 담는다: 상점과 후원이 든 핫케이크의 시즌 끝 · 킥오프한 저장 · 둘째 시즌. 세 칸의 씨앗이 서로 다른 셋이다 (같으면 같은 선수로 읽는다)
    const own = path.join(DIR, name + '.json'), up = fs.existsSync(own) ? JSON.parse(fs.readFileSync(own, 'utf8')) : {}, rich = up.T3_shop_end && up.DF_kickoff && up.MF_season2;
    for (const [n, k] of rich ? [[1, 'T3_shop_end'], [2, 'DF_kickoff'], [3, 'MF_season2']] : [[1, 'FW_season2'], [2, 'DF_kickoff'], [3, 'MF_seasonend']]) await a.store.write('career.' + n, migrate((rich ? up : T6)[k]).doc);
    applyProfile(a.save, mergeProfile(profileFromSave(a.save), PROFILE, defaultSettings()));
    await a.box.saveNow();
    fs.writeFileSync(file, packSave(HEAD, await a.box.pack()));
  }
  console.log(file, Math.round(fs.statSync(file).size / 1024) + ' KB');
  process.exit(0);
}

const only = process.argv.slice(2).filter((x) => !x.startsWith('-'));
for (const [name, fn] of Object.entries(parts)) {
  if (only.length && !only.includes(name)) continue;
  const p0 = pass, f0 = fail;
  try { await fn(); } catch (e) { check(name + ': 끝까지 돈다', false, e.stack.split('\n').slice(0, 4).join(' | ')); }
  console.log(`${name.padEnd(9)} PASS ${pass - p0}  FAIL ${fail - f0}`);
}
console.warn = quiet;
console.log(`file_proof: PASS ${pass}  FAIL ${fail}`);
process.exit(fail || !pass ? 1 : 0);
