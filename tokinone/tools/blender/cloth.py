"""服を ぬる 筆：3Dの 位置（どこが えり・そで・すそか）を 見て、きれいな ふちの 色・ししゅう・縫い目・ひもを 描く"""
import numpy as np, cv2
def ss(a, b, x): t = np.clip((x-a)/(b-a+1e-12), 0, 1); return t*t*(3-2*t)
def hx(h, k=1.): return np.clip(np.array([int(h[i:i+2], 16)/255 for i in (0, 2, 4)], np.float32)*k, 0, 1) if isinstance(h, str) else np.asarray(h, np.float32)*k
def bake(P, N, U, F, w, h, extra=None):
    """UV（0..1 → w×h）へ 三角形を ひろげ、画素ごとの 位置・向きを もとめる"""
    pos = np.zeros((h, w, 3), np.float32); nor = np.zeros_like(pos); ex = np.zeros((h, w, extra.shape[1]), np.float32) if extra is not None else None; cov = np.zeros((h, w), bool); q = U*[w, h]-.5
    for f in F:
        a, b, c = q[f]; d = (b[0]-a[0])*(c[1]-a[1])-(c[0]-a[0])*(b[1]-a[1])
        if abs(d) < 1e-9: continue
        x0, x1 = int(max(0, np.floor(min(a[0], b[0], c[0])-1))), int(min(w-1, np.ceil(max(a[0], b[0], c[0])+1))); y0, y1 = int(max(0, np.floor(min(a[1], b[1], c[1])-1))), int(min(h-1, np.ceil(max(a[1], b[1], c[1])+1)))
        if x1 < x0 or y1 < y0: continue
        X, Y = np.meshgrid(np.arange(x0, x1+1), np.arange(y0, y1+1)); u = ((X-a[0])*(c[1]-a[1])-(c[0]-a[0])*(Y-a[1]))/d; v = ((b[0]-a[0])*(Y-a[1])-(X-a[0])*(b[1]-a[1]))/d; e = .9/np.sqrt(abs(d)); m = (u >= -e) & (v >= -e) & (u+v <= 1+e)
        if not m.any(): continue
        u, v = u[m][:, None], v[m][:, None]; w_ = 1-u-v; yy, xx = Y[m], X[m]; pos[yy, xx] = P[f[0]]*w_+P[f[1]]*u+P[f[2]]*v; nor[yy, xx] = N[f[0]]*w_+N[f[1]]*u+N[f[2]]*v; cov[yy, xx] = True
        if ex is not None: ex[yy, xx] = extra[f[0]]*w_+extra[f[1]]*u+extra[f[2]]*v
    nor /= np.linalg.norm(nor, axis=-1, keepdims=True)+1e-9; return pos, nor, cov, ex
def bleed(c, cov, it=24):      # 絵の 外へ 色を のばす（遠くから 見ても 黒い すじが 出ない）
    c = c.copy(); m = cov.astype(np.float32); c[~cov] = 0; k = np.ones((3, 3), np.float32)
    for _ in range(it):
        s = cv2.filter2D(m, -1, k, borderType=cv2.BORDER_CONSTANT); q = cv2.filter2D(c*m[..., None], -1, k, borderType=cv2.BORDER_CONSTANT); n = (m < .5) & (s > .5)
        if not n.any(): break
        c[n] = (q/np.maximum(s, 1e-6)[..., None])[n]; m[n] = 1
    c[m < .5] = c[cov].mean(0) if cov.any() else .5; return c
def mix(c, d, m): m = np.clip(m, 0, 1); m = m[..., None] if np.ndim(m) == c.ndim-1 else m; return c+(np.asarray(d, np.float32)-c)*m
AA = [.0008]      # にじみの はば（m）
def line(d, w): return 1-ss(w-AA[0], w+AA[0], np.abs(d))
def band(x, a, b): return ss(a-AA[0], a+AA[0], x)*(1-ss(b-AA[0], b+AA[0], x))
def tri(x): return np.abs((x % 1)*2-1)      # 0..1 の 三角波
def dash(s, n=.011, k=.58): q = s/n % 1; return ss(0, .10, q)*(1-ss(k, k+.10, q))
def cut(c, base, sh, k=.55):      # 影：青むらさきへ よせて 2段に
    s = ss(.18, .52, sh)*.55+ss(.55, .88, sh)*.45; b = np.asarray(base, np.float32); d = b*np.array([.66, .60, .74])*(1-k*.30)+np.array([.015, .01, .04]); return d+(b-d)*s[..., None]
def cord(c, d, w, col, edge=.45):      # ひも・糸：ふちが 暗く、まん中が 明るい
    m = line(d, w); c = mix(c, hx(col, .42), line(d, w*1.45)*.8); t = np.clip(1-np.abs(d)/w, 0, 1); return mix(c, hx(col)*(1-edge+edge*1.35*t)[..., None], m)
