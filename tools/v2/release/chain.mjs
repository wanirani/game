#!/usr/bin/env node
// 3D 판 출시 전 점검 묶음, 새 판 (2026-12-23, 2장부터 쓴다). pre_chain.sh 와 같은 점검에 2장의 것을 더하고, 처리 장치 수에 맞춰 나란히 돌리며, 끊겨도 이어서 돌린다.
//   node tools/v2/release/chain.mjs --out <폴더> [--piece 2|4] [--only a,b] [--skip a,b] [--group node,page,bot] [--again a,b|failed|all] [--jobs 4] [--list]
// 얼린 나무에서 부른다(그 나무의 tools/v2/release/chain.mjs). 결과: <폴더>/state.json (다시 부르면 끝난 것은 건너뛴다) · steps.txt (사람이 읽는 줄) · <점검>.log
// 나무가 바뀌면(커밋 또는 고친 내용이 다르면) 지난 결과는 「낡음」으로 치고 다시 돌린다: --keep 을 주면 그대로 믿는다(고침이 그 점검과 상관없을 때만).
// 무게: node 점검 1, 브라우저 점검 2, 시간이나 쓰레기를 재는 점검은 혼자(4). 끝줄이 「ALL n of n OK」 여야 낸다.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawn, execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..'); process.chdir(ROOT);
const argv = process.argv.slice(2), has = (n) => argv.includes(n), arg = (n, d) => { const i = argv.indexOf(n); return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : d; };
const list = (n) => { const v = arg(n, null); return v ? v.split(',') : null; };
const OUT = arg('--out', null), PIECE = Number(arg('--piece', 2)), JOBS = Number(arg('--jobs', 4));
if (!OUT && !has('--list')) { console.error('usage: node tools/v2/release/chain.mjs --out <dir> [--piece 2|4] [--only a,b] [--skip a,b] [--group node,page,bot] [--again a,b|failed|all] [--jobs 4] [--list]'); process.exit(2); }

const T = 'tools/v2/', S = (n) => path.join(OUT ?? '.', n);
const glbs = () => fs.readdirSync('assets/v2/char3d').filter((f) => f.endsWith('.glb')).map((f) => 'assets/v2/char3d/' + f);
/** the newest save the bot wrote after an event */
const saveAfter = (dir, id) => { try { const f = fs.readdirSync(dir).filter((x) => x.endsWith('_' + id + '.json')).sort().pop(); return f ? path.join(dir, f) : null; } catch { return null; } };
const table = (dir) => { try { return JSON.parse(fs.readFileSync(path.join(dir, 'table.json'), 'utf8')); } catch { return null; } };
const realErrors = (t) => (t.errors || []).filter((e) => !/^\[tool\]/.test(String(e.msg || e.text || e)));

