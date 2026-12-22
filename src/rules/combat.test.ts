import { describe, expect, it } from 'vitest';
import { calculateActiveInjuryPenalties, calculateIncomingDamage } from './combat';

describe('Combat Rules Engine — Damage, Armor Ablation & Critical Injury Penalties', () => {
  it('blocks damage below or equal to SP without ablating armor, and ablates -1 SP on penetration', () => {
    const blocked = calculateIncomingDamage({
      rawDamage: 11,
      armorSp: 11,
      location: 'body',
    });
    expect(blocked.penetrated).toBe(false);
    expect(blocked.finalHpDamage).toBe(0);
    expect(blocked.ablation).toBe(0);
    expect(blocked.nextArmorSp).toBe(11);

    const hit = calculateIncomingDamage({
      rawDamage: 16,
      armorSp: 11,
      location: 'body',
    });
    expect(hit.penetrated).toBe(true);
    expect(hit.finalHpDamage).toBe(5);
    expect(hit.ablation).toBe(1);
    expect(hit.nextArmorSp).toBe(10);
  });

  it('halves SP rounded up for Melee / Charged Tech weapons and ablates -2 SP for Armor-Piercing', () => {
    const chargedTech = calculateIncomingDamage({
      rawDamage: 14,
      armorSp: 11,
      location: 'body',
      halfSp: true,
      armorPiercing: true,
    });
    expect(chargedTech.effectiveSp).toBe(6); // ceil(11 / 2)
    expect(chargedTech.finalHpDamage).toBe(8);
    expect(chargedTech.ablation).toBe(2);
    expect(chargedTech.nextArmorSp).toBe(9);
  });

  it('multiplies Aimed Head Shots by x2 (or x3 with Cracked Skull) and supports ignoreArmor & Damage Deflection', () => {
    const headshot = calculateIncomingDamage({
      rawDamage: 15,
      armorSp: 11,
      location: 'head',
      aimedHead: true,
    });
    expect(headshot.headMultiplier).toBe(2);
    expect(headshot.finalHpDamage).toBe(8); // (15 - 11) * 2

    const crackedHeadshot = calculateIncomingDamage({
      rawDamage: 15,
      armorSp: 11,
      location: 'head',
      aimedHead: true,
      hasCrackedSkull: true,
    });
    expect(crackedHeadshot.headMultiplier).toBe(3);
    expect(crackedHeadshot.finalHpDamage).toBe(12); // (15 - 11) * 3

    const synapseBurnout = calculateIncomingDamage({
      rawDamage: 12,
      armorSp: 11,
      location: 'body',
      ignoreArmor: true,
    });
    expect(synapseBurnout.finalHpDamage).toBe(12);
    expect(synapseBurnout.ablation).toBe(0);

    const deflected = calculateIncomingDamage({
      rawDamage: 14,
      armorSp: 11,
      location: 'body',
      damageDeflection: 3,
    });
    expect(deflected.damageAfterDeflection).toBe(11);
    expect(deflected.finalHpDamage).toBe(0);
    expect(deflected.ablation).toBe(0);
  });

  it('aggregates active Critical Injury penalties, suppresses on Quick Fix, and clears on Treated', () => {
    const penalties = calculateActiveInjuryPenalties([
      {
        id: 'i1',
        characterId: 'c1',
        location: 'head',
        injuryId: 'crit-head-3-brain-injury',
        name: 'Brain Injury',
        status: 'active',
        effectSummary: '-2 all actions, +1 Death Save',
        createdAt: '2026-12-21T00:00:00Z',
      },
      {
        id: 'i2',
        characterId: 'c1',
        location: 'body',
        injuryId: 'crit-body-4-collapsed-lung',
        name: 'Collapsed Lung',
        status: 'quick_fixed', // MOVE penalty suppressed, but Death Save +1 stays until treated
        effectSummary: '-2 MOVE, +1 Death Save',
        createdAt: '2026-12-21T00:00:00Z',
      },
      {
        id: 'i3',
        characterId: 'c1',
        location: 'head',
        injuryId: 'crit-head-9-cracked-skull',
        name: 'Cracked Skull',
        status: 'treated',
        effectSummary: 'x3 headshot',
        createdAt: '2026-12-21T00:00:00Z',
      },
    ]);

    expect(penalties.activeCount).toBe(1);
    expect(penalties.allActionsPenalty).toBe(-2);
    expect(penalties.movePenalty).toBe(0);
    expect(penalties.baseDeathSavePenalty).toBe(2); // Brain Injury (+1) + Collapsed Lung quick_fixed (+1)
    expect(penalties.hasCrackedSkull).toBe(false);
  });
});
