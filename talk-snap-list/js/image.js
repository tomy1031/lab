// Pictures: shrink, make the little one for the list, read a photo from a file.
const blobOf = (canvas, q) => new Promise((ok, no) => canvas.toBlob((b) => (b ? ok(b) : no(new Error('no picture'))), 'image/jpeg', q));

async function load(blob) {
  const url = URL.createObjectURL(blob);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return img; // drawn the right way up: browsers follow the photo's own rotation note
  } finally { setTimeout(() => URL.revokeObjectURL(url), 10000); }
}

function draw(img, w0, h0, max) {
  const k = Math.min(1, max / Math.max(w0, h0));
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w0 * k)); c.height = Math.max(1, Math.round(h0 * k));
  const g = c.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
  g.imageSmoothingQuality = 'high';
  g.drawImage(img, 0, 0, c.width, c.height);
  return c;
}

/** → { blob, w, h, thumb } ready for the store. */
export async function readyPhoto(blob, max = 1280) {
  const img = await load(blob);
  const w = img.naturalWidth, h = img.naturalHeight;
  let out = { blob, w, h };
  if (blob.type !== 'image/jpeg' || Math.max(w, h) > max) {
    const c = draw(img, w, h, max);
    out = { blob: await blobOf(c, 0.86), w: c.width, h: c.height };
    c.width = c.height = 0; // give the memory back at once (iPhones are strict about it)
  }
  const t = draw(img, w, h, 360);
  out.thumb = t.toDataURL('image/jpeg', 0.72);
  t.width = t.height = 0;
  return out;
}

export async function shrink(photo, max = 800) {
  if (Math.max(photo.w, photo.h) <= max) return photo;
  const c = draw(await load(photo.blob), photo.w, photo.h, max);
  const out = { blob: await blobOf(c, 0.82), w: c.width, h: c.height };
  c.width = c.height = 0;
  return out;
}
