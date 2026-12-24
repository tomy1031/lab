"""tools/blender/kit/textures.py — the tiling textures of the scenery kit (assets/tex/kit). Plain numpy, no Blender needed.
    python tools/blender/kit/textures.py <folder with Poly Haven 1k jpgs: NAME_diff.jpg NAME_nor_gl.jpg NAME_disp.jpg>
ground/<layer>_c.webp  colour around a mean of 0.5: a course chooses the colour of its grass, sand … and the texture adds the life
ground/<layer>_n.webp  rg: normal, b: height (layers meet along stones and tufts instead of a soft blur)
surf.webp              4×3 cells of 256²: rg normal, b height / stains (order: SURF in js/track/kit/core.js)
water_n.webp           rg: normal of small waves   noise.webp  r: clouds, g: finer clouds, b: foam (cells)
"""
import os, sys
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

SRC = sys.argv[1]; HERE = os.path.dirname(os.path.abspath(__file__)); DEST = os.path.abspath(os.path.join(HERE, '../../../assets/tex/kit'))
os.makedirs(DEST + '/ground', exist_ok=True)
rnd = np.random.default_rng(3)
blur = lambda a, s: ndimage.gaussian_filter(a, s, mode='wrap')
def load(name, size, mode='RGB'):
    im = Image.open(f'{SRC}/{name}.jpg').convert(mode); w = min(im.size); im = im.crop((0, 0, w, w))
    return np.asarray(im.resize((size, size), Image.LANCZOS), float) / 255
def norm01(h, lo=2, hi=98): a, b = np.percentile(h, (lo, hi)); return np.clip((h - a) / (b - a + 1e-9), 0, 1)
def normal_of(h, k):
    dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * k; dy = (np.roll(h, 1, 0) - np.roll(h, -1, 0)) * k  # +y up in the picture
    n = 1 / np.sqrt(1 + dx * dx + dy * dy); return -dx * n, -dy * n
