"""tools/blender/sculpt.py — characters from formulas: smooth shapes as signed distance fields (SDF), turned into light
meshes with baked colour, ambient occlusion and normal maps, bone weights and a GLB the game can animate.

    pip: bpy==5.3.1 numpy scipy scikit-image pillow xatlas fast-simplification
    from sculpt import *            (see tools/blender/racers/README.md for a walk-through, racers/luna.py for a full one)

Everything is modelled in the GAME's axes: +x the racer's left, +y up, +z forward, metres; origin = the hip point on the seat.
A shape is an SDF: f(points (n,3)) → distance (n,), negative inside. Combine them with the operators below, then give the
result to Model.part(). Colours, bumps and weights are functions of the 3-D point, so a pattern is written once, in space, and
never has to be drawn on a UV layout.
"""
import json, math, os, struct, io, time
import numpy as np

f32 = np.float32


def v3(*a):
    a = a[0] if len(a) == 1 else a
    return np.asarray(a, dtype=f32)


def norm(a, axis=-1):
    return a / np.maximum(np.linalg.norm(a, axis=axis, keepdims=True), 1e-9)


def euler(rx=0, ry=0, rz=0):
    """rotation matrix, radians, applied x then y then z (three.js 'XYZ' order is Rx·Ry·Rz: use the same one)"""
    cx, sx, cy, sy, cz, sz = math.cos(rx), math.sin(rx), math.cos(ry), math.sin(ry), math.cos(rz), math.sin(rz)
    X = np.array([[1, 0, 0], [0, cx, -sx], [0, sx, cx]]); Y = np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]]); Z = np.array([[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]])
    return (X @ Y @ Z).astype(f32)


def frame(z, up=(0, 1, 0)):
    """rotation matrix whose third column points along z, second as close to `up` as it goes"""
    z = norm(v3(z)); u = v3(up)
    if abs(float(z @ u)) > 0.98: u = v3(0, 0, 1) if abs(z[2]) < 0.9 else v3(1, 0, 0)
    x = norm(np.cross(u, z)); y = np.cross(z, x)
    return np.stack([x, y, z], 1).astype(f32)


def sstep(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def mixc(a, b, t):
    t = np.asarray(t)[..., None] if np.ndim(t) else t
    return a * (1 - t) + b * t


# ---------------------------------------------------------------------------------------------------------------------
# signed distance fields

class S:
    """a signed distance field with a bounding box"""
    def __init__(self, f, lo, hi):
        self.f, self.lo, self.hi = f, v3(lo), v3(hi)

    def __call__(self, P): return self.f(P)

    # --- booleans: | union, - cut away, & keep the common part; the u/cut/both versions melt together over k metres
    def __or__(a, b): return S(lambda P: np.minimum(a.f(P), b.f(P)), np.minimum(a.lo, b.lo), np.maximum(a.hi, b.hi))
    def __sub__(a, b): return S(lambda P: np.maximum(a.f(P), -b.f(P)), a.lo, a.hi)
    def __and__(a, b): return S(lambda P: np.maximum(a.f(P), b.f(P)), np.maximum(a.lo, b.lo), np.minimum(a.hi, b.hi))
    def u(a, b, k=0.03):
        if k <= 0: return a | b
        def f(P):
            x, y = a.f(P), b.f(P); h = np.maximum(k - np.abs(x - y), 0) / k
            return np.minimum(x, y) - h * h * h * k / 6
        return S(f, np.minimum(a.lo, b.lo) - k * 0.2, np.maximum(a.hi, b.hi) + k * 0.2)
    def cut(a, b, k=0.02):
        def f(P):
            x, y = a.f(P), -b.f(P); h = np.maximum(k - np.abs(x - y), 0) / k
            return np.maximum(x, y) + h * h * h * k / 6
        return S(f, a.lo, a.hi)
    def both(a, b, k=0.02):
        def f(P):
            x, y = a.f(P), b.f(P); h = np.maximum(k - np.abs(x - y), 0) / k
            return np.maximum(x, y) + h * h * h * k / 6
        return S(f, np.maximum(a.lo, b.lo), np.minimum(a.hi, b.hi))

    # --- shape changers
    def grow(a, r): return S(lambda P: a.f(P) - r, a.lo - r, a.hi + r)
    def shell(a, t): return S(lambda P: np.abs(a.f(P)) - t / 2, a.lo - t / 2, a.hi + t / 2)   # a skin of thickness t (cloth, cups)
    def disp(a, fn, m=0.02): return S(lambda P: a.f(P) - fn(P), a.lo - m, a.hi + m)            # push the surface out by fn(P) metres
    def at(a, pos=(0, 0, 0), rot=(0, 0, 0), scale=1.0):
        """moved copy: scale, then rotate (euler xyz or a 3×3 matrix), then move"""
        R = euler(*rot) if np.ndim(rot) == 1 else np.asarray(rot, f32); t = v3(pos)
        c = np.array([[x, y, z] for x in (a.lo[0], a.hi[0]) for y in (a.lo[1], a.hi[1]) for z in (a.lo[2], a.hi[2])]) * scale @ R.T + t
        return S(lambda P: a.f((P - t) @ R / scale) * scale, c.min(0), c.max(0))
    def flip(a): return S(lambda P: a.f(P * v3(-1, 1, 1)), a.lo * v3(-1, 1, 1) * 0 + v3(-a.hi[0], a.lo[1], a.lo[2]), v3(-a.lo[0], a.hi[1], a.hi[2]))
    def sym(a):
        """the shape and its mirror image (left and right)"""
        m = max(abs(a.lo[0]), abs(a.hi[0]))
        return S(lambda P: a.f(np.concatenate([np.abs(P[:, :1]), P[:, 1:]], 1)), (-m, a.lo[1], a.lo[2]), (m, a.hi[1], a.hi[2]))
    def bend(a, fn, m=0.1): return S(lambda P: a.f(fn(P)), a.lo - m, a.hi + m)                  # fn maps a point to where it came from


def union(*s, k=0.0):
    o = s[0]
    for x in s[1:]: o = o.u(x, k) if k > 0 else o | x
    return o


def ball(c=(0, 0, 0), r=1.0, rot=None):
    """a sphere (r a number) or an ellipsoid (r three numbers)"""
    c = v3(c)
    if np.ndim(r) == 0:
        return S(lambda P: np.linalg.norm(P - c, axis=1) - r, c - r, c + r)
    r = v3(r); R = None if rot is None else (euler(*rot) if np.ndim(rot) == 1 else rot)
    m = float(r.max()) if R is not None else r
    def f(P):
        q = P - c
        if R is not None: q = q @ R
        a = np.linalg.norm(q / r, axis=1); b = np.linalg.norm(q / (r * r), axis=1)
        return a * (a - 1) / np.maximum(b, 1e-6)
    return S(f, c - m, c + m)


def cap(a, b, ra, rb=None):
    """a capsule from a to b; with rb a cone with round ends"""
    a, b = v3(a), v3(b); rb = ra if rb is None else rb; ab = b - a; L2 = max(float(ab @ ab), 1e-9)
    def f(P):
        t = np.clip((P - a) @ ab / L2, 0, 1)
        return np.linalg.norm(P - a - t[:, None] * ab, axis=1) - (ra + (rb - ra) * t)
    m = max(ra, rb)
    return S(f, np.minimum(a, b) - m, np.maximum(a, b) + m)


def spline(pts, n=24):
    """points on a smooth curve through pts (Catmull-Rom), also for rows of radii"""
    p = np.asarray(pts, f32); p = p[:, None] if p.ndim == 1 else p
    if len(p) == 2: return p[0] + (p[1] - p[0]) * np.linspace(0, 1, n)[:, None].astype(f32)
    q = np.vstack([2 * p[0] - p[1], p, 2 * p[-1] - p[-2]])
    out = []
    for t in np.linspace(0, len(p) - 1, n):
        i = min(int(t), len(p) - 2); u = t - i; a, b, c, d = q[i], q[i + 1], q[i + 2], q[i + 3]
        out.append(0.5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (3 * b - a - 3 * c + d) * u ** 3))
    return np.asarray(out, f32)


