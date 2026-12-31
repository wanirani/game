// men_low.mjs — men_pack.py 의 men.bin (v2) + low/*.json → 게임이 읽는 men.bin (v3).   node men_low.mjs <v2 men.bin> <나가는 men.bin> <low 폴더>
//   ① 머리카락의 점을 처음 쓰이는 차례로 다시 매긴다(그림은 한 점도 안 바뀐다) ② 색인은 앞 번호와의 차이로 (한두 바이트) ③ 뼈의 몫 셋은 합이 255 라 둘만 ④ 성긴 색인 lo_(그림: 얼굴과 머리카락만) · ls_(그림자: 모두)
import fs from 'node:fs';
const [IN, OUT, LOW = 'low'] = process.argv.slice(2), buf = fs.readFileSync(IN), len = buf.readUInt32LE(4), head = JSON.parse(buf.subarray(8, 8 + len).toString('utf8')), at = 8 + len;
if (head.v !== 2) throw new Error('v2 가 아니다');
const T = { u16: Uint16Array, i16: Int16Array, u8: Uint8Array, i8: Int8Array }, A = {}; for (const [k, [o, n, t]] of Object.entries(head.arrays)) A[k] = [t, new T[t](new Uint8Array(buf.subarray(at + o, at + o + n * T[t].BYTES_PER_ELEMENT)).buffer)];
const zz = (d) => (d < 0 ? -2 * d - 1 : 2 * d);
function code(ix) { const o = []; let p = 0; for (const i of ix) { const z = zz(i - p); if (z > 16383) throw new Error('차이가 크다'); if (z < 128) o.push(z); else o.push(128 | (z & 127), z >> 7); p = i; } return Uint8Array.from(o); }
/** 성긴 목록의 세모는 차례가 상관없다: 적게 드는 것부터 */
function tidy(ix) { const n = ix.length / 3, left = new Set(Array.from({ length: n }, (_, i) => i)), out = []; let p = 0; while (left.size) { let c0 = 1e9, t0 = -1, r0 = 0; for (const t of left) for (let r = 0; r < 3; r++) { let c = 0, q = p; for (let k = 0; k < 3; k++) { const i = ix[t * 3 + (r + k) % 3], z = zz(i - q); c += (z < 128 ? 1 : 2) * 1e4 + z; q = i; } if (c < c0) { c0 = c; t0 = t; r0 = r; } } left.delete(t0); for (let k = 0; k < 3; k++) { p = ix[t0 * 3 + (r0 + k) % 3]; out.push(p); } } return out; }
// 그림에는 성긴 색인을 쓰지 않는 것: 늘어진 머리(가닥이 얇아 조금만 접어도 살 · 외곽선의 색이 비치고 꽁지가 가늘어진다), 02 · 17(정수리의 테두리가 패이거나 울퉁불퉁하다), 10(정수리에 살의 점이 비친다), 몸(접을 것이 적고, 소매 · 맨팔의 밝은 면이 바뀐다)
const OWN = new Set(['h02', 'h06', 'h08', 'h10', 'h16', 'h17', 'h19', 'shirt', 'shorts', 'arms', 'hands', 'legs', 'socks', 'boots', 'gk_sleeves', 'gk_gloves', 'headband']);
const low = (name, map) => { const f = `${LOW}/${name}.json`; if (!fs.existsSync(f)) return; const { full, lists: [a, s] } = JSON.parse(fs.readFileSync(f)), m = map ? (l) => l.map((i) => map[i]) : (l) => l; if (!OWN.has(name) && a.length / 3 < full * 0.9) A['lo_' + name] = ['d', code(tidy(m(a)))]; A['ls_' + name] = ['d', code(tidy(m(s)))]; };
const two = (w) => { const o = new Uint8Array(w.length / 3 * 2); for (let i = 0; i < w.length / 3; i++) { if (w[i * 3] + w[i * 3 + 1] + w[i * 3 + 2] !== 255) throw new Error('몫의 합'); o[i * 2] = w[i * 3]; o[i * 2 + 1] = w[i * 3 + 1]; } return o; };
A.weight = ['u8', two(A.weight[1])]; A.index = ['d', code(A.index[1])]; low('head');
head.hair.forEach((h, i) => { const k = 'h' + String(i).padStart(2, '0'), H = A['hi_' + k]; if (!H) return; const n = A['ha_' + k][1].length, map = new Int32Array(n).fill(-1); let c = 0; for (const v of H[1]) if (map[v] < 0) map[v] = c++; for (let v = 0; v < n; v++) if (map[v] < 0) map[v] = c++;
  for (const [q, w] of [['hp_', 3], ['hn_', 3], ['hu_', 2], ['ha_', 1], ['hw_', 3]]) { const a = A[q + k][1], o = new a.constructor(a.length); for (let v = 0; v < n; v++) for (let e = 0; e < w; e++) o[map[v] * w + e] = a[v * w + e]; A[q + k][1] = o; }
  A['hw_' + k][1] = two(A['hw_' + k][1]); A['hi_' + k] = ['d', code(H[1].map((v) => map[v]))]; low(k, map); });
for (const n of ['shirt', 'shorts', 'arms', 'hands', 'legs', 'socks', 'boots', 'gk_sleeves', 'gk_gloves', 'headband']) low(n);
// 크기가 두 바이트인 것부터 늘어놓는다 (자리를 맞춘다)
head.v = 3; head.arrays = {}; let o = 0; const wide = Object.entries(A).sort((a, b) => (b[1][1].BYTES_PER_ELEMENT - a[1][1].BYTES_PER_ELEMENT)); for (const [k, [t, a]] of wide) { head.arrays[k] = [o, a.length, t === 'd' ? 'u8' : t]; o += a.byteLength; }
let js = Buffer.from(JSON.stringify(head)); js = Buffer.concat([js, Buffer.alloc((4 - (js.length % 4)) % 4, 32)]); const h8 = Buffer.alloc(8); h8.write('HKMN'); h8.writeUInt32LE(js.length, 4);
fs.writeFileSync(OUT + '.new', Buffer.concat([h8, js, ...wide.map(([, [, a]]) => Buffer.from(a.buffer, a.byteOffset, a.byteLength))])); fs.renameSync(OUT + '.new', OUT);
const sum = (p) => wide.filter(([k]) => p.test(k)).reduce((s, [, [, a]]) => s + a.byteLength, 0); console.log('들어온', buf.length, '나간', fs.statSync(OUT).size, '머리글', js.length, 'hi', sum(/^hi_/), 'hw', sum(/^hw_/), 'lo', sum(/^lo_/), 'ls', sum(/^ls_/));
