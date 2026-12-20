let storage = null;
try {
    storage = new Promise((resolve, reject) => { let r = indexedDB.open('framelab-kiosk-v2', 1); r.onupgradeneeded = () => { r.result.createObjectStore('settings'); r.result.createObjectStore('gallery', { keyPath: 'id' }); }; r.onsuccess = () => resolve(r.result); r.onerror = () => reject(r.error); });
    storage.catch(() => { });
}
catch { }
export async function db(store, mode, fn) { if (!storage)
    throw Error('Browser storage unavailable'); let d = await storage; return new Promise((resolve, reject) => { let t = d.transaction(store, mode), r = fn(t.objectStore(store)); t.oncomplete = () => resolve(r.result); t.onabort = t.onerror = () => reject(t.error || Error('Storage failed')); }); }
