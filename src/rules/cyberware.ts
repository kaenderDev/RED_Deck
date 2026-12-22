import type { CyberwareDefinition } from '@data/types';
import type { CharacterCyberwareRecord } from '@db/types';

export interface SlotPoolStatus {
  pool: 'neuralware' | 'cyberoptics' | 'cyberaudio' | 'cyberlimb';
  label: string;
  provided: number;
  used: number;
  available: number;
}

export interface CyberwareInstallValidation {
  allowed: boolean;
  reason?: string;
}

const SPEEDWARE_IDS = new Set([
  'cw-kerenzikov',
  'cw-sandevistan',
  'cemk-experimental-sandevistan',
]);

function rollD6(rng: () => number): number {
  return Math.min(6, Math.max(1, Math.floor(rng() * 6) + 1));
}

/**
 * Rolls Humanity Loss from standard Cyberpunk RED dice expressions:
 * '0', '1d6/2', '1d6', '2d6', '3d6', '4d6'.
 */
export function rollHumanityDice(formula: string, rng: () => number = Math.random): number {
  const clean = formula.trim().toLowerCase();
  if (clean === '0' || clean === '') {
    return 0;
  }
  if (clean === '1d6/2') {
    return Math.ceil(rollD6(rng) / 2);
  }
  const match = clean.match(/^(\d+)d6$/);
  if (!match) {
    return 0;
  }
  const count = Math.max(1, Number(match[1]));
  let total = 0;
  for (let i = 0; i < count; i += 1) {
    total += rollD6(rng);
  }
  return total;
}

export function getCyberwareSlotPools(installed: CharacterCyberwareRecord[]): SlotPoolStatus[] {
  const active = installed.filter((c) => c.installed);

  const calc = (
    pool: SlotPoolStatus['pool'],
    label: string,
    matcher: (c: CharacterCyberwareRecord) => boolean,
  ): SlotPoolStatus => {
    let provided = 0;
    let used = 0;
    for (const item of active) {
      if (matcher(item)) {
        provided += item.optionSlotsProvided;
        used += item.optionSlotsUsed;
      }
    }
    return { pool, label, provided, used, available: provided - used };
  };

  return [
    calc(
      'neuralware',
      'Neuralware (Neuroport)',
      (c) =>
        c.category === 'neuralware' ||
        c.itemId === 'cemk-experimental-sandevistan',
    ),
    calc('cyberoptics', 'Cyberoptics', (c) => c.category === 'cyberoptics'),
    calc('cyberaudio', 'Cyberaudio', (c) => c.category === 'cyberaudio'),
    calc(
      'cyberlimb',
      'Cyberlimbs',
      (c) =>
        c.category === 'cyberlimb' ||
        c.itemId === 'cemk-projectile-launch-system',
    ),
  ];
}

function getTargetSlotPool(def: CyberwareDefinition): SlotPoolStatus['pool'] | null {
  if (def.optionSlotsUsed <= 0) return null;
  if (def.id === 'cemk-experimental-sandevistan' || def.category === 'neuralware') {
    return 'neuralware';
  }
  if (def.id === 'cemk-projectile-launch-system' || def.category === 'cyberlimb') {
    return 'cyberlimb';
  }
  if (def.category === 'cyberoptics') return 'cyberoptics';
  if (def.category === 'cyberaudio') return 'cyberaudio';
  return null;
}

export function validateCyberwareInstallation(
  installed: CharacterCyberwareRecord[],
  candidate: CyberwareDefinition,
): CyberwareInstallValidation {
  const active = installed.filter((c) => c.installed);
  const hasNeuroportOrLink = active.some(
    (c) => c.itemId === 'cemk-neuroport' || c.itemId === 'cw-neural-link',
  );

  // 2077 rule: non-fashionware cyberware requires a Neuroport (except Neuroport itself / Neural Link)
  if (
    candidate.category !== 'fashionware' &&
    candidate.id !== 'cemk-neuroport' &&
    candidate.id !== 'cw-neural-link' &&
    !hasNeuroportOrLink
  ) {
    return {
      allowed: false,
      reason: 'Em 2077, é obrigatório ter um Neuroport instalado antes de instalar este cyberware.',
    };
  }

  // Only 1 Neuroport allowed
  if (candidate.id === 'cemk-neuroport' && active.some((c) => c.itemId === 'cemk-neuroport')) {
    return { allowed: false, reason: 'O personagem já possui um Neuroport instalado.' };
  }

  // Only 1 Neuroport Cyberdeck Port allowed
  if (
    candidate.id === 'cemk-neuroport-cyberdeck-port' &&
    active.some((c) => c.itemId === 'cemk-neuroport-cyberdeck-port')
  ) {
    return {
      allowed: false,
      reason: 'Apenas 1 Neuroport Cyberdeck Port pode ser instalado.',
    };
  }

  // Ex-Disk requires Neuroport Cyberdeck Port
  if (
    candidate.id === 'cemk-ex-disk' &&
    !active.some((c) => c.itemId === 'cemk-neuroport-cyberdeck-port')
  ) {
    return {
      allowed: false,
      reason: 'Ex-Disk requer um Neuroport Cyberdeck Port instalado.',
    };
  }

  // Self-ICE max 3 installations
  if (candidate.id === 'cemk-self-ice') {
    const selfIceCount = active.filter((c) => c.itemId === 'cemk-self-ice').length;
    if (selfIceCount >= 3) {
      return {
        allowed: false,
        reason: 'Limite máximo atingido: você pode instalar no máximo 3× Self-ICE.',
      };
    }
  }

  // Speedware limit: max 1 piece of Speedware at a time
  if (SPEEDWARE_IDS.has(candidate.id) && active.some((c) => SPEEDWARE_IDS.has(c.itemId))) {
    return {
      allowed: false,
      reason: 'Apenas 1 peça de Speedware pode ser instalada por vez.',
    };
  }

  // Option Slots check
  const poolKey = getTargetSlotPool(candidate);
  if (poolKey) {
    const pools = getCyberwareSlotPools(active);
    const pool = pools.find((p) => p.pool === poolKey);
    if (!pool || pool.provided === 0) {
      return {
        allowed: false,
        reason: `Requer base instalada para ${pool?.label ?? poolKey} (${candidate.requires ?? 'slot base'}).`,
      };
    }
    if (pool.available < candidate.optionSlotsUsed) {
      return {
        allowed: false,
        reason: `Slots insuficientes em ${pool.label}: precisa de ${candidate.optionSlotsUsed}, disponível ${pool.available}.`,
      };
    }
  }

  return { allowed: true };
}

