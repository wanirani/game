// src/audio/calls.js — 도전 모드의 선수들이 서로 부르는 소리와 몸싸움의 소리 (ARCHITECTURE 13.7절). 담당 audio.
//# allFunctionsCalledOnLoad
//
// "여기!" · "패스!" · "뒤에!" · "앞으로!" · 골키퍼의 "내 공!", 넘어질 때의 신음, 어깨가 부딪는 소리. 영웅은 제 목소리가 있으므로 도전 모드에서만 쓴다.
// 우리 팀(0)만 말한다 — 상대의 말은 헷갈리기만 한다. 신음과 기합은 두 팀 모두. 목소리는 자리마다 정해져 한 선수는 한 경기 내내 같은 목소리다.
// 응원석과 같은 규칙을 지킨다: 강한 타격 바로 뒤와 이웃이 말하는 동안에는 부르지 않는다. 낱말은 6초에 한 번, 같은 녹음은 30초에 한 번까지다.
// 상태를 읽기만 하고 난수는 제 것이다. 녹음(audio/stands/call_*)이 아직 없으면 아무것도 내지 않는다.

import { BALANCE } from '../data/index.js';
import { clamp, dbToGain, busGain } from './mixer.js';

const BUS = 20 * Math.log10(busGain('voice', BALANCE.modes.options.volume.voice));
const LOUD = { breath: -24.5, heave: -19.4, oof: -18.3 };       // 파일의 크기 (LUFS). 나머지는 −16.4
const CAST = [1, 2, 3];                                           // 남자 목소리 셋. call_p4_* 는 여자 목소리 (여자 선수의 _who 가 p4 다)
const WORD_GAP = 6, SAME_FILE = 30;                               // 초 — 낱말이 있는 부름 사이 · 같은 녹음이 다시 나오기까지
const URGENT = new Set(['back', 'mine', 'stop', 'done']);         // 경기에 도움이 되는 부름은 앞의 부름과 조금 가까워도 된다
const WORD_MIN = 3;

export class Calls {
  constructor(sys, seed = 0) {
    this.sys = sys;
    this.ac = sys.ac;
    this.cd = Object.create(null);
    this.r = (seed | 0) + 7;
    this.own = -1; this.ownAt = 0; this.pass = 0; this.lookAt = 0; this.runAt = 0;
    this.busy = 0; this.wordAt = -99; this.hitUntil = 0;
    this.used = Object.create(null);           // 녹음 → 마지막으로 난 때
    this.wait = [];                            // 조금 뒤에 할 부름 { at, late, fn }
    this.turns = {};                           // 목소리 → 이 경기에 부른 횟수
    this.cast = null;                          // 선수 → 목소리 (우리 필드 선수의 차례대로 돌아간다)
  }

  rng() { this.r = (Math.imul(this.r, 1103515245) + 12345) & 0x7fffffff; return this.r / 0x7fffffff; }

  /** 강한 타격이 떨어졌다: sec 초 동안 아무도 부르지 않는다 (몸의 소리는 그대로) */
  hit(sec) { this.hitUntil = Math.max(this.hitUntil, this.ac.currentTime + sec); }

  /** sec 초 뒤에 부른다. 그때 부를 수 없으면 조금 기다리다 버린다 */
  later(sec, fn, late = 0.4) { const at = this.ac.currentTime + sec; this.wait = this.wait.filter((w) => w.at > at - 3); this.wait.push({ at, late, fn }); }

  /** 선수의 목소리: 우리 필드 선수 넷에게 셋을 차례로 (여자 선수는 p4) */
  _voiceOf(p) {
    const S = this.sys;
    if (S._womanOf && S._womanOf(p)) return 4;
    if (!this.cast) this.cast = Object.create(null);
    if (this.cast[p.id] === undefined) this.cast[p.id] = CAST[(this.r + Object.keys(this.cast).length) % CAST.length];
    return this.cast[p.id];
  }

  _name(p, what) { return p.role === 'GK' && what !== 'oof' ? 'call_gk_' + what : `call_p${this._voiceOf(p)}_${what}`; }

  /** 이 선수가 지금 이 낱말을 불러도 되는가 */
  _may(p, what) {
    const now = this.ac.currentTime, S = this.sys, st = S.stands;
    if (this.busy > now || this.hitUntil > now || S._lineUntil > now || (this.m && this.m.cine)) return false;
    if (now - this.wordAt < (URGENT.has(what) ? WORD_MIN : WORD_GAP)) return false;
    if (st && st.live && (now < st.lineEnd || now - st.lineAt < 1)) return false;                    // 이웃이 말하고 있다
    const last = this.used[this._name(p, what)];
    return last === undefined || now - last >= SAME_FILE;
  }

