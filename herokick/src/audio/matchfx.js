// src/audio/matchfx.js — AudioSys 의 경기 반쪽 (ARCHITECTURE 12.7 · 13.6절, FEEL_SPEC F-04 · F-06 · F-10 · F-14 · F-19 · F-28 · F-32 · F-37). 담당 audio.
//# allFunctionsCalledOnLoad
//
// 사건 → 소리 · 해설, 관중의 두 단계 반응(reactions.js), 슛 게이지의 음, 정지 중 누름의 딸깍, 막판 · 골든골의 긴장(북과 심장 박동).
// 경기에는 노래가 없다 (index.js _closeSongs): 끝난 뒤의 승리 · 패배 곡만 여기서 건다. 음악을 낮추는 일(duck · hush)은 노래가 이어지는 타이틀의 시연에서만 들린다.
// AudioSys.load 가 경기를 받을 때 한 번 받아 AudioSys.prototype 에 건다 (installMatchFx) — 타이틀까지의 길에는 없다 (17.4절).
// 여기의 메서드는 모두 AudioSys 의 것이다 (this = AudioSys). 걸리기 전의 AudioSys 는 사건을 흘려보낸다.

import { BALANCE, getSpecial, whoOf } from '../data/index.js';
import { BALANCE_HUD } from '../data/balance_hud.js';
import { AB_SHOW, abilityWord, abilityWordNow } from '../data/ability_show.js';
import { gearOf } from '../data/career/gear.js';
import { cutinVariant, cutinBeat, splitCard } from '../data/cutin_rule.js';
import { ELEMENTS, SURFACES } from './sfx.js';
import { clamp } from './mixer.js';
import { Reactions } from './reactions.js';
import { tone } from './synth.js';
import { DRUM } from './music.js';
import { standsFor } from './stands_table.js';

const TIER_RANK = { C: 0, B: 1, A: 2, S: 3 };
const BUF_KEYS = ['a', 'b', 'c', 's', 'ult'];
const dB = (db) => Math.pow(10, db / 20);
const SOFT = new Set(['goal', 'near_miss', 'perfect_dodge', 'hazard', 'special_release']);      // 등급은 높아도 몸과 공이 부딪는 소리가 아니다 (필살기는 앞의 숨이 따로 있다)
const TONE_DOWN = Math.pow(2, -2 / 12);   // 3타째는 한 음 낮게
const MINUS_3DB = Math.pow(10, -3 / 20);

/** 관중이 반응하는 타격감 등급의 순위 (GDD 13.1 의 세기 순) */
const CLS_RANK = {
  light: 1, medium: 2, kick_pass: 1, kick_shot: 2, trap: 1, header: 2, bounce: 0, fence: 1,
  steal: 2, body_block: 2, gk_catch: 2, gk_parry: 2, knockdown: 2, perfect_dodge: 2, hazard: 2,
  heavy: 3, counter: 3, kick_perfect: 3, volley: 3, post: 3, goal: 3,
  special_release: 4, special_hit: 4, clash: 5,
  kick_clear: 1, overhead: 3, header_shot: 2, steal_light: 1, tackle_clean: 2, gk_block: 2, near_miss: 3,
};

const SWING = { slide: 'swing_slide', barge: 'swing_heavy', roundhouse: 'swing_heavy', spike: 'swing_heavy' };
const ENT_SOUND = { wall: 'ent_wall', saveWall: 'ent_wall', freeze: 'ent_freeze', shock: 'ent_shock' };
const WHISTLE = { kickoff: 'whistle_start', drop: 'whistle_start', goal: 'whistle_goal', half: 'whistle_half', full: 'whistle_full' };
const WHISTLE_GAIN = 0.6;                 // −4.4 dB: 휘슬이 가장 센 타격보다 10 dB 크게 들렸다 (귀에 가장 예민한 3 kHz 의 긴 음)
const CLOCK = { count: 'count_tick', zero: 'count_zero', buzzer: 'buzzer' };
const HAZARD_START = { meteor: 'hazard_meteor', vent: 'hazard_vent', tide: 'hazard_tide', gust: 'hazard_gust' };
const PROMPT = { perfect: 'prompt_perfect', good: 'prompt_good', ok: 'prompt_ok', miss: 'prompt_miss' };
const CLASH_CALL = { catch: 'catch', parry: 'parry', reflect: 'reflect', perfectReflect: 'perfectReflect' };

/**
 * 필살 슛의 소리 차례 (_watchFlight · _clash): 한 번에 하나씩 들린다.
 *   비행   바람이 차오르고(sp_rise) 음악과 관중은 fly dB 물러난다
 *   고요   만나기 cut 틱 앞에서 바람이 끊기고 still dB 까지 꺼진다
 *   만남   한 방 (clash + 세이브의 임팩트 + 낮은 울림) — 반반 그림이 먼저면 그림이 걷힌 틱에
 *   판정   VERDICT 의 소리 → 사람 편의 오름 · 처짐 → 관중 → 해설(.35초 뒤)
 */
const FLY = Object.freeze({ fly: -9, cut: 8, still: -18 });
const VERDICT = Object.freeze({ goal: 'shot_through', catch: 'catch_thump', deadDrop: 'catch_thump', parry: 'parry_slap', reflect: 'parry_slap', perfectReflect: 'parry_slap' });
const VERDICT_HOLD = 130;   // 틱 — 시간을 멈춘 세이브는 결과 사건이 45틱 늦게 온다: 판정은 이미 들려주었다

/** 음악의 덕킹: 컷인. 등급별 값(A · S · 격돌)은 BALANCE.feel.audio.duck (F-32) */
const DUCK = { cutin: -9 };

/** 이 사건의 이름을 원소 · 표면으로 푼다 */
function elementName(prefix, element) {
  return prefix + '_' + (ELEMENTS.includes(element) ? element : 'spirit');
}

function surfaceName(prefix, surface) {
  return prefix + '_' + (SURFACES.includes(surface) ? surface : 'grass');
}

function specialElement(ev) {
  if (ev.element) return ev.element;
  const id = ev.specialId || ev.id;
  if (!id) return null;
  try { return getSpecial(id).element; } catch { return null; }
}

const specialOf = (id) => { try { return id ? getSpecial(id) : null; } catch { return null; } };

const TAIL = 6;             // 초 — 경기 장면이 닫힌 뒤 응원석이 더 나는 시간
const TAIL_MUSIC = -8;      // dB — 그동안 화면의 트로트
const STACK = /^tackle_/;   // 센 타격과 같은 틱에 겹치면 물러서는 소리
const CROSS_LEAD = 26;      // 크로스가 닿기 이만큼(틱) 앞에서 바람 소리를 시작한다
const SAVE_BEAT = 11;       // 세이브 박자의 간격(틱)
/** 골문 앞의 큰 순간들 (POLISH_SPEC 4.1 · 4.2 · 4.3): 같은 것이 다시 나기까지의 틱. rally = 따라붙는 팀의 응원이 커져 있는 틱, rallies = 한 경기에 몇 번까지 */
const MOMENT = Object.freeze({ line: 600, press: 240, barge: 180, alive: 300, clap: 180, rally: 1200, rallies: 2 });

class MatchFx {
  /** 관중 반응의 연출가 (소리가 잠겨 있어도 돈다 — 관중 그림이 crowdState() · bus 'crowd:react' 로 같은 반응을 읽는다) */
  _arm() {
    this.react = new Reactions((kind, stage, level, side) => this._crowdSink(kind, stage, level, side));
    return this.react;
  }

  // ── 응원석 (stands.js) 과 선수들의 부름 (calls.js) ─────────────────────────────

  /** load: 이 경기의 응원석을 정한다 */
  _planStands(info) { this._stand = standsFor(info, this._want.sound); }

  /** 소리가 풀린 채로 경기가 시작됐다 (또는 경기 중에 풀렸다): 응원석을 세운다 */
  _standUp(match) {
    this._tailDown();
    if (this.stands) this._standDown();
    if (!this._ready || !this._stand) return;
    const seed = (match && match.cfg && match.cfg.seed) | 0;
    this.stands = this.crowd.stands = new this._Stands(this, this._stand, match);
    this.calls = this._stand.career ? new this._Calls(this, seed) : null;
    if (this.calls) this.calls.wind = 2.6 * (1 + this._up(8, this.growSlot));      // 지구력의 마디: 거친 숨이 늦게 시작한다 (calls.js 가 읽는다)
  }

  /** 응원석이 물러난다. soft = 경기가 끝까지 갔다: 이긴 환호와 끝인사는 경기 장면이 닫히고도 TAIL 초 더 난다 (장면은 종료 휘슬 2초 뒤에 닫힌다) */
  _standDown(soft) {
    const S = this.stands;
    this.stands = this.calls = null;
    if (this.crowd) this.crowd.stands = null;
    if (S && soft && S.live && S.over && this._ready) {
      this._tail = S;
      this._tailUi = null;
      S.linger(TAIL);
      if (S.town) this.mix.hold('stands', TAIL_MUSIC);
    } else { if (S) S.end(); this._dropLate(); }
  }

