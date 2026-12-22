import { describe, expect, it } from 'vitest';
import {
  COMPENDIUM,
  getCriticalInjuryByRoll,
  getRoleByName,
  getSkillById,
  getWeaponRangeDv,
} from './index';

describe('Core Rulebook v1.22 Compendium Data Integrity', () => {
  it('contains all 10 official Roles with unique names and Role Abilities', () => {
    expect(COMPENDIUM.roles).toHaveLength(10);
    expect(getRoleByName('Solo')?.abilityName).toBe('Combat Awareness');
    expect(getRoleByName('Netrunner')?.abilityName).toBe('Interface');
    expect(getRoleByName('Medtech')?.abilityName).toBe('Medicine');
  });

  it('contains all 66 official Skills, 13 Basic Skills, and all x2 cost skills', () => {
    expect(COMPENDIUM.skills).toHaveLength(66);

    const uniqueIds = new Set(COMPENDIUM.skills.map((s) => s.id));
    expect(uniqueIds.size).toBe(66);

    const basicSkills = COMPENDIUM.skills.filter((s) => s.isBasicSkill);
    expect(basicSkills).toHaveLength(13);

    const doubleCostIds = COMPENDIUM.skills
      .filter((s) => s.isDoubleCost)
      .map((s) => s.id)
      .sort();
    expect(doubleCostIds).toEqual([
      'autofire',
      'demolitions',
      'electronics-security-tech',
      'heavy-weapons',
      'martial-arts',
      'paramedic',
      'pilot-air-vehicle',
    ]);

    expect(getSkillById('handgun')?.stat).toBe('REF');
    expect(getSkillById('cybertech')?.stat).toBe('TECH');
  });

  it('resolves exact Single Shot and Autofire Range DVs from Core Rulebook p. 173', () => {
    expect(getWeaponRangeDv('pistol', 5)).toBe(13);
    expect(getWeaponRangeDv('pistol', 20)).toBe(20);
    expect(getWeaponRangeDv('pistol', 300)).toBeNull();

    expect(getWeaponRangeDv('assault_rifle', 40)).toBe(13);
    expect(getWeaponRangeDv('assault_rifle', 14, true)).toBe(17);
    expect(getWeaponRangeDv('smg', 10, true)).toBe(17);
    expect(getWeaponRangeDv('pistol', 10, true)).toBeNull();
  });

  it('contains all 22 Critical Injuries covering rolls 2 through 12 for both Body and Head', () => {
    expect(COMPENDIUM.criticalInjuries).toHaveLength(22);

    for (const location of ['body', 'head'] as const) {
      for (let roll = 2; roll <= 12; roll += 1) {
        const injury = getCriticalInjuryByRoll(location, roll);
        expect(injury, `Missing ${location} injury for roll ${roll}`).not.toBeNull();
      }
    }

    expect(getCriticalInjuryByRoll('body', 5)?.name).toBe('Broken Ribs');
    expect(getCriticalInjuryByRoll('head', 9)?.name).toBe('Cracked Skull');
  });

  it('enforces 0 Max Humanity penalty on Fashionware and 4 on Borgware', () => {
    const fashionware = COMPENDIUM.cyberware.filter((c) => c.category === 'fashionware');
    expect(fashionware.length).toBeGreaterThan(0);
    for (const item of fashionware) {
      expect(item.maxHumanityPenalty).toBe(0);
      expect(item.humanityLossAverage).toBe(0);
    }

    const borgware = COMPENDIUM.cyberware.filter((c) => c.isBorgware);
    expect(borgware.length).toBeGreaterThan(0);
    for (const item of borgware) {
      expect(item.maxHumanityPenalty).toBe(4);
    }
  });

  it('provides weapons, armors, cyberdecks, programs, hardware, gear, and street drugs', () => {
    expect(COMPENDIUM.weapons.length).toBeGreaterThanOrEqual(15);
    expect(COMPENDIUM.armors.length).toBeGreaterThanOrEqual(9);
    expect(COMPENDIUM.cyberdecks).toHaveLength(3);
    expect(COMPENDIUM.programs.length).toBeGreaterThanOrEqual(20);
    expect(COMPENDIUM.cyberdeckHardware.length).toBeGreaterThanOrEqual(6);
    expect(COMPENDIUM.gear.length).toBeGreaterThanOrEqual(15);
    expect(COMPENDIUM.streetDrugs).toHaveLength(5);
  });
});
