import {
  COMPENDIUM,
  type CyberdeckDefinition,
  type CyberdeckHardwareDefinition,
  type ProgramDefinition,
} from '@data/index';
import type { CharacterCyberwareRecord, CharacterNetrunningRecord } from '@db/types';
import { getNeuroportDefenseSummary } from './cyberware';
import { getNetrunnerMetrics } from './roleAbilities';

export interface CyberdeckSlotSummary {
  deckName: string | null;
  deckBaseSlots: number;
  exDiskHardwareSlots: number;
  programSlotsUsed: number;
  hardwareSlotsUsed: number;
  totalUsedOnDeck: number;
  availableDeckSlots: number;
  availableHardwareSlots: number;
}

export interface NeuroportFloor {
  floor: number;
  kind: 'passwall' | 'black_ice' | 'control_node';
  label: string;
  dv: number | null;
}

export interface NetrunningBoosterBonuses {
  breach: number;
  pathfinder: number;
  cloak: number;
  speed: number;
  armorReduction: number;
  flakActive: boolean;
  shieldActive: boolean;
  hasRangeUpgrade: boolean;
  hasKrashBarrier: boolean;
  hasInsulatedWiring: boolean;
  hasHardenedCircuitry: boolean;
  hasBackupDrive: boolean;
  hasDnaLock: boolean;
}

export interface NetrunningValidationResult {
  allowed: boolean;
  reason?: string;
}

export interface TargetPasswallPlan {
  passwallCount: number;
  passwallDv: number | null;
  autoBypassed: boolean;
  ignoredByDirectConnection: boolean;
  summary: string;
}

export interface NetrunningOverview {
  interfaceRank: number;
  netActionsPerTurn: number;
  directConnectionNetActions: number;
  autoBypassBaseFirewall: boolean;
  quickhackRangeMeters: number;
  netArchRangeMeters: number;
  slots: CyberdeckSlotSummary;
  boosters: NetrunningBoosterBonuses;
  neuroportArchitecture: NeuroportFloor[];
}

const DECK_MAP = new Map(COMPENDIUM.cyberdecks.map((d) => [d.id, d]));
const HARDWARE_MAP = new Map(COMPENDIUM.cyberdeckHardware.map((h) => [h.id, h]));

const QUICKHACK_DURATIONS: Record<string, string> = {
  'qh-impair-movement': '60s (20 rodadas)',
  'qh-sonic-shock': '60s (20 rodadas)',
  'qh-overheat': 'Até apagar (1 Ação)',
  'qh-short-circuit': '60s (20 rodadas)',
  'qh-cyberware-malfunction': '60s (20 rodadas)',
  'qh-lure': 'Próximo turno',
  'qh-slow': '60s (20 rodadas)',
  'qh-synapse-burnout': 'Instantâneo (3d6 dano direto)',
  'qh-puppet': 'Próximo turno',
  'qh-shard-ejection': 'Instantâneo',
  'qh-system-reset': '60s (20 rodadas) ou até sofrer dano',
};

export function getQuickhackDuration(quickhackId: string): string {
  return QUICKHACK_DURATIONS[quickhackId] ?? 'Ver descrição';
}

export function isProgramDerezzed(entry: CharacterNetrunningRecord): boolean {
  return (
    entry.entryType === 'program' &&
    entry.rezMax !== null &&
    entry.rezMax > 0 &&
    (entry.rezCurrent ?? entry.rezMax) <= 0
  );
}

export function calculateActiveBoosters(
  entries: CharacterNetrunningRecord[],
): NetrunningBoosterBonuses {
  let breach = 0;
  let pathfinder = 0;
  let cloak = 0;
  let speed = 0;
  let armorReduction = 0;
  let flakActive = false;
  let shieldActive = false;
  let hasRangeUpgrade = false;
  let hasKrashBarrier = false;
  let hasInsulatedWiring = false;
  let hasHardenedCircuitry = false;
  let hasBackupDrive = false;
  let hasDnaLock = false;

  for (const entry of entries) {
    if (entry.entryType === 'hardware') {
      if (entry.itemId === 'hw-range-upgrade') hasRangeUpgrade = true;
      if (entry.itemId === 'hw-krash-barrier') hasKrashBarrier = true;
      if (entry.itemId === 'hw-insulated-wiring') hasInsulatedWiring = true;
      if (entry.itemId === 'hw-hardened-circuitry') hasHardenedCircuitry = true;
      if (entry.itemId === 'hw-backup-drive') hasBackupDrive = true;
      if (entry.itemId === 'hw-dna-lock') hasDnaLock = true;
      continue;
    }

    if (entry.entryType !== 'program' || !entry.active || isProgramDerezzed(entry)) {
      continue;
    }

    if (entry.itemId === 'prog-worm') breach += 2;
    if (entry.itemId === 'prog-see-ya') pathfinder += 2;
    if (entry.itemId === 'prog-eraser') cloak += 2;
    if (entry.itemId === 'prog-speedygonzalez') speed += 2;
    // Core p. 202: Only 1 Armor program can be active at a time (-4 brain damage)
    if (entry.itemId === 'prog-armor') armorReduction = 4;
    if (entry.itemId === 'prog-flak') flakActive = true;
    if (entry.itemId === 'prog-shield') shieldActive = true;
  }

  return {
    breach,
    pathfinder,
    cloak,
    speed,
    armorReduction,
    flakActive,
    shieldActive,
    hasRangeUpgrade,
    hasKrashBarrier,
    hasInsulatedWiring,
    hasHardenedCircuitry,
    hasBackupDrive,
    hasDnaLock,
  };
}

