#!/usr/bin/env node
// tools/pipeline/selftest.mjs — 파이프라인 회귀 시험. 검토에서 나온 지적을 하나씩 임시 폴더에서 다시 만들어 고쳐졌는지 본다.
// Higgsfield 를 부르지 않는다. 게임 파일 · 진짜 작업 폴더는 쓰지 않으며, 끝에 sha 로 그대로인지 확인한다.
//
//   node tools/pipeline/selftest.mjs                 모두 (약 1분)
//   node tools/pipeline/selftest.mjs --only img,audio,ledger,garbled,guard,dryrun,weapons,checks
//   node tools/pipeline/selftest.mjs --keep          임시 폴더를 지우지 않는다 (보고 싶을 때)
//   node tools/pipeline/selftest.mjs --dir DIR       임시 폴더 자리 (기본 tools/pipeline/.work/_selftest-<시각>)
// 끝 코드: 0 = 모두 통과 · 1 = 하나라도 실패 · 2 = 인자 오류
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const PIPE = path.dirname(fileURLToPath(import.meta.url));
const HK = path.resolve(PIPE, '../..');
const CASES = ['img', 'audio', 'ledger', 'garbled', 'guard', 'dryrun', 'weapons', 'checks'];
const HELP = `쓰는 법: node tools/pipeline/selftest.mjs [--only ${CASES.join(',')}] [--keep] [--dir DIR]
  img      img_finish.py: 필살기 컷인 열쇠 · 모드 배경 검사 · 플립북 이름(오타 힌트 · 틀린 모양) · 프레임 수 순서 · 밝은 바탕 경고 · 맞춘 값 남김 · 전신 알파 자르기 · 깨진 입력
  audio    audio_finish.py: 무음 · 꼭짓점 넘는 --target 은 쓰지 않음 · --peak · 묶음은 모두 통과해야 씀 · --partial
  ledger   ledger.mjs (임시 장부): 수가 아닌 값 · 음수 · 모르는 영웅 → 2 · 상한 넘는 add/charge → 3 · check → 1 · 주장 상한은 roster 에서
  garbled  run_team.mjs: 잘린 rigged.glb · 깨진 그림/meta/클립 → 영웅마다 FAIL 하고 다음 영웅으로 · 다시 받은 파일이 작업 폴더를 바꿈(.bak)
  guard    run_team.mjs: 다른 데서 온 게임 GLB 는 KEPT(끝 코드 3) · --replace 는 REPLACED + 백업 · 기록 꼴(rig.clipId · model.tris)
  dryrun   run_team.mjs --dry-run --multiview (GLB 가 아직 없는 팀, 빈 받은 함): 가격 미확인은 "판단 보류" · 모르는 팀 → 2
  weapons  validate_weapons.mjs (+ 틀린 자료의 --install 은 거절하고 0 이 아님)
  checks   img_finish.py check · ledger check · validate_clip_plan · names.mjs
모든 쓰기는 임시 폴더(기본 tools/pipeline/.work/_selftest-*) 아래. 끝에 assets/{heroes,clips,tex/fx,portraits,cutins} · tools/pipeline/{manifest,.work/_clips} 의 sha 를 처음과 견준다.`;

const argv = process.argv.slice(2);
const opt = { only: null, keep: false, dir: null };
for (let i = 0; i < argv.length; i++) {
  const a = argv[i];
  if (a === '--help' || a === '-h') { console.log(HELP); process.exit(0); }
  else if (a === '--keep') opt.keep = true;
  else if (a === '--dir') opt.dir = argv[++i];
  else if (a === '--only') opt.only = String(argv[++i] ?? '').split(',').filter(Boolean);
  else if (a.startsWith('--only=')) opt.only = a.slice(7).split(',').filter(Boolean);
  else { console.error(`모르는 인자: ${a}\n\n${HELP}`); process.exit(2); }
}
if (opt.only) { const bad = opt.only.filter((c) => !CASES.includes(c)); if (bad.length) { console.error(`모르는 시험: ${bad.join(', ')} (있는 것: ${CASES.join(' ')})`); process.exit(2); } }
const want = (c) => !opt.only || opt.only.includes(c);

const T = opt.dir ? (fs.mkdirSync(opt.dir, { recursive: true }), fs.mkdtempSync(path.join(path.resolve(opt.dir), 'hk-selftest-')))
  : (fs.mkdirSync(path.join(PIPE, '.work'), { recursive: true }), fs.mkdtempSync(path.join(PIPE, '.work', '_selftest-')));
