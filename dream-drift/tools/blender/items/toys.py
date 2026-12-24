"""tools/blender/items/toys.py — the models of the items. Each function returns a Toy (see shapes.py), z up, front = -Y,
sizes in metres as they stand in the game. All designs are our own."""
import math
import numpy as np
from mathutils import Vector, noise
from shapes import *

GOLD = lambda r=0.22: Paint('#ffc53d', r, 0.85, coat=0)
CREAM = Paint('#fffaf0', 0.42, trans=0.35, coat=0.25)
DARK = Paint('#3b2430', 0.25)
CHEEK = Paint('#ff8fa6', 0.5, coat=0)


def Fixed(paint, V):
    """the paint as it falls on the points now, whatever happens to them later (as long as their order stays)"""
    C = paint.cols(V); q = Paint(lambda P: C, paint.rough, paint.metal, paint.glow, paint.trans, paint.coat); return q


def star(paint, r=0.2, depth=0.06, r2=0.52, ridge=0.0, rings=4, seg=5, round_=0.4):
    return inflate(star_outline(5, r, r * r2, round_, seg), depth, paint, rings, ridge=ridge)


def arc_eye(x, z, y, w=0.075, up=1, paint=DARK, r=0.017):
    a = np.linspace(0.12 * math.pi, 0.88 * math.pi, 9)
    return tube([(x + math.cos(t) * w, y, z + up * (math.sin(t) - 0.5) * w) for t in a], r, paint, 6)


# ---------------------------------------------------------------- rocket
def rocket(flame=False):
    t = Toy('rocket')
    red, wh = Paint('#ff3557', 0.2), Paint('#fff7ee', 0.2)
    prof = spline([(0.0, 1.02), (0.13, 0.93), (0.25, 0.72), (0.335, 0.42), (0.355, 0.15), (0.32, -0.12), (0.235, -0.36)], 34)[::-1]
    r_at = lambda z: float(np.interp(z, prof[:, 1], prof[:, 0]))
    cut = 0.47
    lo = [(0, -0.36)] + [tuple(p) for p in prof if p[1] < cut - 0.02] + [(r_at(cut), cut)]
    hi = [(r_at(cut), cut)] + [tuple(p) for p in prof if p[1] > cut + 0.02]; hi[-1] = (0, hi[-1][1])
    t.add(lathe(lo, wh, 30), lathe(hi, red, 30))
    # a gold band where the nose starts, a red one at the foot, the nozzle
    ring = lambda z, r, tk, p: tube([(math.cos(a) * r, math.sin(a) * r, z) for a in np.arange(30) / 30 * TAU], tk, p, 8, closed=True, caps=False)
    t.add(ring(cut, r_at(cut) + 0.004, 0.032, GOLD()), ring(-0.33, r_at(-0.33) + 0.005, 0.034, red))
    t.add(lathe([(0, -0.34), (0.15, -0.35), (0.165, -0.40), (0.215, -0.50), (0.2, -0.515), (0.14, -0.42), (0.1, -0.40), (0, -0.40)], Paint('#6b7390', 0.3, 0.9, coat=0), 24))
    # porthole
    y = -r_at(0.2) + 0.012
    t.add(tube([(math.cos(a) * 0.155, y - 0.012 - 0.02 * abs(math.sin(a)), 0.2 + math.sin(a) * 0.155) for a in np.arange(26) / 26 * TAU], 0.036, GOLD(), 8, closed=True, caps=False, up=(0, 1, 0)))
    t.add(ball(Paint(lambda P: mix('#1f7fe0', '#8ff0ff', sstep(0.08, 0.32, P[:, 2])), 0.05), 0.145, 20, 10, (1, 0.42, 1), (0, y, 0.2)))
    t.add(ball(Paint('#ffffff', 0.1, glow=0.5), 0.03, 10, 6, (1.3, 0.5, 0.8), (-0.055, y - 0.052, 0.262), (0, -0.5, 0)))
    # three fat fins
    o = spline([(0.0, 0.22), (0.17, 0.14), (0.315, -0.08), (0.345, -0.42), (0.27, -0.5), (0.13, -0.36), (0.0, -0.3)], 22)
    o = np.vstack([o, [(-0.03, -0.1)]])[::-1]
    for a in (90, 210, 330):
        f = inflate(o, 0.062, Paint(lambda P: mix('#ff8a1f', '#ff3557', sstep(-0.45, 0.1, P[:, 2])), 0.22), 4, 2.6, center=(0.14, -0.14))
        t.add(f.at((0, 0, 0)).bend(lambda V: V + [0.24, 0, -0.02]).bend(lambda V, a=a: rot(V, 0, 0, math.radians(a))))
    if flame:
        t.add([p.at((0, 0, -0.47), (math.pi, 0, 0)) for p in flame_lobes(0.17, 0.62)])
    return t


def flame_lobes(r=0.18, h=0.6):
    """a small stylised flame pointing up: yellow heart, orange coat, a flick at the tip"""
    P = Paint(lambda V: mix('#fff2a0', '#ff5a1f', sstep(0.05, 0.62, V[:, 2] / h)), 0.6, glow=1.3, coat=0, ao=0)
    f = lathe([(0, 0), (r * 0.8, 0.02), (r, h * 0.2), (r * 0.72, h * 0.5), (r * 0.3, h * 0.8), (0, h)], P, 16, smooth=16)
    f.V[:, 0] += np.sin(f.V[:, 2] / h * 4) * r * 0.25 * (f.V[:, 2] / h)
    return [f]


