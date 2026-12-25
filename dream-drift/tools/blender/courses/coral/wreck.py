#!/usr/bin/env python3
# wreck.py — the wreck of a giant's ship. Local z = the way the road goes through (stern at −46, bow at 46), y = 0 the road.
# Drawn with the kit's solid material (wood, metal, cloth), except the sails, which move in the current.
#   python tools/blender/courses/coral/wreck.py raw.glb [names, comma]
import sys
from ocean import *
model, done = book(sys.argv); rng = np.random.default_rng(12); L = 46.0

def wood(c='#8a6a4c', k=0.0, moss=0.12):   # grey-brown, algae where light falls, pale worn edges
    j = rng.uniform(-0.10, 0.10)
    return lambda P, N: (lambda t, g: ramp(t, mixc(c, '#2f2a38', 0.45), c, mixc(c, '#e8d2ae', 0.45)) * (1 - g) + rgb('#7d9a72') * g)(cl(0.45 + j + k + 0.18 * N[:, 1] + 0.30 * nz(P, 0.35, 3)), (moss * ss(0.05, 0.7, nz(P, 0.16, 9) + 0.35 * N[:, 1]))[:, None])
iron = lambda P, N: ramp(cl(0.4 + 0.3 * N[:, 1] + 0.3 * nz(P, 0.9, 3)), '#3a4450', '#6a7480', '#b87a4a')
gold = lambda P, N: ramp(cl(0.5 + 0.35 * N[:, 1] + 0.25 * nz(P, 1.5, 4)), '#b0702a', '#ffc648', '#fff0a8')
height = lambda z: 15.0 + 3.0 * np.abs(z / L) ** 2 + 4.2 * ss(-22, -26, z)
def half(y, z):   # half the width of the hull: bulges, then leans in; narrows a little to the bow
    W = 17.5 - 1.5 * ss(20, 46, z) - 0.7 * ss(-34, -46, z); return W * (0.955 + 0.085 * np.sin(np.pi * cl(y / 12.5)) - 0.10 * cl((y - 9) / 10) ** 1.5)
HOLES = [(1, -20, 5.5, 5.4), (1, 9, 3.0, 4.4), (-1, -7, 4.0, 5.6), (-1, 25, 6.0, 6.0), (1, 33, 9.0, 5.0), (-1, -34, 11.0, 3.6), (1, -4, 13.0, 3.4), (-1, 10, 13.5, 3.4)]   # side, z, y, radius

def bar(b, a, c, w, h, col, up=(0, 1, 0), **k):   # a beam from a to c
    a, c = np.asarray(a, float), np.asarray(c, float); d = c - a; Ln = np.linalg.norm(d); f = d / Ln; s = np.cross(up, f); s /= np.linalg.norm(s); u = np.cross(f, s); P, N, F = [], [], []
    for n, p, q, i, j in ((s, u, f, w, h), (-s, -u, f, w, h), (u, -s, f, h, w), (-u, s, f, h, w)):
        o = len(P)
        for x, y in ((-1, 0), (1, 0), (1, 1), (-1, 1)): P.append(a + n * i / 2 + p * j / 2 * x + d * y); N.append(n)
        t = np.cross(np.array(P[o + 1]) - P[o], np.array(P[o + 2]) - P[o]); F += [[o, o + 1, o + 2], [o, o + 2, o + 3]] if t @ n > 0 else [[o, o + 2, o + 1], [o, o + 3, o + 2]]
    for e, n in ((a, -f), (c, f)):
        o = len(P)
        for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1)): P.append(e + s * w / 2 * x + u * h / 2 * y); N.append(n)
        t = np.cross(np.array(P[o + 1]) - P[o], np.array(P[o + 2]) - P[o]); F += [[o, o + 1, o + 2], [o, o + 2, o + 3]] if t @ n > 0 else [[o, o + 2, o + 1], [o, o + 3, o + 2]]
    return b.raw(P, N, F, col, 'wood', **k)

