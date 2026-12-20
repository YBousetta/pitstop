// Photos and scans live on this phone only (IndexedDB). The synced data just remembers
// that a file exists, so the shared JSON stays small.

const DB = 'pitstop-files';
let dbp = null;

function open() {
  if (!dbp) {
    dbp = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB, 1);
      req.onupgradeneeded = () => req.result.createObjectStore('files');
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }
  return dbp;
}

async function tx(mode, fn) {
  const db = await open();
  return new Promise((resolve, reject) => {
    const t = db.transaction('files', mode);
    const r = fn(t.objectStore('files'));
    t.oncomplete = () => resolve(r?.result);
    t.onerror = () => reject(t.error);
  });
}

export const putFile = (key, blob) => tx('readwrite', (s) => s.put(blob, key)).catch(() => null);
export const getFile = (key) => tx('readonly', (s) => s.get(key)).catch(() => null);
export const delFile = (key) => tx('readwrite', (s) => s.delete(key)).catch(() => null);

// Object URLs for files already loaded, so views can show them synchronously.
const urls = new Map();
export const urlFor = (key) => urls.get(key)?.url || '';
export const typeFor = (key) => urls.get(key)?.type || '';
export async function load(key) {
  if (urls.has(key)) return urls.get(key);
  const blob = await getFile(key);
  if (!blob) return null;
  const entry = { url: URL.createObjectURL(blob), type: blob.type, name: blob.name || '' };
  urls.set(key, entry);
  return entry;
}
export function forget(key) {
  const e = urls.get(key);
  if (e) URL.revokeObjectURL(e.url);
  urls.delete(key);
}

// Shrinks a picked photo so it stays small on the phone.
export function shrinkImage(file, max = 1280, quality = 0.82) {
  return new Promise((resolve) => {
    if (!file.type.startsWith('image/')) return resolve(file);
    const img = new Image();
    const src = URL.createObjectURL(file);
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * k);
      c.height = Math.round(img.height * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(src);
      c.toBlob((b) => resolve(b || file), 'image/jpeg', quality);
    };
    img.onerror = () => {
      URL.revokeObjectURL(src);
      resolve(file);
    };
    img.src = src;
  });
}
