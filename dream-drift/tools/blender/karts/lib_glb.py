"""tools/blender/karts/lib_glb.py — the kart kit, part 3: from the collected parts to arrays (UV packing, far version) and the GLB file.

The GLB: one skinned mesh `near` (everything opaque), one `glass`, one `far`; the bones root, pivot.XX › wheel.XX, arm.XX, spring.XX,
steerBase › steer and whatever Kart.bone() added; empties exhaust.*, seat.*, … Every vertex carries _MAT = (roughness, metalness,
clear coat, effect class / 8) for js/race/racers/paint.js; COLOR_0 = square root of (colour × ambient occlusion) for the untextured finishes."""
import json, struct, io, math
import numpy as np
import bpy, bmesh
from mathutils import Matrix, Vector
import bl
import lib
from mathutils.bvhtree import BVHTree


class Assembly: pass


def finish_of(o, i):
    m = o.data.materials[i] if o.data.materials else None
    return lib.FINISH.get(m.name) if m else None


def _tex_mask(o):
    t = [bool((lib.FINISH.get(m.name) or {}).get('tex')) for m in o.data.materials] or [False]
    mi = np.zeros(len(o.data.polygons), int); o.data.polygons.foreach_get('material_index', mi)
    return np.array(t)[np.clip(mi, 0, len(t) - 1)]


def _bisect_half(o):
    bm = bmesh.new(); bm.from_mesh(o.data)
    bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, 0), plane_no=(-1, 0, 0), clear_outer=True, dist=1e-4)
    for v in bm.verts:
        if abs(v.co.x) < 3e-4: v.co.x = 0
    bm.to_mesh(o.data); bm.free(); o.data.update()


def _unwrap(o, density):
    """UVs in metres × density for the textured faces"""
    me = o.data; tex = _tex_mask(o)
    own = o.get('uv') == 'own'
    if not me.uv_layers: me.uv_layers.new(name='UVMap')
    if not tex.any(): return
    if not own:
        bl.active(o); bpy.ops.object.mode_set(mode='EDIT')
        bpy.ops.mesh.select_all(action='DESELECT'); bpy.ops.object.mode_set(mode='OBJECT')
        me.polygons.foreach_set('select', tex); me.update()
        bpy.ops.object.mode_set(mode='EDIT')
        bpy.ops.uv.smart_project(angle_limit=math.radians(o.get('uvangle', 58)), island_margin=0.0, area_weight=0.3)
        bpy.ops.object.mode_set(mode='OBJECT')
        # back to metres
        uv = np.zeros(len(me.loops) * 2); me.uv_layers.active.data.foreach_get('uv', uv); uv = uv.reshape(-1, 2)
        A3 = A2 = 0
        for p in me.polygons:
            if not tex[p.index]: continue
            q = uv[p.loop_start:p.loop_start + p.loop_total]; x, y = q.T
            A2 += abs((x * np.roll(y, -1) - y * np.roll(x, -1)).sum()) / 2; A3 += p.area
        uv *= math.sqrt(A3 / max(A2, 1e-12)); me.uv_layers.active.data.foreach_set('uv', uv.ravel())
    if density != 1:
        uv = np.zeros(len(me.loops) * 2); me.uv_layers.active.data.foreach_get('uv', uv); me.uv_layers.active.data.foreach_set('uv', uv * density)


def _arrays(o):
    """triangulated corner arrays of an evaluated object"""
    me = o.data; me.calc_loop_triangles(); T = me.loop_triangles; n = len(T)
    lo = np.zeros(n * 3, int); T.foreach_get('loops', lo)
    mi = np.zeros(n, int); T.foreach_get('material_index', mi)
    pi = np.zeros(n, int); T.foreach_get('polygon_index', pi)
    co = np.zeros(len(me.vertices) * 3); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3)
    lv = np.zeros(len(me.loops), int); me.loops.foreach_get('vertex_index', lv)
    nr = np.zeros(len(me.loops) * 3); me.corner_normals.foreach_get('vector', nr); nr = nr.reshape(-1, 3)
    uv = np.zeros(len(me.loops) * 2)
    if me.uv_layers: me.uv_layers.active.data.foreach_get('uv', uv)
    uv = uv.reshape(-1, 2)
    at = me.attributes.get('metric'); mt = np.zeros((len(me.loops), 2))
    if at:
        b = np.zeros(len(me.loops) * 2); at.data.foreach_get('vector', b); mt = b.reshape(-1, 2)
    F = [finish_of(o, i) or lib.FINISH[lib.M('plastic').name] for i in range(max(1, len(o.data.materials)))]
    mi = np.clip(mi, 0, len(F) - 1)
    return dict(P=co[lv[lo]], N=nr[lo], uv=uv[lo], metric=mt[lo], mat=np.repeat(mi, 3), finishes=F, tris=n, poly=pi)