// id, group, weight, seconds, command (or a function that gives it; null = cannot run yet), check of the log (true or a reason), ids that must have ended first
const C = [];
const add = (id, group, w, t, cmd, o = {}) => C.push({ id, group, w, t, cmd, ...o });
// ───────── node ─────────
add('folds', 'node', 1, 300, ['node', T + 'world_folds.mjs', '--check']);
add('validate', 'node', 1, 300, ['node', T + 'world_validate.mjs']);
add('gorge', 'node', 1, 300, ['node', T + 'world_gorge_test.mjs']);
// (with chapter 5 there are sixteen areas: each of the two is cut into halves that run side by side. In one piece verify_node was stopped by the clock in the rehearsal of Dec 24)
for (const [id, tool, t] of [['verify_node', 'world_verify_node.mjs', 1800], ['fence_node', 'world_fence_node.mjs', 1200]]) {
  if (PIECE < 4) add(id, 'node', 1, t, ['node', T + tool]);
  else for (const k of [1, 2]) add(id + k, 'node', 1, t, ['node', T + tool, '--part', k + '/2']);
}
add('reach', 'node', 1, 600, ['node', T + 'chapter_reach.mjs']);
add('rules', 'node', 1, 900, ['node', T + 'play_rules_test.mjs']);
add('corners', 'node', 1, 300, ['node', T + 'corner_check.mjs', '--step', '60', '--secs', '14', '--allow', '2']);   // an enemy behind a wall comes round it (play/nav.js)
add('seedrun', 'node', 1, 900, ['node', T + 'play_seedrun.mjs', '--against', T + 'fixtures/seedrun_ch1.json']);
add('motion', 'node', 1, 600, ['node', T + 'play_motion_check.mjs']);
add('whip', 'node', 1, 600, ['node', T + 'whip_check.mjs']);
add('body3d', 'node', 1, 900, ['node', T + 'body3d_check.mjs']);
add('castenemy', 'node', 1, 600, () => ['node', T + 'castenemy_check.mjs', ...glbs()]);
add('story1', 'node', 1, 300, ['node', T + 'story_check.mjs', '--piece', '1']);
if (PIECE > 1) add('story2', 'node', 1, 300, ['node', T + 'story_check.mjs', '--piece', '2']);
if (PIECE > 1) add('sheet', 'node', 1, 120, ['node', T + 'piece2_sheet_check.mjs']);
if (PIECE > 1) add('tables', 'node', 1, 120, ['node', T + 'piece2_tables.mjs', '--check']);
// piece 4 (chapter 5): its sheet, its tables, its story, its fights, its rules (Bran's hands, the call and the wheel, the holds of shield and axe)
const BRAN = /PLAY_BRAN = true/.test(fs.readFileSync(path.join(ROOT, 'src/v2/game/storyhost.js'), 'utf8')) ? ['--bran', '1'] : [];   // the app in which he is PLAYED: the walk of the row runner and of the bot has his rows then
const real5 = { log: (s) => (/NOTHING TO TEST YET|NOT WALKED/.test(s) ? 'chapter 5 is not tested' : true) };
if (PIECE > 3) {
  add('story4', 'node', 1, 300, ['node', T + 'story_check.mjs', '--piece', '4', '--strict'], real5);
  add('sheet4', 'node', 1, 120, ['node', T + 'piece2_sheet_check.mjs', '--piece', '4']);
  add('tables4', 'node', 1, 120, ['node', T + 'piece2_tables.mjs', '--piece', '4', '--sheet', 'docs/v2/PIECE4.md', '--check']);
  add('fights4', 'node', 1, 900, ['node', T + 'balance3d.mjs', '--piece', '4', '--mode', 'fights'], real5);
  add('blow_check', 'node', 1, 120, ['node', T + 'blow_check.mjs']);   // CONTACT: every foe's weapon is at him on the tick on which the blow counts
  add('bran_rules', 'node', 1, 300, ['node', T + 'bran_rules_test.mjs']);
  if (BRAN.length) add('bran_walk', 'node', 1, 600, ['node', T + 'bran_walk.mjs', '--seeds', '6']);   // his two places by the rules, three players
  add('call_rules', 'node', 1, 300, ['node', T + 'call_rules_test.mjs']);
  add('holds', 'node', 1, 300, ['node', T + 'oath_check.mjs']);
  add('forge_rules', 'node', 1, 300, ['node', T + 'forge_rules_test.mjs']);
  add('walk4', 'node', 1, 600, ['node', T + 'story_walk4.mjs'], real5);   // from every state that can be reached the last card can still be reached
  add('fog_free', 'node', 1, 300, ['node', T + 'fog_free_test.mjs']);   // an empty moon shuts nobody out of the fog (VERIFY1 P10)
  add('captain_soak', 'node', 1, 600, ['node', T + 'gareth_soak.mjs', '--seeds', '120']);   // random hands, stolen health, falls: no state of his sticks
  add('open4', 'page', 2, 900, () => ['node', T + 'piece_open.mjs', '--pieces', '1,2,4', '--out', S('open4')]);
}
add('fx_link', 'node', 1, 120, ['node', T + 'fx_sound_link.mjs']);
add('fonts', 'node', 1, 300, ['python3', 'tools/fonts/build_fonts.py', '--check']);
add('ship', 'node', 1, 60, ['node', 'tools/v2/release/ship_diff.mjs']);   // no file of assets/v2 is left out of the app
add('title_saves', 'node', 1, 300, ['node', T + 'title_saves_check.mjs']);
add('ult_places', 'node', 1, 300, ['node', T + 'ult_places.mjs']);   // the bell's blow and the great blow beside every enemy of every area: whoever is in reach is struck
add('marks', 'node', 1, 300, ['node', T + 'marks_check.mjs']);   // the places a talk moves him to: he stands free there and can walk on
// ───────── pages ─────────
const story = (plan, t) => ['node', T + 'game_story.mjs', '--plan', plan, '--out', S('story')];
add('boot', 'page', 2, 600, story('boot'));
add('first15', 'page', 2, 1500, story('first15'), { log: (s) => { const m = [...s.matchAll(/beats not run (\d+)/g)].pop(); return m && m[1] === '0' ? true : 'beats not run: ' + (m ? m[1] : '?'); } });
add('saves', 'page', 2, 900, story('saves'));
add('edges', 'page', 2, 1200, story('edges'));
add('cross30', 'page', 2, 1500, story('cross30'));
add('cross_edge', 'page', 2, 900, () => ['node', T + 'cross_edge.mjs', '--out', S('cross_edge')]);
add('break_check', 'page', 2, 900, ['node', T + 'break_check.mjs']);
add('owner_fix', 'page', 2, 900, () => ['node', T + 'owner_fix_check.mjs', '--out', S('ownerfix')]);
add('whip_press', 'page', 2, 900, () => ['node', T + 'whip_press.mjs', '--out', S('whip_press')]);
add('whip_many', 'page', 2, 900, () => ['node', T + 'whip_many.mjs', '--out', S('whip_many')]);
add('whip_feel', 'page', 4, 900, () => ['node', T + 'whip_feel.mjs', '--out', S('whip_feel')]);
add('smoke', 'page', 2, 900, ['node', 'tools/smoke.mjs']);
add('p0_entry', 'page', 2, 900, ['node', T + 'p0_entry_check.mjs']);
add('world_check', 'page', 2, 1800, ['node', T + 'world_check.mjs']);
add('carried', 'page', 2, 1500, ['node', T + 'people_ground.mjs']);   // nobody sits on nothing (the owner, 12-24)
add('gc_route', 'page', 2, 1500, () => ['node', T + 'game_check.mjs', '--only', 'route,troute', '--devices', 'fold_open,phone2', '--shots', S('gc_shots')]);
add('gc_v1', 'page', 2, 900, () => ['node', T + 'game_check.mjs', '--only', 'v1,nogl,ctx,cycle', '--devices', 'fold_open', '--shots', S('gc_shots')]);
add('gc_alloc', 'page', 4, 900, () => ['node', T + 'game_check.mjs', '--only', 'alloc', '--devices', 'fold_open', '--shots', S('gc_shots')]);
if (PIECE > 1) add('p2_saves', 'page', 2, 1500, ['node', T + 'piece2_saves_check.mjs']);
if (PIECE > 1) for (const d of ['fold_open', 'phone2']) add('p2_walk_' + d, 'page', 2, 1800, () => ['node', T + 'piece2_walk_page.mjs', '--device', d, '--shots', '--route', '--out', S('p2_walk_' + d)]);
// ───────── bots: cut into pieces of 500 seconds, each goes on from the last save ─────────
/** a bot of chapter_audit's kind until the event `to` is in its table: runs, and runs again from its last save */
const bot = (id, tool, to, dir, first, o = {}) => add(id, 'bot', 2, 1200, async (n) => {
  const d = S(dir), t = table(d); if (t?.rows?.[to] || n >= (o.cuts ?? 12)) return null;
  if (n === 0 && !t) { const f = typeof first === 'function' ? first() : first; if (f === null) return undefined; return ['node', T + tool, '--out', d, ...(f ? ['--from', f] : []), '--to', to, '--max-seconds', '500', ...(o.more ?? [])]; }
  return ['node', T + tool, '--out', d, '--from', 'last', '--to', to, '--max-seconds', '500', ...(o.more ?? [])];
}, { loop: true, needs: o.needs, done: () => { const t = table(S(dir)); if (!t) return 'no table'; const e = realErrors(t), ok = !!t.rows[to]; const line = `reached=${ok} rows=${Object.keys(t.rows).length} helps=${t.helps.length} errors=${e.length} falls=${t.num?.deaths ?? '?'}`;
  return ok && !e.length && t.helps.length <= (o.helps ?? 0) ? { ok: true, note: line } : { ok: false, note: line + (t.helps.length ? ' | ' + t.helps.map((h) => `[${h.beat}] ${String(h.reason).slice(0, 140)}`).join(' | ').slice(0, 700) : '') }; } });
