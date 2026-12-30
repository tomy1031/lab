# lib.py — a builder for houses and other built things: boxes, walls with openings, roofs, turned and swept parts, painted per
# vertex, with a surface of the scenery kit (js/track/kit/core.js SURF) and baked shade; written as GLB without textures.
# Axes as in the game: +x right, +y up, +z towards the viewer (the front). Metres. Every model stands on y = 0.
import json, struct
import numpy as np

SURF = dict(smooth=0, plaster=1, bark=2, wood=3, rock=4, tiles=5, brick=6, concrete=7, cloth=8, thatch=9, sheet=10, blocks=11)


def rgb(c):
    if isinstance(c, str):
        c = c.lstrip('#'); return np.array([int(c[i:i + 2], 16) for i in (0, 2, 4)], float) / 255
    return np.asarray(c, float)


def mixc(a, b, t): return rgb(a) * (1 - t) + rgb(b) * t


def hash01(*k):
    s = 0.0
    for i, v in enumerate(k): s += (v + 0.137) * (127.1, 311.7, 74.7, 269.5)[i % 4]
    s = np.sin(s) * 43758.5453
    return s - np.floor(s)


def mat(pos=(0, 0, 0), ry=0.0, rx=0.0, rz=0.0, s=1.0):
    cy, sy, cx, sx, cz, sz = np.cos(ry), np.sin(ry), np.cos(rx), np.sin(rx), np.cos(rz), np.sin(rz)
    R = np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]]) @ np.array([[1, 0, 0], [0, cx, -sx], [0, sx, cx]]) @ np.array([[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]])
    M = np.eye(4); M[:3, :3] = R * (np.array(s) if np.ndim(s) else s); M[:3, 3] = pos
    return M