const results = [];
let cur = '';
const ok = (name, cond, detail = '') => { results.push({ c: cur, name, pass: !!cond, detail }); console.log(`  ${cond ? 'PASS' : 'FAIL'} ${name}${detail && !cond ? ' — ' + detail : ''}`); return !!cond; };
const run = (cmd, args, { env = {}, timeout = 300000 } = {}) => {
  const r = spawnSync(cmd, args, { cwd: HK, encoding: 'utf8', timeout, env: { ...process.env, ...env }, maxBuffer: 64 << 20 });
  return { code: r.status ?? (r.error ? -1 : 0), out: (r.stdout ?? '') + (r.stderr ?? '') };
};
const PY = 'python3', NODE = process.execPath;
const sha = (f) => crypto.createHash('sha1').update(fs.readFileSync(f)).digest('hex');
const exists = (f) => { try { fs.accessSync(f); return true; } catch { return false; } };
const mk = (d) => { fs.mkdirSync(d, { recursive: true }); return d; };
const tail = (s, n = 3) => s.trim().split('\n').slice(-n).join(' / ').slice(0, 400);
function treeSha(dir) {
  const out = {};
  const walk = (d) => { let es = []; try { es = fs.readdirSync(d, { withFileTypes: true }); } catch { return; }
    for (const e of es) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else if (e.isFile()) out[path.relative(HK, p)] = sha(p); } };
  walk(dir);
  return out;
}
const GUARD = ['assets/heroes', 'assets/clips', 'assets/tex/fx', 'assets/portraits', 'assets/cutins', 'tools/pipeline/manifest', 'tools/pipeline/.work/_clips'];
const before = Object.assign({}, ...GUARD.map((g) => treeSha(path.join(HK, g))));
const pyImg = (code, ...a) => run(PY, ['-I', '-c', code, ...a]);