export function getProgramSlotsRequired(programClass: string | null | undefined): number {
  return programClass === 'Black ICE' ? 2 : 1;
}

export function calculateCyberdeckSlots(
  entries: CharacterNetrunningRecord[],
  cyberware: CharacterCyberwareRecord[],
): CyberdeckSlotSummary {
  const deckEntry = entries.find((e) => e.entryType === 'cyberdeck');
  const deckDef = deckEntry ? DECK_MAP.get(deckEntry.itemId) : undefined;
  const deckBaseSlots = deckDef?.totalSlots ?? 0;

  const neuroport = getNeuroportDefenseSummary(cyberware);
  const exDiskHardwareSlots = neuroport.exDiskCount;

  // Core p. 201: Black ICE takes 2 Option Slots on a Cyberdeck; standard programs take 1 slot
  let programSlotsUsed = 0;
  let hardwareSlotsUsed = 0;
  for (const entry of entries) {
    if (entry.entryType === 'program') {
      programSlotsUsed += getProgramSlotsRequired(entry.tier);
    } else if (entry.entryType === 'hardware') {
      hardwareSlotsUsed += HARDWARE_MAP.get(entry.itemId)?.slotsRequired ?? 1;
    }
  }

  // Ex-Disk hardware-only slots absorb hardware first before consuming main Cyberdeck slots
  const hardwareOverflowOnDeck = Math.max(0, hardwareSlotsUsed - exDiskHardwareSlots);
  const totalUsedOnDeck = programSlotsUsed + hardwareOverflowOnDeck;
  const availableDeckSlots = Math.max(0, deckBaseSlots - totalUsedOnDeck);
  const remainingExDiskSlots = Math.max(0, exDiskHardwareSlots - hardwareSlotsUsed);

  return {
    deckName: deckEntry?.name ?? null,
    deckBaseSlots,
    exDiskHardwareSlots,
    programSlotsUsed,
    hardwareSlotsUsed,
    totalUsedOnDeck,
    availableDeckSlots,
    availableHardwareSlots: availableDeckSlots + remainingExDiskSlots,
  };
}

export function validateCyberdeckChange(
  entries: CharacterNetrunningRecord[],
  cyberware: CharacterCyberwareRecord[],
  nextDeck: CyberdeckDefinition | null,
): NetrunningValidationResult {
  if (!nextDeck) {
    return { allowed: true };
  }
  const slots = calculateCyberdeckSlots(entries, cyberware);
  if (slots.totalUsedOnDeck > nextDeck.totalSlots) {
    return {
      allowed: false,
      reason: `Capacidade insuficiente em ${nextDeck.name} (${nextDeck.totalSlots} slots): você tem ${slots.totalUsedOnDeck} slot(s) ocupados no deck. Remova programas ou hardware antes de trocar.`,
    };
  }
  return { allowed: true };
}

export function validateAddProgram(
  entries: CharacterNetrunningRecord[],
  cyberware: CharacterCyberwareRecord[],
  program: ProgramDefinition,
): NetrunningValidationResult {
  const slots = calculateCyberdeckSlots(entries, cyberware);
  if (slots.deckBaseSlots <= 0) {
    return {
      allowed: false,
      reason: 'Equipe um Cyberdeck antes de instalar programas.',
    };
  }
  const required = getProgramSlotsRequired(program.programClass);
  if (slots.availableDeckSlots < required) {
    return {
      allowed: false,
      reason: `Espaços insuficientes no Cyberdeck para instalar ${program.name} (requer ${required} espaço(s), disponível ${slots.availableDeckSlots}).`,
    };
  }
  return { allowed: true };
}

export function validateAddHardware(
  entries: CharacterNetrunningRecord[],
  cyberware: CharacterCyberwareRecord[],
  hardware: CyberdeckHardwareDefinition,
): NetrunningValidationResult {
  const slots = calculateCyberdeckSlots(entries, cyberware);
  if (slots.deckBaseSlots <= 0) {
    return {
      allowed: false,
      reason: 'Equipe um Cyberdeck antes de instalar hardware.',
    };
  }
  if (slots.availableHardwareSlots < hardware.slotsRequired) {
    return {
      allowed: false,
      reason: `Slots insuficientes para ${hardware.name} (requer ${hardware.slotsRequired}, disponível ${slots.availableHardwareSlots}).`,
    };
  }
  return { allowed: true };
}

/**
 * CEMK Rule Book pp. 26–27 — Target Neuroport Passwall resolution for Quickhacking.
 */
