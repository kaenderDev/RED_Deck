import { getEffectiveStat, STAT_KEYS, type StatBlock, type StatKey } from './stats';

export type WoundState =
  | 'uninjured'
  | 'lightly_wounded'
  | 'seriously_wounded'
  | 'mortally_wounded';

export interface WoundStateMetrics {
  state: WoundState;
  label: string;
  checkPenalty: number;
  movePenalty: number;
  stabilizationDv: number | null;
  requiresDeathSave: boolean;
  woundPenaltiesSuppressed: boolean;
}

export type CyberpsychosisState =
  | 'stable'
  | 'borderline'
  | 'cyberpsychosis'
  | 'extreme_cyberpsychosis';

export interface CyberwareHumanityInput {
  itemId?: string;
  category: string;
  isBorgware: boolean;
  isFreeCreation: boolean;
  installed: boolean;
  maxHumanityPenalty?: number;
}

export interface HumanityMetrics {
  baseHumanity: number;
  cyberwareMaxPenalty: number;
  maxHumanity: number;
  currentHumanity: number;
  baseEmp: number;
  effectiveEmp: number;
  psychosisState: CyberpsychosisState;
  psychosisLabel: string;
}

export interface MovementMetrics {
  baseMove: number;
  effectiveMove: number;
  squaresPerTurn: number;
  metersPerTurn: number;
  runMetersPerTurn: number;
}

export interface DerivedCharacterInput {
  stats: StatBlock;
  currentHp: number;
  currentHumanity: number;
  cyberware?: CyberwareHumanityInput[];
  maxHumanityModifier?: number;
  deathSavePenalty?: number;
  /** Highest armor penalty (negative number such as -2 or -4) from equipped heavy armor; applies to REF, DEX, and MOVE. */
  armorPenalty?: number;
  /** When Berserk Implant is active (2077), Seriously/Mortally Wounded penalties are ignored, but Death Saves still apply. */
  ignoreWoundPenalties?: boolean;
}

export interface DerivedCharacterMetrics {
  effectiveStats: Record<StatKey, number>;
  maxHp: number;
  currentHp: number;
  seriouslyWoundedThreshold: number;
  deathSave: number;
  deathSavePenalty: number;
  wound: WoundStateMetrics;
  humanity: HumanityMetrics;
  movement: MovementMetrics;
}

export const CYBERWARE_MAX_HUMANITY_PENALTY = 2;
export const BORGWARE_MAX_HUMANITY_PENALTY = 4;

/**
 * Cyberpunk RED Core Rulebook p. 79:
 * HP = 10 + (5 * ceil((BODY + WILL) / 2))
 */
export function calculateMaxHp(body: number, will: number): number {
  const safeBody = Math.max(1, body);
  const safeWill = Math.max(1, will);
  return 10 + 5 * Math.ceil((safeBody + safeWill) / 2);
}

/**
 * Cyberpunk RED Core Rulebook p. 79:
 * Seriously Wounded Threshold = ceil(Max HP / 2)
 */
export function calculateSeriouslyWoundedThreshold(maxHp: number): number {
  return Math.ceil(Math.max(1, maxHp) / 2);
}

/**
 * Cyberpunk RED Core Rulebook p. 79:
 * Death Save = BODY
 */
export function calculateDeathSave(body: number): number {
  return Math.max(1, body);
}

/**
 * Computes total Max Humanity reduction from installed cyberware.
 * - Fashionware and free creation Neuroport do not reduce Max Humanity.
 * - Standard cyberware reduces Max Humanity by 2; Borgware by 4.
 * - If an explicit non-negative `maxHumanityPenalty` is provided on an item, it is respected unless `isFreeCreation` is true.
 */
export function calculateCyberwareMaxHumanityPenalty(
  cyberware: CyberwareHumanityInput[] = [],
): number {
  let totalPenalty = 0;

  for (const item of cyberware) {
    if (!item.installed || item.isFreeCreation || item.category === 'fashionware') {
      continue;
    }

    if (typeof item.maxHumanityPenalty === 'number' && item.maxHumanityPenalty >= 0) {
      totalPenalty += item.maxHumanityPenalty;
    } else {
      totalPenalty += item.isBorgware
        ? BORGWARE_MAX_HUMANITY_PENALTY
        : CYBERWARE_MAX_HUMANITY_PENALTY;
    }
  }

  return totalPenalty;
}

