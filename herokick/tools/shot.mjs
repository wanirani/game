#!/usr/bin/env node
// tools/shot.mjs — 스크린샷과 깨짐 거름망 (ARCHITECTURE 16.5절).
//   node tools/shot.mjs [--q '<주소의 ?뒤>']… [--preset <이름>] [--out .work/shots] [--name <파일 이름>]
//                       [--size 1280x720] [--dpr 1] [--mobile] [--timeout 30000]
//                       [--steps N] [--until '<식>'] [--max-ticks 1800] [--check-viewer] [--strict-warn]
//                       [--no-assets] [--port 0] [--url <주소>] [--headed] [--keep] [--perf] [--context-loss]
//                       [--gamepad] [--visibility]
// 끝 코드: 0 모두 PASS · 1 FAIL 이 하나라도 · 2 준비 실패(Playwright 없음, 서버 · 브라우저를 못 띄움, 인자 틀림).
// PASS 는 "깨지지 않았다"는 뜻일 뿐이다 — 찍은 PNG 는 사람이 직접 연다.
// --context-loss : 찍은 뒤 멈춘 화면을 64 × 36 으로 떠 두고 → 컨텍스트를 잃고 되찾은 뒤 같은 화면을 다시 떠서 견준다(12번 규칙).
//                  그다음 16.5절 7번대로 step(30) 뒤 <이름>_restored.png 를 찍고 빈 화면이 아닌지 본다.
// --gamepad      : Gamepad API 를 흉내 낸 패드 하나(navigator.getGamepads 덮어쓰기)로 타이틀 → 빠른 대전 → 팀 둘 → 경기장 → 경기를
//                  고르고, 30초(경기 시간) 동안 이동 · 달리기 · 패스 · 슛 · 회피 · 필살기 · 전환을 누른 뒤 Start 로 일시정지 메뉴를 열고 닫는다.
//                  콘솔 오류 0, 사람 팀이 공을 차고 조종 선수가 움직였는지, 마지막 장치가 패드인지 본다. 찍은 것: gamepad_*.png
// --visibility   : 탭 가림을 흉내 낸다(document.hidden + visibilitychange). AI 대 AI 경기는 멈췄다 저절로 잇고, 사람 경기는 일시정지
//                  메뉴로 돌아온다. 가려진 동안 틱이 오르지 않는지, 소리가 재워지는지, 돌아온 첫 프레임에 밀린 틱을 따라잡지 않는지 본다.

import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const CANVAS_SCENES = ['match', 'viewer', 'fxlab', 'stagelab', 'camlab', 'simview'];
const LABS = ['viewer', 'fxlab', 'stagelab', 'camlab', 'uilab', 'audiolab', 'simview'];
const SMOKE = [
  'scene=title',
  'auto=match&human=none&seed=1&ffwd=12',
  'auto=match&human=none&home=kor&away=fra&pitch=moon&seed=1&ffwd=12',
];
const MOBILE_SIZE = { width: 812, height: 375 };
const LAUNCH_ARGS = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'];
// 계약과 다름: 16.5절의 식은 "첫" 컷인 · release 를 기다린다. 세이브(그리고 상대가 먼저 쏘는 다른 필살기)는 첫 것이 상대의
// 필살 슛이라 그 필살기 자신의 박자가 찍히지 않는다. 그래서 그 필살기의 주인 영웅의 컷인 · 그 id 의 release 를 기다린다.
const untilCutinOf = (hero) => `m.cine && m.cine.kind === "cutin" && m.players[m.cine.by] && m.players[m.cine.by].heroId === ${JSON.stringify(hero)} && m.cine.t >= m.cine.len / 2`;
// 같은 까닭으로 임팩트 박자는 release 틱 그 자체가 아니라 RELEASE_SETTLE 실제 틱 뒤에 찍는다 — 20.9절의 flash 는 release 에서
// 흰색 alpha 1.0 을 6프레임 깔아 그 틱의 장면이 하얀 판이 된다. 전체 히트스톱(12틱) 안이라 세계는 아직 접촉 틱에 멈춰 있다.
const RELEASE_SETTLE = 7;
const untilReleaseOf = (id) => `__hk.events.some(e => e.type === 'special' && e.phase === 'release' && e.id === ${JSON.stringify(id)} && m.tick - e.tick >= ${RELEASE_SETTLE})`;
const MAX_WARN_LINES = 20;
// 12번 규칙 (--context-loss): 되찾은 뒤의 화면이 앞 화면과 같아야 한다. 64 × 36 으로 줄인 RGB 의 채널당 평균 차 · 크게 다른 칸의 비
const CTX_GRID = { w: 64, h: 36 };
const CTX_MEAN_MAX = 4;            // 0…255
const CTX_PIXEL_DIFF = 40;         // 한 칸의 세 채널 차의 합이 이보다 크면 "다른 칸"
const CTX_FRAC_MAX = 0.03;
const CTX_WAIT_MS = 1500;          // 16.5절 7번: 잃고 나서 1.5초
const CTX_RESTORE_MAX_MS = 4500;   // 이 안에 되찾지 못하면 FAIL (main.js 는 5초에 오류 화면)

const HELP = `쓰는 법: node tools/shot.mjs [--q '<주소의 ?뒤>']… [--preset <이름>] [--out .work/shots] [--name <파일 이름>]
                    [--size 1280x720] [--dpr 1] [--mobile] [--timeout 30000]
                    [--steps N] [--until '<식>'] [--max-ticks 1800] [--check-viewer] [--strict-warn]
                    [--no-assets] [--port 0] [--url <주소>] [--headed] [--keep] [--perf] [--context-loss]
                    [--gamepad] [--visibility]
프리셋: smoke pitches specials specials-all viewer labs ui menus mobile zero
--gamepad · --visibility 는 따로 도는 시험이다 (--q · --preset 없이 쓰면 그 시험만 돈다).
--out 의 상대 경로는 herokick/ 기준이다. --keep 은 다 찍은 뒤 서버와 브라우저를 Ctrl-C 까지 띄워 둔다.`;

// ── 인자 ─────────────────────────────────────────────────────────────────────

class ArgError extends Error {}

function parseSize(s) {
  const m = /^(\d+)x(\d+)$/.exec(String(s));
  if (!m) throw new ArgError('--size 는 1280x720 꼴이어야 함: ' + s);
  return { width: Number(m[1]), height: Number(m[2]) };
}

function parseIntArg(name, v) {
  const n = Number(v);
  if (!Number.isInteger(n) || n < 0) throw new ArgError(name + ' 는 0 이상 정수여야 함: ' + v);
  return n;
}

export function parseArgs(argv) {
  const o = {
    q: [], preset: null, out: '.work/shots', name: null, size: { width: 1280, height: 720 }, dpr: 1, mobile: false,
    timeout: 30000, steps: null, until: null, maxTicks: 1800, checkViewer: false, strictWarn: false, noAssets: false,
    port: 0, url: null, headed: false, keep: false, perf: false, contextLoss: false, gamepad: false, visibility: false, touch: false, help: false,
  };
  const need = (i, name) => {
    if (i + 1 >= argv.length) throw new ArgError(name + ' 에 값이 없음');
    return argv[i + 1];
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    switch (a) {
      case '--q': o.q.push(need(i, a).replace(/^\?/, '')); i++; break;
      case '--preset': o.preset = need(i, a); i++; break;
      case '--out': o.out = need(i, a); i++; break;
      case '--name': o.name = need(i, a); i++; break;
      case '--size': o.size = parseSize(need(i, a)); i++; break;
      case '--dpr': o.dpr = Number(need(i, a)); i++; if (!(o.dpr > 0)) throw new ArgError('--dpr 는 양수'); break;
      case '--mobile': o.mobile = true; break;
      case '--timeout': o.timeout = parseIntArg(a, need(i, a)); i++; break;
      case '--steps': o.steps = parseIntArg(a, need(i, a)); i++; break;
      case '--until': o.until = need(i, a); i++; break;
      case '--max-ticks': o.maxTicks = parseIntArg(a, need(i, a)); i++; break;
      case '--check-viewer': o.checkViewer = true; break;
      case '--strict-warn': o.strictWarn = true; break;
      case '--no-assets': o.noAssets = true; break;
      case '--port': o.port = parseIntArg(a, need(i, a)); i++; break;
      case '--url': o.url = need(i, a); i++; break;
      case '--headed': o.headed = true; break;
      case '--keep': o.keep = true; break;
      case '--perf': o.perf = true; break;
      case '--context-loss': o.contextLoss = true; break;
      case '--gamepad': o.gamepad = true; break;
      case '--visibility': o.visibility = true; break;
      case '--touch': o.touch = true; break;
      case '-h': case '--help': o.help = true; break;
      default: throw new ArgError('모르는 인자: ' + a);
    }
  }
  if (!o.q.length && !o.preset && !o.gamepad && !o.visibility && !o.touch) o.preset = 'smoke';
  if (o.name && o.q.length + (o.preset ? 2 : 0) > 1) throw new ArgError('--name 은 --q 한 장일 때만 쓸 수 있음');
  return o;
}

// ── 주소 · 파일 이름 ──────────────────────────────────────────────────────────

function queryPairs(q) {
  return q.split('&').filter(Boolean).map((kv) => {
    const i = kv.indexOf('=');
    return i < 0 ? [kv, ''] : [kv.slice(0, i), kv.slice(i + 1)];
  });
}

