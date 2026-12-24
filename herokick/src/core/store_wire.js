// src/core/store_wire.js — 저장소(store.js)를 게임에 잇는 줄 (docs/CAREER_SPEC.md 13.4 · 13.5 · 13.7). 담당 core. 타이틀이 뜬 뒤에 받는다.
//
//   const box = await gameStore(ctx);           실행마다 하나. 두 번 불러도 같은 것이다. ctx = { bus, save }
//   box.store                                    저장소
//   box.link() → { ok, err, moved, restored, repaired }    옛 저장 옮기기 + 다른 기기에서 온 profile 을 save.js 에 되돌리기. 여는 때 한 번 불린다.
//                                                 실패(막힘)했으면 대화 상자의 '다시 시도' 가 다시 부른다. 마지막 답은 box.linked
//   box.sync()                                   save.js 에서 바뀐 열쇠만 profile 로 보낸다 (장면이 바뀔 때 · 설정을 바꿀 때 저절로)
//
// 타이틀은 지금처럼 save.js 를 동기로 읽는다. localStorage 가 막힌 호스트에서도 기록이 남는 것은 되돌리기 덕분이다.

import { openStore } from './store.js';
import { PROFILE_KEYS, profileFromSave, settingsDiff } from './store_migrate.js';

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
  };

  bus.on('match', (ev) => { if (ev && ev.phase === 'load') store.hold(true); if (ev && ev.phase === 'end') store.hold(false); });
  bus.on('scene', (ev) => { if (ev && ev.phase === 'exit' && ev.id === 'match') store.hold(false); box.sync(); });
  if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { if (document.hidden) { box.sync(); store.flush(); } });
  await box.link();
  store.lift().catch(() => {});               // 계정 저장이 처음 생긴 판: 하던 기록을 뒤에서 올려 둔다
  return box;
}
