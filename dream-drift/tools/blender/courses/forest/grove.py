"""grove.py — the mushrooms of the grove (their gills and rims shine; js/courses/forest/wake.js makes them answer the karts), and the
beetle who has slept beside the road for years, with a lantern on its horn."""
from wood import *

INK = '#2a2140'


def cap(b, c, R, H, top, rim, gill, tris, folds=9, amp=0.12, glow=0.5, tip=0.0, lean=(0, 0), flat=0.0, own=0.10, streak=26):
    """a cap whose rim hangs at height c[1]: a skin with a hollow under it, gills in the hollow"""
    x, y, z = c; T = 0.07 * R; out = [(0, H), (R * 0.28, H * (0.97 - 0.10 * tip)), (R * 0.58, H * (0.80 - 0.18 * tip)), (R * 0.84, H * (0.46 - 0.10 * tip)), (R * 0.98, H * 0.10), (R, -0.06 * R), (R * 0.93, -0.10 * R), (R * 0.80, H * 0.16 - T), (R * 0.5, H * (0.44 - flat) - T), (R * 0.16, H * 0.52 - T), (0, H * 0.52 - T)]
    s = turned([(max(r, 0.0), q) for r, q in out], folds, amp * R * 0.2, 0.03 * R); rot = (lean[0], 0, lean[1]); g = s.at((x, y, z), rot)
    M = sc.euler(*rot)

    def loc(P): return (P - v3(x, y, z)) @ M

    def col(P, N):
        q = loc(P); r = np.hypot(q[:, 0], q[:, 2])[:, None] / R; n = N @ M; a = np.arctan2(q[:, 0], q[:, 2])[:, None]; under = n[:, 1:2] < -0.15
        s_ = 0.5 + 0.5 * np.sin(a * streak + 2.0 * np.sin(r * 5)); t = np.clip(r * 1.05 - 0.12 + 0.16 * (s_ - 0.5) * r, 0, 1) ** 1.6; c_ = rgb(top) * (1 - t) + rgb(rim) * t; c_ = c_ * (0.9 + 0.2 * fbm(q, 2.2 / R, 2, 5)[:, None])
        return np.where(under, rgb(gill) * (0.5 + 0.5 * r) * (0.93 + 0.07 * np.sin(a * 20)), c_)

    def gl(P, N):
        q = loc(P); r = np.hypot(q[:, 0], q[:, 2]) / R; n = N @ M; return np.where(n[:, 1] < -0.15, glow * (0.45 + 0.55 * r), own + 0.32 * np.clip((r - 0.88) * 9, 0, 1))
    b.sdf(g, tris, R / 13, col, 'smooth', gloss=0.42, glow=gl, far=0.15)


def stem(b, pts, radii, col='#d6c4e4', foot='#6f6296', tris=700, ring=None, glow=0.03, lit='#8ffff0'):
    """fibres along it, moss at the foot, and near the top the light of the gills"""
    s = limb(pts, radii, 12); y0, y1 = pts[0][1], pts[-1][1]
    if ring: s = s.u(turned([(0, 0.26), (ring[1] * 0.55, 0.2), (ring[1], -0.1), (ring[1] * 0.96, -0.2), (ring[1] * 0.5, 0.02), (0, 0.05)], 7, 0.05, 0.02, c=ring[0]), 0.1)

    def skin(P, N):
        t = (P[:, 1:2] - y0) / (y1 - y0); k = sstep(0, 0.6, t); c = rgb(foot) * (1 - k) + rgb(col) * k; c = c * (0.86 + 0.16 * np.sin(np.arctan2(P[:, 0:1], P[:, 2:3]) * 11 + P[:, 1:2]) + 0.24 * (fbm(P * np.array([1.6, 0.35, 1.6], np.float32), 1.2, 2, 6)[:, None] - 0.5))
        m = 1 - sstep(0.05, 0.24, t + 0.10 * (fbm(P, 0.9, 2, 2)[:, None] - 0.5)); c = c * (1 - m) + rgb('#5aa062') * m; h = sstep(0.55, 1.0, t) * 0.6; return c * (1 - h) + rgb(lit) * h
    b.sdf(s.disp(lambda P: 0.035 * np.sin(np.arctan2(P[:, 0], P[:, 2]) * 11 + P[:, 1]), 0.1), tris, 0.13, skin, 'cloth', glow=lambda P, N: glow + 0.16 * sstep(0.6, 1.0, (P[:, 1] - y0) / (y1 - y0)), far=0.22)


