"""monuments.py — Independence Monument, Wat Phnom, Central Market, National Museum, Wat Ounalom, the memorial in the park and the
shrine of Yeay Penh (docs/cambodia/phnompenh.md 2.9 to 2.17)"""
import math
from build import model
from arch import *
from palace import leaf, spire, barge, gabled, stupa, rings
STONE = g(0.06, 'rock')


def hood(a, x, y, z, w, h, c, m=g(0.1), rz=0.0, big=False, back=True):
    """the round fan of a seven-headed naga, looking to -y"""
    with a.at((x, y, z), rz):
        n = 7 if a.near else 3; pts = [(-.16, 0), (.16, 0)]; ctr = (0, .52)
        for i in range(n):  # one scallop a head
            t0 = math.radians(-38 + 256 * i / n); t1 = math.radians(-38 + 256 * (i + 1) / n); tm = (t0 + t1) / 2
            for t, r in ((t0, .44), (tm, .52)): pts.append((math.cos(t) * r * .98, ctr[1] + math.sin(t) * r * .95))
        P = [(u * w, v * h) for u, v in pts]; o = a.verts([(u, 0, v) for u, v in P] + [(0, -.22 * w, .42 * h), (0, .16 * w, .4 * h)]); k = len(P)
        for i in range(k):
            a.face((o + i, o + (i + 1) % k, o + k), c, m)
            if back: a.face((o + (i + 1) % k, o + i, o + k + 1), c, m)
        if big and a.near:  # heads and necks
            for i in range(n):
                t = math.radians(-38 + 256 * (i + .5) / n); r = .4; u, v = math.cos(t) * r * w, (ctr[1] + math.sin(t) * r) * h; q = .085 * w * (1.35 if i == 3 else 1)
                a.tube([(0, -.2 * w, .3 * h), (u * .55, -.24 * w, .36 * h + (v - .36 * h) * .5), (u, -.12 * w, v)], [.05 * w, .06 * w, .05 * w], c, m, 5)
                a.stack([(q * .5, -q), (q, -q * .2), (q * .9, q * .5), (0, q * 1.3)], c, m, 6, u, -.17 * w, v); a.stack([(q * .55, 0), (q * .3, q * .5), (0, q * .6)], c, m, 5, u, -.17 * w - q * .8, v - q * .3)

def lion(a, x, y, z, s, c, m=STONE, rz=0.0):
    """a seated guardian lion, chest out, looking to -y"""
    with a.at((x, y, z), rz, s):
        n = 8 if a.near else 5
        a.tube([(0, .42, .3), (0, .3, .62), (0, .02, 1.12), (0, -.1, 1.45)], [.36, .38, .34, .24], c, m, n); a.tube([(0, .62, .02), (0, .55, .4), (0, .36, .6)], [.34, .36, .2], c, m, n)
        for sx in (-1, 1):
            a.tube([(sx * .2, -.3, 0), (sx * .2, -.26, .5), (sx * .19, -.12, 1.0)], [.11, .1, .15], c, m, 5); a.box(sx * .2 - .13, sx * .2 + .13, -.5, -.16, 0, .13, c, m, 'b'); a.tube([(sx * .34, .1, .08), (sx * .36, .42, .34), (sx * .3, .6, .2)], [.12, .2, .16], c, m, 5)
        a.stack([(.26, -.32), (.38, -.12), (.4, .1), (.3, .32), (0, .46)], c, m, n, 0, -.12, 1.62); a.box(-.2, .2, -.56, -.2, 1.42, 1.66, c, m)
        for sx in (-1, 1): a.stack([(.09, 0), (0, .2)], c, m, 4, sx * .24, -.1, 1.9)


