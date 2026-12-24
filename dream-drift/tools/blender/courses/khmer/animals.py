"""tools/blender/courses/khmer/animals.py — the animals of the Cambodian roadside and the heads of its people, sculpted from formulas (sculpt.py: signed distance fields):
white zebu, water buffalo, the short-haired village dog; a head and three kinds of hair. Writes js/courses/khmer/beasts.js: small numbers in base64, no file to load.

    . <venv>/bin/activate && python tools/blender/courses/khmer/animals.py [name …]        (python 3 with numpy scipy scikit-image fast-simplification)

Axes as in the game: +x left, +y up, +z forward, metres, hooves on y = 0. Each corner has a place and three bytes: tone (light and shade),
patch (how much of the second coat colour), kind (0 coat, 1 horn, 2 hoof, 3 muzzle, 4 eye, 5 inside of the ear). farm.js turns them into colours.
"""
import base64, os, sys
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.abspath(os.path.join(HERE, '../../../..')); sys.path.insert(0, os.path.join(ROOT, 'tools/blender'))
from sculpt import S, ball, cap, tube, union, mesh_sdf, grad, fbm, sstep, _ev, v3, f32

COAT, HORN, HOOF, MUZZLE, EYE, EAR = range(6)
def both(s): return s | s.flip()
def leaf(L, w, t, hollow=0.6):
    """an ear along +x, open to the front (+z)"""
    a = ball((L * 0.5, 0, 0), (L * 0.5, w, t)); return a.cut(ball((L * 0.52, 0, t * 0.95), (L * 0.42, w * 0.78, t * hollow)), 0.006)
def split_hoof(x, z, r=0.056):
    k = r / 0.056; toe = lambda d: ball((x + d * k, 0.036, z + 0.012), (0.034 * k, 0.05, 0.058 * k), rot=(0.35, 0, 0))
    return union(toe(-0.026), toe(0.026), cap((x, 0.05, z), (x, 0.085, z - 0.004), 0.042 * k), k=0.012)

