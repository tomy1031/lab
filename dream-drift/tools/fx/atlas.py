#!/usr/bin/env python3
"""tools/fx/atlas.py — draws the effects atlas: assets/fx/fx.webp and its table of places, js/fx/atlas.js.

    python tools/fx/atlas.py [--sheet preview.png]        (numpy, scipy, pillow)

Every sprite is computed here (distance functions, noise, small ray-marched volumes), nothing is taken from anywhere.
A texel holds two numbers instead of a colour, so the game can paint the same drawing in any pair of colours:
    alpha = coverage a          red = green = blue = a * heat
heat 0 paints the EDGE colour (the coloured rim of a flame, the shadow side of a puff), heat 1 the CORE colour
(the white-hot middle, the lit side). Storing a*heat keeps filtering and mip-maps free of dark fringes.
Sprites face up: what points "forward" (a flame's tip, a spark's head) points to the top of its cell.
"""
import argparse, os, sys
import numpy as np
from scipy import ndimage as ndi
from PIL import Image

W, H, C = 2048, 1024, 128          # atlas size, one cell
SS = 2                             # supersampling
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
rng = np.random.default_rng(20260)
A = np.zeros((H, W), np.float32)   # coverage
L = np.zeros((H, W), np.float32)   # coverage * heat
TABLE = []                         # (name, frames, x, y, w, h)

sstep = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
mix = lambda a, b, t: a + (b - a) * t


def grid(w, h=None):
    """x to the right, y up, the cell spans -1..1 across its width"""
    h = h or w
    x = (np.arange(w * SS) + 0.5) / (w * SS) * 2 - 1
    y = -((np.arange(h * SS) + 0.5) / (h * SS) * 2 - 1) * (h / w)
    return np.meshgrid(x, y)


def put(name, frames, cx, cy, w, h):
    """frames: list of (coverage, heat) at SS times the cell size; cx, cy in cells"""
    TABLE.append((name, len(frames), cx * C, cy * C, w, h))
    x = cx * C
    for a, l in frames:
        a = np.clip(a, 0, 1); l = np.clip(l, 0, 1)
        # nothing may touch the cell border: neighbours would bleed in from the smaller mip levels
        yy, xx = np.mgrid[0:a.shape[0], 0:a.shape[1]]
        m = np.minimum(np.minimum(xx, a.shape[1] - 1 - xx), np.minimum(yy, a.shape[0] - 1 - yy)) / SS
        a = a * sstep(1.0, 6.0, m)
        down = lambda v: v.reshape(h, SS, w, SS).mean((1, 3))
        A[cy * C:cy * C + h, x:x + w] = down(a)
        L[cy * C:cy * C + h, x:x + w] = down(a * l)
        x += w


# ---------------------------------------------------------------- noise
def tile_noise(shape, cells, seed):
    """smooth value noise that repeats along every axis; cells = lattice size per axis"""
    r = np.random.default_rng(seed).random(cells).astype(np.float32)
    co = np.meshgrid(*[np.arange(s) / s * c for s, c in zip(shape, cells)], indexing='ij')
    return ndi.map_coordinates(r, co, order=3, mode='grid-wrap')


def fbm(shape, cells, seed, octaves=4, gain=0.5):
    out = np.zeros(shape, np.float32); amp = 1; tot = 0
    for o in range(octaves):
        out += amp * tile_noise(shape, [c * 2 ** o for c in cells], seed + o * 17); tot += amp; amp *= gain
    out /= tot
    return (out - out.mean()) / (out.std() + 1e-6) * 0.17 + 0.5


# ---------------------------------------------------------------- shapes
def needle(x, y, ang, r0, r1, wid):
    """a ray from the middle: a wedge wid wide at its foot that runs out to a point at r1"""
    u = x * np.cos(ang) + y * np.sin(ang); v = np.abs(-x * np.sin(ang) + y * np.cos(ang))
    t = np.clip((r1 - u) / (r1 - r0), 0, 1)
    return np.where((u > r0 * 0.2) & (u < r1), 1 - v / (wid * t ** 1.15 + 1e-4), -1)


def burst(seed, n=(9, 12)):
    """the white heart of a drift spark: a few fat, uneven thorns"""
    r = np.random.default_rng(seed); x, y = grid(256); d = np.hypot(x, y)
    k = r.integers(*n); f = np.full(x.shape, -1.0, np.float32); a0 = r.random() * 6.28
    for i in range(k):
        long = i % 3 == 0
        ang = a0 + (i + r.uniform(-0.3, 0.3)) / k * 2 * np.pi
        f = np.maximum(f, needle(x, y, ang, 0, r.uniform(0.72, 0.94) if long else r.uniform(0.34, 0.58), r.uniform(0.13, 0.19) if long else r.uniform(0.12, 0.2)))
    f = np.maximum(f, 1 - d / 0.3)
    body = sstep(0.0, 0.12, f); inner = sstep(0.05, 0.5, f)
    glow = np.exp(-(d / 0.4) ** 2) * 0.55
    a = np.maximum(body, glow)
    return a, np.maximum(inner, 0.5 * np.exp(-(d / 0.3) ** 2)) * mix(1, 0.75, sstep(0.2, 0.9, d))