def lantern(b, x, y, z, s=1.0):   # hangs from (x, y, z) down; a six-sided ship's lamp
    with b.at((x, y, z), s=s):
        b.lathe([(.04, 0), (.05, -.12), (.16, -.18), (.34, -.34), (.38, -.40), (.34, -.42)][::-1], gold, seg=6, surf='smooth', smooth=False, gloss=.6); b.lathe([(.18, -1.06), (.27, -1.0), (.31, -.46), (.28, -.42)], '#ffd070', seg=6, surf='smooth', cap=False, smooth=False, glow=.88); b.lathe([(.06, -1.3), (.2, -1.16), (.33, -1.08), (.33, -1.0), (.28, -.98)], gold, seg=6, surf='smooth', smooth=False, gloss=.6)
        for i in range(6): a = i * TAU / 6; b.tube([(np.sin(a) * .30, -1.02, np.cos(a) * .30), (np.sin(a) * .345, -.42, np.cos(a) * .345)], .025, gold, seg=4)
        b.tube([(0, 0, 0), (.07, .1, 0), (0, .2, 0), (-.07, .1, 0), (0, 0, 0)], .018, gold, seg=4)

@model('hull', 2800, reach=3.0, ao=0.55, ground=False)
def _(b):
    # planks of the sides
    H = 1.26
    for s in (-1, 1):
        for j in range(19):
            y0 = -1.4 + j * H; z = -L + rng.uniform(-3, 0)
            while z < L:
                z2 = z + rng.uniform(6.5, 11); a, c = max(z, -L + rng.uniform(-0.4, 0.4)), min(z2, L + rng.uniform(-2.5, 2.5)); z = z2 + 0.05
                hits = [q for q in HOLES if q[0] == s and abs(y0 + 0.5 - q[2]) < q[3]]   # shortened or gone where the hull is broken
                for q in hits:
                    w = np.sqrt(q[3] ** 2 - (y0 + 0.5 - q[2]) ** 2) * rng.uniform(0.75, 1.15); lo, hi = q[1] - w, q[1] + w
                    if a < lo and c > hi: a, c = (a, lo) if lo - a > c - hi else (hi, c)
                    elif a >= lo and c <= hi: a = c
                    elif a < lo < c: c = lo
                    elif a < hi < c: a = hi
                if c - a < 0.8 or y0 + H * 0.5 > height((a + c) / 2) or rng.random() < 0.035: continue
                Z = np.linspace(a, c, 3 if c - a > 7 else 2); out = 0.10 * (j % 2) + rng.uniform(0, 0.05); col = wood('#94714e' if y0 > 11 else '#84664a', moss=0.26 + 0.2 * (y0 < 3)); g = rng.uniform(-0.04, 0.04); P, N, F = [], [], []
                for u in range(len(Z)):
                    for y, th in ((y0 + 0.03 + g, 0.0), (y0 + H - 0.03 + g, 0.0), (y0 + H - 0.03 + g, 0.24), (y0 + 0.03 + g, 0.24)): P.append((s * (half(y, Z[u]) + 0.42 + out + th), y, Z[u]))
                P = np.array(P); V2, N2, F2 = [], [], []
                for q0, q1, n in ((0, 1, (-s, 0, 0)), (1, 2, (0, 1, 0)), (2, 3, (s, 0, 0))):
                    for u in range(len(Z) - 1):
                        A = [P[u * 4 + q0], P[u * 4 + q1], P[u * 4 + 4 + q1], P[u * 4 + 4 + q0]]; o = len(V2); V2 += A; N2 += [n] * 4; t = np.cross(A[1] - A[0], A[2] - A[0]); F2 += [[o, o + 1, o + 2], [o, o + 2, o + 3]] if t @ np.array(n) > 0 else [[o, o + 2, o + 1], [o, o + 3, o + 2]]
                b.raw(V2, N2, F2, col, 'wood')
    # ribs, beams with knees, and what is left of the deck
    for i in range(21):
        z = -L + 1.2 + i * 4.36; top = height(z) + rng.uniform(-0.5, 1.4) - (4 if i in (9, 15) else 0); ys = np.linspace(-1.4, top, 7); c = wood('#6f5640', moss=0.28)
        for s in (-1, 1):
            for y0, y1 in zip(ys, ys[1:]): bar(b, (s * (half(y0, z) + 0.05), y0, z), (s * (half(y1, z) + 0.05), y1 + 0.05, z), 0.72, 0.62, c, up=(0, 0, 1))
        y = 10.6; w = half(y, z); cam = lambda x: y + 0.75 * (1 - (x / w) ** 2)
        if i in (4, 10, 17):   # broken: both ends hang down
            for s in (-1, 1): bar(b, (s * w, y, z), (s * 7.5, y - 0.5, z), 0.6, 0.75, c); bar(b, (s * 7.5, y - 0.5, z), (s * 5.4, y - 1.7, z + 0.4), 0.5, 0.6, c)
        else: X = np.linspace(-w, w, 6); [bar(b, (p, cam(p), z), (q, cam(q), z), 0.6, 0.78, c) for p, q in zip(X, X[1:])]
        for s in (-1, 1): X = np.linspace(0, 1, 4); K = [(s * (w - 0.3 - 2.6 * t ** 1.6), y - 2.7 + 2.5 * t ** 0.65, z) for t in X]; [bar(b, p, q, 0.4, 0.5, c, up=(0, 0, 1)) for p, q in zip(K, K[1:])]
    for j in range(27):
        x = -15.7 + j * 1.2
        for i in range(10):
            z0 = -L + 1.2 + (i * 2 + (j % 2)) * 4.36; z1 = min(z0 + 8.7, L - 1); zc = (z0 + z1) / 2
            open_ = max(np.exp(-((x - 3) / 5.5) ** 2 - ((zc + 22) / 9) ** 2), np.exp(-((x + 4) / 7) ** 2 - ((zc - 4) / 10) ** 2), np.exp(-((x - 1) / 6) ** 2 - ((zc - 28) / 9) ** 2))   # three great holes that let the sun in
            if z1 - z0 < 2 or open_ > rng.uniform(0.25, 0.55) or rng.random() < 0.12: continue
            y = 11.0 + 0.75 * (1 - (x / 17) ** 2); bar(b, (x, y + 0.02, z0 + rng.uniform(0, .6)), (x, y + 0.02 + rng.uniform(-.05, .05), z1 - rng.uniform(0, .6)), 1.12, 0.22, wood('#9a7a56', moss=0.32))
    # rails on top
    for s in (-1, 1):
        Z = np.linspace(-L, L - 3, 25)
        for i, (p, q) in enumerate(zip(Z, Z[1:])):
            if i in (7, 8, 14, 19): continue
            bar(b, (s * (half(height(p), p) + .3), height(p) + 1.5, p), (s * (half(height(q), q) + .3), height(q) + 1.5, q), 0.5, 0.26, wood('#7a4a3a'))
            for t in (0.2, 0.5, 0.8): z = p + (q - p) * t; b.lathe([(.1, 0), (.17, .35), (.08, .75), (.14, 1.2), (.1, 1.45)], wood('#9a7a56'), at=(s * (half(height(z), z) + .3), height(z), z), seg=6, surf='wood', cap=False)
    # stern: a wall with a gallery of windows; below it is torn open where the road goes in
    z = -L - 0.3; hs = height(-L); win = [(-10.4, -7.0), (-5.2, -1.8), (1.8 - 0.0, 5.2), (7.0, 10.4)]
    for j in range(11):
        y0 = 9.2 + j * 0.98; w = half(y0, -L) + 0.5
        if y0 > hs + 1: break
        xs = [-w]
        if 11.6 < y0 + 0.5 < 15.6: xs += [v for q in win for v in q]
        xs += [w]
        for p, q in zip(xs[::2], xs[1::2]):
            if j < 2: p, q = (p, -rng.uniform(4, 9)) if p < -14 else (p, q)   # ragged lower edge
            bar(b, (p, y0 + .5, z), (q, y0 + .5, z), 0.26, 0.93, wood('#84664a', moss=.3))
        if j < 2: bar(b, (rng.uniform(5, 9), y0 + .5, z), (w, y0 + .5, z), 0.26, 0.93, wood('#84664a', moss=.3))
    for j in range(10):
        y0 = -0.6 + j * 0.98
        for s in (-1, 1): w = half(y0, -L) + 0.5; bar(b, (s * w, y0 + .5, z), (s * (15.5 + rng.uniform(-0.2, 0.5) - 1.2 * (j > 7)), y0 + .5 + rng.uniform(-.1, .1), z - rng.uniform(0, .3)), 0.26, 0.93, wood('#84664a', moss=.45))
    for p, q in win:
        x = (p + q) / 2; b.box(x, 11.7, z + .1, 3.3, 3.9, .12, '#ffc566', 'smooth', glow=0.72, gloss=.6)
        for k in (-1.7, 1.7): b.box(x + k, 11.5, z - .1, .32, 4.3, .5, gold, 'smooth', bevel=.06, gloss=.6)
        for k in (-.56, .56): b.box(x + k, 11.7, z - .05, .12, 3.9, .3, wood('#5a4030'), 'wood')
        for k in (12.9, 14.2): b.box(x, k, z - .05, 3.3, .12, .3, wood('#5a4030'), 'wood')
        with b.at((x, 15.55, z - .22), ry=np.pi): scallop(b, 3.8, 1.5, gold, 'smooth', ribs=7, seg=2, thick=.12, gloss=.6)
    for y in (11.0, 16.6): b.box(0, y, z - .25, 2 * half(y, -L) + 1.6, .42, .8, wood('#7a4a3a'), 'wood', bevel=.08)
    for y in (17.2, 19.2): b.box(0, y, z - .2, 2 * half(y, -L) + 1.2, .3, .7, gold if y < 18 else wood('#7a4a3a'), 'smooth' if y < 18 else 'wood', bevel=.06, gloss=.4)
    with b.at((0, 17.6, z - .5), ry=np.pi): scallop(b, 7.5, 5.4, gold, 'smooth', ribs=11, seg=3, thick=.3, gloss=.6)
    for s in (-1, 1):   # the great lanterns at the corners of the stern
        x = s * 13.2; b.tube([(x, 18.8, z), (x, 20.4, z - 1.2), (x, 21.6, z - 1.7)], .16, iron, seg=6); lantern(b, x, 21.3, z - 1.7, 1.9)
    # bow: the bowsprit over the way out
    P = [np.array([0, 14.2 + 10.5 * t, 30 + 40 * t]) for t in np.linspace(0, 1, 7)]; b.tube(P, np.linspace(.95, .4, 7), wood('#8a6a4c'), seg=10, surf='wood')
    for s in (-1, 1):
        b.tube([P[5], (s * 9, 18.5, 38), (s * half(17, 34), 18, 30)], .09, '#c8b088', seg=4); b.tube([P[4], (s * 8, 17, 34), (s * half(15, 28), 16, 24)], .09, '#c8b088', seg=4)
        for i, z in enumerate((41, 44.5, 47.5)): top = 15 - i * 3.2; K = [(s * (half(y, 46) + .1 - .1 * i), y, z + .10 * y) for y in np.linspace(-1.4, top, 7)]; [bar(b, p, q, .7, .6, wood('#6f5640'), up=(0, 0, 1)) for p, q in zip(K, K[1:])]

