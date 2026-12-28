// src/audio/crowd.js — 관중 · 경기장 배경음 (ARCHITECTURE 12.7 · 13.1 · 13.6절). 담당 audio.
//# allFunctionsCalledOnLoad
//
// 관중 바닥: 걸러 낸 잡음 네 겹(웅성임 왼쪽 · 오른쪽, 떠드는 소리, "와아" 모음 띠) — 긴장(0…1)과 함성(swell)으로 크기가 움직인다.
// 긴장은 상태에서(tensionOf): 공이 골문에 가까울수록, 슛이 날아가는 동안, 필살기 동안 오른다.
// 경기장 맛(FLAVOR, pitch.id 로): 잔디 = 박수 응원과 나팔, 흙마당 = 마을 북, 궁궐 = 장구 · 북 장단과 징, 모래사장 = 갈매기,
//   달 = 드문드문한 무전 삐소리(관중 없음), 빙판 = 얼음 갈라지는 소리, 화산 = 용암 거품(관중 없음), 사막 = 돌풍(관중 없음).
// pitch.look.crowd 가 거짓이면 관중 소리를 내지 않고 배경음만 (12.7절).
// 배경음: audio/amb/<pitch.ambience>.mp3 가 에셋 목록에 있으면 그 파일을 순환해 틀고, 없으면 AMBIENCE 의 합성 바닥.

import { BALANCE } from '../data/index.js';
import { noise, tone, bell, crackle, noiseBuffer } from './synth.js';
import { holdParam } from './mixer.js';

/** 배경음 합성 바닥: 겹마다 [거름 종류, 주파수, Q, 크기, 느린 물결 Hz, 물결 깊이] + 붙박이 낮은 울림(drone) */
export const AMBIENCE = Object.freeze({
  stadium: { layers: [['lowpass', 420, 0.6, 0.05, 0.07, 0.25]] },
  village: { layers: [['lowpass', 700, 0.7, 0.035, 0.11, 0.3], ['highpass', 5200, 0.7, 0.006, 0.2, 0.6]] },
  waves: { layers: [['lowpass', 520, 0.8, 0.09, 0.12, 0.85], ['highpass', 2600, 0.7, 0.018, 0.12, 0.9]] },
  space: { layers: [['lowpass', 110, 1.2, 0.07, 0.05, 0.4]], drone: [55, 82.7, 0.05] },
  wind_cold: { layers: [['bandpass', 900, 2.2, 0.08, 0.17, 0.7], ['bandpass', 2400, 6, 0.02, 0.09, 0.8]] },
  lava: { layers: [['lowpass', 190, 1.0, 0.09, 0.3, 0.35]], drone: [41, 61.5, 0.04] },
  court: { layers: [['lowpass', 900, 0.6, 0.025, 0.09, 0.2]] },
  desert_wind: { layers: [['bandpass', 620, 1.6, 0.07, 0.14, 0.7]] },
});
const AMBIENCE_DEFAULT = { layers: [['lowpass', 500, 0.7, 0.04, 0.1, 0.3]] };

/**
 * 경기장 맛. crowd = 관중의 크기 배율(0 이면 관중 없음 — look.crowd 가 이긴다), beat = 장단 이름, every = 드문 소리 [최소, 최대] 초
 */
