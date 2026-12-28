#!/usr/bin/env node
// tools/simtest/tips_proof.mjs — 화면의 말 증명 (POLISH_SPEC 5장 · 12.1 의 묶음 라).
//   node tools/simtest/tips_proof.mjs [names tiers golden save hints ring clock surge reason why] [--shots 폴더] [--root 나무] [--n .5] [--seed 7]
//   이름을 주지 않으면 모두. names · tiers · golden · save 는 node 만으로 몇 초, hints · ring · clock · surge · reason 은 진짜 브라우저로 한 가지에 20 ~ 60초, why 는 사람을 흉내 낸 봇의 경기 예순 판(10분 안팎).
// names   모든 안내 줄 · 고리의 글 · 단추 이름을 조작 방식 둘 × 장치 셋으로 지어 본다: 빈 이름과 남은 { } 가 없다
// tiers   지어낸 사건으로 새 알림의 규칙: 맨손 · 1대1 · 연속 선방 · 골라인 · 마지막 공격 · 등지고 받기 · 까닭의 간격과 자리
// golden  후반이 비겨 골든골로 가면 '경기 종료' 가 아니라 '골든골!' 과 '먼저 넣으면 승리', 그 골도 '골든골!'(우리의 자책골만 '자책골'), 진짜 끝에만 '경기 종료'. 지어낸 사건과 진짜 시뮬 둘 다
// save    설정 열넷이 저장되고 되읽힌다. 옛 저장(열둘이 없는 것)도 열린다. '처음 안내 다시 보기' 가 모두 비운다
// hints   첫 경기의 안내: 해내면 체크가 차고 끝난다 · 못 해낸 줄은 다음 경기에 먼저 · 네 번째 경기에는 없다 · 먼저 해낸 것은 뜨지 않는다 · 벌써 끝낸 사람에게는 새 줄 둘만 · 안내를 켠 경기와 끈 경기의 해시가 같다
// ring    맨손의 고리: 글이 정해지는 세 자리(알림의 표 · 터치로 바꾸는 곳 · 알림이 꺼졌을 때의 대신)와 단추 이름 '막기'. 하나라도 빠지면 떨어진다. 필살 세이브의 고리는 지금 글 그대로
// clock   마지막 공격 동안 시계가 0:00 으로 금색 맥박을 뛰고, 끝난 뒤 1초 안에 걷힌다
// surge   기세의 글: 뒤진 팀에만, 규칙의 표와 같은 수, 20틱에 켜지고 깜빡이지 않는다. 필살기가 없는 도전 모드의 팀에는 없다
// reason  까닭의 글이 정말 화면에 선다: 앞에 다른 칭찬이나 가운데 글자가 서 있어도 48틱 안에
// why     밀려나 빗나간 사람의 슛 가운데 까닭이 화면에 나온 몫 ≥ 90% (humanplay.mjs 의 --setup 으로 이 파일을 쓴다). 규칙이 까닭을 내지 않는 나무에서는 건너뛴다

import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const SELF = fileURLToPath(import.meta.url), ROOT = path.resolve(path.dirname(SELF), '../..');
const T = await import('../../src/ui/tiers.js');
const { BALANCE } = await import('../../src/data/index.js');

// ── humanplay.mjs 의 --setup 으로 쓰일 때: 경기의 설정과 셈 (why) ──
const TEAMS = ['kor', 'jpn', 'chn', 'fra', 'eng', 'ita', 'gre', 'egy'], SH = +(process.env.TIPS_SHARD || 0);
let games = 0, LM = null, R = null, st = null, ctrl = -1;
export function config(half, autoSwitch) {
  const i = games++, h = (i + SH) % 8, a = (h + 1 + (i * 3 + SH) % 7) % 8;
  return { home: TEAMS[h], away: TEAMS[a], pitch: 'grass', seed: 700001 + SH * 100003 + i * 1009, difficulty: 'normal', halfSeconds: half, humans: [{ team: 0, device: 'kb' }], options: { autoSwitch, cutin: 'full', intro: false, replay: 'goal', ...JSON.parse(process.env.TIPS_OPT || '{}') } };
}
export function watch(m, evs) {
  if (m !== LM) { LM = m; R = { off: 0, said: 0, why: {}, lost: [], flow: 0, keys: {}, wait: [], shot: null }; st = T.newNoticeState(0); ctrl = m.teams[0].ctrl; }
  for (let e of evs) {
    if (e.type === 'shot') R.shot = { by: e.by, mine: e.by === ctrl && m.players[e.by].team === 0 };
    const miss = e.type === 'nearMiss' || e.type === 'ballPost';
    if (miss && e.mine === undefined && e.why !== undefined) e = { ...e, mine: !!(R.shot && R.shot.mine && R.shot.by === e.by) };      // 사람이 찼는지를 적지 않는 나무: 찬 틱의 조종으로 정한다
    if (e.type === 'goal') { for (const w of R.wait) if (w.due > m.tick) { R.said--; R.lost.push([w.why, '골에 묻힘']); } R.wait.length = 0; }
    const N = T.noticeTier(e, m, st);
    if (N && N.key && N.tier <= 3) { const k = N.tier + ' ' + N.key; R.keys[k] = (R.keys[k] || 0) + 1; }
    if (!miss || !e.mine || !e.why || e.why === 'sprint') continue;
    const w = (R.why[e.why] ||= [0, 0]);
    R.off++; w[0]++;
    if (N && N.why) { R.said++; w[1]++; if (N.delay > 0) R.wait.push({ why: e.why, due: m.tick + N.delay }); } else R.lost.push([e.why, e.type]);
  }
  const H = T.holdNotice(m, st);
  if (H) R.keys['3 ' + H.key] = (R.keys['3 ' + H.key] || 0) + 1;
  ctrl = m.teams[0].ctrl; if (m.phase === 'play') R.flow++;
}
export const done = () => ({ off: R.off, said: R.said, why: R.why, lost: R.lost, flow: R.flow, keys: R.keys });
export function report(L) {
  const s = { off: 0, said: 0, why: {}, lost: [], flow: 0, keys: {} };
  for (const r of L) { s.off += r.off; s.said += r.said; s.lost.push(...r.lost); s.flow += r.flow; for (const k in r.keys) s.keys[k] = (s.keys[k] || 0) + r.keys[k]; for (const k in r.why) { const w = (s.why[k] ||= [0, 0]); w[0] += r.why[k][0]; w[1] += r.why[k][1]; } }
  console.log('@why ' + JSON.stringify(s));
}

// ── 여기부터 도구 ──
if (process.argv[1] && path.resolve(process.argv[1]) === SELF) await main();