def _smooth(o, angle):
    me = o.data; me.shade_smooth()
    bm = bmesh.new(); bm.from_mesh(me); rd = bm.faces.layers.int.get('round'); soft, rnd = math.radians(angle), math.radians(76)
    for e in bm.edges:
        f = e.link_faces
        e.smooth = len(f) == 2 and e.calc_face_angle(0) < (rnd if rd and f[0][rd] and f[1][rd] else soft)
    bm.to_mesh(me); bm.free()
    md = o.modifiers.new('wn', 'WEIGHTED_NORMAL'); md.keep_sharp = True; md.weight = 50; md.mode = 'FACE_AREA_WITH_ANGLE'
    bl.active(o); bpy.ops.object.modifier_apply(modifier=md.name)


def _cull(k, rays=44):
    """throw away faces nobody can ever see: the ones buried in other parts, inside closed shells, or facing the road. Moving parts are only
    hidden by what moves with them. Saves triangles, texture space and file size"""
    i = np.arange(rays) + 0.5; ph = np.arccos(1 - i / rays); th = np.pi * (1 + 5 ** 0.5) * i
    hemi = np.c_[np.cos(th) * np.sin(ph), np.sin(th) * np.sin(ph), np.cos(ph)]
    fixed = lambda b: b in ('root', 'steerBase')
    group = lambda p, bone: 'fixed' if fixed(bone) else 'wheel' + bone[-2:] if bone.startswith('wheel') else p.name
    tris = {}; H = Matrix.Diagonal((-1, 1, 1, 1))
    for p in k.parts:
        me = p.ob.data; gl = [(lib.FINISH.get(m.name) or {}).get('alpha', 1) < 1 for m in me.materials] or [False]
        fs = [f for f in me.polygons if not gl[min(f.material_index, len(gl) - 1)]]
        for m, bone in p.copies:
            for q in ((m, m @ H) if p.sym else (m,)):
                vs, ts = tris.setdefault(group(p, bone), ([], [])); b = len(vs); vs += [q @ v.co for v in me.vertices]; ts += [tuple(b + v for v in f.vertices) for f in fs]
    trees = {g: BVHTree.FromPolygons(*t) for g, t in tris.items() if t[1]}; n0 = n1 = 0
    for p in k.parts:
        me = p.ob.data; gl = [(lib.FINISH.get(m.name) or {}).get('alpha', 1) < 1 for m in me.materials] or [False]; hide = []
        for f in me.polygons:
            if gl[min(f.material_index, len(gl) - 1)]: continue
            vs = [me.vertices[v].co for v in f.vertices]; c = sum(vs, Vector()) / len(vs); L = max((v - c).length for v in vs)
            pts = [c]; e = min(0.15, 0.012 / max(L, 1e-6)); steps = max(1, int(L / 0.045))
            for a_, b_ in zip(vs, vs[1:] + vs[:1]):
                w = (b_ - a_).length; m_ = max(1, int(w / 0.06))
                for q in range(m_): r = a_.lerp(b_, q / m_); pts += [r.lerp(c, max(e, s / steps)) for s in range(steps)]
            seen = False
            for m, bone in p.copies:
                t = trees[group(p, bone)]; m3 = m.to_3x3(); n = (m3.inverted().transposed() @ f.normal).normalized()
                if n.length < 0.5: seen = True; break
                u = n.orthogonal().normalized(); w = n.cross(u); up = group(p, bone) == 'fixed'
                D = [u * float(x) + w * float(y) + n * float(z) for x, y, z in hemi]; D = [d for d in D if not up or d.y > -0.35]
                for q in pts:
                    q = m @ q + n * 0.0015
                    if any(t.ray_cast(q, d, 6)[0] is None for d in D): seen = True; break
                if seen: break
            if not seen: hide.append(f.index)
        n0 += len(me.polygons) * len(p.copies); n1 += len(hide) * len(p.copies)
        if hide:
            bm = bmesh.new(); bm.from_mesh(me); bm.faces.ensure_lookup_table(); bmesh.ops.delete(bm, geom=[bm.faces[i] for i in hide], context='FACES'); bm.to_mesh(me); bm.free(); me.update()
    k.parts = [p for p in k.parts if len(p.ob.data.polygons)]
    print(f'{k.id}: {n1} of {n0} faces are never seen')


