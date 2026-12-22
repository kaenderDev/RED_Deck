import { describe, expect, it } from 'vitest';
import { COMPENDIUM } from '@data/index';
import { ALL_ROLE_NAMES } from '@db/types';
import {
  calculateSkillPointsSpent,
  getBaselineSkills,
  ROLE_STARTER_PACKAGES,
  rollEdgerunnerStatsForRole,
  validateCompletePackageStats,
  validateCreationBudgets,
  validateCreationSkills,
} from './index';

describe('Character Creation Rules & Role Starter Packages', () => {
  const weaponIds = new Set(COMPENDIUM.weapons.map((w) => w.id));
  const armorIds = new Set(COMPENDIUM.armors.map((a) => a.id));
  const cyberwareIds = new Set(COMPENDIUM.cyberware.map((c) => c.id));
  const gearIds = new Set(COMPENDIUM.gear.map((g) => g.id));

  it('provides valid 62-point STATs, 86-point Skills, and valid Compendium IDs for all 10 Roles', () => {
    for (const role of ALL_ROLE_NAMES) {
      const pkg = ROLE_STARTER_PACKAGES[role];
      const statCheck = validateCompletePackageStats(pkg.stats);
      expect(statCheck.isValid, `${role} STATs invalid: total=${statCheck.total}`).toBe(true);

      const skillCheck = validateCreationSkills(pkg.skillLevels);
      expect(
        skillCheck.isValid,
        `${role} Skills invalid: spent=${skillCheck.pointsSpent}, missing=${skillCheck.missingBasicSkills.join(',')}`,
      ).toBe(true);

      for (const id of pkg.weaponIds) {
        expect(weaponIds.has(id), `${role} missing weapon ${id}`).toBe(true);
      }
      for (const id of pkg.armorIds) {
        expect(armorIds.has(id), `${role} missing armor ${id}`).toBe(true);
      }
      for (const id of pkg.cyberwareIds) {
        expect(cyberwareIds.has(id), `${role} missing cyberware ${id}`).toBe(true);
      }
      for (const id of pkg.gearIds) {
        expect(gearIds.has(id), `${role} missing gear ${id}`).toBe(true);
      }
    }
  });

  it('calculates baseline 13 Basic Skills as 26 points and doubles cost for x2 skills', () => {
    const baseline = getBaselineSkills();
    expect(calculateSkillPointsSpent(baseline)).toBe(26);

    const withAutofire = { ...baseline, autofire: 4 }; // 4 * 2 = 8 pts
    expect(calculateSkillPointsSpent(withAutofire)).toBe(34);

    const invalidOverMax = validateCreationSkills({ ...baseline, handgun: 7 });
    expect(invalidOverMax.overMaxSkills).toContain('handgun');
    expect(invalidOverMax.isValid).toBe(false);
  });

  it('rolls legal 2..8 Edgerunner STATs for every Role', () => {
    for (const role of ALL_ROLE_NAMES) {
      const rolled = rollEdgerunnerStatsForRole(role, () => 0.5);
      for (const val of Object.values(rolled)) {
        expect(val).toBeGreaterThanOrEqual(2);
        expect(val).toBeLessThanOrEqual(8);
      }
    }
  });

  it('validates Complete Package 2550 eb gear and 800 eb fashion budgets', () => {
    const ok = validateCreationBudgets(2100, 600);
    expect(ok.isValid).toBe(true);
    expect(ok.gearRemaining).toBe(450);
    expect(ok.fashionRemaining).toBe(200);

    const over = validateCreationBudgets(2600, 900);
    expect(over.isValid).toBe(false);
    expect(over.gearRemaining).toBe(-50);
    expect(over.fashionRemaining).toBe(-100);
  });
});
