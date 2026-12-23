#!/usr/bin/env python3
"""voice_shift.py — 녹음 대사의 높이를 반음 단위로 옮기고, 옮긴 것이 멀쩡한지 숫자로 견준다 (크레딧 0).

  python3 tools/pipeline/voice_shift.py <in.wav> --key audio/voice/<이름>.mp3 --semitones -3 [--formant tempo|shifted|preserved] [--assets DIR] [--target -20.5]

길이는 그대로 두고 높이만 옮긴 뒤 audio_finish.py one 으로 다른 대사와 같은 크기 · 꼭짓점 · kbps 로 다듬는다.
  tempo     = 느리게 돌려 낮춘 뒤(테이프처럼 — 성도의 울림까지 낮아져 몸이 큰 사람의 소리) atempo 로 길이를 되돌린다. 물소리가 가장 적다 (기본)
  shifted   = rubberband, 울림도 함께.   preserved = rubberband, 울림은 두고 목청만
견주는 값: 길이, LUFS-M, 꼭짓점, 목청 높이의 중앙값과 옮긴 반음, 배음 대 잡음(HNR — 뚝 떨어지면 쇳소리 · 물소리), 크기 윤곽의 닮음(10 ms, 1 = 같음).
"""
import argparse, json, os, subprocess, sys, tempfile
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from audio_finish import decode, loudness, db, SR  # noqa: E402


def pitch_track(x, lo=90, hi=520):
    """40 ms 창의 자기 상관 → (f0, HNR dB) 목록. 소리가 있고 주기가 뚜렷한 창만"""
    n, hop = int(0.04 * SR), int(0.01 * SR)
    top = max(np.sqrt(np.mean(x[i:i + n] ** 2)) for i in range(0, len(x) - n, hop))
    w = np.hanning(n)
    aw = np.fft.irfft(np.abs(np.fft.rfft(w, 4 * n)) ** 2)[:n]
    out = []
    for i in range(0, len(x) - n, hop):
        s = x[i:i + n]
        if np.sqrt(np.mean(s ** 2)) < top * 0.12:
            continue
        s = (s - s.mean()) * w
        r = np.fft.irfft(np.abs(np.fft.rfft(s, 4 * n)) ** 2)[:n]
        r = r / (r[0] + 1e-12) / (aw / aw[0] + 1e-6)
        a, b = int(SR / hi), int(SR / lo)
        k = a + int(np.argmax(r[a:b]))
        for d in (2, 3):                                    # 한 옥타브 아래를 고른 것을 되돌린다
            j = k // d
            if j >= a and r[max(a, j - 3):j + 4].max() > 0.88 * r[k]:
                k = max(a, j - 3) + int(np.argmax(r[max(a, j - 3):j + 4]))
        p = min(0.9999, r[k])
        if p > 0.5:
            out.append((SR / k, 10 * np.log10(p / (1 - p)), i // hop))
    return np.array(out) if out else np.zeros((0, 3))


def look(path):
    x = decode(path, 1).reshape(-1)
    t = pitch_track(x)
    f = np.fft.rfft(x * np.hanning(len(x)))
    p = np.abs(f) ** 2
    hz = np.arange(len(p)) * SR / len(x)
    env = np.sqrt(np.convolve(x ** 2, np.ones(441) / 441, 'same')[::441])
    return {'sec': len(x) / SR, 'lufsM': float(loudness(x.reshape(-1, 1), 'M')[0]), 'peakDb': db(float(np.abs(x).max())), 'f0': float(np.median(t[:, 0])) if len(t) else 0,
            'hnr': float(np.median(t[:, 1])) if len(t) else 0, 'voiced': len(t), 'centroid': float((hz * p).sum() / p.sum()), 'env': env, 'track': t}


def like(a, b):
    n = min(len(a), len(b))
    best = 0
    for k in range(-3, 4):                                  # 몇 창의 밀림은 봐준다
        u, v = a[max(0, k):n + min(0, k)], b[max(0, -k):n - max(0, k)]
        m = min(len(u), len(v))
        best = max(best, float(np.corrcoef(u[:m], v[:m])[0, 1]))
    return best


def moved(a, b):
    """같은 때의 창끼리 목청 높이의 비 → 반음의 중앙값 (둘 다 주기가 뚜렷한 창만)"""
    B = {int(r[2]): r[0] for r in b}
    d = [12 * np.log2(min((B[j] for j in range(int(r[2]) - 2, int(r[2]) + 3) if j in B), key=lambda v: abs(12 * np.log2(v / r[0]) + 3)) / r[0]) for r in a if any(j in B for j in range(int(r[2]) - 2, int(r[2]) + 3))]
    return round(float(np.median(d)), 2) if d else None


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('inp'); ap.add_argument('--key', required=True); ap.add_argument('--semitones', type=float, required=True)
    ap.add_argument('--formant', choices=['tempo', 'shifted', 'preserved'], default='tempo'); ap.add_argument('--assets', default=os.path.join(HERE, '..', '..', 'assets')); ap.add_argument('--target', default='-20.5')
    a = ap.parse_args()
    with tempfile.TemporaryDirectory() as td:
        wav = os.path.join(td, 'shifted.wav')
        r = 2 ** (a.semitones / 12)
        af = f'aresample={SR},asetrate={round(SR * r)},aresample={SR}:resampler=swr:filter_size=64,atempo={1 / r:.6f}' if a.formant == 'tempo' else f'rubberband=pitch={r:.6f}:formant={a.formant}:pitchq=quality:transients=mixed:window=standard'
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', a.inp, '-af', af, '-ar', str(SR), '-ac', '1', '-c:a', 'pcm_s16le', wav], check=True)
        out = subprocess.run([sys.executable, os.path.join(HERE, 'audio_finish.py'), 'one', wav, '--key', a.key, '--assets', a.assets, '--target', a.target], capture_output=True, text=True)
        if out.returncode:
            sys.exit(out.stdout + out.stderr)
        ref = os.path.join(td, 'ref')
        os.makedirs(ref)
        subprocess.run([sys.executable, os.path.join(HERE, 'audio_finish.py'), 'one', a.inp, '--key', a.key, '--assets', ref, '--target', a.target], check=True, capture_output=True)
        b, c = look(os.path.join(ref, a.key)), look(os.path.join(a.assets, a.key))
    rep = {'key': a.key, 'formant': a.formant, 'before': {k: round(v, 2) for k, v in b.items() if k not in ('env', 'track')}, 'after': {k: round(v, 2) for k, v in c.items() if k not in ('env', 'track')},
           'semitones': moved(b['track'], c['track']), 'envelope': round(like(b['env'], c['env']), 3)}
    print(json.dumps(rep, ensure_ascii=False))


if __name__ == '__main__':
    main()
