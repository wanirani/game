#!/usr/bin/env node
// tools/career/ability_feel.mjs — 도전 모드의 기술이 '글자 하나 · 그림 하나 · 소리 한 묶음 · 반응 하나' 로 보이고 들리는지 (docs/SHOP_SPEC.md 4.4 · 4.7 · 5.8). 담당 gfx-fx.
//
//   node tools/career/ability_feel.mjs [table] [scene] [label] [clash] [special] [match] [cost] [film] [--only ab_phantom,ab_cannon] [--size 1000x609] [--zoom 1.3]
//                                      [--root 폴더] [--base 폴더] [--out 폴더] [--every 4] [--n 9] [--cols 3] [--pw 480] [--dpr 1] [--around 480x300] [--tier 0] [--quality mid]
//
//   table  표: 열두 기술의 글자 · 색 · 그림 · 소리가 서로 다르고 반응이 하나씩인가. 붓글씨 글꼴에 빠진 글자가 없고 100 KB 아래인가 (브라우저 없이)
//   scene  진짜 규칙으로 기술을 하나씩 쓴다: 글자는 하나만 · 제 그림 · 제 소리 · 상대의 몸. 글자가 떠 있는 동안 다른 말이 없는가. 킥오프 뒤에 새로 만든 셰이더 · 버퍼 · 질감이 없는가
//   label  회피 단추의 이름표 넷: 20틱 이상 머무는가, 단추 밖으로 넘치지 않는가 (터치 세 크기 · 키보드 · 패드)
//   clash  말이 겹치기 쉬운 세 순간: 글자가 떠 있을 때 골 · 0.3초 뒤에 오는 '제쳤다' · 24틱 안에 이어 쓴 두 기술
//   special 첫 필살기: 이름이 붓글씨 글꼴에 있고, 쓰는 동안 한 순간에 말이 하나인가 (--out 을 주면 필름도)
//   match  열 명이 모두 기술을 가지고 쉬는 때 없이 쓰는 AI 의 경기를 흘리며 한 순간에 말이 둘이 되는 때를 센다
//          (처음 그려지는 그물의 꼭짓점 차림표 VAO 는 바탕도 첫 그림에서 만든다: cost 가 따로 센다)
//   cost   그림 하나의 그리기 · 프로그램 · 버퍼 · 글쓰기 · 버린 메모리. --base 를 주면 그 판에서 같은 장면(보통 스핀 · 보통 슛)을 번갈아 재고 견준다
//   film   기술마다 --every 틱 간격으로 찍은 --n 장을 한 장의 JPEG 으로 --out 에
// 주지 않으면 table scene label clash special match. 규칙은 진짜 sim 이고 명령만 넣는다: 장면은 아래 STAGE.

import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i < 0 ? d : args.splice(i, 2)[1]; };
const ROOT = path.resolve(opt('--root', path.join(HERE, '../..'))), BASE = opt('--base', ''), OUT = opt('--out', '');
const SIZE = opt('--size', '1000x609'), ZOOM = opt('--zoom', '1.3'), ONLY = opt('--only', ''), DPR = +opt('--dpr', 1), QUALITY = opt('--quality', 'mid'), TIER = +opt('--tier', 0);
const EVERY = +opt('--every', 4), N = +opt('--n', 9), COLS = +opt('--cols', 3), PW = +opt('--pw', 480), AROUND = opt('--around', ''), PAIRS = +opt('--pairs', 2);
const want = args.length ? args : ['table', 'scene', 'label', 'clash', 'special', 'match'];
const load = (p, root = ROOT) => import(pathToFileURL(path.join(root, p)).href);
const { ABILITIES, AB_MOVE } = await load('src/data/abilities.js');
const { AB_SHOW, AB_WORD } = await load('src/data/ability_show.js');
const list = ONLY ? ONLY.split(',') : ABILITIES.map((a) => a.id);
let bad = 0;
const ok = (id, pass, note = '') => { if (!pass) bad++; console.log(`${pass ? 'PASS' : 'FAIL'} ${id}${note ? '  ' + note : ''}`); };

// ── 표 ───────────────────────────────────────────────────────────────────────

/** woff2 글꼴의 글자표 (cmap) → Set. 파이썬 없이 읽는다: 표의 차례는 WOFF2 의 머리글, 글자표는 모양 4 와 12 */
function cmapOf(file) {
  const b = fs.readFileSync(file), n = b.readUInt16BE(12), size = b.readUInt32BE(20);
  let p = 48;
  const num = () => { let v = 0; for (let i = 0; i < 5; i++) { const c = b[p++]; v = v * 128 + (c & 127); if (!(c & 128)) break; } return v; };
  const tabs = [];
  for (let i = 0; i < n; i++) {
    const f = b[p++], id = f & 63, ver = f >> 6;
    let tag = id;
    if (id === 63) { tag = b.toString('latin1', p, p + 4); p += 4; }
    let len = num();
    if ((id === 10 || id === 11) ? ver === 0 : ver !== 0) len = num();                  // glyf · loca 만 0 이 '바꾼 꼴' 이다
    tabs.push([tag, len]);
  }
  const raw = zlib.brotliDecompressSync(b.subarray(p, p + size));
  let at = 0, c = null;
  for (const [tag, len] of tabs) { if (tag === 0 || tag === 'cmap') c = raw.subarray(at, at + len); at += len; }
  const out = new Set();
  for (let i = 0, k = c.readUInt16BE(2); i < k; i++) {
    const s = c.subarray(c.readUInt32BE(4 + i * 8 + 4)), kind = s.readUInt16BE(0);
    if (kind === 12) for (let g = 0, m = s.readUInt32BE(12); g < m; g++) for (let u = s.readUInt32BE(16 + g * 12), z = s.readUInt32BE(20 + g * 12); u <= z; u++) out.add(u);
    if (kind === 4) {
      const seg = s.readUInt16BE(6) / 2;
      for (let g = 0; g < seg; g++) {
        const end = s.readUInt16BE(14 + g * 2), start = s.readUInt16BE(16 + seg * 2 + g * 2), delta = s.readUInt16BE(16 + seg * 4 + g * 2), ro = s.readUInt16BE(16 + seg * 6 + g * 2);
        for (let u = start; u <= end && u < 0xffff; u++) if ((ro ? s.readUInt16BE(16 + seg * 6 + g * 2 + ro + (u - start) * 2) : (u + delta) & 0xffff) !== 0) out.add(u);
      }
    }
  }
  return out;
}