// ───────────────────────── img ─────────────────────────
if (want('img')) {
  cur = 'img'; console.log('\n[img] img_finish.py');
  const D = mk(path.join(T, 'img')), A = path.join(D, 'assets'), F = mk(path.join(D, 'frames'));
  pyImg(`import sys
from PIL import Image, ImageDraw
D=sys.argv[1]
im=Image.new('RGBA',(1600,900),(0,0,0,0)); ImageDraw.Draw(im).rectangle((700,100,900,780),fill=(200,40,40,255)); im.save(D+'/full.png')
Image.new('RGB',(1280,720),(30,60,200)).save(D+'/cut.png')
for i in range(1,13):
    f=Image.new('RGB',(64,64),(0,0,0)); ImageDraw.Draw(f).ellipse((16,16,48,48),fill=(i*20,i*20,0)); f.save(D+'/frames/f%d.png'%i)
fr=[]
for i in range(8):
    f=Image.new('RGB',(64,64),(255,255,255)); ImageDraw.Draw(f).ellipse((8+i,8+i,40+i,40+i),fill=(255,80,0)); fr.append(f)
fr[0].save(D+'/white.gif',save_all=True,append_images=fr[1:],duration=50,loop=0)
open(D+'/text.jpg','w').write('not an image'); open(D+'/empty.webp','w').close()`, D);
  const IF = path.join(PIPE, 'img_finish.py');
  let r = run(PY, [IF, 'key', path.join(D, 'cut.png'), '--key', 'cutins/gwiju_whirlwind.webp', '--assets', A]);
  ok('cutins/<specialId>.webp 받음 (IMG-SPECIAL-CUTIN)', r.code === 0 && exists(path.join(A, 'cutins/gwiju_whirlwind.webp')), tail(r.out));
  r = run(PY, [IF, 'key', path.join(D, 'cut.png'), '--key', 'cutins/gwiju_whirlwnd.webp', '--assets', A]);
  ok('오타 specialId 는 거절 + 힌트', r.code === 1 && /gwiju_whirlwind/.test(r.out) && !exists(path.join(A, 'cutins/gwiju_whirlwnd.webp')), tail(r.out));
  r = run(PY, [IF, 'key', path.join(D, 'cut.png'), '--key', 'ui/bg_cup.webp', '--assets', A]);
  const r2 = run(PY, [IF, 'key', path.join(D, 'cut.png'), '--key', 'ui/bg_tournament.webp', '--assets', A]);
  ok('ui/bg_<mode>: cup 받음 · tournament 거절 (ARCH-13.1)', r.code === 0 && r2.code === 1 && /mode "tournament"/.test(r2.out), tail(r2.out));
  r = run(PY, [IF, 'flipbook', path.join(D, 'white.gif'), '--name', 'fire_brust', '--assets', A]);
  ok('플립북 오타 이름 거절 + 힌트 (IMG-FLIPBOOK-NAME)', r.code === 1 && /fire_burst/.test(r.out) && !exists(path.join(A, 'tex/fx/fire_brust_sheet.webp')), tail(r.out));
  r = run(PY, [IF, 'flipbook', path.join(D, 'white.gif'), '--name', '../../evil', '--assets', A, '--json']);
  let j = null; try { j = JSON.parse(r.out.trim().split('\n').pop()); } catch { /* */ }
  ok('틀린 모양 이름은 traceback 없이 JSON 오류', r.code === 1 && j && j.ok === false && !/Traceback/.test(r.out), tail(r.out));
  r = run(PY, [IF, 'flipbook', path.join(D, 'white.gif'), '--name', 'fire_burst', '--assets', A]);
  ok('흰 바탕 GIF 경고', r.code === 0 && /바탕이 밝음/.test(r.out), tail(r.out));
  const idx = path.join(A, 'tex/fx/flipbooks.json');
  const J = JSON.parse(fs.readFileSync(idx, 'utf8')); Object.assign(J.flipbooks.fire_burst, { size: 3.5, occlude: 0.4, orient: 'ground', loop: true }); fs.writeFileSync(idx, JSON.stringify(J));
  r = run(PY, [IF, 'flipbook', path.join(D, 'white.gif'), '--name', 'fire_burst', '--assets', A, '--fps', '30']);
  const e2 = JSON.parse(fs.readFileSync(idx, 'utf8')).flipbooks.fire_burst;
  ok('다시 묶어도 맞춘 값(size · occlude · orient · loop) 남음', e2.size === 3.5 && e2.occlude === 0.4 && e2.orient === 'ground' && e2.loop === true && e2.fps === 30, JSON.stringify(e2));
  r = run(PY, [IF, 'flipbook', F, '--name', 'dust', '--assets', A, '--grid', '4x3']);
  const ord = pyImg(`import sys
from PIL import Image
im=Image.open(sys.argv[1]).convert('L'); v=[im.getpixel((c*256+128,r*256+128)) for r in range(3) for c in range(4)]; print(v==sorted(v), v)`, path.join(A, 'tex/fx/dust_sheet.webp'));
  ok('프레임 폴더 f1..f12 는 수 순서 (f2 < f10)', r.code === 0 && /^True/.test(ord.out.trim()), ord.out.trim());
  r = run(PY, [IF, 'key', path.join(D, 'full.png'), '--key', 'portraits/napoleon_full.webp', '--assets', A]);
  const bb = pyImg(`import sys
from PIL import Image
im=Image.open(sys.argv[1]); print(im.getchannel('A').point(lambda v:255 if v>8 else 0).getbbox()[3], im.size[1])`, path.join(A, 'portraits/napoleon_full.webp'));
  const [bot, H] = bb.out.trim().split(/\s+/).map(Number);
  ok('전신: 알파 상자로 자른 뒤 발이 바닥에 닿음 (IMG-FULL-TRIM)', r.code === 0 && bot === H, bb.out.trim());
  r = run(PY, [IF, 'key', path.join(D, 'text.jpg'), '--key', 'portraits/napoleon.webp', '--assets', A, '--json']);
  j = null; try { j = JSON.parse(r.out.trim().split('\n').pop()); } catch { /* */ }
  ok('그림 아닌 .jpg → 파일 이름이 든 JSON 오류 (RT-GARBLED-2D)', r.code === 1 && j && /text\.jpg/.test(j.error ?? '') && !/Traceback/.test(r.out), tail(r.out));
  r = run(PY, [IF, 'key', path.join(D, 'empty.webp'), '--key', 'cutins/napoleon.webp', '--assets', A]);
  ok('0 바이트 그림 → 깔끔한 오류', r.code === 1 && /0 바이트/.test(r.out) && !/Traceback/.test(r.out), tail(r.out));
}

