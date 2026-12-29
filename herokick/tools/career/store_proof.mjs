// tools/career/store_proof.mjs — 저장(src/core/store.js)의 증명 (docs/CAREER_SPEC.md 13장 · 15.5). 담당 tools.
//   node tools/career/store_proof.mjs            전부 (몇 초)
//   node tools/career/store_proof.mjs rules      묶음 하나: code · backends · rules · conflict · recover · upgrade · sent10 · migrate · wire · lost · fuzz
// 호스트 db 는 가짜다. 진짜 호스트가 돌려주는 모양은 배포 담당이 확인해야 한다 (docs/career/HOOKUP.md 의 저장 절).

import { openStore } from '../../src/core/store.js';
import { canonical, decodeText, encodeText, seal, sumOf, faultOf } from '../../src/core/store_code.js';
import { SCHEMA, cupFromSave, cupToLegacy, migrateDoc, settingsDiff, slotSummary } from '../../src/core/store_migrate.js';
import { gameStore } from '../../src/core/store_wire.js';
import { createSave } from '../../src/core/save.js';
import { createBus } from '../../src/core/bus.js';
import { makeRng, rand, randInt } from '../../src/core/rng.js';
import { loadData } from '../../src/data/index.js';
import * as T from '../../src/ui/tournament.js';
import * as D from '../../src/ui/dreamteam.js';
import * as SIM from '../../src/sim/index.js';
import fs from 'node:fs';

