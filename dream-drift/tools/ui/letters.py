# tools/ui/letters.py — draws the sculpted lettering of DREAM DRIFT: the place numerals (1位 … 8位), the start
# countdown (3 2 1 GO!), GOAL!, the big race banners and the logo. Glyph outlines come from Dela Gothic One
# (SIL OFL); everything else is ours: letters are inflated like enamel, cut by "drift streaks", rimmed in cream
# and extruded into a deep night-coloured side, so they read on every course.
#   python tools/ui/letters.py <fonts dir> <out dir> [name …]
# <fonts dir> holds DelaGothicOne-Regular.ttf (see js/vendor/README.md for where it comes from).
import sys, os, math
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from scipy import ndimage as nd

FONTS, OUT = sys.argv[1], sys.argv[2]
ONLY = set(sys.argv[3:])
DELA = os.path.join(FONTS, 'DelaGothicOne-Regular.ttf')
SS = 3  # everything is drawn three times too big and scaled down

hexc = lambda h: np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], np.float32) / 255
INK, CREAM = hexc('#160c38'), hexc('#fff6e2')

def ramp(stops, t):
    """colour ramp: stops [(pos, '#rrggbb')], t array → rgb array"""
    ps = [p for p, _ in stops]; cs = np.array([hexc(c) for _, c in stops])
    return np.stack([np.interp(t, ps, cs[:, i]) for i in range(3)], -1)

def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)

def glyph(ch, size, sx=1.0, sy=1.0, rot=0.0, skew=0.0, font=DELA):
    """one letter as a mask, cropped, with skew (dx per dy) and rotation in degrees"""
    f = ImageFont.truetype(font, int(size)); p = int(size * 0.7)
    x0, y0, x1, y1 = f.getbbox(ch, anchor='ls')
    im = Image.new('L', (x1 - x0 + 2 * p, y1 - y0 + 2 * p)); ImageDraw.Draw(im).text((p - x0, p - y0), ch, 255, f, anchor='ls')
    w, h = im.size; base = p - y0  # the baseline
    c, s = math.cos(math.radians(rot)), math.sin(math.radians(rot))
    # output → input: undo rotation, skew, scale around (w/2, baseline)
    M = np.array([[c, -s], [s, c]]) @ np.array([[1, -skew], [0, 1]]) @ np.diag([sx, sy])
    I = np.linalg.inv(M); W, H = int(w * max(1, sx) * 1.3), int(h * max(1, sy) * 1.3)
    cx, cy, ox, oy = w / 2, base, W / 2, base * H / h
    a, b, d, e = I[0, 0], I[0, 1], I[1, 0], I[1, 1]
    im = im.transform((W, H), Image.AFFINE, (a, b, cx - a * ox - b * oy, d, e, cy - d * ox - e * oy), Image.BICUBIC)
    return np.asarray(im, np.float32) / 255, ox, oy, (x1 - x0) * sx