@model('monument', ao=5.0, cut=2.4, dark=.34)
def monument(a):
    C, D, T = '#80584d', '#6a473e', '#8d665a'; P = 'redent' if a.near else 'redent1'; R = g(0.05, 'blocks')
    a.stack([(13.2, 0), (13.2, .5), (12.8, .6), (12.6, 1.5), (13.0, 1.6), (13.0, 1.85)], C, R, P, smooth=False); a.stack([(10.8, 1.85), (10.6, 2.9), (11.0, 3.0), (11.0, 3.25)], D, R, P, smooth=False); a.stack([(8.4, 3.25), (8.2, 4.1), (8.6, 4.2), (8.6, 4.4)], C, R, P, smooth=False)
    def quarter():
        n = 11 if a.near else 4
        for i in range(n): a.box(-2.6, 2.6, -14.4 + i * 6.6 / n, -7.5, 4.4 * i / n, 4.4 * (i + 1) / n, '#8c8b88', g(.05), 'kb')
        for sx in (-1, 1): a.box(sx * 3.1 - .5, sx * 3.1 + .5, -14.2, -8, 0, 2.2, C, R, 'b'); a.box(sx * 3.1 - .45, sx * 3.1 + .45, -11, -8, 2.2, 4.4, C, R, 'b')
        for x1, y0 in ((3.3, -5.55), (4.3, -4.9), (4.9, -4.3), (5.55, -3.3)): a.box(1.5, x1, y0, -1.5, 4.4, 12.6, C, R, 'tb')  # a corner pier, stepped back three times
        a.box(1.3, 1.5, -5.75, -5.0, 4.4, 12.3, T, R, 'tb'); a.box(-1.5, -1.3, -5.75, -5.0, 4.4, 12.3, T, R, 'tb')
        a.extrude([(-2.5, 12.0), (2.5, 12.0), (2.2, 13.2), (1.2, 14.0), (0, 15.2), (-1.2, 14.0), (-2.2, 13.2)], -5.95, -5.5, T, R)
        if a.near: a.extrude([(-1.6, 12.3), (1.6, 12.3), (1.0, 13.3), (0, 14.4), (-1.0, 13.3)], -6.1, -5.95, D, R); hood(a, -2.4, -5.9, 12.1, 1.3, 1.5, T); hood(a, 2.4, -5.9, 12.1, 1.3, 1.5, T)
        a.poly([(-5.5, -5.5, 12.62), (5.5, -5.5, 12.62), (0, 0, 12.62)][::-1], '#5e3931')
        for i, (r, z) in enumerate(((7.3, 18.9), (6.4, 24.2), (5.4, 28.3), (4.35, 31.4), (3.2, 33.2))):  # a naga at every step of every corner
            h = 1.62 - i * .15; w = h * .9
            for u, v in (((-.28, 1), (.28, 1), (0, 1)) if a.near else ((0, 1),)): hood(a, u * r, -v * r * .97, z - .05, w, h, T)
            for u, v in ((.56, 1), (.74, .84), (.84, .74), (1, .56)) if a.near else ((.8, .8),): hood(a, u * r * .97, -v * r * .97, z - .05, w, h, T, rz=math.radians(45 if u + v < 1.7 and u + v > 1.5 else 0 if v > u else 90))
    a.turn(4, quarter)
    a.stack([(5.6, 12.5), (5.6, 13.9), (6.0, 14.2), (6.4, 14.7), (6.4, 15.1)], C, R, P, smooth=False)
    a.stack([(5.7, 15.1), (5.6, 16.6), (5.9, 16.8), (5.9, 17.1), (6.5, 17.5, D), (6.5, 17.8, C), (7.3, 18.4), (7.3, 18.9)], C, R, P, smooth=False)
    for r, z0, r1, z1 in ((4.95, 18.9, 6.4, 24.2), (4.1, 24.2, 5.4, 28.3), (3.25, 28.3, 4.35, 31.4), (2.3, 31.4, 3.2, 33.2)):
        h = z1 - z0; a.stack([(r * 1.06, z0), (r * 1.06, z0 + h * .1), (r, z0 + h * .14), (r * .98, z0 + h * .55), (r * 1.06, z0 + h * .6), (r * 1.06, z0 + h * .67), (r1 * .92, z0 + h * .74, D), (r1 * .92, z0 + h * .8, C), (r1, z0 + h * .9), (r1, z1)], C, R, P, smooth=False)
        if a.near:
            def dentil(r=r1 * .955, z=z0 + h * .75, h=h):
                for i in range(9): u = (-.5 + i / 8) * 1.04; a.cbox(u * r, -r, z, r * .06, r * .06, h * .07, T, R, 'b')
            a.turn(4, dentil)
    n = 16 if a.near else 8
    a.stack([(1.7, 33.2), (2.25, 33.55), (1.95, 34.0), (1.3, 34.3), (1.65, 34.65), (1.4, 35.15), (.9, 35.4), (1.15, 35.75), (.95, 36.2), (.55, 36.45), (.7, 36.8), (.5, 37.3), (.2, 37.6), (0, 38.7)], C, R, n)  # the lotus bud: ever smaller rings
    if a.near:
        def ribs():
            for i in range(4): t = math.radians(22.5 * i); a.beam((math.cos(t) * 2.2, math.sin(t) * 2.2, 33.5), (math.cos(t) * 1.5, math.sin(t) * 1.5, 34.4), .3, .3, T, R)
        a.turn(4, ribs)


