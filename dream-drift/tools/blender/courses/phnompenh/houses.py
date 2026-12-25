"""houses.py — the quay fronts with a balcony on every floor, the rounded 1960s corner, the yellow villas of Norodom, the post office
(docs/cambodia/phnompenh.md 2.6, 2.10). Fronts look to -y, one house bay is 4 to 5 m wide."""
import math, random
from build import model
from arch import *
P, DK = g(.06), g(.35)
SHUT = ['#2c4438', '#3f7f86', '#7a4a35', '#4d6f8c']


def shutter(a, x, y, z, w, h, c, n=4):
    a.box(x - w / 2, x + w / 2, y - .06, y, z, z + h, c, g(.2, 'wood'), 'kb', 9)
    if a.near:
        for i in range(n): q = z + h * (i + .5) / n; a.quad((x - w * .42, y - .11, q - h * .3 / n), (x + w * .42, y - .11, q - h * .3 / n), (x + w * .42, y - .07, q + h * .3 / n), (x - w * .42, y - .07, q + h * .3 / n), c, g(.2, 'wood'), 9)

def lived(a, r, x, y, z, w):
    """the one thing that shows somebody lives here"""
    k = r.randrange(7)
    if k == 0:
        for i in range(3): X = x - w * .3 + i * w * .3; a.stack([(.13, 0), (.19, .3)], '#b0603c', P, 6, X, y, z); a.stack([(.12, .3), (.36, .7), (.26, 1.15), (0, 1.4)], '#4f7f35', g(0, 'cloth'), 6, X, y, z, smooth=False)
    elif k == 1: a.stack([(.2, .5), (.62, .95), (.5, 1.3), (0, 1.5)], '#d2447c', g(0, 'cloth'), 7, x - w * .22, y - .25, z, smooth=False); a.stack([(.16, .2), (.5, .7), (0, 1.0)], '#4f7f35', g(0, 'cloth'), 6, x - w * .05, y - .25, z, smooth=False)
    elif k in (2, 3): a.box(x + w * .12, x + w * .38, y + .5, y + .85, z + 2.1, z + 2.7, '#e6e6e0', g(.2), 'k'); a.stack([(.2, 0), (.2, .03)], '#54585a', P, 8, x + w * .25, y + .48, z + 2.4) if False else None; a.box(x + w * .17, x + w * .33, y + .47, y + .5, z + 2.18, z + 2.62, '#6a6e6e', P, 'k')
    elif k == 4:
        a.beam((x - w * .4, y + .1, z + 2.2), (x + w * .4, y + .1, z + 2.2), .03, .03, '#8d9499')
        for i, c in enumerate(('#f4f1ea', '#d2443c', '#3f6fb0', '#e8c23c', '#f0a0b8')): X = x - w * .32 + i * w * .16; a.quad((X - .2, y + .1, z + 1.4), (X + .2, y + .1, z + 1.45), (X + .17, y + .1, z + 2.2), (X - .17, y + .1, z + 2.2), c, g(0, 'cloth'), 9)
    elif k == 5: a.box(x - w * .4, x + w * .4, y - .1, y - .02, z + 1.7, z + 2.75, '#3f79b5', g(0, 'cloth'), '', 9)  # a blue shade, half down
    else: a.box(x - .25, x + .2, y + .2, y + .65, z + .35, z + .45, '#d23a34', g(.4)); a.box(x - .25, x + .2, y + .6, y + .68, z + .45, z + .95, '#d23a34', g(.4))

