import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  createInMemoryStore,
  CURRENT_SCHEMA_VERSION,
  isValidSqliteBytes,
  MemoryPersistence,
  RedDeckStore,
} from './index';

describe('RED_Deck SQLite Storage & Repositories', () => {
  let store: RedDeckStore;

  beforeEach(async () => {
    store = createInMemoryStore();
    await store.init();
  });

  afterEach(() => {
    store.close();
  });

  it('initializes SQLite WASM, runs migrations idempotently, and persists binary snapshot', async () => {
    const persistence = new MemoryPersistence();
    const first = new RedDeckStore(persistence);
    await first.init();

    const status = first.getStatus();
    expect(status.ready).toBe(true);
    expect(status.schemaVersion).toBe(CURRENT_SCHEMA_VERSION);
    expect(status.persistedBytes).toBeGreaterThan(0);

    await first.campaigns.create({ name: 'Mesa 2077', era: '2070s' });
    first.close();

    // Reload from same persistence adapter to verify survival across reloads
    const second = new RedDeckStore(persistence);
    await second.init();
    expect(second.getStatus().schemaVersion).toBe(CURRENT_SCHEMA_VERSION);
    expect(second.campaigns.list()).toHaveLength(1);
    expect(second.campaigns.list()[0].name).toBe('Mesa 2077');
    second.close();
  });

  it('supports full CRUD for campaigns and preserves characters when deleting a campaign folder', async () => {
    const campaign = await store.campaigns.create({
      name: 'Night City 2045',
      era: '2045',
      description: 'Campanha inicial',
    });

    const renamed = await store.campaigns.update(campaign.id, { name: 'Time of the Red' });
    expect(renamed.name).toBe('Time of the Red');

    const char = await store.characters.create({
      handle: 'Johnny',
      primaryRole: 'Rockerboy',
      era: '2045',
      campaignId: campaign.id,
    });
    expect(char.campaignId).toBe(campaign.id);

    const deleted = await store.campaigns.delete(campaign.id);
    expect(deleted).toBe(true);

    // Character must remain intact with campaignId = null (ON DELETE SET NULL)
    const reloaded = store.characters.getById(char.id);
    expect(reloaded).not.toBeNull();
    expect(reloaded?.campaignId).toBeNull();
  });

  it('creates 2070s characters with a free Neuroport and hydrates all related tables', async () => {
    const lucy = await store.characters.create({
      handle: 'Lucy',
      realName: 'Lucyna Kushinada',
      primaryRole: 'Netrunner',
      primaryRoleRank: 4,
      era: '2070s',
      stats: { INT: 8, REF: 7, DEX: 7, TECH: 6, COOL: 7, WILL: 6, LUCK: 6, MOVE: 7, BODY: 4, EMP: 6 },
    });

    expect(lucy.currentHp).toBe(35); // 10 + 5 * ceil((4+6)/2)
    expect(lucy.currentHumanity).toBe(60);
    expect(lucy.cyberware).toHaveLength(1);
    expect(lucy.cyberware[0].name).toBe('Neuroport');
    expect(lucy.cyberware[0].isFreeCreation).toBe(true);
    expect(lucy.cyberware[0].humanityLoss).toBe(0);

    const neuroportId = lucy.cyberware[0].id;
    const updated = await store.characters.update(lucy.id, {
      skills: [{ skillId: 'interface-compat', level: 6, isDoubleCost: false, tempModifier: 0 }],
      cyberware: [
        lucy.cyberware[0],
        {
          itemId: 'cemk-self-ice',
          name: 'Self-ICE',
          category: 'neuralware',
          era: '2070s',
          isBorgware: false,
          isFreeCreation: false,
          parentCyberwareId: neuroportId,
          optionSlotsUsed: 1,
          optionSlotsProvided: 0,
          humanityLoss: 3,
          maxHumanityPenalty: 2,
          installed: true,
          details: { passwallDv: 6 },
        },
      ],
      items: [
        {
          itemId: 'cemk-yukimura',
          name: 'Arasaka HJKE-11 Yukimura',
          itemType: 'weapon',
          era: '2070s',
          quantity: 1,
          equipped: true,
          isHomebrew: false,
          spMax: null,
          spCurrent: null,
          ammoCurrent: 30,
          ammoMax: 30,
          ammoType: 'Improved Smart Medium Pistol',
          rebuildType: 'smart',
          details: { damage: '3d6' },
        },
      ],
      netrunning: [
        {
          entryType: 'quickhack',
          itemId: 'qh-short-circuit',
          name: 'Short Circuit',
          tier: 'standard',
          rezMax: null,
          rezCurrent: null,
          active: true,
          details: { dv: 8 },
        },
      ],
      injuries: [
        {
          location: 'body',
          injuryId: 'broken-ribs',
          name: 'Broken Ribs',
          status: 'active',
          effectSummary: 'Take 5 damage if moving >4m',
        },
      ],
      humanityLog: [
        {
          delta: -3,
          reason: 'Instalação de Self-ICE',
          sourceType: 'cyberware',
        },
      ],
    });

    expect(updated.skills).toHaveLength(1);
    expect(updated.cyberware).toHaveLength(2);
    expect(updated.items[0].rebuildType).toBe('smart');
    expect(updated.netrunning[0].entryType).toBe('quickhack');
    expect(updated.injuries[0].name).toBe('Broken Ribs');
    expect(updated.humanityLog[0].delta).toBe(-3);

    // Deep duplicate remaps cyberware parent links cleanly
    const clone = await store.characters.duplicate(updated.id, 'Lucy Clone');
    expect(clone.id).not.toBe(updated.id);
    expect(clone.handle).toBe('Lucy Clone');
    expect(clone.cyberware).toHaveLength(2);
    const clonedNeuroport = clone.cyberware.find((c) => c.itemId === 'cemk-neuroport');
    const clonedSelfIce = clone.cyberware.find((c) => c.itemId === 'cemk-self-ice');
    expect(clonedNeuroport).toBeDefined();
    expect(clonedSelfIce?.parentCyberwareId).toBe(clonedNeuroport?.id);
    expect(clonedNeuroport?.id).not.toBe(neuroportId);

    // Deleting source cascades cleanly without touching clone
    expect(await store.characters.delete(updated.id)).toBe(true);
    expect(store.characters.getById(updated.id)).toBeNull();
    expect(store.characters.getById(clone.id)?.items).toHaveLength(1);
  });

  it('filters characters by campaign, era, and search query', async () => {
    const camp = await store.campaigns.create({ name: 'Afterlife', era: '2070s' });
    await store.characters.create({
      handle: 'David',
      primaryRole: 'Solo',
      era: '2070s',
      campaignId: camp.id,
    });
    await store.characters.create({
      handle: 'Morgan',
      primaryRole: 'Solo',
      era: '2045',
    });

    expect(store.characters.list({ era: '2070s' })).toHaveLength(1);
    expect(store.characters.list({ campaignId: 'unassigned' })).toHaveLength(1);
    expect(store.characters.list({ search: 'dav' })).toHaveLength(1);
    expect(store.characters.list({ search: 'solo' })).toHaveLength(2);
  });

  it('exports valid .sqlite bytes, imports into a fresh store, and rejects invalid files', async () => {
    await store.characters.create({
      handle: 'Rebecca',
      primaryRole: 'Solo',
      era: '2070s',
    });

    const exported = store.exportSqliteBytes();
    expect(isValidSqliteBytes(exported)).toBe(true);

    const target = createInMemoryStore();
    await target.init();
    expect(target.characters.list()).toHaveLength(0);

    await target.importSqliteBytes(exported);
    const importedList = target.characters.list();
    expect(importedList).toHaveLength(1);
    expect(importedList[0].handle).toBe('Rebecca');

    await expect(target.importSqliteBytes(new Uint8Array([1, 2, 3, 4]))).rejects.toThrow(
      /Arquivo de backup inválido/i,
    );
    target.close();
  });
});
