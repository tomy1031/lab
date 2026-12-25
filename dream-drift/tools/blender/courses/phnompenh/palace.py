"""palace.py — the riverfront of the Royal Palace: Chan Chhaya pavilion (docs/cambodia/phnompenh.md 2.1)"""
import math
from build import model
from arch import *
WALL, YEL, WHITE_, CREAM = '#f6d79b', '#f0c871', '#efeee4', '#fff1cf'
TEALM = g(0.2)


def leaf(a, x, y, z, w, h, c, m=TEALM, d=0.05):  # an upright leaf
    P = [(0, 0), (.5, .3), (.34, .72), (0, 1), (-.34, .72), (-.5, .3)]; o = a.verts([(x + u * w, y - .012, z + v * h) for u, v in P] + [(x, y - d - .02, z + h * .42)])
    for i in range(6): a.face((o + i, o + (i + 1) % 6, o + 6), c, m)

def column(a, x, y, z0, z1, w=0.55):
    a.cbox(x, y, z0, w * 1.45, w * 1.45, .3, WHITE_, skip='b'); a.cbox(x, y, z0 + .3, w * 1.2, w * 1.2, .18, WHITE_, skip='b')
    a.cbox(x, y, z0 + .48, w, w, z1 - z0 - 1.2, YEL, skip='tb', cut=2.6); a.stack([(w * .56, z1 - .74), (w * .62, z1 - .6), (w * .56, z1 - .5), (w * .95, z1 - .1), (w * .95, z1)], '#d5d8cc', plan='square', x=x, y=y, cap=False)
    if a.near:
        leaf(a, x, y - w * .56, z1 - .66, w * .8, .6, '#c3cabb', g(), .1)

def spire(a, x, y, z0, h, w, tiers=7, c=GOLD, head=False, tip=0.42, fine=True):
    """the square, redented spire: shrinking tiers with little flames on their corners, then a ringed needle"""
    H = h * (1 - tip); r = w / 2; z = z0; k = 0.8; f = H * (1 - k) / (1 - k ** tiers)
    for i in range(tiers):
        t = f * k ** i; r1 = r * (0.845 if i < tiers - 1 else .8); P = 'redent' if a.near and fine and i < 5 else 'redent1' if a.near else 'square'
        a.stack([(r, 0, '#b98032'), (r * .97, t * .1, c), (r * .86, t * .2), (r * .84, t * .62, GOLD2), (r * .98, t * .74, c), (r * 1.02, t * .84), (r1, t, c)] if fine else [(r, 0, '#b98032'), (r * .86, t * .16, c), (r * .84, t * .62, GOLD2), (r * 1.02, t * .82, c), (r1, t, c)], c, AU, P, x, y, z, smooth=False)
        if a.near or i < 3:
            for sx in (-1, 1):
                for sy in (-1, 1): a.flame(x + sx * r * .8, y + sy * r * .8, z + t * .8, t * .62)
            if a.near and fine:
                for q in range(4): c_, s_ = [(0, -1), (1, 0), (0, 1), (-1, 0)][q]; a.flame(x + c_ * r * .97, y + s_ * r * .97, z + t * .78, t * .8, GOLD2)
        z += t; r = r1
    if head:  # the white head with four faces: three soft bulges a side read as faces from the quay
        a.stack([(r * 1.1, 0), (r * 1.25, r * .5), (r * 1.3, r * 1.5), (r * 1.05, r * 2.2), (r * .7, r * 2.6)], '#f3f0e6', g(.2), 12, x, y, z)
        if a.near:
            for q in range(4):
                with a.at((x, y, z), q * math.pi / 2):
                    a.stack([(0, 0), (r * .16, r * .1), (r * .1, r * .5), (0, r * .6)], '#e4dfd0', g(.2), 5, 0, -r * 1.26, r * .75)
                    for sx in (-1, 1): a.box(sx * r * .42 - r * .2, sx * r * .42 + r * .2, -r * 1.32, -r * 1.1, r * 1.36, r * 1.5, '#8f8a7c', skip='kb')
                    a.box(-r * .3, r * .3, -r * 1.29, -r * 1.1, r * .55, r * .66, '#b08a78', skip='kb')
        a.stack([(r * 1.15, 0), (r * .8, r * .4), (r * .6, r * .5)], c, AU, 12, x, y, z + r * 2.4); z += r * 2.8; r *= .62
    n = 9 if a.near else 3; prof = []; hh = z0 + h - z
    for i in range(n): q = i / n; rr = r * (1 - q) ** 1.25 * .92 + .03; prof += [(rr * 1.18, hh * .72 * q), (rr * .8, hh * .72 * (q + .55 / n))]
    a.stack(prof + [(.05, hh * .74), (.035, hh * .86), (0, hh)], GOLD2, AU, 10 if a.near else 5, x, y, z)