  /** 기록 화면 아래에서 마저 나는 응원석 (타이머마다). 그 화면이 바뀌면 — 다음으로 넘어가면 — 곧 잦아든다 */
  _tailPump() {
    const T = this._tail, ui = this.ctx.ui, on = ui && ui.cur ? ui.cur.name : null;
    if (this._tailUi && on !== this._tailUi) { this._tailDown(0.35); return; }
    if (on && /result|career_post/.test(on)) this._tailUi = on;
    if (this.ac.currentTime > T.tail) this._tailDown(); else T.pump();
  }

  _tailDown(tc) {
    const T = this._tail;
    if (!T) return;
    this._tail = null;
    T.end(tc);
    if (this.mix) this.mix.release('stands');
    this._dropLate();
  }

  /** 경기가 끝나면 맨 뒤에 받던 말(stands_table.js 의 late)을 놓는다: 이어질 화면의 노래가 25 MB 다. 바이트는 갖고 있어 다음 경기에 다시 풀기만 한다 */
  _dropLate() {
    if (!this._stand || !this._stand.career || !this._packs || this._soon) return;
    for (const n of this._stand.late) for (const key of Object.keys((this._packs.packs['audio/pack/' + n + '.mp3'] || { items: {} }).items)) this._files.delete(key);
  }

  /** 경기마다: 큰 순간들의 기억을 비운다 (index.js begin) */
  _clearMoments() {
    const M = this._mo;
    M.line = M.press = M.alive = M.clap = M.big = M.barge = -9999;
    M.left = 0; M.buzz = false;
    M.rally = -1; M.rallyN = 0; M.rallyAt = -1;
    this._tens = 0;
    if (this.crowd) this.crowd.setRally(false);
  }

  _onEvent(ev) {
    this._direct(ev);
    if (this._ready && !this.muted) { if (this.stands) this.stands.onEvent(ev, this.match); if (this.calls) this.calls.onEvent(ev, this.match); }
    (this.react || this._arm()).onEvent(ev, this.match);
    if (!this._ready || this.muted) return;
    if (ev.type === 'shotThrough') this._through(ev);
    else if (ev.cls) this._feel(ev);
    this._event(ev);
  }

  /** 퍼펙트 슛이 몸을 뚫었다: 막힌 소리가 아니라 뚫린 소리. 기대는 이어지므로 관중의 결과 반응은 아직 없다 ("우" 만) */
  _through(ev) {
    const c = BALANCE.feel.shotThrough;
    this.play(c.sound, { ...this._pos(ev), tier: c.tier, power: 0.8, low: this._kb() ? 0.35 : 0 });
    this.crowd.react('heavy');
  }

  _watch(match) {
    if (this.calls && this._ready && !this.muted) this.calls.sync(match);
    (this.react || this._arm()).sync(match);
    this._watchCharge(match);
    this._watchPresses(match);
    this._watchLate(match);
    this._watchCross(match);
    this._watchPrompt(match);
    this._watchHush(match);
    this._watchFlight(match);
    this._watchAlive(match);
    this._watchRally(match);
  }

  /** 살아 있는 공 (POLISH_SPEC 4.1): 튀어나온 공이 아직 누구의 것도 아니다 — '툭' 하나와 관중의 작은 솟음 */
  _watchAlive(m) {
    const M = this._mo, left = m.core && m.core.alive > 0 ? m.core.alive : 0, up = left > M.left;
    M.left = left;
    if (!up || m.tick - M.alive < MOMENT.alive || m.phase !== 'play' || m.cine || m.clash || (m.ball && m.ball.sp)) return;
    M.alive = m.tick;
    if (!this._ready || this.muted) return;
    this.play('loose_pop', { x: m.ball.x, z: m.ball.z, tier: 'B' });
    this.crowd.react('alive', 0.8, this._attacking(m));
  }

  /** 공이 있는 쪽의 골문을 노리는 팀 */
  _attacking(m) { return m.teams && m.teams[0].dir === (m.ball.x > 0 ? 1 : -1) ? 0 : 1; }

  /** 따라붙는 팀 (4.3): 다음 킥오프부터 rally 틱 동안 그 팀의 응원이 한 단계 커져 있다 */
  _watchRally(m) {
    const M = this._mo;
    if (M.rallyAt < 0) return;
    if (m.tick - M.rallyAt < MOMENT.rally && m.phase !== 'ended') return;
    M.rallyAt = M.rally = -1;
    if (this.crowd) this.crowd.setRally(false);
  }

  /** 골 · 킥오프: 한 골 차로 좁히거나 동점을 만든 골이면 다음 킥오프에 응원이 커진다. 다시 벌어지면 그친다 */
  _rallyEv(ev, m) {
    const M = this._mo, s = m && m.score;
    if (!s) return;
    if (ev.type === 'goal') {
      const gap = s[1 - ev.team] - s[ev.team];
      M.rally = (gap === 0 || gap === 1) && !ev.golden && M.rallyN < MOMENT.rallies ? ev.team : -1;
      M.rallyAt = -1;
      if (this.crowd) this.crowd.setRally(false);
    } else if (M.rally >= 0 && M.rallyAt < 0) {
      M.rallyAt = m.tick; M.rallyN++;
      if (this.crowd) this.crowd.setRally(true, M.rally);
    }
  }

  /** 골라인에서 걷어냈다: 몸에 맞은 둔한 소리와 낮은 울림, 12틱 뒤 "어~" 와 박수 */
  _line(ev) {
    const M = this._mo, m = this.match, t = m ? m.tick : 0;
    if (t - M.line < MOMENT.line) return;
    M.line = t;
    const at = this._pos(ev);
    this.play('block_thud', { ...at, tier: 'A', power: 0.8 });
    this.play('sub_thump', { ...at, tier: 'A', gain: 0.8 });
    if (this.voice.dip) this.voice.dip();
    if (this.mix.give) this.mix.give();
    if (this.stands) this.stands.hold(0.32, true);
    if (this.calls) this.calls.hit(0.32);
    this.duck(BALANCE.feel.audio.duck.A[0], BALANCE.feel.audio.duck.A[1]);
    this.crowd.react('line', 1, 1 - ev.team);
  }

  /** 완벽한 태클의 큰 몫은 사람의 선수가 태클했거나 당했을 때만 (4.2 — 그림의 feel.js 와 같은 조건) */
  _bigTackle(ev) { return !!ev.perfect && ev.result === 'clean' && (!!ev.deliberate || this._humanCtrl(ev.by) || this._humanCtrl(ev.victim)); }

  /** 태클로 따냈다: 내 팀의 것이면 두 음이 뛰어오른다. 완벽하면 그 밑에 낮은 울림을 깔고 (합친 크기는 여느 태클과 같다) 관중이 박수로 답한다 */
  _tackle(ev) {
    const at = this._pos(ev), over = this._stack('tackle_win'), big = this._bigTackle(ev), M = this._mo, t = this.match ? this.match.tick : 0;
    const gain = [1, 0.6, 0.5][over] * (big ? 0.66 : 1);
    if (big && M.big !== t) { M.big = t; this.play('sub_thump', { ...at, tier: 'B', gain: over ? 0.28 : 0.38 }); }
    if (!this._humanTeam(this._teamOf(ev.by))) return;
    this.play('tackle_win', { ...at, delay: over > 1 ? 0.06 : 0.02, gain });
    if (big && !this.stands && t - M.clap >= MOMENT.clap) { M.clap = t; this._abilityCrowd('clap', 0.12); }      // 녹음한 응원석은 제 틈을 스스로 지킨다 (stands.js)
  }

  /**
   * 이 틱의 어깨치기가 공을 떼어 냈는가 (tackle.how 'barge', 180틱에 한 번 — POLISH_SPEC 4.4). 맞는 소리가 '퍽' 대신 어깨가 닿는 소리와 낮은 울림이 된다.
   * 상대가 땅에 닿는 소리(body_fall)는 넘어질 때 제 사건(knockdown)이 낸다
   */
  _bargeWin() {
    const M = this._mo, m = this.match, t = m ? m.tick : 0;
    if (M.barge === t) return true;
    if (t - M.barge < MOMENT.barge) return false;
    for (const e of (m && m.events) || []) if (e.type === 'tackle' && e.how === 'barge' && (e.result === 'clean' || e.result === 'ball')) { M.barge = t; return true; }
    return false;
  }

  /** 등지고 돌려 받음: 3틱 뒤 공을 한 번 더 건드리는 밝은 소리 */
  _press(ev) {
    const M = this._mo, t = this.match ? this.match.tick : 0;
    if (t - M.press < MOMENT.press) return;
    M.press = t;
    this.play('touch', { ...this._pos(ev), delay: 0.05, pitch: 1.18, gain: this._humanCtrl(ev.by) ? 1.1 : 0.6 });
  }