// ───────────────────────── audio ─────────────────────────
if (want('audio')) {
  cur = 'audio'; console.log('\n[audio] audio_finish.py');
  const D = mk(path.join(T, 'audio')), A = path.join(D, 'assets'), B = mk(path.join(D, 'batch'));
  const ff = (args) => run('ffmpeg', ['-hide_banner', '-nostdin', '-y', ...args]);
  ff(['-f', 'lavfi', '-i', 'anullsrc=r=44100:cl=mono', '-t', '1', path.join(D, 'silent.wav')]);
  const synthVoice = path.join(PIPE, '.work/_synth/voice/yi_sunsin_shout.wav');
  const voice = path.join(D, 'voice.wav');
  if (exists(synthVoice)) fs.copyFileSync(synthVoice, voice);
  else ff(['-f', 'lavfi', '-i', 'sine=f=180:d=1.2', '-af', 'volume=0.2,apulsator=hz=6', '-ac', '1', voice]);
  // 묶음: 둘은 좋은 소리, 하나는 무음
  ff(['-f', 'lavfi', '-i', 'anoisesrc=d=0.5:c=pink:a=0.3', '-af', 'afade=t=out:st=0.1:d=0.4', '-ac', '1', path.join(B, 'clash.wav')]);
  ff(['-f', 'lavfi', '-i', 'sine=f=660:d=0.3', '-af', 'afade=t=out:st=0.05:d=0.25', '-ac', '1', path.join(B, 'dodge.wav')]);
  fs.copyFileSync(path.join(D, 'silent.wav'), path.join(B, 'buzzer.wav'));
  const AF = path.join(PIPE, 'audio_finish.py');
  let r = run(PY, [AF, 'one', path.join(D, 'silent.wav'), '--key', 'audio/sfx/clash.mp3', '--assets', A]);
  ok('무음 → BAD, 열쇠에 쓰지 않음 (AF-WRITE-ON-FAIL a)', r.code === 1 && !exists(path.join(A, 'audio/sfx/clash.mp3')), tail(r.out));
  r = run(PY, [AF, 'one', voice, '--key', 'audio/voice/yi_sunsin_shout.mp3', '--assets', A, '--target', '-6']);
  ok('--target -6 (LUFS) 이 꼭짓점에 막힘 → BAD, 쓰지 않음 (AF-WRITE-ON-FAIL b)', r.code === 1 && !exists(path.join(A, 'audio/voice/yi_sunsin_shout.mp3')) && /--peak/.test(r.out), tail(r.out));
  r = run(PY, [AF, 'one', voice, '--key', 'audio/voice/yi_sunsin_shout.mp3', '--assets', A, '--peak', '-6', '--json']);
  let j = null; try { j = JSON.parse(r.out)[0]; } catch { /* */ }
  ok('--peak -6 dBFS → 꼭짓점 ≈ −6, 씀 (AUDIO-TARGET-UNITS)', r.code === 0 && j && Math.abs(j.peakDb + 6) <= 1 && exists(path.join(A, 'audio/voice/yi_sunsin_shout.mp3')), tail(r.out));
  r = run(PY, [AF, 'one', voice, '--key', 'audio/voice/yi_sunsin_hit.mp3', '--assets', A, '--peak', '-1']);
  ok('--peak 가 상한 −3 dBFS 위면 거절', r.code === 1 && !exists(path.join(A, 'audio/voice/yi_sunsin_hit.mp3')), tail(r.out));
  r = run(PY, [AF, 'batch', B, '--kind', 'sfx', '--assets', A]);
  ok('묶음에 BAD 하나 → 아무것도 쓰지 않음', r.code === 1 && !exists(path.join(A, 'audio/sfx/clash.mp3')) && !exists(path.join(A, 'audio/sfx/dodge.mp3')), tail(r.out));
  r = run(PY, [AF, 'batch', B, '--kind', 'sfx', '--assets', A, '--partial']);
  ok('--partial → 통과한 것만 씀', exists(path.join(A, 'audio/sfx/clash.mp3')) && exists(path.join(A, 'audio/sfx/dodge.mp3')) && !exists(path.join(A, 'audio/sfx/buzzer.mp3')), tail(r.out));
  r = run(PY, [AF, 'budget', '--solve', '--json']);
  j = null; try { j = JSON.parse(r.out.slice(r.out.indexOf('{'))); } catch { /* */ }
  ok('budget: 저역 통과 kHz · 효과음 1.2/2.0초 가정 · 길이 출처를 보고 (AUDIO-BUDGET-QUALITY)', j && j.lowpassKHz && j.sfxWhatIf && j.lengthSources, tail(r.out));
}