def fur(seed):
    """the coloured fur of hair-thin rays around it"""
    r = np.random.default_rng(seed); x, y = grid(256); d = np.hypot(x, y); a = np.zeros_like(x)
    k = 74
    for i in range(k):
        ang = (i + r.uniform(-0.6, 0.6)) / k * 2 * np.pi
        big = r.random() ** 2.2
        n = needle(x, y, ang, 0, 0.42 + 0.52 * big, r.uniform(0.016, 0.05))
        a = np.maximum(a, sstep(0, 0.55, n) * r.uniform(0.35, 0.95))
    a *= 1 - sstep(0.3, 0.98, d) * 0.75
    halo = np.exp(-(d / 0.42) ** 2) * 0.62
    a = 1 - (1 - a) * (1 - halo)
    return a, np.exp(-(d / 0.27) ** 2) * 0.75


def flame(frame, n=8, seed=5):
    """one frame of a looping tongue of fire: foot at the bottom, several tips licking up and breaking off"""
    w, h = 128, 256; x, y = grid(w, h); v = (y + 2) / 4                      # v 0 foot … 1 tip
    ph = frame / n; shape = (512, 256)
    n1, n2, n3 = fbm(shape, [3, 4], seed, 2), fbm(shape, [5, 6], seed + 50, 2), fbm(shape, [3, 2], seed + 90, 2)
    def at(nz, u, vv): return ndi.map_coordinates(nz, [(vv % 1) * shape[0], np.broadcast_to(u, vv.shape) % 1 * shape[1]], order=1, mode='grid-wrap') - 0.5
    # the pattern climbs whole tile lengths per loop, so the last frame runs into the first
    xx = x + at(n3, 0.3, 0.5 * v - ph) * 1.5 * v
    pinch = at(n3, x * 0.2 + 0.8, 0.5 * v - ph) * 0.5 * v
    width = 0.78 * np.clip(v / 0.2, 0, 1) ** 0.6 * (1 - v) ** 0.95 + 0.05
    f = 1 - (np.abs(xx) / np.maximum(width + pinch * 0.5, 0.03)) ** 1.7
    # tongues: ridges of the noise stretched along the flame, sharper towards the tip
    f = f * (1 - 0.35 * v) + at(n1, xx * 0.55 + 0.2, 0.42 * v - ph) * (0.4 + 3.6 * v) + at(n2, xx * 0.8 + 0.7, 0.7 * v - 2 * ph) * (0.2 + 3.0 * v) - 1.3 * v ** 2 - 9 * np.clip(v - 0.8, 0, 1)
    f *= sstep(0.0, 0.04, v)
    a = sstep(0.1, 0.24, f)
    return a, sstep(0.24, 0.85, f) * (1 - 0.6 * v ** 0.8)


def fireball(frame, n=8, seed=31):
    """a billow of fire: a hot round puff that swells, curls and burns away in crescents (played once)"""
    r = np.random.default_rng(seed); x, y = grid(C); t = frame / (n - 1); f = np.full(x.shape, -1.0)
    n1, n2 = fbm((256, 256), [3, 3], seed, 2), fbm((256, 256), [6, 6], seed + 4, 2)
    def at(nz, u, v): return ndi.map_coordinates(nz, [(v % 1) * 256, (u % 1) * 256], order=1, mode='grid-wrap') - 0.5
    wx, wy = x + at(n1, x * 0.3 + 0.2, y * 0.3 + 0.35 * t) * (0.3 + 0.8 * t), y + at(n1, x * 0.3 + 0.7, y * 0.3 + 0.35 * t + 0.4) * (0.3 + 0.8 * t)
    for i in range(10):
        a = i * 2.4 + r.uniform(0, 1); rad = (0.0 if i == 0 else r.uniform(0.24, 0.42)) * (0.75 + 0.6 * t); s = (0.5 if i == 0 else r.uniform(0.22, 0.34)) * (0.85 + 0.35 * min(1, 2 * t))
        q = 1 - np.hypot(wx - np.cos(a) * rad, wy - np.sin(a) * rad) / s; f = np.maximum(f, q) + 0.1 * np.clip(np.minimum(f, q), 0, 1)
    d = np.hypot(x + 0.1, y + 0.2)
    f += at(n2, x * 0.45, y * 0.45 + 0.4 * t) * (0.3 + 1.5 * t) - 1.15 * np.clip(t - 0.18, 0, 1) * (1.15 - 0.8 * np.clip(d, 0, 1)) - 0.35 * np.clip(t - 0.6, 0, 1) - 3 * np.clip(np.hypot(x, y) - 0.82, 0, 1)
    a = sstep(0.0, 0.2, f)
    return a, sstep(0.1, 0.62, f) * (1 - 0.3 * t)


