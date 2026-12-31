// src/ui/intro.js — 타이틀 등장 연출 (담당 ui). screens/title.js 와 scenes/menu.js 가 import() 로 받는다:
//# allFunctionsCalledOnLoad
// 시작 문이 먼저 뜨고 이 모듈은 그 뒤에서 온다(타이틀까지 받는 양에 들지 않는다 — 17.4절).
// 시작 문 → (인트로 영상: assets/video/intro.json 의 clips 에서 한 편) → 붓 베기 · 번쩍 · 로고 쾅 · 낙관 · 깜빡이는 안내.
// 영상은 기다리지 않는다: 쓸 때부터 1.5초 안에 돌지 않으면 키아트 위의 로고 쾅으로 간다. 목록에 없는 파일은 받으러 가지 않는다.
// 컷: 영상의 impactAt(두 발이 공에 닿는 그림)에서 영상을 잠깐 멈추고(hit-stop) 붓이 가르며 로고가 떨어진다. 영상은 로고 밑에서
// 이어 돌아 키아트 자세가 되고(endsOnKeyArt), 낙관이 찍히는 순간 또렷한 키아트로 넘어간다 — 영상의 그림은 키아트와 같은 자리에
// 겹치게 구워져 있다(1280 x 720 에서 잰 어긋남: 전체 0 · +1 px, 곳에 따라 1 … 4 px).
// 소리는 여기서 만든 WebAudio 스팅어(믹서의 효과음 버스로, 읽기만). 녹음한 소리가 생기면 sting() 만 바꾸면 된다.

import { t, keyDevice } from './text.js';
import { el } from './dom.js';
import { breathe } from '../core/slice.js';

const FONT = 'HK Brush';
const FACE = '"' + FONT + '", "HK Title", "Malgun Gothic", sans-serif';
const ART = 'ui/bg_title.webp';
const LIST = 'video/intro.json';
const IDLE_MS = 25000;    // 타이틀을 이만큼 가만히 두면 시연
const LEAD = 0.25;        // 영상의 맞는 순간보다 이만큼(초) 먼저 등장을 걸어 둔다 (그때 잰 영상의 시각에 맞춘다)
const HIT_STOP = 120;     // 맞는 순간 영상이 멈춰 있는 시간(ms): 붓이 가르고 로고가 날아오는 동안
const FILM_MAX = 1152;    // 영상을 이 높이(css px · 원본의 1.6배)보다 크게 늘이지 않는다. 더 큰 화면에서는 가운데 틀로 틀다가 가르는 순간 화면 가득 당긴다
const C = { font: null, art: null, img: null, warm: false, list: null, clip: new Map(), noise: null, logo: null, grain: null };

export const later = (ms) => new Promise((r) => setTimeout(r, ms));
/** 주소의 speed: 긴 기다림(문 8초 · 가만히 25초 · 시연 40초)을 그만큼 줄인다 (시험용) */
export const pace = (ctx) => Math.max(0.1, Number(ctx.params && ctx.params.speed) || 1);
const coarse = () => typeof matchMedia === 'function' && (navigator.maxTouchPoints || 0) > 0 && matchMedia('(pointer: coarse)').matches;
/** 탭이 가려졌거나 "가로로 돌려 주세요" 가 덮고 있다 — 시간을 세지 않고 누름도 받지 않는다 */
const blocked = () => document.hidden || (coarse() && matchMedia('(orientation: portrait)').matches);
const lcg = (seed) => { let s = seed >>> 0; return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296); };

let padHeld = 0;          // 마지막으로 받은 패드 누름을 아직 놓지 않았다 (놓았는지 보는 타이머)
/** 어느 패드든 단추(스틱 포함, only 면 단추만)를 누르고 있는가 */
function padDown(only) {
  const pads = navigator.getGamepads ? navigator.getGamepads() : [];
  for (let i = 0; i < pads.length; i++) {
    if (pads[i] && (pads[i].buttons.some((b) => b.pressed) || (!only && pads[i].axes.slice(0, 2).some((a) => Math.abs(a) > 0.5)))) return true;
  }
  return false;
}

/** 안내 글자를 고를 장치: 'kb' | 'touch' | 'pad' */
export function device(ctx) {
  const forced = ctx.params && ctx.params.device;
  if (forced) return forced === 'touch' ? 'touch' : /^pad/.test(forced) ? 'pad' : 'kb';
  const d = keyDevice(ctx);
  return d === 'kb' && coarse() ? 'touch' : d;
}

/**
 * 아무 키 · 누름 · 패드 단추 → fn(장치). → 듣기를 푸는 함수.
 * 패드는 입력 층이 내는 menu:nav 로 듣는다(같은 누름이 다음 화면까지 넘어가지 않게). poll 이면 경기 중에도 듣게 직접 훑는다.
 */
export function anyInput(ctx, fn, poll) {
  // 패드의 menu:nav 는 누르고 있는 동안 되풀이된다: 손을 뗄 때까지는 한 번의 누름이다 (다음 듣는 이에게 넘어가도 — padHeld 는 모듈의 것)
  const nav = () => {
    if (!ctx.input || ctx.input.lastDevice !== 'pad' || padHeld) return;
    padHeld = setInterval(() => { if (!padDown()) { clearInterval(padHeld); padHeld = 0; } }, 40);
    fn('pad');
  };
  const key = (ev) => {
    if (ev.repeat || ev.ctrlKey || ev.altKey || ev.metaKey || /^(Backquote|F\d|Tab|Shift|Control|Alt|Meta|OS)/.test(ev.code)) return;
    fn('kb');
  };
  const ptr = (ev) => { if (!ev.button) fn(ev.pointerType === 'touch' ? 'touch' : 'kb'); };
  let held = true;
  const id = poll ? setInterval(() => {
    const down = padDown(true);
    if (down && !held) fn('pad');
    held = down;
  }, 90) : 0;
  const offNav = !poll && ctx.bus ? ctx.bus.on('menu:nav', nav) : null;
  window.addEventListener('keydown', key, true);
  window.addEventListener('pointerdown', ptr, true);
  return () => {
    clearInterval(id);
    if (offNav) offNav();
    window.removeEventListener('keydown', key, true);
    window.removeEventListener('pointerdown', ptr, true);
  };
}

// ── 받아 두기: 붓글씨 · 키아트 · 영상 ─────────────────────────────────────────

/** 붓글씨와 키아트를 받기 시작한다 (첫 그림 뒤에서) → { font, art 약속, ready 이미 다 받았는가 }. 여러 번 불러도 한 번만 받는다 */
export function preload(ctx) {
  const A = ctx.assets;
  if (!C.font) {
    C.font = (async () => {
      try {
        if (document.fonts && document.fonts.load) await document.fonts.load('40px "HK Title"', t('title.name'));
        if (!A || A.has('fonts/brush.woff2') === false || typeof FontFace !== 'function') return false;
        const f = new FontFace(FONT, 'url("' + await A.locate('fonts/brush.woff2') + '")');
        await f.load();
        document.fonts.add(f);
        return true;
      } catch { return false; }
    })();
  }
  if (!C.art) C.art = (A ? A.image(ART) : Promise.resolve(null)).then((img) => { C.img = img; return img; }, () => null);
  if (!C.warm) {
    if (!C.soon) C.soon = C.font.then(logoSoon).catch(() => {});    // 로고는 등장 전에 미리 그려 둔다 (쾅 하는 순간에 끊기지 않게). 그릴 때 덜 되어 있으면 그 자리에서 마저 그린다
    Promise.all([C.soon, C.art]).then(() => { C.warm = true; });
  }
  return { font: C.font, logo: C.soon, art: C.art, ready: C.warm };
}

