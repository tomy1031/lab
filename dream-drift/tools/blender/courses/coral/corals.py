#!/usr/bin/env python3
# corals.py — the plants and animals the reef is made of, one node each (+ _far). Pale colours: the game tints every copy.
#   . blend/bin/activate && python tools/blender/courses/coral/corals.py raw.glb && node tools/blender/courses/battambang/pack.mjs raw.glb assets/courses/coral/reef.glb
from ocean import *
from corals_deck import tree, caps, tipness, deck, REEF
only = sys.argv[2].split(',') if len(sys.argv) > 2 else None
M, FAR = {}, {}
rng = np.random.default_rng(5)
def model(name, far_tris=0, ao=0.9, reach=1.2, **k):
    def d(fn):
        if only and name not in only: return fn
        b = Sea(0); fn(b); b.finish(ao=ao, reach=reach, rays=24, **k); M[name] = b
        if far_tris: FAR[name] = far_tris
        return fn
    return d


@model('staghorn', 240)
def _(b):
    seg, tips, grow = tree(3, 3, 0.52, 0.85, 0.105)
    for i in range(5): a = i * TAU / 5; d = np.array([np.cos(a) * 0.62, 1, np.sin(a) * 0.62]); grow(np.array([np.cos(a) * 0.12, -0.05, np.sin(a) * 0.12]), d / np.linalg.norm(d), 0.5, 0.11, 2)
    b.soft(caps(seg), 0.03, 2100, lambda P, N: ramp(cl(P[:, 1] / 1.5) * 0.45 + tipness(P, tips, 0.13) * 0.75, '#8f7f86', '#d9ccd0', '#ffffff'), 'polyps')

@model('fingers', 150)
def _(b):
    g = np.random.default_rng(8); seg = []
    for i in range(15):
        a = i * 2.4; r = 0.16 * np.sqrt(i); h = (1.25 - r * 0.9) * g.uniform(0.75, 1.1); p = np.array([np.cos(a) * r, 0, np.sin(a) * r]); q = p * 1.5 + np.array([0, h, 0]); seg += [(p, q, 0.13, 0.115 * g.uniform(0.9, 1.25))]
    tips = [s[1] for s in seg]; b.soft(caps(seg, 0.07), 0.035, 1100, lambda P, N: ramp(cl(P[:, 1] / 1.2) * 0.6 + tipness(P, tips, 0.17) * 0.5, '#8d8290', '#e2d8dc', '#ffffff'), 'polyps')

@model('table', 260)
def _(b):
    def plate(y0, R, ph, cx=0, cz=0):
        def f(P):
            x, z = P[:, 0] - cx, P[:, 2] - cz; r = np.hypot(x, z); a = np.arctan2(z, x); e = R * (1 + 0.10 * np.sin(a * 3 + ph) + 0.06 * np.sin(a * 7 + ph * 2) + 0.03 * np.sin(a * 17)); y = y0 + 0.13 * (r / R) ** 2 * R + 0.03 * np.sin(a * 5 + ph)
            t = 0.045 + 0.05 * cl(1 - r / e); d = np.maximum(np.abs(P[:, 1] - y) - t, (r - e) * 0.9); return d * 0.8
        return sc.S(sc.near(f, sc.v3(cx - R * 1.25, y0 - 0.12, cz - R * 1.25), sc.v3(cx + R * 1.25, y0 + 0.5, cz + R * 1.25)), (cx - R * 1.22, y0 - 0.1, cz - R * 1.22), (cx + R * 1.22, y0 + 0.42, cz + R * 1.22))
    T = [(0.92, 1.45, 0.4, 0, 0), (0.5, 0.85, 2.0, 0.75, 0.5), (1.32, 0.72, 4.0, -0.35, 0.2)]
    s = sc.union(*[plate(*t) for t in T], sc.cap((0, -0.1, 0), (0, 0.9, 0), 0.3, 0.2), sc.cap((0.4, 0, 0.3), (0.75, 0.5, 0.5), 0.16, 0.13), sc.cap((-0.15, 0.95, 0.1), (-0.35, 1.32, 0.2), 0.15, 0.12), k=0.09)
    nub = lambda P: 0.045 * cl(1 - sc.cells(P * np.array([1, 0.15, 1], np.float32), 7.0, 3)[0] * 2.2) * ss(0.55, 0.85, 1.0) if False else 0 * P[:, 0]
    def col(P, N):
        r = np.min([np.hypot(P[:, 0] - t[3], P[:, 2] - t[4]) / t[1] + 9 * (np.abs(P[:, 1] - t[0] - 0.1) > 0.28) for t in T], axis=0); return ramp(ss(0.55, 1.05, r) * 0.7 * (r < 3) + 0.25 * cl(N[:, 1]), '#8d8088', '#e4d6d8', '#ffffff')
    b.soft(s, 0.036, 1900, col, 'polyps')