def barge(a, p, q, c=GOLD2, w=.16, h=.34, scales=True):  # a raking gable edge with its row of small leaves
    a.beam(p, q, w, h, c, AU); p, q = V(p), V(q); L = (q - p).length; n = int(L / .42)
    if a.near and scales:
        for i in range(n): o = p.lerp(q, (i + .5) / n); a.stack([(.09, 0), (.12, .08), (0, .34)], GOLD, AU, 4, o.x, o.y, o.z + h * .8, smooth=False)


@model('chanchhaya', ao=5.0, cut=2.1)
def chanchhaya(a):
    F, BK, X = -7.2, 7.2, 18.9                       # front, back, side of the colonnade
    bays = [5.6, 8.5, 11.4, 14.3, 17.2, 18.9]
    # ---- terrace, closed lower storey
    a.box(-21.6, 21.6, -13.6, F, 0, .9, YEL); a.box(-21.8, 21.8, -13.8, F, 0, .22, '#e9b95c'); a.box(-21.75, 21.75, -13.75, F, .74, .9, CREAM)
    for x0, x1 in ((-21.6, -3.2), (3.2, 21.6)): a.rail((x0, -13.6, .9), (x1, -13.6, .9), .78, TEAL2, YEL, .5, 3.0)
    for i in range(3): a.box(-3.0, 3.0, -14.6 + i * .35, -13.6, 0, .3 * (3 - i) if i == 0 else .3 * (3 - i), CREAM, skip='kb')
    a.box(-19.8, 19.8, F - .1, BK + .1, .9, 5, WALL, skip='tb'); a.box(-20, 20, F - .3, BK + .3, .9, 1.5, YEL); a.box(-20.1, 20.1, F - .4, BK + .4, 4.78, 5.06, CREAM); a.box(-19.95, 19.95, F - .22, BK + .22, 4.2, 4.78, TEAL, TEALM)
    if a.near:  # the running ornament in the frieze
        n = 62
        for i in range(n): x = -19.6 + 39.2 * (i + .5) / n; leaf(a, x, F - .22, 4.27, .5, .5, TEAL2 if i % 2 else '#bfe3d8', TEALM, .05)
        for sx in (-1, 1):
            with a.at((sx * 19.95, 0, 0), sx * math.pi / 2):
                for i in range(22): leaf(a, -7 + 14 * (i + .5) / 22, 0, 4.27, .5, .5, TEAL2 if i % 2 else '#bfe3d8', TEALM, .05)
    def lower():
        for i, x in enumerate([7.05, 9.95, 12.85, 15.75, 18.3]):
            w = .62 if i < 4 else .5; y = F - .1
            a.extrude([(x - w - .16, 1.72), (x + w + .16, 1.72), (x + w + .16, 3.3), (x + w * .5, 3.62), (x, 4.02), (x - w * .5, 3.62), (x - w - .16, 3.3)], y - .12, y, TEAL, TEALM)
            a.box(x - w, x + w, y - .14, y, 1.9, 3.24, '#2b3a3a', g(.4), skip='kb')
            if a.near:
                for b in (-.66, -.33, 0, .33, .66): a.box(x + b * w - .02, x + b * w + .02, y - .19, y - .15, 1.9, 3.24, TEAL2, TEALM, skip='tbk')
                for z in (2.3, 2.84): a.box(x - w, x + w, y - .19, y - .15, z, z + .045, TEAL2, TEALM, skip='k')
                leaf(a, x, y - .14, 3.3, .5, .5, TEAL2, TEALM)
        for x in bays[:5]: leaf(a, x, F - .1, 1.9, .5, 1.9, TEAL, TEALM); leaf(a, x, F - .15, 2.2, .26, 1.2, TEAL2, TEALM, .03)
        for y in (-4.4, 0, 4.4):  # side windows
            with a.at((19.8, y, 0), math.pi / 2): a.extrude([(-.8, 1.72), (.8, 1.72), (.8, 3.3), (0, 4.02), (-.8, 3.3)], -.12, 0, TEAL, TEALM); a.box(-.62, .62, -.14, 0, 1.9, 3.24, '#2b3a3a', g(.4), skip='kb')
    a.both(lower)
    # ---- the open hall
    a.box(-19.9, 19.9, F - .2, BK + .2, 5.0, 5.12, '#e8dcc0')
    def hall():
        for x in bays: column(a, x, F, 5.12, 10.5); column(a, x, BK, 5.12, 10.5)
        for y in (-5.4, -1.8, 1.8, 5.4): column(a, X, y, 5.12, 10.4)
        for x in (5.6, 11.4, 15.6): column(a, x, -3.4, 5.12, 12.4, .5); column(a, x, 3.4, 5.12, 12.4, .5)
        for i in range(len(bays) - 1): a.rail((bays[i] + .4, F, 5.12), (bays[i + 1] - .4, F, 5.12), .92, WHITE_, TEAL2 if i % 2 else WHITE_, .46, 9)
        for y0, y1 in ((-7, -5.7), (-5.1, -2.1), (-1.5, 1.5), (2.1, 5.1), (5.7, 7)): a.rail((X, y0, 5.12), (X, y1, 5.12), .92, WHITE_, None, .52, 9)
    a.both(hall)
    a.box(10.2, 16.4, -2.6, 3.6, 5.12, 12.2, '#eec97e', skip='tb'); a.box(-16.4, -13.2, -2.6, 3.6, 5.12, 12.2, '#eec97e', skip='tb')  # the closed rooms inside
    for x in (11.8, 14.8):
        a.box(x - .55, x + .55, -2.72, -2.6, 5.12, 8.2, '#5a4632'); a.extrude([(x - .8, 8.2), (x + .8, 8.2), (x + .5, 8.9), (x, 9.6), (x - .5, 8.9)], -2.8, -2.6, '#b8803a', AU)
    a.box(-19.4, 19.4, F + .1, BK - .1, 10.5, 10.62, '#f3e3bd', skip='t')
    # ---- roofs: three telescoped steps to each side; the two skirts drop at the same places
    ends = [5.6, 11.6]; drop = [0, .5, 1.0]; TH = .16
    rz = lambda d: 19.0 - d                                                                          # ridge
    def slope(x0, x1, y0, z0, y1, z1, hip0=0, field='#d9932f', rim=.36):                              # front and back; hip0: how much further out the eave reaches
        for sy in (1, -1):
            A, B, C, D = (x0, -y0 * sy, z0), (x1 + hip0, -y0 * sy, z0), (x1, -y1 * sy, z1), (x0, -y1 * sy, z1)
            a.panel(*((A, B, C, D) if sy > 0 else (B, A, D, C)), field=field, rim=rim)
            a.quad(*(((A[0], A[1], A[2] - TH), (B[0], B[1], B[2] - TH), B, A) if sy > 0 else ((B[0], B[1], B[2] - TH), (A[0], A[1], A[2] - TH), A, B)), GOLD, AU)                        # eave board
            a.quad(*(((A[0], A[1], A[2] - TH), (D[0], D[1], D[2] - TH), (C[0], C[1], C[2] - TH), (B[0], B[1], B[2] - TH)) if sy > 0 else ((B[0], B[1], B[2] - TH), (C[0], C[1], C[2] - TH), (D[0], D[1], D[2] - TH), (A[0], A[1], A[2] - TH))), '#f0dfb8')  # soffit
            if a.near:
                n = int(abs(x1 + hip0 - x0) / .44)
                for i in range(n): x = x0 + (x1 + hip0 - x0) * (i + .5) / n; a.poly([(x - .17, -y0 * sy, z0 - TH), (x, -y0 * sy, z0 - TH - .28), (x + .17, -y0 * sy, z0 - TH)][::1 if sy < 0 else -1], GOLD2, AU)  # the gold fringe
    def side(xa, za, ya, xb, zb, yb):                                                                  # the hipped end of a skirt
        A, B, C, D = (xa, -ya, za), (xa, ya, za), (xb, yb, zb), (xb, -yb, zb); a.panel(A, B, C, D, rim=.36); a.quad((xa, -ya, za - TH), (xa, ya, za - TH), B, A, GOLD, AU)
        a.quad((xa, ya, za - TH), (xa, -ya, za - TH), (xb, -yb, zb - TH), (xb, yb, zb - TH), '#f0dfb8'); a.beam((xa, -ya, za), (xb, -yb, zb), .2, .16, GOLD, AU); a.beam((xa, ya, za), (xb, yb, zb), .2, .16, GOLD, AU)
    def roofs():
        for i, (x0, x1) in enumerate(((0, ends[0]), (ends[0], ends[1]), (ends[1], 15.2))):
            d = drop[i]; o = .28 if i < 2 else 0
            slope(x0, x1 + o, 2.95, 14.25 - d, .12, rz(d), rim=.42)
            a.beam((x0, 0, rz(d) - .1), (x1 + o, 0, rz(d) - .1), .3, .34, GOLD, AU); a.bulbs([(x0, 0, rz(d) + .3), (x1 + o, 0, rz(d) + .3)])
            xe = x1 + o
            for sy in (-1, 1): barge(a, (xe, sy * 3.05, 14.2 - d), (xe, 0, rz(d) + .1)); a.flame(xe, sy * 3.1, 14.2 - d, .9); a.bulbs([(xe, sy * 3.2, 14.3 - d), (xe, sy * .15, rz(d) + .4)], .5)
            a.horn(xe, 0, rz(d) + .15, 1, 0, 1.9)
            if i < 2:  # skirts of the two inner steps
                slope(x0, xe, 6.1, 12.55 - d, 2.8, 14.15 - d); slope(x0, xe, 8.75, 10.95 - d, 5.8, 12.3 - d)
                for sy in (-1, 1): barge(a, (xe, sy * 6.1, 12.55 - d), (xe, sy * 2.8, 14.15 - d), h=.26, scales=False); barge(a, (xe, sy * 8.75, 10.95 - d), (xe, sy * 5.8, 12.3 - d), h=.26, scales=False); a.flame(xe, sy * 8.8, 10.95 - d, .75); a.flame(xe, sy * 6.15, 12.55 - d, .6)
        d = drop[2]; slope(ends[1], 15.3, 6.1, 12.55 - d, 2.8, 14.15 - d, 3.0); slope(ends[1], 18.2, 8.75, 10.95 - d, 5.8, 12.3 - d, 3.2)
        side(18.3, 12.55 - d, 6.1, 15.3, 14.15 - d, 2.8); side(21.4, 10.95 - d, 8.75, 18.2, 12.3 - d, 5.8)
        for sy in (-1, 1): a.horn(21.5, sy * 8.85, 10.9 - d, 1, sy, 1.15, .1); a.horn(18.4, sy * 6.2, 12.5 - d, 1, sy, .9, .09); a.bulbs([(21.5, sy * 8.9, 11.1 - d), (18.2, sy * 5.9, 12.5 - d)], .6)
        with a.at((15.2, 0, 0), math.pi / 2): zb = 14.2 - d; a.carve([(-2.7, zb), (2.7, zb), (0, 18.4 - d)], y=0); a.box(-2.9, 2.9, -.2, 0, zb - .25, zb, GOLD, AU)  # the gold field of the end gable
        a.horn(3.4, 0, 19.75, 1, 0, 1.7)
    a.both(roofs); a.beam((-3.4, 0, 18.95), (3.4, 0, 18.95), .5, .8, GOLD, AU)
    a.bulbs([(-21.4, -8.9, 9.9), (21.4, -8.9, 9.9)], .7); a.bulbs([(-ends[1], -8.9, 10.4), (ends[1], -8.9, 10.4)], .7)
    # ---- the short wing that looks at the street: gable, teal frame, balcony
    G = -9.3; hw = 3.7; zb, zt = 13.0, 19.3
    for sx in (-1, 1):
        A, B, C, D = (sx * hw, G, zb), (sx * hw, 0, zb), (0, 0, zt), (0, G, zt); a.panel(*((A, B, C, D) if sx > 0 else (B, A, D, C)), rim=.42)
        barge(a, (sx * (hw + .1), G - .1, zb - .1), (0, G - .1, zt + .05), w=.24, h=.42); a.flame(sx * (hw + .15), G - .1, zb, 1.0); a.bulbs([(sx * (hw + .1), G - .2, zb + .35), (0, G - .2, zt + .5)], .45)
        a.quad(*(((sx * hw, G, zb - TH), (0, G, zt - .3), (0, 0, zt - .3), (sx * hw, 0, zb - TH))[::sx]), '#e8d4a4')
        # the apron roof below the gable
        A, B, C, D = (sx * 4.3, G - .5, 11.55), (sx * 4.3, F, 11.55), (sx * 3.2, F, 12.7), (sx * 3.2, G, 12.7); a.panel(*((A, B, C, D) if sx > 0 else (B, A, D, C)), rim=.3); a.flame(sx * 4.35, G - .55, 11.5, .8)
    a.beam((0, G - .1, zt), (0, 0, zt), .3, .34, GOLD, AU); a.horn(0, G - .1, zt + .3, 0, -1, 1.7)
    a.carve([(-3.35, zb + .1), (3.35, zb + .1), (0, zt - .5)], y=G + .05, cell=.46); a.stack([(.55, 0), (.75, .5), (.5, 1.3), (0, 1.9)], GOLD2, AU, 8, 0, G, zb + 1.0)
    a.carve([(-3.1, 11.85), (3.1, 11.85), (3.1, 12.7), (-3.1, 12.7)], y=G, cell=.36); a.box(-3.5, 3.5, G - .15, G + .5, 12.7, 13.05, GOLD, AU); a.panel((-4.3, G - .5, 11.5), (4.3, G - .5, 11.5), (3.3, G, 11.95), (-3.3, G, 11.95), rim=.12, line=.06)
    for sx in (-1, 1):
        x = sx * 2.75; a.cbox(x, -8.6, 5.12, .95, .8, 6.3, TEAL, TEALM); a.cbox(x, -8.6, 5.12, 1.2, 1.05, .5, WHITE_); a.cbox(x, -8.6, 11.1, 1.25, 1.1, .4, TEAL2, TEALM)
        for i in range(12 if a.near else 0): leaf(a, x, -9.0, 5.75 + i * .44, .62, .42, TEAL2 if i % 2 else '#c9e8dc', TEALM, .05)
        column(a, sx * 2.75, F + .3, 5.12, 11.3)
        a.stack([(.34, 0), (.3, .5), (.36, .8), (.2, 1.15), (0, 1.25)], '#8f938c', g(), 6, sx * 2.2, -8.9, 11.5)  # the little grey lions, sitting
    for z, h in ((10.3, .55), (9.3, .3)): a.box(-2.4, 2.4, -8.85, -8.35, z, z + h, TEAL, TEALM)
    if a.near:
        for i in range(11): leaf(a, -2.1 + i * .42, -8.85, 10.36, .36, .44, TEAL2, TEALM, .05); leaf(a, -2.1 + i * .42, -8.85, 9.98, .3, .34, '#c9e8dc', TEALM, .04)
    a.box(-6.85, 6.85, -11.3, F, 4.55, 5.1, CREAM); a.box(-6.95, 6.95, -11.4, F, 4.72, 4.95, TEAL, TEALM); a.box(-6.6, 6.6, -11.05, F, 4.2, 4.55, YEL)
    a.rail((-6.7, -11.15, 5.1), (6.7, -11.15, 5.1), .92, TEAL2, YEL, .3, 2.23)
    for sx in (-1, 1): a.rail((sx * 6.7, -11.15, 5.1), (sx * 6.7, F - .3, 5.1), .92, TEAL2, YEL, .3, 4)
    for x in (-6.2, -3.4, 3.4, 6.2): a.cbox(x, -10.7, .9, .6, .6, 3.4, YEL, skip='tb'); a.cbox(x, -10.7, .9, .85, .85, .4, WHITE_, skip='b'); a.cbox(x, -10.7, 3.9, .85, .85, .32, '#d5d8cc')
    a.box(-2.6, 2.6, F - .16, F, .9, 3.9, '#3a2f26', g(.3)); a.box(-2.9, 2.9, F - .2, F, 3.9, 4.2, TEAL, TEALM)
    for x in (-1.75, -.6, .6, 1.75): a.box(x - .5, x + .5, F - .22, F - .15, 1.0, 3.8, TEAL2 if a.near else TEAL, TEALM, skip='k')
    # ---- the spire
    a.stack([(2.7, 0), (2.7, 1.5), (3.0, 1.9), (2.3, 2.4)], GOLD, AU, 'redent' if a.near else 'square', 0, 0, 16.9, smooth=False)
    spire(a, 0, 0, 19.1, 15.0, 4.3)
    if a.near:
        for i in range(7): z = 19.4 + 8.7 * (1 - .8 ** i) / (1 - .8 ** 7); r = 2.15 * .845 ** i; a.bulbs([(-r, -r, z), (r, -r, z), (r, r, z), (-r, r, z), (-r, -r, z)], .5, .045)
        a.stack([(0, 0), (.09, .09), (0, .18)], '#7dff9a', BULB, 5, 0, 0, 34.0)
    else:  # the bulbs from afar: thin lit lines
        for sx in (-1, 1): a.beam((sx * 21.4, -8.95, 9.85), (0, -8.95, 10.9), .05, .05, '#ffdf9a', BULB)


