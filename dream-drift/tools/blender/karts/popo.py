"""popo — "Acorn": a hollowed, varnished acorn that runs by clockwork. Behind: the scaly cap with the turning key, two big leaves for wings,
berries for lamps; it rolls on slices of a branch.
    python tools/blender/karts/popo.py"""
from lib import *
from lib_parts import *
from lib_paint import dist_poly, noise3, smooth

NUT, LEAF, BARK, PALE, BERRY = '#ffc21a', '#74c83a', '#6e4a2e', '#f6d79c', '#ff2f3c'
k = Kart('popo')
nut, gold, dark = M('enamel', NUT), M('gold'), M('dark'); bark, pale = M('wood', BARK, tex=False), M('wood', PALE, tex=False)
FW, RW = (.665, .345, .76), (.700, .405, -.66)

# ---- the nut: lies on its side, the point is the nose
ST = [(-.80, .635, .50, .37, .33, 2.1, 2.1), (-.40, .635, .555, .40, .35, 2.1, 2.1), (.10, .625, .545, .39, .34, 2.1, 2.1), (.55, .605, .43, .32, .28, 2.1, 2.1), (.86, .60, .26, .21, .18, 2, 2), (1.02, .61, .11, .095, .085, 2, 2)]
body = loft(ST, nut, n=32, rows=12, cap=(0, .06), cap_rings=2); shell = bvh(body)
c = plate([(x, z - .06) for x, z in superring(.40, .50, .47, 2.5, 2.5, 28)], 1.0, M('dark', '#4a2c18'), 0); move(c, rot=(90, 0, 0)); move(c, (0, .96, 0)); cut(body, c); drop_faces(body, lambda c, n: c.y < .36 and n.y < -.8 or c.z < -.77)
k.add(body, 'nut', sym=True, far=.45, angle=50, density=1.15)
k.add(tube(project(shell, [(x, 1.6, z - .06) for x, z in superring(.415, .515, .485, 2.5, 2.5, 24)], (0, -1, 0), .006), .040, pale, n=7, closed=True), 'lip', far=.35)
k.add(lathe([(0, .050), (.06, .034), (.12, .022), (.135, 0)], M('wood', '#7a4a22', tex=False), 9, axis='z'), 'tip', at=(0, .612, 1.05), rot=(-10, 0, 0), far=.5)
k.add(rbox((.72, .04, .86), M('dark', '#5a3820'), 0, at=(0, .44, -.06)), 'floor', far=1)

# ---- the cap: rows of scales round a dome, a fat woolly brim; in the middle the key
CY, CZ, RX, RY, DEP = .665, -.760, .640, .570, .400; browns = [M('wood', q, tex=False) for q in ('#d98c34', '#eda746', '#bd7226')]
cap = move(ball(1, M('wood', '#7a4a22', tex=False), seg=20, rings=12), rot=(90, 0, 0), scale=1); move(cap, (0, CY, CZ), (0, 0, 0), (RX * .965, RY * .965, DEP * .95)); drop_faces(cap, lambda c, n: c.z > CZ + .02); out = [cap]
for j in range(5):
    e = rad(10 + 15.5 * j); m_ = [17, 17, 15, 12, 8][j]
    for i in range(m_):
        a = 2 * math.pi * (i + .5 * (j % 2)) / m_; w = 2 * math.pi * .60 * math.cos(e) / m_ * 1.24
        s = lens((w, .050, .232), browns[(i * 7 + j * 3) % 3], 6); move(s, rot=(-90, 0, 0)); move(s, rot=(-10, 0, 0))       # lies on the dome like a tile, its tip lifted
        n = V((math.cos(a) * math.cos(e) / RX, math.sin(a) * math.cos(e) / RY, -math.sin(e) / DEP)).normalized(); u = V((0, 0, -1)); t = (u - n * u.dot(n)).normalized(); r = t.cross(n)
        q = Matrix((r, t, n)).transposed().to_4x4(); q.translation = V((math.cos(a) * math.cos(e) * RX, CY + math.sin(a) * math.cos(e) * RY, CZ - math.sin(e) * DEP)); s.data.transform(q); out.append(s)
k.add(out, 'cap', far=.30, angle=180)
k.add(tube([(RX * 1.0 * math.cos(a), CY + RY * 1.0 * math.sin(a), CZ + .01) for a in np.linspace(0, 2 * math.pi, 26, endpoint=False)], .068, M('cloth', '#ffd83a', tex=False), n=7, closed=True), 'brim', far=.4)
KZ = CZ - DEP - .075; k.bone('key', (0, CY, KZ)); k.info['spin'] = {'key': ['z', .09]}; k.info['live'] = {'leafL': ['flap', 1, .60], 'leafR': ['flap', -1, .60]}
k.add([wind_up_key(.335, gold, .14)], 'key', at=(0, CY, KZ), bone='key', far=.5, ao='self')
k.add(lathe([(-.09, .10), (-.03, .098), (.0, .075), (.01, .045)], gold, 14, axis='z'), 'keyhole', at=(0, CY, CZ - DEP - .015), rot=(0, 180, 0), far=.5)

