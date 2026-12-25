// src/audio/files.js — 소리 파일의 반쪽 (ARCHITECTURE 13.6 · 17.4절). 담당 audio.
//
// 받기 · 풀기 · 놓아주기, 파일 효과음, 합성 곡에서 파일 곡으로 넘겨주기, 영웅의 녹음 대사.
// 타이틀까지의 길에는 없다: 타이틀이 뜬 뒤(index.js loadFileAudio) 또는 경기를 읽어 들일 때(loadMatchAudio) 받아
// AudioSys · MusicPlayer · Voice 의 prototype 에 건다. 걸리기 전과 파일이 아직 없는 동안에는 모두 합성음이 낸다.
//
// 기다리지 않는다: load 는 받을 목록만 넘기고 곧 돌아온다. 타격음 → 경기 곡 → 목소리 → 나머지 차례로 뒤에서 받아 풀고,
// 이미 다 온 것부터 그 순간의 다음 소리에서 파일로 바뀐다. 짧은 소리는 묶음(assets/audio/pack)으로 온다: 낱개 파일이 목록에 있으면 그것이 이긴다. 끝 곡(골든골 · 승리 · 패배)은 받아만 두었다가 막판에 푼다 (메모리).

import { BALANCE, getHero, getSpecial } from '../data/index.js';
import { SFX_NAMES, renderSfx } from './sfx.js';
import { clamp, dbToGain } from './mixer.js';
import { DRUM, TRACK_LEVEL, SUNG, stepSeconds } from './music.js';

// ── 표: 파일에서 잰 값 (tools/pipeline/ready/stage2b 의 sounds.json · music.json). 파일을 바꾸면 다시 잰다 ──

/** 파일의 '쾅'이 있는 자리 (초) */
const HIT_AT = Object.freeze({ cutin_in: 0.183, cutin_ult: 0.317, cutin_clash: 0.116 });
/** 박자에 맞추는 파일은 높낮이를 흔들지 않는다 (흔들면 '쾅'의 자리도 움직인다) */
const STEADY = new Set([...Object.keys(HIT_AT), 'cross_drop']);
const HEAVY = /^(hit|shot|kick)_/;
/** 맨 앞에 서는 소리: 몸 · 공 · 골키퍼 · 필살기의 '맞는 순간'. 파일은 합성보다 평균 1 dB 작게 다듬어져 있어 조금 올린다 (약한 타격도 예전 합성보다 작아지지 않게) */
const FRONT = /^(hit|shot|kick|head_shot|tackle_clean|steal|block|gk_block|parry|catch|post|body_fall|clash|sp_hit|sp_launch|sp_imp)/;
const FRONT_GAIN = 1.2;          // +1.6 dB

/** 녹음 곡의 박자와 조성: bpm = 똑딱의 박, lead = 첫 박이 파일에서 오는 자리(초), root · scale = 스팅어의 조. 합성 곡의 값은 music.js TRACKS */
export const FILE_TRACKS = Object.freeze({
  menu: { bpm: 127, lead: 0.014, root: 50, scale: 'gung' },          // 라장조
  match_a: { bpm: 140, lead: 0.014, root: 40, scale: 'gyemyeon' },   // 마단조
  golden: { bpm: 156, lead: 0.014, root: 41, scale: 'gyemyeon' },    // 바단조
  victory: { bpm: 0, lead: 0, root: 50, scale: 'gung' },
  defeat: { bpm: 0, lead: 0, root: 40, scale: 'gyemyeon' },
  town: { bpm: 126, lead: 0.742, root: 50, scale: 'gung' },          // 라장조 (부르는 노래의 박자: stands_table.js TROT 와 같은 값)
  town_b: { bpm: 128, lead: 0.032, root: 43, scale: 'gung' },        // 사장조
  yard: { bpm: 126, lead: 0.742, root: 50, scale: 'gung', song: 'town' },
  yard_b: { bpm: 128, lead: 0.032, root: 43, scale: 'gung', song: 'town_b' },
});
const HARD_START = new Set(['match_a', 'match_b', 'match_c', 'match_d', 'golden', 'victory']);   // 첫 박이 센 곡: 서서히 키우지 않는다