class Canvas:
    def __init__(self, w, h): self.w, self.h = w * SS, h * SS; self.img = np.zeros((self.h, self.w, 4), np.float32)
    def mask(self): return np.zeros((self.h, self.w), np.float32)
    def put(self, m, g, x, y):
        a, ox, oy, _ = g; x, y = int(x - ox), int(y - oy); H, W = a.shape
        x0, y0, x1, y1 = max(0, x), max(0, y), min(self.w, x + W), min(self.h, y + H)
        m[y0:y1, x0:x1] = np.maximum(m[y0:y1, x0:x1], a[y0 - y:y1 - y, x0 - x:x1 - x])
    def over(self, rgb, a, win=None):
        """composite a layer (colour, coverage) over the picture; win = (y0, y1, x0, x1) when it covers only a part"""
        im = self.img if win is None else self.img[win[0]:win[1], win[2]:win[3]]
        a = np.clip(a, 0, 1)[..., None]; A = im[..., 3:]; o = a + A * (1 - a)
        im[..., :3] = np.where(o > 1e-5, (rgb * a + im[..., :3] * A * (1 - a)) / np.maximum(o, 1e-5), 0)
        im[..., 3:] = o
    def save(self, name, crop=True, q=90, lossless=False, box=None):
        im = np.clip(self.img, 0, 1); im[..., :3] *= im[..., 3:]  # premultiplied while scaling, so edges stay clean
        # box-filter down
        h, w = self.h // SS, self.w // SS
        im = im[:h * SS, :w * SS].reshape(h, SS, w, SS, 4).mean((1, 3))
        im[..., :3] = np.where(im[..., 3:] > 1e-4, im[..., :3] / np.maximum(im[..., 3:], 1e-4), 0)
        pil = Image.fromarray((np.clip(im, 0, 1) * 255 + 0.5).astype(np.uint8), 'RGBA')
        if box: pil = pil.crop(box)
        elif crop: pil = pil.crop(pil.getbbox())
        p = os.path.join(OUT, name + '.webp'); pil.save(p, 'WEBP', quality=q, method=6, lossless=lossless, alpha_quality=95)
        print(f'{name}.webp {pil.size} {os.path.getsize(p) // 1024} KB'); return pil

def streaks(cv, m, items):
    """cut tapered streaks out of a mask: items = (x, y, length, thickness), a point at the right end"""
    im = Image.new('L', (cv.w, cv.h)); d = ImageDraw.Draw(im)
    for x, y, L, t in items:
        pts = []
        for i in range(25):
            u = i / 24; pts.append((x + L * u, y - L * u * 0.13 - t / 2 * (1 - u) ** 0.7))
        for i in range(25):
            u = 1 - i / 24; pts.append((x + L * u, y - L * u * 0.13 + t / 2 * (1 - u) ** 0.7))
        d.polygon(pts, 255)
    return np.clip(m - np.asarray(im, np.float32) / 255, 0, 1)

