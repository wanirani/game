// arms.mjs — 갈래들. 갈래 = (x, k) => 영웅의 목록 [{ id, R }]. x = 바탕의 한 줄, k = 커리어 번호, n = 라운드
import { DATA, load } from './lib.mjs';
import fs from 'node:fs'; import { ROOT } from './lib.mjs';
const H = await load('src/career/hero.js');
const all = Object.values(JSON.parse(fs.readFileSync(ROOT + '/src/data/roster.json', 'utf8')).heroes);
export const BY = { GK: [], DF: [], MF: [], FW: [] }; for (const h of all) BY[h.role].push(h.id);
export const CAPS = all.filter((h) => h.role === 'FW' && h.specials.ultimate).map((h) => h.id);
const no = (x) => { const [, , k, r] = x.id.split('.'); return +k * 11 + +r; };
/** 돌려 가며 고르기: 포지션은 라운드마다, 사람은 경기마다. 내가 그 자리의 주인이면 다음 포지션 */
export function pick(x, want, taken = [], salt = 0) {
  const n = no(x) + salt, order = want ? [want] : ['FW', 'DF', 'MF', 'GK'].map((_, i, a) => a[(n + i) % 4]);
  for (const r of order) { const L = BY[r]; for (let j = 0; j < L.length; j++) { const id = L[(Math.floor(n / 4) + j + (want ? n : 0)) % L.length]; if (!taken.includes(id) && H.seatOf(id, x.my, taken.map((t) => H.seatOf(t, x.my))) >= 0) return id; } }
  return null;
}
export function dress(x, heroes) {
  const p = H.placeHeroes(x.cfg.home.lineup, x.my, heroes, x.eff);
  return { cfg: { ...x.cfg, home: { ...x.cfg.home, lineup: p.list, captain: p.captain } }, seats: p.seats };
}
