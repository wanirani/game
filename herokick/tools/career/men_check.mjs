// tools/career/men_check.mjs — 일반 선수의 두상 묶음(assets/chars/men)과 배역(src/gfx/chars/casting.js)이 서로 맞는가. 브라우저 없이. 담당 tools.
//   node tools/career/men_check.mjs [--table]     --table 은 얼굴 · 머리 · 수염이 팀들에 얼마나 고루 쓰이는지 적는다
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), mod = (f) => import(pathToFileURL(path.join(ROOT, f)).href);
const { FACE, HAIR_OF, BEARD_OF, castOf, oldLook } = await mod('src/gfx/chars/casting.js'), { LOOK_PICK, NO_BAND } = await mod('src/data/playerdef.js');
let pass = 0, fail = 0; const ok = (name, good, more = '') => { if (good) pass += 1; else fail += 1; console.log(`${good ? 'PASS' : 'FAIL'}  ${name}${more === '' ? '' : '  ' + more}`); };
const DIR = path.join(ROOT, 'assets/chars/men'), buf = fs.readFileSync(path.join(DIR, 'men.bin')), len = buf.readUInt32LE(4), head = JSON.parse(buf.subarray(8, 8 + len).toString('utf8'));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b), sorted = (t) => t.slice().sort().join(' ');

ok('men.bin 의 형식', buf.subarray(0, 4).toString() === 'HKMN' && head.v === 3, `v${head.v}, 점 ${head.n}`);
// 색인은 앞 번호와의 차이로 담겨 있다 (men.js 의 ids). 성긴 색인(ls_ 그림자 · lo_ 작게 보일 때)은 있는 점만 가리키고 온전한 것보다 적어야 한다
const ids = (k) => { const [o, n] = head.arrays[k], out = []; for (let i = 0, v = 0; i < n; i++) { let d = buf[8 + len + o + i]; if (d > 127) d += (buf[8 + len + o + ++i] - 1) * 128; v += d & 1 ? -(d + 1) / 2 : d / 2; out.push(v); } return out; };
const worse = head.hair.flatMap((h, i) => (h.tris ? [['h' + String(i).padStart(2, '0'), h.n, h.tris]] : [])).concat([['head', head.n, ids('index').length / 3]]).filter(([k, n, tris]) => { const full = ids(k === 'head' ? 'index' : 'hi_' + k); return full.length !== tris * 3 || full.some((v) => v < 0 || v >= n) || ['ls_', 'lo_'].some((p) => { const L = head.arrays[p + k] ? ids(p + k) : p === 'lo_' ? [0, 0, 0] : []; return !L.length || L.length % 3 || L.length >= full.length || L.some((v) => v < 0 || v >= n); }); }).map((x) => x[0]);
ok('성긴 색인: 머리와 머리카락마다 있고, 있는 점만 가리키고, 온전한 것보다 적다', !worse.length && ['shirt', 'shorts', 'arms', 'hands', 'legs', 'socks', 'boots', 'gk_sleeves', 'gk_gloves', 'headband'].every((k) => head.arrays['ls_' + k]), worse.join(' '));
ok('번호의 수: 얼굴 26 · 머리 26 · 수염 9', head.faces.length === LOOK_PICK.face && head.hair.length === LOOK_PICK.hair && head.beards.length === LOOK_PICK.beard && FACE.length === LOOK_PICK.face && HAIR_OF.length === LOOK_PICK.hair && BEARD_OF.length === LOOK_PICK.beard);
const df = head.faces.filter((f, i) => f.fam !== FACE[i][0] || f.kin !== FACE[i][1]).map((f) => f.id), dh = head.hair.filter((h, i) => h.kin !== HAIR_OF[i][0] || sorted(h.fam) !== sorted(HAIR_OF[i][1].split(' ')) || h.flip !== HAIR_OF[i][2] || h.band !== HAIR_OF[i][3]).map((h) => h.id);
ok('배역의 표 = 묶음의 머리글 (갈래 · 닮은 옛 번호 · 뒤집기 · 머리띠)', !df.length && !dh.length && same(head.beards.map((b) => b.kin), [...BEARD_OF]), [...df, ...dh].join(' '));
ok('머리띠를 못 쓰는 머리', same(head.hair.map((h, i) => (h.band ? -1 : i)).filter((i) => i >= 0), [...NO_BAND]), NO_BAND.join(' '));
ok('옛 번호는 저 자신: 얼굴 0–9 · 머리 0–11 · 수염 0–3', FACE.slice(0, 10).every((f, i) => f[1] === i) && HAIR_OF.slice(0, 12).every((h, i) => h[0] === i) && BEARD_OF.slice(0, 4).every((b, i) => b === i) && same(oldLook({ face: 7, hair: 11, beard: 3 }), { face: 7, hair: 11, beard: 3 }));

