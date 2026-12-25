"""tools/blender/courses/bokor/masonry.py — walls with real openings, roofs, turned and stepped shapes for the landmarks of Bokor.
Axes of the game: x along the front, y up, +z towards the viewer, metres. Every corner carries a tint and the number of a surface
(stone_c.webp, see textures.py; plaster and pierced change places: js/courses/bokor/stone.js says why); js/courses/bokor/stone.js puts the picture on by position, so there are no texture coordinates.
save() bakes ambient shade into the corners (rays against the model and the ground) and writes a GLB with one mesh per node.
"""
import json, math, struct
import numpy as np

CELLS = ['pierced', 'rubble', 'blocks', 'scales', 'concrete', 'sandstone', 'ruin', 'render', 'plaster', 'paving', 'carved', 'planks', 'glass', 'smooth']
def lin(h):
    c = np.array([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]); return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
def Ry(a): c, s = math.cos(a), math.sin(a); m = np.eye(4); m[0, 0] = c; m[0, 2] = s; m[2, 0] = -s; m[2, 2] = c; return m
def T(x=0, y=0, z=0, s=1): m = np.eye(4) * s; m[3, 3] = 1; m[:3, 3] = (x, y, z); return m


class Build:
    def __init__(self, fine=2.4): self.tri, self.nrm, self.col, self.lay = [], [], [], []; self.m = [np.eye(4)]; self.fine = fine; self.gain = 1.0
    # --- where: with b.at(x, y, z, turn) as _:
    def at(self, x=0, y=0, z=0, ry=0, s=1, flip=False, rx=0, rz=0):
        b = self; X, Z = np.eye(4), np.eye(4); X[1:3, 1:3] = [[math.cos(rx), -math.sin(rx)], [math.sin(rx), math.cos(rx)]]; Z[:2, :2] = [[math.cos(rz), -math.sin(rz)], [math.sin(rz), math.cos(rz)]]; M = b.m[-1] @ T(x, y, z, s) @ Ry(ry) @ X @ Z @ (np.diag([-1., 1, 1, 1]) if flip else np.eye(4))
        class C:
            def __enter__(c): b.m.append(M); return b
            def __exit__(c, *a): b.m.pop()
        return C()

    def face(self, pts, c, l, n=None):
        """a flat convex face, corners anticlockwise seen from outside; n: normals per corner for round things"""
        M = self.m[-1]; P = np.asarray(pts, float) @ M[:3, :3].T + M[:3, 3]; mir = np.linalg.det(M[:3, :3]) < 0
        if n is not None: n = np.asarray(n, float) @ M[:3, :3].T
        if mir: P = P[::-1]; n = n[::-1] if n is not None else None
        if n is None:
            q = np.zeros(3)
            for i in range(len(P)): q += np.cross(P[i], P[(i + 1) % len(P)])
            n = np.tile(q / max(np.linalg.norm(q), 1e-12), (len(P), 1))
        c = (lin(c) if isinstance(c, str) else np.asarray(c)) * self.gain; l = CELLS.index(l)
        for i in range(1, len(P) - 1): self.tri.append(P[[0, i, i + 1]]); self.nrm.append(n[[0, i, i + 1]]); self.col.append(c); self.lay.append(l)

    def quad(self, a, b, c, d, col, l, fine=None):
        """a rectangle-like face, cut into pieces so that the shade can change along it"""
        a, b, c, d = (np.asarray(p, float) for p in (a, b, c, d)); f = fine or self.fine
        nu = max(1, math.ceil(max(np.linalg.norm(b - a), np.linalg.norm(c - d)) / f)); nv = max(1, math.ceil(max(np.linalg.norm(d - a), np.linalg.norm(c - b)) / f)); g = lambda u, v: (a * (1 - u) + b * u) * (1 - v) + (d * (1 - u) + c * u) * v
        for i in range(nu):
            for j in range(nv): self.face([g(i / nu, j / nv), g((i + 1) / nu, j / nv), g((i + 1) / nu, (j + 1) / nv), g(i / nu, (j + 1) / nv)], col, l)

    def box(self, x0, x1, y0, y1, z0, z1, c, l, skip='', top=None):
        """skip: letters of faces to leave out: l r b t k(back) f(front); top: another colour for the upper face"""
        p = lambda x, y, z: (x, y, z); q = self.quad
        if 'f' not in skip: q(p(x0, y0, z1), p(x1, y0, z1), p(x1, y1, z1), p(x0, y1, z1), c, l)
        if 'k' not in skip: q(p(x1, y0, z0), p(x0, y0, z0), p(x0, y1, z0), p(x1, y1, z0), c, l)
        if 'r' not in skip: q(p(x1, y0, z1), p(x1, y0, z0), p(x1, y1, z0), p(x1, y1, z1), c, l)
        if 'l' not in skip: q(p(x0, y0, z0), p(x0, y0, z1), p(x0, y1, z1), p(x0, y1, z0), c, l)
        if 't' not in skip: q(p(x0, y1, z1), p(x1, y1, z1), p(x1, y1, z0), p(x0, y1, z0), top or c, l)
        if 'b' not in skip: q(p(x0, y0, z0), p(x1, y0, z0), p(x1, y0, z1), p(x0, y0, z1), c, l)

    def plan(self, pts, y0, y1, c, l, top=True, bottom=False, topc=None, grow=0.0, close=True):
        """walls over a plan [(x, z), …] going round clockwise seen from above (so that they face out); grow: how much wider at the top"""
        n = len(pts); P = np.asarray(pts, float); Q = offset(P, grow) if grow else P
        for i in range(n if close else n - 1): j = (i + 1) % n; self.quad((P[i][0], y0, P[i][1]), (P[j][0], y0, P[j][1]), (Q[j][0], y1, Q[j][1]), (Q[i][0], y1, Q[i][1]), c, l)
        if top: self.face([(p[0], y1, p[1]) for p in Q], topc or c, l)
        if bottom: self.face([(p[0], y0, p[1]) for p in P[::-1]], c, l)

    def sweep(self, pts, prof, c, l, top=True):
        """mouldings round a closed plan: prof = [(outwards, y[, colour[, surface]]), …] from the bottom up"""
        P = np.asarray(pts, float); n = len(P); R = [(offset(P, q[0]), q[1], q[2] if len(q) > 2 else c, q[3] if len(q) > 3 else l) for q in prof]
        for (A, ya, _, _), (B, yb, cc, ll) in zip(R, R[1:]):
            for i in range(n): j = (i + 1) % n; self.quad((A[i][0], ya, A[i][1]), (A[j][0], ya, A[j][1]), (B[j][0], yb, B[j][1]), (B[i][0], yb, B[i][1]), cc, ll)
        if top: self.face([(p[0], R[-1][1], p[1]) for p in R[-1][0]], R[-1][2], R[-1][3])

    def lathe(self, prof, c, l, seg=16, x=0, z=0, turn=0.0, smooth=True, arc=1.0):
        """turned round the y axis: prof = [(radius, y[, colour]), …] from the bottom up"""
        a = [2 * math.pi * arc * i / seg + turn for i in range(seg + 1)]
        for (r0, y0, *_), (r1, y1, *k) in zip(prof, prof[1:]):
            s = np.array([y1 - y0, r0 - r1]); s = s / max(np.hypot(*s), 1e-9)
            for i in range(seg):
                v = [(r0, y0, a[i + 1]), (r0, y0, a[i]), (r1, y1, a[i]), (r1, y1, a[i + 1])]; p = [(x + r * math.sin(t), y, z + r * math.cos(t)) for r, y, t in v]; n = [(math.sin(t) * s[0], s[1], math.cos(t) * s[0]) for r, y, t in v]
                p, n = p[::-1], n[::-1]
                if r0 < 1e-6: p, n = p[:2] + p[2:3], n[:2] + n[2:3]
                elif r1 < 1e-6: p, n = p[1:], n[1:]
                self.face(p, k[0] if k else c, l, n if smooth else None)

    def tube(self, pts, r, c, l, seg=6):
        """a bent pole; r: one radius or one per point"""
        P = np.asarray(pts, float); R = np.broadcast_to(r, len(P)); up = np.array([0., 0, 1]); rings = []
        for i in range(len(P)):
            t = P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]; t /= np.linalg.norm(t); u = np.cross(up if abs(t @ up) < .9 else np.array([1., 0, 0]), t); u /= np.linalg.norm(u); v = np.cross(t, u); rings.append([(P[i] + R[i] * (u * math.cos(a) + v * math.sin(a)), u * math.cos(a) + v * math.sin(a)) for a in np.arange(seg + 1) * 2 * math.pi / seg])
        for A, B in zip(rings, rings[1:]):
            for i in range(seg): self.face([A[i][0], A[i + 1][0], B[i + 1][0], B[i][0]], c, l, [A[i][1], A[i + 1][1], B[i + 1][1], B[i][1]])
        self.face([p for p, _ in rings[-1][:-1]], c, l)

    def slab(self, w, d, h, c, l, r, n=8, ch=.12, top=None):
        """a bed of stone: an irregular flat block, w x d and h thick, standing on y = 0; r: random numbers"""
        a = np.sort((np.arange(n) + r.uniform(-.32, .32, n)) / n * 2 * math.pi)[::-1] + .4; e = 3.4; P = [(w / 2 * np.sign(math.cos(t)) * abs(math.cos(t)) ** (2 / e) * r.uniform(.88, 1.06), d / 2 * np.sign(math.sin(t)) * abs(math.sin(t)) ** (2 / e) * r.uniform(.84, 1.06)) for t in a]; ch = min(ch, h * .3)
        self.sweep(P, [(-ch * .8, 0), (ch * .2, h * .45), (0, h - ch), (-ch * 1.5, h)], c, l, top=False); self.face([(x, h, z) for x, z in offset(P, -ch * 1.5)], top or c, l)

    def beam(self, a, b, w, h, c, l, w1=None, h1=None):
        """a square timber or leg from a to b"""
        a, b = np.asarray(a, float), np.asarray(b, float); t = b - a; t /= np.linalg.norm(t); up = np.array([0., 1, 0]) if abs(t[1]) < .9 else np.array([1., 0, 0]); u = np.cross(up, t); u /= np.linalg.norm(u); v = np.cross(t, u); w1, h1 = w1 or w, h1 or h
        A = [a + u * w * s + v * h * q for s, q in ((-.5, -.5), (.5, -.5), (.5, .5), (-.5, .5))]; B = [b + u * w1 * s + v * h1 * q for s, q in ((-.5, -.5), (.5, -.5), (.5, .5), (-.5, .5))]
        for i in range(4): j = (i + 1) % 4; self.quad(A[i], A[j], B[j], B[i], c, l, 5)
        self.face(A[::-1], c, l); self.face(B, c, l)

    # --- a wall in the plane z = 0 of the current place, seen from +z, with openings
    def wall(self, x0, x1, y0, y1, c, l, holes=()):
        """holes: dicts from hole(); the wall is cut into cells round them"""
        xs = sorted({x0, x1, *[h['x0'] for h in holes], *[h['x1'] for h in holes]}); ys = sorted({y0, y1, *[h['y0'] for h in holes], *[h['y1'] for h in holes]})
        for xa, xb in zip(xs, xs[1:]):
            for ya, yb in zip(ys, ys[1:]):
                mx, my = (xa + xb) / 2, (ya + yb) / 2
                if not any(h['x0'] < mx < h['x1'] and h['y0'] < my < h['y1'] for h in holes): self.quad((xa, ya, 0), (xb, ya, 0), (xb, yb, 0), (xa, yb, 0), c, l)
        for h in holes: h['make'](self, h, c, l)


