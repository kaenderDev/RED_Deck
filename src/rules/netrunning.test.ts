import { describe, expect, it } from 'vitest';
import { COMPENDIUM } from '@data/index';
import type { CharacterCyberwareRecord, CharacterNetrunningRecord } from '@db/types';
import { computeNetrunningOverview } from './netrunning';

function cw(itemId: string, id = itemId): CharacterCyberwareRecord {
  const def = COMPENDIUM.cyberware.find((c) => c.id === itemId)!;
  return {
    id,
    characterId: 'c1',
    itemId: def.id,
    name: def.name,
    category: def.category,
    era: '2070s',
    isBorgware: def.isBorgware,
    isFreeCreation: itemId === 'cemk-neuroport',
    parentCyberwareId: null,
    optionSlotsUsed: def.optionSlotsUsed,
    optionSlotsProvided: def.optionSlotsProvided,
    humanityLoss: 0,
    maxHumanityPenalty: 0,
    installed: true,
    details: {},
  };
}

describe('Netrunning & 2077 Quickhacking Rules Engine', () => {
  it('computes external cyberdeck range (6m / 8m) vs Neuroport Cyberdeck Port (50m / 20m)', () => {
    const basicNet: CharacterNetrunningRecord[] = [
      {
        id: 'd1',
        characterId: 'c1',
        entryType: 'cyberdeck',
        itemId: 'deck-standard',
        name: 'Cyberdeck (Padrão)',
        tier: 'Standard',
        rezMax: null,
        rezCurrent: null,
        active: true,
        details: {},
      },
    ];

    const external = computeNetrunningOverview({
      interfaceRank: 2,
      cyberware: [cw('cemk-neuroport')],
      netrunning: basicNet,
    });
    expect(external.quickhackRangeMeters).toBe(6);
    expect(external.netArchRangeMeters).toBe(6);
    expect(external.autoBypassBaseFirewall).toBe(false);

    const withRangeHw = computeNetrunningOverview({
      interfaceRank: 2,
      cyberware: [cw('cemk-neuroport')],
      netrunning: [
        ...basicNet,
        {
          id: 'hw1',
          characterId: 'c1',
          entryType: 'hardware',
          itemId: 'hw-range-upgrade',
          name: 'Range Upgrade',
          tier: null,
          rezMax: null,
          rezCurrent: null,
          active: true,
          details: {},
        },
      ],
    });
    expect(withRangeHw.quickhackRangeMeters).toBe(8);

    const withPort = computeNetrunningOverview({
      interfaceRank: 4,
      cyberware: [cw('cemk-neuroport'), cw('cemk-neuroport-cyberdeck-port')],
      netrunning: basicNet,
    });
    expect(withPort.quickhackRangeMeters).toBe(50);
    expect(withPort.netArchRangeMeters).toBe(20);
    expect(withPort.autoBypassBaseFirewall).toBe(true);
    expect(withPort.netActionsPerTurn).toBe(3);
    expect(withPort.directConnectionNetActions).toBe(4);
  });

  it('builds dynamic Neuroport Architecture floors with Self-ICE, connected Black ICE, and Ex-Disk slots', () => {
    const cyberware = [
      cw('cemk-neuroport'),
      cw('cemk-neuroport-cyberdeck-port'),
      cw('cemk-self-ice', 'ice-1'),
      cw('cemk-self-ice', 'ice-2'),
      cw('cemk-ex-disk', 'ex-1'),
      cw('cemk-ex-disk', 'ex-2'),
    ];

    const netrunning: CharacterNetrunningRecord[] = [
      {
        id: 'd1',
        characterId: 'c1',
        entryType: 'cyberdeck',
        itemId: 'deck-standard', // 7 slots
        name: 'Cyberdeck (Padrão)',
        tier: 'Standard',
        rezMax: null,
        rezCurrent: null,
        active: true,
        details: {},
      },
      {
        id: 'p1',
        characterId: 'c1',
        entryType: 'program',
        itemId: 'prog-worm',
        name: 'Worm',
        tier: 'Booster',
        rezMax: 7,
        rezCurrent: 7,
        active: true,
        details: {},
      },
      {
        id: 'p2',
        characterId: 'c1',
        entryType: 'program',
        itemId: 'ice-hellhound',
        name: 'Hellhound',
        tier: 'Black ICE',
        rezMax: 20,
        rezCurrent: 20,
        active: true,
        details: {},
      },
      {
        id: 'hw1',
        characterId: 'c1',
        entryType: 'hardware',
        itemId: 'hw-krash-barrier', // 2 slots -> absorbed by 2 Ex-Disks!
        name: 'KRASH Barrier',
        tier: null,
        rezMax: null,
        rezCurrent: null,
        active: true,
        details: {},
      },
    ];

    const overview = computeNetrunningOverview({
      interfaceRank: 4,
      cyberware,
      netrunning,
    });

    // 2+ Ex-Disks add +1 NET Action on top of Direct Connection (+1) => 3 + 2 = 5
    expect(overview.directConnectionNetActions).toBe(5);
    expect(overview.boosters.breach).toBe(2);
    // Hardware (2 slots) fits inside 2 Ex-Disks, so main deck only uses 2 slots for programs!
    expect(overview.slots.totalUsedOnDeck).toBe(2);
    expect(overview.slots.availableDeckSlots).toBe(5);

    // Architecture: 2 Passwalls (DV8) + 1 Black ICE (Hellhound) + Control Node (DV10) = 4 floors
    expect(overview.neuroportArchitecture).toHaveLength(4);
    expect(overview.neuroportArchitecture[0]).toMatchObject({ kind: 'passwall', dv: 8 });
    expect(overview.neuroportArchitecture[2]).toMatchObject({ kind: 'black_ice' });
    expect(overview.neuroportArchitecture[3]).toMatchObject({ kind: 'control_node', dv: 10 });
  });
});