export function getTargetQuickhackPasswalls(params: {
  targetSelfIceCount: number;
  interfaceRank: number;
  directConnection: boolean;
}): TargetPasswallPlan {
  const safeSelfIce = Math.max(0, Math.min(3, Math.floor(params.targetSelfIceCount)));

  if (params.directConnection) {
    return {
      passwallCount: 0,
      passwallDv: null,
      autoBypassed: true,
      ignoredByDirectConnection: true,
      summary: 'Conexão Direta ativa — ignora todos os Passwalls do Neuroport.',
    };
  }

  if (safeSelfIce === 0) {
    if (params.interfaceRank >= 3) {
      return {
        passwallCount: 0,
        passwallDv: 6,
        autoBypassed: true,
        ignoredByDirectConnection: false,
        summary: 'Firewall base (DV6) contornado automaticamente (Interface Rank 3+).',
      };
    }
    return {
      passwallCount: 1,
      passwallDv: 6,
      autoBypassed: false,
      ignoredByDirectConnection: false,
      summary: '1 Passwall de Firewall Base (DV6) — requer Breach.',
    };
  }

  const dv = safeSelfIce === 1 ? 6 : safeSelfIce === 2 ? 8 : 10;
  return {
    passwallCount: safeSelfIce,
    passwallDv: dv,
    autoBypassed: false,
    ignoredByDirectConnection: false,
    summary: `${safeSelfIce}× Passwall de Self-ICE (DV${dv}) — requer Breach em cada andar.`,
  };
}

/**
 * CEMK Rule Book pp. 26–27 — Neuroport NET Architecture:
 * - Floor(s) for Base Firewall (DV6, auto-bypass Interface 3+) when no Self-ICE, or each Self-ICE Passwall (1x DV6, 2x DV8, 3x DV10)
 * - Floor(s) for any Black ICE loaded on a connected Cyberdeck
 * - Final Floor: Control Node (Holophone, DV10)
 */
export function buildNeuroportArchitecture(
  cyberware: CharacterCyberwareRecord[],
  entries: CharacterNetrunningRecord[],
): NeuroportFloor[] {
  const neuroport = getNeuroportDefenseSummary(cyberware);
  if (!neuroport.hasNeuroport) {
    return [];
  }

  const floors: NeuroportFloor[] = [];
  let floorNum = 1;

  const blackIceEntries = entries.filter(
    (e) => e.entryType === 'program' && e.tier === 'Black ICE',
  );

  if (neuroport.selfIceCount === 0) {
    floors.push({
      floor: floorNum,
      kind: 'passwall',
      label: 'Passwall (Firewall Base · auto-bypass Interface 3+)',
      dv: 6,
    });
    floorNum += 1;
  } else {
    for (let i = 0; i < neuroport.selfIceCount; i += 1) {
      floors.push({
        floor: floorNum,
        kind: 'passwall',
        label: `Passwall (Self-ICE #${i + 1})`,
        dv: neuroport.passwallDv ?? 6,
      });
      floorNum += 1;
    }
  }

  for (const ice of blackIceEntries) {
    floors.push({
      floor: floorNum,
      kind: 'black_ice',
      label: `Black ICE: ${ice.name} (via Cyberdeck)`,
      dv: null,
    });
    floorNum += 1;
  }

  floors.push({
    floor: floorNum,
    kind: 'control_node',
    label: 'Control Node — Holophone',
    dv: 10,
  });

  return floors;
}

export function computeNetrunningOverview(params: {
  interfaceRank: number;
  cyberware: CharacterCyberwareRecord[];
  netrunning: CharacterNetrunningRecord[];
}): NetrunningOverview {
  const neuroport = getNeuroportDefenseSummary(params.cyberware);
  const boosters = calculateActiveBoosters(params.netrunning);
  const slots = calculateCyberdeckSlots(params.netrunning, params.cyberware);
  const hasRank = params.interfaceRank > 0;
  const metrics = hasRank ? getNetrunnerMetrics(params.interfaceRank) : null;

  const baseNetActions = metrics?.netActionsPerTurn ?? 0;
  // CEMK p. 27 & p. 35: Direct Connection gives +1 NET Action, and 2+ Ex-Disks give +1 more NET Action
  const directConnectionBonus = hasRank ? 1 + (neuroport.directConnectionBonusNetAction ? 1 : 0) : 0;

  const externalRange = boosters.hasRangeUpgrade ? 8 : 6;
  const quickhackRangeMeters = neuroport.hasCyberdeckPort ? 50 : externalRange;
  const netArchRangeMeters = neuroport.hasCyberdeckPort ? 20 : externalRange;

  return {
    interfaceRank: params.interfaceRank,
    netActionsPerTurn: baseNetActions,
    directConnectionNetActions: baseNetActions + directConnectionBonus,
    autoBypassBaseFirewall: Boolean(metrics?.autoBypassBaseNeuroportFirewall),
    quickhackRangeMeters,
    netArchRangeMeters,
    slots,
    boosters,
    neuroportArchitecture: buildNeuroportArchitecture(params.cyberware, params.netrunning),
  };
}