export const FLAVOR = Object.freeze({
  grass: { crowd: 1, chant: true, horn: true, beat: null, sparse: null },
  dirt: { crowd: 0.7, chant: false, horn: false, beat: 'village', sparse: null },
  beach: { crowd: 0.8, chant: true, horn: false, beat: null, sparse: { kind: 'gull', every: [6, 13] } },
  moon: { crowd: 0, chant: false, horn: false, beat: null, sparse: { kind: 'beep', every: [3.5, 8] }, alt: { hope: ['crowd_radio', 0.3, 1.3], small: ['crowd_radio', 0.6, 0.9], big: ['crowd_radio', 1, 1] } },
  ice: { crowd: 0.8, chant: true, horn: false, beat: null, sparse: { kind: 'creak', every: [8, 16] } },
  volcano: { crowd: 0, chant: false, horn: false, beat: null, sparse: { kind: 'bubble', every: [1.5, 4] }, alt: { hope: ['crowd_drums', 0.35, 1.2], small: ['crowd_drums', 0.7, 1], big: ['crowd_rumble', 1, 1, 'crowd_drums'] } },
  palace: { crowd: 0.9, chant: false, horn: false, beat: 'palace', sparse: null },
  desert: { crowd: 0, chant: false, horn: false, beat: null, sparse: { kind: 'gust', every: [5, 10] }, alt: { hope: ['crowd_drums', 0.35, 1.15], small: ['crowd_shout', 0.7, 1], big: ['crowd_drums', 1, 1, 'crowd_shout'] } },
});
const FLAVOR_DEFAULT = { crowd: 0.8, chant: false, horn: false, beat: null, sparse: null };
/** 관중이 없는 경기장에서 반응 종류 → alt 의 칸 (FEEL_SPEC F-10: 달 = 무전 환호 + 세 음 삐, 화산 = 먼 분화 + 북, 사막 = 북 + 먼 외침) */
/** 살아 있는 공의 솟음은 기회의 소리보다 4 dB 작다 (POLISH_SPEC 4.1) · 따라붙는 팀의 응원: 바닥이 2 dB 올라가고 박수와 솟음이 이 간격(초)으로 번갈아 난다 (4.3) */
const ALIVE = Math.pow(10, -4 / 20), RALLY = Object.freeze({ up: 1.26, sec: 5, more: 1.5 });

const ALT_OF = {
  hope: 'hope', goal: 'big', final: 'big', awayGoal: 'small', ownGoal: 'small', catch: 'small', parry: 'small', superSave: 'big',
  save: 'small', block: 'small', post: 'small', nearMiss: 'small', miss: 'small', line: 'small', alive: 'hope',
};

/** 장단: 16칸(한 칸 = 8분 음표) — B 북, K 궁, T 덕 */
const BEATS = {
  village: { bpm: 100, steps: 'B...B.T.B...B.TT' },
  palace: { bpm: 96, steps: 'B.KTK.T.B.KTKTT.' },
};

export function flavorOf(pitch) {
  const f = (pitch && FLAVOR[pitch.id]) || FLAVOR_DEFAULT;
  const crowdOn = !!(pitch && pitch.look && pitch.look.crowd);
  return { ...f, crowd: crowdOn ? (f.crowd || FLAVOR_DEFAULT.crowd) : 0 };
}

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

/** 관중의 긴장 0…1: 공이 골문에 가까울수록, 슛이 날아가는 동안, 필살기 동안 (상태를 읽기만 한다) */
export function tensionOf(m) {
  if (!m || !m.ball) return 0;
  if (m.phase !== 'play') return m.phase === 'goal' ? 1 : 0.1;
  const b = m.ball;
  const L = BALANCE.field.halfLength;
  const near = clamp(1 - (L - Math.abs(b.x)) / 12, 0, 1);
  const flying = b.shot || b.sp ? 0.6 : 0;
  const special = m.cine || b.mode === 'special' || m.clash ? 1 : 0;
  const golden = m.period === 3 ? 0.25 : 0;
  return Math.max(near * 0.8, flying, special, golden);
}

/**
 * opts = { ac, out, play(name, opts) → 효과음 (관중 반응 소리는 13.6절의 crowd_* 조리법), file(path) → Promise<AudioBuffer|null> | null }
 */