def tuft(b, r, n=7, seed=1):
    """moss cushion round the foot"""
    b.sdf(sc.ball((0, -0.15, 0), (r, 0.42, r)).disp(lambda P: 0.22 * (fbm(P, 1.4, 2, seed) - 0.4), 0.2), 200, 0.2, lambda P, N: rgb(MOSS) * 0.9 + 0.12 * (fbm(P, 2, 2, 3)[:, None] - 0.5), 'smooth', keep=lambda c: c[:, 1] > -0.3)


def umbrella(lod):
    b = Wood(lod); stem(b, [(0, -0.5, 0), (0.25, 1.5, 0.1), (0.5, 4.2, 0.1), (0.1, 6.6, 0), (0, 8.2, 0)], [1.05, 0.78, 0.55, 0.50, 0.62], tris=900, ring=((0.36, 5.4, 0.05), 1.25)); cap(b, (0, 7.2, 0), 4.9, 2.5, '#37c8c0', '#5a48c4', '#8ffff0', 3000, 10, 0.16, 0.55, own=0.08); tuft(b, 1.9)
    return b.finish(ao=0.5, reach=3, rays=20)


def bell(lod):
    b = Wood(lod); stem(b, [(0, -0.4, 0), (-0.3, 1.8, 0), (-0.25, 4.0, 0.1), (0, 6.2, 0)], [0.62, 0.46, 0.36, 0.34], '#e8cfae', tris=600, lit='#ffd98a'); cap(b, (0, 4.5, 0), 2.45, 3.9, '#ffa63c', '#ff5f7e', '#ffd98a', 2400, 7, 0.30, 0.5, tip=1.0, own=0.16, streak=14); tuft(b, 1.2); return b.finish(ao=0.45, reach=2.5, rays=20)


def trio(lod):
    b = Wood(lod)
    for (x, z, h, R, l), t in zip(((0, 0, 6.4, 2.9, 0.06), (1.9, 0.9, 4.2, 2.0, -0.16), (-1.5, 1.3, 3.0, 1.6, 0.16)), ('#a06cf0', '#8a58e0', '#b884ff')):
        stem(b, [(x * 0.35, -0.4, z * 0.4), (x * 0.75, h * 0.35, z * 0.8), (x, h * 0.95, z)], [0.5, 0.34, 0.34], tris=420, lit='#ffc4f0'); cap(b, (x, h * 0.86, z), R, R * 0.62, t, '#ff8fc8', '#ffc4f0', 1300, 8, 0.2, 0.5, lean=(0.05, -l), own=0.10)
    tuft(b, 1.7); return b.finish(ao=0.5, reach=2.5, rays=20)


def tiers(lod):
    """a tower of caps, one above the other"""
    b = Wood(lod); stem(b, [(0, -0.4, 0), (0.2, 2.5, 0), (-0.15, 5.5, 0), (0.05, 8.6, 0)], [0.7, 0.5, 0.42, 0.3], '#b8dcd0', tris=600, lit='#c8ffd0')
    for i, (y, R, dx, l) in enumerate(((2.3, 2.7, 0.2, 0.1), (4.3, 2.25, -0.1, -0.12), (6.1, 1.75, 0.05, 0.1), (7.6, 1.2, 0.0, 0.0))): cap(b, (dx, y, 0), R, R * 0.42, '#6ff0a8', '#2f9fae', '#c8ffd0', 900, 7, 0.24, 0.42, lean=(l * 0.6, l), own=0.09)
    tuft(b, 1.4); return b.finish(ao=0.5, reach=2.5, rays=20)