  /** 1대1을 막음 · 연속 선방 (save.lone · twice): 덮치거나 쳐내는 소리에 밝은 한 번을 더한다. 잡은 공은 제 '턱' 이 이미 났다 */
  _bigSave(ev) {
    if (ev.kind !== 'smother' && ev.kind !== 'catch') this.play('parry_slap', { ...this._pos(ev), tier: 'A', power: 0.7 });
    this.play('save_now', { ui: true, delay: 0.05, gain: this._humanTeam(this._teamOf(ev.gk)) || this._humanSide() < 0 ? 0.9 : 0.5 });
  }

  /** 필살 슛이 떠났다: 차오르는 바람을 비행의 길이만큼 */
  _flightEv(ev, m) {
    if (!m) return;
    if (ev.phase !== 'start') { if (!m.clash) this._endFlight(); return; }
    this._endFlight();
    const len = ev.ticks > 0 ? ev.ticks : 90;
    this._fly = { m, t0: m.tick, len, still: false, rise: this.play('sp_rise', { ui: true, sec: Math.max(0.4, (len - FLY.cut) / 60) }) };
    this.mix.hush(FLY.fly, Math.max(0.2, (len - FLY.cut) / 60), 0.12, 0.2);
  }

  _endFlight() { const F = this._fly; this._fly = null; if (F && F.rise) F.rise.stop(); }

  /** 비행 → 고요 → 만남. 경기의 틱으로 센다: 느린 기기에서 비행이 길어지면 소리도 따라간다 */
  _watchFlight(m) {
    const F = this._fly;
    if (!F) return;
    const sp = m.ball && m.ball.sp, c = m.clash;
    if (!this._ready || this.muted || F.m !== m || (!c && !(sp && sp.stage === 'fly' && m.phase === 'play'))) { this._endFlight(); return; }
    if (c) {
      if (F.rise) { F.rise.stop(); F.rise = null; }
      if (c.stage === 'result' || !(c.split > 0) || c.t >= c.split) { this._fly = null; if (c.stage !== 'result') this._meet(m, c); }
      return;
    }
    const left = F.len - (m.tick - F.t0);
    if (F.still || left > FLY.cut) return;
    F.still = true;
    if (F.rise) { F.rise.stop(); F.rise = null; }
    this.mix.hush(FLY.still, Math.max(1, left) / 60 + 0.04, 0.012, 0.09);
  }

  /** 공과 골키퍼가 만난 한 방: 필살 슛에서 가장 큰 소리 */
  _meet(m, c) {
    const at = { x: m.ball.x, z: m.ball.z }, sp = m.ball.sp, save = specialOf(c.saveId), imp = save && save.choreo ? save.choreo.impact : null;
    this.play('clash', { ...at, tier: 'S', power: 1, low: 0.4 });
    this.play(elementName('sp_hit', sp ? sp.element : null), { ...at, tier: 'S', power: 1, gain: 0.85 });
    if (imp) this.play('sp_imp_' + imp, { ...at, tier: 'S', gain: MINUS_3DB });
    if (this.voice.dip) this.voice.dip();
    if (this.mix.give) this.mix.give();
  }

  /** 큰 타격 바로 앞의 숨 (BALANCE.feel.audio.hush): 음악 · 관중이 꺼진 자리에 타격이 떨어진다. 한 번의 타격에 한 번 */
  _watchHush(m) {
    if (!this._ready || this.muted || !this.mix.hush || m.phase !== 'play') return;
    const H = BALANCE.feel.audio.hush;
    let key = null, left = 0;
    const C = m.clash, sp = m.ball && m.ball.sp;
    if (C && C.stage !== 'result' && C.len > 0) { key = 'c' + C.shotId; left = C.len - C.t; }
    else if (sp && sp.stage === 'launch' && sp.dur > 0) { key = 's' + sp.id; left = sp.dur - sp.t; }
    else {
      for (const p of m.players) if (p.state === 'kick' && p.act && p.act.band === 'perfect' && !p.act.done) { key = 'p' + p.id; left = (p.act.contact || 6) - p.stateTick; }
    }
    if (key === null) { this._hushKey = null; return; }
    if (this._hushKey === key || left > H.ticks || left < 1) return;
    this._hushKey = key;
    this.mix.hush(H.db, left / 60 + H.hold);
  }

  /** 스팅어 (F-32): 짧은 한 마디. kind 는 music.js 의 STINGERS 열쇠 */
  stinger(kind, level = 1) {
    if (!this._ready || this.muted) return -1;
    return this.tracks.stinger(kind, this.mix.input.sting, level * dB(BALANCE.feel.musicFx.stingerDb + 8));
  }


  /** 해설 자막 한 줄을 목소리 자리로 (F-18 — ui/notices.js). 녹음이 없으면 조용하다 */
  comment(key, line, opts) {
    if (!this.voice) return null;
    if (!this._ready || this.muted) { this.voice.lastLine = { key, line, style: (opts && opts.style) || '' }; return null; }
    return this.voice.commentary(key, line, opts);
  }

  /**
   * 찬스 긴장 (F-19 — ui/notices.js): level 0 없음 · 1 찬스 · 2 1대1 · 3 골든골 막판. 관중이 숨을 모으고(swell),
   * 2 이상이면 심장 박동을 짧게 깐다 (골든골의 _heart 와 같은 소리, 더 작게).
   * foe = 상대가 우리 골문 앞에 혼자 온 때 (POLISH_SPEC 4.1): 같은 숨과 박동을 절반 크기로
   */
  tension(level, foe = false) {
    const T = BALANCE_HUD.tension;
    const lv = level | 0;
    if (lv === (this._tens | 0)) return;
    this._tens = lv;
    if (!this._ready || this.muted || !this.crowd) return;
    const half = foe ? 0.5 : 1;
    if (lv >= 1) this.crowd.swell((T.crowd ?? 0.55) * (lv >= 2 ? 1 : 0.6) * half, T.crowdSec ?? 0.6);
    if (lv >= 2 && this._dir && this._dir.golden < 0) {
      const now = this.ac.currentTime;
      for (let i = 0; i < 2; i++) this._thump(now + 0.04 + i / T.heartHz, dB(T.heartDb) * half);
    }
  }

  /** 심장이 한 번 뛴다: 낮은 박동 둘, drum 이 있으면 그 크기의 북 하나 (태블릿의 스피커에서는 박동보다 북이 들린다) */
  _thump(t, g, drum = 0) {
    const ac = this.ac, out = this.mix.input.sting;
    tone(ac, out, t, { f0: 66, f1: 46, glide: 0.08, attack: 0.008, decay: 0.14, gain: g });
    tone(ac, out, t + 0.17, { f0: 58, f1: 42, glide: 0.08, attack: 0.008, decay: 0.18, gain: g * 0.7 });
    if (drum > 0) { DRUM.buk(ac, out, t, drum); DRUM.kung(ac, out, t, drum); }
  }

  /**
   * 골든골 (F-19 · F-32): 노래 대신 심장 박동과 낮은 북이 긴장을 준다. 응원석의 북이 돌고 있으면 그 박(1초)에 맞추고 3단계부터 사이에 하나 더,
   * 응원석이 없으면 단계가 오를수록 빨라진다. 마지막 공격(match.clock.last)이 이어지는 동안에도 같은 박동이 뛴다 (POLISH_SPEC 4.1)
   */
  _heart() {
    const d = this._dir;
    const m = this.match;
    if (d.ended || this.muted || !m || m.phase !== 'play' || (d.golden < 0 && !(m.clock && m.clock.last >= 0))) return;
    const now = this.ac.currentTime;
    if (this._heartAt > now + 0.3) return;
    const F = BALANCE.feel.musicFx, g0 = this.stands && this.stands.g0, stage = Math.max(0, d.golden);
    if (g0) this._heartAt = g0 + Math.ceil(Math.max(now + 0.05, this._heartAt) - g0 - 1e-3);
    else if (this._heartAt < now - 0.3) this._heartAt = now + 0.05;
    const t = this._heartAt, drum = dB(F.drumDb);
    this._thump(t, dB(F.heartbeatDb), drum);
    if (g0 && stage >= 2) DRUM.kung(this.ac, this.mix.input.sting, t + 0.5, drum * 0.7);
    this._heartAt = t + (g0 ? 1 : Math.max(0.62, 0.92 - 0.06 * stage));
  }

