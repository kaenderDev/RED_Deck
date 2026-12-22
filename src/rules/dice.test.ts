import { describe, expect, it } from 'vitest';
import {
  parseDamageDice,
  rollAutofireDamage,
  rollCriticalInjury,
  rollDamage,
  rollDeathSave,
  rollInterlockCheck,
} from './dice';

function sequenceRng(rolls: number[], sides: number): () => number {
  let idx = 0;
  return () => {
    const face = rolls[Math.min(idx, rolls.length - 1)];
    idx += 1;
    return (face - 0.5) / sides;
  };
}

describe('Interlock Dice Engine (d10 Exploding/Imploding, Damage & Death Saves)', () => {
  it('handles normal rolls, Critical Success (10 explosion), Critical Failure (1 implosion), and Fumble Recovery', () => {
    // Normal roll: 6 + REF 8 + Handgun 6 - 2 wound = 18; beats DV17 (true), ties DV18 (false)
    const normal = rollInterlockCheck({
      label: 'Handgun',
      statValue: 8,
      skillLevel: 6,
      woundPenalty: -2,
      dv: 17,
      rng: sequenceRng([6], 10),
    });
    expect(normal.outcome).toBe('normal');
    expect(normal.total).toBe(18);
    expect(normal.beatDv).toBe(true);

    const tied = rollInterlockCheck({
      label: 'Handgun',
      statValue: 8,
      skillLevel: 6,
      woundPenalty: -2,
      dv: 18,
      rng: sequenceRng([6], 10),
    });
    expect(tied.beatDv).toBe(false);

    // Critical success: 10 then 7 => dice = +17
    const crit = rollInterlockCheck({
      label: 'Perception',
      statValue: 7,
      skillLevel: 4,
      luckSpent: 2,
      rng: sequenceRng([10, 7], 10),
    });
    expect(crit.outcome).toBe('critical_success');
    expect(crit.secondRoll).toBe(7);
    expect(crit.diceContribution).toBe(17);
    expect(crit.total).toBe(30);

    // Critical failure: 1 then 8 => dice = -7
    const fumble = rollInterlockCheck({
      label: 'Stealth',
      statValue: 6,
      skillLevel: 4,
      rng: sequenceRng([1, 8], 10),
    });
    expect(fumble.outcome).toBe('critical_failure');
    expect(fumble.diceContribution).toBe(-7);
    expect(fumble.total).toBe(3);

    // Solo Fumble Recovery ignores implosion
    const recovered = rollInterlockCheck({
      label: 'Shoulder Arms',
      statValue: 8,
      skillLevel: 6,
      ignoreFumbles: true,
      rng: sequenceRng([1, 9], 10),
    });
    expect(recovered.outcome).toBe('normal');
    expect(recovered.secondRoll).toBeNull();
    expect(recovered.diceContribution).toBe(1);
    expect(recovered.total).toBe(15);
  });

  it('detects Critical Injuries on 2+ sixes and applies +10 bonus for Power Weapons', () => {
    const standardCrit = rollDamage({
      label: 'Assault Rifle',
      diceCount: 5,
      rng: sequenceRng([6, 2, 6, 4, 1], 6),
    });
    expect(standardCrit.rawTotal).toBe(19);
    expect(standardCrit.isCriticalInjury).toBe(true);
    expect(standardCrit.criticalBonusDamage).toBe(5);

    const powerCrit = rollDamage({
      label: 'Masamune',
      diceCount: 5,
      isPowerWeapon: true,
      rng: sequenceRng([6, 6, 3, 2, 1], 6),
    });
    expect(powerCrit.isCriticalInjury).toBe(true);
    expect(powerCrit.criticalBonusDamage).toBe(10);

    const noCrit = rollDamage({
      label: 'Heavy Pistol',
      diceCount: 3,
      rng: sequenceRng([6, 5, 4], 6),
    });
    expect(noCrit.isCriticalInjury).toBe(false);
    expect(noCrit.criticalBonusDamage).toBe(0);

    expect(parseDamageDice('5d6+2')).toEqual({ diceCount: 5, flatBonus: 2 });
  });

  it('computes Autofire multiplied damage and critical injuries accurately', () => {
    const autofire = rollAutofireDamage({
      label: 'Yukimura Autofire',
      marginAboveDv: 5,
      multiplier: 3,
      rng: sequenceRng([6, 6], 6),
    });
    expect(autofire.effectiveMultiplier).toBe(3);
    expect(autofire.rawTotal).toBe(36);
    expect(autofire.isCriticalInjury).toBe(true);
    expect(autofire.criticalBonusDamage).toBe(5);
  });

  it('evaluates Death Saves strictly under BODY and always fails natural 10', () => {
    const ok = rollDeathSave({ body: 8, deathSavePenalty: 1, rng: sequenceRng([6], 10) });
    expect(ok.total).toBe(7);
    expect(ok.survived).toBe(true);

    const equalFails = rollDeathSave({ body: 8, deathSavePenalty: 2, rng: sequenceRng([6], 10) });
    expect(equalFails.total).toBe(8);
    expect(equalFails.survived).toBe(false);

    // Even with Linear Frame BODY 14, natural 10 ALWAYS fails Death Save
    const natTen = rollDeathSave({ body: 14, deathSavePenalty: 0, rng: sequenceRng([10], 10) });
    expect(natTen.naturalTenFail).toBe(true);
    expect(natTen.survived).toBe(false);
  });

  it('rolls Critical Injury tables for Body and Head', () => {
    const bodyRoll = rollCriticalInjury('body', sequenceRng([2, 3], 6));
    expect(bodyRoll.rollTotal).toBe(5);
    expect(bodyRoll.injury?.name).toBe('Broken Ribs');

    const headRoll = rollCriticalInjury('head', sequenceRng([4, 5], 6));
    expect(headRoll.rollTotal).toBe(9);
    expect(headRoll.injury?.name).toBe('Cracked Skull');
  });
});
