#!/usr/bin/env python3
"""トキノネの 音楽。すべて この 作品の ための オリジナル曲。中心は「鐘守の うた」（ミ ソ ラ ソ レ）。
   python3 compose.py <GeneralUser-GS.sf2> <出力 audio/> [曲名…]   要: fluidsynth, ffmpeg, mido, numpy"""
import sys, os, random, subprocess, tempfile, wave, numpy as np, mido
SF, OUT = sys.argv[1:3]; only = sys.argv[3:]; os.makedirs(OUT, exist_ok=True)
S = dict(c=0, d=2, e=4, f=5, g=7, a=9, b=11)
def pit(n): i = 1; v = S[n[0]]; 
def pit(n):
    v = S[n[0]]; i = 1
    while i < len(n) and n[i] in '#b': v += 1 if n[i] == '#' else -1; i += 1
    return v+12*(int(n[i:])+1)
def N(s, tr=0):
    """'e5 g5 a5/2 r/1 c4+e4+g4/4' → [(音の 列, 拍)]"""
    o = []
    for t in s.replace('|', ' ').split():
        a, _, d = t.partition('/'); d = float(d) if d else 1.; o.append(([] if a == 'r' else [pit(x)+tr for x in a.split('+')], d))
    return o
Q = {'': (0, 4, 7), 'm': (0, 3, 7), '7': (0, 4, 7, 10), 'm7': (0, 3, 7, 10), 'M7': (0, 4, 7, 11), 'sus4': (0, 5, 7), 'sus2': (0, 2, 7), 'add9': (0, 4, 7, 14), 'dim': (0, 3, 6), '6': (0, 4, 7, 9), 'm6': (0, 3, 7, 9), 'aug': (0, 4, 8), 'madd9': (0, 3, 7, 14), '7sus4': (0, 5, 7, 10)}
def C(s, tr=0):
    """'C/4 G/b:4' は 使わず 'C.4 G@b.4 Am7.2' → [(根音, 構成音, 低音, 拍)]"""
    o = []
    for t in s.replace('|', ' ').split():
        a, _, d = t.partition('.'); a, _, bs = a.partition('@'); r = a[0].lower(); k = 1
        if len(a) > 1 and a[1] in '#b': r += a[1]; k = 2
        root = pit(r+'3')+tr; o.append((root, Q[a[k:]], (pit(bs+'2')+tr) if bs else root-12, float(d or 4)))
    return o
