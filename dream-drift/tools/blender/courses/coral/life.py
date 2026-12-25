#!/usr/bin/env python3
# life.py — who lives here: the whale with a reef on her back, turtle, ray, sea horse, jellyfish, octopus, hermit crabs in odd
# houses, three kinds of fish, garden eels. Heads look to +z. The movement channel (move): 0 = still … 1 = moves most; what it does is
# up to js/courses/coral/life.js.      python tools/blender/courses/coral/life.py raw.glb [names, comma]
import sys
from ocean import *
model, done = book(sys.argv)
two = lambda top, belly, lo, hi, f=0.0: (lambda P, N: ramp(cl(ss(lo, hi, N[:, 1] + f * nz(P, 1.2, 3))), belly, top))
def eye(b, at, r, look=1, iris='#2a2440', n=9):   # white, dark iris, a spark of light
    x, y, z = at; b.ball(at, r, '#fffaf4', seg=n, surf='flat', gloss=0.8); d = np.array([look * 0.55, 0.12, 0.83]) if look else np.array([0, 0.1, 1.0]); d /= np.linalg.norm(d)
    b.ball(tuple(np.array(at) + d * r * 0.52), r * 0.66, iris, seg=n - 1, surf='flat', gloss=0.95); b.ball(tuple(np.array(at) + d * r * 0.98 + np.array([0, r * 0.32, 0])), r * 0.2, '#ffffff', seg=4, surf='flat', glow=0.8)