# ---- Wat Phnom. The hill is ground (plan.js); this stands on it, with the foot of the east stair at y = -31 on street level.
TOP = 14.0
@model('watphnom', ao=6.0, cut=2.2)
def watphnom(a):
    W, S, M_, CR = '#e6e6dc', '#c9cbc0', '#7a3632', '#e8cbb4'; n = 24 if a.near else 10; Q = 'redent' if a.near else 'square'
    # the stupa: slim, concave shoulders, off-white with grey stains
    a.stack([(7.4, TOP - 1.5), (7.4, TOP + .6), (7.1, TOP + .7), (6.6, TOP + 1.7), (6.9, TOP + 1.8), (6.9, TOP + 2.1)], S, g(), Q, smooth=False); a.stack([(5.9, 0), (5.7, 1.0), (6.0, 1.1), (6.0, 1.4), (5.0, 1.4), (4.8, 2.3), (5.1, 2.4), (5.1, 2.7)], W, g(), Q, 0, 0, TOP + 2.1, smooth=False)
    z = TOP + 4.8; a.stack([(4.5, 0), (4.6, .25), (4.3, .5), (4.05, .55, S), (4.2, .8, W), (3.9, 1.1), (3.55, 1.2, S), (3.75, 1.5, W), (3.35, 1.8), (3.0, 2.6), (2.8, 3.6), (2.7, 4.8), (2.55, 5.8), (2.2, 6.6), (1.75, 7.1), (1.5, 7.3)], W, g(), n, z=z)
    if a.near: a.stack([(2.86, 3.9), (2.95, 4.05), (2.82, 4.2)], S, g(), n, z=z)
    a.stack([(1.5, 0), (1.5, .8), (1.75, .95), (1.2, 1.15)], W, g(), 'square', z=z + 7.2); prof = []; k = 9 if a.near else 4
    for i in range(k): q = i / k; r = 1.35 * (1 - q) + .22; prof += [(r, 5.4 * q), (r * 1.06, 5.4 * (q + .35 / k)), (r * .8, 5.4 * (q + .6 / k))]
    a.stack(prof + [(.24, 5.4), (.3, 5.7), (.14, 6.2), (.08, 8.0), (0, 9.4)], W, g(), 12 if a.near else 6, z=z + 8.3)
    # small stupas on the terrace
    for x, y in ((6.6, 4.5), (-6.6, 4.5)): stupa(a, x, y, TOP - .5, 7.5, S, S)
    # the temple gable at the head of the stair
    with a.at((0, -4.6, TOP - .4), rz=-math.pi / 2): gabled(a, -1, 4.6, 2.9, 4.6, 4.4, '#8a5a4a', over=.9, skirt=1.3, rim=.3)
    a.box(-3.2, 3.2, -8.6, -3.5, TOP - .6, TOP + 4.4, CR, skip='tb'); a.box(-1.0, 1.0, -8.7, -8.6, TOP - .2, TOP + 3.0, '#4a2a24', g(.2), 'kb')
    for sx in (-1, 1):
        a.stack([(.26, 0), (.22, .3), (.2, 4.0), (.36, 4.6)], '#efe2cc', g(.1), 8 if a.near else 4, sx * 2.6, -9.0, TOP - .4); a.tube([(sx * 4.6, -10.2, TOP - 2.5), (sx * 4.6, -10.2, TOP + 9)], .09, '#e8e4d8', g(.2), 5)  # poles with long narrow banners
        for i, c in enumerate(('#d23a34', '#f0b92e', '#2f62b8', '#f4f1ea', '#d8742a', '#3f8a4c')): a.box(sx * 4.6 - .22, sx * 4.6 + .22, -10.33, -10.29, TOP + 7.6 - i * .95, TOP + 8.5 - i * .95, c, g(0, 'cloth'), 'lrtb')
    # the stair with its nagas
    y0, y1, z1 = -31.0, -10.4, TOP - .5; ns = 40 if a.near else 9; hw = 2.6; Z = lambda y: max(0, (y - y0) / (y1 - y0)) * z1
    for i in range(ns):
        ya = y0 + (y1 - y0) * i / ns; yb = y0 + (y1 - y0) * (i + 1) / ns; za, zb = z1 * i / ns, z1 * (i + 1) / ns; c = '#8c6750' if i % 2 else '#83604b'
        a.quad((-hw, ya, za), (hw, ya, za), (hw, ya, zb), (-hw, ya, zb), '#6e4d3b', g(0, 'brick'), 3); a.quad((-hw, ya, zb), (hw, ya, zb), (hw, yb, zb), (-hw, yb, zb), c, g(0, 'brick'), 3)
    a.box(-5.6, 5.6, y0 - 2.6, y0, -.4, .22, '#83604b', g(0, 'brick'), 'kb'); a.box(-4.6, 4.6, y0 - 1.4, y0, .22, .42, '#8c6750', g(0, 'brick'), 'kb')
    def side():
        x = hw + .55; L = 7 if a.near else 2
        for i in range(L):  # the maroon walls, in level steps
            ya, yb = y0 + .6 + (y1 - y0) * i / L, y0 + .6 + (y1 - y0) * (i + 1) / L; a.quad((x - .5, yb, Z(yb) - 3), (x - .5, ya, Z(ya) - 3), (x - .5, ya, Z(ya) + .75), (x - .5, yb, Z(yb) + .75), M_, g(.1)); a.quad((x + .5, ya, Z(ya) - 3), (x + .5, yb, Z(yb) - 3), (x + .5, yb, Z(yb) + .75), (x + .5, ya, Z(ya) + .75), M_, g(.1)); a.quad((x - .5, ya, Z(ya) + .75), (x + .5, ya, Z(ya) + .75), (x + .5, yb, Z(yb) + .75), (x - .5, yb, Z(yb) + .75), '#8c4640', g(.1))
        a.cbox(x, y0 - .4, 0, 1.9, 2.0, 1.5, M_, g(.1), 'b'); a.cbox(x, y0 - .4, 1.5, 2.15, 2.25, .22, '#8c4640', g(.1)); a.cbox(x, y0 - .4, 0, 2.15, 2.25, .3, '#8c4640', g(.1), 'b')
        hood(a, x, y0 - .8, 1.7, 2.7, 3.7, CR, big=True)
        p = [(x, y0 - .4, 2.6), (x, y0 + .3, 2.1), (x, y0 + 1.4, Z(y0 + 1.4) + 1.35)] + [(x, y0 + q, Z(y0 + q) + 1.15) for q in (3, 5, 7, 8.4)] + [(x, y0 + 9.2, Z(y0 + 9.2) + 1.9), (x, y0 + 9.5, Z(y0 + 9.5) + 3.0), (x - .12, y0 + 9.2, Z(y0 + 9.2) + 4.1), (x - .1, y0 + 9.5, Z(y0 + 9.5) + 4.9)]
        a.tube(p, [.5, .56, .52, .46, .46, .44, .42, .38, .3, .2, .05], CR, g(.1), 10 if a.near else 5)
        a.cbox(x, y0 + 9.3, Z(y0 + 9.3) - 1, 1.5, 1.6, 2.4, M_, g(.1), 'b')
        for q, h in ((11.4, 0), (14.6, 1), (17.6, 1)):  # guardians, then lions, on stepped plinths
            zz = Z(y0 + q) + .5; a.cbox(x, y0 + q, zz - 2, 1.3, 1.4, 3.0, M_, g(.1), 'b'); a.cbox(x, y0 + q, zz + 1.0, 1.5, 1.6, .16, '#8c4640', g(.1))
            if h: lion(a, x, y0 + q, zz + 1.16, 1.05, CR, g(.1))
            else: a.stack([(.34, 0), (.3, .5), (.36, 1.0), (.42, 1.45), (.16, 1.62), (.2, 1.8), (.17, 2.05), (.1, 2.2), (0, 2.55)], CR, g(.1), 8 if a.near else 5, x, y0 + q, zz + 1.16)
        if a.near: a.stack([(.5, 0), (.62, .5), (.7, .62)], '#8a3b34', g(.2), 10, x + 2.4, y0 - 1.2, 0); a.stack([(.66, .6), (.8, 1.1), (.5, 1.7), (0, 1.9)], '#4f7a36', g(0, 'cloth'), 7, x + 2.4, y0 - 1.2, 0)
    a.both(side)