def small(lod, cols, seed):
    """knee-high ones for the edge of the road"""
    b = Wood(lod); g = np.random.default_rng(seed)
    for i in range(6 if b.near else 4):
        a = i * 2.4; l = 0.0 if i == 0 else float(g.uniform(0.35, 0.8)); h = 1.25 if i == 0 else float(g.uniform(0.45, 0.95)); R = h * float(g.uniform(0.42, 0.55)); x, z = math.sin(a) * l, math.cos(a) * l; c = cols[i % len(cols)]
        b.lathe([(0.10 * h + 0.03, -0.1), (0.065 * h + 0.02, h * 0.5), (0.075 * h, h)], '#f0e4f4', (x, 0, z), 7, 'smooth', cap=False, glow=0.1); n = 13 if b.near else 7
        with b.at((x, h * 0.9, z), rx=float(g.uniform(-0.2, 0.2)), rz=float(g.uniform(-0.2, 0.2))): b.lathe([(R * 0.12, 0.06 * h), (R * 0.9, -0.05 * h)], c[2], seg=n, cap=False, glow=0.55); b.lathe([(R * 0.9, -0.05 * h), (R, 0.02 * h), (R * 0.82, R * 0.42), (R * 0.4, R * 0.72), (0, R * 0.8)], lambda P, N, c=c, R=R: rgb(c[1]) * (1 - np.clip(P[:, 1:2] / R, 0, 1)) + rgb(c[0]) * np.clip(P[:, 1:2] / R, 0, 1), seg=n, cap=False, gloss=0.4, glow=0.16)
    return b.finish(ao=0.5, reach=0.8, rays=16)