def assemble(k, tex, margin, far_budget=2400):
    A = Assembly(); A.table = []; A.near = []; A.far = []
    for p in k.parts:
        o = p.ob; bl.apply_all(o)
        if p.sym: _bisect_half(o)
    _cull(k)
    for p in k.parts: _unwrap(p.ob, p.density)
    # ---- pack all islands of all textured faces into one square. The last quad is the white texel of the untextured finishes
    vs, fs, uvs, owner = [], [], [], []
    for i, p in enumerate(k.parts):
        me = p.ob.data; tx = _tex_mask(p.ob); uv = me.uv_layers.active.data
        for f in me.polygons:
            if not tx[f.index]: continue
            b = len(vs); vs += [tuple(me.vertices[v].co) for v in f.vertices]; fs.append(tuple(range(b, b + f.loop_total)))
            for l in f.loop_indices: uvs.append((uv[l].uv[0] + i * 200, uv[l].uv[1])); owner.append((i, l))
    b = len(vs); s = 0.012; vs += [(0, 0, 0), (s, 0, 0), (s, s, 0), (0, s, 0)]; fs.append((b, b + 1, b + 2, b + 3)); uvs += [(-50, 0), (-50 + s, 0), (-50 + s, s), (-50, s)]
    J = bl.obj_from('pack', vs, fs); lay = J.data.uv_layers.new(name='UVMap')
    lay.data.foreach_set('uv', np.array(uvs, dtype=float).ravel())
    # weld corners that share position and UV so that islands stay whole
    bm = bmesh.new(); bm.from_mesh(J.data); bm.faces.layers.int.new('fi'); fi = bm.faces.layers.int['fi']
    for i, f in enumerate(bm.faces): f[fi] = i
    bl_uv = bm.loops.layers.uv.active; key = {}; tgt = {}
    for f in bm.faces:
        for l in f.loops:
            q = (tuple(round(c, 4) for c in l.vert.co), tuple(round(c, 4) for c in l[bl_uv].uv))
            if q in key and key[q] is not l.vert: tgt[l.vert] = key[q]
            else: key[q] = l.vert
    bmesh.ops.weld_verts(bm, targetmap=tgt)
    bm.to_mesh(J.data); bm.free()
    bl.active(J); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT')
    bpy.ops.uv.pack_islands(rotate=True, rotate_method='ANY', scale=True, merge_overlap=True, margin_method='FRACTION', margin=margin, shape_method='CONCAVE')
    bpy.ops.object.mode_set(mode='OBJECT')
    me = J.data; at = me.attributes['fi']; lay = me.uv_layers.active
    # read back: welded faces that vanished are degenerate anyway
    start = np.cumsum([0] + [len(f) for f in fs]); out = np.zeros((len(uvs), 2)); area = 0
    for f in me.polygons:
        i = at.data[f.index].value; q = [tuple(lay.data[l].uv) for l in f.loop_indices]
        if len(q) == len(fs[i]): out[start[i]:start[i] + len(q)] = q
        x, y = np.array(q).T; area += abs((x * np.roll(y, -1) - y * np.roll(x, -1)).sum()) / 2
    white = out[-4:].mean(0)
    A.px_per_m = tex * np.linalg.norm(out[-3] - out[-4]) / s; A.white = white
    print(f'{k.id}: {len(fs)} textured faces, {A.px_per_m:.0f} texels per metre')
    bpy.data.objects.remove(J, do_unlink=True)
    for p in k.parts:
        me = p.ob.data; n = len(me.loops); u = np.zeros(n * 2); me.uv_layers.active.data.foreach_get('uv', u)
        a = me.attributes.new('metric', 'FLOAT2', 'CORNER'); a.data.foreach_set('vector', u / p.density)
        me.uv_layers.active.data.foreach_set('uv', np.tile(white, n))
    for (i, l), uv in zip(owner, out[:-4]): k.parts[i].ob.data.uv_layers.active.data[l].uv = uv
    # ---- near and far arrays, every copy of every part
    halves = []
    for p in k.parts:
        o = p.ob; halves.append(len(o.data.polygons))
        if p.sym:
            md = o.modifiers.new('m', 'MIRROR'); md.use_axis = (True, False, False); md.use_mirror_merge = True; md.merge_threshold = 5e-4
            bl.active(o); bpy.ops.object.modifier_apply(modifier=md.name)
    # the far version: p.far is a wish (share of the triangles); all wishes are scaled together until the kart fits the budget
    want = [(bl.tris(p.ob) * len(p.copies), p.far) for p in k.parts]; s = 1.0
    while sum(max(n * min(1, f * s), 8) if f else 0 for n, f in want) > far_budget * 0.97: s *= 0.98
    for i, p in enumerate(k.parts):
        o = p.ob; half = halves[i]; far = lib.copy(o) if p.far else None
        _smooth(o, p.angle); a = _arrays(o); a['canon'] = np.repeat(a['poly'] < half, 3)
        b = None
        if far:
            if p.far * s < 1: lib.decimate(far, max(p.far * s, 0.02))
            _smooth(far, max(50, p.angle)); b = _arrays(far); b['canon'] = np.ones(b['tris'] * 3, bool)
            bpy.data.objects.remove(far, do_unlink=True)
        A.table.append(dict(name=p.name, near=a['tris'] * len(p.copies), far=(b['tris'] * len(p.copies) if b else 0)))
        for c, (m, bone) in enumerate(p.copies):
            for src, dst in ((a, A.near), (b, A.far)):
                if src is None: continue
                M3 = np.array(m.to_3x3()); P = src['P'] @ M3.T + np.array(m.translation); Mi = np.linalg.inv(M3).T
                N = src['N'] @ Mi.T; N /= np.linalg.norm(N, axis=1)[:, None] + 1e-12
                d = dict(src, P=P, N=N, bone=bone, part=i, copy=c, name=p.name, ao=p.ao, canon=src['canon'] & (c == 0))
                if np.linalg.det(M3) < 0:
                    r = np.arange(len(P)).reshape(-1, 3)[:, ::-1].ravel()
                    for q in ('P', 'N', 'uv', 'metric', 'mat', 'canon'): d[q] = d[q][r]
                dst.append(d)
    return A


