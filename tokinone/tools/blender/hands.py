"""プレイヤーの 手（ひらいた 形と にぎった 形）を 書き出す。  python hands.py <vroid/beta> <assets>"""
import sys, os, json, numpy as np; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from vroid import VRM, BI; OUT = sys.argv[2]; HM = 'HairSample_Male'
def hands():   # プレイヤーの 手：ひらいた 形と にぎった 形（同じ 頂点）
    import math as m_; v = VRM(HM); out = {}
    P0 = {}
    for nm, amp in (('open', .16), ('grip', 1.22)):
        orig = VRM.curl
        def curl(s, P, Jn, W, sk, amp=amp):
            N = s.J['nodes']; M = {}
            for i in range(len(N)):
                b = s.hb.get(i, ''); M[i] = np.eye(4); f = any(k in b for k in ('Index', 'Middle', 'Ring', 'Little')); th = 'Thumb' in b
                if f or th:
                    sg = 1 if s.wp[i][0] > 0 else -1; t = np.eye(4); t[:3, 3] = s.wp[i]; ti = np.eye(4); ti[:3, 3] = -s.wp[i]; R = np.eye(4)
                    if f: a = amp*(1.05 if 'Distal' not in b else .8); c, q = m_.cos(-sg*a), m_.sin(-sg*a); R[:2, :2] = [[c, -q], [q, c]]
                    else: a = amp*.42; c, q = m_.cos(sg*a), m_.sin(sg*a); R[0, 0] = c; R[0, 2] = q; R[2, 0] = -q; R[2, 2] = c; a2 = amp*.35; c, q = m_.cos(-sg*a2), m_.sin(-sg*a2); R2 = np.eye(4); R2[:2, :2] = [[c, -q], [q, c]]; R = R2@R
                    M[i] = t@R@ti
            def world(i): p = s.par.get(i); return M[i] if p is None else world(p)@M[i]
            ms = np.array([world(j) for j in sk]); H = np.c_[P, np.ones(len(P))]; return np.einsum('ij,ijkl,il->ik', W/W.sum(1, keepdims=True), ms[Jn], H)[:, :3]
        VRM.curl = curl; P, N, U, W, T, _ = v.prim('Body'); VRM.curl = orig; F = np.concatenate([F for mi, F in T.items() if 'Body' in v.J['materials'][mi]['name']]); w = v.pos['leftHand']; F = F[(P[F][:, :, 0].min(1) > w[0]-.012) & (W[F][:, :, BI['leftHand']].min(1) > .3)] if nm == 'open' else P0['F']; P0['F'] = F; i = np.unique(F); r = np.full(len(P), -1); r[i] = np.arange(len(i)); Q = P[i]-w; f2 = r[F]
        n = np.zeros_like(Q); fn = np.cross(Q[f2[:, 1]]-Q[f2[:, 0]], Q[f2[:, 2]]-Q[f2[:, 0]]); [np.add.at(n, f2[:, k], fn) for k in range(3)]; n /= np.linalg.norm(n, axis=1, keepdims=True)+1e-9; out[nm] = [round(float(x), 4) for x in Q.ravel()]; out[nm+'N'] = [round(float(x), 2) for x in n.ravel()]
    out['F'] = f2.ravel().tolist(); json.dump(out, open(f'{OUT}/char/hands.json', 'w'), separators=(',', ':')); print('HANDS', len(i), len(f2))
hands()
