#!/usr/bin/env python3
# rails.py — trains, the bamboo train in its loose parts, its people, Phnom Sampov (docs/cambodia/battambang.md §2.4, 2.5, 2.9).
#   . blend/bin/activate && python tools/blender/courses/battambang/rails.py raw.glb   then   node …/pack.mjs raw.glb assets/courses/battambang/rails.glb
# Rail things: origin on the top of the rails, front = +z.
import sys, os
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [HERE, os.path.join(HERE, '..', '..')]
import sculpt as sc
from lib import Builder, write_glb, rgb, mixc, hash01

NAVY, REDT, YEL, SILV, DARK, GLASS = '#182a63', '#A8303A', '#E9B92E', '#c9ccd0', '#2b2b2e', '#1d2a33'


def bogie(b, z, wheel=.43):
    b.box(0, .42, z, 2.1, .32, 2.7, '#2f2c29', 'smooth', bevel=.04)
    for s in (-1, 1):
        b.box(s * 1.02, .28, z, .16, .42, 2.5, '#3a3530', 'smooth')
        for q in (-.85, .85):
            with b.at((s * .60, wheel, z + q), rz=np.pi / 2): b.cyl(0, -.07, 0, wheel, .14, '#4a4038', seg=14, surf='smooth', metal=.3, gloss=.3)
            b.box(s * 1.08, wheel - .12, z + q, .12, .24, .3, '#4b443c', 'smooth')