function hasParam(q, name) { return queryPairs(q).some(([k]) => k === name); }

function paramValue(q, name) {
  const pair = queryPairs(q).find(([k]) => k === name);
  return pair ? pair[1] : undefined;
}

function isOn(v) { return v !== undefined && !['0', 'false', 'off', 'no'].includes(String(v).toLowerCase()); }

/** 'a=1&b=x' → 'a-1_b-x' (120자에서 자름) */
export function fileNameFor(q) {
  const raw = queryPairs(q).map(([k, v]) => (v === '' ? k : k + '-' + safeDecode(v))).join('_') || 'index';
  return raw.replace(/[^\w.\-가-힣]+/g, '-').slice(0, 120);
}

function safeDecode(v) { try { return decodeURIComponent(v); } catch { return v; } }

/** 주소에 mute 가 없으면 mute=1, human 이 없으면 human=none, scheme 이 없으면 scheme=classic (16.5 · 16.1절) */
export function finalQuery(q) {
  const parts = [q];
  if (!hasParam(q, 'mute')) parts.push('mute=1');
  if (!hasParam(q, 'human')) parts.push('human=none');
  if (!hasParam(q, 'scheme')) parts.push('scheme=classic');   // 키보드 대본은 WASD 이동식 배치로 쓴다 (FOOTBALL2 부록 B.5 — 기본은 축구게임식)
  return parts.filter(Boolean).join('&');
}

// ── 프리셋 ───────────────────────────────────────────────────────────────────

async function dataModule() {
  const data = await import('../src/data/index.js');
  await data.loadData();
  return data;
}

function specialsInRosterOrder(data) {
  const src = data.rosterSource();
  return src && src.roster && Array.isArray(src.roster.specials) ? src.roster.specials : [];
}

/** 원형마다 roster 순서의 첫 필살기 + 첫 궁극기 */
function firstPerArchetype(data) {
  const seen = new Set();
  const out = [];
  for (const sp of specialsInRosterOrder(data)) {
    const key = sp.kind === 'ultimate' ? 'ultimate' : sp.kind + ':' + sp.archetype;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(sp);
  }
  return out;
}

function contactClips() {
  try {
    const idx = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets/clips/index.json'), 'utf8').replace(/^\uFEFF/, ''));
    const clips = Array.isArray(idx.clips) ? idx.clips : Object.values(idx.clips || {});
    return clips
      .map((c) => ({ name: c.n, t: (c.ev || []).find((e) => e[1] === 'contact') }))
      .filter((c) => c.name && c.t)
      .map((c) => ({ name: c.name, t: c.t[0] }));
  } catch {
    return [{ name: 'shot', t: 0.363 }];
  }
}

/** 결과 화면을 새 기록이 있는 판으로 다시 띄운다 (기록 칸의 노란 '신기록!' 과 도장이 함께 나오는 모습) */
const RESULT_RECORDS = `(async () => {
  const hk = window.__hk;
  while (!hk.uilab) await new Promise((r) => setTimeout(r, 30));
  hk.ctx.arcade = { team: 0, human: true, speed: 128, perfect: 2, superSaves: 1, chain: 9, goals: 2 };
  if (hk.ctx.save.set) hk.ctx.save.set('arcade', { v: 1, speed: 140, perfect: 1, superSaves: 1, chain: 6 });
  await hk.uilab.show('result');
})()`;

/** → Job[]. Job = { q, name?, until?, steps?, mobile?, size?, checkViewer?, before? (화면이 뜬 뒤 돌릴 식), tab? (넘길 탭 번호 — openTab) } */
export async function presetJobs(name) {
  switch (name) {
    case 'smoke': return SMOKE.map((q) => ({ q }));
    case 'pitches': {
      const data = await dataModule();
      return data.listPitches().map((p) => ({ q: `auto=match&human=none&pitch=${p.id}&seed=1&ffwd=20&hud=0` }));
    }
    case 'specials': {
      const data = await dataModule();
      return firstPerArchetype(data).flatMap((sp) => {
        const q = `auto=match&human=none&cutin=full&special=${sp.id}`;
        return [
          { q, name: fileNameFor(q) + '_cutin', until: untilCutinOf(sp.hero) },
          { q, name: fileNameFor(q) + '_release', until: untilReleaseOf(sp.id) },
        ];
      });
    }
    case 'specials-all': {
      const data = await dataModule();
      return specialsInRosterOrder(data).map((sp) => ({ q: `scene=fxlab&special=${sp.id}`, until: untilReleaseOf(sp.id) }));
    }
    case 'viewer':
      return contactClips().flatMap((c) => {
        const q = `scene=viewer&hero=yi_sunsin&clip=${c.name}&t=${c.t}`;
        return [{ q, checkViewer: true }, { q: q + '&ph=1', checkViewer: true }];
      });
    case 'labs': return LABS.map((lab) => ({ q: `scene=${lab}` }));
    case 'ui': {
      const { PARAM_SPEC } = await import('../src/core/params.js');
      return PARAM_SPEC.screen.values.map((s) => ({ q: `scene=uilab&screen=${s}` }));
    }
    case 'menus': {
      // 메뉴 화면마다 한 장씩, 데스크톱 1280x720 과 폰 844x390 (스포츠풍 메뉴 스킨을 눈으로 보는 묶음). 타이틀은 smoke 가 찍는다
      const { PARAM_SPEC } = await import('../src/core/params.js');
      const qs = PARAM_SPEC.screen.values.filter((s) => s !== 'title').map((s) => `scene=uilab&screen=${s}`)
        .concat(['cup.setup', 'cup.champion', 'dream.pick', 'practice.result', 'confirm'].map((i) => `scene=uilab&item=${i}`));
      // 조작법의 쪽 · 설정의 탭은 저마다 한 장씩 (0 번째는 위의 screen=help · settings). 폰은 탭을 눌러야 마지막 장치가 터치가 되어 터치 단추 이름이 나온다
      const { PAGES } = await import('../src/ui/screens/help_body.js');
      const { GROUPS } = await import('../src/ui/screens/settings.js');
      const views = [
        ...qs.map((q) => ({ q, name: fileNameFor(q), ...(/screen=(help|settings)$/.test(q) ? { tab: 0 } : {}) })),
        ...[['help', PAGES], ['settings', GROUPS]].flatMap(([scr, tabs]) => tabs.map((x, tab) => ({ q: `scene=uilab&screen=${scr}`, name: `uilab_${scr}_tab${tab + 1}`, tab })).slice(1)),
        { q: 'scene=uilab&screen=result', name: 'uilab_result_records', before: RESULT_RECORDS },
      ];
      return views.flatMap((v) => [v, { ...v, q: v.q + '&touch=1', name: v.name + '_phone', mobile: true, size: { width: 844, height: 390 } }]);
    }
    case 'mobile':
      return [
        ...SMOKE.slice(1).map((q) => ({ q: q + '&touch=1', mobile: true })),
        { q: SMOKE[1] + '&touch=1', name: fileNameFor(SMOKE[1]) + '_portrait', mobile: true, size: { width: 375, height: 812 } },
      ];
    case 'zero': return SMOKE.slice(1).map((q) => ({ q, name: fileNameFor(q) + '_zero' }));
    default: throw new ArgError('모르는 프리셋: ' + name);
  }
}

// ── 판정 (순수 함수) ─────────────────────────────────────────────────────────

/**
 * 모은 것 → { reasons, warnings }. 16.5절의 실패 규칙 1–11.
 * c = { query, base, readyState, console, pageErrors, network, hk: { errors, warnings, stubs, scene, assetsMode, colors },
 *       viewer, untilResult, strictWarn, noAssets }   noAssets = 이 실행의 서버가 --no-assets 로 떴다
 */
