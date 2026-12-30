// Separate database from the caption projects (lib/project-db.js), so existing projects are never migrated or touched.
const DB = 'captionfrog-tools-v1';
let connection;
function open() {
  if (!connection) connection = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => { req.result.createObjectStore('source'); req.result.createObjectStore('results'); };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  }).catch(e => { connection = null; throw e; });
  return connection;
}
async function tx(names, mode, action) {
  const db = await open();
  return new Promise((resolve, reject) => {
    const t = db.transaction(names, mode); let request;
    t.oncomplete = () => resolve(request?.result);
    t.onabort = t.onerror = () => reject(t.error || new Error('Local storage failed.'));
    request = action(t);
  });
}

export const newMediaId = file => `${file.size}-${file.lastModified}-${globalThis.crypto?.randomUUID?.() || Math.random().toString(36).slice(2)}`;

export const loadSource = () => tx(['source'], 'readonly', t => t.objectStore('source').get('current'));
// Replacing the source drops every cached result, so results can never belong to another file.
export const saveSource = (file, id = newMediaId(file)) => tx(['source', 'results'], 'readwrite', t => {
  t.objectStore('results').clear();
  t.objectStore('source').put({ id, file, name: file.name, type: file.type }, 'current');
}).then(() => id);
// Moves on to a result (or back to the original) without dropping anything cached.
export const putSource = record => tx(['source'], 'readwrite', t => t.objectStore('source').put(record, 'current'));
export const clearStored = () => tx(['source', 'results'], 'readwrite', t => { t.objectStore('source').clear(); t.objectStore('results').clear(); });
export const getResult = (id, key) => tx(['results'], 'readonly', t => t.objectStore('results').get(`${id}|${key}`));
export const putResult = (id, key, value) => tx(['results'], 'readwrite', t => t.objectStore('results').put(value, `${id}|${key}`));
