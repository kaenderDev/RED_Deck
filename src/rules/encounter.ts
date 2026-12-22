import type {
  CharacterRecord,
  EncounterCondition,
  EncounterParticipantRecord,
  InjuryLocation,
} from '@db/types';
import { calculateIncomingDamage } from './combat';
import { computeCharacterDerived } from './derived';
import { rollInterlockCheck } from './dice';

export interface NpcMookTemplate {
  id: string;
  name: string;
  tier: 'Mook' | 'Lieutenant' | 'Mini-Boss' | 'Boss';
  refStat: number;
  hp: number;
  sp: number;
  moveStat: number;
  hasSandevistan: boolean;
  weaponSummary: string;
}

/** Core Rulebook pp. 412–416 + 2077 Edgerunners Archetypes */
export const CORE_NPC_TEMPLATES: NpcMookTemplate[] = [
  {
    id: 'npc-booster-ganger',
    name: 'Booster Ganger',
    tier: 'Mook',
    refStat: 6,
    hp: 20,
    sp: 4,
    moveStat: 4,
    hasSandevistan: false,
    weaponSummary: 'Very Heavy Pistol (4d6) · Rippers (2d6)',
  },
  {
    id: 'npc-security-operative',
    name: 'Security Operative',
    tier: 'Mook',
    refStat: 6,
    hp: 30,
    sp: 7,
    moveStat: 5,
    hasSandevistan: false,
    weaponSummary: 'Assault Rifle (5d6) · Kevlar SP 7',
  },
  {
    id: 'npc-bodyguard',
    name: 'Corpo Bodyguard',
    tier: 'Mook',
    refStat: 6,
    hp: 35,
    sp: 11,
    moveStat: 5,
    hasSandevistan: false,
    weaponSummary: 'Heavy SMG (3d6) · Light Armorjack SP 11',
  },
  {
    id: 'npc-netrunner-enemy',
    name: 'Netrunner Invasor',
    tier: 'Lieutenant',
    refStat: 6,
    hp: 35,
    sp: 11,
    moveStat: 6,
    hasSandevistan: false,
    weaponSummary: 'Cyberdeck (Quickhacks DV6–10) · Heavy Pistol (3d6)',
  },
  {
    id: 'npc-solo-lieutenant',
    name: 'Solo Mercenário',
    tier: 'Lieutenant',
    refStat: 8,
    hp: 40,
    sp: 11,
    moveStat: 6,
    hasSandevistan: true,
    weaponSummary: 'Assault Rifle (5d6) · Sandevistan · Light Armorjack SP 11',
  },
  {
    id: 'npc-cyberpsycho',
    name: 'Cyberpsycho',
    tier: 'Boss',
    refStat: 8,
    hp: 55,
    sp: 13,
    moveStat: 7,
    hasSandevistan: true,
    weaponSummary: 'Mantis Blades (3d6 ROF 2) · Heavy Weapon (5d6) · Sandevistan',
  },
];

export const QUICKHACK_CONDITION_PRESETS: Array<{ label: string; rounds: number }> = [
  { label: 'Overheat (4 dano direto/turno)', rounds: 3 },
  { label: 'Short Circuit (3 cyberwares off)', rounds: 20 },
  { label: 'Slow (-1d6 MOVE)', rounds: 20 },
  { label: 'Impair Movement (-1 MOVE)', rounds: 20 },
  { label: 'Sonic Shock (Damaged Ear)', rounds: 20 },
  { label: 'Cyberware Malfunction', rounds: 20 },
  { label: 'System Reset (Inconsciente)', rounds: 20 },
  { label: 'Em Chamas (2 dano/turno)', rounds: 3 },
  { label: 'Suprimido', rounds: 1 },
];

export function sortParticipantsByInitiative<
  T extends Pick<EncounterParticipantRecord, 'initiative' | 'refStat' | 'name'>,
>(participants: T[]): T[] {
  return [...participants].sort((a, b) => {
    if (b.initiative !== a.initiative) return b.initiative - a.initiative;
    if (b.refStat !== a.refStat) return b.refStat - a.refStat;
    return a.name.localeCompare(b.name);
  });
}

