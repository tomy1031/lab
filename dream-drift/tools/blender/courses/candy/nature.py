#!/usr/bin/env python3
# nature.py — what grows and lies about: heaps of cloud, the pudding mountain, cotton-candy trees, jellies, cakes as rocks, piped cream,
# sugar flowers.   python nature.py raw.glb [names]   then   node tools/blender/courses/candy/pack.mjs raw.glb assets/courses/candy/nature.glb
from kit import *

rnd = lambda s: np.random.default_rng(s)


def heap(seed, w, h):
    def f(b):  # a heaped cloud: balls sitting on balls, flat below
        r = rnd(seed); balls = [((0, h * .18, 0), h * .52)]
        for i in range(15): a = r.random() * TAU; d = w * (.25 + .62 * r.random() ** .7); s = h * (.42 - .24 * d / w) * (.8 + .5 * r.random()); balls.append(((np.cos(a) * d, s * .45, np.sin(a) * d * .72), s))
        for i in range(34): p, s = balls[r.integers(len(balls))]; a, e = r.random() * TAU, .15 + r.random() * 1.2; q = s * (.34 + .22 * r.random()); balls.append(((p[0] + np.cos(a) * np.cos(e) * s * .86, p[1] + np.sin(e) * s * .86, p[2] + np.sin(a) * np.cos(e) * s * .86), q))
        s = sc.union(*[sc.ball(p, q) for p, q in balls], k=h * .03) & sc.half((0, -h * .16, 0), (0, -1, 0)); b.blob(s, 1500, '#ffffff', h=h * .045, far=.2)
    return f


def pudding(b):  # 80 m across, 44 m high: custard in a fluted mould, caramel over the top, whipped cream and a cherry
    prof = np.array([(40.5, 0), (41, 1.6), (39.6, 5), (36, 14), (32.4, 24), (29.6, 32), (28.2, 35), (26.4, 37.2), (23.5, 38.4), (12, 38.9), (.01, 39)]); t = np.linspace(0, 1, len(prof))
    def fn(u, v): r, y = np.interp(v, t, prof[:, 0]), np.interp(v, t, prof[:, 1]); a = u * TAU; k = np.clip((37 - y) / 8, 0, 1) * np.clip(y / 5, .25, 1); r = r + (np.abs(np.cos(a * 11)) ** .8 - .6) * 2.6 * k + np.sin(a * 3 + 1) * .7; return np.stack([np.cos(-a) * r, y, np.sin(-a) * r], 1)
    edge = lambda a: 29.5 - 5.5 * (.5 + .5 * np.sin(a * 7 + 1.3 * np.sin(a * 3))) - 6.5 * np.clip(np.sin(a * 11 + 2 * np.sin(a * 2)), 0, 1) ** 2
    def col(V, N, u, v): y = V[:, 1:2]; return rgb('#f6cf7c') * (1 - y / 60) + rgb('#ffe7ac') * (y / 60) - .05 * (np.sin(V[:, 1:2] * .9 + np.sin(u * 40)[:, None]) > .93)
    b.surface(fn, 110, 20, col, jelly=.35, gloss=.35)
    def cap(u, v):  # the caramel: a skin that ends in tongues
        a = u * TAU; lo = edge(a); y = lo; y = np.where(v > .72, 37.6 + (v - .72) / .28 * 1.9, lo + (37.6 - lo) * (v / .72)); r = np.interp(y, prof[:, 1], prof[:, 0]); r = np.where(v > .72, 25.8 * (1 - ((v - .72) / .28) ** 1.4) + .02, r); k = np.clip((37 - y) / 8, 0, 1)
        r = r + (np.abs(np.cos(a * 11)) ** .8 - .6) * 2.6 * k + np.sin(a * 3 + 1) * .7 * (v < .72) + .75 * np.minimum(1, v * 14) * (v < .98); return np.stack([np.cos(-a) * r, y + .25, np.sin(-a) * r], 1)
    b.surface(cap, 132, 11, lambda V, N, u, v: mixc('#7a2f0c', '#b4591a', .5) + (rgb('#5d2208') - rgb('#8a3a10')) * np.clip((V[:, 1:2] - 34) / 5, 0, 1), jelly=.5, gloss=.92)
    b.cream([(9 * np.cos(i * .75), 39.2 + i * .34 + (i > 14) * (i - 14) * .5, 9 * np.sin(i * .75)) if i < 9 else ((9 - (i - 8) * .85) * np.cos(i * .75), 39.2 + i * .42, (9 - (i - 8) * .85) * np.sin(i * .75)) for i in range(18)], [3.4, 3.2, 3.0, 2.6, 1.6], '#fff4e2', twist=.5, ribs=6, seg=18 if b.near else 8)
    b.ball((0, 48.2, 0), 3.7, '#d0233c', 18, gloss=.95, jelly=.4); b.tube([(0, 51.4, 0), (.4, 54, .2), (1.9, 57, .6)], .24, '#6b8a3a', 5)
    b.lathe([(43.5, -.6), (45.5, .2), (45, 1.2), (42.5, 2.0), (40, 2.2)], '#fff2df', seg=60, gloss=.2, jelly=.2)
    for i in range(36 if b.near else 0): a = i / 36 * TAU; b.kiss(np.cos(a) * 43.2, .9, np.sin(a) * 43.2, 2.9, 3.4, '#fff4e4', nv=5)