@model('market', ao=5.0, cut=2.4)
def market(a):
    """the Central Market at 0.6 of its size: a stepped dome on eight ribs, four arms set as an X, the entrance between two of them"""
    B, S, D, W = '#f3dfa4', '#f1ead2', '#51575a', g(.08)
    def slats(x0, x1, y, z0, z1, n):  # lattice windows: dark slits
        if a.near:
            for i in range(n): x = x0 + (x1 - x0) * (i + .5) / n; w = (x1 - x0) / n * .3; a.box(x - w, x + w, y - .02, y, z0, z1, D, g(.2), 'lrtbk')
        else: a.box(x0, x1, y - .02, y, z0, z1, '#a19d8e', W, 'lrtbk')
    O = 8; a.stack([(14.2, 0), (14.2, 6.0), (14.8, 6.2), (14.8, 6.7), (13.2, 6.7), (13.0, 7.4)], B, W, 'oct', smooth=False)
    a.stack([(12.6, 7.2), (12.1, 9.6), (11.0, 12.1), (9.4, 14.3), (7.4, 16.2), (5.4, 17.6), (4.2, 18.2)], S, W, 'oct', smooth=False); a.stack([(4.4, 18.0), (4.4, 19.0), (4.7, 19.1), (4.7, 19.5), (3.2, 20.1), (0, 20.5)], B, W, 20 if a.near else 8); a.tube([(0, 0, 20.3), (0, 0, 24.5)], .08, '#d9dad6', W, 4)
    def rib():
        R = [(13.7, 7.3, 3.6), (12.5, 9.7, 3.2), (11.1, 12.0, 2.8), (9.4, 14.0, 2.4), (7.5, 15.8, 2.1), (5.7, 17.3, 1.8)]  # higher than it is, so that the dome shows over the front from the street
        for r, z, w in R: a.box(-w / 2, w / 2, -r, -r + 3.2, z - 2.3, z + .1, B, W, 'kb'); a.box(-w / 2 - .12, w / 2 + .12, -r - .12, -r + 3.2, z + .1, z + .32, '#ffffff', W, 'kb'); slats(-w * .4, w * .4, -r, z - 1.7, z - .25, 5)
    def two():
        with a.at(rz=math.pi / 8): rib()
        with a.at(rz=-math.pi / 8): rib()
    a.turn(4, two)
    def arm():
        with a.at(rz=math.pi / 4):
            for i, (w, h0, h1, L) in enumerate(((6.6, 0, 4.0, 42), (4.8, 4.0, 5.9, 39.5), (3.0, 5.9, 7.6, 37))):
                n = 8 if a.near else 4; end = [(-w * math.cos(math.pi * j / n), -L + w - w * math.sin(math.pi * j / n)) for j in range(n + 1)]; pts = [(-w, -10)] + end + [(w, -10)]
                for (ax, ay), (bx, by) in zip(pts, pts[1:]):
                    a.quad((ax, ay, h0), (bx, by, h0), (bx, by, h1), (ax, ay, h1), B, W, 5)
                    if a.near or abs(ax) == w: 
                        t = V((bx - ax, by - ay, 0)); l = t.length; t /= l; no = V((t.y, -t.x, 0)) * .03; q = max(1, int(l / 1.1)) if a.near else 1
                        for j in range(q): p0 = V((ax, ay, 0)) + t * (l * (j + .22) / q) + no; p1 = V((ax, ay, 0)) + t * (l * (j + .78) / q) + no; z0, z1 = h0 + (h1 - h0) * .42, h0 + (h1 - h0) * .8; a.poly([(p0.x, p0.y, z0), (p1.x, p1.y, z0), (p1.x, p1.y, z1), (p0.x, p0.y, z1)], D if a.near else '#a19d8e', g(.2))
                o = .35; roof = [(ax * (1 + o / w), (ay if ay == -10 else (ay + L - w) * (1 + o / w) - L + w)) for ax, ay in pts]; a.poly([(x, y, h1 + .22) for x, y in roof], S, W); a.poly([(x, y, h1) for x, y in reversed(roof)], '#d8ceb4', W)
                for (ax, ay), (bx, by) in zip(roof, roof[1:]): a.poly([(ax, ay, h1), (bx, by, h1), (bx, by, h1 + .22), (ax, ay, h1 + .22)], '#ffffff', W)
        # low sheds between the arms
        for sx in (-1, 1): a.panel((sx * 14 - 5.5, -33, 3.1), (sx * 14 + 5.5, -33, 3.1), (sx * 7 + 3.5, -18, 4.2), (sx * 7 - 3.5, -18, 4.2), field='#8d9496', rim=.3, m=g(.2, 'sheet'), green='#325b5c', blue='#3f8f9a')
        for x in (-18.5, -13.5, -8.8, 8.8, 13.5, 18.5): a.box(x - .1, x + .1, -32.8, -32.6, 0, 3.1, '#5f6a6a', skip='tb')
    a.turn(4, arm)
    # the entrance: tall pilasters, white zigzag lattice in 3 x 3 panels, thin canopy. The letters are put on in the game.
    F = -18.4; a.box(-7.4, 7.4, F, -10, 0, 11.0, B, W, 'b'); a.box(-8.2, 8.2, F + .5, -10, 0, 9.6, B, W, 'b'); a.box(-10.4, 10.4, F + 1.4, -10, 0, 7.6, B, W, 'b'); a.box(-7.7, 7.7, F - .2, -10, 11.0, 11.35, '#ffffff', W); a.box(-6.6, 6.6, F + .3, -10, 11.35, 11.9, B, W)
    for x in (-7.0, -5.0, -1.75, 1.75, 5.0, 7.0): a.box(x - .28, x + .28, F - .5, F, 0, 11.6, '#f6eed8', W, 'kb')
    for i in range(3):
        for j in range(3):
            x, z = (-3.35, 0, 3.35)[i], 4.4 + j * 2.1; w = 1.2; a.box(x - w, x + w, F - .08, F, z, z + 1.8, '#a09a8a', g(.1), 'kb')
            if a.near:
                for q in range(4):
                    for r in range(3): u = x - w + (q + .5) * w / 2; v = z + r * .6; a.poly([(u - w / 4, F - .12, v), (u, F - .12, v + .34), (u, F - .12, v + .58), (u - w / 4, F - .12, v + .24)], '#ffffff', W); a.poly([(u, F - .12, v + .34), (u + w / 4, F - .12, v), (u + w / 4, F - .12, v + .24), (u, F - .12, v + .58)], '#ffffff', W)
            else: a.box(x - w, x + w, F - .12, F - .08, z + .2, z + 1.6, '#cfcaba', W, 'kbt')
    a.box(-8.6, 8.6, F - 3.0, F, 3.55, 3.8, '#f6eed8', W); a.box(-8.6, 8.6, F - 3.05, F - 3.0, 3.5, 3.85, '#2077a2', W)
    for x in (-3.4, 0, 3.4): a.box(x - 1.3, x + 1.3, F - .1, F, 0, 3.4, '#33302c', g(.2), 'kb')