def carbody(b, z0, nose, L=17.0, livery='as'):
    """the domed railcar: red below, a thin yellow line, navy above, silver roof; nose: tapered cab at +z"""
    ring = lambda w, top: [(w * .97, .72), (w, .95), (w, 1.72), (w, 1.86), (w, 2.95), (w * .93, 3.12), (w * .72, top - .16), (w * .38, top - .03), (0, top)]
    cols = [REDT, REDT, YEL, NAVY, NAVY, SILV, SILV, SILV]; surfs = ['smooth'] * 5 + ['smooth'] * 3
    st = [(-L / 2, 1.35, 3.62, 0), (-L / 4, 1.35, 3.62, 0), (0, 1.35, 3.62, 0), (L / 4, 1.35, 3.62, 0)] + ([(L / 2 - 2.4, 1.35, 3.62, 0), (L / 2 - 1.2, 1.26, 3.58, .28), (L / 2 - .45, 1.08, 3.44, .52), (L / 2 - .08, .84, 3.26, .66)] if nose else [(L / 2, 1.35, 3.62, 0)])
    P = [[(x, y, z - max(0, y - 1.86) * k) for x, y in ring(w, t)] for z, w, t, k in st]
    for A, B in zip(P, P[1:]):
        for i in range(8):
            for s in (1, -1): q = [(s * p[0], p[1], p[2]) for p in (B[i], A[i], A[i + 1], B[i + 1])]; b.quad(*(q if s > 0 else q[::-1]), cols[i], surfs[i], gloss=.45, metal=.1 if i < 5 else .25, step=2.4)
    for ends, sgn in ((P[0], -1), (P[-1], 1)):
        for i in range(8): p, q = ends[i], ends[i + 1]; r = [(-p[0], p[1], p[2]), (p[0], p[1], p[2]), (q[0], q[1], q[2]), (-q[0], q[1], q[2])]; b.quad(*(r if sgn > 0 else r[::-1]), cols[i] if (sgn > 0 and nose) or i < 5 else SILV, gloss=.4, surf='smooth')
    # windows: dark glass in navy, light frames; a few drop-lights open
    zs = np.arange(-L / 2 + 1.5, L / 2 - (3.4 if nose else 1.2), 1.62)
    for s in (-1, 1):
        for i, z in enumerate(zs):
            door = i in (0, len(zs) - 1)
            with b.at((s * 1.352, 0, z), ry=s * np.pi / 2):
                if door:
                    b.box(0, .85, .0, .95, 2.1, .03, mixc(NAVY, '#ffffff', .08), 'smooth', faces='xXYZ', gloss=.4); b.box(0, 1.95, .02, .6, .8, .03, GLASS, 'smooth', faces='Z', gloss=.85); b.box(.56, .9, .05, .04, 1.4, .05, '#c9c9c4', 'smooth', metal=.5, gloss=.6)
                    b.box(0, .30, .12, .9, .06, .3, '#4a4744', 'smooth'); b.box(0, .58, .06, .9, .06, .2, '#4a4744', 'smooth')
                else:
                    b.box(0, 2.02, .0, 1.32, .80, .03, '#0c1636', 'smooth', faces='xXyYZ'); b.box(0, 2.07, .015, 1.2, .70, .03, GLASS, 'smooth', faces='Z', gloss=.88)
                    if b.near: b.box(0, 2.40, .03, 1.2, .035, .03, '#8d9298', 'smooth', metal=.3)
                    if b.near and hash01(i, s, z0) > .5: # somebody leaning on the sill
                        c = ['#d8443a', '#ffffff', '#f0b83c', '#2f7fc0', '#e87aa4'][int(hash01(i, s) * 5)]; b.box(.1, 2.05, .08, .5, .16, .16, c, 'cloth', bevel=.05); b.ball((.05, 2.36, .05), (.12, .145, .13), '#b97f56', 8); b.ball((.05, 2.42, .02), (.13, .12, .13), '#17120f', 8)
    b.box(0, .5, 0, 2.3, .34, L - .8, '#262421', 'smooth'); b.box(.3, .28, -1.2, 1.7, .4, 2.6, '#35312c', 'smooth', bevel=.05); b.box(-.4, .30, 2.0, 1.4, .36, 1.7, '#3b362f', 'smooth', bevel=.05)
    for z in (-L / 2 + 2.9, L / 2 - 3.6): bogie(b, z)
    b.box(0, 3.60, -.6, .5, .09, L - 4.5, '#b4b8bd', 'smooth', metal=.2, gloss=.4)     # spine on the roof
    if b.near:
        for z in np.arange(-L / 2 + 1.6, L / 2 - 3, 1.7): b.box(0, 3.62, z, .9, .10, .5, '#aeb2b8', 'smooth', bevel=.02)
    if nose:
        f = lambda u, y: (u, y, L / 2 - .06 - (y - 1.86) * .66 if y > 1.86 else L / 2 - .06)
        for s in (-1, 1):
            q = [f(s * .08, 2.12), f(s * .74, 2.12), f(s * .70, 2.88), f(s * .08, 2.92)]; q = [(p[0], p[1], p[2] + .02) for p in q]; b.quad(*(q if s > 0 else q[::-1]), GLASS, 'smooth', gloss=.9, step=9)
            # slanting cab window on the shoulder
            A, B = P[-2], P[-3]; g = lambda p, q, t: tuple(s * (p[0] * (1 - t) + q[0] * t) * 1.01 if i == 0 else p[i] * (1 - t) + q[i] * t + (.0 if i else 0) for i in range(3)); a0, a1, c0, c1 = A[3], A[4], B[3], B[4]
            q = [g(g_, h_, t) for g_, h_, t in ((a0, a1, .18), (c0, c1, .18), (c0, c1, .92), (a0, a1, .92))]; b.quad(*(q if s > 0 else q[::-1]), GLASS, 'smooth', gloss=.9, step=9)
            with b.at((s * .62, 1.28, L / 2 - .10), rx=np.pi / 2): b.lathe([(.16, 0), (.16, .08), (.12, .10), (0, .07)], '#f2ead0', seg=12, cap=False, surf='smooth', gloss=.8, glow=.35)
        zf = L / 2 - .02; b.box(0, .62, zf, 1.72, .62, .10, YEL, 'smooth', gloss=.4)                                       # yellow plate with its red fan
        if b.near:
            for i in range(-4, 5):
                a = i * .30; p = lambda q, r: (np.clip(np.sin(q) * r, -.84, .84), .66 + np.clip(np.cos(q) * r, 0, .54), zf + .055); b.raw([p(a, .06), p(a - .085, 1.0), p(a + .085, 1.0)], [(0, 0, 1)] * 3, [[0, 2, 1]], '#b32f2a', 'smooth')
        b.box(0, .20, zf - .1, 1.9, .40, .14, '#2a2826', 'smooth', bevel=.03); b.box(0, .55, zf + .2, .24, .22, .5, '#3a3733', 'smooth')


def railcar(lod): b = Builder(lod, 2.4); carbody(b, 1, True); return b
def coach(lod): b = Builder(lod, 2.4); carbody(b, 2, False); return b


