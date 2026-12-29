#!/usr/bin/env python3
"""ゲームに 出てくる 文字だけの フォントを 作る。 python3 tools/font.py <ttf の フォルダ>"""
import sys, os, glob, subprocess
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); src = sys.argv[1]; t = open(f'{root}/index.html').read()+''.join(open(f).read() for f in glob.glob(f'{root}/js/*.js')+glob.glob(f'{root}/js/[!v]*/*.js'))
ch = ''.join(sorted(set(c for c in t if ord(c) > 31)))+''.join(chr(c) for c in range(32, 127))+'０１２３４５６７８９ぁあぃいぅうぇえぉおかがきぎくぐけげこごさざしじすずせぜそぞただちぢっつづてでとどなにぬねのはばぱひびぴふぶぷへべぺほぼぽまみむめもゃやゅゆょよらりるれろわをんァアィイゥウェエォオカガキギクグケゲコゴサザシジスズセゼソゾタダチヂッツヅテデトドナニヌネノハバパヒビピフブプヘベペホボポマミムメモャヤュユョヨラリルレロワヲンヴー'
open('/tmp/ch.txt', 'w').write(ch); os.makedirs(f'{root}/img', exist_ok=True)
for f, o in (('ZenMaruGothic-Medium', 'maru-500'), ('ZenMaruGothic-Bold', 'maru-700'), ('KaiseiDecol-Bold', 'kaisei-700')):
    subprocess.check_call([sys.executable, '-m', 'fontTools.subset', f'{src}/{f}.ttf', '--text-file=/tmp/ch.txt', '--flavor=woff2', f'--output-file={root}/img/{o}.woff2', '--layout-features=*']); print(o, os.path.getsize(f'{root}/img/{o}.woff2')//1024, 'KB')
