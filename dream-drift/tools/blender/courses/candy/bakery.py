#!/usr/bin/env python3
# bakery.py — the great bakery is a loaf: cut into thick slices that stand over the road, the sun falling in between them. Ovens glow in
# its walls, a flour mill turns whisks for sails on its back, two rolled wafers are its chimneys, a belt carries tarts over the road.
#   python bakery.py raw.glb [names]
from kit import *
from town import window, awning, cannoli

IN, TOP = 18.0, 16.6                                                             # inside: half the width, the height of the vault
CRUST, CRUMB = '#a85a22', '#f3e3c4'


def inner(t):  # the opening's outline, t 0…1 from the right foot over the top to the left foot
    s = np.abs(t - .5) * 2; a = np.clip((1 - s) / .72, 0, 1) * np.pi / 2; x = IN * np.cos(a) ** .82; y = np.where(s > .28, 0, 0) + 7.2 + (TOP - 7.2) * np.sin(a) ** .9; y = np.where(s > 1 - 1e-9, 7.2, y); k = np.clip((s - .72) / .28, 0, 1)
    a = np.clip((.72 - np.minimum(s, .72)) / .72, 0, 1) * np.pi / 2; x = IN * np.cos(a) ** .8; y = np.where(s > .72, 7.2 * (1 - k), 7.2 + (TOP - 7.2) * np.sin(a) ** .92); return np.where(t < .5, x, -x), y


def outer(t, bulge=1.0):  # the loaf's own outline: straight sides, then the crust swells over the edge of the tin
    P = np.array([(23.2, 0), (23.6, 5), (23.9, 11), (24.3, 13), (26.6, 14.6), (27.4, 17), (26.4, 20.2), (22.6, 23.4), (15.8, 25.6), (7.4, 26.6), (0, 26.9)]) * [1, bulge]; s = 1 - np.abs(t - .5) * 2; L = np.linspace(0, 1, len(P)); x, y = np.interp(s, L, P[:, 0]), np.interp(s, L, P[:, 1]); return np.where(t < .5, x, -x), y


def slice_(b, T=7.2, front=False):  # one slice, T metres thick, centred on z = 0
    n = 46 if b.near else 24; t = np.linspace(0, 1, n + 1); xi, yi = inner(t); xo, yo = outer(t); q = T / 2
    for s in (1, -1):  # the cut faces, in three rings so that the crust can darken
        for k0, k1, c0, c1 in ((0, .55, CRUMB, CRUMB), (.55, .84, CRUMB, '#e8c890'), (.84, 1, CRUST, '#8a4418')):
            A, C = [(xi + (xo - xi) * k, yi + (yo - yi) * k) for k in (k0, k1)]; V = np.concatenate([np.stack([p[0], p[1], np.full(n + 1, s * q)], 1) for p in (A, C)]); F = [f for i in range(n) for f in ([i, n + 2 + i, i + 1], [i, n + 1 + i, n + 2 + i])]; F = F if s < 0 else [f[::-1] for f in F]
            b.raw(V, np.tile((0, 0, float(s)), (len(V), 1)), F, np.concatenate([np.tile(rgb(c), (n + 1, 1)) * (.95 + .07 * hash01(np.round(q[0]), np.round(q[1])))[:, None] for c, q in ((c0, A), (c1, C))]), 'sponge')
    def skin(u, v): x, y = outer(u); e = np.abs(v - .5) * 2; r = 1 - .012 * e ** 6; return np.stack([x * r, y * r, (v - .5) * T * 1.004], 1)
    slash = lambda V: np.clip(np.sin(V[:, 0:1] * .42 + V[:, 2:3] * .5) * 3 - 1.9, 0, 1) * (V[:, 1:2] > 21)
    b.surface(lambda u, v: skin(1 - u, v) * [1, 1, 1], n, 4, lambda V, N: mixc('#8f4a1c', '#d08a3e', .5) + (rgb('#d9964a') - rgb('#8a4418')) * (np.clip((V[:, 1:2] - 6) / 34, 0, .4) - .2) + (rgb('#f3cf90') - rgb(CRUST)) * slash(V), surf='sponge', gloss=.25)
    b.surface(lambda u, v: np.stack([*inner(u), (v - .5) * T], 1), n, 2, lambda V, N: rgb('#f3d29a') * (.92 + .08 * hash01(np.round(V[:, 1]), np.round(V[:, 2]))[:, None]), surf='sponge', glow=.13)