export function judge(c) {
  const reasons = [];
  const warnings = [];
  const dev = isOn(paramValue(c.query, 'dev'));
  const origin = new URL(c.base).origin;
  const hk = c.hk || {};

  for (const m of c.console) {
    if (m.type !== 'error') continue;
    if (m.text.startsWith('Failed to load resource:')) continue;   // 4번이 본다
    reasons.push('1 콘솔 오류: ' + m.text.slice(0, 200));
  }
  for (const e of c.pageErrors) reasons.push('2 잡히지 않은 예외: ' + e.slice(0, 200));
  if (hk.errors && hk.errors.length) reasons.push(`3 __hk.errors ${hk.errors.length}개: ` + hk.errors.slice(0, 3).map((e) => `[${e.tag}] ${e.msg}`).join(' / ').slice(0, 300));

  // 응답이 온 요청이 뒤이어 requestfailed(net::ERR_ABORTED)로도 오면 같은 일이다 — 응답의 상태로 한 번만 판정한다
  const answered = new Set(c.network.filter((n) => n.status !== null).map((n) => n.url));
  for (const n of c.network) {
    if (n.status === null && answered.has(n.url)) continue;
    let u;
    try { u = new URL(n.url); } catch { continue; }
    if (u.protocol === 'data:' || u.protocol === 'blob:') continue;
    if (u.origin !== origin) { reasons.push('5 다른 출처로 나간 요청: ' + n.url); continue; }
    const bad = n.failure || (n.status !== null && n.status >= 400);
    if (!bad) continue;
    const what = `${n.status ?? n.failure} ${u.pathname}`;
    if (hk.assetsMode === 'unknown' && n.status === 404 && u.pathname.startsWith('/assets/')) { warnings.push('4 목록 없는 서버의 없는 에셋: ' + what); continue; }
    // 계약과 다름: 16.5절 4번에는 예외가 없지만, dev=1 은 "없는 렌더 모듈을 빈 구현으로 대신하는" 실행(12.8절)이라 그 모듈 파일의 404 가 반드시 난다.
    // 그래서 dev=1 일 때 src/ 아래 .js 의 404 는 7번과 같이 경고로 내린다.
    if (dev && n.status === 404 && /^\/src\/.+\.js$/.test(u.pathname)) { warnings.push('4 dev=1 의 빈 구현 자리: ' + what); continue; }
    // 계약과 다름: 13장은 "assets/ 가 통째로 비어 있어도(글꼴 포함)" 돈다고 하지만 글꼴은 css/fonts.css(asset 담당)의 @font-face 가
    // 목록을 보지 않고 받는다. 그래서 에셋 0개 실행(목록이 비었음)에서 assets/fonts/ 의 404 만 경고로 내린다 — 글자는 시스템 글꼴로 나온다.
    if ((hk.assetsMode === 'empty' || c.noAssets) && n.status === 404 && /^\/assets\/fonts\/[^/]+$/.test(u.pathname)) { warnings.push('4 에셋 0개 실행의 글꼴: ' + what); continue; }
    reasons.push('4 요청 실패: ' + what);
  }

  if (c.readyState !== 'ready') reasons.push('6 data-hk 가 ready 가 아님: ' + c.readyState);
  if (hk.stubs && hk.stubs.length) {
    if (dev) warnings.push('7 빈 구현: ' + hk.stubs.join(','));
    else reasons.push('7 dev=1 없이 빈 구현: ' + hk.stubs.join(','));
  }
  if (typeof hk.colors === 'number' && hk.colors < 8) {
    if (CANVAS_SCENES.includes(hk.scene)) reasons.push(`8 빈 화면 (색 ${hk.colors}가지)`);
    else warnings.push(`8 색이 적음 (${hk.colors}가지, 장면 ${hk.scene})`);
  }
  if (c.viewer && c.viewer.ok === false) reasons.push('9 viewer.check 실패');
  if (c.untilResult === -1) reasons.push('10 --until 이 maxTicks 안에 참이 되지 않음');
  if (c.context && c.context.reasons && c.context.reasons.length) for (const r of c.context.reasons) reasons.push('12 컨텍스트: ' + r);
  if (c.context && c.context.warnings) for (const w of c.context.warnings) warnings.push('12 컨텍스트: ' + w);
  // 효과가 던지면 게임은 그 효과만 빼고 돈다: 화면은 멀쩡해 보여도 연출이 통째로 사라진 것이므로 경고가 아니라 실패다
  const lost = (hk.warnings || []).filter((w) => JSON.stringify(w).includes('effect failed'));
  if (lost.length) reasons.push(`11 효과가 던짐 ${lost.length}번: ${JSON.stringify(lost[0]).slice(0, 140)}`);
  if (c.strictWarn && hk.warnings && hk.warnings.length) reasons.push(`11 --strict-warn: 경고 ${hk.warnings.length}개`);
  return { reasons, warnings };
}

function fmtCount(n) {
  if (!Number.isFinite(n)) return '0';
  if (n >= 1e6) return (n / 1e6).toFixed(1) + 'M';
  if (n >= 1e3) return Math.round(n / 1e3) + 'k';
  return String(n);
}

// ── 한 장 ────────────────────────────────────────────────────────────────────

function withTimeout(promise, ms, what) {
  let t;
  return Promise.race([
    promise.finally(() => clearTimeout(t)),
    new Promise((_, rej) => { t = setTimeout(() => rej(new Error(what + ' 시간 초과 (' + ms + 'ms)')), ms); }),
  ]);
}

async function hkSnapshot(page) {
  return page.evaluate(() => {
    const hk = window.__hk;
    if (!hk) return null;
    let info = null;
    let stats = null;
    try { info = hk.info(); } catch { info = null; }
    try { stats = hk.shot.stats(); } catch { stats = null; }
    return {
      scene: hk.scene, stubs: hk.stubs.slice(), errors: hk.errors.slice(), warnings: hk.warnings.slice(),
      timings: { ...hk.timings }, info, colors: stats ? stats.colors : null, mean: stats ? stats.mean : null,
    };
  }).catch(() => null);
}

/** 탭이 있는 메뉴 화면(설정 · 조작법: stagekit.js 의 kit.tabs)의 n 번째 탭으로 간다: 데스크톱은 E 키로 한 칸씩, 폰은 탭을 눌러서 → 실패 까닭 | null */
async function openTab(page, n, touch) {
  if (touch) await page.locator('.k2-tab').nth(n).tap({ timeout: 5000 });
  else for (let i = 0; i < n; i++) await page.keyboard.press('KeyE');
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))));
  return page.evaluate((want) => {
    const on = [...document.querySelectorAll('.k2-tab')].findIndex((e) => e.classList.contains('k2-on'));
    const scr = document.querySelector('.ui-screen');
    if (on !== want) return `탭 ${want + 1} 로 가지 않음 (지금 ${on + 1})`;
    if (scr.scrollHeight > scr.clientHeight + 1) return `탭 ${want + 1} 이 한 화면에 들지 않음 (${scr.scrollHeight} > ${scr.clientHeight})`;
    return null;
  }, n);
}

async function takeScreenshot(page, file, hideHud) {
  await page.evaluate((h) => window.__hk.shot.prepare({ hideHud: h }), hideHud);
  // 결과 화면의 박자(ui/resultfx.js: 점수 · 최우수 선수 · 기록이 2.5초에 걸쳐 나온다)가 다 나온 뒤에 찍는다
  await page.waitForFunction(() => !document.querySelector('#hk-screens .rf-wait'), null, { timeout: 4000 }).catch(() => {});
  // 메뉴 화면의 넘김(칼날과 미끄러짐 — ui/blades.js · css/k2.css)이 끝난 뒤에 찍는다. 끝이 없는 움직임(돌아가는 표시)은 기다리지 않는다
  await page.evaluate(() => Promise.all(document.getAnimations()
    .filter((a) => a.effect && a.effect.target && a.effect.target.closest('#hk-screens') && a.effect.getComputedTiming().endTime <= 1000)
    .map((a) => a.finished.catch(() => {}))));
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))));
  await page.screenshot({ path: file });
  await page.evaluate(() => window.__hk.shot.done());
}

// ── 컨텍스트 잃음 (--context-loss, 12번 규칙) ──────────────────────────────────

/** 지금 장면을 한 번 그리고 같은 작업 안에서 캔버스를 CTX_GRID 크기 RGB 로 뜬다 (preserveDrawingBuffer 없이도 읽힌다) */
async function grabGrid(page) {
  return page.evaluate(({ w, h }) => {
    const hk = window.__hk;
    const c = document.getElementById('hk-canvas');
    if (!c || !hk) return null;
    try {
      if (hk.loop) hk.loop.renderOnce();
      else if (hk.stage && hk.stage.render) hk.stage.render({ now: performance.now(), rawDt: 0, dt: 0, worldDt: 0, alpha: 1, steps: 0, paused: true });
    } catch { return null; }
    const off = document.createElement('canvas');
    off.width = w; off.height = h;
    const g = off.getContext('2d', { willReadFrequently: true });
    g.fillStyle = '#000';
    g.fillRect(0, 0, w, h);
    try { g.drawImage(c, 0, 0, w, h); } catch { return null; }
    const px = g.getImageData(0, 0, w, h).data;
    const out = new Array(w * h * 3);
    for (let i = 0, j = 0; i < px.length; i += 4) { out[j++] = px[i]; out[j++] = px[i + 1]; out[j++] = px[i + 2]; }
    return out;
  }, CTX_GRID);
}

/** 두 격자의 차 → { mean (채널당 0…255), frac (크게 다른 칸의 비), colors (뒤 격자의 4비트 색 수) } — 순수 함수 */
export function gridDiff(a, b) {
  const n = Math.min(a.length, b.length) / 3;
  let sum = 0, big = 0;
  const seen = new Set();
  for (let i = 0; i < n; i++) {
    const r = Math.abs(a[i * 3] - b[i * 3]), g = Math.abs(a[i * 3 + 1] - b[i * 3 + 1]), bl = Math.abs(a[i * 3 + 2] - b[i * 3 + 2]);
    sum += r + g + bl;
    if (r + g + bl > CTX_PIXEL_DIFF) big += 1;
    seen.add(((b[i * 3] >> 4) << 8) | ((b[i * 3 + 1] >> 4) << 4) | (b[i * 3 + 2] >> 4));
  }
  return { mean: n ? sum / (n * 3) : 255, frac: n ? big / n : 1, colors: seen.size };
}

/**
 * 멈춘 화면 → 격자 A → __hk.loseContext(500) → 되찾음을 기다림(최소 1.5초) → 같은 화면을 다시 그려 격자 B → A 와 견준다.
 * 그다음 step(30) 뒤 <이름>_restored.png (16.5절 7번). → { ok, reasons, warnings, mean, frac, restoreMs, colors }
 */
