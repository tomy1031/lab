"""city.py — what stands far off: today's skyline (docs/cambodia/phnompenh.md 2.14), the hotel on the tip of the peninsula, the boats.
Towers are plain and carry no names. Floors are bands, so that they read as houses and not as boxes."""
import math
from build import model
from arch import *
GL = lambda k=.55: g(k, 'smooth', .25)
CC = g(.05, 'plaster')


def tower(a, x, y, w, d, h, c, glass, floor=4.0, rz=0.0, fins=0, top=True, foot=0, m=None, lit=0):
    """a plain slab: glass body, pale floor bands, a few fins, a plant room on the roof"""
    with a.at((x, y, 0), rz):
        a.box(-w / 2, w / 2, -d / 2, d / 2, foot, h, glass, m or GL(), 'b', 40); n = max(3, int((h - foot) / floor))
        for i in range(1, n + 1):
            z = foot + (h - foot) * i / n; t = (h - foot) / n * .3
            for sx, sy, u, v in ((0, -1, w, 0), (1, 0, 0, d), (0, 1, w, 0), (-1, 0, 0, d)):
                q = .25; X, Y = sx * (w / 2 + q), sy * (d / 2 + q); p = V((-sy, sx, 0)) * ((u or v) / 2 + q); o = V((X, Y, 0)); a.quad(o - p + V((0, 0, z - t)), o + p + V((0, 0, z - t)), o + p + V((0, 0, z)), o - p + V((0, 0, z)), c, CC, 60)
        for i in range(fins): u = -w / 2 + w * (i + .5) / fins; [a.quad((u - .5, s * (d / 2 + .5), foot) if s < 0 else (u + .5, s * (d / 2 + .5), foot), (u + .5, s * (d / 2 + .5), foot) if s < 0 else (u - .5, s * (d / 2 + .5), foot), (u + .5, s * (d / 2 + .5), h) if s < 0 else (u - .5, s * (d / 2 + .5), h), (u - .5, s * (d / 2 + .5), h) if s < 0 else (u + .5, s * (d / 2 + .5), h), c, CC, 60) for s in (-1, 1)]
        if top: a.box(-w * .28, w * .28, -d * .3, d * .3, h, h + 3.5, '#a9aba8', CC, 'b', 40)

def crane(a, x, y, z, h=16, arm=26, rz=0.6):
    with a.at((x, y, z), rz): c = '#e0a92c'; a.box(-.5, .5, -.5, .5, 0, h, c, CC, 'b', 60); a.box(-arm * .3, arm, -.4, .4, h, h + .9, c, CC, '', 60); a.beam((0, 0, h + 5), (arm * .8, 0, h + 1), .25, .25, c); a.beam((0, 0, h), (0, 0, h + 5), .6, .6, c, up=(1, 0, 0)); a.box(-arm * .3, -arm * .2, -1, 1, h - 2, h, '#8d8f8c', CC, '', 60)