@model('mast', 420, reach=2, ground=False)
def _(b):   # a mast with its yards and a crow's nest, 24 m from the deck
    b.lathe([(.85, -2), (.8, 0), (.62, 12), (.42, 24), (.2, 24.6)], wood('#8a6a4c'), seg=10, surf='wood')
    for y in (3, 7, 11): b.lathe([(.9 - y * .02, y), (.92 - y * .02, y + .4)], iron, seg=10, surf='smooth', cap=False)
    for y, w in ((9.5, 9.5), (17, 6.5)): b.tube([(-w, y + .3, .8), (-w * .5, y + .1, .8), (0, y, .8), (w * .5, y + .1, .8), (w, y + .3, .8)], [.16, .28, .34, .28, .16], wood('#8a6a4c'), seg=7, surf='wood')
    b.lathe([(.9, 13.4), (1.7, 13.9), (1.75, 15.1), (1.6, 15.1), (1.5, 14.1), (.6, 14.0)], wood('#7a5a40'), seg=12, surf='wood', cap=False)
    for s in (-1, 1):
        for q in (-1, 1): b.tube([(q * .4, 22, 0), (s * 9 * .6 + q, 0, q * 5)], .06, '#c8b088', seg=3)
@model('sail', 60, reach=1, ground=False, ao=0)
def _(b):   # torn canvas that hangs from a yard at y = 0; the lower it is, the more it moves
    def f(u, v): x = (u - .5) * 17 * (1 - .06 * v); y = -v * 8.2 * (1 - .22 * np.abs(np.sin(u * 13.0)) * ss(.4, 1, v) - .15 * np.sin(u * 31) ** 2 * ss(.7, 1, v)); return np.stack([x, y, 1.1 * np.sin(np.pi * v) * np.cos((u - .5) * 2.6)], 1)
    b.sheet(f, 26, 9, lambda u, v: ramp(cl(.75 - .4 * v + .15 * np.sin(u * 50)), '#8fa890', '#e8dcbc', '#fff4dc'), 'flat', both=True); b.move(lambda V: ss(0, -8, V[:, 1]) * .9)

