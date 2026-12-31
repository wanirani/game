// src/scenes/audiolab.js — 소리 실험실 (ARCHITECTURE 16.2절). 담당 audio.
//# allFunctionsCalledOnLoad
// 화면의 단추로 음악 · 관중 · 배경음 · 해설 · 영웅 목소리 · 효과음(분류별) · 믹서를 하나씩 틀어 본다.
// 화면을 처음 누를 때 main.js 가 잠금을 풀고, 단추도 사용자 동작 안에서 unlock() 을 한 번 더 부른다.
// check() 는 잠금 없이 OfflineAudioContext 로 모든 소리를 그려 NaN · 무음(최대 < 0.001) · 넘침(최대 > 1.0)을 센다. 소리 파일도 모두 풀어 같은 것과 첫 소리가 늦지 않은지 본다.
// 실험실의 소리는 처음에는 합성음이다. '파일 받기' 를 누르면 그때부터 파일로 난다 (경기와 같은 길 — audio/files.js).
// 조작판 글자는 만드는 사람용이라 한국어로 직접 쓴다 (16.2절의 예외).

import { listHeroes, heroSpecials, listPitches, getPitch, getSpecial, getHero } from '../data/index.js';
import { SFX_NAMES, analyzeSfx, renderSfx, IMPACTS, loadMatchSfx } from '../audio/sfx.js';
import { MUSIC_IDS, TRACKS, renderMusic, stepSeconds, STINGER_IDS, renderStinger } from '../audio/music.js';
import { loadMatchAudio } from '../audio/index.js';
import { Crowd, AMBIENCE } from '../audio/crowd.js';
import { Voice, ANNOUNCER, ANNOUNCER_KEYS } from '../audio/voice.js';
import { Mixer, readVolumes } from '../audio/mixer.js';

const SILENT = 0.001;
const OVER = 1.0;
const RATE = 24000;
const BATCH = 6;

const MUSIC_LABEL = {
  menu: '메뉴', match_a: '경기 A 열혈', match_b: '경기 B 타악', match_c: '경기 C 경쾌', match_d: '경기 D 신비',
  golden: '골든골 긴장', victory: '승리', defeat: '패배',
};
const REACTIONS = [
  ['goal', '골 환호'], ['awayGoal', '원정 골'], ['ownGoal', '자책골 야유'], ['chance', '기회'], ['miss', '빗나감'], ['save', '선방'],
  ['post', '골대'], ['heavy', '강타'], ['special', '필살기'], ['ultimate', '궁극기'], ['clash', '격돌'], ['kickoff', '킥오프'], ['final', '종료'],
  // 두 단계 반응 (FEEL_SPEC F-10): 기대 → 결과
  ['hope', '기대'], ['edge', '숨죽임'], ['charge', '슛 모으기'], ['nearMiss', '아슬아슬'], ['catch', '잡음'], ['parry', '쳐냄'], ['superSave', '슈퍼 세이브'],
  ['block', '몸으로 막음'], ['settle', '가라앉음'], ['chip', '칩슛'], ['loose', '흐른 공'],
];
/** 스팅어 (FEEL_SPEC F-32) */
const STINGER_LABEL = { perfect: '강슛', save: '슈퍼 세이브', post: '골대', comeback: '역전골', combo: '연계 골', oneTwo: '원투', goal: '골', golden: '골든골' };
const SFX_GROUPS = [
  ['슛 게이지, 연계', /^(charge_|one_two|pass_aim|edge_|beat)/],
  ['타격, 휘두름', /^(hit_|swing_|whiff|counter|block|steal|tackle|barge|knock|combo_|stun_|dodge|spin|perfect|body_|getup|sub_)/],
  ['공, 발', /^(kick_|shot_|pass_|chip|head|touch|loose_|curve_|knuckle_|near_|trap|header|volley|bounce_|step_|post|net|fence|land|jump|cutback)/],
  ['필살기, 격돌', /^(sp_|cutin_|clash_|summon_|denied|ki_|duel)/],
  ['골키퍼', /^(gk_|prompt_|catch|parry|save|smother)/],
  ['개체, 해저드', /^(ent_|hazard_)/],
  ['심판, 시계', /^(whistle_|count_|buzzer|goal_horn)/],
  ['관중', /^crowd_/],
  ['화면', /^ui_/],
];
const HERO_KINDS = [['shout', '기합'], ['goal', '골'], ['hit', '맞음']];

// ── 재기 ──────────────────────────────────────────────────────────────────────

/** AudioBuffer → { peak, rms, nan }. from · to 는 초 (없으면 전부) */
export function measureBuffer(buf, from = 0, to = Infinity) {
  let peak = 0;
  let sum = 0;
  let nan = 0;
  let n = 0;
  const a = Math.max(0, Math.floor(from * buf.sampleRate));
  const b = Math.min(buf.length, Math.ceil(Math.min(to, buf.duration) * buf.sampleRate));
  for (let c = 0; c < buf.numberOfChannels; c++) {
    const d = buf.getChannelData(c);
    for (let i = a; i < b; i++) {
      const v = d[i];
      if (!Number.isFinite(v)) { nan++; continue; }
      const x = v < 0 ? -v : v;
      if (x > peak) peak = x;
      sum += v * v;
      n++;
    }
  }
  return { peak, rms: n ? Math.sqrt(sum / n) : 0, nan };
}