def loco(lod):
    b = Builder(lod, 2.2); Y, BK = '#E7BC18', '#252423'; L = 13.6; near = b.near
    b.box(0, 1.15, 0, 2.7, 2.35, L, Y, 'smooth', bevel=.06, gloss=.4); b.box(0, 3.5, 0, 2.62, .16, L - .1, BK, 'smooth', bevel=.05); b.prism([(-1.3, 3.64), (1.3, 3.64), (.8, 3.86), (-.8, 3.86)], -L / 2 + .1, L / 2 - .1, BK, 'smooth')
    b.box(0, .78, 0, 2.66, .42, L + .1, BK, 'smooth')
    for f in (0, np.pi):
        with b.at((0, 0, 0), ry=f):
            z = L / 2
            for s in (-1, 1):
                b.box(s * .62, 2.52, z - .01, 1.04, .76, .05, '#1b1a19', 'smooth', bevel=.02); b.box(s * .62, 2.58, z + .02, .92, .64, .03, '#2d3a40', 'smooth', faces='Z', gloss=.9)
                with b.at((s * 1.02, 1.62, z), rx=np.pi / 2): b.lathe([(.15, 0), (.15, .05), (.11, .06), (0, .04)], '#e8e2cc', seg=12, cap=False, surf='smooth', gloss=.8, glow=.25)
            for y in (2.18, 2.26): b.box(0, y, z + .01, .5, .035, .02, '#8a6f12', 'smooth')
            b.cyl(0, 3.72, z - .35, .26, .02, BK, seg=6, surf='smooth')
            with b.at((0, 3.86, z - .5), rx=np.pi / 2): b.lathe([(.20, 0), (.26, .2), (.27, .5), (.22, .52), (.18, .44), (0, .42)], BK, seg=14, cap=False, surf='smooth')
            with b.at((0, 3.86, z - .05), rx=np.pi / 2): b.lathe([(.18, 0), (0, .02)], '#f6f0d8', seg=14, cap=False, surf='smooth', gloss=.9, glow=.4)
            b.box(0, .62, z + .10, 2.7, .86, .12, '#efece4', 'smooth')                                                        # chevrons
            for s in (-1, 1):
                for i in range(7 if near else 3): k = 7 if near else 3; x0 = i * 1.62 / k; w = .80 / k; y0, y1 = .63, 1.47; p = lambda x, y: (s * np.clip(x + (y1 - y) * .75 * 1 - .30, 0, 1.34), y, z + .165); q = [p(x0, y0), p(x0 + w, y0), p(x0 + w, y1), p(x0, y1)]; b.raw(q, [(0, 0, 1)] * 4, [[0, 1, 2], [0, 2, 3]] if s > 0 else [[0, 2, 1], [0, 3, 2]], '#c22f2c', 'smooth')
            for i in range(9 if near else 0): b.box(-1.1 + i * .275, .12, z + .22 - .02 * abs(i - 4), .06, .55, .06, BK, 'smooth')
            b.box(0, .10, z + .2, 2.4, .08, .12, BK, 'smooth'); b.box(0, .72, z + .35, .3, .26, .5, '#3a3733', 'smooth')
    for s in (-1, 1):
        with b.at((s * 1.352, 0, 0), ry=s * np.pi / 2):
            for z in (-L / 2 + 1.5, L / 2 - 1.5): b.box(z, 1.25, .0, .8, 2.0, .03, '#d8ae14', 'smooth', faces='xXYZ'); b.box(z, 2.35, .02, .5, .7, .02, '#2d3a40', 'smooth', faces='Z', gloss=.9)
            for i in range(12 if near else 4): k = 12 if near else 4; b.louvre(-3.3 + i * 6.6 / k + .06, -3.3 + (i + 1) * 6.6 / k - .06, 2.35, 2.95, .03, '#3a300c', '#8f7412', .12, .05, .03)
    for z in (-L / 2 + 3.0, L / 2 - 3.0): bogie(b, z, .48)
    b.box(0, .25, 0, 2.2, .55, 3.0, BK, 'smooth', bevel=.05)
    return b


# ---- the bamboo train: deck, axle, engine — loose parts, as in life ----------------------------------------------------------------
def deck(frame, mat_, end2):
    def f(lod):
        b = Builder(lod, 9); near = b.near
        for x in (-.70, .70): b.box(x, .27, 0, .10, .12, 3.0, frame, 'wood', bevel=.012)
        for z in (-1.42, -.5, .5, 1.42): b.box(0, .29, z, 1.72, .09, .09, frame, 'wood')
        for z in (-.95, .95):
            for x in (-.70, .70): b.box(x, .16, z, .12, .14, .30, mixc(frame, '#4a3a2a', .6), 'wood')            # notched blocks that sit on the axle
        n = 34 if near else 6
        for i in range(n):
            x = (i + .5) / n * 1.8 - .9; c = mixc('#C4AE86', '#8d7a5c', .5 * hash01(i, 1.7)); y = .39 + .012 * np.sin(i * .9)
            if near: b.box(x, y, 0, 1.8 / n * .74, .035, 3.0 + .06 * hash01(i, 3), c, 'wood', faces='xXYzZ')
            else: b.box(x, .39, 0, 1.8 / n, .035, 3.0, c, 'wood')
        for s in (-1, 1): # the low goal at each end
            c = frame if s > 0 else end2
            for x in (-.62, .62): b.box(x, .42, s * 1.40, .07, .42, .07, c, 'wood')
            b.box(0, .80, s * 1.40, 1.66, .08, .07, c, 'wood', bevel=.012)
            if near and s > 0: [b.lathe([(.022, 0), (.03, .06), (.016, .14), (.03, .24), (.022, .34)], ['#c8392f', '#e6b83a'][k % 2], (-.42 + k * .14, .43, s * 1.40), 6, 'wood', cap=False) for k in range(7)]
        # woven mats with stripes and fringe, two flat cushions
        cs = mat_; m = 14 if near else 3
        for i in range(m): b.box(-.72 + (i + .5) * 1.44 / m, .425, .25, 1.44 / m, .012, 1.9, cs[i % len(cs)], 'cloth', faces='Y' if 0 < i < m - 1 else 'xXY')
        for x, z, c in ((-.38, .75, '#d8658a'), (.36, .60, '#e8a0b0'), (-.36, -.15, '#5a86c0'), (.40, -.22, '#d8658a')): b.box(x, .437, z, .50, .07, .50, c, 'cloth', bevel=.03)
        return b
    return f