# ---------------------------------------------------------------- lit volumes: puffs of smoke, and clumps of foam
def puff(frame, n=8, seed=3, lumps=26, N=88):
    """a cauliflower puff, ray-marched with one light from the upper left; it billows, thins and breaks up"""
    r = np.random.default_rng(seed); t = frame / (n - 1)
    g = ((np.arange(N) + 0.5) / N * 2 - 1) * 0.74
    z, yy, xx = np.meshgrid(g, -g, g, indexing='ij')
    f = np.full((N, N, N), -1.0, np.float32)
    for i in range(lumps):
        th = np.arccos(r.uniform(-1, 1)); ph = r.uniform(0, 6.28); rad = r.uniform(0.12, 0.4) if i else 0
        p = np.array([np.sin(th) * np.cos(ph), np.cos(th), np.sin(th) * np.sin(ph)]) * rad * (0.72 + 0.55 * t)
        p[1] += 0.06 * t
        s = r.uniform(0.24, 0.36) * (0.9 + 0.35 * t) * (1 - max(0, t - r.uniform(0.25, 0.75)) * 0.75)
        q = 1 - ((xx - p[0]) ** 2 + (yy - p[1]) ** 2 + (z - p[2]) ** 2) / s ** 2
        f = np.maximum(f, q) + 0.12 * np.minimum(np.maximum(f, 0), np.maximum(q, 0))
    nz = fbm((N, N, N), [5, 5, 5], seed + 7, 3, 0.55)
    edge = np.sqrt(xx ** 2 + yy ** 2 + z ** 2)
    dens = sstep(0.0, 0.8, f + (nz - 0.5) * (0.6 + 1.1 * t) - 0.2 * t - 3 * np.clip(edge - 0.6, 0, 1)) * mix(1, 0.42, t)
    # light transmittance: how much puff lies between each point and the light, walked in small steps
    ld = np.array([-0.52, 0.74, 0.42]); ld /= np.linalg.norm(ld)
    shift = np.array([-ld[2], ld[1], -ld[0]]) * 3.2                          # in voxels, axes (z, row, col); rows run downwards
    depth = np.zeros_like(dens); cur = dens
    for _ in range(9):
        cur = ndi.shift(cur, shift, order=1, mode='constant'); depth += cur
    light = np.exp(-depth * 0.3)
    # front to back
    T = np.ones((N, N), np.float32); lum = np.zeros((N, N), np.float32); cov = np.zeros((N, N), np.float32)
    for k in range(N - 1, -1, -1):
        a = 1 - np.exp(-dens[k] * 0.17); lum += T * a * light[k]; cov += T * a; T *= 1 - a
    lit = lum / np.maximum(cov, 1e-3)
    up = lambda v: ndi.zoom(v, C * SS / N, order=1)
    return up(cov) * mix(1, 0.75, t), 0.16 + 0.84 * sstep(0.12, 0.9, up(lit))


def lumps2d(x, y, items):
    """a union of soft discs shaded like little balls lit from the upper left → coverage, light"""
    a = np.zeros_like(x); l = np.zeros_like(x); top = np.full(x.shape, -1.0)
    for (px, py, s) in items:
        dx, dy = (x - px) / s, (y - py) / s; d2 = dx * dx + dy * dy
        nz = np.sqrt(np.clip(1 - d2, 0, 1)); hgt = nz * s
        c = sstep(1.0, 0.86, np.sqrt(d2)) if s > 0.03 else sstep(1.0, 0.5, np.sqrt(d2))
        shade = np.clip(0.36 + 0.62 * (-0.5 * dx + 0.68 * dy + 0.5 * nz), 0, 1)
        win = (hgt > top) & (c > 0.02)
        l = np.where(win, shade, l); top = np.where(win, hgt, top); a = np.maximum(a, c)
    return a, l