@model('towers', far=False, ao=30, cut=60, samples=24, dark=.5)
def towers(a):
    """the inner city, west and north-west: x = 0, y = 0 is where Vattanac stands; half of the real heights"""
    # Vattanac: one long side straight, the other swells and curls over the top like a sail; a pointed platform sticks out below the crown
    H, W_, n = 94, 30, 20; G1, E1 = '#6c86a0', '#b4c9dc'
    sec = []
    for i in range(n + 1): t = i / n; z = H * t; bulge = 7.0 + 5.5 * math.sin(math.pi * min(1, t * 1.02) ** .8) - 3.5 * t; lean = 9.0 * max(0, t - .72) ** 1.3 * 4.2; sec.append((-6.0 + lean * .0, bulge - 4 + lean, z))
    for i in range(n):
        (y0, y1, z0), (Y0, Y1, Z1) = sec[i], sec[i + 1]; b = i % 2 == 0
        for col, k0, k1, off in ((G1, 0, .78, 0), (E1, .78, 1, .2)):
            f = lambda u, v, k: u + (v - u) * k
            za, zb = f(z0, Z1, k0), f(z0, Z1, k1); a0, b0, a1, b1 = f(y0, Y0, k0) - off, f(y1, Y1, k0) + off, f(y0, Y0, k1) - off, f(y1, Y1, k1) + off; X = W_ / 2 + off
            a.quad((-X, a0, za), (X, a0, za), (X, a1, zb), (-X, a1, zb), col, GL(.7), 60); a.quad((X, b0, za), (-X, b0, za), (-X, b1, zb), (X, b1, zb), col, GL(.7), 60); a.quad((X, a0, za), (X, b0, za), (X, b1, zb), (X, a1, zb), col, GL(.6), 60); a.quad((-X, b0, za), (-X, a0, za), (-X, a1, zb), (-X, b1, zb), col, GL(.6), 60)
    yt0, yt1 = sec[-1][:2]; a.poly([(-15, yt0, H), (15, yt0, H), (15, yt1, H), (-15, yt1, H)], E1, GL()); a.beam((-15, yt1, H - .5), (15, yt1, H - .5), 1.4, 2.4, E1, GL())
    a.extrude([(-27, 76), (-14, 74.6), (-14, 77.4), (-27, 77)], -4, 6, E1, GL(), back=True)
    # Canadia: a plain box, white grid of small windows, dark flat top. Phnom Penh Tower: dark glass, round white crown
    tower(a, 62, 26, 27, 20, 58, '#cdd0d1', '#4d555e', 1.9, .12, 9, False); a.box(48, 76, 15, 37, 57.6, 61, '#3f464d', CC, 'b', 60)
    tower(a, -58, 14, 20, 20, 47, '#5b6b78', '#435464', 2.4, .3, 0, False); a.stack([(9.5, 0), (9.5, 5), (10.4, 5.4), (10.4, 6.4), (0, 6.6)], '#e8eae2', CC, 16, -58, 14, 47)
    # the plain rest: flats and offices, three under green net, two cranes
    P = [('#d9d4c8', '#8b9299'), ('#c9ced0', '#6d7a86'), ('#e6dfcd', '#a3987f'), ('#b9c2c8', '#5f7384'), ('#d3c3ab', '#8d7c68'), ('#e2e4e2', '#7d8b95')]
    B = [(-150, 40, 26, 18, 34, 0), (-118, -10, 18, 18, 46, 1), (-92, 60, 30, 16, 28, 2), (-34, 66, 18, 18, 52, 3), (24, 74, 32, 15, 30, 4), (36, -22, 16, 16, 38, 5), (96, 70, 20, 20, 50, 1), (112, 8, 34, 14, 26, 2), (138, 52, 18, 18, 40, 3), (168, 20, 28, 16, 31, 0), (194, 66, 17, 17, 54, 5), (-186, 80, 20, 20, 44, 5), (-214, 24, 32, 16, 25, 4), (222, 20, 22, 18, 30, 1), (252, 70, 18, 18, 45, 2)]
    for i, (x, y, w, d, h, c) in enumerate(B): tower(a, x, y, w, d, h, *P[c], 3.4, .15 * ((i * 7) % 5 - 2), 0 if i % 3 else 5)
    for x, y, h in ((-6, 44, 40), (150, 88, 36), (-126, 78, 33)): a.box(x - 9, x + 9, y - 9, y + 9, 0, h, '#2f8a63', g(0, 'cloth'), 'b', 60); a.box(x - 7, x + 7, y - 7, y + 7, h, h + 4, '#b5b1a6', CC, 'b', 60)
    crane(a, -6, 50, 40); crane(a, 150, 92, 36, rz=2.4)
    for i in range(40): x = -240 + i * 12.6; h = 9 + (i * 37 % 11); a.box(x - 6.6, x + 6.6, -52 + (i * 13 % 9), -36, 0, h, ('#ddd2b8', '#cfc6b2', '#d8c49a', '#c9cbc4')[i % 4], CC, 'bk', 60); a.box(x - 7, x + 7, -52.6 + (i * 13 % 9), -36, h, h + 1.2, ('#a5503c', '#7d8b95', '#b0654a', '#5f8a78')[i * 3 % 4], CC, 'bk', 60)