# ししゅう：s=よこ（m）, t=たて -1..1, 1くり返し p(m)
def motif(kind, s, t, p, h):
    """もようの 濃さ 0..1（色1, 色2）"""
    u = (s/p) % 1; x = (u-.5)*p; y = t*h; z = np.zeros_like(s)
    if kind == 'dia': d = np.abs(x)/(p*.36)+np.abs(y)/(h*.80); return 1-ss(.92, 1.08, d), (1-ss(.34, .50, d))
    if kind == 'zig': d = y-(tri(s/p)*2-1)*h*.55; return line(d, h*.17), line(d-h*.46, h*.05)+line(d+h*.46, h*.05)
    if kind == 'wave': d = y-np.sin(s/p*2*np.pi)*h*.42; a = line(d, h*.13); k = np.hypot(x-p*.25, y+h*.02), np.hypot(x+p*.25, y-h*.02); return a, (1-ss(h*.20, h*.28, k[0]))+(1-ss(h*.20, h*.28, k[1]))
    if kind == 'vine':
        d = y-np.sin(s/p*2*np.pi)*h*.40; a = line(d, h*.08)
        for k_, sg in ((.0, 1), (.5, -1)):
            X = ((s/p-k_+.5) % 1-.5)*p; cx, cy = X-p*.06, y-sg*h*.30; an = sg*.7; q = cx*np.cos(an)+cy*np.sin(an), -cx*np.sin(an)+cy*np.cos(an); a = np.maximum(a, 1-ss(.85, 1.1, np.hypot(q[0]/(p*.16), q[1]/(h*.24))))
        X = ((s/p-.25+.5) % 1-.5)*p; f = np.hypot(X, y+h*.35); an = np.arctan2(y+h*.35, X); r = h*.34*(.72+.28*np.cos(an*5)); return a, 1-ss(r*.85, r*1.1, f)
    if kind == 'dot': d = np.hypot(x, y); return 1-ss(h*.42, h*.54, d), z
    if kind == 'bell':
        b = np.where(y < h*.62, h*(.20+.62*ss(h*.55, -h*.72, y)**1.7), 0); a = (1-ss(-p*.012, p*.012, np.abs(x)-b))*(y > -h*.62)*(y < h*.62); return np.maximum(a, 1-ss(h*.13, h*.2, np.hypot(x, y+h*.74))), band(y, -h*.50, -h*.36)*a
    if kind == 'lace': d = np.hypot(x, y-h*.4); return 1-ss(p*.44, p*.50, np.minimum(d, 9))*(y < h*.4), 1-ss(p*.10, p*.15, np.hypot(x, y))
    if kind == 'rune': i = np.floor(s/p); q = np.sin(i*12.9)*43758.5 % 1; a = line(x, p*.06)*(np.abs(y) < h*.7); b = line(y-h*(.5-q)-x*np.where(q > .5, 1, -1), p*.06)*(np.abs(x) < p*.28); return np.maximum(a, b)*(np.abs(y) < h*.75), z
    return z, z
def border(c, y, y0, y1, s, base, kind=None, c1='f0d890', c2=None, p=.05, edge=None, sh=None):
    """y0..y1 の おびを しき、もようを ならべる"""
    m = band(y, y0, y1); b = hx(base); b = cut(c, b, sh) if sh is not None else b; c = mix(c, b, m); h = (y1-y0)/2; t = (y-(y0+y1)/2)/h
    if kind: a, b2 = motif(kind, s, t, p, h*.72); c = mix(c, hx(c1), a*m); c = mix(c, hx(c2 or c1, .8), b2*m)
    if edge: w = min(.0032, h*.16); c = mix(c, hx(edge), (line(y-y0-w*1.4, w)+line(y-y1+w*1.4, w))*m); c = mix(c, hx(edge, .45), (line(y-y0+AA[0], AA[0]*1.2)+line(y-y1-AA[0], AA[0]*1.2))*.7)
    return c
def weave(shape, k=.03, f=2.2, seed=1): r = np.random.default_rng(seed); y, x = np.mgrid[0:shape[0], 0:shape[1]]; return 1+k*(np.sin(x*np.pi/f)*np.sin(y*np.pi/f))+k*.6*cv2.GaussianBlur(r.normal(0, 3, shape).astype(np.float32), (0, 0), 2.2)
def leather(shape, seed=2, k=.10): r = np.random.default_rng(seed); a = cv2.GaussianBlur(r.normal(0, 1, shape).astype(np.float32), (0, 0), 2)*2+cv2.GaussianBlur(r.normal(0, 1, shape).astype(np.float32), (0, 0), 14)*12; return 1+k*np.clip(a, -2, 2)*.6
def hair(n, col, seed=4, ring=1.):
    """髪：根もとは 暗く、上の ほうに 光の 輪、毛先は 明るく あたたかい 色"""
    r = np.random.default_rng(seed); y, x = np.mgrid[0:n, 0:n].astype(np.float32)/n; b = hx(col); l = float(b@[.3, .6, .1]); wrap = lambda a: np.concatenate([a, a[:1]])
    def cols(k, s): q = r.normal(0, 1, k); return np.interp(x[0]*k, np.arange(k+1), wrap(q))*s
    st = cols(9, .5)+cols(26, .35)+cols(70, .22); v = y; dk = np.clip(b*np.array([.60, .50, .66])+[.02, .0, .035], 0, 1); hi = np.clip(b*1.18+[.12, .10, .06], 0, 1); hi = hi+(1-hi)*(.18 if l < .45 else .10)
    c = b[None, None]*(1+.0*x[..., None]); c = mix(c, dk, (1-ss(.0, .20, v))*.62); c = mix(c, dk, ss(.25, 1.2, st[None]+.25*np.sin(v*5))*.50); c = mix(c, np.clip(b*1.12+[.04, .02, .01], 0, 1), ss(.2, 1.1, -st[None])*.55); c = mix(c, np.clip(b*np.array([1.14, 1.02, .96])+.02, 0, 1), ss(.55, 1., v)*.45)
    z = tri(x*11)*.045+tri(x*27+.3)*.025+st[None]*.018; m = ss(.205, .222, v+z-.03)*(1-ss(.285, .315, v-z*.8+.02)); c = mix(c, hi, m*.80*ring); m2 = ss(.335, .345, v+z*.6)*(1-ss(.352, .366, v+z*.6)); c = mix(c, hi, m2*.42*ring); return np.clip(c, 0, 1)