def splash(frame, n=8, seed=11):
    """thrown water: jets that fan out, run together below and pinch off into drops above; wet and shiny (played once)"""
    r = np.random.default_rng(seed); x, y = grid(C); t = frame / (n - 1); f = np.zeros_like(x)
    k = 0.36 + 0.64 * min(1, t * 1.5) ** 0.75
    for i in range(21):
        u = (i - 10) / 10; an = np.pi / 2 + u * 0.95 + r.normal(0, 0.07); sp = r.uniform(0.6, 1.0) * (1 - 0.3 * u * u) * 1.68; w = r.uniform(0.036, 0.078)
        tear = r.uniform(0.25, 0.7); wob = r.uniform(0, 6.28)
        for q in np.linspace(0.05, 1, 20):
            gone = sstep(q * 0.75 + 0.05, q * 0.75 + 0.3, t)                  # the foot runs dry first
            pinch = mix(1, 0.5 + 0.5 * np.cos(q * 26 + wob), sstep(tear - 0.25, tear + 0.15, t) * sstep(0.2, 0.5, q))
            s = w * (0.5 + 0.75 * q) * (1 - gone) * pinch * (1 - 0.35 * t); rr = q * sp * k
            if s < 0.012: continue
            px, py = np.cos(an) * rr * 0.92, -0.9 + np.sin(an) * rr - 0.42 * (q * t) ** 2
            f += np.exp(-((x - px) ** 2 + (y - py) ** 2) / (s * s) * 1.3) * 0.62
    # drops ahead of the jets
    for i in range(22):
        an = np.pi / 2 + r.normal(0, 0.62); sp = r.uniform(0.9, 1.75); s = r.uniform(0.016, 0.042) * (1 - 0.6 * t); rr = sp * (0.3 + 0.7 * t)
        px, py = np.cos(an) * rr * 0.92, -0.9 + np.sin(an) * rr - 0.5 * t * t; f += 1.1 * np.exp(-((x - px) ** 2 + (y - py) ** 2) / (s * s) * 1.3)
    f *= sstep(1.0, 0.9, np.maximum(np.abs(x), np.abs(y)))
    a = sstep(0.28, 0.42, f); h = ndi.gaussian_filter(np.minimum(f, 1.6) ** 0.6, 1.6); gy, gx = np.gradient(h)
    slope = gx * 0.55 + gy * 0.85                                             # rows run downwards: gy > 0 is a slope that looks up
    lit = 0.4 + slope * 7.5 + 0.9 * sstep(0.045, 0.1, slope)
    thin = sstep(0.95, 0.3, f)                                                # thin water lets the ground through
    return a * mix(0.92, 0.62, thin * (1 - sstep(0.04, 0.1, np.abs(slope)))), np.clip(lit, 0, 1)


# ---------------------------------------------------------------- single drawings
def glow():
    x, y = grid(C); d = np.hypot(x, y); a = np.clip(1 - d, 0, 1) ** 2.2
    return a, a ** 2


def flare():
    """hot core with a soft skirt"""
    x, y = grid(C); d = np.hypot(x, y)
    return np.maximum(sstep(0.5, 0.3, d), np.exp(-(d / 0.44) ** 2) * 0.9) * sstep(1.0, 0.75, d), sstep(0.5, 0.14, d)


def ring(r0=0.8, wid=0.1, rag=0.0, seed=1):
    x, y = grid(256 if rag else C); d = np.hypot(x, y); ang = np.arctan2(y, x)
    if rag:
        r = np.random.default_rng(seed); n = np.zeros_like(x)
        for k in range(2, 24): n += np.sin(ang * k + r.uniform(0, 6.28)) * r.normal() / k ** 0.75
        out = 0.05 * n * rag; inner = sstep(0.3, r0, d) ** 2.2
        streak = np.zeros_like(x)
        for k in range(18, 90, 3): streak += np.sin(ang * k + r.uniform(0, 6.28)) * r.normal()
        streak = 0.5 + 0.5 * np.tanh(streak * 0.28)
        a = np.where(d < r0 + out, inner * mix(0.35, 1.0, streak), 0) * 0.75
        rim = np.exp(-((d - r0 - out) / (wid * 0.5)) ** 2)
        return np.maximum(a, rim), rim ** 1.5
    a = np.exp(-((d - r0) / wid) ** 2)
    return a, np.exp(-((d - r0) / (wid * 0.45)) ** 2)


def streak(head=0.72, wid=0.17):
    """a thin line of light: rounded bright head near the top, a long tail running out"""
    x, y = grid(C); v = (y + 1) / 2
    w = wid * np.where(v < head, (np.clip(v, 0, 1) / head) ** 1.1, np.sqrt(np.clip(1 - ((v - head) / (0.95 - head)) ** 2, 0, 1)))
    q = 1 - np.abs(x) / (w + 1e-3)
    core = sstep(0, 0.45, q); hal = np.exp(-(x / (w * 1.5 + 0.02)) ** 2) * (v ** 1.4) * sstep(1.0, 0.86, v)
    return np.maximum(core * v ** 0.6, hal * 0.5), core * sstep(0.12, 0.8, v)


def beam():
    """a shaft of light: soft sides, bright foot"""
    x, y = grid(128, 256); v = (y + 2) / 4
    n = tile_noise((2, 512), [1, 11], 4)[0]; u = ((x * 0.5 + 0.5) * 511).astype(int)
    a = np.exp(-(x / 0.52) ** 2 * 1.3) * (0.55 + 0.75 * n[u]) * sstep(0.0, 0.04, v) * (1 - v) ** 0.75
    return a * sstep(1, 0.8, np.abs(x)), np.exp(-(x / 0.2) ** 2) * (1 - v)


