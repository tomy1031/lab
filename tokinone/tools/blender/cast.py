"""登場人物の 服の デザイン。people.py から よむ"""
import numpy as np; from people import *
from cloth import *
# ── 上着の 絵
def blouse(sl, body=None, cuff=None, cuffm='wave', cm='3a6ea8', yoke=None, neck=None, vest=None, collar=None, arm=None, sleeve_stripe=None, skinline=None):
    """女の人の 上着：ブラウス＋胴着（編みひも・ししゅう）"""
    def f(X, g):
        K.AA[0] = .0008; c = np.where(g.slv[..., None], cut(None, hx(sl), g.sh), cut(None, hx(body or sl), g.sh)).astype(np.float32)
        if cuff: a, b = X.wr-.034, X.wr+.004; c = border(c, np.where(g.slv, g.ax, -9), a, b, g.phi, cuff, cuffm, cm, p=.026, edge='e8c878', sh=g.sh)
        if arm: c = border(c, np.where(g.slv, g.ax, -9), X.sh+.045, X.sh+.068, g.phi, sl, arm, cm, p=.022, sh=g.sh)
        if collar: c = border(c, np.where(g.tor, g.y, -9), X.ny-.004, X.ny+.05, g.s*.6, collar, 'wave', cm, p=.022, edge='e8c878', sh=g.sh)
        if vest: c = bodice(X, g, c, **vest)
        return c*g.w[..., None]
    return f
def bodice(X, g, c, col, top=.60, dip=.09, back=.70, strap=None, lace='e8c878', inner='f3ead8', edge='c79a4c', motifc=None, kind='vine', leath=0, gap=.017):
    H = X.ny-X.yW; ax = g.ax; fr = ss(-.02, .03, g.z); tl = (top+.045*np.exp(-((ax-.052)/.026)**2)-dip*np.exp(-(ax/.024)**2))*fr+back*(1-fr); d = (tl-g.t)*H; m = g.tor*ss(-AA[0], AA[0], d); b = hx(col)
    if strap: xs, ws = strap; e = ws-np.abs(ax-xs-(g.t-top)*.03); st = g.tor*ss(-AA[0], AA[0], e)*(g.t > tl-.02)*(g.t < 1.2); m = np.maximum(m, st)
    tx = leather(g.shape, 3, .13) if leath else g.w; v = cut(None, b, g.sh)*tx[..., None]; c = mix(c, hx(col, .35), g.tor*ss(-.004, 0, d)*.45*(1-m)); c = mix(c, v, m)
    if motifc:      # 胸の 両わきの ししゅう
        q = (ax-.060-.012*g.t); a, a2 = motif(kind, g.y-X.yW, q/.016, .046, .016); k = m*(np.abs(q) < .018)*fr*ss(.010, .020, d); c = mix(c, hx(motifc), a*k); c = mix(c, hx(motifc, .82), a2*k)
    for e0 in ((d,) if not strap else (d, )): c = mix(c, hx(edge), g.tor*line(e0-.0035, .0030)*(1-(ss(0, 1, strap is not None)*(np.abs(ax-strap[0]-(g.t-top)*.03) < strap[1]-.003) if strap else 0))); c = mix(c, hx(edge, 1.15), g.tor*line(e0-.0115, .0008)*dash(g.s, .008)*m)
    if strap: c = mix(c, hx(edge), g.tor*line(e-.0022, .0018)*(g.t > tl)*(g.t < 1.2))
    if lace:      # 前の あき
        z0 = (g.z > 0) & g.tor; o_ = z0*(1-ss(gap-AA[0], gap+AA[0], ax))*(d > 0); c = mix(c, cut(None, hx(inner), np.clip(g.sh*.5+.12, 0, 1)), o_); c = mix(c, hx(col, .52), z0*line(ax-gap, .0022)*(d > 0)); P = .034; ph = (g.y-X.yW)/P; zz = z0*(d > .004)
        for sgn in (1, -1): dd = (g.x-sgn*(tri(ph)*2-1)*(gap+.006))*.80; c = cord(c, np.where(zz, dd, 9), .0021, lace)
        yy = (np.abs((ph % .5)-.0)-0); ey = np.hypot(ax-gap-.007, ((ph+.25) % .5-.25)*P); k = z0*(d > .003); c = mix(c, hx('f2d27a'), (1-ss(.0030, .0040, ey))*k); c = mix(c, hx('5a3a18'), (1-ss(.0012, .0020, ey))*k)
    return c
