"""tools/blender/courses/angkor/stonework.py — masonry for the Angkor course: light meshes built from outlines, with baked shade.

Everything is in the GAME's axes (x east, y up, z south), metres; the front of a thing looks to +z. A mesh is a list of parts, each with
a KIND the stone shader (js/courses/angkor/stone.js) understands. The colour attribute carries: r ambient occlusion, g tone
(0.5 = normal, more = paler), b kind. Pack the result with tools/pack-glb.mjs.
"""
import json, math, os, struct, subprocess, sys
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.abspath(os.path.join(HERE, '../../../..'))
TMP = os.environ.get('ANGKOR_TMP', '/tmp/angkor-build'); os.makedirs(TMP, exist_ok=True)
sys.path.insert(0, os.path.join(ROOT, 'tools/blender'))
BLOCK, CARVED, TILES, LATERITE, PLAIN = 0.0, 0.25, 0.5, 0.75, 1.0   # kinds
f32 = np.float32
sin, cos, pi = math.sin, math.cos, math.pi


def rotY(a):
    c, s = cos(a), sin(a); return np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]], f32)


class M:
    def __init__(self): self.v, self.f, self.c, self.nn, self.n = [], [], [], [], 0

    def add(self, V, F, kind=BLOCK, tone=0.5, N=None):
        """N: normals of something sculpted; the flat things get theirs from their faces"""
        V = np.asarray(V, f32).reshape(-1, 3); F = np.asarray(F, np.int64)
        if not len(F): return self
        c = np.zeros((len(V), 2), f32); c[:, 0] = tone; c[:, 1] = kind
        self.v.append(V); self.f.append(F.reshape(-1, 3) + self.n); self.c.append(c); self.nn.append(np.zeros_like(V) if N is None else np.asarray(N, f32)); self.n += len(V); return self

    def put(self, o, at=(0, 0, 0), ry=0.0, s=1.0, tone=None):
        """a copy of another mesh: scaled (number or three), turned about y, moved"""
        V, F, C = o.arrays(); N = np.concatenate(o.nn); N = (N / np.asarray(s, f32)) @ rotY(ry).T; N = N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9); V = (V * np.asarray(s, f32)) @ rotY(ry).T + np.asarray(at, f32)
        if np.ndim(s) and np.prod(s) < 0: F = F[:, ::-1]
        C = C.copy()
        if tone is not None: C[:, 0] = np.clip(C[:, 0] + tone, 0, 1)
        self.nn.append(N.astype(f32)); self.v.append(V.astype(f32)); self.f.append(F + self.n); self.c.append(C); self.n += len(V); return self

    def arrays(self): return np.concatenate(self.v), np.concatenate(self.f), np.concatenate(self.c)
    def tris(self): return sum(len(f) for f in self.f)

    # ---- solids
    def loft(self, rings, kind=BLOCK, tone=0.5, top=True, bottom=False):
        """rings: [(outline (n,2) of x, z, y), …] from bottom to top, all with the same number of points, counter-clockwise from above"""
        n = len(rings[0][0]); V = []; F = []
        for o, y in rings: o = np.asarray(o, f32); V.append(np.stack([o[:, 0], np.full(n, y, f32), o[:, 1]], 1))
        for i in range(len(rings) - 1):
            a = np.arange(n); b = (a + 1) % n; p, q = i * n, (i + 1) * n
            F += [np.stack([p + a, p + b, q + a], 1), np.stack([p + b, q + b, q + a], 1)]
        V = np.concatenate(V)
        for on, i, flip in ((top, len(rings) - 1, 0), (bottom, 0, 1)):
            if on:
                F.append(ear(np.asarray(rings[i][0]), flip) + i * n)
        return self.add(V, np.concatenate(F), kind, tone)

    def box(self, c, size, kind=BLOCK, tone=0.5, ry=0.0, taper=0.0, bottom=False):
        """c: middle of the FOOT; size: x, y, z; taper: how much narrower the top is"""
        w, h, d = size; o = np.array([[-1, -1], [-1, 1], [1, 1], [1, -1]], f32) * (w / 2, d / 2)
        m = M().loft([(o, 0), (o * (1 - taper), h)], kind, tone, bottom=bottom); return self.put(m, c, ry)

    def sweep(self, prof, path, kind=BLOCK, tone=0.5, closed=False, caps=True):
        """a cross-section [(out, y), …] pushed along a level path [(x, z), …]: `out` points to the right of the way, corners are mitred.
        The section runs from the outside bottom over the top to the inside bottom"""
        P = np.asarray(path, f32); n = len(P); pr = np.asarray(prof, f32); m = len(pr); V = []
        for i in range(n):
            a = P[(i - 1) % n] if (closed or i > 0) else None; b = P[(i + 1) % n] if (closed or i < n - 1) else None
            d0 = unit(P[i] - a) if a is not None else None; d1 = unit(b - P[i]) if b is not None else None
            d0 = d1 if d0 is None else d0; d1 = d0 if d1 is None else d1
            r0, r1 = np.array([-d0[1], d0[0]]), np.array([-d1[1], d1[0]]); t = r0 + r1; t = t / max(1e-6, t @ r0)
            V.append(np.stack([P[i, 0] + pr[:, 0] * t[0], pr[:, 1], P[i, 1] + pr[:, 0] * t[1]], 1))
        F = []
        for i in range(n if closed else n - 1):
            p, q = i * m, ((i + 1) % n) * m
            for j in range(m - 1): F += [[p + j, q + j, p + j + 1], [p + j + 1, q + j, q + j + 1]]
        V = np.concatenate(V)
        if caps and not closed:
            e = ear(pr, 0)
            for i, fl in ((0, 0), (n - 1, 1)): F += (e if fl else e[:, ::-1]).__add__(i * m).tolist()
        return self.add(V, F, kind, tone)

    def lathe(self, prof, seg=16, kind=CARVED, tone=0.5, at=(0, 0, 0), petals=0, depth=0.0, top=True):
        """turned: [(radius, y), …] upwards; petals: waves round the edge (lotus rows)"""
        a = np.arange(seg) * 2 * pi / seg; k = 1 + depth * np.cos(a * petals) if petals else np.ones(seg)
        rings = [(np.stack([np.sin(a) * r * (k if petals else 1), np.cos(a) * r * (k if petals else 1)], 1), y) for r, y in prof]
        return self.put(M().loft(rings, kind, tone, top=top), at)

    def bar(self, c, size, kind=BLOCK, tone=0.5, ry=0.0, top=False):
        """a box standing against a wall: only its front, its sides and (if asked) its top. c: middle of the foot of the BACK"""
        w, h, d = size; V = np.array([[-.5, 0, 0], [-.5, 0, 1], [.5, 0, 1], [.5, 0, 0], [-.5, 1, 0], [-.5, 1, 1], [.5, 1, 1], [.5, 1, 0]], f32) * (w, h, d)
        F = [[0, 1, 5], [0, 5, 4], [1, 2, 6], [1, 6, 5], [2, 3, 7], [2, 7, 6]] + ([[4, 5, 6], [4, 6, 7]] if top else []); m = M().add(V, F, kind, tone); return self.put(m, c, ry)

    def leaf(self, at, w, h, ry=0.0, kind=CARVED, tone=0.5, t=0.35, lean=0.0, back=False):
        """an upright pointed leaf (antefix) with a ridge, looking to +z"""
        V = np.array([[-.5, 0, 0], [.5, 0, 0], [.42, .5, 0], [0, 1, -.1], [-.42, .5, 0], [0, .32, t], [0, 0, -t], [0, .55, -t]], f32) * (w, h, w)
        V[:, 2] -= lean * V[:, 1]
        F = [[0, 1, 5], [1, 2, 5], [2, 3, 5], [3, 4, 5], [4, 0, 5]] + ([[1, 0, 2], [2, 0, 4], [2, 4, 3]] if back else [])
        m = M().add(V, F, kind, tone); return self.put(m, at, ry)

    def plate(self, outline, z0, z1, kind=CARVED, tone=0.5, at=(0, 0, 0), ry=0.0):
        """an outline [(x, y)] standing upright, between z0 (back) and z1 (front)"""
        o = np.asarray(outline, f32); o = o if area(o) > 0 else o[::-1]; n = len(o); V = np.concatenate([np.c_[o, np.full(n, z0)], np.c_[o, np.full(n, z1)]]); e = ear(o * (1, -1), 0)[:, ::1]
        a = np.arange(n); b = (a + 1) % n; F = np.concatenate([np.stack([a, b, n + a], 1), np.stack([b, n + b, n + a], 1), e + n, e[:, ::-1]])
        m = M().add(V, F, kind, tone); return self.put(m, at, ry)