# ---------------------------------------------------------------- pudding
def pudding():
    t = Toy('pudding')
    H = 0.86
    prof = spline([(0.0, 0.05), (0.60, 0.05), (0.685, 0.10), (0.672, 0.25), (0.615, 0.5), (0.565, 0.72), (0.52, 0.82), (0.42, H), (0.0, H + 0.015)], 40)
    prof[0] = (0, 0.05); prof[-1, 0] = 0
    custard = Paint(lambda P: mix('#ffb62e', '#ffe071', sstep(0.0, 0.75, P[:, 2])), 0.16, trans=0.8)
    t.add(lathe(prof, custard, 44))
    # caramel: a skin over the top that runs down in drips of different length
    top = prof[::-1]; L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(top, axis=0), axis=1))])
    seg = 88; th = np.arange(seg) / seg * TAU
    drips = [(0.35, 0.34, 0.20), (1.15, 0.16, 0.17), (1.95, 0.42, 0.19), (2.8, 0.22, 0.2), (3.6, 0.36, 0.2), (4.15, 0.10, 0.14), (4.75, 0.17, 0.2), (5.5, 0.30, 0.21)]
    ln = np.full(seg, 0.60)
    for c, l, w in drips:
        d = np.abs((th - c + math.pi) % TAU - math.pi); ln = np.maximum(ln, 0.60 + l * np.clip(1 - (d / w) ** 2.4, 0, 1) ** 0.6)
    rows = []
    for u in np.concatenate([np.linspace(0, 0.82, 9), [0.9, 0.955, 0.985, 1.0]]):
        s = u * ln; r = np.interp(s, L, top[:, 0]); z = np.interp(s, L, top[:, 1])
        r2 = np.interp(s + 0.01, L, top[:, 0]); z2 = np.interp(s + 0.01, L, top[:, 1]); tx, tz = r2 - r, z2 - z; q = np.hypot(tx, tz) + 1e-9
        th_ = (0.034 + 0.02 * np.clip((ln - 0.6) / 0.35, 0, 1) * sstep(0.6, 0.95, u)) * (1 - max(0, (u - 0.9) / 0.1) ** 2.2) - 0.004
        rr, zz = r - tz / q * th_, z + tx / q * th_
        rows.append(np.stack([rr * np.cos(th), rr * np.sin(th), zz], 1))
    t.add(grid(np.array(rows), Paint(lambda P: mix('#a8480f', '#6e2608', sstep(0.45, 0.9, P[:, 2])), 0.07, trans=0.25), closed_u=True, flip=True))
    # cream and a cherry
    t.add(swirl(CREAM, 0.31, 0.36, 7, 1.7, 0.14, 49, 14).at((0, 0, H + 0.0)))
    ch = lathe([(0, -0.10), (0.09, -0.095), (0.128, -0.02), (0.118, 0.055), (0.06, 0.088), (0, 0.062)], Paint('#f0163c', 0.06, trans=0.2), 20, smooth=16)
    t.add(ch.at((0.02, -0.01, H + 0.35)))
    t.add(tube([(0.02, -0.01, H + 0.41), (0.03, 0.0, H + 0.50), (0.09, 0.02, H + 0.59), (0.17, 0.03, H + 0.62)], [0.011, 0.010, 0.017], Paint('#6c8a2e', 0.5, coat=0.3), 7, n=9))
    # the plate, with a wavy mint rim
    wav = lambda a, r, z: r * (1 + (0.018 * np.cos(14 * a) if r > 0.75 else 0))
    t.add(lathe([(0, 0.0), (0.45, 0.0), (0.5, 0.02), (0.78, 0.055), (0.885, 0.09), (0.89, 0.112), (0.86, 0.112), (0.76, 0.082), (0.6, 0.058), (0.0, 0.055)], Paint(lambda P: mix('#ffffff', '#7fe0c8', sstep(0.80, 0.83, np.hypot(P[:, 0], P[:, 1]))), 0.12), 84, mod=wav))
    # a sleepy, happy face
    fy = lambda x, z: -math.sqrt(max(1e-4, np.interp(z, prof[1:20, 1], prof[1:20, 0]) ** 2 - x * x)) - 0.004
    for sx in (-1, 1):
        t.add(tube([(sx * 0.21 + math.cos(a) * 0.072, fy(sx * 0.21 + math.cos(a) * 0.072, 0.44 + (math.sin(a) - .5) * 0.07), 0.44 + (math.sin(a) - .5) * 0.07) for a in np.linspace(0.1 * math.pi, 0.9 * math.pi, 9)], 0.021, DARK, 7))
        t.add(ball(CHEEK, 0.062, 12, 8, (1.15, 0.25, 0.7), (sx * 0.355, fy(sx * 0.355, 0.335) + 0.004, 0.335), (0, 0, sx * 0.55)))
    t.add(tube([(math.cos(a) * 0.062, fy(math.cos(a) * 0.062, 0.345 + math.sin(a) * 0.05), 0.345 + math.sin(a) * 0.05) for a in np.linspace(1.1 * math.pi, 1.9 * math.pi, 9)], 0.018, DARK, 7))
    return t


# ---------------------------------------------------------------- bubble: the twisted ribbons inside (the film is drawn by a shader)
def bubble_core():
    t = Toy('bubble_core'); R = 0.60
    cols = (('#fffbe0', '#ffd84a'), ('#ff9fd2', '#ff3f9e'), ('#8fdcff', '#1f8bff'))
    for b, (c0, c1) in enumerate(cols):
        rows = []
        for s in np.linspace(-1, 1, 22):
            w = R * math.sqrt(max(0, 1 - s * s)) * 0.86; a = b * TAU / 3 + s * 2.1
            o = [(u, k) for u, k in ((0.10, 1), (0.55, 1), (0.92, .7), (1.0, 0), (0.92, -.7), (0.55, -1), (0.10, -1))]
            tk = 0.055 * math.sqrt(max(0, 1 - s * s)) + 0.002
            rows.append([(math.cos(a) * w * u - math.sin(a) * tk * k, math.sin(a) * w * u + math.cos(a) * tk * k, s * R * 0.96) for u, k in o])
        t.add(grid(np.array(rows), Paint(lambda P, c0=c0, c1=c1: mix(c0, c1, sstep(0.05, 0.5, np.hypot(P[:, 0], P[:, 1]))), 0.12, glow=0.18, trans=0.6), closed_u=True, flip=True))
    return t


