"""giants.py — the big trees of the village and the forest: trunks with houses in their roots (round doors, lit windows, stairs, balconies),
a bare giant, a stump with a cap for a roof, the root that arches over the road, roots that crawl beside it, crystals."""
from wood import *


def pol(a, r, y): return (math.sin(a) * r, y, math.cos(a) * r)


def trunk(seed, R=4.6, H=46, roots=6, flare=11.0, gap=0.0):
    """gap: the angle round the front (0) that stays free of roots, for a door"""
    g = np.random.default_rng(seed); w = lambda s: float(g.uniform(-s, s))
    t = limb([(0, -4, 0), (w(0.5), 5, w(0.5)), (w(1.2), 16, w(1.2)), (w(1.8), 30, w(1.8)), (w(2.2), H, w(2.2))], [R * 1.42, R * 1.08, R * 0.9, R * 0.84, R * 0.72], 12); L = []
    for i in range(roots):
        a = gap + (TAU - 2 * gap) * (i + 0.5) / roots + w(0.12); l = flare * float(g.uniform(0.85, 1.25)); s = 0.3 if i % 2 else -0.3
        L.append(limb([pol(a, R * 0.35, 6.5), pol(a, R * 1.35, 3.0), pol(a + s * 0.4, l * 0.72, 1.0 + 0.5 * (i % 2)), pol(a + s, l, -1.2)], [1.9, 1.6, 0.95, 0.3], 8))
    return t.u(blend(L, 0.6), 2.0)


def dress(b, s, seed, R, tris=5200, moss=0.6, cut=None, dent=None, far=0.13):
    f = ridges(0.30 * R / 4.6, 9, 0.05, seed); q = s.disp(f, 0.5)
    if dent is not None: q = q.cut(dent, 0.3)
    b.sdf(q, tris, 0.34, barkcol(moss, 7, seed, lichen=0.45, furrow=f), far=far, keep=lambda c: c[:, 1] > -1.6 if cut is None else (c[:, 1] > -1.6) & (c[:, 1] < cut)); return q


def stair(b, s, a0, turns, y0, y1, seed=0, w=1.7, every=5):
    n = int((y1 - y0) / 0.34); rim = []; k = 1 if b.near else 3
    for i in range(0, n, k):
        t = i / (n - 1); a, y = a0 + turns * TAU * t, y0 + (y1 - y0) * t; p, _ = hit(s, a, y); d = v3(math.sin(a), 0, math.cos(a)).astype(float); q = p + d * w * 0.36; rim.append(p + d * w * 0.80)
        with b.at((q[0], y, q[2]), ry=a): b.box(0, -0.1, 0, 0.66 * k, 0.12, w, mixc(PLANK, '#7a5a66', (i * 5 % 4) / 6), 'wood', bevel=0.03)
        if b.near and i % every == 0:
            x = p + d * w * 0.80; b.cyl(x[0], y - 0.1, x[2], 0.05, 1.05, '#7a5a66', seg=5, surf='wood')
            if i % (every * 3) == every: lantern(b, x[0], y + 0.85, x[2], 0.85, 0)
    b.tube([(r[0], y0 + (y1 - y0) * i * k / (n - 1) + 0.88, r[2]) for i, r in enumerate(rim)], 0.035, '#e6c890', 4)


def balcony(b, s, a0, a1, y, w=1.9, roof=None):
    n = 12 if b.near else 5; P = [hit(s, a0 + (a1 - a0) * i / n, y)[0] for i in range(n + 1)]; D = [np.array(pol(a0 + (a1 - a0) * i / n, 1, 0)) for i in range(n + 1)]
    for i in range(n):
        u, v, e, f = (np.array((q[0], y, q[2])) for q in (P[i] - D[i] * 0.5, P[i + 1] - D[i + 1] * 0.5, P[i] + D[i] * w, P[i + 1] + D[i + 1] * w)); z = np.array((0, 0.2, 0))
        b.quad(u, e, f, v, mixc(PLANK, '#8a6a70', 0.3 * (i % 2)), 'wood', n=(0, 1, 0)); b.quad(v - z, f - z, e - z, u - z, '#7a5a66', 'wood', n=(0, -1, 0)); b.quad(e - z * 1.3, f - z * 1.3, f, e, '#8a6a70', 'wood')
        if b.near:
            b.cyl(e[0], y, e[2], 0.06, 1.05, '#7a5a66', seg=5, surf='wood')
            if i % 4 == 2: m = P[i] + D[i] * 0.1; b.tube([(m[0], y - 2.0, m[2]), tuple(e - z)], 0.11, '#7a5a66', 5, 'wood')
    b.tube([(P[i][0] + D[i][0] * w, y + 1.02, P[i][2] + D[i][2] * w) for i in range(n + 1)], 0.05, '#e6c890', 5)
    if b.near:
        for i in (0, n): q = P[i] + D[i] * w; lantern(b, q[0], y + 1.0, q[2], 0.9, 0)


