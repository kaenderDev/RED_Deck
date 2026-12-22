import {
  ALL_ROLE_NAMES,
  ALL_STAT_KEYS,
  type CharacterRecord,
  type RoleName,
  type StatKey,
} from './types';

export const CHARACTER_EXPORT_FORMAT = 'red-deck-character' as const;
export const CHARACTER_EXPORT_SCHEMA_VERSION = 1 as const;

export interface CharacterJsonEnvelope {
  format: typeof CHARACTER_EXPORT_FORMAT;
  schemaVersion: typeof CHARACTER_EXPORT_SCHEMA_VERSION;
  exportedAt: string;
  character: CharacterRecord;
}

export type CharacterJsonValidationResult =
  | { valid: true; character: CharacterRecord }
  | { valid: false; error: string };

const VALID_ROLES = new Set<string>(ALL_ROLE_NAMES);
const VALID_ERAS = new Set<string>(['2045', '2070s']);

export function serializeCharacterToJson(character: CharacterRecord): string {
  const envelope: CharacterJsonEnvelope = {
    format: CHARACTER_EXPORT_FORMAT,
    schemaVersion: CHARACTER_EXPORT_SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    character,
  };
  return JSON.stringify(envelope, null, 2);
}

export function parseAndValidateCharacterJson(rawText: string): CharacterJsonValidationResult {
  if (typeof rawText !== 'string' || !rawText.trim()) {
    return { valid: false, error: 'Arquivo JSON vazio ou ilegível.' };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return {
      valid: false,
      error: 'Arquivo JSON inválido: verifique se o arquivo não está corrompido.',
    };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { valid: false, error: 'Estrutura JSON inválida para ficha de personagem.' };
  }

  const root = parsed as Record<string, unknown>;
  if (root.format !== CHARACTER_EXPORT_FORMAT) {
    return {
      valid: false,
      error: 'Formato incompatível: este arquivo não é uma ficha exportada pelo RED_Deck.',
    };
  }

  if (typeof root.schemaVersion !== 'number' || root.schemaVersion > CHARACTER_EXPORT_SCHEMA_VERSION) {
    return {
      valid: false,
      error: 'Versão de schema não suportada nesta versão do RED_Deck.',
    };
  }

  const rawChar = root.character;
  if (!rawChar || typeof rawChar !== 'object' || Array.isArray(rawChar)) {
    return { valid: false, error: 'Dados da ficha ausentes no arquivo JSON.' };
  }

  const c = rawChar as Record<string, unknown>;

  if (typeof c.handle !== 'string' || !c.handle.trim()) {
    return { valid: false, error: 'Ficha inválida: campo obrigatório "handle" ausente.' };
  }

  if (typeof c.era !== 'string' || !VALID_ERAS.has(c.era)) {
    return { valid: false, error: 'Ficha inválida: campo "era" deve ser "2045" ou "2070s".' };
  }

  if (typeof c.primaryRole !== 'string' || !VALID_ROLES.has(c.primaryRole)) {
    return {
      valid: false,
      error: `Ficha inválida: Role principal "${String(c.primaryRole)}" não reconhecida.`,
    };
  }

  if (!c.stats || typeof c.stats !== 'object' || Array.isArray(c.stats)) {
    return { valid: false, error: 'Ficha inválida: bloco de atributos (STATs) ausente.' };
  }

  const statsObj = c.stats as Record<string, unknown>;
  const validatedStats = {} as CharacterRecord['stats'];
  for (const key of ALL_STAT_KEYS) {
    const entry = statsObj[key];
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
      return { valid: false, error: `Ficha inválida: atributo ${key} ausente.` };
    }
    const baseValue = Number((entry as Record<string, unknown>).baseValue);
    const tempModifier = Number((entry as Record<string, unknown>).tempModifier ?? 0);
    if (!Number.isFinite(baseValue) || baseValue < 1 || baseValue > 20) {
      return { valid: false, error: `Ficha inválida: valor inválido para o atributo ${key}.` };
    }
    validatedStats[key as StatKey] = {
      statKey: key,
      baseValue: Math.trunc(baseValue),
      tempModifier: Number.isFinite(tempModifier) ? Math.trunc(tempModifier) : 0,
    };
  }

  const arrayFields = [
    'roles',
    'skills',
    'lifepath',
    'cyberware',
    'items',
    'netrunning',
    'injuries',
    'humanityLog',
  ] as const;

  for (const field of arrayFields) {
    if (c[field] !== undefined && !Array.isArray(c[field])) {
      return {
        valid: false,
        error: `Ficha inválida: o campo "${field}" deve ser uma lista.`,
      };
    }
  }

  const now = new Date().toISOString();
  const normalized: CharacterRecord = {
    id: typeof c.id === 'string' && c.id ? c.id : 'imported',
    campaignId: null,
    handle: c.handle.trim(),
    realName: typeof c.realName === 'string' ? c.realName : '',
    era: c.era as CharacterRecord['era'],
    portraitUrl: typeof c.portraitUrl === 'string' ? c.portraitUrl : '',
    primaryRole: c.primaryRole as RoleName,
    currentHp: Number.isFinite(Number(c.currentHp)) ? Math.max(0, Math.trunc(Number(c.currentHp))) : 35,
    currentLuck: Number.isFinite(Number(c.currentLuck)) ? Math.max(0, Math.trunc(Number(c.currentLuck))) : 5,
    currentHumanity: Number.isFinite(Number(c.currentHumanity)) ? Math.trunc(Number(c.currentHumanity)) : 50,
    maxHumanityModifier: Number.isFinite(Number(c.maxHumanityModifier))
      ? Math.trunc(Number(c.maxHumanityModifier))
      : 0,
    eurobucks: Number.isFinite(Number(c.eurobucks)) ? Math.max(0, Math.trunc(Number(c.eurobucks))) : 0,
    improvementPoints: Number.isFinite(Number(c.improvementPoints))
      ? Math.max(0, Math.trunc(Number(c.improvementPoints)))
      : 0,
    reputation: Number.isFinite(Number(c.reputation)) ? Math.max(0, Math.trunc(Number(c.reputation))) : 0,
    lifestyle: typeof c.lifestyle === 'string' && c.lifestyle ? c.lifestyle : 'Kibble',
    housing: typeof c.housing === 'string' && c.housing ? c.housing : 'Cargo Container',
    notes: typeof c.notes === 'string' ? c.notes : '',
    createdAt: typeof c.createdAt === 'string' ? c.createdAt : now,
    updatedAt: now,
    roles: Array.isArray(c.roles) && c.roles.length > 0
      ? (c.roles as CharacterRecord['roles'])
      : [
          {
            id: 'role-primary',
            characterId: 'imported',
            roleName: c.primaryRole as RoleName,
            rank: 4,
            isPrimary: true,
            details: {},
          },
        ],
    stats: validatedStats,
    skills: Array.isArray(c.skills) ? (c.skills as CharacterRecord['skills']) : [],
    lifepath: Array.isArray(c.lifepath) ? (c.lifepath as CharacterRecord['lifepath']) : [],
    cyberware: Array.isArray(c.cyberware) ? (c.cyberware as CharacterRecord['cyberware']) : [],
    items: Array.isArray(c.items) ? (c.items as CharacterRecord['items']) : [],
    netrunning: Array.isArray(c.netrunning) ? (c.netrunning as CharacterRecord['netrunning']) : [],
    injuries: Array.isArray(c.injuries) ? (c.injuries as CharacterRecord['injuries']) : [],
    humanityLog: Array.isArray(c.humanityLog)
      ? (c.humanityLog as CharacterRecord['humanityLog'])
      : [],
  };

  return { valid: true, character: normalized };
}
