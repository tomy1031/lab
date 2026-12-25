#!/usr/bin/env python3
# town.py — houses of cake with biscuit roofs, icing gutters, lit windows and shop awnings; stalls, lamps, fountain, flags.
#   python town.py raw.glb [names]   then   node …/pack.mjs raw.glb assets/courses/candy/town.glb        Fronts look to +z, y = 0 is the pavement.
from kit import *

LIT, FRAME = '#ffce7c', COCOA


def window(b, x, y, z, w=1.1, h=1.7, rise=.5, frame=FRAME, sill=CREAM, glow=.5, box=None):
    """an arched, lit window standing out of a wall that looks to +z"""
    n = 7 if b.near else 3; a = np.linspace(0, np.pi, n); top = [(x + np.cos(t) * w / 2, y + h - rise + np.sin(t) * rise) for t in a]; out = [(x - w / 2, y), (x + w / 2, y), *top]
    b.raw([(px, py, z + .03) for px, py in out], [(0, 0, 1)] * len(out), [[0, i, i + 1] for i in range(1, len(out) - 1)], lambda V, N: rgb(LIT) + (rgb('#fff0c0') - rgb(LIT)) * np.clip((V[:, 1:2] - y) / h, 0, 1), glow=glow, gloss=.6)
    if not b.near: b.box(x, y - .16, z + .1, w * 1.3, .2, .3, sill); return
    ring = [(x - w / 2, y, z + .05), *[(px, py, z + .05) for px, py in top[::-1]], (x + w / 2, y, z + .05)]; b.tube(ring, .09, frame, 5, gloss=.5)
    b.box(x, y + .02, z + .06, .07, h - .06, .07, frame, gloss=.5); b.box(x, y + h * .5, z + .06, w, .07, .07, frame, gloss=.5)
    b.box(x, y - .2, z + .16, w * 1.36, .22, .4, sill, 'icing', bevel=.06, gloss=.3)
    if box:
        for i in range(4): b.lathe([(.16, 0), (.17, .1), (.02, .26)], box[i % len(box)], (x + (i - 1.5) * w * .3, y, z + .24), 6, gloss=.4)


def door(b, x, z, w=1.5, h=2.6, c=CHOC, y=.25):  # a bar of chocolate with a sugar-pearl knob, a step of biscuit
    b.box(x, 0, z + .5, w * 1.7, .25, 1.1, BISCUIT, 'biscuit', bevel=.06); b.box(x, y, z + .06, w, h, .16, c, 'choc', bevel=.05, gloss=.6)
    if b.near:
        for i in range(2):
            for j in range(3): b.box(x + (i - .5) * w * .46, y + .14 + j * h * .32, z + .16, w * .36, h * .27, .08, mixc(c, '#a8643a', .25), 'choc', bevel=.035, gloss=.7)
        b.ball((x + w * .36, y + h * .45, z + .26), .08, GOLD, 8, metal=1, gloss=.8)
        b.cream([(x - w / 2 - .12, y, z + .1), (x - w / 2 - .12, y + h * .8, z + .1), (x, y + h + .35, z + .14), (x + w / 2 + .12, y + h * .8, z + .1), (x + w / 2 + .12, y, z + .1)], .13, CREAM, seg=8, taper=False)


def awning(b, x, y, z, w, d=1.6, c=ROSE, c2=CREAM, drop=.75):  # striped, with a scalloped hem
    n = max(4, int(w / .55)) if b.near else max(3, int(w / 1.1)); t = np.linspace(0, 1, 4 if b.near else 2)
    for i in range(n):
        x0, x1 = x - w / 2 + i * w / n, x - w / 2 + (i + 1) * w / n; col = c if i % 2 else c2; p = [(y - drop * (s ** 1.4), z + d * s) for s in t]
        for (ya, za), (yb, zb) in zip(p, p[1:]): b.quad((x0, yb, zb), (x1, yb, zb), (x1, ya, za), (x0, ya, za), col, 'weave', step=9); b.quad((x0, ya, za - .02), (x1, ya, za - .02), (x1, yb, zb - .02), (x0, yb, zb - .02), mixc(col, '#7a4a3a', .25), 'weave', step=9)
        a = np.linspace(0, np.pi, 6 if b.near else 3); m = (x0 + x1) / 2; ye, ze = p[-1]; hem = [(m + np.cos(s) * (x1 - x0) / 2, ye - np.sin(s) * .26, ze + .01) for s in a]; b.poly(hem[::-1], col, 'weave'); b.poly([(q[0], q[1], ze - .01) for q in hem], col, 'weave')


