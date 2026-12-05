#!/usr/bin/env python3
"""tools/subset_fonts.py — make the self-hosted title/UI font (no Google Fonts request at run time).

  python3 -m pip install fonttools brotli
  curl -LO https://raw.githubusercontent.com/google/fonts/main/ofl/mplusrounded1c/MPLUSRounded1c-Medium.ttf
  curl -LO https://raw.githubusercontent.com/google/fonts/main/ofl/mplusrounded1c/MPLUSRounded1c-ExtraBold.ttf
  python3 tools/subset_fonts.py MPLUSRounded1c-Medium.ttf MPLUSRounded1c-ExtraBold.ttf

Writes js/vendor/fonts/mplus-rounded-1c-500.woff2 and -800.woff2 (M PLUS Rounded 1c, SIL OFL 1.1, see
js/vendor/fonts/OFL.txt): ASCII, full-width forms, all kana, CJK punctuation, plus every other character that
appears in index.html and js/ — so re-run it after adding new Japanese text (a missing glyph falls back to the
next font of the stack, it never breaks).
"""
import pathlib, sys
from fontTools import subset

root = pathlib.Path(__file__).resolve().parent.parent
chars = set(chr(c) for c in range(0x20, 0x7F))
for a, b in [(0x3000, 0x30FF), (0xFF00, 0xFFEF), (0x2010, 0x2027), (0x2190, 0x21FF), (0x25A0, 0x25FF), (0x2600, 0x26FF)]:
    chars.update(chr(c) for c in range(a, b + 1))
files = [root / 'index.html'] + [p for p in (root / 'js').rglob('*.js') if 'vendor/three' not in p.as_posix()]
for p in files:
    chars.update(c for c in p.read_text(encoding='utf-8') if ord(c) > 0x7F)
text = ''.join(sorted(chars))
out = root / 'js' / 'vendor' / 'fonts'
out.mkdir(parents=True, exist_ok=True)
for src, weight in zip(sys.argv[1:3], ('500', '800')):
    opts = subset.Options()
    opts.flavor = 'woff2'
    opts.layout_features = ['*']
    opts.name_IDs = ['*']
    opts.notdef_outline = True
    font = subset.load_font(src, opts)
    s = subset.Subsetter(opts)
    s.populate(text=text)
    s.subset(font)
    dest = out / f'mplus-rounded-1c-{weight}.woff2'
    subset.save_font(font, str(dest), opts)
    print(dest.relative_to(root), dest.stat().st_size, 'bytes', len(text), 'characters requested')
