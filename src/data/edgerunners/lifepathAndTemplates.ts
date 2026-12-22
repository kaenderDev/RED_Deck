import type { LifepathTableEntry, PregenCharacterTemplate } from '../types';

/** CEMK Rule Book p. 20 Cultural Origins (2d6) */
export const EDGERUNNERS_CULTURAL_ORIGINS: LifepathTableEntry[] = [
  { roll: 2, value: 'Norte-Americano' },
  { roll: 3, value: 'Centro-Americano' },
  { roll: 4, value: 'Sul-Americano' },
  { roll: 5, value: 'Europeu Ocidental' },
  { roll: 6, value: 'Europeu Oriental' },
  { roll: 7, value: 'Oriente Médio / Norte da África' },
  { roll: 8, value: 'África Subsaariana' },
  { roll: 9, value: 'Sul da Ásia' },
  { roll: 10, value: 'Sudeste Asiático' },
  { roll: 11, value: 'Leste Asiático' },
  { roll: 12, value: 'Oceania / Ilhas do Pacífico' },
];

/** CEMK Rule Book p. 23 Friends Relationships (1d6) */
export const EDGERUNNERS_FRIEND_RELATIONSHIPS: LifepathTableEntry[] = [
  { roll: 1, value: 'Um ex-amor com quem você mantém boa relação.' },
  { roll: 2, value: 'Alguém com quem você cresceu.' },
  { roll: 3, value: 'Um mentor ou figura parental.' },
  { roll: 4, value: 'Um ex-chefe de quem você lembra com carinho.' },
  { roll: 5, value: 'Um antigo inimigo ou rival com quem fez as pazes.' },
  { roll: 6, value: 'Alguém que compartilha um hobby com você.' },
];

/** CEMK Rule Book p. 23 Enemies Relationships (1d6) */
export const EDGERUNNERS_ENEMY_RELATIONSHIPS: LifepathTableEntry[] = [
  { roll: 1, value: 'Um ex-amigo ou ex-amor.' },
  { roll: 2, value: 'Um inimigo da sua infância.' },
  { roll: 3, value: 'Um ex-chefe que traiu você.' },
  { roll: 4, value: 'Um dos seus parentes.' },
  { roll: 5, value: 'Um antigo parceiro ou colega de trabalho.' },
  { roll: 6, value: 'Uma figura misteriosa que você nem sabe que existe.' },
];

/** CEMK Rule Book p. 23 Friend/Enemy Role & Circle (1d10) */
export const EDGERUNNERS_CONTACT_CIRCLES: LifepathTableEntry[] = [
  { roll: 1, value: 'Nenhuma Role', secondary: 'Morador da Zona de Combate' },
  { roll: 2, value: 'Fixer', secondary: 'Escalador corporativo' },
  { roll: 3, value: 'Medtech', secondary: 'Membro de crew Edgerunner' },
  { roll: 4, value: 'Tech', secondary: 'Equipe médica / emergência' },
  { roll: 5, value: 'Nenhuma Role', secondary: 'Membro de gangue' },
  { roll: 6, value: 'Nomad', secondary: 'Funcionário governamental' },
  { roll: 7, value: 'Rockerboy', secondary: 'Agente da NCPD' },
  { roll: 8, value: 'Solo', secondary: 'Profissional de mídia / entretenimento' },
  { roll: 9, value: 'Netrunner', secondary: 'Membro de clã Nômade' },
  { roll: 10, value: 'Nenhuma Role', secondary: 'Trabalhador de varejo / comércio' },
];