async function contextLossCheck(page, restoredFile, hideHud) {
  const out = { ok: false, reasons: [], warnings: [], mean: null, frac: null, restoreMs: null, colors: null };
  // 되찾으면 여섯 모듈이 resync 한다(17.5절: 카메라는 따라가기 자리로 붙고 동작은 처음부터). 그래서 기준 화면도
  // 멈춘 채 같은 resync 를 한 번 거친 것으로 뜬다 — __hk.ffwd(0) 은 0틱 넘기고 resyncAll → stepOnce(0) 이다.
  // 견주는 것은 GPU 쪽 복구(텍스처 · 렌더 타깃 · 그림자 지도 · 후처리)이고, 장면 상태는 같아야 한다.
  const frozen = await page.evaluate(async () => {
    const hk = window.__hk;
    if (typeof hk.ffwd === 'function') { await hk.ffwd(0); return 'resync'; }
    if (typeof hk.step === 'function') { await hk.step(0); return 'step'; }
    if (hk.loop) { hk.loop.setPaused(true); return 'loop'; }
    return 'static';
  }).catch(() => 'static');
  const before = await grabGrid(page);
  if (!before) { out.warnings.push('캔버스를 읽을 수 없어 견주지 못함'); }
  const beforeColors = before ? gridDiff(before, before).colors : 0;
  const lost = await page.evaluate(() => {
    const hk = window.__hk;
    const gl = hk.stage && hk.stage.renderer && hk.stage.renderer.getContext ? hk.stage.renderer.getContext() : null;
    window.__hkCtxEvents = [];
    if (window.__hk.ctx && window.__hk.ctx.bus) window.__hk.ctx.bus.on('context', (ev) => window.__hkCtxEvents.push(!!(ev && ev.lost)));
    const ok = hk.loseContext(500);
    return { ok: !!ok, lostNow: !!(gl && gl.isContextLost && gl.isContextLost()) };
  });
  if (!lost.ok) { out.reasons.push('__hk.loseContext 가 컨텍스트를 잃게 하지 못함 (WEBGL_lose_context 없음)'); return out; }
  if (!lost.lostNow) out.warnings.push('loseContext 직후 isContextLost() 가 거짓');
  const t0 = Date.now();
  await page.waitForTimeout(CTX_WAIT_MS);
  const restored = await page.waitForFunction(() => {
    const hk = window.__hk;
    const gl = hk.stage && hk.stage.renderer ? hk.stage.renderer.getContext() : null;
    return !!gl && !gl.isContextLost() && (window.__hkCtxEvents || []).includes(false) && !document.querySelector('.hk-overlay[data-overlay="context"]');
  }, null, { timeout: CTX_RESTORE_MAX_MS - CTX_WAIT_MS, polling: 50 }).then(() => true, () => false);
  out.restoreMs = Date.now() - t0;
  if (!restored) {
    const st = await page.evaluate(() => ({ events: window.__hkCtxEvents, hk: document.documentElement.dataset.hk })).catch(() => ({}));
    out.reasons.push(`${CTX_RESTORE_MAX_MS} ms 안에 되찾지 못함 (bus context ${JSON.stringify(st.events)}, data-hk ${st.hk})`);
    return out;
  }
  const after = await grabGrid(page);
  if (before && after) {
    const d = gridDiff(before, after);
    out.mean = Math.round(d.mean * 100) / 100;
    out.frac = Math.round(d.frac * 10000) / 10000;
    out.colors = d.colors;
    if (beforeColors < 8) out.warnings.push(`3D 장면이 없는 화면 (앞 화면의 색 ${beforeColors}가지) — 견줌만 함`);
    else if (d.colors < 8) out.reasons.push(`되찾은 뒤 빈 화면 (색 ${d.colors}가지)`);
    if (frozen === 'static' && (d.mean > CTX_MEAN_MAX || d.frac > CTX_FRAC_MAX)) {
      out.warnings.push(`멈출 수 없는 장면이라 다른 화면 (평균 차 ${out.mean}, 다른 칸 ${(out.frac * 100).toFixed(1)}%)`);
    } else if (d.mean > CTX_MEAN_MAX || d.frac > CTX_FRAC_MAX) {
      out.reasons.push(`되찾은 화면이 앞 화면과 다름 (평균 차 ${out.mean} > ${CTX_MEAN_MAX} 또는 다른 칸 ${(out.frac * 100).toFixed(1)}% > ${CTX_FRAC_MAX * 100}%)`);
    }
  }
  if (frozen === 'step' || frozen === 'resync') await page.evaluate(() => window.__hk.step(30)).catch(() => {});
  await takeScreenshot(page, restoredFile, hideHud);
  const colors = await page.evaluate(() => { try { return window.__hk.shot.stats().colors; } catch { return null; } });
  if (beforeColors >= 8 && typeof colors === 'number' && colors < 8) out.reasons.push(`step(30) 뒤 빈 화면 (색 ${colors}가지)`);
  out.ok = out.reasons.length === 0;
  return out;
}

async function measurePerf(page) {
  return page.evaluate(async () => {
    const hk = window.__hk;
    try { hk.resume(); } catch { /* 경기 장면이 아님 */ }
    hk.perf.start();
    await new Promise((r) => { let n = 0; const f = () => { n += 1; if (n >= 300) r(); else requestAnimationFrame(f); }; requestAnimationFrame(f); });
    return hk.perf.stop();
  });
}

// ── 게임패드 · 탭 가림 시험 (--gamepad · --visibility) ─────────────────────────────

/** 페이지에 심는 Gamepad API 대역: standard 배치 17단추 · 4축. window.__pad 로 누르고 꽂고 뽑는다 */
function padStub() {
  const st = { buttons: new Array(17).fill(0), axes: [0, 0, 0, 0], connected: false };
  const pad = () => ({
    id: 'HK test pad (STANDARD GAMEPAD)', index: 0, connected: st.connected, mapping: 'standard', timestamp: performance.now(),
    axes: st.axes.slice(), buttons: st.buttons.map((v) => ({ pressed: v >= 0.5, touched: v > 0, value: v })), vibrationActuator: null,
  });
  const get = () => [st.connected ? pad() : null, null, null, null];
  try { Object.defineProperty(Navigator.prototype, 'getGamepads', { value: get, configurable: true, writable: true }); } catch { /* 아래 */ }
  try { Object.defineProperty(navigator, 'getGamepads', { value: get, configurable: true, writable: true }); } catch { /* 위 */ }
  const fire = (type) => { const ev = new Event(type); Object.defineProperty(ev, 'gamepad', { value: pad() }); window.dispatchEvent(ev); };
  window.__pad = {
    st,
    connect() { st.connected = true; fire('gamepadconnected'); },
    disconnect() { st.connected = false; st.buttons.fill(0); st.axes.fill(0); fire('gamepaddisconnected'); },
    set(i, v) { st.buttons[i] = v; },
    stick(x, y) { st.axes[0] = x; st.axes[1] = y; },
    clear() { st.buttons.fill(0); st.axes.fill(0); },
  };
}

/** document.hidden 을 흉내 내고 visibilitychange 를 쏜다 (헤드리스에서는 탭을 정말 가릴 수 없다) */
function visStub() {
  let hidden = false;
  try {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden });
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (hidden ? 'hidden' : 'visible') });
  } catch { /* 고칠 수 없는 브라우저 */ }
  window.__vis = (h) => { hidden = !!h; document.dispatchEvent(new Event('visibilitychange')); };
}

async function newTestPage(browser, opts, initScripts) {
  const context = await browser.newContext({ viewport: opts.size, deviceScaleFactor: 1, locale: 'ko-KR' });
  for (const fn of initScripts) await context.addInitScript(fn);
  const page = await context.newPage();
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + String(e && e.message ? e.message : e)));
  return { context, page, errors };
}

const uiState = (page) => page.evaluate(() => {
  const hk = window.__hk;
  const c = hk && hk.ctx;
  const ui = c && c.ui;
  const cur = ui && ui.cur;
  const m = hk && hk.match;
  return {
    scene: c && c.scenes ? c.scenes.current : null,
    screen: cur ? cur.name : null,
    focus: cur && typeof cur.focus === 'number' ? cur.focus : null,
    tick: m ? m.tick : null,
    phase: m ? m.phase : null,
    paused: c && c.loop ? !!c.loop.paused : null,
    device: c && c.input ? c.input.lastDevice : null,
    held: c && c.audio ? !!c.audio._held : null,
  };
}).catch(() => ({}));

async function padPress(page, idx, ms = 220) {
  await page.evaluate((i) => window.__pad.set(i, 1), idx);
  await page.waitForTimeout(ms);
  await page.evaluate((i) => window.__pad.set(i, 0), idx);
  await page.waitForTimeout(200);
}

/** 지금 화면의 고를 수 있는 칸 수 */
const uiItems = (page) => page.evaluate(() => {
  const cur = window.__hk && window.__hk.ctx.ui && window.__hk.ctx.ui.cur;
  return cur ? cur.items.filter((it) => !(it.disabled && !it.focusable)).length : 0;
}).catch(() => 0);