def unit(a): return a / max(1e-9, float(np.hypot(*a)))
def area(o): x, y = o[:, 0], o[:, 1]; return 0.5 * float(np.sum(x * np.roll(y, -1) - np.roll(x, -1) * y))


def ear(o, flip):
    """triangles of a simple polygon (x, z), facing up (+y) unless flip"""
    o = np.asarray(o, float); idx = list(range(len(o))); out = []; ccw = area(o) > 0; g = 0
    cr = lambda a, b, c: (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
    if not ccw: idx.reverse()
    while len(idx) > 3 and g < 4000:
        g += 1; done = False
        for i in range(len(idx)):
            a, b, c = idx[i - 1], idx[i], idx[(i + 1) % len(idx)]; k = cr(o[a], o[b], o[c])
            if abs(k) < 1e-9: idx.pop(i); done = True; break
            if k < 0: continue
            if any(cr(o[a], o[b], o[p]) > 1e-9 and cr(o[b], o[c], o[p]) > 1e-9 and cr(o[c], o[a], o[p]) > 1e-9 for p in idx if p not in (a, b, c)): continue
            out.append((a, b, c)); idx.pop(i); done = True; break
        if not done: break
    if len(idx) == 3: out.append(tuple(idx))
    t = np.array(out, np.int64)                      # counter-clockwise in (x, z) looks down (-y): turn it
    return t if flip else t[:, ::-1]


# ---- outlines ------------------------------------------------------------------------------------------------
REDENT = [(1.0, .40), (.90, .40), (.90, .58), (.76, .58), (.76, .76), (.58, .76), (.58, .90), (.40, .90), (.40, 1.0)]
REDENT3 = [(1.0, .5), (.84, .5), (.84, .84), (.5, .84), (.5, 1.0)]


def redent(w, porch=1.0, fine=True):
    """the plan of a Khmer tower: a square whose corners step back. porch: how far the four axes stand out. Outline as loft() wants it"""
    q = [(x * (porch if x > .99 else 1), y) for x, y in (REDENT if fine else REDENT3)]; q = [(x, y * (porch if y > .99 else 1)) for x, y in q]; o = []
    for i in range(4):
        c, s = [(1, 0), (0, 1), (-1, 0), (0, -1)][i]; o += [((x * c - y * s) * w, (x * s + y * c) * w) for x, y in q]
    return np.array(o, f32)[::-1]                    # clockwise in (x, z): faces of loft() then look outwards


def square(w, d=None): d = w if d is None else d; return np.array([[-w, -d], [-w, d], [w, d], [w, -d]], f32)


def decimate(V, F, tris):
    """fewer triangles where the surface is calm (Blender's quadric collapse)"""
    import bpy, bl
    bl.reset(); ob = bl.obj_from('d', V, F, bl.mat('m')); m = ob.modifiers.new('d', 'DECIMATE'); m.ratio = tris / len(F); m.use_collapse_triangulate = True
    me = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); v = np.empty(len(me.vertices) * 3, f32); me.vertices.foreach_get('co', v); f = np.empty(len(me.polygons) * 3, np.int64); me.loops.foreach_get('vertex_index', f)
    return v.reshape(-1, 3), f.reshape(-1, 3)