def tube(pts, radii, n=24, flat=1.0, up=(0, 1, 0), k=0.0):
    """a bent tube through pts with changing radii; flat < 1 squashes it along `up` (hair locks, straps, ribbons)"""
    C = spline(pts, n); r = spline(np.broadcast_to(radii, (len(pts),)) if np.ndim(radii) == 0 else radii, n)[:, 0]; r = np.maximum(r, 1e-4)
    A, B = C[:-1], C[1:]; AB = B - A; L2 = np.maximum((AB * AB).sum(1), 1e-12)
    ups = np.broadcast_to(v3(up), A.shape) if np.ndim(up) == 1 else np.asarray(up, f32)
    T = norm(AB); Nn = norm(ups - (ups * T).sum(1)[:, None] * T)
    def f(P):
        best = np.full(len(P), 1e9, f32)
        for i in range(len(A)):
            q = P - A[i]; t = np.clip(q @ AB[i] / L2[i], 0, 1); q = q - t[:, None] * AB[i]; ri = r[i] + (r[i + 1] - r[i]) * t
            if flat != 1.0: q = q + ((1 / flat - 1) * (q @ Nn[i]))[:, None] * Nn[i]
            d = np.linalg.norm(q, axis=1) - ri
            if flat != 1.0: d = d * np.where(d > 0, max(flat, 0.35), 0.7)
            if k > 0:
                h = np.maximum(k - np.abs(best - d), 0) / k; best = np.minimum(best, d) - h * h * h * k / 6
            else: best = np.minimum(best, d)
        return best
    m = float(r.max()); lo, hi = C.min(0) - m, C.max(0) + m; s = S(near(f, lo, hi), lo, hi); s.curve = C; s.radii = r
    return s


def near(f, lo, hi, m=0.07):
    """evaluate f only for points close to its box; further away the distance to the box will do (much faster in big unions)"""
    def g(P):
        b = np.linalg.norm(np.maximum(np.maximum(lo - P, P - hi), 0), axis=1); k = b < m
        if k.all(): return f(P)
        o = b.astype(f32)
        if k.any(): o[k] = f(P[k])
        return o
    return g


def along(P, C):
    """position 0…1 of each point along the curve C (n,3) and its distance to it"""
    A, B = C[:-1], C[1:]; AB = B - A; L = np.linalg.norm(AB, axis=1); L2 = np.maximum(L * L, 1e-12); s0 = np.concatenate([[0], np.cumsum(L)]); tot = s0[-1]
    best = np.full(len(P), 1e9, f32); arg = np.zeros(len(P), f32)
    for i in range(len(A)):
        q = P - A[i]; t = np.clip(q @ AB[i] / L2[i], 0, 1); d = np.linalg.norm(q - t[:, None] * AB[i], axis=1); m = d < best
        best[m] = d[m]; arg[m] = (s0[i] + t[m] * L[i]) / tot
    return arg, best


def box(c, half, r=0.02, rot=None):
    c, h = v3(c), v3(half) - r; R = None if rot is None else (euler(*rot) if np.ndim(rot) == 1 else rot)
    def f(P):
        q = P - c
        if R is not None: q = q @ R
        q = np.abs(q) - h
        return np.linalg.norm(np.maximum(q, 0), axis=1) + np.minimum(q.max(1), 0) - r
    e = v3(half) if R is None else np.abs(R) @ v3(half)
    return S(f, c - e, c + e)


def cyl(a, b, r, r2=None, rnd=0.01):
    """a cylinder (or a cut cone, r at a and r2 at b) with rounded edges between the centres of its end faces"""
    a, b = v3(a), v3(b); r2 = r if r2 is None else r2; ax = norm(b - a); L = float(np.linalg.norm(b - a))
    def f(P):
        q = P - a; y = q @ ax; rad = np.linalg.norm(q - y[:, None] * ax, axis=1); t = np.clip(y / L, 0, 1)
        sl = math.cos(math.atan2(r - r2, L)); dx = (rad - (r + (r2 - r) * t)) * sl + rnd; dy = np.abs(y - L / 2) - L / 2 + rnd
        return np.hypot(np.maximum(dx, 0), np.maximum(dy, 0)) + np.minimum(np.maximum(dx, dy), 0) - rnd
    m = max(r, r2)
    return S(f, np.minimum(a, b) - m, np.maximum(a, b) + m)


def ring(c, R, r, axis=(0, 1, 0), flat=1.0):
    """a torus; flat stretches its section along the axis"""
    c, ax = v3(c), norm(v3(axis))
    def f(P):
        q = P - c; y = q @ ax; rad = np.linalg.norm(q - y[:, None] * ax, axis=1)
        return (np.hypot(rad - R, y / flat) - r) * min(1, flat)
    e = (R + r) * np.sqrt(np.maximum(1 - ax * ax, 0)) + r * flat
    return S(f, c - e, c + e)


def poly2(pts):
    """2-D distance to a closed polygon"""
    p = np.asarray(pts, f32)
    def f(q):
        d = np.full(len(q), 1e9, f32); s = np.ones(len(q), f32)
        for i in range(len(p)):
            a, b = p[i], p[i - 1]; e = b - a; w = q - a; t = np.clip(w @ e / max(float(e @ e), 1e-12), 0, 1); d = np.minimum(d, ((w - t[:, None] * e) ** 2).sum(1))
            c = np.stack([q[:, 1] >= a[1], q[:, 1] < b[1], e[0] * w[:, 1] > e[1] * w[:, 0]])
            s = np.where(c.all(0) | (~c).all(0), -s, s)
        return s * np.sqrt(d)
    return f


def lathe(pts, c=(0, 0, 0), axis=(0, 1, 0), rnd=0.0):
    """turned on a lathe: pts = closed outline [(radius, height), …]"""
    c, ax = v3(c), norm(v3(axis)); g = poly2(pts); p = np.asarray(pts, f32); m = float(p[:, 0].max()) + rnd; h0, h1 = float(p[:, 1].min()) - rnd, float(p[:, 1].max()) + rnd
    def f(P):
        q = P - c; y = q @ ax; rad = np.linalg.norm(q - y[:, None] * ax, axis=1)
        return g(np.stack([rad, y], 1)) - rnd
    e0, e1 = c + ax * h0, c + ax * h1
    return S(f, np.minimum(e0, e1) - m, np.maximum(e0, e1) + m)


def plate(pts, c, face, thick=0.02, rnd=0.006, up=(0, 1, 0), dome=0.0):
    """an outline [(x, y), …] extruded along `face` (star buckles, leaves, badges); dome bulges the middle"""
    R = frame(face, up); g = poly2(pts); c = v3(c); m = float(np.abs(np.asarray(pts)).max() * 1.5 + thick + rnd)
    def f(P):
        q = (P - c) @ R; d2 = g(q[:, :2]); dz = np.abs(q[:, 2]) - thick / 2 - (np.maximum(-d2, 0) * dome if dome else 0)
        a, b = d2 + rnd, dz + rnd
        return np.hypot(np.maximum(a, 0), np.maximum(b, 0)) + np.minimum(np.maximum(a, b), 0) - rnd
    return S(f, c - m, c + m)


