"""素材を 手描き風に する：写真の こまかい ざらつきを 筆の 面に まとめ、石や 瓦の 角に 光を のせる。地面は 筆で 描きおろす。
   python tools/paint/tex.py <ph> assets"""
import sys, json, numpy as np, cv2; from PIL import Image
PH, OUT = sys.argv[1:3]; only = sys.argv[3:]; J = json.load(open(f'{OUT}/tex/tex.json'))
lin = lambda v: np.where(v <= .04045, v/12.92, ((v+.055)/1.055)**2.4)
def wrap(a, p): return np.concatenate([a[-p:], a, a[:p]], 0) if a.ndim < 2 else np.pad(a, ((p, p), (p, p))+((0, 0),)*(a.ndim-2), 'wrap')
def blur(a, s): p = int(s*4)+2; return cv2.GaussianBlur(wrap(a, p), (0, 0), s)[p:-p, p:-p]
def save(k, a, src): a = np.clip(a, 0, 1); Image.fromarray((a*255).round().astype(np.uint8)).save(f'{OUT}/tex/{k}.webp', quality=86, method=6); J[k] = dict(avg=[round(float(x), 4) for x in lin(a.astype(np.float64)).mean((0, 1))], n=J.get(k, {}).get('n', 0), src=src); print(k, a.shape, flush=True)
def paint(src, n, rad=5, hue=.45, edge=.9, soft=.8, con=1.0):
    a = np.asarray(Image.open(f'{PH}/textures/{src}/diff.jpg').convert('RGB').resize((n, n), Image.LANCZOS)); p = 32; b = cv2.xphoto.oilPainting(wrap(cv2.bilateralFilter(a, 9, 40, 7), p), rad, 1)[p:-p, p:-p].astype(np.float32)/255; b = cv2.GaussianBlur(b, (0, 0), .6); l = b@np.array([.3, .6, .1], np.float32); m = b.mean((0, 1)); ml = m@np.array([.3, .6, .1])
    low = blur(l, n/7); l = l-(low-l.mean())*.65; t = b/(b@np.array([.3, .6, .1], np.float32))[..., None].clip(.03); t = t*(1-hue)+(m/ml)*hue      # 大きな むらを へらし、色を そろえる
    e = blur(l, 1.2)-blur(l, 5.); hi = np.clip(e, 0, 1); lo = np.clip(-e, 0, 1); l = l.mean()+(l-l.mean())*con; l = l*soft+l.mean()*(1-soft)+hi*edge*.9-lo*edge*.7; return np.clip(l, .02, 1)[..., None]*t
def strokes(n, seed, count, size, ang, vary=.35, tone=((0, 1),)):     # 筆の あと：濃い・薄い 短い 線を つなぎ目なく かさねる
    r = np.random.default_rng(seed); a = np.full((n*3, n*3), .5, np.float32)
    for i in range(count):
        x, y = r.integers(0, n, 2); L = size*r.uniform(.5, 1.6); w = max(1, int(L*r.uniform(.16, .34))); th = ang(r); dx, dy = np.cos(th)*L, np.sin(th)*L; v = float(np.clip(.5+r.normal(0, vary), 0, 1)); al = r.uniform(.25, .6)
        for ox in (0, n, 2*n):
            for oy in (0, n, 2*n):
                if not (n-60 < x+ox < 2*n+60 and n-60 < y+oy < 2*n+60): continue
                p0 = (int(x+ox-dx), int(y+oy-dy)); p1 = (int(x+ox+dx), int(y+oy+dy)); x0, x1 = min(p0[0], p1[0])-w-2, max(p0[0], p1[0])+w+3; y0, y1 = min(p0[1], p1[1])-w-2, max(p0[1], p1[1])+w+3; sub = a[y0:y1, x0:x1]; m = np.zeros(sub.shape, np.uint8); cv2.line(m, (p0[0]-x0, p0[1]-y0), (p1[0]-x0, p1[1]-y0), 255, w, cv2.LINE_AA); q = m.astype(np.float32)/255*al; sub += (v-sub)*q
    return a[n:2*n, n:2*n]
def mixc(v, *st):
    c = np.zeros(v.shape+(3,), np.float32); st = [(k, np.array([int(h[i:i+2], 16)/255 for i in (0, 2, 4)], np.float32)) for k, h in st]; c[:] = st[0][1]
    for (a, ca), (b, cb) in zip(st, st[1:]): t = np.clip((v-a)/(b-a), 0, 1)[..., None]; c = c+(cb-c)*t*(v >= a)[..., None]
    return c
