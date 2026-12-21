export interface BinaryPersistenceAdapter {
  readonly mode: 'indexeddb' | 'memory';
  load(): Promise<Uint8Array | null>;
  save(bytes: Uint8Array): Promise<void>;
  clear(): Promise<void>;
}

const IDB_NAME = 'red_deck_sqlite';
const IDB_STORE = 'snapshots';
const IDB_KEY = 'main';

export class MemoryPersistence implements BinaryPersistenceAdapter {
  readonly mode = 'memory' as const;
  private snapshot: Uint8Array | null = null;

  async load(): Promise<Uint8Array | null> {
    return this.snapshot ? new Uint8Array(this.snapshot) : null;
  }

  async save(bytes: Uint8Array): Promise<void> {
    this.snapshot = new Uint8Array(bytes);
  }

  async clear(): Promise<void> {
    this.snapshot = null;
  }
}

export class IndexedDbPersistence implements BinaryPersistenceAdapter {
  readonly mode = 'indexeddb' as const;

  private openDb(): Promise<IDBDatabase> {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(IDB_NAME, 1);

      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };

      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error ?? new Error('Failed to open IndexedDB'));
    });
  }

  async load(): Promise<Uint8Array | null> {
    const db = await this.openDb();
    try {
      return await new Promise<Uint8Array | null>((resolve, reject) => {
        const tx = db.transaction(IDB_STORE, 'readonly');
        const store = tx.objectStore(IDB_STORE);
        const req = store.get(IDB_KEY);

        req.onsuccess = () => {
          const result = req.result;
          if (result instanceof Uint8Array) {
            resolve(new Uint8Array(result));
          } else if (result instanceof ArrayBuffer) {
            resolve(new Uint8Array(result));
          } else {
            resolve(null);
          }
        };
        req.onerror = () => reject(req.error ?? new Error('Failed to read SQLite snapshot'));
      });
    } finally {
      db.close();
    }
  }

  async save(bytes: Uint8Array): Promise<void> {
    const db = await this.openDb();
    try {
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(IDB_STORE, 'readwrite');
        const store = tx.objectStore(IDB_STORE);
        store.put(new Uint8Array(bytes), IDB_KEY);

        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error ?? new Error('Failed to persist SQLite snapshot'));
      });
    } finally {
      db.close();
    }
  }

  async clear(): Promise<void> {
    const db = await this.openDb();
    try {
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(IDB_STORE, 'readwrite');
        const store = tx.objectStore(IDB_STORE);
        store.delete(IDB_KEY);

        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error ?? new Error('Failed to clear SQLite snapshot'));
      });
    } finally {
      db.close();
    }
  }
}

export function createDefaultPersistence(): BinaryPersistenceAdapter {
  if (typeof indexedDB !== 'undefined') {
    return new IndexedDbPersistence();
  }
  return new MemoryPersistence();
}