def axle(lod):
    b = Builder(lod, 9)
    with b.at((0, .14, 0), rz=np.pi / 2):
        b.lathe([(.03, -.66), (.03, .66)], '#5d5046', seg=8, surf='smooth', metal=.4, gloss=.3)
        for s in (-1, 1): p = [(.03, .42), (.165, .43), (.165, .455), (.140, .465), (.138, .56), (.10, .57), (.09, .54), (.045, .54), (.045, .64), (0, .64)]; p = p if s > 0 else [(r, -y) for r, y in p[::-1]]; b.lathe(p, lambda V, N: np.where((np.hypot(V[:, 0], V[:, 2]) > .13)[:, None], rgb('#9b948a')[None], rgb('#5a4a3c')[None]), seg=16, cap=False, surf='smooth', metal=.45, gloss=.4)
    return b


def engine(col):
    def f(lod):
        b = Builder(lod, 9); b.box(0, 0, 0, .34, .08, .60, '#5a4632', 'wood'); b.box(0, .08, .02, .30, .27, .34, col, 'smooth', bevel=.03, gloss=.4); b.box(0, .35, -.02, .22, .15, .20, col, 'smooth', bevel=.03, gloss=.4)
        with b.at((0, .56, .14), rz=np.pi / 2): b.cyl(0, -.15, 0, .085, .30, '#c9ccce', seg=10, surf='smooth', metal=.5, gloss=.6)
        with b.at((.17, .22, .02), rz=-np.pi / 2): b.lathe([(.19, 0), (.19, .05), (.07, .06), (0, .06)], '#3a3835', seg=14, cap=False, surf='smooth', metal=.3, gloss=.4)
        b.tube([(-.13, .42, -.05), (-.20, .55, -.08), (-.20, .72, -.08)], .022, '#4a443c', 5); b.box(.21, .02, -.16, .03, .30, .06, '#1f1d1b', 'smooth')
        for i in range(4 if b.near else 0): b.box(0, .37 + i * .032, -.02, .26, .012, .24, '#2f6f6c' if col == '#4FB0AC' else '#7a2a12', 'smooth')
        return b
    return f


