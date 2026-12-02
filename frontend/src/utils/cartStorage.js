const DB_NAME = 'printpro_cart_db';
const DB_VERSION = 1;
const STORE_NAME = 'carts';

const isValidCartItem = (item) =>
  Boolean(
    item &&
    typeof item === 'object' &&
    item.cartId !== undefined &&
    item.cartId !== null &&
    item.serviceId !== undefined &&
    item.serviceId !== null
  );

export function serializeCartItems(items = []) {
  if (!Array.isArray(items)) return [];

  return items.filter(isValidCartItem).map((item) => {
    const file = item.file && typeof item.file === 'object'
      ? {
          name: String(item.file.name || ''),
          size: Number(item.file.size || 0),
          type: String(item.file.type || 'application/pdf'),
          raw: typeof Blob !== 'undefined' && item.file.raw instanceof Blob ? item.file.raw : null
        }
      : null;

    return {
      ...item,
      file
    };
  });
}

export function hydrateCartItems(items = []) {
  if (!Array.isArray(items)) return [];

  return items.filter(isValidCartItem).map((item) => {
    if (!item.file || typeof item.file !== 'object') {
      return { ...item, file: null };
    }

    const hasRawBlob = typeof Blob !== 'undefined' && item.file.raw instanceof Blob;
    const isImage = String(item.file.type || '').startsWith('image/');
    const preview = hasRawBlob && isImage && typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function'
      ? URL.createObjectURL(item.file.raw)
      : null;

    return {
      ...item,
      file: {
        name: String(item.file.name || ''),
        size: Number(item.file.size || 0),
        type: String(item.file.type || 'application/pdf'),
        raw: hasRawBlob ? item.file.raw : null,
        preview,
        missingRaw: !hasRawBlob
      }
    };
  });
}

function createMemoryBackend() {
  const store = new Map();
  return {
    get: async (key) => store.get(key) ?? null,
    set: async (key, value) => {
      store.set(key, value);
    },
    del: async (key) => {
      store.delete(key);
    }
  };
}

function createIndexedDbBackend() {
  const memoryFallback = createMemoryBackend();
  let dbPromise = null;

  const openDb = () => {
    if (typeof indexedDB === 'undefined') {
      return Promise.resolve(null);
    }
    if (!dbPromise) {
      dbPromise = new Promise((resolve) => {
        try {
          const request = indexedDB.open(DB_NAME, DB_VERSION);
          request.onupgradeneeded = () => {
            const db = request.result;
            if (!db.objectStoreNames.contains(STORE_NAME)) {
              db.createObjectStore(STORE_NAME);
            }
          };
          request.onsuccess = () => resolve(request.result);
          request.onerror = () => resolve(null);
          request.onblocked = () => resolve(null);
        } catch {
          resolve(null);
        }
      });
    }
    return dbPromise;
  };

  const runTransaction = async (mode, executor, fallbackFn) => {
    const db = await openDb();
    if (!db) return fallbackFn();

    return new Promise((resolve, reject) => {
      try {
        const tx = db.transaction(STORE_NAME, mode);
        const store = tx.objectStore(STORE_NAME);
        const request = executor(store);
        request.onsuccess = () => resolve(request.result ?? null);
        request.onerror = () => reject(request.error);
      } catch (error) {
        reject(error);
      }
    }).catch(() => fallbackFn());
  };

  return {
    get: (key) => runTransaction('readonly', (store) => store.get(key), () => memoryFallback.get(key)),
    set: (key, value) => runTransaction('readwrite', (store) => store.put(value, key), () => memoryFallback.set(key, value)),
    del: (key) => runTransaction('readwrite', (store) => store.delete(key), () => memoryFallback.del(key))
  };
}

const buildStorageKey = (userId) => {
  if (userId === null || userId === undefined) return null;
  const normalized = String(userId).trim();
  return normalized ? `cart:user:${normalized}` : null;
};

export function createCartStorage(customBackend) {
  const backend = customBackend || createIndexedDbBackend();

  const loadUserCart = async (userId) => {
    const key = buildStorageKey(userId);
    if (!key) return [];
    const stored = await backend.get(key);
    return hydrateCartItems(stored);
  };

  const saveUserCart = async (userId, items) => {
    const key = buildStorageKey(userId);
    if (!key) return;
    const serialized = serializeCartItems(items);
    await backend.set(key, serialized);
  };

  const clearUserCart = async (userId) => {
    const key = buildStorageKey(userId);
    if (!key) return;
    await backend.del(key);
  };

  return { loadUserCart, saveUserCart, clearUserCart };
}

const defaultStorage = createCartStorage();

export const loadUserCart = defaultStorage.loadUserCart;
export const saveUserCart = defaultStorage.saveUserCart;
export const clearUserCart = defaultStorage.clearUserCart;
