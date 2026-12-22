import { describe, expect, it } from 'vitest';
import {
  calculateMedtechMedicine,
  calculateSoloCombatAwareness,
  calculateTechMaker,
  get2077SourcingReach,
  getNetrunnerMetrics,
  getPassiveRoleSkillBonus,
} from './roleAbilities';

describe('Role Abilities Rules Engine (Core + 2077)', () => {
  it('computes Solo Combat Awareness point costs and active bonuses accurately', () => {
    const valid = calculateSoloCombatAwareness(6, {
      damageDeflection: 1, // 2 pts
      fumbleRecovery: false,
      initiativeReaction: 1, // 1 pt
      precisionAttack: 0,
      spotWeakness: 1, // 1 pt
      threatDetection: 2, // 2 pts
    });
    expect(valid.pointsSpent).toBe(6);
    expect(valid.pointsRemaining).toBe(0);
    expect(valid.isValid).toBe(true);
    expect(valid.bonuses.perception).toBe(2);

    const overBudget = calculateSoloCombatAwareness(4, {
      damageDeflection: 1, // 2
      fumbleRecovery: true, // 4
      initiativeReaction: 0,
      precisionAttack: 0,
      spotWeakness: 0,
      threatDetection: 0,
    });
    expect(overBudget.pointsSpent).toBe(6);
    expect(overBudget.isValid).toBe(false);
  });

  it('computes Netrunner 2077 Interface NET Actions, Quickhack tiers, and firewall auto-bypass', () => {
    expect(getNetrunnerMetrics(1)).toMatchObject({
      netActionsPerTurn: 2,
      unlockedQuickhackTiers: ['Simple'],
      autoBypassBaseNeuroportFirewall: false,
      scannerIsNetAction: true,
    });

    expect(getNetrunnerMetrics(3)).toMatchObject({
      netActionsPerTurn: 2,
      unlockedQuickhackTiers: ['Simple', 'Standard', 'Difficult'],
      autoBypassBaseNeuroportFirewall: true,
    });

    expect(getNetrunnerMetrics(4)).toMatchObject({
      netActionsPerTurn: 3,
      unlockedQuickhackTiers: ['Simple', 'Standard', 'Difficult', 'Advanced'],
      autoBypassBaseNeuroportFirewall: true,
    });

    expect(getNetrunnerMetrics(10).netActionsPerTurn).toBe(5);
  });

  it('computes Tech Maker (2 pts/rank) and Medtech Medicine (1 pt/rank) specialty budgets', () => {
    const tech = calculateTechMaker(4, {
      fieldExpertise: 3,
      upgradeExpertise: 2,
      fabricationExpertise: 2,
      inventionExpertise: 1,
    });
    expect(tech.totalBudget).toBe(8);
    expect(tech.pointsRemaining).toBe(0);
    expect(tech.isValid).toBe(true);

    const medtech = calculateMedtechMedicine(4, {
      surgery: 2,
      pharmaceuticals: 1,
      cryosystem: 1,
      unlockedFormulas: ['Speedheal'],
    });
    expect(medtech.surgerySkillLevel).toBe(4);
    expect(medtech.medicalTechSkillLevel).toBe(2);
    expect(medtech.pointsRemaining).toBe(0);
    expect(medtech.isValid).toBe(true);
  });

  it('applies 2077 Role sourcing tweaks and passive Role skill bonuses', () => {
    expect(get2077SourcingReach('Fixer', 1)).toContain('Expensive');
    expect(get2077SourcingReach('Fixer', 4)).toContain('Very Expensive');
    expect(get2077SourcingReach('Fixer', 9)).toContain('Super Luxury');
    expect(get2077SourcingReach('Nomad', 1)).toContain('Veículos');

    const soloPerception = getPassiveRoleSkillBonus(
      [
        {
          id: 'r1',
          characterId: 'c1',
          roleName: 'Solo',
          rank: 4,
          isPrimary: true,
          details: { combatAwareness: { threatDetection: 3 } },
        },
      ],
      'perception',
    );
    expect(soloPerception.bonus).toBe(3);

    const nomadDrive = getPassiveRoleSkillBonus(
      [
        {
          id: 'r2',
          characterId: 'c1',
          roleName: 'Nomad',
          rank: 4,
          isPrimary: true,
          details: {},
        },
      ],
      'drive-land-vehicle',
    );
    expect(nomadDrive.bonus).toBe(4);
  });
});