def cow(pose='stand', bull=False, buffalo=False, legs=True, body=True, only=None):
    """→ [(sdf, triangles near, triangles middle, kind)], and the coat's patch function"""
    B = buffalo; w = 1.4 if B else 1.0; out = []
    g = pose == 'graze'; swim = pose == 'swim'
    # --- trunk: ribs, belly, hips that stand out, a back that dips, a rump that falls away
    parts = [ball((0, 0.95 if not B else 0.9, -0.12), (0.245 * w, 0.275 if not B else 0.355, 0.56)), ball((0, 0.97 if not B else 0.93, 0.33), (0.2 * w, 0.3 if not B else 0.34, 0.27)), ball((0, 0.99, -0.55), (0.2 * w, 0.215, 0.25)),
             tube([(0, 1.13, -0.78), (0, 1.205, -0.5), (0, 1.17, -0.05), (0, 1.2, 0.34)], [0.055, 0.075, 0.075, 0.085], n=12), both(ball((0.155 * w, 1.165, -0.52), (0.05, 0.05, 0.075))), both(ball((0.075, 1.075, -0.8), 0.045)),
             both(ball((0.155 * w, 0.93, 0.38), (0.075, 0.27, 0.14), rot=(0.22, 0, 0))), both(ball((0.145 * w, 0.86, -0.6), (0.085, 0.27, 0.185), rot=(-0.18, 0, 0)))]
    trunk = union(*parts, k=0.11)
    if not B: trunk = trunk.u(ball((0, 1.31 if not bull else 1.33, 0.36), (0.07 if not bull else 0.085, 0.13 if not bull else 0.16, 0.13 if not bull else 0.16), rot=(-0.25, 0, 0)), 0.07)
    else: trunk = trunk.u(ball((0, 1.2, 0.3), (0.1, 0.09, 0.22)), 0.1)
    ribs = lambda P: 0.004 * np.sin(P[:, 2] * 62 + P[:, 1] * 9) * sstep(0.12, 0.2, np.abs(P[:, 0])) * sstep(-0.42, -0.3, P[:, 2]) * sstep(0.24, 0.1, P[:, 2]) * sstep(0.78, 0.9, P[:, 1])
    if not B: trunk = trunk.disp(ribs, 0.01)
    # --- neck, dewlap, head
    N = [(0, 1.02, 0.42), (0, 0.9, 0.74), (0, 0.62, 0.95)] if g else [(0, 1.05, 0.42), (0, 1.14 if not B else 1.08, 0.72), (0, 1.3 if not B else 1.14, 0.93)]
    if g and B: N = [(0, 1.0, 0.44), (0, 0.84, 0.78), (0, 0.55, 0.98)]
    if swim: N = [(0, 1.05, 0.42), (0, 1.1, 0.72), (0, 1.2, 0.95)]
    neck = tube(N, [0.19 * (1.2 if B else 1), 0.145 if not B else 0.19, 0.1 if not B else 0.13], n=12, k=0.03)
    trunk = trunk.u(neck, 0.1)
    if not B:
        d = [(0, 0.99, 0.94), (0, 0.83, 0.86), (0, 0.72, 0.66), (0, 0.66, 0.45)] if not g else [(0, 0.55, 0.86), (0, 0.62, 0.72), (0, 0.66, 0.58), (0, 0.65, 0.42)]
        top = [(0, 1.18, 0.9), (0, 1.05, 0.76), (0, 0.98, 0.6), (0, 0.9, 0.42)] if not g else [(0, 0.66, 0.92), (0, 0.8, 0.78), (0, 0.9, 0.6), (0, 0.9, 0.42)]
        skin = union(*[cap(a, b, 0.02, 0.028) for a, b in zip(d[:-1], d[1:])], *[cap(d[i], top[i], 0.018, 0.05) for i in range(4)], *[cap(tuple((np.array(d[i]) + d[i + 1]) / 2), tuple((np.array(top[i]) + top[i + 1]) / 2), 0.018, 0.05) for i in range(3)], k=0.05)
        trunk = trunk.u(skin.bend(lambda P: P - np.stack([0.014 * np.sin(P[:, 2] * 26 + P[:, 1] * 12), 0 * P[:, 0], 0 * P[:, 0]], 1).astype(f32), 0.03), 0.05)
    H = N[2]; tilt = (1.05 if not B else 1.0) if g else (0.55 if not B else 0.62); s = 1.0 if not B else 1.1
    if swim: tilt = 0.18
    head = union(ball((0, 0.01, 0.0), (0.092, 0.098, 0.11)), tube([(0, 0.02, 0.03), (0, 0.004, 0.17), (0, -0.022, 0.32), (0, -0.03, 0.4)], [0.092, 0.078, 0.06, 0.056], n=10), ball((0, -0.045, 0.1), (0.055, 0.075, 0.13)), both(ball((0.066, 0.045, 0.1), (0.03, 0.026, 0.045))), ball((0, -0.03, 0.41), (0.066, 0.05, 0.045)), k=0.05)
    head = head.cut(both(ball((0.03, -0.012, 0.462), (0.012, 0.01, 0.014))), 0.008).cut(tube([(-0.075, -0.052, 0.36), (0, -0.056, 0.462), (0.075, -0.052, 0.36)], 0.005, n=8), 0.006)
    if B: head = head.u(union(ball((0, 0.03, 0.02), (0.112, 0.095, 0.12)), ball((0, -0.035, 0.36), (0.085, 0.06, 0.055)), k=0.05), 0.05).bend(lambda P: P * v3(1, 1, 1.12), 0.02)   # a broad forehead, a wide nose, shorter
    ear = leaf(0.2 if not B else 0.17, 0.052 if not B else 0.06, 0.02).at((0.075, 0.035 if not B else 0.0, -0.025), (0.25, 0.5, -0.38 if not B else -0.12))
    place = lambda q: q.at(H, (tilt, 0, 0), s)
    coat = trunk.u(place(head), 0.05)
    if B: horn = tube([(0.05, 0.07, -0.02), (0.18, 0.06, -0.05), (0.32, 0.07, -0.13), (0.39, 0.1, -0.26), (0.37, 0.13, -0.38), (0.31, 0.14, -0.46)], [0.05, 0.048, 0.042, 0.032, 0.018, 0.005], n=18, flat=0.7).disp(lambda P: 0.003 * np.sin(np.linalg.norm(P, axis=1) * 150), 0.005)
    else: horn = tube([(0.05, 0.085, -0.02), (0.1, 0.135, -0.03), (0.13, 0.22, -0.01), (0.125, 0.29, 0.03)], [0.03, 0.025, 0.016, 0.004], n=12)
    # --- legs: knee and hock, a thin cannon, a pastern
    dz = {'stand': (0.05, -0.05, -0.09, 0.07), 'graze': (0.13, -0.09, -0.1, 0.09)}.get(pose, (0, 0, 0, 0)); lx = 0.135 * (w if not B else 1.25)
    def front(z): return tube([(lx, 0.8, 0.4), (lx, 0.56, 0.41 + z * 0.4), (lx, 0.38, 0.425 + z * 0.7), (lx, 0.2, 0.41 + z * 0.9), (lx, 0.08, 0.42 + z)], [0.095, 0.058, 0.05, 0.034, 0.042], n=14, k=0.012)
    def hind(z): return tube([(lx, 0.82, -0.56), (lx + 0.01, 0.6, -0.6 + z * 0.3), (lx + 0.01, 0.42, -0.71 + z * 0.6), (lx + 0.005, 0.2, -0.67 + z * 0.9), (lx, 0.08, -0.65 + z)], [0.13, 0.07, 0.047, 0.034, 0.042], n=14, k=0.012)
    if only: out.append(((front if only == 'front' else hind)(0), 190, 70, COAT)); out.append((split_hoof(lx, 0.42 if only == 'front' else -0.65, 0.056 * (1.1 if B else 1)), 50, 16, HOOF)); return out
    if B: front0, hind0 = front, hind; front = lambda z: front0(z).grow(0.012); hind = lambda z: hind0(z).grow(0.014)
    L = [front(dz[0]), front(dz[1]).flip(), hind(dz[2]), hind(dz[3]).flip()]
    if legs and not swim: coat = coat.u(union(*L), 0.045)
    if not swim: tail = tube([(0, 1.12, -0.84), (0.0, 1.0, -0.91), (0.01, 0.75, -0.9), (0.02, 0.6, -0.89)], [0.03, 0.02, 0.014, 0.012], n=10); coat = coat.u(tail, 0.02)
    else: coat = coat & S(lambda P: 0.84 - P[:, 1], coat.lo, coat.hi)
    out += [(coat, 1750 if not swim else 900, 560 if not swim else 300, COAT), (place(both(ear)), 200, 64, EAR), (place(both(horn)), 200 if B else 130, 72 if B else 40, HORN), (place(both(ball((0.082, 0.045, 0.108), (0.014, 0.018, 0.021)))), 60, 0, EYE)]
    if not swim: out.append((tube([(0.02, 0.64, -0.89), (0.025, 0.52, -0.9), (0.02, 0.4, -0.89)], [0.014, 0.036, 0.008], n=8), 60, 24, HOOF))
    if legs and not swim: out.append((union(split_hoof(lx, 0.42 + dz[0]), split_hoof(-lx, 0.42 + dz[1]), split_hoof(lx, -0.65 + dz[2]), split_hoof(-lx, -0.65 + dz[3])), 200, 64, HOOF))
    inv = lambda P: place(S(lambda Q: (setattr(inv, 'q', Q), Q[:, 2])[1], (0, 0, 0), (0, 0, 0))).f(P)      # a place in the head's own axes → inv.q
    def patch(P, kind):
        z = inv(P); q = inv.q; m = sstep(0.36, 0.42, q[:, 2]) * (np.linalg.norm(q[:, :2], axis=1) < 0.12)      # → dark nose
        if B: return m, 0.85 * sstep(0.5, 0.26, P[:, 1]) * sstep(0.95, 0.75, P[:, 2])   # pale lower legs
        k = 0.55 * sstep(0.12, 0.3, P[:, 1] - 1.0 - 0.0 * z) * sstep(0.12, 0.34, P[:, 2]) * sstep(0.62, 0.48, P[:, 2]) if not bull else 0.95 * sstep(0.05, 0.3, P[:, 2] + 0.35 * (P[:, 1] - 1.0)) * sstep(0.72, 1.0, P[:, 1] + 0.4 * (P[:, 2] - 0.3)) * sstep(0.16, 0.05, q[:, 2] + 0.05)
        k = np.maximum(k, 0.45 * sstep(0.42, 0.2, P[:, 1])); return m, np.maximum(k, 0.35 * np.exp(-((q[:, 2] - 0.02) / 0.09) ** 2) * (q[:, 1] > 0.02) * (np.linalg.norm(q, axis=1) < 0.2))
    out[0] = (*out[0], patch); return out