@model('brain', 90)
def _(b):
    s = sc.union(sc.ball((0, 0.28, 0), (0.95, 0.68, 0.88)), sc.ball((0.62, 0.12, 0.42), (0.5, 0.4, 0.5)), k=0.12).disp(lambda P: 0.05 * nz(P, 1.6, 1), 0.06)
    b.soft(s, 0.06, 620, lambda P, N: ramp(0.35 + 0.6 * cl(P[:, 1]), '#a79fa2', '#ffffff'), 'brain', keep=lambda P: P[:, 1] > -0.12)

@model('boulder', 90)
def _(b):
    g = np.random.default_rng(4); s = sc.union(*[sc.ball((np.cos(i * 2.4) * 0.27 * np.sqrt(i), 0.2 + 0.32 * np.exp(-i * 0.35), np.sin(i * 2.4) * 0.27 * np.sqrt(i)), g.uniform(0.3, 0.5)) for i in range(8)], k=0.08)
    b.soft(s, 0.05, 800, lambda P, N: ramp(0.3 + 0.6 * cl(P[:, 1]), '#a49aa0', '#ffffff'), 'stars', keep=lambda P: P[:, 1] > -0.1)

@model('fan', 170, ao=0.35)
def _(b):   # a sea fan: veins that split again and again in one plane, a fine net between them
    g = np.random.default_rng(21); pts = [np.array([0, 0.0])]; par = [-1]; goal = []
    while len(goal) < 760:
        p = np.array([g.uniform(-1.35, 1.35), g.uniform(0.25, 2.1)])
        if ((p[0] / 1.3) ** 2 + ((p[1] - 1.05) / 1.0) ** 2) < 1: goal.append(p)
    goal = np.array(goal)
    for it in range(60):
        A = np.array(pts); D = np.linalg.norm(goal[:, None] - A[None], axis=2); n = D.argmin(1); m = D.min(1); keep = m > 0.085; goal2 = goal
        for i in np.unique(n[keep]):
            v = goal2[(n == i) & keep] - A[i]; v = (v / np.linalg.norm(v, axis=1, keepdims=True)).sum(0) + np.array([0, 0.25]); v /= max(np.linalg.norm(v), 1e-6); pts.append(A[i] + v * 0.085); par.append(i)
        goal = goal[keep]
        if not len(goal) or len(pts) > 1100: break
    P = np.array(pts); n = len(P); w = np.ones(n)
    for i in range(n - 1, 0, -1): w[par[i]] += w[i]
    r = 0.014 + 0.0050 * np.sqrt(w); dep = lambda x, y: 0.22 * (x / 1.3) ** 2 + 0.05 * np.sin(x * 4 + y * 2)
    q = lambda p: np.array([p[0], p[1] - 0.05, dep(p[0], p[1])])
    kids = [[] for _ in range(n)]
    for i in range(1, n): kids[par[i]].append(i)
    def line(i0, j):   # one vein from a fork to its end
        L = [i0, j]
        while kids[L[-1]]: k = max(kids[L[-1]], key=lambda c: w[c]); [line(L[-1], c) for c in kids[L[-1]] if c != k]; L.append(k)
        k = [L[0]] + L[1:-1:2] + [L[-1]] if len(L) > 3 else L; T = [q(P[i]) for i in k]
        if len(T) > 1: b.tube(T, [r[i] for i in k[1:2]] + [r[i] for i in k[1:]], lambda V, N: ramp(cl(V[:, 1] / 2) * 0.8 + 0.1, '#a07f88', '#ffffff'), seg=3, surf='flat')
    line(0, kids[0][0])
    for c in kids[0][1:]: line(0, c)