def counter(b, x, z, w, seed=0):  # a shop window: shelves with sweets behind the pavement
    b.box(x, .1, z + .1, w, 1.0, .5, CHOC, 'choc', bevel=.05, gloss=.4); b.quad((x - w / 2 + .1, 1.1, z + .04), (x + w / 2 - .1, 1.1, z + .04), (x + w / 2 - .1, 3.0, z + .04), (x - w / 2 + .1, 3.0, z + .04), LIT, glow=.38, step=9)
    b.box(x, 3.0, z + .1, w + .1, .18, .3, CHOC, 'choc', gloss=.5)
    if b.near:
        for s in (-1, 1): b.box(x + s * w / 2, 1.1, z + .1, .16, 1.9, .3, CHOC, 'choc', gloss=.5)
        b.box(x, 2.0, z + .2, w - .2, .06, .34, WAFER, 'biscuit')
        for j, yy in ((0, 1.12), (1, 2.07)):
            for i in range(int(w / .5)):
                q = x - w / 2 + .4 + i * .5; k = int(hash01(i, j, seed) * 4); col = (ROSE, MINT, LEMON, CARAMEL, LILAC, BERRY)[int(hash01(i, seed, j + 5) * 6)]
                if k == 0: b.kiss(q, yy, z + .24, .17, .34, col, seg=9, nv=4)
                elif k == 1: b.ball((q, yy + .15, z + .24), .16, col, 8, gloss=.6)
                elif k == 2: b.cyl(q, yy, z + .24, .17, .2, col, seg=9, gloss=.3); b.ball((q, yy + .26, z + .24), .07, BERRY, 6, gloss=.8)
                else: b.box(q, yy, z + .24, .28, .22, .26, col, 'sponge', bevel=.04)


def gutter(b, x0, x1, y, z, c=CREAM, seed=1., hi=1.0):  # the icing under the eaves
    b.tube([(x0, y, z), (x1, y, z)], .2, c, 6, 'icing', gloss=.4, jelly=.1); b.drips([(x0 + .1, y, z), (x1 - .1, y, z)], y - .05, c, .13, .25, hi, seed)


def gable(b, w, d, y, h, col, wall, over=.55, trim=CREAM, seed=1., surf='shingle'):
    """a biscuit roof with its ridge along z (the gable looks to the street), icing along the edges"""
    a, q, k = w / 2, d / 2, over; s = h / a; e = a + k; ye = y - k * s
    for x in (-1, 1):
        P = [(x * e, ye, q + k), (x * e, ye, -q - k), (0, y + h, -q - k), (0, y + h, q + k)]; P = P if x > 0 else [P[1], P[0], P[3], P[2]]; b.quad(*P, col, surf, step=2.2, gloss=.15)
        P2 = [(p[0], p[1] - .3, p[2]) for p in P[::-1]]; b.quad(*P2, mixc(CARAMEL, CHOC, .4), 'biscuit', step=9)
        for zz in (q + k, -q - k): b.quad(*( [(x * e, ye - .3, zz), (0, y + h - .3, zz), (0, y + h, zz), (x * e, ye, zz)] if (x < 0) == (zz > 0) else [(0, y + h - .3, zz), (x * e, ye - .3, zz), (x * e, ye, zz), (0, y + h, zz)]), BISCUIT, 'biscuit', step=9)
    for zz in (q, -q): b.poly([(-a, y, zz), (a, y, zz), (0, y + h, zz)] if zz > 0 else [(a, y, zz), (-a, y, zz), (0, y + h, zz)], wall, 'sponge')
    n = int(e / .5) if b.near else 0
    b.tube([(-e, ye, q + k), (0, y + h + .05, q + k), (e, ye, q + k)], .2, trim, 6, 'icing', gloss=.4)
    for x in (-1, 1):
        for i in range(n): t = (i + .5) / n; l = .18 + .55 * hash01(i, seed, x) ** 2; px, py = x * e * (1 - t), ye + (y + h - ye) * t; b.tube([(px, py, q + k + .02), (px, py - l, q + k + .05), (px, py - l - .1, q + k + .04)], [.11, .12, .03], trim, 5, gloss=.4)
        b.tube([(x * e, ye, q + k), (x * e, ye, -q - k)], .17, trim, 5, 'icing', gloss=.4); m = int(d / 1.5) if b.near else 0
        for i in range(m): zz = q + k - (i + .5) * (d + 2 * k) / m; l = .15 + .5 * hash01(i, seed + 4, x) ** 2; b.tube([(x * e, ye, zz), (x * (e + .02), ye - l, zz), (x * e, ye - l - .1, zz)], [.12, .12, .03], trim, 5, gloss=.4)
    for i in range(int((d + 2 * k) / .75) if b.near else 0): b.kiss(0, y + h - .05, q + k - .3 - i * .75, .3, .42, trim, seg=9, nv=4)
    if not b.near: b.tube([(0, y + h + .1, q + k), (0, y + h + .1, -q - k)], .25, trim, 4)