async function main() {
const args = process.argv.slice(2);
const take = (k, d = '') => { const i = args.indexOf(k); return i < 0 ? d : args.splice(i, 2)[1]; };
const shots = take('--shots'), root = take('--root', ROOT), N = +take('--n', 1), SEED = +take('--seed', 7);
if (shots) fs.mkdirSync(shots, { recursive: true });
let pass = 0, fail = 0;
const ok = (good, text, more = '') => { good ? pass++ : fail++; console.log(`${good ? 'PASS' : 'FAIL'}  ${text}${good || more === '' ? '' : '  ' + (typeof more === 'string' ? more : JSON.stringify(more))}`); return good; };
const X = await import('../../src/ui/text.js'), { HudHelp } = await import('../../src/ui/hudhelp.js'), { CUE_HUD } = await import('../../src/ui/cuelook_hud.js');
await import('../../src/ui/notices.js');
const TIP = CUE_HUD.tips, NAMES = [...new Set([...TIP.order, ...TIP.games.flat(), ...TIP.late])];
const PARTS = {};

PARTS.names = () => {
  const bad = [], seen = new Set();
  let n = 0;
  for (const scheme of ['football', 'classic']) for (const device of ['kb', 'pad', 'touch']) {
    const me = { ctx: { input: { scheme, lastDevice: device } }, _device: () => { X.keyDevice(me.ctx); return device; }, _fb: () => scheme === 'football' };
    const look = (what, s) => { n++; seen.add(s); if (!s || /[{}]|undefined|\btip\.|\bhint\.|\bbanner\./.test(s) || /L를|^\s|\s\s|^(는|를|를|로|은|이|가) /.test(s) || /—/.test(s)) bad.push([scheme, device, what, s]); };
    for (const id of NAMES) look('tip.' + id, HudHelp.prototype._tipText.call(me, id));
    X.keyDevice(me.ctx);
    const key = (X.KEY_NAMES[device] || {}).S;
    for (const k of ['banner.prompt', 'banner.prompt.bare']) look(k, device === 'touch' ? X.t(k + '.touch') : X.t(k, { key }));
    if (!key) bad.push([scheme, device, 'S', key]);
    look('hint.gkBare', X.t('hint.gkBare'));
  }
  ok(NAMES.length === 12, '안내 줄은 열둘이다', NAMES);
  ok(bad.length === 0, `안내 줄 · 고리의 글 · 단추 이름 ${n}개 (방식 둘 × 장치 셋): 빈 이름 0`, bad);
  if (args.includes('--list')) for (const s of seen) console.log('      ' + s);
  const K = Object.keys(BALANCE.hud && BALANCE.hud.why || { over: 1, tap: 1, press: 1, far: 1, late: 1 });
  ok(K.every((k) => X.has ? X.has('banner.why.' + k) : X.t('banner.why.' + k) !== 'banner.why.' + k), '까닭 다섯의 글이 있다');
};

PARTS.tiers = () => {
  const mk = (over = {}) => ({ tick: 1000, simTick: 1000, phase: 'play', period: 1, score: [0, 0], events: [], clock: { ticks: 0, limit: 7200, last: -1 }, ball: { owner: -1, mode: 'free', x: 0, y: 0, z: 0, vx: 0, vz: 0 }, teams: [{ human: 0, ctrl: 3, dir: 1, colors: { primary: '#fff' } }, { human: -1, ctrl: -1, dir: -1, colors: { primary: '#000' } }], players: Array.from({ length: 10 }, (_, i) => ({ id: i, team: i < 5 ? 0 : 1, isGK: i % 5 === 0, ctrl: i === 3 ? 0 : -1, x: 0, y: 0, z: 0, state: 'move' })), spx: { live: [] }, prompt: null, cine: null, time: { hitStop: 0, scale: 1 }, cfg: { humans: [{ team: 0 }], options: {} }, ...over });
  const go = (st, m, ev, at = 0) => { m.tick += at; m.simTick = m.tick; m.events = [ev]; return T.noticeTier(ev, m, st); };
  let st = T.newNoticeState(0), m = mk(), n;
  n = go(st, m, { type: 'gkPrompt', stage: 'show', team: 0, gk: 0, kind: 'bare' }); ok(n && n.key === 'banner.prompt.bare' && n.tier === 2, '맨손의 고리: 글은 banner.prompt.bare, T2', n);
  n = go(st, m, { type: 'gkPrompt', stage: 'show', team: 0, gk: 0, kind: 'special' }, 200); ok(n && n.key === 'banner.prompt', '필살 세이브의 고리: 지금 글 그대로', n);
  st = T.newNoticeState(0); m = mk();
  n = go(st, m, { type: 'clock', kind: 'last', team: 0 }); ok(n && n.key === 'banner.last' && n.cls === 'S', '마지막 공격: 가운데, S', n);
  n = go(T.newNoticeState(0), mk(), { type: 'clock', kind: 'last', team: 1 }); ok(!n, '상대의 마지막 공격에는 글이 없다 (시계만)', n);
  // '버저비터!' 는 들어간 골의 이름이다: 슛이 나갈 때는 아무 말이 없고, 시간이 다 된 뒤의 골에만 붙는다 (전반 · 후반, 두 팀 모두. 자책골과 골든골은 아니다)
  for (const team of [0, 1]) for (const period of [1, 2]) { n = go(T.newNoticeState(0), mk({ period, clock: { ticks: 7200, limit: 7200, last: -1 } }), { type: 'clock', kind: 'buzzer', team }); ok(!n, `0:00 에 떠 있는 슛에는 글이 없다 (팀 ${team}, ${period}번째 반)`, n); }
  const goalAt = (over, ev = {}) => go(T.newNoticeState(0), mk({ score: [1, 0], ...over }), { type: 'goal', team: 0, scorer: 3, assist: -1, own: false, ...ev }), UP = { ticks: 7230, limit: 7200, last: -1 };
  n = [goalAt({ clock: UP }), goalAt({ period: 2, clock: UP }), goalAt({ score: [0, 1], period: 2, clock: UP }, { team: 1, scorer: 7 })]; ok(n.every((x) => x && x.key === 'banner.goal' && x.buzzer === true), '시간이 다 된 뒤의 골은 버저비터다', n);
  n = [goalAt({ clock: { ticks: 7100, limit: 7200, last: -1 } }), goalAt({ clock: UP }, { own: true }), goalAt({ period: 3, clock: { ticks: 0, limit: 0, last: -1 } })]; ok(n.every((x) => x && !x.buzzer), '시간이 남은 골, 자책골, 골든골은 버저비터가 아니다', n);
  n = go(T.newNoticeState(0), mk(), { type: 'lineClear', by: 2, team: 0, how: 'kick' }); ok(n && n.key === 'banner.lineClear' && n.cls === 'A' && n.tier === 3, '골라인에서 걷어냄 (내 팀): T3, A', n);
  n = go(T.newNoticeState(0), mk(), { type: 'lineClear', by: 7, team: 1, how: 'kick' }); ok(!n || n.side === 'theirs', '상대가 걷어낸 것은 내 칭찬이 아니다', n);
  st = T.newNoticeState(0); m = mk();
  const S = (o) => ({ type: 'save', gk: 0, by: 7, kind: 'catch', super: false, ...o });
  n = go(st, m, S({ lone: true })); ok(n && n.key === 'banner.lone', '1대1을 막음', n);
  st = T.newNoticeState(0); m = mk();
  go(st, m, S({ super: true, kind: 'parry' })); n = go(st, m, S({ twice: true }), 100); ok(n && n.key === 'banner.twice', "연속 선방: 바로 앞의 '슈퍼세이브!' 에 막히지 않는다", n);
  n = go(T.newNoticeState(0), mk(), S({ gk: 5, by: 3, lone: true })); ok(!n || n.key !== 'banner.lone', '상대 골키퍼의 선방에는 1대1 의 칭찬이 없다', n);
  n = go(T.newNoticeState(0), mk(), { type: 'beat', by: 3, victim: 7, real: false }); ok(!n, '밀고 지나간 것(real 거짓)은 제침이 아니다', n);
  // 상대의 색깔: 경기마다 한 번, 그 버릇이 드러난 사건에. 색깔이 없는 상대와 관전에는 없다
  const sty = (id, over) => mk({ cfg: { options: { foeStyle: id } }, ...over }), far = { type: 'shot', by: 7, team: 1, onTarget: false, speed: 20 };
  st = T.newNoticeState(0); m = sty('long'); m.players[7].x = 8; m.players[7].z = 0;
  n = go(st, m, far); ok(n && n.key === 'banner.style.long' && n.tier === 4 && n.ticks >= 120, '멀리서 차는 팀이 처음 멀리서 차면 한 번 말한다', n);
  n = go(st, m, far, 900); ok(!n || !/style/.test(n.key), '같은 경기에서 두 번 말하지 않는다', n);
  st = T.newNoticeState(0); m = sty('long'); m.players[7].x = -20; m.players[7].z = 0; n = go(st, m, far); ok(!n || !/style/.test(n.key), '가까이에서 찬 슛은 그 버릇이 아니다', n);
  n = go(T.newNoticeState(0), sty('press'), { type: 'steal', by: 7, from: 2, how: 'poke' }); ok(n && n.key === 'banner.style.press', "들이대는 팀에게 처음 빼앗기면 '공을 뺏겼다!' 대신 그 색깔을 말한다", n);
  n = go(T.newNoticeState(0), sty('trick'), { type: 'beat', by: 7, victim: 2, real: true }); ok(n && n.key === 'banner.style.trick', '재주를 부리는 팀이 제치면 말한다', n);
  n = go(T.newNoticeState(0), mk(), { type: 'steal', by: 7, from: 2, how: 'poke' }); ok(!n || !/style/.test(n.key), '색깔이 없는 상대에게는 없다', n);
  n = go(T.newNoticeState(-1), sty('press'), { type: 'steal', by: 7, from: 2, how: 'poke' }); ok(!n || !/style/.test(n.key), '관전에는 없다', n);
  // 까닭
  const post = (why, mine = true) => ({ type: 'ballPost', by: 3, x: 30, y: 1, z: 3, goal: 1, part: 'left', speed: 20, why, mine });
  const near = (why, mine = true) => ({ type: 'nearMiss', by: 3, part: 'wide', dist: .3, x: 30, y: 1, z: 4, why, mine });
  st = T.newNoticeState(0); m = mk();
  n = go(st, m, post('over')); ok(n && n.key === 'banner.post' && n.sub === 'banner.why.over', "골대: 큰 줄은 '골대!', 둘째 줄에 까닭", n);
  n = go(st, m, near('tap'), 20); ok(n && n.key === 'banner.why.tap' && n.cls === 'B', '살짝 빗나감: 까닭만, B. 20틱 앞의 칭찬에도 막히지 않는다', n);
  n = go(st, m, near('tap'), 200); ok(!n || !n.why, '같은 까닭은 480틱 안에 되풀이하지 않는다', n);
  n = go(st, m, near('tap'), 300); ok(n && n.why, '480틱이 지나면 다시 말한다', n);
  n = go(T.newNoticeState(0), mk(), near('far', false)); ok(!n || !n.why, '컴퓨터가 찬 슛에는 까닭을 붙이지 않는다', n);
  n = go(T.newNoticeState(0), mk(), near('')); ok(!n || !n.why, '밀려나지 않은 슛에는 까닭이 없다', n);
  // 등지고 받기
  st = T.newNoticeState(0); m = mk(); m.ball.owner = 3;
  go(st, m, { type: 'possession', player: 3, team: 0, how: 'trap' }); go(st, m, { type: 'trap', by: 3, press: true }, 0);
  const holds = []; for (let i = 0; i < 80; i++) { m.tick++; m.simTick++; m.events = []; const q = T.holdNotice(m, st); if (q) holds.push([i + 1, q.key]); }
  ok(holds.length === 1 && holds[0][0] >= 40 && holds[0][0] <= 42 && holds[0][1] === 'banner.hold', '등지고 받아 40틱을 지킴: 한 번', holds);
  st = T.newNoticeState(0); m = mk(); m.ball.owner = 3;
  go(st, m, { type: 'trap', by: 3, press: true }); go(st, m, { type: 'possession', player: 7, team: 1, how: 'steal' }, 20); m.ball.owner = 7;
  let lost = 0; for (let i = 0; i < 80; i++) { m.tick++; m.simTick++; m.events = []; if (T.holdNotice(m, st)) lost++; }
  ok(lost === 0, '40틱 앞에 빼앗기면 말하지 않는다');
  // 맨손으로 막음
  const C = (bare) => ({ type: 'clash', stage: 'result', gk: 0, shooter: 7, result: 'parry', bare });
  n = go(T.newNoticeState(0), mk(), C(true)); ok(n && n.key === 'banner.bare', "'맨손으로 막았다!' 는 bare 일 때", n);
  n = go(T.newNoticeState(0), mk(), C(undefined)); ok(!n || n.key !== 'banner.bare', '저절로 막힌 슛에는 말하지 않는다', n);
  // 고리의 끝 (플레이 심사 P1 · P2): 막은 골키퍼에게 '늦었다!' 고 하지 않는다. 먹힌 것이 정해진 때에만 왜인지 말한다
  const ring = (kind, grade, result, saveId) => {
    const st = T.newNoticeState(0), m = mk(), said = [];
    const put = (ev, at) => { const q = go(st, m, ev, at); if (q) said.push(q.key); };
    put({ type: 'gkPrompt', stage: 'show', team: 0, gk: 0, kind });
    if (grade) put({ type: 'gkPrompt', stage: 'press', team: 0, gk: 0, kind, grade }, 40); else if (kind !== 'normal') put({ type: 'gkPrompt', stage: 'expire', team: 0, gk: 0, kind, grade: null }, 45);
    if (kind === 'normal') { m.tick += 45; if (result === 'goal') m.phase = 'goal'; put(result === 'goal' ? { type: 'goal', team: 1, scorer: 7, special: null } : S({ kind: result, speed: 20 }), 0); if (!grade) put({ type: 'gkPrompt', stage: 'expire', team: 0, gk: 0, kind, grade: null }, 0); } else put({ type: 'clash', stage: 'result', gk: 0, shooter: 7, result, saveId }, 25);
    return said.slice(1).join(' ');
  };
  for (const r of ['catch', 'parry']) ok(!/late/.test(ring('normal', '', r)), `빠른 일반 슛의 고리를 누르지 않았는데 골키퍼가 막음 (${r}): '늦었다!' 가 없다`, ring('normal', '', r));
  for (const k of ['special', 'bare']) { ok(ring(k, '', 'goal') === 'banner.late', `${k} 고리를 누르지 않고 먹힘: 판정에서 '늦었다!' 한 번`, ring(k, '', 'goal')); ok(!/late/.test(ring(k, '', 'parry')), `${k} 고리를 누르지 않았는데 막힘: '늦었다!' 가 없다`, ring(k, '', 'parry')); }
  for (const g of ['perfect', 'good', 'ok']) { ok(ring('bare', g, 'parry') === 'banner.bare', `맨손의 고리를 맞춰 누르고 막음 (${g}): 언제나 '맨손으로 막았다!'`, ring('bare', g, 'parry')); ok(ring('bare', g, 'goal') === 'banner.bare.goal', `맨손의 고리를 맞춰 눌렀는데 먹힘 (${g}): 까닭을 말한다`, ring('bare', g, 'goal')); }
  ok(ring('bare', 'miss', 'goal') === '' && ring('bare', 'miss', 'parry') !== 'banner.bare', '너무 빨리 누른 맨손의 고리: 누를 때 이미 말했다', ring('bare', 'miss', 'goal'));
};

PARTS.golden = async () => {
  const mk = (o = {}) => ({ tick: 9000, simTick: 9000, phase: 'kickoff', period: 3, score: [1, 1], events: [], golden: { judged: false }, clock: { ticks: 0, limit: 0, last: -1 }, cfg: { options: { golden: true } }, teams: [{ human: 0 }, { human: -1 }], players: Array.from({ length: 10 }, (_, id) => ({ id, team: id < 5 ? 0 : 1 })), ...o });
  const say = (m, ...evs) => { const st = T.newNoticeState(0); return evs.map((ev) => T.noticeTier(ev, m, st)); };
  let [a, b] = say(mk(), { type: 'whistle', kind: 'full' }, { type: 'golden', stage: 0 });
  ok(!a && b && b.key === 'banner.golden.0' && b.tier === 1 && b.sub === 'banner.golden' && X.t(b.sub) !== b.sub, "비긴 채 끝난 컵의 후반: '경기 종료' 없이 '골든골!' 과 '먼저 넣으면 승리'", [a, b]);
  ok(!T.commentaryPick({ type: 'whistle', kind: 'full' }, mk(), T.newNoticeState(0)), '해설도 끝났다고 하지 않는다');
  for (const [what, o] of [['판정으로 끝남', { phase: 'fulltime', golden: { judged: true, winner: 0 } }], ['비긴 리그 경기', { phase: 'fulltime', period: 2, cfg: { options: { golden: false } } }], ['이긴 컵 경기', { phase: 'fulltime', period: 2, score: [2, 1] }]]) { [a] = say(mk(o), { type: 'whistle', kind: 'full' }); ok(a && a.key === 'banner.full', `진짜 끝에는 '경기 종료' (${what})`, a); }
  const goal = (team, own, o) => say(mk({ phase: 'goal', score: team ? [1, 2] : [2, 1], ...o }), { type: 'goal', team, scorer: own === (team === 0) ? 7 : 3, own })[0].key;
  ok(goal(0, false) === 'banner.golden.0' && goal(1, false) === 'banner.golden.0' && goal(0, true) === 'banner.golden.0', '골든골을 넣음 · 내줌 · 상대의 자책골로 이김: 모두 큰 글자가 골든골이다');
  ok(goal(1, true) === 'banner.ownGoal' && goal(0, false, { period: 2 }) === 'banner.goal' && goal(0, true, { period: 2 }) === 'banner.ownGoal', '우리의 자책골은 자책골, 골든골이 아닌 골은 그대로');
  const { loadData } = await import('../../src/data/index.js'), { createMatch, step } = await import('../../src/sim/index.js');
  if (loadData) await loadData();
  for (let i = 0; i < 3; i++) {                                       // 진짜 시뮬: 끝나기 조금 앞에 비기게 하고 골든골까지 다 뛴다
    const m = createMatch({ home: TEAMS[i], away: TEAMS[i + 3], seed: SEED + i, headless: true, halfSeconds: 20, humans: [], options: { intro: false, golden: true } }), st = T.newNoticeState(0), said = [];
    for (let k = 0; k < 40000 && m.phase !== 'ended'; k++) {
      if (m.period === 2 && m.clock.limit - m.clock.ticks < 60) m.score[0] = m.score[1] = 1;
      step(m, []);
      for (const ev of m.events) { const n = T.noticeTier(ev, m, st); if (n && n.tier === 1 && m.period === 3) said.push(n.key.slice(7) + (ev.own ? '*' : '')); }
    }
    ok(/^golden\.0 (golden\.0\*? |ownGoal\* )?full$/.test(said.join(' ')) && (said.length === 3 || m.golden.judged), `진짜 경기 ${i + 1}: 큰 글자는 차례로 ${said.join(', ')}`, { said, judged: m.golden.judged });
  }
};

PARTS.save = async () => {
  const V = await import('../../src/core/save.js');
  const mem = () => { const M = new Map(); return { getItem: (k) => (M.has(k) ? M.get(k) : null), setItem: (k, v) => M.set(k, String(v)), removeItem: (k) => M.delete(k), M }; };
  const D = V.defaultSettings().tips;
  ok(NAMES.every((id) => D[id] === false) && D.games === 0 && D.intro === false && D.gauge === false, '처음 값: 열둘과 intro · gauge 는 거짓, games 는 0', D);
  const S = mem(), a = V.createSave({ storage: S });
  for (const id of NAMES) a.setSetting('tips.' + id, true);
  a.setSetting('tips.games', 2);
  const b = V.createSave({ storage: S }).settings.tips;
  ok(NAMES.every((id) => b[id] === true) && b.games === 2, '다시 열어도 남는다 (기본값과 규칙 둘 다에 있다)', b);
  ok(a.setSetting('tips.games', 1.5) === false && a.setSetting('tips.games', 9) && a.settings.tips.games === 3 && a.setSetting('tips.curl', 'x') === false, '틀린 값은 버리고 수는 0 ~ 3 으로', a.settings.tips);
  const old = mem(); old.setItem('herokick.settings', JSON.stringify({ v: 1, tips: { intro: true, gauge: true, view: true } }));
  const c = V.createSave({ storage: old }).settings.tips;
  ok(c.intro === true && c.view === true && c.games === 0 && c.curl === false, '지난 시험판의 설정(안내를 끝냄)도 열리고 새 칸은 처음 값이다', c);
  const src = fs.readFileSync(path.join(ROOT, 'src/ui/screens/help.js'), 'utf8');
  ok(/Object\.entries\(ctx\.save\.settings\.tips\)/.test(src) && /'games' \? 0 : false/.test(src), "'처음 안내 다시 보기' 는 tips 의 칸을 모두 비운다");
};

// ── 브라우저 ──
let browser = null, srv = null;
async function page(q, { w = 1000, h = 609, touch = true } = {}) {
  if (!browser) {
    const { startServer } = await import('../serve.mjs'), { chromium } = createRequire(import.meta.url)('playwright');
    srv = await startServer({ port: 0, quiet: true });
    browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--mute-audio', '--autoplay-policy=no-user-gesture-required'] });
  }
  const c = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: touch, isMobile: touch }), p = await c.newPage(), errs = [];
  p.on('pageerror', (e) => errs.push(String(e).slice(0, 200)));
  await p.goto(srv.url + '?auto=match&human=0&home=kor&away=fra&seed=3&quality=low&freeze=1&mute=1&half=120&' + q, { waitUntil: 'commit' });
  await p.waitForFunction(() => document.documentElement.dataset.hk === 'ready' && window.__hk && !!__hk.match, null, { timeout: 180000 });
  await p.evaluate(BENCH);
  return { p, errs, shot: async (n) => { if (shots) await p.screenshot({ path: path.join(shots, n + '.png') }); }, close: () => c.close() };
}
/** 페이지 안의 작은 대: 진짜 규칙과 진짜 HUD 를 3D 없이 틱마다 돌린다 (그림은 그리지 않는다) */
const BENCH = `(async () => {
  const S = await import('/src/sim/index.js'), { t } = await import('/src/ui/text.js'), { defaultBindings: DB } = await import('/src/core/input.js'), ctx = __hk.ctx, hud = ctx.ui.hud, SS = ctx.settings.tips;
  const params = ctx.params;
  const real = hud.sync.bind(hud);
  hud.sync = (m, ...r) => { if (!B.m || m === B.m) real(m, ...r); };      // 얼려 둔 뒤의 장면도 그림마다 HUD 를 부른다: 대가 도는 동안에는 대의 경기만 그린다
  const B = window.B = {
    S, t, ctx, hud, m: null, events: 0,
    tips(o) { for (const k in SS) SS[k] = k === 'games' ? 0 : false; Object.assign(SS, o || {}); },
    as(device, scheme) { const base = B.input || (B.input = ctx.input); ctx.input = Object.create(base, { lastDevice: { value: device, configurable: true }, scheme: { value: scheme, configurable: true }, bindings: { value: DB(scheme), configurable: true } }); if (ctx.ui.touch) { B.tv = B.tv === undefined ? ctx.ui.touch.visible : B.tv; } },
    begin(seed, o = {}) {
      ctx.params = { ...params, auto: null, tips: o.tips === undefined ? null : o.tips };
      B.m = S.createMatch({ home: 'kor', away: 'fra', pitch: 'grass', seed, difficulty: 'easy', halfSeconds: 120, humans: [{ team: 0, device: 'touch' }], options: { autoSwitch: 'always', cutin: 'off', intro: false, replay: 'off' } });
      try { ctx.match = B.m; } catch { /* 읽기만 되는 ctx: 터치 단추의 이름은 못 본다 */ }
      B.log = []; B.over = 0; B.last = ''; B.checks = 0; B.two = 0;
      if (o.hud !== false) { hud.begin(B.m); }
      B.hudOn = o.hud !== false;
      return B.m;
    },
    ev(e) { const m = B.m; hud.onEvent(e, m); },
    step(input) {
      const m = B.m, i = S.neutralInput(); Object.assign(i, input || {}); i.team = 0;
      S.step(m, [i]);
      if (B.after) B.after(m);
      if (!B.hudOn) return;
      for (const e of m.events) hud.onEvent(e, m);
      hud.sync(m, 1, { rawDt: 1 / 60 });
      const h = hud.help, T = h.tips, on = !h.tipEl.classList.contains('hud-hidden');
      const own = m.ball.owner < 0 ? 'loose' : m.ball.owner < 5 ? 'us' : 'them';
      if (T.now !== B.last) { B.last = T.now; B.pick = own; }              // 줄을 꺼낸 틱에 누구의 공인가. 다른 알림이 서 있으면 보이는 것은 그 뒤다
      if (on && (!B.log.length || B.log[B.log.length - 1].id !== T.now)) B.log.push({ id: T.now, text: h.tipText.textContent, at: m.tick, own, pick: B.pick, done: 0, off: 0, vis: 0 });
      const L = B.log[B.log.length - 1];
      if (L && L.id === T.now && T.check > 0 && !L.done) L.done = m.tick;
      if (on && L && L.id === T.now && T.check > 0) L.vis++;
      if (L && !L.off && T.now !== L.id) L.off = m.tick;
      if (on) { const n = h.noticeCount(m); if (n > 1) B.two++; }
    },
  };
})()`;

