"""tools/blender/courses/angkor/temple.py — Angkor Wat at about 1:2 → temple.glb (near), temple_far.glb. Front (west in the game) = +z.
    python tools/blender/courses/angkor/temple.py
Middle tower 32.5 m; first gallery 94 m wide; tower spacing 11.6 m; seen from the front the tip of the middle tower stands 1.05 spacings above
the roof of the top gallery, the corner towers 0.65 (measured on photographs)."""
from khmer import *

S3 = 11.6                                        # spacing of the five towers


def gallery1(m, lod):
    a, b, y = 45.0, 34.0, 1.9; R = rect(a, b)
    terrace(m, a + 2.6, b + 2.6, 0, y, 1.1, lod=lod, fill=False); m.sweep([(3.4, y), (-3.0, y)], R, BLOCK, .5, closed=True)   # floor
    m.sweep([(0, y), (0, y + 3.7)], R, CARVED, .42, closed=True); m.sweep([(-3.2, y + 3.7), (-3.2, y)], R, BLOCK, .5, closed=True)
    m.sweep([(2.75, y + 2.35), (2.75, y + 2.6), (2.95, y + 2.62), (2.95, y + 2.75), (2.5, y + 2.85), (1.6, y + 3.25), (.7, y + 3.5), (0, y + 3.6)], R, TILES, .5, closed=True)                                           # half roof
    m.sweep([(2.75, y + 2.35), (2.45, y + 2.35), (2.45, y + 2.6)], R, BLOCK, .4, closed=True)
    m.sweep([(o - 1.6, v) for o, v in vault(1.75, y + 3.85, 1.55, .2, lod)], R, TILES, .52, closed=True)
    step = 1.55 if lod else 3.1
    for i in range(4):
        p, q = R[i], R[(i + 1) % 4]
        for x, z, ry in along(p, q, step, .6):
            o = np.array([math.sin(ry), math.cos(ry)]) * 2.6; post(m, x + o[0], y, z + o[1], 2.4, .32, .55)
            if lod: o *= .62; post(m, x + o[0], y, z + o[1], 2.9, .26)
        if lod: d = unit(np.array(q, float) - p); nn = np.array([d[1], -d[0]]) * 1.6; crest(m, np.array(p) + nn + d * 3, np.array(q) + nn - d * 3, y + 5.6)
    # corner pavilions and the entrances in the middle of the sides
    for sx in (-1, 1):
        for sz in (-1, 1):
            x, z = sx * (a - 1.5), sz * (b - 1.5); m.box((x, 0, z), (8.6, y + 4.3, 8.6), CARVED, .5); roof(m, [(x - 5.2, z), (x + 5.2, z)], 2.3, y + 4.3, 2.2, lod=lod); roof(m, [(x, z + 5.2), (x, z - 5.2)], 2.3, y + 4.3, 2.2, lod=lod)
            for k in range(4):
                an = k * pi / 2; c, s = math.sin(an), math.cos(an); pediment(m, x + c * 5.2, y + 4.2, z + s * 5.2, 2.5, 4.0, an, .54, lod=lod)
                if (c == sx or s == sz): porch(m, x + c * 4.3, y, z + s * 4.3, an, 2.2, 3.2, 2.6, y, lod, steps=2); stairs(m, x + c * 7.6, z + s * 7.6, 0, y, 2.2, 1.8, an, 6, lod=lod)
    for an, dist, wide in ((0, b, 1), (pi / 2, a, .8), (-pi / 2, a, .8), (pi, b, .8)):
        c, s = math.sin(an), math.cos(an); P = lambda u, d: (c * (dist + d) + s * u, s * (dist + d) - c * u); ks = (0,) if wide < 1 else (0, -8.5, 8.5)
        for u in ks:
            w = 2.7 if u == 0 else 2.0; hh = 4.6 if u == 0 else 3.7; x, z = P(u, 0); porch(m, *(P(u, .4)[0], y, P(u, .4)[1]), an, w, hh, 4.6 if u == 0 else 3.6, y, lod, steps=3 if u == 0 else 2)
            q0, q1 = P(u, 2), P(u, -5); roof(m, [q0, q1], w * 1.0, y + hh + .1, w * 1.05, lod=lod); x, z = P(u, 5.0 if u == 0 else 4.0); stairs(m, x, z, 0, y, w * 1.05, 2.4, an, 7, lod=lod)
        if wide == 1: q0, q1 = P(-13, -1.6), P(13, -1.6); m.box((*np.array([P(0, -1.6)[0]]), y + 3.2, P(0, -1.6)[1]), (24, 1.5, 4.4), CARVED, .5); roof(m, [q0, q1], 2.1, y + 4.7, 1.8, lod=lod)