def dog(pose):
    out = []; T = lambda p, r, **k: tube(p, r, n=12, **k)
    snout = union(ball((0, 0, 0), (0.066, 0.064, 0.075)), T([(0, 0.0, 0.03), (0, -0.02, 0.1), (0, -0.026, 0.165)], [0.05, 0.034, 0.024]), both(ball((0.034, -0.012, 0.02), (0.035, 0.035, 0.045))), k=0.03).cut(T([(-0.03, -0.034, 0.12), (0, -0.034, 0.19), (0.03, -0.034, 0.12)], 0.003), 0.004)
    prick = both(ball((0, 0.045, 0), (0.034, 0.066, 0.016)).cut(ball((0, 0.045, 0.016), (0.022, 0.05, 0.013)), 0.004).at((0.042, 0.04, -0.018), (-0.1, 0.25, -0.22)))
    if pose == 'stand':
        body = union(ball((0, 0.41, 0.12), (0.082, 0.115, 0.15)), ball((0, 0.425, -0.08), (0.068, 0.078, 0.2)), ball((0, 0.425, -0.2), (0.07, 0.08, 0.09)), T([(0, 0.44, 0.2), (0, 0.55, 0.3), (0, 0.61, 0.33)], [0.07, 0.052, 0.05]), k=0.06)
        fl = [T([(0.055, 0.4, 0.17), (0.055, 0.22, 0.175 + z * 0.4), (0.055, 0.1, 0.17 + z), (0.055, 0.025, 0.18 + z), (0.055, 0.016, 0.215 + z)], [0.045, 0.027, 0.019, 0.02, 0.017], k=0.01) for z in (0.03, -0.03)]
        hl = [T([(0.055, 0.4, -0.2), (0.06, 0.27, -0.19 + z * 0.4), (0.06, 0.17, -0.27 + z), (0.06, 0.03, -0.245 + z), (0.06, 0.016, -0.21 + z)], [0.06, 0.043, 0.02, 0.018, 0.017], k=0.01) for z in (-0.03, 0.04)]
        body = body.u(union(fl[0], fl[1].flip(), hl[0], hl[1].flip()), 0.03); H, R = (0, 0.645, 0.36), (0.12, 0.35, 0)
        tail = T([(0, 0.46, -0.26), (0, 0.58, -0.36), (0, 0.69, -0.32), (0.01, 0.69, -0.22), (0.015, 0.62, -0.2)], [0.024, 0.024, 0.024, 0.02, 0.01])
    elif pose == 'sit':
        body = union(ball((0, 0.13, -0.1), (0.092, 0.1, 0.12)), ball((0, 0.26, -0.03), (0.075, 0.15, 0.085), rot=(0.3, 0, 0)), ball((0, 0.34, 0.03), (0.078, 0.11, 0.08)), T([(0, 0.38, 0.03), (0, 0.48, 0.06), (0, 0.53, 0.08)], [0.066, 0.052, 0.05]), k=0.06)
        body = body.u(both(union(T([(0.05, 0.3, 0.06), (0.052, 0.14, 0.09), (0.054, 0.025, 0.09), (0.056, 0.016, 0.125)], [0.036, 0.023, 0.019, 0.017], k=0.01), ball((0.085, 0.1, -0.05), (0.04, 0.075, 0.1)), T([(0.095, 0.03, -0.1), (0.1, 0.02, 0.02), (0.1, 0.018, 0.06)], [0.025, 0.018, 0.017]), k=0.03)), 0.025); H, R = (0, 0.56, 0.1), (0.05, -0.4, 0)
        tail = T([(0, 0.05, -0.2), (0.06, 0.022, -0.3), (0.15, 0.018, -0.3), (0.2, 0.018, -0.24)], [0.026, 0.02, 0.018, 0.009])
    else:   # asleep on its side, legs towards +x
        body = union(ball((0.0, 0.085, 0.12), (0.1, 0.088, 0.15)), ball((0.01, 0.075, -0.1), (0.08, 0.075, 0.19)), ball((0, 0.075, -0.22), (0.085, 0.075, 0.09)), T([(0, 0.08, 0.22), (0.02, 0.07, 0.34), (0.05, 0.062, 0.4)], [0.07, 0.055, 0.052]), k=0.05)
        lg = [T([(0.05, 0.09, 0.16), (0.17, 0.075, 0.2), (0.3, 0.05, 0.14), (0.36, 0.035, 0.12)], [0.045, 0.026, 0.02, 0.018]), T([(0.05, 0.03, 0.17), (0.16, 0.026, 0.25), (0.28, 0.022, 0.24), (0.35, 0.02, 0.23)], [0.03, 0.025, 0.019, 0.018]), T([(0.03, 0.09, -0.22), (0.16, 0.08, -0.17), (0.24, 0.05, -0.27), (0.38, 0.03, -0.24)], [0.06, 0.042, 0.02, 0.018]), T([(0.03, 0.035, -0.24), (0.15, 0.03, -0.27), (0.22, 0.022, -0.36), (0.36, 0.02, -0.35)], [0.035, 0.03, 0.019, 0.018])]
        body = body.u(union(*lg), 0.025); H, R = (0.075, 0.06, 0.45), (0.0, 0.75, 1.35); tail = T([(0, 0.07, -0.3), (0.05, 0.03, -0.42), (0.15, 0.018, -0.47), (0.24, 0.016, -0.44)], [0.026, 0.02, 0.018, 0.009])
    if pose != 'stand': body = body.u(tail, 0.02)
    place = lambda q: q.at(H, R); coat = body.u(place(snout), 0.03) & S(lambda P: -P[:, 1], body.lo - 1, body.hi + 1); eyes = place(both(ball((0.037, 0.018, 0.058), 0.0125)) if pose != 'sleep' else both(cap((0.028, 0.014, 0.062), (0.05, 0.02, 0.05), 0.004)))
    box = lambda P: place(S(lambda Q: (setattr(box, 'q', Q), Q[:, 2])[1], (0, 0, 0), (0, 0, 0))).f(P)
    def patch(P, kind): z = box(P); return 0 * z, np.maximum(0.7 * sstep(0.07, 0.13, box.q[:, 2]) * (np.linalg.norm(box.q[:, :2], axis=1) < 0.08), 0)
    out = [(coat.u(place(prick), 0.012), 1000, 330, COAT, patch), (place(ball((0, -0.012, 0.186), (0.015, 0.012, 0.012))), 40, 14, EYE), (eyes, 50, 0, EYE)]
    return out + ([(tail, 90, 34, COAT)] if pose == 'stand' and False else []), tail