def awning(b, r, y, z):
    """a cap over a door, like half a mushroom"""
    with b.at((0, y, z)): b.lathe([(r * 0.94, -0.10), (r * 1.02, 0.02), (r * 0.9, 0.22), (r * 0.5, 0.5), (0, 0.6)], lambda P, N: np.where((N[:, 1:2] < 0), rgb('#e8d4e8'), mixc('#7d58c8', '#7d58c8', 0) * (0.85 + 0.3 * (np.sin(np.arctan2(P[:, 0], P[:, 2]) * 9)[:, None] > 0))), seg=20, cap=False, gloss=0.35); b.lathe([(0, -0.02), (r * 0.94, -0.10)][::-1], '#e8d4e8', seg=20, cap=False)


def house(lod, seed, big):
    b = Wood(lod); R = 5.0 if big else 4.3; s = trunk(seed, R, 46, 6, 11 if big else 9.5, 0.55); dent = sc.ball((0, 1.6, R * 1.45 + 0.9), (2.0, 2.5, 1.5)); q = dress(b, s, seed, R, dent=dent)
    p = hit(q, 0.0, 1.6)[0]; r = 1.35 if big else 1.15
    with b.at((0, 0.10, p[2] + 0.18)): door(b, r, '#d9763a' if big else '#3fa7a0'); awning(b, r * 1.75, r * 2.5, 0.35)
    lantern(b, r * 1.75, 2.1, p[2] + 0.9, 1.35, 0.35); b.tube([(r * 1.35, 3.2, p[2] - 0.3), (r * 1.6, 3.35, p[2] + 0.5), (r * 1.75, 3.25, p[2] + 0.9)], 0.05, '#6a5064', 5)
    for a, y, w in ([(0.42, 5.6, 0.62), (-0.40, 6.4, 0.7), (0.05, 9.6, 0.75), (0.7, 11.4, 0.55), (-0.85, 10.6, 0.6), (-0.1, 14.8, 0.6), (2.4, 7.0, 0.6), (3.6, 9.0, 0.65)] if big else [(0.35, 5.2, 0.6), (-0.5, 7.4, 0.62), (0.25, 10.4, 0.6), (3.0, 7.0, 0.6)]):
        p, n = hit(s, a, y)
        with b.at(tuple(p + n * 0.22), ry=math.atan2(n[0], n[2])): window(b, 0, 0, 0, w, box=True)
    if big:
        stair(b, s, 0.55, 0.92, 1.2, 12.6, seed); balcony(b, s, -0.9, 0.95, 12.6); p, n = hit(s, 0.35, 13.8)
        with b.at((p[0] + n[0] * 0.15, 12.62, p[2] + n[2] * 0.15), ry=0.35): door(b, 0.9, '#8a62c8') if b.near else window(b, 0, 1.1, 0, 0.9)
    else: balcony(b, s, -0.2, 0.75, 9.0, 1.4)
    if not b.near: return b.finish(ao=0.6, reach=4, rays=20)
    # a crooked flue with a hat
    a = 1.5; p, _ = hit(s, a, 8.0); d = np.array(pol(a, 1, 0)); b.tube([tuple(p - d * 0.3), tuple(p + d * 0.9), tuple(p + d * 1.2 + np.array((0, 1.6, 0))), tuple(p + d * 1.0 + np.array((0, 3.4, 0)))], 0.30, '#8a86a8', 8, 'rock'); t = p + d * 1.0; b.lathe([(0.62, 3.45), (0.5, 3.6), (0, 4.0)], '#7a5a66', (t[0], t[1] - 0, t[2]), 9, 'wood', cap=False)
    for i, (a, y, z) in enumerate([(1.9, 3.6, 1.0), (2.05, 4.5, 0.75), (1.8, 5.4, 0.55), (4.4, 4.2, 0.9), (4.6, 5.2, 0.6)]):
        p, n = hit(s, a, y); bracket(b, tuple(p + n * 0.1), a, z)
    return b.finish(ao=0.6, reach=4, rays=20)


