#!/usr/bin/env python3
# country.py — the villages along the red road (docs/cambodia/battambang.md §2.10, 4): houses, school, kiln, haystack, food by the
# road, the travelling rice mill, cattle.   python country.py raw.glb [names]   then   node …/pack.mjs raw.glb assets/…/country.glb
# Everything looks towards +z and stands on y = 0.
import sys, os
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [HERE, os.path.join(HERE, '..', '..')]
import sculpt as sc
from lib import Builder, write_glb, rgb, mixc, hash01

WOOD, POST, BAMB, TIN, RUST, CEM = '#6B4B35', '#5a4334', '#c4a468', '#aeb4b6', '#9a5a3a', '#b1aa9c'
var = lambda c, k=.12, f=1.3, seed=0.: (lambda V, N: rgb(c)[None] * (1 - k + 2 * k * hash01(np.round(V[:, 0] * f), np.round(V[:, 1] * f * 2), np.round(V[:, 2] * f) + seed))[:, None])
tin = lambda V, N: np.where((hash01(np.round(V[:, 0] * .9), np.round(V[:, 2] * .3), 3.) > .62)[:, None], rgb(RUST)[None], rgb(TIN)[None]) * (.85 + .25 * hash01(np.round(V[:, 0] * 2), np.round(V[:, 2] * 2), 1.))[:, None]


def blob(b, s, t, c, h=.03, **k):
    V, F = sc.mesh_sdf(s, h if b.near else h * 2, max(40, int(t * (1 if b.near else .25)))); b.raw(V, sc._vnorm(V, F), F, c, **{'surf': 'smooth', **k})


def posts(b, xs, zs, h, r=.11, col=POST):
    for x in xs:
        for z in zs:
            if r < .08: b.cyl(x, 0, z, r, h, col, seg=6, surf='wood'); continue
            b.box(x, -.3, z, .42, .64, .42, CEM, 'concrete', bevel=.03); b.box(x, .3, z, r * 2, h - .3, r * 2, col, 'wood')


def stair(b, x, z, h, w=1.0, run=1.7, col=WOOD, curl=False):
    n = 7 if b.near else 4
    for s in (-1, 1): b.tube([(x + s * w / 2, h, z), (x + s * w / 2, 0, z + run)], .06, col, 5, 'wood')
    for i in range(n): t = (i + .6) / n; b.box(x, h * (1 - t), z + run * t, w, .05, .26, col, 'wood')
    if b.near:
        for s in (-1, 1):
            b.tube([(x + s * w / 2, h + .8, z), (x + s * w / 2, .85, z + run), *([(x + s * w / 2, .95, z + run + .16), (x + s * w / 2, 1.12, z + run + .12), (x + s * w / 2, 1.1, z + run)] if curl else [])], .04, col, 6, 'wood')
            for t in (0, .5, 1): b.box(x + s * w / 2, h * (1 - t), z + run * t, .06, .85, .06, col, 'wood')


