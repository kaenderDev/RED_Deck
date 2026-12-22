import { COMPENDIUM } from '@data/index';
import type { CharacterCyberwareRecord, CharacterItemRecord, RebuildType } from '@db/types';
import { rollInterlockCheck, type InterlockCheckResult } from './dice';

export interface SmartLinkStatus {
  hasSmartConnection: boolean;
  connectionSource: string | null;
}

/**
 * CEMK Rule Book p. 31 — Smart Weapons require a Personal Link (Neuroport / Interface Plugs)
 * or a Subdermal Grip to grant +1 to Ranged Attacks and use Improved Smart Ammunition.
 */
export function getSmartConnectionStatus(cyberware: CharacterCyberwareRecord[]): SmartLinkStatus {
  const active = cyberware.filter((c) => c.installed);
  if (active.some((c) => c.itemId === 'cemk-neuroport')) {
    return { hasSmartConnection: true, connectionSource: 'Personal Link (Neuroport)' };
  }
  if (active.some((c) => c.itemId === 'cw-interface-plugs')) {
    return { hasSmartConnection: true, connectionSource: 'Interface Plugs' };
  }
  if (active.some((c) => c.itemId === 'cw-subdermal-grip')) {
    return { hasSmartConnection: true, connectionSource: 'Subdermal Grip' };
  }
  return { hasSmartConnection: false, connectionSource: null };
}

export interface WeaponAttachmentSlotSummary {
  maxSlots: number;
  usedSlots: number;
  availableSlots: number;
  rebuildSlotsUsed: number;
  attachmentSlotsUsed: number;
  isExotic: boolean;
  isMelee: boolean;
}

export interface WeaponRebuildValidation {
  allowed: boolean;
  reason?: string;
}

export const REBUILD_SLOTS_REQUIRED = 2;
export const TECH_CHARGE_MAX_ROUNDS = 20;

const WEAPON_DEF_MAP = new Map(COMPENDIUM.weapons.map((w) => [w.id, w]));

export function getWeaponAttachmentSlots(weapon: CharacterItemRecord): WeaponAttachmentSlotSummary {
  const def = WEAPON_DEF_MAP.get(weapon.itemId);
  const skillId =
    typeof weapon.details.skillId === 'string' ? weapon.details.skillId : def?.skillId ?? 'handgun';
  const isMelee =
    def?.category === 'melee' ||
    skillId === 'melee-weapon' ||
    skillId === 'brawling' ||
    skillId === 'martial-arts';
  const isExotic = def?.category === 'exotic' || Boolean(weapon.details.isExotic);

  // Standard ranged weapons have 3 attachment slots (Core p. 342); melee & exotic default to 0 unless explicitly specified
  const customMaxSlots =
    typeof weapon.details.attachmentSlots === 'number' ? weapon.details.attachmentSlots : null;
  const maxSlots = customMaxSlots ?? (isMelee || isExotic ? 0 : 3);

  // Native CEMK exotic weapons come pre-built with their rebuildClass and don't consume standard attachment slots
  const isNativeRebuild = Boolean(def?.rebuildClass);
  const rebuildSlotsUsed =
    !isNativeRebuild && weapon.rebuildType !== 'none' ? REBUILD_SLOTS_REQUIRED : 0;

  const attachedList = Array.isArray(weapon.details.attachments) ? weapon.details.attachments : [];
  let attachmentSlotsUsed = 0;
  for (const att of attachedList) {
    if (att && typeof att === 'object' && typeof (att as { slots?: unknown }).slots === 'number') {
      attachmentSlotsUsed += Math.max(1, (att as { slots: number }).slots);
    } else {
      attachmentSlotsUsed += 1;
    }
  }

  const usedSlots = rebuildSlotsUsed + attachmentSlotsUsed;
  const availableSlots = Math.max(0, maxSlots - usedSlots);

  return {
    maxSlots,
    usedSlots,
    availableSlots,
    rebuildSlotsUsed,
    attachmentSlotsUsed,
    isExotic,
    isMelee,
  };
}

/**
 * CEMK Rule Book pp. 31–32 — Power, Smart, and Tech Rebuilds each require 2 Weapon Attachment Slots
 * on an eligible non-exotic ranged weapon (except weapons explicitly supporting a rebuild).
 */