def house(a, x0, w, floors, wall, trim, seed, arch_=False, awn='#3f7a5c', shut=0, roof=0, l=0, r=0):  # l, r: floors of the neighbours, whose walls hide ours
    nl, nr = l, r; r = random.Random(seed); x1 = x0 + w; xm = (x0 + x1) / 2; D = 12; FH = 3.4; G = 4.0; H = G + floors * FH; B = 1.35; sh = SHUT[shut]
    a.box(x0, x1, B, D, G, H, wall, P, 'flrb'); [a.box(x0, x1, B, D, G + n * FH, H, wall, P, 'ftbk' + ('r' if s == 'l' else 'l')) for n, s in ((nl, 'l'), (nr, 'r')) if n < floors]; a.quad((x0, 3.2, 0), (x1, 3.2, 0), (x1, 3.2, 3.6), (x0, 3.2, 3.6), '#8d7a62', g(.1), 3)  # the shop inside: lit shelves
    a.box(x0, x0 + .3, 0, 3.2, 0, G, trim, P, 'kb'); a.box(x1 - .3, x1, 0, 3.2, 0, G, trim, P, 'kb'); a.quad((x0, 3.2, 3.6), (x1, 3.2, 3.6), (x1, 0, 3.6), (x0, 0, 3.6), '#d8d0bc', P); a.quad((x0, 0, .12), (x1, 0, .12), (x1, 3.2, .12), (x0, 3.2, .12), '#9c8f80', g(.4)); a.quad((x0, 0, 0), (x1, 0, 0), (x1, 0, .12), (x0, 0, .12), '#8d8578')
    if a.near: a.box(xm - w * .3, xm + w * .3, 1.2, 1.36, 3.4, 3.5, '#f4f7ff', BULB, 't', 9)
    for i in range(4 if a.near else 2):
        n = 4 if a.near else 2; X = x0 + .45 + (w - .9) * (i + .5) / n; ww = (w - .9) / n * .42
        for z in (.5, 1.3, 2.1) if a.near else (1.0,): a.box(X - ww, X + ww, 2.7, 3.15, z, z + .5 + .2 * r.random(), r.choice(('#d2443c', '#e8c23c', '#3f8a5c', '#3f6fb0', '#f0e4c8', '#e08a3c')), g(.3), 'kb', 9)
    if awn:  # the awning, striped
        n = 8 if a.near else 1
        for i in range(n): u0, u1 = x0 + .1 + (w - .2) * i / n, x0 + .1 + (w - .2) * (i + 1) / n; c = awn if i % 2 == 0 else '#efe9da'; a.quad((u0, -2.1, 2.75), (u1, -2.1, 2.75), (u1, 0, 3.55), (u0, 0, 3.55), c, g(0, 'cloth'), 9); a.quad((u0, -2.1, 2.45), (u1, -2.1, 2.45), (u1, -2.1, 2.75), (u0, -2.1, 2.75), c, g(0, 'cloth'), 9); a.quad((u0, 0, 3.5), (u1, 0, 3.5), (u1, -2.1, 2.7), (u0, -2.1, 2.7), '#b9ad98', g(0, 'cloth'), 9)
    a.box(x0, x1, -.12, 0, 3.6, G + .15, trim, P, 'k')
    for f in range(floors):
        z = G + f * FH; a.box(x0, x1, -.25, B, z - .1, z + .12, trim, P, 'k', 3); a.quad((x0, B, z + .12), (x1, B, z + .12), (x1, B, z + FH - .1), (x0, B, z + FH - .1), wall, P, 1.6); a.quad((x0, B, z + FH - .1), (x1, B, z + FH - .1), (x1, 0, z + FH - .1), (x0, 0, z + FH - .1), '#cfc6b2', P)
        [a.box(X, X + .22, -.05, B, z + .12, z + FH - .1, wall, P, 'kb' if a.near else 'kbt', None if a.near else 9) for X in (x0, x1 - .22)]
        a.box(xm - 1.25, xm - .35, B - .05, B, z + .12, z + 2.4, '#4a3c30' if f % 2 else '#3a4a4c', DK, 'kb', 9)
        lit = (f * 2 + seed) % 3 == 0; X = xm + .85
        for sx in (-1, 1): shutter(a, X + sx * (.62 if lit else .3), B - .03, z + .95, .36 if lit else .58, 1.45, sh, 3)
        if lit:
            a.box(X - .42, X + .42, B - .05, B, z + .95, z + 2.4, '#ffd9a0', g(.2, 'smooth', 0, .45), 'k', 9)
            if a.near: a.box(X - .03, X + .03, B - .08, B - .05, z + .95, z + 2.4, trim, P, 'kbt', 9); a.box(X - .42, X + .42, B - .08, B - .05, z + 1.85, z + 1.91, trim, P, 'klr', 9)
        if arch_:  # segmental arches on two posts
            n = 6 if a.near else 3; a.cbox(xm, 0, z + .12, .2, .2, FH - .3, trim, P, 'tb')
            for s0, s1 in ((x0 + .22, xm - .1), (xm + .1, x1 - .22)):
                for i in range(n): t0, t1 = i / n, (i + 1) / n; q = lambda t: z + FH - .2 - .75 * (1 - math.sin(math.pi * t) ** .7); u = lambda t: s0 + (s1 - s0) * t; a.quad((u(t0), -.04, q(t0)), (u(t1), -.04, q(t1)), (u(t1), -.04, z + FH - .05), (u(t0), -.04, z + FH - .05), trim, P, 9)
        if (f + seed) % 3 == 0:  # thin iron rail
            a.beam((x0 + .2, -.12, z + 1.0), (x1 - .2, -.12, z + 1.0), .06, .06, '#3a4448', g(.4)); n = 11 if a.near else 0
            for i in range(n): X = x0 + .25 + (w - .5) * (i + .5) / n; a.box(X - .015, X + .015, -.13, -.1, z + .12, z + 1.0, '#3a4448', g(.4), 'tbk', 9)
            if not a.near: a.box(x0 + .2, x1 - .2, -.12, -.1, z + .4, z + .8, '#7d8486', g(.2), 'tbk')
        else: a.rail((x0 + .2, -.1, z + .12), (x1 - .2, -.1, z + .12), .92, '#f1ece0' if seed % 2 else trim, None, .42, 9)
        if a.near and r.random() < .8: lived(a, r, xm + r.uniform(-.3, .3), .35, z + .12, w)
        if a.near: a.quad((x0 + w * .1, -.255, z - .8), (x0 + w * .3, -.255, z - .8), (x0 + w * .24, -.255, z - .1), (x0 + w * .12, -.255, z - .1), '#9a917f', P, 9) if False else None
    if roof == 0: a.box(x0, x1, -.2, .1, H, H + .9, trim, P, 'b', 3); a.box(x0 + .8, x0 + 2.2, 3, 4.4, H + 1.0, H + 2.4, '#c9ced0', g(.5, 'smooth', .4), 'b', 9); a.box(x0, x1, .1, D, H, H + .1, '#a8a294', P, 'b', 9)
    elif roof == 1:
        for X in (x0 + .2, x1 - .2): a.box(X - .06, X + .06, .1, .22, H, H + 2.4, '#8d9499', P, 'tb', 9)
        a.quad((x0 - .1, -.5, H + 2.3), (x1 + .1, -.5, H + 2.3), (x1 + .1, 8, H + 3.3), (x0 - .1, 8, H + 3.3), ('#3f8a6c', '#3f79b5')[seed % 2], g(.25, 'sheet'), 9); a.quad((x0 - .1, 8, H + 3.25), (x1 + .1, 8, H + 3.25), (x1 + .1, -.5, H + 2.25), (x0 - .1, -.5, H + 2.25), '#7d8486', P, 9); a.rail((x0, 0, H), (x1, 0, H), .9, '#f1ece0', None, .5, 9); a.box(x0, x1, 4, 8, H, H + 2.7, wall, P, 'b', 9)
        for i in range(3): a.stack([(.2, 0), (.24, .3), (.5, .8), (0, 1.5)], '#4f7f35', g(0, 'cloth'), 6, x0 + .8 + i * 1.2, .7, H, smooth=False)
    else: a.quad((x0 - .2, -.7, H), (x1 + .2, -.7, H), (x1 + .2, 5, H + 2.6), (x0 - .2, 5, H + 2.6), '#b5563a', g(.1, 'tiles'), 9); a.quad((x1 + .2, D, H), (x0 - .2, D, H), (x0 - .2, 5, H + 2.6), (x1 + .2, 5, H + 2.6), '#a34c34', g(.1, 'tiles'), 9); a.poly([(x0, 0, H), (x0, 5, H + 2.4), (x0, D, H)], wall, P); a.poly([(x1, 0, H), (x1, D, H), (x1, 5, H + 2.4)], wall, P)