/**
 * Cyberpunk RED Core Rulebook p. 80 & p. 230 + CEMK 2070s Extreme Cyberpsychosis:
 * - Base Humanity = EMP * 10
 * - Effective EMP = max(0, floor(currentHumanity / 10))
 */
export function calculateHumanityMetrics(params: {
  baseEmp: number;
  currentHumanity: number;
  cyberware?: CyberwareHumanityInput[];
  maxHumanityModifier?: number;
}): HumanityMetrics {
  const safeBaseEmp = Math.max(0, params.baseEmp);
  const baseHumanity = safeBaseEmp * 10;
  const cyberwareMaxPenalty = calculateCyberwareMaxHumanityPenalty(params.cyberware);
  const maxHumanity = Math.max(
    0,
    baseHumanity - cyberwareMaxPenalty + (params.maxHumanityModifier ?? 0),
  );
  const currentHumanity = Math.min(params.currentHumanity, maxHumanity);
  const effectiveEmp = currentHumanity < 0 ? 0 : Math.floor(currentHumanity / 10);

  let psychosisState: CyberpsychosisState;
  let psychosisLabel: string;

  if (currentHumanity < 0) {
    psychosisState = 'extreme_cyberpsychosis';
    psychosisLabel = 'Ciberpsicose Extrema';
  } else if (effectiveEmp <= 1) {
    psychosisState = 'cyberpsychosis';
    psychosisLabel = 'Ciberpsicose';
  } else if (effectiveEmp === 2) {
    psychosisState = 'borderline';
    psychosisLabel = 'No Limite';
  } else {
    psychosisState = 'stable';
    psychosisLabel = 'Estável';
  }

  return {
    baseHumanity,
    cyberwareMaxPenalty,
    maxHumanity,
    currentHumanity,
    baseEmp: safeBaseEmp,
    effectiveEmp,
    psychosisState,
    psychosisLabel,
  };
}

/**
 * Cyberpunk RED Core Rulebook p. 220 & CEMK Rule Book p. 14:
 * - Uninjured: currentHp >= maxHp (no penalty)
 * - Lightly Wounded: seriouslyWoundedThreshold < currentHp < maxHp (no penalty, Stabilize DV10)
 * - Seriously Wounded: 0 < currentHp <= seriouslyWoundedThreshold (-2 Checks, Stabilize DV13)
 * - Mortally Wounded: currentHp <= 0 (-4 Checks, -6 MOVE min 1, Stabilize DV15, Death Saves)
 */
export function calculateWoundState(params: {
  currentHp: number;
  maxHp: number;
  ignoreWoundPenalties?: boolean;
  ignoreSeriouslyWoundedOnly?: boolean;
}): WoundStateMetrics {
  const maxHp = Math.max(1, params.maxHp);
  const currentHp = Math.max(0, params.currentHp);
  const threshold = calculateSeriouslyWoundedThreshold(maxHp);
  const suppressAll = Boolean(params.ignoreWoundPenalties);
  const suppressSerious = suppressAll || Boolean(params.ignoreSeriouslyWoundedOnly);

  if (currentHp <= 0) {
    return {
      state: 'mortally_wounded',
      label: 'Mortalmente Ferido',
      checkPenalty: suppressAll ? 0 : -4,
      movePenalty: suppressAll ? 0 : -6,
      stabilizationDv: 15,
      requiresDeathSave: true,
      woundPenaltiesSuppressed: suppressAll,
    };
  }

  if (currentHp <= threshold) {
    return {
      state: 'seriously_wounded',
      label: 'Gravemente Ferido',
      checkPenalty: suppressSerious ? 0 : -2,
      movePenalty: 0,
      stabilizationDv: 13,
      requiresDeathSave: false,
      woundPenaltiesSuppressed: suppressSerious,
    };
  }

  if (currentHp < maxHp) {
    return {
      state: 'lightly_wounded',
      label: 'Levemente Ferido',
      checkPenalty: 0,
      movePenalty: 0,
      stabilizationDv: 10,
      requiresDeathSave: false,
      woundPenaltiesSuppressed: false,
    };
  }

  return {
    state: 'uninjured',
    label: 'Ileso',
    checkPenalty: 0,
    movePenalty: 0,
    stabilizationDv: null,
    requiresDeathSave: false,
    woundPenaltiesSuppressed: false,
  };
}