bot('ch1', 'chapter_audit.mjs', 'ev_ending_home', 'chapter1', '');
if (PIECE > 1) bot('ch2', 'chapter2_play.mjs', arg('--ch2-to', 'ev4_inn_night_1'), 'chapter2', () => saveAfter(S('chapter1/saves'), 'ev_ending_home') ?? T + 'fixtures/saves_p2/b_dismissed.json', { needs: ['ch1'], cuts: 14 });
add('states', 'page', 2, 1500, () => { const f = saveAfter(S('chapter1/saves'), 'ev_boss_flee'); return f ? ['node', T + 'chapter_states.mjs', '--save', f, '--out', S('states')] : undefined; }, { needs: ['ch1'] });
for (const d of ['fold_open', 'phone2']) add('screens_' + d, 'page', 2, 1800, () => ['node', T + 'screens_check.mjs', '--devices', d, '--saves', S('chapter1/saves'), '--out', S('screens')], { needs: ['ch1'] });
add('screens_cross', 'page', 2, 900, () => ['node', T + 'screens_verify.mjs', '--only', 'cross', '--saves', S('chapter1/saves'), '--out', S('screens_verify')], { needs: ['ch1'] });
add('thumb', 'page', 1, 400, () => ['node', T + 'thumb_check.mjs', '--saves', S('chapter1/saves')], { needs: ['ch1'] });   // 12-24: a thumb that stays on the glass through a talk, a panel, a cut
add('whip_bell', 'page', 2, 900, () => ['node', T + 'whip_bell.mjs', '--devices', 'fold_open', '--saves', S('chapter1/saves'), '--out', S('whip_bell')], { needs: ['ch1'] });
// chapter 2 as AUDIT proves it (every row of the story in the page, apps closed in the middle of a scene, the fights' balance), and the pictures of every talk and film of it (three heads may be outside: temper_home 2 to 4 show the smith's chest)
if (PIECE > 1) add('chapter4', 'page', 4, 3000, () => ['bash', T + 'chapter4_chain.sh', S('chapter4')]);
if (PIECE > 1) for (const d of ['fold_open', 'phone2']) add('stage2_' + d, 'page', 2, 2400, () => ['node', T + 'stage_check.mjs', '--piece', '2', '--saves', S('chapter2/saves'), '--devices', d, '--ground', '1', '--out', S('stage2')], { needs: ['ch2'],
  log: (s) => { const m = /(\d+) pages, .*?(\d+) heads outside, (\d+) under the box, (\d+) covered/.exec(s); return !m ? 'no last line' : Number(m[1]) < 60 ? 'only ' + m[0] : Number(m[2]) + Number(m[3]) > 3 ? m[0] : true; } });
