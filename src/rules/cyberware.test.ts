import { describe, expect, it } from 'vitest';
import { COMPENDIUM } from '@data/index';
import type { CharacterCyberwareRecord } from '@db/types';
import { computeCharacterDerived } from './derived';
import {
  getCyberwareInitiativeBonus,
  getCyberwareSlotPools,
  getNeuroportDefenseSummary,
  resolveExperimentalSandevistanActivation,
  rollHumanityDice,
  validateCyberwareInstallation,
} from './cyberware';
import type { StatBlock } from './stats';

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

  it('enforces Linear Frame prerequisites, Skinweave/Subdermal exclusivity, BODY boosts, Pain Editor, Kerenzikov, and armor penalty', () => {
    const base = [makeInstalled('cemk-neuroport')];
    // Linear Frame Sigma requires Grafted Muscle & Bone Lace + BODY >= 6
    expect(
      validateCyberwareInstallation(base, byId('cw-linear-frame-sigma'), { baseBody: 6 }).allowed,
    ).toBe(false);

    const withGrafted = [...base, makeInstalled('cw-grafted-muscle-bone-lace')];
    expect(
      validateCyberwareInstallation(withGrafted, byId('cw-linear-frame-sigma'), { baseBody: 5 })
        .allowed,
    ).toBe(false);
    expect(
      validateCyberwareInstallation(withGrafted, byId('cw-linear-frame-sigma'), { baseBody: 6 })
        .allowed,
    ).toBe(true);

    // Skinweave and Subdermal Armor are mutually exclusive
    const withSkinweave = [...base, makeInstalled('cw-skinweave')];
    expect(validateCyberwareInstallation(withSkinweave, byId('cw-subdermal-armor')).allowed).toBe(
      false,
    );

    // Derived stats: Linear Frame Sigma -> BODY 12 (Max HP = 10 + 5*ceil((12+6)/2) = 55),
    // Pain Editor ignores Seriously Wounded -2, Armor Penalty -2 reduces REF/DEX/MOVE
    const stats: StatBlock = {
      INT: { baseValue: 6 },
      REF: { baseValue: 7 },
      DEX: { baseValue: 7 },
      TECH: { baseValue: 6 },
      COOL: { baseValue: 6 },
      WILL: { baseValue: 6 },
      LUCK: { baseValue: 6 },
      MOVE: { baseValue: 6 },
      BODY: { baseValue: 6 },
      EMP: { baseValue: 6 },
    };
    const installedFull = [
      makeInstalled('cemk-neuroport'),
      makeInstalled('cw-grafted-muscle-bone-lace'),
      makeInstalled('cw-linear-frame-sigma'),
      makeInstalled('cw-pain-editor'),
      makeInstalled('cw-kerenzikov'),
    ];
    const derived = computeCharacterDerived({
      stats,
      currentHp: 20, // <= 28 (Seriously Wounded)
      currentHumanity: 40,
      cyberware: installedFull,
      armorPenalty: -2,
    });
    expect(derived.effectiveStats.BODY).toBe(12);
    expect(derived.maxHp).toBe(55);
    expect(derived.deathSave).toBe(12);
    expect(derived.effectiveStats.REF).toBe(5);
    expect(derived.effectiveStats.DEX).toBe(5);
    expect(derived.effectiveStats.MOVE).toBe(4);
    expect(derived.wound.state).toBe('seriously_wounded');
    expect(derived.wound.checkPenalty).toBe(0); // Suppressed by Pain Editor!
    expect(getCyberwareInitiativeBonus(installedFull)).toBe(2); // Kerenzikov
  });
});
