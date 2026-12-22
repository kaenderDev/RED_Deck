import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  createInMemoryStore,
  parseAndValidateCharacterJson,
  RedDeckStore,
  serializeCharacterToJson,
} from './index';
import { buildPrintableCharacterHtml } from '@ui/utils/printCharacterPdf';

describe('Character JSON Export/Import & Printable PDF Generation', () => {
  let store: RedDeckStore;

  beforeEach(async () => {
    store = createInMemoryStore();
    await store.init();
  });

  afterEach(() => {
    store.close();
  });

  it('round-trips a full 2070s Netrunner character via JSON into a fresh SQLite store', async () => {
    const lucy = await store.characters.create({
      handle: 'Lucy',
      realName: 'Lucyna Kushinada',
      primaryRole: 'Netrunner',
      primaryRoleRank: 4,
      era: '2070s',
      eurobucks: 1800,
    });

    const neuroportId = lucy.cyberware[0].id;
    const enriched = await store.characters.update(lucy.id, {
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
          details: {},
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
          ammoType: 'Improved Smart',
          rebuildType: 'smart',
          details: { damage: '3d6', rof: 2, skillId: 'handgun' },
        },
      ],
    });

    const json = serializeCharacterToJson(enriched);
    const parsed = parseAndValidateCharacterJson(json);
    expect(parsed.valid).toBe(true);

    const freshStore = createInMemoryStore();
    await freshStore.init();
    const imported = await freshStore.characters.importFromJson(json);
    expect(imported.id).not.toBe(enriched.id);
    expect(imported.handle).toBe('Lucy');
    expect(imported.eurobucks).toBe(1800);
    expect(imported.items).toHaveLength(1);
    expect(imported.cyberware).toHaveLength(2);
    const impNeuroport = imported.cyberware.find((c) => c.itemId === 'cemk-neuroport');
    const impSelfIce = imported.cyberware.find((c) => c.itemId === 'cemk-self-ice');
    expect(impSelfIce?.parentCyberwareId).toBe(impNeuroport?.id);
    freshStore.close();
  });

  it('rejects malformed or incompatible JSON files with friendly Portuguese messages', async () => {
    expect(parseAndValidateCharacterJson('{ broken').valid).toBe(false);
    expect(parseAndValidateCharacterJson('{"format":"other"}')).toEqual({
      valid: false,
      error: expect.stringMatching(/Formato incompatível/i),
    });
    expect(
      parseAndValidateCharacterJson(
        JSON.stringify({
          format: 'red-deck-character',
          schemaVersion: 1,
          character: { handle: '', era: '2070s', primaryRole: 'Solo', stats: {} },
        }),
      ),
    ).toEqual({
      valid: false,
      error: expect.stringMatching(/handle/i),
    });

    await expect(store.characters.importFromJson('not json')).rejects.toThrow(/JSON inválido/i);
  });

  it('builds clean printable PDF HTML for both 2045 Core and 2070s Edgerunners characters', async () => {
    const core2045 = await store.characters.create({
      handle: 'Morgan Blackhand',
      primaryRole: 'Solo',
      primaryRoleRank: 4,
      era: '2045',
      includeFreeNeuroport: false,
    });
    const html2045 = buildPrintableCharacterHtml(core2045);
    expect(html2045).toContain('Morgan Blackhand');
    expect(html2045).toContain('Time of the Red (2045)');
    expect(html2045).not.toContain('Synapse Burnout');

    const net2077 = await store.characters.create({
      handle: 'Songbird',
      primaryRole: 'Netrunner',
      primaryRoleRank: 4,
      era: '2070s',
      includeFreeNeuroport: true,
    });
    const html2077 = buildPrintableCharacterHtml(net2077);
    expect(html2077).toContain('Songbird');
    expect(html2077).toContain('Night City 2077 (CEMK)');
    expect(html2077).toContain('Neuroport NET Architecture');
    expect(html2077).toContain('Synapse Burnout');
  });
});