def level2(m, lod):
    a, b, z0, y0, y = 25.0, 23.0, -3.5, 1.8, 5.2; R = rect(a, b, 0, z0)
    # cross-shaped cloister between the first and the second enclosure
    for u in (-8.5, 0, 8.5): roof(m, [(u, 34), (u, 18)], 2.0, 6.3, 1.7, lod=lod); m.box((u, 0, 27), (3.6, 6.4, 16), CARVED, .46)
    roof(m, [(-10.5, 26.5), (10.5, 26.5)], 2.0, 6.3, 1.7, lod=lod); m.box((0, 0, 26.5), (21, 6.4, 3.6), CARVED, .46)
    terrace(m, a + 1.2, b + 1.2, y0 - 1.8, y - y0 + 1.8, 1.0, 0, z0, n=2, lod=lod); m.sweep([(0, y), (0, y + 3.3), (.18, y + 3.3), (.18, y + 3.5)], R, CARVED, .5, closed=True); m.sweep([(-3.6, y + 3.5), (-3.6, y)], R, BLOCK, .5, closed=True); m.sweep([(o - 1.8, v) for o, v in vault(1.9, y + 3.5, 1.7, .25, lod)], R, TILES, .5, closed=True)
    for i in range(4):
        for x, z, ry in along(R[i], R[(i + 1) % 4], 3.4 if lod else 6.8, 4.5): opening(m, x, y + 1.0, z, 1.15 if lod else 2.2, 1.45, ry, 3 if lod else 0, .14 if lod else 0)
        if lod: d = unit(np.array(R[(i + 1) % 4], float) - R[i]); nn = np.array([d[1], -d[0]]) * 1.8; crest(m, np.array(R[i]) + nn + d * 4, np.array(R[(i + 1) % 4]) + nn - d * 4, y + 5.35)
    for sx in (-1, 1):
        for sz in (-1, 1):                       # the stumps of its four corner towers
            x, z = sx * (a - 1.6), z0 + sz * (b - 1.6); m.loft([(redent(3.0, 1.08, False), 0), (redent(3.0, 1.08, False), y + 4.0), (redent(3.25, 1.08, False), y + 4.3), (redent(3.25, 1.08, False), y + 4.7)], CARVED, .5); tower(m, x, y + 4.7, z, 2.55, 9.5, 6, 1.05, seed=sx + 3 * sz + 9, broken=[.52, .44, .5, .58][(sx + 1) + (sz + 1) // 2], lod=lod, knob=False)
            for an in (0, pi / 2, pi, -pi / 2):
                c, s = math.sin(an), math.cos(an)
                if c == sx or s == sz: porch(m, x + c * 2.9, y, z + s * 2.9, an, 1.35, 2.7, 1.5, .4, lod, steps=1, cols=False)
    porch(m, 0, y, z0 + b + .2, 0, 2.4, 4.0, 3.0, 2.5, lod, steps=2, cols=False); roof(m, [(0, z0 + b + 1), (0, z0 + b - 6)], 2.4, y + 4, 2.4, lod=lod)
    for u in (-8.5, 8.5): porch(m, u, y, z0 + b + .2, 0, 1.6, 3.0, 1.8, 2.5, lod, steps=1, cols=False)


def bakan(m, lod):
    """the top terrace: a steep moulded pyramid with twelve stairs, a square gallery, the four corner towers and the great one"""
    a, z0, y0, y = S3 + 2.6, -3.5, 5.0, 13.6
    for i in range(3): h = (y - y0) / 3; terrace(m, a + 2.7 - i * 1.15, a + 2.7 - i * 1.15, y0 + i * h, h, .55, 0, z0, lod=lod, fill=False)
    m.box((0, y - .4, z0), (2 * a + .8, .4, 2 * a + .8), BLOCK, .5)
    for k in range(4):
        an = k * pi / 2; c, s = math.sin(an), math.cos(an)
        for u in (-S3, 0, S3): x, z = c * (a + .3) + s * u, s * (a + .3) - c * u; stairs(m, x, z0 + z, y0, y - y0, 2.1 if u else 2.7, 3.7, an, 10, .55, lod=lod)
    g = S3 + 1.5; R = rect(g, g, 0, z0); H = 3.6
    m.sweep([(0, y), (.12, y + .3), (0, y + .5), (0, y + H), (.2, y + H), (.2, y + H + .25)], R, CARVED, .5, closed=True); m.sweep([(-3.0, y + H), (-3.0, y)], R, BLOCK, .45, closed=True); m.sweep([(o - 1.5, v) for o, v in vault(1.65, y + H + .25, 1.55, .22, lod)], R, TILES, .5, closed=True)
    for i in range(4):
        for x, z, ry in along(R[i], R[(i + 1) % 4], 2.25 if lod else 4.5, 4.4): opening(m, x, y + 1.0, z, 1.1 if lod else 1.8, 1.55, ry, 4 if lod else 0, .14 if lod else 0)
        if lod: d = unit(np.array(R[(i + 1) % 4], float) - R[i]); nn = np.array([d[1], -d[0]]) * 1.5; crest(m, np.array(R[i]) + nn + d * 5, np.array(R[(i + 1) % 4]) + nn - d * 5, y + H + 1.95)
    for an in (0, pi / 2): d = np.array([math.sin(an), math.cos(an)]) * S3; m.box((0, y, z0), (3.4 if an == 0 else 2 * S3, 4.2, 2 * S3 if an == 0 else 3.4), CARVED, .47); roof(m, [(d[0], z0 + d[1]), (-d[0], z0 - d[1])], 1.9, y + 4.2, 1.8, lod=lod)
    for sx, sz, w, h, tip, tw, seed in [(-1, -1, 2.55, 4.9, 25.8, 2.62, 1), (1, -1, 2.55, 4.9, 25.8, 2.62, 2), (-1, 1, 2.55, 4.9, 25.8, 2.62, 3), (1, 1, 2.55, 4.9, 25.8, 2.62, 4), (0, 0, 3.4, 7.6, 32.5, 3.05, 5)]:
        x, z = sx * S3, z0 + sz * S3; L = lod > 0 and sx == 0; pl = [(redent(w * f, 1.12, L), y + v) for f, v in ((1, 0), (1, h - .75), (1.09, h - .5), (1.09, h - .25), (.98, h))]; pl = [(o + np.array([x, z], f32), v) for o, v in pl]; m.loft(pl, CARVED, .52)
        tower(m, x, y + h, z, tw, tip - y - h, 9 if sx == 0 else 8, 1.05, 3.0 if sx == 0 else 2.3, seed, lod=lod * (2 if sx == 0 else 1), tone=.52)
        for k in range(4):
            an = k * pi / 2; c, s = math.sin(an), math.cos(an)
            if sx == 0: porch(m, x + c * w, y, z + s * w, an, 2.1, 6.0, 2.6, 0, lod, steps=2, cols=False, door=False); opening(m, x + c * (w + 2.65), y + 1.2, z + s * (w + 2.65), 1.2, 3.0, an, 0, .16 if lod else 0, door=True)
            else:
                out = c == sx or s == sz; porch(m, x + c * w, y, z + s * w, an, 1.45, 3.9, 1.7, 0, lod, steps=2 if lod else 1, cols=False, door=out)


def libraries(m, lod):
    for q in (-1, 1): x, z = q * 17, 26.5; terrace(m, 3.6, 5.0, 0, 1.8, .7, x, z); m.box((x, 1.8, z), (4.4, 2.7, 7.4), CARVED, .5); roof(m, [(x, z + 4.6), (x, z - 4.6)], 2.4, 4.5, 2.0, lod=lod); [pediment(m, x, 4.4, z + s * 4.6, 2.5, 3.6, 0 if s > 0 else pi, lod=lod) for s in (-1, 1)]


def build(lod):
    m = M(); m.box((0, -3, 0), (101, 3.05, 79), BLOCK, .45); gallery1(m, lod); level2(m, lod); bakan(m, lod)
    if lod: libraries(m, lod)
    return m


if __name__ == '__main__':
    import sys
    for name, lod in (('temple', 1), ('temple_far', 0)):
        if len(sys.argv) > 1 and name not in sys.argv[1:]: continue
        finish(name, {'half': build(lod)}, dist=7, samples=48, wear=.05 if lod else 0, boost=.6, half=True)
