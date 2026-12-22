import { getCriticalInjuryByRoll, type CriticalInjuryDefinition } from '@data/index';
import type { InjuryLocation } from '@db/types';

export type RollOutcome = 'normal' | 'critical_success' | 'critical_failure';

export interface InterlockCheckInput {
  label: string;
  statValue: number;
  skillLevel?: number;
  modifier?: number;
  luckSpent?: number;
  woundPenalty?: number;
  dv?: number;
  ignoreFumbles?: boolean;
  rng?: () => number;
}

export interface InterlockCheckResult {
  id: string;
  kind: 'check';
  label: string;
  naturalRoll: number;
  secondRoll: number | null;
  diceContribution: number;
  statValue: number;
  skillLevel: number;
  modifier: number;
  luckSpent: number;
  woundPenalty: number;
  total: number;
  outcome: RollOutcome;
  dv?: number;
  beatDv?: boolean;
  timestamp: string;
}

export interface DamageRollInput {
  label: string;
  diceCount: number;
  flatBonus?: number;
  isPowerWeapon?: boolean;
  isAimedHead?: boolean;
  rng?: () => number;
}

export interface DamageRollResult {
  id: string;
  kind: 'damage';
  label: string;
  dice: number[];
  flatBonus: number;
  rawTotal: number;
  sixesCount: number;
  isCriticalInjury: boolean;
  criticalBonusDamage: number;
  isPowerWeapon: boolean;
  isAimedHead: boolean;
  timestamp: string;
}

export interface AutofireDamageInput {
  label: string;
  marginAboveDv: number;
  multiplier: 3 | 4;
  isPowerWeapon?: boolean;
  rng?: () => number;
}

export interface AutofireDamageResult {
  id: string;
  kind: 'autofire';
  label: string;
  dice: [number, number];
  effectiveMultiplier: number;
  rawTotal: number;
  isCriticalInjury: boolean;
  criticalBonusDamage: number;
  timestamp: string;
}

export interface DeathSaveResult {
  id: string;
  kind: 'death_save';
  label: string;
  naturalRoll: number;
  penalty: number;
  total: number;
  bodyTarget: number;
  survived: boolean;
  naturalTenFail: boolean;
  timestamp: string;
}

export interface CriticalInjuryRollResult {
  id: string;
  kind: 'critical_injury';
  label: string;
  location: InjuryLocation;
  dice: [number, number];
  rollTotal: number;
  injury: CriticalInjuryDefinition | null;
  timestamp: string;
}

export type DiceHistoryEntry =
  | InterlockCheckResult
  | DamageRollResult
  | AutofireDamageResult
  | DeathSaveResult
  | CriticalInjuryRollResult;

function rollDie(sides: number, rng: () => number): number {
  return Math.min(sides, Math.max(1, Math.floor(rng() * sides) + 1));
}