def half(c, n):
    """everything on the side that n points away from (cut with it)"""
    c, n = v3(c), norm(v3(n))
    return S(lambda P: (P - c) @ n, (-9, -9, -9), (9, 9, 9))


def star(r, inner=0.5, n=5, rot=0.0):
    return [((r if i % 2 == 0 else r * inner) * math.sin(rot + i * math.pi / n), (r if i % 2 == 0 else r * inner) * math.cos(rot + i * math.pi / n)) for i in range(2 * n)]


def grad(sdf, P, e=0.002):
    """the outward direction of the surface at P (four evaluations)"""
    K = np.array([[1, -1, -1], [-1, -1, 1], [-1, 1, -1], [1, 1, 1]], f32); g = np.zeros_like(P)
    for k in K: g += k * sdf(P + k * e)[:, None]
    return g / (4 * e)


# --- noise: cheap, smooth, repeatable -------------------------------------------------------------------------------
def _hash(i, j, k, s=0):
    n = (i * 374761393 + j * 668265263 + k * 1274126177 + s * 974711) & 0xffffffff
    n = ((n ^ (n >> 13)) * 1274126177) & 0xffffffff
    return ((n ^ (n >> 16)) & 0xffff).astype(f32) / 65535


def noise(P, scale=10.0, seed=0):
    """value noise 0…1"""
    q = P * scale; b = np.floor(q).astype(np.int64); f = q - b; f = f * f * (3 - 2 * f); o = np.zeros(len(P), f32)
    for dx in (0, 1):
        for dy in (0, 1):
            for dz in (0, 1):
                w = (f[:, 0] if dx else 1 - f[:, 0]) * (f[:, 1] if dy else 1 - f[:, 1]) * (f[:, 2] if dz else 1 - f[:, 2])
                o += w * _hash(b[:, 0] + dx, b[:, 1] + dy, b[:, 2] + dz, seed)
    return o.astype(f32)


def fbm(P, scale=10.0, oct=3, seed=0):
    o = 0; a = 0.5; t = 0
    for i in range(oct): o = o + a * noise(P, scale * 2 ** i, seed + i); t += a; a *= 0.5
    return o / t


def cells(P, scale=10.0, seed=0):
    """cellular noise: distance to the nearest random point (0 … ~1) and that cell's random number"""
    q = P * scale; b = np.floor(q).astype(np.int64); best = np.full(len(P), 9, f32); rid = np.zeros(len(P), f32)
    for dx in (-1, 0, 1):
        for dy in (-1, 0, 1):
            for dz in (-1, 0, 1):
                c = b + np.array([dx, dy, dz]); p = c + np.stack([_hash(c[:, 0], c[:, 1], c[:, 2], seed + s) for s in (1, 2, 3)], 1)
                d = np.linalg.norm(q - p, axis=1); m = d < best; best[m] = d[m]; rid[m] = _hash(c[:, 0], c[:, 1], c[:, 2], seed + 9)[m]
    return best.astype(f32), rid


def seams(P, scale=10.0, seed=0):
    """0 on the borders between the cells of cells(), growing towards their middles: cracks, scales, paving"""
    q = P * scale; b = np.floor(q).astype(np.int64); d1 = np.full(len(P), 9, f32); d2 = d1.copy()
    for dx in (-1, 0, 1):
        for dy in (-1, 0, 1):
            for dz in (-1, 0, 1):
                c = b + np.array([dx, dy, dz]); d = np.linalg.norm(q - c - np.stack([_hash(c[:, 0], c[:, 1], c[:, 2], seed + s) for s in (1, 2, 3)], 1), axis=1); m = d < d1
                d2 = np.where(m, d1, np.minimum(d2, d)); d1 = np.where(m, d, d1)
    return (d2 - d1).astype(f32)


# --- colours --------------------------------------------------------------------------------------------------------
def lin(hexcol):
    h = hexcol.lstrip('#'); c = np.array([int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)])
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4).astype(f32)


def to_srgb8(a):
    a = np.clip(a, 0, 1); return (np.where(a <= 0.0031308, a * 12.92, 1.055 * a ** (1 / 2.4) - 0.055) * 255 + 0.5).astype(np.uint8)


# ---------------------------------------------------------------------------------------------------------------------
# meshing
def mesh_sdf(sdf, h=0.01, tris=1500, relax=3, keep=None):
    """marching cubes on the band around the surface → fewer triangles → vertices back on the exact surface and evenly spread"""
    from skimage.measure import marching_cubes
    import fast_simplification as fs
    lo = sdf.lo - 3 * h; n = np.ceil((sdf.hi + 3 * h - lo) / h).astype(int) + 1; B = 6
    nb = -(-n // B); n = nb * B + 1
    cc = np.stack(np.meshgrid(*[lo[i] + (np.arange(nb[i]) + 0.5) * B * h for i in range(3)], indexing='ij'), -1).reshape(-1, 3).astype(f32)
    dc = _ev(sdf, cc); near = (np.abs(dc) < B * h * 1.45).reshape(nb)
    vol = np.repeat(np.repeat(np.repeat(np.where(dc.reshape(nb) < 0, -1, 1), B, 0), B, 1), B, 2).astype(f32)
    vol = np.pad(vol, ((0, 1), (0, 1), (0, 1)), mode='edge') * 9
    m = np.repeat(np.repeat(np.repeat(near, B, 0), B, 1), B, 2); m = np.pad(m, ((0, 1), (0, 1), (0, 1)))
    for ax in range(3):  # the far faces of every active block too
        s1 = [slice(None)] * 3; s0 = [slice(None)] * 3; s1[ax] = slice(1, None); s0[ax] = slice(None, -1); mm = m.copy(); mm[tuple(s1)] |= m[tuple(s0)]; m = mm
    I = np.argwhere(m)
    vol[m] = _ev(sdf, (lo + I * h).astype(f32))
    vol = np.clip(vol, -2 * h, 2 * h)
    V, F, _, _ = marching_cubes(vol, 0.0); V = (V * h + lo).astype(f32); F = F.astype(np.int64)
    V = _snap(sdf, V, h, 2)
    g = grad(sdf, V[F].mean(1), h * 0.4); fn = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])
    if (np.einsum('ij,ij->i', g, fn) > 0).mean() < 0.5: F = F[:, ::-1]
    if len(F) > tris:
        V, F = fs.simplify(V.astype(np.float32), F.astype(np.int32), target_count=int(tris)); F = F.astype(np.int64)
    V, F = _clean(V.astype(f32), F)
    for _ in range(relax):
        V = _snap(sdf, V + 0.5 * _tangential(V, F, sdf, h), h, 1)
    V = _snap(sdf, V, h, 3)
    if keep is not None:  # throw away what nobody can see (keep(centres) → bool)
        F = F[keep(V[F].mean(1))]; V, F = _clean(V, F)
    return V, F


def _ev(sdf, P, n=250000): return np.concatenate([sdf(P[i:i + n]) for i in range(0, len(P), n)]).astype(f32) if len(P) else np.zeros(0, f32)


def _snap(sdf, V, h, it):
    for _ in range(it):
        g = grad(sdf, V, h * 0.4); d = sdf(V); g2 = np.maximum((g * g).sum(1), 0.05)
        V = V - np.clip(d / g2, -h, h)[:, None] * g
    return V.astype(f32)


