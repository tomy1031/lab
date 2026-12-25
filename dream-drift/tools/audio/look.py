"""look.py — pictures of sounds, for checking them without ears.
  python -I tools/audio/look.py sheet <folder with meta.json> out.jpg [name part…]   small spectrograms of many short sounds
  python -I tools/audio/look.py song  <folder> out.jpg <name…>                        long spectrograms with loudness curves
meta.json: [[file name without .f32, sample rate, channels, loops?], …]; .f32 = interleaved 32-bit floats. Prints LUFS, peak and the share of bass / middle / treble."""
import json, sys, os
import numpy as np
from PIL import Image, ImageDraw
from scipy.signal import lfilter, stft

def load(folder, f, ch): return np.fromfile(os.path.join(folder, f + '.f32'), np.float32).reshape(-1, ch).T
def kweight(x, sr):
    # the two filters of ITU-R BS.1770, worked out for any sample rate
    f0, G, Q = 1681.974450955533, 3.999843853973347, 0.7071752369554196
    K = np.tan(np.pi * f0 / sr); Vh = 10 ** (G / 20); Vb = Vh ** 0.4996667741545416; a0 = 1 + K / Q + K * K
    x = lfilter([(Vh + Vb * K / Q + K * K) / a0, 2 * (K * K - Vh) / a0, (Vh - Vb * K / Q + K * K) / a0], [1, 2 * (K * K - 1) / a0, (1 - K / Q + K * K) / a0], x)
    f0, Q = 38.13547087602444, 0.5003270373238773; K = np.tan(np.pi * f0 / sr); a0 = 1 + K / Q + K * K
    return lfilter([1, -2, 1], [1, 2 * (K * K - 1) / a0, (1 - K / Q + K * K) / a0], x)
def blocks(x, sr, w=0.4, hop=0.1):
    y = sum(np.cumsum(np.concatenate([[0], kweight(c, sr) ** 2])) for c in x); n, h = int(w * sr), int(hop * sr); i = np.arange(0, max(1, x.shape[1] - n), h)
    return -0.691 + 10 * np.log10((y[np.minimum(i + n, len(y) - 1)] - y[i]) / n * (2 if x.shape[0] == 1 else 1) + 1e-12)
def lufs(x, sr):
    b = blocks(x, sr); b = b[b > -70]
    if not len(b): return -99.0
    e = lambda v: 10 * np.log10(np.mean(10 ** (v / 10)))
    g = b[b > e(b) - 10]; return float(e(g))
def bands(x, sr):
    m = x.mean(0); P = np.abs(np.fft.rfft(m)) ** 2; f = np.fft.rfftfreq(len(m), 1 / sr); t = P.sum() + 1e-12
    return [float(P[(f >= a) & (f < b)].sum() / t) for a, b in ((0, 250), (250, 2000), (2000, 6000), (6000, 24000))]
STOPS = np.array([[8, 8, 24], [60, 20, 110], [170, 40, 110], [245, 120, 50], [255, 235, 150]], float)
def paint(x, sr, w, h, lo=40, hi=16000, top=None):
    m = x.mean(0); n = 1024 if len(m) < sr * 6 else 2048; m = np.pad(m, (0, max(0, n - len(m))))
    f, t, Z = stft(m, sr, nperseg=n, noverlap=n * 3 // 4); D = 20 * np.log10(np.abs(Z) + 1e-7); top = D.max() if top is None else top
    ys = np.geomspace(lo, min(hi, sr / 2 * .98), h)[::-1]; yi = np.clip(np.searchsorted(f, ys), 0, len(f) - 1); xi = np.linspace(0, D.shape[1] - 1, w).astype(int)
    u = np.clip((D[yi][:, xi] - (top - 72)) / 72, 0, 1) * 4; k = np.minimum(u.astype(int), 3); a = (u - k)[..., None]
    return Image.fromarray((STOPS[k] * (1 - a) + STOPS[k + 1] * a).astype(np.uint8))
def main():
    mode, folder, out, *names = sys.argv[1:]; meta = json.load(open(os.path.join(folder, 'meta.json')))
    if mode == 'sheet':
        pick = [m for m in meta if not names or any(n in m[0] for n in names)]; W, H, c = 176, 120, 9; img = Image.new('RGB', (c * W, (len(pick) + c - 1) // c * H), '#111'); d = ImageDraw.Draw(img)
        for i, (f, sr, ch, loop) in enumerate(pick):
            x = load(folder, f, ch); X, Y = i % c * W, i // c * H; s = x.shape[1] / sr; img.paste(paint(x, sr, W - 4, 74), (X, Y + 13)); p = np.abs(x).max(0); q = np.array_split(p, W - 4)
            for j, v in enumerate(q): a = int(min(1, v.max() if len(v) else 0) * 14); d.line([(X + j, Y + 102 - a), (X + j, Y + 102 + a)], fill='#7fd')
            d.text((X + 2, Y + 1), f'{f[2:]} {s:.1f}s', fill='#fff')
        img.save(out, quality=88); return
    W, H = 1560, 190; pick = [m for n in names for m in meta if m[0] == n]; img = Image.new('RGB', (W, H * len(pick)), '#111'); d = ImageDraw.Draw(img)
    for i, (f, sr, ch, loop) in enumerate(pick):
        x = load(folder, f, ch); Y = i * H; L = lufs(x, sr); b = bands(x, sr); img.paste(paint(x, sr, W, 140), (0, Y + 14)); v = blocks(x, sr); y = np.interp(np.linspace(0, len(v) - 1, W), np.arange(len(v)), v)
        d.line([(j, Y + 187 - max(0, min(32, (q + 40) * 1.1))) for j, q in enumerate(y)], fill='#7fd'); s = x.shape[1] / sr
        for k in range(0, int(s), 10): d.line([(k / s * W, Y + 14), (k / s * W, Y + 20)], fill='#fff')
        side = np.sqrt(np.mean((x[0] - x[-1]) ** 2) / (np.mean((x[0] + x[-1]) ** 2) + 1e-12)); txt = f'{f}  {s:.1f}s  {L:.1f} LUFS  peak {np.abs(x).max():.2f}  <250 {b[0]:.0%}  <2k {b[1]:.0%}  <6k {b[2]:.0%}  >6k {b[3]:.1%}  width {side:.2f}'; d.text((4, Y + 1), txt, fill='#fff'); print(txt)
    img.save(out, quality=88)
main()