# ---- people of the bamboo train: seated guests, the driver squatting, men lifting ------------------------------------------------
def person(pose, shirt, pants, skin='#b97f56', long_hair=False, krama=None):
    def f(lod):
        b = Builder(lod, 9); near = b.near; H = sc
        n = 1 if near else .3; add = lambda s, t, c, **k: b.raw(*(lambda VF: (VF[0], sc._vnorm(*VF), VF[1]))(sc.mesh_sdf(s, .022 if near else .04, max(40, int(t * n)))), c, **{'surf': 'cloth', **k})
        if pose == 'sit':     # cross-legged, hands on the knees
            hip = (0, .10, 0); add(H.union(H.ball((0, .11, 0), (.17, .12, .14)), *[H.cap((s * .09, .11, .02), (s * .30, .11, .20), .085, .062) for s in (-1, 1)], *[H.cap((s * .30, .09, .20), (s * .02, .06, .28), .060, .048) for s in (-1, 1)], k=.04), 320, pants); top, lean = .50, .02; arms = [((s * .19, .47, .0), (s * .27, .27, .06), (s * .22, .19, .20)) for s in (-1, 1)]
        elif pose == 'legs':  # legs stretched out, leaning back on the hands
            hip = (0, .10, 0); add(H.union(H.ball((0, .11, -.02), (.17, .12, .14)), *[H.cap((s * .09, .11, .02), (s * .11, .22, .38), .080, .060) for s in (-1, 1)], *[H.cap((s * .11, .22, .38), (s * .10, .06, .70), .058, .045) for s in (-1, 1)], k=.04), 320, pants); top, lean = .50, -.10; arms = [((s * .19, .46, -.08), (s * .28, .25, -.22), (s * .27, .04, -.26)) for s in (-1, 1)]
        elif pose == 'squat': # the driver, one hand back on the lever
            hip = (0, .24, -.08); add(H.union(H.ball((0, .25, -.08), (.16, .13, .14)), *[H.cap((s * .09, .25, -.05), (s * .17, .46, .20), .080, .062) for s in (-1, 1)], *[H.cap((s * .17, .46, .20), (s * .13, .07, .06), .058, .045) for s in (-1, 1)], *[H.cap((s * .13, .04, .02), (s * .14, .035, .18), .04, .035) for s in (-1, 1)], k=.04), 380, pants); top, lean = .68, .10; arms = [((.19, .64, .04), (.28, .46, .16), (.20, .46, .32)), ((-.19, .64, .02), (-.32, .46, -.10), (-.30, .34, -.28))]
        else:                 # 'lift': standing, bent a little, both hands holding a load in front at 0.75 m; walk: one leg ahead
            hip = (0, .86, -.06); add(H.union(H.ball((0, .88, -.06), (.16, .12, .13)), *[H.cap((s * .09, .86, -.05), (s * .11, .47, .06 + s * .10), .082, .062) for s in (-1, 1)], *[H.cap((s * .11, .47, .06 + s * .10), (s * .11, .08, -.04 + s * .18), .058, .045) for s in (-1, 1)], *[H.cap((s * .11, .04, -.06 + s * .18), (s * .11, .035, .10 + s * .18), .042, .036) for s in (-1, 1)], k=.04), 420, pants); top, lean = 1.32, .10; arms = [((s * .19, 1.28, .05), (s * .25, 1.02, .10), (s * .24, .80, .34)) for s in (-1, 1)]
        ty = top; tz = hip[2] + lean
        add(H.union(H.cap((0, hip[1] + .06, hip[2]), (0, ty - .10, tz), .135, .150), H.cap((-.13, ty - .03, tz), (.13, ty - .03, tz), .070, .070), k=.06), 260, shirt)
        for a, e, h in arms: add(H.cap(a, tuple(np.array(a) * .4 + np.array(e) * .6), .058, .052), 60, shirt); add(H.cap(a, e, .044, .038).u(H.cap(e, h, .038, .030), .02).u(H.ball(h, .040), .02), 130, skin, surf='smooth', gloss=.15)
        hd = (0, ty + .185, tz + .03); add(H.cap((0, ty, tz), (0, ty + .10, tz + .01), .045, .045).u(H.ball(hd, (.092, .118, .105)), .02), 200, skin, surf='smooth', gloss=.15)
        hair = H.ball((0, hd[1] + .025, hd[2] - .02), (.104, .115, .114)) - H.ball((0, hd[1] - .06, hd[2] + .12), (.095, .12, .10)); hair = hair.u(H.tube([(0, hd[1] - .02, hd[2] - .10), (0, hd[1] - .16, hd[2] - .13), (0, hd[1] - .34, hd[2] - .12)], [.075, .07, .03], 8), .03) if long_hair else hair; add(hair, 220, '#17120f', surf='smooth', gloss=.3)
        if krama: add(H.ring((0, ty + .035, tz + .01), .085, .030, axis=(0, 1, .25), flat=.8), 160, lambda V, N: np.where(((np.floor(V[:, 0] * 28) + np.floor(V[:, 1] * 28) + np.floor(V[:, 2] * 28)) % 2 < 1)[:, None], rgb(krama)[None], rgb('#f0ece4')[None]))
        if near:
            for s in (-1, 1): b.ball((s * .035, hd[1] + .012, hd[2] + .094), (.012, .010, .008), '#120e0c', 6)
            b.box(0, hd[1] - .052, hd[2] + .088, .040, .010, .012, '#8a4436', 'smooth')
        return b
    return f


