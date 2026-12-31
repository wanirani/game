// src/audio/stands.js — 응원석의 지휘 (ARCHITECTURE 13.7절). 담당 audio.
//# allFunctionsCalledOnLoad
//
// 누가 언제 소리 내는가: 동네(0 · 1단계)는 이웃 열 명의 말과 떼 소리 · 물병과 장구 · 아침 운동장의 바닥 소리, 그 위 단계와 영웅 경기는 관중석의 깔개 셋 · 함성 · 서포터스의 북과 구호.
// 경기의 사건과 상태는 읽기만 한다. 난수는 제 것이다(sim 의 난수를 쓰지 않는다): 같은 경기라도 소리는 달라도 된다.
// 시계는 소리 시계(ac.currentTime) 하나다: 일시정지로 소리가 자면 지휘도 함께 자고, 깨면 그 자리에서 이어진다. 프레임이 밀려도 늦은 말은 버리지 몰아 내지 않는다.
// 경기에는 노래가 없다(소유자: "노래는 게임 모드 들어가면 안나와야지"): 트로트는 구단 화면의 것이고, 서포터스도 응원가를 부르지 않는다. 북과 외치는 구호가 그 자리를 채운다. 동네의 박수와 장단은 제 박(BEAT)을 탄다.
// 표는 stands_table.js. 녹음이 아직 없으면(live 가 거짓) 예전의 합성 관중(crowd.js)이 그대로 낸다 — 둘이 함께 나는 일은 없다.

import { BALANCE } from '../data/index.js';
import { clamp, dbToGain, busGain, holdParam } from './mixer.js';
import { TIERS, SAY, WHO_DB, PAIRS, PA_OF, LOOSE, BEATS, loudOf, peopleOf } from './stands_table.js';

const BAR = 2;                   // 초 — 서포터스의 한 마디 (120 bpm)
const BEAT = 240 / 126;          // 초 — 동네의 물병과 장구의 한 마디: 두 녹음이 126 bpm 이다
const PRE = 0.1;                 // 초 — 박자가 있는 녹음은 첫 박이 여기 있다
const AHEAD = 0.36;              // 초 — 박자의 일은 이만큼 앞서 건다
const WHO_GAP = 7, SAME_SEC = 60, SAME_N = 14;       // 한 사람의 말 사이 · 같은 말이 다시 나오기까지
const ANSWER = 1.0, ROOM = 0.4;  // 주고받는 말의 시작 사이(초) · 앞의 말이 끝나고 새 말까지의 숨
const CALM = 0.45;               // 급하지 않은 말은 공과 몸이 부딪는 소리가 이만큼(초) 없을 때 꺼낸다
const CHEER_SEC = 25;            // 떼로 외치는 '힘내라' 사이
const BOTTLE = 0.14;             // 물병 박수가 차지해도 되는 경기 시간의 몫
const ALONE = 3.2;               // 초 — 동네에서 사람의 소리가 이만큼 비면 박수나 장단으로 채운다 (노래가 없으니 사람들이 경기를 채운다)
const FOE_GAP = [20, 31];        // 원정 구석이 쉬는 가장 짧은 사이 (초): 우리 구호가 끝나기를 기다리는 몫까지 더하면 25 ~ 40초에 한 번이 된다
const MAX = 8;                   // 한꺼번에 나는 응원석의 소리 (깔개 · 북은 빼고)
const HUMAN = /^(town_|pa_|clap|bottle|janggu|roar|groan|call_|away|jeer|region_go)/;
const HUSH = new Set(['touch', 'trap', 'shoulder', 'shirt', 'land', 'jump', 'bounce_dirt', 'bounce_grass', 'whiff', 'count_tick']), HUSH_GAIN = 0.5;      // 말이 나는 동안 6 dB 작게 시작하는 소리 (발소리도)
const FADE = 0.027;              // 말을 끊을 때의 시상수: 80 ms 에 사라진다
const DEF_VOL = BALANCE.modes.options.volume;
const BUS = 20 * Math.log10(busGain('crowd', DEF_VOL.crowd));
const SFX_BUS = 20 * Math.log10(busGain('sfx', DEF_VOL.sfx));

/** 확성기 · 장내 방송 스피커: [높은 통과, 낮은 통과, 찌그러짐, 되울림 [초, dB] …, 크기 맞춤 dB (찌그러뜨리며 커진 만큼 — 잰 값)] */
const HORN = {
  mega: [450, 3400, 2.2, [[0.09, -18]], -2.8],
  bad: [400, 2800, 3, [[0.18, -11]], -6.9],
  mid: [300, 4200, 1.6, [[0.25, -13]], -1.5],
  clear: [220, 6000, 1, [[0.24, -13], [0.45, -18]], 0],
  big: [180, 6500, 1, [[0.31, -12], [0.62, -17], [0.98, -22]], 0],
};

