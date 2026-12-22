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

const CHIPWARE_IDS = new Set([
  'cw-pain-editor',
  'cw-olfactory-boost',
  'cw-tactile-boost',
  'cw-skill-chip',
]);

const TWO_CYBERLEG_REQUIRED_IDS = new Set([
  'cw-jump-booster',
  'cw-skate-foot',
  'cw-grip-foot',
]);

const ONE_CYBERLEG_REQUIRED_IDS = new Set(['cw-talon-foot']);

const SUBDERMAL_ARMOR_IDS = new Set(['cw-skinweave', 'cw-subdermal-armor']);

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
    calc(
      'cyberoptics',
      'Cyberoptics (Óptica)',
      (c) => c.category === 'cyberoptics' || c.itemId === 'cw-multioptic-mount',
    ),
    calc(
      'cyberaudio',
      'Cyberaudio (Áudio)',
      (c) => c.category === 'cyberaudio' || c.itemId === 'cw-sensory-array',
    ),
    calc(
      'cyberlimb',
      'Cyberlimbs (Membros)',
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
  options?: { baseBody?: number },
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
      reason: 'É obrigatório ter um Neuroport ou Neural Link instalado antes deste implante.',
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
      reason: 'Apenas 1 Porta de Cyberdeck do Neuroport pode ser instalada.',
    };
  }

  // Ex-Disk requires Neuroport Cyberdeck Port
  if (
    candidate.id === 'cemk-ex-disk' &&
    !active.some((c) => c.itemId === 'cemk-neuroport-cyberdeck-port')
  ) {
    return {
      allowed: false,
      reason: 'Ex-Disk requer uma Porta de Cyberdeck do Neuroport instalada.',
    };
  }

  // Self-ICE max 3 installations
  if (candidate.id === 'cemk-self-ice') {
    const selfIceCount = active.filter((c) => c.itemId === 'cemk-self-ice').length;
    if (selfIceCount >= 3) {
      return {
        allowed: false,
        reason: 'Limite máximo atingido: no máximo 3× Self-ICE podem ser instalados.',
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

  // Chipware requires Chipware Socket (or Neuroport Shard Sockets in 2077)
  if (CHIPWARE_IDS.has(candidate.id)) {
    const hasSocket = active.some(
      (c) => c.itemId === 'cw-chipware-socket' || c.itemId === 'cemk-neuroport',
    );
    if (!hasSocket) {
      return {
        allowed: false,
        reason: 'Chipware requer Chipware Socket ou Neuroport (Shard Socket) instalado.',
      };
    }
  }

  // Skinweave & Subdermal Armor are mutually exclusive (Core p. 363)
  if (SUBDERMAL_ARMOR_IDS.has(candidate.id) && active.some((c) => SUBDERMAL_ARMOR_IDS.has(c.itemId))) {
    return {
      allowed: false,
      reason: 'Skinweave e Subdermal Armor não podem ser instalados simultaneamente.',
    };
  }

  // Grafted Muscle & Bone Lace: max 2 installations (Core p. 362)
  const graftedCount = active.filter((c) => c.itemId === 'cw-grafted-muscle-bone-lace').length;
  if (candidate.id === 'cw-grafted-muscle-bone-lace' && graftedCount >= 2) {
    return {
      allowed: false,
      reason: 'Limite máximo atingido: Grafted Muscle & Bone Lace pode ser instalado até 2×.',
    };
  }

  // Linear Frame Sigma requires BODY >= 6 + 1x Grafted Muscle & Bone Lace
  if (candidate.id === 'cw-linear-frame-sigma') {
    if (graftedCount < 1) {
      return {
        allowed: false,
        reason: 'Linear Frame Σ requer pelo menos 1× Grafted Muscle & Bone Lace instalado.',
      };
    }
    if (options?.baseBody !== undefined && options.baseBody < 6) {
      return {
        allowed: false,
        reason: 'Linear Frame Σ requer CORPO (BODY) base mínimo 6.',
      };
    }
  }

  // Linear Frame Beta requires BODY >= 8 + 2x Grafted Muscle & Bone Lace
  if (candidate.id === 'cw-linear-frame-beta') {
    if (graftedCount < 2) {
      return {
        allowed: false,
        reason: 'Linear Frame β requer 2× Grafted Muscle & Bone Lace instalados.',
      };
    }
    if (options?.baseBody !== undefined && options.baseBody < 8) {
      return {
        allowed: false,
        reason: 'Linear Frame β requer CORPO (BODY) base mínimo 8.',
      };
    }
  }

  // Sensory Array requires Cyberaudio Suite
  if (
    candidate.id === 'cw-sensory-array' &&
    !active.some((c) => c.itemId === 'cw-cyberaudio-suite')
  ) {
    return {
      allowed: false,
      reason: 'Sensory Array requer Cyberaudio Suite instalada.',
    };
  }

  // Cyberleg specific options
  const cyberlegCount = active.filter((c) => c.itemId === 'cw-cyberleg').length;
  if (TWO_CYBERLEG_REQUIRED_IDS.has(candidate.id) && cyberlegCount < 2) {
    return {
      allowed: false,
      reason: `${candidate.name} requer 2 Cyberlegs instaladas.`,
    };
  }
  if (ONE_CYBERLEG_REQUIRED_IDS.has(candidate.id) && cyberlegCount < 1) {
    return {
      allowed: false,
      reason: `${candidate.name} requer pelo menos 1 Cyberleg instalada.`,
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
        reason: `Espaços insuficientes em ${pool.label}: precisa de ${candidate.optionSlotsUsed}, disponível ${pool.available}.`,
      };
    }
  }

  return { allowed: true };
}

export function getCyberwareInitiativeBonus(installed: CharacterCyberwareRecord[]): number {
  const active = installed.filter((c) => c.installed);
  return active.some((c) => c.itemId === 'cw-kerenzikov') ? 2 : 0;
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
