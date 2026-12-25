"""tools/blender/courses/angkor/khmer.py — the vocabulary of Khmer temple building, out of stonework.py's solids.
base mouldings, galleries with half roofs and colonnades, pediments, windows with turned bars, lotus towers. Front = +z, metres."""
import math, random
import numpy as np
from stonework import *

rad = math.radians


def mould(h, out, n=1, lod=1):
    """profile of a moulded base: [(out, y)] from the foot to the top — steps, a round lotus band in the middle, steps back"""
    p = []
    if not lod: return [(out, 0), (out * .95, h * .2), (out * .55, h * .35), (out * .55, h * .7), (out * .95, h * .86), (out * .95, h)]
    for i in range(n):
        a, b = h * i / n, h / n; o = out * (1 - i * .35 / n)
        p += [(o, a), (o, a + b * .13), (o * .80, a + b * .17), (o * .80, a + b * .26), (o * .52, a + b * .34), (o * .66, a + b * .44), (o * .66, a + b * .56), (o * .50, a + b * .64), (o * .78, a + b * .76), (o * .78, a + b * .84), (o * .95, a + b * .88), (o * .95, a + b)]
    return p


def rect(a, b, x=0, z=0): return [(x - a, z + b), (x + a, z + b), (x + a, z - b), (x - a, z - b)]     # `out` of sweep() looks outwards


def terrace(m, a, b, y, h, out, x=0, z=0, kind=CARVED, tone=.5, n=1, lod=1, fill=True):
    """a moulded platform, top at y + h; a, b: half sizes of the top edge"""
    m.sweep([(o, y + v) for o, v in mould(h, out, n, lod)] + [(0, y + h)], rect(a, b, x, z), kind, tone, closed=True)
    if fill: m.box((x, y + h - .3, z), (2 * a, .3, 2 * b), BLOCK, tone)
    return m


def stairs(m, x, z, y, h, w, depth, ry=0.0, n=9, side=.5, lod=1):
    """a straight flight that comes down towards +z (turned by ry); its top edge at x, z"""
    s = M(); n = n if lod else 2
    for i in range(n):
        d = depth * (n - i) / n; s.box((0, h * i / n, d / 2), (w, h / n, d), PLAIN, .5)
    for q in (-1, 1): s.box((q * (w + side) / 2, 0, depth * .30), (side, h * .92, depth * .62), CARVED, .5); s.box((q * (w + side) / 2, 0, depth * .72), (side, h * .45, depth * .5), CARVED, .5)
    return m.put(s, (x + math.sin(ry) * 0, y, z), ry)


def vault(w, y, h, over=.25, lod=1):
    """section of a corbelled roof, w: half width at the eaves. A pointed barrel with an eaves moulding and a crest"""
    c = [(w + over, y - .12), (w + over, y + .10), (w + over * .4, y + .16)]
    k = [(1.0, .0), (.95, .30), (.80, .60), (.56, .84), (.26, .97), (.07, 1.0)]
    if not lod: return [(w + over, y - .12), (w + over * .4, y + .16), (w * .85, y + .16 + h * .52), (w * .4, y + .16 + h * .95), (-w * .4, y + .16 + h * .95), (-w * .85, y + .16 + h * .52), (-w - over * .4, y + .16), (-w - over, y - .12)]
    r = c + [(w * a, y + .16 + h * b) for a, b in k[1:]] + [(.09, y + .16 + h * 1.10)]
    return r + [(-a, b) for a, b in reversed(r)]


def roof(m, path, w, y, h, closed=False, over=.25, tone=.5, lod=1): return m.sweep(vault(w, y, h, over, lod), path, TILES, tone, closed)


def crest(m, a, b, y, step=.8, s=.45):
    """the row of little leaves on a ridge (most have fallen)"""
    a, b = np.array(a, float), np.array(b, float); L = np.hypot(*(b - a)); r = random.Random(int(L * 100) + int(y * 10)); ry = math.atan2(b[0] - a[0], b[1] - a[1]) + pi / 2
    for i in range(int(L / step)):
        if r.random() < .34: continue
        p = a + (b - a) * (i + .5) * step / L; m.leaf((p[0], y, p[1]), step * .8, s, ry, t=.2, back=True)