PARTS.hints = async () => {
  const s = await page('device=touch'), { p } = s;
  // 첫 경기: 움직이기 · 패스 · 태클은 해내고 슛은 흘려보낸다. 헤딩은 뜨기 앞에(이 경기의 줄도 아닌데) 해낸다
  const one = await p.evaluate(async () => {
    B.tips(); const m = B.begin(3); let sent = {}, seen = 0;
    const me = () => B.hud.help.tips.me;
    for (let i = 0; i < 7000 && !(B.hud.help.tips.done && i > 200); i++) {
      const L = B.log[B.log.length - 1], now = L && !L.off && !L.done ? L.id : '', age = L ? m.tick - L.at : 0;
      const mv = now === 'move' && age > 40;
      B.step(mv ? { mx: 1 } : null);
      if (i === 200) B.ev({ type: 'shot', by: me(), team: 0, kind: 'volley', grade: 'good', band: null, x: 0, y: 1, z: 0 });
      if (now && age > 50 && !sent[now]) {
        if (now === 'pass') { sent.pass = 1; const by = me(); B.ev({ type: 'pass', by, to: 2, kind: 'ground' }); B.ev({ type: 'passDone', by, to: 2, kind: 'ground', long: false, oneTouch: false }); }
        if (now === 'tackle') { sent.tackle = 1; B.ev({ type: 'steal', by: me(), from: 7, how: 'slide', x: 0, y: 0, z: 0 }); }
      }
    }
    return { log: B.log, set: { ...B.ctx.settings.tips }, over: B.two, tick: m.tick };
  });
  const ids = (r) => r.log.map((x) => x.id), row = (r, id) => r.log.find((x) => x.id === id);
  ok(JSON.stringify([...ids(one)].sort()) === JSON.stringify(['move', 'pass', 'shoot', 'tackle']), `첫 경기: 넷 (${ids(one).join(' · ')})`, one.log);
  ok(['move', 'pass', 'tackle'].every((id) => { const L = row(one, id); return L && L.done > 0 && L.vis >= 22 && L.vis <= 26 && L.off - L.done <= 24 + TIP.hold; }), '해내면 체크가 24틱 서고 끝난다 (연출이 가리면 그만큼 기다린다)', one.log);
  { const L = row(one, 'shoot'); ok(L && !L.done && L.off - L.at >= 236, '해내지 못하면 240틱에 사라진다', L); }
  ok(one.set.move && one.set.pass && one.set.tackle && one.set.header && !one.set.shoot && one.set.games === 1 && !one.set.intro, '적힌 것: 해낸 셋과 먼저 해낸 헤딩. 슛은 아직, 경기 1', one.set);
  // 꺼내는 것은 그 팀이 공을 가진 틱이다. 다른 알림에 비켜서느라 늦게 보이면 그사이 공이 떠 있을 수 있다(hudhelp 의 _tipFits: 빈 공이면 그대로 둔다). 다른 팀의 공일 때 보이면 안 된다
  { const K = row(one, 'tackle') || {}; ok(one.log.every((L) => !({ pass: 1, shoot: 1 })[L.id] || (L.pick === 'us' && L.own === 'us')) && K.pick === 'them' && K.own !== 'us', '공격의 줄은 우리 공일 때, 수비의 줄은 상대 공일 때', one.log); }
  // 둘째 경기: 못 해낸 슛이 먼저, 헤딩은 나오지 않는다. 달리기는 진짜 달려서
  const two = await p.evaluate(async () => {
    const m = B.begin(4); let sent = {}, hit = 0;
    const me = () => B.hud.help.tips.me;
    for (let i = 0; i < 7000 && !(B.hud.help.tips.done && i > 200); i++) {
      const L = B.log[B.log.length - 1], now = L && !L.off && !L.done ? L.id : '', age = L ? m.tick - L.at : 0;
      const run = now === 'sprint' && age > 40, sw = now === 'switch' && age > 40 && age % 30 < 3;
      B.step(run ? { mx: Math.floor(age / 90) % 2 ? -1 : 1, mz: .4, sprint: true } : sw ? { switch: true } : null);
      if (now === 'shoot' && age > 50 && !sent.shoot) { sent.shoot = 1; B.ev({ type: 'shot', by: me(), team: 0, kind: 'normal', band: 'perfect', grade: 'perfect', x: 0, y: 1, z: 0 }); }
    }
    return { log: B.log, set: { ...B.ctx.settings.tips }, over: B.two };
  });
  ok(ids(two)[0] === 'shoot' || (two.log[0] && two.log.findIndex((x) => x.id === 'shoot') < 2), '둘째 경기: 못 해낸 슛이 다시 나온다', two.log);
  ok(!ids(two).includes('header') && !ids(two).includes('move'), '먼저 해낸 헤딩은 뜨지 않는다', ids(two));
  ok(['shoot', 'sprint', 'switch'].every((id) => row(two, id) && row(two, id).done > 0) && two.set.sprint && two.set.switch, '달리기(진짜 60틱)와 전환(진짜 단추)도 해내면 끝난다', two.log);
  ok(two.set.games === 2 && !two.set.cross && two.log.length === 4, '넷까지, 경기 2', [two.log.length, two.set]);
  // 셋째 경기: 크로스가 먼저, 감아차기는 해내고 나머지는 흘려보낸다. 넷째 경기에는 없다
  const three = await p.evaluate(async () => {
    const m = B.begin(5); let sent = {};
    for (let i = 0; i < 7100 && !(B.hud.help.tips.done && i > 200); i++) {
      const L = B.log[B.log.length - 1], now = L && !L.off && !L.done ? L.id : '', age = L ? m.tick - L.at : 0;
      B.step(null);
      if (now === 'curl' && age > 50 && !sent.curl) { sent.curl = 1; B.ev({ type: 'curve', by: B.hud.help.tips.me, side: 1, top: 0 }); }
    }
    const before = { ...B.ctx.settings.tips };
    B.ev({ type: 'matchEnd', winner: 0, score: [1, 0] });
    const three = { log: B.log, before, set: { ...B.ctx.settings.tips } };
    B.begin(6); for (let i = 0; i < 2500; i++) B.step(null);
    return { ...three, four: B.log, fourOn: B.hud.help.tips.on };
  });
  ok(ids(three)[0] === 'cross' || ids(three).includes('cross'), '셋째 경기: 넘어온 크로스가 나온다', three.log);
  ok(three.log.length <= 4 && row(three, 'curl') && row(three, 'curl').done > 0 && three.before.games === 3 && !three.before.intro && three.set.intro, '셋째 경기가 끝나면 전부 끝남(intro)', [three.log, three.set]);
  ok(three.four.length === 0 && three.fourOn === false, '네 번째 경기에는 묻지 않는다', three.four);
  // 벌써 끝낸 사람
  const vet = await p.evaluate(async () => {
    const out = [];
    B.tips({ intro: true, gauge: true, view: true });
    for (let g = 0; g < 4; g++) { B.begin(10 + g); for (let i = 0; i < 4500 && !(B.hud.help.tips.done && i > 200); i++) B.step(null); out.push(B.log.map((x) => x.id)); }
    return { out, set: { ...B.ctx.settings.tips } };
  });
  ok(JSON.stringify(vet.out) === '[["curl"],["through"],[],[]]', '벌써 끝낸 사람: 첫 두 경기에 새 줄 하나씩, 그 뒤로는 없다', vet);
  // 도전 모드의 필살기 없는 팀 · 카메라를 바꿔 본 사람
  const three2 = await p.evaluate(async () => {
    B.tips({ move: true, pass: true, shoot: true, tackle: true, sprint: true, switch: true, cross: true, header: true, games: 2 });
    B.begin(20); const a = B.hud.help.tips.left.slice();
    B.tips({ move: true, pass: true, shoot: true, tackle: true, sprint: true, switch: true, cross: true, header: true, games: 0 });
    B.begin(20); const b = B.hud.help.tips.left.slice();
    return { a, b };
  });
  ok(JSON.stringify(three2.a) === '["curl","through","special","view"]' && JSON.stringify(three2.b) === JSON.stringify(three2.a), '앞 경기의 줄을 모두 해낸 사람은 곧바로 셋째 경기의 줄로', three2);
  // 해시: 안내를 켠 경기 = 끈 경기 = HUD 없는 경기
  const hash = await p.evaluate(async () => {
    const out = [];
    for (const o of [{ tips: true }, { tips: false }, { tips: null }, { hud: false }]) {
      B.tips(); const m = B.begin(77, o);
      for (let i = 0; i < 2400; i++) { const k = i % 97; B.step({ mx: Math.cos(i / 50), mz: Math.sin(i / 70), a: k < 4, b: k > 40 && k < 60, sprint: i % 200 > 120, switch: i % 151 === 0 }); }
      out.push(B.S.hashMatch(m));
    }
    return out;
  });
  ok(new Set(hash.map(String)).size === 1, `해시: 안내를 켠 경기와 끈 경기가 같다 (${hash[0]})`, hash);
  ok(one.over + two.over === 0, '안내가 서 있는 동안 다른 알림은 하나까지 (한 화면에 글 둘)', [one.over, two.over]);
  ok(s.errs.length === 0, '예외 0', s.errs);
  await s.close();
};

