// tests/id3.mjs — readTags on hand-built byte arrays for every format, garbage inputs, and real ffmpeg files.
import { readTags } from '../js/store/id3.js';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

let failed = 0;
function check(name, cond, extra) {
  if (cond) console.log('ok   ' + name);
  else { failed++; console.log('FAIL ' + name + (extra !== undefined ? '  ' + JSON.stringify(extra) : '')); }
}
function eq(name, got, want) { check(name, JSON.stringify(got) === JSON.stringify(want), { got, want }); }

const enc = new TextEncoder();
const cat = (...parts) => { const n = parts.reduce((a, p) => a + p.length, 0); const r = new Uint8Array(n); let o = 0; for (const p of parts) { r.set(p, o); o += p.length; } return r; };
const str = (s) => enc.encode(s);
const be32 = (n) => Uint8Array.of(n >>> 24, (n >>> 16) & 255, (n >>> 8) & 255, n & 255);
const le32 = (n) => Uint8Array.of(n & 255, (n >>> 8) & 255, (n >>> 16) & 255, n >>> 24);
const ss32 = (n) => Uint8Array.of((n >>> 21) & 127, (n >>> 14) & 127, (n >>> 7) & 127, n & 127);
const utf16le = (s, bom = true) => { const a = []; if (bom) a.push(0xff, 0xfe); for (const c of s) { const u = c.charCodeAt(0); a.push(u & 255, u >> 8); } return Uint8Array.from(a); };
const utf16be = (s, bom = false) => { const a = []; if (bom) a.push(0xfe, 0xff); for (const c of s) { const u = c.charCodeAt(0); a.push(u >> 8, u & 255); } return Uint8Array.from(a); };

function id3(ver, frames, { flags = 0, pad = 0, ext = null } = {}) {
  const body = cat(ext || new Uint8Array(0), ...frames, new Uint8Array(pad));
  return cat(str('ID3'), Uint8Array.of(ver, 0, flags), ss32(body.length), body);
}
const frame34 = (ver, id, data, fl = 0) => cat(str(id), ver === 4 ? ss32(data.length) : be32(data.length), Uint8Array.of(fl >> 8, fl & 255), data);
const frame22 = (id, data) => cat(str(id), Uint8Array.of(data.length >> 16, (data.length >> 8) & 255, data.length & 255), data);
const text = (e, bytes) => cat(Uint8Array.of(e), bytes);

// ---- ID3 -------------------------------------------------------------------------------------------------
eq('id3v2.3 utf-16 BOM japanese', readTags(id3(3, [frame34(3, 'TIT2', text(1, utf16le('テスト曲'))), frame34(3, 'TPE1', text(1, utf16le('アーティスト')))], { pad: 20 })),
  { title: 'テスト曲', artist: 'アーティスト' });