@model('tubes', 160)
def _(b):
    g = np.random.default_rng(12)
    for i in range(9):
        a = i * 2.4; R = 0.17 * np.sqrt(i); h = (1.5 - R * 1.2) * g.uniform(0.6, 1.1); r = g.uniform(0.12, 0.17); w = TAU / 10
        with b.at((np.cos(a) * R, -0.08, np.sin(a) * R), rx=np.sin(a) * 0.32 * R / 0.5, rz=-np.cos(a) * 0.32 * R / 0.5):
            pr = [(r * 0.75, 0), (r * 0.95, h * 0.3), (r * 0.9, h * 0.7), (r * 1.18, h * 0.96), (r * 1.2, h), (r * 0.98, h * 1.01), (r * 0.72, h * 0.86), (r * 0.6, h * 0.55)]
            b.lathe(pr, lambda V, N, h=h, r=r: np.where((np.hypot(V[:, 0], V[:, 2]) < r * 0.99)[:, None] & (V[:, 1] > h * 0.5)[:, None] & (N[:, 1] < 0.9)[:, None], ramp(cl((V[:, 1] / h - 0.5) * 2), '#54404a', '#c9b0ba'), ramp(V[:, 1] / h, '#b7a4ac', '#e6dade', '#ffffff')), seg=11, surf='pores', cap=False)

@model('barrel', 130)
def _(b):
    n = 15; prof = np.array([(0.42, -0.1), (0.62, 0.25), (0.78, 0.7), (0.76, 1.15), (0.62, 1.42), (0.52, 1.44), (0.46, 1.25), (0.38, 0.8), (0.1, 0.62)])
    def f(u, v): i = cl(v) * (len(prof) - 1); r = np.interp(i, np.arange(len(prof)), prof[:, 0]); y = np.interp(i, np.arange(len(prof)), prof[:, 1]); a = -u * TAU; k = 1 + 0.085 * np.cos(a * n) * (v < 0.6); return np.stack([np.cos(a) * r * k, y + 0.03 * np.sin(a * 3), np.sin(a) * r * k], 1)
    b.sheet(f, n * 4, 10, lambda u, v: ramp(v * 1.0, '#8f7c84', '#d8c8cc', '#ffffff', '#7a6670', '#4a3a44') * (0.86 + 0.14 * np.cos(u * TAU * n))[:, None], 'pores')

@model('lettuce', 200, reach=0.7)
def _(b):   # thin plates that stand up like the leaves of a cabbage
    g = np.random.default_rng(3)
    for i in range(9):
        a = i * 2.4; R = 0.13 * np.sqrt(i + 0.3); wd = g.uniform(1.6, 2.5); h = (0.95 - 0.35 * R) * g.uniform(0.8, 1.15); ph = g.random() * 6
        f = lambda u, v, a=a, R=R, wd=wd, h=h, ph=ph: (lambda t, rr: np.stack([np.cos(t) * rr, -0.06 + h * v * (0.86 + 0.14 * np.sin(u * 9 + ph)) - 0.1 * v * v, np.sin(t) * rr], 1))(a + (u - 0.5) * wd * (0.5 + 0.5 * v), R + (0.10 + 0.55 * R + 0.25) * v ** 1.6 + 0.06 * v * np.sin(u * 14 + ph))
        b.sheet(f, 9, 4, lambda u, v: ramp(v ** 1.5, '#8d8088', '#d8ccd0', '#ffffff'), 'ribs', both=True)

@model('anemone', 150, ao=0.7, reach=0.5)
def _(b):
    g = np.random.default_rng(6); b.lathe([(0.34, -0.08), (0.36, 0.16), (0.44, 0.32), (0.40, 0.38), (0.12, 0.30)], lambda V, N: ramp(cl(V[:, 1] / 0.36), '#a88c94', '#ffffff'), seg=14, surf='flat', cap=False)
    for i in range(54):
        a = i * 2.39996; R = 0.40 * np.sqrt((i + 0.5) / 54); l = g.uniform(0.40, 0.62); o = np.array([np.cos(a), 0, np.sin(a)]); p = o * R + np.array([0, 0.31, 0]); lean = 0.25 + 1.1 * R / 0.4
        T = [p, p + np.array([0, l * 0.5, 0]) + o * l * 0.28 * lean, p + np.array([0, l * 0.82, 0]) + o * l * 0.62 * lean + g.normal(0, 0.03, 3)]
        b.tube(T, [0.036, 0.034, 0.044], lambda V, N, y=T[2][1]: ramp(ss(0.3, y + 0.03, V[:, 1]), '#b89aa4', '#efe2e6', '#ffffff'), seg=5, surf='flat')
    b.move(lambda V: ss(0.32, 0.9, V[:, 1]))

