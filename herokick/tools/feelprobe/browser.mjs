// tools/feelprobe/browser.mjs — feelprobe browser 모드 (FEEL_SPEC 4.3). 키보드 스크립트, 결정적 시드.
// 바탕: .work/feel/hitfeel_browser.mjs (__hk 의 audio.play · crowd.react · voice.announce · camera.shake · camera.fovKick ·
// fx.flash · fx.burst · fx.onomatopoeia · chars.flash · hud.banner · input.rumble 을 감싸 틱마다 기록) · .work/feel/pace_play.mjs (P6 봇).
// 읽기만 한다: 페이지 안에서 함수를 감싸 기록만 하고 게임 코드는 바꾸지 않는다. 정지 케이스(freeze_*)는 match.time.hitStop 을 직접 건다.
// 화면 1280×720 · deviceScaleFactor 1. Chromium 은 미리 깔려 있다(playwright install 금지).
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { THRESHOLDS, ROOT, judge, custom, q } from './lib.mjs';
import { BALANCE } from '../../src/data/balance.js';

const TB = THRESHOLDS.browser;
const TOL = TB.tolerance;
const KEY = { A: 'j', B: 'k', C: 'l', S: 'u', ULT: 'o', SPRINT: 'Shift', L: 'a', R: 'd', U: 'w', D: 's' };
const R90 = Math.PI / 2;

function loadPlaywright() {
  const tries = [path.join(ROOT, 'package.json'), '/opt/node-tools/node_modules/', import.meta.url];
  for (const t of tries) { try { return createRequire(t)('playwright'); } catch { /* 다음 */ } }
  throw new Error('playwright 를 찾지 못함');
}

// ── 케이스 정의 ────────────────────────────────────────────────────────────
// team 0 = id 0..4 (+x 로 공격), team 1 = id 5..9. h = 조종 선수.
const clearOpp = { 5: [21, 0, -R90], 6: [-18, -12, -R90], 7: [-18, 12, -R90], 8: [-20, -8, -R90], 9: [-20, 8, -R90] };
const mates = (h) => { const o = {}; for (let i = 1; i < 5; i++) if (i !== h) o[i] = [-14, -10 + i * 4, R90]; return o; };
const place = (spots) => Object.entries(spots).map(([id, s]) => ({ type: 'place', player: Number(id), x: s[0], z: s[1], yaw: s[2] }));