def cannoli(b, x, y, z, h, r=.42):  # a chimney: a rolled wafer with cream coming out
    b.lathe([(r, 0), (r * 1.02, h)], lambda V, N: mixc(CARAMEL, '#e8b878', .5 + .5 * np.sin(V[:, 1:2] * 5 + np.arctan2(V[:, 2:3], V[:, 0:1]))), (x, y, z), 12, 'biscuit'); b.kiss(x, y + h - .1, z, r * 1.25, r * 1.3, CREAM, seg=12)


def body(b, w, d, h, c, surf='sponge', band=CREAM, floors=2, seed=1.):  # layers of cake with cream between them
    f = h / floors
    for i in range(floors):
        y = i * f; b.box(0, y, 0, w, f - .34, d, c, surf, bevel=.12); b.box(0, y + f - .36, 0, w + .22, .38, d + .22, band, 'icing', bevel=.12, gloss=.3, jelly=.12)
        if b.near and i < floors - 1: b.drips([(-w / 2, 0, d / 2 + .13), (w / 2, 0, d / 2 + .13)], y + f - .3, band, .09, .1, .55, seed + i, .5)


def shortcake(b):  # house A: gable to the street, strawberries on the ridge
    w, d, h = 8.2, 8.4, 6.4; body(b, w, d, h, '#f2c98a', floors=2, seed=2); gable(b, w, d, h, 4.6, '#c98044', '#f2c98a', seed=3); z = d / 2
    for x in (-2.4, 0, 2.4): window(b, x, 4.05, z, 1.2, 1.75, box=(ROSE, CREAM))
    window(b, 0, h + .9, z, 1.3, 1.9, .65); counter(b, -1.35, z, 4.4, 1); door(b, 2.8, z); awning(b, -1.35, 3.95 - .55, z + .1, 5.0, 1.7, ROSE)
    if b.near:
        with b.at((0, h + 4.75, z + .3), s=1): b.kiss(0, 0, 0, .55, .6)
        with b.at((0, h + 6.6, z + .3), rx=np.pi): b.surface(lambda u, v: np.stack([np.cos(-u * TAU) * np.sin(v ** .62 * np.pi) ** .72 * .55, v * 1.35, np.sin(-u * TAU) * np.sin(v ** .62 * np.pi) ** .72 * .55], 1), 14, 7, '#e0263f', gloss=.8, jelly=.3)
    cannoli(b, -2.4, h + 1.6, -1.5, 3.2)


