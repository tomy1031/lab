#!/usr/bin/env python3
# tools/ui/fonts.py — subsets the two on-screen typefaces to the characters the game uses.
#   python tools/ui/fonts.py <folder with the originals>          write js/vendor/fonts/*.woff2
#   python tools/ui/fonts.py --check                              only say which characters are missing
# Run it after adding on-screen text. Originals (SIL OFL 1.1), from https://github.com/google/fonts:
#   ofl/mplusrounded1c/MPLUSRounded1c-{Medium,ExtraBold,Black}.ttf   ofl/delagothicone/DelaGothicOne-Regular.ttf
# Characters: every string of index.html, js/ (without vendor) and assets/ui/*.css, plus ASCII, kana and CJK punctuation.
# The display face (Dela Gothic One: headings, buttons, numbers) leaves out what only stands in comments.
import sys, os, re, glob
from fontTools.ttLib import TTFont
from fontTools import subset

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
OUT = os.path.join(ROOT, 'js', 'vendor', 'fonts')
FONTS = {  # source file → (shipped file, everything or only display text)
    'MPLUSRounded1c-Medium.ttf': ('m-plus-rounded-1c-500.woff2', False),
    'MPLUSRounded1c-ExtraBold.ttf': ('m-plus-rounded-1c-800.woff2', False),
    'MPLUSRounded1c-Black.ttf': ('m-plus-rounded-1c-900.woff2', False),
    'DelaGothicOne-Regular.ttf': ('dela-gothic-one.woff2', True),
}
BASE = ''.join(map(chr, [*range(0x20, 0x7f), *range(0xa0, 0x100), *range(0x3000, 0x3040), *range(0x3041, 0x3100), *range(0xff01, 0xff5f)])) + '–—‘’“”…‥•·×÷±−←→↑↓▲▼◀▶●○★☆♪✌°〜'

def texts():
    files = [os.path.join(ROOT, 'index.html')] + glob.glob(os.path.join(ROOT, 'assets', 'ui', '*.css'))
    for d, dirs, fs in os.walk(os.path.join(ROOT, 'js')):
        dirs[:] = [x for x in dirs if x != 'vendor']
        files += [os.path.join(d, f) for f in fs if f.endswith('.js')]
    for f in files:
        s = open(f, encoding='utf8').read()
        # comments never reach the screen
        s = re.sub(r'<!--.*?-->|/\*.*?\*/', '', s, flags=re.S)
        yield re.sub(r'(?m)(^|\s)//.*$', '', s)

used = set()
for t in texts(): used |= {c for c in t if ord(c) > 0x7f}
chars = ''.join(sorted(used | set(BASE)))

if '--check' in sys.argv:
    # only what the game really says counts; what neither face can draw is named once, for whoever chose the character
    have = {name: set(map(chr, TTFont(os.path.join(OUT, name)).getBestCmap())) for name, _ in FONTS.values()}
    text = have['m-plus-rounded-1c-800.woff2']; miss = sorted(c for c in used if c not in text)
    print(f'{len(used)} characters in use; missing from the text face: {"".join(miss) or "none"}')
    print(f'missing from the display face (drawn in the text face): {"".join(sorted(c for c in used if c in text and c not in have["dela-gothic-one.woff2"])) or "none"}')
    sys.exit(1 if miss else 0)

src = sys.argv[1]
for f, (name, _) in FONTS.items():
    o = subset.Options(); o.flavor = 'woff2'; o.layout_features = ['kern', 'palt', 'liga', 'tnum']; o.hinting = False; o.desubroutinize = True
    font = subset.load_font(os.path.join(src, f), o)
    s = subset.Subsetter(o); s.populate(text=chars); s.subset(font)
    p = os.path.join(OUT, name); subset.save_font(font, p, o)
    print(name, len(font.getBestCmap()), 'characters', os.path.getsize(p) // 1024, 'KB')