export function buildParticipantFromCharacter(
  character: CharacterRecord,
  encounterId: string,
): Omit<EncounterParticipantRecord, 'id'> {
  const derived = computeCharacterDerived({
    stats: character.stats,
    currentHp: character.currentHp,
    currentHumanity: character.currentHumanity,
    cyberware: character.cyberware,
    maxHumanityModifier: character.maxHumanityModifier,
  });

  const equippedArmors = character.items.filter(
    (i) => i.itemType === 'armor' && i.equipped && !i.details.isShield,
  );
  const bestArmor =
    equippedArmors.length > 0
      ? equippedArmors.reduce((best, cur) =>
          (cur.spCurrent ?? cur.spMax ?? 0) > (best.spCurrent ?? best.spMax ?? 0) ? cur : best,
        )
      : null;

  const spCurrent = bestArmor ? (bestArmor.spCurrent ?? bestArmor.spMax ?? 0) : 0;
  const spMax = bestArmor ? (bestArmor.spMax ?? spCurrent) : 0;

  const hasSandevistan = character.cyberware.some(
    (c) =>
      c.installed &&
      (c.itemId === 'cw-sandevistan' || c.itemId === 'cemk-experimental-sandevistan'),
  );

  const primaryWeapon = character.items.find((i) => i.itemType === 'weapon' && i.equipped);
  const weaponSummary = primaryWeapon
    ? `${primaryWeapon.name} (${typeof primaryWeapon.details.damage === 'string' ? primaryWeapon.details.damage : '3d6'})`
    : 'Desarmado';

  return {
    encounterId,
    characterId: character.id,
    name: character.handle,
    kind: 'pc',
    refStat: derived.effectiveStats.REF,
    initiative: 0,
    hpCurrent: character.currentHp,
    hpMax: derived.maxHp,
    spCurrent,
    spMax,
    moveStat: derived.effectiveStats.MOVE,
    hasSandevistan,
    sandevistanUsed: false,
    conditions: [],
    injuries: character.injuries
      .filter((inj) => inj.status !== 'treated')
      .map((inj) => ({
        id: inj.id,
        injuryId: inj.injuryId,
        name: inj.name,
        location: inj.location,
        effectSummary: inj.effectSummary,
      })),
    weaponSummary,
    notes: `${character.primaryRole}`,
  };
}

export function rollAllInitiatives(
  participants: EncounterParticipantRecord[],
  rng: () => number = Math.random,
): EncounterParticipantRecord[] {
  const rolled = participants.map((p) => {
    const check = rollInterlockCheck({
      label: `Iniciativa: ${p.name}`,
      statValue: p.refStat,
      woundPenalty: 0,
      rng,
    });
    return { ...p, initiative: check.total, sandevistanUsed: false };
  });
  return sortParticipantsByInitiative(rolled);
}

/**
 * CEMK 2077 — Activating Sandevistan jumps the combatant immediately to the top of the Initiative Queue.
 */
export function activateSandevistanInEncounter(
  participants: EncounterParticipantRecord[],
  participantId: string,
): { participants: EncounterParticipantRecord[]; nextActiveTurnIndex: number } {
  const maxInit = participants.reduce((max, p) => Math.max(max, p.initiative), 0);
  const updated = participants.map((p) =>
    p.id === participantId
      ? { ...p, initiative: maxInit + 1, sandevistanUsed: true }
      : p,
  );
  const sorted = sortParticipantsByInitiative(updated);
  const idx = sorted.findIndex((p) => p.id === participantId);
  return {
    participants: sorted,
    nextActiveTurnIndex: idx >= 0 ? idx : 0,
  };
}

/**
 * Advances to the next combatant's turn; when wrapping around to index 0, increments round
 * and ticks down all active condition/Quickhack round counters (removing expired ones).
 */
export function advanceEncounterTurn(params: {
  participants: EncounterParticipantRecord[];
  round: number;
  activeTurnIndex: number;
}): {
  participants: EncounterParticipantRecord[];
  round: number;
  activeTurnIndex: number;
} {
  const { participants, round, activeTurnIndex } = params;
  if (participants.length === 0) {
    return { participants, round, activeTurnIndex: 0 };
  }

  const nextIndex = activeTurnIndex + 1;
  if (nextIndex < participants.length) {
    return {
      participants,
      round,
      activeTurnIndex: nextIndex,
    };
  }

  // Wrapped around -> new round, decrement condition timers
  const ticked = participants.map((p) => ({
    ...p,
    conditions: p.conditions
      .map((cond: EncounterCondition) => ({
        ...cond,
        roundsRemaining: cond.roundsRemaining - 1,
      }))
      .filter((cond) => cond.roundsRemaining > 0),
  }));

  return {
    participants: ticked,
    round: round + 1,
    activeTurnIndex: 0,
  };
}

export function applyDamageToParticipant(
  participant: EncounterParticipantRecord,
  params: {
    rawDamage: number;
    location: InjuryLocation;
    aimedHead?: boolean;
    halfSp?: boolean;
    armorPiercing?: boolean;
    ignoreArmor?: boolean;
  },
): {
  updated: EncounterParticipantRecord;
  hpDamage: number;
  ablation: number;
} {
  const result = calculateIncomingDamage({
    rawDamage: params.rawDamage,
    armorSp: participant.spCurrent,
    location: params.location,
    aimedHead: params.aimedHead,
    halfSp: params.halfSp,
    armorPiercing: params.armorPiercing,
    ignoreArmor: params.ignoreArmor,
  });

  const updated: EncounterParticipantRecord = {
    ...participant,
    hpCurrent: Math.max(0, participant.hpCurrent - result.finalHpDamage),
    spCurrent: result.nextArmorSp,
  };

  return {
    updated,
    hpDamage: result.finalHpDamage,
    ablation: result.ablation,
  };
}
