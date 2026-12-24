"""tools/road/textures.py — bakes the road surfaces in assets/tex/road/.

    python tools/road/textures.py [--src=folder for the downloaded scans] [--out=assets/tex/road] [name …]

Every surface is two 1024 px webp files that tile in both directions (u = across the road, v = along it):
  <name>_c.webp  colour relative to its own average: 0.35 linear = the tint the game multiplies in (looks.js), cavities darkened
  <name>_n.webp  R, G = tangent-space normal (OpenGL, x = +u, y = +v), B = roughness
and the masks shared by all of them:
  wear.webp      R = cracks, G = repair patches, B = soft blotches (macro tone, chipped paint)
  marks.webp     R = tyre marks running along v, G = oil and dirt stains, B = where puddles collect
  kit.webp       fine structure of kerbs, rails and posts: R = stone / concrete grain, G = wood grain along u, B = scuffs
Most are computed here (numpy); cobbles, laterite and planks start from CC0 scans of polyhaven.com (assets/CREDITS.md).
"""
import os, sys, urllib.request
import numpy as np
from scipy import ndimage as ndi
from scipy.spatial import cKDTree
from PIL import Image, ImageDraw

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
opts = dict(a[2:].split('=', 1) for a in sys.argv[1:] if a.startswith('--'))
SRC = opts.get('src', os.path.join(ROOT, '.cache', 'road'))
OUT = opts.get('out', os.path.join(ROOT, 'assets', 'tex', 'road'))
WANT = [a for a in sys.argv[1:] if not a.startswith('--')]
S = 1024
MEAN = 0.35  # average linear value of every colour map

lin = lambda c: np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
srgb = lambda c: np.where(c <= 0.0031308, c * 12.92, 1.055 * np.power(np.maximum(c, 1e-9), 1 / 2.4) - 0.055)
hexl = lambda h: lin(np.array([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]))
sstep = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
mix = lambda a, b, t: a + (b - a) * t
blur = lambda x, s: ndi.gaussian_filter(x, s if np.ndim(s) else (s, s), mode='wrap')


def rng(seed): return np.random.default_rng(seed)


def noise(seed, lo, hi, beta=1.0, size=S, stretch=(1, 1)):
    """tiling noise with energy between lo and hi cycles per tile (stretch: (u, v) > 1 = streaks along that axis); 0..1"""
    r = rng(seed)
    fy = np.fft.fftfreq(size, 1 / size)[:, None] * stretch[1]; fx = np.fft.fftfreq(size, 1 / size)[None, :] * stretch[0]
    f = np.hypot(fx, fy)
    amp = np.where((f >= lo) & (f <= hi), 1 / np.maximum(f, 1e-6) ** beta, 0)
    x = np.fft.ifft2(np.fft.fft2(r.standard_normal((size, size))) * amp).real
    x = (x - x.mean()) / (x.std() + 1e-9)
    return np.clip(0.5 + x * 0.2, 0, 1)


def cells(seed, n, jitter=1.0, size=S, aspect=1.0):
    """tiling Voronoi: (id, distance to the centre, distance to the nearest edge) in tile units"""
    r = rng(seed)
    pts = r.random((n, 2))
    if jitter < 1:
        k = int(round(np.sqrt(n))); g = np.stack(np.meshgrid(np.arange(k), np.arange(k)), -1).reshape(-1, 2)
        pts = ((g + 0.5 + (r.random((k * k, 2)) - 0.5) * jitter) / k) % 1
    t = cKDTree(pts, boxsize=1.0)
    y, x = np.mgrid[0:size, 0:size]; q = np.stack([(x + 0.5) / size, (y + 0.5) / size], -1).reshape(-1, 2)
    d, i = t.query(q, k=2)
    return i[:, 0].reshape(size, size), d[:, 0].reshape(size, size), ((d[:, 1] - d[:, 0]) / 2).reshape(size, size), len(pts)


def normal(h, metres, k=1.0):
    """height in metres over a tile of `metres` → tangent-space normal (image row 0 is the top: v = 1)"""
    px = metres / h.shape[0]
    gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) / (2 * px) * k
    gy = -(np.roll(h, -1, 0) - np.roll(h, 1, 0)) / (2 * px) * k
    n = np.stack([-gx, -gy, np.ones_like(h)], -1)
    return n / np.linalg.norm(n, axis=-1, keepdims=True)


