#!/usr/bin/env python3
# textures.py — the pictures of the candy course, made of formulas: python textures.py assets/courses/candy
#   sweets.webp   4 × 3 surfaces (names below), each 256 px and tiling: red, green = slope, blue = light and dark (0.5 = as it is)
#   billow.webp   the top of a cloud, tiling: red, green = slope, blue = height
import os, sys
import numpy as np
from PIL import Image
from scipy import ndimage as nd

N = 256
CELLS = ['smooth', 'sponge', 'biscuit', 'waffle', 'icing', 'piping', 'choc', 'sugar', 'cookie', 'shingle', 'weave', 'blocks']
rng = np.random.default_rng(7)
y, x = np.mgrid[0:N, 0:N] / N
blur = lambda a, s: nd.gaussian_filter(a, s, mode='wrap')
unit = lambda a: (a - a.min()) / max(1e-9, a.max() - a.min())
noise = lambda s, k=None: unit(blur(rng.standard_normal((N, N)), k or s))


def dots(n, r0, r1, n2=N):  # height of the nearest of n round bumps (0…1), tiling
    h = np.zeros((n2, n2)); Y, X = np.mgrid[0:n2, 0:n2] / n2
    for cx, cy, r in zip(rng.random(n), rng.random(n), r0 + (r1 - r0) * rng.random(n) ** 2):
        dx, dy = (X - cx + .5) % 1 - .5, (Y - cy + .5) % 1 - .5; h = np.maximum(h, np.sqrt(np.clip(1 - (dx * dx + dy * dy) / (r * r), 0, 1)) * min(1, r / r1 + .3))
    return h


def cell(name):
    """height (0…1 ≈ depth of the relief), its strength, and extra shade"""
    if name == 'smooth': return np.zeros((N, N)), 0, np.full((N, N), .5)
    if name == 'sponge': h = 1 - blur(dots(330, .008, .030) * .9 + dots(26, .03, .06) * .7, .8); return h, 7, .5 + (h - h.mean()) * .42 + (noise(18) - .5) * .12
    if name == 'biscuit': h = blur(rng.random((N, N)), 1.1) * 2.2 + noise(5) * .8 - blur(dots(60, .006, .013), .7) * 1.4; h = unit(h); return h, 5, .5 + (h - h.mean()) * .45 + (noise(22) - .5) * .22
    if name == 'waffle':
        e = np.minimum(np.abs((x * 4) % 1 - .5), np.abs((y * 4) % 1 - .5)) ; w = np.clip((.5 - np.maximum(np.abs((x * 4) % 1 - .5), np.abs((y * 4) % 1 - .5))) / .30, 0, 1); h = 1 - w * w * (3 - 2 * w); h = blur(h, 1.2) + noise(3) * .06; return unit(h), 9, .5 + (h - .45) * .34 + (noise(20) - .5) * .12
    if name == 'icing': h = np.sin((y * 5 + .35 * np.sin(x * 2 * np.pi) + noise(16) * .8) * 2 * np.pi) * .5 + noise(9) * .9; h = unit(blur(h, 2)); return h, 5, .5 + (h - .5) * .10
    if name == 'piping': h = np.abs(np.sin(x * 8 * np.pi)) ** .7; return blur(h, 1), 8, .5 + (blur(h, 1.5) - .62) * .42
    if name == 'choc': h = unit(noise(12) + .4 * noise(5)); return h, 2.2, .5 + (h - .5) * .12
    if name == 'sugar': h = unit(blur(dots(900, .006, .018), .5)); return h, 6, .5 + (h - h.mean()) * .30
    if name == 'cookie':
        c = dots(17, .035, .06); h = unit(noise(4) * .55 + blur(rng.random((N, N)), 1) * .9); m = blur((c > .25).astype(float), 1.1); return unit(h * (1 - m) + (1.0 + c) * m), 9, np.clip(.5 + (h - h.mean()) * .35, 0, 1) * (1 - m) + .16 * m
    if name == 'shingle':  # rows of round biscuits laid like tiles
        h = np.zeros((N, N)); s = h.copy(); rows, cols = 6, 5
        for r in range(rows + 1, -2, -1):
            v = (y * rows - r); u = (x * cols + (.5 if r % 2 else 0)) % 1 - .5; r2 = (u / .49) ** 2 + (np.clip(v - .78, 0, 9) / .56) ** 2; on = (v > -.2) & (v < 1.36) & (r2 < 1); lift = .35 + .62 * np.clip((v + .2) / 1.56, 0, 1); edge = np.clip((1 - np.sqrt(np.clip(r2, 0, 1))) / .16, 0, 1) ** .5
            h = np.where(on, lift * (.55 + .45 * edge), h); s = np.where(on, .52 + .10 * edge - .16 * np.clip(.22 - v, 0, 1) + (((r % rows) * 7 + np.floor(x * cols + (.5 if r % 2 else 0)) % cols * 3) % 5 - 2) * .025, s)
        h = blur(h, .8) + noise(2.2) * .04; return unit(h), 8, blur(s, .7) + (noise(4) - .5) * .06
    if name == 'weave': h = .5 + .25 * np.sin(x * 48 * np.pi) + .25 * np.sin(y * 48 * np.pi); return h, 2, .5 + (h - .5) * .10
    if name == 'blocks':
        r = np.floor(y * 4); u = (x * 3 + .5 * (r % 2)) % 1; v = (y * 4) % 1; d = np.minimum(np.minimum(u, 1 - u) / 3, np.minimum(v, 1 - v) / 4) * 12; e = np.clip(d / .28, 0, 1); h = np.sqrt(1 - (1 - e) ** 2) + blur(dots(500, .006, .014), .5) * .10; return unit(h), 7, .5 - .26 * (1 - e) ** 3 + (h - h.mean()) * .08 + ((r * 3 + np.floor(x * 3 + .5 * (r % 2)) % 3 * 5) % 4 - 1.5) * .012


