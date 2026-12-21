import initSqlJs, { type BindParams, type Database, type SqlJsStatic } from 'sql.js';
import sqlWasmUrl from 'sql.js/dist/sql-wasm.wasm?url';
import { runMigrations } from './migrations';
import { createDefaultPersistence, type BinaryPersistenceAdapter } from './persistence';
import type { DatabaseStatus } from './types';

const SQLITE_MAGIC_HEADER = 'SQLite format 3\0';

let sqlJsPromise: Promise<SqlJsStatic> | null = null;

async function loadSqlJs(): Promise<SqlJsStatic> {
  if (!sqlJsPromise) {
    const isTestEnv = import.meta.env.MODE === 'test';
    sqlJsPromise = initSqlJs(
      isTestEnv
        ? undefined
        : {
            locateFile: () => sqlWasmUrl,
          },
    );
  }
  return sqlJsPromise;
}

export function isValidSqliteBytes(bytes: Uint8Array): boolean {
  if (bytes.byteLength < SQLITE_MAGIC_HEADER.length) {
    return false;
  }
  for (let i = 0; i < SQLITE_MAGIC_HEADER.length; i += 1) {
    if (bytes[i] !== SQLITE_MAGIC_HEADER.charCodeAt(i)) {
      return false;
    }
  }
  return true;
}

export class RedDeckDatabase {
  private readonly persistence: BinaryPersistenceAdapter;
  private sql: SqlJsStatic | null = null;
  private db: Database | null = null;
  private schemaVersion = 0;
  private persistedBytes = 0;
  private initPromise: Promise<void> | null = null;

  constructor(persistence: BinaryPersistenceAdapter = createDefaultPersistence()) {
    this.persistence = persistence;
  }

  async init(): Promise<void> {
    if (this.db) {
      return;
    }
    if (!this.initPromise) {
      this.initPromise = this.performInit();
    }
    await this.initPromise;
  }

  private async performInit(): Promise<void> {
    this.sql = await loadSqlJs();
    const saved = await this.persistence.load();
    const initialBytes = saved && isValidSqliteBytes(saved) ? saved : undefined;

    this.db = initialBytes ? new this.sql.Database(initialBytes) : new this.sql.Database();
    this.db.run('PRAGMA foreign_keys = ON;');
    this.schemaVersion = runMigrations(this.db);

    await this.persist();
  }

  private requireDb(): Database {
    if (!this.db) {
      throw new Error('RedDeckDatabase is not initialized. Call init() first.');
    }
    return this.db;
  }

  getStatus(): DatabaseStatus {
    return {
      engine: 'sqlite-wasm',
      persistenceMode: this.persistence.mode,
      ready: this.db !== null,
      schemaVersion: this.schemaVersion,
      persistedBytes: this.persistedBytes,
    };
  }

  queryAll<T extends Record<string, unknown>>(sql: string, params?: BindParams): T[] {
    const db = this.requireDb();
    const stmt = db.prepare(sql);
    const rows: T[] = [];
    try {
      if (params !== undefined) {
        stmt.bind(params);
      }
      while (stmt.step()) {
        rows.push(stmt.getAsObject() as T);
      }
    } finally {
      stmt.free();
    }
    return rows;
  }

  queryOne<T extends Record<string, unknown>>(sql: string, params?: BindParams): T | null {
    const rows = this.queryAll<T>(sql, params);
    return rows.length > 0 ? rows[0] : null;
  }

  execute(sql: string, params?: BindParams): void {
    const db = this.requireDb();
    db.run(sql, params);
  }

  getModifiedRowsCount(): number {
    return this.requireDb().getRowsModified();
  }

  transaction<T>(work: () => T): T {
    const db = this.requireDb();
    db.run('BEGIN TRANSACTION;');
    try {
      const result = work();
      db.run('COMMIT;');
      return result;
    } catch (error) {
      db.run('ROLLBACK;');
      throw error;
    }
  }

  exportBytes(): Uint8Array {
    return this.requireDb().export();
  }

  async persist(): Promise<void> {
    const bytes = this.exportBytes();
    this.persistedBytes = bytes.byteLength;
    await this.persistence.save(bytes);
  }

  async importBytes(bytes: Uint8Array): Promise<void> {
    if (!isValidSqliteBytes(bytes)) {
      throw new Error('Arquivo de backup inválido. Selecione um arquivo exportado pelo RED_Deck.');
    }

    await this.init();
    if (!this.sql) {
      throw new Error('SQLite WASM runtime is not available.');
    }

    const candidate = new this.sql.Database(bytes);
    try {
      candidate.run('PRAGMA foreign_keys = ON;');
      const nextVersion = runMigrations(candidate);

      this.db?.close();
      this.db = candidate;
      this.schemaVersion = nextVersion;
      await this.persist();
    } catch (error) {
      candidate.close();
      throw error;
    }
  }

  async reset(): Promise<void> {
    await this.init();
    if (!this.sql) {
      throw new Error('SQLite WASM runtime is not available.');
    }

    this.db?.close();
    this.db = new this.sql.Database();
    this.db.run('PRAGMA foreign_keys = ON;');
    this.schemaVersion = runMigrations(this.db);
    await this.persistence.clear();
    await this.persist();
  }

  close(): void {
    this.db?.close();
    this.db = null;
    this.initPromise = null;
  }
}
