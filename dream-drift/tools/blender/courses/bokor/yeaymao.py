"""tools/blender/courses/bokor/yeaymao.py — the figure of Lok Yeay Mao (her blue base is in build.py).
    RACER_TMP=/some/tmp python yeaymao.py          → assets/courses/bokor/yeaymao.glb  (nodes near, far)
Units: H = 1 is the height of the seated figure, seat at y = 0, +z to the front, +x her left. Proportions: docs/cambodia/bokor.md 2.1
"""
import os, sys, json, struct, io, subprocess
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.abspath(HERE + '/../../../..'); sys.path.insert(0, ROOT + '/tools/blender')
from sculpt import *

WHITE, SASH, SKIRT, SKIN, HAIR = '#FDFCF8', '#F2B200', '#2C3C94', '#E8D0BC', '#2A2A2E' # the paint of 2024: clear and strong
m = Model('yeaymao', tex=1024, normal=1024, ss=2); m.bone('root', None, (0, 0, 0)); m.mat('paint', rough=0.6)
two = lambda f: f(1) | f(-1)

# ---- body: blouse
k = 0.05
torso = union(ball((0, .475, -.012), (.172, .150, .112)), ball((0, .325, -.014), (.150, .17, .106)), ball((0, .215, -.03), (.170, .10, .125)), k=.07)
torso = torso.u(cap((-.172, .556, -.035), (.172, .556, -.035), .054), .07).u(cap((0, .60, -.02), (0, .635, -.018), .075, .058), .05)
torso = torso.u(two(lambda s: ball((s * .074, .452, .070), (.070, .070, .052))), .05)
def arm(s):
    return tube([(s * .200, .548, -.036), (s * .236, .45, -.068), (s * .266, .318, -.092), (s * .284, .245, .02), (s * .296, .196, .150)], [.056, .053, .049, .043, .035], 22)
arms = two(arm); blouse = torso.u(arms, .028)
hem = lambda P: .232 - .02 * np.abs(P[:, 0]) / .17
crease = lambda P: .0016 * np.sin(P[:, 1] * 150 + 7 * np.sin(P[:, 2] * 18)) * sstep(.24, .30, np.abs(P[:, 0])) + .0022 * np.sin(P[:, 0] * 60 + P[:, 1] * 40) * sstep(.36, .27, P[:, 1])
def col_blouse(P, N):
    c = np.broadcast_to(lin(WHITE), (len(P), 3)).copy(); neck = np.linalg.norm((P - v3(0, .640, .035)) / v3(.080, .078, .11), axis=1) < 1
    c[neck] = lin(SKIN); d = fbm(P * v3(1, .18, 1), 22, 3, 5); c = mixc(c, c * v3(.80, .78, .72), sstep(.55, .85, d) * .5); return c
m.part('blouse', blouse, col_blouse, tris=4800, h=.0075, far=.14, bump=crease)

# ---- the golden sash: over her left shoulder, under the right arm, one flat tail to the lap
def seg(P, a, b): # signed side of a line in the front view: > 0 above it
    a, b = np.array(a), np.array(b); d = b - a; return ((P[:, 0] - a[0]) * -d[1] + (P[:, 1] - a[1]) * d[0]) / np.hypot(*d)
def region(P):
    up = seg(P, (-.20, .492), (.075, .640)); lo = -seg(P, (-.20, .372), (.182, .575)); band = np.maximum(np.maximum(up, lo), -(P[:, 0] + .215)); band = np.maximum(band, P[:, 0] - .150 - np.maximum(0, .57 - P[:, 1]) * .5)
    tail = np.maximum(np.maximum(np.abs(P[:, 0] - .040) - .043, P[:, 1] - .50), np.maximum(.178 - P[:, 1], -P[:, 2])); return np.minimum(band, tail)
def sash(P):
    d = torso(P); r = region(P); 
    return np.maximum(np.maximum(d - .0105, -d - .03), r * .8 + .001)
m.part('sash', S(sash, (-.23, .16, -.16), (.23, .68, .17)), SASH, tris=2200, h=.0052, far=.16, keep=lambda C: torso(C) > -.004, bump=lambda P: .0016 * np.sin(seg(P, (-.20, .44), (.13, .61)) * 190) * sstep(.40, .46, P[:, 1]))