def hole(cx, w, y0, y1, make, **k): return dict(x0=cx - w / 2, x1=cx + w / 2, y0=y0, y1=y1, make=make, **k)

def reveal(b, h, d, c, l, back=None, arch=False, trim=None, seg=8, tw=0.14, tp=0.07, tl=None):
    """the sides of an opening d deep, a flat back (colour, surface), a raised frame trim; arch: round top"""
    x0, x1, y0, y1 = h['x0'], h['x1'], h['y0'], h['y1']; tl = tl or l
    if arch:
        r = (x1 - x0) / 2; cx = (x0 + x1) / 2; ys = y1 - r; A = [(cx + r * math.cos(t), ys + r * math.sin(t)) for t in np.linspace(0, math.pi, seg + 1)]
        for (xa, ya), (xb, yb) in zip(A, A[1:]): b.face([(xb, yb, 0), (xa, ya, 0), (xa, y1, 0), (xb, y1, 0)], c, l)
        out = [(x0, y0), (x1, y0)] + A
    else: out = [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]
    n = len(out)
    for i in range(n): p, q = out[i], out[(i + 1) % n]; (np.hypot(p[0] - q[0], p[1] - q[1]) > 1e-6) and b.face([(q[0], q[1], 0), (q[0], q[1], -d), (p[0], p[1], -d), (p[0], p[1], 0)], c, l)  # they look INTO the opening
    if back: b.face([(p[0], p[1], -d) for p in out], *back)
    if trim:
        P = np.array(out); m = P.mean(0); O = np.array([p + np.sign(p - m) * tw if not arch else p + (np.array([0, 0]) if i < 2 else (p - [cx, ys]) / r * tw) + (np.array([(-1 if i == 0 else 1) * tw, 0]) if i < 2 else 0) for i, p in enumerate(P)])
        for i in range(n):
            if arch and i == 0: continue
            p, q, u, v = P[i], P[(i + 1) % n], O[i], O[(i + 1) % n]
            if np.hypot(*(p - q)) < 1e-6: continue
            b.face([(p[0], p[1], tp), (u[0], u[1], tp), (v[0], v[1], tp), (q[0], q[1], tp)], trim, tl); b.face([(u[0], u[1], 0), (v[0], v[1], 0), (v[0], v[1], tp), (u[0], u[1], tp)], trim, tl); b.face([(q[0], q[1], 0), (p[0], p[1], 0), (p[0], p[1], tp), (q[0], q[1], tp)], trim, tl)


