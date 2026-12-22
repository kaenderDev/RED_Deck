import { describe, expect, it } from 'vitest';
import { COMPENDIUM } from '@data/index';
import type { CharacterCyberwareRecord } from '@db/types';
import {
  getCyberwareSlotPools,
  getNeuroportDefenseSummary,
  resolveExperimentalSandevistanActivation,
  rollHumanityDice,
  validateCyberwareInstallation,
} from './cyberware';

function makeInstalled(itemId: string, id = itemId): CharacterCyberwareRecord {
  const def = COMPENDIUM.cyberware.find((c) => c.id === itemId)!;
  return {
    id,
    characterId: 'char-1',
    itemId: def.id,
    name: def.name,
    category: def.category,
    era: '2070s',
    isBorgware: def.isBorgware,
    isFreeCreation: itemId === 'cemk-neuroport',
    parentCyberwareId: null,
    optionSlotsUsed: def.optionSlotsUsed,
    optionSlotsProvided: def.optionSlotsProvided,
    humanityLoss: itemId === 'cemk-neuroport' ? 0 : def.humanityLossAverage,
    maxHumanityPenalty: itemId === 'cemk-neuroport' ? 0 : def.maxHumanityPenalty,
    installed: true,
    details: {},
  };
}

const byId = (id: string) => COMPENDIUM.cyberware.find((c) => c.id === id)!;

describe('Cyberware Option Slots, 2077 Prerequisites & Humanity Rules', () => {
  it('enforces Neuroport prerequisite for non-fashionware cyberware while allowing fashionware', () => {
    const empty: CharacterCyberwareRecord[] = [];
    expect(validateCyberwareInstallation(empty, byId('cw-biomonitor')).allowed).toBe(true);
    expect(validateCyberwareInstallation(empty, byId('cemk-neuroport')).allowed).toBe(true);
    expect(validateCyberwareInstallation(empty, byId('cw-cyberarm')).allowed).toBe(false);
  });

  it('validates Option Slots across Cyberarm and Neuralware and enforces 1-Speedware limit', () => {
    const installed = [
      makeInstalled('cemk-neuroport'),
      makeInstalled('cw-cyberarm'),
      makeInstalled('cemk-mantis-blade'), // uses 2 of 4 cyberarm slots
      makeInstalled('cemk-gorilla-arm'), // uses 2 of 4 cyberarm slots (4/4 full)
      makeInstalled('cw-kerenzikov'), // 1 speedware installed
    ];

    const pools = getCyberwareSlotPools(installed);
    const limbPool = pools.find((p) => p.pool === 'cyberlimb');
    expect(limbPool).toMatchObject({ provided: 4, used: 4, available: 0 });

    // 3rd Cyberarm option blocked due to 0 available slots
    expect(validateCyberwareInstallation(installed, byId('cemk-monowire')).allowed).toBe(false);

    // 2nd Speedware blocked
    expect(
      validateCyberwareInstallation(installed, byId('cemk-experimental-sandevistan')).allowed,
    ).toBe(false);
  });

  it('enforces Self-ICE max 3 cap, Ex-Disk Cyberdeck Port prerequisite, and Passwall DV progression', () => {
    const base = [makeInstalled('cemk-neuroport')];
    expect(validateCyberwareInstallation(base, byId('cemk-ex-disk')).allowed).toBe(false);

    const withPortAndIce = [
      makeInstalled('cemk-neuroport'),
      makeInstalled('cemk-neuroport-cyberdeck-port'),
      makeInstalled('cemk-self-ice', 'ice-1'),
      makeInstalled('cemk-self-ice', 'ice-2'),
      makeInstalled('cemk-self-ice', 'ice-3'),
    ];
    expect(validateCyberwareInstallation(withPortAndIce, byId('cemk-self-ice')).allowed).toBe(false);
    expect(getNeuroportDefenseSummary(withPortAndIce)).toMatchObject({
      hasNeuroport: true,
      hasCyberdeckPort: true,
      selfIceCount: 3,
      passwallDv: 10,
      quickhackRangeMeters: 50,
    });
  });

  it('resolves Experimental Sandevistan 2d6 HL and direct HP damage at negative Humanity', () => {
    const rngFourEach = () => 0.55; // face 4 on d6 -> 2d6 = 8
    expect(rollHumanityDice('2d6', rngFourEach)).toBe(8);
    expect(rollHumanityDice('1d6/2', rngFourEach)).toBe(2);

    const positive = resolveExperimentalSandevistanActivation({
      currentHumanity: 12,
      rng: rngFourEach,
    });
    expect(positive).toEqual({
      humanityLost: 8,
      nextHumanity: 4,
      directHpDamage: 0,
      enteredExtremeCyberpsychosis: false,
    });

    const negative = resolveExperimentalSandevistanActivation({
      currentHumanity: -2,
      rng: rngFourEach,
    });
    expect(negative).toEqual({
      humanityLost: 8,
      nextHumanity: -10,
      directHpDamage: 8,
      enteredExtremeCyberpsychosis: true,
    });
  });
});