# ---------------------------------------------------------------- firefly (homing)
def firefly():
    t = Toy('firefly')
    navy = Paint('#2b2f6b', 0.14); rose = Paint('#ff5a78', 0.2)
    # lantern: three glowing segments, pointing back and a little up
    prof = [(0, -0.60), (0.15, -0.56), (0.245, -0.45), (0.29, -0.29), (0.285, -0.12), (0.235, 0.03), (0.12, 0.1), (0, 0.12)]
    seg_mod = lambda a, r, z: r * (1 + 0.05 * math.sin(z * 34 + 1.2))
    lan = lathe(prof, Paint(lambda P: mix('#9df52e', '#f4ff52', sstep(0.05, 0.5, P[:, 1])), 0.2, glow=1.15, trans=0.5, ao=0.3), 26, smooth=26, mod=seg_mod)
    t.add(lan.bend(lambda V: rot(V, math.radians(100))).at((0, 0.12, -0.05)))
    # head
    t.add(ball(navy, 0.255, 26, 16, (1.08, 0.95, 0.98), (0, -0.33, 0.10)))
    # the rose collar (real fireflies wear one) and the two wing cases, half open
    t.add(tube([(math.cos(a) * 0.235, -0.12 + 0.03 * math.sin(a), 0.055 + math.sin(a) * 0.225) for a in np.arange(26) / 26 * TAU], 0.075, rose, 10, closed=True, caps=False, up=(0, 1, 0)))
    for s in (-1, 1):
        o = spline([(0, 0.13), (0.13, 0.12), (0.19, -0.05), (0.165, -0.32), (0.05, -0.50), (-0.05, -0.36), (-0.09, -0.05), (-0.06, 0.09)], 26)
        sh = inflate(o[::-1], 0.075, Paint(lambda P: mix('#3f49b0', '#252a63', sstep(-0.1, -0.5, P[:, 2])), 0.10), 4, 2.0)
        sh.V[:, 0] *= s
        if s < 0: sh.F = [f[::-1] for f in sh.F]
        sh.bend(lambda V: rot(V, math.radians(90)))                    # lies on the back
        t.add(sh.at((s * 0.17, 0.02, 0.27), (math.radians(8), s * math.radians(40), -s * math.radians(26))))
    # big eyes
    for s in (-1, 1):
        c = np.array([s * 0.118, -0.505, 0.145])
        t.add(ball(Paint('#ffffff', 0.08), 0.112, 20, 12, (0.86, 0.55, 1.12), c, (0, 0, s * 0.28)))
        t.add(ball(Paint(lambda P: mix('#2b1d4a', '#5a3fb0', sstep(0.16, 0.05, P[:, 2])), 0.05), 0.075, 16, 10, (0.82, 0.5, 1.1), c + [-s * 0.004, -0.041, -0.004], (0, 0, s * 0.28)))
        t.add(ball(Paint('#ffffff', 0.1, glow=0.7, ao=0), 0.024, 8, 6, (1, .6, 1), c + [-s * 0.004 - 0.022, -0.078, 0.035]))
        t.add(ball(CHEEK, 0.045, 10, 6, (1.2, 0.35, 0.75), (s * 0.205, -0.50, 0.018), (0, 0, s * 0.75)))
        # feelers with little lamps
        t.add(tube([(s * 0.085, -0.36, 0.33), (s * 0.12, -0.42, 0.46), (s * 0.19, -0.52, 0.54), (s * 0.25, -0.60, 0.53)], [0.022, 0.016, 0.014], navy, 7, n=9))
        t.add(ball(Paint('#ffd84a', 0.2, glow=0.7), 0.048, 12, 8, pos=(s * 0.262, -0.615, 0.525)))
        # mittens
        t.add(ball(rose, 0.068, 12, 8, (1, 1.15, 0.9), (s * 0.17, -0.27, -0.17)))
    t.add(tube([(math.cos(a) * 0.045, -0.572 + 0.006 * math.cos(a) ** 2, 0.052 + math.sin(a) * 0.034) for a in np.linspace(1.1 * math.pi, 1.9 * math.pi, 7)], 0.011, Paint('#ffd9e2', 0.4), 6))
    return t


def firefly_wing():
    """the right wing, root at the origin, drawn with the film material"""
    t = Toy('firefly_wing')
    o = spline([(0.0, -0.03), (0.22, -0.12), (0.52, -0.10), (0.66, 0.06), (0.56, 0.20), (0.28, 0.17), (0.02, 0.04)], 26)
    t.add(inflate(o, 0.012, Paint('#e8fbff', 0.1, glow=0.2, ao=0), 3, center=(0.33, 0.03)))
    return t


# ---------------------------------------------------------------- firework ball
def bomb(rope=True):
    t = Toy('bomb'); R = 0.5
    cols = ['#ff2f6e', '#fff1d6', '#3540b8', '#ffc22e']
    n = 8; su, sv = 7, 16
    for g in range(n):
        a0 = (g - 0.5) / n * TAU + math.pi * 1.5; rows = []
        for j in range(sv + 1):
            e = -math.pi / 2 + math.pi * j / sv; row = []
            for i in range(su + 1):
                x = i / su * 2 - 1; a = a0 + (x * 0.5 + 0.5) / n * TAU
                k = R * (1 + 0.022 * (1 - x ** 4) * math.cos(e))      # every paper gore bulges a little
                row.append((math.cos(a) * math.cos(e) * k, math.sin(a) * math.cos(e) * k, math.sin(e) * k * 0.97))
            rows.append(row)
        t.add(grid(np.array(rows), Paint(cols[g % 4], 0.3, coat=0.7)))
    # gold thread over the seams, a gold cap with a collar, the rope
    for g in range(n):
        a = (g - 0.5) / n * TAU + math.pi * 1.5
        t.add(tube([(math.cos(a) * math.cos(e) * R * 1.004, math.sin(a) * math.cos(e) * R * 1.004, math.sin(e) * R * 0.974) for e in np.linspace(-1.45, 1.25, 15)], 0.013, GOLD(0.3), 5, caps=False))
    t.add(lathe([(0.0, 0.45), (0.2, 0.44), (0.225, 0.47), (0.2, 0.50), (0.13, 0.515), (0.115, 0.60), (0.135, 0.625), (0.11, 0.65), (0.05, 0.645), (0, 0.63)], GOLD(), 28))
    if rope:
        path = spline([(0, 0, 0.62), (0.01, 0, 0.72), (0.07, -0.01, 0.82), (0.17, -0.02, 0.86), (0.245, -0.03, 0.92)], 20)
        for q in range(3):
            pts = [path[i] + 0.017 * np.array([math.cos(i * 0.95 + q * TAU / 3), math.sin(i * 0.95 + q * TAU / 3), 0.35 * math.sin(i * 0.95 + q * TAU / 3)]) for i in range(20)]
            t.add(tube(pts, 0.018, Paint('#e8c793', 0.7, coat=0), 6))
    # the maker's seal: a white disc with a star
    t.add(lathe([(0, 0), (0.17, 0.0), (0.186, 0.010), (0.176, 0.022), (0, 0.03)], Paint('#fffdf6', 0.25), 28).bend(lambda V: V - np.stack([np.zeros(len(V)), np.zeros(len(V)), (V[:, 0] ** 2 + V[:, 1] ** 2) / (2 * R)], 1)).bend(lambda V: rot(V, math.pi / 2)).at((0, -R * 1.018, 0)))
    s = star(Paint('#ff2f6e', 0.18), 0.125, 0.035); s.V[:, 1] += (s.V[:, 0] ** 2 + s.V[:, 2] ** 2) / (2 * R); t.add(s.at((0, -R * 1.018 - 0.028, 0)))
    return t


def spark(r=0.17):
    """the burning end of a fuse: a small hot star with long and short rays"""
    t = Toy('spark'); n = 8; o = []
    for i in range(2 * n):
        a = i / (2 * n) * TAU + 0.2; k = 0.36 if i % 2 else (1.0 if i % 4 == 0 else 0.68); o.append((math.cos(a) * r * k, math.sin(a) * r * k))
    t.add(inflate(o, r * 0.3, Paint(lambda P: mix('#fffce0', '#ff7a1f', sstep(0.30 * r, 0.80 * r, np.hypot(P[:, 0], P[:, 2]))), 0.6, glow=1.8, coat=0, ao=0), 4, 1.6))
    return t


