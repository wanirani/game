#!/usr/bin/env python3
"""audio_finish.py — 받은 소리를 게임이 읽는 MP3 로 다듬는다 (FABLE_PLAN 5.1-13 · 3.4 · 6.3, ARCHITECTURE 13.1 · 17.4).

쓰는 법 (herokick/ 에서):
  python3 tools/pipeline/audio_finish.py one <in.wav|mp3|ogg|flac> --key audio/sfx/hit_heavy.mp3 [--assets DIR] [--target LUFS | --peak dBFS] [--kbps N] [--no-trim] [--allow-bad] [--json]
  python3 tools/pipeline/audio_finish.py batch <폴더> --kind sfx|voice|music|amb [--assets DIR] [--partial] [--allow-bad]   폴더의 <이름>.<확장자> 를 모두 (이름 = 열쇠의 이름)
  python3 tools/pipeline/audio_finish.py loop <in> --key audio/music/match_a.mp3 [--loop-sec S | --bpm B --bars N] [--xfade 0.4] [--assets DIR]
  python3 tools/pipeline/audio_finish.py layers --body a.wav --blade b.wav --tail c.wav [--elem d.wav] --key audio/sfx/hit_heavy.mp3 [--gains 0,-2,-6,-4] [--offsets 0,0,0.015,0]
  python3 tools/pipeline/audio_finish.py recipes --materials DIR [--only hit_heavy,clash] [--assets DIR]     sfx_layers.json 의 43개를 재료로 섞기
  python3 tools/pipeline/audio_finish.py measure <파일…> [--json]                                          LUFS-M 최대 · LUFS-I · 꼭짓점 · 길이
  python3 tools/pipeline/audio_finish.py measure-synth <synth_render 폴더> [--write]                       게임 합성음을 같은 잣대로 재서 목표 크기를 정한다
  python3 tools/pipeline/audio_finish.py budget [--assets A,B] [--pitch palace] [--teams kor,fra] [--solve] [--lengths DIR] [--sfx-sec S]  한 경기 소리 묶음 크기 (ARCH 17.4: 3.0 MB)

검사를 통과한 것만 쓴다: 임시 파일에 다듬어 다시 풀어 잰 뒤 OK 면 열쇠 자리로 옮긴다. BAD(무음 · 목표에 못 닿음 · 꼭짓점 넘음)는 쓰지 않아 합성음이 그대로 산다.
batch · recipes 는 하나라도 BAD 면 아무것도 쓰지 않는다 (--partial = 통과한 것만, --allow-bad = BAD 도).
--target 은 LUFS (효과음 · 음성 LUFS-M 최대, 음악 · 배경음 LUFS-I). 꼭짓점 기준(FABLE 3.4 의 음성 ~−6 dBFS)은 --peak dBFS (상한 −3 위는 거절).

다듬기 순서 (one · loop · layers 공통, 규격은 tools/pipeline/asset_specs.json 의 audio.kinds):
  1) ffmpeg 로 풀어 44.1 kHz 로, 모노(효과음 · 음성) 또는 스테레오(음악 · 배경음)
  2) 앞뒤 무음 자르기 (꼭짓점 −45 dB 또는 −60 dBFS 중 큰 쪽 밑을 무음으로, 앞 5 ms · 뒤 40 ms 남기고 짧은 페이드)
  3) 너무 길면 maxSec 에서 페이드로 끊음 (경고)
  4) 크기 맞추기: 짧은 소리는 LUFS-M 최대, 음악 · 배경음은 LUFS-I 를 목표로 (목표 = 게임 합성음을 같은 잣대로 잰 값 — 파일이 합성음을 갈음해도 이웃 소리와 크기가 맞는다)
  5) 꼭짓점 제한 −3 dBFS (앞을 보는 리미터, 이 스크립트 안에서 numpy 로 — 지연 없음)
  6) 음악 · 배경음은 순환: 마디 경계(--bpm --bars 또는 --loop-sec, 없으면 처음과 가장 닮은 곳을 찾음)에서 잘라 넘친 꼬리를 머리에 0.3~0.5초 등전력 겹치기
     → "순환점 = 파일 끝" (ARCH 13.1). MP3 앞 지연은 LAME 꼬리표로 지워지는지 synth_render.mjs --decode 로 확인
  7) libmp3lame CBR (kbps 는 budget 이 3.0 MB 안에 들도록 고른 값), ID3 없음 → 다시 풀어 크기 · 꼭짓점 · 길이를 잰다
"""
import argparse, atexit, glob, json, math, os, re, shutil, subprocess, sys, tempfile, time

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
HK = os.path.abspath(os.path.join(HERE, '..', '..'))
SPECS = json.load(open(os.path.join(HERE, 'asset_specs.json'), encoding='utf-8'))
A = SPECS['audio']
SR = 44100
KB = 1024
REF_FILE = os.path.join(HERE, 'audio_ref.json')   # measure-synth --write 가 쓰는 이름별 합성음 크기 (파일 목표)
# libmp3lame 44.1 kHz 의 실제 저역 통과 (흰 소음을 넣어 −20 dB 가 되는 곳, kHz, 2026-12-19 잼). 48k 모노는 11 kHz 위가 없다
LOWPASS_KHZ = {'mono': {40: 10.4, 48: 11.2, 56: 15.2, 64: 16.6, 80: 20.1, 96: 20.1}, 'stereo': {64: 9.1, 80: 10.7, 96: 14.3, 112: 15.3, 128: 16.6}}
def lowpass(ch, kbps):
    t = LOWPASS_KHZ['stereo' if ch == 2 else 'mono']
    return t.get(kbps) or t[min(t, key=lambda k: abs(k - kbps))]

_tmp = None
def tmpdir():
    """다듬은 MP3 를 먼저 쓰는 곳 (assets 밖). 검사를 통과한 것만 열쇠 자리로 옮긴다 (commit)"""
    global _tmp
    if _tmp is None:
        _tmp = tempfile.mkdtemp(prefix='hkaf-')
        atexit.register(shutil.rmtree, _tmp, True)
    return _tmp

def commit(r):
    """검사를 마친 임시 MP3 를 열쇠 자리로 옮긴다 → r['written'] = True"""
    if r.get('tmp') and os.path.isfile(r['tmp']):
        os.makedirs(os.path.dirname(r['path']) or '.', exist_ok=True)
        shutil.move(r['tmp'], r['path'])
        r['written'] = True
    return r
try:
    REF = json.load(open(REF_FILE, encoding='utf-8'))
except (OSError, ValueError):
    REF = {}

# ───────────────────────── 이름 · 규격 ─────────────────────────

_names = None
def game_names():
    global _names
    if _names is None:
        out = subprocess.run(['node', os.path.join(HERE, 'lib', 'names.mjs')], capture_output=True, text=True, cwd=HK)
        _names = json.loads(out.stdout) if out.returncode == 0 else {}
    return _names