def blank(a, x, side, floors, wall, y0=1.6, y1=11.6):
    """what a bare end wall really has: small windows with a sill and a rusty shade, cooling units, pipes, the brick showing through"""
    G, FH = 4.0, 3.4; X = lambda o: x + side * o
    def pane(o, u0, u1, z0, z1, c, m=P): q = [(X(o), u0, z0), (X(o), u1, z0), (X(o), u1, z1), (X(o), u0, z1)]; a.quad(*(q if side > 0 else q[::-1]), c, m, 9)
    def bx(o, u0, u1, z0, z1, c, m=P): a.box(min(X(0), X(o)), max(X(0), X(o)), u0, u1, z0, z1, c, m, '', 9)
    pane(.02, y0 + .8, y0 + 3.4, 1.0, 3.2, '#a4553c'); pane(.02, y1 - 3.0, y1 - .4, .1, 2.0, '#b9a98c')
    for f in range(floors):
        z = G + f * FH
        for k, u in enumerate((y0 + 1.7, y0 + 4.9, y0 + 8.1)):
            if (f + k) % 4 == 3: continue
            if not a.near: pane(.05, u - .5, u + .5, z + 1.0, z + 2.2, '#4c5a5e'); continue
            bx(.05, u - .6, u + .6, z + .9, z + 2.3, '#efe9da'); pane(.06, u - .5, u + .5, z + 1.0, z + 2.2, '#4c5a5e' if (f + k) % 3 else '#ffd9a0', g(.35)); bx(.1, u - .03, u + .03, z + 1.0, z + 2.2, '#efe9da'); bx(.14, u - .7, u + .7, z + .82, z + .9, '#d8d0bc')
            q = [(X(0), u - .75, z + 2.75), (X(.62), u - .75, z + 2.45), (X(.62), u + .75, z + 2.45), (X(0), u + .75, z + 2.75)]; a.quad(*(q if side < 0 else q[::-1]), ('#b5392f', '#7d8486', '#3f7a5c')[(f + k) % 3], g(.2, "sheet"), 9)
            if (f * 2 + k) % 3 == 0: bx(.42, u + .8, u + 1.6, z + .5, z + 1.05, '#e6e6e0', g(.2)); pane(.43, u + .9, u + 1.3, z + .56, z + .98, '#5a5e60')
            pane(.015, u - .55, u + .55, z + .1, z + .8, '#d9c48c' if wall == YE else '#d2c8ae')
    for u in (y0 + 3.3, y0 + 6.5): bx(.12, u - .06, u + .06, .1, G + floors * FH, '#9aa0a0', g(.2))

