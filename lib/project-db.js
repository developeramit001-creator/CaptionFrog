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
export const listProjects = async () => { await pruneRecent(); return tx(['projects'], 'readonly', t => t.objectStore('projects').getAll()); };
export const deleteProject = id => tx(['projects', 'media', 'cache'], 'readwrite', t => { for (const name of ['projects', 'media', 'cache']) t.objectStore(name).delete(id); t.objectStore('cache').delete(id + ':export'); });
export async function fingerprint(file, sourceBytes) {
  const bytes = await crypto.subtle.digest('SHA-256', sourceBytes ?? await file.arrayBuffer());
  return Array.from(new Uint8Array(bytes), b => b.toString(16).padStart(2, '0')).join('');
}


// Keep five recent projects, preserving transcription cache on eviction.
export async function pruneRecent(keepId) {
  const db = await open();
  return new Promise((resolve, reject) => {
    const t = db.transaction(['projects','media','cache'], 'readwrite');
    const p = t.objectStore('projects'), m = t.objectStore('media'), c = t.objectStore('cache');
    const a = p.getAll(), b = m.getAllKeys();
    t.oncomplete = () => resolve();
    t.onabort = t.onerror = () => reject(t.error || new Error('Cleanup failed'));
    b.onsuccess = () => {
      const keys = new Set(b.result);
      const rows = a.result.filter(x => keys.has(x.id)).sort((x,y) => (y.id === keepId) - (x.id === keepId) || (y.updated || 0) - (x.updated || 0));
      const keep = new Set(rows.slice(0,5).map(x => x.id));
      if (keepId && keys.has(keepId)) { if (!keep.has(keepId) && keep.size >= 5) keep.delete(rows[4].id); keep.add(keepId); }
      for (const row of a.result) if (!keep.has(row.id)) { p.delete(row.id); c.delete(row.id + ':export'); }
      for (const id of keys) if (!keep.has(id)) { m.delete(id); c.delete(id + ':export'); }
    };
  });
}
export async function saveRecentMedia(id, file) {
  const existing = await getLocal('media', id);
  if (existing) return;
  const estimate = await globalThis.navigator?.storage?.estimate?.().catch(() => null);
  // Avoid deleting existing projects if this file cannot fit. Browser quota is authoritative.
  if (estimate && Number.isFinite(estimate.quota) && Number.isFinite(estimate.usage) && file.size > estimate.quota - estimate.usage) throw new Error('Insufficient local storage; session-only editing available.');
  await putLocal('media', id, file);
}