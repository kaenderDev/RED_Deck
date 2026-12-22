export type Era = '2045' | '2070s';

export const DEFAULT_ERA: Era = '2070s';

export const SETTING_INFO = {
  era: DEFAULT_ERA,
  yearLabel: 'Night City · 2077',
  subtitle: 'Cyberpunk RED · Edgerunners 2077',
} as const;

export * from './stats';
export * from './derived';
export * from './creation';
export * from './progression';
export * from './roleAbilities';
export * from './dice';
export * from './combat';
export * from './cyberware';
export * from './netrunning';
export * from './weapons2077';
export * from './encounter';
