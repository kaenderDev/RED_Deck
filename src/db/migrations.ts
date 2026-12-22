import type { Database } from 'sql.js';

export interface Migration {
  version: number;
  description: string;
  upSql: string;
}

export const MIGRATIONS: Migration[] = [
  {
    version: 1,
    description: 'Initial Cyberpunk RED Core 2045 + Edgerunners 2070s relational schema',
    upSql: `
      CREATE TABLE IF NOT EXISTS campaigns (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        era TEXT NOT NULL DEFAULT '2045' CHECK (era IN ('2045', '2070s')),
        description TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS characters (
        id TEXT PRIMARY KEY,
        campaign_id TEXT NULL REFERENCES campaigns(id) ON DELETE SET NULL,
        handle TEXT NOT NULL,
        real_name TEXT NOT NULL DEFAULT '',
        era TEXT NOT NULL DEFAULT '2045' CHECK (era IN ('2045', '2070s')),
        portrait_url TEXT NOT NULL DEFAULT '',
        primary_role TEXT NOT NULL,
        current_hp INTEGER NOT NULL DEFAULT 35,
        current_luck INTEGER NOT NULL DEFAULT 5,
        current_humanity INTEGER NOT NULL DEFAULT 50,
        max_humanity_modifier INTEGER NOT NULL DEFAULT 0,
        eurobucks INTEGER NOT NULL DEFAULT 0,
        improvement_points INTEGER NOT NULL DEFAULT 0,
        reputation INTEGER NOT NULL DEFAULT 0,
        lifestyle TEXT NOT NULL DEFAULT 'Kibble',
        housing TEXT NOT NULL DEFAULT 'Cargo Container',
        notes TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS character_roles (
        id TEXT PRIMARY KEY,
        character_id TEXT NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
        role_name TEXT NOT NULL,
        rank INTEGER NOT NULL DEFAULT 4,
        is_primary INTEGER NOT NULL DEFAULT 0 CHECK (is_primary IN (0, 1)),
        details_json TEXT NOT NULL DEFAULT '{}'
      );

      CREATE TABLE IF NOT EXISTS character_stats (
        character_id TEXT NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
        stat_key TEXT NOT NULL CHECK (
          stat_key IN ('INT', 'REF', 'DEX', 'TECH', 'COOL', 'WILL', 'LUCK', 'MOVE', 'BODY', 'EMP')
        ),
        base_value INTEGER NOT NULL DEFAULT 5,
        temp_modifier INTEGER NOT NULL DEFAULT 0,
        PRIMARY KEY (character_id, stat_key)
      );

      CREATE TABLE IF NOT EXISTS character_skills (
        id TEXT PRIMARY KEY,
        character_id TEXT NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
        skill_id TEXT NOT NULL,
        level INTEGER NOT NULL DEFAULT 0,
        is_double_cost INTEGER NOT NULL DEFAULT 0 CHECK (is_double_cost IN (0, 1)),
        temp_modifier INTEGER NOT NULL DEFAULT 0,
        UNIQUE (character_id, skill_id)
      );

      CREATE TABLE IF NOT EXISTS character_lifepath (
        id TEXT PRIMARY KEY,
        character_id TEXT NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
        section TEXT NOT NULL,
        field_key TEXT NOT NULL,
        value TEXT NOT NULL DEFAULT '',
        notes TEXT NOT NULL DEFAULT ''
      );

      CREATE TABLE IF NOT EXISTS character_cyberware (
        id TEXT PRIMARY KEY,
        character_id TEXT NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
        item_id TEXT NOT NULL,
        name TEXT NOT NULL,
        category TEXT NOT NULL,
        era TEXT NOT NULL DEFAULT '2045' CHECK (era IN ('2045', '2070s')),
        is_borgware INTEGER NOT NULL DEFAULT 0 CHECK (is_borgware IN (0, 1)),
        is_free_creation INTEGER NOT NULL DEFAULT 0 CHECK (is_free_creation IN (0, 1)),
        parent_cyberware_id TEXT NULL REFERENCES character_cyberware(id) ON DELETE SET NULL,
        option_slots_used INTEGER NOT NULL DEFAULT 0,
        option_slots_provided INTEGER NOT NULL DEFAULT 0,
        humanity_loss INTEGER NOT NULL DEFAULT 0,
        max_humanity_penalty INTEGER NOT NULL DEFAULT 0,
        installed INTEGER NOT NULL DEFAULT 1 CHECK (installed IN (0, 1)),
        details_json TEXT NOT NULL DEFAULT '{}'
      );

      CREATE TABLE IF NOT EXISTS character_items (
        id TEXT PRIMARY KEY,
        character_id TEXT NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
        item_id TEXT NOT NULL,
        name TEXT NOT NULL,
        item_type TEXT NOT NULL,
        era TEXT NOT NULL DEFAULT '2045' CHECK (era IN ('2045', '2070s')),
        quantity INTEGER NOT NULL DEFAULT 1,
        equipped INTEGER NOT NULL DEFAULT 0 CHECK (equipped IN (0, 1)),
        is_homebrew INTEGER NOT NULL DEFAULT 0 CHECK (is_homebrew IN (0, 1)),
        sp_max INTEGER NULL,
        sp_current INTEGER NULL,
        ammo_current INTEGER NULL,
        ammo_max INTEGER NULL,
        ammo_type TEXT NULL,
        rebuild_type TEXT NOT NULL DEFAULT 'none' CHECK (rebuild_type IN ('none', 'power', 'smart', 'tech')),
        details_json TEXT NOT NULL DEFAULT '{}'
      );

      CREATE TABLE IF NOT EXISTS character_netrunning (
        id TEXT PRIMARY KEY,
        character_id TEXT NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
        entry_type TEXT NOT NULL CHECK (entry_type IN ('cyberdeck', 'program', 'hardware', 'quickhack')),
        item_id TEXT NOT NULL,
        name TEXT NOT NULL,
        tier TEXT NULL,
        rez_max INTEGER NULL,
        rez_current INTEGER NULL,
        active INTEGER NOT NULL DEFAULT 0 CHECK (active IN (0, 1)),
        details_json TEXT NOT NULL DEFAULT '{}'
      );

      CREATE TABLE IF NOT EXISTS character_injuries (
        id TEXT PRIMARY KEY,
        character_id TEXT NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
        location TEXT NOT NULL CHECK (location IN ('head', 'body')),
        injury_id TEXT NOT NULL,
        name TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'quick_fixed', 'treated')),
        effect_summary TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS character_humanity_log (
        id TEXT PRIMARY KEY,
        character_id TEXT NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
        delta INTEGER NOT NULL,
        reason TEXT NOT NULL,
        source_type TEXT NOT NULL,
        created_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_characters_campaign_id ON characters(campaign_id);
      CREATE INDEX IF NOT EXISTS idx_characters_era ON characters(era);
      CREATE INDEX IF NOT EXISTS idx_character_roles_char ON character_roles(character_id);
      CREATE INDEX IF NOT EXISTS idx_character_skills_char ON character_skills(character_id);
      CREATE INDEX IF NOT EXISTS idx_character_cyberware_char ON character_cyberware(character_id);
      CREATE INDEX IF NOT EXISTS idx_character_items_char ON character_items(character_id);
      CREATE INDEX IF NOT EXISTS idx_character_netrunning_char ON character_netrunning(character_id);
      CREATE INDEX IF NOT EXISTS idx_character_injuries_char ON character_injuries(character_id);
      CREATE INDEX IF NOT EXISTS idx_character_humanity_log_char ON character_humanity_log(character_id);
    `,
  },
  {
    version: 2,
    description: 'Add Eurobucks wallet transaction ledger per character',
    upSql: `
      CREATE TABLE IF NOT EXISTS character_transactions (
        id TEXT PRIMARY KEY,
        character_id TEXT NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
        delta INTEGER NOT NULL,
        description TEXT NOT NULL,
        category TEXT NOT NULL DEFAULT 'general',
        created_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_character_transactions_char ON character_transactions(character_id);
    `,
  },
  {
    version: 3,
    description: 'Add Encounter & Combat Tracker tables persisted in SQLite',
    upSql: `
      CREATE TABLE IF NOT EXISTS encounters (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        round INTEGER NOT NULL DEFAULT 1,
        active_turn_index INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS encounter_participants (
        id TEXT PRIMARY KEY,
        encounter_id TEXT NOT NULL REFERENCES encounters(id) ON DELETE CASCADE,
        character_id TEXT NULL REFERENCES characters(id) ON DELETE SET NULL,
        name TEXT NOT NULL,
        kind TEXT NOT NULL DEFAULT 'npc' CHECK (kind IN ('pc', 'npc')),
        ref_stat INTEGER NOT NULL DEFAULT 6,
        initiative INTEGER NOT NULL DEFAULT 0,
        hp_current INTEGER NOT NULL DEFAULT 25,
        hp_max INTEGER NOT NULL DEFAULT 25,
        sp_current INTEGER NOT NULL DEFAULT 7,
        sp_max INTEGER NOT NULL DEFAULT 7,
        move_stat INTEGER NOT NULL DEFAULT 5,
        has_sandevistan INTEGER NOT NULL DEFAULT 0 CHECK (has_sandevistan IN (0, 1)),
        sandevistan_used INTEGER NOT NULL DEFAULT 0 CHECK (sandevistan_used IN (0, 1)),
        conditions_json TEXT NOT NULL DEFAULT '[]',
        injuries_json TEXT NOT NULL DEFAULT '[]',
        weapon_summary TEXT NOT NULL DEFAULT '',
        notes TEXT NOT NULL DEFAULT ''
      );

      CREATE INDEX IF NOT EXISTS idx_encounter_participants_enc ON encounter_participants(encounter_id);
    `,
  },
];