def crest(a, x, y, z, w, h, c='#f7f4ea'):  # the white leaf-shaped crest on a palace gate
    P = [(-.5, 0), (.5, 0), (.56, .2), (.4, .42), (.46, .56), (.22, .78), (0, 1), (-.22, .78), (-.46, .56), (-.4, .42), (-.56, .2)]; a.extrude([(x + u * w, z + v * h) for u, v in P], y - .16, y + .16, c, g(.15), back=True)
def rings(a, x, y, z, r, h, c='#f7f4ea', n=6):  # a pinnacle of stacked rings
    prof = [(r * 1.2, 0), (r * 1.2, h * .08)]
    for i in range(n if a.near else 2): q = i / (n if a.near else 2); k = r * (1 - q) ** .8; prof += [(k, h * (.1 + .62 * q)), (k * 1.12, h * (.14 + .62 * q)), (k * .8, h * (.18 + .62 * q))]
    a.stack(prof + [(r * .12, h * .78), (0, h)], c, g(.15), 8 if a.near else 5, x, y, z)


@model('gate', ao=4.0)
def gate(a):
    """the gate in the river wall on the axis of the Throne Hall (2.2): cream piers, white tiers and ring pinnacles, open teal leaves"""
    W, C = '#f7f4ea', '#f3dcae'
    def side():
        a.cbox(2.15, 0, 0, 1.5, 1.7, 6.6, C, skip='b'); a.cbox(2.15, 0, 0, 1.8, 2.0, .7, W, skip='b'); a.cbox(2.15, 0, 6.6, 1.9, 2.1, .45, W); a.cbox(2.15, 0, 7.05, 1.6, 1.8, .5, C); a.cbox(2.15, 0, 7.55, 2.1, 2.2, .35, W)
        a.cbox(3.7, 0, 0, 1.6, 1.3, 4.6, C, skip='b'); a.cbox(3.7, 0, 0, 1.85, 1.55, .6, W, skip='b'); a.cbox(3.75, 0, 4.6, 1.9, 1.6, .4, W); crest(a, 3.75, -.5, 5.0, 1.5, 1.4); rings(a, 3.75, 0, 5.0, .42, 3.4)
        rings(a, 2.15, 0, 7.9, .5, 3.6); a.extrude([(1.55, 1.2), (2.75, 1.2), (2.75, 5.4), (2.15, 6.1), (1.55, 5.4)], -.93, -.85, W, g(.1)); leaf(a, 2.15, -.93, 1.7, .8, 3.8, '#ecd3a6', g(), .05)
        a.box(.04, 1.36, -.12, 0, .2, .75, '#5fb3ae', TEALM); n = 8 if a.near else 0  # the leaves of the door: bars, a middle band, a gold disc
        for i in range(n): x = .12 + i * .165; a.box(x, x + .05, -.1, -.04, .75, 6.2, '#83c9c7', TEALM, skip='tb')
        if not a.near: a.box(.04, 1.36, -.1, -.04, .75, 6.2, '#4e8f8c', TEALM)
        for z in (2.2, 4.4, 6.1): a.box(.04, 1.36, -.13, 0, z, z + .16, '#5fb3ae', TEALM)
        with a.at((.72, -.16, 3.4), rot=Matrix.Rotation(math.pi / 2, 4, 'X')): a.stack([(.46, 0), (.4, .06), (.1, .12)], GOLD2, AU, 12)
    a.both(side)
    a.box(-1.45, 1.45, -.75, .75, 6.4, 7.2, C); a.box(-1.7, 1.7, -.95, .95, 7.2, 7.6, W); a.box(-1.3, 1.3, -.8, .8, 7.6, 8.3, C); a.box(-1.5, 1.5, -.95, .95, 8.3, 8.6, W); a.box(-.9, .9, -.6, .6, 8.6, 9.2, C); a.box(-1.1, 1.1, -.75, .75, 9.2, 9.45, W)
    crest(a, 0, -.85, 7.6, 2.2, 2.5); a.stack([(0, 0), (.5, .05), (.42, .14), (0, .2)], GOLD2, AU, 12, 0, 0, 9.3); rings(a, 0, 0, 9.45, .62, 5.0, n=7)
    a.box(-1.36, 1.36, .02, .1, 0, 6.4, '#8b9a7c')  # the green of the garden behind the bars


