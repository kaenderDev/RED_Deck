import { STAT_KEYS, type Era, type StatKey } from '@rules/index';

export const ALL_STAT_KEYS = STAT_KEYS;
export type { StatKey };

export const ALL_ROLE_NAMES = [
  'Rockerboy',
  'Solo',
  'Netrunner',
  'Tech',
  'Medtech',
  'Media',
  'Exec',
  'Lawman',
  'Fixer',
  'Nomad',
] as const;

export type RoleName = (typeof ALL_ROLE_NAMES)[number];

export type CyberwareCategory =
  | 'fashionware'
  | 'neuralware'
  | 'cyberoptics'
  | 'cyberaudio'
  | 'internal'
  | 'external'
  | 'cyberlimb'
  | 'borgware';

export type ItemType =
  | 'weapon'
  | 'armor'
  | 'ammo'
  | 'attachment'
  | 'gear'
  | 'fashion'
  | 'drug'
  | 'vehicle';

export type RebuildType = 'none' | 'power' | 'smart' | 'tech';

export type NetrunningEntryType = 'cyberdeck' | 'program' | 'hardware' | 'quickhack';

export type InjuryLocation = 'head' | 'body';
export type InjuryStatus = 'active' | 'quick_fixed' | 'treated';

export type HumanitySourceType =
  | 'cyberware'
  | 'therapy'
  | 'incident_loss'
  | 'incident_gain'
  | 'environment_loss'
  | 'environment_gain'
  | 'sandevistan'
  | 'manual';