eq('id3v2.3 utf-16 BE BOM', readTags(id3(3, [frame34(3, 'TIT2', text(1, utf16be('夜明け', true)))])), { title: '夜明け' });
eq('id3v2.4 utf-8 syncsafe', readTags(id3(4, [frame34(4, 'TIT2', text(3, str('光の道 \u0000second'))), frame34(4, 'TPE1', text(3, str('Aoi')))])), { title: '光の道', artist: 'Aoi' });
eq('id3v2.4 utf-16be no bom', readTags(id3(4, [frame34(4, 'TIT2', text(2, utf16be('波')))])), { title: '波' });
eq('id3v2.4 frame > 127 bytes (syncsafe size)', readTags(id3(4, [frame34(4, 'TIT2', text(3, str('x'.repeat(300))))])), { title: 'x'.repeat(200) });
eq('id3v2.2', readTags(id3(2, [frame22('TT2', text(0, str('Old Song'))), frame22('TP1', text(0, str('Old Band')))])), { title: 'Old Song', artist: 'Old Band' });
eq('latin1 accents', readTags(id3(3, [frame34(3, 'TIT2', text(0, Uint8Array.of(0x43, 0x61, 0x66, 0xe9)))])), { title: 'Café' });
eq('latin1 label, shift_jis bytes', readTags(id3(3, [frame34(3, 'TIT2', text(0, Uint8Array.of(0x83, 0x65, 0x83, 0x58, 0x83, 0x67)))])), { title: 'テスト' });
eq('trailing NUL stripped + whitespace collapsed', readTags(id3(3, [frame34(3, 'TIT2', text(0, str('  a   b \u0000\u0000')))])), { title: 'a b' });
eq('NUL separated multi values', readTags(id3(3, [frame34(3, 'TPE1', text(1, cat(utf16le('A'), Uint8Array.of(0, 0), utf16le('B'))))])), { artist: 'A' });
eq('extended header v2.4', readTags(id3(4, [frame34(4, 'TIT2', text(3, str('Ext')))], { flags: 0x40, ext: cat(ss32(6), Uint8Array.of(1, 0)) })), { title: 'Ext' });
eq('extended header v2.3', readTags(id3(3, [frame34(3, 'TIT2', text(3, str('Ext3')))], { flags: 0x40, ext: cat(be32(6), Uint8Array.of(0, 0, 0, 0, 0, 0)) })), { title: 'Ext3' });
eq('skips other frames first', readTags(id3(3, [frame34(3, 'TALB', text(3, str('Album'))), frame34(3, 'TIT2', text(3, str('T')))])), { title: 'T' });
check('unsynchronisation flag does not crash', (() => { const r = readTags(id3(3, [frame34(3, 'TIT2', text(3, Uint8Array.of(0x41, 0xff, 0x00, 0xe0)))], { flags: 0x80 })); return typeof r === 'object'; })());
eq('truncated id3 frame keeps what is there', readTags(id3(3, [frame34(3, 'TIT2', text(3, str('Hello world')))]).subarray(0, 24)), { title: 'Hel' });
eq('id3 then non-text', readTags(id3(3, [])), {});

// ---- MP4 -------------------------------------------------------------------------------------------------
const atom = (type, ...parts) => { const body = cat(...parts); return cat(be32(body.length + 8), typeBytes(type), body); };
const typeBytes = (t) => Uint8Array.from([...t].map((c) => c.charCodeAt(0)));
const dataAtom = (s) => atom('data', be32(1), be32(0), str(s));
function mp4(title, artist, { metaVersion = true, extra = [] } = {}) {
  const ilst = atom('ilst', atom('©nam', dataAtom(title)), atom('©ART', dataAtom(artist)));
  const meta = atom('meta', metaVersion ? be32(0) : new Uint8Array(0), atom('hdlr', be32(0), str('mdirappl'), new Uint8Array(12)), ilst);
  return cat(atom('ftyp', str('M4A '), be32(0), str('M4A mp42isom')), atom('moov', atom('mvhd', new Uint8Array(100)), ...extra, atom('udta', meta)), atom('mdat', new Uint8Array(50)));
}
eq('mp4 ©nam / ©ART', readTags(mp4('テスト曲', 'アーティスト')), { title: 'テスト曲', artist: 'アーティスト' });
eq('mp4 with trak before udta', readTags(mp4('Song', 'Me', { extra: [atom('trak', new Uint8Array(300))] })), { title: 'Song', artist: 'Me' });
eq('mp4 moov beyond given bytes', readTags(cat(atom('ftyp', str('M4A '), be32(0)), atom('mdat', new Uint8Array(2000))).subarray(0, 1000)), {});
eq('mp4 moov truncated before udta', readTags(mp4('Song', 'Me', { extra: [atom('trak', new Uint8Array(3000))] }).subarray(0, 600)), {});