def rear(a, x0, w, floors, D=12.0):
    """the back: a kitchen balcony behind a grille on every floor, a tin roof below"""
    xm = x0 + w / 2; a.quad((x0 + w, D, 3.4), (x0, D, 3.4), (x0, D + 2.4, 2.7), (x0 + w, D + 2.4, 2.7), '#7d8a86', g(.2, 'sheet')); a.box(x0 + .1, x0 + w - .1, D, D + 2.2, 0, 2.7, '#a39a86', P, 'f')
    if not a.near:
        for f in range(floors): z = 4.0 + f * 3.4; a.box(x0 + .5, x0 + w - .5, D, D + .8, z, z + .95, ('#e7dcc0', '#7fa9b0', '#d8b46a')[f % 3], P, 'fb', 9); a.quad((xm + 1.2, D + .03, z + .95), (xm - 1.2, D + .03, z + .95), (xm - 1.2, D + .03, z + 2.3), (xm + 1.2, D + .03, z + 2.3), '#4a4a44', P, 9)
        return
    for f in range(floors): z = 4.0 + f * 3.4; a.box(x0 + .5, x0 + w - .5, D, D + .9, z, z + .14, '#d8d0bc', P, 'f'); a.box(x0 + .5, x0 + w - .5, D + .8, D + .9, z + .14, z + .95, ('#e7dcc0', '#7fa9b0', '#d8b46a')[f % 3], P, 'f'); a.box(xm - 1.2, xm - .3, D, D + .04, z + .14, z + 2.3, '#4a3c30', P, 'f'); a.box(xm + .2, xm + 1.2, D, D + .05, z + 1.1, z + 2.2, '#56666a' if f % 2 else '#ffd9a0', g(.3), 'f')

CR, YE, GY, OG, LT = '#ece2c6', '#e8c56c', '#dcdbd0', '#cf8258', '#f3efe4'
@model('quay1', ao=3.0, cut=2.3)
def quay1(a):
    W = [4.2, 4.4, 4.0, 4.6, 4.0]; N = [0, 3, 4, 3, 5, 4, 0]; x = -sum(W) / 2
    for i, (fl, wall, trim, arch_, awn, sh, rf) in enumerate(((3, YE, LT, True, '#b5392f', 0, 1), (4, CR, '#7a4a35', False, '#2f6a50', 2, 0), (3, GY, LT, False, '#3f79b5', 1, 2), (5, CR, LT, True, '#c98a2c', 0, 1), (4, YE, '#f0e6cc', False, '#b5392f', 3, 0))): house(a, x, W[i], fl, wall, trim, i + 1, arch_, awn, sh, rf, N[i], N[i + 2]); rear(a, x, W[i], fl); x += W[i]
    blank(a, -sum(W) / 2, -1, 3, YE); blank(a, sum(W) / 2, 1, 4, YE)

@model('quay2', ao=3.0, cut=2.3)
def quay2(a):
    W = [4.4, 4.0, 4.8]; N = [0, 4, 3, 4, 4]; x = -14.4
    for i, (fl, wall, trim, arch_, awn, sh, rf) in enumerate(((4, OG, LT, True, '#2f6a50', 0, 0), (3, CR, LT, False, '#c98a2c', 3, 2), (4, GY, '#e8c56c', True, '#b5392f', 1, 1))): house(a, x, W[i], fl, wall, trim, i + 11, arch_, awn, sh, rf, N[i], N[i + 2]); rear(a, x, W[i], fl); x += W[i]
    blank(a, -14.4, -1, 4, OG)
    # the 1960s corner: long rounded balconies, breeze-block grids, louvred shutters in turquoise and orange
    x0, x1, R, D = x, x + 15.0, 5.0, 12.0; n = 8 if a.near else 4; arc = lambda o: [(x0, -o)] + [(x1 - R + math.sin(t) * (R + o), R - math.cos(t) * (R + o)) for t in (math.pi / 2 * i / n for i in range(n + 1))] + [(x1 + o, D)]
    def ring(o, z0, z1, c, m=P):
        q = arc(o)
        for (ax, ay), (bx, by) in zip(q, q[1:]): a.quad((ax, ay, z0), (bx, by, z0), (bx, by, z1), (ax, ay, z1), c, m)
    def slab(o, z, c):
        q = arc(o) + [(x0, D)]; a.poly([(X, Y, z) for X, Y in q], c, P)
    ring(-2.6, 0, 3.8, '#6f6558', g(.2)); ring(-.1, 3.5, 4.4, '#c9564a', P)
    for X in (x0 + .3, x0 + 5, x0 + 9.8): a.cbox(X, .2, 0, .5, .5, 3.8, LT, P, 'tb')
    a.cbox(x1 - .4, 6, 0, .5, .5, 3.8, LT, P, 'tb'); a.cbox(x1 - 1.6, 1.6, 0, .5, .5, 3.8, LT, P, 'tb')
    for f in range(4):
        z = 4.4 + f * 3.3; ring(-1.4, z, z + 3.3, CR); slab(.35, z + .18, '#d8d0bc'); a.poly([(X, Y, z - .02) for X, Y in reversed(arc(.35) + [(x0, D)])], '#cfc6b2', P); ring(.35, z - .02, z + .18, LT); ring(.3, z + .18, z + 1.05, '#f3efe4' if f % 2 else '#e7d6a4'); q = arc(.3)
        if a.near:
            for i in range(17): X = x0 + .5 + i * .58; a.box(X - .17, X + .17, -.33, -.3, z + .36, z + .88, '#8f8a7a', P, 'kbtlr', 9)
        for i in range(4): X = x0 + 1.4 + i * 2.4; shutter(a, X, 1.38, z + .95, 1.5, 1.7, '#3f8f93' if (i + f) % 3 else '#d8803c', 7)
        if a.near: a.box(x0 + 8.6, x0 + 9.8, 1.0, 1.4, z + 2.1, z + 2.7, '#e6e6e0', g(.2), 'k', 9)
    for i in range(3): rear(a, x0 + i * 4.8, 4.6, 4)
    for f in range(4):
        for u in (7.0, 9.6): z = 4.4 + f * 3.3; a.box(x1 + 1.35, x1 + 1.45, u - .7, u + .7, z + .95, z + 2.6, '#3f8f93' if f % 2 else '#d8803c', g(.2, 'wood'), 'l', 9)
    z = 4.4 + 13.2; ring(.35, z - .02, z + .7, LT); slab(.35, z + .1, '#a8a294'); a.box(x0 + 2, x0 + 6, 4, 9, z, z + 2.8, CR, P, 'b'); a.box(x0 + 1.6, x0 + 6.4, 3.6, 9.4, z + 2.8, z + 3.0, LT, P); a.box(x0 + 8, x0 + 9.4, 5, 6.4, z + 1, z + 2.4, '#c9ced0', g(.5, 'smooth', .4), 'b')


