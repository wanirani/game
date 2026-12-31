#!/usr/bin/env python3
"""녹음한 대사가 글과 같은지 이 컴퓨터 안에서 확인한다 (Higgsfield 의 sandbox_exec 를 쓰지 않는다: 부를 때마다 소유자에게 허용 창이 뜬다).

  <venv>/bin/python tools/pipeline/asr_check.py [--model small] [--lang ko|fr|…] <파일.mp3> …
  python3 -m venv <venv> && <venv>/bin/pip install faster-whisper    # 게임과 무관한 도구라 작업 폴더에만 깐다

파일마다 한 줄: 이름 | 언어(확률) | 들린 글 | 첫 소리 · 끝 소리(초) | 걸린 시간. 소리는 ffmpeg 로 16 kHz 로 푼다.
"""
import argparse, os, subprocess, time
import numpy as np
from faster_whisper import WhisperModel

ap = argparse.ArgumentParser()
ap.add_argument('--model', default='small'); ap.add_argument('--lang'); ap.add_argument('--threads', type=int, default=1)
ap.add_argument('files', nargs='+')
a = ap.parse_args()
m = WhisperModel(a.model, device='cpu', compute_type='int8', cpu_threads=a.threads)
for p in a.files:
    t = time.time()
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', p, '-f', 'f32le', '-ac', '1', '-ar', '16000', '-'], capture_output=True, check=True).stdout
    seg, info = m.transcribe(np.frombuffer(raw, np.float32), language=a.lang, beam_size=5, word_timestamps=True, condition_on_previous_text=False)
    seg = list(seg); w = [x for s in seg for x in (s.words or [])]
    span = f'{w[0].start:.2f}~{w[-1].end:.2f}' if w else '-'
    print(f"{os.path.basename(p)} | {info.language} {info.language_probability:.2f} | {''.join(s.text for s in seg).strip()} | {span} | {time.time() - t:.1f}s", flush=True)