model('lantern', 60, ao=0, ground=False)(lambda b: lantern(b, 0, 0, 0, 1.0))
@model('barrel', 60, reach=1)
def _(b):
    b.lathe([(.42, 0), (.52, .3), (.56, .6), (.52, .9), (.42, 1.2), (.36, 1.2), (.36, 1.13)], wood('#a07a50'), seg=14, surf='wood', cap=False); b.lathe([(.36, 1.13), (0, 1.13)], wood('#a07a50'), seg=14, surf='wood', cap=False)
    for y, r in ((.1, .47), (.36, .55), (.80, .55), (1.05, .49)): b.lathe([(r, y), (r + .015, y + .04), (r, y + .09)], iron, seg=14, surf='smooth', cap=False, gloss=.3)
@model('crate', 40, reach=1)
def _(b):
    c = wood('#a88458'); b.box(0, .04, 0, 1.12, 1.12, 1.12, wood('#8a6a48'), 'wood')
    for x in (-.55, .55):
        for z in (-.55, .55): b.box(x, 0, z, .16, 1.2, .16, c, 'wood', bevel=.02)
    for y in (.02, 1.04):
        for s in (-.57, .57): b.box(0, y, s, 1.26, .16, .12, c, 'wood', bevel=.02); b.box(s, y, 0, .12, .16, 1.26, c, 'wood', bevel=.02)
    for s, r in ((.58, .78), (-.58, -.78)): bar(b, (-.5, .15, s), (.5, 1.05, s), .1, .14, c)
