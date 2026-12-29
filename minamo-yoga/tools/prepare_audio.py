#!/usr/bin/env python3
"""tools/prepare_audio.py <元の音の フォルダ> — フリー音源を この アプリ用に 整える（要 ffmpeg, numpy, scipy）。

音楽: 長い 曲は 6〜7 分に 切り、4 kHz より 上を おだやかに 落として、-25 LUFS に そろえる（前後は フェード。つなぎは アプリが 重ねる）。
自然: 短い 継ぎ目なしの 輪に する。mp3 の 前後の すきまを さけるため、輪の 前後に 0.25 秒ずつ 余分を つけ、アプリは 内側だけを くり返す。
"""
import sys, os, subprocess, numpy as np
from scipy import signal
SRC, OUT = sys.argv[1], os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'audio', 'music'); os.makedirs(OUT, exist_ok=True)
MUSIC = [('Kalimba Relaxation Music.mp3', 'kalimba', 0, 420), ('HoliznaCC0 - 20 Minute Meditation 11.mp3', 'morning', 28, 400), ('HoliznaCC0 - DreamScape.mp3', 'night', 20, 440), ('Infinite Peace.mp3', 'lobby', 0, 70)]
for f, name, ss, t in MUSIC:
    af = f"afade=t=in:d=6,afade=t=out:st={t-8}:d=8,treble=g=-7:f=4000,highpass=f=35,loudnorm=I=-25:TP=-4:LRA=7"
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-ss', str(ss), '-t', str(t), '-i', f'{SRC}/{f}', '-af', af, '-ar', '44100', '-ac', '2', '-b:a', '96k', '-map_metadata', '-1', f'{OUT}/{name}.mp3'], check=True)
fs = 32000
# name, start, length, crossfade, lowpass, highpass, target rms dB
NATURE = [('birds', 8, 58, 5, 7000, 300, -34), ('stream', 20, 40, 4, 4200, 90, -30), ('summer-night', 0, None, 1.5, 6000, 200, -34), ('wind', 0, None, 3, 900, 50, -32)]
for name, ss, L, x, lp, hp, tgt in NATURE:
    a = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', f'{SRC}/{name}.ogg', '-ac', '1', '-ar', str(fs), '-f', 'f32le', '-'], capture_output=True, check=True).stdout, np.float32).astype(np.float64)
    a = a[int(ss*fs):]; a = a[:int((L + x)*fs)] if L and len(a) > (L + x)*fs else a
    a = signal.sosfilt(signal.butter(2, [hp, lp], 'band', fs=fs, output='sos'), a)[int(.3*fs):]
    n = int(x*fs); w = np.linspace(0, 1, n); body = a[n:].copy(); body[-n:] = body[-n:]*np.cos(w*np.pi/2) + a[:n]*np.sin(w*np.pi/2)   # 等パワーで 頭と 尻を つなぐ
    pad = int(.25*fs); body *= 10**(tgt/20)/np.sqrt((body**2).mean()); body = np.tanh(body*1.0/.5)*.5
    out = np.concatenate([body[-pad:], body, body[:pad]]).astype(np.float32)
    dst = f'{OUT}/{name}.mp3'
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(fs), '-ac', '1', '-i', '-', '-b:a', '64k', dst], input=out.tobytes(), check=True)
    print(name, 'loop', round(len(body)/fs, 3), 's')
