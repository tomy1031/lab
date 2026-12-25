"""tools/blender/courses/angkor/gopura.py — the western entrance of Angkor Wat, 118 m long: a low gallery with an open colonnade, three towers
that have lost their tops, a pavilion with a tall gateway for elephants at each end → gopura.glb (half, far_half). Front (the moat) = +z."""
from khmer import *


def build(lod):
    m = M(); L = 47.0; y = 1.1
    terrace(m, 58.6, 4.6, -.2, y + .2, .7, lod=lod)
    R = rect(L, 1.6, 0, -1.0); m.sweep([(0, y), (0, y + 3.3)], R, CARVED, .45, closed=True); m.sweep([(-1.5, y + 3.3), (-1.5, y)], R, BLOCK, .45, closed=True)
    roof(m, [(-L, -1.0), (L, -1.0)], 1.85, y + 3.3, 1.55, lod=lod)
    for sg in (1, -1): m.sweep([(3.1, y + 2.35), (3.3, y + 2.42), (3.3, y + 2.6), (2.8, y + 2.72), (1.6, y + 3.15), (0, y + 3.3)][::1], [(-L * sg, sg * .4 - (0 if sg > 0 else .8)), (L * sg, sg * .4 - (0 if sg > 0 else .8))] if sg > 0 else [(L, -2.0), (-L, -2.0)], TILES, .5) if sg > 0 else None
    for x, z, ry in along((-L, 3.2), (L, 3.2), 1.7 if lod else 3.4, .4): post(m, x, y, z, 2.4, .34, .54)
    if lod:
        crest(m, (-L, -1), (L, -1), y + 5.0)
        for x, z, ry in along((-L, .6), (L, .6), 3.4, 2): opening(m, x, y + .8, z, 1.1, 1.4, 0, 3, .14)
    for x, h, w in ((-16, 8.4, 2.5), (0, 10.4, 3.0), (16, 8.4, 2.5)):
        m.box((x, 0, -1), (2 * w + 5.5, y + 4.2, 7.4), CARVED, .5); roof(m, [(x - w - 3.4, -1), (x + w + 3.4, -1)], 2.2, y + 4.2, 1.9, lod=lod); roof(m, [(x, 4.0), (x, -6)], w * .85, y + 4.2, 1.9, lod=lod)
        porch(m, x, y, 2.6, 0, w * .85, 3.9, 3.6, y, lod, steps=2); stairs(m, x, 6.1, 0, y, w * 1.5, 1.8, 0, 5, lod=lod)
        for q in (-1, 1): pediment(m, x + q * (w + 3.4), y + 4.1, -1, 2.3, 3.4, q * pi / 2, .52, lod=lod)
        b = y + 5.2; pl = [(redent(w * f, 1.06, lod > 0) + np.array([x, -1], f32), v) for f, v in ((1, y + 3), (1, b), (1.1, b + .3), (1.1, b + .6))]; m.loft(pl, CARVED, .5); tower(m, x, b + .6, -1, w * .98, (h - b) * 2.0, 7, 1.05, 2.4, seed=int(x) + 40, broken=.50, lod=lod, knob=False, tone=.52)
    for q in (-1, 1):                             # the elephant gates
        x = q * 53.6; m.box((x - 2.9, 0, -.6), (1.5, 6.2, 7.0), CARVED, .5); m.box((x + 2.9, 0, -.6), (1.5, 6.2, 7.0), CARVED, .5); m.box((x, 5.0, -.6), (7.3, 1.5, 7.0), CARVED, .5); m.box((x, 0, -.7), (4.4, 5.1, .4), PLAIN, .05)
        roof(m, [(x, 3.6), (x, -4.8)], 3.5, 6.4, 2.5, lod=lod); pediment(m, x, 6.3, 3.3, 3.7, 4.6, 0, .54, lod=lod); roof(m, [(x - 5.0, -.6), (x + 5.0, -.6)], 2.4, 5.6, 2.0, lod=lod); pediment(m, x + q * 5.0, 5.4, -.6, 2.5, 3.4, q * pi / 2, .52, lod=lod)
    return m


if __name__ == '__main__': finish('gopura', {'half': build(1), 'far_half': build(0)}, dist=5, samples=48, wear=.04, boost=.62, half=True)
