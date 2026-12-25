#!/usr/bin/env python3
# gate.py — the star gate, a great armillary clock: ring (r 33, stands still), dial and orbit (turn in their own planes), globe_a / globe_b /
# core (the small sphere on its crown), hand (runs round the rim); and the garden's frame: dome (ribs, two portals), bowl (what carries it)
from common import *
import json
IVORY = '#f4efff'


def band(b, r, w, t, col, n, a0=0, a1=2 * np.pi, **k):
    """a flat hoop in the x-y plane: radius r, w wide along z, t thick, with softened edges"""
    e = min(t, w) * .28; prof = [(r - t / 2, -w / 2 + e), (r - t / 2, w / 2 - e), (r - t / 2 + e, w / 2), (r + t / 2 - e, w / 2), (r + t / 2, w / 2 - e), (r + t / 2, -w / 2 + e), (r + t / 2 - e, -w / 2), (r - t / 2 + e, -w / 2), (r - t / 2, -w / 2 + e)]
    A = np.linspace(a0, a1, n + 1)
    for (p0, q0), (p1, q1) in zip(prof[:-1], prof[1:]):
        d = np.array([p1 - p0, q1 - q0]); nr, nz = np.array([-d[1], d[0]]) / np.linalg.norm(d); V, N, F = [], [], []
        for a in A: c, s = np.cos(a), np.sin(a); V += [(c * p0, s * p0, q0), (c * p1, s * p1, q1)]; N += [(c * nr, s * nr, nz)] * 2
        for i in range(n): o = i * 2; F += [[o, o + 1, o + 3], [o, o + 3, o + 2]]
        V, N, F = np.array(V), np.array(N), np.array(F); g = np.cross(V[F[0][1]] - V[F[0][0]], V[F[0][2]] - V[F[0][0]]); F = F if g @ N[F[0][0]] > 0 else F[:, ::-1]; b.raw(V, N, F, col, **k)


def ring(b):
    n = 72 if b.near else 36; R = 33
    band(b, R, 5.2, 2.2, IVORY, n, gloss=.6); band(b, R + 1.35, 3.0, .7, GOLD, n, gloss=.7, metal=.55); band(b, R - 1.25, 1.0, .3, ICE, n, **glow(.85))
    for s in (-1, 1): band_at = [(R + .75, .30), (R - .75, .30)]; [b.tube([(np.cos(t) * r, np.sin(t) * r, s * 2.62) for t in np.linspace(0, 2 * np.pi, n + 1)], .13, GOLD, 5 if b.near else 3, gloss=.7, metal=.5) for r, _ in band_at]
    for i in range(60):
        a = i * np.pi / 30; c, s = np.cos(a), np.sin(a); big = i % 5 == 0
        if not big and not b.near: continue
        with b.at((c * R, s * R, 0), rz=a - np.pi / 2):
            for f in (-1, 1):
                if big: star(b, 1.75 if i % 15 == 0 else 1.25, (0, 0, f * 2.75), .35, '#ffd873' if i % 15 else '#ff9a7a', glow=.55)
                else: b.box(0, -.45, f * 2.64, .16, .9, .06, ICE, faces='zZ', **glow(.6))
            if big: b.box(0, 1.6, 0, 1.1, 2.0 if i % 15 == 0 else 1.2, 1.6, IVORY, bevel=.2 if b.near else 0, gloss=.6); b.ball((0, 4.2 if i % 15 == 0 else 3.2, 0), .55 if i % 15 == 0 else .4, '#ffd873', 12 if b.near else 6, **glow(.8))
    for q in (-1, 1):                                                                              # two feet that grow out of the mist
        with b.at((q * 24, -23.5, 0), rz=q * .75): b.lathe([(6.5, -16), (5.2, -9), (3.4, -4), (2.9, 0), (3.4, 1.2), (2.5, 2.4)], '#a9b0e6', (0, 0, 0), 20, cap=False, gloss=.5); b.lathe([(3.5, .25), (3.55, .75)], GOLD, (0, 0, 0), 20, cap=False, **glow(.6))
    b.lathe([(4.2, 34.4), (3.4, 35.6), (1.6, 36.6), (1.1, 38.4), (1.5, 39.2), (.9, 39.8)], IVORY, (0, 0, 0), 24, gloss=.6)


def beads(b, R, spec):
    for a, r, c, k in spec:
        p = (np.cos(a) * R, np.sin(a) * R, 0); b.ball(p, r, c, 16 if b.near else 8, **k)
        if r > 1.5: u = np.array([np.cos(.5), np.sin(.5) * .35, np.sin(.5) * .94]); [b.tube([np.array(p) + np.array([np.cos(t) * q, np.sin(t) * q * .28, np.sin(t) * q]) for t in np.linspace(0, 2 * np.pi, 33 if b.near else 13)], .13, GOLD, 5, metal=.5, gloss=.7) for q in (r * 1.55, r * 1.8)]