export const CURRENT_SCHEMA_VERSION = MIGRATIONS[MIGRATIONS.length - 1].version;

export function runMigrations(db: Database): number {
  db.run(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version INTEGER PRIMARY KEY,
      description TEXT NOT NULL,
      applied_at TEXT NOT NULL
    );
  `);

  const appliedVersions = new Set<number>();
  const stmt = db.prepare('SELECT version FROM schema_migrations ORDER BY version ASC');
  try {
    while (stmt.step()) {
      const row = stmt.getAsObject();
      if (typeof row.version === 'number') {
        appliedVersions.add(row.version);
      }
    }
  } finally {
    stmt.free();
  }

  for (const migration of MIGRATIONS) {
    if (appliedVersions.has(migration.version)) {
      continue;
    }

    db.run('BEGIN TRANSACTION;');
    try {
      db.run(migration.upSql);
      db.run(
        'INSERT INTO schema_migrations (version, description, applied_at) VALUES (?, ?, ?)',
        [migration.version, migration.description, new Date().toISOString()],
      );
      db.run('COMMIT;');
      appliedVersions.add(migration.version);
    } catch (error) {
      db.run('ROLLBACK;');
      throw error;
    }
  }

  return appliedVersions.size > 0 ? Math.max(...appliedVersions) : 0;
}