function clipList(ctx) {
  const A = ctx.assets;
  if (!C.list) {
    C.list = (A && A.has(LIST) === true ? A.json(LIST) : Promise.resolve(null))
      .then((j) => (j && Array.isArray(j.clips) ? j.clips.filter((c) => c && typeof c.file === 'string' && A.has(c.file) === true) : []), () => []);
  }
  return C.list;
}

/** n 번째 영상을 받아 둔다 → Promise<{ meta, blob } | null>. 폰 · 데이터 절약이면 작은 것. 한 번 받으면 세션 내내 쓴다 */
export function loadClip(ctx, n) {
  return clipList(ctx).then((clips) => {
    if (!clips.length) return null;
    const A = ctx.assets;
    const meta = clips[n % clips.length];
    const conn = navigator.connection;
    const lite = !!(conn && (conn.saveData || /2g|3g/.test(conn.effectiveType || ''))) || Math.min(screen.width, screen.height) <= 520;
    const path = lite && typeof meta.small === 'string' && A.has(meta.small) === true ? meta.small : meta.file;
    if (!C.clip.has(path)) {
      // Blob 으로 받는다: 정적 호스팅이 video/mp4 로 주지 않거나 Range 를 몰라도 돌고, 시연 뒤에 다시 틀 때 다시 받지 않는다
      C.clip.set(path, A.locate(path).then((u) => fetch(u)).then((r) => (r.ok ? r.blob() : null))
        .then((b) => (b ? { meta, blob: b.slice(0, b.size, 'video/mp4') } : null)).catch(() => null));
    }
    return C.clip.get(path);
  });
}

/** 영상 위에 까는 알갱이 무늬 (96 x 96, 한 번 만든다) → css url(). 늘인 영상의 무른 데와 압축 자국을 가린다 */
function grain() {
  if (!C.grain) {
    const [cv, g] = canvas(96, 96, 1);
    const im = g.createImageData(96, 96);
    const r = lcg(41);
    for (let i = 0; i < im.data.length; i += 4) {
      im.data[i] = im.data[i + 1] = im.data[i + 2] = r() < 0.5 ? 0 : 255;
      im.data[i + 3] = 4 + r() * 30;
    }
    g.putImageData(im, 0, 0);
    C.grain = 'url(' + cv.toDataURL() + ')';
  }
  return C.grain;
}

/**
 * 받아 둔 영상을 host(시작 문) 에 보이지 않게 올린다 → Promise<{ v, film, meta, free() } | null>. 소리 없이 · 화면 안에서(iOS) · 다 쓰면 free 로 놓는다.
 * film(.ti-film) = 영상 + 위아래 검은 띠 · 가장자리 어둠 + 주사선 · 알갱이. 돌기 시작하면 타이틀의 그림 칸으로 옮겨져 거기서 보인다(slam).
 */
function openVideo(host, clip) {
  return new Promise((resolve) => {
    const film = el('div', 'ti-film', host);
    const v = document.createElement('video');
    const url = URL.createObjectURL(clip.blob);
    let state = 0;
    const free = () => {
      if (state === 2) return;
      state = 2;
      try { v.pause(); v.removeAttribute('src'); v.load(); } catch { /* 이미 놓았다 */ }
      film.remove();
      URL.revokeObjectURL(url);
    };
    const end = (ok) => {
      if (state) return;
      if (ok) { state = 1; resolve({ v, film, meta: clip.meta, free }); } else { free(); resolve(null); }
    };
    v.className = 'ti-vid';
    v.muted = true; v.defaultMuted = true; v.playsInline = true; v.preload = 'auto'; v.disablePictureInPicture = true;
    v.setAttribute('muted', ''); v.setAttribute('playsinline', '');
    v.addEventListener('loadedmetadata', () => end(true), { once: true });
    v.addEventListener('error', () => end(false), { once: true });
    v.src = url;
    film.appendChild(v);
    try { el('div', 'ti-grn', film).style.setProperty('--g', grain()); } catch { /* 알갱이 없이도 된다 */ }
    v.load();
  });
}

// ── 소리: 스팅어 ───────────────────────────────────────────────────────────────

function noise(ac) {
  if (!C.noise || C.noise.sampleRate !== ac.sampleRate) {
    const b = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    const d = b.getChannelData(0);
    const r = lcg(9);
    for (let i = 0; i < d.length; i++) d[i] = r() * 2 - 1;
    C.noise = b;
  }
  return C.noise;
}

function ramp(g, at, peak, attack, decay) {
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(peak, at + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, at + attack + decay);
}

function tone(ac, out, at, type, f0, f1, glide, peak, decay, attack = 0.004) {
  const o = ac.createOscillator();
  const g = ac.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f0, at);
  if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, at + glide);
  ramp(g, at, peak, attack, decay);
  o.connect(g); g.connect(out);
  o.start(at); o.stop(at + attack + decay + 0.05);
}

function hiss(ac, out, at, type, f0, f1, q, peak, attack, decay) {
  const s = ac.createBufferSource();
  const f = ac.createBiquadFilter();
  const g = ac.createGain();
  s.buffer = noise(ac); s.loop = true;
  f.type = type; f.Q.value = q;
  f.frequency.setValueAtTime(f0, at);
  f.frequency.exponentialRampToValueAtTime(f1, at + attack + decay);
  ramp(g, at, peak, attack, decay);
  s.connect(f); f.connect(g); g.connect(out);
  s.start(at, (at * 0.37) % 0.9); s.stop(at + attack + decay + 0.05);
}

const RING = [[212, 0.3, 1.7], [318, 0.2, 1.5], [523, 0.17, 1.4], [789, 0.13, 1.2], [1181, 0.1, 1.0], [1747, 0.08, 0.8], [2610, 0.05, 0.6]];
const BELL = [[1046, 0.16, 0.5], [1568, 0.12, 0.45], [2093, 0.1, 0.4], [3136, 0.06, 0.3]];

/**
 * 스팅어 하나를 ac 의 시각 at 에 out 으로 건다 (OfflineAudioContext 에도 그대로 쓴다).
 * 'rise' dur 초 동안 솟는 바람 · 'slam' 큰북 + 쇠 울림 · 'seal' 낙관 찍는 소리 · 'go' 밝은 확인 · 'thud' 공 차는 소리
 */
export function sting(ac, out, kind, at, dur = 0.6) {
  if (kind === 'rise') {
    hiss(ac, out, at, 'bandpass', 220, 5200, 1.3, 0.36, dur, 0.04);
    tone(ac, out, at, 'sawtooth', 62, 196, dur, 0.06, 0.04, dur);
  } else if (kind === 'slam') {
    tone(ac, out, at, 'sine', 165, 36, 0.24, 1, 0.9);
    tone(ac, out, at, 'triangle', 98, 42, 0.12, 0.5, 0.32);
    hiss(ac, out, at, 'lowpass', 2800, 260, 0.7, 0.7, 0.003, 0.17);
    for (const [f, p, d] of RING) { tone(ac, out, at + 0.01, 'sine', f, f * 1.012, d, p, d); tone(ac, out, at + 0.01, 'sine', f * 1.007, f * 1.007, 0.1, p * 0.5, d * 0.8); }
    hiss(ac, out, at, 'highpass', 5200, 7600, 0.7, 0.2, 0.002, 0.55);
  } else if (kind === 'seal') {
    tone(ac, out, at, 'sine', 132, 48, 0.08, 0.6, 0.2);
    tone(ac, out, at, 'square', 940, 610, 0.02, 0.07, 0.035, 0.001);
    hiss(ac, out, at, 'lowpass', 1900, 380, 0.7, 0.34, 0.002, 0.07);
  } else if (kind === 'go') {
    tone(ac, out, at, 'sine', 230, 64, 0.12, 0.8, 0.34);
    tone(ac, out, at, 'triangle', 660, 1320, 0.09, 0.2, 0.16);
    for (const [f, p, d] of BELL) tone(ac, out, at + 0.008, 'sine', f, f, 0.1, p, d);
    hiss(ac, out, at, 'highpass', 6000, 9000, 0.7, 0.24, 0.002, 0.26);
  } else {
    tone(ac, out, at, 'sine', 138, 44, 0.1, 0.8, 0.36);
    hiss(ac, out, at, 'lowpass', 3200, 420, 0.7, 0.5, 0.002, 0.11);
  }
}