def coins(b, R, h, n, sd):
    g = np.random.default_rng(sd); b.sheet(lambda u, v: np.stack([np.cos(u * TAU) * R * v * (1 + .10 * np.sin(u * 19)), h * (1 - v ** 1.5) - .05 + .03 * np.sin(u * 40) * np.sin(v * 25), np.sin(u * TAU) * R * v * (1 + .10 * np.sin(u * 13))], 1), 22, 5, gold, 'smooth', toward=(0, 1, 0), gloss=.75)
    for _ in range(n):
        r, a = R * g.random() ** .55 * 1.12, g.random() * TAU; y = max(0, h * (1 - min(1, r / R) ** 1.5))
        with b.at((np.cos(a) * r, y, np.sin(a) * r), rx=g.normal(0, .5), rz=g.normal(0, .5)): b.lathe([(.12, 0), (.125, .035)], gold, seg=8, surf='smooth', gloss=.8, glow=.06)
@model('hoard', 160, reach=1.5)
def _(b):   # a hill of gold with a chest, goblets, gems and a crown
    coins(b, 2.6, 1.05, 90, 3)
    with b.at((.3, .62, -.35), ry=.3, rx=-.14):
        c = wood('#8a5a38', moss=.15); b.box(0, 0, 0, 1.9, .85, 1.15, c, 'wood', bevel=.04, faces='xXyzZ'); b.box(0, .02, 0, 1.7, .78, .95, '#5a3a24', 'wood', faces='Y'); 
        for x in (-.8, 0, .8): b.box(x, -.02, 0, .16, .9, 1.22, gold, 'smooth', bevel=.02, gloss=.6)
        with b.at((0, .85, -.55), rx=-1.05):
            b.sheet(lambda u, v: np.stack([(v - .5) * 1.9, .45 * np.sin(u * np.pi), .58 - .58 * np.cos(u * np.pi)], 1), 7, 1, c, 'wood', toward=(0, 1, 0)); b.sheet(lambda u, v: np.stack([(v - .5) * 1.8, .40 * np.sin(u * np.pi), .58 - .53 * np.cos(u * np.pi)], 1), 7, 1, '#7a2f3a', 'cloth', toward=(0, -1, 0))
            for x in (-.8, 0, .8): b.tube([(x, .47 * np.sin(t), .58 - .60 * np.cos(t)) for t in np.linspace(0, np.pi, 7)], .06, gold, seg=4, gloss=.6)
        with b.at((0, .80, 0)): coins(b, .82, .30, 26, 5)
    for x, z, s in ((-1.5, .9, 1), (1.7, .8, .8)):
        with b.at((x, .42, z), rz=x * .25, s=s): b.lathe([(.22, 0), (.07, .1), (.06, .32), (.24, .5), (.28, .8), (.22, .8), (.16, .55)], gold, seg=12, surf='smooth', cap=False, gloss=.8)
    for i, (x, z, c) in enumerate(((-.9, 1.5, '#ff4f6a'), (.9, 1.7, '#4fe0ff'), (1.9, -.6, '#a86bff'), (-1.9, -.3, '#5fff9a'), (0, 2.1, '#ffb02a'))):
        with b.at((x, .36 if i < 4 else .15, z), rx=.4 * (i % 3 - 1), rz=.3): b.lathe([(0, -.16), (.2, .04), (.12, .14), (0, .14)], c, seg=7, surf='smooth', cap=False, smooth=False, gloss=.95, glow=.35)
