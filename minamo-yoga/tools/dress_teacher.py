#!/usr/bin/env python3
"""tools/dress_teacher.py <hana.vrm> <out.vrm> — 先生の 着せかえ（要 numpy, Pillow）。

元: 「VRM1_Constraint_Twist_Sample」(c) 2022 pixiv Inc.（VRM Public License 1.0・改変と 再配布 可）
- 体の テクスチャに、3D の 位置を もとに 足首までの レギンスと、T シャツの 下の タンクトップを 描く
- くつを 外して 素足に する。短パンと T シャツの 色を 変える。使わない 絵と データを 落とす
"""
import sys, io, json, struct, numpy as np
from PIL import Image, ImageFilter
src, dst = sys.argv[1:3]
b = open(src, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; J = json.loads(b[20:20+n]); B = b[20+n+8:]
CT = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}; NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}
def acc(i):
    a = J['accessors'][i]; v = J['bufferViews'][a['bufferView']]; d = CT[a['componentType']]; c = NC[a['type']]; st = v.get('byteStride') or c*np.dtype(d).itemsize
    o = v.get('byteOffset', 0)+a.get('byteOffset', 0); raw = np.frombuffer(B, np.uint8, count=st*(a['count']-1)+c*np.dtype(d).itemsize, offset=o)
    return np.stack([raw[k*st:k*st+c*np.dtype(d).itemsize] for k in range(a['count'])]).copy().view(d).reshape(a['count'], c)
mat = {m['name']: i for i, m in enumerate(J['materials'])}; tex = lambda i: J['textures'][i]['source']
def image(i): v = J['bufferViews'][J['images'][i]['bufferView']]; return Image.open(io.BytesIO(B[v.get('byteOffset', 0):][:v['byteLength']]))
body = next(p for m in J['meshes'] for p in m['primitives'] if p['material'] == mat['Body_00_SKIN'])
P, UV, I = acc(body['attributes']['POSITION']), acc(body['attributes']['TEXCOORD_0']), acc(body['indices']).reshape(-1, 3)
S = 1024; img = np.asarray(image(tex(0)).convert('RGB').resize((S, S), Image.LANCZOS)).astype(np.float32)/255
pos = np.full((S, S, 3), np.nan, np.float32)
for t in I:   # UV に 3D の 位置を 焼く
    uv = UV[t]*S; lo = np.floor(uv.min(0)-1.5).astype(int).clip(0, S-1); hi = np.ceil(uv.max(0)+1.5).astype(int).clip(0, S-1)
    xs, ys = np.meshgrid(np.arange(lo[0], hi[0]+1)+.5, np.arange(lo[1], hi[1]+1)+.5); (ax, ay), (bx, by), (cx, cy) = uv
    D = (by-cy)*(ax-cx)+(cx-bx)*(ay-cy)
    if abs(D) < 1e-9: continue
    u = ((by-cy)*(xs-cx)+(cx-bx)*(ys-cy))/D; v = ((cy-ay)*(xs-cx)+(ax-cx)*(ys-cy))/D; w = 1-u-v; m = (u > -.12) & (v > -.12) & (w > -.12)
    q = u[..., None]*P[t[0]]+v[..., None]*P[t[1]]+w[..., None]*P[t[2]]; sub = pos[lo[1]:hi[1]+1, lo[0]:hi[0]+1]; m &= np.isnan(sub[..., 0]) | ((u >= 0) & (v >= 0) & (w >= 0)); sub[m] = q[m]