def face():
    """head of a grown-up or a child, centre at the origin; eyes, brows and mouth are added in people.js"""
    h = union(ball((0, 0.022, -0.012), (0.17, 0.175, 0.172)), ball((0, -0.055, 0.03), (0.142, 0.122, 0.132)), both(ball((0.075, -0.05, 0.085), (0.062, 0.05, 0.055))), ball((0, -0.15, 0.09), (0.052, 0.034, 0.042)), k=0.05)
    h = h.cut(both(ball((0.068, 0.006, 0.215), (0.05, 0.04, 0.05))), 0.05).u(union(ball((0, -0.03, 0.17), (0.021, 0.018, 0.022)), cap((0, 0.02, 0.16), (0, -0.02, 0.168), 0.009), both(ball((0.017, -0.034, 0.163), (0.012, 0.011, 0.013))), k=0.012), 0.02)
    ear = both(ball((0.172, -0.01, -0.005), (0.02, 0.043, 0.032), rot=(-0.15, 0.35, 0)).cut(ball((0.19, -0.005, 0.006), (0.012, 0.026, 0.017)), 0.008))
    def patch(P, kind): d = np.linalg.norm((np.abs(P[:, :1]) * [[1, 0, 0]] + P * [[0, 1, 1]] - [[0.098, -0.05, 0.13]]) / [[0.045, 0.034, 0.06]], axis=1); return 0 * d, 0.5 * sstep(1.25, 0.2, d)
    return [(h.u(ear, 0.02), 620, 200, COAT, patch)]

