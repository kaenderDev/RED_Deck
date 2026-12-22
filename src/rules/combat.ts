import { COMPENDIUM } from '@data/index';
import type { CharacterInjuryRecord, InjuryLocation } from '@db/types';

export interface IncomingDamageInput {
  rawDamage: number;
  armorSp: number;
  location: InjuryLocation;
  halfSp?: boolean;
  ignoreArmor?: boolean;
  aimedHead?: boolean;
  armorPiercing?: boolean;
  damageDeflection?: number;
  hasCrackedSkull?: boolean;
}

export interface IncomingDamageResult {
  damageAfterDeflection: number;
  effectiveSp: number;
  penetrated: boolean;
  damagePastArmor: number;
  headMultiplier: 1 | 2 | 3;
  finalHpDamage: number;
  ablation: number;
  nextArmorSp: number;
}

/**
 * Cyberpunk RED Core Rulebook pp. 182–188 & CEMK Tech Weapons:
 * - Damage Deflection reduces incoming damage before SP.
 * - Melee & Charged Tech Weapons halve SP (rounded up).
 * - If damage exceeds effective SP, armor ablates by 1 SP (2 SP for Armor-Piercing).
 * - Aimed Shots to the Head multiply damage past SP by 2 (or 3 if Cracked Skull is active).
 */
export function calculateIncomingDamage(input: IncomingDamageInput): IncomingDamageResult {
  const safeRaw = Math.max(0, Math.floor(input.rawDamage));
  const safeSp = Math.max(0, Math.floor(input.armorSp));
  const deflection = Math.max(0, Math.floor(input.damageDeflection ?? 0));
  const damageAfterDeflection = Math.max(0, safeRaw - deflection);

  const ignoreArmor = Boolean(input.ignoreArmor);
  const effectiveSp = ignoreArmor ? 0 : input.halfSp ? Math.ceil(safeSp / 2) : safeSp;
  const penetrated = !ignoreArmor && damageAfterDeflection > effectiveSp;
  const damagePastArmor = ignoreArmor
    ? damageAfterDeflection
    : Math.max(0, damageAfterDeflection - effectiveSp);

  const isHeadAimed = Boolean(input.aimedHead) || input.location === 'head';
  const headMultiplier: 1 | 2 | 3 =
    isHeadAimed && input.aimedHead ? (input.hasCrackedSkull ? 3 : 2) : 1;

  const finalHpDamage = damagePastArmor * headMultiplier;
  const ablation = penetrated ? (input.armorPiercing ? 2 : 1) : 0;
  const nextArmorSp = Math.max(0, safeSp - ablation);

  return {
    damageAfterDeflection,
    effectiveSp,
    penetrated,
    damagePastArmor,
    headMultiplier,
    finalHpDamage,
    ablation,
    nextArmorSp,
  };
}

export interface ActiveInjuryPenalties {
  activeCount: number;
  allActionsPenalty: number;
  movePenalty: number;
  rangedPenalty: number;
  meleePenalty: number;
  baseDeathSavePenalty: number;
  hasCrackedSkull: boolean;
  cannotDodge: boolean;
}

const INJURY_DEF_MAP = new Map(COMPENDIUM.criticalInjuries.map((inj) => [inj.id, inj]));

/**
 * Aggregates mechanical penalties from active Critical Injuries.
 * - Quick Fixed injuries suppress action/MOVE penalties temporarily.
 * - Base Death Save Penalty persists on both `active` and `quick_fixed` injuries until `treated`.
 */
export function calculateActiveInjuryPenalties(
  injuries: CharacterInjuryRecord[],
): ActiveInjuryPenalties {
  let activeCount = 0;
  let allActionsPenalty = 0;
  let movePenalty = 0;
  let rangedPenalty = 0;
  let meleePenalty = 0;
  let baseDeathSavePenalty = 0;
  let hasCrackedSkull = false;
  let cannotDodge = false;

  for (const injury of injuries) {
    if (injury.status === 'treated') {
      continue;
    }

    const def = INJURY_DEF_MAP.get(injury.injuryId);
    if (def && def.deathSavePenaltyDelta > 0) {
      baseDeathSavePenalty += def.deathSavePenaltyDelta;
    }

    if (injury.status !== 'active') {
      continue;
    }

    activeCount += 1;

    switch (injury.injuryId) {
      case 'crit-head-3-brain-injury':
      case 'crit-head-5-concussion':
        allActionsPenalty -= 2;
        break;
      case 'crit-body-4-collapsed-lung':
        movePenalty -= 2;
        break;
      case 'crit-body-8-broken-leg':
        movePenalty -= 4;
        break;
      case 'crit-body-12-dismembered-leg':
        movePenalty -= 6;
        cannotDodge = true;
        break;
      case 'crit-head-2-lost-eye':
        rangedPenalty -= 4;
        break;
      case 'crit-head-4-damaged-eye':
        rangedPenalty -= 2;
        break;
      case 'crit-body-9-torn-muscle':
        meleePenalty -= 2;
        break;
      case 'crit-head-9-cracked-skull':
        hasCrackedSkull = true;
        break;
      default:
        break;
    }
  }

  return {
    activeCount,
    allActionsPenalty,
    movePenalty,
    rangedPenalty,
    meleePenalty,
    baseDeathSavePenalty,
    hasCrackedSkull,
    cannotDodge,
  };
}