  /** 한 골 차 이내의 마지막 10초: 시계의 똑딱마다 낮은 북, 마지막 5초는 그 사이에도. 동네에서는 이웃의 물병과 장구와 '셋, 둘, 하나' 가 대신한다 */
  _lastBeat(left) {
    const m = this.match, S = this.stands;
    if (!this._ready || this.muted || !m || m.period !== 2 || !m.score || Math.abs(m.score[0] - m.score[1]) > 1 || (S && S.live && S.town)) return;
    const F = BALANCE.feel.musicFx, t = this.ac.currentTime + 0.02, drum = dB(F.drumDb) * (1.3 - 0.04 * left);
    this._thump(t, dB(F.heartbeatDb), drum);
    if (left <= 5) DRUM.kung(this.ac, this.mix.input.sting, t + 0.5, drum * 0.7);
  }

  // ── 상태를 지켜보는 것들 (프레임마다 — 아무것도 만들지 않는다) ─────────────────

  /** 금빛 구간의 '칭' (F-04): 충전 틱이 pf 에 들어서는 바로 그 틱에 한 번 */
  _watchCharge(m) {
    const c = this._charge;
    if (c.by < 0 || c.done || !(c.pf > 0)) return;
    const p = m.players && m.players[c.by];
    // 충전 상태가 아니면 틱을 셀 수 없다: 지켜보기를 그만둔다 ('perfect' 사건이 오면 그때 낸다 — 사건의 틱도 진입 틱이다)
    if (!p || p.state !== 'charge') { c.pf = 0; return; }
    if (p.stateTick >= c.pf) this._ching(c.by);
  }

  /** 크로스가 닿기 .4초 앞의 바람과, 조종 선수의 헤딩 고리가 금색이 되는 순간 (PLAY3 2.5). 크로스 하나에 한 번씩 */
  _watchCross(m) {
    const ps = m.ball && m.ball.pass;
    if (!this._ready || this.muted || m.phase !== 'play' || !ps || ps.kind !== 'cross') { this._crossSeen = this._headSeen = -1; return; }
    const left = ps.arrive - m.simTick;
    if (left > 0 && left <= CROSS_LEAD && this._crossSeen !== ps.tick) {
      this._crossSeen = ps.tick;
      this.play('cross_drop', { x: ps.tx, z: ps.tz, tier: 'B' });
    }
    if (this._headSeen === ps.tick) return;
    for (const T of m.teams) {
      const h = T.hint;
      if (T.human >= 0 && h && h.hd >= 0 && h.hd <= h.hdHi) { this._headSeen = ps.tick; this.play('head_now', { ui: true }); }
    }
  }

  /** 세이브 순간 (PLAY3 2.8): 누를 때까지 SAVE_BEAT 틱 간격으로 둥 · 둥 · 땡. 아직 누르지 않은 사람에게만 */
  _watchPrompt(m) {
    const pr = m.prompt;
    if (!this._ready || this.muted || !pr || pr.pressed >= 0 || !m.teams[pr.team] || !(m.teams[pr.team].human >= 0)) { this._beatFor = null; return; }
    if (this._beatFor !== pr) { this._beatFor = pr; this._beatN = 3; }
    const left = pr.ideal - m.simTick;                       // 때는 공이 가까워지는 동안 조금씩 고쳐진다 — 남은 박의 수로만 센다
    const n = Math.max(0, Math.ceil((left - 1) / SAVE_BEAT));
    if (n >= this._beatN || left < -2) return;
    this._beatN = n;
    if (n < 3) this.play(n === 0 ? 'save_now' : 'save_beat', { ui: true, pitch: n === 1 ? 1.12 : 1 });
  }

  _ching(by) {
    const c = this._charge;
    if (c.by === by && c.done) return;
    c.by = by;
    c.done = true;
    const mine = this._humanCtrl(by);
    this.play('charge_ching', { ui: true, gain: mine ? 1 : dB(BALANCE.feel.audio.chargeOtherDb - BALANCE.feel.audio.chargeDb) });
    const tail = this._up(4, by);
    if (tail) this.play('prompt_perfect', { ui: true, delay: 0.09, gain: 0.5 * tail, pitch: 1.5 });      // 슛 정확도의 마디: 금색에 맞춘 소리의 끝이 길게 남는다
  }

  /** 정지 · 연출 중의 누름에 딸깍 (F-37): 사람이 조종하는 선수의 선입력(p.buf)이 차오른 프레임 */
  _watchPresses(m) {
    if (!m.teams || !m.players) return;
    const frozen = (m.time && m.time.hitStop > 0) || !!m.cine;
    const prev = this._bufPrev;
    for (let t = 0; t < 2; t++) {
      const T = m.teams[t];
      const p = T && T.human >= 0 && T.ctrl >= 0 ? m.players[T.ctrl] : null;
      const buf = p ? p.buf : null;
      for (let i = 0; i < BUF_KEYS.length; i++) {
        const v = buf ? buf[BUF_KEYS[i]] | 0 : 0;
        const k = t * BUF_KEYS.length + i;
        if (v > prev[k] && frozen) this.play('ui_freeze_tick', { ui: true });
        prev[k] = v;
      }
    }
  }

  /** 막판 (F-19 · F-32): 마지막 60초(점수 차 ≤ 1) 박자 박수. 끝난 뒤의 곡도 이 무렵 미리 풀어 둔다 */
  _watchLate(m) {
    const L = BALANCE.feel.musicFx.late;
    let late = 0;
    if (m.period !== 2) this._ends = false;
    if (m.phase === 'play' && m.period === 2 && m.clock && m.score) {
      const left = (m.clock.limit - m.clock.ticks) / 60;
      if (left <= 40 && !this._ends && this._ready) { this._ends = true; if (this._endFiles) this._endFiles(); }      // files.js
      if (Math.abs(m.score[0] - m.score[1]) <= L.maxDiff && left <= L.from) late = 1;
    }
    if (late === this._late) return;
    this._late = late;
    if (this._ready) this.crowd.setLate(late > 0);
  }

  _humanSide() {
    const m = this.match;
    return m && m.teams ? m.teams.findIndex((t) => t.human >= 0) : -1;
  }

  /** 경기의 흐름: 마지막 10초 · 골든골의 긴장과 끝난 뒤의 곡. 잠금 전에도 돌아 원하는 곡을 기억한다 (풀리면 그 곡으로) */
  _direct(ev) {
    const d = this._dir;
    if (ev.type === 'goal' || (ev.type === 'whistle' && ev.kind === 'kickoff')) this._rallyEv(ev, this.match);
    switch (ev.type) {
      case 'clock':
        if (ev.kind === 'count' && Number.isFinite(ev.secondsLeft)) {
          d.urgency = clamp((11 - ev.secondsLeft) / 10, 0, 1);
          this._lastBeat(ev.secondsLeft);
        }
        break;
      case 'whistle':
        if (ev.kind === 'half' || ev.kind === 'full' || ev.kind === 'goal') d.urgency = 0;
        break;
      case 'golden': d.golden = ev.stage; break;
      case 'matchEnd': {
        d.ended = true;
        if (!this._noSong) break;                                        // 타이틀의 시연: 타이틀의 노래가 그대로 이어진다
        if (this._stand && this._stand.career && this._stand.key <= 1) break;      // 동네와 지역: 사람들의 환호가 경기를 끝낸다. 노래는 기록 화면에서 (index.js 'audio:place')
        this._noSong = false;
        const side = this._humanSide();
        // 사람의 팀이 이기면 승리, 지면 패배. 관전(사람 없음)과 무승부는 승리 곡으로 마무리한다
        const lose = side >= 0 && ev.winner !== side && ev.winner !== -1;
        this.music(lose ? 'defeat' : 'victory', { fade: 0.4 });
        break;
      }
      default: break;
    }
  }

  // ── 사건 → 소리 ────────────────────────────────────────────────────────────

  /** 이 틱에 이 선수의 기술 사건(이 때의)이 있는가: 기술의 소리와 같은 뜻의 소리를 겹쳐 내지 않는다 */
  _abilityNow(by, stage) {
    const evs = this.match && this.match.events;
    if (evs) for (let i = 0; i < evs.length; i++) { const e = evs[i]; if (e.type === 'ability' && e.by === by && e.stage === stage) return true; }
    return false;
  }

  /** 이 선수의 기술이 방금 제 소리를 냈는가: '제쳤다' 는 등급이 정해진 뒤 0.3초쯤에 나오므로 같은 돌파의 소리를 두 번 내지 않는다 */
  _abilitySaid(by) { const a = this._ab, d = a && this.match ? this.match.tick - a.at : -1; return d >= 0 && d < 60 && a.said && a.by === by; }

  /** 머리로 맞힌 공: 소리가 나는 모자(양은 냄비)를 썼으면 제 소리를 낸다. 모자의 소리는 물건 표의 clang [이름, 높이] 다 (data/career/gear.js) */
  _hat(ev) {
    const c = this.match && this.match.cfg && this.match.cfg[ev.by < 5 ? 'home' : 'away'], S = c && c.slots && c.slots[ev.by % 5], g = S && S.def && S.def.gear, it = g && g.hd ? gearOf(g.hd) : null;
    if (it && it.clang) this.play(it.clang[0], { ...this._pos(ev), pitch: it.clang[1], gain: 0.55 });
  }