ok = ~np.isnan(pos[..., 0]); X, Y, Z = np.nan_to_num(pos, nan=-9).transpose(2, 0, 1); H = P[:, 1].max()
print('height', H, 'y range', P[:, 1].min(), H, 'uv covered', ok.mean())
lum = np.clip((img.mean(-1, keepdims=True)-.9)*1.6+1, .88, 1.08); sm = lambda e0, e1, x: np.clip((x-e0)/(e1-e0), 0, 1)
hexc = lambda h: np.array([int(h[i:i+2], 16)/255 for i in (0, 2, 4)], np.float32)
ank, waist = .118, .985   # レギンスの すそと 腰（m）
leg = ok & (Y > ank) & (Y < waist) & (np.abs(X) < .30); side = np.exp(-((Z-.0)/.012)**2)*(np.abs(X) > .06)
col = hexc('3f6f74')[None, None]*(1-.10*sm(.9, .2, Y)[..., None]); col = col*(1-.16*side[..., None]); hem = (Y > ank) & (Y < ank+.018); col = np.where(hem[..., None], hexc('355f64'), col)
img = np.where(leg[..., None], np.clip(col*lum, 0, 1), img)
top = ok & (Y >= waist-.02) & (Y < 1.285) & (np.abs(X) < .165); img = np.where(top[..., None], np.clip(hexc('dfe9e1')*lum, 0, 1), img)
# UV の 島の 外へ 色を のばす（つなぎ目に 白い 線を 出さない）
fill = ok.copy()
for _ in range(14):
    acc_, cnt = np.zeros_like(img), np.zeros(fill.shape, np.float32)
    for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0), (1, 1), (-1, -1), (1, -1), (-1, 1)):
        f2 = np.roll(fill, (dy, dx), (0, 1)); acc_ += np.where(f2[..., None], np.roll(img, (dy, dx), (0, 1)), 0); cnt += f2
    m_ = ~fill & (cnt > 0); img[m_] = acc_[m_]/cnt[m_][:, None]; fill |= m_
bodyimg = Image.fromarray((img*255).astype(np.uint8))
tint = lambda i, c, k=1.: Image.fromarray((np.clip(np.asarray(image(i).convert('RGB')).astype(np.float32)/255*k*hexc(c), 0, 1)*255).astype(np.uint8))
jpg = lambda im, q=88: (lambda f: (im.save(f, 'JPEG', quality=q, optimize=True), f.getvalue())[1])(io.BytesIO())
new = {0: jpg(bodyimg, 90), 4: jpg(tint(4, 'f1ead9'))}
sh = np.asarray(image(2).convert('RGB')).astype(np.float32)/255; g = sh.mean(-1, keepdims=True); new[2] = jpg(Image.fromarray((np.clip(hexc('3a686d')*(.86+1.1*(g-np.median(g))), 0, 1)*255).astype(np.uint8)))
J['materials'][mat['Tops_01_CLOTH']]['extensions']['VRMC_materials_mtoon']['shadeColorFactor'] = [.76, .72, .74]
J['materials'][mat['Bottoms_01_CLOTH']]['extensions']['VRMC_materials_mtoon']['shadeColorFactor'] = [.62, .70, .80]
for m in J['materials']:   # 体の 法線の 絵は 小さく しか 効かないので 落とす（重さを へらす）
    if m['name'] == 'Body_00_SKIN': m.pop('normalTexture', None)
for m in J['meshes']: m['primitives'] = [p for p in m['primitives'] if p['material'] != mat['Shoes_01_CLOTH']]
J['extensions']['VRMC_vrm']['meta'].pop('thumbnailImage', None); J['extensions']['VRMC_vrm']['meta']['name'] = 'VRM1_Constraint_Twist_Sample (yoga wear edit for MINAMO YOGA)'
# ── 形の 手直し
over = {}   # accessor → 新しい 中身
prim = lambda name: next(p for m in J['meshes'] for p in m['primitives'] if p['material'] == mat[name])
skinOf = lambda name: next(n['skin'] for n in J['nodes'] if 'mesh' in n and any(p['material'] == mat[name] for p in J['meshes'][n['mesh']]['primitives']))
smooth = lambda a, b, x: (lambda t: t*t*(3-2*t))(np.clip((x-a)/(b-a), 0, 1))
bodyAcc = body['attributes']['POSITION']; shared = [p for m in J['meshes'] for p in m['primitives'] if p['attributes']['POSITION'] == bodyAcc]
idxSet = lambda p: np.unique(acc(p['indices'])); Nrm = acc(body['attributes']['NORMAL'])
def edit(name, fn):
    p = prim(name); ia = p['attributes']['POSITION']; V = over.get(ia, None); V = acc(ia) if V is None else V; k = idxSet(p); V[k] = fn(V[k], (acc(p['attributes']['NORMAL']))[k]); over[ia] = V
