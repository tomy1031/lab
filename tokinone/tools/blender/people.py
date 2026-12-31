"""人物を 作る：VRoid の CC0 モデルの 顔・髪・手・服の 形に、このゲームの 服を 描いて 着せる。
   python people.py <vroid/beta> <assets> [名前…]     絵は 2048²（わき役は 1024²）"""
import sys, os, json, math, numpy as np; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import bpy, cv2; from PIL import Image, ImageDraw, ImageFilter
from vroid import VRM, BONES, BI, PARENT, hexc; from phlib import reset; import cloth as K; from cloth import ss, hx, bake, bleed, mix, line, band, tri, dash, cut, cord, motif, border, weave, leather
OUT = sys.argv[2]; only = sys.argv[3:]; os.makedirs(f'{OUT}/char', exist_ok=True); A_ = 2048
CELL = dict(face=(0, 0, 4, 4), tops=(4, 0, 4, 4), hair=(0, 4, 2, 2), iris=(2, 4, 1, 1), white=(3, 4, 1, 1), high=(2, 5, 1, 1), line=(3, 5, 1, 1), lash=(0, 6, 1, 1), brow=(1, 6, 1, 1), mouth=(2, 6, 1, 1), back=(3, 6, 1, 1), skin=(0, 7, 1, 1), scarf=(1, 7, 1, 1), hat=(2, 7, 1, 1), misc=(3, 7, 1, 1), skirt=(4, 4, 4, 2), over1=(4, 6, 1, 2), over2=(5, 6, 1, 2), legs=(6, 6, 1, 1), shaft=(7, 6, 1, 1), shoe=(6, 7, 1, 1), leather=(7, 7, 1, 1))
CLOTH, SKIN, HAIR, METAL, EYE, DARK = 0, 1, 2, 3, 4, 5       # 材質の 番号（影の つけ方を かえる）
def uvin(U, c, pad=3): x, y, w, h = CELL[c]; p = np.array([pad/(w*256), pad/(h*256)]); return (np.array([x, y])+(p+np.clip(U, 0, 1)*(1-2*p))*[w, h])/8
def cellof(n):
    for k, c in (('FaceMouth', 'mouth'), ('EyeWhite', 'white'), ('Eyeline', 'line'), ('Eyelash', 'lash'), ('FaceBrow', 'brow'), ('EyeIris', 'iris'), ('EyeHighlight', 'high'), ('EyeExtra', None), ('HairBack', 'back'), ('HAIR', 'hair'), ('Body', 'skin'), ('Face_00_SKIN', 'face')):
        if k in n: return c
def recolor(a, h, gain=1.):
    l = a[..., :3]@[.3, .6, .1]; m = l[a[..., 3] > .5]; lo, hi = np.percentile(m, 3), np.percentile(m, 97); t = np.clip((l-lo)/(hi-lo+1e-5), 0, 1)[..., None]; c = hexc(h, 1.); o = a.copy(); k0 = .52+.30*float(c.min() > .6); o[..., :3] = np.clip((c*k0+(c*1.12+.05)*t*(1.14-k0))*gain, 0, 1); return o
def comps(F, n):
    p = np.arange(n)
    def f(a):
        while p[a] != a: p[a] = p[p[a]]; a = p[a]
        return a
    for t in F: a, b, c = f(t[0]), f(t[1]), f(t[2]); p[b] = a; p[f(c)] = a
    r = np.array([f(x) for x in F[:, 0]]); return {k: F[r == k] for k in np.unique(r)}
def normals(P, F):
    k = np.unique(np.round(P*20000).astype(np.int64), axis=0, return_inverse=True)[1].ravel(); n = np.zeros((k.max()+1, 3)); fn = np.cross(P[F[:, 1]]-P[F[:, 0]], P[F[:, 2]]-P[F[:, 0]]); [np.add.at(n, k[F[:, i]], fn) for i in range(3)]; n /= np.linalg.norm(n, axis=1, keepdims=True)+1e-12; return n[k]
def wt(n, **k):
    w = np.zeros((n, len(BONES))); [w.__setitem__((slice(None), BI[b]), v) for b, v in k.items()]; return w/(w.sum(1, keepdims=True)+1e-9)
def grid(nx, ny, wrap=False, flip=False):
    F = []
    for j in range(ny-1):
        for i in range(nx if wrap else nx-1): a, b = j*nx+i, j*nx+(i+1) % nx; F += [(a, a+nx, b), (b, a+nx, b+nx)]
    F = np.array(F); return F[:, ::-1] if flip else F
def orient(P, F, d): return F if (normals(P, F)*d).sum() >= 0 else F[:, ::-1]      # 表を 外へ むける
def closed(P, F): c = P.mean(0); a, b, e = P[F[:, 0]]-c, P[F[:, 1]]-c, P[F[:, 2]]-c; return F if (np.cross(a, b)*e).sum() >= 0 else F[:, ::-1]
class Body:      # 頂点を ためる
    def __init__(s): s.L = []; s.n = 0
    def add(s, P, U, W, F, N=None, C=(1, 1, 1), id=CLOTH, sway=0.):
        P = np.asarray(P, float); n = len(P); F = np.asarray(F, int); N = normals(P, F) if N is None else N; s.L.append((P, N, np.asarray(U, float), np.asarray(W, float), np.broadcast_to(np.asarray(C, float), (n, 3)), np.broadcast_to(np.asarray(id, float), (n,)), np.broadcast_to(np.asarray(sway, float), (n,)), F+s.n)); s.n += n
    def get(s): return [np.concatenate([q[i] for q in s.L]) for i in range(8)]
def reduce(P, U, W, F, tri):      # bpy で へらす → P,N,U,W,F
    if tri >= len(F): return P, normals(P, F), U, W, F
    me = bpy.data.meshes.new('m'); me.from_pydata([(p[0], -p[2], p[1]) for p in P], [], [tuple(int(k) for k in f) for f in F]); ul = me.uv_layers.new(name='u'); lv = np.array([l.vertex_index for l in me.loops]); ul.data.foreach_set('uv', U[lv].astype(np.float32).ravel()); ob = bpy.data.objects.new('m', me); bpy.context.scene.collection.objects.link(ob); bpy.context.view_layer.objects.active = ob
    for b in range(len(BONES)):
        i = np.flatnonzero(W[:, b] > .004)
        if len(i): g = ob.vertex_groups.new(name=str(b)); [g.add([int(k)], float(W[k, b]), 'ADD') for k in i]
    d = ob.modifiers.new('d', 'DECIMATE'); d.ratio = tri/len(F); d.use_collapse_triangulate = True; bpy.ops.object.modifier_apply(modifier='d'); me = ob.data; [setattr(p, 'use_smooth', True) for p in me.polygons]; me.calc_loop_triangles(); co = np.array([q.co for q in me.vertices]); gi = {g.index: int(g.name) for g in ob.vertex_groups}; Wn = np.zeros((len(co), len(BONES)))
    for q in me.vertices:
        for g in q.groups: Wn[q.index, gi[g.group]] = g.weight
    uvd = me.uv_layers['u'].data; o = [[], [], []]; FF, seen = [], {}
    for t in me.loop_triangles:
        f = []
        for li, vi in zip(t.loops, t.vertices):
            u = uvd[li].uv; k = (vi, round(u[0], 3), round(u[1], 3))
            if k not in seen: seen[k] = len(o[0]); o[0].append((co[vi][0], co[vi][2], -co[vi][1])); o[1].append(tuple(u)); o[2].append(Wn[vi])
            f.append(seen[k])
        FF.append(f)
    P2 = np.array(o[0]); F2 = np.array(FF); return P2, normals(P2, F2), np.array(o[1]), np.array(o[2]), F2
