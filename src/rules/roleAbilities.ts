import type { CharacterRoleRecord, RoleName } from '@db/types';
import type { QuickhackTier } from '@data/types';

// --- Solo: Combat Awareness ---
export interface SoloCombatAwarenessAllocation {
  damageDeflection: number; // 2 pts per rank
  fumbleRecovery: boolean; // 4 pts
  initiativeReaction: number; // 1 pt per rank
  precisionAttack: number; // 3 pts per rank
  spotWeakness: number; // 1 pt per rank
  threatDetection: number; // 1 pt per rank
}

export interface SoloCombatAwarenessSummary {
  rank: number;
  pointsSpent: number;
  pointsRemaining: number;
  isValid: boolean;
  allocation: SoloCombatAwarenessAllocation;
  bonuses: {
    damageDeflection: number;
    ignoreFumbles: boolean;
    initiative: number;
    attackCheck: number;
    firstAttackDamage: number;
    perception: number;
  };
}

export const DEFAULT_SOLO_ALLOCATION: SoloCombatAwarenessAllocation = {
  damageDeflection: 0,
  fumbleRecovery: false,
  initiativeReaction: 0,
  precisionAttack: 0,
  spotWeakness: 0,
  threatDetection: 0,
};

export function parseSoloAllocation(details: Record<string, unknown>): SoloCombatAwarenessAllocation {
  const raw = (details.combatAwareness ?? {}) as Partial<SoloCombatAwarenessAllocation>;
  return {
    damageDeflection: Math.max(0, Number(raw.damageDeflection ?? 0) || 0),
    fumbleRecovery: Boolean(raw.fumbleRecovery),
    initiativeReaction: Math.max(0, Number(raw.initiativeReaction ?? 0) || 0),
    precisionAttack: Math.max(0, Number(raw.precisionAttack ?? 0) || 0),
    spotWeakness: Math.max(0, Number(raw.spotWeakness ?? 0) || 0),
    threatDetection: Math.max(0, Number(raw.threatDetection ?? 0) || 0),
  };
}

export function calculateSoloCombatAwareness(
  rank: number,
  allocation: SoloCombatAwarenessAllocation,
): SoloCombatAwarenessSummary {
  const safeRank = Math.max(0, rank);
  const pointsSpent =
    allocation.damageDeflection * 2 +
    (allocation.fumbleRecovery ? 4 : 0) +
    allocation.initiativeReaction +
    allocation.precisionAttack * 3 +
    allocation.spotWeakness +
    allocation.threatDetection;

  const pointsRemaining = safeRank - pointsSpent;

  return {
    rank: safeRank,
    pointsSpent,
    pointsRemaining,
    isValid: pointsRemaining >= 0,
    allocation,
    bonuses: {
      damageDeflection: allocation.damageDeflection,
      ignoreFumbles: allocation.fumbleRecovery,
      initiative: allocation.initiativeReaction,
      attackCheck: allocation.precisionAttack,
      firstAttackDamage: allocation.spotWeakness,
      perception: allocation.threatDetection,
    },
  };
}

// --- Netrunner: Interface (2077) ---
export interface NetrunnerMetrics {
  rank: number;
  netActionsPerTurn: number;
  unlockedQuickhackTiers: QuickhackTier[];
  autoBypassBaseNeuroportFirewall: boolean;
  scannerIsNetAction: boolean;
}

export function getNetrunnerMetrics(rank: number): NetrunnerMetrics {
  const safeRank = Math.max(1, rank);
  let netActionsPerTurn = 2;
  if (safeRank >= 10) netActionsPerTurn = 5;
  else if (safeRank >= 7) netActionsPerTurn = 4;
  else if (safeRank >= 4) netActionsPerTurn = 3;

  const unlockedQuickhackTiers: QuickhackTier[] = ['Simple'];
  if (safeRank >= 2) unlockedQuickhackTiers.push('Standard');
  if (safeRank >= 3) unlockedQuickhackTiers.push('Difficult');
  if (safeRank >= 4) unlockedQuickhackTiers.push('Advanced');

  return {
    rank: safeRank,
    netActionsPerTurn,
    unlockedQuickhackTiers,
    autoBypassBaseNeuroportFirewall: safeRank >= 3,
    scannerIsNetAction: true,
  };
}

// --- Tech: Maker ---
export interface TechMakerAllocation {
  fieldExpertise: number;
  upgradeExpertise: number;
  fabricationExpertise: number;
  inventionExpertise: number;
}

export interface TechMakerSummary {
  rank: number;
  totalBudget: number;
  pointsSpent: number;
  pointsRemaining: number;
  isValid: boolean;
  allocation: TechMakerAllocation;
}

