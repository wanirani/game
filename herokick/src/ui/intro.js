// src/ui/intro.js — 타이틀 등장 연출 (담당 ui). screens/title.js 와 scenes/menu.js 가 import() 로 받는다:
// 시작 문이 먼저 뜨고 이 모듈은 그 뒤에서 온다(타이틀까지 받는 양에 들지 않는다 — 17.4절).
// 시작 문 → (인트로 영상: assets/video/intro.json 의 clips 에서 한 편) → 붓 베기 · 번쩍 · 로고 쾅 · 낙관 · 깜빡이는 안내.
// 영상은 기다리지 않는다: 쓸 때부터 1.5초 안에 돌지 않으면 키아트 위의 로고 쾅으로 간다. 목록에 없는 파일은 받으러 가지 않는다.
// 소리는 여기서 만든 WebAudio 스팅어(믹서의 효과음 버스로, 읽기만). 녹음한 소리가 생기면 sting() 만 바꾸면 된다.

import { t, keyDevice } from './text.js';
import { el } from './hud.js';

const FONT = 'HK Brush';
const FACE = '"' + FONT + '", "HK Title", "Malgun Gothic", sans-serif';
const ART = 'ui/bg_title.webp';
const LIST = 'video/intro.json';
const C = { font: null, art: null, img: null, warm: false, list: null, clip: new Map(), noise: null, logo: null };

export const later = (ms) => new Promise((r) => setTimeout(r, ms));
/** 주소의 speed: 긴 기다림(문 8초 · 가만히 25초 · 시연 40초)을 그만큼 줄인다 (시험용) */
export const pace = (ctx) => Math.max(0.1, Number(ctx.params && ctx.params.speed) || 1);
const coarse = () => typeof matchMedia === 'function' && (navigator.maxTouchPoints || 0) > 0 && matchMedia('(pointer: coarse)').matches;
/** 탭이 가려졌거나 "가로로 돌려 주세요" 가 덮고 있다 — 시간을 세지 않고 누름도 받지 않는다 */
const blocked = () => document.hidden || (coarse() && matchMedia('(orientation: portrait)').matches);
const lcg = (seed) => { let s = seed >>> 0; return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296); };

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
  const key = (ev) => {
    if (ev.repeat || ev.ctrlKey || ev.altKey || ev.metaKey || /^(Backquote|F\d|Tab|Shift|Control|Alt|Meta|OS)/.test(ev.code)) return;
    fn('kb');
  };
  const ptr = (ev) => { if (!ev.button) fn(ev.pointerType === 'touch' ? 'touch' : 'kb'); };
  let held = true;
  const id = poll ? setInterval(() => {
    let down = false;
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    for (let i = 0; i < pads.length; i++) if (pads[i]) for (const b of pads[i].buttons) if (b.pressed) down = true;
    if (down && !held) fn('pad');
    held = down;
  }, 90) : 0;
  const offNav = !poll && ctx.bus ? ctx.bus.on('menu:nav', () => { if (ctx.input && ctx.input.lastDevice === 'pad') fn('pad'); }) : null;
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
        const f = new FontFace(FONT, 'url("' + A.url('fonts/brush.woff2') + '")');
        await f.load();
        document.fonts.add(f);
        return true;
      } catch { return false; }
    })();
  }
  if (!C.art) C.art = (A ? A.image(ART) : Promise.resolve(null)).then((img) => { C.img = img; return img; }, () => null);
  if (!C.warm) {
    C.font.then(() => { try { logoArt(); } catch { /* 그릴 때 다시 해 본다 */ } });    // 로고는 등장 전에 미리 그려 둔다 (쾅 하는 순간에 끊기지 않게)
    Promise.all([C.font, C.art]).then(() => { C.warm = true; });
  }
  return { font: C.font, art: C.art, ready: C.warm };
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
    const lite = !!(conn && conn.saveData) || Math.min(screen.width, screen.height) <= 520;
    const path = lite && typeof meta.small === 'string' && A.has(meta.small) === true ? meta.small : meta.file;
    if (!C.clip.has(path)) {
      // Blob 으로 받는다: 정적 호스팅이 video/mp4 로 주지 않거나 Range 를 몰라도 돌고, 시연 뒤에 다시 틀 때 다시 받지 않는다
      C.clip.set(path, fetch(A.url(path)).then((r) => (r.ok ? r.blob() : null))
        .then((b) => (b ? { meta, blob: b.slice(0, b.size, 'video/mp4') } : null)).catch(() => null));
    }
    return C.clip.get(path);
  });
}

