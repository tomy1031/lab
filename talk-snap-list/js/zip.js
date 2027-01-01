// A small ZIP writer and reader (no zip64): enough for .xlsx files and for the backup file.
// Photos are stored as they are (JPEG does not shrink); XML and JSON are deflated where the browser can.

const TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

export function crc32(bytes) {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) c = TABLE[(c ^ bytes[i]) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

const enc = new TextEncoder();
const dec = new TextDecoder();

async function through(bytes, stream) {
  const res = new Response(new Blob([bytes]).stream().pipeThrough(stream));
  return new Uint8Array(await res.arrayBuffer());
}

async function deflate(bytes) {
  try {
    if (typeof CompressionStream === 'undefined') return null;
    const out = await through(bytes, new CompressionStream('deflate-raw'));
    return out.length < bytes.length ? out : null;
  } catch { return null; }
}

const toBytes = async (data) => {
  if (typeof data === 'string') return enc.encode(data);
  if (data instanceof Uint8Array) return data;
  if (data instanceof ArrayBuffer) return new Uint8Array(data);
  return new Uint8Array(await data.arrayBuffer());
};

/** Add files one at a time; finish() gives the Blob. */
export class ZipWriter {
  constructor(now = new Date()) {
    this.parts = [];
    this.central = [];
    this.offset = 0;
    this.time = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1);
    this.date = ((Math.max(1980, now.getFullYear()) - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();
  }

  async add(name, data, { compress = typeof data === 'string' } = {}) {
    const raw = await toBytes(data);
    const packed = compress ? await deflate(raw) : null;
    const body = packed || raw;
    const nameBytes = enc.encode(name);
    const head = new DataView(new ArrayBuffer(30));
    head.setUint32(0, 0x04034b50, true);
    head.setUint16(4, 20, true);
    head.setUint16(6, 0x0800, true); // names are UTF-8
    head.setUint16(8, packed ? 8 : 0, true);
    head.setUint16(10, this.time, true);
    head.setUint16(12, this.date, true);
    head.setUint32(14, crc32(raw), true);
    head.setUint32(18, body.length, true);
    head.setUint32(22, raw.length, true);
    head.setUint16(26, nameBytes.length, true);
    const cen = new DataView(new ArrayBuffer(46));
    cen.setUint32(0, 0x02014b50, true);
    cen.setUint16(4, 20, true);
    for (let i = 4; i < 30; i += 2) cen.setUint16(i + 2, head.getUint16(i, true), true);
    cen.setUint32(42, this.offset, true);
    // one Blob per file, so a long list of photos does not have to sit in memory twice
    this.parts.push(new Blob([head.buffer, nameBytes, body]));
    this.central.push(cen.buffer, nameBytes);
    this.offset += 30 + nameBytes.length + body.length;
  }

  finish(type = 'application/zip') {
    const size = this.central.reduce((n, p) => n + p.byteLength, 0);
    const end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, 0x06054b50, true);
    end.setUint16(8, this.central.length / 2, true);
    end.setUint16(10, this.central.length / 2, true);
    end.setUint32(12, size, true);
    end.setUint32(16, this.offset, true);
    return new Blob([...this.parts, ...this.central, end.buffer], { type });
  }
}

/** Read a ZIP from a Blob. Resolves to { names, bytes(name), text(name) }; throws if it is not a ZIP. */
export async function readZip(blob) {
  const slice = async (a, b) => new Uint8Array(await blob.slice(a, b).arrayBuffer());
  const tailAt = Math.max(0, blob.size - 65557);
  const tail = await slice(tailAt, blob.size);
  let e = tail.length - 22;
  const sig = (u8, i, s) => u8[i] === (s & 255) && u8[i + 1] === ((s >> 8) & 255) && u8[i + 2] === ((s >> 16) & 255) && u8[i + 3] === ((s >>> 24) & 255);
  while (e >= 0 && !sig(tail, e, 0x06054b50)) e--;
  if (e < 0) throw new Error('not a zip');
  const ev = new DataView(tail.buffer, tail.byteOffset + e);
  const count = ev.getUint16(10, true), cSize = ev.getUint32(12, true), cAt = ev.getUint32(16, true);
  const cen = await slice(cAt, cAt + cSize);
  const cv = new DataView(cen.buffer, cen.byteOffset);
  const files = new Map();
  for (let i = 0, p = 0; i < count; i++) {
    if (!sig(cen, p, 0x02014b50)) throw new Error('broken zip');
    const n = cv.getUint16(p + 28, true);
    files.set(dec.decode(cen.subarray(p + 46, p + 46 + n)), {
      method: cv.getUint16(p + 10, true), crc: cv.getUint32(p + 16, true), size: cv.getUint32(p + 20, true), at: cv.getUint32(p + 42, true),
    });
    p += 46 + n + cv.getUint16(p + 30, true) + cv.getUint16(p + 32, true);
  }
  const bytes = async (name) => {
    const f = files.get(name);
    if (!f) return null;
    const h = await slice(f.at, f.at + 30);
    const hv = new DataView(h.buffer, h.byteOffset);
    const from = f.at + 30 + hv.getUint16(26, true) + hv.getUint16(28, true);
    let out = await slice(from, from + f.size);
    if (f.method === 8) out = await through(out, new DecompressionStream('deflate-raw'));
    else if (f.method !== 0) throw new Error('unknown zip method');
    if (crc32(out) !== f.crc) throw new Error('damaged file');
    return out;
  };
  return { names: [...files.keys()], bytes, text: async (name) => { const b = await bytes(name); return b && dec.decode(b); } };
}