def tunic(sl, body, cuff=None, trim='c9a45a', kind='zig', kc=None, inner='efe4cc', vneck=.10, lace=None, quilt=0, mail=0, shoulder=None, vest=None, arm=None, armc=None, placket=None):
    """男の人の 上着：シャツ＋チュニック。quilt=綿入れ mail=くさりかたびら"""
    def f(X, g):
        K.AA[0] = .0009; ny, yW = X.ny, X.yW; base = np.where(g.slv[..., None], hx(sl), hx(body)); sh = g.sh; c = cut(None, base, sh).astype(np.float32)*g.w[..., None]; rho = np.hypot(g.x, g.z+.01)
        if quilt or mail:
            m = (g.slv if quilt == 1 or mail == 1 else np.ones_like(g.slv)); s_, y_ = np.where(g.slv, g.phi, g.s), np.where(g.slv, g.ax, g.y)
            if quilt: p = .034; a, b = (s_+y_)/p, (s_-y_)/p; q = np.minimum(np.abs((a % 1)-.5)*-1+.5, np.abs((b % 1)-.5)*-1+.5); puff = ss(0, .30, q); c = mix(c, c*(.66+.44*puff[..., None]), m); c = mix(c, hx(sl, .45), m*(1-ss(.02, .05, q))*.8)
            else: p = .0105; r_ = np.floor(y_/p); q = np.hypot(((s_/p+.5*(r_ % 2)) % 1-.5), ((y_/p) % 1-.5)*.95); ring = np.exp(-((q-.36)/.13)**2); c = mix(c, cut(None, hx(mail if isinstance(mail, str) else 'a2a9b4'), sh)*(.42+.80*ring)[..., None], m)
        v = ny+.012-vneck-g.y; xx = np.abs(g.x); nk = ss(-.0012, .0012, .055*ss(-.10, .045, g.y-(ny-.045))+(g.y-(ny-vneck))*.42-xx)*(g.z > -.02)*(g.y > ny-vneck-.02)      # えりの あき
        nk = np.where(g.yoke | g.tor, nk, 0)*1.; lo = ss(ny-.02, ny+.004, g.y)*(g.yoke); cc = cut(None, hx(inner), np.clip(sh*.7+.2, 0, 1)); c = mix(c, cc, np.maximum(nk, lo)); d = .055*ss(-.10, .045, g.y-(ny-.045))+(g.y-(ny-vneck))*.42-xx; c = mix(c, hx(trim), line(d+.0045, .0040)*(g.z > -.02)*(g.y > ny-vneck-.02)*(g.y < ny-.01)*~g.slv)
        if lace: ph = (g.y-(ny-vneck))/.030; k = (g.z > 0)*(g.y < ny-.018)*(g.y > ny-vneck+.004)*~g.slv; [c.__setitem__(slice(None), cord(c, np.where(k > 0, (g.x-sg*(tri(ph)*2-1)*np.clip(d+xx, .004, .05))*.8, 9), .0018, lace)) for sg in (1, -1)]
        if vest: vm = (~g.slv)*ss(-.001, .001, xx-(.030+.055*ss(0, 1, g.t)))*(g.z > 0)+(~g.slv)*(g.z <= 0)*1.; c = mix(c, cut(None, hx(vest), sh)*leather(g.shape, 6, .12)[..., None], np.clip(vm, 0, 1)*~g.yoke); e = xx-(.030+.055*ss(0, 1, g.t)); c = mix(c, hx(trim), line(e-.003, .0028)*(g.z > 0)*g.tor); c = mix(c, hx(trim, 1.1), line(e-.010, .0008)*dash(g.y, .009)*(g.z > 0)*g.tor)
        if cuff: a, b = X.wr-.050, X.wr+.030; c = border(c, np.where(g.slv, g.ax, -9), a, b, g.phi, cuff, kind, kc or trim, p=.030, edge=trim, sh=sh)
        if arm: c = border(c, np.where(g.slv, g.ax, -9), X.sh+.075, X.sh+.100, g.phi, armc or sl, arm, kc or trim, p=.026, edge=trim, sh=sh)
        if shoulder: c = border(c, np.where(g.slv, g.ax, -9), X.sh+.012, X.sh+.030, g.phi, shoulder, None, sh=sh)
        if placket: pm = g.tor*(1-ss(.021, .0225, xx))*(g.z > 0); c = mix(c, cut(None, hx(placket[0]), sh), pm); c = mix(c, hx(placket[1]), (line(xx-.021, .0022)*(g.z > 0)*g.tor)); q = np.hypot(g.x, ((g.y/.052) % 1-.5)*.052); c = mix(c, hx(placket[1], .55), pm*(1-ss(.0085, .0095, q))); c = mix(c, hx(placket[1]), pm*(1-ss(.0068, .0078, q))); c = mix(c, hx('fff3c0'), pm*(1-ss(.0018, .003, np.hypot(g.x+.002, ((g.y/.052) % 1-.5)*.052-.002))))
        return c
    return f
# ── スカート・すその 絵
def cloth_(col, bands=(), panel=None, plaid=None, sh=1.):
    """bands: [(すそからの 高さ 下, 上, 地の色, もよう, もようの色, くり返し, ふちの色)]"""
    def f(X, g):
        c = cut(None, hx(col), g.sh).astype(np.float32)
        if plaid: a = line((g.s % plaid[1])-plaid[1]/2, plaid[1]*.16)*.45+line((g.y % plaid[1])-plaid[1]/2, plaid[1]*.16)*.45; c = mix(c, hx(plaid[0]), a)
        if panel and hasattr(g, 'th'): m = 1-ss(panel[1]-.01, panel[1]+.01, g.th); c = mix(c, cut(None, hx(panel[0]), g.sh), m); c = mix(c, hx(panel[2]), line(g.th-panel[1], .012))
        for b in bands: lo, hi, bc, kind, kc, p, ed = (list(b)+[None]*7)[:7]; c = border(c, g.y, lo, hi, g.s, bc, kind, kc or 'f0d890', p=p or .05, edge=ed, sh=np.clip(g.sh*.8+.25, 0, 1))
        return np.clip(c*g.w[..., None], 0, 1).astype(np.float32)
    return f
