// sum.mjs — 결과 표. node sum.mjs --base base.a --arms raw3,cap77 [--by role|seat|all] [--tiers 1,2,3,4,5] [--full]
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const P = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'out');
const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i < 0 ? d : process.argv[i + 1]; };
const files = fs.readdirSync(P).filter((f) => f.endsWith('.jsonl'));
const readAll = (re) => files.filter((f) => re.test(f)).flatMap((f) => fs.readFileSync(path.join(P, f), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)));
const esc = (s) => s.replace(/[.]/g, '\\.');
const B = arg('base', 'base.a').split(',').flatMap((b) => readAll(new RegExp('^' + esc(b) + '\\.T')));
const tiers = arg('tiers', '1,2,3,4,5').split(',').map(Number), arms = arg('arms', '').split(',').filter(Boolean), by = arg('by', '');
const W = (x) => (x.s[0] > x.s[1] ? 1 : 0), PT = (x) => (x.s[0] > x.s[1] ? 1 : x.s[0] === x.s[1] ? 0.5 : 0), GD = (x) => x.s[0] - x.s[1];
const base = new Map(); for (const x of B) { const b = base.get(x.id) || base.set(x.id, []).get(x.id); b.push(x); }
const mean = (L, f) => L.reduce((a, x) => a + f(x), 0) / (L.length || 1);
const MY = { GK: 0, DF: 1, MF: 2, FW: 3 };
function row(L, name) {
  const n = L.length; if (!n) return;
  const D = L.filter((x) => base.has(x.id)).map((x) => { const b = base.get(x.id); return [W(x) - mean(b, W), PT(x) - mean(b, PT), GD(x) - mean(b, GD), mean(b, W)]; });
  const ms = (i) => { const m = mean(D, (d) => d[i]), v = mean(D, (d) => (d[i] - m) ** 2); return [m, 1.96 * Math.sqrt(v / D.length)]; };
  const [dw, ew] = ms(0), [dp, ep] = ms(1), [dg, eg] = ms(2), f1 = (x) => (100 * x).toFixed(1), s1 = (x) => (x >= 0 ? '+' : '') + f1(x);
  const me = (x) => MY[x.r], hs = (x, f) => (x.h || []).reduce((a, i) => a + f(i), 0);
  const tg = mean(L, (x) => x.g.reduce((a, b) => a + b, 0)), ts = mean(L, (x) => x.sh[0]), fw = L.filter((x) => x.r === 'FW' || x.r === 'MF');
  const spk = (p) => mean(L, (x) => x.sp.filter((q) => p(q, x)).length);
  console.log(name.padEnd(20), String(n).padStart(5), '승', f1(mean(L, W)).padStart(5), '차', (s1(dw) + '±' + f1(ew)).padStart(10), '점', (s1(dp) + '±' + f1(ep)).padStart(10), '골차', ((dg >= 0 ? '+' : '') + dg.toFixed(2) + '±' + eg.toFixed(2)).padStart(10),
    '골', mean(L, (x) => x.s[0]).toFixed(2) + ':' + mean(L, (x) => x.s[1]).toFixed(2), '슛', ts.toFixed(1) + ':' + mean(L, (x) => x.sh[1]).toFixed(1),
    '내골', f1(mean(fw, (x) => x.g[me(x)]) / (mean(fw, (x) => x.g.reduce((a, b) => a + b, 0)) || 1)) + '%', '내슛', f1(mean(fw, (x) => x.S[me(x)]) / mean(fw, (x) => x.sh[0])) + '%', '평점', mean(L, (x) => x.rt[me(x)]).toFixed(2), '내MVP', f1(mean(L, (x) => (x.mvp === me(x) ? 1 : 0))),
    '영웅골', mean(L, (x) => hs(x, (i) => x.g[i])).toFixed(2), '영평', (mean(L, (x) => hs(x, (i) => x.rt[i]) / ((x.h || []).length || 1))).toFixed(2), '영MVP', f1(mean(L, (x) => ((x.h || []).includes(x.mvp) ? 1 : 0))),
    '필', spk(() => 1).toFixed(2), '나', spk((q, x) => q[0] === me(x)).toFixed(2), '영', spk((q, x) => (x.h || []).includes(q[0])).toFixed(2), '상대', spk((q) => q[0] > 4).toFixed(2), '3초', mean(L, (x) => x.near).toFixed(3), '맞', mean(L, (x) => x.ans).toFixed(3), '느', mean(L, (x) => x.T[2]).toFixed(0), '멈', mean(L, (x) => x.T[1]).toFixed(0));
}
const groups = by === 'role' ? (x) => '내' + x.r : by === 'seat' ? (x) => '칸' + (x.h || []).join('') : null;
for (const t of tiers) row(B.filter((x) => x.t === t), `T${t} base`);
if (tiers.length > 1) row(B.filter((x) => tiers.includes(x.t)), '모두 base');
for (const a of arms) { const L = readAll(new RegExp('^arm\\.' + esc(a) + '\\.T')).filter((x) => tiers.includes(x.t)); if (!L.length) continue;
  if (!process.argv.includes('--pool')) for (const t of tiers) { const l = L.filter((x) => x.t === t); row(l, `T${t} ${a}`); if (groups) for (const g of [...new Set(l.map(groups))].sort()) row(l.filter((x) => groups(x) === g), `   ${g}`); }
  row(L, `모두 ${a}`); if (groups) for (const g of [...new Set(L.map(groups))].sort()) row(L.filter((x) => groups(x) === g), `   ${g}`); }