@model('museum', ao=5.0, cut=2.2)
def museum(a):
    R, R2, T, K, TR = '#b5543a', '#9a452f', '#d08458', '#96402a', g(.08)
    kw = dict(green=K, blue='#d9a07c'); a.box(-17.4, 17.4, -8, 9, 0, 2.2, R, TR, 'b'); a.box(-17.7, 17.7, -8.3, 9, 0, .5, R2, TR, 'b'); a.box(-17.7, 17.7, -8.3, 9, 1.9, 2.2, R2, TR, 'b'); a.box(-16, 16, -5.2, 7, 2.2, 7.4, R2, TR, 'tb')
    n = 8 if a.near else 3
    for i in range(n): a.box(-2.2, 2.2, -11.6 + i * 3.6 / n, -8, 2.2 * i / n, 2.2 * (i + 1) / n, '#9a9790', g(.05), 'kb')
    def side():
        for x in (6.6, 9.8, 13.0, 16.2): a.cbox(x, -7.2, 2.2, .6, .6, 4.9, R, TR, 'tb'); a.cbox(x, -7.2, 2.2, .9, .9, .4, R2, TR, 'b'); a.cbox(x, -7.2, 6.6, .9, .9, .5, R2, TR)
        if a.near: a.rail((5.6, -8, 2.2), (17.2, -8, 2.2), .9, R, R2, .42, 3.2, .16, TR)
        for x in (8.2, 11.4, 14.6): a.box(x - .6, x + .6, -5.3, -5.2, 2.8, 6.0, '#3d2620', g(.2), 'k')
        # long side roof with its skirt, horns at the end
        for sy in (1, -1):
            for y0, z0, y1, z1, x1 in ((8.4, 7.0, 4.4, 8.4, 18.2), (4.6, 8.2, 0, 11.4, 17.0)):
                A, B, C, D = (0, -y0 * sy, z0), (x1, -y0 * sy, z0), (x1, -y1 * sy, z1), (0, -y1 * sy, z1); a.panel(*((A, B, C, D) if sy > 0 else (B, A, D, C)), field=T, rim=.34, **kw); a.quad(*((A, D, C, B) if sy > 0 else (B, C, D, A)), '#7d4030')
            barge(a, (17.1, -4.7 * sy, 8.2), (17.1, 0, 11.6), K, .2, .36); a.flame(17.1, -4.7 * sy, 8.2, 1.1, K)
        with a.at((17.0, 0, 0), math.pi / 2): a.carve([(-4.2, 8.4), (4.2, 8.4), (0, 11.0)], R, R2, .5, y=0, m=TR)
        a.horn(17.2, 0, 11.6, 1, 0, 2.0, .13, K); a.horn(10.4, 0, 11.5, 1, 0, 1.5, .1, K); a.beam((0, 0, 11.3), (17.1, 0, 11.3), .3, .34, K, TR)
        for x in (1.5, 4.3): a.cbox(x, -10.2, 2.2, .85, .85, 6.4, R, TR, 'tb'); a.cbox(x, -10.2, 2.2, 1.2, 1.2, .5, R2, TR, 'b'); a.cbox(x, -10.2, 8.1, 1.2, 1.2, .5, R2, TR)
        # the steep centre gable over the porch
        Y = -11.0; A, B, C, D = (5.4, Y, 8.6), (5.4, 0, 8.6), (0, 0, 14.0), (0, Y, 14.0); a.panel(A, B, C, D, field=T, rim=.4, **kw); barge(a, (5.6, Y - .1, 8.5), (0, Y - .1, 14.1), K, .3, .5); a.flame(5.7, Y - .1, 8.6, 1.5, K); a.quad((5.4, Y, 8.5), (0, Y, 13.8), (0, 0, 13.8), (5.4, 0, 8.5), '#7d4030')
        A, B, C, D = (6.6, Y - .6, 7.6), (6.6, -5, 7.6), (5.0, -5, 8.7), (5.0, Y, 8.7); a.panel(A, B, C, D, field=T, rim=.24, **kw); a.flame(6.7, Y - .6, 7.6, 1.2, K); a.horn(5.8, Y - .1, 8.6, 1, 0, 1.4, .1, K)
        lion(a, 4.6, -12.6, .9, .95, R, TR); a.cbox(4.6, -12.5, 0, 1.3, 1.6, .9, R2, TR, 'b')
    a.both(side); Y = -11.0
    a.carve([(-5.0, 8.7), (5.0, 8.7), (0, 13.4)], '#b86650', R2, .46, y=Y + .02, m=TR); a.box(-5.4, 5.4, Y - .1, Y + .6, 8.3, 8.7, R2, TR); a.stack([(.7, 0), (.95, .7), (.6, 1.8), (0, 2.7)], '#c07058', TR, 8, 0, Y, 9.4)
    a.box(-4.8, 4.8, -10.6, -9.8, 7.5, 8.3, R, TR); a.box(-1.1, 1.1, -5.4, -5.2, 2.2, 6.6, '#2f1d18', g(.2), 'kb'); a.horn(0, Y - .1, 14.2, 0, -1, 1.7, .13, K); a.beam((0, Y - .1, 13.9), (0, 0, 13.9), .3, .34, K, TR)
    spire(a, 0, 0, 13.4, 6.4, 1.9, 4, K, fine=False)


