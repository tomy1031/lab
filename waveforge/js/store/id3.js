// js/store/id3.js — title / artist from the first bytes of an audio file (pure: no DOM, runs in Node).
// ID3v2.2–2.4 (MP3 and others), MP4 / M4A atoms, Ogg Vorbis / Opus and FLAC Vorbis comments, WAV LIST INFO.
// Best effort: readTags never throws and returns {} when nothing is found.

const MAX_LEN = 200;

// ---------------------------------------------------------------------------------------------------------
// text helpers
// ---------------------------------------------------------------------------------------------------------

/** @type {Object<string, TextDecoder|null>} */
const decoderCache = {};
function decoder(label, opts) {
  const key = label + (opts && opts.fatal ? '!' : '');
  if (key in decoderCache) return decoderCache[key];
  let d = null;
  try { d = new TextDecoder(label, opts); } catch (e) { d = null; }
  decoderCache[key] = d;
  return d;
}

function latin1(b) {
  const d = decoder('windows-1252');
  if (d) return d.decode(b);
  let s = '';
  for (let i = 0; i < b.length; i++) s += String.fromCharCode(b[i]);
  return s;
}

function utf8(b) {
  const d = decoder('utf-8');
  if (d) return d.decode(b);
  return latin1(b);
}

function utf16(b, littleEndian) {
  let s = '';
  for (let i = 0; i + 1 < b.length; i += 2) {
    const u = littleEndian ? b[i] | (b[i + 1] << 8) : (b[i] << 8) | b[i + 1];
    s += String.fromCharCode(u);
  }
  return s;
}

const CJK = /[぀-ヿ㐀-鿿＀-￯]/;

/** Latin-1 text that is really Shift_JIS (common in old Japanese MP3s) is recovered when it decodes cleanly. */
function latinOrSjis(b) {
  let high = false;
  for (let i = 0; i < b.length; i++) if (b[i] >= 0x80) { high = true; break; }
  if (high) {
    const d = decoder('shift_jis');
    if (d) {
      const s = d.decode(b);
      if (!s.includes('�') && CJK.test(s)) return s;
    }
  }
  return latin1(b);
}

/** Bytes up to the first NUL. */
function cutNul(b) {
  const i = b.indexOf(0);
  return i < 0 ? b : b.subarray(0, i);
}

/** Collapse whitespace, drop control characters, cap the length. */
function clean(s) {
  if (typeof s !== 'string') return '';
  // eslint-disable-next-line no-control-regex
  s = s.replace(/[\u0000-\u001f\u007f﻿￾]/g, ' ').replace(/\s+/g, ' ').trim();
  const chars = Array.from(s);
  return chars.length > MAX_LEN ? chars.slice(0, MAX_LEN).join('').trim() : s;
}

/** Decode an ID3 text-frame body (encoding byte + text); first value only. */
function decodeId3Text(b) {
  if (b.length < 1) return '';
  const enc = b[0];
  let body = b.subarray(1);
  if (enc === 1 || enc === 2) {
    let le = true;
    if (body.length >= 2 && body[0] === 0xff && body[1] === 0xfe) { le = true; body = body.subarray(2); }
    else if (body.length >= 2 && body[0] === 0xfe && body[1] === 0xff) { le = false; body = body.subarray(2); }
    else if (enc === 2) le = false;
    let end = body.length - (body.length % 2);
    for (let i = 0; i + 1 < body.length; i += 2) if (body[i] === 0 && body[i + 1] === 0) { end = i; break; }
    return utf16(body.subarray(0, end), le);
  }
  body = cutNul(body);
  if (enc === 3) return utf8(body);
  return latinOrSjis(body);
}

// ---------------------------------------------------------------------------------------------------------
// ID3v2
// ---------------------------------------------------------------------------------------------------------

const u32 = (b, o) => ((b[o] * 0x1000000) + (b[o + 1] << 16) + (b[o + 2] << 8) + b[o + 3]);
const u32le = (b, o) => (b[o] + (b[o + 1] << 8) + (b[o + 2] << 16) + b[o + 3] * 0x1000000);
const syncsafe = (b, o) => ((b[o] & 0x7f) << 21) | ((b[o + 1] & 0x7f) << 14) | ((b[o + 2] & 0x7f) << 7) | (b[o + 3] & 0x7f);
const tag4 = (b, o) => String.fromCharCode(b[o], b[o + 1], b[o + 2], b[o + 3]);