def offset(P, d):
    """a closed plan (clockwise from above, x right, z towards you) moved outwards by d"""
    P = np.asarray(P, float); n = len(P); out = []
    for i in range(n):
        a, b, c = P[i - 1], P[i], P[(i + 1) % n]; e0, e1 = b - a, c - b; e0 /= np.linalg.norm(e0); e1 /= np.linalg.norm(e1); n0, n1 = np.array([-e0[1], e0[0]]), np.array([-e1[1], e1[0]]); m = n0 + n1; m = m / max(m @ m, 1e-6) * 2; out.append(b + m * d)
    return np.array(out)

def rect(x0, x1, z0, z1): return [(x0, z1), (x1, z1), (x1, z0), (x0, z0)]
def redent(hx, hz, s, steps=2):
    """a rectangle whose corners step back in small squares, like a temple plinth"""
    q = []
    for sx, sz in ((1, 1), (1, -1), (-1, -1), (-1, 1)):
        c = []
        for i in range(steps + 1): c += [(hx - s * (steps - i), hz - s * i), (hx - s * (steps - i), hz - s * (i + 1))] if i < steps else [(hx, hz - s * steps)]
        c = [(x * sx, z * sz) for x, z in c]; q += c if sx * sz > 0 else c[::-1]
    return q