export class Crowd {
  constructor(opts) {
    this.ac = opts.ac;
    this.out = opts.out;
    const play = opts.play || (() => null);
    this.level = 1;          // 도전 모드 구장의 함성 크기 0…1 (data/career/venues.js crowdLoudness). 영웅 경기는 1
    this.few = 0;            // 웅성거림을 깔기에는 적은 사람 수
    this.play = (name, o) => play(name, this.level === 1 ? o : { ...o, gain: ((o && o.gain) ?? 1) * this.level });
    this.file = opts.file || (() => null);
    this.flavor = { ...FLAVOR_DEFAULT, crowd: 0 };
    this.pitchId = null;
    this.tension = 0;
    this._swell = { amount: 0, until: 0 };
    this._bed = null;        // { nodes, base, roar }
    this._amb = null;        // { id, nodes }
    this._beatAt = 0;
    this._beatN = 0;
    this._sparseAt = 0;
    this._lastReact = -10;
    this._lastSet = 0;
    this.late = false;       // 막판 (F-19): 2 Hz 박수
    this.stands = null;      // 녹음된 응원석 (AudioSys 가 건다)
    this._lateAt = 0;
    this.rally = false;      // 따라붙는 팀 (4.3): 응원이 한 단계 크다
    this._rallyAt = 0; this._rallyN = 0;
  }

  /** 막판의 박자 박수를 켜고 끈다 */
  setLate(on) { this.late = !!on; }

  /** 따라붙는 팀의 응원을 켜고 끈다. side = 그 팀 */
  setRally(on, side = -1) {
    if (this.stands) this.stands.setRally(on, side);
    if (on === this.rally) return;
    this.rally = !!on;
    this._rallyAt = this.ac.currentTime + 0.6; this._rallyN = 0;
  }

  get crowdOn() { return this.flavor.crowd > 0; }

  /** 녹음된 응원석(stands.js)이 관중을 맡았다: 여기의 합성 관중은 쉰다 — 둘이 함께 나는 일은 없다 */
  get hushed() { return !!(this.stands && this.stands.live); }

  /** 경기장을 정한다 (begin). null 이면 모두 끈다 */
  setPitch(pitch, sound = null) {
    this.pitchId = pitch ? pitch.id : null;
    this.flavor = pitch ? flavorOf(pitch) : { ...FLAVOR_DEFAULT, crowd: 0 };
    const at = pitch && sound ? sound : null;     // 도전 모드의 구장 { n, loud, bed, beat }
    this.level = at ? at.loud : 1;
    this.few = at && at.n < at.bed ? at.n : 0;
    this.hands = at && at.hands;
    if (at) { this.flavor.crowd *= at.loud; if (!at.beat) this.flavor.beat = null; }
    this.ambience(pitch ? pitch.ambience : null);
    if (at && this._bed) this._setBed(false);     // 바닥의 처음 크기는 지을 때 정해진다
    this._setBed(this.crowdOn && !this.few && !this.hushed);
    const now = this.ac.currentTime;
    this._beatAt = now + 0.5;
    this._beatN = 0;
    this._sparseAt = now + 2;
  }

  stop() {
    this.ambience(null);
    this._setBed(false);
    this.pitchId = null;
    this.flavor = { ...FLAVOR_DEFAULT, crowd: 0 };
  }

  // ── 배경음 ──

  ambience(id) {
    if (this._amb && this._amb.id === id) return;
    this._stopNodes(this._amb, 0.6);
    this._amb = null;
    if (!id) return;
    const amb = { id, nodes: [] };
    this._amb = amb;
    const pending = this.file('audio/amb/' + id + '.mp3');
    if (pending) {
      pending.then((buf) => {
        if (this._amb !== amb || !this.ac) return;
        if (!buf) { amb.nodes.push(...this._ambSynth(id)); return; }
        const src = this.ac.createBufferSource();
        src.buffer = buf;
        src.loop = true;
        const g = this.ac.createGain();
        g.gain.value = 0.0001;
        g.gain.setTargetAtTime(0.6, this.ac.currentTime, 0.4);
        src.connect(g).connect(this.out);
        src.start();
        amb.nodes.push(src, g);
      }, () => {});
      return;
    }
    amb.nodes.push(...this._ambSynth(id));
  }