@model('softcoral', 170)
def _(b):   # a tree of soft lobes, translucent looking
    seg, tips, grow = tree(11, 3, 0.4, 0.8, 0.13, up=0.5, shrink=0.72); grow(np.array([0, -0.05, 0.]), np.array([0, 1., 0]), 0.45, 0.15, 3); s = caps(seg, 0.05)
    for t in tips: s = s.u(sc.ball(t, 0.13), 0.04)
    b.soft(s, 0.035, 1500, lambda P, N: ramp(tipness(P, tips, 0.17), '#d8c6cc', '#ffffff'), 'stars'); b.move(lambda V: cl(V[:, 1] / 1.6) * 0.5)

@model('starfish', 0, reach=0.3)
def _(b):
    def f(P):
        a = np.arctan2(P[:, 0], P[:, 2]); a = np.abs((a + np.pi / 5) % (TAU / 5) - np.pi / 5); r = np.hypot(P[:, 0], P[:, 2]); x, y = np.cos(a) * r, np.sin(a) * r; t = np.clip(x / 0.42, 0, 1); d = np.hypot(np.maximum(x - 0.42, 0), y) - (0.105 * (1 - t) ** 0.8 + 0.032); q = np.hypot(np.maximum(d + 0.05, 0), P[:, 1] * 1.1 + 0.0) - 0.05; return q * 0.75
    b.soft(sc.S(f, (-0.5, -0.06, -0.5), (0.5, 0.09, 0.5)), 0.018, 420, lambda P, N: ramp(cl(P[:, 1] * 14) * 0.6 + 0.4 * (np.abs(np.sin(np.hypot(P[:, 0], P[:, 2]) * 34)) > 0.6), '#c9b0b0', '#ffffff'), 'stars', keep=lambda P: P[:, 1] > -0.02)

@model('clam', 260, ao=0)
def _(b):   # a giant clam, shut; its upper shell (move = 1) turns about the hinge at y = 0.42, z = -0.55
    def shell(u, v, up, k=0.0):   # u along the lips, v from the hinge to the lips
        a = (u - 0.5) * 2.75; r = 1.28 * v * (1 - 0.13 * (a / 1.37) ** 2); fold = np.cos(u * TAU * 4.5) * 0.13 * v ** 2.2; h = np.sin(np.pi * cl(v) ** 0.72) ** 0.8 * 0.46 * np.cos(a * 0.62)
        return np.stack([np.sin(a) * r * 1.12, 0.42 + (1 if up else -1) * np.maximum(h - k, 0.0) + fold, -0.55 + np.cos(a) * r], 1)
    for up in (0, 1):
        o = np.array([0, 1.0 if up else -1.0, 0]); mv = float(up)
        b.sheet(lambda u, v: shell(u, v, up), 27, 8, lambda u, v: ramp(cl(0.15 + v * 0.85) * (0.82 + 0.18 * np.sin(v * 44)), '#8f7f7a', '#dccbb8', '#fff6ea'), 'ribs', toward=o, metal=mv)
        b.sheet(lambda u, v: shell(u, v * 0.995, up, 0.05), 27, 7, lambda u, v: ramp(v, '#c39ab0', '#ffe6ee', '#fff8f4'), 'flat', toward=-o, gloss=0.6, metal=mv)
        def lip(u, v): p = shell(u, 0.60 + 0.36 * v, up, 0.05); p[:, 1] -= (1 if up else -1) * (0.05 + 0.10 * np.sin(v * np.pi) + 0.03 * np.sin(u * 70) * v); return p
        b.sheet(lip, 40, 3, lambda u, v: ramp(v * 0.65 + 0.35 * (np.sin(u * 95) > 0.35), '#3340b8', '#2f8fe8', '#62f2e2'), 'flat', toward=-o, gloss=0.5, glow=0.12, metal=mv)
    b.ball((0, 0.24, 0.12), 0.19, '#fff6fb', seg=14, surf='flat', gloss=0.95)