export function validateWeaponRebuild(
  weapon: CharacterItemRecord,
  targetRebuild: RebuildType,
): WeaponRebuildValidation {
  if (weapon.itemType !== 'weapon') {
    return { allowed: false, reason: 'Rebuilds só podem ser aplicados em armas.' };
  }

  const def = WEAPON_DEF_MAP.get(weapon.itemId);
  if (def?.rebuildClass) {
    if (targetRebuild === def.rebuildClass) {
      return { allowed: true };
    }
    return {
      allowed: false,
      reason: `${weapon.name} já é uma arma ${def.rebuildClass.toUpperCase()} nativa de 2077 e não pode receber outro Rebuild.`,
    };
  }

  if (targetRebuild === 'none') {
    return { allowed: true };
  }

  const slots = getWeaponAttachmentSlots(weapon);
  if (slots.isMelee) {
    return {
      allowed: false,
      reason: 'Armas corpo a corpo não aceitam Rebuilds Power, Smart ou Tech.',
    };
  }
  if (slots.isExotic) {
    return {
      allowed: false,
      reason: 'Armas exóticas não aceitam Rebuilds padrão (0 attachment slots).',
    };
  }

  // Replacing an existing rebuild frees its 2 slots before applying the new one
  const effectiveAvailable = slots.availableSlots + slots.rebuildSlotsUsed;
  if (effectiveAvailable < REBUILD_SLOTS_REQUIRED) {
    return {
      allowed: false,
      reason: `Attachment slots insuficientes em ${weapon.name}: Rebuild requer ${REBUILD_SLOTS_REQUIRED} slots, disponível ${effectiveAvailable}/${slots.maxSlots}.`,
    };
  }

  return { allowed: true };
}

export interface WeaponAttackModifiers2077 {
  totalModifier: number;
  notes: string[];
  canUseSmartSecondAttempt: boolean;
  ignoresVisualPenalties: boolean;
  ignoresHalfSp: boolean;
  isPowerWeapon: boolean;
  effectiveRof: number;
}

export function computeWeapon2077Modifiers(params: {
  weapon: CharacterItemRecord;
  cyberware: CharacterCyberwareRecord[];
  aimedShot: boolean;
  ricochetShot: boolean;
  techCharged: boolean;
}): WeaponAttackModifiers2077 {
  const { weapon, cyberware, aimedShot, ricochetShot, techCharged } = params;
  const notes: string[] = [];
  let totalModifier = 0;

  const baseRof = typeof weapon.details.rof === 'number' ? weapon.details.rof : 1;
  const isPowerWeapon = weapon.rebuildType === 'power';
  const isSmartWeapon = weapon.rebuildType === 'smart';
  const isTechWeapon = weapon.rebuildType === 'tech';

  if (isPowerWeapon) {
    notes.push('Power Weapon (+5 dano bônus em Ferimento Crítico)');
    if (ricochetShot) {
      // CEMK p. 31: Ricochet is -4; if making an Aimed Shot, ignore -4 ricochet and apply only Aimed Shot (-8).
      if (!aimedShot) {
        totalModifier -= 4;
        notes.push('Ricochete Power (-4)');
      } else {
        notes.push('Ricochete + Tiro Mirado (ignora -4 do ricochete, mantém -8)');
      }
    }
  }

  let canUseSmartSecondAttempt = false;
  let ignoresVisualPenalties = false;
  if (isSmartWeapon) {
    const link = getSmartConnectionStatus(cyberware);
    if (link.hasSmartConnection) {
      totalModifier += 1;
      notes.push(`Smart Weapon (+1 via ${link.connectionSource})`);
      if (weapon.ammoType === 'Improved Smart') {
        canUseSmartSecondAttempt = true;
        ignoresVisualPenalties = true;
        notes.push('Improved Smart Ammo (ignora escuridão/fumaça/névoa; 2ª tentativa 14 + 1d10)');
      }
    } else {
      notes.push('Sem conexão neural (requer Neuroport, Interface Plugs ou Subdermal Grip)');
    }
  }

  const ignoresHalfSp = isTechWeapon && techCharged;
  const effectiveRof = ignoresHalfSp ? 1 : baseRof;
  if (ignoresHalfSp) {
    notes.push('Tech Carregada (ROF 1, ignora ½ SP arredondado p/ cima e atravessa Thin Cover)');
  }

  return {
    totalModifier,
    notes,
    canUseSmartSecondAttempt,
    ignoresVisualPenalties,
    ignoresHalfSp,
    isPowerWeapon,
    effectiveRof,
  };
}

/**
 * CEMK p. 31 — Improved Smart Ammunition allows a Second Attempt (14 + 1d10 + optional LUCK)
 * when the attack misses the target DV by 5 or less (in RED you must beat DV: total > dv).
 */
export function canTriggerSmartSecondAttempt(
  attackResult: InterlockCheckResult | null,
  targetDv: number | null,
): boolean {
  if (!attackResult || targetDv === null || Number.isNaN(targetDv)) {
    return false;
  }
  // Beat DV means total > targetDv; miss means total <= targetDv
  if (attackResult.total > targetDv) {
    return false;
  }
  // Needed (targetDv + 1) to hit, or miss margin relative to DV: CEMK says "misses the DV by 5 or less"
  const margin = targetDv - attackResult.total;
  return margin >= 0 && margin <= 5;
}