PARTS.ring = async () => {
  for (const [dev, touch] of [['touch', true], ['kb', false]]) {
    const s = await page('device=' + dev + '&tips=0', { touch, w: touch ? 1000 : 1280, h: touch ? 609 : 720 });
    const r = await s.p.evaluate(async (dev) => {
      const out = {}, H = B.hud;
      for (const [scheme, device] of dev === 'touch' ? [['football', 'touch']] : [['football', 'kb'], ['classic', 'kb'], ['football', 'pad'], ['classic', 'pad']]) for (const kind of ['bare', 'special']) {
        B.as(device, scheme);
        const m = B.begin(3, { tips: false }), o = out[scheme + ' ' + device + ' ' + kind] = {};
        for (let i = 0; i < 90; i++) B.step(null);
        const pr = { team: 0, gk: 0, kind, by: 7, shotId: null, start: m.simTick, ideal: m.simTick + 50, pressed: -1, grade: null, slow: false, lock: false };
        const show = { type: 'gkPrompt', stage: 'show', team: 0, gk: 0, kind, by: 7, ideal: pr.ideal, grade: null };
        m.prompt = pr; B.ev(show);
        B.after = () => { m.phase = 'play'; m.prompt = pr; m.teams[0].hint.s = 'gkSave'; if (kind === 'special') H.help.capsUntil = m.tick + 9; };                  // 규칙(rules.js updateHints)이 고리가 선 동안 적는 그 이름
        for (let i = 0; i < 3; i++) B.step(null);
        B.after = null;
        o.said = H.bannerText.textContent; o.on = H.banners.life > 0;
        o.hint = m.teams[0].hint.s;
        const tp = B.ctx.ui.touch, b = tp && tp.btn && tp.btn.s, slot = H.help.slots && H.help.slots.s;
        const lab = document.querySelector('.hud-hints');
        o.button = device === 'touch' ? (b && b.el ? b.el.textContent.replace(/\\s+/g, ' ').trim() : null) : (lab ? lab.innerText.replace(/\\s+/g, ' ') : null);
        const keep = H.notices; H.notices = null; B.ev({ ...show }); o.spare = H.bannerText.textContent; H.notices = keep;      // 알림이 없을 때의 대신
        m.prompt = null;
      }
      return out;
    }, dev);
    for (const [k, o] of Object.entries(r)) {
      const bare = k.endsWith('bare'), want = bare ? /맨손으로 막아라!$/ : k.includes('touch') ? /^필살기로 막아라!$/ : /^\S+ 막아라!$/, named = k.includes('touch') || /^\S+ .*막아라!$/.test(o.said);
      ok(want.test(o.said) && named && o.spare === o.said, `${k}: 고리의 글 '${o.said}' (알림이 꺼진 때의 대신도 같다)`, o);
      ok(bare ? /막기/.test(o.button || '') && !/필살\s*세이브/.test(o.button || '') : /필살\s*세이브/.test(o.button || ''), `${k}: 필살기 단추의 이름 '${bare ? '막기' : '필살 세이브'}'`, o);
    }
    ok(s.errs.length === 0, `${dev}: 예외 0`, s.errs);
    await s.close();
  }
};