# ---------------------------------------------------------------- whipped cream
def cream_blob():
    """what flies: a piped rosette with a tail, nose towards -Y"""
    t = Toy('cream_blob')
    t.add(swirl(CREAM, 0.40, 0.95, 6, 2.2, 0.15, 54, 18).bend(lambda V: rot(V, -math.pi / 2)).at((0, -0.30, 0)))
    t.add(ball(CREAM, 0.30, 24, 10, (1, 0.55, 1), (0, -0.27, 0)))
    return t


def cream_bag():
    """the piping bag: standing on its nozzle, z up"""
    t = Toy('cream_bag')
    fold = lambda a, r, z: r * (1 + 0.03 * np.sin(6 * a) * sstep(0.15, 0.55, z) + 0.06 * np.sin(8 * a + 1) * sstep(0.80, 0.97, z))
    stripes = lambda P: mix('#ff6fae', '#fff7fa', sstep(-0.10, 0.10, np.sin(6 * np.arctan2(P[:, 1], P[:, 0]))))
    bag = lathe([(0.0, 0.0), (0.105, 0.0), (0.16, 0.12), (0.25, 0.32), (0.335, 0.52), (0.36, 0.68), (0.31, 0.83), (0.18, 0.94), (0.085, 0.985), (0.10, 1.03), (0.2, 1.13), (0.235, 1.19), (0.17, 1.20), (0.0, 1.13)], Paint(stripes, 0.3, coat=0.7, trans=0.2), 96, smooth=30, mod=fold)
    bag.paint = Fixed(bag.paint, bag.V); t.add(twisted(bag, lambda z: z * 1.5))      # the stripes wind with the twist of the bag
    # ribbon and bow round the neck
    mint = Paint('#33d0b0', 0.25)
    t.add(tube([(math.cos(a) * 0.105, math.sin(a) * 0.105, 0.985) for a in np.arange(20) / 20 * TAU], 0.036, mint, 8, closed=True, caps=False))
    t.add([p.at((0, -0.135, 0.985)) for p in bow(mint, 0.2)])
    # star nozzle
    noz = lambda a, r, z: r * (1 + 0.16 * np.cos(6 * a) * sstep(-0.10, -0.23, z))
    t.add(lathe([(0, 0.02), (0.13, 0.02), (0.145, -0.005), (0.13, -0.03), (0.115, -0.05), (0.075, -0.23), (0.062, -0.235), (0.05, -0.20), (0, -0.19)], GOLD(), 48, mod=noz))
    # cream coming out in a curl
    t.add(swirl(CREAM, 0.27, 0.42, 6, 1.8, 0.16, 48, 16).at((0, 0, -0.56)))
    return t


def bow(paint, r=0.2, tails=True):
    out = []
    for s in (-1, 1):
        o = spline([(0.0, 0.10), (0.45, 0.46), (0.92, 0.42), (1.0, 0.0), (0.92, -0.42), (0.45, -0.40), (0.0, -0.10)], 20) * r
        p = inflate(o[::-1], r * 0.26, paint, 4, 2.0, center=(r * 0.55, 0.0))
        p.V[:, 0] *= s
        if s < 0: p.F = [f[::-1] for f in p.F]
        out.append(p.at((0, 0, 0), (0, -s * 0.15, 0)))
        if tails:
            o = spline([(0.0, 0.0), (0.42, -0.5), (0.62, -1.02), (0.40, -0.96), (0.22, -1.12), (0.08, -0.6), (-0.08, -0.05)], 18) * r
            q = inflate(o, r * 0.1, paint, 3, 2.4, center=(0.27 * r, -0.65 * r)); q.V[:, 0] *= s
            if s < 0: q.F = [f[::-1] for f in q.F]
            out.append(q.at((0, r * 0.12, 0)))
    out.append(ball(paint, r * 0.23, 14, 10, (1, 0.9, 1.05), (0, -r * 0.12, 0)))
    return out


# ---------------------------------------------------------------- shield
def shield():
    t = Toy('shield')
    o = spline([(0, 0.62), (0.2, 0.60), (0.42, 0.52), (0.56, 0.47), (0.575, 0.2), (0.53, -0.08), (0.38, -0.38), (0.16, -0.60), (0.0, -0.70)], 30)
    o = np.vstack([o, (o * [-1, 1])[::-1][1:-1]])[::-1]
    t.add(plate(o, 0.22, Paint('#ffcf4a', 0.18, 0.55, coat=0.6), 0.09, 5))
    c = np.array([0, -0.02]); n_ = np.roll(o, -1, 0) - np.roll(o, 1, 0); n_ = np.stack([n_[:, 1], -n_[:, 0]], 1); n_ /= np.linalg.norm(n_, axis=1, keepdims=True)
    inn = _round(o - n_ * 0.105, 0.05, 2)
    t.add(inflate(inn, 0.21, Paint(lambda P: mix('#2358ff', '#5fe6ff', sstep(-0.55, 0.45, P[:, 2] + P[:, 0] * 0.25)), 0.04, trans=0.35, glow=0.12), 7, 2.4, center=c))
    t.add(star(Paint('#ffffff', 0.12, glow=0.3), 0.29, 0.085, ridge=0.7, seg=4, round_=0.25, rings=5).at((0, -0.205, 0.05), (0.06, 0, 0)))
    return t