@model('whale', 1100, ao=0.3, reach=2, ground=False)
def _(b):   # 31 m; her back carries a garden
    Z = np.array([15.2, 13.0, 9.0, 4.0, -1.0, -6.0, -10.5, -14.0, -16.0]); hw = np.array([1.2, 2.9, 3.9, 4.2, 3.7, 2.6, 1.5, 0.8, 0.45]); hh = np.array([0.8, 2.0, 3.1, 3.6, 3.2, 2.3, 1.45, 0.9, 0.5]); cy = np.array([-0.5, -0.35, 0, 0.1, 0.15, 0.35, 0.6, 0.8, 0.9])
    def body(P):
        z = P[:, 2]; w, h, c = (np.interp(z, Z[::-1], a[::-1]) for a in (hw, hh, cy)); e = np.maximum(np.abs(z + 0.4) - 15.8, 0); q = np.hypot(P[:, 0] / w, (P[:, 1] - c) / h); return np.hypot((q - 1) * np.minimum(w, h) * (q > 1) + np.minimum((q - 1) * np.minimum(w, h), 0) * 0, e) + np.minimum((q - 1) * np.minimum(w, h), 0) * (e <= 0)
    pleat = lambda P: 0.13 * np.sin(P[:, 0] * 5.2) * ss(-0.35, -1.3, P[:, 1]) * ss(-1, 3, P[:, 2]) * ss(15, 12.5, P[:, 2]) + 0.10 * nz(P, 0.35, 2)
    s = sc.S(body, (-5, -4.6, -16.8), (5, 4.6, 16)).disp(pleat, 0.3); jaw = lambda P: ss(0.24, 0.0, np.abs(P[:, 1] - (-0.45 + 0.028 * (P[:, 2] - 15) ** 2 * 0.3 - 0.6 * ss(9.5, 6.5, P[:, 2])))) * ss(6.0, 7.5, P[:, 2]) * ss(0.3, 0.9, np.abs(P[:, 0]))
    fluke = sc.union(*[sc.ball((q * 2.6, 0.95, -16.7), (3.2, 0.26, 1.25), ) for q in (-1, 1)], k=0.5); fl = sc.union(*[sc.cap((q * 0.2, 0.95, -15.6), (q * 3.1, 1.0, -16.9), 0.55, 0.25) for q in (-1, 1)], *[sc.cap((q * 3.1, 1.0, -16.9), (q * 5.2, 1.05, -18.4), 0.27, 0.10) for q in (-1, 1)], *[sc.cap((q * 0.5, 0.95, -16.4), (q * 3.6, 1.0, -17.6), 0.3, 0.14) for q in (-1, 1)], k=0.55); dorsal = sc.cap((0, 2.6, -6.6), (0, 3.6, -8.0), 0.45, 0.12)
    s = sc.union(s, fl, dorsal, k=0.6)
    def skin(P, N):
        up = ss(-0.45, 0.25, N[:, 1] + 0.18 * nz(P, 0.5, 5) + 0.16 * ss(-4, -12, P[:, 2])); C = ramp(up, '#fff0e2', '#8fa8d8', '#4a5cb0', '#3a4490'); f = ss(0.52, 0.60, nz(P, 0.85, 11)) * up; f2 = ss(0.55, 0.62, nz(P, 1.9, 12)) * up; C = C * (1 - 0.55 * f[:, None]) + rgb('#bcd4ff') * 0.55 * f[:, None]; C = C * (1 - 0.6 * f2[:, None]) + rgb('#e4ecff') * 0.6 * f2[:, None]
        j = jaw(P)[:, None]; C = C * (1 - 0.75 * j) + rgb('#2a2a5c') * 0.75 * j; ch = (np.exp(-((P[:, 2] - 7.6) ** 2 + (P[:, 1] + 1.2) ** 2 + (np.abs(P[:, 0]) - 3.6) ** 2) / 1.1) * 0.7)[:, None]; return C * (1 - ch) + rgb('#ff9ab0') * ch
    b.soft(s, 0.27, 4600, skin, 'hide', gloss=0.45); b.move(lambda V: ss(4, -18, V[:, 2]) ** 1.5)
    for q in (-1, 1):   # long fins; the shader beats them by |x|
        C = [(q * 3.5, -1.2, 5.2), (q * 5.6, -2.2, 3.8), (q * 7.8, -2.9, 1.4), (q * 9.4, -3.1, -1.4)]; f = sc.union(*[sc.cap(C[i], C[i + 1], r0, r1) for i, (r0, r1) in enumerate(((0.95, 0.85), (0.85, 0.62), (0.62, 0.22)))], k=0.4)
        F = sc.S(lambda P, f=f: f.f(np.stack([P[:, 0], (P[:, 1] + 1.2 + 0.34 * np.abs(np.abs(P[:, 0]) - 3.5)) * 2.3 - 1.2 - 0.34 * np.abs(np.abs(P[:, 0]) - 3.5), P[:, 2]], 1)) * 0.5, np.minimum(np.array(C).min(0) - 1.4, 1e9), np.array(C).max(0) + 1.4); b.soft(F, 0.17, 420, lambda P, N: ramp(cl(0.5 + N[:, 1] * 0.8), '#fff0e2', '#8fa8d8', '#4a5cb0'), 'hide', gloss=0.4)
        eye(b, (q * 3.62, 0.42, 7.9), 0.42, q, '#1c1a3a')
    for i in range(26): a = i * 2.4; r = 0.24 * np.sqrt(i); b.ball((np.cos(a) * r * 0.8, 1.55 + 0.01 * i - 0.02 * r * r, 13.1 - np.sin(a) * r), 0.13 + 0.05 * (i % 3), '#fff2e0', seg=6, surf='pores')   # barnacles on the nose
    from corals_deck import deck, REEF
    deck(b, sc.S(s.f, np.array([-2.7, 2.3, -5.5]), np.array([2.7, 4.6, 8.5])), 4, 24, 1.15, REEF, top=0.72, ymin=2.4)
@model('turtle', 170, ao=0.3, ground=False)
def _(b):   # 2.4 m
    s = sc.ball((0, 0.08, 0), (0.85, 0.42, 1.05)).cut(sc.box((0, -1.0, 0), (2, 0.95, 2), 0.1), 0.12)
    def shell(P, N): d1 = sc.cells(np.asarray(P * np.array([1, 0.4, 1]), np.float32), 2.0, 4); d1 = np.asarray(d1[0] if isinstance(d1, tuple) else d1); e = cl(d1 / max(d1.max(), 1e-6)); return ramp(e, '#ffd27a', '#e88a4a', '#a8503a') * (0.75 + 0.25 * cl(N[:, 1]))[:, None]
    b.soft(s, 0.07, 700, shell, 'stars', gloss=0.4); b.soft(sc.ball((0, -0.02, 0), (0.92, 0.12, 1.12)), 0.07, 220, '#f6e2a4', 'flat')
    g = lambda P, N: ramp(cl(0.5 + 0.5 * nz(P, 3.2, 3) + 0.2 * N[:, 1]), '#3f9f8a', '#7fd8a8', '#e8f0a0'); b.soft(sc.union(sc.ball((0, 0.16, 1.38), (0.25, 0.23, 0.30)), sc.cap((0, 0.05, 0.9), (0, 0.13, 1.25), 0.17, 0.15), k=0.08), 0.05, 260, g, 'scales')
    for q in (-1, 1):
        eye(b, (q * 0.19, 0.24, 1.5), 0.075, q)
        for a, c, r0, r1, n in (((q * 0.62, 0.0, 0.68), (q * 1.75, -0.05, 0.10), 0.26, 0.07, 170), ((q * 0.5, 0.0, -0.85), (q * 0.92, -0.05, -1.32), 0.18, 0.08, 90)): m = (np.array(a) + c) / 2 + np.array([0, 0, 0.28]); f = sc.union(sc.cap(a, tuple(m), r0, (r0 + r1) / 2 + 0.03), sc.cap(tuple(m), c, (r0 + r1) / 2 + 0.03, r1), k=0.1); b.soft(sc.S(lambda P, f=f: f.f(P * np.array([1, 3.2, 1])) * 0.4, f.lo * np.array([1, 1, 1]), f.hi), 0.055, n, g, 'scales')