def _tangential(V, F, sdf, h):
    import scipy.sparse as sp
    e = np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]); n = len(V)
    A = sp.coo_matrix((np.ones(len(e) * 2), (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 0]])), shape=(n, n)).tocsr(); A.data[:] = 1
    d = np.maximum(np.asarray(A.sum(1)).ravel(), 1); m = (A @ V) / d[:, None] - V; N = norm(grad(sdf, V, h * 0.4))
    return (m - (m * N).sum(1)[:, None] * N).astype(f32)


def _clean(V, F):
    F = F[(F[:, 0] != F[:, 1]) & (F[:, 1] != F[:, 2]) & (F[:, 0] != F[:, 2])]
    u, inv = np.unique(F, return_inverse=True); return V[u], inv.reshape(-1, 3).astype(np.int64)


# ---------------------------------------------------------------------------------------------------------------------
# ready meshes, for hard things that marching cubes would make lumpy or expensive: part(name, None, mesh=…)
def revolve(profile, c=(0, 0, 0), axis=(0, 1, 0), seg=24, crease=0.55):
    """a clean turned part: profile = [(radius, height), …] from one end to the other; close it by ending on radius 0"""
    R = frame(axis); c = v3(c); pr = np.asarray(profile, f32); a = np.arange(seg) * 2 * math.pi / seg; V, F, N = [], [], []
    for i in range(len(pr) - 1):
        (r0, h0), (r1, h1) = pr[i], pr[i + 1]; L = math.hypot(r1 - r0, h1 - h0)
        if L < 1e-7: continue
        def nrm(j):   # smooth over gentle corners, sharp over hard ones
            t = norm(pr[i + 1] - pr[i]); q = [t]
            if j == i and i > 0: q.append(norm(pr[i] - pr[i - 1]))
            if j == i + 1 and i + 2 < len(pr): q.append(norm(pr[i + 2] - pr[i + 1]))
            if len(q) == 2 and float(q[0] @ q[1]) > crease: t = norm(q[0] + q[1])
            return t[1], -t[0]
        b = sum(len(x) for x in V)
        for j, (r, h) in ((i, pr[i]), (i + 1, pr[i + 1])):
            nr, nh = nrm(j); V.append(np.stack([np.cos(a) * r, np.sin(a) * r, np.full(seg, h)], 1)); N.append(np.stack([np.cos(a) * nr, np.sin(a) * nr, np.full(seg, nh)], 1))
        k = np.arange(seg); k1 = (k + 1) % seg
        if r0 > 1e-6: F.append(np.stack([b + k, b + k1, b + seg + k], 1) if r1 <= 1e-6 else np.stack([b + k, b + k1, b + seg + k1], 1))
        if r1 > 1e-6: F.append(np.stack([b + k, b + seg + k1, b + seg + k], 1))
    V = np.concatenate(V).astype(f32) @ R.T + c; N = np.concatenate(N).astype(f32) @ R.T; return _face_out(V, np.concatenate(F).astype(np.int64), N.astype(f32))


def sweep(pts, radii, seg=8, n=None, flat=1.0, up=(0, 1, 0), closed=False, caps=True):
    """a clean pipe through pts (rods, rims, springs, straps, cords); flat < 1 squashes it along `up`"""
    C = spline(pts, n) if n else np.asarray(pts, f32); m = len(C); r = np.broadcast_to(np.asarray(radii, f32), (m,)) if np.ndim(radii) == 0 else (spline(radii, m)[:, 0] if n else np.asarray(radii, f32))
    T = norm(np.roll(C, -1, 0) - np.roll(C, 1, 0)) if closed else norm(np.gradient(C, axis=0)); ups = np.broadcast_to(v3(up), C.shape) if np.ndim(up) == 1 else np.asarray(up, f32)
    if np.ndim(up) == 1 and np.abs(T @ v3(up)).max() > 0.97: ups = np.broadcast_to(np.eye(3, dtype=f32)[np.abs(T).max(0).argmin()], C.shape)
    Y = norm(ups - (ups * T).sum(1)[:, None] * T); X = np.cross(Y, T); a = np.arange(seg) * 2 * math.pi / seg
    V = C[:, None] + (np.cos(a)[None, :, None] * X[:, None] + np.sin(a)[None, :, None] * Y[:, None] * flat) * r[:, None, None]; N = norm(np.cos(a)[None, :, None] * X[:, None] * flat + np.sin(a)[None, :, None] * Y[:, None])
    V, N = V.reshape(-1, 3), N.reshape(-1, 3); F = []
    for i in range(m if closed else m - 1):
        b, d = i * seg, ((i + 1) % m) * seg; k = np.arange(seg); k1 = (k + 1) % seg; F += [np.stack([b + k, b + k1, d + k1], 1), np.stack([b + k, d + k1, d + k], 1)]
    if caps and not closed:
        for i, s in ((0, -1), (m - 1, 1)):
            if r[i] < 2e-3: continue
            o = len(V); V = np.concatenate([V, C[i:i + 1] + T[i] * s * r[i] * 0.55]); N = np.concatenate([N, T[i:i + 1] * s]); k = np.arange(seg); F.append(np.stack([i * seg + k, i * seg + (k + 1) % seg, np.full(seg, o)], 1))
    return _face_out(V.astype(f32), np.concatenate(F).astype(np.int64), N.astype(f32))


def rrect(w, h, r, n=5, side=1):
    """outline of a rectangle with round corners (half sizes w, h), n points per corner and `side` extra ones on every straight edge"""
    r = min(r, w, h); p = []
    for cx, cy, a0 in ((w - r, h - r, 0), (-w + r, h - r, 90), (-w + r, -h + r, 180), (w - r, -h + r, 270)):
        q = [(cx + r * math.cos(math.radians(a0 + 90 * i / (n - 1))), cy + r * math.sin(math.radians(a0 + 90 * i / (n - 1)))) for i in range(n)]
        if p: p += [tuple(np.array(p[-1]) + (np.array(q[0]) - p[-1]) * (i + 1) / (side + 1)) for i in range(side)]
        p += q
    return np.array(p + [tuple(np.array(p[-1]) + (np.array(p[0]) - p[-1]) * (i + 1) / (side + 1)) for i in range(side)], f32)


def loft(outlines, zs, c=(0, 0, 0), axis=(0, 0, 1), up=(0, 1, 0), offs=None, crease=0.62, cap0=True, cap1=True):
    """a skin over a row of outlines (same number of points each) standing at heights zs along `axis`: cases, housings, clean boxes.
    Soft where the outline changes gently, sharp where neighbouring bands meet at a hard angle"""
    R = frame(axis, up); c = v3(c); m = len(outlines[0]); offs = offs if offs is not None else [(0, 0)] * len(zs)
    L = [np.concatenate([o + v3(q), np.full((m, 1), z, f32)], 1) for o, z, q in zip(outlines, zs, offs)]; k = np.arange(m); k1 = (k + 1) % m
    bands = []
    for a, b in zip(L[:-1], L[1:]):
        fn = np.cross(a[k1] - a, b - a) + np.cross(b - b[np.roll(k, 1)], b - a); bands.append(norm(fn + np.roll(fn, 1, 0)))
    V, N, F = [], [], []
    for i, (a, b) in enumerate(zip(L[:-1], L[1:])):
        def nn(j, o):
            if not 0 <= o < len(bands): return bands[i]
            s = (bands[i] * bands[o]).sum(1, keepdims=True) > crease; return np.where(s, norm(bands[i] + bands[o]), bands[i])
        o = 2 * m * i; V += [a, b]; N += [nn(0, i - 1), nn(1, i + 1)]; F += [np.stack([o + k, o + k1, o + m + k1], 1), np.stack([o + k, o + m + k1, o + m + k], 1)]
    n = 2 * m * (len(L) - 1)
    for on, l, s in ((cap0, L[0], -1), (cap1, L[-1], 1)):
        if not on: continue
        V += [l, l.mean(0, keepdims=True)]; N.append(np.tile(v3(0, 0, s), (m + 1, 1))); F.append(np.stack([n + k, n + k1, np.full(m, n + m)], 1)); n += m + 1
    V, N = np.concatenate(V).astype(f32), np.concatenate(N).astype(f32); F = np.concatenate(F).astype(np.int64)
    g = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]); t = float((g * V[F].mean(1)).sum())   # inside out? (volume)
    if t < 0: F = F[:, ::-1]
    g = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])
    if (g * N[F].sum(1)).sum() < 0: N[: 2 * m * (len(L) - 1)] *= -1
    return _face_out(V @ R.T + c, F, N @ R.T)