@model('kohpich', far=False, ao=30, cut=60, samples=24, dark=.5)
def kohpich(a):
    """the group over the park: twin slabs with slanted tops leaning to each other and a glass bridge, a mirror tower, a gold block"""
    G_, C = '#a59a88', '#dedacd'
    for s, h in ((-1, 78), (1, 78)):
        x = s * 14; tower(a, x, 0, 17, 15, h, C, G_, 3.0, 0, 4, False)
        z0, z1 = h, h + 9; X0, X1 = x - 8.7, x + 8.7; hi, lo = (X0, X1) if s > 0 else (X1, X0)  # cut at a slant, high on the inner side
        for y in (-7.7, 7.7): P = [(X0, y, z0), (X1, y, z0), (hi, y, z1)]; a.poly(P if y < 0 else P[::-1], C, CC)
        Q = [(lo, -7.7, z0), (hi, -7.7, z1), (hi, 7.7, z1), (lo, 7.7, z0)]; a.poly(Q if s < 0 else Q[::-1], '#c8c2b2', CC); Q = [(hi, -7.7, z0), (hi, 7.7, z0), (hi, 7.7, z1), (hi, -7.7, z1)]; a.poly(Q if s < 0 else Q[::-1], C, CC)
        for q in range(3): z = 12 + q * 22; P = [(x - 8.9, -8.2, z), (x + 8.9, -8.2, z + 4), (x + 8.9, -8.2, z + 17), (x - 8.9, -8.2, z + 9)]; a.poly(P, '#a07a5c', CC)
    a.box(-5.6, 5.6, -4, 4, 66, 70.5, '#8fb0c0', GL(.8), '', 60)
    tower(a, 52, 14, 20, 20, 92, '#b9cbd6', '#7f9db2', 5.5, .2, 0, False); a.poly([(42, 4.5, 92), (62, 4.5, 92), (62, 24, 98), (42, 24, 98)], '#b9cbd6', GL(.8))
    tower(a, -52, 10, 38, 18, 56, '#e0bb66', '#b98a34', 4.6, -.08, 0, True, 0, g(.7, 'smooth', .5))
    for x, y, w, d, h, c, k in ((88, -4, 18, 16, 66, '#c5cdd2', '#7c8f9d'), (112, 20, 18, 16, 58, '#c5cdd2', '#7c8f9d'), (-92, 22, 20, 16, 48, '#d9dad4', '#8a99a3'), (136, 0, 26, 14, 36, '#e2ddcf', '#9a9282'), (-120, 6, 24, 15, 32, '#e6dfcd', '#a3987f')): tower(a, x, y, w, d, h, c, k, 3.6, 0, 4)


@model('peninsula', far=False, ao=30, cut=60, samples=24, dark=.5)
def peninsula(a):
    """towers of Chroy Changvar: plain, pale, wide gaps, two cranes"""
    for i, (x, y, w, d, h) in enumerate(((0, 0, 20, 18, 86), (34, 14, 20, 18, 76), (-46, 10, 26, 16, 50), (-88, -4, 18, 16, 58), (78, 0, 28, 16, 44), (118, 16, 18, 18, 62), (164, 4, 24, 16, 38), (-134, 12, 30, 15, 34), (-178, 0, 18, 18, 46))): tower(a, x, y, w, d, h, ('#dfe2e2', '#c9d2d8', '#e6e0d0')[i % 3], ('#7f93a4', '#6d8496', '#9a958a')[i % 3], 3.8, .1 * (i % 3 - 1), 0 if i % 2 else 5)
    crane(a, 34, 14, 76); crane(a, -88, -4, 58, rz=2.0)


@model('hotel', ao=8, cut=14, samples=24)
def hotel(a):
    """the very large white hotel on the tip: a blunt V, 16 rows of windows, a green glass band under a green-grey roof"""
    W, G_ = '#f0ede4', '#6f8791'; H = 36.0; n = 16
    def wing():
        with a.at((0, 0, 0), rz=math.radians(-20)):
            a.box(0, 34, -7, 7, 0, H, W, CC, 'b'); a.box(-1, 34.6, -7.7, 7.7, H, H + 2.4, '#5f8f86', GL(.7), 'b'); a.box(-1.5, 35.4, -8.4, 8.4, H + 2.4, H + 3.2, '#8a9890', CC); a.box(4, 30, -4.5, 4.5, H + 3.2, H + 6, '#7f8f88', g(.1, 'sheet'), 'b')
            for i in range(n):
                z = 3.4 + i * (H - 4) / n
                if a.near:
                    for j in range(13): x = 1.4 + j * 2.5; a.box(x - .75, x + .75, -7.06, -7, z, z + 1.35, G_, g(.5), 'lrtbk'); a.box(x - 1, x + 1, -7.5, -7, z - .25, z, '#ffffff', CC, 'kb')
                else: a.box(.6, 33.4, -7.08, -7, z, z + 1.2, '#9fb0b6', g(.4), 'lrtbk')
                a.box(34, 34.08, -5.5, 5.5, z, z + 1.2, G_, g(.4), 'lfktb')
            a.box(0, 34.4, -9.4, -7, 0, 3.2, '#e4dfd2', CC, 'b'); a.box(0, 34.4, -9.5, -9.4, .4, 2.7, '#4f646c', g(.6), 'k')
    a.both(wing); a.box(-7, 7, -9.5, 7, 0, H + 3.4, W, CC, 'b'); a.box(-7.4, 7.4, -10, 7, H + 3.4, H + 4.2, '#8a9890', CC); a.box(-5.5, 5.5, -9.62, -9.5, 5, H + 1.6, '#7f9aa4', GL(.7), 'k')
    for i in range(9): z = 6 + i * 3.6; a.box(-5.6, 5.6, -9.75, -9.6, z, z + .4, '#ffffff', CC, 'k')
    a.box(-9, 9, -15, -9.5, 4.2, 5.0, '#ffffff', CC); [a.box(x - .4, x + .4, -14.6, -13.8, 0, 4.2, W, CC, 'b') for x in (-8, -3, 3, 8)]