  _ambSynth(id) {
    const spec = AMBIENCE[id] || AMBIENCE_DEFAULT;
    const nodes = [];
    spec.layers.forEach((l, i) => nodes.push(...this._noiseLayer(l[0], l[1], l[2], l[3], l[4], l[5], 0.85 + i * 0.11)));
    if (spec.drone) {
      const ac = this.ac;
      const g = ac.createGain();
      g.gain.value = 0.0001;
      g.gain.setTargetAtTime(spec.drone[2], ac.currentTime, 0.8);
      g.connect(this.out);
      nodes.push(g);
      for (const f of spec.drone.slice(0, 2)) {
        const o = ac.createOscillator();
        o.frequency.value = f;
        o.connect(g);
        o.start();
        nodes.push(o);
      }
    }
    return nodes;
  }

  // ── 관중 바닥 ──

  _setBed(on) {
    if (on && !this._bed) {
      const s = this.flavor.crowd;
      const L = this._noiseLayer('lowpass', 480, 0.7, 0.05 * s, 0.13, 0.3, 0.93, -0.6);
      const R = this._noiseLayer('lowpass', 520, 0.7, 0.05 * s, 0.17, 0.3, 1.07, 0.6);
      const chat = this._noiseLayer('bandpass', 1100, 0.8, 0.03 * s, 0.4, 0.5, 1.21);
      const roar = this._noiseLayer('bandpass', 560, 1.6, 0.0001, 0.21, 0.15, 0.97);
      const vowel = this._noiseLayer('bandpass', 1180, 2.4, 0.0001, 0.27, 0.15, 1.13);
      this._bed = { nodes: [...L, ...R, ...chat, ...roar, ...vowel], base: [L[2], R[2], chat[2]], roar: [roar[2], vowel[2]] };
    } else if (!on && this._bed) {
      this._stopNodes(this._bed, 0.8);
      this._bed = null;
    }
  }

  /** 걸러 낸 잡음 한 겹 → [src, lfo, gain, filter, wob, depth, (pan)] (gain 은 nodes[2]) */
  _noiseLayer(type, f, q, level, lfoHz, depthAmt, rate = 1, pan = 0) {
    const ac = this.ac;
    const src = ac.createBufferSource();
    src.buffer = noiseBuffer(ac);
    src.loop = true;
    src.playbackRate.value = rate;
    const fl = ac.createBiquadFilter();
    fl.type = type;
    fl.frequency.value = f;
    fl.Q.value = q;
    const g = ac.createGain();
    g.gain.value = 0.0001;
    g.gain.setTargetAtTime(Math.max(0.0001, level), ac.currentTime, 0.6);
    const wob = ac.createGain();
    wob.gain.value = 1 - depthAmt * 0.5;
    const lfo = ac.createOscillator();
    lfo.frequency.value = lfoHz;
    const depth = ac.createGain();
    depth.gain.value = depthAmt * 0.5;
    lfo.connect(depth).connect(wob.gain);
    src.connect(fl).connect(wob).connect(g);
    const nodes = [src, lfo, g, fl, wob, depth];
    if (pan && ac.createStereoPanner) {
      const p = ac.createStereoPanner();
      p.pan.value = pan;
      g.connect(p).connect(this.out);
      nodes.push(p);
    } else {
      g.connect(this.out);
    }
    src.start(ac.currentTime, (rate * 0.37) % 1.4);
    lfo.start();
    return nodes;
  }

  _stopNodes(holder, fade = 0.4) {
    if (!holder || !this.ac) return;
    const now = this.ac.currentTime;
    for (const n of holder.nodes || []) {
      if (n.gain && typeof n.gain.setTargetAtTime === 'function' && !n.frequency) {
        try { holdParam(n.gain, now); n.gain.setTargetAtTime(0.0001, now, fade / 3); } catch { /* 지나감 */ }
      } else if (typeof n.stop === 'function') {
        try { n.stop(now + fade + 0.1); } catch { /* 이미 멈춤 */ }
      }
    }
  }

