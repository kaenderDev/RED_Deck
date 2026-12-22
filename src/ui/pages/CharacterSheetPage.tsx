import { useMemo, useRef, useState, type ChangeEvent } from 'react';
import {
  ArrowLeft,
  Award,
  Backpack,
  BookUser,
  Camera,
  Check,
  Cpu,
  Crosshair,
  Dices,
  Download,
  Plus,
  Printer,
  RotateCcw,
  Search,
  Shield,
  Sliders,
  Sparkles,
  TrendingUp,
  Wifi,
  X,
  Zap,
} from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import {
  COMPENDIUM,
  getRoleByName,
  hydrateLifepathFromRecords,
  serializeLifepathToRecords,
  type CriticalInjuryDefinition,
  type CyberdeckDefinition,
  type CyberdeckHardwareDefinition,
  type CyberwareDefinition,
  type LifepathState,
  type ProgramDefinition,
  type SkillCategory,
} from '@data/index';
import {
  ALL_ROLE_NAMES,
  type CharacterItemRecord,
  type CharacterRecord,
  type CyberwareCategory,
  type HumanitySourceType,
  type InjuryStatus,
  type RoleName,
  type TransactionCategory,
} from '@db/index';
import {
  calculateActiveInjuryPenalties,
  calculateSoloCombatAwareness,
  canMulticlassRole,
  computeCharacterDerived,
  computeWeapon2077Modifiers,
  getCyberwareInitiativeBonus,
  getPassiveRoleSkillBonus,
  getReputationTier,
  getRoleUpgradeIpCost,
  getSkillUpgradeIpCost,
  MAX_ROLE_RANK,
  parseDamageDice,
  parseSoloAllocation,
  resolveExperimentalSandevistanActivation,
  rollCriticalInjury,
  rollDamage,
  rollDeathSave,
  rollHumanityDice,
  rollInterlockCheck,
  rollSmartSecondAttempt,
  STAT_DEFINITIONS,
  STAT_KEYS,
  validateAddHardware,
  validateAddProgram,
  validateCyberdeckChange,
  type DiceHistoryEntry,
  type InterlockCheckResult,
  type StatKey,
} from '@rules/index';
import { CombatSheetTab, type WeaponAttackOptions } from '@ui/components/CombatSheetTab';
import { CyberwareSheetTab } from '@ui/components/CyberwareSheetTab';
import { DiceRollerDrawer } from '@ui/components/DiceRollerDrawer';
import { InventorySheetTab } from '@ui/components/InventorySheetTab';
import { LifepathEditor } from '@ui/components/LifepathEditor';
import { NetrunningSheetTab } from '@ui/components/NetrunningSheetTab';
import { RoleAbilitiesPanel } from '@ui/components/RoleAbilitiesPanel';
import { useDatabase } from '@ui/context/DatabaseContext';
import { downloadCharacterJson, exportCharacterToPdf } from '@ui/utils/printCharacterPdf';

type SheetTab =
  | 'overview'
  | 'combat'
  | 'cyberware'
  | 'netrunning'
  | 'roles'
  | 'progression'
  | 'equipment'
  | 'lifepath';

const SHEET_TABS: Array<{ id: SheetTab; label: string }> = [
  { id: 'overview', label: 'Atributos & Perícias' },
  { id: 'combat', label: 'Combate' },
  { id: 'cyberware', label: 'Cyberware & Humanidade' },
  { id: 'netrunning', label: 'Rede & Quickhacks' },
  { id: 'roles', label: 'Habilidades de Função' },
  { id: 'progression', label: 'Evolução & Reputação' },
  { id: 'equipment', label: 'Inventário' },
  { id: 'lifepath', label: 'História (Lifepath)' },
];

