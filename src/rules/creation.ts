import { COMPENDIUM } from '@data/index';
import type { RoleName } from '@db/types';
import { STAT_KEYS, validateCompletePackageStats, type StatKey } from './stats';

export type CreationMethod = 'streetrat' | 'edgerunner' | 'complete_package' | 'pregen';

export const COMPLETE_PACKAGE_SKILL_BUDGET = 86;
export const CREATION_SKILL_MAX = 6;
export const CREATION_BASIC_SKILL_MIN = 2;
export const COMPLETE_PACKAGE_GEAR_BUDGET = 2550;
export const COMPLETE_PACKAGE_FASHION_BUDGET = 800;
export const TEMPLATE_STARTING_EUROBUCKS = 500;

export interface RoleStarterPackage {
  role: RoleName;
  stats: Record<StatKey, number>;
  /** 10-row Edgerunner fast-and-dirty table per STAT (d10 index 0..9) */
  edgerunnerTable: Record<StatKey, [number, number, number, number, number, number, number, number, number, number]>;
  /** Extra skill allocations on top of the 13 Basic Skills (each starting at 2 = 26 pts; extras sum to 60 pts => 86 total) */
  skillLevels: Record<string, number>;
  weaponIds: string[];
  armorIds: string[];
  cyberwareIds: string[];
  gearIds: string[];
}

export interface SkillDistributionValidation {
  pointsSpent: number;
  budget: number;
  remaining: number;
  missingBasicSkills: string[];
  overMaxSkills: string[];
  isValid: boolean;
}

export interface CreationBudgetSummary {
  gearBudget: number;
  gearSpent: number;
  gearRemaining: number;
  fashionBudget: number;
  fashionSpent: number;
  fashionRemaining: number;
  isValid: boolean;
}

const BASIC_SKILL_IDS = COMPENDIUM.skills.filter((s) => s.isBasicSkill).map((s) => s.id);
const SKILL_MAP = new Map(COMPENDIUM.skills.map((s) => [s.id, s]));

export function getBaselineSkills(): Record<string, number> {
  const levels: Record<string, number> = {};
  for (const id of BASIC_SKILL_IDS) {
    levels[id] = CREATION_BASIC_SKILL_MIN;
  }
  return levels;
}

export function calculateSkillPointsSpent(skillLevels: Record<string, number>): number {
  let total = 0;
  for (const [skillId, level] of Object.entries(skillLevels)) {
    if (level <= 0) continue;
    const def = SKILL_MAP.get(skillId);
    const multiplier = def?.isDoubleCost ? 2 : 1;
    total += level * multiplier;
  }
  return total;
}

export function validateCreationSkills(
  skillLevels: Record<string, number>,
  budget = COMPLETE_PACKAGE_SKILL_BUDGET,
): SkillDistributionValidation {
  const pointsSpent = calculateSkillPointsSpent(skillLevels);
  const missingBasicSkills: string[] = [];
  const overMaxSkills: string[] = [];

  for (const basicId of BASIC_SKILL_IDS) {
    if ((skillLevels[basicId] ?? 0) < CREATION_BASIC_SKILL_MIN) {
      missingBasicSkills.push(basicId);
    }
  }

  for (const [skillId, level] of Object.entries(skillLevels)) {
    if (level > CREATION_SKILL_MAX || level < 0 || !Number.isInteger(level)) {
      overMaxSkills.push(skillId);
    }
  }

  const remaining = budget - pointsSpent;
  return {
    pointsSpent,
    budget,
    remaining,
    missingBasicSkills,
    overMaxSkills,
    isValid: missingBasicSkills.length === 0 && overMaxSkills.length === 0 && remaining === 0,
  };
}