function rngOf(seed) {
  let s = (seed ^ 0x9E3779B9) >>> 0;
  return () => { s = (s + 0x6D2B79F5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/** 스피커의 찌그러짐 (tanh) */
function drive(ac, k) {
  const w = ac.createWaveShaper(), n = 1025, c = new Float32Array(n);
  for (let i = 0; i < n; i++) { const x = (i / (n - 1)) * 2 - 1; c[i] = Math.tanh(x * k) / Math.tanh(k); }
  w.curve = c;
  return w;
}
function filter(ac, type, f, q = 0.707, gain = 0) {
  const b = ac.createBiquadFilter();
  b.type = type; b.frequency.value = f; b.Q.value = q;
  if (gain) b.gain.value = gain;
  return b;
}
const chain = (...n) => { for (let i = 1; i < n.length; i++) n[i - 1].connect(n[i]); return n[n.length - 1]; };

export class Stands {
  /** sys = AudioSys (소리가 풀려 있다), plan = stands_table.js standsFor 의 값 */
  constructor(sys, plan, match) {
    this.sys = sys;
    this.ac = sys.ac;
    this.plan = plan;
    this.T = TIERS[plan.key];
    this.town = plan.career && plan.key <= 1;
    this.live = false; this.tight = false; this.joAt = 0; this.gloom = 0;
    this.main = plan.home ? 0 : 1;             // 관중석의 큰 쪽이 응원하는 팀 (우리 = 0)
    this.rng = rngOf(((match && match.cfg && match.cfg.seed) | 0) + plan.n * 7919);
    this.who = peopleOf(plan);
    this.gap = this.T.gap * (plan.key === 0 && plan.n < 6 ? 1.7 : plan.key === 0 && plan.n < 18 ? 1.25 : 1);
    this.nodes = [];
    this.vs = [];                              // 울리는 소리 { name, end, src, g, word }
    this.q = [];                               // 말할 차례 { sit, at, late, rank, who, id, pa }
    this.job = [];                             // 때가 되면 할 일 { at, fn }
    this.cd = Object.create(null);
    this.whoAt = Object.create(null);
    this.said = Object.create(null);
    this.paired = new Set();
    this.nSaid = 0;
    this.lineAt = -10; this.lineEnd = -10; this.lineRank = 0; this.cur = null;
    this.quietUntil = 0;                       // 이때까지 새 말을 꺼내지 않는다 (강한 타격 · 선수의 부름)
    this.hitUntil = 0; this.contactAt = -9;    // 강한 타격의 창 · 마지막으로 공이나 몸이 부딪은 때
    this.bottled = 0; this.wokeAt = 0;         // 물병 박수가 난 시간(초)
    this.tail = 0;                             // 경기 장면이 닫힌 뒤 기록 화면에서 이어 나는 끝 (0 = 아니다)
    this.soundAt = -10;                        // 마지막 새 소리
    this.humanAt = 0;                          // 사람의 소리(말 · 떼 · 박수)가 마지막으로 끝난 때
    this.idleGap = 5;
    this.D = [0, 0]; this.d = 0; this._swell = { a: 0, until: 0 };
    this.pass = [0, 0]; this.own = -1; this.ownAt = 0;
    this.late = false; this.over = false; this.period = 0; this.scene = 0;
    this.rally = { on: false, main: false, at: 0, n: 0 };      // 따라붙는 팀 (POLISH_SPEC 4.3): 응원이 한 단계 크다
    this.tackAt = -99;                         // 태클에 마지막으로 답한 때
    this.callAt = 1e9; this.lastCall = ''; this.barAt = 0; this.drumTo = 0; this.drumHi = false;
    // 구단마다의 북과 구호 · 두 응원석 (TOP_SPEC 9.3 ~ 9.5)
    this.runTo = 0; this.tailTo = 0; this.foeAt = 0;      // 달리는 장단 · 구단의 장단이 작게 이어지는 때 · 구석이 다시 외쳐도 되는 때
    this.first = !plan.voice;                  // 첫 구호는 구단의 것이다
    this.sang = false; this.burst = 0; this.starAt = -99; this.starSeen = plan.star === undefined; this.clapAt = 0;
    this.bed = null;
    this.setAt = 0;
    this._build();
  }

  get words() { const s = this.sys.ctx.settings; return !(s && s.crowdVoice === false); }

  // ── 그래프 ──

  _pan(v) { const ac = this.ac; const p = ac.createStereoPanner ? ac.createStereoPanner() : ac.createGain(); if (p.pan) p.pan.value = v; return p; }

  _build() {
    const ac = this.ac, mix = this.sys.mix, G = (v = 1) => { const g = ac.createGain(); g.gain.value = v; this.nodes.push(g); return g; };
    this.out = G();
    this.out.connect(mix.input.crowd);
    // 확성기 · 장내 방송
    const H = HORN[this.T.pa];
    if (H) {
      const [hp, lp, k, echo, trim] = H;
      const inp = G(), sum = G(dbToGain(trim)), pan = this.hornPan = this._pan(0);
      chain(inp, filter(ac, 'highpass', hp), filter(ac, 'lowpass', lp), k > 1 ? drive(ac, k) : G(), sum, pan, this.out);
      for (const [sec, db] of echo) { const d = ac.createDelay(1.2); d.delayTime.value = sec; const g = G(dbToGain(db)); chain(sum, d, filter(ac, 'lowpass', 2500), g, pan); }
      this.horn = inp;
    }
    // 서포터스 자리: 한쪽에 모여 있고 뒤로 울린다. 구석 = 상대편을 응원하는 적은 사람들
    const side = this.main === 0 ? -0.55 : 0.55;
    this.sup = G();
    chain(this.sup, this._pan(side), this.out);
    if (this.T.rev) {
      const d = ac.createDelay(0.5), fb = G(clamp(0.18 + this.T.rev * 0.16, 0, 0.5)), wet = G(0.3);
      d.delayTime.value = 0.17;
      chain(this.sup, filter(ac, 'lowpass', 2200), d, wet, this._pan(-side * 0.6), this.out);
      d.connect(fb); fb.connect(d);
    }
    // 중립 경기(컵의 결승)에서는 맞은편의 응원석이 같은 크기로 마주 본다
    const even = !!this.plan.neutral;
    this.corner = G(even ? 1 : dbToGain(-6));
    chain(this.corner, filter(ac, 'lowpass', even ? 9000 : 3000), this._pan(even ? -side : -side * 1.27), this.out);
    this.side = side;
  }

  // ── 소리 하나 ──

  _buf(name) { return this.sys._file('stands/' + name); }

  _where(p) {
    const cam = this.sys.ctx.camera && this.sys.ctx.camera.target;
    const cx = cam && Number.isFinite(cam.x) ? cam.x : 0, cz = cam && Number.isFinite(cam.z) ? cam.z : 0;
    const dx = p[0] - cx;
    return { pan: clamp(dx / 16, -1, 1) * 0.8, att: clamp(1 - Math.hypot(dx, p[1] - cz) / 70, 0.6, 1) };
  }

  /**
   * 이름의 소리를 at 부터 lufs 크기로 → 소리 | null. o = { at, lufs, pan, to(묶음 — 이때는 묶음의 자리), rate, from(이만큼 뒤에서부터, 초), sec(이만큼만), tail(끝의 잦아듦), low(낮은 통과), word(말이 든 소리), must(가득 차도 낸다), bus }
   * 크기는 기본 음량에서 버스에서 잰 값이다 (파일의 크기 · 버스의 크기를 뺀다)
   */
  _one(name, o = {}) {
    const buf = this._buf(name);
    if (!buf || (o.word && !this.words)) return null;
    if (this.vs.length >= MAX && !o.must) return null;
    const ac = this.ac, now = ac.currentTime, at = Math.max(now, o.at ?? now), rate = o.rate || 1;
    const src = ac.createBufferSource(), g = ac.createGain();
    src.buffer = buf;
    if (rate !== 1) src.playbackRate.value = rate;
    const v = dbToGain((o.lufs ?? -28) - loudOf(name) - (o.bus === 'sfx' ? SFX_BUS : BUS));
    g.gain.value = v;
    let head = src.connect(g);
    if (o.low) head = head.connect(filter(ac, 'lowpass', o.low));
    if (o.to) head.connect(o.to);
    else head.connect(this._pan(o.pan || 0)).connect(o.bus === 'sfx' ? this.sys.mix.input.sfx : this.out);
    const from = Math.min(o.from || 0, buf.duration * 0.2), whole = (buf.duration - from) / rate;
    const len = Math.min(o.sec || 1e9, whole), tail = Math.min(o.tail || 0.25, len * 0.5);
    if (from) { g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(v, at + 0.012); }
    if (o.sec && o.sec < whole) { g.gain.setValueAtTime(v, at + len - tail); g.gain.setTargetAtTime(0, at + len - tail, tail / 4); }
    src.start(at, from);
    src.stop(at + len + 0.05);
    const s = { name, at, end: at + len, src, g, word: !!o.word };
    this.vs.push(s);
    if (!o.under) this.soundAt = Math.max(this.soundAt, at);
    if (HUMAN.test(name)) this.humanAt = Math.max(this.humanAt, at + len);
    if (this.onSound) this.onSound(name, at, s.end, o);
    return s;
  }

  _cut(s, tc = FADE) {
    if (!s) return;
    const now = this.ac.currentTime;
    if (s.end <= now) return;
    holdParam(s.g.gain, now);
    s.g.gain.setTargetAtTime(0, now, tc);
    try { s.src.stop(s.at > now ? now : now + tc * 6); } catch { /* 이미 멈춤 */ }
    s.end = s.at > now ? now - 1 : now + tc * 6;
    if (s.at > now && this.onDrop) this.onDrop(s.name, s.at);       // 걸어 두기만 한 소리: 나지 않았다
  }

  /** sec 초 뒤에 할 일. soft = 골이 나면 그만두는 일 (아까운 슛 뒤의 박수) */
  _in(sec, fn, soft = false) { this.job.push({ at: this.ac.currentTime + sec, fn, soft }); }
  _pick(a) { return a[Math.floor(this.rng() * a.length) % a.length]; }
  /** 이름_1 · 이름_2 … 가운데 앞의 것이 아닌 것 */
  /** 짧은 떼 소리는 몇 안 되는 녹음이 자주 나온다: 높낮이 3 % 와 시작하는 자리를 조금씩 달리한다 */
  _shade() { return { rate: 0.965 + this.rng() * 0.07, from: this.rng() * 0.05 }; }
  _vary(name, n) { const k = '#' + name; let i = 1 + Math.floor(this.rng() * n); if (i === this.cd[k]) i = (i % n) + 1; this.cd[k] = i; return name + '_' + i; }

  // ── 말 ──

  /** 한 상황의 말을 부탁한다: delay 초 뒤, prob 로, 순위 rank, 같은 상황은 cool 초 뒤에 다시 */
  cue(sit, delay, prob, rank, cool = 0, o = {}) {
    const now = this.ac.currentTime;
    if (!this.live || (this.cd[sit] || 0) > now) return false;
    if (prob < 1 && this.rng() > prob) return false;
    if (this.over && !o.end) return false;
    if (cool) this.cd[sit] = now + cool;
    if (o.pa !== undefined || this.who.length) this.q.push({ sit, at: now + delay, late: o.late ?? (rank < 4 && sit !== 'SHOOT' ? 1.4 : 0.5), rank, who: o.who || null, id: o.id || null, pa: o.pa || 0, soft: o.soft || 0 });
    return true;
  }

  /** 얼마 전에 한 말인가 (1분 안 · 다른 말 열네 마디 안) */
  _stale(id, now) { const s = this.said[id]; return !!s && (now - s.t < SAME_SEC || this.nSaid - s.n < SAME_N); }

  _choose(sit, who, now) {
    let best = null, top = -1;
    for (const w of this.who) {
      if (who ? w !== who : now - (this.whoAt[w] ?? -99) < WHO_GAP) continue;
      const list = SAY[w][sit];
      if (!list) continue;
      for (const i of list) {
        const id = w + '_' + i, s = this.said[id];
        if (this._stale(id, now)) continue;
        if (!this._buf('town_' + id)) continue;
        const score = this.rng() + Math.min(1, (now - (this.whoAt[w] ?? -99)) / 30) + (s ? 0 : 0.35) + (w === 'away' && !this.plan.home ? 0.5 : 0);
        if (score > top) { top = score; best = id; }
      }
    }
    return best;
  }

  _say(q, now) {
    if (q.pa) return this._pa(q, now);
    if (q.sit === 'CHEER') return this._cheer(now);
    let id = q.id && this._buf('town_' + q.id) ? q.id : q.id ? null : this._choose(q.sit, q.who, now);
    if (!id && !q.id && LOOSE.has(q.sit)) id = this._choose('IDLE', null, now);
    if (!id) return false;
    const w = id.split('_')[0], P = this.plan, at = P.who && P.who[w];
    const place = at ? this._where(at) : { pan: clamp((Object.keys(SAY).indexOf(w) - 4.5) / 6, -0.8, 0.8), att: 0.85 };
    if (q.id && this._stale(q.id, now)) return false;
    const lufs = this.T.people + 1.5 + 20 * Math.log10(place.att) - q.soft + (WHO_DB[w] || 0) + (this.late || this.over ? 1.5 : 0);
    const s = this._one('town_' + id, w === 'mega' && this.horn ? { lufs, to: this.horn, word: true, must: true } : { lufs, pan: place.pan, word: true, must: true });
    if (!s) return false;
    this._spoke(s, id, w, q.rank, now);
    const next = PAIRS[id];
    if (next && !this.paired.has(id) && !this._stale(next, now) && this.who.includes(next.split('_')[0]) && now - (this.whoAt[next.split('_')[0]] ?? -99) > WHO_GAP) {
      this.paired.add(id);
      this.q.push({ sit: 'PAIR', at: s.end + 0.35 + this.rng() * 0.45, late: 1.2, rank: Math.max(1, q.rank - 1), who: null, id: next, pa: 0, soft: 0 });
    }
    return true;
  }

  _spoke(s, id, w, rank, now) {
    if (id !== 'cheer') this.nSaid++;
    this.said[id] = { t: now, n: this.nSaid };
    this.whoAt[w] = now;
    this.lineAt = s.at; this.lineEnd = s.end; this.lineRank = rank; this.cur = s;
    if (this.who.length && this.sys.mix.room) this.sys.mix.room(s.at, s.end);      // 자잘한 경기 소리의 1~4 kHz 도 비켜선다 (강한 타격은 그대로)
  }

  /** 떼로 외치는 '힘내라, 힘!' — 말과 같은 차례를 기다리고 장단의 마디에서 시작한다 */
  _cheer(now) {
    const s0 = this.said.cheer;
    if (!this.words || (s0 && now - s0.t < CHEER_SEC)) return false;
    const s = this._one('town_cheer', { at: this._beat(now + 0.05), lufs: this.T.roar[0] + 1 - (this.plan.n < 12 ? 2 : 0), word: true, must: true });
    if (!s) return false;
    this._spoke(s, 'cheer', 'all', 3, now);
    return true;
  }

  /** 이웃이 말하는 동안 시작하는 자잘한 소리의 배율. 발소리와 볼 터치가 끊임없이 말을 덮는다. 타격과 킥은 건드리지 않는다 */
  under(name, at) { return this.town && at < this.lineEnd && at > this.lineAt - 0.05 && (HUSH.has(name) || name.startsWith('step_')) ? HUSH_GAIN : 1; }

  /** 장내 방송 한 마디 */
  _pa(q, now) {
    if (!this.horn || this._stale('pa_' + q.pa, now)) return false;
    if (this.T.pa === 'bad' && !this.beeped && this._buf('mega_click')) { this.beeped = true; this._one('mega_click', { lufs: -40, to: this.horn, must: true }); q.at = now + 0.75; return null; }
    const s = this._one('pa_' + q.pa, { lufs: this.T.say ?? this.T.call + 2, to: this.horn, word: true, must: true });
    if (!s) return false;
    this._spoke(s, 'pa_' + q.pa, 'pa', q.rank, now);
    return true;
  }

  /** 지금 새 말을 꺼내면 안 되는가: 강한 타격 바로 뒤 · 해설과 영웅의 대사 · 컷인 */
  _shut(now) {
    const S = this.sys, m = this.m;
    return now < this.quietUntil || S._lineUntil > now || (S.voice && S.voice._busyUntil > now && !S.voice.off) || !!(m && m.cine);
  }

  /** sec 초 동안 새 말을 꺼내지 않는다. hit = 강한 타격: 앞서 걸어 둔 구호가 그 위에서 시작하려 하면 다음 마디로 미룬다 */
  hold(sec, hit = false) {
    const now = this.ac.currentTime;
    this.quietUntil = Math.max(this.quietUntil, now + sec);
    if (!hit) return;
    this.hitUntil = Math.max(this.hitUntil, now + sec);
    const s = this.vs.find((v) => v.word && v.at > now && v.at < now + sec);
    if (!s) return;
    for (const v of this.vs) if (v.word && v.at > now) { try { v.src.stop(now); } catch { /* 이미 멈춤 */ } v.end = now - 1; if (this.said[v.name.slice(5)] && v.name !== 'town_cheer') this.nSaid--; if (this.onDrop) this.onDrop(v.name, v.at); }
    if (s.name.startsWith('call_')) this.callAt = now + sec;
  }

  /** 급하지 않은 말을 꺼낼 만큼 조용한가: 방금 부딪은 소리가 없고, 사람이 슛을 모으고 있지 않다 */
  _calm(now) {
    if (now - this.contactAt < CALM) return false;
    const c = this.sys._charge, m = this.m, p = c && c.by >= 0 && m && m.players ? m.players[c.by] : null;
    return !(p && p.state === 'charge');
  }

  _talk(now) {
    if (!this.q.length) return;
    if (this.tail && now > this.tail - 2.4) { this.q = []; return; }      // 잦아드는 동안 새 말을 시작하지 않는다
    this.q.sort((a, b) => b.rank - a.rank || a.at - b.at);
    const keep = [];
    for (const q of this.q) {
      if (q.at > now + 0.03) { keep.push(q); continue; }
      if (now > q.at + q.late) continue;
      const big = q.rank >= this.lineRank + 2 && this.lineEnd > now && now - this.lineAt >= ANSWER;      // 막 꺼낸 말은 자르지 않는다
      const free = now - this.lineAt >= (q.sit === 'PAIR' ? ANSWER : this.gap) && now >= this.lineEnd + (q.sit === 'PAIR' ? 0.15 : ROOM);
      if (this._shut(now) || !(free || big) || (q.rank < 4 && q.sit !== 'SHOOT' && this.who.length && !this._calm(now))) { keep.push(q); continue; }
      if (big) { this._cut(this.cur); }
      const did = this._say(q, now);
      if (did === null) keep.push(q);
      else if (!did) this._wordless(q.sit, now);
    }
    this.q = keep;
  }

  /** 할 말이 없을 때: 떼 소리나 박수로 */
  _wordless(sit, now) {
    if (now - this.soundAt < 2 || sit === 'PAIR') return;
    if (this.town && (sit === 'IDLE' || LOOSE.has(sit))) this._little(now);
  }

  // ── 떼 소리 · 물병 · 장구 (동네) ──

  get many() { const n = this.plan.n; return n >= 40 ? 3 : n >= 12 ? 2 : 1; }

  /** kind 'go' 와아 · 'ooh' 오 · 'aww' 아아 */
  _group(kind, delay = 0, db = 0) {
    if (!this.plan.n && kind !== 'go') return;
    const top = kind === 'go' ? 3 : 2, k = '#' + kind, n = this.plan.n < 6 ? 1 : this.cd[k] = (this.cd[k] || Math.min(top, this.many) - 1) % top + 1;
    const few = this.plan.n < 6 ? -4 : this.plan.n < 12 ? -2 : 0;
    if (kind === 'ooh') { const now = this.ac.currentTime; if ((this.cd['!ooh'] || 0) > now) return; this.cd['!ooh'] = now + 7.5; }      // 녹음이 둘뿐이다: 잇달아 내지 않는다
    this._one('town_' + kind + '_' + n, { at: this.ac.currentTime + delay, lufs: this.T.roar[0] + 1.8 + few + db, must: true, ...this._shade() });
    if (this.plan.key === 1 && kind === 'go' && db > -4) this._one(this._vary('region_go', 2), { at: this.ac.currentTime + delay + 0.05, lufs: this.T.roar[0] + 1 + db, must: true });
  }

  /** 동네의 장단: t 뒤로 다음 마디가 시작하는 때. 줄은 첫 장단에서 서고 경기 내내 그대로다 — 물병 · 장구 · 떼창이 늘 한 박에 있다 */
  _beat(t) {
    if (!this.beat0) this.beat0 = t;
    return this.beat0 + Math.ceil((t - this.beat0) / BEAT - 1e-6) * BEAT;
  }

  /** 물병 박수 · 장구를 그 마디에 맞춰 n 마디. 물병은 골 뒤 · 막판(must)이 아니면 경기의 5분의 1까지만: 줄곧 치면 배경이 되고 말을 덮는다 */
  _bars(name, n, delay = 0, lufs = -31, must = false) {
    if (!this._buf(name)) return;
    if (name === 'bottle_loop') {
      const since = this.ac.currentTime - this.wokeAt;
      if (!must && this.bottled > BOTTLE * since) return;
      if (must && this.bottled > 0.21 * since) n = Math.min(n, 1);      // 골이 많은 날: 한 마디만
    }
    const long = name === 'janggu_loop' || name === 'region_drum' ? 2 : 1;
    let at = this._beat(this.ac.currentTime + Math.max(0.03, delay));
    const rate = name === 'region_drum' ? 1.05 : 1;                    // 이 북은 120 bpm 으로 녹음했다
    const p = this._where(this.plan.key === 1 ? [18, -17] : [4, -17]), k = '~' + name;
    if (at < (this.cd[k] || 0) - 0.05) { if (this.cd[k] - at > n * BEAT * 0.5) return; at = this.cd[k]; }      // 앞의 장단이 아직 간다: 겹치지 않고 이어서
    this.cd[k] = at + n * BEAT;
    if (name === 'bottle_loop') this.bottled += n * BEAT;
    for (let i = 0; i < n; i += long) this._one(name, { at: at + i * BEAT - (name === 'region_drum' ? PRE / rate : 0), lufs: lufs - (name === 'bottle_loop' ? 2.5 : name === 'janggu_loop' ? 1.5 : 0), pan: p.pan, rate, sec: (long * BEAT) - 0.002, tail: 0.01 });
  }

  /** 막판의 동네: 물병과 장구가 멈추지 않고, 떼로 '힘내라' 를 외친다 */
  _rush(delay) {
    if (this.plan.n < 3) return;
    this._bars('bottle_loop', 2, 0.2, -31, true);
    if (this.plan.n >= 9) this._bars('janggu_loop', 4, 0.2, -31.5);
    if (this.plan.key === 1) this._bars('region_drum', 4, 0.2, this.T.drum + 5);
    this.q.push({ sit: 'CHEER', at: this.ac.currentTime + delay, late: 3, rank: 3, who: null, id: null, pa: 0, soft: 0 });
    this._in(7.2, () => { if (this.late) this._rush(2.4); });
  }

  /** 아무 일도 없을 때의 작은 소리 */
  _little(now, human = now - this.humanAt > ALONE) {
    const n = this.plan.n, bag = [];
    if (this.town) {
      if (n >= 3) bag.push('clap', 'clap', 'bottle');
      if (n >= 9) bag.push('janggu');
      if (!(human && n >= 3)) {
      if (n >= 12) bag.push('dog');
      if (!this.cd.bell) bag.push('bell');
      if (!this.cd.scooter && this.plan.key === 0) bag.push('scooter');
      if (this.plan.key === 1) bag.push('drum');
      }
      if (!bag.length) bag.push('dog');
      let k = this._pick(bag);
      if (k === this.lastLittle) k = this._pick(bag);
      this.lastLittle = k;
      if (k === 'bottle') this._bars('bottle_loop', 2, 0, -32);
      else if (k === 'janggu') this._bars('janggu_loop', 2, 0, -33);
      else if (k === 'drum') this._bars('region_drum', 2, 0, this.T.drum);
      else if (k === 'clap') this._one('clap_small', { lufs: -33, pan: this._where([6, -17]).pan, sec: 1.4 + this.rng(), tail: 0.8, ...this._shade() });
      else if (k === 'dog') { const p = this._where((this.plan.who && this.plan.who.kidg) || [-9, 17]); this._one(this._vary('dog', 2), { lufs: -33, pan: p.pan }); }
      else if (k === 'bell') { this.cd.bell = 1; this._one('far_bell', { lufs: -38, pan: -0.5 }); }
      else { this.cd.scooter = 1; const s = this._one('scooter', { lufs: -36, pan: 0 }); if (!s) return; }
      return;
    }
    const z = this.plan.size, away = 'away_call_' + (1 + Math.floor(this.rng() * 2));
    const V = this.plan.voice;
    let k = this._pick(['clap', 'drum', 'away', 'drum', 'horn', 'clap']);
    if (this.hush || (V && (k === 'away' || (k === 'horn' && this.rng() > V.horn)))) k = 'clap';      // 골든골의 고요에는 박수만. 구단의 소리가 있으면 구석은 제 차례에만 외친다
    if (k === 'clap') this._one('clap_' + z, { lufs: this.T.call - 7, pan: this.rng() - 0.5, sec: 2.4, tail: 1.2 });
    else if (k === 'horn') this._one('horn', { lufs: this.T.call - 11, to: this.sup });
    else if (k === 'away' && this.words) this._one(away, { lufs: this.T.call - 1, to: this.corner, word: true });
    else { this.drumTo = Math.max(this.drumTo, this.ac.currentTime + 5); this.soundAt = this.ac.currentTime; }
  }

  // ── 깔개 ──

  _bedUp(now) {
    const T = this.T, z = this.plan.size;
    const names = this.town ? (this.plan.key === 1 && this.plan.n >= 40 ? ['region_crowd'] : ['amb_morning']) : ['calm', 'up', 'roar'].map((k) => `bed_${z}_${k}`);
    if (names.some((n) => !this._buf(n))) return;
    const ac = this.ac, all = ac.createGain();
    all.gain.value = 0; all.gain.setTargetAtTime(1, now, 0.5);
    all.connect(this.out);
    this.bed = { all, moods: [], srcs: [], birds: null };
    const add = (name, lufs, pair) => {
      const g = ac.createGain(), buf = this._buf(name);
      g.gain.value = 0; g.connect(all);
      for (const p of pair ? [-0.6, 0.6] : [0]) {
        const src = ac.createBufferSource();
        src.buffer = buf; src.loop = true;
        src.connect(this._pan(p)).connect(g);
        src.start(now, p > 0 ? 0.6 % buf.duration : 0);
        this.bed.srcs.push(src);
      }
      return { g: g.gain, k: dbToGain(lufs - loudOf(name) - BUS - (pair ? 3 : 0)) };
    };
    for (const n of names) this.bed.moods.push(add(n, names.length === 3 ? loudOf(n) + (T.bed[0] - loudOf(names[0])) : n === 'amb_morning' ? T.amb : T.bed[0], n !== 'amb_morning'));
    if (this.plan.key === 1 && this._buf('amb_morning') && names[0] !== 'amb_morning') { const b = add('amb_morning', T.amb - 3, false); b.g.value = b.k; }
    this.setAt = 0;
  }

  /** 서포터스의 북: 북의 녹음은 깔개보다 늦게 올 수 있다. 온 때부터 마디의 줄(g0)이 선다 — 구호도 이 줄을 탄다 */
  _drumUp(now) {
    if (!this._buf('drum_lo') || !this._buf('drum_hi')) return;
    const ac = this.ac;
    this.g0 = this.barAt = now + 0.2;
    this.drums = ['drum_lo', 'drum_hi'].map((n) => {
      const src = ac.createBufferSource(), g = ac.createGain();
      src.buffer = this._buf(n); src.loop = true; g.gain.value = 0;
      src.connect(g).connect(this.sup);
      src.start(this.g0 - PRE);
      this.bed.srcs.push(src);
      return g.gain;
    });
  }

  swell(a, sec) { const s = this._swell, now = this.ac.currentTime; if (s.until > now) { s.a = Math.max(s.a, a); s.until = Math.max(s.until, now + sec); } else { s.a = a; s.until = now + sec; } this.setAt = 0; }

  _bedSet(now) {
    if (!this.bed || now - this.setAt < 0.1) return;
    this.setAt = now;
    const T = this.T, sw = this._swell.until > now ? this._swell.a : 0, play = this.m && this.m.phase === 'play';
    const ph = this.m ? this.m.phase : '', wait = ph === 'intro' ? 0.3 : ph === 'kickoff' ? 0.45 : 0.12;      // 킥오프를 기다리는 동안 자리가 차오른다
    const want = clamp(Math.max(play ? Math.max(this.D[this.main], this.D[1 - this.main] * (this.plan.neutral ? 1 : 0.55), this.late ? 0.5 : 0) : wait, sw), 0, 1);
    this.d += (want - this.d) * (want > this.d ? 0.35 : 0.055);           // 0.25초에 오르고 2초에 걸쳐 내린다
    const d = this.d, late = Math.min(4, (this.late ? (this.tight ? 4 : 2) : 0) + (this.rally.on && this.rally.main ? 2 : 0)) + (this.hush ? 2 : 0), down = this.gloom > now ? -9 : 0;
    const M = this.bed.moods;
    if (M.length === 3) {
      const a = clamp((d - 0.3) / 0.3, 0, 1) * Math.PI / 2, b = clamp((d - 0.6) / 0.3, 0, 1) * Math.PI / 2, more = dbToGain((T.bed[1] - 6) * d + late + down);
      const v = [Math.cos(a), Math.sin(a) * Math.cos(b), Math.sin(a) * Math.sin(b)];
      for (let i = 0; i < 3; i++) M[i].g.setTargetAtTime(M[i].k * v[i] * more, now, 0.12);
    } else M[0].g.setTargetAtTime(M[0].k * dbToGain(T.bed ? T.bed[1] * d + late + down : 0), now, 0.15);
  }

  // ── 서포터스: 북 · 구호 (한 마디 = 2초의 줄) ──

  /** 골든골: 다음 골이 끝이다. 북과 구호가 멎고 낮은 깔개만 차오른다. 골과 함께 모두 터진다 */
  get hush() { return !!this.plan.golden && !this.over && !this.burst && !!this.m && this.m.period >= 3; }

  /** 나팔: 구단의 몫만큼. sure = 골 뒤에는 몫이 0.4 이상이면 언제나 */
  _horn(o, sure = false) {
    const V = this.plan.voice;
    if (!V || (sure && V.horn >= 0.4) || this.rng() < V.horn) this._one('horn', o);
  }

  /** 구석(적은 쪽)이 외친다. at 은 마디 줄. 앞의 0.3초에 걸고, 그때 강한 타격이나 대사가 있으면 그만둔다 */
  _corner(at, db, n = 1, own = false, again = 0) {
    const now = this.ac.currentTime, o = { lufs: this.T.call + db, to: this.corner, must: true };
    this.job.push({ at: Math.max(now, at - 0.3), soft: true, fn: () => {
      if (this._shut(this.ac.currentTime)) { if (own) this.foeAt = 0; else if (again) this._corner(at + BAR, db, n, false, again - 1); return; }      // 비켜 준 차례는 우리의 다음 구호 뒤로, 중립 구장에서는 한 마디 뒤로
      if (!this.words || this.T.wordless) { this._one('clap_' + this.plan.size, { ...o, at, lufs: o.lufs - 4, sec: 2.4, tail: 1 }); return; }
      for (let i = 0; i < n; i++) this._one('away_call_' + (n > 1 ? 1 : 1 + Math.floor(this.rng() * 2)), { ...o, at: at + i * 2.5, word: true });
    } });
  }

  /** t 뒤의 첫 마디 줄. 북이 아직 없으면 t 그대로 */
  _barLine(t) { return this.g0 ? this.g0 + Math.ceil((t - this.g0) / BAR - 1e-6) * BAR : t; }

  _call(at, name, times = 1, db = 0) {
    for (let i = 0; i < times; i++) this._one(name, { at: at - PRE + i * 2 * BAR, lufs: this.T.call + db + (this.late ? 2 : 0), to: this.sup, word: true, must: true });
    const end = at + times * 2 * BAR;
    this.drumTo = Math.max(this.drumTo, end + 0.1);
    this.runTo = Math.max(this.runTo, end);
    this.tailTo = end + 4 * BAR;                 // 구호 뒤 네 마디: 구단의 장단이 작게 이어진다
    this.lastCall = name; this.first = true;
    // 원정 구석은 큰 쪽의 구호가 끝난 뒤 두 마디 안에만 들어온다 (4 dB 작게)
    if (this.plan.voice && !this.plan.neutral && !this.over && end >= this.foeAt) {
      this._corner(end + (this.rng() < 0.5 ? 0 : BAR), 2, 1, true);
      this.foeAt = end + (FOE_GAP[0] + this.rng() * (FOE_GAP[1] - FOE_GAP[0])) * (this.plan.rival ? 0.75 : 1);
    }
  }

  /** 골이나 실점 뒤의 대답: 구호 times 번. 낱말을 쓰지 않는 곳에서는 북 네 마디로 */
  _answer(db, name = 'call_1', times = 1) { this._answerAt(this._barLine(this.ac.currentTime + 0.15), name, times, db); }
  _answerAt(t, name, times = 1, db = 0) {
    if (this.words && !this.T.wordless) this._call(t, name, times, db);
    else this._drumline(t);
  }

  /** 낱말을 쓰지 않는 응원 (해외 · '응원 목소리' 를 끈 때): 북 네 마디와 박수 */
  _drumline(t) {
    this.drumTo = Math.max(this.drumTo, t + 4 * BAR);
    this._one('clap_' + this.plan.size, { at: t, lufs: this.T.call - 5, sec: 4, tail: 1.6, must: true, ...this._shade() });
  }

  _nextCall(at) {
    const [a, b] = this.T.gapCall, hot = this.late || this.scene > at || (this.rally.on && this.rally.main);
    this.callAt = at + (hot ? 6 + this.rng() * 3 : a + this.rng() * (b - a)) * (this.plan.rival ? 0.75 : 1);
  }

  _bar(t) {
    const m = this.m, play = m && m.phase === 'play', now = this.ac.currentTime;
    if (play && !this.over && !this.hush && t >= this.callAt && !this._shut(now)) {
      const w = this.main, us = m.score ? m.score[w] - m.score[1 - w] : 0;
      const set = this.late ? (us < 0 ? ['call_6', 'call_4', 'call_5'] : ['call_6', 'call_3', 'call_1']) : this.own === 1 - w && this.D[1 - w] > 0.3 ? ['call_3'] : this.D[w] > 0.35 ? ['call_4', 'call_2'] : us < 0 ? ['call_1', 'call_5', 'call_2'] : ['call_1', 'call_2', 'call_5'];
      const name = this.first ? this._pick(set.length > 1 ? set.filter((x) => x !== this.lastCall) : set) : 'call_' + this.plan.voice.call, even = !!this.plan.neutral;
      if (this.words && !this.T.wordless) this._call(t, name, even || !this.first || this.late || this.rng() < 0.4 ? 1 : 2);
      else this._drumline(t);
      if (even) this._corner(t + 2 * BAR, 0, 1, false, 1);      // 두 응원석이 번갈아: 왼쪽이 하나, 두 마디 뒤 오른쪽이 하나
      this._nextCall(t + (even ? 6.5 : 4));
    }
    this._drum(t);
  }

  _drum(t) {
    if (!this.drums) return;
    const on = this.drumTo > t + 0.2 && !this.hush, hi = on && (this.late || this.burst > t);
    if (this.plan.voice) { this._beats(t, on, hi); return; }
    const v = dbToGain(this.T.drum + 4 - loudOf('drum_lo') - BUS + (hi ? 0 : 0)), vh = dbToGain(this.T.drum + 7 - loudOf('drum_hi') - BUS);
    this.drums[0].setTargetAtTime(on && !hi ? v : 0, t - PRE, 0.012);
    this.drums[1].setTargetAtTime(hi ? vh : 0, t - PRE, 0.012);
  }

  /**
   * 구단의 장단: 북은 늘 돌고 있고(lo 는 0 · 1.5초, hi 는 0 · 0.75 · 1 · 1.5초에 친다) 칠 자리만 여닫는다. 새로 나는 소리는 없다.
   * 구호를 외치는 동안과 막판에는 어느 구단이든 달리고(run), 구호 뒤 네 마디는 구단의 장단이 6 dB 작다
   */
  _beats(t, on, hi) {
    const run = hi || (on && t < this.runTo - 0.05), soft = !on && !this.hush && t < this.tailTo - 0.05, rows = run ? BEATS.run : on || soft ? BEATS[this.plan.voice.beat] : null;
    const row = rows ? rows[Math.max(0, Math.round((t - this.g0) / BAR)) % rows.length] : null, lane = row && row[0] === 'hi' ? 1 : 0, g = this.drums[lane];
    this.drums[1 - lane].setTargetAtTime(0, t - PRE, 0.012);
    if (!row) { g.setTargetAtTime(0, t - PRE, 0.012); return; }
    const v = dbToGain(this.T.drum + (hi ? 7 : soft ? -2 : 4) - loudOf(lane ? 'drum_hi' : 'drum_lo') - BUS);
    if (run) { g.setTargetAtTime(v, t - PRE, 0.012); return; }
    for (let i = 1; i < row.length; i++) {
      const x = row[i], next = i + 1 < row.length ? row[i + 1] : BAR;
      g.setTargetAtTime(v, t + x - (i === 1 ? PRE : 0.03), 0.004);
      g.setTargetAtTime(0, t + Math.min(x + 0.42, next - 0.06), 0.05);
    }
  }

  // ── 순간들 ──

  /** 장내 방송은 그 구장의 사람이다: 홈 팀의 골에 기뻐하고, 원정 팀의 골은 담담하게 알린다 */
  _paGoal(ours) { return this.plan.home ? (ours ? PA_OF.GOAL : PA_OF.CONC) : ours ? PA_OF.VISIT : PA_OF.HOSTS; }

  /** 우리 골 / 상대 골. own = 자책골 */
  _goal(ours) {
    const now = this.ac.currentTime, z = this.plan.size, T = this.T;
    this.q = [];
    this.scene = now + 7;
    if (this.cur && this.lineEnd > now) { this._cut(this.cur); this.lineEnd = now + 0.1; }
    this.lineRank = 0;
    for (const s of this.vs) if (/^(groan_|swell_|jeer_|town_aww|town_ooh)/.test(s.name)) this._cut(s, 0.04);      // 골대를 맞고 들어갔다: 탄식 위에 함성을 얹지 않는다
    this.job = this.job.filter((j) => !j.soft);
    if (this.town) {
      if (ours) {
        this._group('go', 0.12);
        this._one('jing_1', { at: now + 0.35, lufs: -28, pan: this._where((this.plan.who && this.plan.who.coach) || [7, -17]).pan, must: true });
        this.cue('GOAL', 1.0, 1, 5, 0, { late: 1.4 });
        if (this.plan.key === 1) this.cue('GOAL', 3.0, 1, 4, 0, { pa: this._paGoal(true), late: 1.5 });
        this.cue('GOAL', this.plan.key === 1 ? 5.6 : 2.7, 1, 4, 0, { late: 1 });
        if (this.plan.n >= 3) this._in(2.1, () => { this._bars('bottle_loop', 3, 0, -30, true); if (this.plan.n >= 9) this._bars('janggu_loop', 4, 0, -30); if (this.plan.key === 1) this._bars('region_drum', 4, 0, this.T.drum + 3); });
        if (this.plan.n >= 12) this._in(3.4, () => this._one(this._vary('dog', 2), { lufs: -32, pan: -0.5 }));
        this._in(4.4, () => this._one('clap_small', { lufs: -31, pan: 0.2, must: true }));
      } else {
        this._group('aww', 0.15);
        if (!this.plan.home) { this._one('town_go_' + (this.plan.n > 8 ? 2 : 1), { at: now + 0.3, lufs: T.roar[0] - 3, pan: 0.6, low: 3500, must: true }); }
        this.cue('OGOAL', 1.0, 1, 5, 0, { late: 1 });
        this.cue('CONC', 2.6, 1, 4, 0, { late: 1.5 });
        if (this.plan.key === 1) this.cue('CONC', 4.4, 1, 4, 0, { pa: this._paGoal(false), late: 1.5 });
        this.q.push({ sit: 'CHEER', at: now + (this.plan.key === 1 ? 6.6 : 4.9), late: 3, rank: 3, who: null, id: null, pa: 0, soft: 0 });
        this._in(7, () => this._bars('bottle_loop', 1, 0, -31));
      }
      return;
    }
    const mainGoal = ours === (this.main === 0), V = this.plan.voice;
    if (this.plan.golden && this.m && this.m.period >= 3) { this.burst = now + 9; this.drumTo = this.runTo = this.burst; }      // 멎었던 북이 골과 함께 터진다
    for (const s of this.vs) if (s.name.startsWith('call_') || ((V || this.plan.neutral) && s.name.startsWith('away_call'))) this._cut(s, 0.05);
    if (this.plan.neutral) {                    // 중립: 넣은 쪽만 함성, 다른 쪽은 탄식
      const p = ours ? this.side : -this.side, to = ours ? this.sup : this.corner;
      this._one(this._vary('roar_' + z, 2), { at: now + 0.1, lufs: T.roar[0] + 1.5, pan: p * 0.8, sec: T.roar[1], tail: 1.4, must: true });
      this._one(this._vary('groan_' + z, 2), { at: now + 0.2, lufs: T.roar[0] - 5, pan: -p, must: true });
      this._horn({ at: now + 0.55, lufs: T.roar[0] - 7, to, must: true }, true);
      this._one('drum_roll', { at: now + 0.5, lufs: T.roar[0] - 5, to, sec: 2, tail: 0.15, must: true });
      this.swell(1, T.roar[1] * 0.7);
      if (ours) this._in(2.45, () => this._answer(2, 'call_5', 2)); else { this._in(1.4, () => this._one(this._vary('away_cheer', 2), { lufs: T.call + 3, to, must: true })); this._corner(this._barLine(now + 2.45), 2, 2); }
      this.callAt = 1e9;
    } else if (mainGoal) {
      this._one(this._vary('roar_' + z, 2), { at: now + 0.1, lufs: T.roar[0] + 1.5, sec: T.roar[1], tail: 1.4, must: true });
      this._horn({ at: now + 0.55, lufs: T.roar[0] - 7, to: this.sup, must: true }, true);
      this.swell(1, T.roar[1] * 0.7);
      this._one('drum_roll', { at: now + 0.5, lufs: T.roar[0] - 5, to: this.sup, sec: 2, tail: 0.15, must: true });
      this._in(2.45, () => this._answer(2, 'call_5', 2));      // '한 번 더, 한 번 더!' 를 북에 맞춰 두 번
      this.callAt = 1e9;
    } else if (V && ours) {                     // 적지에서 넣은 골: 구석의 우리가 먼저 터지고, 큰 쪽이 탄식하고, 다시 구석이 두 번 외친다
      this._one(this._vary('away_cheer', 2), { at: now + 0.08, lufs: T.call + 7, to: this.corner, must: true });
      this._one(this._vary('away_cheer', 2), { at: now + 0.2, lufs: T.call + 4, to: this.corner, rate: 0.94, must: true });
      this._one(this._vary('groan_' + z, 2), { at: now + 0.5, lufs: T.roar[0] - 3, must: true });
      this.gloom = now + 2.2;
      this._corner(now + 2.4, 7, 2);
      this._in(8, () => this._one('clap_' + z, { lufs: T.roar[0] - 9, sec: 2.6, tail: 1.2 }), true);
      this._nextCall(now + 8);
    } else {
      this._one(this._vary('groan_' + z, 2), { at: now + 0.12, lufs: T.roar[0] - 3, must: true });
      this.gloom = now + 1.4;
      this._one(this._vary('away_cheer', 2), { at: now + 0.4, lufs: T.call + 5, to: this.corner, must: true });
      this._in(3, () => this._answer(1));
      this._in(5.4, () => this._one('clap_' + z, { lufs: T.roar[0] - 8, sec: 2.6, tail: 1.2 }));
      this._nextCall(now + 6);
    }
    if (this.T.pa && this.plan.career && !this.plan.neutral) this.cue(ours ? 'GOAL' : 'CONC', 3.0, 1, 4, 0, { pa: this._paGoal(ours), late: 2 });      // 중립 구장의 방송은 어느 편도 들지 않는다
    if (this.who.length) this.cue(ours ? 'GOAL' : 'CONC', 5.4, 1, 3, 0, { late: 1 });
  }

  /**
   * 관중의 반응 (reactions.js 의 갈래 · matchfx.js 의 순간들). side = 공격하는 팀 (−1 모름). crowd.js react 가 녹음이 있을 때 여기로 넘긴다
   */
  react(kind, level = 1, side = -1) {
    const now = this.ac.currentTime, ours = side === 0, even = !!this.plan.neutral, main = even ? side >= 0 : side === this.main, z = this.plan.size, T = this.T, R = T.roar[0];      // 중립에서는 두 쪽이 모두 큰 쪽이다
    const once = (k, sec) => { if ((this.cd['!' + k] || 0) > now) return false; this.cd['!' + k] = now + sec; return true; };
    switch (kind) {
      case 'hope':
        this.swell(0.45 + 0.4 * level, 1.1);
        if (!this.town && main && once('swell', 5)) this._one('swell_' + z, { lufs: R - 5, sec: 2.2, tail: 0.5 });
        return;
      case 'edge': this.swell(0.85, 0.8); return;
      case 'charge': this.swell(0.6, 0.9); return;
      case 'post': case 'nearMiss': case 'miss': {
        const far = kind === 'miss';
        if (this.town) {
          if (ours || side < 0) { if (once('aww', 3)) this._group('aww', 0.12, far ? -8 : -3); this.cue('NEAR', 0.4, far ? 0.5 : 1, 4, 4, { late: 0.9 }); } else { if (!far) this._group('ooh', 0.12, -7); this.cue('ONEAR', 0.45, 0.5, 3, 6); }
        } else if (main || side < 0) {
          for (const s of this.vs) if (s.name.startsWith('swell_')) this._cut(s, 0.05);
          if (once('groan', far ? 12 : 4)) this._one(this._vary('groan_' + z, 2), { at: now + 0.16, lufs: R - (far ? 9 : 4), must: true, ...this._shade() });
          if (!far) this._in(1.5, () => this._one('clap_' + z, { lufs: R - 9, sec: 2.4, tail: 1.2, ...this._shade() }), true);
          this.cue('NEAR', 0.5, 0.7, 4, 6, { late: 0.9 });
        } else if (!far) this._one('clap_' + z, { at: now + 0.3, lufs: R - 9, sec: 2, tail: 1 });
        return;
      }
      case 'catch': case 'parry': case 'superSave': case 'save': {
        const star = kind === 'superSave' && side === 1 && now - this.starAt < 9;      // 상대의 별이 쏜 필살기를 우리 골키퍼가 막았다 (TOP_SPEC 9.5)
        const big = kind === 'superSave' ? (star ? 5 : 3) : kind === 'parry' ? 1 : 0;
        if (this.town) {
          this._group('ooh', 0.1, -5 + big);
          if (ours) this.cue('SAVED', 0.4, 0.9, 4, 4, { late: 0.9 });
          else { this.cue('SAVE', 0.4, 1, 4, 4, { late: 0.9 }); if (this.plan.n >= 3) this._one('clap_small', { at: now + 0.7, lufs: -31, pan: 0.2, sec: 2.2, tail: 1 }); }
        } else if (main && !(even && big > 1)) {
          if (star) this._one(this._vary('away_cheer', 2), { at: now + 0.1, lufs: T.call + 6, to: this.corner, must: true });
          if (once('groan', 6)) this._one(this._vary('groan_' + z, 2), { at: now + 0.12, lufs: R - 7, sec: 1.3, tail: 0.6, must: true, ...this._shade() });
          this._one('clap_' + z, { at: now + 0.9, lufs: R - 9, sec: 2.2, tail: 1.1, ...this._shade() });
          this.cue('SAVED', 0.5, 0.8, 4, 6, { late: 0.9 });
        } else {
          if (big || once('save', 8)) this._one(this._vary('roar_' + z, 2), { at: now + 0.08, lufs: R - 4 + big, sec: 1.8, tail: 1.1, must: true, ...this._shade() });
          this._one('clap_' + z, { at: now + (big ? 1.1 : 0.3), lufs: R - 7 + (star ? 2 : 0), sec: star ? 3.4 : 2.6, tail: 1.2, must: star, ...this._shade() });
          this.swell(0.7, 1.2);
          this.callAt = Math.min(this.callAt, now + 2.4);
          this.cue('SAVE', 0.6, 0.8, 4, 6, { late: 0.9 });
        }
        return;
      }
      case 'block':
        if (this.town && once('block', 8)) this._group('ooh', 0.1, -7); else this.swell(0.6, 0.8);
        return;
      case 'heavy':
        if (!once('heavy', this.town ? 9 : 12)) { this.swell(0.5, 0.7); return; }      // '우' 는 가끔만: 나머지는 깔개가 부푼다
        if (this.town) this._group('ooh', 0.14, -9); else this._one(this._vary('groan_' + z, 2), { at: now + 0.12, lufs: R - 11, sec: 0.7, tail: 0.4, rate: 1.08 + this.rng() * 0.08 });
        return;
      case 'line':                           // 골라인에서 걷어냈다: 12틱 뒤 "어~" 와 박수 (POLISH_SPEC 4.1)
        this.swell(0.85, 1.6);
        if (this.town) {
          this._group(ours ? 'aww' : 'ooh', 0.2, -2);
          if (this.plan.n >= 3) this._one('clap_small', { at: now + 0.6, lufs: ours ? -33 : -30, pan: 0.2, sec: 2.2, tail: 1 });
          this.cue(ours ? 'NEAR' : 'SAVE', 0.7, 0.9, 4, 4, { late: 0.9 });
        } else {
          for (const s of this.vs) if (s.name.startsWith('swell_')) this._cut(s, 0.05);
          this._one(this._vary('groan_' + z, 2), { at: now + 0.2, lufs: R - 5, sec: 1.1, tail: 0.5, must: true, ...this._shade() });
          this._one('clap_' + z, { at: now + 0.75, lufs: R - (main ? 9 : 6), sec: 2.6, tail: 1.2, must: true, ...this._shade() });
          this.cue(ours ? 'NEAR' : 'SAVE', 0.7, 0.8, 4, 6, { late: 0.9 });
        }
        return;
      case 'alive':                          // 튀어나온 공이 살아 있다: 기회의 솟음보다 4 dB 작게
        this.swell(0.35 + 0.3 * level, 1);
        if (this.town) this._group('ooh', 0.05, -9); else if (main || side < 0) this._one('swell_' + z, { lufs: R - 9, sec: 1.8, tail: 0.5 });
        return;
      case 'last':                           // 마지막 공격: 북
        this.swell(0.8, 3);
        if (this.town) {
          if (this.plan.n >= 3) this._bars('bottle_loop', 1, 0.1, -31, true);
          if (this.plan.n >= 9) this._bars('janggu_loop', 2, 0.1, -30);
          if (this.plan.key === 1) this._bars('region_drum', 2, 0.1, T.drum + 3);
        } else {
          if (this.hush) return;
          this._one('drum_roll', { at: now + 0.35, lufs: R - 8, to: this.sup, sec: 2.2, tail: 0.3, must: true });
          this.drumTo = Math.max(this.drumTo, now + 3.4);
        }
        return;
      case 'steal':
        if (this.town) this._group('go', 0.05, -6); else this._one(this._vary('roar_' + z, 2), { at: now + 0.05, lufs: R - 5, sec: 1.4, tail: 0.9 });
        return;
      case 'special': case 'chance': this.swell(0.85, 1.6); return;
      case 'ultimate': case 'clash': this.swell(1, 2.2); return;
      case 'kickoff':
        if (this.town) return;
        if (this.hush) { this.swell(0.7, 4); return; }      // 골든골의 시작: 나팔도 북도 없다
        this._horn({ at: now + 0.1, lufs: R - 8, to: this.sup });
        this._one(this._vary('roar_' + z, 2), { at: now + 0.05, lufs: R - 5, sec: 1.6, tail: 1, must: true }); this.drumTo = now + 9; return;
      default: return;                       // goal 들은 onEvent 의 골 사건이, 'final' 은 _finish 가 낸다. 'settle' · 'chip' · 'loose' 는 말이 필요 없다
    }
  }

  /** 끝났다 (종료 휘슬 또는 골든골): us 1 이김 · 0 비김 · −1 짐 */
  _finish(us) {
    if (this.over) return;
    const now = this.ac.currentTime, z = this.plan.size, T = this.T, E = { end: true };
    this.q = []; this.job = [];                                      // 방금 들어간 골의 남은 장단도 여기서 끝난다
    for (const v of this.vs) if (/^(bottle|janggu|region_drum)/.test(v.name)) this._cut(v);
    for (const n of ['bottle_loop', 'janggu_loop', 'region_drum']) this.cd['~' + n] = 0;
    this.over = true;
    this.late = this.rally.on = false;
    this.callAt = 1e9;
    this.scene = now + 9;
    if (this.town) {
      if (us > 0) {
        this._group('go', 0.3);
        for (let i = 0; i < 3; i++) this._one(i === 2 ? 'jing_1' : 'jing_2', { at: now + 0.5 + i * 0.42, lufs: -27, must: true });      // 징 셋이 승리의 팡파르다
        this.cue('WIN', 2.1, 1, 5, 0, { ...E, late: 2, who: this.who.includes('mega') ? 'mega' : null });      // 확성기의 총무가 먼저 알린다
        this.cue('WIN', 4.0, 1, 5, 0, { ...E, late: 2 });
        this._in(3.2, () => { this._bars('bottle_loop', 2, 0, -31, true); if (this.plan.n >= 9) this._bars('janggu_loop', 2, 0, -31); });
      } else {
        this._one('clap_small', { at: now + 0.5, lufs: -30, pan: 0.1, must: true });
        this.cue(us === 0 ? 'DRAW' : 'LOSS', 1.4, 1, 5, 0, { ...E, late: 2 });
        this.cue('LOSS', 3.4, us < 0 ? 1 : 0, 5, 0, { ...E, late: 2 });
      }
      if (this.plan.key === 1) this.cue('END', us ? 5.4 : 3.4, 1, 5, 0, { ...E, pa: this._paEnd(us), late: 2.5 });
      else this.cue('END', us ? 5.4 : 3.4, 1, 5, 0, { ...E, late: 2.5 });
      return;
    }
    const V = this.plan.voice, even = !!this.plan.neutral && us !== 0, good = even || (this.main === 0 ? us > 0 : us < 0), to = even && us < 0 ? this.corner : this.sup;
    if (good) {
      this._one(this._vary('roar_' + z, 2), { at: now + 0.2, lufs: T.roar[0] + 1, pan: even ? (us > 0 ? 0.7 : -0.7) * this.side : 0, sec: 4.5, tail: 1.6, must: true });
      if (even) this._one(this._vary('groan_' + z, 2), { at: now + 0.4, lufs: T.roar[0] - 6, pan: (us > 0 ? -0.9 : 0.9) * this.side, must: true });
      this._horn({ at: now + 0.8, lufs: T.roar[0] - 8, to }, true);
      this.swell(1, 3.5);
      this._one('clap_' + z, { at: now + 2.2, lufs: T.roar[0] - 6, sec: 4, tail: 2, must: true });
      this._in(4.4, () => this._one(this._vary('roar_' + z, 2), { lufs: T.roar[0] - 4, sec: 2.6, tail: 1.6, must: true, ...this._shade() }));
    } else {
      this._one(this._vary('groan_' + z, 2), { at: now + 0.2, lufs: T.roar[0] - 4, must: true });
      this._one('clap_' + z, { at: now + 1.5, lufs: T.roar[0] - 6, sec: 4.5, tail: 2, must: true });
    }
    // 이긴 응원석은 여섯 초 뒤에 구단의 구호를 한 번 더 외치고 박수를 친다 (TOP_SPEC 9.5)
    if ((V || this.plan.golden) && us !== 0) {
      const home = even ? us > 0 : good;
      if (this.burst) this.drumTo = this.runTo = now + 9;
      this._in(5.7, () => {
        const t = this._barLine(this.ac.currentTime + 0.15);
        if (home) this._answer(1, 'call_' + (V ? V.call : 2)); else if (us > 0 || even) this._corner(t, even ? 1 : 6, 2);
        if (home || even) this._one('clap_' + z, { at: t + 2, lufs: T.roar[0] - 7, sec: 4, tail: 2, must: true });
      });
    }
    if (T.pa && this.plan.career) this.cue('END', 2.6, 1, 5, 0, { ...E, pa: this._paEnd(us), late: 3 });
  }

  /** 끝난 뒤의 방송: 홈 팀이 이긴 날만 기뻐한다 */
  _paEnd(us) { return us > 0 && this.plan.home && !this.plan.neutral ? PA_OF.WIN : PA_OF.END; }

  /** 동네의 심판은 자원봉사 아저씨다: 그 호루라기를 불었으면 true */
  whistle(kind) {
    if (!this.live || !this.town) return false;
    const now = this.ac.currentTime, o = { bus: 'sfx', lufs: -21, must: true, under: true };
    if (kind === 'full') return !!this._one('whistle_vol_full', o);
    if (kind === 'half') { this._one('whistle_vol_goal', { ...o, at: now + 0.8 }); return !!this._one('whistle_vol_goal', o); }
    return !!this._one(kind === 'goal' ? 'whistle_vol_goal' : 'whistle_vol_start', o);
  }

  // ── 사건과 상태 ──

  onEvent(ev, m) {
    this.m = m || this.m;
    if (!this.live) { if (ev.type === 'kickoff' || ev.type === 'whistle') this.period = m ? m.period : 0; return; }
    const now = this.ac.currentTime, team = (id) => { const p = m && m.players && id >= 0 ? m.players[id] : null; return p ? p.team : -1; };
    switch (ev.type) {
      case 'goal': this._goal(ev.team === 0); break;
      case 'possession':
        if (ev.team !== this.own) { this.pass[0] = this.pass[1] = 0; this.ownAt = now; }
        this.own = ev.team;
        // 별이 처음 공을 잡았다: 홈의 별이면 솟고, 원정의 별이면 작은 야유. 한 경기에 한 번
        if (!this.starSeen && ev.player === this.plan.star && !this.town) {
          this.starSeen = true;
          const o = { at: now + 0.1, sec: 1.2, tail: 0.5, must: true };
          if (this.main === 1 || this.plan.neutral) this._one('swell_' + this.plan.size, { ...o, lufs: this.T.roar[0] - 5, sec: 2.2, pan: this.plan.neutral ? -this.side : 0 });
          else this._one('jeer_' + this.plan.size, { ...o, lufs: this.T.roar[0] - 15 });
        }
        break;
      case 'special': if (ev.by === this.plan.star) this.starAt = now; break;
      case 'ballWall': this._out(ev, m, now); break;
      case 'passDone': {
        const t = team(ev.by);
        if (t < 0) break;
        this.pass[1 - t] = 0;
        if (++this.pass[t] === 3 && t === 0) this.cue('BUILD', 0.2, 0.6, 1, 8);
        break;
      }
      case 'shotCharged':
        if (ev.stage === 'start' && team(ev.by) === 0 && this.D[0] > 0.05) this.cue('SHOOT', 0, 0.9, 3, 6, { late: 0.35 });
        break;
      case 'steal': case 'tackle':
        if (team(ev.by) === 0 && ev.type === 'tackle' && this.sys._bigTackle(ev)) {
          // 완벽한 태클: 9초 틈을 기다리지 않고 답한다. 앞의 대답에서 3초 안에는 하지 않는다 (POLISH_SPEC 4.2)
          if (now - this.tackAt < 3) break;
          this.tackAt = now; this.cd.tack = now + 9; this.cd.TACK = 0;
          if (this.town) {
            this.cue('TACK', 0.35, 1, 3, 9);
            if (this.plan.n >= 3) this._one('clap_small', { at: now + 0.3, lufs: -31, pan: 0.2, sec: 1.8, tail: 0.9, ...this._shade() });
          } else this._one((this.main === 0 ? 'roar_' + this.plan.size + '_1' : 'clap_' + this.plan.size), { at: now + 0.12, lufs: this.T.roar[0] - 7, sec: 1.8, tail: 1, must: true, ...this._shade() });
          break;
        }
        if (team(ev.by) === 0 && (ev.type === 'steal' ? ev.how !== 'gk' : ev.result === 'clean' || ev.result === 'ball')) {
          if (this.town) { if (this.cue('TACK', 0.35, 0.6, 3, 9)) this.tackAt = now; } else if (this.main === 0 && (this.cd.tack || 0) < now) { this.cd.tack = now + 9; this.tackAt = now; this._one((this.tackN = !this.tackN) ? 'clap_' + this.plan.size : this._vary('roar_' + this.plan.size, 2), { at: now + 0.12, lufs: this.T.roar[0] - 9, sec: 1.1, tail: 0.7, ...this._shade() }); this.drumTo = Math.max(this.drumTo, now + 3); }
        }
        break;
      case 'knockdown': {
        const t = team(ev.victim);
        this.cue('HIT', 0.45, t === 0 ? 1 : 0.6, 4, 6, { late: 0.45 });
        if (!this.town && (t === this.main || (this.plan.neutral && t >= 0)) && (this.cd.jeer || 0) < now) { this.cd.jeer = now + 12; this._one('jeer_' + this.plan.size, { at: now + 0.35, lufs: this.T.roar[0] - 9, sec: 1.7, tail: 0.8 }); }
        break;
      }
      case 'jostle':
        if (now - (this.joAt || -9) < 1.2 && (this.cd['!jo'] || 0) < now) { this.cd['!jo'] = now + 15; if (this.town) this._group('ooh', 0.2, -11); }
        this.joAt = now;
        break;
      case 'clock':
        if (ev.kind === 'count' && this.town && m && m.period === 2 && Math.abs(m.score[0] - m.score[1]) <= 1) {
          if (ev.secondsLeft === 4 || ev.secondsLeft === 5) this.hold(1.05);      // 셋을 세기 앞에는 새 말을 꺼내지 않는다
          else if (ev.secondsLeft === 3) { this._cut(this.cur); this.q = []; this.hold(3); const s = this._one('town_count', { at: Math.max(this.ac.currentTime, this.hitUntil), lufs: this.T.people, word: true, must: true }); if (s) this._spoke(s, 'count', 'all', 4, now); }
        }
        break;
      case 'whistle':
        if (ev.kind === 'kickoff') this._kick(m);
        else if (ev.kind === 'half') this._half();
        else if (ev.kind === 'full' && this.plan.golden && m.phase !== 'fulltime' && m.score[0] === m.score[1]) { this.callAt = 1e9; this.drumTo = this.runTo = this.tailTo = 0; this.swell(0.9, 3); }      // 컵의 날의 비김: 끝이 아니라 골든골이다
        else if (ev.kind === 'full') this._finish(Math.sign(m.score[0] - m.score[1]));
        break;
      case 'matchEnd': this._finish(ev.winner === 0 ? 1 : ev.winner === 1 ? -1 : 0); break;
      default: break;
    }
  }

  /** 공이 상대 골문 옆의 모서리로 나갔다: 세 박의 박수 (20초에 한 번). 구단의 소리가 있는 구장에서만 */
  _out(ev, m, now) {
    if (!this.plan.voice || this.clapAt > now || this.over || !m || m.phase !== 'play' || this._shut(now)) return;
    const F = BALANCE.field, t = m.teams[ev.x > 0 === m.teams[0].dir > 0 ? 0 : 1];
    if (Math.abs(ev.x) < F.halfLength - 3.5 || Math.abs(ev.z) < F.halfWidth - 5 || (!this.plan.neutral && t !== m.teams[this.main])) return;
    this.clapAt = now + 20;
    const at = this.g0 ? this.g0 + Math.ceil((now + 0.25 - this.g0) / 0.5) * 0.5 : now + 0.25;
    for (let i = 0; i < 3; i++) this._one('clap_' + this.plan.size, { at: at + i * 0.5, lufs: this.T.roar[0] - 8, from: 0.05, sec: 0.34, tail: 0.24, pan: (ev.x > 0 ? 0.35 : -0.35) });
  }

  _kick(m) {
    const now = this.ac.currentTime, first = m.period !== this.period;
    this.period = m.period;
    this.cue('KO', 0.4, first ? 1 : 0.45, 3, 0, { late: 1 });
    if (this.town) {
      if (first && this.plan.key === 0 && this.plan.n >= 3) this._bars('bottle_loop', 2, 1.6, -31, true);
    } else {
      this.callAt = this.hush ? 1e9 : now + (first ? 3 : 5);
    }
  }

  _half() {
    this.q = [];
    this.callAt = 1e9;
    this.cue('HALF', 0.8, 1, 4, 0, this.town && this.plan.key === 0 ? { late: 1.5 } : { pa: this.T.pa ? PA_OF.HALF : 0, late: 1.5 });
    if (this.town) this._one('clap_small', { at: this.ac.currentTime + 0.5, lufs: -32, pan: 0.2 });
    else this._one('clap_' + this.plan.size, { at: this.ac.currentTime + 0.4, lufs: this.T.roar[0] - 7, must: true });
  }

  /** 프레임마다: 공이 어느 골문에 가까운가, 막판인가 */
  sync(m) {
    this.m = m;
    if (!this.live || !m || !m.ball || m.phase !== 'play' || this.over) { this.D[0] = this.D[1] = 0; return; }
    const b = m.ball, L = BALANCE.field.halfLength, near = clamp(1 - (L - Math.abs(b.x)) / 12, 0, 1);
    const att = m.teams && m.teams[0].dir === (b.x > 0 ? 1 : -1) ? 0 : 1, fly = b.shot || b.sp ? 0.25 : 0;
    const D = this.D, was0 = D[0], was1 = D[1];
    D[att] = clamp(near * 0.85 + fly, 0, 1); D[1 - att] = 0;
    const now = this.ac.currentTime;
    if (D[0] >= 0.35 && was0 < 0.35 && this.own !== 1) { this.cue('ATT', 0.1, 0.7, 2, 8); if (this.town && this.plan.n >= 3) this._bars('bottle_loop', 2, 0, -31); }
    if (D[1] >= 0.35 && was1 < 0.35 && this.own !== 0) { if (this.rng() < 0.75 || !this.who.includes('away')) this.cue('DEF', 0.2, 0.7, 2, 9); else this.cue('OATT', 0.2, 1, 2, 9); }
    const left = m.clock ? (m.clock.limit - m.clock.ticks) / 60 : 99, late = m.period >= 3 || (m.period === 2 && left <= this.T.last);
    this.tight = !m.score || Math.abs(m.score[0] - m.score[1]) <= 1;
    // 우승이 정해지는 경기의 마지막 6초: 이대로 끝나면 우승이다. 네 번까지 외치고, 골을 먹으면 끊긴다
    if (this.plan.title !== undefined && !this.sang && !this.town && m.period === 2 && left <= 6 && m.score && m.score[0] - m.score[1] >= this.plan.title) {
      this.sang = true; this.callAt = 1e9;
      const cut = this.vs.filter((v) => v.word && v.at > now); for (const v of cut) this._cut(v);
      if (this.main === 1) this._corner(now + 0.4, 7, 2);
      else { const last = this.vs.reduce((t, v) => (v.name.startsWith('call_') ? Math.max(t, v.end) : t), now + 0.1); this._answerAt(this._barLine(last - 0.1), 'call_5', 4); }
    }
    if (late && !this.late) {
      this.late = true;
      if (this.town) { this.cue('LAST', 0, 1, 3, 4, { late: 2 }); if (this.plan.key === 1) this.cue('LAST', 1.9, 1, 3, 0, { pa: PA_OF.LAST, late: 2 }); this._rush(1.6); } else {
        if (!this.hush) this.drumTo = 1e9;
        this.callAt = this.hush ? 1e9 : now + 0.5;
        if (this.plan.career) this.cue('LAST', 0.2, 1, 3, 0, { pa: PA_OF.LAST, late: 2 });
      }
    }
    if (late) this.cue('LAST', 0.1, 1, 2, 5 + this.rng() * 2);
    // 상대가 오래 공을 돌린다: 야유 (프로부터)
    if (!this.town && this.plan.key !== 2 && !this.plan.neutral && this.own === 1 - this.main && now - this.ownAt > 3.2 && (this.cd.jeer || 0) < now) { this.cd.jeer = now + 14; this._one('jeer_' + this.plan.size, { lufs: this.T.roar[0] - 13, sec: 2.6, tail: 1.3 }); }
  }

  /** 따라붙는 팀의 응원을 켜고 끈다 (crowd.js setRally). side = 그 팀. 큰 쪽이 응원하는 팀이면 깔개 · 북 · 박수가, 아니면 구석의 사람들이 커진다 */
  setRally(on, side) {
    const Y = this.rally;
    Y.on = !!on && this.live && !this.over;
    if (!Y.on) return;
    Y.main = side === this.main; Y.at = this.ac.currentTime + 1.2; Y.n = 0;
    if (this.plan.neutral) Y.main = true;
    if (Y.main && !this.town && !this.hush) this.callAt = Math.min(this.callAt, this.ac.currentTime + 2.5);
  }

  /** 그 응원의 한 번: 박수와 솟음을 번갈아 (4.5–6초마다) */
  _rallyOn(now) {
    const Y = this.rally, z = this.plan.size, R = this.T.roar[0], odd = Y.n++ & 1;
    Y.at = now + 4.5 + this.rng() * 1.5;
    if (this.town) {
      if (!Y.main || this.plan.n < 3) return;
      if (odd) { if (this.plan.n >= 9) this._bars('janggu_loop', 2, 0, -31); else this._bars('bottle_loop', 2, 0, -31); } else this._one('clap_small', { lufs: -31, pan: this._where([6, -17]).pan, sec: 2.6, tail: 1, ...this._shade() });
      if (Y.n === 2) this.q.push({ sit: 'CHEER', at: now + 1.2, late: 3, rank: 3, who: null, id: null, pa: 0, soft: 0 });
      return;
    }
    if (!Y.main) { this._one(odd ? 'clap_' + z : this._vary('away_cheer', 2), { lufs: this.T.call + (odd ? -3 : 1), to: this.corner, sec: 2.6, tail: 1.1, ...this._shade() }); return; }
    if (!this.hush) this.drumTo = Math.max(this.drumTo, now + 6.2);
    if (odd) this._one('swell_' + z, { lufs: R - 6, sec: 2.2, tail: 0.6 }); else this._one('clap_' + z, { lufs: this.T.call - 4, pan: this.rng() - 0.5, sec: 3, tail: 1.3, ...this._shade() });
  }

  /** 타이머마다 (40 ms): 할 말 · 박자의 일 · 깔개 · 끝난 것 치우기 */
  pump() {
    const now = this.ac.currentTime;
    if (!this.live && !this._wake(now)) return;
    if (this.vs.some((s) => s.end < now - 0.1)) this.vs = this.vs.filter((s) => { if (s.end >= now - 0.1) return true; try { s.g.disconnect(); } catch { /* 이미 떨어짐 */ } return false; });
    if (this.job.length) { const due = this.job.filter((j) => j.at <= now); if (due.length) { this.job = this.job.filter((j) => j.at > now); for (const j of due) if (now - j.at < 0.6) j.fn(); } }
    this._talk(now);
    if (!this.bed) this._bedUp(now);
    if (this.bed && !this.drums && !this.town) this._drumUp(now);
    this._bedSet(now);
    if (this.g0) {
      if (this.barAt < now - 0.5) this.barAt = this._barLine(now + PRE);        // 타이머가 오래 멈췄다: 지난 마디는 건너뛴다
      while (this.barAt - PRE < now + AHEAD) { this._bar(this.barAt); this.barAt += BAR; }
    }
    if (this.rally.on && now >= this.rally.at && this.m && this.m.phase === 'play' && !this.over && !this._shut(now)) this._rallyOn(now);
    if (now - (this.panAt || -9) > 0.12) {
      this.panAt = now;
      const p = this.plan.speaker ? this._where(this.plan.speaker).pan : 0;
      if (this.hornPan && this.hornPan.pan) this.hornPan.pan.setTargetAtTime(p, now, 0.2);
    }
    // 여덟 초 넘게 새 소리가 없는 일은 없다
    if (!this.m || this.over && now > this.scene) return;
    const since = now - Math.max(this.soundAt, this.lineEnd);
    const alone = this.town && now - this.humanAt > (this.plan.n < 6 ? 6 : ALONE);      // 사람 소리가 오래 비었다: 자연의 소리로 때우지 않는다
    if ((since > this.idleGap || (alone && since > 1.2)) && !this._shut(now)) {
      const play = this.m.phase === 'play';
      this.idleGap = this.town ? (this.late ? 2 + this.rng() : this.plan.n < 6 ? 3.8 + this.rng() * 1.6 : 2.6 + this.rng() * 1.6) : 3.8 + this.rng() * 2.2;
      if (play && this.who.length && this.rng() < 0.4) { this.q.push({ sit: 'IDLE', at: now, late: 1.2, rank: 0, who: null, id: null, pa: 0, soft: 1 }); this.soundAt = now - this.idleGap + 0.8; } else this._little(now, alone);
    }
  }

  /** 녹음이 왔는가: 그 순간부터 이쪽이 관중을 맡는다 */
  _wake(now) {
    const z = this.plan.size;
    if (!(this.town ? this._buf('town_go_1') : this.plan.crowdOn && this._buf(`bed_${z}_calm`) && this._buf(`roar_${z}_1`))) return false;
    this.live = true;
    this.soundAt = this.wokeAt = now;
    const V = this.sys.voice;
    if (this.town && V) V.off = true;                                  // 동네에는 오락실 아나운서가 없다: 총무와 방송이 말한다
    if (this.town) this.sys.crowd.ambience(null);
    const m = this.m;
    this.period = m && m.phase === 'play' ? m.period : 0;
    if (m && (m.phase === 'intro' || m.period < 1 || (m.phase === 'kickoff' && m.period === 1))) this._opening();
    else if (!this.town) this.callAt = now + 3;
    return true;
  }

  /** 경기 전: 인사 한 마디 */
  _opening() {
    const V = this.plan.voice, now = this.ac.currentTime;
    if (V) {                                         // 큰 구장의 입장 (TOP_SPEC 9.5): 깔개가 차오르고 구단의 장단, 2초 뒤 첫 구호. 맞수전은 북 굴림으로 연다
      this.swell(0.6, 3.5);
      this.drumTo = now + 9;
      if (this.plan.rival) this._one('drum_roll', { at: now + 0.35, lufs: this.T.roar[0] - 8, to: this.sup, sec: 2, tail: 0.3, must: true });
      this._in(1.8, () => { if (!this.over) this._answer(0, 'call_' + V.call); });
      return;
    }
    if (this.town) {                                 // 인사가 끝날 무렵 박수와 장구가 판을 연다
      if (this.plan.n >= 3) this._in(2.6, () => this._one('clap_small', { lufs: -32, pan: this._where([6, -17]).pan, sec: 2, tail: 1 }));
      if (this.plan.n >= 9) this._in(2.2, () => this._bars('janggu_loop', 2, 0, -33));
    }
    if (this.town && this.plan.key === 0) { this._one('mega_click', { lufs: -40, to: this.horn }); this.cue('PRE', 0.75, 1, 3, 0, { late: 2 }); return; }
    if (this.T.pa && this.plan.career) this.cue('PRE', 0.5, 1, 3, 0, { pa: this._pick([1, 2]), late: 2.5 });
  }

  /**
   * 이긴 사람들의 소리는 경기 장면이 닫힌 뒤에도 기록 화면 아래에서 sec 초 더 난다 (끝의 1.6초에 잦아든다). 경기의 상태는 더 읽지 않는다.
   * 다 되었거나 그 화면을 떠나면 AudioSys 가 end 를 부른다
   */
  linger(sec) {
    const now = this.ac.currentTime, g = this.out.gain;
    this.m = null;
    this.tail = now + sec;
    holdParam(g, now);
    g.setValueAtTime(1, this.tail - 1.6);
    g.setTargetAtTime(0, this.tail - 1.6, 0.4);
    if (this.sys.voice) this.sys.voice.off = false;
  }

  end(tc = 0.15) {
    const now = this.ac.currentTime;
    this.live = false;
    this.q = []; this.job = [];
    for (const s of this.vs) this._cut(s, tc);
    holdParam(this.out.gain, now);
    this.out.gain.setTargetAtTime(0, now, tc);
    if (this.bed) for (const s of this.bed.srcs) { try { s.stop(now + 1); } catch { /* 이미 멈춤 */ } }
    this.bed = null;
    if (this.sys.voice) this.sys.voice.off = false;
    const out = this.out;
    setTimeout(() => { try { out.disconnect(); } catch { /* 이미 떨어짐 */ } }, 2500);
  }

  /** 지금의 모습 (시험 · audiolab) */
  state() { return { key: this.plan.key, n: this.plan.n, live: this.live, who: this.who.slice(), said: this.nSaid, voices: this.vs.length, bed: Math.round(this.d * 100) / 100, late: this.late }; }
}
