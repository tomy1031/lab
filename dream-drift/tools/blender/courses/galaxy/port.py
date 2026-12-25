#!/usr/bin/env python3
# port.py — the space port: glass concourse (hall, hall_c, hall_end), control tower, crane, pier legs, lamps, tanks, containers, stalls, ships
from common import *
WARM, WARM2 = '#ffb765', '#ff9a4a'


def rib(b, x, w=.5, col=HULL):
    """one white rib of the concourse, from the gallery up the glass and over the roof"""
    c = [(1.0, 5.0), (1.7, 7.4), (2.35, 9.8), (2.3, 11.6), (1.2, 13.2), (-1.2, 14.5), (-5, 15.0), (-9.5, 14.0), (-13.4, 11.4), (-15.4, 7.6)]; C = sc.spline([(0, y, z) for z, y in c], 26 if b.near else 9)
    with b.at((x, 0, 0)): b.tube(C + np.array([0, .12, 0]), w, col, seg=8, surf='smooth', gloss=.6)


ROOF = [(2.2, 11.4), (1.75, 12.4), (.6, 13.35), (-1.3, 14.15), (-3.3, 14.55), (-5.4, 14.6), (-7.6, 14.25), (-9.6, 13.65), (-11.6, 12.6), (-13.3, 11.1), (-14.6, 9.3), (-15.3, 7.2)]


def hall(b, centre=False):
    W = 24; near = b.near
    b.box(0, -.7, -7.4, W, 1.1, 16.4, HULL2, 'concrete', bevel=.12, gloss=.25)
    b.box(0, .4, -10.4, W, 4.2, 10.2, '#6c74b8', 'smooth', gloss=.3, faces='xXZ')
    for i, x in enumerate((-8, 0, 8)):                                                             # three shops under the gallery
        c = (CORAL, GOLD, ULTRA)[i]; b.quad((x - 3.3, .9, -5.2), (x + 3.3, .9, -5.2), (x + 3.3, 3.9, -5.2), (x - 3.3, 3.9, -5.2), lambda V, N: rgb(WARM) * np.clip(.55 + .6 * (V[:, 1:2] - .9) / 3, 0, 1.1), 'smooth', step=1.1, glow=.6)
        b.box(x, .4, -4.0, 6.4, 1.0, .9, c, 'smooth', bevel=.1, gloss=.6); b.box(x, 1.4, -4.0, 6.7, .14, 1.1, HULL, bevel=.05, gloss=.7)
        for j in range(8 if near else 2):                                                          # striped awning
            n = 8 if near else 2; w = 7.0 / n; xx = x - 3.5 + (j + .5) * w; b.quad((xx - w / 2, 3.35, -2.5), (xx + w / 2, 3.35, -2.5), (xx + w / 2, 4.15, -4.9), (xx - w / 2, 4.15, -4.9), c if j % 2 == 0 else HULL, 'cloth'); b.quad((xx - w / 2, 3.05, -2.46), (xx + w / 2, 3.05, -2.46), (xx + w / 2, 3.35, -2.5), (xx - w / 2, 3.35, -2.5), c if j % 2 == 0 else HULL, 'cloth')
        if near:
            for j in range(7): h = .35 + .5 * hash01(i, j); b.box(x - 2.6 + j * .87, 2.2, -5.0, .5, h, .35, [CORAL, ICE, GOLD, VIOLET, HULL][int(hash01(j, i, 3) * 5)], bevel=.08, gloss=.6)
            b.box(x, 2.08, -5.02, 6.2, .1, .5, HULL, bevel=.03); star(b, .55, (x, 4.05 - .1, -2.2), .14, GOLD, glow=.35)
    for x in (-12, -4, 4): b.lathe([(.75, .4), (.8, .6), (.42, 1.2), (.34, 2.6), (.5, 3.7), (.95, 4.35)], HULL, (x, 0, -.6), 14, gloss=.6)
    b.box(0, 4.35, -6.2, W, .75, 14.8, HULL, bevel=.28, gloss=.6); b.box(0, 4.16, .75, W, .16, .18, GOLD, **glow(.9)); b.box(0, 4.62, 1.22, W, .2, .06, CORAL, gloss=.6)
    # the great room: warm back wall with a gallery, a floor, seats
    b.quad((-12, 5.1, -9.5), (12, 5.1, -9.5), (12, 13.6, -9.5), (-12, 13.6, -9.5), lambda V, N: rgb('#ffbd72') * np.clip(1.1 - (V[:, 1:2] - 5) / 11, .3, 1), 'smooth', step=2, glow=.42)
    b.quad((-12, 5.12, 1.0), (12, 5.12, 1.0), (12, 5.12, -9.5), (-12, 5.12, -9.5), '#e0a890', 'smooth', step=3, gloss=.4, glow=.16)
    b.box(0, 8.6, -7.6, W, .35, 3.6, HULL, bevel=.12, gloss=.5); b.box(0, 8.5, -5.8, W, .1, .1, GOLD, **glow(.8))
    if near:
        b.rail(-12, 12, 8.95, -5.95, .8, HULL2, every=.6, r=.03, surf='smooth')
        for x in (-9, -3, 3, 9): b.lathe([(.02, 0), (.5, .15), (.62, .5), (.4, .85), (.06, 1.0)], WARM, (x, 10.6, -2.6), 12, **glow(.75)); b.tube([(x, 11.6, -2.6), (x, 14.2, -2.6)], .035, NAVY)
        for x in (-7.5, 7.5): b.box(x, 5.12, -3.6, 5.5, .5, .9, CORAL, 'cloth', bevel=.16); b.box(x, 5.5, -4.1, 5.5, .7, .3, CORAL, 'cloth', bevel=.12)
    if centre:                                                                                     # the board of departures, and the harbour clock above the roof
        b.box(0, 9.3, -5.2, 9, 2.9, .5, DARK, bevel=.12, gloss=.8)
        for r in range(4):
            for j in range(9 if near else 2): b.box(-3.7 + j * (.92 if near else 5), 11.55 - r * .6, -4.92, .72 if near else 4.6, .34, .04, [GOLD, ICE, HULL, CORAL][(r + j * (hash01(r, j) > .8)) % 4], faces='Z', **glow(.7))
    # glass front: thin bars; the panes themselves are drawn by the game
    G = lambda y: np.interp(y, [5.1, 7.4, 9.8, 11.4], [1.05, 1.7, 2.35, 2.2])
    for y in (7.3, 9.4): b.box(0, y, G(y), W, .12, .14, HULL2, gloss=.6, bevel=.03)
    if near:
        for x in np.arange(-9, 12, 3): b.tube([(x, y, G(y)) for y in (5.1, 7.4, 9.8, 11.5)], .055, HULL2, 5)
    b.box(0, 5.1, 1.1, W, .3, .4, NAVY, bevel=.08, gloss=.5)
    skin(b, ROOF, -12, 12, HULL, flip=True, nx=2, gloss=.62); skin(b, [(z - .1, y - .5) for z, y in ROOF], -12, 12, '#7f86c0', nx=2); skin(b, [(z + .06 * (i < 7), y + .07) for i, (z, y) in enumerate(ROOF)][3:6], -12, 12, CORAL, flip=True, gloss=.65); skin(b, [(ROOF[0][0] - .1, ROOF[0][1] - .5), ROOF[0]], -12, 12, GOLD, flip=True, glow=.55)
    rib(b, -12); rib(b, 0, .34)