def beetle(lod):
    """7 m of rhinoceros beetle, asleep: violet bronze, a night sky of lights on the wing cases"""
    b = Wood(lod); shell = sc.ball((0, 1.85, -1.2), (2.05, 1.75, 2.75)); seam = sc.box((0, 3.4, -1.6), (0.045, 1.6, 2.8), 0.02)
    shell = shell.cut(seam, 0.08).disp(lambda P: 0.05 * np.sin(np.abs(P[:, 0]) * 7.5) * np.clip(P[:, 1] - 1.4, 0, 1), 0.1); shell = shell & sc.box((0, 3.05, -1.2), (3, 2.1, 4), 0.1)

    def spots(P): # little lamps in rows, larger at the back
        q = P.copy(); q[:, 0] = np.abs(q[:, 0]); s = np.zeros(len(P))
        for i, (x, z, r) in enumerate(((0.55, 0.6, 0.15), (0.75, -0.3, 0.2), (0.6, -1.25, 0.24), (0.8, -2.2, 0.2), (0.5, -3.0, 0.15), (1.4, 0.2, 0.13), (1.5, -0.8, 0.18), (1.45, -1.8, 0.16), (1.85, -1.2, 0.12))):
            y = 1.85 + 1.75 * math.sqrt(max(0, 1 - (x / 2.05) ** 2 - ((z + 1.2) / 2.75) ** 2)); s = np.maximum(s, np.clip((r - np.linalg.norm(q - v3(x, y, z), axis=1)) * 14 + 0.5, 0, 1))
        return s
    def body(P, N): t = np.clip((P[:, 1:2] - 1.2) / 2.4, 0, 1); c = rgb('#5c3ca8') * (1 - t) + rgb('#a070ec') * t; k = spots(P)[:, None]; return c * (1 - k) + rgb('#ffd27a') * k
    b.sdf(shell, 4200, 0.13, body, 'smooth', gloss=0.8, metal=0.25, glow=lambda P, N: spots(P) * 0.7)
    belly = sc.ball((0, 1.15, -1.0), (1.8, 0.85, 2.5)); b.sdf(belly, 500, 0.2, '#6a4a86', 'smooth', gloss=0.4)
    chest = sc.ball((0, 1.75, 1.75), (1.75, 1.35, 1.15)).u(sc.cap((0, 2.8, 1.9), (0, 3.75, 2.5), 0.42, 0.16), 0.5); b.sdf(chest, 1100, 0.13, '#7a55cc', 'smooth', gloss=0.8, metal=0.25)
    head = sc.ball((0, 1.25, 2.95), (0.95, 0.75, 0.75)).u(limb([(0, 1.6, 3.2), (0, 2.1, 4.1), (0, 3.2, 4.9), (0, 4.4, 5.0)], [0.42, 0.34, 0.28, 0.24], 10), 0.35).u(blend([limb([(0, 4.2, 5.0), (q * 0.45, 4.85, 4.95), (q * 1.05, 5.15, 4.75)], [0.22, 0.2, 0.09], 6) for q in (-1, 1)], 0.1), 0.15); b.sdf(head, 1500, 0.10, '#6a48bc', 'smooth', gloss=0.8, metal=0.25)
    for q in (-1, 1):
        b.ball((q * 0.74, 1.42, 3.28), (0.26, 0.24, 0.26), '#3a2466', 10, gloss=0.6); b.tube([(q * 0.60, 1.36, 3.56), (q * 0.78, 1.28, 3.56), (q * 0.96, 1.36, 3.42)], 0.035, '#ffe9f4', 5)   # closed eyes: a small smile of lashes
        for i in range(4): t = -0.16 + i * 0.11; b.lathe([(0.02, 0), (0.05, 0.2), (0.0, 0.34)], '#ffc27a', (q * (0.24 + i * 0.05), 0.8 - i * 0.02, 3.5 - i * 0.05), 5, 'smooth', cap=False) if i < 2 else None
        for z, a, l in ((2.2, 0.5, 1.9), (0.4, -0.1, 2.3), (-1.6, -0.7, 2.2)): x = q * 1.5; d = (math.cos(a) * q, math.sin(a)); b.tube([(x, 1.2, z), (x + d[0] * l * 0.5, 1.5, z + d[1] * l * 0.5), (x + d[0] * l * 0.95, 0.35, z + d[1] * l * 0.9), (x + d[0] * l * 1.3, 0.1, z + d[1] * l * 1.5)], [0.26, 0.22, 0.16, 0.08], '#3a2466', 7, gloss=0.6)
    lantern(b, 0.95, 3.35, 4.75, 1.8, 0.35)
    # a blanket of moss and a few guests that have grown on it
    m = sc.ball((0, 1.85, -1.75), (2.16, 1.86, 2.0)) & sc.box((0, 4.2, -2.9), (3, 2.2, 1.25), 0.3); b.sdf(m.disp(lambda P: 0.16 * (fbm(P, 1.6, 2, 3) - 0.35), 0.2), 800, 0.14, lambda P, N: rgb(MOSS) * 0.85 + rgb(MOSS2) * 0.25 * fbm(P, 2, 2, 8)[:, None], 'smooth')
    if b.near:
        for x, z, h in ((-0.7, -2.6, 0.6), (-0.35, -3.0, 0.42), (0.8, -2.9, 0.5)): y = 1.85 + 1.86 * math.sqrt(max(0, 1 - (x / 2.16) ** 2 - ((z + 1.75) / 2.0) ** 2)); b.cyl(x, y - 0.1, z, 0.05, h, '#f0e4f4', seg=6); b.lathe([(0.30, h - 0.05), (0.26, h + 0.14), (0.0, h + 0.26)], '#7ff0e0', (x, y - 0.1, z), 10, 'smooth', cap=False, glow=0.35)
    return b.finish(ao=0.5, reach=2.2, rays=20)


if __name__ == '__main__':
    M = {}; T, A = ('#7ff5ea', '#3f7fe0', '#c8fff6'), ('#ffc46a', '#ff7a5a', '#ffe6a8'); Q, W = ('#d8a4ff', '#8a4ae0', '#ffd0ff'), ('#9affc0', '#2f9f8e', '#d8ffe0')
    for n, f in (('umbrella', umbrella), ('bell', bell), ('trio', trio), ('tiers', tiers), ('smallA', lambda l: small(l, (T, W), 3)), ('smallB', lambda l: small(l, (A, Q), 8)), ('beetle', beetle)): M[n], M[n + '_far'] = f(0), f(1)
    pack('grove', M)