# シャツの 下に かくれる 体と 短パンを 少し へこませる（前屈で めりこまない）
edit('Body_00_SKIN', lambda v, nn: v - nn*(.016*smooth(.90, .95, v[:, 1])*(1-smooth(1.20, 1.25, v[:, 1]))*(np.abs(v[:, 0]) < .15))[:, None])
edit('Bottoms_01_CLOTH', lambda v, nn: v - nn*(.020*smooth(.885, .93, v[:, 1]))[:, None])
edit('Tops_01_CLOTH', lambda v, nn: v + nn*(.006*(1-smooth(.98, 1.05, v[:, 1])))[:, None])
# 髪を まとめる：長い 毛を 首の 高さまで ちぢめ、頭の 骨だけに つけて、おだんごを 足す
head = np.array([0, 1.455, -.030])
def tie(v, nn):
    v = v.copy(); x, y, z = v.T; front = z > .0; lo = np.where(front, 1.365, 1.375); low = y < lo+.05
    yy = np.where(low, lo+.05-(.05+np.where(front, .012, .0))*(1-np.exp(-(lo+.05-y)/.09)), y); t = smooth(lo+.06, lo-.02, y)
    v[:, 1] = yy; lim = lambda a, m: m*np.tanh(np.abs(a)/m)*np.sign(a); X2 = np.where(front, lim(x, .092), lim(x, .098)*(1-.16*t)); Z2 = np.where(front, .012+lim(z-.012, .030), -.045+lim(z+.045, .052))
    v[:, 0] = x*(1-t)+X2*t; v[:, 2] = z*(1-t)+Z2*t; return v
edit('HairBack_00_HAIR', tie); edit('Hair_00_HAIR', tie)
def headOnly(name):
    p = prim(name); sk = J['skins'][skinOf(name)]; hi = sk['joints'].index(J['extensions']['VRMC_vrm']['humanoid']['humanBones']['head']['node']); k = idxSet(p); at = p['attributes']
    for key, val in (('JOINTS_0', [hi, 0, 0, 0]), ('WEIGHTS_0', [1, 0, 0, 0])): A = over.get(at[key]); A = acc(at[key]) if A is None else A; A[k] = val; over[at[key]] = A
    return hi
headOnly('HairBack_00_HAIR'); hj = headOnly('Hair_00_HAIR')
hp = prim('Hair_00_HAIR'); hv = over[hp['attributes']['POSITION']]; C = np.array([0, 1.545, -.128]); ax = C-head; ax /= np.linalg.norm(ax); e1 = np.array([1., 0, 0]); e2 = np.cross(ax, e1); nu, nv = 40, 14; vs, ns, us = [], [], []
for iv in range(nv+1):
    for iu in range(nu+1):
        th = iu/nu*2*np.pi; ph = iv/nv*np.pi*.94+.03; tw = th+ph*2.3; R = .052*(1+.035*np.cos(tw*4)); d = np.sin(ph)*(np.cos(th)*e1+np.sin(th)*e2)*R*1.12+np.cos(ph)*ax*R*.86; vs.append(C+d); ns.append(d/np.linalg.norm(d)); us.append([.10+.30*abs(((tw/(2*np.pi)*3) % 1)*2-1), .28+.34*iv/nv])
tri = [[a, a+1, a+nu+2, a, a+nu+2, a+nu+1] for iv in range(nv) for iu in range(nu) for a in [iv*(nu+1)+iu]]; base = len(hv)
if np.dot(np.cross(vs[tri[40][1]]-vs[tri[40][0]], vs[tri[40][2]]-vs[tri[40][0]]), ns[tri[40][0]]) < 0: tri = [[t[0], t[2], t[1], t[3], t[5], t[4]] for t in tri]
at = hp['attributes']; ap = lambda k, x: over.__setitem__(at[k], np.concatenate([over.get(at[k]) if over.get(at[k]) is not None else acc(at[k]), np.asarray(x)]).astype((over.get(at[k]) if over.get(at[k]) is not None else acc(at[k])).dtype)); nb = len(vs)
ap('POSITION', vs); ap('NORMAL', ns); ap('TEXCOORD_0', us); ap('JOINTS_0', [[hj, 0, 0, 0]]*nb); ap('WEIGHTS_0', [[1, 0, 0, 0]]*nb)
if 'TANGENT' in at: at.pop('TANGENT')
over[hp['indices']] = np.concatenate([acc(hp['indices']).ravel(), np.array(tri).ravel()+base]).reshape(-1, 1)
# 髪の ばねは もう いらない。胸の ばねも 切って、服の ばねだけ 残す
sb = J['extensions']['VRMC_springBone']; nm = lambda s: J['nodes'][s['joints'][0]['node']]['name']; print([nm(s) for s in sb['springs']]); sb['springs'] = [s for s in sb['springs'] if 'Hair' not in nm(s) and 'Bust' not in nm(s)]
# ── つかう ものだけで 書き直す
usedI = set()
def walk(o, f):
    if isinstance(o, dict):
        for k, v in o.items():
            f(k, v, o); walk(v, f)
    elif isinstance(o, list):
        for v in o: walk(v, f)