def hall_c(b):
    hall(b, True)
    with b.at((0, 17.6, .2)):
        with b.at((0, 0, -.5), rx=np.pi / 2):
            b.lathe([(3.6, 0), (3.95, .25), (3.95, .85), (3.62, 1.1), (3.3, 1.1), (3.3, .8)], HULL, (0, 0, 0), 40, cap=False, gloss=.65); b.lathe([(3.3, .8), (.001, .8)], '#141a58', (0, 0, 0), 40, cap=False, gloss=.8); b.lathe([(.001, 0), (3.6, 0)], HULL2, (0, 0, 0), 40, cap=False)
        for i in range(12): a = i * np.pi / 6; b.box(np.sin(a) * 2.75, np.cos(a) * 2.75 - .16, .34, .32, .32, .08, GOLD if i % 3 else CORAL, faces='Z', **glow(.95))
        for a, l, w in ((-.95, 1.7, .22), (.62, 2.35, .15)):
            with b.at((0, 0, .38), rz=a): b.box(0, -.3, 0, w, l + .3, .06, HULL, **glow(.5))
        star(b, 1.0, (0, 4.7, 0), .3, GOLD, glow=.3)
    for x in (-2.4, 2.4): b.tube([(x, 13.8, -2), (x * .8, 15.4, -.6)], .28, HULL, 8, gloss=.6)