function offlineCtor() {
  return globalThis.OfflineAudioContext || globalThis.webkitOfflineAudioContext || null;
}

/** build(ac, out) 를 오프라인으로 그린다 → AudioBuffer */
async function renderOffline(seconds, build, channels = 2) {
  const Offline = offlineCtor();
  const ac = new Offline(channels, Math.ceil(seconds * RATE), RATE);
  build(ac, ac.destination);
  return ac.startRendering();
}

/** 잰 값 → LabCheck 항목. expect: 'sound' (기본) | 'silent' */
function verdict(name, m, expect = 'sound', note = '') {
  const silent = m.peak < SILENT;
  const over = m.peak > OVER;
  const ok = m.nan === 0 && !over && (expect === 'silent' ? silent : !silent);
  const why = [m.nan ? 'NaN ' + m.nan : '', over ? '넘침' : '', expect !== 'silent' && silent ? '무음' : '', expect === 'silent' && !silent ? '소리가 남' : ''].filter(Boolean).join(', ');
  return {
    name, ok, value: Math.round(m.peak * 10000) / 10000, limit: expect === 'silent' ? '< ' + SILENT : SILENT + ' ~ ' + OVER,
    skipped: false, note: [note, why, 'rms ' + (Math.round(m.rms * 10000) / 10000)].filter(Boolean).join('; '),
    nan: m.nan, silent: expect !== 'silent' && silent, over,
  };
}

function failItem(name, err) {
  return { name, ok: false, value: null, limit: SILENT + ' ~ ' + OVER, skipped: false, note: '예외: ' + String(err && err.message ? err.message : err), nan: 0, silent: false, over: false, error: true };
}

/** 오프라인 효과음: 관중 반응이 부르는 play() 를 흉내 낸다 */
function offlinePlay(ac, out) {
  return (name, o = {}) => {
    const g = ac.createGain();
    g.gain.value = Number.isFinite(o.gain) ? o.gain : 1;
    g.connect(out);
    return renderSfx(ac, g, name, Math.max(0, o.delay || 0), { pitch: o.pitch || 1 });
  };
}

const NOW_SFX = /^(hit|shot|kick|pass|block|gk_block|steal|tackle_clean|parry|catch|sp_hit|sp_launch|sp_imp|clash$|post)/;   // 누르는 순간 · 맞는 순간의 소리
const NOW_SEC = 0.03;

/** 목록에 있는 소리 파일의 경로 */
function listedFiles(assets) {
  if (!assets || typeof assets.has !== 'function') return [];
  const paths = [...SFX_NAMES.map((n) => 'audio/sfx/' + n), ...MUSIC_IDS.map((id) => 'audio/music/' + id), ...ANNOUNCER_KEYS.map((k) => 'audio/voice/ann_' + k)];
  for (const h of listHeroes()) {
    for (const [kind] of HERO_KINDS) paths.push('audio/voice/' + h.id + '_' + kind);
    for (const s of Object.values(heroSpecials(h.id))) if (s && s.id) paths.push('audio/voice/sp_' + s.id);
  }
  return [...new Set(paths)].map((p) => p + '.mp3').filter((p) => assets.has(p) === true);
}

async function checkFile(path, assets) {
  const Offline = offlineCtor();
  const buf = await new Offline(1, 1, 44100).decodeAudioData((await assets.buffer(path)).slice(0));
  const item = verdict('file:' + path, measureBuffer(buf), 'sound', buf.duration.toFixed(2) + '초');
  if (NOW_SFX.test(path.split('/').pop())) {
    const d = buf.getChannelData(0);
    const half = item.value / 2;
    const at = d.findIndex((v) => Math.abs(v) >= half) / buf.sampleRate;
    item.note += '; 꼭짓점의 절반까지 ' + Math.round(at * 1000) + ' ms';
    if (!(at <= NOW_SEC)) { item.ok = false; item.note += ' (늦음)'; }
  }
  return item;
}