/** Undo unsynchronisation (FF 00 → FF). */
function deUnsync(b) {
  const out = new Uint8Array(b.length);
  let n = 0;
  for (let i = 0; i < b.length; i++) {
    out[n++] = b[i];
    if (b[i] === 0xff && i + 1 < b.length && b[i + 1] === 0) i++;
  }
  return out.subarray(0, n);
}

/** Total size of an ID3v2 tag at the start of bytes (header included), or 0. */
function id3v2Size(b) {
  if (b.length < 10 || b[0] !== 0x49 || b[1] !== 0x44 || b[2] !== 0x33) return 0;
  if (b[3] === 0xff || (b[6] | b[7] | b[8] | b[9]) & 0x80) return 0;
  return 10 + syncsafe(b, 6) + ((b[3] === 4 && (b[5] & 0x10)) ? 10 : 0);
}

function readId3v2(b, out) {
  const ver = b[3];
  if (ver < 2 || ver > 4) return;
  const flags = b[5];
  const end = Math.min(b.length, 10 + syncsafe(b, 6));
  let body = b.subarray(10, end);
  if ((flags & 0x80) && ver < 4) body = deUnsync(body);
  let p = 0;
  if ((flags & 0x40) && ver >= 3) { // extended header
    if (body.length < 4) return;
    p = ver === 4 ? syncsafe(body, 0) : u32(body, 0) + 4;
  }
  const idLen = ver === 2 ? 3 : 4;
  const hdr = ver === 2 ? 6 : 10;
  const want = ver === 2 ? { TT2: 'title', TP1: 'artist' } : { TIT2: 'title', TPE1: 'artist' };
  while (p + hdr <= body.length) {
    if (body[p] === 0) break; // padding
    let id = '';
    for (let i = 0; i < idLen; i++) id += String.fromCharCode(body[p + i]);
    let size;
    if (ver === 2) size = (body[p + 3] << 16) | (body[p + 4] << 8) | body[p + 5];
    else if (ver === 3) size = u32(body, p + 4);
    else size = syncsafe(body, p + 4);
    const fflags = ver === 2 ? 0 : (body[p + 8] << 8) | body[p + 9];
    let ds = p + hdr;
    let de = Math.min(body.length, ds + size);
    if (size <= 0 && !want[id]) { p = ds; continue; }
    const key = want[id];
    if (key && !out[key] && de > ds) {
      let skip = false;
      let data = body.subarray(ds, de);
      if (ver === 3) {
        if (fflags & 0x00c0) skip = true; // compressed / encrypted
        else if (fflags & 0x0020) data = data.subarray(1);
      } else if (ver === 4) {
        if (fflags & 0x000c) skip = true; // compressed / encrypted
        else {
          if (fflags & 0x0040) data = data.subarray(1);
          if (fflags & 0x0001) data = data.subarray(4);
          if ((fflags & 0x0002) || (flags & 0x80)) data = deUnsync(data);
        }
      }
      if (!skip) { const s = clean(decodeId3Text(data)); if (s) out[key] = s; }
    }
    if (out.title && out.artist) return;
    p = ds + size;
  }
}

// ---------------------------------------------------------------------------------------------------------
// MP4 / M4A
// ---------------------------------------------------------------------------------------------------------

/** Iterate the atoms in b[start, end): returns [{type, bodyStart, bodyEnd}] (clamped to the bytes we have). */
function atoms(b, start, end) {
  const list = [];
  let p = start;
  end = Math.min(end, b.length);
  while (p + 8 <= end) {
    let size = u32(b, p);
    const type = tag4(b, p + 4);
    let hs = 8;
    if (size === 1) {
      if (p + 16 > end) break;
      size = u32(b, p + 8) * 0x100000000 + u32(b, p + 12);
      hs = 16;
    } else if (size === 0) size = end - p;
    if (size < hs) break;
    list.push({ type, bodyStart: p + hs, bodyEnd: Math.min(p + size, end), complete: p + size <= end });
    p += size;
  }
  return list;
}