export function parseTechAllocation(details: Record<string, unknown>): TechMakerAllocation {
  const raw = (details.maker ?? {}) as Partial<TechMakerAllocation>;
  return {
    fieldExpertise: Math.max(0, Number(raw.fieldExpertise ?? 0) || 0),
    upgradeExpertise: Math.max(0, Number(raw.upgradeExpertise ?? 0) || 0),
    fabricationExpertise: Math.max(0, Number(raw.fabricationExpertise ?? 0) || 0),
    inventionExpertise: Math.max(0, Number(raw.inventionExpertise ?? 0) || 0),
  };
}

export function calculateTechMaker(rank: number, allocation: TechMakerAllocation): TechMakerSummary {
  const totalBudget = Math.max(0, rank) * 2;
  const pointsSpent =
    allocation.fieldExpertise +
    allocation.upgradeExpertise +
    allocation.fabricationExpertise +
    allocation.inventionExpertise;
  const pointsRemaining = totalBudget - pointsSpent;

  return {
    rank,
    totalBudget,
    pointsSpent,
    pointsRemaining,
    isValid: pointsRemaining >= 0,
    allocation,
  };
}

// --- Medtech: Medicine ---
export interface MedtechMedicineAllocation {
  surgery: number;
  pharmaceuticals: number;
  cryosystem: number;
  unlockedFormulas: string[];
}

export interface MedtechMedicineSummary {
  rank: number;
  totalBudget: number;
  pointsSpent: number;
  pointsRemaining: number;
  surgerySkillLevel: number;
  medicalTechSkillLevel: number;
  isValid: boolean;
  allocation: MedtechMedicineAllocation;
}

export const MEDTECH_PHARMACEUTICALS = [
  'Antibiotic',
  'Rapiddetox',
  'Speedheal',
  'Stim',
  'Surge',
] as const;

export function parseMedtechAllocation(details: Record<string, unknown>): MedtechMedicineAllocation {
  const raw = (details.medicine ?? {}) as Partial<MedtechMedicineAllocation>;
  return {
    surgery: Math.max(0, Number(raw.surgery ?? 0) || 0),
    pharmaceuticals: Math.max(0, Number(raw.pharmaceuticals ?? 0) || 0),
    cryosystem: Math.max(0, Number(raw.cryosystem ?? 0) || 0),
    unlockedFormulas: Array.isArray(raw.unlockedFormulas)
      ? raw.unlockedFormulas.filter((x): x is string => typeof x === 'string')
      : [],
  };
}

export function calculateMedtechMedicine(
  rank: number,
  allocation: MedtechMedicineAllocation,
): MedtechMedicineSummary {
  const totalBudget = Math.max(0, rank);
  const pointsSpent = allocation.surgery + allocation.pharmaceuticals + allocation.cryosystem;
  const pointsRemaining = totalBudget - pointsSpent;

  return {
    rank,
    totalBudget,
    pointsSpent,
    pointsRemaining,
    surgerySkillLevel: allocation.surgery * 2,
    medicalTechSkillLevel: allocation.pharmaceuticals + allocation.cryosystem,
    isValid: pointsRemaining >= 0,
    allocation,
  };
}

// --- 2077 Sourcing & Tier Helpers for Other Roles ---
export function get2077SourcingReach(role: RoleName, rank: number): string | null {
  if (role === 'Fixer') {
    if (rank >= 9) return 'Até Super Luxury (peça por peça)';
    if (rank >= 7) return 'Até Luxury (peça por peça)';
    if (rank >= 4) return 'Até Very Expensive (peça por peça)';
    return 'Até Expensive (peça por peça)';
  }
  if (role === 'Nomad') {
    return 'Todos os Veículos e Upgrades veiculares (peça por peça)';
  }
  if (role === 'Lawman') {
    return rank >= 4
      ? 'Armas, armaduras e equipamentos profissionais Expensive (peça por peça)'
      : 'Desbloqueia sourcing profissional Expensive no Rank 4';
  }
  if (role === 'Exec' || role === 'Media' || role === 'Rockerboy') {
    return rank >= 4
      ? 'Itens Expensive (peça por peça)'
      : 'Desbloqueia sourcing Expensive no Rank 4';
  }
  return null;
}

export interface RoleTierReference {
  title: string;
  items: Array<{ label: string; value: string }>;
}