@model('ray', 150, ao=0, ground=False)
def _(b):   # a manta, 5 m across
    def f(u, v): x = (u - 0.5) * 2; a = np.abs(x); lead = 1.0 - 0.95 * a ** 1.3 + 0.25 * a; trail = -1.1 + 0.62 * a ** 0.8 + 0.25 * np.sin(a * np.pi); return np.stack([x * 2.6, 0 * u, trail + (np.maximum(lead, trail + .02) - trail) * v], 1)
    for s in (1, -1):
        b.sheet(lambda u, v: f(u, v) + np.stack([0 * u, s * 0.30 * np.exp(-((u - .5) * 5.2) ** 2) * np.sin(np.pi * cl(v)) ** .6 + s * .012, 0 * u], 1), 18, 6, (lambda u, v: ramp(cl(1.2 * np.abs(u - .5) * 2 - .1 + .12 * np.sin(v * 9)), '#2f3a8c', '#4a5cc0', '#8fb0f0')) if s > 0 else (lambda u, v: ramp(cl(np.abs(u - .5) * 2), '#fff6f0', '#ffe0ec', '#a8c0f0')), 'hide', toward=(0, s, 0), gloss=.4)
    for q in (-1, 1): b.tube([(q * .34, 0, .92), (q * .40, -.04, 1.25), (q * .30, -.10, 1.5)], [.13, .10, .04], '#4a5cc0', seg=6, surf='flat'); eye(b, (q * .52, .05, .92), .09, q); b.ball((q * .75, .24, .1), .15, '#e4ecff', seg=6, surf='flat')
    b.tube([(0, .02, -1.0), (0, .05, -1.9), (0, .02, -2.9)], [.07, .04, .015], '#3a4490', seg=5, surf='flat')
@model('pony', 150, ao=0.3, ground=False)
def _(b):   # a sea horse, 1.9 m, hangs in the water; pale, tinted per copy
    P = sc.spline(np.array([[0, 1.72, .10], [0, 1.62, -.10], [0, 1.38, -.12], [0, 1.12, .02], [0, .84, .04], [0, .58, -.04], [0, .36, -.12], [0, .20, -.05], [0, .16, .10], [0, .28, .16], [0, .34, .06]]), 30); r = np.interp(np.linspace(0, 1, 30), [0, .12, .24, .36, .5, .7, 1], [.125, .12, .18, .25, .18, .10, .035]); t = np.linspace(0, 1, 30)
    d = lambda Q: (lambda q: (lambda w: (w * t).sum(1) / w.sum(1))(np.exp(-(q - q.min(1, keepdims=True)) * 50)))(np.linalg.norm(Q[:, None] - P[None], axis=2))
    s = sc.union(*[sc.cap(P[i], P[i + 1], r[i], r[i + 1]) for i in range(29)], k=.03).disp(lambda Q: .016 * np.sin(d(Q) * 70) * ss(.1, .2, d(Q)), .03); h = sc.union(sc.ball((0, 1.76, .12), (.135, .15, .18)), sc.cap((0, 1.73, .24), (0, 1.66, .52), .07, .05), sc.ball((0, 1.655, .54), (.07, .065, .06)), *[sc.cap((0, 1.86, .08 - .03 * i), (0, 2.04 - .04 * i, .08 - .10 * i), .035, .014) for i in range(3)], k=.045)
    b.soft(sc.union(s, h, k=.03), .035, 900, lambda Q, N: ramp(cl(.5 + .5 * np.sin(d(Q) * 70 + 1.2) * .6 + .3 * N[:, 2]), '#c8b8b8', '#ffffff'), 'flat', gloss=.35)
    for q in (-1, 1): eye(b, (q * .105, 1.79, .20), .055, q)
    with b.at((0, 1.28, -.24), ry=np.pi, rx=.15): scallop(b, .5, .42, '#fff0a8', 'flat', ribs=5, seg=2, thick=.02)
