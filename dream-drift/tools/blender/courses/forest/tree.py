"""tree.py — the thousand-year tree: a leaning, twisted trunk on roots like hills, a lit hollow at its heart, windows, a stair that winds
up to a gallery, garlands with lanterns. Its crown is leaves (js/courses/forest/crown.js): LIMBS is the same list there."""
from wood import *

LIMBS = [(0.35, 43, 60, 27), (1.25, 40, 68, 31), (2.15, 46, 58, 25), (3.05, 38, 66, 30), (3.95, 45, 61, 27), (4.85, 41, 69, 32), (5.65, 44, 57, 24)]  # angle, reach, height of the tip, height of the fork


furrow = ridges(0.8, 12, 0.035, 2)


def pol(a, r, y): return (math.sin(a) * r, y, math.cos(a) * r)


def shape(roots_too=True):
    trunk = limb([(0, -5, 0), (0.6, 6, 0.3), (-0.8, 18, 0.8), (0.4, 30, -0.4), (0.2, 40, 0)], [13.5, 10.8, 8.6, 9.0, 6.5], 16)
    roots = []
    for i, (a, L, k) in enumerate([(0.45, 40, 1.0), (1.15, 52, 1.15), (1.9, 38, 0.9), (2.7, 46, 1.0), (3.4, 40, 0.9), (4.15, 50, 1.1), (4.85, 42, 1.0), (5.75, 45, 1.05)]):
        s = 0.35 if i % 2 else -0.35; roots.append(limb([pol(a, 5, 13), pol(a, 12.5, 6.2 * k), pol(a + s * 0.25, 21, 2.6 * k), pol(a + s * 0.5, 30, 1.8 + 1.2 * (i % 3)), pol(a + s * 0.3, L, -2.5)], [4.2, 3.6 * k, 2.6 * k, 1.9 * k, 0.8], 12))
    arms = []
    for i, (a, R, top, fork) in enumerate(LIMBS):
        arms.append(limb([pol(a, 2, fork - 4), pol(a + 0.1, 12, fork + 6), pol(a - 0.05, 25, (fork + top) / 2 + 4), pol(a, R, top)], [4.6, 3.6, 2.3, 0.9], 12)); b = a + (0.55 if i % 2 else -0.5)
        arms.append(limb([pol(a, 17, fork + 10), pol(b, 27, top - 2), pol(b, 34, top + 9)], [2.2, 1.4, 0.6], 8))
    body = trunk.u(blend(arms, 1.2), 2.6)
    if not roots_too: return body                                              # what the stair and the galleries hold on to
    body = body.u(blend(roots, 1.5), 4.5)
    hollow = sc.ball((0, 6.6, 12.5), (3.6, 5.2, 7.5))                          # the heart: an opening like a drop, light inside
    return body.cut(hollow, 0.9).disp(lambda P: furrow(P) * np.clip(1.15 - np.hypot(P[:, 0], P[:, 2]) / 44, 0.15, 1) * np.clip(np.linalg.norm((P - v3(0, 6.6, 12.5)) / v3(3.9, 5.5, 7.8), axis=1) - 1, 0, 1), 1.0)


def colour(P, N):
    c = barkcol(0.6, 9, 3, lichen=0.5, furrow=furrow)(P, N); q = np.linalg.norm((P - v3(0, 6.6, 11.5)) / v3(3.7, 5.4, 7.6), axis=1); k = np.clip((1.06 - q) * 9, 0, 1)[:, None]
    return c * (1 - k) + rgb('#ffae4a') * k


def heart(P, N): return np.clip((1.05 - np.linalg.norm((P - v3(0, 6.6, 11.5)) / v3(3.7, 5.4, 7.6), axis=1)) * 6, 0, 0.62)


