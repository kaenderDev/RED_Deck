import { describe, expect, it } from 'vitest';
import {
  calculateCyberwareMaxHumanityPenalty,
  calculateDeathSave,
  calculateHumanityMetrics,
  calculateMaxHp,
  calculateMovement,
  calculateSeriouslyWoundedThreshold,
  calculateWoundState,
  computeCharacterDerived,
  getEffectiveStat,
  STAT_DEFINITIONS,
  STAT_KEYS,
  validateCompletePackageStats,
  type StatBlock,
} from './index';

function makeStatBlock(overrides: Partial<Record<(typeof STAT_KEYS)[number], number>> = {}): StatBlock {
  const block = {} as StatBlock;
  for (const key of STAT_KEYS) {
    block[key] = { baseValue: overrides[key] ?? 5, tempModifier: 0 };
  }
  return block;
}

describe('Core Rules Engine — STATs & Complete Package Validation', () => {
  it('defines all 10 Cyberpunk RED STATs', () => {
    expect(STAT_KEYS).toHaveLength(10);
    for (const key of STAT_KEYS) {
      expect(STAT_DEFINITIONS[key].key).toBe(key);
      expect(STAT_DEFINITIONS[key].name.length).toBeGreaterThan(0);
    }
  });

  it('computes effective STAT with temporary modifiers and floor clamping', () => {
    expect(getEffectiveStat({ baseValue: 6, tempModifier: 2 })).toBe(8);
    expect(getEffectiveStat({ baseValue: 3, tempModifier: -5 })).toBe(0);
    expect(getEffectiveStat({ baseValue: 3, tempModifier: -5 }, 1)).toBe(1);
  });

  it('validates Complete Package 62-point STAT distribution and 2..8 range', () => {
    const valid = validateCompletePackageStats({
      INT: 7,
      REF: 8,
      DEX: 7,
      TECH: 6,
      COOL: 6,
      WILL: 6,
      LUCK: 5,
      MOVE: 6,
      BODY: 6,
      EMP: 5,
    });
    expect(valid.total).toBe(62);
    expect(valid.remaining).toBe(0);
    expect(valid.outOfRange).toEqual([]);
    expect(valid.isValid).toBe(true);

    const invalid = validateCompletePackageStats({
      INT: 9,
      REF: 8,
      DEX: 7,
      TECH: 6,
      COOL: 6,
      WILL: 6,
      LUCK: 1,
      MOVE: 6,
      BODY: 6,
      EMP: 5,
    });
    expect(invalid.outOfRange).toEqual(['INT', 'LUCK']);
    expect(invalid.remaining).toBe(2);
    expect(invalid.isValid).toBe(false);
  });
});

describe('Core Rules Engine — HP, Wound States & Movement', () => {
  it('matches official Core Rulebook p. 79 Hit Points table across even and odd averages', () => {
    const tableSamples: Array<[number, number, number]> = [
      [2, 2, 20],
      [2, 3, 25],
      [3, 4, 30],
      [4, 5, 35],
      [5, 5, 35],
      [6, 7, 45],
      [8, 8, 50],
      [10, 10, 60],
      [12, 8, 60],
      [14, 9, 70],
      [15, 10, 75],
    ];

    for (const [body, will, expectedHp] of tableSamples) {
      expect(calculateMaxHp(body, will)).toBe(expectedHp);
    }
  });

  it('calculates Seriously Wounded threshold (half Max HP rounded up) and Death Save (BODY)', () => {
    expect(calculateSeriouslyWoundedThreshold(35)).toBe(18);
    expect(calculateSeriouslyWoundedThreshold(40)).toBe(20);
    expect(calculateSeriouslyWoundedThreshold(25)).toBe(13);
    expect(calculateDeathSave(6)).toBe(6);
    expect(calculateDeathSave(12)).toBe(12);
  });

  it('transitions accurately across all 4 wound states and respects Berserk penalty suppression', () => {
    // Max HP 35 => Seriously Wounded threshold = 18
    expect(calculateWoundState({ currentHp: 35, maxHp: 35 })).toMatchObject({
      state: 'uninjured',
      checkPenalty: 0,
      movePenalty: 0,
      stabilizationDv: null,
      requiresDeathSave: false,
    });

    expect(calculateWoundState({ currentHp: 19, maxHp: 35 })).toMatchObject({
      state: 'lightly_wounded',
      checkPenalty: 0,
      movePenalty: 0,
      stabilizationDv: 10,
      requiresDeathSave: false,
    });

    expect(calculateWoundState({ currentHp: 18, maxHp: 35 })).toMatchObject({
      state: 'seriously_wounded',
      checkPenalty: -2,
      movePenalty: 0,
      stabilizationDv: 13,
      requiresDeathSave: false,
    });

    expect(calculateWoundState({ currentHp: 0, maxHp: 35 })).toMatchObject({
      state: 'mortally_wounded',
      checkPenalty: -4,
      movePenalty: -6,
      stabilizationDv: 15,
      requiresDeathSave: true,
    });

    // Berserk Implant (2077): suppresses check & MOVE penalties, Death Saves still required
    expect(
      calculateWoundState({ currentHp: 0, maxHp: 35, ignoreWoundPenalties: true }),
    ).toMatchObject({
      state: 'mortally_wounded',
      checkPenalty: 0,
      movePenalty: 0,
      requiresDeathSave: true,
      woundPenaltiesSuppressed: true,
    });
  });

  it('clamps MOVE to a minimum of 1 square (2m) when Mortally Wounded', () => {
    expect(calculateMovement(5, -6)).toEqual({
      baseMove: 5,
      effectiveMove: 1,
      squaresPerTurn: 1,
      metersPerTurn: 2,
      runMetersPerTurn: 4,
    });

    expect(calculateMovement(8, -6)).toEqual({
      baseMove: 8,
      effectiveMove: 2,
      squaresPerTurn: 2,
      metersPerTurn: 4,
      runMetersPerTurn: 8,
    });
  });
});