def hair(kind):
    """thick straight hair: combed grooves, a fringe or a parting, ears free"""
    H = ball((0, 0.034, -0.022), (0.19, 0.185, 0.188)); face_ = ball((0, -0.085, 0.17), (0.152, 0.175, 0.16)).u(ball((0, -0.17, 0.0), (0.21, 0.14, 0.15)), 0.05)
    if kind == 'short':
        h = H.cut(face_, 0.025).u(union(*[tube([(x, 0.17, 0.06), (x * 1.25 + 0.015, 0.155, 0.15), (x * 1.35 + 0.05, 0.098, 0.178)], [0.04, 0.034, 0.012], n=8) for x in (-0.12, -0.075, -0.03, 0.015, 0.06)], k=0.012), 0.02)
        h = h.u(both(tube([(0.168, 0.06, 0.055), (0.176, 0.0, 0.05), (0.17, -0.045, 0.045)], [0.022, 0.017, 0.006], n=6)), 0.012)
        groove = lambda P: 0.0035 * np.sin(P[:, 0] * 95 + P[:, 2] * 22)
    else:
        h = H.cut(face_, 0.025).u(both(tube([(0.03, 0.18, 0.1), (0.11, 0.13, 0.142), (0.168, 0.04, 0.088), (0.182, -0.03, 0.02)], [0.02, 0.034, 0.03, 0.02], n=10)), 0.03)
        if kind == 'long': h = h.u(tube([(0, 0.05, -0.11), (0, -0.09, -0.15), (0, -0.24, -0.135), (0, -0.36, -0.12)], [0.16, 0.14, 0.125, 0.07], n=10, flat=0.42, up=(0, 0.1, 1)), 0.05)
        else: h = h.u(tube([(0, 0.04, -0.19), (0, 0.06, -0.24), (0, -0.05, -0.275), (0, -0.2, -0.245), (0, -0.28, -0.225)], [0.04, 0.042, 0.05, 0.034, 0.008], n=12), 0.02)
        groove = lambda P: 0.003 * np.sin(np.arctan2(P[:, 0], P[:, 1] + 0.12) * 42)
    return [(h.disp(groove, 0.006), 520 if kind != 'short' else 480, 170, COAT, lambda P, k: (0 * P[:, 0], 0.35 * sstep(0.12, 0.2, P[:, 1]) * (np.sin(P[:, 0] * 60 + P[:, 2] * 25) * 0.5 + 0.5)))]


