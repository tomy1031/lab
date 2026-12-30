"""まものを 彫る：なめらかな かたまり（距離の 式）を 足したり けずったり して 形を 作り、頂点に 色と かげを ぬる。
   python mons.py assets [名前…]   → mon/mon.bin・mon.json"""
import sys, os, json, math, numpy as np; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import bpy; from skimage.measure import marching_cubes; from scipy.spatial import cKDTree; from phlib import reset
OUT = sys.argv[1]; only = sys.argv[2:]; os.makedirs(f'{OUT}/mon', exist_ok=True); V = lambda *a: np.array(a, float)
def ss(a, b, x): t = np.clip((x-a)/(b-a), 0, 1); return t*t*(3-2*t)
def hx(h): return np.array([int(h[i:i+2], 16)/255 for i in (0, 2, 4)])
def mix(c, d, m): return c+(np.asarray(d)-c)*np.clip(m, 0, 1)[:, None]
def smin(a, b, k): h = np.clip(.5+.5*(b-a)/k, 0, 1); return b+(a-b)*h-k*h*(1-h)
def smax(a, b, k): return -smin(-a, -b, k)
def ell(p, c, r): q = (p-c)/r; l = np.linalg.norm(q, axis=1); g = np.linalg.norm(q/r, axis=1); return l*(l-1)/np.maximum(g, 1e-6)
def sph(p, c, r): return np.linalg.norm(p-c, axis=1)-r
def cap(p, a, b, r0, r1=None): a, b = np.asarray(a, float), np.asarray(b, float); r1 = r0 if r1 is None else r1; d = b-a; t = np.clip(((p-a)@d)/(d@d), 0, 1); return np.linalg.norm(p-a-t[:, None]*d, axis=1)-(r0+(r1-r0)*t)
def box(p, c, s, r=.03): q = np.abs(p-c)-(np.asarray(s)-r); return np.linalg.norm(np.maximum(q, 0), axis=1)+np.minimum(q.max(1), 0)-r
def rot(p, c, ax, an): c = np.asarray(c, float); q = p-c; s, k = math.sin(-an), math.cos(-an); i, j = [(1, 2), (2, 0), (0, 1)][ax]; o = q.copy(); o[:, i] = q[:, i]*k-q[:, j]*s; o[:, j] = q[:, i]*s+q[:, j]*k; return o+c
def nz(p, f=1., s=0.): x, y, z = (p[:, 0]*f+s, p[:, 1]*f+s*1.7, p[:, 2]*f-s*.6); return np.sin(x*1.7+np.sin(y*2.3+.3)*1.2)*np.sin(y*1.9+np.sin(z*2.1)*1.3)*np.sin(z*1.6+np.sin(x*2.2+1.1))*1.4
def fb(p, f, o=3, s=0.): return sum(nz(p, f*2**i, s+i*3.1)*.5**i for i in range(o))
class Cells:      # ちらばった つぶ（こけ・石の 面・もよう）
    def __init__(s, seed, lo, hi, n, relax=0): s.r = np.random.default_rng(seed); s.P = s.r.uniform(lo, hi, (n, 3)); s.t = cKDTree(s.P); s.v = s.r.random(n)
    def __call__(s, p): d, i = s.t.query(p, 2); return d[:, 0], d[:, 1], s.v[i[:, 0]]
def rock(seed, c, r, n=22, flat=.80, k=.04):      # 面の ある 岩
    g = np.random.default_rng(seed); D = g.normal(size=(n, 3)); D /= np.linalg.norm(D, axis=1, keepdims=True); d0 = g.uniform(flat, 1.0, n); c, r = np.asarray(c, float), np.asarray(r, float)*np.ones(3)
    def f(p): q = (p-c)/r; a = q@D.T-d0; m = r.min(); e = a.max(1); s = np.log(np.exp(np.clip((a-e[:, None])/k, -40, 0)).sum(1))*k; return (e+s*.8)*m
    return f
def union(k, *f): 
    def g(p): d = f[0](p); [d := smin(d, q(p), k) for q in f[1:]]; return d
    return g
def mir(p): return np.abs(p*[1, 0, 0])+p*[0, 1, 1]
OUTP = {}
def reduce(P, F, tri):
    me = bpy.data.meshes.new('m'); me.from_pydata(P.tolist(), [], F.tolist()); ob = bpy.data.objects.new('m', me); bpy.context.scene.collection.objects.link(ob); bpy.context.view_layer.objects.active = ob; d = ob.modifiers.new('d', 'DECIMATE'); d.ratio = min(1, tri/len(F)); d.use_collapse_triangulate = True; bpy.ops.object.modifier_apply(modifier='d'); me = ob.data; me.calc_loop_triangles(); return np.array([v.co for v in me.vertices]), np.array([t.vertices for t in me.loop_triangles])