def floss(seed, H, w):  # cotton candy on a cinnamon stick
    def f(b):
        r = rnd(seed); y0 = H * .36; b.tube([(0, -.4, 0), (.10 * r.random(), y0 * .5, .1), (0, y0 * 1.25, 0)], [w * .13, w * .10, w * .09], lambda V, N: mixc('#8a4a26', '#b8703a', .5 + .5 * np.sin(V[:, 1:2] * 6 + 3 * np.arctan2(V[:, 2:3], V[:, 0:1]))), 9, 'biscuit')
        P = [((0, H * .66, 0), w * .62)]
        for i in range(8): a = i * 2.4 + r.random(); d = w * (.40 + .2 * r.random()); P.append(((np.cos(a) * d, H * (.48 + .36 * r.random()), np.sin(a) * d), w * (.34 + .16 * r.random())))
        P.append(((.1, H * .86, 0), w * .34)); s = sc.union(*[sc.ball(p, (q, q * .86, q)) for p, q in P], k=w * .16); s = s.disp(lambda Q: (np.sin(np.arctan2(Q[:, 2], Q[:, 0]) + Q[:, 1] * 9.0 / w + 2.5 * sc.noise(Q, .8 / w * 2.6, seed)) * .055 + (sc.noise(Q, 1.1 / w * 2.6, seed + 3) - .5) * .16) * w, .3)
        top, low = rgb('#ffffff'), rgb('#f3dfe6'); b.blob(s, 1050, lambda V, N: low + (top - low) * np.clip((V[:, 1:2] - H * .4) / (H * .5) + N[:, 1:2] * .25, 0, 1), h=w * .07, far=.2, surf='icing', jelly=.95)
    return f


def jelly(c, c2, fl=10, h=1.0, cap=None):  # a moulded jelly, 1 unit high and about 1.5 wide (scaled up when it is placed)
    def f(b):
        prof = np.array([(.80, 0), (.82, .05), (.78, .16), (.70, .42), (.62, .64), (.57, .74), (.50, .81), (.40, .85), (.24, .83), (.12, .80), (.01, .79)]) * [1, h]; t = np.linspace(0, 1, len(prof))
        def fn(u, v): r, y = np.interp(v, t, prof[:, 0]), np.interp(v, t, prof[:, 1]); a = u * TAU; k = np.clip((.80 * h - y) * 6, 0, 1); r = r * (1 + (np.abs(np.cos(a * fl / 2)) ** .7 - .62) * .24 * k); return np.stack([np.cos(-a) * r, y, np.sin(-a) * r], 1)
        b.surface(fn, 60, 18, lambda V, N: rgb(c) * (1 - .55 * V[:, 1:2]) + rgb(c2) * .55 * V[:, 1:2], jelly=1, gloss=.97)
        if cap == 'cream': b.kiss(0, .78 * h, 0, .24, .34); b.ball((0, 1.1 * h, 0), .085, BERRY, 10, gloss=.9)
        if cap == 'fruit':
            for i in range(5): a = i / 5 * TAU; b.ball((np.cos(a) * .15, .86 * h, np.sin(a) * .15), .085, ('#d2304a', '#4a5fb0', '#f2b23c')[i % 3], 8, gloss=.8)
        n = 16 if b.near else 0
        for i in range(n): a = (i + .5) / n * TAU; b.kiss(np.cos(a) * .86, -.02, np.sin(a) * .86, .12, .15, seg=10, nv=3)
    return f