/** 받아 둔 영상을 host 에 올린다 → Promise<{ v, meta, free() } | null>. 소리 없이 · 화면 안에서(iOS) · 다 쓰면 free 로 놓는다 */
function openVideo(host, clip) {
  return new Promise((resolve) => {
    const v = document.createElement('video');
    const url = URL.createObjectURL(clip.blob);
    let state = 0;
    const free = () => {
      if (state === 2) return;
      state = 2;
      try { v.pause(); v.removeAttribute('src'); v.load(); } catch { /* 이미 놓았다 */ }
      v.remove();
      URL.revokeObjectURL(url);
    };
    const end = (ok) => {
      if (state) return;
      if (ok) { state = 1; resolve({ v, meta: clip.meta, free }); } else { free(); resolve(null); }
    };
    v.className = 'ti-vid';
    v.muted = true; v.defaultMuted = true; v.playsInline = true; v.preload = 'auto'; v.disablePictureInPicture = true;
    v.setAttribute('muted', ''); v.setAttribute('playsinline', '');
    v.addEventListener('loadedmetadata', () => end(true), { once: true });
    v.addEventListener('error', () => end(false), { once: true });
    v.src = url;
    host.appendChild(v);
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
  const draw = wordmark(t('title.name'));
  const r = lcg(20261220);
  const K = 2;

  // 금박: 위는 밝고 가운데 아래에 어두운 띠 (오락실 로고의 크롬 금)
  const [leaf, h] = canvas(BW, BH, K);
  const grad = h.createLinearGradient(0, -100, 0, 112);       // 글자마다 그 글자의 가운데가 0 이다 (draw 가 옮겨 놓는다)
  for (const [o, c] of [[0, '#fff0a0'], [0.22, '#ffc928'], [0.5, '#ea9410'], [0.6, '#8e4406'], [0.7, '#d98c1a'], [1, '#ffd650']]) grad.addColorStop(o, c);
  h.fillStyle = grad;
  draw(h, 0);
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
  rim(1.8, 2.8, 'rgba(255,253,225,0.95)');

  // 테두리: 검은 먹 → 붉은 옻 → 금 → 검은 줄. 맨 밑의 검은 덩어리에 불빛과 그림자를 한 번만 건다
  const [logo, g] = canvas(BW, BH, K);
  q.globalCompositeOperation = 'source-over';
  q.clearRect(0, 0, BW, BH);
  q.strokeStyle = '#090507'; draw(q, 30);
  g.shadowColor = 'rgba(255,120,24,0.75)'; g.shadowBlur = 24 * K;
  g.drawImage(tmp, 0, 0, BW, BH);
  g.shadowColor = 'rgba(0,0,0,0.8)'; g.shadowBlur = 18 * K; g.shadowOffsetY = 12 * K;
  g.drawImage(tmp, 0, 0, BW, BH);
  g.shadowColor = 'transparent';
  for (const [c, w] of [['#8a180a', 20], ['#f6d472', 12], ['#190905', 7]]) { g.strokeStyle = c; draw(g, w); }
  g.drawImage(leaf, 0, 0, BW, BH);

  const [glint, w] = canvas(BW, BH, 1);
  w.fillStyle = '#fff'; draw(w, 0);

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

  C.logo = { ink, logo, glint, seal: sealArt(t('title.sub'), false) };
  return C.logo;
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
 * → { settle() 가만히 다 보인 채로 · slam(o) 등장 → 누름을 받을 때 풀리는 약속 · go() 시작 누름 · dispose() }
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
  el('div', 'ti-shade', stage);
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
  const A = (node, frames, duration, delay = 0, easing = 'linear', fill = 'backwards') => node.animate(frames, { duration, delay, easing, fill });
  const unit = () => (innerWidth < innerHeight ? innerWidth / 620 : Math.min(innerWidth / 1280, innerHeight / 720));
  const shake = (delay, k, n) => {
    const u = unit() * k;
    A(stage, SHAKE.slice(SHAKE.length - n).map(([x, y]) => ({ transform: 'translate(' + x * u + 'px,' + y * u + 'px)', easing: 'step-end' })), n * 16.7, delay, 'linear', 'none');
  };
  const lockY = () => { const r = lock.getBoundingClientRect(); const s = stage.getBoundingClientRect(); return (r.top - s.top) / Math.max(1, s.height); };

  return {
    settle() { /* CSS 의 놓임새가 곧 다 보인 모습이다 (자동 시험 · 화면 찍기: 움직임 없음) */ },

    /** o = { from: 'clip' 영상의 멈춘 그림에서 | 'skip' 영상을 건너뛰고 | 'gate' 시작 문에서 바로 | 'cold' 다시 왔을 때, pre: 덮고 있던 문 · 영상, free() } */
    slam(o) {
      const soft = p.soft;
      root.classList.add('ti-live');
      const T = o.from === 'gate' ? 500 : 0;             // 문에서 바로 오면 그림이 먼저 드러난다
      const LAND = T + (soft ? 140 : 200);
      if (o.pre) {
        o.pre.classList.add('ti-out');
        if (o.from === 'gate') o.pre.classList.add('ti-slow');
        at(o.from === 'gate' ? 360 : 140, () => { if (o.free) o.free(); o.pre.remove(); });
      }
      if (!p.still) {
        // 영상의 마지막 그림은 키아트와 같은 자세다: 그 크기(화면에 꽉 찬)에서 시작해 로고가 떨어지는 순간 제자리로 당긴다
        if (o.from === 'clip') A(bg, [{ transform: 'scale(0.9174)' }, { transform: 'none' }], LAND, 0, 'cubic-bezier(.6,0,1,.5)');
        else if (o.from === 'gate') A(bg, [{ transform: 'scale(0.9174)' }, { transform: 'none' }], 760, 0, 'cubic-bezier(.2,.7,.3,1)');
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
        A(slash, [{ opacity: 1, transform: 'rotate(-6deg) scaleX(0)' }, { opacity: 1, transform: 'rotate(-6deg) scaleX(1)', offset: 0.45 }, { opacity: 0, transform: 'rotate(-6deg) scale(1,0.15)' }], 190, T, 'ease-out', 'none');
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
        at(LAND, () => { fx.burst(0.5, lockY() + 0.04, 60); if (ctx.settings && ctx.settings.haptics && navigator.vibrate) { try { navigator.vibrate(40); } catch { /* 없어도 된다 */ } } });
      }
      A(tag, [{ opacity: 0, letterSpacing: '1.3em' }, { opacity: 1, letterSpacing: '0.5em' }], 280, LAND + 470, 'ease-out');
      A(go, [{ opacity: 0, transform: 'scale(1.3)' }, { opacity: 1, transform: 'none' }], 140, LAND + 690, 'ease-out');
      for (const c of corners) A(c, [{ opacity: 0 }, { opacity: 0.85 }], 200, LAND + 690);
      // 소리: 솟는 바람 → 큰북 + 쇠 울림 → 낙관. 처음(문 · 영상)에는 여기서 메뉴 곡이 들어온다
      const big = o.from !== 'cold';
      const rise = Math.min(LAND, 700) / 1000;
      play(ctx, 'rise', LAND / 1000 - rise, rise, big ? 0.5 : 0.3);
      play(ctx, 'slam', LAND / 1000, 0, big ? 0.44 : 0.3);      // 날것의 꼭대기 1.9 → 버스 앞에서 0.84 (오프라인 렌더로 잼)
      play(ctx, 'seal', (LAND + 330 + (soft ? 0 : 94)) / 1000, 0, 0.4);
      if (big && ctx.audio && ctx.audio.music) at(LAND, () => ctx.audio.music('menu', { fade: 0.4 }));
      return new Promise((res) => at(LAND + 180, res));
    },

    go() {
      if (!p.live) return;
      go.classList.add('ti-hit');
      play(ctx, 'go', 0, 0, 0.5);
      if (p.soft) return;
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
      for (const id of timers) clearTimeout(id);
      if (offDev) offDev();
    },
  };
}

// ── 시작 문 · 인트로 영상 ─────────────────────────────────────────────────────

/**
 * 타이틀 앞의 차례를 돈다. pre = screens/title.js 가 이미 띄운 .ti-pre (p.gate 면 그 안에 문의 글자 줄).
 * 문: 아무 누름(→ 소리 있는 인트로) | 8초 뒤 스스로(→ 소리 없는 인트로). 영상: n 번째 편, 아무 누름은 건너뛰기.
 * → { from: 'clip' | 'skip' | 'gate', free() 영상을 놓는다 }. pre 가 떼어졌으면(다른 화면이 떴다) 곧 끝난다.
 */
export async function preRoll(ctx, pre, p, n, early) {
  const sp = pace(ctx);
  const alive = () => pre.isConnected;
  let pressed = !!early;
  let wake = null;
  const off = anyInput(ctx, () => { if (blocked()) return; pressed = true; if (wake) wake(); });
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
  const out = { from: 'gate', free: null };
  let vid = null;
  const opening = p.clip ? loadClip(ctx, n).then((c) => (c && alive() ? openVideo(pre, c) : null), () => null).then((x) => { vid = x; return x; }) : null;
  if (ctx.audio && ctx.audio.music) ctx.audio.music(null, { fade: 0.3 });
  try {
    if (p.gate) {
      const gate = pre.querySelector('.ti-gate');
      preload(ctx).font.then(() => { if (alive() && gate) gate.insertBefore(place(sealArt(t('title.name'), true), 'ti-gseal', gate), gate.firstChild); });
      const sound = pressed || await wait(8000 / sp, true);
      pre.classList.add('ti-open');
      if (sound) {
        for (let i = 0; i < 12 && !(ctx.audio && ctx.audio.ac && ctx.audio.ac.state === 'running'); i++) await later(20);
        play(ctx, 'seal', 0, 0, 0.5);
      }
    }
    pressed = false;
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
    v.classList.add('ti-on');
    const meta = vid.meta;
    const end = Math.min(Number(meta.freezeAt) || Number(meta.duration) || 99, (v.duration || 99) - 0.05);
    const kills = [play(ctx, 'rise', 0.1, Math.max(0.3, end - 0.1), 0.34), Number(meta.impactAt) > 0 ? play(ctx, 'thud', Number(meta.impactAt), 0, 0.5) : null];
    const onVis = () => { if (document.hidden) v.pause(); else { const pr = v.play(); if (pr && pr.catch) pr.catch(() => {}); } };
    document.addEventListener('visibilitychange', onVis);
    out.from = await new Promise((res) => {
      let lastT = -1; let stuck = 0;
      const fin = (how) => { clearInterval(id); wake = null; res(how); };
      const id = setInterval(() => {
        if (!alive()) return fin('skip');
        if (v.ended || v.currentTime >= end) return fin('clip');
        if (blocked()) return undefined;
        stuck = v.currentTime === lastT ? stuck + 40 : 0;       // 멈춰 서면 기다리지 않는다
        lastT = v.currentTime;
        return stuck > 1500 ? fin('skip') : undefined;
      }, 40);
      wake = () => fin('skip');
      if (pressed) fin('skip');
    });
    document.removeEventListener('visibilitychange', onVis);
    v.pause();
    if (out.from === 'skip') for (const k of kills) if (k) k();
    return out;
  } finally {
    off();
    // 늦게 온 영상도 놓는다. 쓴 영상은 문과 함께 사라질 때(slam 의 o.free) 놓는다
    out.free = () => { if (opening) opening.then((x) => { if (x) x.free(); }); };
    if (out.from === 'gate' || !alive()) out.free();
  }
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