  // ── 반응 ──

  /** 함성: amount 0…1 를 seconds 동안 (겹치면 큰 쪽 · 긴 쪽) */
  swell(amount, seconds) {
    if (this.hushed) { this.stands.swell(amount, seconds); return; }
    const now = this.ac.currentTime;
    const s = this._swell;
    if (s.until > now) { s.amount = Math.max(s.amount, amount); s.until = Math.max(s.until, now + seconds); }
    else { s.amount = amount; s.until = now + seconds; }
    this._lastSet = 0;
    this.update(true);
  }

  /**
   * 경기의 순간에 반응한다. kind = 'goal' | 'awayGoal' | 'ownGoal' | 'chance' | 'miss' | 'save' | 'post' | 'heavy' | 'special' | 'ultimate' | 'clash' | 'kickoff' | 'final'
   *   + 두 단계 반응 (F-10): 'hope' 기대 "오…" (level 0…1) | 'charge' | 'edge' | 'catch' | 'parry' | 'superSave' | 'block' | 'nearMiss' | 'settle' | 'chip' | 'loose'
   * → 낸 반응 소리 이름 | null. 관중 없는 경기장에서는 그 경기장의 대신 소리(alt)를 낸다.
   * 같은 종류끼리의 간격은 reactions.js 가 지킨다 — 여기서는 'heavy'(타격의 "우")만 스스로 거른다.
   */
  react(kind, level = 1, side = -1) {
    if (this.hushed) { this.stands.react(kind, level, side); return 'stands'; }
    if (!this.crowdOn) return this._alt(kind, level);
    const now = this.ac.currentTime;
    if (this.few && this.hands) this.hands(this.ac, this.out, now, kind, this.few);
    const f = this.flavor;
    switch (kind) {
      case 'goal':
        this.swell(1, 4);
        this.play('crowd_cheer', { delay: 0.05 });
        if (f.horn) this.play('goal_horn', { delay: 0.3, gain: 0.7 });
        if (f.beat === 'palace' || f.beat === 'village') this._gong(now + 0.2, 0.9);
        return 'crowd_cheer';
      case 'awayGoal':
        this.swell(0.45, 1.5);
        this.play('crowd_gasp', { delay: 0.05 });
        return 'crowd_gasp';
      case 'ownGoal':
        this.swell(0.5, 2);
        this.play('crowd_gasp', { delay: 0.02, gain: 0.7 });
        this.play('crowd_boo', { delay: 0.35 });
        return 'crowd_boo';
      case 'hope':       // 1단계: 부푸는 "오…"
        this.swell(0.3 + 0.3 * level, 1.2);
        this.play('crowd_swell', { delay: 0.02, gain: 0.45 + 0.55 * level });
        return 'crowd_swell';
      case 'edge':       // 골라인 직전: 숨을 죽이며 함성 바닥이 부푼다 (한 번 더 "오" 를 얹지 않는다)
        this.swell(0.75, 0.8);
        return null;
      case 'charge':     // 상대 진영에서 슛을 모은다: 웅성임이 부푼다
        this.swell(0.55, 0.9);
        return null;
      case 'post':       // "헉" → "아~"
        this.swell(0.45, 1.0);
        this.play('crowd_gasp', { delay: 0.04 });
        this.play('crowd_aah', { delay: 0.32, gain: 0.8 });
        return 'crowd_gasp';
      case 'nearMiss':   // 탄식 "아아~" 1.2초
        this.swell(0.45, 1.2);
        this.play('crowd_aah', { delay: 0.06 });
        return 'crowd_aah';
      case 'miss':       // 멀리 빗나감: 짧은 "어~"
        this.swell(0.25, 0.6);
        this.play('crowd_uh', { delay: 0.06 });
        return 'crowd_uh';
      case 'save':
      case 'catch':      // "오" → 박수 1.2초
        this.swell(0.5, 1.4);
        this.play('crowd_oh', { delay: 0.05 });
        this.play('crowd_applause', { delay: 0.3 });
        return 'crowd_applause';
      case 'parry':      // "와!" → 박수
        this.swell(0.6, 1.4);
        this.play('crowd_wow', { delay: 0.04 });
        this.play('crowd_applause', { delay: 0.32, gain: 0.9 });
        return 'crowd_applause';
      case 'superSave':
        this.swell(0.85, 1.8);
        this.play('crowd_wow', { delay: 0.03, gain: 1.2 });
        this.play('crowd_applause', { delay: 0.3, gain: 1.1 });
        return 'crowd_applause';
      case 'steal':      // 수비 필살기로 뺏음: "와!" (박수 없이 짧게 — 경기는 이어진다)
        this.swell(0.7, 1.2);
        this.play('crowd_wow', { delay: 0.03, gain: 1.1 });
        return 'crowd_wow';
      case 'block':      // 몸으로 막음: "오!"
        this.swell(0.4, 0.8);
        this.play('crowd_oh', { delay: 0.04 });
        return 'crowd_oh';
      case 'line':       // 골라인에서 걷어냈다: 12틱 뒤 "어~" 와 박수
        this.swell(0.7, 1.6);
        this.play('crowd_uh', { delay: 0.2 });
        this.play('crowd_applause', { delay: 0.34, gain: 1.05 });
        return 'crowd_applause';
      case 'alive':      // 튀어나온 공이 살아 있다: 작은 "오…"
        this.swell(0.3, 0.9);
        this.play('crowd_swell', { delay: 0.05, gain: (0.45 + 0.55 * level) * ALIVE });
        return 'crowd_swell';
      case 'last':       // 마지막 공격: 북
        this.swell(0.6, 3);
        this.play('crowd_drums', { delay: 0.35 });
        return 'crowd_drums';
      case 'settle':     // 아무 일도 없었다: 웅성임으로 가라앉는다
        this.play('crowd_murmur', { delay: 0.02, gain: 0.6 * level + 0.3 });
        return 'crowd_murmur';
      case 'chip':
      case 'loose':
        this.play('crowd_murmur', { delay: 0.05, gain: kind === 'chip' ? 0.7 : 0.4 });
        return 'crowd_murmur';
      case 'heavy':
        if (now - this._lastReact < 1.2) return null;
        this._lastReact = now;
        this.play('crowd_ooh', { delay: 0.08, gain: 0.8 });
        return 'crowd_ooh';
      case 'chance':
        this.swell(0.55, 1.3);
        return null;
      case 'special':
        this.swell(0.7, 1.6);
        return null;
      case 'ultimate':
      case 'clash':
        this.swell(0.95, 2.2);
        if (f.beat === 'palace') this._gong(now + 0.05, 0.6);
        return null;
      case 'kickoff':
        this.swell(0.4, 1.2);
        return null;
      case 'final':
        this.swell(0.9, 3.5);
        this.play('crowd_cheer', { delay: 0.2, gain: 0.8 });
        return 'crowd_cheer';
      default:
        return null;
    }
  }

