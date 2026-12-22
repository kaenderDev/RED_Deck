import type { RoleDefinition } from '../types';

export const CORE_ROLES: RoleDefinition[] = [
  {
    id: 'role-rockerboy',
    name: 'Rockerboy',
    abilityName: 'Charismatic Impact',
    summary: 'Rebeldes carismáticos, músicos e artistas que influenciam multidões e desafiam megacorporações.',
    abilitySummary:
      'Influencia fãs e multidões para obter favores, acesso VIP, apoio logístico ou provocar revoltas conforme o Rank.',
    edgerunners2077Notes:
      'Em 2077, a partir do Rank 4 consegue adquirir itens Expensive peça por peça mesmo quando indisponíveis.',
    source: 'core',
  },
  {
    id: 'role-solo',
    name: 'Solo',
    abilityName: 'Combat Awareness',
    summary: 'Mercenários, guarda-costas, assassinos e especialistas em combate armado e tático.',
    abilitySummary:
      'Aloca pontos equivalentes ao Rank entre bônus de iniciativa, precisão, dano extra, deflexão de dano, detecção de ameaças e prevenção de falha crítica.',
    source: 'core',
  },
  {
    id: 'role-netrunner',
    name: 'Netrunner',
    abilityName: 'Interface',
    summary: 'Hackers cibernéticos capazes de invadir arquiteturas de Rede, burlar Black ICE e hackear cromos.',
    abilitySummary:
      'Determina o número de NET Actions por turno e é usado em todos os testes na Rede (Jack In, Breach, Scanner, Control, Zap e Quickhacks).',
    edgerunners2077Notes:
      'Em 2077, desbloqueia Quickhacks por Rank (Simple R1, Standard R2, Difficult R3, Advanced R4), usa Scanner como NET Action e burla automaticamente o firewall base de Neuroports no Rank 3+.',
    source: 'core',
  },
  {
    id: 'role-tech',
    name: 'Tech',
    abilityName: 'Maker',
    summary: 'Engenheiros, mecânicos e inventores de rua que consertam, melhoram e criam equipamentos únicos.',
    abilitySummary:
      'Distribui ranks entre Field Expertise (reparo/testes técnicos), Upgrade (melhorar itens), Fabrication (fabricar) e Invention (criar projetos novos).',
    source: 'core',
  },
  {
    id: 'role-medtech',
    name: 'Medtech',
    abilityName: 'Medicine',
    summary: 'Ripperdocs, paramédicos de combate e cirurgiões que mantêm o grupo vivo e instalam cyberware.',
    abilitySummary:
      'Distribui ranks entre Surgery (única perícia capaz de cirurgias críticas), Pharmaceuticals (sintetizar fármacos médicos) e Medical Tech (criotecnologia).',
    source: 'core',
  },
  {
    id: 'role-media',
    name: 'Media',
    abilityName: 'Credibility',
    summary: 'Jornalistas investigativos, streamers e caçadores de verdade que expõem escândalos corporativos.',
    abilitySummary:
      'Aumenta alcance das publicações, acesso a rumores passivos de fontes e probabilidade de a população acreditar nas suas matérias.',
    edgerunners2077Notes:
      'Em 2077, a partir do Rank 4 consegue adquirir itens Expensive peça por peça mesmo quando indisponíveis.',
    source: 'core',
  },
  {
    id: 'role-exec',
    name: 'Exec',
    abilityName: 'Teamwork',
    summary: 'Executivos corporativos com recursos financeiros, moradia corporativa e equipe dedicada.',
    abilitySummary:
      'Garante moradia corporativa gratuita, plano Trauma Team e subordinados fiéis (Motorista, Guarda-Costas, Técnico, Netrunner ou Agente).',
    edgerunners2077Notes:
      'Em 2077, a partir do Rank 4 consegue adquirir itens Expensive peça por peça mesmo quando indisponíveis.',
    source: 'core',
  },
  {
    id: 'role-lawman',
    name: 'Lawman',
    abilityName: 'Backup',
    summary: 'Policiais da NCPD, seguranças táticos e agentes da lei patrulhando as zonas de combate.',
    abilitySummary:
      'Permite chamar reforços armados em situações de risco com poder de fogo e tempo de resposta escalando conforme o Rank.',
    edgerunners2077Notes:
      'Em 2077, a partir do Rank 4 consegue adquirir equipamentos profissionais Expensive (armas, armaduras e gear) peça por peça.',
    source: 'core',
  },
  {
    id: 'role-fixer',
    name: 'Fixer',
    abilityName: 'Operator',
    summary: 'Negociadores, intermediários e mestres do mercado negro que conseguem qualquer item ou contato.',
    abilitySummary:
      'Concede descontos e barganha (Haggle), acesso a contatos locais, organização de Night Markets e aquisição de itens raros.',
    edgerunners2077Notes:
      'Em 2077, consegue adquirir itens peça por peça mesmo fora de estoque: Expensive (Rank 1), Very Expensive (Rank 4), Luxury (Rank 7) e Super Luxury (Rank 9).',
    source: 'core',
  },
  {
    id: 'role-nomad',
    name: 'Nomad',
    abilityName: 'Moto',
    summary: 'Pilotos, contrabandistas e guerreiros das estradas ligados aos clãs nômades.',
    abilitySummary:
      'Soma o Rank em testes de pilotagem (terra, ar e mar) e garante acesso a veículos da família e upgrades exclusivos.',
    edgerunners2077Notes:
      'Em 2077, já a partir do Rank 1 consegue adquirir todos os veículos e upgrades veiculares peça por peça.',
    source: 'core',
  },
];