class Builder:
    """lod 0: everything; lod 1: `if b.near:` parts are left out by the model functions and faces stay whole"""

    def __init__(self, lod=0, step=1.4):
        self.V, self.N, self.C, self.S, self.F, self.n = [], [], [], [], [], 0
        self.lod, self.near, self.step, self.M = lod, lod == 0, step if lod == 0 else 1e9, [np.eye(4)]

    # ---- where things go
    def at(self, pos=(0, 0, 0), ry=0.0, rx=0.0, rz=0.0, s=1.0):
        b = self

        class _T:
            def __enter__(self): b.M.append(b.M[-1] @ mat(pos, ry, rx, rz, s)); return b
            def __exit__(self, *a): b.M.pop()
        return _T()

    def raw(self, V, N, F, c, surf='plaster', gloss=0.0, metal=0.0, glow=0.0):
        V, N, F = np.asarray(V, float).reshape(-1, 3), np.asarray(N, float).reshape(-1, 3), np.asarray(F, int).reshape(-1, 3)
        M = self.M[-1]; P = V @ M[:3, :3].T + M[:3, 3]; Q = N @ np.linalg.inv(M[:3, :3]); Q /= np.maximum(np.linalg.norm(Q, axis=1, keepdims=True), 1e-9)
        if np.linalg.det(M[:3, :3]) < 0: F = F[:, ::-1]
        col = np.asarray(c(V, N) if callable(c) else rgb(c), float); col = np.broadcast_to(col, (len(V), 3))
        self.V.append(P); self.N.append(Q); self.C.append(col.copy()); self.F.append(F + self.n); self.n += len(P)
        self.S.append(np.tile([SURF[surf] / 255, gloss, metal, 1 - glow], (len(P), 1)))
        return self

    # ---- faces. a…d counter-clockwise seen from outside
    def quad(self, a, b, c, d, col, surf='plaster', step=None, n=None, **k):
        a, b, c, d = (np.asarray(p, float) for p in (a, b, c, d)); st = step or self.step
        nu = max(1, int(np.ceil(max(np.linalg.norm(b - a), np.linalg.norm(c - d)) / st))); nv = max(1, int(np.ceil(max(np.linalg.norm(d - a), np.linalg.norm(c - b)) / st)))
        u, v = np.meshgrid(np.linspace(0, 1, nu + 1), np.linspace(0, 1, nv + 1)); u, v = u.ravel()[:, None], v.ravel()[:, None]
        P = (a * (1 - u) + b * u) * (1 - v) + (d * (1 - u) + c * u) * v
        if n is None: n = np.cross(c - a, d - b); n = n / max(np.linalg.norm(n), 1e-9)
        i = np.arange(nv)[:, None] * (nu + 1) + np.arange(nu); i = i.ravel(); w = nu + 1
        F = np.concatenate([np.stack([i, i + 1, i + w + 1], 1), np.stack([i, i + w + 1, i + w], 1)])
        return self.raw(P, np.tile(n, (len(P), 1)), F, col, surf, **k)

    def poly(self, pts, col, surf='plaster', **k):
        """a flat convex polygon, counter-clockwise seen from outside"""
        P = np.asarray(pts, float); n = np.zeros(3)
        for i in range(1, len(P) - 1): n += np.cross(P[i] - P[0], P[i + 1] - P[0])
        n /= max(np.linalg.norm(n), 1e-9)
        return self.raw(P, np.tile(n, (len(P), 1)), [[0, i, i + 1] for i in range(1, len(P) - 1)], col, surf, **k)

    def box(self, x, y, z, w, h, d, col, surf='plaster', bevel=0.0, faces='xXyYzZ', **k):
        """x, z: middle; y: underside. faces: which sides (x = -x, X = +x …). Bevelled boxes get lit edges."""
        x0, x1, y0, y1, z0, z1 = x - w / 2, x + w / 2, y, y + h, z - d / 2, z + d / 2
        r = min(bevel if self.near else 0, w * .49, h * .49, d * .49)
        if r > 0:
            lo, hi = np.array([x0, y0, z0]), np.array([x1, y1, z1]); P, N, F = [], [], []; idx = {}
            for ax in range(3):
                u, v = (ax + 1) % 3, (ax + 2) % 3
                for s in (0, 1):
                    o = len(P); n = np.zeros(3); n[ax] = 1 if s else -1
                    for a, b in ((0, 0), (1, 0), (1, 1), (0, 1)):
                        p = np.zeros(3); p[ax] = hi[ax] if s else lo[ax]; p[u] = hi[u] - r if a else lo[u] + r; p[v] = hi[v] - r if b else lo[v] + r
                        key = [0, 0, 0]; key[ax] = s; key[u] = a; key[v] = b; idx[(ax, *key)] = len(P); P.append(p); N.append(n)
                    F += [[o, o + 1, o + 2], [o, o + 2, o + 3]] if s else [[o, o + 2, o + 1], [o, o + 3, o + 2]]
            P = np.array(P); mid = (lo + hi) / 2
            def tri(a, b, c, out):
                q = np.cross(P[b] - P[a], P[c] - P[a]); F.append([a, b, c] if np.dot(q, out) > 0 else [a, c, b])
            for a in range(3):
                b, c = (a + 1) % 3, (a + 2) % 3
                for sa in (0, 1):
                    for sb in (0, 1):
                        def K(ax, sc): key = [0, 0, 0]; key[a] = sa; key[b] = sb; key[c] = sc; return idx[(ax, *key)]
                        out = np.zeros(3); out[a] = sa * 2 - 1; out[b] = sb * 2 - 1
                        tri(K(a, 0), K(b, 0), K(b, 1), out); tri(K(a, 0), K(b, 1), K(a, 1), out)
            for sx in (0, 1):
                for sy in (0, 1):
                    for sz in (0, 1): tri(idx[(0, sx, sy, sz)], idx[(1, sx, sy, sz)], idx[(2, sx, sy, sz)], np.array([sx, sy, sz]) * 2 - 1)
            return self.raw(P, N, F, col, surf, **k)
        A = {'x': ((x0, y0, z0), (x0, y0, z1), (x0, y1, z1), (x0, y1, z0)), 'X': ((x1, y0, z1), (x1, y0, z0), (x1, y1, z0), (x1, y1, z1)), 'y': ((x0, y0, z0), (x1, y0, z0), (x1, y0, z1), (x0, y0, z1)),
             'Y': ((x0, y1, z1), (x1, y1, z1), (x1, y1, z0), (x0, y1, z0)), 'z': ((x1, y0, z0), (x0, y0, z0), (x0, y1, z0), (x1, y1, z0)), 'Z': ((x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1))}
        for f in faces: self.quad(*A[f], col, surf, **k)
        return self

    def wall(self, x0, x1, y0, y1, z, col, holes=(), depth=0.25, surf='plaster', reveal=None, seg=8, bands=False, **k):
        """a wall in the plane z looking to +z with openings [(x0, x1, y0, y1, rise)] (rise: height of the round arch on top, 0 = flat);
        their sides go `depth` back. The opening itself stays empty.
        bands: one of several walls on top of each other; an opening that goes on in the next one has no sill or lintel there"""
        xs = sorted({x0, x1, *[v for h in holes for v in h[:2]]}); ys = sorted({y0, y1, *[v for h in holes for v in (h[2], h[3])]})
        solid = lambda a, b, c, d: not any(h[0] - 1e-6 <= a and b <= h[1] + 1e-6 and h[2] - 1e-6 <= c and d <= h[3] + 1e-6 for h in holes)
        for c, d in zip(ys, ys[1:]):
            run = None
            for a, b in list(zip(xs, xs[1:])) + [(None, None)]:
                ok = a is not None and solid(a, b, c, d)
                if ok: run = [run[0], b] if run else [a, b]
                elif run: self.quad((run[0], c, z), (run[1], c, z), (run[1], d, z), (run[0], d, z), col, surf, **k); run = None
        rc = reveal if reveal is not None else (col if not callable(col) else '#dddddd')
        for h in holes:
            a, b, c, d = h[:4]; rise = h[4] if len(h) > 4 else 0; zb = z - depth
            self.quad((a, c, z), (a, d - rise, z), (a, d - rise, zb), (a, c, zb), rc, surf, n=np.array([1., 0, 0])); self.quad((b, c, zb), (b, d - rise, zb), (b, d - rise, z), (b, c, z), rc, surf, n=np.array([-1., 0, 0]))
            if not (bands and c <= y0): self.quad((a, c, zb), (b, c, zb), (b, c, z), (a, c, z), rc, surf, n=np.array([0, 1., 0]))
            if bands and d >= y1: continue
            if rise <= 0: self.quad((a, d, z), (b, d, z), (b, d, zb), (a, d, zb), rc, surf, n=np.array([0, -1., 0])); continue
            m = seg if self.near else 4; t = np.linspace(np.pi, 0, m + 1); X = (a + b) / 2 + np.cos(t) * (b - a) / 2; Y = d - rise + np.sin(t) * rise
            for i in range(m):
                p, q = (X[i], Y[i]), (X[i + 1], Y[i + 1])
                self.quad((p[0], p[1], z), (q[0], q[1], z), (q[0], d, z), (p[0], d, z), col, surf, n=np.array([0, 0, 1.]), **k)
                self.quad((p[0], p[1], zb), (q[0], q[1], zb), (q[0], q[1], z), (p[0], p[1], z), rc, surf, n=np.array([(X[i] + X[i + 1] - a - b) * -0.5, -1, 0]))
        return self

    def prism(self, outline, z0, z1, col, surf='plaster', front=True, back=True, sides=True, **k):
        """outline [(x, y) …] counter-clockwise seen from +z, pushed from z0 to z1 (convex, or cut into convex pieces by the caller)"""
        P = [np.array(p, float) for p in outline]; n = len(P)
        if front: self.poly([(p[0], p[1], z1) for p in P], col, surf, **k)
        if back: self.poly([(p[0], p[1], z0) for p in P[::-1]], col, surf, **k)
        if sides:
            for i in range(n): a, b = P[i], P[(i + 1) % n]; self.quad((a[0], a[1], z1), (a[0], a[1], z0), (b[0], b[1], z0), (b[0], b[1], z1), col, surf, **k)
        return self

    def lathe(self, prof, col, at=(0, 0, 0), seg=16, surf='plaster', cap=True, a0=0.0, a1=2 * np.pi, smooth=True, **k):
        """profile [(radius, y) …] from bottom to top"""
        seg = seg if self.near else max(5, seg // 2); full = abs(a1 - a0 - 2 * np.pi) < 1e-6; t = np.linspace(a0, a1, seg + 1); P, N, F = [], [], []; pr = np.array(prof, float)
        for i in range(len(pr) - 1):
            (r0, y0), (r1, y1) = pr[i], pr[i + 1]; L = np.hypot(r1 - r0, y1 - y0)
            if L < 1e-6: continue
            n0 = n1 = np.array([y1 - y0, r0 - r1]) / L
            if smooth:
                for j, q in ((i - 1, 0), (i + 2, 1)):
                    if 0 <= j < len(pr):
                        e = (pr[i] - pr[j]) if q == 0 else (pr[j] - pr[i + 1]); l = np.hypot(*e)
                        if l > 1e-6:
                            m = np.array([e[1], -e[0]]) / l
                            if np.dot(m, np.array([y1 - y0, r0 - r1]) / L) > 0.6: s = m + np.array([y1 - y0, r0 - r1]) / L; s /= np.hypot(*s); n0, n1 = (s, n1) if q == 0 else (n0, s)
            o = len(P)
            for a in t: c, s = np.sin(a), np.cos(a); P += [(c * r0, y0, s * r0), (c * r1, y1, s * r1)]; N += [(c * n0[0], n0[1], s * n0[0]), (c * n1[0], n1[1], s * n1[0])]
            for j in range(seg):
                q = o + j * 2
                if r0 > 1e-6: F.append([q, q + 2, q + 3])
                if r1 > 1e-6: F.append([q, q + 3, q + 1])
        with self.at(at): self.raw(P, N, F, col, surf, **k)
        if cap and full:
            with self.at(at):
                r, y = pr[-1]
                if r > 1e-3: self.raw([(0, y, 0)] + [(np.sin(a) * r, y, np.cos(a) * r) for a in t], [(0, 1, 0)] * (seg + 2), [[0, i + 1, i + 2] for i in range(seg)], col, surf, **k)
        return self

    def cyl(self, x, y, z, r, h, col, r2=None, seg=12, surf='plaster', **k): return self.lathe([(r, 0), (r if r2 is None else r2, h)], col, (x, y, z), seg, surf, **k)

    def tube(self, pts, r, col, seg=6, surf='smooth', closed=False, **k):
        """a round bar through points; r: number or one per point"""
        P = np.array(pts, float); n = len(P); R = np.broadcast_to(r, n); seg = seg if self.near else 4
        T = np.gradient(P, axis=0) if n > 2 else np.tile(P[1] - P[0], (2, 1)); T /= np.maximum(np.linalg.norm(T, axis=1, keepdims=True), 1e-9)
        up = np.array([0, 1., 0]) if abs(T[0][1]) < 0.9 else np.array([1., 0, 0]); V, N, F = [], [], []
        for i in range(n):
            s = np.cross(up, T[i]); s /= max(np.linalg.norm(s), 1e-9); u = np.cross(T[i], s); up = u
            for j in range(seg + 1): a = j / seg * 2 * np.pi; d = s * np.cos(a) + u * np.sin(a); V.append(P[i] + d * R[i]); N.append(d)
        for i in range(n - 1):
            for j in range(seg): a = i * (seg + 1) + j; b = a + seg + 1; F += [[a, a + 1, b + 1], [a, b + 1, b]]
        self.raw(V, N, F, col, surf, **k)
        for i, s in ((0, -1), (n - 1, 1)):
            o = i * (seg + 1); ring = [V[o + j] for j in range(seg)]
            self.poly(ring if s > 0 else ring[::-1], col, surf, **k)
        return self

    def ball(self, at, r, col, seg=10, surf='smooth', **k):
        r = np.array(r if np.ndim(r) else (r, r, r), float); m = max(3, seg // 2); t = np.linspace(-np.pi / 2, np.pi / 2, m + 1)
        with self.at(at, s=r): return self.lathe([(np.cos(a), np.sin(a)) for a in t], col, seg=seg, surf=surf, cap=False, **k)

    # ---- roofs (x along the ridge unless ridge='z')
    def hip(self, x, y, z, w, d, h, col, over=0.0, surf='tiles', ridge=None, thick=0.12, soffit='#8a7a64', **k):
        """hipped roof over w × d, its eaves at y; ridge: its length (0: a pyramid)"""
        a, b = w / 2 + over, d / 2 + over; L = (w - d if ridge is None else ridge) / 2
        if L < 0: L = 0
        e = [(x - a, y, z + b), (x + a, y, z + b), (x + a, y, z - b), (x - a, y, z - b)]; r0, r1 = (x - L, y + h, z), (x + L, y + h, z)
        self.quad(e[0], e[1], r1, r0, col, surf, **k); self.quad(e[2], e[3], r0, r1, col, surf, **k); self.quad(e[1], e[2], r1, r1, col, surf, **k); self.quad(e[3], e[0], r0, r0, col, surf, **k)
        if thick:
            for i in range(4): p, q = np.array(e[i]), np.array(e[(i + 1) % 4]); dn = np.array([0, thick, 0]); self.quad(p - dn, q - dn, q, p, soffit, 'wood')
            self.quad(*[np.array(p) - np.array([0, thick, 0]) for p in e[::-1]], soffit, 'wood')
        return self

    def gable(self, x, y, z, w, d, h, col, over=0.3, side=0.3, surf='tiles', thick=0.1, soffit='#8a7a64', wall=None, **k):
        """saddle roof, ridge along x over w × d with its eaves at y; wall: colour of the triangles below it"""
        a, b, f = w / 2 + side, d / 2 + over, h * (d / 2 + over) / (d / 2) - h; y0 = y - f; R0, R1 = (x - a, y + h, z), (x + a, y + h, z)
        self.quad((x - a, y0, z + b), (x + a, y0, z + b), R1, R0, col, surf, **k); self.quad((x + a, y0, z - b), (x - a, y0, z - b), R0, R1, col, surf, **k); t = np.array([0, thick, 0])
        for q in ((R0, (x - a, y0, z + b)), ((x + a, y0, z + b), R1), ((x - a, y0, z - b), R0), (R1, (x + a, y0, z - b)), ((x - a, y0, z + b), (x + a, y0, z + b))[::-1], ((x + a, y0, z - b), (x - a, y0, z - b))[::-1]): p, s = np.array(q[0]), np.array(q[1]); self.quad(s - t, p - t, p, s, soffit, 'wood')
        self.quad(np.array(R0) - t, np.array(R1) - t, np.array((x + a, y0, z + b)) - t, np.array((x - a, y0, z + b)) - t, soffit, 'wood'); self.quad(np.array(R1) - t, np.array(R0) - t, np.array((x - a, y0, z - b)) - t, np.array((x + a, y0, z - b)) - t, soffit, 'wood')
        if wall is not None:
            for s in (-1, 1): p = [(x + s * w / 2, y, z + s * -d / 2), (x + s * w / 2, y + h, z), (x + s * w / 2, y, z + s * d / 2)]; self.poly(p[::1] if s > 0 else p[::1], wall, 'plaster')
        return self

    # ---- small architecture
    def louvre(self, x0, x1, y0, y1, z, col='#4E3A2C', slat='#7a5c44', pitch=0.16, depth=0.12, back=0.16):
        """dark slats in a plane z looking to +z"""
        self.quad((x0, y0, z - back), (x1, y0, z - back), (x1, y1, z - back), (x0, y1, z - back), col, 'wood', step=9)
        if not self.near: return self
        n = max(2, int((y1 - y0) / pitch))
        for i in range(n):
            y = y0 + (i + 0.2) * (y1 - y0) / n; self.quad((x0, y, z), (x1, y, z), (x1, y + pitch * 0.7, z - depth), (x0, y + pitch * 0.7, z - depth), slat, 'wood', step=9)
        return self

    def rail(self, x0, x1, y, z, h, col, every=0.16, r=0.035, top=0.07, surf='plaster'):
        """a row of balusters along x between a bottom and a top bar"""
        self.box((x0 + x1) / 2, y + h - top, z, x1 - x0, top, top * 1.6, col, surf); self.box((x0 + x1) / 2, y, z, x1 - x0, top, top * 1.4, col, surf)
        if self.near:
            n = max(1, int((x1 - x0) / every))
            for i in range(n): self.box(x0 + (i + 0.5) * (x1 - x0) / n, y + top, z, r * 2, h - top * 2, r * 2, col, surf, faces='xXzZ')
        else: self.quad((x0, y, z), (x1, y, z), (x1, y + h, z), (x0, y + h, z), mixc(col, '#777777', 0.4), surf)
        return self

    # ---- finish: shade, dirt, one mesh
    def finish(self, ao=0.8, reach=5.0, rays=28, ground=True, dirt=0.0, dirtc='#8a6e54', streak=0.0):
        V, N, C, S, F = np.concatenate(self.V), np.concatenate(self.N), np.concatenate(self.C), np.concatenate(self.S), np.concatenate(self.F)
        a = np.linalg.norm(np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]), axis=1); F = F[a > 1e-9]
        q = np.concatenate([np.round(V * 2000), np.round(N * 60), np.round(C * 255), np.round(S * 255)], 1).astype(np.int64)  # weld
        _, first, inv = np.unique(q, axis=0, return_index=True, return_inverse=True); inv = inv.ravel(); F = inv[F]; V, N, C, S = V[first], N[first], C[first], S[first]
        F = F[(F[:, 0] != F[:, 1]) & (F[:, 1] != F[:, 2]) & (F[:, 0] != F[:, 2])]
        fn = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]); back = (fn * N[F].sum(1)).sum(1) < 0; F[back] = F[back][:, ::-1]    # the given normal decides which side is out
        if not self.near: ao = ao * 0.55                                                     # few corners: a corner under the eaves would darken a whole roof
        if ao:
            import bpy  # brings mathutils
            from mathutils.bvhtree import BVHTree
            from mathutils import Vector
            tris = F.tolist(); tree = BVHTree.FromPolygons([tuple(v) for v in V.tolist()], tris, all_triangles=True)
            cen = np.zeros_like(V); cnt = np.zeros(len(V)); fc = V[F].mean(1)
            for i in range(3): np.add.at(cen, F[:, i], fc); np.add.at(cnt, F[:, i], 1)
            d = cen / np.maximum(cnt, 1)[:, None] - V; l = np.linalg.norm(d, axis=1, keepdims=True); O = V + d / np.maximum(l, 1e-6) * np.minimum(l * 0.3, 0.06) + N * 0.015
            k = np.arange(rays) + 0.5; ph = np.pi * (1 + 5 ** 0.5) * k; r = np.sqrt(k / rays); D = np.stack([r * np.cos(ph), r * np.sin(ph), np.sqrt(1 - k / rays)], 1)
            up = np.where(np.abs(N[:, 1:2]) < 0.9, np.array([[0, 1., 0]]), np.array([[1., 0, 0]])); T = np.cross(up, N); T /= np.maximum(np.linalg.norm(T, axis=1, keepdims=True), 1e-9); B = np.cross(N, T); occ = np.zeros(len(V))
            for i in range(len(V)):
                W = T[i] * D[:, :1] + B[i] * D[:, 1:2] + N[i] * D[:, 2:3]; o = Vector(O[i]); s = 0.0
                for w in W:
                    t = tree.ray_cast(o, Vector(w), reach)[3]
                    if ground and w[1] < -1e-3:
                        g = O[i][1] / -w[1]
                        if g < reach and (t is None or g < t): s += (1 - g / reach) * 0.55; continue
                    if t is not None: s += 1 - (t / reach) ** 1.5
                occ[i] = s / rays
            f = np.clip(1 - ao * occ, 0.12, 1)[:, None]; C = C * f * (1 + (1 - f) * np.array([[0.10, 0.02, -0.08]]))   # shade is a little warm
        if dirt:
            n = hash01(np.round(V[:, 0] * 1.3), np.round(V[:, 2] * 1.3), np.round(V[:, 1] * 2)); g = np.clip(1 - V[:, 1] / 0.9, 0, 1) * (0.6 + 0.4 * n) * dirt * (np.abs(N[:, 1]) < 0.5); C = C * (1 - g[:, None]) + C * rgb(dirtc) * 1.25 * g[:, None]
        if streak:
            n = hash01(np.round(V[:, 0] * 0.9 + V[:, 2] * 0.9), 3.3); C = C * (1 - streak * ((n > 0.6) * (np.abs(N[:, 1]) < 0.4) * (n - 0.6) * 1.2))[:, None]
        self.out = (V.astype(np.float32), N.astype(np.float32), np.clip(np.round(C * 255), 0, 255).astype(np.uint8), np.clip(np.round(S * 255), 0, 255).astype(np.uint8), F.astype(np.uint32))
        return self