  /** 관중이 없는 경기장의 대신 소리 → 낸 소리 이름 | null */
  _alt(kind, level) {
    if (kind === 'last') { this.play('crowd_drums', { delay: 0.35 }); return 'crowd_drums'; }
    const alt = this.flavor.alt;
    const slot = alt && ALT_OF[kind];
    const a = slot ? alt[slot] : null;
    if (!a) return null;
    this.play(a[0], { delay: 0.05, gain: a[1] * (slot === 'hope' ? (0.5 + 0.5 * level) * (kind === 'alive' ? ALIVE : 1) : 1), pitch: a[2] });
    if (a[3]) this.play(a[3], { delay: 0.3, gain: 0.8 });
    return a[0];
  }

  setTension(x) { this.tension = Number.isFinite(x) ? clamp(x, 0, 1) : 0; }

  /** 바닥의 크기를 긴장 · 함성에 맞춘다 (프레임 · 펌프마다, 0.1초에 한 번) */
  update(force) {
    if (!this._bed) return;
    const now = this.ac.currentTime;
    if (!force && now - this._lastSet < 0.1) return;
    this._lastSet = now;
    const s = this.flavor.crowd;
    const sw = this._swell.until > now ? this._swell.amount : 0;
    const base = (0.045 + 0.05 * this.tension + 0.04 * sw) * s * (this.rally ? RALLY.up : 1);
    const roar = Math.max(0.0001, (0.08 * Math.max(0, this.tension - 0.35) + 0.16 * sw) * s);
    const tc = sw > 0 ? 0.12 : 0.5;
    for (const g of this._bed.base) g.gain.setTargetAtTime(base * (g === this._bed.base[2] ? 0.6 : 1), now, tc);
    this._bed.roar[0].gain.setTargetAtTime(roar, now, tc);
    this._bed.roar[1].gain.setTargetAtTime(roar * 0.6, now, tc);
  }

