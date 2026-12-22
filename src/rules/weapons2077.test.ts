import { describe, expect, it } from 'vitest';
import type { CharacterCyberwareRecord, CharacterItemRecord } from '@db/types';
import {
  calculatePurchasePrice,
  canTriggerSmartSecondAttempt,
  computeWeapon2077Modifiers,
  getMonthlyUpkeepCost,
  getSmartConnectionStatus,
  getWeaponAttachmentSlots,
  rollSmartSecondAttempt,
  validateWeaponRebuild,
} from './weapons2077';
import { rollInterlockCheck } from './dice';

function makeWeapon(overrides: Partial<CharacterItemRecord> = {}): CharacterItemRecord {
  return {
    id: 'w1',
    characterId: 'c1',
    itemId: 'wpn-heavy-pistol',
    name: 'Heavy Pistol',
    itemType: 'weapon',
    era: '2070s',
    quantity: 1,
    equipped: true,
    isHomebrew: false,
    spMax: null,
    spCurrent: null,
    ammoCurrent: 8,
    ammoMax: 8,
    ammoType: 'Padrão',
    rebuildType: 'none',
    details: { damage: '3d6', rof: 2, skillId: 'handgun' },
    ...overrides,
  };
}

function makeNeuroport(): CharacterCyberwareRecord {
  return {
    id: 'cw-1',
    characterId: 'c1',
    itemId: 'cemk-neuroport',
    name: 'Neuroport',
    category: 'neuralware',
    era: '2070s',
    isBorgware: false,
    isFreeCreation: true,
    parentCyberwareId: null,
    optionSlotsUsed: 0,
    optionSlotsProvided: 5,
    humanityLoss: 0,
    maxHumanityPenalty: 0,
    installed: true,
    details: {},
  };
}

describe('2070s Weapons (Power, Smart, Tech) & Economy Rules', () => {
  it('applies Power Ricochet (-4, ignored on Aimed Shot) and Tech Charge (ROF 1, ½ SP)', () => {
    const powerPistol = makeWeapon({ rebuildType: 'power' });
    const ricochetNormal = computeWeapon2077Modifiers({
      weapon: powerPistol,
      cyberware: [makeNeuroport()],
      aimedShot: false,
      ricochetShot: true,
      techCharged: false,
    });
    expect(ricochetNormal.totalModifier).toBe(-4);
    expect(ricochetNormal.isPowerWeapon).toBe(true);

    const ricochetAimed = computeWeapon2077Modifiers({
      weapon: powerPistol,
      cyberware: [makeNeuroport()],
      aimedShot: true,
      ricochetShot: true,
      techCharged: false,
    });
    expect(ricochetAimed.totalModifier).toBe(0);

    const techRifle = makeWeapon({
      rebuildType: 'tech',
      details: { damage: '5d6', rof: 2, skillId: 'shoulder-arms' },
    });
    const charged = computeWeapon2077Modifiers({
      weapon: techRifle,
      cyberware: [makeNeuroport()],
      aimedShot: false,
      ricochetShot: false,
      techCharged: true,
    });
    expect(charged.ignoresHalfSp).toBe(true);
    expect(charged.effectiveRof).toBe(1);
  });

  it('requires neural link for Smart +1 and enables Improved Smart Ammo Second Attempt', () => {
    const smartWeapon = makeWeapon({ rebuildType: 'smart', ammoType: 'Improved Smart' });

    expect(getSmartConnectionStatus([]).hasSmartConnection).toBe(false);
    const noLink = computeWeapon2077Modifiers({
      weapon: smartWeapon,
      cyberware: [],
      aimedShot: false,
      ricochetShot: false,
      techCharged: false,
    });
    expect(noLink.totalModifier).toBe(0);
    expect(noLink.canUseSmartSecondAttempt).toBe(false);

    const withNeuroport = computeWeapon2077Modifiers({
      weapon: smartWeapon,
      cyberware: [makeNeuroport()],
      aimedShot: false,
      ricochetShot: false,
      techCharged: false,
    });
    expect(withNeuroport.totalModifier).toBe(1);
    expect(withNeuroport.canUseSmartSecondAttempt).toBe(true);
    expect(withNeuroport.ignoresVisualPenalties).toBe(true);

    // Missed DV 15 with total 12 (margin = 3 <= 5) -> eligible!
    const missedClose = rollInterlockCheck({
      label: 'Ataque Smart',
      statValue: 7,
      skillLevel: 0,
      rng: () => 0.45, // rolls 5 -> total 12
    });
    expect(canTriggerSmartSecondAttempt(missedClose, 15)).toBe(true);
    expect(canTriggerSmartSecondAttempt(missedClose, 20)).toBe(false); // margin 8 > 5

    const second = rollSmartSecondAttempt({
      weaponName: 'Yukimura',
      luckSpent: 2,
      dv: 15,
      rng: () => 0.45, // rolls 5 -> 14 + 5 + 2 = 21 > 15
    });
    expect(second.total).toBe(21);
    expect(second.beatDv).toBe(true);
  });

  it('validates 2-slot attachment budget when applying Power/Smart/Tech Rebuilds', () => {
    const pistolWithTwoAttachments = makeWeapon({
      details: {
        damage: '3d6',
        rof: 2,
        skillId: 'handgun',
        attachments: [{ name: 'Scope', slots: 1 }, { name: 'Extended Mag', slots: 1 }],
      },
    });
    expect(getWeaponAttachmentSlots(pistolWithTwoAttachments)).toMatchObject({
      maxSlots: 3,
      usedSlots: 2,
      availableSlots: 1,
    });
    // Only 1 slot left -> 2-slot Rebuild must be blocked
    expect(validateWeaponRebuild(pistolWithTwoAttachments, 'tech').allowed).toBe(false);

    const cleanPistol = makeWeapon();
    expect(validateWeaponRebuild(cleanPistol, 'smart').allowed).toBe(true);

    const melee = makeWeapon({
      itemId: 'wpn-heavy-melee',
      details: { damage: '3d6', rof: 2, skillId: 'melee-weapon' },
    });
    expect(validateWeaponRebuild(melee, 'power').allowed).toBe(false);
  });

  it('calculates 2070s Expanded Availability (2x) prices and monthly Lifestyle/Housing upkeep', () => {
    expect(calculatePurchasePrice(500, false)).toBe(500);
    expect(calculatePurchasePrice(500, true)).toBe(1000);
    expect(getMonthlyUpkeepCost('Fresh Food', 'Corporate Conapt')).toBe(4500);
  });
});