def write_glb(path, models):
    """models: { node name: finished Builder } → one GLB; attributes POSITION, NORMAL, _COL (sRGB bytes) and _SURF"""
    buf = bytearray(); views, accs, meshes, nodes = [], [], [], []

    def acc(a, typ, ct, target, nrm=False, mm=False):
        while len(buf) % 4: buf.append(0)
        v = {'buffer': 0, 'byteOffset': len(buf), 'byteLength': a.nbytes, 'target': target}
        if typ == 'VEC4' and ct == 5121: v['byteStride'] = 4
        buf.extend(a.tobytes()); views.append(v); d = {'bufferView': len(views) - 1, 'componentType': ct, 'count': len(a) if typ != 'SCALAR' else a.size, 'type': typ}
        if nrm: d['normalized'] = True
        if mm: d['min'], d['max'] = a.min(0).tolist(), a.max(0).tolist()
        accs.append(d); return len(accs) - 1
    for name, b in models.items():
        V, N, C, S, F = b.out; C4 = np.concatenate([C, np.full((len(C), 1), 255, np.uint8)], 1)
        at = {'POSITION': acc(V, 'VEC3', 5126, 34962, mm=True), 'NORMAL': acc(N, 'VEC3', 5126, 34962), '_COL': acc(C4, 'VEC4', 5121, 34962, True), '_SURF': acc(S, 'VEC4', 5121, 34962, True)}
        meshes.append({'name': name, 'primitives': [{'attributes': at, 'indices': acc(F.ravel().astype(np.uint32), 'SCALAR', 5125, 34963), 'material': 0}]}); nodes.append({'name': name, 'mesh': len(meshes) - 1})
        lo, hi = V.min(0), V.max(0); print(f'{name}: {len(F)} triangles, {len(V)} vertices, {np.round(hi - lo, 1)} m')
    j = {'asset': {'version': '2.0', 'generator': 'battambang/lib.py'}, 'scene': 0, 'scenes': [{'nodes': list(range(len(nodes)))}], 'nodes': nodes, 'meshes': meshes, 'materials': [{'name': 'solid'}], 'accessors': accs, 'bufferViews': views, 'buffers': [{'byteLength': len(buf)}]}
    js = json.dumps(j, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4); buf.extend(b'\0' * (-len(buf) % 4))
    with open(path, 'wb') as f: f.write(struct.pack('<III', 0x46546C67, 2, 20 + len(js) + 8 + len(buf)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(buf), 0x004E4942) + bytes(buf))