# ---- the indigo skirt, legs crossed in front
knee = lambda s: (s * .388, .092, .245) # knee to knee 0.82 of her height, no more: she is taller than wide
skirt = union(ball((0, .112, -.075), (.215, .125, .150)), two(lambda s: tube([(s * .10, .105, -.05), (s * .255, .114, .10), knee(s)], [.125, .116, .096], 14)), k=.06)
skirt = skirt.u(two(lambda s: tube([knee(s), (s * .352, .072, .340), (s * .232, .058, .405)], [.092, .070, .057], 14)), .05)
skirt = skirt.u(ball((0, .045, .13), (.26, .055, .20)), .06) & half((0, .004, 0), (0, -1, 0))
cuff = two(lambda s: ring((s * .220, .056, .409), .050, .0085, axis=(s * -.95, -.02, .16)))
skirt = skirt.u(cuff & half((0, .004, 0), (0, -1, 0)), .012)
def folds(P):
    s = np.where(P[:, 0] >= 0, 1, -1); q = P - np.stack([s * .43, np.full(len(P), .02), np.full(len(P), .33)], 1).astype(f32); r = np.linalg.norm(q * v3(1, 1.25, 1), axis=1)
    w = np.sin(r * 82 + 1.6 * np.sin(np.arctan2(q[:, 1], np.abs(q[:, 0]) + .02) * 2.2)); return (.0065 * np.abs(w) ** .7 * np.sign(w) + .002 * np.sin(r * 190)) * sstep(.10, .2, r) * sstep(.0, .03, P[:, 1]) * sstep(.245, .33, np.hypot(np.abs(P[:, 0]), np.minimum(P[:, 2] - .41, 0) * .6))
skirt = skirt.disp(folds, .02)
def col_skirt(P, N): c = np.broadcast_to(lin(SKIRT), (len(P), 3)); return mixc(c, lin('#5A66B8'), sstep(.0, .008, folds(P)) * .42 + .14 * fbm(P, 14, 3, 2))
m.part('skirt', skirt, col_skirt, tris=5400, h=.0075, far=.15, keep=lambda C: C[:, 1] > .007)

# ---- bare shins and feet
shin = lambda s, z, y: tube([(s * .255, .058, .400 + z * .2), (s * .10, .056 + y, .435 + z), (-s * .062, .052 + y, .425 + z)], [.047, .039, .029], 14)
foot = lambda s, z, y: union(ball((-s * .097, .048 + y, .420 + z), (.034, .034, .032)), ball((-s * .150, .043 + y, .432 + z), (.066, .026, .034)), *[ball((-s * (.216 + .003 * (2 - abs(i - 2))), .036 + y, .408 + z + i * .0125), (.0125, .0115 + (.003 if i == 4 else 0), .0075)) for i in range(5)], k=.014)
legs = (shin(1, .024, .010).u(foot(1, .024, .010), .02)) | (shin(-1, -.030, .0).u(foot(-1, -.030, 0), .02)); legs = legs & half((0, .004, 0), (0, -1, 0))
m.part('legs', legs, SKIN, tris=2600, h=.0055, far=.16, keep=lambda C: C[:, 1] > .007)

# ---- hands, palm down on the knees
def hand(s):
    R = euler(.36, s * .30, s * -.10); o = v3(s * .316, .186, .218); at = lambda *p: (v3(*p) * v3(s, 1, 1)) @ R.T + o
    pts = [ball(at(0, 0, 0), .001)]; palm = box(o, (.034, .0145, .042), .013, R); w = cap(at(-.002, .004, -.065), at(0, 0, -.03), .031, .027); f = [palm.u(w, .02)]
    for i, (x, L) in enumerate(((-.0265, .070), (-.009, .082), (.009, .078), (.0262, .062))): f.append(tube([at(x, .002, .030), at(x * 1.12, .001, .030 + L * .55), at(x * 1.2, -.014, .030 + L)], [.0102, .0092, .0070], 8))
    f.append(tube([at(-.030, -.002, -.018), at(-.052, -.004, .012), at(-.056, -.008, .042)], [.0125, .0108, .008], 8)); return union(*f, k=.009)