function makeRollId(): string {
  return `roll-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export function parseDamageDice(formula: string): { diceCount: number; flatBonus: number } {
  const match = formula.trim().match(/^(\d+)d6(?:\s*([+-])\s*(\d+))?$/i);
  if (!match) {
    return { diceCount: 1, flatBonus: 0 };
  }
  const diceCount = Math.max(1, Number(match[1]));
  const flatBonus = match[3] ? Number(match[3]) * (match[2] === '-' ? -1 : 1) : 0;
  return { diceCount, flatBonus };
}

/**
 * Cyberpunk RED Core Rulebook p. 128 — Interlock Check Resolution:
 * - Natural 10: roll 1 extra d10 and ADD it (no double explosion).
 * - Natural 1: roll 1 extra d10 and SUBTRACT it (unless Solo Fumble Recovery is active).
 * - Must BEAT the DV (total > dv) to succeed.
 */
export function rollInterlockCheck(input: InterlockCheckInput): InterlockCheckResult {
  const rng = input.rng ?? Math.random;
  const naturalRoll = rollDie(10, rng);
  const skillLevel = input.skillLevel ?? 0;
  const modifier = input.modifier ?? 0;
  const luckSpent = Math.max(0, input.luckSpent ?? 0);
  const woundPenalty = input.woundPenalty ?? 0;

  let secondRoll: number | null = null;
  let diceContribution = naturalRoll;
  let outcome: RollOutcome = 'normal';

  if (naturalRoll === 10) {
    secondRoll = rollDie(10, rng);
    diceContribution = 10 + secondRoll;
    outcome = 'critical_success';
  } else if (naturalRoll === 1 && !input.ignoreFumbles) {
    secondRoll = rollDie(10, rng);
    diceContribution = 1 - secondRoll;
    outcome = 'critical_failure';
  }

  const total = input.statValue + skillLevel + modifier + luckSpent + woundPenalty + diceContribution;
  const beatDv = input.dv !== undefined ? total > input.dv : undefined;

  return {
    id: makeRollId(),
    kind: 'check',
    label: input.label,
    naturalRoll,
    secondRoll,
    diceContribution,
    statValue: input.statValue,
    skillLevel,
    modifier,
    luckSpent,
    woundPenalty,
    total,
    outcome,
    dv: input.dv,
    beatDv,
    timestamp: new Date().toISOString(),
  };
}

/**
 * Cyberpunk RED Core Rulebook p. 187 + CEMK Power Weapon Rule:
 * - Rolling 2 or more 6s on Xd6 triggers a Critical Injury (+5 bonus damage, or +10 for Power Weapons).
 */
export function rollDamage(input: DamageRollInput): DamageRollResult {
  const rng = input.rng ?? Math.random;
  const count = Math.max(1, Math.min(20, input.diceCount));
  const flatBonus = input.flatBonus ?? 0;
  const dice: number[] = [];

  for (let i = 0; i < count; i += 1) {
    dice.push(rollDie(6, rng));
  }

  const sixesCount = dice.filter((d) => d === 6).length;
  const isCriticalInjury = sixesCount >= 2;
  const isPowerWeapon = Boolean(input.isPowerWeapon);
  const criticalBonusDamage = isCriticalInjury ? (isPowerWeapon ? 10 : 5) : 0;
  const rawTotal = dice.reduce((acc, val) => acc + val, 0) + flatBonus;

  return {
    id: makeRollId(),
    kind: 'damage',
    label: input.label,
    dice,
    flatBonus,
    rawTotal,
    sixesCount,
    isCriticalInjury,
    criticalBonusDamage,
    isPowerWeapon,
    isAimedHead: Boolean(input.isAimedHead),
    timestamp: new Date().toISOString(),
  };
}

/**
 * Cyberpunk RED Core Rulebook p. 173 — Autofire Damage:
 * - Roll 2d6, multiply by min(multiplier, marginAboveDv). Double 6s trigger Critical Injury.
 */
export function rollAutofireDamage(input: AutofireDamageInput): AutofireDamageResult {
  const rng = input.rng ?? Math.random;
  const d1 = rollDie(6, rng);
  const d2 = rollDie(6, rng);
  const effectiveMultiplier = Math.max(1, Math.min(input.multiplier, Math.floor(input.marginAboveDv)));
  const isCriticalInjury = d1 === 6 && d2 === 6;
  const criticalBonusDamage = isCriticalInjury ? (input.isPowerWeapon ? 10 : 5) : 0;

  return {
    id: makeRollId(),
    kind: 'autofire',
    label: input.label,
    dice: [d1, d2],
    effectiveMultiplier,
    rawTotal: (d1 + d2) * effectiveMultiplier,
    isCriticalInjury,
    criticalBonusDamage,
    timestamp: new Date().toISOString(),
  };
}

/**
 * Cyberpunk RED Core Rulebook p. 188 — Death Save:
 * - Roll 1d10 + penalty; must roll strictly UNDER BODY to survive. Natural 10 ALWAYS fails.
 */
export function rollDeathSave(params: {
  body: number;
  deathSavePenalty?: number;
  rng?: () => number;
}): DeathSaveResult {
  const rng = params.rng ?? Math.random;
  const naturalRoll = rollDie(10, rng);
  const penalty = Math.max(0, params.deathSavePenalty ?? 0);
  const total = naturalRoll + penalty;
  const naturalTenFail = naturalRoll === 10;
  const survived = !naturalTenFail && total < params.body;

  return {
    id: makeRollId(),
    kind: 'death_save',
    label: 'Death Save',
    naturalRoll,
    penalty,
    total,
    bodyTarget: params.body,
    survived,
    naturalTenFail,
    timestamp: new Date().toISOString(),
  };
}

export function rollCriticalInjury(
  location: InjuryLocation,
  rng: () => number = Math.random,
): CriticalInjuryRollResult {
  const d1 = rollDie(6, rng);
  const d2 = rollDie(6, rng);
  const rollTotal = d1 + d2;
  const injury = getCriticalInjuryByRoll(location, rollTotal);

  return {
    id: makeRollId(),
    kind: 'critical_injury',
    label: location === 'head' ? 'Ferimento Crítico (Cabeça)' : 'Ferimento Crítico (Corpo)',
    location,
    dice: [d1, d2],
    rollTotal,
    injury,
    timestamp: new Date().toISOString(),
  };
}