def dial(b):
    n = 72 if b.near else 32; band(b, 38, 1.3, .8, GOLD, n, gloss=.7, metal=.55); beads(b, 38, [(.3, 2.1, CORAL, dict(gloss=.6)), (1.9, 1.1, ICE, glow(.35)), (3.4, 1.6, VIOLET, dict(gloss=.6)), (4.7, .9, '#ffd873', glow(.6)), (5.5, 1.3, '#5fd6c0', dict(gloss=.6))])
    for i in range(24): a = i * np.pi / 12; b.box(np.cos(a) * 38, np.sin(a) * 38 - .3, 0, .5, .6, 1.7, IVORY) if b.near else None
def orbit(b):
    n = 72 if b.near else 32; band(b, 43, .7, .5, IVORY, n, gloss=.6); beads(b, 43, [(.9, 2.6, '#3a55e0', dict(gloss=.7)), (2.7, 1.0, '#ffd873', glow(.6)), (4.1, 1.9, '#ffb06a', dict(gloss=.6)), (5.8, .8, ICE, glow(.6))])
def globe_a(b):
    n = 48 if b.near else 20; band(b, 8.0, 1.0, .5, GOLD, n, gloss=.7, metal=.55)
    with b.at((0, 0, 0), ry=np.pi / 2): band(b, 7.4, 1.0, .5, IVORY, n, gloss=.6)
def globe_b(b):
    n = 48 if b.near else 20
    with b.at((0, 0, 0), rx=np.pi / 2): band(b, 6.4, 1.6, .5, IVORY, n, gloss=.6)
    with b.at((0, 0, 0), rx=.5): band(b, 5.5, .6, .4, ICE, n, **glow(.7))
    for i in range(12): a = i * np.pi / 6; b.ball((np.cos(a) * 6.75, 0, np.sin(a) * 6.75), .3, '#ffd873', 7, **glow(.8))
def core(b):
    for i in range(3):
        with b.at((0, 0, 0), ry=i * np.pi / 3 * 2 + .3, rx=.4 * i): star(b, 3.2, (0, 0, 0), .9, '#ffdf8a', glow=.75)
def hand(b):
    star(b, 3.0, (0, 0, 0), .9, '#fff0c0', glow=.8)


C = dict(x=-182.0, z=-118.0, r=52.0, h=42.0, y=5.6)
L = json.load(open(os.environ.get('LINE', '/tmp/claude-0/s/008863198220/scratchpad/tmp/galaxy/line.json'))); P = np.array(L['P'], float); T = np.array(L['T'], float); Q = np.hypot(P[:, 0] - C['x'], P[:, 2] - C['z']); I = [k for k in range(len(P)) if (Q[k] < C['r'] - 1.5) != (Q[(k + 1) % len(P)] < C['r'] - 1.5)]
PORT = [(P[k] - np.array([C['x'], C['y'], C['z']]), T[k]) for k in I]; print('dome: road enters at', [(k, round(k / len(P), 4), P[k].round(1).tolist()) for k in I]); ANG = [math.atan2(p[2], p[0]) for p, _ in PORT]
away = lambda a, w: all(abs((a - q + np.pi) % (2 * np.pi) - np.pi) > w for q in ANG)
shell = lambda a, t, g=0: np.array([np.cos(a) * np.cos(t) * (C['r'] + g), np.sin(t) * (C['h'] + g), np.sin(a) * np.cos(t) * (C['r'] + g)])