# ---- leaves
def leaf(L, W, lift=.10, curl=.10, n=11):
    """an oak leaf along +z from its stalk at the origin, a little hollow, its tip bent up"""
    vs, uv = [], []
    for j in range(n):
        t = j / (n - 1); w = W * (math.sin(math.pi * min(1, t * .97 + .03) ** .75) ** .8 * (1 + .17 * math.cos(t * 7 * math.pi)) + .012)
        for i in range(5):
            u = (i - 2) / 2; vs.append((u * w, lift * t * t * L * 2 + abs(u) ** 1.6 * w * .26 - math.sin(t * math.pi) * curl * .3, t * L)); uv.append((u * w, t * L))
    o = ob(vs, [(j * 5 + i, j * 5 + i + 1, (j + 1) * 5 + i + 1, (j + 1) * 5 + i) for j in range(n - 1) for i in range(4)][::1], M('leaf', LEAF, tex=True, coat=.35, rough=.5)); l = o.data.uv_layers.new(name='UVMap')
    for q in o.data.loops: l.data[q.index].uv = uv[q.vertex_index]
    for f in o.data.polygons:
        if f.normal.y < 0: f.flip()
    o['uv'] = 'own'; solidify(o, .020, 0); return join([o, tube([(0, .012, -.10), (0, .004, .10), (0, lift * .5 * L, L * .5)], [.026, .020, .008], M('leaf', '#4c9a2c', tex=False), n=5, caps=False)])
for nm, sx in (('L', 1), ('R', -1)): k.bone(f'leaf{nm}', (sx * .50, .80, -.24))
def wings(name, L, W, m, bones, **kw): k.add(leaf(L, W, **kw), name, copies=[(m, bones[0]), (Matrix.Diagonal((-1, 1, 1, 1)) @ m, bones[1])], far=.5, angle=70, density=.75)
mm = lambda at, yaw, pitch, roll: Matrix.Translation(at) @ Matrix.Rotation(rad(yaw), 4, 'Y') @ Matrix.Rotation(rad(pitch), 4, 'X') @ Matrix.Rotation(rad(roll), 4, 'Z')
wings('leafR', 1.02, .265, mm((.47, .80, -.22), 152, -15, 26), ('leafL', 'leafR'), lift=.09)
wings('leafF', .62, .170, mm((.44, .72, .52), 62, -10, 0), ('root', 'root'), lift=-.10, curl=.0)

# ---- wheels: slices of a branch, bark outside, rings inside; pegs show how they turn
def slice_(R, W, seg=20):
    rng = np.random.default_rng(int(R * 1000)); h = W / 2; bk = M('wood', BARK); f = M('wood', '#eabf7c')
    o = lathe([(-h, R * .80), (-h * .96, R * .93), (-h * .55, R * 1.0), (h * .55, R * 1.0), (h * .90, R * .95), (h * .92, R * .87)], bk, seg)
    for v in o.data.vertices:
        r = math.hypot(v.co.y, v.co.z)
        if r > R * .9: q = 1 - rng.uniform(0, .030); v.co.y *= q; v.co.z *= q
    face = lathe([(h * .92, R * .875), (h * .985, R * .84), (h * .985, R * .30), (h * .985, 0)], f, seg); back = lathe([(-h, 0), (-h, R * .80)], M('dark', '#6d4a2c'), seg)
    pegs = [move(lathe([(h * .98, .026), (h * .98 + .020, .022), (h * .98 + .024, 0)], M('wood', '#7a4a22', tex=False), 7), (0, R * .56, 0)) for _ in range(4)]
    for i, q in enumerate(pegs): move(q, rot=(90 * i + 20, 0, 0))
    hub = [lathe([(h * .97, R * .27), (h + .035, R * .25), (h + .062, R * .12), (h + .066, 0)], browns[0], 12), lathe([(h + .055, .030), (h + .095, .024), (h + .105, 0)], gold, 8)]
    return join([o, face, back] + pegs + hub)
k.wheel('F', [(slice_(.345, .25), dict(name='tyreF', far=.3, density=.9))], FW, .345, .25); k.wheel('R', [(slice_(.405, .32), dict(name='tyreR', far=.3, density=.9))], RW, .405, .32)
k.suspension('F', (.26, .36, .74), r=.028, arm_mat=bark); k.suspension('R', (.30, .42, -.66), r=.030, arm_mat=bark)