async function table() {
  const miss = [], once = (what, f) => { const seen = new Map(); for (const a of ABILITIES) { const v = f(a, AB_SHOW[a.id]); if (v == null || v === '') miss.push(`${a.id}: ${what} 없음`); else if (seen.has(v)) miss.push(`${a.id} · ${seen.get(v)}: ${what} 이 같음`); seen.set(v, a.id); } };
  once('글자', (a) => a.word); once('색', (a) => a.color.toLowerCase());
  once('그림', (a, S) => (S.trace === 'ball' ? 'ball ' + JSON.stringify(S.path) : S.trace));
  once('소리', (a, S) => S.snd.map((s) => [s.n, s.pitch || 1, s.on].join('/')).join(' '));
  for (const a of ABILITIES) {
    const S = AB_SHOW[a.id];
    if (!(S.react > 0) && !S.zoom && !['ab_burst', 'ab_banana', 'ab_knuckle'].includes(a.id)) miss.push(a.id + ': 반응이 없음');      // 치고 달리기는 상대가 없고, 바나나 · 무회전은 골키퍼가 늦는다 (sim 의 b.shot.read · 휜 길)
    if (S.snd.length > 3) miss.push(a.id + ': 소리가 셋을 넘음');
  }
  ok('TABLE-one-each', !miss.length, miss.length ? miss.join(' | ') : '기술 12개: 글자 · 색 · 그림 · 소리가 모두 다르다');
  const { collectText } = await load('tools/pipeline/brush_font.mjs');
  const file = path.join(ROOT, 'assets/fonts/brush.woff2'), have = cmapOf(file), size = fs.statSync(file).size;
  const { chars } = await collectText({});
  const lost = [...chars].filter((c) => !have.has(c.codePointAt(0)));
  ok('TABLE-font', !lost.length && size <= 102400 && have.size > 200, `붓글씨 글꼴 ${(size / 1024).toFixed(1)} KB · 글자 ${have.size}개 · 빠진 글자 ${lost.length}${lost.length ? ' ' + lost.join('') : ''}`);
}

// ── 브라우저 ──────────────────────────────────────────────────────────────────