/**
 * CEMK Rule Book p. 31 — Improved Smart Ammunition Second Attempt:
 * When missing a ranged DV by 5 or less, immediately retry with 14 + 1d10 (+ optional LUCK + original penalties).
 */
export function rollSmartSecondAttempt(params: {
  weaponName: string;
  luckSpent?: number;
  originalPenalties?: number;
  dv?: number;
  rng?: () => number;
}): InterlockCheckResult {
  return rollInterlockCheck({
    label: `2ª Tentativa Smart: ${params.weaponName}`,
    statValue: 14,
    skillLevel: 0,
    modifier: params.originalPenalties ?? 0,
    luckSpent: params.luckSpent ?? 0,
    woundPenalty: 0,
    dv: params.dv,
    rng: params.rng,
  });
}

// --- Economy, Lifestyle & Housing (Core pp. 377–378 + CEMK Expanded Availability p. 26) ---
export interface LifestyleOption {
  name: string;
  monthlyCost: number;
  humanityHint: string;
  humanityDice: '1d6' | '2d6' | null;
  humanityDirection: 'loss' | 'gain' | null;
}

export interface HousingOption {
  name: string;
  monthlyCost: number;
  humanityHint: string;
  humanityDice: '1d6' | '2d6' | null;
  humanityDirection: 'loss' | 'gain' | null;
}

export const LIFESTYLE_OPTIONS: LifestyleOption[] = [
  {
    name: 'Kibble',
    monthlyCost: 100,
    humanityHint: 'Efeito mensal: -1d6 Humanidade',
    humanityDice: '1d6',
    humanityDirection: 'loss',
  },
  {
    name: 'Generic Prepak',
    monthlyCost: 300,
    humanityHint: 'Efeito mensal: -1d6 Humanidade',
    humanityDice: '1d6',
    humanityDirection: 'loss',
  },
  {
    name: 'Good Prepak',
    monthlyCost: 600,
    humanityHint: 'Efeito mensal: neutro',
    humanityDice: null,
    humanityDirection: null,
  },
  {
    name: 'Fresh Food',
    monthlyCost: 1500,
    humanityHint: 'Efeito mensal: +2d6 Humanidade',
    humanityDice: '2d6',
    humanityDirection: 'gain',
  },
];

export const HOUSING_OPTIONS: HousingOption[] = [
  {
    name: 'Cube Hotel',
    monthlyCost: 500,
    humanityHint: 'Efeito mensal: -1d6 Humanidade',
    humanityDice: '1d6',
    humanityDirection: 'loss',
  },
  {
    name: 'Cargo Container',
    monthlyCost: 1000,
    humanityHint: 'Abrigo básico de Night City (neutro)',
    humanityDice: null,
    humanityDirection: null,
  },
  {
    name: 'Studio Apartment',
    monthlyCost: 1500,
    humanityHint: 'Conforto urbano padrão (neutro)',
    humanityDice: null,
    humanityDirection: null,
  },
  {
    name: 'Two-Bedroom Apartment',
    monthlyCost: 2500,
    humanityHint: 'Bom espaço para equipe (neutro)',
    humanityDice: null,
    humanityDirection: null,
  },
  {
    name: 'Corporate Conapt',
    monthlyCost: 3000,
    humanityHint: 'Efeito mensal: +2d6 Humanidade',
    humanityDice: '2d6',
    humanityDirection: 'gain',
  },
  {
    name: 'Upscale Conapt',
    monthlyCost: 7500,
    humanityHint: 'Efeito mensal: +2d6 Humanidade',
    humanityDice: '2d6',
    humanityDirection: 'gain',
  },
  {
    name: 'Luxury Penthouse',
    monthlyCost: 15000,
    humanityHint: 'Efeito mensal: +2d6 Humanidade',
    humanityDice: '2d6',
    humanityDirection: 'gain',
  },
];

export function calculatePurchasePrice(baseCost: number, expandedAvailability2077: boolean): number {
  const safeBase = Math.max(0, Math.floor(baseCost));
  return expandedAvailability2077 ? safeBase * 2 : safeBase;
}

export function getMonthlyUpkeepCost(lifestyleName: string, housingName: string): number {
  const ls = LIFESTYLE_OPTIONS.find((l) => l.name === lifestyleName);
  const hs = HOUSING_OPTIONS.find((h) => h.name === housingName);
  return (ls?.monthlyCost ?? 0) + (hs?.monthlyCost ?? 0);
}