def tier(b):  # house B: a wedding cake of three round floors, a cone for a roof
    R = [(4.7, 0, 4.2), (3.7, 4.2, 3.6), (2.6, 7.8, 3.0)]; cols = ('#f6b8bf', '#fbd9cf', '#f6b8bf')
    for (r, y, h), c in zip(R, cols):
        b.lathe([(r, y), (r * 1.01, y + .1), (r, y + h - .45)], c, seg=28, surf='icing', cap=False, gloss=.2, jelly=.1); b.lathe([(r + .02, y + h - .5), (r + .16, y + h - .4), (r + .16, y + h - .12), (r - .1, y + h + .02), (.01, y + h + .04)], CREAM, seg=28, gloss=.3, jelly=.12, cap=False)
        n = int(r * 7) if b.near else 0
        for i in range(n): a = i / n * TAU; b.kiss(np.sin(a) * (r - .12), y + h, np.cos(a) * (r - .12), .28, .36, CREAM, seg=8, nv=4)
        m = int(r * 5) if b.near else 0
        for i in range(m): a = (i + .5) / m * TAU; l = .3 + .9 * hash01(i, y) ** 2; p = lambda yy, rr: (np.sin(a) * rr, yy, np.cos(a) * rr); b.tube([p(y + h - .3, r + .12), p(y + h - .4 - l, r + .08), p(y + h - .55 - l, r + .04)], [.12, .13, .03], CREAM, 5, gloss=.4)
    for k, (r, y, h) in enumerate(R):
        for a in ((-.95, -.45, .45, .95), (-.7, 0, .7), (-.45, .45))[k]:
            with b.at((0, 0, 0), ry=a): window(b, 0, y + 1.15, r + .01, 1.0, 1.75, .5)
    door(b, 0, 4.66); 
    with b.at((0, 0, 0)): awning(b, 0, 3.55, 4.55, 2.9, 1.3, BERRY)
    b.lathe([(3.1, 10.75), (3.0, 10.95), (.12, 15.6), (.01, 15.7)], '#e0a868', seg=24, surf='waffle', cap=False); b.lathe([(3.0, 10.7), (3.25, 10.8), (3.2, 11.1), (2.9, 11.25)], CREAM, seg=24, gloss=.3, cap=False); b.kiss(0, 15.3, 0, .55, .7); b.ball((0, 16.3, 0), .42, BERRY, 12, gloss=.95, jelly=.4)


def narrow(b):  # house C: tall mint house, mansard roof dipped in chocolate
    w, d, h = 6.4, 7.6, 9.0; body(b, w, d, h, '#b9e0c6', 'icing', CREAM, 3, 5); z = d / 2
    pr = [(0, 0), (.45, .5), (1.0, 2.8), (1.9, 3.5)]
    for (i0, y0), (i1, y1) in zip(pr, pr[1:]):
        a0, a1, c0, c1 = w / 2 + .4 - i0, w / 2 + .4 - i1, d / 2 + .4 - i0, d / 2 + .4 - i1
        for s in (0, 1, 2, 3):
            A, C, D, E = ((a0, c0), (a1, c1), (c0, a0), (c1, a1))[s % 2 * 2 + 0], ((a0, c0), (a1, c1), (c0, a0), (c1, a1))[s % 2 * 2 + 1], 0, 0
            with b.at((0, h, 0), ry=s * np.pi / 2): b.quad((-A[0], y0, A[1]), (A[0], y0, A[1]), (C[0], y1, C[1]), (-C[0], y1, C[1]), '#6a3820', 'choc' if y0 < .4 or y0 > 2 else 'shingle', step=2, gloss=.55)
    i1, y1 = pr[-1]; b.box(0, h + y1 - .08, 0, w + .8 - 2 * i1, .22, d + .8 - 2 * i1, CREAM, 'icing', bevel=.08, gloss=.3)
    gutter(b, -w / 2 - .4, w / 2 + .4, h + .1, z + .42, CREAM, 6., .9)
    for x in (-1.6, 1.6): 
        for y in (3.7, 6.7): window(b, x, y, z, 1.15, 1.75, .5, frame='#ffffff', box=(LEMON, ROSE) if y < 4 else None)
    with b.at((0, h + .75, z - .45)): b.box(0, 0, 0, 1.9, 1.9, 1.5, '#b9e0c6', 'icing', bevel=.08); window(b, 0, .25, .76, 1.1, 1.4, .5, frame='#ffffff'); b.lathe([(1.15, 0), (1.1, .25), (.7, .75), (.01, .95)], CREAM, (0, 1.85, 0), 14, gloss=.3)
    counter(b, 1.0, z, 3.4, 4); door(b, -2.1, z, 1.4, 2.5, '#c8455e'); awning(b, 1.0, 3.5, z + .1, 4.0, 1.6, '#4fae8c')
    cannoli(b, 1.7, h + 2.7, -1.6, 2.4)