m.part('hands', two(hand), SKIN, tris=3400, h=.0042, far=.12)

# ---- head
head = union(ball((0, .812, -.004), (.094, .125, .103)), ball((0, .742, .030), (.071, .074, .066)), ball((0, .688, .062), (.030, .024, .026)), k=.045)
head = head.u(two(lambda s: ball((s * .050, .752, .060), (.030, .030, .030))), .03).u(ball((0, .872, .055), (.070, .040, .045)), .04)
head = head.cut(two(lambda s: ball((s * .040, .797, .125), (.027, .016, .030))), .022) # the hollow of the eyes
head = head.u(two(lambda s: ball((s * .0395, .796, .079), (.0215, .0138, .0165))), .004).u(two(lambda s: tube([(s * .014, .830, .098), (s * .040, .838, .093), (s * .070, .826, .070)], [.004, .005, .003], 8)), .02)
head = head.u(tube([(0, .828, .096), (0, .796, .109), (0, .769, .1225)], [.0085, .0090, .0115], 10), .018).u(two(lambda s: ball((s * .0118, .7625, .107), (.0085, .0070, .0105))), .009)
lip = lambda y, r, z: tube([(-.0345, .7285, .086), (-.014, y, z), (0, y - .0012, z + .002), (.014, y, z), (.0345, .7285, .086)], [.0015, r, r, r, .0015], 12)
head = head.u(lip(.7312, .0054, .0995) | lip(.7215, .0068, .0985), .004)
neck = tube([(0, .60, -.028), (0, .655, -.022), (0, .71, -.012)], [.064, .055, .057], 8); head = head.u(neck, .022)
ear = lambda s: ball((s * .101, .785, -.034), (.0135, .052, .030), (0, s * .45, s * -.10)).u(ball((s * .100, .728, -.026), (.010, .018, .013)), .012).cut(ball((s * .117, .792, -.026), (.010, .034, .017), (0, s * .45, 0)), .006)
head = head.u(two(ear), .006)
def hairline(P): # > 0: hair
    x, y, z = P.T; ax = np.abs(x); top = y - (.893 - 1.1 * np.maximum(ax - .045, 0)); back = np.minimum(-.004 - z + .55 * np.maximum(y - .86, 0), y - (.690 + .3 * np.maximum(z + .03, 0))); burn = np.minimum(.016 - np.abs(z + .002), np.minimum(y - .765, ax - .07))
    return np.maximum(np.maximum(np.where(z > -.004, np.minimum(top, y - .80), -1), back), burn)
def col_head(P, N):
    x, y, z = P.T; ax = np.abs(x); c = np.broadcast_to(lin(SKIN), (len(P), 3)).copy(); c = mixc(c, lin('#dba58f'), np.exp(-(((ax - .055) / .024) ** 2 + ((y - .752) / .022) ** 2)) * (z > .03) * .35)
    front = z > .045; ex, ey = ax - .0395, y - .7965; ey = ey - .10 * ex # almond eyes, the outer corner a little higher
    up, dn = .0070 * (1 - (np.abs(ex) / .0235) ** 2.2), -.0066 * (1 - (np.abs(ex) / .0235) ** 2); eye = front & (np.abs(ex) < .0235) & (ey < up) & (ey > dn)
    c[eye] = lin('#f4f1ea'); c[eye & (np.hypot(ex + .001, ey - .0005) < .0088)] = lin('#241a16'); c[eye & (np.hypot(ex - .0020, ey - .0032) < .0017)] = lin('#ffffff')
    lid = front & (np.abs(ex) < .026) & (ey >= up) & (ey < np.maximum(up, 0) + .0030) & (ey > -.003); c[lid] = lin('#1d1a1c'); shade = front & (np.abs(ex) < .026) & (ey >= up + .0030) & (ey < up + .012); c[shade] = lin('#dcb9a2')
    by = .8375 - ((ax - .040) / .034) ** 2 * .0085; brow = front & (ax > .010) & (ax < .076) & (np.abs(y - by) < .0026 * (1 - ((ax - .036) / .044) ** 2)); c[brow] = lin('#26211f')
    lips = (z > .078) & (ax < .034) & (np.abs(y - .7262 - 2.2 * ax ** 2) < .0112 * (1 - (ax / .034) ** 1.7)); c[lips] = lin('#ad3a34'); c[lips & (np.abs(y - .7264 - 1.8 * ax ** 2) < .0010)] = lin('#5e1512')
    ears = (ax > .088) & (y > .69) & (y < .845) & (np.abs(z + .034) < .045); c[(hairline(P) > .0035) & ~ears] = lin(HAIR); c[ears] = lin(SKIN); return c