/** 검사할 일 목록 → [{ name, run() → Promise<item> }] */
function checkJobs(text, assets) {
  const jobs = [];
  const add = (name, run) => jobs.push({ name, run });
  for (const p of listedFiles(assets)) add('file:' + p, () => checkFile(p, assets));

  // 효과음: 조리법마다 0.5초 (16.2절)
  for (const name of SFX_NAMES) {
    add('sfx:' + name, async () => {
      const r = await analyzeSfx(name, { seconds: 0.5 });
      const item = verdict('sfx:' + name, { peak: r.peak, rms: r.rms, nan: r.nan });
      if (!(r.end > 0)) { item.ok = false; item.note = '끝 시각이 없음; ' + item.note; }
      return item;
    });
  }

  // 음악: 곡마다 기본 세기 + (도는 곡은) 가장 센 모습 — 마지막 10초의 다급함, 빠르기 1.12, 채움 마디부터
  for (const id of MUSIC_IDS) {
    const spec = TRACKS[id];
    const barSec = Array.from({ length: 16 }, (_, n) => stepSeconds(spec, n, 1)).reduce((a, b) => a + b, 0);
    const whole = spec.loop ? Math.min(6, barSec * 2) : barSec * spec.bars + 2.2;
    add('music:' + id, async () => measureAt('music:' + id, await renderOffline(whole, (ac, out) => renderMusic(ac, out, id, { seconds: whole }))));
    if (spec.loop) {
      add('music:' + id + ':hot', async () => measureAt('music:' + id + ':hot',
        await renderOffline(4, (ac, out) => renderMusic(ac, out, id, { seconds: 4, intensity: 1, urgency: 1, tempo: 1.12, startBar: 3 })), 'sound', 'intensity 1, urgency 1, tempo 1.12'));
    }
  }

  // 배경음: 경기장 배경음 id 마다 (파일이 없을 때의 합성 바닥)
  for (const id of Object.keys(AMBIENCE)) {
    add('amb:' + id, async () => measureAt('amb:' + id, await renderOffline(3, (ac, out) => {
      const c = new Crowd({ ac, out, play: offlinePlay(ac, out) });
      c.ambience(id);
    }), 'sound', '', 1));
  }

  // 관중: 경기장마다 긴장 높은 바닥 + 골 반응 (관중 없는 경기장은 배경음만)
  for (const p of listPitches()) {
    add('crowd:' + p.id, async () => measureAt('crowd:' + p.id, await renderOffline(4, (ac, out) => {
      const c = new Crowd({ ac, out, play: offlinePlay(ac, out) });
      c.setPitch(getPitch(p.id));
      c.setTension(0.85);
      c.update(true);
      c.react('goal');
      c.pump(4);
    }), 'sound', p.look && p.look.crowd ? 'crowd' : 'no crowd'));
  }
  // 관중의 반응 하나씩 (잔디 경기장)
  for (const [kind] of REACTIONS) {
    add('crowd:react:' + kind, async () => measureAt('crowd:react:' + kind, await renderOffline(3, (ac, out) => {
      const c = new Crowd({ ac, out, play: offlinePlay(ac, out) });
      c.setPitch(getPitch('grass'));
      c.react(kind);
      c.pump(3);
    })));
  }

  // 관중 없는 경기장: 같은 반응이 그 경기장의 소리(무전 · 북 · 분화)로 난다 (F-10)
  for (const p of listPitches()) {
    if (p.look && p.look.crowd) continue;
    for (const kind of ['hope', 'miss', 'catch', 'goal']) {
      add('crowd:alt:' + p.id + ':' + kind, async () => measureAt('crowd:alt:' + p.id + ':' + kind, await renderOffline(3, (ac, out) => {
        const c = new Crowd({ ac, out, play: offlinePlay(ac, out) });
        c.setPitch(getPitch(p.id));
        c.react(kind);
        c.pump(3);
      })));
    }
  }
  // 막판의 박자 박수 (F-19)
  add('crowd:late', async () => measureAt('crowd:late', await renderOffline(3, (ac, out) => {
    const c = new Crowd({ ac, out, play: offlinePlay(ac, out) });
    c.setPitch(getPitch('grass'));
    c.setLate(true);
    c.update(true);
    c.pump(3);
  })));
  // 스팅어 (F-32): 경기 곡과 골든골 곡의 조성으로
  for (const kind of STINGER_IDS) {
    for (const track of ['match_a', 'golden']) {
      add('stinger:' + kind + ':' + track, async () => {
        let end = 0;
        const item = measureAt('stinger:' + kind + ':' + track, await renderOffline(3, (ac, out) => { end = renderStinger(ac, out, kind, track, 0.05, 1); }));
        if (!(end > 0)) { item.ok = false; item.note = '끝 시각이 없음; ' + item.note; }
        return item;
      });
    }
  }

  // 해설: text.js 의 글자로
  for (const key of ANNOUNCER_KEYS) {
    const line = text(ANNOUNCER[key].text);
    if (!line) {
      add('voice:ann:' + key, async () => ({ name: 'voice:ann:' + key, ok: true, value: null, limit: null, skipped: true, note: 'text.js 글자 없음 (ui 없음)', nan: 0, silent: false, over: false }));
      continue;
    }
    add('voice:ann:' + key, async () => measureAt('voice:ann:' + key, await renderOffline(2.4, (ac, out) => {
      const v = new Voice({ ac, out, text });
      v.announce(key, { force: true });
    }), 'sound', line, 0, 1));
  }

  // 영웅의 목소리 (40명 x 기합 · 골 · 맞음) + 필살기 이름 외침 104
  for (const h of listHeroes()) {
    for (const [kind] of HERO_KINDS) {
      add('voice:' + h.id + ':' + kind, async () => measureAt('voice:' + h.id + ':' + kind, await renderOffline(1.6, (ac, out) => {
        new Voice({ ac, out, hero: getHero }).hero(h.id, kind);
      }), 'sound', (h.voice && h.voice[kind]) || '', 0, 1));
    }
    const sp = heroSpecials(h.id);
    for (const slot of ['shot', 'dribble', 'defense', 'save', 'ultimate']) {
      const s = sp[slot];
      if (!s) continue;
      add('voice:sp:' + s.id, async () => measureAt('voice:sp:' + s.id, await renderOffline(1.4, (ac, out) => {
        new Voice({ ac, out, hero: getHero, special: getSpecial }).hero(h.id, 'shout', { specialId: s.id });
      }), 'sound', s.name, 0, 1));
    }
  }

  // 믹서: 모든 버스를 끝까지 올리고 가장 시끄러운 순간을 겹친다 → 리미터 뒤에서도 1.0 을 넘지 않는가
  add('mix:full', async () => measureAt('mix:full', await renderOffline(3.5, (ac, out) => {
    const mix = new Mixer(ac, { volumes: { music: 1, sfx: 1, crowd: 1, voice: 1 }, destination: out });
    renderMusic(ac, mix.input.music, 'golden', { seconds: 3.5, intensity: 1, urgency: 1, tempo: 1.12 });
    const crowd = new Crowd({ ac, out: mix.input.crowd, play: offlinePlay(ac, mix.input.crowd) });
    crowd.setPitch(getPitch('palace'));
    crowd.setTension(1);
    crowd.react('goal');
    crowd.pump(3.5);
    for (let i = 0; i < 6; i++) renderSfx(ac, mix.input.world, i % 2 ? 'hit_heavy' : 'kick_perfect', 0.5 + i * 0.01, { pitch: 1 });
    for (const imp of IMPACTS) renderSfx(ac, mix.input.world, 'sp_imp_' + imp, 0.6, { pitch: 1 });
    renderSfx(ac, mix.input.world, 'sp_hit_fire', 0.6, { pitch: 1 });
    renderSfx(ac, mix.input.world, 'whistle_goal', 0.7, { pitch: 1 });
    renderSfx(ac, mix.input.ui, 'cutin_ult', 0.4, { pitch: 1 });
    new Voice({ ac, out: mix.input.voice, text }).announce('goal', { force: true, delay: 0.6 });
  }), 'sound', 'all buses at 1.0, goal + 6 heavy hits + impacts'));

  add('mix:muted', async () => measureAt('mix:muted', await renderOffline(1.5, (ac, out) => {
    const mix = new Mixer(ac, { volumes: { music: 1, sfx: 1, crowd: 1, voice: 1 }, muted: true, destination: out });
    renderMusic(ac, mix.input.music, 'match_a', { seconds: 1.5 });
    renderSfx(ac, mix.input.world, 'hit_heavy', 0.1, { pitch: 1 });
  }), 'silent', 'muted master: silence expected', 0.3));

  add('mix:zeroVolume', async () => measureAt('mix:zeroVolume', await renderOffline(1.5, (ac, out) => {
    const mix = new Mixer(ac, { volumes: { music: 0, sfx: 0, crowd: 0, voice: 0 }, destination: out });
    renderMusic(ac, mix.input.music, 'match_a', { seconds: 1.5 });
    renderSfx(ac, mix.input.world, 'hit_heavy', 0.1, { pitch: 1 });
  }), 'silent', 'all volumes 0: silence expected', 0.3));

  // 덕킹: 골의 -12 dB 가 음악을 실제로 낮추는가 (dB 차를 잰다)
  add('mix:duck', async () => {
    const play = (duck) => renderOffline(2, (ac, out) => {
      const mix = new Mixer(ac, { volumes: { music: 1, sfx: 1, crowd: 1, voice: 1 }, destination: out });
      renderMusic(ac, mix.input.music, 'match_a', { seconds: 2, intensity: 0.8 });
      if (duck) mix.duck(-12, 1.6);
    });
    const a = measureBuffer(await play(false), 0.4, 1.4);
    const b = measureBuffer(await play(true), 0.4, 1.4);
    const db = a.rms > 0 && b.rms > 0 ? 20 * Math.log10(a.rms / b.rms) : 0;
    const ok = a.nan === 0 && b.nan === 0 && db >= 6;
    return { name: 'mix:duck', ok, value: Math.round(db * 10) / 10, limit: '>= 6 dB', skipped: false, note: 'music rms drop under duck(-12, 1.6)', nan: a.nan + b.nan, silent: false, over: false };
  });
  return jobs;
}

