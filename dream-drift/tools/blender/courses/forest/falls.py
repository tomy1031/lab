"""falls.py — the cliff the water of the pond comes over: two ledges, a hollow behind the water that shines (moss light), and a lotus lamp"""
from wood import *


def cliff(lod):
    b = Wood(lod); B = lambda c, h, r=1.6: sc.box(c, h, r)
    s = blend([B((0, 11, -15), (25, 15.5, 5)), B((-17.5, 9, -6), (6.5, 13, 7), 2.4), B((18, 8, -5), (6.5, 14, 7.5), 2.4), B((-13.5, 2, 0), (4.5, 6.5, 4), 1.8), B((14.5, 1, 2), (5, 5.5, 4), 1.8), B((-22, 4, 1), (4.5, 7.5, 4.5), 2), B((23.5, 3, 1), (4, 6, 5), 2)], 1.8)
    s = s.u(B((0, 23.4, -9.5), (17, 2.2, 10), 1.0), 1.0).u(B((1.5, 9.6, -1.6), (9.5, 1.3, 4.6), 0.8), 0.9).u(B((-6, 17.5, -11), (3.5, 1.4, 4), 0.8), 0.8)
    f = lambda P: 0.55 * np.abs(np.sin(P[:, 1] * 0.85 + 2.4 * fbm(P, 0.09, 2, 4))) + 1.9 * (fbm(P, 0.16, 3, 7) - 0.5) - 0.2
    s = s.disp(lambda P: f(P) * np.where(np.abs(P[:, 0]) < 11, 0.35, 1.0), 1.4)
    inside = lambda P: np.clip((11.5 - np.abs(P[:, 0])) / 2.5, 0, 1) * np.clip((-5.5 - P[:, 2]) / 3, 0, 1) * np.clip((21 - P[:, 1]) / 3, 0, 1)

    side = lambda P: np.clip(1 - (np.abs(P[:, 0]) - 10.5) / 6, 0, 1) * np.clip(1.2 - np.abs(P[:, 2]) / 9, 0, 1) * (1 - inside(P))      # the glow of the water on the rock beside it

    def col(P, N):
        n = np.clip(fbm(P, 0.2, 3, 2)[:, None] * 1.5 - 0.25, 0, 1); c = rgb('#767cae') * (1 - n) + rgb('#b4bcdc') * n; band = (0.5 + 0.5 * np.sin(P[:, 1:2] * 1.7 + 3 * fbm(P, 0.12, 2, 9)[:, None])); c = c * (0.82 + 0.25 * band)
        q = np.clip(N[:, 1:2] * 2.2 - 0.9 + 0.8 * (fbm(P, 0.3, 2, 5)[:, None] - 0.5), 0, 1); c = c * (1 - q) + (rgb(MOSS) * (1 - n) + rgb(MOSS2) * n) * q; k = inside(P)[:, None] * np.clip(N[:, 2:3] * 1.4, 0, 1); c = c * (1 - k) + rgb('#6ff0e4') * k; w = side(P)[:, None]; return c * (1 - w * 0.5) + rgb('#7ff4ea') * w * 0.5
    b.sdf(s, 5200, 0.62, col, 'rock', glow=lambda P, N: 0.26 * inside(P) * np.clip(N[:, 2] * 1.4, 0, 1) + 0.10 * side(P), keep=lambda c: (c[:, 1] > -2.5) & (c[:, 2] > -19)); return b.finish(ao=0.55, reach=6, rays=18)


def lotus(lod):
    """a lotus as wide as a kart, with a flame of light in its heart, on its own leaf"""
    b = Wood(lod); near = b.near; n = 26 if near else 9
    pad = [(math.sin(a) * 1.9 * (1 + 0.03 * math.sin(a * 7)), 0.03 + 0.05 * abs(math.sin(a * 5)), math.cos(a) * 1.9) for a in np.linspace(0.16, TAU - 0.16, n + 1)]
    for i in range(n): b.raw(np.array([(0, 0.02, 0), pad[i], pad[i + 1]], float), np.array([(0, 1, 0)] * 3, float), np.array([[0, 1, 2]]), np.array([rgb('#2f8a78'), rgb('#7fe0b0'), rgb('#7fe0b0')]).reshape(3, 3), 'smooth', 0.4, 0, 0.12)

    def petal(a, l, w, open_, y, c0, c1, g):
        m = 5 if near else 2; q = 2 if near else 1; P, C_ = [], []
        for j in range(m + 1):
            t = j / m; ang = open_ * (1 - 0.55 * t * t); r = 0.12 + l * (math.sin(ang) * t); h = y + l * math.cos(ang) * t; hw = w * math.sin(math.pi * min(0.97, t * 0.86 + 0.12)) ** 0.8
            for i in range(-q, q + 1): u = i / q; rr = r - abs(u) * hw * 0.35; P.append((math.sin(a) * rr + math.cos(a) * u * hw, h + abs(u) * hw * 0.25, math.cos(a) * rr - math.sin(a) * u * hw)); C_.append(rgb(c0) * (1 - t) + rgb(c1) * t)
        P = np.array(P, float); C_ = np.array(C_).reshape(-1, 3); w_ = 2 * q + 1; F = []
        for j in range(m):
            for i in range(2 * q): A = j * w_ + i; F += [(A, A + 1, A + w_), (A + 1, A + w_ + 1, A + w_)]
        F = np.array(F); N = np.zeros_like(P); fn = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]])
        for k in range(3): np.add.at(N, F[:, k], fn)
        N /= np.linalg.norm(N, axis=1)[:, None] + 1e-9; b.raw(P, N, F, C_, 'smooth', 0.35, 0, g); b.raw(P - N * 0.004, -N, F[:, ::-1], C_, 'smooth', 0.35, 0, g)
    for ring, (k, l, w, o, c0, c1, g) in enumerate(((9, 1.45, 0.42, 1.28, '#fff0f6', '#ff86c0', 0.16), (8, 1.35, 0.42, 0.88, '#fff4f0', '#ff9acc', 0.20), (6, 1.10, 0.36, 0.48, '#fff6e0', '#ffc0dc', 0.26))[:3 if near else 2]):
        k, w = (k, w) if near else (6, w * 1.4)
        for i in range(k): petal((i + 0.5 * (ring % 2)) / k * TAU, l, w, o, 0.12 + ring * 0.05, c0, c1, g)
    b.lathe([(0.0, 0.1), (0.2, 0.14), (0.27, 0.45), (0.16, 0.8), (0, 1.0)], '#ffd070', seg=10 if near else 6, cap=False, glow=0.95); return b.finish(ao=0.3, reach=0.8, rays=14)


if __name__ == '__main__': pack('pond', {'cliff': cliff(0), 'cliff_far': cliff(1), 'lotus': lotus(0), 'lotus_far': lotus(1)})