m.part('head', head, col_head, tris=6400, h=.0048, far=.16, dens=1.75, keep=lambda C: ~((C[:, 1] < .625)))
skull = ball((0, .812, -.006), (.102, .1385, .111))
def hair(P): return np.maximum(skull(P) - .0012 * np.sin(np.arctan2(P[:, 0], P[:, 2] + .03) * 46), np.maximum(-hairline(P) * .8, -(skull(P) + .022)))
hr = S(hair, (-.11, .68, -.125), (.11, .96, .115)).cut(two(lambda s: ball((s * .104, .782, -.036), (.022, .054, .033), (0, s * .45, s * -.10))), .004)
knot = ball((0, .9755, -.028), (.034, .0255, .034)).disp(lambda P: .0012 * np.sin(np.arctan2(P[:, 0], P[:, 2] + .028) * 22), .003).u(cap((0, .94, -.028), (0, .955, -.028), .030, .022), .006)
m.part('hair', hr | knot, lambda P, N: mixc(np.broadcast_to(lin(HAIR), (len(P), 3)), lin('#4a4a50'), .5 * sstep(.2, 1, np.sin(np.arctan2(P[:, 0], P[:, 2] + .03) * 46))), tris=3000, h=.0055, far=.2)
GOLD = '#D9A22A'
m.part('band', ring((0, .9525, -.028), .0245, .0052, flat=1.3), GOLD, tris=300, h=.004, far=.4)
m.part('studs', two(lambda s: ball((s * .110, .726, -.024), (.011, .0125, .0125))), '#241f22', tris=200, h=.004, far=0)

# ---- two strands of beads, bracelets
def beads(pts, r, n):
    C = spline(pts, 200); L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))]); out = []
    for i in range(n):
        p = np.array([np.interp((i + .5) / n * L[-1], L, C[:, j]) for j in range(3)]).astype(f32)
        for _ in range(6): g = grad(lambda q: np.minimum(torso(q) - .0105 * (region(q) < .004), neck(q)), p[None])[0]; d = float(np.minimum(torso(p[None]) - .0105 * (region(p[None]) < .004), neck(p[None]))[0]); p = p - g * (d - r * .75)
        out.append(revolve([(0.0001, -r), (r * .75, -r * .62), (r, 0), (r * .75, r * .62), (0.0001, r)], p, seg=6))
    return join(*out)
B1 = beads([(-.072, .640, -.02), (-.066, .600, .045), (-.036, .560, .085), (0, .540, .097), (.036, .560, .085), (.066, .600, .045), (.072, .640, -.02)], .0072, 26)
B2 = beads([(-.076, .636, -.02), (-.074, .580, .055), (-.044, .515, .11), (0, .478, .125), (.044, .515, .11), (.074, .580, .055), (.076, .636, -.02)], .0082, 31)
m.part('beads', None, '#8d8260', mesh=join(B1, B2), far=0, nmap=False)
wr = lambda s: ring((s * .2965, .1965, .148), .0365, .0062, axis=(s * .10, -.35, .92))
m.part('bracelets', two(wr), GOLD, tris=360, h=.0045, far=.3)

