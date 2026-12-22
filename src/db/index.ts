import { createDefaultPersistence, MemoryPersistence, type BinaryPersistenceAdapter } from './persistence';
import {
  CampaignRepository,
  CharacterRepository,
  EncounterRepository,
  TransactionRepository,
} from './repositories';
import { RedDeckDatabase } from './sqliteClient';
import type { DatabaseStatus } from './types';

export * from './types';
export * from './portability';
export { CURRENT_SCHEMA_VERSION, MIGRATIONS } from './migrations';
export {
  createDefaultPersistence,
  IndexedDbPersistence,
  MemoryPersistence,
  type BinaryPersistenceAdapter,
} from './persistence';
export { isValidSqliteBytes, RedDeckDatabase } from './sqliteClient';
export {
  CampaignRepository,
  CharacterRepository,
  EncounterRepository,
  TransactionRepository,
} from './repositories';

export class RedDeckStore {
  readonly database: RedDeckDatabase;
  readonly campaigns: CampaignRepository;
  readonly characters: CharacterRepository;
  readonly transactions: TransactionRepository;
  readonly encounters: EncounterRepository;

  constructor(persistence: BinaryPersistenceAdapter = createDefaultPersistence()) {
    this.database = new RedDeckDatabase(persistence);
    this.campaigns = new CampaignRepository(this.database);
    this.characters = new CharacterRepository(this.database);
    this.transactions = new TransactionRepository(this.database);
    this.encounters = new EncounterRepository(this.database);
  }

  async init(): Promise<void> {
    await this.database.init();
  }

  getStatus(): DatabaseStatus {
    return this.database.getStatus();
  }

  exportSqliteBytes(): Uint8Array {
    return this.database.exportBytes();
  }

  async importSqliteBytes(bytes: Uint8Array): Promise<void> {
    await this.database.importBytes(bytes);
  }

  async reset(): Promise<void> {
    await this.database.reset();
  }

  close(): void {
    this.database.close();
  }
}

let defaultStore: RedDeckStore | null = null;

export function getDefaultStore(): RedDeckStore {
  if (!defaultStore) {
    defaultStore = new RedDeckStore();
  }
  return defaultStore;
}

export function createInMemoryStore(): RedDeckStore {
  return new RedDeckStore(new MemoryPersistence());
}