@model('jelly', 190, ao=0, ground=False)
def _(b):   # bell 2.2 m wide, glows; tinted per copy; move: how far a thing hangs down
    bell = lambda u, v, k=1.0: np.stack([np.sin(u * TAU) * np.sin(v * 1.75) * 1.12 * k, np.cos(v * 1.75) * .95 * k + .05, np.cos(u * TAU) * np.sin(v * 1.75) * 1.12 * k], 1)
    b.sheet(lambda u, v: bell(u, v), 24, 8, lambda u, v: ramp(cl(v * .9 + .10 * (np.cos(u * TAU * 8) > .3)), '#ffffff', '#d8d0ff', '#fff4ff'), 'flat', toward=(0, 1, 0), gloss=.8, glow=.42); b.sheet(lambda u, v: bell(u, v, .93), 16, 5, '#b8a8f0', 'flat', toward=(0, -1, 0), glow=.55); b.ball((0, .32, 0), .42, '#fff0d8', seg=10, surf='flat', glow=.85)
    for i in range(16): a = i * TAU / 16; b.ball((np.sin(a) * 1.10, -.14, np.cos(a) * 1.10), .075, '#ffffff', seg=5, surf='flat', glow=.9)
    for i in range(5):   # frilly arms
        a = i * TAU / 5; b.sheet(lambda u, v, a=a: np.stack([np.cos(a) * .25 + (u - .5) * .34 * np.cos(a + 1.5 + v * 3) + .08 * np.sin(v * 20), .15 - v * 3.0, np.sin(a) * .25 + (u - .5) * .34 * np.sin(a + 1.5 + v * 3)], 1), 1, 9, lambda u, v: ramp(v, '#fff4ff', '#e8d0ff', '#ffffff'), 'flat', glow=.45)
    for i in range(12): a = i * TAU / 12 + .1; b.tube([(np.sin(a) * 1.02 * (1 - .12 * t), -.15 - t * (3.4 + (i % 3) * .7), np.cos(a) * 1.02 * (1 - .12 * t)) for t in np.linspace(0, 1, 7)], np.linspace(.022, .008, 7), '#f0e8ff', seg=3, surf='flat', glow=.6)
    b.move(lambda V: ss(.1, -4.2, V[:, 1]))
@model('octo', 330, ao=0.35, reach=.6)
def _(b):   # an octopus who moves house, a jar on its head like a hat, a purse under one arm; 2.6 m
    c = lambda P, N: ramp(cl(.45 + .35 * N[:, 1] + .45 * ss(.35, .5, nz(P, 2.6, 4)) + .15 * nz(P, 1.2, 5)), '#c8406a', '#ff7a5c', '#ffd0a0'); arms = []
    for i in range(8):
        a = i * TAU / 8 + .2; h = .55 if i % 2 else .3; T = sc.spline(np.array([[np.sin(a) * .3, .75, np.cos(a) * .3], [np.sin(a) * .85, .62, np.cos(a) * .85], [np.sin(a) * 1.25, .16, np.cos(a) * 1.25], [np.sin(a + .15) * 1.7, .10, np.cos(a + .15) * 1.7], [np.sin(a + .3) * 1.9, h * .8, np.cos(a + .3) * 1.9], [np.sin(a + .36) * 1.72, h + .1, np.cos(a + .36) * 1.72]]), 12); r = np.linspace(.23, .045, 12); arms += [sc.cap(T[j], T[j + 1], r[j], r[j + 1]) for j in range(11)]
    b.soft(sc.union(sc.ball((0, 1.05, 0), (.62, .55, .60)), sc.ball((0, 1.45, -.12), (.66, .60, .62)), *arms, k=.12), .07, 1900, c, 'pores', gloss=.5)
    for q in (-1, 1): b.ball((q * .34, 1.32, .48), .24, c, seg=10, surf='flat'); eye(b, (q * .36, 1.38, .60), .19, q * .4)
    b.tube([(-.16, .98, .60), (0, .92, .64), (.16, .98, .60)], .028, '#7a2040', seg=4, surf='flat'); b.lathe([(.5, 1.86), (.66, 2.0), (.70, 2.25), (.52, 2.62), (.26, 2.8), (.27, 2.95), (.4, 3.04), (.34, 3.05), (.2, 2.92)], lambda P, N: ramp(cl(.55 + .3 * N[:, 1]), '#2f8f9e', '#5fd0cc', '#e4fff4'), seg=16, surf='flat', cap=False, gloss=.5); b.lathe([(.70, 2.18), (.715, 2.26), (.665, 2.36)], '#ffd060', seg=16, surf='flat', cap=False, gloss=.5)
    b.move(lambda V: ss(1.2, 1.9, np.hypot(V[:, 0], V[:, 2])) * .5 + ss(1.8, 3.0, V[:, 1]) * .25)