def pack(h, k, s, up=-1):  # up: 1 for pictures three.js turns over (textures), -1 for layers of an array
    gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * k; gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * k; n = np.sqrt(gx * gx + gy * gy + 1)
    return np.stack([.5 - .5 * gx / n, .5 + up * .5 * gy / n, np.clip(s, 0, 1)], -1)


def save(a, path, **k): Image.fromarray(np.clip(np.round(a * 255), 0, 255).astype(np.uint8)).save(path, 'WEBP', method=6, **k); print(path, os.path.getsize(path) // 1024, 'KB')


def billow(M=512):
    """heaps on heaps: the upper surface of many balls, small ones sitting on big ones"""
    Y, X = np.mgrid[0:M, 0:M] / M; h = np.zeros((M, M))
    for n, r0, r1, sit in ((26, .10, .19, .0), (150, .045, .085, .45), (620, .018, .036, .5), (2200, .007, .014, .5)):
        base = blur2(h, M * r0 * .5)
        for cx, cy, r in zip(rng.random(n), rng.random(n), r0 + (r1 - r0) * rng.random(n)):
            dx, dy = (X - cx + .5) % 1 - .5, (Y - cy + .5) % 1 - .5; d2 = dx * dx + dy * dy; m = d2 < r * r; b = base[int(cy * M) % M, int(cx * M) % M] - r * sit; h[m] = np.maximum(h[m], b + np.sqrt(r * r - d2[m]))
    return unit(blur2(h, .7))


blur2 = lambda a, s: nd.gaussian_filter(a, s, mode='wrap')
if __name__ == '__main__':
    out = sys.argv[1]; os.makedirs(out, exist_ok=True); sheet = np.zeros((N * 3, N * 4, 3))
    for i, c in enumerate(CELLS): sheet[i // 4 * N:(i // 4 + 1) * N, i % 4 * N:(i % 4 + 1) * N] = pack(*cell(c))
    save(sheet, os.path.join(out, 'sweets.webp'), quality=74); save(pack(h := billow(), 14, h, 1), os.path.join(out, 'billow.webp'), quality=70)