const HALF_BAR = 8;              // 넘겨주는 줄: 합성 곡의 반 마디 (16분 여덟 칸)
const HAND_IN = 0.7;             // 초 — 파일이 다 커질 때까지
const VOICE_DUCK = -4;           // dB — 대사가 울리는 동안의 음악
const DIP = 0.4;                 // 강한 타격이 터지는 순간 울리던 대사를 이만큼으로 (−8 dB: mixer.js give 와 같다)
const DIP_SEC = 0.26;
const LANES = 4;                 // 한꺼번에 받는 수
const FIRST = /^(hit|shot|kick|pass|swing|tackle|steal|body|block|post|net|gk|cutin|sp|goal|clash|head|trap|catch|parry|smother|cross|whiff)/;   // 먼저 받는 소리
const ONLY_SPECIAL = /^(sp_|cutin_|ent_|stun_|summon_|clash)/;      // 필살기에서만 나는 소리 (tools/audio/pack.mjs SPECIAL 과 같다)
const END_TRACKS = ['golden', 'victory', 'defeat'];
const ANN = ['goal', 'ownGoal', 'kickoff', 'golden', 'judge', 'clash', 'catch', 'parry', 'reflect', 'perfectReflect', 'buzzer', 'duel', 'half', 'full', 'win', 'lose'];
const MISSION = ['mission.done', 'mission.special'];      // 알림이 부르는 이름 (조리법은 sfx_career.js)
const LO = '#lo';                    // 같은 파일을 낮은 표본율로 푼 것의 열쇠
const SPEECH_RATE = 32000;           // 이웃의 말 · 부름 · 방송: 파일(40 kbps)에 12 kHz 위의 소리가 없다. 메모리가 덜 든다
const STAND_RATE = 24000;            // 함성 · 북 · 구호 · 응원가 · 장내 해설
const TROT_RATE = 22050;             // 스피커의 트로트: 어차피 4.2 kHz 위를 거른다
const SONG_RATE = 24000;             // 화면의 트로트 (두 갈래 그대로): 파일(64 kbps)에 12 kHz 위의 소리가 없다. 한 곡이 26 MB 에서 14 MB 로 준다
const SONG = /\/town(_b)?\.mp3$/;
const STANDS = /pack\/(town|town_more|region|pa|crowd_.|support|calls|voice_ann)\.mp3$/;
const PACK = (n) => 'audio/pack/' + n + '.mp3';
const PACKS = 'audio/packs.json';   // 짧은 소리의 묶음과 자르는 표 (tools/audio/pack.mjs)
const sfx = (n) => 'audio/sfx/' + n + '.mp3';
const voice = (n) => 'audio/voice/' + n + '.mp3';
const track = (id) => 'audio/music/' + id + '.mp3';

// ── AudioSys 의 것 ────────────────────────────────────────────────────────────