  /** 선수 p 가 what 을 외친다 (lufs = 버스에서 잰 크기). key 가 같은 부름은 gap 초 안에 다시 나지 않는다 → 냈는가 */
  say(p, what, lufs, key, gap, delay = 0) {
    const now = this.ac.currentTime, S = this.sys;
    if (!p || (this.cd[key] || 0) > now || S.muted) return false;
    const word = what !== 'breath' && what !== 'heave' && what !== 'oof';
    if (word && !this._may(p, what)) return false;
    const name = this._name(p, what);
    const buf = S._file('stands/' + name);
    if (!buf) return false;
    this.cd[key] = now + gap;
    this.used[name] = now;
    const ac = this.ac, src = ac.createBufferSource(), g = ac.createGain(), cam = S.ctx.camera && S.ctx.camera.target;
    src.buffer = buf;
    src.playbackRate.value = (p.team === 0 ? 1 : 0.95) * (0.98 + 0.04 * this.rng());
    g.gain.value = dbToGain(lufs + 1.5 - (LOUD[what] || -16.4) - BUS);
    const dx = p.x - (cam && Number.isFinite(cam.x) ? cam.x : 0);
    src.connect(g);
    if (ac.createStereoPanner) { const pan = ac.createStereoPanner(); pan.pan.value = clamp(dx / 16, -1, 1) * 0.8; g.connect(pan).connect(S.mix.input.voice); } else g.connect(S.mix.input.voice);
    src.start(now + delay);
    if (word) { this.wordAt = now + delay; this.busy = now + delay + buf.duration + 0.25; if (S.stands) S.stands.hold(delay + Math.max(1, buf.duration + 0.35)); this.lastV = this._voiceOf(p); if (p.role !== 'GK') this.turns[this.lastV] = (this.turns[this.lastV] || 0) + 1; }
    if (this.onCall) this.onCall(name, now + delay);
    return true;
  }

  onEvent(ev, m) {
    if (!m || !m.players) return;
    const P = (id) => (Number.isInteger(id) && id >= 0 ? m.players[id] : null), S = this.sys, now = this.ac.currentTime;
    switch (ev.type) {
      case 'possession': {
        if (ev.team !== this.own) { this.ownAt = now; this.pass = 0; }
        const won = ev.team === 0 && this.own === 1;
        this.own = ev.team;
        if (won && m.phase === 'play') { const q = this._mate(m, P(ev.player), 0); if (q) this.later(0.55, () => this.own === 0 && this._open(this.m) && this.say(q, 'fwd', -29, 'fwd', 14)); }
        break;
      }
      case 'passDone': if (P(ev.by) && P(ev.by).team === 0 && ++this.pass % 3 === 0) { const q = P(ev.by); this.later(0.4, () => this.say(q, 'nice', -29, 'nice', 14)); } break;
      case 'tackle': {
        const by = P(ev.by);
        if (by && by.team === 0 && (ev.result === 'clean' || ev.result === 'ball')) { const q = this._mate(m, by, 1); if (q) this.later(0.6, () => this.say(q, 'nice', -29, 'nice', 14)); }
        break;
      }
      case 'goal': if (!ev.own && ev.team === 0) { const q = P(ev.scorer); this.later(0.45, () => this.say(q, 'done', -24, 'done', 5)); } break;
      case 'swing': if (ev.kind === 'roundhouse' || ev.kind === 'barge') this.say(P(ev.by), 'heave', -26, 'heave', 3); break;
      case 'gkDive': { const k = P(ev.gk); if (k) this.say(k, 'heave', -25, 'gkh', 4); break; }
      case 'catch': { const k = P(ev.gk); if (k && k.team === 0) { this.later(0.35, () => this.say(k, 'got', -27, 'got', 12) || this.say(k, 'up', -28, 'up', 12), 0.8); } break; }
      case 'jostle': {
        const a = P(ev.a), b = P(ev.b), near = (p) => p && (p.ctrl >= 0 || (m.ball && m.ball.owner === p.id));
        if ((near(a) || near(b)) && (this.cd.sh || 0) < now) {
          this.cd.sh = now + 0.5;
          S.play('shoulder', { x: ev.x, z: ev.z, tier: 'B', gain: 1.15 });
          if ((this.cd.st || 0) < now) { this.cd.st = now + 2; S.play('shirt', { x: ev.x, z: ev.z, delay: 0.06, gain: 1.6 }); }
        }
        break;
      }
      default: break;
    }
  }

