import type { RoleName } from '@db/types';

export const MAX_SKILL_LEVEL = 10;
export const MAX_ROLE_RANK = 10;
export const MULTICLASS_REQUIRED_RANK = 4;

/**
 * Cyberpunk RED Core Rulebook p. 411 — Improvement Point Cost:
 * - Standard Skill (x1): nextLevel * 20 IP (1->20, 2->40, ..., 10->200)
 * - Double Cost Skill (x2): nextLevel * 40 IP (1->40, 2->80, ..., 10->400)
 */
export function getSkillUpgradeIpCost(currentLevel: number, isDoubleCost: boolean): number | null {
  if (currentLevel < 0 || currentLevel >= MAX_SKILL_LEVEL) {
    return null;
  }
  const nextLevel = currentLevel + 1;
  return nextLevel * (isDoubleCost ? 40 : 20);
}

/**
 * Cyberpunk RED Core Rulebook p. 411 — Role Ability Rank Cost:
 * - Role Ability: nextRank * 60 IP (0->1 = 60, 4->5 = 300, ..., 9->10 = 600)
 */
export function getRoleUpgradeIpCost(currentRank: number): number | null {
  if (currentRank < 0 || currentRank >= MAX_ROLE_RANK) {
    return null;
  }
  const nextRank = currentRank + 1;
  return nextRank * 60;
}

export interface MulticlassCheckResult {
  allowed: boolean;
  cost: number;
  blockingRoles: RoleName[];
  reason?: string;
}

/**
 * Cyberpunk RED Core Rulebook p. 143 — Multiclassing Roles:
 * A character may unlock a new Role at Rank 1 (60 IP) only if all existing Roles are at least Rank 4.
 */
export function canMulticlassRole(
  existingRoles: Array<{ roleName: RoleName; rank: number }>,
  targetRole: RoleName,
): MulticlassCheckResult {
  const cost = getRoleUpgradeIpCost(0) ?? 60;

  if (existingRoles.some((r) => r.roleName === targetRole)) {
    return {
      allowed: false,
      cost,
      blockingRoles: [],
      reason: `Você já possui a Role ${targetRole}.`,
    };
  }

  const blockingRoles = existingRoles
    .filter((r) => r.rank < MULTICLASS_REQUIRED_RANK)
    .map((r) => r.roleName);

  if (blockingRoles.length > 0) {
    return {
      allowed: false,
      cost,
      blockingRoles,
      reason: `Para fazer multiclasse, todas as suas Roles atuais precisam estar no mínimo no Rank ${MULTICLASS_REQUIRED_RANK} (pendente: ${blockingRoles.join(', ')}).`,
    };
  }

  return {
    allowed: true,
    cost,
    blockingRoles: [],
  };
}

export function getReputationTier(reputation: number): string {
  const clamped = Math.max(0, Math.min(10, Math.floor(reputation)));
  if (clamped === 0) return 'Desconhecido nas ruas';
  if (clamped <= 2) return 'Conhecido no bairro';
  if (clamped <= 4) return 'Nome respeitado no distrito';
  if (clamped <= 6) return 'Famoso em Night City';
  if (clamped <= 8) return 'Lenda viva do Afterlife';
  return 'Ícone lendário do Futuro Sombrio';
}