# ---- boats: bow to -y, the water at z = 0
def hull(a, L, B, H, c, band=None, sheer=.8, m=g(.25, 'wood')):
    n = 10 if a.near else 5; S = []
    for i in range(n + 1):
        t = i / n * 2 - 1; w = B / 2 * (1 - max(0, abs(t) - .35) ** 2 * (2.0 if t < 0 else 1.1)); z = H + sheer * max(0, abs(t) - .3) ** 2 * 1.9; S.append((t * L / 2, max(.06, w), z))
    for (y0, w0, z0), (y1, w1, z1) in zip(S, S[1:]):
        for sx in (-1, 1):
            for r0, r1, k0, k1, col in ((.62, .9, -.5, H * .45, c), (.9, 1, H * .45, None, band or c)):
                Q = [(sx * w0 * r0, y0, k0), (sx * w1 * r0, y1, k0), (sx * w1 * r1, y1, z1 if k1 is None else k1), (sx * w0 * r1, y0, z0 if k1 is None else k1)]; a.quad(*(Q if sx > 0 else [Q[1], Q[0], Q[3], Q[2]]), col, m, 6)
            Q = [(sx * w0, y0, z0), (sx * w1, y1, z1), (sx * (w1 - .14), y1, z1), (sx * (w0 - .14), y0, z0)]; a.quad(*(Q if sx > 0 else [Q[1], Q[0], Q[3], Q[2]]), '#e8dcc0', m, 6)
        a.quad((-w0, y0, H - .15), (w0, y0, H - .15), (w1, y1, H - .15), (-w1, y1, H - .15), '#9a7650', g(.1, 'wood'), 6)

@model('cruise', ao=3.0, cut=2.4)
def cruise(a):
    """the two-deck boat that takes the city out at sunset: red hull, blue band, orange rail, white tyres, a flag at both ends"""
    hull(a, 23, 5.4, 1.5, '#b5322a', '#2f64b0', 1.3); W = '#f4f1e6'
    for z, y0, y1 in ((4.0, -7.6, 9.2), (6.6, -5.0, 8.6)): a.box(-2.7, 2.7, y0, y1, z, z + .16, W, g(.2)); a.box(-2.74, 2.74, y0 - .05, y1 + .05, z - .16, z, '#e0a23a' if z < 5 else '#2f64b0', g(.2), 'tb')
    for y in [-7 + i * 2.3 for i in range(8)]:
        for sx in (-1, 1): a.box(sx * 2.5 - .06, sx * 2.5 + .06, y - .06, y + .06, 1.4, 4.0, W, g(.2), 'tb'); y > -5 and a.box(sx * 2.5 - .05, sx * 2.5 + .05, y - .05, y + .05, 4.1, 6.5, W, g(.2), 'tb')
    a.box(-2.0, 2.0, 4.4, 8.6, 1.4, 4.0, '#efe6cf', g(.2), 'tb'); a.box(-1.6, 1.6, -7.2, -4.6, 1.4, 4.0, '#efe6cf', g(.2), 'tb'); a.box(-1.4, 1.4, -7.28, -7.2, 2.5, 3.5, '#4a6470', GL(.8), 'k')
    for sx in (-1, 1):
        for z, y0, y1 in ((2.15, -4.4, 4.2), (5.0, -7.2, 9)): a.beam((sx * 2.6, y0, z), (sx * 2.6, y1, z), .07, .07, '#e07a2c', g(.3)); a.near and a.beam((sx * 2.6, y0, z - .4), (sx * 2.6, y1, z - .4), .05, .05, '#e07a2c', g(.3))
        if a.near:
            for y in (-6, -3, 0, 3, 6): a.tube([(sx * 2.72, y + .32 * math.cos(q), .85 + .32 * math.sin(q)) for q in [math.pi * 2 * i / 8 for i in range(9)]], .1, '#eceae2', g(.1), 4)
            a.bulbs([(sx * 2.76, -7.4, 3.8), (sx * 2.76, 9.0, 3.8)], .8, .06); a.bulbs([(sx * 2.76, -4.9, 6.4), (sx * 2.76, 8.5, 6.4)], .8, .06)
    if a.near:
        for i in range(5): y = -3.4 + i * 2.2; a.cbox(0, y, 4.16, 1.2, .8, .7, '#d9c9a0', g(.2, 'wood')); [a.cbox(s * 1.15, y, 4.16, .4, .4, .45, '#c9382c', g(.3)) for s in (-1, 1)]
    for y, z in ((-11.0, 3.0), (11.0, 2.4)): a.tube([(0, y, z - 1), (0, y, z + 1.6)], .04, '#dfe3e6', g(.5, 'smooth', .5), 4); a.box(-.02, .02, y + .05, y + 1.3, z + .75, z + 1.55, '#2b3f94', g(0, 'cloth'), '', 9); a.box(-.03, .03, y + .05, y + 1.3, z + .95, z + 1.35, '#cf2b36', g(0, 'cloth'), '', 9)