# ---------------------------------------------------------------- ghost cloak
def ghost():
    t = Toy('ghost')
    seg, rings = 60, 26; rows = []
    for j in range(rings + 1):
        v = j / rings; th = np.arange(seg) / seg * TAU
        z = 0.62 - 1.12 * v ** 1.05
        r = 0.44 * math.sin(min(1, v * 2.3) * math.pi / 2) ** 0.62 * (1 + 0.42 * max(0, v - 0.42) ** 1.2)
        fold = (0.085 * np.cos(9 * th + 0.6) + 0.03 * np.cos(5 * th)) * sstep(0.45, 1.0, v)
        zz = z + (0.05 * np.cos(9 * th + 0.6 + math.pi) - 0.03 * np.cos(3 * th)) * sstep(0.75, 1.0, v)
        # the hood leans back into a soft point
        lean = max(0, 1 - v / 0.30) ** 2
        rr = r * (1 + fold)
        rows.append(np.stack([rr * np.cos(th), rr * np.sin(th) * 0.92 + 0.24 * lean, zz + 0.10 * lean], 1))
    # inside of the hem
    last = rows[-1]; c = last.mean(0)
    rows += [last * [0.93, 0.93, 1] + [0, 0, 0.015], (last - c) * [0.86, 0.86, 0.2] + c + [0, 0, 0.25], np.tile(c + [0, 0, 0.3], (seg, 1))]
    cloth = Paint(lambda P: mix('#fbf8ff', '#b49bff', sstep(0.0, -0.52, P[:, 2]) * 0.95), 0.5, trans=0.55, coat=0.15, glow=0.06)
    t.add(grid(np.array(rows), cloth, closed_u=True, flip=True))
    # the opening of the hood: night inside, two lit eyes and a small smile
    t.add(ball(Paint(lambda P: mix('#2a1a5a', '#50349c', sstep(0.36, 0.0, P[:, 2])), 0.55, coat=0.1), 0.275, 26, 14, (1.04, 0.42, 0.88), (0, -0.335, 0.165), (0.1, 0, 0)))
    t.add(tube([(math.cos(a) * 0.30, -0.345 - 0.03 * math.sin(a), 0.165 + math.sin(a) * 0.255) for a in np.arange(34) / 34 * TAU], 0.042, Paint('#ffffff', 0.5, trans=0.4, coat=0.15), 8, closed=True, caps=False, up=(0, 1, 0)))
    for s in (-1, 1):
        t.add(ball(Paint('#fff7b8', 0.3, glow=1.1, ao=0), 0.062, 16, 10, (0.72, 0.42, 1.12), (s * 0.108, -0.442, 0.185)))
        t.add(ball(Paint('#ff9ccd', 0.5, glow=0.25, coat=0), 0.036, 10, 6, (1.3, 0.35, 0.7), (s * 0.185, -0.415, 0.09)))
        # small raised paws
        a = tube([(s * 0.36, -0.10, -0.02), (s * 0.50, -0.20, 0.03), (s * 0.60, -0.24, 0.15)], [0.10, 0.092, 0.075], Paint('#fbf8ff', 0.5, trans=0.55, coat=0.15), 12, n=8)
        t.add(a)
    t.add(tube([(math.cos(a) * 0.05, -0.452, 0.108 + math.sin(a) * 0.036) for a in np.linspace(1.08 * math.pi, 1.92 * math.pi, 7)], 0.013, Paint('#fff7b8', 0.3, glow=1.0, ao=0), 6))
    # the star clasp
    t.add(star(GOLD(0.18), 0.125, 0.05, ridge=0.6, seg=3, round_=0.2).at((0, -0.425, -0.135), (0.15, 0, 0)))
    return t


# ---------------------------------------------------------------- bell
BRASS = Paint(lambda P: mix('#e79a1c', '#ffd257', sstep(-0.5, 0.5, P[:, 2])), 0.17, 0.92, coat=0)
def bell():
    t = Toy('bell')
    prof = [(0.0, 0.50), (0.17, 0.495), (0.27, 0.44), (0.325, 0.33), (0.345, 0.2), (0.365, 0.03), (0.405, -0.14), (0.475, -0.29), (0.565, -0.40), (0.60, -0.455), (0.585, -0.495), (0.54, -0.50), (0.48, -0.42), (0.36, -0.22), (0.28, 0.1), (0.2, 0.32), (0, 0.36)]
    t.add(lathe(prof[::-1], BRASS, 48, smooth=52))
    ring = lambda z, r, tk: tube([(math.cos(a) * r, math.sin(a) * r, z) for a in np.arange(44) / 44 * TAU], tk, BRASS, 7, closed=True, caps=False)
    t.add(ring(-0.245, 0.452, 0.016), ring(-0.185, 0.424, 0.010), ring(0.30, 0.336, 0.012))
    # a row of raised stars between the rings
    for i in range(7):
        a = i / 7 * TAU - math.pi / 2; s = star(Paint('#fff0a8', 0.15, 0.7, coat=0), 0.088, 0.026, ridge=0.6, seg=2, round_=0.2, rings=3)
        t.add(s.at((0, 0, 0), (-0.2, 0, 0)).bend(lambda V: V + [0, -0.375, 0.05]).bend(lambda V, a=a: rot(V, 0, 0, a + math.pi / 2)))
    # the crown and the ribbon
    t.add(tube([(math.cos(a) * 0.115, 0, 0.60 + math.sin(a) * 0.125) for a in np.arange(24) / 24 * TAU], 0.040, BRASS, 9, closed=True, caps=False, up=(0, 1, 0)))
    red = Paint(lambda P: mix('#d3123f', '#ff3b62', sstep(0.35, 0.68, P[:, 2])), 0.24)
    t.add([p.at((0, -0.12, 0.545), (0.12, 0, 0)) for p in bow(red, 0.31)])
    t.add(tube([(math.cos(a) * 0.12, math.sin(a) * 0.12, 0.515) for a in np.arange(24) / 24 * TAU], 0.040, red, 8, closed=True, caps=False))
    return t


def bell_clapper():
    t = Toy('bell_clapper')   # hangs from the origin
    t.add(tube([(0, 0, 0.0), (0, 0, -0.5)], 0.028, BRASS, 8, n=3), ball(BRASS, 0.13, 18, 12, (1, 1, 1.05), (0, 0, -0.55)), ball(BRASS, 0.055, 10, 8, pos=(0, 0, -0.69)))
    return t


# ---------------------------------------------------------------- donut
def donut():
    t = Toy('donut'); R, r = 0.42, 0.245; nu, nv = 60, 26   # lies in the xz plane, icing towards -Y
    wob = lambda a: 1 + 0.018 * np.sin(3 * a + 1) + 0.012 * np.sin(5 * a)
    def P(a, b, k=0.0):
        q = r * (1 + k); c = R * wob(a) + q * np.cos(b) * 1.0
        return np.stack([c * np.cos(a), -q * np.sin(b) * 0.86, c * np.sin(a)], -1)
    A = np.arange(nu) / nu * TAU
    rows = np.array([P(A, np.full(nu, b)) for b in np.arange(nv) / nv * TAU])
    dough = lambda V: mix(mix('#c9772c', '#eda653', sstep(0.2, -0.1, V[:, 1])), '#ffe6b0', np.exp(-((V[:, 1] - 0.03) / 0.045) ** 2) * 0.85)
    t.add(grid(rows, Paint(dough, 0.55, trans=0.3, coat=0.25), closed_u=True, closed_v=True, flip=False))
    # icing: the front, its rim running in waves
    nu2 = 100; A = np.arange(nu2) / nu2 * TAU
    lo = 0.50 + 0.22 * np.sin(6 * A + 0.4) + 0.12 * np.sin(11 * A + 2); hi = math.pi - 0.16 - 0.13 * np.sin(5 * A + 1) - 0.10 * np.sin(8 * A)
    rows = []
    for u in np.concatenate([[0, 0.012, 0.035, 0.075], np.linspace(0.14, 0.86, 12), [0.925, 0.965, 0.988, 1]]):
        e = min(u, 1 - u); th = 0.135 * (1 - (1 - min(1, e / 0.075)) ** 2.4) - 0.012
        rows.append(P(A, lo + (hi - lo) * u, th))
    t.add(grid(np.array(rows), Paint(lambda V: mix('#ff4f97', '#ff9ac6', sstep(-0.5, 0.55, V[:, 2] + V[:, 0] * 0.3)), 0.08, trans=0.3), closed_u=True, flip=False))
    rng = np.random.default_rng(5); cols = ['#ffffff', '#ffe04a', '#4fd6ff', '#7af07a', '#a57bff', '#ff7a3d']; pts = []
    while len(pts) < 30:
        a, b = rng.random() * TAU, 0.95 + rng.random() * (math.pi - 1.7)
        p = P(np.array([a]), np.array([b]), 0.128)[0]
        if all(np.linalg.norm(p - q) > 0.125 for q in pts):
            pts.append(p); d = 1e-2
            tu = P(np.array([a + d]), np.array([b]), 0.128)[0] - p; tv = P(np.array([a]), np.array([b + d]), 0.128)[0] - p
            tu /= np.linalg.norm(tu); tv /= np.linalg.norm(tv); w = rng.random() * TAU; v = tu * math.cos(w) + tv * math.sin(w)
            t.add(tube([p - v * 0.046, p, p + v * 0.046], 0.0215, Paint(cols[len(pts) % 6], 0.25, coat=0.6), 6))
    return t


