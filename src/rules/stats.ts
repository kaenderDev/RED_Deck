export const STAT_KEYS = [
  'INT',
  'REF',
  'DEX',
  'TECH',
  'COOL',
  'WILL',
  'LUCK',
  'MOVE',
  'BODY',
  'EMP',
] as const;

export type StatKey = (typeof STAT_KEYS)[number];

export interface StatDefinition {
  key: StatKey;
  name: string;
  shortName: string;
  description: string;
}

export const STAT_DEFINITIONS: Record<StatKey, StatDefinition> = {
  INT: {
    key: 'INT',
    name: 'Inteligência',
    shortName: 'INT',
    description: 'Raciocínio, percepção, conhecimento técnico e capacidade analítica.',
  },
  REF: {
    key: 'REF',
    name: 'Reflexos',
    shortName: 'REF',
    description: 'Tempo de reação, mira com armas à distância e pilotagem.',
  },
  DEX: {
    key: 'DEX',
    name: 'Destreza',
    shortName: 'DEX',
    description: 'Agilidade corporal, evasão, luta corporal e combate corpo a corpo.',
  },
  TECH: {
    key: 'TECH',
    name: 'Técnica',
    shortName: 'TECH',
    description: 'Manipulação de ferramentas, eletrônica, cybertech e medicina.',
  },
  COOL: {
    key: 'COOL',
    name: 'Autocontrole',
    shortName: 'COOL',
    description: 'Presença, estilo, persuasão, liderança e sangue-frio sob pressão.',
  },
  WILL: {
    key: 'WILL',
    name: 'Vontade',
    shortName: 'WILL',
    description: 'Determinação mental, coragem, resistência a dor e a invasões mentais.',
  },
  LUCK: {
    key: 'LUCK',
    name: 'Sorte',
    shortName: 'LUCK',
    description: 'Reserva de pontos gastos para somar +1 por ponto em qualquer teste.',
  },
  MOVE: {
    key: 'MOVE',
    name: 'Movimento',
    shortName: 'MOVE',
    description: 'Velocidade de deslocamento em combate (quadrados por turno).',
  },
  BODY: {
    key: 'BODY',
    name: 'Corpo',
    shortName: 'BODY',
    description: 'Força física bruta, vigor, cálculo de HP e Teste de Morte (Death Save).',
  },
  EMP: {
    key: 'EMP',
    name: 'Empatia',
    shortName: 'EMP',
    description: 'Conexão humana, leitura social e base para a Humanidade.',
  },
};

export interface StatValue {
  baseValue: number;
  tempModifier?: number;
}

export type StatBlock = Record<StatKey, StatValue>;

export const CREATION_STAT_MIN = 2;
export const CREATION_STAT_MAX = 8;
export const COMPLETE_PACKAGE_STAT_BUDGET = 62;

export interface StatDistributionValidation {
  total: number;
  budget: number;
  remaining: number;
  outOfRange: StatKey[];
  isValid: boolean;
}

export function getEffectiveStat(stat: StatValue, minimum = 0): number {
  return Math.max(minimum, stat.baseValue + (stat.tempModifier ?? 0));
}

export function validateCompletePackageStats(
  stats: Record<StatKey, number>,
  budget = COMPLETE_PACKAGE_STAT_BUDGET,
): StatDistributionValidation {
  let total = 0;
  const outOfRange: StatKey[] = [];

  for (const key of STAT_KEYS) {
    const value = stats[key];
    total += value;
    if (!Number.isInteger(value) || value < CREATION_STAT_MIN || value > CREATION_STAT_MAX) {
      outOfRange.push(key);
    }
  }

  const remaining = budget - total;
  return {
    total,
    budget,
    remaining,
    outOfRange,
    isValid: outOfRange.length === 0 && remaining === 0,
  };
}