# ---- finishing -----------------------------------------------------------------------------------------------
def split_normals(V, F, C, crease=38, given=None):
    """vertices doubled along hard edges; smooth over gentle ones"""
    key = np.round(V * 2000).astype(np.int64); _, w = np.unique(key, axis=0, return_inverse=True); w = w.ravel()
    fn = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]); ar = np.linalg.norm(fn, axis=1); ok = ar > 1e-9; F, fn, ar = F[ok], fn[ok], ar[ok]; un = fn / ar[:, None]
    corner = w[F].ravel(); face = np.repeat(np.arange(len(F)), 3); order = np.argsort(corner, kind='stable'); lim = cos(math.radians(crease)); N = np.zeros((len(corner), 3))
    s = np.r_[0, np.flatnonzero(np.diff(corner[order])) + 1, len(order)]
    for a, b in zip(s[:-1], s[1:]):
        o = order[a:b]; fs = face[o]; u = un[fs]; W = (u @ u.T > lim) * ar[fs][None]; n = W @ u; N[o] = n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
    if given is not None: g = given[F].reshape(-1, 3); has = np.linalg.norm(g, axis=1) > .5; N[has] = g[has]
    P = V[F].reshape(-1, 3); Cc = C[F].reshape(-1, C.shape[1])
    k = np.c_[np.round(P * 2000), np.round(N * 60), np.round(Cc * 100)].astype(np.int64); _, first, inv = np.unique(k, axis=0, return_index=True, return_inverse=True)
    return P[first].astype(f32), inv.reshape(-1, 3), N[first].astype(f32), Cc[first].astype(f32)