# ---- Phnom Sampov, "the boat": a block of limestone, the high cliff at the left, a second lower one at the right --------------------
def sampov(lod):
    b = Builder(lod, 40); k = 1 if b.near else 2
    X = np.array([-168, -150, -128, -119, -114, -100, -88, -66, -44, -22, 2, 26, 50, 74, 96, 112, 119, 126, 146, 168.]); Y = np.array([0, 5, 15, 27, 52, 59, 60, 55, 48.5, 50.5, 47, 41, 43, 37, 36, 32, 20, 11, 4, 0.])
    top = lambda x: np.interp(x, X, Y)
    def f(P):
        x, y, z = P[:, 0], P[:, 1], P[:, 2]; t = top(x + 5 * np.sin(z * .05)); n = sc.fbm(P, .035, 3, 5) * 10 + sc.fbm(P * sc.v3(1, .25, 1), .16, 2, 9) * 3.4
        cliff = np.clip((y - 12) / 26, 0, 1); wild = np.clip((np.abs(x + 4) - 66) / 24, 0, 1) + .55 * np.clip(np.sin(x * .085 + 1.2) * 3 - 1.2, 0, 1); wild = np.clip(wild, 0, 1); d = 30 + 26 * (1 - np.clip(y / 24, 0, 1)) ** 1.4 * wild + (1 - wild) * 34 * (1 - np.clip(y / np.maximum(t, 1), 0, 1)) + 5 * np.sin(x * .045) - 6 * cliff * wild
        return np.maximum((y - t) * .82, np.abs(z) - d) - n * np.clip((t - 2) / 14, 0, 1)
    s = sc.S(f, (-185, -8, -75), (185, 76, 75)); V, F = sc.mesh_sdf(s, 2.6 * k, 11000 if k == 1 else 1800); keep = V[F].mean(1)[:, 1] > -5; F = F[keep]; N = sc._vnorm(V, F)
    fo = (sc.fbm(V, .09, 2, 3) + .5); steep = np.clip((.40 - N[:, 1] + .22 * sc.fbm(V, .05, 2, 8)) / .14, 0, 1) * np.clip((V[:, 1] - 9 - 7 * sc.fbm(V, .05, 2, 4)) / 6, 0, 1)
    tree = mixc('#2a4426', '#50693a', np.clip(fo, 0, 1)[:, None]); st = np.clip(sc.fbm(V * sc.v3(1, .14, 1), .30, 2, 6) * 1.5 + .5, 0, 1); rock = mixc('#6f6c64', '#b3aea2', st[:, None]); ru = np.clip(sc.fbm(V * sc.v3(1, .2, 1), .12, 2, 12) * 2.4 - .1, 0, 1); rock = mixc(rock, '#A0714E', .55 * ru[:, None])
    c = mixc(tree, rock, steep[:, None]) * (.82 + .30 * np.clip(N[:, 1], 0, 1))[:, None]; b.raw(V, N, F, np.clip(c, 0, 1), 'smooth')
    if b.near: # crowns along the top edge and the foot, so the outline is a wood and not a rock
        r = np.random.default_rng(4)
        for i in range(620):
            g = i % 3; x = r.uniform(-150, 150); z = r.uniform(-20, 34) if g == 1 else r.uniform(42, 66); q = r.uniform(2.2, 4.2); o, y0 = np.array([x, 90., z], np.float32), 1.5
            if g == 2: x = r.uniform(-104, 100); o[0] = x; o[2] = z = r.uniform(26, 60)
            if g: hit = [h for h in np.arange(78, 0, -1.2) if s.f(np.array([[x, h, z]], np.float32))[0] < 0]; y0 = hit[0] + .2 if hit else None
            if y0 is None: continue
            b.ball((x, y0, z), (q * 1.15, q * .85, q), mixc('#33502c', '#6b8745', r.random()), 6)
    gy = lambda x, z: next((h for h in np.arange(80, 20, -.5) if s.f(np.array([[x, h, z]], np.float32))[0] < 0), 60.); ty = gy(-84, 10) - .5
    for x, h, q in ((-94, 21, 1.5), (-83, 16, 1.25)): b.lathe([(3.0 * q, -2), (3.0 * q, 0), (2.8 * q, 1.4), (2.0 * q, 1.8), (1.9 * q, 3.6), (1.2 * q, 5.0), *[(1.1 * q * (1 - i / 14) + .2, 5.0 + (h - 8) * i / 14 + (.12 if i % 2 else 0)) for i in range(14)], (.2, h - 3), (.05, h)], '#E0B040', (x, gy(x, 10), 10), 10, cap=False, surf='smooth', metal=.4, gloss=.55)
    b.lathe([(2.4, 0), (2.4, 2.2), (2.0, 2.6), (1.9, 4), (1.4, 5.4), (.8, 6.6), (.2, 7.8)], '#9a958a', (-71, gy(-71, 8), 8), 8, cap=False); b.box(-62, gy(-62, 10) - 1, 10, 12, 4.4, 7, '#efe8d6'); b.hip(-62, gy(-62, 10) + 3.4, 10, 12, 7, 2.8, '#c25a34', over=.8, ridge=7, thick=0)
    b.tube([(-40, top(-40), 0), (-40, top(-40) + 19, 0)], .35, '#c9c2ba', 4); [b.box(-40, top(-40) + 3 + i * 4, 0, .8, 1.9, .8, '#c8463a' if i % 2 else '#efece6', 'smooth') for i in range(4)]
    for x, z, w in ((40, 62, 16), (-20, 66, 11), (92, 58, 13)): b.box(x, 0, z, w, 5, 8, '#efe9da'); b.hip(x, 5, z, w, 8, 3.4, '#c0533a', over=1, thick=0)
    return b


