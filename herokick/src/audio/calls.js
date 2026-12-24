// src/audio/calls.js — 도전 모드의 선수들이 서로 부르는 소리와 몸싸움의 소리 (ARCHITECTURE 13.7절). 담당 audio.
//
// "여기!" · "패스!" · "뒤에!" · "앞으로!" · 골키퍼의 "내 공!", 넘어질 때의 신음, 어깨가 부딪는 소리. 영웅은 제 목소리가 있으므로 도전 모드에서만 쓴다.
// 우리 팀(0)만 말한다 — 상대의 말은 헷갈리기만 한다. 신음과 기합은 두 팀 모두. 목소리는 등번호로 정해져 한 선수는 늘 같은 목소리다.
// 상태를 읽기만 하고 난수는 제 것이다. 녹음(audio/stands/call_*)이 아직 없으면 아무것도 내지 않는다.

import { BALANCE } from '../data/index.js';
import { clamp, dbToGain, busGain } from './mixer.js';

const BUS = 20 * Math.log10(busGain('voice', BALANCE.modes.options.volume.voice));
const LOUD = { breath: -24.5, heave: -19.4, oof: -18.3 };       // 파일의 크기 (LUFS). 나머지는 −16.4
const CAST = [1, 2, 3];                                           // 남자 목소리 셋. call_p4_* 는 여자 목소리 (여자 선수의 _who 가 p4 다)

export class Calls {
  constructor(sys, seed = 0) {
    this.sys = sys;
    this.ac = sys.ac;
    this.cd = Object.create(null);
    this.r = (seed | 0) + 7;
    this.own = -1; this.ownAt = 0; this.pass = 0; this.lookAt = 0; this.runAt = 0;
    this.busy = 0;
  }

  rng() { this.r = (Math.imul(this.r, 1103515245) + 12345) & 0x7fffffff; return this.r / 0x7fffffff; }

  /** 선수 p 가 what 을 외친다 (lufs = 버스에서 잰 크기). key 가 같은 부름은 gap 초 안에 다시 나지 않는다 → 냈는가 */
  say(p, what, lufs, key, gap, delay = 0) {
    const now = this.ac.currentTime, S = this.sys;
    if (!p || (this.cd[key] || 0) > now || S.muted) return false;
    const word = what !== 'breath' && what !== 'heave' && what !== 'oof';
    if (word && (this.busy > now || S._lineUntil > now)) return false;
    const gk = p.role === 'GK' && what !== 'oof';
    const name = gk ? 'call_gk_' + what : `call_p${S._womanOf && S._womanOf(p) ? 4 : CAST[p.id % 5 % CAST.length]}_${what}`;
    const buf = S._file('stands/' + name);
    if (!buf) return false;
    this.cd[key] = now + gap;
    const ac = this.ac, src = ac.createBufferSource(), g = ac.createGain(), cam = S.ctx.camera && S.ctx.camera.target;
    src.buffer = buf;
    src.playbackRate.value = (p.team === 0 ? 1 : 0.95) * (0.98 + 0.04 * this.rng());
    g.gain.value = dbToGain(lufs + 1.5 - (LOUD[what] || -16.4) - BUS);
    const dx = p.x - (cam && Number.isFinite(cam.x) ? cam.x : 0);
    src.connect(g);
    if (ac.createStereoPanner) { const pan = ac.createStereoPanner(); pan.pan.value = clamp(dx / 16, -1, 1) * 0.8; g.connect(pan).connect(S.mix.input.voice); } else g.connect(S.mix.input.voice);
    src.start(now + delay);
    if (word) { this.busy = now + delay + buf.duration + 0.25; if (S.stands) S.stands.hold(delay + buf.duration + 0.35); }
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
        if (won && m.phase === 'play') { const q = this._mate(m, P(ev.player), 0); if (q) this.say(q, 'fwd', -29, 'fwd', 8, 0.25); }
        break;
      }
      case 'passDone': if (P(ev.by) && P(ev.by).team === 0 && ++this.pass % 3 === 0) this.say(P(ev.by), 'nice', -29, 'nice', 10, 0.2); break;
      case 'tackle': {
        const by = P(ev.by);
        if (by && by.team === 0 && (ev.result === 'clean' || ev.result === 'ball')) { const q = this._mate(m, by, 1); if (q) this.say(q, 'nice', -29, 'nice', 10, 0.45); }
        break;
      }
      case 'goal': if (!ev.own && ev.team === 0) this.say(P(ev.scorer), 'done', -24, 'done', 5, 0.45); break;
      case 'swing': if (ev.kind === 'roundhouse' || ev.kind === 'barge') this.say(P(ev.by), 'heave', -26, 'heave', 3); break;
      case 'gkDive': { const k = P(ev.gk); if (k) this.say(k, 'heave', -25, 'gkh', 4); break; }
      case 'catch': { const k = P(ev.gk); if (k && k.team === 0) { this.say(k, 'got', -27, 'got', 9, 0.15) || this.say(k, 'up', -28, 'up', 10, 0.8); } break; }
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

  /** 넘어지는 소리 — 합성 외침 대신. 녹음이 없으면 false */
  oof(p) { const k = 'oof' + p.id; if ((this.cd[k] || 0) > this.ac.currentTime) return true; return this.say(p, 'oof', -26, k, 3, 0.02); }

  /** 공을 가진 동료 앞(ahead 1) 또는 어디든(0)의 비어 있는 동료 */
  _mate(m, from, ahead) {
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
      const s = open + f * 0.2;
      if (s > top) { top = s; best = p; }
    }
    return best;
  }

  /** 프레임마다. 네 번에 한 번만 본다 */
  sync(m) {
    if (!m || m.phase !== 'play' || !m.ball || m.cine) return;
    const now = this.ac.currentTime;
    if (now < this.lookAt) return;
    this.lookAt = now + 0.07;
    const b = m.ball, own = b.owner >= 0 ? m.players[b.owner] : null, T = m.teams[0], me = T.ctrl >= 0 ? m.players[T.ctrl] : null;
    if (me && Math.hypot(me.vx || 0, me.vz || 0) > 6) { if (!this.runAt) this.runAt = now; if (now - this.runAt > 2.6) this.say(me, 'breath', -34, 'breath', 6); } else this.runAt = 0;
    const goalX = -T.dir * BALANCE.field.halfLength;
    if (own && own.team === 0) {
      for (const o of m.players) {
        if (o.team !== 1 || own.role === 'GK') continue;
        const d = Math.hypot(o.x - own.x, o.z - own.z);
        if (d < 3 && (o.x - own.x) * T.dir < -0.6) { const q = this._mate(m, own, 0); if (q) this.say(q, 'back', -27, 'back', 8); break; }
      }
      if (now - this.ownAt > 1.2) { const q = this._mate(m, own, 1); if (q) this.say(q, this.rng() < 0.4 ? 'here' : this.rng() < 0.5 ? 'pass' : 'me', -29, 'ask', 5); }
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
