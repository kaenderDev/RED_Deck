import { describe, expect, it } from 'vitest';
import {
  canMulticlassRole,
  getReputationTier,
  getRoleUpgradeIpCost,
  getSkillUpgradeIpCost,
} from './progression';

describe('IP Progression & Multiclassing Rules (Core pp. 143 & 411)', () => {
  it('computes exact official IP costs for standard (x1) and double-cost (x2) skills', () => {
    expect(getSkillUpgradeIpCost(0, false)).toBe(20);
    expect(getSkillUpgradeIpCost(4, false)).toBe(100);
    expect(getSkillUpgradeIpCost(9, false)).toBe(200);
    expect(getSkillUpgradeIpCost(10, false)).toBeNull();

    expect(getSkillUpgradeIpCost(0, true)).toBe(40);
    expect(getSkillUpgradeIpCost(4, true)).toBe(200);
    expect(getSkillUpgradeIpCost(9, true)).toBe(400);
    expect(getSkillUpgradeIpCost(10, true)).toBeNull();
  });

  it('computes exact official IP costs for Role Ability ranks (nextRank * 60)', () => {
    expect(getRoleUpgradeIpCost(0)).toBe(60);
    expect(getRoleUpgradeIpCost(4)).toBe(300);
    expect(getRoleUpgradeIpCost(9)).toBe(600);
    expect(getRoleUpgradeIpCost(10)).toBeNull();
  });

  it('enforces Rank 4 minimum on all existing Roles before unlocking a new multiclass Role', () => {
    // Primary Solo Rank 4 -> can unlock Nomad Rank 1 for 60 IP
    const ok = canMulticlassRole([{ roleName: 'Solo', rank: 4 }], 'Nomad');
    expect(ok.allowed).toBe(true);
    expect(ok.cost).toBe(60);

    // Duplicate role blocked
    const dup = canMulticlassRole([{ roleName: 'Solo', rank: 4 }], 'Solo');
    expect(dup.allowed).toBe(false);

    // After unlocking Nomad at Rank 1, cannot unlock a 3rd Role until Nomad reaches Rank 4
    const blocked = canMulticlassRole(
      [
        { roleName: 'Solo', rank: 4 },
        { roleName: 'Nomad', rank: 1 },
      ],
      'Tech',
    );
    expect(blocked.allowed).toBe(false);
    expect(blocked.blockingRoles).toEqual(['Nomad']);

    // Once Nomad also reaches Rank 4, a 3rd Role is allowed
    const allowedThird = canMulticlassRole(
      [
        { roleName: 'Solo', rank: 4 },
        { roleName: 'Nomad', rank: 4 },
      ],
      'Tech',
    );
    expect(allowedThird.allowed).toBe(true);
  });

  it('maps Reputation 0..10 to Night City tiers', () => {
    expect(getReputationTier(0)).toContain('Desconhecido');
    expect(getReputationTier(5)).toContain('Night City');
    expect(getReputationTier(10)).toContain('lendário');
  });
});