/** 지금 소리를 낼 수 있으면 → { ac, out, kill() }. 잠겨 있으면(아무도 누르지 않은 오락기) null: 나중에 뒤늦게 울리지 않게 걸지도 않는다 */
function voice(ctx, level = 0.5) {
  const a = ctx.audio;
  const ac = a && a.ac;
  if (!ac || a.muted || ac.state !== 'running') return null;
  const bus = a.mix && a.mix.input && a.mix.input.ui;
  const out = ac.createGain();
  out.gain.value = bus ? level : level * 0.5;
  out.connect(bus || ac.destination);
  return { ac, out, kill: () => { out.gain.setTargetAtTime(0, ac.currentTime, 0.03); } };
}

/** 스팅어를 delay 초 뒤에 → 끄는 함수 | null */
export function play(ctx, kind, delay = 0, dur, level) {
  const v = voice(ctx, level);
  if (!v) return null;
  sting(v.ac, v.out, kind, v.ac.currentTime + 0.02 + delay, dur);
  return v.kill;
}

// ── 그림: 금박 로고 · 먹 · 낙관 ───────────────────────────────────────────────

const GLYPH = [[-0.07, 1.1, 0, 6], [0.04, 0.97, 0, -4], [-0.035, 1.07, 0, 7], [0.06, 1.0, 0, -3]];   // 글자마다 [기울기, 크기, -, 위아래]

function canvas(w, h, k) {
  const cv = document.createElement('canvas');
  cv.width = Math.round(w * k); cv.height = Math.round(h * k);
  const g = cv.getContext('2d');
  g.scale(k, k);
  g.lineJoin = 'round'; g.lineCap = 'round';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  return [cv, g];
}

const BW = 900; const BH = 380;     // 로고를 그리는 칸 (css 의 .ti-logo 와 같다)
const NIB = [-5, -3, -1, 1, 3, 5];  // 납작붓: 붓글씨가 가늘어 비스듬히 여러 번 겹쳐 쓴다 — 획에 굵고 가는 데가 생긴다
const EDGE = [-5, 0, 5];
const NX = 0.86; const NY = -0.5;

/** BW x BH 칸에 "풍운축구" 를 그리는 함수를 만든다: draw(g, 테두리 두께 | 0 = 속(금박이 앉는 자리), dx, dy) */
function wordmark(text) {
  const size = 222;
  const [, m] = canvas(8, 8, 1);
  const chars = Array.from(text).slice(0, 8);
  const adv = chars.map((ch, i) => { const s = (GLYPH[i % 4][1]) * size; m.font = s + 'px ' + FACE; return m.measureText(ch).width * 0.95; });
  const total = adv.reduce((a, b) => a + b, 0);
  const fit = Math.min(1, 760 / total);
  return (g, line, dx = 0, dy = 0) => {
    let x = BW / 2 - (total * fit) / 2;
    if (line) g.lineWidth = line;
    chars.forEach((ch, i) => {
      const G = GLYPH[i % 4];
      g.save();
      g.translate(x + (adv[i] * fit) / 2 + dx, 172 + G[3] + dy);
      g.rotate(G[0]);
      g.font = G[1] * size * fit + 'px ' + FACE;
      for (const o of line ? EDGE : NIB) { if (line) g.strokeText(ch, o * NX, o * NY); else g.fillText(ch, o * NX, o * NY); }
      g.restore();
      x += adv[i] * fit;
    });
  };
}

/** 로고 세 장(먹 · 금박 글자 · 반짝임)과 낙관 → { ink, logo, glint, seal }. 한 번 그리면 세션 내내 쓴다 */
function logoArt() {
  if (C.logo) return C.logo;
  const steps = C.steps || (C.steps = logoSteps());
  for (;;) { const s = steps.next(); if (s.done) { C.steps = null; C.logo = s.value; return C.logo; } }
}

/** 같은 그림을 한 토막에 한 겹씩: 큰 캔버스 넷을 한꺼번에 그리면 첫 화면이 멈칫한다 */
async function logoSoon() {
  if (!C.steps) C.steps = logoSteps();
  while (!C.logo) {
    await breathe(0);
    if (C.logo || !C.steps) return;
    const s = C.steps.next();
    if (s.done) { C.steps = null; C.logo = s.value; }
  }
}