@model('ferry', ao=2.0, cut=2.4)
def ferry(a):
    hull(a, 15, 2.3, .8, '#7a5236', '#3f7a5c', 1.1); a.box(-1.05, 1.05, -4.4, 5.6, 2.5, 2.62, '#4f8a78', g(.2, 'sheet'))
    for y in (-4.2, -1.8, .6, 3.0, 5.4):
        for sx in (-1, 1): a.box(sx * .98 - .04, sx * .98 + .04, y - .04, y + .04, .6, 2.5, '#d9c9a0', g(.1, 'wood'), 'tb')
    for y in (-3, -1, 1, 3): a.box(-.9, .9, y - .2, y + .2, .95, 1.05, '#a07a50', g(.1, 'wood'))
    a.tube([(0, 6.8, .9), (.1, 8.8, .3), (.1, 10.2, -.3)], .05, '#5a5a5a', g(.3), 4); a.cbox(0, 6.4, .8, .5, .7, .5, '#3f4a50', g(.3))

@model('fisher', ao=1.5, cut=2.4)
def fisher(a):
    """a narrow fishing boat with its arched mat roof"""
    hull(a, 7.2, 1.35, .42, '#5f4a38', '#6f8a94', .75); n = 7 if a.near else 4; P = [(math.cos(math.pi * i / n) * .62, .4 + math.sin(math.pi * i / n) * .95) for i in range(n + 1)]
    for (x0, z0), (x1, z1) in zip(P, P[1:]): a.quad((x0, 1.6, z0), (x0, -.5, z0), (x1, -.5, z1), (x1, 1.6, z1), '#a98a5a', g(0, 'thatch')); a.quad((x0 * .94, -.5, z0 - .03), (x0 * .94, 1.6, z0 - .03), (x1 * .94, 1.6, z1 - .03), (x1 * .94, -.5, z1 - .03), '#6b5537', g(0, 'thatch'))
    a.tube([(0, 3.0, .5), (.1, 4.4, .15), (.1, 5.4, -.25)], .035, '#55585a', g(.3), 4)
    a.stack([(.2, 0), (.24, .3), (.2, .62), (.07, .7), (.11, .8), (.1, .95), (.3, .97), (.04, 1.12), (0, 1.13)], '#3f5a7a', g(), 7 if a.near else 4, 0, 2.5, .4)

@model('barge', ao=3.0, cut=4.0)
def barge(a):
    """a sand barge, deep in the water"""
    hull(a, 34, 7.4, 1.0, '#4f4a45', '#7a3b2c', .7); a.stack([(2.9, .3), (2.4, 1.2), (1.2, 2.5), (0, 3.0)], '#c2a475', g(0, 'thatch'), 9, 0, -7); a.stack([(3.0, .3), (2.2, 1.6), (0, 3.2)], '#b99a6a', g(0, 'thatch'), 9, 0, 0)
    a.box(-2.6, 2.6, 9, 14, .8, 3.4, '#e4dcc4', g(.1), 'b'); a.box(-2.9, 2.9, 8.6, 14.4, 3.4, 3.6, '#3f7a8a', g(.2)); a.box(-1.6, 1.6, 9.4, 12, 3.6, 5.6, '#efe6cf', g(.1), 'b'); a.box(-1.9, 1.9, 9.1, 12.3, 5.6, 5.8, '#3f7a8a', g(.2)); a.box(-1.4, 1.4, 9.33, 9.4, 4.4, 5.3, '#33454c', g(.6), 'k')