let pass = 0;
let fail = 0;
function check(name, ok, info = '') {
  if (ok) pass += 1; else fail += 1;
  if (!ok || process.argv.includes('-v')) console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${info ? ' — ' + info : ''}`);
}
const same = (a, b) => canonical(JSON.parse(JSON.stringify(a))) === canonical(JSON.parse(JSON.stringify(b)));
const tick = () => new Promise((r) => { setImmediate(r); });

// ── 가짜들 ────────────────────────────────────────────────────────────────────

function memStorage(init = {}) {
  const m = new Map(Object.entries(init));
  return {
    m, full: false,
    getItem(k) { return m.has(k) ? m.get(k) : null; },
    setItem(k, v) { if (this.full) throw new Error('QuotaExceededError'); m.set(k, String(v)); },
    removeItem(k) { m.delete(k); },
  };
}

/** 호스트 db 흉내. shape: 돌려주는 모양, strict: 겹친 배열을 거절하고 열쇠 순서를 뒤집는 저장소 */
function fakeHost({ shape = 'snap', strict = true, uid = 'u-77', data = new Map() } = {}) {
  const host = { data, gets: [], sets: [], failGet: null, failSet: null, hangGet: false, lateSet: false, flaky: 0, cachedNone: 0, active: 0, maxActive: 0 };
  const nested = (v, inArr) => (Array.isArray(v) ? inArr || v.some((x) => nested(x, true)) : v && typeof v === 'object' ? Object.values(v).some((x) => nested(x, false)) : false);
  const shuffle = (v) => (Array.isArray(v) ? v.map(shuffle) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).reverse().map(([k, x]) => [k, shuffle(x)])) : v);
  // 실제 계약(0.2.111, describe_capabilities db): db.doc(경로) 는 짝수 칸이 아니면 던진다 · get() → 얼린 스냅숏 { id, exists: 참거짓, data(), metadata }
  const freeze = (v) => { if (v && typeof v === 'object') { Object.values(v).forEach(freeze); Object.freeze(v); } return v; };
  const get = async (path) => {
      host.gets.push(path);
      await tick();
      if (host.hangGet) await new Promise(() => {});
      if (host.failGet) throw host.failGet;
      if (host.flaky > 0) { host.flaky -= 1; throw Object.assign(new Error('busy'), { code: 'unavailable' }); }
      const v = data.has(path) ? shuffle(JSON.parse(data.get(path))) : undefined;
      const id = path.split('/').pop();
      if (host.cachedNone > 0) { host.cachedNone -= 1; return freeze({ id, exists: false, data: () => undefined, metadata: { fromCache: true, hasPendingWrites: false } }); }
      if (shape === 'snap') return freeze({ id, exists: v !== undefined, data: () => freeze(v), metadata: { fromCache: false, hasPendingWrites: false } });
      if (shape === 'plain') return v;
      if (shape === 'snapfn') return { exists: () => v !== undefined, data: () => v };
      if (shape === 'throws') { if (v === undefined) throw Object.assign(new Error('nope'), { code: 'not-found' }); return v; }
      return v;
  };
  const set = async (path, value) => {
      host.sets.push(path);
      host.active += 1; host.maxActive = Math.max(host.maxActive, host.active);
      await tick();
      host.active -= 1;
      if (host.failSet) throw host.failSet;
      if (!value || typeof value !== 'object' || Array.isArray(value)) throw Object.assign(new Error('body'), { code: 'invalid_argument' });
      if (JSON.stringify(value).length > 256 * 1024) throw Object.assign(new Error('too large'), { code: 'invalid_argument' });
      if (strict && nested(value, false)) throw new Error('nested arrays are not supported');
      data.set(path, JSON.stringify(value));
      if (host.lateSet) await new Promise(() => {});
  };
  const db = Object.freeze({
    doc(path) {
      const seg = String(path).split('/');
      if (seg.length % 2 || seg.some((x) => !/^[\w.~:@+-]+$/.test(x) || x === '.' || x === '..')) throw new TypeError('bad document path: ' + path);
      return { id: seg[seg.length - 1], path, get: () => get(path), set: (v) => set(path, v) };
    },
  });
  host.claude = { use: async (name) => (name === 'db' ? db : name === 'user' ? { id: async () => uid } : null) };
  host.at = (id) => `data/users/${uid}/${id}`;
  host.docOf = (id) => { const v = data.get(host.at(id)); return v ? JSON.parse(JSON.parse(v).json) : null; };
  return host;
}

/** 손으로 돌리는 시계 */
function fakeTimers() {
  const q = new Map();
  let n = 0;
  let t = 0;
  return {
    setTimer(fn, ms) { q.set(++n, { fn, at: t + ms }); return n; },
    clearTimer(i) { q.delete(i); },
    async advance(ms) { t += ms; for (const [i, x] of [...q]) if (x.at <= t) { q.delete(i); x.fn(); } for (let i = 0; i < 6; i++) await tick(); },
    pending: () => q.size,
  };
}

let clock = 1798761600000;
const now = () => (clock += 1000);

/** 13.6 의 예를 진짜 크기로 부풀린 커리어 문서 (내용만, 겉봉 없음) */
function career(round = 4, extra = {}) {
  const tables = {};
  const leagues = {};
  for (let i = 0; i < 16; i++) {
    tables['lg_' + i] = Array.from({ length: i < 12 ? 8 : 12 }, (_, k) => [k % 8, 1, 2, 9 + k, 4 + i]);
    leagues['lg_' + i] = { clubs: Array.from({ length: i < 12 ? 8 : 12 }, (_, k) => `lg_${i}_club_${k}`), drift: Array.from({ length: 12 }, (_, k) => (k % 5) - 2) };
  }
  return {
    seed: 482913377, rng: { gen: 91822, sim: 7731, shop: 5120, offer: 311, news: 87 }, playMin: 133.4,
    me: { name: '한결', nameEn: 'HANGYEOL', no: 10, nation: 'kor', role: 'FW', h: 178, w: 72, look: { skin: 2, face: 0, hair: 1, hairCol: 0, beard: 0, boots: 0 }, lv: 14, attr: [61, 30, 48, 66, 58, 41, 33, 55, 37, 22, 40, 10, 39] },
    club: { id: 'kr4_jinju', tier: 2 }, season: { n: 3, round, tries: 0, my: { rateSum: 29.6 }, tables }, leagues,
    news: Array.from({ length: 60 }, (_, i) => ({ fmt: 'N1', tpl: i % 7, s: 2, slots: { from: 'kr6_mangwon', club: 'kr5_mapo', stat: `${i}경기 6골`, line: '골목에서 자란 공격수가 새 유니폼을 입었다.' } })),
    history: [{ s: 1, club: 'kr6_mangwon', tier: 0, rank: 2, m: 7, g: 6, a: 3, rate: 7.2 }], ...extra,
  };
}

const quiet = console.warn;
console.warn = () => {};

// ── 묶음 ──────────────────────────────────────────────────────────────────────

const parts = {
  async code() {
    const doc = seal('career.1', career(), 1, 128, 1798761600);
    const text = encodeText('career.1', doc);
    const back = decodeText(text);
    check('code: 문서 → 코드 → 문서가 똑같다', back.ok && back.docId === 'career.1' && same(back.doc, doc), `${JSON.stringify(doc).length} 자 → 코드 ${text.length} 자`);
    const flip = (v) => (Array.isArray(v) ? v.map(flip) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).reverse().map(([k, x]) => [k, flip(x)])) : v);
    check('code: 열쇠 순서를 뒤집어도 확인 값이 같다', sumOf(flip(doc)) === doc.sum && !faultOf('career.1', flip(doc)));
    check('code: rev · updatedAt 은 확인 값에 들지 않는다', sumOf({ ...doc, rev: 9, updatedAt: 1 }) === doc.sum);
    const wrapped = ' \n' + text.replace(/(.{76})/g, '$1\n') + '\u200B\n';
    check('code: 줄바꿈 · 빈칸 · 안 보이는 글자가 끼어도 읽는다', decodeText(wrapped).ok);
    check('code: 내보낸 JSON 파일의 글도 읽는다', decodeText(JSON.stringify(doc, null, 2)).ok);
    const r = makeRng(7, 'flip');
    const abc = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
    let caught = 0;
    const N = 1500;
    for (let i = 0; i < N; i++) {
      const at = randInt(r, 13, text.length - 1);
      let c = abc[randInt(r, 0, 63)];
      if (c === text[at] || text[at] === '.') c = text[at] === '#' ? '$' : '#';
      if (!decodeText(text.slice(0, at) + c + text.slice(at + 1)).ok) caught += 1;
    }
    check('code: 글자 하나를 바꾼 코드를 모두 거절', caught === N, `${caught}/${N}`);
    let cuts = 0;
    for (let i = 0; i < 400; i++) { const x = decodeText(text.slice(0, randInt(r, 1, text.length - 1))); if (!x.ok && !x.doc) cuts += 1; }
    check('code: 뒤가 잘린 코드를 모두 거절', cuts === 400, `${cuts}/400, 끝 1자 잘림 → ${decodeText(text.slice(0, -1)).err}`);
    check('code: 빈 글 · 남의 글 · 남의 JSON', decodeText('  ').err === 'empty' && decodeText('안녕하세요').err === 'format' && decodeText('{"a":1}').err === 'format' && decodeText(null).err === 'empty');
    const evil = seal('career.1', { me: { name: 'x' } }, 1, 1, 1);
    const evilText = JSON.stringify(evil).replace('"name":"x"', '"name":"x","__proto__":{"polluted":1}');
    const ev = decodeText(evilText);
    check('code: __proto__ 열쇠를 버린다', ev.ok && !('polluted' in ev.doc.me) && {}.polluted === undefined);
    const edited = { ...doc, me: { ...doc.me, lv: 60 } };
    check('code: 파일 속 레벨을 손으로 고치면 거절', decodeText(JSON.stringify(edited)).err === 'sum');
  },

  async backends() {
    const st = () => memStorage();
    const kind = async (o) => (await openStore({ now, ...o })).backend;
    check('backend: window 가 없으면 db 가 아니다', await kind({ storage: st() }) === 'local');
    globalThis.window = {};
    check('backend: window.claude 가 없으면 db 가 아니다', await kind({ storage: st() }) === 'local');
    const h = fakeHost();
    globalThis.window = { claude: h.claude };
    const s = await openStore({ now, storage: st() });
    check('backend: window.claude 가 있고 use("db") 가 주면 db', s.backend === 'db' && s.mirrored);
    await s.read('profile');
    check('backend: 경로는 data/users/<id>/<문서 id>', h.gets[0] === 'data/users/u-77/profile', h.gets[0]);
    delete globalThis.window;
    check('backend: use("db") 가 null → local', await kind({ storage: st(), claude: { use: async () => null } }) === 'local');
    check('backend: use 가 던짐 → local', await kind({ storage: st(), claude: { use: async () => { throw new Error('no'); } } }) === 'local');
    check('backend: 사용자 id 가 없음 → local', await kind({ storage: st(), claude: { use: async (n) => (n === 'db' ? {} : { id: async () => null }) } }) === 'local');
    check('backend: use 가 없는 claude → local', await kind({ storage: st(), claude: {} }) === 'local');
    check('backend: 둘 다 없음 → memory', await kind({ storage: null, claude: null }) === 'memory');
    const tm = fakeTimers();
    const p = openStore({ now, storage: st(), claude: { use: () => new Promise(() => {}) }, setTimer: tm.setTimer, clearTimer: tm.clearTimer });
    await tick(); await tm.advance(8000);
    check('backend: use 가 8초 동안 답이 없음 → local', (await p).backend === 'local');
    for (const shape of ['snap', 'plain', 'snapfn', 'throws']) {
      const host = fakeHost({ shape });
      const a = await openStore({ now, storage: null, claude: host.claude });
      const none = await a.read('career.1');
      const w = await a.write('career.1', career());
      const b = await openStore({ now, storage: null, claude: host.claude });
      const got = await b.read('career.1');
      check(`backend: 호스트가 '${shape}' 모양으로 돌려줘도 왕복`, none.ok && none.doc === null && w.ok && got.ok && got.rev === 1 && same(got.doc.season, career().season), got.err || '');
    }
    for (const [name, o] of [['local', { storage: st(), claude: null }], ['memory', { storage: null, claude: null }]]) {
      const a = await openStore({ now, ...o });
      await a.read('edit');
      await a.write('edit', { names: { a: '가' } });
      const w = await a.write('edit', { names: { a: '나' } });
      const got = await a.read('edit');
      check(`backend: ${name} 왕복`, w.rev === 2 && got.doc.names.a === '나' && got.rev === 2);
      const ls = o.storage;
      if (ls) check('backend: local 의 열쇠와 값 모양', same(Object.keys(JSON.parse(ls.getItem('herokick.doc.edit'))), ['v', 'doc']) && JSON.parse(ls.getItem('herokick.doc.edit')).v === 1);
    }
  },

  async rules() {
    const h = fakeHost();
    const ls = memStorage();
    const s = await openStore({ now, storage: ls, claude: h.claude });
    const log = [];
    const off = s.on('status', (st, i) => log.push(st + ':' + i.docId));
    let w = await s.write('career.1', career());
    check('rule 1: 읽기 전 쓰기는 거절하고 저장소를 건드리지 않는다', !w.ok && w.err === 'unread' && h.sets.length === 0);
    const reading = s.read('career.1');
    w = await s.write('career.1', career());
    check('rule 1: 읽는 중의 쓰기도 거절', !w.ok && w.err === 'unread' && h.sets.length === 0);
    const r0 = await reading;
    check('rule 1: "없음" 뒤에만 새 문서', r0.ok && r0.doc === null && (await s.write('career.1', career(1))).ok && h.docOf('career.1').rev === 1);
    check('rule: 모르는 문서 id', (await s.read('career.9')).err === 'id' && (await s.write('x', {})).err === 'id');
    check('rule: 상태 알림 saving → saved', log.join() .includes('saving:career.1,saved:career.1'));
    const d = h.docOf('career.1');
    check('rule 4: rev · updatedAt(초) · sum · fmt · v', d.rev === 1 && d.updatedAt > 1.7e9 && d.updatedAt < 2e9 && d.sum === sumOf(d) && d.fmt === 'herokick-career' && d.v === SCHEMA.career.v);
    check('rule 5: 거울에도 같은 문서', same(JSON.parse(ls.getItem('herokick.doc.career.1')).doc, d));

    h.sets.length = 0; h.maxActive = 0;
    const many = [];
    for (let i = 2; i <= 12; i++) many.push(s.write('career.1', career(i)));
    const res = await Promise.all(many);
    await s.idle();
    const n = h.sets.filter((p) => p.endsWith('career.1')).length;
    check('rule 3: 겹친 쓰기 11번 → 저장소에는 2번(첫째와 마지막), 한 번에 하나씩', n === 2 && h.maxActive === 1 && res.every((x) => x.ok) && h.docOf('career.1').season.round === 12, `쓰기 ${n}번, 동시 ${h.maxActive}`);
    const obj = career(20);
    const p = s.write('career.1', obj);
    obj.season.round = 99;
    await p;
    check('rule 3: 부른 뒤에 객체를 고쳐도 저장되는 것은 부를 때의 내용', h.docOf('career.1').season.round === 20);

    const h2 = fakeHost();
    h2.failGet = new Error('offline');
    const s2 = await openStore({ now, storage: memStorage(), claude: h2.claude });
    const st2 = [];
    s2.on('status', (x, i) => st2.push(x + '/' + i.err));
    const bad = await s2.read('career.1');
    const bw = await s2.write('career.1', career());
    check('rule 2: 읽기 실패 → blocked, 쓰기 0번', !bad.ok && bad.err === 'read' && bw.err === 'read' && h2.sets.length === 0 && st2.includes('blocked/read'));
    h2.failGet = null;
    check('rule 2: 다시 시도하면 풀린다', (await s2.read('career.1')).ok && (await s2.write('career.1', career())).ok);

    const h3 = fakeHost();
    const tm = fakeTimers();
    const s3 = await openStore({ now, storage: memStorage(), claude: h3.claude, setTimer: tm.setTimer, clearTimer: tm.clearTimer });
    h3.hangGet = true;
    let done = null;
    s3.read('career.1').then((x) => { done = x; });
    await tick(); await tm.advance(7900);
    const early = done;
    await tm.advance(200);
    check('rule 2: 8초를 넘기면 timeout 으로 막힌다 (7.9초에는 기다린다)', early === null && done && done.err === 'timeout' && (await s3.write('career.1', career())).err === 'timeout' && h3.sets.length === 0);
    const kl = await s3.keepLocal('career.1');
    const klw = await s3.write('career.1', career(7));
    check("rule 2: '이 기기에만 저장' → 이 기기에 쓴다, db 에는 0번", kl.ok && klw.ok && h3.sets.length === 0 && s3.state('career.1').local);
    h3.hangGet = false;
    const s3b = await openStore({ now, storage: { ...memStorage() }, claude: h3.claude });
    check("rule 2: 다른 기기는 그것을 모른다", (await s3b.read('career.1')).doc === null);

    const full = memStorage();
    const s4 = await openStore({ now, storage: full, claude: null });
    await s4.read('edit'); await s4.write('edit', { a: 1 });
    full.full = true;
    const q = await s4.write('edit', { a: 2 });
    check('local: 자리가 모자라면 space 이고 옛 값이 남는다', !q.ok && q.err === 'space' && JSON.parse(full.getItem('herokick.doc.edit')).doc.a === 1);
    full.full = false;
    check('local: 자리가 나면 이어서 쓴다', (await s4.write('edit', { a: 3 })).rev === 2);

    s.hold(true);
    const m1 = await s.write('career.1', career(21));
    const m2 = await s.write('career.1', career(22), { kickoff: true });
    check('rule 8: 경기 중 쓰기는 거절, 킥오프 한 번은 된다', m1.err === 'match' && m2.ok);
    await s.read('profile');
    s.writeSoon('profile', (x) => ({ ...(x || {}), last: { home: 'kor' } }), 5);
    s.hold(false); await s.idle();
    check('rule 8: 경기 중 바꾼 설정은 끝난 뒤 쓴다', h.docOf('profile').last.home === 'kor');

    const tm5 = fakeTimers();
    const h5 = fakeHost();
    const s5 = await openStore({ now, storage: null, claude: h5.claude, setTimer: tm5.setTimer, clearTimer: tm5.clearTimer });
    await s5.read('profile');
    for (let i = 0; i <= 20; i++) { s5.writeSoon('profile', (x) => ({ ...(x || {}), settings: { ...((x || {}).settings), music: i } })); await tm5.advance(50); }
    s5.writeSoon('profile', (x) => ({ ...(x || {}), last: { away: 'jpn' } }));
    const before = h5.sets.length;
    await tm5.advance(400); await s5.idle();
    check('debounce: 막대를 21번 움직여도 쓰기 한 번, 다른 칸의 변경과 합쳐진다', before === 0 && h5.sets.length === 1 && h5.docOf('profile').settings.music === 20 && h5.docOf('profile').last.away === 'jpn', `쓰기 ${h5.sets.length}번`);
    s5.writeSoon('profile', (x) => ({ ...x, last: { away: 'fra' } }));
    await s5.flush();
    check('debounce: 창이 가려질 때 flush', h5.docOf('profile').last.away === 'fra');

    await s.read('profile');
    await s.write('career.1', career(5)); await s.idle();
    const sum = s.slots()[1];
    check('slots: 커리어를 쓰면 요약이 profile 에', same(sum, slotSummary(h.docOf('career.1'))) && sum.name === '한결' && sum.club === 'kr4_jinju' && sum.lv === 14 && sum.season === 3 && sum.playMin === 133, JSON.stringify(sum));
    check('slots: 한 칸 요약 크기', JSON.stringify(sum).length < 200, JSON.stringify(sum).length + '바이트');
    await s.write('profile', { settings: { a: 1 }, slots: { 1: null, 2: null, 3: null } });
    check('slots: 화면이 낡은 profile 을 통째로 써도 요약은 남는다', s.slots()[1] && s.slots()[1].round === 5);
    const prof = h.docOf('profile'); prof.slots[1].rev -= 3; prof.slots[1].round = 1;
    h.data.set(h.at('profile'), JSON.stringify({ v: 1, json: JSON.stringify(seal('profile', prof, 1, prof.rev, prof.updatedAt)) }));
    const s6 = await openStore({ now, storage: null, claude: h.claude });
    await s6.read('profile');   // 다른 기기
    const stale = s6.slots()[1].round;
    h.gets.length = 0;
    await s6.read('career.1'); await s6.idle();
    check('slots: 요약의 rev 가 어긋나면 커리어 문서가 이기고 요약을 고친다', stale === 1 && s6.slots()[1].round === 5 && h.docOf('profile').slots[1].round === 5);

    const ws = await s.writeSeason('career.1', career(1, { mark: 's4' }));
    const order = h.sets.slice(-3).map((x) => x.split('/').pop());
    check('시즌 넘김: .bak 먼저, 그다음 본문', ws.ok && ws.bak && order.indexOf('career.1.bak') < order.indexOf('career.1') && h.docOf('career.1.bak').mark === 's4', order.join(' → '));
    const ls2 = await s.list();
    check('list: 정해진 id 만 차례로', same(ls2.map((x) => x.docId), ['profile', 'career.1']) && ls2.every((x) => x.rev > 0 && x.updatedAt > 0));
    const code = s.exportText('career.1');
    const im = await s.importText(code);
    await s.read('career.2');
    const w2 = await s.write('career.2', im.doc); await s.idle();
    check('export → import → 다른 칸에 넣기', im.ok && w2.ok && h.docOf('career.2').mark === 's4' && h.docOf('career.2').rev === 1 && s.slots()[2].name === '한결');
    check('export: 읽지 않은 문서는 빈 글', s.exportText('worldcup') === '');
    const rm = await s.remove('career.2'); await s.idle();
    check('remove: 지우면 없음, 요약도 비고 백업도 지운다', rm.ok && (await s.read('career.2')).doc === null && s.slots()[2] === null);
    const again = await s.write('career.2', career(1));
    check('remove: 지운 뒤 새 문서의 rev 는 이어서 오른다', again.ok && again.rev > rm.rev, `rev ${rm.rev} → ${again.rev}`);
    off();
    const big = JSON.stringify(h.docOf('career.1')).length;
    const t0 = process.hrtime.bigint();
    for (let i = 0; i < 200; i++) sumOf(h.docOf('career.1'));
    check('크기: 부풀린 커리어 문서가 목표 100 KB 아래', big < 100 * 1024, `${(big / 1024).toFixed(1)} KB, 확인 값 재기 ${(Number(process.hrtime.bigint() - t0) / 2e8).toFixed(2)} ms`);
  },

  async conflict() {
    const h = fakeHost();
    const A = await openStore({ now, storage: memStorage(), claude: h.claude });
    const B = await openStore({ now, storage: memStorage(), claude: h.claude });
    await A.read('career.1'); await A.write('career.1', career(1)); await A.idle();
    await B.read('career.1');
    await B.write('career.1', career(2, { who: 'B' })); await B.idle();
    const seen = [];
    A.on('status', (x, i) => { if (x === 'conflict') seen.push(i); });
    h.sets.length = 0;
    const w = await A.write('career.1', career(3, { who: 'A' }));
    check('rule 10: 다른 기기가 쓴 뒤의 쓰기는 멈추고 두 요약을 준다', !w.ok && w.err === 'conflict' && h.sets.length === 0 && seen.length === 1 && seen[0].mine.round === 3 && seen[0].theirs.round === 2);
    check('rule 10: 고르기 전에는 더 쓰지 않는다', (await A.write('career.1', career(4))).err === 'conflict' && h.docOf('career.1').who === 'B');
    const mine = await A.resolve('career.1', 'mine');
    check("rule 10: '내 것'을 고르면 rev 를 이어서 덮는다", mine.ok && h.docOf('career.1').who === 'A' && h.docOf('career.1').rev === 3);
    const wb = await B.write('career.1', career(9, { who: 'B' }));
    const th = await B.resolve('career.1', 'theirs');
    check("rule 10: '저장된 것'을 고르면 그것으로 잇는다", wb.err === 'conflict' && th.ok && th.doc.who === 'A' && (await B.write('career.1', th.doc)).ok);
    check('resolve: 막히지 않은 문서에는 아무 일도 없다', !(await B.resolve('career.1', 'mine')).ok);

    // 두 기기가 같은 rev 를 다르게 쓴 경우 (다시 읽기와 쓰기 사이에 끼어듦): rev 만 재면 놓친다
    const x = h.docOf('career.1');
    const twin = seal('career.1', { ...x, who: 'C' }, 1, x.rev, x.updatedAt);
    h.data.set(h.at('career.1'), JSON.stringify({ v: 1, json: JSON.stringify(twin) }));
    check('rule 10: rev 가 같아도 내용이 다르면 충돌', (await B.write('career.1', career(10))).err === 'conflict');

    // profile: 기기마다 다른 칸을 고친다 → 묻지 않고 합친다
    const hp = fakeHost();
    const P = await openStore({ now, storage: null, claude: hp.claude });
    const Q = await openStore({ now, storage: null, claude: hp.claude });
    await P.read('profile'); await P.update('profile', () => ({ settings: { music: 1 }, last: null })); await Q.read('profile');
    await P.read('career.1'); await Q.read('career.2');
    let asked = 0;
    for (const x of [P, Q]) x.on('status', (y) => { if (y === 'conflict') asked += 1; });
    await P.update('profile', (d) => ({ ...d, settings: { music: 0.2 } }));
    const q1 = Q.update('profile', (d) => ({ ...d, last: { home: 'egy' } }));
    const q2 = Q.update('profile', (d) => ({ ...d, records: { n: 1 } }));
    await Promise.all([q1, q2]); await Q.idle(); await P.write('career.1', career(2)); await P.idle();
    await Q.write('career.2', career(6)); await Q.idle(); await P.write('career.1', career(3)); await P.idle();
    const pd = hp.docOf('profile');
    check('profile: 두 기기가 다른 칸을 고치면 묻지 않고 합친다', asked === 0 && pd.settings.music === 0.2 && pd.last.home === 'egy' && pd.records.n === 1 && pd.slots[1].round === 3 && pd.slots[2].round === 6, `물음 ${asked}번`);
    await P.read('profile'); await Q.update('profile', (d) => ({ ...d, last: { home: 'gre' } }));
    check('profile: 통째로 쓰는 write 는 여전히 충돌을 알린다', (await P.write('profile', { settings: null })).err === 'conflict');
    hp.failSet = new Error('x');
    const e1 = Q.update('profile', (d) => ({ ...d, a: 1 }));
    const e2 = Q.update('profile', (d) => ({ ...d, b: 2 }));
    hp.failSet = null;
    await tick(); await Promise.all([e1, e2]);
    check('profile: 앞의 쓰기가 실패해도 뒤의 쓰기가 그 몫을 담는다', hp.docOf('profile').a === 1 && hp.docOf('profile').b === 2);

    // 거울이 앞섬
    const h2 = fakeHost();
    const ls = memStorage();
    const s = await openStore({ now, storage: ls, claude: h2.claude });
    await s.read('career.1'); await s.write('career.1', career(1));
    h2.failSet = new Error('503');
    const fw = await s.write('career.1', career(2, { who: 'mirror' }));
    check('쓰기 실패: 오류를 알리고 거울에는 남긴다', !fw.ok && fw.err === 'write' && fw.mirrored && h2.docOf('career.1').season.round === 1);
    h2.failSet = null;
    const s2 = await openStore({ now, storage: ls, claude: h2.claude });
    const ff = await s2.read('career.1'); await s2.idle();
    check('rule 5: 맞춘 뒤로 이 기기에서만 이어 썼으면 묻지 않고 올린다', ff.ok && ff.lifted && ff.doc.who === 'mirror' && h2.docOf('career.1').who === 'mirror');
    // 갈라짐: 이 기기가 계정에 닿지 못한 채 두 번 쓰는 사이 다른 기기가 한 번 썼다
    const away = await openStore({ now, storage: ls, claude: null });
    await away.read('career.1'); await away.write('career.1', career(2)); await away.write('career.1', career(2, { who: 'mirror' }));
    const far = await openStore({ now, storage: memStorage(), claude: h2.claude });
    await far.read('career.1'); await far.write('career.1', career(1, { who: 'far' }));
    const s2b = await openStore({ now, storage: ls, claude: h2.claude });
    const ch = await s2b.read('career.1');
    check('rule 5: 갈라졌고 거울이 더 높으면 고르게 한다', !ch.ok && ch.err === 'choose' && ch.mine.round === 2 && ch.theirs.round === 1 && (await s2b.write('career.1', career(5))).err === 'choose');
    const got = await s2b.resolve('career.1', 'mine');
    check('rule 5: 이 기기 것을 고르면 db 에도 쓴다', got.ok && got.doc.who === 'mirror' && h2.docOf('career.1').who === 'mirror');
    const s3 = await openStore({ now, storage: ls, claude: h2.claude });
    check('rule 5: 그 뒤로는 묻지 않는다', (await s3.read('career.1')).ok);
    const other = await openStore({ now, storage: memStorage(), claude: h2.claude });
    await other.read('career.1'); await other.write('career.1', career(6, { who: 'other' }));
    const s4 = await openStore({ now, storage: ls, claude: h2.claude });
    const up = await s4.read('career.1');
    check('rule 5: db 가 더 높으면 묻지 않고 db', up.ok && up.doc.who === 'other' && up.fresh === true);
    const only = memStorage();
    const offl = await openStore({ now, storage: only, claude: null });
    await offl.read('career.1'); await offl.write('career.1', career(3, { who: 'offline' }));
    const h5b = fakeHost();
    const s5 = await openStore({ now, storage: only, claude: h5b.claude });
    const c5 = await s5.read('career.1'); await s5.idle();
    check('rule 5: 계정이 비고 이 기기에만 있으면 묻지 않고 올린다', c5.ok && c5.lifted && c5.doc.who === 'offline' && h5b.docOf('career.1').who === 'offline');
    // 시험판 6 → 다음 판: 이 기기의 저장(profile · 커리어 두 칸)이 저절로 계정으로
    const old = memStorage();
    const t6 = await openStore({ now, storage: old, claude: null });
    for (const id of ['profile', 'career.1', 'career.3']) { await t6.read(id); await t6.write(id, id === 'profile' ? { a: 1 } : career(4, { who: id })); }
    await t6.idle();
    const before = old.getItem('herokick.doc.career.1');
    const h8 = fakeHost();
    h8.cachedNone = 2;                         // 첫 답이 아직 확인되지 않은 '없음' 이어도
    const n8 = await openStore({ now, storage: old, claude: h8.claude });
    const ups = await n8.lift(); await n8.idle();
    check('lift: 이 기기에만 있던 세 문서를 모두 올린다', same(ups, ['profile', 'career.1', 'career.3']) && h8.docOf('career.1').who === 'career.1' && h8.docOf('career.3').season.round === 4 && !h8.data.has(h8.at('career.2')), ups.join());
    check('lift: 이 기기의 기록도 그대로 남는다', JSON.parse(old.getItem('herokick.doc.career.1')).doc.season.round === JSON.parse(before).doc.season.round);
    const n9 = await openStore({ now, storage: old, claude: h8.claude });
    h8.sets.length = 0;
    check('lift: 두 번째부터는 할 일이 없다', (await n9.lift()).length === 0 && h8.sets.length === 0);
    const tab = await openStore({ now, storage: memStorage(), claude: h8.claude });
    check('lift: 다른 기기에서도 이어진다', (await tab.read('career.1')).doc.who === 'career.1');
    // 계정에 닿지 못한 날에도 다른 기기에서 하던 데서 이어진다 (읽을 때 거울을 맞춰 둔다)
    const walk = memStorage();
    await (await openStore({ now, storage: walk, claude: h8.claude })).read('career.1');
    check('mirror: 읽은 것도 거울에 남는다', (await (await openStore({ now, storage: walk, claude: null })).read('career.1')).doc.who === 'career.1');
    const h9 = fakeHost(); h9.flaky = 1;
    check('db: 잠깐 닿지 않으면 한 번 더 해 본다', (await (await openStore({ now, storage: null, claude: h9.claude })).read('career.1')).ok);
    // 설정은 갈라져도 묻지 않는다
    const pa = memStorage();
    const p1 = await openStore({ now, storage: pa, claude: null });
    await p1.read('profile'); for (let i = 0; i < 4; i++) await p1.write('profile', { a: 'pad' + i });
    const p2 = await openStore({ now, storage: pa, claude: h8.claude });
    check('profile: 갈라져도 막히지 않는다', (await p2.read('profile')).ok && (await p2.write('profile', { a: 2 })).ok);

    // 답을 못 받은 쓰기가 실은 들어간 경우
    const h6 = fakeHost();
    const tm = fakeTimers();
    const s6 = await openStore({ now, storage: null, claude: h6.claude, setTimer: tm.setTimer, clearTimer: tm.clearTimer });
    await s6.read('career.1');
    h6.lateSet = true;
    let lost = null;
    s6.write('career.1', career(1)).then((v) => { lost = v; });
    for (let i = 0; i < 4; i++) await tick();
    await tm.advance(8000);
    h6.lateSet = false;
    const next = await s6.write('career.1', career(2));
    check('쓰기의 답이 없었지만 들어간 경우: 다음 쓰기가 충돌로 오해하지 않는다', lost && lost.err === 'timeout' && next.ok && next.rev === 2);

    // 탭 둘 (localStorage)
    const shared = memStorage();
    const t1 = await openStore({ now, storage: shared, claude: null });
    const t2 = await openStore({ now, storage: shared, claude: null });
    await t1.read('league'); await t1.write('league', { a: 1 }); await t2.read('league'); await t2.write('league', { a: 2 });
    check('탭 둘: localStorage 에서도 충돌을 잡는다', (await t1.write('league', { a: 3 })).err === 'conflict' && (await t1.remove('league')).err === 'conflict');
  },

  async recover() {
    const damage = (h, id) => { const p = h.at(id); h.data.set(p, h.data.get(p).replace('한결', '한굘')); };
    const h = fakeHost();
    const ls = memStorage();
    const s = await openStore({ now, storage: ls, claude: h.claude });
    await s.read('career.1'); await s.writeSeason('career.1', career(1, { mark: 'start' })); await s.write('career.1', career(5, { mark: 'now' })); await s.idle();
    damage(h, 'career.1');
    const a = await (await openStore({ now, storage: ls, claude: h.claude })).read('career.1');
    check('rule 6: 확인 값이 틀리면 거울에서 살린다', a.ok && a.recovered === 'mirror' && a.doc.mark === 'now' && a.doc.me.name === '한결');
    check("rule 6: 깨진 원본을 '<id>.broken' 으로 남긴다", h.data.get(h.at('career.1.broken')).includes('한굘') && ls.getItem('herokick.doc.career.1.broken').includes('한굘'));
    const s2 = await openStore({ now, storage: null, claude: h.claude });
    const b = await s2.read('career.1');
    check('rule 6: 거울이 없으면 시즌 시작의 백업에서', b.ok && b.recovered === 'bak' && b.doc.mark === 'start');
    const bw = await s2.write('career.1', { ...b.doc, mark: 'fixed' });
    check('rule 6: 살린 뒤 쓰면 깨진 자리를 고쳐 쓴다', bw.ok && h.docOf('career.1').mark === 'fixed' && bw.rev > a.rev);
    const h2 = fakeHost();
    const s3 = await openStore({ now, storage: null, claude: h2.claude });
    await s3.read('career.2'); await s3.write('career.2', career(1)); damage(h2, 'career.2');
    const s4 = await openStore({ now, storage: null, claude: h2.claude });
    const c = await s4.read('career.2');
    check('rule 6: 살릴 것이 없으면 막고, 스스로 지우지 않는다', !c.ok && c.err === 'broken' && (await s4.write('career.2', career(1))).err === 'broken' && h2.data.has(h2.at('career.2')));
    check('rule 6: 사람이 비우기를 고르면 새로 시작', (await s4.remove('career.2')).ok && (await s4.write('career.2', career(1))).ok && h2.data.has(h2.at('career.2.broken')));
    const l2 = memStorage({ 'herokick.doc.edit': '{"v":1,"doc":{"fm' });
    const s5 = await openStore({ now, storage: l2, claude: null });
    const e = await s5.read('edit');
    check('rule 6: JSON 이 끊긴 localStorage 값', e.err === 'broken' && JSON.parse(l2.getItem('herokick.doc.edit.broken')).raw === '{"v":1,"doc":{"fm');
    const h7 = fakeHost();
    h7.data.set(h7.at('edit'), JSON.stringify({ hello: 'someone else wrote this' }));
    const s7 = await openStore({ now, storage: null, claude: h7.claude });
    check('rule 1: 모르는 모양을 "없음"으로 여겨 덮어쓰지 않는다', (await s7.read('edit')).err === 'broken' && h7.docOf !== null && JSON.parse(h7.data.get(h7.at('edit'))).hello.length > 0);
    // 옛 선수의 백업이 새 선수를 되살리지 않는다
    const h8 = fakeHost();
    const s8 = await openStore({ now, storage: null, claude: h8.claude });
    await s8.read('career.3'); await s8.writeSeason('career.3', career(1, { mark: 'old man' })); await s8.remove('career.3'); await s8.write('career.3', career(1, { mark: 'new' }));
    damage(h8, 'career.3');
    check('지운 칸의 백업은 남지 않는다', (await (await openStore({ now, storage: null, claude: h8.claude })).read('career.3')).err === 'broken');
  },

  /** 시험판 10 으로 올리는 날 (TOP_SPEC 15.5): 버전 2 의 저장 위에 버전 3 을 쓰다가 끊겨도 선수가 남고, 규칙이 열지 못하는 문서는 사본으로 돌아간다 */
  async upgrade() {
    const S = await import('../../src/career/state.js'), docs = JSON.parse(fs.readFileSync(new URL('./saves/t9.json', import.meta.url), 'utf8')), fits = (d) => S.migrate(d).ok;
    const V2 = { ...SCHEMA, career: { v: 2, steps: { 1: (d) => d } } }, cp = (x) => JSON.parse(JSON.stringify(x));
    for (const name of ['T2_r2', 'T2_r4_kickoff', 'T3_end_champ', 'T2_call_end', 'FW_new']) {
      const doc = docs[name];
      for (const how of ['write fails', 'no answer', 'account full', 'device only', 'torn']) {
        const db = how !== 'device only' && how !== 'torn', h = db ? fakeHost() : null, ls = memStorage(), claude = h ? h.claude : null;
        const old = await openStore({ now, storage: ls, claude, schema: V2, readMs: 60 });
        await old.read('career.1'); await old.writeSeason('career.1', cp(doc)); await old.idle();
        const s = await openStore({ now, storage: ls, claude, readMs: 60 }), r = await s.read('career.1'), m = S.migrate(r.doc);
        const up = r.ok && r.from === 2 && r.doc.v === 3 && m.ok;
        if (how === 'write fails') h.failSet = new Error('503'); else if (how === 'no answer') h.lateSet = true; else if (how === 'account full') { h.failSet = Object.assign(new Error('x'), { code: 'resource-exhausted' }); ls.full = true; } else if (how === 'device only') ls.full = true;
        const w = await s.write('career.1', m.doc);
        await s.idle();
        if (h) { h.failSet = null; h.lateSet = false; } ls.full = false;
        if (how === 'torn') { const k = 'herokick.doc.career.1', v = ls.getItem(k); ls.setItem(k, v.slice(0, Math.floor(v.length * 0.6))); }
        const n = await openStore({ now, storage: ls, claude, readMs: 60 }), x = await n.read('career.1'), y = x.ok && x.doc ? S.migrate(x.doc) : { ok: false };
        check(`upgrade: ${name}, ${how} → 선수가 남는다`, up && (how === 'torn' || !w.ok) && y.ok && y.doc.me.name === doc.me.name && same(y.doc.me, m.doc.me) && (!doc.season || (y.doc.season.round === doc.season.round && same(y.doc.season.tables, m.doc.season.tables))), JSON.stringify([w.err, x.err, x.recovered]));
        const again = await n.write('career.1', y.doc), z = await (await openStore({ now, storage: ls, claude, readMs: 60 })).read('career.1');
        check(`upgrade: ${name}, ${how} → 다음에는 버전 3 으로 저장된다`, again.ok && z.ok && z.doc.v === 3 && !z.from && same(S.migrate(z.doc).doc, { ...y.doc, rev: z.doc.rev, updatedAt: z.doc.updatedAt, sum: z.doc.sum }), JSON.stringify([again.err, z.err]));
      }
      const l = memStorage(), a = await openStore({ now, storage: l, claude: null });
      await a.read('career.1'); await a.write('career.1', S.migrate(cp(doc)).doc);
      const o = await openStore({ now, storage: l, claude: null, schema: V2 }), ro = await o.read('career.1'), before = l.getItem('herokick.doc.career.1'), wo = await o.write('career.1', cp(doc));
      check(`upgrade: ${name} 을 시험판 9 의 앱이 열면 읽기만 된다`, ro.err === 'newer' && !!ro.doc && !wo.ok && wo.err === 'newer' && l.getItem('herokick.doc.career.1') === before);
    }
    // 버전은 3 그대로이고 단계(need)만 오르는 판 (GROW_SPEC 9장): 앞의 앱이 쓴 저장 위에 새 단계를 쓰다가 끊겨도 선수가 남고, 앞의 앱은 읽기만 한다. SHIP_ALL=grow 로 돌리면 시험판 11 의 단계로 본다
    const next2 = JSON.parse(fs.readFileSync(new URL('./saves/next2.json', import.meta.url), 'utf8')), LV = SCHEMA.career.level, V1 = { ...SCHEMA, career: { ...SCHEMA.career, level: 1 } };
    for (const [name, raw] of [['T2_r4_kickoff', docs.T2_r4_kickoff], ['next2 FW_three', next2.FW_three], ['next2 FW_kickoff', next2.FW_kickoff]]) {
      const doc = { ...cp(raw), v: 3, need: 1 };
      for (const how of ['write fails', 'no answer', 'account full', 'device only', 'torn']) {
        const db = how !== 'device only' && how !== 'torn', h = db ? fakeHost() : null, ls = memStorage(), claude = h ? h.claude : null;
        const old = await openStore({ now, storage: ls, claude, schema: V1, readMs: 60 });
        await old.read('career.1'); await old.writeSeason('career.1', cp(doc)); await old.idle();
        const s = await openStore({ now, storage: ls, claude, readMs: 60 }), r = await s.read('career.1'), m = S.migrate(r.doc);
        if (how === 'write fails') h.failSet = new Error('503'); else if (how === 'no answer') h.lateSet = true; else if (how === 'account full') { h.failSet = Object.assign(new Error('x'), { code: 'resource-exhausted' }); ls.full = true; } else if (how === 'device only') ls.full = true;
        const w = await s.write('career.1', m.doc); await s.idle();
        if (h) { h.failSet = null; h.lateSet = false; } ls.full = false;
        if (how === 'torn') { const k = 'herokick.doc.career.1', v = ls.getItem(k); ls.setItem(k, v.slice(0, Math.floor(v.length * 0.6))); }
        const n = await openStore({ now, storage: ls, claude, readMs: 60 }), x = await n.read('career.1'), y = x.ok && x.doc ? S.migrate(x.doc) : { ok: false };
        check(`upgrade: ${name}, 단계 ${LV}, ${how} → 선수가 남는다`, r.ok && r.doc.need === 1 && m.ok && m.doc.need === LV && (how === 'torn' || !w.ok) && y.ok && same(y.doc.me, m.doc.me) && same(y.doc.train, m.doc.train) && same(y.doc.gear, m.doc.gear), JSON.stringify([w.err, x.err, x.recovered]));
        const again = await n.write('career.1', y.doc), z = await (await openStore({ now, storage: ls, claude, readMs: 60 })).read('career.1');
        check(`upgrade: ${name}, 단계 ${LV}, ${how} → 다음에는 이 판의 단계로 저장되고 두 번 옮기지 않는다`, again.ok && z.ok && z.doc.need === LV && same(S.migrate(z.doc).doc, z.doc), JSON.stringify([again.err, z.err]));
        if (LV > 1 && how === 'torn') { const o = await openStore({ now, storage: ls, claude: null, schema: V1 }), ro = await o.read('career.1'), before = ls.getItem('herokick.doc.career.1'), wo = await o.write('career.1', cp(doc)); check(`upgrade: ${name} 을 앞의 단계의 앱이 열면 읽기만 된다`, ro.err === 'newer' && !!ro.doc && !wo.ok && wo.err === 'newer' && ls.getItem('herokick.doc.career.1') === before); }
      }
    }
    // 확인 값은 맞는데 규칙이 물리치는 문서: 시즌 시작의 사본으로 돌아가고, 사본도 없으면 지우지 않고 막는다
    for (const db of [true, false]) {
      const tag = db ? '계정' : '이 기기', good = S.migrate(cp(docs.T2_r0)).doc, bad = S.migrate(cp(docs.T2_r4)).doc; bad.me.attr = [1, 2, 3];
      const h = db ? fakeHost() : null, ls = memStorage(), claude = h ? h.claude : null, open = () => openStore({ now, storage: ls, claude }), raw = (id) => (db ? h.data.get(h.at(id)) : ls.getItem('herokick.doc.' + id)) || '';
      const s = await open();
      await s.read('career.1'); await s.writeSeason('career.1', good); await s.write('career.1', bad); await s.idle();
      const t2 = await open(), r = await t2.read('career.1');
      check(`salvage(${tag}): 저장소는 온전하다고 하는데 규칙이 물리친다`, r.ok && !r.err && !fits(r.doc) && S.migrate(r.doc).code === 'broken');
      const g = await t2.salvage('career.1', fits);
      check(`salvage(${tag}): 시즌 시작의 사본으로`, g.ok && g.recovered === 'bak' && g.doc.season.round === 0 && fits(g.doc), JSON.stringify([g.err, g.recovered]));
      check(`salvage(${tag}): 상한 것은 버리지 않는다`, raw('career.1.broken').length > 1000);
      const w = await t2.write('career.1', { ...g.doc, mark: 'on' }), z = await (await open()).read('career.1');
      check(`salvage(${tag}): 이어서 저장하고 다시 열린다`, w.ok && z.ok && z.doc.mark === 'on' && z.doc.rev > r.rev && fits(z.doc));
      const u = await open(); await u.read('career.2'); await u.write('career.2', bad); await u.idle();
      const v = await open(); await v.read('career.2');
      const seen = []; v.on('status', (s, info) => seen.push([s, !!(info && info.read)]));
      const none = await v.salvage('career.2', fits), kept = raw('career.2');
      check(`salvage(${tag}): 사본이 없으면 막고 지우지 않는다`, !none.ok && none.err === 'broken' && kept.length > 1000 && (await v.write('career.2', good)).err === 'broken' && raw('career.2') === kept);
      check(`salvage(${tag}): 막힌 것은 읽기라고 알린다. 저장이 실패한 것이 아니다`, seen.length > 0 && seen[0][0] === 'blocked' && seen[0][1], JSON.stringify(seen));
      check(`salvage(${tag}): 막힌 칸도 코드로 꺼낼 수 있다`, decodeText(v.exportText('career.2')).ok);
      check(`salvage(${tag}): 사람이 비우기를 고르면 새로 시작한다`, (await v.remove('career.2')).ok && (await v.write('career.2', good)).ok);
      check(`salvage(${tag}): 읽지 않은 칸 · 새 버전의 칸에는 아무 일도 하지 않는다`, !(await (await open()).salvage('career.1', fits)).ok);
    }
  },

  /** 시험판 10.0 의 앱이 적은 저장 (saves/t10.json: 버전 3, 단계 1) 위에 이 판이 쓰다가 끊겨도 선수가 남는다. 단계가 오른 판의 저장은 10.0 의 앱이 읽기만 하고, 단계가 같으면 그대로 연다 */
  async sent10() {
    const S = await import('../../src/career/state.js'), docs = JSON.parse(fs.readFileSync(new URL('./saves/t10.json', import.meta.url), 'utf8')), LV = SCHEMA.career.level, cp = (x) => JSON.parse(JSON.stringify(x));
    const APP10 = { ...SCHEMA, career: { ...SCHEMA.career, v: 3, level: 1 } }, bare = (d) => ({ ...d, rev: 0, updatedAt: 0, sum: '' });
    for (const name of ['FW_new', 'T2_r4_kickoff', 'T2_cup_kickoff', 'T2_cup_won', 'T3_shop_end', 'GK_T2']) for (const how of ['write fails', 'no answer', 'account full', 'device only', 'torn']) {
      const doc = docs[name], db = how !== 'device only' && how !== 'torn', h = db ? fakeHost() : null, ls = memStorage(), claude = h ? h.claude : null, tag = `sent10: ${name}, ${how}`;
      const app10 = await openStore({ now, storage: ls, claude, schema: APP10, readMs: 60 });
      await app10.read('career.1'); await app10.writeSeason('career.1', cp(doc)); await app10.idle();
      const s = await openStore({ now, storage: ls, claude, readMs: 60 }), r = await s.read('career.1'), m = S.migrate(r.doc);
      if (how === 'write fails') h.failSet = new Error('503'); else if (how === 'no answer') h.lateSet = true; else if (how === 'account full') { h.failSet = Object.assign(new Error('x'), { code: 'resource-exhausted' }); ls.full = true; } else if (how === 'device only') ls.full = true;
      const w = await s.write('career.1', m.doc); await s.idle();
      if (h) { h.failSet = null; h.lateSet = false; } ls.full = false;
      if (how === 'torn') { const k = 'herokick.doc.career.1', v = ls.getItem(k); ls.setItem(k, v.slice(0, Math.floor(v.length * 0.6))); }
      const n = await openStore({ now, storage: ls, claude, readMs: 60 }), x = await n.read('career.1'), y = x.ok && x.doc ? S.migrate(x.doc) : { ok: false };
      check(`${tag} → 고친 칸 없이 열리고 선수가 남는다`, r.ok && r.doc.v === 3 && r.doc.need === 1 && !r.from && m.ok && !m.fixed.length && m.doc.need === LV && (how === 'torn' || !w.ok) && y.ok && !y.fixed.length && same(bare(y.doc), bare(m.doc)), JSON.stringify([m.fixed, w.err, x.err, x.recovered]));
      const again = await n.write('career.1', y.doc), z = await (await openStore({ now, storage: ls, claude, readMs: 60 })).read('career.1');
      check(`${tag} → 다음에는 이 판의 단계로 저장되고 두 번 옮기지 않는다`, again.ok && z.ok && z.doc.need === LV && same(S.migrate(z.doc).doc, z.doc), JSON.stringify([again.err, z.err]));
      const o = await openStore({ now, storage: ls, claude, schema: APP10, readMs: 60 }), ro = await o.read('career.1'), raw = () => (h ? h.data.get(h.at('career.1')) : ls.getItem('herokick.doc.career.1')), before = raw(), wo = LV > 1 ? await o.write('career.1', cp(doc)) : null;
      check(`${tag} → 10.0 의 앱으로 돌아가면 ${LV > 1 ? '읽기만 된다' : '그대로 열린다'}`, LV > 1 ? ro.err === 'newer' && !!ro.doc && !wo.ok && wo.err === 'newer' && raw() === before : ro.ok && same(ro.doc, z.doc), JSON.stringify([ro.err, wo && wo.err]));
    }
  },

  async migrate() {
    await loadData();
    // 진짜 저장을 만든다: 게임의 코드가 쓰는 그대로
    const ls = memStorage();
    const save = createSave({ storage: ls });
    save.setSetting('volume.music', 0.35); save.setSetting('cutin', 'short'); save.setSetting('camera', 'far'); save.setSetting('keys', { a: ['KeyJ'] });
    save.set('last', { home: 'kor', away: 'fra', pitch: 'grass', half: 120, diff: 'hard', hazards: true, kiSpeed: 'normal', kiFull: false, ball: 'classic' });
    save.set('autoTier', { v: 1, tier: 'high', gpu: 'a1b2' });
    save.set('practice', { v: 1, drills: { move: { done: true, bestSec: 12.4, clears: 3 } } });
    save.set('arcade', { v: 1, combo: 7, goals: 5 });
    D.saveDream(save, 0, { ...D.newDream(0), name: '바람의 팀', captain: 'yi_sunsin', lineup: ['gang_gamchan', 'gwanggaeto', 'sejong', 'yi_sunsin', 'miyamoto_musashi'] });
    D.saveDream(save, 2, { ...D.newDream(2), name: '셋째 팀', captain: 'guan_yu', lineup: ['khufu', 'spartacus', 'sejong', 'guan_yu', 'achilles'] });
    let cup = T.startCup(save, { human: 'kor', seed: 11, halfSeconds: 60 });
    const first = cup.rounds[0].fixtures.find((f) => f.a !== 'kor' && f.b !== 'kor');
    cup = T.recordResult(cup, first.id, T.simulateFixture(cup, first.id, SIM));
    T.saveCup(save, cup);
    save.set('records', { v: 1, teams: { kor: { w: 4, l: 1, cups: 1 } } });
    const played = cup.rounds[0].fixtures.filter((f) => f.result).length;
    const dreams = [0, 1, 2].map((i) => save.get('dream.' + i, null));
    check('sample: 진짜 저장 만들기 (드림팀 2칸, 1경기 마친 컵)', dreams[0] && !dreams[1] && dreams[2] && played >= 1, `드림팀 ${dreams.filter(Boolean).length}칸, 마친 컵 경기 ${played}`);

    const oldKeys = [...ls.m.entries()].filter(([k]) => !k.startsWith('herokick.doc.') && !k.startsWith('herokick.up.')).map(([k, v]) => k + v).sort().join('|');
    const h = fakeHost();
    const s = await openStore({ now, storage: ls, claude: h.claude });
    const m = await s.migrateFrom(save);
    const p = (await s.read('profile')).doc;
    check('13.7: 옮긴 칸', m.ok && same(m.moved.slice().sort(), ['arcade', 'autoTier', 'cup', 'dream', 'last', 'practice', 'records', 'settings']), m.moved.join(' '));
    for (const k of ['last', 'records', 'practice', 'autoTier', 'arcade', 'cup']) check(`13.7: ${k} 가 그대로`, same(p[k], save.get(k, null)));
    check('13.7: settings 가 그대로', same(p.settings, save.settings) && p.settings.volume.music === 0.35 && p.settings.cutin === 'short');
    check('13.7: 드림팀 세 칸이 그대로', p.dream.length === 3 && p.dream.every((d, i) => same(d, dreams[i])) && p.dream[1] === null);
    const again = createSave({ storage: memStorage() });
    p.dream.forEach((d, i) => { if (d) again.set('dream.' + i, d); });
    check('13.7: 옮긴 드림팀을 지금의 loadDream 이 읽는다', same(D.loadDream(again, 0), D.loadDream(save, 0)) && same(D.loadDream(again, 2), D.loadDream(save, 2)) && !!D.loadDream(again, 0));
    const c = cupFromSave(save);
    check('13.7: 컵 → size 8 · set heroes 대진', c.bracket.size === 8 && c.bracket.set === 'heroes' && c.bracket.teams.length === 8);
    check('13.7: 컵 문서의 대진을 되돌리면 지금의 컵이다', same(cupToLegacy(c), save.get('cup', null)));
    const back = createSave({ storage: memStorage() });
    back.set('cup', p.cup);
    check('13.7: 옮긴 컵을 되돌리면 지금의 loadCup 이 같은 컵으로 읽는다', same(T.loadCup(back), T.loadCup(save)) && T.loadCup(back).rounds[0].fixtures.some((f) => f.result));
    const nowKeys = [...ls.m.entries()].filter(([k]) => !k.startsWith('herokick.doc.') && !k.startsWith('herokick.up.')).map(([k, v]) => k + v).sort().join('|');
    check('13.7: 옛 열쇠를 지우지도 고치지도 않는다', nowKeys === oldKeys);
    check('13.7: 표지 migratedFrom = 1', p.migratedFrom === 1);
    save.set('records', { v: 1, teams: { kor: { w: 99, l: 0, cups: 9 } } });
    const twice = await s.migrateFrom(save);
    check('13.7: 한 번만 한다', twice.ok && twice.moved.length === 0 && (await s.read('profile')).doc.records.teams.kor.w === 4);
    const empty = await openStore({ now, storage: null, claude: null });
    const em = await empty.migrateFrom(createSave({ storage: null }));
    check('13.7: 옛 저장이 없는 새 사람', em.ok && (await empty.read('profile')).doc.migratedFrom === 1 && (await empty.read('cup')).doc === null, em.moved.join(' '));
    const junk = createSave({ storage: memStorage({ 'herokick.cup': '{"v":1,"kind":"cup","teams":3}', 'herokick.records': 'oops', 'herokick.dream.0': '[]' }) });
    const js = await openStore({ now, storage: null, claude: null });
    const jm = await js.migrateFrom(junk);
    check('13.7: 깨진 옛 값은 건너뛴다', jm.ok && !jm.moved.includes('cup') && !jm.moved.includes('records') && !jm.moved.includes('dream'));
    const h9 = fakeHost();
    const s9 = await openStore({ now, storage: null, claude: h9.claude });
    h9.failSet = new Error('x');
    const f9 = await s9.migrateFrom(save);
    h9.failSet = null;
    const g9 = await s9.migrateFrom(save);
    check('13.7: 옮기다 실패하면 표지를 남기지 않고 다음에 다시', !f9.ok && g9.ok && g9.moved.includes('records'));
    const dst = createSave({ storage: memStorage() });
    for (const [k, v] of settingsDiff(p.settings, dst.settings)) dst.setSetting(k, v);
    check('설정: 저장된 것과 다른 칸만 setSetting 으로 되돌린다', same(dst.settings, p.settings) && settingsDiff(p.settings, dst.settings).length === 0);

    // 하던 컵: 이 기기의 저장이 막혔거나 다른 기기에서 열어도 이어지고, 그만둔 컵은 되살아나지 않는다
    {
      const { gameStore } = await import('../../src/core/store_wire.js');
      const { createBus } = await import('../../src/core/bus.js');
      const hc = fakeHost();
      const visit = async (fn) => {
        const bus = createBus(), sv = createSave({ storage: null, bus });
        const box = await gameStore({ bus, save: sv }, { now, storage: null, claude: hc.claude });
        const r = fn(sv);
        bus.emit('scene', { id: 'menu', phase: 'enter' });
        await box.store.flush(); await box.store.idle();
        return r;
      };
      const begun = await visit((sv) => { T.startCup(sv, { seed: 5, human: 'kor' }); return T.loadCup(sv); });
      const later = await visit((sv) => { const g = T.loadCup(sv); T.abandonCup(sv); return [g, T.loadCup(sv)]; });
      const last = await visit((sv) => T.loadCup(sv));
      check('컵: 계정 저장으로 다시 열어도 하던 컵이 있다', !!begun && same(later[0], begun));
      check('컵: 그만둔 컵은 다시 열어도 없다', later[1] === null && last === null);
    }

    // 버전 올리기
    const V3 = { ...SCHEMA, career: { v: 3, steps: { 1: (d) => ({ ...d, me: { ...d.me, foot: 'R' } }), 2: (d) => { const { seed, ...rest } = d; return { ...rest, root: seed }; } } } };
    const hv = fakeHost();
    const v1 = await openStore({ now, storage: null, claude: hv.claude, schema: { ...SCHEMA, career: { v: 1, steps: {} } } });      // 버전 1 만 알던 옛 판
    await v1.read('career.1'); await v1.write('career.1', career(4));
    const v3 = await openStore({ now, storage: null, claude: hv.claude, schema: V3 });
    const u = await v3.read('career.1');
    check('rule 7: v1 → v2 → v3 을 차례로', u.ok && u.doc.v === 3 && u.from === 1 && u.doc.me.foot === 'R' && u.doc.root === 482913377 && !('seed' in u.doc));
    check('rule 7: 올리기만 하고 쓰지는 않는다', hv.docOf('career.1').v === 1);
    await v3.write('career.1', u.doc);
    const n = await v1.read('career.1');
    const nw = await v1.write('career.1', career(9));
    check('rule 7: 게임보다 새 문서는 읽기만 하고 버리지 않는다', n.ok && n.err === 'newer' && n.doc.root === 482913377 && nw.err === 'newer' && hv.docOf('career.1').v === 3);
    check('rule 7: 새 문서도 코드로 내보낼 수 있다', decodeText(v1.exportText('career.1')).ok);
    check('rule 7: 새 버전의 코드 들여오기는 거절 (newer)', (await v1.importText(v3.exportText('career.1'))).err === 'newer');
    const hr = fakeHost();
    const w1 = await openStore({ now, storage: null, claude: hr.claude, schema: { ...SCHEMA, career: { v: 1, steps: {} } } });
    await w1.read('career.1'); await w1.write('career.1', career(4));
    const w2 = await openStore({ now, storage: null, claude: hr.claude }), r2 = await w2.read('career.1');
    check('rule 7: 진짜 표도 버전 1 의 커리어를 지금 버전으로 올리고 칸은 그대로', SCHEMA.career.v >= 3 && r2.ok && r2.from === 1 && r2.doc.v === SCHEMA.career.v && same(r2.doc.me, career(4).me) && r2.doc.seed === 482913377);
    await w2.write('career.1', r2.doc); await w1.read('career.1');
    check('rule 7: 지금 버전으로 쓴 커리어를 옛 판은 읽기만 한다', hr.docOf('career.1').v === SCHEMA.career.v && (await w1.write('career.1', career(9))).err === 'newer' && hr.docOf('career.1').v === SCHEMA.career.v);
    // 단계(need · level): 버전은 같은데 이 앱이 모르는 리그가 든 저장 (TOP_SPEC 15.4)
    const hl = fakeHost(), high = SCHEMA.career.level + 1;
    const top = await openStore({ now, storage: null, claude: hl.claude, schema: { ...SCHEMA, career: { ...SCHEMA.career, level: high } } });
    await top.read('career.1'); await top.write('career.1', { ...career(4), v: SCHEMA.career.v, need: high });
    const low = await openStore({ now, storage: null, claude: hl.claude }), rl = await low.read('career.1');
    check('rule 7: 버전이 같아도 단계가 높은 저장은 newer 이고 읽기만 한다', rl.err === 'newer' && rl.doc.need === high && (await low.write('career.1', career(9))).err === 'newer' && hl.docOf('career.1').need === high);
    check('rule 7: need 가 없는 저장은 1 단계다', migrateDoc('career', { v: SCHEMA.career.v }).err === null && migrateDoc('career', { v: SCHEMA.career.v, need: SCHEMA.career.level }).err === null);
    check('rule 7: 걸음이 빠지면 막는다', migrateDoc('career', { v: 1 }, { career: { v: 3, steps: { 1: (d) => d } } }).err === 'migrate');
  },

  /** 커리어는 있는데 칸 요약(profile)이 없거나 깨졌을 때: 선수가 사라진 것으로 보이면 안 되고, 새 선수가 덮어도 안 된다 (13.2) */
  async lost() {
    const wait = () => new Promise((r) => { setTimeout(r, 450); });
    const run = async (storage, claude) => {                                // 게임을 한 번 여는 것
      const bus = createBus();
      const save = createSave({ storage, bus });
      const box = await gameStore({ bus, save }, { storage, claude });
      return { save, box, store: box.store };
    };
    for (const kind of ['local', 'db']) {
      const make = async () => {
        const h = kind === 'db' ? fakeHost() : null;
        const ls = kind === 'db' ? null : memStorage();
        const G = await run(ls, h ? h.claude : null);
        G.save.set('records', { played: 9, wins: 6 });
        await G.store.read('career.1'); await G.store.writeSeason('career.1', career(1, { mark: 'mine' })); await G.store.read('career.3'); await G.store.write('career.3', career(6));
        G.box.sync(); await wait(); await G.store.idle();
        const raw = (id) => (h ? h.data.get(h.at(id)) : ls.getItem('herokick.doc.' + id));
        const put = (id, v) => { if (h) { if (v == null) h.data.delete(h.at(id)); else h.data.set(h.at(id), v); } else if (v == null) ls.removeItem('herokick.doc.' + id); else ls.setItem('herokick.doc.' + id, v); };
        const cut = (id, n) => { if (h) { const v = JSON.parse(raw(id)); put(id, JSON.stringify({ ...v, json: v.json.slice(0, n) })); } else put(id, raw(id).slice(0, n)); };
        const empty = () => { const v = JSON.parse(raw('profile')); const d = h ? JSON.parse(v.json) : v.doc; const e = seal('profile', { ...d, slots: { 1: null, 2: null, 3: null } }, 1, d.rev, d.updatedAt); put('profile', JSON.stringify(h ? { ...v, json: JSON.stringify(e) } : { v: 1, doc: e })); };
        return { h, ls, raw, put, cut, empty, again: () => run(ls, h ? h.claude : null) };
      };
      for (const [name, hurt] of [['없어졌을 때', (x) => x.put('profile', null)], ['잘렸을 때', (x) => x.cut('profile', 90)], ['요약만 비었을 때', (x) => x.empty()]]) {
        const x = await make();
        const before = x.raw('career.1');
        hurt(x);
        const G = await x.again();
        const seen = await G.store.survey();
        check(`lost(${kind}): profile 이 ${name} 칸이 선수를 그대로 보인다`, seen[1].sum && seen[1].sum.name === '한결' && seen[1].sum.season === 3 && seen[3].sum && seen[3].sum.round === 6 && !seen[2].sum && !seen[2].err && seen[1].doc.mark === 'mine');
        await wait(); await G.store.idle();
        const fixed = await (await x.again()).store;
        check(`lost(${kind}): profile 이 ${name} 요약을 다시 적고 커리어는 건드리지 않는다`, G.store.state('profile').state === 'ready' && fixed.slots()[1] && fixed.slots()[1].name === '한결' && fixed.slots()[3] && x.raw('career.1') === before);
        if (name === '잘렸을 때') check(`lost(${kind}): 깨진 profile 은 원본을 남기고 다시 만든다`, G.box.linked.ok && G.box.linked.repaired && x.raw('profile.broken') && !faultOf('profile', kind === 'db' ? JSON.parse(JSON.parse(x.raw('profile')).json) : JSON.parse(x.raw('profile')).doc), JSON.stringify(G.box.linked));
        if (name === '잘렸을 때' && kind === 'local') check('lost(local): 설정과 기록은 save.js 에서 돌아온다', (await G.store.read('profile')).doc.records.wins === 6);
      }
      // 칸 화면(13.2): 요약이 온전하면 커리어 문서를 읽지 않는다. 빈 칸과 모자란 요약만 문서로 확인한다
      const q = await make();
      const Q = await q.again();
      const quick = await Q.store.survey({ quick: true });
      check(`lost(${kind}): 온전한 요약이면 문서를 읽지 않고 얼굴까지 그린다`, quick[1].sum.name === '한결' && quick[1].sum.look && quick[1].sum.h === 178 && !quick[1].doc && !quick[3].doc && Q.store.state('career.1').state === 'unread' && Q.store.state('career.3').state === 'unread' && Q.store.state('career.2').state === 'ready' && !quick[2].sum && !quick[2].err, JSON.stringify(quick[1].sum));
      const old = await make();
      { const v = JSON.parse(old.raw('profile')); const d = kind === 'db' ? JSON.parse(v.json) : v.doc; delete d.slots[1].look; const e = seal('profile', d, 1, d.rev, d.updatedAt); old.put('profile', JSON.stringify(kind === 'db' ? { ...v, json: JSON.stringify(e) } : { v: 1, doc: e })); }
      const O = await old.again();
      const part = await O.store.survey({ quick: true });
      check(`lost(${kind}): 얼굴이 없는 옛 요약은 문서로 확인하고 다시 적는다`, part[1].doc && part[1].sum.look && !part[3].doc && O.store.slots()[1].look, JSON.stringify(O.store.slots()[1]));
      const gone = await make();
      gone.put('career.1', null); gone.put('career.1.bak', null);
      const Z = await gone.again();
      const z1 = (await Z.store.survey({ quick: true }))[1].sum;
      const zr = await Z.store.read('career.1');
      const z2 = await Z.store.survey({ quick: true });
      check(`lost(${kind}): 요약만 남은 칸은 여는 순간 빈 칸이 된다`, z1 && zr.ok && !zr.doc && !z2[1].sum && !z2[1].err);
      const x = await make();
      x.cut('career.1', 400); x.put('career.1.bak', null); x.put('profile', null);
      const seen = await (await x.again()).store.survey();
      check(`lost(${kind}): 커리어와 요약이 모두 깨져도 빈 칸으로 보이지 않는다`, !seen[1].sum && seen[1].err === 'broken' && seen[3].sum);
      const y = await make();
      y.cut('career.1', 400);
      const G = await y.again();
      const s2 = await G.store.survey();
      check(`lost(${kind}): 첫 시즌에 깨져도 서명 때의 사본(.bak)으로 이어진다`, s2[1].sum && s2[1].sum.round === 1 && !s2[1].err);
    }
    const h = fakeHost();
    h.failGet = new Error('503');
    const G = await run(memStorage(), h.claude);
    const seen = await G.store.survey();
    check('lost: 저장소를 못 읽으면 칸마다 까닭이 있다', [1, 2, 3].every((n) => seen[n].err === 'read' && !seen[n].sum) && h.sets.length === 0);
  },

  /** 게임에 잇는 줄(store_wire.js): 진짜 save.js · bus.js 와 함께. 기기 = localStorage 하나 */
  async wire() {
    const h = fakeHost();
    const wait = async (box) => { await new Promise((r) => { setTimeout(r, 430); }); await box.store.idle(); };
    const device = async (storage, before) => {
      const bus = createBus();
      const save = createSave({ storage, bus });
      const ctx = { bus, save };
      if (before) before(ctx);
      const opening = gameStore(ctx, { storage, claude: h.claude });
      return { ctx, bus, save, opening, box: null };
    };
    const lsA = memStorage();
    const A = await device(lsA, ({ save }) => { save.setSetting('volume.music', 0.3); save.set('records', { played: 4, wins: 2 }); });
    A.box = await A.opening;
    check('wire: 실행마다 저장소 하나', await gameStore(A.ctx) === A.box);
    check('wire: 처음 열 때 옛 저장을 옮긴다', A.box.linked.ok && A.box.linked.moved.includes('records') && h.docOf('profile').records.wins === 2 && h.docOf('profile').settings.volume.music === 0.3, JSON.stringify(A.box.linked));
    const sets0 = h.sets.length;
    await wait(A.box);
    check('wire: 바뀐 것이 없으면 쓰지 않는다', h.sets.length === sets0);
    for (const v of [0.4, 0.5, 0.6]) A.save.setSetting('volume.music', v);
    await wait(A.box);
    check('wire: 막대를 세 번 움직여도 한 번 쓴다', h.sets.length === sets0 + 1 && h.docOf('profile').settings.volume.music === 0.6, `쓰기 ${h.sets.length - sets0}`);
    A.bus.emit('settings', { key: 'quality', value: 'low', settings: A.save.settings, override: true });
    await wait(A.box);
    check('wire: 주소 매개변수의 덮개는 저장하지 않는다', h.sets.length === sets0 + 1);

    const B = await device(memStorage());
    B.save.setSetting('radar', false);                                  // 저장소가 열리기 전에 사람이 바꾼 설정
    B.box = await B.opening;
    check('wire: 다른 기기의 설정과 기록이 돌아온다', B.box.linked.restored && B.save.settings.volume.music === 0.6 && B.save.get('records').wins === 2, JSON.stringify(B.box.linked));
    await wait(B.box);
    check('wire: 여는 동안 바꾼 설정은 덮지 않고 profile 로 간다', B.save.settings.radar === false && h.docOf('profile').settings.radar === false && h.docOf('profile').settings.volume.music === 0.6);

    B.bus.emit('match', { phase: 'load' });
    const sets1 = h.sets.length;
    B.save.setSetting('volume.sfx', 0.2);
    B.save.set('records', { played: 5, wins: 3 });
    await wait(B.box);
    const held = h.sets.length === sets1;
    B.bus.emit('match', { phase: 'end' });
    B.bus.emit('scene', { id: 'match', phase: 'exit' });
    await wait(B.box);
    check('wire: 경기 중에는 쓰지 않고 끝나면 쓴다', held && h.docOf('profile').settings.volume.sfx === 0.2 && h.docOf('profile').records.wins === 3);

    A.save.setSetting('haptics', false);                                // A 는 B 가 쓴 것을 모른다: 묻지 않고 그 위에 얹는다
    await wait(A.box);
    const both = h.docOf('profile');
    check('wire: 두 기기가 번갈아 써도 기록이 남는다', both.records.wins === 3 && both.settings.haptics === false && A.box.store.state('profile').state === 'ready');

    const N = await device(null, null);                                 // localStorage 가 막힌 호스트
    N.box = await N.opening;
    check('wire: localStorage 가 없어도 기록이 돌아온다', N.save.persistent === false && N.box.store.backend === 'db' && N.save.get('records').wins === 3);
    N.save.set('dream.1', { name: '우리 팀', team: ['a'] });
    N.bus.emit('scene', { id: 'menu', phase: 'enter' });
    await wait(N.box);
    const N2 = await device(null, null);
    N2.box = await N2.opening;
    check('wire: 드림팀도 다음 실행에 돌아온다', N2.save.get('dream.1').name === '우리 팀');

    const lsC = memStorage();
    const C = await device(lsC, ({ save }) => save.set('records', { played: 1, wins: 1 }));
    h.failGet = new Error('503');
    C.box = await C.opening;
    C.save.setSetting('volume.music', 0.1);
    await wait(C.box);
    const blocked = !C.box.linked.ok && C.box.linked.err === 'read' && h.docOf('profile').records.wins === 3;
    h.failGet = null;
    const again = await C.box.link();
    await wait(C.box);
    check('wire: 읽지 못하면 아무것도 쓰지 않고, 다시 시도하면 이어진다', blocked && again.ok && h.docOf('profile').settings.volume.music === 0.1 && h.docOf('profile').records.wins === 3, JSON.stringify([blocked, again]));
  },

  /** 기기 셋이 멋대로 읽고 쓰고 실패하고 다시 연다. 저장된 진행이 아무도 모르게 사라지는 일이 0 이어야 한다 */
  async fuzz() {
    let writes = 0;
    let silent = 0;
    let conflicts = 0;
    let chooses = 0;
    let wrongRev = 0;
    for (let seed = 1; seed <= 150; seed++) {
      const r = makeRng(seed, 'store.fuzz');
      const h = fakeHost({ shape: ['plain', 'snap', 'snapfn'][seed % 3] });
      const dev = [0, 1, 2].map(() => ({ ls: rand(r) < 0.8 ? memStorage() : null, s: null, doc: null }));
      let serial = 0;
      let last = null;                       // db 에 마지막으로 들어간 문서의 번호
      let lastRev = 0;
      let allowed = null;                    // 사람이 고른 덮어쓰기
      const look = () => {
        const d = h.docOf('career.1');
        if (!d || d.serial === last) return;
        writes += 1;
        if (d.parent !== last && allowed !== d.serial) silent += 1;
        if (d.rev <= lastRev) wrongRev += 1;
        last = d.serial; lastRev = d.rev;
      };
      const open = async (d) => {
        d.s = await openStore({ now, storage: d.ls, claude: h.claude });
        const g = await d.s.read('career.1');
        await d.s.idle(); look();             // 이 기기에서만 이어 쓴 것을 뒤에서 올린다
        d.doc = g.doc;
        if (g.err === 'choose') { chooses += 1; await choose(d); }
      };
      const choose = async (d) => {
        const pick = rand(r) < 0.5 ? 'mine' : 'theirs';
        if (pick === 'mine') allowed = JSON.parse(JSON.stringify(decodeText(d.s.exportText('career.1')).doc.serial));
        const g = await d.s.resolve('career.1', pick);
        look();
        d.doc = g.doc;
        if (!g.ok) d.s = null;
      };
      for (const d of dev) await open(d);
      for (let i = 0; i < 40; i++) {
        const d = dev[randInt(r, 0, 2)];
        if (!d.s || rand(r) < 0.12) { await open(d); if (!d.s) continue; }
        h.failSet = rand(r) < 0.1 ? new Error('503') : null;
        const doc = { ...(d.doc || {}), serial: ++serial, parent: d.doc ? d.doc.serial : null, me: { name: 'x' } };
        const w = await d.s.write('career.1', doc);
        h.failSet = null;
        look();
        if (w.ok) d.doc = doc;
        else if (w.err === 'conflict') { conflicts += 1; await choose(d); } else if (w.err !== 'write') d.s = null;
      }
    }
    check('fuzz: 모르게 사라진 진행 0', silent === 0, `기기 3대 × 150번, 쓰기 ${writes}, 충돌 ${conflicts}, 고르기 ${chooses}, 사라짐 ${silent}`);
    check('fuzz: rev 는 늘 오른다', wrongRev === 0, `어긋남 ${wrongRev}`);
  },
};

const want = process.argv.slice(2).filter((a) => !a.startsWith('-'));
const t0 = Date.now();
for (const name of want.length ? want : Object.keys(parts)) {
  if (!parts[name]) { console.log(`모르는 묶음 ${name}. 있는 것: ${Object.keys(parts).join(' ')}`); process.exit(2); }
  const p0 = pass;
  const f0 = fail;
  await parts[name]();
  console.log(`${name.padEnd(9)} PASS ${pass - p0}  FAIL ${fail - f0}`);
}
console.warn = quiet;
console.log(`store_proof: PASS ${pass}  FAIL ${fail}  (${((Date.now() - t0) / 1000).toFixed(1)}초)`);
process.exit(fail ? 1 : 0);
