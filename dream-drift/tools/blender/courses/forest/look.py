"""look.py — pictures of the packed or raw GLBs of this folder: python look.py out.jpg raw.glb [node,node] (numpy only: flat light, no engine)"""
import json, struct, sys
import numpy as np
from PIL import Image


def load(path):
    d = open(path, 'rb').read(); n = struct.unpack('<I', d[12:16])[0]; j = json.loads(d[20:20 + n]); B = d[20 + n + 8:]
    def acc(i):
        a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; t = {5126: np.float32, 5121: np.uint8, 5125: np.uint32}[a['componentType']]; c = {'SCALAR': 1, 'VEC3': 3, 'VEC4': 4}[a['type']]
        return np.frombuffer(B, t, a['count'] * c, v.get('byteOffset', 0)).reshape(-1, c)
    return {m['name']: [acc(m['primitives'][0]['attributes'][k]) for k in ('POSITION', 'NORMAL', '_COL', '_SURF')] + [acc(m['primitives'][0]['indices']).reshape(-1, 3)] for m in j['meshes']}


def draw(M, az, el, W=520, H=520, zoom=1.0):
    V, N, C, S, F = M; a, e = np.radians(az), np.radians(el); f = -np.array([np.sin(a) * np.cos(e), np.sin(e), np.cos(a) * np.cos(e)]); r = np.cross(f, [0, 1, 0]); r /= np.linalg.norm(r); u = np.cross(r, f)
    c = (V.min(0) + V.max(0)) / 2; R = np.linalg.norm(V.max(0) - V.min(0)) / 2 / zoom; q = V - c; X = W / 2 + q @ r / R * W * 0.5; Y = H / 2 - q @ u / R * H * 0.5; Z = q @ f
    im = np.tile(np.array([0.16, 0.24, 0.36]), (H, W, 1)); zb = np.full((H, W), 1e9); L = np.array([0.4, 0.75, 0.5]); L /= np.linalg.norm(L)
    col = (C[:, :3] / 255.0) ** 2.2; lum = 0.35 + 0.9 * np.clip(N @ L, 0, 1) + 0.25 * np.clip(N[:, 1], 0, 1); glow = 1 - S[:, 3:4] / 255.0; col = col * lum[:, None] * np.array([0.9, 1.0, 1.1]) + col * glow * 2.2
    fn = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]); F = F[fn @ f < 0]
    for t in F:
        x, y, z = X[t], Y[t], Z[t]; x0, x1, y0, y1 = max(0, int(x.min())), min(W - 1, int(x.max()) + 1), max(0, int(y.min())), min(H - 1, int(y.max()) + 1)
        if x0 > x1 or y0 > y1: continue
        d = (y[1] - y[2]) * (x[0] - x[2]) + (x[2] - x[1]) * (y[0] - y[2])
        if abs(d) < 1e-9: continue
        gx, gy = np.meshgrid(np.arange(x0, x1 + 1) + 0.5, np.arange(y0, y1 + 1) + 0.5); w0 = ((y[1] - y[2]) * (gx - x[2]) + (x[2] - x[1]) * (gy - y[2])) / d; w1 = ((y[2] - y[0]) * (gx - x[2]) + (x[0] - x[2]) * (gy - y[2])) / d; w2 = 1 - w0 - w1
        k = (w0 >= -1e-6) & (w1 >= -1e-6) & (w2 >= -1e-6); zz = w0 * z[0] + w1 * z[1] + w2 * z[2]; b = zb[y0:y1 + 1, x0:x1 + 1]; k &= zz < b
        if k.any(): b[k] = zz[k]; im[y0:y1 + 1, x0:x1 + 1][k] = (w0[..., None] * col[t[0]] + w1[..., None] * col[t[1]] + w2[..., None] * col[t[2]])[k]
    return Image.fromarray((np.clip(im / (1 + im * 0.25), 0, 1) ** (1 / 2.2) * 255).astype(np.uint8))


if __name__ == '__main__':
    out, path = sys.argv[1:3]; M = load(path); names = sys.argv[3].split(',') if len(sys.argv) > 3 else [n for n in M if not n.endswith('_far')]; views = [tuple(map(float, v.split('/'))) for v in (sys.argv[4] if len(sys.argv) > 4 else '20/12,150/12').split(',')]
    s = 400 if len(names) * len(views) > 6 else 520; cols = min(4, max(len(views), 1) * max(1, 4 // max(1, len(views)))); T = [draw(M[n], *v[:2], s, s, v[2] if len(v) > 2 else 1) for n in names for v in views]; cols = min(cols, len(T))
    im = Image.new('RGB', (s * cols, s * (-(-len(T) // cols))))
    for i, t in enumerate(T): im.paste(t, (i % cols * s, i // cols * s))
    im.save(out, quality=88)