function* logoSteps() {
  const draw = wordmark(t('title.name'));
  const r = lcg(20261220);
  const K = 2;

  // 금박: 위는 밝고 가운데 아래에 어두운 띠 (오락실 로고의 크롬 금)
  const [leaf, h] = canvas(BW, BH, K);
  const grad = h.createLinearGradient(0, -100, 0, 112);       // 글자마다 그 글자의 가운데가 0 이다 (draw 가 옮겨 놓는다)
  for (const [o, c] of [[0, '#fff0a0'], [0.22, '#ffc928'], [0.5, '#ea9410'], [0.6, '#8e4406'], [0.7, '#d98c1a'], [1, '#ffd650']]) grad.addColorStop(o, c);
  h.fillStyle = grad;
  draw(h, 0);
  yield;
  h.globalCompositeOperation = 'source-atop';
  for (let y = 24; y < 350; y += 30) {
    for (let x = 30 + (r() * 20 | 0); x < 880; x += 26 + r() * 14) {
      const v = r();
      const w = 24 + r() * 14;
      const ty = y + r() * 8 - 4;
      h.fillStyle = v > 0.5 ? 'rgba(255,240,150,' + ((v - 0.5) * 0.6).toFixed(2) + ')' : 'rgba(130,60,0,' + ((0.5 - v) * 0.66).toFixed(2) + ')';
      h.fillRect(x, ty, w, 30);
      h.strokeStyle = 'rgba(80,34,0,0.38)'; h.lineWidth = 0.8;
      h.strokeRect(x, ty, w, 30);
    }
  }
  for (let i = 0; i < 90; i++) {       // 금박이 벗겨져 붉은 바탕이 드러난 자리
    const x = 80 + r() * 740; const y = 50 + r() * 270; const s = 1.5 + r() * 5.5;
    h.fillStyle = i % 4 ? 'rgba(130,26,10,0.88)' : 'rgba(30,10,4,0.8)';
    h.beginPath(); h.moveTo(x, y); h.lineTo(x + s * (1 + r()), y + s * r()); h.lineTo(x + s * r(), y + s * (0.6 + r())); h.lineTo(x - s * r(), y + s * 0.7); h.fill();
  }
  h.strokeStyle = 'rgba(60,24,0,0.5)'; h.lineWidth = 0.9;
  for (let i = 0; i < 18; i++) {       // 잔금
    let x = 80 + r() * 740; let y = 50 + r() * 250;
    h.beginPath(); h.moveTo(x, y);
    for (let j = 0; j < 6; j++) { x += r() * 26 - 13; y += 6 + r() * 12; h.lineTo(x, y); }
    h.stroke();
  }
  yield;
  const [tmp, q] = canvas(BW, BH, K);
  const rim = (dx, dy, color) => {     // 글자에서 (dx, dy) 만큼 민 글자를 뺀 가장자리 — 도드라진 금박의 빛과 그늘
    q.globalCompositeOperation = 'source-over';
    q.clearRect(0, 0, BW, BH);
    q.fillStyle = color; draw(q, 0);
    q.globalCompositeOperation = 'destination-out';
    q.fillStyle = '#000'; draw(q, 0, dx, dy);
    h.drawImage(tmp, 0, 0, BW, BH);
  };
  rim(-2.2, -3.6, 'rgba(64,24,0,0.72)');
  yield;
  rim(1.8, 2.8, 'rgba(255,253,225,0.95)');
  yield;

  // 테두리: 검은 먹 → 붉은 옻 → 금 → 검은 줄. 맨 밑의 검은 덩어리에 불빛과 그림자를 한 번만 건다
  const [logo, g] = canvas(BW, BH, K);
  q.globalCompositeOperation = 'source-over';
  q.clearRect(0, 0, BW, BH);
  q.strokeStyle = '#090507'; draw(q, 30);
  yield;
  // 흐린 것은 반 크기에 그린다: 온 크기의 번짐 두 번이 첫 화면에서 가장 긴 멈칫이었다. 또렷한 덩어리는 그 위에 다시 얹는다
  const [soft, f] = canvas(BW, BH, K / 2);
  f.shadowColor = 'rgba(255,120,24,0.75)'; f.shadowBlur = 24 * K / 2;
  f.drawImage(tmp, 0, 0, BW, BH);
  yield;
  f.shadowColor = 'rgba(0,0,0,0.8)'; f.shadowBlur = 18 * K / 2; f.shadowOffsetY = 12 * K / 2;
  f.drawImage(tmp, 0, 0, BW, BH);
  yield;
  g.drawImage(soft, 0, 0, BW, BH);
  g.drawImage(tmp, 0, 0, BW, BH);
  yield;
  for (const [c, w] of [['#8a180a', 20], ['#f6d472', 12], ['#190905', 7]]) { g.strokeStyle = c; draw(g, w); yield; }
  g.drawImage(leaf, 0, 0, BW, BH);

  const [glint, w] = canvas(BW, BH, 1);
  w.fillStyle = '#fff'; draw(w, 0);
  yield;

  // 먹: 글자 밑을 쓸고 가는 마른 붓 한 획(왼쪽이 굵고 오른쪽으로 갈라진다) + 튄 먹물. 두 영웅의 얼굴은 가리지 않는 너비다
  const [ink, b] = canvas(BW, BH, 1.5);
  for (let i = 0; i < 50; i++) {
    const off = i / 49 - 0.5;
    const edge = Math.abs(off) * 2;
    const gold = i % 13 === 6;
    b.strokeStyle = gold ? 'rgba(236,190,84,0.85)' : 'rgba(9,5,7,' + (0.7 + r() * 0.3).toFixed(2) + ')';
    b.lineWidth = gold ? 1.4 : 2 + r() * 4.6;
    b.setLineDash(edge > 0.4 || gold ? [50 + r() * 170, 5 + r() * 30] : []);
    b.beginPath();
    b.moveTo(196 + r() * 26 + edge * 44, 304 + off * 60);
    b.quadraticCurveTo(450, 312 + off * 50, 610 + r() * 90 - edge * 80, 272 + off * 16);
    b.stroke();
  }
  b.setLineDash([]);
  for (let i = 0; i < 70; i++) {
    const end = r() < 0.4;
    const a = r() * 6.283;
    const d = 0.8 + r() * 0.4;
    const x = end ? 716 + r() * 150 : BW / 2 + Math.cos(a) * 400 * d;
    const y = end ? 96 + r() * 130 : 172 + Math.sin(a) * 150 * d;
    const s = 1 + r() * r() * (i % 9 === 4 ? 3.2 : 8);
    if (y > 250 && Math.abs(x - BW / 2) < 330) continue;      // 낙관 · 얼굴 자리는 비운다
    b.fillStyle = i % 9 === 4 ? 'rgba(236,190,84,0.9)' : 'rgba(9,5,7,0.92)';
    b.beginPath(); b.ellipse(x, y, s * (1 + r() * 1.8), s, end ? -0.5 : a, 0, 6.283); b.fill();
  }

  return { ink, logo, glint, seal: sealArt(t('title.sub'), false) };
}

/** 낙관. gold 면 시작 문의 금 도장(두 줄 네 글자), 아니면 붉은 바탕에 금 글자의 가로 낙관. → canvas (cv.u = [너비, 높이] 칸) */
function sealArt(text, gold) {
  const r = lcg(gold ? 77 : 31);
  const size = gold ? 52 : 47;
  const [, m] = canvas(8, 8, 1);
  m.font = size + 'px ' + FACE;
  const chars = Array.from(text);
  const adv = chars.map((ch) => (ch === ' ' ? size * 0.34 : m.measureText(ch).width + 3));
  const W = gold ? 132 : Math.ceil(adv.reduce((a, b) => a + b, 0) + 50);
  const H = gold ? 132 : 76;
  const [cv, g] = canvas(W + 12, H + 14, 2);
  cv.u = [W + 12, H + 14];
  g.translate(6, 5);
  const shape = (dx, dy) => {
    g.beginPath();
    const pts = [];
    for (let x = 0; x <= W; x += 13) pts.push([x, r() * 2.4]);
    for (let y = 13; y <= H; y += 13) pts.push([W - r() * 2.4, y]);
    for (let x = W - 13; x >= 0; x -= 13) pts.push([x, H - r() * 2.4]);
    for (let y = H - 13; y > 0; y -= 13) pts.push([r() * 2.4, y]);
    pts.forEach(([x, y], i) => (i ? g.lineTo(x + dx, y + dy) : g.moveTo(x + dx, y + dy)));
    g.closePath();
  };
  g.fillStyle = 'rgba(0,0,0,0.55)'; shape(3, 5); g.fill();
  const body = g.createLinearGradient(0, 0, 0, H);
  for (const [o, c] of gold ? [[0, '#ffefb4'], [0.5, '#e8b84a'], [1, '#a9690f']] : [[0, '#cf2f16'], [1, '#86120a']]) body.addColorStop(o, c);
  g.fillStyle = body; shape(0, 0); g.fill();
  g.strokeStyle = gold ? '#5a1408' : '#f6d57c'; g.lineWidth = 2.4;
  g.strokeRect(6.5, 6.5, W - 13, H - 13);
  const ink = g.createLinearGradient(0, 10, 0, H - 10);
  ink.addColorStop(0, gold ? '#2a0c06' : '#fff6cc'); ink.addColorStop(1, gold ? '#120504' : '#f0bd4a');
  g.font = size + 'px ' + FACE;
  g.strokeStyle = gold ? 'rgba(255,240,190,0.5)' : '#4a0a04'; g.lineWidth = gold ? 1.5 : 5;
  g.fillStyle = ink;
  let x = 25;
  chars.forEach((ch, i) => {
    const cx = gold ? W / 2 + (i % 2 ? 29 : -29) : x + adv[i] / 2;
    const cy = gold ? H / 2 + (i < 2 ? -29 : 29) : H / 2 + 1;
    if (ch !== ' ') { g.strokeText(ch, cx, cy); g.fillText(ch, cx, cy); }
    x += adv[i];
  });
  g.globalCompositeOperation = 'destination-out';      // 찍힌 자국: 닳은 점들
  for (let i = 0; i < (gold ? 150 : 110); i++) {
    g.fillStyle = 'rgba(0,0,0,' + (0.35 + r() * 0.6).toFixed(2) + ')';
    g.beginPath(); g.arc(r() * W, r() * H, 0.4 + r() * r() * 2.6, 0, 6.283); g.fill();
  }
  return cv;
}

function place(cv, cls, parent) {
  cv.className = cls;
  if (cv.u) {
    cv.style.width = 'calc(' + cv.u[0] + ' * var(--t))';
    cv.style.height = 'calc(' + cv.u[1] + ' * var(--t))';
    if (cls === 'ti-seal') cv.style.left = 'calc(' + (-cv.u[0] / 2) + ' * var(--t))';
  }
  parent.appendChild(cv);
  return cv;
}

// ── 불티 ──────────────────────────────────────────────────────────────────────

const EMBER = ['#ffd76a', '#ff9a3c', '#fff1c0'];