# ---- hermit crabs: 1 m, each with a house it found
def crab(b, c='#ff7a5a'):
    col = lambda P, N: ramp(cl(.5 + .3 * N[:, 1] + .2 * nz(P, 5, 3)), mixc(c, '#6a2040', .35), c, mixc(c, '#ffffff', .45))
    b.soft(sc.union(sc.ball((0, .30, .30), (.20, .15, .20)), sc.ball((0, .27, .10), (.24, .18, .22)), k=.06), .045, 170, col, 'pores', gloss=.4)
    for q in (-1, 1):
        for j in range(3): z = .30 - j * .16; b.tube([(q * .14, .26, z), (q * (.40 + .04 * j), .38, z + .10 - j * .10), (q * (.56 + .04 * j), .0, z + .14 - j * .16)], [.055, .05, .02], col, seg=4, surf='pores')
        b.tube([(q * .08, .38, .42), (q * .10, .62, .46)], .024, col, seg=4, surf='pores'); eye(b, (q * .10, .68, .46), .085, 0, n=8)
        n0 = len(b.V); b.tube([(q * .16, .30, .40), (q * .40, .34, .52), (q * .44, .60, .56)], [.06, .06, .05], col, seg=6, surf='pores')
        for a, s in ((-.30, 1.0), (.42, .72)):   # pincer
            with b.at((q * .44, .60, .56), rz=-q * a): b.lathe([(.045, 0), (.12 * s, .12), (.10 * s, .24), (.03, .36), (0, .38)], col, seg=7, surf='pores', cap=False, gloss=.4)
        for k in range(n0, len(b.V)): b.S[k][:, 2] = cl((b.V[k][:, 1] - .28) / .6)
def house(name, c):
    def deco(fn):
        @model('crab_' + name, 260, ao=.35, reach=.5)
        def _(b):
            crab(b, c); n0 = len(b.V)
            with b.at((0, .20, -.22), rx=-.28): fn(b)
            for k in range(n0, len(b.V)): b.S[k][:, 2] = 0
        return fn
    return deco
stripe = lambda a, c, y0, y1: (lambda P, N: np.where(((P[:, 1] > y0) & (P[:, 1] < y1))[:, None], rgb(c), rgb(a)) * (.82 + .18 * cl(N[:, 1] + .5))[:, None])
@house('teapot', '#ff6a5a')
def _(b): b.lathe([(.16, 0), (.30, .06), (.40, .26), (.36, .46), (.22, .56), (.19, .58)], stripe('#fff4e8', '#4fb0e0', .22, .34), seg=16, surf='flat', cap=False, gloss=.8); b.lathe([(.21, .57), (.16, .64), (.05, .68), (.065, .75), (0, .79)], '#4fb0e0', seg=12, surf='flat', cap=False, gloss=.8); b.tube([(.36, .20, 0), (.52, .28, 0), (.58, .46, 0), (.68, .52, 0)], [.08, .06, .045, .05], '#fff4e8', seg=7, surf='flat', gloss=.8); b.tube([(-.34, .42, 0), (-.56, .46, 0), (-.60, .26, 0), (-.38, .14, 0)], .035, '#4fb0e0', seg=6, surf='flat', gloss=.8)
@house('cup', '#ff9a4a')
def _(b):
    with b.at((0, .66, 0), rx=np.pi): b.lathe([(.20, 0), (.22, .04), (.30, .3), (.40, .62), (.36, .62), (.0, .5)], stripe('#ffb4c8', '#ffffff', .40, .50), seg=16, surf='flat', cap=False, gloss=.8); b.tube([(.28, .16, 0), (.50, .18, 0), (.52, .42, 0), (.36, .48, 0)], .035, '#ffffff', seg=6, surf='flat', gloss=.8)
    b.lathe([(.20, .66), (0, .665)], '#ffb4c8', seg=14, surf='flat', cap=False)