export interface NeuroportDefenseSummary {
  hasNeuroport: boolean;
  hasCyberdeckPort: boolean;
  selfIceCount: number;
  passwallDv: number | null;
  exDiskCount: number;
  quickhackRangeMeters: number;
  directConnectionBonusNetAction: boolean;
}

export function getNeuroportDefenseSummary(
  installed: CharacterCyberwareRecord[],
): NeuroportDefenseSummary {
  const active = installed.filter((c) => c.installed);
  const hasNeuroport = active.some((c) => c.itemId === 'cemk-neuroport');
  const hasCyberdeckPort = active.some((c) => c.itemId === 'cemk-neuroport-cyberdeck-port');
  const selfIceCount = Math.min(3, active.filter((c) => c.itemId === 'cemk-self-ice').length);
  const exDiskCount = active.filter((c) => c.itemId === 'cemk-ex-disk').length;

  const passwallDv =
    selfIceCount === 0 ? null : selfIceCount === 1 ? 6 : selfIceCount === 2 ? 8 : 10;

  return {
    hasNeuroport,
    hasCyberdeckPort,
    selfIceCount,
    passwallDv,
    exDiskCount,
    quickhackRangeMeters: hasCyberdeckPort ? 50 : 6,
    directConnectionBonusNetAction: exDiskCount >= 2,
  };
}

export interface SandevistanActivationResult {
  humanityLost: number;
  nextHumanity: number;
  directHpDamage: number;
  enteredExtremeCyberpsychosis: boolean;
}

/**
 * CEMK Rule Book p. 34 — David's Experimental Sandevistan:
 * - Activating costs 2d6 Humanity Loss.
 * - If activated while at negative Humanity, user also takes direct HP damage equal to HL (bypasses armor).
 */
export function resolveExperimentalSandevistanActivation(params: {
  currentHumanity: number;
  rng?: () => number;
}): SandevistanActivationResult {
  const humanityLost = rollHumanityDice('2d6', params.rng);
  const wasNegative = params.currentHumanity < 0;
  const nextHumanity = params.currentHumanity - humanityLost;
  const directHpDamage = wasNegative ? humanityLost : 0;

  return {
    humanityLost,
    nextHumanity,
    directHpDamage,
    enteredExtremeCyberpsychosis: nextHumanity < 0,
  };
}

export interface HumanityPresetEvent {
  id: string;
  label: string;
  dice: '1d6' | '2d6' | '3d6';
  direction: 'loss' | 'gain';
  sourceType: 'incident_loss' | 'incident_gain' | 'environment_loss' | 'environment_gain';
}

export const HUMANITY_2077_PRESETS: HumanityPresetEvent[] = [
  {
    id: 'loss-kibble',
    label: 'Mês em estilo Kibble / Cube Hotel / Trabalho Corporativo',
    dice: '1d6',
    direction: 'loss',
    sourceType: 'environment_loss',
  },
  {
    id: 'loss-trauma-1d6',
    label: 'Incidente Traumático Menor (roubo, ameaça, tortura)',
    dice: '1d6',
    direction: 'loss',
    sourceType: 'incident_loss',
  },
  {
    id: 'loss-trauma-2d6',
    label: 'Trauma Grave (matar 1ª vez, ente querido morreu, Mortalmente Ferido)',
    dice: '2d6',
    direction: 'loss',
    sourceType: 'incident_loss',
  },
  {
    id: 'loss-trauma-3d6',
    label: 'Trauma Extremo (zona de guerra, morte violenta de pessoa amada)',
    dice: '3d6',
    direction: 'loss',
    sourceType: 'incident_loss',
  },
  {
    id: 'gain-friends',
    label: 'Vínculo Mensal (amigo verdadeiro, família ou semana de descanso)',
    dice: '1d6',
    direction: 'gain',
    sourceType: 'environment_gain',
  },
  {
    id: 'gain-victory',
    label: 'Vitória Simbólica / Salvar uma Vida / Noite com a Crew (1.000 eb)',
    dice: '2d6',
    direction: 'gain',
    sourceType: 'incident_gain',
  },
  {
    id: 'gain-fresh-food',
    label: 'Mês com Fresh Food ou Moradia Corporate Conapt+',
    dice: '2d6',
    direction: 'gain',
    sourceType: 'environment_gain',
  },
  {
    id: 'gain-life-affirming',
    label: 'Grande Evento de Vida / Realização de um Sonho',
    dice: '3d6',
    direction: 'gain',
    sourceType: 'incident_gain',
  },
];
