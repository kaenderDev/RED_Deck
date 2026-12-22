import type { QuickhackDefinition } from '../types';

/** Official CEMK Rule Book p. 39 Quickhacking Reference (all 11 Quickhacks) */
export const EDGERUNNERS_QUICKHACKS: QuickhackDefinition[] = [
  // Simple (DV6 — Interface Rank 1+)
  {
    id: 'qh-impair-movement',
    name: 'Impair Movement',
    tier: 'Simple',
    dv: 6,
    requiredInterfaceRank: 1,
    effect:
      'Reduz o MOVE do alvo em 1 por 60 segundos (20 rodadas). Se reduzido a 0, o alvo não pode usar Move Action.',
    source: 'edgerunners',
  },
  {
    id: 'qh-sonic-shock',
    name: 'Sonic Shock',
    tier: 'Simple',
    dv: 6,
    requiredInterfaceRank: 1,
    effect:
      'Causa o efeito do Ferimento Crítico Damaged Ear (sem dano bônus) por 60 segundos (20 rodadas).',
    source: 'edgerunners',
  },

  // Standard (DV8 — Interface Rank 2+)
  {
    id: 'qh-overheat',
    name: 'Overheat',
    tier: 'Standard',
    dv: 8,
    requiredInterfaceRank: 2,
    effect:
      'Incendeia o alvo: sofre 4 pontos de dano direto no HP ao fim de cada turno (ignora e não desgasta armadura) até gastar uma Ação para apagar o fogo.',
    source: 'edgerunners',
  },
  {
    id: 'qh-short-circuit',
    name: 'Short Circuit',
    tier: 'Standard',
    dv: 8,
    requiredInterfaceRank: 2,
    effect:
      'Desativa até 3 peças de cyberware escolhidas pelo GM (exceto Cyberarm, Cyberleg, Cybereye, Cyberaudio, Neuroport e Cyberdeck Port) por 60 segundos (20 rodadas).',
    source: 'edgerunners',
  },

  // Difficult (DV10 — Interface Rank 3+)
  {
    id: 'qh-cyberware-malfunction',
    name: 'Cyberware Malfunction',
    tier: 'Difficult',
    dv: 10,
    requiredInterfaceRank: 3,
    effect:
      'O Netrunner escolhe 1 peça de cyberware (exceto Neuroport/Cyberdeck Port) para ficar inoperante por 60s. Cyberlimbs ficam inoperantes como se desmembrados.',
    source: 'edgerunners',
  },
  {
    id: 'qh-lure',
    name: 'Lure',
    tier: 'Difficult',
    dv: 10,
    requiredInterfaceRank: 3,
    effect:
      'No início do próximo turno, o alvo (desavisado da invasão) faz uma Move Action controlada pelo Netrunner sem perceber que foi hackeado (não entra em perigo físico óbvio).',
    source: 'edgerunners',
  },
  {
    id: 'qh-slow',
    name: 'Slow',
    tier: 'Difficult',
    dv: 10,
    requiredInterfaceRank: 3,
    effect:
      'Reduz o MOVE do alvo em 1d6 por 60 segundos (20 rodadas). Se chegar a 0, o alvo não pode usar Move Action.',
    source: 'edgerunners',
  },
  {
    id: 'qh-synapse-burnout',
    name: 'Synapse Burnout',
    tier: 'Difficult',
    dv: 10,
    requiredInterfaceRank: 3,
    effect: 'Causa 3d6 de dano direto no HP do alvo, ignorando armadura e sem causar ablação de SP.',
    source: 'edgerunners',
  },

  // Advanced (DV12 — Interface Rank 4+)
  {
    id: 'qh-puppet',
    name: 'Puppet',
    tier: 'Advanced',
    dv: 12,
    requiredInterfaceRank: 4,
    effect:
      'O Netrunner controla totalmente a Ação e Move Action do alvo no próximo turno usando os STATs e Perícias do alvo.',
    source: 'edgerunners',
  },
  {
    id: 'qh-shard-ejection',
    name: 'Shard Ejection',
    tier: 'Advanced',
    dv: 12,
    requiredInterfaceRank: 4,
    effect:
      'Ejeta à força 1 peça de Chipware/Shard do alvo para um quadrado adjacente (não funciona se houver cobertura/trava no slot).',
    source: 'edgerunners',
  },
  {
    id: 'qh-system-reset',
    name: 'System Reset',
    tier: 'Advanced',
    dv: 12,
    requiredInterfaceRank: 4,
    effect:
      'O alvo cai inconsciente (Prone) por 60 segundos (20 rodadas) ou até ser acordado por dano.',
    source: 'edgerunners',
  },
];
