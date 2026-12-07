const DB = 'captionfrog-projects-v1';
let connection;
function open() {
  if (!connection) connection = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => { for (const name of ['projects', 'media', 'cache']) req.result.createObjectStore(name); };
    req.onsuccess = () => { const db = req.result; db.onversionchange = () => { db.close(); connection = null; }; resolve(db); };
    req.onerror = () => reject(req.error);
  }).catch(e => { connection = null; throw e; });
  return connection;
}
async function tx(names, mode, action) {
  const db = await open();
  return new Promise((resolve, reject) => {
    const t = db.transaction(names, mode); let request;
    t.oncomplete = () => resolve(request?.result);
    t.onabort = t.onerror = () => reject(t.error || new Error('Local storage transaction failed.'));
    try { request = action(t); } catch (e) { t.abort(); reject(e); }
  });
}
export const getLocal = (store, key) => tx([store], 'readonly', t => t.objectStore(store).get(key));
export const putLocal = (store, key, value) => tx([store], 'readwrite', t => t.objectStore(store).put(value, key));
export const listProjects = () => tx(['projects'], 'readonly', t => t.objectStore('projects').getAll());
export const deleteProject = id => tx(['projects', 'media', 'cache'], 'readwrite', t => { for (const name of ['projects', 'media', 'cache']) t.objectStore(name).delete(id); t.objectStore('cache').delete(id + ':export'); });
export async function fingerprint(file) {
  const bytes = await crypto.subtle.digest('SHA-256', await file.arrayBuffer());
  return Array.from(new Uint8Array(bytes), b => b.toString(16).padStart(2, '0')).join('');
}

// Retain transcription cache when evicting old media. Explicit Delete still removes it.
export async function pruneRecent(keepId) {
  const db = await open();
  return new Promise((resolve, reject) => {
    const t = db.transaction(['projects', 'media', 'cache'], 'readwrite');
    const projects = t.objectStore('projects'), media = t.objectStore('media'), cache = t.objectStore('cache');
    const a = projects.getAll(), b = media.getAllKeys(), c = media.getAll(), d = cache.getAllKeys(), e = cache.getAll();
    let removed = 0;
    t.oncomplete = () => resolve(removed);
    t.onabort = t.onerror = () => reject(t.error || new Error('Storage cleanup failed'));
    e.onsuccess = () => {
      const sizes = new Map(b.result.map((k, i) => [k, c.result[i]?.size || 0]));
      const exportSizes = new Map(d.result.map((k, i) => [k, e.result[i]?.blob?.size || e.result[i]?.size || 0]));
      const rows = a.result.sort((x, y) => (y.id === keepId) - (x.id === keepId) || y.updated - x.updated);
      let total = 0, count = 0;
      for (const row of rows) {
        const bytes = (sizes.get(row.id) || 0) + (exportSizes.get(row.id + ':export') || 0);
        if (count < 5 && total + bytes <= 1000000000) { count++; total += bytes; continue; }
        projects.delete(row.id); media.delete(row.id); cache.delete(row.id + ':export'); removed++;
      }
    };
  });
}