@model('kelp', 0, ao=0.25, reach=0.5, ground=False)
def kelp(b, n=62, seg=5, sides=4):   # one plant, 12 m high; the shader bends it like a rope in the current
    g = np.random.default_rng(17); H = 12.0; path = lambda y: np.array([0.22 * np.sin(y * 0.7), y, 0.22 * np.cos(y * 0.55) - 0.22]); ys = np.linspace(0, H, 15); b.tube([path(y) for y in ys], np.linspace(0.085, 0.035, 15), '#8f8a4a', seg=sides, surf='flat')
    for j in range(5): a = j * TAU / 5; b.tube([(0, 0.35, 0), (np.cos(a) * 0.2, 0.12, np.sin(a) * 0.2), (np.cos(a) * 0.42, -0.1, np.sin(a) * 0.42)], [0.05, 0.05, 0.03], '#8a7a4a', seg=sides, surf='flat')
    for i in range(n):
        t = (i + 0.7) / n; y = 0.7 + (H - 0.7) * t; a = i * 2.39996 + g.normal(0, 0.2); L = (2.4 - 0.8 * t) * g.uniform(0.8, 1.15) * (1 if seg > 3 else 1.15); w = 0.235 * g.uniform(0.85, 1.2) * (1 if seg > 3 else 1.7); c, s = np.cos(a), np.sin(a); o = path(y); tw = g.uniform(-0.8, 0.8)
        def f(u, v, o=o, c=c, s=s, L=L, w=w, tw=tw):
            wd = w * np.sin(np.clip(v * 0.93 + 0.07, 0, 1) ** 0.7 * np.pi) ** 0.8 * 0.95 + 0.012; q = (u - 0.5) * 2 * wd; r = 0.14 + L * (v - 0.22 * v * v); y = 0.36 * L * np.sin(v * 2.1) - 0.40 * L * v * v + 0.05 * np.sin(v * 17 + tw * 9); r2 = q * np.cos(tw * v); yy = q * np.sin(tw * v)
            return np.stack([o[0] + c * r - s * r2, o[1] + y + yy, o[2] + s * r + c * r2], 1)
        b.sheet(f, 2 if seg > 3 else 1, seg, lambda u, v: ramp(v, '#5f7a38', '#a8a84a', '#f2d878'), 'ribs')
        if seg > 3: b.ball(tuple(o + np.array([c * 0.12, 0.02, s * 0.12])), 0.085, '#e0d870', seg=4, surf='flat', gloss=0.6)
    b.move(lambda V: V[:, 1] / 12.5)
model('kelp_far', 0, ao=0.25, reach=0.5, ground=False)(lambda b: kelp(b, 34, 3, 3))

# ---- stone: the reef rock under everything --------------------------------------------------------------------------------
def ROCK(P, N):   # old reef rock: pale where light falls, with crusts of pink, orange and violet growing over it
    up = cl(N[:, 1] * 0.8 + 0.2); C = ramp(cl(0.16 + 0.44 * up + 0.32 * (0.5 + 0.5 * nz(P, 0.9, 5))), '#a08aae', '#ccaabc', '#f0c4c4', '#ffeedd')
    for c, f, sd, a, k in (('#ff6f94', 0.42, 41, 0.02, 0.85), ('#ffa552', 0.36, 47, 0.18, 0.8), ('#8f62d0', 0.40, 53, 0.24, 0.65)): m = (ss(a, a + 0.12, nz(P, f, sd) + 0.12 * nz(P, 2.2, sd + 1)) * k)[:, None]; C = C * (1 - m) + ramp(cl(0.45 + 0.4 * nz(P, 1.6, sd + 2) + 0.25 * up), mixc(c, '#40284a', 0.3), c, mixc(c, '#ffffff', 0.4)) * m
    return C
