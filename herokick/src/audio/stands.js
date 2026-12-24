// src/audio/stands.js — 응원석의 지휘 (ARCHITECTURE 13.7절). 담당 audio.
//
// 누가 언제 소리 내는가: 동네(0 · 1단계)는 이웃 열 명의 말과 떼 소리 · 스피커의 트로트 · 물병과 장구, 그 위 단계와 영웅 경기는 관중석의 깔개 셋 · 함성 · 서포터스의 북과 구호와 응원가.
// 경기의 사건과 상태는 읽기만 한다. 난수는 제 것이다(sim 의 난수를 쓰지 않는다): 같은 경기라도 소리는 달라도 된다.
// 시계는 소리 시계(ac.currentTime) 하나다: 일시정지로 소리가 자면 지휘도 함께 자고, 깨면 그 자리에서 이어진다. 프레임이 밀려도 늦은 말은 버리지 몰아 내지 않는다.
// 표는 stands_table.js. 녹음이 아직 없으면(live 가 거짓) 예전의 합성 관중(crowd.js)이 그대로 낸다 — 둘이 함께 나는 일은 없다.

import { BALANCE } from '../data/index.js';
import { clamp, dbToGain, busGain, holdParam } from './mixer.js';
import { TIERS, SAY, WHO_DB, PAIRS, PA_OF, LOOSE, TROT, SONGS, loudOf, peopleOf } from './stands_table.js';