def loaf(b): slice_(b)


def front(b):  # the icing round the gate, bulbs, windows, a sign of a pretzel, awnings
    t = np.linspace(.0, 1, 41 if b.near else 17); x, y = inner(t); P = np.stack([x * 1.03, y * 1.02, np.full(len(t), .35)], 1); b.cream(P, .85, CREAM, twist=2.2, ribs=6, seg=14 if b.near else 6, taper=False)
    x, y = inner(np.linspace(.02, .98, 34 if b.near else 14)); [b.ball((px * 1.10, py * 1.09 + .1, .35), .34, LEMON, 6 if b.near else 4, glow=.75, gloss=.6) for px, py in zip(x, y)]
    for s in (-1, 1):
        for yy in (3.2, 9.4): window(b, s * 21.0, yy, .02, 2.1, 3.4, .95, box=(ROSE, CREAM))
        awning(b, s * 21.0, 7.6, .1, 4.4, 2.0, '#e5566f')
        with b.at((s * 11.5, 21.0, 0), rz=-s * .35): window(b, 0, -1, .02, 2.0, 2.6, .9)
    k = np.linspace(-1, 1, 62 if b.near else 28); A = np.abs(k); X = np.where(A < .62, 3.6 * np.sin(k / .62 * 2.45), 0); Y = np.where(A < .62, 2.7 * np.cos(k / .62 * 2.45), 0); e = 3.6 * np.sin(2.45); f = 2.7 * np.cos(2.45); w = np.clip((A - .62) / .38, 0, 1); X = np.where(A >= .62, np.sign(k) * (e * (1 - w) - 1.9 * w - .5 * np.sin(w * np.pi)), X); Y = np.where(A >= .62, f * (1 - w) + 1.35 * w - .5 * np.sin(w * np.pi), Y)
    b.tube(np.stack([X, Y + 21.6, .95 + .42 * np.sin(k * 7.5) * (A > .5)], 1), .62, lambda V, N: mixc('#8a4218', '#c87a34', .5) + .10 * N[:, 1:2], 12, 'sponge', gloss=.85)
    for i in range(26 if b.near else 0): j = int(hash01(i, 2) * 61); b.box(X[j] + .3 * (hash01(i, 5) - .5), Y[j] + 21.6 + .3 * (hash01(i, 6) - .5), 1.5, .18, .18, .18, '#ffffff', 'sugar', bevel=.03)


def oven(b):  # a brick oven with fire in it, 5 m wide; its back is against the wall, it looks to +z
    n = 11 if b.near else 5; a = np.linspace(0, np.pi, n); arch = lambda r, h, z: [(np.cos(q) * r, h + np.sin(q) * r, z) for q in a]
    b.box(0, 0, .1, 5.2, 1.3, 1.6, '#c98a5a', 'blocks', bevel=.08); out, inn = [(2.6, 1.3), *[(p[0], p[1]) for p in arch(2.6, 2.6, 0)], (-2.6, 1.3)], [(1.7, 1.3), *[(p[0], p[1]) for p in arch(1.7, 2.35, 0)], (-1.7, 1.3)]
    for (x0, y0), (x1, y1), (u0, v0), (u1, v1) in zip(out, out[1:], inn, inn[1:]): b.quad((u0, v0, .75), (x0, y0, .75), (x1, y1, .75), (u1, v1, .75), '#e2a878', 'blocks', step=9); b.quad((x0, y0, .75), (x0, y0, -1.2), (x1, y1, -1.2), (x1, y1, .75), '#c98a5a', 'blocks', step=9); b.quad((u0, v0, -.2), (u0, v0, .75), (u1, v1, .75), (u1, v1, -.2), '#ff9a4a', glow=.5, step=9)
    m = [(x, y, -.2) for x, y in inn]; b.raw(m, [(0, 0, 1)] * len(m), [[0, i, i + 1] for i in range(1, len(m) - 1)], lambda V, N: rgb('#ffcf6a') + (rgb('#ff5a1e') - rgb('#ffcf6a')) * np.clip((V[:, 1:2] - 1.2) / 2.6, 0, 1), glow=.88)
    if b.near:
        for i in range(3): b.ball((-1 + i, 1.55, .15), (.42, .30, .34), '#c87a34', 9, 'sponge', gloss=.4)
        b.box(0, 1.22, 1.0, 3.8, .16, .7, CHOC, 'choc', bevel=.04, gloss=.5); b.cream([(-2.75, 1.4, .8), *[(p[0] * 1.03, p[1], .8) for p in arch(2.65, 2.6, 0)][::-1], (2.75, 1.4, .8)], .2, CREAM, seg=8, taper=False)
        for s in (-1, 1): b.ball((s * 2.15, 1.0, .95), .16, GOLD, 8, metal=1, gloss=.8)