# ---- work on the fields: the hand tractor with its trailer (the bus, lorry and plough of every village), the small tracked harvester ---
def tractor(lod):
    b = Builder(lod, 9); near = b.near; RED, BLUE, IRON = '#c0372b', '#2F5E9E', '#4a4744'
    b.box(0, .42, 1.95, .46, .46, .80, RED, 'smooth', bevel=.05, gloss=.35); b.box(0, .88, 1.80, .34, .20, .36, RED, 'smooth', bevel=.04, gloss=.35); b.box(0, .50, 2.38, .40, .32, .06, '#2a2826', 'smooth'); b.box(0, .34, 1.7, .30, .12, 1.3, IRON, 'smooth')
    b.lathe([(.09, 0), (.12, .02), (.12, .15), (.09, .17)], '#f2e6b0', (0, .82, 2.32), 12, 'smooth', gloss=.6); b.tube([(.18, .9, 1.7), (.18, 1.35, 1.7), (.18, 1.45, 1.62)], .03, '#2a2826', 6)
    with b.at((.25, .66, 2.0), rz=-np.pi / 2): b.lathe([(.20, 0), (.20, .05), (.06, .06), (0, .06)], '#e2c23f', seg=14, cap=False, surf='smooth')
    for q in (-1, 1):
        with b.at((q * .42, .44, 1.72), rz=np.pi / 2):   # iron-spoked wheels with rubber lugs
            b.lathe([(.32, -.09), (.42, -.10), (.44, 0), (.42, .10), (.32, .09)], '#24211f', seg=20, cap=False, surf='smooth'); b.lathe([(.32, -.07), (.10, -.03), (.10, .03), (.32, .07)], RED, seg=14, cap=False, surf='smooth')
        if near:
            for i in range(14): a = i / 14 * 2 * np.pi; b.box(q * .42, .44 + np.cos(a) * .44 - .025, 1.72 + np.sin(a) * .44, .20, .05, .05, '#24211f', 'smooth')
        b.tube([(q * .16, .62, 1.5), (q * .30, .95, .95), (q * .34, 1.10, .35), (q * .34, 1.09, .12)], .028, IRON, 6); b.tube([(q * .34, 1.10, .34), (q * .34, 1.09, .1)], .036, '#1d1b1a', 6)
        with b.at((q * .82, .40, -1.75), rz=np.pi / 2): b.lathe([(.22, -.09), (.38, -.10), (.40, 0), (.38, .10), (.22, .09)], '#24211f', seg=18, cap=False, surf='smooth')
        b.box(q * .82, .23, -1.75, .10, .34, .34, '#d9d3c4', 'smooth', bevel=.10)
    b.tube([(0, .42, 1.1), (0, .50, .3), (0, .62, -.3)], .05, IRON, 6); b.box(0, .66, -1.65, 1.56, .10, 2.9, '#8a6a48', 'wood'); b.box(0, .56, -1.65, 1.3, .1, 2.9, IRON, 'smooth')
    for x in (-.76, .76):
        for h in (.98, 1.16): b.box(x, h, -1.65, .05, .07, 2.9, BLUE, 'smooth')
        for z in np.linspace(-3.05, -.25, 6 if near else 3): b.box(x, .74, z, .06, .50, .07, BLUE, 'smooth')
    for h in (.98, 1.16): b.box(0, h, -3.08, 1.56, .07, .05, BLUE, 'smooth')
    for i, (x, y, z, r) in enumerate([(-.40, .76, -2.65, .1), (.38, .76, -2.62, -.1), (-.38, .76, -1.85, 0), (.40, .76, -1.90, .15), (0, 1.12, -2.30, 1.4), (.05, 1.12, -2.80, 1.5)]):   # sacks of rice, white with coloured stripes
        c = ['#c8433a', '#3a6fb0', '#3f8f5a'][i % 3]
        with b.at((x, y, z), ry=r):
            blob = sc.plate([(-.32, .02), (.32, .02), (.34, .20), (.28, .34), (-.28, .34), (-.34, .20)], (0, 0, 0), (0, 0, 1), .30, .07); b.raw(*(lambda VF: (VF[0], sc._vnorm(*VF), VF[1]))(sc.mesh_sdf(blob, .05, 150 if near else 40)), lambda V, N, c=c: np.where((np.abs(np.abs(V[:, 0]) - .13) < .035)[:, None], rgb(c)[None], rgb('#ece6d6')[None]), surf='cloth')
    return b