PARTS.clock = async () => {
  const s = await page('device=touch&tips=0');
  const r = await s.p.evaluate(async () => {
    const m = B.begin(3, { tips: false }), H = B.hud, C = H.clockEl, see = () => ({ text: C.textContent, late: C.classList.contains('nt-late'), pulse: C.classList.contains('nt-pulse'), hot: C.classList.contains('hud-hot'), color: getComputedStyle(C).color });
    for (let i = 0; i < 90; i++) B.step(null);
    m.phase = 'play'; m.clock.ticks = m.clock.limit - 60; H.sync(m, 1, { rawDt: 1 / 60 }); const ten = see();
    m.clock.ticks = m.clock.limit; m.clock.last = 0; m.tick++;
    B.ev({ type: 'clock', kind: 'last', team: 0 }); H.sync(m, 1, { rawDt: 1 / 60 });
    const at = see(), said = [H.bannerText.textContent, H.bannerEl.className];
    m.tick += 170; H.sync(m, 1, { rawDt: 1 / 60 }); const held = see();
    m.clock.last = -1; m.phase = 'fulltime'; let off = -1;
    for (let i = 0; i < 90 && off < 0; i++) { m.tick++; H.sync(m, 1, { rawDt: 1 / 60 }); const q = see(); if (!q.late && !q.pulse && !q.hot) off = i + 1; }
    return { ten, at, said, held, off };
  });
  ok(r.ten.hot && !r.ten.late, '마지막 10초의 시계는 지금대로 붉다', r.ten);
  ok(r.at.text === '0:00' && r.held.text === '0:00' && r.at.late && r.at.pulse && !r.at.hot && r.held.pulse, '마지막 공격: 시계가 0:00 에 서서 금색 맥박', r);
  ok(r.at.color === 'rgb(255, 201, 60)', '색이 정말 금색이다', r.at.color);
  ok(r.said[0] === '마지막 공격!', "글 '마지막 공격!'", r.said);
  ok(r.off > 0 && r.off <= 60, `끝난 뒤 ${r.off}틱에 걷힌다 (60 안)`, r.off);
  await s.close();
};