def rack(b):  # shelves full of bread, 4 m wide
    for x in (-2, 2): b.box(x, 0, 0, .22, 5.2, .9, CHOC, 'choc', bevel=.04, gloss=.4)
    for j in range(4):
        y = .5 + j * 1.35; b.box(0, y, 0, 3.9, .14, .95, WAFER, 'waffle')
        for i in range(7 if b.near else 3):
            x = (-1.62 + i * .54) if b.near else -1.3 + i * 1.3; k = int(hash01(i, j) * 4); w = 1 if b.near else 2.2
            if k == 0: b.ball((x, y + .36, 0), (.24 * w, .2, .36), '#d08a3e', 8, 'sponge', gloss=.4)
            elif k == 1: b.box(x, y + .14, 0, .4 * w, .5, .7, '#e0a050', 'sponge', bevel=.08)
            elif k == 2: b.lathe([(.01, 0), (.16, .1), (.17, .8), (.01, .95)], '#c9853f', (x, y + .14, 0), 7, 'sponge', gloss=.3)
            else: b.kiss(x, y + .14, 0, .23, .5, (ROSE, MINT, LEMON)[i % 3], seg=9, nv=4)


def mill(b):  # the tower on the loaf's back: a tall biscuit jar with a cone; the axle at (0, 14, 5.2)
    b.lathe([(6.4, -4), (6.2, 0), (5.6, 5), (5.0, 11), (4.7, 16.2), (5.2, 16.5), (5.3, 17.2), (4.9, 17.6)], '#fbe3c6', seg=30, surf='icing', cap=False, gloss=.15)
    for y, c in ((1.0, ROSE), (6.0, ROSE), (11.0, ROSE)): r = np.interp(y, [0, 5, 11, 16], [6.2, 5.6, 5.0, 4.7]); b.lathe([(r + .02, y), (r + .10, y + .1), (r + .02, y + 1.5), (r - .08, y + 1.55)], c, seg=30, cap=False, gloss=.5)
    n = 26 if b.near else 0
    for i in range(n): a = i / n * TAU; l = .5 + 1.6 * hash01(i, 3) ** 2; p = lambda y: (np.sin(a) * (5.35 - .02 * y), y, np.cos(a) * (5.35 - .02 * y)); b.tube([p(17), p(16.6 - l * .5), p(16.2 - l), p(16.0 - l)], [.35, .3, .32, .06], '#7a3f20', 6, gloss=.85)
    b.lathe([(5.9, 17.2), (5.7, 17.7), (.3, 25.2), (.01, 25.4)], '#7a3f20', seg=30, surf='choc', gloss=.6, cap=False); b.kiss(0, 24.8, 0, 1.0, 1.3); b.ball((0, 26.6, 0), .7, BERRY, 12, gloss=.95, jelly=.4)
    for a, y in ((-.9, 7.7), (.9, 7.7), (-.7, 2.9), (0, 2.9), (.7, 2.9), (-2.2, 7.7), (2.2, 7.7)):
        with b.at((0, 0, 0), ry=a): window(b, 0, y, np.interp(y + 1, [0, 5, 11, 16], [6.2, 5.6, 5.0, 4.7]) - .05, 1.5, 2.3, .7)
    with b.at((0, 14, 3.8), rx=np.pi / 2): b.lathe([(1.7, 0), (1.6, 1.0), (.7, 1.3), (.6, 2.0)], CHOC, seg=16, surf='choc', gloss=.6, cap=False)