// chapter 5 (Bran): every beat in the page, apps closed in the middle of a scene and of a fight, the pictures of its talks and films, the held button and the captain's bar, and the honest bot from the end of chapter 4 to the last card
if (PIECE > 3) {
  add('beats5', 'page', 2, 3000, () => ['node', T + 'chapter5_beats.mjs', '--out', S('beats5'), ...BRAN]);
  add('states5', 'page', 2, 3600, () => ['node', T + 'chapter5_states.mjs', '--saves', S('beats5/saves'), '--to', arg('--ch5-to', 'ev6_post'), '--max-seconds', '3000', '--out', S('states5')], { needs: ['beats5'] });
  for (const d of ['fold_open', 'phone2']) add('stage4_' + d, 'page', 2, 2400, () => ['node', T + 'stage_check.mjs', '--piece', '4', '--saves', S('beats5/saves'), '--devices', d, '--ground', '1', '--out', S('stage4')], { needs: ['beats5'] });
  add('captain', 'page', 2, 900, () => ['node', T + 'gareth_states.mjs', '--out', S('captain')]);   // falls, saves and loads in every part of his fight
add('dark', 'page', 2, 600, () => ['node', T + 'dark_check.mjs', '--out', S('dark')]);   // the screen goes dark, the phone is turned upright in a fight: the pause menu waits
  add('ui4', 'page', 2, 900, () => ['node', T + 'ui_piece4.mjs', '--checks', '1', '--lessons', '1', '--out', S('ui4')]);
  bot('ch5', 'chapter5_play.mjs', arg('--ch5-to', 'ev6_post'), 'chapter5', T + 'fixtures/saves_p2/e_card_r2_open.json', { cuts: 16, more: BRAN });
  if (BRAN.length) add('swap5', 'page', 2, 900, () => ['node', T + 'bran_swap_states.mjs', '--out', S('swap5')]);   // Bran played: who stands there across the change, a save, a load, a fall, a closed app
}
const OLD = 'apk11:074 apk12:038 apk12:080 apk13:021 apk13:066 apk14:046 apk14:082 apk15:021 apk15:046 apk15:066 apk15:082'.split(' ');
add('old_a', 'bot', 2, 1800, () => ['bash', T + 'release/old_saves.sh', S('old_a'), ...OLD.slice(0, 6)], { log: () => oldOk('old_a') });
add('old_b', 'bot', 2, 1800, () => ['bash', T + 'release/old_saves.sh', S('old_b'), ...OLD.slice(6)], { log: () => oldOk('old_b') });
function oldOk(n) { try { const s = fs.readFileSync(S(n + '/summary.txt'), 'utf8'), m = /old saves: (\d+) ok, (\d+) helped, (\d+) failed/.exec(s); return m && m[2] === '0' && m[3] === '0' ? true : (m ? m[0] : 'no summary'); } catch { return 'no summary'; } }