def sculpt(cv, m, face, side, rim=7, ink=5, depth=(10, 16), puff=20, gloss=1.0, glow=None, shadow=0.45, rimc=CREAM, light=(-0.45, -0.8), clouds=None, deep=(0.86, 0.80, 0.90)):
    """turn a mask into enamel: face = ramp stops top→bottom, side = ramp stops front→back of the extrusion.
    sizes are in output pixels"""
    s = SS; ys, xs = np.where(m > 0.5); pad = int((rim + ink + max(map(abs, depth)) + 32) * s)
    win = (max(0, ys.min() - pad), min(m.shape[0], ys.max() + pad), max(0, xs.min() - pad), min(m.shape[1], xs.max() + pad))
    m = m[win[0]:win[1], win[2]:win[3]]; H, W = m.shape; over = lambda rgb, a: cv.over(rgb, a, win)
    ys, xs = np.where(m > 0.5); top, bot = ys.min(), ys.max()
    out = nd.distance_transform_edt(m < 0.5)
    rimM = np.clip(rim * s + 0.5 - out, 0, 1)
    # extrusion: the rim shape swept along (dx, dy); tmap = how deep the first cover lies
    n = int(max(abs(depth[0]), abs(depth[1])) * s); tmap = np.full((H, W), 9.0, np.float32); sweep = rimM.copy()
    for i in range(1, n + 1, 1):
        dx, dy = round(depth[0] * s * i / n), round(depth[1] * s * i / n)
        sh = np.zeros_like(rimM); sh[max(0, dy):H + min(0, dy), max(0, dx):W + min(0, dx)] = rimM[max(0, -dy):H - max(0, dy), max(0, -dx):W - max(0, dx)]
        new = (sh > 0.5) & (sweep <= 0.5); tmap[new] = i / n; sweep = np.maximum(sweep, sh)
    bodyd = nd.distance_transform_edt(sweep < 0.5)
    inkM = np.clip(ink * s + 0.5 - bodyd, 0, 1)
    if glow is not None:
        g = np.clip(1 - bodyd / (glow[1] * s), 0, 1) ** 2; over(np.broadcast_to(hexc(glow[0]), (H, W, 3)), g * glow[2])
    if shadow:
        sh = nd.shift(inkM, (9 * s, 3 * s), order=0); sh = nd.gaussian_filter(sh, 7 * s); over(np.zeros((H, W, 3)) + INK * 0.4, sh * shadow)
    over(np.zeros((H, W, 3)) + INK, inkM)
    # the side: graded front to back, lit a little from below where it faces down
    t = np.clip(tmap, 0, 1); sc = ramp(side, t)
    over(sc, sweep)
    # cream rim with a soft shade at its lower right
    rn = nd.gaussian_filter(rimM, 2.2 * s); gy, gx = np.gradient(rn); lit = np.clip((gx * light[0] + gy * light[1]) * -9 * s, -1, 1)
    over(np.clip(rimc * (0.93 + 0.07 * lit[..., None]) * np.where(lit[..., None] < 0, 1 + lit[..., None] * np.array([0.10, 0.17, 0.12]), 1), 0, 1), rimM)
    # the face: an inflated surface, height from the distance to the edge
    ins = nd.distance_transform_edt(m > 0.5); u = np.clip(ins / (puff * s), 0, 1); h = np.sqrt(1 - (1 - u) ** 2)
    h = nd.gaussian_filter(h * (m > 0.5), 1.6 * s); gy, gx = np.gradient(h); k = puff * s * 0.9
    nx, ny = -gx * k, -gy * k; nz = np.ones_like(nx); L = np.sqrt(nx * nx + ny * ny + 1); nx, ny, nz = nx / L, ny / L, nz / L
    v = (np.arange(H)[:, None] - top) / max(1, bot - top) * np.ones((1, W))
    base = ramp(face, np.clip(v - ny * 0.10, 0, 1))
    if clouds:  # a bank of clouds inside the enamel: a scalloped horizon, darker below (level 0…1, puff width, seed)
        lv, cw, seed = clouds; rng = np.random.default_rng(seed); x = np.arange(W) / s; edge = np.full(W, 9.0)
        cx = xs.min() / s - cw
        while cx < xs.max() / s + cw:
            r = cw * rng.uniform(0.55, 1.0); q = 1 - ((x - cx) / r) ** 2; y0 = lv * (bot - top) / s + rng.uniform(-3, 5)
            edge = np.where(q > 0, np.minimum(edge, (y0 - r * 0.62 * np.sqrt(np.maximum(q, 0))) * s / (bot - top)), edge); cx += r * rng.uniform(0.9, 1.25)
        edge = np.minimum(edge, lv + 0.06)
        dd = (v - edge[None, :]) * (bot - top) / s; inC = np.clip(dd + 0.5, 0, 1)
        lift = np.exp(-np.maximum(dd, 0) / 9) * inC  # lighter along the crest
        base = base * (1 - inC[..., None]) + base * np.array(deep) * inC[..., None]; base = base + (1 - base) * (lift * 0.5)[..., None]
    diff = nx * light[0] + ny * light[1]
    col = base * (1 + 0.16 * diff[..., None])
    col = col * (1 - 0.34 * smooth(0.15, 0.95, -diff)[..., None] * np.array([0.55, 1.0, 0.8]))
    # sky reflection: a crisp glossy band on the upper flank, a softer bounce on the lower one
    band = smooth(0.34, 0.50, diff) * (1 - smooth(0.86, 0.99, diff)) * gloss * (1 - 0.8 * smooth(0.35, 0.75, v))
    col = col + (1 - col) * (band * 0.72)[..., None]
    bounce = smooth(0.35, 0.8, -diff) * (1 - smooth(0.88, 1.0, -diff)); col = col + (hexc('#ffb0d8') - col) * (bounce * 0.22)[..., None]
    # a thin dark line where enamel meets rim
    col = col * (1 - 0.35 * (1 - smooth(0, 2.2 * s, ins)))[..., None]
    over(np.clip(col, 0, 1), m)

