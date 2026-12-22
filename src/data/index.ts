import { CORE_CYBERWARE } from './core/cyberware';
import { CORE_CRITICAL_INJURIES, CORE_GEAR, CORE_STREET_DRUGS } from './core/gearAndInjuries';
import {
  CORE_CYBERDECKS,
  CORE_CYBERDECK_HARDWARE,
  CORE_PROGRAMS,
} from './core/netrunning';
import { CORE_ROLES } from './core/roles';
import { CORE_SKILLS } from './core/skills';
import {
  AUTOFIRE_RANGE_DVS,
  CORE_ARMORS,
  CORE_WEAPON_ATTACHMENTS,
  CORE_WEAPONS,
  getWeaponRangeDv,
  RANGE_BANDS,
  SINGLE_SHOT_RANGE_DVS,
} from './core/weaponsAndArmor';
import { EDGERUNNERS_CYBERWARE } from './edgerunners/cyberware';
import {
  EDGERUNNERS_CONTACT_CIRCLES,
  EDGERUNNERS_CULTURAL_ORIGINS,
  EDGERUNNERS_ENEMY_RELATIONSHIPS,
  EDGERUNNERS_FRIEND_RELATIONSHIPS,
  EDGERUNNERS_PREGEN_TEMPLATES,
} from './edgerunners/lifepathAndTemplates';
import { EDGERUNNERS_QUICKHACKS } from './edgerunners/quickhacks';
import {
  EDGERUNNERS_GEAR,
  EDGERUNNERS_REBUILDS,
  EDGERUNNERS_WEAPONS,
} from './edgerunners/weapons';
import type { RoleName } from '@db/types';
import type { QuickhackTier } from './types';

export * from './types';
export * from './lifepath';
export {
  AUTOFIRE_RANGE_DVS,
  CORE_ARMORS,
  CORE_CRITICAL_INJURIES,
  CORE_CYBERDECKS,
  CORE_CYBERDECK_HARDWARE,
  CORE_CYBERWARE,
  CORE_GEAR,
  CORE_PROGRAMS,
  CORE_ROLES,
  CORE_SKILLS,
  CORE_STREET_DRUGS,
  CORE_WEAPON_ATTACHMENTS,
  CORE_WEAPONS,
  EDGERUNNERS_CONTACT_CIRCLES,
  EDGERUNNERS_CULTURAL_ORIGINS,
  EDGERUNNERS_CYBERWARE,
  EDGERUNNERS_ENEMY_RELATIONSHIPS,
  EDGERUNNERS_FRIEND_RELATIONSHIPS,
  EDGERUNNERS_GEAR,
  EDGERUNNERS_PREGEN_TEMPLATES,
  EDGERUNNERS_QUICKHACKS,
  EDGERUNNERS_REBUILDS,
  EDGERUNNERS_WEAPONS,
  getWeaponRangeDv,
  RANGE_BANDS,
  SINGLE_SHOT_RANGE_DVS,
};

export type CompendiumTabId =
  | 'roles'
  | 'skills'
  | 'weapons'
  | 'armor'
  | 'cyberware'
  | 'quickhacks'
  | 'netrunning'
  | 'gear'
  | 'injuries';

export interface CompendiumTabMeta {
  id: CompendiumTabId;
  label: string;
  count: number;
}

export const COMPENDIUM = {
  roles: CORE_ROLES,
  skills: CORE_SKILLS,
  weapons: [...EDGERUNNERS_WEAPONS, ...CORE_WEAPONS],
  weaponRebuilds: EDGERUNNERS_REBUILDS,
  weaponAttachments: CORE_WEAPON_ATTACHMENTS,
  armors: CORE_ARMORS,
  cyberware: [...EDGERUNNERS_CYBERWARE, ...CORE_CYBERWARE],
  quickhacks: EDGERUNNERS_QUICKHACKS,
  cyberdecks: CORE_CYBERDECKS,
  programs: CORE_PROGRAMS,
  cyberdeckHardware: CORE_CYBERDECK_HARDWARE,
  gear: [...EDGERUNNERS_GEAR, ...CORE_GEAR],
  streetDrugs: CORE_STREET_DRUGS,
  criticalInjuries: CORE_CRITICAL_INJURIES,
  lifepath2077: {
    culturalOrigins: EDGERUNNERS_CULTURAL_ORIGINS,
    friendRelationships: EDGERUNNERS_FRIEND_RELATIONSHIPS,
    enemyRelationships: EDGERUNNERS_ENEMY_RELATIONSHIPS,
    contactCircles: EDGERUNNERS_CONTACT_CIRCLES,
  },
  pregenTemplates: EDGERUNNERS_PREGEN_TEMPLATES,
} as const;

export const COMPENDIUM_TABS: CompendiumTabMeta[] = [
  { id: 'roles', label: 'Roles', count: COMPENDIUM.roles.length },
  { id: 'skills', label: 'Perícias', count: COMPENDIUM.skills.length },
  {
    id: 'weapons',
    label: 'Armas',
    count:
      COMPENDIUM.weapons.length +
      COMPENDIUM.weaponRebuilds.length +
      COMPENDIUM.weaponAttachments.length,
  },
  { id: 'armor', label: 'Armaduras', count: COMPENDIUM.armors.length },
  { id: 'cyberware', label: 'Cyberware', count: COMPENDIUM.cyberware.length },
  { id: 'quickhacks', label: 'Quickhacks', count: COMPENDIUM.quickhacks.length },
  {
    id: 'netrunning',
    label: 'Netrunning',
    count:
      COMPENDIUM.cyberdecks.length +
      COMPENDIUM.programs.length +
      COMPENDIUM.cyberdeckHardware.length,
  },
  {
    id: 'gear',
    label: 'Equipamentos & Drogas',
    count: COMPENDIUM.gear.length + COMPENDIUM.streetDrugs.length,
  },
  { id: 'injuries', label: 'Ferimentos Críticos', count: COMPENDIUM.criticalInjuries.length },
];

export function getRoleByName(name: RoleName) {
  return COMPENDIUM.roles.find((role) => role.name === name) ?? null;
}

export function getSkillById(skillId: string) {
  return COMPENDIUM.skills.find((skill) => skill.id === skillId) ?? null;
}

export function getCriticalInjuryByRoll(location: 'head' | 'body', roll: number) {
  return (
    COMPENDIUM.criticalInjuries.find(
      (injury) => injury.location === location && injury.roll === roll,
    ) ?? null
  );
}

export function getQuickhacksForInterfaceRank(interfaceRank: number) {
  return COMPENDIUM.quickhacks.filter((qh) => qh.requiredInterfaceRank <= interfaceRank);
}

export function getQuickhacksByTier(tier: QuickhackTier) {
  return COMPENDIUM.quickhacks.filter((qh) => qh.tier === tier);
}