def ngon(r, n, x=0, z=0, turn=0.0): return [(x + r * math.sin(2 * math.pi * i / n + turn), z + r * math.cos(2 * math.pi * i / n + turn)) for i in range(n)]


def cull(b, see):
    """leave out faces nobody can see: see(middle, normal) → bool"""
    k = [i for i, (t, n) in enumerate(zip(b.tri, b.nrm)) if see(np.mean(t, 0), np.mean(n, 0))]; b.tri, b.nrm, b.col, b.lay = ([q[i] for i in k] for q in (b.tri, b.nrm, b.col, b.lay)); return b


def shade(b, rays=56, dist=5.0, ground=True, floor=0.0):
    """how open every corner is to the sky, 0…1; the sample sits a little inside its own face, so nothing leaks through joints"""
    import bpy # (brings mathutils along)
    from mathutils.bvhtree import BVHTree
    from mathutils import Vector
    P = np.array(b.tri); N = np.array(b.nrm); n = len(P); V = P.reshape(-1, 3); F = np.arange(n * 3).reshape(-1, 3); e = V.max(0) - V.min(0)
    if ground: g = 60 + e.max(); o = len(V); V = np.vstack([V, [(-g, floor, g), (g, floor, g), (g, floor, -g), (-g, floor, -g)]]); F = np.vstack([F, [(o, o + 1, o + 2), (o, o + 2, o + 3)]])
    bvh = BVHTree.FromPolygons(V.tolist(), F.tolist(), epsilon=0.0); r = np.random.default_rng(5); i = np.arange(rays) + .5; ph = np.arccos(np.sqrt(1 - i / rays)); th = math.pi * (1 + 5 ** .5) * i; D = np.stack([np.cos(th) * np.sin(ph), np.sin(th) * np.sin(ph), np.cos(ph)], 1); out = np.zeros(n * 3); memo = {}
    fn = np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0]); fn /= np.maximum(np.linalg.norm(fn, axis=1, keepdims=True), 1e-12); mid = P.mean(1)
    for t in range(n):
        for k in range(3):
            p = P[t, k]; key = (tuple(np.round(p, 2)), tuple(np.round(fn[t], 1)), tuple(np.round(mid[t] - p, 0)))
            if key in memo: out[t * 3 + k] = memo[key]; continue
            to = mid[t] - p; L = np.linalg.norm(to); q = p + to * min(.18, .22 / max(L, 1e-6)) + fn[t] * .025; z = fn[t]; x = np.cross((0, 1, 0) if abs(z[1]) < .9 else (1, 0, 0), z); x /= np.linalg.norm(x); y = np.cross(z, x); s = 0; Q = Vector(q)
            for d in D @ np.stack([x, y, z]): hit = bvh.ray_cast(Q, Vector(d), dist); s += 1 if hit[0] is None else (hit[3] / dist) ** 1.0 * .8
            memo[key] = out[t * 3 + k] = s / rays
    return out.reshape(-1, 3)


