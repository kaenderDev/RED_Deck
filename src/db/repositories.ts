import { calculateMaxHp, type Era } from '@rules/index';
import type { BindParams } from 'sql.js';
import { parseAndValidateCharacterJson } from './portability';
import type { RedDeckDatabase } from './sqliteClient';
import {
  ALL_STAT_KEYS,
  type CampaignRecord,
  type CharacterCyberwareRecord,
  type CharacterHumanityLogRecord,
  type CharacterInjuryRecord,
  type CharacterItemRecord,
  type CharacterLifepathRecord,
  type CharacterListFilter,
  type CharacterNetrunningRecord,
  type CharacterRecord,
  type CharacterRoleRecord,
  type CharacterSkillRecord,
  type CharacterStatRecord,
  type CharacterSummary,
  type CharacterTransactionRecord,
  type CreateCampaignInput,
  type CreateCharacterInput,
  type CyberwareCategory,
  type EncounterCondition,
  type EncounterInjuryEntry,
  type EncounterParticipantRecord,
  type EncounterRecord,
  type HumanitySourceType,
  type InjuryLocation,
  type InjuryStatus,
  type ItemType,
  type NetrunningEntryType,
  type ParticipantKind,
  type RebuildType,
  type RoleName,
  type StatKey,
  type TransactionCategory,
  type UpdateCampaignInput,
  type UpdateCharacterInput,
} from './types';

function createId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `id-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function parseJsonObject(raw: unknown): Record<string, unknown> {
  if (typeof raw !== 'string' || !raw) {
    return {};
  }
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : {};
  } catch {
    return {};
  }
}

export class CampaignRepository {
  private readonly db: RedDeckDatabase;

  constructor(db: RedDeckDatabase) {
    this.db = db;
  }

  list(): CampaignRecord[] {
    const rows = this.db.queryAll<Record<string, unknown>>(
      'SELECT id, name, era, description, created_at, updated_at FROM campaigns ORDER BY updated_at DESC, name ASC',
    );
    return rows.map((row) => ({
      id: String(row.id),
      name: String(row.name),
      era: row.era as Era,
      description: String(row.description ?? ''),
      createdAt: String(row.created_at),
      updatedAt: String(row.updated_at),
    }));
  }

  getById(id: string): CampaignRecord | null {
    const row = this.db.queryOne<Record<string, unknown>>(
      'SELECT id, name, era, description, created_at, updated_at FROM campaigns WHERE id = ?',
      [id],
    );
    if (!row) {
      return null;
    }
    return {
      id: String(row.id),
      name: String(row.name),
      era: row.era as Era,
      description: String(row.description ?? ''),
      createdAt: String(row.created_at),
      updatedAt: String(row.updated_at),
    };
  }

  async create(input: CreateCampaignInput): Promise<CampaignRecord> {
    const name = input.name.trim();
    if (!name) {
      throw new Error('Nome da campanha/pasta é obrigatório.');
    }

    const now = new Date().toISOString();
    const record: CampaignRecord = {
      id: createId(),
      name,
      era: input.era ?? '2070s',
      description: input.description?.trim() ?? '',
      createdAt: now,
      updatedAt: now,
    };

    this.db.execute(
      `INSERT INTO campaigns (id, name, era, description, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [record.id, record.name, record.era, record.description, record.createdAt, record.updatedAt],
    );
    await this.db.persist();
    return record;
  }

  async update(id: string, patch: UpdateCampaignInput): Promise<CampaignRecord> {
    const existing = this.getById(id);
    if (!existing) {
      throw new Error(`Campanha não encontrada: ${id}`);
    }

    const nextName = patch.name !== undefined ? patch.name.trim() : existing.name;
    if (!nextName) {
      throw new Error('Nome da campanha/pasta é obrigatório.');
    }

    const updated: CampaignRecord = {
      ...existing,
      name: nextName,
      era: patch.era ?? existing.era,
      description: patch.description !== undefined ? patch.description.trim() : existing.description,
      updatedAt: new Date().toISOString(),
    };

    this.db.execute(
      `UPDATE campaigns SET name = ?, era = ?, description = ?, updated_at = ? WHERE id = ?`,
      [updated.name, updated.era, updated.description, updated.updatedAt, id],
    );
    await this.db.persist();
    return updated;
  }

  async delete(id: string): Promise<boolean> {
    this.db.execute('DELETE FROM campaigns WHERE id = ?', [id]);
    const deleted = this.db.getModifiedRowsCount() > 0;
    if (deleted) {
      await this.db.persist();
    }
    return deleted;
  }
}

export class CharacterRepository {
  private readonly db: RedDeckDatabase;

  constructor(db: RedDeckDatabase) {
    this.db = db;
  }

