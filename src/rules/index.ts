export type Era = '2045' | '2070s';

export interface EraMeta {
  id: Era;
  shortLabel: string;
  label: string;
  subtitle: string;
  badge: string;
}

export const ERA_METADATA: Record<Era, EraMeta> = {
  '2045': {
    id: '2045',
    shortLabel: '2045 RED',
    label: '2045 — Time of the Red',
    subtitle: 'Cyberpunk RED Core Rulebook v1.22',
    badge: 'CORE 2045',
  },
  '2070s': {
    id: '2070s',
    shortLabel: '2070s CEMK',
    label: '2070s — Edgerunners',
    subtitle: 'Cyberpunk: Edgerunners Mission Kit (DLC)',
    badge: 'DLC 2070s',
  },
};

export const DEFAULT_ERA: Era = '2045';