class FileSys {
  /**
   * 경기에서 쓸 파일의 목록을 세운다 (받기는 뒤에서 — 소리가 풀리기 전이면 풀릴 때). 목록에 있다고 적힌 것만: 모름 모드에서 404 를 내지 않는다.
   * 낱개가 있으면 그것을, 없으면 그 소리가 든 묶음을 받는다. 목소리의 묶음은 나라마다 하나라 두 나라의 것만 온다
   */
  async _planFiles(info) {
    const assets = this.ctx.assets;
    if (!assets || !info) return;
    for (const [p, b] of this._files) if (b === null) this._files.delete(p);       // 지난번에 받지 못한 것은 경기마다 한 번 더 받아 본다
    const pitch = info.pitch, st = this._stand, town = !!st.career && st.key <= 1, trot = this._yard && SUNG[this._yard].song;
    const packs = (assets.has(PACKS) === true && await assets.json(PACKS)) || { packs: {} };
    const inPack = new Map();
    for (const [p, k] of Object.entries(packs.packs)) if (assets.has(p) === true) for (const key of Object.keys(k.items)) inPack.set(key, p);
    this._packs = packs;
    this._findVariants(inPack.keys());
    const plain = !!st.career && !(info.specials && info.specials.length);      // 필살기가 없는 사람들의 경기: 그 묶음을 받지 않는다
    const sounds = (first) => SFX_NAMES.concat(MISSION).filter((n) => FIRST.test(n) === first && !(town && n.startsWith('whistle_')) && !(plain && ONLY_SPECIAL.test(n))).flatMap((n) => { const v = this._vars.get('sfx/' + n); return v ? v.keys : [sfx(n)]; });
    const mute = !!(this.ctx.settings && this.ctx.settings.crowdVoice === false);
    const whole = (names) => names.flatMap((n) => Object.keys((packs.packs[PACK(n)] || { items: {} }).items)).filter((k) => st.key === 6 || mute || !k.includes('/chant_'));      // 응원석의 묶음은 통째로 쓴다. 낱말 없는 응원가는 부를 때만
    const list = sounds(true);
    this._lo = new Set();                       // 낮은 표본율로 푸는 곡: 운동장 스피커의 트로트 · 서포터스의 응원가
    this._soon = true;
    this._nextTrack = trot ? this._yard : pitch ? pitch.music : null;
    if (town) list.push(...whole(st.packs));
    if (trot) { this._lo.add(track(trot)); list.push(track(trot)); } else if (pitch && pitch.music) list.push(track(pitch.music));
    for (const sp of info.specials || []) if (sp && sp.id) list.push(voice('sp_' + sp.id));
    for (const id of info.heroIds || []) for (const k of ['shout', 'goal', 'hit']) list.push(voice(id + '_' + k));
    if (!town) list.push(...whole(st.packs));
    list.push(...sounds(false));
    if (!town) list.push(...ANN.map((k) => voice('ann_' + k)));
    const com = await import('../data/commentary.js').catch(() => null);
    if (com) for (const k of com.COMMENTARY_KEYS) list.push(voice('com_' + k));
    // 끝 곡: 도전 모드에는 골든골이 없고, 동네는 스피커의 노래가 끝까지 흐른다
    if (pitch && !trot) list.push(...END_TRACKS.filter((id) => id !== 'golden' || !st.career).map(track));
    if (pitch && pitch.ambience) list.push('audio/amb/' + pitch.ambience + '.mp3');
    for (const id of st.songs) { this._lo.add(track(id)); list.push(track(id)); }
    list.push(...whole(st.late));
    this._cuts = new Map();                     // 묶음 → 이 경기에서 쓸 소리들
    const keep = new Set();
    this._plan = [];
    for (const p of list) {
      const from = assets.has(p) === true ? p : inPack.get(p);
      if (!from || keep.has(p)) continue;
      keep.add(p);
      if (from === p) this._plan.push(p);
      else if (this._cuts.has(from)) this._cuts.get(from).push(p);
      else { this._cuts.set(from, [p]); this._plan.push(from); }
    }
    for (const p of this._files.keys()) if (/^audio\/(voice|stands)\//.test(p) && !keep.has(p)) this._files.delete(p);   // 지난 경기 영웅의 녹음 · 다른 구장의 응원석을 놓는다
    this._fetchPlan();
  }

  /** 세워 둔 목록을 받기 시작한다 (소리가 풀린 뒤) */
  _fetchPlan() {
    if (!this.ac || !this._plan) return;
    this._todo = this._plan.filter((p) => (this._cuts.get(p) || [this._lo.has(p) ? p + LO : p]).some((k) => !this._files.has(k)));
    this._plan = null;
    while ((this._lanes | 0) < LANES && this._todo.length > (this._lanes | 0)) { this._lanes = (this._lanes | 0) + 1; this._lane(); }
  }

  /** 같은 소리의 여러 녹음: <이름>.mp3 · <이름>_2.mp3 … → 이름마다 섞은 주머니 */
  _findVariants(keys) {
    const all = new Set(keys);
    this._vars = new Map();
    for (const key of all) {
      const m = /^audio\/(sfx\/.+)_([2-4])\.mp3$/.exec(key), base = m && 'audio/' + m[1] + '.mp3';
      if (!m || !all.has(base)) continue;
      const v = this._vars.get(m[1]) || { keys: [base], bag: [], last: null };
      v.keys.push(key);
      this._vars.set(m[1], v);
    }
  }

  /** 녹음이 셋 넘게 있는 소리인가: 높낮이를 덜 흔들어도 되풀이로 들리지 않는다 */
  _many(name) { const v = this._vars && this._vars.get('sfx/' + name); return !!v && v.keys.length > 2; }

  /** 받아 푼 파일 → AudioBuffer | null. 녹음이 여럿이면 섞은 주머니에서 하나씩 꺼낸다: 다 나오기 전에는 되풀이되지 않고, 다시 섞은 첫 장은 방금 낸 것이 아니다 */
  _file(rel) {
    const v = this._vars && this._vars.get(rel);
    let key = 'audio/' + rel + '.mp3';
    if (v && rel === 'sfx/swing_slide') key = v.keys[/dirt|sand|dust/.test((this.pitch && this.pitch.look && this.pitch.look.surfaceSound) || '') ? 0 : 1];      // 이것은 땅으로 고른다: 흙 · 잔디
    else if (v) {
      if (!v.bag.length) {
        v.bag = v.keys.slice();
        for (let i = v.bag.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [v.bag[i], v.bag[j]] = [v.bag[j], v.bag[i]]; }
        if (v.bag[v.bag.length - 1] === v.last) v.bag.unshift(v.bag.pop());
      }
      key = v.last = v.bag.pop();
    }
    return this._files.get(key) || (v ? this._files.get(v.keys[0]) : null) || null;
  }

  /** 운동장 스피커의 노래(yard · yard_b)면 낮은 표본율로 푼 것 → Promise | null */
  _songOf(id) {
    const s = SUNG[id], p = s && s.song && track(s.song);
    if (!p || this.ctx.assets.has(p) !== true) return null;
    return this._loadFile(p, true);
  }

  /** 서포터스의 응원가: 풀려 있으면 그 버퍼 (아직이면 null — 부르지 않는다) */
  _songFile(id) { return this._files.get(track(id) + LO) || null; }

  /** 후반의 노래: 둘째 트로트를 이미 받아 두었으면(상점 · 이긴 날에 흐른다) 그것으로 바꾼다 */
  _trotSwap() {
    if (this._want.music !== 'yard' || !this._here.has(track('town_b'))) return;
    this._yard = 'yard_b';
    this.music('yard_b', { fade: 1.2, from: 45 });
  }

  /** 소리를 rate 로 푸는 곳. 없는 브라우저면 null (제 표본율로) */
  _decoder(rate) {
    const A = globalThis.OfflineAudioContext, all = this._decs || (this._decs = {});
    if (all[rate] === undefined) { try { all[rate] = A ? new A(1, 1, rate) : null; } catch { all[rate] = null; } }
    return all[rate];
  }

  async _lane() {
    while (this.ac && this._todo.length) {
      const p = this._todo.shift();
      if (this._cuts.has(p)) await this._loadPack(p); else if (END_TRACKS.some((id) => p === track(id))) { if (await this.ctx.assets.buffer(p)) this._here.add(p); } else await this._loadFile(p, this._lo.has(p));
    }
    this._lanes--;
  }

  /**
   * 묶음 하나를 받아 풀고 이 경기에서 쓸 소리만 잘라 낱개의 이름으로 둔다 (나머지 코드는 묶음을 모른다). 큰 버퍼는 곧 놓인다.
   * 풀이마다 앞을 잘라 내는 길이와 표본율이 다르므로 맨 앞의 표시음을 찾아 자르는 자리를 옮긴다
   */
  async _loadPack(path) {
    const { rate, mark, packs } = this._packs;
    const { at, items } = packs[path];
    const want = this._cuts.get(path);
    const raw = await this.ctx.assets.buffer(path);
    if (!raw || !this.ac) return;
    try {
      const big = await ((STANDS.test(path) && this._decoder(/crowd_|support|voice_ann/.test(path) ? STAND_RATE : SPEECH_RATE)) || this.ac).decodeAudioData(raw.slice(0));
      const x = big.getChannelData(0);
      const r = big.sampleRate / rate;
      let k = 1;
      for (let i = 2; i < mark * r; i++) if (Math.abs(x[i]) > Math.abs(x[k])) k = i;
      const shift = k - at * r;
      if (!(Math.abs(x[k]) > 0.2) || Math.abs(shift) > 2600 * r) throw new Error('pack mark not found');
      let n = 0;
      for (const key of want) {
        if (this._files.has(key)) continue;
        if (++n % 12 === 0) { await new Promise((ok) => setTimeout(ok, 0)); if (!this.ac) return; }      // 자르기를 나누어 한다: 킥오프 무렵의 화면이 끊기지 않게
        const from = Math.max(0, Math.round(items[key][0] * r + shift));
        const cut = x.subarray(from, from + Math.round(items[key][1] * r));
        const buf = this.ac.createBuffer(1, Math.max(1, cut.length), big.sampleRate);
        buf.getChannelData(0).set(cut);
        this._files.set(key, buf);
      }
    } catch (err) {
      console.warn('[hk:audio] 소리 묶음을 풀지 못함', path, err);
      for (const key of want) if (!this._files.has(key)) this._files.set(key, null);
    }
  }

  /** 막판(마지막 1분 · 골든골): 끝 곡을 미리 풀어 둔다 */
  _endFiles() {
    for (const id of END_TRACKS) if (this._here.has(track(id))) this._loadFile(track(id));
  }

  /** → Promise<AudioBuffer|null>. near = 바이트는 와 있고 풀기만 남았다 (곡이 합성으로 먼저 시작하지 않고 조금 더 기다린다) */
  _loadFile(file, lo = false) {
    const path = lo ? file + LO : file;
    const cur = this._files.get(path);
    if (cur) return Promise.resolve(cur);
    if (cur === null || !this.ac || !this.ctx.assets) return Promise.resolve(null);
    const going = this._pending.get(path);
    if (going) return going;
    const p = this.ctx.assets.buffer(file).then((raw) => {
      if (!raw) { this._files.set(path, null); return null; }
      this._here.add(file);
      return this.ac ? this._decode(path, raw) : null;
    }).finally(() => { this._pending.delete(path); });
    p.near = this._here.has(file);
    this._pending.set(path, p);
    return p;
  }

  _decode(path, raw) {
    const by = path.endsWith(LO) ? this._decoder(path.includes('/song_') ? STAND_RATE : TROT_RATE) : SONG.test(path) ? this._decoder(SONG_RATE) : null;
    return (by || this.ac).decodeAudioData(raw.slice(0)).then((buf) => {
      if (by && path.endsWith(LO) && this.ac) buf = this._mono(buf);
      this._files.set(path, buf);
      if (path.startsWith('audio/music/')) this._sweepMusic();      // 푸는 동안 다른 곡으로 바뀌었으면 도로 놓는다
      return buf;
    }, () => {
      console.warn('[hk:audio] 소리 파일을 풀지 못함', path);
      this._files.set(path, null);
      return null;
    });
  }

  /** 두 갈래를 하나로: 스피커의 노래와 관중석의 응원가는 어차피 한 자리에서 난다 (메모리가 반이다) */
  _mono(buf) {
    if (buf.numberOfChannels < 2) return buf;
    const one = this.ac.createBuffer(1, buf.length, buf.sampleRate), o = one.getChannelData(0), L = buf.getChannelData(0), R = buf.getChannelData(1);
    for (let i = 0; i < o.length; i++) o[i] = (L[i] + R[i]) * 0.5;
    return one;
  }

  /** 지금 곡과 이어질 곡(메뉴에서는 받아 둔 다음 경기의 곡) 말고는 푼 것을 놓는다: 메뉴 곡 하나가 35 MB 다 (바이트는 assets 가 갖고 있어 다시 풀기만 하면 된다) */
  _sweepMusic() {
    const id = this._want.music, home = !id || id === 'menu' || id === 'town' || id === 'town_b';
    if (!home) this._nextTrack = null;
    const keep = home ? [id, this._nextTrack] : id === 'victory' || id === 'defeat' ? [id, 'menu'] : [id, ...END_TRACKS];
    const paths = keep.map((x) => (SUNG[x] && SUNG[x].song ? track(SUNG[x].song) + LO : track(x)));
    if (this._soon) paths.push(...this._stand.songs.map((x) => track(x) + LO));      // 응원가는 받기 시작한 때부터 경기가 끝날 때까지 (곧바로 한 판 더 할 때도)
    for (const p of this._files.keys()) if (p.startsWith('audio/music/') && !paths.includes(p)) this._files.delete(p);
  }

  /** 푼 파일의 크기 (32비트 실수) → { files, mb, music, sfx, voice } — 시험 · audiolab */
  fileMemory() {
    const m = { files: 0, mb: 0, music: 0, sfx: 0, voice: 0, amb: 0, stands: 0 };
    for (const [p, b] of this._files) {
      if (!b) continue;
      const mb = b.length * b.numberOfChannels * 4 / 1048576;
      m.files++; m.mb += mb; m[p.split('/')[1]] += mb;
    }
    for (const k in m) m[k] = Math.round(m[k] * 100) / 100;
    return m;
  }

  /**
   * 파일 효과음 → 끝 시각. 파일은 한 가지 소리뿐이라, 세기(power)와 공 무게(body)를 크기 · 빠르기로 옮긴다: 셀수록 크고 낮다.
   */
  _fileSfx(file, name, t, pitch, out, opts) {
    const ac = this.ac;
    const power = Number.isFinite(opts.power) ? clamp(opts.power, 0, 1) : null;
    const rate = (STEADY.has(name) ? opts.pitch ?? 1 : pitch) * (power === null ? 1 : 1.04 - 0.08 * power) * (Number.isFinite(opts.body) ? Math.sqrt(clamp(opts.body, 0.7, 1.4)) : 1);
    const src = ac.createBufferSource();
    src.buffer = file;
    src.playbackRate.value = rate;
    // '쾅'의 자리(HIT_AT)를 화면의 박자(opts.beat)에 맞춘다: 늦으면 파일의 앞을 건너뛰고, 이르면 기다린다
    const lead = HIT_AT[name] !== undefined && Number.isFinite(opts.beat) ? HIT_AT[name] / rate - opts.beat : 0;
    const at = t + Math.max(0, -lead);
    const skip = Math.max(0, lead) * rate;
    const g = ac.createGain();
    const level = power === null ? 1 : 0.8 + 0.3 * power;
    if (skip > 0) { g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(level, at + 0.005); } else g.gain.value = level;
    src.connect(g).connect(out);
    if (FRONT.test(name)) out.gain.value *= FRONT_GAIN;
    src.start(at, skip);
    if (opts.low > 0 || (power !== null && power >= 0.7 && HEAVY.test(name))) { const half = ac.createGain(); half.gain.value = 0.5; half.connect(out); renderSfx(ac, half, 'sub_thump', at, { pitch: 1, power: opts.power }); }   // 파일에도 낮은 층 (F-28). 새 녹음은 제 몸통이 있어 반만
    return at + (file.duration - skip) / rate;
  }

  /**
   * 녹음 대사가 나왔다: 필살기 · 골의 대사 동안 음악만 낮추고(타격 소리는 그대로 — index.js _pump 가 푼다),
   * bus 'voice:line' { player, heroId, kind, specialId, text, at, end } 로 자막(ui/subtitle.js)에 알린다. at · end 는 오디오 시계의 초.
   */
  _spoken(line, player) {
    if (line.special || line.kind === 'goal') { this._lineUntil = Math.max(this._lineUntil, line.end); this.mix.hold('voice', VOICE_DUCK); }
    if (this.ctx.bus) this.ctx.bus.emit('voice:line', { player, heroId: line.hero, kind: line.kind, specialId: line.special, text: line.text, at: line.at, end: line.end });
  }
}

// ── MusicPlayer 의 것 ─────────────────────────────────────────────────────────

class FileTracks {
  /**
   * 곡의 파일이 왔다. 아직 아무 소리도 나지 않았으면 파일로 바로 시작하고, 합성이 울리고 있으면 그 반 마디 줄에서 넘겨받는다:
   * 합성은 그 줄부터 새 음을 내지 않고 잦아들고, 파일은 첫 박을 그 줄에 맞춰 들어온다. 한 번 도는 곡(승리 · 패배)은 도중에 바꾸지 않는다.
   */
  _take(run, buf) {
    if (!buf || run.stopping || !this.ac || this.cur !== run || run.src) return;
    const now = this.ac.currentTime;
    if (run.n === 0) {
      run.loading = false;
      if (HARD_START.has(run.id)) { run.gain.gain.cancelScheduledValues(now); run.gain.gain.setValueAtTime(TRACK_LEVEL, now); }
      this._roll(run, buf, run.gain, now);
      return;
    }
    if (!run.spec.loop) return;
    let line = run.time;
    for (let n = run.n; n % HALF_BAR; n++) line += stepSeconds(run.spec, n, this.tempo);
    const g = this.ac.createGain();
    g.gain.setValueAtTime(TRACK_LEVEL * (HARD_START.has(run.id) ? 1 : 0.25), now);
    g.gain.setValueAtTime(TRACK_LEVEL * (HARD_START.has(run.id) ? 1 : 0.25), line);
    g.gain.linearRampToValueAtTime(TRACK_LEVEL, line + HAND_IN);
    g.connect((this.side && this.side[run.id]) || this.out);
    const next = { id: run.id, sung: run.sung, from: 0, spec: run.spec, gain: g, n: run.n, time: run.time, cut: Infinity, stopping: false, stopAt: Infinity, src: null, endAt: Infinity };
    this._roll(next, buf, g, Math.max(now, line - (FILE_TRACKS[run.id] ? FILE_TRACKS[run.id].lead : 0)));
    run.cut = line;                      // 여기부터 새 음 없음. 멈춘 것은 아니다: 줄에 닿기 전에 곡이 바뀌면 _fadeOut 이 함께 끈다
    run.stopAt = line + 1.5;
    run.gain.gain.setTargetAtTime(0.0001, line, 0.3);
    this.runs.push(next);
    this.cur = next;
  }