/** 십자(패드)만으로 고르기를 '다음' 판(.k2-act)까지 옮긴다. 시험이 하는 일은 어느 쪽을 누를지 고르는 것뿐 */
async function padSeek(page) {
  for (let k = 0; k < 14; k++) {
    const dir = await page.evaluate(() => {
      const cur = window.__hk && window.__hk.ctx.ui && window.__hk.ctx.ui.cur;
      if (!cur) return null;
      const target = cur.items.findIndex((it) => it.el.classList.contains('k2-act') && !it.disabled);
      if (target < 0 || target === cur.focus) return null;
      const at = cur.items[cur.focus];
      if (!at) return 13;
      const a = at.el.getBoundingClientRect();
      const b = cur.items[target].el.getBoundingClientRect();
      const dx = b.left + b.width / 2 - (a.left + a.width / 2);
      const dy = b.top + b.height / 2 - (a.top + a.height / 2);
      if (Math.abs(dy) > Math.min(a.height, b.height) / 2) return dy > 0 ? 13 : 12;
      return dx > 0 ? 15 : 14;
    }).catch(() => null);
    if (dir === null) return;
    await padPress(page, dir);
  }
}

/** 타이틀에서 패드만으로 빠른 대전을 열고 30초 동안 뛰고, 일시정지 메뉴를 열고 닫고, 뽑았다 꽂는다 */
async function gamepadTest(browser, base, opts) {
  const t0 = Date.now();
  const out = { name: 'gamepad', ok: false, ms: 0, reasons: [], warnings: [], notes: [], files: [] };
  const { context, page, errors } = await newTestPage(browser, opts, [padStub]);
  try {
    await page.goto(base + 'index.html?intro=0', { waitUntil: 'load', timeout: opts.timeout });      // intro=0: 시작 문 · 인트로 영상 없이 바로 타이틀
    await page.waitForFunction(() => document.documentElement.dataset.hk === 'ready' && window.__hk && window.__hk.ctx.ui && window.__hk.ctx.ui.cur, null, { timeout: opts.timeout });
    await page.evaluate(() => window.__pad.connect());
    await page.waitForTimeout(300);
    // 타이틀에서 A → 첫 메뉴. 고를 칸이 둘 이상인 첫 화면에서 아래 → 위 로 고르기가 움직였다 돌아오는지
    const trail = [];
    const note = (st) => { const n = st.screen || st.scene; if (!trail.length || trail[trail.length - 1] !== n) trail.push(n); };
    for (let i = 0; i < 4 && (await uiItems(page)) < 2; i++) { note(await uiState(page)); await padPress(page, 0); await page.waitForTimeout(400); }
    const s0 = await uiState(page);
    await padPress(page, 13);
    const s1 = await uiState(page);
    await padPress(page, 12);
    const s2 = await uiState(page);
    out.notes.push(`메뉴 ${s0.screen}: 고르기 ${s0.focus} → 아래 ${s1.focus} → 위 ${s2.focus}`);
    if (s1.focus === s0.focus) out.reasons.push('십자 아래로 메뉴 고르기가 움직이지 않음');
    if (s2.focus !== s0.focus) out.reasons.push('십자 위로 처음 고르기로 돌아오지 않음');
    if (s1.device !== 'pad') out.reasons.push(`마지막 장치가 pad 가 아님 (${s1.device})`);
    await page.screenshot({ path: path.join(opts.outDir, 'gamepad_menu.png') });
    out.files.push('gamepad_menu.png');
    // A 로 빠른 대전 → 팀 둘 → 경기장 → 경기 설정 → 경기. A 로 넘어가지 않는 화면(설정 줄에 고르기가 있는 화면)은
    // 십자로 '다음' 판(.k2-act)까지 옮겨 가서 A
    for (let i = 0; i < 24; i++) {
      const st = await uiState(page);
      if (st.scene === 'match' && st.tick !== null) break;
      note(st);
      await padPress(page, 0);
      await page.waitForTimeout(500);
      const st2 = await uiState(page);
      if (st2.scene === st.scene && st2.screen && st2.screen === st.screen && st2.focus === st.focus) {
        await padSeek(page);
        await padPress(page, 0);
        await page.waitForTimeout(500);
      }
    }
    await page.waitForFunction(() => window.__hk && window.__hk.match && window.__hk.ctx.scenes.current === 'match', null, { timeout: 60000 }).catch(() => {});
    const sm = await uiState(page);
    out.notes.push('흐름 ' + trail.concat(sm.scene || '?').join(' > '));
    if (sm.scene !== 'match' || sm.tick === null) { out.reasons.push('패드 A 로 경기까지 가지 못함 (' + trail.join(' > ') + ')'); return out; }
    await page.waitForFunction(() => window.__hk.match.phase !== 'intro', null, { timeout: 45000 }).catch(() => {});
    // 30초 동안: 공을 쫓고, 가지면 골대로, 단추를 번갈아 누른다 (in-page 50 ms 봇)
    await page.evaluate(() => {
      const rec = { samples: 0, agree: 0, moving: 0, states: {}, presses: {} };
      window.__padRec = rec;
      const pulse = {};
      const t0 = performance.now();
      const every = [[0, 1300], [2, 2100], [1, 3700], [3, 5300], [4, 4100]];
      window.__padBot = setInterval(() => {
        const hk = window.__hk; const m = hk && hk.match; const P = window.__pad;
        if (!m || !P || m.phase === 'end') return;
        const T = m.teams[0]; const me = m.players[T.ctrl]; if (!me) return;
        const now = performance.now() - t0;
        const own = m.ball.owner === T.ctrl;
        const tx = own ? T.dir * 22 : m.ball.x; const tz = own ? 0 : m.ball.z;
        let dx = tx - me.x; let dz = tz - me.z; const d = Math.hypot(dx, dz) || 1;
        dx /= d; dz /= d;
        P.stick(dx, dz);
        P.set(7, d > 6 ? 0.8 : 0);
        for (const [idx, ms] of every) {
          const k = Math.floor(now / ms);
          if (pulse[idx] !== k) { pulse[idx] = k; P.set(idx, 1); rec.presses[idx] = (rec.presses[idx] || 0) + 1; setTimeout(() => P.set(idx, 0), 160); }
        }
        if (now > 20000 && !rec.ult) { rec.ult = true; P.set(5, 1); setTimeout(() => P.set(5, 0), 160); }
        rec.samples += 1;
        rec.states[me.state] = (rec.states[me.state] || 0) + 1;
        const vx = me.x - me.px; const vz = me.z - me.pz; const sp = Math.hypot(vx, vz);
        if (sp > 0.02 && me.state === 'move') { rec.moving += 1; if ((vx * dx + vz * dz) / sp > 0.5) rec.agree += 1; }
      }, 50);
    });
    const tickA = (await uiState(page)).tick;
    await page.waitForTimeout(15000);
    await page.screenshot({ path: path.join(opts.outDir, 'gamepad_play.png') });
    out.files.push('gamepad_play.png');
    await page.waitForTimeout(15000);
    const rec = await page.evaluate(() => { clearInterval(window.__padBot); window.__pad.clear(); return window.__padRec; });
    await page.waitForTimeout(250);
    const sp = await uiState(page);
    out.notes.push(`30초: 틱 ${tickA} → ${sp.tick}, 표본 ${rec.samples}, 움직임 ${rec.moving} 중 스틱 방향 ${rec.agree}, 상태 ${JSON.stringify(rec.states)}`);
    if (!(sp.tick - tickA >= 300)) out.reasons.push(`30초 동안 경기가 거의 돌지 않음 (${sp.tick - tickA}틱)`);
    if (!(rec.moving > 20 && rec.agree / rec.moving > 0.6)) out.reasons.push(`조종 선수가 스틱 방향으로 움직이지 않음 (${rec.agree}/${rec.moving})`);
    const acted = Object.keys(rec.states).filter((k) => !['idle', 'move'].includes(k));
    if (!acted.length) out.reasons.push('단추를 눌러도 조종 선수가 아무 동작도 하지 않음');
    if (sp.device !== 'pad') out.reasons.push(`경기 중 마지막 장치가 pad 가 아님 (${sp.device})`);
    // Start → 일시정지 메뉴, 십자로 고르기, B 로 닫기
    await padPress(page, 9);
    await page.waitForTimeout(300);
    const p1 = await uiState(page);
    if (!p1.paused || p1.screen !== 'pause') out.reasons.push(`Start 로 일시정지 메뉴가 열리지 않음 (paused ${p1.paused}, 화면 ${p1.screen})`);
    await padPress(page, 13);
    const p2 = await uiState(page);
    if (p1.screen === 'pause' && p2.focus === p1.focus) out.reasons.push('일시정지 메뉴에서 십자 아래가 고르기를 옮기지 않음');
    await page.screenshot({ path: path.join(opts.outDir, 'gamepad_pause.png') });
    out.files.push('gamepad_pause.png');
    await padPress(page, 1);
    await page.waitForTimeout(400);
    const p3 = await uiState(page);
    if (p3.paused || p3.screen === 'pause') out.reasons.push(`B 로 일시정지 메뉴가 닫히지 않음 (paused ${p3.paused}, 화면 ${p3.screen})`);
    // 뽑기 → 일시정지 메뉴, 다시 꽂고 Start 로 이어 하기
    await page.waitForTimeout(500);
    await page.evaluate(() => window.__pad.disconnect());
    await page.waitForTimeout(400);
    const h1 = await uiState(page);
    if (!h1.paused) out.reasons.push('경기 중 패드를 뽑았는데 멈추지 않음');
    await page.evaluate(() => window.__pad.connect());
    await page.waitForTimeout(300);
    await padPress(page, 9);
    await page.waitForTimeout(500);
    const h2 = await uiState(page);
    if (h2.paused) out.reasons.push(`다시 꽂은 뒤 Start 로 이어 하지 못함 (화면 ${h2.screen})`);
    const tk = h2.tick;
    await page.waitForTimeout(1000);
    const h3 = await uiState(page);
    out.notes.push(`꽂고 뽑기: 뽑자 멈춤 ${h1.paused}, 다시 꽂고 Start 뒤 1초에 ${h3.tick - tk}틱`);
    if (!(h3.tick > tk)) out.reasons.push('다시 꽂은 뒤 경기가 돌지 않음');
  } catch (err) {
    out.reasons.push('시험 중 오류: ' + String(err && err.message ? err.message : err).split('\n')[0]);
  } finally {
    for (const e of errors) out.reasons.push('콘솔 오류: ' + e.slice(0, 200));
    out.errors = errors.length;
    out.ms = Date.now() - t0;
    out.ok = out.reasons.length === 0;
    await context.close();
  }
  return out;
}

