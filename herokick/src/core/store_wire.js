// src/core/store_wire.js — 저장소(store.js)를 게임에 잇는 줄 (docs/CAREER_SPEC.md 13.4 · 13.5 · 13.7). 담당 core. 타이틀이 뜬 뒤에 받는다.
//# allFunctionsCalledOnLoad
//
//   const box = await gameStore(ctx);           실행마다 하나. 두 번 불러도 같은 것이다. ctx = { bus, save }
//   box.store                                    저장소
//   box.link() → { ok, err, moved, restored, repaired }    옛 저장 옮기기 + 다른 기기에서 온 profile 을 save.js 에 되돌리기. 여는 때 한 번 불린다.
//                                                 실패(막힘)했으면 대화 상자의 '다시 시도' 가 다시 부른다. 마지막 답은 box.linked
//   box.carried                                  파일에 담아 온 저장을 넣은 결과 (store_carry.js). 도전 모드가 한 번 알리고 비운다
//   box.sync()                                   save.js 에서 바뀐 열쇠만 profile 로 보낸다 (장면이 바뀔 때 · 설정을 바꿀 때 저절로)
//   box.saveNow(id, doc) → { ok, err }           지금 쓴다 (저장하기). 고른 선수와, 모아 둔 설정 · 기록까지 들어간 것을 보고서야 ok 다
//   box.pack(extra) → [글자 코드]                 저장 파일에 담을 것 모두. extra = { 문서 id: 아직 쓰지 못한 문서 }
//   box.gain(doc) → 계획 · box.bring(rows, file, plan) → { ok, err, at, done }  불러오기 (store_file.js 의 계획대로 쓴다). at = 막힌 칸
//
// 타이틀은 지금처럼 save.js 를 동기로 읽는다. localStorage 가 막힌 호스트에서도 기록이 남는 것은 되돌리기 덕분이다.

import { openStore } from './store.js';
import { DOC_IDS, seal, encodeText } from './store_code.js';
import { SCHEMA, PROFILE_KEYS, profileFromSave, settingsDiff } from './store_migrate.js';
import { mergeProfile, applyProfile } from './store_file.js';
import { defaultSettings } from './save.js';

const boxes = new WeakMap();
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

export function gameStore(ctx, opts) {
  if (!boxes.has(ctx)) boxes.set(ctx, open(ctx, opts));
  return boxes.get(ctx);
}