PARTS.surge = async () => {
  const s = await page('device=touch&tips=0'), W = BALANCE.ki.comeback.scaleByDeficit;
  const r = await s.p.evaluate(async () => {
    const m = B.begin(3, { tips: false }), H = B.hud, out = [], E = [...document.querySelectorAll('.hud-surge')], sync = () => H.sync(m, 1, { rawDt: 1 / 60 });
    const see = () => E.map((e) => (e.classList.contains('hud-on') ? e.textContent : ''));
    for (const sc of [[0, 0], [1, 0], [1, 1], [1, 3], [5, 1], [0, 0]]) { m.score[0] = sc[0]; m.score[1] = sc[1]; sync(); out.push([sc, see()]); }
    let writes = 0; const what = []; const o = new MutationObserver((l) => { for (const x of l) if (x.attributeName !== 'class' || !/dim/.test(x.oldValue + x.target.className)) { writes++; what.push([x.type, x.attributeName, x.oldValue, x.target.className]); } }); E.forEach((e) => o.observe(e, { attributes: true, attributeOldValue: true, childList: true, characterData: true, subtree: true }));
    m.score[1] = 1; sync(); await new Promise((q) => setTimeout(q, 0)); const first = writes; writes = 0; what.length = 0;
    for (let i = 0; i < 300; i++) { m.tick++; sync(); }
    await new Promise((q) => setTimeout(q, 0));
    const fade = getComputedStyle(E[0]).transitionDuration, anim = getComputedStyle(E[0]).animationName;
    const end = ['goal', 'fulltime', 'ended'].map((p) => { const was = m.phase; m.phase = p; sync(); const s = E.map((e) => +e.classList.contains('hud-on')).join(); m.phase = was; sync(); return s; });
    const F = B.ctx.cueHud, keep = H._plain; H._plain = () => true; H._made = {}; H._fillTeams(m); sync(); const none = E.map((e) => getComputedStyle(e).display); H._plain = keep;
    return { out, first, writes, what, fade, anim, none, end };
  });
  const want = [['', ''], ['', W[1]], ['', ''], [W[2], ''], ['', W[3]], ['', '']].map((x) => x.map((v) => (v ? '기세 x' + v : '')));
  ok(r.out.every((x, i) => JSON.stringify(x[1]) === JSON.stringify(want[i])), '뒤진 팀에만, 규칙의 표와 같은 수', r.out);
  ok(r.first > 0 && r.writes === 0, '값이 바뀔 때만 적는다 (300틱 동안 0번)', [r.first, r.writes, r.what]);
  ok(/0\.33/.test(r.fade) && r.anim === 'none', '20틱에 켜지고 깜빡이지 않는다', [r.fade, r.anim]);
  ok(r.end.every((x) => x === '0,0'), '골 장면에서도, 끝 휘슬 뒤에도 없다', r.end);
  ok(r.none.every((d) => d === 'none'), '필살기를 배운 선수가 없는 팀(기력 막대가 없다)에는 없다', r.none);
  await s.close();
};