function readMp4(b, out) {
  const top = atoms(b, 0, b.length);
  const moov = top.find((a) => a.type === 'moov');
  if (!moov) return;
  const udta = atoms(b, moov.bodyStart, moov.bodyEnd).find((a) => a.type === 'udta');
  const metaHolders = [];
  if (udta) metaHolders.push(udta);
  metaHolders.push(moov);
  for (const holder of metaHolders) {
    const meta = atoms(b, holder.bodyStart, holder.bodyEnd).find((a) => a.type === 'meta');
    if (!meta) continue;
    let s = meta.bodyStart;
    // ISO files have 4 bytes of version / flags; old QuickTime files go straight to 'hdlr'
    if (!(s + 8 <= meta.bodyEnd && tag4(b, s + 4) === 'hdlr')) s += 4;
    const ilst = atoms(b, s, meta.bodyEnd).find((a) => a.type === 'ilst');
    if (!ilst) continue;
    const found = {};
    for (const item of atoms(b, ilst.bodyStart, ilst.bodyEnd)) {
      const name = item.type === '©nam' ? 'title' : item.type === '©ART' ? 'artist' : item.type === 'aART' ? 'albumArtist' : null;
      if (!name || found[name]) continue;
      // the type string is read as latin1 above, so ©nam arrives as 0xA9 'nam'
      const data = atoms(b, item.bodyStart, item.bodyEnd).find((a) => a.type === 'data');
      if (!data || data.bodyStart + 8 > data.bodyEnd) continue;
      const s2 = clean(utf8(b.subarray(data.bodyStart + 8, data.bodyEnd)));
      if (s2) found[name] = s2;
    }
    if (found.title && !out.title) out.title = found.title;
    if ((found.artist || found.albumArtist) && !out.artist) out.artist = found.artist || found.albumArtist;
    if (out.title || out.artist) return;
  }
}

// ---------------------------------------------------------------------------------------------------------
// Vorbis comments (Ogg Vorbis / Opus, FLAC)
// ---------------------------------------------------------------------------------------------------------

/** Parse a Vorbis comment block starting at b[o] (vendor length first). Tolerates truncation. */
function parseVorbisComments(b, o, out) {
  if (o + 4 > b.length) return;
  const vlen = u32le(b, o);
  let p = o + 4 + vlen;
  if (p + 4 > b.length) return;
  const count = u32le(b, p);
  p += 4;
  for (let i = 0; i < count && p + 4 <= b.length; i++) {
    const len = u32le(b, p);
    p += 4;
    if (p + len > b.length) break;
    const raw = b.subarray(p, p + len);
    p += len;
    const eq = raw.indexOf(0x3d);
    if (eq <= 0) continue;
    let key = '';
    for (let k = 0; k < eq; k++) key += String.fromCharCode(raw[k]);
    key = key.toUpperCase();
    const field = key === 'TITLE' ? 'title' : key === 'ARTIST' ? 'artist' : null;
    if (!field || out[field]) continue;
    const s = clean(utf8(raw.subarray(eq + 1)));
    if (s) out[field] = s;
    if (out.title && out.artist) return;
  }
}

function readOgg(b, out) {
  let p = 0;
  let packetNo = 0;
  /** @type {Uint8Array[]} */
  let chunks = [];
  let have = 0;
  while (p + 27 <= b.length && b[p] === 0x4f && b[p + 1] === 0x67 && b[p + 2] === 0x67 && b[p + 3] === 0x53) {
    const nseg = b[p + 26];
    if (p + 27 + nseg > b.length) return;
    let q = p + 27 + nseg;
    for (let i = 0; i < nseg; i++) {
      const lace = b[p + 27 + i];
      const take = Math.min(lace, b.length - q);
      chunks.push(b.subarray(q, q + take));
      have += take;
      q += lace;
      if (lace < 255) { // packet complete
        packetNo++;
        if (packetNo === 2) { finishOgg(join(chunks, have), out); return; }
        chunks = []; have = 0;
      }
      if (q > b.length) { if (packetNo === 1) finishOgg(join(chunks, have), out); return; }
    }
    p = q;
  }
  if (packetNo === 1 && have) finishOgg(join(chunks, have), out); // truncated comment packet
}