# ---------------------------------------------------------------- comet
def comet():
    t = Toy('comet')
    ice = Paint(lambda P: mix('#ffffff', '#43d8ff', sstep(0.10, 0.58, np.hypot(P[:, 0], P[:, 2]))), 0.06, glow=0.42, ao=0.5)
    t.add(star(ice, 0.60, 0.235, r2=0.56, ridge=0.62, rings=6, seg=5, round_=0.42))
    # three ribbons of light streaming up and back
    for i, (c0, c1, ang, L, w) in enumerate((('#ff4fb4', '#ffb0e0', 0.42, 1.12, 0.17), ('#ffd23a', '#fff3b0', 0.0, 1.38, 0.19), ('#7a6bff', '#c9c0ff', -0.42, 1.12, 0.17))):
        n = 16; s = np.linspace(0, 1, n)
        cx = np.sin(ang) * s * L + 0.07 * np.sin(s * 7 + i * 2) * s; cz = np.cos(ang) * s * L; cy = 0.13 + 0.30 * s + 0.05 * np.sin(s * 5 + i)
        path = np.stack([cx, cy, cz], 1)
        t.add(tube(path, lambda x, w=w: w * (1 - x) ** 0.75 + 0.006, Paint(lambda P, c0=c0, c1=c1: mix(c1, c0, sstep(0.05, 0.85, np.hypot(P[:, 0], P[:, 2]))), 0.18, glow=0.4, trans=0.3, ao=0.6), 10, squash=0.45, up=(0, 1, 0)))
    return t


# ---------------------------------------------------------------- meteor: a falling star of rock and fire (nose down, z up is the tail)
def meteor(tail=True):
    t = Toy('meteor')
    import bmesh
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=4 if tail != 'fine' else 6, radius=1.0)
    V = np.array([v.co[:] for v in bm.verts]); F = [tuple(v.index for v in f.verts) for f in bm.faces]; bm.free()
    h = np.array([noise.fractal(Vector(v * 1.3 + 7), 1.0, 2.0, 3) for v in V])
    d = np.array([sorted(noise.voronoi(Vector(v * 1.25 + 3))[0])[:2] for v in V]); crack = d[:, 1] - d[:, 0]       # 0 on the borders of the cells
    W = V * (0.52 * (0.90 + 0.12 * np.clip(crack / 0.22, 0, 1) ** 0.6 + 0.07 * h))[:, None]
    hot = 1 - sstep(0.03, 0.15, crack)
    rock = mix('#3a2468', '#7a55b4', sstep(-0.4, 0.4, h) * 0.7 + 0.3 * sstep(-0.6, 0.8, V[:, 2]))
    col = rock * (1 - hot[:, None]) + mix('#ff5a1f', '#ffe27a', sstep(0.35, 1.0, hot)) * hot[:, None]
    t.add(Part(W, F, Paint(lambda P: col, 0.38, glow=lambda P: hot * 1.5, coat=0.4, ao=0.5)))
    # golden star crystals growing out of it
    for i, (th, ph, s) in enumerate(((-1.45, 0.25, 1.0), (-0.35, -0.15, 0.8), (-2.55, -0.05, 0.85), (1.2, 0.3, 0.9), (2.4, -0.3, 0.7))):
        n = np.array([math.cos(th) * math.cos(ph), math.sin(th) * math.cos(ph), math.sin(ph)])
        c = lathe([(0, -0.1), (0.115, -0.05), (0.13, 0.08), (0.0, 0.34)], Paint(lambda P: mix('#ffb31f', '#fff2a0', sstep(0.45, 0.75, np.linalg.norm(P, axis=1))), 0.08, glow=0.35), 5)
        c.flat = True
        c.at((0, 0, 0), (0, math.pi / 2 - ph, th), s).V[:] += n * 0.46
        t.add(c)
    if tail:
        for i in range(7):
            a = i / 7 * TAU + 0.3; L = (1.05, 0.8, 1.2, 0.85, 1.1, 0.75, 0.95)[i]
            pts = [(math.cos(a + s * 1.0) * (0.40 - 0.22 * s), math.sin(a + s * 1.0) * (0.40 - 0.22 * s), 0.10 + s * L) for s in np.linspace(0, 1, 11)]
            t.add(tube(pts, lambda x: 0.155 * math.sin(min(1, x * 2.6 + 0.25) * math.pi / 2) * (1 - x) ** 0.8 + 0.004, Paint(lambda P: mix('#ffd84a', '#ff3b6a', sstep(0.25, 1.15, P[:, 2])), 0.5, glow=1.1, coat=0, ao=0), 9))
        t.add(lathe([(0, 0.2), (0.32, 0.25), (0.28, 0.6), (0.12, 1.1), (0, 1.45)], Paint(lambda P: mix('#fff6b0', '#ffb02e', sstep(0.4, 1.3, P[:, 2])), 0.5, glow=1.6, coat=0, ao=0), 16, smooth=14))
    return t