def hip(a, x0, x1, y0, y1, z, h, c, over=.9, m=g(.12, 'tiles')):
    x0 -= over; x1 += over; y0 -= over; y1 += over; d = (y1 - y0) / 2; ym = (y0 + y1) / 2; A, B, C, D = (x0, y0, z), (x1, y0, z), (x1, y1, z), (x0, y1, z); E, F = (x0 + d * .9, ym, z + h), (x1 - d * .9, ym, z + h)
    a.quad(A, B, F, E, c, m); a.quad(C, D, E, F, c, m); a.poly([B, C, F], c, m); a.poly([D, A, E], c, m); a.poly([D, C, B, A], '#e9dfc6', P); a.beam(E, F, .3, .2, '#9a4a34', m)
    for p, q in ((A, E), (D, E), (B, F), (C, F)): a.beam(p, q, .26, .16, '#9a4a34', m)

@model('villa', ao=4.0, cut=2.0)
def villa(a):
    Y, W, S = '#e6bd68', '#f8f3e6', '#2c4438'
    a.box(-8, 8, 0, 11, .6, 8.8, Y, P, 'tb'); a.box(-8.2, 8.2, -.2, 11.2, 0, .7, '#b5a88c', P, 'b'); a.box(-8.3, 8.3, -.3, 11.3, 4.6, 5.0, W, P); a.box(-8.3, 8.3, -.3, 11.3, 8.4, 8.9, W, P); hip(a, -8, 8, 0, 11, 8.9, 3.2, '#c0603e', 1.2)
    a.box(-3.0, 3.0, -2.6, 0, .6, 4.6, Y, P, 'kb'); a.box(-3.2, 3.2, -2.8, 0, 4.6, 5.0, W, P); a.rail((-3.0, -2.6, 5.0), (3.0, -2.6, 5.0), .95, W, W, .34, 3); a.rail((3.0, -2.5, 5.0), (3.0, -.3, 5.0), .95, W, W, .34, 3); a.rail((-3.0, -.3, 5.0), (-3.0, -2.5, 5.0), .95, W, W, .34, 3)
    a.extrude([(-1.1, .6), (1.1, .6), (1.1, 3.0), (.8, 3.6), (0, 3.95), (-.8, 3.6), (-1.1, 3.0)], -2.68, -2.6, '#4a3626', g(.2)); a.box(-1.5, 1.5, -3.8, -2.6, 0, .3, '#c9bfa8', P, 'b'); a.box(-1.3, 1.3, -3.2, -2.6, .3, .6, '#c9bfa8', P, 'b')
    def side():
        for z in (1.7, 5.9):
            for x in (4.4, 6.7) + ((1.2,) if z > 5 else ()):
                a.box(x - .75, x + .75, -.1, 0, z - .15, z + 2.0, W, P, 'k'); a.box(x - .3, x + .3, -.13, -.1, z, z + 1.8, '#39494c', g(.6), 'k'); shutter(a, x - .5, -.1, z, .42, 1.8, S); shutter(a, x + .5, -.1, z, .42, 1.8, S); a.box(x - .85, x + .85, -.24, 0, z + 2.0, z + 2.16, W, P, 'k')
            with a.at((8, 0, 0), math.pi / 2):
                for y in (2.5, 5.5, 8.5): a.box(y - .7, y + .7, -.1, 0, z - .1, z + 1.9, W, P, 'k'); shutter(a, y - .3, -.1, z, .56, 1.75, S); shutter(a, y + .3, -.1, z, .56, 1.75, S)
        for x in (3.3, 7.8): a.box(x - .2, x + .2, -.16, 0, .7, 8.4, W, P, 'k')
        if a.near:
            for y in range(6): a.cbox(8.9, y * 2.0, 8.5, .5, .16, .4, W, P)
    a.both(side); a.box(2.2, 3.6, 3, 4.4, 10, 13.2, Y, P, 'b'); a.box(2.0, 3.8, 2.8, 4.6, 13.2, 13.5, W, P)