def slab(b):  # a flat jelly you could jump on: 1 × 1 × 1, rounded
    b.blob(sc.box((0, .5, 0), (.5, .5, .5), .16), 700, lambda V, N: rgb('#f05a7e') * (1 - .4 * V[:, 1:2]) + rgb('#ffb0b8') * .4 * V[:, 1:2], h=.05, jelly=1, gloss=.97)


def berry(b, x, y, z, r, tilt=0., c='#e0263f'):  # a strawberry
    with b.at((x, y, z), rx=tilt, s=r):
        def fn(u, v): a = u * TAU; w = np.sin(np.clip(v, 0, 1) ** .62 * np.pi) ** .72 * .82; return np.stack([np.cos(-a) * w, v * 2.0 - .1, np.sin(-a) * w], 1)
        b.surface(fn, 18, 10, lambda V, N: rgb(c) + .16 * (hash01(np.round(np.arctan2(V[:, 2], V[:, 0]) * 3), np.round(V[:, 1] * 6)) > .8)[:, None], gloss=.8, jelly=.3)
        if b.near:
            for i in range(6): a = i / 6 * TAU; b.tube([(0, -.08, 0), (np.cos(a) * .45, -.16, np.sin(a) * .45), (np.cos(a) * .8, .06, np.sin(a) * .8)], [.10, .16, .02], '#6fae4a', 4)


def roll(b):  # a swiss roll with its cut towards +z, 5 m across, 7 m long
    R = 2.5; n = 64 if b.near else 20; b.lathe([(R * .97, -3.5), (R, -3.3), (R, 3.3), (R * .97, 3.5)], '#d9954e', seg=30, surf='sponge', cap=False) if False else None
    with b.at((0, R - .15, 0), rx=np.pi / 2): b.lathe([(R * .96, -3.5), (R, -3.36), (R, 3.36), (R * .96, 3.5)], lambda V, N: mixc('#b9713a', '#d9954e', .5), seg=30, surf='sponge')
    for s in (1, -1):
        with b.at((0, R - .15, 0), ry=0 if s > 0 else np.pi):
            b.raw(*disc(R * .96, 3.505, 24), '#f0c27c', 'sponge'); a = np.linspace(0, TAU * 2.6, n); r = .25 + (R * .86 - .25) * a / a[-1]; b.tube(np.stack([np.cos(a) * r, np.sin(a) * r, np.full(n, 3.52)], 1), .15, '#fff4e4', 4, 'icing', jelly=.2)
    b.surface(lambda u, v: np.stack([np.sin((v - .5) * 2.0 * (1 + .12 * np.sin(u * 40))) * (R + .12), R - .15 + np.cos((v - .5) * 2.0 * (1 + .12 * np.sin(u * 40))) * (R + .12), (u - .5) * 6.9], 1), 30, 8, '#5a2e1b', surf='choc', gloss=.8)
    for i in range(3): berry(b, 0, R * 2 - .1, -2.3 + i * 2.3, .5)


def disc(r, z, n): a = np.arange(n) / n * TAU; return np.concatenate([[(0, 0, z)], np.stack([np.cos(a) * r, np.sin(a) * r, np.full(n, z)], 1)]), np.tile((0, 0, 1.), (n + 1, 1)), [[0, i + 1, (i + 1) % n + 1] for i in range(n)]


def slice_(b):  # a slice of shortcake, 6 m long, 4 m high, tip towards +z
    out = [(-2.3, -3), (2.3, -3), (2.3, -2.6), (.25, 3), (-.25, 3), (-2.3, -2.6)]; y = 0.
    for h, c, s, g in ((1.25, '#efc07c', 'sponge', 0), (.42, CREAM, 'icing', .06), (1.25, '#efc07c', 'sponge', 0), (.55, CREAM, 'icing', .10)):
        P = [(x * (1 + g * .6), z * (1 + g * .4)) for x, z in out]; n = len(P)
        for i in range(n): a, d = P[i], P[(i + 1) % n]; b.quad((d[0], y, d[1]), (a[0], y, a[1]), (a[0], y + h, a[1]), (d[0], y + h, d[1]), CREAM if i == 0 else c, 'icing' if i == 0 else s, step=1.2)
        b.poly([(p[0], y + h, p[1]) for p in P[::-1]], c, s); y += h
    if b.near:
        for i in range(9): x = (hash01(i, 4) - .5) * 2.6 * (1 - i / 14); b.ball((x * 1.0, 1.47, 2.4 - i * .62), .20, BERRY, 7, gloss=.6) if abs(x) > .6 else None
    b.kiss(0, y - .1, -1.9, .85, 1.0); berry(b, 0, y + .55, -1.9, .72, .15); b.rows(-1.9, 1.9, y - .05, -2.85, .34)