def cavity(h, metres, sizes=(0.02, 0.07, 0.25), k=14):
    """cheap ambient occlusion: how far a point lies below its surroundings"""
    o = np.ones_like(h)
    for s in sizes:
        d = blur(h, s / metres * h.shape[0]) - h
        o *= 1 / (1 + np.maximum(d, 0) * k / s * 0.12)
    return o


def save(name, col, nrm, rough, q=(82, 84)):
    """col: linear RGB; normalised so that its average is MEAN in every channel"""
    m = col.reshape(-1, 3).mean(0)
    c = np.clip(srgb(col / m * MEAN), 0, 1)
    os.makedirs(OUT, exist_ok=True)
    Image.fromarray((c * 255 + 0.5).astype(np.uint8)).save(f'{OUT}/{name}_c.webp', quality=q[0], method=6)
    n = np.stack([nrm[..., 0] * 0.5 + 0.5, nrm[..., 1] * 0.5 + 0.5, np.clip(rough, 0, 1)], -1)
    Image.fromarray((n * 255 + 0.5).astype(np.uint8)).save(f'{OUT}/{name}_n.webp', quality=q[1], method=6, use_sharp_yuv=True)
    print(name, [os.path.getsize(f'{OUT}/{name}_{x}.webp') // 1024 for x in 'cn'], 'KB, average', '#' + ''.join('%02x' % int(round(float(v) * 255)) for v in srgb(m)))


def save_mask(name, r, g, b, q=80, size=S):
    im = Image.fromarray((np.clip(np.stack([r, g, b], -1), 0, 1) * 255 + 0.5).astype(np.uint8))
    if size != S: im = im.resize((size, size), Image.LANCZOS)
    im.save(f'{OUT}/{name}.webp', quality=q, method=6, use_sharp_yuv=True)
    print(name, os.path.getsize(f'{OUT}/{name}.webp') // 1024, 'KB')


def scan(asset, m, size=S):
    f = f'{SRC}/{asset}_{m}.jpg'
    if not os.path.exists(f):
        os.makedirs(SRC, exist_ok=True)
        q = urllib.request.Request(f'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/{asset}/{asset}_{m}_1k.jpg', headers={'User-Agent': 'Mozilla/5.0'})
        with urllib.request.urlopen(q) as r, open(f, 'wb') as o: o.write(r.read())
    im = Image.open(f); im = im.convert('RGB' if m != 'disp' else 'L')
    if im.size[0] != size: im = im.resize((size, size), Image.LANCZOS)
    a = np.asarray(im, np.float32) / 255
    return a


def scan_normal(asset, k=1.0):
    n = scan(asset, 'nor_gl') * 2 - 1
    n[..., 2] = np.maximum(n[..., 2], 0.05) / k
    return n / np.linalg.norm(n, axis=-1, keepdims=True)


# ---------------------------------------------------------------------------------------------------------------
def asphalt():
    """5 m tile. Aggregate you can just see from the driver's seat: stones of 2–4 cm, most drowned in tar, a few pale ones proud"""
    M = 5.0
    i, d, e, n = cells(3, 27000)
    r = rng(5)
    up = r.random(n) ** 1.7                                    # how far each stone stands out of the tar
    e_m = e * M
    dome = np.sqrt(np.clip(e_m / 0.017, 0, 1))
    stone = up[i] * dome
    i2, d2, e2, n2 = cells(9, 52000); fine = np.clip(e2 * M / 0.008, 0, 1) * rng(6).random(n2)[i2]
    h = stone * 0.0085 + fine * 0.0022 + (noise(7, 3, 40) - 0.5) * 0.006
    tone = r.random(n); warm = r.random(n)
    base = np.array([1.0, 1.0, 1.03])[None, None]
    c = np.ones((S, S, 3)) * base * 0.66
    st = 0.74 + tone[i] * 0.34 + 0.42 * sstep(0.9, 1.0, tone[i])
    tint = np.stack([1 + (warm[i] - 0.45) * 0.2, np.ones((S, S)), 1 - (warm[i] - 0.45) * 0.2], -1)
    show = sstep(0.12, 0.5, stone)[..., None]
    c = mix(c, st[..., None] * tint, show)
    c *= (0.9 + 0.2 * fine)[..., None] * (0.88 + 0.24 * noise(8, 1, 9))[..., None]
    c *= cavity(h, M, (0.012, 0.04), 30)[..., None]
    rough = 0.9 - 0.24 * show[..., 0] * dome - 0.05 * tone[i]
    save('asphalt', c, normal(h, M, 1.0), rough, (80, 82))


def concrete():
    """6 m tile with one expansion joint across and one along the middle; pores, form marks, faint stains"""
    M = 6.0
    y, x = np.mgrid[0:S, 0:S] / S * M
    fine = noise(21, 60, 420, 0.4); med = noise(22, 6, 60, 0.9); big = noise(23, 1, 7, 1.2)
    i, d, e, n = cells(24, 9000); pr = rng(25).random(n)
    pore = np.where(pr[i] > 0.86, 1 - sstep(0.004, 0.011, d * M), 0)
    broom = noise(26, 30, 400, 0.3, stretch=(0.06, 1))
    jd = np.minimum(np.abs(y - M / 2 + (med - 0.5) * 0.02), np.abs(x - M / 2 + (med - 0.5) * 0.02))
    joint = 1 - sstep(0.012, 0.03, jd)
    h = (fine - 0.5) * 0.0018 + (broom - 0.5) * 0.0026 + (med - 0.5) * 0.004 - pore * 0.006 - joint * 0.02
    t = 0.8 + 0.28 * big + 0.16 * (med - 0.5) + 0.12 * (fine - 0.5) + 0.1 * (broom - 0.5)
    c = np.stack([t * 1.01, t, t * 0.97], -1)
    c *= (1 - 0.55 * joint - 0.45 * pore)[..., None] * cavity(h, M, (0.02, 0.06), 16)[..., None]
    halo = np.exp(-jd / 0.12) * 0.14; c *= (1 - halo * (0.5 + big))[..., None]
    save('concrete', c, normal(h, M, 1.1), 0.82 - 0.1 * big + 0.1 * pore, (80, 82))


def bricks(M, rows, len_lo, len_hi, seed, gap, bevel, wobble=0.0, warp=None):
    """rows of blocks of uneven length, laid across the road. → (block id, distance to the edge of the block in m, count)"""
    r = rng(seed)
    y, x = np.mgrid[0:S, 0:S] / S * M
    if warp is not None: x = (x + warp[0]) % M; y = (y + warp[1]) % M
    hs = 1 + (r.random(rows) - 0.5) * wobble; hs = hs / hs.sum() * M; ys = np.concatenate([[0], np.cumsum(hs)])
    row = np.clip(np.searchsorted(ys, y, 'right') - 1, 0, rows - 1)
    ids = np.zeros((S, S), int); ed = np.zeros((S, S)); cnt = 0
    for k in range(rows):
        w = []
        while sum(w) < M: w.append(r.uniform(len_lo, len_hi))
        w = np.array(w[:max(2, len(w))]); w = w / w.sum() * M
        off = r.uniform(0, M); xs = np.concatenate([[0], np.cumsum(w)])
        m = row == k; xx = (x[m] + off) % M
        c = np.clip(np.searchsorted(xs, xx, 'right') - 1, 0, len(w) - 1)
        ids[m] = cnt + c
        ed[m] = np.minimum(np.minimum(xx - xs[c], xs[c + 1] - xx), np.minimum(y[m] - ys[k], ys[k + 1] - y[m]))
        cnt += len(w)
    return ids, ed, cnt


def slabs():
    """6 m tile of big worn sandstone paving blocks: rounded edges, chips, bedding, sand in the joints"""
    M = 6.0
    wx, wy = (noise(31, 2, 24, 1.1) - 0.5) * 0.09, (noise(32, 2, 24, 1.1) - 0.5) * 0.09
    ids, ed, n = bricks(M, 6, 1.1, 2.1, 33, 0, 0, 0.35, (wx, wy))
    r = rng(34)
    fine = noise(35, 60, 420, 0.5); med = noise(36, 8, 70, 0.9); big = noise(37, 2, 8, 1.2)
    ed = ed + (med - 0.5) * 0.03
    top = sstep(0.01, 0.075, ed)
    chip = sstep(0.62, 0.72, noise(38, 4, 30, 0.8)) * (1 - sstep(0.04, 0.22, ed))
    lay = noise(39, 6, 90, 0.8, stretch=(0.12, 1)); pits = sstep(0.7, 0.85, noise(40, 30, 160, 0.4))
    lift = (r.random(n) - 0.5) * 0.02; tx = (r.random(n) - 0.5) * 0.014
    h = top * (0.035 + lift[ids]) + (big - 0.5) * 0.02 * top + tx[ids] * (np.mgrid[0:S, 0:S][1] / S * M % 1.5 - 0.75) * top \
        + (lay - 0.5) * 0.006 + (fine - 0.5) * 0.0022 + (med - 0.5) * 0.006 - chip * 0.018 - pits * 0.004
    val = 0.86 + r.random(n) * 0.3; hue = r.random(n)
    a = np.stack([val * (1 + (hue - 0.5) * 0.12), val, val * (1 - (hue - 0.5) * 0.16)], -1)
    c = a[ids] * (0.84 + 0.2 * big + 0.16 * (lay - 0.5) + 0.2 * (med - 0.5) + 0.16 * (fine - 0.5))[..., None]
    joint = (1 - sstep(0.0, 0.035, ed))[..., None]
    c = mix(c, np.array([0.62, 0.53, 0.42]) * (0.7 + 0.6 * fine)[..., None], joint * 0.85)
    c *= cavity(h, M, (0.03, 0.09, 0.2), 14)[..., None]
    c *= (1 + 0.14 * sstep(0.02, 0.06, ed) * (1 - sstep(0.06, 0.14, ed)))[..., None]   # worn, lighter rims
    save('slabs', c, normal(h, M, 1.0), 0.8 - 0.12 * top * big + 0.1 * joint[..., 0], (82, 84))


def pavement():
    """2.4 m tile: 40 cm pressed-concrete pavers with a chamfer and a stud pattern, two tones"""
    M = 2.4; k = 6
    y, x = np.mgrid[0:S, 0:S] / S * M; t = M / k
    ix, iy = (x / t).astype(int) % k, (y / t).astype(int) % k
    fx, fy = x % t, y % t
    ed = np.minimum(np.minimum(fx, t - fx), np.minimum(fy, t - fy))
    r = rng(41); idt = iy * k + ix
    fine = noise(42, 40, 420, 0.4); med = noise(43, 5, 50, 0.9); big = noise(44, 1, 5, 1.2)
    top = sstep(0.004, 0.016, ed)
    cross = np.minimum(np.abs(fx - t / 2), np.abs(fy - t / 2)); groove = (1 - sstep(0.004, 0.012, cross)) * top
    lift = (r.random(k * k) - 0.5) * 0.006
    h = top * (0.012 + lift[idt]) - groove * 0.005 + (fine - 0.5) * 0.0014 + (med - 0.5) * 0.002
    val = 0.92 + r.random(k * k) * 0.16; odd = ((ix + iy) % 2)
    base = np.where(odd[..., None] == 1, np.array([1.04, 0.86, 0.78]), np.array([1.08, 1.06, 1.0]))
    c = base * val[idt][..., None] * (0.86 + 0.2 * big + 0.14 * (med - 0.5) + 0.2 * (fine - 0.5))[..., None]
    c *= (1 - 0.5 * (1 - top) - 0.2 * groove)[..., None] * cavity(h, M, (0.01, 0.04), 12)[..., None]
    save('pavement', c, normal(h, M, 0.9), 0.78 - 0.08 * big + 0.1 * (1 - top), (80, 80))


def cobbles():
    """4 m tile from the scan cobblestone_floor_08"""
    c = lin(scan('cobblestone_floor_08', 'diff')); arm = scan('cobblestone_floor_08', 'arm')
    g = c.mean(-1, keepdims=True); c = mix(np.repeat(g, 3, -1), c, 1.25) * mix(0.35, 1, arm[..., :1]) ** 1.3
    save('cobbles', np.maximum(c, 0), scan_normal('cobblestone_floor_08', 1.25), arm[..., 1] * 0.92, (80, 82))


def laterite():
    """4 m tile from the scan red_dirt_mud_01: fine red earth with rusty gravel"""
    c = lin(scan('red_dirt_mud_01', 'diff')); arm = scan('red_dirt_mud_01', 'arm')
    low = np.stack([blur(c[..., k], 90) for k in range(3)], -1); c = c / low * low.mean((0, 1))      # even out big dark blotches (they would show the tiling)
    c = c * mix(0.5, 1, arm[..., :1])
    save('laterite', c, scan_normal('red_dirt_mud_01', 1.3), arm[..., 1], (78, 80))


def planks():
    """3 m tile from the scan weathered_brown_planks: boards across the road"""
    c = lin(scan('weathered_brown_planks', 'diff')); arm = scan('weathered_brown_planks', 'arm')
    g = c.mean(-1, keepdims=True); c = mix(np.repeat(g, 3, -1), c, 0.9) * mix(0.3, 1, arm[..., :1]) ** 1.4
    save('planks', np.maximum(c, 0), scan_normal('weathered_brown_planks', 1.5), arm[..., 1] * 0.95, (80, 82))


def sand():
    """4 m tile: wind ripples across the road, broken up, with grains and a few shells"""
    M = 4.0
    y, x = np.mgrid[0:S, 0:S] / S
    w1, w2 = noise(51, 1, 7, 1.3) - 0.5, noise(52, 2, 12, 1.1) - 0.5
    ph = (y * 17 + w1 * 5.0 + w2 * 1.2 + 0.25 * np.sin(x * 2 * np.pi * 2)) * 2 * np.pi
    rip = 0.5 + 0.5 * np.sin(ph + 0.5 * np.sin(ph)); amp = sstep(0.25, 0.75, noise(53, 1, 5, 1.2))
    fine = noise(54, 120, 500, 0.1); med = noise(55, 10, 70, 0.8)
    i, d, e, n = cells(56, 2600); pr = rng(57).random(n); sh = np.where(pr[i] > 0.93, 1 - sstep(0.006, 0.014 + 0.012 * pr[i], d * M), 0)
    h = rip * amp * 0.016 + (med - 0.5) * 0.014 + (fine - 0.5) * 0.0022 + sh * 0.008
    c = np.ones((S, S, 3)) * (0.86 + 0.16 * rip * amp + 0.22 * (med - 0.5) + 0.26 * (fine - 0.5))[..., None]
    c = mix(c, np.array([1.35, 1.3, 1.25]) * (0.85 + 0.3 * pr[i])[..., None], sh[..., None] * 0.8)
    c *= cavity(h, M, (0.02, 0.08), 14)[..., None]
    save('sand', c, normal(h, M, 1.0), 0.92 - 0.06 * fine, (78, 80))


def wafer():
    """4 m tile: baked wafer — raised ridges in a diamond grid, deep pockets with golden bottoms, crumbs"""
    M = 4.0; k = 5
    y, x = np.mgrid[0:S, 0:S] / S
    wob = (noise(61, 2, 14, 1.2) - 0.5) * 0.012
    a = ((x + y) * k + wob * k) % 1; b = ((x - y) * k - wob * k) % 1
    da = np.minimum(a, 1 - a); db = np.minimum(b, 1 - b); cell = M / k / np.sqrt(2)
    ed = np.minimum(da, db) * cell                                       # distance to the middle of the nearest ridge, m
    ridge = 1 - sstep(0.035, 0.115, ed)
    fine = noise(62, 50, 420, 0.5); med = noise(63, 6, 60, 0.9); big = noise(64, 1, 6, 1.2); pores = sstep(0.68, 0.8, noise(65, 24, 120, 0.5))
    h = ridge * 0.035 + (med - 0.5) * 0.008 + (fine - 0.5) * 0.0025 - pores * 0.004
    gold, brown, pale = hexl('#e8b06a'), hexl('#b9722f'), hexl('#ffd79a')
    t = ridge[..., None]
    c = mix(gold, pale, t * 0.8) * (0.8 + 0.3 * big + 0.24 * (med - 0.5) + 0.2 * (fine - 0.5))[..., None]
    toast = sstep(0.05, 0.1, ed) * (1 - sstep(0.1, 0.2, ed))               # the browned rim round each pocket
    c = mix(c, brown * (0.85 + 0.4 * fine)[..., None], (toast * 0.5 + pores * 0.35)[..., None])
    c = mix(c, brown, (sstep(0.55, 0.8, big) * 0.22)[..., None])
    c *= cavity(h, M, (0.03, 0.1), 10)[..., None]
    save('wafer', c, normal(h, M, 1.0), 0.62 + 0.16 * fine - 0.06 * ridge, (80, 82))


def icing():
    """4 m tile: poured sugar icing with soft swells and scattered sprinkles"""
    M = 4.0
    y, x = np.mgrid[0:S, 0:S]
    big = noise(71, 1, 6, 1.4); med = noise(72, 4, 22, 1.3)
    h = (big - 0.5) * 0.05 + (med - 0.5) * 0.018
    c = np.ones((S, S, 3)) * np.array([1.0, 0.965, 0.975]) * (0.92 + 0.14 * med)[..., None]
    r = rng(73); cols = [hexl(v) for v in ('#ff5f9e', '#37b6ff', '#ffc928', '#4fd66a', '#a477ff', '#ff8a2a')]
    px = S / M; rough = np.full((S, S), 0.32)
    for q in range(260):
        cx, cy, a, L, R = r.random() * S, r.random() * S, r.random() * np.pi, 0.075 * px, 0.017 * px
        if q % 7 == 0: L, R = 0.0, 0.032 * px                               # a few round pearls
        dx = (x - cx + S / 2) % S - S / 2; dy = (y - cy + S / 2) % S - S / 2
        u = np.clip(dx * np.cos(a) + dy * np.sin(a), -L, L); dd = np.hypot(dx - u * np.cos(a), dy - u * np.sin(a))
        m = dd < R * 2.6
        cap = np.sqrt(np.clip(1 - (dd[m] / R) ** 2, 0, 1)); s = sstep(R + 0.7, R - 0.7, dd[m])
        h[m] = np.maximum(h[m], h[m] + s * (0.006 + cap * R / px * 0.9))
        col = cols[q % 6] if q % 7 else hexl('#fff6e0')
        c[m] = mix(c[m] * (1 - 0.3 * np.exp(-np.maximum(dd[m] - R, 0) / (R * 0.6)))[..., None], col * (0.8 + 0.3 * cap)[..., None], s[..., None])
        rough[m] = mix(rough[m], 0.28, s)
    save('icing', c, normal(h, M, 1.0), rough + 0.08 * med, (84, 82))


def glass():
    """8 m tile: dark crystal decking for the star road — hexagon plates with bevelled seams and dust of stars inside"""
    M = 8.0; k = 8
    y, x = np.mgrid[0:S, 0:S] / S
    gx, gy = x * k, y * k * 1.0
    # hexagons on a grid that tiles: rows of height 1, columns offset by half
    pts = [((i + 0.5 * (j % 2)) % k, j) for j in range(k) for i in range(k)]
    t = cKDTree(np.array(pts, float) / k, boxsize=1.0)
    q = np.stack([x, y], -1).reshape(-1, 2); d, i = t.query(q, k=2)
    ed = ((d[:, 1] - d[:, 0]) / 2).reshape(S, S) * M; ids = i[:, 0].reshape(S, S)
    r = rng(81); n = len(pts); tilt = (r.random((n, 2)) - 0.5) * 0.02; val = r.random(n)
    seam = 1 - sstep(0.012, 0.04, ed); bev = 1 - sstep(0.03, 0.12, ed)
    med = noise(82, 3, 20, 1.2); fine = noise(83, 60, 400, 0.4)
    h = -seam * 0.012 - bev * 0.008 + (med - 0.5) * 0.004
    c = np.ones((S, S, 3)) * (0.35 + 0.5 * val[ids] * 0.5 + 0.35 * med)[..., None] * np.array([0.9, 0.95, 1.1])
    c = mix(c, np.array([1.3, 1.7, 2.1]), (bev * (1 - seam) * 0.35)[..., None])
    star = np.zeros((S, S, 3))
    for q in range(430):
        cx, cy = r.random(2) * S; R = r.uniform(1.2, 3.4) * (2.0 if q % 29 == 0 else 1)
        X0, Y0 = int(cx), int(cy); w = int(R * 4) + 2
        yy, xx = np.mgrid[-w:w + 1, -w:w + 1]; g = np.exp(-(xx ** 2 + yy ** 2) / (R * R))
        col = [np.array([1, 1.1, 1.3]), np.array([0.6, 1.3, 1.6]), np.array([1.5, 1.1, 0.5]), np.array([1.3, 0.8, 1.6])][q % 4]
        star[(Y0 + yy) % S, (X0 + xx) % S] += g[..., None] * col * r.uniform(1.0, 5.0)
    c = c + star * (1 - bev[..., None])
    nm = normal(h, M, 1.0); nm[..., :2] += tilt[ids]; nm /= np.linalg.norm(nm, axis=-1, keepdims=True)
    save('glass', c, nm, 0.24 + 0.1 * med + 0.35 * seam + 0.06 * fine, (82, 82))


def grass():
    """3 m tile of short dense turf, blade by blade (painted from the ground up)"""
    M = 3.0; K = 2; Z = S * K
    r = rng(91); im = Image.new('RGB', (Z, Z), (20, 20, 10)); hi = Image.new('L', (Z, Z), 0)
    dr, dh = ImageDraw.Draw(im), ImageDraw.Draw(hi)
    clump = noise(92, 2, 12, 1.2); lay_dir = noise(93, 1, 5, 1.4)
    n = 30000
    for q in range(n):
        lev = q / n; x, y = r.random(2) * Z; cl = clump[int(y / K) % S, int(x / K) % S]
        a = (lay_dir[int(y / K) % S, int(x / K) % S] - 0.5) * 7 + r.normal() * 1.1
        L = Z / M * r.uniform(0.05, 0.12) * (0.7 + 0.7 * cl); w = Z / M * r.uniform(0.0045, 0.008)
        dx, dy = np.cos(a), np.sin(a); bx, by = x + dx * L * 0.55 - dy * L * 0.1, y + dy * L * 0.55 + dx * L * 0.1; ex, ey = x + dx * L, y + dy * L
        v = 0.28 + 0.72 * lev; hue = r.random(); dry = r.random() < 0.045
        lo = np.array([0.42, 0.62, 0.16]) if not dry else np.array([0.72, 0.64, 0.3])
        c0 = lo * (0.7 + 0.25 * hue) * np.array([0.85 + 0.35 * hue, 1, 0.8]); c1 = c0 * 1.28 + 0.03
        for ox in (-Z, 0, Z):
            if not -L * 2 < x + ox < Z + L * 2: continue
            for oy in (-Z, 0, Z):
                if not -L * 2 < y + oy < Z + L * 2: continue
                f = lambda p, s: (p[0] + ox - dy * w * s, p[1] + oy + dx * w * s)
                q1 = [f((x, y), -1), f((bx, by), -0.9), f((bx, by), 0.9), f((x, y), 1)]; q2 = [f((bx, by), -0.9), (ex + ox, ey + oy), f((bx, by), 0.9)]
                dr.polygon(q1, fill=tuple(int(np.clip(t * v, 0, 1) * 255) for t in c0)); dr.polygon(q2, fill=tuple(int(np.clip(t * v, 0, 1) * 255) for t in c1))
                dh.polygon(q1, fill=int(200 * lev)); dh.polygon(q2, fill=int(200 * lev + 55))
    c = lin(np.asarray(im.resize((S, S), Image.LANCZOS), np.float32) / 255); h = np.asarray(hi.resize((S, S), Image.LANCZOS), np.float32) / 255 * 0.03
    c *= (0.8 + 0.4 * clump)[..., None]
    save('grass', c, normal(blur(h, 0.8), M, 0.55), 0.88 - 0.1 * h / 0.03, (78, 78))


# ---------------------------------------------------------------------------------------------------------------
def wear():
    """12 m tile. R cracks: a few long ones and a net of crazing; G rectangular repairs with a sealed rim; B blotches"""
    M = 12.0
    wx, wy = (noise(101, 2, 40, 1.0) - 0.5) * 0.05, (noise(102, 2, 40, 1.0) - 0.5) * 0.05
    y, x = np.mgrid[0:S, 0:S] / S
    pts = rng(103).random((14, 2)); t = cKDTree(pts, boxsize=1.0)
    q = np.stack([(x + wx) % 1, (y + wy) % 1], -1).reshape(-1, 2); d, _ = t.query(q, k=2); e = ((d[:, 1] - d[:, 0]) / 2).reshape(S, S) * M
    keep = sstep(0.42, 0.6, noise(104, 1, 6, 1.1))
    crack = (1 - sstep(0.008, 0.03, e)) * keep
    pts = rng(105).random((900, 2)); t = cKDTree(pts, boxsize=1.0); d, _ = t.query(q, k=2); e2 = ((d[:, 1] - d[:, 0]) / 2).reshape(S, S) * M
    craze = (1 - sstep(0.004, 0.018, e2)) * sstep(0.62, 0.76, noise(106, 1, 7, 1.0))
    r = np.clip(np.maximum(crack, craze * 0.75), 0, 1)
    g = np.zeros((S, S)); rr = rng(107); ed = (noise(108, 8, 60, 0.9) - 0.5) * 0.06
    for _ in range(4):
        cx, cy, w, l = rr.random() * M, rr.random() * M, rr.uniform(0.5, 1.4), rr.uniform(0.7, 2.6)
        dx = np.abs((x * M - cx + M / 2) % M - M / 2) - w; dy = np.abs((y * M - cy + M / 2) % M - M / 2) - l
        dd = np.maximum(dx, dy) + ed; g = np.maximum(g, (1 - sstep(-0.02, 0.02, dd)) * 0.6 + (1 - sstep(0.02, 0.06, np.abs(dd))) * 0.4)
    b = np.clip(0.62 * noise(109, 1, 10, 1.1) + 0.38 * noise(110, 10, 200, 0.7), 0, 1); b = sstep(0.25, 0.75, b)
    save_mask('wear', r, g, b, 78)


def marks():
    """tyre marks: 4 m across (u) by 24 m along (v, 1024 px)"""
    r = rng(121); y, x = np.mgrid[0:S, 0:S] / S; R = np.zeros((S, S))
    tread = 0.75 + 0.5 * noise(122, 40, 300, 0.2, stretch=(1, 0.06))
    for _ in range(34):
        c0, amp, ph, w = r.random(), r.uniform(0.01, 0.09), r.random() * 7, r.uniform(0.018, 0.032); y0, l = r.random(), r.uniform(0.14, 0.5); s = r.uniform(0.35, 1)
        yy = (y - y0) % 1 / l; on = np.where(yy < 1, np.sin(np.pi * np.clip(yy, 0, 1)) ** 0.6, 0)
        for o in (0, 0.29):                                                   # both tyres of a kart, 1.15 m apart
            cx = c0 + o + amp * np.sin(yy * 2.2 + ph); dx = np.abs((x - cx + 0.5) % 1 - 0.5)
            R = np.maximum(R, on * s * (1 - sstep(w * 0.7, w, dx)))
    R = np.clip(R * tread, 0, 1)
    i, d, e, n = cells(124, 260); pr = rng(125).random(n)
    G = np.where(pr[i] > 0.6, 1 - sstep(0.004, 0.012 + 0.02 * pr[i], d + (noise(126, 6, 60, 0.9) - 0.5) * 0.02), 0) * (0.4 + 0.6 * pr[i])
    B = sstep(0.46, 0.62, 0.8 * noise(127, 1, 6, 1.3) + 0.2 * noise(128, 6, 40, 1.0))
    save_mask('marks', R, G, B, 76, 512)


def kit():
    """2 m tile of small structure for everything built of stone, wood or painted metal beside the road"""
    M = 2.0; fine = noise(131, 50, 400, 0.4); med = noise(132, 5, 60, 0.9)
    i, d, e, n = cells(133, 3000); pr = rng(134).random(n); pore = np.where(pr[i] > 0.8, 1 - sstep(0.003, 0.008, d * M), 0)
    R = np.clip(0.5 + (fine - 0.5) * 0.7 + (med - 0.5) * 0.8 - pore * 0.35, 0, 1)
    warp = noise(135, 1, 8, 1.3, stretch=(0.3, 1)); y = np.mgrid[0:S, 0:S][0] / S
    ring = 0.5 + 0.5 * np.sin((y * 14 + warp * 9) * 2 * np.pi); fib = noise(136, 30, 420, 0.3, stretch=(0.03, 1))
    G = np.clip(0.5 + (ring - 0.5) * 0.35 + (fib - 0.5) * 0.9, 0, 1)
    scr = sstep(0.66, 0.8, noise(137, 20, 400, 0.4, stretch=(0.08, 1))); blot = sstep(0.55, 0.72, noise(138, 2, 40, 1.0))
    save_mask('kit', R, G, np.clip(scr * 0.6 + blot * 0.7, 0, 1), 78, 512)


ALL = dict(asphalt=asphalt, concrete=concrete, slabs=slabs, pavement=pavement, cobbles=cobbles, laterite=laterite, planks=planks, sand=sand,
           wafer=wafer, icing=icing, glass=glass, grass=grass, wear=wear, marks=marks, kit=kit)
for name in (WANT or ALL): ALL[name]()