def rollhouse(b):  # house D: a swiss roll lies on top as the roof
    w, d, h = 9.2, 8.0, 5.6; body(b, w, d, h, '#e7b06c', 'sponge', CREAM, 2, 8); z = d / 2; R = 3.1; cy = h + 1.35
    with b.at((0, cy, 0), rz=0):
        b.surface(lambda u, v: np.stack([-(v - .5) * (w + 1.0), np.cos(u * TAU) * R, np.sin(u * TAU) * R], 1), 30, 6, lambda V, N: mixc('#c9824a', '#e3a764', np.clip(V[:, 1:2] / 3, 0, 1)), surf='sponge')
        for s in (1, -1):
            with b.at((s * (w / 2 + .5), 0, 0), ry=s * np.pi / 2):
                a = np.arange(24) / 24 * TAU; b.raw(np.concatenate([[(0, 0, 0)], np.stack([np.cos(a) * R, np.sin(a) * R, np.zeros(24)], 1)]), np.tile((0, 0, 1.), (25, 1)), [[0, i + 1, (i + 1) % 24 + 1] for i in range(24)], '#f0c886', 'sponge'); t = np.linspace(0, TAU * 2.4, 48 if b.near else 16); r = .25 + (R * .86 - .25) * t / t[-1]; b.tube(np.stack([np.cos(t) * r, np.sin(t) * r, np.full(len(t), .02)], 1), .19, CREAM, 4, 'icing')
        b.surface(lambda u, v: np.stack([(u - .5) * (w + .7), np.cos((v - .5) * 2.3 * (1 + .16 * np.sin(u * 47 + 1))) * (R + .13), np.sin((v - .5) * 2.3 * (1 + .16 * np.sin(u * 47 + 1))) * (R + .13)], 1), 50, 6, '#ffe9ef', surf='icing', gloss=.5, jelly=.15)
        for i in range(5 if b.near else 0): x = (i - 2) * 1.9; b.kiss(x, R + .05, 0, .5, .55); b.ball((x, R + .75, 0), .27, (BERRY, '#5a68b8')[i % 2], 9, gloss=.9)
    for x in (-3, 0, 3): window(b, x, 3.35, z, 1.2, 1.5, .45, box=(MINT, CREAM))
    counter(b, -2.2, z, 3.6, 7); counter(b, 2.2, z, 3.6, 9); door(b, 0, z, 1.3, 2.3); awning(b, 0, 3.15, z + .1, 8.8, 1.7, '#e8963c')


def cupcake(b):  # house E: a paper cup with a heap of frosting
    n = 22; 
    def cup(u, v): a = u * TAU; r = (3.5 + .95 * v) * (1 + .035 * np.sign(np.sin(a * n)) * np.abs(np.sin(a * n)) ** .4); return np.stack([np.cos(-a) * r, v * 4.6, np.sin(-a) * r], 1)
    b.surface(cup, 88, 3, lambda V, N: rgb('#f0a24a') * (.80 + .20 * V[:, 1:2] / 4.6), surf='weave', gloss=.1)
    t = np.linspace(0, 1, 46 if b.near else 20); a = t * TAU * 3.6; r = 4.15 * (1 - t) ** .72; b.tube(np.stack([np.cos(a) * r, 4.9 + t * 5.6, np.sin(a) * r], 1), 1.15 * (1 - t) ** .5 + .12, '#fff0e4', 9, 'icing', gloss=.25, jelly=.2); b.lathe([(4.0, 4.6), (3.6, 6), (2.4, 7.6), (1.1, 9.2), (.1, 10)], '#fbe0d6', seg=16, cap=False)
    b.ball((0, 11.0, 0), .75, BERRY, 14, gloss=.95, jelly=.4); 
    for i in range(46 if b.near else 0): q = hash01(i, 3); A = i * 2.4; rr = 4.9 * (1 - q) ** .72 + .35; b.tube([(np.cos(A) * rr, 5.2 + q * 5.6, np.sin(A) * rr), (np.cos(A + .07) * rr, 5.3 + q * 5.6 + .1 * hash01(i, 1), np.sin(A + .07) * rr)], .07, (ROSE, MINT, LEMON, '#7fb8e6', BERRY)[i % 5], 5, gloss=.5)
    door(b, 0, 3.75, 1.6, 2.7, '#8a4a2a'); 
    for A in (-.85, .85):
        with b.at((0, 0, 0), ry=A): window(b, 0, 1.35, 4.02, 1.3, 1.8, .65, box=(ROSE, LEMON))
    with b.at((0, 0, 0)): awning(b, 0, 3.75, 4.1, 2.8, 1.3, MINT)


