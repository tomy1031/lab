#!/usr/bin/env python3
# backdrop.py — assets/sky/coral.webp: what stands far away in the water, painted in layers: ridges with tables, fans and
# chimneys of coral, kelp, and the towers of the sunken city. Upper half: colour, lower half: how much it covers; the picture goes
# all round from −8° to 90° above the horizon.   python tools/blender/courses/coral/backdrop.py assets/sky/coral.webp
import sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
W, H = 4096, 1024; K = 2; rng = np.random.default_rng(21); Y0 = 8 / 98; deg = H * K / 98; px = W * K / 360
def base(a): return (H * K - 1) - (a + 8) * deg   # elevation in degrees → row
def layer(lo, hi, dens, city=False, kelp=False):
    im = Image.new('L', (W * K, H * K), 0); d = ImageDraw.Draw(im); x = np.arange(W * K); t = x / (W * K) * 2 * np.pi
    r = sum(np.sin(t * f + rng.uniform(0, 6.3)) / f ** 0.75 for f in (2, 3, 5, 9, 14, 23, 41)); r = (r - r.min()) / (r.max() - r.min()); ridge = lo + (hi - lo) * r ** 1.4
    d.polygon([(0, H * K)] + [(int(i), base(ridge[i])) for i in range(0, W * K, 6)] + [(W * K, base(ridge[0])), (W * K, H * K)], fill=255)
    def at(a): i = int(a % 360 * px) % (W * K); return i, base(ridge[i])
    for _ in range(dens):
        a = rng.uniform(1, 359); X, Y = at(a); s = rng.uniform(0.6, 1.6) * deg * (hi - lo) / 6; k = rng.integers(0, 5)
        if k == 0:    # table
            d.polygon([(X - s * .12, Y + s), (X - s * .08, Y - s * .9), (X + s * .08, Y - s * .9), (X + s * .12, Y + s)], fill=255); d.ellipse([X - s * 1.1, Y - s * 1.12, X + s * 1.1, Y - s * .82], fill=255)
        elif k == 1:  # chimneys
            for j in range(4): w = s * rng.uniform(.10, .2); q = X + (j - 1.5) * s * .32; h = s * rng.uniform(.8, 2.0); d.rounded_rectangle([q - w, Y - h, q + w, Y + s], w * .6, fill=255)
        elif k == 2:  # branches
            for j in range(9): b = -1.2 + j * .3; q = s * rng.uniform(1, 1.6); d.line([(X, Y + s * .4), (X + np.sin(b) * q * .6, Y - np.cos(b) * q * .5), (X + np.sin(b * .7) * q, Y - np.cos(b * .7) * q)], fill=255, width=max(2, int(s * .11)))
        elif k == 3:  # head
            d.ellipse([X - s, Y - s * .9, X + s, Y + s * .9], fill=255)
        else:         # pinnacle
            P = [(X - s * .9, Y + s)]; P += [(X + (-.8 + 1.6 * u) * s * (1 - .3 * np.sin(np.pi * u)), Y - s * 2.6 * np.sin(np.pi * u) ** .7 * rng.uniform(.85, 1.1)) for u in np.linspace(0, 1, 9)]; d.polygon(P + [(X + s * .9, Y + s)], fill=255)
    if kelp:
        for a0 in kelp:
            for _ in range(20):
                X, Y = at(a0 + rng.normal(0, 11)); h = rng.uniform(5, 16) * deg; p = rng.uniform(0, 6); L = [(X + np.sin(u * 5 + p) * deg * .35 * u, Y + 10 - h * u) for u in np.linspace(0, 1, 14)]; d.line(L, fill=255, width=6)
                for q in L[2:]: s = deg * 1.1; g = 1 if rng.random() < .5 else -1; d.polygon([q, (q[0] + g * s, q[1] - s * .5), (q[0] + g * s * 1.5, q[1] + s * .1), (q[0] + g * s * .6, q[1] + s * .15)], fill=255)
    if city:
        for a0, n in city:
            for _ in range(n):
                X, Y = at(a0 + rng.normal(0, 13)); w = rng.uniform(.5, 1.3) * deg; h = rng.uniform(3, 10) * deg * np.exp(-((X / px - a0) / 16) ** 2) + deg * 2
                d.rectangle([X - w, Y - h, X + w, Y + 30], fill=255); d.rectangle([X - w * 1.25, Y - h * 1.0, X + w * 1.25, Y - h * .96], fill=255)
                if rng.random() < .5: d.pieslice([X - w * 1.15, Y - h - w * 1.3, X + w * 1.15, Y - h + w * 1.3], 180, 360, fill=255); d.line([(X, Y - h - w * 1.2), (X, Y - h - w * 2.2)], fill=255, width=5)
                else: d.polygon([(X - w * .95, Y - h), (X - w * .45, Y - h - w * 2.2), (X, Y - h - w * 3.9), (X + w * .45, Y - h - w * 2.2), (X + w * .95, Y - h)], fill=255)
                for j in range(int(h / deg / 1.5)): yy = Y - h + (j * 1.5 + .7) * deg; d.pieslice([X - w * .35, yy, X + w * .35, yy + w * .9], 180, 360, fill=0); d.rectangle([X - w * .35, yy + w * .45, X + w * .35, yy + w * .8], fill=0)
    return np.asarray(im.resize((W, H), Image.LANCZOS), float) / 255
el = 90 - (np.arange(H) + .5) / H * 98; el = el[:, None]
out = np.zeros((H, W, 3)); A = np.zeros((H, W))
for (lo, hi, dens, city, kelp, col, foot, al, blur) in (
    (3.5, 13, 120, [(205, 26), (40, 14)], None, '#3ab8d0', '#1f9cc0', .62, 1.6), (1.5, 9.0, 170, None, [120, 300], '#1c8fb4', '#1b93ba', .72, 1.0), (-1, 5.5, 130, None, [70, 255], '#15799f', '#1a8bb2', .85, .6)):
    m = np.asarray(Image.fromarray((layer(lo, hi, dens, city, kelp) * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(blur)), float) / 255
    c, f = (np.array([int(q[i:i + 2], 16) for i in (1, 3, 5)], float) / 255 for q in (col, foot)); k = np.clip((el - lo + 2) / (hi - lo + 5), 0, 1)[..., None]; C = f * (1 - k) + c * k   # towards the foot it melts into the water
    up = np.clip(m - np.roll(m, 3, 0), 0, 1)[..., None]; C = C + up * np.array([.10, .16, .14]); a = (m * al * np.clip((el + 7) / 5, 0, 1))[..., None]; out = out * (1 - a) + C * a; A = A * (1 - a[..., 0]) + a[..., 0]
rgb = np.where(A[..., None] > .004, out / np.maximum(A[..., None], .004), np.array([.12, .60, .75]))
Image.fromarray((np.clip(np.concatenate([rgb, np.repeat(A[..., None], 3, 2)], 0), 0, 1) * 255).round().astype(np.uint8)).save(sys.argv[1], quality=60, method=6)
