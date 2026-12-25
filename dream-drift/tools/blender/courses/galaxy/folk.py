#!/usr/bin/env python3
# folk.py — who lives in the harbour of the stars: the lantern travellers (folk_a…d), the pips of the ring, the sleepy star whale; and what
# floats about: satellite, light buoy, star angler's float
from common import *


def folk(name, suit, trim, lamp, hat, extra):
    """a traveller 1.5 m tall: a puffy suit, and for a head a lantern whose flame has a face. Arms hang at |x| > .27 and are waved by the game"""
    body = sc.union(sc.lathe([(.001, .20), (.20, .20), (.285, .30), (.25, .385), (.30, .47), (.26, .555), (.27, .64), (.20, .74), (.16, .84), (.001, .85)]), sc.cap((-.11, .24, 0), (-.12, .08, .01), .105, .10), sc.cap((.11, .24, 0), (.12, .08, .01), .105, .10), sc.ball((-.12, .06, .05), (.12, .075, .16)), sc.ball((.12, .06, .05), (.12, .075, .16)), k=.02)
    def f(b):
        blob(b, body, .022, 620, lambda V, N: np.where(V[:, 1:2] < .135, rgb(trim), np.where(np.abs(V[:, 1:2] - .555) < .035, rgb(trim), rgb(suit))), surf='cloth', far=.12, gloss=.25)
        for s in (-1, 1): blob(b, sc.union(sc.cap((s * .245, .70, 0), (s * .40, .47, .05), .085, .078), sc.ball((s * .42, .41, .06), .082), k=.02), .022, 130, lambda V, N: np.where(V[:, 1:2] < .455, rgb(trim), rgb(suit)), surf='cloth', far=.18, gloss=.25)
        n = 16 if b.near else 7
        b.lathe([(.15, .82), (.24, .85), (.25, .90), (.20, .92)], GOLD, (0, 0, 0), n, cap=False, gloss=.75, metal=.5)
        b.lathe([(.17, .91), (.235, .99), (.262, 1.09), (.25, 1.20), (.19, 1.285)], lambda V, N: rgb(lamp) * np.clip(1.15 - ((V[:, 1:2] - 1.06) / .22) ** 2 * .75, .2, 1.1), (0, 0, 0), n + 4, cap=False, surf='smooth', gloss=.8, glow=.27)
        for i in range(6 if b.near else 0): a = i * np.pi / 3 + np.pi / 6 + (0.0); b.tube([(np.sin(a) * r, y, np.cos(a) * r) for r, y in ((.18, .91), (.25, .99), (.278, 1.09), (.265, 1.20), (.2, 1.29))], .011, GOLD, 4, metal=.5, gloss=.7)
        for s in (-1, 1): b.ball((s * .088, 1.09, .238), (.036, .056, .022) if b.near else (.045, .06, .02), '#1c1238', 8 if b.near else 4, gloss=.9); b.ball((s * .078, 1.112, .259), .011, '#ffffff', 5, glow=.6) if b.near else None
        if b.near: b.tube([(np.sin(t) * .035, 1.035 - np.cos(t) * .018, .249) for t in np.linspace(-1.2, 1.2, 6)], .008, '#5a1f38', 4)
        b.lathe([(.27, 1.275), (.285, 1.30), (.2, 1.36), (.085, 1.42), (.05, 1.47)], hat, (0, 0, 0), n, gloss=.6); b.tube([(np.cos(t) * .055, 1.51 + np.sin(t) * .055, 0) for t in np.linspace(0, 2 * np.pi, 13 if b.near else 6)], .014, GOLD, 5, metal=.5, gloss=.7)
        extra(b)
    f.__name__ = name; return two(f, 9, ao=.45, reach=.5)


def ex_a(b):   # scarf and a suitcase
    b.tube([(np.sin(t) * .20, .80 + .01 * np.cos(t), np.cos(t) * .19) for t in np.linspace(0, 2 * np.pi, 15 if b.near else 7)], .055, ICE, 7, surf='cloth'); b.box(.1, .52, .24, .11, .28, .05, ICE, 'cloth', bevel=.02)
    b.box(-.5, .02, .05, .16, .36, .44, '#b56a4a', bevel=.045, gloss=.5); b.box(-.5, .16, .05, .17, .05, .45, GOLD, bevel=.01, metal=.4)
