"""tools/blender/karts/lib_paint.py — the kart kit, part 4: painting the texture.

Every texel knows where it lies on the kart (P, N in kart space) and to which part it belongs, so paint is described by functions of
the position, not by drawing on a UV sheet:  stripes, panel gaps, stitches, lettering, flames, rivets, dirt.

    def paint(p):
        b = p.on('body')                                   # mask of texels
        p.fill(b & (p.y < 0.5), '#fff0f6')                 # two-tone
        p.line(b, p.z - 0.6, 0.006)                        # a panel gap: dark, and pressed into the normal map
        p.text(b, 'LUNA', at=(0.8, 0.6, 0), right=(0, 0, -1), up=(0, 1, 0), size=0.12, color='#ffffff')
Colours are sRGB hex. Heights are metres (they only bend the light, through the normal map)."""
import json, math, os
import numpy as np
import bpy
from PIL import Image, ImageDraw, ImageFont, ImageFilter
from scipy import ndimage
import bl, lib

SS = 2
FONTS = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'fonts')
FONT = dict(bungee='Bungee-Regular.ttf', round='LilitaOne-Regular.ttf', race='RacingSansOne-Regular.ttf', stencil='BlackOpsOne-Regular.ttf')


def hexrgb(c):
    if not isinstance(c, str): return np.array(c, float)
    c = c.lstrip('#'); return np.array([int(c[i:i + 2], 16) / 255 for i in (0, 2, 4)])


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)


def noise3(P, scale, seed=0, octaves=3):
    """smooth value noise 0…1 at points"""
    r = np.random.default_rng(seed); G = r.random((32, 32, 32)).astype(np.float32); out = 0; amp = 1; tot = 0
    for o in range(octaves):
        q = (P / scale * 2 ** o + 7.3 * o) % 32
        out = out + amp * ndimage.map_coordinates(G, q.T, order=1, mode='grid-wrap'); tot += amp; amp *= 0.5
    return out / tot


def dist_poly(Q, poly, closed=True):
    """signed distance of 2D points to an outline (negative inside); closed=False: distance to an open line"""
    poly = np.asarray(poly, float); best = np.full(len(Q), 1e9); ins = np.zeros(len(Q), bool); n = len(poly)
    for i in range(n if closed else n - 1):
        a, b = poly[i], poly[(i + 1) % n]; ab = b - a; L = ab @ ab
        if L < 1e-14: continue
        t = np.clip(((Q - a) @ ab) / L, 0, 1); d = Q - a - t[:, None] * ab; best = np.minimum(best, (d * d).sum(1))
        if closed:
            c = (a[1] > Q[:, 1]) != (b[1] > Q[:, 1])
            with np.errstate(divide='ignore', invalid='ignore'): ins ^= c & (Q[:, 0] < (b[0] - a[0]) * (Q[:, 1] - a[1]) / (b[1] - a[1] if b[1] != a[1] else 1e-12) + a[0])
    d = np.sqrt(best); return np.where(ins, -d, d) if closed else d


_tcache = {}