def star4(cv, x, y, r, a=1.0, col=(1, 1, 1)):
    """a four-pointed glint"""
    y0, y1, x0, x1 = max(0, int((y - r) * SS)), min(cv.h, int((y + r) * SS)), max(0, int((x - r) * SS)), min(cv.w, int((x + r) * SS))
    yy, xx = np.mgrid[y0:y1, x0:x1].astype(np.float32); X, Y = (xx - x * SS) / (r * SS), (yy - y * SS) / (r * SS)
    c, s = math.cos(0.18), math.sin(0.18); X, Y = X * c + Y * s, -X * s + Y * c
    g = np.clip(1 - (np.abs(X) ** 0.52 + np.abs(Y) ** 0.52), 0, 1); core = np.exp(-(X * X + Y * Y) * 14) * 0.6
    cv.over(np.zeros(X.shape + (3,)) + np.array(col), np.clip(g * 2.6 + core, 0, 1) * a, (y0, y1, x0, x1))

DEEP_GOLD = (1.0, 0.80, 0.55)
GOLD = ([(0, '#fff3a0'), (0.42, '#ffcf2e'), (1, '#ff8f0f')], [(0, '#d1482a'), (0.5, '#9a2350'), (1, '#4a1550')])
PEARL = ([(0, '#ffffff'), (0.5, '#dfe7ff'), (1, '#a9b4f2')], [(0, '#5a63c8'), (0.5, '#3f3a98'), (1, '#251a62')])
COPPER = ([(0, '#ffe0b8'), (0.45, '#ff9a5a'), (1, '#e2532f')], [(0, '#a93238'), (0.5, '#7a1e4a'), (1, '#3e1148')])
SKY = ([(0, '#d5fff4'), (0.45, '#4fe0e2'), (1, '#2193f0')], [(0, '#2a5fd0'), (0.5, '#2c3aa0'), (1, '#1d1a62')])
CORAL = ([(0, '#ffd0c4'), (0.45, '#ff6a78'), (1, '#f0246c')], [(0, '#b01a6a'), (0.5, '#7a1668'), (1, '#36104e')])

def line(cv, m, text, x, y, size, skew=0.16, track=0.0, rots=None, scales=None, dy=None, sx=1.0):
    """letters along a baseline (output pixels); returns the end x"""
    f = ImageFont.truetype(DELA, int(size * SS)); X = x * SS
    for i, ch in enumerate(text):
        sc = (scales or {}).get(i, 1.0); adv = f.getlength(ch) * sc * sx
        if ch != ' ':
            g = glyph(ch, size * SS * sc, sx=sx, rot=(rots or {}).get(i, 0), skew=skew)
            cv.put(m, g, X + adv / 2, (y + (dy or {}).get(i, 0)) * SS)
        X += adv + track * size * SS
    return X / SS

def want(n): return not ONLY or any(n.startswith(o) for o in ONLY)

def places():
    for n in range(1, 9):
        if not want(f'place-{n}'): continue
        st = {1: GOLD, 2: PEARL, 3: COPPER}.get(n, SKY); cv = Canvas(520, 400); m = cv.mask()
        cv.put(m, glyph(str(n), 268 * SS, sx=0.86, sy=1.08, skew=0.17), 190 * SS, 300 * SS)
        ys, xs = np.where(m > 0.5); L, R, T, B = xs.min(), xs.max(), ys.min(), ys.max(); w, h = R - L, B - T
        sculpt(cv, m, *st, rim=7, ink=5, depth=(9, 15), puff=26, clouds=(0.60, 30, n), **(dict(deep=DEEP_GOLD) if n == 1 else {}))
        # 位, small, in cream
        k = cv.mask(); g = glyph('位', 92 * SS, skew=0.17); cv.put(k, g, R + 24 * SS + g[3] / 2, 304 * SS)
        sculpt(cv, k, [(0, '#fffdf6'), (1, '#ffeccb')], st[1], rim=0, ink=5, depth=(5, 9), puff=5, gloss=0, shadow=0.3)
        star4(cv, (L + w * .24) / SS, (T + h * .10) / SS, 34, 0.95)
        cv.save(f'place-{n}', q=88)