@model('ounalom', ao=5.0, cut=2.2)
def ounalom(a):
    """Wat Ounalom from the quay (2.16): leaf-shaped gate in a low wall, the big orange roof with grey-green gable boards, a dark stupa"""
    Y, GG, TC, W = '#efca74', '#6f9088', '#c0603e', g(.08)
    # the hall, long side to the street
    with a.at((0, 9, 0)):
        a.box(-9, 9, -5, 5, 0, 3.2, '#f0e4c8', W, 'b'); a.box(-8.6, 8.6, -4.6, 4.6, 3.2, 7.6, Y, W, 'tb'); a.box(-9.8, 9.8, -6.4, -4.6, 3.0, 3.25, '#e9b95c', W); a.rail((-9.7, -6.3, 3.25), (9.7, -6.3, 3.25), .9, '#d9e4dc', GG, .5, 3.2)
        for i in range(8):
            x = -7.7 + i * 2.2; a.box(x - .42, x + .42, -4.72, -4.6, 3.6, 5.9, '#4a3428', g(.3), 'kb'); a.extrude([(x - .62, 5.9), (x + .62, 5.9), (x + .42, 6.4), (x, 7.3), (x - .42, 6.4)], -4.85, -4.6, GOLD, AU); a.box(x - .6, x - .42, -4.8, -4.6, 3.5, 5.9, GOLD, AU, 'k'); a.box(x + .42, x + .6, -4.8, -4.6, 3.5, 5.9, GOLD, AU, 'k')
            a.cbox(x + 1.1, -6.1, 3.25, .3, .3, 4.4, '#8a4a2c', W, 'tb'); a.box(x - .5, x + .5, -5.12, -5, .3, 2.6, '#5a4636', W, 'k')
        def half():
            for x1, d in ((6.6, 0), (9.6, .7)):
                for sy in (1, -1):
                    for y0, z0, y1, z1 in ((6.9, 7.3, 4.2, 8.6), (4.4, 8.4, 0, 12.6)):
                        A, B, C, D = (0, -y0 * sy, z0 - d), (x1, -y0 * sy, z0 - d), (x1, -y1 * sy, z1 - d), (0, -y1 * sy, z1 - d); a.panel(*((A, B, C, D) if sy > 0 else (B, A, D, C)), field='#d5703c', rim=.34, green='#c98a3c', blue='#8a4a2c'); a.quad(*((A, D, C, B) if sy > 0 else (B, C, D, A)), '#e8d4a4')
                    barge(a, (x1 + .1, -4.5 * sy, 8.4 - d), (x1 + .1, 0, 12.8 - d), GG, .26, .5); a.flame(x1 + .1, -4.6 * sy, 8.4 - d, 1.3, GG); a.beam((x1, -6.9 * sy, 7.3 - d), (x1, -4.2 * sy, 8.6 - d), .24, .34, GG); a.flame(x1 + .1, -7.0 * sy, 7.2 - d, 1.1, GG)
                a.horn(x1 + .1, 0, 12.8 - d, 1, 0, 2.6, .15, GG)
            with a.at((9.6, 0, 0), math.pi / 2): a.carve([(-4, 7.9), (4, 7.9), (0, 11.4)], GOLD, '#8a5a2a', .5, y=0)
            a.beam((0, 0, 12.5), (9.7, 0, 11.8), .3, .4, GG)
        with a.tagged('_m'): half()
        with a.tagged(None), a.at(mirror=True): half()
    # the dark old stupa at the back
    a.stack([(2.6, 0), (2.6, 1.2), (2.2, 1.3), (2.2, 5.0), (2.6, 5.2), (1.9, 5.6), (1.9, 7.0), (2.2, 7.2), (1.4, 7.6), (1.2, 9.2), (.5, 10.4), (.2, 12.2), (0, 13.6)], '#6f706a', STONE, 'redent' if a.near else 'square', 14.5, 13, 0, smooth=False)
    # the wall and the gate
    def wall():
        a.box(2.2, 16, -4.2, -3.8, 0, 1.5, '#f0e4c8', W, 'b'); a.box(2.2, 16, -4.3, -3.7, 1.5, 1.7, TC, W)
        for i in range(12 if a.near else 0): x = 2.9 + i * 1.1; a.stack([(.2, 0), (.26, .16), (.1, .4), (0, .6)], GOLD2, AU, 5, x, -4, 1.7)
        a.cbox(1.75, -4, 0, .9, 1.1, 5.0, TC, W, 'b'); a.cbox(1.75, -4, 5.0, 1.2, 1.4, .4, GOLD, AU); a.cbox(1.75, -4, 0, 1.2, 1.4, .6, GOLD, AU, 'b'); hood(a, 2.5, -4.3, 5.3, 1.3, 1.7, GOLD2, AU)
    a.both(wall)
    a.extrude([(-2.4, 5.2), (2.4, 5.2), (2.6, 6.0), (1.9, 7.2), (1.0, 8.2), (0, 9.9), (-1.0, 8.2), (-1.9, 7.2), (-2.6, 6.0)], -4.4, -3.6, TC, W, side=GOLD, back=True); a.carve([(-1.7, 5.7), (1.7, 5.7), (1.2, 7.0), (0, 8.8), (-1.2, 7.0)], y=-4.44, cell=.4); a.box(-1.3, 1.3, -4.3, -3.7, 4.6, 5.2, GOLD, AU)