def biscuit(b):  # house F: gingerbread walls piped with icing, a balcony of wafer
    w, d, h = 7.4, 7.6, 7.2; b.box(0, 0, 0, w, h, d, '#d8924e', 'biscuit', bevel=.14); gable(b, w, d, h, 3.6, '#f0d2a0', '#d8924e', trim='#ffffff', seed=9, surf='shingle'); z = d / 2
    if b.near:
        for y in (3.45, 6.9): b.cream([(-w / 2 + .15, y, z + .06), (0, y - .12, z + .06), (w / 2 - .15, y, z + .06)], .11, '#ffffff', seg=7, taper=False)
        for x in (-w / 2 + .1, w / 2 - .1): b.cream([(x, .3, z + .04), (x, h - .2, z + .04)], .13, '#ffffff', seg=7, taper=False)
        for s in (-1, 1): t = np.linspace(0, 4.4, 14); b.tube([(s * (1.5 + np.cos(q) * .5 * (1 - q / 6)), h + .85 + np.sin(q) * .5 * (1 - q / 6), z + .05) for q in t], .06, '#ffffff', 5)
    window(b, 0, h + .55, z, 1.1, 1.5, .55, frame='#ffffff')
    for x in (-2.1, 2.1): window(b, x, 4.2, z, 1.2, 1.9, .6, frame='#ffffff')
    window(b, 0, 3.75, z, 1.4, 2.6, .7, frame='#ffffff'); b.box(0, 3.45, z + .7, 3.0, .2, 1.4, WAFER, 'waffle', bevel=.05)
    for i in range(7 if b.near else 0): b.kiss(-1.35 + i * .45, 3.65, z + 1.28, .13, .75, CREAM, seg=8, nv=4, turns=1)
    b.box(0, 4.35, z + 1.3, 3.0, .12, .16, CHOC, 'choc', bevel=.03, gloss=.5); counter(b, -1.7, z, 3.2, 12); door(b, 1.9, z, 1.6, 2.6, '#5f9c86'); cannoli(b, 2.0, h + 1.2, -1.2, 3.0)


# ---- the street
def lamp(b):  # a biscuit stick with a boiled sweet for a light
    b.lathe([(.42, 0), (.46, .12), (.34, .35), (.22, .45)], CHOC, seg=10, surf='choc', gloss=.6); b.lathe([(.12, .4), (.09, 4.4)], lambda V, N: np.where(((V[:, 1:2] * 1.6 + np.arctan2(V[:, 2:3], V[:, 0:1]) / TAU) % 1) > .5, rgb(CREAM)[None], rgb('#e5566f')[None]), seg=8, gloss=.7)
    b.tube([(0, 4.3, 0), (0, 4.9, .1), (0, 5.15, .5), (0, 4.95, .85)], .07, CHOC, 5, gloss=.6); b.ball((0, 4.55, .88), (.36, .42, .36), '#ffd98a', 12, glow=.62, gloss=.8); b.lathe([(.42, 0), (.30, .16), (.06, .24)], CHOC, (0, 4.8, .88), 10, gloss=.6)


