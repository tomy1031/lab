#!/usr/bin/env python3
"""ゲームの中で使っている文字だけを集めて、書体（Shippori Mincho / Zen Kaku Gothic New）を小さくする。
使い方: python3 tools/subset_fonts.py <展開した書体のフォルダ>
  フォルダには *.ttf（ShipporiMincho_600SemiBold.ttf など）を置く。どちらも SIL Open Font License 1.1。
せりふや表示の文を変えたら、もう一度実行する（足りない文字は端末の書体で出る）。"""
import glob, os, re, subprocess, sys
here = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
src = sys.argv[1]
chars = set(chr(c) for c in range(0x20, 0x7f)) | set(chr(c) for c in range(0x3041, 0x3100)) | set('　、。・「」『』（）〈〉《》【】ー〜～…―—–‥！？：；％＋－×÷＝→←↑↓▲▼△▽◆◇○●◎★☆♪々〆ヶ°′″©®™“”‘’•·✦✧❖⟡０１２３４５６７８９')
for pat in ('index.html', 'story.html', 'js/**/*.js'):
    for f in glob.glob(os.path.join(here, pat), recursive=True):
        if '/vendor/' in f: continue
        t = open(f, encoding='utf8').read()
        t = re.sub(r'^\s*//.*$', '', t, flags=re.M)
        chars |= set(c for c in t if ord(c) >= 0x3000 or 0xa0 <= ord(c) < 0x2e80)
os.makedirs(os.path.join(here, 'fonts'), exist_ok=True)
txt = '/tmp/aw_chars.txt'; open(txt, 'w', encoding='utf8').write(''.join(sorted(chars)))
FACES = [('ShipporiMincho_600SemiBold.ttf', 'Shippori Mincho', '500 600', 'mincho-600'), ('ShipporiMincho_800ExtraBold.ttf', 'Shippori Mincho', '700 900', 'mincho-800'),
         ('ZenKakuGothicNew_500Medium.ttf', 'Zen Kaku Gothic New', '100 599', 'gothic-500'), ('ZenKakuGothicNew_700Bold.ttf', 'Zen Kaku Gothic New', '600 900', 'gothic-700')]
css = '/* 書体（SIL Open Font License 1.1。LICENSE-*.txt）。tools/subset_fonts.py が作る */\n'
for file, fam, wt, out in FACES:
    p = glob.glob(os.path.join(src, '**', file), recursive=True)[0]
    subprocess.run([sys.executable, '-m', 'fontTools.subset', p, f'--text-file={txt}', '--flavor=woff2', '--layout-features=*', f'--output-file={here}/fonts/{out}.woff2'], check=True)
    css += f"@font-face {{ font-family: '{fam}'; font-weight: {wt}; font-display: swap; src: url('{out}.woff2') format('woff2'); }}\n"
open(os.path.join(here, 'fonts', 'fonts.css'), 'w').write(css)
print(len(chars), 'chars', {o: os.path.getsize(f'{here}/fonts/{o}.woff2') for _, _, _, o in FACES})