SHAPES = {
    'head': face, 'hairShort': lambda: hair('short'), 'hairLong': lambda: hair('long'), 'hairTail': lambda: hair('tail'),
    'zebuStand': lambda: cow('stand'), 'zebuGraze': lambda: cow('graze'), 'zebuBody': lambda: cow('walk', legs=False), 'zebuFront': lambda: cow('walk', only='front'), 'zebuHind': lambda: cow('walk', only='hind'),
    'buffaloStand': lambda: cow('stand', buffalo=True), 'buffaloGraze': lambda: cow('graze', buffalo=True), 'buffaloSwim': lambda: cow('swim', buffalo=True),
    'dogStand': lambda: dog('stand')[0], 'dogTail': lambda: [(dog('stand')[1], 110, 40, COAT)], 'dogSit': lambda: dog('sit')[0], 'dogSleep': lambda: dog('sleep')[0],
}

def make(name):
    items = SHAPES[name](); all_ = union(*[i[0] for i in items]); res = []; small = name[:3] in ('dog', 'hea', 'hai')
    for lod in (0, 1):
        Vs, Fs, Cs, n = [], [], [], 0
        for it in items:
            sdf, tris, kind = it[0], it[1 + lod], it[3]
            if not tris: continue
            size = float((sdf.hi - sdf.lo).max()); h = min(0.011 if not small else 0.005, max(size / 34, 0.0018)); V, F = mesh_sdf(sdf, h=h, tris=tris, relax=3)
            N = grad(sdf, V, h * 0.5); N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-6); D = (0.03, 0.08, 0.18) if not small else (0.012, 0.035, 0.08)
            ao = np.mean([np.clip(_ev(all_, (V + N * d).astype(f32)) / d, 0, 1) for d in D], 0); gnd = 1 if name[:2] == 'he' or name[:2] == 'ha' else np.clip((V[:, 1] + 0.25 + N[:, 1] * 0.3) / 0.6, 0.55, 1) if not small else np.clip((V[:, 1] + 0.12 + N[:, 1] * 0.1) / 0.2, 0.6, 1)
            tone = (0.42 + 0.58 * ao) * (0.88 + 0.12 * N[:, 1]) * gnd * (0.94 + 0.12 * fbm(V, 6.0, 3)); K = np.full(len(V), kind, np.uint8); P = np.zeros(len(V))
            if len(it) > 4: m, P = it[4](V, kind); K[m > 0.5] = MUZZLE
            Vs.append(V); Fs.append(F + n); n += len(V); Cs.append(np.stack([np.clip(tone, 0, 1) * 255, np.clip(P, 0, 1) * 255, K], 1).round().astype(np.uint8))
        V, F, C = np.concatenate(Vs), np.concatenate(Fs), np.concatenate(Cs); assert len(V) < 65536
        blob = (np.round(V * 8000).astype('<i2').tobytes() + F.astype('<u2').tobytes() + C.tobytes()); res.append(f"[{len(V)}, {len(F)}, '{base64.b64encode(blob).decode()}']"); print(name, lod, len(V), len(F), len(blob), flush=True)
    return f"  {name}: [{', '.join(res)}],"

if __name__ == '__main__':
    out = os.path.join(ROOT, 'js/courses/khmer/beasts.js'); old = {}
    if os.path.exists(out): old = {l.split(':')[0].strip(): l for l in open(out, encoding='utf8').read().split('\n') if l.startswith('  ') and ':' in l}
    want = [a for a in sys.argv[1:] if a in SHAPES] or list(SHAPES)
    for n in want: old[n] = make(n)
    open(out, 'w', encoding='utf8').write("// js/courses/khmer/beasts.js — made by tools/blender/courses/khmer/animals.py, do not edit. name: [near, middle], each [corners, triangles, base64 of\n// places (int16 × 1/8000 m), triangles (uint16), tone + patch + kind (bytes)]\nexport default {\n" + '\n'.join(old[n] for n in SHAPES if n in old) + '\n};\n'); print(os.path.getsize(out))
