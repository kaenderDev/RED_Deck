import type { CharacterLifepathRecord, RoleName } from '@db/types';
import {
  EDGERUNNERS_CONTACT_CIRCLES,
  EDGERUNNERS_CULTURAL_ORIGINS,
  EDGERUNNERS_ENEMY_RELATIONSHIPS,
  EDGERUNNERS_FRIEND_RELATIONSHIPS,
} from './edgerunners/lifepathAndTemplates';

export interface LifepathFieldSpec {
  key: string;
  label: string;
  diceLabel: '1d6' | '1d10' | '2d6';
  options: string[];
}

export interface LifepathContact {
  id: string;
  kind: 'friend' | 'enemy' | 'romance';
  name: string;
  relationship: string;
  role: string;
  circle: string;
  notes: string;
}

export interface LifepathState {
  general: Record<string, string>;
  roleFields: Record<string, string>;
  contacts: LifepathContact[];
  generalNotes: string;
}

export const GENERAL_LIFEPATH_FIELDS: LifepathFieldSpec[] = [
  {
    key: 'cultural_origin',
    label: 'Origem Cultural',
    diceLabel: '2d6',
    options: EDGERUNNERS_CULTURAL_ORIGINS.map((e) => e.value),
  },
  {
    key: 'personality',
    label: 'Personalidade',
    diceLabel: '1d10',
    options: [
      'Tímido e reservado',
      'Rebelde, antissocial e violento',
      'Arrogante, orgulhoso e distante',
      'Temperamental, impulsivo e teimoso',
      'Exigente, nervoso e detalhista',
      'Estável e sério',
      'Descontraído e avoado',
      'Sorrateiro e manipulador',
      'Intelectual e frio',
      'Amigável e extrovertido',
    ],
  },
  {
    key: 'clothing_style',
    label: 'Estilo de Vestuário',
    diceLabel: '1d10',
    options: [
      'Generic Chic (padrão urbano)',
      'Leisurewear (esportivo confortável)',
      'Urban Flash (neon e techwear)',
      'Businesswear (corporativo formal)',
      'High Fashion (grife e luxo)',
      'Bohemian (folk e retrô)',
      'Bag Lady Chic (sobrevivência de rua)',
      'Gang Colors (cores de gangue)',
      'Nomad Leathers (couro e estrada)',
      'Asia Pop (vibrante e colorido)',
    ],
  },
  {
    key: 'hairstyle',
    label: 'Cabelo / Penteado',
    diceLabel: '1d10',
    options: [
      'Moicano',
      'Longo e desgrenhado',
      'Curto e espetado',
      'Selvagem e volumoso',
      'Careca',
      'Listrado / com mechas',
      'Cores neon vibrantes',
      'Curto e alinhado',
      'Curto e cacheado',
      'Longo e liso',
    ],
  },
  {
    key: 'affectation',
    label: 'Marca Registrada (Afetação)',
    diceLabel: '1d10',
    options: [
      'Tatuagens marcantes',
      'Óculos espelhados (Mirrorshades)',
      'Cicatrizes rituais',
      'Luvas com cravos',
      'Piercing no nariz',
      'Piercings na língua ou rosto',
      'Implantes estéticos nas unhas',
      'Botas ou saltos com pontas metálicas',
      'Luvas sem dedos',
      'Lentes de contato exóticas',
    ],
  },
  {
    key: 'value_most',
    label: 'O que Mais Valoriza',
    diceLabel: '1d10',
    options: [
      'Dinheiro',
      'Honra',
      'Sua palavra',
      'Honestidade',
      'Conhecimento',
      'Vingança',
      'Amor',
      'Poder',
      'Família',
      'Amizade',
    ],
  },
  {
    key: 'feelings_about_people',
    label: 'Visão Sobre as Pessoas',
    diceLabel: '1d10',
    options: [
      'Mantenho neutralidade',
      'Gosto de quase todo mundo',
      'Odeio quase todo mundo',
      'Pessoas são ferramentas — use e descarte',
      'Cada pessoa é um indivíduo valioso',
      'Pessoas são obstáculos no meu caminho',
      'Não dá para confiar em ninguém',
      'Queimem tudo e deixem os baratas herdarem',
      'Pessoas são maravilhosas',
      'Confio apenas na minha crew',
    ],
  },
  {
    key: 'most_valued_person',
    label: 'Pessoa Mais Importante',
    diceLabel: '1d10',
    options: [
      'Pai ou mãe',
      'Irmão ou irmã',
      'Um amor',
      'Um grande amigo',
      'Você mesmo',
      'Um animal de estimação',
      'Um professor ou mentor',
      'Uma figura pública',
      'Um herói pessoal',
      'Ninguém',
    ],
  },
  {
    key: 'most_valued_possession',
    label: 'Posse Mais Valiosa',
    diceLabel: '1d10',
    options: [
      'Uma arma',
      'Uma ferramenta',
      'Uma peça de roupa',
      'Uma fotografia',
      'Um livro ou diário',
      'Uma gravação / shard',
      'Um instrumento musical',
      'Uma joia',
      'Um brinquedo / lembrança',
      'Uma carta',
    ],
  },
  {
    key: 'family_background',
    label: 'Origem Familiar',
    diceLabel: '1d10',
    options: [
      'Executivos Corporativos',
      'Gerentes Corporativos',
      'Técnicos Corporativos',
      'Clã Nômade',
      'Família de Gangue',
      'Moradores da Zona de Combate',
      'Sem-teto Urbanos',
      'Ratos de Megaedifício',
      'Reclaimers (reconstrução)',
      'Edgerunners',
    ],
  },
  {
    key: 'childhood_environment',
    label: 'Ambiente na Infância',
    diceLabel: '1d10',
    options: [
      'Cresceu nas ruas sem supervisão',
      'Subúrbio corporativo seguro',
      'Em um clã Nômade viajando pelas estradas',
      'Bairro outrora nobre em decadência',
      'Zona Corporativa fortemente vigiada',
      'No coração da Zona de Combate',
      'Cidade pequena longe das metrópoles',
      'Dentro de uma arcologia / megaedifício',
      'Comunidade costeira / piratas aquáticos',
      'Fazenda ou instalação corporativa isolada',
    ],
  },
  {
    key: 'family_crisis',
    label: 'Crise Familiar',
    diceLabel: '1d10',
    options: [
      'Sua família perdeu tudo por traição',
      'Perderam tudo por má gestão financeira',
      'Foram exilados da corporação ou terra natal',
      'Sua família foi presa e só você escapou',
      'Sua família desapareceu misteriosamente',
      'Sua família foi assassinada e só você sobreviveu',
      'Envolvidos em uma conspiração de longo prazo',
      'Espalhados pelo mundo por tragédias sucessivas',
      'Presos em uma vingança familiar antiga',
      'Você herdou uma dívida impagável',
    ],
  },
  {
    key: 'life_goals',
    label: 'Objetivo de Vida',
    diceLabel: '1d10',
    options: [
      'Limpar uma má reputação',
      'Conquistar poder e controle',
      'Sair das ruas custe o que custar',
      'Fazer quem te feriu pagar caro',
      'Deixar seu passado para trás',
      'Caçar os responsáveis por sua tragédia',
      'Recuperar o que é seu por direito',
      'Salvar alguém importante do seu passado',
      'Ganhar fama e reconhecimento em Night City',
      'Tornar-se temido e respeitado por todos',
    ],
  },
];

