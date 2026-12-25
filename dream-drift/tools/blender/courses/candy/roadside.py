#!/usr/bin/env python3
# roadside.py — what stands right beside the road: lollipops, a dropped ice cream, chocolate bars, cookies, hedges of piped cream, sundaes,
# birthday candles, and the biscuit footbridge over the cake canyon.   python roadside.py raw.glb [names]
from kit import *
from nature import berry


def cane_col(k=.9, a='#e5566f', c=CREAM): return lambda V, N: np.where(((V[:, 1:2] * k + np.arctan2(V[:, 2:3], V[:, 0:1]) / TAU) % 1) > .5, rgb(c)[None], rgb(a)[None])


def lolly(b):  # 6 m; a pinwheel of sugar that looks along ±z. Its light stripes take the tint
    R, y = 1.65, 4.55; b.tube([(0, -.8, 0), (0, 1.5, 0), (0, 3.4, 0)], [.17, .16, .15], '#fff8ee', 8, gloss=.5)
    for s in (1, -1):
        def fn(u, v): a = -s * (u + v ** 1.3 * .42) * TAU; r = R * v; return np.stack([np.cos(a) * r, y + np.sin(a) * r, s * .40 * np.sqrt(np.maximum(0, 1.0 - v ** 3.2)) * (1 + .10 * np.cos(u * TAU * 7))], 1)
        b.surface(fn, 56, 9, lambda V, N, u, v: np.where((np.floor(u * 14 + .01) % 2)[:, None] > 0, rgb('#fffaf2')[None], rgb('#e85a78')[None]), gloss=.95, jelly=.5)
    for s in (1, -1): b.tube([(0, 2.75, .1), (s * .75, 3.15, .14), (s * .85, 2.65, .14), (0, 2.72, .12)], [.07, .20, .20, .07], '#fff2df', 6, gloss=.4); b.tube([(0, 2.72, .14), (s * .35, 2.2, .2), (s * .5, 1.75, .16)], [.08, .14, .05], '#fff2df', 6, gloss=.4)
    b.kiss(0, -.1, 0, .75, .7, nv=5)


def cone(b):  # an ice cream somebody has dropped: 5.5 m
    b.blob(sc.union(sc.ball((0, .1, 0), (2.5, .42, 2.1)), sc.ball((1.7, .1, .9), (1.2, .34, .9)), sc.ball((-1.5, .1, 1.1), (1.1, .30, .9)), sc.ball((.1, 1.35, 0), (1.75, 1.45, 1.7)), sc.ball((-1.1, .75, .7), (.8, .7, .7)), k=.34), 900, lambda V, N: rgb('#f7a9b8') + .10 * np.clip(N[:, 1:2], 0, 1), h=.11, surf='icing', gloss=.45, jelly=.35)
    with b.at((.22, 1.95, .05), rz=-.30, rx=.14):
        b.lathe([(1.30, -.5), (1.46, .0), (1.50, .22), (1.34, .30), (.10, 4.3), (.01, 4.36)], '#e2a659', seg=22, surf='waffle', gloss=.1)
        b.lathe([(1.36, .1), (1.56, .18), (1.56, .55), (1.30, .62)], '#c98544', seg=22, surf='waffle')
    for i in range(12 if b.near else 0): a = i * 2.4; r = 1.5 + .7 * hash01(i, 2); b.box(np.cos(a) * r, .40, np.sin(a) * r * .8, .34, .09, .09, ('#58b7c9', '#ffd76a', '#e5566f', '#fff8ee')[i % 4], gloss=.5)