FLAME = [(-1, 0), (-1.06, .10), (-1.22, .16), (-1.20, .36), (-.98, .34), (-.94, .50), (-.80, .62), (-.70, .60), (-.62, .80), (-.42, .98), (-.32, .98), (-.18, 1.22), (0, 1.52)]


FLAME0 = [(-1, 0), (-1.18, .3), (-.74, .7), (0, 1.52)]


def pediment(m, x, y, z, w, h, ry=0.0, tone=.5, d=.35, lod=1):
    """a flame-shaped gable with a raised rim (the naga frame) round a carved field; w: half width, h: height"""
    fl = FLAME if lod else FLAME0; o = [(a * w, b * h / 1.52) for a, b in fl] + [(-a * w, b * h / 1.52) for a, b in fl[-2::-1]]; s = M(); c = np.array([0, h * .02])
    s.plate(o, -d, 0, CARVED, tone)
    if lod:
        inn = [(p[0] * .74, max(0, p[1] * .78)) for p in o]; n = len(o); V = [(a, b, .16) for a, b in o] + [(a, b, .16) for a, b in inn] + [(a, b, 0) for a, b in o] + [(a, b, 0) for a, b in inn]; F = []
        for i in range(n - 1): j = i + 1; F += [(i, i + n, j), (j, i + n, j + n), (i, j, i + 2 * n), (j, j + 2 * n, i + 2 * n), (i + n, i + 3 * n, j + n), (j + n, i + 3 * n, j + 3 * n)]
        s.add(V, [f[::-1] for f in F], CARVED, tone)
        s.leaf((0, h * .16, .02), w * .55, h * .42, 0, CARVED, tone, t=.35)
    return m.put(s, (x, y, z), ry)


def opening(m, x, y, z, w, h, ry=0.0, bars=0, frame=.16, tone=.55, door=False):
    """a dark opening with a stone frame, standing on a wall whose face is at z; bars: turned window bars"""
    s = M().add([(-w / 2, 0, .03), (w / 2, 0, .03), (w / 2, h, .03), (-w / 2, h, .03)], [(0, 1, 2), (0, 2, 3)], PLAIN, 0.0)
    if frame:
        for q in (-1, 1): s.bar((q * (w + frame) / 2, 0, 0), (frame, h, .16), CARVED, tone)
        s.bar((0, h, 0), (w + 2.4 * frame, frame * 1.3, .2), CARVED, tone, top=True)
        if not door: s.bar((0, -frame, 0), (w + 2 * frame, frame, .2), CARVED, tone, top=True)
    for i in range(bars): s.bar(((i + .5) / bars * w - w / 2, 0, .03), (w / bars * .5, h, .08), PLAIN, tone)
    return m.put(s, (x, y, z), ry)


def post(m, x, y, z, h, w, tone=.52, ry=0.0):
    """a pillar in a row: four sides, no top"""
    a = w / 2; o = np.array([[-a, -a], [-a, a], [a, a], [a, -a]], f32); m.put(M().loft([(o, 0), (o, h)], PLAIN, tone, top=False), (x, y, z), ry)


def column(m, x, y, z, h, w=.26, tone=.52, lod=1):
    post(m, x, y, z, h, w, tone)
    if lod: m.box((x, y + h - w * .7, z), (w * 1.45, w * .7, w * 1.45), CARVED, tone); m.box((x, y, z), (w * 1.35, w * .6, w * 1.35), CARVED, tone)


def along(a, b, step, margin=0.0):
    """points and the outward angle between two corners, `out` = right-hand side as in sweep()"""
    a, b = np.array(a, float), np.array(b, float); d = b - a; L = np.hypot(*d); d /= L; n = max(1, int((L - 2 * margin) / step)); o = (L - (n - 1) * step) / 2; ry = math.atan2(-d[1], d[0])
    return [(*(a + d * (o + i * step)), ry) for i in range(n)]