# ---- berries behind, twigs for pipes
gl = M('leaf', '#4c9a2c', tex=False)
def berry(r, at): return [ball(r, M('tail', BERRY), at, 12, 8), lathe([(r * .93, r * .20), (r * 1.03, 0)], M('dark', '#3a1410'), 6, axis='z')]
bl_ = []
for r, at in ((.088, (0, 0, .03)), (.060, (.105, .062, .0)), (.052, (.085, -.070, .0))):
    b = berry(r, (0, 0, 0)); bl_ += [move(q, at) for q in b]
for a in (25, 140, 255): q = lens((.10, .02, .20), gl, 6); move(q, (0, 0, .115), (0, 0, 0)); move(q, rot=(90, 0, 0)); move(q, rot=(0, 0, a)); move(q, (.03, 0, -.035)); bl_.append(q)
k.add(bl_, 'taillamp', at=(.415, .455, CZ - .30), rot=(6, 180, 0), mirror=True, far=.4)
pp, m, d = exhaust([(.17, .36, -.70), (.18, .30, -.95), (.20, .27, -1.12), (.225, .275, -1.28)], [.050, .058, .062, .064], bark, pale, flare=1.12, n=9, seg=7, tip_len=.10, bore=.18)
k.add([pp, tube([(.185, .30, -1.0), (.255, .33, -1.08), (.285, .36, -1.10)], [.026, .020, .016], bark, n=5), move(lens((.075, .015, .13), gl, 6), (.30, .385, -1.12), (-50, 30, 0))], 'twig', mirror=True, far=.4)
k.empty('exhaust.L', m, r=.075); k.empty('exhaust.R', (-m[0], m[1], m[2]), r=.075)

# ---- the front: little acorn cups that glow, a bent twig for a bumper
hl = [lathe([(-.085, 0), (-.075, .055), (-.030, .105), (.016, .118), (.022, .098), (.0, .090)], browns[0], 14, axis='z'), ball(.092, M('head', '#fff0b8'), (0, 0, .022), 14, 9)] + [move(lens((.075, .020, .075), browns[1 + i % 2], 5), (.099 * math.cos(q), .099 * math.sin(q), -.030), (90, 0, 0)) for i, q in enumerate(np.linspace(0, 2 * math.pi, 9, endpoint=False))]
k.add(hl, 'headlamp', at=(.265, .775, .770), rot=(-8, 8, 0), mirror=True, far=.35, angle=180)
k.add([tube([(-.50, .335, 1.02), (-.30, .29, 1.16), (0, .275, 1.21), (.30, .29, 1.16), (.50, .345, 1.02)], [.030, .042, .046, .042, .028], bark, n=7, seg=10), tube([(.16, .285, 1.19), (.20, .37, 1.22), (.19, .42, 1.23)], [.022, .017, .012], bark, n=5), move(lens((.065, .014, .12), gl, 6), (.185, .46, 1.23), (-70, 20, 0)), tube([(-.14, .29, 1.16), (-.10, .38, .90)], .026, bark, n=5), tube([(.14, .29, 1.16), (.10, .38, .90)], .026, bark, n=5)], 'bumperF', far=.4)

# ---- a ladybird on the brim, a wooden sign, his place
lb = [move(ball(.062, M('enamel', '#ff3428', tex=False), seg=10, rings=6), (0, 0, 0), (0, 0, 0), (.88, .70, 1.05)), ball(.034, M('enamel', '#1b1720', tex=False), (0, .004, -.062), 8, 5)] + [ball(.013, M('enamel', '#1b1720', tex=False), p, 5, 4) for p in ((.022, .038, .012), (-.022, .038, .012), (.034, .022, -.026), (-.034, .022, -.026), (0, .030, .045))]
k.add(lb, 'ladybird', at=(.29, CY + RY * .885 + .062, CZ + .0), rot=(10, 28, -26), far=.4)
fpl, face = number_plate(.21, .13, M('wood', '#7a4a22', tex=False), PALE); k.add(fpl, 'signF', at=(0, .285, -1.115), far=0); k.add(face, 'sign', at=(0, .285, -1.115), far=0, density=1.2)
k.add([pillow((.50, .17, .44), M('cloth', '#9ddb62', tex=False), at=(0, .645, -.12), puff=1.2, n=2), pillow((.52, .30, .13), M('cloth', '#9ddb62', tex=False), at=(0, .80, -.40), rot=(-16, 0, 0), puff=1.2, n=2)], 'cushion', far=.3)
wd = M('wood', '#7a4a22', tex=False); k.steer(steering_wheel(.165, wd, bark, gold, spokes=(90, 210, 330), seg=16, thick=.024), (0, .955, .250), .165, 38)
k.seat((0, .610, -.27), -.2, (.12, .55, .30), .46)
disc = [(x, y) for x, y in superring(.115, .115, .115, 2, 2, 20)]
for s in (1, -1): k.add(sticker(shell, (s * .5, .63, .22), (-s, 0, 0), (0, 1, 0), disc, M('enamel', '#fff6dc'), rings=1), f'number{"LR"[s < 0]}', far=0, density=1.4)