def ex_b(b):   # backpack with a rolled mat, a badge
    b.box(0, .36, -.31, .40, .42, .22, '#ffb648', 'cloth', bevel=.08); b.tube([(-.24, .85, -.3), (.24, .85, -.3)], .075, CORAL, 9, surf='cloth'); star(b, .06, (.12, .66, .275), .02)
def ex_c(b):   # a star on a string
    b.tube([(.42, .41, .06), (.46, 1.2, .02), (.40, 1.9, 0)], .007, HULL, 3); star(b, .24, (.40, 2.08, 0), .10, '#ffd873', glow=.35)
def ex_d(b):   # the captain: epaulettes, buttons, a small telescope under the arm
    for s in (-1, 1): b.ball((s * .215, .745, 0), (.10, .04, .10), GOLD, 9, metal=.4, gloss=.7)
    for y in (.36, .47, .64): b.ball((0, y, .285 if y < .5 else .255), .026, GOLD, 6, metal=.4, gloss=.7)
    b.tube([(-.44, .46, -.2), (-.44, .46, .12)], .05, HULL2, 8, gloss=.6); b.tube([(-.44, .46, .12), (-.44, .46, .36)], .036, GOLD, 8, metal=.5, gloss=.7)


def pip(b):
    """a pip of the ring, 1 m: a snowball with two leaf ears, a tuft, tiny feet and a star between its eyes"""
    s = sc.union(sc.ball((0, .40, 0), (.42, .39, .40)), sc.ball((0, .56, .10), (.31, .26, .27)), sc.ball((-.17, .05, .16), (.12, .07, .17)), sc.ball((.17, .05, .16), (.12, .07, .17)), sc.ball((0, .32, -.42), .13), k=.05)
    ears = [sc.cap((q * .13, .74, .0), (q * .27, 1.10, -.10), .075, .04) for q in (-1, 1)]
    blob(b, sc.union(s, *ears, k=.05), .03, 700, lambda V, N: np.where((V[:, 1:2] > 1.0), rgb('#8fb8ff'), np.where((V[:, 1:2] < .11), rgb('#ffb0a0'), np.clip(rgb('#dceaff') + .12 * N[:, 1:2], 0, 1))), surf='cloth', far=.12, gloss=.3)
    for q in (-1, 1): b.ball((q * .145, .575, .335), (.042, .058, .03), '#1c1238', 9 if b.near else 5, gloss=.95); b.ball((q * .13, .60, .362), .013, '#ffffff', 5, glow=.6); b.ball((q * .235, .49, .29), (.05, .03, .03), '#ffa79a', 6)
    b.ball((0, .51, .372), (.026, .018, .02), '#ff8f86', 6); star(b, .075, (0, .72, .315), .03, GOLD, glow=.45)


def whale_sdf():
    L = [sc.ball((0, 0, 9), (9.4, 8.2, 12.5)), sc.ball((0, -1.6, 13), (8.6, 6.0, 9.0)), sc.ball((0, .2, -3), (7.6, 6.7, 14)), sc.cap((0, .8, -10), (0, 2.6, -24), 4.9, 1.5)]
    for s in (-1, 1):
        L += [sc.ball((0, 0, 0), (6.4, .8, 2.9)).at((s * 5.6, 3.6, -26.6), (0, s * .5, s * .14)), sc.ball((0, 0, 0), (6.8, .9, 2.8)).at((s * 11.6, -5.0, 5.0), (0, s * .55, s * -.42))]
    return sc.union(*L, k=1.7).disp(lambda P: np.where(P[:, 1] < -.6, 1, 0) * np.clip((P[:, 2] + 6) / 8, 0, 1) * np.clip((-P[:, 1] - .6) / 2.5, 0, 1) * np.sin(P[:, 0] * 3.0) * .17, .3)