def save(path, arr, q=84):
    Image.fromarray((np.clip(arr, 0, 1) * 255 + 0.5).astype(np.uint8)).save(f'{DEST}/{path}', quality=q, method=6); print(path, os.path.getsize(f'{DEST}/{path}') // 1024, 'KB')
def noise(size, cells, seed):
    r = np.random.default_rng(seed); g = r.random((cells, cells)); return ndimage.zoom(np.pad(g, 3, 'wrap'), size / cells, order=3, mode='grid-wrap')[int(3 * size / cells):int(3 * size / cells) + size, int(3 * size / cells):int(3 * size / cells) + size]
def fbm(size, cells, seed, o=5): return sum(noise(size, cells * 2 ** i, seed + i) * 0.5 ** i for i in range(o)) / sum(0.5 ** i for i in range(o))

# ---- ground --------------------------------------------------------------------------------------------------
def even(c, sat, flat=60, gain=1.0):
    """mean 0.5, large blotches flattened, own hue kept to `sat`"""
    c = c - np.dstack([blur(c[..., k], flat) for k in range(3)]) + c.mean((0, 1)); m = c.mean((0, 1)); c = c / m * 0.5
    l = c.mean(2, keepdims=True); return np.clip(0.5 + (l + (c - l) * sat - 0.5) * gain, 0, 1)
def photo(layer, src, sat, gain, nk=1.0, size=512):
    c = even(load(src + '_diff', size), sat, gain=gain); n = load(src + '_nor_gl', size); h = norm01(load(src + '_disp', size, 'L'))
    h = np.clip(h * 0.7 + 0.3 * norm01(c.mean(2)), 0, 1)
    save(f'ground/{layer}_c.webp', c); save(f'ground/{layer}_n.webp', np.dstack([0.5 + (n[..., :2] - 0.5) * nk, h]), 86)
def grass(layer='grass', n=15000, size=512, seed=1, long=26):
    """thousands of blades from above, painted from the ground up; seamless"""
    r = np.random.default_rng(seed); S = size * 2; im = Image.new('RGB', (S, S), (60, 62, 40)); hi = Image.new('L', (S, S), 20); d, dh = ImageDraw.Draw(im), ImageDraw.Draw(hi); lean = fbm(64, 3, seed) * 14
    for i in range(n):
        t = i / n; x, y = r.random(2) * S; a = lean[int(y / S * 64) % 64, int(x / S * 64) % 64] + r.normal(0, 0.8); L = long * r.uniform(0.6, 1.3) * 2; w = r.uniform(2.2, 4.6)
        v = 0.42 + 0.62 * t ** 1.2 + r.normal(0, 0.055); warm = r.normal(0, 0.06); col = tuple(int(255 * np.clip(v * k, 0, 1)) for k in (0.93 + warm, 1.0, 0.80 - warm))
        dx, dy = np.cos(a), np.sin(a); p = [(x - dy * w / 2, y + dx * w / 2), (x + dy * w / 2, y - dx * w / 2), (x + dx * L, y + dy * L)]
        for ox in (-S, 0, S):
            for oy in (-S, 0, S):
                q = [(u + ox, z + oy) for u, z in p]
                if max(u for u, _ in q) < 0 or min(u for u, _ in q) > S or max(z for _, z in q) < 0 or min(z for _, z in q) > S: continue
                d.polygon(q, fill=col); dh.polygon(q, fill=int(255 * np.clip(0.15 + 0.8 * t, 0, 1)))
    c = np.asarray(im.resize((size, size), Image.LANCZOS), float) / 255; h = np.asarray(hi.resize((size, size), Image.LANCZOS), float) / 255
    c = even(c, 0.9, gain=1.0); nx, ny = normal_of(blur(h, 0.7), 1.6)
    save(f'ground/{layer}_c.webp', c, 80); save(f'ground/{layer}_n.webp', np.dstack([0.5 + nx * 0.5, 0.5 + ny * 0.5, h]), 82)
def sand():
    s = 512; w = fbm(s, 4, 40, 4); yy, xx = np.mgrid[0:s, 0:s] / s
    rip = 0.5 + 0.5 * np.sin(2 * np.pi * (yy * 15 + xx * 2 + (w - 0.5) * 3.4)); rip = rip ** 1.5
    amp = norm01(blur(fbm(s, 3, 50, 3), 6)); g = rnd.random((s, s)); h = 0.5 + (rip - 0.5) * 0.75 * amp + (blur(g, 0.7) - 0.5) * 0.35
    nx, ny = normal_of(h, 2.0); l = 0.5 + (rip - 0.5) * 0.09 * amp + (g - 0.5) * 0.10 + (w - 0.5) * 0.12
    save('ground/sand_c.webp', np.dstack([l * 1.02, l, l * 0.96]), 82); save('ground/sand_n.webp', np.dstack([0.5 + nx / 2, 0.5 + ny / 2, np.clip(h, 0, 1)]), 84)

# ---- surfaces ------------------------------------------------------------------------------------------------
def cell(h, k, stain=None, wear=0.35):
    """height → rg normal, b: light and dark of the colour (crevices darker, plus stains)"""
    nx, ny = normal_of(h, k); s = 0.5 if stain is None else stain
    cav = np.clip((h - blur(h, 4)) * 2.2, -0.5, 0.5); return np.dstack([0.5 + nx / 2, 0.5 + ny / 2, np.clip(0.5 + (s - 0.5) * wear * 2 + cav * 0.55, 0, 1)])
def surfaces():
    s = 256; yy, xx = np.mgrid[0:s, 0:s] / s; st = lambda seed, c=3: norm01(fbm(s, c, seed, 5)); fine = rnd.random((s, s)); C = {}
    def from_photo(name, k, wear=0.3, seed=9):
        n = load(name + '_nor_gl', s); h = norm01(load(name + '_disp', s, 'L')); l = load(name + '_diff', s, 'L'); l = l - blur(l, 30); l = 0.5 + l / (l.std() + 1e-6) * 0.16
        return np.dstack([0.5 + (n[..., :2] - 0.5) * k, np.clip(0.55 * l + 0.45 * (0.3 + 0.4 * h) + (st(seed) - 0.5) * wear, 0, 1)])
    C[0] = cell(blur(fine, 1.5) * 0.02, 1, st(1), 0.05)
    C[1] = cell(blur(fine, 1.2) * 0.25 + fbm(s, 6, 11) * 0.7, 2.2, st(2), 0.16)
    C[2] = from_photo('bark_brown_02', 1.2)
    # planks: four boards with grain, a gap and nail heads
    b = 4; u = (xx * b) % 1; bi = np.floor(xx * b).astype(int); grain = np.zeros((s, s))
    for i in range(b):
        g = noise(s, 8, 70 + i); line = np.sin(2 * np.pi * (xx * 34 + g * 3.0 + i * 0.37)); grain = np.where(bi == i, line, grain)
    edge = np.clip(np.minimum(u, 1 - u) * 22, 0, 1); shade = np.array([0.38, 0.62, 0.48, 0.56])[bi]
    h = edge * 0.8 + grain * 0.045; nail = sum(((xx * b % 1 - 0.5) ** 2 * (1 / b) ** 2 + (yy - q) ** 2) < 0.0002 for q in (0.08, 0.58)) > 0
    C[3] = cell(h, 2.4, shade + grain * 0.06 - nail * 0.35, 0.4)
    C[4] = from_photo('rock_face_03', 1.3, 0.15, 5)
    # clay roof tiles: overlapping rows with a rounded lower edge
    rows, cols = 6, 6; v = yy * rows; r = np.floor(v); fv = v % 1; uu = (xx * cols + (r % 2) * 0.5); fu = uu % 1; tile = (r * 7 + np.floor(uu) % cols * 3).astype(int) % 11
    curve = np.sin(np.pi * fu); lip = fv > 0.90 - 0.10 * (1 - curve); h = fv * 0.55 + curve * 0.34 - lip * 0.75 - (np.minimum(fu, 1 - fu) < 0.035) * 0.35
    C[5] = cell(blur(h, 0.8), 3.0, np.clip(0.36 + tile / 11 * 0.34 + (st(21, 4) - 0.5) * 0.3, 0, 1), 0.5)
    v = yy * 8; r = np.floor(v); fv = v % 1; uu = xx * 4 + (r % 2) * 0.5; fu = uu % 1; bid = (r * 5 + np.floor(uu) % 4 * 3).astype(int) % 7
    e = np.clip(np.minimum(np.minimum(fu, 1 - fu) * 4 * 4.5, np.minimum(fv, 1 - fv) * 4.5 * 2) - 0.28, 0, 1); e = np.clip(e * 2.2, 0, 1)
    C[6] = cell(blur(e * 0.7 + fine * 0.10, 0.7), 2.6, 0.30 + bid / 7 * 0.40 + (1 - e) * 0.30, 0.45)
    C[7] = from_photo('concrete_floor_02', 0.9, 0.35, 13)
    wa = np.sin(2 * np.pi * xx * 32) * np.sign(np.sin(2 * np.pi * yy * 16)); we = np.sin(2 * np.pi * yy * 32) * np.sign(np.sin(2 * np.pi * xx * 16))
    C[8] = cell(np.maximum(wa, we) * 0.10, 1.6, st(31, 2), 0.06)
    # thatch: straw hanging down in thick layers
    straw = np.zeros((s, s))
    for i in range(3): straw += noise(s, 64, 90 + i) * 0 + np.sin(2 * np.pi * (xx * (40 + 13 * i) + noise(s, 6, 95 + i) * 2.2))
    lay = (yy * 4 + (noise(s, 24, 99) - 0.5) * 0.35) % 1; h = lay * 0.55 + straw * 0.07 - (lay > 0.94) * 0.4; C[9] = cell(blur(h, 0.5), 2.6, st(41, 5) * 0.6 + straw * 0.08 + 0.2, 0.45)
    h = 0.5 + 0.5 * np.sin(2 * np.pi * xx * 8); rust = norm01(fbm(s, 4, 111, 5)); C[10] = cell(h * 0.55, 3.2, 0.62 - 0.45 * np.clip((rust - 0.62) * 3, 0, 1) - (np.abs((yy * 2) % 1 - 0.5) < 0.012) * 0.3, 0.45)
    # big stone blocks in courses, joints of different width, chipped edges (sandstone temples, quays)
    v = yy * 4; r = np.floor(v).astype(int); fv = v % 1; W = [[0.0, 0.42], [0.22, 0.70], [0.08, 0.55], [0.33, 0.80]]; e = np.full((s, s), 9.0); bid = np.zeros((s, s))
    for i in range(4):
        for j, x0 in enumerate(W[i]):
            dd = np.abs((xx - x0 + 0.5) % 1 - 0.5); e = np.where(r == i, np.minimum(e, dd * s), e)
        in1 = ((xx - W[i][0]) % 1) < ((W[i][1] - W[i][0]) % 1); bid = np.where(r == i, in1 * 1.0 + i * 2, bid)
    e = np.minimum(e, np.minimum(fv, 1 - fv) * s / 4); chip = blur(rnd.random((s, s)), 2.2); chip = (chip - chip.mean()) / chip.std() * 1.0
    k = np.clip((e - 1.2 - np.clip(chip, 0, 3)) / 3.2, 0, 1); ph = norm01(load('rock_face_03_disp', s, 'L'))
    C[11] = cell(blur(k * 0.8 + ph * 0.28 + fine * 0.05, 0.6), 2.3, 0.34 + (bid * 0.37 % 1) * 0.32 + (st(51, 4) - 0.5) * 0.35 - (1 - k) * 0.2, 0.45)
    A = np.zeros((768, 1024, 3))
    for i, c in C.items(): c = c.copy(); c[..., 2] = np.clip(c[..., 2] - c[..., 2].mean() + 0.5, 0, 1); A[(i // 4) * 256:(i // 4) * 256 + 256, (i % 4) * 256:(i % 4) * 256 + 256] = c
    save('surf.webp', A, 90)

def water():
    s = 256; fy, fx = np.meshgrid(np.fft.fftfreq(s) * s, np.fft.fftfreq(s) * s, indexing='ij'); k = np.hypot(fx, fy); k[0, 0] = 1
    ph = np.exp(2j * np.pi * rnd.random((s, s))); amp = np.where((k > 1.5) & (k < 46), k ** -1.9, 0) * (0.35 + 0.65 * np.abs(fx * 0.8 + fy * 0.6) / k); amp[0, 0] = 0
    h = np.real(np.fft.ifft2(amp * ph)); h = h / h.std(); h = h + 0.22 * h * h  # sharper crests
    nx, ny = normal_of(h, 1.0); f = 0.42 / np.percentile(np.hypot(nx, ny), 97)
    save('water_n.webp', np.dstack([0.5 + nx * f, 0.5 + ny * f, norm01(h, 0.5, 99.5)]), 92)
def noises():
    s = 256; pts = rnd.random((90, 2)); yy, xx = np.mgrid[0:s, 0:s] / s; d = np.full((s, s, 2), 9.0)
    for p in pts:
        dx = np.abs(xx - p[0]); dx = np.minimum(dx, 1 - dx); dy = np.abs(yy - p[1]); dy = np.minimum(dy, 1 - dy); q = np.hypot(dx, dy)
        near = q < d[..., 0]; d[..., 1] = np.where(near, d[..., 0], np.minimum(d[..., 1], q)); d[..., 0] = np.minimum(d[..., 0], q)
    cells = np.clip(1 - (d[..., 1] - d[..., 0]) * 26, 0, 1)
    save('noise.webp', np.dstack([norm01(fbm(s, 4, 201, 6), 0.5, 99.5), norm01(fbm(s, 14, 221, 4), 0.5, 99.5), blur(cells, 0.6)]), 90)

if __name__ == '__main__':
    grass(); grass('meadow', 9000, seed=5, long=40)
    photo('dirt', 'dirt_floor', 0.8, 1.25); photo('gravel', 'red_dirt_mud_01', 0.6, 0.9); photo('mud', 'brown_mud_02', 0.5, 0.8)
    photo('rock', 'rock_face_03', 0.7, 0.9, 1.2); photo('litter', 'leaves_forest_ground', 0.55, 0.62); photo('snow', 'snow_02', 0.3, 0.9, 1.4)
    sand(); surfaces(); water(); noises()