# ---------------------------------------------------------------------------------------------------------------------
def static_glb(path):
    """near with the baked pictures, far with a colour per corner; no bones"""
    buf = bytearray(); views, accs = [], []
    def view(b, t=None):
        while len(buf) % 4: buf.append(0)
        views.append({'buffer': 0, 'byteOffset': len(buf), 'byteLength': len(b), **({'target': t} if t else {})}); buf.extend(b); return len(views) - 1
    def acc(a, typ, ct, t=34962, **k): accs.append({'bufferView': view(a.tobytes(), t), 'componentType': ct, 'count': len(a) if typ != 'SCALAR' else a.size, 'type': typ, **k}); return len(accs) - 1
    def mesh(ps, uv, mat):
        off = np.cumsum([0] + [len(p['V']) for p in ps]); V, N = (np.concatenate([p[q] for p in ps]).astype(f32) for q in 'VN'); F = np.concatenate([p['F'] + o for p, o in zip(ps, off)]).astype(np.uint32)
        at = {'POSITION': acc(V, 'VEC3', 5126, min=V.min(0).tolist(), max=V.max(0).tolist()), 'NORMAL': acc(norm(N).astype(f32), 'VEC3', 5126)}
        if uv: at['TEXCOORD_0'] = acc(np.concatenate([p['uv'] for p in ps]).astype(f32), 'VEC2', 5126)
        else: at['COLOR_0'] = acc(np.concatenate([p['c'] for p in ps]).astype(f32), 'VEC3', 5126)
        return {'primitives': [{'attributes': at, 'indices': acc(F, 'SCALAR', 5125, 34963), 'material': mat}]}, len(F)
    near, n0 = mesh([dict(V=p.V, N=p.N, F=p.F, uv=p.uv) for p in m.parts], True, 0); far = []
    for d in m._far(): far.append(dict(V=d['V'], N=d['N'], F=d['F'], c=(d['col'][:, :3] / 255.) ** 2))
    far, n1 = mesh(far, False, 1); imgs = []
    for im in (m.img_c, m.img_n): b = io.BytesIO(); im.save(b, 'PNG'); imgs.append({'bufferView': view(b.getvalue()), 'mimeType': 'image/png'})
    js = {'asset': {'version': '2.0'}, 'scene': 0, 'scenes': [{'nodes': [0, 1]}], 'nodes': [{'name': 'near', 'mesh': 0}, {'name': 'far', 'mesh': 1}], 'meshes': [near, far], 'images': imgs, 'samplers': [{'magFilter': 9729, 'minFilter': 9987}], 'textures': [{'source': 0, 'sampler': 0}, {'source': 1, 'sampler': 0}],
          'materials': [{'name': 'near', 'pbrMetallicRoughness': {'baseColorTexture': {'index': 0}, 'roughnessFactor': .55, 'metallicFactor': 0}, 'normalTexture': {'index': 1}}, {'name': 'far', 'pbrMetallicRoughness': {'roughnessFactor': .6, 'metallicFactor': 0}}],
          'accessors': accs, 'bufferViews': views, 'buffers': [{'byteLength': len(buf)}]}
    j = json.dumps(js, default=float).encode(); j += b' ' * (-len(j) % 4)
    while len(buf) % 4: buf.append(0)
    open(path, 'wb').write(struct.pack('<4sII', b'glTF', 2, 28 + len(j) + len(buf)) + struct.pack('<I4s', len(j), b'JSON') + j + struct.pack('<I4s', len(buf), b'BIN\0') + buf); print('near', n0, 'far', n1)

if __name__ == '__main__':
    m._mesh_parts(); m._unwrap(); m.ao = None
    if '--noao' not in sys.argv: m._ao(48, .35)
    m._bake()
    # the photographs show her narrower across the knees and a little wider across the shoulders than she was modelled
    for p in m.parts:
        k = .90 + .14 * sstep(.20, .44, p.V[:, 1]); k = np.where(p.V[:, 1] > .62, 1 + (k - 1) * sstep(.72, .62, p.V[:, 1]), k); p.V = p.V * np.stack([k, np.ones_like(k), np.ones_like(k)], 1); N = p.N / np.stack([k, np.ones_like(k), np.ones_like(k)], 1); p.N = N / np.linalg.norm(N, axis=1, keepdims=True); p.sdf = None # (the far version starts from the moved points)
    raw = os.path.join(os.environ.get('RACER_TMP', '/tmp'), 'yeaymao-raw.glb'); static_glb(raw); out = ROOT + '/assets/courses/bokor/yeaymao.glb'
    subprocess.run(['node', ROOT + '/tools/pack-glb.mjs', raw, out, '--tex=1024', '--q=70'], check=True, cwd=ROOT); print(os.path.getsize(out) // 1024, 'KB')