  /** 파일을 at 에 건다. pos = 파일의 어디쯤인가 (초) — 똑딱을 박에 맞춘다 */
  _roll(run, buf, out, at) {
    const src = this.ac.createBufferSource();
    src.buffer = buf;
    src.loop = run.spec.loop;
    src.connect(out);
    const from = run.from && run.from < buf.duration ? run.from : 0;
    src.start(at, from);
    Object.assign(run, { src, fileId: run.id, key: FILE_TRACKS[run.id] || null, base: 1, rate: 1, pos: from, posAt: at, beat: 0 });
    if (!run.spec.loop) run.endAt = at + buf.duration + 0.2;
  }

  /** 파일로 도는 곡: 빠르기(재생 속도)와 마지막 10초의 똑딱. 세기(intensity) 층은 파일에 없다 */
  _follow(r, now) {
    if (now > r.posAt) { r.pos += (now - r.posAt) * r.rate; r.posAt = now; }
    if (r.sung) return;                  // 부르는 노래는 빠르기를 바꾸지 않고 똑딱도 얹지 않는다
    const rate = r === this.cur ? r.base * this.tempo : r.rate;
    if (Math.abs(rate - r.rate) > 0.0005) { r.rate = rate; r.src.playbackRate.setValueAtTime(rate, now); }
    const f = r.key;
    if (!f || !f.bpm || r !== this.cur || r.stopping) return;
    const beat = 60 / f.bpm;
    const next = Math.ceil((r.pos - f.lead) / beat);          // 똑딱이 꺼져 있던 박은 몰아 내지 않는다
    if (r.beat < next) r.beat = next;
    for (;;) {
      const at = now + (f.lead + r.beat * beat - r.pos) / r.rate;
      if (at >= now + 0.12) break;
      if (this.urgency > 0) DRUM.tak(this.ac, r.gain, at, 0.4 + 0.5 * this.urgency);
      r.beat++;
    }
  }
}

// ── Voice 의 것 ───────────────────────────────────────────────────────────────

class FileVoice {
  /**
   * 영웅의 녹음: 골 · 필살기 대사는 그 선수가 내던 소리를 0.06초에 지우고 나오고, 맞는 소리는 대사를 끊지 않는다 → 끝 시각 | null.
   * 나온 대사는 this.line 에 남는다 (자막). 글은 명단의 것 그대로다: 필살기는 special.quote, 나머지는 hero.voice[kind]
   */
  _heroFile(buf, at, key, kind, heroId, sp) {
    const old = this._lines.get(key);
    if (old && old.end > at) {
      if (kind === 'hit') return null;
      old.gain.gain.cancelScheduledValues(at);
      old.gain.gain.setTargetAtTime(0, at, 0.02);
      old.cut = true;
    }
    const end = this._playFile(buf, at);
    this._lines.set(key, { end, gain: this._lastGain, kind, cut: false });
    const special = sp && this.file('voice/sp_' + sp.id) === buf ? sp : null;
    const hero = this.getHero(heroId);
    this.line = { hero: heroId, kind, special: special ? special.id : null, text: special ? special.quote : hero && hero.voice && hero.voice[kind], at, end };
    return end;
  }

  /** 큰 타격이 터진다: 울리고 있는 녹음 대사를 그 순간만 한 걸음 물린다 — 타격이 늘 앞에 선다 (matchfx.js _feel) */
  dip() {
    const now = this.ac.currentTime;
    for (const l of this._lines.values()) {
      if (l.cut || l.end <= now) continue;
      const g = l.gain.gain;
      g.cancelScheduledValues(now);
      g.setTargetAtTime(DIP, now, 0.008);
      g.setTargetAtTime(1, now + DIP_SEC, 0.07);
    }
  }
}

/** AudioSys · MusicPlayer · Voice 에 파일의 반쪽을 건다 (한 번) */
export function installFiles(AudioSys, MusicPlayer, Voice) {
  for (const [to, from] of [[AudioSys, FileSys], [MusicPlayer, FileTracks], [Voice, FileVoice]]) {
    for (const k of Object.getOwnPropertyNames(from.prototype)) {
      if (k !== 'constructor') Object.defineProperty(to.prototype, k, { value: from.prototype[k], writable: true, configurable: true });
    }
  }
  return true;
}