export const TRAGIC_LOVE_AFFAIRS: string[] = [
  'Seu amor morreu em um acidente.',
  'Seu amor desapareceu misteriosamente.',
  'Não deu certo entre vocês.',
  'Um objetivo pessoal ou vingança separou vocês.',
  'Seu amor foi sequestrado.',
  'Seu amor enlouqueceu ou caiu na ciberpsicose.',
  'Seu amor tirou a própria vida.',
  'Seu amor foi morto em combate.',
  'Um rival tirou seu amor de você.',
  'Seu amor está preso ou exilado.',
];

export const ROLE_LIFEPATH_FIELDS: Record<RoleName, LifepathFieldSpec[]> = {
  Rockerboy: [
    {
      key: 'rocker_type',
      label: 'Tipo de Rockerboy',
      diceLabel: '1d6',
      options: [
        'Músico de rua / banda punk',
        'Artista de slam / poeta rebelde',
        'Artista visual / grafiteiro subversivo',
        'Ator / performer performático',
        'Streamer / criador de Braindance independente',
        'Comediante / comentarista político ácido',
      ],
    },
    {
      key: 'rocker_band',
      label: 'Carreira Solo ou Banda',
      diceLabel: '1d6',
      options: [
        'Carreira solo desde o início',
        'Saiu de uma banda após brigas criativas',
        'Líder de uma banda underground ativa',
        'A banda acabou em tragédia',
        'Membro de um coletivo artístico',
        'Traído por ex-empresário corporativo',
      ],
    },
    {
      key: 'rocker_gunning',
      label: 'Quem Está na Sua Cola',
      diceLabel: '1d6',
      options: [
        'Ex-membros da banda ressentidos',
        'Gravadora corporativa que quer seu contrato',
        'Uma gangue ofendida por suas letras',
        'Um fã obcecado e perigoso',
        'Políticos locais expostos em seus shows',
        'Rival invejoso da cena noturna',
      ],
    },
  ],
  Solo: [
    {
      key: 'solo_type',
      label: 'Tipo de Solo',
      diceLabel: '1d6',
      options: [
        'Guarda-costas de elite',
        'Mercenário de rua / músculo contratado',
        'Assassino profissional discreto',
        'Ex-operador militar / corporativo',
        'Caçador de recompensas',
        'Vigilante / executor de gangue',
      ],
    },
    {
      key: 'solo_compass',
      label: 'Código Moral',
      diceLabel: '1d6',
      options: [
        'Trabalha sempre pelo bem (do seu jeito)',
        'Profissional frio: contrato pago é contrato cumprido',
        'Nunca aceita matar inocentes ou crianças',
        'Leal apenas à sua crew e amigos',
        'Sem limites morais se o preço for alto',
        'Move-se por vingança contra uma megacorp',
      ],
    },
    {
      key: 'solo_territory',
      label: 'Território Operacional',
      diceLabel: '1d6',
      options: [
        'Zonas Corporativas',
        'Zonas de Combate',
        'Toda Night City',
        'Badlands e rodovias',
        'Clubes VIP e submundo do entretenimento',
        'Contratos itinerantes pelo continente',
      ],
    },
  ],
  Netrunner: [
    {
      key: 'netrunner_type',
      label: 'Tipo de Netrunner',
      diceLabel: '1d6',
      options: [
        'Freelancer que invade sistemas por dinheiro',
        'Hacktivista anti-corporativo',
        'Mercenário especializado em suporte tático de combate',
        'Caçador de segredos e dados perdidos da Velha Rede',
        'Ex-segurança de rede corporativa',
        'Especialista em Quickhacking de rua',
      ],
    },
    {
      key: 'netrunner_partner',
      label: 'Parceiro ou Equipe',
      diceLabel: '1d6',
      options: [
        'Trabalha sempre sozinho',
        'Tem um Fixer fixo que repassa contratos',
        'Opera em dupla com um Solo ou Tech',
        'Faz parte de um coletivo secreto de Netrunners',
        'Mentor antigo que desapareceu na Rede',
        'Irmão ou ex-amor que também corre na Rede',
      ],
    },
    {
      key: 'netrunner_clients',
      label: 'Clientes Habituais',
      diceLabel: '1d6',
      options: [
        'Fixers locais e crews de Edgerunners',
        'Corporações rivais em espionagem industrial',
        'Jornalistas (Medias) atrás de vazamentos',
        'Gangues locais',
        'Clientes anônimos em fóruns cifrados',
        'Qualquer um que pague em eurobucks limpos',
      ],
    },
  ],
  Tech: [
    {
      key: 'tech_type',
      label: 'Especialidade de Tech',
      diceLabel: '1d6',
      options: [
        'Técnico de cyberware e cromos',
        'Armeiro e customizador de armas (Power/Smart/Tech)',
        'Mecânico de veículos e AVs',
        'Especialista em eletrônica, drones e segurança',
        'Inventor de dispositivos experimentais',
        'Sucateiro genial que conserta qualquer coisa',
      ],
    },
    {
      key: 'tech_workspace',
      label: 'Oficina & Operação',
      diceLabel: '1d6',
      options: [
        'Oficina clandestina em porão ou garagem',
        'Bancada improvisada no próprio apartamento',
        'Oficina móvel em van adaptada',
        'Trabalha em parceria com um Fixer ou Ripperdoc',
        'Laboratório compartilhado com outros Techs',
        'Ex-oficina corporativa saqueada',
      ],
    },
    {
      key: 'tech_clients',
      label: 'Principal Clientela',
      diceLabel: '1d6',
      options: [
        'Edgerunners precisando de upgrades sob medida',
        'Moradores locais que não podem pagar lojas oficiais',
        'Gangues armadas da região',
        'Nômades de passagem',
        'Executivos buscando protótipos fora dos livros',
        'Mercado noturno (Night Markets)',
      ],
    },
  ],
  Medtech: [
    {
      key: 'medtech_type',
      label: 'Tipo de Medtech',
      diceLabel: '1d6',
      options: [
        'Ripperdoc de rua',
        'Paramédico de combate',
        'Cirurgião de trauma de alto risco',
        'Pesquisador farmacêutico clandestino',
        'Ex-operador da Trauma Team',
        'Médico comunitário da Zona de Combate',
      ],
    },
    {
      key: 'medtech_clinic',
      label: 'Local de Atendimento',
      diceLabel: '1d6',
      options: [
        'Clínica discreta atrás de uma loja comum',
        'Atendimento móvel com maleta e veículo',
        'Clínica improvisada em container ou porão',
        'Consultório equipado em parceria com um Fixer',
        'Hospital comunitário lotado',
        'Sala cirúrgica particular de alto nível',
      ],
    },
    {
      key: 'medtech_supplies',
      label: 'Origem dos Suprimentos',
      diceLabel: '1d6',
      options: [
        'Fornecedores confiáveis do mercado negro',
        'Sobras desviadas de hospitais corporativos',
        'Recuperados em campos de batalha e sucatas',
        'Sintetizados no próprio laboratório',
        'Troca direta por favores médicos com gangues',
        'Comprados legalmente com licenças falsas',
      ],
    },
  ],
  Media: [
    {
      key: 'media_type',
      label: 'Tipo de Media',
      diceLabel: '1d6',
      options: [
        'Repórter investigativo de rua',
        'Streamer / influenciador ao vivo',
        'Documentarista de zonas de conflito',
        'Blogueiro anônimo de vazamentos',
        'Fotojornalista freelancer',
        'Crítico cultural e político',
      ],
    },
    {
      key: 'media_reach',
      label: 'Canal de Publicação',
      diceLabel: '1d6',
      options: [
        'Screamsheets locais e panfletos digitais',
        'Canal independente no Data Pool / CitiNet',
        'Rede clandestina de transmissão pirata',
        'Freelancer para grandes redes de notícias',
        'Podcasts e Braindances investigativos',
        'Fóruns criptografados de alta credibilidade',
      ],
    },
    {
      key: 'media_ethics',
      label: 'Ética Profissional',
      diceLabel: '1d6',
      options: [
        'Verdade acima de tudo, mesmo sob ameaça de morte',
        'Investigativo sério, mas sabe negociar proteção',
        'Sensacionalista em busca de audiência',
        'Usa informação como moeda de troca política',
        'Focado em dar voz aos esquecidos de Night City',
        'Caça escândalos de uma megacorp específica',
      ],
    },
  ],
  Exec: [
    {
      key: 'exec_corp_type',
      label: 'Setor da Corporação',
      diceLabel: '1d6',
      options: [
        'Finanças e bancos',
        'Mídia e telecomunicações',
        'Cibernética e biotecnologia',
        'Armamento e segurança militar',
        'Energia, transporte e logística',
        'Farmacêutica e alimentos sintéticos',
      ],
    },
    {
      key: 'exec_division',
      label: 'Divisão Atual',
      diceLabel: '1d6',
      options: [
        'Operações Especiais / Negação Plausível',
        'Aquisições e Fusões',
        'Pesquisa & Desenvolvimento',
        'Segurança Corporativa',
        'Relações Públicas e Crises',
        'Logística e Mercado Cinza',
      ],
    },
    {
      key: 'exec_alignment',
      label: 'Postura da Corporação',
      diceLabel: '1d6',
      options: [
        'Relativamente ética para os padrões de 2077',
        'Fria e burocrática, focada apenas em lucro',
        'Implacável contra concorrentes',
        'Rotineiramente envolvida em operações ilegais',
        'Em guerra aberta silenciosa contra outra megacorp',
        'Totalmente corrupta — você sabe demais',
      ],
    },
  ],
  Lawman: [
    {
      key: 'lawman_position',
      label: 'Cargo / Posição',
      diceLabel: '1d6',
      options: [
        'Patrulheiro de rua da NCPD',
        'Detetive de homicídios / investigação',
        'Membro de esquadrão tático pesado',
        'Segurança de distrito / patrulha privada',
        'Agente de narcóticos / anti-gangues',
        'Corregedoria / assuntos internos',
      ],
    },
    {
      key: 'lawman_jurisdiction',
      label: 'Jurisdição',
      diceLabel: '1d6',
      options: [
        'Distritos centrais e comerciais',
        'Zonas de Combate periféricas',
        'Rodovias e fronteiras de Night City',
        'Megaedifícios residenciais',
        'Portos e áreas industriais',
        'Jurisdição especial multi-distrito',
      ],
    },
    {
      key: 'lawman_corruption',
      label: 'Nível de Corrupção do Departamento',
      diceLabel: '1d6',
      options: [
        'Limpo e dedicado à lei',
        'A maioria é honesta, mas faltam recursos',
        'Alguns colegas aceitam propina de gangues',
        'Altamente influenciado por megacorporações',
        'Quase todo o batalhão está comprado',
        'Corrupto até o topo — você é um risco para eles',
      ],
    },
  ],
  Fixer: [
    {
      key: 'fixer_type',
      label: 'Tipo de Fixer',
      diceLabel: '1d6',
      options: [
        'Intermediário de contratos para Edgerunners',
        'Contrabandista de armas e cyberware raro',
        'Corretor de informações e segredos',
        'Organizador de Night Markets',
        'Agenciador de talentos e seguranças',
        'Mediador entre gangues e corporações',
      ],
    },
    {
      key: 'fixer_office',
      label: 'Base de Operações',
      diceLabel: '1d6',
      options: [
        'Mesa reservada em um bar ou clube famoso',
        'Escritório discreto sobre um comércio de fachada',
        'Depósito protegido na área portuária',
        'Sem endereço fixo — sempre em movimento',
        'Cobertura vigiada em megaedifício',
        'Barbearia, restaurante ou loja do bairro',
      ],
    },
    {
      key: 'fixer_clients',
      label: 'Rede de Clientes',
      diceLabel: '1d6',
      options: [
        'Mercenários e crews independentes',
        'Executivos buscando serviços discretos',
        'Líderes de gangues locais',
        'Clãs Nômades e contrabandistas',
        'Celebridades e Rockerboys',
        'Qualquer um que respeite as regras do negócio',
      ],
    },
  ],
  Nomad: [
    {
      key: 'nomad_pack_size',
      label: 'Tamanho do Clã',
      diceLabel: '1d6',
      options: [
        'Pequena família de estrada (menos de 30)',
        'Comboio médio bem armado (50–100)',
        'Grande tribo regional (centenas)',
        'Ramo de uma das grandes Nações Nômades (Aldecaldos, Snake Nation etc.)',
        'Frota marítima / contrabandistas da costa',
        'Clã disperso após um ataque corporativo',
      ],
    },
    {
      key: 'nomad_role',
      label: 'Função no Clã',
      diceLabel: '1d6',
      options: [
        'Batedor e piloto de reconhecimento',
        'Motorista de carga pesada e escolta',
        'Piloto aéreo / contrabando rápido',
        'Mecânico de comboio',
        'Negociador com cidades e Fixers',
        'Guarda armado da família',
      ],
    },
    {
      key: 'nomad_philosophy',
      label: 'Filosofia do Clã',
      diceLabel: '1d6',
      options: [
        'Família acima de tudo — nunca deixe ninguém para trás',
        'Comércio honesto e rotas seguras',
        'Contrabando audacioso contra megacorporações',
        'Sobrevivência pragmática nas Badlands',
        'Guardiões de tecnologia antiga e conhecimento',
        'Nômades urbanos infiltrados em Night City',
      ],
    },
  ],
};