/** 작은 캔버스(화면의 반 크기)에 불티 90개까지. 프레임마다 새로 만드는 것은 없다 */
function embers(cv) {
  const N = 90;
  const P = new Float32Array(N * 6);        // x y vx vy 남은 시간 크기
  const g = cv.getContext('2d');
  const rnd = lcg(5);
  let W = 2; let H = 2; let raf = 0; let last = 0; let acc = 0;
  const put = (x, y, vx, vy, life, size) => {
    for (let i = 0; i < N * 6; i += 6) {
      if (P[i + 4] > 0) continue;
      P[i] = x; P[i + 1] = y; P[i + 2] = vx; P[i + 3] = vy; P[i + 4] = life; P[i + 5] = size;
      return;
    }
  };
  const frame = (now) => {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    acc += dt;
    if (acc > 0.11) { acc = 0; put(rnd() * W, H * (0.5 + rnd() * 0.55), (rnd() - 0.5) * 10, -(10 + rnd() * 22), 1.8 + rnd() * 2.2, 1 + rnd() * 1.4); }
    g.clearRect(0, 0, W, H);
    for (let i = 0; i < N * 6; i += 6) {
      if (P[i + 4] <= 0) continue;
      P[i + 4] -= dt;
      P[i] += P[i + 2] * dt; P[i + 1] += P[i + 3] * dt;
      P[i + 2] *= 1 - 1.6 * dt; P[i + 3] = P[i + 3] * (1 - 1.6 * dt) - 14 * dt;
      g.globalAlpha = Math.min(1, P[i + 4] * 1.4) * 0.9;
      g.fillStyle = EMBER[(i / 6) % 3];
      g.fillRect(P[i], P[i + 1], P[i + 5], P[i + 5]);
    }
  };
  return {
    start() {
      const r = cv.getBoundingClientRect();
      W = cv.width = Math.max(2, Math.round(r.width / 2));
      H = cv.height = Math.max(2, Math.round(r.height / 2));
      g.globalCompositeOperation = 'lighter';
      last = performance.now();
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(frame);
    },
    /** 화면의 (fx, fy) 비율 자리에서 n 개가 터진다 */
    burst(fx, fy, n) {
      for (let i = 0; i < n; i++) {
        const a = rnd() * 6.283;
        const s = (50 + rnd() * 240) * (W / 640);
        put(fx * W + Math.cos(a) * 30, fy * H + Math.sin(a) * 10, Math.cos(a) * s, Math.sin(a) * s * 0.55 - 30, 0.5 + rnd() * 0.9, 1 + rnd() * 2.2);
      }
    },
    stop() { cancelAnimationFrame(raf); raf = 0; },
  };
}

// ── 타이틀 화면 ───────────────────────────────────────────────────────────────

const SHAKE = [[-15, 10], [13, -11], [-11, -6], [9, 8], [-7, 4], [5, -5], [-3, 2], [2, -1], [0, 0], [0, 0]];

/**
 * 타이틀 화면을 root(.ti-root) 안에 그린다. p = screens/title.js 의 plan().
 * → { settle() 가만히 다 보인 채로 · slam(o) 등장 → 누름을 받을 때 풀리는 약속 · skip() 영상 건너뛰기 · go() 시작 누름 · dispose() }
 */