def edged(col, bands=(), rim=None, corner=None):      # はしにも ふちどりの ある 布（まえかけ・上着・肩かけ）
    base = cloth_(col, bands)
    def f(X, g):
        c = base(X, g)
        if rim: w, bc, kind, kc, ed = (list(rim)+[None]*5)[:5]; c = border(c, g.e, .0, w, g.y if not hasattr(g, 's') else g.y, bc, kind, kc or 'f0d890', p=w*1.5, edge=ed, sh=np.clip(g.sh*.8+.25, 0, 1))
        if corner: c = corner(c, X, g)
        return np.clip(c, 0, 1).astype(np.float32)
    return f
def knit(col, st, fr=None):      # 編みものの 肩かけ
    def f(X, g):
        c = cut(None, hx(col), g.sh); q = np.abs(((g.s/.012) % 1)-.5)*2; y = (g.y/.011+q*.55) % 1; c = c*(.86+.20*np.sin(y*np.pi))[..., None]
        for a, b, cc in st: c = mix(c, cut(None, hx(cc), g.sh)*(.86+.20*np.sin(y*np.pi))[..., None], band(g.y, a, b))
        return np.clip(c, 0, 1).astype(np.float32)
    return f
def emblem(col, trim, mark='bell', mc='f0d890', hemk='zig'):      # 兵士の 前だれ：鐘の 紋
    def f(X, g):
        c = cut(None, hx(col), g.sh); r = .030; yc = g.L-.150; b = np.where(np.abs(g.y-yc) < 9, 1, 1); y = yc-g.y; h = .046; bw = h*(.24+.60*ss(-.7, .75, y/h)**1.6); m = (1-ss(-AA[0], AA[0], np.abs(g.x)-bw))*(np.abs(y) < h*.78); m = np.maximum(m, 1-ss(h*.14, h*.19, np.hypot(g.x, y-h*.92))); m = np.maximum(m, line(np.hypot(g.x, y+h*.92)-h*.13, h*.05)); c = mix(c, hx(mc, .4), np.maximum(m, line(np.hypot(g.x, y)-h*1.55, .0045))*.6); c = mix(c, hx(mc), m); c = mix(c, hx(col), m*line(y-h*.42, h*.05)); c = mix(c, hx(mc), line(np.hypot(g.x, y)-h*1.55, .0028)); c = mix(c, hx(mc), line(np.hypot(g.x, y)-h*1.72, .0011))
        c = border(c, g.e, 0, .017, g.y, trim, None, edge=mc, sh=g.sh); c = border(c, g.y, 0, .040, g.x, trim, hemk, mc, p=.030, edge=mc, sh=g.sh); return np.clip(c*g.w[..., None], 0, 1).astype(np.float32)
    return f
def ermine(col='f6f2ea'):      # 白てんの 毛皮
    def f(X, g): c = cut(None, hx(col), np.clip(g.sh+.15, 0, 1)); r = np.floor(g.y/.045); q = ((g.s/.050+.5*(r % 2)) % 1-.5)*.05, ((g.y/.045) % 1-.5)*.045; m = 1-ss(.0045, .006, np.hypot(q[0], q[1]*.45)); return np.clip(mix(c, hx('2a2630'), m), 0, 1).astype(np.float32)
    return f
GO = 'e8c060'
def stripes(sl, col, w=.022):      # しま もようの 上着（海の 子）
    b = blouse(sl, sl, cuff=col, cuffm=None, cm=col, collar=col)
    def f(X, g): c = b(X, g); y = np.where(g.slv, g.ax, g.y); return mix(c, cut(None, hx(col), g.sh), band((y % (w*2)), w*.55, w*1.45)*(g.y < X.ny-.006)*np.where(g.slv, (g.ax < X.wr-.036) & (g.ax > X.sh+.035), 1))
    return f
def robe(sl, body, gold, cuffb, kind, placket=None, brocade=None, arm=None):      # 長い 上着：織りもよう・金の ふち
    b = tunic(sl, body, cuff=cuffb, trim=gold, kind=kind, kc=gold, inner='efe6d4', vneck=.05, placket=placket, arm=arm)
    def f(X, g):
        c = b(X, g)
        if brocade:
            s_, y_ = np.where(g.slv, g.phi, g.s), np.where(g.slv, g.ax, g.y); p = .060; r_ = np.floor(y_/p); u_, v_ = ((s_/p+.5*(r_ % 2)) % 1-.5)*p, ((y_/p) % 1-.5)*p; q = np.hypot(u_, v_); an = np.arctan2(v_, u_); fl = 1-ss(-.0008, .0008, q-.0125*(.62+.38*np.cos(an*4))); rg_ = line(q-.0185, .0009); c = mix(c, hx(brocade), np.maximum(fl, rg_)*.62*(g.y < X.ny-.03)*np.where(g.slv, g.ax < X.wr-.055, np.abs(g.x) > .03))
        return c
    return f
def quilted(col, p=.055, bands=()):
    b = cloth_(col, bands)
    def f(X, g): c = b(X, g); a, d = (g.s+g.y)/p, (g.s-g.y)/p; q = np.minimum(.5-np.abs((a % 1)-.5), .5-np.abs((d % 1)-.5)); m = (g.y > (bands[0][1] if bands else 0)); return np.where(m[..., None], c*(.72+.36*ss(0, .3, q))[..., None], c)
    return f