// ───────────────────────── ledger ─────────────────────────
if (want('ledger')) {
  cur = 'ledger'; console.log('\n[ledger] ledger.mjs (임시 장부)');
  // 빈 장부로 시작한다: 진짜 장부를 베끼면 그 영웅 · 단계에 이미 쓴 만큼 상한 시험의 답이 달라진다
  const LF = path.join(T, 'ledger.json');
  fs.writeFileSync(LF, JSON.stringify({ v: 1, caps: { 0: 100, 1: 310 }, warnAt: 0.8, entries: [] }));
  const L = (...a) => run(NODE, [path.join(PIPE, 'ledger.mjs'), ...a], { env: { HK_LEDGER: LF } });
  const n0 = JSON.parse(fs.readFileSync(LF, 'utf8')).entries.length;
  ok('--quoted abc → 2, 적지 않음', L('add', '--phase', '0', '--model', 'm', '--quoted', 'abc').code === 2);
  ok('--charged -2 → 2', L('add', '--phase', '0', '--model', 'm', '--quoted', '1', '--charged', '-2').code === 2);
  let r = L('add', '--phase', '0', '--model', 'm', '--quoted', '1', '--hero', 'napolean');
  ok('모르는 영웅 → 2 + 힌트', r.code === 2 && /napoleon/.test(r.out), tail(r.out));
  ok('잘못된 입력은 장부에 남지 않음', JSON.parse(fs.readFileSync(LF, 'utf8')).entries.length === n0);
  r = L('add', '--phase', '1', '--model', 'm', '--quoted', '52', '--hero', 'napoleon');
  ok('주장 상한 55 는 roster 에서 (52 는 통과)', r.code === 0, tail(r.out));
  r = L('add', '--phase', '1', '--model', 'm', '--quoted', '42', '--hero', 'roland');
  ok('경고선 80%: 영웅 42/50 경고', r.code === 0 && /경고: 영웅 roland/.test(r.out), tail(r.out));
  r = L('add', '--phase', '0', '--model', 'm', '--quoted', '101');
  ok('단계 상한을 넘는 add → 3 (LEDGER-EXIT-VALIDATION)', r.code === 3, tail(r.out));
  const id = JSON.parse(fs.readFileSync(LF, 'utf8')).entries.at(-2).id;
  r = L('charge', id, '--charged', '60');
  ok('영웅 상한을 넘는 charge → 3', r.code === 3, tail(r.out));
  ok('check → 1', L('check').code === 1);
}

