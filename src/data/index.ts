import type { Era } from '@rules/index';

export interface CompendiumCategorySummary {
  id: string;
  name: string;
  description: string;
  eraSupport: Era[];
}

/**
 * Placeholder categories for the Compendium shell.
 * Full Core v1.22 and CEMK 2070s datasets are implemented in Issues #4 and #5.
 */
export const COMPENDIUM_CATEGORIES: CompendiumCategorySummary[] = [
  {
    id: 'roles',
    name: 'Roles & Role Abilities',
    description: '10 Roles do livro básico + Role Tweaks da era 2070s.',
    eraSupport: ['2045', '2070s'],
  },
  {
    id: 'skills',
    name: 'Perícias (Skills)',
    description: '66 perícias organizadas por categoria e multiplicador de custo (x1 / x2).',
    eraSupport: ['2045', '2070s'],
  },
  {
    id: 'weapons',
    name: 'Armas, Munições & Rebuilds',
    description: 'Tabelas de DV por distância, armaduras SP e Rebuilds Power, Smart e Tech.',
    eraSupport: ['2045', '2070s'],
  },
  {
    id: 'cyberware',
    name: 'Cyberware & Neuroport',
    description: 'Implantes por categoria, Option Slots, Humanity Loss, Neuroport e Sandevistan.',
    eraSupport: ['2045', '2070s'],
  },
  {
    id: 'netrunning',
    name: 'Netrunning & Quickhacks',
    description: 'Cyberdecks, Programas, Black ICE e os 11 Quickhacks oficiais do CEMK.',
    eraSupport: ['2045', '2070s'],
  },
  {
    id: 'injuries',
    name: 'Ferimentos Críticos & Trauma',
    description: 'Tabelas de Cabeça e Corpo, Quick Fix, Treatment e Humanity Loss & Gain.',
    eraSupport: ['2045', '2070s'],
  },
];