export function mount(ctx, root, p) {
  const L = logoArt();
  const stage = el('div', 'ti-stage', root);
  const bg = el('div', 'ti-bg', stage);
  const showArt = (img, fade) => {
    if (!img || !root.isConnected && fade) return;
    img.className = 'ti-art';
    img.decoding = 'sync';           // 다시 붙일 때 빈 그림 한 장이 끼지 않게
    bg.appendChild(img);
    if (fade) img.animate([{ opacity: 0 }, { opacity: 1 }], 320);
  };
  if (C.img) showArt(C.img, false); else if (C.art) C.art.then((img) => showArt(img, true));
  const shade = el('div', 'ti-shade', stage);
  const fxCv = el('canvas', 'ti-fx', stage);
  const slash = el('div', 'ti-slash', stage);
  const lock = el('div', 'ti-lock', stage);
  const ink = place(L.ink, 'ti-ink', lock);
  const ring = el('div', 'ti-ring', lock);
  const logo = place(L.logo, 'ti-logo', lock);
  place(L.glint, 'ti-glint', lock);
  const seal = place(L.seal, 'ti-seal', lock);
  const tag = el('div', 'ti-tag', lock, t('title.tag'));
  const go = el('div', 'ti-go', stage);
  const goText = el('b', null, go, t('title.go.' + device(ctx)));
  let teams = 0; let heroes = 0;
  try { teams = ctx.data.listTeams().length; heroes = ctx.data.listHeroes().length; } catch { /* 데이터 없이도 뜬다 */ }
  const corners = [t('title.p1'), teams && heroes ? t('title.roster', { n: teams, h: heroes }) : '', t('title.ver'), t('title.coin')]
    .map((s, i) => el('div', 'ti-c ti-c' + (i + 1), stage, s));
  const flash = el('div', 'ti-flash', root);
  const fx = embers(fxCv);
  const timers = [];
  const at = (ms, fn) => timers.push(setTimeout(fn, ms));
  const offDev = ctx.bus ? ctx.bus.on('input:device', () => { goText.textContent = t('title.go.' + device(ctx)); }) : null;
  // 움직임은 모두 같은 시각(base)에서 잰다: 시작 시각을 두지 않으면 첫 그림이 늦게 나온 만큼 움직임만 밀려 영상 · 소리 · 타이머와 어긋난다
  let base = 0;
  const A = (node, frames, duration, delay = 0, easing = 'linear', fill = 'backwards', pseudoElement = null) => {
    const a = node.animate(frames, { duration, delay, easing, fill, pseudoElement });
    try { a.startTime = base; } catch { /* 그대로 둔다 */ }
    return a;
  };
  let unwatch = null;       // 영상이 맞는 순간에 가까워지기를 지켜보는 것을 그만두는 함수
  let skipNow = null;       // 영상이 도는 동안의 누름 = 건너뛰기
  const unit = () => (innerWidth < innerHeight ? innerWidth / 620 : Math.min(innerWidth / 1280, innerHeight / 720));
  const shake = (delay, k, n) => {
    const u = unit() * k;
    A(stage, SHAKE.slice(SHAKE.length - n).map(([x, y]) => ({ transform: 'translate(' + x * u + 'px,' + y * u + 'px)', easing: 'step-end' })), n * 16.7, delay, 'linear', 'none');
  };
  const lockY = () => { const r = lock.getBoundingClientRect(); const s = stage.getBoundingClientRect(); return (r.top - s.top) / Math.max(1, s.height); };

  /**
   * 등장을 건다: T ms 뒤에 붓이 가르고 로고가 떨어진다 → 누름을 받을 때 풀리는 약속. V = 그림 칸에서 돌고 있는 영상 | null,
   * small = 그때 그림 칸의 transform. 영상이면 T 는 두 발이 공에 닿는 그림이다: 거기서 영상을 HIT_STOP 동안 세우고, 로고가 떨어지면 다시 튼다.
   */
  function run(o, T, V, small) {
    const soft = p.soft;
    base = performance.now();
    root.classList.add('ti-live');
    const keep = !!V && V.meta.endsOnKeyArt !== false;     // 영상이 키아트 자세로 끝난다: 로고 밑에서 이어 돌다가 그림으로 넘어간다
    const LAND = T + (soft ? 140 : V ? HIT_STOP : 200);
    const SEAL = LAND + (soft ? 260 : 424);                // 낙관이 찍히는 순간
    if (V) {
      const v = V.v;
      const again = () => { if (V.film.isConnected) { const pr = v.play(); if (pr && pr.catch) pr.catch(() => {}); } };
      const done = () => { if (o.free) o.free(); };
      const fade = () => {
        if (!V.film.isConnected) return;
        base = performance.now();
        A(V.film, [{ opacity: 1 }, { opacity: 0 }], soft ? 220 : keep ? 50 : 30, 0, 'linear', 'forwards');
        at(soft ? 240 : 80, done);
      };
      // 위아래 검은 띠와 가장자리 어둠(::after)은 붓이 가를 때 위아래로 벌어지며 걷힌다
      A(V.film, [{ transform: 'none', opacity: 1 }, { transform: 'scaleY(1.14)', opacity: 0 }], 70, T, 'ease-in', 'both', '::after');
      if (!soft) { at(T, () => v.pause()); at(LAND, again); }
      // 또렷한 키아트로: 자세가 같으면 낙관이 찍힐 때 세 프레임에, 아니면 번쩍임 속에서. 그림이 아직 안 왔으면 올 때까지 영상의 끝 그림에 선다
      at(soft ? LAND + 100 : keep ? SEAL : LAND, () => { if (C.img) fade(); else if (C.art) C.art.then(fade); else done(); });
      const stop = (Number(V.meta.freezeAt) || 0) - (Number(V.meta.impactAt) || 0);
      if (stop > 0) at(LAND + stop * 1000, () => { if (V.film.isConnected) v.pause(); });
      A(shade, [{ opacity: 0 }, { opacity: 1 }], 120, T);
      A(bg, [{ transform: small }, { transform: 'none' }], LAND - T, T, 'ease-in');       // 멈춘 그림으로 밀고 들어간다
      bg.style.transform = '';
      fx.start();
    } else if (!p.still) {
      if (o.from === 'gate') A(bg, [{ transform: 'scale(0.9174)' }, { transform: 'none' }], 760, 0, 'cubic-bezier(.2,.7,.3,1)');
      else A(bg, [{ transform: 'scale(1.06)' }, { transform: 'none' }], LAND + 60, 0, 'ease-out');
      fx.start();
    }
    if (soft) {
      A(logo, [{ opacity: 0, transform: 'scale(1.05)' }, { opacity: 1, transform: 'none' }], 280, T, 'ease-out');
      A(ink, [{ opacity: 0 }, { opacity: 1 }], 280, T);
      A(flash, [{ opacity: 0 }, { opacity: 0.28, offset: 0.3 }, { opacity: 0 }], 600, T, 'linear', 'none');
      A(seal, [{ opacity: 0 }, { opacity: 1 }], 220, LAND + 260);
    } else {
      if (o.from === 'skip') A(flash, [{ opacity: 0.85 }, { opacity: 0 }], 130, 0, 'linear', 'none');
      A(slash, [{ opacity: 1, transform: 'rotate(-10deg) scaleX(0)' }, { opacity: 1, transform: 'rotate(-10deg) scaleX(1)', offset: 0.4 }, { opacity: 1, transform: 'rotate(-10deg) scale(1,0.5)', offset: 0.7 }, { opacity: 0, transform: 'rotate(-10deg) scale(1,0.06)' }], 200, T, 'ease-out', 'none');
      A(logo, [
        { opacity: 0, transform: 'scale(2.4)', easing: 'cubic-bezier(.55,0,1,.45)' },
        { opacity: 1, offset: 0.1 },
        { transform: 'scale(1)', offset: 0.37 },
        { transform: 'scale(0.935)', offset: 0.47 },
        { transform: 'scale(1.035)', offset: 0.72 },
        { transform: 'none' },
      ], 270, LAND - 100);
      A(ink, [{ opacity: 0, clipPath: 'inset(0 100% 0 0)' }, { opacity: 1, clipPath: 'inset(0 100% 0 0)', offset: 0.01 }, { opacity: 1, clipPath: 'inset(0 0 0 0)' }], 150, LAND - 10, 'cubic-bezier(.2,.8,.3,1)');
      A(flash, [{ opacity: 0 }, { opacity: 1, offset: 0.01 }, { opacity: 1, offset: 0.14 }, { opacity: 0 }], 250, LAND, 'linear', 'none');
      A(ring, [{ opacity: 1, transform: 'scale(0.12)' }, { opacity: 0, transform: 'scale(1.55)' }], 460, LAND, 'cubic-bezier(.1,.7,.3,1)', 'none');
      A(bg, [{ transform: 'scale(1.05)' }, { transform: 'none' }], 320, LAND, 'cubic-bezier(.2,.8,.3,1)', 'none');
      if (ctx.settings && ctx.settings.shakeScale === 0) { /* 흔들림 끔 */ } else { shake(LAND, 1, 10); shake(LAND + 424, 0.35, 5); }
      A(seal, [
        { opacity: 0, transform: 'rotate(-3deg) scale(2.3)', easing: 'cubic-bezier(.55,0,1,.45)' },
        { opacity: 1, offset: 0.2 },
        { transform: 'rotate(-3deg) scale(1)', offset: 0.55 },
        { transform: 'rotate(-3deg) scale(0.94)', offset: 0.7 },
        { transform: 'rotate(-3deg) scale(1)' },
      ], 170, LAND + 330);
      at(LAND, () => { fx.burst(0.5, lockY() + 0.04, 60); if (ctx.settings && ctx.settings.haptics && navigator.vibrate && !(navigator.userActivation && !navigator.userActivation.hasBeenActive)) { try { navigator.vibrate(40); } catch { /* 없어도 된다 */ } } });
    }
    A(tag, [{ opacity: 0, letterSpacing: '1.3em' }, { opacity: 1, letterSpacing: '0.5em' }], 280, LAND + 470, 'ease-out');
    A(go, [{ opacity: 0, transform: 'scale(1.3)' }, { opacity: 1, transform: 'none' }], 140, LAND + 690, 'ease-out');
    for (const c of corners) A(c, [{ opacity: 0 }, { opacity: 0.85 }], 200, LAND + 690);
    // 소리: 솟는 바람 → 큰북 + 쇠 울림 → 낙관. 처음(문 · 영상)에는 여기서 메뉴 곡이 들어온다
    const big = o.from !== 'cold';
    const rise = Math.min(LAND, 700) / 1000;
    if (V) play(ctx, 'thud', T / 1000, 0, 0.5);               // 공 차는 소리 → HIT_STOP 뒤의 큰북과 겹북이 된다 (솟는 바람은 영상과 함께 이미 돌고 있다)
    else play(ctx, 'rise', LAND / 1000 - rise, rise, big ? 0.5 : 0.3);
    play(ctx, 'slam', LAND / 1000, 0, big ? 0.44 : 0.3);      // 날것의 꼭대기 1.9 → 버스 앞에서 0.84 (오프라인 렌더로 잼)
    play(ctx, 'seal', (soft ? LAND + 330 : SEAL) / 1000, 0, 0.4);
    if (big && ctx.audio && ctx.audio.music) at(LAND, () => ctx.audio.music('menu', { fade: 0.4 }));
    // 영상이 스스로 끝났으면 안내가 뜬 뒤에야 누름을 받는다: 영상을 건너뛰려고 조금 늦게 누른 것이 출전으로 넘어가지 않게
    return new Promise((res) => at(LAND + (V ? 690 : 180), res));
  }

  return {
    settle() { /* CSS 의 놓임새가 곧 다 보인 모습이다 (자동 시험 · 화면 찍기: 움직임 없음) */ },

    /**
     * o = { from: 'clip' 막 돌기 시작한 영상에서(vid) | 'skip' 영상을 건너뛰고 | 'gate' 시작 문에서 바로 | 'cold' 다시 왔을 때,
     *       pre: 덮고 있던 문, vid: preRoll 이 준 { v, film, meta }, free() 영상을 놓는다 }
     * 영상이면 두 단계다: ① 영상을 그림 칸에 깔고 로고 없이 튼다(누르면 건너뛴다) ② 맞는 순간 LEAD 초 전에 등장을 그 순간에 맞춰 건다.
     * 무거운 일(화면 만들기 · 그림 올리기)은 ①에서 끝나, 맞는 순간에는 끊길 일이 없다.
     */
    slam(o) {
      const V = o.from === 'clip' && o.vid ? o.vid : null;
      if (o.pre) {
        o.pre.classList.add('ti-out');
        if (o.from === 'gate') o.pre.classList.add('ti-slow');
        at(o.from === 'gate' ? 360 : 140, () => { if (!V && o.free) o.free(); o.pre.remove(); });
      }
      if (!V) return run(o, o.from === 'gate' ? 500 : 0, null, '');   // 문에서 바로 오면 그림이 먼저 드러난다
      const v = V.v;
      const meta = V.meta;
      // 영상은 화면에 꽉 차게(FILM_MAX 보다 큰 화면에서는 그만큼 작게 가운데에) 돌고 키아트는 1.09배로 깔려 있다: 그림 칸을 영상의 크기로 줄여 둔다
      const c = Math.min(1, FILM_MAX / Math.max(1, bg.offsetHeight));
      const small = 'translateY(' + 0.38889 * (1 - c) * bg.offsetHeight + 'px) scale(' + c / 1.09 + ')';
      root.classList.add('ti-wait');
      const grn = V.film.querySelector('.ti-grn');
      if (grn) grn.style.opacity = Math.min(1, Math.max(0.4, bg.offsetHeight * c / 900));       // 알갱이는 늘인 만큼만 짙게 (작은 화면에서는 옅게)
      bg.style.transform = small;
      bg.appendChild(V.film);             // 같은 작업 안의 옮김이라 영상은 멈추지 않는다 (멈췄으면 다시 튼다)
      const resume = () => { if (v.paused) { const pr = v.play(); if (pr && pr.catch) pr.catch(() => {}); } };
      resume();
      // 맞는 순간: 목록의 impactAt. 없으면 영상의 끝(키아트 자세가 아니면 거기서 번쩍임 속으로 자른다)
      const last = Math.min(Number(meta.freezeAt) || Number(meta.duration) || 99, (v.duration || 99) - 0.05);
      const hit = Number(meta.impactAt) > 0 ? Math.min(Number(meta.impactAt), last) : last;
      const kill = play(ctx, 'rise', 0.1, Math.max(0.3, hit - v.currentTime - 0.1), 0.5);
      const onVis = () => { if (document.hidden) v.pause(); else resume(); };
      document.addEventListener('visibilitychange', onVis);
      return new Promise((res) => {
        let lastT = -1;
        let stuck = 0;
        unwatch = () => { clearInterval(id); document.removeEventListener('visibilitychange', onVis); skipNow = unwatch = null; };
        const fin = (skip) => {
          unwatch();
          root.classList.remove('ti-wait');
          if (!skip) { res(run(o, Math.max(0, (hit + 0.04 - v.currentTime) * 1000), V, small)); return; }   // 닿은 그림의 끝 = 첫 불꽃이 튀는 그림에 선다
          if (kill) kill();
          if (o.free) o.free();
          bg.style.transform = '';
          res(run({ from: 'skip' }, 0, null, ''));
        };
        const id = setInterval(() => {
          if (v.ended || v.currentTime >= hit - LEAD) { fin(false); return; }
          if (blocked()) return;
          stuck = v.currentTime === lastT ? stuck + 40 : 0;       // 멈춰 서면 기다리지 않는다
          lastT = v.currentTime;
          if (stuck > 1500) fin(true);
        }, 40);
        skipNow = () => fin(true);
      });
    },

    /** 영상이 도는 동안이면 건너뛴다. 등장이 시작된 뒤에는 아무 일도 없다 */
    skip() { if (skipNow) skipNow(); },

    go() {
      if (!p.live) return;
      go.classList.add('ti-hit');
      play(ctx, 'go', 0, 0, 0.5);
      if (p.soft) return;
      base = performance.now();
      // 번쩍임은 화면 층에 따로 올린다: 타이틀이 닫힌 뒤에도 남아, 메뉴가 그 빛 속에서 드러난다
      const over = el('div', 'ti-flash ti-over', root.parentNode);
      A(over, [{ opacity: 0.92 }, { opacity: 0.92, offset: 0.1 }, { opacity: 0.7, offset: 0.4 }, { opacity: 0 }], 500, 0, 'linear', 'none');
      setTimeout(() => over.remove(), 520);
      A(logo, [{ transform: 'scale(1)' }, { transform: 'scale(1.07)', offset: 0.3 }, { transform: 'none' }], 160, 0, 'ease-out', 'none');
      shake(0, 0.5, 6);
      fx.burst(0.5, lockY() + 0.04, 40);
    },

    dispose() {
      fx.stop();
      if (unwatch) unwatch();
      for (const id of timers) clearTimeout(id);
      if (offDev) offDev();
    },
  };
}