  _clsNow(cls) {
    const evs = this.match && this.match.events;
    if (evs) for (let i = 0; i < evs.length; i++) if (evs[i].cls === cls) return true;
    return false;
  }

  /** 도전 모드의 기술 (SHOP_SPEC 4.7): 표 data/ability_show.js 의 소리와 관중. 'word' 는 글자가 처음 뜨는 틱 */
  _ability(ev) {
    const S = AB_SHOW[ev.id], m = this.match, a = this._ab || (this._ab = { by: -1, id: '', at: -1e9, won: 0, said: false });
    if (!S || !m) return;
    if (ev.stage === 'start' || a.by !== ev.by || a.id !== ev.id) { a.by = ev.by; a.id = ev.id; a.at = m.tick; a.won = 0; a.said = false; }
    if (ev.stage === 'hit') a.won++;
    const word = !!abilityWord(ev, m), first = word && !a.said, pos = this._pos(ev);
    if (word) a.said = true;
    for (const n of S.snd) {
      if (n.on === 'start' ? ev.stage !== 'start' : !first) continue;
      if (n.unless && this._clsNow(n.unless)) continue;
      this.play(n.n, { x: pos.x, z: pos.z, gain: n.gain || 1, pitch: n.pitch || 1, delay: (n.at || 0) / 60 });
    }
    const c = S.crowd;
    if (c && (c.on === 'start' ? ev.stage === 'start' : c.on === 'perfect' ? ev.stage === 'hit' && ev.grade === 'perfect' : c.n ? word && a.won === c.n : first)) this._abilityCrowd(c.k, (c.at || 0) / 60);
  }

  /** 관중의 짧은 반응. 녹음한 관중이 있으면 그 사람들이, 없으면 합성한 것이 낸다. '우' 가 잦지 않게 막는 일은 stands.js · crowd.js 의 'heavy' 가 한다 */
  _abilityCrowd(kind, delay) {
    const S = this.stands;
    if (kind === 'clap') {
      if (S) S._one(S.town ? 'clap_small' : 'clap_' + S.plan.size, { at: this.ac.currentTime + delay, lufs: S.town ? -32 : S.T.roar[0] - 8, pan: 0.2, sec: 2, tail: 1 });
      else this.play('crowd_applause', { delay, gain: 0.6 });
    } else if (S) S._in(delay, () => this.crowd.react('heavy'));
    else if (kind === 'gasp') { this.crowd.swell(0.4, 0.8); this.play('crowd_gasp', { delay, gain: 0.8 }); } else this.crowd.react('heavy');
  }

  _pos(ev) {
    if (Number.isFinite(ev.x)) return { x: ev.x, z: ev.z };
    const m = this.match;
    const id = [ev.victim, ev.by, ev.gk, ev.player].find((v) => Number.isInteger(v) && v >= 0);
    const p = m && m.players && id !== undefined ? m.players[id] : null;
    return p ? { x: p.x, z: p.z } : {};
  }

  _humanTeam(team) {
    const m = this.match;
    return !!(m && m.teams && m.teams[team] && m.teams[team].human >= 0);
  }

  _teamOf(id) {
    const m = this.match;
    const p = m && m.players && Number.isInteger(id) && id >= 0 ? m.players[id] : null;
    return p ? p.team : -1;
  }

  /**
   * 내 선수의 마디 (GROW_SPEC 2.4): 능력치가 50 · 60 · 70 · 80 · 90 을 넘을 때마다 그 능력치의 소리가 한 단계(12%) 커지거나 두꺼워진다.
   * i = ATTRS 의 차례, id = 소리를 낸 선수. 내 선수가 아니거나 도전 모드가 아니면 0: 소리는 예전 그대로다
   */
  _up(i, id) { return this.grow && id === this.growSlot ? (this.grow[i] || 0) * 0.12 : 0; }

  _feel(ev) {
    const c = BALANCE.feel.classes[ev.cls];
    if (!c || !c.sound) return;
    if (ev.cls === 'steal_light' && this._abilityNow(ev.by, 'start')) return;      // 길목 가로채기: 같은 틱에 제 '탁' 을 낸다 (_ability)
    let name = c.sound;
    if (ev.cls === 'clash' && ev.type === 'clash') name = VERDICT[ev.result];      // 한 방은 만남에서 났다: 여기는 판정의 소리
    if (name === 'sp_launch' || name === 'sp_hit') name = elementName(name, specialElement(ev));
    else if (name === 'bounce') {
      if ((ev.mag ?? 1) < 0.05) return;
      name = surfaceName('bounce', ev.surface || (this.pitch && this.pitch.look && this.pitch.look.surfaceSound));
    } else if (ev.type === 'hazard' && ev.kind === 'bumper') name = 'hazard_bumper';
    const A = BALANCE.feel.audio;
    const at = this._pos(ev);
    let gain = 1;
    const barge = ev.type === 'hit' && ev.source === 'barge' && ev.cls === 'heavy' && this._bargeWin();
    if (barge) { name = 'shoulder'; gain = 1.1; this.play('sub_thump', { ...at, tier: 'B', delay: 2 / 60, gain: 0.36 }); }
    let tier = c.tier;
    let power = Number.isFinite(ev.mag) ? clamp(ev.mag, 0, 1) : Number.isFinite(ev.speed) ? clamp(ev.speed / A.speedRef, 0, 1) : 0.5;
    let body = 1;
    let pitch = ev.combo === 3 ? TONE_DOWN : 1;
    if (ev.type === 'kick') {
      // 슛은 단계(kick.band)마다, 패스는 종류마다 다른 소리 (F-03 · F-14). 칸이 없으면 등급의 소리 그대로
      const band = ev.cls === 'kick_shot' && ev.band ? ev.band : null;
      if (band && A.shotBand[band]) {
        name = A.shotBand[band];
        power = 0.5;                                  // 단계가 곧 세기다
        if (c.bands && c.bands[band] && c.bands[band].tier) tier = c.bands[band].tier;
      } else if (ev.cls === 'kick_shot') {
        gain = 0.75 + 0.25 * power;
      } else if (ev.cls === 'kick_pass') {
        name = A.passKind[this._passKind(ev)] || name;
        power = 0.5;
      }
      const mass = this.match && this.match.core && this.match.core.ballPhys ? this.match.core.ballPhys.mass : 1;
      if (Number.isFinite(mass)) body = clamp(1 - (mass - 1) * A.massBody, 1 - A.massBodyMax, 1 + A.massBodyMax);
    } else if (ev.cls === 'bounce') {
      gain = clamp(ev.mag ?? 0.5, 0.15, 1);
    } else if (ev.cls === 'post' && ev.part === 'bar') {
      pitch *= A.barDown;                             // 크로스바는 한 음 낮게
    }
    // 키보드에는 진동이 없다 — 사람이 낀 B 등급 이상의 타격에 50 Hz 낮은 층 (F-28)
    const rank = TIER_RANK[tier] || 0;
    const low = rank >= TIER_RANK[A.kbSub.from] && this._kb() && (c.scope === 'global' || this._humanIn(ev)) ? 0.35 * dB(A.kbSub.db) : 0;
    // 내 선수의 마디: 발등과 이마와 몸의 두께(낮은 층), 패스와 손과 발의 크기
    let deep = 0;
    if (this.grow) {
      const shot = /^(shot_|kick_(perfect|volley|overhead|shot))/.test(name);
      if (ev.type === 'kick') { const foot = this._up(ev.foot === 'head' ? 5 : ev.foot === 'L' ? 1 : 0, ev.by); gain *= 1 + 0.4 * (shot || ev.foot === 'head' ? foot : this._up(6, ev.by)); deep = 0.35 * foot + (shot ? 0.6 * this._up(3, ev.by) : 0); }
      else if (ev.type === 'hit') deep = 0.6 * Math.max(this._up(10, ev.attacker), this._up(10, ev.victim));
      else if (ev.type === 'trap') gain *= 1 + 0.7 * this._up(12, ev.by);
      else if (ev.gk !== undefined) { const hand = this._up(11, ev.gk); gain *= 1 + 0.4 * hand; deep = 0.4 * hand; }
    }
    const over = this._stack(name);
    if (over) gain *= dB(!STACK.test(name) ? (name === 'hit_mid' && over === 1 ? -1.5 : 0) : over > 1 ? -6 : -4);
    if (name === 'hit_light') gain *= dB(-1.2);
    this.play(name, { ...at, gain, pitch, tier, power, body, low: low + deep, delay: STACK.test(name) && over > 1 ? 0.04 : 0 });
    // 강한 타격이 닿는 순간 음악과 관중과 울리던 대사가 비켜서고, 0.3초는 아무도 새 말을 꺼내지 않는다
    const front = (rank >= TIER_RANK.B || name === 'hit_mid') && !SOFT.has(ev.cls) && !/^shot_(tap|half)$/.test(name);
    if ((front || rank >= TIER_RANK.A) && this.voice.dip) this.voice.dip();
    if (front) { if (this.mix.give) this.mix.give(); if (this.stands) this.stands.hold(0.32, true); if (this.calls) this.calls.hit(0.32); }
    if (this.stands && ev.cls !== 'trap' && ev.cls !== 'bounce') this.stands.contactAt = this.ac.currentTime;

    if (ev.cls === 'special_release' && ev.impact && ev.kind !== 'save') {
      this.play('sp_imp_' + ev.impact, { ...at, gain: MINUS_3DB });
    }
    if (ev.cls === 'special_release') this.crowd.react(ev.ultimate ? 'ultimate' : 'special');
    // 음악 덕킹은 등급으로 (F-32): A −6 dB .4초 · 격돌 −8 dB · S −12 dB 1.8초. 골은 _goal 이 건다
    const D = A.duck;
    if (ev.cls === 'clash') this.duck(D.clash[0], D.clash[1]);
    else if (rank === 2) this.duck(D.A[0], D.A[1]);
    else if (rank === 1 && D.B) this.duck(D.B[0], D.B[1]);
    // 맞는 소리에 관중의 "우": heavy 이상의 타격만 (슛 · 선방 · 골대의 반응은 reactions.js)
    const from = CLS_RANK[BALANCE.feel.sound.crowdReactFrom] ?? 3;
    if ((CLS_RANK[ev.cls] ?? 0) >= from && (ev.type === 'hit' || ev.cls === 'special_hit')) this.crowd.react('heavy');
    if (ev.cls === 'kick_perfect') this.stinger('perfect');
    // 서서 뺏기도 슬라이딩 · 어깨치기처럼 묵직하게: 뺏는 소리 밑에 큰 타격을 깐다
    if (ev.type === 'steal' && A.stealUnder[ev.how] && !(ev.how === 'barge' && this._bargeWin())) this.play(A.stealUnder[ev.how], { ...at, tier: 'B', power: 0.55, gain: dB(A.stealUnderDb[ev.how] || 0) });
  }