def whisks(b):  # the sails: six balloon whisks round a hub, 12 m long, turning about z
    b.ball((0, 0, .2), (1.7, 1.7, .9), '#f2b23c', 18, gloss=.9, jelly=.3)
    for i in range(6):
        with b.at((0, 0, 0), rz=i / 6 * TAU):
            b.tube([(0, 1.2, 0), (0, 5.4, 0)], [.34, .42], lambda V, N: np.where(((V[:, 1:2] * 1.0) % 1) > .5, rgb('#fff4e4')[None], rgb('#e5566f')[None]), 9, gloss=.6); b.lathe([(.5, 5.2), (.55, 5.5), (.5, 5.9), (.2, 6.0)], GOLD, seg=12, metal=1, gloss=.75, cap=False); m = 5 if b.near else 3
            for k in range(m): a = k / m * np.pi; t = np.linspace(0, TAU, 19 if b.near else 9); w = 1.55 * np.sin(t / 2) ** 1.0 * np.sign(np.cos(t / 2) + 1e-9) * np.abs(np.cos(t / 2)) ** .55 * 1.45; y = 5.8 + 6.4 * np.sin(t / 2) ** 1.4; b.tube(np.stack([w * np.cos(a), y, w * np.sin(a)], 1), .09, '#e9e4ea', 5, metal=1, gloss=.8)


def belt(b):  # 6 m of conveyor along x: wafer frame, chocolate belt, rollers
    b.box(0, -.32, 0, 6.0, .16, 2.3, CHOC, 'choc', gloss=.4); b.box(0, -.12, 0, 6.0, .10, 2.1, '#6b3a22', 'weave', gloss=.2)
    for s in (-1, 1): b.box(0, -.55, s * 1.25, 6.0, .75, .18, '#e5566f', bevel=.05, gloss=.5); b.box(0, .2, s * 1.25, 6.0, .1, .26, CREAM, 'icing', gloss=.3)
    for i in range(6 if b.near else 0): 
        for s in (-1, 1): b.ball((-2.5 + i, -.2, s * 1.36), (.2, .2, .08), GOLD, 7, metal=1, gloss=.7)


def tart(b):  # 1.9 m across: crust, custard, berries, cream
    b.surface(lambda u, v: np.stack([np.cos(-u * TAU) * (.74 + .22 * v) * (1 + .035 * np.cos(u * TAU * 20)), v * .45, np.sin(-u * TAU) * (.74 + .22 * v) * (1 + .035 * np.cos(u * TAU * 20))], 1), 60, 2, '#d99550', surf='biscuit'); b.lathe([(.96, .45), (.86, .47), (.84, .38), (.01, .42)], '#ffd98a', seg=20, gloss=.8, jelly=.6, cap=False)
    for i in range(9 if b.near else 4): a = i / (9 if b.near else 4) * TAU; b.ball((np.cos(a) * .58, .52, np.sin(a) * .58), .17 if b.near else .26, (BERRY, '#4c5cb4')[i % 2], 8 if b.near else 5, gloss=.9, jelly=.3)
    b.kiss(0, .4, 0, .38, .5, seg=12, nv=5)


def trestle(b):  # a leg for the belt: wafer sticks, 10 m high, top at y = 0
    for s in (-1, 1):
        b.tube([(0, -10, s * 1.6), (0, -.5, s * 1.05)], .24, lambda V, N: mixc(CARAMEL, '#e8b878', .5 + .5 * np.sin(V[:, 1:2] * 5)), 7, 'biscuit')
        for y in (-8, -4): b.tube([(0, y, s * (1.6 + (y + 10) * -.055)), (0, y + 3.6, -s * (1.6 + (y + 13.6) * -.055))], .12, BISCUIT, 5, 'biscuit')
    b.lathe([(2.2, -10), (2.0, -9.6), (.6, -9.3)], CREAM, seg=14, gloss=.2, cap=False)