function join(chunks, total) {
  if (chunks.length === 1) return chunks[0];
  const r = new Uint8Array(total);
  let n = 0;
  for (const c of chunks) { r.set(c, n); n += c.length; }
  return r;
}

function finishOgg(pkt, out) {
  const startsWith = (s) => { for (let i = 0; i < s.length; i++) if (pkt[i] !== s.charCodeAt(i)) return false; return true; };
  if (pkt.length > 7 && pkt[0] === 3 && startsWith('\u0003vorbis')) parseVorbisComments(pkt, 7, out);
  else if (pkt.length > 8 && startsWith('OpusTags')) parseVorbisComments(pkt, 8, out);
}

function readFlac(b, out) {
  let p = 4;
  while (p + 4 <= b.length) {
    const h = b[p];
    const type = h & 0x7f;
    const len = (b[p + 1] << 16) | (b[p + 2] << 8) | b[p + 3];
    if (type === 4) { parseVorbisComments(b.subarray(0, Math.min(b.length, p + 4 + len)), p + 4, out); return; }
    if (h & 0x80) return;
    p += 4 + len;
  }
}

// ---------------------------------------------------------------------------------------------------------
// WAV (RIFF LIST INFO)
// ---------------------------------------------------------------------------------------------------------

function decodeInfoText(raw) {
  raw = cutNul(raw);
  const d = decoder('utf-8', { fatal: true });
  if (d) { try { return d.decode(raw); } catch (e) { /* not UTF-8 */ } }
  return latinOrSjis(raw);
}

function readWav(b, out) {
  let p = 12;
  while (p + 8 <= b.length) {
    const id = tag4(b, p);
    const size = u32le(b, p + 4);
    const s = p + 8;
    if (id === 'LIST' && s + 4 <= b.length && tag4(b, s) === 'INFO') {
      let q = s + 4;
      const e = Math.min(b.length, s + size);
      while (q + 8 <= e) {
        const sid = tag4(b, q);
        const ssz = u32le(b, q + 4);
        const text = clean(decodeInfoText(b.subarray(q + 8, Math.min(e, q + 8 + ssz))));
        if (sid === 'INAM' && text && !out.title) out.title = text;
        else if (sid === 'IART' && text && !out.artist) out.artist = text;
        q += 8 + ssz + (ssz & 1);
      }
      return;
    }
    p = s + size + (size & 1);
  }
}

// ---------------------------------------------------------------------------------------------------------
// entry point
// ---------------------------------------------------------------------------------------------------------

function sniff(b, out) {
  const is = (o, s) => { for (let i = 0; i < s.length; i++) if (b[o + i] !== s.charCodeAt(i)) return false; return true; };
  if (is(0, 'OggS')) readOgg(b, out);
  else if (is(0, 'fLaC')) readFlac(b, out);
  else if (is(0, 'RIFF') && is(8, 'WAVE')) readWav(b, out);
  else if (b.length >= 12 && (is(4, 'ftyp') || is(4, 'moov') || is(4, 'mdat') || is(4, 'free') || is(4, 'wide') || is(4, 'skip'))) readMp4(b, out);
}

/**
 * Title and artist from the first bytes of an audio file. Best effort; never throws.
 * @param {Uint8Array} bytes  the beginning of the file (about 256 KB is enough for most files)
 * @returns {{title?: string, artist?: string}}
 */
export function readTags(bytes) {
  const out = {};
  try {
    let b = bytes;
    if (!b || typeof b.length !== 'number') return {};
    if (!(b instanceof Uint8Array)) b = new Uint8Array(b.buffer ? b.buffer : b);
    const idSize = id3v2Size(b);
    if (idSize) {
      try { readId3v2(b, out); } catch (e) { /* ignore */ }
      if (!out.title && !out.artist && idSize < b.length) {
        try { sniff(b.subarray(idSize), out); } catch (e) { /* ignore */ } // e.g. FLAC with a leading ID3 tag
      }
    } else {
      sniff(b, out);
    }
  } catch (e) { /* never throws */ }
  const r = {};
  if (out.title) r.title = out.title;
  if (out.artist) r.artist = out.artist;
  return r;
}
