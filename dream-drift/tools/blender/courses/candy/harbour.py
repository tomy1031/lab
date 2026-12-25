#!/usr/bin/env python3
# harbour.py — the harbour of the clouds: macaron balloons with baskets of waffle, croissant boats, jetties of biscuit, bollards, a crane
# and the lighthouse, a wafer cup with soft ice on it.   python harbour.py raw.glb [names]
from kit import *
from town import window


def balloon(b):  # the macaron is 12 m across; the basket hangs below; y = 0 is the basket's floor. White where it is tinted
    y0 = 15.0
    for s in (1, -1):
        with b.at((0, y0 + s * 1.15, 0), rx=0 if s > 0 else np.pi):
            b.lathe([(6.0, 0), (6.12, .7), (5.95, 1.8), (5.2, 3.0), (3.7, 3.9), (1.9, 4.3), (.01, 4.4)], '#ffffff', seg=40, gloss=.35, jelly=.25, cap=False); b.surface(lambda u, v: np.stack([np.cos(-u * TAU) * (6.05 + .30 * np.sin(v * np.pi) + .12 * np.sin(u * TAU * 31 + 6 * v)), -.55 + v * .95, np.sin(-u * TAU) * (6.05 + .30 * np.sin(v * np.pi) + .12 * np.sin(u * TAU * 31 + 6 * v))], 1), 93, 3, '#f6f0ee', surf='sponge')
    b.lathe([(5.4, y0 - .75), (5.85, y0 - .4), (5.85, y0 + .4), (5.4, y0 + .75)], CREAM, seg=40, gloss=.3, jelly=.2, cap=False); n = 8
    for i in range(n): a = i / n * TAU + .2; b.tube([(np.cos(a) * 6.1, y0 - .5, np.sin(a) * 6.1), (np.cos(a) * 5.0, y0 - 5.0, np.sin(a) * 5.0), (np.cos(a) * 1.7, 2.3, np.sin(a) * 1.7)], .07, '#8a5a34', 4)
    b.lathe([(1.35, 0), (1.55, .1), (1.95, 2.1), (2.0, 2.35), (1.85, 2.4), (1.8, 2.2)], '#e0a45c', seg=20, surf='waffle'); b.cream([(np.cos(a) * 1.95, 2.35, np.sin(a) * 1.95) for a in np.linspace(0, TAU, 20)], .2, CREAM, seg=8, taper=False)
    for i in range(6 if b.near else 0): a = i / 6 * TAU; b.lathe([(.01, -.35), (.24, -.2), (.28, .15), (.12, .35), (.01, .4)], (ROSE, MINT)[i % 2], (np.cos(a) * 1.95, 1.2, np.sin(a) * 1.95), 8, 'sugar')
    b.lathe([(.2, 3.6), (.55, 3.8), (.5, 4.3), (.2, 4.5)], '#ffb84a', seg=10, glow=.8); 


def croissant(b):  # a boat: 9 m long, along x; floats at y = 0
    R = 7.0; n = 9
    for i in range(n):  # segments of the pastry, each a swollen ring round the bow
        t0, t1 = -1.05 + 2.1 * i / n, -1.05 + 2.1 * (i + 1.18) / n
        def fn(u, v): t = t0 + (t1 - t0) * v; m = np.clip(1 - (t / 1.16) ** 2, .02, 1) ** .72; w = 1.72 * m * (1 + .16 * np.sin(np.clip(v * 1.05, 0, 1) * np.pi) - .10 * v); a = u * TAU; r = R + w * np.cos(a) * .92; return np.stack([np.sin(t) * r * .74, w * np.sin(a) * .85 + 1.6 * t * t + .2, (np.cos(t) * r - R) * .62], 1)
        b.surface(fn, 18, 5, lambda V, N, u, v: mixc('#a85a20', '#e8b05a', .5) + (rgb('#f0c070') - rgb('#94481a')) * (.5 - v[:, None]) * .9, surf='sponge', gloss=.55)
    b.tube([(0, 1, -.1), (0, 8.4, -.1)], [.17, .10], lambda V, N: np.where(((V[:, 1:2] * 1.1) % 1) > .5, rgb(CREAM)[None], rgb('#e5566f')[None]), 7, gloss=.6)
    def sail(u, v): h = 1.9 + v * 5.6; w = 3.7 * (1 - v) ** .8; return np.stack([.2 + u * w, h + .5 * u * (1 - v), .1 + .75 * np.sin(u * np.pi) * (1 - v * .6)], 1)
    b.surface(sail, 8, 8, lambda V, N, u, v: np.where((np.floor(v * 7) % 2)[:, None] > 0, rgb('#ffffff')[None], rgb('#fff2df')[None]), surf='weave'); b.surface(lambda u, v: sail(1 - u, v) - [0, 0, .03], 8, 8, '#f3e6da', surf='weave'); b.kiss(0, 8.3, -.1, .25, .5)
    for x in (-1.6, 1.7) if b.near else (): b.kiss(x, 1.55, -.2, .5, .7)