// ── 시작 문 · 인트로 영상 ─────────────────────────────────────────────────────

const running = (ctx) => !!(ctx.audio && ctx.audio.ac && ctx.audio.ac.state === 'running');
/** 지금 누름으로 소리를 풀어 본다 → 풀렸는가 (0.24초까지 기다린다). 소리를 낼 수 없는 브라우저면 물을 것이 없으니 true */
async function unlocked(ctx) {
  if (running(ctx) || !ctx.audio || !ctx.audio.unlock) return true;
  const got = ctx.audio.unlock();
  for (let i = 0; i < 12 && ctx.audio.ac && !running(ctx); i++) await later(20);
  if (!running(ctx)) return !ctx.audio.ac;
  got.then((ok) => { if (ok && ctx.bus) ctx.bus.emit('audio:unlocked', {}); });
  return true;
}

/**
 * 타이틀 앞의 차례를 돈다. pre = screens/title.js 가 이미 띄운 .ti-pre (p.gate 면 그 안에 문의 글자 줄).
 * 문: 아무 누름(→ 소리 있는 인트로) | 8초 뒤 스스로(→ 소리 없는 인트로). 영상: n 번째 편, 아무 누름은 건너뛰기.
 * → { from: 'clip' | 'skip' | 'gate', vid, free() 영상을 놓는다, calm 이때까지의 누름은 흘린다 }. pre 가 떼어졌으면(다른 화면이 떴다) 곧 끝난다.
 * 'clip' 은 영상이 돌기 시작하자마자 돌아온다: vid = { v, film, meta } 는 문 뒤에서 보이지 않게 돌고 있고, 타이틀의 slam() 이 이어받는다.
 */