def baum(b):  # a ring cake standing on its side: an arch to look through
    for i, c in enumerate(['#c9803a', '#f3cf8e', '#d0893f', '#f6d9a0', '#c9803a', '#f3cf8e', '#d0893f']):
        r0, r1 = 1.5 + i * .3, 1.5 + (i + 1) * .3
        with b.at((0, 3.5, 0), rx=np.pi / 2):
            for s in (1, -1): b.surface(lambda u, v: np.stack([np.cos(u * TAU * s) * (r0 + (r1 - r0) * v), np.full_like(u, s * (.95 + .03 * (i % 2))), np.sin(u * TAU * s) * (r0 + (r1 - r0) * v)], 1), 30, 1, c, surf='sponge')
    with b.at((0, 3.5, 0), rx=np.pi / 2): b.lathe([(3.6, -.95), (3.68, 0), (3.6, .95)], '#b56a2c', seg=30, surf='sponge', cap=False); b.surface(lambda u, v: np.stack([np.cos(u * TAU) * 1.5, -.95 + 1.9 * v, np.sin(u * TAU) * 1.5], 1), 24, 1, '#e8bd78', surf='sponge')
    b.surface(lambda u, v: np.stack([np.sin((u - .5) * 2.4) * 3.76, 3.5 + np.cos((u - .5) * 2.4) * 3.76, (v - .5) * (2.1 - .3 * np.sin(u * 25) ** 2)], 1), 26, 4, CREAM, surf='icing', gloss=.4, jelly=.15)


def macaron(c, dark): 
    def f(b):  # 1 m across
        for s, y in ((1, .30), (-1, .22)):
            with b.at((0, y, 0), rx=0 if s > 0 else np.pi): b.lathe([(.5, 0), (.505, .05), (.485, .13), (.40, .215), (.24, .265), (.001, .28)], c, seg=20, gloss=.25, jelly=.2); b.surface(lambda u, v: np.stack([np.cos(-u * TAU) * (.505 + .02 * np.sin(u * TAU * 19) + .02 * np.sin(v * np.pi)), -.05 + v * .07, np.sin(-u * TAU) * (.505 + .02 * np.sin(u * TAU * 19) + .02 * np.sin(v * np.pi))], 1), 38, 2, c, surf='sponge')
        b.lathe([(.44, .19), (.475, .22), (.475, .30), (.44, .33)], dark, seg=18, gloss=.3, jelly=.2)
    return f


def dollops(b):  # a clump of meringues for the ground
    for x, z, r in ((0, 0, .55), (.8, .2, .38), (-.55, .55, .34), (.15, -.75, .3), (-.75, -.35, .26)): b.kiss(x, -.05, z, r, r * 1.55, '#fff6e8', nv=5)


def tuft(b):  # blades of pistachio icing pressed out of a nozzle
    for i in range(7 if b.near else 4): a = i * 2.4; l = .5 + .35 * hash01(i, 2); r = .10 + .12 * hash01(i, 5); b.tube([(np.cos(a) * r, -.05, np.sin(a) * r), (np.cos(a) * (r + .10), l * .55, np.sin(a) * (r + .10)), (np.cos(a) * (r + .34 * l), l, np.sin(a) * (r + .34 * l))], [.085, .07, .008], lambda V, N: mixc('#5fa873', '#c4e8a8', np.clip(V[:, 1:2] / .75, 0, 1)), 4, gloss=.2, jelly=.4)


def bloom(b):  # an icing flower on a mint stalk: white petals, tinted where they are placed
    b.tube([(0, -.05, 0), (.03, .3, .02), (0, .55, .06)], .025, '#9ccf96', 4)
    with b.at((0, .56, .07), rx=.7):
        for i in range(5):
            with b.at((0, 0, 0), ry=i / 5 * TAU): b.surface(lambda u, v: np.stack([np.sin(v * np.pi) ** .6 * .15 * np.cos(u * TAU), .03 + .05 * np.sin(u * TAU) + .06 * v * v, .05 + v * .27], 1), 7, 3, '#ffffff', gloss=.2, jelly=.4)
        b.ball((0, .05, 0), (.075, .05, .075), '#ffe08a', 8, gloss=.4)