function measureAt(name, buf, expect = 'sound', note = '', from = 0, to = Infinity) {
  return verdict(name, measureBuffer(buf, from, to), expect, note);
}

/** 오프라인 검사 전체 → LabCheck (+ counts). onProgress(done, total). assets 를 주면 소리 파일도 */
export async function runAudioCheck(text, onProgress, assets = null) {
  if (!offlineCtor()) return { ok: true, items: [], counts: { total: 0, nan: 0, silent: 0, clip: 0, failed: 0, skipped: 0 }, note: 'OfflineAudioContext 없음' };
  const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  await loadMatchSfx();   // 경기의 조리법 (경기를 받을 때 걸리는 것 — 실험실은 여기서 받는다)
  const jobs = checkJobs(text, assets);
  const items = [];
  for (let i = 0; i < jobs.length; i += BATCH) {
    const part = jobs.slice(i, i + BATCH);
    const done = await Promise.all(part.map((j) => j.run().catch((err) => failItem(j.name, err))));
    items.push(...done);
    if (onProgress) onProgress(items.length, jobs.length);
  }
  const counts = {
    total: items.length,
    nan: items.filter((x) => x.nan > 0).length,
    silent: items.filter((x) => x.silent).length,
    clip: items.filter((x) => x.over).length,
    failed: items.filter((x) => !x.skipped && !x.ok).length,
    skipped: items.filter((x) => x.skipped).length,
  };
  const ms = Math.round((typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0);
  return { ok: items.every((x) => x.skipped || x.ok), items, counts, ms };
}

// ── 화면 ──────────────────────────────────────────────────────────────────────

function el(tag, style, text) {
  const e = document.createElement(tag);
  if (style) Object.assign(e.style, style);
  if (text !== undefined && text !== null) e.textContent = text;
  return e;
}

const BTN = {
  font: 'inherit', color: 'inherit', background: 'rgba(255, 255, 255, 0.08)', border: '1px solid rgba(244, 239, 226, 0.22)',
  borderRadius: '3px', padding: '3px 7px', margin: '2px', cursor: 'pointer',
};
const BTN_ON = { background: 'rgba(232, 184, 74, 0.35)', borderColor: 'rgba(232, 184, 74, 0.9)' };

let session = null;

function createSession(ctx) {
  const p = ctx.params || {};
  const s = {
    done: false, resolve: null, root: null, offs: [], timer: 0, seq: 0, seqTimer: 0, paused: false,
    buttons: new Map(), status: null, stateLine: null, result: null, panel: null, checking: false,
    musicMods: { intensity: null, urgency: 0, tempo: 1 }, hero: null,
  };
  const promise = new Promise((res) => { s.resolve = res; });
  const itemIds = SFX_NAMES.concat(MUSIC_IDS);

  const audio = () => ctx.audio || null;
  loadMatchAudio();   // 경기의 반쪽(조리법 · 스팅어)을 받아 둔다 — 단추가 경기의 소리도 낸다
  const real = () => { const a = audio(); return !!(a && typeof a.info === 'function'); };

  /** text.js 의 글자 (열쇠를 그대로 돌려주면 없음) */
  function text(key) {
    const ui = ctx.ui;
    if (!ui || typeof ui.t !== 'function') return null;
    try { const v = ui.t(key); return typeof v === 'string' && v && v !== key ? v : null; } catch { return null; }
  }

  /** 소리를 켠 뒤 fn(audio). 단추는 사용자 동작 안이라 unlock 이 통한다 */
  function act(fn) {
    const a = audio();
    if (!a) return;
    const run = () => {
      try { fn(a); } catch (err) { ctx.debug.error('audio', err); }
      refresh();
    };
    if (a.unlocked) { run(); return; }
    Promise.resolve(typeof a.unlock === 'function' ? a.unlock() : false).then((ok) => {
      if (ok) run();
      else setStatus('소리를 켜지 못했습니다. 화면을 한 번 더 눌러 주세요.');
    }, () => setStatus('소리를 켜지 못했습니다.'));
  }

  function setStatus(msg) { if (s.status) s.status.textContent = msg; }

  function mark(id) {
    for (const [k, b] of s.buttons) Object.assign(b.style, k === id ? BTN_ON : { background: BTN.background, borderColor: 'rgba(244, 239, 226, 0.22)' });
  }

  function playItem(id) {
    lab.current = id;
    mark(id);
    if (s.panel) s.panel.set('item', id);
    act((a) => {
      if (MUSIC_IDS.includes(id)) {
        a.music(id, { fade: 0.6 });
        applyMusicMods(a);
      } else a.play(id, { gain: 1 });
    });
  }

  function applyMusicMods(a) {
    if (!a.tracks) return;
    a.tracks.setIntensity(s.musicMods.intensity);
    a.tracks.setUrgency(s.musicMods.urgency);
    a.tracks.setTempo(s.musicMods.tempo);
  }

  function playSequence(names) {
    s.seq++;
    const my = s.seq;
    clearTimeout(s.seqTimer);
    let i = 0;
    const next = () => {
      if (s.done || my !== s.seq || i >= names.length) return;
      playItem(names[i++]);
      s.seqTimer = setTimeout(next, 450);
    };
    next();
  }

  // ── 판 만들기 ──

  function section(parent, title) {
    const box = el('div', { margin: '0', fontSize: '12px', lineHeight: '1.45' });
    box.className = 'hk-panel';
    box.appendChild(el('div', null, title)).className = 'hk-panel-title';
    parent.appendChild(box);
    return box;
  }

  function row(parent, label) {
    const r = el('div', { flexWrap: 'wrap', justifyContent: 'flex-start' });
    r.className = 'hk-panel-row';
    if (label) r.appendChild(el('span', { minWidth: '4.5em', color: '#bfe3ff' }, label));
    parent.appendChild(r);
    return r;
  }

  function button(parent, label, onClick, id) {
    const b = el('button', BTN, label);
    b.type = 'button';
    b.addEventListener('click', onClick);
    if (id) s.buttons.set(id, b);
    parent.appendChild(b);
    return b;
  }

  function slider(parent, label, value, onInput, { min = 0, max = 1, step = 0.05 } = {}) {
    const r = row(parent, label);
    const inp = el('input', { flex: '1', minWidth: '90px' });
    inp.type = 'range';
    inp.min = String(min);
    inp.max = String(max);
    inp.step = String(step);
    inp.value = String(value);
    const out = el('span', { minWidth: '3em', textAlign: 'right' }, String(value));
    inp.addEventListener('input', () => { const v = Number(inp.value); out.textContent = String(v); onInput(v); });
    r.appendChild(inp);
    r.appendChild(out);
    return { input: inp, out, set(v) { inp.value = String(v); out.textContent = String(v); } };
  }

  function select(parent, label, options, value, onChange) {
    const r = row(parent, label);
    const sel = el('select', { flex: '1', font: 'inherit', color: 'inherit', background: 'rgba(255,255,255,0.08)' });
    for (const [v, l] of options) {
      const o = el('option', null, l);
      o.value = v;
      if (v === value) o.selected = true;
      sel.appendChild(o);
    }
    sel.addEventListener('change', () => onChange(sel.value));
    r.appendChild(sel);
    return sel;
  }

  function build() {
    const root = el('div', {
      position: 'absolute', inset: '0', overflow: 'auto', padding: '14px 18px 24px', background: '#0b0e16',
      color: 'var(--hk-ink)', fontFamily: 'var(--font-body)', touchAction: 'pan-y',
    });
    root.dataset.lab = 'audiolab';
    const head = el('div', { display: 'flex', alignItems: 'baseline', gap: '14px', flexWrap: 'wrap', marginBottom: '10px' });
    head.appendChild(el('div', { fontSize: '22px', fontWeight: '700', color: 'var(--hk-accent)' }, '소리 실험실'));
    s.status = head.appendChild(el('div', { fontSize: '13px' }, ''));
    root.appendChild(head);
    s.stateLine = root.appendChild(el('div', { fontSize: '12px', color: '#bfe3ff', marginBottom: '10px', minHeight: '1.4em', fontFamily: 'ui-monospace, Menlo, Consolas, monospace' }, ''));
    const grid = el('div', { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(330px, 1fr))', gap: '10px', alignItems: 'start' });
    root.appendChild(grid);

    // 음악
    const mu = section(grid, '음악');
    const mr = row(mu);
    for (const id of MUSIC_IDS) button(mr, MUSIC_LABEL[id] || id, () => playItem(id), id);
    button(mr, '음악 끄기', () => act((a) => a.music(null)));
    slider(mu, '세기', 0.7, (v) => { s.musicMods.intensity = v; act(applyMusicMods); });
    slider(mu, '다급함', 0, (v) => { s.musicMods.urgency = v; act(applyMusicMods); });
    slider(mu, '빠르기', 1, (v) => { s.musicMods.tempo = v; act(applyMusicMods); }, { min: 0.8, max: 1.2, step: 0.02 });
    button(row(mu), '세기 기본값', () => { s.musicMods.intensity = null; act(applyMusicMods); });
    const st = row(mu, '스팅어');
    for (const kind of STINGER_IDS) button(st, STINGER_LABEL[kind] || kind, () => act((a) => { if (typeof a.stinger === 'function') a.stinger(kind); }));
    const lt = row(mu, '막판');
    button(lt, '박자 박수 켜기', () => act((a) => { if (a.crowd) a.crowd.setLate(true); }));
    button(lt, '끄기', () => act((a) => { if (a.crowd) a.crowd.setLate(false); }));

    // 관중 · 배경음
    const cr = section(grid, '관중과 배경음');
    const pr = row(cr, '경기장');
    for (const pt of listPitches()) button(pr, pt.name, () => act((a) => { if (a.crowd) { a.crowd.setPitch(getPitch(pt.id)); a.crowd.setTension(s.tension ?? 0.3); } }), 'pitch:' + pt.id);
    button(pr, '끄기', () => act((a) => { if (a.crowd) a.crowd.stop(); }));
    const rr = row(cr, '반응');
    for (const [kind, label] of REACTIONS) button(rr, label, () => act((a) => { if (a.crowd) a.crowd.react(kind); }));
    s.tension = 0.3;
    slider(cr, '긴장', 0.3, (v) => { s.tension = v; act((a) => { if (a.crowd) { a.crowd.setTension(v); a.crowd.update(true); } }); });

    // 해설 · 영웅
    const vo = section(grid, '해설과 영웅 목소리');
    const ar = row(vo, '해설');
    for (const key of ANNOUNCER_KEYS) button(ar, text(ANNOUNCER[key].text) || key, () => act((a) => a.announce(key, { force: true })));
    const heroes = listHeroes();
    s.hero = heroes.length ? heroes[0].id : null;
    const spRow = { el: null };
    select(vo, '영웅', heroes.map((h) => [h.id, h.name]), s.hero, (v) => { s.hero = v; fillSpecials(spRow.el); });
    const hr = row(vo, '목소리');
    for (const [kind, label] of HERO_KINDS) button(hr, label, () => act((a) => { if (a.voice && s.hero) a.voice.hero(s.hero, kind, { key: 'lab' }); }));
    spRow.el = row(vo, '필살기');
    fillSpecials(spRow.el);
    const sr = row(vo, '말소리');
    button(sr, '기기 음성 켜기', () => act((a) => {
      if (!a.voice) return;
      const on = a.voice.setSpeech(!a.voice.speech);
      setStatus(on ? '기기 안 한국어 음성으로 해설합니다.' : '기기 안 한국어 음성을 쓰지 않습니다 (합성음).');
    }));

    // 효과음
    const fx = section(grid, '효과음');
    fx.style.gridColumn = '1 / -1';
    const used = new Set();
    for (const [label, re] of SFX_GROUPS) {
      const names = SFX_NAMES.filter((n) => !used.has(n) && re.test(n));
      if (!names.length) continue;
      for (const n of names) used.add(n);
      const r = row(fx, label);
      button(r, '차례로', () => playSequence(names));
      for (const n of names) button(r, n, () => playItem(n), n);
    }
    const rest = SFX_NAMES.filter((n) => !used.has(n));
    if (rest.length) {
      const r = row(fx, '그 밖');
      button(r, '차례로', () => playSequence(rest));
      for (const n of rest) button(r, n, () => playItem(n), n);
    }

    // 파일
    const fl = section(grid, '소리 파일');
    button(row(fl), '파일 받기', () => act(async (a) => {
      const all = listedFiles(ctx.assets);
      const heroes = listHeroes().filter((h) => all.some((p) => p.includes('/' + h.id + '_')));
      await a.load({ heroIds: heroes.map((h) => h.id), specials: heroes.flatMap((h) => Object.values(heroSpecials(h.id)).filter((x) => x && x.id)), pitch: { music: 'match_a', ambience: null } });
      setStatus('소리 파일 ' + all.length + '개를 뒤에서 받습니다. 온 것부터 파일로 납니다.');
    }));

    // 믹서
    const mx = section(grid, '믹서');
    const vol = readVolumes(ctx.settings);
    const names = { music: '음악', sfx: '효과음', crowd: '관중', voice: '목소리' };
    for (const k of ['music', 'sfx', 'crowd', 'voice']) slider(mx, names[k], vol[k], (v) => act((a) => a.setVolumes({ [k]: v })));
    const xr = row(mx);
    button(xr, '덕킹 -12 dB', () => act((a) => a.duck(-12, 1.6)));
    button(xr, '컷인 덕킹 -9 dB', () => act((a) => a.duck(-9, 1.2)));
    button(xr, '음소거', () => act((a) => { a.setMuted(!a.muted); setStatus(a.muted ? '음소거 중' : '음소거 풀림'); }));
    button(xr, '슬로모션', () => act((a) => { if (!a.mix) return; s.slow = !s.slow; a.mix.setSlow(s.slow ? 0.25 : 1); }));
    button(xr, '멈춤 / 계속', () => lab.pause(!s.paused));
    button(xr, '모두 멈춤', () => act((a) => { a.music(null); if (a.crowd) a.crowd.stop(); s.seq++; }));

    // 검사
    const ck = section(grid, '검사 (오프라인, 잠금 없이)');
    button(row(ck), '전체 검사', () => { lab.check().catch((err) => ctx.debug.error('audio', err)); });
    s.result = ck.appendChild(el('div', { whiteSpace: 'pre-wrap', fontFamily: 'ui-monospace, Menlo, Consolas, monospace', fontSize: '11px' }, '아직 검사하지 않았습니다.'));

    ctx.dom.screens.appendChild(root);
    s.root = root;
  }

  function fillSpecials(r) {
    if (!r) return;
    while (r.childNodes.length > 1) r.removeChild(r.lastChild);
    const sp = s.hero ? heroSpecials(s.hero) : null;
    if (!sp) return;
    for (const slot of ['shot', 'dribble', 'defense', 'save', 'ultimate']) {
      const x = sp[slot];
      if (x) button(r, x.name, () => act((a) => { if (a.voice) a.voice.hero(s.hero, 'shout', { key: 'lab:' + slot, specialId: x.id }); }));
    }
  }

  function refresh() {
    if (!s.stateLine) return;
    const a = audio();
    if (!real()) { s.stateLine.textContent = '소리 모듈 없음'; setStatus(''); return; }
    const i = a.info();
    if (!i.unlocked) setStatus('화면을 한 번 누르면 소리가 켜집니다.');
    else if (s.status && /켜집니다|켜지 못/.test(s.status.textContent)) setStatus('소리 켜짐');
    const m = i.music;
    const c = i.crowd;
    s.stateLine.textContent = [
      '상태 ' + (i.unlocked ? i.state : '잠김') + (i.muted ? ' (음소거)' : '') + (s.paused ? ' (멈춤)' : ''),
      m ? '음악 ' + (m.id || '없음') + ' ' + (m.source || '') + ' 마디 ' + m.bar + ' 세기 ' + Number(m.intensity).toFixed(2) + ' 빠르기 ' + m.tempo : '음악 -',
      c ? '관중 ' + (c.pitch || '없음') + ' 긴장 ' + Number(c.tension).toFixed(2) : '관중 -',
      '덕킹 ' + i.duckDb + ' dB', '소리 ' + i.voices,
    ].join('  |  ');
  }

  function showResult(r) {
    if (!s.result) return;
    const c = r.counts;
    const lines = [(r.ok ? '통과' : '실패') + ': 항목 ' + c.total + ', NaN ' + c.nan + ', 무음 ' + c.silent + ', 넘침 ' + c.clip + ', 실패 ' + c.failed + ', 건너뜀 ' + c.skipped + (r.ms !== undefined ? ', ' + (r.ms / 1000).toFixed(1) + '초' : '')];
    const bad = r.items.filter((x) => !x.skipped && !x.ok);
    for (const x of bad.slice(0, 24)) lines.push('  ' + x.name + '  ' + x.value + '  ' + x.note);
    if (bad.length > 24) lines.push('  그 밖 ' + (bad.length - 24) + '개');
    const loud = r.items.filter((x) => typeof x.value === 'number' && x.name !== 'mix:duck').sort((a, b) => b.value - a.value).slice(0, 5);
    lines.push('가장 큰 꼭짓점: ' + loud.map((x) => x.name + ' ' + x.value).join(', '));
    s.result.textContent = lines.join('\n');
  }

  const lab = {
    id: 'audiolab',
    items() { return SFX_NAMES.map((n) => ({ id: n, label: n })).concat(MUSIC_IDS.map((id) => ({ id, label: MUSIC_LABEL[id] || id }))); },
    current: null,
    async show(id) {
      const pick = itemIds.includes(id) ? id : 'menu';
      lab.current = pick;
      mark(pick);
      if (s.panel) s.panel.set('item', pick);
      const a = audio();
      if (a && a.unlocked) playItem(pick);
      await new Promise((r) => (typeof requestAnimationFrame === 'function' ? requestAnimationFrame(() => r()) : setTimeout(r, 16)));
    },
    pause(on) {
      s.paused = !!on;
      const a = audio();
      if (a) { if (s.paused) a.suspend(); else a.resume(); }
      if (s.panel) s.panel.set('pause', s.paused);
      refresh();
    },
    seek() { /* 소리에는 되감을 시간이 없다 (16.2절: 시간이 흐르는 항목만) */ },
    async check() {
      if (s.checking) return s.checking;
      if (s.result) s.result.textContent = '검사 중...';
      s.checking = runAudioCheck(text, (n, total) => { if (s.result) s.result.textContent = '검사 중... ' + n + ' / ' + total; }, ctx.assets);
      try {
        const r = await s.checking;
        lab.last = r;
        showResult(r);
        if (s.panel) s.panel.set('info', (r.ok ? '통과' : '실패') + ' NaN ' + r.counts.nan + ' 무음 ' + r.counts.silent + ' 넘침 ' + r.counts.clip);
        return r;
      } finally {
        s.checking = false;
      }
    },
    last: null,
    info() { return real() ? audio().info() : null; },
    play(id) { playItem(id); },
  };

  function onKey(e) {
    if (e.target && /^(INPUT|SELECT)$/.test(e.target.tagName)) return;
    const i = itemIds.indexOf(lab.current);
    switch (e.key) {
      case '[': playItem(itemIds[(i - 1 + itemIds.length) % itemIds.length]); break;
      case ']': playItem(itemIds[(i + 1) % itemIds.length]); break;
      case ' ': lab.pause(!s.paused); e.preventDefault(); break;
      case 'Escape': ctx.scenes.go('menu').catch((err) => ctx.debug.error('core', err)); break;
      default: break;
    }
  }

  function makePanel() {
    if (!ctx.debug || typeof ctx.debug.panel !== 'function') return null;
    return ctx.debug.panel('audiolab', {
      title: '소리 실험실',
      rows: [
        { id: 'item', label: '항목', kind: 'select', value: lab.current, options: itemIds.slice(), onChange: (v) => playItem(v) },
        { id: 'pause', label: '멈춤', kind: 'toggle', value: s.paused, onChange: (v) => lab.pause(!!v) },
        { id: 'check', label: '검사', kind: 'button', onChange: () => { lab.check().catch((err) => ctx.debug.error('audio', err)); } },
        { id: 'info', label: '정보', kind: 'text', value: '' },
      ],
    });
  }

  async function run() {
    build();
    s.panel = makePanel();
    await lab.show(p.item || 'menu');
    if (s.done) return promise;
    ctx.debug.register('lab', lab);
    ctx.debug.register('audiolab', lab);
    window.addEventListener('keydown', onKey);
    s.offs.push(() => window.removeEventListener('keydown', onKey));
    if (ctx.bus) s.offs.push(ctx.bus.on('audio:unlocked', () => refresh()));
    s.timer = setInterval(refresh, 250);
    refresh();
    ctx.debug.markReady('lab');
    return promise;
  }

  function close() {
    if (s.done) return;
    s.done = true;
    s.seq++;
    clearTimeout(s.seqTimer);
    clearInterval(s.timer);
    for (const off of s.offs) off();
    s.offs = [];
    if (s.panel) { s.panel.remove(); s.panel = null; }
    if (s.root) s.root.remove();
    // 실험실에서 바꾼 것을 되돌린다 (음량은 설정값으로, 관중 · 덕킹 · 슬로모션은 끈다)
    const a = audio();
    if (real()) {
      try {
        if (s.paused) a.resume();
        a.music(null, { fade: 0.3 });
        if (a.crowd) a.crowd.stop();
        if (a.mix) { a.mix.releaseAll(); a.mix.setSlow(1); }
        if (a.voice) a.voice.setSpeech(false);
        a.setVolumes(readVolumes(ctx.settings));
      } catch (err) { ctx.debug.warn('audio', 'audiolab: 되돌리기 실패', err); }
    }
    s.resolve(null);
  }

  return { run, close };
}

export default {
  id: 'audiolab',
  async enter(ctx) {
    const mine = createSession(ctx);
    session = mine;
    return mine.run();
  },
  async exit() {
    if (session) session.close();
    session = null;
  },
};