@house('tin', '#e8506a')
def _(b):
    with b.at((0, .02, 0), rz=.12): b.lathe([(.30, 0), (.32, .03), (.30, .07), (.30, .62), (.32, .66), (.30, .69), (.27, .66)], stripe('#c8d4dc', '#ff5a4a', .13, .56), seg=16, surf='flat', cap=False, gloss=.7); b.lathe([(.27, .655), (0, .655)], '#dfe8ee', seg=14, surf='flat', cap=False, gloss=.7); b.ball((0, .34, .295), .11, '#fff0c0', seg=8, surf='flat'); b.at((.2, .70, -.18)).__enter__(); b.lathe([(.26, 0), (.27, .02), (0, .025)], '#dfe8ee', seg=12, surf='flat', cap=False, gloss=.7); b.M.pop()
@house('boot', '#5a8af0')
def _(b): c = lambda P, N: ramp(cl(.5 + .4 * N[:, 1] + .2 * nz(P, 4, 2)), '#c8902a', '#ffd23f', '#fff0a0'); b.soft(sc.union(sc.cap((0, .16, -.12), (0, .72, -.16), .20, .21), sc.cap((0, .13, -.10), (0, .13, .30), .17, .16), k=.10), .05, 260, c, 'flat', gloss=.7); b.box(0, -.06, .08, .38, .09, .74, '#e8604a', 'flat', bevel=.03); b.lathe([(.225, 0), (.24, .05), (.21, .10)], '#fff6e0', at=(0, .84, -.165), seg=12, surf='flat', cap=False); b.lathe([(.21, .02), (0, .02)], '#6a4a2a', at=(0, .90, -.165), seg=12, surf='flat', cap=False)
@house('clock', '#ff7ab0')
def _(b):
    with b.at((0, .42, 0), rx=np.pi / 2): b.lathe([(.34, -.14), (.36, -.12), (.36, .12), (.32, .15), (.30, .13)], '#4fd0b8', seg=18, surf='flat', cap=False, gloss=.7); b.lathe([(.30, .125), (0, .13)], '#fffaf0', seg=18, surf='flat', cap=False); b.lathe([(0, -.14), (.34, -.14)], '#3aa894', seg=18, surf='flat', cap=False)
    b.box(0, .42, .145, .035, .20, .02, '#3a2a5a', 'flat'); b.box(.07, .41, .145, .15, .035, .02, '#ff5a6a', 'flat')
    for q in (-1, 1): b.lathe([(.15, 0), (.13, .08), (0, .13)], '#ffd23f', at=(q * .20, .74, 0), seg=10, surf='flat', cap=False, gloss=.8); b.tube([(q * .2, .12, 0), (q * .28, -.02, 0)], .035, '#ffd23f', seg=5, surf='flat')
@house('shell', '#ffb43c')
def _(b):   # a proper whorled shell, for the old-fashioned
    t = np.linspace(0, 1, 34); a = t * TAU * 3.1; r = .30 * (1 - t) ** .9; P = np.stack([np.cos(a) * r, .24 + .72 * t, np.sin(a) * r], 1); b.tube(P, .26 * (1 - t) ** .85 + .012, lambda P, N: ramp(cl(.5 + .5 * np.sin(P[:, 1] * 46)), '#ff9ab0', '#fff0dc'), seg=8, surf='flat', gloss=.6)

