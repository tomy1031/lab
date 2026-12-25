#!/usr/bin/env python3
# textures.py — skin.webp: twelve surfaces of the reef, 4 × 3 cells of 256 px, each tiles (red, green: slope; blue: how light the stain is).
#   python tools/blender/courses/coral/textures.py assets/courses/coral/skin.webp
import sys
import numpy as np
from PIL import Image
N = 256; rng = np.random.default_rng(3); Y, X = np.mgrid[0:N, 0:N] / N
k = np.hypot(*np.meshgrid(np.fft.fftfreq(N) * N, np.fft.fftfreq(N) * N))
def band(f, w=0.35): n = np.fft.ifft2(np.fft.fft2(rng.normal(size=(N, N))) * np.exp(-(np.log(np.maximum(k, 1e-3) / f) / w) ** 2)).real; return n / n.std()          # noise whose waves are 1/f of the tile long
def fbm(f0=2, o=5): return sum(band(f0 * 2 ** i, 0.5) * 0.55 ** i for i in range(o)) / 1.6
def cells(n, jit=0.35):   # distance to the nearest and second nearest of n × n jittered points, and a random number per cell
    d1 = np.full((N, N), 9.0); d2 = d1.copy(); idn = np.zeros((N, N))
    for j in range(n):
        for i in range(n):
            px, py, r = (i + 0.5 * (j % 2) + 0.5 + rng.uniform(-jit, jit)) / n, (j + 0.5 + rng.uniform(-jit, jit)) / n, rng.random()
            dx, dy = np.abs(X - px), np.abs(Y - py); dx = np.abs(dx - np.round(dx)); dy = np.abs(dy - np.round(dy)); d = np.hypot(dx, dy) * n
            near = d < d1; d2 = np.where(near, d1, np.minimum(d2, d)); idn = np.where(near, r, idn); d1 = np.where(near, d, d1)
    return d1, d2, idn
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
def cell(h, stain, slope): gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * slope; gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * slope; return np.stack([0.5 - gx, 0.5 + gy, stain], -1)
out = []
f = fbm(); out.append(cell(f, 0.5 + 0.045 * f, 0.10))                                                                                   # flat
d, e, r = cells(18, 0.28); h = ss(0.62, 0.1, d); out.append(cell(h, 0.40 + 0.20 * h - 0.10 * ss(0.18, 0.05, d) + 0.03 * fbm(3), 0.9))      # polyps
n = band(13, 0.22); h = ss(-0.55, 0.75, n); out.append(cell(h, 0.24 + 0.36 * h + 0.03 * fbm(3), 0.8))                                     # brain
d, e, r = cells(13, 0.25); rim = ss(0.0, 0.30, e - d); star = 0.5 + 0.5 * np.cos(np.arctan2(np.sin(Y * 82), np.sin(X * 82)) * 6); h = 1 - rim * 0.8 + 0.5 * ss(0.2, 0.05, d); out.append(cell(h, 0.60 - 0.26 * rim + 0.16 * ss(0.22, 0.05, d), 0.7))   # stars
d, e, r = cells(15, 0.4); d3, _, _ = cells(6, 0.4); p = np.maximum(ss(0.34, 0.2, d), ss(0.26, 0.16, d3)); out.append(cell(-p, 0.56 - 0.36 * p + 0.05 * fbm(4), 0.8))   # pores
w = Y * 14 + 0.10 * band(3, 0.4); h = 0.5 + 0.5 * np.sin(w * 2 * np.pi) + 0.25 * np.sin(w * 6 * np.pi); out.append(cell(h, 0.44 + 0.10 * h + 0.03 * fbm(4), 0.35))     # ribs
f = fbm(3, 6); d, e, r = cells(9, 0.45); h = f * 0.8 - 0.8 * ss(0.12, 0.0, e - d) + 0.5 * (r > 0.6); d2, _, _ = cells(22, 0.45); h -= 0.7 * ss(0.25, 0.1, d2); out.append(cell(h, np.clip(0.47 + 0.10 * f - 0.14 * ss(0.10, 0, e - d) + 0.10 * (r - 0.5) - 0.12 * ss(0.25, 0.1, d2), 0.1, 0.9), 0.45))   # crust
f = fbm(2, 6); d, e, r = cells(20, 0.48); pit = ss(0.18, 0.08, d) * (r > 0.55); v = np.exp(-np.abs(band(3, 0.5) + 0.3 * f) * 9); out.append(cell(f * 0.35 - pit, 0.53 + 0.06 * f - 0.18 * pit - 0.07 * v, 0.5))   # marble
f = fbm(2, 5); sc = np.exp(-np.abs(band(5, 0.3)) * 28) * (band(2) > 0.3); out.append(cell(f * 0.3, 0.50 + 0.07 * f + 0.10 * sc, 0.25))   # hide
j = np.floor(Y * 16); u = (X * 12 + 0.5 * (j % 2)) % 1 - 0.5; v = (Y * 16) % 1; h = (1 - v) * ss(0.5, 0.36, np.hypot(u, v * 0.55 - 0.05)); out.append(cell(h, 0.40 + 0.22 * h, 0.5))   # scales
f = fbm(12, 4); out.append(cell(f, 0.5 + 0.09 * f, 0.30))                                                                               # grain
f = fbm(2, 6); g = ss(0.1, 0.5, f); out.append(cell(f * 0.4 + g * 0.5, 0.42 + 0.22 * g + 0.04 * fbm(9, 3), 0.5))                          # patina
im = np.concatenate([np.concatenate(out[i * 4:i * 4 + 4], 1) for i in range(3)], 0)
Image.fromarray((np.clip(im, 0, 1) * 255).round().astype(np.uint8)).save(sys.argv[1], quality=66, method=6)
