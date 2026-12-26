// src/core/store_carry.js — 파일 하나로 묶은 게임(tools/onefile.mjs --carry)에 담아 온 저장을 빈 칸에 넣는다. 담당 core.
//# allFunctionsCalledOnLoad
//
//   carry(store, codes) → [{ n, name } | { full: true, name }]      codes = 글자 코드(HK1.…)의 목록
//
// 차 있는 칸은 건드리지 않는다. 그 선수가 이미 있고 여기서 더 뛰었으면(같아도) 넣지 않는다. 한 코드는 이 기기에서 한 번만 넣는다: 넣은 뒤에 이어서 뛴 것도, 일부러 비운 칸도 되돌리지 않는다.
// 빈 칸이 없으면 표시를 남기지 않는다 → 칸을 비우고 다시 열면 들어간다. 저장소가 막힌 곳(memory)에서는 열 때마다 새로 넣는다.

import { SAVE_PREFIX } from './save.js';
import { samePlayer, ahead } from './store_file.js';

const KEY = SAVE_PREFIX + 'carried';
const marks = () => { try { const v = JSON.parse(globalThis.localStorage.getItem(KEY)); return Array.isArray(v) ? v : []; } catch { return []; } };
const mark = (id) => { try { globalThis.localStorage.setItem(KEY, JSON.stringify([...marks(), id].slice(-20))); } catch { /* 막힌 저장소 */ } };

export async function carry(store, codes) {
  const out = [];
  for (const code of Array.isArray(codes) ? codes : []) {
    const id = String(code).slice(-8);                                  // 코드 끝의 확인 값
    if (marks().includes(id)) continue;
    const got = await store.importText(String(code));
    if (!got.ok || !/^career\.[123]$/.test(got.docId)) { console.warn('[hk:core] carry: ' + (got.err || got.docId)); continue; }
    const doc = got.doc;                                                // 코드의 확인 값이 맞으면 게임이 쓴 문서다. 모양은 칸을 열 때 다시 본다 (career/state.js 의 migrate)
    const name = (doc.me && doc.me.name) || '';
    const slots = await store.survey();
    if ([1, 2, 3].some((i) => samePlayer(slots[i].doc, doc) && ahead(slots[i].doc, doc) >= 0)) { mark(id); continue; }
    const n = [1, 2, 3].find((i) => !slots[i].sum && !slots[i].err);
    if (!n) { out.push({ full: true, name }); continue; }
    const r = await store.write('career.' + n, doc);
    if (!r.ok) { console.warn('[hk:core] carry: ' + r.err); continue; }
    mark(id);
    out.push({ n, name });
  }
  return out;
}