export function CharacterSheetPage() {
  const { id } = useParams<{ id: string }>();
  const { store, ready, revision, notifyMutation } = useDatabase();
  const portraitInputRef = useRef<HTMLInputElement>(null);

  const [activeTab, setActiveTab] = useState<SheetTab>('overview');
  const [skillQuery, setSkillQuery] = useState('');
  const [skillCategory, setSkillCategory] = useState<SkillCategory | 'all'>('all');
  const [trainedOnly, setTrainedOnly] = useState(false);
  const [multiclassTarget, setMulticlassTarget] = useState<RoleName>('Solo');
  const [ipToAdd, setIpToAdd] = useState('20');
  const [feedback, setFeedback] = useState<{ kind: 'info' | 'error'; text: string } | null>(null);
  const [lifepathDraft, setLifepathDraft] = useState<LifepathState | null>(null);
  const [lifepathDirty, setLifepathDirty] = useState(false);

  // Dice Roller & Combat session state
  const [rollerOpen, setRollerOpen] = useState(false);
  const [rollHistory, setRollHistory] = useState<DiceHistoryEntry[]>([]);
  const [luckToSpend, setLuckToSpend] = useState(0);
  const [extraModifier, setExtraModifier] = useState(0);
  const [aimedShot, setAimedShot] = useState(false);
  const [deathSaveRollCount, setDeathSaveRollCount] = useState(0);
  const [berserkActive, setBerserkActive] = useState(false);
  const [lastAttackCheck, setLastAttackCheck] = useState<{
    weaponId: string;
    result: InterlockCheckResult;
  } | null>(null);

  const character: CharacterRecord | null = useMemo(() => {
    void revision;
    if (!ready || !id) return null;
    return store.characters.getById(id);
  }, [ready, id, revision, store]);

  const transactions = useMemo(() => {
    void revision;
    if (!ready || !id) return [];
    return store.transactions.listByCharacter(id);
  }, [ready, id, revision, store]);

  const injuryPenalties = useMemo(
    () => calculateActiveInjuryPenalties(character?.injuries ?? []),
    [character],
  );

  const equippedArmorPenalty = useMemo(() => {
    if (!character) return 0;
    const armors = character.items.filter(
      (i) => i.itemType === 'armor' && i.equipped && !i.details.isShield,
    );
    let worst = 0;
    for (const a of armors) {
      const pen = typeof a.details.armorPenalty === 'number' ? a.details.armorPenalty : 0;
      if (pen < worst) worst = pen;
    }
    return worst;
  }, [character]);

  const derived = useMemo(() => {
    if (!character) return null;
    const adjustedStats = {
      ...character.stats,
      MOVE: {
        ...character.stats.MOVE,
        tempModifier: character.stats.MOVE.tempModifier + injuryPenalties.movePenalty,
      },
    };
    return computeCharacterDerived({
      stats: adjustedStats,
      currentHp: character.currentHp,
      currentHumanity: character.currentHumanity,
      cyberware: character.cyberware,
      maxHumanityModifier: character.maxHumanityModifier,
      deathSavePenalty: injuryPenalties.baseDeathSavePenalty + deathSaveRollCount,
      armorPenalty: equippedArmorPenalty,
      ignoreWoundPenalties: berserkActive,
    });
  }, [character, injuryPenalties, deathSaveRollCount, equippedArmorPenalty, berserkActive]);

  const equippedArmorSp = useMemo(() => {
    if (!character) return 0;
    const armors = character.items.filter(
      (i) => i.itemType === 'armor' && i.equipped && !i.details.isShield,
    );
    if (armors.length === 0) return 0;
    return Math.max(...armors.map((a) => a.spCurrent ?? a.spMax ?? 0));
  }, [character]);

  const skillMap = useMemo(() => {
    const map = new Map<string, { level: number; tempModifier: number }>();
    if (!character) return map;
    for (const s of character.skills) {
      map.set(s.skillId, { level: s.level, tempModifier: s.tempModifier });
    }
    return map;
  }, [character]);

  const hydratedLifepath = useMemo(() => {
    if (!character) return null;
    return hydrateLifepathFromRecords(character.primaryRole, character.lifepath);
  }, [character]);

  const activeLifepath = lifepathDraft ?? hydratedLifepath;

  const filteredSkills = useMemo(() => {
    const q = skillQuery.trim().toLowerCase();
    return COMPENDIUM.skills.filter((s) => {
      const level = skillMap.get(s.id)?.level ?? 0;
      if (skillCategory !== 'all' && s.category !== skillCategory) return false;
      if (trainedOnly && level <= 0) return false;
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        s.stat.toLowerCase().includes(q) ||
        s.category.toLowerCase().includes(q)
      );
    });
  }, [skillQuery, skillCategory, trainedOnly, skillMap]);

  if (!ready) {
    return (
      <section className="hud-card">
        <p className="hud-card-body">Carregando ficha...</p>
      </section>
    );
  }

  if (!character || !derived) {
    return (
      <section className="hud-card empty-state">
        <h2>Personagem não encontrado</h2>
        <p className="hud-card-body">A ficha solicitada não existe ou foi removida.</p>
        <Link to="/" className="btn-primary">
          <ArrowLeft size={16} aria-hidden="true" />
          Voltar para Personagens
        </Link>
      </section>
    );
  }

  const maxLuck = derived.effectiveStats.LUCK;
  const soloRole = character.roles.find((r) => r.roleName === 'Solo');
  const netrunnerRole = character.roles.find((r) => r.roleName === 'Netrunner');
  const soloBonuses = soloRole
    ? calculateSoloCombatAwareness(soloRole.rank, parseSoloAllocation(soloRole.details)).bonuses
    : null;

  function pushRoll(entry: DiceHistoryEntry) {
    setRollHistory((prev) => [entry, ...prev].slice(0, 30));
    setRollerOpen(true);
  }

  async function executeCheckRoll(params: {
    label: string;
    statValue: number;
    skillLevel?: number;
    modifier?: number;
    dv?: number;
    applyWoundPenalty?: boolean;
  }): Promise<InterlockCheckResult | null> {
    if (!character || !derived) return null;
    const spent = Math.min(luckToSpend, character.currentLuck);
    const injuryActionPenalty =
      params.applyWoundPenalty === false ? 0 : injuryPenalties.allActionsPenalty;
    const totalMod = (params.modifier ?? 0) + injuryActionPenalty + extraModifier + (aimedShot ? -8 : 0);

    const result = rollInterlockCheck({
      label: aimedShot ? `${params.label} (Mirado)` : params.label,
      statValue: params.statValue,
      skillLevel: params.skillLevel ?? 0,
      modifier: totalMod,
      luckSpent: spent,
      woundPenalty: params.applyWoundPenalty === false ? 0 : derived.wound.checkPenalty,
      dv: params.dv,
      ignoreFumbles: Boolean(soloBonuses?.ignoreFumbles),
    });

    if (spent > 0) {
      setLuckToSpend(0);
      await patchCharacter({ currentLuck: Math.max(0, character.currentLuck - spent) });
    }
    pushRoll(result);
    return result;
  }

  function handleRollInitiative() {
    if (!character || !derived) return;
    const initMod =
      (soloBonuses?.initiative ?? 0) + getCyberwareInitiativeBonus(character.cyberware);
    const result = rollInterlockCheck({
      label: 'Iniciativa',
      statValue: derived.effectiveStats.REF,
      modifier: initMod,
      woundPenalty: 0,
      ignoreFumbles: Boolean(soloBonuses?.ignoreFumbles),
    });
    pushRoll(result);
  }

  async function handlePortraitFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || !character) return;
    if (!file.type.startsWith('image/')) {
      setFeedback({ kind: 'error', text: 'Selecione um arquivo de imagem válido (PNG, JPG ou WebP).' });
      return;
    }
    if (file.size > 4 * 1024 * 1024) {
      setFeedback({ kind: 'error', text: 'A imagem deve ter no máximo 4 MB.' });
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        void patchCharacter({ portraitUrl: reader.result }, 'Foto de perfil atualizada.');
      }
    };
    reader.readAsDataURL(file);
  }

  function handleRollFacedown() {
    if (!character || !derived) return;
    const result = rollInterlockCheck({
      label: 'Facedown',
      statValue: derived.effectiveStats.COOL,
      modifier: character.reputation,
      woundPenalty: 0,
      ignoreFumbles: Boolean(soloBonuses?.ignoreFumbles),
    });
    pushRoll(result);
  }

  function handleRollDeathSave() {
    if (!derived) return;
    const result = rollDeathSave({
      body: derived.deathSave,
      deathSavePenalty: derived.deathSavePenalty,
    });
    setDeathSaveRollCount((c) => c + 1);
    pushRoll(result);
  }

  async function handleApplyCombatDamage(params: {
    hpDamage: number;
    ablation: number;
    targetArmorId: string | null;
    summary: string;
  }) {
    if (!character) return;
    const nextHp = Math.max(0, character.currentHp - params.hpDamage);
    const nextItems =
      params.ablation > 0 && params.targetArmorId
        ? character.items.map((item) =>
            item.id === params.targetArmorId
              ? {
                  ...item,
                  spCurrent: Math.max(0, (item.spCurrent ?? item.spMax ?? 0) - params.ablation),
                }
              : item,
          )
        : undefined;

    await patchCharacter(
      {
        currentHp: nextHp,
        ...(nextItems ? { items: nextItems } : {}),
      },
      params.summary,
    );
  }

  async function handleRepairArmor(armorId: string) {
    if (!character) return;
    const nextItems = character.items.map((item) =>
      item.id === armorId ? { ...item, spCurrent: item.spMax } : item,
    );
    await patchCharacter({ items: nextItems }, 'Armadura reparada para SP máximo.');
  }

  async function handleUpdateAmmo(itemId: string, nextAmmo: number, ammoType?: string) {
    if (!character) return;
    const nextItems = character.items.map((item) =>
      item.id === itemId
        ? {
            ...item,
            ammoCurrent: nextAmmo,
            ammoType: ammoType ?? item.ammoType,
          }
        : item,
    );
    await patchCharacter({ items: nextItems });
  }

  async function handleAddInjury(def: CriticalInjuryDefinition) {
    if (!character) return;
    const nextInjuries = [
      ...character.injuries,
      {
        location: def.location,
        injuryId: def.id,
        name: def.name,
        status: 'active' as InjuryStatus,
        effectSummary: def.effect,
      },
    ];
    await patchCharacter({ injuries: nextInjuries }, `Ferimento crítico adicionado: ${def.name}.`);
  }

  async function handleUpdateInjuryStatus(injuryId: string, status: InjuryStatus) {
    if (!character) return;
    const nextInjuries = character.injuries.map((inj) =>
      inj.id === injuryId ? { ...inj, status } : inj,
    );
    await patchCharacter({ injuries: nextInjuries });
  }

  async function handleRemoveInjury(injuryId: string) {
    if (!character) return;
    const nextInjuries = character.injuries.filter((inj) => inj.id !== injuryId);
    await patchCharacter({ injuries: nextInjuries }, 'Ferimento crítico removido.');
  }

  async function handleInstallCyberware(def: CyberwareDefinition, hlLoss: number) {
    if (!character) return;
    const nextCyberware = [
      ...character.cyberware,
      {
        itemId: def.id,
        name: def.name,
        category: def.category,
        era: '2070s' as const,
        isBorgware: def.isBorgware,
        isFreeCreation: false,
        parentCyberwareId: null,
        optionSlotsUsed: def.optionSlotsUsed,
        optionSlotsProvided: def.optionSlotsProvided,
        humanityLoss: hlLoss,
        maxHumanityPenalty: def.maxHumanityPenalty,
        installed: true,
        details: { install: def.install, cost: def.cost },
      },
    ];
    const nextHumanity = character.currentHumanity - hlLoss;
    const nextLog =
      hlLoss > 0
        ? [
            {
              delta: -hlLoss,
              reason: `Instalação: ${def.name}`,
              sourceType: 'cyberware' as HumanitySourceType,
            },
            ...character.humanityLog,
          ]
        : character.humanityLog;

    await patchCharacter(
      {
        cyberware: nextCyberware,
        currentHumanity: nextHumanity,
        humanityLog: nextLog,
      },
      `${def.name} instalado${hlLoss > 0 ? ` (-${hlLoss} Humanidade)` : ''}.`,
    );
  }

  async function handleRemoveCyberware(cyberwareId: string, name: string) {
    if (!character) return;
    const nextCyberware = character.cyberware.filter((c) => c.id !== cyberwareId);
    await patchCharacter({ cyberware: nextCyberware }, `${name} removido.`);
  }

  async function handleAdjustHumanity(params: {
    delta: number;
    reason: string;
    sourceType: HumanitySourceType;
  }) {
    if (!character || !derived) return;
    const nextHumanity = Math.min(
      derived.humanity.maxHumanity,
      character.currentHumanity + params.delta,
    );
    const nextLog = [
      {
        delta: params.delta,
        reason: params.reason,
        sourceType: params.sourceType,
      },
      ...character.humanityLog,
    ];
    await patchCharacter(
      { currentHumanity: nextHumanity, humanityLog: nextLog },
      `${params.reason} (Humanidade: ${nextHumanity}/${derived.humanity.maxHumanity}).`,
    );
  }

  async function handleActivateSandevistan() {
    if (!character) return;
    const result = resolveExperimentalSandevistanActivation({
      currentHumanity: character.currentHumanity,
    });
    const nextHp = Math.max(0, character.currentHp - result.directHpDamage);
    const nextLog = [
      {
        delta: -result.humanityLost,
        reason:
          result.directHpDamage > 0
            ? `Experimental Sandevistan (-${result.humanityLost} HL e -${result.directHpDamage} HP direto!)`
            : `Experimental Sandevistan (-${result.humanityLost} HL)`,
        sourceType: 'sandevistan' as HumanitySourceType,
      },
      ...character.humanityLog,
    ];
    await patchCharacter(
      {
        currentHumanity: result.nextHumanity,
        currentHp: nextHp,
        humanityLog: nextLog,
      },
      result.directHpDamage > 0
        ? `Sandevistan ativado em Ciberpsicose Extrema! -${result.humanityLost} HL e -${result.directHpDamage} HP direto.`
        : `Sandevistan Experimental ativado (-${result.humanityLost} HL · Humanidade: ${result.nextHumanity}).`,
    );
  }

  async function handleSetCyberdeck(deck: CyberdeckDefinition | null) {
    if (!character) return;
    const validation = validateCyberdeckChange(character.netrunning, character.cyberware, deck);
    if (!validation.allowed) {
      setFeedback({ kind: 'error', text: validation.reason ?? 'Capacidade insuficiente no Cyberdeck.' });
      return;
    }
    const withoutDeck = character.netrunning.filter((e) => e.entryType !== 'cyberdeck');
    const nextNetrunning = deck
      ? [
          {
            entryType: 'cyberdeck' as const,
            itemId: deck.id,
            name: deck.name,
            tier: deck.quality,
            rezMax: null,
            rezCurrent: null,
            active: true,
            details: { totalSlots: deck.totalSlots },
          },
          ...withoutDeck,
        ]
      : withoutDeck;
    await patchCharacter(
      { netrunning: nextNetrunning },
      deck ? `Cyberdeck equipado: ${deck.name}.` : 'Cyberdeck removido.',
    );
  }

  async function handleAddProgram(prog: ProgramDefinition) {
    if (!character) return;
    const validation = validateAddProgram(character.netrunning, character.cyberware, prog);
    if (!validation.allowed) {
      setFeedback({ kind: 'error', text: validation.reason ?? 'Sem slots disponíveis no Cyberdeck.' });
      return;
    }
    const nextNetrunning = [
      ...character.netrunning,
      {
        entryType: 'program' as const,
        itemId: prog.id,
        name: prog.name,
        tier: prog.programClass,
        rezMax: prog.rez ?? null,
        rezCurrent: prog.rez ?? null,
        active: prog.programClass === 'Booster' || prog.programClass === 'Defender',
        details: { atk: prog.atk, def: prog.def, effect: prog.effect },
      },
    ];
    await patchCharacter({ netrunning: nextNetrunning }, `Programa instalado: ${prog.name}.`);
  }

  async function handleAddHardware(hw: CyberdeckHardwareDefinition) {
    if (!character) return;
    const validation = validateAddHardware(character.netrunning, character.cyberware, hw);
    if (!validation.allowed) {
      setFeedback({ kind: 'error', text: validation.reason ?? 'Sem slots disponíveis para este hardware.' });
      return;
    }
    const nextNetrunning = [
      ...character.netrunning,
      {
        entryType: 'hardware' as const,
        itemId: hw.id,
        name: hw.name,
        tier: null,
        rezMax: null,
        rezCurrent: null,
        active: true,
        details: { slotsRequired: hw.slotsRequired, effect: hw.effect },
      },
    ];
    await patchCharacter({ netrunning: nextNetrunning }, `Hardware instalado: ${hw.name}.`);
  }

  async function handleToggleProgramActive(entryId: string) {
    if (!character) return;
    const nextNetrunning = character.netrunning.map((e) =>
      e.id === entryId ? { ...e, active: !e.active } : e,
    );
    await patchCharacter({ netrunning: nextNetrunning });
  }

  async function handleAdjustProgramRez(entryId: string, nextRez: number) {
    if (!character) return;
    const nextNetrunning = character.netrunning.map((e) =>
      e.id === entryId ? { ...e, rezCurrent: nextRez } : e,
    );
    await patchCharacter({ netrunning: nextNetrunning });
  }

  async function handleRemoveNetrunningEntry(entryId: string, name: string) {
    if (!character) return;
    const nextNetrunning = character.netrunning.filter((e) => e.id !== entryId);
    await patchCharacter({ netrunning: nextNetrunning }, `${name} removido do Cyberdeck.`);
  }

  async function handleAttackWeaponItem(item: CharacterItemRecord, options?: WeaponAttackOptions) {
    if (!character || !derived) return;
    const skillId = typeof item.details.skillId === 'string' ? item.details.skillId : 'handgun';
    const skillDef = COMPENDIUM.skills.find((s) => s.id === skillId);
    const skillLvl = skillMap.get(skillId)?.level ?? 0;
    const isMelee = skillId === 'melee-weapon' || skillId === 'brawling' || skillId === 'martial-arts';
    const mod2077 = computeWeapon2077Modifiers({
      weapon: item,
      cyberware: character.cyberware,
      aimedShot,
      ricochetShot: Boolean(options?.ricochetShot),
      techCharged: Boolean(options?.techCharged),
    });
    const soloAttackBonus = soloBonuses?.attackCheck ?? 0;
    const injuryAttackPenalty = isMelee ? injuryPenalties.meleePenalty : injuryPenalties.rangedPenalty;

    const suffix = options?.ricochetShot
      ? ' [Ricochete]'
      : options?.techCharged
        ? ' [Tech Carregada]'
        : '';

    const result = await executeCheckRoll({
      label: `Ataque: ${item.name}${suffix}`,
      statValue: derived.effectiveStats[skillDef?.stat ?? 'REF'],
      skillLevel: skillLvl,
      modifier: mod2077.totalModifier + soloAttackBonus + injuryAttackPenalty,
      dv: options?.targetDv,
    });
    if (result) {
      setLastAttackCheck({ weaponId: item.id, result });
    }
  }

  async function handleSmartSecondAttempt(item: CharacterItemRecord, targetDv?: number) {
    if (!character) return;
    const spent = Math.min(luckToSpend, character.currentLuck);
    const result = rollSmartSecondAttempt({
      weaponName: item.name,
      luckSpent: spent,
      originalPenalties: extraModifier + (aimedShot ? -8 : 0),
      dv: targetDv,
    });
    if (spent > 0) {
      setLuckToSpend(0);
      await patchCharacter({ currentLuck: Math.max(0, character.currentLuck - spent) });
    }
    pushRoll(result);
  }

  async function handleRecordWalletTransaction(params: {
    delta: number;
    description: string;
    category: TransactionCategory;
  }) {
    if (!character) return;
    const nextBalance = character.eurobucks + params.delta;
    if (nextBalance < 0) {
      setFeedback({
        kind: 'error',
        text: `Saldo insuficiente em Eurobucks (${character.eurobucks} eb disponíveis).`,
      });
      return;
    }
    await store.transactions.add({
      characterId: character.id,
      delta: params.delta,
      description: params.description,
      category: params.category,
    });
    await patchCharacter(
      { eurobucks: nextBalance },
      `${params.description} (${params.delta >= 0 ? `+${params.delta}` : params.delta} eb · Saldo: ${nextBalance} eb).`,
    );
  }

  async function handlePurchaseItem(params: {
    cost: number;
    description: string;
    item?: Omit<CharacterItemRecord, 'id' | 'characterId'>;
    cyberwareDefId?: string;
  }) {
    if (!character) return;
    if (character.eurobucks < params.cost) {
      setFeedback({
        kind: 'error',
        text: `Eurobucks insuficientes: precisa de ${params.cost} eb (saldo: ${character.eurobucks} eb).`,
      });
      return;
    }

    const nextBalance = character.eurobucks - params.cost;
    await store.transactions.add({
      characterId: character.id,
      delta: -params.cost,
      description: params.description,
      category: 'purchase',
    });

    if (params.item) {
      await patchCharacter(
        {
          eurobucks: nextBalance,
          items: [...character.items, params.item],
        },
        `${params.description} (-${params.cost} eb).`,
      );
      return;
    }

    if (params.cyberwareDefId) {
      const def = COMPENDIUM.cyberware.find((c) => c.id === params.cyberwareDefId);
      if (def) {
        const hl = rollHumanityDice(def.humanityLossDice);
        const nextCyberware = [
          ...character.cyberware,
          {
            itemId: def.id,
            name: def.name,
            category: def.category,
            era: '2070s' as const,
            isBorgware: def.isBorgware,
            isFreeCreation: false,
            parentCyberwareId: null,
            optionSlotsUsed: def.optionSlotsUsed,
            optionSlotsProvided: def.optionSlotsProvided,
            humanityLoss: hl,
            maxHumanityPenalty: def.maxHumanityPenalty,
            installed: true,
            details: { install: def.install, cost: params.cost },
          },
        ];
        const nextHumanity = character.currentHumanity - hl;
        const nextLog =
          hl > 0
            ? [
                {
                  delta: -hl,
                  reason: `Compra & Instalação: ${def.name}`,
                  sourceType: 'cyberware' as HumanitySourceType,
                },
                ...character.humanityLog,
              ]
            : character.humanityLog;
        await patchCharacter(
          {
            eurobucks: nextBalance,
            cyberware: nextCyberware,
            currentHumanity: nextHumanity,
            humanityLog: nextLog,
          },
          `${def.name} comprado e instalado (-${params.cost} eb${hl > 0 ? `, -${hl} HL` : ''}).`,
        );
      }
    }
  }

  async function handleUpdateInventoryItem(itemId: string, patch: Partial<CharacterItemRecord>) {
    if (!character) return;
    const nextItems = character.items.map((item) =>
      item.id === itemId ? { ...item, ...patch } : item,
    );
    await patchCharacter({ items: nextItems });
  }

  async function handleRemoveInventoryItem(itemId: string, name: string) {
    if (!character) return;
    const nextItems = character.items.filter((item) => item.id !== itemId);
    await patchCharacter({ items: nextItems }, `${name} removido do inventário.`);
  }

  async function handleCreateHomebrewItem(item: Omit<CharacterItemRecord, 'id' | 'characterId'>) {
    if (!character) return;
    await patchCharacter(
      { items: [...character.items, item] },
      `Item Homebrew criado: ${item.name}.`,
    );
  }

  async function handleCreateHomebrewCyberware(params: {
    name: string;
    category: CyberwareCategory;
    humanityLossDice: string;
    optionSlotsUsed: number;
    description: string;
  }) {
    if (!character) return;
    const hl = rollHumanityDice(params.humanityLossDice);
    const nextCyberware = [
      ...character.cyberware,
      {
        itemId: `homebrew-cw-${Date.now().toString(36)}`,
        name: params.name,
        category: params.category,
        era: '2070s' as const,
        isBorgware: false,
        isFreeCreation: false,
        parentCyberwareId: null,
        optionSlotsUsed: params.optionSlotsUsed,
        optionSlotsProvided: 0,
        humanityLoss: hl,
        maxHumanityPenalty: hl > 0 ? 2 : 0,
        installed: true,
        details: { homebrew: true, description: params.description },
      },
    ];
    await patchCharacter(
      {
        cyberware: nextCyberware,
        currentHumanity: character.currentHumanity - hl,
        humanityLog:
          hl > 0
            ? [
                {
                  delta: -hl,
                  reason: `Cyberware Homebrew: ${params.name}`,
                  sourceType: 'cyberware' as HumanitySourceType,
                },
                ...character.humanityLog,
              ]
            : character.humanityLog,
      },
      `Cyberware Homebrew criado: ${params.name}${hl > 0 ? ` (-${hl} HL)` : ''}.`,
    );
  }

  function handleRollCustomDamage(diceCount: number, isPowerWeapon: boolean, customLabel?: string) {
    const result = rollDamage({
      label: customLabel ?? `Dano (${diceCount}d6)`,
      diceCount,
      isPowerWeapon,
      isAimedHead: aimedShot,
    });
    pushRoll(result);
  }

  function handleRollCriticalInjury(location: 'body' | 'head') {
    pushRoll(rollCriticalInjury(location));
  }
  const availableMulticlassRoles = ALL_ROLE_NAMES.filter(
    (r) => !character.roles.some((existing) => existing.roleName === r),
  );
  const selectedMulticlassTarget = availableMulticlassRoles.includes(multiclassTarget)
    ? multiclassTarget
    : (availableMulticlassRoles[0] ?? 'Solo');
  const multiclassCheck = canMulticlassRole(character.roles, selectedMulticlassTarget);

  async function patchCharacter(patch: Parameters<typeof store.characters.update>[1], msg?: string) {
    if (!character) return;
    setFeedback(null);
    await store.characters.update(character.id, patch);
    notifyMutation();
    if (msg) {
      setFeedback({ kind: 'info', text: msg });
    }
  }

  async function handleAdjustHp(delta: number) {
    if (!character || !derived) return;
    const nextHp = Math.max(0, Math.min(derived.maxHp, character.currentHp + delta));
    await patchCharacter({ currentHp: nextHp });
  }

  async function handleAdjustLuck(delta: number) {
    if (!character) return;
    const nextLuck = Math.max(0, Math.min(maxLuck, character.currentLuck + delta));
    await patchCharacter({ currentLuck: nextLuck });
  }

  async function handleAdjustStat(key: StatKey, field: 'baseValue' | 'tempModifier', delta: number) {
    if (!character) return;
    const prev = character.stats[key];
    const nextVal =
      field === 'baseValue'
        ? Math.max(1, Math.min(15, prev.baseValue + delta))
        : Math.max(-10, Math.min(10, prev.tempModifier + delta));

    await patchCharacter({
      stats: {
        [key]: {
          baseValue: field === 'baseValue' ? nextVal : prev.baseValue,
          tempModifier: field === 'tempModifier' ? nextVal : prev.tempModifier,
        },
      },
    });
  }

  async function handleUpgradeSkillWithIp(skillId: string, skillName: string, isDoubleCost: boolean) {
    if (!character) return;
    const current = skillMap.get(skillId)?.level ?? 0;
    const cost = getSkillUpgradeIpCost(current, isDoubleCost);
    if (cost === null) return;
    if (character.improvementPoints < cost) {
      setFeedback({
        kind: 'error',
        text: `IP insuficiente para evoluir ${skillName} (precisa de ${cost} IP).`,
      });
      return;
    }

    const nextSkills = COMPENDIUM.skills
      .map((def) => {
        const existing = skillMap.get(def.id);
        const level = def.id === skillId ? current + 1 : (existing?.level ?? 0);
        const tempModifier = existing?.tempModifier ?? 0;
        if (level <= 0 && tempModifier === 0) return null;
        return {
          skillId: def.id,
          level,
          isDoubleCost: def.isDoubleCost,
          tempModifier,
        };
      })
      .filter((s): s is NonNullable<typeof s> => s !== null);

    await patchCharacter(
      {
        improvementPoints: character.improvementPoints - cost,
        skills: nextSkills,
      },
      `${skillName} evoluiu para o nível ${current + 1} (-${cost} IP).`,
    );
  }

  async function handleAdjustSkillModifier(skillId: string, isDoubleCost: boolean, delta: number) {
    if (!character) return;
    const current = skillMap.get(skillId) ?? { level: 0, tempModifier: 0 };
    const nextMod = Math.max(-10, Math.min(10, current.tempModifier + delta));

    const nextSkills = COMPENDIUM.skills
      .map((def) => {
        const existing = skillMap.get(def.id);
        const level = existing?.level ?? 0;
        const tempModifier = def.id === skillId ? nextMod : (existing?.tempModifier ?? 0);
        if (level <= 0 && tempModifier === 0) return null;
        return {
          skillId: def.id,
          level,
          isDoubleCost: def.id === skillId ? isDoubleCost : def.isDoubleCost,
          tempModifier,
        };
      })
      .filter((s): s is NonNullable<typeof s> => s !== null);

    await patchCharacter({ skills: nextSkills });
  }

  async function handleUpgradeRoleWithIp(roleId: string, roleName: RoleName, currentRank: number) {
    if (!character) return;
    const cost = getRoleUpgradeIpCost(currentRank);
    if (cost === null) return;
    if (character.improvementPoints < cost) {
      setFeedback({
        kind: 'error',
        text: `IP insuficiente para subir ${roleName} para Rank ${currentRank + 1} (precisa de ${cost} IP).`,
      });
      return;
    }

    const nextRoles = character.roles.map((r) =>
      r.id === roleId ? { ...r, rank: r.rank + 1 } : r,
    );

    await patchCharacter(
      {
        improvementPoints: character.improvementPoints - cost,
        roles: nextRoles,
      },
      `${roleName} subiu para Rank ${currentRank + 1} (-${cost} IP).`,
    );
  }

  async function handleUnlockMulticlass() {
    if (!character) return;
    if (!multiclassCheck.allowed) {
      setFeedback({
        kind: 'error',
        text: multiclassCheck.reason ?? 'Multiclasse indisponível no momento.',
      });
      return;
    }
    if (character.improvementPoints < multiclassCheck.cost) {
      setFeedback({
        kind: 'error',
        text: `IP insuficiente para desbloquear ${selectedMulticlassTarget} (precisa de ${multiclassCheck.cost} IP).`,
      });
      return;
    }

    const nextRoles = [
      ...character.roles.map((r) => ({
        id: r.id,
        roleName: r.roleName,
        rank: r.rank,
        isPrimary: r.isPrimary,
        details: r.details,
      })),
      {
        roleName: selectedMulticlassTarget,
        rank: 1,
        isPrimary: false,
        details: {},
      },
    ];

    await patchCharacter(
      {
        improvementPoints: character.improvementPoints - multiclassCheck.cost,
        roles: nextRoles,
      },
      `Nova Role desbloqueada: ${selectedMulticlassTarget} Rank 1 (-${multiclassCheck.cost} IP).`,
    );
  }

  async function handleAddIp(amount: number) {
    if (!character || Number.isNaN(amount)) return;
    const nextIp = Math.max(0, character.improvementPoints + amount);
    await patchCharacter(
      { improvementPoints: nextIp },
      amount >= 0 ? `+${amount} IP adicionados.` : `${amount} IP ajustados.`,
    );
  }

  async function handleSaveLifepath() {
    if (!character || !activeLifepath) return;
    await patchCharacter(
      { lifepath: serializeLifepathToRecords(activeLifepath) },
      'Lifepath salvo na ficha.',
    );
    setLifepathDirty(false);
    setLifepathDraft(null);
  }

  async function handleUpdateRoleDetails(roleId: string, details: Record<string, unknown>) {
    if (!character) return;
    const nextRoles = character.roles.map((r) =>
      r.id === roleId
        ? {
            id: r.id,
            roleName: r.roleName,
            rank: r.rank,
            isPrimary: r.isPrimary,
            details,
          }
        : {
            id: r.id,
            roleName: r.roleName,
            rank: r.rank,
            isPrimary: r.isPrimary,
            details: r.details,
          },
    );
    await patchCharacter({ roles: nextRoles });
  }

  return (
    <section>
      <div className="sheet-topbar">
        <Link to="/" className="back-link">
          <ArrowLeft size={16} aria-hidden="true" />
          <span>Personagens</span>
        </Link>

        <div className="header-actions">
          <button
            type="button"
            className="btn-secondary"
            onClick={() => exportCharacterToPdf(character)}
            title="Gerar ficha limpa e imprimível (PDF)"
          >
            <Printer size={14} aria-hidden="true" />
            Exportar PDF
          </button>
          <button
            type="button"
            className="btn-secondary"
            onClick={() => downloadCharacterJson(character)}
            title="Baixar ficha individual em JSON"
          >
            <Download size={14} aria-hidden="true" />
            Exportar JSON
          </button>
          <button type="button" className="btn-secondary" onClick={handleRollInitiative}>
            <Zap size={14} aria-hidden="true" />
            Iniciativa
          </button>
          <button
            type="button"
            className="btn-primary"
            onClick={() => setRollerOpen((prev) => !prev)}
          >
            <Dices size={15} aria-hidden="true" />
            {rollerOpen ? 'Ocultar Rolador' : 'Rolador'}
          </button>
        </div>
      </div>

      {/* Sticky Character Header */}
      <header className="sheet-header">
        <div className="sheet-identity">
          <div className="sheet-avatar-wrap">
            <button
              type="button"
              className="sheet-avatar sheet-avatar-btn"
              title="Clique para adicionar ou alterar a foto de perfil"
              aria-label="Alterar foto de perfil"
              onClick={() => portraitInputRef.current?.click()}
            >
              {character.portraitUrl ? (
                <img src={character.portraitUrl} alt={`Foto de ${character.handle}`} />
              ) : (
                <span>{character.handle.slice(0, 2).toUpperCase()}</span>
              )}
              <span className="sheet-avatar-overlay" aria-hidden="true">
                <Camera size={16} />
              </span>
            </button>
            {character.portraitUrl && (
              <button
                type="button"
                className="sheet-avatar-remove"
                title="Remover foto de perfil"
                aria-label="Remover foto de perfil"
                onClick={() => void patchCharacter({ portraitUrl: '' }, 'Foto de perfil removida.')}
              >
                <X size={11} aria-hidden="true" />
              </button>
            )}
            <input
              ref={portraitInputRef}
              type="file"
              accept="image/*"
              hidden
              aria-label="Enviar foto de perfil"
              onChange={handlePortraitFileChange}
            />
          </div>
          <div>
            <div className="sheet-name-row">
              <h1 className="page-title">{character.handle}</h1>
              {character.roles.map((r) => (
                <span key={r.id} className="hud-badge">
                  {r.roleName} {r.rank}
                </span>
              ))}
            </div>
            <p className="char-role-line">
              {character.realName ? `${character.realName} · ` : ''}
              Reputação {character.reputation} ({getReputationTier(character.reputation)}) ·{' '}
              {character.eurobucks.toLocaleString('pt-BR')} eb · {character.improvementPoints} IP
            </p>
          </div>
        </div>

        <div className="sheet-vitals">
          <div className="vital-box">
            <span>HP · {derived.wound.label}</span>
            <div className="vital-controls">
              <button
                type="button"
                className="stepper-btn"
                aria-label="Reduzir HP"
                onClick={() => handleAdjustHp(-1)}
              >
                −
              </button>
              <strong>
                {derived.currentHp}/{derived.maxHp}
              </strong>
              <button
                type="button"
                className="stepper-btn"
                aria-label="Aumentar HP"
                onClick={() => handleAdjustHp(1)}
              >
                +
              </button>
            </div>
          </div>

          <div className="vital-box">
            <span>Armadura (SP)</span>
            <strong>SP {equippedArmorSp}</strong>
          </div>

          <div className="vital-box">
            <span>Humanidade · EMP {derived.humanity.effectiveEmp}</span>
            <strong>
              {derived.humanity.currentHumanity}/{derived.humanity.maxHumanity}
            </strong>
          </div>

          <div className="vital-box">
            <span>LUCK Atual</span>
            <div className="vital-controls">
              <button
                type="button"
                className="stepper-btn"
                aria-label="Gastar LUCK"
                disabled={character.currentLuck <= 0}
                onClick={() => handleAdjustLuck(-1)}
              >
                −
              </button>
              <strong>
                {character.currentLuck}/{maxLuck}
              </strong>
              <button
                type="button"
                className="stepper-btn"
                aria-label="Recuperar LUCK"
                disabled={character.currentLuck >= maxLuck}
                onClick={() => handleAdjustLuck(1)}
              >
                +
              </button>
              <button
                type="button"
                className="icon-btn"
                title="Restaurar LUCK ao máximo"
                aria-label="Restaurar LUCK"
                onClick={() => patchCharacter({ currentLuck: maxLuck })}
              >
                <RotateCcw size={13} aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      </header>

      {feedback && (
        <div className={`hud-banner${feedback.kind === 'error' ? ' is-error' : ''}`} role="status">
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Sheet Tabs */}
      <div className="compendium-tabs" role="tablist" aria-label="Abas da ficha">
        {SHEET_TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.id}
            className={`compendium-tab${activeTab === tab.id ? ' active' : ''}`}
            onClick={() => setActiveTab(tab.id)}
          >
            {tab.id === 'overview' && <Sliders size={14} aria-hidden="true" />}
            {tab.id === 'combat' && <Crosshair size={14} aria-hidden="true" />}
            {tab.id === 'cyberware' && <Cpu size={14} aria-hidden="true" />}
            {tab.id === 'netrunning' && <Wifi size={14} aria-hidden="true" />}
            {tab.id === 'roles' && <Shield size={14} aria-hidden="true" />}
            {tab.id === 'progression' && <TrendingUp size={14} aria-hidden="true" />}
            {tab.id === 'equipment' && <Backpack size={14} aria-hidden="true" />}
            {tab.id === 'lifepath' && <BookUser size={14} aria-hidden="true" />}
            <span>{tab.label}</span>
          </button>
        ))}
      </div>

      {/* TAB 1: STATs & Skills */}
      {activeTab === 'overview' && (
        <div className="compendium-stack">
          <div className="derived-strip">
            <div>
              <span>Ferido Grave</span>
              <strong>≤ {derived.seriouslyWoundedThreshold} HP</strong>
            </div>
            <div>
              <span>Death Save</span>
              <strong>&lt; {derived.deathSave}</strong>
            </div>
            <div>
              <span>Penalidade Atual</span>
              <strong>{derived.wound.checkPenalty === 0 ? '0' : derived.wound.checkPenalty}</strong>
            </div>
            <div>
              <span>Deslocamento</span>
              <strong>
                {derived.movement.metersPerTurn}m ({derived.movement.squaresPerTurn}q)
              </strong>
            </div>
            <div>
              <span>Estado Mental</span>
              <strong>{derived.humanity.psychosisLabel}</strong>
            </div>
          </div>

          <div className="hud-panel">
            <h2 className="compendium-section-title">Atributos (STATs)</h2>
            <div className="sheet-stats-grid">
              {STAT_KEYS.map((key) => {
                const raw = character.stats[key];
                const effective = derived.effectiveStats[key];
                return (
                  <div key={key} className="sheet-stat-card">
                    <div className="sheet-stat-head">
                      <span>{key}</span>
                      <small>{STAT_DEFINITIONS[key].name}</small>
                    </div>
                    <button
                      type="button"
                      className="sheet-stat-roll-btn"
                      title={`Rolar teste de ${key}`}
                      aria-label={`Rolar ${key}`}
                      onClick={() =>
                        void executeCheckRoll({
                          label: `Teste de ${key}`,
                          statValue: effective,
                        })
                      }
                    >
                      <strong className="sheet-stat-total">{effective}</strong>
                    </button>
                    <div className="sheet-stat-edit">
                      <span>Base {raw.baseValue}</span>
                      <div className="mini-step">
                        <button
                          type="button"
                          aria-label={`Diminuir modificador de ${key}`}
                          onClick={() => handleAdjustStat(key, 'tempModifier', -1)}
                        >
                          −
                        </button>
                        <span>{raw.tempModifier >= 0 ? `+${raw.tempModifier}` : raw.tempModifier}</span>
                        <button
                          type="button"
                          aria-label={`Aumentar modificador de ${key}`}
                          onClick={() => handleAdjustStat(key, 'tempModifier', 1)}
                        >
                          +
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="hud-panel form-panel">
            <div className="hud-card-header">
              <h2 className="compendium-section-title">Perícias ({filteredSkills.length})</h2>
              <span className="hud-badge">{character.improvementPoints} IP disponíveis</span>
            </div>

            <div className="toolbar" style={{ marginBottom: 0 }}>
              <label className="search-box">
                <Search size={15} aria-hidden="true" />
                <input
                  type="search"
                  aria-label="Buscar perícia na ficha"
                  placeholder="Filtrar perícia por nome ou STAT..."
                  value={skillQuery}
                  onChange={(e) => setSkillQuery(e.target.value)}
                />
              </label>

              <select
                className="toolbar-select"
                aria-label="Filtrar categoria de perícia na ficha"
                value={skillCategory}
                onChange={(e) => setSkillCategory(e.target.value as SkillCategory | 'all')}
              >
                <option value="all">Todas as categorias</option>
                <option value="Awareness">Awareness</option>
                <option value="Body">Body</option>
                <option value="Control">Control</option>
                <option value="Education">Education</option>
                <option value="Fighting">Fighting</option>
                <option value="Performance">Performance</option>
                <option value="Ranged Weapon">Ranged Weapon</option>
                <option value="Social">Social</option>
                <option value="Technique">Technique</option>
              </select>

              <label className="inline-check">
                <input
                  type="checkbox"
                  checked={trainedOnly}
                  onChange={(e) => setTrainedOnly(e.target.checked)}
                />
                <span>Apenas treinadas</span>
              </label>
            </div>

            <div className="skill-editor-grid">
              {filteredSkills.map((skill) => {
                const entry = skillMap.get(skill.id);
                const level = entry?.level ?? 0;
                const mod = entry?.tempModifier ?? 0;
                const roleBonus = getPassiveRoleSkillBonus(character.roles, skill.id);
                const statVal = derived.effectiveStats[skill.stat];
                const totalBase = statVal + level + mod + roleBonus.bonus;
                const ipCost = getSkillUpgradeIpCost(level, skill.isDoubleCost);

                return (
                  <div key={skill.id} className="skill-row-card sheet-skill-card">
                    <div className="skill-row-info">
                      <strong>
                        {skill.name}
                        {skill.isDoubleCost ? ' (x2)' : ''}
                      </strong>
                      <span className="char-role-line">
                        {skill.stat} {statVal} + Nív {level}
                        {roleBonus.bonus > 0 ? ` + Role ${roleBonus.bonus}` : ''}
                        {mod !== 0 ? ` ${mod > 0 ? `+ ${mod}` : `- ${Math.abs(mod)}`}` : ''} ={' '}
                        <strong>Base {totalBase}</strong>
                      </span>
                    </div>

                    <div className="sheet-skill-actions">
                      <button
                        type="button"
                        className="icon-btn"
                        title={`Rolar ${skill.name} (Base ${totalBase})`}
                        aria-label={`Rolar ${skill.name}`}
                        onClick={() =>
                          void executeCheckRoll({
                            label: skill.name,
                            statValue: statVal,
                            skillLevel: level,
                            modifier: mod + roleBonus.bonus,
                          })
                        }
                      >
                        <Dices size={14} aria-hidden="true" />
                      </button>

                      <div className="mini-step" title="Modificador temporário">
                        <button
                          type="button"
                          aria-label={`Diminuir modificador de ${skill.name}`}
                          onClick={() => handleAdjustSkillModifier(skill.id, skill.isDoubleCost, -1)}
                        >
                          −
                        </button>
                        <span>{mod >= 0 ? `+${mod}` : mod}</span>
                        <button
                          type="button"
                          aria-label={`Aumentar modificador de ${skill.name}`}
                          onClick={() => handleAdjustSkillModifier(skill.id, skill.isDoubleCost, 1)}
                        >
                          +
                        </button>
                      </div>

                      {ipCost !== null ? (
                        <button
                          type="button"
                          className="ip-upgrade-btn"
                          disabled={character.improvementPoints < ipCost}
                          aria-label={`Evoluir ${skill.name} por ${ipCost} IP`}
                          onClick={() =>
                            handleUpgradeSkillWithIp(skill.id, skill.name, skill.isDoubleCost)
                          }
                        >
                          +1 ({ipCost} IP)
                        </button>
                      ) : (
                        <span className="hud-badge">Máx</span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: Combat (Health, Armor Ablation, Ammo, 2070s Weapons, Critical Injuries & Stabilization) */}
      {activeTab === 'combat' && (
        <CombatSheetTab
          currentHp={character.currentHp}
          derived={derived}
          injuryPenalties={injuryPenalties}
          deathSaveRollCount={deathSaveRollCount}
          damageDeflection={soloBonuses?.damageDeflection ?? 0}
          aimedShot={aimedShot}
          cyberware={character.cyberware}
          weapons={character.items.filter((i) => i.itemType === 'weapon')}
          armors={character.items.filter((i) => i.itemType === 'armor')}
          injuries={character.injuries}
          lastAttackCheck={lastAttackCheck}
          firstAidBase={derived.effectiveStats.TECH + (skillMap.get('first-aid')?.level ?? 0)}
          paramedicBase={derived.effectiveStats.TECH + (skillMap.get('paramedic')?.level ?? 0)}
          onApplyDamage={handleApplyCombatDamage}
          onRepairArmor={handleRepairArmor}
          onHealRestDay={async () => {
            const healedHp = Math.min(
              derived.maxHp,
              character.currentHp + derived.effectiveStats.BODY,
            );
            await patchCharacter(
              { currentHp: healedHp },
              `Recuperou ${healedHp - character.currentHp} HP descansando.`,
            );
          }}
          onUpdateAmmo={handleUpdateAmmo}
          onAttackWeapon={(weapon, opts) => void handleAttackWeaponItem(weapon, opts)}
          onSmartSecondAttempt={(weapon, dv) => void handleSmartSecondAttempt(weapon, dv)}
          onDamageWeapon={(weapon, formula, techCharged) => {
            const parsed = parseDamageDice(formula);
            handleRollCustomDamage(
              parsed.diceCount,
              weapon.rebuildType === 'power',
              `Dano: ${weapon.name} (${formula}${techCharged ? ' · Tech ½ SP' : ''})`,
            );
          }}
          onAddInjury={handleAddInjury}
          onUpdateInjuryStatus={handleUpdateInjuryStatus}
          onRemoveInjury={handleRemoveInjury}
          onRollStabilize={(skillName, base, dv) =>
            void executeCheckRoll({
              label: skillName,
              statValue: base,
              dv,
              applyWoundPenalty: false,
            })
          }
          onRollDeathSave={handleRollDeathSave}
          onResetDeathSaveCount={() => setDeathSaveRollCount(0)}
        />
      )}

      {/* TAB 3: Cyberware & Humanity */}
      {activeTab === 'cyberware' && (
        <CyberwareSheetTab
          cyberware={character.cyberware}
          baseBody={character.stats.BODY.baseValue}
          humanity={derived.humanity}
          humanityLog={character.humanityLog}
          berserkActive={berserkActive}
          onToggleBerserk={() => setBerserkActive((prev) => !prev)}
          onActivateSandevistan={handleActivateSandevistan}
          onInstallCyberware={handleInstallCyberware}
          onRemoveCyberware={handleRemoveCyberware}
          onAdjustHumanity={handleAdjustHumanity}
        />
      )}

      {/* TAB 4: Netrunning & Quickhacking */}
      {activeTab === 'netrunning' && (
        <NetrunningSheetTab
          interfaceRank={netrunnerRole?.rank ?? 0}
          willValue={derived.effectiveStats.WILL}
          concentrationLevel={skillMap.get('concentration')?.level ?? 0}
          cyberware={character.cyberware}
          netrunning={character.netrunning}
          onSetCyberdeck={handleSetCyberdeck}
          onAddProgram={handleAddProgram}
          onAddHardware={handleAddHardware}
          onToggleProgramActive={handleToggleProgramActive}
          onAdjustProgramRez={handleAdjustProgramRez}
          onRemoveNetrunningEntry={handleRemoveNetrunningEntry}
          onRollNetAction={(params) =>
            void executeCheckRoll({
              label: params.label,
              statValue: params.statValue,
              modifier: params.modifier,
              dv: params.dv,
            })
          }
          onRollNetDamage={(diceCount, label) => handleRollCustomDamage(diceCount, false, label)}
        />
      )}

      {/* TAB 5: Role Abilities */}
      {activeTab === 'roles' && (
        <RoleAbilitiesPanel
          roles={character.roles}
          onUpdateRoleDetails={handleUpdateRoleDetails}
        />
      )}

      {/* TAB 3: Progression (IP, Multiclassing & Reputation) */}
      {activeTab === 'progression' && (
        <div className="compendium-stack">
          <div className="hud-grid">
            <article className="hud-card">
              <div className="hud-card-header">
                <h2 className="hud-card-title">
                  <Sparkles size={17} aria-hidden="true" />
                  <span>Pontos de Evolução (IP)</span>
                </h2>
                <span className="hud-badge">{character.improvementPoints} IP</span>
              </div>
              <p className="hud-card-body">
                Adicione IP recebidos ao fim da sessão e evolua Roles ou Perícias usando a tabela
                oficial (x1: nível × 20 IP · x2: nível × 40 IP · Role: rank × 60 IP).
              </p>
              <div className="header-actions">
                {[10, 20, 50, 100].map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    className="btn-secondary"
                    onClick={() => handleAddIp(amt)}
                  >
                    +{amt} IP
                  </button>
                ))}
              </div>
              <div className="inline-form-row">
                <input
                  type="number"
                  className="lifepath-input"
                  aria-label="Valor personalizado de IP"
                  value={ipToAdd}
                  onChange={(e) => setIpToAdd(e.target.value)}
                />
                <button
                  type="button"
                  className="btn-primary"
                  onClick={() => handleAddIp(Number(ipToAdd))}
                >
                  <Plus size={15} aria-hidden="true" />
                  Aplicar IP
                </button>
              </div>
            </article>

            <article className="hud-card">
              <div className="hud-card-header">
                <h2 className="hud-card-title">
                  <Award size={17} aria-hidden="true" />
                  <span>Reputação em Night City</span>
                </h2>
                <span className="hud-badge">Nível {character.reputation}/10</span>
              </div>
              <p className="hud-card-body">
                <strong>{getReputationTier(character.reputation)}</strong>
              </p>
              <div className="stepper-control">
                <button
                  type="button"
                  className="stepper-btn"
                  aria-label="Reduzir Reputação"
                  disabled={character.reputation <= 0}
                  onClick={() =>
                    patchCharacter({ reputation: Math.max(0, character.reputation - 1) })
                  }
                >
                  −
                </button>
                <strong className="stepper-value">{character.reputation}</strong>
                <button
                  type="button"
                  className="stepper-btn"
                  aria-label="Aumentar Reputação"
                  disabled={character.reputation >= 10}
                  onClick={() =>
                    patchCharacter({ reputation: Math.min(10, character.reputation + 1) })
                  }
                >
                  +
                </button>
              </div>
              <label className="form-field">
                <span>Eventos de Reputação &amp; Anotações</span>
                <textarea
                  className="lifepath-textarea"
                  rows={3}
                  placeholder="Registre feitos marcantes que espalharam seu nome pelas ruas..."
                  defaultValue={character.notes}
                  onBlur={(e) => {
                    if (e.target.value !== character.notes) {
                      void patchCharacter({ notes: e.target.value });
                    }
                  }}
                />
              </label>
            </article>
          </div>

          {/* Roles & Multiclassing */}
          <div className="hud-panel form-panel">
            <div className="hud-card-header">
              <h2 className="compendium-section-title">Roles &amp; Multiclasse</h2>
              <span className="hud-badge">{character.roles.length} Role(s)</span>
            </div>

            <div className="hud-grid">
              {character.roles.map((r) => {
                const def = getRoleByName(r.roleName);
                const cost = getRoleUpgradeIpCost(r.rank);
                return (
                  <article key={r.id} className="hud-card">
                    <div className="hud-card-header">
                      <h3 className="hud-card-title">
                        {r.roleName} · Rank {r.rank}
                      </h3>
                      <span className="hud-badge">{def?.abilityName ?? 'Role Ability'}</span>
                    </div>
                    {def && <p className="hud-card-body">{def.abilitySummary}</p>}
                    {def?.edgerunners2077Notes && (
                      <p className="compendium-meta">{def.edgerunners2077Notes}</p>
                    )}
                    <div className="form-actions">
                      {cost !== null && r.rank < MAX_ROLE_RANK ? (
                        <button
                          type="button"
                          className="btn-primary"
                          disabled={character.improvementPoints < cost}
                          onClick={() => handleUpgradeRoleWithIp(r.id, r.roleName, r.rank)}
                        >
                          Subir para Rank {r.rank + 1} ({cost} IP)
                        </button>
                      ) : (
                        <span className="hud-badge">Rank Máximo</span>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>

            {availableMulticlassRoles.length > 0 && (
              <div className="multiclass-box">
                <div>
                  <strong>Multiclasse (Nova Role — Rank 1 · {multiclassCheck.cost} IP)</strong>
                  <p className="compendium-meta">
                    {multiclassCheck.allowed
                      ? 'Todas as suas Roles atingiram Rank 4+: você pode desbloquear uma nova Role.'
                      : multiclassCheck.reason}
                  </p>
                </div>

                <div className="inline-form-row">
                  <select
                    className="toolbar-select"
                    aria-label="Escolher Role para multiclasse"
                    value={selectedMulticlassTarget}
                    onChange={(e) => setMulticlassTarget(e.target.value as RoleName)}
                  >
                    {availableMulticlassRoles.map((roleName) => (
                      <option key={roleName} value={roleName}>
                        {roleName}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    className="btn-primary"
                    disabled={
                      !multiclassCheck.allowed ||
                      character.improvementPoints < multiclassCheck.cost
                    }
                    onClick={handleUnlockMulticlass}
                  >
                    Desbloquear ({multiclassCheck.cost} IP)
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 7: Inventory, Economy, Lifestyle & Homebrew */}
      {activeTab === 'equipment' && (
        <InventorySheetTab
          eurobucks={character.eurobucks}
          lifestyle={character.lifestyle}
          housing={character.housing}
          items={character.items}
          transactions={transactions}
          onRecordWalletTransaction={handleRecordWalletTransaction}
          onUpdateLifestyleHousing={async (nextLifestyle, nextHousing) => {
            await patchCharacter(
              { lifestyle: nextLifestyle, housing: nextHousing },
              `Lifestyle e moradia atualizados: ${nextLifestyle} · ${nextHousing}.`,
            );
          }}
          onApplyMonthlyHumanity={handleAdjustHumanity}
          onPurchaseItem={handlePurchaseItem}
          onUpdateItem={handleUpdateInventoryItem}
          onRemoveItem={handleRemoveInventoryItem}
          onCreateHomebrewItem={handleCreateHomebrewItem}
          onCreateHomebrewCyberware={handleCreateHomebrewCyberware}
          onAttackWeapon={(weapon) => void handleAttackWeaponItem(weapon)}
          onDamageWeapon={(weapon, formula) => {
            const parsed = parseDamageDice(formula);
            handleRollCustomDamage(
              parsed.diceCount,
              weapon.rebuildType === 'power',
              `Dano: ${weapon.name} (${formula})`,
            );
          }}
        />
      )}

      {/* TAB 4: Lifepath Editor */}
      {activeTab === 'lifepath' && activeLifepath && (
        <div className="compendium-stack">
          <LifepathEditor
            role={character.primaryRole}
            value={activeLifepath}
            onChange={(next) => {
              setLifepathDraft(next);
              setLifepathDirty(true);
            }}
          />
          <div className="wizard-footer">
            <span className="compendium-meta">
              {lifepathDirty
                ? 'Você possui alterações não salvas no Lifepath.'
                : 'Lifepath sincronizado com a ficha.'}
            </span>
            <button
              type="button"
              className="btn-primary"
              disabled={!lifepathDirty}
              onClick={handleSaveLifepath}
            >
              <Check size={16} aria-hidden="true" />
              Salvar Lifepath
            </button>
          </div>
        </div>
      )}

      <DiceRollerDrawer
        open={rollerOpen}
        onClose={() => setRollerOpen(false)}
        history={rollHistory}
        onClearHistory={() => setRollHistory([])}
        currentLuck={character.currentLuck}
        luckToSpend={Math.min(luckToSpend, character.currentLuck)}
        onChangeLuckToSpend={setLuckToSpend}
        extraModifier={extraModifier}
        onChangeExtraModifier={setExtraModifier}
        aimedShot={aimedShot}
        onToggleAimedShot={() => setAimedShot((prev) => !prev)}
        onRollInitiative={handleRollInitiative}
        onRollFacedown={handleRollFacedown}
        onRollDeathSave={handleRollDeathSave}
        onRollCustomDamage={(diceCount, isPower) => handleRollCustomDamage(diceCount, isPower)}
        onRollCriticalInjury={handleRollCriticalInjury}
      />
    </section>
  );
}