def sub(F, *arr): i = np.unique(F); m = np.full(int(F.max())+1, -1); m[i] = np.arange(len(i)); return (m[F],)+tuple(a[i] for a in arr)
class Ctx: pass
def build(name, body, head, hair, scale=1., hs=1., eye=None, skin=None, old=0, tris=(5200, 1500), res=2048, **o):
    vb, vh = VRM(body), VRM(head); reset(); fem = vb.fem; A = np.zeros((A_, A_, 4), np.float32); A[..., :3] = .5; A[..., 3] = 1; B = Body(); pos = {k: np.array(v, float) for k, v in vb.pos.items()}; hd0, hd = np.array(vh.pos['head']), pos['head']; tr = lambda P: (P-hd0)*hs+hd
    for e in ('leftEye', 'rightEye'): pos[e] = tr(np.array(vh.pos[e]))
    X = Ctx(); X.o, X.pos, X.A, X.B, X.fem = o, pos, A, B, fem
    def put(c, a, al=False):
        x, y, w, h = CELL[c]; a = np.asarray(a, np.float32); a = np.concatenate([a, np.ones(a.shape[:2]+(1,), np.float32)], -1) if a.shape[-1] == 3 else a; W_, H_ = w*256, h*256
        if al:
            from phlib import bleed as pb; im = pb(Image.fromarray((np.clip(a, 0, 1)*255).astype(np.uint8), 'RGBA').resize((W_, H_), Image.LANCZOS), 10); a = np.asarray(im).astype(np.float32)/255
        elif a.shape[:2] != (H_, W_): a = np.clip(cv2.resize(a, (W_, H_), interpolation=cv2.INTER_AREA if a.shape[0] > H_ else cv2.INTER_CUBIC), 0, 1)
        A[y*256:y*256+H_, x*256:x*256+W_] = a
    X.put = put
    # ── 顔
    P, N, U, W, T, tg = vh.prim('Face'); names = [m['name'] for m in vh.J['materials']]; idx = dict(a=29, o=33, blink=12, angry=0, fun=1, joy=2, sorrow=3) if vh.fem else dict(a=23, o=27, blink=10, angry=2, fun=0, joy=3, sorrow=1); ag = o.get('squint', .46) if old else 0; rw = lambda q: np.asarray(vh.raw(tg[idx[q]]['POSITION']))*np.array([-1, 1, -1]); P = aged(P+(rw('joy')*o.get('smile', .30)*ss(vh.pos['leftEye'][1]-.032, vh.pos['leftEye'][1]-.018, P[:, 1])[:, None]+rw('fun')*.7*(1-ss(vh.pos['leftEye'][1]-.032, vh.pos['leftEye'][1]-.018, P[:, 1]))[:, None] if old else 0), vh, rw('blink')*(1-o.get('smile', .30)), ag, o) if old else P; used = np.zeros(len(P), bool); fF = []; fU = U.copy(); fid = np.zeros(len(P)); skF = None
    for mi, F in T.items():
        c = cellof(names[mi])
        if not c or (old and c in ('lash', 'brow')): continue
        a = vh.image(mi)
        if old and c == 'line': a = a.copy(); a[..., :3] = a[..., :3]*.35+np.array([.46, .33, .29])*.62; a[..., 3] = a[..., 3]*.82
        if c == 'brow': a = recolor(a, o.get('brow', hair), .72)
        if c == 'iris' and eye: a = iris(a, eye)
        if c == 'white': a[..., :3] = np.clip(a[..., :3]*1.10+.02, 0, 1)
        if c in ('face', 'mouth') and skin is not None: a[..., :3] = np.clip(a[..., :3]*hx(skin), 0, 1)
        if c == 'face': o['_eo'] = np.abs(P[np.unique(next(f for m_, f in T.items() if cellof(names[m_]) == 'line'))][:, 0]).max(); skF = F; a = facepaint(a, P, U, F, vh, old, o)
        put(c, a, c in ('lash', 'brow', 'line', 'high')); i = np.unique(F); X.eyebox = X.__dict__.get('eyebox') if c != 'line' else (lambda q: (np.abs(q[:, 0]).min(), np.abs(q[:, 0]).max(), q[:, 1].min(), q[:, 1].max()))(tr(P[i])); u = U[i]; fU[i] = uvin(np.where((u < 0) | (u > 1), u-np.floor(u), u), c); fF.append(F); used[i] = 1; fid[i] = dict(face=SKIN, mouth=SKIN, iris=EYE, white=EYE, high=EYE).get(c, DARK)
    keep = np.flatnonzero(used); rm = np.full(len(P), -1); rm[keep] = np.arange(len(keep)); fl = np.array([-1, 1, -1]); mor = {k: vh.raw(tg[i]['POSITION'])[keep]*fl*hs*(1-ag if k == 'blink' else 1)*((1-np.clip(o.get('smile', .3)*1.1, 0, 1)*ss(vh.pos['leftEye'][1]-.032, vh.pos['leftEye'][1]-.018, vh.prim('Face')[0][keep][:, 1])[:, None]) if old and k in ('joy', 'fun', 'blink') else 1) for k, i in idx.items()}; Pf = tr(P)[keep]
    fN = N[keep]*.42+np.array([0, .10, 1])*.58; fN /= np.linalg.norm(fN, axis=1, keepdims=True); face = [Pf, fN, fU[keep], W[keep], np.ones((len(keep), 3)), fid[keep], np.zeros(len(keep)), rm[np.concatenate(fF)]]
    if 'beard' in o: face, mor = beard(X, face, mor, rm[skF], hair, o['beard'])
    X.skinP = Pf[np.unique(rm[skF])]; X.skinT = Pf[rm[skF]]
    # ── 髪
    hP, hN, hU, hW, hT, _ = vh.prim('Hair'); hP = tr(hP); HC = K.hair(512, hair, sum(map(ord, name)), o.get('ring', 1.)); put('hair', HC); X.top = hP[:, 1].max(); hF = []; hu = hU.copy(); pin = np.zeros(len(hP), bool)
    for mi, F in hT.items():
        n = names[mi]; acc = ('HAIR_02' in n and head in (S, SB)) or ('HAIR_03' in n)
        for k, g in comps(F, len(hP)).items():
            i = np.unique(g); u = hU[i].copy(); u[:, 0] -= np.floor(u[:, 0].min()); w = np.ptp(u[:, 0]); u[:, 0] = (u[:, 0]-u[:, 0].min())/w*.94+.03 if w > .97 or u[:, 0].max() > 1 else u[:, 0]
            if acc: pin[i] = 1; hu[i] = uvin(np.stack([u[:, 0]*.9+.05, .72+.22*np.clip(u[:, 1], 0, 1)], 1), 'misc')
            else: hu[i] = uvin(u, 'hair')
        if not (acc and o.get('nopin')): hF.append(F)
    hF = np.concatenate(hF); X.hc = hc = np.array([0, hd[1]+(X.top-hd[1])*.46, hP[:, 2].mean()*.3+hd[2]*.4]); q = hP[hP[:, 1] > hc[1]]; X.hr = np.array([np.abs(q[:, 0]).max(), X.top-hc[1], np.ptp(q[:, 2])/2]); ny = pos['neck'][1]
    if o.get('hat') in ('kettle', 'straw', 'kerchief'):      # ぼうしから 髪が つき出ない ように
        e = np.linalg.norm((hP-hc)/X.hr, axis=1); k = (e > .985) & (hP[:, 1] > hc[1]-(.02 if o['hat'] != 'kerchief' else .05)); lim = .985+.10*ss(.35, -.1, (hP[:, 1]-hc[1])/X.hr[1])*(o['hat'] != 'kerchief'); hP = np.where((k & (e > lim))[:, None], hc+(hP-hc)*(lim/np.maximum(e, 1e-6))[:, None], hP)
    if o.get('hat') == 'kerchief': hF = hF[~(hP[hF].mean(1)[:, 1] < hd[1]-.02)]
    if old:      # 年よりは 前髪を なくして、ひたいを 見せる
        q = hP[hF].mean(1); hF = hF[~((q[:, 2] > hc[2]+.012) & (np.abs(q[:, 0]) < (.070 if not vh.fem else .2)+.05*(q[:, 1] > hd[1]+.10)))]
    if 'haircut' in o: hF = hF[~(hP[hF].mean(1)[:, 1] < hd[1]+o['haircut'])]
    pinF = pin[hF].all(1); Fh, p_, u_, w_ = sub(hF[~pinF], hP, hu, hW); p_, n_, u_, w_, Fh = reduce(p_, u_, w_, Fh, tris[0]); lo = ss(ny+.05, ny-.12, p_[:, 1])[:, None]*.85; w_ = w_/(w_.sum(1, keepdims=True)+1e-9)*(1-lo)+wt(len(p_), upperChest=1)*lo; c_ = np.array([0, hc[1]-.02, hc[2]*.5]); sn = (p_-c_)*[1, .8, 1]; sn /= np.linalg.norm(sn, axis=1, keepdims=True)+1e-9; n_ = n_*.55+sn*.6; n_ /= np.linalg.norm(n_, axis=1, keepdims=True)+1e-9; B.add(p_, u_, w_, Fh, n_, id=HAIR, sway=ss(hd[1]+.03, ny-.20, p_[:, 1]))
    if pinF.any(): Fh, p_, u_, w_ = sub(hF[pinF], hP, hu, hW); B.add(p_, u_, w_, Fh, C=hx(o.get('pin', 'e8c860')), id=CLOTH)
    bP, bN, bU, bW, bT, _ = vh.prim('Body')
    for mi, F in bT.items():
        if 'HairBack' in names[mi]: a = recolor(vh.image(mi), hair, .74); put('back', a, True); Fh, p_, u_, w_, n_ = sub(F, tr(bP), bU, bW, bN); B.add(p_, uvin(u_, 'back'), wt(len(p_), head=1), Fh, n_, id=HAIR)
    # ── 首と 手
    bP, bN, bU, bW, bT, _ = vb.prim('Body'); bn = [m['name'] for m in vb.J['materials']]; part = lambda k: next((mi for mi in bT if k in bn[mi]), None); X.bP, X.bN, X.bW = bP, bN, bW; mi = part('Body'); skT = bT[mi]; a = vh.image(next((i for i, n in enumerate(names) if 'Body_00_SKIN' in n), mi)) if 0 else vb.image(mi); X.skT = skT
    if skin is not None: a[..., :3] = np.clip(a[..., :3]*hx(skin), 0, 1)
    a[..., 3] = 1; put('skin', a); ax = np.abs(bP[:, 0]); wr = abs(pos['leftHand'][0]); hand = bW[:, [BI['leftHand'], BI['rightHand']]].sum(1); X.wr, X.el, X.ny = wr, abs(pos['leftLowerArm'][0]), ny; X.sh = abs(pos['leftUpperArm'][0]); X.ay = pos['leftHand'][1]
    sel = (ax[skT].min(1) > wr-(o['short'] if 'short' in o else .03)); F, p_, u_, w_ = sub(skT[sel], bP, bU, bW); p_, n_, u_, w_, F = reduce(p_, uvin(u_, 'skin'), w_, F, tris[1]); B.add(p_, u_, w_, F, n_, id=SKIN)
    sel = ((bP[skT][:, :, 1].min(1) > ny-.035) & (ax[skT].max(1) < .095)); F, p_, u_, w_, n_ = sub(skT[sel], bP, bU, bW, bN); B.add(p_, uvin(u_, 'skin'), w_, F, n_, id=SKIN)
    # ── 服
    top(X, vb, bT, bn, part); skirt(X); legs(X, vb, bT, bn, part); extras(X, hair)
    if 'bigbeard' in o: bigbeard(X, *o['bigbeard'])
    if 'walrus' in o: walrus(X, *o['walrus'])
    if old: brows(X, o.get('brows', .0052))
    if 'parted' in o: parted(X)
    # ── 書き出し
    R = B.get(); blob = b''; meta = dict(scale=scale, fem=fem, height=float(X.top), bones=[[b, PARENT.get(b), [round(float(x), 5) for x in pos[b]]] for b in BONES], parts={})
    def w8(a, t): nonlocal blob; k = len(blob); blob += np.asarray(a).astype(t).tobytes(); blob += b'\0'*(-len(blob) % 4); return k
    def dump(k, P, N, U, W, C, I, S_, F, M=None):
        i = np.argsort(-W, 1)[:, :4]; w = np.take_along_axis(W, i, 1); w /= w.sum(1, keepdims=True)+1e-9; w = np.round(w*255); w[:, 0] += 255-w.sum(1); q = dict(nv=len(P), ni=F.size, P=w8(P, np.float32), N=w8(np.c_[np.clip(N, -1, 1)*127, np.zeros(len(P))].round(), np.int8), U=w8(np.clip(U, 0, 1)*65535, np.uint16), C=w8(np.c_[np.clip(C, 0, 1)*255, I+8*np.round(np.clip(S_, 0, 1)*31)], np.uint8), J=w8(i, np.uint8), W=w8(w, np.uint8), F=w8(F, np.uint16)); assert len(P) < 65536
        if M: q['M'] = {m: w8(d, np.float32) for m, d in M.items()}
        meta['parts'][k] = q
    dump('face', *face, M=mor); dump('body', *R); open(f'{OUT}/char/{name}.bin', 'wb').write(blob); json.dump(meta, open(f'{OUT}/char/{name}.json', 'w'), separators=(',', ':')); im = Image.fromarray((np.clip(A, 0, 1)*255).round().astype(np.uint8), 'RGBA')
    if res != A_: im = im.resize((res, res), Image.LANCZOS)
    im.save(f'{OUT}/char/{name}.webp', quality=86, alpha_quality=88, method=6, exact=True); print('PERSON', name, 'face', len(face[7]), 'body', len(R[7]), 'v', len(face[0])+len(R[0]), len(blob)//1024, 'KB', os.path.getsize(f'{OUT}/char/{name}.webp')//1024, 'KB', flush=True)
def iris(a, col):      # ひとみ：上は 暗く、下は 明るく 光を ためる
    b = hx(col); o = recolor(a, col, 1.25); h = a.shape[0]; y = (np.arange(h)/h)[:, None, None]; rgb = o[..., :3]*.78+a[..., :3]*.22; al = a[..., 3:] ; ys = np.flatnonzero((a[..., 3] > .3).any(1)); t = np.clip((np.arange(h)-ys[0])/max(1, np.ptp(ys)), 0, 1)[:, None, None]; rgb = rgb*(.62+.62*ss(.05, .80, t)); rgb = rgb+(np.clip(b*1.25+.22, 0, 1)-rgb)*(ss(.55, .95, t)*.42*(rgb.mean(-1, keepdims=True) > .16)); return np.concatenate([np.clip(rgb, 0, 1), al], -1)
def facepaint(a, P, U, F, v, old, o):      # ほほ・くちびる・鼻の 光、年よりの しわ
    n = 1024; a = np.clip(cv2.resize(a, (n, n), interpolation=cv2.INTER_CUBIC), 0, 1); pos, nor, cov, _ = bake(P, np.zeros_like(P)+[0, 0, 1], U, F, n, n); K.AA[0] = .0006; ey, ex = v.pos['leftEye'][1], abs(v.pos['leftEye'][0]); x, y, z = pos[..., 0], pos[..., 1], pos[..., 2]; c = a[..., :3]; f = cov & (z > v.pos['head'][2]+.02); q = np.hypot((np.abs(x)-ex*1.28)/.021, (y-(ey-.030))/.0125); bl = np.exp(-q*q*1.3)*f; c = c*(1-bl[..., None]*np.array([.0, .10, .09])*(o.get('blush', 1.)))
    lw = np.exp(-(((np.abs(x)-.0)/.013)**2+((y-(P[F][..., 1].min()+.036))/.0045)**2)*1.2)*f; c = c*(1-lw[..., None]*np.array([.02, .16, .13])*(.9 if v.fem else .35))
    if old:
        wr = np.zeros((n, n), np.float32); eo = o['_eo']
        for (x0, y0), (x1, y1), w, k in [((eo+.001, -.004), (eo+.012, -.016), .0008, .80), ((eo+.002, .002), (eo+.0135, -.002), .0008, .75), ((eo+.002, .008), (eo+.012, .012), .0008, .60), ((ex*.55, -.0165), (ex*1.55, -.0185), .0010, .62), ((ex*.62, -.0225), (ex*1.42, -.0255), .0009, .42), ((.0135, -.034), (.0290, -.064), .0013, .85), ((.0235, -.066), (.0245, -.080), .0010, .55), ((0, .048), (.034, .045), .0010, .55), ((0, .057), (.036, .055), .0010, .62), ((0, .067), (.030, .064), .0010, .48), ((.004, .020), (.005, .033), .0008, .45), ((ex*1.50, -.050), (ex*1.62, -.066), .0008, .35)]:
            dx, dy = x1-x0, y1-y0; X_, Y_ = np.abs(x)-x0, y-ey-y0; t = np.clip((X_*dx+Y_*dy)/(dx*dx+dy*dy), 0, 1); d = np.hypot(X_-dx*t, Y_-dy*t+.002*np.sin(t*3.1)); wr = np.maximum(wr, np.exp(-(d/w)**2)*k*np.sin(np.pi*np.clip(t*.86+.07, 0, 1)))
        c = c*(1-(wr*f)[..., None]*np.array([.42, .60, .60])); hol = np.exp(-(((np.abs(x)-ex*1.42)/.013)**2+((y-(ey-.048))/.018)**2))*f; soc = np.exp(-(((np.abs(x)-ex)/.020)**2+((y-(ey-.012))/.010)**2))*f; c = c*(1-hol[..., None]*np.array([.10, .20, .20])-soc[..., None]*np.array([.07, .14, .12])); ns = np.exp(-((x/.011)**2+((y-(ey-.030))/.011)**2))*f; c = c*(1-ns[..., None]*np.array([.0, .16, .15])*o.get('rosy', 1)); c = c*(1-f[..., None]*np.array([.03, .075, .10])*o.get('tan', 1))
    return np.concatenate([np.clip(c, 0, 1), np.ones((n, n, 1), np.float32)], -1)
def aged(P, v, blink, k, o):      # 年よりの 顔：目を 細く、鼻を 大きく、ほほを こけさせる
    ex, ey, ez = v.pos['leftEye']; ex = abs(ex); P = P+blink*k; x, y, z = P[:, 0], P[:, 1], P[:, 2]; m = (np.abs(x) < .010) & (y < ey-.012) & (y > ey-.050); nt = P[m][P[m][:, 2].argmax()]; s = np.sign(x); nz = o.get('nose', 1.)
    g = np.exp(-(((x-0)/.0135)**2+((y-nt[1])/.0125)**2+((z-nt[2])/.020)**2)); d = np.zeros_like(P); d[:, 2] += g*.0092*nz; d[:, 1] -= g*.0030*nz; d[:, 0] += s*np.exp(-(((np.abs(x)-.007)/.006)**2+((y-nt[1])/.010)**2+((z-nt[2])/.022)**2))*.0036*nz
    c = np.exp(-(((np.abs(x)-ex*1.35)/.014)**2+((y-(ey-.046))/.017)**2))*(z > ez-.05); pl = 1-2.4*o.get('plump', 0); d[:, 2] -= c*.0046*pl; d[:, 0] -= s*c*.0034*pl; j = np.exp(-(((np.abs(x)-ex*1.10)/.014)**2+((y-(ey-.074))/.013)**2))*(z > ez-.05); d[:, 1] -= j*.0044; d[:, 2] += j*.0022; d[:, 0] += s*j*.0012; return P+d
def bigbeard(X, L, W, col):      # 胸まで ある ひげ と 口ひげ（立体）
    p = X.skinP; q = p[np.abs(p[:, 0]) < .012]; chin = q[:, 1].min(); mouth = chin+.036; ey = X.pos['leftEye'][1]; zc = X.pos['head'][2]+.004; cy = X.B; nx, ny_ = 27, 15; A = np.linspace(-1.42, 1.42, nx); Ps, Us = [], []
    def rf(a, y): d = np.array([math.sin(a), math.cos(a)]); m = np.abs(p[:, 1]-max(y, chin+.004)) < .010; r = (np.stack([p[m][:, 0], p[m][:, 2]-zc], 1)@d).max() if m.any() else .07; return max(r, .05)
    R0 = {}
    for j in range(ny_):
        t = j/(ny_-1)
        for i, a in enumerate(A):
            aa = abs(a); yt = mouth-.009+.066*float(ss(.42, 1.30, aa)); yb = chin-L*(.10+.90*max(0, math.cos(a*.98))**1.15)-.010*math.sin(a*15+1); y = yt+(yb-yt)*t; r = rf(a, y); u = max(0., (chin-y)/L); bul = W*math.sin(math.pi*min(1, .06+t*.98))**.75*(.45+.55*math.cos(a*.9)); r = (r+.0035+bul)*(1-.62*u**1.4)+.0045*math.sin(a*21+t*2.4)*(.3+t); fz = .020*u; Ps.append((math.sin(a)*r, y, zc+math.cos(a)*r+fz)); Us.append((.5+a/2.84*.94, .03+.94*t))
    P = np.array(Ps); F = grid(nx, ny_); F = orient(P, F, P-np.array([0, 0, zc])*1.0-np.array([0, 1, 0])*P); sh = np.clip(.90+.16*np.array(Us)[:, 1:2], 0, 1)*np.ones((1, 3)); X.B.add(P, uvin(np.array(Us), 'hair'), wt(len(P), head=1), F, C=sh, id=HAIR)
    zf = lambda x, y: skinz(X, x, y) or zc+.05
    for s in (-1, 1):
        C = [(s*(.002+.060*t), mouth+.0115-.026*t**1.7+.006*math.sin(t*3.1), zf(s*(.002+.060*t), mouth+.010-.010*t)+.0050-.004*t) for t in np.linspace(0, 1, 9)]; sweep(X, C, lambda k: ((.0098*math.sin(math.pi*min(1, .22+k*.80))**.7+.0010), (.0112*math.sin(math.pi*min(1, .24+k*.78))**.7+.0010)), 'hair', lambda P: wt(len(P), head=1), n=9, closed=False, id=HAIR)
def walrus(X, r=.019, drop=.052, w=.052):      # 口を かくす ふとい 口ひげ と もみあげ
    p = X.skinP; q = p[np.abs(p[:, 0]) < .012]; chin = q[:, 1].min(); mouth = chin+.036; zc = X.pos['head'][2]+.004; ey = X.pos['leftEye'][1]; zf = lambda x, y: skinz(X, x, y) or zc+.05
    for s in (-1, 1):
        for k, (dy, f, dz) in enumerate(((.012, 1., .006), (.002, .82, .009), (.018, .62, .004))):
            C = []
            for t in np.linspace(0, 1, 11): x = s*(.001+w*t*(1-.10*k)); y = mouth+dy-drop*t**2.1+.007*math.sin(t*3.1); C.append((x, y, zf(x, max(y, mouth-.004))+dz-.006*t**2))
            sweep(X, C, lambda q: (r*f*math.sin(math.pi*min(1, .26+q*.735))**.65+.0008, r*1.05*f*math.sin(math.pi*min(1, .28+q*.715))**.65+.0008), 'hair', lambda P: wt(len(P), head=1), n=10, closed=False, id=HAIR)
def parted(X):      # まん中で 分けた 白髪と、うしろの おだんご
    p = X.skinP; hc, hr = X.hc, X.hr; ey = X.pos['leftEye'][1]
    for s in (-1, 1):
        for k, (dy, rr, l) in enumerate(((0, .0165, 1.), (-.013, .0125, .97), (.013, .0125, 1.02))):
            C = []
            for t in np.linspace(0, 1, 11): a = .02+1.62*t; b = .92+.62*t**1.15; e = .965-.006*k; C.append((s*hr[0]*e*l*math.sin(b)*math.sin(a), hc[1]+hr[1]*e*math.cos(b)+dy*(1-t*.4), hc[2]+hr[2]*e*l*math.sin(b)*math.cos(a)))
            sweep(X, C, lambda q: (rr*math.sin(math.pi*min(1, .24+q*.74))**.55+.0004, rr*.72*math.sin(math.pi*min(1, .24+q*.74))**.55+.0004), 'hair', lambda P: wt(len(P), head=1), n=9, closed=False, id=HAIR)
    c = np.array([0, hc[1]-hr[1]*.30, hc[2]-hr[2]*1.18]); n, m = 14, 9; Ps, Us = [], []
    for j in range(m):
        for i in range(n): a = i/n*2*math.pi; b = j/(m-1)*math.pi; q = np.array([math.sin(b)*math.sin(a), math.cos(b), math.sin(b)*math.cos(a)]); Ps.append(c+q*np.array([.042, .038, .034])*(1+.05*math.sin(a*3+b*5))); Us.append((i/n, j/(m-1)))
    Ps = np.array(Ps); F = grid(n, m, True); X.B.add(Ps, uvin(np.array(Us), 'hair'), wt(len(Ps), head=1), closed(Ps, F), id=HAIR)
def skinz(X, x, y):      # 顔の 表面の 奥ゆき（まっすぐ 前から 見て、いちばん 手前）
    T = X.skinT; a, b, c = T[:, 0], T[:, 1], T[:, 2]; d = (b[:, 1]-c[:, 1])*(a[:, 0]-c[:, 0])+(c[:, 0]-b[:, 0])*(a[:, 1]-c[:, 1]); d = np.where(np.abs(d) < 1e-12, 1e-12, d); u = ((b[:, 1]-c[:, 1])*(x-c[:, 0])+(c[:, 0]-b[:, 0])*(y-c[:, 1]))/d; v = ((c[:, 1]-a[:, 1])*(x-c[:, 0])+(a[:, 0]-c[:, 0])*(y-c[:, 1]))/d; w = 1-u-v; m = (u > -1e-4) & (v > -1e-4) & (w > -1e-4); z = u*a[:, 2]+v*b[:, 2]+w*c[:, 2]; return z[m].max() if m.any() else None
def brows(X, r):      # ふさふさの まゆ（目の 形の 上に そわせる）
    ey = X.pos['leftEye'][1]; ew = X.eyebox
    for s in (-1, 1):
        C = []
        for t in np.linspace(0, 1, 9): x = s*(ew[0]*.92+(ew[1]*.98-ew[0]*.92)*t); y = ew[3]+.0085+.0030*math.sin(t*2.7)-.0070*t**2; z = skinz(X, x, y); z = z if z is not None else C[-1][2]-.004; C.append((x, y, z+.0012))
        sweep(X, C, lambda k: (r*.62*math.sin(math.pi*min(1, .20+k*.78))**.6+.0004, r*math.sin(math.pi*min(1, .22+k*.76))**.6+.0004), 'hair', lambda P: wt(len(P), head=1), n=8, closed=False, id=HAIR)
def beard(X, face, mor, F, hair, L):      # あごひげ：顔の 下半分を ふくらませて 毛の 絵を はる
    P, N, U, W, C, I, S_, Fa = face; hd = X.pos['head']; cy = P[np.unique(F)][:, 1]; sk = np.unique(F); p = P[sk]; mid = np.abs(p[:, 0]) < .012; chin = p[mid][:, 1].min(); fz = p[mid & (p[:, 1] < chin+.03)][:, 2].max(); mouth = chin+.036; ey = X.pos['leftEye'][1]
    def f(q):      # ひげの 生える ところ（>0）
        x, y, z = np.abs(q[:, 0]), q[:, 1], q[:, 2]; top_ = mouth-.004+.050*ss(.026, .062, x)-.0*z; a = top_-y; mu = .0085-np.hypot((y-(mouth+.0105))/1., 0)-.0*x-.004*ss(.012, .026, x); lip = np.hypot(x/.021, (y-(mouth-.001))/.0085)-1; return np.maximum(np.minimum(a, lip*.010), np.minimum(mu, .024-x+.004))
    g = f(P); k = g[F].max(1) > -.005; back = P[F][:, :, 2].mean(1) > hd[2]-.030; Fb = F[k & back]; i = np.unique(Fb); m = np.full(len(P), -1); m[i] = np.arange(len(i)); q = P[i]; a = np.clip(g[i]/.012, -.35, 1); nn = normals(P, F)[i]; dn = np.clip((mouth+.004-q[:, 1])/.045, 0, 1); d = nn*.55+np.array([0, -.55, .35])*dn[:, None]; ln = np.where(a > 0, .0035+(L*.42)*dn**1.3*np.clip(1-np.abs(q[:, 0])/.075, .12, 1), -.002+.004*np.maximum(a, 0)); Q = q+d*(ln*np.clip(a, 0, 1)+.0012*np.sign(a))[:, None]
    u = np.stack([.5+q[:, 0]/.19, np.clip((mouth+.05-q[:, 1]+dn*.03)/.13, .02, .98)], 1); n = 256; y, x = np.mgrid[0:n, 0:n].astype(np.float32)/n; r = np.random.default_rng(8); b = hx(hair); s = np.interp((x+.03*np.sin(y*9)+(x-.5)*y*-.35)*64, np.arange(65), r.normal(0, 1, 65))*.6+np.interp((x+(x-.5)*y*-.3)*22, np.arange(23), r.normal(0, 1, 23))*.6; c = b[None, None]*(1-.10*y[..., None]); c = mix(c, b*[.55, .48, .60], ss(.1, 1.2, s)*.7); c = mix(c, np.clip(b*1.25+.05, 0, 1), ss(.3, 1.3, -s)*.5); cell = 'scarf' if 'scarf' not in X.o else 'over2' if 'shawl' not in X.o else 'legs'; ps, _, cv_, _ = bake(q, nn, u, m[Fb], n, n); K.AA[0] = .0010; ga = f(ps.reshape(-1, 3)).reshape(n, n); jg = np.interp(x*46, np.arange(47), r.normal(0, 1, 47))*.0011+np.interp((x+y*.2)*90, np.arange(120), r.normal(0, 1, 120))*.0007; al = np.where(cv_, ss(-.0012, .0012, ga+jg-.0008), 0); al = cv2.dilate(al.astype(np.float32), np.ones((3, 3)))*(1-cv_)+al*cv_; X.put(cell, np.concatenate([c, al[..., None]], -1).astype(np.float32)); nv = len(P); NQ = nn*.6+np.array([0, -.1, .5]); NQ /= np.linalg.norm(NQ, axis=1, keepdims=True)
    face = [np.concatenate([P, Q]), np.concatenate([N, NQ]), np.concatenate([U, uvin(u, cell)]), np.concatenate([W, W[i]]), np.concatenate([C, np.ones((len(i), 3))]), np.concatenate([I, np.full(len(i), HAIR)]), np.concatenate([S_, np.zeros(len(i))]), np.concatenate([Fa, m[Fb]+nv])]; X.beardcell = cell; return face, {k_: np.concatenate([d_, d_[i]*(1-.0*dn[:, None])]) for k_, d_ in mor.items()}
def top(X, vb, bT, bn, part):
    o, pos, bP, bN, bW = X.o, X.pos, X.bP, X.bN, X.bW; mi = part('Tops'); a = vb.image(mi); U0 = vb.prim('Body')[2]
    if X.fem and o.get('_sh') is None: v0 = VRM(SH); a = v0.image(next(i for i, m in enumerate(v0.J['materials']) if 'Tops' in m['name']))
    C_ = comps(bT[mi], len(bP)); big = sorted(C_.values(), key=len, reverse=True); hy, sy, cy = pos['hips'][1], pos['spine'][1], pos['chest'][1]; ny = X.ny; X.yW = yW = (sy+(cy-sy)*.80) if X.fem else hy+(sy-hy)*.42
    if X.fem: keep = [f for f in big if len(f) in (726, 400)]
    else: keep = [f for f in big if len(f) in (1200, 515)]+[f for f in big if len(f) <= 3 and np.abs(bP[f][..., 0]).max() < .3 and bP[f][..., 1].min() > 1.2]
    F = np.concatenate(keep); P = bP.copy(); N = bN.copy()
    if not X.fem:      # 腰を しめる
        k = 1-.17*ss(yW+.20, yW+.02, P[:, 1])*(np.abs(P[:, 0]) < .30); P[:, 0] *= k; P[:, 2] = P[:, 2]*k; F = F[P[F][:, :, 1].max(1) > yW-.03]; w = o.get('slim', .0); P = P-N*w*(np.abs(P[:, 0]) < .3)[:, None]
    if X.fem: zt = .052*(ny/1.35); k = ss(yW+.02, yW+.09, P[:, 1])*ss(ny-.02, ny-.09, P[:, 1])*(np.abs(P[:, 0]) < .13); P[:, 2] = np.where(P[:, 2] > zt, zt+(P[:, 2]-zt)*(1-.36*k), P[:, 2])
    if 'bulk' in o: P = P+N*o['bulk']*ss(yW, yW+.06, P[:, 1])[:, None]*(np.abs(P[:, 0]) < X.wr-.05)[:, None]
    if 'belly' in o: b = np.exp(-((P[:, 1]-(yW+.045))/.105)**2)*np.exp(-(P[:, 0]/.13)**2)*(np.abs(P[:, 0]) < .22); P[:, 2] += o['belly']*b*ss(-.06, .05, P[:, 2]); P[:, 0] *= 1+.22*np.exp(-((P[:, 1]-(yW+.03))/.10)**2)*(np.abs(P[:, 0]) < .20)
    F, p, n, u, w = sub(F, P, N, U0, bW); u = np.clip(u, 0, 1); reg = (np.abs(p[:, 0]) > (.10 if X.fem else .17)).astype(float); arm = w[:, [BI[b] for b in ('leftUpperArm', 'rightUpperArm', 'leftLowerArm', 'rightLowerArm', 'leftHand', 'rightHand')]].sum(1); isl = np.zeros(len(p)); 
    for k, f in comps(F, len(p)).items(): i = np.unique(f); isl[i] = 1 if np.abs(p[i][:, 0]).max() > .3 else 0
    X.tp = p; X.rad = lambda y, th, h=.03, pts=p[isl < .5]: radius(pts, y, th, h)
    if not X.fem:      # 肩の あき（フードの あった ところ）に 下着を しく
        s = X.skT[(bP[X.skT][:, :, 1].min(1) > ny-.17) & (np.abs(bP[X.skT][:, :, 0]).max(1) < .175) & (bP[X.skT][:, :, 1].max(1) < ny+.062)]; Fy, py, nny, wy = sub(s, bP, bN, bW); py = py+nny*.007; rho = (np.hypot(py[:, 0], py[:, 2]+.01)*.9+(ny+.07-py[:, 1])*.8); th = np.arctan2(py[:, 0], py[:, 2]+.01); uy = np.stack([.5+np.sin(th)*rho*.85, .205-np.cos(th)*rho*.68], 1); F = np.concatenate([F, Fy+len(p)]); p = np.concatenate([p, py]); n = np.concatenate([n, nny]); u = np.concatenate([u, uy]); w = np.concatenate([w, wy]); isl = np.concatenate([isl, np.full(len(py), 2.)])
    S_ = 1024; q, nn, cov, ex = bake(p, n, u, F, S_, S_, isl[:, None]); l = cv2.resize(a[..., :3]@np.array([.3, .6, .1], np.float32), (S_, S_), interpolation=cv2.INTER_CUBIC); lo, hi = np.percentile(l[cov], 4), np.percentile(l[cov], 93); sh = np.clip((l-lo)/(hi-lo), 0, 1); r = ex[..., 0]
    if not X.fem: b = cv2.GaussianBlur(sh, (0, 0), 18); m = (r < .5)*ss(yW+.10, yW+.04, q[..., 1]); sh = sh+(b-sh)*m; sh = np.where(r > 1.5, 1, sh)
    K.AA[0] = .0009; g = Ctx(); g.x, g.y, g.z = q[..., 0], q[..., 1], q[..., 2]; g.n = nn; g.sh = sh; g.ax = np.abs(g.x); g.tor = r < .5; g.slv = (r > .5) & (r < 1.5); g.yoke = r > 1.5; g.t = (g.y-yW)/(ny-yW); g.th = np.arctan2(g.x, g.z); g.s = g.th*.125; g.phi = np.arctan2(g.z-pos['leftHand'][2]*.5, g.y-X.ay)*.060; g.front = g.z > .0; g.shape = (S_, S_); g.w = weave(g.shape); X.g = g
    c = o['top'](X, g); c = np.clip(c, 0, 1); X.put('tops', bleed(c.astype(np.float32), cov)); idv = o.get('topid', CLOTH); B = X.B; sw = np.where(isl == 1, ss(X.wr-.06, X.wr+.05, np.abs(p[:, 0]))*.25, 0); B.add(p, uvin(u, 'tops', 1), w, F, n, id=idv, sway=sw)
def radius(pts, y, th, h=.03):
    m = np.abs(pts[:, 1]-y) < h; q = pts[m][:, [0, 2]]; d = np.stack([np.sin(th), np.cos(th)], 1); return np.maximum((q@d.T).max(0), .03) if len(q) > 4 else np.full(len(th), .1)
def lathe(X, cell, rings, n, wf, a0=0., a1=2*np.pi, id=CLOTH, sway=0., C=None, vs=None, mirror=True, urange=(0, 1)):
    """rings: [(y, r)] y,r は 数か 角度の 関数。u=|角度|（左右 おなじ 絵）"""
    wrap = abs(a1-a0) > 6.28; th = np.linspace(a0, a1, n, endpoint=not wrap); th = np.where(th > np.pi, th-2*np.pi, th) if wrap else th; R = len(rings); Ps = []
    for y, r in rings: r_ = r(th) if callable(r) else np.full(n, float(r)); y_ = y(th) if callable(y) else np.full(n, float(y)); Ps.append(np.stack([np.sin(th)*r_, y_, np.cos(th)*r_], 1))
    P = np.concatenate(Ps); m = (a0+a1)/2; tw = np.where(th > np.pi, th-2*np.pi, th); u = np.abs(tw)/np.pi if wrap else np.abs(th-m)/((a1-a0)/2) if mirror else (th-a0)/(a1-a0); u = urange[0]+(urange[1]-urange[0])*u; v = np.linspace(0, 1, R) if vs is None else np.asarray(vs); U = np.stack([np.tile(u, R), np.repeat(v, n)], 1); t = np.repeat(np.linspace(0, 1, R), n); F = grid(n, R, wrap)
    F = orient(P, F, np.stack([np.tile(np.sin(th), R), np.full(n*R, .15), np.tile(np.cos(th), R)], 1)); X.B.add(P, uvin(U, cell), wf(P, t), F, C=(1, 1, 1) if C is None else C, id=id, sway=sway(t) if callable(sway) else sway); return P, F
def legw(p, t):
    k = np.clip(p[:, 0]/.09, -1, 1)*.5+.5; g = np.clip(t*1.1, 0, 1)**1.2; w = np.zeros((len(p), len(BONES))); w[:, BI['hips']] = 1-g*.80; w[:, BI['leftUpperLeg']] = g*.52*k; w[:, BI['rightUpperLeg']] = g*.52*(1-k); w[:, BI['leftLowerLeg']] = g*.28*k; w[:, BI['rightLowerLeg']] = g*.28*(1-k); return w
def legs_(p, t):      # みじかい すそ：ももに ついて いく
    k = ss(-.05, .05, p[:, 0]); g = np.clip(t*1.25, 0, 1)**1.1*.87; w = np.zeros((len(p), len(BONES))); w[:, BI['hips']] = 1-g; w[:, BI['leftUpperLeg']] = g*k; w[:, BI['rightUpperLeg']] = g*(1-k); return w
def cellgrid(w, h): v, u = np.mgrid[0:h, 0:w].astype(np.float32); return (u+.5)/w, (v+.5)/h
def skirt(X):
    o, yW, pos = X.o, X.yW, X.pos; k = o['skirt']; hem, rb, pl = k.get('hem', .10), k.get('r', .34), k.get('pleat', 9); amp = k.get('amp', .055); n, m = k.get('n', 56), 11; hipy = pos['hips'][1]-.07; bp = X.bP[(np.abs(X.bP[:, 0]) < .22)]; base = lambda th: X.rad(yW, th, .025)-.004; hipr = lambda th: np.maximum(radius(bp, hipy, th, .05)*k.get('hip', 1)+.022*k.get('hip', 1), base(th)*1.02)
    fold = lambda th, t: (np.cos(th*pl+.6*np.cos(th*2))*.72+.28*np.cos(th*(pl*2+1)+1.0*np.cos(th*3)))*amp*ss(.02, .75, t)*(.35+.65*t)
    def ring(t, lift=0.): 
        y = (yW+.012)*(1-t)+hem*t; tt = np.clip((yW-y)/(yW-hipy), 0, 1)**.8; f = np.clip((hipy-y)/(hipy-hem), 0, 1); return y, lambda th: (base(th)*(1-tt)+hipr(th)*tt)*(1-f**.85)+np.maximum(rb, hipr(th)*1.03)*f**.85+fold(th, t)*rb*2.2+lift*(1+.25*t)
    ts = np.linspace(0, 1, m); R = [ring(t) for t in ts]; vs = list(ts*.965); y1, r1 = R[-1]; R += [(y1-.004, lambda th: r1(th)-.008), (y1+.03, lambda th: r1(th)-.016)]; vs += [.985, 1.0]; X.ring, X.fold = ring, fold; sw = lambda t: np.clip(t*1.08, 0, 1)**1.6*.8
    lw = legs_ if hem > .38 else legw; X.lw = lw; lathe(X, 'skirt', R, n, lw, sway=sw, vs=vs); W_, H_ = 1024, 512; u, v = cellgrid(W_, H_); th = u*np.pi; t = np.clip(v/.965, 0, 1); K.AA[0] = .0014; g = Ctx(); g.u, g.v, g.t, g.th = u, v, t, th; L = yW-hem; g.y = (1-t)*L; g.s = th*(.13+(rb-.13)*np.clip(t*1.4, 0, 1)); f = fold(th, t)/(amp+1e-9); g.f = f; r = np.random.default_rng(3); fine = np.interp((th+.10*np.sin(t*3+th*4))*14, np.arange(60), r.normal(0, 1, 60)); ga = np.interp((th+.05*np.sin(t*6+th*3))*26, np.arange(90), r.normal(0, 1, 90)); g.sh = np.clip(.62+.62*f*ss(.05, .55, t)+.16*fine*ss(.02, .3, t)+.22*ga*ss(.42, .02, t)-.18*ss(.06, .0, t)+.10*(t-.3), 0, 1); g.w = weave((H_, W_), .025); c = o['skirt']['paint'](X, g); c = c*(1-.55*ss(.978, .992, v))[..., None]; X.put('skirt', c)
    if 'over' in k:      # 上に かさねる 布（まえかけ・割れた 上着）
        q = k['over']; a0, a1 = q.get('a', (.55, 2*np.pi-.55)); t1 = q.get('t', .92); rr = [ring(t_, .017) for t_ in np.linspace(0, t1, 10)]; cv = q.get('curve', 0.)
        if cv: rr = [((lambda th, y=y, i=i: y+cv*(i/9)*np.abs(np.where(th > np.pi, th-2*np.pi, th))**2), r) for i, (y, r) in enumerate(rr)]
        ye, re = rr[-1]; rr.append((((lambda th: ye(th)-.002) if callable(ye) else ye-.002), lambda th: re(th)-.007)); lathe(X, 'over1', rr, q.get('n', 26), lambda P, t: lw(P, t*t1), a0, a1, sway=lambda t: sw(t*t1), vs=list(np.linspace(0, .98, 10))+[1.]); u, v = cellgrid(256, 512); g = Ctx(); g.u, g.v = u, v; g.t = v; m_ = (a0+a1)/2; g.th = m_+u*(a1-a0)/2 if m_ < 1 else m_-u*(a1-a0)/2; g.L = (yW-hem)*t1; g.y = (1-v)*g.L; g.half = (a1-a0)/2; g.s = u*g.half*(.14+(rb-.14)*np.clip(v*1.3, 0, 1)); g.e = (1-u)*g.half*(.14+(rb-.14)*np.clip(v*1.3, 0, 1)); f = fold(g.th, v*t1)/(amp+1e-9); r = np.random.default_rng(6); ga = np.interp((np.abs(g.th)+.05*np.sin(v*6+g.th*3))*26, np.arange(180), r.normal(0, 1, 180)); fi = np.interp((np.abs(g.th)+.10*np.sin(v*3+g.th*4))*12, np.arange(90), r.normal(0, 1, 90)); g.sh = np.clip(.64+.60*f*ss(.05, .55, v)+.16*fi*ss(.02, .3, v)+.20*ga*ss(.42, .02, v)-.15*ss(.05, 0, v)+.08*(v-.3), 0, 1); g.w = weave((512, 256), .025); X.put('over1', q['paint'](X, g))
def legs(X, vb, bT, bn, part):
    o, pos, bP, bN, bW = X.o, X.pos, X.bP, X.bN, X.bW; hem = o['skirt'].get('hem', .1); kn = pos['leftLowerLeg'][1]; bt = o.get('boots', dict(c='5a3a26')); ht = bt.get('h', .30 if X.fem else .34)*(kn/.555); mi = part('Shoes'); F, p, n, u, w = sub(bT[mi], bP, bN, vb.prim('Body')[2], bW); u = np.clip(u, 0, 1); q, nn, cov, _ = bake(p, n, u, F, 256, 256); K.AA[0] = .0014; c = hx(bt['c'])[None, None]*leather((256, 256))[..., None]; y = q[..., 1]; c = c*(.80+.20*ss(.02, .09, y))[..., None]; c = mix(c, hx(bt['c'], .50), 1-ss(.012, .016, y)); c = mix(c, hx(bt.get('edge', 'c9a066'), .9), line(y-.0195, .0011)*dash(np.arctan2(q[..., 0], q[..., 2])*.09, .010)); c = mix(c, hx(bt['c'], .62), line(q[..., 2]-.075*(1 if X.fem else 1.35)+(np.abs(np.abs(q[..., 0])-.05)*.8), .0014)*(y > .03)); X.put('shoe', bleed(c.astype(np.float32), cov)); X.B.add(p, uvin(u, 'shoe'), w, F, n)
    if hem < .16 and not bt.get('show'): return
    for sg, b in ((1, 'left'), (-1, 'right')):
        kx, ky, kz = pos[b+'LowerLeg']; fx, fy, fz = pos[b+'Foot']; s_ = bP[(bP[:, 0]*sg > .004) & (bW[:, [BI[b+'LowerLeg'], BI[b+'UpperLeg'], BI[b+'Foot']]].sum(1) > .5)]; cen = lambda y: np.array([kx+(fx-kx)*np.clip((ky-y)/(ky-fy), 0, 1), kz+(fz-kz)*np.clip((ky-y)/(ky-fy), 0, 1)])
        def tube(cell, ys, off, v0=0., v1=1., n=16, fl=0.):
            th = np.linspace(0, 2*np.pi, n, endpoint=False); Ps, Us = [], []
            for j, (y, of) in enumerate(zip(ys, off)):
                ce = cen(y); m = np.abs(s_[:, 1]-y) < .035; pts = s_[m][:, [0, 2]]-ce; d = np.stack([np.sin(th), np.cos(th)], 1); r = (pts@d.T).max(0) if m.sum() > 5 else np.full(n, .05); r = np.minimum(np.clip(r, .03, .10), .056 if y < lo+.06 and cell == 'shaft' else 9)+of*(kn/.56 if X.fem else 1); Ps.append(np.stack([ce[0]+np.sin(th)*r, np.full(n, y), ce[1]+np.cos(th)*r], 1)); Us.append(np.stack([np.abs(np.where(th > np.pi, th-2*np.pi, th))/np.pi, np.full(n, v0+(v1-v0)*j/(len(ys)-1))], 1))
            P = np.concatenate(Ps); k = ss(fy+.05, fy-.02, P[:, 1]); k2 = ss(ky-.05, ky+.08, P[:, 1]); w = np.zeros((len(P), len(BONES))); w[:, BI[b+'Foot']] = k; w[:, BI[b+'UpperLeg']] = k2; w[:, BI[b+'LowerLeg']] = 1-k-k2; X.B.add(P, uvin(np.concatenate(Us), cell), w, orient(P, grid(n, len(ys), True), P-np.array([kx, 0, kz])*[1, 0, 1]-[0, 1, 0]*P))
        lo = .125 if X.fem else .070; cu = bt.get('cuff', 1); ys = [lo, lo+.03, lo+.08, lo+(ht-lo)*.55, ht-.05, ht-.02]; of = [.012, .010, .011, .012, .014, .016]
        if cu: ys += [ht, ht+.004, ht-.048, ht-.050]; of += [.018, .026, .030, .020]
        else: ys += [ht, ht+.002]; of += [.017, .009]
        tube('shaft', ys, of)
        if hem > ht: top_ = min(hem+.16, .80*kn/.555); yy = np.linspace(ht-.03, top_, 6); tube('legs', yy, [o.get('legfit', .010)+(.012*np.sin(i*2.1)**2 if not X.fem else 0) for i in range(6)])
    u, v = cellgrid(256, 256); c = hx(bt['c'])[None, None]*leather((256, 256), 7)[..., None]; c = c*(.86+.20*np.cos(u*3.1)*.5)[..., None]
    for y0 in (.12, .30, .48): c = c*(1-.30*np.exp(-((v-y0-.03*np.cos(u*5))/.018)**2))[..., None]
    if bt.get('strap'): [c.__setitem__(slice(None), mix(mix(c, hx(bt['c'], .55), line(v-y0, .040)), hx(bt['strap']), line(v-y0, .026))) for y0 in (.20, .40)]
    if bt.get('lace'):      # 前の 編みひも
        x = u*np.pi*.05; d = np.abs(x-.012*tri(v*7)); c = mix(c, hx(bt['c'], .5), (1-ss(.013, .015, x))*(v < .62)); c = mix(c, hx(bt['lace']), line(d, .0017)*(v < .62)*1.)
    if cu: m = ss(.74, .76, v); c = mix(c, hx(bt.get('cuffc', bt['c']), 1.12 if 'cuffc' not in bt else 1)[None, None]*leather((256, 256), 9)[..., None], m); c = mix(c, hx(bt.get('edge', 'c9a066')), line(v-.955, .007)*dash(u*.157, .010)); c = c*(1-.25*ss(.99, 1., v))[..., None]
    X.put('shaft', c)
    if getattr(X, 'beardcell', '') != 'legs': lg = hx(o.get('legs', 'd9cdb4')); sh = np.clip(.75+.3*np.cos(u*3.1)-.25*np.abs(np.sin(v*9+u*2))**6, 0, 1); c = cut(None, lg, sh)*weave((256, 256), .05)[..., None]; X.put('legs', c)
def rings_at(X, y, off): return lambda th: X.rad(y, th, .025)+off
def extras(X, hair):
    o, pos, B, yW, ny, hc, hr = X.o, X.pos, X.B, X.yW, X.ny, X.hc, X.hr; u, v = cellgrid(256, 256)
    # misc：上 .30=ベルト, .32-.46=金, .50-.64=革, .70-.98=白（頂点の 色を かける）
    c = np.ones((256, 256, 3), np.float32)*.96; b = o.get('belt'); bc = hx(b['c'] if isinstance(b, dict) else b or '5a3a24'); m = v < .31; t = v/.30; q = bc[None, None]*leather((256, 256), 5)[..., None]*(1.08-.30*np.abs(t-.45))[..., None]; q = mix(q, bc*.5, ss(.06, .02, t)+ss(.94, .98, t)); st = 'e0c088' if not isinstance(b, dict) else b.get('stitch', 'e0c088'); q = mix(q, hx(st), (line(t-.14, .028)+line(t-.86, .028))*dash(u*.40, .013))
    if isinstance(b, dict) and b.get('motif'): a, d = motif(b['motif'], u*.40, (t-.5)*2.4, .034, .02); q = mix(q, hx(b.get('mc', st)), a*(np.abs(t-.5) < .3))
    c = np.where(m[..., None], q, c); g = ss(.32, .46, v); gold = mix(mix(np.zeros((256, 256, 3), np.float32)+hx('b27a28'), hx('f6d878'), ss(.1, .45, g)), hx('fff6c8'), np.exp(-((g-.55)/.10)**2)); c = np.where(((v > .315) & (v < .48))[..., None], gold, c); c = np.where(((v > .49) & (v < .66))[..., None], hx(o.get('strapc', '6a4428'))[None, None]*leather((256, 256), 3)[..., None], c); X.put('misc', c.astype(np.float32)); strip = lambda U_, a, b_: uvin(np.stack([U_[:, 0], a+(b_-a)*U_[:, 1]], 1), 'misc')
    def solid(P, F, W_, kind='gold', C=(1, 1, 1), id=None, sway=0.): a, b_ = dict(gold=(.33, .46), leather=(.50, .65), white=(.72, .96))[kind]; P = np.asarray(P, float); F = closed(P, np.asarray(F)); N = normals(P, F); U_ = np.stack([np.full(len(P), .5)+N[:, 0]*.3, np.clip(.5-N[:, 1]*.45, 0, 1)], 1); B.add(P, strip(U_, a, b_), W_, F, N, C=C, id=(METAL if kind == 'gold' else CLOTH) if id is None else id, sway=sway)
    X.solid = solid
    if b:
        hh = (b.get('w', .021) if isinstance(b, dict) else .021); n = 36; dy = b.get('dy', 0) if isinstance(b, dict) else 0; th = np.linspace(0, 2*np.pi, n, endpoint=False); Ps, Us = [], []
        for j, (d, e) in enumerate(((hh, .000), (hh, .007), (0, .009), (-hh, .008), (-hh, .001))): r = (np.maximum(X.rad(yW, th, .03), X.ring(.02)[1](th)) if not dy else X.ring(-dy/(yW-X.o['skirt']['hem']))[1](th))+.002+e+(.016 if 'tabard' in o else 0); Ps.append(np.stack([np.sin(th)*r, np.full(n, yW+dy+d+.004), np.cos(th)*r], 1)); Us.append(np.stack([np.abs(np.where(th > np.pi, th-2*np.pi, th))/np.pi, np.full(n, (0, .02, .5, .98, 1)[j])], 1))
        P = np.concatenate(Ps); X.beltz = P[2*n, 2]; B.add(P, strip(np.concatenate(Us), .002, .298), wt(len(P), hips=.6, spine=.4), orient(P, grid(n, 5, True), P*[1, 0, 1]))
        if not isinstance(b, dict) or b.get('buckle', 1): box(X, [0, yW+dy+.004, X.beltz+.003], [.020, hh*1.35, .004], wt, 'gold', hole=1)
        if isinstance(b, dict) and b.get('pouch'): pouch(X, 1 if b['pouch'] > 0 else -1, b.get('pc', '7a5230'))
    if 'scarf' in o: scarf(X, o['scarf'])
    if 'shawl' in o: shawl(X, o['shawl'])
    if 'collar' in o: collar(X, o['collar'])
    if 'cape' in o: cape(X, o['cape'])
    if o.get('hat'): hat(X, o['hat'], o.get('hatc'))
    if 'armor' in o: armor(X, o['armor'])
    if 'tabard' in o: tabard(X, o['tabard'])
    for f in o.get('more', []): f(X)
def box(X, c, s, w, kind='gold', hole=0, C=(1, 1, 1), bones=None, rot=0.):      # 角を おとした 小箱
    c, s = np.array(c, float), np.array(s, float); P, F = [], []; W_ = bones or dict(hips=.6, spine=.4)
    def ringbox(a, b, z): return [(sx*(a-e), sy*(b-f), z) for sx, sy, e, f in ((-1, -1, .22*a, 0), (1, -1, .22*a, 0), (1, -1, 0, .22*b), (1, 1, 0, .22*b), (1, 1, .22*a, 0), (-1, 1, .22*a, 0), (-1, 1, 0, .22*b), (-1, -1, 0, .22*b))]
    if hole: L = [ringbox(s[0], s[1], -s[2]), ringbox(s[0], s[1], s[2]*.4), ringbox(s[0]*.92, s[1]*.92, s[2]), ringbox(s[0]*.66, s[1]*.62, s[2]), ringbox(s[0]*.60, s[1]*.55, -s[2]*.2)]
    else: L = [ringbox(s[0]*.9, s[1]*.9, -s[2]), ringbox(s[0], s[1], -s[2]*.6), ringbox(s[0], s[1], s[2]*.6), ringbox(s[0]*.82, s[1]*.82, s[2]), [(0, 0, s[2])]*8]
    P = np.array([p for r in L for p in r]); cr, sr = math.cos(rot), math.sin(rot); P = np.stack([P[:, 0]*cr+P[:, 2]*sr, P[:, 1], P[:, 2]*cr-P[:, 0]*sr], 1)+c; X.solid(P, grid(8, 5, True, True), wt(len(P), **W_), kind, C)
def pouch(X, sg, col):
    a = 1.05*sg; r = X.ring(.085)[1](np.array([a]))[0]+.012; y = X.yW-.062; c = [math.sin(a)*r, y, math.cos(a)*r]; box(X, c, [.044, .044, .020], None, 'white', C=hx(col), rot=a, bones=dict(hips=1)); c2 = [math.sin(a)*(r+.006), y+.016, math.cos(a)*(r+.006)]; box(X, c2, [.046, .030, .018], None, 'white', C=hx(col, .80), rot=a, bones=dict(hips=1)); c3 = [math.sin(a)*(r+.027), y-.006, math.cos(a)*(r+.027)]; box(X, c3, [.007, .007, .004], None, 'gold', rot=a, bones=dict(hips=1))
def sweep(X, C, R, cell, W_, n=10, closed=True, us=1., vs=1., id=CLOTH, sway=0., flat=1., v0=0.):      # 道に そって 管を ひく
    C = np.asarray(C, float); m = len(C); T_ = np.roll(C, -1, 0)-np.roll(C, 1, 0) if closed else np.gradient(C, axis=0); T_ /= np.linalg.norm(T_, axis=1, keepdims=True)+1e-9; up = np.array([0, 1, 0.]); Ps, Us = [], []
    for i in range(m):
        s = np.cross(T_[i], up); s /= np.linalg.norm(s)+1e-9; u_ = np.cross(s, T_[i]); r = R(i/m) if callable(R) else R; r = np.broadcast_to(r, (2,)); a = np.linspace(0, 2*np.pi, n, endpoint=False); Ps.append(C[i]+np.outer(np.cos(a)*r[0], s)+np.outer(np.sin(a)*r[1], u_)); k = i/m; Us.append(np.stack([np.full(n, tri(k*us)) if closed else np.full(n, k), v0+(vs)*np.abs(np.linspace(-1, 1, n, endpoint=False))], 1))
    P = np.concatenate(Ps); F = []
    for i in range(m if closed else m-1):
        for j in range(n): a, b, c, d = i*n+j, ((i+1) % m)*n+j, i*n+(j+1) % n, ((i+1) % m)*n+(j+1) % n; F += [(a, c, b), (c, d, b)]
    X.B.add(P, uvin(np.concatenate(Us), cell), W_(P) if callable(W_) else W_, np.array(F), id=id, sway=sway(P) if callable(sway) else sway)
def neckrad(X, y, th): p = X.bP[(np.abs(X.bP[:, 0]) < .075) & (X.bP[:, 1] > X.ny-.004)]; return np.minimum(radius(p, max(y, X.ny+.012), th, .02), .078)
def scarf(X, k):
    ny, B = X.ny, X.B; col = k['c']; n = 256; u, v = cellgrid(n, n); r = np.random.default_rng(5); b = hx(col); sh = np.clip(.72+.35*np.sin(v*np.pi*7+np.sin(u*9)*1.1+u*5)*np.clip(1-np.abs(v-.4)*.4, 0, 1), 0, 1); c = cut(None, b, sh)*weave((n, n), .06, 1.6)[..., None]
    # 右 1/4 は たれの 絵（しま と ふさ）
    m = u > .745; uu = (u-.75)*4; c2 = cut(None, b, np.clip(.86+.2*np.cos(uu*9+v*3), 0, 1))*weave((n, n), .06, 1.6)[..., None]
    for y0, w in k.get('stripes', ((.70, .030), (.79, .018))): c2 = mix(c2, hx(k.get('sc', 'f2ead6')), line(v-y0, w))
    c2 = mix(c2, b*.55, ((v > .90) & (np.sin(uu*np.pi*9) < -.35)).astype(np.float32)*.8); c = np.where(m[..., None], c2, c); X.put('scarf', c.astype(np.float32)); W1 = lambda P: wt(len(P), neck=.35, upperChest=.65)
    a = np.linspace(0, 2*np.pi, 40, endpoint=False); rr = lambda y, e: np.maximum(neckrad(X, y, a), .052)+e
    y1 = ny+.030; C1 = np.stack([np.sin(a)*rr(y1, .022), y1-.020*np.cos(a)+.006*np.sin(a*3), np.cos(a)*rr(y1, .024)], 1); y2 = ny+.002; C2 = np.stack([np.sin(a+.0)*rr(y2, .036), y2-.030*np.cos(a)+.010*np.sin(a*2+1), np.cos(a)*rr(y2, .038)], 1); R1 = lambda t: (.026+.004*np.sin(t*31), .021+.003*np.sin(t*23+1)); CL = lambda C, R, f: scv(X, C, R, W1, f); CL(C1, R1, 5.); CL(C2, lambda t: (.027+.005*np.sin(t*25+2), .022+.004*np.sin(t*19)), 4.)
    for sx, ln, zz, tw in k.get('tails', ((.034, .30, .010, .22), (-.012, .23, .0, -.15))):      # 前の たれ
        nn, m_ = 5, 11; P, U = [], []
        for j in range(m_):
            t = j/(m_-1); y = ny-.020-ln*t; z = X.rad(min(y, X.yW+.30), np.array([0.]))[0]+.016+zz+.010*math.sin(t*4)
            for i in range(nn): d = (i/(nn-1)-.5)*2; w = .026+.013*ss(0, .5, t); P.append((sx+tw*.10*t+d*w, y+.004*d*d, z+.006*math.cos(d*3.1+t*3)*(.3+t)-.010*abs(d))); U.append((.755+.24*(i/(nn-1)), t*.985))
        P = np.array(P); f = grid(nn, m_); t = np.repeat(np.linspace(0, 1, m_), nn); W_ = wt(len(P), upperChest=1)*(1-t[:, None]*.35)+wt(len(P), spine=1)*t[:, None]*.35; f = orient(P, f, np.array([0, 0, 1.])); N = normals(P, f); B.add(P, uvin(np.array(U), 'scarf'), W_, f, N, sway=t**1.3*.9); Q = P-N*.006; B.add(Q, uvin(np.array(U), 'scarf'), W_, f[:, ::-1], -N, sway=t**1.3*.9, C=(.7, .7, .74))
def scv(X, C, R, W1, f):
    m, n = len(C), 9; T_ = np.roll(C, -1, 0)-np.roll(C, 1, 0); T_ /= np.linalg.norm(T_, axis=1, keepdims=True); Ps, Us = [], []
    for i in range(m+1):
        k = i % m; s = np.cross(T_[k], [0, 1, 0]); s /= np.linalg.norm(s); u_ = np.cross(s, T_[k]); r = R(k/m); a = np.linspace(0, 2*np.pi, n+1); Ps.append(C[k]+np.outer(np.cos(a)*r[0], s)+np.outer(np.sin(a)*r[1], u_)); Us.append(np.stack([np.full(n+1, .01+.72*tri(i/m*f)), np.linspace(.02, .98, n+1)], 1))
    P = np.concatenate(Ps); X.B.add(P, uvin(np.concatenate(Us), 'scarf'), W1(P), orient(P, grid(n+1, m+1), P-np.repeat(C[np.arange(m+1) % m], n+1, 0)))
def capew(X):
    def f(p, t): k = np.clip(np.abs(p[:, 0])/X.sh-.45, 0, 1)*.42*np.clip(t*1.5, 0, 1); L = p[:, 0] > 0; w = np.zeros((len(p), len(BONES))); w[:, BI['upperChest']] = 1-k; w[:, BI['leftUpperArm']] = k*L; w[:, BI['rightUpperArm']] = k*~L; return w
    return f
def shawl(X, k):      # 肩かけ・ケープ
    ny, fem = X.ny, X.fem; ln = k.get('len', .24); sr = X.sh+k.get('wide', .070 if fem else .112); dip = k.get('dip', .075 if fem else .04); prof = lambda t: .062+(sr-.062)*min(1, t*1.6)**.72+.018*max(0, t-.5); el = lambda th, t: np.sqrt(1/((np.sin(th))**2+(np.cos(th)/(.95-.33*min(1, t*1.6)))**2)); yy = lambda t: ny+k.get('up', .016)-.055*min(1, t*2.2)-(ln-.055)*max(0, t-.25)/.75; tp = X.tp[np.abs(X.tp[:, 0]) < X.sh+.045]; m = 10
    ytop = np.percentile(X.tp[(np.abs(X.tp[:, 0]) > X.sh-.03) & (np.abs(X.tp[:, 0]) < X.sh+.06)][:, 1], 98)+.012; zf, zb = X.rad(ny-.10, np.array([0., np.pi]), .04)+.020; up = k.get('up', .016)
    ell = lambda th: 1/np.sqrt((np.sin(th)/sr)**2+(np.cos(th)/np.where(np.cos(th) > 0, zf, zb))**2); drop = lambda th: ln-.055+dip*np.maximum(0, np.cos(th))**3+.10*np.sin(th)**4; ns = 5
    def ry(t):
        def y(th): R = ell(th); xo = np.abs(np.sin(th))*R; yo = (ny-.050)+(ytop-ny+.050)*ss(.045, .105, xo); return ny+up+(yo-ny-up)*ss(0, .5, t)**.8 if t <= .5 else yo-drop(th)*((t-.5)*2)**1.12
        def r(th): R = ell(th); a = .060+(R-.060)*min(1, t*2)**.85; b = np.maximum(R*(1+.05*max(0, t-.5)*2), 0) if t > .5 else a; q = radius(tp, float(np.mean(y(th))), th, .025)*(np.abs(np.sin(th)) < .75)+.014 if t > .5 else 0; return np.maximum(b, q)+.010*max(0, t-.4)*2*np.cos(th*k.get('fold', 9))
        return y, r
    rg = [ry(t) for t in np.linspace(0, 1, m)]; y1, r1 = rg[-1]; rg += [((lambda th: y1(th)-.004), lambda th: r1(th)-.008), ((lambda th: y1(th)+.02), lambda th: r1(th)-.014)]; gap = k.get('gap', 0.); lathe(X, 'over2', rg, 40 if not gap else 34, capew(X), gap, 2*np.pi-gap, sway=lambda t: t**2*.25, vs=list(np.linspace(0, .965, m))+[.985, 1.]); u, v = cellgrid(256, 512); K.AA[0] = .0012; g = Ctx(); g.u, g.v, g.t = u, v, np.clip(v/.965, 0, 1); g.th = u*np.pi if not gap else np.pi-u*(np.pi-gap); g.y = (1-g.t)*(ln+dip*.5); g.s = g.th*(.07+(sr-.07)*np.clip(g.t*1.4, 0, 1)); g.e = (g.th-gap)*(.07+(sr-.07)*np.clip(g.t*1.4, 0, 1)); g.sh = np.clip(.80+.30*np.cos(g.th*k.get('fold', 9))*ss(.2, 1, g.t)-.25*ss(.10, 0, g.t), 0, 1); g.w = weave((512, 256), .03); X.put('over2', k['paint'](X, g))
    if k.get('roll'):      # 首まわりの ふとい ふち
        a = np.linspace(0, 2*np.pi, 32, endpoint=False); C = np.stack([np.sin(a)*(np.maximum(neckrad(X, ny+.01, a), .05)+.018), ny+.018-.020*np.cos(a), np.cos(a)*(np.maximum(neckrad(X, ny+.01, a), .05)+.022)], 1); tube(X, C, k['roll'][1], k['roll'][0], dict(neck=.3, upperChest=.7))
def tube(X, C, r, col, bones, n=8, closed=True, kind='white'):
    C = np.asarray(C, float); m = len(C); T_ = (np.roll(C, -1, 0)-np.roll(C, 1, 0)) if closed else np.gradient(C, axis=0); T_ /= np.linalg.norm(T_, axis=1, keepdims=True)+1e-9; Ps = []
    for i in range(m): s = np.cross(T_[i], [0, 1, 0.02]); s /= np.linalg.norm(s)+1e-9; u_ = np.cross(s, T_[i]); a = np.linspace(0, 2*np.pi, n, endpoint=False); q = r(i/m) if callable(r) else r; Ps.append(C[i]+np.outer(np.cos(a)*q, s)+np.outer(np.sin(a)*q, u_))
    F = [f for i in range(m if closed else m-1) for j in range(n) for f in ((i*n+j, i*n+(j+1) % n, ((i+1) % m)*n+j), (i*n+(j+1) % n, ((i+1) % m)*n+(j+1) % n, ((i+1) % m)*n+j))]; P = np.concatenate(Ps); X.solid(P, np.array(F), bones(P) if callable(bones) else wt(len(P), **bones), kind, hx(col) if col is not None else (1, 1, 1))
def collar(X, k):      # えり（折りえり・立ちえり）
    ny = X.ny; g0 = k.get('gap', .30); th = np.linspace(g0, 2*np.pi-g0, 26); h = k.get('h', .034); r0 = lambda y, e: np.maximum(neckrad(X, y, th), .046)+e; dn = -.022*np.cos(th); P = []
    L = [(ny-.012, .008, 0), (ny+h, .014, 0), (ny+h+.003, .020, 0), (ny+h-.034*k.get('fold', 1), .034, 1)] if k.get('fold', 1) else [(ny-.018, .012, 0), (ny+h*.6, .014, 0), (ny+h, .017, 0), (ny+h, .010, 0)]
    for y, e, f in L: P.append(np.stack([np.sin(th)*r0(y, e), y+dn+(-.022*np.maximum(0, np.cos(th))**4 if f else 0), np.cos(th)*r0(y, e)+(.012*np.maximum(0, np.cos(th))**4 if f else 0)], 1))
    P = np.concatenate(P); F = grid(26, len(L)); X.solid(P, F, wt(len(P), neck=.45, upperChest=.55), 'white', hx(k['c']))
def cape(X, k):
    ny = X.ny; ln = k.get('len', .95); nx, m = 15, 13; P = []; s = np.linspace(-1, 1, nx); 
    for j in range(m): t = j/(m-1); P.append(np.stack([s*(.155+.20*t**.6), ny-.015-ln*t-.03*np.abs(s)*(1-t), -.080-.060*min(1, t*4)-.12*t-.030*np.cos(s*10)*t+.055*np.abs(s)**2], 1))
    P = np.concatenate(P); t = np.repeat(np.linspace(0, 1, m), nx); w = np.zeros((len(P), len(BONES))); w[:, BI['upperChest']] = np.clip(1-t*1.3, .1, 1); w[:, BI['hips']] = np.clip(t*1.1, 0, .75); l = P[:, 0] > 0; w[:, BI['leftUpperLeg']] = .18*t*l; w[:, BI['rightUpperLeg']] = .18*t*~l; U = np.stack([np.tile(np.abs(s), m), t], 1); f = orient(P, grid(nx, m), np.array([0, 0, -1.])); N = normals(P, f); cell = 'over1'; X.B.add(P, uvin(U, cell), w, f, N, sway=t**1.4); X.B.add(P-N*.008, uvin(U, cell), w, f[:, ::-1], -N, C=k.get('inner', (.55, .5, .6)), sway=t**1.4); u, v = cellgrid(256, 512); g = Ctx(); g.u, g.v, g.t = u, v, v; g.e = (1-u)*(.155+.2*v**.6); g.s = v*ln; g.y = (1-v)*ln; g.sh = np.clip(.72-.34*np.cos(u*10), 0, 1); g.w = weave((512, 256), .025); X.put(cell, k['paint'](X, g))
def prof(X, L, n, cell='hat', sq=None, id=CLOTH, tilt=0., C=(1, 1, 1), wob=None):      # 頭に のせる 回転体：[(半径, 高さ, v)]
    hc, hr = X.hc, X.hr; a = np.linspace(0, 2*np.pi, n+1); Ps, Us = [], []
    for r, y, v in L: q = wob(a, r) if wob else 0; Ps.append(np.stack([np.sin(a)*hr[0]*r, np.full(n+1, hr[1]*y)+q, np.cos(a)*hr[2]*r], 1)); Us.append(np.stack([np.abs(np.where(a > np.pi, a-2*np.pi, a))/np.pi, np.full(n+1, v)], 1))
    P = np.concatenate(Ps); ct, st = math.cos(tilt), math.sin(tilt); P = np.stack([P[:, 0], P[:, 1]*ct-P[:, 2]*st, P[:, 1]*st+P[:, 2]*ct], 1)+hc; X.B.add(P, uvin(np.concatenate(Us), cell), wt(len(P), head=1), orient(P[:(n+1)*max(3, len(L)-2)], grid(n+1, max(3, len(L)-2)), P[:(n+1)*max(3, len(L)-2)]-hc) if 0 else (grid(n+1, len(L)) if (normals(P, grid(n+1, len(L)))[:(n+1)*4]*(P-hc)[:(n+1)*4]).sum() > 0 else grid(n+1, len(L), False, True)), id=id, C=C)
def hat(X, kind, col):
    hc, hr = X.hc, X.hr; n = 256; u, v = cellgrid(n, n); c0 = hx(col)
    if kind == 'kettle':      # 鉄かぶと
        L = [(1.075*math.sin(b), 1.10*math.cos(b), .02+.50*i/9) for i, b in enumerate(np.linspace(.02, 1.50, 10))]; L += [(1.09, .02, .55), (1.13, .00, .60), (1.34, -.13, .74), (1.56, -.30, .92), (1.585, -.335, .95), (1.55, -.345, .97), (1.10, -.10, 1.)]; dn = X.o.get('dent', 0); prof(X, L, 32, id=METAL, tilt=X.o.get('tilt', 0), wob=(lambda a, r: -hr[1]*.34*dn*np.exp(-(np.arctan2(np.sin(a-.62), np.cos(a-.62))/.40)**2)*math.exp(-((r-.74)/.30)**2)) if dn else None); g = c0[None, None]*(1+.0*u[..., None]); r = np.random.default_rng(4); sc = cv2.GaussianBlur(r.normal(0, 1, (n, n)).astype(np.float32), (0, 0), 1.2)*1.2+cv2.GaussianBlur(r.normal(0, 1, (n, n)).astype(np.float32), (0, 0), 9)*6; g = g*(1+.045*sc)[..., None]; g = mix(g, c0*.62, line(v-.555, .022)); g = mix(g, c0*1.22, line(v-.535, .008)); g = mix(g, c0*1.25, line(v-.93, .012)); rv = np.hypot(((u*16) % 1-.5)/16*2.2, v-.555); g = mix(g, c0*1.35, 1-ss(.010, .014, rv)); g = mix(g, c0*.7, line(u-.5, .012)*(v < .53)); g = mix(g, c0*1.2, line(u-.482, .005)*(v < .53)); g = g*(1-.45*ss(.965, .99, v))[..., None]; X.put('hat', g)
    if kind == 'straw':
        L = [(1.09*math.sin(b), 1.06*math.cos(b)**.8 if b < 1.5 else .1, .02+.38*i/7) for i, b in enumerate(np.linspace(.02, 1.42, 8))]; L += [(1.10, .10, .44), (1.13, .085, .47), (1.40, .06, .60), (1.75, .015, .78), (2.02, -.03, .95), (2.02, -.06, .97), (1.12, .05, 1.)]; prof(X, L, 34, wob=lambda a, r: hr[1]*.10*np.cos(a*2)*max(0, r-1.15)); w = np.sin(v*n*np.pi/3.2)*np.sin(u*n*np.pi/2+np.floor(v*n/3.2)*np.pi); g = c0[None, None]*(1+.13*w+.05*np.sin(v*np.pi*22))[..., None]; g = mix(g, hx(X.o.get('band', '8a3a34')), band(v, .335, .435)); g = mix(g, hx(X.o.get('band', '8a3a34'), .6), line(v-.335, .006)+line(v-.435, .006)); g = mix(g, c0*.62, ss(.945, .96, v)); g = g*(1-.35*ss(.965, .985, v))[..., None]; X.put('hat', g)
    if kind == 'cap':      # 船長の ぼうし
        L = [(.02, .985, .01), (.70, .99, .16), (1.16, .93, .34), (1.335, .80, .44), (1.34, .74, .47), (1.20, .60, .55), (1.085, .50, .60), (1.085, .44, .64), (1.095, .20, .90), (1.09, .17, .93), (1.02, .18, 1.)]; prof(X, L, 34, tilt=-.10); bd = hx(X.o.get('band', '22304c')); g = np.ones((n, n, 3), np.float32)*c0; g = g*(1-.10*ss(.40, .47, v)+.05*np.cos(u*40)*ss(.45, .58, v)*(v < .60))[..., None]; g = mix(g, bd, ss(.598, .602, v)); g = mix(g, hx('e8c060'), line(v-.655, .012)+line(v-.885, .010)); an = np.hypot((u)*1.9, (v-.775)); g = mix(g, hx('e8c060'), line(an-.085, .014)+(1-ss(.040, .046, an))); g = g*weave((n, n), .05)[..., None]; X.put('hat', g)
        nx = 17; Ps = []
        for r, y in ((1.05, .20), (1.30, .10), (1.52, -.03), (1.52, -.055), (1.05, .15)):
            for i in range(nx): a = -1.12+2.24*i/(nx-1); rr = 1.05+(r-1.05)*math.cos(a/1.12*math.pi/2)**.55; ct, st = math.cos(-.10), math.sin(-.10); yy, zz = hr[1]*(y), math.cos(a)*hr[2]*rr; Ps.append(hc+np.array([math.sin(a)*hr[0]*rr, yy*ct-zz*st, yy*st+zz*ct]))
        P = np.array(Ps); X.solid(P, grid(nx, 5), wt(len(P), head=1), 'leather', bd*.75)
    if kind == 'kerchief':
        def dome(rng, r, m, nn):
            Ps, Us, F = [], [], []
            for j in range(m+1):
                for i in range(nn): a = i/nn*2*np.pi; b = j/m*rng; e = 1.+.030*math.sin(b*7+a*2)*(math.cos(a) < .3)+.02*math.sin(a*6+b*3)*(j/m); Ps.append(hc+hr*r*e*np.array([math.sin(a)*math.sin(b), math.cos(b), math.cos(a)*math.sin(b)])); Us.append((abs(a if a <= np.pi else a-2*np.pi)/np.pi, j/m))
            Ps = np.array(Ps)
            def cutf(q): return (q[2]-hc[2])/hr[2]-(.18+.30*max(0, (q[1]-hc[1])/hr[1])) if q[1] < hc[1]+hr[1]*.60 else -1
            for f in grid(nn, m+1, True, True):
                if max(cutf(Ps[k]) for k in f) <= 0.06: F.append(f)
            F = np.array(F); return Ps, np.array(Us), orient(Ps, F, Ps-hc)
        P, U, F = dome(2.35, 1.085, 26, 56); X.B.add(P, uvin(U, 'hat'), wt(len(P), head=1), F); a = u*np.pi; d1, d2 = motif('dot', u*.40, (v*9 % 1)*2-1, .045, .016); g = cut(None, c0, np.clip(.80+.25*np.sin(v*17+u*5)*ss(.3, .8, v), 0, 1)); g = mix(g, hx(X.o.get('hatd', 'f6efe2')), d1*.85) if X.o.get('hatd') != 0 else g; g = g*weave((n, n), .05)[..., None]; X.put('hat', g)
        k = hc+hr*[0, -.62, -1.0]; box(X, k, [.020, .016, .016], None, 'white', C=c0*.92, bones=dict(head=1))      # うしろの 結び目
        for sx in (-1, 1): P = np.array([[k[0]+sx*(.006+.030*t+d*.016), k[1]-.10*t+.004*d, k[2]-.012-.02*t] for t in np.linspace(0, 1, 5) for d in (-1, 0, 1)]); f = grid(3, 5); X.solid(P, f, wt(15, head=1), 'white', c0*.9, sway=np.repeat(np.linspace(0, 1, 5), 3)*.6)
    if kind == 'crown':
        nn = 40; a = np.linspace(0, 2*np.pi, nn, endpoint=False); pk = lambda a: np.clip(np.cos(a*8), 0, 1)**1.6*.34; Ps = []
        for r, y in ((1.00, .34), (1.075, .33), (1.085, .37), (1.075, .52), (1.11, .74), (1.05, .74), (1.02, .50), (1.0, .34)): Ps.append(np.stack([np.sin(a)*hr[0]*r*.90, hr[1]*(y+(pk(a) if y > .7 else 0*a)), np.cos(a)*hr[2]*r*.90], 1)+hc)
        P = np.concatenate(Ps); X.solid(P, grid(nn, 8, True, False), wt(len(P), head=1), 'gold')
        for i in range(8): b = i/8*2*np.pi; r = 1.13*.90; q = hc+np.array([math.sin(b)*hr[0]*r, hr[1]*.52, math.cos(b)*hr[2]*r]); box(X, q, [.0095, .0095, .006], None, 'white', C=hx(['c8303c', '3a6fc8'][i % 2]), rot=b, bones=dict(head=1)); q = hc+np.array([math.sin(b)*hr[0]*1.10*.9, hr[1]*1.10, math.cos(b)*hr[2]*1.10*.9]); box(X, q, [.0075, .0075, .0075], None, 'gold', bones=dict(head=1))
def armor(X, k):      # 肩あてと 胸あて
    c = hx(k['c']); pos = X.pos; pt = X.tp
    for sg, b in ((1, 'left'), (-1, 'right')):
        p0 = pos[b+'UpperArm']; 
        for q, (dx, r0, dy) in enumerate(((.020, .088, .010), (.060, .082, -.002), (.098, .076, -.012))):
            Ps = []; n = 16; L = 6
            for j in range(L):
                t = j/(L-1)
                for i in range(n+1): a = -1.75+3.5*i/n; r = r0*(1-.10*t)*(1.0 if j < L-1 else .92); Ps.append(p0+np.array([sg*(dx-.030+.058*t+(.0 if q else -.018*(1-t))), dy+math.cos(a)*r*(1.0-.25*(1-t)*(q == 0)), math.sin(a)*r*1.02]))
            P = np.array(Ps); F = grid(n+1, L, False, sg < 0); W_ = wt(len(P), **{b+'UpperArm': .55+.2*q, b+'Shoulder': .45-.2*q}) if q < 2 else wt(len(P), **{b+'UpperArm': 1}); X.solid(P, F, W_, 'white', c*(1.04-.05*q), id=METAL)
def tabard(X, k):      # 前と うしろに たらす 布
    ny, yW, hipy = X.ny, X.yW, X.pos['hips'][1]; hem = X.o['skirt']['hem']+.05; y0 = ny-.055; m, n = 13, 7; W2 = k.get('w', .118)
    for sg in (1, -1):
        P, t_ = [], []
        for j in range(m):
            t = j/(m-1); y = y0+(hem-y0)*t; a = np.array([0. if sg > 0 else np.pi]); th = np.linspace(-1, 1, n)
            for s in th: 
                w = W2+.030*ss(yW, hem, y); x = s*w; an = math.atan2(x, .16) if sg > 0 else math.pi-math.atan2(x, .16); r = X.rad(y, np.array([an]))[0] if y > yW else X.ring(min(1, (yW-y)/(yW-X.o['skirt']['hem'])))[1](np.array([an-.24, an-.12, an, an+.12, an+.24])).max()+.012*ss(yW, hem, y); P.append((x, y, sg*(max(.05, r*abs(math.cos(an)))+.016-.007*math.exp(-((y-yW)/.035)**2)+.006*math.cos(s*5)*ss(yW, hem, y)))); t_.append(t)
        P = np.array(P); t_ = np.array(t_); f = orient(P, grid(n, m), np.array([0, 0, float(sg)])); N = normals(P, f); s = np.tile(np.abs(np.linspace(-1, 1, n)), m); U = np.stack([s*.98+.01, t_], 1); lo = X.lw(P, np.clip((yW-P[:, 1])/(yW-hem+.05), 0, 1)); up = wt(len(P), upperChest=.6, chest=.4); mid = wt(len(P), spine=.6, hips=.4); a = ss(yW+.22, yW+.02, P[:, 1])[:, None]; b = ss(yW+.03, yW-.04, P[:, 1])[:, None]; W_ = (up*(1-a)+mid*a)*(1-b)+lo*b; X.B.add(P, uvin(U, 'over1'), W_, f, N, sway=np.clip((yW-P[:, 1])/(yW-hem), 0, 1)**1.5*.7)
    u, v = cellgrid(256, 512); K.AA[0] = .0012; g = Ctx(); g.u, g.v = u, v; g.x = u*W2; g.y = (1-v)*(y0-hem); g.e = (1-u)*W2; g.L = y0-hem; g.sh = np.clip(.82+.16*np.cos(u*6+v*2)-.12*ss(.5, .55, v)*0, 0, 1); g.w = weave((512, 256), .03); X.put('over1', k['paint'](X, g))
S, V, SK, SB, HM, SH = 'Sendagaya_Shino', 'Vivi', 'Sakurada_Fumiriya', 'Sendagaya_Shibu', 'HairSample_Male', 'HairSample_Female'