PARTS.reason = async () => {
  // 까닭이 정말 화면에 서는가: 앞에 다른 칭찬이 서 있거나, 가운데 글자가 서 있거나, 아무것도 없을 때. 다섯 까닭 × 셋, 48틱 안에 보여야 한다
  const s = await page('device=touch&tips=0');
  const r = await s.p.evaluate(async () => {
    const m = B.begin(3, { tips: false }), H = B.hud, P = H.notices.pops[1], out = [], me = m.teams[0].ctrl;
    const calm = () => { m.phase = 'play'; m.cine = null; m.prompt = null; m.tick++; m.simTick++; m.events = []; H.sync(m, 1, { rawDt: 1 / 60 }); };
    for (let i = 0; i < 90; i++) B.step(null);
    for (const before of ['none', 'praise', 'banner']) for (const why of ['over', 'tap', 'press', 'far', 'late']) {
      for (let i = 0; i < 500; i++) calm();
      if (before === 'praise') { const e = { type: 'steal', by: 2, from: 7, how: 'slide', front: false, x: 0, y: 0, z: 0 }; m.events = [e]; H.onEvent(e, m); for (let i = 0; i < 12; i++) calm(); }
      if (before === 'banner') { H.banner('준비', { rank: 'normal', ticks: 50 }); for (let i = 0; i < 6; i++) calm(); }
      const e = { type: 'nearMiss', by: me, part: 'wide', dist: .3, x: 30, y: 1, z: 4, why, mine: true };
      m.events = [e]; H.onEvent(e, m);
      const want = B.t('banner.why.' + why); let at = -1, stay = 0, off = 9, top = 1;
      for (let i = 1; i <= 140; i++) { calm(); const on = P.box.style.display !== 'none' && P.text.textContent === want && +getComputedStyle(P.box).opacity > .5; if (on && at < 0) at = i; if (on) stay++; if (on && stay === 30) { const b = P.box.getBoundingClientRect(); off = Math.abs(b.left + b.width / 2 - innerWidth / 2); top = b.bottom / innerHeight; } }
      out.push([before, why, at, stay, +off.toFixed(1), +top.toFixed(2)]);
    }
    return out;
  });
  ok(r.every((x) => x[2] > 0 && x[2] <= 48 && x[3] >= 72), '까닭 다섯 × 앞의 알림 셋: 모두 48틱 안에 서고 1.2초(72틱) 넘게 머문다', r);
  ok(r.every((x) => x[4] < 3 && x[5] < .33), '위 가운데에 선다', r);
  ok(s.errs.length === 0, '예외 0', s.errs);
  await s.close();
};