def kind_of(key):
    """열쇠 → (kind 이름, 규격, 이름 부분, 문제 목록)"""
    m = re.match(r'^audio/(sfx|voice|music|amb)/([a-z0-9_]+)\.mp3$', key)
    if not m:
        raise SystemExit('소리 열쇠가 아님: %s (audio/sfx|voice|music|amb/<이름>.mp3)' % key)
    folder, name = m.groups()
    n = game_names(); probs = []
    if folder == 'sfx':
        kind = 'crowd' if name.startswith('crowd_') else 'sfx'
        if n and name not in n.get('sfx', []): probs.append('효과음 "%s" 이 SFX_NAMES 에 없음' % name)
    elif folder == 'music':
        kind = 'music'
        if n and name not in n.get('music', []): probs.append('음악 "%s" 이 MUSIC_IDS 에 없음' % name)
    elif folder == 'amb':
        kind = 'amb'
        if n and name not in n.get('ambience', []): probs.append('배경음 "%s" 이 pitches 의 ambience 에 없음' % name)
    else:
        if name.startswith('ann_'):
            kind = 'ann'
            if n and name[4:] not in n.get('ann', []): probs.append('해설 "%s" 이 ANNOUNCER_KEYS 에 없음' % name[4:])
        elif name.startswith('sp_'):
            kind = 'sp'
            if n and name[3:] not in {s['id'] for s in n.get('specials', [])}: probs.append('필살기 "%s" 이 roster 에 없음' % name[3:])
        else:
            kind = 'voice'
            mm = re.match(r'^(.+)_(shout|goal|hit)$', name)
            if not mm: probs.append('음성 이름은 <heroId>_<shout|goal|hit>')
            elif n and mm.group(1) not in n.get('heroes', {}): probs.append('영웅 "%s" 이 roster 에 없음' % mm.group(1))
    spec = dict(A['kinds'][kind])
    if kind == 'music' and name in spec.get('once', []):
        spec['loop'] = False
    return kind, spec, name, probs

# ───────────────────────── ffmpeg 입출력 ─────────────────────────

def ff(args, data=None):
    p = subprocess.run(['ffmpeg', '-hide_banner', '-nostdin', '-y'] + args, input=data, capture_output=True)
    if p.returncode:
        raise SystemExit('ffmpeg 실패: ' + p.stderr.decode('utf8', 'replace').strip().split('\n')[-1])
    return p

def decode(path, ch):
    """파일 → float32 (n, ch) 44.1 kHz"""
    p = ff(['-i', path, '-vn', '-ac', str(ch), '-ar', str(SR), '-f', 'f32le', '-'])
    return np.frombuffer(p.stdout, dtype='<f4').reshape(-1, ch).copy()

def encode_mp3(x, out, kbps):
    os.makedirs(os.path.dirname(out) or '.', exist_ok=True)
    ch = x.shape[1]
    ff(['-f', 'f32le', '-ar', str(SR), '-ac', str(ch), '-i', '-', '-c:a', 'libmp3lame', '-b:a', '%dk' % kbps, '-ar', str(SR),
        '-map_metadata', '-1', '-id3v2_version', '0', '-write_id3v1', '0', out], x.astype('<f4').tobytes())

def loudness(x, mode):
    """mode 'M' → LUFS-M 최대 (짧은 소리: 앞뒤에 무음을 붙여 400 ms 창이 소리를 모두 품게), 'I' → 통합. 둘 다 (값, 꼭짓점 dBFS)"""
    ch = x.shape[1]
    pad = np.zeros((int(0.4 * SR), ch), dtype=np.float32)
    y = np.concatenate([pad, x, pad]) if mode == 'M' else x
    p = subprocess.run(['ffmpeg', '-hide_banner', '-nostdin', '-v', 'verbose', '-f', 'f32le', '-ar', str(SR), '-ac', str(ch), '-i', '-',
                        '-af', 'ebur128=framelog=verbose:peak=true', '-f', 'null', '-'], input=y.astype('<f4').tobytes(), capture_output=True)
    err = p.stderr.decode('utf8', 'replace')
    ms = [float(v) for v in re.findall(r'M:\s*(-?[\d.]+)', err)]
    i = re.findall(r'^\s*I:\s*(-?[\d.]+) LUFS', err, re.M)
    tp = re.findall(r'^\s*Peak:\s*(-?[\d.inf]+) dBFS', err, re.M)
    val = (max(ms) if ms else -120.0) if mode == 'M' else (float(i[-1]) if i else -70.0)
    return val, (float(tp[-1]) if tp and tp[-1] not in ('-inf', 'inf') else -120.0)

def db(v): return 20 * math.log10(max(v, 1e-9))

# ───────────────────────── 다듬기 조각 ─────────────────────────

def trim(x, start=True, end=True, pre=0.005, post=0.04):
    """앞뒤 무음 자르기. 5 ms 창의 RMS 가 (꼭짓점 −45 dB, −60 dBFS) 중 큰 값보다 작은 곳을 무음으로 본다"""
    a = np.abs(x).max(axis=1)
    peak = float(a.max()) if len(a) else 0.0
    if peak <= 1e-6: return x, 0.0, 0.0
    thr = max(peak * 10 ** (-45 / 20), 10 ** (-60 / 20))
    hop = int(0.005 * SR); n = len(a) // hop
    if n < 2: return x, 0.0, 0.0
    rms = np.sqrt((x[:n * hop] ** 2).mean(axis=1).reshape(n, hop).mean(axis=1))
    on = np.where(rms > thr)[0]
    if not len(on): return x, 0.0, 0.0
    s = max(0, on[0] * hop - int(pre * SR)) if start else 0
    e = min(len(x), (on[-1] + 1) * hop + int(post * SR)) if end else len(x)
    y = x[s:e].copy()
    if start and s > 0:
        f = min(len(y), int(0.003 * SR)); y[:f] *= np.linspace(0, 1, f)[:, None]
    if end and e < len(x):
        f = min(len(y), int(0.02 * SR)); y[-f:] *= np.linspace(1, 0, f)[:, None]
    return y, s / SR, (len(x) - e) / SR

def cap_length(x, max_sec):
    n = int(max_sec * SR)
    if len(x) <= n: return x, False
    y = x[:n].copy(); f = min(n, int(0.08 * SR)); y[-f:] *= np.linspace(1, 0, f)[:, None]
    return y, True