/** 탭 가림: AI 경기는 가린 동안 멈추고(틱 · 소리) 돌아오면 이어 가며 시간이 튀지 않는다.
 *  사람 경기는 돌아오면 일시정지 메뉴. 가린 동안 누른 키 · 패드는 경기에 새지 않는다 */
async function visibilityTest(browser, base, opts) {
  const t0 = Date.now();
  const out = { name: 'visibility', ok: false, ms: 0, reasons: [], warnings: [], notes: [], files: [] };
  const { context, page, errors } = await newTestPage(browser, opts, [visStub, padStub]);
  const ready = () => page.waitForFunction(() => document.documentElement.dataset.hk === 'ready' && window.__hk && window.__hk.match && window.__hk.match.phase !== 'intro', null, { timeout: opts.timeout });
  try {
    // 1) AI 경기 (관전)
    await page.goto(base + 'index.html?scene=match&human=none&seed=5&intro=0&scheme=classic', { waitUntil: 'load', timeout: opts.timeout });
    await ready();
    await page.mouse.click(opts.size.width / 2, opts.size.height / 2);       // 사용자 동작 → 소리 열기 (17.5절)
    await page.waitForTimeout(1500);
    const a0 = await uiState(page);
    const ac0 = await page.evaluate(() => (window.__hk.ctx.audio && window.__hk.ctx.audio.ac ? window.__hk.ctx.audio.ac.state : 'none'));
    await page.evaluate(() => window.__vis(true));
    await page.waitForTimeout(300);
    const a1 = await uiState(page);
    await page.waitForTimeout(3000);
    const a2 = await uiState(page);
    const ac2 = await page.evaluate(() => (window.__hk.ctx.audio && window.__hk.ctx.audio.ac ? window.__hk.ctx.audio.ac.state : 'none'));
    const neutral = await page.evaluate(async () => {
      window.__pad.connect(); window.__pad.set(0, 1); window.__pad.stick(1, 0);
      window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyD', key: 'd' }));
      await new Promise((r) => setTimeout(r, 200));
      const c = window.__hk.ctx.input.sample('kb');
      return !c.a && !c.b && !c.c && !c.s && c.mx === 0 && c.mz === 0;
    });
    await page.evaluate(() => window.__vis(false));
    const a3 = await uiState(page);
    await page.waitForTimeout(250);
    const a4 = await uiState(page);
    await page.evaluate(() => { window.__pad.clear(); window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyD', key: 'd' })); window.__pad.disconnect(); });
    await page.waitForTimeout(1500);
    const a5 = await uiState(page);
    const ac5 = await page.evaluate(() => (window.__hk.ctx.audio && window.__hk.ctx.audio.ac ? window.__hk.ctx.audio.ac.state : 'none'));
    out.notes.push(`AI 경기: 틱 ${a0.tick} | 가림 +0.3초 ${a1.tick} (멈춤 ${a1.paused}, 소리 재움 ${a1.held}) | +3.3초 ${a2.tick} | 돌아옴 ${a3.tick} → +0.25초 ${a4.tick} → +1.75초 ${a5.tick}; 소리 ${ac0} → ${ac2} → ${ac5}`);
    if (!a1.paused) out.reasons.push('탭을 가렸는데 경기 루프가 멈추지 않음');
    if (!a1.held) out.reasons.push('탭을 가렸는데 소리를 재우지 않음 (audio.suspend)');
    if (a2.tick !== a1.tick) out.reasons.push(`가린 동안 틱이 흘렀음 (${a1.tick} → ${a2.tick})`);
    if (ac0 === 'running' && ac2 === 'running') out.reasons.push('가린 동안 AudioContext 가 돌고 있음');
    if (!neutral) out.reasons.push('가린 동안 키 · 패드 입력이 중립이 아님');
    if (a4.tick - a2.tick > 30) out.reasons.push(`돌아온 직후 시간이 튐 (0.25초에 ${a4.tick - a2.tick}틱)`);
    if (a3.paused && a4.paused) out.reasons.push('관전 경기가 돌아와도 이어 가지 않음');
    if (!(a5.tick > a4.tick + 20)) out.reasons.push(`돌아온 뒤 경기가 제 속도로 돌지 않음 (1.5초에 ${a5.tick - a4.tick}틱)`);
    if (a5.held) out.reasons.push('돌아왔는데 소리가 계속 재워져 있음');
    if (ac0 === 'running' && ac5 !== 'running') out.reasons.push(`돌아왔는데 AudioContext 가 ${ac5}`);
    // 2) 사람 경기: 돌아오면 일시정지 메뉴
    await page.goto(base + 'index.html?scene=match&human=0&seed=5&intro=0&scheme=classic', { waitUntil: 'load', timeout: opts.timeout });
    await ready();
    await page.waitForTimeout(1000);
    const b0 = await uiState(page);
    await page.evaluate(() => window.__vis(true));
    await page.waitForTimeout(1500);
    const b1 = await uiState(page);
    await page.evaluate(() => window.__vis(false));
    await page.waitForTimeout(600);
    const b2 = await uiState(page);
    await page.screenshot({ path: path.join(opts.outDir, 'visibility_pause.png') });
    out.files.push('visibility_pause.png');
    await page.keyboard.press('Escape');
    await page.waitForTimeout(800);
    const b3 = await uiState(page);
    out.notes.push(`사람 경기: 틱 ${b0.tick} | 가림 ${b1.tick} (멈춤 ${b1.paused}) | 돌아옴 ${b2.tick} 화면 ${b2.screen} | Esc 뒤 ${b3.tick} (멈춤 ${b3.paused})`);
    if (!b1.paused) out.reasons.push('사람 경기: 가렸는데 멈추지 않음');
    if (!(b2.paused && b2.screen === 'pause')) out.reasons.push(`사람 경기: 돌아오면 일시정지 메뉴여야 함 (멈춤 ${b2.paused}, 화면 ${b2.screen})`);
    if (b2.tick !== b1.tick) out.reasons.push('사람 경기: 일시정지 메뉴가 뜨기 전에 틱이 흘렀음');
    if (b3.paused) out.reasons.push('사람 경기: Esc 로 일시정지 메뉴를 닫지 못함');
  } catch (err) {
    out.reasons.push('시험 중 오류: ' + String(err && err.message ? err.message : err).split('\n')[0]);
  } finally {
    for (const e of errors) out.reasons.push('콘솔 오류: ' + e.slice(0, 200));
    out.errors = errors.length;
    out.ms = Date.now() - t0;
    out.ok = out.reasons.length === 0;
    await context.close();
  }
  return out;
}

/** 가로 폰 두 크기에서 터치 패드: 안전 영역(노치 47 px · 홈 막대 21 px 흉내) 안에 있는가, 단추끼리 · HUD 와 겹치지 않는가,
 *  손가락 셋(스틱 + A + S)이 함께 먹고 다섯째는 버려지는가, 다 떼면 중립인가 */
const TOUCH_SIZES = [{ width: 844, height: 390 }, { width: 932, height: 430 }];
const TOUCH_SAFE = { l: 47, r: 47, t: 0, b: 21 };

async function touchTest(browser, base, opts) {
  const t0 = Date.now();
  const out = { name: 'touch', ok: false, ms: 0, reasons: [], warnings: [], notes: [], files: [], errors: 0 };
  for (const size of TOUCH_SIZES) {
    const tag = `${size.width}x${size.height}`;
    const context = await browser.newContext({ viewport: size, deviceScaleFactor: 1, isMobile: true, hasTouch: true, locale: 'ko-KR' });
    const page = await context.newPage();
    const errors = [];
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('pageerror', (e) => errors.push('pageerror: ' + String(e && e.message ? e.message : e)));
    try {
      await page.goto(base + 'index.html?scene=match&human=0&device=touch&seed=4&intro=0&scheme=classic', { waitUntil: 'load', timeout: opts.timeout });
      await page.waitForFunction(() => document.documentElement.dataset.hk === 'ready' && window.__hk && window.__hk.match && window.__hk.match.phase !== 'intro', null, { timeout: opts.timeout });
      await page.evaluate((S) => {
        const r = document.documentElement.style;
        r.setProperty('--safe-l', S.l + 'px'); r.setProperty('--safe-r', S.r + 'px');
        r.setProperty('--safe-t', S.t + 'px'); r.setProperty('--safe-b', S.b + 'px');
        window.dispatchEvent(new Event('resize'));
      }, TOUCH_SAFE);
      await page.waitForTimeout(600);
      await page.evaluate(() => window.__hk.step(0));
      const info = await page.evaluate(() => {
        const tp = window.__hk.ctx.ui.touch;
        tp.rectsDirty = true;
        const i = tp.info();
        const boxes = [];
        for (const sel of ['.hud-card', '.hud-radar', '.hud-score', '.hud-panel', '.hud-pausebtn', '.hud-hint']) {
          for (const e of document.querySelectorAll('#hk-hud ' + sel)) {
            const r = e.getBoundingClientRect();
            if (r.width > 0 && r.height > 0 && getComputedStyle(e).display !== 'none' && getComputedStyle(e).visibility !== 'hidden' && Number(getComputedStyle(e).opacity) > 0.05) boxes.push({ sel, l: r.left, t: r.top, r: r.right, b: r.bottom });
          }
        }
        return { ...i, W: innerWidth, H: innerHeight, boxes };
      });
      if (!info.visible) { out.reasons.push(`${tag}: 터치 패드가 보이지 않음`); continue; }
      const S = TOUCH_SAFE;
      const live = Object.entries(info.buttons).filter(([, b]) => b.live && b.r > 0);
      for (const [k, b] of live) {
        if (b.x - b.r < S.l - 0.5 || b.x + b.r > info.W - S.r + 0.5 || b.y - b.r < S.t - 0.5 || b.y + b.r > info.H - S.b + 0.5) out.reasons.push(`${tag}: 단추 ${k} 가 안전 영역 밖 (${Math.round(b.x)},${Math.round(b.y)} r${Math.round(b.r)})`);
        if (b.r * 2 < 44) out.warnings.push(`${tag}: 단추 ${k} 지름 ${Math.round(b.r * 2)} px < 44`);
      }
      for (let i = 0; i < live.length; i++) for (let j = i + 1; j < live.length; j++) {
        const [ka, a] = live[i], [kb, b] = live[j];
        if (Math.hypot(a.x - b.x, a.y - b.y) < a.r + b.r - 1) out.reasons.push(`${tag}: 단추 ${ka} 와 ${kb} 가 겹침`);
      }
      const z = info.stick.zone;
      if (z && (z.left < S.l - 0.5 || z.bottom > info.H - S.b + 0.5)) out.reasons.push(`${tag}: 스틱 구역이 안전 영역 밖`);
      if (info.stick.x - info.stick.r < S.l - 0.5) out.reasons.push(`${tag}: 쉬는 스틱이 노치 쪽 안전 영역 밖`);
      for (const bx of info.boxes) {
        for (const [k, b] of live) {
          const cx = Math.max(bx.l, Math.min(b.x, bx.r)), cy = Math.max(bx.t, Math.min(b.y, bx.b));
          if (Math.hypot(cx - b.x, cy - b.y) < b.r - 2) out.reasons.push(`${tag}: 단추 ${k} 가 HUD ${bx.sel} 를 가림`);
        }
        const st = info.stick;
        const cx = Math.max(bx.l, Math.min(st.x, bx.r)), cy = Math.max(bx.t, Math.min(st.y, bx.b));
        if (Math.hypot(cx - st.x, cy - st.y) < st.r - 2) out.warnings.push(`${tag}: 쉬는 스틱이 HUD ${bx.sel} 와 겹침`);
      }
      await page.screenshot({ path: path.join(opts.outDir, `touch_${tag}.png`) });
      out.files.push(`touch_${tag}.png`);
      // 손가락 여럿: CDP 터치 사건 (Pointer Events 로 들어간다)
      const cdp = await context.newCDPSession(page);
      const sx = Math.max(S.l + 90, info.W * 0.2), sy = info.H * 0.62;
      const A = info.buttons.a, Sb = info.buttons.s, B = info.buttons.b, C = info.buttons.c;
      const pt = (id, x, y) => ({ x: Math.round(x), y: Math.round(y), id, radiusX: 8, radiusY: 8, force: 1 });
      const send = (type, points) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points });
      await page.evaluate(() => window.__hk.resume());
      await send('touchStart', [pt(1, sx, sy)]);
      await page.waitForTimeout(120);
      await send('touchMove', [pt(1, sx + 70, sy)]);
      await page.waitForTimeout(120);
      await send('touchStart', [pt(1, sx + 70, sy), pt(2, A.x, A.y)]);
      await page.waitForTimeout(60);
      await send('touchStart', [pt(1, sx + 70, sy), pt(2, A.x, A.y), pt(3, Sb.x, Sb.y)]);
      await page.waitForTimeout(200);
      const mid = await page.evaluate(() => window.__hk.ctx.ui.touch.info());
      await send('touchStart', [pt(1, sx + 70, sy), pt(2, A.x, A.y), pt(3, Sb.x, Sb.y), pt(4, B.x, B.y)]);
      await page.waitForTimeout(60);
      await send('touchStart', [pt(1, sx + 70, sy), pt(2, A.x, A.y), pt(3, Sb.x, Sb.y), pt(4, B.x, B.y), pt(5, C.x, C.y)]);
      await page.waitForTimeout(200);
      const five = await page.evaluate(() => window.__hk.ctx.ui.touch.info());
      await page.screenshot({ path: path.join(opts.outDir, `touch_${tag}_fingers.png`) });
      out.files.push(`touch_${tag}_fingers.png`);
      await send('touchEnd', []);
      await page.waitForTimeout(250);
      const end = await page.evaluate(() => window.__hk.ctx.ui.touch.info());
      // 디버그 덮개(16장: 세 손가락 두 번 두드림): 쥔 채 손가락을 더한 위의 누름으로는 켜지지 않고, 셋이 함께 두 번 닿으면 켜진다
      const dbgHeld = await page.evaluate(() => !!(window.__hk.overlay && window.__hk.overlay.visible));
      const tri = [pt(11, info.W * 0.35, info.H * 0.3), pt(12, info.W * 0.5, info.H * 0.3), pt(13, info.W * 0.65, info.H * 0.3)];
      // 느린 소프트웨어 렌더에서도 두 두드림이 0.45초 안에 들어가게 루프를 잠시 세우고 기다림 없이 보낸다
      await page.evaluate(() => window.__hk.loop.setPaused(true));
      // 넷을 기다리지 않고 한꺼번에 보낸다: 하나씩 기다리면 느린 기계에서 두 두드림 사이가 0.45초를 넘었다
      const triTwice = () => Promise.all([send('touchStart', tri), send('touchEnd', []), send('touchStart', tri), send('touchEnd', [])]);
      await triTwice();
      const dbgOn = await page.evaluate(() => !!(window.__hk.overlay && window.__hk.overlay.visible));
      await page.waitForTimeout(600);
      await triTwice();
      const dbgOff = await page.evaluate(() => !!(window.__hk.overlay && window.__hk.overlay.visible));
      await page.evaluate(() => window.__hk.loop.setPaused(false));
      out.notes.push(`${tag}: 단추 ${live.length}개, 셋 누름 ${JSON.stringify({ mx: +mid.state.mx.toFixed(2), a: mid.state.a, s: mid.state.s, n: mid.pointers })}, 다섯 손가락 ${five.pointers}개 받음 (c ${five.state.c}), 뗀 뒤 ${end.pointers}, 디버그 덮개 쥔 채 ${dbgHeld} / 세 손가락 두 번 ${dbgOn} / 다시 ${dbgOff}`);
      if (dbgHeld) out.reasons.push(`${tag}: 스틱 · 단추를 쥔 채 손가락을 더하자 디버그 덮개가 켜짐`);
      if (!dbgOn || dbgOff) out.reasons.push(`${tag}: 세 손가락 두 번 두드림으로 디버그 덮개가 켜지고 꺼지지 않음 (${dbgOn} / ${dbgOff})`);
      if (!(mid.state.mx > 0.4 && mid.state.a && mid.state.s && mid.pointers === 3)) out.reasons.push(`${tag}: 스틱 + A + S 를 함께 받지 못함 (${JSON.stringify(mid.state)})`);
      if (five.pointers > 4 || five.state.c) out.reasons.push(`${tag}: 다섯째 손가락을 버리지 않음`);
      if (end.pointers !== 0 || end.state.a || end.state.s || end.state.mx !== 0) out.reasons.push(`${tag}: 다 뗀 뒤에도 눌린 상태가 남음`);
    } catch (err) {
      out.reasons.push(`${tag}: 시험 중 오류: ` + String(err && err.message ? err.message : err).split('\n')[0]);
    } finally {
      for (const e of errors) out.reasons.push(`${tag}: 콘솔 오류: ` + e.slice(0, 200));
      out.errors += errors.length;
      await context.close();
    }
  }
  out.ms = Date.now() - t0;
  out.ok = out.reasons.length === 0;
  return out;
}