function pickRandom<T>(items: readonly T[], rng: () => number): T {
  const index = Math.min(items.length - 1, Math.max(0, Math.floor(rng() * items.length)));
  return items[index];
}

function makeContactId(): string {
  return `cnt-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export function createEmptyLifepathState(role: RoleName): LifepathState {
  const general: Record<string, string> = {};
  for (const field of GENERAL_LIFEPATH_FIELDS) {
    general[field.key] = '';
  }
  const roleFields: Record<string, string> = {};
  for (const field of ROLE_LIFEPATH_FIELDS[role]) {
    roleFields[field.key] = '';
  }
  return {
    general,
    roleFields,
    contacts: [],
    generalNotes: '',
  };
}

export function rollLifepathField(field: LifepathFieldSpec, rng: () => number = Math.random): string {
  if (field.diceLabel === '2d6' && field.options.length === 11) {
    const d1 = Math.floor(rng() * 6) + 1;
    const d2 = Math.floor(rng() * 6) + 1;
    return field.options[Math.min(10, Math.max(0, d1 + d2 - 2))];
  }
  return pickRandom(field.options, rng);
}

export function rollContact(
  kind: 'friend' | 'enemy' | 'romance',
  rng: () => number = Math.random,
): LifepathContact {
  const circleEntry = pickRandom(EDGERUNNERS_CONTACT_CIRCLES, rng);
  if (kind === 'friend') {
    const rel = pickRandom(EDGERUNNERS_FRIEND_RELATIONSHIPS, rng);
    return {
      id: makeContactId(),
      kind,
      name: '',
      relationship: rel.value,
      role: circleEntry.value,
      circle: circleEntry.secondary ?? '',
      notes: '',
    };
  }
  if (kind === 'enemy') {
    const rel = pickRandom(EDGERUNNERS_ENEMY_RELATIONSHIPS, rng);
    return {
      id: makeContactId(),
      kind,
      name: '',
      relationship: rel.value,
      role: circleEntry.value,
      circle: circleEntry.secondary ?? '',
      notes: '',
    };
  }
  return {
    id: makeContactId(),
    kind: 'romance',
    name: '',
    relationship: pickRandom(TRAGIC_LOVE_AFFAIRS, rng),
    role: circleEntry.value,
    circle: circleEntry.secondary ?? '',
    notes: '',
  };
}

export function rollFullLifepath(role: RoleName, rng: () => number = Math.random): LifepathState {
  const general: Record<string, string> = {};
  for (const field of GENERAL_LIFEPATH_FIELDS) {
    general[field.key] = rollLifepathField(field, rng);
  }

  const roleFields: Record<string, string> = {};
  for (const field of ROLE_LIFEPATH_FIELDS[role]) {
    roleFields[field.key] = rollLifepathField(field, rng);
  }

  // CEMK p. 23: 1d6 => 1: 0, 2-5: 1, 6: 2 contacts for Friends and Enemies
  const rollCount = () => {
    const d6 = Math.floor(rng() * 6) + 1;
    if (d6 === 1) return 0;
    if (d6 === 6) return 2;
    return 1;
  };

  const contacts: LifepathContact[] = [];
  const friendCount = rollCount();
  const enemyCount = rollCount();
  for (let i = 0; i < friendCount; i += 1) contacts.push(rollContact('friend', rng));
  for (let i = 0; i < enemyCount; i += 1) contacts.push(rollContact('enemy', rng));
  if (rng() >= 0.4) {
    contacts.push(rollContact('romance', rng));
  }

  return {
    general,
    roleFields,
    contacts,
    generalNotes: '',
  };
}

export function serializeLifepathToRecords(
  state: LifepathState,
): Array<Omit<CharacterLifepathRecord, 'characterId' | 'id'>> {
  const records: Array<Omit<CharacterLifepathRecord, 'characterId' | 'id'>> = [];

  for (const [key, value] of Object.entries(state.general)) {
    if (value.trim()) {
      records.push({ section: 'general', fieldKey: key, value: value.trim(), notes: '' });
    }
  }

  for (const [key, value] of Object.entries(state.roleFields)) {
    if (value.trim()) {
      records.push({ section: 'role', fieldKey: key, value: value.trim(), notes: '' });
    }
  }

  for (const contact of state.contacts) {
    records.push({
      section: contact.kind,
      fieldKey: contact.id,
      value: contact.name.trim() || contact.relationship,
      notes: JSON.stringify({
        name: contact.name,
        relationship: contact.relationship,
        role: contact.role,
        circle: contact.circle,
        notes: contact.notes,
      }),
    });
  }

  if (state.generalNotes.trim()) {
    records.push({
      section: 'notes',
      fieldKey: 'biography',
      value: state.generalNotes.trim(),
      notes: '',
    });
  }

  return records;
}

export function hydrateLifepathFromRecords(
  role: RoleName,
  records: CharacterLifepathRecord[],
): LifepathState {
  const state = createEmptyLifepathState(role);

  for (const record of records) {
    if (record.section === 'general') {
      state.general[record.fieldKey] = record.value;
    } else if (record.section === 'role') {
      state.roleFields[record.fieldKey] = record.value;
    } else if (record.section === 'notes' && record.fieldKey === 'biography') {
      state.generalNotes = record.value;
    } else if (
      record.section === 'friend' ||
      record.section === 'enemy' ||
      record.section === 'romance'
    ) {
      let parsed: Partial<LifepathContact> = {};
      try {
        parsed = JSON.parse(record.notes) as Partial<LifepathContact>;
      } catch {
        parsed = { relationship: record.value, notes: record.notes };
      }
      state.contacts.push({
        id: record.fieldKey || record.id,
        kind: record.section,
        name: parsed.name ?? '',
        relationship: parsed.relationship ?? record.value,
        role: parsed.role ?? '',
        circle: parsed.circle ?? '',
        notes: parsed.notes ?? '',
      });
    }
  }

  return state;
}
