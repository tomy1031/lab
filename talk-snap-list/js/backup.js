// The backup file: one file that holds the whole list with its photos, to keep, send or open again later.
// Inside it is a ZIP (list.json and photos/<id>.jpg). It gets its own ending so phones do not unpack it by themselves.
// The Gemini key is never in it.
import { ZipWriter, readZip } from './zip.js';
import { cleanFeatures, cleanName, cleanQty, cleanText } from './store.js';

export const BACKUP_EXT = '.mimilist';
export const BACKUP_TYPE = 'application/octet-stream';

export async function makeBackup(store, onStep = () => {}) {
  const zip = new ZipWriter();
  const items = [];
  const list = [...store.items];
  for (let i = 0; i < list.length; i++) {
    const it = list[i];
    const photo = await store.photo(it);
    if (photo) await zip.add(`photos/${it.id}.jpg`, photo.blob);
    items.push({ id: it.id, order: it.order, name: it.name, features: it.features, qty: it.qty, said: it.said, by: it.by, thumb: photo ? it.thumb : '', photo: photo ? { w: it.photo.w, h: it.photo.h } : null, createdAt: it.createdAt, updatedAt: it.updatedAt });
    onStep(i + 1, list.length);
  }
  await zip.add('list.json', JSON.stringify({ app: 'mimi-list', version: 1, savedAt: new Date().toISOString(), items }));
  return zip.finish(BACKUP_TYPE);
}

const isJpeg = (b) => b && b.length > 3 && b[0] === 0xff && b[1] === 0xd8;
const num = (n, d) => (Number.isFinite(Number(n)) && Number(n) > 0 ? Number(n) : d);

/** Reads a backup file. Resolves to [{ item, photo }]; throws when the file is not one or is damaged. */
export async function readBackup(file) {
  const zip = await readZip(file);
  // someone may have unpacked the file and packed it again inside a folder
  const listName = zip.names.find((n) => n === 'list.json') || zip.names.find((n) => n.endsWith('/list.json'));
  if (!listName) throw new Error('no list');
  const base = listName.slice(0, -'list.json'.length);
  const data = JSON.parse(await zip.text(listName));
  if (data?.app !== 'mimi-list' || !Array.isArray(data.items)) throw new Error('not a backup');
  const rows = [], seen = new Set();
  for (const r of data.items) {
    const id = typeof r?.id === 'string' && /^[\w-]{3,60}$/.test(r.id) ? r.id : null;
    if (!id || seen.has(id)) continue;
    seen.add(id);
    const bytes = r.photo ? await zip.bytes(`${base}photos/${id}.jpg`) : null;
    const ok = isJpeg(bytes);
    const at = num(r.createdAt, Date.now());
    rows.push({
      item: {
        id, order: num(r.order, at), name: cleanName(r.name), features: cleanFeatures(r.features), qty: cleanQty(r.qty), said: cleanText(r.said, 2000),
        thumb: ok && typeof r.thumb === 'string' && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(r.thumb) ? r.thumb : '',
        photo: ok ? { w: num(r.photo.w, 1), h: num(r.photo.h, 1) } : null, ...(['gemini', 'app', 'hand'].includes(r.by) ? { by: r.by } : {}), createdAt: at, updatedAt: num(r.updatedAt, at),
      },
      photo: ok ? new Blob([bytes], { type: 'image/jpeg' }) : null,
    });
  }
  return rows;
}