def text_image(s, font='bungee', px=160, spacing=0):
    """coverage image (0…1) of a line of text, tightly cropped"""
    key = (s, font, px, spacing)
    if key not in _tcache:
        f = ImageFont.truetype(os.path.join(FONTS, FONT.get(font, font)), px)
        W = sum(f.getlength(c) + spacing for c in s) if spacing else f.getlength(s)
        im = Image.new('L', (int(W) + px, px * 2), 0); d = ImageDraw.Draw(im); x = px // 2
        if spacing:
            for c in s: d.text((x, px // 2), c, 255, font=f); x += f.getlength(c) + spacing
        else: d.text((x, px // 2), s, 255, font=f)
        _tcache[key] = np.asarray(im.crop(im.getbbox())).astype(np.float32) / 255
    return _tcache[key]


def sample(img, u, v):
    """bilinear, u right 0…1, v up 0…1; 0 outside"""
    h, w = img.shape[:2]; x = u * w - 0.5; y = (1 - v) * h - 0.5
    return ndimage.map_coordinates(img, [y, x], order=1, mode='constant', cval=0)


class Painter:
    def __init__(p, kart, A, tex):
        p.k, p.A, p.tex = kart, A, tex; S = p.S = tex * SS
        n = S * S; own = np.full(n, -1, np.int32); D = {}
        cols = dict(P=np.zeros((n, 3), np.float32), N=np.zeros((n, 3), np.float32), M=np.zeros((n, 2), np.float32)); mat = np.zeros(n, np.int16)
        p.finish_list = []; p.near = A.near
        for d in A.near:
            t = np.array([f['tex'] for f in d['finishes']]); base = len(p.finish_list); p.finish_list += d['finishes']
            C = d['canon'].reshape(-1, 3).all(1) & t[d['mat'].reshape(-1, 3)[:, 0]]
            X = np.c_[d['uv'][:, 0], 1 - d['uv'][:, 1]].reshape(-1, 3, 2) * S; P, N, U = (d[q].reshape(-1, 3, d[q].shape[1]) for q in ('P', 'N', 'metric')); mm = d['mat'].reshape(-1, 3)[:, 0]
            for i in np.nonzero(C)[0]:
                a, b, c = X[i]; e = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])
                if abs(e) < 1e-6: continue
                x0, y0 = np.floor(X[i].min(0) - 0.7).astype(int); x1, y1 = np.ceil(X[i].max(0) + 0.7).astype(int)
                x0, y0 = max(x0, 0), max(y0, 0); x1, y1 = min(x1, S), min(y1, S)
                if x1 <= x0 or y1 <= y0: continue
                gx, gy = np.meshgrid(np.arange(x0, x1) + 0.5, np.arange(y0, y1) + 0.5)
                w1 = ((gx - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (gy - a[1])) / e; w2 = ((b[0] - a[0]) * (gy - a[1]) - (gx - a[0]) * (b[1] - a[1])) / e; w0 = 1 - w1 - w2
                L = np.array([np.linalg.norm(c - b), np.linalg.norm(a - c), np.linalg.norm(b - a)]) / abs(e) * 0.75  # three quarters of a pixel over the edge
                q = (w0 >= -L[0]) & (w1 >= -L[1]) & (w2 >= -L[2]); inside = (w0 >= -1e-6) & (w1 >= -1e-6) & (w2 >= -1e-6)
                j = (gy[q].astype(int) * S + gx[q].astype(int)); W = np.stack([w0[q], w1[q], w2[q]], 1); ok = (own[j] < 0) | inside[q]
                j = j[ok]; W = W[ok]; own[j] = d['part']; mat[j] = base + mm[i]
                cols['P'][j] = W @ P[i]; cols['N'][j] = W @ N[i]; cols['M'][j] = W @ U[i]
        p.idx = np.nonzero(own >= 0)[0]; p.part = own[p.idx]; p.mat = mat[p.idx]
        p.P = cols['P'][p.idx].astype(np.float64); p.N = cols['N'][p.idx]; p.N /= np.linalg.norm(p.N, axis=1)[:, None] + 1e-9; p.uv = cols['M'][p.idx]
        p.x, p.y, p.z = p.P.T; m = len(p.idx)
        p.rgb = np.ones((m, 3)); p.h = np.zeros(m); p.ao = np.ones(m); p.edge = np.zeros(m); p.dirty = np.ones(m)
        dens = np.array([q.density for q in kart.parts]); p.scale = A.px_per_m * SS * dens[p.part]  # texels per metre
        print(f'  texture used: {m / n * 100:.0f} %')

    # ---- choosing texels
    def on(p, *names):
        """the texels of these parts (names may end in *)"""
        ids = [i for i, q in enumerate(p.k.parts) if any(q.name == n or (n.endswith('*') and q.name.startswith(n[:-1])) for n in names)]
        if not ids: print('  paint: no part called', names)
        return np.isin(p.part, ids)

    def kind(p, *kinds):
        ok = [i for i, f in enumerate(p.finish_list) if f['kind'] in kinds]; return np.isin(p.mat, ok)

    def color_is(p, *cols):
        return np.isin(p.mat, [i for i, f in enumerate(p.finish_list) if f['color'] in cols])

    # ---- painting
    def base(p):
        c = np.array([hexrgb(f['color']) for f in p.finish_list]); p.rgb[:] = c[p.mat]

    def aa(p, d):
        """distance → coverage with a one-texel soft edge (inside where d < 0)"""
        return np.clip(0.5 - d * p.scale[: len(d)] if len(d) == len(p.scale) else 0.5 - d * p.A.px_per_m * SS, 0, 1)

    def fill(p, mask, color, k=1.0, d=None):
        """colour texels; k: opacity (number or per texel); d: signed distance per texel (inside < 0) for a crisp, smooth edge"""
        a = np.broadcast_to(np.asarray(k, float), p.h.shape) * mask
        if d is not None: a = a * np.clip(0.5 - d * p.scale / SS, 0, 1)
        p.rgb += (hexrgb(color) - p.rgb) * a[:, None]
        return a

    def stripe(p, mask, d, width, color, k=1.0):
        """a painted line of this width where the distance d crosses 0"""
        return p.fill(mask, color, k, np.abs(d) - width / 2)

    def line(p, mask, d, width=0.007, depth=0.004, color='#141018', k=0.72):
        """a panel gap where d crosses 0: a dark line, pressed in, with a lighter lower lip"""
        w = max(width, 1.6 / p.A.px_per_m); g = np.exp(-(d / (w * 0.5)) ** 2 * 1.2) * mask
        p.rgb += (p.rgb * 0.18 + hexrgb(color) * 0.06 - p.rgb) * (g * k)[:, None]; p.h -= g * depth
        return g

    def outline(p, mask, plane, poly, closed=True):
        """signed distance to an outline drawn in a plane: 'xy' 'zy' 'xz' …; use it as d above"""
        ax = dict(x=p.x, y=p.y, z=p.z); d = np.full(len(p.h), 1e3); m = np.nonzero(mask)[0]
        d[m] = dist_poly(np.c_[ax[plane[0]][m], ax[plane[1]][m]], poly, closed); return d

    def raise_(p, mask, d, height, soft=0.006):
        """emboss: the inside of d stands out by height (negative: sunk in)"""
        p.h += height * smooth(soft, -soft, d) * mask

    def plane(p, mask, at, right, up, facing=0.1):
        """2D coordinates on a plane through `at` for the texels that look the same way (within reach)"""
        r, u = np.array(right, float), np.array(up, float); r /= np.linalg.norm(r); u -= r * (u @ r); u /= np.linalg.norm(u); n = np.cross(r, u)
        q = p.P - np.array(at, float); return q @ r, q @ u, mask & (p.N @ n > facing)

    def image(p, mask, img, at, right, up, w, h, color=None, k=1.0, height=0.0, facing=0.1):
        """project a picture (H×W coverage, or H×W×4) onto the texels; w × h metres"""
        x, y, m = p.plane(mask, at, right, up, facing); u, v = x / w + 0.5, y / h + 0.5; m &= (u > -0.02) & (u < 1.02) & (v > -0.02) & (v < 1.02)
        i = np.nonzero(m)[0]; return p._stamp(i, img, u[i], v[i], color, k, height)

    def _stamp(p, i, img, u, v, color, k, height):
        if img.ndim == 2: a = sample(img, u, v); c = hexrgb(color or '#ffffff')[None]
        else: a = sample(img[..., 3], u, v); c = np.stack([sample(img[..., q], u, v) for q in range(3)], 1) / np.maximum(a, 1e-3)[:, None]
        p.rgb[i] += (c - p.rgb[i]) * (a * k)[:, None]; p.h[i] += a * height

    def text(p, mask, s, at, right, up, size, color='#ffffff', font='bungee', height=0.0, k=1.0, width=None, facing=0.1, spacing=0, outline=None, slant=0.0):
        """a line of text centred at `at`; size: height of the letters in metres; width: squeeze to this width; outline: (colour, metres)"""
        im = text_image(s, font, spacing=spacing); h = size; w = width or size * im.shape[1] / im.shape[0]
        if slant:
            H = im.shape[0]; e = int(H * slant); g = np.zeros((H, im.shape[1] + e), np.float32)
            for r in range(H): o = int((1 - r / H) * e); g[r, o:o + im.shape[1]] = im[r]
            im = g; w *= g.shape[1] / (g.shape[1] - e)
        if outline:
            c, t = outline; q = int(round(t / h * im.shape[0])); b = np.pad(im, q); b = np.clip(ndimage.gaussian_filter(ndimage.maximum_filter(b, footprint=_disc(q)), 1), 0, 1)
            p.image(mask, b, at, right, up, w * b.shape[1] / im.shape[1], h * b.shape[0] / im.shape[0], c, k, height, facing)
        p.image(mask, im, at, right, up, w, h, color, k, height, facing)

    def uvtext(p, name, s, at=(0, 0), size=0.1, color='#ffffff', font='bungee', height=0.0, turn=0):
        """lettering on a sticker, in the sticker's own coordinates (metres from its centre). turn: degrees"""
        im = text_image(s, font); i = np.nonzero(p.on(name))[0]; w = size * im.shape[1] / im.shape[0]; c, q = math.cos(math.radians(turn)), math.sin(math.radians(turn))
        x, y = p.uv[i, 0] - at[0], p.uv[i, 1] - at[1]; x, y = x * c + y * q, y * c - x * q
        u, v = x / w + 0.5, y / size + 0.5; m = (u > 0) & (u < 1) & (v > 0) & (v < 1); p._stamp(i[m], im, u[m], v[m], color, 1, height)

    def rivets(p, mask, points, r=0.011, height=0.0025, color=None):
        """small domed heads at 3D points"""
        for q in points:
            d = np.linalg.norm(p.P - np.array(q), axis=1); m = mask & (d < r * 2.2); i = np.nonzero(m)[0]; t = d[i] / r
            p.h[i] += height * np.sqrt(np.clip(1 - t * t, 0, 1)); p.rgb[i] *= (1 - 0.55 * np.exp(-((t - 1.15) / 0.28) ** 2))[:, None]
            if color: p.rgb[i] += (hexrgb(color) - p.rgb[i]) * (t < 1)[:, None]

    def stitches(p, mask, d, along, pitch=0.022, width=0.0045, color='#ffffff'):
        """a seam where d crosses 0: a crease with a row of threads; along: a coordinate that runs along the seam"""
        g = np.exp(-(d / 0.007) ** 2) * mask; p.h -= g * 0.004; p.rgb *= (1 - 0.35 * g)[:, None]
        f = (along / pitch) % 1; t = np.maximum(np.abs(f - 0.5) * pitch - pitch * 0.31, np.abs(d) - width / 2)
        a = np.clip(0.5 - t * p.scale / SS, 0, 1) * mask; p.rgb += (hexrgb(color) - p.rgb) * a[:, None]; p.h += a * 0.0015

    def quilt(p, mask, u, v, size=0.09, puff=0.008, seam=None, diamond=True):
        """padded diamonds (or squares) over the coordinates u, v"""
        a, b = ((u + v) / size, (u - v) / size) if diamond else (u / size, v / size)
        da, db = np.abs((a + 0.5) % 1 - 0.5), np.abs((b + 0.5) % 1 - 0.5); d = np.minimum(da, db) * size
        p.h += mask * puff * (1 - np.exp(-(d / (size * 0.16)) ** 1.5)); g = np.exp(-(d / 0.0055) ** 2) * mask; p.rgb *= (1 - 0.3 * g)[:, None]
        if seam: p.rgb += (hexrgb(seam) - p.rgb) * (g * 0.8)[:, None]

    def yarn(p, name, c, r=None, thread=0.012):
        """wool wound round a ball with centre c: bundles of thread in changing directions"""
        m = np.nonzero(p.on(name))[0]; q = p.P[m] - np.array(c); q /= np.linalg.norm(q, axis=1)[:, None]; R = r or 0.12
        ax = np.array([(1, .2, .1), (-.3, 1, .4), (.5, -.3, 1), (.7, .8, -.5), (-.8, .4, .7)], float); ax /= np.linalg.norm(ax, axis=1)[:, None]
        w = np.argmin(np.abs(q @ ax.T) + np.array([0, .06, .1, .14, .18]), 1); t = (np.einsum('ij,ij->i', q, ax[w]) * R / thread) % 1; g = np.sin(t * np.pi)
        p.h[m] += g * 0.005; p.rgb[m] *= (0.62 + 0.45 * g)[:, None]

    def number(p, name, s, color='#1c1a26', font='stencil', size=None):
        """lettering on a number_plate face"""
        m = p.on(name) & p.kind('enamel'); c = (p.P[m].min(0) + p.P[m].max(0)) / 2; n = p.N[m].mean(0); r = np.cross([0, 1, 0], n); up = np.cross(n, r)
        e = np.ptp(p.P[m] @ (r / np.linalg.norm(r))); H = np.ptp(p.P[m] @ (up / np.linalg.norm(up)))
        im = text_image(s, font); h = size or min(H * 0.66, e * 0.84 * im.shape[0] / im.shape[1])
        x, y, _ = p.plane(m, c, r, up); d = np.maximum(np.abs(x) - e * 0.465, np.abs(y) - H * 0.42); p.stripe(m, d, 0.006, color)
        p.text(m, s, c, r, up, h, color, font, height=0.002)

    def tyre(p, name, words='DREAM DRIFT', color='#e9e4da', tread='road', font='bungee', size=0.42, ring=None):
        """tread pattern and side-wall lettering on a tyre from lib_parts.tyre()"""
        for i, q in enumerate(p.k.parts):
            if q.name != name: continue
            T = json.loads(q.ob['tyre']); m = (p.part == i); u, v = p.uv[:, 0], p.uv[:, 1]; tr = m & (u > 25); sd = m & (u < 25)
            U = math.pi * T['R'] * 0.8; vs = T['side']; W = T['across']; c = v - W / 2  # tread: c across, a along
            a = u - 50; H = math.pi * T['R'] / 2
            groove = lambda d, w, dep=0.010: _groove(p, tr, d, w, dep)
            if tread == 'road':       # three ribs with slanted sipes
                n = 5; e = H / n; groove(np.abs(np.abs(c) - W * 0.13), 0.013); f = (a - np.abs(c) * 0.75) / e % 1 * e
                groove(np.where(np.abs(c) > W * 0.17, np.minimum(f, e - f), 1), 0.012); f = (a + e / 2) / e % 1 * e
                groove(np.where(np.abs(c) < W * 0.05, np.minimum(f, e - f), 1), 0.007, 0.006)
            elif tread == 'slick':    # a hot-rod slick with a few cuts
                n = 4; e = H / n; f = a / e % 1 * e; groove(np.maximum(np.abs(f - e / 2) - 0.045, np.abs(np.abs(c) - W * 0.2)), 0.010); groove(np.maximum(np.minimum(f, e - f) - 0.045, np.abs(c)), 0.010)
            elif tread == 'moon':     # round pads, like prints of a moon boot
                n = 4; e = H / n; f = (a / e % 1 - 0.5) * e; groove(np.abs(np.abs(c) - W * 0.22), 0.012)
                f2 = ((a / e + 0.5) % 1 - 0.5) * e
                groove(np.abs(np.hypot(f, c) - W * 0.12), 0.010); groove(np.where(np.abs(c) > W * 0.24, np.abs(f2 - (np.abs(c) - W * .24) * 0.5), 1), 0.012)
            elif tread == 'tech':     # chevrons
                n = 5; e = H / n; f = (a + np.abs(c) * 0.9) / e % 1 * e; groove(np.minimum(f, e - f), 0.013); groove(np.abs(c), 0.009)
            elif tread == 'mud':
                n = 7; e = H / n; f = (a + np.abs(c) * 0.5) / e % 1 * e; groove(np.minimum(f, e - f), 0.02, 0.006)
            # side walls: rings and words, raised and coloured. Read from outside, letters stand on the rim side
            for r0 in (0.10, 0.93): p.h += np.exp(-((v / vs - r0) / 0.025) ** 2) * sd * 0.003
            if ring: p.fill(sd, ring[0], 1, np.abs(v - vs * ring[1]) - ring[2] / 2)
            if words:
                ws = words if isinstance(words, (list, tuple)) else [words]; e = U / len(ws)
                for j, w in enumerate(ws):
                    im = text_image(w, font, spacing=14); h = vs * size; wd = min(e * 0.8, h * im.shape[1] / im.shape[0]); h = min(h, wd * im.shape[0] / im.shape[1] * 1.15)
                    uu = (U - u - e * (j + 0.5)) / wd + 0.5; vv = (v - vs * 0.53) / h + 0.5
                    k = np.nonzero(sd & (uu > 0) & (uu < 1) & (vv > 0) & (vv < 1))[0]; p._stamp(k, im, uu[k], vv[k], color, 0.92, 0.0022)
            p.rgb[tr] *= (1 + 0.10 * (noise3(p.P[tr], 0.02, 5) - 0.5))[:, None]

    # ---- light and dirt
    def bake_ao(p, samples):
        """ambient occlusion with Cycles: into the texture for textured finishes, per vertex for the others"""
        A = p.A; sc = bpy.context.scene; sc.cycles.samples = samples
        if sc.world is None: sc.world = bpy.data.worlds.new('w')
        sc.world.light_settings.distance = 0.55
        for q in p.k.parts: q.ob.hide_render = True; q.ob.hide_viewport = True
        tmp = bl.mat('ao-bake'); vao = [np.ones(len(d['P'])) for d in A.near]; img = np.ones((p.tex, p.tex), np.float32)

        def obj(name, sets):  # sets: [(d, corner mask)]
            P = np.concatenate([d['P'][m] for d, m in sets]) if sets else np.zeros((0, 3)); n = len(P) // 3
            if not n: return None
            o = bl.obj_from(name, P, np.arange(n * 3).reshape(-1, 3), tmp); uv = o.data.uv_layers.new(name='UVMap'); uv.data.foreach_set('uv', np.concatenate([d['uv'][m] for d, m in sets]).ravel())
            o.data.normals_split_custom_set([tuple(v) for v in np.concatenate([d['N'][m] for d, m in sets])]); return o

        groups = {}
        for i, d in enumerate(A.near): groups.setdefault('all' if d['ao'] == 'all' else d['bone'][:7], []).append(i)
        ground = bl.obj_from('ground', [(-4, 0, -4), (-4, 0, 4), (4, 0, 4), (4, 0, -4)], [(0, 1, 2, 3)], tmp)
        for g, ids in groups.items():
            T, Vv, O = [], [], []
            for i, d in enumerate(A.near):
                t = np.array([f['tex'] for f in d['finishes']])[d['mat']]; gl = np.array([f['alpha'] < 1 for f in d['finishes']])[d['mat']]; c = np.repeat(d['canon'].reshape(-1, 3).all(1), 3)
                if i in ids: T.append((d, t & c)); Vv.append((i, d, ~t & ~gl)); O.append((d, t & ~c))
                elif g == 'all': O.append((d, ~gl))
            ground.hide_render = g != 'all'
            oT, oV, oO = obj('bt', [q for q in T if q[1].any()]), obj('bv', [(d, m) for _, d, m in Vv if m.any()]), obj('bo', [q for q in O if q[1].any()])
            if oT:
                im = bl.bake_texture(oT, p.tex, 'AO', samples, 2); a = bl.pixels(im)[::-1, :, 0]; cov = _coverage(oT, p.tex); img = np.where(cov, a, img); bpy.data.images.remove(im)
            if oV:
                oV.data.color_attributes.new('AO', 'FLOAT_COLOR', 'CORNER'); oV.data.color_attributes.active_color = oV.data.color_attributes['AO']
                bl.active(oV); bpy.ops.object.bake(type='AO', target='VERTEX_COLORS'); a = np.zeros(len(oV.data.loops) * 4, np.float32); oV.data.color_attributes['AO'].data.foreach_get('color', a); a = a[::4]; j = 0
                for i, d, m in Vv: n = int(m.sum()); vao[i][m] = a[j:j + n]; j += n
            for o in (oT, oV, oO):
                if o: bpy.data.objects.remove(o, do_unlink=True)
        # texture: a little blur against noise, inside the painted area only
        img = ndimage.median_filter(img, 3); y, x = np.divmod(p.idx, p.S)
        p.ao = np.clip(ndimage.map_coordinates(img, [(y + 0.5) / SS - 0.5, (x + 0.5) / SS - 0.5], order=1, mode='nearest'), 0, 1)
        # vertices: average over equal positions with similar normals, then a soft curve
        p.vao = []
        for a, d in zip(vao, A.near):
            _, inv = np.unique(np.round(np.c_[d['P'], d['N'] * 0.5], 2), axis=0, return_inverse=True); inv = inv.ravel(); s = np.bincount(inv, a) / np.bincount(inv); p.vao.append(ao_curve(s[inv]))
        from scipy.spatial import cKDTree
        p.vao_far = []
        for d in A.far:
            src = [i for i, q in enumerate(A.near) if q['part'] == d['part'] and q['copy'] == d['copy']][0]; _, j = cKDTree(A.near[src]['P']).query(d['P']); p.vao_far.append(p.vao[src][j])

    def finish(p, dirt=1.0):
        """dust low down, grime in the corners, light worn edges; then the two pictures"""
        n = noise3(p.P, 0.16, 3); paintd = p.kind('paint', 'enamel')
        low = smooth(0.42, 0.10, p.y + (n - 0.5) * 0.25) * paintd * 0.22 * dirt
        p.rgb += (np.array([0.47, 0.41, 0.36]) - p.rgb) * low[:, None]
        cav = np.clip((0.55 - p.ao) / 0.55, 0, 1) ** 1.4 * (0.35 + 0.5 * n) * 0.6 * dirt; p.rgb *= (1 - cav * np.array([0.75, 0.85, 1.0])[:, None]).T
        S = p.S; full = lambda a, bg: _down(_spread(a, p.idx, S, bg), p.tex)
        g = p.h; H = np.zeros(S * S); H[p.idx] = g; cov = np.zeros(S * S, bool); cov[p.idx] = True; H = H.reshape(S, S); C = cov.reshape(S, S)
        sc = np.zeros(S * S); sc[p.idx] = p.scale; sc = sc.reshape(S, S); pid = np.full(S * S, -1); pid[p.idx] = p.part; pid = pid.reshape(S, S)
        def grad(ax):
            f, b = np.roll(H, -1, ax), np.roll(H, 1, ax); cf, cb = np.roll(pid, -1, ax) == pid, np.roll(pid, 1, ax) == pid
            return np.where(cf & cb, (f - b) / 2, np.where(cf, f - H, np.where(cb, H - b, 0))) * sc
        gx, gy = grad(1), -grad(0); lim = 1.6; nx, ny = np.clip(-gx, -lim, lim), np.clip(-gy, -lim, lim); L = np.sqrt(1 + nx * nx + ny * ny)
        nm = np.stack([nx / L, ny / L], -1).reshape(-1, 2)[p.idx] * 0.5 + 0.5
        p.albedo8 = (np.clip(full(p.rgb, (1, 1, 1)), 0, 1) * 255 + 0.5).astype(np.uint8)
        p.normal8 = (np.clip(full(np.c_[nm, ao_curve(p.ao)], (0.5, 0.5, 1)), 0, 1) * 255 + 0.5).astype(np.uint8)
        # the white texel of the untextured finishes
        x, y = int(p.A.white[0] * p.tex), int((1 - p.A.white[1]) * p.tex); r = max(2, int(0.004 * p.A.px_per_m))
        p.albedo8[y - r:y + r + 1, x - r:x + r + 1] = 255; p.normal8[y - r:y + r + 1, x - r:x + r + 1] = (128, 128, 255)

    def save(p, prefix):
        Image.fromarray(p.albedo8).save(prefix + f'{p.k.id}-color.png'); Image.fromarray(p.normal8).save(prefix + f'{p.k.id}-normal.png')


def ao_curve(a):
    return np.clip(0.06 + 0.98 * np.clip(a, 0, 1) ** 1.15, 0, 1)


def _disc(r):
    y, x = np.ogrid[-r:r + 1, -r:r + 1]; return x * x + y * y <= r * r


def _groove(p, m, d, w, dep):
    g = smooth(w * 0.62, w * 0.36, d) * m; p.h -= g * dep; p.rgb *= (1 - 0.45 * g)[:, None]


def _coverage(o, S):
    im = Image.new('L', (S, S), 0); dr = ImageDraw.Draw(im); n = len(o.data.loops); uv = np.zeros(n * 2); o.data.uv_layers.active.data.foreach_get('uv', uv); uv = uv.reshape(-1, 3, 2)
    for t in uv: q = [(x * S, (1 - y) * S) for x, y in t]; dr.polygon(q, 255, 255)
    return ndimage.binary_dilation(np.asarray(im) > 0)


def _spread(a, idx, S, bg):
    """grow the painted texels outwards so that filtering never picks up the background"""
    full = np.zeros((S * S, a.shape[1])); full[idx] = a; cov = np.zeros(S * S, bool); cov[idx] = True; cov = cov.reshape(S, S)
    dist, (iy, ix) = ndimage.distance_transform_edt(~cov, return_indices=True); full = full.reshape(S, S, -1)[iy, ix]
    k = np.clip((dist - 24) / 24, 0, 1)[..., None]; return full * (1 - k) + np.array(bg) * k


def _down(a, n):
    s = a.shape[0] // n; return a.reshape(n, s, n, s, -1).mean((1, 3))