async function open(ctx, opts) {
  const { bus, save } = ctx;
  const touched = new Set();                   // 여는 동안 사람이 바꾼 설정: 되돌리기가 덮지 않는다
  let restoring = false;
  let base = null;                             // 마지막으로 profile 에 보낸 모습. null = 아직 잇지 못함
  let box = null;
  bus.on('settings', (ev) => {
    if (!ev || ev.override || restoring) return;
    touched.add(ev.key);
    if (box) box.sync();
  });

  const store = await openStore(opts);

  function restore(doc) {
    const before = profileFromSave(save);
    restoring = true;
    for (const [k, v] of settingsDiff(doc.settings, save.settings)) if (!touched.has(k)) save.setSetting(k, v);
    restoring = false;
    for (const k of PROFILE_KEYS) if (doc[k] && !same(doc[k], before[k])) save.set(k, doc[k]);
    (doc.dream || []).forEach((d, i) => { if (d && !same(d, before.dream[i])) save.set('dream.' + i, d); });
  }

  box = {
    store,
    linked: null,
    carried: [],
    async link() {
      let m = await store.migrateFrom(save);
      let repaired = false;
      if (!m.ok && m.err === 'broken') {       // 깨진 profile 은 다시 만든다: 설정과 기록은 save.js 에서, 칸 요약은 커리어 문서에서(survey). 원본은 profile.broken 에 남아 있다
        await store.remove('profile');
        m = await store.migrateFrom(save);
        repaired = m.ok;
      }
      const p = m.ok ? await store.read('profile') : null;
      const ok = !!(p && p.ok);
      const fresh = ok && !!(p.fresh || m.fresh) && !!p.doc && p.err !== 'newer';
      if (fresh) restore(p.doc);
      box.linked = { ok, err: p ? p.err : m.err, moved: m.moved, restored: fresh, repaired };
      // 거울이 뒤처지지 않았으면 save.js 가 더 새것이다: profile 에 없는 것을 마저 보낸다 (지난번에 모으다 창을 닫은 몫)
      if (ok) { base = p.doc || {}; box.sync(); }
      return box.linked;
    },
    sync() {
      if (!base) return;
      const cur = profileFromSave(save);
      const diff = {};
      for (const k of Object.keys(cur)) if (k !== 'slots' && cur[k] != null && !same(cur[k], base[k])) diff[k] = cur[k];
      if (!Object.keys(diff).length) return;
      base = cur;
      store.writeSoon('profile', (d) => ({ ...(d || {}), ...diff, migratedFrom: 1 }));
    },
    async saveNow(id = null, doc = null) {
      const a = id && doc ? await store.write(id, doc) : { ok: true, err: null };
      if (!base) await box.link();               // 여는 때 막혔으면 한 번 더 잇는다
      box.sync();
      await store.flush();
      const b = await store.update('profile', (d) => d || {});
      return { ok: a.ok && b.ok, err: a.err || b.err || null };
    },
    async pack(extra = {}) {
      const unseen = (id) => { const x = store.state(id); return !extra[id] && (x.state === 'unread' || (x.state === 'blocked' && x.err === 'read')); };      // 방금 읽지 못한 것은 한 번 더
      await Promise.all(DOC_IDS.map((id) => (unseen(id) ? store.read(id) : null)));
      const at = Math.floor(Date.now() / 1000);
      const wrap = (id, body) => encodeText(id, seal(id, JSON.parse(JSON.stringify(body)), SCHEMA[id.split('.')[0]].v, store.state(id).rev, at));
      const { slots, ...mine } = profileFromSave(save);                                 // save.js 가 언제나 더 새것이다. 칸 요약은 선수의 문서에서 다시 나온다
      return DOC_IDS.map((id) => (extra[id] ? wrap(id, extra[id]) : id === 'profile' ? wrap(id, mine) : store.exportText(id))).filter(Boolean);
    },
    gain(doc) { return mergeProfile(profileFromSave(save), doc, defaultSettings()); },
    /** rows = planLoad 의 답(고른 것까지). 하나가 막히면 거기서 멈춘다: 앞의 것은 들어갔고 done 에 있다. 들어간 줄에는 done 을 적어 두어, 다시 불러도 두 번 쓰지 않는다 */
    async bring(rows, file, plan = null) {
      const done = [];
      for (const r of rows) {
        const n = r.options[r.pick].to;
        if (!r.done && n) {
          const w = await store.replace('career.' + n, r.doc);
          if (!w.ok) return { ok: false, err: w.err, at: n, done };
          r.done = { n, name: r.sum.name, kept: w.kept };
        }
        if (r.done) done.push(r.done);
      }
      if (plan) { applyProfile(save, plan); box.sync(); }
      for (const id of ['league', 'cup', 'worldcup', 'edit']) {                          // 하던 대회: 이 기기에 없을 때만
        if (!file.docs[id]) continue;
        const cur = await store.read(id);
        if (cur.ok && !cur.doc) await store.write(id, file.docs[id]);
      }
      await store.flush();
      return { ok: true, err: null, done };
    },
  };

  bus.on('match', (ev) => { if (ev && ev.phase === 'load') store.hold(true); if (ev && ev.phase === 'end') store.hold(false); });
  bus.on('scene', (ev) => { if (ev && ev.phase === 'exit' && ev.id === 'match') store.hold(false); box.sync(); });
  if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { if (document.hidden) { box.sync(); store.flush(); } });
  await box.link();
  if (globalThis.HK_CARRY) {                   // 파일 하나로 묶은 게임에만 있다
    try { box.carried = await (await import('./store_carry.js')).carry(store, globalThis.HK_CARRY); } catch (e) { console.warn('[hk:core] carry: ' + (e && e.message)); }
  }
  store.lift().catch(() => {});               // 계정 저장이 처음 생긴 판: 하던 기록을 뒤에서 올려 둔다
  return box;
}