  /** 공을 가진 우리 선수의 앞이 비었다 (7 m 안에 가로막는 상대가 없다) */
  _open(m) {
    const b = m && m.ball, p = b && b.owner >= 0 ? m.players[b.owner] : null;
    if (!p || p.team !== 0 || p.role === 'GK') return false;
    const dir = m.teams[0].dir;
    return !m.players.some((o) => { const f = (o.x - p.x) * dir; return o.team === 1 && o.role !== 'GK' && f > -0.5 && f < 7 && Math.abs(o.z - p.z) < 3; });
  }

  /** 넘어지는 소리 — 합성 외침 대신. 녹음이 없으면 false */
  oof(p) { const k = 'oof' + p.id; if ((this.cd[k] || 0) > this.ac.currentTime) return true; return this.say(p, 'oof', -26, k, 3, 0.02); }

  /** 공을 가진 동료 앞(ahead 1) 또는 어디든(0)의 비어 있는 동료. what = 부를 낱말: 방금 그 말을 한 목소리는 뒤로 미룬다 */
  _mate(m, from, ahead, what = '') {
    if (!from) return null;
    const dir = m.teams[0].dir;
    let best = null, top = -1e9;
    for (const p of m.players) {
      if (p.team !== 0 || p === from || p.id === from.id || p.role === 'GK' || p.ctrl >= 0) continue;
      const f = (p.x - from.x) * dir;
      if (ahead && f < 1) continue;
      let open = 9;
      for (const o of m.players) if (o.team === 1) open = Math.min(open, Math.hypot(o.x - p.x, o.z - p.z));
      if (ahead && open < 2.5) continue;
      const last = what ? this.used[this._name(p, what)] : undefined;
      const s = open + f * 0.2 - (last !== undefined && this.ac.currentTime - last < SAME_FILE ? 50 : 0) - (this._voiceOf(p) === this.lastV ? 6 : 0) - 3 * (this.turns[this._voiceOf(p)] || 0);      // 방금 부른 목소리 말고, 이 경기에 덜 부른 목소리가 먼저
      if (s > top) { top = s; best = p; }
    }
    return best;
  }

  _late(now) {
    const keep = [];
    for (const w of this.wait) if (w.at > now || (now <= w.at + w.late && !w.fn())) keep.push(w);
    this.wait = keep;
  }

  /** 프레임마다. 네 번에 한 번만 본다 */
  sync(m) {
    const now = this.ac.currentTime;
    this.m = m;
    if (this.wait.length) this._late(now);
    if (!m || m.phase !== 'play' || !m.ball || m.cine || now < this.lookAt) return;
    this.lookAt = now + 0.07;
    const b = m.ball, own = b.owner >= 0 ? m.players[b.owner] : null, T = m.teams[0], me = T.ctrl >= 0 ? m.players[T.ctrl] : null;
    if (me && Math.hypot(me.vx || 0, me.vz || 0) > 6) { if (!this.runAt) this.runAt = now; if (now - this.runAt > (this.wind || 2.6)) this.say(me, 'breath', -34, 'breath', 6); } else this.runAt = 0;
    const goalX = -T.dir * BALANCE.field.halfLength;
    if (own && own.team === 0) {
      for (const o of m.players) {
        if (o.team !== 1 || own.role === 'GK') continue;
        const d = Math.hypot(o.x - own.x, o.z - own.z);
        if (d < 3 && (o.x - own.x) * T.dir < -0.6) { const q = this._mate(m, own, 0, 'back'); if (q) this.say(q, 'back', -27, 'back', 10); break; }
      }
      if (now - this.ownAt > 1.2 && now - this.wordAt >= WORD_GAP) { const what = this.rng() < 0.4 ? 'here' : this.rng() < 0.5 ? 'pass' : 'me', q = this._mate(m, own, 1, what); if (q) this.say(q, what, -29, 'ask', 9); }
    } else if (own && own.team === 1) {
      const gk = m.players.find((p) => p.team === 0 && p.role === 'GK'), d = Math.abs(own.x - goalX);
      if (own.state === 'charge' && d < 14) this.say(gk, 'stop', -28, 'gks', 8);
      else if (d < 12) this.say(gk, 'close', -29, 'gks', 8);
    } else if (!own && b.y < 1.5 && Math.abs(b.x - goalX) < 5 && Math.abs(b.z) < 5) {
      const gk = m.players.find((p) => p.team === 0 && p.role === 'GK');
      if (gk && Math.hypot(gk.x - b.x, gk.z - b.z) < 3.2 && !b.shot) this.say(gk, 'mine', -27, 'mine', 6);
    }
  }
}