# ---------------------------------------------------------------- little star train: a shell the kart wears (front -Y, wheels on z = 0)
def express():
    t = Toy('express')
    navy = Paint(lambda P: mix('#20307e', '#4459d8', sstep(0.2, 1.5, P[:, 2])), 0.14)
    red, cream, gold = Paint('#ff3f63', 0.2), Paint('#fff4de', 0.25), GOLD(0.2)
    steel = Paint('#4a5270', 0.35, 0.6, coat=0)
    Yf = -1.78   # smoke-box front
    # boiler, lying along y
    boil = lambda prof, p, seg=36: lathe(prof, p, seg).bend(lambda V: rot(V, math.pi / 2)).at((0, 0, 0))
    b = lathe([(0, 1.78), (0.60, 1.775), (0.70, 1.72), (0.725, 1.62), (0.725, 0.0), (0, 0.0)][::-1], navy, 40)
    b.V = np.stack([b.V[:, 0], -b.V[:, 2], b.V[:, 1] + 1.06], 1); t.add(b)
    band = lambda y, r=0.735, tk=0.030, p=gold: tube([(math.cos(a) * r, y, 1.06 + math.sin(a) * r) for a in np.arange(40) / 40 * TAU], tk, p, 7, closed=True, caps=False, up=(0, 1, 0))
    t.add(band(-1.62, 0.725, 0.045), band(-1.0), band(-0.42))
    # the face plate: cream disc, gold star that shines
    f = lathe([(0, 0), (0.56, 0.0), (0.60, 0.03), (0.56, 0.07), (0, 0.10)], cream, 36); f.V = np.stack([f.V[:, 0], Yf + 0.02 - f.V[:, 2], f.V[:, 1] + 1.06], 1); t.add(f)
    t.add(star(Paint('#ffd53d', 0.12, glow=0.55), 0.50, 0.15, ridge=0.6, rings=5, seg=4).at((0, Yf - 0.08, 1.06)))
    # funnel, dome, whistle
    t.add(lathe([(0, 1.70), (0.19, 1.70), (0.165, 1.80), (0.17, 2.02), (0.27, 2.25), (0.285, 2.32), (0.255, 2.36), (0.20, 2.33), (0.14, 2.16), (0, 2.1)], navy, 28).at((0, -1.33, 0)))
    t.add(tube([(math.cos(a) * 0.272, -1.33 + math.sin(a) * 0.272, 2.32) for a in np.arange(28) / 28 * TAU], 0.036, gold, 7, closed=True, caps=False))
    t.add(lathe([(0, 1.70), (0.23, 1.72), (0.22, 1.86), (0.15, 1.97), (0, 2.01)], gold, 26, smooth=16).at((0, -0.72, 0)))
    # running board with a red skirt, open cab behind: the driver looks out over it
    def box(w, y0, y1, z0, z1, p, r=0.09, taper=0.0):
        o = []; hw = w / 2
        for cx, cz, a0 in ((hw - r, z1 - r, 0), (-hw + r, z1 - r, 90), (-hw + r, z0 + r, 180), (hw - r, z0 + r, 270)):
            for a in np.linspace(a0, a0 + 90, 5): o.append((cx + r * math.cos(math.radians(a)), cz + r * math.sin(math.radians(a))))
        q = plate(np.array(o), y1 - y0, p, min(r, 0.06), 2); q.V[:, 1] += (y0 + y1) / 2
        return q
    t.add(box(2.12, -1.70, 1.62, 0.42, 0.66, red, 0.1), box(2.2, -1.74, 1.66, 0.62, 0.70, gold, 0.035))
    # cab: two side walls, a back wall and a front wall with round windows left free for the driver
    wall = [(-0.72, 0.66), (0.72, 0.66), (0.72, 1.36), (0.66, 1.44), (-0.40, 1.44), (-0.60, 1.40), (-0.72, 1.28)]
    wall = np.array([(y, z) for y, z in wall])
    for s in (-1, 1):
        w = plate(spline(np.vstack([wall, wall[:1]]), 60)[:-1] if False else _round(wall, 0.10), 0.12, navy, 0.045, 2)   # in xz: x = along the train
        V = w.V.copy(); w.V = np.stack([s * 0.98 + V[:, 1] * s, V[:, 0] + 0.80, V[:, 2]], 1)
        if s < 0: pass
        else: w.F = [f[::-1] for f in w.F]
        t.add(w)
        st = star(Paint('#ffd53d', 0.15, glow=0.35), 0.27, 0.06, ridge=0.5, seg=3); V = st.V.copy(); st.V = np.stack([s * 1.05 - V[:, 1] * s * -1 * -1, V[:, 0] * -s + 0.82, V[:, 2] + 1.04], 1)
        if s > 0: st.V[:, 0] = 1.05 - V[:, 1]
        else: st.V[:, 0] = -1.05 + V[:, 1]
        if s > 0: st.F = [f for f in st.F]
        t.add(st)
        t.add(tube([(s * 0.985, 0.12, 1.44), (s * 0.985, 0.42, 1.455), (s * 0.985, 1.1, 1.455), (s * 0.985, 1.50, 1.44)], 0.05, gold, 8, n=8))
        # wheels: one big, two small, red spokes and a gold rod
        for y, r in ((0.62, 0.46), (-0.42, 0.33), (-1.18, 0.33)):
            wh = lathe([(0, -0.07), (r * 0.80, -0.07), (r * 0.86, -0.095), (r, -0.085), (r, 0.06), (0, 0.06)], steel, 28); V = wh.V.copy(); wh.V = np.stack([s * (1.02 - V[:, 2] * 0 ) + V[:, 2] * -s * -1 * -1, V[:, 0] + y, V[:, 1] + r], 1)
            wh.V[:, 0] = s * (1.0 - V[:, 2]); 
            if s > 0: wh.F = [f[::-1] for f in wh.F]
            t.add(wh)
            hub = lathe([(0, 0.0), (r * 0.74, 0.0), (r * 0.70, 0.045), (r * 0.30, 0.05), (r * 0.24, 0.10), (0, 0.11)], red, 24); V = hub.V.copy(); hub.V = np.stack([s * (1.055 + V[:, 2]), V[:, 0] + y, V[:, 1] + r], 1)
            if s < 0: hub.F = [f[::-1] for f in hub.F]
            t.add(hub)
        t.add(tube([(s * 1.19, -1.18, 0.20), (s * 1.19, -0.42, 0.20), (s * 1.19, 0.62, 0.24)], 0.045, gold, 8, n=6))
        # lamps
        t.add(lathe([(0, 0), (0.13, 0), (0.15, 0.10), (0.12, 0.13), (0, 0.15)], Paint(lambda P: mix('#ffffff', '#ffe58a', sstep(0.02, 0.13, np.hypot(P[:, 0], P[:, 2] - 0.62))), 0.1, glow=0.9), 20).bend(lambda V: rot(V, math.pi / 2)).at((s * 0.72, -1.74, 0.62)))
    # cow-catcher made of rounded bars
    for i in range(7):
        x = (i - 3) / 3 * 0.78; k = 1 - (abs(i - 3) / 3) ** 1.6
        t.add(tube([(x * 0.62, -1.72, 0.56), (x * 0.9, -1.86 - 0.18 * k, 0.33), (x * 1.08, -1.94 - 0.36 * k, 0.12)], 0.058, red if i % 2 == 0 else cream, 8, n=7))
    t.add(tube([((i - 3) / 3 * 0.86, -1.95 - 0.37 * (1 - (abs(i - 3) / 3) ** 1.6), 0.12) for i in np.linspace(0, 6, 19)], 0.06, gold, 8))
    # tail: a rounded bunker with a star lamp
    t.add(box(1.86, 1.50, 1.66, 0.66, 1.22, navy, 0.14), star(Paint('#ff5a7a', 0.15, glow=0.8), 0.2, 0.07, seg=3).at((0, 1.72, 0.96), (0, 0, math.pi)))
    return t