if (has('--list')) { for (const c of C) console.log(c.id.padEnd(18), c.group.padEnd(5), 'weight', c.w, c.needs ? 'after ' + c.needs.join(',') : ''); process.exit(0); }

// ───────── the runner ─────────
fs.mkdirSync(OUT, { recursive: true });
const git = (...a) => execFileSync('git', a, { encoding: 'utf8', maxBuffer: 1 << 28 });
const treeId = () => crypto.createHash('sha1').update(git('rev-parse', 'HEAD') + git('diff', 'HEAD', '--', 'src', 'assets', 'index.html', 'tools/v2', 'tools/qa')).digest('hex').slice(0, 12);
const TREE = treeId(), SF = S('state.json'); let ST = {}; try { ST = JSON.parse(fs.readFileSync(SF, 'utf8')); } catch {}
const save = () => fs.writeFileSync(SF, JSON.stringify(ST, null, 1));
const say = (m) => { const l = `${new Date().toISOString().slice(11, 19)} ${m}`; console.log(l); fs.appendFileSync(S('steps.txt'), l + '\n'); };
const only = list('--only'), skip = list('--skip') ?? [], groups = list('--group'), again = arg('--again', null);
const want = (c) => (!only || only.includes(c.id)) && !skip.includes(c.id) && (!groups || groups.includes(c.group));
for (const c of C) { const s = ST[c.id]; if (!s) continue; if (again === 'all' || (again === 'failed' && !s.ok) || (again && again.split(',').includes(c.id))) { delete ST[c.id]; continue; } if (s.tree !== TREE && !has('--keep')) delete ST[c.id]; }
const TODO = C.filter((c) => want(c) && !ST[c.id]?.ok); say(`== chain: head ${git('rev-parse', '--short', 'HEAD').trim()} tree ${TREE} piece ${PIECE}: ${TODO.length} to run, ${C.filter((c) => want(c) && ST[c.id]?.ok).length} already good`);
/** one command into the check's log; resolves to the exit code (124 = stopped by the clock) */
const run = (cmd, log, t) => new Promise((res) => { const fd = fs.openSync(log, 'a'); fs.writeSync(fd, `$ ${cmd.join(' ').slice(0, 400)}\n`); const p = spawn(cmd[0], cmd.slice(1), { stdio: ['ignore', fd, fd], detached: true, env: { ...process.env, TMPDIR: process.env.TMPDIR ?? '/dev/shm' } }); let cutOff = false;
  const k = setTimeout(() => { cutOff = true; try { process.kill(-p.pid, 'SIGKILL'); } catch {} }, t * 1000); p.on('error', () => { clearTimeout(k); fs.closeSync(fd); res(127); }); p.on('exit', (c, sig) => { clearTimeout(k); fs.closeSync(fd); res(cutOff ? 124 : c ?? 128 + (sig ? 1 : 0)); }); });