texUsed = set(); shoe = mat['Shoes_01_CLOTH']
walk([m for i, m in enumerate(J['materials']) if i != shoe], lambda k, v, o: texUsed.add(v['index']) if k.endswith('Texture') and isinstance(v, dict) and 'index' in v else None)
one = jpg(Image.new('RGB', (4, 4), 'white')); usedI = {tex(t) for t in texUsed}; accUsed = set()
for m in J['meshes']:
    for p in m['primitives']:
        accUsed |= set(p['attributes'].values()) | {p['indices']}
        for t in p.get('targets', []): accUsed |= set(t.values())
for s in J['skins']: accUsed.add(s['inverseBindMatrices'])
amap, out, views, accs = {}, bytearray(), [], []
def view(data, **kw):
    while len(out) % 4: out.append(0)
    views.append({'buffer': 0, 'byteOffset': len(out), 'byteLength': len(data), **kw}); out.extend(data); return len(views)-1
for i in sorted(accUsed):
    a = dict(J['accessors'][i])
    if 'sparse' in a:
        s = json.loads(json.dumps(a['sparse']))
        for k in ('indices', 'values'):
            v = J['bufferViews'][s[k]['bufferView']]; s[k]['bufferView'] = view(B[v.get('byteOffset', 0):][:v['byteLength']])
        a['sparse'] = s
    if 'bufferView' in a:
        A = over.get(i); A = acc(i) if A is None else A
        if i in over:
            a['count'] = len(A)
            if 'min' in a: a['min'], a['max'] = A.min(0).tolist(), A.max(0).tolist()
            if a['type'] == 'SCALAR': A = A.astype(np.uint32); a['componentType'] = 5125
        a['bufferView'] = view(A.tobytes()); a.pop('byteOffset', None)
    amap[i] = len(accs); accs.append(a)
for m in J['meshes']:
    for p in m['primitives']:
        p['attributes'] = {k: amap[v] for k, v in p['attributes'].items()}; p['indices'] = amap[p['indices']]
        if 'targets' in p: p['targets'] = [{k: amap[v] for k, v in t.items()} for t in p['targets']]
for s in J['skins']: s['inverseBindMatrices'] = amap[s['inverseBindMatrices']]
for i, im in enumerate(J['images']):
    v = J['bufferViews'][im['bufferView']]; raw = B[v.get('byteOffset', 0):][:v['byteLength']]
    if i in new: raw = new[i]; im['mimeType'] = 'image/jpeg'
    elif i not in usedI: raw = one; im['mimeType'] = 'image/jpeg'
    im['bufferView'] = view(raw)
J['accessors'], J['bufferViews'] = accs, views; J['buffers'] = [{'byteLength': len(out)}]
js = json.dumps(J, ensure_ascii=False, separators=(',', ':')).encode(); js += b' '*(-len(js) % 4); out += b'\0'*(-len(out) % 4)
open(dst, 'wb').write(struct.pack('<III', 0x46546C67, 2, 28+len(js)+len(out))+struct.pack('<II', len(js), 0x4E4F534A)+js+struct.pack('<II', len(out), 0x004E4942)+bytes(out))
print('wrote', dst, 28+len(js)+len(out)); bodyimg.save('/tmp/w/body.png')