/** contact: 접촉 사건 고르개. key: 입력 키(R1 · R2 기준). */
function caseDefs(L) {
  const GL = L; // 상대 골라인 x
  const C = {};
  const shotSetup = (h) => [...place({ ...clearOpp, ...mates(h), [h]: [GL - 12, 1, R90] }), { type: 'give', player: h }];
  C.pass_tap = { setup: (h) => { const mt = h === 1 ? 2 : 1; return [...place({ ...clearOpp, ...mates(h), [h]: [0, 0, R90], [mt]: [8, 0, -R90] }), { type: 'give', player: h }]; }, script: [{ t: 2, down: ['R'] }, { t: 5, down: ['A'] }, { t: 8, up: ['A'] }], T: 50, key: 'A', contact: { type: 'kick', kinds: ['ground', 'firm', 'through', 'lob'] } };
  C.pass_long = { setup: (h) => { const mt = h === 1 ? 2 : 1; return [...place({ ...clearOpp, ...mates(h), [h]: [-6, 0, R90], [mt]: [14, 4, -R90], 6: [4, 2, -R90] }), { type: 'give', player: h }]; }, script: [{ t: 2, down: ['R'] }, { t: 5, down: ['A'] }, { t: 23, up: ['A'] }], T: 70, key: 'A', contact: { type: 'kick', kinds: ['ground', 'firm', 'through', 'lob', 'chip'] } };
  C.cross = { setup: (h) => { const mt = h === 1 ? 2 : 1; return [...place({ ...clearOpp, ...mates(h), [h]: [GL - 8, 10, R90], [mt]: [GL - 6, -2, R90] }), { type: 'give', player: h }]; }, script: [{ t: 2, down: ['R'] }, { t: 4, down: ['U'] }, { t: 5, down: ['A'] }, { t: 25, up: ['A', 'U'] }], T: 70, key: 'A', contact: { type: 'kick', kinds: ['ground', 'firm', 'through', 'lob', 'chip'] } };
  // 누르는 길이는 게이지(BALANCE.shot)에서 읽는다: 게이지가 바뀌어도 톡 · 하프 · 퍼펙트 · 풀 · 오버의 뜻이 그대로다 (PLAY3_SPEC 2.4)
  const S = BALANCE.shot;
  const HOLD = { shot_tap: S.tapTicks, shot_half: Math.round((S.bands.tapTo + S.bands.halfTo) / 2), shot_perfect: S.sweet.centre, shot_full: Math.round((S.chargeMaxTicks + S.overchargeTicks) / 2), shot_over: S.overchargeTicks + 6 };
  for (const [n, hold] of Object.entries(HOLD)) {
    C[n] = { setup: shotSetup, script: [{ t: 3, down: ['B'] }, { t: 3 + hold, up: ['B'] }], T: hold + 50, key: 'B', contact: { type: 'kick', kinds: ['shot'] }, charge: true, until: OUTCOME };
  }
  C.header_shot = { setup: (h) => [...place({ ...clearOpp, ...mates(h), [h]: [GL - 6, 0, R90] }), { type: 'ball', x: GL - 12, y: 2.0, z: 0, vx: 12, vy: 4.2, vz: 0 }], script: [{ t: 8, down: ['B'] }, { t: 12, up: ['B'] }], T: 70, pre: 1, key: 'B', contact: { type: 'shot', kinds: ['header'] }, until: OUTCOME };   // 슛의 조리표만 재도록 그 슛의 결과(골 · 골대 · 선방)가 나기 앞까지만 본다: 결과는 제 줌과 흔들림이 있다
  C.volley = { setup: (h) => [...place({ ...clearOpp, ...mates(h), [h]: [GL - 7, 0, R90] }), { type: 'ball', x: GL - 13, y: 1.4, z: 0, vx: 12, vy: 3.4, vz: 0 }], script: [{ t: 8, down: ['B'] }, { t: 12, up: ['B'] }], T: 70, pre: 1, key: 'B', contact: { type: 'shot', kinds: ['volley'] }, until: OUTCOME };   // 헤딩과 같다: 7 m 발리가 골이 되는 때가 있어, 골의 흔들림 · 줌이 발리의 조리표에 섞이지 않게 결과 앞에서 재기를 멈춘다 (기준값은 그대로)
  C.overhead = { setup: (h) => [...place({ ...clearOpp, ...mates(h), [h]: [GL - 7, 0, -R90] }), { type: 'ball', x: GL - 13, y: 1.8, z: 0, vx: 12, vy: 3.6, vz: 0 }], script: [{ t: 8, down: ['B'] }, { t: 12, up: ['B'] }], T: 70, pre: 1, key: 'B', contact: { type: 'shot', kinds: ['overhead'] }, until: OUTCOME };
  C.clear = { setup: (h) => [...place({ ...clearOpp, ...mates(h), [h]: [-L + 8, 2, -R90] }), { type: 'give', player: h }], script: [{ t: 3, down: ['B'] }, { t: 20, up: ['B'] }], T: 60, key: 'B', contact: { type: 'kick', kinds: ['clear'] } };
  C.slide_clean = { setup: (h) => [...place({ ...clearOpp, ...mates(h), [h]: [0, 0, R90], 7: [5.5, 0, -R90] }), { type: 'ball', x: 3, y: 0.11, z: 0, vx: -2, vy: 0, vz: 0 }], script: [{ t: 1, down: ['R'] }, { t: 2, down: ['B'] }, { t: 5, up: ['B'] }, { t: 10, up: ['R'] }], T: 70, key: 'B', contact: { type: 'tackle', results: ['clean', 'ball'] } };
  C.slide_hit = { setup: (h) => [...place({ ...clearOpp, ...mates(h), [h]: [0, 0, R90], 7: [2.6, 0, -R90] }), { type: 'ball', x: -6, y: 0.11, z: 10 }], script: [{ t: 1, down: ['R'] }, { t: 2, down: ['B'] }, { t: 5, up: ['B'] }, { t: 10, up: ['R'] }], T: 70, key: 'B', contact: { type: 'hit', sources: ['slide'] } };
  C.barge = { setup: (h) => [...place({ ...clearOpp, ...mates(h), [h]: [-6, 0, R90], 7: [1, 0, -R90] }), { type: 'give', player: 7 }], script: [{ t: 0, down: ['R', 'SPRINT'] }, { t: 22, down: ['A'] }, { t: 25, up: ['A'] }, { t: 40, up: ['R', 'SPRINT'] }], T: 80, key: 'A', keyAt: 22, contact: { type: 'hit', sources: ['barge'] } };
  C.combo3 = { setup: (h) => [...place({ ...clearOpp, ...mates(h), [h]: [0, 0, R90], 7: [1.0, 0, -R90] }), { type: 'ball', x: 0, y: 0.11, z: 8 }], script: [{ t: 2, down: ['A'] }, { t: 4, up: ['A'] }, { t: 11, down: ['A'] }, { t: 13, up: ['A'] }, { t: 21, down: ['A'] }, { t: 23, up: ['A'] }], T: 110, key: 'A', contact: { type: 'hit', sources: ['strike'] }, recipeContact: { type: 'hit', sources: ['strike'], nth: 3 } };
  C.gk_catch = { setup: () => [...place({ 1: [-14, -6, R90], 2: [-14, 2, R90], 3: [-14, 6, R90], 4: [-5, 6, R90], 7: [-L + 11, 1, -R90], 5: [L - 1, 0, -R90], 0: [-L + 1.5, 2.4, R90] }), { type: 'shot', player: 7, charge: 0.6 }], script: [], T: 70, pre: 1, contact: { type: 'catch' }, npc: true };   // 몸을 던져 잡는 강한 슛 (21 m/s 넘게): 느린 공은 가볍게(soft), 서서 잡은 공은 글자 없이(PLAY3 2.4) 나가는 것이 규칙이다
  C.gk_parry = { setup: () => [...place({ 1: [-14, -6, R90], 2: [-14, 2, R90], 3: [-14, 6, R90], 4: [-5, 6, R90], 7: [-L + 10, -2, -R90], 5: [L - 1, 0, -R90], 0: [-L + 1.5, 0, R90] }), { type: 'shot', player: 7, charge: 0.72 }], script: [], T: 70, pre: 1, contact: { type: 'parry' }, npc: true };   // 슈퍼세이브(풀차지 · 퍼펙트를 막음)가 아닌 보통 쳐내기
  C.post = { setup: (h) => [...place({ ...clearOpp, ...mates(h), [h]: [GL - 14, 6, R90], 5: [GL - 1, -2, -R90] }), { type: 'ball', x: GL - 8, y: 0.6, z: 2.75, vx: 26, vy: 1.5, vz: 0 }], script: [], T: 60, pre: 1, contact: { type: 'ballPost' }, npc: true };
  C.near_miss = { setup: (h) => [...place({ ...clearOpp, ...mates(h), [h]: [GL - 14, 6, R90], 5: [GL - 1, -2, -R90] }), { type: 'ball', x: GL - 8, y: 0.6, z: 3.6, vx: 26, vy: 1.5, vz: 0 }], script: [], T: 60, pre: 1, contact: { type: 'nearMiss', plane: true }, npc: true };
  C.goal = { setup: (h) => [...place({ ...mates(h), [h]: [GL - 10, 0, R90], 5: [GL - 1, 9, -R90], 6: [-18, -12, -R90], 7: [-18, 12, -R90], 8: [-20, -8, -R90], 9: [-20, 8, -R90] }), { type: 'give', player: h }], script: [{ t: 3, down: ['B'] }, { t: 3 + HOLD.shot_half, up: ['B'] }], T: 160, key: 'B', contact: { type: 'goal' }, keyContact: { type: 'kick', kinds: ['shot'] } };
  C.special_shot = { setup: (h) => [{ type: 'ki', team: 0, value: 3 }, ...place({ ...mates(h), [h]: [GL - 14, 0, R90], 7: [-18, 12, -R90], 6: [-18, -12, -R90], 8: [-20, -8, -R90], 9: [-20, 8, -R90] }), { type: 'give', player: h }], script: [{ t: 3, down: ['S'] }, { t: 6, up: ['S'] }], T: 260, key: 'S', contact: { type: 'special', phases: ['release'] }, cutin: true };
  C.ultimate = { setup: (h) => [{ type: 'ki', team: 0, value: 3 }, ...place({ ...mates(h), [h]: [GL - 18, 0, R90], 7: [-18, 12, -R90], 6: [-18, -12, -R90], 8: [-20, -8, -R90], 9: [-20, 8, -R90] }), { type: 'give', player: h }], script: [{ t: 3, down: ['ULT'] }, { t: 6, up: ['ULT'] }], T: 360, key: 'ULT', human: 1, contact: { type: 'special', phases: ['release'], ult: true }, cutin: true };
  C.clash = { setup: () => [{ type: 'special', id: 'gwiju_whirlwind' }], script: [], T: 420, pre: 1, contact: { type: 'clash', stages: ['result'] }, npc: true };
  C.freeze_tap = { setup: (h) => { const mt = h === 1 ? 2 : 1; return [...place({ ...clearOpp, ...mates(h), [h]: [0, 0, R90], [mt]: [8, 0, -R90] }), { type: 'give', player: h }]; }, freeze: 10, script: [{ t: 0, down: ['A'] }, { t: 2, up: ['A'] }], T: 40, key: 'A', contact: { type: 'kick', kinds: ['ground', 'firm', 'through', 'lob'] } };
  C.freeze_hold = { setup: (h) => { const mt = h === 1 ? 2 : 1; return [...place({ ...clearOpp, ...mates(h), [h]: [0, 0, R90], [mt]: [8, 0, -R90] }), { type: 'give', player: h }]; }, freeze: 42, script: [{ t: 0, down: ['A'] }, { t: 46, up: ['A'] }], T: 80, key: 'A', contact: { type: 'kick', kinds: ['ground', 'firm', 'through', 'lob', 'chip'] } };
  // 지금 몰 수 없는 케이스 (필요한 사건·장면이 아직 없음)
  C.gk_block = { na: "save{kind:'block'} · gk_block cls (몸막기 장면을 만들 scenario 없음)" };
  C.smother = { na: "save{kind:'smother'} 를 결정적으로 만들 scenario" };
  C.chip = { na: "shot{style:'chip'} (칩슛 입력)" };
  C.one_two = { na: 'oneTwo 사건 · passAim (원투 예약 F-20)' };
  C.feint = { na: 'beat 사건 · 페인트 입력 (F-21)' };
  C.result_flow = { flow: true };   // 따로 돈다 (runResultFlow): 주소로 연 경기 → 결과 화면 → 다시 하기 → 킥오프 휘슬
  return C;
}

/** 슛의 결과 사건: 슛의 조리표(R3)는 여기 앞까지만 잰다 — 결과는 제 줌과 흔들림이 있어서, 섞이면 그 슛이 막혔는지 들어갔는지에 따라 값이 달라진다 */
const OUTCOME = ['goal', 'ballPost', 'catch', 'parry'];

const ORDER = ['pass_tap', 'pass_long', 'cross', 'shot_tap', 'shot_half', 'shot_perfect', 'shot_full', 'shot_over', 'header_shot', 'volley', 'overhead', 'clear',
  'slide_clean', 'slide_hit', 'barge', 'combo3', 'gk_catch', 'gk_parry', 'gk_block', 'smother', 'post', 'near_miss', 'chip', 'freeze_tap', 'freeze_hold',
  'one_two', 'feint', 'special_shot', 'ultimate', 'clash', 'goal', 'result_flow'];