async function one(c) {
  const t0 = Date.now(), log = S(c.id + '.log'); fs.writeFileSync(log, ''); let ex = 0, note = '', ok;
  if (c.loop) { let n = 0; for (; ; n++) { const cmd = await c.cmd(n); if (cmd === undefined) { ex = 9; note = 'nothing to start from'; break; } if (!cmd) break; ex = await run(cmd, log, c.t); if (ex === 124) break; } const d = ex === 9 ? { ok: false } : c.done(); ok = typeof d === 'string' ? false : d.ok; note ||= typeof d === 'string' ? d : d.note + ` cuts=${n}`; }
  else { const cmd = typeof c.cmd === 'function' ? c.cmd() : c.cmd; if (!cmd) { ex = 9; note = 'nothing to start from'; ok = false; } else { ex = await run(cmd, log, c.t); ok = ex === 0; if (ok && c.log) { const r = c.log(fs.readFileSync(log, 'utf8')); if (r !== true) { ok = false; note = String(r); } } } }
  if (!ok && !note) note = ex === 124 ? 'stopped by the clock' : fs.readFileSync(log, 'utf8').trim().split('\n').slice(-1)[0].slice(0, 220);
  ST[c.id] = { ok, exit: ex, note, seconds: Math.round((Date.now() - t0) / 1000), at: new Date().toISOString(), tree: TREE }; save(); say(`${ok ? 'OK  ' : 'FAIL'} ${c.id} exit=${ex} ${ST[c.id].seconds}s ${note}`);
}
let free = JOBS; const wait = [...TODO], live = new Set(), ended = (id) => !TODO.some((c) => c.id === id) || (!wait.some((c) => c.id === id) && ![...live].some((r) => r.id === id));
await new Promise((res) => { const step = () => { if (!wait.length && !live.size) return res();
  for (let i = 0; i < wait.length; i++) { const c = wait[i]; if (c.w > free && !(c.w > JOBS && !live.size)) continue; if (c.needs?.some((n) => !ended(n))) continue; wait.splice(i--, 1); const r = { id: c.id }; live.add(r); free -= c.w; one(c).catch((e) => { ST[c.id] = { ok: false, exit: -1, note: String(e?.message ?? e), tree: TREE }; save(); say(`FAIL ${c.id} ${ST[c.id].note}`); }).finally(() => { live.delete(r); free += c.w; step(); }); if (free <= 0) break; } }; step(); });
const all = C.filter(want), good = all.filter((c) => ST[c.id]?.ok); say(good.length === all.length ? `ALL ${good.length} of ${all.length} OK` : `NOT READY: ${good.length} of ${all.length} OK; failed: ${all.filter((c) => !ST[c.id]?.ok).map((c) => c.id).join(', ')}`);
process.exit(good.length === all.length ? 0 : 1);