def build(lod):
    b = Wood(lod); s = shape(); b.sdf(s, 15000, 0.55, colour, glow=heart, far=0.2, keep=lambda c: c[:, 1] > -3.2); t0 = shape(False)
    # windows of the people who live up here
    for i, (a, y, r) in enumerate([(0.55, 15.5, 0.95), (-0.5, 18.5, 0.8), (0.2, 22.5, 1.0), (1.3, 13.5, 0.85), (2.0, 20.0, 0.9), (2.9, 15.0, 0.85), (3.8, 21.0, 0.95), (4.7, 14.5, 0.9), (5.3, 23.0, 0.85), (0.9, 26.5, 0.8), (-0.9, 12.0, 0.9)]):
        p, n = hit(t0, a, y)
        with b.at(tuple(p + n * 0.45), ry=math.atan2(n[0], n[2])): window(b, 0, 0, 0, r, box=i % 2 == 0)
    # the stair: planks out of the bark, one and a quarter turns up to the gallery
    steps = 74 if b.near else 26; a0, a1, y0, y1 = 0.55, 0.55 + 1.3 * TAU, 4.0, 24.5; rim = []
    for i in range(steps):
        t = i / (steps - 1); a = a0 + (a1 - a0) * t; y = y0 + (y1 - y0) * t; p, n = hit(t0, a, y); d = v3(math.sin(a), 0, math.cos(a)).astype(float); q = p + d * 0.75; rim.append(p + d * 1.75)
        with b.at((q[0], y, q[2]), ry=a, rz=0.0): b.box(0, -0.12, 0, 1.0 if b.near else 2.3, 0.16, 2.3, mixc(PLANK, '#7a5a66', (i * 5 % 4) / 6), 'wood', bevel=0.04)
        if b.near and i % 4 == 0:
            x = p + d * 1.8; b.cyl(x[0], y, x[2], 0.07, 1.15, '#7a5a66', seg=6, surf='wood')
            if i % 12 == 4: lantern(b, x[0], y + 1.05, x[2], 1.15, 0)
    b.tube([(r[0], y0 + (y1 - y0) * i / (steps - 1) + 1.05, r[2]) for i, r in enumerate(rim)], 0.045, '#e6c890', 5)
    # galleries round the trunk
    for y, a0, a1 in ((24.6, 0.3, 5.0), (12.4, 3.7, 5.9)):
        n = 26 if b.near else 9; pts = [hit(t0, a0 + (a1 - a0) * i / n, y) for i in range(n + 1)]
        for i in range(n):
            p, q = pts[i][0], pts[i + 1][0]; d = v3(math.sin(a0 + (a1 - a0) * (i + 0.5) / n), 0, math.cos(a0 + (a1 - a0) * (i + 0.5) / n)).astype(float); u, w = p - d * 0.6, q - d * 0.6; e, f = p + d * 2.6, q + d * 2.6
            for z0, up in ((y, True), (y - 0.22, False)):
                A, B, C_, D = [np.array((v[0], z0, v[2])) for v in (u, e, f, w)]; b.quad(*((A, B, C_, D) if up else (D, C_, B, A)), PLANK, 'wood', n=(0, 1 if up else -1, 0))
            b.quad((e[0], y - 0.3, e[2]), (f[0], y - 0.3, f[2]), (f[0], y, f[2]), (e[0], y, e[2]), mixc(PLANK, '#5a4660', 0.4), 'wood')
            if b.near: b.cyl(e[0], y, e[2], 0.09, 1.2, '#7a5a66', seg=6, surf='wood')
            if b.near and i % 5 == 2: lantern(b, e[0], y + 1.1, e[2], 1.4, 0); b.tube([tuple(p + d * 0.2 - v3(0, 0, 0) + np.array((0, y - p[1] - 2.8, 0))), (e[0], y - 0.3, e[2])], 0.16, '#7a5a66', 6, 'wood')
        b.tube([tuple(np.array((p[0], y + 1.15, p[2])) + 2.6 * v3(math.sin(a0 + (a1 - a0) * i / n), 0, math.cos(a0 + (a1 - a0) * i / n)).astype(float)) for i, (p, n_) in enumerate(pts)], 0.06, '#e6c890', 5)
    # garlands: rope from bump to bump with big lanterns
    for y, m, z in ((14.6, 8, 0.35), (31.0, 8, 0.2)):
        P = [hit(t0, z + TAU * i / (m * 6), y - 1.5 * math.sin(math.pi * ((i % 6) / 6))) for i in range(m * 6 + 1)]; rope = [tuple(p + n * 0.95) for p, n in P]
        b.tube(rope, 0.24, '#f0d8a0', 7 if b.near else 4, 'cloth')
        for i in range(3, len(rope) - 1, 6): lantern(b, rope[i][0] * 1.03, rope[i][1] - 2.2, rope[i][2] * 1.03, 2.6, 0.25)
    # steps up to the heart
    for i in range(6): b.box(0, 3.0 - i * 0.36 - 0.55, 13.4 + i * 1.0, 6.5 + i * 0.8, 0.6, 1.5, '#8a86a8', 'rock', bevel=0.12)
    if b.near:
        for x in (-1, 1):
            for i in range(3): b.lathe([(0.34, 0), (0.42, 0.2), (0.26, 0.4), (0.22, 1.5), (0.42, 1.62), (0.42, 1.78), (0.1, 1.86)], '#9a94b8', (x * (3.6 + i * 0.7), 2.6 - i * 0.75, 14.6 + i * 2.2), 9, 'rock'); lantern(b, x * (3.6 + i * 0.7), 4.45 - i * 0.75, 14.6 + i * 2.2, 1.6, 0)
    return b.finish(ao=0.62, reach=7, rays=22, ground=False)


if __name__ == '__main__': pack('tree', {'tree': build(0), 'tree_far': build(1)})
