import { describe, expect, it } from 'vitest';
import { COMPENDIUM } from '@data/index';
import type { CharacterCyberwareRecord, CharacterNetrunningRecord } from '@db/types';
import {
  buildNeuroportArchitecture,
  computeNetrunningOverview,
  getTargetQuickhackPasswalls,
  validateAddHardware,
  validateAddProgram,
  validateCyberdeckChange,
} from './netrunning';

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
    expect(overview.boosters.hasKrashBarrier).toBe(true);
    // Hardware (2 slots) fits inside 2 Ex-Disks; main deck uses 1 (Worm) + 2 (Black ICE Hellhound) = 3 slots!
    expect(overview.slots.totalUsedOnDeck).toBe(3);
    expect(overview.slots.availableDeckSlots).toBe(4);

    // Architecture: 2 Passwalls (DV8) + 1 Black ICE (Hellhound) + Control Node (DV10) = 4 floors
    expect(overview.neuroportArchitecture).toHaveLength(4);
    expect(overview.neuroportArchitecture[0]).toMatchObject({ kind: 'passwall', dv: 8 });
    expect(overview.neuroportArchitecture[2]).toMatchObject({ kind: 'black_ice' });
    expect(overview.neuroportArchitecture[3]).toMatchObject({ kind: 'control_node', dv: 10 });
  });

  it('includes Base Firewall Passwall (DV6) when Neuroport has 0 Self-ICE and ignores derezzed boosters', () => {
    const cyberware = [cw('cemk-neuroport')];
    const netrunning: CharacterNetrunningRecord[] = [
      {
        id: 'd1',
        characterId: 'c1',
        entryType: 'cyberdeck',
        itemId: 'deck-poor', // 5 slots
        name: 'Cyberdeck (Qualidade Baixa)',
        tier: 'Poor',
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
        rezCurrent: 0, // Derezzed!
        active: true,
        details: {},
      },
      {
        id: 'p2',
        characterId: 'c1',
        entryType: 'program',
        itemId: 'prog-speedygonzalez',
        name: 'Speedy Gonzalvez',
        tier: 'Booster',
        rezMax: 7,
        rezCurrent: 7,
        active: true,
        details: {},
      },
      {
        id: 'p3',
        characterId: 'c1',
        entryType: 'program',
        itemId: 'prog-armor',
        name: 'Armor',
        tier: 'Defender',
        rezMax: 7,
        rezCurrent: 7,
        active: true,
        details: {},
      },
      {
        id: 'p4',
        characterId: 'c1',
        entryType: 'program',
        itemId: 'prog-armor',
        name: 'Armor',
        tier: 'Defender',
        rezMax: 7,
        rezCurrent: 7,
        active: true,
        details: {},
      },
    ];

    const overview = computeNetrunningOverview({
      interfaceRank: 3,
      cyberware,
      netrunning,
    });

    expect(overview.boosters.breach).toBe(0); // Derezzed Worm gives no bonus
    expect(overview.boosters.speed).toBe(2);
    expect(overview.boosters.armorReduction).toBe(4); // Armor capped at 4

    const floors = buildNeuroportArchitecture(cyberware, []);
    expect(floors).toHaveLength(2);
    expect(floors[0]).toMatchObject({ kind: 'passwall', dv: 6 });
    expect(floors[1]).toMatchObject({ kind: 'control_node', dv: 10 });
  });

  it('validates Cyberdeck slot capacity on program/hardware addition and deck downgrade', () => {
    const poorDeck = COMPENDIUM.cyberdecks.find((d) => d.id === 'deck-poor')!; // 5 slots
    const worm = COMPENDIUM.programs.find((p) => p.id === 'prog-worm')!;
    const krash = COMPENDIUM.cyberdeckHardware.find((h) => h.id === 'hw-krash-barrier')!; // 2 slots

    const fullStandardDeck: CharacterNetrunningRecord[] = [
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
      ...Array.from({ length: 6 }, (_, i) => ({
        id: `p-${i}`,
        characterId: 'c1',
        entryType: 'program' as const,
        itemId: 'prog-worm',
        name: 'Worm',
        tier: 'Booster',
        rezMax: 7,
        rezCurrent: 7,
        active: true,
        details: {},
      })),
    ];

    // Downgrading from 7-slot deck with 6 slots used to 5-slot deck must be blocked
    expect(validateCyberdeckChange(fullStandardDeck, [], poorDeck).allowed).toBe(false);

    // 1 slot left: can add 1-slot program, cannot add 2-slot hardware without Ex-Disk
    expect(validateAddProgram(fullStandardDeck, [], worm).allowed).toBe(true);
    expect(validateAddHardware(fullStandardDeck, [], krash).allowed).toBe(false);

    // With 1 Ex-Disk, hardware uses 1 Ex-Disk slot + 1 remaining deck slot -> allowed!
    const withExDisk = [
      cw('cemk-neuroport'),
      cw('cemk-neuroport-cyberdeck-port'),
      cw('cemk-ex-disk'),
    ];
    expect(validateAddHardware(fullStandardDeck, withExDisk, krash).allowed).toBe(true);
  });

  it('resolves Quickhack target Passwalls for Base Firewall auto-bypass, Self-ICE, and Direct Connection', () => {
    // Interface Rank 2 vs Base Firewall (0 Self-ICE) -> must breach DV6
    expect(
      getTargetQuickhackPasswalls({
        targetSelfIceCount: 0,
        interfaceRank: 2,
        directConnection: false,
      }),
    ).toMatchObject({ passwallCount: 1, passwallDv: 6, autoBypassed: false });

    // Interface Rank 3+ vs Base Firewall -> auto-bypass!
    expect(
      getTargetQuickhackPasswalls({
        targetSelfIceCount: 0,
        interfaceRank: 3,
        directConnection: false,
      }),
    ).toMatchObject({ passwallCount: 0, passwallDv: 6, autoBypassed: true });

    // 2x Self-ICE -> 2 Passwalls at DV8 even for Rank 4
    expect(
      getTargetQuickhackPasswalls({
        targetSelfIceCount: 2,
        interfaceRank: 4,
        directConnection: false,
      }),
    ).toMatchObject({ passwallCount: 2, passwallDv: 8, autoBypassed: false });

    // Direct Connection -> ignores all Passwalls even against 3x Self-ICE
    expect(
      getTargetQuickhackPasswalls({
        targetSelfIceCount: 3,
        interfaceRank: 1,
        directConnection: true,
      }),
    ).toMatchObject({
      passwallCount: 0,
      passwallDv: null,
      autoBypassed: true,
      ignoredByDirectConnection: true,
    });
  });
});
