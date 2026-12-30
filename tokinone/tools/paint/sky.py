"""空を 描く：雲を「まるい 房の 集まり」として 組み立て、太陽の 向きから 光と 影を つけた、手描き風の 全天の 絵。
   python tools/paint/sky.py assets/sky [名前…]     横 4096（まわり 1周）× 縦 1088（真上 → 地平の 少し 下）"""
import sys, json, numpy as np; from PIL import Image; import cv2
OUT = sys.argv[1]; only = sys.argv[2:]; W, H, FR = 4096, 1088, .53
def hexc(h): return np.array([int(h[i:i+2], 16)/255 for i in (0, 2, 4)], np.float32)
def ss(a, b, x): t = np.clip((x-a)/(b-a), 0, 1); return t*t*(3-2*t)
def noise(rng, cx, cy, w=W, h=H):      # 横に つながる なめらかな ざらつき -1..1
    g = rng.normal(size=(cy+4, cx)).astype(np.float32); g = np.concatenate([g[:, -2:], g, g[:, :3]], 1); m = cv2.resize(g, (int(w*(cx+5)/cx), int(h*(cy+4)/cy)), interpolation=cv2.INTER_CUBIC); ox = int(round(w*2/cx)); oy = int(round(h*2/cy)); return m[oy:oy+h, ox:ox+w]