def bolt(seed):
    """a crackle of electricity: a jagged line with forks"""
    r = np.random.default_rng(seed); x, y = grid(C); a = np.zeros_like(x); core = np.zeros_like(x)
    def line(p, q, w):
        nonlocal a, core
        ex, ey = q[0] - p[0], q[1] - p[1]; l2 = ex * ex + ey * ey + 1e-6
        t = np.clip(((x - p[0]) * ex + (y - p[1]) * ey) / l2, 0, 1); d = np.hypot(x - p[0] - ex * t, y - p[1] - ey * t)
        a = np.maximum(a, np.maximum(sstep(w * 1.5, w * 0.9, d), np.exp(-(d / (w * 3.4)) ** 2) * 0.5)); core = np.maximum(core, sstep(w * 1.1, w * 0.35, d))
    def path(px, py, ang, n, w, fork):
        for i in range(n):
            a2 = ang + r.uniform(-0.95, 0.95); s = r.uniform(0.2, 0.36) * (1 if fork else 0.7)
            q = (np.clip(px + np.cos(a2) * s, -0.8, 0.8), np.clip(py + np.sin(a2) * s, -0.88, 0.88))
            line((px, py), q, w * (1 - 0.6 * i / n)); px, py = q
            if fork and i in (1, 3): path(px, py, a2 + r.choice([-1, 1]) * r.uniform(0.7, 1.2), 3, w * 0.6, False)
    path(r.uniform(-0.2, 0.2), -0.86, np.pi / 2, 7, 0.06, True)
    return a, core


def twinkle():
    x, y = grid(C); d = np.hypot(x, y)
    f = 0.055 / (np.abs(x) + 0.03) * np.clip(1 - np.abs(y) / 0.92, 0, 1) ** 2 + 0.055 / (np.abs(y) + 0.03) * np.clip(1 - np.abs(x) / 0.92, 0, 1) ** 2
    f = np.clip(f - 0.18, 0, 1); a = np.maximum(sstep(0.0, 0.7, f), np.exp(-(d / 0.3) ** 2) * 0.7)
    return a, sstep(0.25, 0.95, f)


def toy_star():
    """a chubby five-pointed star cut like a gem: every arm has a light and a dark facet, a bright rim runs round it"""
    x, y = grid(C); y = y + 0.04; f = star_poly(x, y, 0.84, 0.46); s = 2 * np.pi / 5
    ang = np.arctan2(y, x) - np.pi / 2; k = np.floor(ang / (s / 2)); mid = (k + 0.5) * s / 2 + np.pi / 2
    side = np.where(k % 2 == 0, 1, -1); nx, ny = np.cos(mid + side * 0.95), np.sin(mid + side * 0.95)
    facet = np.clip(0.5 + 0.5 * (nx * -0.6 + ny * 0.8), 0, 1)
    facet = ndi.gaussian_filter(facet, 1.2)
    rim = sstep(0.02, 0.05, f) * sstep(0.12, 0.075, f)
    return sstep(0.0, 0.03, f), np.clip(sstep(0.0, 0.05, f) * mix(0.3, 0.95, facet) + rim * 0.35, 0, 1)


def star_poly(x, y, r1, r2, n=5):
    """distance to the edge of a star polygon with softly rounded points, positive inside"""
    pts = [(np.cos(np.pi / 2 + i * np.pi / n) * (r2 if i % 2 else r1), np.sin(np.pi / 2 + i * np.pi / n) * (r2 if i % 2 else r1)) for i in range(2 * n)]
    return poly(x, y, pts, 0.055)