// ───────────────────────── run_team: garbled ─────────────────────────
const SRC = path.join(PIPE, '.work/inbox/kor/yi_sunsin');
const haveSrc = exists(path.join(SRC, 'rigged.glb')) && exists(path.join(SRC, 'portrait.png'));
const RT = path.join(PIPE, 'run_team.mjs');
const report = (W, team) => { try { return JSON.parse(fs.readFileSync(path.join(W, `report_${team}.json`), 'utf8')); } catch { return null; } };
const stepsOf = (rep, id) => rep?.heroes?.find((h) => h.id === id)?.steps ?? [];
if (want('garbled')) {
  cur = 'garbled'; console.log('\n[garbled] run_team.mjs — 깨진 받은 함');
  if (!haveSrc) ok('입력 (tools/pipeline/.work/inbox/kor/yi_sunsin/rigged.glb · portrait.png)', false, '없음 — run_team.mjs --standin yi_sunsin 으로 만든다');
  else {
    const G = mk(path.join(T, 'garbled')), I = path.join(G, 'inbox'), W = path.join(G, 'work'), A = path.join(G, 'assets');
    const N = mk(path.join(I, 'fra/napoleon')), R = mk(path.join(I, 'fra/roland'));
    mk(path.join(N, 'clips'));
    const rig = fs.readFileSync(path.join(SRC, 'rigged.glb'));
    fs.writeFileSync(path.join(N, 'rigged.glb'), rig.subarray(0, Math.floor(rig.length / 4)));
    fs.writeFileSync(path.join(N, 'design.png'), crypto.randomBytes(4000));
    fs.writeFileSync(path.join(N, 'meta.json'), '{"design": {"job_id": "abc", ');
    fs.writeFileSync(path.join(N, 'portrait.jpg'), 'hello\n');
    fs.writeFileSync(path.join(N, 'cutin.webp'), '');
    const prop = fs.readdirSync(path.join(HK, 'assets/props')).find((f) => f.endsWith('.glb') && !f.startsWith('weapon_'));
    fs.copyFileSync(path.join(HK, 'assets/props', prop), path.join(N, 'clips/extra.glb'));
    fs.copyFileSync(path.join(SRC, 'rigged.glb'), path.join(R, 'rigged.glb'));
    fs.copyFileSync(path.join(SRC, 'portrait.png'), path.join(R, 'portrait.png'));
    const args = ['fra', '--hero', 'napoleon,roland', '--inbox', I, '--work', W, '--assets', A, '--skip', 'loadtest,preview,static,albedo'];
    let r = run(NODE, [RT, ...args]);
    let rep = report(W, 'fra'), ns = stepsOf(rep, 'napoleon'), rs = stepsOf(rep, 'roland');
    ok('잘린 rigged.glb → 멈추지 않고 보고서를 씀 (RT-CRASH-GLB)', r.code === 1 && rep && !/RangeError|at parseGLB/.test(r.out), tail(r.out));
    ok('나폴레옹: rig FAIL "잘림"', ns.some((s) => s.step === 'rig' && s.st === 'FAIL' && /잘림/.test(s.msg)));
    ok('다음 영웅(롤랑)은 끝까지 → heroes/roland.glb', rs.some((s) => s.step === 'pack' && s.st === 'OK') && exists(path.join(A, 'heroes/roland.glb')));
    ok('깨진 design.png → FAIL (RT-GARBLED-2D)', ns.some((s) => s.step === 'design' && s.st === 'FAIL'));
    ok('깨진 meta.json → WARN', ns.some((s) => s.step === 'meta' && s.st === 'WARN'));
    ok('그림 아닌 portrait.jpg · 0 바이트 cutin.webp → 파일 이름이 든 FAIL', ns.some((s) => s.step === 'portrait' && s.st === 'FAIL' && /portrait\.jpg/.test(s.msg)) && ns.some((s) => s.step === 'cutin' && s.st === 'FAIL' && /0 바이트/.test(s.msg)));
    fs.rmSync(path.join(N, 'rigged.glb'));
    r = run(NODE, [RT, ...args.slice(0, 2), 'napoleon', ...args.slice(3)]);
    ns = stepsOf(report(W, 'fra'), 'napoleon');
    ok('받은 함에서 지움 → 작업 폴더의 깨진 파일을 말하는 FAIL (크래시 없음)', r.code === 1 && ns.some((s) => s.step === 'rig' && s.st === 'FAIL' && /작업 폴더에 남은/.test(s.msg)), tail(r.out));
    fs.copyFileSync(path.join(SRC, 'rigged.glb'), path.join(N, 'rigged.glb'));
    r = run(NODE, [RT, ...args.slice(0, 2), 'napoleon', ...args.slice(3)]);
    ns = stepsOf(report(W, 'fra'), 'napoleon');
    const baks = fs.readdirSync(path.join(W, 'napoleon')).filter((f) => /^rigged\..*\.bak\.glb$/.test(f));
    ok('좋은 파일을 다시 넣으면 --force 없이 바뀜 + .bak (RT-STALE-WORKCOPY)', ns.some((s) => s.step === 'rig' && s.st === 'OK') && baks.length === 1, tail(r.out));
    ok('뼈대 없는 clips/extra.glb → 이름이 든 WARN', ns.some((s) => s.step === 'clips' && s.st === 'WARN' && /extra\.glb/.test(s.msg)));
    ok('클립 캐시는 --work 안에 (RT-STAGING-LEAK)', exists(path.join(W, '_clips')));
  }
}

