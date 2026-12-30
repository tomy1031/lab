"""VRoid の CC0 モデルを よむ（顔・髪・手・服の 形）"""
import sys, json, struct, io, math, numpy as np; from PIL import Image
SRC = sys.argv[1]
CT = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}; NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}
BONES = 'hips spine chest upperChest neck head leftEye rightEye leftShoulder leftUpperArm leftLowerArm leftHand rightShoulder rightUpperArm rightLowerArm rightHand leftUpperLeg leftLowerLeg leftFoot rightUpperLeg rightLowerLeg rightFoot'.split(); BI = {b: i for i, b in enumerate(BONES)}
PARENT = dict(spine='hips', chest='spine', upperChest='chest', neck='upperChest', head='neck', leftEye='head', rightEye='head', leftShoulder='upperChest', leftUpperArm='leftShoulder', leftLowerArm='leftUpperArm', leftHand='leftLowerArm', rightShoulder='upperChest', rightUpperArm='rightShoulder', rightLowerArm='rightUpperArm', rightHand='rightLowerArm', leftUpperLeg='hips', leftLowerLeg='leftUpperLeg', leftFoot='leftLowerLeg', rightUpperLeg='hips', rightLowerLeg='rightUpperLeg', rightFoot='rightLowerLeg')
def hexc(h, k=.86):
    c = np.array([int(h[i:i+2], 16)/255 for i in (0, 2, 4)], np.float32); l = c@np.array([.3, .6, .1], np.float32); return l+(c-l)*k
class VRM:
    def __init__(s, f):
        b = open(f'{SRC}/{f}.vrm', 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; s.J = J = json.loads(b[20:20+n]); s.B = b[20+n+8:]; s.fem = J['materials'][0]['name'].startswith('F'); N = J['nodes']; par = {c: i for i, nd in enumerate(N) for c in nd.get('children', [])}
        s.wp = np.zeros((len(N), 3)); 
        def go(i, p):
            s.wp[i] = p+np.array(N[i].get('translation', [0, 0, 0])); [go(c, s.wp[i]) for c in N[i].get('children', [])]
        for i in range(len(N)):
            if i not in par: go(i, np.zeros(3))
        hb = {h['node']: h['bone'] for h in J['extensions']['VRM']['humanoid']['humanBones']}; s.hb = hb; s.map = {}
        for i in range(len(N)):
            k = i
            while k is not None and hb.get(k) not in BI: k = par.get(k)
            s.map[i] = BI[hb[k]] if k is not None else 0
        s.pos = {b: s.wp[i]*[-1, 1, -1] for i, b in hb.items() if b in BI}; s.par = par
        s.vp = {m['name']: m['vectorProperties'] for m in J['extensions']['VRM']['materialProperties']}
    def raw(s, i):
        a = s.J['accessors'][i]; d = CT[a['componentType']]; c = NC[a['type']]; r = np.zeros((a['count'], c), d)
        if 'bufferView' in a:
            v = s.J['bufferViews'][a['bufferView']]; o = v.get('byteOffset', 0)+a.get('byteOffset', 0); r = np.frombuffer(s.B, d, a['count']*c, o).reshape(-1, c).copy()
        if 'sparse' in a:
            q = a['sparse']; iv = s.J['bufferViews'][q['indices']['bufferView']]; vv = s.J['bufferViews'][q['values']['bufferView']]; ix = np.frombuffer(s.B, CT[q['indices']['componentType']], q['count'], iv.get('byteOffset', 0)+q['indices'].get('byteOffset', 0)); r[ix] = np.frombuffer(s.B, d, q['count']*c, vv.get('byteOffset', 0)+q['values'].get('byteOffset', 0)).reshape(-1, c)
        return r
    def image(s, mi):
        t = s.J['materials'][mi].get('pbrMetallicRoughness', {}).get('baseColorTexture'); im = s.J['images'][s.J['textures'][t['index']]['source']]; v = s.J['bufferViews'][im['bufferView']]; a = Image.open(io.BytesIO(s.B[v.get('byteOffset', 0):][:v['byteLength']])).convert('RGBA'); c = s.vp.get(s.J['materials'][mi]['name'], {}).get('_Color', [1, 1, 1, 1]); x = np.asarray(a).astype(np.float32)/255; x[..., :3] *= np.array(c[:3]); return x
    def prim(s, mesh):
        """→ 頂点の 配列と [(材料名, 三角形)]"""
        mi, m = next((i, m) for i, m in enumerate(s.J['meshes']) if m['name'].startswith(mesh)); sk = s.J['skins'][next(n['skin'] for n in s.J['nodes'] if n.get('mesh') == mi)]['joints']; A = m['primitives'][0]['attributes']; P = s.raw(A['POSITION']).astype(np.float64); Nn = s.raw(A['NORMAL']); U = s.raw(A['TEXCOORD_0']); Jn = s.raw(A['JOINTS_0']); W = s.raw(A['WEIGHTS_0']).astype(np.float64)
        jm = np.array([s.map[j] for j in sk]); full = np.zeros((len(P), len(BONES))); np.add.at(full, (np.arange(len(P))[:, None], jm[Jn]), W); full /= full.sum(1, keepdims=True)+1e-9
        if mesh == 'Body': P = s.curl(P, Jn, W, sk)
        fl = np.array([-1, 1, -1]); T = {}
        for p in m['primitives']: T.setdefault(p['material'], []).append(s.raw(p['indices']).reshape(-1, 3).astype(int))
        tg = m['primitives'][0].get('targets', []); return P*fl, Nn*fl, U, full, {k: np.concatenate(v) for k, v in T.items()}, tg
    def curl(s, P, Jn, W, sk):   # 指を 自然に 少し まげる
        N = s.J['nodes']; M = {}
        for i in range(len(N)): 
            b = s.hb.get(i, ''); M[i] = np.eye(4)
            if any(k in b for k in ('Index', 'Middle', 'Ring', 'Little')): 
                a = .36+.10*('Little' in b)+.05*('Ring' in b); sg = 1 if s.wp[i][0] > 0 else -1; c, q = math.cos(-sg*a), math.sin(-sg*a); R = np.eye(4); R[:2, :2] = [[c, -q], [q, c]]; t = np.eye(4); t[:3, 3] = s.wp[i]; ti = np.eye(4); ti[:3, 3] = -s.wp[i]; M[i] = t@R@ti
        def world(i): p = s.par.get(i); return M[i] if p is None else world(p)@M[i]
        ms = np.array([world(j) for j in sk]); H = np.c_[P, np.ones(len(P))]; return np.einsum('ij,ijkl,il->ik', W/W.sum(1, keepdims=True), ms[Jn], H)[:, :3]