@model('wall', ao=2.5)
def wall(a):
    """5.1 m of the palace wall with six leaf merlons"""
    a.box(-2.55, 2.55, -.35, .35, 0, 2.5, '#f3d9a8', skip='lrb'); a.box(-2.55, 2.55, -.45, .45, 0, .5, '#e9c98e', skip='lrb'); a.box(-2.55, 2.55, -.46, .46, 2.5, 2.68, '#ffffff', g(.1), 'lr'); a.box(-2.55, 2.55, -.55, .55, 2.82, 3.0, '#ffffff', g(.1), 'lr'); a.box(-2.55, 2.55, -.4, .4, 2.68, 2.82, '#f3d9a8', skip='lrtb')
    P = [(-.3, 0), (.3, 0), (.33, .1), (.2, .22), (.33, .5), (.27, .78), (0, 1.12), (-.27, .78), (-.33, .5), (-.2, .22), (-.33, .1)] if a.near else [(-.3, 0), (.3, 0), (.32, .6), (0, 1.12), (-.32, .6)]
    for i in range(6):
        x = -2.125 + i * .85; a.extrude([(x + u, 3.0 + v) for u, v in P], -.09, .09, '#f7f3ea', g(.1), back=True)
        if a.near: a.bulbs([(x - .3, -.1, 3.5), (x, -.1, 4.14), (x + .3, -.1, 3.5)], .36, .035)
        if a.near: leaf(a, x, -.09, 3.25, .3, .6, '#e6ddca', g(), .02)