def harvester(lod):
    b = Builder(lod, 9); near = b.near; G, Y, DK = '#3f8a3c', '#e9c235', '#2b2927'
    for q in (-1, 1):
        t = [(np.cos(a), np.sin(a)) for a in np.linspace(0, 2 * np.pi, 17)[:-1]]
        with b.at((q * .78, .42, -.1), ry=np.pi / 2): b.prism([(c * .36 + (.95 if c > 0 else -.95), s * .36) for c, s in t], -.24, .24, DK, 'smooth')
        for z in (-.95, -.35, .25, .85):
            with b.at((q * 1.03, .40, z - .1), rz=-q * np.pi / 2): b.lathe([(.20, 0), (.18, .02), (0, .03)], '#8a8782', seg=10, cap=False, surf='smooth')
    b.box(0, .85, -.45, 1.9, 1.15, 2.5, G, 'smooth', bevel=.07, gloss=.35); b.box(0, 2.0, -.95, 1.7, .55, 1.3, G, 'smooth', bevel=.06, gloss=.35); b.box(0, 1.35, -.45, 1.93, .16, 2.4, Y, 'smooth', faces='xX'); b.box(.55, 1.0, -1.75, .7, .8, .12, DK, 'smooth')
    b.box(.45, .95, 1.05, .95, .12, .8, '#77736b', 'smooth'); b.box(.45, 1.07, .85, .5, .4, .45, DK, 'smooth', bevel=.05); b.box(.45, 1.05, 1.42, .75, .75, .12, G, 'smooth', bevel=.04)   # the driver's place
    for x in (-.05, .95):
        for z in (.55, 1.4): b.tube([(x, 1.0, z), (x, 2.75, z)], .025, '#d8d2c4', 5)
    b.box(.45, 2.75, .95, 1.35, .07, 1.35, Y, 'smooth', bevel=.02)
    b.poly([(-.95, .30, 1.6), (.95, .30, 1.6), (.35, 1.05, .8), (-.95, 1.05, .8)], G, 'smooth'); b.box(0, .16, 2.05, 2.35, .10, 1.0, '#8f8c86', 'smooth'); b.box(0, .2, 1.58, 2.35, .62, .08, G, 'smooth')
    for q in (-1, 1): b.box(q * 1.2, .16, 2.05, .07, .5, 1.1, Y, 'smooth')
    for i in range(6): a = i / 6 * 2 * np.pi; b.box(0, .82 + np.cos(a) * .42, 2.25 + np.sin(a) * .42, 2.2, .05, .06, '#c23a30', 'smooth')
    for q in (-1, 0, 1):
        for i in range(3): a = i / 3 * np.pi; b.tube([(q * 1.05, .84 + np.cos(a) * .42, 2.25 + np.sin(a) * .42), (q * 1.05, .84 - np.cos(a) * .42, 2.25 - np.sin(a) * .42)], .018, '#c23a30', 4)
    b.tube([(-.7, 2.2, -1.2), (-.7, 2.95, -1.2), (-1.0, 3.15, -1.0), (-2.1, 3.0, -.4), (-2.3, 2.8, -.3)], .11, Y, 7); b.tube([(-.2, 2.5, -1.3), (-.2, 3.0, -1.3)], .05, DK, 6)
    return b


MODELS = {'tractor': tractor, 'harvester': harvester, 'railcar': railcar, 'coach': coach, 'loco': loco, 'deck_a': deck('#29538C', ['#c9cf3a', '#3f8f4a', '#d8d84a', '#2f7a44'], '#29538C'), 'deck_b': deck('#B23A2A', ['#d8443a', '#e8b83a', '#7a3a8a', '#e8b83a'], '#d9a62e'), 'axle': axle, 'engine_a': engine('#4FB0AC'), 'engine_b': engine('#C4431F'),
          'sit_a': person('sit', '#e8e4da', '#2f3f6a', krama='#c8322f'), 'sit_b': person('sit', '#e0637a', '#4a3a5a', '#c68a5c', True), 'legs_a': person('legs', '#3a8a8f', '#3a3a44', '#d8a276'), 'legs_b': person('legs', '#f0b83c', '#6a3a4a', '#c68a5c', True), 'driver': person('squat', '#b8352c', '#2a2a34', '#a06a44', krama='#2f55a0'), 'lift_a': person('lift', '#b8352c', '#26262e', '#a06a44'), 'lift_b': person('lift', '#5a7a4a', '#4a4034', '#b0764a', krama='#c8322f'), 'sampov': sampov}
if __name__ == '__main__':
    names = sys.argv[2:] or list(MODELS); out = {}
    for n in names:
        big = n == 'sampov'
        for lod in (0, 1): out[n + ('_far' if lod else '')] = MODELS[n](lod).finish(ao=0 if big else .8, reach=1.6, rays=24 if lod == 0 else 14, dirt=0 if big or n[:3] in ('sit', 'leg', 'dri', 'lif') else .15, dirtc='#7a6048', ground=n in ('sampov',))
    write_glb(sys.argv[1], out)
