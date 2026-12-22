import type { Expense } from '@/lib/expense';
import { DEFAULT_SETTINGS, type Settings, type Storage } from './types';

/**
 * SQLite in the browser needs headers that Safari does not support,
 * so the web app uses IndexedDB. It works offline and on iPhones too.
 */
let opening: Promise<IDBDatabase> | null = null;

function database(): Promise<IDBDatabase> {
  opening ??= new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open('viyadam', 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore('expenses', { keyPath: 'id' });
      request.result.createObjectStore('settings');
    };
    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => db.close();
      db.onclose = () => (opening = null);
      resolve(db);
    };
    request.onerror = () => reject(request.error);
  }).catch((error) => {
    opening = null;
    throw error;
  });
  return opening;
}

async function write(store: 'expenses' | 'settings', work: (s: IDBObjectStore) => void): Promise<void> {
  const db = await database();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, 'readwrite');
    tx.oncomplete = () => resolve();
    tx.onerror = tx.onabort = () => reject(tx.error);
    work(tx.objectStore(store));
  });
}

const result = <T>(request: IDBRequest<T>) =>
  new Promise<T>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });

export const storage: Storage = {
  async load() {
    const db = await database();
    const tx = db.transaction(['expenses', 'settings']);
    const [expenses, saved] = await Promise.all([
      result<Expense[]>(tx.objectStore('expenses').getAll()),
      result<Partial<Settings> | undefined>(tx.objectStore('settings').get('main')),
    ]);
    return { expenses, settings: { ...DEFAULT_SETTINGS, ...saved } };
  },
  async put(expenses) {
    await write('expenses', (s) => expenses.forEach((e) => s.put(e)));
    // Ask the browser not to clear our data when the phone runs low on space.
    navigator.storage?.persist?.().catch(() => {});
  },
  remove: (id) => write('expenses', (s) => void s.delete(id)),
  saveSettings: (settings) => write('settings', (s) => void s.put(settings, 'main')),
  clear: () => write('expenses', (s) => void s.clear()),
};