def carve(name, part, f, lo, hi, tri, col, res=96, piv=(0, 0, 0), ao=.10, flat=False, k=.55):
    lo, hi = np.array(lo, float), np.array(hi, float); h = (hi-lo).max()/res; n = np.ceil((hi-lo)/h).astype(int)+1; G = np.stack(np.meshgrid(*[lo[i]+np.arange(n[i])*h for i in range(3)], indexing='ij'), -1).reshape(-1, 3); d = np.concatenate([f(q) for q in np.array_split(G, max(1, len(G)//400000))]).reshape(n); P, F, _, _ = marching_cubes(d, 0., spacing=(h,)*3); P = P+lo; F = F[:, ::-1] if True else F; P, F = reduce(P, F, tri)
    def grad(p): e = h*.6; g = np.stack([f(p+np.eye(3)[i]*e)-f(p-np.eye(3)[i]*e) for i in range(3)], 1); return g/(np.linalg.norm(g, axis=1, keepdims=True)+1e-9)
    if (np.einsum('ij,ij->i', np.cross(P[F[:, 1]]-P[F[:, 0]], P[F[:, 2]]-P[F[:, 0]]), grad(P[F].mean(1)))).sum() < 0: F = F[:, ::-1]
    if flat: P = P[F].reshape(-1, 3); fn = np.cross(P[1::3]-P[::3], P[2::3]-P[::3]); fn /= np.linalg.norm(fn, axis=1, keepdims=True)+1e-9; N = np.repeat(fn, 3, 0); F = np.arange(len(P)).reshape(-1, 3)
    else: N = grad(P)
    S = np.asarray(ao)*np.ones(1); a = np.ones(len(P)); w = [.5, .3, .2]
    for q, wi in zip((.25, .6, 1.2), w): a -= wi*np.clip((q*ao-f(P+N*q*ao))/(q*ao), 0, 1)
    cv = np.clip((f(P-N*ao*.5)+ao*.5)/(ao*.5), -1, 1)      # とがった ところ >0
    C = col(P, N, np.clip(a, 0, 1), cv); sh = np.clip(a, 0, 1)[:, None]; C = C*(1-k*(1-sh)*np.array([1.0, 1.05, .80])); OUTP.setdefault(name, {})[part] = dict(P=P-np.array(piv), N=N, C=np.clip(C, 0, 1), F=F, piv=list(map(float, piv))); print(name, part, len(P), len(F), flush=True)
def top(N, a=.35, b=.75): return ss(a, b, N[:, 1])
# ── コケダマ
def koke():
    ce = Cells(3, -.6, 1.2, 1500); body = lambda p: ell(p, V(0, .43, 0), V(.41, .37, .39))
    def moss(p): d1, d2, v = ce(p); return np.clip(1-d1/.085, 0, 1)
    def f(p):
        q = mir(p); d = body(p)-.048*moss(p)*ss(-.35, .1, (p[:, 1]-.12)); d = smin(d, ell(q, V(.17, .06, .12), V(.105, .07, .15)), .03); d = smin(d, ell(rot(q, (.40, .36, .10), 2, -.6), V(.43, .34, .10), V(.075, .13, .075)), .03)
        for s, an, ln in ((1, .75, .26), (-1, -.95, .20)): b = V(0, .80, -.02); q2 = rot(p, b, 2, -an); d = np.minimum(d, ell(q2, b+[0, ln*.75, 0], V(.075, ln*.62, .022)))
        d = np.minimum(d, cap(p, (0, .74, -.02), (0, .86, -.02), .020)); m = ell(p, V(0, .325, .405), V(.095, .034, .10)); return np.maximum(d, -m)
    def col(P, N, ao, cv):
        d1, d2, v = ce(P); m = moss(P); c = np.tile(hx('4c7a2a'), (len(P), 1)); c = mix(c, hx('8cc044'), m*.75+v*.2); c = mix(c, hx('c6e070'), m*top(N, .2, .9)*.6); c = mix(c, hx('3c5a2a'), 1-ss(.10, .30, P[:, 1])); ft = (P[:, 1] < .15)*(P[:, 2] > -.1); c = mix(c, hx('7a5230'), ft*1.); lf = (P[:, 1] > .845)*1.; c = mix(c, mix(np.tile(hx('5fae3a'), (len(P), 1)), hx('b6e45c'), ss(.85, 1.1, P[:, 1])), lf); mo = ell(P, V(0, .325, .405), V(.10, .040, .11)) < .004; return mix(c, hx('5a2018'), mo*1.)
    carve('koke', 'body', f, (-.62, -.03, -.52), (.62, 1.2, .56), 4200, col, 112)
def kino():
    sp = [(0, .98, .06, .13), (.30, .80, .22, .11), (-.30, .82, .20, .10), (.10, .74, .46, .10), (-.46, .66, -.06, .10), (.47, .66, -.05, .11), (-.12, .84, -.34, .12), (.28, .74, -.38, .09), (-.33, .68, .38, .07)]
    def f(p):
        q = mir(p); st = ell(p, V(0, .24, 0), V(.27, .30, .25)); st = smin(st, cap(p, (0, .3, 0), (0, .62, 0), .17, .15), .1); st = smin(st, ell(q, V(.15, .05, .10), V(.11, .065, .16)), .03); st = smin(st, ell(rot(q, (.27, .33, .06), 2, -.7), V(.30, .28, .06), V(.065, .13, .065)), .03)
        r = np.hypot(p[:, 0], p[:, 2]); dome = ell(p, V(0, .58, 0), V(.56, .42, .56)); cut = .555+.05*np.cos(np.arctan2(p[:, 0], p[:, 2])*3+.5)-.12*np.clip(1-r/.5, 0, 1)-p[:, 1]; c = smax(dome, cut, .06); c = smin(c, sph(p, V(.05, 1.02, -.02), .05), .12)
        for x, y, z, k in sp: c = smin(c, sph(p, V(x, y-.03, z), k*.78), .02)
        m = ell(p, V(0, .255, .27), V(.075, .045, .08)); return np.maximum(smin(st, c, .015), -m)
    def col(P, N, ao, cv):
        r = np.hypot(P[:, 0], P[:, 2]); cap_ = (P[:, 1] > .50)*(r > .19)+(P[:, 1] > .72); c = np.tile(hx('f3e2c2'), (len(P), 1)); c = mix(c, hx('e2b890'), 1-ss(.0, .3, P[:, 1])); c = mix(c, hx('f2a090'), np.exp(-(((np.abs(P[:, 0])-.17)/.05)**2+((P[:, 1]-.29)/.035)**2))*(P[:, 2] > 0)*.8); c = mix(c, hx('8a5a3a'), (P[:, 1] < .11)*1.)
        k = np.tile(hx('d6392e'), (len(P), 1)); k = mix(k, hx('8e1f2c'), 1-ss(.55, .80, P[:, 1])); k = mix(k, hx('f4694a'), top(N, .4, .95)*.6); un = (N[:, 1] < -.25)*1.; an = np.arctan2(P[:, 0], P[:, 2]); k = mix(k, hx('d9b088')*(.80+.2*np.sign(np.sin(an*26)))[:, None], un); 
        for x, y, z, q in sp: k = mix(k, hx('fff3d8'), (sph(P, V(x, y-.03, z), q*.78) < .006)*1.)
        c = np.where((cap_ > 0)[:, None], k, c); return mix(c, hx('6a2420'), (ell(P, V(0, .255, .27), V(.08, .05, .09)) < .004)*1.)
    carve('kino', 'body', f, (-.68, -.03, -.68), (.68, 1.14, .68), 4600, col, 116)
def stone(c0, c1, moss=None, snow=None, seed=5):
    def col(P, N, ao, cv): n = fb(P, 3.1, 3, seed); c = np.tile(hx(c0), (len(P), 1)); c = mix(c, hx(c1), .5+.5*n); c = mix(c, np.minimum(1, hx(c1)*1.28), ss(.25, .8, cv)*.55); c = mix(c, hx(c0)*.6, ss(.1, .9, -N[:, 1])*.5); m = top(N, .45, .72)*ss(-.35, .25, fb(P, 2.3, 2, seed+4)); return mix(c, hx(moss or snow), m) if moss or snow else c
    return col
def ishi():
    body = union(.05, rock(11, (0, .62, 0), (.60, .52, .50), 20, .74, .03), rock(12, (0, 1.12, .06), (.36, .30, .34), 16, .74, .03), rock(13, (.32, .10, .06), (.26, .20, .32), 12, .72, .03), rock(14, (-.32, .10, .06), (.26, .20, .32), 12, .72, .03), rock(15, (.46, .92, -.02), (.24, .22, .24), 12, .74, .03), rock(16, (-.46, .92, -.02), (.24, .22, .24), 12, .74, .03)); f = lambda p: np.maximum(body(p)+.012*fb(p, 5, 2), -ell(mir(p), V(.15, 1.13, .43), V(.095, .060, .12)))
    st = stone('7d7468', 'a89c8a', moss='7fae42'); col = lambda P, N, a, cv: mix(st(P, N, a, cv), hx('2a2230'), (ell(mir(P), V(.15, 1.13, .43), V(.10, .066, .13)) < .006)*1.); carve('ishi', 'body', f, (-.85, -.08, -.62), (.85, 1.52, .62), 4200, col, 112, ao=.14)
    for s, n in ((1, 'L'), (-1, 'R')): g = union(.03, rock(21, (s*.86, .72, .06), (.20, .24, .20), 12, .74), rock(22, (s*.92, .36, .20), (.27, .26, .28), 14, .72)); carve('ishi', n, lambda p, g=g: g(p)+.010*fb(p, 5, 2), (s*.92-.36, .04, -.24), (s*.92+.36, 1.04, .58), 1100, st, 64, (s*.95, .55, .15), ao=.10)
def tomo():
    def f(p):
        r = np.hypot(p[:, 0], p[:, 2]); an = np.arctan2(p[:, 0], p[:, 2]); y = p[:, 1]; hem = .20+.085*np.sin(an*5+.6)+.05*np.sin(an*9+2); R = np.interp(y, [.0, .2, .5, .85, 1.08, 1.26, 1.40], [.47, .43, .34, .285, .275, .19, .05]); fold = .018*np.cos(an*9+y*2)*ss(1.0, .4, y); o = (r-R-fold)*.75; o = smin(o, cap(p, (0, 1.32, -.03), (.03, 1.52, -.20), .10, .025), .10); i = (r-(R-.05)-fold)*.75; sh = np.maximum(o, -np.maximum(i, y-1.18)); sh = np.maximum(sh, hem-y); face = ell(p, V(0, 1.0, .29), V(.185, .20, .20)); sh = np.maximum(sh, -face); body = ell(p, V(0, .95, 0), V(.20, .24, .19)); d = np.minimum(sh, body); q = mir(p); d = smin(d, cap(q, (.27, .86, .08), (.46, .74, .26), .075, .055), .05); return smin(d, sph(q, V(.47, .73, .28), .062), .02)
    def col(P, N, ao, cv):
        y = P[:, 1]; r = np.hypot(P[:, 0], P[:, 2]); c = np.tile(hx('6a4fb4'), (len(P), 1)); c = mix(c, hx('3f3a8a'), ss(1.0, .3, y)); c = mix(c, hx('47b0c4'), ss(.42, .12, y)*.8); c = mix(c, hx('a48af0'), top(N, .1, .9)*.45); ed = np.abs(np.linalg.norm((P-V(0, 1.0, .29))/V(.185, .20, .20), axis=1)-1.10) < .13; c = mix(c, hx('f0c860'), ed*(P[:, 2] > .12)*(r > .20)*1.); inn = (ell(P, V(0, .95, 0), V(.205, .245, .195)) < .004); c = mix(c, hx('1c1636'), inn*1.); h = sph(mir(P), V(.47, .73, .28), .062) < .012; return mix(c, hx('2a2250'), h*1.)
    carve('tomo', 'body', f, (-.62, .02, -.56), (.62, 1.60, .56), 4600, col, 124, ao=.12)
def yuki():
    ce = Cells(7, -.7, 1.3, 1100)
    def f(p): q = mir(p); d1, _, _ = ce(p); d = ell(p, V(0, .42, 0), V(.42, .38, .40)); d = smin(d, ell(p, V(0, .74, 0), V(.27, .22, .26)), .10); d = d-.040*np.clip(1-d1/.10, 0, 1); d = smin(d, ell(q, V(.44, .40, .08), V(.10, .13, .10)), .04); d = smin(d, ell(q, V(.17, .06, .12), V(.13, .07, .16)), .04); h = cap(q, (.15, .86, -.02), (.27, 1.10, -.06), .055, .008); return np.minimum(np.minimum(d, h), cap(q, (.07, .92, -.02), (.10, 1.04, -.04), .035, .006))
    def col(P, N, ao, cv): c = np.tile(hx('dfeafc'), (len(P), 1)); c = mix(c, hx('ffffff'), top(N, -.1, .7)); c = mix(c, hx('a9c4f0'), ss(.45, .0, P[:, 1])*.7+ss(.1, .9, -N[:, 1])*.5); q = mir(P); h = np.minimum(cap(q, (.15, .86, -.02), (.27, 1.10, -.06), .055, .008), cap(q, (.07, .92, -.02), (.10, 1.04, -.04), .035, .006)) < .006; c = mix(c, mix(np.tile(hx('5aa4e8'), (len(P), 1)), hx('d6f2ff'), ss(.86, 1.1, P[:, 1])), h*1.); c = mix(c, hx('f2a8b8'), np.exp(-(((np.abs(P[:, 0])-.22)/.05)**2+((P[:, 1]-.40)/.035)**2))*(P[:, 2] > 0)*.8); return mix(c, hx('3a4a7a'), (ell(P, V(0, .36, .43), V(.070, .030, .06)) < .008)*1.)
    carve('yuki', 'body', lambda p: np.maximum(f(p), -ell(p, V(0, .36, .43), V(.066, .026, .06))), (-.62, -.03, -.52), (.62, 1.16, .56), 4200, col, 112)
def crystal(c, r, h, tilt=(0, 0), n=6, spin=0.):
    def f(p):
        q = rot(rot(p, c, 0, tilt[0]), c, 2, tilt[1])-np.asarray(c, float); a = np.arange(n)/n*2*np.pi+spin; side = (q[:, [0, 2]]@np.stack([np.sin(a), np.cos(a)])).max(1)-r; tip = (q[:, [0, 2]]@np.stack([np.sin(a), np.cos(a)])).max(1)*.80+(np.abs(q[:, 1])-h)*.60; return np.maximum(side, tip)
    return f
def kori():
    L = [crystal((0, .92, 0), .27, .56, (0, 0)), crystal((.34, .70, -.04), .12, .34, (.1, -.42)), crystal((-.34, .72, -.02), .13, .36, (-.1, .45)), crystal((.17, 1.22, -.12), .10, .34, (-.25, -.30)), crystal((-.16, 1.26, -.10), .09, .30, (-.2, .30)), crystal((.12, .42, .06), .09, .26, (.3, .2)), crystal((-.14, .44, .02), .08, .24, (-.2, -.3))]; f = lambda p: np.min([g(p) for g in L], 0)
    def col(P, N, ao, cv): t = ss(.2, 1.6, P[:, 1]); c = np.tile(hx('3f7fd8'), (len(P), 1)); c = mix(c, hx('9fdcff'), t); c = mix(c, hx('f2fcff'), ss(.3, 1., N[:, 1])*.6+ss(.2, .9, N[:, 0]*.6+N[:, 2]*.5)*.35); return mix(c, hx('2c58b0'), ss(.2, 1., -N[:, 1])*.6)
    carve('kori', 'body', f, (-.62, .10, -.42), (.62, 1.64, .42), 1500, col, 112, flat=True, k=.3)
def crab(name, s, seed, cols, extra=None, tri=4800):
    sh, be, tip = cols; ce = Cells(seed, -1, 1.4, 260); spikes = [(math.sin(a)*.54, .42+.03*math.cos(a*3), math.cos(a)*.40-.02, a) for a in np.linspace(.95, 2*math.pi-.95, 11)]
    def f(p):
        q = mir(p); r = ell(p, V(0, .42, 0), V(.56, .25, .42)); r = smin(r, ell(p, V(0, .48, -.05), V(.40, .24, .32)), .08); r = r-.012*np.cos(p[:, 0]*16)*np.cos(p[:, 2]*14)*ss(.4, .6, p[:, 1]); r = smin(r, ell(p, V(0, .31, .04), V(.46, .15, .36)), .03)
        for x, y, z, a in spikes: r = smin(r, cap(p, (x*.92, y, z*.92), (x*1.18, y+.05, z*1.18), .045, .006), .03)
        for i, (z0, z1, l) in enumerate(((.16, .36, .92), (-.04, -.02, 1.0), (-.22, -.36, .90))): k = (.44, .34, z0); kn = (.44+(l-.44)*.62, .52, (z0+z1)/2); r = smin(r, np.minimum(cap(q, k, kn, .058, .050), cap(q, kn, (l, .01, z1), .050, .012)), .025)
        r = smin(r, cap(q, (.14, .56, .28), (.165, .74, .33), .032, .036), .03); m = ell(p, V(0, .36, .43), V(.12, .022, .08)); return np.maximum(r, -m)
    ex = extra or (lambda p: np.full(len(p), 9.)); F = lambda p: np.minimum(f(p/s)*s, ex(p))
    def col(P, N, ao, cv):
        p = P/s; d1, d2, v = ce(p); c = np.tile(hx(sh), (len(P), 1)); c = mix(c, hx(sh)*.62, ss(.55, .30, p[:, 1])*.7); c = mix(c, np.minimum(1, hx(sh)*1.35+.06), top(N, .4, .95)*.5); c = mix(c, hx(be), (d1 < .045)*(p[:, 1] > .46)*(np.abs(p[:, 0]) < .5)*.8); c = mix(c, hx(be), (N[:, 1] < -.1)*(np.abs(p[:, 0]) < .46)*(p[:, 1] < .40)*1.); c = mix(c, hx(tip), (np.abs(p[:, 0]) > .55)*ss(.20, .08, p[:, 1])); c = mix(c, hx('4a1420'), (ell(p, V(0, .36, .43), V(.13, .030, .09)) < .004)*1.)
        if extra: e = ex(P); c = np.where((e < f(p)*s)[:, None], extra.col(P, N, ao, cv), c)
        return c
    B = 1.12*s; carve(name, 'body', F, (-B, -.04*s, -.62*s), (B, (.86 if not extra else 1.45)*s, .62*s), tri, col, 132, ao=.10*s)
    for sg, n in ((1, 'L'), (-1, 'R')):
        def g(p, sg=sg):
            q = p/s*[sg, 1, 1]; a = cap(q, (.52, .44, .22), (.70, .50, .36), .055, .06); pl = ell(q, V(.72, .52, .52), V(.155, .15, .22)); u = cap(q, (.76, .58, .66), (.70, .60, .94), .075, .014); w = cap(q, (.66, .47, .66), (.68, .50, .88), .055, .012); cut = cap(q, (.71, .535, .74), (.69, .55, .99), .012, .035); return np.maximum(smin(smin(a, pl, .03), smin(u, w, .02), .04), -cut)*s
        def cc(P, N, ao, cv): p = P/s; c = np.tile(hx(sh), (len(P), 1)); c = mix(c, np.minimum(1, hx(sh)*1.35+.06), top(N, .3, .95)*.6); c = mix(c, hx(be), ss(.70, .78, p[:, 2])*.9); return mix(c, hx(tip), ss(.80, .92, p[:, 2]))
        carve(name, n, g, ((.44 if sg > 0 else -.94)*s, .28*s, .10*s), ((.94 if sg > 0 else -.44)*s, .76*s, 1.02*s), 1300, cc, 72, (sg*.62*s, .5*s, .3*s), ao=.07*s)
def kani(): crab('kani', 1.0, 31, ('e2603a', 'ffe2b0', '5a2430'))
def ookani():
    r = rock(33, (0, 1.95, -.45), (1.05, .72, .85), 26, .72, .03); br = [(-.6, 2.35, .05), (.35, 2.6, -.2), (.85, 2.15, .1), (-.2, 2.7, -.6), (.1, 2.45, .3)]
    def ex(p): d = r(p)+.03*fb(p, 2.2, 2); [d := smin(d, np.maximum(cap(p, b, (b[0]*1.15, b[1]+.26, b[2]+.05), .20, .13), -cap(p, (b[0]*1.1, b[1]+.16, b[2]+.03), (b[0]*1.2, b[1]+.5, b[2]+.05), .07, .10)), .06) for b in br]; return d
    st = stone('6f7480', '9aa0a4', moss='5f9a64'); 
    def ec(P, N, ao, cv): c = st(P, N, ao, cv); [c := mix(c, hx('efe6d4'), (cap(P, (b[0], b[1]+.05, b[2]), (b[0]*1.15, b[1]+.26, b[2]+.05), .22, .15) < .02)*1.) for b in br]; return c
    ex.col = ec; crab('ookani', 2.7, 35, ('a83a4a', 'f4d8b4', '3a1a34'), ex, 6500)
def golem(name, c0, c1, cry, moss=None, snow=None, seed=40, ice=0):
    J = [rock(seed, (0, 1.35, 0), (1.10, .95, .82), 24, .72, .02), rock(seed+1, (0, 2.55, .22), (.62, .52, .56), 18, .72, .025), rock(seed+2, (1.05, 2.05, -.02), (.52, .46, .48), 14, .74), rock(seed+3, (-1.05, 2.05, -.02), (.52, .46, .48), 14, .74), rock(seed+4, (.58, .35, .05), (.50, .42, .56), 14, .72), rock(seed+5, (-.58, .35, .05), (.50, .42, .56), 14, .72)]; body = union(.07, *J); C = [crystal((-.45, 2.35, -.62), .20, .85, (.5, .35)), crystal((.35, 2.45, -.66), .24, 1.0, (.55, -.22)), crystal((-.05, 2.0, -.82), .17, .75, (.8, .05)), crystal((.95, 2.45, -.15), .13, .48, (.1, -.35)), crystal((-1.0, 2.45, -.12), .12, .45, (.1, .4))]; cr = lambda p: np.min([g(p) for g in C], 0); eye = lambda p, e=0.: ell(mir(p), V(.24, 2.60, .74), V(.17+e, .10+e, .20+e)); mouth = lambda p, e=0.: box(p, V(0, 2.28, .74), (.26+e, .055+e, .20+e), .03)
    be = (lambda p: np.min([cap(p, (x, 2.22, .60-abs(x)*.4), (x*1.1, 2.22-l, .66-abs(x)*.3), .09, .01) for x, l in ((0, .52), (.17, .40), (-.17, .40), (.33, .28), (-.33, .28))], 0)) if ice else (lambda p: np.full(len(p), 9.))
    f = lambda p: np.minimum(np.minimum(np.maximum(np.maximum(body(p)+.022*fb(p, 2.4, 2), -eye(p)), -mouth(p)), cr(p)), be(p)); st = stone(c0, c1, moss, snow, seed)
    def col(P, N, ao, cv): c = st(P, N, ao, cv); rn = np.abs(((np.abs(P[:, 0])*2.2+P[:, 1]*1.3) % 1)-.5); m = (np.abs(np.hypot(P[:, 0], P[:, 1]-1.55)-.36) < .030)+(np.abs(P[:, 0]) < .028)*(np.abs(P[:, 1]-1.55) < .36); c = mix(c, hx(cry)*1.1, (m > 0)*(P[:, 2] > .4)*1.); q = np.minimum(cr(P), be(P)) < .004; g = mix(np.tile(hx(cry)*.72, (len(P), 1)), np.minimum(1, hx(cry)*1.2+.22), ss(-.2, .9, N[:, 1]*.7+N[:, 0]*.4+.2)); c = np.where(q[:, None], g, c); return mix(c, hx('1a1424'), ((eye(P, .02) < .004)+(mouth(P, .02) < .004))*1.)
    carve(name, 'body', f, (-1.75, -.1, -1.75), (1.75, 3.65, 1.15), 6200, col, 140, ao=.26)
    for s, n in ((1, 'L'), (-1, 'R')): g = union(.05, rock(seed+7, (s*1.62, 1.62, .12), (.34, .42, .34), 12, .74), rock(seed+8, (s*1.78, 1.02, .42), (.46, .44, .48), 16, .72)); carve(name, n, lambda p, g=g: g(p)+.018*fb(p, 3, 2), (s*1.7-.62, .45, -.35), (s*1.7+.62, 2.12, 1.05), 1500, st, 72, (s*1.75, 1.1, .4), ao=.18)
def iwao(): golem('iwao', '6e5f58', 'a08a78', 'b48cff', moss='7a9a48', seed=40)
def bannin(): golem('bannin', '5d86b8', 'a9cdee', 'bfeaff', snow='f4f9ff', seed=60, ice=1)
def kareki():
    rg = np.random.default_rng(9); BR = []
    def grow(a, d, l, r, n):
        b = a+d*l; BR.append((a, b, r, r*.62))
        if n: [grow(b, (lambda v: v/np.linalg.norm(v))(d*.8+rg.normal(0, .55, 3)+[0, .28, 0]), l*rg.uniform(.60, .82), r*.60, n-1) for _ in range(2)]
    for x, z, dx, dz in ((.45, 0, .55, -.1), (-.45, 0, -.6, 0), (.05, -.35, .1, -.35)): grow(V(x, 2.65, z), (lambda v: v/np.linalg.norm(v))(V(dx, 1, dz)), .85, .22, 3)
    lv = [b+rg.normal(0, .06, 3) for _, b, _, r in BR if r < .07 and rg.random() < .8]; eye = lambda p, e=0.: ell(rot(mir(p), (.38, 1.95, 1.0), 2, .35), V(.38, 1.95, 1.0), V(.23+e, .15+e, .34+e)); mo = lambda p, e=0.: np.maximum(ell(p, V(0, 1.28, 1.08), V(.48+e, .22+e, .36+e)), -(np.abs(((p[:, 0]*4.4) % 1)-.5)*.45-.04+np.abs(p[:, 1]-1.28)*-1+.06) if 0 else ell(p, V(0, 1.28, 1.08), V(.48+e, .22+e+.05*0, .36+e)))
    def f(p):
        y = p[:, 1]; an = np.arctan2(p[:, 0], p[:, 2]); r = np.hypot(p[:, 0], p[:, 2]); R = np.interp(y, [-.2, 0, .4, 1.2, 2.2, 2.8, 3.0], [1.6, 1.42, 1.12, .98, .88, 1.02, .90]); ridge = .055*np.sin(an*11+y*1.6+np.sin(y*2.2)*1.3)+.035*np.sin(an*23-y*2.); d = np.maximum((r-R-ridge)*.62, y-2.82+.16*np.sin(an*6)); 
        for i in range(8): a = i/8*2*np.pi+.2; d = smin(d, cap(p, (math.sin(a)*.9, .42, math.cos(a)*.9), (math.sin(a+.2)*1.95, .02, math.cos(a+.2)*1.95), .27, .07), .16)
        for a, b, r0, r1 in BR: d = smin(d, cap(p, a, b, r0, r1), .07)
        no = cap(p, (0, 1.62, .96), (0, 1.50, 1.34), .13, .07); d = smin(d, no, .10); br = cap(rot(mir(p), (.38, 2.20, 1.0), 2, .32), (.14, 2.20, .98), (.66, 2.20, .86), .09, .06); d = smin(d, br, .06); d = np.maximum(d, -eye(p)); d = np.maximum(d, -mo(p))
        for x in (-.26, .02, .30): d = np.minimum(d, cap(p, (x, 1.50, .93), (x*.95, 1.30, 1.0), .075, .02))
        for l in lv: d = np.minimum(d, ell(p, l, V(.15, .05, .11)))
        return d
    def col(P, N, ao, cv): an = np.arctan2(P[:, 0], P[:, 2]); g = np.sin(an*11+P[:, 1]*1.6+np.sin(P[:, 1]*2.2)*1.3); c = np.tile(hx('7a5c42'), (len(P), 1)); c = mix(c, hx('50392c'), ss(.2, -.8, g)); c = mix(c, hx('a5835e'), ss(.3, 1, g)*.6); c = mix(c, hx('8ba04c'), top(N, .35, .8)*ss(-.2, .4, fb(P, 1.9, 2))*(P[:, 1] < 2.6)); c = mix(c, hx('17100e'), ((eye(P, .03) < .004)+(mo(P, .03) < .004))*1.); q = np.min([ell(P, l, V(.15, .05, .11)) for l in lv], 0) < .01; return mix(c, np.where((np.sin(P[:, 0]*9) > 0)[:, None], hx('e8893a'), hx('d85a34')), q*1.)
    carve('kareki', 'body', f, (-2.2, -.08, -2.2), (2.2, 5.0, 2.2), 8200, col, 150, ao=.24)
    for s, n in ((1, 'L'), (-1, 'R')):
        L = [((s*.9, 1.75, .2), (s*1.55, 1.95, .45), .22, .17), ((s*1.55, 1.95, .45), (s*1.95, 1.25, .75), .17, .12)]+[((s*1.95, 1.25, .75), (s*1.95+dx, 1.25+dy, .75+dz), .085, .02) for dx, dy, dz in ((.28*s, -.38, .16), (.02, -.50, .30), (-.22*s, -.34, .34), (.32*s, -.05, .34))]; g = lambda p, L=L: np.min([cap(p, *l) for l in L], 0) if 0 else union(.06, *[lambda p, l=l: cap(p, *l) for l in L])(p)+.018*np.sin(p[:, 1]*26+p[:, 0]*9); carve('kareki', n, g, (min(s*.7, s*2.45), .55, -.1), (max(s*.7, s*2.45), 2.3, 1.35), 1500, lambda P, N, ao, cv: mix(np.tile(hx('7a5c42'), (len(P), 1)), hx('a5835e'), top(N, 0, .9)*.7), 80, (s*1.35, 1.7, .3), ao=.12)
def clocky(name, c0, c1, tall=0):
    def f(p):
        q = mir(p); r = np.hypot(p[:, 0], p[:, 1]-1.25); b = smax(r-.80, np.abs(p[:, 2])-.34, .10); b = smin(b, np.hypot(r-.78, p[:, 2]-.30)-.075, .02); dish = np.maximum(r-.66, .30-p[:, 2]); b = np.maximum(b, -dish); b = smin(b, cap(q, (.36, .52, .02), (.42, .22, .06), .10, .10), .04); b = smin(b, np.maximum(ell(q, V(.44, .10, .16), V(.20, .17, .30)), -p[:, 1]), .04); be = np.maximum(ell(rot(q, (.44, 2.02, 0), 2, -.55), V(.44, 2.02, 0), V(.32, .27, .30)), -(rot(q, (.44, 2.02, 0), 2, -.55)[:, 1]-2.0)); b = np.minimum(b, be); b = np.minimum(b, cap(q, (.36, 1.90, 0), (.44, 2.08, 0), .05)); b = np.minimum(b, cap(q, (.52, 2.24, 0), (.56, 2.33, 0), .055, .045)); b = np.minimum(b, np.hypot(np.hypot(p[:, 0], p[:, 1]-2.22)-.14, p[:, 2])-.035); return np.minimum(b, cap(p, (0, 1.98, 0), (0, 2.12, 0), .06))
    def col(P, N, ao, cv): q = mir(P); r = np.hypot(P[:, 0], P[:, 1]-1.25); c = np.tile(hx(c0), (len(P), 1)); c = mix(c, np.minimum(1, hx(c0)*1.3+.08), top(N, .2, .9)*.6); c = mix(c, hx(c0)*.6, ss(1.1, .4, P[:, 1])*.4); gold = (np.abs(np.hypot(r-.78, P[:, 2]-.30)) < .082)+(P[:, 1] > 1.88)*(r > .72); c = mix(c, mix(np.tile(hx('c9902c'), (len(P), 1)), hx('ffe48a'), top(N, -.1, .9)), (gold > 0)*1.); c = mix(c, hx('fff6dc'), (r < .665)*(P[:, 2] > .20)*1.); return mix(c, hx(c1), (P[:, 1] < .40)*1.)
    carve(name, 'body', f, (-.95, -.04, -.62), (.95, 2.46, .62), 5000, col, 128, ao=.14)
    for s, n in ((1, 'L'), (-1, 'R')): g = lambda p, s=s: smin(smin(cap(p, (s*.78, 1.36, .02), (s*1.02, 1.12, .20), .085, .075), ell(p, V(s*1.10, 1.0, .32), V(.17, .18, .19)), .03), cap(p, (s*1.0, 1.04, .40), (s*.95, 1.13, .50), .07, .055), .03); carve(name, n, g, (min(s*.66, s*1.34), .76, -.12), (max(s*.66, s*1.34), 1.5, .62), 900, lambda P, N, ao, cv, s=s: mix(np.tile(hx(c0), (len(P), 1)), hx('fff6e6'), (np.linalg.norm(P-V(s*1.10, 1.0, .32), axis=1) < .215)*1.), 60, (s*.85, 1.2, .3), ao=.08)
def chiku(): clocky('chiku', 'e8683c', '7a3a2a')
def taku(): clocky('taku', '3f8ae0', '2a3f7a')
def tokei():
    tri = lambda p: np.maximum(np.abs(p[:, 0])*.62+(p[:, 1]-5.35)*.78, np.abs(p[:, 2]+.05)-.62)
    def f(p):
        q = mir(p); b = box(p, V(0, 1.05, 0), (.92, .62, .66), .06); b = np.minimum(b, box(p, V(0, 2.55, 0), (.70, 1.02, .52), .05)); b = np.minimum(b, box(p, V(0, 4.05, 0), (.92, .74, .62), .06))
        for y, w, h, z in ((1.62, 1.02, .075, .74), (.48, 1.04, .10, .76), (3.36, 1.0, .09, .70), (4.80, 1.06, .09, .74)): b = np.minimum(b, box(p, V(0, y, 0), (w, h, z), .035))
        b = np.minimum(b, np.maximum(tri(p), 4.82-p[:, 1])); b = np.minimum(b, sph(p, V(0, 5.42, 0), .15)); b = np.minimum(b, sph(q, V(.92, 5.02, 0), .13)); b = np.minimum(b, cap(q, (.76, 1.70, .52), (.76, 3.28, .52), .085)); b = np.maximum(b, -box(p, V(0, 2.5, .58), (.40, .74, .22), .05)); b = np.maximum(b, -np.maximum(np.hypot(p[:, 0], p[:, 1]-4.06)-.60, .52-p[:, 2])); b = np.minimum(b, np.hypot(np.hypot(p[:, 0], p[:, 1]-4.06)-.62, p[:, 2]-.63)-.055); pd = np.minimum(cap(p, (0, 3.1, .44), (0, 2.2, .44), .028), np.maximum(np.hypot(p[:, 0], p[:, 1]-2.12)-.21, np.abs(p[:, 2]-.45)-.045)); b = np.minimum(b, pd); return np.minimum(b, np.minimum(rock(71, (.62, .16, .10), (.42, .30, .56), 14, .72)(p), rock(72, (-.62, .16, .10), (.42, .30, .56), 14, .72)(p)))
    def col(P, N, ao, cv): c = np.tile(hx('6e3a26'), (len(P), 1)); g = np.sin(P[:, 0]*31+np.sin(P[:, 1]*3.1)*2+np.sin(P[:, 1]*9)*.5); c = mix(c, hx('8e5030'), ss(-.2, .9, g)*.6); c = mix(c, hx('b87848'), ss(.2, .8, cv)*.6); q = mir(P); gold = np.zeros(len(P)); r = np.hypot(P[:, 0], P[:, 1]-4.06); gold += np.hypot(r-.62, P[:, 2]-.63) < .062; [gold := gold+(np.abs(P[:, 1]-y) < h) for y, h in ((1.62, .08), (3.36, .095), (4.80, .095), (.48, .105))]; gold += (sph(P, V(0, 5.42, 0), .15) < .01)+(sph(q, V(.92, 5.02, 0), .13) < .01)+(cap(q, (.76, 1.70, .52), (.76, 3.28, .52), .085) < .006); inn = (np.abs(P[:, 0]) < .42)*(np.abs(P[:, 1]-2.5) < .77)*(P[:, 2] > .30)*(P[:, 2] < .50); c = mix(c, hx('2a1a2c'), inn*1.); pd = np.minimum(cap(P, (0, 3.1, .44), (0, 2.2, .44), .028), np.maximum(np.hypot(P[:, 0], P[:, 1]-2.12)-.21, np.abs(P[:, 2]-.45)-.045)) < .006; gold += pd; c = mix(c, mix(np.tile(hx('b07a24'), (len(P), 1)), hx('ffe08a'), ss(-.3, .9, N[:, 1]*.6+N[:, 2]*.5)), (gold > 0)*1.); c = mix(c, hx('fff2d4'), (r < .605)*(P[:, 2] > .42)*(P[:, 2] < .60)*1.); ft = P[:, 1] < .38; return np.where(ft[:, None], stone('6f6a78', '9a94a4')(P, N, ao, cv), c)
    carve('tokei', 'body', f, (-1.2, -.08, -.9), (1.2, 5.65, .95), 8000, col, 190, ao=.22)
    for s, n in ((1, 'L'), (-1, 'R')):
        g = union(.03, rock(75, (s*1.65, 1.5, .4), (.52, .46, .50), 16, .72), rock(76, (s*1.42, 2.30, .06), (.32, .36, .32), 12, .74), rock(77, (s*1.20, 2.95, 0), (.34, .30, .34), 12, .74)); ring = lambda p, s=s: np.hypot(np.hypot((p-V(s*1.55, 1.92, .22))@V(1, 0, 0), (p-V(s*1.55, 1.92, .22))@V(0, .45, .89))-.33, (p-V(s*1.55, 1.92, .22))@V(0, .89, -.45))-.07; h = lambda p, g=g, ring=ring: np.minimum(g(p)+.02*fb(p, 2.5, 2), ring(p)); st = stone('6f6a78', '9a94a4'); carve('tokei', n, h, (s*1.45-.80, .9, -.5), (s*1.45+.80, 3.35, 1.0), 1900, lambda P, N, ao, cv, ring=ring: mix(st(P, N, ao, cv), mix(np.tile(hx('b07a24'), (len(P), 1)), hx('ffe08a'), top(N, -.2, .8)), (ring(P) < .008)*1.), 84, (s*1.65, 1.5, .4), ao=.18)
ALL = dict(koke=koke, kino=kino, ishi=ishi, tomo=tomo, yuki=yuki, kori=kori, kani=kani, ookani=ookani, iwao=iwao, bannin=bannin, kareki=kareki, chiku=chiku, taku=taku, tokei=tokei)
import pickle; ST = '/tmp/mons.pkl'; reset()
if only and os.path.exists(ST): OUTP.update(pickle.load(open(ST, 'rb'))); [OUTP.pop(k, None) for k in only]
for k in only or ALL: ALL[k]()
pickle.dump(OUTP, open(ST, 'wb')); blob = b''; J = {}
def w8(a, t): 
    global blob; o = len(blob); blob += np.asarray(a).astype(t).tobytes(); blob += b'\0'*(-len(blob) % 4); return o
for k in ALL:
    for q, d in OUTP.get(k, {}).items(): J.setdefault(k, {})[q] = dict(nv=len(d['P']), ni=int(d['F'].size), piv=[round(x, 3) for x in d['piv']], P=w8(d['P'], np.float32), N=w8(np.c_[np.clip(d['N'], -1, 1)*127, np.zeros(len(d['P']))].round(), np.int8), C=w8(np.c_[d['C']*255, np.full(len(d['P']), 255)].round(), np.uint8), F=w8(d['F'], np.uint16))
open(f'{OUT}/mon/mon.bin', 'wb').write(blob); json.dump(J, open(f'{OUT}/mon/mon.json', 'w'), separators=(',', ':')); print('MON', len(blob)//1024, 'KB')