def clock(p, m, x, y, r):
    """the emblem: a dandelion clock"""
    p.fill(m, '#4f9d3a', 1, np.hypot(x, y) - r * .90); p.fill(m, '#ffffff', 1, np.abs(np.hypot(x, y) - r * .80) - r * .025)
    x0, y0 = 0, r * .16; q = np.hypot(x - x0, y - y0); a = np.arctan2(y - y0, x - x0); n = 13; f = np.abs((a / (2 * math.pi) * n) % 1 - .5) * 2 * math.pi / n * q
    p.fill(m, '#ffffff', 1, q - r * (.44 + .035 * np.cos(a * n))); p.fill(m & (q < r * .36) & (q > r * .10), '#4f9d3a', .8, f - r * .016); p.fill(m, '#ffffff', 1, np.maximum(np.abs(x + .12 * (y + r * .3)) - r * .028, np.maximum(y - y0, -r * .68 - y)))


def paint(p):
    b = p.on('nut'); a = np.arctan2(p.x, p.y - .62)
    n = noise3(np.c_[a * .45, a * 0, p.z * .06], .022, 3)                                       # the grain runs from the cap to the point
    p.fill(b, '#ffdf6e', .7 * smooth(.35, 1.0, p.z)); p.fill(b, '#e8941a', .8 * smooth(-.15, -.75, p.z)); p.fill(b, '#d07a1c', .8 * smooth(.50, .34, p.y))
    g = b * smooth(1.02, .6, p.z); p.fill(b, '#e08a16', .55 * g * np.clip((n - .55) * 5, 0, 1)); p.fill(b, '#ffe48a', .45 * g * np.clip((.42 - n) * 5, 0, 1)); p.h += g * n * .0010
    for nm in ('leafR', 'leafF'):
        m = p.on(nm) & p.kind('leaf'); u, v = np.abs(p.uv[:, 0]), p.uv[:, 1]; t = (v - u * .85) / (.105 if nm == 'leafR' else .080); e = np.abs(t % 1 - .5) * (.105 if nm == 'leafR' else .080) * .76
        w = (.265 if nm == 'leafR' else .170); p.fill(m, '#a8e25a', .55 * np.clip(u / w, 0, 1)); p.fill(m, '#4fa62f', .75 * np.exp(-(u / (w * .22)) ** 2)); p.fill(m & (u > .004), '#d8f59a', .9, e - .0035); p.h -= m * .006 * np.exp(-(e / .012) ** 2); p.fill(m, '#e6fab4', 1, u - .006)
    for ax, w, R in (('F', FW, .345), ('R', RW, .405)):
        m = p.on(f'tyre{ax}'); y, z = p.y - w[1], p.z - w[2]; r = np.hypot(y, z); th = np.arctan2(z, y); f = m & p.color_is('#eabf7c'); q = noise3(np.c_[y, z, y * 0], .16, 8); rr = r + (q - .5) * .030
        p.fill(f, '#b9793a', .85, np.abs((rr / .034) % 1 - .5) * .034 - .0042); p.fill(f, '#d9a45c', .55 * np.clip((r - R * .62) / (R * .2), 0, 1)); p.fill(f, '#9a6230', .9, R * .815 - r)
        for a0, l in ((.7, .50), (2.6, .34), (4.4, .42)): d = np.abs((th - a0 - .10 * np.sin(r * 40) + math.pi) % (2 * math.pi) - math.pi) * r; p.fill(f & (r > R * (.86 - l)), '#4a2c18', 1, d - .010 * np.clip((r / R - .86 + l) / l, 0, 1)); p.h -= f * (d < .010) * (r > R * (.86 - l)) * .008
        bk = m & p.color_is(BARK); g = noise3(np.c_[th * R * 1.0, p.x * .30, r * 0], .035, 5); p.fill(bk, '#8d6440', np.clip((g - .5) * 4, 0, 1)); p.fill(bk, '#2e1c12', np.clip((.46 - g) * 5, 0, .9)); p.h += bk * g * .018
    for q in ('numberL', 'numberR'): clock(p, p.on(q), p.uv[:, 0], p.uv[:, 1], .115)
    p.number('sign', 'PO!', '#5e3f28', 'round'); m = p.on('sign') & p.kind('enamel'); g = noise3(p.P * np.array([.2, 2, 1]), .03, 6); p.rgb *= (1 - .25 * m * np.clip((g - .5) * 3, 0, 1))[:, None]


if __name__ == '__main__': k.build(paint)