  /**
   * 이 틱에 겹치는 것: 2 = 강한 타격 · 되치기가 함께 떨어진다, 1 = 뺏는 소리와 중간 타격이 함께 난다, 0 = 혼자다.
   * 한 번의 부딪침에 사건이 둘 셋 나온다(hit · tackle · knockdown): 다 같은 크기로 겹치면 약한 것과 센 것이 같은 크기가 된다
   */
  _stack(name) {
    let r = 0;
    for (const e of (this.match && this.match.events) || []) {
      if (e.type === 'hit' && (e.cls === 'heavy' || e.cls === 'counter')) r = 2;
      else if (r < 1 && (STACK.test(name) ? e.type === 'hit' && e.cls === 'medium' : e.type === 'tackle' && (e.result === 'clean' || e.result === 'ball'))) r = 1;
    }
    return r;
  }

  /** 패스의 종류: 크로스는 사건의 kind 가 'lob' 이고 공의 pass.kind 가 'cross' 다 */
  _passKind(ev) {
    const b = this.match && this.match.ball;
    return ev.kind === 'lob' && b && b.pass && b.pass.kind === 'cross' ? 'cross' : ev.kind;
  }

  /** 사람이 조종하는 선수가 낀 사건인가 (진동 · 키보드 낮은 층의 조건) */
  _humanIn(ev) {
    return this._humanCtrl(ev.by) || this._humanCtrl(ev.victim) || this._humanCtrl(ev.attacker) || this._humanCtrl(ev.gk) || this._humanCtrl(ev.scorer);
  }

  /** 마지막으로 쓴 입력 기기가 키보드인가 */
  _kb() {
    const input = this.ctx.input;
    return !!input && input.lastDevice === 'kb';
  }

  _humanCtrl(id) {
    const m = this.match;
    const p = m && m.players && Number.isInteger(id) && id >= 0 ? m.players[id] : null;
    return !!(p && p.ctrl >= 0);
  }

  /** reactions.js 의 반응을 관중 소리 · 스팅어 · 버스로 */
  _crowdSink(kind, stage, level, side) {
    const p = this._crowdEv;
    p.kind = kind; p.stage = stage; p.level = level; p.side = side;
    p.tick = this.match ? this.match.tick : 0;
    if (this.ctx.bus) this.ctx.bus.emit('crowd:react', p);
    if (!this._ready || this.muted) return;
    this.crowd.react(kind, level, side);
    if (kind === 'superSave') this.stinger('save');
    else if (kind === 'post') this.stinger('post');
  }

  /** 슛 게이지 (F-04): 차오르는 음 → 금빛 '칭' → 넘침 경고 / 취소 */
  _chargeEv(ev) {
    const A = BALANCE.feel.audio;
    const c = this._charge;
    const mine = this._humanCtrl(ev.by);
    const gain = mine ? 1 : dB(A.chargeOtherDb - A.chargeDb);
    if (ev.stage === 'start') {
      if (c.voice) c.voice.stop();
      c.by = ev.by;
      c.pf = Number.isFinite(ev.pf) ? ev.pf : 0;
      c.done = false;
      c.voice = this.play('charge_start', { ui: true, gain });
      // 상대 진영 깊숙이에서 모으면 관중이 부푼다 (F-10 1단계)
      const m = this.match;
      const p = m && m.players ? m.players[ev.by] : null;
      const T = p && m.teams ? m.teams[p.team] : null;
      if (T && p.x * T.dir >= BALANCE.field.halfLength * (1 - 2 * BALANCE.feel.crowdFx.chargeThird)) this.crowd.react('charge');
      return;
    }
    if (ev.stage === 'perfect') { this._ching(ev.by); return; }
    if (c.voice && c.by === ev.by) { c.voice.stop(); c.voice = null; }
    if (ev.stage === 'over') this.play('charge_over', { ui: true, gain });
    else if (ev.stage === 'auto') { this.play('charge_auto', { ui: true, gain }); c.done = true; }
    else if (ev.stage === 'cancel') { this.play('charge_cancel', { ui: true, gain }); c.done = true; }
  }