  list(filter: CharacterListFilter = {}): CharacterSummary[] {
    const conditions: string[] = [];
    const params: BindParams = [];

    if (filter.campaignId === 'unassigned') {
      conditions.push('c.campaign_id IS NULL');
    } else if (filter.campaignId && filter.campaignId !== 'all') {
      conditions.push('c.campaign_id = ?');
      params.push(filter.campaignId);
    }

    if (filter.era && filter.era !== 'all') {
      conditions.push('c.era = ?');
      params.push(filter.era);
    }

    if (filter.search?.trim()) {
      const pattern = `%${filter.search.trim().toLowerCase()}%`;
      conditions.push(
        '(LOWER(c.handle) LIKE ? OR LOWER(c.real_name) LIKE ? OR LOWER(c.primary_role) LIKE ?)',
      );
      params.push(pattern, pattern, pattern);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const rows = this.db.queryAll<Record<string, unknown>>(
      `SELECT
        c.id,
        c.campaign_id,
        c.handle,
        c.real_name,
        c.era,
        c.portrait_url,
        c.primary_role,
        COALESCE(
          (SELECT r.rank FROM character_roles r WHERE r.character_id = c.id AND r.is_primary = 1 LIMIT 1),
          4
        ) AS primary_role_rank,
        COALESCE(
          (SELECT s.base_value + s.temp_modifier FROM character_stats s WHERE s.character_id = c.id AND s.stat_key = 'BODY' LIMIT 1),
          5
        ) AS effective_body,
        COALESCE(
          (SELECT s.base_value + s.temp_modifier FROM character_stats s WHERE s.character_id = c.id AND s.stat_key = 'WILL' LIMIT 1),
          5
        ) AS effective_will,
        c.current_hp,
        c.current_luck,
        c.current_humanity,
        c.eurobucks,
        c.improvement_points,
        c.reputation,
        c.updated_at
      FROM characters c
      ${whereClause}
      ORDER BY c.updated_at DESC, c.handle ASC`,
      params,
    );

    return rows.map((row) => ({
      id: String(row.id),
      campaignId: row.campaign_id ? String(row.campaign_id) : null,
      handle: String(row.handle),
      realName: String(row.real_name ?? ''),
      era: row.era as Era,
      portraitUrl: String(row.portrait_url ?? ''),
      primaryRole: row.primary_role as RoleName,
      primaryRoleRank: Number(row.primary_role_rank ?? 4),
      currentHp: Number(row.current_hp),
      maxHp: calculateMaxHp(Number(row.effective_body ?? 5), Number(row.effective_will ?? 5)),
      currentLuck: Number(row.current_luck),
      currentHumanity: Number(row.current_humanity),
      eurobucks: Number(row.eurobucks),
      improvementPoints: Number(row.improvement_points),
      reputation: Number(row.reputation),
      updatedAt: String(row.updated_at),
    }));
  }

  getById(id: string): CharacterRecord | null {
    const row = this.db.queryOne<Record<string, unknown>>(
      'SELECT * FROM characters WHERE id = ?',
      [id],
    );
    if (!row) {
      return null;
    }

    const roles = this.db
      .queryAll<Record<string, unknown>>(
        'SELECT * FROM character_roles WHERE character_id = ? ORDER BY is_primary DESC, role_name ASC',
        [id],
      )
      .map<CharacterRoleRecord>((r) => ({
        id: String(r.id),
        characterId: String(r.character_id),
        roleName: r.role_name as RoleName,
        rank: Number(r.rank),
        isPrimary: Number(r.is_primary) === 1,
        details: parseJsonObject(r.details_json),
      }));

    const statRows = this.db.queryAll<Record<string, unknown>>(
      'SELECT stat_key, base_value, temp_modifier FROM character_stats WHERE character_id = ?',
      [id],
    );
    const stats = {} as Record<StatKey, CharacterStatRecord>;
    for (const key of ALL_STAT_KEYS) {
      stats[key] = { statKey: key, baseValue: 5, tempModifier: 0 };
    }
    for (const s of statRows) {
      const key = s.stat_key as StatKey;
      stats[key] = {
        statKey: key,
        baseValue: Number(s.base_value),
        tempModifier: Number(s.temp_modifier),
      };
    }

    const skills = this.db
      .queryAll<Record<string, unknown>>(
        'SELECT * FROM character_skills WHERE character_id = ? ORDER BY skill_id ASC',
        [id],
      )
      .map<CharacterSkillRecord>((s) => ({
        id: String(s.id),
        characterId: String(s.character_id),
        skillId: String(s.skill_id),
        level: Number(s.level),
        isDoubleCost: Number(s.is_double_cost) === 1,
        tempModifier: Number(s.temp_modifier),
      }));

    const lifepath = this.db
      .queryAll<Record<string, unknown>>(
        'SELECT * FROM character_lifepath WHERE character_id = ? ORDER BY section ASC, field_key ASC',
        [id],
      )
      .map<CharacterLifepathRecord>((l) => ({
        id: String(l.id),
        characterId: String(l.character_id),
        section: String(l.section),
        fieldKey: String(l.field_key),
        value: String(l.value ?? ''),
        notes: String(l.notes ?? ''),
      }));

    const cyberware = this.db
      .queryAll<Record<string, unknown>>(
        'SELECT * FROM character_cyberware WHERE character_id = ? ORDER BY category ASC, name ASC',
        [id],
      )
      .map<CharacterCyberwareRecord>((c) => ({
        id: String(c.id),
        characterId: String(c.character_id),
        itemId: String(c.item_id),
        name: String(c.name),
        category: c.category as CyberwareCategory,
        era: c.era as Era,
        isBorgware: Number(c.is_borgware) === 1,
        isFreeCreation: Number(c.is_free_creation) === 1,
        parentCyberwareId: c.parent_cyberware_id ? String(c.parent_cyberware_id) : null,
        optionSlotsUsed: Number(c.option_slots_used),
        optionSlotsProvided: Number(c.option_slots_provided),
        humanityLoss: Number(c.humanity_loss),
        maxHumanityPenalty: Number(c.max_humanity_penalty),
        installed: Number(c.installed) === 1,
        details: parseJsonObject(c.details_json),
      }));

    const items = this.db
      .queryAll<Record<string, unknown>>(
        'SELECT * FROM character_items WHERE character_id = ? ORDER BY item_type ASC, name ASC',
        [id],
      )
      .map<CharacterItemRecord>((i) => ({
        id: String(i.id),
        characterId: String(i.character_id),
        itemId: String(i.item_id),
        name: String(i.name),
        itemType: i.item_type as ItemType,
        era: i.era as Era,
        quantity: Number(i.quantity),
        equipped: Number(i.equipped) === 1,
        isHomebrew: Number(i.is_homebrew) === 1,
        spMax: i.sp_max !== null && i.sp_max !== undefined ? Number(i.sp_max) : null,
        spCurrent:
          i.sp_current !== null && i.sp_current !== undefined ? Number(i.sp_current) : null,
        ammoCurrent:
          i.ammo_current !== null && i.ammo_current !== undefined ? Number(i.ammo_current) : null,
        ammoMax: i.ammo_max !== null && i.ammo_max !== undefined ? Number(i.ammo_max) : null,
        ammoType: i.ammo_type ? String(i.ammo_type) : null,
        rebuildType: (i.rebuild_type as RebuildType) ?? 'none',
        details: parseJsonObject(i.details_json),
      }));

    const netrunning = this.db
      .queryAll<Record<string, unknown>>(
        'SELECT * FROM character_netrunning WHERE character_id = ? ORDER BY entry_type ASC, name ASC',
        [id],
      )
      .map<CharacterNetrunningRecord>((n) => ({
        id: String(n.id),
        characterId: String(n.character_id),
        entryType: n.entry_type as NetrunningEntryType,
        itemId: String(n.item_id),
        name: String(n.name),
        tier: n.tier ? String(n.tier) : null,
        rezMax: n.rez_max !== null && n.rez_max !== undefined ? Number(n.rez_max) : null,
        rezCurrent:
          n.rez_current !== null && n.rez_current !== undefined ? Number(n.rez_current) : null,
        active: Number(n.active) === 1,
        details: parseJsonObject(n.details_json),
      }));

    const injuries = this.db
      .queryAll<Record<string, unknown>>(
        'SELECT * FROM character_injuries WHERE character_id = ? ORDER BY created_at DESC',
        [id],
      )
      .map<CharacterInjuryRecord>((inj) => ({
        id: String(inj.id),
        characterId: String(inj.character_id),
        location: inj.location as InjuryLocation,
        injuryId: String(inj.injury_id),
        name: String(inj.name),
        status: inj.status as InjuryStatus,
        effectSummary: String(inj.effect_summary ?? ''),
        createdAt: String(inj.created_at),
      }));

    const humanityLog = this.db
      .queryAll<Record<string, unknown>>(
        'SELECT * FROM character_humanity_log WHERE character_id = ? ORDER BY created_at DESC',
        [id],
      )
      .map<CharacterHumanityLogRecord>((h) => ({
        id: String(h.id),
        characterId: String(h.character_id),
        delta: Number(h.delta),
        reason: String(h.reason),
        sourceType: h.source_type as HumanitySourceType,
        createdAt: String(h.created_at),
      }));

    return {
      id: String(row.id),
      campaignId: row.campaign_id ? String(row.campaign_id) : null,
      handle: String(row.handle),
      realName: String(row.real_name ?? ''),
      era: row.era as Era,
      portraitUrl: String(row.portrait_url ?? ''),
      primaryRole: row.primary_role as RoleName,
      currentHp: Number(row.current_hp),
      currentLuck: Number(row.current_luck),
      currentHumanity: Number(row.current_humanity),
      maxHumanityModifier: Number(row.max_humanity_modifier),
      eurobucks: Number(row.eurobucks),
      improvementPoints: Number(row.improvement_points),
      reputation: Number(row.reputation),
      lifestyle: String(row.lifestyle),
      housing: String(row.housing),
      notes: String(row.notes ?? ''),
      createdAt: String(row.created_at),
      updatedAt: String(row.updated_at),
      roles,
      stats,
      skills,
      lifepath,
      cyberware,
      items,
      netrunning,
      injuries,
      humanityLog,
    };
  }

  async create(input: CreateCharacterInput): Promise<CharacterRecord> {
    const handle = input.handle.trim();
    if (!handle) {
      throw new Error('Handle do personagem é obrigatório.');
    }

    const id = createId();
    const now = new Date().toISOString();
    const statValues: Record<StatKey, number> = {
      INT: input.stats?.INT ?? 5,
      REF: input.stats?.REF ?? 5,
      DEX: input.stats?.DEX ?? 5,
      TECH: input.stats?.TECH ?? 5,
      COOL: input.stats?.COOL ?? 5,
      WILL: input.stats?.WILL ?? 5,
      LUCK: input.stats?.LUCK ?? 5,
      MOVE: input.stats?.MOVE ?? 5,
      BODY: input.stats?.BODY ?? 5,
      EMP: input.stats?.EMP ?? 5,
    };

    const era: Era = input.era ?? '2070s';
    const initialHp = calculateMaxHp(statValues.BODY, statValues.WILL);
    const initialHumanity = statValues.EMP * 10;
    const includeFreeNeuroport = input.includeFreeNeuroport ?? era === '2070s';

    this.db.transaction(() => {
      this.db.execute(
        `INSERT INTO characters (
          id, campaign_id, handle, real_name, era, portrait_url, primary_role,
          current_hp, current_luck, current_humanity, max_humanity_modifier,
          eurobucks, improvement_points, reputation, lifestyle, housing, notes,
          created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          id,
          input.campaignId ?? null,
          handle,
          input.realName?.trim() ?? '',
          era,
          input.portraitUrl ?? '',
          input.primaryRole,
          initialHp,
          statValues.LUCK,
          initialHumanity,
          0,
          input.eurobucks ?? 500,
          input.improvementPoints ?? 0,
          input.reputation ?? 0,
          input.lifestyle ?? 'Kibble',
          input.housing ?? 'Cargo Container',
          input.notes ?? '',
          now,
          now,
        ],
      );

      this.db.execute(
        `INSERT INTO character_roles (id, character_id, role_name, rank, is_primary, details_json)
         VALUES (?, ?, ?, ?, 1, '{}')`,
        [createId(), id, input.primaryRole, input.primaryRoleRank ?? 4],
      );

      for (const statKey of ALL_STAT_KEYS) {
        this.db.execute(
          `INSERT INTO character_stats (character_id, stat_key, base_value, temp_modifier)
           VALUES (?, ?, ?, 0)`,
          [id, statKey, statValues[statKey]],
        );
      }

      if (era === '2070s' && includeFreeNeuroport) {
        this.db.execute(
          `INSERT INTO character_cyberware (
            id, character_id, item_id, name, category, era,
            is_borgware, is_free_creation, parent_cyberware_id,
            option_slots_used, option_slots_provided, humanity_loss,
            max_humanity_penalty, installed, details_json
          ) VALUES (?, ?, ?, ?, ?, ?, 0, 1, NULL, 0, 5, 0, 0, 1, ?)`,
          [
            createId(),
            id,
            'cemk-neuroport',
            'Neuroport',
            'neuralware',
            '2070s',
            JSON.stringify({
              includes: [
                'Neural Link (5 slots)',
                'Holophone',
                'Biomonitor',
                'Virtu',
                'HUD / Chyron',
                '2 Shard Sockets',
                'Personal Link',
              ],
            }),
          ],
        );
      }
    });

    await this.db.persist();
    const created = this.getById(id);
    if (!created) {
      throw new Error('Falha ao carregar personagem recém-criado.');
    }
    return created;
  }

  async update(id: string, patch: UpdateCharacterInput): Promise<CharacterRecord> {
    const existing = this.getById(id);
    if (!existing) {
      throw new Error(`Personagem não encontrado: ${id}`);
    }

    const nextHandle = patch.handle !== undefined ? patch.handle.trim() : existing.handle;
    if (!nextHandle) {
      throw new Error('Handle do personagem é obrigatório.');
    }

    const now = new Date().toISOString();

    this.db.transaction(() => {
      this.db.execute(
        `UPDATE characters SET
          campaign_id = ?,
          handle = ?,
          real_name = ?,
          era = ?,
          portrait_url = ?,
          primary_role = ?,
          current_hp = ?,
          current_luck = ?,
          current_humanity = ?,
          max_humanity_modifier = ?,
          eurobucks = ?,
          improvement_points = ?,
          reputation = ?,
          lifestyle = ?,
          housing = ?,
          notes = ?,
          updated_at = ?
        WHERE id = ?`,
        [
          patch.campaignId !== undefined ? patch.campaignId : existing.campaignId,
          nextHandle,
          patch.realName !== undefined ? patch.realName.trim() : existing.realName,
          patch.era ?? existing.era,
          patch.portraitUrl !== undefined ? patch.portraitUrl : existing.portraitUrl,
          patch.primaryRole ?? existing.primaryRole,
          patch.currentHp ?? existing.currentHp,
          patch.currentLuck ?? existing.currentLuck,
          patch.currentHumanity ?? existing.currentHumanity,
          patch.maxHumanityModifier ?? existing.maxHumanityModifier,
          patch.eurobucks ?? existing.eurobucks,
          patch.improvementPoints ?? existing.improvementPoints,
          patch.reputation ?? existing.reputation,
          patch.lifestyle ?? existing.lifestyle,
          patch.housing ?? existing.housing,
          patch.notes ?? existing.notes,
          now,
          id,
        ],
      );

      if (patch.stats) {
        for (const statKey of ALL_STAT_KEYS) {
          const statPatch = patch.stats[statKey];
          if (!statPatch) continue;
          const prev = existing.stats[statKey];
          this.db.execute(
            `UPDATE character_stats SET base_value = ?, temp_modifier = ?
             WHERE character_id = ? AND stat_key = ?`,
            [
              statPatch.baseValue ?? prev.baseValue,
              statPatch.tempModifier ?? prev.tempModifier,
              id,
              statKey,
            ],
          );
        }
      }

      if (patch.roles) {
        this.db.execute('DELETE FROM character_roles WHERE character_id = ?', [id]);
        for (const role of patch.roles) {
          this.db.execute(
            `INSERT INTO character_roles (id, character_id, role_name, rank, is_primary, details_json)
             VALUES (?, ?, ?, ?, ?, ?)`,
            [
              role.id ?? createId(),
              id,
              role.roleName,
              role.rank,
              role.isPrimary ? 1 : 0,
              JSON.stringify(role.details ?? {}),
            ],
          );
        }
      }

      if (patch.skills) {
        this.db.execute('DELETE FROM character_skills WHERE character_id = ?', [id]);
        for (const skill of patch.skills) {
          this.db.execute(
            `INSERT INTO character_skills (id, character_id, skill_id, level, is_double_cost, temp_modifier)
             VALUES (?, ?, ?, ?, ?, ?)`,
            [
              skill.id ?? createId(),
              id,
              skill.skillId,
              skill.level,
              skill.isDoubleCost ? 1 : 0,
              skill.tempModifier,
            ],
          );
        }
      }

      if (patch.lifepath) {
        this.db.execute('DELETE FROM character_lifepath WHERE character_id = ?', [id]);
        for (const entry of patch.lifepath) {
          this.db.execute(
            `INSERT INTO character_lifepath (id, character_id, section, field_key, value, notes)
             VALUES (?, ?, ?, ?, ?, ?)`,
            [entry.id ?? createId(), id, entry.section, entry.fieldKey, entry.value, entry.notes],
          );
        }
      }

      if (patch.cyberware) {
        this.db.execute('DELETE FROM character_cyberware WHERE character_id = ?', [id]);
        // Insert parents before children to satisfy parent_cyberware_id foreign key
        const sorted = [...patch.cyberware].sort((a, b) => {
          if (!a.parentCyberwareId && b.parentCyberwareId) return -1;
          if (a.parentCyberwareId && !b.parentCyberwareId) return 1;
          return 0;
        });
        for (const cw of sorted) {
          this.db.execute(
            `INSERT INTO character_cyberware (
              id, character_id, item_id, name, category, era,
              is_borgware, is_free_creation, parent_cyberware_id,
              option_slots_used, option_slots_provided, humanity_loss,
              max_humanity_penalty, installed, details_json
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              cw.id ?? createId(),
              id,
              cw.itemId,
              cw.name,
              cw.category,
              cw.era,
              cw.isBorgware ? 1 : 0,
              cw.isFreeCreation ? 1 : 0,
              cw.parentCyberwareId,
              cw.optionSlotsUsed,
              cw.optionSlotsProvided,
              cw.humanityLoss,
              cw.maxHumanityPenalty,
              cw.installed ? 1 : 0,
              JSON.stringify(cw.details ?? {}),
            ],
          );
        }
      }

      if (patch.items) {
        this.db.execute('DELETE FROM character_items WHERE character_id = ?', [id]);
        for (const item of patch.items) {
          this.db.execute(
            `INSERT INTO character_items (
              id, character_id, item_id, name, item_type, era,
              quantity, equipped, is_homebrew, sp_max, sp_current,
              ammo_current, ammo_max, ammo_type, rebuild_type, details_json
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              item.id ?? createId(),
              id,
              item.itemId,
              item.name,
              item.itemType,
              item.era,
              item.quantity,
              item.equipped ? 1 : 0,
              item.isHomebrew ? 1 : 0,
              item.spMax,
              item.spCurrent,
              item.ammoCurrent,
              item.ammoMax,
              item.ammoType,
              item.rebuildType,
              JSON.stringify(item.details ?? {}),
            ],
          );
        }
      }

      if (patch.netrunning) {
        this.db.execute('DELETE FROM character_netrunning WHERE character_id = ?', [id]);
        for (const entry of patch.netrunning) {
          this.db.execute(
            `INSERT INTO character_netrunning (
              id, character_id, entry_type, item_id, name, tier,
              rez_max, rez_current, active, details_json
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              entry.id ?? createId(),
              id,
              entry.entryType,
              entry.itemId,
              entry.name,
              entry.tier,
              entry.rezMax,
              entry.rezCurrent,
              entry.active ? 1 : 0,
              JSON.stringify(entry.details ?? {}),
            ],
          );
        }
      }

      if (patch.injuries) {
        this.db.execute('DELETE FROM character_injuries WHERE character_id = ?', [id]);
        for (const injury of patch.injuries) {
          this.db.execute(
            `INSERT INTO character_injuries (
              id, character_id, location, injury_id, name, status, effect_summary, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              injury.id ?? createId(),
              id,
              injury.location,
              injury.injuryId,
              injury.name,
              injury.status,
              injury.effectSummary,
              injury.createdAt ?? now,
            ],
          );
        }
      }

      if (patch.humanityLog) {
        this.db.execute('DELETE FROM character_humanity_log WHERE character_id = ?', [id]);
        for (const log of patch.humanityLog) {
          this.db.execute(
            `INSERT INTO character_humanity_log (
              id, character_id, delta, reason, source_type, created_at
            ) VALUES (?, ?, ?, ?, ?, ?)`,
            [log.id ?? createId(), id, log.delta, log.reason, log.sourceType, log.createdAt ?? now],
          );
        }
      }
    });

    await this.db.persist();
    const updated = this.getById(id);
    if (!updated) {
      throw new Error('Falha ao recarregar personagem atualizado.');
    }
    return updated;
  }

  async duplicate(id: string, newHandle?: string): Promise<CharacterRecord> {
    const source = this.getById(id);
    if (!source) {
      throw new Error(`Personagem não encontrado para duplicação: ${id}`);
    }

    const cloneId = createId();
    const now = new Date().toISOString();
    const handle = newHandle?.trim() || `${source.handle} (Cópia)`;

    // Map old cyberware IDs to new IDs so parent_cyberware_id links stay valid
    const cyberwareIdMap = new Map<string, string>();
    for (const cw of source.cyberware) {
      cyberwareIdMap.set(cw.id, createId());
    }

    this.db.transaction(() => {
      this.db.execute(
        `INSERT INTO characters (
          id, campaign_id, handle, real_name, era, portrait_url, primary_role,
          current_hp, current_luck, current_humanity, max_humanity_modifier,
          eurobucks, improvement_points, reputation, lifestyle, housing, notes,
          created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          cloneId,
          source.campaignId,
          handle,
          source.realName,
          source.era,
          source.portraitUrl,
          source.primaryRole,
          source.currentHp,
          source.currentLuck,
          source.currentHumanity,
          source.maxHumanityModifier,
          source.eurobucks,
          source.improvementPoints,
          source.reputation,
          source.lifestyle,
          source.housing,
          source.notes,
          now,
          now,
        ],
      );

      for (const role of source.roles) {
        this.db.execute(
          `INSERT INTO character_roles (id, character_id, role_name, rank, is_primary, details_json)
           VALUES (?, ?, ?, ?, ?, ?)`,
          [
            createId(),
            cloneId,
            role.roleName,
            role.rank,
            role.isPrimary ? 1 : 0,
            JSON.stringify(role.details),
          ],
        );
      }

      for (const statKey of ALL_STAT_KEYS) {
        const stat = source.stats[statKey];
        this.db.execute(
          `INSERT INTO character_stats (character_id, stat_key, base_value, temp_modifier)
           VALUES (?, ?, ?, ?)`,
          [cloneId, statKey, stat.baseValue, stat.tempModifier],
        );
      }

      for (const skill of source.skills) {
        this.db.execute(
          `INSERT INTO character_skills (id, character_id, skill_id, level, is_double_cost, temp_modifier)
           VALUES (?, ?, ?, ?, ?, ?)`,
          [
            createId(),
            cloneId,
            skill.skillId,
            skill.level,
            skill.isDoubleCost ? 1 : 0,
            skill.tempModifier,
          ],
        );
      }

      for (const entry of source.lifepath) {
        this.db.execute(
          `INSERT INTO character_lifepath (id, character_id, section, field_key, value, notes)
           VALUES (?, ?, ?, ?, ?, ?)`,
          [createId(), cloneId, entry.section, entry.fieldKey, entry.value, entry.notes],
        );
      }

      const sortedCyberware = [...source.cyberware].sort((a, b) => {
        if (!a.parentCyberwareId && b.parentCyberwareId) return -1;
        if (a.parentCyberwareId && !b.parentCyberwareId) return 1;
        return 0;
      });

      for (const cw of sortedCyberware) {
        const mappedId = cyberwareIdMap.get(cw.id) ?? createId();
        const mappedParentId = cw.parentCyberwareId
          ? (cyberwareIdMap.get(cw.parentCyberwareId) ?? null)
          : null;
        this.db.execute(
          `INSERT INTO character_cyberware (
            id, character_id, item_id, name, category, era,
            is_borgware, is_free_creation, parent_cyberware_id,
            option_slots_used, option_slots_provided, humanity_loss,
            max_humanity_penalty, installed, details_json
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            mappedId,
            cloneId,
            cw.itemId,
            cw.name,
            cw.category,
            cw.era,
            cw.isBorgware ? 1 : 0,
            cw.isFreeCreation ? 1 : 0,
            mappedParentId,
            cw.optionSlotsUsed,
            cw.optionSlotsProvided,
            cw.humanityLoss,
            cw.maxHumanityPenalty,
            cw.installed ? 1 : 0,
            JSON.stringify(cw.details),
          ],
        );
      }

      for (const item of source.items) {
        this.db.execute(
          `INSERT INTO character_items (
            id, character_id, item_id, name, item_type, era,
            quantity, equipped, is_homebrew, sp_max, sp_current,
            ammo_current, ammo_max, ammo_type, rebuild_type, details_json
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            createId(),
            cloneId,
            item.itemId,
            item.name,
            item.itemType,
            item.era,
            item.quantity,
            item.equipped ? 1 : 0,
            item.isHomebrew ? 1 : 0,
            item.spMax,
            item.spCurrent,
            item.ammoCurrent,
            item.ammoMax,
            item.ammoType,
            item.rebuildType,
            JSON.stringify(item.details),
          ],
        );
      }

      for (const entry of source.netrunning) {
        this.db.execute(
          `INSERT INTO character_netrunning (
            id, character_id, entry_type, item_id, name, tier,
            rez_max, rez_current, active, details_json
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            createId(),
            cloneId,
            entry.entryType,
            entry.itemId,
            entry.name,
            entry.tier,
            entry.rezMax,
            entry.rezCurrent,
            entry.active ? 1 : 0,
            JSON.stringify(entry.details),
          ],
        );
      }

      for (const injury of source.injuries) {
        this.db.execute(
          `INSERT INTO character_injuries (
            id, character_id, location, injury_id, name, status, effect_summary, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            createId(),
            cloneId,
            injury.location,
            injury.injuryId,
            injury.name,
            injury.status,
            injury.effectSummary,
            injury.createdAt,
          ],
        );
      }

      for (const log of source.humanityLog) {
        this.db.execute(
          `INSERT INTO character_humanity_log (
            id, character_id, delta, reason, source_type, created_at
          ) VALUES (?, ?, ?, ?, ?, ?)`,
          [createId(), cloneId, log.delta, log.reason, log.sourceType, log.createdAt],
        );
      }
    });

    await this.db.persist();
    const cloned = this.getById(cloneId);
    if (!cloned) {
      throw new Error('Falha ao carregar cópia do personagem.');
    }
    return cloned;
  }

  async moveToCampaign(id: string, campaignId: string | null): Promise<CharacterRecord> {
    return this.update(id, { campaignId });
  }

  async importFromJson(rawText: string, campaignId: string | null = null): Promise<CharacterRecord> {
    const parsed = parseAndValidateCharacterJson(rawText);
    if (!parsed.valid) {
      throw new Error(parsed.error);
    }

    const source = parsed.character;
    const newId = createId();
    const now = new Date().toISOString();

    const cyberwareIdMap = new Map<string, string>();
    for (const cw of source.cyberware) {
      cyberwareIdMap.set(cw.id, createId());
    }

    this.db.transaction(() => {
      this.db.execute(
        `INSERT INTO characters (
          id, campaign_id, handle, real_name, era, portrait_url, primary_role,
          current_hp, current_luck, current_humanity, max_humanity_modifier,
          eurobucks, improvement_points, reputation, lifestyle, housing, notes,
          created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          newId,
          campaignId,
          source.handle,
          source.realName,
          source.era,
          source.portraitUrl,
          source.primaryRole,
          source.currentHp,
          source.currentLuck,
          source.currentHumanity,
          source.maxHumanityModifier,
          source.eurobucks,
          source.improvementPoints,
          source.reputation,
          source.lifestyle,
          source.housing,
          source.notes,
          now,
          now,
        ],
      );

      for (const role of source.roles) {
        this.db.execute(
          `INSERT INTO character_roles (id, character_id, role_name, rank, is_primary, details_json)
           VALUES (?, ?, ?, ?, ?, ?)`,
          [
            createId(),
            newId,
            role.roleName,
            role.rank,
            role.isPrimary ? 1 : 0,
            JSON.stringify(role.details ?? {}),
          ],
        );
      }

      for (const statKey of ALL_STAT_KEYS) {
        const stat = source.stats[statKey];
        this.db.execute(
          `INSERT INTO character_stats (character_id, stat_key, base_value, temp_modifier)
           VALUES (?, ?, ?, ?)`,
          [newId, statKey, stat.baseValue, stat.tempModifier],
        );
      }

      for (const skill of source.skills) {
        this.db.execute(
          `INSERT INTO character_skills (id, character_id, skill_id, level, is_double_cost, temp_modifier)
           VALUES (?, ?, ?, ?, ?, ?)`,
          [
            createId(),
            newId,
            skill.skillId,
            skill.level,
            skill.isDoubleCost ? 1 : 0,
            skill.tempModifier ?? 0,
          ],
        );
      }

      for (const entry of source.lifepath) {
        this.db.execute(
          `INSERT INTO character_lifepath (id, character_id, section, field_key, value, notes)
           VALUES (?, ?, ?, ?, ?, ?)`,
          [createId(), newId, entry.section, entry.fieldKey, entry.value, entry.notes ?? ''],
        );
      }

      const sortedCyberware = [...source.cyberware].sort((a, b) => {
        if (!a.parentCyberwareId && b.parentCyberwareId) return -1;
        if (a.parentCyberwareId && !b.parentCyberwareId) return 1;
        return 0;
      });

      for (const cw of sortedCyberware) {
        const mappedId = cyberwareIdMap.get(cw.id) ?? createId();
        const mappedParentId = cw.parentCyberwareId
          ? (cyberwareIdMap.get(cw.parentCyberwareId) ?? null)
          : null;
        this.db.execute(
          `INSERT INTO character_cyberware (
            id, character_id, item_id, name, category, era,
            is_borgware, is_free_creation, parent_cyberware_id,
            option_slots_used, option_slots_provided, humanity_loss,
            max_humanity_penalty, installed, details_json
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            mappedId,
            newId,
            cw.itemId,
            cw.name,
            cw.category,
            cw.era,
            cw.isBorgware ? 1 : 0,
            cw.isFreeCreation ? 1 : 0,
            mappedParentId,
            cw.optionSlotsUsed ?? 0,
            cw.optionSlotsProvided ?? 0,
            cw.humanityLoss ?? 0,
            cw.maxHumanityPenalty ?? 0,
            cw.installed ? 1 : 0,
            JSON.stringify(cw.details ?? {}),
          ],
        );
      }

      for (const item of source.items) {
        this.db.execute(
          `INSERT INTO character_items (
            id, character_id, item_id, name, item_type, era,
            quantity, equipped, is_homebrew, sp_max, sp_current,
            ammo_current, ammo_max, ammo_type, rebuild_type, details_json
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            createId(),
            newId,
            item.itemId,
            item.name,
            item.itemType,
            item.era,
            item.quantity ?? 1,
            item.equipped ? 1 : 0,
            item.isHomebrew ? 1 : 0,
            item.spMax ?? null,
            item.spCurrent ?? null,
            item.ammoCurrent ?? null,
            item.ammoMax ?? null,
            item.ammoType ?? null,
            item.rebuildType ?? 'none',
            JSON.stringify(item.details ?? {}),
          ],
        );
      }

      for (const entry of source.netrunning) {
        this.db.execute(
          `INSERT INTO character_netrunning (
            id, character_id, entry_type, item_id, name, tier,
            rez_max, rez_current, active, details_json
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            createId(),
            newId,
            entry.entryType,
            entry.itemId,
            entry.name,
            entry.tier ?? null,
            entry.rezMax ?? null,
            entry.rezCurrent ?? null,
            entry.active ? 1 : 0,
            JSON.stringify(entry.details ?? {}),
          ],
        );
      }

      for (const injury of source.injuries) {
        this.db.execute(
          `INSERT INTO character_injuries (
            id, character_id, location, injury_id, name, status, effect_summary, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            createId(),
            newId,
            injury.location,
            injury.injuryId,
            injury.name,
            injury.status,
            injury.effectSummary ?? '',
            injury.createdAt ?? now,
          ],
        );
      }

      for (const log of source.humanityLog) {
        this.db.execute(
          `INSERT INTO character_humanity_log (
            id, character_id, delta, reason, source_type, created_at
          ) VALUES (?, ?, ?, ?, ?, ?)`,
          [createId(), newId, log.delta, log.reason, log.sourceType, log.createdAt ?? now],
        );
      }
    });

    await this.db.persist();
    const imported = this.getById(newId);
    if (!imported) {
      throw new Error('Falha ao carregar personagem importado.');
    }
    return imported;
  }

  async delete(id: string): Promise<boolean> {
    this.db.execute('DELETE FROM characters WHERE id = ?', [id]);
    const deleted = this.db.getModifiedRowsCount() > 0;
    if (deleted) {
      await this.db.persist();
    }
    return deleted;
  }
}

export class TransactionRepository {
  private readonly db: RedDeckDatabase;

  constructor(db: RedDeckDatabase) {
    this.db = db;
  }

  listByCharacter(characterId: string): CharacterTransactionRecord[] {
    const rows = this.db.queryAll<Record<string, unknown>>(
      `SELECT id, character_id, delta, description, category, created_at
       FROM character_transactions
       WHERE character_id = ?
       ORDER BY created_at DESC`,
      [characterId],
    );
    return rows.map((row) => ({
      id: String(row.id),
      characterId: String(row.character_id),
      delta: Number(row.delta),
      description: String(row.description),
      category: String(row.category) as TransactionCategory,
      createdAt: String(row.created_at),
    }));
  }

  async add(input: {
    characterId: string;
    delta: number;
    description: string;
    category?: TransactionCategory;
  }): Promise<CharacterTransactionRecord> {
    const record: CharacterTransactionRecord = {
      id: createId(),
      characterId: input.characterId,
      delta: Math.trunc(input.delta),
      description: input.description.trim() || 'Transação de Eurobucks',
      category: input.category ?? 'general',
      createdAt: new Date().toISOString(),
    };
    this.db.execute(
      `INSERT INTO character_transactions (id, character_id, delta, description, category, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        record.id,
        record.characterId,
        record.delta,
        record.description,
        record.category,
        record.createdAt,
      ],
    );
    await this.db.persist();
    return record;
  }
}

function parseJsonArray<T>(raw: unknown): T[] {
  if (typeof raw !== 'string' || !raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

export class EncounterRepository {
  private readonly db: RedDeckDatabase;

  constructor(db: RedDeckDatabase) {
    this.db = db;
  }

  private getParticipants(encounterId: string): EncounterParticipantRecord[] {
    const rows = this.db.queryAll<Record<string, unknown>>(
      `SELECT id, encounter_id, character_id, name, kind, ref_stat, initiative,
              hp_current, hp_max, sp_current, sp_max, move_stat,
              has_sandevistan, sandevistan_used, conditions_json, injuries_json,
              weapon_summary, notes
       FROM encounter_participants
       WHERE encounter_id = ?
       ORDER BY initiative DESC, ref_stat DESC, name ASC`,
      [encounterId],
    );
    return rows.map((row) => ({
      id: String(row.id),
      encounterId: String(row.encounter_id),
      characterId: row.character_id ? String(row.character_id) : null,
      name: String(row.name),
      kind: String(row.kind) as ParticipantKind,
      refStat: Number(row.ref_stat),
      initiative: Number(row.initiative),
      hpCurrent: Number(row.hp_current),
      hpMax: Number(row.hp_max),
      spCurrent: Number(row.sp_current),
      spMax: Number(row.sp_max),
      moveStat: Number(row.move_stat),
      hasSandevistan: Number(row.has_sandevistan) === 1,
      sandevistanUsed: Number(row.sandevistan_used) === 1,
      conditions: parseJsonArray<EncounterCondition>(row.conditions_json),
      injuries: parseJsonArray<EncounterInjuryEntry>(row.injuries_json),
      weaponSummary: String(row.weapon_summary ?? ''),
      notes: String(row.notes ?? ''),
    }));
  }

  list(): EncounterRecord[] {
    const rows = this.db.queryAll<Record<string, unknown>>(
      `SELECT id, name, round, active_turn_index, created_at, updated_at
       FROM encounters
       ORDER BY updated_at DESC, name ASC`,
    );
    return rows.map((row) => {
      const id = String(row.id);
      return {
        id,
        name: String(row.name),
        round: Number(row.round),
        activeTurnIndex: Number(row.active_turn_index),
        createdAt: String(row.created_at),
        updatedAt: String(row.updated_at),
        participants: this.getParticipants(id),
      };
    });
  }

  getById(id: string): EncounterRecord | null {
    const row = this.db.queryOne<Record<string, unknown>>(
      `SELECT id, name, round, active_turn_index, created_at, updated_at
       FROM encounters
       WHERE id = ?`,
      [id],
    );
    if (!row) return null;
    return {
      id: String(row.id),
      name: String(row.name),
      round: Number(row.round),
      activeTurnIndex: Number(row.active_turn_index),
      createdAt: String(row.created_at),
      updatedAt: String(row.updated_at),
      participants: this.getParticipants(id),
    };
  }

  async create(name: string): Promise<EncounterRecord> {
    const cleanName = name.trim();
    if (!cleanName) {
      throw new Error('Nome do encontro é obrigatório.');
    }
    const now = new Date().toISOString();
    const id = createId();
    this.db.execute(
      `INSERT INTO encounters (id, name, round, active_turn_index, created_at, updated_at)
       VALUES (?, ?, 1, 0, ?, ?)`,
      [id, cleanName, now, now],
    );
    await this.db.persist();
    return {
      id,
      name: cleanName,
      round: 1,
      activeTurnIndex: 0,
      createdAt: now,
      updatedAt: now,
      participants: [],
    };
  }

  async save(
    encounter: Pick<EncounterRecord, 'id' | 'name' | 'round' | 'activeTurnIndex'> & {
      participants: Array<Omit<EncounterParticipantRecord, 'encounterId' | 'id'> & { id?: string }>;
    },
  ): Promise<EncounterRecord> {
    const now = new Date().toISOString();
    this.db.transaction(() => {
      this.db.execute(
        `UPDATE encounters
         SET name = ?, round = ?, active_turn_index = ?, updated_at = ?
         WHERE id = ?`,
        [encounter.name.trim(), Math.max(1, encounter.round), Math.max(0, encounter.activeTurnIndex), now, encounter.id],
      );

      this.db.execute('DELETE FROM encounter_participants WHERE encounter_id = ?', [encounter.id]);
      for (const p of encounter.participants) {
        this.db.execute(
          `INSERT INTO encounter_participants (
            id, encounter_id, character_id, name, kind, ref_stat, initiative,
            hp_current, hp_max, sp_current, sp_max, move_stat,
            has_sandevistan, sandevistan_used, conditions_json, injuries_json,
            weapon_summary, notes
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            p.id ?? createId(),
            encounter.id,
            p.characterId,
            p.name,
            p.kind,
            p.refStat,
            p.initiative,
            p.hpCurrent,
            p.hpMax,
            p.spCurrent,
            p.spMax,
            p.moveStat,
            p.hasSandevistan ? 1 : 0,
            p.sandevistanUsed ? 1 : 0,
            JSON.stringify(p.conditions ?? []),
            JSON.stringify(p.injuries ?? []),
            p.weaponSummary ?? '',
            p.notes ?? '',
          ],
        );
      }
    });
    await this.db.persist();
    const updated = this.getById(encounter.id);
    if (!updated) {
      throw new Error('Falha ao salvar encontro.');
    }
    return updated;
  }

  async delete(id: string): Promise<boolean> {
    this.db.execute('DELETE FROM encounters WHERE id = ?', [id]);
    const deleted = this.db.getModifiedRowsCount() > 0;
    if (deleted) {
      await this.db.persist();
    }
    return deleted;
  }
}