def words():
    # the countdown: 3, 2, 1 warm up from sky to coral to gold, GO! bursts
    for n, st, d in ((3, SKY, None), (2, CORAL, None), (1, GOLD, DEEP_GOLD)):
        if not want(f'count-{n}'): continue
        cv = Canvas(560, 560); m = cv.mask(); cv.put(m, glyph(str(n), 400 * SS, sx=0.88, sy=1.06, skew=0.10), 260 * SS, 440 * SS)
        sculpt(cv, m, *st, rim=11, ink=7, depth=(11, 22), puff=40, clouds=(0.60, 46, n), **(dict(deep=d) if d else {}))
        star4(cv, 190, 170, 56, 0.95); cv.save(f'count-{n}', q=88)
    # the banners. (name, text, style, size, letter tweaks)
    def banner(name, text, st, size, W, H, x, y, clouds=(0.6, 34, 5), skew=0.16, track=0.0, rot=0, stars=(), **kw):
        if not want(name): return
        cv = Canvas(W, H); m = cv.mask(); n = len(text)
        dy = {i: -rot * (i - (n - 1) / 2) for i in range(n)}
        line(cv, m, text, x, y, size, skew=skew, track=track, dy=dy, rots={i: rot * 0.55 for i in range(n)}, **kw)
        sculpt(cv, m, *st, rim=max(5, size * 0.030), ink=max(4, size * 0.02), depth=(size * 0.034, size * 0.066), puff=size * 0.1, clouds=clouds, deep=DEEP_GOLD if st is GOLD else (0.86, 0.80, 0.90))
        for sx, sy, sr in stars: star4(cv, sx, sy, sr, 0.95)
        cv.save(name, q=86)
    banner('go', 'GO!', GOLD, 330, 1150, 620, 110, 450, rot=9, track=-0.02, stars=((232, 214, 60), (890, 130, 44)))
    banner('goal', 'GOAL!', GOLD, 260, 1300, 560, 70, 400, rot=8, track=-0.02, stars=((170, 226, 50), (1090, 120, 40)))
    banner('final', 'ファイナル ラップ', CORAL, 128, 1300, 340, 50, 230, rot=3, track=-0.03, clouds=(0.62, 22, 4), stars=((100, 140, 34), (1160, 90, 30)))
    banner('rocket', 'ロケット スタート', GOLD, 128, 1300, 340, 50, 230, rot=3, track=-0.03, clouds=(0.62, 22, 8), stars=((100, 140, 34), (1150, 90, 30)))

def crescent(cv, x, y, R, bite=0.80, off=(0.42, -0.16)):
    yy, xx = np.mgrid[0:cv.h, 0:cv.w].astype(np.float32); d1 = np.hypot(xx - x * SS, yy - y * SS) - R * SS
    d2 = np.hypot(xx - (x + off[0] * R) * SS, yy - (y + off[1] * R) * SS) - R * bite * SS
    return np.clip(0.5 - np.maximum(d1, -d2), 0, 1)

def star5(cv, x, y, R, r=0.52, rot=0.0):
    im = Image.new('L', (cv.w, cv.h)); pts = []
    for i in range(10):
        a = math.pi * i / 5 - math.pi / 2 + rot; q = R * (1 if i % 2 == 0 else r); pts.append(((x + math.cos(a) * q) * SS, (y + math.sin(a) * q) * SS))
    ImageDraw.Draw(im).polygon(pts, 255)
    m = np.asarray(im, np.float32) / 255  # rounded points: close, blur and threshold
    return smooth(0.35, 0.65, nd.gaussian_filter(m, R * 0.085 * SS))