def below(b, w, d, h):  # the life under the house: slatted bed, hammock, jars, wood, washing
    b.box(-w * .22, .45, -.3, 2.0, .06, 1.9, BAMB, 'wood')
    for s in (-1, 1):
        for q in (-1, 1): b.box(-w * .22 + s * .9, 0, -.3 + q * .85, .09, .46, .09, POST, 'wood')
    for i, x in enumerate((w * .36, w * .36 - .95)): b.lathe([(.22, 0), (.42, .22), (.46, .5), (.34, .74), (.30, .80), (.36, .84), (.33, .85)], mixc('#8a5a40', '#a07a5a', i * .6), (x, 0, d * .5 + .35), 12, 'concrete', gloss=.15)
    if not b.near: return
    p = [(w * .02 + i * .28, h - .35 - 1.05 * np.sin(i / 8 * np.pi), -d * .22) for i in range(9)]
    for i in range(8): a, c = p[i], p[i + 1]; b.quad((a[0], a[1], a[2] - .32 * np.sin((i + .3) / 8.6 * np.pi)), (a[0], a[1], a[2] + .32 * np.sin((i + .3) / 8.6 * np.pi)), (c[0], c[1], c[2] + .32 * np.sin((i + 1.2) / 8.6 * np.pi)), (c[0], c[1], c[2] - .32 * np.sin((i + 1.2) / 8.6 * np.pi)), '#c84a5a' if i % 2 else '#e8d8c0', 'cloth', step=9)
    for i in range(12): b.tube([(w * .30 + .05 * (i % 4), .08 + .13 * (i // 4), -d * .36), (w * .30 + .05 * (i % 4) + .9, .08 + .13 * (i // 4), -d * .36)], .06, mixc('#7a5a40', '#a08058', hash01(i, 1)), 5, 'bark')
    b.tube([(-w * .48, h - .5, d * .44), (w * .1, h - .62, d * .44)], .012, '#e8e4da', 4)
    for i, c in enumerate(('#e87aa4', '#4a8fd0', '#f4f0e6', '#e0b23c', '#7a5ab0')): x = -w * .44 + i * w * .105; b.box(x, h - 1.25 - .1 * (i % 2), d * .44, .44, .72, .02, c, 'cloth')


def roof_rong(b, w, d, y, h, col, set_=1.5, t=.44, over=.55):
    a, q = w / 2 + over, d / 2 + over; r = a - set_; y1 = y + h * t; z1 = q * (1 - t); yt = y + h
    for s in (1, -1):
        P = lambda x, yy, z: (s * x, yy, s * z)
        b.quad(P(-a, y, q), P(a, y, q), P(r, y1, z1), P(-r, y1, z1), col, 'tiles'); b.quad(P(-r - .35, y1, z1), P(r + .35, y1, z1), P(r + .35, yt, 0), P(-r - .35, yt, 0), col, 'tiles')
        b.quad(P(a, y, q), P(a, y, -q), P(r, y1, -z1), P(r, y1, z1), col, 'tiles')                                    # the lower skirt of the short end
        g = [P(r + .05, y1 - .05, z1), P(r + .05, y1 - .05, -z1), P(r + .05, yt - .08, 0)]; b.poly(g, '#8a5a3c', 'wood')          # … and the gable above it, with the rising sun
        if b.near:
            for i in range(9): an = np.pi * (i + .5) / 9; c, sn = np.cos(an), np.sin(an); w2 = .06; b.raw([P(r + .09, y1 + .12 + .2 * sn - 0, .2 * c), P(r + .09, y1 + .12 + .95 * sn, .95 * c + w2 * sn), P(r + .09, y1 + .12 + .95 * sn, .95 * c - w2 * sn)], [P(1, 0, 0)] * 3, [[0, 1, 2]], '#e8c878', 'wood'); 
        for z in (1, -1): b.tube([P(r + .35, y1 - .1, z * z1 * 1.05), P(r + .35, yt + .05, 0), P(r + .35, yt + .35, z * -.12)], .07, '#5a3626', 5, 'wood')
        b.box(0, y - .16, s * q, 2 * a, .18, .06, '#e9dcc0', 'wood')
    for s in (1, -1): b.box(s * a, y - .16, 0, .06, .18, 2 * q, '#e9dcc0', 'wood')
    b.quad((-a, y - .02, -q), (a, y - .02, -q), (a, y - .02, q), (-a, y - .02, q), '#6a5442', 'wood'); b.tube([(-r - .35, yt, 0), (r + .35, yt, 0)], .10, '#8a4a34', 6, 'tiles')


def windows(b, xs, y0, z, w=.8, h=1.2, leaf='#4a7f8c', frame='#ead9b4'):
    for x in xs:
        b.box(x, y0 - .06, z, w + .18, h + .12, .06, frame, 'wood'); b.box(x, y0, z + .02, w, h, .05, '#241c18', 'smooth', faces='Z')
        for s in (-1, 1):
            with b.at((x + s * (w / 2), y0, z + .05), ry=s * -.5): b.box(s * w * .24, 0, .0, w * .48, h, .04, leaf, 'wood')


def rong(lod):
    b = Builder(lod, 1.6); w, d, f, h = 11.0, 7.6, 2.4, 2.7
    posts(b, np.linspace(-w / 2 + .2, w / 2 - .2, 5), np.linspace(-d / 2 + .2, d / 2 - .2, 4 if b.near else 2), f)
    b.box(0, f, 0, w + .1, .18, d + .1, WOOD, 'wood'); b.box(0, f + .18, 0, w, h, d, var('#7d573c', .1, 2.), 'wood', faces='xXzZ')
    n = 26 if b.near else 0
    for i in range(n): b.box(-w / 2 + (i + .5) * w / n, f + .18, d / 2 + .015, .05, h, .03, '#5e4130', 'wood', faces='xXZ')
    windows(b, (-4.2, -2.3, 3.6), f + .95, d / 2 + .02); b.box(.9, f + .2, d / 2 + .04, 1.1, 2.1, .06, '#e2cfa2', 'wood'); b.box(.9, f + .25, d / 2 + .08, .9, 2.0, .04, '#3f6f7a', 'wood')
    with b.at((w / 2, 0, 0), ry=np.pi / 2): windows(b, (-1.9, 1.9), f + .95, .02)
    with b.at((-w / 2, 0, 0), ry=-np.pi / 2): windows(b, (-1.9, 1.9), f + .95, .02)
    roof_rong(b, w, d, f + .18 + h, 3.4, var('#b5593c', .16, 1.1)); stair(b, .9, d / 2 + .05, f + .15, 1.2, 1.9, '#7a5038', True); below(b, w, d, f)
    return b


def plank(col, trim, roofc, surf='sheet', broken=False):
    def f(lod):
        b = Builder(lod, 1.6); w, d, fl, h = 6.6, 5.6, 2.2, 2.4
        posts(b, (-w / 2 + .15, 0, w / 2 - .15), (-d / 2 + .15, 0, d / 2 - .15), fl); b.box(0, fl, .5, w + .1, .15, d + 1.5, WOOD, 'wood'); b.box(0, fl + .15, -.2, w, h, d - .4, var(col, .07, 1.7), 'wood', faces='xXzZ')
        for i in range(20 if b.near else 0): b.box(-w / 2 + (i + .5) * w / 20, fl + .15, d / 2 - .385, .035, h, .02, mixc(col, '#203040', .35), 'wood', faces='xXZ')
        windows(b, (-2.1, 2.2), fl + .9, d / 2 - .38, .85, 1.1, mixc(col, '#ffffff', .55), trim); b.box(.3, fl + .15, d / 2 - .36, 1.0, 2.0, .06, trim, 'wood'); b.box(.3, fl + .15, d / 2 - .33, .8, 1.9, .06, '#2a2220', 'smooth')
        # balcony: posts, cut-out rail, scalloped board under the eaves
        for x in (-w / 2 + .1, -1.1, 1.1, w / 2 - .1): b.box(x, fl + .15, d / 2 + 1.1, .11, h + .1, .11, trim, 'wood')
        for x0, x1 in ((-w / 2 + .1, -.35), (.95, w / 2 - .1)):
            b.box((x0 + x1) / 2, fl + .98, d / 2 + 1.1, x1 - x0, .07, .08, trim, 'wood'); n = int((x1 - x0) / .17) if b.near else 3
            for i in range(n): b.box(x0 + (i + .5) * (x1 - x0) / n, fl + .2, d / 2 + 1.1, .10 if b.near else .5, .78, .025, mixc(col, '#ffffff', .4), 'wood')
        b.gable(0, fl + .15 + h, .45, w, d + 1.6, 1.75, roofc, over=.45, side=.55, surf=surf, wall=mixc(col, '#ffffff', .15))
        for i in range(24 if b.near else 0): x = -w / 2 - .4 + (i + .5) * (w + .8) / 24; b.raw([(x - .15, fl + h + .03, d / 2 + 1.72), (x + .15, fl + h + .03, d / 2 + 1.72), (x, fl + h - .2, d / 2 + 1.72)], [(0, 0, 1)] * 3, [[0, 2, 1], [0, 1, 2]], '#f1ead8', 'wood')
        stair(b, .3, d / 2 + 1.2, fl + .1, 1.0, 1.8, WOOD); below(b, w, d, fl)
        return b
    return f


def leaf(roofc, surf):
    def f(lod):
        b = Builder(lod, 1.4); w, d, fl, h = 6.0, 5.0, 1.9, 2.1; near = b.near; W_ = var('#94866f', .16, 2.3, 4.)
        posts(b, (-w / 2 + .15, 0, w / 2 - .15), (-d / 2 + .15, d / 2 - .15), fl, .09); b.box(0, fl, .3, w + .1, .12, d + .8, BAMB, 'wood'); b.box(0, fl + .12, -.1, w, h, d - .2, W_, 'thatch', faces='xXzZ')
        for i in range(8 if near else 0): x = -w / 2 + i * w / 7; b.box(x, fl + .12, d / 2 - .17, .045, h, .03, '#cdbb92', 'wood')
        for y in ((.5, 1.1, 1.7) if near else ()):
            b.box(0, fl + .12 + y, d / 2 - .165, w, .045, .03, '#cdbb92', 'wood')
            for s in (-1, 1): b.box(s * (w / 2 + .01), fl + .12 + y, -.1, .03, .045, d - .2, '#cdbb92', 'wood')
        b.box(-1.7, fl + .7, d / 2 - .16, .9, .8, .05, '#1f1915', 'smooth'); b.box(1.1, fl + .14, d / 2 - .16, .95, 1.8, .05, '#1f1915', 'smooth')
        with b.at((-1.7, fl + 1.52, d / 2 - .1), rx=-.9): b.box(0, -.85, .0, .95, .85, .03, '#a4957a', 'thatch')
        b.gable(0, fl + .12 + h, .1, w, d, 2.1, roofc, over=.7, side=.5, surf=surf, wall=W_, soffit='#6f5c40', thick=.14)
        stair(b, 1.1, d / 2 + .6, fl, .9, 1.5, '#8a7050'); below(b, w, d, fl)
        return b
    return f


def school(lod):
    b = Builder(lod, 3.0); near = b.near; W, D, H, g = 40, 8.4, 3.6, 2.4; Y, T = '#EBCB7A', '#f4efe0'
    b.box(0, 0, .8, W + 1, .6, D + g + 1.4, '#b9ad98', 'concrete')
    holes = []
    for i in range(5):
        x = -16 + i * 8; holes += [(x - 3.1, x - 1.9, 1.5, 3.1, 0), (x + 1.9, x + 3.1, 1.5, 3.1, 0), (x - .55, x + .55, .6, 2.9, 0)]
        for q in (-2.5, 2.5): b.box(x + q, 1.5, D / 2 - .24, 1.2, 1.6, .06, '#41312a', 'smooth'); [b.box(x + q + s * .62 + s * .28, 1.5, D / 2 + .02, .56, 1.6, .05, '#8a4a34', 'wood') for s in (-1, 1)]
        b.box(x, .6, D / 2 - .24, 1.1, 2.3, .06, '#7a4030', 'wood')
    b.wall(-W / 2, W / 2, .6, .6 + H, D / 2, Y, [h[:4] for h in holes] if near else (), .24); b.box(0, .6, 0, W, H, D - .5, Y, faces='xXz')
    n = 11 if near else 6
    for i in range(n): x = -W / 2 + .4 + i * (W - .8) / (n - 1); b.box(x, .6, D / 2 + g, .34, H - .3, .34, T, bevel=.03 if near else 0); b.box(x, .6, D / 2 + g, .46, .5, .46, '#9a5a44')
    b.box(0, .6 + H - .5, D / 2 + g, W + .2, .5, .3, T)
    b.hip(0, .6 + H, .9, W + .4, D + g + .8, 3.4, var('#c2593a', .14, .8), over=.9, ridge=30, thick=.14, soffit='#d8cdb4')
    b.box(0, 5.0, 6.9, 7.5, 2.0, .3, T)
    return b


def schoolgate(lod):
    b = Builder(lod, 2.0); BL, WH = '#2f6fb8', '#f3efe4'
    for s in (-1, 1):
        b.box(s * 3.4, 0, 0, .9, 4.6, .9, WH, bevel=.05); b.box(s * 3.4, 0, 0, 1.05, .6, 1.05, BL); b.box(s * 3.4, 3.9, 0, 1.1, .25, 1.1, BL); b.lathe([(.5, 0), (.34, .2), (.42, .34), (.12, .8), (.03, 1.2)], '#e2b43c', (s * 3.4, 4.6, 0), 10, 'smooth', gloss=.4)
        b.box(s * 8.7, 0, 0, 9.7, .7, .3, WH); b.box(s * 8.7, .7, 0, 9.7, .12, .4, BL); b.box(s * 8.7, 1.7, 0, 9.7, .10, .14, BL, 'smooth')
        for i in range(22 if b.near else 6): b.box(s * (4.1 + (i + .5) * 9.4 / (22 if b.near else 6)), .8, 0, .08, 1.05, .05, BL, 'smooth')
        for i in range(8 if b.near else 0): b.box(s * (.35 + i * .37), .15, .25 + .1 * i, .05, 2.0, .05, BL, 'smooth')
    b.box(0, 4.5, 0, 7.8, 1.5, .4, BL); b.box(0, 6.0, 0, 8.2, .16, .6, WH)
    return b


def kiln(lod):
    b = Builder(lod, 1.6); near = b.near; BR = lambda V, N: mixc('#a4512f', '#6f3a28', (.75 * hash01(np.round(V[:, 0] * 1.2), np.round(V[:, 1] * 2.2), np.round(V[:, 2] * 1.2)))[:, None])
    for i, x in enumerate((-6.6, 0, 6.6)): # three domes joined by their front wall
        b.lathe([(3.1, 0), (3.15, 1.6), (2.9, 2.9), (2.2, 4.0), (1.2, 4.7), (.5, 4.95), (.5, 5.3), (.35, 5.3)], BR, (x, 0, -1.2), 18, 'brick')
        b.wall(x - 3.3, x + 3.3, 0, 3.6, 1.9, BR, [(x - .8, x + .8, 0, 2.3, 1)] if near else (), .7, 'brick'); b.box(x, 0, 1.0, 1.7, 2.6, .5, '#17100c', 'smooth', faces='Z')
        b.ball((x, .28, 1.5), (.55, .25, .2), '#ff8a2a', 8, glow=.5)
    posts(b, (-10.4, -3.3, 3.3, 10.4), (-5.2, 5.2), 6.2, .13); b.gable(0, 6.2, 0, 21, 10.6, 2.1, tin, over=.6, side=.4, surf='sheet', thick=.06, soffit='#5d4a3a')
    b.lathe([(1.15, 0), (1.1, .8), (.95, .9), (.72, 9.6), (.84, 9.7), (.84, 10.1), (.6, 10.1), (.6, 9.4)], BR, (12.6, 0, -3.4), 14, 'brick')
    for x, z, n, m in ((-9.5, 6.9, 3, 5), (-5.8, 7.3, 4, 4), (4.6, 7.0, 3, 6), (9.0, 7.4, 4, 4)): # stacks of new bricks, some falling apart
        b.box(x, 0, z, n * .55, m * .28, 1.1, var('#c2623a', .22, 5.), 'brick')
        for i in range(7 if near else 0): b.box(x - 1.1 + .32 * i, m * .28 if i % 3 else 0, z + (.2 if i % 3 else .9), .24, .1, .12, '#c2623a', 'smooth')
    return b


def haystack(lod):
    b = Builder(lod, 9); s = sc.S(lambda P: (lambda r, y: r - np.interp(y, [.35, .7, 1.4, 2.2, 3.0, 3.5, 3.8], [1.36, 1.5, 1.42, 1.02, .5, .2, .02]) - .10 * sc.fbm(P * sc.v3(1, .22, 1), 5., 2, 1))(np.hypot(P[:, 0] + .05 * P[:, 1], P[:, 2]), P[:, 1]) * .7, (-1.9, .2, -1.9), (1.9, 3.95, 1.9))
    V, F = sc.mesh_sdf(s, .09 if b.near else .2, 1100 if b.near else 160); st = sc.fbm(V * sc.v3(1, .12, 1), 9., 2, 4); b.raw(V, sc._vnorm(V, F), F, np.clip(mixc('#C9A56C', '#a58450', np.clip(.5 + st, 0, 1)[:, None]) * (1 + .12 * st)[:, None], 0, 1), 'thatch')
    b.tube([(0, 3.4, 0), (.12, 4.7, .05)], .035, BAMB, 5, 'wood'); b.ball((.02, 3.85, 0), (.17, .13, .17), '#2f7fd0', 8, 'cloth')
    for i in range(6): a = i * 1.05; b.box(np.cos(a) * 1.05, 0, np.sin(a) * 1.05, .09, .6, .09, POST, 'wood')
    return b


def halt(lod):  # where the bamboo train waits: a roof of leaves, coconuts, scarves on a line
    b = Builder(lod, 1.8); near = b.near; posts(b, (-4, 0, 4), (-1.7, 1.7), 2.5, .07, '#9a7a4e'); b.gable(0, 2.45, 0, 8.2, 3.6, 1.35, var('#a08a60', .2, 2.), over=.6, side=.5, surf='thatch', thick=.18, soffit='#7a6240')
    b.box(-2.0, .45, -.7, 3.4, .07, 1.7, BAMB, 'wood'); [b.box(-2.0 + s * 1.5, 0, -.7 + q * .7, .1, .45, .1, POST, 'wood') for s in (-1, 1) for q in (-1, 1)]
    b.box(2.3, .8, .9, 2.0, .06, .8, '#b98a54', 'wood'); [b.box(2.3 + s * .9, 0, .9 + q * .3, .07, .8, .07, POST, 'wood') for s in (-1, 1) for q in (-1, 1)]
    for i in range(9 if near else 4): b.ball((1.5 + (i % 5) * .38, .98 + .2 * (i // 5), .9 + .1 * (i % 2)), (.16, .17, .16), mixc('#6f9a3a', '#8fb04a', hash01(i, 2)), 8, gloss=.2)
    b.box(3.4, 0, -.6, .8, .6, .55, '#d8472e', 'smooth', bevel=.04, gloss=.3); b.box(3.4, .6, -.6, .84, .08, .6, '#f2efe6', 'smooth')
    for i, c in enumerate(('#c43a34', '#2f5fa8', '#f2efe6', '#e0a93a', '#3f8a5a', '#8a4a9a') if near else ('#c43a34', '#2f5fa8', '#e0a93a')): x = -3.4 + i * (1.02 if near else 2.0); b.box(x, 1.35, 1.72, .5, .95, .02, c, 'cloth')
    b.tube([(-4, 2.32, 1.72), (4, 2.32, 1.72)], .012, '#e8e4da', 4)
    return b


def ricepaper(lod):  # ten lattice frames of white discs drying in the sun
    b = Builder(lod, 9); n = 10 if b.near else 5
    for i in range(n):
        x = (i - (n - 1) / 2) * (1.02 if b.near else 2.04)
        with b.at((x, .15, 0), rx=-.55):
            w = .86 if b.near else 1.9
            for s in (-1, 1): b.box(s * w / 2, 0, 0, .035, 1.95, .035, BAMB, 'wood')
            for j in range(8 if b.near else 3): b.box(0, .08 + j * (.25 if b.near else .8), 0, w, .025, .02, BAMB, 'wood')
            for j in range(8):
                q = np.linspace(0, 2 * np.pi, 13 if b.near else 7)[:-1]; cx, cy = (-.21 if j % 2 else .21) * (1 if b.near else 2.1), .28 + (j // 2) * .46; P = [(cx, cy, .03)] + [(cx + np.cos(a) * .2 * (1 if b.near else 1.7), cy + np.sin(a) * .2, .03) for a in q]; m = len(q); b.raw(P, [(0, 0, 1)] * len(P), [[0, 1 + k, 1 + (k + 1) % m] for k in range(m)] + [[0, 1 + (k + 1) % m, 1 + k] for k in range(m)], '#f7f3e8', 'smooth', gloss=.25)
        b.box(x, 0, -.55, .05, 1.25, .05, POST, 'wood')
    return b


def ricehut(lod):   # the thatch where the sheets are made: clay stove, cloth over the pot
    b = Builder(lod, 1.6); posts(b, (-2.2, 2.2), (-1.6, 1.6), 2.3, .07, '#9a7a4e'); b.gable(0, 2.25, 0, 4.8, 3.6, 1.5, var('#a08a60', .2, 2.), over=.7, side=.5, surf='thatch', thick=.18, soffit='#7a6240')
    b.lathe([(.7, 0), (.78, .4), (.6, .8), (.62, .86), (.5, .86)], '#9a5f40', (0, 0, .2), 14, 'concrete'); b.lathe([(.48, .84), (.5, 1.02), (.46, 1.04), (0, 1.05)], '#efeade', (0, 0, .2), 14, 'cloth'); b.box(0, .05, .85, .3, .3, .25, '#1a120d', 'smooth'); b.ball((0, .2, .96), (.10, .10, .03), '#ff9a3a', 6, glow=.6)
    b.ball((-1.4, .25, -.9), (.8, .5, .6), '#c9a86a', 8, 'thatch'); b.lathe([(.35, 0), (.4, .5), (.32, .75), (.36, .8)], '#8a5a40', (1.6, 0, .5), 12, 'concrete', gloss=.2); b.box(1.2, .5, -1.0, 1.6, .06, .7, '#b98a54', 'wood')
    return b


def kralan(lod):    # rice cooked in bamboo: hollow bricks as a grill, the peeled tubes leaning in a row
    b = Builder(lod, 9); near = b.near; b.box(0, .76, 0, 1.9, .06, .65, '#8d8577', 'wood')
    for s in (-1, 1):
        for q in (-1, 1): b.box(s * .86, 0, q * .26, .08, .76, .08, '#7d7467', 'wood')
    for i in range(8 if near else 2): b.box(-.84 + (i + .5) * 1.68 / (8 if near else 2), .82, .05, 1.62 / (8 if near else 2), .12, .34, mixc('#b5523a', '#96402e', hash01(i, 4)), 'smooth')
    n = 24 if near else 8
    for i in range(n):
        with b.at((-.78 + i * 1.56 / (n - 1), .94, .16), rx=-.35, rz=.05 * (hash01(i, 7) - .5)): c = (lambda V, N: mixc('#E9E2C4', '#6a4c30', np.clip((V[:, 1] < .5) * .5, 0, 1)[:, None])); b.cyl(0, 0, 0, .026 if near else .07, .38, c, seg=7, surf='smooth')
    for k in range(3): # shelves of baskets behind
        b.box(.2, .55 + k * .48, -1.0, 1.5, .04, .4, '#5f4a38', 'wood')
        for i in range(3): b.lathe([(.14, 0), (.19, .2), (.18, .22)], '#4a382a', (-.25 + i * .46, .59 + k * .48, -1.0), 9, 'thatch'); [b.cyl(-.25 + i * .46 + .06 * np.cos(j * 2.1), .66 + k * .48, -1.0 + .06 * np.sin(j * 2.1), .025, .28, '#ddd2ab', seg=5, surf='smooth') for j in range(4 if near else 1)]
    for s in (-1, 1): b.box(.2 + s * .74, 0, -1.0, .05, 1.8, .05, '#5f4a38', 'wood')
    for x, z in ((-1.3, -1.3), (1.35, -1.3), (-1.3, .5), (1.35, .5)): b.tube([(x, 0, z), (x, 2.35 - .25 * (z > 0), z)], .03, BAMB, 5, 'wood')
    b.quad((-1.5, 2.12, .75), (1.55, 2.12, .75), (1.55, 2.42, -1.5), (-1.5, 2.42, -1.5), '#26282c', 'cloth', step=.6); b.quad((1.55, 2.10, .75), (-1.5, 2.10, .75), (-1.5, 2.40, -1.5), (1.55, 2.40, -1.5), '#33363a', 'cloth', step=.6)
    b.box(-1.5, 0, -.4, .6, .5, .45, '#c8322e', 'smooth', bevel=.04, gloss=.3)
    return b


def sugar(lod):     # palm juice boiled down in a wide pan
    b = Builder(lod, 1.6); posts(b, (-2.4, 2.4), (-1.6, 1.6), 2.3, .07, '#9a7a4e'); b.gable(0, 2.25, 0, 5.2, 3.6, 1.45, var('#a08a60', .2, 2.), over=.7, side=.5, surf='thatch', thick=.18, soffit='#7a6240')
    b.lathe([(1.0, 0), (1.05, .5), (.85, .62), (.8, .62)], '#a5673f', (-.6, 0, .2), 16, 'concrete'); b.lathe([(.35, .55), (.85, .78), (.95, .86), (.88, .86), (.3, .70), (0, .70)], '#3a3633', (-.6, 0, .2), 16, 'smooth', cap=False, metal=.4, gloss=.4); b.lathe([(.74, .775), (0, .78)], '#c98a3c', (-.6, 0, .2), 16, 'smooth', cap=False, gloss=.7)
    b.box(-.6, .05, 1.15, .4, .32, .2, '#1a120d', 'smooth'); b.ball((-.6, .22, 1.22), (.14, .12, .04), '#ff9a3a', 6, glow=.6)
    for i in range(8 if b.near else 3): b.tube([(1.3 + (i % 4) * .16, 0, -.6 + .2 * (i // 4)), (1.3 + (i % 4) * .16, .55, -.6 + .2 * (i // 4))], .06, BAMB, 6, 'wood')
    b.box(1.6, .45, .8, 1.3, .05, .7, '#b98a54', 'wood'); [b.lathe([(.09, 0), (.09, .09)], '#d8a85a', (1.15 + .22 * (i % 5), .5, .65 + .24 * (i // 5)), 8, 'smooth') for i in range(10 if b.near else 4)]
    return b


def ladder(lod):    # the climbing pole tied to a palm: 9 m
    b = Builder(lod, 9); b.tube([(0, 0, .28), (0, 9.4, .24)], .05, BAMB, 6, 'wood')
    for i in range(18 if b.near else 6): b.box((.1 if i % 2 else -.1), .5 + i * (.5 if b.near else 1.5), .26, .24, .05, .05, BAMB, 'wood')
    return b


def mill(lod):      # the travelling rice mill, painted with love: hearts, leaves, a yellow flash
    b = Builder(lod, 9); near = b.near; RED, GR, YL, WH = '#b8402c', '#2f8a4a', '#f0d23c', '#f3efe4'
    b.box(0, .72, 0, 1.5, .22, 4.3, RED, 'smooth', gloss=.25, bevel=.02); b.box(0, .94, 0, 1.6, .06, 4.2, '#7d5a40', 'wood')
    for z in (-1.35, 1.25):
        for s in (-1, 1):
            with b.at((s * .72, .43, z), rz=-s * np.pi / 2): b.lathe([(.2, -.13), (.41, -.12), (.43, -.05), (.43, .05), (.41, .12), (.26, .13), (.25, .06), (.10, .09), (.10, .15), (0, .15)], lambda V, N: np.where((np.hypot(V[:, 1] - .43, V[:, 2] - z) > .265)[:, None], rgb('#26241f')[None], rgb('#cfcfca')[None]), seg=18, cap=False)
    for s in (-1, 1):   # hearts and scrolls along the chassis
        with b.at((s * .755, 0, 0), ry=s * np.pi / 2):
            for z in ((-1.9, -.55, .15, .75, 1.95) if near else ()):
                t = np.linspace(0, 2 * np.pi, 15)[:-1]; P = [(z + .0058 * 16 * np.sin(q) ** 3, .835 + .0055 * (13 * np.cos(q) - 5 * np.cos(2 * q) - 2 * np.cos(3 * q) - np.cos(4 * q)), .002) for q in t]; b.raw([(z, .84, .002)] + P, [(0, 0, 1)] * 15, [[0, 1 + (k + 1) % 14, 1 + k] for k in range(14)], WH, 'smooth')
                for q in (-1, 1): b.ball((z + q * .22, .82, 0), (.10, .025, .006), WH, 6); b.ball((z + q * .30, .87, 0), (.05, .035, .006), WH, 6)
    b.prism([(-.9, .95), (.9, .95), (.8, 1.9), (-.8, 1.9)], 1.95, 2.10, GR, 'smooth', gloss=.3); b.quad((-.88, 1.15, 2.105), (.86, 1.35, 2.105), (.84, 1.62, 2.105), (-.86, 1.32, 2.105), YL, 'smooth', gloss=.3); b.box(0, .98, 1.75, 1.6, .5, .4, GR, 'smooth')
    for s in (-1, 1): b.ball((s * .55, 1.75, 2.1), (.12, .12, .05), '#f4ecd0', 8, gloss=.8, glow=.2)
    b.tube([(0, 1.45, 1.75), (0, 1.75, 1.45)], .03, '#2a2a2a', 5); 
    with b.at((0, 1.78, 1.42), rx=.8): b.lathe([(.22, -.02), (.24, 0), (.22, .02)], '#1f1f1f', seg=14, cap=False)
    b.box(0, 1.0, .75, 1.3, .5, .5, GR, 'smooth', bevel=.02); b.box(0, 1.1, 1.005, 1.1, .16, .02, YL, 'smooth'); b.box(-.35, 1.5, .7, .55, .75, .12, '#22252a', 'cloth', bevel=.04)
    b.box(.1, 1.0, -.7, 1.2, 1.35, 1.0, '#2f6ab0', 'smooth', bevel=.03, gloss=.3); b.box(.1, 1.95, -.19, .9, .25, .03, '#8fb4d8', 'smooth'); b.lathe([(.28, 0), (.28, .4), (.16, .52), (.16, .62), (.45, .95), (.47, .98), (.40, .97), (.12, .62)], lambda V, N: np.where((V[:, 1] < 2.95)[:, None], rgb('#c43a30')[None], rgb('#b7b2a4')[None]), (.1, 2.35, -.7), 14, 'smooth', gloss=.3)
    b.box(-.62, 1.0, -.1, .4, .9, .5, '#3a72b8', 'smooth'); [b.ball((-.3 + .5 * i, 1.2 + .26 * (i % 2), -1.75), (.42, .28, .3), ['#d8453a', '#e8e0cc', '#4a8fd0'][i], 8, 'cloth') for i in range(3)]
    b.tube([(.68, 1.3, -.2), (.72, 2.1, -.25), (.72, 2.75, -.25)], .04, '#4a4440', 6)
    return b


def offering(lod):  # lotus, bananas, coconuts with incense: sold beside the statue's square
    b = Builder(lod, 9); near = b.near; b.box(0, .72, 0, 1.8, .05, .8, '#b98a54', 'wood'); b.box(0, .2, .4, 1.8, .5, .02, '#c8322e', 'cloth'); [b.box(s * .82, 0, q * .32, .07, .72, .07, POST, 'wood') for s in (-1, 1) for q in (-1, 1)]
    for i in range(4): x = -.66 + i * .42; b.lathe([(.12, 0), (.16, .2), (.15, .22)], ['#3a8f9a', '#c43a34', '#e8e2d2', '#4a7f4a'][i], (x, .77, -.15), 10, 'smooth', gloss=.3); [b.tube([(x + .05 * np.cos(j * 1.3), .95, -.15 + .05 * np.sin(j * 1.3)), (x + .12 * np.cos(j * 1.3), 1.28, -.15 + .12 * np.sin(j * 1.3))], .008, '#5f8a3a', 4) for j in range(5 if near else 0)]; [b.lathe([(.02, 0), (.045, .05), (.035, .10), (.005, .15)], '#f08ab4' if i % 2 else '#f7e8ee', (x + .12 * np.cos(j * 1.3), 1.26, -.15 + .12 * np.sin(j * 1.3)), 6, 'smooth') for j in range(5 if near else 2)]
    for i in range(5 if near else 2):
        for j in range(5 if near else 2): b.tube([(-.6 + i * .3, .80, .22 + .03 * j), (-.52 + i * .3, .84 + .02 * j, .22 + .03 * j), (-.43 + i * .3, .80, .22 + .03 * j)], .022, '#e8c840', 5)
    b.tube([(.95, 0, -.45), (.95, 2.45, -.45)], .03, '#d8d4ca', 6); b.lathe([(1.45, 2.05), (.75, 2.38), (.04, 2.55)], lambda V, N: np.where((np.floor(np.arctan2(V[:, 2] + .45, V[:, 0] - .95) / np.pi * 4) % 2 < 1)[:, None], rgb('#d8342e')[None], rgb('#f0c23a')[None]), (.95, 0, -.45), 16, 'cloth', cap=False); b.lathe([(1.45, 2.04), (.75, 2.36), (.04, 2.53)][::-1], '#b04438', (.95, 0, -.45), 16, 'cloth', cap=False)
    return b


def tarp(lod):      # rice drying on a blue tarpaulin: raked lines
    b = Builder(lod, .5 if lod == 0 else 2.); b.box(0, 0, 0, 13, .05, 7, '#2f66c0', 'cloth'); nx, nz = (53, 29) if b.near else (14, 8); X, Z = np.meshgrid(np.linspace(-6.0, 6.0, nx), np.linspace(-3.0, 3.0, nz)); e = np.minimum(6.0 - np.abs(X), 3.0 - np.abs(Z)); Y = .055 + .06 * np.clip(e * 3, 0, 1) + .028 * np.sin(Z * 9 + .5 * np.sin(X)) * np.clip(e * 3, 0, 1)
    P = np.stack([X.ravel(), Y.ravel(), Z.ravel()], 1); i = (np.arange(nz - 1)[:, None] * nx + np.arange(nx - 1)).ravel(); F = np.concatenate([np.stack([i, i + nx, i + 1], 1), np.stack([i + 1, i + nx, i + nx + 1], 1)]); N = sc._vnorm(P.astype(np.float32), F); b.raw(P, N, F, var('#dcb35c', .07, 6.), 'smooth')
    b.tube([(4.2, .16, 1.6), (6.3, .9, 2.6)], .025, BAMB, 5, 'wood'); b.box(4.1, .1, 1.55, .9, .14, .05, '#a07a4a', 'wood')
    return b


def pole(lod):      # grey tapered concrete post with a steel arm, insulators, the coil of spare telephone cable
    b = Builder(lod, 9); b.prism([(-.16, 0), (.16, 0), (.09, 8.4), (-.09, 8.4)], -.11, .11, '#aaa69c', 'concrete'); b.box(0, 7.9, 0, 1.9, .10, .10, '#7d8286', 'smooth', metal=.4, gloss=.3); [b.lathe([(.05, 0), (.07, .06), (.04, .12), (.06, .18), (0, .22)], '#8a4a34', (x, 8.0, 0), 8, 'smooth', gloss=.6) for x in (-.85, 0, .85)]
    if b.near: b.box(0, 6.0, .16, .3, .4, .16, '#8d9398', 'smooth', metal=.3); [b.tube([(.30 * np.cos(a) , 5.35 + .30 * np.sin(a), .16 + .02 * k) for a in np.linspace(0, 2 * np.pi, 13)[:-1]], .022, '#1f2022', 5, closed=True) for k in range(3)]
    return b


MODELS = {'rong': rong, 'blue': plank('#7FA9D6', '#f1ead8', tin), 'red': plank('#a8553c', '#ead9b4', var('#b8b4a8', .1)), 'leaf_t': leaf(var('#8f8468', .2, 2.), 'thatch'), 'leaf_s': leaf(tin, 'sheet'), 'school': school, 'schoolgate': schoolgate, 'kiln': kiln, 'haystack': haystack,
          'halt': halt, 'ricepaper': ricepaper, 'ricehut': ricehut, 'kralan': kralan, 'sugar': sugar, 'ladder': ladder, 'mill': mill, 'offering': offering, 'tarp': tarp, 'pole': pole}
if __name__ == '__main__':
    names = sys.argv[2:] or list(MODELS); out = {}
    for n in names:
        house = n in ('rong', 'blue', 'red', 'leaf_t', 'leaf_s', 'school', 'schoolgate', 'kiln')
        for lod in (0, 1): out[n + ('_far' if lod else '')] = MODELS[n](lod).finish(ao=.8 if house else .7, reach=3.5 if house else 1.2, rays=24 if lod == 0 else 14, dirt=.3 if house else .1, dirtc='#a5714a')
    write_glb(sys.argv[1], out)