  _event(ev) {
    const at = () => this._pos(ev);
    switch (ev.type) {
      case 'whistle': if (WHISTLE[ev.kind] && !(ev.kind === 'kickoff' && this._passingKickoff()) && !(this.stands && this.stands.whistle(ev.kind))) this.play(WHISTLE[ev.kind], { gain: WHISTLE_GAIN }); if (ev.kind === 'half') { this._mo.buzz = false; this.voice.announce('half', { delay: 0.6 }); } break;
      case 'phase': if (ev.phase === 'fulltime' && this.match && this.match.period === 3 && !(this.match.golden && this.match.golden.judged)) this.play(WHISTLE.full, { gain: WHISTLE_GAIN }); break;      // 골든골로 끝난 경기: 종료 휘슬 사건이 따로 없다
      case 'clock':
        if (ev.kind === 'last') { this._mo.buzz = true; this.play('buzzer'); this.crowd.react('last', 1, ev.team); break; }      // 마지막 공격: 버저는 여기서 한 번 — 이어서 나간 슛의 'buzzer' 에서는 다시 울리지 않는다
        if (CLOCK[ev.kind] && !(ev.kind === 'buzzer' && this._mo.buzz)) this.play(CLOCK[ev.kind]);
        if (ev.kind === 'buzzer') { this._mo.buzz = false; this.crowd.react('chance'); }      // '버저비터!' 는 들어간 뒤에 외친다 (_goal)
        break;
      case 'kickoff': this._kickoff(ev); break;
      case 'golden': this._golden(ev); break;
      case 'swing': this.play(SWING[ev.kind] || 'swing_light', { ...at(), gain: BALANCE.feel.audio.swingGain }); if (ev.kind === 'slide') this.play('swing_slide', { ...at(), delay: 0.09, gain: BALANCE.feel.audio.slideHiss * (1 + this._up(9, ev.by)), pitch: 0.7 }); break;
      case 'whiff': this.play('whiff', { ...at(), gain: 0.8 }); break;
      case 'step': this._step(ev); break;
      case 'cutback': this.play('cutback', { ...at(), gain: 0.6 }); break;
      case 'jump': this.play('jump', { ...at(), gain: 0.7 }); break;
      case 'land': this.play(ev.hard ? 'land_hard' : 'land', at()); break;
      case 'dodge': if (!this._abilityNow(ev.by, 'start')) this.play(ev.kind === 'spin' ? 'spin' : 'dodge', at()); break;      // 기술은 제 소리를 낸다 (_ability)
      case 'combo': if (ev.count === 3) this.play('combo_3'); else if (ev.count === 5) this.play('combo_5'); break;
      case 'stun': if (ev.kind) this.play('stun_' + ev.kind, at()); break;
      case 'stunEnd': if (ev.broken) this.play('stun_break', at()); break;
      case 'gauge': this._gauge(ev); break;
      case 'specialDenied': if (this._humanTeam(this._teamOf(ev.by))) this.play('denied'); break;
      case 'special': this._special(ev, this.match); break;
      case 'specialResult': this._result(ev); break;
      case 'tackle': if (ev.result === 'clean' || ev.result === 'ball') this._tackle(ev); break;
      case 'lineClear': this._line(ev); break;
      case 'trap': if (ev.press) this._press(ev); break;
      case 'summon': if (ev.stage) this.play('summon_' + ev.stage, at()); break;
      case 'clash': this._clash(ev, this.match); break;
      case 'flight': this._flightEv(ev, this.match); break;
      case 'clashMash': this.play('clash_mash', { gain: 0.7, pitch: 1 + clamp(ev.count || 0, 0, 30) * 0.01 }); break;
      case 'gkPrompt': this._prompt(ev); break;
      case 'duel': if (ev.stage === 'start') { const card = splitCard(ev); if (card) this._special(card, this.match); this.play('duel', at()); this.voice.announce('duel', { delay: 0.15 }); } break;
      case 'entSpawn': this._entSpawn(ev); break;
      case 'entEnd': if (ev.reason === 'broken') this.play('ent_break', at()); break;
      case 'hazard': this._hazard(ev); break;
      // 슛의 기대와 결과(선방 · 골대 · 빗나감)의 관중 반응은 reactions.js → _crowdSink 가 낸다
      case 'shot':
        if (ev.kind === 'header' || ev.kind === 'diving') this._hat(ev);
        if (ev.style === 'chip') { this.play('chip', { ...at(), gain: 0.8 }); this.crowd.react('chip'); }
        else if (ev.style === 'knuckle' && !this._abilityNow(ev.by, 'start')) this.play('knuckle_flutter', { ...at(), delay: 0.08 });
        break;
      case 'pass': if (ev.kind === 'headerPass') this._hat(ev); break;
      case 'save': if (ev.kind === 'smother') this.play('smother', { ...at(), tier: 'B' }); if (ev.lone || ev.twice) this._bigSave(ev); break;
      case 'goal': this._goal(ev); break;
      case 'kick': if (this._charge.voice && this._charge.by === ev.by) { this._charge.voice.stop(); this._charge.voice = null; } break;
      case 'shotCharged': this._chargeEv(ev); break;
      case 'net': this.play('net_swish', { ...at(), gain: 0.6 + 0.4 * clamp((ev.speed || 0) / 20, 0, 1) }); break;
      case 'gkDive': this.play('gk_dive', { ...at(), gain: 0.8 }); break;
      case 'getup': this.play('getup', { ...at(), gain: 0.6, pitch: ev.mashed ? 1.12 : 1 }); break;
      case 'curve': if (!this._abilityNow(ev.by, 'start')) this.play('curve_whistle', { ...at(), gain: 0.6 + 0.4 * clamp(Math.abs(ev.top || 0), 0, 1) }); break;
      case 'loose': this.play('loose_pop', at()); this.crowd.react('loose'); break;
      case 'touch': this.play('touch', { x: ev.x, z: ev.z, gain: (this._humanCtrl(ev.by) ? 1 : 0.5) * (ev.sprint ? 1.2 : 1) * (1 + this._up(2, ev.by)) }); break;
      case 'edge': this.play('edge_riser', { ...at(), tier: 'A' }); break;
      case 'passAim': if (this._humanCtrl(ev.by) || this._humanSide() < 0) this.play('pass_aim', { ui: true, gain: this._humanCtrl(ev.by) ? 1 : 0.5 }); break;
      case 'oneTwo': this._oneTwoTick = ev.tick ?? (this.match ? this.match.tick : 0); this.play('one_two', { ui: true }); this.stinger('oneTwo'); break;
      case 'beat': if (ev.real !== false && !abilityWordNow(this.match, ev.by) && !this._abilitySaid(ev.by)) this.play('beat', { ...at(), tier: 'B' }); break;
      case 'ability': this._ability(ev); break;
      case 'knockdown': this._voice(ev.victim, 'hit'); break;
      case 'switchPlayer': if (ev.human >= 0 && !ev.auto) this.play('ui_switch', { ui: true }); break;
      case 'matchEnd': this._matchEnd(ev); break;
      default: break;
    }
  }

  _kickoff(ev) {
    if (ev.period === this._dir.period) return;
    this._dir.period = ev.period;
    this.crowd.react('kickoff');
    if (ev.period !== 3) this.voice.announce('kickoff', { delay: 0.2 });
  }

  _golden(ev) {
    if (ev.stage === 0) { this.voice.announce('golden', { delay: 0.5, force: true }); this.crowd.react('clash'); }
    else if (ev.stage === 4) this.voice.announce('judge', { delay: 0.3, force: true });
    else this.crowd.react('chance');
  }

  _step(ev) {
    const m = this.match;
    if (!m || !m.teams) return;
    const ctrl = m.teams.some((t) => t.ctrl === ev.by && t.human >= 0);
    const owner = m.ball && m.ball.owner === ev.by;
    if (!ctrl && !owner && !this._chaser(m, ev.by)) return;
    // 한 초에 아홉 걸음까지, 먼저 버리는 것은 쫓는 상대의 걸음이다
    const now = this.ac.currentTime, S = this._steps || (this._steps = []);
    while (S.length && S[0] < now - 1) S.shift();
    if (S.length >= (ctrl || owner ? 9 : 6)) return;
    S.push(now);
    const name = surfaceName('step', ev.surface || (this.pitch && this.pitch.look && this.pitch.look.surfaceSound));
    this.play(name, { x: ev.x, z: ev.z, gain: (ev.sprint ? 0.55 : 0.35) * (1 + 0.5 * this._up(7, ev.by)), pitch: 1 + 0.15 * this._up(7, ev.by) });
  }

  /** 공 4 m 안에서 공을 쫓는 가장 가까운 상대인가: 따라붙는 발소리가 들려야 급하다 */
  _chaser(m, by) {
    const b = m.ball, p = m.players[by];
    if (!b || !p || b.owner < 0 || m.players[b.owner].team === p.team) return false;
    const d = Math.hypot(p.x - b.x, p.z - b.z);
    if (d > 4) return false;
    for (const q of m.players) if (q.team === p.team && q.id !== p.id && Math.hypot(q.x - b.x, q.z - b.z) < d) return false;
    return true;
  }

  _gauge(ev) {
    const human = this._humanTeam(ev.team);
    const anyHuman = !!(this.match && this.match.teams && this.match.teams.some((t) => t.human >= 0));
    const gain = human ? 1 : anyHuman ? 0 : 0.4;
    if (gain <= 0) return;
    if (ev.spent) this.play('ki_spend', { gain });
    else if (ev.bar === 3) this.play('ki_full', { gain });
    else if (ev.bar === 1 || ev.bar === 2) this.play('ki_bar', { gain });
  }

  /** 컷인 소리의 '쾅'이 올 때(초) = 화면의 이름이 찍히는 박자. 갈래를 고르는 식 · 되풀이 기억은 ui/cutin_frame.js 와 같다 (data/cutin_rule.js) */
  _cutinBeat(ev, match) {
    const F = BALANCE.feel.cutin;
    const tick = match ? match.tick | 0 : 0;
    const used = this._cutUsed || (this._cutUsed = new Map());
    if (this._cutOf !== match || tick < this._cutTick) { used.clear(); this._cutOf = match; }
    this._cutTick = tick;
    const last = used.get(ev.id);
    used.set(ev.id, tick);
    const repeat = last !== undefined && tick - last < F.repeatSec * 60;
    const len = ev.len > 0 ? ev.len : (match && match.cine && match.cine.len) || 0;
    const opt = match && match.cfg && match.cfg.options ? match.cfg.options.cutin : null;
    const sp = ev.kind ? null : getSpecial(ev.id);
    const v = cutinVariant(F, BALANCE.special.cutin, ev, opt, ev.kind || (sp && sp.kind), len, repeat);
    return v ? cutinBeat(F, v, len) / 60 : -1;
  }