class Song:
    def __init__(s, bpm, seed=1): s.bpm = bpm; s.ev = []; s.ch = {}; s.rg = random.Random(seed); s.len = 0; s.tempo = [(0, bpm)]
    def inst(s, name, prog, vol=90, pan=64, rev=60, ch=None):
        c = ch if ch is not None else [i for i in range(16) if i != 9 and i not in [q for q in s.ch.values()]][0]; s.ch[name] = c; s.ev += [(0, mido.Message('program_change', channel=c, program=prog)), (0, mido.Message('control_change', channel=c, control=7, value=vol)), (0, mido.Message('control_change', channel=c, control=10, value=pan)), (0, mido.Message('control_change', channel=c, control=91, value=rev)), (0, mido.Message('control_change', channel=c, control=93, value=8))]
    def note(s, name, t, p, d, v, hum=.012):
        c = 9 if name == 'dr' else s.ch[name]; t0 = max(0, t+s.rg.uniform(-hum, hum)); v = max(8, min(124, int(v+s.rg.uniform(-5, 5)))); s.ev += [(t0, mido.Message('note_on', channel=c, note=p, velocity=v)), (t0+max(.05, d), mido.Message('note_off', channel=c, note=p, velocity=0))]; s.len = max(s.len, t+d)
    def mel(s, name, notes, at=0, v=88, leg=.97, swell=0, oct=0, acc=0):
        t = at
        for ps, d in notes:
            for p in ps: s.note(name, t, p+12*oct, d*leg, v+(acc if t % 4 == 0 else 0))
            if swell and ps and d >= 1.5: s.swell(name, t, d, swell)
            t += d
        return t
    def swell(s, name, t, d, k): 
        c = s.ch[name]
        for i in range(9): u = i/8; s.ev.append((t+d*u, mido.Message('control_change', channel=c, control=11, value=int(127-k+k*np.sin(np.pi*min(1, u*1.15))))))
    def cresc(s, name, t0, t1, a, b):
        c = s.ch[name]
        for i in range(17): u = i/16; s.ev.append((t0+(t1-t0)*u, mido.Message('control_change', channel=c, control=11, value=int(a+(b-a)*u))))
    def pad(s, name, ch, at=0, v=60, oct=0, wide=0, leg=1.0):
        t = at; prev = None
        for r, q, b, d in ch:
            ps = sorted({(r+x-48) % 12+60 for x in q}); ps = [p+12*oct for p in ps]
            if prev:   # 近い 音へ うつる
                best = min(([p+12*o for p, o in zip(ps, os_)] for os_ in ([0]*len(ps), [-1]*len(ps), [0]*(len(ps)-1)+[-1], [1]+[0]*(len(ps)-1), [0]*max(0, len(ps)-2)+[-1]*min(2, len(ps)))), key=lambda c: abs(np.mean(c)-np.mean(prev))+.2*(max(c)-min(c)))
                ps = sorted(best)
            for p in ps+([b+12] if wide else []): s.note(name, t, p, d*leg, v, .02)
            prev = ps if prev is None else [np.mean(ps)*.5+np.mean(prev)*.5]; t += d
        return t
    def arp(s, name, ch, pat, step=.5, at=0, v=62, oct=0, leg=1.6, acc=8):
        t = at
        for r, q, b, d in ch:
            tones = [b+12]+[r+x for x in q]+[r+12+x for x in q]+[r+24+x for x in q]
            for i in range(int(round(d/step))): k = pat[i % len(pat)]; \
                (k is not None) and s.note(name, t+i*step, tones[k]+12*oct, step*leg, v+(acc if i % len(pat) == 0 else 0))
            t += d
        return t
    def bass(s, name, ch, rh=((0, 1),), at=0, v=74, oct=0, fifth=()):
        t = at
        for r, q, b, d in ch:
            for o, l in rh:
                if o < d: s.note(name, t+o, b+12*oct+(7 if o in fifth else 0), min(l, d-o)*.96, v)
            t += d
        return t
    def drum(s, pat, bars, at=0, beats=4, v=80):
        """pat: {音: [(拍, 強さ)]}"""
        for b in range(bars):
            for n, l in pat.items():
                for o, k in l: s.note('dr', at+b*beats+o, n, .2, v*k, .006)
    def save(s, name, bars_beats, tail=4., gain=.55, lufs=-17, kbps=96, drumkit=0, fadein=0):
        ev = sorted(s.ev, key=lambda e: e[0]); T = 480; m = mido.MidiFile(ticks_per_beat=T); tr = mido.MidiTrack(); m.tracks.append(tr); tr.append(mido.MetaMessage('set_tempo', tempo=mido.bpm2tempo(s.bpm))); tr.append(mido.Message('program_change', channel=9, program=drumkit)); tr.append(mido.Message('control_change', channel=9, control=91, value=70)); last = 0
        for t, e in ev: k = int(round(t*T)); tr.append(e.copy(time=max(0, k-last))); last = max(last, k)
        L = bars_beats*60/s.bpm; d = tempfile.mkdtemp(); m.save(f'{d}/a.mid'); tr.append(mido.MetaMessage('end_of_track', time=int(tail*s.bpm/60*T))); m.save(f'{d}/a.mid')
        subprocess.run(['fluidsynth', '-ni', '-g', str(gain), '-r', '44100', '-R', '1', '-C', '1', '-o', 'synth.reverb.room-size=0.82', '-o', 'synth.reverb.level=0.75', '-o', 'synth.reverb.width=0.9', '-o', 'synth.reverb.damp=0.25', '-F', f'{d}/a.wav', SF, f'{d}/a.mid'], check=True, capture_output=True)
        w = wave.open(f'{d}/a.wav'); a = np.frombuffer(w.readframes(w.getnframes()), np.int16).reshape(-1, 2).astype(np.float32)/32768; n = int(L*44100); a = np.vstack([a, np.zeros((max(0, n+int(tail*44100)-len(a)), 2), np.float32)]); o = a[:n].copy(); tl = a[n:n+int(tail*44100)]; o[:len(tl)] += tl   # 余韻を はじめに 重ねて、つなぎ目を なくす
        if fadein: o[:int(fadein*44100)] *= np.linspace(0, 1, int(fadein*44100))[:, None]
        o /= max(1e-6, np.abs(o).max())/.89; w2 = wave.open(f'{d}/b.wav', 'wb'); w2.setnchannels(2); w2.setsampwidth(2); w2.setframerate(44100); w2.writeframes((o*32767).astype(np.int16).tobytes()); w2.close()
        r = subprocess.run(['ffmpeg', '-hide_banner', '-i', f'{d}/b.wav', '-af', 'ebur128', '-f', 'null', '-'], capture_output=True, text=True).stderr; I = float([l for l in r.splitlines() if 'I:' in l][-1].split()[1]); g = lufs-I
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', f'{d}/b.wav', '-af', f'volume={g}dB,alimiter=limit=0.93:level=0', '-c:a', 'libmp3lame', '-b:a', f'{kbps}k', f'{OUT}/{name}.mp3'], check=True); print(f'{name}: {L:.1f}s  {I:.1f} LUFS  {os.path.getsize(f"{OUT}/{name}.mp3")//1024} KB', flush=True)
# ───────── 主題「鐘守の うた」 ─────────
A = 'e5 g5 a5/2 | g5 d5/3 | e5 g5 c6/2 | b5 g5/3 | a5 c6 d6/1.5 c6/.5 | b5 g5 e5/2 | f5 a5 g5 e5 | d5/4'
A2 = 'e5 g5 a5/2 | g5 d5/3 | e5 g5 c6 d6 | e6/3 d6 | c6 b5 a5 c6 | g5/2 e5/2 | f5 e5 d5 g5 | c5/4'
B = 'a5/1.5 g5/.5 a5 c6 | b5/1.5 a5/.5 g5/2 | g5 b5 e6/1.5 d6/.5 | c6/3 b5 | a5 c6 f6/1.5 e6/.5 | e6 d6 c6 g5 | a5 d6 c6 b5 | d6/4'
B2 = 'a5/1.5 g5/.5 a5 c6 | b5/1.5 a5/.5 g5/2 | g5 b5 e6/1.5 d6/.5 | c6/3 e6 | f6 e6 d6 c6 | e6 d6 c6 g5 | a5 c6 b5 d6 | c6/4'
hA = 'Cadd9.4 G@b.4 Am7.4 Em7.4 FM7.4 C@e.4 Dm7.4 Gsus4.2 G.2'; hA2 = 'Cadd9.4 G@b.4 Am7.4 FM7.4 Dm7.4 C@g.4 Dm7.2 G7.2 C.4'
hB = 'F.4 G.4 Em7.4 Am7.4 F.4 C@e.4 Dm7.4 Gsus4.2 G.2'; hB2 = 'F.4 G.4 Em7.4 Am7.4 Dm7.4 C@g.4 Dm7.2 G7.2 C.4'
def home():
    s = Song(76, 3); s.inst('box', 10, 84, 70, 80); s.inst('gt', 24, 88, 50, 50); s.inst('fl', 73, 78, 76, 80); s.inst('vc', 42, 66, 44, 70); s.inst('st', 49, 52, 64, 90)
    for k, (m, h) in enumerate(((A, hA), (A2, hA2))):
        c = C(h); s.arp('gt', c, [0, 2, 3, 4, 3, 2, 3, 2], .5, k*32, 58); s.mel('box', N(m), k*32, 74) if k == 0 else s.mel('fl', N(m), 32, 72, swell=36); s.bass('vc', c, ((0, 4),), k*32, 50, 1)
    s.pad('st', C(hA2), 32, 40); s.mel('box', N('r/4 g6 e6 d6/2 | r/4 | e6 d6 c6/2 | r/8 | c6 e6 g6/2'), 32, 46); s.save('home', 64, lufs=-19)
def theme():
    s = Song(72, 5); [s.inst(*a) for a in (('st', 48, 104, 60, 90), ('vn', 48, 100, 76, 90), ('hn', 60, 96, 50, 90), ('ch', 52, 84, 64, 100), ('hp', 46, 86, 40, 80), ('cb', 43, 92, 60, 70), ('fl', 73, 78, 78, 90), ('tb', 14, 74, 84, 100), ('tp', 56, 66, 54, 90))]
    for k, (m, h) in enumerate(((B, hB), (B2, hB2))):
        c = C(h); s.pad('st', c, k*32, 70, 0, 1); s.pad('ch', c, k*32, 56+k*14); s.mel('vn', N(m), k*32, 96, swell=30); s.mel('hn', N(m, -12), k*32, 78+k*8, swell=30); s.arp('hp', c, [0, 1, 2, 3, 4, 5, 6, 5], .5, k*32, 58); s.bass('cb', c, ((0, 2), (2, 2)), k*32, 80, 0); k and s.mel('fl', N(m, 12), 32, 70); k and s.mel('tp', N(m), 32, 70, swell=20)
    for t in (0, 32, 56): s.note('tb', t, 72, 5, 78)
    s.drum({41: [], 47: []}, 1); 
    for t in range(0, 64, 8): s.note('dr', t, 49 if t % 32 == 0 else 59, 2, 58 if t % 32 == 0 else 26)
    s.save('theme', 64, drumkit=48, lufs=-16)
def village():
    s = Song(112, 7); [s.inst(*a) for a in (('rc', 74, 84, 72, 70), ('gt', 24, 86, 48, 50), ('pz', 45, 84, 60, 60), ('cl', 71, 72, 84, 70), ('st', 48, 50, 64, 80), ('gl', 9, 56, 90, 80))]
    M = 'd5/.5 f#5/.5 a5 b5/.5 a5/.5 f#5 | g5/.5 f#5/.5 e5 d5/2 | e5/.5 f#5/.5 g5 b5/.5 a5/.5 g5 | f#5 d5 e5/2 | d5/.5 f#5/.5 a5 d6 c#6/.5 b5/.5 | a5 f#5 b5/2 | g5/.5 a5/.5 b5 a5/.5 g5/.5 e5 | d5/3 r'; H = 'D.4 G.2 D@f#.2 Em7.4 D.2 A.2 D.4 Bm7.4 Em7.2 A7.2 D.4'
    M2 = 'b5 a5/.5 g5/.5 a5/2 | f#5 e5/.5 d5/.5 e5/2 | g5 f#5/.5 g5/.5 b5 d6 | c#6 b5 a5/2 | b5 a5/.5 g5/.5 a5 d6 | f#5 a5 d5/2 | e5 g5 f#5 e5 | a5/4'; H2 = 'G.4 D@f#.4 Em7.4 A.4 G.4 Bm7.4 Em7.4 A7sus4.2 A7.2'
    t = 0
    for m, h, i in ((M, H, 'rc'), (M, H, 'rc'), (M2, H2, 'cl'), (M, H, 'rc')):
        c = C(h); s.arp('gt', c, [0, 3, 2, 3, 4, 3, 2, 3], .5, t, 60, leg=1.1); s.bass('pz', c, ((0, .5), (1, .5), (2, .5), (3, .5)), t, 74, 1, (2,)); s.mel(i, N(m), t, 82, .9); t and s.pad('st', c, t, 40); (t == 32 or t == 96) and s.mel('cl', N('f#4/2 a4/2 | b4/2 a4/2 | g4/2 b4/2 | a4/2 c#5/2 | f#4/2 a4/2 | b4/2 d5/2 | b4/2 c#5/2 | d5/4'), t, 56); t += 32
    s.drum({54: [(1, .5), (3, .5)], 70: [(x/2, .3) for x in range(8)]}, 24, 32, v=60); s.save('village', 128, lufs=-18)
def field():
    s = Song(116, 9); [s.inst(*a) for a in (('hn', 60, 100, 50, 80), ('vn', 48, 98, 76, 80), ('st', 48, 86, 60, 80), ('va', 45, 70, 40, 60), ('cb', 43, 90, 60, 60), ('tp', 56, 80, 56, 80), ('fl', 73, 76, 84, 80), ('hp', 46, 66, 36, 80), ('ti', 47, 80, 64, 80))]
    M = 'd5/1.5 a4/.5 d5 e5 | f#5/1.5 e5/.5 d5 a5 | b5/1.5 a5/.5 g5 f#5 | e5/3 a4 | d5/1.5 a4/.5 d5 f#5 | a5/1.5 g5/.5 f#5 d6 | c#6 b5 a5 g5 | a5/4'; H = 'D.4 D@f#.4 G.4 A.4 Bm.4 F#m.4 G.2 Em.2 A.4'
    M2 = 'b5/1.5 a5/.5 b5 d6 | a5/1.5 g5/.5 f#5/2 | g5/1.5 f#5/.5 g5 b5 | a5/3 f#5 | b5 c#6 d6 e6 | f#6/1.5 e6/.5 d6 b5 | g5 a5 b5 c#6 | d6/4'; H2 = 'G.4 D@f#.4 Em.4 Bm.4 G.4 D@a.4 Em7.2 A7.2 D.4'
    t = 0
    for k, (m, h) in enumerate(((M, H), (M2, H2), (M, H), (M2, H2))):
        c = C(h); s.arp('st', c, [1, 2, 3, 2, 1, 2, 3, 2] if k % 2 == 0 else [1, 3, 2, 3, 4, 3, 2, 3], .5, t, 62, leg=.8); s.bass('cb', c, ((0, 1), (1.5, .5), (2, 1), (3, 1)), t, 82, 0, (3,)); s.mel('hn' if k == 0 else 'vn', N(m), t, 92, .95, swell=22, acc=6); k == 0 and s.mel('fl', N('r/8 | r/4 | r/2 c#6/.5 d6/.5 e6 | r/8 | r/4 | c#6/2 e6/2'), t, 60); k >= 2 and s.mel('hn', N(m, -12), t, 84, .95, swell=20); k == 3 and s.mel('tp', N(m), t, 78, .92); s.pad('va', c, t, 40); s.arp('hp', c, [0, 2, 3, 4], 1, t, 46); t += 32
    s.drum({38: [(0, .5), (1.5, .32), (1.75, .32), (2, .5), (3, .4), (3.5, .32), (3.75, .32)]}, 32, 0, v=62)
    for b in range(0, 32, 8): s.note('dr', b*4, 49, 2, 80)
    for i, (r, q, b, d) in enumerate(C(H+' '+H2)*2): s.note('ti', sum(x[3] for x in (C(H+' '+H2)*2)[:i]), b+12, 1, 60)
    s.save('field', 128, drumkit=48, lufs=-16.5)
def battle():
    s = Song(152, 11); [s.inst(*a) for a in (('st', 48, 100, 50, 60), ('lo', 42, 96, 44, 50), ('br', 61, 92, 72, 70), ('tp', 56, 88, 60, 70), ('cb', 43, 96, 64, 50), ('vn', 48, 92, 80, 70), ('ti', 47, 96, 64, 70), ('hn', 60, 84, 50, 70))]
    H = 'Dm.4 Dm.4 Bb.4 C.4 Dm.4 Dm.4 Gm.4 A.4'; M = 'd5/1.5 e5/.5 f5 a5 | g5/.5 f5/.5 e5/.5 f5/.5 d5/2 | d5/1.5 f5/.5 bb5 a5 | g5/1.5 a5/.5 e5/2 | a5/1.5 g5/.5 f5 d5 | f5/.5 g5/.5 a5 d6/2 | bb5/1.5 a5/.5 g5 bb5 | a5/3 c#6'
    H2 = 'Bb.4 C.4 Am.4 Dm.4 Gm.4 C7.4 F.4 A7.4'; M2 = 'f5 d5/.5 f5/.5 bb5/2 | g5 e5/.5 g5/.5 c6/2 | a5 e5/.5 a5/.5 c6 e6 | d6/3 c6 | bb5 g5/.5 bb5/.5 d6/2 | c6 bb5/.5 a5/.5 g5/2 | a5 c6 f6 e6 | c#6/4'
    t = 0
    for m, h, i in ((M, H, 'tp'), (M, H, 'vn'), (M2, H2, 'vn'), (M, H, 'tp')):
        c = C(h); s.arp('st', c, [1, 1, 2, 1, 3, 1, 2, 1], .5, t, 80, leg=.6, acc=14); s.arp('lo', c, [0, 0, 0, 0], .5, t, 82, -1, .6); s.bass('cb', c, ((0, .9), (1.5, .4), (2, .9), (3, .4), (3.5, .4)), t, 90, 0); s.mel(i, N(m), t, 98, .88, acc=8); i == 'vn' and s.mel('hn', N(m, -12), t, 84, .9); s.mel('br', [([c_[0]+x for x in c_[1][:3]], .5) if k == 0 else ([], .5) for c_ in c for k in range(8)], t, 78); t += 32
    s.drum({36: [(0, 1), (1.5, .7), (2, .9)], 38: [(1, .9), (3, .95), (3.75, .4)], 42: [(x/2, .35) for x in range(8)]}, 32, 0, v=88)
    for b in range(0, 128, 32): s.note('dr', b, 49, 2, 100); [s.note('ti', b+28+x*.5, 45, .4, 66+x*6) for x in range(8)]
    s.save('battle', 128, drumkit=48, lufs=-15.5)
def boss():
    s = Song(138, 13); [s.inst(*a) for a in (('st', 48, 100, 46, 60), ('lo', 42, 100, 44, 50), ('br', 61, 98, 72, 70), ('tb', 57, 94, 56, 70), ('cb', 43, 100, 64, 50), ('ch', 52, 92, 64, 90), ('ti', 47, 104, 64, 70), ('or', 19, 58, 64, 80), ('vn', 48, 92, 84, 70))]
    H = 'Cm.4 Ab.4 Fm.4 G.4 Cm.4 Eb.4 Ab.4 G7.4'; M = 'c5/2 eb5 d5 | c5 g4/3 | ab4/2 c5 bb4 | b4/4 | c5/2 eb5 g5 | bb5 g5/3 | ab5/2 g5 f5 | g5/2 b4/2'; H2 = 'Fm.4 Cm.4 Db.4 G.4 Fm.4 Cm.4 D7.4 G7.4'; M2 = 'f5/1.5 g5/.5 ab5/2 | g5 eb5 c5/2 | f5/1.5 eb5/.5 db5 f5 | d5/4 | ab5/1.5 bb5/.5 c6/2 | bb5 g5 eb5/2 | f#5 a5 c6 d6 | b5/4'
    t = 0
    for k, (m, h) in enumerate(((M, H), (M, H), (M2, H2), (M, H))):
        c = C(h); s.arp('lo', c, [0, 0, 1, 0, 0, 1, 0, 2], .5, t, 92, -1, .7, 14); s.arp('st', c, [1, 2, 3, 2, 1, 2, 3, 4], .25 if k == 3 else .5, t, 70, leg=.7); s.bass('cb', c, ((0, 1.4), (1.5, .4), (2, 1.4), (3.5, .4)), t, 96); s.mel('br', N(m), t, 96, .92); s.mel('tb', N(m, -12), t, 88, .92); k and s.pad('ch', c, t, 74+k*6); k > 1 and s.mel('vn', N(m, 12), t, 84, .94); s.pad('or', c, t, 50, -1); t += 32
    s.drum({36: [(0, 1), (.75, .6), (1.5, .8), (2.5, .8)], 38: [(1, .8), (3, .95), (3.5, .5), (3.75, .5)], 41: [(2, .6)]}, 32, 0, v=92); [s.note('dr', b, 49, 2, 104) for b in range(0, 128, 16)]; [s.note('ti', b+14+x*.25, 43, .3, 60+x*6) for b in range(0, 128, 16) for x in range(8)]; s.save('boss', 128, drumkit=48, lufs=-15)
def war():
    s = Song(72, 15); [s.inst(*a) for a in (('ob', 68, 86, 74, 90), ('vc', 42, 90, 46, 90), ('st', 49, 84, 60, 90), ('cb', 43, 80, 64, 70), ('hn', 60, 72, 50, 90), ('ti', 47, 80, 64, 90), ('hp', 46, 60, 40, 80))]
    H = 'Am.4 F.4 Dm7.4 E.4 Am.4 C@g.4 F.4 E7.4'; M = 'a4/2 c5 e5 | f5/2 e5 c5 | d5/1.5 e5/.5 f5 a5 | g#5/4 | a5/2 g5 e5 | g5/1.5 f5/.5 e5/2 | f5 e5 d5 c5 | b4/4'; H2 = 'F.4 G.4 Em7.4 Am.4 Dm7.4 Am@e.4 Bdim.4 E7.4'; M2 = 'a5/2 g5 f5 | g5/2 d5/2 | b5/1.5 a5/.5 g5 e5 | a5/4 | f5 a5 d6/1.5 c6/.5 | c6 b5 a5 e5 | f5/2 d5/2 | e5/4'
    c = C(H); s.pad('st', c, 0, 56); s.mel('ob', N(M), 0, 80, swell=40); s.bass('cb', c, ((0, 4),), 0, 62); c2 = C(H2); s.pad('st', c2, 32, 64); s.mel('vc', N(M2, -12), 32, 86, swell=36); s.mel('hn', N('r/4 | b4/4 | r/4 | c5/4 | r/4 | c5/4 | r/4 | b4/4'), 32, 54); s.bass('cb', c2, ((0, 4),), 32, 66); s.arp('hp', c2, [0, 2, 3, 4], 1, 32, 44)
    for b in range(0, 64, 4): s.note('ti', b, 45 if b % 8 == 0 else 40, 1.5, 50); s.note('ti', b+2.5, 45, .4, 34); s.note('ti', b+3, 45, 1, 40)
    s.drum({38: [(2.5, .3), (2.75, .3), (3, .42), (3.5, .3)]}, 16, 0, v=50); s.save('war', 64, drumkit=48, lufs=-18)
def dawn():
    s = Song(84, 17); [s.inst(*a) for a in (('hp', 46, 90, 44, 90), ('fl', 73, 86, 74, 90), ('st', 49, 74, 60, 100), ('ce', 8, 70, 88, 90), ('ho', 53, 60, 64, 110), ('vc', 42, 70, 46, 80), ('kb', 108, 60, 30, 80))]
    H = 'FM7.4 G6.4 Em7.4 Am7.4 FM7.4 G6.4 Csus2.4 C.4'; M = 'r c6 b5 g5 | a5/3 g5 | r b5 a5 g5 | e5/4 | r c6 d6 e6 | d6/2 b5 g5 | g5/1.5 a5/.5 d5/2 | e5/4'; H2 = 'Dm7.4 Em7.4 FM7.4 G.4 Dm7.4 Em7.4 Bb.4 Gsus4.4'; M2 = 'f5 a5 c6/2 | b5 g5 d6/2 | e6 c6 a5 c6 | d6/4 | f6 e6 d6 c6 | b5 g5 e5/2 | d6 c6 bb5 f5 | g5/4'
    for k, (m, h) in enumerate(((M, H), (M2, H2), (M, H))): c = C(h); t = k*32; s.arp('hp', c, [0, 1, 2, 3, 4, 5, 4, 3], .5, t, 62); s.pad('st', c, t, 44); s.mel('fl', N(m), t, 78, swell=36); s.mel('ce', N('g6/.5 e6/.5 d6/3 | r/4 | d6/.5 b5/.5 g6/3 | r/4')*2, t, 44); k and s.pad('ho', c, t, 42); s.bass('vc', c, ((0, 4),), t, 48, 1); s.arp('kb', c, [3, None, 4, None, 5, None, 4, None], .5, t, 36)
    s.save('dawn', 96, lufs=-19)
def mia():
    s = Song(63, 19); [s.inst(*a) for a in (('pn', 0, 92, 60, 90), ('st', 49, 68, 64, 100), ('vc', 42, 74, 46, 90), ('bx', 10, 64, 80, 100))]
    H = 'C.4 Em7@b.4 Am7.4 C@g.4 FM7.4 C@e.4 Dm7.4 G.4'; M = 'g5 e5 d5 e5 | b4/4 | c5 e5 g5 a5 | g5/4 | a5 g5 e5 c5 | g5/2 e5/2 | d5 e5 f5 a4 | d5/4'; H2 = 'C.4 Em7@b.4 Am7.4 C@g.4 FM7.4 Fm6.4 C@g.2 G7.2 C.4'; M2 = 'g5 e5 d5 e5 | b4/4 | c5 e5 g5 c6 | b5/2 g5/2 | a5 c6 e6 c6 | d6/2 ab5/2 | g5 e5 d5/2 | c5/4'
    for k, (m, h) in enumerate(((M, H), (M2, H2))): c = C(h); t = k*32; s.arp('pn', c, [0, 2, 3, 2, 4, 2, 3, 2], .5, t, 42, leg=2.2, acc=4); s.mel('pn', N(m), t, 72); k and s.pad('st', c, t, 46); k and s.mel('vc', N('c4/4 | b3/4 | a3/4 | g3/4 | a3/2 c4/2 | ab3/4 | g3/4 | c4/4', 12), t, 52, swell=40)
    s.mel('bx', N('r/28 | g6/.5 e6/.5 d6/.5 e6/.5 b5/2 | r/28 | e6/.5 d6/.5 c6/3'), 0, 46); s.save('mia', 64, lufs=-20)
def still():
    s = Song(50, 21); [s.inst(*a) for a in (('pd', 89, 66, 64, 110), ('bx', 10, 72, 74, 120), ('gl', 92, 52, 40, 120), ('cb', 43, 60, 64, 90))]
    s.pad('pd', C('Am.8 F.8 Dm.8 Em.8'), 0, 50, -1); s.pad('gl', C('Am.8 F.8 Dm.8 Em.8'), 0, 36); s.mel('bx', N('r/3 e6 g6 a6/3 | r/3 g6 d6/4 | r/6 e6 g6 | c7/2 r/2 b6 g6/3'), 0, 52); s.bass('cb', C('Am.8 F.8 Dm.8 Em.8'), ((0, 7),), 0, 44); s.save('still', 32, tail=6, lufs=-23)
def gray():
    s = Song(58, 23); [s.inst(*a) for a in (('st', 49, 80, 60, 110), ('ob', 68, 76, 76, 110), ('pd', 91, 50, 64, 110), ('cb', 43, 70, 64, 90), ('pn', 0, 64, 50, 110))]
    H = 'Am.4 Em@g.4 F.4 C@e.4 Dm.4 Am@c.4 Bdim.4 E.4'; c = C(H); s.pad('st', c, 0, 44, -1); s.pad('st', c, 32, 48, -1); s.mel('ob', N('r/8 | e5 g5 a5/2 | g5 d5/3 | r/16'), 0, 62, swell=46); s.mel('ob', N('r/4 | e5 g5 c6/2 | b5 g5/3 | r/4 | a5 c6 b5 a5 | e5/4 | r/4 | g#5/4'), 32, 62, swell=46); s.bass('cb', c+c, ((0, 4),), 0, 50); s.arp('pn', c+c, [5, None, None, None, 4, None, None, None], .5, 0, 34); s.pad('pd', c+c, 0, 34); s.save('gray', 64, tail=5, lufs=-21)
def farewell():
    s = Song(66, 25); [s.inst(*a) for a in (('pn', 0, 94, 60, 80), ('st', 49, 86, 62, 100), ('vn', 48, 84, 78, 100), ('vc', 42, 84, 46, 90), ('cb', 43, 74, 64, 70), ('fl', 73, 70, 80, 100), ('hp', 46, 64, 38, 90))]
    t = 0
    for k, (m, h) in enumerate(((A, hA), (A2, hA2), (B, hB), (B2, hB2))):
        c = C(h); s.arp('pn', c, [0, 2, 3, 4, 3, 2, 3, 2], .5, t, 46+k*4, leg=2); k < 2 and s.mel('pn', N(m), t, 78); k and s.pad('st', c, t, 40+k*8); k == 1 and s.mel('vc', N('g3/2 c4/2 | d4/4 | e4/2 c4/2 | a3/4 | f3/2 a3/2 | c4/4 | d4/2 b3/2 | c4/4', 12), t, 64, swell=40); k >= 2 and (s.mel('vn', N(m), t, 84+k*4, swell=34), s.bass('cb', c, ((0, 4),), t, 64), s.arp('hp', c, [0, 1, 2, 3, 4, 3, 2, 1], .5, t, 44)); k == 3 and (s.mel('fl', N(m, 12), t, 62, swell=30), s.mel('vc', N(m, -12), t, 74, swell=34)); t += 32
    s.save('farewell', 128, tail=6, lufs=-18)
def sixty():
    s = Song(78, 27); [s.inst(*a) for a in (('bx', 10, 88, 66, 100), ('hp', 46, 82, 40, 90), ('st', 48, 92, 60, 100), ('vn', 48, 98, 78, 100), ('vc', 42, 88, 46, 90), ('hn', 60, 92, 50, 100), ('ch', 52, 88, 64, 110), ('cb', 43, 92, 64, 70), ('fl', 73, 80, 82, 100), ('tb', 14, 84, 88, 110), ('tp', 56, 78, 56, 90), ('pn', 0, 84, 58, 80), ('ti', 47, 90, 64, 90))]
    parts = ((A, hA, 0), (A2, hA2, 0), (B, hB, 0), (A2, hA2, 0), (B, hB, 2), (B2, hB2, 2)); t = 0
    for k, (m, h, tr) in enumerate(parts):
        c = C(h, tr); mm = N(m, tr); k < 2 and s.mel('bx', mm, t, 78); s.arp('hp' if k else 'pn', c, [0, 2, 3, 4, 5, 4, 3, 2], .5, t, 44+k*4, leg=1.8)
        if k == 1: s.mel('vc', N('g3/2 c4/2 | d4/4 | e4/2 c4/2 | a3/4 | f3/2 a3/2 | c4/4 | d4/2 b3/2 | c4/4', 12), t, 68, swell=40); s.pad('st', c, t, 40)
        if k == 2: s.mel('vn', mm, t, 82, swell=34); s.pad('st', c, t, 54); s.bass('cb', c, ((0, 4),), t, 62)
        if k == 3: s.mel('hn', N(m, tr-12), t, 88, swell=30); s.mel('fl', mm, t, 70, swell=30); s.pad('st', c, t, 58); s.pad('ch', c, t, 44); s.bass('cb', c, ((0, 2), (2, 2)), t, 68)
        if k >= 4: s.mel('vn', mm, t, 104, swell=22); s.mel('hn', N(m, tr-12), t, 94, swell=22); s.pad('st', c, t, 74, 0, 1); s.pad('ch', c, t, 72+8*(k == 5)); s.bass('cb', c, ((0, 2), (2, 2)), t, 86); s.mel('fl', N(m, tr+12), t, 72); k == 5 and s.mel('tp', mm, t, 82, swell=18); [s.note('ti', t+x, 38+tr, 1.5, 60) for x in range(0, 32, 4)]
        for x in (0, 16): s.note('tb', t+x, 72+tr, 5, 56+k*6)
        t += 32
    [s.note('dr', x, 49, 3, v) for x, v in ((128, 96), (160, 104), (144, 60))]; [s.note('ti', 124+x*.25, 40, .3, 36+x*4) for x in range(16)]; s.save('sixty', 192, tail=6, drumkit=48, lufs=-16)
def tower():
    s = Song(104, 29); [s.inst(*a) for a in (('or', 19, 62, 64, 90), ('st', 48, 88, 52, 80), ('lo', 42, 92, 44, 60), ('wb', 115, 66, 84, 70), ('ch', 53, 74, 64, 110), ('ob', 68, 74, 76, 90), ('cb', 43, 90, 64, 60), ('tb', 14, 66, 40, 110))]
    H = 'Dm.4 Dm.4 Bb.4 A.4 Gm.4 Dm@f.4 Eb.4 A7.4'; M = 'd5/2 f5 e5 | d5/3 a4 | bb4/2 d5 c5 | c#5/4 | g5/2 bb5 a5 | f5/2 d5/2 | eb5/2 g5/2 | e5/4'; t = 0
    for k in range(3): c = C(H); s.arp('lo', c, [0, 1, 2, 3, 2, 1, 2, 1], .5, t, 70, -1, .7); s.arp('st', c, [1, None, 2, None, 3, None, 2, None], .5, t, 52, leg=.8); s.pad('or', c, t, 40, -1); s.bass('cb', c, ((0, 4),), t, 74); k and s.mel('ob', N(M), t, 74, swell=34); k == 2 and s.pad('ch', c, t, 60); [s.note('wb', t+x, 76 if x % 2 == 0 else 71, .1, 62) for x in range(32)]; s.note('tb', t, 62, 5, 60); t += 32
    s.save('tower', 96, tail=5, drumkit=48, lufs=-18)
def final():
    s = Song(156, 31); [s.inst(*a) for a in (('st', 48, 104, 46, 60), ('lo', 42, 100, 44, 50), ('br', 61, 98, 72, 70), ('or', 19, 76, 64, 90), ('cb', 43, 100, 64, 50), ('ch', 52, 100, 64, 100), ('ti', 47, 104, 64, 70), ('vn', 48, 100, 84, 80), ('hn', 60, 94, 50, 80), ('tb', 14, 78, 30, 100))]
    H = 'Em.4 C.4 Am.4 B.4 Em.4 G.4 F#dim.4 B7.4'; M = 'e5/1.5 f#5/.5 g5 b5 | a5/.5 g5/.5 e5/3 | c5/1.5 e5/.5 a5 g5 | f#5/3 d#5 | e5/1.5 g5/.5 b5 e6 | d6/1.5 b5/.5 g5/2 | a5 c6 b5 a5 | b5/4'; H2 = 'C.4 D.4 Bm7.4 Em.4 Am7.4 D.4 G.4 B7.4'; M2 = 'g5/1.5 e5/.5 d5 e5 | f#5/1.5 a5/.5 d6/2 | b5/1.5 a5/.5 f#5 d5 | g5/3 b5 | c6/1.5 b5/.5 a5 e5 | f#5 a5 c6 a5 | b5/2 d6/2 | d#6/4'; t = 0
    for k, (m, h) in enumerate(((M, H), (M, H), (M2, H2), (M2, H2), (M, H))): c = C(h); s.arp('st', c, [1, 2, 3, 2, 4, 2, 3, 2], .25 if k in (1, 4) else .5, t, 74, leg=.7, acc=12); s.arp('lo', c, [0, 0, 0, 1], .5, t, 90, -1, .6); s.bass('cb', c, ((0, .9), (1, .4), (1.5, .4), (2, .9), (3, .9)), t, 96); s.mel('br' if k != 2 else 'vn', N(m), t, 100, .92, acc=8); k == 3 and s.mel('vn', N(m, 12), t, 92); k > 0 and s.mel('hn', N(m, -12), t, 88, .92); s.pad('ch', c, t, 70+k*6); s.pad('or', c, t, 56, -1); s.note('tb', t, 64, 6, 76); t += 32
    s.drum({36: [(0, 1), (.5, .6), (1.5, .8), (2, .9), (2.5, .6)], 38: [(1, .9), (3, 1), (3.5, .5), (3.75, .6)], 42: [(x/2, .35) for x in range(8)]}, 40, 0, v=94); [s.note('dr', b, 49, 2, 106) for b in range(0, 160, 16)]; [s.note('ti', b+28+x*.25, 40, .3, 56+x*3) for b in range(0, 160, 32) for x in range(16)]; s.save('final', 160, drumkit=48, lufs=-15)
def final2():
    s = Song(146, 33); [s.inst(*a) for a in (('st', 48, 100, 46, 70), ('vn', 48, 106, 80, 80), ('hn', 60, 104, 50, 80), ('tp', 56, 98, 60, 80), ('ch', 52, 98, 64, 100), ('cb', 43, 100, 64, 60), ('lo', 42, 94, 44, 60), ('tb', 14, 92, 90, 100), ('ti', 47, 100, 64, 80), ('fl', 73, 80, 86, 80), ('bt', 57, 86, 56, 70))]
    parts = ((A, hA, 0), (A2, hA2, 0), (B, hB, 0), (B2, hB2, 0), (B2, hB2, 2)); t = 0
    for k, (m, h, tr) in enumerate(parts): c = C(h, tr); mm = N(m, tr); s.arp('st', c, [1, 2, 3, 2, 4, 2, 3, 2], .5, t, 74, leg=.75, acc=12); s.arp('lo', c, [0, 0, 1, 0], .5, t, 84, -1, .6); s.bass('cb', c, ((0, .9), (1.5, .4), (2, .9), (3, .9)), t, 94, 0, (3,)); s.mel('hn' if k == 0 else 'vn', mm, t, 106, .95, swell=14, acc=6); s.mel('tp' if k != 1 else 'hn', N(m, tr-(12 if k == 1 else 0)), t, 92, .93); k >= 2 and s.mel('fl', N(m, tr+12), t, 80); k >= 1 and s.pad('ch', c, t, 74+k*6); s.pad('bt', c, t, 60, -1); [s.note('tb', t+x, 72+tr, 4, 84) for x in (0, 8, 16, 24)]; t += 32
    s.drum({36: [(0, 1), (1.5, .7), (2, .9)], 38: [(1, .85), (3, .95), (3.5, .45), (3.75, .5)], 42: [(x/2, .35) for x in range(8)]}, 40, 0, v=90); [s.note('dr', b, 49, 2, 108) for b in range(0, 160, 16)]; [s.note('ti', b+28+x*.25, 43, .3, 50+x*3) for b in range(0, 160, 32) for x in range(16)]; s.save('final2', 160, drumkit=48, lufs=-15)
def ending():
    s = Song(74, 35); [s.inst(*a) for a in (('gt', 24, 92, 48, 60), ('fl', 73, 84, 76, 90), ('vn', 48, 96, 78, 100), ('st', 48, 86, 60, 100), ('vc', 42, 86, 46, 90), ('hn', 60, 88, 50, 100), ('ch', 53, 80, 64, 110), ('cb', 43, 88, 64, 70), ('hp', 46, 78, 38, 90), ('bx', 10, 78, 84, 100), ('tb', 14, 74, 90, 110), ('pn', 0, 84, 60, 80), ('tp', 56, 70, 56, 90))]
    parts = ((A, hA, 0), (A2, hA2, 0), (B, hB, 0), (B2, hB2, 0), (A, hA, 2), (B2, hB2, 2)); t = 0
    for k, (m, h, tr) in enumerate(parts):
        c = C(h, tr); mm = N(m, tr); s.arp('gt', c, [0, 2, 3, 4, 3, 2, 3, 2], .5, t, 58, leg=1.8); k == 0 and s.mel('fl', mm, t, 74, swell=36); k == 1 and (s.mel('vn', mm, t, 76, swell=36), s.pad('st', c, t, 44)); k == 1 and s.mel('vc', N('g3/2 c4/2 | d4/4 | e4/2 c4/2 | a3/4 | f3/2 a3/2 | c4/4 | d4/2 b3/2 | c4/4', 12), t, 62, swell=40)
        if k in (2, 3, 5): s.mel('vn', mm, t, 90+k*2, swell=28); s.pad('st', c, t, 56+k*3, 0, 1); s.bass('cb', c, ((0, 2), (2, 2)), t, 72); s.arp('hp', c, [0, 1, 2, 3, 4, 5, 4, 3], .5, t, 52); s.pad('ch', c, t, 48+k*5); s.mel('hn', N(m, tr-12), t, 80 if k != 2 else 60, swell=30)
        if k == 5: s.mel('fl', N(m, tr+12), t, 70); s.mel('tp', mm, t, 74, swell=22)
        if k == 4: s.mel('bx', mm, t, 76); s.pad('st', c, t, 38)
        s.note('tb', t, 72+tr, 5, 60); t += 32
    [s.note('dr', x, 49, 3, 78) for x in (96, 160)]; s.save('ending', 192, tail=6, drumkit=48, lufs=-17)
# ───────── 海・森・雪・たき火・洞くつ・思い出 ─────────
def port():
    s = Song(126, 41); [s.inst(*a) for a in (('ac', 21, 78, 74, 70), ('gt', 24, 84, 46, 50), ('fl', 73, 72, 84, 80), ('cb', 32, 84, 60, 40), ('vn', 40, 66, 88, 80), ('mb', 12, 60, 40, 60))]
    H = 'G.3 D@f#.3 Em.3 C.3 G@b.3 Am7.3 D.3 D7.3'; M = 'b4 d5 g5 | f#5/2 d5 | e5 g5 b5 | a5/2 g5 | d5 g5 b5 | c6 b5 a5 | f#5/3 | r d5 e5'; H2 = 'C.3 D.3 Bm.3 Em.3 C.3 G@b.3 Am7.3 D7.3'; M2 = 'e5 g5 c6 | a5/2 f#5 | d5 f#5 b5 | g5/3 | c6 b5 a5 | b5 g5 d5 | e5 c5 a5 | f#5/3'; H3 = 'G.3 D@f#.3 Em.3 C.3 G@d.3 D7.3 G.3 G.3'; M3 = 'b4 d5 g5 | f#5/2 d5 | e5 g5 b5 | c6/2 e6 | d6 b5 g5 | a5 f#5 d5 | g5/3 | r/3'; t = 0
    for k, (m, h) in enumerate(((M, H), (M3, H3), (M2, H2), (M3, H3), (M, H), (M3, H3), (M2, H2), (M3, H3))):
        c = C(h); s.mel('ac' if k % 4 < 3 else 'fl', N(m), t, 78, .92, acc=8); [[s.note('gt', t+b*3+o, p, .8, 50) for p in (c[b][0]+x+12 for x in c[b][1][:3]) for o in (1, 2)] for b in range(8)]; s.bass('cb', c, ((0, 1.6), (2, .8)), t, 76, fifth=(2,)); k > 3 and s.mel('vn', N(m, 12), t, 56, .9); k % 2 and s.arp('mb', c, [2, 3, 4], 1, t, 44, 1, .8); t += 24
    s.drum({42: [(1, .5), (2, .4)], 36: [(0, .6)]}, 64, beats=3, v=52); s.save('port', 192, lufs=-18)
def sea():
    s = Song(92, 43); [s.inst(*a) for a in (('st', 48, 92, 60, 90), ('hn', 60, 92, 50, 90), ('hp', 46, 84, 40, 90), ('fl', 73, 82, 80, 90), ('vn', 48, 92, 78, 90), ('cb', 43, 88, 64, 70), ('ch', 52, 64, 64, 110), ('ti', 47, 70, 64, 90))]
    H = 'D.4 A@c#.4 Bm7.4 G.4 D@f#.4 G.4 Em7.4 A.4'; M = 'f#5/1.5 e5/.5 d5 a5 | e5/3 r | d5 f#5 b5/1.5 a5/.5 | g5/2 f#5 e5 | a5/1.5 g5/.5 f#5 d6 | b5/3 a5 | g5 f#5 e5 b5 | a5/4'; H2 = 'G.4 A.4 F#m7.4 Bm.4 G.4 D@f#.4 Em7.4 A7.4'; M2 = 'b5/1.5 c#6/.5 d6/2 | c#6 b5 a5/2 | a5/1.5 b5/.5 c#6 e6 | d6/3 r | b5 d6 g6 f#6 | e6 d6 a5/2 | g5 b5 e6 d6 | c#6/4'; t = 0
    for k, (m, h) in enumerate(((M, H), (M2, H2), (M, H), (M2, H2))): c = C(h); s.arp('hp', c, [0, 1, 2, 3, 4, 3, 2, 1], .5, t, 58); s.pad('st', c, t, 52+k*6); s.mel('hn' if k == 0 else 'fl' if k == 1 else 'vn', N(m, -12 if k == 0 else 0), t, 84, swell=30); k == 3 and s.mel('hn', N(m, -12), t, 78, swell=24); k > 1 and s.pad('ch', c, t, 46); s.bass('cb', c, ((0, 2), (2, 2)), t, 66); t += 32
    [s.note('dr', x, 49, 3, 56) for x in (64, 96)]; s.save('sea', 128, drumkit=48, lufs=-18)
def wood():
    s = Song(88, 47); [s.inst(*a) for a in (('oc', 79, 82, 74, 110), ('ka', 108, 84, 44, 90), ('pz', 45, 76, 60, 80), ('pd', 89, 56, 64, 110), ('bn', 70, 76, 54, 90), ('gl', 9, 48, 88, 110), ('vc', 42, 62, 48, 90))]
    H = 'Em9.4 C.4 Am7.4 Bm7.4 Em.4 G.4 Am7.4 Bsus4.4'.replace('Em9', 'Em7'); M = 'r e5 g5 b5 | a5/1.5 g5/.5 e5/2 | r c5 e5 g5 | f#5/3 d5 | r e5 b5 d6 | b5/1.5 a5/.5 g5/2 | e5 g5 a5 c6 | b5/4'; H2 = 'C.4 D.4 Em.4 Em.4 C.4 G@b.4 Am7.4 B7.4'; M2 = 'g5/1.5 a5/.5 g5 e5 | f#5/2 a5/2 | b5/1.5 a5/.5 g5 f#5 | e5/3 r | g5 a5 c6 e6 | d6 b5 g5/2 | a5 g5 e5 c5 | d#5/4'; t = 0
    for k, (m, h) in enumerate(((M, H), (M2, H2), (M, H), (M2, H2))): c = C(h); s.arp('ka', c, [0, 2, None, 3, 4, None, 3, 2], .5, t, 60, leg=1.2); s.arp('pz', c, [0, None, None, 1, None, 2, None, None], .5, t, 62, leg=.6); s.pad('pd', c, t, 40); s.mel('oc' if k != 2 else 'bn', N(m, 0 if k != 2 else -12), t, 74, swell=34); k == 3 and s.pad('vc', c, t, 40, -1); s.mel('gl', N('r/12 b6/.5 e7/.5 r/3 | r/16'), t, 40); t += 32
    s.save('wood', 128, lufs=-20)
def snow():
    s = Song(66, 53); [s.inst(*a) for a in (('ce', 8, 84, 76, 110), ('st', 49, 82, 60, 110), ('vc', 42, 84, 46, 90), ('hn', 60, 70, 54, 110), ('hp', 46, 70, 40, 100), ('cb', 43, 72, 64, 80), ('fl', 73, 66, 82, 110))]
    H = 'Dm.4 Bb.4 F.4 C.4 Gm7.4 Dm@f.4 Bb.4 A.4'; M = 'd5 f5 a5/2 | bb5 a5 f5/2 | c6 a5 f5 g5 | g5/2 e5/2 | bb5 a5 g5 f5 | a5 f5 d5/2 | d5 f5 bb5 a5 | c#5/4'; H2 = 'Bb.4 C.4 Am7.4 Dm.4 Bb.4 F@a.4 Gm7.4 A7sus4.2 A.2'; M2 = 'd6/1.5 c6/.5 bb5/2 | e6 d6 c6/2 | c6/1.5 bb5/.5 a5 g5 | f5/3 r | d6 f6 e6 d6 | c6 a5 f5/2 | bb5 a5 g5 d5 | e5/4'; t = 0
    for k, (m, h) in enumerate(((M, H), (M2, H2), (M, H), (M2, H2))): c = C(h); s.pad('st', c, t, 44+k*5); s.arp('hp', c, [0, 2, 3, 4], 1, t, 48); s.mel('ce' if k == 0 else 'vc' if k == 2 else 'fl', N(m, -12 if k == 2 else 0), t, 72, swell=30); k and s.mel('ce', N('r/3 a6/.5 d7/.5 | r/4')*4, t, 38); k == 3 and s.mel('hn', N(m, -12), t, 66, swell=30); s.bass('cb', c, ((0, 4),), t, 54); t += 32
    s.save('snow', 128, lufs=-19)
def camp():
    s = Song(70, 59); [s.inst(*a) for a in (('gt', 24, 96, 56, 60), ('hm', 22, 66, 76, 100), ('st', 49, 48, 64, 110), ('bx', 10, 54, 84, 110))]
    H = 'D.4 A@c#.4 Bm7.4 F#m7.4 G.4 D@f#.4 Em7.4 A.4'; M = 'f#5 a5 b5/2 | a5 e5/3 | f#5 a5 d6/2 | c#6 a5/3 | b5 d6 e6/1.5 d6/.5 | c#6 a5 f#5/2 | g5 b5 a5 f#5 | e5/4'; H2 = 'G.4 A.4 F#m7.4 Bm7.4 G.4 D@f#.4 Em7.2 A7.2 D.4'; M2 = 'b5/1.5 a5/.5 b5 d6 | c#6/1.5 b5/.5 a5/2 | a5 c#6 f#6/1.5 e6/.5 | d6/3 r | b5 a5 g5 d6 | c#6 b5 a5 f#5 | g5 e5 f#5 e5 | d5/4'; t = 0
    for k, (m, h) in enumerate(((M, H), (M2, H2), (M, H), (M2, H2))): c = C(h); s.arp('gt', c, [0, 2, 3, 4, 3, 4, 3, 2], .5, t, 58, leg=2.2); s.mel('gt', N(m), t, 70) if k == 0 else s.mel('hm', N(m), t, 60, swell=40) if k != 2 else s.mel('bx', N(m), t, 62); k and s.pad('st', c, t, 34); t += 32
    s.save('camp', 128, lufs=-21)
def cave():
    s = Song(80, 61); [s.inst(*a) for a in (('mb', 12, 76, 50, 110), ('pd', 95, 60, 64, 110), ('cb', 43, 80, 64, 90), ('pz', 45, 70, 76, 90), ('cl', 71, 64, 44, 110), ('gl', 92, 44, 84, 120), ('ti', 47, 64, 64, 100))]
    H = 'Cm.4 Cm.4 Ab.4 G.4 Fm.4 Cm@eb.4 Db.4 G7.4'; t = 0
    for k in range(4): c = C(H); s.pad('pd', c, t, 44, -1); s.arp('mb', c, [2, None, 3, 2, None, 4, None, 3], .5, t, 50, leg=.7); s.arp('pz', c, [0, None, None, None, 1, None, 0, None], .5, t, 60, -1, .5); s.bass('cb', c, ((0, 1.5), (2.5, 1)), t, 62); k % 2 and s.mel('cl', N('r/2 g4 ab4 | g4/3 eb4 | c5/2 bb4 ab4 | g4/4 | r/2 ab4 c5 | bb4/2 g4/2 | f4/2 ab4/2 | g4/4'), t, 62, swell=40); s.mel('gl', N('r/15 g6 | r/16'), t, 40); s.note('ti', t, 43, 1, 50); t += 32
    s.save('cave', 128, drumkit=48, lufs=-21)
def moku():
    s = Song(84, 67); [s.inst(*a) for a in (('bn', 70, 84, 58, 90), ('bx', 10, 78, 78, 110), ('pz', 45, 74, 50, 70), ('st', 49, 60, 64, 110), ('cl', 71, 66, 46, 90), ('mb', 12, 56, 84, 80))]
    H = 'F.4 C@e.4 Dm7.4 Am7.4 Bb.4 F@a.4 Gm7.4 C.4'; M = 'c5 f5 a5 g5 | g5/2 e5/2 | f5 a5 c6 a5 | c6/2 e5/2 | d5 f5 bb5 a5 | a5 f5 c5/2 | bb4 d5 g5 f5 | e5/4'; H2 = 'Bb.4 C.4 Am7.4 Dm7.4 Gm7.4 C7.4 F.4 F.4'; M2 = 'd6 bb5 f5/2 | e6 c6 g5/2 | c6 a5 e5 g5 | f5/3 r | bb5 a5 g5 d5 | e5 g5 c6 e5 | f5/4 | r/4'; t = 0
    for k, (m, h) in enumerate(((M, H), (M2, H2), (M, H), (M2, H2))): c = C(h); s.arp('pz', c, [0, None, 2, None, 1, None, 3, None], .5, t, 60, leg=.6); s.mel('bn' if k < 2 else 'bx', N(m, -12 if k < 2 else 0), t, 74, .9); k > 1 and s.pad('st', c, t, 42); k == 3 and s.mel('cl', N(m, -12), t, 60, swell=30); k % 2 and s.arp('mb', c, [3, 4], 2, t, 42); t += 32
    s.save('moku', 128, lufs=-20)
def memory():
    s = Song(56, 71); [s.inst(*a) for a in (('bx', 10, 82, 70, 120), ('st', 49, 72, 60, 120), ('pn', 0, 72, 54, 110), ('vc', 42, 76, 46, 100), ('ch', 53, 54, 64, 120), ('wb', 115, 40, 84, 60))]
    H = 'Am.4 Em@g.4 F.4 C@e.4 Dm7.4 Am@c.4 Bdim.4 E7.4'; M = 'e5 c5 b4 c5 | b4/4 | a4 c5 e5 f5 | e5/4 | f5 e5 c5 a4 | e5/2 c5/2 | b4 c5 d5 f4 | b4/4'; t = 0
    for k in range(3): c = C(H); s.arp('pn', c, [0, 2, 3, 4], 1, t, 40, leg=2); s.mel('bx' if k != 1 else 'vc', N(m0(M), 0 if k != 1 else 0), t, 60, swell=30 if k == 1 else 0); k and s.pad('st', c, t, 40+k*4, -1); k == 2 and s.pad('ch', c, t, 40); [s.note('wb', t+b, 76 if b % 2 else 72, .1, 34) for b in range(32)]; t += 32
    s.save('memory', 96, tail=5, lufs=-22)
def m0(x): return x
def eve():
    s = Song(66, 73); [s.inst(*a) for a in (('gt', 24, 90, 48, 60), ('fl', 73, 78, 76, 100), ('st', 48, 74, 60, 110), ('ch', 53, 70, 64, 120), ('vn', 48, 84, 78, 100), ('hp', 46, 70, 40, 90), ('vc', 42, 76, 46, 90))]; t = 0
    for k, (m, h) in enumerate(((A, hA), (B, hB), (B2, hB2))): c = C(h, 2); s.arp('gt', c, [0, 2, 3, 4, 3, 2, 3, 2], .5, t, 52, leg=2); s.mel('fl' if k == 0 else 'vn', N(m, 2 if k else 2), t, 70+k*6, swell=34); s.pad('st', c, t, 36+k*8); k and s.pad('ch', c, t, 40+k*6); k and s.arp('hp', c, [0, 1, 2, 3, 4, 5, 4, 3], .5, t, 42); s.bass('vc', c, ((0, 4),), t, 50, 1); t += 32
    s.save('eve', 96, lufs=-19)
def hope():
    s = Song(126, 79); [s.inst(*a) for a in (('st', 48, 100, 46, 60), ('tp', 56, 90, 70, 80), ('hn', 60, 100, 52, 80), ('cb', 43, 98, 64, 50), ('ch', 52, 88, 64, 90), ('ti', 47, 96, 64, 70), ('vn', 48, 100, 82, 70), ('tb', 14, 86, 88, 110), ('tr', 57, 88, 56, 70))]; t = 0
    for k, (m, h) in enumerate(((B, hB), (B2, hB2), (A, hA), (B2, hB2))):
        c = C(h); s.arp('st', c, [1, 2, 3, 2, 4, 2, 3, 2], .5, t, 72, leg=.8); s.bass('cb', c, ((0, .9), (1, .9), (2, .9), (3, .9)), t, 88); s.mel('hn', N(m, -12), t, 94, swell=16); s.mel('vn', N(m), t, 94, swell=18); k % 2 and s.mel('tp', N(m), t, 88); s.pad('ch', c, t, 66+k*4); s.pad('tr', c, t, 58, -1); [s.note('tb', t+x, p, 4, 78) for x, p in ((0, 72), (8, 79), (16, 76), (24, 74))]; t += 32
    s.drum({36: [(0, 1), (2, .8)], 38: [(1, .7), (3, .8), (3.5, .4)], 42: [(x*.5, .35) for x in range(8)]}, 32, v=84); [s.note('dr', b, 49, 2, 96) for b in range(0, 128, 16)]; s.save('hope', 128, drumkit=48, lufs=-15)
def opening():
    """オープニング映像の 曲（96bpm・2.5秒で 1小節）：朝 → 止まる → 旅 → 影 → のぼりつめる → 題字"""
    s = Song(96, 91); [s.inst(*a) for a in (('bx', 10, 88, 72, 100), ('st', 48, 98, 54, 90), ('vn', 48, 100, 82, 90), ('hn', 60, 100, 50, 90), ('tp', 56, 88, 70, 80), ('cb', 43, 98, 62, 60), ('ch', 52, 92, 64, 110), ('hp', 46, 88, 38, 90), ('fl', 73, 80, 78, 90), ('tb', 14, 92, 86, 120), ('ti', 47, 104, 64, 80), ('tr', 57, 94, 56, 80), ('sp', 45, 76, 46, 60), ('ac', 48, 104, 58, 60))]
    cA = C(hA); a = N(A); i = 0; t = 0
    # 1 朝（0-16拍）
    s.note('tb', 0, 72, 6, 88); s.note('tb', 0, 60, 6, 70); s.note('tb', 8, 67, 6, 70); s.mel('bx', N('e5 g5 a5/2 | g5 d5/3 | e5 g5 c6/2 | b5 g5/3'), 0, 82); s.pad('st', C('Cadd9.4 G@b.4 Am7.4 Em7.4'), 0, 40); s.arp('hp', C('Cadd9.4 G@b.4 Am7.4 Em7.4'), [0, 1, 2, 3, 4, 3, 2, 1], .5, 0, 40)
    # 2 止まる → 門（16-32）
    c = C('FM7.4 C@e.4 Dm7.4 Gsus4.2 G.2'); s.mel('fl', N('a5 c6 d6/1.5 c6/.5 | b5 g5 e5/2'), 16, 78, swell=30); s.pad('st', c, 16, 52); s.cresc('st', 16, 32, 80, 127); s.bass('cb', c, ((0, 4),), 16, 60); s.arp('hp', c, [0, 1, 2, 3, 4, 5, 4, 3], .5, 16, 54); s.mel('vn', N('f5 a5 g5 e5 | d5/2 g5 b5'), 24, 84, swell=20); s.pad('ch', C('Dm7.4 Gsus4.2 G.2'), 24, 60); s.cresc('ch', 24, 32, 60, 127)
    [s.note('ti', 28+x*.25, 43, .25, 50+x*4) for x in range(16)]; s.note('dr', 30, 59, 2, 60)
    # 3 旅（32-64）と 5 のぼりつめる（80-112、全音 高く）
    for t, m, h, tr, k in ((32, B, hB, 0, 0), (80, B2, hB2, 2, 1)):
        c = C(h, tr); s.arp('ac', c, [1, 2, 3, 2, 4, 2, 3, 2], .5, t, 74, leg=.75); s.bass('cb', c, ((0, .9), (1, .9), (2, .9), (3, .9)), t, 90); s.mel('vn', N(m, tr), t, 100, swell=18); s.mel('hn', N(m, tr-12), t, 96, swell=18); s.pad('ch', c, t, 64+k*16); s.pad('tr', c, t, 56+k*12, -1); s.arp('hp', c, [0, 2, 4, 6, 5, 3], .5, t, 54)
        if k: s.mel('tp', N(m, tr), t, 96, swell=16); s.mel('fl', N(m, tr+12), t, 76)
        s.drum({36: [(0, 1), (1.5, .6), (2, .85)], 38: [(1, .75), (3, .85), (3.5, .45), (3.75, .4)], 42: [(x*.5, .34) for x in range(8)]}, 8, t, v=84+k*8); [s.note('dr', t+b, 49, 2, 98) for b in range(0, 32, 8)]; [s.note('ti', t+b, 36+tr+12, 1, 90) for b in range(0, 32, 4)]; [s.note('tb', t+b, p+tr, 4, 84) for b, p in ((0, 77), (8, 76), (16, 74), (24, 72))]
    # 4 影（64-80）
    c = C('Am.4 F.4 Dm.4 E7.4'); s.pad('ch', c, 64, 84, -1); s.bass('cb', c, ((0, 3.8),), 64, 96, -1); s.pad('tr', c, 64, 70, -1); s.arp('ac', c, [1, 1, 2, 1, 3, 1, 2, 1], .5, 64, 66, leg=.6); s.mel('hn', N('a4/1.5 b4/.5 c5/2 | f5/3 e5 | d5/1.5 c5/.5 b4 a4 | g#4/4'), 64, 100, swell=20); [s.note('dr', 64+x, 76 if x % 2 else 77, .2, 74) for x in range(16)]; [s.note('ti', 64+x, 45, 1, 96) for x in (0, 1.5, 4, 5.5, 8, 9.5)]; [s.note('dr', 76+x*.25, 38, .2, 40+x*4) for x in range(16)]; s.note('dr', 64, 49, 3, 100); s.note('dr', 78, 59, 2, 80)
    # 6 題字（112-）
    c = C('D.8'); s.pad('st', c, 112, 92, 0, 1); s.pad('ch', c, 112, 88); s.pad('hn', c, 112, 84, -1); s.pad('tr', c, 112, 78, -1); s.bass('cb', c, ((0, 8),), 112, 90); s.note('dr', 112, 49, 4, 112); s.note('ti', 112, 38, 2, 110); [s.note('tb', 112+x, p, 8, v) for x, p, v in ((0, 74, 100), (0, 62, 88), (4, 69, 70))]; s.mel('bx', N('f#5 a5 b5/2 | a5 e5/3 | f#5/4'), 116, 76); s.pad('st', C('Dadd9.8'), 120, 44)
    s.save('opening', 126, tail=5, drumkit=48, lufs=-15, kbps=160)
for f in (opening, home, theme, village, field, battle, boss, war, dawn, mia, still, gray, farewell, sixty, tower, final, final2, ending, port, sea, wood, snow, camp, cave, moku, memory, eve, hope):
    if not only or f.__name__ in only: f()