export function validateCreationBudgets(
  gearSpent: number,
  fashionSpent: number,
  gearBudget = COMPLETE_PACKAGE_GEAR_BUDGET,
  fashionBudget = COMPLETE_PACKAGE_FASHION_BUDGET,
): CreationBudgetSummary {
  const gearRemaining = gearBudget - gearSpent;
  const fashionRemaining = fashionBudget - fashionSpent;
  return {
    gearBudget,
    gearSpent,
    gearRemaining,
    fashionBudget,
    fashionSpent,
    fashionRemaining,
    isValid: gearRemaining >= 0 && fashionRemaining >= 0,
  };
}

function buildRoleSkills(extras: Record<string, number>): Record<string, number> {
  return {
    ...getBaselineSkills(),
    ...extras,
  };
}

function makeEdgerunnerTable(
  base: Record<StatKey, number>,
): Record<StatKey, [number, number, number, number, number, number, number, number, number, number]> {
  const table = {} as Record<
    StatKey,
    [number, number, number, number, number, number, number, number, number, number]
  >;
  const clamp = (v: number) => Math.max(2, Math.min(8, v));

  for (const key of STAT_KEYS) {
    const b = base[key];
    table[key] = [
      clamp(b - 1),
      clamp(b),
      clamp(b),
      clamp(b + 1),
      clamp(b),
      clamp(b - 1),
      clamp(b + 1),
      clamp(b),
      clamp(b),
      clamp(b + 1),
    ];
  }
  return table;
}

