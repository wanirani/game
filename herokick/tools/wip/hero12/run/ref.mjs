// ref.mjs — 만든 게임이 이 설계서가 잰 것과 같은지 보는 예 60판. TREE=<시제품의 나무> node ref.mjs
import fs from 'node:fs'; import zlib from 'node:zlib';
import { P, play, readCfg } from './lib.mjs';
import { dress } from './arms.mjs';
import { ARMS } from './list.mjs';
const G = { gc: 0, ga: 2, gs: 3, gzf: 5, gzm: 5, gzd: 5, gdz: 5 }, out = [], roles = ['FW', 'MF', 'DF', 'GK'];
const plan = []; let k = 0;
for (const t of [1, 2, 3, 4, 5]) for (const a of ['gc', 'ga', 'gs', 'gzf', 'gzm', 'gzd', ...(t > 2 ? ['gdz'] : [])]) for (let i = 0; i < 2; i++) plan.push([t, a, roles[k % 4], (k++ * 7) % 40]);
for (let i = 0; i < 4; i++) plan.push([0, 'gc', roles[i], 5 + i * 9]);
const tagOf = (t) => (t ? 'e.8000' : 'w.8000');
for (const [t, a, r, n0] of plan) {
  const L = readCfg(t, r, tagOf(t)); let n = n0, x, list;
  for (;; n++) { x = L[n % L.length]; list = ARMS[a].heroes(x, t); if (list) break; }
  const d = dress(x, list);
  out.push({ arm: a, id: x.id, tier: t, role: r, my: x.my, eff: x.eff, half: x.half, ace: x.ace, heroes: list.map((h) => ({ id: h.id, g: G[a] })), cfg: x.cfg, seats: d.seats, defs: d.seats.map((s) => d.cfg.home.lineup[s]), captain: d.cfg.home.captain, res: play(d.cfg, x) });
}
fs.writeFileSync(P + '/../ref12.json.gz', zlib.gzipSync(JSON.stringify(out), { level: 9 }));
console.log(out.length, fs.statSync(P + '/../ref12.json.gz').size);