def lump(sd, R, sq=0.75, amp=0.24, f=1.1):
    g = np.random.default_rng(sd); s = sc.union(*[sc.ball(g.normal(0, 0.34, 3) * R * np.array([1, 0.4, 1]) + np.array([0, R * sq * 0.35, 0]), R * g.uniform(0.45, 0.8) * np.array([1, sq, 1])) for _ in range(6)], k=0.25 * R)
    return s.disp(lambda P: amp * R * (nz(P, f / R, sd) * 0.8 - 0.5 * np.abs(nz(P, 1.5 * f / R, sd + 4)) + 0.3 * nz(P, 2.3 * f / R, sd + 1) + 0.16 * nz(P, 5 * f / R, sd + 2)), amp * R * 0.7)
for i, R in enumerate((1.0, 1.0)):
    @model(f'rock{i + 1}', 110, reach=1.5)
    def _(b, i=i, R=R): b.soft(lump(30 + i * 7, R, [0.8, 0.55][i]), 0.055, 620, ROCK, 'crust', keep=lambda P: P[:, 1] > -0.3)


@model('bommieA', 800, reach=1.3, ao=0.42)
def _(b):   # a tower of old coral with ledges, 13 m
    def f(P): y = P[:, 1]; c = np.stack([0.9 * np.sin(y * 0.33 + 1), 0.7 * np.cos(y * 0.41)], 1) * ss(0, 6, y)[:, None]; r = 4.7 - 0.26 * y + 0.45 * np.sin(y * 1.3 + 0.8 * np.sin(np.arctan2(P[:, 2], P[:, 0]) * 2)) * ss(1, 4, y) + 1.4 * np.exp(-y * 0.8); return np.maximum(np.hypot(P[:, 0] - c[:, 0], P[:, 2] - c[:, 1]) - r, y - 12.2) * 0.62
    s = sc.S(f, (-7.5, -1, -7.5), (7.5, 12.6, 7.5)).disp(lambda P: 1.7 * nz(P, 0.22, 3) + 0.7 * nz(P, 0.55, 4) - 0.35 * np.abs(nz(P, 0.9, 8)) + 0.16 * nz(P, 1.9, 6), 2.2)
    b.soft(s, 0.22, 1800, ROCK, 'crust', keep=lambda P: P[:, 1] > -0.8); deck(b, s, 2, 16, 2.3, REEF); deck(b, s, 3, 20, 1.35, REEF)
@model('bommieB', 700, reach=1.3, ao=0.42)
def _(b):   # a broad head, 6 m high, 11 m wide
    s = sc.union(sc.ball((0, 1.8, 0), (4.4, 3.2, 3.6)), sc.ball((3.0, 0.8, 1.2), (3.0, 2.2, 2.6)), sc.ball((-2.6, 2.9, -0.4), (2.6, 2.4, 2.4)), k=1.2).disp(lambda P: 1.5 * nz(P, 0.24, 13) + 0.7 * nz(P, 0.6, 14) - 0.35 * np.abs(nz(P, 1.0, 18)) + 0.15 * nz(P, 2.0, 16), 2.0)
    b.soft(s, 0.2, 1600, ROCK, 'crust', keep=lambda P: P[:, 1] > -0.8); deck(b, s, 7, 13, 2.2, REEF[::-1]); deck(b, s, 8, 18, 1.3, REEF)
@model('arch', 900, reach=1.5, ao=0.42, ground=False)
def _(b):   # a natural bridge to drive under: 40 m between its feet (z = the way through)
    t = np.linspace(0, np.pi, 13); C = np.stack([-np.cos(t) * 21.5, np.sin(t) ** 0.8 * 15.5 - 1.5, np.sin(t * 2) * 2.0], 1); r = 2.4 + 2.9 * np.abs(np.cos(t)) ** 1.6 + 0.35 * np.sin(t * 5)
    CS = sc.spline(C, 24); rs = sc.spline(r, 24)[:, 0]; s = sc.union(*[sc.cap(CS[i], CS[i + 1], rs[i], rs[i + 1]) for i in range(23)], k=0.8).disp(lambda P: 1.2 * nz(P, 0.2, 23) + 0.7 * nz(P, 0.5, 24) - 0.4 * np.abs(nz(P, 0.9, 28)) + 0.16 * nz(P, 1.8, 26), 2.0)
    b.soft(s, 0.3, 2000, ROCK, 'crust', keep=lambda P: P[:, 1] > -1.6); deck(b, s, 5, 22, 2.6, REEF, top=0.3); deck(b, s, 6, 24, 1.6, REEF, top=0.2)

save(sys.argv[1], M, FAR)