const files = fs.readdirSync(DIR), list = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets/manifest.json'), 'utf8')).files, size = (f) => fs.statSync(path.join(ROOT, 'assets', f)).size, two = (i) => String(i).padStart(2, '0'), miss = [];
for (let i = 0; i < 26; i++) { for (const k of ['skin', 'brow', 'eye']) if (!files.includes(`${k}_f${two(i)}.webp`)) miss.push(`${k}_f${two(i)}`); if (!files.includes(`scalp_h${two(i)}.webp`) && head.mask[`scalp_h${two(i)}`]) miss.push('scalp_h' + two(i)); if (head.hair[i].tris && !files.includes(`hair_h${two(i)}.webp`)) miss.push('hair_h' + two(i)); }
for (let i = 1; i < 9; i++) if (!files.includes(`beard_b${two(i)}.webp`)) miss.push('beard_b' + two(i));
ok('그림이 다 있다', !miss.length, miss.join(' '));
const stale = files.filter((f) => list['chars/men/' + f] !== size('chars/men/' + f)), all = ['chars/generic.glb', 'chars/generic_uv.json', 'chars/gear.glb'].filter((f) => fs.existsSync(path.join(ROOT, 'assets', f)));
ok('manifest.json 의 크기와 같다', !stale.length, stale.slice(0, 5).join(' '));
const bytes = files.reduce((n, f) => n + size('chars/men/' + f), 0) + all.reduce((n, f) => n + size(f), 0);
ok('일반 선수의 파일을 모두 더해 2.5 MB 이하', bytes <= 2.5 * 1024 * 1024, `${(bytes / 1048576).toFixed(2)} MB, 파일 ${files.length + all.length}개`);
ok('머리카락의 삼각형 1,950 이하 (늘어진 홑겹은 안팎 두 겹)', head.hair.every((h) => h.tris <= 1950), String(Math.max(...head.hair.map((h) => h.tris))));

// 배역: 규칙이 만든 팀들에서
const { normLook } = await mod('src/gfx/chars/generic_paint.js'), S = await mod('src/career/state.js'), TR = await mod('src/career/transfer.js'), GE = await mod('src/career/gen.js'), L = await mod('src/data/career/leagues.js');
const use = { face: new Array(26).fill(0), hair: new Array(26).fill(0), beard: new Array(9).fill(0), fam: {} }; let men = 0, teams = 0, twin = 0, kin = 0, sil = 0, pairs = 0, drift = 0;
const back = JSON.stringify(castOf({ kind: 'custom', id: 'me', nameEn: 'KIM' }, normLook({ face: 23, hair: 18, beard: 8, skin: 4 })));
for (const seed of ['가', '나', '다']) for (const lid of L.LEAGUES ? L.LEAGUES.map((l) => l.id) : ['kr_l6', 'kr_l5', 'kr_l4', 'kr_l3']) {
  const ids = L.clubsOf(lid); if (!ids.length) continue;
  const d = S.presetDraft('striker'); d.name = '한가온'; d.nameEn = 'HANGAON'; let st = S.createCareer(d, seed); const join = TR.joinClub(st, L.clubsOf('kr_l6')[2]); if (join.state) st = join.state; st.names = 9; st.season.n = 2;
  for (const id of ids) {
    let five; try { five = GE.squadOf(st, id); } catch { continue; }
    const cast = five.map((p) => castOf(p, normLook(p.look))); teams += 1; men += five.length;
    five.forEach((p, i) => { const c = cast[i]; use.face[c.face] += 1; use.hair[c.hair] += 1; use.beard[c.beard] += 1; const f = FACE[c.face][0]; use.fam[f] = (use.fam[f] || 0) + 1; if (JSON.stringify(castOf({ ...p, no: 55 }, normLook(p.look))) !== JSON.stringify(c)) drift += 1; });
    for (let a = 0; a < 5; a++) for (let b = a + 1; b < 5; b++) { pairs += 1; if (cast[a].hair === cast[b].hair) twin += 1; if (cast[a].face === cast[b].face) kin += 1; if (head.hair[cast[a].hair].sil === head.hair[cast[b].hair].sil && cast[a].beard === cast[b].beard && normLook(five[a].look).skin === normLook(five[b].look).skin && normLook(five[a].look).hairCol === normLook(five[b].look).hairCol) sil += 1; }
  }
}
ok('한 팀에 같은 머리가 없고, 같은 두상은 0.2% 아래 (두상이 적은 갈래가 둘 겹칠 때뿐이고 모양 값이 다르다)', teams > 0 && twin === 0 && kin / pairs < 0.002, `${teams}팀 ${men}명, 머리 ${twin} · 두상 ${kin} / ${pairs}짝`);
ok('한 팀에서 실루엣 · 수염 · 살빛 · 머리색이 모두 같은 짝이 2% 아래', sil / pairs < 0.02, `${sil}/${pairs}`);
ok('번호를 바꿔도 같은 사람', drift === 0, String(drift));
ok('내 선수는 고른 번호 그대로', same(JSON.parse(back), { face: 23, hair: 18, beard: 8, brow: 0, marks: [], age: 0.2, flip: 0, shape: [0, 0, 0, 0, 0, 0, 0, 0], asym: 0, mix: null, shade: 0, own: null, top: null, root: null }), back);
if (process.argv.includes('--table')) console.log(JSON.stringify(use));
console.log(`men_check: ${pass} PASS, ${fail} FAIL`); process.exit(fail ? 1 : 0);