def hall_end(b):
    """closes a row at its right end (+x): half a dome"""
    def sh(V, N): return np.where((V[:, 1:2] < 4.5), rgb(HULL2), rgb(HULL)) * 1.0
    P = [(1.0, 5.0), (1.7, 7.4), (2.35, 9.8), (2.2, 11.4), (1.75, 12.4), (.6, 13.35), (-1.3, 14.15), (-3.3, 14.55), (-6.6, 14.6)]
    prof = [(z + 6.6, y) for z, y in P]; n = 14 if b.near else 6
    with b.at((0, 0, -6.6)):
        b.lathe([(7.4, -.7), (7.8, -.5), (7.8, .4), (7.2, .42)], HULL2, (0, 0, 0), n * 2, a0=0, a1=np.pi, cap=False, surf='concrete', gloss=.2); b.lathe([(6.4, .4), (6.4, 4.4)], '#4a5296', (0, 0, 0), n * 2, a0=0, a1=np.pi, cap=False, gloss=.3)
        b.lathe([(7.0, 4.35), (7.7, 4.42), (7.85, 4.7), (7.7, 5.0), (7.5, 5.1)], HULL, (0, 0, 0), n * 2, a0=0, a1=np.pi, cap=False, gloss=.6); b.lathe([(7.52, 4.2), (7.52, 4.34)], GOLD, (0, 0, 0), n * 2, a0=0, a1=np.pi, cap=False, **glow(.9))
        rows = [(np.interp(y, [p[1] for p in prof[:4]], [p[0] for p in prof[:4]]), y) for y in ((5, 5.9, 6.0, 7.4, 7.9, 8.0, 9.5, 9.8, 9.95, 10.3, 10.45, 11.4) if b.near else (5, 7.4, 9.8, 11.4))]
        def room(V, N):  # the lit hall behind the glass: counters below, warm air, a line of lamps under the ceiling
            y = V[:, 1:2]; c = rgb('#ffb765') * np.clip(1.05 - (y - 6) / 7, .25, 1); c = np.where(y < 5.95, rgb('#7a4a8f'), c); c = np.where((y > 7.85) & (y < 8.05), rgb('#a8643c'), c); return np.where((y > 9.9) & (y < 10.35), rgb('#fff0cc'), np.where(y > 10.4, rgb('#4a4aa0'), c))
        b.lathe(rows, room, (0, 0, 0), n * 2, a0=0, a1=np.pi, cap=False, surf='smooth', gloss=.9, glow=.42)
        for i in range(5):  # little shops along the foot
            a = np.pi * (i + .5) / 5
            with b.at((np.sin(a) * 6.42, 0, np.cos(a) * 6.42), ry=a):
                b.box(0, 1.15, -.35, 2.3, 2.1, .8, '#ffcf8a', 'smooth', bevel=.12, glow=.55); b.box(0, .4, .22, 2.6, .9, .5, CORAL if i % 2 else '#7fdcf5', 'smooth', bevel=.1, gloss=.5)
                b.box(0, 3.15, .42, 2.9, .16, 1.3, '#fff3dc' if i % 2 else CORAL, 'smooth', bevel=.05, gloss=.4)
        b.lathe(prof[3:], HULL, (0, 0, 0), n * 2, a0=0, a1=np.pi, cap=False, gloss=.62)
        for i in range(n // 2 + 1):
            a = np.pi * i / (n // 2); b.tube([(np.sin(a) * (r + .06), y, np.cos(a) * (r + .06)) for r, y in prof[:-1]], .16, HULL2, 6, gloss=.6)
    rib(b, 0)


def tower(b):
    """control tower, 62 m: a fluted stem, two galleries, a lit bridge under a shallow dome"""
    st = [(7.5, 0), (7.0, 1.2), (5.0, 3.2), (3.5, 7), (2.7, 13), (2.35, 22), (2.4, 31), (2.9, 37), (4.2, 41), (6.4, 43.6)]
    b.lathe(st, lambda V, N: rgb(HULL) * (.86 + .14 * np.clip(V[:, 1:2] / 40, 0, 1)), (0, 0, 0), 28, gloss=.55, cap=False)
    for i in range(8 if b.near else 4):
        a = i * np.pi / (4 if b.near else 2); b.tube([(np.sin(a) * (r + .1), y, np.cos(a) * (r + .1)) for r, y in st], .3, HULL2 if i % 2 else CORAL, 6, gloss=.6)
    for y, r in ((14, 4.4), (27, 3.9)):
        b.lathe([(2.3, y - .9), (r, y - .15), (r + .25, y), (r + .25, y + .35), (r, y + .5), (2.3, y + .5)], HULL, (0, 0, 0), 28, cap=False, gloss=.6); b.lathe([(r + .28, y + .08), (r + .28, y + .26)], ICE, (0, 0, 0), 28, cap=False, **glow(.9))
        if b.near: b.lathe([(r, y + 1.4), (r + .08, y + 1.4), (r + .08, y + 1.5), (r, y + 1.5)], NAVY, (0, 0, 0), 28, cap=False)
    b.lathe([(6.4, 43.6), (9.6, 45.3), (10.4, 46.2), (10.5, 46.9), (10.1, 47.2)], HULL, (0, 0, 0), 40, cap=False, gloss=.62); b.lathe([(10.52, 46.4), (10.56, 46.75)], CORAL, (0, 0, 0), 40, cap=False, **glow(.35))
    b.lathe([(9.9, 47.2), (11.0, 50.4)], lambda V, N: rgb('#ffcf8a') * np.clip(1.15 - (V[:, 1:2] - 47.2) / 5, 0, 1), (0, 0, 0), 40, cap=False, surf='smooth', gloss=.9, glow=.3)
    for i in range(20 if b.near else 8): a = i * 2 * np.pi / (20 if b.near else 8); b.tube([(np.sin(a) * 9.98, 47.2, np.cos(a) * 9.98), (np.sin(a) * 11.08, 50.4, np.cos(a) * 11.08)], .12 if b.near else .25, NAVY, 5)
    b.lathe([(11.0, 50.4), (12.3, 50.5), (12.6, 50.9), (12.3, 51.4), (10, 52.4), (6.5, 53.6), (3, 54.2), (1.2, 54.4)], HULL, (0, 0, 0), 40, gloss=.62); b.lathe([(12.62, 50.8), (12.62, 51.05)], GOLD, (0, 0, 0), 40, cap=False, **glow(.9))
    b.lathe([(1.5, 54.2), (1.3, 55.2), (.5, 55.7), (.32, 60), (.12, 66)], HULL2, (0, 0, 0), 12, gloss=.5, metal=.3)
    for y, r in ((57, 2.2), (59.2, 1.6), (61.2, 1.05)): b.tube([(np.cos(t) * r, y, np.sin(t) * r) for t in np.linspace(0, 2 * np.pi, 21 if b.near else 9)], .13, GOLD, 6, **glow(.6))
    b.ball((0, 66.2, 0), .55, CORAL, 10, **glow(.95)); star(b, 2.6, (0, 40.0, 6.1), .6, GOLD, glow=.3)
    for s in (-1, 1):                                                                              # a dish on a short arm at each side
        b.tube([(s * 9.5, 52, 0), (s * 13.6, 54.4, 0)], .35, HULL2, 7, gloss=.5)
        with b.at((s * 14.2, 55.4, 0), ry=s * .7, rx=-.5): b.lathe([(.2, -.5), (1.4, -.1), (2.4, .55), (2.9, 1.2), (2.75, 1.2), (2.2, .62), (1.2, .1), (.001, -.1)], HULL, (0, 0, 0), 22, gloss=.6, cap=False); b.tube([(0, 0, 0), (0, 2.0, 0)], .07, NAVY); b.ball((0, 2.1, 0), .2, CORAL, 8, **glow(.9))


def crane(b):
    """a gantry over the road: the road's middle is x = 0, legs at ±17.6; the arm reaches out over the docks at +x"""
    for x in (-17.6, 17.6):
        for z in (-3.2, 3.2):
            b.tube([(x + (1.5 if x > 0 else -1.5), 0, z * 1.25), (x, 9, z), (x, 17.5, z * .8)], [.62, .5, .45], HULL, 10, gloss=.6); b.box(x + (1.5 if x > 0 else -1.5), -.6, z * 1.25, 2.6, 1.3, 2.4, NAVY, bevel=.25, gloss=.5); b.box(x + (1.5 if x > 0 else -1.5), .55, z * 1.25, 2.64, .2, 2.44, GOLD, **glow(.5))
        for y0, y1 in ((2.5, 8.5), (8.5, 14.5)):
            for s in (-1, 1): b.tube([(x + np.sign(x) * (1.2 - y0 * .12), y0, -3.6 * s), (x + np.sign(x) * (.9 - y1 * .07), y1, 3.3 * s)], .16, HULL2, 6)
        b.box(x, 8.6, 0, .8, .7, 6.6, CORAL, bevel=.15, gloss=.6)
    for z in (-2.3, 2.3):                                                                          # twin girders
        b.box(8.5, 17.2, z, 60, 1.7, 1.0, HULL, bevel=.3, gloss=.6); b.box(8.5, 17.75, z + np.sign(z) * .52, 58, .55, .06, CORAL, gloss=.6); b.box(8.5, 17.1, z, 58, .12, .4, GOLD, **glow(.75))
    for x in np.arange(-20, 39, 5.8 if b.near else 19): b.box(x, 18.2, 0, .4, .5, 4.2, HULL2, bevel=.08)
    b.box(-14, 18.9, 0, 6.5, 3.4, 5.6, NAVY, bevel=.6, gloss=.6); b.box(-14, 20.0, 2.83, 5.2, 1.2, .06, WARM, faces='Z', **glow(.6)); b.box(-14, 20.0, -2.83, 5.2, 1.2, .06, WARM, faces='z', **glow(.6)); b.box(-14, 22.2, 0, 5.4, .5, 4.6, HULL, bevel=.2)
    b.tube([(17.6, 18.5, 0), (15.5, 27, 0)], .4, HULL, 8, gloss=.6); b.tube([(15.5, 27, 0), (37, 18.8, 0)], .13, NAVY, 5); b.tube([(15.5, 27, 0), (-14, 22.6, 0)], .13, NAVY, 5); b.ball((15.5, 27.4, 0), .5, CORAL, 10, **glow(.95))


def cargo(b):
    """what hangs from the crane: trolley, ropes, container"""
    b.box(0, 9.3, 0, 3.4, .8, 3.4, HULL2, bevel=.2, gloss=.5); b.box(0, 3.2, 0, 5.2, .35, 1.6, GOLD, bevel=.1)
    for x in (-1.2, 1.2):
        for z in (-.6, .6): b.tube([(x, 9.3, z), (x * 1.6, 3.5, z)], .05, NAVY, 4)
    with b.at((0, .4, 0)): container(b)


def container(b):
    b.box(0, 0, 0, 6.6, 2.8, 2.7, '#e8e6f6', 'smooth', bevel=.09, gloss=.45)
    for s in (-1, 1):
        for i in range(9 if b.near else 0): b.box(-2.8 + i * .7, .3, s * 1.36, .26, 2.2, .1, '#cfcbe6', bevel=.03, gloss=.4)
        b.box(s * 3.2, -.02, 0, .22, 2.86, 2.78, '#aaa6cc', bevel=.05); b.box(1.8 * s, 1.0, s * 1.43, 1.1, 1.1, .03, HULL, faces='zZ', gloss=.5)
    star(b, .42, (1.8, 1.55, 1.46), .05, GOLD) if b.near else None


def leg(b):
    """a pier's leg, its top at y = 0, 26 m down into the mist"""
    b.lathe([(1.25, -26), (1.25, -9), (1.5, -8.6), (1.5, -7.6), (1.25, -7.2), (1.3, -3), (2.2, -.8), (3.2, 0)], '#8f98cf', (0, 0, 0), 16, gloss=.4, cap=False)
    b.lathe([(1.54, -8.35), (1.54, -7.85)], ICE, (0, 0, 0), 16, cap=False, **glow(.9))
    for i in range(4): a = i * np.pi / 2 + .785; b.tube([(np.sin(a) * 1.3, -6.5, np.cos(a) * 1.3), (np.sin(a) * 4.6, -.3, np.cos(a) * 4.6)], .28, HULL2, 6)


def lamp(b):
    b.lathe([(.5, 0), (.55, .25), (.3, .6), (.2, 1.2)], NAVY, (0, 0, 0), 12, gloss=.5, cap=False); b.tube(sc.spline([(0, 1, 0), (0, 5, -.1), (0, 7.4, .3), (0, 8.4, 1.3), (0, 8.3, 2.4)], 14 if b.near else 5), [.17] * (14 if b.near else 5), HULL, 8, gloss=.6)
    b.tube([(np.cos(t) * .8, 8.0, 2.4 + np.sin(t) * .8) for t in np.linspace(0, 2 * np.pi, 17 if b.near else 9)], .13, '#ffe2ae', 6, **glow(1)); b.lathe([(.001, 8.35), (.35, 8.3), (.42, 8.15), (.001, 8.1)], HULL, (0, 0, 2.4), 10, gloss=.6)
    for s in (-1, 1): b.tube([(0, 8.25, 2.4), (s * .8, 8.0, 2.4)], .05, HULL2, 5)


def post(b):
    """a star lamp on the road's edge"""
    b.lathe([(.26, 0), (.30, .3), (.16, .55), (.11, .9), (.09, 2.1), (.17, 2.2), (.17, 2.32), (.05, 2.4)], HULL, (0, 0, 0), 9 if b.near else 5, cap=False, gloss=.6); star(b, .46, (0, 2.86, 0), .2, '#ffd873', glow=.8)


def scope(b):
    """a big brass telescope on three legs, looking up along +z"""
    for i in range(3): a = i * 2.094 + .5; b.tube([(np.sin(a) * .62, 0, np.cos(a) * .62), (0, 1.25, 0)], .045, NAVY, 5)
    b.ball((0, 1.3, 0), .12, HULL, 8, gloss=.6)
    with b.at((0, 1.42, 0), rx=np.pi / 2 - .55): b.lathe([(.001, -.95), (.07, -.95), (.07, -.6), (.12, -.55), (.12, .1), (.17, .15), (.17, .95), (.21, 1.0), (.21, 1.12), (.16, 1.12), (.001, 1.0)], lambda V, N: np.where(np.abs(V[:, 1:2] - .5) < .33, rgb(CORAL), rgb(GOLD)), (0, 0, 0), 14 if b.near else 7, cap=False, metal=.5, gloss=.75)


def tank(b):
    b.ball((0, 4.4, 0), 3.3, lambda V, N: np.where((np.abs(V[:, 1:2] - 4.4) < .16), rgb(CORAL), rgb(HULL)), 26, gloss=.62)
    for i in range(6): a = i * np.pi / 3; b.tube([(np.sin(a) * 3.3, 0, np.cos(a) * 3.3), (np.sin(a) * 3.25, 4.4, np.cos(a) * 3.25)], .2, NAVY, 7, gloss=.5)
    b.tube([(np.cos(t) * 3.42, 4.4, np.sin(t) * 3.42) for t in np.linspace(0, 2 * np.pi, 25 if b.near else 9)], .14, GOLD, 6, metal=.4, gloss=.6); b.lathe([(.7, 7.5), (.7, 8.0), (.45, 8.2)], NAVY, (0, 0, 0), 12); b.tube([(0, 8, 0), (1.6, 8.3, 0), (3.9, 7, 0), (3.9, .4, 0)], .15, HULL2, 6); b.box(0, -.1, 0, 7.6, .3, 7.6, '#6f77ad', 'concrete', bevel=.1)


def stall(b):
    """a round food stall with a striped roof and a paper-moon lantern"""
    n = 12; b.lathe([(1.9, 0), (2.0, .2), (1.75, .35), (1.75, 1.05), (2.15, 1.12), (2.15, 1.25), (1.6, 1.27)], CORAL, (0, 0, 0), 24, gloss=.55, cap=False); b.lathe([(1.0, 1.0), (1.0, 2.7)], WARM, (0, 0, 0), 16, cap=False, **glow(.5))
    for i in range(6): a = i * np.pi / 3 + .3; b.tube([(np.sin(a) * 1.75, 1.2, np.cos(a) * 1.75), (np.sin(a) * 1.75, 2.75, np.cos(a) * 1.75)], .06, HULL, 5)
    for i in range(n): b.lathe([(2.75, 2.45), (2.7, 2.72), (1.3, 3.45), (.02, 3.95)], (HULL, '#ff7f6a')[i % 2], (0, 0, 0), 2 if b.near else 1, a0=i * 2 * np.pi / n, a1=(i + 1) * 2 * np.pi / n, cap=False, surf='cloth')
    b.lathe([(.05, 3.9), (.5, 4.15), (.62, 4.55), (.45, 4.95), (.05, 5.1)], '#ffe2ae', (0, 0, 0), 14, **glow(.8))
    for i in range(5): a = i * 1.2; b.lathe([(.3, 0), (.32, .1), (.08, .16), (.08, .62), (.34, .68), (.34, .76)], NAVY, (np.sin(a) * 2.9, 0, np.cos(a) * 2.9), 10, gloss=.4)


def cart(b):
    """the luggage train: a small tractor with two open wagons full of suitcases"""
    def wheels(z, r=.32):
        for x in (-.75, .75):
            for d in (-.6, .6):
                with b.at((x, r, z + d), rz=np.pi / 2): b.lathe([(.001, -.14), (r, -.14), (r + .03, 0), (r, .14), (.001, .14)], INK, (0, 0, 0), 12, cap=False)
    b.box(0, .4, 3.6, 1.6, .7, 2.2, CORAL, bevel=.2, gloss=.65); b.box(0, 1.1, 3.0, 1.4, .8, .9, HULL, bevel=.2, gloss=.6); b.ball((0, .85, 4.72), .16, '#fff2cf', 8, **glow(1)); wheels(3.6)
    for k, z in enumerate((.6, -2.4)):
        b.box(0, .45, z, 1.7, .22, 2.6, NAVY, bevel=.06); wheels(z); b.tube([(0, .55, z + 1.3), (0, .55, z + 1.75)], .06, HULL2, 5)
        for j in range(7): b.box(-.45 + .9 * (j % 2), .67 + .55 * (j // 4), z - .85 + .56 * (j % 4), .72, .5, .5, [CORAL, GOLD, VIOLET, ICE, HULL, ULTRA, '#7fd6a0'][(j + k * 3) % 7], bevel=.09, gloss=.45)


def liner(b):
    """the star liner: ivory above, ultramarine below, three rows of lit windows, gold rings that catch the sunlight"""
    H = Hull([(-37, .3, .2, .3, 3.2), (-34, 2.4, 2.0, 2.4, 2.4), (-26, 4.6, 4.0, 4.2, 1.2), (-12, 6.0, 5.4, 5.6, .3), (6, 6.4, 5.7, 6.2, 0), (20, 5.6, 5.0, 5.4, .2), (30, 3.6, 3.4, 3.6, .8), (36, 1.2, 1.4, 1.3, 1.4), (37.5, .1, .1, .1, 1.5)], 2.3, 32)
    def col(V, N):
        y = V[:, 1:2] - .10 * V[:, 2:3] * (V[:, 2:3] < 0) * -.35; c = np.where(y < -.9, rgb('#3048c8'), rgb('#f7f3ff')); c = np.where(np.abs(y + .55) < .36, rgb(CORAL), c); return np.where(np.abs(y + 1.05) < .13, rgb(GOLD), c)
    H.draw(b, col, 40, gloss=.7); nw = 21 if b.near else 8
    for a in (.16, .42, .70):
        for z in np.linspace(-23, 24, nw):
            for s in (0, 1): H.patch(b, z, a if s == 0 else np.pi - a, 1.3 if b.near else 4.4, .78, '#ffd28a' if hash01(z, a) > .18 else '#5a6aa8', .06, .45, gloss=.6, glow=.62)
    D = Hull([(-14, .4, .4, .2, 5.0), (-11, 2.2, 2.0, .6, 5.0), (2, 3.0, 3.0, .6, 5.2), (14, 2.6, 2.6, .6, 5.0), (20, 1.4, 1.5, .5, 4.6), (22, .2, .2, .2, 4.4)], 2.4, 20).draw(b, '#ffffff', 18, gloss=.7)
    for z in np.linspace(6, 18.5, 9 if b.near else 3):
        for s in (0, 1): D.patch(b, z, .5 if s == 0 else np.pi - .5, 1.2 if b.near else 4, 1.0, '#8fe4ff', .06, .4, gloss=.8, glow=.35)
    for z, r in ((-20, 9.2), (-4, 10.6)):                                                         # sun rings on spokes
        b.tube([(np.cos(t) * r, .6 + np.sin(t) * r, z) for t in np.linspace(0, 2 * np.pi, 49 if b.near else 17)], .42, GOLD, 8 if b.near else 4, gloss=.7, metal=.55); b.tube([(np.cos(t) * (r - .75), .6 + np.sin(t) * (r - .75), z) for t in np.linspace(0, 2 * np.pi, 49 if b.near else 17)], .1, '#ffe2ae', 5, **glow(.8))
        for i in range(6): t = i * np.pi / 3 + .5; b.tube([(np.cos(t) * 4.2, .6 + np.sin(t) * 4.2, z), (np.cos(t) * r, .6 + np.sin(t) * r, z)], .2, HULL2, 6)
    for x, y in ((-2.1, 2.2), (2.1, 2.2), (0, 4.4)):                                              # engines
        with b.at((x, y, -33.5), rx=np.pi / 2): b.lathe([(.9, .8), (1.15, -.4), (1.45, -2.4), (1.3, -2.4), (.8, -.8), (.001, -.6)], HULL2, (0, 0, 0), 18, cap=False, gloss=.6, metal=.4); b.lathe([(.85, -1.4), (.001, -1.3)], ICE, (0, 0, 0), 14, cap=False, **glow(1))
    with b.at((0, 5.2, -24), ry=np.pi / 2): b.prism([(-5.5, -1.5), (3.5, .4), (7.6, 7.2), (5.2, 7.6), (-1.5, 2.8)], -.25, .25, CORAL, 'smooth', gloss=.65)


def freighter(b):
    """a stout carrier: coral nose with a big bridge window, open bed with containers, three round engines"""
    b.box(0, -3, -4, 9.4, 3.2, 30, '#2f3a86', 'sheet', bevel=.8, gloss=.45); b.box(0, .1, -4, 9.8, .6, 29, HULL2, bevel=.2, gloss=.5); b.box(0, -.35, -4, 9.9, .2, 28, GOLD, faces='xX', **glow(.7))
    H = Hull([(10, 5.4, 5.6, 3.4, 0), (14, 5.5, 5.8, 3.5, 0), (18, 4.7, 5.0, 3.2, 0), (21, 3.0, 3.2, 2.2, -.2), (22.6, .5, .6, .5, -.3)], 2.8, 28); H.draw(b, lambda V, N: np.where(V[:, 1:2] < -1.2, rgb(NAVY), np.where(np.abs(V[:, 1:2] + .9) < .3, rgb(HULL), rgb('#ff7f5e'))), 16, gloss=.68)
    for a in np.linspace(.62, np.pi - .62, 9 if b.near else 3): H.patch(b, 17.4, a, 2.0, 1.25 if b.near else 3.4, '#a8ecff', .07, .3, gloss=.9, glow=.4)
    for x in (-2.4, 2.4):
        for i in range(3):
            for l in range(2 if i != 1 else 1):
                with b.at((x, .7 + l * 2.85, 5.6 - i * 7.4), ry=np.pi / 2):
                    c = [CORAL, '#e8e6f6', GOLD, '#6f8cff', '#7fd6c0'][(i * 2 + l + (x > 0)) % 5]; b.box(0, 0, 0, 6.6, 2.8, 2.7, c, bevel=.1 if b.near else 0, gloss=.45)
                    for s in (-1, 1): b.box(s * 3.2, -.02, 0, .22, 2.86, 2.78, HULL2) if b.near else None
    for x in (-3.1, 0, 3.1):
        with b.at((x, -1.4, -19), rx=np.pi / 2): b.lathe([(1.3, .6), (1.45, -.6), (1.75, -2.6), (1.55, -2.6), (1.0, -1.0), (.001, -.8)], HULL2, (0, 0, 0), 18, cap=False, gloss=.6, metal=.4); b.lathe([(1.1, -1.6), (.001, -1.4)], '#ffb765', (0, 0, 0), 14, cap=False, **glow(1))
    b.tube([(0, 5.6, 13), (0, 8.6, 12.4)], .14, NAVY, 5); b.ball((0, 8.8, 12.4), .3, ICE, 8, **glow(1))


def gangway(b):
    """a boarding bridge along +x, 0 … 9.5 m, floor at y = 0, on a leg"""
    pr = [(-1.6, -.3), (-1.75, .2), (-1.75, 1.9), (-1.2, 2.7), (0, 3.0), (1.2, 2.7), (1.75, 1.9), (1.75, .2), (1.6, -.3)]; skin(b, pr, 0, 9.5, HULL, nx=1, flip=False, gloss=.6); skin(b, pr[::-1][:1] + [(-1.6, -.3)], 0, 9.5, NAVY, flip=False)
    for s in (-1, 1): b.box(4.75, .75, s * 1.74, 8.2, 1.0, .08, WARM, faces='zZ', **glow(.45)); b.box(4.75, .1, s * 1.77, 9.3, .14, .05, CORAL, faces='zZ')
    for x in (.2, 3.2, 6.3, 9.3): b.tube([(x, y, z * 1.03) for z, y in pr], .14, HULL2, 6, gloss=.6)
    b.lathe([(1.5, -4), (1.3, -3.6), (.7, -3.2), (.6, -.3)], NAVY, (1.4, 0, 0), 14, gloss=.5, cap=False)


def tug(b):
    """a small harbour tug: a ball with one big window, a fat rubber ring, two mitten arms and headlight eyes"""
    b.ball((0, 0, 0), (2.1, 1.9, 2.3), lambda V, N: np.where(V[:, 1:2] < -.35, rgb(ULTRA), rgb('#ffcf5e')), 24, gloss=.7); b.ball((0, .55, 1.05), (1.35, 1.0, 1.35), '#9feaff', 20, gloss=.95, glow=.25)
    b.tube([(np.cos(t) * 2.2, -.35, np.sin(t) * 2.4) for t in np.linspace(0, 2 * np.pi, 29 if b.near else 11)], .42, INK, 9); b.tube([(np.cos(t) * 1.42, .5 + np.sin(t) * 1.08, 1.02) for t in np.linspace(0, 2 * np.pi, 25 if b.near else 9)], .13, HULL, 6, gloss=.6)
    for s in (-1, 1): b.tube([(s * 1.5, -.7, 1.5), (s * 1.9, -.9, 2.7), (s * 1.0, -.9, 3.3)], .22, HULL2, 7, gloss=.5); b.ball((s * .85, -.9, 3.35), .4, CORAL, 10, gloss=.5); b.ball((s * 1.15, -.55, 2.2), .3, '#fff2cf', 10, **glow(1))
    b.lathe([(.5, 1.7), (.42, 2.2), (.55, 2.5), (.35, 2.5)], CORAL, (0, 0, -.7), 12, gloss=.6)
    with b.at((0, -.2, -2.2), rx=np.pi / 2): b.lathe([(.7, .4), (.95, -.7), (.8, -.7), (.001, -.2)], HULL2, (0, 0, 0), 14, cap=False, gloss=.6); b.lathe([(.7, -.4), (.001, -.35)], ICE, (0, 0, 0), 12, cap=False, **glow(1))


def mail(b):
    """a mail rocket flying to +z: round body, coral nose and fins, a letter on its side"""
    with b.at((0, 0, 0), rx=np.pi / 2):
        b.lathe([(.55, -3.0), (1.0, -2.4), (1.35, -1.0), (1.4, .6), (1.15, 2.0)], HULL, (0, 0, 0), 24, cap=False, gloss=.7); b.lathe([(1.15, 2.0), (.8, 2.9), (.35, 3.6), (.001, 3.8)], CORAL, (0, 0, 0), 24, gloss=.7, cap=False); b.lathe([(1.2, 1.86), (1.24, 1.98), (1.17, 2.1)], GOLD, (0, 0, 0), 24, cap=False, gloss=.7, metal=.4)
        b.lathe([(.7, -2.8), (.95, -3.5), (.8, -3.5), (.001, -3.0)], '#6a74b8', (0, 0, 0), 18, cap=False, metal=.4, gloss=.6); b.lathe([(.7, -3.3), (.001, -3.2)], '#ffd28a', (0, 0, 0), 14, cap=False, **glow(1))
    for i in range(3):
        a = i * 2.094 + np.pi / 2; d = np.array([np.cos(a), np.sin(a), 0]); t = np.array([-np.sin(a), np.cos(a), 0]); q = [(.9, -.7), (1.9, -2.2), (2.35, -3.7), (1.75, -3.6), (.8, -2.7)]
        for s in (-1, 1): b.poly([d * r + np.array([0, 0, z]) + t * s * .11 for r, z in (q if s < 0 else q[::-1])], CORAL, 'smooth', gloss=.65)
        for j in range(5): (r0, z0), (r1, z1) = q[j], q[(j + 1) % 5]; p0, p1 = d * r0 + np.array([0, 0, z0]), d * r1 + np.array([0, 0, z1]); b.quad(p0 - t * .11, p0 + t * .11, p1 + t * .11, p1 - t * .11, HULL, gloss=.5, n=np.cross(p1 - p0, t) / np.linalg.norm(np.cross(p1 - p0, t)) * -1)
    for s in (-1, 1): b.ball((s * .95, .72, 1.0), .42, '#9feaff', 12, gloss=.95, glow=.4); b.box(s * 1.4, -.45, -.6, .12, .9, 1.35, HULL, bevel=.05); b.poly([(s * 1.48, .42, -1.22), (s * 1.48, -.08, -.6), (s * 1.48, .42, .02)][::s], CORAL)


M = {}
for f, s, k in ((hall, 1.6, {}), (hall_c, 1.6, {}), (hall_end, 9, {}), (tower, 9, dict(reach=8)), (crane, 4, {}), (cargo, 3, {}), (container, 3, {}), (leg, 9, {}), (lamp, 9, {}), (post, 9, dict(ao=.2)), (scope, 9, dict(ao=.4, reach=1)), (tank, 9, {}), (stall, 2, dict(reach=2)), (cart, 2, dict(reach=1.5)), (liner, 9, dict(reach=6, ao=.6)), (freighter, 4, {}), (gangway, 3, {}), (tug, 9, dict(ao=.5, reach=2)), (mail, 9, dict(ao=.5, reach=2))): M.update(two(f, s, **k))
main('port', M)