def mailskirt(col='8f96a2', edge='c9a45a'):
    def f(X, g):
        c = cut(None, hx(col), g.sh); p = .0125; r_ = np.floor(g.y/p); q = np.hypot(((g.s/p+.5*(r_ % 2)) % 1-.5), ((g.y/p) % 1-.5)*.95); c = c*(.45+.78*np.exp(-((q-.36)/.13)**2))[..., None]; return np.clip(border(c, g.y, 0, .020, g.s, edge, None, sh=g.sh), 0, 1).astype(np.float32)
    return f
def key(X):      # 帯に さげた 塔の かぎ
    r = X.ring(.14)[1](np.array([-.55]))[0]+.016; a = -.55; y = X.yW-.05; c = np.array([math.sin(a)*r, y, math.cos(a)*r]); t = np.linspace(0, 2*np.pi, 14, endpoint=False); tube(X, np.stack([c[0]+np.cos(t)*.020, c[1]+np.sin(t)*.020, np.full(14, c[2])], 1), .0042, None, dict(hips=1), 6, True, 'gold'); tube(X, [[c[0], c[1]-.020-.075*k/4, c[2]+.004] for k in range(5)], .0042, None, dict(hips=1), 6, False, 'gold'); [box(X, [c[0]+.010, c[1]-.078-.013*k, c[2]+.004], [.010, .0045, .004], None, 'gold', bones=dict(hips=1)) for k in range(2)]
def sash(col, sg=1):      # ななめがけの かばんの ひも
    def f(X):
        n = 40; P = []
        for i in range(n): t = i/n*2*np.pi; y = X.ny-.045-(X.ny-.045-X.yW+.02)*(.5-.5*np.cos(t)); a = (math.pi/2)*0+t/2 if 0 else None; s = np.sin(t); x = sg*(-.075+(.075+.135)*(.5-.5*math.cos(t))); fr = 1 if t < np.pi else -1; an = math.atan2(x, fr*.10); r = X.rad(y, np.array([an]))[0]+.012; k = abs(math.sin(t)); P.append([math.sin(an)*r if k > .15 else x, y+(.022 if t < .3 or t > 5.98 else 0), math.cos(an)*r])
        tube(X, P, .009, col, lambda p: wt(len(p), upperChest=.6, spine=.4))
    return f
def satchel(col):
    def f(X): a = 1.45; r = X.ring(.16)[1](np.array([a]))[0]+.030; y = X.yW-.11; c = [math.sin(a)*r, y, math.cos(a)*r]; box(X, c, [.085, .070, .034], None, 'white', C=hx(col), rot=a, bones=dict(hips=1)); box(X, [math.sin(a)*(r+.006), y+.022, math.cos(a)*(r+.006)], [.088, .050, .034], None, 'white', C=hx(col, .78), rot=a, bones=dict(hips=1)); box(X, [math.sin(a)*(r+.044), y-.022, math.cos(a)*(r+.044)], [.012, .012, .004], None, 'gold', rot=a, bones=dict(hips=1))
    return f
def feather(col):
    def f(X):
        hc, hr = X.hc, X.hr; b = hc+hr*[1.05, .32, .25]; P = [b+np.array([.012*k, .024*k-.0012*k*k, -.018*k]) for k in range(9)]; T_ = []; 
        for k, p in enumerate(P): w = .020*math.sin(math.pi*min(1, (k+1)/9.5))**.7; T_ += [p+[0, -w*.4, -w], p, p+[0, w*.6, w*.7]]
        f_ = grid(3, 9); X.solid(np.array(T_), f_, wt(27, head=1), 'white', hx(col), sway=np.repeat(np.linspace(0, .5, 9), 3))
    return f