function playLine(t) {
  const head = `${t.ok ? 'PASS' : 'FAIL'}  ${t.name}  ${(t.ms / 1000).toFixed(1)}s  errors=${t.errors || 0}`;
  return t.ok ? head : head + '  ' + t.reasons.join(' | ');
}

async function shootOne(browser, base, job, opts, chromiumVersion) {
  const t0 = Date.now();
  const query = finalQuery(job.q);
  const mobile = job.mobile || opts.mobile;
  const size = job.size || (mobile ? MOBILE_SIZE : opts.size);
  const context = await browser.newContext({
    viewport: size,
    deviceScaleFactor: mobile ? 3 : opts.dpr,
    isMobile: !!mobile,
    hasTouch: !!mobile,
    locale: 'ko-KR',
    bypassCSP: false,
  });
  const page = await context.newPage();
  const consoleMsgs = [];
  const pageErrors = [];
  const network = [];
  page.on('console', (m) => consoleMsgs.push({ type: m.type(), text: m.text() }));
  page.on('pageerror', (e) => pageErrors.push(String(e && e.message ? e.message : e)));
  page.on('requestfailed', (r) => network.push({ url: r.url(), status: null, failure: (r.failure() && r.failure().errorText) || 'failed' }));
  page.on('response', (r) => network.push({ url: r.url(), status: r.status(), failure: null }));

  const file = path.join(opts.outDir, job.fileName + '.png');
  const shot = { name: job.fileName + '.png', query, file, ok: false, ms: 0, reasons: [], warnings: [], errors: [], console: consoleMsgs, network: [], info: null, timings: null, viewer: null, perf: null };
  let readyState = 'loading';
  let untilResult = null;
  const extra = [];
  try {
    await page.goto(base + 'index.html?' + query, { waitUntil: 'load', timeout: opts.timeout });
    await page.waitForFunction(() => document.documentElement.dataset.hk !== 'loading', null, { timeout: opts.timeout }).catch(() => {});
    readyState = await page.evaluate(() => document.documentElement.dataset.hk);
    if (readyState === 'ready') {
      await withTimeout(page.evaluate(() => window.__hk.ready), opts.timeout, '__hk.ready');
      const steps = job.steps ?? opts.steps;
      const until = job.until ?? opts.until;
      if (steps) await page.evaluate((n) => window.__hk.step(n), steps);
      if (until) untilResult = await page.evaluate('__hk.stepUntil((m, ev) => (' + until + '), ' + opts.maxTicks + ')');
      if (job.before) await page.evaluate(job.before);
      if (job.tab !== undefined) { const bad = await openTab(page, job.tab, !!mobile); if (bad) extra.push(bad); }
      await takeScreenshot(page, file, !isOn(paramValue(query, 'hud') ?? '1'));
      if (job.checkViewer || opts.checkViewer) shot.viewer = await page.evaluate(() => window.__hk.viewer.check());
      if (opts.contextLoss) shot.context = await contextLossCheck(page, path.join(opts.outDir, job.fileName + '_restored.png'), !isOn(paramValue(query, 'hud') ?? '1'));
      if (opts.perf) shot.perf = await measurePerf(page);
    }
  } catch (err) {
    extra.push('찍는 중 예외: ' + String(err && err.message ? err.message : err).split('\n')[0]);
  }
  const snap = await hkSnapshot(page);
  if (snap) {
    shot.errors = snap.errors;
    shot.warnings = snap.warnings;
    shot.info = snap.info;
    shot.timings = snap.timings;
  }
  const verdict = judge({
    query, base, readyState, console: consoleMsgs, pageErrors, network,
    hk: snap ? { errors: snap.errors, warnings: snap.warnings, stubs: snap.stubs, scene: snap.scene, assetsMode: snap.info && snap.info.assets ? snap.info.assets.mode : null, colors: snap.colors } : {},
    viewer: shot.viewer, untilResult, strictWarn: opts.strictWarn, noAssets: !!opts.noAssetsRun, context: shot.context,
  });
  shot.reasons = [...extra, ...verdict.reasons];
  shot.network = network.filter((n) => n.failure || (n.status !== null && n.status >= 400) || !n.url.startsWith(new URL(base).origin));
  shot.warningLines = verdict.warnings;
  shot.ok = shot.reasons.length === 0;
  shot.ms = Date.now() - t0;
  shot.chromium = chromiumVersion;
  if (!opts.keep) await context.close();
  return shot;
}