def chocbar(b):  # a bar of chocolate stuck in the lawn, half unwrapped, a corner bitten off: 7 m
    with b.at((0, -.7, 0), rx=-.13, rz=.12):
        w, h = 1.16, 1.28; b.box(0, 0, 0, 3.7, 5.9, .46, CHOC, 'choc', bevel=.10, gloss=.6); b.box(-.60, 5.7, 0, 2.5, 1.5, .46, CHOC, 'choc', bevel=.10, gloss=.6)
        for s in (1, -1):
            for i in range(3):
                for j in range(5):
                    if (j == 4 and i == 2) or j == 0: continue
                    b.box((i - 1) * w, .45 + j * h, s * .27, w * .84, h * .84, .20, '#6b3a22', 'choc', bevel=.09, gloss=.72)
        b.box(0, -.1, 0, 3.86, 2.15, .66, '#f0c25a', bevel=.06, metal=.8, gloss=.75); b.box(0, -.12, 0, 3.98, 1.45, .80, '#e5566f', 'weave', bevel=.06, gloss=.25); b.box(0, .95, 0, 4.0, .16, .82, CREAM, bevel=.03)
        n = 13 if b.near else 5
        for i in range(n): b.poly([(-1.92 + (i + 1) * 3.84 / n, 2.0, .335), (-1.92 + i * 3.84 / n, 2.0, .335), (-1.92 + (i + .5) * 3.84 / n, 2.32 + .25 * hash01(i, 5), .345)][::-1], '#f7d27a', metal=.8, gloss=.75)
    for x, z, r in ((-1.5, .8, .62), (-.4, 1.0, .48), (1.3, .75, .58), (1.9, -.3, .40)): b.kiss(x, -.1, z, r, r * 1.4, nv=5)


def cookie(b, r=2.0, h=.62, seed=1, c='#d99a55'):
    b.lathe([(r * .90, 0), (r * 1.0, h * .30), (r * .97, h * .66), (r * .80, h * .92), (r * .4, h * 1.04), (.01, h * 1.05)], lambda V, N: mixc('#c07f3e', c, np.clip(V[:, 1:2] / h, 0, 1)), seg=26, surf='cookie'); b.poly([(np.cos(a) * r * .9, 0, np.sin(a) * r * .9) for a in np.linspace(0, TAU, 17)[:-1]], '#a96a32', 'cookie')
    for i in range(11 if b.near else 5): a = i * 2.4 + seed; q = r * np.sqrt((i + .6) / 11.5) * .92; b.ball((np.cos(a) * q, h * (1.0 if q < r * .7 else .82), np.sin(a) * q), (.24, .15, .22), '#4a2416', 7, gloss=.55)


def cookies(b):  # a stack as high as a man on a horse, and one that rolled off
    for i, (x, z, r) in enumerate(((0, 0, 2.05), (.22, .1, 1.95), (-.15, -.1, 2.0), (.18, .12, 1.85))):
        with b.at((x, i * .86, z), ry=i * 1.3): cookie(b, r, .62, i); b.lathe([(r * .80, .58), (r * .90, .70), (r * .80, .88)], (CREAM, ROSE, '#fff2df', CREAM)[i], seg=20, surf='icing', gloss=.3, jelly=.2, cap=False) if i < 3 else None
    b.kiss(.2, 3.15, .1, .9, 1.1); berry(b, .2, 3.95, .1, .62, .2)
    with b.at((2.75, 1.55, .9), rx=1.36, ry=-.5): cookie(b, 1.65, .5, 7, '#6b3a26')


def hedge(b):  # 4.4 m of piped cream along x, 1.5 m high: white, for tints
    for i in range(6): b.kiss(-1.85 + i * .74, -.12, (hash01(i, 3) - .5) * .35, .60 + .12 * hash01(i, 1), 1.25 + .45 * hash01(i, 2), '#ffffff', nv=5, seg=14)
    for i in range(5 if b.near else 0): b.kiss(-1.5 + i * .76, -.1, .62, .34, .55, '#fff4e6', nv=3, seg=10)