@model('memorial', ao=4.0, cut=2.0)
def memorial(a):
    """the memorial in the park: four pillars, a roof of narrow steps, a calm dark figure under it (2.12)"""
    BR, TC, AU2 = '#6b4a40', '#c06a4c', '#e0a83c'
    a.stack([(8.2, 0), (8.2, .5), (7.4, .5), (7.4, 1.1), (6.6, 1.1), (6.6, 1.9), (6.9, 2.0), (6.9, 2.2)], '#7d4a40', g(.15), 'square', smooth=False)
    def q():
        for i in range(6 if a.near else 2): n = 6 if a.near else 2; a.box(-2.2, 2.2, -9.6 + i * 3.0 / n, -6.5, 2.2 * i / n, 2.2 * (i + 1) / n, '#8c5a4e', g(.1), 'kb')
        a.cbox(3.9, -3.9, 2.2, 1.25, 1.25, 7.4, BR, g(.2), 'tb'); a.cbox(3.9, -3.9, 2.2, 1.6, 1.6, .7, AU2, AU, 'b'); a.cbox(3.9, -3.9, 9.0, 1.7, 1.7, .7, AU2, AU); a.cbox(3.9, -3.9, 8.2, 1.4, 1.4, .24, AU2, AU)
        a.carve([(-3.2, 9.7), (3.2, 9.7), (3.2, 10.4), (-3.2, 10.4)], y=-4.3, cell=.4)
        for i, (r, z) in enumerate(((5.7, 11.3), (4.5, 13.0), (3.5, 14.6), (2.6, 16.0))): a.flame(r, -r, z - .35, 1.2 - i * .16); a.stack([(.5 - i * .06, 0), (.62 - i * .06, .4), (0, 1.7 - i * .2)], AU2, AU, 4, 0, -r * .96, z - .3, smooth=False)
    a.turn(4, q); r, z = 5.7, 10.4; a.stack([(4.6, 9.7), (4.6, 10.4)], '#7d4a40', g(.15), 'square', smooth=False)
    for i in range(7):
        r1 = r * .8; a.stack([(r, 0, AU2), (r, .22), (r * .97, .26, TC), (r1 * 1.02, 1.05), (r1, 1.1, AU2), (r1 * .92, 1.5 - i * .06)], TC, g(.25), 'square', 0, 0, z, smooth=False); z += 1.5 - i * .06; r = r1 * .98
    prof = []; [prof.extend([(.95 * (1 - i / 8) + .1, i * .62), (1.12 * (1 - i / 8) + .1, i * .62 + .24)]) for i in range(8)]; a.stack(prof + [(.07, 5.4), (0, 7.2)], AU2, AU, 10 if a.near else 6, 0, 0, z)
    a.cbox(0, 0, 2.2, 2.4, 2.4, 1.5, '#8a8078', g(.2), 'b'); a.stack([(.5, 0), (.44, 1.6), (.55, 2.6), (.6, 3.4), (.2, 3.72), (.26, 3.95), (.27, 4.25), (.12, 4.5), (0, 4.55)], '#3d342d', g(.35, 'smooth', .4), 10 if a.near else 6, 0, 0, 3.7)  # no face, no detail: a silhouette