export interface CampaignRecord {
  id: string;
  name: string;
  era: Era;
  description: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateCampaignInput {
  name: string;
  era?: Era;
  description?: string;
}

export interface UpdateCampaignInput {
  name?: string;
  era?: Era;
  description?: string;
}

export interface CharacterRoleRecord {
  id: string;
  characterId: string;
  roleName: RoleName;
  rank: number;
  isPrimary: boolean;
  details: Record<string, unknown>;
}

export interface CharacterStatRecord {
  statKey: StatKey;
  baseValue: number;
  tempModifier: number;
}

export interface CharacterSkillRecord {
  id: string;
  characterId: string;
  skillId: string;
  level: number;
  isDoubleCost: boolean;
  tempModifier: number;
}

export interface CharacterLifepathRecord {
  id: string;
  characterId: string;
  section: string;
  fieldKey: string;
  value: string;
  notes: string;
}

export interface CharacterCyberwareRecord {
  id: string;
  characterId: string;
  itemId: string;
  name: string;
  category: CyberwareCategory;
  era: Era;
  isBorgware: boolean;
  isFreeCreation: boolean;
  parentCyberwareId: string | null;
  optionSlotsUsed: number;
  optionSlotsProvided: number;
  humanityLoss: number;
  maxHumanityPenalty: number;
  installed: boolean;
  details: Record<string, unknown>;
}

export interface CharacterItemRecord {
  id: string;
  characterId: string;
  itemId: string;
  name: string;
  itemType: ItemType;
  era: Era;
  quantity: number;
  equipped: boolean;
  isHomebrew: boolean;
  spMax: number | null;
  spCurrent: number | null;
  ammoCurrent: number | null;
  ammoMax: number | null;
  ammoType: string | null;
  rebuildType: RebuildType;
  details: Record<string, unknown>;
}

export interface CharacterNetrunningRecord {
  id: string;
  characterId: string;
  entryType: NetrunningEntryType;
  itemId: string;
  name: string;
  tier: string | null;
  rezMax: number | null;
  rezCurrent: number | null;
  active: boolean;
  details: Record<string, unknown>;
}

export interface CharacterInjuryRecord {
  id: string;
  characterId: string;
  location: InjuryLocation;
  injuryId: string;
  name: string;
  status: InjuryStatus;
  effectSummary: string;
  createdAt: string;
}

export interface CharacterHumanityLogRecord {
  id: string;
  characterId: string;
  delta: number;
  reason: string;
  sourceType: HumanitySourceType;
  createdAt: string;
}

export type TransactionCategory = 'gig' | 'purchase' | 'rent' | 'sale' | 'general';

export interface CharacterTransactionRecord {
  id: string;
  characterId: string;
  delta: number;
  description: string;
  category: TransactionCategory;
  createdAt: string;
}

export type ParticipantKind = 'pc' | 'npc';

export interface EncounterCondition {
  id: string;
  label: string;
  roundsRemaining: number;
}

export interface EncounterInjuryEntry {
  id: string;
  injuryId: string;
  name: string;
  location: InjuryLocation;
  effectSummary: string;
}

export interface EncounterParticipantRecord {
  id: string;
  encounterId: string;
  characterId: string | null;
  name: string;
  kind: ParticipantKind;
  refStat: number;
  initiative: number;
  hpCurrent: number;
  hpMax: number;
  spCurrent: number;
  spMax: number;
  moveStat: number;
  hasSandevistan: boolean;
  sandevistanUsed: boolean;
  conditions: EncounterCondition[];
  injuries: EncounterInjuryEntry[];
  weaponSummary: string;
  notes: string;
}

export interface EncounterRecord {
  id: string;
  name: string;
  round: number;
  activeTurnIndex: number;
  createdAt: string;
  updatedAt: string;
  participants: EncounterParticipantRecord[];
}

export interface CharacterSummary {
  id: string;
  campaignId: string | null;
  handle: string;
  realName: string;
  era: Era;
  portraitUrl: string;
  primaryRole: RoleName;
  primaryRoleRank: number;
  currentHp: number;
  maxHp: number;
  currentLuck: number;
  currentHumanity: number;
  eurobucks: number;
  improvementPoints: number;
  reputation: number;
  updatedAt: string;
}

export interface CharacterRecord {
  id: string;
  campaignId: string | null;
  handle: string;
  realName: string;
  era: Era;
  portraitUrl: string;
  primaryRole: RoleName;
  currentHp: number;
  currentLuck: number;
  currentHumanity: number;
  maxHumanityModifier: number;
  eurobucks: number;
  improvementPoints: number;
  reputation: number;
  lifestyle: string;
  housing: string;
  notes: string;
  createdAt: string;
  updatedAt: string;
  roles: CharacterRoleRecord[];
  stats: Record<StatKey, CharacterStatRecord>;
  skills: CharacterSkillRecord[];
  lifepath: CharacterLifepathRecord[];
  cyberware: CharacterCyberwareRecord[];
  items: CharacterItemRecord[];
  netrunning: CharacterNetrunningRecord[];
  injuries: CharacterInjuryRecord[];
  humanityLog: CharacterHumanityLogRecord[];
}

export interface CreateCharacterInput {
  handle: string;
  realName?: string;
  era?: Era;
  primaryRole: RoleName;
  primaryRoleRank?: number;
  campaignId?: string | null;
  portraitUrl?: string;
  stats?: Partial<Record<StatKey, number>>;
  includeFreeNeuroport?: boolean;
  eurobucks?: number;
  improvementPoints?: number;
  reputation?: number;
  lifestyle?: string;
  housing?: string;
  notes?: string;
}

export interface UpdateCharacterInput {
  campaignId?: string | null;
  handle?: string;
  realName?: string;
  era?: Era;
  portraitUrl?: string;
  primaryRole?: RoleName;
  currentHp?: number;
  currentLuck?: number;
  currentHumanity?: number;
  maxHumanityModifier?: number;
  eurobucks?: number;
  improvementPoints?: number;
  reputation?: number;
  lifestyle?: string;
  housing?: string;
  notes?: string;
  roles?: Array<Omit<CharacterRoleRecord, 'characterId' | 'id'> & { id?: string }>;
  stats?: Partial<Record<StatKey, { baseValue?: number; tempModifier?: number }>>;
  skills?: Array<Omit<CharacterSkillRecord, 'characterId' | 'id'> & { id?: string }>;
  lifepath?: Array<Omit<CharacterLifepathRecord, 'characterId' | 'id'> & { id?: string }>;
  cyberware?: Array<Omit<CharacterCyberwareRecord, 'characterId' | 'id'> & { id?: string }>;
  items?: Array<Omit<CharacterItemRecord, 'characterId' | 'id'> & { id?: string }>;
  netrunning?: Array<Omit<CharacterNetrunningRecord, 'characterId' | 'id'> & { id?: string }>;
  injuries?: Array<
    Omit<CharacterInjuryRecord, 'characterId' | 'id' | 'createdAt'> & {
      id?: string;
      createdAt?: string;
    }
  >;
  humanityLog?: Array<
    Omit<CharacterHumanityLogRecord, 'characterId' | 'id' | 'createdAt'> & {
      id?: string;
      createdAt?: string;
    }
  >;
}

export interface CharacterListFilter {
  campaignId?: string | 'unassigned' | 'all';
  era?: Era | 'all';
  search?: string;
}

export interface DatabaseStatus {
  engine: 'sqlite-wasm';
  persistenceMode: 'indexeddb' | 'memory';
  ready: boolean;
  schemaVersion: number;
  persistedBytes: number;
}
