#!/usr/bin/env python3
# tools/blender/courses/khmer/fonts.py <folder with the originals> — the Khmer letters of js/courses/khmer/words.js, subset to
# what the strings need (with every ligature, subscript and vowel form they can take) → assets/courses/khmer/*.woff2.
# Originals: github.com/google/fonts, ofl/{moul,koulen,battambang,fasthand}, SIL OFL 1.1. Needs fonttools + brotli.
import pathlib, re, sys
from fontTools import subset
from fontTools.ttLib import TTFont
ROOT = pathlib.Path(__file__).resolve().parents[4]
OUT = ROOT / 'assets/courses/khmer'
FONTS = {'moul': 'Moul-Regular.ttf', 'koulen': 'Koulen-Regular.ttf', 'battambang': 'Battambang-Bold.ttf', 'fasthand': 'Fasthand-Regular.ttf'}
words = (ROOT / 'js/courses/khmer/words.js').read_text(encoding='utf8')
text = ''.join(sorted(set(re.findall('[\u1780-\u17ff]', words)))) + '០១២៣៤៥៦៧៨៩' + ''.join(map(chr, range(32, 127))) + '·–—×→←↑↓៛'
for name, file in FONTS.items():
    src = next(pathlib.Path(sys.argv[1]).rglob('*' + file))
    o = subset.Options(); o.flavor = 'woff2'; o.layout_features = ['*']; o.hinting = False; o.name_IDs = [0, 1, 2, 13, 14]; o.notdef_outline = True
    f = subset.load_font(str(src), o); s = subset.Subsetter(o); s.populate(text=text); s.subset(f)
    subset.save_font(f, str(OUT / f'{name}.woff2'), o)
    print(name, (OUT / f'{name}.woff2').stat().st_size, 'bytes', len(f.getGlyphOrder()) if False else '')
