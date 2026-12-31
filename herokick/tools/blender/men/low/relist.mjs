// relist.mjs — 지금의 men.bin (v3) 에서 몸 조각의 그림자 색인(ls_)만 새로 넣는다: 몸(generic.glb)의 점이나 세모가 바뀌었을 때. 얼굴 · 머리카락은 한 바이트도 안 건드린다.
//   g++ -O3 -march=native -ffast-math -std=c++17 -o $W/simp simp.cpp && W=<일터> node low.mjs shirt arms gk_sleeves && node relist.mjs <men.bin> <나가는 men.bin> <일터>/low shirt arms gk_sleeves
import fs from 'node:fs';
const [IN, OUT, LOW, ...names] = process.argv.slice(2), buf = fs.readFileSync(IN), len = buf.readUInt32LE(4), head = JSON.parse(buf.subarray(8, 8 + len).toString('utf8')), at = 8 + len, B = { u8: 1, i8: 1, u16: 2, i16: 2 };
if (head.v !== 3) throw new Error('v3 이 아니다');
const code = (ix) => { const o = []; let p = 0; for (const i of ix) { const d = i - p, z = d < 0 ? -2 * d - 1 : 2 * d; if (z > 16383) throw new Error('차이가 크다'); if (z < 128) o.push(z); else o.push(128 | (z & 127), z >> 7); p = i; } return Buffer.from(o); };
/** 세모의 차례는 상관없다: 적게 드는 것부터 (men_low.mjs 와 같다) */
function tidy(ix) { const n = ix.length / 3, left = new Set(Array.from({ length: n }, (_, i) => i)), out = [], zz = (d) => (d < 0 ? -2 * d - 1 : 2 * d); let p = 0; while (left.size) { let c0 = 1e9, t0 = -1, r0 = 0; for (const t of left) for (let r = 0; r < 3; r++) { let c = 0, q = p; for (let k = 0; k < 3; k++) { const i = ix[t * 3 + (r + k) % 3], z = zz(i - q); c += (z < 128 ? 1 : 2) * 1e4 + z; q = i; } if (c < c0) { c0 = c; t0 = t; r0 = r; } } left.delete(t0); for (let k = 0; k < 3; k++) { p = ix[t0 * 3 + (r0 + k) % 3]; out.push(p); } } return out; }
const parts = Object.entries(head.arrays).map(([k, [o, n, t]]) => { if (!names.includes(k.slice(3)) || !k.startsWith('ls_')) return [k, n, t, buf.subarray(at + o, at + o + n * B[t])]; const L = JSON.parse(fs.readFileSync(`${LOW}/${k.slice(3)}.json`)).lists[1], c = code(tidy(L)); console.log(k, n, '→', c.length, '바이트, 세모', L.length / 3); return [k, c.length, 'u8', c]; });
let o = 0; head.arrays = {}; for (const [k, n, t, b] of parts) { head.arrays[k] = [o, n, t]; o += b.length; }
let js = Buffer.from(JSON.stringify(head)); js = Buffer.concat([js, Buffer.alloc((4 - (js.length % 4)) % 4, 32)]); const h8 = Buffer.alloc(8); h8.write('HKMN'); h8.writeUInt32LE(js.length, 4);
fs.writeFileSync(OUT + '.new', Buffer.concat([h8, js, ...parts.map((p) => p[3])])); fs.renameSync(OUT + '.new', OUT); console.log('men.bin', buf.length, '→', fs.statSync(OUT).size);