/** 페이지 앞: 그리기는 명령만 (꼭짓점 하나), 만드는 일과 쓰는 일을 센다 */
function hookGL(real) {
  const S = window.__n = { on: false, n: {}, made: [], pics: [] };
  const P = WebGL2RenderingContext.prototype, add = (k, v = 1) => { if (S.on) S.n[k] = (S.n[k] || 0) + v; };
  for (const [k, i] of [['drawElements', 1], ['drawArrays', 2], ['drawElementsInstanced', 1], ['drawArraysInstanced', 2]]) { const f = P[k]; P[k] = function (...a) { add('그리기'); if (!real) { a[i] = 1; if (k.endsWith('Instanced')) a[4 - (i === 2 ? 1 : 0)] = 1; } return f.apply(this, a); }; }
  for (const [k, n] of [['useProgram', '프로그램'], ['bufferSubData', '버퍼'], ['bufferData', '버퍼'], ['texSubImage2D', '질감 올림']]) { const f = P[k]; P[k] = function (...a) { add(n); return f.apply(this, a); }; }
  for (const k of ['createProgram', 'createShader', 'createBuffer', 'createTexture', 'createVertexArray', 'createFramebuffer', 'texImage2D']) { const f = P[k]; P[k] = function (...a) { if (S.on) { if (k === 'createVertexArray') add('VAO'); else { add('새로 만듦'); S.made.push(k); } if (window.__trace) console.error('MADE ' + k + ' [' + (window.__obj || '') + '] ' + new Error().stack.split('\n').slice(2, 14).map((x) => x.trim().replace(/https?:\/\/[^/]*\//, '')).join(' < ')); } return f.apply(this, a); }; }
  addEventListener('DOMContentLoaded', () => { new MutationObserver((l) => add('글쓰기', l.length)).observe(document.documentElement, { attributes: true, childList: true, characterData: true, subtree: true }); });
}

/** 페이지 안: 도전 모드의 경기를 열고 장면 도구를 건다 */
async function openMatch({ touch, tier, half, all, slot, sp }) {
  const S = await import('/src/career/state.js'), T = await import('/src/career/transfer.js'), M = await import('/src/career/match.js'), L = await import('/src/data/career/leagues.js');
  const d = S.presetDraft('striker'); d.name = '한가온'; d.nameEn = 'HANGAON';
  const st = T.joinClub(S.createCareer(d, 'browse'), L.clubsOf('kr_l6')[2]).state, it = M.kickoff(st).intent, C = it.context.career;
  it.config.humans = [{ team: 0, device: touch ? 'touch' : 'kb' }];
  it.config.options.intro = false; it.config.halfSeconds = half;
  if (tier) Object.assign(it.context.venue, { tier, crowd: [30, 300, 900, 2500][tier] });
  const mine = [['ab_cannon', 1], ['ab_phantom', 1], ['ab_cut', 1]];
  if (all) { const rows = all; [...it.config.home.lineup, ...it.config.away.lineup].forEach((r, i) => { if (i % 5) r.abil = rows[i % rows.length]; }); } else it.config.home.lineup[C.mySlot].abil = mine;
  if (sp) Object.assign(it.config.home.lineup[C.mySlot], { specials: { [sp.split('_')[1]]: sp }, spPow: { [sp.split('_')[1]]: 62 } });
  C.spon = 'boot_e'; C.wear = { brand: ['boot_e'] }; C.teach = { id: 'T01', need: 20, have: 12 }; C.abil = mine.map((x) => x[0]); C.abilUse = Object.fromEntries(C.abil.map((id) => [id, 4]));
  const W = window.__f = { my: C.mySlot, err: null, act: null, seen: [], snd: [], slot };
  window.__hk.ctx.scenes.go('match', structuredClone(it)).catch((e) => { W.err = String((e && e.stack) || e); });
}

function inPage() {
  const hk = window.__hk, ctx = hk.ctx, W = window.__f, E = Math.PI / 2, my = W.my, m = () => hk.match;
  ctx.settings.stickFrame = 'world';
  // 명령: 장면이 정한다 (경기장 좌표)
  const I = ctx.input, s0 = I.sample;
  I.sample = (d) => { const c = s0(d); if (W.act) Object.assign(c, { mx: 0, mz: 0, a: false, b: false, c: false, s: false, lob: false, through: false, sprint: false }, W.act(m()) || {}); return c; };
  // 소리: 이름만 적는다
  const A = ctx.audio, p0 = A.play;
  A.play = function (n, o) { W.snd.push([m() ? m().tick : 0, n, (o && o.pitch) || 1]); return p0.call(this, n, o); };
  const put = (id, x, z, yaw, v = 0) => { const p = m().players[id]; p.x = p.px = x; p.z = p.pz = z; p.yaw = p.pyaw = yaw; p.vx = Math.sin(yaw) * v; p.vz = Math.cos(yaw) * v; p.speed = v; m().core.pl[id].tyaw = yaw; };
  const loose = (o) => { const b = m().ball; for (const p of m().players) p.hasBall = false; Object.assign(b, { owner: -1, mode: 'free', y: 0.11, vy: 0, wx: 0, wy: 0, wz: 0, grounded: true, spin: 0 }, o); };
  const near = (id) => { const o = m().players[id], me = m().players[my]; return Math.hypot(o.x - me.x, o.z - me.z); };
  W.put = put;
  W.calm = async () => { W.act = () => ({}); return hk.stepUntil((q) => q.phase === 'play' && !q.cine, 1500); };

  const FOE = 6, MATE = [1, 2, 3, 4].find((i) => i !== my);
  /** 기술 하나의 장면 (STAGE): 자리를 놓고 틱마다의 명령을 정한다 */
  W.stage = async (id, lv = 1) => {
    W.act = () => ({});
    if (m().simTick > 90) await hk.stepUntil(() => false, 75);                                   // 앞 장면의 휘청 · 넘어짐이 끝나고 떠 있던 말이 걷힐 때까지
    await W.calm();
    const q = m(), me = q.players[my], P = q.players, X = { ab_long: 0.5, ab_knuckle: 1, ab_head: 11, ab_cannon: 6, ab_banana: 6, ab_cut: 1.6, ab_through: -4 }[id] ?? 2, Z = 1;
    const drib = ['ab_phantom', 'ab_step', 'ab_roulette'].includes(id), shot = ['ab_cannon', 'ab_banana', 'ab_knuckle', 'ab_long'].includes(id);
    for (const p of P) if (!p.isGK && p.id !== my && p.id !== FOE) put(p.id, p.team ? -14 : -12, (p.id % 5) * 3 - 7, E);
    put(my, X, Z, E, id === 'ab_cut' || id === 'ab_head' ? 0 : id === 'ab_clean' ? 5 : 6);
    put(FOE, drib ? X + 4.6 : id === 'ab_burst' ? X - 5 : id === 'ab_clean' ? X + 4.4 : id === 'ab_cut' ? 8 : id === 'ab_head' ? X + 0.9 : id === 'ab_through' ? X + 7 : X - 4, drib ? Z + 0.15 : id === 'ab_burst' ? Z + 2 : id === 'ab_clean' || id === 'ab_cut' ? Z + (id === 'ab_cut' ? -0.35 : 0.2) : id === 'ab_head' ? Z - 0.5 : id === 'ab_through' ? Z + 0.4 : Z + 4, shot || id === 'ab_burst' ? E : -E, id === 'ab_clean' ? 3 : 0);
    if (id === 'ab_through') put(MATE, X + 9, Z + 4.5, E, 4);
    if (me.d.ab !== undefined) me.d.ab = { [id]: lv };
    const pl = q.core.pl[my];
    if (pl.abCd !== undefined) { pl.abCd = 0; pl.abHT = -999; q.core.abSlowAt = -9999; for (const o of q.core.pl) { o.abSeen = ''; o.abSeenT = -99999; } }
    me.cdSpin = 0; me.stamina = 100; me.reacq = 0;
    W.seen.length = 0; W.snd.length = 0;
    W.act = () => ({});
    if (id === 'ab_head') hk.scenario({ type: 'ball', x: X + 0.3, y: 2.1 - 2.8 + 40 / 9, z: Z - 20 / 3, vx: 0, vy: 4.2, vz: 10 });
    else hk.scenario({ type: 'give', player: id === 'ab_clean' || id === 'ab_cut' ? FOE : my });
    if (id === 'ab_cut') { await hk.step(1); loose({ x: 7.2, z: Z - 0.35, vx: -14, vz: 0, wz: 127, lastTouch: FOE, lastTouchTeam: 1 }); q.ball.pass = { from: FOE, to: -1, kind: 'ground', tx: -10, tz: Z, tick: q.simTick, near: 0 }; P[FOE].reacq = 30; }
    ctx.camera.resync(q);
    let t = 0, go = -1, said = false;
    W.act = () => {
      t++;
      if (t < 4 && pl.abCd) pl.abCd = 0;                                                         // 앞 장면의 질주가 공을 옮기는 틱에야 끝나 쉬는 때를 새로 걸 수 있다
      const b = q.ball;
      if (drib) {
        const o = P[FOE], d = near(FOE);
        if (go < 0 && d < 3.1) { go = t; o.buf.b = 10; }                                       // 상대가 슬라이딩으로 덤빈다
        if (o.state === 'slide' && o.act && o.stateTick < 6) { o.act.dx = (me.x - o.x) / d; o.act.dz = (me.z - o.z) / d; o.yaw = Math.atan2(o.act.dx, o.act.dz); }
        return { mx: 1, sprint: true, c: go > 0 && t >= go + 1 && t < go + 5 };
      }
      if (id === 'ab_burst') return { mx: 1, sprint: true, c: t >= 8 && t < 12 };
      if (shot) {
        if (me.state === 'charge' && me.act && me.stateTick >= Math.floor((me.act.perfectFrom + me.act.perfectTo) / 2) - 2) said = true;
        return { mx: 1, mz: id === 'ab_banana' ? 0.35 : 0.12, b: t > 3 && !said, c: id === 'ab_banana' && me.state === 'charge' && me.stateTick > 14 && me.stateTick < 18 };
      }
      if (id === 'ab_through') return { mx: 0.9, mz: 0.43, sprint: true, through: t > 3 && t < 8 };
      if (id === 'ab_clean') { const d = Math.hypot(b.x - me.x, b.z - me.z); if (go < 0 && d < 3.4 && t > 4) go = t; return { mx: Math.sign(b.x - me.x) || 1, mz: (b.z - me.z) * 0.5, sprint: true, lob: go > 0 && t < go + 4 }; }
      if (id === 'ab_head') return { b: t > 23 && t < 27 };
      return {};
    };
    return { x: X, z: Z };
  };

  const shown = (e) => { if (!e.textContent.trim() || !e.getClientRects().length) return false; for (let n = e; n && n !== document.body; n = n.parentElement) { const s = getComputedStyle(n); if (s.visibility === 'hidden' || +s.opacity < 0.12) return false; } return true; };
  const WORDS = '.fx2d-ono, .nt-alert, .nt-sp, .nt-comm, .nt-pop, .nt-chain, .hud-banner, .hud-combo, .hud-move, .hud-mis-say, .hud-mis-coin, .nt-golden, .nt-goal';
  /** 지금 화면에 떠 있는 말 (점수판 · 단추 · 미션 줄처럼 늘 서 있는 것은 빼고) */
  // 들어오는 움직임(WAAPI)은 벽시계로 흐른다: 그리지 않고 빨리 돌리면 아직 투명해서 '없는 말' 로 세게 된다. 재기 전에 끝까지 보낸다
  const settle = () => { for (const a of document.getAnimations()) { const e = a.effect && a.effect.getComputedTiming(); if (e && Number.isFinite(e.endTime)) try { a.finish(); } catch { /* 끝이 없는 것 */ } } };
  W.words = () => (settle(), [...document.querySelectorAll(WORDS)]).filter(shown).map((e) => e.className.split(' ').find((c) => /^(fx2d|nt|hud)-/.test(c) && c !== 'hud-popup') + ':' + e.textContent.trim());
  W.brush = () => [...document.querySelectorAll('.fx2d-ono')].filter(shown).map((e) => e.textContent);
  /** 이 틱의 기술 자국: 땅과 공중의 것, 또는 공이 간 길이 기술의 색을 입었는가 */
  W.trace = (c1) => { const F = ctx.fx.feel.ability, p = ctx.chars.path; return F.trace || (p && p.paths && p.paths.some((q) => q.used && q.look && q.look.c1 === c1) ? 'ball' : ''); };
  const s1 = ctx.ui.mission, st = s1 && s1.step.bind(s1);
  if (s1) s1.step = (q) => { for (const e of q.events) W.seen.push({ ...e, tick: q.tick }); st(q); };
}

async function browserOf() {
  const { chromium } = createRequire('/opt/')('playwright');
  return chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required', '--enable-precise-memory-info', '--js-flags=--expose-gc'] });
}

/** 경기가 열린 페이지 하나 */
async function open(browser, { root = ROOT, size = SIZE.split(',')[0], touch = true, real = false, dpr = 1, all = null, half = 300, quality = QUALITY, zoom = ZOOM, tier = TIER, sp = '' } = {}) {
  const { startServer } = await load('tools/serve.mjs');
  const srv = await startServer({ port: 0, root, quiet: true });
  const [width, height] = size.split('x').map(Number);
  const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: dpr, hasTouch: touch });
  const page = await ctx.newPage();
  page.setDefaultTimeout(180000);
  const errs = [];
  page.on('console', (q) => { if (q.type() === 'error') errs.push(q.text().slice(0, 1500)); });
  page.on('pageerror', (e) => errs.push((e.stack || e.message).slice(0, 400)));
  await page.addInitScript(hookGL, real);
  if (process.env.TRACE) await page.addInitScript(() => { window.__trace = true; });
  await page.goto(`${srv.url.replace(/\/$/, '')}/?scene=uilab&quality=${quality}&seed=1&textzoom=${zoom}${touch ? '&touch=1' : ''}`);
  await page.waitForFunction(() => window.__hk && document.documentElement.dataset.hk === 'ready');
  await page.evaluate(openMatch, { touch, tier, half, all, sp });
  await page.waitForFunction(() => (window.__f && window.__f.err) || (window.__hk.match && window.__hk.ctx.loop && window.__hk.ctx.loop.frameNo > 2));
  const err = await page.evaluate(() => window.__f.err);
  if (err) throw new Error(err);
  await page.waitForTimeout(1500);
  await page.evaluate(() => window.__hk.step(1));
  await page.evaluate(async () => { const a = window.__hk.ctx.audio; await a.unlock(); });               // 소리의 이름은 소리 층이 깨어 있을 때만 난다
  await page.waitForTimeout(600);
  await page.evaluate(inPage);
  if (process.env.TRACE) await page.evaluate(() => { const r = window.__hk.ctx.stage.renderer, f = r.renderBufferDirect; r.renderBufferDirect = function (cam, sc, g, mat, o, gr) { window.__obj = `${o.name || o.type}/${o.parent && o.parent.name} mat ${mat.name || mat.type} side ${mat.side} geo ${g.name || g.type} ${g.id} prog`; return f.call(this, cam, sc, g, mat, o, gr); }; });
  await page.evaluate(() => window.__f.calm());
  return { page, ctx, errs, close: async () => { await ctx.close(); await srv.close?.(); } };
}

// ── 장면 ─────────────────────────────────────────────────────────────────────

/** 기술의 글자가 뜨는 때 (ability_show.js 의 say) 와 견줄 사건 */
const VICTIM = { ab_phantom: ['stagger'], ab_step: ['stagger'], ab_roulette: ['stagger'] };

async function scene(browser, size) {
  const S = await open(browser, { size });
  for (const id of list) {
    const A = ABILITIES.find((a) => a.id === id), show = AB_SHOW[id];
    await S.page.evaluate(({ id }) => window.__f.stage(id), { id });
    const r = await S.page.evaluate(async ({ id, c1 }) => {
      const hk = window.__hk, W = window.__f, FOE = 6, out = { at: -1, rows: [], foe: [], foe0: '' };
      window.__n.made.length = 0; window.__n.on = true;
      let k = 0;
      await hk.stepUntil((m) => {
        if (out.at < 0 && W.seen.some((e) => e.type === 'ability' && e.id === id && e.stage === 'start')) out.at = m.tick;
        if (out.at >= 0) { k++; out.rows.push([m.tick, W.words(), W.trace(c1)]); const s = m.players[FOE].state; if (out.foe[out.foe.length - 1] !== s) out.foe.push(s); }
        return k >= 70;
      }, 190);
      window.__n.on = false; W.act = null;
      out.seen = W.seen.filter((e) => ['ability', 'beat', 'goal', 'knockdown', 'steal', 'save'].includes(e.type)).map((e) => `${e.tick - out.at}:${e.type === 'ability' ? e.stage + (e.grade ? '/' + e.grade : '') + (e.ok ? '+' : '') : e.type}`);
      out.goal = (W.seen.find((e) => e.type === 'goal') || {}).tick ?? 1e9;
      out.snd = W.snd.filter((s) => s[0] >= out.at).map((s) => [s[0] - out.at, s[1], s[2]]);
      out.made = window.__n.made.slice();
      return out;
    }, { id, c1: show.path ? show.path.c1 : '' });
    if (r.at < 0) { ok('SCENE-' + id, false, '기술이 나오지 않음 ' + r.seen.join(' ')); continue; }
    const miss = [], up = r.rows.filter(([, w]) => w.some((x) => x === 'fx2d-ono:' + A.word));
    const first = up.length ? up[0][0] - r.at : -1, last = up.length ? up[up.length - 1][0] - r.at : -1;
    if (!up.length) miss.push('글자가 없음');
    else if (up.length < AB_WORD.ticks * 0.7 && r.goal > up[up.length - 1][0] + 2 || up.length > AB_WORD.ticks + 14) miss.push(`글자가 ${up.length}틱`);
    const brushes = new Set(r.rows.flatMap(([, w]) => w.filter((x) => x.startsWith('fx2d-ono:'))));
    const two = up.filter(([t, w]) => w.length > 1 && t - up[0][0] > 7 && t < r.goal);                       // 물러나는 말은 7틱 안에 걷힌다
    if (two.length) miss.push(`말이 둘 ${two.length}틱: ${two[0][1].join(' + ')}`);
    if ([...brushes].some((b) => b !== 'fx2d-ono:' + A.word) && r.rows.some(([, w]) => w.filter((x) => x.startsWith('fx2d-ono:')).length > 1)) miss.push('붓글씨가 둘');
    const kind = show.trace, tr = r.rows.filter(([, , t]) => t === kind).length;
    if (kind !== 'copy' && kind !== 'air' && tr < 8) miss.push(`그림 ${kind} 이 ${tr}틱`);
    for (const s of show.snd) if (!s.unless && !r.snd.some((q) => q[1] === s.n && Math.abs(q[2] - (s.pitch || 1)) < 0.011)) miss.push('소리 없음 ' + s.n);
    for (const s of show.snd) if (s.unless && !r.snd.some((q) => q[1] === s.n || q[1] === s.unless)) miss.push('소리 없음 ' + s.n);
    if (r.snd.some((q) => q[1] === 'beat')) miss.push("'제쳤다' 의 소리가 겹침");
    if (VICTIM[id] && !r.foe.some((s) => VICTIM[id].includes(s))) miss.push('상대가 휘청이지 않음 ' + r.foe.join('>'));
    if (r.made.length) miss.push('킥오프 뒤에 만듦 ' + [...new Set(r.made)].join(','));
    ok('SCENE-' + id, !miss.length, `${size} "${A.word}" ${first}–${last}틱 · ${kind}${kind === 'copy' || kind === 'air' ? '' : ' ' + tr + '틱'} · 소리 ${[...new Set(r.snd.filter((q) => q[0] <= 30 && !/^(step|foot|touch$|crowd_(murmur|bed))/.test(q[1])).map((q) => q[1]))].slice(0, 7).join(' ')} · 상대 ${r.foe.join('>')} · ${r.seen.join(' ')}${miss.length ? ' | ' + miss.join(' | ') : ''}`);
  }
  if (S.errs.length) ok('SCENE-errors', false, [...new Set(S.errs)].slice(0, 4).join(' | '));
  await S.close();
}

// ── 단추의 이름표 ─────────────────────────────────────────────────────────────

async function label(browser) {
  for (const [size, touch, name] of [['1000x609', true, '접은 화면'], ['1000x755', true, '펼친 화면'], ['844x390', true, '전화기'], ['1280x720', false, '키보드']]) {
    const S = await open(browser, { size, touch, zoom: touch ? ZOOM : '1' });
    const miss = [], note = [];
    for (const A of ABILITIES.filter((a) => a.tag && (!ONLY || list.includes(a.id)))) {
      const r = await S.page.evaluate(async ({ id, tag, touch, hold }) => {
        const hk = window.__hk, W = window.__f, q = hk.match, FOE = 6;
        await W.stage(id);
        if (id !== 'ab_burst') { const me = q.players[W.my]; W.put(FOE, me.x + 3, me.z + 0.2, -Math.PI / 2); }      // 이름표는 앞 4 m 안에 상대가 있을 때 선다
        W.act = () => ({ mx: 1, sprint: id === 'ab_burst' });
        if (!touch) hk.ctx.ui.hud.help.capsUntil = Infinity;                                       // 키보드 · 패드의 안내 줄은 경기의 첫 몇 초와 연습에서만 선다: 그때처럼 세워 둔다
        const box = () => (touch ? document.querySelector('.tp-btn-c .tp-btn-face') : null);
        const texts = () => (touch ? [document.querySelector('.tp-btn-c .tp-btn-label')] : [document.querySelector('.hud-hint-c .hud-label')]).filter((e) => e && e.textContent.trim() === tag && e.getClientRects().length);
        const out = { on: 0, over: 0, run: 0, best: 0, gone: -1 };
        let left = -1, at = -1;
        await hk.stepUntil((m) => {
          at++;
          if (left < 0 && out.on >= 3 && id !== 'ab_roulette') { if (id === 'ab_burst') W.act = () => ({}); else W.put(FOE, m.players[W.my].x - 6, 6, 0); left = at; }      // 상대가 사라진다: 이름표는 그래도 머문다
          const T = texts();
          if (T.length) {
            out.on++; out.run++; out.best = Math.max(out.best, out.run); if (left >= 0) out.gone = at - left;
            const e = T[0], a = e.getBoundingClientRect(), b = box() && box().getBoundingClientRect();
            if (e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline') out.over = e.scrollWidth - e.clientWidth;
            if (b && (a.left < b.left - 0.5 || a.right > b.right + 0.5 || a.top < b.top - 0.5 || a.bottom > b.bottom + 0.5)) out.over = Math.max(out.over, b.left - a.left, a.right - b.right);
            out.w = Math.round(a.width); out.bw = b ? Math.round(b.width) : 0; out.px = parseFloat(getComputedStyle(e).fontSize);
          } else out.run = 0;
          return at >= 80;
        }, 100);
        W.act = null;
        return out;
      }, { id: A.id, tag: A.tag, touch, hold: AB_MOVE.label.hold });
      if (!r.on) miss.push(`${A.tag}: 나오지 않음`);
      else if (r.best < AB_MOVE.label.hold) miss.push(`${A.tag}: ${r.best}틱`);
      if (r.over > 0) miss.push(`${A.tag}: 넘침 ${r.over.toFixed(1)}px`);
      note.push(`${A.tag} ${r.best}틱 (상대가 사라진 뒤 ${r.gone}틱까지, 글자 ${r.px}px${touch ? `, 폭 ${r.w}/${r.bw}px` : ''})`);
    }
    ok('LABEL-' + size + (touch ? '' : '-kb'), !miss.length, `${name}: ${note.join(' · ')}${miss.length ? ' | ' + miss.join(' | ') : ''}`);
    await S.close();
  }
}

// ── 겹치기 쉬운 순간 ──────────────────────────────────────────────────────────

async function clash(browser) {
  const S = await open(browser, {});
  // 1) 골문 앞의 무쇠 발등: 글자가 떠 있는 동안 골이 난다. 큰 '골!!' 이 서기 전에 기술의 글자는 걷힌다
  await S.page.evaluate(() => window.__f.stage('ab_cannon'));
  const goal = await S.page.evaluate(async () => {
    const hk = window.__hk, W = window.__f, out = { at: -1, goal: -1, both: 0, left: 0, max: 0, ex: '' };
    W.put(W.my, 17.4, 0.4, Math.PI / 2, 0); W.put(5, 19, 8, -Math.PI / 2); hk.scenario({ type: 'give', player: W.my });
    let g = -1;
    await hk.stepUntil((m) => {
      if (out.at < 0 && W.seen.some((e) => e.type === 'ability' && e.stage === 'start')) out.at = m.tick;
      if (g < 0 && W.seen.some((e) => e.type === 'goal')) { g = m.tick; out.goal = g - out.at; }
      if (g >= 0) {
        const w = W.words(), b = w.some((x) => x === 'fx2d-ono:쾅!'), big = w.some((x) => /골/.test(x));
        if (b) out.left = m.tick - g;
        if (b && big && m.tick - g > 7) { out.both++; out.ex = w.join(' + '); }
      }
      return g >= 0 && m.tick - g > 40;
    }, 200);
    W.act = null;
    return out;
  });
  ok('CLASH-goal', goal.at >= 0 && goal.goal >= 0 && goal.goal < 24 && goal.both === 0 && goal.left <= 8, `글자 뒤 ${goal.goal}틱에 골 · 기술의 글자는 ${goal.left}틱 더 보이고 걷힘 · 골의 글자와 겹친 틱 ${goal.both}${goal.ex ? ' | ' + goal.ex : ''}`);
  await S.page.evaluate(() => window.__hk.stepUntil((m) => m.phase === 'play' && !m.cine, 1500));
  // 2) 3) 사건을 넣어서: 규칙이 내는 것과 같은 꼴, 같은 차례
  await S.page.evaluate(() => window.__f.stage('ab_phantom'));
  const r = await S.page.evaluate(async () => {
    const hk = window.__hk, W = window.__f, ctx = hk.ctx, my = W.my, mods = [ctx.chars, ctx.fx, ctx.camera, ctx.ui.hud, ctx.audio];
    const send = (m, evs) => { const was = m.events; m.events = evs.map((e) => ({ tick: m.tick, x: m.players[my].x, y: 1, z: m.players[my].z, by: my, ...e })); for (const e of m.events) for (const o of mods) o.onEvent(e, m); m.events = was; };
    const ab = (id, stage, o = {}) => ({ type: 'ability', id, stage, victim: -1, grade: '', ok: false, hum: true, ...o });
    const run = async (plan) => {
      W.act = () => ({}); await hk.stepUntil(() => false, 90); W.snd.length = 0;
      const out = { max: 0, brush: [], words: 0, sound: [] };
      let t = 0;
      await hk.stepUntil((m) => {
        if (plan[t]) send(m, plan[t](m));
        else if (t > 1) { const b = W.brush(), w = W.words(); out.max = Math.max(out.max, b.length); if (t > 9 && b.length) out.words = Math.max(out.words, w.length); const k = b.join('+'); if (k && out.brush[out.brush.length - 1] !== k) out.brush.push(k); }
        return ++t > 70;
      }, 100);
      out.sound = W.snd.map((q) => q[1]);
      return out;
    };
    const beat = await run({ 2: () => [ab('ab_phantom', 'start')], 8: () => [ab('ab_phantom', 'hit', { victim: 6, grade: 'perfect' })], 20: () => [ab('ab_phantom', 'end', { grade: 'perfect', ok: true })], 23: () => [{ type: 'beat', victim: 6, how: 'dribble' }] });
    const two = await run({ 2: () => [ab('ab_phantom', 'start')], 8: () => [ab('ab_phantom', 'hit', { victim: 6, grade: 'perfect' })], 20: (m) => { const was = m.ball.shot; m.ball.shot = { by: my, team: 0, onTarget: true }; setTimeout(() => { m.ball.shot = was; }, 0); return [ab('ab_cannon', 'start'), ab('ab_cannon', 'hit'), ab('ab_cannon', 'end', { ok: true })]; } });
    // 골 사건은 그림에만 넣는다 (점수판과 축하는 진짜 골에서 1) 이 본다): 다섯 틱 안에 걷히는가
    W.act = () => ({}); await hk.stepUntil(() => false, 60);
    let t = 0, gone = -1;
    await hk.stepUntil((m) => {
      if (t === 2) send(m, [ab('ab_phantom', 'start'), ab('ab_phantom', 'hit', { victim: 6, grade: 'perfect' })]);
      if (t === 8) ctx.fx.feel.onEvent({ type: 'goal', by: my, team: 0, kind: 'normal', cls: 'goal', x: 20, y: 1, z: 0, tick: m.tick }, m);
      if (t > 8 && gone < 0 && !W.brush().includes('팬텀!')) gone = t - 8;
      return ++t > 40;
    }, 60);
    W.act = null;
    return { beat, two, gone };
  });
  ok('CLASH-beat', r.beat.max === 1 && r.beat.brush.join() === '팬텀!' && r.beat.words <= 1 && !r.beat.sound.includes('beat'), `팬텀! 15틱 뒤의 '제쳤다': 글자 ${r.beat.brush.join(' → ')} · 한 번에 ${r.beat.max}개 · 다른 말 ${r.beat.words - 1}`);
  ok('CLASH-two', r.two.max === 1 && r.two.brush.join() === '팬텀!,쾅!', `팬텀 12틱 뒤의 무쇠 발등: 글자 ${r.two.brush.join(' → ')} · 한 번에 ${r.two.max}개`);
  ok('CLASH-hush', r.gone >= 0 && r.gone <= 8, `떠 있던 팬텀! 은 골 사건 ${r.gone}틱 뒤에 걷힌다`);
  if (S.errs.length) ok('CLASH-errors', false, [...new Set(S.errs)].slice(0, 4).join(' | '));
  await S.close();
}

// ── 첫 필살기 (4.10) ─────────────────────────────────────────────────────────

async function special(browser) {
  const { FIRST_SP } = await load('src/data/career/loop.js');
  await (await load('src/data/index.js')).loadData();
  const have = cmapOf(path.join(ROOT, 'assets/fonts/brush.woff2')), { commonSpecial } = await load('src/data/playerdef.js');
  const names = Object.values(FIRST_SP.of).flat().map((id) => commonSpecial(id + '@fire').name), lost = [...names.join('')].filter((c) => !have.has(c.codePointAt(0)));
  ok('SPECIAL-font', !lost.length && new Set(names).size === names.length, `첫 필살기 ${names.length}개 (${names.join(' ')}): 이름이 서로 다르고 붓글씨 글꼴에 빠진 글자 ${lost.length}`);
  for (const id of ONLY.startsWith('c_') ? list : ['c_shot_curve@wind', 'c_dribble_whirl@fire', 'c_defense_wall@earth']) {
    const S = await open(browser, { sp: id, real: !!OUT });
    await S.page.evaluate((id) => window.__f.stage(id.includes('defense') ? 'ab_clean' : id.includes('dribble') ? 'ab_roulette' : 'ab_cannon'), id);
    const shots = [];
    const run = (n) => S.page.evaluate(async ({ id, n }) => {
      const hk = window.__hk, W = window.__f, out = W.sp ||= { rows: [], ev: [], t: 0 };
      hk.match.players[W.my].d.ab = undefined; hk.match.players[W.my].ki = 3;
      let i = 0;
      W.act = () => { out.t++; return { mx: id.includes('defense') ? 0 : 1, s: out.t > 6 && out.t < 12 }; };
      await hk.stepUntil((m) => {
        for (const e of m.events) if (/^(special|specialResult|clash|flight|goal|knockdown|beat|ability|gauge)$/.test(e.type) && !(e.type === 'gauge' && !e.spent)) out.ev.push(out.t + ':' + e.type + (e.phase || e.result || e.stage || ''));
        const w = W.words().join(' + '), last = out.rows[out.rows.length - 1];
        if (w && (!last || last[0] !== w || last[2] !== out.t - 1)) out.rows.push([w, out.t, out.t]); else if (w) last[2] = out.t;
        return ++i >= n;
      }, n + 2);
      return out;
    }, { id, n });
    let r;
    for (let k = 0; k < (OUT ? N : 1); k++) { r = await run(OUT ? Math.max(EVERY, Math.ceil(220 / N)) : 220); if (OUT) shots.push((await S.page.screenshot({ type: 'jpeg', quality: 82 })).toString('base64')); }
    if (OUT) {
      fs.mkdirSync(OUT, { recursive: true });
      const sheet = await S.ctx.newPage();
      await sheet.setViewportSize({ width: COLS * PW, height: 300 });
      await sheet.setContent(`<body style="margin:0;background:#222"><div style="display:grid;grid-template-columns:repeat(${COLS},${PW}px)">${shots.map((b) => `<img style="width:100%;display:block" src="data:image/jpeg;base64,${b}">`).join('')}</div></body>`);
      await sheet.screenshot({ path: path.join(OUT, id.split('@')[0] + '.jpg'), type: 'jpeg', quality: 78, fullPage: true });
      await sheet.close();
    }
    const two = r.rows.filter(([w, a, b]) => w.split(' + ').length > 1 && b - a >= 7), used = r.ev.some((e) => e.includes('specialrelease')) && r.rows.length > 0;      // 컷인만 보고 끝난 것은 본 것이 아니다
    ok('SPECIAL-' + id.split('@')[0], used && !two.length, r.rows.map(([w, a, b]) => `${a}–${b} ${w}`).join(' | ') + ' ‖ ' + r.ev.join(' '));
    if (S.errs.length) ok('SPECIAL-errors', false, [...new Set(S.errs)].slice(0, 4).join(' | '));
    await S.close();
  }
}

// ── 열 명이 모두 쓰는 경기 ────────────────────────────────────────────────────

async function match(browser) {
  const sets = [['ab_phantom', 'ab_cannon', 'ab_cut'], ['ab_step', 'ab_banana', 'ab_clean'], ['ab_roulette', 'ab_knuckle', 'ab_through'], ['ab_burst', 'ab_long', 'ab_head']].map((r) => r.map((id) => [id, 3]));
  const S = await open(browser, { all: sets, half: 75 });
  const r = await S.page.evaluate(async (WORDS) => {
    const hk = window.__hk, W = window.__f, out = { ticks: 0, up: 0, two: 0, brush2: 0, ex: [], used: {}, words: {}, made: [] };
    let since = -1, last = '';
    // 사람 자리의 작은 봇: 몰고 가다 상대 앞에서 제치고, 차고, 찔러 주고, 뺏으러 미끄러진다 (컴퓨터끼리는 산 기술을 드물게 쓴다)
    let k = 0;
    const D = ['ab_phantom', 'ab_step', 'ab_burst', 'ab_roulette'], H = ['ab_cannon', 'ab_banana', 'ab_knuckle', 'ab_long'], T = ['ab_cut', 'ab_clean', 'ab_through', 'ab_head'];
    W.act = (q) => {
      if (k % 240 === 0) q.players.forEach((p, i) => { if (p.d.ab) { const j = (k / 240 + i) % 4; p.d.ab = { [D[j]]: 3, [H[(j + 1) % 4]]: 3, [T[(j + 2) % 4]]: 3 }; } });      // 열두 가지를 돌려 가며 쥐여 준다
      k++;
      const me = q.players.find((p) => p.ctrl === 0) || q.players[W.my], b = q.ball, d = (o) => Math.hypot(o.x - me.x, o.z - me.z), foe = q.players.filter((p) => p.team && !p.isGK).sort((x, y) => d(x) - d(y))[0], turn = Math.floor(k / 260) % 4;
      if (me.state === 'charge') return { mx: 1, mz: -Math.sign(me.z) * 0.3, b: !(me.act && me.stateTick >= Math.floor((me.act.perfectFrom + me.act.perfectTo) / 2) - 2), c: turn === 1 && me.stateTick > 14 && me.stateTick < 18 };
      if (me.hasBall) return { mx: 1, mz: Math.abs(me.z) > 9 ? -Math.sign(me.z) * 0.6 : 0.1, sprint: true, c: (d(foe) < 3 && k % 10 < 4) || (d(foe) > 4 && k % 130 < 4), b: me.x > 2 && k % 70 < 6, through: me.x <= 2 && k % 60 < 4 };
      return { mx: Math.max(-1, Math.min(1, b.x - me.x)), mz: Math.max(-1, Math.min(1, b.z - me.z)), sprint: true, lob: Math.hypot(b.x - me.x, b.z - me.z) < 3 && k % 70 < 4 };
    };
    window.__n.made.length = 0; window.__n.on = true;
    await hk.stepUntil((m) => {
      out.ticks++;
      for (const p of m.core.pl) p.abCd = 0;                                                       // 쉬는 때 없이 쓰게 한다: 겹칠 일이 가장 많은 경기
      for (const e of m.events) if (e.type === 'ability' && e.stage === 'start') out.used[e.id] = (out.used[e.id] || 0) + 1;
      const F = hk.ctx.fx.feel.ability;
      if (m.phase === 'play' && F.busy) {
        const w = W.words(), b = w.filter((x) => x.startsWith('fx2d-ono:')).map((x) => x.slice(9)), mine = b.find((x) => WORDS.includes(x));
        if (mine) {
          if (mine + F.said.tick !== last) { last = mine + F.said.tick; since = m.tick; out.words[mine] = (out.words[mine] || 0) + 1; }
          out.up++;
          if (b.length > 1) { out.brush2++; if (out.ex.length < 6) out.ex.push(b.join('+')); }
          if (w.length > 1 && m.tick - since > 7) { out.two++; if (out.ex.length < 6) out.ex.push(w.join(' + ')); }
        }
      }
      return m.phase === 'fulltime' || m.phase === 'ended';
    }, 9000);
    window.__n.on = false; out.made = window.__n.made.slice();
    return out;
  }, ABILITIES.map((a) => a.word));
  ok('MATCH-one-word', r.up > 60 && r.two === 0 && r.brush2 === 0, `${r.ticks}틱 · 글자가 뜬 ${r.up}틱 가운데 말이 둘인 틱 ${r.two}, 붓글씨가 둘인 틱 ${r.brush2} · 쓴 기술 ${JSON.stringify(r.used).replace(/["{}]|ab_/g, '')} · 글자 ${JSON.stringify(r.words).replace(/["{}]/g, '')}${r.ex.length ? ' | ' + r.ex.join(' | ') : ''}`);
  ok('MATCH-nothing-made', !r.made.length, r.made.length ? [...new Set(r.made)].join(',') : '경기 동안 새로 만든 셰이더 · 버퍼 · 질감이 없다');
  if (S.errs.length) ok('MATCH-errors', false, [...new Set(S.errs)].slice(0, 4).join(' | '));
  await S.close();
}

// ── 그림 하나의 값 ────────────────────────────────────────────────────────────

const COUNTS = ['그리기', '프로그램', '버퍼', '질감 올림', '글쓰기', '새로 만듦', 'VAO', '버린 KB'];
async function costOf(browser, root) {
  const S = await open(browser, { root, dpr: 1 });
  const sum = {}, per = {}, miss = [];
  let pics = 0;
  for (const id of list) {
    await S.page.evaluate(({ id }) => window.__f.stage(id), { id });
    const r = await S.page.evaluate(async () => {
      const hk = window.__hk, N = window.__n, W = window.__f;
      await hk.stepUntil((m) => W.seen.some((e) => e.type === 'ability' || e.type === 'dodge' || e.type === 'steal' || (e.type === 'kick' && e.by === W.my)), 120);
      if (window.gc) window.gc();
      N.n = {}; N.on = true;
      let kb = 0, h = performance.memory.usedJSHeapSize;
      for (let i = 0; i < 60; i++) { await hk.step(1); const v = performance.memory.usedJSHeapSize; if (v > h) kb += (v - h) / 1024; h = v; }
      N.on = false; N.n['버린 KB'] = kb; W.act = null;
      return N.n;
    });
    for (const k of COUNTS) sum[k] = (sum[k] || 0) + (r[k] || 0);
    per[id] = (r['그리기'] || 0) / 60;
    if (!await S.page.evaluate((id) => window.__f.seen.some((e) => e.type === 'ability' && e.id === id && e.stage === 'start'), id)) miss.push(id.slice(3));
    pics += 60;
  }
  const errs = [...new Set(S.errs)];
  await S.close();
  return { row: Object.fromEntries(COUNTS.map((k) => [k, sum[k] / pics])), per, errs, miss };
}
async function cost(browser) {
  const roots = BASE ? [['바탕', path.resolve(BASE)], ['이 판', ROOT]] : [['이 판', ROOT]], got = new Map(roots.map(([n]) => [n, []]));
  for (let i = 0; i < PAIRS; i++) for (const [n, r] of i % 2 ? [...roots].reverse() : roots) { const c = await costOf(browser, r); got.get(n).push(c); console.log(`  ${n} ${COUNTS.map((k) => `${k} ${c.row[k].toFixed(2)}`).join(' · ')}${c.errs.length ? ' | ' + c.errs[0] : ''}`); }
  const mean = (n, k) => got.get(n).reduce((a, c) => a + c.row[k], 0) / got.get(n).length;
  if (!BASE) return;
  console.log('  그리기, 기술마다 (바탕 → 이 판): ' + list.map((id) => `${id.slice(3)} ${got.get('바탕')[0].per[id].toFixed(1)}→${got.get('이 판')[0].per[id].toFixed(1)}`).join(' · '));
  const lost = [...new Set(got.get('이 판').flatMap((c) => c.miss))];
  ok('COST-모두 씀', !lost.length, `한 경기에서 쓴 기술 ${list.length - lost.length}/${list.length}` + (lost.length ? ' · 나오지 않은 것 ' + lost.join(' ') : ''));      // 나오지 않은 기술의 값은 싸게만 보인다
  const LIMIT = { 그리기: 1.03, 프로그램: 1.03, 버퍼: 1.05, 글쓰기: 1.1 };
  for (const [k, lim] of Object.entries(LIMIT)) { const a = mean('바탕', k), b = mean('이 판', k); ok('COST-' + k, b <= a * lim + 0.05, `그림 하나에 ${a.toFixed(2)} → ${b.toFixed(2)} (${(100 * b / a).toFixed(1)} %, 한도 ${Math.round(lim * 100)} %)`); }
  ok('COST-새로 만듦', mean('이 판', '새로 만듦') === 0, `${mean('바탕', '새로 만듦').toFixed(3)} → ${mean('이 판', '새로 만듦').toFixed(3)}`);
}

// ── 필름 ─────────────────────────────────────────────────────────────────────

async function film(browser, size) {
  if (!OUT) throw new Error('film 에는 --out 폴더');
  fs.mkdirSync(OUT, { recursive: true });
  const S = await open(browser, { size, real: true, dpr: DPR });
  for (const id of list) {
    const A = ABILITIES.find((a) => a.id === id);
    await S.page.evaluate(({ id }) => window.__f.stage(id), { id });
    const before = +(process.env.LEAD || 0);
    await S.page.evaluate(async ({ id, before }) => { const W = window.__f; const on = () => W.seen.some((e) => e.type === 'ability' && e.id === id && e.stage === 'start'); if (before) return window.__hk.step(before); for (let i = 0; i < 150 && !on(); i++) await window.__hk.step(1); }, { id, before });
    const shots = [];
    for (let k = 0; k < N; k++) {
      if (k) await S.page.evaluate(async (n) => { let i = 0; for (; i < n; i++) await window.__hk.step(1); }, EVERY);
      const r = await S.page.evaluate(([c1, ar]) => {
        const c = window.__hk.ctx, m = window.__hk.match, p = m.players[window.__f.my];
        let clip = null;
        if (ar) { const [w, h] = ar.split('x').map(Number), v = { x: p.x, y: 0.9, z: p.z }, o = {}; c.stage.worldToScreen(v, o); clip = { x: Math.max(0, Math.min(innerWidth - w, o.x - w / 2)), y: Math.max(0, Math.min(innerHeight - h, o.y - h / 2)), width: w, height: h }; }
        return { tick: m.tick, w: window.__f.words().join(' '), t: window.__f.trace(c1), clip };
      }, [AB_SHOW[id].path ? AB_SHOW[id].path.c1 : '', AROUND]);
      shots.push([r, (await S.page.screenshot({ type: 'jpeg', quality: 84, ...(r.clip ? { clip: r.clip } : {}) })).toString('base64')]);
    }
    const sheet = await S.ctx.newPage();
    await sheet.setViewportSize({ width: COLS * PW, height: 300 });
    await sheet.setContent(`<body style="margin:0;background:#222;font:12px sans-serif;color:#fff"><div style="display:grid;grid-template-columns:repeat(${COLS},${PW}px)">${shots.map(([r, b]) => `<div style="position:relative"><img style="width:100%;display:block" src="data:image/jpeg;base64,${b}"><b style="position:absolute;left:4px;bottom:2px;background:#000a">${r.tick} ${r.t} ${r.w}</b></div>`).join('')}</div></body>`);
    const file = path.join(OUT, `${id}_${size}.jpg`);
    await sheet.screenshot({ path: file, type: 'jpeg', quality: 78, fullPage: true });
    await sheet.close();
    const seen = await S.page.evaluate((id) => window.__f.seen.some((e) => e.type === 'ability' && e.id === id && e.stage === 'start'), id);
    ok(`FILM-${id}`, seen && shots.some(([r]) => r.w.includes(A.word)), `${size} "${A.word}" ${file}` + (seen ? '' : ' · 기술이 나오지 않았다'));
  }
  if (S.errs.length) ok('FILM-errors', false, [...new Set(S.errs)].slice(0, 4).join(' | '));
  await S.close();
}

if (want.includes('table')) await table();
if (want.some((w) => w !== 'table')) {
  const browser = await browserOf();
  try {
    if (want.includes('scene')) for (const s of SIZE.split(',')) await scene(browser, s);
    if (want.includes('label')) await label(browser);
    if (want.includes('clash')) await clash(browser);
    if (want.includes('special')) await special(browser);
    if (want.includes('match')) await match(browser);
    if (want.includes('cost')) await cost(browser);
    if (want.includes('film')) for (const s of SIZE.split(',')) await film(browser, s);
  } catch (e) { console.error(e.stack || e); bad++; } finally { await browser.close(); }
}
console.log(bad ? `FAIL ${bad}` : 'ALL PASS');
process.exit(bad ? 1 : 0);