export const ROLE_STARTER_PACKAGES: Record<RoleName, RoleStarterPackage> = {
  Solo: {
    role: 'Solo',
    stats: { INT: 5, REF: 8, DEX: 7, TECH: 4, COOL: 6, WILL: 6, LUCK: 5, MOVE: 6, BODY: 8, EMP: 7 },
    edgerunnerTable: makeEdgerunnerTable({
      INT: 5, REF: 8, DEX: 7, TECH: 4, COOL: 6, WILL: 6, LUCK: 5, MOVE: 6, BODY: 8, EMP: 7,
    }),
    skillLevels: buildRoleSkills({
      athletics: 6,
      brawling: 6,
      evasion: 6,
      perception: 6,
      stealth: 4,
      handgun: 6,
      'shoulder-arms': 6,
      'melee-weapon': 6,
      autofire: 4, // x2 = 8 pts
      'resist-torture-drugs': 4,
      tactics: 4,
      interrogation: 2,
      'first-aid': 6,
      concentration: 4,
      conversation: 2,
      education: 2,
      'human-perception': 2,
      language: 2,
      'local-expert': 2,
      persuasion: 2,
    }),
    weaponIds: ['cemk-wpn-masamune', 'cemk-wpn-unity'],
    armorIds: ['armor-light-armorjack'],
    cyberwareIds: ['cw-cyberarm', 'cemk-mantis-blade'],
    gearIds: ['gear-agent', 'gear-radio-communicator'],
  },
  Netrunner: {
    role: 'Netrunner',
    stats: { INT: 8, REF: 6, DEX: 7, TECH: 7, COOL: 6, WILL: 7, LUCK: 6, MOVE: 6, BODY: 4, EMP: 5 },
    edgerunnerTable: makeEdgerunnerTable({
      INT: 8, REF: 6, DEX: 7, TECH: 7, COOL: 6, WILL: 7, LUCK: 6, MOVE: 6, BODY: 4, EMP: 5,
    }),
    skillLevels: buildRoleSkills({
      concentration: 6,
      perception: 6,
      stealth: 6,
      evasion: 6,
      education: 6,
      'electronics-security-tech': 6, // x2 = 12
      cybertech: 6,
      cryptography: 6,
      'library-search': 6,
      handgun: 6,
      'basic-tech': 2,
      'conceal-reveal-object': 2,
      athletics: 2,
      brawling: 2,
      conversation: 2,
      'first-aid': 2,
      'human-perception': 2,
      language: 2,
      'local-expert': 2,
      persuasion: 2,
    }),
    weaponIds: ['cemk-wpn-yukimura'],
    armorIds: ['armor-bodyweight-suit'],
    cyberwareIds: ['cemk-neuroport-cyberdeck-port', 'cemk-self-ice'],
    gearIds: ['cemk-improved-smart-ammo', 'gear-agent'],
  },
  Tech: {
    role: 'Tech',
    stats: { INT: 7, REF: 6, DEX: 6, TECH: 8, COOL: 5, WILL: 6, LUCK: 6, MOVE: 6, BODY: 6, EMP: 6 },
    edgerunnerTable: makeEdgerunnerTable({
      INT: 7, REF: 6, DEX: 6, TECH: 8, COOL: 5, WILL: 6, LUCK: 6, MOVE: 6, BODY: 6, EMP: 6,
    }),
    skillLevels: buildRoleSkills({
      'basic-tech': 6,
      cybertech: 6,
      weaponstech: 6,
      'land-vehicle-tech': 6,
      'electronics-security-tech': 6, // x2 = 12
      'shoulder-arms': 6,
      handgun: 2,
      'pick-lock': 2,
      education: 6,
      perception: 6,
      evasion: 4,
      'first-aid': 6,
      athletics: 2,
      brawling: 2,
      concentration: 2,
      conversation: 2,
      'human-perception': 2,
      language: 2,
      'local-expert': 2,
      persuasion: 2,
      stealth: 2,
    }),
    weaponIds: ['cemk-wpn-omaha'],
    armorIds: ['armor-light-armorjack'],
    cyberwareIds: ['cw-cybereye', 'cw-image-enhance'],
    gearIds: ['gear-techtool', 'gear-agent'],
  },
  Medtech: {
    role: 'Medtech',
    stats: { INT: 7, REF: 6, DEX: 6, TECH: 8, COOL: 6, WILL: 7, LUCK: 5, MOVE: 6, BODY: 5, EMP: 6 },
    edgerunnerTable: makeEdgerunnerTable({
      INT: 7, REF: 6, DEX: 6, TECH: 8, COOL: 6, WILL: 7, LUCK: 5, MOVE: 6, BODY: 5, EMP: 6,
    }),
    skillLevels: buildRoleSkills({
      paramedic: 6, // x2 = 12
      'first-aid': 6,
      cybertech: 6,
      science: 6,
      deduction: 6,
      concentration: 6,
      perception: 6,
      handgun: 6,
      evasion: 6,
      'human-perception': 6,
      endurance: 2,
      'resist-torture-drugs': 2,
      athletics: 2,
      brawling: 2,
      conversation: 2,
      education: 2,
      language: 2,
      'local-expert': 2,
      persuasion: 2,
      stealth: 2,
    }),
    weaponIds: ['cemk-wpn-lexington'],
    armorIds: ['armor-light-armorjack'],
    cyberwareIds: ['cw-nasal-filters', 'cw-toxin-binders'],
    gearIds: ['gear-medtech-bag', 'gear-airhypo', 'gear-agent'],
  },
  Fixer: {
    role: 'Fixer',
    stats: { INT: 7, REF: 6, DEX: 6, TECH: 5, COOL: 8, WILL: 6, LUCK: 6, MOVE: 6, BODY: 5, EMP: 7 },
    edgerunnerTable: makeEdgerunnerTable({
      INT: 7, REF: 6, DEX: 6, TECH: 5, COOL: 8, WILL: 6, LUCK: 6, MOVE: 6, BODY: 5, EMP: 7,
    }),
    skillLevels: buildRoleSkills({
      trading: 6,
      streetwise: 6,
      persuasion: 6,
      bribery: 6,
      business: 6,
      conversation: 6,
      'human-perception': 6,
      'local-expert': 6,
      handgun: 6,
      evasion: 6,
      'conceal-reveal-object': 6,
      perception: 6,
      athletics: 2,
      brawling: 2,
      concentration: 2,
      education: 2,
      'first-aid': 2,
      language: 2,
      stealth: 2,
    }),
    weaponIds: ['cemk-wpn-yukimura'],
    armorIds: ['armor-kevlar'],
    cyberwareIds: ['cw-subdermal-grip', 'cw-subdermal-pocket'],
    gearIds: ['gear-agent', 'gear-scrambler-descrambler'],
  },
  Nomad: {
    role: 'Nomad',
    stats: { INT: 6, REF: 8, DEX: 7, TECH: 6, COOL: 6, WILL: 6, LUCK: 5, MOVE: 6, BODY: 6, EMP: 6 },
    edgerunnerTable: makeEdgerunnerTable({
      INT: 6, REF: 8, DEX: 7, TECH: 6, COOL: 6, WILL: 6, LUCK: 5, MOVE: 6, BODY: 6, EMP: 6,
    }),
    skillLevels: buildRoleSkills({
      'drive-land-vehicle': 6,
      'land-vehicle-tech': 6,
      'shoulder-arms': 6,
      handgun: 6,
      athletics: 6,
      evasion: 6,
      perception: 6,
      'wilderness-survival': 6,
      tracking: 6,
      brawling: 6,
      endurance: 6,
      'basic-tech': 2,
      'first-aid': 2,
      concentration: 2,
      conversation: 2,
      education: 2,
      'human-perception': 2,
      language: 2,
      'local-expert': 2,
      persuasion: 2,
      stealth: 2,
    }),
    weaponIds: ['cemk-wpn-nekomata', 'cemk-wpn-unity'],
    armorIds: ['armor-light-armorjack'],
    cyberwareIds: ['cw-cybereye', 'cw-low-light-ir-uv'],
    gearIds: ['gear-techtool', 'gear-binoculars', 'gear-agent'],
  },
  Rockerboy: {
    role: 'Rockerboy',
    stats: { INT: 6, REF: 6, DEX: 6, TECH: 6, COOL: 8, WILL: 6, LUCK: 6, MOVE: 6, BODY: 5, EMP: 7 },
    edgerunnerTable: makeEdgerunnerTable({
      INT: 6, REF: 6, DEX: 6, TECH: 6, COOL: 8, WILL: 6, LUCK: 6, MOVE: 6, BODY: 5, EMP: 7,
    }),
    skillLevels: buildRoleSkills({
      'play-instrument': 6,
      composition: 6,
      persuasion: 6,
      'wardrobe-style': 6,
      'personal-grooming': 6,
      acting: 6,
      conversation: 6,
      'human-perception': 6,
      streetwise: 6,
      handgun: 6,
      evasion: 6,
      brawling: 4,
      concentration: 2,
      athletics: 2,
      education: 2,
      'first-aid': 2,
      language: 2,
      'local-expert': 2,
      perception: 2,
      stealth: 2,
    }),
    weaponIds: ['cemk-wpn-unity'],
    armorIds: ['armor-light-armorjack'],
    cyberwareIds: ['cw-light-tattoo', 'cw-techhair'],
    gearIds: ['gear-agent', 'gear-radio-communicator'],
  },
  Media: {
    role: 'Media',
    stats: { INT: 8, REF: 6, DEX: 6, TECH: 6, COOL: 7, WILL: 6, LUCK: 6, MOVE: 6, BODY: 4, EMP: 7 },
    edgerunnerTable: makeEdgerunnerTable({
      INT: 8, REF: 6, DEX: 6, TECH: 6, COOL: 7, WILL: 6, LUCK: 6, MOVE: 6, BODY: 4, EMP: 7,
    }),
    skillLevels: buildRoleSkills({
      composition: 6,
      'photography-film': 6,
      'library-search': 6,
      deduction: 6,
      conversation: 6,
      'human-perception': 6,
      persuasion: 6,
      perception: 6,
      stealth: 6,
      handgun: 6,
      evasion: 6,
      streetwise: 6,
      athletics: 2,
      brawling: 2,
      concentration: 2,
      education: 2,
      'first-aid': 2,
      language: 2,
      'local-expert': 2,
    }),
    weaponIds: ['cemk-wpn-unity'],
    armorIds: ['armor-kevlar'],
    cyberwareIds: ['cw-cyberaudio-suite', 'cw-amplified-hearing'],
    gearIds: ['gear-agent', 'gear-scrambler-descrambler'],
  },
  Exec: {
    role: 'Exec',
    stats: { INT: 8, REF: 6, DEX: 6, TECH: 5, COOL: 8, WILL: 6, LUCK: 6, MOVE: 6, BODY: 5, EMP: 6 },
    edgerunnerTable: makeEdgerunnerTable({
      INT: 8, REF: 6, DEX: 6, TECH: 5, COOL: 8, WILL: 6, LUCK: 6, MOVE: 6, BODY: 5, EMP: 6,
    }),
    skillLevels: buildRoleSkills({
      business: 6,
      bureaucracy: 6,
      accounting: 6,
      persuasion: 6,
      deduction: 4,
      'wardrobe-style': 6,
      'personal-grooming': 6,
      conversation: 6,
      'human-perception': 6,
      handgun: 6,
      evasion: 6,
      education: 6,
      athletics: 2,
      brawling: 2,
      concentration: 2,
      'first-aid': 2,
      language: 2,
      'local-expert': 2,
      perception: 2,
      stealth: 2,
    }),
    weaponIds: ['cemk-wpn-lexington'],
    armorIds: ['armor-light-armorjack'],
    cyberwareIds: ['cw-subdermal-grip', 'cw-biomonitor'],
    gearIds: ['gear-agent', 'gear-scrambler-descrambler'],
  },
  Lawman: {
    role: 'Lawman',
    stats: { INT: 6, REF: 7, DEX: 7, TECH: 5, COOL: 6, WILL: 7, LUCK: 5, MOVE: 6, BODY: 7, EMP: 6 },
    edgerunnerTable: makeEdgerunnerTable({
      INT: 6, REF: 7, DEX: 7, TECH: 5, COOL: 6, WILL: 7, LUCK: 5, MOVE: 6, BODY: 7, EMP: 6,
    }),
    skillLevels: buildRoleSkills({
      handgun: 6,
      'shoulder-arms': 6,
      brawling: 6,
      evasion: 6,
      athletics: 6,
      criminology: 6,
      interrogation: 6,
      perception: 6,
      tactics: 6,
      'drive-land-vehicle': 6,
      tracking: 4,
      'first-aid': 6,
      concentration: 2,
      conversation: 2,
      education: 2,
      'human-perception': 2,
      language: 2,
      'local-expert': 2,
      persuasion: 2,
      stealth: 2,
    }),
    weaponIds: ['cemk-wpn-crusher', 'wpn-assault-rifle'],
    armorIds: ['armor-light-armorjack'],
    cyberwareIds: ['cw-cybereye', 'cw-targeting-scope'],
    gearIds: ['gear-handcuffs', 'gear-radio-communicator', 'gear-flashlight'],
  },
};

export function rollEdgerunnerStatsForRole(
  role: RoleName,
  rng: () => number = Math.random,
): Record<StatKey, number> {
  const pkg = ROLE_STARTER_PACKAGES[role];
  const rolled = {} as Record<StatKey, number>;
  for (const key of STAT_KEYS) {
    const idx = Math.min(9, Math.max(0, Math.floor(rng() * 10)));
    rolled[key] = pkg.edgerunnerTable[key][idx];
  }
  return rolled;
}

export function isCreationStatsValid(method: CreationMethod, stats: Record<StatKey, number>): boolean {
  if (method === 'complete_package') {
    return validateCompletePackageStats(stats).isValid;
  }
  // Streetrat, Edgerunner (rolled), and Pregen only require legal stat bounds 2..8
  return STAT_KEYS.every((k) => Number.isInteger(stats[k]) && stats[k] >= 2 && stats[k] <= 8);
}