// ---- Ogg / Opus / FLAC -----------------------------------------------------------------------------------
function vorbisComments(fields, vendor = 'test') {
  const items = fields.map((f) => { const b = str(f); return cat(le32(b.length), b); });
  return cat(le32(vendor.length), str(vendor), le32(fields.length), ...items);
}
function oggPage(seq, packets, { cont = false, bos = false, open = false } = {}) {
  const lace = [];
  const bodies = [];
  for (const p of packets) { let n = p.length; while (n >= 255) { lace.push(255); n -= 255; } lace.push(n); bodies.push(p); }
  if (open) lace.pop(); // last packet continues on the next page (its length must be a multiple of 255)
  return cat(str('OggS'), Uint8Array.of(0, (cont ? 1 : 0) | (bos ? 2 : 0)), new Uint8Array(8), le32(1), le32(seq), le32(0), Uint8Array.of(lace.length), Uint8Array.from(lace), ...bodies);
}
const vorbisId = cat(Uint8Array.of(1), str('vorbis'), new Uint8Array(23));
eq('ogg vorbis comment', readTags(cat(oggPage(0, [vorbisId], { bos: true }), oggPage(1, [cat(Uint8Array.of(3), str('vorbis'), vorbisComments(['title=テスト曲', 'ARTIST=アーティスト']), Uint8Array.of(1)), cat(Uint8Array.of(5), str('vorbis'), new Uint8Array(40))]))), { title: 'テスト曲', artist: 'アーティスト' });
eq('opus tags', readTags(cat(oggPage(0, [cat(str('OpusHead'), new Uint8Array(11))], { bos: true }), oggPage(1, [cat(str('OpusTags'), vorbisComments(['Title=Opus T', 'artist=Opus A', 'ALBUM=x']))]))), { title: 'Opus T', artist: 'Opus A' });
// comment packet > 255 bytes (several lacing values), and spanning two pages
const longTitle = 'L'.repeat(600);
const bigComment = cat(Uint8Array.of(3), str('vorbis'), vorbisComments(['TITLE=' + longTitle, 'ARTIST=Z']));
eq('ogg comment packet with long lacing', readTags(cat(oggPage(0, [vorbisId], { bos: true }), oggPage(1, [bigComment]))).artist, 'Z');
{
  const a = bigComment.subarray(0, 510), c = bigComment.subarray(510);
  const pg1 = oggPage(1, [a], { open: true }); // 510 bytes = 255 + 255 and no terminating lace → continues
  const pg2 = oggPage(2, [c], { cont: true });
  eq('ogg comment spanning pages', readTags(cat(oggPage(0, [vorbisId], { bos: true }), pg1, pg2)).artist, 'Z');
}
eq('ogg truncated', readTags(cat(oggPage(0, [vorbisId], { bos: true }), oggPage(1, [bigComment])).subarray(0, 100)), {});
function flac(fields, order = 'before') {
  const blk = (type, data, last) => cat(Uint8Array.of((last ? 0x80 : 0) | type, data.length >> 16, (data.length >> 8) & 255, data.length & 255), data);
  return cat(str('fLaC'), blk(0, new Uint8Array(34), false), order === 'before' ? blk(3, new Uint8Array(18), false) : new Uint8Array(0), blk(4, vorbisComments(fields), true), new Uint8Array(30));
}
eq('flac vorbis comment', readTags(flac(['TITLE=テスト曲', 'ARTIST=アーティスト'])), { title: 'テスト曲', artist: 'アーティスト' });
eq('flac behind id3v2', readTags(cat(id3(3, []), flac(['TITLE=F']))), { title: 'F' });

// ---- WAV -------------------------------------------------------------------------------------------------
{
  const sub = (id, s) => { const b = cat(str(s), Uint8Array.of(0)); const padded = b.length & 1 ? cat(b, Uint8Array.of(0)) : b; return cat(str(id), le32(b.length), padded); };
  const info = cat(str('INFO'), sub('INAM', 'Wave Title'), sub('IART', 'Wave Artist'));
  const list = cat(str('LIST'), le32(info.length), info);
  const fmt = cat(str('fmt '), le32(16), new Uint8Array(16));
  const body = cat(str('WAVE'), fmt, list, str('data'), le32(100), new Uint8Array(100));
  eq('wav LIST INFO', readTags(cat(str('RIFF'), le32(body.length), body)), { title: 'Wave Title', artist: 'Wave Artist' });
}