def bake_ao(V, F, samples=64, dist=6.0, ground=0.0, boost=1.0, others=()):
    if os.environ.get('DRY'): return np.ones(len(V), f32)           # DRY=1: quick look at the shapes without the slow part
    """ambient occlusion per vertex with Cycles"""
    import bpy, bl
    bl.reset(); sc = bpy.context.scene
    ob = bl.obj_from('m', V[:, [0, 2, 1]] * (1, -1, 1), F, bl.mat('m'))
    for i, (v, f) in enumerate(others): keep = (v[f][:, :, 0] < .02).any(1); bl.obj_from(f'o{i}', v[:, [0, 2, 1]] * (1, -1, 1), f[keep], bl.mat('m'))
    if ground is not None:
        r = float(np.abs(V).max()) * 3; bl.obj_from('g', [(-r, -r, ground), (r, -r, ground), (r, r, ground), (-r, r, ground)], [(0, 1, 2, 3)], bl.mat('m'))
    bl.bake_ao_vertex(ob, samples=samples, distance=dist)
    a = np.empty(len(ob.data.color_attributes['AO'].data) * 4, f32); ob.data.color_attributes['AO'].data.foreach_get('color', a); a = a.reshape(-1, 4)[:, 0]
    li = np.empty(len(ob.data.loops), np.int64); ob.data.loops.foreach_get('vertex_index', li)
    s = np.bincount(li, a, len(V)); c = np.bincount(li, minlength=len(V)); return np.clip(s / np.maximum(c, 1), 0, 1) ** boost


def halve(V, F, C, NN):
    """keep what lies at x >= 0; triangles across the middle are cut there. The game adds the mirrored half (landmarks.js)"""
    X = np.c_[V, C, NN]; X = X.astype(np.float64); s = V[:, 0][F]; keep = (s >= -1e-4).all(1); cross = ~keep & (s > 1e-4).any(1); out = list(F[keep]); extra = []; n = len(X)
    for t in F[cross]:
        poly = []
        for i in range(3):
            a, b = X[t[i]], X[t[(i + 1) % 3]]
            if a[0] >= 0: poly.append(a)
            if (a[0] >= 0) != (b[0] >= 0): k = a[0] / (a[0] - b[0]); q = a + (b - a) * k; q[0] = 0; q[3:5] = a[3:5]; poly.append(q)
        for i in range(1, len(poly) - 1): extra += [poly[0], poly[i], poly[i + 1]]; out.append([n, n + 1, n + 2]); n += 3
    X = np.concatenate([X, np.array(extra)]) if extra else X; F = np.array(out, np.int64); u, inv = np.unique(F, return_inverse=True); X = X[u].astype(f32); return X[:, :3], inv.reshape(-1, 3), X[:, 3:5], X[:, 5:8]