@model('cannon', 110, reach=1.2)
def _(b):   # on its carriage, muzzle to +z
    with b.at((0, .95, -.2), rx=np.pi / 2 - .06): b.lathe([(.05, -1.05), (.17, -.98), (.12, -.84), (.36, -.72), (.40, -.6), (.36, -.5), (.34, .1), (.38, .14), (.38, .24), (.30, .3), (.25, 1.35), (.33, 1.5), (.33, 1.62), (.19, 1.62), (.17, 1.0)], iron, seg=14, surf='smooth', cap=False, gloss=.45)
    c = wood('#8a6244')
    for s in (-1, 1): b.box(s * .42, .3, .1, .14, .62, 1.0, c, 'wood', bevel=.03); b.box(s * .42, .3, -.7, .14, .38, .7, c, 'wood', bevel=.03)
    b.box(0, .3, -.3, .75, .14, 1.6, c, 'wood')
    for z in (.4, -.8):
        for s in (-1, 1):
            with b.at((s * .62, .27, z), rz=-s * np.pi / 2): b.lathe([(.27, -.08), (.27, .08), (.08, .1), (.06, .16)], c, seg=12, surf='wood')
@model('anchor', 150, reach=1.5, ground=False)
def _(b):   # 9 m tall
    b.tube([(0, 0, 0), (0, 4, 0), (0, 8.2, 0)], [.42, .32, .26], iron, seg=8, gloss=.3); b.tube([(np.sin(a) * .8, 8.9 + np.cos(a) * .8, 0) for a in np.linspace(0, TAU, 13)], .15, iron, seg=6, gloss=.3); b.tube([(0, 7.4, -2.4), (0, 7.4, 2.4)], .26, wood('#7a5a40'), seg=8, surf='wood')
    A = [(np.sin(a) * 3.4, 3.2 - np.cos(a) * 3.4, 0) for a in np.linspace(-1.45, 1.45, 15)]; b.tube(A, .24 + .20 * np.cos(np.linspace(-1.45, 1.45, 15)), iron, seg=8, gloss=.3)
    for s in (-1, 1): P = np.array(A[-1 if s > 0 else 0]); b.soft(sc.union(sc.cap(P + [0, .9, 0], P + [-s * .9, -.7, 0], .1, .32), sc.ball(P + [-s * .55, -.1, 0], (.75, .75, .16)), k=.2), .12, 160, iron, 'smooth')
@model('wheel', 90, reach=1)
def _(b):   # the ship's wheel on its stand
    b.box(0, 0, 0, .7, 1.7, .5, wood('#7a5a40'), 'wood', bevel=.05)
    with b.at((0, 1.75, .45)):
        b.tube([(np.sin(a) * .95, np.cos(a) * .95, 0) for a in np.linspace(0, TAU, 21)], .09, wood('#a07040'), seg=6, surf='wood'); b.tube([(0, 0, -.35), (0, 0, .15)], .2, gold, seg=8, gloss=.6)
        for i in range(8): a = i * TAU / 8; b.tube([(0, 0, 0), (np.sin(a) * .9, np.cos(a) * .9, 0), (np.sin(a) * 1.35, np.cos(a) * 1.35, 0)], [.05, .05, .065], wood('#a07040'), seg=5, surf='wood')
done()
