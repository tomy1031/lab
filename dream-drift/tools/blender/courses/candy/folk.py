#!/usr/bin/env python3
# folk.py — who lives here: marshmallows, butter biscuits with a scalloped edge, macaron children, and the bakers in their tall hats.
# About 1.4 m tall, shoulders at (±0.44, 0.78, 0). Parts: 1 left arm, 2 right arm and what it holds, 3 the body with its face.
#   python folk.py raw.glb [names]
from kit import *

INK = '#3a2018'


def face(b, y, z, w=.17, r=.062, brow=False, mouth='smile'):  # looks to +z: big eyes set wide, a small mouth, blush
    for s in (-1, 1):
        b.ball((s * w, y, z), (r, r * 1.45, r * .5), INK, 9 if b.near else 5, gloss=.95)
        if b.near: b.ball((s * w + r * .28, y + r * .55, z + r * .42), r * .33, '#ffffff', 5, glow=.3)
        b.ball((s * w * 1.95, y - .11, z - .035), (.07, .042, .03), '#f58a92', 7 if b.near else 4)
    if b.near: b.tube([(-.055, y - .085, z + .012), (0, y - .125, z + .02), (.055, y - .085, z + .012)] if mouth == 'smile' else [(-.03, y - .11, z), (0, y - .15, z + .02), (.03, y - .11, z)], .016, INK, 4)


def limbs(b, c, hold=None, foot=CHOC):
    for s in (-1, 1): b.ball((s * .17, .07, .06), (.13, .09, .18), foot, 9 if b.near else 5, gloss=.5)
    for p, s in ((1, -1), (2, 1)):
        b.part(p); b.tube([(s * .40, .78, 0), (s * .56, .68, .03), (s * .66, .52, .06)], [.075, .068, .062], c, 7 if b.near else 4); b.ball((s * .68, .48, .07), .095, c, 8 if b.near else 5)
        if s > 0 and hold: hold(b)
    b.part(3)


def flag(b): b.tube([(.68, .40, .12), (.70, 1.55, .12)], .018, CREAM, 4); b.surface(lambda u, v: np.stack([.70 + u * .62, 1.14 + v * .38, .12 + .05 * np.sin(u * 7)], 1), 5, 1, '#e5566f', surf='weave'); b.surface(lambda u, v: np.stack([.70 + (1 - u) * .62, 1.14 + v * .38, .11 + .05 * np.sin((1 - u) * 7)], 1), 5, 1, '#e5566f', surf='weave')
def spoon(b): b.tube([(.68, .30, .12), (.70, 1.15, .14)], .028, '#c98a4a', 5, 'biscuit'); b.ball((.70, 1.25, .15), (.10, .14, .05), '#c98a4a', 8, 'biscuit')
def lolly(b): b.tube([(.68, .35, .12), (.70, 1.1, .13)], .02, CREAM, 4); b.ball((.70, 1.28, .13), (.21, .21, .06), '#58b7c9', 11, gloss=.9); b.tube([(.70 + np.cos(t) * .02 * t, 1.28 + np.sin(t) * .02 * t, .185) for t in np.linspace(1, 8, 14)], .018, '#ffffff', 4) if b.near else None


def mallow(b, hold=flag, hat=None):  # a soft pillow of a body
    limbs(b, '#fff4ec', hold); s = sc.box((0, .68, 0), (.40, .50, .32), .20).disp(lambda P: -.05 * np.exp(-((P[:, 1] - .70) / .16) ** 2), .05); b.blob(s, 520, '#ffffff', h=.035, surf='sugar', jelly=.35)
    face(b, .92, .315); 
    if hat: hat(b)
    else: b.cream([(-.05, 1.16, 0), (.02, 1.28, .02), (.10, 1.36, 0)], [.10, .08, .03], '#f3a0ae', seg=8) if b.near else None


def toque(b): b.lathe([(.27, 1.12), (.28, 1.16), (.27, 1.32)], '#ffffff', seg=14, cap=False); [b.ball((np.cos(a) * .15, 1.42, np.sin(a) * .15), .185, '#ffffff', 9 if b.near else 5) for a in np.linspace(0, TAU, 6)[:-1]]; b.ball((0, 1.5, 0), .2, '#ffffff', 8)
def baker(b): mallow(b, spoon, toque); b.surface(lambda u, v: np.stack([np.sin((u - .5) * 2.1) * .425, .22 + v * .42, np.cos((u - .5) * 2.1) * .345], 1), 9, 1, '#e5566f', surf='weave')


def butter(b):  # a butter biscuit: a tablet with a scalloped edge, holes and a face, a scarf round it
    limbs(b, '#d99a55', lolly); n = 22
    def outline(u, g=0.): a = u * TAU; q = 1 / (np.abs(np.cos(a)) ** 5 + np.abs(np.sin(a)) ** 5) ** .2; r = q * (1 + .035 * np.cos(a * n)); return np.cos(a) * r * (.43 - g), .74 + np.sin(a) * r * (.54 - g)
    for s in (1, -1): b.surface(lambda u, v: np.stack([s * outline(u, .43 * v ** 3)[0], .74 + (outline(u, 0)[1] - .74) * (1 - v ** 3), np.full_like(u, 0) + s * (.09 + .05 * np.minimum(1, v * 3))], 1), 66, 3, lambda V, N: mixc('#c4823c', '#f0c47c', np.clip(1.15 - np.maximum(np.abs(V[:, 0:1]) / .46, np.abs(V[:, 1:2] - .74) / .57), 0, 1) ** .5), surf='biscuit')
    b.surface(lambda u, v: np.stack([*outline(u), (.5 - v) * .19], 1), 66, 1, '#b8742f', surf='biscuit'); face(b, .93, .15)
    if b.near:
        for x in (-.24, 0, .24): b.ball((x, .60, .138), (.03, .03, .012), '#8a5020', 6)
        b.cream([(-.44, .74, .05), (-.2, .70, .18), (.2, .70, .18), (.44, .74, .05)], .055, '#58b7c9', seg=7, taper=False)


def kid(b):  # a macaron on legs: smaller, wide
    limbs(b, '#ffffff', None, '#7a4a2e'); 
    for s, y in ((1, .74), (-1, .60)):
        with b.at((0, y, 0), rx=0 if s > 0 else np.pi): b.lathe([(.46, 0), (.475, .06), (.45, .17), (.36, .28), (.2, .35), (.001, .37)], '#ffffff', seg=20, gloss=.25, jelly=.2, cap=False); b.surface(lambda u, v: np.stack([np.cos(-u * TAU) * (.475 + .02 * np.sin(u * TAU * 15)), -.05 + v * .08, np.sin(-u * TAU) * (.475 + .02 * np.sin(u * TAU * 15))], 1), 30, 1, '#f4ecea', surf='sponge')
    b.lathe([(.40, .58), (.44, .62), (.44, .72), (.40, .76)], CREAM, seg=18, gloss=.3, cap=False); face(b, .90, .385, .15, .055)
    b.kiss(0, 1.08, 0, .13, .18, '#fff2df', seg=9, nv=4); b.ball((0, 1.29, 0), .055, BERRY, 7, gloss=.9)


MODELS = dict(mallow=mallow, baker=baker, butter=butter, kid=kid)
AO = {k: dict(ao=.45, reach=.5, rays=20) for k in MODELS}
if __name__ == '__main__': run(MODELS, AO)