  _special(ev, match) {
    if (ev.phase === 'cutin') {
      const beat = this._cutinBeat(ev, match);
      if (beat < 0) return;                                                 // 그림 없이 지나가는 필살기 (보통 슛에 쓴 세이브 · 설정 '끔')
      if (!(ev.len > 0)) { this.play('cutin_in', { ui: true, beat, gain: 0.6 }); return; }      // 띠: 경기가 흐르므로 음악을 낮추지 않고 외치지도 않는다
      this.play(ev.split > 0 ? 'cutin_clash' : ev.ultimate ? 'cutin_ult' : 'cutin_in', { ui: true, beat });
      this.duck(DUCK.cutin, ev.len / 60 + 0.2);
      this._voice(ev.by, 'shout', Math.max(0.12, beat + 0.05), ev.id);      // 외침은 '쾅' 바로 뒤에: 겹치면 서로 묻힌다
    } else if (ev.phase === 'windup') {
      this.play(ev.kind === 'defense' ? 'sp_tell' : 'sp_windup', this._pos(ev));
    } else if (ev.phase === 'impact' && (!ev.victims || ev.victims.length === 0) && ev.what !== 'player') {
      this.play(elementName('sp_hit', specialElement(ev)), { ...this._pos(ev), gain: 0.8 });
    }
  }

  _clash(ev, match) {
    if (ev.stage === 'start') {
      const card = splitCard(ev);                                           // 두 영웅의 반반 그림: 맞부딪치는 소리와 막는 이의 외침
      if (card) this._special(card, match);
      if (card || !this._fly) this.play('clash_start', { ...this._pos(ev), tier: 'A' });      // 그림이 없으면 만남의 한 방(_meet)이 바로 온다
      this.duck(BALANCE.feel.audio.duck.clash[0], BALANCE.feel.audio.duck.clash[1]);
      this.voice.announce('clash', { delay: 0.1 });
      this.crowd.react('clash');
    } else if (ev.stage === 'result') {
      this._fly = null;
      const ring = ev.saveId || this._ringGk !== ev.gk ? '' : this._ring; this._ring = '';
      if (ev.result === 'goal') { if (ring === 'late') this.play('prompt_miss', { ui: true }); return; }      // 뚫은 슛은 골이 이어 말한다
      const side = this._humanSide(), foe = side >= 0 && this._teamOf(ev.gk) !== side;
      this._judged = match ? match.tick : 0;
      this.play(foe ? 'sp_lose' : 'sp_save', { ui: true, delay: 0.1, gain: foe ? 0.7 : 1 });
      if (ev.bare || (ring === 'bare' && !foe)) this.play('save_now', { ui: true, delay: 0.04, gain: foe ? 0.5 : 0.9 });      // 맨손으로 막았다 (specials/clash.js)
      if (CLASH_CALL[ev.result]) this.voice.announce(CLASH_CALL[ev.result], { delay: 0.35, force: true });
    }
  }

  /** 수비 필살기 · 특수 세이브의 결과 (PLAY3 2.8): 사람에게 좋은 일이면 오르고 나쁜 일이면 처진다. 알림의 색(ui/cuelook.js resultLook 의 good)과 같은 갈래다 */
  _result(ev) {
    if (ev.kind !== 'defense' && ev.kind !== 'save') return;       // 공격 필살기의 끝은 골 · 선방의 소리가 말한다
    if (ev.kind === 'save' && this._judged >= 0 && this.match && this.match.tick - this._judged >= 0 && this.match.tick - this._judged < VERDICT_HOLD) return;      // 격돌의 판정에서 이미 들려주었다
    const side = this._humanSide(), foe = side >= 0 && ev.team !== side;
    this.play(foe === !!ev.ok ? 'sp_lose' : ev.kind === 'save' ? 'sp_save' : 'sp_win', { ui: true, gain: foe ? 0.7 : 1 });
    // 수비 필살기가 통한 순간은 관중도 안다: 우리 것이면 "와!", 당했으면 "우"
    if (ev.kind === 'defense' && ev.ok && (!foe || this._humanTeam(1 - ev.team))) this.crowd.react(foe ? 'heavy' : 'steal');
  }

  _prompt(ev) {
    // 필살 슛 앞의 고리를 놓친 소리는 공이 닿은 결과가 골일 때만 낸다 (_clash). 빠른 일반 슛의 고리는 골키퍼가 막은 틱에 저절로 끝나므로 소리가 없다
    if (ev.stage === 'show') { this.play('prompt_show', { ui: true }); this._ring = ev.kind === 'normal' || !this._humanTeam(ev.team) ? '' : 'late'; this._ringGk = ev.gk; }
    else if (ev.stage === 'press') { this.play(PROMPT[ev.grade] || 'prompt_ok', { ui: true }); this._ring = ev.kind === 'bare' && ev.grade !== 'miss' ? 'bare' : ''; }
  }

  _entSpawn(ev) {
    // 계약과 다름: 9.6절의 entSpawn.type 이 사건의 type 과 부딪친다 — entType 을 먼저 보고, 없으면 match.ents 에서 찾는다
    let type = ev.entType;
    if (!type && this.match && this.match.ents) {
      const e = this.match.ents.find((x) => x.id === ev.ent);
      type = e ? e.type : null;
    }
    if (ENT_SOUND[type]) this.play(ENT_SOUND[type], this._pos(ev));
  }

  _hazard(ev) {
    if (ev.stage === 'warn') this.play('hazard_warn', { x: ev.x, z: ev.z, gain: 0.8 });
    else if (ev.stage === 'start' && HAZARD_START[ev.kind]) this.play(HAZARD_START[ev.kind], { x: ev.x, z: ev.z });
  }

  _goal(ev) {
    const D = BALANCE.feel.audio.duck.S;
    this.duck(D[0], D[1]);
    // 관중은 홈 팀(팀 0)의 편: 홈 팀 골이면 환호, 원정 팀 골이면 탄식, 자책골이면 야유 (reactions.js → _crowdSink)
    // 스팅어 (F-32): 골든골 > 역전골 > 연계 골(원투 뒤 5초 안 · 도움) > 골
    const s = ev.score;
    const t = ev.team;
    let sting = 'goal';
    if (ev.golden) sting = 'golden';
    else if (s && (t === 0 || t === 1) && this._trail[t] && s[t] === s[1 - t] + 1) sting = 'comeback';
    else if ((ev.tick ?? 0) - this._oneTwoTick < 300 && (ev.tick ?? 0) >= this._oneTwoTick) sting = 'combo';
    if (s && s[0] !== s[1]) this._trail[s[0] > s[1] ? 1 : 0] = true;
    if (!ev.own) this.stinger(sting);
    // 외침은 '골!!' 글자와 함께(공이 그물에 닿을 때), 넣은 영웅의 목소리는 화면이 그에게 넘어갈 때
    const G = BALANCE.match.goal;
    this.voice.announce(ev.own ? 'ownGoal' : this._timeUp() ? 'buzzer' : 'goal', { delay: G.bannerDelay / BALANCE.tickRate, force: true });
    if (!ev.own) this._voice(ev.scorer, 'goal', (G.netCamTicks + 22) / BALANCE.tickRate);
  }

  /** 시간이 다 된 뒤의 골 다음에 스쳐 가는 킥오프인가 (sim/rules.js lastGoal): 곧바로 종료 휘슬이 온다 — 킥오프 휘슬은 불지 않는다 */
  _passingKickoff() { return this._timeUp() && this.match.phaseLen <= 2 && this.match.phase === 'kickoff'; }

  /** 이 반의 시계가 0:00 에 닿았는가 */
  _timeUp() {
    const c = this.match && this.match.clock;
    return !!c && this.match.period !== 3 && c.limit > 0 && c.ticks >= c.limit;
  }

  _matchEnd(ev) {
    const side = this._humanSide();
    this.crowd.react('final');
    if (side < 0 || ev.winner === -1) this.voice.announce('full', { delay: 0.3, force: true });
    else this.voice.announce(ev.winner === side ? 'win' : 'lose', { delay: 0.3, force: true });
  }

  /** 영웅의 목소리: 파일이 있으면 그것, 없으면 대사의 음절을 따르는 합성 기합 (voice.js) */
  _voice(playerId, kind, delay = 0, specialId = null) {
    const m = this.match;
    const p = m && m.players && Number.isInteger(playerId) && playerId >= 0 ? m.players[playerId] : null;
    if (!p) return null;
    if (this.calls && kind !== 'shout' && this._file('stands/call_p1_oof')) { if (kind === 'hit') this.calls.oof(p); return null; }      // 도전 모드의 선수: 신음과 '됐다!' 는 calls.js
    const end = this.voice.hero(whoOf(m, p), kind, { key: playerId, delay, specialId });
    if (end && this.voice.line) this._spoken(this.voice.line, playerId);      // 녹음이 나왔다: 음악을 낮추고 자막에 알린다 (files.js)
    this.voice.line = null;
    return end;
  }
}

/** AudioSys 에 경기의 반쪽을 건다 (한 번) */
export function installMatchFx(AudioSys, Stands, Calls) {
  AudioSys.prototype._Stands = Stands;
  AudioSys.prototype._Calls = Calls;
  for (const k of Object.getOwnPropertyNames(MatchFx.prototype)) {
    if (k !== 'constructor') Object.defineProperty(AudioSys.prototype, k, { value: MatchFx.prototype[k], writable: true, configurable: true });
  }
}