def fbm(rng, cx, cy, o=5, g=.5): 
    s = np.zeros((H, W), np.float32); a = 1; t = 0
    for i in range(o): s += noise(rng, min(cx*2**i, W//2), min(cy*2**i, H//2))*a; t += a*a; a *= g
    return s/np.sqrt(t)
YY, XX = np.mgrid[0:H, 0:W].astype(np.float32); AZ = (XX+.5)/W*2*np.pi-np.pi; EL = np.pi/2-(YY+.5)/H*FR*np.pi      # 方位・高さ
class Sky:
    def __init__(s, seed, pal): s.r = np.random.default_rng(seed); s.p = pal; s.sun = pal['sun']; s.wx = fbm(s.r, 60, 16, 6, .62); s.wy = fbm(s.r, 60, 16, 6, .62); s.base()
    def base(s):
        p = s.p; e = np.clip(EL/(np.pi/2), -.1, 1); c = np.zeros((H, W, 3), np.float32); st = [(k, hexc(h)) for k, h in p['grad']]
        for (a, ca), (b, cb) in zip(st, st[1:]): m = (e >= a) & (e <= b); t = ((e-a)/(b-a))[..., None]; c = np.where(m[..., None], ca+(cb-ca)*t, c)
        c = np.where((e < st[0][0])[..., None], st[0][1], c); d = np.sin(EL)*np.sin(s.sun[1])+np.cos(EL)*np.cos(s.sun[1])*np.cos(AZ-s.sun[0]); s.d = np.clip(d, 0, 1); g = hexc(p['glow']); k = p.get('gk', 1)
        a = np.clip((s.d**6*.34+s.d**40*.45)*k, 0, 1)[..., None]; c = 1-(1-c)*(1-g*a); s.c = c; s.disc()
    def disc(s):
        if s.p.get('disc'): q = np.arccos(np.clip(s.d, 0, 1)); s.c = np.maximum(s.c, (ss(.030, .022, q)[..., None])*hexc(s.p['disc']))
    def cirrus(s, k, col, lo=.35, hi=1.1, cx=5, cy=26, th=.35):    # うすい すじ雲
        a = fbm(s.r, cx, cy, 5, .55)+.5*fbm(s.r, cx*7, cy*2, 4, .6); m = ss(th, th+1.5, a)*ss(lo-.15, lo+.2, EL)*(1-ss(hi, hi+.3, EL))*k; s.c += (hexc(col)-s.c)*m[..., None]
    def cloud(s, az, el, w, h, n=46, haze=0., soft=1., tower=.6, seed=None):
        """az=方位 el=底の 高さ w=はばの 半分 h=高さ（ラジアン）"""
        r = s.r; P = []
        for i in range(n):      # 大きな 房：底は 平ら、上は もり上がる
            t = r.uniform(-1, 1); env = (1-abs(t)**(1.6+tower))*(.72+.28*np.cos(t*5+az*7)); y = r.uniform(0, 1)**.75*env; rr = (.10+.17*r.random())*(1-.45*y)*(1-.35*abs(t)); P.append((t*w, y*h, rr*min(w, h*1.35), r.uniform(-.5, .5)*.5))
        Q = list(P)
        for x, y, q, z in P:    # 小さな 房を まわりに
            for _ in range(9): a = r.uniform(0, np.pi*2) if r.random() < .3 else r.uniform(-.4, np.pi+.4); k = q*r.uniform(.24, .52); Q.append((x+np.cos(a)*q*.86, max(0, y+np.sin(a)*q*.86), k, z+q*r.uniform(.1, .6)))
        R = max(w, h); x0 = int((az-w*1.35/np.cos(el)+np.pi)/(2*np.pi)*W); x1 = int((az+w*1.35/np.cos(el)+np.pi)/(2*np.pi)*W)+1; y1 = min(H, int((np.pi/2-(el-h*.16))/(FR*np.pi)*H)); y0 = max(0, int((np.pi/2-(el+h*1.3))/(FR*np.pi)*H)); ix = np.arange(x0, x1) % W
        lx = ((np.arange(x0, x1)+.5)/W*2*np.pi-np.pi-az)[None]*np.cos(el+h*.4)+0*EL[y0:y1, :1]; ly = EL[y0:y1, :1]-el+0*lx; amp = R*.030*soft; wx, wy = s.wx[y0:y1][:, ix], s.wy[y0:y1][:, ix]; X = lx+wx*amp; Y = ly+wy*amp*.8; shp = X.shape; sw = np.zeros(shp, np.float32); N = np.zeros(shp+(3,), np.float32); cov = np.zeros(shp, np.float32); px = 2*np.pi/W
        for x, y, q, z in Q:
            i0 = int((x-q*1.25-amp*3-lx[0, 0])/px/np.cos(el+h*.4)); i1 = int((x+q*1.25+amp*3-lx[0, 0])/px/np.cos(el+h*.4))+1; j0 = int((ly[0, 0]-(y+q*1.25+amp*3))/(FR*np.pi/H)); j1 = int((ly[0, 0]-(y-q*1.25-amp*3))/(FR*np.pi/H))+1; i0, j0 = max(0, i0), max(0, j0); i1, j1 = min(shp[1], i1), min(shp[0], j1)
            if i1 <= i0 or j1 <= j0: continue
            sl = (slice(j0, j1), slice(i0, i1)); dx, dy = (X[sl]-x)/q, (Y[sl]-y)/q; d2 = dx*dx+dy*dy; m = d2 < 1; nz = np.sqrt(np.clip(1-d2, 0, 1)); zz = z+q*nz; w_ = np.where(m, np.exp(np.clip(zz/R*26, -40, 40)), 0)*(nz*.8+.2); sw[sl] += w_; N[sl] += w_[..., None]*np.stack([dx, dy, nz], -1); cov[sl] = np.maximum(cov[sl], ss(0, .10*soft, 1-np.sqrt(d2)))
        N /= sw[..., None]+1e-9; N /= np.linalg.norm(N, axis=-1, keepdims=True)+1e-6; hy = np.clip(ly/h, 0, 1); da = s.sun[0]-az; L = np.array([np.cos(s.sun[1])*np.sin(da), np.sin(s.sun[1])+.25, -np.cos(s.sun[1])*np.cos(da)*.75+.12], np.float32); L /= np.linalg.norm(L); nl = N@L; det = s.wx[y0:y1][:, ix]*.10+s.wy[y0:y1][:, ix]*.06
        v = nl*.62+hy*.46+det-.02; p = s.p; lit, mid, shd, bas = [hexc(p[k]) for k in ('lit', 'mid', 'shd', 'bas')]; a1, a2, a3 = ss(-.10, .12, v), ss(.20, .40, v), ss(.46, .70, v); c = bas+(shd-bas)*a1[..., None]; c = c+(mid-c)*a2[..., None]; c = c+(lit-c)*a3[..., None]
        rim = np.clip(1-N[..., 2], 0, 1)**2.2*np.clip(np.cos(da), 0, 1)**4*np.clip(1-abs(s.sun[1]-el-h*.5)*.8, 0, 1); c = c+(hexc(p['glow'])*1.08-c)*np.clip(rim*.9, 0, 1)[..., None]
        al = cov*ss(-.05, .10+.10*soft, ly/h+.05*wx); hz = np.clip(haze+(1-ss(0, .10, EL[y0:y1, :1]+0*lx))*.5, 0, 1); bg = s.c[y0:y1][:, ix]; c = c+(bg-c)*(hz*.75)[..., None]; s.c[y0:y1][:, ix] = bg+(c-bg)*al[..., None]; t = s.c[y0:y1]; t[:, ix] = bg+(c-bg)*al[..., None]
    def row(s, n, el, w, h, haze, **k):     # 地平に ならぶ 遠い 雲
        for a in np.sort((np.arange(n)+s.r.uniform(-.35, .35, n))/n*2*np.pi-np.pi): s.cloud(a, el+s.r.uniform(-.006, .010), w*s.r.uniform(.6, 1.4), h*s.r.uniform(.5, 1.3), n=26, haze=haze, **k)
    def paint(s, rad=4):    # 筆の かんじ
        a = (np.clip(s.c, 0, 1)*255).astype(np.uint8); b = np.concatenate([a[:, -32:], a, a[:, :32]], 1); q = cv2.xphoto.oilPainting(b, rad, 1)[:, 32:-32].astype(np.float32)/255; q = cv2.GaussianBlur(q, (0, 0), .7); d = q*.72+np.clip(s.c, 0, 1)*.28; return d+s.r.normal(0, .0035, (H, W, 1)).astype(np.float32)
D = np.radians
PAL = {
 'now': dict(sun=(D(20), D(50)), glow='fff6da', gk=.8, disc='fffbe8', grad=[(-.1, 'cfeaf5'), (0, 'c4e6f6'), (.10, '9dd4f2'), (.32, '58aeea'), (.65, '2d84d6'), (1, '1f66bd')], lit='fffdf6', mid='e4eef8', shd='a9c3e2', bas='86a4cf'),
 'sunny': dict(sun=(D(20), D(58)), glow='fffbe6', gk=.8, disc='ffffff', grad=[(-.1, 'dff2f4'), (0, 'd2eef4'), (.12, 'a5dcf2'), (.35, '62b9ee'), (.7, '3a93df'), (1, '2a78cd')], lit='ffffff', mid='ecf3fa', shd='b7cde8', bas='97b4d8'),
 'morning': dict(sun=(D(20), D(14)), glow='ffe9b8', gk=1.2, disc='fffbe6', grad=[(-.1, 'ffe7c6'), (0, 'ffe2bd'), (.08, 'ffd9bc'), (.22, 'c9dbe8'), (.45, '8cc3ea'), (1, '4c93d6')], lit='fff6e2', mid='ffe3cd', shd='c3bfdc', bas='a3a9d2'),
 'dawn': dict(sun=(D(20), D(9)), glow='ffe6c2', gk=1.15, disc='fff6e0', grad=[(-.1, 'ffdcc8'), (0, 'ffd6c8'), (.08, 'f8c8cf'), (.2, 'dcc0df'), (.42, 'a9b4e4'), (1, '6d8dd2')], cir='f2d3e2', lit='fff0e4', mid='ffd6d2', shd='c4aed8', bas='9f97cc'),
 'war': dict(sun=(D(20), D(7)), glow='ffc163', gk=1.35, disc='fff0bc', grad=[(-.1, 'ffbf72'), (0, 'ffb566'), (.07, 'fb9a5c'), (.18, 'd97a6c'), (.36, '95628a'), (.65, '5a4a86'), (1, '39386e')], cir='c87f92', lit='ffd28e', mid='ee8a62', shd='8f4f72', bas='5b3c6a'),
 'dusk': dict(sun=(D(20), D(4)), glow='ff9f6a', gk=1.2, disc='ffe2b0', grad=[(-.1, 'ff9f78'), (0, 'fb9476'), (.07, 'dd7f88'), (.18, 'a56b9e'), (.38, '5f5599'), (.7, '363a78'), (1, '232a5e')], cir='8f6aa6', lit='ffb48c', mid='c9708c', shd='6d4c8a', bas='453a74'),
 'gray': dict(sun=(D(20), D(40)), glow='e6edf4', gk=.5, grad=[(-.1, 'bcc6d2'), (0, 'b6c1cf'), (.15, 'a6b3c4'), (.45, '8795aa'), (1, '66748c')], lit='dfe6ee', mid='b9c4d2', shd='8995a9', bas='6d798f'),
 'stars': dict(sun=(D(20), D(35)), glow='bcd0ff', gk=.5, grad=[(-.1, '2c4a86'), (0, '294681'), (.1, '20386f'), (.3, '16285a'), (.6, '0e1b45'), (1, '091233')], lit='7f97cf', mid='4c64a4', shd='2c3f7c', bas='1e2e63'),
}
def make(n):
    p = PAL[n]; s = Sky(sum(map(ord, n))*7, p); D_ = np.radians; sa = p['sun'][0]
    if n == 'stars':
        r = s.r; f = fbm(r, 11, 7, 7, .62); f2 = fbm(r, 22, 14, 6, .6); band = (EL-D_(46)-D_(30)*np.sin(AZ+.9))/D_(15); mw = np.exp(-band**2)*np.clip(.62+.55*f, 0, 1.7); dust = ss(.1, 1.2, f2)*np.exp(-(band*2.2)**2)
        s.c += np.array([.17, .24, .46])*mw[..., None]*.80; s.c += np.array([.42, .24, .40])*(np.exp(-(band*1.9)**2)*np.clip(.5+.6*f, 0, 1.5))[..., None]*.42; s.c *= 1-.42*dust[..., None]; s.c += np.array([.05, .16, .20])*(ss(.4, 2, fbm(r, 5, 4, 4))*.35)[..., None]
        mwp = np.clip(mw, 0, 1)
        for k in range(15000):
            el = np.arcsin(r.uniform(-.02, 1)); az = r.uniform(-np.pi, np.pi); x = int((az+np.pi)/(2*np.pi)*W) % W; y = min(H-1, int((np.pi/2-el)/(FR*np.pi)*H)); near = mwp[y, x]
            if k > 3200 and r.random() > near*.95: continue
            b = r.random(); b = b**9 if k > 90 else .55+.45*b; col = np.array([[.72, .84, 1], [1, .90, .72], [.94, .95, 1], [1, .80, .74], [.80, .90, 1]][r.integers(5)]); ex = min(5., 1/max(.2, np.cos(el))); I = .16+.84*b*(1 if k <= 90 else .8)
            R_ = .55+2.3*b if k <= 90 else .55+1.1*b; n_ = int(R_*4+4); yy, xx = np.mgrid[-n_:n_+1, -int(n_*ex)-1:int(n_*ex)+2].astype(np.float32); xx /= ex; d2 = xx*xx+yy*yy; g = np.exp(-d2/(2*(R_*.62)**2))*I*1.5+(np.exp(-np.sqrt(d2)/(R_*1.6))*.22*I if k <= 90 else 0)
            if k <= 26: g = g+(np.exp(-np.abs(xx)/.7-np.abs(yy)/(R_*1.9))+np.exp(-np.abs(yy)/.7-np.abs(xx)/(R_*1.9)))*.55
            ys = y+np.arange(-n_, n_+1); ok = (ys >= 0) & (ys < H); xs = (x+np.arange(g.shape[1])-g.shape[1]//2) % W; s.c[np.ix_(ys[ok], xs)] += g[ok][..., None]*col
        q = np.arccos(np.clip(s.d, 0, 1)); mr = .040; a = ss(mr, mr*.93, q); lx = (AZ-p['sun'][0])*np.cos(EL)/mr; ly = (EL-p['sun'][1])/mr; cr = fbm(r, 260, 70, 3, .6); face = np.array([.98, .96, .86])*(1-.13*ss(.1, 1.1, cr))[..., None]-np.array([.10, .07, .02])*ss(.2, 1.1, np.hypot(lx+.35, ly-.3))[..., None]
        s.c += np.array([.42, .52, .78])*(np.exp(-q/.10)*.75+np.exp(-q/.34)*.32)[..., None]; s.c = s.c+(face-s.c)*a[..., None]
        for a_ in (2.0, 3.6, 5.1): s.cloud(D_(20)+a_, D_(3), D_(20), D_(11), n=60, haze=.25)
        for a_ in (.55, -.62): s.cloud(D_(20)+a_, D_(17), D_(13), D_(5), n=60, haze=.2, soft=1.6, tower=.1)
        s.row(16, D_(1), D_(10), D_(4), .45); s.c = np.clip(s.c, 0, 1)
        return s.c+s.r.normal(0, .003, (H, W, 1)).astype(np.float32)
    if n == 'gray':
        a = fbm(s.r, 7, 5, 6, .55); m = ss(-.8, 1.4, a)*ss(.02, .5, EL); s.c += (hexc('dfe6ee')-s.c)*(m*.45)[..., None]; b = fbm(s.r, 10, 9, 5, .55); s.c += (hexc('76849b')-s.c)*(ss(.2, 1.6, b)*.42)[..., None]
        s.row(18, D_(.5), D_(12), D_(7), .45)
        for el, n_, w, h, hz in ((50, 7, 30, 9, .10), (33, 11, 24, 9, .14), (19, 13, 20, 9, .22), (8, 15, 17, 8, .34)):
            for a in (np.arange(n_)+s.r.uniform(-.3, .3, n_))/n_*2*np.pi-np.pi: s.cloud(a, D_(max(3, el+s.r.uniform(-8, 8))), D_(w*s.r.uniform(.7, 1.25)), D_(h*s.r.uniform(.7, 1.3)), n=60, soft=2.0, haze=hz, tower=.1)
        g = np.clip(s.d, 0, 1); s.c += (hexc('f2f5f8')-s.c)*np.clip(g**10*.55+g**60*.4, 0, .9)[..., None]; return s.paint(5)
    low = n in ('war', 'dusk', 'dawn', 'morning'); s.cirrus(.50 if low else .42, p.get('cir', p['lit']), D_(24), D_(66), th=.35 if low else .45)
    if low: s.cirrus(.6, p['mid'], D_(6), D_(26), 4, 60, .25)
    s.row(26, D_(.4), D_(8), D_(4.2), .55); s.row(15, D_(1.0), D_(12), D_(7), .32)
    T_ = {'now': [(78, 3, 24, 30), (205, 2.5, 20, 25), (300, 3, 17, 18), (142, 3, 15, 13), (-14, 2, 15, 12)], 'sunny': [(95, 3, 20, 20), (230, 3, 18, 17), (320, 3, 13, 10)], 'war': [(62, 2, 26, 24), (-42, 2, 22, 17), (168, 2, 26, 27), (240, 2, 20, 15)], 'dusk': [(70, 2, 24, 18), (-50, 2, 18, 12), (190, 2, 26, 22)], 'dawn': [(82, 2, 22, 21), (-60, 2, 20, 16), (200, 2, 22, 20), (140, 2, 14, 10)], 'morning': [(88, 2, 21, 20), (-58, 2, 18, 13), (215, 2, 22, 19), (150, 2, 14, 11)]}[n]
    for a, e, w, h in T_: s.cloud(D_(a+20), D_(e), D_(w), D_(h), n=74, haze=.10, tower=.9); [s.cloud(D_(a+20+d*w*1.05), D_(e*.6), D_(w*.55), D_(h*.34), n=34, haze=.14) for d in (-1, 1)]
    for _ in range({'now': 9, 'sunny': 6}.get(n, 5)): s.cloud(s.r.uniform(-np.pi, np.pi), D_(s.r.uniform(26, 52)), D_(s.r.uniform(6, 12)), D_(s.r.uniform(3.6, 6.5)), n=70, soft=1.5, tower=.1)
    return s.paint()
if __name__ == '__main__':
    J = json.load(open(f'{OUT}/sky.json')) if not only or 1 else {}
    for n in only or PAL:
        im = np.clip(make(n), 0, 1); Image.fromarray((im*255).round().astype(np.uint8)).save(f'{OUT}/{n}.webp', quality=88, method=6); az, el = PAL[n]['sun']; J[n] = dict(src='paint/sky.py', sun=[round(float(np.cos(az)*np.cos(el)), 4), round(float(np.sin(el)), 4), round(float(np.sin(az)*np.cos(el)), 4)], amb=[1, 1, 1], horizon=[round(float(x), 4) for x in im[int(H*(np.pi/2-.02)/(FR*np.pi))].mean(0)], frac=FR); print(n, im.shape, flush=True)
    json.dump(J, open(f'{OUT}/sky.json', 'w'))