def whale(b):
    """the star whale, 48 m, nose to +z: ultramarine back with a constellation on it, pleated ice-blue belly, a nightcap, eyes shut"""
    s = whale_sdf()
    def col(V, N):
        x, y, z = V[:, 0:1], V[:, 1:2], V[:, 2:3]; line = -1.1 + .9 * np.cos(z * .12) - .05 * np.abs(z - 8); m = 1 / (1 + np.exp(-(y - line) * 2.2)); body = (np.abs(x) < 9.6) & (z > -20); back = rgb('#3f5ce8') * (1 - np.clip((y + 1) / 10, 0, 1)) + rgb('#6a4fd8') * np.clip((y + 1) / 10, 0, 1); n = sc.fbm(V.astype(np.float32), .22, 3, 4)[:, None]; back = back * (.82 + .45 * n)
        belly = rgb('#c9f4ff') * (.80 + .24 * np.cos(x * 3.0)) + 0; c = belly * (1 - m) + back * m; c = np.where(body, c, back); ch = np.exp(-(((z - 15.4) / 1.5) ** 2 + ((y + 1.7) / 1.2) ** 2)) * (np.abs(x) > 4); return np.clip(c * (1 - ch * .8) + rgb('#ff9a8c') * ch * .8, 0, 1)
    blob(b, s, .5, 4200, col, surf='smooth', far=.2, gloss=.45)
    def surf(o, d, t1=30.0):
        o, d = np.array(o, float), np.array(d, float); d /= np.linalg.norm(d); t = t1
        for _ in range(60): t -= max(.02, float(s.f(np.array([o + d * t], np.float32))[0]) * .8) if float(s.f(np.array([o + d * t], np.float32))[0]) > .02 else 0
        return o + d * t, d
    pts = []
    for z, a in ((5, .55), (1.5, .15), (-2.5, .5), (-6.5, .1), (-10, .45), (-14, .1), (-1, -.55), (3.5, -.8), (-5, -.95), (-9.5, -.6), (1, 1.05), (-6, 1.1), (6.5, 1.25), (6, -1.3), (-12.5, 1.0), (-3, -1.4)):
        p, d = surf((0, 0, z), (np.sin(a), np.cos(a), 0)); pts.append((p, d))
    for i, (p, d) in enumerate(pts):
        r = .55 + .5 * hash01(i, 3); u = np.cross(d, (0, 0, 1)); u /= np.linalg.norm(u); v = np.cross(d, u); q = [p + d * .28 + (u * np.cos(t) + v * np.sin(t)) * r * (1 if j % 2 == 0 else .42) for j, t in enumerate(np.arange(8) * np.pi / 4)]
        for j in range(8): b.poly([p + d * .55, q[j], q[(j + 1) % 8]] if np.cross(q[j] - p, q[(j + 1) % 8] - p) @ d > 0 else [p + d * .55, q[(j + 1) % 8], q[j]], '#ffe6a0', **glow(.9))
    if b.near:
        for i, j in ((0, 1), (1, 2), (2, 3), (3, 4), (4, 5), (1, 6), (6, 7), (6, 8), (8, 9), (0, 10), (10, 11), (3, 9), (10, 12), (7, 13), (11, 14)):
            P = [surf(np.array([0, 0, 0]) + (pts[i][0] * (1 - t) + pts[j][0] * t) * np.array([0, 0, 1]), (pts[i][0] * (1 - t) + pts[j][0] * t) * np.array([1, 1, 0]))[0] * np.array([1.03, 1.03, 1]) for t in np.linspace(0, 1, 5)]; b.tube(P, .10, ICE, 4, **glow(.75))
    for q in (-1, 1):                                                                              # sleeping eyes: a soft arc with three lashes; the smile
        P = [surf((0, 0, 15.6 + 1.5 * np.sin(t)), (q, .02 - .13 * np.cos(t), 0))[0] for t in np.linspace(-1.25, 1.25, 9 if b.near else 5)]; b.tube(P, .19, '#141040', 6)
        P = [surf((0, 0, 21.0 - 5.2 * t), (q, -.42 + .16 * t * t + .02, .55 * (1 - t)))[0] for t in np.linspace(.05, 1, 11 if b.near else 5)]; b.tube(P, .11, '#26206a', 5)
    cap = sc.union(*[sc.cap(a, c, r0, r1) for a, c, r0, r1 in (((0, 6.6, 9.0), (0, 11.0, 6.4), 4.7, 3.3), ((0, 11.0, 6.4), (.8, 14.2, 2.2), 3.3, 2.0), ((.8, 14.2, 2.2), (2.4, 13.8, -2.6), 2.0, 1.0), ((2.4, 13.8, -2.6), (3.8, 11.2, -5.4), 1.0, .5))], k=.5)
    def stripes(V, N): t = V[:, 1:2] * .75 - V[:, 2:3] * .62; return np.where(np.sin(t * 1.45) > 0, rgb('#fff4e2'), rgb('#ff7f6a'))
    blob(b, cap, .4, 1300, stripes, surf='cloth', far=.25)
    c, up = np.array([0, 7.3, 8.6]), np.array([0, .86, -.51]); u, v = np.array([1, 0, 0]), np.array([0, .51, .86]); b.tube([c + (u * np.cos(t) * 5.0 + v * np.sin(t) * 4.9) for t in np.linspace(0, 2 * np.pi, 33 if b.near else 11)], .95, '#fff4e2', 9 if b.near else 5, surf='cloth')
    star(b, 1.7, (4.1, 10.0, -6.0), .7, GOLD, glow=.45)