@model('yeaypenh', ao=3.0, cut=1.6)
def yeaypenh(a):
    """the open stone shrine of Yeay Penh (2.17): stepped base with a stair, four pillars, leaf gables, a tiered top and a ringed needle"""
    S, S2, Q = '#c4b59c', '#b09f86', 'redent' if a.near else 'square'
    a.stack([(3.6, 0), (3.6, .35), (3.3, .45), (3.3, 1.0), (3.5, 1.1), (3.5, 1.3)], S, STONE, Q, smooth=False); a.stack([(2.7, 1.3), (2.5, 1.5), (2.5, 2.1), (2.7, 2.25), (2.7, 2.45)], S, STONE, Q, smooth=False)
    n = 12 if a.near else 4
    for i in range(n): a.box(-.95, .95, -4.6 + i * 2.4 / n, -2.2, 2.45 * i / n, 2.45 * (i + 1) / n, S2, STONE, 'kb')
    def q():
        a.cbox(1.35, -1.35, 2.45, .5, .5, 3.1, S, STONE, 'tb'); a.cbox(1.2, -1.42, 2.45, .3, .5, 3.1, S2, STONE, 'tb'); a.cbox(1.35, -1.35, 2.45, .72, .72, .35, S2, STONE, 'b'); a.cbox(1.35, -1.35, 5.2, .74, .74, .35, S2, STONE)
        a.extrude([(-1.35, 5.7), (1.35, 5.7), (1.5, 6.1), (1.05, 6.7), (.6, 7.1), (0, 7.9), (-.6, 7.1), (-1.05, 6.7), (-1.5, 6.1)], -1.85, -1.5, S, STONE); a.carve([(-.9, 5.85), (.9, 5.85), (.6, 6.5), (0, 7.3), (-.6, 6.5)], S, S2, .3, y=-1.88, m=STONE); hood(a, 1.6, -1.75, 5.6, .7, .9, S2, STONE)
    a.turn(4, q); a.stack([(1.75, 5.5), (1.75, 5.75), (1.6, 5.8), (1.5, 7.0), (1.7, 7.15), (1.25, 7.3), (1.15, 7.9), (1.3, 8.0), (.85, 8.15), (.75, 8.6), (.9, 8.7), (.45, 8.9)], S, STONE, Q, smooth=False)
    prof = []; [prof.extend([(.42 * (1 - i / 6) + .05, i * .26), (.5 * (1 - i / 6) + .05, i * .26 + .12)]) for i in range(6)]; a.stack(prof + [(.05, 1.7), (.1, 1.9), (0, 2.6)], S2, STONE, 8 if a.near else 5, 0, 0, 8.85)
    a.cbox(0, 0, 2.45, .6, .6, .5, S2, STONE, 'b'); a.stack([(.17, 0), (.15, .7), (.2, 1.15), (.21, 1.42), (.07, 1.52), (.1, 1.62), (.1, 1.76), (0, 1.88)], '#1c1a1a', g(.3), 8, 0, 0, 2.95); a.tube([(-.19, -.12, 4.3), (.02, -.2, 4.0), (.18, -.12, 3.6)], .06, '#e0952e', g(.1), 4)