export function getRoleTierReference(role: RoleName, rank: number): RoleTierReference {
  const sourcing = get2077SourcingReach(role, rank);

  switch (role) {
    case 'Fixer': {
      const haggle =
        rank >= 8 ? '±20% / 1 item grátis em compras grandes' : rank >= 5 ? '±20%' : '±10%';
      const nightMarket =
        rank >= 9
          ? 'Qualquer item até Super Luxury'
          : rank >= 7
            ? 'Até Luxury'
            : rank >= 5
              ? 'Até Very Expensive (1×/mês)'
              : 'Contatos locais / Night Markets convidados';
      return {
        title: 'Operator (2077)',
        items: [
          { label: 'Sourcing 2077', value: sourcing ?? '' },
          { label: 'Barganha (Haggle)', value: haggle },
          { label: 'Night Market', value: nightMarket },
        ],
      };
    }
    case 'Nomad':
      return {
        title: 'Moto (2077)',
        items: [
          { label: 'Bônus de Pilotagem', value: `+${rank} em Land / Sea / Air Vehicle` },
          { label: 'Veículos & Upgrades', value: `${rank} upgrade(s) / veículo(s) do clã` },
          { label: 'Sourcing 2077', value: sourcing ?? '' },
        ],
      };
    case 'Exec': {
      const housing =
        rank >= 10
          ? 'Mansão Corporativa (Beaverville)'
          : rank >= 7
            ? 'Cobertura Corporativa (Penthouse)'
            : 'Corporate Conapt Gratuito';
      const trauma = rank >= 6 ? 'Trauma Team Executive' : 'Trauma Team Silver';
      const teamSlots = rank >= 9 ? 3 : rank >= 5 ? 2 : rank >= 2 ? 1 : 0;
      return {
        title: 'Teamwork (2077)',
        items: [
          { label: 'Moradia Corporativa', value: housing },
          { label: 'Plano Trauma Team', value: trauma },
          { label: 'Subordinados Ativos', value: `${teamSlots} membro(s) de equipe` },
          { label: 'Sourcing 2077', value: sourcing ?? '' },
        ],
      };
    }
    case 'Lawman': {
      const squad =
        rank >= 9
          ? 'Esquadrão MaxTac / C-SWAT (CN 16)'
          : rank >= 5
            ? '4 Policiais Táticos Pesados (CN 14)'
            : '2–4 Patrulheiros Armados (CN 8–10)';
      return {
        title: 'Backup (2077)',
        items: [
          { label: 'Reforço Disponível', value: squad },
          { label: 'Tempo de Chegada', value: '1d6 rodadas após chamado' },
          { label: 'Sourcing 2077', value: sourcing ?? '' },
        ],
      };
    }
    case 'Media': {
      const reach =
        rank >= 8
          ? 'Alcance Global / Megacorps'
          : rank >= 5
            ? 'Toda Night City e região'
            : 'Distrito e redes independentes';
      return {
        title: 'Credibility (2077)',
        items: [
          { label: 'Alcance da Mídia', value: reach },
          { label: 'Rumores Passivos', value: `Credibilidade ${rank} (fontes ativas)` },
          { label: 'Sourcing 2077', value: sourcing ?? '' },
        ],
      };
    }
    case 'Rockerboy': {
      const venue =
        rank >= 8
          ? 'Estádios e turnês internacionais'
          : rank >= 5
            ? 'Grandes clubes e casas de show'
            : 'Clubes locais e shows underground';
      return {
        title: 'Charismatic Impact (2077)',
        items: [
          { label: 'DVs de Influência', value: 'Fã único DV8 · Grupo DV10 · Multidão DV12' },
          { label: 'Porte dos Shows', value: venue },
          { label: 'Sourcing 2077', value: sourcing ?? '' },
        ],
      };
    }
    default:
      return {
        title: role,
        items: sourcing ? [{ label: 'Sourcing 2077', value: sourcing }] : [],
      };
  }
}

const TECH_FIELD_SKILLS = new Set([
  'basic-tech',
  'cybertech',
  'electronics-security-tech',
  'weaponstech',
  'land-vehicle-tech',
  'sea-vehicle-tech',
  'air-vehicle-tech',
]);

const NOMAD_MOTO_SKILLS = new Set([
  'drive-land-vehicle',
  'pilot-sea-vehicle',
  'pilot-air-vehicle',
]);

/**
 * Computes automatic passive skill bonuses granted by active Roles on the character sheet:
 * - Solo: Threat Detection -> +N Perception
 * - Nomad: Moto -> +Rank to Drive Land / Pilot Sea / Pilot Air Vehicle
 * - Tech: Field Expertise -> +FieldExpertise to Tech repair/craft skills
 */
export function getPassiveRoleSkillBonus(
  roles: CharacterRoleRecord[],
  skillId: string,
): { bonus: number; sources: string[] } {
  let bonus = 0;
  const sources: string[] = [];

  for (const role of roles) {
    if (role.roleName === 'Solo' && skillId === 'perception') {
      const solo = calculateSoloCombatAwareness(role.rank, parseSoloAllocation(role.details));
      if (solo.bonuses.perception > 0) {
        bonus += solo.bonuses.perception;
        sources.push(`Threat Detection +${solo.bonuses.perception}`);
      }
    }

    if (role.roleName === 'Nomad' && NOMAD_MOTO_SKILLS.has(skillId)) {
      bonus += role.rank;
      sources.push(`Moto +${role.rank}`);
    }

    if (role.roleName === 'Tech' && TECH_FIELD_SKILLS.has(skillId)) {
      const tech = calculateTechMaker(role.rank, parseTechAllocation(role.details));
      if (tech.allocation.fieldExpertise > 0) {
        bonus += tech.allocation.fieldExpertise;
        sources.push(`Field Expertise +${tech.allocation.fieldExpertise}`);
      }
    }
  }

  return { bonus, sources };
}