describe('Core Rules Engine — Humanity, Max Humanity & Effective EMP', () => {
  it('excludes fashionware, uninstalled items, and free 2077 creation Neuroport from Max Humanity loss', () => {
    const penalty = calculateCyberwareMaxHumanityPenalty([
      { category: 'neuralware', isBorgware: false, isFreeCreation: true, installed: true },
      { category: 'fashionware', isBorgware: false, isFreeCreation: false, installed: true },
      { category: 'cyberoptics', isBorgware: false, isFreeCreation: false, installed: false },
      { category: 'cyberlimb', isBorgware: false, isFreeCreation: false, installed: true },
      { category: 'borgware', isBorgware: true, isFreeCreation: false, installed: true },
    ]);

    expect(penalty).toBe(6); // 2 (cyberlimb) + 4 (borgware)
  });

  it('recalculates effective EMP at tens thresholds and detects all cyberpsychosis states', () => {
    const stable = calculateHumanityMetrics({ baseEmp: 6, currentHumanity: 44 });
    expect(stable.effectiveEmp).toBe(4);
    expect(stable.psychosisState).toBe('stable');

    const dropped = calculateHumanityMetrics({ baseEmp: 6, currentHumanity: 39 });
    expect(dropped.effectiveEmp).toBe(3);

    const borderline = calculateHumanityMetrics({ baseEmp: 6, currentHumanity: 25 });
    expect(borderline.effectiveEmp).toBe(2);
    expect(borderline.psychosisState).toBe('borderline');

    const cyberpsycho = calculateHumanityMetrics({ baseEmp: 6, currentHumanity: 9 });
    expect(cyberpsycho.effectiveEmp).toBe(0);
    expect(cyberpsycho.psychosisState).toBe('cyberpsychosis');

    const extreme = calculateHumanityMetrics({ baseEmp: 6, currentHumanity: -4 });
    expect(extreme.effectiveEmp).toBe(0);
    expect(extreme.psychosisState).toBe('extreme_cyberpsychosis');
  });

  it('computes full derived character snapshot cohesively', () => {
    const derived = computeCharacterDerived({
      stats: makeStatBlock({ BODY: 8, WILL: 6, EMP: 6, MOVE: 5 }),
      currentHp: 0,
      currentHumanity: 42,
      cyberware: [
        { category: 'neuralware', isBorgware: false, isFreeCreation: true, installed: true },
        { category: 'borgware', isBorgware: true, isFreeCreation: false, installed: true },
        { category: 'neuralware', isBorgware: false, isFreeCreation: false, installed: true },
      ],
      deathSavePenalty: 2,
    });

    expect(derived.maxHp).toBe(45); // 10 + 5 * ceil(14/2)
    expect(derived.seriouslyWoundedThreshold).toBe(23);
    expect(derived.deathSave).toBe(8);
    expect(derived.deathSavePenalty).toBe(2);
    expect(derived.wound.state).toBe('mortally_wounded');
    expect(derived.wound.checkPenalty).toBe(-4);
    expect(derived.effectiveStats.MOVE).toBe(1);
    expect(derived.humanity.maxHumanity).toBe(54); // 60 - (4 + 2)
    expect(derived.effectiveStats.EMP).toBe(4);
  });
});