// ---- garbage ---------------------------------------------------------------------------------------------
eq('empty', readTags(new Uint8Array(0)), {});
eq('undefined', readTags(undefined), {});
eq('one byte', readTags(Uint8Array.of(0x49)), {});
eq('zeros', readTags(new Uint8Array(5000)), {});
{
  let seed = 12345; const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  let threw = false;
  const samples = [id3(3, [frame34(3, 'TIT2', text(1, utf16le('テスト曲')))]), mp4('a', 'b'), flac(['TITLE=x']), cat(oggPage(0, [vorbisId], { bos: true }), oggPage(1, [bigComment]))];
  try {
    for (let i = 0; i < 3000; i++) {
      const b = new Uint8Array(Math.floor(rnd() * 400));
      for (let j = 0; j < b.length; j++) b[j] = rnd() * 256;
      readTags(b);
      const s = Uint8Array.from(samples[i % samples.length]);
      for (let k = 0; k < 4; k++) s[Math.floor(rnd() * s.length)] = rnd() * 256;
      readTags(s.subarray(0, Math.floor(rnd() * s.length)));
    }
  } catch (e) { threw = true; console.log(e); }
  check('3000 random / corrupted / truncated inputs never throw', !threw);
}

// ---- real files made by ffmpeg ---------------------------------------------------------------------------
const tmp = '/tmp/claude-0/-home-user-lab/471c2093-dfbe-5ae1-b0b6-35fb55e5e445/scratchpad/storage/id3';
fs.mkdirSync(tmp, { recursive: true });
let haveFfmpeg = true;
try { execFileSync('ffmpeg', ['-version'], { stdio: 'ignore' }); } catch (e) { haveFfmpeg = false; }
if (!haveFfmpeg) console.log('skip real files (no ffmpeg)');
else {
  const variants = [
    ['mp3', []], ['mp3', ['-id3v2_version', '4'], 'v24'], ['mp3', ['-id3v2_version', '3'], 'v23'], ['m4a', []], ['m4a', ['-movflags', '+faststart'], 'fast'],
    ['ogg', ['-c:a', 'libvorbis']], ['opus', []], ['flac', []], ['wav', []],
  ];
  for (const [ext, args, label] of variants) {
    const f = path.join(tmp, `x${label ? '_' + label : ''}.${ext}`);
    try {
      execFileSync('ffmpeg', ['-y', '-v', 'error', '-f', 'lavfi', '-i', 'sine=frequency=440:duration=1', '-metadata', 'title=テスト曲', '-metadata', 'artist=アーティスト', ...args, f]);
    } catch (e) { check(`ffmpeg made ${ext}`, false, String(e.message).slice(0, 200)); continue; }
    const bytes = new Uint8Array(fs.readFileSync(f)).subarray(0, 256 * 1024);
    eq(`real ${ext}${label ? ' (' + label + ')' : ''}`, readTags(bytes), { title: 'テスト曲', artist: 'アーティスト' });
  }
  // m4a with moov at the end (default ffmpeg layout) and a large mdat: moov beyond 256 KB must give {}, not crash
  const f = path.join(tmp, 'big.m4a');
  try {
    execFileSync('ffmpeg', ['-y', '-v', 'error', '-f', 'lavfi', '-i', 'anoisesrc=d=30:c=white:r=44100', '-c:a', 'aac', '-b:a', '256k', '-metadata', 'title=Big', f]);
    const bytes = new Uint8Array(fs.readFileSync(f));
    const r = readTags(bytes.subarray(0, 256 * 1024));
    check('m4a with moov at the end beyond 256 KB gives {} or tags, no throw', typeof r === 'object');
    eq('same file, whole bytes', readTags(bytes).title, 'Big');
  } catch (e) { check('big m4a', false, String(e.message).slice(0, 200)); }
}

console.log(failed ? `\n${failed} FAILED` : '\nall ok');
process.exit(failed ? 1 : 0);