def giant(lod):
    b = Wood(lod); s = trunk(31, 4.4, 46, 7, 12); dress(b, s, 31, 4.4, 4200, 0.75, far=0.14)
    if not b.near: return b.finish(ao=0.6, reach=4, rays=18)
    for i in range(9): a, y = 0.4 + i * 2.1, 2.4 + (i % 5) * 1.5; p, n = hit(s, a, y); bracket(b, tuple(p + n * 0.1), a, 0.6 + 0.16 * (i % 4), ['#7ff0e0', '#c9a0ff'][i % 2])
    # ivy ropes hanging from above
    for i in range(6): a = i * 1.05 + 0.3; p, _ = hit(s, a, 20); d = np.array(pol(a, 1, 0)); b.tube([tuple(p + d * 0.3 + np.array((0.15 * math.sin(j * 1.3 + i), 6 - j * 1.9, 0))) for j in range(9)], 0.09, MOSS, 4, 'smooth')
    return b.finish(ao=0.6, reach=4, rays=18)


def stump(lod):
    """an old stump, hollowed out, with the cap of a mushroom for a roof: the inn of the village"""
    b = Wood(lod); L = [limb([pol(a, 2, 2.6), pol(a, 4.0, 1.5), pol(a + 0.15, 6.4, 0.4), pol(a + 0.3, 8.0, -0.9)], [1.2, 1.1, 0.7, 0.25], 8) for a in (0.95, 1.9, 2.8, 3.7, 4.5, 5.35)]
    s = limb([(0, -2, 0), (0, 2, 0), (0.2, 5.4, 0)], [4.1, 3.4, 3.1], 6).u(blend(L, 0.4), 1.1); dress(b, s, 7, 3.4, 2600, 0.6, cut=6.4); p = hit(s, 0, 1.6)[0]
    with b.at((0, 0.1, p[2] + 0.25)): door(b, 1.25, '#c8508a')
    for a, y, w in ((0.75, 3.0, 0.6), (-0.75, 3.0, 0.6), (1.9, 3.3, 0.55), (3.1, 3.3, 0.55), (4.4, 3.3, 0.55), (0.0, 4.9, 0.5)):
        p, n = hit(s, a, y)
        with b.at(tuple(p + n * 0.15), ry=math.atan2(n[0], n[2])): window(b, 0, 0, 0, w, box=True)
    cap = sc.ball((0.2, 5.6, 0), (6.2, 4.6, 6.2)) - sc.box((0, -0.5, 0), (9, 6.2, 9), 0.05); cap = cap.disp(lambda P: 0.16 * np.sin(np.arctan2(P[:, 0] - 0.2, P[:, 2]) * 13) * np.clip(np.hypot(P[:, 0], P[:, 2]) / 6, 0, 1) + 0.10 * (fbm(P, 0.6, 2, 3) - 0.5), 0.3)
    b.sdf(cap, 2200, 0.2, lambda P, N: np.where(N[:, 1:2] < -0.4, rgb('#f0dcf0'), rgb('#6a4ac0') * (1 - np.clip((P[:, 1:2] - 6.5) / 4, 0, 1)) + rgb('#b58af0') * np.clip((P[:, 1:2] - 6.5) / 4, 0, 1)), 'smooth', gloss=0.35, glow=lambda P, N: np.where(N[:, 1] < -0.4, 0.18, 0.05))
    for i in range(10): a = i * 2.4; r = 1.6 + (i * 0.37) % 3.4; y = 5.6 + 4.6 * math.sqrt(max(0, 1 - (r / 6.2) ** 2)); b.lathe([(0.5 + 0.12 * (i % 3), -0.12), (0.4 + 0.1 * (i % 3), 0.08), (0, 0.16)], '#ffe0b0', (0.2 + math.sin(a) * r, y - 0.03, math.cos(a) * r), 9, 'smooth', cap=False, glow=0.35)
    for i in range(8 if b.near else 0): a = i / 8 * TAU + 0.2; lantern(b, 0.2 + math.sin(a) * 5.5, 4.5, math.cos(a) * 5.5, 1.0, 0.4)
    return b.finish(ao=0.62, reach=4, rays=20)