def stall(b):  # a sweet cart with a striped canopy
    b.box(0, .75, 0, 2.7, .9, 1.35, '#f6cdbd', 'icing', bevel=.1, gloss=.2); b.box(0, 1.62, 0, 3.0, .14, 1.6, WAFER, 'waffle', bevel=.04)
    for x in (-1.3, 1.3):
        for z in (-.62, .62): b.tube([(x, 1.7, z), (x, 3.35, z)], .06, lambda V, N: np.where((V[:, 1:2] * 2.2 % 1) > .5, rgb(CREAM)[None], rgb('#e5566f')[None]), 6, gloss=.6)
    with b.at((0, 0, 0)): awning(b, 0, 4.0, 0, 3.3, 1.15, '#e5566f', drop=.6)
    with b.at((0, 0, 0), ry=np.pi): awning(b, 0, 4.0, 0, 3.3, 1.15, '#e5566f', drop=.6)
    for s in (-1, 1):
        with b.at((s * 1.05, .52, .78), rx=np.pi / 2): b.lathe([(.5, -.09), (.54, 0), (.5, .09), (.01, .1)], '#d99a55', seg=16, surf='cookie'); 
    for i in range(11 if b.near else 0): x = -1.2 + i * .24; k = i % 3; col = (ROSE, MINT, LEMON, LILAC, CARAMEL)[i % 5]; b.kiss(x, 1.76, .35, .13, .34, col, seg=8, nv=4) if k else b.ball((x, 1.9, .35), .13, col, 7, gloss=.6)
    for i in range(6 if b.near else 0): b.tube([(-1.1 + i * .44, 1.7, -.3), (-1.1 + i * .44, 2.35, -.3)], .025, CREAM, 4); b.ball((-1.1 + i * .44, 2.45, -.3), (.2, .2, .07), ('#e5566f', '#8fcbe6', '#f2b23c')[i % 3], 9, gloss=.9)


def fountain(b):  # chocolate runs over three bowls: the middle of the square
    b.lathe([(4.2, 0), (4.4, .3), (4.4, .9), (4.15, 1.05), (3.9, .9), (3.85, .5)], '#f3cfa0', seg=36, surf='biscuit'); b.lathe([(3.9, .72), (.01, .74)], '#5f2f1a', seg=30, gloss=.95, cap=False)
    for r, y in ((2.3, 2.0), (1.45, 3.4), (.75, 4.6)):
        b.lathe([(.3, y - 1.5), (.28, y - .5), (r * .9, y - .12), (r, y + .08)], CREAM, seg=24, gloss=.3, cap=False)
        b.lathe([(r + .12, y - 1.05), (r + .16, y - .5), (r + .1, y + .05), (r - .1, y + .16), (.01, y + .2)], '#6b361d', seg=26, gloss=.95, cap=False, surf='choc')
    b.kiss(0, 4.7, 0, .5, .9, '#7a4024', gloss=.9); b.ball((0, 5.75, 0), .34, BERRY, 10, gloss=.95)
    for i in range(14 if b.near else 0): a = i / 14 * TAU; b.kiss(np.cos(a) * 4.2, .98, np.sin(a) * 4.2, .36, .42, seg=10, nv=4)


def table(b):  # café table: a round biscuit, two macaron stools, a slice of cake
    b.lathe([(.42, 0), (.1, .1), (.08, .78)], CHOC, seg=9, gloss=.6, cap=False); b.lathe([(.72, .78), (.76, .84), (.7, .92), (.01, .93)], '#e2a962', seg=18, surf='biscuit', cap=False)
    for s, c in ((-1, '#f29aaa'), (1, '#a6d9b6')):
        with b.at((s * 1.15, 0, .1)): b.lathe([(.36, 0), (.42, .1), (.4, .2), (.36, .24), (.36, .32), (.4, .36), (.42, .46), (.3, .56), (.01, .58)], c, seg=14, gloss=.25, cap=False)
    if b.near: b.box(.1, .93, 0, .34, .2, .22, '#f2c98a', 'sponge', bevel=.03); b.kiss(.1, 1.12, 0, .1, .12, seg=8, nv=3); b.ball((.1, 1.27, 0), .05, BERRY, 6); b.cyl(-.3, .93, .2, .1, .16, CREAM, r2=.13, seg=9, gloss=.5)


MODELS = dict(shortcake=shortcake, tier=tier, narrow=narrow, rollhouse=rollhouse, cupcake=cupcake, biscuit=biscuit, lamp=lamp, stall=stall, fountain=fountain, table=table)
if __name__ == '__main__': run(MODELS, {k: dict(fine=3.4, ao=.42 if k in ('cupcake', 'fountain') else .62, reach=2.4, rays=26) for k in MODELS})
