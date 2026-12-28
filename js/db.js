/* Couche d'abstraction IndexedDB.
 * Toutes les données restent 100 % locales sur l'iPhone/PC.
 * Structure prête pour la V1.1/V2 (ex: ajout d'un store "templates" en DB_VERSION = 2).
 */

import { DEFAULT_EXERCISES, DEFAULT_SETTINGS } from './seed.js';

const DB_NAME = 'ironpace-db';
const DB_VERSION = 2;

export const STORES = [
  'exercises',
  'workouts',
  'sets',
  'runs',
  'manualPRs',
  'weekPlans',
  'settings'
];

let dbPromise = null;

export function openDB() {
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = (event) => {
      const db = event.target.result;

      if (!db.objectStoreNames.contains('exercises')) {
        const store = db.createObjectStore('exercises', { keyPath: 'id' });
        store.createIndex('category', 'category', { unique: false });
      }
      if (!db.objectStoreNames.contains('workouts')) {
        const store = db.createObjectStore('workouts', { keyPath: 'id' });
        store.createIndex('date', 'date', { unique: false });
      }
      if (!db.objectStoreNames.contains('sets')) {
        const store = db.createObjectStore('sets', { keyPath: 'id' });
        store.createIndex('workoutId', 'workoutId', { unique: false });
        store.createIndex('exerciseId', 'exerciseId', { unique: false });
        store.createIndex('date', 'date', { unique: false });
      }
      if (!db.objectStoreNames.contains('runs')) {
        const store = db.createObjectStore('runs', { keyPath: 'id' });
        store.createIndex('workoutId', 'workoutId', { unique: false });
        store.createIndex('date', 'date', { unique: false });
      }
      if (!db.objectStoreNames.contains('manualPRs')) {
        const store = db.createObjectStore('manualPRs', { keyPath: 'id' });
        store.createIndex('exerciseId', 'exerciseId', { unique: false });
      }
      if (!db.objectStoreNames.contains('weekPlans')) {
        db.createObjectStore('weekPlans', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('settings')) {
        db.createObjectStore('settings', { keyPath: 'id' });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });

  return dbPromise;
}

function runTx(storeName, mode, operation) {
  return openDB().then((db) => new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, mode);
    const store = tx.objectStore(storeName);
    const req = operation(store);

    tx.oncomplete = () => resolve(req ? req.result : undefined);
    tx.onerror = () => reject(tx.error || req?.error);
    tx.onabort = () => reject(tx.error);
  }));
}

export const db = {
  async init() {
    await openDB();
    await this.requestPersistentStorage();

    // Seed default exercises if empty, otherwise gently add missing V1.1 cardio types
    const existingExercises = await this.getAll('exercises');
    if (existingExercises.length === 0) {
      await this.bulkPut('exercises', DEFAULT_EXERCISES);
    } else {
      const existingMap = new Map(existingExercises.map((e) => [e.id, e]));
      const toUpsert = [];
      for (const def of DEFAULT_EXERCISES) {
        if (def.category === 'cardio') {
          const cur = existingMap.get(def.id);
          if (!cur) {
            toUpsert.push(def);
          } else if (!cur.cardioType && def.cardioType) {
            toUpsert.push({ ...cur, cardioType: def.cardioType });
          }
        }
      }
      if (toUpsert.length > 0) {
        await this.bulkPut('exercises', toUpsert);
      }
    }

    // Seed settings if missing
    const settings = await this.get('settings', 'app');
    if (!settings) {
      await this.put('settings', DEFAULT_SETTINGS);
    }
  },

  async requestPersistentStorage() {
    if (navigator.storage && typeof navigator.storage.persist === 'function') {
      try {
        return await navigator.storage.persist();
      } catch {
        return false;
      }
    }
    return false;
  },

  getAll(storeName) {
    return runTx(storeName, 'readonly', (store) => store.getAll());
  },

  get(storeName, id) {
    return runTx(storeName, 'readonly', (store) => store.get(id));
  },

  put(storeName, item) {
    return runTx(storeName, 'readwrite', (store) => store.put(item));
  },

  delete(storeName, id) {
    return runTx(storeName, 'readwrite', (store) => store.delete(id));
  },

  clear(storeName) {
    return runTx(storeName, 'readwrite', (store) => store.clear());
  },

  async bulkPut(storeName, items) {
    if (!items || items.length === 0) return;
    const database = await openDB();
    return new Promise((resolve, reject) => {
      const tx = database.transaction(storeName, 'readwrite');
      const store = tx.objectStore(storeName);
      for (const item of items) {
        store.put(item);
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  },

  async getSettings() {
    const saved = await this.get('settings', 'app');
    return { ...DEFAULT_SETTINGS, ...(saved || {}) };
  },

  async saveSettings(partial) {
    const current = await this.getSettings();
    const updated = { ...current, ...partial, id: 'app' };
    await this.put('settings', updated);
    return updated;
  },

  async exportSnapshot() {
    const data = {};
    for (const storeName of STORES) {
      data[storeName] = await this.getAll(storeName);
    }
    return data;
  },

  async replaceSnapshot(data) {
    for (const storeName of STORES) {
      if (Array.isArray(data[storeName])) {
        await this.clear(storeName);
        await this.bulkPut(storeName, data[storeName]);
      }
    }
    // Ensure settings exist after import
    const settings = await this.get('settings', 'app');
    if (!settings) {
      await this.put('settings', DEFAULT_SETTINGS);
    }
  },

  async mergeSnapshot(data) {
    const summary = {};
    for (const storeName of STORES) {
      if (Array.isArray(data[storeName])) {
        await this.bulkPut(storeName, data[storeName]);
        summary[storeName] = data[storeName].length;
      }
    }
    return summary;
  }
};