  /** 장단 · 드문 소리를 LOOKAHEAD 초 앞까지 예약한다 (AudioSys 의 타이머가 부른다) */
  pump(lookahead = 0.3) {
    if (!this.pitchId) return;
    const now = this.ac.currentTime;
    if (this.hushed && this._bed) this._setBed(false);
    this.update(false);
    const f = this.flavor;
    // 장단 (궁궐 · 흙마당): 긴장이 오르면 커진다
    const beat = f.beat && BEATS[f.beat];
    if (beat && this.crowdOn && !this.hushed) {
      if (this._beatAt < now - 0.2) this._beatAt = now + 0.05;
      const step = 60 / beat.bpm / 2;
      while (this._beatAt < now + lookahead) {
        const ch = beat.steps[this._beatN % beat.steps.length];
        const v = 0.35 + 0.65 * this.tension;
        if (ch === 'B') this._drum('buk', this._beatAt, v);
        else if (ch === 'K') this._drum('kung', this._beatAt, v * 0.8);
        else if (ch === 'T') this._drum('tak', this._beatAt, v * 0.7);
        this._beatAt += step;
        this._beatN++;
      }
    }
    // 박수 응원 (잔디 · 모래사장 · 빙판): 긴장이 높을 때 3 · 3 · 2 의 박수
    if (f.chant && this.crowdOn && !this.hushed && this.tension > 0.55) {
      if (this._beatAt < now - 0.2) this._beatAt = now + 0.05;
      const step = 60 / 118 / 2;
      const pat = 'x..x..x.';
      while (this._beatAt < now + lookahead) {
        if (pat[this._beatN % pat.length] === 'x') this._clap(this._beatAt, 0.5 + 0.5 * this.tension);
        this._beatAt += step;
        this._beatN++;
      }
    }
    // 막판 (F-19): 2 Hz 박자 박수
    if (this.late && this.crowdOn && !this.hushed) {
      if (this._lateAt < now - 0.2) this._lateAt = now + 0.05;
      const gap = 1 / Math.max(0.5, BALANCE.feel.musicFx.late.clapHz);
      while (this._lateAt < now + lookahead) { this._clap(this._lateAt, 0.9); this._lateAt += gap; }
    }
    // 따라붙는 팀: 박수와 솟음을 번갈아. 관중이 없는 경기장은 그 경기장의 대신 소리로
    if (this.rally && !this.hushed && now >= this._rallyAt) {
      this._rallyAt = now + RALLY.sec + Math.random() * RALLY.more;
      if (!this.crowdOn) this._alt('hope', 0.4);
      else if (this._rallyN++ & 1) this.play('crowd_swell', { gain: 0.7 });
      else this.play('crowd_applause', { gain: 0.7 });
    }
    // 드문 소리
    if (f.sparse && now >= this._sparseAt) {
      const [a, b] = f.sparse.every;
      this._sparseAt = now + a + Math.random() * (b - a);
      this._sparse(f.sparse.kind, now + 0.05);
    }
  }