def swoosh(cv, p0, p1, p2, t0, t1):
    """a tapered ribbon along a quadratic curve; t0 / t1 = thickness at both ends"""
    im = Image.new('L', (cv.w, cv.h)); d = ImageDraw.Draw(im); up, lo = [], []
    for i in range(81):
        u = i / 80; x = (1 - u) ** 2 * p0[0] + 2 * u * (1 - u) * p1[0] + u * u * p2[0]; y = (1 - u) ** 2 * p0[1] + 2 * u * (1 - u) * p1[1] + u * u * p2[1]
        dx = 2 * (1 - u) * (p1[0] - p0[0]) + 2 * u * (p2[0] - p1[0]); dy = 2 * (1 - u) * (p1[1] - p0[1]) + 2 * u * (p2[1] - p1[1]); l = math.hypot(dx, dy)
        t = (t0 + (t1 - t0) * u ** 1.3) / 2; up.append(((x - dy / l * t) * SS, (y + dx / l * t) * SS)); lo.append(((x + dy / l * t) * SS, (y - dx / l * t) * SS))
    d.polygon(up + lo[::-1], 255); return np.asarray(im, np.float32) / 255

def logo():
    if not want('logo'): return
    W, H = 1560, 860; cv = Canvas(W, H)
    # the moon the letters race past
    m = crescent(cv, 292, 330, 262, bite=0.80, off=(0.40, -0.14))
    sculpt(cv, m, [(0, '#fffbe0'), (0.5, '#ffe58a'), (1, '#ffb64a')], [(0, '#d9753a'), (0.5, '#8e2c62'), (1, '#3c1552')], rim=7, ink=7, depth=(8, 16), puff=60, gloss=0.5)
    faces = cv.mask()
    # the comet's trail under the words: two ribbons and a star
    for (a, b, c, t0, t1), st in ((((250, 735), (760, 800), (1330, 640), 3, 40), CORAL), (((420, 782), (850, 812), (1290, 700), 2, 22), SKY)):
        s1 = swoosh(cv, a, b, c, t0, t1); sculpt(cv, s1, *st, rim=5, ink=6, depth=(5, 11), puff=12, gloss=0.7, shadow=0.3); faces = np.maximum(faces, s1)
    m = cv.mask(); n = 5
    line(cv, m, 'DREAM', 332, 342, 224, skew=0.15, track=-0.035, dy={i: -13 * i for i in range(n)}, rots={i: -4.2 for i in range(n)}, sx=0.92)
    sculpt(cv, m, *SKY, rim=9, ink=8, depth=(9, 19), puff=22, clouds=(0.58, 34, 12)); faces = np.maximum(faces, m)
    m = cv.mask()
    line(cv, m, 'DRIFT', 262, 668, 300, skew=0.17, track=-0.035, dy={i: -17 * i for i in range(n)}, rots={i: -4.2 for i in range(n)}, sx=0.92)
    sculpt(cv, m, *GOLD, rim=11, ink=9, depth=(11, 24), puff=28, clouds=(0.58, 42, 3), deep=DEEP_GOLD); faces = np.maximum(faces, m)
    m = star5(cv, 1392, 612, 86, rot=0.25)
    sculpt(cv, m, [(0, '#fffbd6'), (0.5, '#ffe05a'), (1, '#ffab1f')], GOLD[1], rim=7, ink=7, depth=(6, 13), puff=34, gloss=0.8); faces = np.maximum(faces, m)
    for x, y, r in ((420, 176, 58), (330, 476, 66), (1310, 104, 44), (1378, 570, 34)): star4(cv, x, y, r, 0.95)
    a = np.clip(cv.img[..., 3], 0, 1); yy, xx = np.where(a > 0.02); box = (xx.min() // SS, yy.min() // SS, xx.max() // SS + 1, yy.max() // SS + 1)
    cv.save('logo', q=90, box=box)
    # where the shine may run: the enamel only
    f = Canvas(W, H); f.img[..., 3] = faces; f.img[..., :3] = 1; pil = f.save('logo-face', q=60, box=box)
    pil = pil.resize((pil.width // 2, pil.height // 2), Image.LANCZOS); pil.save(os.path.join(OUT, 'logo-face.webp'), 'WEBP', quality=50, alpha_quality=80, method=6)

if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    places(); words(); logo()