// ───────────────────────── run_team: guard + record ─────────────────────────
if (want('guard')) {
  cur = 'guard'; console.log('\n[guard] run_team.mjs — 게임 파일 덮어쓰기 지킴 · 기록 꼴');
  if (!haveSrc) ok('입력', false, '없음');
  else {
    const G = mk(path.join(T, 'guard')), I = path.join(G, 'inbox'), W = path.join(G, 'work'), A = path.join(G, 'assets'), M = path.join(G, 'manifest');
    const R = mk(path.join(I, 'fra/roland'));
    fs.copyFileSync(path.join(SRC, 'rigged.glb'), path.join(R, 'rigged.glb'));
    fs.writeFileSync(path.join(R, 'meta.json'), JSON.stringify({ rig: { credits: 8, actionId: 410, clipName: 'Kick_a_Soccer_Ball' }, model: { credits: 9 }, design: { credits: 2, job_id: 'j-design' } }));
    mk(path.join(A, 'heroes'));
    const foreign = path.join(A, 'heroes/roland.glb');
    // 다른 데서 온 파일 (손으로 넣은 GLB 와 같은 처지): 이 도구의 결과와 sha 가 다르게 끝에 8 바이트를 붙인다
    fs.writeFileSync(foreign, Buffer.concat([fs.readFileSync(path.join(HK, 'assets/heroes/yi_sunsin.glb')), Buffer.alloc(8)]));
    const s0 = sha(foreign);
    const args = ['fra', '--hero', 'roland', '--inbox', I, '--work', W, '--assets', A, '--skip', 'loadtest,preview,static,albedo,images', '--record'];
    let r = run(NODE, [RT, ...args], { env: { HK_MANIFEST_DIR: M } });
    ok('다른 데서 온 heroes/roland.glb → KEPT, 끝 코드 3, 그대로 (RT-OVERWRITE-REAL)', r.code === 3 && /KEPT heroes\/roland\.glb/.test(r.out) && sha(foreign) === s0, tail(r.out));
    r = run(NODE, [RT, ...args, '--replace'], { env: { HK_MANIFEST_DIR: M } });
    const bak = path.join(W, '_replaced/heroes');
    ok('--replace → REPLACED + _replaced 백업', r.code === 0 && /REPLACED heroes\/roland\.glb/.test(r.out) && sha(foreign) !== s0 && exists(bak) && fs.readdirSync(bak).length === 1, tail(r.out));
    r = run(NODE, [RT, ...args], { env: { HK_MANIFEST_DIR: M } });
    ok('다시 돌리면 같음 (이 도구가 쓴 것)', r.code === 0 && !/KEPT|REPLACED/.test(r.out.split('── 요약')[1] ?? ''), tail(r.out));
    let m = null; try { m = JSON.parse(fs.readFileSync(path.join(M, 'roland.json'), 'utf8')); } catch { /* */ }
    ok('기록: rig.clipId 410 · actionId 없음 · model.tris · design.job_id/prompt (RT-MANIFEST-FORMAT)',
      m && m.rig?.clipId === 410 && !('actionId' in (m.rig ?? {})) && Number.isFinite(m.model?.tris) && m.design?.job_id === 'j-design' && typeof m.design?.prompt === 'string', JSON.stringify(m?.rig));
  }
}

// ───────────────────────── dry-run ─────────────────────────
if (want('dryrun')) {
  cur = 'dryrun'; console.log('\n[dryrun] run_team.mjs --dry-run');
  // 2026-12-20: 다면 입력 단가가 확인되어(9) prompts.json 에 적혔다 — 가격 미확인 길은 단가를 null 로 되돌린 시험용 틀로 본다
  const pj = JSON.parse(fs.readFileSync(path.join(PIPE, 'prompts.json'), 'utf8'));
  const pjUnknown = JSON.parse(JSON.stringify(pj));
  pjUnknown.heroSteps.find((st) => st.step === 'model').alt.unit = null;
  const pjFile = path.join(mk(path.join(T, 'dryrun')), 'prompts_unknown.json');
  fs.writeFileSync(pjFile, JSON.stringify(pjUnknown));
  // 다면 입력은 모델을 새로 만들 영웅에게만 나온다: 아직 GLB 가 없는 영웅이 있는 팀을 골라 빈 받은 함 · 작업 폴더로 돌린다
  const empty = ['--inbox', mk(path.join(T, 'dryrun/inbox')), '--work', mk(path.join(T, 'dryrun/work'))];
  const teams = JSON.parse(fs.readFileSync(path.join(HK, 'src/data/roster.json'), 'utf8')).teams;
  const todo = teams.find((t) => t.lineup.some((id) => !exists(path.join(HK, `assets/heroes/${id}.glb`))));
  let r;
  if (!todo) console.log('  (건너뜀: 모든 팀의 영웅 GLB 가 있어 모델 견적 줄이 나오지 않는다)');
  else {
  r = run(NODE, [RT, todo.id, '--dry-run', '--multiview', ...empty], { env: { HK_PROMPTS: pjFile } });
  ok('다면 입력 가격 미확인 → 합계 "≥" · 판단 보류 (RT-DRYRUN-PRICE)', r.code === 0 && /가격 미확인/.test(r.out) && /판단 보류/.test(r.out) && /≥/.test(r.out), tail(r.out));
  r = run(NODE, [RT, todo.id, '--dry-run', '--multiview', ...empty]);
  ok('다면 입력 단가가 적힌 진짜 틀 → 가격 미확인 없음 · 합계가 정해짐', r.code === 0 && !/가격 미확인/.test(r.out) && !/판단 보류/.test(r.out) && /tripo_h3_1_multiview_to_3d/.test(r.out), tail(r.out));
  }
  r = run(NODE, [RT, 'xyz', '--dry-run']);
  ok('모르는 팀 → 2 + 목록', r.code === 2 && /kor/.test(r.out), tail(r.out));
}

