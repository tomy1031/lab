"""人物を作る：VRoid の CC0 モデルの 顔・髪・手に、中世の 服（ここで 作る）を 着せ、軽く して 書き出す。
   python chars.py <vroid/beta> <assets> [名前…]"""
import sys, os, json, struct, io, math, numpy as np; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import bpy; from phlib import reset
from PIL import Image, ImageDraw, ImageFilter
SRC, OUT = sys.argv[1:3]; only = sys.argv[3:]; os.makedirs(f'{OUT}/char', exist_ok=True)
CT = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}; NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}
BONES = 'hips spine chest upperChest neck head leftEye rightEye leftShoulder leftUpperArm leftLowerArm leftHand rightShoulder rightUpperArm rightLowerArm rightHand leftUpperLeg leftLowerLeg leftFoot rightUpperLeg rightLowerLeg rightFoot'.split(); BI = {b: i for i, b in enumerate(BONES)}
PARENT = dict(spine='hips', chest='spine', upperChest='chest', neck='upperChest', head='neck', leftEye='head', rightEye='head', leftShoulder='upperChest', leftUpperArm='leftShoulder', leftLowerArm='leftUpperArm', leftHand='leftLowerArm', rightShoulder='upperChest', rightUpperArm='rightShoulder', rightLowerArm='rightUpperArm', rightHand='rightLowerArm', leftUpperLeg='hips', leftLowerLeg='leftUpperLeg', leftFoot='leftLowerLeg', rightUpperLeg='hips', rightLowerLeg='rightUpperLeg', rightFoot='rightLowerLeg')
def hexc(h, k=.86):
    c = np.array([int(h[i:i+2], 16)/255 for i in (0, 2, 4)], np.float32); l = c@np.array([.3, .6, .1], np.float32); return l+(c-l)*k