def parfait(b):  # a sundae in its glass: 8 m
    Y = [0, .10, .22, .40, 1.05, 1.5, 1.9, 2.5, 3.1, 3.7, 4.3, 4.9, 5.05, 5.2]; Rr = [1.35, 1.42, 1.0, .30, .22, .55, 1.05, 1.38, 1.55, 1.66, 1.74, 1.84, 1.96, 1.86]; t = np.linspace(0, 1, len(Y))
    def fn(u, v): r, y = np.interp(v, t, Rr), np.interp(v, t, Y); a = -u * TAU; return np.stack([np.cos(a) * r, y, np.sin(a) * r], 1)
    band = lambda V, N, u, v: np.array([rgb(c) for c in ('#e8f6f4', '#e2405e', '#fff0da', '#f6a62e', '#fff0da', '#d23a55')])[np.searchsorted([1.45, 2.35, 2.85, 3.85, 4.2], V[:, 1])]
    b.surface(fn, 30, 26, band, gloss=.97, jelly=.8)
    b.blob(sc.union(sc.ball((-.75, 5.6, .35), 1.10), sc.ball((.80, 5.6, .30), 1.05), sc.ball((0, 5.7, -.75), 1.05), sc.ball((0, 6.6, 0), 1.0), k=.10), 700, lambda V, N: np.where(V[:, 1:2] > 6.35, rgb('#fff2df')[None], np.where(V[:, 0:1] < 0, rgb('#f5a3b4')[None], rgb('#a9dcc0')[None])), h=.11, surf='icing', gloss=.35, jelly=.35)
    b.kiss(0, 7.3, 0, .72, .95); b.ball((0, 8.35, 0), .36, BERRY, 12, gloss=.95); b.tube([(0, 8.6, 0), (.12, 9.1, 0), (.42, 9.45, 0)], .045, '#6b8a3a', 4)
    with b.at((1.2, 5.9, -.5), rz=-.42, rx=-.15): b.lathe([(.30, -1.4), (.30, 2.9)], lambda V, N: mixc('#b06a2c', '#e8b264', .5 + .5 * np.sin(V[:, 1:2] * 5 + np.arctan2(V[:, 2:3], V[:, 0:1]) * 1)), seg=10, surf='biscuit')
    b.kiss(1.0, -.1, .9, .5, .7, nv=4); b.kiss(-1.1, -.1, .7, .42, .6, nv=4)


def candle(b):  # 6 m, for the top of a cake
    fn = lambda u, v: np.stack([np.cos(-u * TAU) * (.46 + .07 * np.cos(3 * (u * TAU) + v * 15)), v * 5.0 - .3, np.sin(-u * TAU) * (.46 + .07 * np.cos(3 * (u * TAU) + v * 15))], 1)
    b.surface(fn, 24, 22, lambda V, N, u, v: np.where(np.cos(3 * u * TAU + v * 15)[:, None] > .15, rgb('#ffffff')[None], rgb('#e5566f')[None]), gloss=.5, jelly=.5); b.lathe([(.45, 4.6), (.52, 4.7), (.40, 4.82), (.01, 4.78)], '#fff8ee', seg=16, gloss=.5, jelly=.5)
    b.tube([(0, 4.7, 0), (0, 5.05, 0)], .05, '#3a2418', 4); b.lathe([(.01, 4.95), (.22, 5.15), (.27, 5.4), (.16, 5.85), (.01, 6.35)], '#ffb63c', seg=10, glow=1.); b.kiss(0, -.15, 0, 1.0, .8, nv=5)


def footbridge(b):  # 34 m along x from cake to cake; y = 0 at both ends
    Yf = lambda x: 2.0 * (1 - (x / 17) ** 2); n = 24 if b.near else 8
    for i in range(n): x = -17 + (i + .5) * 34 / n; b.box(x, Yf(x) - .02, 0, 34 / n * .90, .34, 3.3, mixc('#d99a55', '#f0cb8c', hash01(i, 2)), 'biscuit', bevel=.10)
    P = lambda dy, z: [(x, Yf(x) + dy, z) for x in np.linspace(-17.4, 17.4, 13)]
    for z in (-1.3, 1.3): b.tube(P(-.22, z), .30, CHOC, 8, 'choc', gloss=.6)
    for z in (-1.62, 1.62):
        b.cream(P(1.38, z), .20, CREAM, seg=9, taper=False)
        for i in range(12): x = -16.2 + i * 32.4 / 11; b.tube([(x, Yf(x), z), (x, Yf(x) + 1.35, z)], .11, cane_col(2.0), 6, gloss=.6)
    if b.near: [b.drips([(-16.5 + i * 3, Yf(-15 + i * 3) - .02, z), (-13.5 + i * 3, Yf(-15 + i * 3) - .02, z)], Yf(-15 + i * 3) + .05, r=.14, lo=.25, hi=.8, seed=i + z, gap=.6, out=(0, 0, np.sign(z))) for i in range(11) for z in (-1.68, 1.68)]


run(dict(lolly=lolly, cone=cone, chocbar=chocbar, cookies=cookies, hedge=hedge, parfait=parfait, candle=candle, footbridge=footbridge))