def grass():
    v = strokes(1024, 1, 9000, 13, lambda r: r.normal(1.2, .8), .34); v = blur(v, 1.1); u = blur(strokes(1024, 2, 700, 70, lambda r: r.uniform(0, 3.2), .30), 14); return mixc(np.clip(v*.62+u*.45-.03, 0, 1), (.15, '4f7a3a'), (.42, '6a9a44'), (.62, '83b04e'), (.9, 'a9cc64'))
def dirt(seed=5, st=((.1, '8a6c4c'), (.45, 'b08e64'), (.65, 'c8a878'), (.95, 'e0c698')), peb=420):
    v = blur(strokes(512, seed, 3000, 12, lambda r: r.normal(.2, .7), .30), 1.0); u = blur(strokes(512, seed+1, 240, 44, lambda r: r.uniform(0, 3.2), .3), 9); a = mixc(np.clip(v*.6+u*.45-.02, 0, 1), *st); r = np.random.default_rng(seed); T = np.tile(a, (3, 3, 1)).copy()
    for _ in range(peb):
        x, y = r.integers(0, 512, 2); q = r.uniform(1.6, 5.2)*(1 if r.random() < .9 else 1.7); an = r.uniform(0, 180); c = np.array([.74, .69, .60])*r.uniform(.78, 1.12)
        for ox in (0, 512, 1024):
            for oy in (0, 512, 1024): p = (int(x+ox), int(y+oy)); cv2.ellipse(T, (p[0]+1, p[1]+2), (int(q+1), int(q*.75+1)), an, 0, 360, (a[y, x]*.70).tolist(), -1, cv2.LINE_AA); cv2.ellipse(T, p, (int(q), int(q*.72)), an, 0, 360, c.tolist(), -1, cv2.LINE_AA); cv2.ellipse(T, (p[0]-1, p[1]-1), (int(q*.55), int(q*.36)), an, 0, 360, np.minimum(1, c*1.16).tolist(), -1, cv2.LINE_AA)
    return T[512:1024, 512:1024]
P = dict(rock=('rock_face_03', 1024, 5, .55, 1.6, .95, 1.9), mossrock=('aerial_rocks_02', 1024, 6, .4, 1.1, .85), stone=('medieval_blocks_02', 1024, 5, .45, 1.2, .85), slate=('castle_wall_slates', 1024, 5, .5, 1.2, .85), brick=('castle_brick_07', 512, 3, .5, 1.2, .85), cobble=('cobblestone_floor_08', 1024, 5, .5, 1.2, .85), plaster=('plastered_wall', 512, 6, .7, .8, .7), timber=('medieval_wood', 512, 3, .4, 1.2, .9), plank=('weathered_brown_planks', 512, 3, .45, 1.2, .9), floor=('wood_floor_worn', 512, 3, .4, 1.1, .85), tile=('clay_roof_tiles_02', 1024, 4, .45, 1.3, .9), shingle=('roof_slates_02', 1024, 4, .5, 1.3, .9), thatch=('thatch_roof_angled', 512, 3, .5, 1.3, .9), marble=('marble_01', 1024, 6, .5, .8, .7), bark=('bark_brown_02', 512, 3, .5, 1.4, .95), ash=('burned_ground_01', 512, 4, .4, 1, .85), leaf=('forest_leaves_03', 512, 4, .3, 1.1, .9))
D = dict(grass=grass, path=dirt, sand=lambda: dirt(9, ((.1, 'cdb68a'), (.45, 'e3d0a2'), (.7, 'efe0b8'), (.95, 'f8eecd')), 60), snow=lambda: mixc(blur(strokes(512, 12, 500, 40, lambda r: r.normal(.3, .5), .3), 6), (.1, 'bccfe8'), (.45, 'dfe9f6'), (.8, 'fbfdff')), dry=lambda: mixc(blur(strokes(512, 14, 3600, 12, lambda r: r.normal(1.2, .8), .34), .9), (.1, '8a6a38'), (.45, 'b8924c'), (.7, 'd2ae62'), (.95, 'e8cc84')))
for k in only or [*P, *D]: save(k, D[k]() if k in D else paint(P[k][0], P[k][1], *P[k][2:]), P[k][0] if k in P else 'paint/tex.py')
json.dump(J, open(f'{OUT}/tex/tex.json', 'w'))