def glb(path, nodes):
    """nodes: [(name, V, F, N, C(rgb))] → an unpacked GLB, one material"""
    buf = bytearray(); views, accs, meshes, ns = [], [], [], []
    def acc(a, typ, ct, target, norm=False, mm=False):
        while len(buf) % 4: buf.append(0)
        views.append({'buffer': 0, 'byteOffset': len(buf), 'byteLength': a.nbytes, 'target': target}); buf.extend(a.tobytes())
        d = {'bufferView': len(views) - 1, 'componentType': ct, 'count': len(a) if typ != 'SCALAR' else a.size, 'type': typ}
        if norm: d['normalized'] = True
        if mm: d['min'] = a.min(0).tolist(); d['max'] = a.max(0).tolist()
        accs.append(d); return len(accs) - 1
    for name, V, F, N, C in nodes:
        c4 = np.c_[np.clip(C, 0, 1) * 255 + .5, np.full(len(C), 255)].astype(np.uint8)
        at = {'POSITION': acc(V.astype(f32), 'VEC3', 5126, 34962, mm=True), 'NORMAL': acc(N.astype(f32), 'VEC3', 5126, 34962), 'COLOR_0': acc(c4, 'VEC4', 5121, 34962, True)}
        meshes.append({'name': name, 'primitives': [{'attributes': at, 'indices': acc(F.astype(np.uint32).ravel(), 'SCALAR', 5125, 34963), 'material': 0}]}); ns.append({'name': name, 'mesh': len(meshes) - 1})
    js = {'asset': {'version': '2.0'}, 'scene': 0, 'scenes': [{'nodes': list(range(len(ns)))}], 'nodes': ns, 'meshes': meshes, 'materials': [{'name': 'stone', 'pbrMetallicRoughness': {'metallicFactor': 0, 'roughnessFactor': 1}}],
          'accessors': accs, 'bufferViews': views, 'buffers': [{'byteLength': len(buf)}]}
    j = json.dumps(js, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4)
    while len(buf) % 4: buf.append(0)
    with open(path, 'wb') as f: f.write(struct.pack('<III', 0x46546C67, 2, 28 + len(j) + len(buf)) + struct.pack('<II', len(j), 0x4E4F534A) + j + struct.pack('<II', len(buf), 0x004E4942) + bytes(buf))


def sculpted(sdf, h, tris, kind=BLOCK, tone=.5, e=.03):
    """an SDF of tools/blender/sculpt.py as a part, with its true normals"""
    import sculpt as sc
    V, F = sc.mesh_sdf(sdf, h, tris); N = sc.grad(sdf, V, e); N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-6); return M().add(V, F, kind, tone, N)


def finish(name, parts, dist=6.0, samples=64, ground=0.0, boost=1.0, crease=38, wear=0.0, out=None, half=False):
    """parts: {node: M or (M, ratio)} → assets/courses/angkor/<name>.glb. ratio < 1: simplified by meshoptimizer afterwards (own file run)"""
    nodes = []
    for nm, m in parts.items():
        V, F, C = m.arrays(); NN = np.concatenate(m.nn); full = (V, F)
        if half: V, F, C, NN = halve(V, F, C, NN)
        V, F, N, C = split_normals(V, F, C, crease, NN)
        if wear:   # nothing at Angkor is straight any more: shift every point a little, the same for all copies of one place
            q = np.round(V * 50) / 50; h = lambda s: (np.sin(q @ np.array([12.9898, 78.233, 37.719]) * 0.37 + s) * 43758.5453) % 1 - .5
            V = V + (np.stack([h(1.), h(2.) * .6, h(3.)], 1) * wear).astype(f32)
        ao = bake_ao(V, F, samples, dist, ground, boost=boost, others=[full] if half else ()); nodes.append((nm, V, F, N, np.c_[ao, C])); print(f'{name}/{nm}: {len(F)} triangles, {len(V)} vertices, ao {ao.mean():.2f}', flush=True)
    raw = f'{TMP}/{name}.glb'; glb(raw, nodes); dst = out or f'{ROOT}/assets/courses/angkor/{name}.glb'
    subprocess.run(['node', f'{ROOT}/tools/pack-glb.mjs', raw, dst], check=True); return dst
