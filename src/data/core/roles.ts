import type { RoleDefinition } from '../types';

export const CORE_ROLES: RoleDefinition[] = [
  {
    id: 'role-rockerboy',
    name: 'Rockerboy',
    abilityName: 'Charismatic Impact',
    summary: 'Rebeldes carismáticos, músicos e artistas que influenciam multidões e desafiam megacorporações.',
    abilitySummary:
      'Influencia fãs e multidões para obter favores, acesso VIP, apoio logístico ou provocar revoltas conforme o Rank.',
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
    source: 'core',
  },
  {
    id: 'role-exec',
    name: 'Exec',
    abilityName: 'Teamwork',
    summary: 'Executivos corporativos com recursos financeiros, moradia corporativa e equipe dedicada.',
    abilitySummary:
      'Garante moradia corporativa gratuita, plano Trauma Team e subordinados fiéis (Motorista, Guarda-Costas, Técnico, Netrunner ou Agente).',
    source: 'core',
  },
  {
    id: 'role-lawman',
    name: 'Lawman',
    abilityName: 'Backup',
    summary: 'Policiais da NCPD, seguranças táticos e agentes da lei patrulhando as zonas de combate.',
    abilitySummary:
      'Permite chamar reforços armados em situações de risco com poder de fogo e tempo de resposta escalando conforme o Rank.',
    source: 'core',
  },
  {
    id: 'role-fixer',
    name: 'Fixer',
    abilityName: 'Operator',
    summary: 'Negociadores, intermediários e mestres do mercado negro que conseguem qualquer item ou contato.',
    abilitySummary:
      'Concede descontos e barganha (Haggle), acesso a contatos locais, organização de Night Markets e aquisição de itens raros.',
    source: 'core',
  },
  {
    id: 'role-nomad',
    name: 'Nomad',
    abilityName: 'Moto',
    summary: 'Pilotos, contrabandistas e guerreiros das estradas ligados aos clãs nômades.',
    abilitySummary:
      'Soma o Rank em testes de pilotagem (terra, ar e mar) e garante acesso a veículos da família e upgrades exclusivos.',
    source: 'core',
  },
];