def wom(sl, dress, vest, trim, kind='vine', mc=None, collar=None, **k): return blouse(sl, dress, cuff=k.pop('cuff', trim), cuffm='dia', cm=mc or dress, collar=collar or sl, vest=dict(col=vest, motifc=mc or 'f0d8a0', edge=k.pop('edge', 'd8b060'), kind=kind, inner=sl, **k))
VB, MB = (3600, 900), (4600, 1200)
CAST = dict(
 elsie=dict(body=SH, head=S, hair='9a5038', eye='4c9a5c', hs=1.03, pin='f2d070', tris=(4600, 1200),
   top=blouse('f7efdf', cuff='eadcb8', cm='2f6cb0', collar='f7efdf', arm='wave', vest=dict(col='8a4f2c', leath=1, strap=(.066, .017), motifc='f0d08a', inner='f7efdf', lace='f4e2b0')),
   skirt=dict(hem=.20, r=.30, pleat=9, amp=.070, paint=cloth_('f6ecd6', [(.0, .016, 'd9b56a'), (.030, .085, 'f6ecd6', 'vine', '2f6cb0', .085)]), over=dict(a=(.46, 2*np.pi-.46), t=.90, n=40, paint=edged('3566a4', [(.0, .050, '274f86', 'wave', 'f2d48a', .055, 'f2d48a')], rim=(.026, '274f86', 'dia', 'f2d48a', 'f2d48a')))),
   belt=dict(c='6a3f22', pouch=1, pc='8a5730', motif='dia', mc='f0d08a'), scarf=dict(c='2f86d0', sc='f6eeda'), boots=dict(c='7a4a28', lace='f0dcae', edge='e6c48a'), legs='f3e8d2'),
 baba=dict(body=SH, head=S, hair='e6e2de', eye='5d8a62', old=1, scale=.88, hs=1.06, nopin=1, tris=MB, ring=.5, blush=.9, squint=.30, smile=.80, nose=.70, brows=.0030, parted=1, haircut=.02,
   top=wom('d9c8a8', '8d7a62', '6f5b49', 'b9a27c', mc='e8d6b0', strap=(.066, .017)),
   skirt=dict(hem=.07, r=.29, pleat=10, amp=.06, paint=cloth_('76604e', [(.0, .014, '4c3d32'), (.028, .070, '6a5545', 'dia', 'd8c090', .05)]), over=dict(a=(-.92, .92), t=.80, n=18, curve=.03, paint=edged('f4ecdc', [(.0, .010, 'e2d4b8'), (.022, .072, 'f4ecdc', 'vine', '6f94b8', .085)], rim=(.010, 'e2d4b8')))),
   shawl=dict(len=.30, paint=knit('8fb0c9', [(.0, .020, '5f86a8'), (.040, .055, 'e8eef2'), (.075, .085, '5f86a8')]), fold=8), hat='kerchief', hatc='7fa2c2', boots=dict(c='5a4030')),
 mia=dict(body=V, head=V, hair='c8904e', eye='c88a3a', scale=0.92, hs=1.04, tris=(4600, 1000),
   top=blouse('fff6e6', cuff='f0b890', cm='c8583a', collar='fff6e6', arm='dot', vest=dict(col='dd7a55', strap=(.054, .015), motifc='fff0cc', edge='fff0cc', inner='fff6e6', lace='fff6e6', kind='vine', gap=.014)),
   skirt=dict(hem=.30, r=.27, pleat=8, amp=.08, paint=cloth_('dd7a55', [(.0, .022, 'fff3dc', 'lace', 'e8a888', .02), (.036, .080, 'c9643f', 'bell', 'fbe3a4', .06, 'fbe3a4')]), over=dict(a=(-.85, .85), t=.74, n=16, curve=-.10, paint=edged('fff6e6', [(.0, .018, 'fff6e6', 'lace', 'e8a888', .018)], rim=(.012, 'f3d3b4')))),
   belt=dict(c='b8573a', w=.016, stitch='fff0cc', buckle=0), boots=dict(c='8a5a38', h=.22, lace='fff0cc'), legs='f6e8d4'),
 ordo=dict(body=HM, head=SK, hair='8d857d', eye='6a94c8', scale=1.05, tris=MB, beard=.12, blush=.3, ring=.8,
   top=robe('3a4258', '3a4258', GO, '2b3146', 'dia', placket=('4a5470', GO), arm='wave'),
   skirt=dict(hem=.05, r=.27, pleat=8, amp=.06, paint=cloth_('4a5470', [(.0, .014, 'b8923e'), (.030, .090, '333b54', 'bell', GO, .062, GO)]), over=dict(a=(.50, 2*np.pi-.50), t=.97, n=40, paint=edged('333a50', [(.0, .046, '262c3f', 'wave', GO, .055, GO)], rim=(.028, '262c3f', 'wave', GO, GO)))),
   belt=dict(c='8a6a34', motif='dia', mc='f4dc90'), shawl=dict(len=.25, paint=edged('2a3044', [(.0, .046, '1f2433', 'bell', GO, .050, GO)]), fold=8), collar=dict(c='4a5470', fold=0, h=.045, gap=.42), boots=dict(c='2c2826'), more=[key]),
 johan=dict(body=HM, head=HM, hair='4e3626', eye='8a6236', tris=MB, blush=.5,
   top=tunic('8b8372', '77706a', cuff='5e4632', trim='b89a5c', kind=None, vneck=.02, quilt=1, mail=0), skirt=dict(hem=.50, r=.225, pleat=7, amp=.05, n=48, paint=quilted('857c6c', bands=[(.0, .022, '5e4632')])),
   tabard=dict(paint=emblem('3467a6', '274f86', mc='f0d27a')), armor=dict(c='a9b3bf'), collar=dict(c='8b8372', fold=0, h=.030, gap=.0), belt=dict(c='4e3322', pouch=1, pc='6a482c'), hat='kettle', hatc='a6b0bc', legs='5a4c40', boots=dict(c='4a3424', strap='7a5836')),
 johanold=dict(body=HM, head=HM, hair='efece6', eye='6a5236', old=1, scale=1.02, slim=.006, tris=MB, bigbeard=(.150, .016, 'f2efe9'), brows=.0066, nose=1.35, squint=.42, smile=.35, ring=.3, blush=.7, haircut=-.055,
   top=tunic('b8ae98', '8a8274', cuff='7c6a54', trim='c8b48a', kind=None, vneck=.02, quilt=1, mail=0), skirt=dict(hem=.44, r=.235, pleat=7, amp=.05, n=48, paint=quilted('a39a86', bands=[(.0, .022, '7c6a54')])),
   tabard=dict(paint=emblem('7189a6', '5d738e', mc='d8c894')), collar=dict(c='b8ae98', fold=0, h=.030, gap=.0), belt=dict(c='5e4634', pouch=1, pc='7a5c3c'), hat='kettle', hatc='8b8d8c', dent=1, tilt=-.17, legs='6e6254', boots=dict(c='5a4636', strap='7a6248')),
 soldier=dict(body=HM, head=SK, hair='6a4a30', scale=1.04, tris=VB, res=1024, blush=.4,
   top=tunic('8a8580', '706c6a', cuff='4e3c30', trim='b89a5c', kind=None, vneck=.02, mail=1), skirt=dict(hem=.50, r=.225, pleat=7, amp=.05, n=40, paint=mailskirt()),
   tabard=dict(paint=emblem('a63c34', '7e2a26', mc='f0d27a')), armor=dict(c='929ca8'), collar=dict(c='7a6f62', fold=0, h=.030, gap=.0), belt=dict(c='4a3020'), hat='kettle', hatc='99a3ae', legs='4f463e', boots=dict(c='42301f', strap='6e5030')),
 king=dict(body=HM, head=SK, hair='c69c54', eye='4a78b8', scale=1.04, tris=MB, beard=.075, blush=.6,
   top=robe('922f3c', '922f3c', GO, 'f3ead6', 'dia', placket=('f3ead6', GO), brocade='d9a24a'), skirt=dict(hem=.05, r=.28, pleat=8, amp=.055, paint=cloth_('922f3c', [(.0, .016, GO), (.032, .095, '74222e', 'vine', GO, .09, GO), (.105, .112, GO)], panel=('f3ead6', .30, GO))),
   belt=dict(c='c79638', motif='dot', mc='c8303c', w=.026), shawl=dict(len=.17, wide=.10, paint=ermine(), fold=5, dip=.05), cape=dict(len=1.18, paint=edged('a5303e', [(.0, .055, 'f6f2ea')], rim=(.030, 'f6f2ea'))), hat='crown', boots=dict(c='5a3020')),
 woman=dict(body=SH, head=SB, hair='a8653a', eye='5a7a9a', tris=VB, res=1024, nopin=1,
   top=wom('f1e8d6', '6d8450', '845434', 'e0d0aa', mc='d86a4a', strap=(.066, .017)), skirt=dict(hem=.11, r=.29, pleat=9, amp=.065, n=44, paint=cloth_('6d8450', [(.0, .014, 'd8b060'), (.030, .062, '566b3e', 'zig', 'f0dca0', .04)]), over=dict(a=(-.90, .90), t=.80, n=16, curve=-.06, paint=edged('f6eede', [(.020, .060, 'f6eede', 'vine', 'd86a4a', .075), (.0, .010, 'e4d4b4')], rim=(.010, 'e4d4b4')))), belt=dict(c='5a3a24', w=.017), boots=dict(c='5a3e2a')),
 maid=dict(body=SH, head=SH, hair='d4ac62', eye='6a8f5a', tris=VB, res=1024,
   top=wom('f8f1e4', 'b8646a', '7f4048', 'f0d8c8', mc='f6dcb0'), skirt=dict(hem=.13, r=.30, pleat=9, amp=.065, n=44, paint=cloth_('b8646a', [(.0, .020, 'f8f1e4', 'lace', 'e0b0a8', .020), (.040, .052, 'f0d8c8')]), over=dict(a=(-.88, .88), t=.78, n=16, curve=-.10, paint=edged('f8f1e4', [(.0, .020, 'f8f1e4', 'lace', 'e0b0a8', .020), (.045, .053, 'b8646a')], rim=(.012, 'f0d8c8')))), belt=dict(c='6a3436', w=.017, stitch='f0d8c8'), hat='kerchief', hatc='c4767a', boots=dict(c='5a3a30')),
 man=dict(body=HM, head=HM, hair='6f4a2a', tris=VB, res=1024, blush=.5,
   top=tunic('ead9b4', 'a07c4e', cuff='7c5a34', trim='6a4a2a', kind='zig', kc='e8d0a0', vest='7a5432', lace='f0e0b8', vneck=.12), skirt=dict(hem=.48, r=.225, pleat=7, amp=.05, n=40, paint=cloth_('a07c4e', [(.0, .030, '7c5a34', 'zig', 'e8d0a0', .035)])), belt=dict(c='3e2a1c', pouch=1), legs='665544', boots=dict(c='4a3424', strap='7a5836')),
 merchant=dict(body=HM, head=SK, hair='4e3428', scale=1.02, tris=VB, res=1024, blush=.6,
   top=robe('dcc48e', '6e4e82', GO, '7a4a86', 'dia', placket=('8a6a9e', GO)), skirt=dict(hem=.10, r=.26, pleat=8, amp=.055, n=44, paint=cloth_('8a6a9e', [(.0, .016, GO), (.030, .080, '5a3d6a', 'vine', GO, .08, GO)]), over=dict(a=(.55, 2*np.pi-.55), t=.93, n=34, paint=edged('6a4a7c', [(.0, .036, '54386a', 'dia', GO, .04, GO)], rim=(.024, '54386a', 'dia', GO, GO)))), belt=dict(c='b88a3a', motif='dia', mc='6a3a5a', pouch=1, pc='8a5a34'), shawl=dict(len=.17, paint=edged('8a6a9c', [(.0, .030, '6a4a7c', 'zig', GO, .035, GO)]), fold=7), boots=dict(c='4a3226')),
 nagi=dict(body=V, head=V, hair='3a5078', eye='4a9ab8', scale=0.97, hs=1.03, tris=(4200, 1000), haircut=-.02, nopin=1, blush=.8,
   top=stripes('f6f0e0', '3f72a8'), skirt=dict(hem=.60, r=.128, pleat=6, amp=.05, n=36, hip=.90, paint=cloth_('3f72a8', [(.0, .020, 'f6f0e0')])), belt=dict(c='6a4a30', w=.016, dy=-.075), scarf=dict(c='d9503f', sc='f6eeda', tails=((.028, .20, .010, .22), (-.010, .15, 0., -.15))), legs='77706a', legfit=.024, boots=dict(c='5a4434', h=.20, cuff=1)),
 tosan=dict(body=HM, head=HM, hair='34466c', eye='4a8aa8', scale=1.02, tris=(4200, 1000), beard=.055, blush=.4,
   top=tunic('ece4d0', '34507c', cuff='263d62', trim='e0c890', kind='wave', kc='e8e0cc', lace='f0e8d0', vneck=.13), skirt=dict(hem=.46, r=.23, pleat=7, amp=.05, paint=cloth_('34507c', [(.0, .040, '263d62', 'wave', 'e8e0cc', .06, 'e0c890')])), belt=dict(c='4a3020', pouch=1), hat='kerchief', hatc='d25442', legs='625c60', boots=dict(c='46342a', strap='7a6248')),
 chichi=dict(body=HM, head=SK, hair='8e4a32', eye='4c9a5c', scale=1.04, tris=MB, beard=.050, blush=.5,
   top=tunic('f2e8d2', '7a5436', cuff='a07c4e', trim='e0bc72', kind='dia', kc='f4e2b0', vest='5e3e24', lace='f0e0b8', vneck=.12, arm='wave', armc='f2e8d2'), skirt=dict(hem=.50, r=.225, pleat=7, amp=.05, paint=cloth_('7a5436', [(.0, .036, '5e3e24', 'dia', 'e0bc72', .045, 'e0bc72')])), belt=dict(c='3e2a1c', pouch=1, pc='7a5230'), scarf=dict(c='2f86d0', sc='f6eeda'), legs='665646', boots=dict(c='4a3424', strap='7a5836')),
 roi=dict(body=HM, head=SK, hair='d0ac58', eye='5a8ab0', scale=1.05, tris=MB, blush=.5,
   top=tunic('8b8372', '77706a', cuff='5e4632', trim='b89a5c', kind=None, vneck=.02, quilt=1), skirt=dict(hem=.50, r=.225, pleat=7, amp=.05, n=48, paint=quilted('857c6c', bands=[(.0, .022, '5e4632')])),
   tabard=dict(paint=emblem('35826a', '25604e', mc='f0d27a')), armor=dict(c='aeb8c3'), belt=dict(c='4e3322', pouch=1), scarf=dict(c='ece6d6', sc='b8a888', tails=((.034, .16, .012, .22),)), legs='5a4c40', boots=dict(c='4a3424', strap='7a5836')),
 post=dict(body=SH, head=SH, hair='82402f', eye='5f8a5a', tris=(4200, 1000), blush=.8,
   top=blouse('f6eedc', '35735f', cuff='35735f', cuffm='zig', cm='f0d890', collar='f6eedc', arm='zig', vest=dict(col='35735f', motifc='f0d890', edge='e2c070', inner='f6eedc', kind='vine', strap=(.066, .024))), skirt=dict(hem=.32, r=.27, pleat=10, amp=.085, paint=cloth_('35735f', [(.0, .016, 'e2c070'), (.032, .070, '27594a', 'zig', 'f0d890', .04)])), belt=dict(c='6a4a2c'), scarf=dict(c='e0a83e', sc='fff3d6', tails=((.034, .20, .010, .22), (-.012, .15, 0., -.15))), hat='straw', hatc='cfa764', band='35735f', boots=dict(c='7a4c2c', lace='f0dcae'), legs='f3e8d2', more=[sash('7a4c2c'), satchel('8a5a34'), feather('f2ead8')]),
 nagiold=dict(body=HM, head=SK, hair='a9b2bd', eye='4a9ab8', old=1, plump=.9, scale=.90, tris=(4600, 1100), walrus=(.0185, .046, .050), brows=.0086, nose=1.75, squint=.20, smile=.9, ring=.3, blush=1.3, tan=2.6, bulk=.024, belly=.085, haircut=-.05,
   top=stripes('f3ecda', '2f5f96'), skirt=dict(hem=.70, r=.215, pleat=5, amp=.012, n=48, hip=1.12, paint=cloth_('24385c', [(.0, .020, '1b2a48')])), belt=dict(c='4a3020', w=.026), scarf=dict(c='d9503f', sc='f6eeda', tails=((.028, .18, .010, .22), (-.010, .13, 0., -.15))), hat='cap', hatc='f4efe2', band='22304c', legs='3c4e70', boots=dict(c='3a3230', h=.30, cuff=1)),
 kid=dict(body=V, head=V, hair='6a4630', eye='8a6236', scale=0.93, hs=1.03, tris=(3400, 800), res=1024, haircut=-.02, nopin=1, blush=.9,
   top=blouse('e8d9b4', '7298aa', cuff='a8895a', cuffm=None, collar='e8d9b4', vest=dict(col='7298aa', top=1.2, back=1.2, dip=0, edge='e8d9b4', inner='e8d9b4', lace='7a5a34')), skirt=dict(hem=.59, r=.130, pleat=6, amp=.05, n=36, hip=.90, paint=cloth_('7298aa', [(.0, .022, '55707e', 'zig', 'e8d9b4', .03)])), belt=dict(c='4a3020', w=.016, dy=-.075), legs='8a7256', legfit=.024, boots=dict(c='6a4a32', h=.20)),
 girl=dict(body=V, head=SH, hair='e0b868', eye='4a86b0', scale=0.86, hs=1.05, tris=(3400, 900), res=1024, haircut=.005, blush=1.,
   top=blouse('fff4e4', cuff='e9a0a8', cm='c0506a', collar='fff4e4', vest=dict(col='d8707f', strap=(.054, .015), motifc='fff0cc', edge='fff0cc', inner='fff4e4', lace='fff4e4', kind='vine', gap=.014)),
   skirt=dict(hem=.34, r=.27, pleat=8, amp=.08, n=40, paint=cloth_('d8707f', [(.0, .020, 'fff4e4', 'lace', 'e8a8b0', .02), (.036, .046, 'fff0cc')])), belt=dict(c='a8485a', w=.016, buckle=0), hat='kerchief', hatc='f4ead6', hatd='d8707f', boots=dict(c='7a4a3a', h=.20), legs='f6e8d4'),
 boy=dict(body=V, head=HM, hair='2f2c38', eye='5a4632', scale=0.90, hs=1.03, tris=(3400, 900), res=1024, haircut=-.03, nopin=1, blush=.9,
   top=stripes('efe4c8', '6a8a4c'), skirt=dict(hem=.58, r=.130, pleat=6, amp=.05, n=36, hip=.90, paint=cloth_('5c4632', [(.0, .022, '46331f')])), belt=dict(c='3e2a1c', w=.016, dy=-.075), scarf=dict(c='e0a83e', sc='fff3d6'), legs='6a5a48', legfit=.024, boots=dict(c='4a3424', h=.20)),
 woman2=dict(body=SH, head=S, hair='3c3440', eye='7a5a3a', scale=1.02, tris=VB, res=1024, nopin=1, haircut=.0, bulk=.008,
   top=wom('f3efe2', '4f6f9a', '3a5478', 'd8dce8', mc='f0d8a0', strap=(.066, .024)), skirt=dict(hem=.08, r=.31, pleat=9, amp=.065, n=44, paint=cloth_('4f6f9a', [(.0, .014, 'd8c080'), (.030, .070, '3a5478', 'dia', 'f0d8a0', .05)]), over=dict(a=(-.95, .95), t=.86, n=16, curve=-.04, paint=edged('f2ebd8', [(.0, .040, '4f6f9a', 'wave', 'f2ebd8', .05)], rim=(.010, 'd8dce8')))), belt=dict(c='4a3424', w=.017), hat='kerchief', hatc='c8854a', boots=dict(c='4a3428')),
 man2=dict(body=HM, head=SK, hair='a8743e', eye='5a7a5a', scale=1.06, tris=VB, res=1024, beard=.085, blush=.8, bulk=.016, belly=.05,
   top=tunic('f0e6cc', '5f7a48', cuff='43592f', trim='d8b060', kind='wave', kc='f0e6cc', lace='f0e0b8', vneck=.13), skirt=dict(hem=.47, r=.24, pleat=7, amp=.05, n=40, paint=cloth_('5f7a48', [(.0, .030, '43592f', 'wave', 'f0e6cc', .04)]), over=dict(a=(-.95, .95), t=.92, n=16, curve=-.02, paint=edged('f3ecda', [(.0, .012, 'd8c8a0')], rim=(.010, 'd8c8a0')))), belt=dict(c='3e2a1c'), hat='kerchief', hatc='f3ecda', hatd=0, legs='5a4e40', boots=dict(c='42301f')),
)
CAST['gran'] = dict(CAST['baba'], hair='a9a29e', eye='6a5a4a', scale=.92, brows=.0036, nose=1.15, ring=.3,      # よその おばあさん
   top=wom('e8dcc6', '6a4f66', '4d3a4c', 'c9b6a0', mc='e0c8a0', strap=(.066, .017)), skirt=dict(hem=.08, r=.28, pleat=9, amp=.06, paint=cloth_('5f4a5c', [(.0, .014, '3d2f3c'), (.030, .066, '4d3a4c', 'wave', 'c9b090', .05)])), shawl=dict(len=.26, paint=knit('b5704a', [(.0, .020, '8a4f30'), (.050, .060, 'e8d8b8')]), fold=7), hat='kerchief', hatc='8a5a6a', hatd='e8dcc6'); CAST['gran'].pop('squint', None)
CAST['soldierb'] = dict(CAST['soldier'], head=HM, hair='4a4440', eye='5a6a72', scale=1.02, bigbeard=(.062, .013, '57504a'), brows=.0060, nose=1.25, squint=.25, slim=-.010, ring=.15,      # ひげの 兵士
   tabard=dict(paint=emblem('7a6a3a', '5e5230', mc='f0d27a')))
CAST['soldierc'] = dict(CAST['soldier'], head=SK, hair='c08a4a', eye='6a4a2a', scale=.98, blush=.75, smile=.3, slim=-.016,      # 料理番の 兵士
   tabard=dict(paint=emblem('56724a', '43593a', mc='f0d27a')), hat=None)
CAST['soldierc'].pop('armor', None)
CAST['johand'] = dict(CAST['johan'], dent=1)      # 火事の あと：かぶとに へこみ
if __name__ == '__main__':
    for k in only or CAST: build(k, **CAST[k])
