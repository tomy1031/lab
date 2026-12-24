#!/usr/bin/env python3
"""tools/fonts.py — cut the two typefaces down to what the game writes (needs: pip install fonttools brotli).

  python3 tools/fonts.py <zen-old-mincho package dir> <zen-kaku-gothic-new package dir>

The dirs are the unpacked npm packages @fontsource/zen-old-mincho and @fontsource/zen-kaku-gothic-new (SIL OFL 1.1).
Writes fonts/*.woff2 and fonts/chars.txt; tools/sim.mjs fails when the game writes a character that is not in there.
"""
import pathlib, re, shutil, sys
from fontTools import subset

root = pathlib.Path(__file__).resolve().parent.parent
src = [root / 'index.html'] + [p for p in sorted((root / 'js').rglob('*.js')) if 'vendor' not in p.parts]
used = {c for p in src for c in p.read_text('utf8') if ord(c) > 0x7f and c.isprintable()}
used |= {chr(c) for c in range(0x20, 0x7f)} | {chr(c) for c in range(0x3041, 0x3097)} | {chr(c) for c in range(0x30a1, 0x30fd)} | set('〇一二三四五六七八九十百千　、。・「」『』（）！？ー―…／〜')
(root / 'fonts').mkdir(exist_ok=True)


def cut(pkg, name, weight, chars, out):
    o = subset.Options(); o.flavor = 'woff2'; o.layout_features = ['kern', 'palt', 'vert', 'vrt2', 'liga', 'calt']; o.notdef_outline = True
    f = subset.load_font(str(pathlib.Path(pkg) / 'files' / f'{name}-japanese-{weight}-normal.woff2'), o)
    have = set(f.getBestCmap()); s = subset.Subsetter(o); s.populate(text=''.join(sorted(chars))); s.subset(f)
    subset.save_font(f, str(root / 'fonts' / out), o); return {c for c in chars if ord(c) not in have}


mincho, gothic = sys.argv[1:3]
miss = [cut(mincho, 'zen-old-mincho', 700, used, 'mincho-700.woff2'), cut(mincho, 'zen-old-mincho', 900, set('禅坐'), 'mincho-900.woff2'), cut(gothic, 'zen-kaku-gothic-new', 500, used, 'gothic-500.woff2')]
for d, n in ((mincho, 'OFL-ZenOldMincho.txt'), (gothic, 'OFL-ZenKakuGothicNew.txt')): shutil.copy(pathlib.Path(d) / 'LICENSE', root / 'fonts' / n)
gone = miss[0] | miss[2]
(root / 'fonts' / 'chars.txt').write_text(''.join(sorted(used - gone)) + '\n', 'utf8')
print(len(used), 'characters;', 'not in the typefaces:', ''.join(sorted(gone)) or 'none')