# ---- fish, 0.5 m, pale where the tint should show
def fish(b, L, H, W, tail, fin, col, n=6, seg=6):
    t = np.linspace(0, 1, n); prof = np.sin(np.pi * t ** .8) ** .75; P, N, F = [], [], []
    b.sheet(lambda u, v: np.stack([np.sin(u * TAU) * W * np.sin(np.pi * np.clip(v, .004, .98) ** .78) ** .7, np.cos(u * TAU) * H * np.sin(np.pi * np.clip(v, .004, .97) ** .78) ** .75, L * (.5 - v)], 1), seg, n, col, 'flat', gloss=.6)
    V, f, o = b.V[-1], b.F[-1] - b.F[-1].min(), b.F[-1].min(); nn = np.cross(V[f[:, 1]] - V[f[:, 0]], V[f[:, 2]] - V[f[:, 0]]); c = V[f].mean(1) * np.array([1, 1, 0])
    if (nn * c).sum() < 0: b.F[-1] = b.F[-1][:, ::-1]
    if (b.N[-1] * V * np.array([1, 1, 0])).sum() < 0: b.N[-1] = -b.N[-1]
    for pts, cc in ((((0, 0, -.42 * L), (0, tail, -.5 * L - tail * .95), (0, tail * .25, -.5 * L - tail * .5), (0, -tail * .25, -.5 * L - tail * .5), (0, -tail, -.5 * L - tail * .95)), fin), (((0, H * .8, .16 * L), (0, H * .75, -.3 * L), (0, H * 1.7, -.34 * L), (0, H * 1.55, 0)), fin), (((0, -H * .75, .0), (0, -H * 1.5, -.28 * L), (0, -H * .7, -.3 * L)), fin)):
        for s in (1, -1): Q = np.array(pts); b.raw(Q + np.array([s * .003, 0, 0]), np.tile([s, 0, 0], (len(Q), 1)), [[0, i, i + 1] if s > 0 else [0, i + 1, i] for i in range(1, len(Q) - 1)], cc, 'flat')
    for q in (-1, 1):   # flat eyes: white, dark, seen from the side; a side fin
        for x, r, cc in ((.86, .085, '#ffffff'), (.92, .052, '#1a1830')): Q = np.array([(q * W * x, H * .22 + np.sin(a) * r * L, L * .31 + np.cos(a) * r * L) for a in np.arange(6) * TAU / 6]); b.raw(Q, np.tile([q, .1, .2], (6, 1)), [[0, i, i + 1] if q < 0 else [0, i + 1, i] for i in range(1, 5)], cc, 'flat', gloss=.9)
        b.raw([(q * W * .8, -.02, L * .12), (q * (W + L * .16), -.06, -.04 * L), (q * W * .8, -.06, .02)], [(q, .2, 0)] * 3, [[0, 1, 2], [0, 2, 1]], fin, 'flat')
model('fishA', 0, ao=0, ground=False)(lambda b: fish(b, .46, .21, .065, .13, '#ffd23f', lambda u, v: ramp(cl(.4 + .6 * np.cos(u * TAU)), '#e8f4ff', '#ffffff', '#c8d8f0')))
model('fishB', 0, ao=0, ground=False)(lambda b: fish(b, .56, .085, .05, .10, '#ffffff', lambda u, v: ramp(cl(.5 + .5 * np.cos(u * TAU)), '#ffffff', '#ffe8d0', '#a8b0c8')))
model('fishC', 0, ao=0, ground=False)(lambda b: fish(b, .50, .17, .075, .13, '#ffffff', lambda u, v: np.where((np.sin(v * 17 + .6) > .55)[:, None], rgb('#3a2a5a'), ramp(cl(.5 + .5 * np.cos(u * TAU)), '#fff0e0', '#ffffff', '#f0e0f0')), n=10))
@model('eel', 0, ao=0, ground=False)
def _(b):   # a garden eel, 1.5 m, looks along +z
    P = [(0, y, .10 * np.sin(y * 2.2)) for y in np.linspace(-.2, 1.25, 8)] + [(0, 1.42, .26), (0, 1.43, .42)]; b.tube(P, [.05] * 8 + [.062, .035], lambda P, N: np.where((np.sin(P[:, 1] * 30) > .4)[:, None], rgb('#ff9a3c'), rgb('#fff4e4')), seg=6, surf='flat', gloss=.5)
    for q in (-1, 1): eye(b, (q * .045, 1.46, .32), .03, q)
    b.move(lambda V: cl(V[:, 1] / 1.4))
done()