def save(path, nodes, rays=56, dist=5.0, floor=0.0, ground=True, deep=0.86):
    """nodes: {name: Build}. Tints are stored as square roots (dark tones keep their steps); alpha = surface number / 16"""
    buf = bytearray(); views, accs, meshes, ns = [], [], [], []
    def acc(a, typ, ct, t=34962, **k):
        while len(buf) % 4: buf.append(0)
        views.append({'buffer': 0, 'byteOffset': len(buf), 'byteLength': a.nbytes, 'target': t}); buf.extend(a.tobytes()); accs.append({'bufferView': len(views) - 1, 'componentType': ct, 'count': a.size if typ == 'SCALAR' else len(a), 'type': typ, **k}); return len(accs) - 1
    for name, b in nodes.items():
        P, N = np.array(b.tri).reshape(-1, 3).astype(np.float32), np.array(b.nrm).reshape(-1, 3).astype(np.float32); a = shade(b, rays, dist, ground, floor) if rays else np.ones((len(b.tri), 3)); a = 1 - (1 - np.clip(a * 1.12, 0, 1)) * deep
        c = np.repeat(np.array(b.col)[:, None], 3, 1) * a[..., None] ** 1.15; C = np.concatenate([np.sqrt(np.clip(c, 0, 1)), np.repeat(np.array(b.lay)[:, None, None], 3, 1) / 16], -1).reshape(-1, 4); C = np.round(C * 255).astype(np.uint8)
        key = np.concatenate([np.round(P * 500), np.round(N * 60), C], 1); _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); P, N, C = P[first], N[first], C[first]; I = inv.ravel().astype(np.uint32)
        at = {'POSITION': acc(P, 'VEC3', 5126, min=P.min(0).tolist(), max=P.max(0).tolist()), 'NORMAL': acc(N, 'VEC3', 5126), 'COLOR_0': acc(C, 'VEC4', 5121, normalized=True)}
        meshes.append({'primitives': [{'attributes': at, 'indices': acc(I, 'SCALAR', 5125, 34963), 'material': 0}]}); ns.append({'name': name, 'mesh': len(meshes) - 1}); print(f'  {name}: {len(b.tri)} triangles, {len(P)} corners')
    js = {'asset': {'version': '2.0'}, 'scene': 0, 'scenes': [{'nodes': list(range(len(ns)))}], 'nodes': ns, 'meshes': meshes, 'materials': [{'name': 'stone', 'pbrMetallicRoughness': {'roughnessFactor': .9, 'metallicFactor': 0}}], 'accessors': accs, 'bufferViews': views, 'buffers': [{'byteLength': len(buf)}]}
    j = json.dumps(js, default=float).encode(); j += b' ' * (-len(j) % 4)
    while len(buf) % 4: buf.append(0)
    open(path, 'wb').write(struct.pack('<4sII', b'glTF', 2, 28 + len(j) + len(buf)) + struct.pack('<I4s', len(j), b'JSON') + j + struct.pack('<I4s', len(buf), b'BIN\0') + buf)
