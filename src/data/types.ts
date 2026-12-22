import type { CyberwareCategory, InjuryLocation, RoleName } from '@db/types';
import type { StatKey } from '@rules/stats';

export type CompendiumSource = 'core' | 'edgerunners';

export type PriceCategory =
  | 'Cheap'
  | 'Everyday'
  | 'Costly'
  | 'Premium'
  | 'Expensive'
  | 'Very Expensive'
  | 'Luxury'
  | 'Super Luxury';

export interface RoleDefinition {
  id: string;
  name: RoleName;
  abilityName: string;
  summary: string;
  abilitySummary: string;
  edgerunners2077Notes?: string;
  source: CompendiumSource;
}

export type SkillCategory =
  | 'Awareness'
  | 'Body'
  | 'Control'
  | 'Education'
  | 'Fighting'
  | 'Performance'
  | 'Ranged Weapon'
  | 'Social'
  | 'Technique';

export interface SkillDefinition {
  id: string;
  name: string;
  category: SkillCategory;
  stat: StatKey;
  isDoubleCost: boolean;
  isBasicSkill: boolean;
  description: string;
  source: CompendiumSource;
}

export type WeaponRangeClass =
  | 'pistol'
  | 'smg'
  | 'shotgun_slug'
  | 'assault_rifle'
  | 'sniper_rifle'
  | 'bow_crossbow'
  | 'grenade_launcher'
  | 'rocket_launcher';

export interface RangeBand {
  minMeters: number;
  maxMeters: number;
  label: string;
}

export interface WeaponDefinition {
  id: string;
  name: string;
  category: 'melee' | 'ranged' | 'exotic';
  weaponType: string;
  skillId: string;
  rangeClass?: WeaponRangeClass;
  damage: string;
  rof: number;
  magazine: number | null;
  hands: 1 | 2;
  concealable: boolean;
  autofireMultiplier?: 3 | 4;
  rebuildClass?: 'power' | 'smart' | 'tech';
  cost: number;
  priceCategory: PriceCategory;
  notes?: string;
  source: CompendiumSource;
}

export interface WeaponAttachmentDefinition {
  id: string;
  name: string;
  eligibleWeapons: string;
  slotsRequired: number;
  cost: number;
  priceCategory: PriceCategory;
  effect: string;
  source: CompendiumSource;
}

export interface ArmorDefinition {
  id: string;
  name: string;
  sp: number;
  armorPenalty: number;
  isShield?: boolean;
  shieldHp?: number;
  cost: number;
  priceCategory: PriceCategory;
  description: string;
  source: CompendiumSource;
}

export type InstallLocation = 'Mall' | 'Clinic' | 'Hospital' | 'N/A';

export interface CyberwareDefinition {
  id: string;
  name: string;
  category: CyberwareCategory;
  isBorgware: boolean;
  requires?: string;
  optionSlotsUsed: number;
  optionSlotsProvided: number;
  humanityLossDice: string;
  humanityLossAverage: number;
  maxHumanityPenalty: number;
  install: InstallLocation;
  cost: number;
  priceCategory: PriceCategory;
  description: string;
  source: CompendiumSource;
}

export interface CyberdeckDefinition {
  id: string;
  name: string;
  quality: 'Poor' | 'Standard' | 'Excellent';
  totalSlots: number;
  cost: number;
  priceCategory: PriceCategory;
  description: string;
  source: CompendiumSource;
}

export type ProgramClass = 'Booster' | 'Defender' | 'Attacker' | 'Black ICE';

export interface ProgramDefinition {
  id: string;
  name: string;
  programClass: ProgramClass;
  atk?: number;
  def?: number;
  per?: number;
  spd?: number;
  rez?: number;
  cost: number;
  priceCategory: PriceCategory;
  effect: string;
  source: CompendiumSource;
}

export interface CyberdeckHardwareDefinition {
  id: string;
  name: string;
  slotsRequired: number;
  cost: number;
  priceCategory: PriceCategory;
  effect: string;
  source: CompendiumSource;
}

export interface GearDefinition {
  id: string;
  name: string;
  category: 'gear' | 'medical' | 'electronics' | 'fashion';
  cost: number;
  priceCategory: PriceCategory;
  description: string;
  source: CompendiumSource;
}

export interface StreetDrugDefinition {
  id: string;
  name: string;
  cost: number;
  priceCategory: PriceCategory;
  primaryEffect: string;
  secondaryEffect: string;
  source: CompendiumSource;
}

export interface CriticalInjuryDefinition {
  id: string;
  roll: number;
  location: InjuryLocation;
  name: string;
  effect: string;
  quickFix: string;
  treatment: string;
  deathSavePenaltyDelta: number;
  source: CompendiumSource;
}

export type QuickhackTier = 'Simple' | 'Standard' | 'Difficult' | 'Advanced';

export interface QuickhackDefinition {
  id: string;
  name: string;
  tier: QuickhackTier;
  dv: 6 | 8 | 10 | 12;
  requiredInterfaceRank: 1 | 2 | 3 | 4;
  effect: string;
  source: CompendiumSource;
}

export interface WeaponRebuildDefinition {
  id: string;
  name: string;
  rebuildType: 'power' | 'smart' | 'tech';
  slotsRequired: number;
  eligibleWeapons: string;
  cost: number;
  priceCategory: PriceCategory;
  effect: string;
  source: CompendiumSource;
}

export interface LifepathTableEntry {
  roll: number;
  value: string;
  secondary?: string;
}

export interface PregenCharacterTemplate {
  id: string;
  handle: string;
  realName: string;
  role: RoleName;
  roleRank: number;
  summary: string;
  stats: Record<StatKey, number>;
  signatureGear: string[];
  signatureCyberware: string[];
  source: CompendiumSource;
}