PARTS.why = () => {
  const src = fs.readFileSync(path.join(root, 'src/sim/events.js'), 'utf8') + fs.readFileSync(path.join(root, 'src/sim/shoot.js'), 'utf8');
  if (!/\bwhy\b/.test(src)) { console.log('SKIP  이 나무의 규칙은 아직 슛의 까닭을 내지 않는다 (--root 로 까닭을 내는 나무를 준다)'); return; }
  const r = spawnSync(process.execPath, [path.join(root, 'tools/simtest/humanplay.mjs'), '--only', 'MATCH', '--n', String(N), '--seed', String(20260 + SEED), '--half', '120', '--cine', '--root', root, '--setup', SELF], { encoding: 'utf8', maxBuffer: 1 << 27, env: { ...process.env, TIPS_SHARD: String(SEED) } });
  const line = (r.stdout || '').split('\n').find((l) => l.startsWith('@why '));
  if (!line) { ok(false, '까닭의 몫: 경기를 돌리지 못했다', (r.stderr || r.stdout || '').slice(-600)); return; }
  const s = JSON.parse(line.slice(5)), p = s.said / Math.max(1, s.off);
  ok(s.off >= 20 && p >= 0.9, `까닭이 보인 몫 ${(p * 100).toFixed(1)}% (${s.said}/${s.off}, 까닭마다 ${JSON.stringify(s.why)})`, s.lost);
  const min = s.flow / 3600, per = (f) => (Object.entries(s.keys).filter(([k]) => f(k)).reduce((a, x) => a + x[1], 0) / min).toFixed(2);
  console.log(`      사람 경기 ${min.toFixed(1)}분: 칭찬(T3) 1분에 ${per((k) => k[0] === '3')}번, 큰 글자까지 ${per(() => true)}번 · ${JSON.stringify(s.keys)}`);
};

const list = args.filter((a) => PARTS[a]);
for (const k of list.length ? list : Object.keys(PARTS)) {
  console.log(`── ${k} ──`);
  try { await PARTS[k](); } catch (e) { ok(false, `${k}: 멈췄다`, String(e && e.stack || e).slice(0, 600)); }
}
if (browser) await browser.close();
if (srv && srv.close) await srv.close();
console.log(`tips_proof: PASS ${pass} · FAIL ${fail}`);
process.exit(fail ? 1 : 0);
}