// ── 페이지 안 계측 ─────────────────────────────────────────────────────────
export function instrument() {
  const hk = window.__hk;
  window.__feelLog = [];
  const L = (k, d) => window.__feelLog.push(Object.assign({ t: hk.match ? hk.match.tick : -1, k }, d));
  const wrap = (obj, name, fn) => { if (!obj || typeof obj[name] !== 'function' || obj[name].__fp) return false; const o = obj[name].bind(obj); const w = (...a) => { try { fn(...a); } catch { /* 기록 실패는 무시 */ } return o(...a); }; w.__fp = true; obj[name] = w; return true; };
  const au = hk.audio; const have = {};
  have.sfx = wrap(au, 'play', (n, o) => L('sfx', { n, g: o && o.gain != null ? +(+o.gain).toFixed(2) : 1 }));
  have.crowd = !!(au && au.crowd) && wrap(au.crowd, 'react', (kind) => L('crowd', { n: kind }));
  have.voice = !!(au && au.voice) && wrap(au.voice, 'announce', (key) => L('ann', { n: key }));
  have.duck = wrap(au, 'duck', (db, s) => L('duck', { n: db + '/' + s }));
  have.shake = wrap(hk.camera, 'shake', (amp, sec) => L('shake', { n: (+amp).toFixed(3) + '/' + sec, a: +amp, s: +sec }));
  have.fovKick = wrap(hk.camera, 'fovKick', (deg, i, o) => L('fov', { n: deg, a: +deg, i, o }));
  have.camKick = wrap(hk.camera, 'kick', (px) => L('ckick', { n: px, a: +px }));
  have.flash = wrap(hk.fx, 'flash', (c, a, f) => L('flash', { n: c + '/' + a + '/' + f, a: +a, f: +f, c: String(c) }));
  have.burst = wrap(hk.fx, 'burst', (n) => L('burst', { n }));
  have.ono = wrap(hk.fx, 'onomatopoeia', (text) => L('ono', { n: text }));
  have.cflash = wrap(hk.chars, 'flash', (id, c, a, f) => L('cflash', { n: id + '/' + a + '/' + f, a: +a, f: +f }));
  if (hk.ui && hk.ui.hud) { have.banner = wrap(hk.ui.hud, 'banner', (text, o) => L('banner', { n: text, r: o && o.rank })); have.popup = wrap(hk.ui.hud, 'popup', (text) => L('popup', { n: text })); wrap(hk.ui.hud, '_combo', (n) => L('combo', { n })); }
  // 필살기 결과 글자(.nt-sp)와 태클 알림(.nt-alert)은 배너 · 팝업을 거치지 않는다 (PLAY3 2.8)
  if (hk.ui && hk.ui.hud && hk.ui.hud.notices) { have.result = wrap(hk.ui.hud.notices, '_result', (n) => L('popup', { n: n.key })); have.alert = wrap(hk.ui.hud.notices, '_alertShow', (text) => L('popup', { n: text })); }
  have.rumble = !!(hk.ctx && hk.ctx.input) && wrap(hk.ctx.input, 'rumble', (p) => L('rumble', { n: JSON.stringify(p) }));
  window.__fpHave = have;
  const W = innerWidth; const H = innerHeight;
  const proj = (x, y, z) => {
    const cam = hk.camera && hk.camera.camera; if (!cam) return null;
    const v = { x, y, z };
    const e = cam.matrixWorldInverse.elements; const p = cam.projectionMatrix.elements;
    const cx = e[0] * v.x + e[4] * v.y + e[8] * v.z + e[12]; const cy = e[1] * v.x + e[5] * v.y + e[9] * v.z + e[13]; const cz = e[2] * v.x + e[6] * v.y + e[10] * v.z + e[14];
    const px = p[0] * cx + p[4] * cy + p[8] * cz + p[12]; const py = p[1] * cx + p[5] * cy + p[9] * cz + p[13]; const pw = p[3] * cx + p[7] * cy + p[11] * cz + p[15];
    if (pw <= 0) return { x: -1e4, y: -1e4, behind: true, d: -cz };
    return { x: (px / pw * 0.5 + 0.5) * W, y: (1 - (py / pw * 0.5 + 0.5)) * H, d: -cz };
  };
  window.__fpProj = proj;
  window.__rec = (h, L0) => {
    const m = hk.match; const p = m.players[h]; const b = m.ball;
    const act = hk.chars && hk.chars.actors && hk.chars.actors[h];
    const cur = act && act.animator && act.animator.cur;
    const camO = hk.camera; const cam = camO && camO.camera;
    let shakePx = 0;
    if (camO && camO._shakeOut && cam) {
      const tg = camO.target; const d = tg ? cam.position.distanceTo(tg) : 15;
      shakePx = camO._shakeOut.amp * (H / 2) / (Math.max(1, d) * Math.tan((cam.fov * Math.PI) / 360));
    }
    let localHs = 0; for (const pl of m.players) if (pl.hitStop > localHs) localHs = pl.hitStop;
    if (b.hitStop > localHs) localHs = b.hitStop;
    let onoH = 0; for (const el of document.querySelectorAll('.fx2d-ono')) { const r = el.getBoundingClientRect(); const st = getComputedStyle(el); if (r.height > 0 && st.opacity !== '0' && st.display !== 'none' && st.visibility !== 'hidden' && el.textContent) onoH = Math.max(onoH, r.height); }
    let banH = 0; for (const el of document.querySelectorAll('.hud-banner.hud-on, .hud-popup, .nt-sp.nt-on, .nt-alert.nt-on')) { const r = el.getBoundingClientRect(); banH = Math.max(banH, r.height); }
    let charge = null;
    const ce = document.querySelector('.hud-charge');
    if (ce && !ce.classList.contains('hud-hidden')) {
      const r = ce.getBoundingClientRect(); const z = document.querySelector('.hud-charge-zone'); const zr = z ? z.getBoundingClientRect() : null;
      const fill = document.querySelector('.hud-charge-fill');
      charge = { w: +r.width.toFixed(1), zw: zr ? +zr.width.toFixed(1) : 0, perfect: !!(fill && fill.classList.contains('hud-perfect')), over: !!(fill && /over|blink/.test(fill.className + ' ' + ce.className)) };
    }
    const bp = proj(b.x, b.y, b.z); const bp2 = proj(b.x, b.y + 0.22, b.z);
    const dir = 1; const GLx = L0 * dir; const net = proj(GLx + 1, 1.2, 0); const netO = proj(-GLx - 1, 1.2, 0);
    let fxCount = null; try { const c = hk.fx && hk.fx.count ? hk.fx.count() : null; fxCount = typeof c === 'number' ? c : c && typeof c === 'object' ? Object.values(c).reduce((s, v) => s + (+v || 0), 0) : null; } catch { /* 없음 */ }
    const evs = m.events.map((e) => ({ type: e.type, kind: e.kind, stage: e.stage, phase: e.phase, result: e.result, how: e.how, source: e.source, cls: e.cls, count: e.count, ultimate: e.ultimate, first: e.first, len: e.len, onTarget: e.onTarget, by: e.by, attacker: e.attacker }));
    return {
      tick: m.tick, sim: m.simTick, ph: m.phase, st: p.state, sub: p.sub || '', hs: m.time.hitStop, lhs: localHs, sc: +m.time.scale.toFixed(3),
      cine: m.cine ? m.cine.kind : '', bx: +b.x.toFixed(2), by: +b.y.toFixed(2), bz: +b.z.toFixed(2), bm: b.mode,
      anim: cur ? cur.name : null, fov: cam ? +cam.fov.toFixed(3) : null, shot: camO ? camO.shot : null, fovBase: camO && Number.isFinite(camO._fovBase) ? +camO._fovBase.toFixed(3) : null, shakePx: +shakePx.toFixed(2), blend: !!(camO && camO._blend && camO._blend.t < 1),
      onoH: +onoH.toFixed(1), banH: +banH.toFixed(1), charge, fxCount,
      ball: bp ? { x: +bp.x.toFixed(1), y: +bp.y.toFixed(1), px: bp2 ? +Math.abs(bp.y - bp2.y).toFixed(1) : 0 } : null,
      net: net ? { x: +net.x.toFixed(1), y: +net.y.toFixed(1) } : null, netO: netO ? { x: +netO.x.toFixed(1), y: +netO.y.toFixed(1) } : null,
      evs, logs: window.__feelLog.splice(0),
    };
  };
  return have;
}