const BAR = 2;                   // 초 — 서포터스의 한 마디 (120 bpm)
const PRE = 0.1;                 // 초 — 박자가 있는 녹음은 첫 박이 여기 있다
const AHEAD = 0.36;              // 초 — 박자의 일은 이만큼 앞서 건다
const WHO_GAP = 7, SAME_SEC = 60, SAME_N = 14;       // 한 사람의 말 사이 · 같은 말이 다시 나오기까지
const ANSWER = 1.0, ROOM = 0.4;  // 주고받는 말의 시작 사이(초) · 앞의 말이 끝나고 새 말까지의 숨
const CALM = 0.45;               // 급하지 않은 말은 공과 몸이 부딪는 소리가 이만큼(초) 없을 때 꺼낸다
const CHEER_SEC = 25;            // 떼로 외치는 '힘내라' 사이
const BOTTLE = 0.14;             // 물병 박수가 차지해도 되는 경기 시간의 몫
const MAX = 8;                   // 한꺼번에 나는 응원석의 소리 (깔개 · 북 · 노래는 빼고)
const HUMAN = /^(town_|pa_|clap|bottle|roar|groan|call_|away|jeer|region_go)/;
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
    this.live = false;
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
    this.dips = [];
    this.trotNow = 0;
    this.song = null;
    this.callAt = 1e9; this.songAt = 1e9; this.lastCall = ''; this.barAt = 0; this.drumTo = 0; this.drumHi = false;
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
    this.corner = G(dbToGain(-6));
    chain(this.corner, filter(ac, 'lowpass', 3000), this._pan(-side * 1.27), this.out);
    // 트로트의 스피커: 운동장 끝의 작은 스피커 하나 (tools/audio 의 speaker 값 — 낮은 소리와 높은 소리가 없다)
    if (this.plan.trot) {
      const inp = G(1.9), sum = G(), dip = G(), pan = this.trotPan = this._pan(0), lvl = G(0.86 * dbToGain(this.T.trot + 23.1));          // 0.86 일 때 음악 버스에서 −23.1 LUFS 다 (잰 값)
      inp.channelCount = 1; inp.channelCountMode = 'explicit';
      chain(inp, filter(ac, 'highpass', 380), filter(ac, 'highpass', 380), filter(ac, 'lowpass', 4200), filter(ac, 'peaking', 1400, 1, 4), drive(ac, 1.6), filter(ac, 'highpass', 300), sum, dip, lvl, pan, mix.input.music);
      const lp = filter(ac, 'lowpass', 2500); sum.connect(lp);
      for (const [sec, db] of [[0.09, -16], [0.17, -22]]) { const d = ac.createDelay(0.5); d.delayTime.value = sec; chain(lp, d, G(dbToGain(db)), dip); }
      this.trotIn = inp; this.trotDip = dip.gain;
      this.sys.tracks.side = { yard: inp, yard_b: inp };
    }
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
    if (this.town) this.dips.push({ db: -8, until: s.end });          // 말이 노래 위로 들리게
    if (this.who.length && this.sys.mix.room) this.sys.mix.room(s.at, s.end);      // 자잘한 경기 소리의 1~4 kHz 도 비켜선다 (강한 타격은 그대로)
  }

  /** 떼로 외치는 '힘내라, 힘!' — 말과 같은 차례를 기다리고 노래의 박에서 시작한다 */
  _cheer(now) {
    const s0 = this.said.cheer;
    if (!this.words || (s0 && now - s0.t < CHEER_SEC)) return false;
    const s = this._one('town_cheer', { at: this._beat(now + 0.05).at, lufs: this.T.roar[0] + 1 - (this.plan.n < 12 ? 2 : 0), word: true, must: true });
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

  /** 트로트의 다음 마디 시작 (t 뒤로) → { at, bar, rate126 } */
  _beat(t) {
    const r = this.sys.tracks && this.sys.tracks.cur, f = r && r.src && r.key && r.key.bpm && TROT[r.key.song || r.id];
    if (!f) { const bar = 240 / 126; if (!this.g126) this.g126 = t; return { at: this.g126 + Math.ceil((t - this.g126) / bar) * bar, bar, rate: 1 }; }
    const bar = 240 / f.bpm, pos = r.pos + (t - r.posAt);
    return { at: t + (Math.ceil((pos - f.lead) / bar - 1e-6) * bar + f.lead - pos), bar, rate: f.bpm / 126 };
  }

  /** 물병 박수 · 장구를 노래의 마디에 맞춰 n 마디. 물병은 골 뒤 · 막판(must)이 아니면 경기의 5분의 1까지만: 줄곧 치면 배경이 되고 말을 덮는다 */
  _bars(name, n, delay = 0, lufs = -31, must = false) {
    if (!this._buf(name)) return;
    if (name === 'bottle_loop') {
      const since = this.ac.currentTime - this.wokeAt;
      if (!must && this.bottled > BOTTLE * since) return;
      if (must && this.bottled > 0.21 * since) n = Math.min(n, 1);      // 골이 많은 날: 한 마디만
    }
    const long = name === 'janggu_loop' || name === 'region_drum' ? 2 : 1;
    const b = this._beat(this.ac.currentTime + Math.max(0.03, delay));
    const rate = name === 'region_drum' ? b.rate * 1.05 : b.rate;
    const p = this._where(this.plan.key === 1 ? [18, -17] : [4, -17]), k = '~' + name;
    if (b.at < (this.cd[k] || 0) - 0.05) { if (this.cd[k] - b.at > n * b.bar * 0.5) return; b.at = this.cd[k]; }      // 앞의 장단이 아직 간다: 겹치지 않고 이어서
    this.cd[k] = b.at + n * b.bar;
    if (name === 'bottle_loop') this.bottled += n * b.bar;
    for (let i = 0; i < n; i += long) this._one(name, { at: b.at + i * b.bar - (name === 'region_drum' ? PRE / rate : 0), lufs: lufs - (name === 'bottle_loop' ? 2.5 : name === 'janggu_loop' ? 1.5 : 0), pan: p.pan, rate, sec: (long * b.bar) - 0.002, tail: 0.01 });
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
  _little(now, human = now - this.humanAt > 4.6) {
    const n = this.plan.n, bag = [];
    if (this.town) {
      if (n >= 3) bag.push('clap', 'clap', 'bottle');
      if (!(human && n >= 3)) {
      if (n >= 9) bag.push('janggu');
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
    const k = this._pick(['clap', 'drum', 'away', 'drum', 'horn', 'clap']);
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
    for (const n of names) this.bed.moods.push(add(n, names.length === 3 ? loudOf(n) + (T.bed[0] - loudOf(names[0])) : T.bed && n !== 'amb_morning' ? T.bed[0] : -43, n !== 'amb_morning'));
    if (this.plan.key === 1 && this._buf('amb_morning') && names[0] !== 'amb_morning') { const b = add('amb_morning', -46, false); b.g.value = b.k; }
    this.setAt = 0;
  }

  /** 서포터스의 북: 북의 녹음은 깔개보다 늦게 올 수 있다. 온 때부터 마디의 줄(g0)이 선다 — 구호와 응원가도 이 줄을 탄다 */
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
    const want = clamp(Math.max(play ? Math.max(this.D[this.main], this.D[1 - this.main] * 0.55, this.late ? 0.5 : 0) : wait, sw), 0, 1);
    this.d += (want - this.d) * (want > this.d ? 0.35 : 0.055);           // 0.25초에 오르고 2초에 걸쳐 내린다
    const d = this.d, late = this.late ? (this.tight ? 4 : 2) : 0, down = this.gloom > now ? -9 : 0;
    const M = this.bed.moods;
    if (M.length === 3) {
      const a = clamp((d - 0.3) / 0.3, 0, 1) * Math.PI / 2, b = clamp((d - 0.6) / 0.3, 0, 1) * Math.PI / 2, more = dbToGain((T.bed[1] - 6) * d + late + down);
      const v = [Math.cos(a), Math.sin(a) * Math.cos(b), Math.sin(a) * Math.sin(b)];
      for (let i = 0; i < 3; i++) M[i].g.setTargetAtTime(M[i].k * v[i] * more, now, 0.12);
    } else M[0].g.setTargetAtTime(M[0].k * dbToGain(T.bed ? T.bed[1] * d + late + down : 0), now, 0.15);
  }

  // ── 트로트의 크기 ──

  dip(db, sec) { this.dips.push({ db, until: this.ac.currentTime + sec }); this._trot(this.ac.currentTime); }

  _trot(now) {
    if (!this.trotDip) return;
    let db = 0;
    const m = this.m;
    if (m && m.phase === 'play') db = this.D[0] >= 0.35 ? -6 : this.D[1] >= 0.35 ? -4 : 0;
    else if (m && (m.phase === 'intro' || (m.phase === 'kickoff' && m.period === 1))) db = 4;      // 경기 전에는 노래가 앞에 선다
    if (this.late) db = Math.min(db, -8);
    this.dips = this.dips.filter((d) => d.until > now);
    for (const d of this.dips) db = Math.min(db, d.db);
    if (Math.abs(db - this.trotNow) < 0.1) return;
    holdParam(this.trotDip, now);
    this.trotDip.setTargetAtTime(dbToGain(db), now, db < this.trotNow ? (db <= -7 ? 0.05 : 0.25) : 0.4);
    this.trotNow = db;
  }

  // ── 서포터스: 북 · 구호 · 응원가 (한 마디 = 2초의 줄) ──

  /** t 뒤의 첫 마디 줄. 북이 아직 없으면 t 그대로 */
  _barLine(t) { return this.g0 ? this.g0 + Math.ceil((t - this.g0) / BAR - 1e-6) * BAR : t; }

  _call(at, name, times = 1, db = 0) {
    for (let i = 0; i < times; i++) this._one(name, { at: at - PRE + i * 2 * BAR, lufs: this.T.call + db + (this.late ? 2 : 0), to: this.sup, word: true, must: true });
    this.drumTo = Math.max(this.drumTo, at + times * 2 * BAR + 0.1);
    this.lastCall = name;
  }

  /** 골이나 실점 뒤의 대답: 구호 한 번. 낱말을 쓰지 않는 곳에서는 '오오' 노래로 */
  _answer(db) {
    const t = this._barLine(this.ac.currentTime + 0.15);
    if (this.words && !this.T.wordless) this._call(t, 'call_1', 1, db);
    else if (!this._sing('rise', t, 8)) this.drumTo = t + 4 * BAR;
  }

  _nextCall(at) {
    const [a, b] = this.T.gapCall, hot = this.late || this.scene > at;
    this.callAt = at + (hot ? 6 + this.rng() * 3 : a + this.rng() * (b - a));
  }

  _songId(slot) {
    const id = this.T.songs && this.T.songs[slot];
    if (!id) return null;
    if (id.startsWith('song_') && !this.words) return slot === 'goal' ? 'chant_la' : 'chant_oh';
    return id;
  }

  /** 응원가를 at(첫 박)부터 sec 초. part = 120 bpm 노래의 뒤 절반(큰 소리)부터 */
  _sing(slot, at, sec, part = 0) {
    const id = this._songId(slot);
    if (!id) return false;
    const S = SONGS[id], buf = S.loop ? this.sys._songFile(id) : this._buf(id);
    if (!buf) return false;
    this._stopSong(0.1);
    const ac = this.ac, src = ac.createBufferSource(), g = ac.createGain();
    src.buffer = buf; src.loop = true;
    const from = S.loop ? S.loop[0] / 44100 : 0, len = S.loop ? (S.loop[1] - S.loop[0]) / 44100 : buf.duration;
    if (S.loop) { src.loopStart = from; src.loopEnd = from + len; }
    const v = dbToGain(this.T.call + 1 - loudOf(id) - BUS), t = at - PRE + (S.loop ? from : 0);
    g.gain.setValueAtTime(v, Math.max(ac.currentTime, t));
    src.connect(g).connect(this.sup);
    src.start(Math.max(ac.currentTime, t), from + part * len / 2);
    this.song = { id, src, g, name: id, at, end: at + sec, bpm: S.bpm };
    this.sys.mix.hold('chant', -10);
    this.soundAt = at;
    this._nextCall(at + sec);
    if (this.onSound) this.onSound(id, at, at + sec, { song: true });
    return true;
  }

  _stopSong(tc = 0.12) {
    const s = this.song;
    if (!s) return;
    this.song = null;
    this._cut({ ...s, end: 1e9 }, tc);
    this.sys.mix.release('chant');
  }

  _bar(t) {
    const m = this.m, play = m && m.phase === 'play', now = this.ac.currentTime;
    if (this.song && (t >= this.song.end - 0.01)) this._stopSong(0.15);
    const busy = !!this.song;
    if (play && !busy && !this.over) {
      if (t >= this.songAt && this.D[1 - this.main] < 0.4 && !this._shut(now)) {
        this.songAt = 1e9;
        if (this._sing('rise', t, this.late ? 60 : 16, this.late ? 0.5 * 2 : 0)) { this._drum(t); return; }
      }
      if (t >= this.callAt && !this._shut(now)) {
        const w = this.main, us = m.score ? m.score[w] - m.score[1 - w] : 0;
        const set = this.late ? (us < 0 ? ['call_6', 'call_4', 'call_5'] : ['call_6', 'call_3', 'call_1']) : this.own === 1 - w && this.D[1 - w] > 0.3 ? ['call_3'] : this.D[w] > 0.35 ? ['call_4', 'call_2'] : us < 0 ? ['call_1', 'call_5', 'call_2'] : ['call_1', 'call_2', 'call_5'];
        const name = this._pick(set.length > 1 ? set.filter((x) => x !== this.lastCall) : set);
        if (this.words && !this.T.wordless) this._call(t, name, this.late || this.rng() < 0.4 ? 1 : 2);
        else { this.drumTo = t + 4 * BAR; if (this._buf('chant_oh')) this._sing('rise', t, 8); }
        this._nextCall(t + 4);
      }
    }
    this._drum(t);
  }

  _drum(t) {
    if (!this.drums) return;
    const s = this.song, on = this.drumTo > t + 0.2 && !s;          // 노래에는 제 북이 있다
    const hi = on && this.late;
    const v = dbToGain(this.T.drum + 4 - loudOf('drum_lo') - BUS + (hi ? 0 : 0)), vh = dbToGain(this.T.drum + 7 - loudOf('drum_hi') - BUS);
    this.drums[0].setTargetAtTime(on && !hi ? v : 0, t - PRE, 0.012);
    this.drums[1].setTargetAtTime(hi ? vh : 0, t - PRE, 0.012);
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
        this.dip(-16, 2.6);
        this.cue('GOAL', 1.0, 1, 5, 0, { late: 1.4 });
        if (this.plan.key === 1) this.cue('GOAL', 3.0, 1, 4, 0, { pa: this._paGoal(true), late: 1.5 });
        this.cue('GOAL', this.plan.key === 1 ? 5.6 : 2.7, 1, 4, 0, { late: 1 });
        if (this.plan.n >= 3) this._in(2.1, () => { this._bars('bottle_loop', 3, 0, -30, true); if (this.plan.n >= 9) this._bars('janggu_loop', 4, 0, -30); if (this.plan.key === 1) this._bars('region_drum', 4, 0, this.T.drum + 3); });
        if (this.plan.n >= 12) this._in(3.4, () => this._one(this._vary('dog', 2), { lufs: -32, pan: -0.5 }));
        this._in(4.4, () => this._one('clap_small', { lufs: -31, pan: 0.2, must: true }));
      } else {
        this._group('aww', 0.15);
        this.dip(-10, 2);
        if (!this.plan.home) { this._one('town_go_' + (this.plan.n > 8 ? 2 : 1), { at: now + 0.3, lufs: T.roar[0] - 3, pan: 0.6, low: 3500, must: true }); }
        this.cue('OGOAL', 1.0, 1, 5, 0, { late: 1 });
        this.cue('CONC', 2.6, 1, 4, 0, { late: 1.5 });
        if (this.plan.key === 1) this.cue('CONC', 4.4, 1, 4, 0, { pa: this._paGoal(false), late: 1.5 });
        this.q.push({ sit: 'CHEER', at: now + (this.plan.key === 1 ? 6.6 : 4.9), late: 3, rank: 3, who: null, id: null, pa: 0, soft: 0 });
        this._in(7, () => this._bars('bottle_loop', 1, 0, -31));
      }
      return;
    }
    const mainGoal = ours === (this.main === 0);
    this._stopSong(0.06);
    for (const s of this.vs) if (s.name.startsWith('call_')) this._cut(s, 0.05);
    if (mainGoal) {
      this._one(this._vary('roar_' + z, 2), { at: now + 0.1, lufs: T.roar[0] + 1.5, sec: T.roar[1], tail: 1.4, must: true });
      this._one('horn', { at: now + 0.55, lufs: T.roar[0] - 7, to: this.sup, must: true });
      this.swell(1, T.roar[1] * 0.7);
      this._one('drum_roll', { at: now + 0.5, lufs: T.roar[0] - 5, to: this.sup, sec: 2, tail: 0.15, must: true });
      this._in(2.45, () => { if (!this._sing('goal', this.ac.currentTime + PRE + 0.02, 14)) this._answer(2); });
      this.callAt = 1e9;
    } else {
      this._one(this._vary('groan_' + z, 2), { at: now + 0.12, lufs: T.roar[0] - 3, must: true });
      this.gloom = now + 1.4;
      this._one(this._vary('away_cheer', 2), { at: now + 0.4, lufs: T.call + 5, to: this.corner, must: true });
      this._in(3, () => this._answer(1));
      this._in(5.4, () => this._one('clap_' + z, { lufs: T.roar[0] - 8, sec: 2.6, tail: 1.2 }));
      this._nextCall(now + 6);
    }
    if (this.T.pa && this.plan.career) this.cue(ours ? 'GOAL' : 'CONC', 3.0, 1, 4, 0, { pa: this._paGoal(ours), late: 2 });
    if (this.who.length) this.cue(ours ? 'GOAL' : 'CONC', 5.4, 1, 3, 0, { late: 1 });
  }

  /**
   * 관중의 반응 (reactions.js 의 갈래 · matchfx.js 의 순간들). side = 공격하는 팀 (−1 모름). crowd.js react 가 녹음이 있을 때 여기로 넘긴다
   */
  react(kind, level = 1, side = -1) {
    const now = this.ac.currentTime, ours = side === 0, main = side === this.main, z = this.plan.size, T = this.T, R = T.roar[0];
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
          if (ours || side < 0) { if (once('aww', 3)) this._group('aww', 0.12, far ? -8 : -3); this.dip(-8, 1); this.cue('NEAR', 0.4, far ? 0.5 : 1, 4, 4, { late: 0.9 }); } else { if (!far) this._group('ooh', 0.12, -7); this.cue('ONEAR', 0.45, 0.5, 3, 6); }
        } else if (main || side < 0) {
          for (const s of this.vs) if (s.name.startsWith('swell_')) this._cut(s, 0.05);
          if (once('groan', far ? 12 : 4)) this._one(this._vary('groan_' + z, 2), { at: now + 0.16, lufs: R - (far ? 9 : 4), must: true, ...this._shade() });
          if (!far) this._in(1.5, () => this._one('clap_' + z, { lufs: R - 9, sec: 2.4, tail: 1.2, ...this._shade() }), true);
          this.cue('NEAR', 0.5, 0.7, 4, 6, { late: 0.9 });
        } else if (!far) this._one('clap_' + z, { at: now + 0.3, lufs: R - 9, sec: 2, tail: 1 });
        return;
      }
      case 'catch': case 'parry': case 'superSave': case 'save': {
        const big = kind === 'superSave' ? 3 : kind === 'parry' ? 1 : 0;
        if (this.town) {
          this._group('ooh', 0.1, -5 + big);
          if (ours) this.cue('SAVED', 0.4, 0.9, 4, 4, { late: 0.9 });
          else { this.dip(-6, 1.4); this.cue('SAVE', 0.4, 1, 4, 4, { late: 0.9 }); if (this.plan.n >= 3) this._one('clap_small', { at: now + 0.7, lufs: -31, pan: 0.2, sec: 2.2, tail: 1 }); }
        } else if (main) {
          if (once('groan', 6)) this._one(this._vary('groan_' + z, 2), { at: now + 0.12, lufs: R - 7, sec: 1.3, tail: 0.6, must: true, ...this._shade() });
          this._one('clap_' + z, { at: now + 0.9, lufs: R - 9, sec: 2.2, tail: 1.1, ...this._shade() });
          this.cue('SAVED', 0.5, 0.8, 4, 6, { late: 0.9 });
        } else {
          if (big || once('save', 8)) this._one(this._vary('roar_' + z, 2), { at: now + 0.08, lufs: R - 4 + big, sec: 1.8, tail: 1.1, must: true, ...this._shade() });
          this._one('clap_' + z, { at: now + (big ? 1.1 : 0.3), lufs: R - 7, sec: 2.6, tail: 1.2, ...this._shade() });
          this.swell(0.7, 1.2);
          if (!this.song) this.callAt = Math.min(this.callAt, now + 2.4);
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
      case 'steal':
        if (this.town) this._group('go', 0.05, -6); else this._one(this._vary('roar_' + z, 2), { at: now + 0.05, lufs: R - 5, sec: 1.4, tail: 0.9 });
        return;
      case 'special': case 'chance': this.swell(0.85, 1.6); return;
      case 'ultimate': case 'clash': this.swell(1, 2.2); return;
      case 'kickoff': if (!this.town) { this._one('horn', { at: now + 0.1, lufs: R - 8, to: this.sup }); this._one(this._vary('roar_' + z, 2), { at: now + 0.05, lufs: R - 5, sec: 1.6, tail: 1, must: true }); this.drumTo = now + 9; } return;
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
    this.late = false;
    this._stopSong(0.1);
    this.callAt = this.songAt = 1e9;
    this.scene = now + 9;
    if (this.town) {
      if (us > 0) {
        this._group('go', 0.3);
        for (let i = 0; i < 3; i++) this._one(i === 2 ? 'jing_1' : 'jing_2', { at: now + 0.5 + i * 0.42, lufs: -27, must: true });      // 징 셋이 승리의 팡파르다
        this.dip(-10, 3.2);
        this.cue('WIN', 2.1, 1, 5, 0, { ...E, late: 2, who: this.who.includes('mega') ? 'mega' : null });      // 확성기의 총무가 먼저 알린다
        this.cue('WIN', 4.0, 1, 5, 0, { ...E, late: 2 });
        this._in(3.2, () => { this._bars('bottle_loop', 2, 0, -31, true); if (this.plan.n >= 9) this._bars('janggu_loop', 2, 0, -31); });
      } else {
        this._one('clap_small', { at: now + 0.5, lufs: -30, pan: 0.1, must: true });
        this.dip(-6, 2.4);
        this.cue(us === 0 ? 'DRAW' : 'LOSS', 1.4, 1, 5, 0, { ...E, late: 2 });
        this.cue('LOSS', 3.4, us < 0 ? 1 : 0, 5, 0, { ...E, late: 2 });
      }
      if (this.plan.key === 1) this.cue('END', us ? 5.4 : 3.4, 1, 5, 0, { ...E, pa: this._paEnd(us), late: 2.5 });
      else this.cue('END', us ? 5.4 : 3.4, 1, 5, 0, { ...E, late: 2.5 });
      return;
    }
    const good = this.main === 0 ? us > 0 : us < 0;
    if (good) {
      this._one(this._vary('roar_' + z, 2), { at: now + 0.2, lufs: T.roar[0] + 1, sec: 4.5, tail: 1.6, must: true });
      this._one('horn', { at: now + 0.8, lufs: T.roar[0] - 8, to: this.sup });
      this.swell(1, 3.5);
      this._one('clap_' + z, { at: now + 2.2, lufs: T.roar[0] - 6, sec: 4, tail: 2, must: true });      // 응원가는 부르지 않는다: 승리의 곡이 이미 흐른다
      this._in(4.4, () => this._one(this._vary('roar_' + z, 2), { lufs: T.roar[0] - 4, sec: 2.6, tail: 1.6, must: true, ...this._shade() }));
    } else {
      this._one(this._vary('groan_' + z, 2), { at: now + 0.2, lufs: T.roar[0] - 4, must: true });
      this._one('clap_' + z, { at: now + 1.5, lufs: T.roar[0] - 6, sec: 4.5, tail: 2, must: true });
    }
    if (T.pa && this.plan.career) this.cue('END', 2.6, 1, 5, 0, { ...E, pa: this._paEnd(us), late: 3 });
  }

  /** 끝난 뒤의 방송: 홈 팀이 이긴 날만 기뻐한다 */
  _paEnd(us) { return us > 0 && this.plan.home ? PA_OF.WIN : PA_OF.END; }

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
        break;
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
        if (team(ev.by) === 0 && (ev.type === 'steal' ? ev.how !== 'gk' : ev.result === 'clean' || ev.result === 'ball')) {
          if (this.town) { this.cue('TACK', 0.35, 0.6, 3, 9); } else if (this.main === 0 && (this.cd.tack || 0) < now) { this.cd.tack = now + 9; this._one((this.tackN = !this.tackN) ? 'clap_' + this.plan.size : this._vary('roar_' + this.plan.size, 2), { at: now + 0.12, lufs: this.T.roar[0] - 9, sec: 1.1, tail: 0.7, ...this._shade() }); this.drumTo = Math.max(this.drumTo, now + 3); }
        }
        break;
      case 'knockdown': {
        const t = team(ev.victim);
        this.cue('HIT', 0.45, t === 0 ? 1 : 0.6, 4, 6, { late: 0.45 });
        if (!this.town && t === this.main && (this.cd.jeer || 0) < now) { this.cd.jeer = now + 12; this._one('jeer_' + this.plan.size, { at: now + 0.35, lufs: this.T.roar[0] - 9, sec: 1.7, tail: 0.8 }); }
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
        else if (ev.kind === 'full') this._finish(Math.sign(m.score[0] - m.score[1]));
        break;
      case 'matchEnd': this._finish(ev.winner === 0 ? 1 : ev.winner === 1 ? -1 : 0); break;
      default: break;
    }
  }

  _kick(m) {
    const now = this.ac.currentTime, first = m.period !== this.period;
    this.period = m.period;
    this.cue('KO', 0.4, first ? 1 : 0.45, 3, 0, { late: 1 });
    if (this.town) {
      if (m.period === 2 && first) this.sys._trotSwap && this.sys._trotSwap();
      if (first && this.plan.key === 0 && this.plan.n >= 3) this._bars('bottle_loop', 2, 1.6, -31, true);
    } else {
      if (this.song && !first) this.song.end = Math.min(this.song.end, now + 3.5); else this._stopSong(0.4);
      this.callAt = now + (first ? 3 : 5);
      if (first) this.songAt = now + 20 + this.rng() * 10;
    }
  }

  _half() {
    this.q = [];
    this._stopSong(0.3);
    this.songAt = this.callAt = 1e9;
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
    if (late && !this.late) {
      this.late = true;
      if (this.town) { this.cue('LAST', 0, 1, 3, 4, { late: 2 }); if (this.plan.key === 1) this.cue('LAST', 1.9, 1, 3, 0, { pa: PA_OF.LAST, late: 2 }); this._rush(1.6); } else {
        this.drumTo = 1e9;
        this.callAt = now + 0.5;
        if (this.tight === false || m.score[this.main] > m.score[1 - this.main]) this.songAt = now + 5;
        if (this.plan.career) this.cue('LAST', 0.2, 1, 3, 0, { pa: PA_OF.LAST, late: 2 });
      }
    }
    if (late) this.cue('LAST', 0.1, 1, 2, 5 + this.rng() * 2);
    // 상대가 오래 공을 돌린다: 야유 (프로부터)
    if (!this.town && this.plan.key !== 2 && this.own === 1 - this.main && now - this.ownAt > 3.2 && (this.cd.jeer || 0) < now) { this.cd.jeer = now + 14; this._one('jeer_' + this.plan.size, { lufs: this.T.roar[0] - 13, sec: 2.6, tail: 1.3 }); }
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
    this._trot(now);
    if (this.g0) {
      if (this.barAt < now - 0.5) this.barAt = this._barLine(now + PRE);        // 타이머가 오래 멈췄다: 지난 마디는 건너뛴다
      while (this.barAt - PRE < now + AHEAD) { this._bar(this.barAt); this.barAt += BAR; }
      if (this.song && now > this.song.end + 0.3) this._stopSong(0.15);
    }
    if (now - (this.panAt || -9) > 0.12) {
      this.panAt = now;
      const p = this.plan.speaker ? this._where(this.plan.speaker).pan : 0;
      for (const n of [this.trotPan, this.hornPan]) if (n && n.pan) n.pan.setTargetAtTime(p, now, 0.2);
    }
    // 여덟 초 넘게 새 소리가 없는 일은 없다
    if (!this.m || this.over && now > this.scene) return;
    const since = now - Math.max(this.soundAt, this.lineEnd);
    const alone = this.town && now - this.humanAt > (this.plan.n < 6 ? 8 : 4.6);      // 사람 소리가 오래 비었다: 자연의 소리로 때우지 않는다
    if ((since > this.idleGap || (alone && since > 1.2)) && !this._shut(now)) {
      const play = this.m.phase === 'play';
      this.idleGap = this.town ? (this.late ? 2 + this.rng() : this.plan.n < 6 ? 4.5 + this.rng() * 1.6 : 3.2 + this.rng() * 2) : 3.8 + this.rng() * 2.2;
      if (play && this.who.length && (this.town ? this.rng() < 0.6 : this.rng() < 0.4)) { this.q.push({ sit: 'IDLE', at: now, late: 1.2, rank: 0, who: null, id: null, pa: 0, soft: 1 }); this.soundAt = now - this.idleGap + 0.8; } else this._little(now, alone);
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
    else if (!this.town) { this.callAt = now + 3; this.songAt = now + 24; }
    return true;
  }

  /** 경기 전: 인사 한 마디 (높은 리그는 선수 입장과 함께 목도리의 노래) */
  _opening() {
    if (this.town && this.plan.key === 0) { this._one('mega_click', { lufs: -40, to: this.horn }); this.cue('PRE', 0.75, 1, 3, 0, { late: 2 }); return; }
    if (this.T.pa && this.plan.career) this.cue('PRE', 0.5, 1, 3, 0, { pa: this._pick([1, 2]), late: 2.5 });
    if (this.T.songs && this.T.songs.scarf) this._in(0.5, () => this._sing('scarf', this.ac.currentTime + PRE + 0.05, 14));
  }

  /**
   * 이긴 사람들의 소리는 경기 장면이 닫힌 뒤에도 기록 화면 아래에서 sec 초 더 난다 (끝의 1.6초에 잦아든다). 경기의 상태는 더 읽지 않는다.
   * 스피커의 노래는 여기서 화면의 노래에 자리를 내준다. 다 되었거나 그 화면을 떠나면 AudioSys 가 end 를 부른다
   */
  linger(sec) {
    const now = this.ac.currentTime, g = this.out.gain;
    this.m = null;
    this.tail = now + sec;
    holdParam(g, now);
    g.setValueAtTime(1, this.tail - 1.6);
    g.setTargetAtTime(0, this.tail - 1.6, 0.4);
    if (this.sys.voice) this.sys.voice.off = false;
    if (this.sys.tracks && this.trotIn) this.sys.tracks.side = null;
  }

  end(tc = 0.15) {
    const now = this.ac.currentTime;
    this.live = false;
    this.q = []; this.job = [];
    for (const s of this.vs) this._cut(s, tc);
    this._stopSong(0.15);
    holdParam(this.out.gain, now);
    this.out.gain.setTargetAtTime(0, now, tc);
    if (this.bed) for (const s of this.bed.srcs) { try { s.stop(now + 1); } catch { /* 이미 멈춤 */ } }
    this.bed = null;
    if (this.sys.voice) this.sys.voice.off = false;
    const out = this.out, fade = this.trotDip;
    if (fade) { holdParam(fade, now); fade.setTargetAtTime(0, now, 0.3); }
    setTimeout(() => { try { out.disconnect(); if (this.trotPan) this.trotPan.disconnect(); } catch { /* 이미 떨어짐 */ } }, 2500);
    if (this.sys.tracks && this.trotIn && !this.tail) this.sys.tracks.side = null;
  }

  /** 지금의 모습 (시험 · audiolab) */
  state() { return { key: this.plan.key, n: this.plan.n, live: this.live, who: this.who.slice(), said: this.nSaid, voices: this.vs.length, song: this.song && this.song.id, bed: Math.round(this.d * 100) / 100, late: this.late, trotDb: this.trotNow }; }
}