# ------------------------------------------------------------------------------------------------- writing
def _mat_rgba(d):
    F = d['finishes']; return np.array([[f['rough'], f['metal'], f['coat'], f['fx'] / 8] for f in F])[d['mat']]


def _color(d, ao):
    """vertex colour: white for textured finishes (the texture has it all), else colour × AO"""
    F = d['finishes']; c = np.array([(1, 1, 1) if f['tex'] else bl.srgb(f['color'])[:3] for f in F])[d['mat']]
    t = np.array([f['tex'] for f in F])[d['mat']]
    return np.where(t[:, None], c, c * ao[:, None])


class Writer:
    def __init__(w):
        w.bin = bytearray(); w.views = []; w.acc = []

    def view(w, data, target=None):
        while len(w.bin) % 4: w.bin.append(0)
        v = dict(buffer=0, byteOffset=len(w.bin), byteLength=len(data)); w.bin += data
        if target: v['target'] = target
        w.views.append(v); return len(w.views) - 1

    def accessor(w, a, typ, ct, norm=False, target=34962, minmax=False):
        a = np.ascontiguousarray(a); q = dict(bufferView=w.view(a.tobytes(), target), componentType=ct, count=len(a), type=typ)
        if norm: q['normalized'] = True
        if minmax: q['min'] = [float(x) for x in a.min(0)]; q['max'] = [float(x) for x in a.max(0)]
        w.acc.append(q); return len(w.acc) - 1


