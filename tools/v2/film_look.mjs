// One film of the story in its real place, without playing up to it: what the director shows, a picture every half second, on one sheet (docs/v2/ENGINE_API.md 8; src/v2/game/films.js, films2.js, films4.js).
//   node tools/v2/film_look.mjs --area inn_now --film asleep --flags p4_open,p4_hammer_home --at 279,66 [--face 0,1] [--callers bran,sera] [--device fold_open|phone2] [--every 0.5] [--out <dir>] [--piece 4]
//   --shots "<array>"   tries numbers that stand nowhere yet, in the form of films4.js: "[[3,[eye],[eye],[look],[look]],…]" or a function "(d, h) => [ … ]"
//   --js "<code>"       is run in the page before the film, with sc (the scene) and h (the hunter): wake a group, move a man, set a pose
//   --say "<expression>" is printed after every picture (sc, h, d = the director)
//   --busy              as in the story: the people stand where the film puts them, the buttons are away · --as bran: he is played · --skip 0.6: one touch then; the pictures show what is left standing
//   --talk p4.chain,p4.let_go   the pages of these talks, one picture each: after the film, or alone (without --film)
//   --dpr 2             pictures for a person to look at (twice as large)
// Prints page errors and where everybody stands; writes <out>/f_00.jpg … and <out>/sheet.jpg. A film touches no save.
import fs from 'node:fs'; import path from 'node:path'; import { execFileSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'), A = {}; for (let i = 2; i < process.argv.length; i++) if (process.argv[i].startsWith('--')) { const v = process.argv[i + 1]; A[process.argv[i].slice(2)] = v === undefined || (v.startsWith('--') && v.length > 2) ? '1' : (i++, v); }
if (!A.area || !(A.film || A.shots || A.talk)) { console.log(fs.readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').filter((l) => l.startsWith('//')).join('\n')); process.exit(1); }
const DEV = A.device ?? 'fold_open', name = A.film ?? (A.shots ? 'trial' : A.talk ? 'talk' : 'trial'), OUT = path.resolve(A.out ?? `/tmp/claude-0/v4/film/${name}_${DEV}`), every = +(A.every ?? 0.5), nums = (s) => String(s).split(',').map(Number);
fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true });
const { chromium } = await import(path.join(ROOT, 'node_modules/playwright-core/index.mjs')), { start } = await import(path.join(ROOT, 'tools/serve.mjs')), { contextOptions } = await import(path.join(ROOT, 'tools/qa/lib/viewports.mjs'));
let srv = null, port = 0; for (let i = 0; i < 10 && !srv; i++) { port = 9800 + Math.floor(Math.random() * 900); try { srv = await start(port); } catch { srv = null; } }
const exe = ['/opt/pw-browsers/chromium-1194/chrome-linux/chrome', '/opt/pw-browsers/chromium'].find((f) => fs.existsSync(f)), br = await chromium.launch({ executablePath: exe, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
let bad = 0;
try {
  const ctx = await br.newContext({ ...contextOptions(DEV), deviceScaleFactor: +(A.dpr ?? 1) }), page = await ctx.newPage(); page.on('pageerror', (e) => { bad++; console.log('[pageerror]', e.message); }); page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GL Driver|favicon|404/.test(m.text())) console.log('[' + m.type() + ']', m.text().slice(0, +(A.log ?? 240))); });
  await page.goto(`http://localhost:${port}/index.html?scene=v2g&area=${A.area}&v2auto=0&v2story=1&piece=${A.piece ?? 4}&nosw${A.callers ? '&callers=' + A.callers : ''}`); await page.waitForFunction(() => window.__v2 && (window.__v2.ready || window.__v2.error), null, { timeout: 150000 });
  await page.evaluate((f) => { window.__game._pageHidden = true; const o = {}; for (const k of f) o[k] = true; window.__v2.scene.setWorldFlags(o); }, (A.flags ?? '').split(',').filter(Boolean));
  for (let i = 0; i < 160; i++) { const ok = await page.evaluate(() => { window.__game.tick(1 / 60); const v = window.__v2, s = v.scene; return v.ready && !!s.sim && !s.loading && !s._loading; }); if (ok && i > 25) break; await page.waitForTimeout(120); }
  const go = (t) => page.evaluate((n) => { for (let i = 0; i < n; i++) window.__game.tick(1 / 60); }, Math.max(1, Math.round(t * 60)));
  console.log(await page.evaluate(({ at, face, js }) => { const sc = window.__v2.scene, h = sc.sim.hero; if (at) { h.x = at[0]; h.z = at[1]; h.y = (sc.sim.ground?.(h.x, h.z) ?? h.y) + 1; } if (face) { h.dirX = face[0]; h.dirZ = face[1]; } if (js) new Function('sc', 'h', js)(sc, h); for (let i = 0; i < 50; i++) window.__game.tick(1 / 60); const o = (p) => `${p.id ?? p.kind} (${Math.round(p.x)}, ${Math.round(p.y ?? 0)}, ${Math.round(p.z)})`; return [`hunter ${Math.round(h.x)}, ${Math.round(h.y)}, ${Math.round(h.z)}`, 'people: ' + (sc.people?.list ?? sc.people?.all ?? []).map(o).join(' · '), 'foes: ' + (sc.sim.enemies ?? []).filter((e) => !e.dead).map(o).join(' · ')].join('\n'); }, { at: A.at ? nums(A.at) : null, face: A.face ? nums(A.face) : null, js: A.js ?? null }));
  if (A.as) { let who = ''; for (let i = 0; i < 120 && who !== A.as; i++) { who = await page.evaluate((id) => { const sc = window.__v2.scene; if (sc.duo.go === null && sc.heroId !== id) { sc.host.cans['playAs.' + id] = true; sc.duo.play(id, () => {}); } for (let k = 0; k < 12; k++) window.__game.tick(1 / 60); return sc.heroId; }, A.as); await page.waitForTimeout(80); } await go(0.6); console.log('played: ' + who); }
  if (A.busy) { await page.evaluate((f) => { const H = window.__v2.scene.host, st = H.st; for (const k of f) st.state.flags[k] = true; H.locks = () => true; Object.defineProperty(st, 'busy', { get: () => true, configurable: true }); }, (A.flags ?? '').split(',').filter(Boolean)); await go(4); }
  const shots = []; const shot = async (n) => { await page.evaluate(() => window.__game.render()); const f = path.join(OUT, `f_${String(n).padStart(2, '0')}.jpg`); await page.screenshot({ path: f, type: 'jpeg', quality: 88 }); shots.push(f); };
  const secs = await page.evaluate(({ film, src }) => { const sc = window.__v2.scene, D = Object.values(sc).find((v) => v && v.dir && typeof v.dir.play === 'function')?.dir; if (!D) return -1; window.__dir = D; if (!src) return D.play.length > 1 && window.__films ? D.play(film, window.__films[film]) : import('/src/v2/game/films.js').then(({ FILMS }) => (FILMS[film] ? D.play(film, FILMS[film]) : -2)); const f = new Function('return (' + src + ')')(); return D.play(film, typeof f === 'function' ? f : () => f); }, { film: name, src: A.shots ?? null });
  if (A.skip) { await go(+A.skip); await page.evaluate(() => { window.__dir.skipT = 0; }); await go(0.1); console.log('skipped at ' + A.skip + ' s: ' + await page.evaluate(() => { const d = window.__dir, sc = d.sc; return JSON.stringify({ mode: d.mode, seg: d.seg, held: d.film?.held ?? null, stays: d.stays ?? false }); })); }
  if (!A.film && A.talk) { /* no film before it */ } else if (!(secs > 0)) { console.log(secs === -1 ? 'no director in this scene' : secs === -2 ? `there is no film ${name} in FILMS` : `the film did not start (${secs})`); bad++; } else {
    console.log(`film ${name}: ${secs} s`); let t = 0; await go(0.1); t += 0.1; for (let n = 0; t < secs + 0.4 && n < 40; n++) { await shot(n); await go(every); t += every; if (A.say) console.log(t.toFixed(1), await page.evaluate((c) => { const sc = window.__v2.scene; try { return JSON.stringify(new Function('sc', 'h', 'd', 'return (' + c + ')')(sc, sc.sim.hero, window.__dir)); } catch (e) { return String(e.message); } }, A.say)); }
  }
  if (A.talk) { let n = shots.length; if (!A.film) { shots.length = 0; n = 0; } for (const k of String(A.talk).split(',')) { const P = await page.evaluate((q) => { const D = window.__v2.scene.host.STORY.DIALOGS[q]; return (Array.isArray(D) ? D : [D]).flatMap((v) => v?.pages ?? []); }, k); for (const p of P) { await page.evaluate((q) => { const sc = window.__v2.scene; if (!window.__dir) window.__dir = sc.host.dir; sc._say({ who: q[0], speaker: q[0], text: q[1], portrait: q[0] }); }, p); await go(+(A.page ?? 1.7)); await shot(n++); console.log(k, p[0], await page.evaluate(() => { const L = window.__dir.log, d = window.__dir; return JSON.stringify([d.kind, d.sh?.[0]?.map(Math.round) ?? null, L[L.length - 1]?.slice(3, 5)]); })); } } }
  if (shots.length > 0) {
    execFileSync('python3', ['-I', '-c', `
import sys
from PIL import Image, ImageDraw
F=sys.argv[2:]; I=[Image.open(f).convert('RGB') for f in F]; W,H=I[0].size; w=660; h=int(w*H/W); c=4 if len(I)>6 else 3; r=(len(I)+c-1)//c
s=Image.new('RGB',(c*(w+4),r*(h+4)))
for i,im in enumerate(I):
    x,y=(i%c)*(w+4),(i//c)*(h+4); s.paste(im.resize((w,h),Image.LANCZOS),(x,y)); ImageDraw.Draw(s).text((x+6,y+4),'%.1f s'%(0.1+i*float(sys.argv[1])),fill=(255,255,0))
s.save('${path.join(OUT, 'sheet.jpg')}',quality=88)`, String(every), ...shots]); console.log(path.join(OUT, 'sheet.jpg'));
  }
} finally { await br.close(); srv?.close(); }
process.exit(bad ? 1 : 0);
