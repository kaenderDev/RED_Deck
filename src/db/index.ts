/**
 * Client-side SQLite persistence layer entry point.
 * Full SQLite WASM (sql.js + IndexedDB/OPFS) schema and repositories are implemented in Issue #2.
 */
export interface StorageStatus {
  engine: 'sqlite-wasm';
  mode: 'local-browser';
  ready: boolean;
}

export const STORAGE_PLACEHOLDER_STATUS: StorageStatus = {
  engine: 'sqlite-wasm',
  mode: 'local-browser',
  ready: false,
};
