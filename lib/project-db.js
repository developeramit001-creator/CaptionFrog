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