@model('post', ao=4.0, cut=2.4)
def post(a):
    """the main post office: apricot, white bands, arched ground floor, red tiles, a clock gable, a blue band for the name"""
    Y, W = '#e8c08a', '#faf5ea'
    a.box(-22, 22, 0, 12, .5, 10.4, Y, P, 'tb'); a.box(-22.3, 22.3, -.3, 12, 0, .6, '#b9ad98', P, 'b')
    for z, h in ((5.2, .45), (10.0, .6)): a.box(-22.3, 22.3, -.35, 12.2, z, z + h, W, P)
    hip(a, -22, 22, 0, 12, 10.6, 3.6, '#cf6f55', .9)
    a.box(-5.2, 5.2, -1.6, 2, .5, 12.0, Y, P, 'b'); a.box(-5.5, 5.5, -1.9, 2, 5.2, 5.65, W, P); a.box(-5.6, 5.6, -2.0, 2, 11.8, 12.3, W, P); a.extrude([(-5.6, 12.3), (5.6, 12.3), (4.6, 13.4), (2.6, 13.8), (2.2, 15.8), (0, 16.8), (-2.2, 15.8), (-2.6, 13.8), (-4.6, 13.4)], -1.9, .6, Y, P, side=W, back=True)
    with a.at((0, -1.92, 14.4), rot=Matrix.Rotation(math.pi / 2, 4, 'X')): a.stack([(1.15, 0), (1.15, .1), (.98, .1), (0, .12, '#fbfaf4')], W, g(.2), 18)
    a.beam((0, -2.06, 14.4), (0, -2.06, 15.15), .1, .05, '#2a2a2c', up=(0, -1, 0)); a.beam((0, -2.06, 14.4), (.5, -2.06, 14.2), .12, .05, '#2a2a2c', up=(0, -1, 0)); a.box(-4.6, 4.6, -2.0, -1.6, 5.9, 7.1, '#2b62ad', g(.3), 'k')
    n = 6 if a.near else 3
    def bay(x, y, w=1.05):
        P0 = [(x - w, .6), (x + w, .6), (x + w, 3.2)] + [(x + w * math.cos(math.pi * i / n), 3.2 + w * math.sin(math.pi * i / n)) for i in range(1, n)] + [(x - w, 3.2)]; a.extrude([(X + (X - x) * .22, Z + (.24 if Z > 3 else 0)) for X, Z in P0], y - .1, y, W, P); a.poly([(X, y - .12, Z) for X, Z in P0], '#4a5654', g(.5)); a.near and [a.box(x + q - .04, x + q + .04, y - .16, y - .12, .6, 4.1, W, P, 'kbt') for q in (-.4, .4)]
        a.box(x - .8, x + .8, y - .1, y, 6.3, 9.2, W, P, 'k'); shutter(a, x - .33, y - .1, 6.5, .6, 2.5, '#5f7a64'); shutter(a, x + .33, y - .1, 6.5, .6, 2.5, '#5f7a64')
    def side():
        for i in range(5): bay(7.4 + i * 3.1, 0); a.box(8.95 + i * 3.1 - .2, 8.95 + i * 3.1 + .2, -.16, 0, .6, 10, W, P, 'k')
        bay(3.2, -1.6, .9)
    def back():  # the side the bridge looks at
        for i in range(7):
            x = 1.6 + i * 3.1
            for z, h in ((1.4, 2.6), (6.4, 2.6)): a.box(x - .85, x + .85, 12, 12.08, z - .15, z + h + .15, W, P, 'f', 9); a.box(x - .6, x + .6, 12.08, 12.12, z, z + h, '#5f7a64' if (i + int(z)) % 3 else '#ffd9a0', g(.2, 'wood') if (i + int(z)) % 3 else g(.2, 'smooth', 0, .45), 'f', 9)
            a.box(x + 1.35, x + 1.75, 12, 12.14, .6, 10, W, P, 'f')
    a.both(back)
    a.both(side); a.box(-1.2, 1.2, -1.75, -1.6, .6, 4.4, '#3f3a34', g(.3), 'kb'); a.box(-1.7, 1.7, -3.0, -1.6, 0, .5, '#c9bfa8', P, 'b')