def rbox(c, half, r=0.02, rot=(0, 0, 0), n=4, r2=None):
    """a box with clean round edges as a ready mesh; r2 = corner radius seen from the front (default r)"""
    w, h, d = half; rc = r2 or r; A = np.linspace(0, math.pi / 2, n); q = [(r * (1 - math.sin(a)), r * (1 - math.cos(a))) for a in A]
    o, z = [], []
    for i in range(n): o.append(rrect(w - q[i][0], h - q[i][0], max(rc - q[i][0], 1e-3), 4, 0)); z.append(-d + r - r * math.cos(A[i]))
    for i in reversed(range(n)): o.append(rrect(w - q[i][0], h - q[i][0], max(rc - q[i][0], 1e-3), 4, 0)); z.append(d - r + r * math.cos(A[i]))
    return moved(loft(o, z, crease=0.3), c, rot)


def join(*ms):
    """several ready meshes as one"""
    o = np.cumsum([0] + [len(x[0]) for x in ms]); return np.concatenate([x[0] for x in ms]), np.concatenate([x[1] + k for x, k in zip(ms, o)]), np.concatenate([x[2] for x in ms])
def moved(me, pos=(0, 0, 0), rot=(0, 0, 0), scale=1.0):
    R = euler(*rot) if np.ndim(rot) == 1 else np.asarray(rot, f32); V, F, N = me; V = V * scale @ R.T + v3(pos); N = N @ R.T
    return V.astype(f32), F, N.astype(f32)
def flipped(me): V, F, N = me; return V * v3(-1, 1, 1), F[:, ::-1], N * v3(-1, 1, 1)
def _face_out(V, F, N):
    g = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]); bad = (g * N[F].sum(1)).sum(1) < 0; F = F.copy(); F[bad] = F[bad][:, ::-1]; return V, F, N


# ---------------------------------------------------------------------------------------------------------------------
# weights: functions P → {bone: weight array}
def rigid(bone): return lambda P: {bone: np.ones(len(P), f32)}


def soft(pairs, s=0.03):
    """pairs [(bone, sdf), …]: every point follows the bones whose own shape it is close to; s = width of the blend in metres"""
    def w(P):
        D = np.stack([sd(P) for _, sd in pairs]); W = np.exp(-(D - D.min(0)) / s); W /= W.sum(0); out = {}
        for (b, _), x in zip(pairs, W): out[b] = out.get(b, 0) + x
        return out
    return w


def strand(bones, curve, blend=0.6, root=None):
    """a chain of bones along a curve (hair, scarf, aerial): bone i sits at i/len of the length; root holds the very start"""
    C = np.asarray(curve, f32); names = ([root] if root else []) + list(bones); n = len(bones)
    def w(P):
        t, _ = along(P, C); x = t * n - 0.5 + (1 if root else 0) * 0.5; i = np.clip(np.floor(x), 0, len(names) - 2).astype(int) if len(names) > 1 else np.zeros(len(P), int)
        f = np.clip((x - i - 0.5) / blend + 0.5, 0, 1); f = f * f * (3 - 2 * f); out = {}
        for j, b in enumerate(names): out[b] = out.get(b, 0) + np.where(i == j, 1 - f, 0) + np.where(i + 1 == j, f, 0)
        return out
    return w


# ---------------------------------------------------------------------------------------------------------------------
class Part:
    pass