export function calculateMovement(baseMove: number, movePenalty: number): MovementMetrics {
  const safeBaseMove = Math.max(1, baseMove);
  const effectiveMove = Math.max(1, safeBaseMove + movePenalty);

  return {
    baseMove: safeBaseMove,
    effectiveMove,
    squaresPerTurn: effectiveMove,
    metersPerTurn: effectiveMove * 2,
    runMetersPerTurn: effectiveMove * 4,
  };
}

export function computeCharacterDerived(input: DerivedCharacterInput): DerivedCharacterMetrics {
  const rawEffective = {} as Record<StatKey, number>;
  for (const key of STAT_KEYS) {
    rawEffective[key] = getEffectiveStat(input.stats[key], 0);
  }

  // Cyberware BODY augmentation (Core pp. 362 & 367):
  // - Grafted Muscle & Bone Lace: +2 BODY per install (max 10)
  // - Implanted Linear Frame Sigma: sets BODY to 12
  // - Implanted Linear Frame Beta: sets BODY to 14
  const installedCw = (input.cyberware ?? []).filter((c) => c.installed);
  const graftedCount = installedCw.filter((c) => c.itemId === 'cw-grafted-muscle-bone-lace').length;
  if (graftedCount > 0) {
    rawEffective.BODY = Math.min(10, rawEffective.BODY + graftedCount * 2);
  }
  if (installedCw.some((c) => c.itemId === 'cw-linear-frame-sigma')) {
    rawEffective.BODY = Math.max(rawEffective.BODY, 12);
  }
  if (installedCw.some((c) => c.itemId === 'cw-linear-frame-beta')) {
    rawEffective.BODY = Math.max(rawEffective.BODY, 14);
  }

  const hasPainEditor = installedCw.some((c) => c.itemId === 'cw-pain-editor');

  // Equipped heavy armor penalty applies to REF, DEX, and MOVE (Core p. 96)
  const armorPenalty = Math.min(0, input.armorPenalty ?? 0);
  if (armorPenalty < 0) {
    rawEffective.REF = Math.max(1, rawEffective.REF + armorPenalty);
    rawEffective.DEX = Math.max(1, rawEffective.DEX + armorPenalty);
    rawEffective.MOVE = Math.max(1, rawEffective.MOVE + armorPenalty);
  }

  const maxHp = calculateMaxHp(rawEffective.BODY, rawEffective.WILL);
  const clampedHp = Math.max(0, Math.min(input.currentHp, maxHp));
  const seriouslyWoundedThreshold = calculateSeriouslyWoundedThreshold(maxHp);
  const deathSave = calculateDeathSave(rawEffective.BODY);

  const wound = calculateWoundState({
    currentHp: clampedHp,
    maxHp,
    ignoreWoundPenalties: input.ignoreWoundPenalties,
    ignoreSeriouslyWoundedOnly: hasPainEditor,
  });

  const humanity = calculateHumanityMetrics({
    baseEmp: rawEffective.EMP,
    currentHumanity: input.currentHumanity,
    cyberware: input.cyberware,
    maxHumanityModifier: input.maxHumanityModifier,
  });

  const movement = calculateMovement(rawEffective.MOVE, wound.movePenalty);

  const effectiveStats: Record<StatKey, number> = {
    ...rawEffective,
    EMP: humanity.effectiveEmp,
    MOVE: movement.effectiveMove,
  };

  return {
    effectiveStats,
    maxHp,
    currentHp: clampedHp,
    seriouslyWoundedThreshold,
    deathSave,
    deathSavePenalty: Math.max(0, input.deathSavePenalty ?? 0),
    wound,
    humanity,
    movement,
  };
}