class VRM:
    def __init__(s, f):
        b = open(f'{SRC}/{f}.vrm', 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; s.J = J = json.loads(b[20:20+n]); s.B = b[20+n+8:]; s.fem = J['materials'][0]['name'].startswith('F'); N = J['nodes']; par = {c: i for i, nd in enumerate(N) for c in nd.get('children', [])}
        s.wp = np.zeros((len(N), 3)); 
        def go(i, p):
            s.wp[i] = p+np.array(N[i].get('translation', [0, 0, 0])); [go(c, s.wp[i]) for c in N[i].get('children', [])]
        for i in range(len(N)):
            if i not in par: go(i, np.zeros(3))
        hb = {h['node']: h['bone'] for h in J['extensions']['VRM']['humanoid']['humanBones']}; s.hb = hb; s.map = {}
        for i in range(len(N)):
            k = i
            while k is not None and hb.get(k) not in BI: k = par.get(k)
            s.map[i] = BI[hb[k]] if k is not None else 0
        s.pos = {b: s.wp[i]*[-1, 1, -1] for i, b in hb.items() if b in BI}; s.par = par
        s.vp = {m['name']: m['vectorProperties'] for m in J['extensions']['VRM']['materialProperties']}
    def raw(s, i):
        a = s.J['accessors'][i]; d = CT[a['componentType']]; c = NC[a['type']]; r = np.zeros((a['count'], c), d)
        if 'bufferView' in a:
            v = s.J['bufferViews'][a['bufferView']]; o = v.get('byteOffset', 0)+a.get('byteOffset', 0); r = np.frombuffer(s.B, d, a['count']*c, o).reshape(-1, c).copy()
        if 'sparse' in a:
            q = a['sparse']; iv = s.J['bufferViews'][q['indices']['bufferView']]; vv = s.J['bufferViews'][q['values']['bufferView']]; ix = np.frombuffer(s.B, CT[q['indices']['componentType']], q['count'], iv.get('byteOffset', 0)+q['indices'].get('byteOffset', 0)); r[ix] = np.frombuffer(s.B, d, q['count']*c, vv.get('byteOffset', 0)+q['values'].get('byteOffset', 0)).reshape(-1, c)
        return r
    def image(s, mi):
        t = s.J['materials'][mi].get('pbrMetallicRoughness', {}).get('baseColorTexture'); im = s.J['images'][s.J['textures'][t['index']]['source']]; v = s.J['bufferViews'][im['bufferView']]; a = Image.open(io.BytesIO(s.B[v.get('byteOffset', 0):][:v['byteLength']])).convert('RGBA'); c = s.vp.get(s.J['materials'][mi]['name'], {}).get('_Color', [1, 1, 1, 1]); x = np.asarray(a).astype(np.float32)/255; x[..., :3] *= np.array(c[:3]); return x
    def prim(s, mesh):
        """→ 頂点の 配列と [(材料名, 三角形)]"""
        mi, m = next((i, m) for i, m in enumerate(s.J['meshes']) if m['name'].startswith(mesh)); sk = s.J['skins'][next(n['skin'] for n in s.J['nodes'] if n.get('mesh') == mi)]['joints']; A = m['primitives'][0]['attributes']; P = s.raw(A['POSITION']).astype(np.float64); Nn = s.raw(A['NORMAL']); U = s.raw(A['TEXCOORD_0']); Jn = s.raw(A['JOINTS_0']); W = s.raw(A['WEIGHTS_0']).astype(np.float64)
        jm = np.array([s.map[j] for j in sk]); full = np.zeros((len(P), len(BONES))); np.add.at(full, (np.arange(len(P))[:, None], jm[Jn]), W); full /= full.sum(1, keepdims=True)+1e-9
        if mesh == 'Body': P = s.curl(P, Jn, W, sk)
        fl = np.array([-1, 1, -1]); T = {}
        for p in m['primitives']: T.setdefault(p['material'], []).append(s.raw(p['indices']).reshape(-1, 3).astype(int))
        tg = m['primitives'][0].get('targets', []); return P*fl, Nn*fl, U, full, {k: np.concatenate(v) for k, v in T.items()}, tg
    def curl(s, P, Jn, W, sk):   # 指を 自然に 少し まげる
        N = s.J['nodes']; M = {}
        for i in range(len(N)): 
            b = s.hb.get(i, ''); M[i] = np.eye(4)
            if any(k in b for k in ('Index', 'Middle', 'Ring', 'Little')): 
                a = .36+.10*('Little' in b)+.05*('Ring' in b); sg = 1 if s.wp[i][0] > 0 else -1; c, q = math.cos(-sg*a), math.sin(-sg*a); R = np.eye(4); R[:2, :2] = [[c, -q], [q, c]]; t = np.eye(4); t[:3, 3] = s.wp[i]; ti = np.eye(4); ti[:3, 3] = -s.wp[i]; M[i] = t@R@ti
        def world(i): p = s.par.get(i); return M[i] if p is None else world(p)@M[i]
        ms = np.array([world(j) for j in sk]); H = np.c_[P, np.ones(len(P))]; return np.einsum('ij,ijkl,il->ik', W/W.sum(1, keepdims=True), ms[Jn], H)[:, :3]
# ── 1枚の絵：4×4 の マス（顔は 2×2 マス）
CELL = dict(face=(0, 0, 2), hair1=(2, 0, 1), hair2=(3, 0, 1), back=(2, 1, 1), mouth=(3, 1, 1), iris=(0, 2, 1), white=(1, 2, 1), high=(2, 2, 1), line=(3, 2, 1), lash=(0, 3, 1), brow=(1, 3, 1), body=(2, 3, 1), cloth=(3, 3, 1))
def cellof(n):
    for k, c in (('FaceMouth', 'mouth'), ('EyeWhite', 'white'), ('Eyeline', 'line'), ('Eyelash', 'lash'), ('FaceBrow', 'brow'), ('EyeIris', 'iris'), ('EyeHighlight', 'high'), ('EyeExtra', None), ('HairBack', 'back'), ('HAIR_02', 'hair2'), ('HAIR_03', None), ('HAIR', 'hair1'), ('Body', 'body'), ('Face_00_SKIN', 'face')):
        if k in n: return c
def uvin(U, c): x, y, k = CELL[c]; U = np.where((U < 0) | (U > 1), U-np.floor(U), U); return (np.array([x, y])+np.clip(U, .006, .994)*k)/4
def recolor(a, h, gain=1.):   # 髪の 明暗を 残して 色を かえる
    l = a[..., :3]@[.3, .6, .1]; m = l[a[..., 3] > .5]; lo, hi = np.percentile(m, 3), np.percentile(m, 97); t = np.clip((l-lo)/(hi-lo+1e-5), 0, 1)[..., None]; c = hexc(h); o = a.copy(); k0 = .52+.30*float(c.min() > .6); o[..., :3] = np.clip((c*k0+(c*1.12+.05)*t*(1.14-k0))*gain, 0, 1); return o
def cloth():   # ひだと 織り目
    x, y = np.meshgrid(np.arange(256)/256, np.arange(256)/256); r = np.random.default_rng(3); f = .5+.5*np.sin(x*2*np.pi*13+np.sin(y*5)*.9+np.sin(x*2*np.pi*3)*1.6); g = .84+.13*f*(.35+.65*y)+r.normal(0, .012, x.shape)+.012*np.sin(x*256*np.pi/1.5)*np.sin(y*256*np.pi/1.5); return np.concatenate([np.repeat(np.clip(g, 0, 1)[..., None], 3, 2), np.ones((256, 256, 1))], -1)
# ── 形の 入れもの
class Part:
    def __init__(s): s.P, s.U, s.W, s.C, s.F, s.n, s.sharp = [], [], [], [], [], 0, []
    def add(s, P, U, W, C, F):
        P = np.asarray(P, float); C = np.broadcast_to(np.asarray(C, float), (len(P), 3)); s.P.append(P); s.U.append(np.asarray(U, float)); s.W.append(np.asarray(W, float)); s.C.append(C); s.F.append(np.asarray(F, int)+s.n); s.n += len(P)
    def get(s): return [np.concatenate(a) for a in (s.P, s.U, s.W, s.C, s.F)]
def wt(n, **k):
    w = np.zeros((n, len(BONES)))
    for b, v in k.items(): w[:, BI[b]] = v
    return w/ (w.sum(1, keepdims=True)+1e-9)
def grid(nx, ny, wrap): 
    F = []
    for j in range(ny-1):
        for i in range(nx if wrap else nx-1): a, b = j*nx+i, j*nx+(i+1) % nx; F += [(a, a+nx, b), (b, a+nx, b+nx)]
    return F
def build(name, src, hair, scale=1., skin=None, eye=None, old=0, **o):
    v = VRM(src); pos = v.pos; reset(); A = np.zeros((1024, 1024, 4), np.float32); parts = dict(face=Part(), body=Part())
    P, N, U, W, T, tg = v.prim('Face'); bP, bN, bU, bW, bT, _ = v.prim('Body'); hP, hN, hU, hW, hT, _ = v.prim('Hair'); names = [m['name'] for m in v.J['materials']]
    def put(c, a):
        x, y, k = CELL[c]; n = k*256; im = Image.fromarray((np.clip(a, 0, 1)*255).astype(np.uint8), 'RGBA'); al = np.asarray(im)[..., 3]
        if (al < 200).any() and (al > 40).any(): from phlib import bleed; im = bleed(im.resize((n, n), Image.LANCZOS), 10)
        A[y*256:y*256+n, x*256:x*256+n] = np.asarray(im.resize((n, n), Image.LANCZOS)).astype(np.float32)/255
    for M in (T, bT, hT):
        for mi in M:
            c = cellof(names[mi]) if 'CLOTH' not in names[mi] else None
            if not c: continue
            a = v.image(mi)
            if c in ('hair1', 'hair2', 'back', 'brow'): a = recolor(a, hair, .8 if c == 'brow' else 1); a[..., 3] = a[..., 3] if c in ('brow', 'back') else 1
            if c == 'iris' and eye: a = np.concatenate([recolor(a, eye, 1.25)[..., :3]*.75+a[..., :3]*.25, a[..., 3:]], -1)
            if c in ('face', 'body') and skin is not None: a[..., :3] = np.clip(a[..., :3]*hexc(skin), 0, 1)
            put(c, a)
    put('cloth', cloth())
    # 顔
    fem = v.fem; idx = dict(a=29, o=33, blink=12, angry=0, fun=1, joy=2, sorrow=3) if fem else dict(a=23, o=27, blink=10, angry=2, fun=0, joy=3, sorrow=1)
    used = np.zeros(len(P), bool); fF = []; fU = U.copy()
    for mi, F in T.items():
        c = cellof(names[mi])
        if not c: continue
        i = np.unique(F); fU[i] = uvin(U[i], c); fF.append(F); used[i] = 1
    keep = np.flatnonzero(used); rm = np.full(len(P), -1); rm[keep] = np.arange(len(keep)); fF = rm[np.concatenate(fF)]; fl = np.array([-1, 1, -1]); mor = {k: v.raw(tg[i]['POSITION'])[keep]*fl for k, i in idx.items()}
    fN = N[keep]*.35+np.array([0, .12, 1])*.65; fN /= np.linalg.norm(fN, axis=1, keepdims=True); fc = np.ones((len(keep), 3))
    face = dict(P=P[keep], N=fN, U=fU[keep], W=W[keep], C=fc, F=fF, M=mor)
    # 体：見える 肌（手・首）と、ふくらませて 服に する ところ
    skinT = np.concatenate([F for mi, F in bT.items() if 'Body' in names[mi]]); arm = bW[:, [BI[b] for b in ('leftUpperArm', 'rightUpperArm', 'leftLowerArm', 'rightLowerArm')]].sum(1); hand = bW[:, [BI['leftHand'], BI['rightHand']]].sum(1); shou = bW[:, [BI['leftShoulder'], BI['rightShoulder']]].sum(1); leg = bW[:, [BI[b] for b in ('leftUpperLeg', 'rightUpperLeg', 'leftLowerLeg', 'rightLowerLeg')]].sum(1); foot = bW[:, [BI['leftFoot'], BI['rightFoot']]].sum(1); neck = bW[:, [BI['neck'], BI['head']]].sum(1); tor = 1-arm-hand-leg-foot-neck
    ny = pos['neck'][1]; collar = ny-(o.get('collar', .012 if src == V else .035)); wrist = abs(pos['leftHand'][0]); elbow = abs(pos['leftLowerArm'][0]); ax = np.abs(bP[:, 0])
    reg = np.select([hand > .5, (bP[:, 1] > collar) & (ax < (.055 if src == V else .085)), arm+shou > .5, foot > .5, leg > .5], [0, 1, 2, 5, 4], 3); tr = reg[skinT]; body = parts['body']; shells = []
    def shell(sel, off, col, cellc='cloth'):
        F = skinT[sel]; i = np.unique(F); m = np.full(len(bP), -1); m[i] = np.arange(len(i)); q = bP[i]; of = off(q, i) if callable(off) else off; Pn = q+bN[i]*np.asarray(of).reshape(-1, 1); u = uvin(bU[i], 'body') if cellc == 'body' else uvin(np.stack([np.clip(q[:, 0]*1.1+.5, .02, .98), np.clip(q[:, 1]/1.7, .02, .98)], 1), 'cloth'); shells.append((Pn, u, bW[i], np.ones((len(Pn), 3)), m[F], col, q)) if cellc != 'body' or 1 else None
    shell((tr <= 1).all(1), 0, (1, 1, 1), 'body')
    sl = o.get('sleeve'); cuff = o.get('cuff', sl)
    if sl is not None:
        fl_ = o.get('flare', .02); sh = o.get('short', 0); s_ = lambda q, i: .012+fl_*np.clip((np.abs(q[:, 0])-elbow)/(wrist-elbow), 0, 1)**1.5+.010*np.clip(1-np.abs(np.abs(q[:, 0])-elbow*.55)/.1, 0, 1); end = elbow*.93 if sh else 9
        shell(((tr <= 2)).all(1) & (tr == 2).any(1) & (ax[skinT].max(1) < end), s_, lambda q: np.where((np.abs(q[:, :1]) > wrist-.045), hexc(cuff), hexc(sl)))
        if sh: shell(((tr == 2)).all(1) & (ax[skinT].min(1) >= end-.02), 0, (1, 1, 1), 'body')
    yW = pos['spine'][1]+.03; bod = o['bodice']; bod2 = o.get('corset'); bo = o.get('bulk', .012)
    shell(((tr == 3) | (tr == 2) | (tr == 1)).all(1) & (tr == 3).any(1), lambda q, i: bo+.004, lambda q: np.where((q[:, 1:2] < pos['upperChest'][1]+.02) & (q[:, 1:2] > yW-.05), hexc(bod2 or bod), hexc(bod))*(.9+.1*np.clip((q[:, 1:2]-yW)*4, 0, 1)))
    lc = o.get('legs', '4a3a30'); shell(((tr >= 4) | (tr == 3)).all(1) & (tr >= 4).any(1) & (bP[:, 1][skinT].min(1) > pos['leftLowerLeg'][1]*.72), .010, hexc(lc)); bc = o.get('boots', '4b3324'); shell(((tr >= 4)).all(1) & (bP[:, 1][skinT].min(1) <= pos['leftLowerLeg'][1]*.74), lambda q, i: .016+.012*(q[:, 1] > pos['leftLowerLeg'][1]*.62), hexc(bc))
    # 体の 外形（高さ・角度ごとの 半径）
    cov = (reg == 3) | (reg == 4) | (reg == 1); cp = bP[cov]; 
    def rad(y, th, h=.03):
        m = np.abs(cp[:, 1]-y) < h; q = cp[m][:, [0, 2]]; d = np.stack([np.sin(th), np.cos(th)], 1); return np.maximum((q@d.T).max(0), .03) if len(q) else np.full(len(th), .1)
    def lathe(rings, n=26, cols=None, wf=None, a0=0, a1=2*np.pi, wob=0, waves=9, vrange=(.1, .95)):
        wrap = abs(a1-a0) > 6.28; th = np.linspace(a0, a1, n, endpoint=not wrap); Ps, Us, Ws, Cs = [], [], [], []
        for j, (y, r, zoff, c) in enumerate(rings):
            t = j/(len(rings)-1); R = (r(th) if callable(r) else np.full(n, r))*(1+wob*t*np.sin(th*waves+j*.35)); x, z = np.sin(th)*R, np.cos(th)*R+zoff; Ps.append(np.stack([x, np.full(n, 1.)*(y(th) if callable(y) else y), z], 1)); Us.append(uvin(np.stack([(np.abs((th-a0)/(a1-a0+1e-6)*2-1) if wrap else (th-a0)/(a1-a0+1e-6))*.96+.02, np.full(n, vrange[0]+(vrange[1]-vrange[0])*t)], 1), 'cloth')); Ws.append(wf(Ps[-1], t)); Cs.append(np.tile(c if not isinstance(c, str) else hexc(c), (n, 1)))
        body.add(np.concatenate(Ps), np.concatenate(Us), np.concatenate(Ws), np.concatenate(Cs), grid(n, len(rings), wrap))
    def legw(p, t):
        k = np.clip(p[:, 0]/.09, -1, 1)*.5+.5; g = np.clip(t*1.1, 0, 1)**1.2; w = np.zeros((len(p), len(BONES))); w[:, BI['hips']] = 1-g*.72; w[:, BI['leftUpperLeg']] = g*.44*k; w[:, BI['rightUpperLeg']] = g*.44*(1-k); w[:, BI['leftLowerLeg']] = g*.28*k; w[:, BI['rightLowerLeg']] = g*.28*(1-k); return w
    zc = 0.0; sk = o.get('skirt')
    if sk:
        hem = sk.get('hem', .10); rb = sk.get('r', .34); n = 12; base = lambda th: rad(yW-.06, th)+.022; hipy = pos['hips'][1]-.07; hipr = lambda th: rad(hipy, th, .05)+.026; col, trim = sk['c'], sk.get('trim', sk['c']); R = []
        for j in range(n):
            t = j/(n-1); y = (yW+.01)*(1-t)+hem*t; tt = np.clip((yW-y)/(yW-hipy), 0, 1); f = np.clip((hipy-y)/(hipy-hem), 0, 1); R.append((y, (lambda th, tt=tt, f=f: (base(th)*(1-tt)+hipr(th)*tt)*(1-f**.8)+np.maximum(rb, hipr(th)*1.05)*f**.8), 0, hexc(col)*(1-.12*t)))
        e0, r0 = R[-1][0], R[-1][1]; R.append((e0, r0, 0, hexc(trim)*.95)); R.append((e0-.055 if hem > .06 else e0-.045, lambda th: r0(th)*1.02, 0, hexc(trim)))
        lathe(R, 34, wf=legw, wob=.055, waves=11)
        if 'apron' in sk:
            R2 = [(y, (lambda th, r=r: r(th)*1.03+.006), 0, hexc(sk['apron'])*(1-.08*k/n)) for k, (y, r, _, _) in enumerate(R[1:-3])]; lathe(R2, 12, wf=legw, a0=-.95, a1=.95, wob=.02)
        if 'split' in sk: lathe([(y, (lambda th, r=r: r(th)*1.035+.008), 0, hexc(sk['split'])*(1-.1*k/n)) for k, (y, r, _, _) in enumerate(R[1:-1])], 26, wf=legw, a0=.55, a1=2*np.pi-.55, wob=.05)
    tw = lambda *b: (lambda p, t: wt(len(p), **{b[0]: 1-t*.5, b[-1]: .001+t*.5}))
    if 'belt' in o: lathe([(yW+d, (lambda th, e=e: rad(yW, th)+.026+e), 0, o['belt']) for d, e in ((.026, 0), (.022, .008), (-.022, .008), (-.026, 0))], 24, wf=tw('spine', 'hips'))
    ucy = pos['upperChest'][1]; shx = abs(pos['leftUpperArm'][0])
    def capew(p, t): k = np.clip(np.abs(p[:, 0])/shx-.35, 0, 1)*.55*np.clip(t*1.5, 0, 1); L = p[:, 0] > 0; w = np.zeros((len(p), len(BONES))); w[:, BI['upperChest']] = 1-k; w[:, BI['leftUpperArm']] = k*L; w[:, BI['rightUpperArm']] = k*~L; return w
    if 'shawl' in o:
        c = o['shawl']; ln = o.get('shawl_len', .24); sr = shx+(.075 if fem else .085); prof = lambda t: .060+(sr-.060)*min(1, t*1.7)**.75+.02*max(0, t-.5); el = lambda th, t: np.sqrt(1/((np.sin(th))**2+(np.cos(th)/(.95-.33*min(1, t*1.6)))**2)); yy = lambda t: ny+.004-.055*min(1, t*2.2)-(ln-.055)*max(0, t-.25)/.75
        rg = [(lambda th, t=t: yy(t)-(.075*t*np.maximum(0, np.cos(th))**3 if fem else 0), (lambda th, t=t: np.maximum(prof(t)*el(th, t), rad(yy(t), th, .02)*(np.abs(np.sin(th)) < .8)+.036)), 0, hexc(c)*(1.04-.16*t)) for t in np.linspace(0, 1, 9)]; q = rg[-1]; rg += [(q[0], q[1], 0, hexc(o.get('shawl_trim', c))), ((lambda th, f=q[0]: f(th)-.028), (lambda th, f=q[1]: f(th)*1.02), 0, hexc(o.get('shawl_trim', c)))]; lathe(rg, 30, wf=capew, wob=.02, waves=7)
    if 'cape' in o:
        ln, c = o.get('cape_len', .95), o['cape']; nx, nyy = 11, 12; Ps, Ws, Cs, Us = [], [], [], []
        for j in range(nyy):
            t = j/(nyy-1)
            for i in range(nx): s_ = i/(nx-1)*2-1; y = ny-.02-ln*t-.03*abs(s_)*(1-t); Ps.append((s_*(.15+.20*t**.6), y, -.075-.055*min(1, t*4)-.10*t-.02*math.cos(s_*9)*t+.045*abs(s_)**2)); Cs.append(hexc(c)*(1-.18*t)*(1-.07*math.cos(s_*9))); Us.append((i/(nx-1), t))
        Ps = np.array(Ps); t = np.clip((ny-Ps[:, 1])/ln, 0, 1); w = np.zeros((len(Ps), len(BONES))); w[:, BI['upperChest']] = np.clip(1-t*1.3, .1, 1); w[:, BI['hips']] = np.clip(t*1.1, 0, .75); k = Ps[:, 0] > 0; w[:, BI['leftUpperLeg']] = .18*t*k; w[:, BI['rightUpperLeg']] = .18*t*~k; f = np.array(grid(nx, nyy, False)); body.add(Ps, uvin(np.array(Us), 'cloth'), w, np.array(Cs), np.concatenate([f, f[:, ::-1]+0]))
    if 'scarf' in o:
        c = hexc(o['scarf']); m, n = 22, 7; Ps, Cs = [], []
        for i in range(m):
            a = i/m*2*np.pi
            for j in range(n): b = j/n*2*np.pi; rr = .030+.005*math.sin(a*5); R = .070+rr*math.cos(b); Ps.append((math.sin(a)*R*1.08, ny+.018+rr*math.sin(b)*.95-.018*math.cos(a)+.004*math.sin(a*7), math.cos(a)*R*1.0+.006)); Cs.append(c*(.82+.2*math.sin(b)))
        body.add(Ps, uvin(np.full((m*n, 2), .5), 'cloth'), wt(m*n, neck=.45, upperChest=.55), np.array(Cs), [f for i in range(m) for j in range(n) for f in ((i*n+j, ((i+1) % m)*n+j, i*n+(j+1) % n), (i*n+(j+1) % n, ((i+1) % m)*n+j, ((i+1) % m)*n+(j+1) % n))])
        for sx, ln in ((.032, .27), (-.004, .20)):
            q = []; 
            for k in range(8): t = k/7; z = rad(ny-.03-ln*t, np.array([0.]))[0]+.020+.012*math.sin(t*5); [q.append((sx+d*(.026+.012*t)+.02*t, ny-.005-ln*t, z+.004*abs(d))) for d in (-1, 0, 1)]
            f = np.array(grid(3, 8, False)); body.add(q, uvin(np.full((24, 2), .5), 'cloth'), wt(24, upperChest=1), c*np.linspace(1, .85, 24)[:, None], np.concatenate([f, f[:, ::-1]]))
    # 頭：髪と かぶりもの
    hd = pos['head']; hF = []; hu = hU.copy(); hwear = o.get('hat')
    for mi, F in hT.items():
        c = cellof(names[mi])
        if c: i = np.unique(F); hu[i] = uvin(hU[i], c); hF.append(F)
    hF = np.concatenate(hF); hbk = [(mi, F) for mi, F in bT.items() if 'HairBack' in names[mi]]
    if hbk: F = hbk[0][1]; i = np.unique(F); m = np.full(len(bP), -1); m[i] = np.arange(len(i)); body.add(bP[i], uvin(bU[i], 'back'), bW[i], (1, 1, 1), m[F])
    top = hP[:, 1].max(); hc = np.array([0, hd[1]+(top-hd[1])*.46, hP[:, 2].mean()*.3+hd[2]*.4]); hr = np.array([np.abs(hP[hP[:, 1] > hc[1]][:, 0]).max(), top-hc[1], np.ptp(hP[hP[:, 1] > hc[1]][:, 2])/2])
    def dome(rng, col, r=1.06, cut=None, n=26, m=9, lip=0):
        Ps, Cs, F = [], [], []; mm = 0
        for j in range(m+1):
            for i in range(n): a = i/n*2*np.pi; b = j/m*rng; Ps.append(hc+hr*r*np.array([math.sin(a)*math.sin(b), math.cos(b), math.cos(a)*math.sin(b)])*(1+lip*(j == m))); Cs.append(hexc(col)*(1.03-.10*j/m))
        for f in grid(n, m+1, True):
            q = np.mean([Ps[k] for k in f], 0)
            if cut is None or not cut(q): F.append(f)
        body.add(Ps, uvin(np.full((len(Ps), 2), .5), 'cloth'), wt(len(Ps), head=1), np.array(Cs), F)
    if hwear == 'kerchief': dome(2.3, o['hatc'], 1.075, lambda q: q[2] > hc[2]+hr[2]*(.12+.35*max(0, (q[1]-hc[1])/hr[1])) and q[1] < hc[1]+hr[1]*.55, m=26, n=60); cut = lambda q: False; hF = hF[~((hP[hF].mean(1)[:, 1] < hd[1]-.02))]
    if hwear == 'hood': dome(2.5, o['hatc'], 1.12, lambda q: q[2] > hc[2]+hr[2]*.30 and q[1] < hc[1]+hr[1]*.66)
    if hwear == 'kettle':
        dome(1.62, o['hatc'], 1.05); Ps = []; [Ps.append(hc+np.array([math.sin(i/28*2*np.pi)*hr[0]*k, hr[1]*y, math.cos(i/28*2*np.pi)*hr[2]*k])) for k, y in ((1.0, .02), (1.30, -.13), (1.5, -.27), (1.5, -.31), (1.02, -.06)) for i in range(28)]; body.add(Ps, uvin(np.full((len(Ps), 2), .5), 'cloth'), wt(len(Ps), head=1), np.repeat(np.array([1, .95, 1.1, .8, .45])[:, None]*hexc(o['hatc']), 28, 0), grid(28, 5, True))
    if hwear == 'straw':
        dome(1.5, o['hatc'], 1.08); Ps = []; [Ps.append(hc+np.array([math.sin(i/28*2*np.pi)*hr[0]*k, hr[1]*(y+.05*math.cos(i/28*4*np.pi)*(k > 1.2)), math.cos(i/28*2*np.pi)*hr[2]*k])) for k, y in ((1.02, .10), (1.5, .04), (2.0, -.02), (2.0, -.05), (1.02, .06)) for i in range(28)]; body.add(Ps, uvin(np.full((len(Ps), 2), .5), 'cloth'), wt(len(Ps), head=1), np.repeat(np.array([.75, 1, 1.05, .8, .5])[:, None]*hexc(o['hatc']), 28, 0), grid(28, 5, True))
    if hwear == 'crown':
        n = 30; Ps, Cs = [], []
        for k in range(4):
            for i in range(n): a = i/n*2*np.pi; r = 1.02 if k in (0, 3) else 1.08; y = (.34 if k in (0, 1) else .70+.34*(abs((i % 5)-2) < .5)+.1*(i % 5 in (1, 3))); q = math.sqrt(max(.05, 1-.45**2)); Ps.append(hc+np.array([math.sin(a)*hr[0]*r*q, hr[1]*y, math.cos(a)*hr[2]*r*q])); Cs.append(hexc('e8b84a')*(1 if k != 3 else .6)*(1+.25*(i % 5 == 2)))
        body.add(Ps, uvin(np.full((len(Ps), 2), .5), 'cloth'), wt(len(Ps), head=1), np.clip(Cs, 0, 1), grid(n, 4, True))
    if 'beard' in o:   # あごの 下に 髪の 房
        fP = P[keep]; chin = fP[(np.abs(fP[:, 0]) < .012) & (fP[:, 2] > hd[2]+.03)]; cy = chin[:, 1].min(); fz = chin[chin[:, 1] < cy+.02][:, 2].max(); L = o['beard']; rg = np.random.default_rng(5)
        for a in np.linspace(-1.25, 1.25, 13):
            for lay in (0, 1):
                b = np.array([math.sin(a)*.052, cy+.012+.040*(1-math.cos(a))*1.3+.010*lay, fz-.012-.055*(1-math.cos(a))+.006*lay]); ln = L*(.35+.65*math.cos(a)**2)*rg.uniform(.85, 1.1)*(1-.25*lay); d = np.array([math.sin(a)*.10, -1, .28*math.cos(a)]); d /= np.linalg.norm(d); Ps, Cs = [], []
                for k in range(5):
                    t = k/4; c = b+d*ln*t+np.array([0, 0, .015*math.sin(t*3)]); r = .0165*(1-t**1.6)+.0015
                    for i in range(6): q = i/6*2*np.pi; Ps.append(c+np.array([math.cos(q)*r, 0, math.sin(q)*r*.8])); Cs.append(hexc(hair)*(.62+.45*(1-t))*(1+.1*math.sin(i*2+a*9)))
                body.add(Ps, uvin(np.full((30, 2), .5), 'cloth'), wt(30, head=1), np.clip(Cs, 0, 1), grid(6, 5, True))
        for sx in (-1, 1):   # 口ひげ
            Ps, Cs = [], []; mz = fP[(np.abs(fP[:, 0]) < .02) & (np.abs(fP[:, 1]-(cy+.034)) < .008)][:, 2].max()
            for k in range(5):
                t = k/4; c = np.array([sx*.040*t, cy+.0385-.018*t**1.5, mz+.004-.018*t*t]); r = .0066*(1-t**2)+.001; [Ps.append(c+np.array([0, math.cos(i/6*6.283)*r, math.sin(i/6*6.283)*r])) for i in range(6)]; Cs += [hexc(hair)*.95]*6
            body.add(Ps, uvin(np.full((30, 2), .5), 'cloth'), wt(30, head=1), np.array(Cs), grid(6, 5, True))
    if o.get('armor'):
        c = hexc(o['armor']); shell((tr == 3).all(1) & (bP[:, 1][skinT].min(1) > yW), lambda q, i: .030, lambda q: c*(.85+.25*np.clip((q[:, 1:2]-yW)*3, 0, 1)))
        for s_, b in ((1, 'left'), (-1, 'right')):
            p0 = pos[b+'UpperArm']; Ps, Cs = [], []
            for j in range(6):
                for i in range(14): a = i/14*2*np.pi; q = j/5*1.5; Ps.append(p0+np.array([s_*(.025+.075*math.sin(q)*math.cos(a)), .035+.068*math.cos(q)-.012, .085*math.sin(q)*math.sin(a)])); Cs.append(c*(1.15-.3*j/5))
            body.add(Ps, uvin(np.full((84, 2), .5), 'cloth'), wt(84, **{b+'UpperArm': .75, b+'Shoulder': .25}), np.clip(Cs, 0, 1), grid(14, 6, True))
    if o.get('tabard'):
        for sg in (1, -1):
            q = []; n = 9
            for k in range(n): y = ucy+.05-(ucy+.05-(yW-.36))*k/(n-1); z = (rad(max(y, pos['hips'][1]-.08), np.array([0. if sg > 0 else np.pi]))[0]+.036+(.03*max(0, k-5)/3))*sg; [q.append((d*(.105+.02*max(0, k-4)/4), y, z-.02*abs(d)*sg)) for d in (-1, -.5, 0, .5, 1)]
            f = np.array(grid(5, n, False)); q = np.array(q); w = np.where((q[:, 1:2] > yW), wt(len(q), upperChest=.5, spine=.5), wt(len(q), hips=1)); cc = np.where(np.abs(q[:, :1]) > .1, hexc(o.get('tabard_trim', 'd8b45a')), hexc(o['tabard'])); body.add(q, uvin(np.stack([q[:, 0]+.5, q[:, 1]/1.7], 1), 'cloth'), w, cc, np.concatenate([f, f[:, ::-1]]))
    if old:   # しわと ほほの 影
        im = Image.new('L', (512, 512), 0); 
    # ── bpy で へらす
    def reduce(P, U, W, C, F, tri, colf=None):
        me = bpy.data.meshes.new('m'); me.from_pydata([(p[0], -p[2], p[1]) for p in P], [], [tuple(f) for f in F]); 
        ul = me.uv_layers.new(name='u'); lv = np.array([l.vertex_index for l in me.loops]); ul.data.foreach_set('uv', U[lv].astype(np.float32).ravel()); ca = me.color_attributes.new('c', 'FLOAT_COLOR', 'POINT'); ca.data.foreach_set('color', np.c_[C, np.ones(len(C))].astype(np.float32).ravel()); ob = bpy.data.objects.new('m', me); bpy.context.scene.collection.objects.link(ob); bpy.context.view_layer.objects.active = ob
        for b in range(len(BONES)):
            i = np.flatnonzero(W[:, b] > .004)
            if len(i): g = ob.vertex_groups.new(name=str(b)); [g.add([int(k)], float(W[k, b]), 'ADD') for k in i]
        nf = len(me.polygons)
        if tri < nf: d = ob.modifiers.new('d', 'DECIMATE'); d.ratio = tri/nf; d.use_collapse_triangulate = True; bpy.ops.object.modifier_apply(modifier='d')
        me = ob.data; [setattr(p, 'use_smooth', True) for p in me.polygons]; me.calc_loop_triangles(); co = np.array([q.co for q in me.vertices]); no = np.array([q.normal for q in me.vertices]); gi = {g.index: int(g.name) for g in ob.vertex_groups}; Wn = np.zeros((len(co), len(BONES)))
        for q in me.vertices:
            for g in q.groups: Wn[q.index, gi[g.group]] = g.weight
        uvd = me.uv_layers['u'].data; cd = me.color_attributes['c'].data; out = [[], [], [], [], []]; FF, seen = [], {}
        for t in me.loop_triangles:
            f = []; fc = None
            if colf is not None:
                m_ = np.mean([co[v_] for v_ in t.vertices], 0); fc = tuple(np.asarray(colf(np.array([[m_[0], m_[2], -m_[1]]])) if callable(colf) else colf, float).reshape(-1, 3)[0])
            for li, vi in zip(t.loops, t.vertices):
                u = uvd[li].uv; k = (vi, round(u[0], 3), round(u[1], 3), fc)
                if k not in seen: seen[k] = len(out[0]); out[0].append((co[vi][0], co[vi][2], -co[vi][1])); out[1].append((no[vi][0], no[vi][2], -no[vi][1])); out[2].append(tuple(u)); out[3].append(Wn[vi]); out[4].append(fc or tuple(cd[vi].color)[:3])
                f.append(seen[k])
            FF.append(f)
        return [np.array(x) for x in out]+[np.array(FF)]
    tot = sum(len(q[4]) for q in shells); Rs = [reduce(*q[:5], max(60, int(o.get('tri', 3000)*len(q[4])/tot)), q[5]) for q in shells]; bp, bu, bw, bc_, bf = body.get(); Rs.append(reduce(bp, bu, bw, bc_, bf, 9e9)); R1 = [np.concatenate([r[i] for r in Rs]) for i in range(5)]; of_ = np.cumsum([0]+[len(r[0]) for r in Rs]); R1.append(np.concatenate([r[5]+of_[i] for i, r in enumerate(Rs)])); R2 = reduce(hP, hu, hW, np.ones((len(hP), 3)), hF, o.get('htri', 3600))
    # ── 書き出し
    n1, n2 = len(R1[0]), len(R2[0]); B = [np.concatenate([R1[i], R2[i]]) for i in range(5)]; BF = np.concatenate([R1[5], R2[5]+n1]); blob = b''; meta = dict(scale=scale, fem=fem, height=float(top), bones=[[b, PARENT.get(b), [round(float(x), 5) for x in pos[b]]] for b in BONES], cell=CELL, parts={})
    def w8(a, t): nonlocal blob; o_ = len(blob); blob += np.asarray(a).astype(t).tobytes(); blob += b'\0'*(-len(blob) % 4); return o_
    def dump(k, P, N, U, W, C, F, M=None):
        i = np.argsort(-W, 1)[:, :4]; w = np.take_along_axis(W, i, 1); w /= w.sum(1, keepdims=True)+1e-9; q = dict(nv=len(P), ni=F.size, P=w8(P, np.float32), N=w8(np.c_[np.clip(N, -1, 1)*127, np.zeros(len(P))].round(), np.int8), U=w8(np.clip(U, 0, 1)*65535, np.uint16), C=w8(np.c_[np.clip(C, 0, 1)*255, np.full(len(P), 255)], np.uint8), J=w8(i, np.uint8), W=w8((w*255).round(), np.uint8), F=w8(F, np.uint16))
        if M: q['M'] = {m: w8(d, np.float32) for m, d in M.items()}
        meta['parts'][k] = q
    dump('face', face['P'], face['N'], face['U'], face['W'], face['C'], face['F'], face['M']); dump('body', B[0], B[1], B[2], B[3], B[4], BF)
    open(f'{OUT}/char/{name}.bin', 'wb').write(blob); json.dump(meta, open(f'{OUT}/char/{name}.json', 'w'), separators=(',', ':')); im = Image.fromarray((np.clip(A, 0, 1)*255).astype(np.uint8), 'RGBA')
    if old:   # 顔に しわ：目じり・ほほ・ひたい
        fc_ = im.crop((0, 0, 512, 512)); U_ = U[keep]; eyeY = None; d = Image.new('RGBA', (512, 512), (0, 0, 0, 0)); dr = ImageDraw.Draw(d); fp = P[keep]; sel = np.unique(np.concatenate([F for mi, F in T.items() if 'Face_00_SKIN' in names[mi]])); sp, su = P[sel], U[sel]
        def at(x, y): k = np.argmin(np.hypot(sp[:, 0]-x, sp[:, 1]-y)-(sp[:, 2])*.5); return tuple(su[k]*512)
        ey = pos['leftEye'][1]; ex = abs(pos['leftEye'][0]); cy_ = sp[np.abs(sp[:, 0]) < .01][:, 1].min()
        for s_ in (1, -1):
            for pts in ([(ex*1.98, ey-.003), (ex*2.2, ey-.012)], [(ex*1.98, ey+.004), (ex*2.22, ey+.004)]): dr.line([at(s_*x, y) for x, y in pts], fill=(170, 105, 85, 70), width=2, joint='curve')
        for y in (.052, .064): dr.line([at(x, ey+y) for x in (-.03, 0, .03)], fill=(170, 105, 85, 45), width=2)
        d = d.filter(ImageFilter.GaussianBlur(1.1)); fc_.alpha_composite(d); im.paste(fc_, (0, 0))
    im.save(f'{OUT}/char/{name}.webp', quality=88, alpha_quality=90, method=6, exact=True); print('CHAR', name, 'face', len(face['F']), 'body', len(BF), 'top', round(float(top), 3), len(blob)//1024, 'KB', flush=True)
S, V, SK, SB, HM, SH = 'Sendagaya_Shino', 'Vivi', 'Sakurada_Fumiriya', 'Sendagaya_Shibu', 'HairSample_Male', 'HairSample_Female'
CAST = dict(
 elsie=dict(src=S, hair='9a4f2c', eye='4f8f5a', sleeve='f3ead8', cuff='e0cfa8', flare=.035, bodice='f3ead8', corset='7a4a2c', skirt=dict(c='2f5a86', trim='e2c98a', hem=.20, r=.33, split='3a6c9c'), belt='5a3520', scarf='2f7fc4', boots='6a4228', legs='e8dcc4'),
 baba=dict(src=S, hair='ece8e2', eye='5d8a62', old=1, scale=.93, sleeve='b9a58a', cuff='8d7a62', bodice='8d7a62', corset='6f5b49', skirt=dict(c='6f5b49', trim='54443a', hem=.06, r=.33, apron='efe6d2'), shawl='8fb0c9', shawl_trim='5f86a8', shawl_len=.30, hat='kerchief', hatc='86a8c6'),
 mia=dict(src=V, hair='c98f4a', scale=.74, sleeve='fff6e6', cuff='f3c9a0', flare=.03, bodice='e88f6a', skirt=dict(c='e88f6a', trim='fff3dc', hem=.34, r=.30, apron='fff6e6'), belt='b8573a', boots='8a5a38', legs='f3e3cf'),
 ordo=dict(src=SK, hair='7d7468', eye='6a7fa8', sleeve='2c3350', cuff='c7a255', flare=.05, bodice='2c3350', corset='38405f', skirt=dict(c='2c3350', trim='c7a255', hem=.05, r=.33, split='39426a'), belt='c7a255', shawl='1f2540', shawl_trim='c7a255', shawl_len=.22, beard=.13),
 johan=dict(src=HM, hair='4a3222', eye='6b4a2c', sleeve='8c8f96', cuff='5a4a3a', flare=.0, bodice='77797f', skirt=dict(c='77797f', trim='5f6166', hem=.52, r=.235), belt='4a3020', armor='9aa3ad', tabard='2f5f9a', hat='kettle', hatc='a4acb4', legs='4b4038', boots='3c2a1e'),
 johanold=dict(src=HM, hair='e6e2da', eye='6b4a2c', old=1, sleeve='7d6a4e', cuff='5f4e38', bodice='5f6a4a', corset='4e573c', skirt=dict(c='5f6a4a', trim='474f36', hem=.42, r=.25), belt='4a3020', beard=.10, hat='straw', hatc='d8b878', legs='5a4a3a'),
 soldier=dict(src=SK, hair='6a4a30', sleeve='8c8f96', cuff='5a4a3a', flare=.0, bodice='77797f', skirt=dict(c='77797f', trim='5f6166', hem=.52, r=.235), belt='4a3020', armor='8d97a2', tabard='a33a34', hat='kettle', hatc='98a1aa', legs='4b4038', boots='3c2a1e'),
 king=dict(src=SK, hair='caa25c', eye='4a78b8', sleeve='f0e6d2', cuff='c79a3c', flare=.04, bodice='8e2f3a', corset='7a2630', skirt=dict(c='8e2f3a', trim='e2bf6a', hem=.05, r=.35, split='a8404a'), belt='d8ae4a', shawl='f3efe6', shawl_trim='d8cfc0', shawl_len=.16, cape='a03040', hat='crown', beard=.07),
 woman=dict(src=SB, hair='b5652f', eye='5a7a9a', sleeve='efe6d6', cuff='d8c49c', bodice='6d7f4c', corset='8a5a34', skirt=dict(c='6d7f4c', trim='56663a', hem=.10, r=.33, apron='efe6d2'), belt='5a3a24'),
 maid=dict(src=SH, hair='d8b46a', eye='6a8f5a', sleeve='f6efe2', cuff='c98a8a', bodice='a65a5a', corset='7d3f42', skirt=dict(c='a65a5a', trim='f0dcc0', hem=.12, r=.34, apron='f6efe2'), belt='6a3436', hat='kerchief', hatc='c98a8a'),
 man=dict(src=HM, hair='6b4526', sleeve='c9a878', cuff='8a6a44', bodice='8a6a44', corset='6e5234', skirt=dict(c='8a6a44', trim='6e5234', hem=.50, r=.245), belt='3e2a1c', legs='5a4a3c', boots='3f2c1f'),
 merchant=dict(src=SK, hair='4a2f22', sleeve='d8c08a', cuff='7a4a86', flare=.045, bodice='6a4a7c', corset='5a3d6a', skirt=dict(c='6a4a7c', trim='d8b45a', hem=.10, r=.32, split='7d5a90'), belt='d8b45a', shawl='8a6a9c', shawl_trim='d8b45a', shawl_len=.15),
 nagi=dict(src=V, hair='33456b', eye='4a9ab8', scale=.80, sleeve='f4eedd', cuff='3f6a9a', flare=.02, bodice='f4eedd', skirt=dict(c='3f6a9a', trim='f4eedd', hem=.50, r=.20), belt='5a4030', scarf='d9503f', legs='6a6a74', boots='4a3a2c'),
 tosan=dict(src=HM, hair='2c3c5e', eye='4a8aa8', sleeve='e8e0cc', cuff='2f4a74', bodice='2f4a74', corset='263d62', skirt=dict(c='2f4a74', trim='22365a', hem=.48, r=.25), belt='4a3020', beard=.06, hat='kerchief', hatc='d9503f', legs='5a5a64', boots='3a2a1e'),
 chichi=dict(src=SK, hair='8f4a2a', eye='4f8f5a', sleeve='efe4cc', cuff='9a7a4e', flare=.0, bodice='6b4a30', corset='54381f', skirt=dict(c='6b4a30', trim='c9a45a', hem=.52, r=.245), belt='3e2a1c', beard=.06, scarf='2f7fc4', legs='5a4c3e', boots='3f2c1f'),
 roi=dict(src=SK, hair='d9b45c', eye='5a8ab0', sleeve='8c8f96', cuff='5a4a3a', flare=.0, bodice='77797f', skirt=dict(c='77797f', trim='5f6166', hem=.52, r=.235), belt='4a3020', armor='a9b2bc', tabard='2f7a5f', scarf='e8e2d4', legs='4b4038', boots='3c2a1e'),
 post=dict(src=SH, hair='7a3a2c', eye='5f8a5a', sleeve='f3ead6', cuff='2f6f5c', flare=.02, bodice='2f6f5c', corset='6a4a2c', skirt=dict(c='2f6f5c', trim='e2c070', hem=.30, r=.30), belt='6a4a2c', scarf='e2b04a', hat='straw', hatc='c9a462', boots='6a4228', legs='e8dcc4'),
 nagiold=dict(src=HM, hair='ecebe6', eye='4a8aa8', old=1, sleeve='f0ead8', cuff='2f4a74', bodice='2f4a74', corset='263d62', skirt=dict(c='2f4a74', trim='d9b45c', hem=.44, r=.25), belt='4a3020', beard=.09, scarf='d9503f', legs='5a5a64', boots='3a2a1e'),
 kid=dict(src=V, hair='5a3a24', eye='7a5a34', scale=.78, sleeve='d9c9a4', cuff='a8895a', bodice='6a8a9a', skirt=dict(c='6a8a9a', trim='55707e', hem=.50, r=.20), belt='4a3020', legs='7a6248', boots='5a3f2a'),
)
def hands():   # プレイヤーの 手：ひらいた 形と にぎった 形（同じ 頂点）
    import math as m_; v = VRM(HM); out = {}
    P0 = {}
    for nm, amp in (('open', .16), ('grip', 1.22)):
        orig = VRM.curl
        def curl(s, P, Jn, W, sk, amp=amp):
            N = s.J['nodes']; M = {}
            for i in range(len(N)):
                b = s.hb.get(i, ''); M[i] = np.eye(4); f = any(k in b for k in ('Index', 'Middle', 'Ring', 'Little')); th = 'Thumb' in b
                if f or th:
                    sg = 1 if s.wp[i][0] > 0 else -1; t = np.eye(4); t[:3, 3] = s.wp[i]; ti = np.eye(4); ti[:3, 3] = -s.wp[i]; R = np.eye(4)
                    if f: a = amp*(1.05 if 'Distal' not in b else .8); c, q = m_.cos(-sg*a), m_.sin(-sg*a); R[:2, :2] = [[c, -q], [q, c]]
                    else: a = amp*.42; c, q = m_.cos(sg*a), m_.sin(sg*a); R[0, 0] = c; R[0, 2] = q; R[2, 0] = -q; R[2, 2] = c; a2 = amp*.35; c, q = m_.cos(-sg*a2), m_.sin(-sg*a2); R2 = np.eye(4); R2[:2, :2] = [[c, -q], [q, c]]; R = R2@R
                    M[i] = t@R@ti
            def world(i): p = s.par.get(i); return M[i] if p is None else world(p)@M[i]
            ms = np.array([world(j) for j in sk]); H = np.c_[P, np.ones(len(P))]; return np.einsum('ij,ijkl,il->ik', W/W.sum(1, keepdims=True), ms[Jn], H)[:, :3]
        VRM.curl = curl; P, N, U, W, T, _ = v.prim('Body'); VRM.curl = orig; F = np.concatenate([F for mi, F in T.items() if 'Body' in v.J['materials'][mi]['name']]); w = v.pos['leftHand']; F = F[(P[F][:, :, 0].min(1) > w[0]-.012) & (W[F][:, :, BI['leftHand']].min(1) > .3)] if nm == 'open' else P0['F']; P0['F'] = F; i = np.unique(F); r = np.full(len(P), -1); r[i] = np.arange(len(i)); Q = P[i]-w; f2 = r[F]
        n = np.zeros_like(Q); fn = np.cross(Q[f2[:, 1]]-Q[f2[:, 0]], Q[f2[:, 2]]-Q[f2[:, 0]]); [np.add.at(n, f2[:, k], fn) for k in range(3)]; n /= np.linalg.norm(n, axis=1, keepdims=True)+1e-9; out[nm] = [round(float(x), 4) for x in Q.ravel()]; out[nm+'N'] = [round(float(x), 2) for x in n.ravel()]
    out['F'] = f2.ravel().tolist(); json.dump(out, open(f'{OUT}/char/hands.json', 'w'), separators=(',', ':')); print('HANDS', len(i), len(f2))
if not only or 'hands' in only: hands()
for k, d in CAST.items():
    if not only or k in only: build(k, **d)