def sliding_max(a, w):
    """길이 w 의 앞을 보는 창 최대 (O(n), van Herk/Gil-Werman)"""
    n = len(a)
    if w <= 1: return a.copy()
    m = -(-n // w) * w
    b = np.full(m + w, a.min() if n else 0, dtype=a.dtype); b[:n] = a
    blocks = b[:m].reshape(-1, w)
    g = np.maximum.accumulate(blocks, axis=1).ravel()
    h = np.maximum.accumulate(blocks[:, ::-1], axis=1)[:, ::-1].ravel()
    h = np.concatenate([h, b[m:m + w]])
    g = np.concatenate([g, b[m:m + w]])
    idx = np.arange(n)
    return np.maximum(h[idx], g[np.minimum(idx + w - 1, m + w - 1)])

def limit(x, ceiling_db, look=0.002, release=0.06):
    """지연 없는 앞보기 리미터: 필요한 감쇠를 2 ms 앞서 시작하고 60 ms 로 풀어 준다 → (y, 최대 감쇠 dB)"""
    c = 10 ** (ceiling_db / 20)
    a = np.abs(x).max(axis=1)
    if a.max() <= c: return x, 0.0
    need = np.minimum(1.0, c / np.maximum(a, 1e-9))           # 표본마다 필요한 배율
    w = max(1, int(look * SR))
    att = 1.0 / sliding_max(1.0 / need, w)                     # 앞으로 w 표본 안의 가장 큰 감쇠를 미리
    # 풀기: 한 방향 지수 회복 (감쇠는 즉시, 회복은 천천히) — 블록 단위 파이썬 고리
    r = math.exp(-1.0 / (release * SR))
    g = np.empty_like(att); cur = 1.0
    for i in range(len(att)):
        v = att[i]
        cur = v if v < cur else v + (cur - v) * r
        g[i] = cur
    y = x * g[:, None]
    y = np.clip(y, -c, c)                                       # 마지막 안전망 (거의 닿지 않는다)
    return y, -db(float(g.min()))

def normalize(x, mode, target, peak_db):
    before, _ = loudness(x, mode)
    gain = target - before
    y = x * (10 ** (gain / 20))
    y, red = limit(y, peak_db - 0.3)                            # MP3 로 바꾸면 꼭짓점이 조금 오르므로 0.3 dB 여유
    return y, before, gain, red

def loop_point_auto(x, xfade):
    """박자를 모를 때: 파일 뒤 25% (최대 8초) 안에서, 그 뒤 xfade 구간이 머리 xfade 구간과 가장 닮은 곳을 찾는다"""
    mono = x.mean(axis=1)
    n, X = len(mono), int(xfade * SR)
    hop = int(0.005 * SR)
    env = np.sqrt(np.convolve(mono ** 2, np.ones(hop) / hop, mode='same'))[::hop]
    head_len = min(len(env) // 4, int(4.0 / 0.005))
    head = env[:head_len] - env[:head_len].mean()
    lo = max(head_len, int((n - X - min(8 * SR, n * 0.25)) / hop)); hi = int((n - X) / hop) - head_len // 4
    best, best_i = -1e9, None
    for i in range(lo, max(lo + 1, hi)):
        seg = env[i:i + head_len]
        if len(seg) < head_len // 2: break
        h = head[:len(seg)]; s = seg - seg.mean()
        c = float((h * s).sum() / (np.linalg.norm(h) * np.linalg.norm(s) + 1e-9))
        if c > best: best, best_i = c, i
    if best_i is None: return n - X, 0.0
    L = best_i * hop
    # 표본 단위로 다듬기: ±5 ms 에서 파형이 머리와 가장 맞는 곳
    k = int(0.005 * SR); ref = mono[:k * 2]
    cand = [(float((mono[L + d:L + d + 2 * k] * ref).sum()), L + d) for d in range(-k, k) if 0 < L + d and L + d + 2 * k + X <= n]
    if cand: L = max(cand)[1]
    return int(L), best

def make_loop(x, loop_len, xfade):
    """넘친 꼬리 x[L:L+X] 를 머리 x[:X] 에 등전력으로 겹친다 → 길이 L, 끝 → 처음이 이어진다"""
    L, X = int(loop_len), int(xfade * SR)
    X = min(X, len(x) - L, L // 2)
    if X <= 0: return x[:L].copy(), 0
    y = x[:L].copy()
    t = np.linspace(0, 1, X, endpoint=False)[:, None]
    y[:X] = x[:X] * np.sin(t * math.pi / 2) + x[L:L + X] * np.cos(t * math.pi / 2)
    return y, X

# ───────────────────────── 한 파일 ─────────────────────────

def finish(x, key, assets, target=None, kbps=None, do_trim=True, loop_args=None, src='', peak=None):
    """다듬어 임시 파일에 쓰고 다시 풀어 잰다 → 결과 dict (written=False). 열쇠 자리에 옮기기는 commit() — 검사를 통과했을 때만 (또는 --allow-bad)"""
    kind, spec, name, probs = kind_of(key)
    if probs:
        raise SystemExit('열쇠 문제: %s — %s' % (key, '; '.join(probs)))
    warns, info = [], {}
    ch = spec['channels']
    if x.shape[1] != ch:
        x = x.mean(axis=1, keepdims=True) if ch == 1 else np.repeat(x[:, :1], 2, axis=1)
    sec_in = len(x) / SR
    pk_in = db(float(np.abs(x).max())) if len(x) else -180.0
    if pk_in < -60 or sec_in < 0.02:   # 무음 · 빈 파일을 합성음 대신 넣지 않는다
        raise SystemExit('소리가 없음 (꼭짓점 %.1f dBFS, %.3f초) — %s 를 다시 받을 것' % (pk_in, sec_in, src or key))
    if peak is not None and peak > A['peakDb']:
        raise SystemExit('--peak %.1f dBFS 는 꼭짓점 상한 %.1f dBFS 보다 높음 (게임 전체의 머리 공간)' % (peak, A['peakDb']))
    if spec.get('loop') and loop_args is not None:
        x, cut_s, _ = trim(x, start=True, end=False)
        X = loop_args.get('xfade') or spec.get('xfade', 0.4)
        if loop_args.get('loop_sec'):
            L = int(loop_args['loop_sec'] * SR); how = 'loop-sec %.3f' % loop_args['loop_sec']
        elif loop_args.get('bpm') and loop_args.get('bars'):
            L = int(round(loop_args['bars'] * 4 * 60 / loop_args['bpm'] * SR)); how = '%d마디 @ %g bpm' % (loop_args['bars'], loop_args['bpm'])
        elif loop_args.get('bpm'):
            bar = 4 * 60 / loop_args['bpm'] * SR
            L = int(math.floor((len(x) - X * SR) / bar) * bar); how = '마디 경계 %d마디 @ %g bpm' % (round(L / bar), loop_args['bpm'])
        else:
            L, score = loop_point_auto(x, X); how = '닮은 곳 찾기 (상관 %.2f)' % score
            if score < 0.5: warns.append('순환점 닮음이 낮음(%.2f) — --bpm/--bars 를 주면 마디 경계로 자른다' % score)
        if L + int(X * SR) > len(x):
            L = len(x) - int(X * SR); warns.append('넘친 꼬리가 모자라 끝에서 %.2f초를 겹침에 씀 (한 바퀴가 그만큼 짧아짐)' % X)
        x, Xs = make_loop(x, L, X)
        info['loop'] = {'how': how, 'loopSec': round(len(x) / SR, 4), 'xfade': round(Xs / SR, 3)}
    else:
        if do_trim:
            x, a, b = trim(x)
            info['trim'] = [round(a, 3), round(b, 3)]
        if spec.get('maxSec'):
            x, cut = cap_length(x, spec['maxSec'])
            if cut: warns.append('%.2f초 → %.1f초로 끊음 (규격 %s)' % (sec_in, spec['maxSec'], spec.get('src', '')))
    ref = (REF.get('names', {}).get(kind, {}) or {}).get(name)
    out = os.path.join(assets, key)
    tmp = os.path.join(tmpdir(), key.replace('/', '__'))
    rate = kbps or spec['kbps']
    if peak is not None:
        # 꼭짓점 맞추기 (FABLE 3.4 의 "음성 ~−6 dBFS 꼭짓점" 같은 값): 크기 대신 참꼭짓점을 peak 에
        before, tp0 = loudness(x, spec['loudness'])
        gain = peak - tp0
        x, red = limit(x * 10 ** (gain / 20), A['peakDb'] - 0.3)
        tgt, info['targetFrom'], info['mode'] = peak, '--peak dBFS', 'peak'
        encode_mp3(x, tmp, rate)
        y = decode(tmp, ch)
        after, tp = loudness(y, spec['loudness'])
        if abs(tp - peak) > 0.4 and tp < A['peakDb']:
            x, red2 = limit(x * 10 ** ((peak - tp) / 20), A['peakDb'] - 0.3)
            red = max(red, red2); gain += peak - tp
            encode_mp3(x, tmp, rate)
            y = decode(tmp, ch)
            after, tp = loudness(y, spec['loudness'])
            info['pass2'] = True
        hit = abs(tp - peak) <= 1.0
        syn = ref if ref is not None else spec['target']
        if after - syn > 3:
            warns.append('LUFS-%s %.1f — 합성 %s(%.1f)보다 %.1f dB 큼: 이웃 합성음보다 크게 들린다 (음량 버스를 낮추거나 --peak 를 내린다)' % (spec['loudness'], after, kind, syn, after - syn))
    else:
        if target is not None: tgt, tsrc = target, '--target LUFS'
        elif ref is not None: tgt, tsrc = ref, '합성 %s 와 같게' % name
        else: tgt, tsrc = spec['target'], '%s 기본' % kind
        info['targetFrom'] = tsrc
        x, before, gain, red = normalize(x, spec['loudness'], tgt, A['peakDb'])
        encode_mp3(x, tmp, rate)
        # 다시 풀어 확인. MP3 의 저역 통과(낮은 kbps)로 크기가 조금 빠지면 한 번 더 맞춰 다시 쓴다
        y = decode(tmp, ch)
        after, tp = loudness(y, spec['loudness'])
        if abs(tgt - after) > 0.4:
            x, red2 = limit(x * 10 ** ((tgt - after) / 20), A['peakDb'] - 0.3)
            red = max(red, red2); gain += tgt - after
            encode_mp3(x, tmp, rate)
            y = decode(tmp, ch)
            after, tp = loudness(y, spec['loudness'])
            info['pass2'] = True
        hit = abs(after - tgt) <= 1.5
        if not hit and after < tgt and red > 3:
            warns.append('목표 %.1f LUFS 에 못 닿음 — 리미터가 %.1f dB 눌렀다 (꼭짓점 상한 %.1f dBFS). 꼭짓점 기준이면 --peak dBFS 를 쓴다' % (tgt, red, A['peakDb']))
    if red > 6: warns.append('리미터가 %.1f dB 까지 눌렀음 — 소리가 너무 뾰족하다 (입력을 다시 보거나 목표를 낮춘다)' % red)
    size = os.path.getsize(tmp)
    r = {'ok': tp <= A['peakDb'] + 0.1 and hit, 'key': key, 'path': out, 'tmp': tmp, 'written': False, 'kind': kind, 'src': src, 'bytes': size,
         'kbps': rate, 'ch': ch, 'lowpassKHz': lowpass(ch, rate), 'secIn': round(sec_in, 3), 'sec': round(len(x) / SR, 3), 'decodedSec': round(len(y) / SR, 3),
         'loudness': spec['loudness'], 'target': tgt, 'before': round(before, 1), 'gainDb': round(gain, 1), 'after': round(after, 1),
         'peakDb': round(tp, 2), 'limitDb': round(red, 1), 'warnings': warns, **info}
    if tp > A['peakDb'] + 0.1: warns.append('MP3 꼭짓점 %.2f dBFS > %.1f' % (tp, A['peakDb']))
    return r

def fmt(r):
    if 'error' in r:
        return 'BAD %s — %s%s' % (r['key'], r['error'], '' if not r.get('src') else ' (%s)' % r['src'])
    st = 'OK ' if r['ok'] else 'BAD'
    extra = ''
    if 'loop' in r: extra = ' · 순환 %s, %.3f초, 겹침 %.2f초' % (r['loop']['how'], r['loop']['loopSec'], r['loop']['xfade'])
    elif 'trim' in r and (r['trim'][0] or r['trim'][1]): extra = ' · 자름 앞 %.3f 뒤 %.3f초' % tuple(r['trim'])
    tg = ('꼭짓점 목표 %.1f dBFS' % r['target']) if r.get('mode') == 'peak' else ('목표 %.1f %s' % (r['target'], r.get('targetFrom', '')))
    wr = '' if r.get('written') else ('\n     → 쓰지 않음 (게임 파일 그대로)' if 'written' in r else '')
    return '%s %-38s %6.1f KB  %ss %s %dk (~%.0f kHz)  LUFS-%s %5.1f → %5.1f (%s, %+.1f dB) 꼭짓점 %.1f dBFS%s%s%s%s' % (
        st, r['key'], r['bytes'] / KB, r['sec'], '모노' if r['ch'] == 1 else '스테레오', r['kbps'], r.get('lowpassKHz', 0), r['loudness'], r['before'], r['after'], tg, r['gainDb'],
        r['peakDb'], ' · 리미터 %.1f dB' % r['limitDb'] if r['limitDb'] > 0.05 else '', extra, ''.join('\n     ! ' + w for w in r['warnings']), wr)

# ───────────────────────── 세 겹 섞기 ─────────────────────────

LAYER_ORDER = ['body', 'blade', 'tail', 'elem']

def mix_layers(layers):
    """layers = [(파일, gain dB, offset 초)] → 모노 합. 겹마다 앞 무음을 잘라 소리 머리를 맞춘 뒤 offset 만큼 민다"""
    parts = []
    for f, g, off in layers:
        x = decode(f, 1)
        x, _, _ = trim(x, start=True, end=True, pre=0.0, post=0.05)
        parts.append((x * 10 ** (g / 20), int(off * SR)))
    n = max(len(x) + o for x, o in parts)
    y = np.zeros((n, 1), dtype=np.float32)
    for x, o in parts: y[o:o + len(x)] += x
    return y

def recipes_cmd(a):
    R = json.load(open(os.path.join(HERE, 'sfx_layers.json'), encoding='utf-8'))
    only = set(a.only.split(',')) if a.only else None
    mats = {}
    for f in glob.glob(os.path.join(a.materials, '*')):
        b, e = os.path.splitext(os.path.basename(f))
        if e.lower() in ('.wav', '.mp3', '.ogg', '.flac', '.m4a'): mats[b] = f
    out, missing = [], {}
    for name, rec in R['recipes'].items():
        if only and name not in only: continue
        layers, lack = [], []
        for L in rec['layers']:
            if L['m'] not in mats: lack.append(L['m']); continue
            layers.append((mats[L['m']], L.get('gain', 0), L.get('offset', 0)))
        if lack:
            missing[name] = lack; continue
        key = 'audio/sfx/%s.mp3' % name
        try:
            x = mix_layers(layers)
            if rec.get('maxSec'): x, _ = cap_length(x, rec['maxSec'])
            r = finish(x, key, a.assets, kbps=a.kbps, src=' + '.join(L['m'] for L in rec['layers']))
        except SystemExit as e:
            r = {'ok': False, 'key': key, 'error': str(e), 'bytes': 0, 'src': ' + '.join(L['m'] for L in rec['layers'])}
        out.append(r)
    return out, missing

def commit_all(results, allow_bad=False, partial=False):
    """묶음은 모두 통과해야 열쇠 자리에 쓴다 (하나라도 BAD 면 게임은 그대로). --partial = 통과한 것만, --allow-bad = BAD 도 → (쓴 수, 막은 수)"""
    bad = [r for r in results if not r['ok']]
    if bad and not (partial or allow_bad):
        return 0, len(results)
    n = 0
    for r in results:
        if r.get('tmp') and (r['ok'] or allow_bad):
            commit(r); n += 1
    return n, len(results) - n

# ───────────────────────── 재기 · 기준 · 예산 ─────────────────────────

def measure_cmd(files, as_json):
    rows = []
    for f in files:
        x = decode(f, 2)
        mono = x.mean(axis=1, keepdims=True)
        m, tp = loudness(mono if np.allclose(x[:, 0], x[:, 1]) else x, 'M')
        i, _ = loudness(x, 'I')
        rows.append({'file': f, 'sec': round(len(x) / SR, 3), 'lufsM': round(m, 1), 'lufsI': round(i, 1), 'peakDb': round(tp, 1), 'samplePeakDb': round(db(float(np.abs(x).max())), 1), 'bytes': os.path.getsize(f)})
    if as_json: print(json.dumps(rows, ensure_ascii=False, indent=1))
    else:
        for r in rows: print('%-60s %6.2fs  LUFS-M %6.1f  LUFS-I %6.1f  꼭짓점 %6.1f dBFS  %7.1f KB' % (os.path.relpath(r['file'], HK) if os.path.abspath(r['file']).startswith(HK + os.sep) else r['file'], r['sec'], r['lufsM'], r['lufsI'], r['peakDb'], r['bytes'] / KB))
    return rows

def measure_synth(a):
    """synth_render.mjs 폴더 → kind 마다 게임 합성음의 크기 (재생 이득까지 넣어 파일 목표를 셈)"""
    # 파일이 재생될 때의 이득과 합성음이 나올 때의 이득이 다른 곳 (코드에서 읽은 값):
    #   음악: 파일도 합성도 TRACK_LEVEL 0.72 를 지난다 → renderMusic 결과에 이미 들어 있음 → 파일 목표 = 잰 값 − 20log10(0.72)
    #   배경음: 파일은 0.6 (crowd.js ambience), 합성 바닥은 그대로 → 파일 목표 = 잰 값 − 20log10(0.6)
    #   효과음 · 음성 · 해설: 파일과 합성이 같은 길 (이득 1) → 그대로
    play_gain = {'music': 0.72, 'amb': 0.6}
    groups = {'sfx': [], 'crowd': [], 'voice': [], 'ann': [], 'music': [], 'amb': []}
    for f in sorted(glob.glob(os.path.join(a.dir, '*', '*.wav'))):
        sub, name = os.path.basename(os.path.dirname(f)), os.path.splitext(os.path.basename(f))[0]
        if sub == 'sfx': g = 'crowd' if name.startswith('crowd_') else 'sfx'
        elif sub == 'voice': g = 'ann' if name.startswith('ann_') else 'voice'
        elif sub in ('music', 'amb'): g = sub
        else: continue
        mode = A['kinds'][g]['loudness']
        x = decode(f, A['kinds'][g]['channels'])
        if g == 'music' and name in A['kinds']['music'].get('once', []): pass
        v, tp = loudness(x, mode)
        groups[g].append((name, v, tp))
    res = {}
    for g, rows in groups.items():
        if not rows: continue
        vals = np.array([v for _, v, _ in rows])
        med = float(np.median(vals))
        tgt = med - db(play_gain[g]) if g in play_gain else med
        res[g] = {'n': len(rows), 'median': round(med, 1), 'p10': round(float(np.percentile(vals, 10)), 1), 'p90': round(float(np.percentile(vals, 90)), 1),
                  'fileTarget': round(tgt, 1), 'playGain': play_gain.get(g, 1.0), 'loudness': A['kinds'][g]['loudness']}
        print('%-6s %3d개  LUFS-%s 중앙 %6.1f  (10%% %6.1f · 90%% %6.1f)  재생 이득 %.2f → 파일 목표 %6.1f' % (g, len(rows), res[g]['loudness'], med, res[g]['p10'], res[g]['p90'], res[g]['playGain'], tgt))
    if a.write:
        names = {g: dict(v) for g, v in (REF.get('names') or {}).items()}   # 섞어 쓴다: 이번에 재지 않은 이름은 그대로 둔다
        for g, rows in groups.items():
            if g in ('voice', 'ann') or not rows: continue      # 음성 합성(babble)은 영웅마다 다르고 대사가 바뀌면 달라진다 → kind 기본값만
            gain_db = -db(play_gain[g]) if g in play_gain else 0.0
            names.setdefault(g, {}).update({n: round(v + gain_db, 1) for n, v, _ in rows})
        json.dump({'v': 1, '_doc': 'audio_finish.py measure-synth --write 가 쓴다: 게임 합성음(synth_render.mjs)을 같은 잣대로 잰 이름별 크기 = 그 이름의 파일 목표 '
                   '(효과음 LUFS-M 최대, 음악 · 배경음 LUFS-I, 재생 이득 보정 포함). 파일이 합성음을 갈음해도 같은 크기로 들린다. 없는 이름은 asset_specs.json 의 kind 기본값.',
                   'date': time.strftime('%Y-%m-%d'), 'names': names}, open(REF_FILE, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
        print('%s 에 이름별 목표 %d개' % (os.path.relpath(REF_FILE, HK), sum(len(v) for v in names.values())))
        js = json.load(open(os.path.join(HERE, 'asset_specs.json'), encoding='utf-8'))
        for g, r in list(res.items()):
            prev_n = (js['audio']['kinds'][g].get('measured') or {}).get('n') or 0
            if r['n'] < prev_n:   # 일부만 잰 폴더로 kind 기본값을 흔들지 않는다 (이름별 목표는 위에서 섞어 썼다)
                print('  %s: 이번 %d개 < 지난번 %d개 — kind 기본값은 그대로 둔다' % (g, r['n'], prev_n)); del res[g]; continue
            js['audio']['kinds'][g]['target'] = r['fileTarget']
            js['audio']['kinds'][g]['measured'] = {'synthMedian': r['median'], 'p10': r['p10'], 'p90': r['p90'], 'n': r['n'], 'playGain': r['playGain'], 'date': time.strftime('%Y-%m-%d')}
        # 음성 기준으로 sp(필살기 외침)도 같은 값 — 합성은 같은 babble 이다
        if 'voice' in res:
            js['audio']['kinds']['sp']['target'] = res['voice']['fileTarget']
        open(os.path.join(HERE, 'asset_specs.json'), 'w', encoding='utf-8').write(json.dumps(js, ensure_ascii=False, indent=1) + '\n')
        print('asset_specs.json 의 audio.kinds[*].target 을 고쳤다')
    return res

# 파일이 아직 없을 때 쓰는 길이 추정 (초) — FABLE 3.4 의 길이표와 ARCH 13.1 의 상한
EST_SEC = {'sfx': 0.8, 'crowd': 4.0, 'voice': 1.2, 'sp': 1.6, 'ann': 1.8, 'music': {'_loop': 90, 'golden': 60, 'victory': 15, 'defeat': 15}, 'amb': 25}

def match_list(teams, pitch_id):
    """src/audio/index.js load() 와 같은 목록: 효과음 전부 + 두 팀 영웅 음성 ×3 + 그 영웅들의 필살기 외침 + 해설 16 + 음악 4 + 배경음 1"""
    n = game_names()
    heroes = [h for h, v in n['heroes'].items() if v['team'] in teams]
    sps = [s for h in heroes for s in n['heroes'][h].get('specials', [])]
    pitch = next((p for p in n.get('pitches', []) if p['id'] == pitch_id), None) or (n.get('pitches') or [{}])[0]
    items = [('sfx' if not s.startswith('crowd_') else 'crowd', 'audio/sfx/%s.mp3' % s, s) for s in n['sfx']]
    items += [('voice', 'audio/voice/%s_%s.mp3' % (h, k), k) for h in heroes for k in ('shout', 'goal', 'hit')]
    items += [('sp', 'audio/voice/sp_%s.mp3' % s, s) for s in sps]
    items += [('ann', 'audio/voice/ann_%s.mp3' % k, k) for k in n['ann']]
    for mid in [pitch.get('music'), 'golden', 'victory', 'defeat']:
        if mid: items.append(('music', 'audio/music/%s.mp3' % mid, mid))
    if pitch.get('ambience'): items.append(('amb', 'audio/amb/%s.mp3' % pitch['ambience'], pitch['ambience']))
    return items, pitch

def est_sec(kind, name, sfx_sec=None):
    if kind == 'sfx' and sfx_sec:
        return sfx_sec
    e = EST_SEC[kind]
    return e.get(name, e['_loop']) if isinstance(e, dict) else e

def file_sec(f):
    """파일 길이 (초) — ffprobe, 안 되면 0"""
    p = subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f], capture_output=True, text=True)
    try:
        return float(p.stdout.strip().split('\n')[0])
    except ValueError:
        return 0.0

def lengths_index(d):
    """받은 원본 폴더 → {이름: 경로} (하위 폴더까지, 이름 = 확장자 뺀 파일 이름 = 열쇠의 이름)"""
    out = {}
    for root, _, files in os.walk(d):
        for fn in files:
            b, e = os.path.splitext(fn)
            if e.lower() in ('.wav', '.mp3', '.ogg', '.flac', '.m4a'):
                out.setdefault(b, os.path.join(root, fn))
    return out

def budget_cmd(a):
    roots = [os.path.abspath(r) for r in (a.assets.split(',') if a.assets else [os.path.join(HK, 'assets')])]
    teams = a.teams.split(',') if a.teams else None
    n = game_names()
    if not teams:   # 가장 무거운 두 팀 (필살기가 많은 팀)
        cnt = {}
        for h, v in n['heroes'].items(): cnt[v['team']] = cnt.get(v['team'], 0) + len(v.get('specials', []))
        teams = sorted(cnt, key=lambda t: -cnt[t])[:2]
    items, pitch = match_list(teams, a.pitch)
    K = A['kinds']
    src_len = lengths_index(a.lengths) if a.lengths else {}
    have, est = 0, {}
    rows = {}
    seconds = []      # (kind, 초, 출처) — 풀이(solve)는 이 길이로 모두 다시 셈
    srcs = {'real': 0, 'lengths': 0, 'guess': 0}
    for kind, key, name in items:
        f = next((os.path.join(r, key) for r in roots if os.path.isfile(os.path.join(r, key))), None)
        base = os.path.splitext(os.path.basename(key))[0]
        if f:
            sec, how = file_sec(f), 'real'
            have += os.path.getsize(f)
            rows.setdefault(kind, [0, 0, 0.0, 0.0])[0] += 1; rows[kind][2] += os.path.getsize(f); rows[kind][3] += sec
        else:
            if base in src_len:
                sec, how = file_sec(src_len[base]), 'lengths'
                if K[kind].get('maxSec'): sec = min(sec, K[kind]['maxSec'])
            else:
                sec, how = est_sec(kind, name, a.sfx_sec), 'guess'
            rows.setdefault(kind, [0, 0, 0.0, 0.0])[1] += 1
            est[kind] = est.get(kind, 0) + sec
        srcs[how] += 1
        seconds.append((kind, sec, how))
    def total(mono_k, st_k):
        return sum(v * (st_k if K[k]['channels'] == 2 else mono_k) * 1000 / 8 for k, v in est.items()) + have
    def all_new(mono_k, st_k, sfx_override=None):
        return sum((sfx_override if (sfx_override and k == 'sfx') else s) * (st_k if K[k]['channels'] == 2 else mono_k) * 1000 / 8 for k, s, _ in seconds)
    budget = A['matchBudgetKB'] * KB
    cur_mono = K['sfx']['kbps']; cur_st = K['music']['kbps']
    print('한 경기 소리 묶음 (src/audio/index.js load): 팀 %s · 경기장 %s (음악 %s, 배경음 %s) · 파일 %d개' % (','.join(teams), pitch.get('id'), pitch.get('music'), pitch.get('ambience'), len(items)))
    print('  길이: 있는 파일의 실제 길이 %d개 · --lengths 원본 %d개 · 가정 %d개 (효과음 %.1f초, 관중 %.0f, 음성 %.1f, 외침 %.1f, 해설 %.1f, 음악 루프 %d초, 배경음 %d초)' % (
        srcs['real'], srcs['lengths'], srcs['guess'], a.sfx_sec or EST_SEC['sfx'], EST_SEC['crowd'], EST_SEC['voice'], EST_SEC['sp'], EST_SEC['ann'], EST_SEC['music']['_loop'], EST_SEC['amb']))
    for kind, (h, m, b, hs) in sorted(rows.items()):
        print('  %-6s 있음 %3d (%7.1f KB, %5.0f초) · 없음 %3d (%5.0f초 × %dk)' % (kind, h, b / KB, hs, m, est.get(kind, 0), K[kind]['kbps']))
    t = total(cur_mono, cur_st)
    print('있는 파일 %.1f KB + 없는 것 → 합 %.0f KB / 예산 %d KB (%s)' % (have / KB, t / KB, A['matchBudgetKB'], '안' if t <= budget else '넘음'))
    print('지금 kbps 의 소리 대역: 모노 %dk ≈ %.1f kHz 까지, 스테레오 %dk ≈ %.1f kHz 까지 (그 위는 잘림 — libmp3lame 저역 통과)' % (
        cur_mono, lowpass(1, cur_mono), cur_st, lowpass(2, cur_st)))
    whatif = {}
    for s in (1.2, 2.0):   # FABLE 3.4 의 효과음 길이 목표로 온다면
        whatif[s] = all_new(cur_mono, cur_st, s)
    print('효과음이 모두 FABLE 길이로 온다면 (지금 kbps, 모두 새 파일): 1.2초 → %.0f KB · 2.0초 → %.0f KB / 예산 %d KB' % (whatif[1.2] / KB, whatif[2.0] / KB, A['matchBudgetKB']))
    res = {'teams': teams, 'pitch': pitch.get('id'), 'haveBytes': have, 'totalBytes': round(t), 'budgetBytes': budget, 'ok': t <= budget, 'kinds': rows, 'estSec': est,
           'lengthSources': srcs, 'lowpassKHz': {'mono': lowpass(1, cur_mono), 'stereo': lowpass(2, cur_st)}, 'sfxWhatIf': {str(k): round(v) for k, v in whatif.items()}}
    if a.solve:
        # 모노(효과음 · 음성) · 스테레오(음악 · 배경음) kbps 고르기: 예산의 95% 안에서, FABLE 3.4 목표(스테레오 96k)에 대한 비율의 작은 쪽을 가장 크게.
        # 길이는 위의 길이 (있는 파일은 실제, --lengths 는 원본, 나머지는 가정) — 진짜 파일이 오면 다시 돌린다
        best = None
        for st in (64, 80, 96, 112, 128):
            for mo in (40, 48, 56, 64, 80, 96):
                tt = all_new(mo, st)
                if tt > budget * 0.95: continue
                score = (min(mo / 64, st / 96), tt)
                if best is None or score > best[0]: best = (score, mo, st, tt)
        if best:
            print('고른 kbps (이 길이로 모든 파일을 다시 다듬는다고 보고): 효과음 · 음성 모노 %dk (≈%.1f kHz), 음악 · 배경음 스테레오 %dk (≈%.1f kHz) → %.0f KB (FABLE 3.4 의 96k 스테레오 · 64k 모노로는 %.0f KB)' % (
                best[1], lowpass(1, best[1]), best[2], lowpass(2, best[2]), best[3] / KB, all_new(64, 96) / KB))
            res['solve'] = {'monoKbps': best[1], 'stereoKbps': best[2], 'estBytes': round(best[3]), 'lowpassKHz': {'mono': lowpass(1, best[1]), 'stereo': lowpass(2, best[2])}}
        else:
            print('예산 95%% 안에 드는 kbps 조합이 없음 (가장 낮은 40k 모노 · 64k 스테레오로 %.0f KB) — 효과음 길이를 줄이거나 예산을 다시 정할 것' % (all_new(40, 64) / KB))
            res['solve'] = None
    return res

# ───────────────────────── 명령 ─────────────────────────

def main(argv):
    ap = argparse.ArgumentParser(prog='audio_finish.py', description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest='cmd')
    def common(p, many=False):
        p.add_argument('--assets', default=os.path.join(HK, 'assets'), help='에셋 뿌리 (기본 herokick/assets; 시험은 tools/pipeline/.work/_stage/assets)')
        p.add_argument('--kbps', type=int, help='kbps 를 바꿈 (기본: 규격표)')
        p.add_argument('--allow-bad', action='store_true', help='검사(BAD)를 통과하지 못해도 열쇠 자리에 쓴다 — 기본은 안 씀 (게임은 합성음 그대로)')
        if many:
            p.add_argument('--partial', action='store_true', help='통과한 것만 쓴다 (기본: 하나라도 BAD 면 아무것도 안 씀)')
        p.add_argument('--json', action='store_true')
    def level(p):
        g = p.add_mutually_exclusive_group()
        g.add_argument('--target', type=float, help='크기 목표 LUFS (효과음 · 음성 LUFS-M 최대, 음악 · 배경음 LUFS-I). dBFS 아님')
        g.add_argument('--peak', type=float, help='참꼭짓점 목표 dBFS (예: FABLE 3.4 음성 -6). 상한 -3 보다 높으면 거절')
    p = sub.add_parser('one', help='소리 하나 → 열쇠 하나'); common(p); level(p)
    p.add_argument('inp'); p.add_argument('--key', required=True); p.add_argument('--no-trim', action='store_true')
    p = sub.add_parser('batch', help='폴더 → 열쇠들 (모두 통과해야 씀)'); common(p, True)
    p.add_argument('dir'); p.add_argument('--kind', required=True, choices=['sfx', 'voice', 'music', 'amb'])
    p = sub.add_parser('loop', help='음악 · 배경음 순환'); common(p); level(p)
    p.add_argument('inp'); p.add_argument('--key', required=True); p.add_argument('--loop-sec', type=float); p.add_argument('--bpm', type=float); p.add_argument('--bars', type=int)
    p.add_argument('--xfade', type=float)
    p = sub.add_parser('layers', help='세 겹 섞기 (몸통 + 날 + 꼬리 [+ 원소 색])'); common(p); level(p)
    for L in LAYER_ORDER: p.add_argument('--' + L)
    p.add_argument('--key', required=True); p.add_argument('--gains', default='0,0,0,0'); p.add_argument('--offsets', default='0,0,0,0')
    p = sub.add_parser('recipes', help='sfx_layers.json 의 조리법으로 섞기 (모두 통과해야 씀)'); common(p, True)
    p.add_argument('--materials', required=True); p.add_argument('--only')
    p = sub.add_parser('measure', help='크기 재기'); p.add_argument('files', nargs='+'); p.add_argument('--json', action='store_true')
    p = sub.add_parser('measure-synth', help='게임 합성음의 크기 → 목표'); p.add_argument('dir'); p.add_argument('--write', action='store_true')
    p = sub.add_parser('budget', help='한 경기 소리 묶음 크기'); p.add_argument('--assets'); p.add_argument('--pitch'); p.add_argument('--teams'); p.add_argument('--solve', action='store_true'); p.add_argument('--json', action='store_true')
    p.add_argument('--lengths', help='받은 원본 폴더 (하위 폴더 포함) — 이름이 맞는 파일의 실제 길이로 셈 (파일이 다듬어지기 전에 예산을 다시 본다)')
    p.add_argument('--sfx-sec', type=float, help='없는 효과음의 길이 가정 (기본 %.1f초) — 예: 1.2, 2.0 (FABLE 3.4)' % EST_SEC['sfx'])
    a = ap.parse_args(argv)
    if not a.cmd: ap.print_help(); return 0
    try:
        return run(a)
    except SystemExit as e:   # 한 파일 명령의 깔끔한 오류 → BAD 한 줄 (--json 이면 {"ok": false, "error": …}), 게임 파일은 그대로
        if isinstance(e.code, str):
            if getattr(a, 'json', False): print(json.dumps([{'ok': False, 'key': getattr(a, 'key', None), 'error': e.code, 'written': False}], ensure_ascii=False))
            else: print('BAD %s — %s\n     → 쓰지 않음 (게임 파일 그대로)' % (getattr(a, 'key', '') or a.cmd, e.code))
            return 1
        raise

def run(a):
    if a.cmd == 'measure': measure_cmd(a.files, a.json); return 0
    if a.cmd == 'measure-synth': measure_synth(a); return 0
    if a.cmd == 'budget':
        r = budget_cmd(a)
        if a.json: print(json.dumps(r, ensure_ascii=False, indent=1))
        return 0 if r['ok'] else 1
    if a.cmd == 'recipes':
        out, missing = recipes_cmd(a)
        wrote, held = commit_all(out, a.allow_bad, a.partial)
        if a.json: print(json.dumps({'results': out, 'missing': missing, 'written': wrote, 'held': held}, ensure_ascii=False, indent=1))
        else:
            for r in out: print(fmt(r) + ('\n     ← ' + r['src'] if r.get('src') and 'error' not in r else ''))
            if missing:
                print('재료가 없어 못 섞은 것 %d개: %s' % (len(missing), ', '.join('%s(%s)' % (k, ','.join(v)) for k, v in missing.items())))
            print('섞음 %d개 · 합 %.1f KB · 못 섞음 %d개 · 씀 %d개%s' % (len(out), sum(r['bytes'] for r in out) / KB, len(missing), wrote,
                                                              (' — BAD 가 있어 아무것도 쓰지 않음 (통과한 것만: --partial)' if held and not wrote else '')))
        return 0 if all(r['ok'] for r in out) else 1
    results = []
    if a.cmd == 'one':
        _, spec, _, _ = kind_of(a.key)
        x = decode(a.inp, spec['channels'])
        la = {} if spec.get('loop') else None
        results.append(finish(x, a.key, a.assets, a.target, a.kbps, not a.no_trim, la, os.path.basename(a.inp), a.peak))
    elif a.cmd == 'loop':
        _, spec, _, _ = kind_of(a.key)
        if not spec.get('loop'): raise SystemExit('%s 는 순환하지 않는 열쇠 (victory · defeat 는 한 번 · 효과음은 one)' % a.key)
        x = decode(a.inp, spec['channels'])
        results.append(finish(x, a.key, a.assets, a.target, a.kbps, True, {'loop_sec': a.loop_sec, 'bpm': a.bpm, 'bars': a.bars, 'xfade': a.xfade}, os.path.basename(a.inp), a.peak))
    elif a.cmd == 'layers':
        g = [float(v) for v in a.gains.split(',')]; o = [float(v) for v in a.offsets.split(',')]
        layers = [(getattr(a, L), g[i] if i < len(g) else 0, o[i] if i < len(o) else 0) for i, L in enumerate(LAYER_ORDER) if getattr(a, L)]
        if len(layers) < 2: raise SystemExit('겹이 둘 이상 필요 (--body --blade --tail --elem)')
        x = mix_layers(layers)
        results.append(finish(x, a.key, a.assets, a.target, a.kbps, True, None, ' + '.join(os.path.basename(l[0]) for l in layers), a.peak))
    elif a.cmd == 'batch':
        files = sorted(f for f in glob.glob(os.path.join(a.dir, '*')) if os.path.splitext(f)[1].lower() in ('.wav', '.mp3', '.ogg', '.flac', '.m4a'))
        for f in files:
            name = os.path.splitext(os.path.basename(f))[0]
            key = 'audio/%s/%s.mp3' % (a.kind, name)
            try:
                _, spec, _, _ = kind_of(key)
                x = decode(f, spec['channels'])
                la = {} if spec.get('loop') else None
                results.append(finish(x, key, a.assets, None, a.kbps, True, la, os.path.basename(f)))
            except SystemExit as e:
                results.append({'ok': False, 'key': key, 'error': str(e), 'bytes': 0, 'src': os.path.basename(f)})
    if a.cmd == 'batch':
        wrote, held = commit_all(results, a.allow_bad, a.partial)
    else:
        wrote, held = commit_all(results, a.allow_bad, False)
    if a.json: print(json.dumps(results, ensure_ascii=False, indent=1))
    else:
        for r in results: print(fmt(r))
        nbad = sum(1 for r in results if not r['ok'])
        if len(results) > 1:
            print('%d개 · 합 %.1f KB · 문제 %d개 · 씀 %d개%s' % (len(results), sum(r['bytes'] for r in results) / KB, nbad, wrote,
                                                      (' — BAD 가 있어 아무것도 쓰지 않음, 게임은 그대로 (통과한 것만: --partial, 모두: --allow-bad)' if nbad and not wrote else '')))
    return 0 if all(r['ok'] for r in results) else 1

if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