def _round(o, r, n=5):
    """a polygon with rounded corners"""
    o = np.asarray(o, float); m = len(o); out = []
    for i in range(m):
        a, b, c = o[i - 1], o[i], o[(i + 1) % m]
        u, v = (a - b) / np.linalg.norm(a - b), (c - b) / np.linalg.norm(c - b); k = min(r, np.linalg.norm(a - b) * .45, np.linalg.norm(c - b) * .45)
        for s in np.linspace(0, 1, n): out.append((1 - s) ** 2 * (b + u * k) + 2 * s * (1 - s) * b + s * s * (b + v * k))
    return np.array(out)


# ---------------------------------------------------------------- item box: an eight-sided glass capsule tied like a present
BOX = dict(R=0.96, r=0.60, h=0.60, H=1.02)
def box_shell():
    """glass: bright rims and clear panes. The glow value of _PBR marks the rims (1) and the panes (0)"""
    t = Toy('box_shell'); n = 8; k = BOX; bw = 0.075
    A = lambda i: (i + 0.5) / n * TAU
    ring = lambda r, z: [np.array([math.cos(A(i)) * r, math.sin(A(i)) * r, z]) for i in range(n)]
    lv = [ring(k['r'], -k['H']), ring(k['R'], -k['h']), ring(k['R'], k['h']), ring(k['r'], k['H'])]
    faces = [[lv[j][i], lv[j][(i + 1) % n], lv[j + 1][(i + 1) % n], lv[j + 1][i]] for j in range(3) for i in range(n)]
    faces += [lv[3], lv[0][::-1]]
    pane, rim = Paint('#ffffff', 0.05, glow=0.0, ao=0), Paint('#ffffff', 0.05, glow=1.0, ao=0)
    # every face: an inner pane and a rim strip; between neighbouring faces the edge itself is rounded by the shared normals
    for f in faces:
        f = np.array(f); m = len(f); c = f.mean(0); inn = []
        for i in range(m):
            u, v = f[i - 1] - f[i], f[(i + 1) % m] - f[i]; u /= np.linalg.norm(u); v /= np.linalg.norm(v)
            inn.append(f[i] + (u + v) * bw / max(0.3, math.sqrt(1 - (u @ v) ** 2)))
        V = list(f) + inn
        t.add(Part(V, [(i, (i + 1) % m, m + (i + 1) % m, m + i) for i in range(m)], rim, True), Part(inn, [tuple(range(m))], pane, True))
    return t


def box_ribbon():
    t = Toy('box_ribbon'); k = BOX; e = 0.022
    sat = Paint(lambda P: mix('#ff2f7a', '#ff6fa8', sstep(-1, 1.2, P[:, 2])), 0.22)
    ap = math.cos(math.pi / 8)
    prof = [(0.0, k['H']), (k['r'] * ap, k['H']), (k['R'] * ap, k['h']), (k['R'] * ap, -k['h']), (k['r'] * ap, -k['H']), (0, -k['H'])]
    def off(p, d):                                                        # push the outline outwards
        o = _round(np.array(p + [(-x, z) for x, z in p[-2:0:-1]]), 0.12, 4)
        ed = np.roll(o, -1, 0) - np.roll(o, 1, 0); nr = np.stack([-ed[:, 1], ed[:, 0]], 1); nr /= np.linalg.norm(nr, axis=1, keepdims=True); return o + nr * d
    w = 0.13; cs = [(-w, 0.0), (-w, e), (-w * 0.8, e + 0.03), (0, e + 0.038), (w * 0.8, e + 0.03), (w, e), (w, 0.0)]
    for a in (0, math.pi / 2):
        G = np.array([[(q[0], x, q[1]) for q in off(prof, d)] for x, d in cs])
        t.add(grid(G, sat, closed_u=True, flip=False).bend(lambda V, a=a: rot(V, 0, 0, a)))
    # bow on top: two loops across, two small ones, a knot
    for a, r in ((0.35, 0.44), (0.35 + math.pi / 2, 0.34)):
        t.add([p.at((0, 0, 0), (0, 0, a)).at((0, 0, k['H'] + 0.13)) for p in bow(sat, r, tails=False)])
    t.add(ball(GOLD(0.18), 0.105, 16, 10, (1, 1, 0.85), (0, 0, k['H'] + 0.17)))
    return t


def box_star():
    t = Toy('box_star')
    t.add(star(Paint(lambda P: mix('#fff3a0', '#ffb01f', sstep(0.12, 0.5, np.hypot(P[:, 0], P[:, 2]))), 0.12, glow=0.55), 0.50, 0.19, r2=0.55, ridge=0.55, rings=6, seg=5, round_=0.45))
    return t


def shard():
    """a star shard for the road: a chunky little cut gem of a star, gold rim, pale heart"""
    t = Toy('shard')
    o = star_outline(5, 0.46, 0.25, 0.45, 4)
    t.add(plate(o, 0.17, Paint('#ff9410', 0.16, glow=0.22), 0.035, 2))
    t.add(inflate(star_outline(5, 0.33, 0.175, 0.3, 4), 0.150, Paint(lambda P: mix('#fffbe0', '#ffd23a', sstep(0.04, 0.32, np.hypot(P[:, 0], P[:, 2]))), 0.08, glow=0.5), 4, 2.4, ridge=0.7))
    return t


ALL = dict(rocket=rocket, pudding=pudding, bubble_core=bubble_core, firefly=firefly, firefly_wing=firefly_wing, bomb=bomb, spark=spark, cream_blob=cream_blob,
           cream_bag=cream_bag, shield=shield, ghost=ghost, bell=bell, bell_clapper=bell_clapper, donut=donut, comet=comet, meteor=meteor, express=express,
           box_shell=box_shell, box_ribbon=box_ribbon, box_star=box_star, shard=shard, flame=lambda: Toy('flame').add(flame_lobes(0.17, 0.62)))