def silo(b):  # a jar of flour with a gingham lid and a label
    b.lathe([(4.2, 0), (4.6, .5), (4.6, 11.0), (4.1, 12.4), (3.6, 13.0)], lambda V, N: np.where(V[:, 1:2] > 9.2, rgb('#d8eef0')[None], rgb('#fdf3e2')[None]), seg=30, gloss=.8, cap=False); b.lathe([(3.9, 12.8), (4.0, 14.4), (3.5, 14.9), (.01, 15.1)], lambda V, N: np.where(((np.floor(np.arctan2(V[:, 0:1], V[:, 2:3]) * 5) + np.floor(V[:, 1:2] * 1.4)) % 2) > 0, rgb('#e5566f')[None], rgb('#fff4ea')[None]), seg=40, surf='weave', cap=False)
    b.surface(lambda u, v: np.stack([np.sin((u - .5) * 1.3) * 4.66, 3.4 + v * 4.2, np.cos((u - .5) * 1.3) * 4.66], 1), 10, 2, '#f6c4c0', gloss=.2); 
    for i in range(7 if b.near else 0): a = (i / 6 - .5) * 1.0; b.kiss(np.sin(a) * 4.7, 5.0, np.cos(a) * 4.7, .24, .3, CHOC, seg=8, nv=3)
    b.cream([(4.05 * np.sin(a), 12.85, 4.05 * np.cos(a)) for a in np.linspace(0, TAU, 24)], .22, '#f0b45a', seg=7, taper=False)


def chimney(b): cannoli(b, 0, 0, 0, 13, 1.7)


def donut(b):  # stands over the road at the jump: opening 32 m, the centre at y = 0, facing z
    R, r = 20.6, 4.9; ic = lambda a, t: .30 + .055 * np.sin(a * 8 + 1) + .045 * np.sin(a * 13 + 2) + .02 * np.sin(a * 21)
    b.surface(lambda u, v: np.stack([np.cos(u * TAU) * (R + r * np.cos(v * TAU)), np.sin(u * TAU) * (R + r * np.cos(v * TAU)), r * .92 * np.sin(v * TAU)], 1), 78, 16, lambda V, N: rgb('#c98238') + (rgb('#f3cd88') - rgb('#c98238')) * np.exp(-((np.hypot(V[:, 0:1], V[:, 1:2]) - R - 4.2) / 1.0) ** 2), surf='sponge', gloss=.3)
    for s in (1, -1):  # icing on both faces, its edge running in waves
        def fn(u, v): a = u * TAU; w = (ic(a, 0) * TAU) * (v - .5) * 1.75 + np.pi / 2; k = .97 + .12 * np.minimum(1, 7 * np.minimum(v, 1 - v)) ** .5; q = r * k; return np.stack([np.cos(a) * (R + q * np.cos(w)), np.sin(a) * (R + q * np.cos(w)), s * (q * .92 * np.sin(w) + .02)], 1) * [s, 1, 1]
        b.surface(fn, 132, 8, '#f58aa6' if s > 0 else '#6b3a22', gloss=.85, jelly=.25)
        for i in range(84 if b.near else 0): a, w = hash01(i, s) * TAU, np.pi / 2 + (hash01(i, 7, s) - .5) * 1.35; q = r * 1.09; c = np.array([np.cos(a) * (R + q * np.cos(w)), np.sin(a) * (R + q * np.cos(w)), s * q * .92 * np.sin(w)]); d = hash01(i, 9) * np.pi; e = np.array([np.cos(d), np.sin(d), 0]) * .42; b.tube([c - e, c + e], .17, ('#ffd76a', '#8fdcc0', '#ffffff', '#7fc0ea', '#e0364f')[i % 5], 4, gloss=.6)


MODELS = dict(loaf=loaf, front=front, oven=oven, rack=rack, mill=mill, whisks=whisks, belt=belt, tart=tart, trestle=trestle, silo=silo, chimney=chimney, donut=donut)
AO = {'loaf': dict(ao=.4, reach=9, rays=14, fine=4.5), 'front': dict(fine=5, ao=.4, reach=1.5, ground=False), 'whisks': dict(ao=.4, ground=False), 'belt': dict(ground=False), 'donut': dict(ao=0, ground=False, fine=0), 'trestle': dict(ao=.4, ground=False)}
if __name__ == '__main__': run(MODELS, AO)
