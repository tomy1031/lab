"""題字を 作る：書体の 線を もとに、金の 面・こい ふち・時計の 輪・鐘を 組み合わせる。 python tools/logo.py <書体の フォルダ> img"""
import sys, math; from fontTools.ttLib import TTFont; from fontTools.pens.svgPathPen import SVGPathPen; from fontTools.pens.transformPen import TransformPen; from fontTools.pens.recordingPen import DecomposingRecordingPen, RecordingPen
F, O = sys.argv[1:3]; f = TTFont(f'{F}/KaiseiDecol-Bold.ttf'); gs, cm = f.getGlyphSet(), f.getBestCmap(); UPM = f['head'].unitsPerEm
def contours(ch):
    p = DecomposingRecordingPen(gs); gs[cm[ord(ch)]].draw(p); L, c = [], []
    for op in p.value:
        c.append(op)
        if op[0] in ('closePath', 'endPath'): L.append(c); c = []
    return L
def bounds(c): q = [a for _, args in c for a in args]; return min(x for x, _ in q), min(y for _, y in q), max(x for x, _ in q), max(y for _, y in q)
def path(cs, x, y, s, rot=0., sk=0.):
    out = SVGPathPen(None, ntos=lambda v: f'{v:.1f}'.rstrip('0').rstrip('.')); k = s/UPM; c, d = math.cos(rot), math.sin(rot); t = TransformPen(out, (k*c, k*d, k*(d+sk), -k*c, x, y))
    for q in cs:
        for op, a in q: getattr(t, op)(*a)
    return out.getCommands()
def text(s, x, y, size, sp=0.):
    d = ''; X = x
    for ch in s: g = cm[ord(ch)]; d += path(contours(ch), X, y, size); X += gs[g].width*size/UPM+sp
    return d, X-x-sp
adv = lambda ch, s: gs[cm[ord(ch)]].width*s/UPM
# 題字（字ごとに 大きさと 高さを かえて リズムを つける）
S = [('ト', 318, 4), ('キ', 350, 6), ('ノ', 330, -4), ('ネ', 356, 8)]; X = 14; D = ''; bell = None
for i, (ch, s, dy) in enumerate(S):
    cs = contours(ch)
    if ch == 'ネ':      # 右の 点を 鐘に かえる
        b = [(bounds(c), c) for c in cs]; top = max(b, key=lambda q: q[0][1]); cs = [c for c in cs if c is not top[1]] if len(cs) > 1 else cs; k = s/UPM; bb = top[0]; bell = (X+(bb[0]+bb[2])/2*k, 372+dy-(bb[1]+bb[3])/2*k, (bb[3]-bb[1])*k)
    D += path(cs, X, 372+dy, s); X += adv(ch, s)*{'ト': .74, 'キ': .86, 'ノ': .83}.get(ch, 1)
print('bell', bell, 'width', X); CX, CY = 604, 258; R = 236
rom = ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI']; ring = ''
for i, n in enumerate(rom):
    w = sum(adv(c, 34) for c in n); d, _ = text(n, -w/2, 0, 34); ring += f'<path transform="rotate({i*30}) translate(0 -194)" d="{d}"/>'
