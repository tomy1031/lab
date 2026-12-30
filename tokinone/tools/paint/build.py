"""建物の 素材を 筆で 描きおろす：石積み・れんが・石だたみ・瓦・板・しっくい。ひとつずつの 石に 色と ふちの 光を つけ、でこぼこ（法線）も いっしょに 作る。
   python tools/paint/build.py assets [名前…]"""
import sys, json, numpy as np, cv2; from PIL import Image
OUT = sys.argv[1]; only = sys.argv[2:]; J = json.load(open(f'{OUT}/tex/tex.json')); lin = lambda v: np.where(v <= .04045, v/12.92, ((v+.055)/1.055)**2.4)
def ss(a, b, x): t = np.clip((x-a)/(b-a), 0, 1); return t*t*(3-2*t)
def hexc(h): return np.array([int(h[i:i+2], 16)/255 for i in (0, 2, 4)], np.float32)
def blur(a, s): p = int(s*4)+2; q = np.pad(a, ((p, p), (p, p))+((0, 0),)*(a.ndim-2), 'wrap'); return cv2.GaussianBlur(q, (0, 0), s)[p:-p, p:-p]
def noise(r, n, c, o=4, g=.55, cy=None):     # つなぎ目なし
    s = np.zeros((n, n), np.float32); a = 1; t = 0; cy = cy or c
    for i in range(o): kx, ky = min(c*2**i, n//2), min(cy*2**i, n//2); q = np.pad(r.normal(size=(ky, kx)).astype(np.float32), 3, 'wrap'); q = cv2.resize(q, None, fx=n/kx, fy=n/ky, interpolation=cv2.INTER_CUBIC); ox, oy = int(3*n/kx), int(3*n/ky); s += q[oy:oy+n, ox:ox+n]*a; t += a*a; a *= g
    return s/np.sqrt(t)
def brush(r, n, count, L, ang, w=(.10, .22), sp=.28):       # 筆の あと -1..1
    a = np.zeros((n*2, n*2), np.float32); c = np.zeros_like(a)
    for _ in range(count):
        x, y = r.uniform(0, n, 2); l = L*r.uniform(.5, 1.5); t = max(1, int(l*r.uniform(*w))); th = ang(r); dx, dy = np.cos(th)*l/2, np.sin(th)*l/2; v = float(r.normal(0, sp)); al = r.uniform(.3, .7)
        for ox in (0, n):
            for oy in (0, n):
                X, Y = x+ox-(n if x > n*.5 and ox else 0)*0, y+oy; p0, p1 = (int(X-dx), int(Y-dy)), (int(X+dx), int(Y+dy)); x0, x1 = max(0, min(p0[0], p1[0])-t-1), max(p0[0], p1[0])+t+2; y0, y1 = max(0, min(p0[1], p1[1])-t-1), max(p0[1], p1[1])+t+2; sub = a[y0:y1, x0:x1]
                if sub.size == 0: continue
                m = np.zeros(sub.shape, np.uint8); cv2.line(m, (p0[0]-x0, p0[1]-y0), (p1[0]-x0, p1[1]-y0), 255, t, cv2.LINE_AA); q = m.astype(np.float32)/255*al; sub += (v-sub)*q
    h = n//2; o = a[h:h+n, h:h+n]; return np.roll(o, (h, h), (0, 1))
class Tex:
    def __init__(s, n, seed, base, dep=.0): s.n = n; s.r = np.random.default_rng(seed); s.c = np.zeros((n, n, 3), np.float32)+hexc(base); s.h = np.zeros((n, n), np.float32); s.wx = noise(s.r, n, 10); s.wy = noise(s.r, n, 10); s.fx = noise(s.r, n, 40, 3); s.fy = noise(s.r, n, 40, 3)
    def cell(s, x, y, w, h, col, rad=.3, warp=4, bev=10, hi=.16, lo=.20, crown=.10, grad=0., drop=0, clip=0, inf=0):
        """x,y=左上（px）。角の まるい 石を ひとつ"""
        n = s.n; m = int(warp*3+bev+8+drop); ix = np.arange(int(x)-m, int(x+w)+m) if not inf else np.arange(n); iy = np.arange(int(y)-m, int(y+h)+m); iy = iy[(iy >= 0) & (iy < n)] if clip else iy; S = np.ix_(iy % n, ix % n); X, Y = np.meshgrid(ix, iy); X = X-(x+w/2)+s.wx[S]*warp+s.fx[S]*warp*.35; Y = Y-(y+h/2)+s.wy[S]*warp+s.fy[S]*warp*.35; R = rad*min(w, h); qx, qy = np.abs(X)-(w/2-R)-inf*9e3, np.abs(Y)-(h/2-R)
        d = np.hypot(np.maximum(qx, 0), np.maximum(qy, 0))+np.minimum(np.maximum(qx, qy), 0)-R; a = ss(.8, -.8, d)
        if drop: dd = ss(drop, -drop*.3, np.where(Y > 0, d, d+drop)); s.c[S] *= (1-.50*dd*(1-a))[..., None]      # 下の 段への 影
        e = np.clip(-d/bev, 0, 1); H = np.sqrt(1-(1-e)**2); nx, ny = X/(w/2), Y/(h/2); edge = 1-e; up = np.clip(-ny*1.2-nx*.45, -1, 1); up = np.where(np.abs(nx)*w > np.abs(ny)*h*1.0+(w-h), up*.7, up)
        c = col*(1+crown*(-ny)-.0*nx)[..., None]*(1+grad*ny)[..., None]; c = c*(1+hi*2.2*np.clip(up, 0, 1)*edge**1.2-lo*2.2*np.clip(-up, 0, 1)*edge**.9)[..., None]; s.c[S] += (c-s.c[S])*a[..., None]; s.h[S] = np.maximum(s.h[S]*(1-a), H*a) if not drop else s.h[S]*(1-a)+(H*.35+.35+.30*ny)*a
    def strokes(s, k, count, L, ang, **q): s.c *= (1+k*brush(s.r, s.n, count, L, ang, **q))[..., None]
    def speck(s, k, c=60): v = noise(s.r, s.n, c, 3); s.c *= (1+k*v)[..., None]
    def tone(s, k, c=3): v = noise(s.r, s.n, c, 3); s.c *= (1+k*v)[..., None]
    def cracks(s, cnt, L, dark=.45, w=2, ang=None):
        r = s.r; n = s.n; M = np.zeros((n*3, n*3), np.uint8)
        for _ in range(cnt):
            x, y = r.uniform(0, n, 2); th = (ang or (lambda r: r.uniform(0, 6.28)))(r); P = [(x, y)]
            for _ in range(int(L*r.uniform(.4, 1.3)/9)): th += r.normal(0, .42 if ang is None else .10); x += np.cos(th)*9; y += np.sin(th)*9; P.append((x, y))
            for ox in range(3):
                for oy in range(3): cv2.polylines(M, [np.int32([(a+ox*n, b+oy*n) for a, b in P])], False, 255, w, cv2.LINE_AA)
        q = blur(M[n:2*n, n:2*n].astype(np.float32)/255, .7); s.c *= (1-dark*q)[..., None]; s.c += (np.roll(q, 2, 0)*.10)[..., None]*(1-q[..., None]); s.h -= q*.35
    def save(s, k, bump=1.0, q=88):
        a = np.clip(s.c, 0, 1); a = cv2.GaussianBlur(np.pad(a, ((4, 4), (4, 4), (0, 0)), 'wrap'), (0, 0), .55)[4:-4, 4:-4]; Image.fromarray((a*255).round().astype(np.uint8)).save(f'{OUT}/tex/{k}.webp', quality=q, method=6); f = J.get(k, {}).get('n', 0); J[k] = dict(avg=[round(float(x), 4) for x in lin(a.astype(np.float64)).mean((0, 1))], n=f, src='paint/build.py')
        if f:
            h = blur(s.h, 1.2)*s.n/64*bump; gx = (np.roll(h, -1, 1)-np.roll(h, 1, 1)); gy = (np.roll(h, -1, 0)-np.roll(h, 1, 0)); N = np.stack([-gx, gy, np.ones_like(h)], -1); N /= np.linalg.norm(N, axis=-1, keepdims=True); im = Image.fromarray(((N*.5+.5)*255).round().astype(np.uint8)); im = im.resize((512, 512), Image.LANCZOS); im.save(f'{OUT}/tex/{k}_n.webp', quality=84, method=6)
        print(k, flush=True)
def jit(r, cols, k=.10, hue=.012): c = hexc(cols[r.integers(len(cols))])*(1+r.normal(0, k)); return np.clip(c*(1+r.normal(0, hue, 3)), 0, 1).astype(np.float32)
def split(r, n, mn, mx):        # n を 幅 mn..mx に 分ける
    a = [0]; 
    while a[-1] < n: a.append(a[-1]+r.uniform(mn, mx))
    a = np.array(a[:-1] if n-a[-2] < mn*.6 else a); return a/a[-1]*n
any_ = lambda r: r.uniform(0, 3.14)
def masonry(k, seed, mortar, cols, rows, wmin, wmax, gap, rad, warp, bev, hi, lo, var=.10, big=0, st=.10, cr=10, vary=.12):
    n = 1024; t = Tex(n, seed, mortar); r = t.r; t.strokes(.35, 900, 26, any_); hs = 1+r.uniform(-vary, vary, rows); ys = np.concatenate([[0], np.cumsum(hs)]); ys = ys/ys[-1]*n; skip = {}
    for j in range(rows):
        h = ys[j+1]-ys[j]; xs = split(r, n, wmin*h, wmax*h); o = r.uniform(0, n)
        for i in range(len(xs)-1):
            w = xs[i+1]-xs[i]; c = jit(r, cols, var)
            if big and w < h*1.15 and r.random() < big: t.cell(xs[i]+o+gap/2, ys[j]+gap/2, w-gap, h*.46-gap*.5, c, rad, warp, bev*.8, hi, lo); t.cell(xs[i]+o+gap/2, ys[j]+h*.5+gap*.25, w-gap, h*.5-gap*.75, jit(r, cols, var), rad, warp, bev*.8, hi, lo)
            else: t.cell(xs[i]+o+gap/2, ys[j]+gap/2, w-gap, h-gap, c, rad, warp, bev, hi, lo)
    t.strokes(st, 2600, 34, lambda r: r.normal(.35, .6)); t.strokes(st*.8, 5200, 12, any_); t.speck(.035); t.tone(.05); cr and t.cracks(cr, 90, .40); return t
def stone(): return masonry('stone', 21, '6f675c', ['b7ab98', 'a99c8b', 'c4b9a6', '9e9488', 'b3a48c', 'a7a59c'], 7, .85, 1.75, 9, .42, 7, 17, .20, .24, .09, .35).save('stone', .8)
def slate(): return masonry('slate', 22, '7d7a76', ['b4b2ac', 'a8a7a4', 'bfbbb1', '9d9ea0', 'aeb0b0'], 8, 1.2, 2.5, 7, .14, 3, 11, .18, .20, .075, .12, st=.11, cr=16, vary=.05).save('slate', .7)
def cobble(): return masonry('cobble', 23, '5f5a54', ['a8a49c', '9a9894', 'b6b0a4', '8f8f90', 'a59c8e'], 8, .85, 1.35, 10, .50, 5, 24, .20, .22, .10).save('cobble', .8)
def brick(): return masonry('brick', 24, 'a08f7c', ['b0563e', 'a24c38', 'bd6a48', '95473a', 'b5604a'], 12, 2.3, 2.5, 8, .16, 2.4, 8, .18, .20, .10, st=.10, cr=6, vary=.02).save('brick')
def roof(k, seed, cols, rows, cc, rad, hi, lo, drop, warp=2.2, base='3a322e', st=.10, bump=.5, var=.09, gap=2, over=1.45):
    n = 1024; t = Tex(n, seed, base); r = t.r; H = n/rows; W = n/cc
    Q = [[(r.normal(0, W*.02), r.normal(0, H*.025), jit(r, cols, var, .02)) for _ in range(cc)] for _ in range(rows)]
    for J_ in range(rows, -1, -1):      # 上の 段が 下の 段に かぶさる … 下から 描く
        for i in range(cc): a, b, c = Q[J_ % rows][i]; t.cell(i*W+(J_ % 2)*W/2+a+gap/2, J_*H-H*(over-1)+b, W-gap, H*over, c, rad, warp, W*.17, hi, lo, crown=-.06, grad=.10, drop=H*.13, clip=J_ == 0)
    t.strokes(st, 3200, 26, lambda r: r.normal(1.57, .3)); t.speck(.03); t.tone(.05); t.save(k, bump)
def tile(): roof('tile', 31, ['d2683f', 'c65a36', 'dc7a4a', 'b9523a', 'cf7044'], 10, 12, .50, .22, .20, 1)
def shingle(): roof('shingle', 32, ['8f98a2', '828c98', '9aa3ab', '77828f', '8a909c'], 12, 12, .16, .20, .20, 1, 3.2, '2e3238')
def boards(k, seed, base, cols, rows, n=1024, gap=5, grain=.16, nails=True, bev=7, ends=(1.2, 2.6), knots=8, horiz=True, bump=.6, hi=.14, lo=.18):
    t = Tex(n, seed, base); r = t.r; hs = 1+r.uniform(-.16, .16, rows); ys = np.concatenate([[0], np.cumsum(hs)]); ys = ys/ys[-1]*n; N = []
    for j in range(rows):
        xs = split(r, n, n/ends[1], n/ends[0]) if ends else np.array([0, n]); o = r.uniform(0, n); h = ys[j+1]-ys[j]
        for i in range(len(xs)-1):
            w = xs[i+1]-xs[i]; g = gap*.7 if ends else -40; t.cell(xs[i]+o+g/2, ys[j]+gap/2, w-g, h-gap, jit(r, cols, .10, .02), .04, 1.6, bev, hi, lo, crown=.05, inf=int(not ends)); N += [(xs[i]+o+16, ys[j]+h*.28), (xs[i]+o+16, ys[j]+h*.72)]
    al = lambda r: r.normal(0, .035); t.strokes(grain, 2600*n//1024, 170, al, w=(.012, .05)); t.strokes(grain*1.2, 1500*n//1024, 90, al, w=(.010, .022), sp=.34)
    for _ in range(knots): x, y = r.uniform(0, n, 2); [t.cell(x-a*1.5, y-a, a*3, a*2, t.c[int(y) % n, int(x) % n]*f, .9, 1.6, a*.6, .05, .1) for a, f in ((13, .82), (8, .66), (4, .50))]
    if nails and ends: [t.cell(x-4.5, y-4.5, 9, 9, hexc('4a4038'), .9, .5, 4, .5, .3) for x, y in N]
    t.tone(.05); 
    if not horiz: t.c = t.c.transpose(1, 0, 2)[:, ::-1]; t.h = t.h.T[:, ::-1]
    t.save(k, bump)
def plank(): boards('plank', 41, '3f3026', ['9a7a58', '8c6c4c', 'a78663', '84664a', '987050'], 6)
def floor(): boards('floor', 42, '4a3322', ['b9824e', 'a97444', 'c4905c', 'a06c40', 'b27c4c'], 7, grain=.13, gap=4, ends=(1.05, 2.0))
def timber(): boards('timber', 43, '4a3a2c', ['a98c6c', 'a08262', 'b09474'], 3, 512, gap=3, grain=.24, ends=None, knots=3, horiz=False, bev=5)
def plaster():
    t = Tex(1024, 51, 'cfc6b6'); t.strokes(.10, 1500, 150, lambda r: r.normal(.4, .9), w=(.16, .34), sp=.30); t.strokes(.06, 3000, 60, any_, w=(.12, .28)); t.tone(.05, 4); t.h = noise(t.r, 1024, 9, 5)*.05+brush(t.r, 1024, 1500, 120, lambda r: r.normal(.4, .9), w=(.14, .3))*.22; t.cracks(5, 110, .22, 2); t.save('plaster', .7)
def marble():
    n = 1024; t = Tex(n, 52, '8f8676'); r = t.r
    for j in range(4):
        o = (j % 2)*n/6+r.uniform(-20, 20)
        for i in range(3): t.cell(i*n/3+o+2, j*n/4+2, n/3-4, n/4-4, jit(r, ['d8d0c0', 'cfc7b8', 'e0d9ca', 'd2cbc0'], .035, .012), .03, .8, 9, .10, .12, crown=.03)
    t.strokes(.05, 1600, 110, lambda r: r.normal(.6, .5), w=(.08, .22)); v = np.abs(noise(r, n, 4, 5, .6)); t.c *= (1-.10*np.exp(-(v/.035)**2))[..., None]; t.speck(.015); t.save('marble', .5)
def thatch():
    n = 1024; t = Tex(n, 53, '8a6c3c'); r = t.r; rows = 5; H = n/rows
    for j in range(rows):
        J_ = rows-1-j; y0 = J_*H
        for i in range(520):
            x = r.uniform(0, n); L = H*r.uniform(1.0, 1.42); w = r.uniform(3, 8); c = hexc(['cda55a', 'b98f4a', 'dcb86c', 'a67e40', 'c49a54'][r.integers(5)])*r.uniform(.84, 1.12); th = r.normal(0, .06); y = y0-H*.35+r.uniform(-.1, .1)*H
            for ox in (-n, 0, n):
                for oy in (-n, 0, n):
                    X, Y = x+ox, y+oy
                    if not (-20 < X < n+20 and -L*1.2 < Y < n+20): continue
                    a, b = (int(X), int(Y)), (int(X+th*L), int(Y+L)); cv2.line(t.c, (a[0]+2, a[1]), (b[0]+3, b[1]+3), (c*.62).tolist(), int(w), cv2.LINE_AA); cv2.line(t.c, a, b, c.tolist(), int(w), cv2.LINE_AA); w > 5 and cv2.line(t.c, (a[0]-1, a[1]), (b[0]-1, b[1]), np.minimum(1, c*1.18).tolist(), 1, cv2.LINE_AA)
    yy = (np.arange(n)[:, None]/H) % 1; t.c *= (1-.20*ss(.22, .0, yy)+.05*yy)[..., None]; t.c = blur(t.c, .8); t.save('thatch')
ALL = dict(stone=stone, slate=slate, cobble=cobble, brick=brick, tile=tile, shingle=shingle, plank=plank, floor=floor, timber=timber, plaster=plaster, marble=marble, thatch=thatch)
for k in only or ALL: ALL[k]()
json.dump(J, open(f'{OUT}/tex/tex.json', 'w'))