export async function preRoll(ctx, pre, p, n, early) {
  const sp = pace(ctx);
  const alive = () => pre.isConnected;
  let pressed = early ? 'kb' : null;      // 누른 장치
  let wake = null;
  const out = { from: 'gate', vid: null, free: null, calm: 0 };
  const off = anyInput(ctx, (d) => { if (blocked() || performance.now() < out.calm) return; pressed = d; if (wake) wake(); });
  /** ms (가려진 동안은 세지 않는다)를 기다린다. 눌리면 바로 → true */
  const wait = (ms, onPress) => new Promise((res) => {
    let left = ms;
    const fin = (v) => { clearInterval(id); wake = null; res(v); };
    const id = setInterval(() => {
      if (!alive()) fin(false);
      else if (!blocked() && (left -= 50) <= 0) fin(false);
    }, 50);
    wake = onPress ? () => fin(true) : null;
  });
  let self = false;                       // 문이 스스로 열렸다
  let vid = null;
  const opening = p.clip ? loadClip(ctx, n).then((c) => (c && alive() ? openVideo(pre, c) : null), () => null).then((x) => { vid = x; return x; }) : null;
  if (ctx.audio && ctx.audio.music) ctx.audio.music(null, { fade: 0.3 });
  try {
    if (p.gate) {
      const gate = pre.querySelector('.ti-gate');
      preload(ctx).font.then(() => { if (alive() && gate) gate.insertBefore(place(sealArt(t('title.name'), true), 'ti-gseal', gate), gate.firstChild); });
      // 패드의 누름으로는 소리가 풀리지 않는 브라우저가 많다: 처음 한 번은 문에 머물며 화면을 누르라고 알린다. 다시 누르면 소리 없이 간다
      let sound = pressed || await wait(8000 / sp, true);
      if (sound && pressed === 'pad' && !(await unlocked(ctx)) && alive()) {
        gate.querySelector('.ti-gline b').textContent = t('title.gate.pad');
        el('div', 'ti-gsound', gate, t('title.gate.sound'));
        pressed = null;
        sound = await wait(8000 / sp, true) && pressed !== 'pad';
      }
      // 문을 연 누름(두 글쇠를 한꺼번에 누르기도 한다)과, 스스로 열리는 문을 보고 누른 것이 영상까지 건너뛰지 않게 잠깐 귀를 닫는다
      self = !pressed;
      out.calm = performance.now() + (self ? 450 : 150);
      pre.classList.add('ti-open');
      if (sound) {
        for (let i = 0; i < 12 && !running(ctx); i++) await later(20);
        play(ctx, 'seal', 0, 0, 0.5);
      }
    }
    pressed = null;
    if (!opening || !alive()) return out;
    // 영상: 쓸 때부터 1.5초 안에 첫 그림이 돌지 않으면 그냥 로고로 간다
    const dead = performance.now() + 1500;
    await Promise.race([opening, later(1500)]);
    if (!vid || !alive()) return out;
    const v = vid.v;
    const started = await Promise.race([
      new Promise((res) => {
        v.addEventListener('playing', () => res(true), { once: true });
        const pr = v.play();
        if (pr && pr.catch) pr.catch(() => res(false));
      }),
      later(Math.max(50, dead - performance.now())).then(() => false),
    ]);
    if (!started || !alive()) return out;
    if (pressed) { v.pause(); out.from = 'skip'; return out; }
    if (self) out.calm = performance.now() + 450;
    out.from = 'clip';
    out.vid = vid;
    return out;
  } finally {
    off();
    // 늦게 온 영상도 놓는다. 쓴 영상은 또렷한 키아트로 넘어간 뒤(slam 의 o.free) 놓는다
    out.free = () => { if (opening) opening.then((x) => { if (x) x.free(); }); };
    if (out.from === 'gate' || !alive()) out.free();
  }
}

/**
 * 타이틀 화면의 본체. screens/title.js 가 문(pre)을 띄우고 이 모듈을 받은 뒤 부른다 → Promise<'menu' | 'attract'>.
 * p = 그쪽의 plan(), early = 모듈이 오기 전에 이미 눌렸는가, S = 그쪽의 세션 상태 { seen, n }, stale() = 그사이 다른 화면이 떴는가.
 * onReady() = 누름을 받기 시작할 때.
 */
export async function title(ui, p, pre, early, S, stale, onReady = () => {}) {
  const ctx = ui.ctx;
  const loading = preload(ctx);
  let roll = { from: 'cold', vid: null, free: null, calm: 0 };
  if (pre) roll = await preRoll(ctx, pre, p, S.n, early);
  else if (!loading.ready) await Promise.race([Promise.all([loading.logo, loading.art]), later(p.live ? 500 : 3000)]);
  // 그사이 다른 화면이 떴으면(타이틀을 다시 불렀거나 장면이 바뀌었다) 이 호출은 끝나지 않은 채로 둔다 — 옛 흐름이 새 화면을 덮지 않게
  if (stale() || (pre && !pre.isConnected)) { if (roll.free) roll.free(); if (pre) pre.remove(); return new Promise(() => {}); }
  if (roll.from !== 'gate' && roll.from !== 'cold') S.n += 1;
  S.seen = true;

  let m = null;
  let off = null;
  let idle = 0;
  return ui.screen({
    name: 'title', cls: 'ti-root', back: null,
    build: (root, kit) => {
      m = mount(ctx, root, p);
      let armed = !p.live;
      let gone = false;
      const fire = () => {
        if (gone || !kit.alive()) return;
        gone = true;
        kit.sfx('ui_start');
        m.go();
        // 바로 닫지 않는다: 같은 누름(menu:nav 의 ok)이 새로 뜬 메뉴의 첫 칸까지 넘어가지 않게, 번쩍이는 동안 기다린다
        setTimeout(() => kit.close('menu'), p.live ? (p.soft ? 120 : 180) : 0);
      };
      // 누름 하나에 한 걸음: 문 → 영상 → 타이틀 → 메뉴. 로고가 떨어지는 동안의 누름은 모아 두지 않는다 (모아 두면 영상과 타이틀이 함께 넘어간다)
      off = anyInput(ctx, () => { if (blocked() || performance.now() < roll.calm) return; if (armed) fire(); else m.skip(); });
      if (!p.live) { m.settle(); onReady(); return; }
      // 화면의 이름(data-screen)은 시작 누름을 받을 때부터 'title' 이다: 그 이름을 기다렸다가 누르는 자동 시험이 영상을 건너뛰기만 하고 멈추지 않게
      kit.root.dataset.screen = 'intro';
      m.slam({ from: roll.from, pre, vid: roll.vid, free: roll.free }).then(() => {
        kit.root.dataset.screen = 'title';
        armed = true;
        onReady();
        // 로고가 선 뒤로 가만히 두면 시연으로. 탭이 가려진 동안은 세지 않는다
        let left = IDLE_MS / pace(ctx);
        idle = setInterval(() => {
          if (gone || !kit.alive()) { clearInterval(idle); return; }
          if (!blocked() && (left -= 250) <= 0) { gone = true; kit.close('attract'); }
        }, 250);
      });
    },
  }).then((v) => {
    clearInterval(idle);
    if (off) off();
    if (m) m.dispose();
    if (pre) pre.remove();
    if (roll.free) roll.free();
    return v;
  });
}

/** 시연 경기 위의 "시연 중" 띠와 깜빡이는 안내 → 지우는 함수 */
export function demoRibbon(ctx) {
  const host = ctx.dom && ctx.dom.system;
  if (!host) return () => {};
  const box = el('div', 'ti-demo ti-live', host);
  el('div', 'ti-rib', box, t('title.demo'));
  el('b', null, el('div', 'ti-go', box), t('title.go.' + device(ctx)));
  return () => box.remove();
}

/**
 * 시연 (scenes/menu.js 의 'attract'): 관전 경기 위에 띠와 깜빡이는 안내를 올리고 경기를 잇는다.
 * 아무 키 · 누름 · 패드 단추면 바로 back('input'), 경기가 실제로 돈 시간이 ms 를 넘으면 back('loop') — 타이틀이 인트로부터 다시 튼다.
 * o = { alive() 이 흐름이 아직 살아 있는가, match(i) → i 번째 관전 경기를 열고 끝날 때 풀리는 약속(null = 그만), back(cue), ms }
 */
export async function attract(ctx, o) {
  let over = false;
  let ran = 0;
  const offRibbon = demoRibbon(ctx);
  const clear = () => { clearInterval(timer); offRibbon(); offInput(); };
  const end = (cue) => {
    if (over) return;
    over = true;
    clear();
    o.back(cue);
  };
  const offInput = anyInput(ctx, () => end('input'), true);
  const limit = o.ms / pace(ctx);
  const timer = setInterval(() => {
    if (!o.alive()) { clear(); return; }
    if (document.hidden) return;
    if (ctx.match && ctx.loop && ctx.loop.running && !ctx.loop.paused) ran += 250;
    if (ran >= limit) end('loop');
  }, 250);
  try {
    for (let i = Date.now() % 89; o.alive() && !over; i++) if (await o.match(i, () => over) === null) break;
  } finally {
    clear();
  }
}
