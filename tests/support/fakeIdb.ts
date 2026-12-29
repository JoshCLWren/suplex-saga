/** A minimal in-memory IndexedDB covering the objectStore/index reads the editor stores use. */
type Handler = ((event: unknown) => void) | null;

class Request<T = unknown> {
  result: T | undefined;
  error: unknown = null;
  onsuccess: Handler = null;
  onerror: Handler = null;
  onupgradeneeded: Handler = null;
}

function path(value: unknown, key: string): unknown {
  return value && typeof value === 'object' ? (value as Record<string, unknown>)[key] : undefined;
}

class Index {
  constructor(
    private readonly store: Store,
    private readonly keyPath: string
  ) {}
  getAll(query?: unknown) {
    const request = new Request<unknown[]>();
    queueMicrotask(() => {
      const values = [...this.store.records.values()].filter(
        (value) => query === undefined || path(value, this.keyPath) === query
      );
      request.result = values;
      request.onsuccess?.({ target: request });
    });
    return request;
  }
}

class Store {
  readonly records = new Map<unknown, unknown>();
  private readonly indexes = new Map<string, Index>();
  constructor(readonly keyPath: string | undefined) {}
  createIndex(name: string, keyPath: string) {
    this.indexes.set(name, new Index(this, keyPath));
    return this.indexes.get(name)!;
  }
  index(name: string) {
    const index = this.indexes.get(name);
    if (!index) throw new Error('No index ' + name);
    return index;
  }
  private keyOf(value: unknown, key?: unknown) {
    const resolved = key ?? (this.keyPath ? path(value, this.keyPath) : undefined);
    if (resolved === undefined) throw new Error('No key for value');
    return resolved;
  }
  put(value: unknown, key?: unknown) {
    const request = new Request();
    queueMicrotask(() => {
      this.records.set(this.keyOf(value, key), structuredClone(value));
      request.result = this.keyOf(value, key);
      request.onsuccess?.({ target: request });
    });
    return request;
  }
  add(value: unknown, key?: unknown) {
    return this.put(value, key);
  }
  get(key: unknown) {
    const request = new Request();
    queueMicrotask(() => {
      request.result = structuredClone(this.records.get(key));
      request.onsuccess?.({ target: request });
    });
    return request;
  }
  getAll() {
    const request = new Request<unknown[]>();
    queueMicrotask(() => {
      request.result = [...this.records.values()].map((value) => structuredClone(value));
      request.onsuccess?.({ target: request });
    });
    return request;
  }
  delete(key: unknown) {
    const request = new Request();
    queueMicrotask(() => {
      this.records.delete(key);
      request.onsuccess?.({ target: request });
    });
    return request;
  }
}

class Transaction {
  error: unknown = null;
  oncomplete: Handler = null;
  onabort: Handler = null;
  onerror: Handler = null;
  private readonly stores = new Map<string, Store>();
  constructor(db: Database, names: string[]) {
    for (const name of names) this.stores.set(name, db.store(name));
    setTimeout(() => this.oncomplete?.({ target: this }), 0);
  }
  objectStore(name: string) {
    const store = this.stores.get(name);
    if (!store) throw new Error('No object store ' + name);
    return store;
  }
}

class Database {
  readonly stores = new Map<string, Store>();
  onclose: Handler = null;
  onversionchange: Handler = null;
  readonly objectStoreNames = { contains: (name: string) => this.stores.has(name) };
  store(name: string) {
    const store = this.stores.get(name);
    if (!store) throw new Error('No object store ' + name);
    return store;
  }
  createObjectStore(name: string, options?: { keyPath?: string }) {
    const store = new Store(options?.keyPath);
    this.stores.set(name, store);
    return store;
  }
  transaction(names: string | string[]) {
    return new Transaction(this, Array.isArray(names) ? names : [names]);
  }
  close() {}
}

const databases = new Map<string, { db: Database; version: number }>();

export function fakeIndexedDB() {
  return {
    open(name: string, version = 1) {
      const request = new Request<Database>();
      queueMicrotask(() => {
        const entry = databases.get(name);
        if (!entry) {
          const db = new Database();
          databases.set(name, { db, version });
          request.result = db;
          request.onupgradeneeded?.({ target: request });
          request.onsuccess?.({ target: request });
          return;
        }
        request.result = entry.db;
        if (version > entry.version) {
          entry.version = version;
          request.onupgradeneeded?.({ target: request });
        }
        request.onsuccess?.({ target: request });
      });
      return request;
    },
  };
}

export function clearFakeIndexedDB() {
  databases.clear();
}