tick = ''.join(f'<path transform="rotate({i*6})" d="M0-{R-6}V-{R-(20 if i % 5 == 0 else 12)}" stroke-width="{4 if i % 5 == 0 else 2}"/>' for i in range(60))
sub, sw = text('時の鐘と、帰り道の歌', 0, 0, 50, 7); en, ew = text('TOKINONE', 0, 0, 27, 17); bx, by, bh = bell; q = 1.12
BELL = '<path d="M-7-58a7 7 0 1 1 14 0v9H-7z" fill="#c98a2c"/><path d="M0-52c-25 0-33 19-35 42-1 19-5 31-15 40-4 4-2 9 3 9h94c5 0 7-5 3-9-10-9-14-21-15-40-2-23-10-42-35-42z" fill="url(#g)"/><path d="M-37 18c13 4 61 4 74 0" fill="none" stroke="#8d5414" stroke-width="3.4" opacity=".7"/><circle cy="48" r="10" fill="#a86a1e"/><path d="M-17-38c-8 10-10 28-11 42" fill="none" stroke="#fffbe6" stroke-width="5" stroke-linecap="round" opacity=".85"/>'
svg = f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1210 560" role="img" aria-label="トキノネ 時の鐘と、帰り道の歌"><defs>
<linearGradient id="g" gradientUnits="userSpaceOnUse" x1="0" y1="-60" x2="0" y2="46"><stop offset="0" stop-color="#fffbe2"/><stop offset=".45" stop-color="#ffdf82"/><stop offset="1" stop-color="#d98f2c"/></linearGradient>
<linearGradient id="t" gradientUnits="userSpaceOnUse" x1="0" y1="90" x2="0" y2="420"><stop offset="0" stop-color="#fffef2"/><stop offset=".34" stop-color="#fff0b4"/><stop offset=".56" stop-color="#ffd460"/><stop offset=".60" stop-color="#eda93a"/><stop offset="1" stop-color="#ffe39a"/></linearGradient>
<radialGradient id="r"><stop offset="0" stop-color="#1b2a63" stop-opacity=".62"/><stop offset=".80" stop-color="#1b2a63" stop-opacity=".44"/><stop offset="1" stop-color="#1b2a63" stop-opacity="0"/></radialGradient>
<filter id="s" x="-10%" y="-14%" width="120%" height="132%"><feDropShadow dx="0" dy="7" stdDeviation="9" flood-color="#0b1236" flood-opacity=".62"/></filter></defs>
<circle cx="{CX}" cy="{CY}" r="256" fill="url(#r)"/>
<g transform="translate({CX} {CY})" fill="none" stroke="#ffe9b0"><circle r="{R}" stroke-width="5" opacity=".95"/><circle r="{R-26}" stroke-width="1.8" opacity=".8"/><circle r="152" stroke-width="1.6" opacity=".55"/><g opacity=".85">{tick}</g><g fill="#ffe9b0" stroke="none" opacity=".92">{ring}</g><g stroke="none" fill="#ffe9b0" opacity=".9"><path transform="rotate(-52)" d="M-4 26 -6-96 0-128 6-96 4 26z"/><path transform="rotate(38)" d="M-3.4 34 -5-136 0-172 5-136 3.4 34z"/><circle r="10"/></g></g>
<g filter="url(#s)"><path d="{D}" fill="#18225a" stroke="#18225a" stroke-width="30" stroke-linejoin="round"/><path d="{D}" fill="none" stroke="#fff6da" stroke-width="13" stroke-linejoin="round"/><path d="{D}" fill="none" stroke="#2a3a86" stroke-width="8" stroke-linejoin="round"/><path d="{D}" fill="url(#t)"/>
<g transform="translate({bx:.1f} {by+4:.1f}) rotate(-14) scale({q:.2f})"><g stroke="#18225a" stroke-width="22" stroke-linejoin="round" fill="#18225a"><path d="M-7-58a7 7 0 1 1 14 0v9H-7z"/><path d="M0-52c-25 0-33 19-35 42-1 19-5 31-15 40-4 4-2 9 3 9h94c5 0 7-5 3-9-10-9-14-21-15-40-2-23-10-42-35-42z"/><circle cy="48" r="10"/></g>{BELL}</g>
<g transform="translate({bx:.1f} {by:.1f})" fill="none" stroke="#fff3c4" stroke-width="6" stroke-linecap="round"><path d="M74-34a84 84 0 0 1 4 62M96-48a112 112 0 0 1 6 88" opacity=".95"/><path d="M-60-46a84 84 0 0 0-14 40" opacity=".0"/></g></g>
<g filter="url(#s)" transform="translate({CX} 492)"><g fill="none" stroke="#ffe9b0" stroke-width="3"><path d="M-{sw/2+128:.0f}-17H-{sw/2+36:.0f}M{sw/2+36:.0f}-17H{sw/2+128:.0f}"/></g><g fill="#ffe9b0"><path d="M-{sw/2+24:.0f}-17l9-9 9 9-9 9zM{sw/2+6:.0f}-17l9-9 9 9-9 9z"/></g><path transform="translate({-sw/2:.1f} 0)" d="{sub}" fill="#fffaf0" stroke="#18225a" stroke-width="9" stroke-linejoin="round" paint-order="stroke"/><path transform="translate({-ew/2:.1f} 44)" d="{en}" fill="#ffe9b0" stroke="#18225a" stroke-width="6" stroke-linejoin="round" paint-order="stroke"/></g>
</svg>'''
open(f'{O}/logo.svg', 'w').write(svg); print(len(svg)//1024, 'KB')