def arch(lod):
    """a root of the great tree, thick as a house, that leaps over the road (along x: 36 m between its feet, 11.5 m clear in the middle)"""
    b = Wood(lod); f = ridges(0.28, 3, 0.9, 11); A = limb([(-34, -3.5, -9), (-24.5, 1.5, -4), (-18.5, 8.5, -1), (-8, 14.2, 1), (4, 14.8, 1.2), (14, 10.8, 0), (19.2, 3.6, 0), (22.5, -3.5, 2)], [3.6, 3.2, 2.7, 2.3, 2.1, 2.2, 2.4, 2.9], 26)
    B = limb([(-20, 7.4, -1.5), (-12, 10.4, -3.4), (-1, 15.6, -2.4), (9, 14.8, -0.6)], [1.2, 1.1, 0.9, 0.5], 12); C = limb([(12, 12.2, 0), (18.5, 9.8, 3), (23, 3.6, 5.6), (25, -3, 7)], [1.0, 1.1, 1.2, 1.3], 10)
    s = blend([A, B, C], 0.8).disp(lambda P: 0.22 * np.sin(P[:, 0] * 0.55 + np.arctan2(P[:, 1] - 8, P[:, 2]) * 4) + 0.35 * (fbm(P, 0.35, 2, 4) - 0.5), 0.5)
    b.sdf(s, 5200, 0.34, barkcol(0.85, 5, 11, lichen=0.4), keep=lambda c: c[:, 1] > -2.4)
    def under(x, z): # the underside of the arch there
        y = 0.0
        while y < 20 and float(s(np.array([[x, y, z]], np.float32))[0]) > 0.02: y += 0.1
        return y
    for i, x in enumerate((-13, -8.5, -4, 0.5, 5, 9.5) if b.near else (-8.5, 0.5, 9.5)): y = under(x, 0.6); lantern(b, x, y - 1.9 - 0.5 * (i % 2), 0.6, 1.9, 0.5 + 0.2 * (i % 2))
    if b.near:
        for i in range(11): x = -15.5 + i * 2.7; y = under(x, -0.6); l = 1.4 + (i * 0.73) % 2.2; b.tube([(x, y + 0.2, -0.6), (x + 0.1, y - l * 0.5, -0.5), (x, y - l, -0.6)], [0.07, 0.05, 0.02], MOSS2, 4)
        for i in range(9): x = -17 + i * 3.9; p = 20.0; q = np.array([[x, p, 0.6]], np.float32)
        for x, y, z, r in ((-20.8, 4.5, 2.2, 0.75), (20.6, 5.0, 2.0, 0.7)): window(b, x, y, z, r)
    return b.finish(ao=0.6, reach=5, rays=18)


def root(lod):
    """a root that crawls along the ground, 14 m, in and out of the moss"""
    b = Wood(lod); s = blend([limb([(-7.5, -1.2, 0.8), (-5, 0.5, 0.2), (-2, 0.9, -0.5), (1, 0.15, 0.2), (4, 0.75, 0.6), (7.5, -1.2, -0.2)], [0.8, 0.85, 0.75, 0.62, 0.55, 0.3], 14), limb([(-2.4, 0.7, -0.4), (-0.5, 0.9, -1.8), (1.6, -0.9, -3.4)], [0.55, 0.42, 0.25], 7), limb([(3, 0.6, 0.5), (4.6, 0.5, 1.8), (6, -0.8, 3.0)], [0.4, 0.32, 0.2], 6)], 0.35)
    b.sdf(s.disp(lambda P: 0.10 * np.sin(P[:, 0] * 1.4 + np.arctan2(P[:, 1], P[:, 2]) * 3), 0.2), 900, 0.12, barkcol(0.9, 2.2, 4, k=3, lichen=0.3), keep=lambda c: c[:, 1] > -0.5); return b.finish(ao=0.6, reach=2, rays=20)


def crystal(lod, seed=3):
    """a spray of six-sided crystals growing out of a mossy stone"""
    b = Wood(lod); g = np.random.default_rng(seed); b.sdf(sc.ball((0, 0.1, 0), (1.5, 0.7, 1.3)).disp(lambda P: 0.35 * (fbm(P, 1.1, 2, seed) - 0.4), 0.3), 260, 0.16, barkcol(0.7, 1.2, 5, '#8a86b0', '#5a5880', 0.2, k=4), 'rock', keep=lambda c: c[:, 1] > -0.4)
    for i in range(9 if b.near else 5):
        a = i * 2.4 + 0.3; l = 0.0 if i == 0 else float(g.uniform(0.3, 0.75)); h = 3.0 if i == 0 else float(g.uniform(1.0, 2.2)); r = 0.16 + h * 0.10
        with b.at((math.sin(a) * l * 1.2, 0.3, math.cos(a) * l * 1.2), ry=a, rx=l * 0.75): b.lathe([(r * 0.8, -0.4), (r, h * 0.62), (0, h)], lambda P, N, h=h: rgb('#8fa8ff') * (1 - np.clip(P[:, 1:2] / h, 0, 1)) + rgb('#c8fff6') * np.clip(P[:, 1:2] / h, 0, 1), seg=6, smooth=False, cap=False, gloss=0.85, glow=0.32)
    return b.finish(ao=0.5, reach=1.5, rays=16)


if __name__ == '__main__':
    M = {}
    for n, f in (('home', lambda l: house(l, 5, True)), ('cot', lambda l: house(l, 12, False)), ('giant', giant), ('stump', stump), ('arch', arch), ('root', root), ('crystal', crystal)): M[n], M[n + '_far'] = f(0), f(1)
    pack('giants', M)