/** Ready-to-play 2077 Edgerunners crew archetypes for quick play & Character Creator */
export const EDGERUNNERS_PREGEN_TEMPLATES: PregenCharacterTemplate[] = [
  {
    id: 'pregen-2077-solo',
    handle: 'Apex',
    realName: 'Mateo Cruz',
    role: 'Solo',
    roleRank: 4,
    summary: 'Mercenário de linha de frente equipado com Power Weapon e reflexos aprimorados.',
    stats: { INT: 5, REF: 8, DEX: 7, TECH: 5, COOL: 6, WILL: 6, LUCK: 5, MOVE: 6, BODY: 8, EMP: 6 },
    signatureGear: ['Arasaka HJSH-18 Masamune', 'Constitutional Arms Unity', 'Light Armorjack'],
    signatureCyberware: ['Neuroport', 'Cyberarm', 'Mantis Blade'],
    source: 'edgerunners',
  },
  {
    id: 'pregen-2077-netrunner',
    handle: 'Nyx',
    realName: 'Hana Sato',
    role: 'Netrunner',
    roleRank: 4,
    summary: 'Invasora especializada em Quickhacking de longo alcance via Neuroport Cyberdeck Port.',
    stats: { INT: 8, REF: 6, DEX: 7, TECH: 7, COOL: 6, WILL: 7, LUCK: 6, MOVE: 6, BODY: 4, EMP: 5 },
    signatureGear: ['Arasaka HJKE-11 Yukimura', 'Improved Smart Ammunition (×10)', 'Bodyweight Suit'],
    signatureCyberware: ['Neuroport', 'Neuroport Cyberdeck Port', 'Self-ICE'],
    source: 'edgerunners',
  },
  {
    id: 'pregen-2077-tech',
    handle: 'Sparks',
    realName: 'Rafaela Lima',
    role: 'Tech',
    roleRank: 4,
    summary: 'Engenheira de armas eletromagnéticas Tech e customização de equipamentos em campo.',
    stats: { INT: 7, REF: 6, DEX: 6, TECH: 8, COOL: 5, WILL: 6, LUCK: 6, MOVE: 6, BODY: 6, EMP: 6 },
    signatureGear: ['Militech M-76e Omaha', 'Techtool', 'Light Armorjack'],
    signatureCyberware: ['Neuroport', 'Cyberarm', 'Cybereye'],
    source: 'edgerunners',
  },
  {
    id: 'pregen-2077-medtech',
    handle: 'Stitch',
    realName: 'Dr. Kenji Mori',
    role: 'Medtech',
    roleRank: 4,
    summary: 'Ripperdoc de campo pronto para estabilizar aliados sob fogo pesado e instalar cromos.',
    stats: { INT: 7, REF: 6, DEX: 6, TECH: 8, COOL: 6, WILL: 7, LUCK: 5, MOVE: 6, BODY: 5, EMP: 6 },
    signatureGear: ['Militech M-10AF Lexington', 'Maleta Médica (Medtech Bag)', 'Airhypo', 'Light Armorjack'],
    signatureCyberware: ['Neuroport', 'Nasal Filters', 'Toxin Binders'],
    source: 'edgerunners',
  },
  {
    id: 'pregen-2077-fixer',
    handle: 'Vesper',
    realName: 'Dante Vance',
    role: 'Fixer',
    roleRank: 4,
    summary: 'Intermediário conectado em Night City que consegue qualquer arma ou contrato em horas.',
    stats: { INT: 7, REF: 6, DEX: 6, TECH: 5, COOL: 8, WILL: 6, LUCK: 6, MOVE: 6, BODY: 5, EMP: 7 },
    signatureGear: ['Arasaka HJKE-11 Yukimura', 'Kevlar', 'Scrambler / Descrambler'],
    signatureCyberware: ['Neuroport', 'Subdermal Grip', 'Subdermal Pocket'],
    source: 'edgerunners',
  },
  {
    id: 'pregen-2077-nomad',
    handle: 'Dust',
    realName: 'Sierra Reyes',
    role: 'Nomad',
    roleRank: 4,
    summary: 'Piloto das Badlands especialista em fuga tática, contrabando e tiros de precisão.',
    stats: { INT: 6, REF: 8, DEX: 7, TECH: 6, COOL: 6, WILL: 6, LUCK: 5, MOVE: 6, BODY: 6, EMP: 6 },
    signatureGear: ['Tsunami Arms Nekomata', 'Constitutional Arms Unity', 'Light Armorjack'],
    signatureCyberware: ['Neuroport', 'Cyberoptics (Low Light / IR / UV)'],
    source: 'edgerunners',
  },
];