def gabled(a, x0, x1, hw, zw, h, field, over=.8, white='#efe8d8', skirt=1.7, horns=True, axis='x', rim=.45, bulb=0):
    """a hall roof along x: steep upper roof with a carved gable at x1, one flat skirt under it"""
    zs = zw + skirt * .75
    for sy in (1, -1):
        A, B, C, D = (x0, -hw * sy, zs), (x1, -hw * sy, zs), (x1, 0, zw + h), (x0, 0, zw + h); a.panel(*((A, B, C, D) if sy > 0 else (B, A, D, C)), field=field, rim=rim)
        A, B, C, D = (x0, -(hw + skirt) * sy, zw), (x1 + over, -(hw + skirt) * sy, zw), (x1 + over, -(hw - .2) * sy, zs + .1), (x0, -(hw - .2) * sy, zs + .1); a.panel(*((A, B, C, D) if sy > 0 else (B, A, D, C)), field=field, rim=rim * .8)
        a.quad(*((A, D, C, B) if sy > 0 else (B, C, D, A)), '#e8d4a4'); barge(a, (x1 + .1, -(hw + .1) * sy, zs), (x1 + .1, 0, zw + h + .1), w=.2, h=.4); a.flame(x1 + .1, -(hw + .15) * sy, zs, 1.0); a.flame(x1 + over, -(hw + skirt) * sy, zw, .9)
    a.beam((x0, 0, zw + h - .1), (x1, 0, zw + h - .1), .36, .4, GOLD, AU)
    with a.at((x1, 0, 0), math.pi / 2): a.carve([(-hw + .3, zs + .1), (hw - .3, zs + .1), (0, zw + h - .5)], y=0, cell=.8); a.box(-hw, hw, -.25, 0, zs - .3, zs + .1, GOLD, AU)
    if horns: a.horn(x1 + .1, 0, zw + h + .2, 1, 0, 2.6, .17)
    if bulb:
        a.bulbs([(x0 + 1, 0, zw + h + .4), (x1, 0, zw + h + .4)], bulb)
        for sy in (1, -1): a.bulbs([(x1 + .2, -(hw + .2) * sy, zs + .3), (x1 + .2, 0, zw + h + .5)], bulb); a.bulbs([(x0 + 1, -(hw + skirt) * sy, zw), (x1 + over, -(hw + skirt) * sy, zw)], bulb)


