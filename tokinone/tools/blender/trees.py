"""何百万面もある Poly Haven の木を、幹＋枝葉の 板（カード）＋遠景用の 絵に 作りなおす。
   python trees.py <ph> <作業フォルダ> <出力 assets>"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from phlib import *
from PIL import Image
PH, TMP, OUT = sys.argv[1:4]; os.makedirs(f'{OUT}/tree', exist_ok=True); only = sys.argv[4:] 
# 名前: (slug, node, 高さm, 幹の三角形, カードの大きさ比, 枚数, 葉の色かけ, 枝葉の半径比)
SPEC = {
 'oak':   ('island_tree_01', None, 9.5, 1500, .30, 150, (1.25, 1.45, .95), .15),
 'elm':   ('island_tree_02', None, 7.5, 1300, .34, 120, (1.35, 1.5, .8), .17),
 'birch': ('tree_small_02', None, 9.0, 700, .23, 110, (1.35, 1.5, 1.0), .12),
 'fir':   ('fir_tree_01', ['fir_tree_01_b_LOD0'], 15., 260, .17, 150, (1.3, 1.45, 1.15), .085),
}
def dilate(p): return bleed(Image.open(p).convert('RGBA'))
for name, (slug, nodes, H, ttri, cs, ncard, tint, rr) in SPEC.items():
    if only and name not in only: continue
    parts = load(PH, slug, nodes); allV = np.concatenate([p[2] for p in parts]); base = np.array([0, 0, 0], np.float32)
    trunk = [p for p in parts if ('trunk' in p[1] or p[1] == slug)]; foot = np.concatenate([p[2] for p in trunk]); ft = foot[foot[:, 1] < foot[:, 1].min()+.25*(np.ptp(foot[:, 1]))]; base[[0, 2]] = ft[:, [0, 2]].mean(0); s = H/allV[:, 1].max()
    parts = [(a, m, (V-base)*s, uv, F, im) for a, m, V, uv, F, im in parts]
    leaf = [p for p in parts if ('leaves' in p[1] or 'twig' in p[1])]; br = [p for p in parts if ('branches' in p[1] or 'bark' in p[1]) and 'dead' not in p[1]]; trunk = [p for p in parts if ('trunk' in p[1] or p[1] == slug)]
    LV, LF = leaf[0][2], leaf[0][4]; C = LV[LF].mean(1); cen = C.mean(0); lo, hi = C.min(0), C.max(0); ext = (hi-lo)/2; mid = (hi+lo)/2; R = rr*H
    rng = np.random.default_rng(7)
    # ── 枝葉の かたまりを 2 種類 描く
    sub = C[rng.choice(len(C), 4000)]; dens = np.array([(np.linalg.norm(sub-c, axis=1) < R).sum() for c in sub[:400]]); order = np.argsort(-dens); picks = [sub[order[4]]]
    picks.append(next(sub[k] for k in order[5:] if np.linalg.norm(sub[k]-picks[0]) > R*2)); ims = []
    def rough(c, V, F, r):   # でこぼこの 丸で 切り取る
        q = V[F].mean(1)-c; d = np.linalg.norm(q, axis=1)+1e-6; a = np.arctan2(q[:, 1], q[:, 0]); e = np.arctan2(q[:, 2], np.hypot(q[:, 0], q[:, 1])); return F[d < r*(.86+.16*np.sin(a*5+1)*np.cos(e*3)+.10*np.sin(a*11+c[0]*9))]
    for k, c in enumerate(picks):
        reset()
        for group, r in ((leaf, R*1.08), (br, R*.95)):
            for a, m, V, uv, F, im in group:
                f = rough(c, V, F, r)
                if len(f): mesh(m, V, f, uv).data.materials.append(material(m, im['diff'], tint=tint if group is leaf else (1, 1, 1)))
        setup(512, 512, 40); shoot(f'{TMP}/{name}_c{k}.png', (c[0], -c[2], c[1]), (R*2.24, R*2.24), yaw=.7*k); ims.append(dilate(f'{TMP}/{name}_c{k}.png'))
    # ── 遠景：木 まるごと 正面と 横
    reset()
    for a, m, V, uv, F, im in parts:
        f = F if len(F) < 2.3e6 else F[::2]; mesh(m, V, f, uv).data.materials.append(material(m, im['diff'], tint=tint if ('leaves' in m or 'twig' in m) else (1, 1, 1)))
    W = max(H, 2*np.abs(np.concatenate([lo[[0, 2]], hi[[0, 2]]])).max())*1.03; setup(512, 512, 24)
    for k in (0, 1): shoot(f'{TMP}/{name}_f{k}.png', (0, 0, W/2-.02*W), (W, W), yaw=k*np.pi/2); ims.append(dilate(f'{TMP}/{name}_f{k}.png'))
    at = Image.new('RGBA', (1024, 1024)); [at.paste(im, ((i % 2)*512, (i//2)*512)) for i, im in enumerate(ims)]; at.save(f'{OUT}/tree/{name}.webp', quality=84, alpha_quality=90, method=6, exact=True)
    # ── 幹を へらす
    reset(); tv = [mesh('t', V, F, uv) for a, m, V, uv, F, im in trunk]; o = tv[0]; bpy.context.view_layer.objects.active = o
    tw = o.modifiers.new('w', 'WELD'); tw.merge_threshold = .002; d = o.modifiers.new('d', 'DECIMATE'); d.ratio = min(1, ttri/len(o.data.polygons)); d.use_collapse_triangulate = True
    m = bpy.data.materials.new('trunk'); o.data.materials.append(m); o.name = 'trunk'
    for p in o.data.polygons: p.use_smooth = True
    Image.open(trunk[0][5]['diff']).convert('RGB').resize((512, 512), Image.LANCZOS).save(f'{OUT}/tree/{name}_bark.webp', quality=80, method=6)
    # 太い 枝：枝の 三角形を 幹に 近い 順に 少しだけ 残す
    # ── カードを 並べる
    S = cs*H; g = S*.42; key = np.floor(C/g).astype(int); uq, inv, cnt = np.unique(key, axis=0, return_inverse=True, return_counts=True); cc = np.stack([np.bincount(inv.ravel(), C[:, i]) for i in range(3)], 1)/cnt[:, None]
    ok = cnt > np.percentile(cnt, 18); cc = cc[ok]; outer = np.linalg.norm((cc-mid)/ext, axis=1); sel = [int(np.argmax(outer))]; dist = np.full(len(cc), 9e9)
    while len(sel) < min(ncard, len(cc)): dist = np.minimum(dist, np.linalg.norm(cc-cc[sel[-1]], axis=1)*(.35+outer)); sel.append(int(np.argmax(dist)))
    P, N, U, K, T = [], [], [], [], []
    for i, k in enumerate(sel):
        c = cc[k]; out = (c-mid)/ext; out[1] *= .7; o_ = out/(np.linalg.norm(out)+1e-6); n = o_*.75+rng.normal(0, .55, 3); n /= np.linalg.norm(n); up = np.array([0, 1, 0]) if abs(n[1]) < .8 else np.array([1, 0, 0]); x = np.cross(up, n); x /= np.linalg.norm(x); y = np.cross(n, x); a = rng.uniform(-.7, .7); x, y = x*np.cos(a)+y*np.sin(a), y*np.cos(a)-x*np.sin(a); sz = S*rng.uniform(.8, 1.2)/2; b = len(P); q = i % 2
        ao = np.clip(.42+.45*np.linalg.norm(out)+.28*(c[1]-lo[1])/(hi[1]-lo[1]), .35, 1)
        for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
            p = c+x*sx*sz+y*sy*sz; P.append(p); w = (p-mid)/ext; w[1] = w[1]*.8+.35; N.append(w/np.linalg.norm(w)); U.append(((q+.5+sx*.49)/2, (.5-sy*.49)/2)); K.append(ao)
        T += [(b, b+1, b+2), (b, b+2, b+3)]
    # 遠景の 板（十字）
    np.savez(f'{TMP}/{name}_cards.npz', P=P, N=N, U=U, K=K, T=T)
    deps = bpy.context.evaluated_depsgraph_get(); ev = o.evaluated_get(deps).to_mesh(); ev.calc_loop_triangles(); co = np.array([v.co for v in ev.vertices]); nl = np.array([v.normal for v in ev.vertices]); uvl = ev.uv_layers[0].data; tp, tn, tu, tt = [], [], [], []; seen = {}
    for t in ev.loop_triangles:
        f = []
        for li, vi in zip(t.loops, t.vertices):
            u = uvl[li].uv; kx = (vi, round(u.x, 4), round(u.y, 4))
            if kx not in seen: seen[kx] = len(tp); tp.append((co[vi][0], co[vi][2], -co[vi][1])); tn.append((nl[vi][0], nl[vi][2], -nl[vi][1])); tu.append((u.x, 1-u.y))
            f.append(seen[kx])
        tt.append(f)
    import struct
    def arr(a, t): return np.asarray(a, t)
    blob = b''; info = dict(H=H, W=float(W), parts={})
    for key_, (p, n, u, k, t) in dict(trunk=(tp, tn, tu, np.clip(.55+np.array(tp)[:, 1]/H*1.4, .5, 1), tt), leaf=(P, N, U, K, T)).items():
        e = dict(nv=len(p), ni=len(t)*3, off=len(blob)); blob += arr(p, np.float32).tobytes()+arr(n, np.float32).tobytes()+arr(u, np.float32).tobytes()+arr(k, np.float32).tobytes()+arr(t, np.uint16).tobytes(); blob += b'\0'*(-len(blob) % 4); info['parts'][key_] = e
    open(f'{OUT}/tree/{name}.bin', 'wb').write(blob); json.dump(info, open(f'{OUT}/tree/{name}.json', 'w')); print('TREE', name, 'trunk', len(tt), 'cards', len(sel), 'W', round(W, 1))
