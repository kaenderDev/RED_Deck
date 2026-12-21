export interface CompendiumCategorySummary {
  id: string;
  name: string;
  description: string;
  tag: string;
}

export const COMPENDIUM_CATEGORIES: CompendiumCategorySummary[] = [
  {
    id: 'roles',
    name: 'Roles & Habilidades',
    description: 'As 10 Roles de Night City com todas as habilidades e recursos de 2077.',
    tag: '10 Roles',
  },
  {
    id: 'skills',
    name: 'Perícias (Skills)',
    description: 'Todas as perícias organizadas por categoria e custo de evolução.',
    tag: '66 Perícias',
  },
  {
    id: 'weapons',
    name: 'Armas, Munições & Rebuilds',
    description: 'Tabelas de alcance, armaduras SP e armas Power, Smart e Tech.',
    tag: 'Arsenal',
  },
  {
    id: 'cyberware',
    name: 'Cyberware & Neuroport',
    description: 'Implantes por categoria, slots de opção, Neuroport, Mantis Blades e Sandevistan.',
    tag: 'Cromos',
  },
  {
    id: 'netrunning',
    name: 'Netrunning & Quickhacks',
    description: 'Cyberdecks, programas, Black ICE e todos os 11 Quickhacks de Night City.',
    tag: 'A Rede',
  },
  {
    id: 'injuries',
    name: 'Ferimentos Críticos & Trauma',
    description: 'Tabelas de Cabeça e Corpo, estabilização, tratamento e perda/ganho de Humanidade.',
    tag: 'Trauma',
  },
];