def lighthouse(b):  # y = 0 is the ground; 35 m
    def cup(u, v): a = u * TAU; y = v * 17.5; r = np.where(y < 12.6, 4.0 + y * .10, 5.4 + (y - 12.6) * .12); return np.stack([np.cos(-a) * r, y, np.sin(-a) * r], 1)
    b.surface(cup, 48, 14, '#e8b068', surf='waffle')
    for y, r in ((0, 4.5), (12.4, 5.75), (17.3, 6.35)): b.lathe([(r - .5, y - .15), (r, y), (r, y + .75), (r - .5, y + .9)], '#d8954a', seg=36, surf='biscuit', cap=False)
    b.lathe([(6.1, 18.1), (6.4, 18.5), (6.0, 18.9), (4.6, 19.0)], CREAM, seg=36, gloss=.3, jelly=.15, cap=False)
    for i in range(20 if b.near else 0): a = i / 20 * TAU; b.kiss(np.cos(a) * 5.8, 18.7, np.sin(a) * 5.8, .55, .95, seg=9, nv=4)
    b.lathe([(3.4, 19.0), (3.3, 22.6)], '#ffe2a0', seg=24, glow=.8, gloss=.9, cap=False)
    for i in range(8): a = i / 8 * TAU; b.tube([(np.cos(a) * 3.42, 18.9, np.sin(a) * 3.42), (np.cos(a) * 3.32, 22.8, np.sin(a) * 3.32)], .14, CHOC, 5, gloss=.6)
    t = np.linspace(0, 1, 74 if b.near else 26); a = t * TAU * 3.9; r = 3.7 * (1 - t) ** .75; b.tube(np.stack([np.cos(a) * r, 23.6 + t * 10.4, np.sin(a) * r], 1), 1.75 * (1 - t) ** .55 + .10, lambda V, N: rgb('#fff1e0') - .05 * np.clip(-N[:, 1:2], 0, 1), 12 if b.near else 6, 'icing', gloss=.3, jelly=.25); b.lathe([(4.6, 22.6), (4.9, 23.2), (3.4, 26), (1.6, 30), (.1, 33)], '#f7dfd0', seg=20, cap=False)
    with b.at((1.5, 31.2, 1.0), rz=-.55): b.lathe([(.55, -3.2), (.55, 3.2)], lambda V, N: mixc('#a8622c', '#e2a860', .5 + .5 * np.sin(V[:, 1:2] * 4 + np.arctan2(V[:, 2:3], V[:, 0:1]))), seg=12, surf='biscuit')
    for A, y in ((0, 2.6), (.9, 6.4), (-.9, 6.4), (0, 9.4), (2.6, 4.4), (-2.6, 8.6)):
        with b.at((0, 0, 0), ry=A): window(b, 0, y, 4.02 + (y + 1) * .1, 1.3, 2.0, .65)
    with b.at((0, 0, 0)): b.box(0, 0, 4.1, 2.4, 3.4, .5, CHOC, 'choc', bevel=.08, gloss=.6)


def jetty(b):  # 10 m of planks along z on biscuit posts; y = 0 is the walking level
    for i in range(12 if b.near else 4): w = 10 / (12 if b.near else 4); b.box((hash01(i, 1) - .5) * .25, -.24, -5 + (i + .5) * w, 4.2, .24, w * .92, mixc('#d99a55', '#efc888', hash01(i, 2)), 'biscuit', bevel=.05)
    for s in (-1, 1):
        b.box(s * 1.5, -.55, 0, .3, .32, 10, CHOC, 'choc', gloss=.5)
        for z in (-3.6, 3.6): b.tube([(s * 1.95, -9, z), (s * 1.95, 1.15, z)], .26, lambda V, N: np.where(((V[:, 1:2] * .7 + .1) % 1) > .5, rgb('#fff4ea')[None], rgb('#58b7c9')[None]), 8, gloss=.6); b.kiss(s * 1.95, 1.05, z, .36, .45, seg=9, nv=4)
        b.tube([(s * 1.95, .85, -3.6), (s * 1.95, .45, 0), (s * 1.95, .85, 3.6)], .08, '#e5566f', 5, gloss=.5)


def crane(b):  # lifts sweets out of the boats: a cane with a hook, the load a praline box
    b.lathe([(1.6, 0), (1.7, .4), (1.2, .9), (.6, 1.1)], CHOC, seg=16, surf='choc', gloss=.6); st = lambda V, N: np.where(((V[:, 1:2] * .5 + V[:, 0:1] * .5) % 1) > .5, rgb('#fff4ea')[None], rgb('#e5566f')[None]); b.tube([(0, .8, 0), (0, 8.2, 0), (.6, 10.2, 0), (2.8, 11.2, 0), (5.0, 10.6, 0), (5.9, 9.0, 0)], [.55, .5, .5, .45, .4, .35], st, 11, gloss=.7)
    b.tube([(5.9, 9.0, 0), (5.9, 5.2, 0)], .05, '#6b4a34', 4); b.box(5.9, 3.4, 0, 2.2, 1.7, 2.2, ROSE, 'icing', bevel=.12, gloss=.3); b.box(5.9, 3.36, 0, .5, 1.8, 2.26, CREAM, bevel=.03, gloss=.4); b.box(5.9, 3.36, 0, 2.26, 1.8, .5, CREAM, bevel=.03, gloss=.4)
    for s in (-1, 1): b.ball((5.9 + s * .42, 5.3, 0), (.45, .28, .2), CREAM, 9, gloss=.4)


def crate(b):  # praline box with sweets looking out
    b.box(0, 0, 0, 1.5, 1.0, 1.5, '#e2b070', 'biscuit', bevel=.06)
    for i in range(6 if b.near else 2): b.ball((-.42 + (i % 3) * .42, 1.05, -.25 + (i // 3) * .5), .24, (ROSE, MINT, LEMON, CHOC, LILAC, BERRY)[i], 8, gloss=.7)
    b.box(0, .35, 0, 1.56, .18, 1.56, '#e5566f', gloss=.4)


MODELS = dict(balloon=balloon, croissant=croissant, lighthouse=lighthouse, jetty=jetty, crane=crane, crate=crate)
AO = {'balloon': dict(ao=.3, reach=1.2, ground=False), 'croissant': dict(ao=.5, ground=False), 'lighthouse': dict(ao=.35, reach=1.6), 'jetty': dict(ao=.5, ground=False), 'crane': dict(ao=.5)}
if __name__ == '__main__': run(MODELS, AO)
