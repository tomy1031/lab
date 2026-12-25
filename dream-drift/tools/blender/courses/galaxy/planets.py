#!/usr/bin/env python3
# planets.py — the pictures of the things in the sky: the gas giant and the ice planet (bands stirred by jets and whirls), the
# giant's ring, a cratered moon, the spiral galaxy; and the grading of the painted nebula.
#   python tools/blender/courses/galaxy/planets.py <out folder> [name …]      (numpy, scipy, pillow)      sky: planets.py <out folder> sky=<picture of tools/sky>
import sys, os
import numpy as np
from PIL import Image
from scipy.ndimage import map_coordinates, gaussian_filter, zoom

OUT = sys.argv[1]; WANT = sys.argv[2:]; os.makedirs(OUT, exist_ok=True)
rgb = lambda h: np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], float) / 255
sm = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
save = lambda n, a, q=82, **k: (Image.fromarray(np.clip(a * 255 + .5, 0, 255).astype(np.uint8)).save(os.path.join(OUT, n), quality=q, method=6, **k), print(n, os.path.getsize(os.path.join(OUT, n)) // 1024, 'KB'))


def noise(w, h, f, rng, oct=5, wrapy=False):
    """smooth noise that repeats from left to right"""
    out = np.zeros((h, w)); a = 1; t = 0
    for _ in range(oct):
        fx, fy = max(2, int(f)), max(2, int(f * h / w)); g = rng.normal(size=(fy + 3, fx)); g = np.concatenate([g, g[:, :4]], 1) if not wrapy else g
        y = np.linspace(0, fy, h, endpoint=False) + 1; x = np.linspace(0, fx, w, endpoint=False); Y, X = np.meshgrid(y, x, indexing='ij')
        out += a * map_coordinates(g[:, :fx], [Y, X], order=3, mode='grid-wrap'); t += a * a; a *= .55; f *= 2.05
        if fx > w / 3: break
    return out / np.sqrt(t)


def planet(name, bands, W, seed, jets, storms, steps=46, swirl=1.0, detail=.1):
    """bands: [(latitude −1…1, colour)] from south to north"""
    rng = np.random.default_rng(seed); w, h = W * 2, W; lat = np.linspace(1, -1, h)[:, None]; X, Y = np.meshgrid(np.arange(w, dtype=float), np.arange(h, dtype=float))
    ls = np.array([b[0] for b in bands]); cs = np.array([rgb(b[1]) for b in bands]); l = lat + noise(w, h, 5, rng, 5) * .014
    img = np.stack([np.interp(l, ls, cs[:, i]) for i in range(3)], -1) * (1 + detail * noise(w, h, 7, rng, 7)[..., None] * np.array([1, .9, .8])) * (1 + .05 * np.interp(lat, np.linspace(-1, 1, 90), rng.normal(size=90))[..., None])
    u = np.interp(lat[:, 0], np.linspace(-1, 1, jets), rng.normal(size=jets) * 1.1)[:, None]; shear = np.abs(np.gradient(gaussian_filter(u[:, 0], 6)))[:, None]; shear /= shear.max()
    psi = noise(w, h, 13, rng, 4) * 26 * (.25 + shear) * swirl; coslat = np.sqrt(np.clip(1 - lat ** 2, .02, 1))
    for (sx, sl, rx, ry, k, c) in storms:                                                        # whirls: a colour and a turning current
        dx = (X / w - sx + .5) % 1 - .5; q = (dx * w / (rx * w)) ** 2 + ((lat - sl) / ry) ** 2; psi += k * rx * w * np.exp(-q * 1.1); a = np.exp(-(q ** 1.6))[..., None]; ring = np.exp(-((np.sqrt(q) - 1.15) / .16) ** 2)[..., None]
        img = img * (1 - a) + rgb(c) * (1 + .08 * noise(w, h, 24, rng, 3)[..., None]) * a; img = img * (1 - ring * .5) + rgb('#fff1da') * ring * .5
    vy, vx = np.gradient(psi); vx, vy = vy + u * 1.4, -np.roll(psi, -1, 1) / 2 + np.roll(psi, 1, 1) / 2
    for i in range(steps):
        P = [np.clip(Y - vy, 0, h - 1), (X - vx) % w]
        new = np.stack([map_coordinates(img[..., c], P, order=1, mode='grid-wrap') for c in range(3)], -1); img = new
    img = np.stack([gaussian_filter(img[..., c], .4) * 1.35 - gaussian_filter(img[..., c], 3) * .35 for c in range(3)], -1)   # crisp again
    im = Image.fromarray(np.clip(img * 255, 0, 255).astype(np.uint8)).resize((W, W // 2), Image.LANCZOS); save(name, np.asarray(im) / 255., 84)


if not WANT or 'giant' in WANT:
    planet('giant.webp', [(-1, '#5b3f8e'), (-.86, '#8a5aa8'), (-.72, '#d98a78'), (-.62, '#ffd9a6'), (-.5, '#e79a5c'), (-.4, '#b65a48'), (-.3, '#f4b878'), (-.17, '#ffe9c4'), (-.05, '#f6c98a'), (.05, '#d8784a'), (.15, '#a8503f'), (.24, '#f0a868'),
                          (.36, '#ffe3b4'), (.47, '#e08e62'), (.56, '#9a5a78'), (.66, '#d79aa0'), (.78, '#7f5fb0'), (1, '#4b3f96')], 1536, 5, 26,
           [(.30, -.30, .040, .115, 1.0, '#ff6f4e'), (.62, .30, .017, .05, -.9, '#fff3dc'), (.70, .31, .013, .04, -.9, '#fff3dc'), (.16, .42, .015, .045, -.8, '#ffe9cc'), (.86, -.55, .018, .05, .8, '#ffd9b0')], 60, 1.0, .09)
if not WANT or 'ice' in WANT:
    planet('ice.webp', [(-1, '#f2ffff'), (-.8, '#c4f4ff'), (-.6, '#5fd0ea'), (-.4, '#2f9fd6'), (-.2, '#46c6e0'), (0, '#a6f2f0'), (.2, '#3fb4dc'), (.42, '#2a7fcc'), (.6, '#59c4e6'), (.8, '#d6fbff'), (1, '#ffffff')], 768, 11, 12,
           [(.25, .22, .03, .09, .8, '#eafcff'), (.7, -.25, .02, .06, -.8, '#1f6fc0')], 46, 1.5, .07)
if not WANT or 'ring' in WANT:                                                                   # from the inner to the outer edge; brightness follows density
    rng = np.random.default_rng(3); w = 1024; x = np.linspace(0, 1, w); n = lambda f, s: gaussian_filter(np.random.default_rng(s).normal(size=w), w / f) * np.sqrt(w / f) * 1.9
    d = .62 + .22 * n(18, 1) + .16 * n(60, 2) + .12 * n(190, 3)
    for c, r, k in ((.36, .017, .96), (.40, .006, .6), (.71, .008, .9), (.86, .02, .7), (.12, .03, .5)): d *= 1 - k * np.exp(-((x - c) / r) ** 4)
    d = np.clip(d * sm(0, .07, x) * (1 - .25 * sm(.8, 1, x)), 0, 1); t = np.clip(x + .1 * n(12, 5), 0, 1)[:, None]
    c = rgb('#c98a6a') * (1 - sm(0, .3, t)) + rgb('#ffe6be') * sm(0, .3, t) * (1 - sm(.35, .6, t)) + rgb('#cfe4ff') * sm(.35, .6, t) * (1 - sm(.75, 1, t)) + rgb('#b9a8ff') * sm(.75, 1, t); c = c * (.8 + .3 * d[:, None])
    a = np.concatenate([c, d[:, None]], 1)[None].repeat(16, 0); save('ring.webp', a, 92)
if not WANT or 'moon' in WANT:                                                                   # r, g: the slope (0.5 = level), b: brightness
    rng = np.random.default_rng(8); w, h = 1024, 512; X, Y = np.meshgrid((np.arange(w) + .5) / w * 2 * np.pi, (np.arange(h) + .5) / h * np.pi); N = np.stack([np.sin(Y) * np.cos(X), np.cos(Y), np.sin(Y) * np.sin(X)], -1); H = noise(w, h, 6, rng, 7) * .012; A = .66 + .07 * noise(w, h, 4, rng, 5)
    for i in range(420):
        c = rng.normal(size=3); c /= np.linalg.norm(c); r = .012 + .20 * rng.random() ** 5 + .02 * rng.random(); d = np.arccos(np.clip(N @ c, -1, 1)) / r; m = d < 2.6
        z = np.where(d < 1, (d ** 2 - 1) * .5 + np.exp(-(d / .22) ** 2) * (.22 if r > .05 else 0), 0) + np.exp(-((d - 1.02) / .16) ** 2) * .24; H += np.where(m, z * r * .5, 0)
        if rng.random() < .22: ph = rng.random() * 6; A += np.where(m, .16 * np.exp(-np.maximum(d - 1, 0) * 1.8), 0)     # young ones have bright rays
        A -= np.where(d < 1, .05, 0)
    gy, gx = np.gradient(H); gx *= w / (2 * np.pi) / np.maximum(np.sin(Y), .15); gy *= h / np.pi; save('moon.webp', np.stack([.5 - gx * .5, .5 - gy * .5, np.clip(A, 0, 1)], -1), 62)
if not WANT or 'spiral' in WANT:
    W = 1024; rng = np.random.default_rng(21); y, x = np.mgrid[0:W, 0:W]; x = (x + .5) / W * 2 - 1; y = (y + .5) / W * 2 - 1; r = np.hypot(x, y); th = np.arctan2(y, x); n1, n2 = noise(W, W, 9, rng, 6, True), noise(W, W, 22, rng, 5, True)
    ph = 2 * (th - 3.0 * np.log(r + .05)) + n1 * .55; arm = np.exp(-(np.abs((ph / (2 * np.pi)) % 1 - .5) / (.105 + .10 * r)) ** 2 * 1.0); arm2 = np.exp(-(np.abs((ph / (2 * np.pi) + .47) % 1 - .5) / .08) ** 2)
    dust = np.exp(-(np.abs((ph / (2 * np.pi) + .115) % 1 - .5) / .045) ** 2) * sm(.08, .2, r); disc = np.exp(-r * 3.0) * sm(1.0, .55, r)
    g = disc * (arm * (1.25 + .55 * n2) + arm2 * .35 + .16) * 2.1 * (1 - .75 * dust * (0.6 + .4 * n2)); core = np.exp(-(r / .085) ** 1.25) * 1.7 + np.exp(-(r / .2) ** 1.4) * .5
    t = np.clip(r * 1.55, 0, 1)[..., None]; col = rgb('#ffcf96') * (1 - sm(.08, .5, t)) + (rgb('#8f7dff') * .6 + rgb('#6fc4ff') * .5) * sm(.08, .5, t); im = np.clip(g, 0, None)[..., None] * col + core[..., None] * rgb('#ffe9c6')
    for i in range(2600):                                                                        # clusters and young pink clouds along the arms
        a = rng.random() * 2 * np.pi; q = .1 + .8 * rng.random() ** .8; px, py = int((np.cos(a) * q + 1) / 2 * W), int((np.sin(a) * q + 1) / 2 * W)
        if not (3 < px < W - 4 and 3 < py < W - 4) or rng.random() > g[py, px] * 1.6 + .04: continue
        s = 1 if rng.random() < .85 else 2; c = rgb('#ff8f9e') if rng.random() < .16 else rgb('#cfe4ff') if rng.random() < .7 else rgb('#fff0d0'); im[py - s:py + s + 1, px - s:px + s + 1] += c * (.16 + .5 * rng.random() ** 3)
    save('spiral.webp', np.clip(1 - np.exp(-im * 1.5), 0, 1) * sm(1.0, .8, r)[..., None], 84)
for w in WANT:
    if w.startswith('sky='):                                                                     # upper half: light, lower half: how much of the sky it hides. Deep space stays dark, the bright clouds glow
        a = np.asarray(Image.open(w[4:]).convert('RGB')).astype(float) / 255; h = a.shape[0] // 2; L = a[:h]; lum = L.max(-1, keepdims=True); W = a.shape[1]
        az = (np.arange(W) + .5) / W * 2 * np.pi - np.pi; el = (np.pi / 2 - (np.arange(h) + .5) / h * np.pi)[:, None]
        k = np.zeros((h, W))
        for a0, e0, sa, se, s in ((-.75, .30, .85, .42, 1.0), (.95, .10, .8, .34, .85), (2.6, .22, .6, .34, .6), (-2.2, .0, .5, .28, .5)):    # where the nebula shines: (direction, height, widths, strength); direction = atan2(z, x)
            d = (az - a0 + np.pi) % (2 * np.pi) - np.pi; k += s * np.exp(-(d / sa) ** 2 - ((el - e0) / se) ** 2)
        k = np.clip(k, 0, 1.15)[..., None]; out = L * (.22 + .9 * k) * (.35 + .75 * lum ** .8) * np.array([.86, .98, 1.12]); a[:h] = out; a[h:] *= .55 + .45 * k
        save('../../sky/galaxy.webp', a, 86)