@model('throne', ao=6.0, cut=3.6)
def throne(a):
    """the Throne Hall (2.3), as it is seen over the wall: the long nave points at the river (-y here), a cross wing, the spire with the white head"""
    F = '#d08f4a'; W = '#f1ebdc'
    a.box(-9, 9, -17, 15, 0, 3, '#feebb3', skip='b'); a.box(-14, 14, -5, 7, 0, 3, '#feebb3', skip='b'); a.box(-9.3, 9.3, -17.3, 15, 2.8, 3.1, '#ffffff')
    for i in range(7): a.box(-6, 6, -20.5 + i * .5, -17, 0, 3 - i * .43, '#96735a', skip='kb')
    a.box(-6.4, 6.4, -14, 13, 3, 11.5, W, skip='tb'); a.box(-12, 12, -3, 5, 3, 11.5, W, skip='tb')
    for sx in (-1, 1): a.beam((sx * 6.4, -20.8, .4), (sx * 6.4, -16.6, 3.6), .7, .7, '#8fa0ab')
    with a.at(rz=-math.pi / 2):  # along the nave
        gabled(a, 0, 15.6, 6.0, 11.4, 10.4, F, over=1.6, skirt=2.6, bulb=.9); gabled(a, 0, 11.6, 6.0, 12.3, 10.6, F, over=.6, skirt=2.2)
    with a.at(rz=math.pi / 2): gabled(a, 0, 13.6, 6.0, 11.4, 10.0, F, over=1.4, skirt=2.6)
    def wing():
        gabled(a, 0, 12.6, 4.4, 11.4, 8.0, F, over=1.4, skirt=2.4, bulb=.9)
        for y in [-15.6 + i * 2.5 for i in range(12 if a.near else 0)]:
            if y < -4.5 or y > 6: a.stack([(.28, 0), (.24, .3), (.2, 7.9), (.42, 8.4)], '#ffffff', g(.15), 6, 8.4, y, 3, cap=False)
        for x in (2.0, 5.2, 8.0): a.stack([(.28, 0), (.24, .3), (.2, 7.9), (.42, 8.4)], '#ffffff', g(.15), 6 if a.near else 4, x, -16.2, 3, cap=False)
        for x in (2.0, 5.2): a.box(x - .7, x + .7, -14.1, -14, 3.2, 8.4, '#5a4632', g(.2), 'k')
        for y in (-11, -7, 9): a.box(6.4, 6.5, y - .6, y + .6, 4.2, 8.2, '#5a4632', g(.2), 'l')
    a.both(wing)
    a.stack([(3.6, 0), (3.6, 2.2), (4.0, 2.8), (3.2, 3.6)], GOLD, AU, 'redent' if a.near else 'square', 0, 0, 19.6, smooth=False); spire(a, 0, 0, 22.8, 27.0, 6.2, 6, '#e2b45c', head=True, tip=.46, fine=False)
    for y in (-9.5, 9.5): spire(a, 0, y, 21.6, 10, 2.6, 4, '#e2b45c', fine=False)