class Model:
    """collects bones, materials and parts, then builds the GLB.

    m = Model('luna', tex=1024)
    m.bone('hips', None, (0, 0, 0)) …            every bone keeps the axes of the game: rotation.x nods, .y turns, .z tilts
    m.mat('skin', rough=0.55, sss=0.8)           the surface kinds the game's shader mixes (js/race/racers/mats.js)
    m.part('head', sdf, col=…, mat='skin', w=rigid('head'), tris=1400)
    m.build('assets/racers/luna.glb')
    """
    def __init__(self, name, tex=1024, normal=1024, ss=2, seed=1):
        self.name, self.tex, self.normal, self.ss = name, tex, normal, ss
        self.bones, self.mats, self.parts, self.extras = [], [], [], {}
        self.t0 = time.time()

    def bone(self, name, parent, pos): self.bones.append((name, parent, v3(pos))); return name
    def bpos(self, name): return next(p for n, _, p in self.bones if n == name)

    def mat(self, name, rough=0.6, metal=0.0, sss=0.0, cloth=0.0, hair=0.0, glow=0.0, coat=0.0, rim=1.0):
        """rough, metal: as usual · sss: skin (light bleeds round the edge, warm) · cloth: a soft velvety edge · hair: a band of shine
        across the flow direction · glow: gives light of its own colour · coat: a clear lacquer on top · rim: how much edge light"""
        self.mats.append((name, [rough, metal, sss, cloth, hair, glow, coat, rim])); return name

    def part(self, name, shape, col='#ffffff', mat=None, w=None, tris=800, h=0.008, far=0.2, mirror=False, role='body', dens=1.0,
             flow=None, bump=None, keep=None, relax=3, ao=1.0, ao_tint=None, nmap=True, solid=True, mesh=None, neps=None, shadow=True, attr=None, coarse=None):
        """shape: an SDF (or None with mesh=(V, F, N)).
        col: '#rrggbb' or f(P, N) → linear rgb · bump: f(P) → height in metres, only for the normal map · w: weights (rigid / soft / strand)
        tris: near triangles, far: share kept in the far mesh (0 = left out) · mirror: also make the right-hand twin (x → −x, bones …L → …R)
        role: 'body' (one mesh), 'face' (own mesh, the game draws eyes and mouth on it), 'glass' (see-through), 'fluff' (feathery cards) · dens: texture density
        flow: f(P) → direction of the hair · ao: how strongly corners darken · solid: takes part in occlusion · keep: f(P) → bool, faces to keep
        attr: numbers per vertex of a ready mesh (n, k): then col, bump and w are called with a further argument, those numbers at each point
        coarse: (mesh, attr) to stand in for a ready mesh in the distant model, where thinning it out would leave splinters"""
        p = Part(); p.__dict__.update(name=name, sdf=shape, col=col, mat=mat or self.mats[0][0], w=w or rigid(self.bones[0][0]), tris=tris, h=h, far=far, mirror=mirror, role=role,
                                      dens=dens, flow=flow, bump=bump, keep=keep, relax=relax, ao=ao, ao_tint=ao_tint, nmap=nmap, solid=solid, mesh=mesh, neps=neps or h * 0.4, shadow=shadow, attr=None if attr is None else np.asarray(attr, f32), coarse=coarse)
        self.parts.append(p); return p

    # ---------------------------------------------------------------------------------------------------- build
    def _log(self, *a): print(f'[{self.name} {time.time() - self.t0:5.1f}s]', *a, flush=True)

    def _mesh_parts(self):
        import hashlib
        cache = os.path.join(os.environ.get('RACER_TMP', '/tmp'), 'mesh-cache'); os.makedirs(cache, exist_ok=True); rng = np.random.default_rng(7)
        for p in self.parts:
            key = None
            if p.mesh is None:   # a shape already meshed in an earlier run (recognised by its values at random points) is taken from the cache
                u = rng.random((3000, 3)).astype(f32); q = p.sdf.lo + u * (p.sdf.hi - p.sdf.lo); fp = _ev(p.sdf, q); kp = np.packbits(p.keep(q)) if p.keep else np.zeros(1)
                key = os.path.join(cache, hashlib.md5(np.round(fp, 6).tobytes() + kp.tobytes() + repr((p.h, p.tris, p.relax, p.neps, p.sdf.lo.tolist(), p.sdf.hi.tolist())).encode()).hexdigest() + '.npz')
                if os.path.exists(key): z = np.load(key); p.V, p.F, p.N = z['V'], z['F'], z['N']; continue
            if p.mesh is not None:
                p.tris = len(p.mesh[1]); p.V, p.F = np.asarray(p.mesh[0], f32), np.asarray(p.mesh[1], np.int64)
                p.N = np.asarray(p.mesh[2], f32) if len(p.mesh) > 2 and p.mesh[2] is not None else _vnorm(p.V, p.F)
            else:
                p.V, p.F = mesh_sdf(p.sdf, p.h, p.tris, p.relax, p.keep); p.N = norm(grad(p.sdf, p.V, p.neps)); np.savez(key, V=p.V, F=p.F, N=p.N); self._log('  ', p.name, len(p.F))
        self._log('meshed', len(self.parts), 'parts,', sum(len(p.F) * (2 if p.mirror else 1) for p in self.parts), 'triangles')

    def _unwrap(self):
        import xatlas
        co = xatlas.ChartOptions(); co.max_iterations = 2; co.max_cost = 4.0; co.normal_seam_weight = 1.0; co.straightness_weight = 3.0
        po = xatlas.PackOptions(); po.resolution = 0; po.padding = 4 if self.tex >= 1024 else 2; po.bilinear = True; po.rotate_charts = True; po.bruteForce = self.tex >= 1024
        area = sum(_area(p.V * p.dens * 100, p.F) for p in self.parts); t = math.sqrt(self.tex ** 2 * 0.6 / max(area, 1e-6)); best = None
        for i in range(7):   # texels per unit: the largest that still fits one page
            at = xatlas.Atlas(); po.texels_per_unit = t
            for p in self.parts: at.add_mesh((p.V * p.dens * 100).astype(np.float32), p.F.astype(np.uint32), p.N.astype(np.float32))
            at.generate(co, po); w = max(at.width, at.height)
            if w <= self.tex and (not best or t > best[0]): best = (t, at)
            if best and 0.97 < w / self.tex <= 1: break
            t *= self.tex / w * 0.985
        t, at = best; W = self.tex
        for i, p in enumerate(self.parts):
            vm, F, uv = at[i]; p.V, p.N, p.F = p.V[vm], p.N[vm], F.astype(np.int64); p.uv = (uv * np.array([at.width, at.height]) / W).astype(f32)
            if p.attr is not None: p.attr = p.attr[vm]
        self._log(f'unwrapped: {t:.2f} texels/cm, {at.chart_count} islands, page used {sum(_uvarea(p) for p in self.parts):.0%}')

    def _ao(self, samples=40, dist=0.32):
        """ambient occlusion of the whole seated figure, baked by Cycles into the atlas"""
        import sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
        import bl, bpy
        sc = bl.reset(); V, F, UV, off = [], [], [], 0
        for p in self.parts:
            if not p.solid: continue
            V.append(p.V); F.append(p.F + off); UV.append(p.uv); off += len(p.V)
        ob = bl.obj_from('ao', np.concatenate(V), np.concatenate(F), bl.mat('ao')); uv = np.concatenate(UV)
        L = ob.data.uv_layers.new(name='UVMap'); li = np.empty(len(ob.data.loops), np.int32); ob.data.loops.foreach_get('vertex_index', li); L.data.foreach_set('uv', uv[li].ravel())
        extra, off = [], 0
        for p in self.parts:  # the right-hand twins cast shade too, but are not baked
            if p.mirror and p.solid: extra.append(bl.obj_from('twin', p.V * v3(-1, 1, 1), p.F[:, ::-1], bl.mat('ao')))
        sc.world = bpy.data.worlds.new('w'); sc.world.light_settings.distance = dist
        n = min(1024, self.tex); img = bl.bake_texture(ob, n, 'AO', samples=samples, margin=0); a = bl.pixels(img)[:, :, 0].copy()
        from scipy.ndimage import zoom
        self.ao = a; self._log('ambient occlusion baked')

    def _raster(self, R):
        """for every texel: which part, position, normal, tangents"""
        n = R * R; pid = np.full(n, -1, np.int16); P = np.zeros((n, 3), f32); N = np.zeros((n, 3), f32); T = np.zeros((n, 3), f32); Bt = np.zeros((n, 3), f32); self.A = {i: np.zeros((n, p.attr.shape[1]), f32) for i, p in enumerate(self.parts) if p.attr is not None}
        for i, p in enumerate(self.parts):
            q = p.uv * R - 0.5
            for f in p.F:
                a, b, c = q[f]; x0, y0 = np.floor(np.minimum(np.minimum(a, b), c) - 1).astype(int); x1, y1 = np.ceil(np.maximum(np.maximum(a, b), c) + 1).astype(int)
                x0, y0, x1, y1 = max(x0, 0), max(y0, 0), min(x1, R - 1), min(y1, R - 1)
                det = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])
                if abs(det) < 1e-9 or x1 < x0 or y1 < y0: continue
                X, Y = np.meshgrid(np.arange(x0, x1 + 1), np.arange(y0, y1 + 1)); X, Y = X.ravel(), Y.ravel()
                w1 = ((X - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (Y - a[1])) / det; w2 = ((b[0] - a[0]) * (Y - a[1]) - (X - a[0]) * (b[1] - a[1])) / det; w0 = 1 - w1 - w2
                e = 0.7 / max(math.sqrt(abs(det)), 1e-6); m = (w0 >= -e) & (w1 >= -e) & (w2 >= -e)   # a little over the edge: no holes along seams
                inside = (w0 >= 0) & (w1 >= 0) & (w2 >= 0); idx = Y * R + X; m &= inside | (pid[idx] < 0)
                if not m.any(): continue
                idx = idx[m]; W = np.clip(np.stack([w0[m], w1[m], w2[m]], 1), 0, 1); W /= W.sum(1, keepdims=True); W = W.astype(f32)
                pid[idx] = i; P[idx] = W @ p.V[f]; N[idx] = W @ p.N[f]
                if p.attr is not None: self.A[i][idx] = W @ p.attr[f]
                du1, dv1 = (b - a); du2, dv2 = (c - a); e1, e2 = p.V[f[1]] - p.V[f[0]], p.V[f[2]] - p.V[f[0]]
                T[idx] = (e1 * dv2 - e2 * dv1) / det; Bt[idx] = (e2 * du1 - e1 * du2) / det
        return pid, P, norm(N), T, Bt

    def _bake(self):
        from PIL import Image
        from scipy.ndimage import distance_transform_edt, zoom
        R = self.tex * self.ss; pid, P, N, T, Bt = self._raster(R); self._log('texels laid out')
        ao = zoom(self.ao, R / self.ao.shape[0], order=1).ravel()[:R * R] if self.ao is not None else np.ones(R * R, f32)
        C = np.zeros((R * R, 3), f32); M = np.zeros((R * R, 3), f32); M[:, 2] = 1
        for i, p in enumerate(self.parts):
            m = np.flatnonzero(pid == i)
            if not len(m): continue
            q = P[m]; n = N[m]
            if p.nmap and p.sdf is not None and self.normal:
                q = _snap(p.sdf, q, p.h, 1); f = (lambda X: p.sdf(X) - p.bump(X)) if p.bump else p.sdf
                nn = np.concatenate([norm(grad(f, q[j:j + 200000], p.neps)) for j in range(0, len(q), 200000)])
                bad = (nn * n).sum(1) < 0.2; nn[bad] = n[bad]
                t = norm(T[m] - (T[m] * n).sum(1)[:, None] * n); b = Bt[m] - (Bt[m] * n).sum(1)[:, None] * n; b = norm(b - (b * t).sum(1)[:, None] * t)
                M[m] = np.stack([(nn * t).sum(1), (nn * b).sum(1), np.maximum((nn * n).sum(1), 0.15)], 1); n = nn
            elif p.nmap and p.bump and self.normal:   # a ready mesh: only the bump
                g = np.concatenate([grad(p.bump, q[j:j + 200000], p.neps) for j in range(0, len(q), 200000)]); nn = norm(n - (g - (g * n).sum(1)[:, None] * n)); t = norm(T[m] - (T[m] * n).sum(1)[:, None] * n); b = Bt[m] - (Bt[m] * n).sum(1)[:, None] * n; b = norm(b - (b * t).sum(1)[:, None] * t)
                M[m] = np.stack([(nn * t).sum(1), (nn * b).sum(1), np.maximum((nn * n).sum(1), 0.15)], 1)
            c = np.broadcast_to(lin(p.col), (len(m), 3)) if isinstance(p.col, str) else p.col(q, n, self.A[i][m]) if p.attr is not None else np.concatenate([p.col(q[j:j + 200000], n[j:j + 200000]) for j in range(0, len(q), 200000)])
            a = 1 - (1 - np.clip(ao[m], 0, 1)) * p.ao
            if not p.solid: a = np.ones_like(a)
            # corners do not go grey: they get deeper and a little warmer (or the part's own shade colour)
            tint = lin(p.ao_tint) if p.ao_tint else np.clip(c * v3(0.62, 0.42, 0.5), 0, 1)
            C[m] = c * a[:, None] + tint * (1 - a[:, None]) * (0.25 + 0.75 * a[:, None])
        self._log('colours painted')
        def finish(A, size, normal=False):
            A = A.reshape(R, R, 3); hole = pid.reshape(R, R) < 0
            if hole.any(): j = distance_transform_edt(hole, return_distances=False, return_indices=True); A = A[j[0], j[1]]
            s = R // size; A = A.reshape(size, s, size, s, 3).mean((1, 3)); return norm(A) if normal else A
        self.img_c = Image.fromarray(to_srgb8(finish(C, self.tex)))
        self.img_n = Image.fromarray(np.clip((finish(norm(M), self.normal, True) * 0.5 + 0.5) * 255 + 0.5, 0, 255).astype(np.uint8)) if self.normal else None
        self.C = finish(C, self.tex)

    def _verts(self, p, twin=False):
        """glTF arrays for one part"""
        names = [b[0] for b in self.bones]; ws = p.w(p.V) if getattr(p, 'attr', None) is None else p.w(p.V, p.attr); W = np.zeros((len(p.V), len(names)), f32)
        for b, x in ws.items():
            if twin and b.endswith('L') and b[:-1] + 'R' in names: b = b[:-1] + 'R'
            W[:, names.index(b)] += x
        J = np.argsort(-W, axis=1)[:, :4]; w = np.take_along_axis(W, J, 1); w[w < 0.02] = 0; w /= np.maximum(w.sum(1, keepdims=True), 1e-9); J[w == 0] = 0
        mid = [m[0] for m in self.mats].index(p.mat); fl = norm(p.flow(p.V) if p.attr is None else p.flow(p.V, p.attr)) if p.flow else np.zeros_like(p.V)
        s = v3(-1, 1, 1) if twin else v3(1, 1, 1)
        col = np.concatenate([np.full((len(p.V), 1), mid * 16), np.clip((fl * s * 0.5 + 0.5) * 255 + 0.5, 0, 255)], 1).astype(np.uint8)
        F = p.F[:, ::-1] if twin else p.F
        return dict(V=p.V * s, N=p.N * s, uv=p.uv, J=J.astype(np.uint8), W=w.astype(f32), col=col, F=F, mid=mid)

    def _far(self):
        import fast_simplification as fs
        out = []
        for p in self.parts:
            if p.role != 'body' or p.far <= 0: continue
            if p.coarse is not None:
                q = Part(); q.__dict__.update(p.__dict__); (q.V, q.F, q.N), q.attr = p.coarse; q.uv = np.zeros((len(q.V), 2), f32); c = np.broadcast_to(lin(p.col), (len(q.V), 3)) if isinstance(p.col, str) else p.col(q.V, q.N, q.attr)
                for twin in ((False, True) if p.mirror else (False,)): out.append(self._far_verts(q, c, twin))
                continue
            n = max(12, int(len(p.F) * p.far)); V, F = _weld(p.V, p.F)
            if len(F) > n:
                V, F = fs.simplify(V.astype(np.float32), F.astype(np.int32), target_count=n); V, F = _clean(V.astype(f32), F.astype(np.int64))
            if p.sdf is not None and len(F): V = _snap(p.sdf, V, p.h, 1)
            q = Part(); q.__dict__.update(p.__dict__); q.V, q.F = V, F; q.N = norm(grad(p.sdf, V, p.h * 2)) if p.sdf is not None else _vnorm(V, F)
            from scipy.spatial import cKDTree
            j = cKDTree(p.V).query(V)[1]; q.uv = p.uv[j]; q.attr = None if p.attr is None else p.attr[j]; R = self.tex; k = np.clip((q.uv * R).astype(int), 0, R - 1); c = self.C[k[:, 1], k[:, 0]]
            for twin in ((False, True) if p.mirror else (False,)):
                out.append(self._far_verts(q, c, twin))
        return out

    def _far_verts(self, q, c, twin):
        d = self._verts(q, twin); d['col'] = np.concatenate([np.clip(np.sqrt(np.clip(c, 0, 1)) * 255 + 0.5, 0, 255), np.full((len(q.V), 1), d['mid'] * 16)], 1).astype(np.uint8); d.pop('uv'); return d

    def build(self, out, ao=True, ao_samples=40, raw=None, pack=True, q=86):
        self._mesh_parts(); cards = [p for p in self.parts if p.role == 'fluff']; self.parts = [p for p in self.parts if p.role != 'fluff']; self._unwrap()
        self.ao = None
        if ao: self._ao(ao_samples)
        self._bake()
        meshes = {}
        for p in self.parts:
            for twin in ((False, True) if p.mirror else (False,)): meshes.setdefault(p.role, []).append(self._verts(p, twin))
        for p in cards: p.uv = p.attr[:, :2]; meshes.setdefault('fluff', []).append(self._verts(p))   # see-through cards: their picture is drawn by the game, attr = (u, v, …)
        far = self._far()
        if far: meshes['body_far'] = far
        raw = raw or os.path.join(os.environ.get('RACER_TMP', '/tmp'), self.name + '-raw.glb')
        write_glb(raw, self, meshes); n = {k: sum(len(d['F']) for d in v) for k, v in meshes.items()}
        self._log('triangles', n); root = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
        if pack:
            import subprocess
            subprocess.run(['node', os.path.join(root, 'tools/pack-glb.mjs'), raw, out, f'--tex={self.tex}', f'--q={q}'], check=True, cwd=root)
            self._log('written', out)
        return n


def _area(V, F): return float(np.linalg.norm(np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]), axis=1).sum() / 2)
def _uvarea(p): a = p.uv[p.F]; return float(np.abs((a[:, 1, 0] - a[:, 0, 0]) * (a[:, 2, 1] - a[:, 0, 1]) - (a[:, 2, 0] - a[:, 0, 0]) * (a[:, 1, 1] - a[:, 0, 1])).sum() / 2)