def dome(b):
    """white ribs like the veins of a leaf; origin = the middle of the garden's floor"""
    n = 20; m = 14 if b.near else 7
    for i in range(n):
        a = i * 2 * np.pi / n + .1; ok = away(a, .36); t0 = 0 if ok else .40; b.tube([shell(a, t) for t in np.linspace(t0, 1.44, m)], np.linspace(.62, .3, m), IVORY, 6 if b.near else 4, gloss=.6)
        if b.near:
            for s in (-1, 1): b.tube([shell(a + s * (t - max(t0, .02)) * .0 + s * np.pi / n * np.sin(np.pi * (t - .42) / .78 / 2) ** 1.4, t) for t in np.linspace(.42, 1.2, 8)], .16, HULL2, 4, gloss=.6)
    for t, r in ((.42, .5), (.80, .4), (1.18, .4)): b.tube([shell(a, t) for a in np.linspace(0, 2 * np.pi, 61 if b.near else 25)], r, IVORY, 6 if b.near else 4, gloss=.6); b.tube([shell(a, t, -.55) for a in np.linspace(0, 2 * np.pi, 61 if b.near else 21)], .10, '#ffe2ae', 3, **glow(.7))
    with b.at((0, C['h'] - .6, 0)): b.lathe([(8, -.7), (7.8, .5), (5, 1.5), (2.4, 2.1), (1.6, 3.4), (.7, 4.2), (.35, 7)], IVORY, (0, 0, 0), 28, gloss=.6); star(b, 2.4, (0, 9.2, 0), .8, '#ffd873', glow=.6)
    for i in range(72 if b.near else 30):                                                       # the low wall round the garden
        a0, a1 = [j * 2 * np.pi / (72 if b.near else 30) for j in (i, i + 1)]
        if away((a0 + a1) / 2, .345): b.lathe([(52.9, -1.6), (52.9, .9), (52.5, 1.3), (51.5, 1.3), (51.1, .9), (51.1, -1.6)], IVORY, (0, 0, 0), 1, a0=np.pi / 2 - a1, a1=np.pi / 2 - a0, cap=False, gloss=.5)
    for p, t in PORT:                                                                              # portals: a deep arch over the road
        with b.at((p[0], p[1], p[2]), ry=math.atan2(t[0], t[2])):
            A = np.linspace(-.16, np.pi + .16, 23 if b.near else 11); arch = lambda rx, ry: [(np.cos(a) * rx, np.sin(a) * ry + .2, 0) for a in A]
            for z, r0, r, c, k in ((-3.6, 0, .75, IVORY, {}), (3.6, 0, .75, IVORY, {}), (-1.3, .4, .5, HULL2, {}), (1.3, .4, .5, HULL2, {})): b.tube([(x, y, z) for x, y, _ in arch(16.6 + r0, 13.2 + r0)], r, c, 8 if b.near else 5, gloss=.6)
            for z in (-4.25, 4.25): b.tube([(x, y, z) for x, y, _ in arch(16.5, 13.1)], .13, '#ffd873', 4, **glow(.8))
            Z = [(x, y) for x, y, _ in arch(17.2, 13.8)]
            for (x0, y0), (x1, y1) in zip(Z[:-1], Z[1:]):
                nn = np.array([(x0 + x1) / 2 / 17.2, (y0 + y1) / 2 / 13.8, 0]); nn /= np.linalg.norm(nn); b.quad((x0, y0, -3.6), (x1, y1, -3.6), (x1, y1, 3.6), (x0, y0, 3.6), CORAL, n=nn, gloss=.6); b.quad((x0 * .985, y0 * .985, -3.6), (x1 * .985, y1 * .985, -3.6), (x1 * .985, y1 * .985, 3.6), (x0 * .985, y0 * .985, 3.6), '#ffd9b0', n=-nn, gloss=.4, glow=.10)
            for z in (-4.0, 4.0): star(b, 1.5, (0, 14.6, z), .4, '#ffd873', glow=.5)


def bowl(b):
    """the carrier under the garden: a rim with a lit band, ribs like a flower's cup, a stem that goes down into the mist"""
    pr = [(51.2, -.4), (54.2, -.4), (54.8, -.9), (54.8, -2.2), (53.4, -3.2), (48, -6.0), (38, -10.4), (25, -14.4), (14, -17.5), (10, -21), (9, -27), (13, -34)]; n = 72 if b.near else 32
    b.lathe(pr[:5], IVORY, (0, 0, 0), n, cap=False, gloss=.6); b.lathe([(54.86, -1.85), (54.86, -1.35)], '#8fefff', (0, 0, 0), n, cap=False, **glow(.8)); b.lathe(pr[4:], '#7f88d0', (0, 0, 0), n, cap=False, gloss=.45, surf='sheet')
    for i in range(20): a = i * np.pi / 10; b.tube([(np.sin(a) * (r + .5), y - .2, np.cos(a) * (r + .5)) for r, y in pr[4:-1]], [1.0, .9, .8, .7, .6, .5, .5], HULL2, 6 if b.near else 4, gloss=.5)


M = {}
for f, k in ((ring, dict(reach=4, ao=.6)), (dial, {}), (orbit, {}), (globe_a, {}), (globe_b, {}), (core, dict(ao=.3)), (hand, dict(ao=0.01)), (dome, dict(reach=4, ao=.5)), (bowl, dict(reach=6, ao=.6))): M.update(two(f, 9, **k))
main('gate', M)