LIT = g(.2, 'smooth', 0, .45)
TIN = {'red': '#a4473a', 'blue': '#3f6c9e', 'green': '#3f8467', 'grey': '#98a0a2', 'rust': '#8a5a44'}
def town(a, seed, houses):
    """a plain stretch of town for the second and third row. houses: (width, floors, wall, front, roof, colour of the tin); front: b
    balconies, w windows with shades, l a glazed loggia; roof: t tin on posts, f flat with a tank and plants, g tiled gable, s tin gable, p red gablets"""
    r = random.Random(seed); x = -sum(h[0] for h in houses) / 2; N = len(houses)
    for i, (w, fl, wall, front, roof, tin) in enumerate(houses):
        H = 4 + fl * 3.3; x1 = x + w; xm = x + w / 2; awn = r.choice(('#b5392f', '#3f7a5c', '#3f79b5', '#c98a2c', '#d8d0bc')); tin = TIN[tin]; bar = r.choice(('#efe9da', '#d8cdb4', '#cfd6d2'))
        a.box(x, x1, 0, 13, 0, H, wall, P, 'blr', None if a.near else 9)
        for s, j in (('l', i - 1), ('r', i + 1)):
            z0 = 4 + houses[j][1] * 3.3 if 0 <= j < N else 0
            if z0 < H: a.box(x, x1, 0, 13, z0, H, wall, P, 'ftbk' + ('r' if s == 'l' else 'l'), None if a.near else 9)
        a.box(x + .3, x1 - .3, -.03, 0, .2, 3.1, r.choice(('#5d564c', '#4c5254', '#7d8486')), P, 'ktlrb'); d = r.uniform(1.4, 2.4); a.quad((x + .1, -d, 2.6), (x1 - .1, -d, 2.6), (x1 - .1, 0, 3.4), (x + .1, 0, 3.4), awn, g(0, 'cloth')); a.box(x + .3, x1 - .3, -.2, 0, 3.45, 4.15, r.choice(('#c23a30', '#2f62a8', '#e0b23a', '#2f7a55', '#f1ece0')), g(.3), 'kb')
        for f in range(fl):
            z = 4 + f * 3.3; dark = ('#6e7a7c', '#5a5044', '#55636a')[(f + i) % 3]
            if front == 'b':
                if a.near: a.box(x, x1, -.9, 0, z - .1, z + .1, LT, P, 'k'); a.box(x, x1, -.9, -.8, z + .1, z + .95, bar, P, 'kb'); a.box(x + .5, x1 - .5, -.03, 0, z + .1, z + 2.5, dark, g(.2), 'ktlrb'); (r.random() < .5) and a.box(xm - .5, xm + .4, -.5, -.02, z + 2.2, z + 2.75, '#e6e6e0', g(.2), 'k', 9)
                else: a.quad((x, -.5, z - .1), (x1, -.5, z - .1), (x1, -.5, z + .95), (x, -.5, z + .95), bar, P); a.quad((x + .2, -.05, z + .9), (x1 - .2, -.05, z + .9), (x1 - .2, -.05, z + 3.1), (x + .2, -.05, z + 3.1), '#5c605c', P)
                if a.near and r.random() < .5: a.stack([(.12, .1), (.5, .75), (.35, 1.3), (0, 1.5)], '#4f7f35', g(0, 'cloth'), 5, x + r.uniform(.8, w - .8), -.55, z, smooth=False)
            elif front == 'l': a.box(x + .25, x1 - .25, -.05, 0, z + .5, z + 2.8, '#5f7f8c' if (f + i) % 4 else '#ffd9a0', g(.7) if (f + i) % 4 else LIT, 'ktlrb'); a.box(x, x1, -.35, 0, z + 2.8, z + 3.05, '#f3efe4', P, 'k')
            else:
                for q in (.28, .72):
                    u = x + w * q; on = r.random() < .3; a.box(u - .6, u + .6, -.05, 0, z + .8, z + 2.3, '#ffd9a0' if on else dark, LIT if on else g(.4), 'ktlrb' if not a.near else 'k')
                    if a.near: a.quad((u - .8, -.65, z + 2.4), (u + .8, -.65, z + 2.4), (u + .8, 0, z + 2.7), (u - .8, 0, z + 2.7), tin, g(.2, 'sheet'), 9); a.box(u - .7, u + .7, -.14, 0, z + .7, z + .8, LT, P, 'k', 9)
                    if a.near and q > .5 and r.random() < .6: a.box(u - .4, u + .4, -.42, 0, z + .1, z + .62, '#e6e6e0', g(.2), 'k', 9)
            if a.near:
                for q in (.28, .72): u = x + w * q; a.box(u - .55, u + .55, 13, 13.04, z + .9, z + 2.2, ('#5f6e74', '#7c8688', '#ffd9a0')[(f * 2 + i + int(u)) % 3], g(.3) if (f * 2 + i + int(u)) % 3 < 2 else LIT, 'f')
                if (f + i) % 2: a.box(x + .3, x1 - .3, 13, 13.8, z, z + .9, ('#d8d0bc', '#c8b894', '#a9b4b0')[(f + i) % 3], P, 'f')
            else: a.quad((x1 - .8, 13.05, z + .9), (x + .8, 13.05, z + .9), (x + .8, 13.05, z + 2.2), (x1 - .8, 13.05, z + 2.2), '#7c8688', P)
            for s, X, end in ((-1, x, i == 0), (1, x1, i == N - 1)):  # side walls: only where they can be seen
                j = i + s
                if not (end or a.near) or (0 <= j < N and houses[j][1] > f): continue
                for v in (2.0, 5.6, 9.2):
                    if (f * 3 + int(v) + i) % 4 == 0: continue
                    on = (f + int(v) + i) % 5 == 0; o = X + s * .03; Q = [(o, v, z + .9), (o, v + 1.3, z + .9), (o, v + 1.3, z + 2.2), (o, v, z + 2.2)]; a.poly(Q if s > 0 else Q[::-1], '#ffd9a0' if on else '#56666c', LIT if on else g(.35))
                    if a.near and end: o = X + s * .6; Q = [(X, v - .25, z + 2.65), (o, v - .25, z + 2.35), (o, v + 1.55, z + 2.35), (X, v + 1.55, z + 2.65)]; a.quad(*(Q if s < 0 else Q[::-1]), tin, g(.2, 'sheet'), 9)
        tank = lambda X, Y, Z: (a.stack([(.68, 0), (.78, .12), (.78, 1.35), (.3, 1.65), (0, 1.7)], '#d3d8da', g(.6, 'smooth', .5), 9 if a.near else 5, X, Y, Z + .9), a.near and [a.box(X + u - .05, X + u + .05, Y + v - .05, Y + v + .05, Z, Z + .9, '#7d8486', P, 'tb', 9) for u in (-.5, .5) for v in (-.5, .5)])
        def bush(X, Y, Z, q=1.0): a.stack([(.2 * q, 0), (.62 * q, .5 * q), (.45 * q, 1.0 * q), (0, 1.25 * q)], '#4f7f35' if r.random() < .7 else '#c04a7a', g(0, 'cloth'), 6 if a.near else 4, X, Y, Z, smooth=False)
        if roof == 't': a.quad((x - .1, -.4, H + 2.2), (x1 + .1, -.4, H + 2.2), (x1 + .1, 9, H + 3.0), (x - .1, 9, H + 3.0), tin, g(.25, 'sheet')); a.quad((x - .1, 9, H + 2.95), (x1 + .1, 9, H + 2.95), (x1 + .1, -.4, H + 2.15), (x - .1, -.4, H + 2.15), '#6d7274', P); a.box(x + .2, x1 - .2, 3.5, 9, H, H + 2.5, wall, P, 'b'); a.box(x, x1, -.1, .1, H, H + .9, LT, P, 'b'); [bush(x + .8 + k * (w - 1.6) / 2, .8, H) for k in range(3 if a.near else 1)]; [a.box(X - .05, X + .05, .1, .2, H, H + 2.2, '#8d9499', P, 'tb', 9) for X in (x + .15, x1 - .15)]
        elif roof == 'f': a.box(x, x1, -.1, .1, H, H + .9, LT, P, 'b'); a.box(x + .4, x + 2.6, 6, 10, H, H + 2.6, wall, P, 'b'); a.box(x + .2, x + 2.8, 5.8, 10.2, H + 2.6, H + 2.8, LT, P, 'b'); tank(x1 - 1.3, 7, H); [bush(x + .9 + k * 1.3, 1.0, H, .9) for k in range(int(w / 1.4) if a.near else 1)]
        elif roof == 'p':  # red gablets over the front, as on the houses of the quay
            a.quad((x, -.6, H), (x1, -.6, H), (x1, 6, H + 2.4), (x, 6, H + 2.4), '#b5503a', g(.1, 'tiles')); a.quad((x1, 13.4, H), (x, 13.4, H), (x, 6, H + 2.4), (x1, 6, H + 2.4), '#a34c34', g(.1, 'tiles'))
            for k in (0, 1): u = x + w * (.25 + .5 * k); a.poly([(u - 1.0, -.75, H + .1), (u + 1.0, -.75, H + .1), (u, -.75, H + 1.9)], wall, P); a.poly([(u - 1.15, -.85, H), (u, -.85, H + 2.1), (u, 4.5, H + 2.1), (u - 1.15, -.2, H + .1)][::-1], '#b5503a', g(.1, 'tiles')); a.poly([(u, -.85, H + 2.1), (u + 1.15, -.85, H), (u + 1.15, -.2, H + .1), (u, 4.5, H + 2.1)][::-1], '#c0583f', g(.1, 'tiles'))
        else:
            c0, c1, m = ('#b5563a', '#a34c34', g(.1, 'tiles')) if roof == 'g' else (tin, tin, g(.25, 'sheet')); h = 2.6 if roof == 'g' else 1.5
            a.quad((x, -.6, H), (x1, -.6, H), (x1, 6, H + h), (x, 6, H + h), c0, m); a.quad((x1, 13.4, H), (x, 13.4, H), (x, 6, H + h), (x1, 6, H + h), c1, m); (roof == 's') and tank(xm, 6.5, H + .9)
        for X, s in ((x, -1), (x1, 1)):
            if roof in 'gps': h = {'g': 2.5, 'p': 2.3, 's': 1.4}[roof]; q = [(X, 0, H), (X, 13, H), (X, 6, H + h)]; a.poly(q if s > 0 else q[::-1], wall, P)
        x = x1

PK, MT, BL = '#e2bfae', '#b9d2c8', '#b9c9d6'
@model('block', ao=5.0, cut=5.0, dark=.35)
def block(a): town(a, 5, ((4.4, 3, CR, 'b', 't', 'blue'), (4.8, 4, MT, 'b', 'f', 'red'), (4.2, 2, YE, 'w', 'g', 'red'), (4.8, 3, OG, 'b', 's', 'green'), (4.6, 2, LT, 'b', 't', 'red'), (5.0, 5, CR, 'w', 'f', 'blue')))
@model('block2', ao=5.0, cut=5.0, dark=.35)
def block2(a): town(a, 23, ((5.0, 2, PK, 'b', 's', 'rust'), (4.4, 3, YE, 'b', 'p', 'red'), (4.6, 4, LT, 'l', 'f', 'grey'), (4.4, 2, BL, 'w', 't', 'green'), (4.4, 3, YE, 'b', 'p', 'red'), (5.2, 3, GY, 'b', 's', 'blue')))
