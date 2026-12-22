import { COMPENDIUM } from '@data/index';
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
  hasRangeUpgrade: boolean;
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

export function calculateActiveBoosters(
  entries: CharacterNetrunningRecord[],
): NetrunningBoosterBonuses {
  let breach = 0;
  let pathfinder = 0;
  let cloak = 0;
  let speed = 0;
  let hasRangeUpgrade = false;

  for (const entry of entries) {
    if (entry.entryType === 'hardware' && entry.itemId === 'hw-range-upgrade') {
      hasRangeUpgrade = true;
    }
    if (entry.entryType !== 'program' || !entry.active) continue;
    if (entry.itemId === 'prog-worm') breach += 2;
    if (entry.itemId === 'prog-see-ya') pathfinder += 2;
    if (entry.itemId === 'prog-eraser') cloak += 2;
    if (entry.itemId === 'prog-speedygonzalez') speed += 2;
  }

  return { breach, pathfinder, cloak, speed, hasRangeUpgrade };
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

  const programSlotsUsed = entries.filter((e) => e.entryType === 'program').length;
  let hardwareSlotsUsed = 0;
  for (const entry of entries) {
    if (entry.entryType === 'hardware') {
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

/**
 * CEMK Rule Book pp. 26–27 — Neuroport NET Architecture:
 * - Floor(s) for each Self-ICE Passwall (1x DV6, 2x DV8, 3x DV10)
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

  for (let i = 0; i < neuroport.selfIceCount; i += 1) {
    floors.push({
      floor: floorNum,
      kind: 'passwall',
      label: `Passwall (Self-ICE #${i + 1})`,
      dv: neuroport.passwallDv ?? 6,
    });
    floorNum += 1;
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