def write(k, A, P, path):
    w = Writer(); names = list(k.bones); nodes = []; idx = {}
    for n in names:
        m = k.local(n); t, r, s = m.decompose()
        idx[n] = len(nodes); nodes.append(dict(name=n, translation=[round(x, 5) for x in t], rotation=[round(r.x, 6), round(r.y, 6), round(r.z, 6), round(r.w, 6)]))
    for n in names:
        p = k.bones[n][0]
        if p: nodes[idx[p]].setdefault('children', []).append(idx[n])
    ibm = np.array([np.array(k.world(n).inverted()).T.ravel() for n in names], dtype=np.float32)
    skin = dict(name='kart', joints=[idx[n] for n in names], skeleton=idx['root'], inverseBindMatrices=w.accessor(ibm, 'MAT4', 5126, target=None))
    top = [idx['root']]

    def mesh(name, parts, aos, mat, pick):
        rows = []
        for d, ao in zip(parts, aos):
            g = np.array([f['alpha'] < 1 for f in d['finishes']])[d['mat']]
            s = g if pick == 'glass' else ~g
            if not s.any(): continue
            n = int(s.sum()); q = np.full((n, 1), names.index(d['bone']))
            al = np.array([f['alpha'] for f in d['finishes']])[d['mat']][s]
            rows.append(np.c_[d['P'][s], d['N'][s], d['uv'][s], _color(d, ao)[s], al, _mat_rgba(d)[s], q])
        if not rows: return
        X = np.concatenate(rows)
        # weld
        R = np.round(X, 4); _, first, inv = np.unique(R, axis=0, return_index=True, return_inverse=True); X = X[first]; inv = inv.reshape(-1, 3)
        inv = inv[(inv[:, 0] != inv[:, 1]) & (inv[:, 1] != inv[:, 2]) & (inv[:, 0] != inv[:, 2])]
        n = len(X); uv = X[:, 6:8].copy(); uv[:, 1] = 1 - uv[:, 1]
        jt = np.zeros((n, 4), np.uint8); jt[:, 0] = X[:, 16]; wt = np.zeros((n, 4), np.uint8); wt[:, 0] = 255
        at = dict(POSITION=w.accessor(X[:, :3].astype(np.float32), 'VEC3', 5126, minmax=True), NORMAL=w.accessor(X[:, 3:6].astype(np.float32), 'VEC3', 5126),
                  TEXCOORD_0=w.accessor(uv.astype(np.float32), 'VEC2', 5126), COLOR_0=w.accessor(np.clip(np.c_[np.sqrt(np.clip(X[:, 8:11], 0, 1)), X[:, 11]] * 255 + 0.5, 0, 255).astype(np.uint8), 'VEC4', 5121, True),
                  _MAT=w.accessor(np.clip(X[:, 12:16] * 255 + 0.5, 0, 255).astype(np.uint8), 'VEC4', 5121, True), JOINTS_0=w.accessor(jt, 'VEC4', 5121), WEIGHTS_0=w.accessor(wt, 'VEC4', 5121, True))
        ii = w.accessor(inv.ravel().astype(np.uint16 if n < 65536 else np.uint32), 'SCALAR', 5123 if n < 65536 else 5125, target=34963)
        meshes.append(dict(name=name, primitives=[dict(attributes=at, indices=ii, material=mat)]))
        top.append(len(nodes)); nodes.append(dict(name=name, mesh=len(meshes) - 1, skin=0))
        print(f'  {name}: {len(inv)} triangles, {n} vertices')

    meshes = []
    mesh('near', A.near, P.vao, 0, 'solid'); mesh('glass', A.near, P.vao, 1, 'glass'); mesh('far', A.far, P.vao_far, 0, 'solid')
    for n, (at, ex) in k.empties.items():
        top.append(len(nodes)); nodes.append(dict(name=n, translation=list(at), **({'extras': ex} if ex else {})))
    imgs = []
    for a, name in ((P.albedo8, 'color'), (P.normal8, 'normal')):
        from PIL import Image
        b = io.BytesIO(); Image.fromarray(a).save(b, 'PNG'); imgs.append(dict(name=name, mimeType='image/png', bufferView=w.view(b.getvalue())))
    lo = np.min([d['P'].min(0) for d in A.near], 0); hi = np.max([d['P'].max(0) for d in A.near], 0)
    info = dict(k.info, wheels={c: dict(R=q['R'], W=q['W']) for c, q in k.wheels.items()}, wheel=getattr(k, 'seat_wheel', None), box=[[round(float(x), 3) for x in lo], [round(float(x), 3) for x in hi]])
    root = dict(name='kart', children=top, extras=info); nodes.append(root)
    print(f"  box {info['box']}")
    g = dict(asset=dict(version='2.0', generator='dream-drift kart kit'), scene=0, scenes=[dict(nodes=[len(nodes) - 1])], nodes=nodes, meshes=meshes, skins=[skin],
             materials=[dict(name='kart', pbrMetallicRoughness=dict(baseColorTexture=dict(index=0), metallicFactor=0.1, roughnessFactor=0.4), normalTexture=dict(index=1)),
                        dict(name='glass', alphaMode='BLEND', pbrMetallicRoughness=dict(baseColorFactor=[1, 1, 1, 1], metallicFactor=0, roughnessFactor=0.05))],
             textures=[dict(source=0, sampler=0), dict(source=1, sampler=0)], samplers=[dict(magFilter=9729, minFilter=9987, wrapS=33071, wrapT=33071)], images=imgs,
             accessors=w.acc, bufferViews=w.views, buffers=[dict(byteLength=len(w.bin))])
    js = json.dumps(g, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4); w.bin += b'\0' * (-len(w.bin) % 4)
    g['buffers'][0]['byteLength'] = len(w.bin); js = json.dumps(g, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4)
    with open(path, 'wb') as f:
        f.write(struct.pack('<III', 0x46546C67, 2, 28 + len(js) + len(w.bin))); f.write(struct.pack('<II', len(js), 0x4E4F534A) + js); f.write(struct.pack('<II', len(w.bin), 0x004E4942) + bytes(w.bin))