@model('silver', ao=6.0, cut=3.6)
def silver(a):
    """the Silver Pagoda roof and the white bell stupas round it (2.4)"""
    W = '#f1ebdc'; a.box(-7, 7, -13, 13, 0, 2, '#efe3c4', skip='b'); a.box(-5.2, 5.2, -11, 11, 2, 8.6, W, skip='tb')
    with a.at(rz=-math.pi / 2): gabled(a, 0, 12.4, 5.2, 8.5, 8.6, '#d9932f', over=1.4, skirt=2.4, bulb=.9); gabled(a, 0, 8.8, 5.2, 9.3, 8.8, '#d9932f', over=.6, skirt=2.0)
    with a.at(rz=math.pi / 2): gabled(a, 0, 12.4, 5.2, 8.5, 8.6, '#d9932f', over=1.4, skirt=2.4)
    for x in (-6.6, -3.3, 0, 3.3, 6.6): a.stack([(.26, 0), (.2, .3), (.2, 6.2), (.36, 6.5)], '#ffffff', g(.15), 8 if a.near else 4, x, -12.4, 2, cap=False)
    def pair(): stupa(a, 13, -16, 0, 20); stupa(a, 13, 17, 0, 24)
    a.both(pair)

def stupa(a, x, y, z, h, c='#e3e0d6', c2='#d2cdbf'):
    """a bell stupa: stepped square foot, bell, square box, ringed needle"""
    r = h * .19; n = 8 if a.near else 6
    a.stack([(r, 0), (r, h * .06), (r * .9, h * .06), (r * .9, h * .14), (r * .95, h * .15), (r * .74, h * .15), (r * .74, h * .22), (r * .8, h * .23), (r * .6, h * .23)], c, g(), 'redent' if a.near else 'square', x, y, z, smooth=False)
    a.stack([(r * .62, h * .23), (r * .64, h * .26), (r * .5, h * .29), (r * .46, h * .38), (r * .36, h * .45), (r * .22, h * .47)], c, g(), n, x, y, z); a.stack([(r * .26, 0), (r * .26, h * .05), (r * .32, h * .06), (r * .18, h * .065)], c2, g(), 'square', x, y, z + h * .465)
    k = 7 if a.near else 3; prof = [(r * .2 * (1 - i / k) + .02, h * .4 * i / k * 1.0) if j else (r * .27 * (1 - i / k) + .03, h * .4 * i / k) for i in range(k) for j in (0, 1)]; a.stack([(p, q + (h * .02 if i % 2 else 0)) for i, (p, q) in enumerate(prof)] + [(0, h * .47)], c2, g(), n if n < 9 else 8, x, y, z + h * .53)