function shotLine(s) {
  const r = (s.info && s.info.renderer) || {};
  const head = `${s.ok ? 'PASS' : 'FAIL'}  ${s.name}  ${(s.ms / 1000).toFixed(1)}s`;
  if (!s.ok) return head + '  ' + s.reasons.join(' | ');
  const cx = s.context && s.context.mean !== null ? `  ctx=${s.context.mean}/${(s.context.frac * 100).toFixed(1)}%/${s.context.restoreMs}ms` : '';
  return `${head}  dc=${r.drawCalls ?? 0} tri=${fmtCount(r.triangles ?? 0)} warn=${s.warnings.length}${cx}`;
}

function uniqueNames(jobs, forced) {
  const used = new Map();
  for (const job of jobs) {
    const baseName = forced || job.name || fileNameFor(job.q);
    const n = (used.get(baseName) || 0) + 1;
    used.set(baseName, n);
    job.fileName = n === 1 ? baseName : baseName + '-' + n;
  }
  return jobs;
}

// ── 실행 ─────────────────────────────────────────────────────────────────────

async function main() {
  let opts;
  try { opts = parseArgs(process.argv.slice(2)); } catch (err) {
    process.stderr.write(String(err.message) + '\n' + HELP + '\n');
    return 2;
  }
  if (opts.help) { process.stdout.write(HELP + '\n'); return 0; }

  let playwright;
  try { playwright = createRequire(import.meta.url)('playwright'); } catch {
    process.stderr.write('shot: playwright 를 찾을 수 없음\n');
    return 2;
  }

  let jobs;
  try {
    jobs = opts.q.map((q) => ({ q }));
    if (opts.preset) jobs = jobs.concat(await presetJobs(opts.preset));
  } catch (err) {
    process.stderr.write('shot: ' + err.message + '\n');
    return 2;
  }
  uniqueNames(jobs, opts.name);
  const noAssets = opts.noAssets || opts.preset === 'zero';
  opts.noAssetsRun = noAssets && !opts.url;

  opts.outDir = path.resolve(ROOT, opts.out);
  fs.mkdirSync(opts.outDir, { recursive: true });

  let server = null;
  let base = opts.url;
  try {
    if (!base) {
      const { startServer } = await import('./serve.mjs');
      server = await startServer({ port: opts.port, assets: !noAssets, quiet: true });
      base = server.url;
    }
    if (!base.endsWith('/')) base += '/';
  } catch (err) {
    process.stderr.write('shot: 서버를 띄우지 못함: ' + err.message + '\n');
    return 2;
  }

  let browser;
  try {
    browser = await playwright.chromium.launch({ headless: !opts.headed, args: LAUNCH_ARGS });
  } catch (err) {
    process.stderr.write('shot: 브라우저를 띄우지 못함: ' + err.message + '\n');
    if (server) await server.close();
    return 2;
  }
  const chromium = browser.version();
  const report = { v: 1, started: new Date().toISOString(), base, chromium, shots: [] };

  for (const job of jobs) {
    const s = await shootOne(browser, base, job, opts, chromium);
    const { warningLines, chromium: _c, ...stored } = s;
    report.shots.push(stored);
    process.stdout.write(shotLine(s) + '\n');
    const lines = [...warningLines, ...s.warnings.map((w) => `[${w.tag}] ${w.msg}${w.count > 1 ? ' x' + w.count : ''}`)];
    for (const w of lines.slice(0, MAX_WARN_LINES)) process.stdout.write('      warn ' + w.slice(0, 220) + '\n');
    if (lines.length > MAX_WARN_LINES) process.stdout.write(`      warn … ${lines.length - MAX_WARN_LINES}줄 더 (report.json)\n`);
  }

  report.tests = [];
  if (opts.gamepad) report.tests.push(await gamepadTest(browser, base, opts));
  if (opts.visibility) report.tests.push(await visibilityTest(browser, base, opts));
  if (opts.touch) report.tests.push(await touchTest(browser, base, opts));
  for (const t of report.tests) {
    process.stdout.write(playLine(t) + '\n');
    for (const n of t.notes) process.stdout.write('      ' + n.slice(0, 260) + '\n');
  }

  fs.writeFileSync(path.join(opts.outDir, 'report.json'), JSON.stringify(report, null, 2));
  const pass = report.shots.filter((s) => s.ok).length + report.tests.filter((t) => t.ok).length;
  const fail = report.shots.length + report.tests.length - pass;
  process.stdout.write(`shots ${report.shots.length + report.tests.length} · pass ${pass} · fail ${fail}\n`);

  if (opts.keep) {
    process.stdout.write('shot: --keep — ' + base + ' 를 띄워 둔다 (Ctrl-C 로 끝)\n');
    await new Promise((r) => process.once('SIGINT', r));
  }
  await browser.close();
  if (server) await server.close();
  return fail ? 1 : 0;
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  main().then((code) => { process.exitCode = code; }, (err) => {
    process.stderr.write('shot: ' + (err && err.stack ? err.stack : String(err)) + '\n');
    process.exitCode = 2;
  });
}