// ── 실행 ───────────────────────────────────────────────────────────────────
export async function runBrowser(opts = {}) {
  const t0 = Date.now();
  const pw = loadPlaywright();
  const { startServer } = await import(path.join(ROOT, 'tools/serve.mjs'));
  const srv = await startServer({ port: opts.port || 0, quiet: true });
  const outDir = path.join(opts.out || path.join(ROOT, '.work/feelprobe/tmp'), 'browser');
  fs.mkdirSync(outDir, { recursive: true });
  const { BALANCE } = await import(path.join(ROOT, 'src/data/index.js'));
  const L = BALANCE.field.halfLength;
  const DEF = caseDefs(L);
  const wantCases = opts.cases || ORDER;
  const viewsAll = opts.views || ['diagonal', 'broadcast', 'close'];
  const results = []; // { view, name, rows, def, err, seconds }
  const notes = [];
  let browser = await pw.chromium.launch();
  const timing = {};

  async function openPage(view) {
    const ctx = await browser.newContext({ viewport: { width: TB.viewport[0], height: TB.viewport[1] }, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    const errs = [];
    page.on('pageerror', (e) => errs.push(e.message));
    const url = srv.url + `?auto=match&human=0&home=kor&away=fra&pitch=grass&seed=7&hazards=0&autoswitch=off&cutin=full&scheme=classic&camview=${view}`;
    await page.goto(url);
    await page.waitForFunction(() => window.__hk && window.__hk.readyState === 'ready', null, { timeout: 120000 });
    await page.evaluate(() => window.__hk.ready);
    await page.evaluate(() => window.__hk.stepUntil((m) => m.phase === 'play', 3000));
    const have = await page.evaluate(instrument);
    await page.keyboard.press('Control');
    await page.evaluate(() => window.__hk.step(1));
    // 소리 잠금이 풀린 뒤에 생기는 것(관중 등)을 다시 감싼다 (이미 감싼 것은 건너뛴다)
    const have2 = await page.evaluate(instrument);
    for (const k in have2) have[k] = have[k] || have2[k];
    return { ctx, page, errs, have };
  }

  for (const view of viewsAll) {
    const names = wantCases.filter((n) => (TB.cases[n] ? TB.cases[n].views.includes(view) : view === 'diagonal'));
    if (!names.length) continue;
    const tv = Date.now();
    let P = null;
    for (const name of names) {
      const def = DEF[name];
      if (!def) continue;
      if (def.na) { results.push({ view, name, na: def.na }); continue; }
      if (def.flow) continue;
      const tc = Date.now();
      let rows = null; let err = null; let flaky = null;
      for (let attempt = 0; attempt < 3 && !(rows && rows.contactAt >= 0); attempt++) {
        try {
          if (!P) P = await openPage(view);
          const got = await runCase(P.page, name, def, L, path.join(outDir, view), opts.shots !== false);
          if (rows && got.contactAt >= 0) flaky = `접촉이 ${attempt + 1}번째 시도에서 나옴`;
          if (!rows || got.contactAt >= 0) rows = got;
          if (got.contactAt < 0 && attempt >= 1) break;
        } catch (e) {
          err = e.message.split('\n')[0];
          if (P) { try { await P.ctx.close(); } catch { /* 닫힘 */ } P = null; }
          if (/closed|crash|Target/.test(err)) { try { await browser.close(); } catch { /* 닫힘 */ } browser = await pw.chromium.launch(); }
        }
      }
      results.push({ view, name, rows, flaky, err: rows ? null : err, seconds: (Date.now() - tc) / 1000, have: P ? P.have : null });
      if (flaky) notes.push(`${view} ${name}: 흔들림 — ${flaky}`);
      process.stdout.write(`  browser ${view} ${name} ${rows ? rows.rows.length + 'f c' + rows.contactAt : 'ERR ' + err} ${((Date.now() - tc) / 1000).toFixed(1)}s\n`);
    }
    if (P) { if (P.errs.length) notes.push(`${view}: 페이지 오류 ${P.errs.length}건 — ${P.errs[0]}`); await P.ctx.close(); }
    timing[view] = (Date.now() - tv) / 1000;
  }

  // R11 결과 흐름 (F-38)
  let flow = null;
  if (wantCases.includes('result_flow')) {
    const tf = Date.now();
    try { flow = await runResultFlow(browser, srv.url); } catch (e) { flow = { err: e.message.split('\n')[0] }; }
    timing.result_flow = (Date.now() - tf) / 1000;
    process.stdout.write(`  browser result_flow ${flow.err ? 'ERR ' + flow.err : flow.presses + '번 ' + flow.ms + 'ms ' + flow.stages.join('+')} ${timing.result_flow.toFixed(1)}s\n`);
  }

  // P6 봇 (경고만)
  let bot = null;
  if (opts.bot !== false) {
    const tb = Date.now();
    try { bot = await runBot(browser, srv.url, opts.botSec || 60); } catch (e) { bot = { err: e.message.split('\n')[0] }; }
    timing.bot = (Date.now() - tb) / 1000;
  }
  await browser.close();
  await srv.close();

  fs.writeFileSync(path.join(outDir, 'rows.json'), JSON.stringify(results.map((r) => ({ view: r.view, name: r.name, na: r.na, err: r.err, rows: r.rows })), null, 0));
  const { metrics, perCase } = analyze(results, L, bot, flow);
  return { metrics, notes, seconds: (Date.now() - t0) / 1000, detail: { timing, perCase, bot, flow } };
}

export async function runCase(page, name, def, L, dir, shots) {
  const ev = (fn, arg) => page.evaluate(fn, arg);
  for (const k of Object.values(KEY)) await page.keyboard.up(k);
  await ev(() => window.__hk.step(2));
  // 깨끗한 play 상태 기다리기 (골 뒤면 킥오프까지)
  const used = await ev(() => window.__hk.stepUntil((m) => m.phase === 'play' && !m.cine && m.time.hitStop === 0 && m.time.scale === 1, 2400));
  if (used < 0) await ev(() => window.__hk.scenario({ type: 'phase', phase: 'kickoff' }));
  await ev(() => window.__hk.stepUntil((m) => m.phase === 'play' && !m.cine && m.time.hitStop === 0 && m.time.scale === 1, 1200));
  // 앞 케이스의 넘어짐 · GK 잡기가 남아 있으면 풀릴 때까지 (최대 6초)
  await ev(() => window.__hk.stepUntil((m) => m.phase === 'play' && !m.cine && m.ball.mode !== 'held' && m.players.every((p) => !['down', 'getup', 'launched', 'stagger', 'stun', 'gkHold', 'gkDive', 'special'].includes(p.state)), 360));
  await ev(() => window.__hk.step(2));
  if (def.human != null) await ev(async (id) => { const mod = await import('/src/sim/input.js'); if (mod.switchControl) mod.switchControl(window.__hk.match, 0, id, false, 'test'); }, def.human);
  const h = def.human != null ? def.human : await ev(() => window.__hk.match.teams[0].ctrl);
  await ev((list) => list.map((one) => window.__hk.scenario(one)), def.setup(h));
  await ev((n) => window.__hk.step(n), def.pre != null ? def.pre : 4);
  await ev(() => { const c = window.__hk.camera; if (c && c._resetPunch) c._resetPunch(); });   // 앞 케이스가 쓴 시야각 예산(2초에 두 번, R7)이 이 케이스의 줌을 막지 않게
  if (def.freeze) await ev((n) => { const m = window.__hk.match; m.time.hitStop = n; }, def.freeze);
  await ev(() => { window.__feelLog.length = 0; window.__rows = []; });
  const keyT = [...new Set(def.script.map((s) => s.t))];
  const contact = def.contact;
  const shotDir = path.join(dir, name);
  if (shots) fs.mkdirSync(shotDir, { recursive: true });
  let t = 0; let contactAt = -1; let plusSix = -1;
  while (t < def.T) {
    for (const s of def.script) if (s.t === t) {
      for (const k of s.down || []) await page.keyboard.down(KEY[k] || k);
      for (const k of s.up || []) await page.keyboard.up(KEY[k] || k);
    }
    let end = def.T;
    for (const k of keyT) if (k > t && k < end) end = k;
    if (plusSix > t && plusSix < end) end = plusSix;
    const n = end - t;
    const r = await ev(({ h, n, t0, contact, L, findContact }) => {
      let i = 0; let hit = -1;
      // eslint-disable-next-line no-new-func
      const match = new Function('return ' + findContact)();
      window.__hk.stepUntil(() => {
        const r = window.__rec(h, L); r.t = t0 + i; window.__rows.push(r);
        i++;
        if (hit < 0 && contact && match(r, contact, L)) { hit = r.t; return true; }
        return i >= n;
      }, n);
      return { used: i, hit };
    }, { h, n, t0: t, contact: contactAt < 0 ? contact : null, L, findContact: contactMatcher.toString() });
    t += r.used;
    if (r.hit >= 0 && contactAt < 0) {
      contactAt = r.hit; plusSix = r.hit + 6;
      if (shots) await page.screenshot({ path: path.join(shotDir, 'contact.jpg'), type: 'jpeg', quality: 75 });
    } else if (t === plusSix && shots) {
      await page.screenshot({ path: path.join(shotDir, 'contact+6.jpg'), type: 'jpeg', quality: 75 });
    }
  }
  for (const k of Object.values(KEY)) await page.keyboard.up(k);
  const rows = await ev(() => window.__rows);
  return { h, rows, contactAt };
}

/** 페이지 안에서도 쓰는 접촉 고르개 (문자열로 넘긴다 — 바깥 변수 금지) */
function contactMatcher(r, c, L) {
  if (c.plane) { return Math.abs(r.bx) >= L - 0.3 && Math.abs(r.bz) > 2.75; }
  for (const e of r.evs) {
    if (e.type !== c.type) continue;
    if (c.kinds && !c.kinds.includes(e.kind)) continue;
    if (c.results && !c.results.includes(e.result)) continue;
    if (c.sources && !c.sources.includes(e.source)) continue;
    if (c.stages && !c.stages.includes(e.stage)) continue;
    if (c.phases && !c.phases.includes(e.phase)) continue;
    if (c.ult && !e.ultimate) continue;
    return true;
  }
  return false;
}

// ── 분석 ───────────────────────────────────────────────────────────────────
function findTick(rows, c, L, nth = 1) {
  let k = 0;
  for (const r of rows) if (contactMatcher(r, c, L)) { k++; if (k === nth) return r.t; }
  return -1;
}
const near = (got, want) => (want === 0 ? Math.abs(got) < 1e-6 : Math.abs(got - want) <= Math.abs(want) * TOL + 1e-9);

function r3Case(rows, ct, recipe, name) {
  const win = rows.filter((r) => r.t >= ct - 1 && r.t <= ct + 40);
  const pre = rows.filter((r) => r.t < ct).slice(-3);
  const fov0 = pre.length ? pre[0].fov : win.length ? win[0].fov : null;
  // 정지: 접촉 뒤 이어진 전역 정지 틱 · 국소 정지 틱
  let g = 0; let l = 0; let started = false;
  for (const r of rows.filter((x) => x.t > ct - 1 && x.t <= ct + 30)) {
    if (r.hs > 0) { g++; started = true; } else if (started && !r.cine) break;
  }
  for (const r of rows.filter((x) => x.t > ct - 1 && x.t <= ct + 20)) if (r.lhs > 0 && r.hs === 0) l++;
  const shakePx = Math.max(0, ...win.map((r) => r.shakePx || 0));
  const fovMin = Math.min(...win.map((r) => (r.fov == null ? Infinity : r.fov)));
  const zoom = fov0 != null && Number.isFinite(fovMin) ? +(fovMin - fov0).toFixed(2) : 0;
  const logs = win.flatMap((r) => r.logs);
  const screenFlash = !recipe || !recipe.flash || String(recipe.flash[0]).startsWith('screen');
  const flashes = logs.filter((x) => (screenFlash ? x.k === 'flash' : x.k === 'cflash' || x.k === 'flash'));
  const ckick = logs.filter((x) => x.k === 'ckick');
  const sfxNear = new Set(rows.filter((r) => r.t >= ct - 1 && r.t <= ct + 3).flatMap((r) => r.logs.filter((x) => x.k === 'sfx').map((x) => x.n)));
  const crowd = logs.filter((x) => x.k === 'crowd' || (x.k === 'sfx' && /^crowd_/.test(x.n))).map((x) => x.n);
  const text = logs.filter((x) => x.k === 'ono' || x.k === 'banner' || x.k === 'popup').map((x) => x.n);
  // 살아 있는 정지: 전역 정지 4f 이상이면 정지 틱마다 움직이는 것이 하나 이상
  let dead = 0;
  if (g >= 4) {
    const fr = rows.filter((x) => x.t > ct - 1 && x.t <= ct + 30 && x.hs > 0);
    for (let i = 0; i < fr.length; i++) {
      const a = fr[i]; const b = i ? fr[i - 1] : rows.find((x) => x.t === a.t - 1) || a;
      const moving = (a.shakePx || 0) > 0.05 || Math.abs((a.fov || 0) - (b.fov || 0)) > 1e-3 || a.onoH > 0 || (a.fxCount != null && a.fxCount !== b.fxCount) || a.logs.length > 0;
      if (!moving) dead++;
    }
  }
  const measured = { stop: g ? ['G', g] : l ? ['L', l] : [null, 0], shakePx: +shakePx.toFixed(1), zoom, kick: ckick.length ? Math.max(...ckick.map((x) => x.a)) : 0,
    flash: flashes.length ? { a: Math.max(...flashes.map((x) => x.a || 0)), f: Math.max(...flashes.map((x) => x.f || 0)) } : null, layers: sfxNear.size, sfx: [...sfxNear], crowd, text, deadFreeze: dead };
  if (!recipe) return { measured, issues: [], status: 'PASS' };
  const issues = [];
  const [ws, wf] = recipe.stop;
  const [gs, gf] = measured.stop;
  if (wf > 0 && gf === 0) issues.push(`정지 빠짐(${ws}${wf})`);
  else if (wf === 0 && gf > 0 && gs === 'G') issues.push(`정지 ${gs}${gf} (0 이어야)`);
  else if (wf > 0) { if (ws !== gs) issues.push(`정지 ${gs}${gf} (${ws}${wf})`); else if (!near(gf, wf)) issues.push(`정지 ${gs}${gf} (${ws}${wf})`); }
  const wpx = recipe.shake[0];
  if (wpx > 0 && measured.shakePx < 0.05) issues.push(`흔들림 빠짐(${wpx}px)`);
  else if (!near(measured.shakePx, wpx) && !(wpx === 0 && measured.shakePx < 0.5)) issues.push(`흔들림 ${measured.shakePx}px (${wpx})`);
  if (recipe.zoom !== 0 && Math.abs(measured.zoom) < 0.05) issues.push(`줌 빠짐(${recipe.zoom}°)`);
  else if (!near(measured.zoom, recipe.zoom) && !(recipe.zoom === 0 && Math.abs(measured.zoom) < 0.3)) issues.push(`줌 ${measured.zoom}° (${recipe.zoom})`);
  if (recipe.kick > 0 && !measured.kick) issues.push(`카메라 킥 빠짐(${recipe.kick}px${ckick.length ? '' : ', camera.kick 없음'})`);
  if (recipe.flash) {
    if (!measured.flash) issues.push(`섬광 빠짐(${recipe.flash.join('/')})`);
    else if (!near(measured.flash.a, recipe.flash[1])) issues.push(`섬광 세기 ${measured.flash.a} (${recipe.flash[1]})`);
  }
  if (recipe.layers >= 3 && measured.layers < 1) issues.push('소리 빠짐');
  if (recipe.crowd && recipe.crowd !== '지금' && !crowd.length) issues.push(`관중 빠짐(${recipe.crowd})`);
  if (recipe.text && !/같은 틱|사람 팀|유효면/.test(recipe.text) && !text.length) issues.push(`글자 빠짐(${recipe.text})`);
  if (dead > 0) issues.push(`굳은 정지 틱 ${dead}`);
  return { measured, issues, status: issues.length ? 'FAIL' : 'PASS' };
}

function analyze(results, L, bot, flow) {
  const metrics = [];
  const perCase = {};
  const R2 = TB.R2.byCase;
  const fovChanges = [];
  const flashes = []; let flashPerSec = 0;
  const r4 = [];
  const r5 = [];
  for (const res of results) {
    const id = res.view === 'diagonal' ? res.name : `${res.name}@${res.view}`;
    const def = TB.cases[res.name] || {};
    if (res.na) { metrics.push(custom('R3 ' + id, '케이스 ' + res.name, null, '±20%', 'n/a — needs ' + res.na)); continue; }
    if (!res.rows) { metrics.push(custom('R3 ' + id, '케이스 ' + res.name, null, '±20%', 'FAIL', { note: '실행 오류: ' + res.err })); continue; }
    const { h } = res.rows;
    const DEFS = caseDefs(L); const cd = DEFS[res.name];
    const rows = res.rows.rows;
    const ct = findTick(rows, cd.contact, L);
    const rc = cd.recipeContact ? findTick(rows, cd.recipeContact, L, cd.recipeContact.nth || 1) : ct;
    const recipe = def.recipe ? TB.recipes[def.recipe] : null;
    const pc = perCase[id] = { contact: ct, frames: rows.length };
    // R1 · R2
    const keyStep = cd.script.find((s) => (s.down || []).length && (cd.key ? (s.down || []).includes(cd.key) : true));
    const downT = cd.keyAt != null ? cd.keyAt : keyStep ? keyStep.t : null;
    const upStep = cd.script.find((s) => (s.up || []).includes(cd.key));
    const upT = upStep ? upStep.t : null;
    if (res.view === 'diagonal' && cd.key && downT != null) {
      const base = rows.find((r) => r.t === downT - 1) || rows[0];
      let first = null;
      for (const r of rows) {
        if (r.t < downT) continue;
        const changed = r.st !== base.st || r.sub !== base.sub || r.anim !== base.anim || r.logs.length > 0 || (!!r.charge !== !!base.charge) || r.cine;
        if (changed) { first = r.t - downT; break; }
      }
      if (res.name.startsWith('freeze')) {
        // R10: 정지 중 누름 → 딸깍 소리 · 아이콘 (≤2f), 풀린 뒤 → kick
        const unfreeze = (rows.find((r) => r.hs === 0) || { t: null }).t;
        const click = rows.find((r) => r.t >= downT && r.hs > 0 && r.logs.some((x) => x.k === 'sfx'));
        const kickT = ct;
        const kev = ct >= 0 ? rows.find((r) => r.t === ct).evs.find((e) => e.type === 'kick') : null;
        pc.R10 = { unfreeze, kick: kickT, kind: kev ? kev.kind : null, click: click ? click.t - downT : null };
        if (res.name === 'freeze_tap') metrics.push(custom('R10 freeze_tap', '정지 풀린 틱 → 패스 kick', ct >= 0 && unfreeze != null ? ct - unfreeze : null, '≤' + TB.R10.tapKickMax + 'f', ct < 0 ? 'FAIL' : ct - unfreeze <= TB.R10.tapKickMax ? 'PASS' : 'FAIL', { unit: 'f', note: ct < 0 ? '패스가 나가지 않음 (선입력 사라짐)' : '' }));
        else metrics.push(custom('R10 freeze_hold', '42f 정지 내내 누름 → 나간 패스 종류', kev ? kev.kind : null, '땅볼(ground/firm)', kev && ['ground', 'firm', 'through'].includes(kev.kind) ? 'PASS' : 'FAIL', { note: kev ? '' : '패스가 나가지 않음' }));
        metrics.push(custom('R10 ' + res.name + ' click', '정지 중 누름 → 딸깍 소리 · 아이콘', pc.R10.click, '≤' + TB.R10.clickMax + 'f', pc.R10.click != null && pc.R10.click <= TB.R10.clickMax ? 'PASS' : 'FAIL', { unit: 'f', note: pc.R10.click == null ? '정지 중 반응 소리 없음' : '' }));
        continue;
      }
      pc.R1 = first;
      metrics.push(custom('R1 ' + res.name, '입력 → 첫 반응', first, '≤2f', first == null ? 'FAIL' : first <= TB.R1.pass[1] ? 'PASS' : 'FAIL', { unit: 'f' }));
      const r2 = R2[res.name];
      if (r2) {
        const ktC = cd.keyContact ? findTick(rows, cd.keyContact, L) : ct;
        const from = r2.from === 'up' ? upT : downT;
        const v = ktC >= 0 && from != null ? ktC - from : null;
        pc.R2 = v;
        metrics.push(custom('R2 ' + res.name, '입력 → 접촉 (' + (r2.from === 'up' ? '뗌' : '누름') + ')', v, '≤' + r2.max + 'f', v == null ? 'FAIL' : v <= r2.max ? 'PASS' : v <= r2.max * 1.2 ? 'WARN' : 'FAIL', { unit: 'f', note: v == null ? '접촉 사건 없음' : '' }));
      }
    }
    if (ct < 0) {
      metrics.push(custom('R3 ' + id, '케이스 ' + res.name + (def.recipe ? ' → ' + def.recipe : ''), null, '±20%', 'n/a — needs ' + describeContact(cd.contact), { note: '접촉 사건이 나오지 않음 (재현 실패)' }));
      continue;
    }
    // R3
    if (recipe) {
      const from = rc >= 0 ? rc : ct;
      const stopAt = cd.until ? rows.findIndex((r) => r.t > from && r.evs.some((e) => cd.until.includes(e.type))) : -1;
      const r3 = r3Case(stopAt >= 0 ? rows.slice(0, stopAt) : rows, from, recipe, res.name);
      pc.R3 = r3.measured;
      const ms = r3.measured;
      const val = `${ms.stop[0] || ''}${ms.stop[1]} · ${ms.shakePx}px · ${ms.zoom}° · 섬광 ${ms.flash ? ms.flash.a + '/' + ms.flash.f : '-'} · 소리 ${ms.layers}`;
      const want = `${recipe.stop[0] || ''}${recipe.stop[1]} · ${recipe.shake[0]}px · ${recipe.zoom}° · 킥 ${recipe.kick} · 섬광 ${recipe.flash ? recipe.flash[1] + '/' + recipe.flash[2] : '-'}`;
      metrics.push(custom('R3 ' + id, '조리표 ' + def.recipe, val, want + ' ±20%', r3.status, { note: r3.issues.join(', ') }));
      // R4 크기: A·S 티어
      if (recipe.tier === 'A' || recipe.tier === 'S') {
        const hmax = Math.max(0, ...rows.filter((r) => r.t >= ct && r.t <= ct + 60).map((r) => Math.max(r.onoH, r.banH)));
        const need = TB.viewport[1] * (recipe.tier === 'S' ? TB.R4.S : TB.R4.A);
        r4.push({ id, hmax, need, tier: recipe.tier });
      }
    }
    // R5 관중 2단
    if (TB.R5.cases.includes(res.name)) {
      const cr = rows.flatMap((r) => r.logs.filter((x) => x.k === 'crowd' || (x.k === 'sfx' && /^crowd_/.test(x.n))).map((x) => ({ t: r.t, n: x.n })));
      // 결과 틱: 접촉 사건(골·캐치·쳐냄·골대·아까운 슛). shot_over 는 슛 뒤 공이 벽·골대·그물에 닿은 틱
      let rt = ct;
      if (res.name === 'shot_over') { const w = rows.find((r) => r.t > ct && r.evs.some((e) => ['ballWall', 'ballPost', 'net', 'goal', 'save'].includes(e.type))); rt = w ? w.t : -1; }
      const before = rt >= 0 ? cr.filter((x) => x.t < rt) : [];
      const after = rt >= 0 ? cr.filter((x) => x.t >= rt && x.t <= rt + TB.R5.windowSec * 60) : [];
      const ok = before.length > 0 && after.length > 0;
      r5.push({ id, ok, before: before.map((x) => x.n), after: after.map((x) => x.n) });
      pc.R5 = { before: before.map((x) => x.n), after: after.map((x) => x.n) };
    }
    // R6 골 정지 프레임. 카메라는 뛰지 않고 보던 자리에서 다가간다 — 공은 정지가 끝날 때 8 px 이상이고, 그동안 작아지지 않는다
    if (res.name === 'goal') {
      const fr = rows.filter((r) => r.t >= ct && r.hs > 0).slice(0, 15);
      const W = TB.viewport[0]; const H = TB.viewport[1];
      const inV = (p) => p && p.x >= 0 && p.x <= W && p.y >= 0 && p.y <= H;
      const good = fr.filter((r) => inV(r.ball) && (inV(r.net) || inV(r.netO)));
      const sizes = fr.map((r) => (r.ball ? r.ball.px : 0));
      const ballPx = fr.length ? sizes[sizes.length - 1] : null;
      const grows = sizes.every((x, i) => i === 0 || x >= sizes[i - 1] - 0.3);
      const blend = fr.filter((r) => r.blend).length;
      const stat = !fr.length ? 'FAIL' : good.length === fr.length && ballPx >= TB.R6.ballPx && grows && blend === 0 ? 'PASS' : 'FAIL';
      metrics.push(custom('R6 ' + id, '골 정지 프레임: 공·그물 화면 안 / 공 px (시작→끝) / 블렌드', fr.length ? `${good.length}/${fr.length} · ${sizes[0]}→${ballPx}px · ${blend}` : null, '모두 · 끝 ≥8px · 0', stat, { note: fr.length ? '' : '골 뒤 전역 정지 프레임 없음' }));
    }
    // R7 FOV 안정
    if (!TB.R7.excludeCases.includes(res.name)) {
      const f = rows.map((r) => r.fov).filter((x) => x != null);
      let worst = 0;
      for (let i = 0; i + 1 < f.length; i++) {
        let ch = 0; let dirPrev = 0;
        for (let j = i + 1; j < Math.min(f.length, i + 60); j++) {
          const d = f[j] - f[j - 1]; if (Math.abs(d) < 0.01) continue;
          const s = Math.sign(d); if (dirPrev && s !== dirPrev) ch++; dirPrev = s;
        }
        if (ch > worst) worst = ch;
      }
      fovChanges.push({ id, worst });
    }
    // R8 섬광
    const fl = rows.flatMap((r) => r.logs.filter((x) => x.k === 'flash').map((x) => ({ t: r.t, a: x.a })));
    for (const x of fl) flashes.push({ id, ...x });
    for (const x of fl) { const n = fl.filter((y) => y.t >= x.t && y.t < x.t + 60).length; if (n > flashPerSec) flashPerSec = n; }
    // R9 슛 게이지
    if (cd.charge && res.view === 'diagonal') {
      const ch = rows.filter((r) => r.charge);
      const w = ch.length ? Math.max(...ch.map((r) => r.charge.w)) : null;
      const zoneFrom0 = ch.length ? ch[0].charge.zw > 0 : false;
      const perfEnter = rows.find((r) => r.evs.some((e) => e.type === 'shotCharged' && e.stage === 'perfect'));
      const ching = perfEnter ? perfEnter.logs.some((x) => x.k === 'sfx') : null;
      const overBlink = rows.some((r) => r.charge && r.charge.over);
      pc.R9 = { w, zoneFrom0, perfEnter: perfEnter ? perfEnter.t : null, ching, overBlink };
      if (res.name === 'shot_perfect') {
        metrics.push(custom('R9 width', '슛 게이지 막대 폭', w, '≥' + TB.R9.minWidth + 'px', w != null && w >= TB.R9.minWidth ? 'PASS' : 'FAIL', { unit: 'px' }));
        metrics.push(custom('R9 zone0', '금색 칸이 0f부터 보이는가', zoneFrom0 ? '예' : '아니오', '예', zoneFrom0 ? 'PASS' : 'FAIL'));
        metrics.push(custom('R9 ching', "'칭' 소리 틱 = 퍼펙트 진입 틱", perfEnter ? (ching ? '같음' : '소리 없음') : null, '같음', !perfEnter ? 'n/a — needs shotCharged{stage:perfect}' : ching ? 'PASS' : 'FAIL'));
      }
      if (res.name === 'shot_over') metrics.push(custom('R9 over', '오버 깜빡', overBlink ? '예' : '아니오', '예', overBlink ? 'PASS' : 'FAIL'));
    }
  }
  // 모은 지표
  if (r4.length) for (const x of r4) metrics.push(custom('R4 ' + x.id, `연출 크기 (${x.tier} 티어, 글자·팝업 DOM 높이)`, x.hmax, `≥${x.need.toFixed(0)}px`, x.hmax >= x.need ? 'PASS' : 'FAIL', { unit: 'px', note: x.hmax ? '' : '글자·팝업 없음' }));
  if (r5.length) {
    const okN = r5.filter((x) => x.ok).length;
    metrics.push(custom('R5', '관중 2단 (기대 → 1.5초 안 결과)', okN / r5.length, '100%', okN === r5.length ? 'PASS' : 'FAIL', { unit: 'ratio', note: r5.filter((x) => !x.ok).map((x) => `${x.id}[${x.before.join('+') || '기대 없음'} → ${x.after.join('+') || '결과 없음'}]`).join(', ') }));
  }
  if (fovChanges.length) {
    const w = Math.max(...fovChanges.map((x) => x.worst));
    metrics.push(custom('R7', 'FOV 안정 (60f 창 안 방향 바뀜, 격돌 제외)', w, '≤2', w <= TB.R7.pass[1] ? 'PASS' : 'FAIL', { unit: 'count', note: fovChanges.filter((x) => x.worst > 2).map((x) => `${x.id}:${x.worst}`).join(', ') }));
  }
  {
    const amax = flashes.length ? Math.max(...flashes.map((x) => x.a)) : 0;
    metrics.push(custom('R8', '전체 화면 섬광 세기 최대 / 초당 횟수 최대', `${amax} / ${flashPerSec}`, `≤${TB.R8.maxAlpha} / ≤${TB.R8.maxPerSec}`, amax <= TB.R8.maxAlpha && flashPerSec <= TB.R8.maxPerSec ? 'PASS' : 'FAIL', { note: flashes.filter((x) => x.a > TB.R8.maxAlpha).map((x) => `${x.id}:${x.a}`).join(', ') }));
  }
  if (!flow) metrics.push(custom('R11', '결과 흐름 (버튼 수 · 다시 하기 → 휘슬 · 4단계 소리)', null, '≤2번 · ≤5초 · 4단계', 'n/a — --cases 에 result_flow 없음'));
  else if (flow.err) metrics.push(custom('R11', '결과 흐름 (버튼 수 · 다시 하기 → 휘슬 · 4단계 소리)', null, '≤2번 · ≤5초 · 4단계', 'FAIL', { note: '실행 오류: ' + flow.err }));
  else {
    const ok = flow.presses <= 2 && flow.ms > 0 && flow.ms <= 5000 && flow.stages.length >= 4 && flow.sounds >= 4;
    metrics.push(custom('R11', '결과 흐름 (버튼 수 · 다시 하기 → 휘슬 · 4단계 소리)', `${flow.presses}번 · ${(flow.ms / 1000).toFixed(1)}초 · ${flow.stages.length}단계`, '≤2번 · ≤5초 · 4단계', ok ? 'PASS' : 'FAIL', { note: `박자 ${flow.stages.join('+')} · 소리 ${flow.sounds} · 단추 '${flow.label}'` }));
  }
  // P6 (경고만)
  if (bot) {
    if (bot.err) metrics.push(custom('P6', '사람 지표 봇', null, '소유 p50 ≥3초 · 패스 ≥70%', 'WARN', { note: '봇 실행 오류: ' + bot.err }));
    else {
      const ok = bot.possP50 >= TB.P6.possP50Sec && bot.passRate >= TB.P6.passRate;
      metrics.push(custom('P6', `사람 지표 봇 (${bot.sec}초, 경고만)`, `${bot.possP50 != null ? bot.possP50.toFixed(2) : '-'}초 / ${bot.passRate != null ? (bot.passRate * 100).toFixed(0) : '-'}%`, '≥3초 / ≥70%', ok ? 'PASS' : 'WARN', { note: `소유 ${bot.spells}번 · 패스 ${bot.passDone}/${bot.passes}` }));
    }
  }
  return { metrics, perCase };
}

function describeContact(c) {
  if (c.plane) return 'nearMiss 사건 (공이 골대 밖 골라인을 지남)';
  const f = [c.kinds && 'kind:' + c.kinds.join('|'), c.results && 'result:' + c.results.join('|'), c.sources && 'source:' + c.sources.join('|'), c.stages && 'stage:' + c.stages.join('|'), c.phases && 'phase:' + c.phases.join('|')].filter(Boolean).join(',');
  return c.type + (f ? '{' + f + '}' : '');
}

// ── R11 결과 흐름 (F-38): 주소로 연 짧은 경기(전반 10초) → 결과 화면의 박자 4단계와 소리 → 다시 하기 1번 → 킥오프 휘슬까지 ──
async function runResultFlow(browser, base) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
  try {
    await page.goto(base + '?auto=match&human=1&quality=low&home=kor&away=jpn&pitch=grass&seed=4&half=10&hazards=0&scheme=classic');
    await page.waitForFunction(() => window.__hk && window.__hk.readyState === 'ready' && window.__hk.match, null, { timeout: 90000 });
    await page.mouse.click(5, 5).catch(() => {});
    await page.evaluate(() => {
      const hk = window.__hk; window.__rf = [];
      const au = hk.ctx.audio;
      for (const k of ['play', 'stinger']) { const g = au[k].bind(au); au[k] = (...a) => { window.__rf.push([performance.now(), k, String(a[0])]); return g(...a); }; }
      hk.ctx.bus.on('result:beat', (e) => window.__rf.push([performance.now(), 'beat', e.stage]));
    });
    let shown = false;
    for (let i = 0; i < 80 && !shown; i++) {
      await page.evaluate(() => { try { window.__hk.step(600); } catch { /* 경기가 끝나 장면이 바뀜 */ } });
      shown = await page.evaluate(() => !!document.querySelector('.ui-result'));
      if (!shown) await page.waitForTimeout(100);
    }
    if (!shown) return { err: '결과 화면이 뜨지 않음' };
    // 박자가 끝날 때까지 기다렸다가(최대 5초) 다시 하기
    await page.waitForFunction(() => window.__rf.some((x) => x[1] === 'beat' && x[2] === 'done'), null, { timeout: 5000 }).catch(() => {});
    const label = await page.evaluate(() => { const b = document.querySelector('.ui-result .ui-btn-main'); return b ? b.textContent : ''; });
    let presses = 0;
    const tPress = await page.evaluate(() => performance.now());
    await page.keyboard.press('Enter'); presses++;
    await page.waitForTimeout(150);
    if (await page.evaluate(() => !!document.querySelector('.ui-result'))) { await page.keyboard.press('Enter'); presses++; }
    await page.waitForFunction((tp) => window.__rf.some((x) => x[0] > tp && x[1] === 'play' && x[2] === 'whistle_start'), tPress, { timeout: 8000 }).catch(() => {});
    const log = await page.evaluate(() => window.__rf);
    const w = log.find((x) => x[0] > tPress && x[1] === 'play' && x[2] === 'whistle_start');
    const beats = log.filter((x) => x[1] === 'beat' && x[0] < tPress).map((x) => x[2]);
    const stages = ['stamp', 'count', 'mvp', 'rows'].filter((st) => beats.includes(st));
    // 단계마다 소리 하나 (도장 · 첫 '틱' · 최우수 '쿵' · 기록 줄은 소리 없이 줄만 — 줄의 박자는 도장 뒤 소리 수로 센다)
    const t0 = (log.find((x) => x[1] === 'beat' && x[2] === 'stamp') || [Infinity])[0];
    const sounds = log.filter((x) => (x[1] === 'play' || x[1] === 'stinger') && x[0] >= t0 - 50 && x[0] < tPress).length;
    return { presses, ms: w ? Math.round(w[0] - tPress) : -1, stages, sounds, label };
  } finally { await page.close().catch(() => {}); }
}

// ── P6 봇: .work/feel/pace_play.mjs 방식의 단순 봇 (실시간) ────────────────
async function runBot(browser, base, sec) {
  const page = await browser.newPage({ viewport: { width: 640, height: 360 }, deviceScaleFactor: 1 });
  await page.goto(base + '?auto=match&human=0&quality=low&home=kor&away=fra&pitch=grass&seed=5&half=60&hazards=0&scheme=classic');
  await page.waitForFunction(() => window.__hk && window.__hk.readyState === 'ready' && window.__hk.match, null, { timeout: 90000 });
  await page.mouse.click(5, 5).catch(() => {});
  const held = new Set();
  const setKeys = async (want) => { for (const k of [...held]) if (!want.has(k)) { await page.keyboard.up(k); held.delete(k); } for (const k of want) if (!held.has(k)) { await page.keyboard.down(k); held.add(k); } };
  const tap = async (k) => { await page.keyboard.down(k); await page.waitForTimeout(40); await page.keyboard.up(k); };
  const t0 = Date.now(); let lastSeen = -1;
  let passes = 0; let passDone = 0; const spells = []; let spell = null;
  while ((Date.now() - t0) / 1000 < sec) {
    const s = await page.evaluate((lastSeen) => {
      const hk = window.__hk; const m = hk.match; if (!m) return null;
      const evs = []; for (const e of hk.events || []) if (e.tick > lastSeen) evs.push({ type: e.type, tick: e.tick, by: e.by, team: e.team });
      const T0 = m.teams[0];
      return { tick: m.tick, phase: m.phase, cine: !!m.cine, ctrl: T0.ctrl, hint: T0.hint, owner: m.ball.owner, P: m.players.map((p) => ({ id: p.id, team: p.team, x: p.x, z: p.z, state: p.state, st: p.stateTick, gk: p.isGK })), evs };
    }, lastSeen);
    if (!s) break;
    for (const e of s.evs) {
      if (e.type === 'pass' && s.P[e.by] && s.P[e.by].team === 0) passes++;
      if (e.type === 'passDone' && s.P[e.by] && s.P[e.by].team === 0) passDone++;
    }
    if (s.evs.length) lastSeen = Math.max(lastSeen, ...s.evs.map((e) => e.tick));
    const mine = s.owner != null && s.owner >= 0 && s.owner === s.ctrl;
    if (mine && !spell) spell = { t: s.tick }; else if (!mine && spell) { spells.push((s.tick - spell.t) / 60); spell = null; }
    if (s.phase === 'ended') break;
    if (s.phase !== 'play' || s.cine) { await setKeys(new Set()); await page.waitForTimeout(50); continue; }
    const me = s.P[s.ctrl]; if (!me) { await page.waitForTimeout(50); continue; }
    const want = new Set();
    const dirKeys = (dx, dz) => { const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l; if (dx > 0.38) want.add('KeyD'); if (dx < -0.38) want.add('KeyA'); if (dz > 0.38) want.add('KeyS'); if (dz < -0.38) want.add('KeyW'); };
    const opp = s.P.filter((p) => p.team === 1);
    const mates = s.P.filter((p) => p.team === 0 && p.id !== me.id && !p.gk);
    const nearOpp = Math.min(...opp.map((p) => Math.hypot(p.x - me.x, p.z - me.z)));
    if (mine) {
      const gx = 22 - me.x; const gz = -me.z;
      if (me.state === 'charge') { dirKeys(gx, gz); if (me.st >= BALANCE.shot.sweet.centre - 2) { await setKeys(want); await page.keyboard.up('KeyK'); held.delete('KeyK'); } else { want.add('KeyK'); await setKeys(want); } await page.waitForTimeout(16); continue; }
      if (Math.hypot(gx, gz) < 14 && me.x > 8) { dirKeys(gx, gz); want.add('KeyK'); await setKeys(want); await page.waitForTimeout(30); continue; }
      if (nearOpp < 2.2 && mates.length) {
        const best = mates.filter((p) => p.x > me.x - 2).sort((a, b) => Math.hypot(a.x - me.x, a.z - me.z) - Math.hypot(b.x - me.x, b.z - me.z))[0] || mates[0];
        dirKeys(best.x - me.x, best.z - me.z); await setKeys(want); await tap('KeyJ'); await page.waitForTimeout(60); continue;
      }
      dirKeys(gx, gz * 0.5); await setKeys(want); await page.waitForTimeout(60); continue;
    }
    // 공 쫓기
    const ball = s.owner != null && s.owner >= 0 ? s.P[s.owner] : null;
    const bx = ball ? ball.x : me.x + 1; const bz = ball ? ball.z : me.z;
    dirKeys(bx - me.x, bz - me.z);
    if (ball && ball.team === 1 && Math.hypot(bx - me.x, bz - me.z) < 1.6 && Math.random() < 0.3) { await setKeys(want); await tap('KeyK'); await page.waitForTimeout(80); continue; }
    await setKeys(want); await page.waitForTimeout(60);
  }
  await setKeys(new Set());
  await page.close();
  return { sec, spells: spells.length, possP50: spells.length ? q(spells, 0.5) : null, passes, passDone, passRate: passes ? passDone / passes : null };
}