  // ── 맛 소리 (합성) ──

  _drum(kind, t, v) {
    const ac = this.ac;
    const o = this.out;
    if (kind === 'buk') {
      tone(ac, o, t, { f0: 98, f1: 62, glide: 0.2, decay: 0.4, gain: 0.3 * v });
      noise(ac, o, t, { filter: 'lowpass', f0: 650, attack: 0.001, decay: 0.05, gain: 0.1 * v });
    } else if (kind === 'kung') {
      tone(ac, o, t, { type: 'triangle', f0: 150, f1: 98, glide: 0.1, decay: 0.18, gain: 0.18 * v });
    } else {
      noise(ac, o, t, { filter: 'bandpass', f0: 2600, q: 2, attack: 0.001, decay: 0.04, gain: 0.14 * v, offset: 0.2 });
    }
  }

  _gong(t, v) { bell(this.ac, this.out, t, { freqs: [174, 261, 409, 577], decay: 2.6, gain: 0.22 * v }); }

  _clap(t, v) {
    if (this.level !== 1) v *= Math.min(1, this.level * 1.6);
    for (let i = 0; i < 4; i++) {
      noise(this.ac, this.out, t + i * 0.009 + Math.random() * 0.012, { filter: 'bandpass', f0: 1200 + i * 250, q: 0.9, attack: 0.002, decay: 0.07, gain: 0.05 * v, offset: Math.random() });
    }
  }

  _sparse(kind, t) {
    const ac = this.ac;
    const o = this.out;
    switch (kind) {
      case 'beep': {   // 달 기지의 무전: 높은 사인 두 번 + 지직
        const f = 1300 + Math.random() * 900;
        tone(ac, o, t, { f0: f, attack: 0.005, hold: 0.06, decay: 0.05, gain: 0.05 });
        tone(ac, o, t + 0.16, { f0: f * 1.5, attack: 0.005, hold: 0.05, decay: 0.08, gain: 0.04 });
        noise(ac, o, t + 0.3, { filter: 'bandpass', f0: 2400, q: 3, attack: 0.01, decay: 0.25, gain: 0.025, trem: [23, 0.7] });
        break;
      }
      case 'gull':
        for (let i = 0; i < 2; i++) tone(ac, o, t + i * 0.28, { type: 'triangle', f0: 1900, f1: 1250, attack: 0.02, decay: 0.22, gain: 0.04, vib: [18, 40] });
        break;
      case 'creak':
        tone(ac, o, t, { type: 'sawtooth', f0: 95, f1: 62, attack: 0.05, hold: 0.3, decay: 0.4, gain: 0.05, filter: { type: 'lowpass', f: 900 }, vib: [11, 6] });
        break;
      case 'bubble':
        crackle(ac, o, t, { count: 5, spread: 0.4, gain: 0.06, f: 900, seed: (Math.random() * 1e6) | 0 });
        tone(ac, o, t, { f0: 70, f1: 45, decay: 0.5, gain: 0.08 });
        break;
      case 'gust':
        noise(ac, o, t, { filter: 'bandpass', f0: 400, f1: 1300, q: 1.8, attack: 0.9, hold: 0.4, decay: 1.4, gain: 0.06 });
        break;
      default: break;
    }
  }

  /** 지금의 모습 (시험 · audiolab) */
  state() {
    const now = this.ac.currentTime;
    return { pitch: this.pitchId, crowd: this.crowdOn, ambience: this._amb ? this._amb.id : null, tension: this.tension, swell: this._swell.until > now ? this._swell.amount : 0 };
  }

  dispose() { this.stop(); }
}