def _vnorm(V, F):
    n = np.zeros_like(V); fn = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])
    for i in range(3): np.add.at(n, F[:, i], fn)
    return norm(n)


def _weld(V, F):
    k = np.round(V * 20000).astype(np.int64); _, first, inv = np.unique(k, axis=0, return_index=True, return_inverse=True)
    F = inv.ravel()[F]; V = V[first]; return _clean(V, F)


# ---------------------------------------------------------------------------------------------------------------------
# GLB: bones without any rest rotation, so the game can turn them about the racer's own axes
def write_glb(path, m, meshes):
    buf = bytearray(); views, accs = [], []
    def view(b, target=None):
        while len(buf) % 4: buf.append(0)
        v = {'buffer': 0, 'byteOffset': len(buf), 'byteLength': len(b)}
        if target: v['target'] = target
        buf.extend(b); views.append(v); return len(views) - 1
    def acc(a, typ, ctype, norm_=False, target=34962, mm=False):
        d = {'bufferView': view(a.tobytes(), target), 'componentType': ctype, 'count': len(a), 'type': typ}
        if norm_: d['normalized'] = True
        if mm: d['min'], d['max'] = a.min(0).tolist(), a.max(0).tolist()
        accs.append(d); return len(accs) - 1
    names = [b[0] for b in m.bones]; pos = {b[0]: b[2] for b in m.bones}
    nodes = [{'name': 'rig', 'children': [], 'extras': {'racer': m.extras}}]
    for n, par, p in m.bones: nodes.append({'name': n, 'translation': (p - (pos[par] if par else 0)).astype(float).round(5).tolist(), 'children': []})
    for n, par, p in m.bones: nodes[1 + names.index(par) if par else 0]['children'].append(1 + names.index(n))
    ibm = np.tile(np.eye(4, dtype=f32), (len(names), 1, 1))
    for i, n in enumerate(names): ibm[i, 3, :3] = -pos[n]           # column-major
    skin = {'joints': list(range(1, 1 + len(names))), 'skeleton': 0, 'inverseBindMatrices': acc(ibm.reshape(-1, 16), 'MAT4', 5126, target=None)}
    imgs, texs = [], []
    for im in (m.img_c, m.img_n):
        if im is None: continue
        b = io.BytesIO(); im.save(b, 'PNG'); imgs.append({'bufferView': view(b.getvalue()), 'mimeType': 'image/png'}); texs.append({'source': len(imgs) - 1, 'sampler': 0})
    mats = []
    def material(role):
        d = {'name': role, 'pbrMetallicRoughness': {'baseColorTexture': {'index': 0}, 'roughnessFactor': {'body': 0.6, 'face': 0.55, 'glass': 0.1}.get(role, 0.5), 'metallicFactor': 0}}
        if m.img_n is not None: d['normalTexture'] = {'index': 1}
        if role == 'face': d['occlusionTexture'] = {'index': 0, 'texCoord': 1}   # only so that the packer keeps the second UVs (= position on the face)
        if role in ('glass', 'fluff'): d['alphaMode'] = 'BLEND'
        if role == 'body_far': d = {'name': role, 'pbrMetallicRoughness': {'roughnessFactor': 0.61, 'metallicFactor': 0}}
        mats.append(d); return len(mats) - 1
    gmeshes = []
    for role, ds in meshes.items():
        off = np.cumsum([0] + [len(d['V']) for d in ds]); cat = lambda k: np.concatenate([d[k] for d in ds])
        V, N = cat('V').astype(f32), norm(cat('N')).astype(f32); F = np.concatenate([d['F'] + o for d, o in zip(ds, off)]).astype(np.uint16 if off[-1] < 65535 else np.uint32)
        at = {'POSITION': acc(V, 'VEC3', 5126, mm=True), 'NORMAL': acc(N, 'VEC3', 5126), 'JOINTS_0': acc(cat('J'), 'VEC4', 5121), 'WEIGHTS_0': acc(cat('W'), 'VEC4', 5126), 'COLOR_0': acc(cat('col'), 'VEC4', 5121, True)}
        if 'uv' in ds[0]: at['TEXCOORD_0'] = acc(cat('uv').astype(f32), 'VEC2', 5126)
        if role == 'face':
            h = pos['head']; at['TEXCOORD_1'] = acc(((V[:, :2] - h[:2]) * 0.5 + 0.5).astype(f32), 'VEC2', 5126)   # ±1 m round the head bone
        ix = {'bufferView': view(F.tobytes(), 34963), 'componentType': 5123 if F.dtype == np.uint16 else 5125, 'count': F.size, 'type': 'SCALAR'}; accs.append(ix)
        gmeshes.append({'name': role, 'primitives': [{'attributes': at, 'indices': len(accs) - 1, 'material': material(role)}]})
        nodes.append({'name': role, 'mesh': len(gmeshes) - 1, 'skin': 0});
    for n in nodes:
        if 'children' in n and not n['children']: del n['children']
    k0 = 1 + len(names)
    ex = m.extras; ex['mats'] = [x[1] for x in m.mats]; ex['matNames'] = [x[0] for x in m.mats]
    js = {'asset': {'version': '2.0', 'generator': 'dream-drift sculpt.py'}, 'scene': 0, 'scenes': [{'nodes': [0] + list(range(k0, len(nodes)))}], 'nodes': nodes, 'skins': [skin], 'meshes': gmeshes,
          'materials': mats, 'textures': texs, 'images': imgs, 'samplers': [{'magFilter': 9729, 'minFilter': 9987, 'wrapS': 33071, 'wrapT': 33071}], 'accessors': accs, 'bufferViews': views, 'buffers': [{'byteLength': len(buf)}]}
    if not texs: js.pop('textures'); js.pop('images'); js.pop('samplers')
    j = json.dumps(js, separators=(',', ':'), default=float).encode(); j += b' ' * (-len(j) % 4)
    while len(buf) % 4: buf.append(0)
    os.makedirs(os.path.dirname(os.path.abspath(path)), exist_ok=True)
    with open(path, 'wb') as f:
        f.write(struct.pack('<4sII', b'glTF', 2, 12 + 8 + len(j) + 8 + len(buf))); f.write(struct.pack('<I4s', len(j), b'JSON')); f.write(j); f.write(struct.pack('<I4s', len(buf), b'BIN\0')); f.write(buf)


def patch_extras(glb, extras):
    """change only the data (motion style, face, materials) of a finished GLB: takes a moment instead of a full build"""
    b = open(glb, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; js = json.loads(b[20:20 + n]); rest = b[20 + n:]
    r = next(x for x in js['nodes'] if x.get('name') == 'rig')['extras']['racer']; r.update(json.loads(json.dumps(extras, default=float)))
    j = json.dumps(js, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4)
    with open(glb, 'wb') as f: f.write(struct.pack('<4sII', b'glTF', 2, 20 + len(j) + len(rest))); f.write(struct.pack('<I4s', len(j), b'JSON')); f.write(j); f.write(rest)
    print('data patched:', glb)