def sat(b):
    """a satellite with one curious eye"""
    b.box(0, -1, 0, 2.0, 2.0, 2.4, '#ffc65c', 'sheet', bevel=.3, gloss=.6, metal=.5);
    with b.at((0, 0, 1.2), rx=np.pi / 2): b.lathe([(.85, 0), (.9, .3), (.72, .42)], HULL, (0, 0, 0), 22, cap=False, gloss=.7); b.lathe([(.72, .3), (.35, .42), (.001, .46)], '#2a3fc0', (0, 0, 0), 22, cap=False, gloss=.95, glow=.12)
    b.ball((.22, .22, 1.62), .13, '#ffffff', 8, glow=.8); b.tube([(0, 1, 0), (0, 2.1, 0)], .06, HULL2, 5); b.ball((0, 2.2, 0), .16, CORAL, 8, **glow(1))
    for s in (-1, 1):
        b.tube([(s * 1.0, 0, 0), (s * 6.6, 0, 0)], .09, HULL2, 6)
        for j in range(3):
            x = s * (2.3 + j * 1.75); b.box(x, -1.25, 0, 1.6, 2.5, .10, HULL2, bevel=.03, gloss=.5)
            for i in range(6 if b.near else 1): b.quad(*[(x + (-.36 + .72 * (i % 2)) * (1 if b.near else 0) + ax * (.33 if b.near else .72), (-.8 + .8 * (i // 2)) * (1 if b.near else 0) + ay * (.36 if b.near else 1.14), .062) for ax, ay in ((-1, -1), (1, -1), (1, 1), (-1, 1))], '#2f4fe0', gloss=.95, metal=.3, glow=.08)


def buoy(b):
    """a harbour light on the star mist: a striped float, a cage, a star of light"""
    b.lathe([(.4, -3), (1.6, -1.6), (2.5, -.3), (2.6, .2), (2.3, .7), (1.0, 1.1)], lambda V, N: np.where(V[:, 1:2] > .1, rgb(CORAL), rgb(HULL)), (0, 0, 0), 22, gloss=.6)
    for i in range(4): a = i * np.pi / 2 + .785; b.tube([(np.sin(a) * 1.5, .8, np.cos(a) * 1.5), (np.sin(a) * .55, 5.2, np.cos(a) * .55)], .12, HULL, 6, gloss=.6)
    for y, r in ((2.4, 1.22), (3.9, .88)): b.tube([(np.cos(t) * r, y, np.sin(t) * r) for t in np.linspace(0, 2 * np.pi, 17 if b.near else 7)], .08, HULL2, 5)
    b.lathe([(.75, 5.1), (.8, 5.35), (.3, 5.5)], NAVY, (0, 0, 0), 12); star(b, 1.05, (0, 6.4, 0), .45, '#ffd873', glow=.75)


M = {**folk('folk_a', '#ff7a66', '#fff0dc', '#ffb347', '#3a49b8', ex_a), **folk('folk_b', '#3f56d8', '#ffd98a', '#8fe9ff', '#ff7f6a', ex_b), **folk('folk_c', '#8a6cff', '#f3e9ff', '#ff9ab0', '#ffc65c', ex_c), **folk('folk_d', '#f0ecff', '#2b3478', '#ffd873', '#2b3478', ex_d),
     **two(pip, 9, ao=.4, reach=.4), **two(whale, 9, ao=.45, reach=8), **two(sat, 9, reach=2), **two(buoy, 9, reach=2)}
main('folk', M)
