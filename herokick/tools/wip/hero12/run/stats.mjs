import fs from 'node:fs'; import { P, ungz } from './lib.mjs';
const K = ['speed','shot','power','pass','defense','technique','stamina'];
const box = {};
for (const f of fs.readdirSync(P + '/cfg')) { const m = /T(\d)\.(\w+)\.jsonl/.exec(f); if (!m) continue;
  for (const l of ungz(P + '/cfg/' + f).split('\n')) { if (!l) continue; const x = JSON.parse(l);
    x.cfg.home.lineup.forEach((d, i) => { const w = i === x.my ? 'ME' + m[2] : 'mate' + i; add(m[1], w, d); });
    x.cfg.away.lineup.forEach((d, i) => add(m[1], 'foe' + i, d)); } }
function add(t, w, d) { const b = ((box[t] ||= {})[w] ||= { n: 0, ovr: 0, s: {} }); b.n++; b.ovr += d.ovr || 0; for (const k in d.stats) b.s[k] = (b.s[k] || 0) + d.stats[k]; }
for (const t in box) { console.log('T' + t); for (const w of Object.keys(box[t]).sort()) { const b = box[t][w]; console.log(' ', w.padEnd(7), String(b.n).padStart(4), (b.ovr / b.n).toFixed(1), Object.entries(b.s).map(([k, v]) => k.slice(0, 4) + ' ' + (v / b.n).toFixed(1)).join('  ')); } }