// ───────────────────────── weapons ─────────────────────────
if (want('weapons')) {
  cur = 'weapons'; console.log('\n[weapons] validate_weapons.mjs');
  let r = run(NODE, [path.join(PIPE, 'validate_weapons.mjs'), '--quiet']);
  ok('무기 데이터 + GLB FAIL 0', r.code === 0 && /FAIL 0/.test(r.out), tail(r.out));
  // --install 은 게임이 읽는 src/gfx/chars/weapon_data.js 를 새로 쓴다: 시험에서는 틀린 자료로만 불러 거절하는지 본다 (진짜 자료로는 부르지 않는다)
  const real = path.join(HK, 'src/gfx/chars/weapon_data.js');
  const was = fs.readFileSync(real);
  const bad = JSON.parse(fs.readFileSync(path.join(PIPE, 'weapons.json'), 'utf8'));
  delete bad.heroes[Object.keys(bad.heroes)[0]];
  const badF = path.join(mk(path.join(T, 'weapons')), 'weapons_bad.json');
  fs.writeFileSync(badF, JSON.stringify(bad));
  r = run(NODE, [path.join(PIPE, 'validate_weapons.mjs'), '--file', badF, '--install', '--quiet']);
  const same = fs.readFileSync(real).equals(was);
  if (!same) fs.writeFileSync(real, was);
  ok('틀린 자료의 --install 거절 → 0 이 아닌 끝 코드, weapon_data.js 그대로 (WPN-INSTALL-EXIT)', r.code === 1 && same && /FAIL/.test(r.out) && !/새로 씀/.test(r.out), tail(r.out));
}

// ───────────────────────── checks ─────────────────────────
if (want('checks')) {
  cur = 'checks'; console.log('\n[checks] 스크립트 자체 검사');
  let r = run(PY, [path.join(PIPE, 'img_finish.py'), 'check']);
  ok('img_finish.py check (assets 그림 = 규격표)', r.code === 0, tail(r.out));
  r = run(NODE, [path.join(PIPE, 'ledger.mjs'), 'check']);
  ok('ledger.mjs check (진짜 장부)', r.code === 0, tail(r.out));
  r = run(NODE, [path.join(PIPE, 'validate_clip_plan.mjs')]);
  ok('validate_clip_plan.mjs', r.code === 0, tail(r.out));
  r = run(NODE, [path.join(PIPE, 'lib/names.mjs')]);
  let n = null; try { n = JSON.parse(r.out); } catch { /* */ }
  ok('lib/names.mjs (영웅 40 · 모드 · 플립북 이름)', n && Object.keys(n.heroes).length === 40 && n.modes?.includes('cup') && n.flipbooks?.includes('fire_burst'), tail(r.out));
  const fb = JSON.parse(fs.readFileSync(path.join(HK, 'assets/tex/fx/flipbooks.json'), 'utf8')).flipbooks;
  ok('assets/tex/fx/flipbooks.json 의 이름이 모두 게임이 읽는 이름 (FB-TESTBURST-DEAD)', n && Object.keys(fb).every((k) => n.flipbooks.includes(k)) && !exists(path.join(HK, 'assets/tex/fx/test_burst_sheet.webp')), Object.keys(fb).join(','));
}

// ───────────────────────── 끝 ─────────────────────────
cur = 'guard-real'; console.log('\n[real] 게임 파일 · 진짜 작업 폴더가 그대로인가');
const after = Object.assign({}, ...GUARD.map((g) => treeSha(path.join(HK, g))));
const changed = [...new Set([...Object.keys(before), ...Object.keys(after)])].filter((k) => before[k] !== after[k]);
ok(`${GUARD.join(' · ')} 그대로`, changed.length === 0, changed.slice(0, 8).join(', '));
if (!opt.keep) fs.rmSync(T, { recursive: true, force: true }); else console.log(`임시 폴더: ${T}`);
const nf = results.filter((x) => !x.pass).length;
console.log(`\nselftest: ${results.length - nf}/${results.length} 통과${nf ? ` · 실패 ${nf}: ${results.filter((x) => !x.pass).map((x) => `[${x.c}] ${x.name}`).join(' | ')}` : ''}`);
process.exit(nf ? 1 : 0);