def gumdrop(b): b.lathe([(.5, 0), (.52, .08), (.48, .35), (.38, .62), (.22, .78), (.001, .82)], '#ffffff', seg=18, surf='sugar', jelly=.9, gloss=.3)


def pier(b):  # what carries the road over the clouds: three biscuit sticks dipped in chocolate, a foot of cream. Top at y = 0, 30 m long
    for i in range(3): a = i / 3 * TAU + .5; p = lambda y, r: (np.cos(a + y * .03) * r, y, np.sin(a + y * .03) * r); b.tube([p(-30, 1.9), p(-16, 1.25), p(-7, 1.0), p(-.5, 1.35)], [.72, .70, .68, .66], lambda V, N: np.where(V[:, 1:2] > -9 + np.sin(V[:, 0:1] * 3), rgb(CHOC)[None], rgb('#dfa35c')[None]), 11, 'biscuit', gloss=.25)
    for y in (-13, -21): b.cream([(np.cos(t) * 1.9, y + t * .25, np.sin(t) * 1.9) for t in np.linspace(0, 7.5, 12)], .42, CREAM, twist=5, taper=False, seg=9)
    b.blob(sc.union(sc.box((0, -.2, 0), (2.6, .5, 1.6), .3), sc.ball((0, -.9, 0), (1.9, .7, 1.4)), k=.3), 300, CREAM, h=.16, surf='icing', gloss=.2, jelly=.15)


def heart(b):  # biscuit heart with icing: a milestone
    s = sc.union(sc.ball((-.42, 1.55, 0), .55), sc.ball((.42, 1.55, 0), .55), sc.cap((-.52, 1.3, 0), (0, .62, 0), .46, .22), sc.cap((.52, 1.3, 0), (0, .62, 0), .46, .22), k=.10); flat = lambda t, g: sc.S(lambda P: np.maximum(s.f(P * np.array([1, 1, 0], 'f')) + g, np.abs(P[:, 2]) - t), s.lo, s.hi) 
    b.blob(flat(.12, 0).grow(.02), 500, BISCUIT, h=.045, surf='biscuit'); b.blob(flat(.19, .14).grow(.02), 400, ROSE, h=.045, gloss=.5, jelly=.2); b.cyl(0, -.3, 0, .09, 1.2, CREAM, seg=8)


MODELS = dict(heap0=heap(3, 15, 11), heap1=heap(8, 21, 9), heap2=heap(21, 13, 14), pudding=pudding, floss0=floss(1, 7.4, 2.9), floss1=floss(5, 6.0, 3.1), floss2=floss(9, 8.8, 2.8),
              jelly0=jelly('#e0325a', '#ff8fa0', 10, 1.0, 'cream'), jelly1=jelly('#58b46a', '#c4ec9a', 8, .82, 'fruit'), jelly2=jelly('#f2a01c', '#ffd86a', 12, .92, 'cream'), jelly3=jelly('#6a5fc8', '#b8a8f0', 8, 1.08), slab=slab,
              roll=roll, slice=slice_, baum=baum, mac0=macaron('#f29aaa', CREAM), mac1=macaron('#a6d9b6', CHOC), mac2=macaron('#f6d488', '#c8455e'), mac3=macaron('#b9a5e0', CREAM), berry=lambda b: berry(b, 0, -.05, 0, .5, 0), dollops=dollops, tuft=tuft, bloom=bloom, gumdrop=gumdrop, pier=pier, heart=heart)
AO = {**{f'heap{i}': dict(ao=.95, reach=9.0, ground=False) for i in range(3)}, 'pudding': dict(ao=.5, reach=14.0, rays=16), **{f'floss{i}': dict(ao=.32, reach=2.5) for i in range(3)}, 'pier': dict(ground=False), **{f'jelly{i}': dict(ao=.45, reach=.4) for i in range(4)}, 'tuft': dict(ao=.6, reach=.5), 'bloom': dict(ao=.4, reach=.4)}
if __name__ == '__main__': run(MODELS, AO)