def tower(m, x, y, z, w, h, tiers=8, porch=1.0, power=2.4, seed=1, broken=1.0, lod=1, tone=.5, start=0.0, knob=True, few=False):
    """a Khmer tower from its shoulders up: tiers that shrink like a lotus bud, each a dark neck, a flaring cornice and a row of leaves.
    w: half width of the lowest tier, broken: share of the height that still stands"""
    r = random.Random(seed); s = M(); hs = [(1 - .55 * (i / tiers) ** 1.3) for i in range(tiers)]; top = .90 if knob else 1.0; k = h * top / sum(hs); yy = 0; W = lambda t: w * max(.10, 1 - (t * (1 - start) + start) ** power * .97); rings = []; plan = lambda q, p=porch: redent(q, p, fine=lod > 1)
    for i in range(tiers):
        t0, t1 = yy / h, (yy + hs[i] * k) / h; H = hs[i] * k; a, b = W(t0), W(t1)
        if t0 > broken: break
        if t1 > broken: a *= .9; b *= .9
        rings += [(plan(a * .92), yy), (plan(a * .91), yy + H * .38), (plan(a * .99), yy + H * .48), (plan(a * 1.03), yy + H * .60), (plan(a * 1.02), yy + H * .72), (plan((a + b) / 2 * .97), yy + H * .75)] if lod else [(plan(a * .92), yy), (plan(a * 1.03), yy + H * .55), (plan(a * 1.02), yy + H * .74)]
        if lod and i < tiers - 1:
            hh = H * .85
            for qa in range(4):
                an = qa * pi / 2
                for u, v, g in ((0, 1.0, 1.35), (.70, .74, 1.0)) if few else ((0, 1.0, 1.35), (.49, .84, 1.0), (-.49, .84, 1.0), (.74, .70, .9), (-.74, .70, .9)):
                    if r.random() < .13 + (.25 if t1 > broken - .15 and broken < 1 else 0): continue
                    p = rotY(an) @ np.array([u * a, 0, v * a * .97 * (porch if u == 0 else 1)]); s.leaf((p[0], yy + H * .72, p[2]), a * (.52 if u == 0 else .30), hh * g * .9, an if abs(u) < .6 else an + (pi / 8 if u > 0 else -pi / 8), t=.22, lean=.12, tone=tone + r.uniform(-.06, .06))
        yy += H
    s.loft(rings, CARVED, tone)
    if knob and broken >= 1:
        q = W(.90); s.lathe([(q * 1.25, 0), (q * 1.5, h * .012), (q * 1.05, h * .028), (q * .95, h * .04), (q * 1.08, h * .055), (q * .62, h * .072), (q * .5, h * .085), (q * .28, h * .098), (0, h * .108)], 12 if lod else 8, CARVED, tone, (0, h * .895, 0))
    elif lod:
        for i in range(7): a = i * 2.4; s.box((math.cos(a) * w * .5, yy - .1, math.sin(a) * w * .5), (w * r.uniform(.3, .55), r.uniform(.2, .6), w * r.uniform(.3, .5)), BLOCK, .45, r.random() * 3)
    return m.put(s, (x, y, z))


def porch(m, x, y, z, ry, w, h, d, base=0.0, lod=1, door=True, steps=2, cols=True, win=0):
    """a gabled porch that comes forward from a wall: steps of smaller and lower bays with pediments, columns and a dark door"""
    s = M(); zz = 0
    if not lod: steps, d = 1, d * .6
    for i in range(steps):
        k = 1 - .20 * i; ww, hh, dd = w * k, h * (1 - .16 * i), d * (.55 if i == 0 else .45)
        if i < steps - 1 or not cols: s.box((0, -base, zz + dd / 2), (2 * ww, hh + base, dd), CARVED, .5)
        else:
            s.box((0, -base, zz + dd / 2), (2 * ww + .3, base, dd + .3), CARVED, .5)
            for q in (-1, 1): column(s, q * (ww - .16), 0, zz + dd - .2, hh, .30, lod=lod)
            s.box((0, hh - .3, zz + dd / 2), (2 * ww, .3, dd), CARVED, .5)
        s.sweep(vault(ww, hh, ww * .95, .15, lod), [(0, zz - .3), (0, zz + dd)], TILES, .5); pediment(s, 0, hh, zz + dd, ww * 1.06, ww * 1.75, 0, .54, lod=lod); zz += dd if i < steps - 1 else 0
    if door: opening(s, 0, 0, zz, w * .62, h * .62, 0, 0, .14 if lod else 0, door=True)
    if win and lod:
        for q in (-1, 1): opening(s, q * w * 1.0, .8, d * .28, d * .2, 1.0, q * pi / 2, 3)
    return m.put(s, (x, y, z), ry)