def poly(x, y, pts, rnd=0.0):
    d = np.full(x.shape, 1e9); inside = np.zeros(x.shape, bool)
    for i in range(len(pts)):
        (ax, ay), (bx, by) = pts[i], pts[(i + 1) % len(pts)]
        ex, ey = bx - ax, by - ay; t = np.clip(((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey), 0, 1)
        d = np.minimum(d, np.hypot(x - ax - ex * t, y - ay - ey * t))
        c = ((ay > y) != (by > y)) & (x < (bx - ax) * (y - ay) / (by - ay + 1e-9) + ax); inside ^= c
    return np.where(inside, d, -d) + rnd


def swirl():
    """the vortex of light at a pipe mouth: two curled arms and a bright eye"""
    x, y = grid(C); d = np.hypot(x, y); ang = np.arctan2(y, x)
    s = 0.5 + 0.5 * np.cos(3 * ang + 9.5 * d); band = np.exp(-((d - 0.58) / 0.2) ** 2)
    a = np.maximum(band * sstep(0.25, 0.8, s) * 1.0, np.exp(-(d / 0.36) ** 2) * 0.85) + np.exp(-((d - 0.62) / 0.3) ** 2) * 0.22
    return a * sstep(0.98, 0.8, d), np.maximum(sstep(0.7, 1.0, s) * band * 0.9, np.exp(-(d / 0.24) ** 2))


def splat(seed, arms=11):
    """a splat seen from above: a wet blob with thrown drops, shiny on one side"""
    r = np.random.default_rng(seed); x, y = grid(256); items = [(0, 0, 0.46)]
    for i in range(arms):
        a = (i + r.uniform(-0.3, 0.3)) / arms * 6.28; far = r.uniform(0.5, 0.82); s = r.uniform(0.06, 0.13)
        items.append((np.cos(a) * 0.42, np.sin(a) * 0.42, r.uniform(0.12, 0.2)))
        for k in range(5): items.append((np.cos(a) * mix(0.42, far, k / 4), np.sin(a) * mix(0.42, far, k / 4), s * (0.55 + 0.16 * abs(k - 1.5))))
        if r.random() < 0.7: items.append((np.cos(a) * min(0.9, far + 0.13), np.sin(a) * min(0.9, far + 0.13), s * 0.42))
    f = np.zeros_like(x)
    for (px, py, s) in items: f += np.exp(-((x - px) ** 2 + (y - py) ** 2) / (s * s) * 1.6)
    a = sstep(0.3, 0.4, f); h = np.minimum(ndi.gaussian_filter(np.clip(f, 0, 1.0), 6), 1); gy, gx = np.gradient(h)
    lit = np.clip(0.55 + (gx * 0.6 + gy * 0.8) * 26, 0, 1)
    return a, lit


def scorch():
    x, y = grid(256); d = np.hypot(x, y); ang = np.arctan2(y, x); r = np.random.default_rng(8); n = np.zeros_like(x)
    for k in range(3, 40): n += np.sin(ang * k + r.uniform(0, 6.28)) * r.normal() / k ** 0.6
    f = 1 - d / (0.62 + 0.09 * n); a = sstep(0.0, 0.55, f) * 0.92
    rays = np.zeros_like(x)
    for i in range(26): rays = np.maximum(rays, sstep(0, 0.6, needle(x, y, r.uniform(0, 6.28), 0.2, r.uniform(0.6, 0.93), r.uniform(0.02, 0.05))))
    return np.maximum(a, rays * 0.6), sstep(0.35, 0.05, f) * a


def leaf():
    x, y = grid(C); v = (y + 0.9) / 1.8; w = 0.44 * np.sin(np.pi * np.clip(v, 0, 1) ** 0.8) ** 0.9
    q = w - np.abs(x - 0.06 * np.sin(v * 3)); a = np.maximum(sstep(0, 0.03, q), sstep(0.035, 0.015, np.abs(x)) * (np.abs(y) < 0.93))
    mid = sstep(0.045, 0.015, np.abs(x - 0.06 * np.sin(v * 3))); veins = sstep(0.8, 1, np.cos((v * 9 - np.abs(x) * 2.4) * 6.28))
    return a, np.clip(mix(0.35, 0.8, (x < 0.06 * np.sin(v * 3))) + 0.25 * mid - 0.2 * veins, 0, 1)


def blade():
    """three cut blades of grass"""
    x, y = grid(C); a = np.zeros_like(x); l = np.zeros_like(x)
    for (px, lean, h, w) in [(-0.25, -0.5, 1.5, 0.1), (0.05, 0.12, 1.75, 0.12), (0.3, 0.6, 1.35, 0.09)]:
        v = np.clip((y + 0.88) / h, 0, 1); cx = px + lean * v ** 2 * 0.8; ww = w * (1 - v) ** 0.6 * sstep(0, 0.05, v)
        q = sstep(0, 0.02, ww - np.abs(x - cx)) * ((y > -0.88) & (y < -0.88 + h)); a = np.maximum(a, q); l = np.where(q > 0.3, 0.35 + 0.5 * v + 0.2 * (x < cx), l)
    return a, l


def drop():
    x, y = grid(C); v = (y + 0.85) / 1.7
    w = np.where(v < 0.36, 0.44 * np.sqrt(np.clip(1 - ((v - 0.36) / 0.36) ** 2, 0, 1)), 0.44 * np.clip((1 - v) / 0.64, 0, 1) ** 1.35)
    q = w - np.abs(x); a = sstep(0, 0.03, q); spec = np.exp(-(((x + 0.16) / 0.07) ** 2 + ((y + 0.16) / 0.16) ** 2)); low = np.exp(-((x / 0.26) ** 2 + ((y + 0.58) / 0.13) ** 2))
    return a * (0.6 + 0.4 * sstep(0.16, 0.0, q)), np.clip(0.18 + 0.75 * low + spec * 1.2, 0, 1)


def bubble():
    x, y = grid(C); d = np.hypot(x, y) / 0.9; rim = np.exp(-((d - 0.93) / 0.07) ** 2) + 0.35 * np.exp(-((d - 0.8) / 0.16) ** 2)
    spec = np.exp(-(((x + 0.36) * 0.8 + (y - 0.36) * 0.6) / 0.2) ** 2 - (((x + 0.36) * -0.6 + (y - 0.36) * 0.8) / 0.1) ** 2) + 0.7 * np.exp(-(((x - 0.38) ** 2 + (y + 0.4) ** 2) / 0.012))
    a = np.clip(rim * 0.9 + spec + 0.1 * (d < 0.95), 0, 1) * sstep(1.06, 1.0, d)
    return a, np.clip(spec + rim * 0.4, 0, 1)


def confetti():
    x, y = grid(C); q = np.maximum(np.abs(x) / 0.42, np.abs(y + 0.12 * np.sin(x * 4)) / 0.72)
    return sstep(1.0, 0.94, q), np.clip(0.55 + 0.35 * np.sin(y * 3.2 + x), 0, 1)


def snow():
    x, y = grid(C); d = np.hypot(x, y); a = np.zeros_like(x); ang = np.arctan2(y, x); s = np.pi / 3
    b = np.abs((ang + s / 2) % s - s / 2); px, py = d * np.cos(b), d * np.sin(b)
    a = sstep(0.055, 0.03, py) * (px < 0.86)
    for r0 in (0.42, 0.64): a = np.maximum(a, sstep(0.05, 0.025, np.abs((px - r0) * 0.7 - py)) * (py < 0.24 * (1.1 - r0)))
    return np.maximum(a, np.exp(-(d / 0.5) ** 2) * 0.35), a


def note(two=False):
    x, y = grid(C); f = np.full(x.shape, -9.0)
    def head(cx, cy): return 1 - np.sqrt((((x - cx) * 0.94 + (y - cy) * 0.34) / 0.25) ** 2 + ((-(x - cx) * 0.34 + (y - cy) * 0.94) / 0.18) ** 2)
    def bar(x0, y0, x1, y1, w): ex, ey = x1 - x0, y1 - y0; t = np.clip(((x - x0) * ex + (y - y0) * ey) / (ex * ex + ey * ey), 0, 1); return 1 - np.hypot(x - x0 - ex * t, y - y0 - ey * t) / w
    if two:
        for g in (head(-0.45, -0.55), head(0.4, -0.42), bar(-0.24, -0.5, -0.24, 0.55, 0.07), bar(0.61, -0.36, 0.61, 0.7, 0.07), bar(-0.24, 0.56, 0.61, 0.7, 0.14)): f = np.maximum(f, g)
    else:
        for g in (head(-0.18, -0.58), bar(0.04, -0.5, 0.04, 0.72, 0.075), bar(0.05, 0.72, 0.42, 0.3, 0.12), bar(0.42, 0.3, 0.36, 0.02, 0.08)): f = np.maximum(f, g)
    return sstep(0.0, 0.16, f), sstep(0.05, 0.6, f)


def shard():
    """a chip of prism glass: three facets"""
    x, y = grid(C); f = poly(x, y, [(-0.1, 0.9), (0.55, 0.1), (0.15, -0.88), (-0.5, -0.2)]); a = sstep(0, 0.03, f)
    left = x < 0.03 + 0.05 * y; low = y < -0.05 + 0.35 * x
    l = np.where(left & ~low, 0.95, np.where(~left & ~low, 0.55, np.where(left, 0.4, 0.75)))
    return a * 0.95, np.clip(l + sstep(0.05, 0.0, f) * 0.5, 0, 1)


def sprinkle():
    x, y = grid(C); t = np.clip(y, -0.55, 0.55); d = np.hypot(x, y - t) / 0.3; nz = np.sqrt(np.clip(1 - d * d, 0, 1))
    return sstep(1.0, 0.9, d), np.clip(0.3 + 0.5 * nz - 0.8 * x + (d < 0.9) * np.exp(-((x + 0.1) / 0.05) ** 2) * 0.4, 0, 1)


def clod():
    """a crumb of earth or a pebble"""
    x, y = grid(C); r = np.random.default_rng(3); pts = [(np.cos(a) * s, np.sin(a) * s) for a, s in zip(np.linspace(0, 6.28, 10)[:-1], r.uniform(0.58, 0.88, 9))]
    f = poly(x, y, pts); a = sstep(0, 0.05, f); h = ndi.gaussian_filter(np.minimum(np.clip(f, 0, 1), 0.3) + 0.05 * fbm(x.shape, [6, 6], 77, 3), 4); gy, gx = np.gradient(h)
    return a, np.clip(0.42 + (gx * 0.6 + gy * 0.8) * 60, 0, 1)


def hexplate():
    x, y = grid(C); a = np.arctan2(y, x); d = np.hypot(x, y); s = np.pi / 3; q = d * np.cos((a % s) - s / 2) / 0.78
    rim = np.exp(-((q - 0.9) / 0.07) ** 2); return np.maximum(rim, 0.34 * (q < 0.92)) * sstep(1.02, 0.98, q), np.clip(rim + 0.35 * sstep(-0.3, 0.9, y - x), 0, 1)


def moon():
    """a crescent moon with a soft bevel"""
    x, y = grid(C); f = np.minimum(1 - np.hypot(x + 0.06, y) / 0.8, (np.hypot(x - 0.34, y - 0.2) - 0.62) / 0.8)
    return sstep(0.0, 0.04, f), np.clip(sstep(0.0, 0.05, f) * 0.35 + sstep(0.02, 0.2, f) * 0.45 + 0.25 * (y - x * 0.7), 0, 1)


def blob():
    """a dollop of cream"""
    x, y = grid(C); r = np.random.default_rng(6)
    a, l = lumps2d(x, y, [(0, -0.12, 0.6), (-0.42, 0.1, 0.32), (0.4, 0.02, 0.36), (0.02, 0.36, 0.38), (-0.3, -0.46, 0.3), (0.34, -0.46, 0.28), (0.1, 0.72, 0.16)])
    return a, np.clip(ndi.gaussian_filter(l, 3) * 1.15, 0, 1)


def petal():
    x, y = grid(C); v = (y + 0.85) / 1.7; w = 0.55 * np.sin(np.pi * np.clip(v, 0, 1) ** 1.25) ** 0.8; notch = sstep(0.0, 0.12, 0.98 - v - 0.12 * np.exp(-(x / 0.1) ** 2))
    a = sstep(0, 0.03, w - np.abs(x)) * notch
    return a, np.clip(0.35 + 0.5 * v + 0.2 * x, 0, 1)


def drops():
    """a pinch of fine spray"""
    r = np.random.default_rng(12); x, y = grid(C); it = []
    for _ in range(30): a, d = r.uniform(0, 6.28), r.uniform(0, 0.86) ** 0.8; it.append((np.cos(a) * d, np.sin(a) * d, r.uniform(0.02, 0.085) * (1.2 - d * 0.6)))
    a, l = lumps2d(x, y, it); return a, mix(0.3, 1, l)


def main():
    ap = argparse.ArgumentParser(); ap.add_argument('--sheet'); ap.add_argument('--fast', action='store_true'); a = ap.parse_args()
    put('burst', [burst(s) for s in (1, 2, 3, 4)], 0, 0, 256, 256)
    put('fur', [fur(s) for s in (11, 12, 13, 14)], 8, 0, 256, 256)
    put('flame', [flame(i) for i in range(8)], 0, 2, 128, 256)
    put('shock', [ring(0.8, 0.09, 1.0)], 8, 2, 256, 256)
    put('splat', [splat(5), splat(9, 13)], 10, 2, 256, 256)
    put('scorch', [scorch()], 14, 2, 256, 256)
    N = 40 if a.fast else 88
    put('puff', [puff(i, seed=3, N=N) for i in range(8)], 0, 4, 128, 128)
    put('wisp', [puff(i, seed=14, lumps=15, N=N) for i in range(8)], 8, 4, 128, 128)
    put('fireball', [fireball(i) for i in range(8)], 0, 5, 128, 128)
    put('splash', [splash(i) for i in range(8)], 8, 5, 128, 128)
    row = 6
    for i, (name, fr) in enumerate([('glow', glow()), ('flare', flare()), ('ring', ring()), ('streak', streak())]): put(name, [fr], i, row, 128, 128)
    put('bolt', [bolt(s) for s in (2, 5, 7, 9)], 4, row, 128, 128)
    for i, (name, fr) in enumerate([('twinkle', twinkle()), ('star', toy_star()), ('swirl', swirl()), ('hex', hexplate()), ('blob', blob()), ('drops', drops())]): put(name, [fr], 8 + i, row, 128, 128)
    put('beam', [beam()], 14, row, 128, 256)
    for i, (name, fr) in enumerate([('leaf', leaf()), ('blade', blade()), ('drop', drop()), ('bubble', bubble()), ('confetti', confetti()), ('snow', snow()), ('note', note()), ('notes', note(True)),
                                    ('shard', shard()), ('sprinkle', sprinkle()), ('clod', clod()), ('moon', moon()), ('petal', petal())]): put(name, [fr], i, 7, 128, 128)
    out = np.dstack([L, L, L, A]); img = Image.fromarray((np.clip(out, 0, 1) * 255 + 0.5).astype(np.uint8), 'RGBA')
    dst = os.path.join(ROOT, 'assets', 'fx', 'fx.webp'); os.makedirs(os.path.dirname(dst), exist_ok=True)
    img.save(dst, 'WEBP', quality=86, alpha_quality=90, method=6, exact=True)
    with open(os.path.join(ROOT, 'js', 'fx', 'atlas.js'), 'w') as f:
        f.write('// fx/atlas.js — where each drawing sits in assets/fx/fx.webp. Written by tools/fx/atlas.py: do not edit by hand.\n')
        f.write(f'export const ATLAS_W = {W}, ATLAS_H = {H};\n// name: [number of frames, x, y, width, height] in pixels; the frames of a flipbook follow each other to the right\n')
        f.write('export const ATLAS = {\n' + ''.join(f'  {n}: [{k}, {x}, {y}, {w}, {h}],\n' for n, k, x, y, w, h in TABLE) + '};\n')
    print(dst, os.path.getsize(dst) // 1024, 'KB')
    if a.sheet:
        a3 = A[..., None]; l3 = L[..., None]; edge, core = np.array([0.1, 0.45, 1.0]), np.array([1.0, 1.0, 0.95])
        bg = np.array([0.16, 0.17, 0.22]) * np.ones((H, W, 1)); im = bg * (1 - a3) + edge * (a3 - l3) + core * l3
        Image.fromarray((np.clip(im, 0, 1) * 255).astype(np.uint8)).save(a.sheet)


if __name__ == '__main__':
    main()
